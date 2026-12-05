/*
 * Server-authoritative multiplayer logic for Super Mario Shuffle.
 *
 * This file is plain JavaScript with no Supabase or Deno specifics. It talks to the
 * database through a small data-access object (dal), so the same code runs:
 *   - in the Supabase Edge Function (entry.js wires dal to supabase-js), and
 *   - in Node tests (tests/server.test.mjs wires dal to an in-memory fake).
 *
 * Every game action goes through rules.apply() on the full secret state, which only
 * the server holds. Each player receives a redacted view (rules.viewFor), written to
 * their own row in game_views. Row Level Security lets a player read only their row.
 */
import { createRules, PHASE } from "../../../js/gameRules.js";
import { buildCardDb } from "../../../js/cardManager.js";

export const SERVER_LIMITS = Object.freeze({
  WAITING_MINUTES: 30,
  ACTIVE_MINUTES: 120,
  JOIN_WINDOW_MS: 10 * 60 * 1000,
  JOIN_MAX_FAILURES: 10,
  CREATE_WINDOW_MS: 10 * 60 * 1000,
  CREATE_MAX: 8,
  DISCONNECT_MS: 75 * 1000,
  COMMIT_RETRIES: 5,
  NAME_MAX: 16,
  PUBLIC_LIST_MAX: 20,
});

export class HttpError extends Error {
  constructor(status, code, message) {
    super(message || code);
    this.status = status;
    this.code = code;
  }
}

const ERR = {
  invalid_code: [400, "Room codes are 4 digits."],
  room_not_found: [404, "No room uses that code."],
  game_gone: [404, "That game isn't available any more. Pick another one."],
  room_full: [409, "That room already has 2 players."],
  room_expired: [410, "That room has expired. Ask your friend to host a new game."],
  match_started: [409, "That match has already started."],
  too_many_attempts: [429, "Too many wrong codes. Wait a few minutes and try again."],
  too_many_rooms: [429, "You've hosted a lot of rooms recently. Wait a few minutes."],
  not_in_room: [403, "You're not a player in that room."],
  not_host: [403, "Only the host can start the match."],
  need_two_players: [409, "Waiting for Player 2 to join."],
  not_active: [409, "This match isn't in progress."],
  not_completed: [409, "The match isn't over yet."],
  opponent_connected: [409, "Your opponent is still connected."],
  room_closed: [410, "This room has closed."],
  bad_request: [400, "Bad request."],
  busy: [503, "The server is busy. Try again."],
};
function httpError(code, message) {
  const [status, text] = ERR[code] || [400, code];
  return new HttpError(status, code, message || text);
}

export function cleanName(raw, fallback) {
  const tidy = String(raw || "")
    .replace(/\s+/g, " ")
    .replace(/[\p{Cc}\p{Cf}<>]/gu, "")
    .trim();
  const cut = Array.from(tidy).slice(0, SERVER_LIMITS.NAME_MAX).join("").trim();
  return cut || fallback;
}

/**
 * @param {object} opts
 * @param {object} opts.cardsJson, opts.locationsJson  game data
 * @param {object} opts.dal      data access (see entry.js for the Supabase version)
 * @param {() => number} opts.rng  cryptographic random in [0, 1)
 * @param {(code: string) => Promise<string>} opts.hashCode  keyed hash of a room code
 * @param {() => number} [opts.now]
 */
