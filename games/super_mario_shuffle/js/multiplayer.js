/*
 * Online play: lobby calls, live room updates and the match controller the board
 * talks to. The server (Edge Function) owns the game; this file only sends the
 * player's intentions and shows the views the server sends back.
 *
 * Live updates come from Supabase Realtime (changes to this player's own row in
 * game_views, which RLS protects). A private presence channel shows whether the
 * opponent is online. If Realtime drops, polling keeps the game moving, and any
 * reconnect re-reads the latest view, so nothing is lost.
 */
import { callServer, ensureSession, NetError } from "./supabase.js";

const SESSION_KEY = "superMarioShuffle.mp";
const SESSION_TTL = 3 * 60 * 60 * 1000;

export function saveSession(data) {
  try {
    localStorage.setItem(SESSION_KEY, JSON.stringify({ ...data, savedAt: Date.now() }));
  } catch (e) {
    /* storage blocked */
  }
}
export function loadSession() {
  try {
    const s = JSON.parse(localStorage.getItem(SESSION_KEY) || "null");
    if (s && Date.now() - s.savedAt < SESSION_TTL) return s;
  } catch (e) {
    /* ignore */
  }
  return null;
}
export function clearSession() {
  try {
    localStorage.removeItem(SESSION_KEY);
  } catch (e) {
    /* ignore */
  }
}

export const Lobby = {
  /** visibility: "public" (listed by host name) or "private" (code only). */
  create: (name, visibility = "private") => callServer("create", { name, visibility }),
  join: (code, name) => callServer("join", { code, name }),
  listPublic: () => callServer("listPublic", {}),
  joinPublic: (roomId, name) => callServer("joinPublic", { roomId, name }),
  start: (roomId) => callServer("start", { roomId }),
  leave: (roomId) => callServer("leave", { roomId }),
  rematch: (roomId) => callServer("rematch", { roomId }),
  claim: (roomId) => callServer("claim", { roomId }),
  resume: () => callServer("resume", {}),
  sync: (roomId) => callServer("sync", { roomId }),
};

function newActionId() {
  if (crypto && crypto.randomUUID) return crypto.randomUUID();
  return "a" + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
}

/** Live connection to one room: realtime view updates, presence, heartbeat, polling. */
export class RoomConnection {
  constructor(roomId, initial) {
    this.roomId = roomId;
    this.view = initial ? initial.view : null;
    this.version = initial ? initial.version || 0 : 0;
    this.listeners = { view: new Set(), presence: new Set(), status: new Set() };
    this.opponentOnline = true;
    this.status = "connecting";
    this.timers = [];
    this.channels = [];
    this.closed = false;
    this.lastUpdate = Date.now();
    this.onOnline = () => this.refresh();
    this.onVisible = () => {
      if (!document.hidden) this.refresh();
    };
  }

  on(evt, fn) {
    this.listeners[evt].add(fn);
    return () => this.listeners[evt].delete(fn);
  }
  emit(evt, data) {
    for (const fn of this.listeners[evt]) fn(data);
  }
  setStatus(s) {
    if (this.status === s) return;
    this.status = s;
    this.emit("status", s);
  }

  /** Accepts a view only if it is newer than the one we have. */
  apply(version, view) {
    if (!view || typeof version !== "number") return;
    if (version < this.version) return;
    if (version === this.version && this.view) return;
    this.version = version;
    this.view = view;
    this.lastUpdate = Date.now();
    this.emit("view", view);
  }

