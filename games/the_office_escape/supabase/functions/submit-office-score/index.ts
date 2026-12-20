/*
 * Adds one finished run to The Office Escape's leaderboard. Browsers can't write to the
 * table, so this is the only way in. It checks every value, slows down floods, and stores
 * the score with the project's secret key, which only exists on the server.
 *
 * Request:  POST { run_id, player_name, elapsed_ms, collectibles_found, collectibles_total,
 *                  world_seed, game_version }
 * Response: 201 { ok: true, rank }  or  { code, error } with status 400, 405, 409, 413, 429 or 500
 *
 * Times are measured in the player's browser. These checks stop mistakes, duplicates and
 * impossible scores, but they can't prove that a believable time was earned.
 */
import { createClient } from "npm:@supabase/supabase-js@2";

const TABLE = "office_escape_leaderboard";
const LOG = "office_escape_submissions";
const LIMITS = { tenMinutes: 6, day: 40 };
const TIME = { min: 30_000, max: 86_400_000 };
const NAME_MAX = 18;
const MAX_COLLECTIBLES = 60;

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const reply = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
const refuse = (status: number, code: string, error: string) => reply(status, { code, error });

/** Supabase gives functions their secret key. Its name depends on the project's age. */
function secretKey(): string {
  const own = Deno.env.get("SUPABASE_SECRET_KEY") ?? Deno.env.get("OFFICE_ESCAPE_SECRET_KEY");
  if (own) return own;
  try {
    const keys = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}");
    const key = keys.default ?? Object.values(keys)[0];
    if (typeof key === "string") return key;
  } catch { /* not set on this project */ }
  return Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
}

// The same first check as in src/ui/leaderboard.js. The tests compare the two lists.
const ROOTS = ["fuck", "shit", "cunt", "bitch", "nigg", "fagg", "whore", "slut", "rape", "penis", "vagina", "hitler", "nazi", "porn", "dick", "cock", "pussy", "asshole", "retard"];
const FINE = /cockpit|cocktail|peacock|hancock|woodcock|cockatoo|dickens|dickson|grape|drape|scrape|therap|trapez|skrape/g;
function badName(name: string): boolean {
  const flat = name.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/0/g, "o").replace(/[1!|]/g, "i").replace(/3/g, "e").replace(/[4@]/g, "a").replace(/[5$]/g, "s").replace(/7/g, "t").replace(/[^a-z]/g, "").replace(FINE, "");
  return ROOTS.some((r) => flat.includes(r));
}

const whole = (v: unknown, min: number, max: number): v is number => typeof v === "number" && Number.isInteger(v) && v >= min && v <= max;

/** The run, or a Response that explains what's wrong with it. */
function check(b: Record<string, unknown>) {
  if (typeof b.run_id !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(b.run_id)) return refuse(400, "run", "The run id isn't valid.");
  if (typeof b.player_name !== "string") return refuse(400, "name", "A nickname is needed.");
  const name = b.player_name.replace(/\s+/g, " ").trim();
  if (!name || Array.from(name).length > NAME_MAX || /[\p{Cc}\p{Cf}]/u.test(name) || badName(name)) return refuse(400, "name", "That nickname can't be used.");
  if (!whole(b.elapsed_ms, TIME.min, TIME.max)) return refuse(400, "time", "That escape time isn't possible.");
  if (!whole(b.collectibles_total, 1, MAX_COLLECTIBLES) || !whole(b.collectibles_found, 0, b.collectibles_total)) return refuse(400, "collectibles", "Those collectibles don't add up.");
  if (typeof b.world_seed !== "string" || !/^[A-Za-z0-9-]{1,32}$/.test(b.world_seed)) return refuse(400, "seed", "The world seed isn't valid.");
  if (typeof b.game_version !== "string" || !/^\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(b.game_version)) return refuse(400, "version", "The game version isn't valid.");
  return { run_id: b.run_id.toLowerCase(), player_name: name, elapsed_ms: b.elapsed_ms, collectibles_found: b.collectibles_found, collectibles_total: b.collectibles_total, world_seed: b.world_seed, game_version: b.game_version };
}

/** A scrambled form of the sender's address: enough to count with, useless for anything else. */
async function senderId(req: Request, secret: string): Promise<string> {
  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "unknown";
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(`office-escape:${secret}`), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mac = new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(ip)));
  return Array.from(mac.slice(0, 16), (x) => x.toString(16).padStart(2, "0")).join("");
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return refuse(405, "method", "Use POST.");
  try {
    const text = await req.text();
    if (text.length > 2000) return refuse(413, "size", "That's too much data.");
    let body: unknown;
    try { body = JSON.parse(text); } catch { return refuse(400, "json", "The request isn't valid JSON."); }
    if (!body || typeof body !== "object" || Array.isArray(body)) return refuse(400, "json", "The request isn't valid.");
    const run = check(body as Record<string, unknown>);
    if (run instanceof Response) return run;

    const url = Deno.env.get("SUPABASE_URL"), secret = secretKey();
    if (!url || !secret) { console.error("SUPABASE_URL or the secret key is missing"); return refuse(500, "setup", "The leaderboard isn't set up."); }
    const db = createClient(url, secret, { auth: { persistSession: false, autoRefreshToken: false } });

    // not too many from one place
    const sender = await senderId(req, secret);
    const since = (ms: number) => new Date(Date.now() - ms).toISOString();
    const count = async (ms: number) => {
      const { count, error } = await db.from(LOG).select("id", { count: "exact", head: true }).eq("sender", sender).gte("created_at", since(ms));
      if (error) throw error;
      return count ?? 0;
    };
    const [recent, today] = await Promise.all([count(600_000), count(86_400_000)]);
    if (recent >= LIMITS.tenMinutes || today >= LIMITS.day) return refuse(429, "limit", "Too many scores from here. Try again later.");
    const logged = await db.from(LOG).insert({ sender });
    if (logged.error) throw logged.error;

    const { error } = await db.from(TABLE).insert(run);
    if (error?.code === "23505") return refuse(409, "duplicate", "This run is already on the leaderboard.");
    if (error?.code === "23514") return refuse(400, "rules", "The leaderboard didn't accept this score.");
    if (error) throw error;

    const better = await db.from(TABLE).select("id", { count: "exact", head: true }).lt("elapsed_ms", run.elapsed_ms);
    await db.from(LOG).delete().lt("created_at", since(2 * 86_400_000));
    return reply(201, { ok: true, rank: better.error ? null : (better.count ?? 0) + 1 });
  } catch (error) {
    console.error("submit-office-score failed", error);
    return refuse(500, "server", "The leaderboard had a problem. Please try again.");
  }
});