export function createGameServer({ cardsJson, locationsJson, dal, rng, hashCode, now = () => Date.now() }) {
  const rules = createRules(buildCardDb(cardsJson, locationsJson));
  const iso = (ms) => new Date(ms).toISOString();

  function randomCode() {
    return String(Math.floor(rng() * 10000)).padStart(4, "0");
  }

  function playerIndex(room, uid) {
    if (room.host_player_id === uid) return 0;
    if (room.guest_player_id === uid) return 1;
    return -1;
  }

  /** What one player sees: lobby info plus the redacted match view. */
  function buildView(room, gs, idx) {
    const names = gs.names || [null, null];
    const match = gs.match || null;
    return {
      roomId: room.id,
      status: room.status,
      you: idx,
      isHost: idx === 0,
      isPublic: !!gs.isPublic,
      players: [0, 1].map((i) => ({ name: names[i], joined: i === 0 ? true : !!room.guest_player_id })),
      canStart: room.status === "waiting" && !!room.guest_player_id,
      rematch: gs.rematch || [false, false],
      endedBy: gs.endedBy || null,
      game: match ? rules.viewFor(match, idx) : null,
      matchNumber: gs.matchNumber || 0,
    };
  }

  function viewsFor(room, gs) {
    const out = [{ player_id: room.host_player_id, player_number: 1, view: buildView(room, gs, 0) }];
    if (room.guest_player_id) out.push({ player_id: room.guest_player_id, player_number: 2, view: buildView(room, gs, 1) });
    return out;
  }

  /**
   * Loads the room, lets `mutate` compute the next state, and commits it with an
   * optimistic version check. A concurrent write makes the commit fail, so we reload
   * and try again: two simultaneous actions can never overwrite each other.
   */
  async function transact(roomId, uid, mutate) {
    for (let attempt = 0; attempt < SERVER_LIMITS.COMMIT_RETRIES; attempt++) {
      const room = await dal.getRoom(roomId);
      if (!room) throw httpError("room_not_found");
      const idx = playerIndex(room, uid);
      if (idx < 0) throw httpError("not_in_room");
      const gs = JSON.parse(JSON.stringify(room.game_state || {}));
      const out = await mutate(room, gs, idx);
      if (!out || out.noop) return { room, view: buildView(room, gs, idx), you: idx, version: room.state_version };
      const next = { ...room, status: out.status || room.status, guest_player_id: out.guest !== undefined ? out.guest : room.guest_player_id };
      const match = gs.match;
      try {
        const version = await dal.commit({
          roomId,
          expectedVersion: room.state_version,
          status: next.status,
          round: match ? Math.min(match.round, 6) : 0,
          turn: match ? match.seq : 0,
          state: gs,
          views: viewsFor(next, gs),
          action: out.action ? { player_id: uid, ...out.action } : null,
          expiresMinutes: next.status === "waiting" ? SERVER_LIMITS.WAITING_MINUTES : SERVER_LIMITS.ACTIVE_MINUTES,
        });
        return { room: { ...next, state_version: version }, view: buildView(next, gs, idx), you: idx, version };
      } catch (err) {
        if (err && err.conflict) continue;
        if (err && err.duplicate) {
          const fresh = await dal.getRoom(roomId);
          return { room: fresh, view: buildView(fresh, fresh.game_state || {}, idx), you: idx, duplicate: true, version: fresh.state_version };
        }
        throw err;
      }
    }
    throw httpError("busy");
  }

  // ---------------------------------------------------------------- actions
  async function create(uid, body) {
    const since = iso(now() - SERVER_LIMITS.CREATE_WINDOW_MS);
    if ((await dal.countRoomsByHostSince(uid, since)) >= SERVER_LIMITS.CREATE_MAX) throw httpError("too_many_rooms");
    await dal.expireStaleRooms(iso(now()));
    await dal.cancelWaitingRoomsByHost(uid);
    const name = cleanName(body.name, "Player 1");
    // Public rooms are listed by host name for anyone to join; private rooms are found
    // only by code. Every room still gets a code, so a public host can share one too.
    const isPublic = body.visibility === "public";
    for (let attempt = 0; attempt < 25; attempt++) {
      const code = randomCode();
      const gs = { names: [name, null], rematch: [false, false], matchNumber: 0, isPublic };
      let room;
      try {
        room = await dal.insertRoom({
          room_code_hash: await hashCode(code),
          host_player_id: uid,
          is_public: isPublic,
          status: "waiting",
          current_round: 0,
          current_turn: 0,
          game_state: gs,
          state_version: 0,
          expires_at: iso(now() + SERVER_LIMITS.WAITING_MINUTES * 60000),
        });
      } catch (err) {
        if (err && err.duplicate) continue; // that code is in use by another open room
        throw err;
      }
      await dal.insertPlayer({ room_id: room.id, player_id: uid, player_number: 1, display_name: name });
      const res = await transact(room.id, uid, () => ({ action: { action_type: "create", round_number: 0, payload: {} } }));
      return { roomId: room.id, code, view: res.view, version: res.version };
    }
    throw httpError("busy");
  }

  async function join(uid, body, meta) {
    const code = String(body.code || "").trim();
    if (!/^\d{4}$/.test(code)) throw httpError("invalid_code");
    const since = iso(now() - SERVER_LIMITS.JOIN_WINDOW_MS);
    if ((await dal.countFailedJoinsSince(uid, meta.ipHash, since)) >= SERVER_LIMITS.JOIN_MAX_FAILURES) throw httpError("too_many_attempts");
    const room = await dal.findOpenRoomByHash(await hashCode(code));
    if (!room) {
      await dal.recordJoinAttempt({ player_id: uid, ip_hash: meta.ipHash, success: false });
      throw httpError("room_not_found");
    }
    return joinRoom(uid, room, body, meta);
  }

  /** Joins a public room picked from the list. Private rooms can't be joined this way. */
  async function joinPublic(uid, body, meta) {
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(body.roomId)) throw httpError("game_gone");
    const room = await dal.getRoom(body.roomId);
    if (!room || !room.is_public || room.status === "cancelled" || room.status === "completed") throw httpError("game_gone");
    if (room.host_player_id !== uid && room.guest_player_id !== uid && room.status === "waiting" && room.guest_player_id) throw httpError("room_full", "Someone else just joined that game. Pick another one.");
    return joinRoom(uid, room, body, meta);
  }

  async function joinRoom(uid, room, body, meta) {
    // Rejoining your own room (same session) is a reconnect, not a new join.
    if (room.host_player_id === uid || room.guest_player_id === uid) {
      return { roomId: room.id, view: buildView(room, room.game_state || {}, playerIndex(room, uid)), rejoined: true, version: room.state_version };
    }
    if (room.status === "active") throw httpError("match_started");
    if (new Date(room.expires_at).getTime() < now()) throw httpError("room_expired");
    if (room.guest_player_id) throw httpError("room_full");
    const name = cleanName(body.name, "Player 2");
    if (!(await dal.claimGuest(room.id, uid))) throw httpError("room_full");
    try {
      await dal.insertPlayer({ room_id: room.id, player_id: uid, player_number: 2, display_name: name });
    } catch (err) {
      await dal.releaseGuest(room.id, uid);
      throw err && err.duplicate ? httpError("room_full") : err;
    }
    await dal.recordJoinAttempt({ player_id: uid, ip_hash: meta.ipHash, success: true });
    const res = await transact(room.id, uid, (r, gs) => {
      gs.names = [gs.names?.[0] || "Player 1", name];
      return { action: { action_type: "join", round_number: 0, payload: {} } };
    });
    return { roomId: room.id, view: res.view, version: res.version };
  }

  /** Public rooms waiting for a second player whose host is still online. */
  async function listPublic(uid) {
    const rows = await dal.listPublicRooms(iso(now()), iso(now() - SERVER_LIMITS.DISCONNECT_MS));
    return {
      rooms: rows
        .filter((r) => r.host_player_id !== uid)
        .slice(0, SERVER_LIMITS.PUBLIC_LIST_MAX)
        .map((r) => ({ roomId: r.id, hostName: (r.names && r.names[0]) || "Player 1" })),
    };
  }

  async function start(uid, body) {
    const res = await transact(body.roomId, uid, (room, gs, idx) => {
      if (idx !== 0) throw httpError("not_host");
      if (room.status !== "waiting") throw httpError("match_started");
      if (!room.guest_player_id) throw httpError("need_two_players");
      gs.match = rules.newMatch({ names: gs.names, rng });
      gs.matchNumber = (gs.matchNumber || 0) + 1;
      gs.rematch = [false, false];
      return { status: "active", action: { action_type: "start", round_number: 0, payload: {} } };
    });
    return { roomId: body.roomId, view: res.view, version: res.version };
  }

  async function act(uid, body) {
    const action = body.action;
    if (!action || typeof action !== "object" || typeof action.type !== "string") throw httpError("bad_request");
    const actionId = typeof body.actionId === "string" ? body.actionId.slice(0, 64) : null;
    // A retry of an action that already landed (lost response) succeeds without re-applying.
    if (actionId && (await dal.hasAction(body.roomId, uid, actionId))) {
      const out = await sync(uid, body);
      return { ...out, duplicate: true };
    }
    let ruleError = null;
    const res = await transact(body.roomId, uid, (room, gs, idx) => {
      if (room.status !== "active" || !gs.match) throw httpError("not_active");
      // Only the documented fields reach the engine: clients can't smuggle state in.
      const clean = sanitizeAction(action);
      const r = rules.apply(gs.match, idx, clean, rng);
      if (!r.ok) {
        ruleError = r.error;
        return { noop: true };
      }
      gs.match = r.state;
      const done = r.state.phase === PHASE.MATCH_COMPLETE;
      return {
        status: done ? "completed" : "active",
        action: { action_type: clean.type, round_number: Math.min(r.state.round, 6), payload: clean, client_action_id: actionId },
      };
    });
    if (ruleError) throw new HttpError(422, "illegal_action", ruleError);
    return { roomId: body.roomId, view: res.view, version: res.version, duplicate: !!res.duplicate };
  }

  function sanitizeAction(a) {
    const str = (v) => (typeof v === "string" ? v.slice(0, 40) : undefined);
    switch (a.type) {
      case "movePowerUp":
        return { type: a.type, uid: str(a.uid), to: str(a.to) };
      case "moveCharacter":
        return { type: a.type, uid: str(a.uid), loc: Number(a.loc) };
      case "endMoves":
      case "forfeit":
        return { type: a.type };
      case "submit":
        return {
          type: a.type,
          plays: Array.isArray(a.plays) ? a.plays.slice(0, 3).map((p) => ({ uid: str(p && p.uid), loc: Number(p && p.loc), target: str(p && p.target) || null })) : null,
        };
      case "reveal":
        return { type: a.type, uid: str(a.uid) };
      case "choose": {
        const v = a.value;
        if (v === "skip") return { type: a.type, value: "skip" };
        if (typeof v === "string") return { type: a.type, value: str(v) };
        if (v && typeof v === "object") return { type: a.type, value: { uid: str(v.uid), loc: Number(v.loc), target: str(v.target) || null } };
        return { type: a.type, value: null };
      }
      default:
        return { type: "unknown" };
    }
  }

  async function leave(uid, body) {
    const res = await transact(body.roomId, uid, (room, gs, idx) => {
      if (room.status === "waiting") {
        if (idx === 0) {
          gs.endedBy = "hostLeft";
          return { status: "cancelled", action: { action_type: "leave", round_number: 0, payload: {} } };
        }
        gs.names = [gs.names[0], null];
        return { guest: null, action: { action_type: "leave", round_number: 0, payload: {} }, guestLeft: true };
      }
      if (room.status === "active" && gs.match) {
        const r = rules.apply(gs.match, idx, { type: "forfeit" }, rng);
        if (r.ok) gs.match = r.state;
        gs.endedBy = idx === 0 ? "hostLeft" : "guestLeft";
        return { status: "completed", action: { action_type: "leave", round_number: Math.min(gs.match.round, 6), payload: {} } };
      }
      return { noop: true };
    });
    if (res.room && res.room.guest_player_id === null && res.you === 1) {
      await dal.releaseGuest(body.roomId, uid);
      await dal.deletePlayer(body.roomId, uid);
    }
    return { roomId: body.roomId, left: true };
  }

  async function rematch(uid, body) {
    const res = await transact(body.roomId, uid, (room, gs, idx) => {
      if (room.status !== "completed" || !gs.match) throw httpError("not_completed");
      if (gs.endedBy) throw httpError("room_closed", "Your opponent left. Host a new game to play again.");
      gs.rematch = gs.rematch || [false, false];
      gs.rematch[idx] = true;
      if (gs.rematch[0] && gs.rematch[1]) {
        gs.match = rules.newMatch({ names: gs.names, rng });
        gs.matchNumber = (gs.matchNumber || 0) + 1;
        gs.rematch = [false, false];
        return { status: "active", action: { action_type: "rematch", round_number: 0, payload: { started: true } } };
      }
      return { action: { action_type: "rematch", round_number: Math.min(gs.match.round, 6), payload: {} } };
    });
    return { roomId: body.roomId, view: res.view, version: res.version };
  }

  /** Claim the win when the opponent has been gone longer than the grace period. */
  async function claim(uid, body) {
    const players = await dal.getPlayers(body.roomId);
    const res = await transact(body.roomId, uid, (room, gs, idx) => {
      if (room.status !== "active" || !gs.match) throw httpError("not_active");
      const other = players.find((p) => p.player_number === (idx === 0 ? 2 : 1));
      const seen = other && other.last_seen ? new Date(other.last_seen).getTime() : 0;
      if (now() - seen < SERVER_LIMITS.DISCONNECT_MS) throw httpError("opponent_connected");
      const r = rules.apply(gs.match, 1 - idx, { type: "forfeit" }, rng);
      gs.match = r.state;
      gs.match.result.reason = "disconnect";
      gs.endedBy = idx === 0 ? "guestLeft" : "hostLeft";
      return { status: "completed", action: { action_type: "claim", round_number: Math.min(gs.match.round, 6), payload: {} } };
    });
    return { roomId: body.roomId, view: res.view, version: res.version };
  }

  async function sync(uid, body) {
    const room = await dal.getRoom(body.roomId);
    if (!room) throw httpError("room_not_found");
    const idx = playerIndex(room, uid);
    if (idx < 0) throw httpError("not_in_room");
    return { roomId: room.id, view: buildView(room, room.game_state || {}, idx), version: room.state_version };
  }

  /** Rooms this player can return to (used to reconnect after closing the tab). */
  async function resume(uid) {
    const rooms = await dal.listRoomsForPlayer(uid);
    return {
      rooms: rooms
        .filter((r) => r.status === "waiting" || r.status === "active")
        .map((r) => ({ roomId: r.id, status: r.status, you: playerIndex(r, uid), names: (r.game_state && r.game_state.names) || [] })),
    };
  }

  const HANDLERS = { create, join, joinPublic, listPublic, start, act, leave, rematch, claim, sync, resume };
  const NO_ROOM_ID = new Set(["create", "join", "listPublic", "resume"]);

  /** Entry point: returns { status, body }. Never throws. */
  async function handle(uid, body, meta = {}) {
    try {
      if (!uid) return { status: 401, body: { error: "auth_required", message: "Sign-in required." } };
      if (!body || typeof body !== "object") throw httpError("bad_request");
      const fn = Object.hasOwn(HANDLERS, body.op) ? HANDLERS[body.op] : null;
      if (!fn) throw httpError("bad_request", "Unknown operation.");
      if (!NO_ROOM_ID.has(body.op) && typeof body.roomId !== "string") throw httpError("bad_request");
      const out = await fn(uid, body, meta);
      return { status: 200, body: { ok: true, ...out } };
    } catch (err) {
      if (err instanceof HttpError) return { status: err.status, body: { error: err.code, message: err.message } };
      return { status: 500, body: { error: "server_error", message: "Something went wrong on the server." }, internal: err };
    }
  }

  return { handle, rules, buildView };
}
