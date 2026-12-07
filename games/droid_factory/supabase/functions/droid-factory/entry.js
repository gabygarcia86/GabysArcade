/*
 * Supabase Edge Function entry (Deno). Wires server.js to the database with the
 * service-role key, which only exists here on the server and never in the browser.
 *
 * Do not deploy this file directly: run `node tools/build-edge.mjs`, which bundles the
 * shared combat rules, the catalog, server.js and this file into index.ts.
 */
import { createClient } from "npm:@supabase/supabase-js@2";
import { createDroidServer } from "./server.js";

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

function cryptoRandom() {
  const buf = new Uint32Array(2);
  crypto.getRandomValues(buf);
  return (buf[0] * 2 ** 21 + (buf[1] >>> 11)) / 2 ** 53;
}

async function must(promise) {
  const { data, error } = await promise;
  if (error) {
    const e = new Error("Database error: " + (error.message || error.details || error.code));
    e.cause = error;
    throw e;
  }
  return data;
}

const dal = {
  async getMatch(id) {
    return await must(admin.from("droid_factory_matches").select("*").eq("id", id).maybeSingle());
  },
  async getInventory(uid) {
    const rows = await must(admin.from("droid_factory_player_inventory").select("item_id").eq("user_id", uid));
    return rows.map((r) => r.item_id);
  },
  async getUpgrades(uid) {
    const row = await must(admin.from("droid_factory_profiles").select("upgrades").eq("user_id", uid).maybeSingle());
    return (row && row.upgrades) || {};
  },
  async startMatch(id, state, arenaId, seed) {
    return await must(admin.rpc("droid_factory_start_match", { p_match: id, p_state: state, p_arena: arenaId, p_seed: seed }));
  },
  async getState(id) {
    return await must(admin.from("droid_factory_match_state").select("state, version").eq("match_id", id).maybeSingle());
  },
  async saveState(id, state, expected) {
    const rows = await must(
      admin.from("droid_factory_match_state")
        .update({ state, version: expected + 1, updated_at: new Date().toISOString() })
        .eq("match_id", id)
        .eq("version", expected)
        .select("match_id"),
    );
    return rows.length === 1;
  },
  async completeMatch(id, winner, reason) {
    return await must(admin.rpc("droid_factory_complete_match", { p_match: id, p_winner: winner, p_reason: reason }));
  },
  async getResults(id) {
    const rows = await must(admin.from("droid_factory_match_results").select("user_id, result, reward").eq("match_id", id));
    return Object.fromEntries(rows.map((r) => [r.user_id, { result: r.result, reward: r.reward }]));
  },
};

/** Sends the authoritative result to both players on the private match channel. */
async function broadcast(matchId, payload) {
  const headers = { "Content-Type": "application/json", apikey: SERVICE_KEY };
  if (String(SERVICE_KEY).startsWith("eyJ")) headers.Authorization = `Bearer ${SERVICE_KEY}`;
  const res = await fetch(`${SUPABASE_URL}/realtime/v1/api/broadcast`, {
    method: "POST",
    headers,
    body: JSON.stringify({ messages: [{ topic: `df-match:${matchId}`, event: "state", payload, private: true }] }),
  });
  if (!res.ok) console.warn("droid-factory: broadcast failed", res.status);
}

const server = createDroidServer({ dal, rng: cryptoRandom, broadcast });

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
  if (res.internal) console.error("droid-factory:", res.internal);
  return json(res.body, res.status);
});
