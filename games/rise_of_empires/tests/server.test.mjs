// End-to-end tests for the multiplayer server (supabase/functions/rise-of-empires/server.js)
// with an in-memory stand-in for the database. Run: node tests/server.test.mjs
import assert from "node:assert/strict";
import { createRoeServer, LIMITS } from "../supabase/functions/rise-of-empires/server.js";
import { mulberry32 } from "../src/rules/rng.js";
import { chooseArmy, chooseDeployment, nextAction } from "../src/ai/ai.js";
import { createMatch, applyDeployment, startBattle, applyAction } from "../src/rules/engine.js";
import { fakeDb as makeFakeDb } from "./fake-db.mjs";

let clock = Date.parse("2026-12-07T12:00:00Z");
const now = () => clock;
const iso = (t = clock) => new Date(t).toISOString();
const fakeDb = () => makeFakeDb({ now });

const STARTER = ["swordsman", "spearman", "archer", "shield_guard", "axeman", "slinger"];
const A = "11111111-1111-4111-8111-111111111111";
const B = "22222222-2222-4222-8222-222222222222";
let passed = 0;
async function test(name, fn) {
  await fn();
  passed++;
  console.log("ok -", name);
}

function setup() {
  const { db, dal } = fakeDb();
  const broadcasts = [];
  const server = createRoeServer({ dal, rng: mulberry32(1234), broadcast: async (id, p) => broadcasts.push(p), now });
  const call = async (uid, body) => {
    const r = await server.handle(uid, body);
    if (r.status !== 200) { const e = new Error(r.body.message); e.code = r.body.error; e.status = r.status; throw e; }
    return r.body;
  };
  return { db, server, call, broadcasts };
}

/** Plays a whole online match through the server with the AI choosing each player's actions. */
async function playOut(call, match, uids) {
  const rng = mulberry32(99);
  for (let step = 0; step < 3000; step++) {
    const v = await call(uids[0], { op: "state", match });
    if (v.match.status === "completed") return v;
    const side = v.state.active;
    const action = nextAction(v.state, side, "normal", rng);
    await call(uids[side], { op: "action", match, action });
    clock += 1000;
  }
  throw new Error("match didn't finish");
}

await test("rejects unsigned and unknown requests", async () => {
  const { server } = setup();
  assert.equal((await server.handle(null, { op: "state" })).status, 401);
  assert.equal((await server.handle(A, { op: "nope" })).status, 400);
  assert.equal((await server.handle(A, null)).status, 400);
});

await test("private lobby: create, join, ready, start, deploy, battle to the end", async () => {
  const { db, call, broadcasts } = setup();
  const { match_id: match, code } = await call(A, { op: "private_create" });
  assert.equal(code.length, 6);
  await call(B, { op: "private_join", code });
  // locked units are refused
  await assert.rejects(call(A, { op: "lobby_set", match, faction: "valor", army: ["paladin"], ready: true }), /unlock|locked/i);
  await call(A, { op: "lobby_set", match, faction: "valor", army: STARTER, ready: true });
  await call(B, { op: "lobby_set", match, faction: "shadow", army: STARTER.slice(0, 5), ready: true });
  await assert.rejects(call(B, { op: "lobby_start", match }), /host/i);
  await call(A, { op: "lobby_start", match });
  let va = await call(A, { op: "state", match });
  assert.equal(va.match.status, "deploy");
  // deployment is hidden: A sees no units of B and B's army list is withheld
  const st = va.state;
  const depA = chooseDeployment(st, 0, mulberry32(5));
  await assert.rejects(call(A, { op: "deploy", match, placements: depA.map((p) => ({ ...p, y: 5 })) }), /deployment zone/i);
  await call(A, { op: "deploy", match, placements: depA });
  const vb = await call(B, { op: "state", match });
  assert.equal(vb.state.units.filter((u) => u.side === 0).length, 0, "B must not see A's deployment");
  assert.equal(vb.players[0].army, null, "B must not see A's army list during deployment");
  const depB = chooseDeployment(vb.state, 1, mulberry32(6));
  await call(B, { op: "deploy", match, placements: depB });
  va = await call(A, { op: "state", match });
  assert.equal(va.match.status, "battle");
  assert.equal(va.state.units.length, STARTER.length + 5);
  assert.ok(broadcasts.some((b) => b.kind === "start"));
  // wrong player can't act; client dice are ignored
  const wrong = va.state.active === 0 ? B : A;
  await assert.rejects(call(wrong, { op: "action", match, action: { type: "end" } }), /not your turn/i);
  const final = await playOut(call, match, [A, B]);
  assert.equal(final.match.status, "completed");
  assert.equal(db.completed, 1);
  assert.ok(db.events.length > 5);
});

