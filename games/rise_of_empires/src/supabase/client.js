/*
 * Supabase connection: accounts, database calls (RPC) and the multiplayer Edge Function.
 *
 * The publishable key below is meant to be public: it only identifies the project.
 * Everything a player can do is limited by Row Level Security and by the security-
 * definer functions in supabase/migrations. NEVER put the service-role or secret key
 * in browser code: only the Edge Function (supabase/functions/rise-of-empires) has it.
 *
 * supabase-js is loaded from a CDN only when an online feature is used, so single
 * player works offline and without any Supabase setup.
 */
export const SUPABASE_CONFIG = Object.freeze({
  projectId: "rhlwushiprnnivtksvlu",
  url: "https://rhlwushiprnnivtksvlu.supabase.co",
  publishableKey: "sb_publishable_6wecWNZ6eUBc2VDVNv0q9Q__GSboSQe",
  functionName: "rise-of-empires",
  clientModule: "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm",
  authStorageKey: "riseOfEmpires.auth",
});

export class NetError extends Error {
  constructor(code, message, status = 0) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

let clientPromise = null;
let session = null;
const authListeners = new Set();

export function getSupabase() {
  if (!clientPromise) {
    clientPromise = import(SUPABASE_CONFIG.clientModule)
      .then(({ createClient }) => {
        const c = createClient(SUPABASE_CONFIG.url, SUPABASE_CONFIG.publishableKey, {
          auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storageKey: SUPABASE_CONFIG.authStorageKey },
          realtime: { params: { eventsPerSecond: 30 } },
        });
        c.auth.onAuthStateChange((event, s) => {
          session = s;
          for (const fn of authListeners) fn(event, s);
        });
        return c;
      })
      .catch(() => {
        clientPromise = null;
        throw new NetError("offline", "Couldn't load the online service. Check your internet connection.");
      });
  }
  return clientPromise;
}

/** Restores a saved sign-in without forcing the library to load for players who never signed in. */
export async function restoreSession() {
  let saved = null;
  try {
    saved = localStorage.getItem(SUPABASE_CONFIG.authStorageKey);
  } catch (e) {
    saved = null;
  }
  const recovery = /type=recovery|access_token=/.test(location.hash);
  if (!saved && !recovery) return null;
  const c = await getSupabase();
  const { data } = await c.auth.getSession();
  session = data.session || null;
  return session;
}

export function onAuthChange(fn) {
  authListeners.add(fn);
  return () => authListeners.delete(fn);
}

export function currentSession() {
  return session;
}

export function currentUser() {
  return session ? session.user : null;
}

export function isGuestAccount() {
  return !!(session && session.user && session.user.is_anonymous);
}

function friendlyAuth(error) {
  const m = String((error && error.message) || "");
  if (/invalid login/i.test(m)) return "That email and password don't match an account.";
  if (/email not confirmed/i.test(m)) return "Confirm your email first: check your inbox for the link.";
  if (/already registered|already exists/i.test(m)) return "An account with that email already exists. Try signing in.";
  if (/password/i.test(m) && /short|least/i.test(m)) return "Use a password with at least 6 characters.";
  if (/rate limit|too many/i.test(m)) return "Too many attempts. Wait a minute and try again.";
  if (/anonymous/i.test(m) && /disabled|not enabled/i.test(m)) return "Guest online play isn't switched on in this Supabase project. Create an account instead.";
  if (/signups? not allowed|disabled/i.test(m)) return "Sign-ups are switched off for this project.";
  return m || "Something went wrong. Try again.";
}

export async function signUp(email, password, name) {
  const c = await getSupabase();
  const { data, error } = await c.auth.signUp({
    email, password,
    options: { data: { display_name: name }, emailRedirectTo: location.href.split("#")[0] },
  });
  if (error) throw new NetError("auth", friendlyAuth(error));
  session = data.session || session;
  return { needsConfirm: !data.session };
}

export async function signIn(email, password) {
  const c = await getSupabase();
  const { data, error } = await c.auth.signInWithPassword({ email, password });
  if (error) throw new NetError("auth", friendlyAuth(error));
  session = data.session;
  return session;
}

/** Guest online account (anonymous sign-in): lets someone try multiplayer without an email. */
export async function signInGuest() {
  const c = await getSupabase();
  const { data, error } = await c.auth.signInAnonymously();
  if (error) throw new NetError("auth", friendlyAuth(error));
  session = data.session;
  return session;
}

export async function signOut() {
  const c = await getSupabase();
  await c.auth.signOut().catch(() => {});
  session = null;
}

export async function sendRecovery(email) {
  const c = await getSupabase();
  const { error } = await c.auth.resetPasswordForEmail(email, { redirectTo: location.href.split("#")[0] });
  if (error) throw new NetError("auth", friendlyAuth(error));
}

export async function updatePassword(password) {
  const c = await getSupabase();
  const { error } = await c.auth.updateUser({ password });
  if (error) throw new NetError("auth", friendlyAuth(error));
}

/** Calls a database function. Throws NetError with the server's message. */
export async function rpc(name, args = {}) {
  const c = await getSupabase();
  let res;
  try {
    res = await c.rpc(name, args);
  } catch (e) {
    throw new NetError("offline", "Can't reach the online service. Check your internet connection.");
  }
  if (res.error) {
    const e = res.error;
    const msg = String(e.message || "");
    if (e.code === "PGRST202" || /could not find the function/i.test(msg)) {
      throw new NetError("not_setup", "The online database isn't set up yet: run the two SQL files in supabase/migrations (see the README).");
    }
    if (e.code === "42501" && /permission/i.test(msg)) throw new NetError("denied", "You need to be signed in to do that.");
    if (/ROE:/.test(msg)) throw new NetError("rule", msg.replace(/^.*ROE:\s*/s, "").trim());
    throw new NetError("server", msg || "The online service had a problem.");
  }
  return res.data;
}

/** Calls the multiplayer Edge Function. */
export async function callServer(op, payload = {}) {
  const c = await getSupabase();
  let res;
  try {
    res = await c.functions.invoke(SUPABASE_CONFIG.functionName, { body: { op, ...payload } });
  } catch (e) {
    throw new NetError("offline", "Can't reach the game server. Check your internet connection.");
  }
  const { data, error } = res;
  if (!error) return data;
  if (error.name === "FunctionsHttpError" && error.context) {
    let body = null;
    try {
      body = await error.context.json();
    } catch (e) {
      body = null;
    }
    const status = error.context.status || 0;
    if (status === 404 && (!body || !body.error)) throw new NetError("no_server", "The rise-of-empires Edge Function isn't deployed yet (see the README).", 404);
    if (body && body.error) throw new NetError(body.error, body.message || "Something went wrong.", status);
    throw new NetError("server", "The game server had a problem. Try again.", status);
  }
  throw new NetError("offline", "Can't reach the game server. If you're online, the rise-of-empires Edge Function may not be deployed yet.");
}
