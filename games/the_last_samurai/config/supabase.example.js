/*
 * Template for config/supabase.js. Copy this file to supabase.js and fill in your project.
 *
 *   url             Project URL from Supabase: Project Settings > API > Project URL.
 *                   It looks like https://<project-id>.supabase.co
 *   publishableKey  The publishable (anon/public) key from the same page.
 *                   NEVER use the service_role / secret key here: browser code is public.
 *
 * Leave url as "" to switch the online leaderboard off. The game keeps working and shows a
 * friendly "leaderboard unavailable" message instead.
 */
window.TLS_SUPABASE = {
  url: 'https://YOUR-PROJECT-ID.supabase.co',
  publishableKey: 'YOUR-PUBLISHABLE-ANON-KEY',
};
