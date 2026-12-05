// Multiplayer server tests, run against the in-memory database in fakeDb.mjs, which mirrors supabase/schema.sql:
// the open-code unique index, seat constraints, the action guard trigger, the
// dedupe index and sms_commit's version check.
import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { fakeDb } from "./fakeDb.mjs";
import { cardsJson, locationsJson, seeded, rules } from "./helpers.mjs";
import { createGameServer, SERVER_LIMITS } from "../supabase/functions/super-mario-shuffle/server.js";
import { createAI } from "../js/aiManager.js";

function setup(seed = 1) {
  const db = fakeDb();
  const server = createGameServer({
    cardsJson,
    locationsJson,
    dal: db.dal,
    rng: seeded(seed),
    hashCode: async (code) => createHash("sha256").update("secret:" + code).digest("hex"),
    now: db.now,
  });
  return { db, server };
}

const HOST = "11111111-1111-4111-8111-111111111111";
const GUEST = "22222222-2222-4222-8222-222222222222";
const OTHER = "33333333-3333-4333-8333-333333333333";

async function call(server, uid, body, meta = { ipHash: "ip-" + uid }) {
  return server.handle(uid, body, meta);
}

async function lobby(seed) {
  const { db, server } = setup(seed);
  const c = await call(server, HOST, { op: "create", name: "Mario Fan" });
  assert.equal(c.status, 200, JSON.stringify(c.body));
  const j = await call(server, GUEST, { op: "join", code: c.body.code, name: "Luigi Fan" });
  assert.equal(j.status, 200, JSON.stringify(j.body));
  return { db, server, roomId: c.body.roomId, code: c.body.code };
}

test("host creates a room with a 4-digit code that is stored only as a hash", async () => {
  const { db, server } = setup();
  const r = await call(server, HOST, { op: "create", name: "Gaby" });
  assert.equal(r.status, 200);
  assert.match(r.body.code, /^\d{4}$/);
  const room = db.rooms.get(r.body.roomId);
  assert.ok(!JSON.stringify(room).includes(`"${r.body.code}"`), "plain code is not stored");
  assert.equal(room.status, "waiting");
  assert.equal(r.body.view.isHost, true);
  assert.equal(r.body.view.canStart, false);
  assert.equal(db.views.size, 1);
});

test("joining: invalid code, unknown room, full room, started match, expired room, own room", async () => {
  const { db, server, roomId, code } = await lobby(2);
  assert.equal((await call(server, OTHER, { op: "join", code: "12a4" })).body.error, "invalid_code");
  const wrong = code === "0000" ? "0001" : "0000";
  assert.equal((await call(server, OTHER, { op: "join", code: wrong })).body.error, "room_not_found");
  assert.equal((await call(server, OTHER, { op: "join", code })).body.error, "room_full");
  const again = await call(server, GUEST, { op: "join", code });
  assert.equal(again.status, 200);
  assert.equal(again.body.rejoined, true, "same session rejoins instead of failing");
  assert.equal((await call(server, HOST, { op: "start", roomId })).status, 200);
  assert.equal((await call(server, OTHER, { op: "join", code })).body.error, "match_started");

  const s2 = setup(3);
  const c = await call(s2.server, HOST, { op: "create" });
  s2.db.tick(SERVER_LIMITS.WAITING_MINUTES * 60000 + 1000);
  assert.equal((await call(s2.server, GUEST, { op: "join", code: c.body.code })).body.error, "room_expired");
  void db;
});

test("wrong codes are rate limited per player and per network", async () => {
  const { server } = setup(4);
  await call(server, HOST, { op: "create" });
  let last;
  for (let i = 0; i < SERVER_LIMITS.JOIN_MAX_FAILURES + 1; i++) last = await call(server, OTHER, { op: "join", code: String(9000 + i) }, { ipHash: "same-net" });
  assert.equal(last.body.error, "too_many_attempts");
  const fromSameNet = await call(server, GUEST, { op: "join", code: "1234" }, { ipHash: "same-net" });
  assert.equal(fromSameNet.body.error, "too_many_attempts");
});

