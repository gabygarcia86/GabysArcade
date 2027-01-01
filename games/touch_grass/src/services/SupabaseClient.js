// The online leaderboard's address. Everything Supabase needs is in this one file.
//
// The publishable key is public by design: it only says which project to talk to, and the rules in leaderboard.sql
// decide what a visitor may do, which is reading the board and nothing else. NEVER put a service_role or secret key
// in this file or anywhere else in the game: every visitor can read what is here.
export const SUPABASE = Object.freeze({
  projectId: 'rhlwushiprnnivtksvlu',
  url: 'https://rhlwushiprnnivtksvlu.supabase.co',
  publishableKey: 'sb_publishable_6wecWNZ6eUBc2VDVNv0q9Q__GSboSQe',
  library: 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm',
  table: 'touch_grass_leaderboard',
  submit: 'touch-grass-score', // the Edge Function that checks and stores a score
  timeoutMs: 10000,
});

let client = null;
// The library is only downloaded when somebody opens the leaderboard or submits a score.
export function supabase() {
  client ??= import(SUPABASE.library).then(({ createClient }) => createClient(SUPABASE.url, SUPABASE.publishableKey, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } })).catch((error) => { client = null; throw error; });
  return client;
}
