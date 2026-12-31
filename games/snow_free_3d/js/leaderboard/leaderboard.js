// The global top 10. The Supabase client is only downloaded when somebody opens the board or submits a
// score. Every problem ends as an error with a message a player understands, never as a crash.
import { SUPABASE } from './supabase-config.js';

const COLUMNS = 'id,player_name,score,distance,tricks,tokens,created_at';
export const NAME_RULE = /^[A-Za-z0-9_-]{3,16}$/;
// Names are compared without separators and with common look-alike digits turned back into letters.
const BLOCKED = ['fuck', 'shit', 'bitch', 'cunt', 'nigg', 'fagg', 'rape', 'nazi', 'hitler', 'porn', 'penis', 'vagina', 'whore', 'slut', 'dick', 'cock', 'pussy', 'asshole', 'bastard', 'retard', 'kkk', 'molest', 'pedo'];
const HARMLESS = /grape|scrape|drape|peacock|cockpit|hancock|cockatoo/g;
const plain = (n) => n.toLowerCase().replace(/[-_]/g, '').replace(/0/g, 'o').replace(/[1!]/g, 'i').replace(/3/g, 'e').replace(/4/g, 'a').replace(/5/g, 's').replace(/7/g, 't').replace(HARMLESS, '');

export const cleanName = (raw) => String(raw || '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 16);
// Returns what is wrong with a name, or an empty string.
export function nameProblem(name) {
  if (name.length < 3) return 'Your nickname needs at least 3 characters.';
  if (!NAME_RULE.test(name)) return 'Use 3 to 16 letters, numbers, _ or -.';
  if (BLOCKED.some((w) => plain(name).includes(w))) return 'Please choose another nickname.';
  return '';
}

let client = null;
async function connect() {
  client ??= import(SUPABASE.clientModule).then(({ createClient }) => createClient(SUPABASE.url, SUPABASE.publishableKey, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } })).catch((error) => { client = null; throw error; });
  return client;
}
function problem(error, status = 0) {
  const code = String(error?.code || ''), text = String(error?.message || '');
  let say = 'The leaderboard can’t be reached right now. Check your connection and try again.';
  if (code === 'timeout') say = 'The leaderboard is taking too long to answer. Please try again.';
  else if (/too many|slow down/i.test(text)) say = 'That was a lot of scores in a short time. Wait a minute and try again.';
  else if (/player_name|name_/i.test(text)) say = 'That nickname isn’t allowed. Please choose another one.';
  else if (code === '42P01' || code === 'PGRST205' || status === 404) say = 'The leaderboard isn’t set up yet. Please come back later.';
  else if (code === '23514') say = 'This score wasn’t accepted.';
  else if (code === '42501' || status === 401 || status === 403) say = 'The leaderboard refused the request. Please try again later.';
  else if (status >= 500) say = 'The leaderboard has a problem right now. Please try again later.';
  return Object.assign(new Error(say), { friendly: true, cause: error });
}
async function ask(build) {
  const stop = new AbortController(); let timer;
  try {
    const late = new Promise((_, no) => { timer = setTimeout(() => { stop.abort(); no({ code: 'timeout' }); }, SUPABASE.timeoutMs); });
    const { data, error, status } = await Promise.race([(async () => build(await connect()).abortSignal(stop.signal))(), late]);
    if (error) throw Object.assign(error, { status }); return data;
  } catch (error) { console.warn('Leaderboard:', error?.message || error?.code || error); throw problem(error, error?.status); } finally { clearTimeout(timer); }
}

export async function topScores(limit = 10) {
  const rows = await ask((db) => db.from(SUPABASE.table).select(COLUMNS).order('score', { ascending: false }).order('created_at', { ascending: true }).limit(limit));
  return (rows || []).map((r) => ({ id: r.id, name: String(r.player_name), score: Number(r.score) || 0, distance: Number(r.distance) || 0, tricks: Number(r.tricks) || 0, tokens: Number(r.tokens) || 0, date: r.created_at }));
}
// Returns the new entry's id, so that the board can show the player's row.
export async function submitScore({ name, score, distance, tricks, tokens }) {
  const wrong = nameProblem(name); if (wrong) throw Object.assign(new Error(wrong), { friendly: true });
  const rows = await ask((db) => db.from(SUPABASE.table).insert({ player_name: name, score: Math.max(0, Math.floor(score)), distance: Math.max(0, Math.floor(distance)), tricks: Math.max(0, Math.floor(tricks)), tokens: Math.max(0, Math.floor(tokens)) }).select('id'));
  return rows?.[0]?.id ?? null;
}
