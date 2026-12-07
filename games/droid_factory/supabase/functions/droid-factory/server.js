/*
 * Server-authoritative multiplayer combat for Droid Factory.
 *
 * Plain JavaScript with no Supabase or Deno specifics: it reaches the database through
 * a small data-access object (dal), so the same code runs
 *   - in the Supabase Edge Function (entry.js wires dal to supabase-js), and
 *   - in Node tests (tests/server.test.mjs wires dal to an in-memory fake).
 *
 * What the server decides (never the browser):
 *   - each droid's stats, from the server's catalog, the builds saved in the lobby
 *     (re-checked against the player's inventory) and the upgrades in their profile;
 *   - whether a movement sample is possible (top speed, walls), otherwise the droid is
 *     snapped back to its last valid position;
 *   - whether a shot can fire (ammo, cooldown, energy, jamming) and what it hits,
 *     by running the shared MatchSim (src/rules/sim.js) on its own saved state;
 *   - damage, health, KOs, the winner, and (in SQL) the credits each player receives.
 *
 * Browsers send only: timestamped poses [t, x, z, yaw, boost] and trigger pulls
 * { t, a: "fire" | "reload" | "special", slot, yaw, dist, key }.
 */
import { MatchSim } from "../../../src/rules/sim.js";
import { computeStats, validateBuild } from "../../../src/rules/stats.js";
import { ARENAS, ARENA_BY_ID, DROID_RADIUS } from "../../../src/data/arenas.js";
import { circleBlocked } from "../../../src/rules/geometry.js";

export const SERVER_LIMITS = Object.freeze({
  SIM_LAG_MS: 80, // the simulation runs this far behind "now" so late inputs still count
  ACTION_PAST_MS: 1200, // oldest action accepted (lag compensation window)
  CLOCK_AHEAD_MS: 350, // a client clock may run this far ahead of the server's
  SAMPLE_MAX: 45,
  ACTION_MAX: 40,
  TRACK_KEEP_MS: 4000,
  SILENT_FORFEIT_MS: 15000, // counted from the later of the fight start and the player's last message
  SPEED_TOLERANCE: 1.25,
  SPEED_SLACK_M: 0.45,
  IMPULSE_ALLOW_M: 4.5, // extra distance allowed right after a knockback or dash
  WALL_TOLERANCE: 0.22,
  SAVE_RETRIES: 5,
  EVENTS_KEEP: 160,
  EVENTS_REPLY_MAX: 200,
});

export class HttpError extends Error {
  constructor(status, code, message) {
    super(message || code);
    this.status = status;
    this.code = code;
  }
}

const ERR = {
  bad_request: [400, "Bad request."],
  not_signed_in: [401, "Sign in to play online."],
  not_in_match: [403, "You're not a player in that match."],
  not_found: [404, "That match doesn't exist any more."],
  not_ready: [409, "Both players need to be ready."],
  not_active: [409, "This match isn't in progress."],
  bad_build: [409, "A droid in this match uses parts its owner doesn't have. Re-save it in the workshop."],
  busy: [503, "The server is busy. Try again."],
};
function httpError(code, message) {
  const [status, text] = ERR[code] || [400, code];
  return new HttpError(status, code, message || text);
}

const num = (v) => (typeof v === "number" && Number.isFinite(v) ? v : null);

/** Fighter as sent to browsers: everything except the stat block (sent once, in sync). */
function publicFighter(f) {
  const { st, ...rest } = f;
  return rest;
}

/** Position of fighter i at match time t from its validated track (linear interpolation). */
function trackPose(track, f, t) {
  if (!track || !track.length) return { x: f.x, z: f.z, yaw: f.yaw };
  if (t <= track[0][0]) return { x: track[0][1], z: track[0][2], yaw: track[0][3] };
  const last = track[track.length - 1];
  if (t >= last[0]) return { x: last[1], z: last[2], yaw: last[3] };
  let i = track.length - 1;
  while (i > 0 && track[i - 1][0] > t) i--;
  const a = track[i - 1], b = track[i];
  const k = b[0] === a[0] ? 1 : (t - a[0]) / (b[0] - a[0]);
  let dy = b[3] - a[3];
  while (dy > Math.PI) dy -= Math.PI * 2;
  while (dy < -Math.PI) dy += Math.PI * 2;
  return { x: a[1] + (b[1] - a[1]) * k, z: a[2] + (b[2] - a[2]) * k, yaw: a[3] + dy * k };
}

