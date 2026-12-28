/*
 * The online leaderboard's address. Everything Supabase needs is in this one file.
 *
 * The publishable key is public by design: it only says which project to talk to, and the rules in
 * database/supabase-setup.sql decide what a visitor may do. NEVER put a service_role or secret key in
 * this file or anywhere else in the game: everything here can be read by every visitor.
 */
export const SUPABASE = Object.freeze({
  projectId: "rhlwushiprnnivtksvlu",
  url: "https://rhlwushiprnnivtksvlu.supabase.co",
  publishableKey: "sb_publishable_6wecWNZ6eUBc2VDVNv0q9Q__GSboSQe",
  clientModule: "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm",
  table: "byte_size_leaderboard",
  timeoutMs: 9000,
});
