/*
 * Online play: the rise-of-empires Edge Function, database reads and Realtime.
 *
 *   SERVER   every privileged operation (matchmaking, rooms, deployment, moves,
 *            attacks, unlocks, rewards) goes through the Edge Function, which checks it
 *            against the rules and rolls the dice itself
 *   DB       read-only profile / history / leaderboard functions (Row Level Security)
 *   MatchLink one match: a private Realtime broadcast channel "roe-match:<id>" for the
 *            server's events, postgres_changes on the match row, presence, regular
 *            pings (which also run the turn timers) and polling as a fallback
 */
import { getSupabase, rpc, callServer, currentUser, NetError } from "../supabase/client.js";
import { Emitter } from "../core/events.js";

export const SERVER = {
  unlock: (unit) => callServer("unlock", { unit }),
  soloStart: (p) => callServer("solo_start", p),
  soloFinish: (p) => callServer("solo_finish", p),
  queueJoin: (faction, army) => callServer("queue_join", { faction, army }),
  queueStatus: () => callServer("queue_status"),
  queueCancel: () => callServer("queue_cancel"),
  privateCreate: () => callServer("private_create"),
  privateJoin: (code) => callServer("private_join", { code }),
  lobbySet: (match, patch) => callServer("lobby_set", { match, ...patch }),
  lobbyStart: (match) => callServer("lobby_start", { match }),
  lobbyLeave: (match) => callServer("lobby_leave", { match }),
  state: (match) => callServer("state", { match }),
  ping: (match) => callServer("ping", { match }),
  deploy: (match, placements) => callServer("deploy", { match, placements }),
  action: (match, action) => callServer("action", { match, action }),
  resign: (match) => callServer("resign", { match }),
  drawOffer: (match) => callServer("draw_offer", { match }),
  drawAnswer: (match, accept) => callServer("draw_answer", { match, accept }),
  claim: (match) => callServer("claim", { match }),
};

export const DB = {
  profile: () => rpc("rise_of_empires_get_profile", {}),
  setUsername: (name) => rpc("rise_of_empires_set_username", { p_username: name }),
  setAvatar: (avatar) => rpc("rise_of_empires_set_avatar", { p_avatar: avatar }),
  history: (limit = 30) => rpc("rise_of_empires_my_history", { p_limit: limit }),
  leaderboard: (board, period) => rpc("rise_of_empires_leaderboard", { p_board: board, p_period: period }),
  /** The match this player is still part of, if any (for reconnecting after a reload). */
  async activeMatch() {
    const me = currentUser();
    if (!me) return null;
    const c = await getSupabase();
    const { data, error } = await c.from("rise_of_empires_matches")
      .select("id, status, match_type, match_code, updated_at")
      .or(`player_one_id.eq.${me.id},player_two_id.eq.${me.id}`)
      .in("status", ["lobby", "deploy", "battle"])
      .order("updated_at", { ascending: false })
      .limit(1);
    if (error) return null;
    return (data && data[0]) || null;
  },
};

/**
 * One online match. Events:
 *   "view"    full view from the server ({ side, match, players, state, me })
 *   "server"  a broadcast payload ({ kind, seq, events, state, ... })
 *   "status"  "live" | "polling" | "offline"
 *   "ping"    the latest ping answer (opponentSeenAgo, turnDeadline, serverNow ...)
 */
