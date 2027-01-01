/*
 * Adds one finished round to a Touch Grass leaderboard. Browsers can't write to the table, so this is the only way
 * in. It checks every value, slows down floods, and stores the score with the project's secret key, which only
 * exists on the server.
 *
 * Request:  POST { run_id, nickname, duration_minutes, score }
 * Response: 201 { ok: true, entry: { id, nickname, score, created_at }, rank }
 *           or { code, error } with status 400, 405, 409, 413, 429 or 500
 *
 * Scores are counted in the player's browser. These checks stop mistakes, duplicates and impossible scores, but
 * they can't prove that a believable score was earned.
 */
import { createClient } from "npm:@supabase/supabase-js@2";

const TABLE = "touch_grass_leaderboard";
const LOG = "touch_grass_submissions";
const LIMITS = { tenMinutes: 10, day: 80 };
const POINTS_PER_SECOND = 20; // the most the game gives: MAX_POINTS_PER_SECOND in src/config.js
const NAME_MAX = 16;

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const reply = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
const refuse = (status: number, code: string, error: string) => reply(status, { code, error });

/** Supabase gives functions their secret key. Its name depends on the project's age. */
function secretKey(): string {
  const own = Deno.env.get("SUPABASE_SECRET_KEY") ?? Deno.env.get("TOUCH_GRASS_SECRET_KEY");
  if (own) return own;
  try {
    const keys = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}");
    const key = keys.default ?? Object.values(keys)[0];
    if (typeof key === "string") return key;
  } catch { /* not set on this project */ }
  return Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
}

// ---------------------------------------------------------------- The same rules as in src/services/names.js
const ALLOWED = /^[\p{L}\p{M}\p{N} _.\-!?*+~#']+$/u;
const BLOCKED = ["fuck", "shit", "cunt", "bitch", "nigg", "fagg", "whore", "slut", "rape", "penis", "vagina", "hitler", "nazi", "porn", "dick", "cock", "pussy", "asshole", "retard"];
const HARMLESS = /cockpit|cocktail|peacock|hancock|woodcock|cockatoo|dickens|dickson|grape|drape|scrape|therap|trapez/g;
const tidyName = (raw: string) => raw.normalize("NFC").replace(/\s+/g, " ").trim();
function rude(name: string): boolean {
  const flat = name.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/0/g, "o").replace(/[1!|]/g, "i").replace(/3/g, "e").replace(/[4@]/g, "a").replace(/[5$]/g, "s").replace(/7/g, "t").replace(/[^a-z]/g, "").replace(HARMLESS, "");
  return BLOCKED.some((w) => flat.includes(w));
}

const whole = (v: unknown, min: number, max: number): v is number => typeof v === "number" && Number.isInteger(v) && v >= min && v <= max;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/** The round, or a Response that explains what's wrong with it. */
function check(b: Record<string, unknown>) {
  if (typeof b.run_id !== "string" || !UUID.test(b.run_id)) return refuse(400, "score", "The run id isn't valid.");
  if (typeof b.nickname !== "string") return refuse(400, "name", "A nickname is needed.");
  const nickname = tidyName(b.nickname);
  if (!nickname || Array.from(nickname).length > NAME_MAX || !ALLOWED.test(nickname) || !/[\p{L}\p{N}]/u.test(nickname) || rude(nickname)) return refuse(400, "name", "That nickname can't be used.");
  if (!whole(b.duration_minutes, 1, 5)) return refuse(400, "score", "That duration doesn't exist.");
  if (!whole(b.score, 0, b.duration_minutes * 60 * POINTS_PER_SECOND)) return refuse(400, "score", "That score isn't possible.");
  return { run_id: b.run_id.toLowerCase(), nickname, duration_minutes: b.duration_minutes, score: b.score };
}

/** A scrambled form of the sender's address: enough to count with, useless for anything else. */
async function senderId(req: Request, secret: string): Promise<string> {
  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "unknown";
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(`touch-grass:${secret}`), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mac = new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(ip)));
  return Array.from(mac.slice(0, 16), (x) => x.toString(16).padStart(2, "0")).join("");
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return refuse(405, "server", "Use POST.");
  try {
    const text = await req.text();
    if (text.length > 1000) return refuse(413, "score", "That's too much data.");
    let body: unknown;
    try { body = JSON.parse(text); } catch { return refuse(400, "score", "The request isn't valid JSON."); }
    if (!body || typeof body !== "object" || Array.isArray(body)) return refuse(400, "score", "The request isn't valid.");
    const run = check(body as Record<string, unknown>);
    if (run instanceof Response) return run;

    const url = Deno.env.get("SUPABASE_URL"), secret = secretKey();
    if (!url || !secret) { console.error("SUPABASE_URL or the secret key is missing"); return refuse(500, "setup", "The leaderboard isn't set up."); }
    const db = createClient(url, secret, { auth: { persistSession: false, autoRefreshToken: false } });

    // not too many from one place
    const sender = await senderId(req, secret);
    const since = (ms: number) => new Date(Date.now() - ms).toISOString();
    const count = async (ms: number) => {
      const { count, error } = await db.from(LOG).select("run_id", { count: "exact", head: true }).eq("sender", sender).gte("created_at", since(ms));
      if (error) throw error;
      return count ?? 0;
    };
    const [recent, today] = await Promise.all([count(600_000), count(86_400_000)]);
    if (recent >= LIMITS.tenMinutes || today >= LIMITS.day) return refuse(429, "limit", "Too many scores from here. Try again later.");

    // every round only once: its id is the key of this table
    const logged = await db.from(LOG).insert({ run_id: run.run_id, sender });
    if (logged.error?.code === "23505") return refuse(409, "duplicate", "This round is already on the leaderboard.");
    if (logged.error) throw logged.error;

    const { run_id, ...row } = run;
    const { data: entry, error } = await db.from(TABLE).insert(row).select("id, nickname, score, created_at").single();
    if (error) {
      await db.from(LOG).delete().eq("run_id", run_id); // so that the player can try again
      if (error.code === "23514") return refuse(400, "score", "The leaderboard didn't accept this score.");
      throw error;
    }

    const better = await db.from(TABLE).select("id", { count: "exact", head: true }).eq("duration_minutes", run.duration_minutes).gt("score", run.score);
    const equal = await db.from(TABLE).select("id", { count: "exact", head: true }).eq("duration_minutes", run.duration_minutes).eq("score", run.score).lt("created_at", entry.created_at);
    await db.from(LOG).delete().lt("created_at", since(2 * 86_400_000));
    return reply(201, { ok: true, entry, rank: better.error || equal.error ? null : (better.count ?? 0) + (equal.count ?? 0) + 1 });
  } catch (error) {
    console.error("touch-grass-score failed", error);
    return refuse(500, "server", "The leaderboard had a problem. Please try again.");
  }
});
