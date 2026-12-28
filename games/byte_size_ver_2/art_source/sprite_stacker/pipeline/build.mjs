/*
 * Builds every sprite: models -> Sprite Stacker Studio projects (.sss) -> PNG sheets -> the game's WebP sheets.
 *   node build.mjs                 everything
 *   node build.mjs heroes bugs     only these projects
 *   node build.mjs heroes --look   also writes a picture of the models from four sides (pipeline/look/, not committed)
 * Sprite Stacker Studio must be open. Existing projects are opened and their models updated in place.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync, readdirSync, rmSync } from "node:fs";
import { execFileSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { connect } from "./sss_client.mjs";
import { steps, LIGHT } from "./vox.mjs";
import { PROJECTS, ZOOM } from "./projects.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url)), SRC = path.resolve(HERE, ".."), GAME = path.resolve(HERE, "../../.."), OUT = path.join(SRC, "exports");
const args = process.argv.slice(2), only = args.filter((a) => !a.startsWith("--")), look = args.includes("--look");
const DIRS = ["S", "SE", "E", "NE", "N", "NW", "W", "SW"];
const win = (p) => p.replaceAll("/", "\\");
const s = await connect();
let open = null; // closed again when something goes wrong, so that nothing half done stays in the app
process.once("uncaughtException", async (e) => { console.error(e); if (open) await s.call("close_project", { project_id: open, discard_changes: true }).catch(() => {}); process.exit(1); });
for (const P of PROJECTS) {
  if (only.length && !only.some((o) => (o.endsWith("*") ? P.id.startsWith(o.slice(0, -1)) : P.id === o))) continue;
  const t0 = Date.now(), file = path.join(SRC, P.folder, `${P.id}.sss`), models = P.models();
  mkdirSync(path.dirname(file), { recursive: true }); mkdirSync(path.join(OUT, P.folder), { recursive: true }); mkdirSync(path.join(GAME, "assets/sprites", P.folder), { recursive: true });
  const again = existsSync(file);
  if (again && (await s.call("list_projects")).projects?.some((q) => q.path === win(file))) await s.call("close_project", { project_id: P.id }); // fails when it has unsaved changes
  const pr = again ? await s.call("open_project", { path: win(file) }) : await s.call("create_project", { name: P.id });
  const project_id = pr.project_id ?? pr.id ?? P.id;
  open = project_id;
  const info = await s.call("get_project_info", { project_id });
  const old = (info.models || []).map((m) => m.name), sheets = (info.spritesheets || info.sheets || []).map((m) => m.name);
  for (const n of sheets) await s.call("delete_spritesheet", { project_id, sheet: n });
  await s.batch(P.light ? P.light(LIGHT) : LIGHT);
  if (P.outline) await s.call("set_render_settings", { outline: "outer", outline_color: "#0c0c22" });
  const clash = new Set(models.map((m) => m.name));
  // A project needs at least one model, so old ones get out of the way first and go when the new ones are there
  for (const n of old) if (clash.has(n) || !again) await s.call("rename_model", { project_id, model: n, name: `old ${n}` });
  for (const m of models) await s.batch(steps(m));
  for (const n of old) if (clash.has(n) || !again) await s.call("delete_model", { project_id, model: `old ${n}` });
  if (look) {
    mkdirSync(path.join(HERE, "look"), { recursive: true });
    for (const m of models) { const v = await s.call("render_model_preview", { model: m.name, views: ["front", "right", "isometric"], width: 260, height: 260 }); writeFileSync(path.join(HERE, "look", `${m.name}.png`), Buffer.from(v.images[0], "base64")); }
  }
  await s.call("create_spritesheet", { name: P.id });
  const names = {};
  for (const m of models) {
    const an = Object.entries(m.anims || {}), groups = new Map();
    // Animations that need the same directions are rendered together
    for (const [n, a] of an) { const k = JSON.stringify(a.dirs ?? m.dirs ?? 8); groups.set(k, [...(groups.get(k) || []), n]); }
    if (!an.length) groups.set(JSON.stringify(m.dirs ?? [45]), null);
    for (const [k, list] of groups) {
      const dirs = JSON.parse(k), base = { sheet: P.id, model: m.name, elevation: m.elevation ?? 30, zoom: (m.zoom ?? 1) * ZOOM, ...(list && { animations: list.map((n) => `${m.name}_${n}`) }) };
      for (const yaw of Array.isArray(dirs) ? dirs : dirs === 1 ? [0] : [null]) {
        const before = new Set(Object.keys(names));
        const r = await s.call("render_to_spritesheet", { ...base, ...(yaw === null ? { directions: dirs } : { yaw }) });
        const got = (await s.call("get_spritesheet_info", { sheet: P.id, sprites: true })).list.map((q) => q.name).filter((n) => !before.has(n));
        for (const n of got) names[n] = { model: m.name, yaw };
        if (args.includes("--debug")) console.log(m.name, k, yaw, got.length, got.slice(0, 3), JSON.stringify(r).slice(0, 200));
      }
    }
  }
  await s.call("set_packing_settings", { sheet: P.id, trim: true, padding: 1, spacing: 0, border: 1, share_equal: true, algorithm: "maxrects", multiple_pages: false, max_width: P.max || 2048, max_height: 4096, power_of_two: false, square: false, rotate: false });
  const e = await s.call("export_spritesheet", { sheet: P.id, folder: win(path.join(OUT, P.folder)), name: P.id, preset: "html5", texture: "png" });
  if (e.warnings?.length) console.log("  warnings:", JSON.stringify(e.warnings).slice(0, 500));
  again ? await s.call("save_project", { project_id }) : await s.call("save_project_as", { project_id, path: win(file) });
  await s.call("close_project", { project_id });
  compact(P, models, names);
  console.log(`${P.folder}/${P.id}: ${models.length} models, ${Object.keys(names).length} sprites, ${((Date.now() - t0) / 1000).toFixed(1)} s`);
}
s.close();
setTimeout(() => process.exit(0), 300);

/*
 * The game's own small JSON. frames: x, y, width, height on the sheet, then the offset from the foot point to the
 * picture's top left corner. anims: { name: { fps, loop, n, dirs: [[frame, ...] for each direction, S first, turning toward E] } }
 */
