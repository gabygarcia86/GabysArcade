// Global top 10 stored in Supabase, reached through its REST API with plain fetch.
// Connection details come from config/supabase.js. If the service is missing or unreachable,
// every call rejects with a friendly message and the game carries on locally.
const TABLE = 'the_last_samurai_scores';
const SUBMIT_FN = 'submit_the_last_samurai_score';
const RANK_FN = 'the_last_samurai_rank';
const TIMEOUT_MS = 8000;
export const NAME_MAX = 16;

export function cleanName(raw) {
  const tidy = String(raw || '')
    .replace(/\s+/g, ' ')
    .replace(/[\p{Cc}\p{Cf}]/gu, '')
    .trim();
  return Array.from(tidy).slice(0, NAME_MAX).join('').trim();
}

function config() {
  const c = window.TLS_SUPABASE || {};
  if (!c.url || !c.publishableKey || /YOUR-/.test(c.url + c.publishableKey)) return null;
  return { api: `${c.url.replace(/\/$/, '')}/rest/v1`, key: c.publishableKey };
}

export const leaderboardConfigured = () => !!config();

async function request(path, options = {}) {
  const cfg = config();
  if (!cfg) {
    const e = new Error('Leaderboard not configured');
    e.status = 'config';
    throw e;
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const response = await fetch(`${cfg.api}/${path}`, {
      ...options,
      signal: controller.signal,
      headers: { apikey: cfg.key, ...options.headers },
    });
    if (!response.ok) {
      const error = new Error(`Leaderboard request failed (${response.status})`);
      error.status = response.status;
      try {
        const body = await response.json();
        error.code = body && (body.message || body.hint || '');
      } catch (e) { /* no body */ }
      throw error;
    }
    const text = await response.text();
    return text ? JSON.parse(text) : null;
  } finally {
    clearTimeout(timer);
  }
}

// Highest first; on a tie the earlier score ranks higher.
export async function fetchTop(limit = 10) {
  const rows = await request(`${TABLE}?select=id,player_name,score,completion_time,levels_completed,victory,created_at&order=score.desc,created_at.asc,id.asc&limit=${limit}`);
  return (rows || []).map((r) => ({
    id: r.id,
    name: String(r.player_name),
    score: Number(r.score) || 0,
    time: Number(r.completion_time) || 0,
    levels: Number(r.levels_completed) || 0,
    victory: r.victory === true,
    date: r.created_at,
  }));
}

// Returns { id, rank }.
export async function submitScore(entry) {
  const res = await request(`rpc/${SUBMIT_FN}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      p_player_name: cleanName(entry.name),
      p_score: Math.max(0, Math.floor(entry.score)),
      p_completion_time: Math.max(0, Math.floor(entry.time)),
      p_levels_completed: Math.max(0, Math.min(10, Math.floor(entry.levels))),
      p_enemies_defeated: Math.max(0, Math.floor(entry.kills || 0)),
      p_victory: !!entry.victory,
    }),
  });
  const row = Array.isArray(res) ? res[0] : res;
  return { id: row && row.id, rank: row && Number(row.rank) };
}

export async function fetchRank(id) {
  const res = await request(`rpc/${RANK_FN}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ p_id: id }),
  });
  return Number(res) || null;
}

// A failed request in words a player understands.
export function explain(error) {
  const msg = String(error && error.code || '');
  if (error && error.status === 'config') return 'The online leaderboard is switched off. Your scores are still saved on this device.';
  if (/too many|slow down/i.test(msg)) return 'Too many scores at once. Wait a minute and try again.';
  if (/name/i.test(msg)) return 'That name was not accepted. Use 1 to 16 letters, numbers or spaces.';
  if (error && error.status === 404) return "The leaderboard isn't set up yet. Please try again later.";
  if (error && error.status === 400) return 'That score was not accepted.';
  if (error && (error.status === 401 || error.status === 403)) return 'The leaderboard refused the request. Please try again later.';
  if (error && error.status) return 'The leaderboard had a problem. Please try again.';
  return "Can't reach the leaderboard right now. Check your connection and try again. Your progress is safe on this device.";
}