test("only the host can start, and only with two players", async () => {
  const { server } = setup(5);
  const c = await call(server, HOST, { op: "create" });
  assert.equal((await call(server, HOST, { op: "start", roomId: c.body.roomId })).body.error, "need_two_players");
  await call(server, GUEST, { op: "join", code: c.body.code });
  assert.equal((await call(server, GUEST, { op: "start", roomId: c.body.roomId })).body.error, "not_host");
  assert.equal((await call(server, OTHER, { op: "start", roomId: c.body.roomId })).body.error, "not_in_room");
  const ok = await call(server, HOST, { op: "start", roomId: c.body.roomId });
  assert.equal(ok.status, 200);
  assert.equal(ok.body.view.game.phase, "CARD_SELECTION");
});

test("views never reveal the opponent's hand or face-down cards", async () => {
  const { db, server, roomId } = await lobby(6);
  await call(server, HOST, { op: "start", roomId });
  const secret = db.rooms.get(roomId).game_state.match;
  const guestView = db.views.get(roomId + ":" + GUEST).view;
  const text = JSON.stringify(guestView);
  for (const c of secret.players[0].hand) assert.ok(!text.includes(c.uid), "host hand uid leaked to guest");
  for (const c of secret.decks.character.slice(-5)) assert.ok(!text.includes(c.uid), "deck order leaked");
  assert.equal(guestView.game.players[0].hand.length, 0);
});

test("server rejects out-of-turn, illegal and smuggled actions", async () => {
  const { db, server, roomId } = await lobby(7);
  await call(server, HOST, { op: "start", roomId });
  const hostView = db.views.get(roomId + ":" + HOST).view.game;
  const r1 = await call(server, HOST, { op: "act", roomId, action: { type: "reveal", uid: hostView.players[0].hand[0].uid } });
  assert.equal(r1.status, 422);
  const r2 = await call(server, HOST, { op: "act", roomId, action: { type: "submit", plays: [{ uid: hostView.players[0].hand[0].uid, loc: 0 }] } });
  assert.equal(r2.status, 422);
  assert.match(r2.body.message, /must play 2/);
  const r3 = await call(server, HOST, { op: "act", roomId, action: { type: "submit", plays: [], power: 999, state: { round: 6 } } });
  assert.equal(r3.status, 422);
  const r4 = await call(server, OTHER, { op: "act", roomId, action: { type: "endMoves" } });
  assert.equal(r4.body.error, "not_in_room");
  assert.equal(db.rooms.get(roomId).game_state.match.round, 1);
});

test("a retried action with the same id is applied once", async () => {
  const { db, server, roomId } = await lobby(8);
  await call(server, HOST, { op: "start", roomId });
  const ai = createAI(rules, "medium", seeded(1));
  const action = ai.decide(db.views.get(roomId + ":" + HOST).view.game);
  const a = await call(server, HOST, { op: "act", roomId, action, actionId: "abc-1" });
  assert.equal(a.status, 200);
  const b = await call(server, HOST, { op: "act", roomId, action, actionId: "abc-1" });
  assert.equal(b.status, 200, "a retry reports success instead of an error");
  assert.equal(b.body.duplicate, true);
  assert.equal(db.actions.filter((x) => x.client_action_id === "abc-1").length, 1);
});

test("simultaneous submissions from both players are both applied (version check + retry)", async () => {
  const { db, server, roomId } = await lobby(9);
  await call(server, HOST, { op: "start", roomId });
  const aiH = createAI(rules, "medium", seeded(1));
  const aiG = createAI(rules, "medium", seeded(2));
  const hAct = aiH.decide(db.views.get(roomId + ":" + HOST).view.game);
  const gAct = aiG.decide(db.views.get(roomId + ":" + GUEST).view.game);
  // Make the first commit lose the race once: the dal rejects a stale version.
  const realCommit = db.dal.commit;
  let raced = false;
  db.dal.commit = async (c) => {
    if (!raced) {
      raced = true;
      await call(server, GUEST, { op: "act", roomId, action: gAct, actionId: "g1" });
    }
    return realCommit(c);
  };
  const r = await call(server, HOST, { op: "act", roomId, action: hAct, actionId: "h1" });
  db.dal.commit = realCommit;
  assert.equal(r.status, 200, JSON.stringify(r.body));
  const m = db.rooms.get(roomId).game_state.match;
  assert.ok(m.phase === "REVEAL_PHASE" || m.round > 1 || m.phase === "ABILITY_RESOLUTION", "both submissions landed: " + m.phase);
});

