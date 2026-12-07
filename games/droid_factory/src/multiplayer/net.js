/*
 * Multiplayer lobby and match connection.
 *
 *   matchmaking   droid_factory_enqueue / queue_status / dequeue (Postgres functions)
 *   rooms         create/join public or private (4-digit code) matches, ready up, leave
 *   live lobby    Realtime postgres_changes on the match row, with polling as a fallback
 *   in match      private Realtime broadcast channel "df-match:<id>": players send their
 *                 own pose ~15 times a second; the Edge Function broadcasts authoritative
 *                 events and health. Only the two players can join (realtime.messages RLS).
 */
import { getSupabase, rpc, currentUser, NetError } from "../supabase/client.js";
import { Emitter } from "../core/events.js";

export const LOBBY = {
  createPublic: (name, buildId, arena) => rpc("droid_factory_create_public_match", { p_name: name, p_build_id: buildId, p_arena: arena || null }),
  createPrivate: (name, buildId, arena) => rpc("droid_factory_create_private_match", { p_name: name, p_build_id: buildId, p_arena: arena || null }),
  joinPrivate: (code, name, buildId) => rpc("droid_factory_join_private_match", { p_code: code, p_name: name, p_build_id: buildId }),
  joinPublic: (id, name, buildId) => rpc("droid_factory_join_public_match", { p_match: id, p_name: name, p_build_id: buildId }),
  listPublic: () => rpc("droid_factory_list_public_matches", {}),
  enqueue: (name, buildId) => rpc("droid_factory_enqueue", { p_name: name, p_build_id: buildId }),
  queueStatus: () => rpc("droid_factory_queue_status", {}),
  dequeue: () => rpc("droid_factory_dequeue", {}),
  setReady: (id, ready, buildId) => rpc("droid_factory_set_player_ready", { p_match: id, p_ready: ready, p_build_id: buildId }),
  setArena: (id, arena) => rpc("droid_factory_set_arena", { p_match: id, p_arena: arena }),
  leave: (id) => rpc("droid_factory_leave_match", { p_match: id }),
  get: (id) => rpc("droid_factory_get_match", { p_match: id }),
  heartbeat: (id) => rpc("droid_factory_heartbeat", { p_match: id }),
};

/** Watches one match row while in the lobby. Events: "update" (row), "status" (live|polling|offline). */
export class LobbyWatch extends Emitter {
  constructor(matchId) {
    super();
    this.id = matchId;
    this.row = null;
    this.timers = [];
    this.closed = false;
    this.status = "connecting";
  }

  async open() {
    const c = await getSupabase();
    this.client = c;
    this.ch = c.channel(`df-lobby:${this.id}:${Math.random().toString(36).slice(2, 7)}`)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "droid_factory_matches", filter: `id=eq.${this.id}` }, () => this.refresh())
      .subscribe((s) => {
        if (s === "SUBSCRIBED") { this.setStatus("live"); this.refresh(); }
        else if (s === "CHANNEL_ERROR" || s === "TIMED_OUT" || s === "CLOSED") { if (!this.closed) this.setStatus("polling"); }
      });
    await this.refresh();
    const beat = () => LOBBY.heartbeat(this.id).catch(() => {});
    beat();
    this.timers.push(setInterval(beat, 5000));
    this.timers.push(setInterval(() => { if (this.status !== "live" || Date.now() - (this.last || 0) > 6000) this.refresh(); }, 2000));
  }

  setStatus(s) {
    if (s === this.status) return;
    this.status = s;
    this.emit("status", s);
  }

  async refresh() {
    if (this.closed) return;
    try {
      const row = await LOBBY.get(this.id);
      this.last = Date.now();
      if (!row) return;
      const key = JSON.stringify([row.status, row.host_ready, row.guest_ready, row.guest_id, row.host_name, row.guest_name, row.arena_id, row.version, row.fight_at, row.host_build && row.host_build.name, row.guest_build && row.guest_build.name]);
      if (key !== this.key) {
        this.key = key;
        this.row = row;
        this.emit("update", row);
      }
    } catch (e) {
      this.setStatus("offline");
    }
  }

  close() {
    this.closed = true;
    for (const t of this.timers) clearInterval(t);
    this.timers = [];
    if (this.ch && this.client) this.client.removeChannel(this.ch);
  }
}

/** The in-match broadcast channel. Events: "pose" ({t,x,z,yaw,...}), "state" (server payload), "status". */
export class MatchChannel extends Emitter {
  constructor(matchId) {
    super();
    this.id = matchId;
    this.ready = false;
  }

  async open() {
    const c = await getSupabase();
    this.client = c;
    try {
      if (c.realtime && c.realtime.setAuth) await c.realtime.setAuth();
    } catch (e) {
      /* older clients authorize automatically */
    }
    const me = currentUser() && currentUser().id;
    this.ch = c.channel(`df-match:${this.id}`, { config: { private: true, broadcast: { self: false, ack: false } } });
    this.ch
      .on("broadcast", { event: "pose" }, ({ payload }) => { if (payload && payload.u !== me) this.emit("pose", payload); })
      .on("broadcast", { event: "state" }, ({ payload }) => { if (payload) this.emit("state", payload); });
    await new Promise((resolve) => {
      const t = setTimeout(resolve, 5000);
      this.ch.subscribe((s) => {
        if (s === "SUBSCRIBED") { this.ready = true; clearTimeout(t); resolve(); this.emit("status", "live"); }
        else if (s === "CHANNEL_ERROR" || s === "TIMED_OUT") { this.ready = false; this.emit("status", "error"); }
      });
    });
  }

  sendPose(p) {
    if (!this.ready) return;
    this.ch.send({ type: "broadcast", event: "pose", payload: p }).catch(() => {});
  }

  close() {
    if (this.ch && this.client) this.client.removeChannel(this.ch);
    this.ready = false;
  }
}

export function friendlyNetError(e) {
  if (e instanceof NetError) return e.message;
  return (e && e.message) || "Something went wrong online.";
}