await test("public matchmaking pairs two players and starts deployment", async () => {
  const { call } = setup();
  const r1 = await call(A, { op: "queue_join", faction: "frostborn", army: STARTER });
  assert.equal(r1.match_id, null);
  const r2 = await call(B, { op: "queue_join", faction: "emerald", army: STARTER });
  assert.ok(r2.match_id);
  const q = await call(A, { op: "queue_status" });
  assert.equal(q.match_id, r2.match_id);
  const v = await call(A, { op: "state", match: q.match_id });
  assert.equal(v.match.status, "deploy");
  assert.equal(v.state.players[0].faction, "frostborn");
});

await test("turn timer ends a stalled turn; three misses forfeit", async () => {
  const { call } = setup();
  const { match_id: match, code } = await call(A, { op: "private_create" });
  await call(B, { op: "private_join", code });
  await call(A, { op: "lobby_set", match, faction: "valor", army: STARTER, ready: true });
  await call(B, { op: "lobby_set", match, faction: "valor", army: STARTER, ready: true });
  await call(A, { op: "lobby_start", match });
  // nobody deploys: the deployment timer places both armies
  clock += LIMITS.DEPLOY_MS + 1000;
  let v = await call(A, { op: "state", match });
  assert.equal(v.match.status, "battle");
  const first = v.state.active;
  for (let i = 0; i < LIMITS.TIMEOUTS_TO_FORFEIT; i++) {
    // the stalled side misses its turn; the other side ends its turn properly
    clock += LIMITS.TURN_MS + LIMITS.TURN_GRACE_MS + 1000;
    await call(A, { op: "ping", match });
    v = await call(A, { op: "state", match });
    if (v.match.status === "completed") break;
    await call(v.state.active === 0 ? A : B, { op: "action", match, action: { type: "end" } });
  }
  v = await call(A, { op: "state", match });
  assert.equal(v.match.status, "completed");
  assert.equal(v.match.winnerSide, 1 - first);
});

await test("disconnected opponent: claim only after the abandon window", async () => {
  const { call } = setup();
  const { match_id: match, code } = await call(A, { op: "private_create" });
  await call(B, { op: "private_join", code });
  await call(A, { op: "lobby_set", match, faction: "valor", army: STARTER, ready: true });
  await call(B, { op: "lobby_set", match, faction: "valor", army: STARTER, ready: true });
  await call(A, { op: "lobby_start", match });
  await assert.rejects(call(A, { op: "claim", match }), /still connected/i);
  clock += LIMITS.ABANDON_MS + 1000;
  await call(A, { op: "ping", match });
  const r = await call(A, { op: "claim", match });
  assert.ok(r.results);
  const v = await call(A, { op: "state", match });
  assert.equal(v.match.winnerSide, 0);
});

await test("single player: replay with the server seed pays; tampering is rejected", async () => {
  const { call } = setup();
  const army = chooseArmy("valor", "normal", mulberry32(3), new Set());
  const oppArmy = chooseArmy("savage", "normal", mulberry32(4), null);
  const { soloId, seed } = await call(A, { op: "solo_start", difficulty: "normal", faction: "valor", army, map: "frozen_fortress", opponentFaction: "savage", opponentArmy: oppArmy });
  // play locally exactly like the client: dice from the server seed, AI decisions from its own rng
  const state = createMatch({ mapId: "frozen_fortress", players: [{ faction: "valor", army }, { faction: "savage", army: oppArmy }] });
  const aiRng = mulberry32(77);
  const dep = [chooseDeployment(state, 0, aiRng), chooseDeployment(state, 1, aiRng)];
  applyDeployment(state, 0, dep[0]);
  applyDeployment(state, 1, dep[1]);
  const dice = mulberry32(seed);
  startBattle(state, dice);
  const actions = [];
  while (state.phase === "battle" && actions.length < 3000) {
    const a = nextAction(state, state.active, state.active === 0 ? "hard" : "normal", aiRng);
    const r = applyAction(state, a, dice);
    assert.ok(r.ok, r.error);
    actions.push(a);
  }
  const expected = state.winner === 0 ? "win" : state.winner === 1 ? "loss" : "draw";
  const bad = actions.slice();
  const k = bad.findIndex((a) => a.type === "move");
  bad[k] = { ...bad[k], x: bad[k].x === 0 ? 9 : 0 };
  await assert.rejects(call(A, { op: "solo_finish", soloId, deployments: dep, actions: bad }), /verified/i);
  await assert.rejects(call(A, { op: "solo_finish", soloId, deployments: dep, actions: actions.slice(0, 10) }), /verified|finished/i);
  const r = await call(A, { op: "solo_finish", soloId, deployments: dep, actions });
  assert.equal(r.result, expected);
  const again = await call(A, { op: "solo_finish", soloId, deployments: dep, actions });
  assert.equal(again.repeat, true, "a match pays once");
  await assert.rejects(call(B, { op: "solo_finish", soloId, deployments: dep, actions }), /wasn't found/i);
});

console.log(`\n${passed} server tests passed`);
