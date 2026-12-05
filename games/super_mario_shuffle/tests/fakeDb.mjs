// In-memory stand-in for the Supabase tables, mirroring supabase/schema.sql:
// the open-code unique index, seat constraints, the action guard trigger, the
// dedupe index and sms_commit's version check. Used by server tests and the
// two-browser multiplayer harness.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";

const copy = (o) => (o === null || o === undefined ? o : JSON.parse(JSON.stringify(o)));

export function fakeDb() {
  const rooms = new Map();
  const players = [];
  const views = new Map();
  const actions = [];
  const attempts = [];
  let clock = Date.parse("2026-12-04T12:00:00Z");
  const open = (r) => r.status === "waiting" || r.status === "active";
  const dal = {
    async getRoom(id) {
      return copy(rooms.get(id) || null);
    },
    async findOpenRoomByHash(h) {
      return copy([...rooms.values()].filter((r) => r.room_code_hash === h && open(r)).sort((a, b) => b.created_at - a.created_at)[0] || null);
    },
    async insertRoom(row) {
      if ([...rooms.values()].some((r) => open(r) && r.room_code_hash === row.room_code_hash)) throw { duplicate: true };
      assert.match(row.room_code_hash, /^[0-9a-f]{64}$/);
      const r = { ...copy(row), id: randomUUID(), guest_player_id: null, created_at: clock, updated_at: clock };
      rooms.set(r.id, r);
      return copy(r);
    },
    async claimGuest(id, uid) {
      const r = rooms.get(id);
      if (!r || r.guest_player_id || r.status !== "waiting") return false;
      assert.notEqual(r.host_player_id, uid);
      r.guest_player_id = uid;
      return true;
    },
    async releaseGuest(id, uid) {
      const r = rooms.get(id);
      if (r && r.guest_player_id === uid && r.status === "waiting") r.guest_player_id = null;
    },
    async insertPlayer(row) {
      const r = rooms.get(row.room_id);
      if (!r || !open(r)) throw new Error("room_closed");
      if (players.some((p) => p.room_id === row.room_id && (p.player_id === row.player_id || p.player_number === row.player_number))) throw { duplicate: true };
      const seatOwner = row.player_number === 1 ? r.host_player_id : r.guest_player_id;
      if (seatOwner !== row.player_id) throw new Error("player_not_in_seat");
      players.push({ ...row, last_seen: new Date(clock).toISOString(), connected: true });
    },
    async deletePlayer(roomId, uid) {
      const i = players.findIndex((p) => p.room_id === roomId && p.player_id === uid);
      if (i >= 0) players.splice(i, 1);
      views.delete(roomId + ":" + uid);
    },
    async hasAction(roomId, uid, actionId) {
      return actions.some((a) => a.room_id === roomId && a.player_id === uid && a.client_action_id === actionId);
    },
    async getPlayers(roomId) {
      return copy(players.filter((p) => p.room_id === roomId));
    },
    async commit(c) {
      const r = rooms.get(c.roomId);
      if (!r) throw new Error("room_not_found");
      if (r.state_version !== c.expectedVersion) throw { conflict: true };
      if (c.action) {
        const a = c.action;
        if (a.player_id !== r.host_player_id && a.player_id !== r.guest_player_id) throw new Error("not_in_room");
        if ((r.status === "completed" || r.status === "cancelled") && !["rematch", "leave"].includes(a.action_type)) throw new Error("room_closed");
        if (r.status === "waiting" && !["create", "join", "start", "leave"].includes(a.action_type)) throw new Error("match_not_started");
        if (r.status === "active" && ["create", "join", "start"].includes(a.action_type)) throw new Error("match_already_started");
        if (!(a.round_number >= 0 && a.round_number <= 6)) throw new Error("round_check");
        if (a.client_action_id && actions.some((x) => x.room_id === c.roomId && x.player_id === a.player_id && x.client_action_id === a.client_action_id)) throw { duplicate: true };
        actions.push({ ...copy(a), room_id: c.roomId });
      }
      assert.ok(c.round >= 0 && c.round <= 6, "current_round check");
      Object.assign(r, { status: c.status, current_round: c.round, current_turn: c.turn, game_state: copy(c.state), state_version: r.state_version + 1, expires_at: new Date(clock + c.expiresMinutes * 60000).toISOString() });
      for (const v of c.views) views.set(c.roomId + ":" + v.player_id, { ...copy(v), version: r.state_version });
      return r.state_version;
    },
    async countRoomsByHostSince(uid, since) {
      return [...rooms.values()].filter((r) => r.host_player_id === uid && r.created_at >= Date.parse(since)).length;
    },
    async expireStaleRooms(nowIso) {
      for (const r of rooms.values()) if (open(r) && Date.parse(r.expires_at) < Date.parse(nowIso)) r.status = "cancelled";
    },
    async cancelWaitingRoomsByHost(uid) {
      for (const r of rooms.values()) if (r.host_player_id === uid && r.status === "waiting") r.status = "cancelled";
    },
    async countFailedJoinsSince(uid, ipHash, since) {
      return attempts.filter((a) => !a.success && a.at >= Date.parse(since) && (a.player_id === uid || a.ip_hash === ipHash)).length;
    },
    async recordJoinAttempt(row) {
      attempts.push({ ...row, at: clock });
    },
    async listPublicRooms(nowIso, seenSinceIso) {
      return copy(
        [...rooms.values()]
          .filter((r) => r.is_public === true && r.status === "waiting" && !r.guest_player_id && Date.parse(r.expires_at) > Date.parse(nowIso))
          .filter((r) => players.some((p) => p.room_id === r.id && p.player_number === 1 && Date.parse(p.last_seen) >= Date.parse(seenSinceIso)))
          .sort((a, b) => b.created_at - a.created_at)
          .map((r) => ({ id: r.id, host_player_id: r.host_player_id, created_at: r.created_at, names: r.game_state.names })),
      );
    },
    heartbeat(roomId, uid) {
      for (const p of players) if (p.room_id === roomId && p.player_id === uid) p.last_seen = new Date(clock).toISOString();
    },
    async listRoomsForPlayer(uid) {
      return copy([...rooms.values()].filter((r) => r.host_player_id === uid || r.guest_player_id === uid));
    },
  };
  return { dal, rooms, players, views, actions, tick: (ms) => (clock += ms), now: () => clock };
}