async function playToEnd(server, db, roomId, levels = ["hard", "medium"]) {
  const ais = [createAI(rules, levels[0], seeded(11)), createAI(rules, levels[1], seeded(12))];
  const ids = [HOST, GUEST];
  let n = 0;
  for (;;) {
    const room = db.rooms.get(roomId);
    if (room.status !== "active") break;
    let acted = false;
    for (const p of [0, 1]) {
      // Each client only uses the view the server gave it.
      const v = db.views.get(roomId + ":" + ids[p]).view;
      const a = ais[p].decide(v.game);
      if (!a) continue;
      const r = await call(server, ids[p], { op: "act", roomId, action: a, actionId: `${p}-${++n}` });
      assert.equal(r.status, 200, `${r.body.message} (${JSON.stringify(a)})`);
      acted = true;
    }
    assert.ok(acted, "stalled");
  }
}

test("two clients play a complete match through the server and see identical results", async () => {
  const { db, server, roomId } = await lobby(10);
  await call(server, HOST, { op: "start", roomId });
  await playToEnd(server, db, roomId);
  const room = db.rooms.get(roomId);
  assert.equal(room.status, "completed");
  const hv = db.views.get(roomId + ":" + HOST).view.game;
  const gv = db.views.get(roomId + ":" + GUEST).view.game;
  assert.equal(hv.phase, "MATCH_COMPLETE");
  assert.deepEqual(hv.result, gv.result);
  assert.deepEqual(hv.totals.locs, gv.totals.locs);
  assert.deepEqual(hv.lanes, gv.lanes, "at the end every card is face up and both boards match");
  assert.equal(room.current_round, 6);
  // No more game actions once completed.
  const late = await call(server, HOST, { op: "act", roomId, action: { type: "endMoves" } });
  assert.equal(late.body.error, "not_active");
});

test("rematch needs both players and starts a fresh match in the same room", async () => {
  const { db, server, roomId } = await lobby(13);
  await call(server, HOST, { op: "start", roomId });
  await playToEnd(server, db, roomId, ["easy", "easy"]);
  let r = await call(server, HOST, { op: "rematch", roomId });
  assert.deepEqual(r.body.view.rematch, [true, false]);
  r = await call(server, GUEST, { op: "rematch", roomId });
  assert.equal(r.body.view.status, "active");
  assert.equal(r.body.view.game.round, 1);
  assert.equal(r.body.view.matchNumber, 2);
});

test("leaving mid-match forfeits; claiming a win needs the opponent to be gone", async () => {
  const { db, server, roomId } = await lobby(14);
  await call(server, HOST, { op: "start", roomId });
  for (const p of db.players) if (p.room_id === roomId) p.last_seen = new Date(db.now()).toISOString();
  assert.equal((await call(server, HOST, { op: "claim", roomId })).body.error, "opponent_connected");
  db.tick(SERVER_LIMITS.DISCONNECT_MS + 5000);
  const host = db.players.find((p) => p.player_id === HOST);
  host.last_seen = new Date(db.now()).toISOString();
  const c = await call(server, HOST, { op: "claim", roomId });
  assert.equal(c.status, 200);
  assert.equal(c.body.view.game.result.winner, 0);
  assert.equal(c.body.view.game.result.reason, "disconnect");

  const second = await lobby(15);
  await call(second.server, HOST, { op: "start", roomId: second.roomId });
  const l = await call(second.server, GUEST, { op: "leave", roomId: second.roomId });
  assert.equal(l.status, 200);
  const hv = second.db.views.get(second.roomId + ":" + HOST).view;
  assert.equal(hv.status, "completed");
  assert.equal(hv.game.result.winner, 0);
  assert.equal(hv.endedBy, "guestLeft");
});

