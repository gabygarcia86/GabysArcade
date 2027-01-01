// The five online leaderboards, one for each number of minutes. Reading goes straight to the table, which visitors
// may only read. Writing goes through the Edge Function. Every problem ends as an error with a message a player
// understands (error.friendly), never as a crash.
import { DURATIONS } from '../config.js';
import { SUPABASE, supabase } from './SupabaseClient.js';
import { nameProblem } from './names.js';

const SAY = {
  offline: 'The leaderboard can’t be reached right now. Check your connection and try again.',
  slow: 'The leaderboard is taking too long to answer. Please try again.',
  limit: 'That was a lot of scores in a short time. Please try again in a few minutes.',
  name: 'That nickname isn’t allowed. Please choose another one.',
  score: 'The leaderboard didn’t accept this score.',
  duplicate: 'This score is already on the leaderboard.',
  setup: 'The leaderboard isn’t set up yet. Please come back later.',
  server: 'The leaderboard has a problem right now. Please try again later.',
};
const problem = (code, cause) => Object.assign(new Error(SAY[code] || SAY.server), { friendly: true, code, cause });
const row = (r) => ({ id: r.id, name: String(r.nickname), score: Number(r.score) || 0, date: r.created_at });

async function inTime(work) {
  const stop = new AbortController();
  let timer;
  try {
    return await Promise.race([work(stop.signal), new Promise((_, no) => { timer = setTimeout(() => { no(problem('slow')); stop.abort(); }, SUPABASE.timeoutMs); })]);
  } catch (error) {
    if (!error.friendly) console.warn('Leaderboard:', error?.message || error);
    throw error.friendly ? error : problem('offline', error);
  } finally { clearTimeout(timer); }
}

// The ten best scores for a number of minutes
export function topScores(minutes) {
  if (!DURATIONS.includes(minutes)) throw new RangeError('minutes');
  return inTime(async (signal) => {
    const db = await supabase(), { data, error, status } = await db.from(SUPABASE.table).select('id,nickname,score,created_at').eq('duration_minutes', minutes).order('score', { ascending: false }).order('created_at', { ascending: true }).limit(10).abortSignal(signal);
    if (error) throw problem(error.code === '42P01' || error.code === 'PGRST205' || status === 404 ? 'setup' : status >= 500 ? 'server' : 'offline', error);
    return (data || []).map(row);
  });
}
// run: { nickname, minutes, score, runId, seconds }. Returns { entry, rank } as the server stored it.
export function submitScore(run) {
  const wrong = nameProblem(run.nickname);
  if (wrong) return Promise.reject(Object.assign(new Error(wrong), { friendly: true, code: 'name' }));
  return inTime(async (signal) => {
    const res = await fetch(`${SUPABASE.url}/functions/v1/${SUPABASE.submit}`, { method: 'POST', signal, headers: { 'Content-Type': 'application/json', apikey: SUPABASE.publishableKey }, body: JSON.stringify({ run_id: run.runId, nickname: run.nickname, duration_minutes: run.minutes, score: Math.floor(run.score) }) });
    const body = await res.json().catch(() => ({}));
    if (res.ok && body.entry) return { entry: row(body.entry), rank: Number(body.rank) || null };
    throw problem(body.code in SAY ? body.code : res.status === 404 ? 'setup' : res.status === 429 ? 'limit' : 'server', body);
  });
}
