/*
 * The online top 10, stored in Supabase and reached through its REST API with plain fetch.
 * The publishable key is meant to be public: the rules in leaderboard.sql decide what visitors
 * can do (read the boards and add a score, nothing else).
 *
 * Boards: "endless", "challenge", "play_all", and one per mini-game ("game_01" to "game_50").
 */
const API = "https://rhlwushiprnnivtksvlu.supabase.co/rest/v1";
const PUBLISHABLE_KEY = "sb_publishable_6wecWNZ6eUBc2VDVNv0q9Q__GSboSQe";
const TABLE = "now_loading_scores";
const TIMEOUT_MS = 8000;
const NAME_KEY = "nowLoading.playerName";
export const NAME_MAX = 16;
export const MAX_SCORE = 5000000;

export const RUN_BOARDS = [
  { id: "endless", label: "Endless" },
  { id: "challenge", label: "Challenge" },
  { id: "play_all", label: "Play All" },
];
export const gameBoard = (n) => `game_${String(n).padStart(2, "0")}`;
export const isBoard = (b) => /^(endless|challenge|play_all|game_(0[1-9]|[1-4][0-9]|50))$/.test(b);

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
  } catch (e) {
    return "";
  }
}
export function saveName(name) {
  try {
    localStorage.setItem(NAME_KEY, name);
  } catch (e) {
    /* storage blocked */
  }
}

async function request(query, options = {}) {
  const signal = typeof AbortSignal !== "undefined" && typeof AbortSignal.timeout === "function" ? AbortSignal.timeout(TIMEOUT_MS) : undefined;
  const response = await fetch(`${API}/${TABLE}${query}`, {
    ...options,
    signal,
    headers: { apikey: PUBLISHABLE_KEY, ...options.headers },
  });
  if (!response.ok) throw new Error(`Leaderboard request failed (${response.status})`);
  return response;
}

// Highest first; on a tie the earlier score ranks higher.
export async function topScores(board, limit = 10) {
  if (!isBoard(board)) throw new Error("Unknown leaderboard");
  const res = await request(`?select=nickname,score,games,streak,created_at&board=eq.${board}&order=score.desc,created_at.asc&limit=${limit}`);
  const rows = await res.json();
  return rows.map((r) => ({ name: r.nickname, score: r.score, games: r.games, streak: r.streak, at: r.created_at }));
}

export async function submitScore({ name, board, score, games = 0, streak = 0 }) {
  if (!isBoard(board)) throw new Error("Unknown leaderboard");
  const nickname = cleanName(name);
  if (!nickname) throw new Error("Enter a name first");
  await request("", {
    method: "POST",
    headers: { "Content-Type": "application/json", Prefer: "return=minimal" },
    body: JSON.stringify({
      nickname,
      board,
      score: Math.max(1, Math.min(MAX_SCORE, Math.round(score))),
      games: Math.max(0, Math.min(500, Math.round(games))),
      streak: Math.max(0, Math.min(500, Math.round(streak))),
    }),
  });
}
