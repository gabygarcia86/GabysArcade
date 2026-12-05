/*
 * Supabase connection settings and the call into the multiplayer Edge Function.
 *
 * The publishable key is designed to be public: it only identifies the project.
 * Browsers sign in anonymously and can do nothing except call the Edge Function and
 * read their own seat and view rows (see supabase/schema.sql). Never put a secret or
 * service-role key in this file.
 *
 * supabase-js is loaded from a CDN only when multiplayer is opened, so single player
 * works offline and loads nothing extra.
 */
export const SUPABASE_CONFIG = Object.freeze({
  projectId: "rhlwushiprnnivtksvlu",
  url: "https://rhlwushiprnnivtksvlu.supabase.co",
  publishableKey: "sb_publishable_6wecWNZ6eUBc2VDVNv0q9Q__GSboSQe",
  functionName: "super-mario-shuffle",
  clientModule: "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm",
  authStorageKey: "superMarioShuffle.auth",
});

export class NetError extends Error {
  constructor(code, message, status = 0) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

let clientPromise = null;
let userId = null;

export function getSupabase() {
  if (!clientPromise) {
    clientPromise = import(SUPABASE_CONFIG.clientModule)
      .then(({ createClient }) =>
        createClient(SUPABASE_CONFIG.url, SUPABASE_CONFIG.publishableKey, {
          auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, storageKey: SUPABASE_CONFIG.authStorageKey },
          realtime: { params: { eventsPerSecond: 10 } },
        }),
      )
      .catch((err) => {
        clientPromise = null;
        throw new NetError("offline", "Couldn't load the online service. Check your internet connection.", 0, err);
      });
  }
  return clientPromise;
}

/**
 * Signs in anonymously the first time, then reuses the saved session. That session
 * is the player's identity, so the same browser can reconnect to its match later.
 */
export async function ensureSession() {
  const client = await getSupabase();
  const { data } = await client.auth.getSession();
  if (data && data.session) {
    userId = data.session.user.id;
    return { client, userId };
  }
  const { data: signed, error } = await client.auth.signInAnonymously();
  if (error) {
    const msg = String(error.message || "");
    if (/anonymous/i.test(msg) && /disabled|not enabled/i.test(msg)) {
      throw new NetError("anon_disabled", "Online play isn't switched on yet: anonymous sign-ins are disabled in the Supabase project (see the game's README).");
    }
    throw new NetError("auth_failed", "Couldn't sign in to the online service. Try again in a moment.");
  }
  userId = signed.user.id;
  return { client, userId };
}

export function currentUserId() {
  return userId;
}

/** Calls the Edge Function. Throws NetError with a friendly message on failure. */
export async function callServer(op, payload = {}) {
  const { client } = await ensureSession();
  let res;
  try {
    res = await client.functions.invoke(SUPABASE_CONFIG.functionName, { body: { op, ...payload } });
  } catch (err) {
    throw new NetError("offline", "Can't reach the game server. Check your internet connection.");
  }
  const { data, error } = res;
  if (!error) return data;
  const name = error.name || "";
  if (name === "FunctionsHttpError" && error.context) {
    let body = null;
    try {
      body = await error.context.json();
    } catch (e) {
      body = null;
    }
    const status = error.context.status || 0;
    if (status === 404 && (!body || !body.error)) throw new NetError("no_server", "The multiplayer server isn't set up yet (the Edge Function hasn't been deployed).", 404);
    if (body && body.error) throw new NetError(body.error, body.message || "Something went wrong.", status);
    throw new NetError("server_error", "The game server had a problem. Try again.", status);
  }
  if (name === "FunctionsRelayError") throw new NetError("relay", "The game server couldn't be reached. Try again.");
  // A missing Edge Function also lands here: Supabase's "not found" reply fails the
  // browser's CORS check, which looks like a network error.
  throw new NetError("offline", "Can't reach the game server. Check your internet connection. If you're online, the super-mario-shuffle Edge Function may not be deployed yet.");
}
