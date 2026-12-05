/*
 * Supabase connection for the online leaderboard. See config/supabase.example.js for the format
 * and README.md ("Online leaderboard") for setup.
 *
 * The publishable (anon) key is designed to be public: the rules in leaderboard.sql only let
 * visitors read the top scores and add a score through a checked database function.
 * Never put a service-role key in this file.
 *
 * To run the game without the online leaderboard, set url to "".
 */
window.TLS_SUPABASE = {
  url: 'https://rhlwushiprnnivtksvlu.supabase.co',
  publishableKey: 'sb_publishable_6wecWNZ6eUBc2VDVNv0q9Q__GSboSQe',
};
