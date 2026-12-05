/*
 * Supabase Edge Function entry (Deno). Wires server.js to the database with the
 * service-role client, which only exists here on the server and never in the browser.
 *
 * Do not deploy this file directly: run `node tools/build-edge.mjs`, which bundles
 * the rules engine, server.js, this file and the card data into index.ts.
 */
import { createClient } from "npm:@supabase/supabase-js@2";
import { createGameServer } from "./server.js";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL");

function serviceKey() {
  const legacy = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (legacy) return legacy;
  try {
    const keys = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") || "{}");
    return keys.default || Object.values(keys)[0];
  } catch (e) {
    return undefined;
  }
}
const SERVICE_KEY = serviceKey();
const CODE_SECRET = Deno.env.get("SMS_ROOM_CODE_SECRET") || SERVICE_KEY || "super-mario-shuffle";

const admin = createClient(SUPABASE_URL, SERVICE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const enc = new TextEncoder();
let hmacKey = null;
async function hmacHex(text) {
  if (!hmacKey) hmacKey = await crypto.subtle.importKey("raw", enc.encode(CODE_SECRET), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", hmacKey, enc.encode(text));
  return Array.from(new Uint8Array(sig), (b) => b.toString(16).padStart(2, "0")).join("");
}

function cryptoRandom() {
  const buf = new Uint32Array(2);
  crypto.getRandomValues(buf);
  // 53 random bits, like Math.random but unpredictable.
  return (buf[0] * 2 ** 21 + (buf[1] >>> 11)) / 2 ** 53;
}

/** Maps Postgres errors to the shapes server.js understands. */
function dbError(error) {
  const msg = String((error && (error.message || error.details)) || "");
  if (error && (error.code === "40001" || msg.includes("version_conflict"))) return { conflict: true };
  if (error && error.code === "23505") return { duplicate: true };
  const e = new Error("Database error: " + msg);
  e.cause = error;
  return e;
}
async function must(promise) {
  const { data, error, count } = await promise;
  if (error) throw dbError(error);
  return count !== undefined && count !== null && data === null ? count : data;
}

const dal = {
  async getRoom(id) {
    return await must(admin.from("game_rooms").select("*").eq("id", id).maybeSingle());
  },
  async findOpenRoomByHash(hash) {
    const rows = await must(admin.from("game_rooms").select("*").eq("room_code_hash", hash).in("status", ["waiting", "active"]).order("created_at", { ascending: false }).limit(1));
    return rows[0] || null;
  },
  async insertRoom(row) {
    return await must(admin.from("game_rooms").insert(row).select("*").single());
  },
  async claimGuest(roomId, uid) {
    const rows = await must(admin.from("game_rooms").update({ guest_player_id: uid, updated_at: new Date().toISOString() }).eq("id", roomId).eq("status", "waiting").is("guest_player_id", null).select("id"));
    return rows.length === 1;
  },
  async releaseGuest(roomId, uid) {
    await must(admin.from("game_rooms").update({ guest_player_id: null }).eq("id", roomId).eq("guest_player_id", uid).eq("status", "waiting").select("id"));
  },
  async insertPlayer(row) {
    await must(admin.from("game_players").insert({ ...row, connected: true, last_seen: new Date().toISOString() }));
  },
  async deletePlayer(roomId, uid) {
    await must(admin.from("game_players").delete().eq("room_id", roomId).eq("player_id", uid));
    await must(admin.from("game_views").delete().eq("room_id", roomId).eq("player_id", uid));
  },
  async hasAction(roomId, uid, actionId) {
    const { count, error } = await admin.from("game_actions").select("id", { count: "exact", head: true }).eq("room_id", roomId).eq("player_id", uid).eq("client_action_id", actionId);
    if (error) throw dbError(error);
    return (count || 0) > 0;
  },
  async getPlayers(roomId) {
    return await must(admin.from("game_players").select("player_id, player_number, display_name, connected, last_seen").eq("room_id", roomId));
  },
  async commit(c) {
    const { data, error } = await admin.rpc("sms_commit", {
      p_room: c.roomId,
      p_expected: c.expectedVersion,
      p_status: c.status,
      p_round: c.round,
      p_turn: c.turn,
      p_state: c.state,
      p_views: c.views,
      p_action: c.action,
      p_expires_minutes: c.expiresMinutes,
    });
    if (error) throw dbError(error);
    return data;
  },
  async countRoomsByHostSince(uid, sinceIso) {
    const { count, error } = await admin.from("game_rooms").select("id", { count: "exact", head: true }).eq("host_player_id", uid).gte("created_at", sinceIso);
    if (error) throw dbError(error);
    return count || 0;
  },
  async expireStaleRooms(nowIso) {
    await must(admin.from("game_rooms").update({ status: "cancelled" }).in("status", ["waiting", "active"]).lt("expires_at", nowIso).select("id"));
  },
  async cancelWaitingRoomsByHost(uid) {
    await must(admin.from("game_rooms").update({ status: "cancelled" }).eq("host_player_id", uid).eq("status", "waiting").select("id"));
  },
  async countFailedJoinsSince(uid, ipHash, sinceIso) {
    const { count, error } = await admin
      .from("game_join_attempts")
      .select("id", { count: "exact", head: true })
      .eq("success", false)
      .gte("created_at", sinceIso)
      .or(`player_id.eq.${uid},ip_hash.eq.${ipHash}`);
    if (error) throw dbError(error);
    return count || 0;
  },
  async recordJoinAttempt(row) {
    await must(admin.from("game_join_attempts").insert(row));
  },
  /** Public rooms still waiting for player 2, whose host sent a heartbeat since seenSinceIso. */
  async listPublicRooms(nowIso, seenSinceIso) {
    const rooms = await must(
      admin
        .from("game_rooms")
        .select("id, host_player_id, created_at, game_state->names")
        .eq("is_public", true)
        .eq("status", "waiting")
        .is("guest_player_id", null)
        .gt("expires_at", nowIso)
        .order("created_at", { ascending: false })
        .limit(40),
    );
    if (!rooms.length) return [];
    const hosts = await must(admin.from("game_players").select("room_id").eq("player_number", 1).in("room_id", rooms.map((r) => r.id)).gte("last_seen", seenSinceIso));
    const live = new Set(hosts.map((h) => h.room_id));
    return rooms.filter((r) => live.has(r.id));
  },
  async listRoomsForPlayer(uid) {
    const mine = await must(admin.from("game_players").select("room_id").eq("player_id", uid).order("created_at", { ascending: false }).limit(10));
    if (!mine.length) return [];
    return await must(admin.from("game_rooms").select("id, status, host_player_id, guest_player_id, game_state->names").in("id", mine.map((r) => r.room_id)).order("updated_at", { ascending: false }));
  },
};

const server = createGameServer({
  cardsJson: CARDS_JSON,
  locationsJson: LOCATIONS_JSON,
  dal,
  rng: cryptoRandom,
  hashCode: (code) => hmacHex("room:" + code),
});

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  // Allow whatever headers the browser asks for: newer supabase-js versions add their
  // own (x-supabase-client-*), and an unlisted header would fail the CORS check.
  if (req.method === "OPTIONS") {
    const asked = req.headers.get("Access-Control-Request-Headers");
    return new Response("ok", { headers: { ...CORS, "Access-Control-Allow-Headers": asked || CORS["Access-Control-Allow-Headers"], "Access-Control-Max-Age": "86400" } });
  }
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);
  const token = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
  let uid = null;
  if (token) {
    const { data, error } = await admin.auth.getUser(token);
    if (!error && data && data.user) uid = data.user.id;
  }
  let body;
  try {
    body = await req.json();
  } catch (e) {
    return json({ error: "bad_request", message: "Body must be JSON." }, 400);
  }
  const ip = (req.headers.get("x-forwarded-for") || req.headers.get("cf-connecting-ip") || "").split(",")[0].trim();
  const ipHash = (await hmacHex("ip:" + ip)).slice(0, 32);
  const res = await server.handle(uid, body, { ipHash });
  if (res.internal) console.error("super-mario-shuffle:", res.internal);
  return json(res.body, res.status);
});
