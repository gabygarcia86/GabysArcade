/* Runs the real Edge Function against a stand-in database. Needs Node 22.13 or newer. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { stripTypeScriptTypes } from "node:module";

const source = readFileSync(new URL("../supabase/functions/submit-office-score/index.ts", import.meta.url), "utf8");
const db = { scores: [], log: [], fail: null };

/** Just enough of the Supabase client for this function. */
function createClient(url, key) {
  assert.equal(url, "https://example.supabase.co");
  assert.equal(key, "secret-for-tests");
  const rows = (table) => (table === "office_escape_leaderboard" ? db.scores : db.log);
  return {
    from(table) {
      const tests = [];
      const query = {
        select: () => query, delete: () => query,
        eq: (k, v) => { tests.push((r) => r[k] === v); return query; },
        gte: (k, v) => { tests.push((r) => r[k] >= v); return query; },
        lt: (k, v) => { tests.push((r) => r[k] < v); return query; },
        then: (ok) => ok(db.fail ? { error: new Error(db.fail) } : { count: rows(table).filter((r) => tests.every((t) => t(r))).length, error: null }),
        insert: async (row) => {
          if (table === "office_escape_leaderboard" && db.scores.some((r) => r.run_id === row.run_id)) return { error: { code: "23505" } };
          rows(table).push({ created_at: new Date().toISOString(), ...row });
          return { error: null };
        },
      };
      return query;
    },
  };
}

let handler;
const env = { SUPABASE_URL: "https://example.supabase.co", SUPABASE_SECRET_KEYS: JSON.stringify({ default: "secret-for-tests" }) };
const Deno = { env: { get: (k) => env[k] }, serve: (f) => { handler = f; } };
const code = stripTypeScriptTypes(source).replace(/^import .*supabase-js.*$/m, "");
new Function("createClient", "Deno", "console", code)(createClient, Deno, { error() {} });

const good = (change = {}) => ({ run_id: crypto.randomUUID(), player_name: "Gaby", elapsed_ms: 272_000, collectibles_found: 12, collectibles_total: 20, world_seed: "K7QX-M2PD", game_version: "1.0.0", ...change });
let place = 0;
const send = async (body, { ip = `10.0.0.${++place}`, method = "POST" } = {}) => {
  const res = await handler(new Request("https://example.supabase.co/functions/v1/submit-office-score", { method, headers: { "x-forwarded-for": ip }, ...(method === "POST" ? { body: typeof body === "string" ? body : JSON.stringify(body) } : {}) }));
  return { status: res.status, cors: res.headers.get("Access-Control-Allow-Origin"), body: await res.json().catch(() => null) };
};

test("a finished run is stored with its rank", async () => {
  const first = await send(good());
  assert.equal(first.status, 201); assert.equal(first.cors, "*"); assert.deepEqual(first.body, { ok: true, rank: 1 });
  assert.equal((await send(good({ elapsed_ms: 400_000 }))).body.rank, 2);
  assert.equal(db.scores.length, 2);
  assert.deepEqual(Object.keys(db.scores[0]).sort(), ["collectibles_found", "collectibles_total", "created_at", "elapsed_ms", "game_version", "player_name", "run_id", "world_seed"]);
});

test("the same run counts once", async () => {
  const run = good();
  assert.equal((await send(run)).status, 201);
  const again = await send(run);
  assert.equal(again.status, 409); assert.equal(again.body.code, "duplicate");
});

test("impossible and malformed scores are refused", async () => {
  const before = db.scores.length;
  const wrong = [
    { run_id: "nope" }, { run_id: undefined }, { player_name: "" }, { player_name: "   " }, { player_name: "x".repeat(19) }, { player_name: 7 }, { player_name: "a\u202Eb" }, { player_name: "Sh1thead" },
    { elapsed_ms: 29_999 }, { elapsed_ms: 86_400_001 }, { elapsed_ms: -5 }, { elapsed_ms: 60_000.5 }, { elapsed_ms: "272000" }, { elapsed_ms: null },
    { collectibles_found: 21 }, { collectibles_found: -1 }, { collectibles_total: 0, collectibles_found: 0 }, { collectibles_total: 61 },
    { world_seed: "" }, { world_seed: "<b>" }, { world_seed: "x".repeat(33) }, { game_version: "latest" },
  ];
  for (const change of wrong) { const r = await send(good(change)); assert.equal(r.status, 400, JSON.stringify(change)); assert.ok(r.body.error); }
  for (const body of ["", "{", "[]", "null", "7"]) assert.equal((await send(body)).status, 400, body);
  assert.equal((await send(good({ extra: "x".repeat(3000) }))).status, 413);
  assert.equal((await send("", { method: "GET" })).status, 405);
  assert.equal(db.scores.length, before);
});

test("extra fields never reach the table, and names are tidied", async () => {
  assert.equal((await send(good({ player_name: "  Gaby   G ", id: "x", created_at: "1999-01-01" }))).status, 201);
  const row = db.scores.at(-1);
  assert.equal(row.player_name, "Gaby G"); assert.equal(row.id, undefined); assert.ok(!row.created_at.startsWith("1999"));
});

test("one place can't flood the board, and its address isn't stored", async () => {
  const results = [];
  for (let i = 0; i < 8; i++) results.push((await send(good(), { ip: "203.0.113.9" })).status);
  assert.deepEqual(results, [201, 201, 201, 201, 201, 201, 429, 429]);
  assert.ok(!JSON.stringify(db.log).includes("203.0.113.9"));
  assert.equal((await send(good(), { ip: "203.0.113.10" })).status, 201);
});

test("browsers may ask first, and a database problem stays vague", async () => {
  const res = await handler(new Request("https://example.supabase.co/", { method: "OPTIONS" }));
  assert.equal(res.status, 200); assert.match(res.headers.get("Access-Control-Allow-Headers"), /apikey/);
  db.fail = "connection to 10.1.2.3 refused";
  const r = await send(good());
  db.fail = null;
  assert.equal(r.status, 500); assert.ok(!JSON.stringify(r.body).includes("10.1.2.3"));
});