function compact(P, models, names) {
  const base = path.join(OUT, P.folder, P.id), j = JSON.parse(readFileSync(`${base}.json`, "utf8")), list = Array.isArray(j.frames) ? j.frames.map((f) => [f.filename, f]) : Object.entries(j.frames);
  const frames = [], index = new Map(), at = {}, out = { sheet: `${P.id}.webp`, frames, models: {} };
  for (const [n, f] of list) {
    const key = n.replace(/\.png$/, ""), px = f.pivot?.x ?? 0.5, py = f.pivot?.y ?? 1, row = [f.frame.x, f.frame.y, f.frame.w, f.frame.h, +(f.spriteSourceSize.x - px * f.sourceSize.w).toFixed(2), +(f.spriteSourceSize.y - py * f.sourceSize.h).toFixed(2)], id = row.join();
    if (!index.has(id)) { index.set(id, frames.length); frames.push(row); }
    at[key] = index.get(id);
  }
  writeFileSync(path.join(HERE, "last_names.json"), JSON.stringify({ names, at }));
  for (const m of models) {
    const mine = Object.keys(names).filter((n) => names[n].model === m.name), e = (out.models[m.name] = { anims: {}, ...(m.box && m.box[0] && { box: m.box }) });
    if (!m.anims) { e.anims.idle = { fps: 1, loop: true, n: 1, dirs: mine.map((n) => [at[n]]) }; continue; }
    for (const [a, an] of Object.entries(m.anims)) {
      const spec = an.dirs ?? m.dirs ?? 8;
      const of = (yaw, dir) => mine.filter((n) => names[n].yaw === yaw && new RegExp(`^${m.name}_${a}${dir ? `_${dir}` : ""}(_\\d+)?( \\d+)?$`).test(n) && (dir || !/_[SEWN]{1,2}_\d+/.test(n))).sort().map((n) => at[n]);
      const dirs = Array.isArray(spec) ? spec.map((y) => of(y, "")) : spec === 1 ? [of(0, "")] : DIRS.filter((_, k) => k % (8 / spec) === 0).map((d) => of(null, d));
      if (dirs.some((d) => d.length !== an.n)) throw new Error(`${m.name} ${a}: expected ${an.n} frames, got ${dirs.map((d) => d.length)}. Names: ${mine.slice(0, 5)}`);
      e.anims[a] = { fps: an.fps, loop: !!an.loop, n: an.n, dirs };
    }
  }
  rmSync(path.join(HERE, "last_names.json"));
  const to = path.join(GAME, "assets/sprites", P.folder, P.id);
  writeFileSync(`${to}.json`, JSON.stringify(out));
  execFileSync("python", ["-c", "import sys;from PIL import Image;im=Image.open(sys.argv[1]).convert('RGBA');im.save(sys.argv[2],lossless=True,quality=100,method=6);print('   ',im.size,round(__import__('os').path.getsize(sys.argv[2])/1024),'KB')", `${base}.png`, `${to}.webp`], { stdio: "inherit" });
}
