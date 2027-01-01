/* Checks that the parts of the project agree with each other. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { TEMPLATES } from "../src/data/templates.js";
import { SIGNS, POSTERS } from "../src/data/messages.js";
import { GAMES, ATLAS } from "../src/data/arcade_games.js";
import { PLACES } from "../src/data/arcade_places.js";
import { VERSION } from "../src/config.js";
import { upToDate, games } from "../tools/sync_arcade.mjs";

const root = fileURLToPath(new URL("..", import.meta.url));
const read = (f) => readFileSync(path.join(root, f), "utf8").replace(/\r/g, "");
const walk = (dir) => readdirSync(path.join(root, dir), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(`${dir}/${e.name}`) : [`${dir}/${e.name}`]));
const code = walk("src");

test("every room in the list has code that builds it", () => {
  const rooms = walk("src/rooms").map(read).join("\n");
  const names = [...rooms.matchAll(/export default \{([^;]*)\};/g)].map((m) => m[1]).join(",");
  for (const id of Object.keys(TEMPLATES)) assert.match(names, new RegExp(`(^|[\\s,{])${id}\\s*(,|:|$)`, "m"), `${id} has no code`);
  assert.equal(Object.values(TEMPLATES).filter((t) => t.cat === "funny").length, 36);
  assert.equal(Object.values(TEMPLATES).filter((t) => t.cat === "spooky").length, 25);
});

test("all the messages are there", () => {
  assert.ok(SIGNS.length >= 35, `${SIGNS.length} signs`);
  assert.ok(POSTERS.length >= 10);
  for (const text of ["I've been expecting you", "Hands off my stapler!", "All your base are belong to us.", "This room is sponsored by absolutely nobody."]) assert.ok([...SIGNS, read("src/rooms/ordinary.js")].some((s) => s.includes(text)), text);
});

test("the arcade shows the games of the real catalog", () => {
  assert.ok(upToDate(), "run node games/the_office_escape/tools/sync_arcade.mjs");
  assert.equal(GAMES.length, games.length);
  assert.ok(GAMES.some((g) => g.folder === "the_office_escape" && g.title === "The Office Escape"));
  assert.ok(existsSync(path.join(root, ATLAS.file)));
  assert.ok(PLACES.length >= GAMES.length - 1, "add machine places in src/data/arcade_places.js");
});

test("the page, the catalog and the guard agree", () => {
  const html = read("index.html"), title = html.match(/<title>([^<]*)<\/title>/)[1];
  const entry = readFileSync(path.join(root, "../../data/catalog.js"), "utf8").match(/folder: "the_office_escape",\s*title: "([^"]*)"/);
  assert.equal(entry?.[1], title);
  if (title.startsWith("Coming Soon")) assert.match(html, /<\/title>\s*<script src="\.\.\/\.\.\/assets\/js\/coming-soon-guard\.js">/);
});

test("the SQL file and its migration are the same", () => {
  assert.equal(read("leaderboard.sql"), read("supabase/migrations/001_create_office_escape_leaderboard.sql"));
});

test("browser and server check names the same way", () => {
  const list = (text) => text.match(/const ROOTS = (\[[^\]]*\])/)[1];
  const fine = (text) => text.match(/const FINE = (\/.*\/g)/)[1];
  const client = read("src/ui/leaderboard.js"), server = read("supabase/functions/submit-office-score/index.ts");
  assert.equal(list(client), list(server)); assert.equal(fine(client), fine(server));
  assert.match(VERSION, /^\d+\.\d+\.\d+$/);
});

test("no secret is in the project", () => {
  for (const f of [...code, "index.html", "README.md", "leaderboard.sql", ...walk("supabase")].filter((x) => existsSync(path.join(root, x)))) {
    const text = read(f);
    assert.doesNotMatch(text, /sb_secret_[A-Za-z0-9]/, f);
    assert.doesNotMatch(text, /eyJ[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}/, f);
  }
});

test("imports and assets exist with exactly this spelling", () => {
  const exact = (file) => { let at = root; for (const part of path.relative(root, file).split(path.sep)) { if (part === "..") { at = path.join(at, ".."); continue; } if (!readdirSync(at).includes(part)) return false; at = path.join(at, part); } return true; };
  for (const f of code.filter((x) => x.endsWith(".js"))) for (const m of read(f).matchAll(/from "(\.[^"]+)"|import\("(\.[^"]+)"\)/g)) assert.ok(exact(path.resolve(root, path.dirname(f), m[1] || m[2])), `${f}: ${m[1] || m[2]}`);
  const html = read("index.html");
  for (const m of html.matchAll(/(?:src|href)="(?!https?:|#|data:)([^"?]+)/g)) assert.ok(exact(path.resolve(root, m[1])), `index.html: ${m[1]}`);
});

test("what the game loads stays small", () => {
  // older packs are kept in blender/exports; everything in assets/models is published, so the game must load it
  const packs = ["MENU_PACKS", "GAME_PACKS"].flatMap((list) => JSON.parse(read("src/core/assets.js").match(new RegExp(`const ${list} = (\\[[^\\]]*\\])`))[1]));
  assert.deepEqual(packs.map((p) => `assets/models/${p}.glb`).sort(), walk("assets/models").sort());
  const size = [...packs.map((p) => `assets/models/${p}.glb`), ...walk("assets/textures"), ...walk("assets/ui")].reduce((s, f) => s + statSync(path.join(root, f)).size, 0);
  assert.ok(size < 15 * 1024 * 1024, `${(size / 1048576).toFixed(1)} MB`);
});