/** True if a droid could not stand at (x, z), or would pass through cover moving there. */
function pathBlocked(arena, x0, z0, x1, z1) {
  const tol = SERVER_LIMITS.WALL_TOLERANCE;
  const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 0.3));
  for (let k = 1; k <= n; k++) {
    const x = x0 + ((x1 - x0) * k) / n, z = z0 + ((z1 - z0) * k) / n;
    if (circleBlocked(arena, x, z, DROID_RADIUS, tol)) return true;
  }
  return false;
}

/** Fastest this fighter could legitimately travel at time t, in metres per second. */
function maxSpeed(f, t) {
  const st = f.st;
  const after = f.after > t - 300 ? 2 : 1;
  return st.speed * (st.boost || 1.6) * after * SERVER_LIMITS.SPEED_TOLERANCE;
}

/** Recent knockbacks or dashes for fighter i give extra movement allowance. */
function impulseNear(sim, i, t0, t1) {
  return sim.s.ev.some((e) => e.i === i && e.t >= t0 - 700 && e.t <= t1 + 50 &&
    (e.type === "knock" || (e.type === "special" && e.id === "phaseDash")));
}

/**
 * dal: {
 *   getMatch(id), getInventory(uid) -> [itemId], getUpgrades(uid) -> { id: level },
 *   startMatch(id, state, arenaId, seed) -> row | null,
 *   getState(id) -> { state, version } | null,
 *   saveState(id, state, expectedVersion) -> boolean (false on a version conflict),
 *   completeMatch(id, winnerUid | null, reason) -> { [uid]: { result, reward } },
 *   getResults(id) -> { [uid]: { result, reward } },
 *   markForfeit?(id, uid)
 * }
 * clock(): wall time in ms. rng(): random number in [0, 1). broadcast(matchId, payload).
 */
