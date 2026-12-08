/*
 * Supabase Edge Function entry (Deno). Wires server.js to the database with the
 * service-role key, which only exists here on the server and never in the browser.
 *
 * Do not deploy this file directly: run `node tools/build-edge.mjs`, which bundles the
 * shared rules engine, the unit, faction and map data, server.js and this file into
 * index.ts.
 */
import { createClient } from "npm:@supabase/supabase-js@2";
import { createRoeServer } from "./server.js";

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

const admin = createClient(SUPABASE_URL, SERVICE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

/** Dice and seeds come from the operating system's cryptographic random source. */
function cryptoRandom() {
  const buf = new Uint32Array(2);
  crypto.getRandomValues(buf);
  return (buf[0] * 2 ** 21 + (buf[1] >>> 11)) / 2 ** 53;
}

async function must(promise) {
  const { data, error } = await promise;
  if (error) {
    const e = new Error(String(error.message || error.details || error.code));
    e.cause = error;
    throw e;
  }
  return data;
}

const T = {
  matches: "rise_of_empires_matches",
  players: "rise_of_empires_match_players",
  state: "rise_of_empires_match_state",
  events: "rise_of_empires_match_events",
  solo: "rise_of_empires_solo_matches",
};

const dal = {
  async rpc(name, args) {
    return await must(admin.rpc(name, args));
  },
  async ownedUnits(uid) {
    return (await must(admin.rpc("rise_of_empires_owned_units", { p_uid: uid }))) || [];
  },
  async getMatch(id) {
    return await must(admin.from(T.matches).select("*").eq("id", id).maybeSingle());
  },
  async getPlayers(matchId) {
    return await must(admin.from(T.players).select("*").eq("match_id", matchId));
  },
  /** Returns true if a row was updated (optionally only while it has status expectStatus). */
  async updateMatch(id, patch, expectStatus = null) {
    let q = admin.from(T.matches).update(patch).eq("id", id);
    if (expectStatus) q = q.eq("status", expectStatus);
    const rows = await must(q.select("id"));
    return rows.length === 1;
  },
  async updatePlayer(matchId, side, patch) {
    await must(admin.from(T.players).update(patch).eq("match_id", matchId).eq("side", side));
  },
  async getState(id) {
    return await must(admin.from(T.state).select("state, version").eq("match_id", id).maybeSingle());
  },
  async insertState(id, state) {
    await must(admin.from(T.state).upsert({ match_id: id, state, version: 0 }, { onConflict: "match_id", ignoreDuplicates: true }));
  },
  /** Saves only if nobody saved since we read version `expected` (optimistic locking). */
  async saveState(id, state, expected) {
    const rows = await must(
      admin.from(T.state)
        .update({ state, version: expected + 1, updated_at: new Date().toISOString() })
        .eq("match_id", id)
        .eq("version", expected)
        .select("match_id"),
    );
    return rows.length === 1;
  },
  async insertEvent(row) {
    await must(admin.from(T.events).insert(row));
  },
  async insertSolo(row) {
    const r = await must(admin.from(T.solo).insert(row).select("id").single());
    return r.id;
  },
  async getSolo(id) {
    return await must(admin.from(T.solo).select("*").eq("id", id).maybeSingle());
  },
};

/** Sends validated results to both players on the private match channel. */
async function broadcast(matchId, payload) {
  const headers = { "Content-Type": "application/json", apikey: SERVICE_KEY };
  if (String(SERVICE_KEY).startsWith("eyJ")) headers.Authorization = `Bearer ${SERVICE_KEY}`;
  const res = await fetch(`${SUPABASE_URL}/realtime/v1/api/broadcast`, {
    method: "POST",
    headers,
    body: JSON.stringify({ messages: [{ topic: `roe-match:${matchId}`, event: "server", payload, private: true }] }),
  });
  if (!res.ok) console.warn("rise-of-empires: broadcast failed", res.status);
}

const server = createRoeServer({ dal, rng: cryptoRandom, broadcast });

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });

// Sign-ins are checked here (getUser), so the function is deployed with verify_jwt off.
// That works with both the legacy JWT secret and the newer JWT signing keys.
const userCache = new Map();
async function userIdFor(token) {
  if (!token) return null;
  const hit = userCache.get(token);
  if (hit && hit.until > Date.now()) return hit.uid;
  const { data, error } = await admin.auth.getUser(token);
  const uid = !error && data && data.user ? data.user.id : null;
  if (uid) {
    if (userCache.size > 500) userCache.clear();
    userCache.set(token, { uid, until: Date.now() + 60000 });
  }
  return uid;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    const asked = req.headers.get("Access-Control-Request-Headers");
    return new Response("ok", { headers: { ...CORS, "Access-Control-Allow-Headers": asked || CORS["Access-Control-Allow-Headers"], "Access-Control-Max-Age": "86400" } });
  }
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);
  const token = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
  const uid = await userIdFor(token);
  let body;
  try {
    body = await req.json();
  } catch (e) {
    return json({ error: "bad_request", message: "Body must be JSON." }, 400);
  }
  const res = await server.handle(uid, body);
  if (res.internal) console.error("rise-of-empires:", res.internal);
  return json(res.body, res.status);
});