  async connect() {
    const { client, userId } = await ensureSession();
    this.client = client;
    this.userId = userId;

    const changes = client
      .channel(`sms-views:${this.roomId}:${userId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "game_views", filter: `player_id=eq.${userId}` }, (payload) => {
        const row = payload.new;
        if (!row || row.room_id !== this.roomId) return;
        if (row.view) this.apply(row.version, row.view);
        else this.refresh();
      })
      .subscribe((status) => {
        if (status === "SUBSCRIBED") {
          this.setStatus("live");
          this.refresh();
        } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED") {
          if (!this.closed) this.setStatus("polling");
        }
      });
    this.channels.push(changes);

    const presence = client.channel(`sms-room:${this.roomId}`, { config: { private: true, presence: { key: userId } } });
    presence
      .on("presence", { event: "sync" }, () => {
        const state = presence.presenceState();
        const others = Object.keys(state).filter((k) => k !== userId);
        const online = others.length > 0;
        if (online !== this.opponentOnline) {
          this.opponentOnline = online;
          this.emit("presence", online);
        }
      })
      .subscribe(async (status) => {
        if (status === "SUBSCRIBED") {
          try {
            await presence.track({ online_at: new Date().toISOString() });
          } catch (e) {
            /* presence is a nice-to-have */
          }
        }
      });
    this.channels.push(presence);

    const beat = () => client.rpc("sms_heartbeat", { p_room: this.roomId }).then(() => {}, () => {});
    beat();
    this.timers.push(setInterval(beat, 12000));
    // Safety net: poll every 2.5 s while realtime is down, and now and then even when
    // it's up, in case a change notification was missed.
    this.timers.push(
      setInterval(() => {
        if (this.status !== "live" || Date.now() - this.lastUpdate > 20000) this.refresh();
      }, 2500),
    );
    window.addEventListener("online", this.onOnline);
    document.addEventListener("visibilitychange", this.onVisible);
  }

  async refresh() {
    if (this.closed || !this.client) return;
    try {
      const { data, error } = await this.client.from("game_views").select("version, view").eq("room_id", this.roomId).eq("player_id", this.userId).maybeSingle();
      if (error) throw error;
      if (data) this.apply(data.version, data.view);
      if (this.status === "offline") this.setStatus("polling");
    } catch (e) {
      this.setStatus("offline");
    }
  }

  close() {
    this.closed = true;
    for (const t of this.timers) clearInterval(t);
    this.timers = [];
    for (const ch of this.channels) {
      try {
        this.client.removeChannel(ch);
      } catch (e) {
        /* already gone */
      }
    }
    this.channels = [];
    window.removeEventListener("online", this.onOnline);
    document.removeEventListener("visibilitychange", this.onVisible);
  }
}

/** The controller the board uses for an online match (same shape as LocalMatch). */
export class RemoteMatch {
  constructor(conn) {
    this.kind = "online";
    this.conn = conn;
    this.listeners = new Set();
    this.off = [
      conn.on("view", (v) => {
        for (const fn of this.listeners) fn(v.game, v);
      }),
    ];
  }

  get view() {
    return this.conn.view ? this.conn.view.game : null;
  }
  get room() {
    return this.conn.view;
  }
  get you() {
    return this.conn.view ? this.conn.view.you : 0;
  }

  onUpdate(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  /** Sends an action, retrying network failures with the same id (the server dedupes). */
  async act(action) {
    const actionId = newActionId();
    let lastErr = null;
    for (let attempt = 0; attempt < 4; attempt++) {
      try {
        const res = await callServer("act", { roomId: this.conn.roomId, action, actionId });
        this.conn.apply(res.version, res.view);
        return { ok: true };
      } catch (err) {
        lastErr = err;
        if (!(err instanceof NetError) || !["offline", "relay", "busy", "server_error"].includes(err.code)) break;
        await new Promise((r) => setTimeout(r, 700 * (attempt + 1)));
      }
    }
    this.conn.refresh();
    return { ok: false, error: lastErr ? lastErr.message : "Couldn't send that move." };
  }

  async rematch() {
    const res = await callServer("rematch", { roomId: this.conn.roomId });
    this.conn.apply(res.version, res.view);
    return res;
  }

  async claimWin() {
    const res = await callServer("claim", { roomId: this.conn.roomId });
    this.conn.apply(res.version, res.view);
    return res;
  }

  async leave() {
    try {
      await callServer("leave", { roomId: this.conn.roomId });
    } catch (e) {
      /* leaving anyway */
    }
    this.dispose();
    clearSession();
  }

  dispose() {
    for (const off of this.off) off();
    this.listeners.clear();
    this.conn.close();
  }
}
