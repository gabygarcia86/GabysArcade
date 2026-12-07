/* Multiplayer server tests: an in-memory stand-in for the database and a fake clock. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { createDroidServer, SERVER_LIMITS } from "../supabase/functions/droid-factory/server.js";
import { ARENA_BY_ID } from "../src/data/arenas.js";
import { hasLineOfSight } from "../src/rules/geometry.js";
import { STARTER_ITEMS, defaultBuild, MULTIPLAYER_REWARD, payout } from "../src/data/catalog.js";

const HOST = "11111111-1111-4111-8111-111111111111";
const GUEST = "22222222-2222-4222-8222-222222222222";
const STRANGER = "33333333-3333-4333-8333-333333333333";
const MATCH = "44444444-4444-4444-8444-444444444444";

function setup({ hostBuild = defaultBuild("Host Bot"), guestBuild = defaultBuild("Guest Bot"), arena = "frozen", hostOwns = STARTER_ITEMS } = {}) {
  let wall = 1_000_000;
  const db = {
    match: {
      id: MATCH, status: "waiting", visibility: "private", host_id: HOST, guest_id: GUEST, host_name: "Host", guest_name: "Guest",
      host_build: hostBuild, guest_build: guestBuild, host_ready: true, guest_ready: true, arena_id: arena, forfeit_by: null,
    },
    state: null,
    results: {},
    completeCalls: 0,
    broadcasts: [],
    inventory: { [HOST]: [...hostOwns], [GUEST]: [...STARTER_ITEMS] },
    upgrades: { [HOST]: {}, [GUEST]: {} },
  };
  const dal = {
    async getMatch() { return structuredClone(db.match); },
    async getInventory(uid) { return db.inventory[uid] || []; },
    async getUpgrades(uid) { return db.upgrades[uid] || {}; },
    async startMatch(id, state, arenaId, seed) {
      if (db.match.status !== "waiting") return null;
      Object.assign(db.match, { status: "active", arena_id: arenaId, seed, fight_at: new Date(wall + 4500).toISOString() });
      db.state = { state: structuredClone(state), version: 0 };
      return structuredClone(db.match);
    },
    async getState() { return db.state && structuredClone(db.state); },
    async saveState(id, state, expected) {
      if (db.state.version !== expected) return false;
      db.state = { state: structuredClone(state), version: expected + 1 };
      return true;
    },
    // mirrors droid_factory_complete_match + award_match_rewards: pays each player once
    async completeMatch(id, winner, reason) {
      db.completeCalls += 1;
      if (db.match.status === "active") Object.assign(db.match, { status: "finished", winner_id: winner, end_reason: reason });
      for (const uid of [HOST, GUEST]) {
        if (db.results[uid]) continue;
        const result = winner === null ? "draw" : winner === uid ? "win" : "loss";
        db.results[uid] = { result, reward: payout(MULTIPLAYER_REWARD, result) };
      }
      return structuredClone(db.results);
    },
    async getResults() { return structuredClone(db.results); },
  };
  const server = createDroidServer({ dal, clock: () => wall, rng: () => 0.5, broadcast: async (id, p) => { db.broadcasts.push(p); } });
  const call = async (uid, body) => server.handle(uid, { match: MATCH, ...body });
  return {
    db, server, call,
    advance(ms) { wall += ms; },
    matchNow() { return wall - Date.parse(db.match.fight_at); },
  };
}

async function startedMatch(opts) {
  const S = setup(opts);
  const r = await S.call(HOST, { op: "start" });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal(r.body.status, "active");
  S.advance(4500 + 500); // fight has started, 500 ms in
  return S;
}

test("only the two players can use a match", async () => {
  const S = setup();
  const r = await S.call(STRANGER, { op: "start" });
  assert.equal(r.status, 403);
  assert.equal(r.body.error, "not_in_match");
  const anon = await S.server.handle(null, { op: "sync", match: MATCH });
  assert.equal(anon.status, 401);
});

test("start re-checks builds against the server inventory", async () => {
  const cheat = { ...defaultBuild("Cheater"), weapons: ["w_rail", "w_swarm"] };
  const S = setup({ hostBuild: cheat });
  const r = await S.call(HOST, { op: "start" });
  assert.equal(r.status, 409);
  assert.equal(r.body.error, "bad_build");
  assert.equal(S.db.match.status, "waiting");
});

test("start happens once, and sync returns server-computed stats", async () => {
  const S = await startedMatch();
  const again = await S.call(GUEST, { op: "start" });
  assert.equal(again.body.status, "active");
  const sync = await S.call(GUEST, { op: "sync" });
  assert.equal(sync.status, 200);
  assert.equal(sync.body.arenaId, "frozen");
  assert.equal(sync.body.fighters.length, 2);
  assert.ok(sync.body.fighters[0].st.health > 0);
  assert.ok(Math.abs(sync.body.now - 500) < 1);
});

test("the client cannot set health, damage or the winner", async () => {
  const S = await startedMatch();
  const r = await S.call(HOST, {
    op: "tick", samples: [], actions: [], ack: 0,
    fighters: [{ hp: 9999 }, { hp: 0 }], winner: 0, over: true, damage: 99999, reward: 1e9,
  });
  assert.equal(r.status, 200);
  assert.equal(r.body.over, false);
  assert.equal(r.body.fighters[1].hp, r.body.fighters[1].mhp);
  assert.equal(r.body.fighters[0].hp, r.body.fighters[0].mhp);
  assert.equal(S.db.completeCalls, 0);
});

test("teleporting and driving through walls are rejected", async () => {
  const S = await startedMatch();
  const f0 = (await S.call(HOST, { op: "sync" })).body.fighters[0];
  const t = Math.round(S.matchNow());
  // 30 m in 100 ms is impossible
  const r = await S.call(HOST, { op: "tick", samples: [[t - 100, f0.x, f0.z, 0, 0], [t, f0.x + 30, f0.z, 0, 0]], actions: [], ack: 0 });
  assert.equal(r.body.corrected, true);
  S.advance(300);
  const r2 = await S.call(HOST, { op: "tick", samples: [], actions: [], ack: 0 });
  assert.ok(Math.abs(r2.body.fighters[0].x - f0.x) < 0.01, "stayed at the last valid position");
  // a normal step is accepted
  const t2 = Math.round(S.matchNow());
  const r3 = await S.call(HOST, { op: "tick", samples: [[t2, f0.x + 0.3, f0.z, 0, 0]], actions: [], ack: 0 });
  assert.equal(r3.body.corrected, false);
});

test("shots are resolved by the server; duplicate shot ids are ignored", async () => {
  const S = await startedMatch({ arena: "frozen" });
  // both droids drove into the open, in clear line of sight (as validated earlier)
  const a = { x: 6, z: -4, yaw: 0 }, b = { x: 6, z: 4, yaw: Math.PI };
  assert.ok(hasLineOfSight(ARENA_BY_ID.frozen, a.x, a.z, b.x, b.z));
  const st = S.db.state.state;
  [a, b].forEach((p, i) => { Object.assign(st.sim.f[i], p); st.tracks[i] = [[0, p.x, p.z, p.yaw, 0]]; });
  let t = Math.round(S.matchNow());
  const shot = { t, a: "fire", slot: 0, yaw: 0, dist: 8, key: 1 };
  const r = await S.call(HOST, { op: "tick", samples: [[t, a.x, a.z, 0, 0]], actions: [shot, { ...shot }], ack: 0 });
  assert.equal(r.status, 200);
  assert.equal(r.body.events.filter((e) => e.type === "shot" && e.i === 0).length, 1, "the replayed key fired nothing");
  for (let k = 0; k < 6; k++) {
    S.advance(200);
    t = Math.round(S.matchNow());
    await S.call(GUEST, { op: "tick", samples: [[t, b.x, b.z, b.yaw, 0]], actions: [], ack: 0 });
  }
  const end = await S.call(HOST, { op: "tick", samples: [], actions: [], ack: 0 });
  const g = end.body.fighters[1];
  assert.ok(g.hp < g.mhp, "the guest took damage computed by the server");
  assert.equal(end.body.fighters[0].shots, 1);
  assert.ok(S.db.broadcasts.some((p) => p.events.some((e) => e.type === "hit")), "the hit was broadcast");
});

test("forfeit ends the match once and rewards are paid once", async () => {
  const S = await startedMatch();
  const r = await S.call(GUEST, { op: "forfeit" });
  assert.equal(r.status, 200);
  assert.equal(r.body.over, true);
  assert.equal(r.body.winner, 0);
  assert.equal(r.body.rewards[HOST].reward, MULTIPLAYER_REWARD);
  assert.equal(r.body.rewards[GUEST].reward, MULTIPLAYER_REWARD / 2);
  const again = await S.call(GUEST, { op: "forfeit" });
  assert.equal(again.body.over, true);
  const tick = await S.call(HOST, { op: "tick", samples: [], actions: [], ack: 0 });
  assert.equal(tick.body.over, true);
  assert.equal(S.db.completeCalls, 1);
  assert.equal(S.db.results[HOST].reward, MULTIPLAYER_REWARD);
});

test("a player who goes silent loses by disconnect", async () => {
  const S = await startedMatch();
  S.advance(SERVER_LIMITS.SILENT_FORFEIT_MS + 1000);
  const r = await S.call(HOST, { op: "tick", samples: [], actions: [], ack: 0 });
  assert.equal(r.body.over, true);
  assert.equal(r.body.reason, "disconnect");
  assert.equal(r.body.winner, 0);
  assert.equal(S.db.results[HOST].result, "win");
});

test("a match runs to a time-out result without client input", async () => {
  const S = await startedMatch();
  let last;
  for (let k = 0; k < 200 && !(last && last.body.over); k++) {
    S.advance(1000);
    const who = k % 2 ? HOST : GUEST;
    last = await S.call(who, { op: "tick", samples: [], actions: [], ack: 0 });
  }
  assert.equal(last.body.over, true);
  assert.equal(last.body.reason, "time");
  assert.equal(last.body.winner, -1);
  assert.equal(S.db.results[HOST].result, "draw");
  assert.equal(S.db.results[GUEST].reward, MULTIPLAYER_REWARD / 2);
});
