/*
 * RISE OF EMPIRES game server (server-authoritative multiplayer, unlocks and rewards).
 *
 * Plain JavaScript with no Supabase or Deno specifics: it reaches the database through
 * a small data-access object (dal), so the same code runs
 *   - in the Supabase Edge Function (entry.js wires dal to supabase-js with the
 *     service role), and
 *   - in Node tests (tests/server.test.mjs wires dal to an in-memory fake).
 *
 * What the server decides (never the browser):
 *   - whether an army is legal (budget, capacity, faction roster, the player's unlocks);
 *   - every dice roll (crypto random), every move, attack and ability, by running the
 *     shared rules engine (src/rules/engine.js) on its own saved state;
 *   - turn order, turn timers, disconnections, the winner;
 *   - gold and XP (in SQL, once per match), unlock prices (from the unit catalog);
 *   - single-player rewards, after replaying the whole match with the dice seed it
 *     issued at the start.
 * Browsers send only requests: "move unit a3 to (4,5)", "attack b7", "end turn".
 */
import {
  createMatch, applyDeployment, validateDeployment, startBattle, applyAction, redactForSide, deployRows,
} from "../../../src/rules/engine.js";
import { validateArmy } from "../../../src/rules/army.js";
import { mulberry32 } from "../../../src/rules/rng.js";
import { FACTION_BY_ID } from "../../../src/data/factions.js";
import { MAP_IDS, MAP_BY_ID } from "../../../src/data/maps.js";

