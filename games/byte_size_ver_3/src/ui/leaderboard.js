/*
 * The online top 10, stored in Supabase. The browser can only call two database functions (see
 * database/supabase_leaderboard.sql): one reads the best ten, one checks and adds a score. The key in
 * config.js is the publishable one, public by design. When the board can't be reached, the score is
 * kept on this device and the game goes on.
 */
import { SUPABASE, GAME, MAX_SCORE } from "../config.js";
export const NAME_RULE = "2 to 16 letters, numbers, spaces, - or _";
// Compared after undoing look-alike digits and removing separators. The database has the same list
const BLOCKED = ["fuck", "shit", "cunt", "bitch", "nigg", "fagg", "retard", "whore", "slut", "rape", "nazi", "hitler", "penis", "vagina", "pussy", "dick", "cock", "porn", "asshole", "bastard", "wank", "twat", "kkk"], FINE = ["cockpit", "peacock", "cocktail", "hancock", "dickens", "grape", "drape", "scrape", "therapist", "parapet"];
export function checkName(raw) {
  const name = String(raw || "").trim().replace(/ {2,}/g, " "); if (!/^[A-Za-z0-9 _-]{2,16}$/.test(name)) return { error: `Use ${NAME_RULE}.` }; if (!/[A-Za-z0-9]/.test(name)) return { error: "A name needs at least one letter or number." };
  let plain = name.toLowerCase().replace(/[ _-]/g, "").replace(/[013457]/g, (c) => ({ 0: "o", 1: "i", 3: "e", 4: "a", 5: "s", 7: "t" })[c]); for (const w of FINE) plain = plain.replaceAll(w, ""); return BLOCKED.some((w) => plain.includes(w)) ? { error: "Please choose a different name." } : { name };
}
const cap = (v, max) => Math.min(max, Math.max(0, Math.floor(Number(v) || 0))), tidy = (r) => ({ id: r.id, name: String(r.nickname ?? "???").slice(0, 16), score: cap(r.score, MAX_SCORE), worlds: cap(r.worlds_completed, 5), time: cap(r.completion_time, 1e7), date: r.created_at ? new Date(r.created_at) : null });
async function rpc(fn, body) {
  const stop = new AbortController(), id = setTimeout(() => stop.abort(), SUPABASE.timeoutMs);
  try { const r = await fetch(`${SUPABASE.url}/rest/v1/rpc/${fn}`, { method: "POST", signal: stop.signal, headers: { apikey: SUPABASE.key, Authorization: `Bearer ${SUPABASE.key}`, "Content-Type": "application/json" }, body: JSON.stringify(body) }); const d = await r.json().catch(() => null); if (!r.ok) throw Object.assign(new Error(d?.message || `HTTP ${r.status}`), { code: d?.code || String(r.status) }); return d; } finally { clearTimeout(id); }
}
export const top10 = async () => ((await rpc("byte_size_v3_top10", {})) || []).map(tidy);
// Returns the id of the new row, so that the board can highlight it
export async function submit(e) { if (!(e.score > 0)) throw Object.assign(new Error("empty"), { code: "EMPTY" }); return rpc("byte_size_v3_submit_score", { p_nickname: e.name, p_score: cap(e.score, MAX_SCORE), p_worlds_completed: cap(e.worlds, 5), p_levels_completed: cap(e.levels, 30), p_bytes_collected: cap(e.bytes, 1e6), p_floppy_disks_collected: cap(e.disks, 125), p_completion_time: cap(e.seconds, 1e7) }); }
// A failed request, in words a player understands
export function explain(e) {
  const code = e?.code || "", msg = String(e?.message || ""); if (code === "EMPTY") return "Score some points first. Even one Byte counts."; if (["42P01", "PGRST202", "PGRST205", "42883"].includes(code)) return "The online leaderboard isn't set up yet."; if (msg.includes("too fast")) return "That was quick! Please wait a minute and try again."; if (msg.includes("name")) return "Please choose a different name."; if (["23514", "22001", "22023", "P0001"].includes(code)) return "The leaderboard didn't accept that score."; if (["42501", "401", "403"].includes(code)) return "The leaderboard refused the request. Please try again later."; return "Can't reach the leaderboard. Check your connection and try again.";
}
// ---------------------------------------------------------------- Scores kept on this device
const readLocal = () => { try { const l = JSON.parse(localStorage.getItem(GAME.boardKey)); return Array.isArray(l) ? l.filter((r) => r && typeof r === "object") : []; } catch { return []; } };
export const localScores = () => readLocal().map(tidy).sort((a, b) => b.score - a.score).slice(0, 10);
export function keepLocal(e) { const id = `local-${Date.now()}`; try { localStorage.setItem(GAME.boardKey, JSON.stringify([...readLocal(), { id, nickname: e.name, score: cap(e.score, MAX_SCORE), worlds_completed: e.worlds, completion_time: cap(e.seconds, 1e7), created_at: new Date().toISOString() }].sort((a, b) => b.score - a.score).slice(0, 20))); } catch { /* storage is blocked */ } return id; }
