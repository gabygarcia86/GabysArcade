/*
 * The online top 10, stored in Supabase and reached through its REST API with plain
 * fetch. The publishable key is meant to be public: the rules in leaderboard.sql
 * decide what visitors can do (read the board and add a score, nothing else).
 *
 * There's one board per mode: Classic and Time Attack.
 */
const API = "https://rhlwushiprnnivtksvlu.supabase.co/rest/v1";
const PUBLISHABLE_KEY = "sb_publishable_6wecWNZ6eUBc2VDVNv0q9Q__GSboSQe";
const TABLE = "break_the_ice_scores";
const TIMEOUT_MS = 8000;
const NAME_KEY = "breakTheIce.playerName";
export const NAME_MAX = 16;
export const MODES = ["classic", "time_attack"];

// Trim, collapse whitespace, drop control characters and cap the length.
export function cleanName(raw) {
  return String(raw || "")
    .replace(/[\u0000-\u001f\u007f]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, NAME_MAX)
    .trim();
}

export function loadName() {
  try {
    return localStorage.getItem(NAME_KEY) || "";
  } catch (error) {
    return "";
  }
}

export function saveName(name) {
  try {
    localStorage.setItem(NAME_KEY, name);
  } catch (error) {
    // storage blocked: the player types their name again next time
  }
}

async function request(query, options = {}) {
  const signal =
    typeof AbortSignal !== "undefined" && typeof AbortSignal.timeout === "function" ? AbortSignal.timeout(TIMEOUT_MS) : undefined;
  const response = await fetch(`${API}/${TABLE}${query}`, {
    ...options,
    signal,
    headers: { apikey: PUBLISHABLE_KEY, ...options.headers },
  });
  if (!response.ok) throw new Error(`Leaderboard request failed (${response.status})`);
  return response;
}

// Highest first; on a tie the earlier score ranks higher.
export async function topScores(mode, limit = 10) {
  if (!MODES.includes(mode)) throw new Error("Unknown leaderboard");
  const response = await request(
    `?select=nickname,score,blocks,rounds,best_combo,created_at&mode=eq.${mode}&order=score.desc,created_at.asc&limit=${limit}`,
  );
  const rows = await response.json();
  return rows.map((row) => ({
    name: row.nickname,
    score: row.score,
    blocks: row.blocks,
    rounds: row.rounds,
    combo: row.best_combo,
    at: row.created_at,
  }));
}

export async function submitScore({ name, mode, score, blocks, rounds, combo }) {
  await request("", {
    method: "POST",
    headers: { "Content-Type": "application/json", Prefer: "return=minimal" },
    body: JSON.stringify({
      nickname: cleanName(name),
      mode,
      score: Math.round(score),
      blocks: Math.max(0, Math.min(5000, Math.round(blocks))),
      rounds: Math.max(0, Math.min(500, Math.round(rounds))),
      best_combo: Math.max(0, Math.min(999, Math.round(combo))),
    }),
  });
}