export const LIMITS = Object.freeze({
  TURN_MS: 90000, // a turn that runs out ends automatically
  TURN_GRACE_MS: 4000,
  TIMEOUTS_TO_FORFEIT: 3, // three missed turns in a row lose the match
  DEPLOY_MS: 200000, // undeployed armies are placed automatically after this
  ABANDON_MS: 90000, // the opponent may claim the win after this long without a sign of life
  SAVE_RETRIES: 5,
  SOLO_MAX_ACTIONS: 4000,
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
  not_host: [403, "Only the host can do that."],
  not_found: [404, "That match doesn't exist any more."],
  bad_army: [409, "That army isn't valid."],
  wrong_phase: [409, "The match isn't at that stage."],
  not_your_turn: [409, "It's not your turn."],
  illegal: [409, "That move isn't allowed."],
  not_ready: [409, "Both players need to choose an army and be ready."],
  too_early: [409, "Your opponent is still connected."],
  replay_failed: [409, "That match couldn't be verified, so it can't pay rewards."],
  busy: [503, "The server is busy. Try again."],
};
export function httpError(code, message) {
  const [status, text] = ERR[code] || [400, code];
  return new HttpError(status, code, message || text);
}

const DIFFS = ["easy", "normal", "hard", "expert"];
const isStr = (v, max = 64) => typeof v === "string" && v.length > 0 && v.length <= max;
const isId = (v) => isStr(v, 64) && /^[0-9a-f-]{36}$/i.test(v);

/** Only the fields an action may carry, with the right types. */
export function cleanAction(a) {
  if (!a || typeof a !== "object") return null;
  const t = a.type;
  if (t === "end") return { type: "end" };
  if (t === "move" && isStr(a.unit, 12) && Number.isInteger(a.x) && Number.isInteger(a.y)) return { type: "move", unit: a.unit, x: a.x, y: a.y };
  if (t === "attack" && isStr(a.unit, 12) && isStr(a.target, 12)) return { type: "attack", unit: a.unit, target: a.target };
  if (t === "ability" && isStr(a.unit, 12)) {
    const out = { type: "ability", unit: a.unit };
    if (Number.isInteger(a.x) && Number.isInteger(a.y)) { out.x = a.x; out.y = a.y; }
    return out;
  }
  return null;
}

function cleanArmy(army) {
  if (!Array.isArray(army) || army.length > 16) return null;
  if (!army.every((id) => isStr(id, 32))) return null;
  return army.slice();
}

function cleanPlacements(list) {
  if (!Array.isArray(list) || list.length > 16) return null;
  const out = [];
  for (const p of list) {
    if (!p || !isStr(p.type, 32) || !Number.isInteger(p.x) || !Number.isInteger(p.y)) return null;
    out.push({ type: p.type, x: p.x, y: p.y });
  }
  return out;
}

/** Places an army automatically (deployment timer ran out). */
export function autoPlacements(state, side, rng) {
  const rows = deployRows(state, side);
  const squares = [];
  for (const y of rows) for (let x = 0; x < state.size; x++) squares.push({ x, y });
  // front row first, centre outwards, a little shuffled
  squares.sort((a, b) => Math.abs(a.y - (side === 0 ? 1 : state.size - 2)) - Math.abs(b.y - (side === 0 ? 1 : state.size - 2)) || Math.abs(a.x - 4.5) - Math.abs(b.x - 4.5) + (rng() - 0.5));
  return state.players[side].army.map((type, i) => ({ type, ...squares[i] }));
}

export function createRoeServer({ dal, rng, broadcast = async () => {}, now = () => Date.now() }) {
  const iso = (ms) => new Date(ms).toISOString();

  async function ownedSet(uid) {
    return new Set(await dal.ownedUnits(uid));
  }

  async function checkArmy(uid, faction, army) {
    if (!FACTION_BY_ID[faction]) throw httpError("bad_army", "Choose a faction.");
    const a = cleanArmy(army);
    if (!a) throw httpError("bad_army");
    const v = validateArmy(faction, a, await ownedSet(uid));
    if (!v.ok) throw httpError("bad_army", v.error);
    return a;
  }

  async function loadMatch(uid, matchId) {
    if (!isId(matchId)) throw httpError("bad_request");
    const m = await dal.getMatch(matchId);
    if (!m) throw httpError("not_found");
    const players = await dal.getPlayers(matchId);
    const me = players.find((p) => p.player_id === uid);
    if (!me) throw httpError("not_in_match");
    return { m, players, me, side: me.side };
  }

  const uidOfSide = (m, side) => (side === 0 ? m.player_one_id : m.player_two_id);

  function publicMatch(m, players, state) {
    const sideOf = (id) => (id ? (id === m.player_one_id ? 0 : 1) : null);
    return {
      id: m.id, code: m.match_type === "private" ? m.match_code : null, type: m.match_type, status: m.status, map: m.map_id,
      turn: m.current_turn, activeSide: sideOf(m.active_player_id), winnerSide: m.status === "completed" ? sideOf(m.winner_id) : null,
      endReason: m.end_reason, turnDeadline: m.turn_deadline, deployDeadline: m.deploy_deadline, drawOfferSide: sideOf(m.draw_offer_by),
      version: m.version, serverNow: iso(now()), seq: state ? state.seq || 0 : 0,
    };
  }

  function publicPlayers(m, players, viewerSide) {
    return players.sort((a, b) => a.side - b.side).map((p) => ({
      side: p.side, name: p.display_name, avatar: p.avatar_url, level: p.level, faction: p.faction_id,
      // the opponent's army list is shown once deployment is over
      army: p.side === viewerSide || m.status === "battle" || m.status === "completed" || m.status === "lobby" ? p.army_configuration : null,
      armySize: Array.isArray(p.army_configuration) ? p.army_configuration.length : 0,
      lobbyReady: p.lobby_ready, deployReady: p.deployment_ready,
      seenAgo: Math.max(0, now() - Date.parse(p.last_seen)), result: p.result, gold: p.reward_amount, xp: p.xp_awarded, note: p.reward_note,
    }));
  }

  /** Reads the engine state, applies fn(state) and saves it (retrying on concurrent saves). */
  async function mutate(matchId, fn) {
    for (let attempt = 0; attempt < LIMITS.SAVE_RETRIES; attempt++) {
      const row = await dal.getState(matchId);
      if (!row) throw httpError("not_found");
      const state = row.state;
      const out = await fn(state);
      if (out && out.noSave) return out;
      state.seq = (state.seq || 0) + 1;
      if (await dal.saveState(matchId, state, row.version)) return { ...out, state };
    }
    throw httpError("busy");
  }

  async function startDeployment(m, players) {
    const p0 = players.find((p) => p.side === 0), p1 = players.find((p) => p.side === 1);
    const state = createMatch({
      mapId: m.map_id,
      players: [
        { faction: p0.faction_id, army: p0.army_configuration, name: p0.display_name },
        { faction: p1.faction_id, army: p1.army_configuration, name: p1.display_name },
      ],
    });
    state.seq = 0;
    state.timeouts = [0, 0];
    await dal.insertState(m.id, state); // does nothing if another request created it first
    const row = await dal.getState(m.id);
    return row ? row.state : state;
  }

  /** Public matches are created in SQL; their engine state is created on first use. */
  async function ensureState(matchId) {
    const row = await dal.getState(matchId);
    if (row) return row.state;
    const m = await dal.getMatch(matchId);
    if (!m || m.status !== "deploy") return null;
    const players = await dal.getPlayers(matchId);
    if (players.length < 2) return null;
    return startDeployment(m, players);
  }

  async function sendState(m, payload) {
    try {
      await broadcast(m.id, payload);
    } catch (e) {
      /* players also poll, so a lost broadcast only delays an update */
    }
  }

  async function finishIfOver(m, state, events) {
    if (state.phase !== "over") return null;
    const winner = state.winner === 0 || state.winner === 1 ? uidOfSide(m, state.winner) : null;
    const pub = { ...state, players: state.players };
    const results = await dal.rpc("rise_of_empires_complete_match", {
      p_match: m.id, p_winner: winner, p_reason: state.endReason || "eliminated", p_turn: state.turn,
      p_kills: { 0: state.kills[0], 1: state.kills[1] }, p_state: pub,
    });
    const bySide = {};
    for (const [uid, r] of Object.entries(results || {})) bySide[uid === m.player_one_id ? 0 : 1] = r;
    await sendState(m, { kind: "over", seq: state.seq, results: bySide, winner: state.winner, reason: state.endReason });
    return bySide;
  }

  /**
   * Applies one action for `side` and publishes the result. action may be a function
   * of the fresh state; guard(state) may throw to cancel (used by the turn timer).
   */
  async function act(m, side, action, playerId, extraEvents = [], guard = null) {
    let applied = null;
    const out = await mutate(m.id, (state) => {
      if (guard) guard(state);
      const a = typeof action === "function" ? action(state) : action;
      applied = a;
      if (state.phase === "over") throw httpError("wrong_phase", "The match is over.");
      if (a.type !== "resign" && a.type !== "forfeit" && a.type !== "draw") {
        if (state.phase !== "battle") throw httpError("wrong_phase");
        if (state.active !== side) throw httpError("not_your_turn");
      }
      const before = state.turn;
      const res = applyAction(state, a, rng);
      if (!res.ok) throw httpError("illegal", res.error);
      state.timeouts = state.timeouts || [0, 0];
      if (playerId) state.timeouts[side] = 0;
      return { events: [...extraEvents, ...res.events], turnChanged: state.turn !== before };
    });
    const state = out.state;
    const t = now();
    const patch = {
      current_turn: state.turn,
      active_player_id: state.phase === "battle" ? uidOfSide(m, state.active) : null,
      board_state: state.phase === "battle" || state.phase === "over" ? state : null,
      updated_at: iso(t),
    };
    if (out.turnChanged) { patch.turn_deadline = iso(t + LIMITS.TURN_MS); patch.draw_offer_by = null; }
    await dal.updateMatch(m.id, patch);
    await dal.insertEvent({ match_id: m.id, player_id: playerId || null, turn_number: state.turn, event_type: applied.type, event_data: { action: applied, events: out.events } });
    await sendState(m, { kind: "events", seq: state.seq, events: out.events, state, turnDeadline: patch.turn_deadline || m.turn_deadline });
    const results = await finishIfOver(m, state, out.events);
    return { ok: true, seq: state.seq, events: out.events, state, results };
  }

  /** Turn and deployment timers. Any player's request can trigger them. Returns true if something changed. */
  async function processTimers(m, players) {
    const t = now();
    try {
      if (m.status === "battle" && m.turn_deadline && Date.parse(m.turn_deadline) + LIMITS.TURN_GRACE_MS < t) {
        const row = await dal.getState(m.id);
        if (!row || row.state.phase !== "battle") return false;
        const side = row.state.active, turnAt = row.state.turn;
        let forfeit = false;
        await act(m, side, (state) => {
          state.timeouts = state.timeouts || [0, 0];
          state.timeouts[side] = (state.timeouts[side] || 0) + 1;
          forfeit = state.timeouts[side] >= LIMITS.TIMEOUTS_TO_FORFEIT;
          return forfeit ? { type: "forfeit", side } : { type: "end" };
        }, null, [{ t: "timeout", side }], (state) => {
          if (state.phase !== "battle" || state.turn !== turnAt || state.active !== side) throw httpError("wrong_phase");
        });
        return true;
      }
      if (m.status === "deploy" && m.deploy_deadline && Date.parse(m.deploy_deadline) < t) {
        await ensureState(m.id);
        let changed = false;
        for (const p of players) if (!p.deployment_ready) { await deploy(m, p, null); changed = true; }
        return changed;
      }
    } catch (e) {
      if (e instanceof HttpError) return false;
      throw e;
    }
    return false;
  }

  async function deploy(m, player, placements) {
    const side = player.side;
    const out = await mutate(m.id, (state) => {
      if (state.phase !== "deploy") throw httpError("wrong_phase", "Deployment is over.");
      const list = placements || autoPlacements(state, side, rng);
      const err = validateDeployment(state, side, list);
      if (err) throw httpError("illegal", err);
      applyDeployment(state, side, list);
      let events = [];
      if (state.players.every((p) => p.deployed)) events = startBattle(state, rng);
      return { events, started: state.phase === "battle" };
    });
    await dal.updatePlayer(m.id, side, { deployment_ready: true, last_seen: iso(now()) });
    const state = out.state;
    if (out.started) {
      const t = now();
      await dal.updateMatch(m.id, {
        status: "battle", current_turn: state.turn, active_player_id: uidOfSide(m, state.active), board_state: state,
        turn_deadline: iso(t + LIMITS.TURN_MS), updated_at: iso(t),
      });
      await dal.insertEvent({ match_id: m.id, player_id: null, turn_number: state.turn, event_type: "start", event_data: { events: out.events } });
      await sendState(m, { kind: "start", seq: state.seq, events: out.events, state, turnDeadline: iso(t + LIMITS.TURN_MS) });
    } else {
      await dal.updateMatch(m.id, { updated_at: iso(now()) });
      await sendState(m, { kind: "deployed", seq: state.seq, side });
    }
    return { ok: true, started: out.started, seq: state.seq };
  }

  async function view(uid, matchId, depth = 0) {
    const { m, players, me, side } = await loadMatch(uid, matchId);
    await dal.updatePlayer(matchId, side, { last_seen: iso(now()) });
    if (depth === 0 && await processTimers(m, players)) return view(uid, matchId, 1);
    let state = null;
    if (m.status === "deploy") state = await ensureState(matchId);
    else if (m.status === "battle" || m.status === "completed") {
      const row = await dal.getState(matchId);
      state = row ? row.state : m.board_state;
    }
    return {
      side,
      match: publicMatch(m, players, state),
      players: publicPlayers(m, players, side),
      state: state ? redactForSide(state, side) : null,
      me: { lobbyReady: me.lobby_ready, deployReady: me.deployment_ready },
    };
  }

  // ------------------------------------------------------------------ operations
  const OPS = {
    async unlock(uid, b) {
      if (!isStr(b.unit, 32)) throw httpError("bad_request");
      return await dal.rpc("rise_of_empires_unlock_unit", { p_uid: uid, p_unit: b.unit });
    },

    // ---------------- single player (signed-in players only; guests play offline)
    async solo_start(uid, b) {
      if (!DIFFS.includes(b.difficulty)) throw httpError("bad_request", "Unknown difficulty.");
      if (!MAP_BY_ID[b.map]) throw httpError("bad_request", "Unknown battlefield.");
      const army = await checkArmy(uid, b.faction, b.army);
      const opp = cleanArmy(b.opponentArmy);
      if (!opp || !FACTION_BY_ID[b.opponentFaction]) throw httpError("bad_request");
      const v = validateArmy(b.opponentFaction, opp, null);
      if (!v.ok) throw httpError("bad_army", "Opponent army: " + v.error);
      const seed = Math.floor(rng() * 2147483646) + 1;
      const id = await dal.insertSolo({
        player_id: uid, difficulty: b.difficulty, faction_id: b.faction, opponent_faction: b.opponentFaction,
        map_id: b.map, army, opponent_army: opp, seed,
      });
      return { soloId: id, seed };
    },

    async solo_finish(uid, b) {
      if (!isId(b.soloId)) throw httpError("bad_request");
      const s = await dal.getSolo(b.soloId);
      if (!s || s.player_id !== uid) throw httpError("not_found", "That single-player match wasn't found.");
      if (s.status === "completed") return await dal.rpc("rise_of_empires_award_solo", { p_solo: s.id, p_uid: uid, p_result: s.result, p_turns: s.turns || 0, p_kills: 0 });
      const dep = Array.isArray(b.deployments) ? b.deployments.map(cleanPlacements) : [];
      const actions = Array.isArray(b.actions) ? b.actions : null;
      if (dep.length !== 2 || !dep[0] || !dep[1] || !actions || actions.length > LIMITS.SOLO_MAX_ACTIONS) throw httpError("replay_failed");
      const state = createMatch({ mapId: s.map_id, players: [{ faction: s.faction_id, army: s.army }, { faction: s.opponent_faction, army: s.opponent_army }] });
      try {
        applyDeployment(state, 0, dep[0]);
        applyDeployment(state, 1, dep[1]);
      } catch (e) {
        throw httpError("replay_failed", "Deployment couldn't be verified.");
      }
      const dice = mulberry32(Number(s.seed));
      startBattle(state, dice);
      for (let i = 0; i < actions.length && state.phase === "battle"; i++) {
        const raw = actions[i];
        const a = raw && raw.type === "resign" ? (raw.side === 0 ? { type: "resign", side: 0 } : null) : cleanAction(raw);
        if (!a) throw httpError("replay_failed");
        const res = applyAction(state, a, dice);
        if (!res.ok) throw httpError("replay_failed", `Action ${i + 1} couldn't be verified: ${res.error}`);
      }
      if (state.phase !== "over") throw httpError("replay_failed", "The match isn't finished.");
      const result = state.winner === 0 ? "win" : state.winner === 1 ? "loss" : "draw";
      return await dal.rpc("rise_of_empires_award_solo", { p_solo: s.id, p_uid: uid, p_result: result, p_turns: state.turn, p_kills: state.kills[0] });
    },

    // ---------------- public matchmaking
    async queue_join(uid, b) {
      const army = await checkArmy(uid, b.faction, b.army);
      const map = MAP_IDS[Math.floor(rng() * MAP_IDS.length)];
      const r = await dal.rpc("rise_of_empires_enqueue", { p_uid: uid, p_faction: b.faction, p_army: army, p_map: map });
      if (r && r.match_id) await ensureState(r.match_id);
      return r;
    },
    async queue_status(uid) {
      const r = await dal.rpc("rise_of_empires_queue_status", { p_uid: uid });
      if (r && r.match_id) await ensureState(r.match_id);
      return r;
    },
    async queue_cancel(uid) {
      await dal.rpc("rise_of_empires_leave_all", { p_uid: uid });
      return { ok: true };
    },

    // ---------------- private lobbies
    async private_create(uid) {
      return await dal.rpc("rise_of_empires_create_private", { p_uid: uid });
    },
    async private_join(uid, b) {
      if (!isStr(b.code, 12)) throw httpError("bad_request", "Enter the six-character room code.");
      return await dal.rpc("rise_of_empires_join_private", { p_uid: uid, p_code: b.code });
    },
    async lobby_set(uid, b) {
      const { m, players, me, side } = await loadMatch(uid, b.match);
      if (m.status !== "lobby") throw httpError("wrong_phase");
      const patch = { last_seen: iso(now()) };
      if (b.faction !== undefined || b.army !== undefined) {
        if (!FACTION_BY_ID[b.faction]) throw httpError("bad_army", "Choose a faction.");
        patch.faction_id = b.faction;
        patch.army_configuration = cleanArmy(b.army || []) || [];
        patch.lobby_ready = false;
      }
      if (b.ready !== undefined) {
        const faction = patch.faction_id || me.faction_id;
        const army = patch.army_configuration || me.army_configuration;
        if (b.ready) await checkArmy(uid, faction, army);
        patch.lobby_ready = !!b.ready;
      }
      await dal.updatePlayer(m.id, side, patch);
      const mpatch = { updated_at: iso(now()), version: m.version + 1 };
      if (b.map !== undefined) {
        if (side !== 0) throw httpError("not_host", "Only the host chooses the battlefield.");
        if (!MAP_BY_ID[b.map]) throw httpError("bad_request", "Unknown battlefield.");
        mpatch.map_id = b.map;
      }
      await dal.updateMatch(m.id, mpatch);
      return { ok: true };
    },
    async lobby_start(uid, b) {
      const { m, players, side } = await loadMatch(uid, b.match);
      if (side !== 0) throw httpError("not_host", "Only the host can start the match.");
      if (m.status !== "lobby") throw httpError("wrong_phase");
      if (players.length < 2 || !players.every((p) => p.lobby_ready)) throw httpError("not_ready");
      for (const p of players) await checkArmy(p.player_id, p.faction_id, p.army_configuration);
      const t = now();
      const ok = await dal.updateMatch(m.id, { status: "deploy", started_at: iso(t), deploy_deadline: iso(t + LIMITS.DEPLOY_MS), updated_at: iso(t), version: m.version + 1 }, "lobby");
      if (!ok) throw httpError("wrong_phase");
      await startDeployment({ ...m, status: "deploy" }, players);
      await sendState(m, { kind: "deploy", seq: 0 });
      return { ok: true };
    },
    async lobby_leave(uid, b) {
      if (b.match) {
        const { m, side } = await loadMatch(uid, b.match);
        if (m.status === "deploy" || m.status === "battle") return OPS.resign(uid, b);
        if (side === 1 || m.status === "lobby") await dal.rpc("rise_of_empires_leave_all", { p_uid: uid });
      } else await dal.rpc("rise_of_empires_leave_all", { p_uid: uid });
      return { ok: true };
    },

    // ---------------- match
    async state(uid, b) {
      return await view(uid, b.match);
    },
    async ping(uid, b) {
      const { m, players, side } = await loadMatch(uid, b.match);
      await dal.updatePlayer(m.id, side, { last_seen: iso(now()) });
      const changed = await processTimers(m, players);
      const opp = players.find((p) => p.side !== side);
      return {
        ok: true, changed, status: m.status, version: m.version, turnDeadline: m.turn_deadline, serverNow: iso(now()),
        opponentSeenAgo: opp ? Math.max(0, now() - Date.parse(opp.last_seen)) : null, abandonAfter: LIMITS.ABANDON_MS,
      };
    },
    async deploy(uid, b) {
      const { m, players, me } = await loadMatch(uid, b.match);
      if (m.status !== "deploy") throw httpError("wrong_phase", "Deployment is over.");
      if (me.deployment_ready) throw httpError("wrong_phase", "Your army is already deployed.");
      const list = cleanPlacements(b.placements);
      if (!list) throw httpError("bad_request");
      await ensureState(m.id);
      return await deploy(m, me, list);
    },
    async action(uid, b) {
      const { m, side } = await loadMatch(uid, b.match);
      if (m.status !== "battle") throw httpError("wrong_phase", m.status === "completed" ? "The match is over." : "The battle hasn't started.");
      const a = cleanAction(b.action);
      if (!a) throw httpError("bad_request");
      await dal.updatePlayer(m.id, side, { last_seen: iso(now()) });
      return await act(m, side, a, uid);
    },
    async resign(uid, b) {
      const { m, side } = await loadMatch(uid, b.match);
      if (m.status !== "battle" && m.status !== "deploy") throw httpError("wrong_phase");
      await ensureState(m.id);
      return await act(m, side, { type: "resign", side }, uid);
    },
    async draw_offer(uid, b) {
      const { m, side } = await loadMatch(uid, b.match);
      if (m.status !== "battle") throw httpError("wrong_phase");
      if (m.draw_offer_by && m.draw_offer_by !== uid) {
        // both offered: that's agreement
        return await act(m, side, { type: "draw" }, uid);
      }
      await dal.updateMatch(m.id, { draw_offer_by: uid, updated_at: iso(now()), version: m.version + 1 });
      await sendState(m, { kind: "draw_offer", side });
      return { ok: true };
    },
    async draw_answer(uid, b) {
      const { m, side } = await loadMatch(uid, b.match);
      if (m.status !== "battle" || !m.draw_offer_by || m.draw_offer_by === uid) throw httpError("wrong_phase", "There's no draw offer to answer.");
      if (b.accept) return await act(m, side, { type: "draw" }, uid);
      await dal.updateMatch(m.id, { draw_offer_by: null, updated_at: iso(now()), version: m.version + 1 });
      await sendState(m, { kind: "draw_declined", side });
      return { ok: true };
    },
    /** The opponent has been silent too long: claim the win. */
    async claim(uid, b) {
      const { m, players, side } = await loadMatch(uid, b.match);
      if (m.status !== "battle" && m.status !== "deploy") throw httpError("wrong_phase");
      const opp = players.find((p) => p.side !== side);
      if (!opp || now() - Date.parse(opp.last_seen) < LIMITS.ABANDON_MS) throw httpError("too_early");
      await ensureState(m.id);
      return await act(m, opp.side, { type: "forfeit", side: opp.side }, null, [{ t: "abandoned", side: opp.side }]);
    },
  };

  async function handle(uid, body) {
    try {
      if (!body || typeof body !== "object" || typeof body.op !== "string") throw httpError("bad_request");
      if (!uid) throw httpError("not_signed_in");
      const fn = OPS[body.op];
      if (!fn) throw httpError("bad_request", "Unknown operation.");
      const out = await fn(uid, body);
      return { status: 200, body: out };
    } catch (e) {
      if (e instanceof HttpError) return { status: e.status, body: { error: e.code, message: e.message } };
      const msg = String((e && e.message) || e);
      const rule = msg.match(/ROE:\s*(.*)$/s);
      if (rule) return { status: 409, body: { error: "rule", message: rule[1].trim() } };
      return { status: 500, body: { error: "server", message: "The game server had a problem. Try again." }, internal: msg };
    }
  }

  return { handle, OPS };
}
