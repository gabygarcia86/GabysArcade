/*
 * The global top 10. The page reads the table directly and submits through an Edge Function
 * (supabase/functions/submit-office-score), because browsers may not write to it.
 */
import { SUPABASE, VERSION } from "../config.js";
import { load, store } from "../core/storage.js";

export const NAME_MAX = 18;
const TIMEOUT = 10000;

export function cleanName(raw) {
  const tidy = String(raw || "").replace(/\s+/g, " ").replace(/[\p{Cc}\p{Cf}]/gu, "").trim();
  return Array.from(tidy).slice(0, NAME_MAX).join("").trim();
}
/** A first check for the player's sake. The server has the final say. */
const ROOTS = ["fuck", "shit", "cunt", "bitch", "nigg", "fagg", "whore", "slut", "rape", "penis", "vagina", "hitler", "nazi", "porn", "dick", "cock", "pussy", "asshole", "retard"];
const FINE = /cockpit|cocktail|peacock|hancock|woodcock|cockatoo|dickens|dickson|grape|drape|scrape|therap|trapez|skrape/g;
export function badName(name) {
  const flat = name.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/0/g, "o").replace(/[1!|]/g, "i").replace(/3/g, "e").replace(/[4@]/g, "a").replace(/[5$]/g, "s").replace(/7/g, "t").replace(/[^a-z]/g, "").replace(FINE, "");
  return ROOTS.some((r) => flat.includes(r));
}
export const loadName = () => load("name", "");
export const saveName = (n) => store("name", n);

async function request(path, options = {}) {
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), TIMEOUT);
  try {
    const res = await fetch(SUPABASE.url + path, { ...options, signal: stop.signal, headers: { apikey: SUPABASE.key, ...options.headers } });
    const body = await res.json().catch(() => null);
    if (!res.ok) throw Object.assign(new Error(`Leaderboard request failed (${res.status})`), { status: res.status, code: body?.code, reason: body?.error });
    return body;
  } finally { clearTimeout(timer); }
}

export const top10 = () => request(`/rest/v1/${SUPABASE.table}?select=run_id,player_name,elapsed_ms,collectibles_found,collectibles_total,created_at&order=elapsed_ms.asc,collectibles_found.desc,created_at.asc&limit=10`);

export const submit = (r) => request(`/functions/v1/${SUPABASE.submitFunction}`, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ run_id: r.runId, player_name: r.name, elapsed_ms: Math.round(r.elapsed), collectibles_found: r.found, collectibles_total: r.total, world_seed: r.seed, game_version: VERSION }),
});

export function explain(error) {
  if (!navigator.onLine) return "You're offline. Connect to the internet and try again.";
  if (error.code === "duplicate") return "This escape is already on the books.";
  if (error.code === "name") return "HR didn't approve that name. Try another.";
  if (error.status === 429) return "Too many scores from here. Wait a few minutes and try again.";
  if (error.status === 404) return "The leaderboard isn't set up yet. Please try again later.";
  if (error.status === 400) return "The leaderboard didn't accept this score.";
  if (error.status) return "The leaderboard had a problem. Please try again.";
  return "Can't reach the leaderboard. Check your connection and try again.";
}