test("a guest leaving the lobby frees the seat for someone else", async () => {
  const { db, server, roomId, code } = await lobby(16);
  await call(server, GUEST, { op: "leave", roomId });
  assert.equal(db.rooms.get(roomId).guest_player_id, null);
  const hv = db.views.get(roomId + ":" + HOST).view;
  assert.equal(hv.players[1].joined, false);
  const j = await call(server, OTHER, { op: "join", code });
  assert.equal(j.status, 200);
});

test("resume lists rooms to reconnect to; sync returns the current view", async () => {
  const { server, roomId } = await lobby(17);
  await call(server, HOST, { op: "start", roomId });
  const r = await call(server, GUEST, { op: "resume" });
  assert.equal(r.body.rooms[0].roomId, roomId);
  assert.equal(r.body.rooms[0].you, 1);
  const s = await call(server, GUEST, { op: "sync", roomId });
  assert.equal(s.body.view.game.you, 1);
  assert.equal((await call(server, OTHER, { op: "sync", roomId })).body.error, "not_in_room");
  assert.equal((await server.handle(null, { op: "resume" })).status, 401);
});

test("public rooms: listed by host name, joinable from the list, private rooms never listed", async () => {
  const { db, server } = setup(11);
  const pub = await call(server, HOST, { op: "create", name: "Peach", visibility: "public" });
  assert.equal(pub.status, 200, JSON.stringify(pub.body));
  assert.equal(pub.body.view.isPublic, true);
  const priv = await call(server, OTHER, { op: "create", name: "Daisy" });
  assert.equal(priv.body.view.isPublic, false, "rooms are private unless asked");

  const list = await call(server, GUEST, { op: "listPublic" });
  assert.equal(list.status, 200, JSON.stringify(list.body));
  assert.deepEqual(list.body.rooms, [{ roomId: pub.body.roomId, hostName: "Peach" }]);
  assert.equal((await call(server, HOST, { op: "listPublic" })).body.rooms.length, 0, "your own room isn't offered to you");

  // A private room can't be joined by id, and a bad id is just "gone".
  assert.equal((await call(server, GUEST, { op: "joinPublic", roomId: priv.body.roomId })).body.error, "game_gone");
  assert.equal((await call(server, GUEST, { op: "joinPublic", roomId: "not-a-room" })).body.error, "game_gone");

  const j = await call(server, GUEST, { op: "joinPublic", roomId: pub.body.roomId, name: "Toad" });
  assert.equal(j.status, 200, JSON.stringify(j.body));
  assert.equal(j.body.view.you, 1);
  assert.deepEqual(j.body.view.players.map((p) => p.name), ["Peach", "Toad"]);
  assert.equal((await call(server, OTHER, { op: "listPublic" })).body.rooms.length, 0, "full rooms drop off the list");
  assert.equal((await call(server, OTHER, { op: "joinPublic", roomId: pub.body.roomId })).body.error, "room_full");
  assert.equal(db.rooms.get(pub.body.roomId).is_public, true);
});

test("public rooms drop off the list when the host goes quiet, and come back when they return", async () => {
  const { db, server } = setup(12);
  const pub = await call(server, HOST, { op: "create", name: "Yoshi", visibility: "public" });
  assert.equal((await call(server, GUEST, { op: "listPublic" })).body.rooms.length, 1);
  db.tick(SERVER_LIMITS.DISCONNECT_MS + 1000);
  assert.equal((await call(server, GUEST, { op: "listPublic" })).body.rooms.length, 0, "host stopped sending heartbeats");
  db.dal.heartbeat(pub.body.roomId, HOST);
  assert.equal((await call(server, GUEST, { op: "listPublic" })).body.rooms.length, 1);
  await call(server, HOST, { op: "leave", roomId: pub.body.roomId });
  assert.equal((await call(server, GUEST, { op: "listPublic" })).body.rooms.length, 0, "closed rooms are gone");
});
