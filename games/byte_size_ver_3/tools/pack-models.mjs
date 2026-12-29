/*
 * Compresses the full-size models in blender/exports/ into assets/models/, which the game loads:
 *   npm install --no-save gltfpack      (once, in any folder; then point GLTFPACK at its cli.js)
 *   node tools/pack-models.mjs          all models, or name parts: node tools/pack-models.mjs enemies boss_hiv
 * It keeps names, both UV sets and vertex colors, because the game's material reads them.
 */
import { execFile } from "node:child_process";
import { mkdirSync, readdirSync, statSync, existsSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
const GAME = fileURLToPath(new URL("..", import.meta.url)), SRC = join(GAME, "blender/exports"), OUT = join(GAME, "assets/models");
const CLI = process.env.GLTFPACK || join(GAME, "node_modules/gltfpack/cli.js"), want = process.argv.slice(2);
if (!existsSync(CLI)) { console.error("gltfpack isn't installed. See the top of this file."); process.exit(1); }
const files = readdirSync(SRC, { recursive: true }).map(String).filter((f) => f.endsWith(".glb") && (!want.length || want.some((w) => f.replaceAll("\\", "/").includes(w))));
let before = 0, after = 0;
const one = (f) => new Promise((ok, no) => {
  const from = join(SRC, f), to = join(OUT, f);
  mkdirSync(dirname(to), { recursive: true });
  execFile(process.execPath, [CLI, "-i", from, "-o", to, "-cc", "-kn", "-km", "-kv", "-vtf", "-vp", "14", "-vn", "10", "-vc", "8", "-af", "15", "-ac"], (e, _out, err) => {
    if (e) return no(new Error(`${f}: ${err || e.message}`));
    before += statSync(from).size; after += statSync(to).size; ok();
  });
});
const queue = [...files];
await Promise.all(Array.from({ length: 8 }, async () => { while (queue.length) await one(queue.pop()); }));
console.log(`${files.length} models: ${(before / 1e6).toFixed(1)} MB -> ${(after / 1e6).toFixed(1)} MB`);
