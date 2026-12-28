/*
 * The online top 10, stored in Supabase. The publishable key is public by design: the rules in
 * database/supabase_leaderboard.sql let visitors read the board and add a row, nothing else.
 * Scores come from the player's browser, so they can't be fully trusted (see database/README.md).
 * When the board can't be reached, scores are kept on this device.
 */
import { SUPABASE, GAME, FORMS } from "../config.js";

export const NAME_RULE = "3 to 16 letters, numbers or underscores";
// Compared after undoing look-alike digits and removing underscores. The database has the same list
const BLOCKED = ["fuck", "shit", "cunt", "bitch", "nigg", "fagg", "faggot", "retard", "whore", "slut", "rape", "nazi", "hitler", "penis", "vagina", "pussy", "dick", "cock", "porn", "asshole", "bastard", "wank", "twat", "kkk"];
const FINE = ["cockpit", "peacock", "cocktail", "hancock", "dickens", "grape", "drape", "scrape", "therapist", "parapet"];
export function checkName(raw) {
  const name = String(raw || "").trim();
  if (!/^[A-Za-z0-9_]{3,16}$/.test(name)) return { error: `Use ${NAME_RULE}.` };
  let plain = name.toLowerCase().replace(/_/g, "").replace(/[013457]/g, (c) => ({ 0: "o", 1: "i", 3: "e", 4: "a", 5: "s", 7: "t" }[c]));
  for (const w of FINE) plain = plain.replaceAll(w, "");
  if (BLOCKED.some((w) => plain.includes(w))) return { error: "Please choose a different name." };
  return { name };
}

let client = null;
async function db() {
  // Loaded only when the board is opened
  client ??= import(SUPABASE.clientModule).then(({ createClient }) => createClient(SUPABASE.url, SUPABASE.publishableKey, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } })).catch((e) => { client = null; throw e; });
  return client;
}
const limit = (p) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(Object.assign(new Error("timeout"), { code: "TIMEOUT" })), SUPABASE.timeoutMs))]);
const tidy = (r) => ({ nickname: String(r.nickname ?? "???").slice(0, 16), score: Math.max(0, Math.floor(Number(r.score) || 0)), worlds: Math.min(5, Math.max(0, Number(r.worlds_completed) || 0)), levels: Math.min(25, Math.max(0, Number(r.levels_completed) || 0)), evolution: FORMS.find((f) => f.id === r.evolution)?.name || "BYTE", date: r.created_at ? new Date(r.created_at) : null, id: r.id });

export async function top10() {
  const c = await limit(db());
  const { data, error } = await limit(c.from(SUPABASE.table).select("id,nickname,score,worlds_completed,levels_completed,evolution,created_at").order("score", { ascending: false }).order("created_at", { ascending: true }).limit(10));
  if (error) throw error;
  return (data || []).map(tidy);
}
export async function submit(entry) {
  const row = { id: entry.id || newId(), nickname: entry.name, score: Math.floor(entry.score), worlds_completed: entry.worlds, levels_completed: entry.levels, disks_collected: entry.disks, evolution: entry.evolution, play_seconds: Math.max(1, Math.min(8640000, Math.floor(entry.seconds))) };
  if (!(row.score > 0)) throw Object.assign(new Error("empty"), { code: "EMPTY" });
  const c = await limit(db());
  const { error } = await limit(c.from(SUPABASE.table).insert(row));
  // 23505: this exact row already arrived, for example when only the answer got lost
  if (error && error.code !== "23505") throw error;
  return row.id;
}
export function newId() { if (crypto.randomUUID) return crypto.randomUUID(); const b = crypto.getRandomValues(new Uint8Array(16)); b[6] = (b[6] & 15) | 64; b[8] = (b[8] & 63) | 128; const h = [...b].map((x) => x.toString(16).padStart(2, "0")).join(""); return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`; }

// A failed request, in words a player understands
export function explain(e) {
  const code = e?.code || "", msg = String(e?.message || "");
  if (code === "EMPTY") return "Score some points first. Even one byte counts.";
  if (code === "42P01" || code === "PGRST205") return "The online leaderboard isn't set up yet.";
  if (msg.includes("too fast") || code === "P0001") return "That was quick! Please wait a minute and try again.";
  if (code === "23514") return "The leaderboard didn't accept that name or score.";
  if (code === "42501" || code === "PGRST301") return "The leaderboard refused the request. Please try again later.";
  return "Can't reach the leaderboard. Check your connection and try again.";
}

// ---------------------------------------------------------------- Scores kept on this device
export function localScores() { try { const l = JSON.parse(localStorage.getItem(GAME.boardKey)); return Array.isArray(l) ? l.map(tidy).sort((a, b) => b.score - a.score).slice(0, 10) : []; } catch { return []; } }
export function keepLocal(entry) {
  const id = `local-${Date.now()}`;
  try { const l = JSON.parse(localStorage.getItem(GAME.boardKey)), list = Array.isArray(l) ? l : []; list.push({ id, nickname: entry.name, score: Math.floor(entry.score), worlds_completed: entry.worlds, levels_completed: entry.levels, evolution: entry.evolution, created_at: new Date().toISOString() }); localStorage.setItem(GAME.boardKey, JSON.stringify(list.sort((a, b) => b.score - a.score).slice(0, 20))); } catch { /* storage is blocked */ }
  return id;
}