export class MatchLink extends Emitter {
  constructor(matchId) {
    super();
    this.id = matchId;
    this.version = -1;
    this.status = "connecting";
    this.closed = false;
    this.timers = [];
    this.channels = [];
    this.lastView = null;
    this.fetching = null;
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
    // authoritative server events (private channel: only the two players may join)
    const ch = c.channel(`roe-match:${this.id}`, { config: { private: true, broadcast: { self: false }, presence: { key: me || "anon" } } });
    ch.on("broadcast", { event: "server" }, ({ payload }) => this.onServer(payload))
      .on("presence", { event: "sync" }, () => this.emit("presence", Object.keys(ch.presenceState() || {})))
      .subscribe(async (s) => {
        if (s === "SUBSCRIBED") {
          this.setStatus("live");
          try { await ch.track({ at: Date.now() }); } catch (e) { /* presence is a nicety */ }
          this.refresh();
        } else if (s === "CHANNEL_ERROR" || s === "TIMED_OUT" || s === "CLOSED") {
          if (!this.closed) this.setStatus("polling");
        }
      });
    this.channels.push(ch);
    // lobby changes (ready flags, faction, map) arrive as row updates
    const rows = c.channel(`roe-row:${this.id}:${Math.random().toString(36).slice(2, 7)}`)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "rise_of_empires_matches", filter: `id=eq.${this.id}` }, (p) => {
        const v = p && p.new ? p.new.version : null;
        if (v == null || v !== this.version) this.refresh();
      })
      .subscribe();
    this.channels.push(rows);
    await this.refresh();
    const beat = () => this.ping();
    this.timers.push(setInterval(beat, 10000));
    // fallback polling when Realtime is down, and a slow safety net when it is up
    this.timers.push(setInterval(() => {
      const quiet = Date.now() - (this.lastFetch || 0);
      if (this.status !== "live" ? quiet > 3000 : quiet > 20000) this.refresh();
    }, 1500));
    setTimeout(beat, 1500);
  }

  setStatus(s) {
    if (s === this.status) return;
    this.status = s;
    this.emit("status", s);
  }

  onServer(p) {
    if (!p || this.closed) return;
    // ordering (seq) is checked by the battle, which also sees its own actions' replies
    this.emit("server", p);
    if (p.kind !== "events") this.refresh();
  }

  /** Fetches the full view (coalesces overlapping calls). */
  refresh() {
    if (this.closed) return Promise.resolve(null);
    if (this.fetching) { this.again = true; return this.fetching; }
    this.fetching = (async () => {
      try {
        const v = await SERVER.state(this.id);
        this.lastFetch = Date.now();
        if (this.status === "offline") this.setStatus(this.channels.length ? "live" : "polling");
        this.version = v.match.version;
        this.lastView = v;
        this.emit("view", v);
        return v;
      } catch (e) {
        if (e instanceof NetError && (e.code === "offline" || e.status >= 500)) this.setStatus("offline");
        else this.emit("error", e);
        return null;
      } finally {
        this.fetching = null;
        if (this.again) { this.again = false; this.refresh(); }
      }
    })();
    return this.fetching;
  }

  /** Marks this player as present and lets the server run its timers. */
  async ping() {
    if (this.closed) return;
    try {
      const r = await SERVER.ping(this.id);
      this.emit("ping", r);
      if (r.changed || (r.version != null && r.version !== this.version && r.status !== "battle")) this.refresh();
      if (this.status === "offline") this.setStatus("polling");
    } catch (e) {
      if (e instanceof NetError && e.code === "offline") this.setStatus("offline");
    }
  }

  close() {
    this.closed = true;
    for (const t of this.timers) clearInterval(t);
    this.timers = [];
    if (this.client) for (const ch of this.channels) this.client.removeChannel(ch);
    this.channels = [];
  }
}

export function friendlyNetError(e) {
  if (e instanceof NetError) {
    const m = {
      not_signed_in: "Sign in to play online.",
      not_your_turn: "It's not your turn.",
      wrong_phase: e.message && e.message !== e.code ? e.message : "That can't be done right now.",
      not_in_match: "You're not part of that match.",
      not_found: "That match no longer exists.",
      busy: "The server is busy. Try again.",
      too_early: "Your opponent might still come back. Wait a little longer.",
      not_ready: "Both players must be ready first.",
    };
    if (m[e.code] && (!e.message || e.message === e.code || /^[a-z_]+$/.test(e.message))) return m[e.code];
    return e.message || m[e.code] || "Something went wrong online.";
  }
  return (e && e.message) || "Something went wrong online.";
}