export function createDroidServer({ dal, clock = () => Date.now(), rng = Math.random, broadcast = async () => {} }) {
  const L = SERVER_LIMITS;

  async function loadForPlayer(uid, matchId) {
    if (!uid) throw httpError("not_signed_in");
    if (typeof matchId !== "string" || !/^[0-9a-f-]{36}$/i.test(matchId)) throw httpError("bad_request");
    const row = await dal.getMatch(matchId);
    if (!row) throw httpError("not_found");
    const me = row.host_id === uid ? 0 : row.guest_id === uid ? 1 : -1;
    if (me < 0) throw httpError("not_in_match");
    return { row, me };
  }

  const matchNow = (row) => clock() - Date.parse(row.fight_at);
  const uidOf = (row, i) => (i === 0 ? row.host_id : row.guest_id);

  // ---------------------------------------------------------------- start
  async function fighterSpec(row, i) {
    const uid = uidOf(row, i);
    const build = i === 0 ? row.host_build : row.guest_build;
    const owned = new Set(await dal.getInventory(uid));
    const v = validateBuild(build, owned);
    if (!v.ok) throw httpError("bad_build");
    const upgrades = (await dal.getUpgrades(uid)) || {};
    return {
      id: uid,
      name: String((i === 0 ? row.host_name : row.guest_name) || (i === 0 ? "Host" : "Challenger")).slice(0, 18),
      stats: computeStats(v.build, upgrades),
      weapons: v.build.weapons,
    };
  }

  async function start(uid, body) {
    const { row } = await loadForPlayer(uid, body.match);
    if (row.status === "active" || row.status === "finished") return { status: row.status };
    if (row.status !== "waiting" || !row.guest_id || !row.host_ready || !row.guest_ready) throw httpError("not_ready");
    const fighters = [await fighterSpec(row, 0), await fighterSpec(row, 1)];
    const arenaId = ARENA_BY_ID[row.arena_id] ? row.arena_id : ARENAS[Math.floor(rng() * ARENAS.length)].id;
    const seed = Math.floor(rng() * 2147483647);
    const sim = MatchSim.create({ seed, arenaId, fighters });
    const state = {
      sim: sim.s,
      tracks: sim.s.f.map((f) => [[-6000, f.x, f.z, f.yaw, 0]]),
      seen: [clock(), clock()],
      keys: [0, 0],
      summary: null,
    };
    const started = await dal.startMatch(row.id, state, arenaId, seed);
    return { status: started ? "active" : (await dal.getMatch(row.id)).status };
  }

  // ---------------------------------------------------------------- sync
  async function sync(uid, body) {
    const { row } = await loadForPlayer(uid, body.match);
    if (row.status !== "active" && row.status !== "finished") throw httpError("not_active");
    const saved = await dal.getState(row.id);
    if (!saved) throw httpError("not_active");
    const s = saved.state.sim;
    return {
      now: matchNow(row),
      arenaId: s.arenaId,
      seed: s.seed,
      duration: s.duration,
      seq: s.evSeq,
      fighters: s.f,
      over: s.over,
      winner: s.winner,
      reason: s.reason,
    };
  }

  // ---------------------------------------------------------------- movement
  function acceptSamples(state, sim, i, samples, now) {
    const track = state.tracks[i];
    const f = sim.s.f[i];
    let corrected = false;
    const list = samples
      .filter((p) => Array.isArray(p) && p.length >= 4 && p.slice(0, 4).every((v) => num(v) !== null))
      .map((p) => [Math.round(p[0]), p[1], p[2], p[3], p[4] ? 1 : 0])
      .sort((a, b) => a[0] - b[0]);
    for (const p of list) {
      const last = track[track.length - 1];
      if (p[0] <= last[0] || p[0] > now + L.CLOCK_AHEAD_MS || p[0] < sim.s.t - L.ACTION_PAST_MS) continue;
      if (!f.alive) break;
      const dt = (p[0] - last[0]) / 1000;
      const dist = Math.hypot(p[1] - last[1], p[2] - last[2]);
      let allowed = maxSpeed(f, p[0]) * dt + L.SPEED_SLACK_M;
      if (impulseNear(sim, i, last[0], p[0])) allowed += L.IMPULSE_ALLOW_M;
      if (p[0] < 0) allowed = L.SPEED_SLACK_M; // no driving before the fight starts
      if (dist > allowed || pathBlocked(sim.arena, last[1], last[2], p[1], p[2])) {
        corrected = true;
        continue;
      }
      track.push([p[0], p[1], p[2], p[3], p[4]]);
    }
    while (track.length > 2 && track[1][0] < sim.s.t - L.TRACK_KEEP_MS) track.shift();
    if (list.length) sim.setBoost(i, list[list.length - 1][4] === 1);
    return corrected;
  }

  // ---------------------------------------------------------------- combat
  function applyActions(state, sim, i, actions, now, poseAt) {
    const list = actions
      .filter((a) => a && typeof a === "object" && num(a.t) !== null && ["fire", "reload", "special"].includes(a.a))
      .filter((a) => a.t >= 0 && a.t <= now + L.CLOCK_AHEAD_MS && a.t >= sim.s.t - L.ACTION_PAST_MS)
      .sort((a, b) => a.t - b.t);
    for (const a of list) {
      if (sim.s.over) break;
      const t = Math.round(a.t);
      // bring the world up to the moment of the action (never past "now")
      if (t > sim.s.t) sim.advance(Math.min(t, now - L.SIM_LAG_MS), poseAt);
      if (sim.s.over) break;
      const slot = a.slot === 1 ? 1 : 0;
      if (a.a === "fire") {
        const key = Math.floor(Number(a.key));
        if (!Number.isFinite(key) || key <= state.keys[i]) continue; // replayed or duplicate shot
        state.keys[i] = key;
        const yaw = num(a.yaw), dist = num(a.dist);
        if (yaw === null || dist === null) continue;
        const pose = poseAt(i, t);
        sim.trigger(i, slot, t, pose, { yaw, dist }, `${i}:${key}`);
      } else if (a.a === "reload") {
        sim.reload(i, slot, t);
      } else {
        sim.special(i, t);
      }
    }
  }

  function summaryOf(sim, row) {
    const out = {};
    sim.s.f.forEach((f, i) => {
      const foe = sim.s.f[1 - i];
      out[uidOf(row, i)] = { damageDealt: Math.round(f.dmgDealt), damageTaken: Math.round(foe.dmgDealt), shots: f.shots, hits: f.hits };
    });
    return out;
  }

  function reply(sim, ack, extra = {}) {
    const events = sim.eventsAfter(Number(ack) || 0);
    return {
      events: events.slice(-L.EVENTS_REPLY_MAX),
      fighters: sim.s.f.map(publicFighter),
      over: sim.s.over,
      winner: sim.s.winner,
      reason: sim.s.reason,
      ...extra,
    };
  }

  async function finishIfOver(row, sim) {
    if (!sim.s.over) return null;
    const w = sim.s.winner;
    const winnerUid = w === 0 || w === 1 ? uidOf(row, w) : null;
    return await dal.completeMatch(row.id, winnerUid, sim.s.reason || "ko");
  }

  async function finishedReply(row, uid, ack) {
    const saved = await dal.getState(row.id);
    const rewards = await dal.getResults(row.id);
    if (!saved) return { over: true, winner: row.winner_id === row.host_id ? 0 : row.winner_id ? 1 : -1, reason: row.end_reason, rewards, events: [], now: matchNow(row) };
    const sim = new MatchSim(saved.state.sim);
    return { ...reply(sim, ack), over: true, rewards, now: matchNow(row) };
  }

  /**
   * One round trip from a player: their new poses and trigger pulls in, the
   * authoritative result out. Retries on a write conflict with the other player.
   */
  async function tick(uid, body, mode = "tick") {
    const samples = Array.isArray(body.samples) ? body.samples.slice(-L.SAMPLE_MAX) : [];
    const actions = Array.isArray(body.actions) ? body.actions.slice(0, L.ACTION_MAX) : [];
    for (let attempt = 0; attempt < L.SAVE_RETRIES; attempt++) {
      const { row, me } = await loadForPlayer(uid, body.match);
      if (row.status === "finished" || row.status === "cancelled") return await finishedReply(row, uid, body.ack);
      if (row.status !== "active") throw httpError("not_active");
      const saved = await dal.getState(row.id);
      if (!saved) throw httpError("not_active");
      const state = saved.state;
      const sim = new MatchSim(state.sim);
      const wall = clock();
      const now = matchNow(row);
      const seq0 = sim.s.evSeq;
      const poseAt = (i, t) => trackPose(state.tracks[i], sim.s.f[i], t);

      let corrected = false;
      if (!sim.s.over) {
        state.seen[me] = wall;
        if (mode === "forfeit") {
          sim.forfeit(me, "forfeit");
        } else {
          corrected = acceptSamples(state, sim, me, samples, now);
          applyActions(state, sim, me, actions, now, poseAt);
          if (!sim.s.over) sim.advance(now - L.SIM_LAG_MS, poseAt);
          // the other player left the match, or went silent
          const foe = 1 - me;
          if (!sim.s.over && row.forfeit_by && row.forfeit_by === uidOf(row, foe)) sim.forfeit(foe, "forfeit");
          else if (!sim.s.over && now > 0 && wall - Math.max(state.seen[foe], Date.parse(row.fight_at)) > L.SILENT_FORFEIT_MS) sim.forfeit(foe, "disconnect");
          if (!sim.s.over && row.forfeit_by && row.forfeit_by === uid) sim.forfeit(me, "forfeit");
        }
      }
      if (sim.s.ev.length > L.EVENTS_KEEP) sim.s.ev.splice(0, sim.s.ev.length - L.EVENTS_KEEP);
      if (sim.s.over && !state.summary) state.summary = summaryOf(sim, row);
      const saveOk = await dal.saveState(row.id, state, saved.version);
      if (!saveOk) continue; // the other player saved first: redo on the fresh state
      const rewards = await finishIfOver(row, sim);
      const out = reply(sim, body.ack, { now, corrected, rewards: rewards || null });
      const fresh = sim.s.ev.filter((e) => e.seq > seq0);
      if (fresh.length || sim.s.over) {
        await broadcast(row.id, { events: fresh, fighters: out.fighters, over: out.over, winner: out.winner, reason: out.reason, rewards: rewards || undefined }).catch(() => {});
      }
      return out;
    }
    throw httpError("busy");
  }

  // ---------------------------------------------------------------- router
  async function handle(uid, body) {
    try {
      if (!body || typeof body !== "object") throw httpError("bad_request");
      if (!uid) throw httpError("not_signed_in");
      let res;
      switch (body.op) {
        case "start": res = await start(uid, body); break;
        case "sync": res = await sync(uid, body); break;
        case "tick": res = await tick(uid, body); break;
        case "forfeit": res = await tick(uid, body, "forfeit"); break;
        default: throw httpError("bad_request", "Unknown operation.");
      }
      return { status: 200, body: res };
    } catch (e) {
      if (e instanceof HttpError) return { status: e.status, body: { error: e.code, message: e.message } };
      return { status: 500, body: { error: "server", message: "The game server had a problem. Try again." }, internal: e };
    }
  }

  return { handle, start, sync, tick };
}
