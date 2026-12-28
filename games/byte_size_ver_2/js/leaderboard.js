/*
 * The online top 10, stored in Supabase. The publishable key is public by design: the rules in
 * database/supabase-setup.sql let visitors read the board and add a row, nothing else.
 * Scores come from the player's browser, so they can't be fully trusted (see README.md).
 * When the board can't be reached, the game goes on and the score is also kept on this device.
 */
import { SUPABASE } from "./supabase-config.js";
import { GAME } from "./config.js";
export const NAME_RULE = "2 to 16 letters, numbers, spaces, - or _";
// Compared after undoing look-alike digits and removing separators. The database has the same list
const BLOCKED = ["fuck", "shit", "cunt", "bitch", "nigg", "fagg", "retard", "whore", "slut", "rape", "nazi", "hitler", "penis", "vagina", "pussy", "dick", "cock", "porn", "asshole", "bastard", "wank", "twat", "kkk"];
const FINE = ["cockpit", "peacock", "cocktail", "hancock", "dickens", "grape", "drape", "scrape", "therapist", "parapet"];
export function checkName(raw) {
  const name = String(raw || "").trim().replace(/ {2,}/g, " ");
  if (!/^[A-Za-z0-9 _-]{2,16}$/.test(name)) return { error: `Use ${NAME_RULE}.` };
  if (!/[A-Za-z0-9]/.test(name)) return { error: "A name needs at least one letter or number." };
  let plain = name.toLowerCase().replace(/[ _-]/g, "").replace(/[013457]/g, (c) => ({ 0: "o", 1: "i", 3: "e", 4: "a", 5: "s", 7: "t" }[c])); for (const w of FINE) plain = plain.replaceAll(w, "");
  return BLOCKED.some((w) => plain.includes(w)) ? { error: "Please choose a different name." } : { name };
}
let client = null;
// The Supabase client is downloaded the first time the board is opened
const db = () => (client ??= import(SUPABASE.clientModule).then(({ createClient }) => createClient(SUPABASE.url, SUPABASE.publishableKey, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } })).catch((e) => { client = null; throw e; }));
const limit = (p) => { let id; return Promise.race([p, new Promise((_, no) => { id = setTimeout(() => no(Object.assign(new Error("timeout"), { code: "TIMEOUT" })), SUPABASE.timeoutMs); })]).finally(() => clearTimeout(id)); };
const cap = (v, max) => Math.min(max, Math.max(0, Math.floor(Number(v) || 0)));
const tidy = (r) => ({ id: r.id, name: String(r.player_name ?? "???").slice(0, 16), score: cap(r.score, 1e8), worlds: cap(r.worlds_completed, 5), levels: cap(r.levels_completed, 25), disks: cap(r.floppy_disks_collected, 75), date: r.created_at ? new Date(r.created_at) : null });
const COLUMNS = "id,player_name,score,worlds_completed,levels_completed,floppy_disks_collected,created_at";
export async function top10() {
  const c = await limit(db()), { data, error } = await limit(c.from(SUPABASE.table).select(COLUMNS).order("score", { ascending: false }).order("created_at", { ascending: true }).limit(10));
  if (error) throw error; return (data || []).map(tidy);
}
// Returns the id of the new row, so that the board can highlight it
export async function submit(e) {
  const row = { player_name: e.name, score: cap(e.score, 1e8), worlds_completed: cap(e.worlds, 5), levels_completed: cap(e.levels, 25), floppy_disks_collected: cap(e.disks, 75), enemies_defeated: cap(e.kills, 1e5), completion_time_seconds: cap(e.seconds, 1e7) };
  if (!(row.score > 0)) throw Object.assign(new Error("empty"), { code: "EMPTY" });
  const c = await limit(db()), { data, error } = await limit(c.from(SUPABASE.table).insert(row).select("id").single());
  if (error) throw error; return data?.id;
}
// A failed request, in words a player understands
export function explain(e) {
  const code = e?.code || "", msg = String(e?.message || "");
  if (code === "EMPTY") return "Score some points first. Even one byte counts.";
  if (code === "42P01" || code === "PGRST205") return "The online leaderboard isn't set up yet.";
  if (msg.includes("too fast")) return "That was quick! Please wait a minute and try again.";
  if (code === "23514" || code === "22001") return "The leaderboard didn't accept that name or score.";
  if (code === "42501" || code === "PGRST301") return "The leaderboard refused the request. Please try again later.";
  return "Can't reach the leaderboard. Check your connection and try again.";
}
// ---------------------------------------------------------------- Scores kept on this device
const readLocal = () => { try { const l = JSON.parse(localStorage.getItem(GAME.boardKey)); return Array.isArray(l) ? l : []; } catch { return []; } };
export const localScores = () => readLocal().map(tidy).sort((a, b) => b.score - a.score).slice(0, 10);
export function keepLocal(e) {
  const id = `local-${Date.now()}`;
  try { localStorage.setItem(GAME.boardKey, JSON.stringify([...readLocal(), { id, player_name: e.name, score: cap(e.score, 1e8), worlds_completed: e.worlds, levels_completed: e.levels, floppy_disks_collected: e.disks, created_at: new Date().toISOString() }].sort((a, b) => b.score - a.score).slice(0, 20))); } catch { /* storage is blocked */ }
  return id;
}
