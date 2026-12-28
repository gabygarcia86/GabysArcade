/*
 * Draws every sprite into editable Pixel Craft Studio projects and exports the game's sheets:
 *   node build.mjs            everything
 *   node build.mjs heroes ui  only these groups, or single sheets such as boss_trojan_horse
 * A project that already exists is opened and updated: only the drawings that changed are redrawn, and
 * everything else in it stays. --fresh makes it again from nothing.
 * Pixel Craft Studio may only write to its own folders, so a working copy is made there, copied back
 * into the repository and deleted. Files that already exist in the repository are only replaced when
 * --replace is given.
 */
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync, rmSync, rmdirSync, statSync } from "node:fs";
import path from "node:path";
import { homedir } from "node:os";
import { fileURLToPath } from "node:url";
import { connect } from "./pcs_client.mjs";
import { frames, hex } from "./px.mjs";
import { HEROES } from "./hero.mjs";
import { ENEMIES } from "./enemies.mjs";
import { BOSSES } from "./bosses.mjs";
import { OBJECTS, ITEMS, EFFECTS, UI, LOGO } from "./objects.mjs";
import { BACKGROUNDS, DECOR, MAPS } from "./scenery.mjs";
import { WORLDS, tileset } from "./tiles.mjs";
import { EVOLVERS, EVO_FX } from "./evolution.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const GAME = path.resolve(HERE, "../../..");
const WORK = process.env.PCS_FOLDER || path.join(homedir(), "OneDrive/Documents/Pixel Craft Studio", "byte_size_build");
const args = process.argv.slice(2);
const replace = args.includes("--replace"), fresh = args.includes("--fresh");
const only = args.filter((a) => !a.startsWith("--"));

// project file, sheet name, where the game loads it from, sprites
const enemy = (...ids) => ENEMIES.filter((e) => ids.includes(e.id));
const GROUPS = [
  ...HEROES.map((h) => ({ id: "heroes", project: `characters/${h.name}`, out: `assets/sprites/characters/${h.name}`, sprites: [h] })),
  { id: "enemies", project: "enemies/enemy_bugs", out: "assets/sprites/enemies/enemy_bugs", sprites: enemy("crawler", "flybug", "armorbug", "hopper", "bombug", "glitchbug", "sparkbug", "giantbug", "swarmlet") },
  { id: "enemies", project: "enemies/enemy_viruses", out: "assets/sprites/enemies/enemy_viruses", sprites: enemy("virus", "speedvirus", "lockvirus", "splitvirus", "wingvirus", "datavirus", "shieldvirus", "heavyvirus") },
  { id: "enemies", project: "enemies/enemy_mail_glitches", out: "assets/sprites/enemies/enemy_mail_glitches", sprites: enemy("envelope", "spambot", "notifier", "mailbomb", "attachment", "deadpixel", "lagghost", "nullpointer", "screentear") },
  { id: "enemies", project: "enemies/enemy_software", out: "assets/sprites/enemies/enemy_software", sprites: enemy("popup", "corruptfile", "drone", "brokenusb", "rogueapp", "firebot", "errormsg", "zombieprocess") },
  ...BOSSES.map((b) => ({ id: "bosses", project: `bosses/${b.name}`, out: `assets/sprites/bosses/${b.name}`, sprites: [b] })),
  { id: "objects", project: "props/props_level_objects", out: "assets/sprites/props/props_level_objects", sprites: [...OBJECTS, ...DECOR] },
  { id: "items", project: "items/items_pickups", out: "assets/sprites/items/items_pickups", sprites: ITEMS },
  { id: "effects", project: "effects/effects_shots", out: "assets/sprites/effects/effects_shots", sprites: EFFECTS },
  { id: "evolution", project: "characters/character_evolution", out: "assets/sprites/characters/character_evolution", sprites: EVOLVERS },
  { id: "evolution", project: "effects/effects_evolution", out: "assets/sprites/effects/effects_evolution", sprites: EVO_FX },
  { id: "ui", project: "ui/ui_icons", out: "assets/ui/ui_icons", sprites: [...UI, ...LOGO] },
  ...BACKGROUNDS.map((b) => ({ id: "backgrounds", project: `backgrounds/${b.name}`, out: `assets/sprites/backgrounds/${b.name}`, sprites: [b], plain: true })),
  ...MAPS.map((m) => ({ id: "maps", project: `maps/${m.name}`, out: `assets/sprites/backgrounds/${m.name}`, sprites: [m], plain: true })),
  ...WORLDS.map((w) => ({ id: "tiles", world: w, project: `tilesets/tileset_${w.name}`, out: `assets/sprites/tilesets/tileset_${w.name}`, plain: true, sprites: [{ name: `tileset_${w.name}`, w: 256, h: 80, pivot: [0, 0], anims: { idle: { n: 1, fps: 1 } }, draw: () => [["tiles", tileset(w)]] }] })),
];

const CHARS = [..."abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!#$%&()*+,-/:;<=>?@[]^_{|}~"];
// One cel as rows of characters, cropped to its content
function toRows(img) {
  let x0 = img.w, y0 = img.h, x1 = -1, y1 = -1;
  img.each((x, y, v) => { if (v) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } });
  if (x1 < 0) return null;
  const key = new Map(), rows = [];
  for (let y = y0; y <= y1; y++) {
    let row = "";
    for (let x = x0; x <= x1; x++) {
      const v = img.get(x, y);
      if (!v) { row += "."; continue; }
      if (!key.has(v)) { if (key.size >= CHARS.length) throw new Error("too many colours"); key.set(v, CHARS[key.size]); }
      row += key.get(v);
    }
    rows.push(row);
  }
  return { x: x0, y: y0, rows, legend: Object.fromEntries([...key].map(([v, c]) => [c, hex(v)])) };
}

// The same text for the same picture, whether it was drawn here or read back from the app
function picture(r) {
  if (!r?.rows) return "";
  const long = (c) => (c.length === 7 ? `${c}ff` : c).toLowerCase(), dots = [];
  r.rows.forEach((row, y) => [...row].forEach((c, x) => { const v = r.legend[c]; if (v && v !== "transparent" && !long(v).endsWith("00", 9)) dots.push(`${r.x + x},${r.y + y}${long(v)}`); }));
  return dots.join(" ");
}
// Is a canvas built the same way as the sprite: size, layers, frames and animations?
function sameShape(cv, s, names, count) {
  return cv.width === s.w && cv.height === s.h && cv.frames.length === count && names.every((n) => cv.layers.some((l) => l.name === n)) &&
    JSON.stringify(cv.animations.map((a) => [a.name, a.start_frame, a.end_frame, a.fps, a.loop])) === JSON.stringify(animRanges(s));
}
function animRanges(s) {
  let at = 0;
  return Object.entries(s.anims).map(([name, a]) => { const r = [name, at, at + a.n - 1, a.fps, !!a.loop]; at += a.n; return r; });
}

const temp = []; // working files, deleted at the end
function copy(from, to) {
  if (existsSync(to) && !replace) { console.log(`  kept existing ${path.relative(GAME, to)} (use --replace)`); return; }
  mkdirSync(path.dirname(to), { recursive: true });
  copyFileSync(from, to);
}

const pcs = await connect();
for (const p of (await pcs.call("pcs_list_projects")).projects) if (p.path?.startsWith(WORK)) await pcs.call("pcs_close_project", { project_id: p.project_id ?? p.id }).catch(() => { console.error(`${p.path} is open with unsaved changes. Save or close it in Pixel Craft Studio first.`); process.exit(1); });
// Redraws only the cels that differ. Returns how many
async function update(on, s, all, names) {
  const wanted = [];
  all.forEach((f, i) => names.forEach((n) => { const l = f.layers.find(([m]) => m === n); wanted.push({ n, i, r: l ? toRows(l[1]) : null }); }));
  const draw = [];
  let changed = 0;
  for (const { n, i, r } of wanted) {
    const at = { ...on, layer_id: n, frame: i }, now = await pcs.call("pcs_get_pixels", { ...at, x: 0, y: 0, width: s.w, height: s.h });
    if (picture({ x: 0, y: 0, ...now }) === picture(r)) continue;
    changed++;
    draw.push({ tool: "pcs_clear_layer", params: at });
    if (r) draw.push({ tool: "pcs_draw_pixels", params: { ...at, ...r } });
  }
  await batch(draw, `${s.name}: redrawn`);
  return changed;
}
async function batch(steps, label) {
  for (let i = 0; i < steps.length; i += 120) await pcs.call("pcs_batch", { steps: steps.slice(i, i + 120), label, results: "none" });
}

for (const g of GROUPS) {
  if (only.length && !only.includes(g.id) && !only.includes(path.basename(g.project))) continue;
  const started = Date.now(), file = path.join(WORK, `${g.project}.pcs`), folder = path.join(WORK, "exports", path.dirname(g.project)), base = path.basename(g.project);
  mkdirSync(path.dirname(file), { recursive: true });
  mkdirSync(folder, { recursive: true });
  const source = path.join(GAME, "art_source/pixel_craft", `${g.project}.pcs`), reuse = !fresh && existsSync(source);
  temp.push(file, ...[".webp", ".json", ".min.json"].map((x) => path.join(folder, base + x)));
  if (reuse) copyFileSync(source, file);
  const made = reuse ? await pcs.call("pcs_open_project", { path: file }) : await pcs.call("pcs_create_project", { name: base, canvas: false, width: 16, height: 16, path: file, overwrite: true });
  const project_id = made.project_id ?? made.id ?? made.project?.id;
  const has = reuse ? (await pcs.call("pcs_get_project_info", { project_id })).contents : { canvases: [], sprite_sheets: [], tilesets: [] };
  let redrawn = 0, rebuilt = 0;
  for (const s of g.sprites) {
    const all = frames(s), names = [];
    for (const f of all) for (const [n] of f.layers) if (!names.includes(n)) names.push(n);
    const old = has.canvases.find((c) => c.name === s.name);
    if (old) {
      const on = { project_id, canvas_id: old.canvas_id };
      if (sameShape(await pcs.call("pcs_get_canvas_info", on), g.plain ? { ...s, anims: {} } : s, names, all.length)) { redrawn += await update(on, s, all, names); continue; }
      await pcs.call("pcs_delete_canvas", on); // other frames or layers than before: only this canvas is made again
    }
    rebuilt++;
    const cv = await pcs.call("pcs_create_canvas", { project_id, name: s.name, width: s.w, height: s.h, pivot: [s.pivot[0] / s.w, s.pivot[1] / s.h] });
    const canvas_id = cv.canvas_id ?? cv.id ?? cv.canvas?.id, on = { project_id, canvas_id };
    const info = await pcs.call("pcs_get_layers", on);
    const first = (info.layers ?? info)[0];
    const steps = [];
    steps.push(first ? { tool: "pcs_rename_layer", params: { ...on, layer_id: first.id ?? first.layer_id, name: names[0] } } : { tool: "pcs_create_layer", params: { ...on, name: names[0] } });
    for (const n of names.slice(1)) steps.push({ tool: "pcs_create_layer", params: { ...on, name: n } });
    if (all.length > 1) steps.push({ tool: "pcs_create_frame", params: { ...on, count: all.length - 1, content: "blank" } });
    await batch(steps, `${s.name}: layers and frames`);
    const draw = [];
    all.forEach((f, i) => f.layers.forEach(([n, img]) => {
      const r = toRows(img);
      if (r) draw.push({ tool: "pcs_draw_pixels", params: { ...on, layer_id: n, frame: i, ...r } });
    }));
    await batch(draw, `${s.name}: drawing`);
    if (!g.plain) {
      let at = 0;
      const an = [];
      for (const [name, a] of Object.entries(s.anims)) {
        an.push({ tool: "pcs_create_animation", params: { ...on, name, start: at, end: at + a.n - 1, fps: a.fps, loop: !!a.loop } });
        at += a.n;
      }
      await batch(an, `${s.name}: animations`);
    }
  }
  if (g.plain) {
    await pcs.call("pcs_export_webp", { project_id, folder, name: base, overwrite: true, webp_lossless: true, effort: 6 });
    if (g.world && !has.tilesets.length) await pcs.call("pcs_create_tileset", { project_id, name: base, tile_width: 16, tile_height: 16, canvas_id: g.sprites[0].name, unique: false, skip_empty: false });
    copy(path.join(folder, `${base}.webp`), path.join(GAME, `${g.out}.webp`));
  } else {
    for (const sheet of has.sprite_sheets) await pcs.call("pcs_edit_sheet", { project_id, sheet_id: sheet.id, action: "delete" }); // it lists its canvases, so it's made again
    await pcs.call("pcs_create_sprite_sheet", { project_id, name: base, all_canvases: true, exporter: "json_hash", format: "webp", webp_lossless: true, effort: 6, trim: true, padding: 1, border: 1, merge_duplicates: true, multipack: false, max_width: 4096, max_height: 4096, algorithm: "auto" });
    const res = await pcs.call("pcs_export_sprite_sheet", { project_id, folder, name: base, overwrite: true, exporter: "json_hash", format: "webp", webp_lossless: true });
    if (res.warnings?.length) console.log("  warnings:", JSON.stringify(res.warnings).slice(0, 400));
    if (args.includes("--debug")) console.log(JSON.stringify(res).slice(0, 1500));
    // The exporter's JSON is shortened to what the game reads: sheet rectangle, offset, pivot, timing
    const meta = JSON.parse(readFileSync(path.join(folder, `${base}.json`), "utf8"));
    writeFileSync(path.join(folder, `${base}.min.json`), JSON.stringify(compact(meta, g)));
    copy(path.join(folder, `${base}.webp`), path.join(GAME, `${g.out}.webp`));
    copy(path.join(folder, `${base}.min.json`), path.join(GAME, `${g.out}.json`));
  }
  await pcs.call("pcs_save_project", { project_id });
  copy(file, source);
  await pcs.call("pcs_close_project", { project_id }).catch(() => {});
  console.log(`${g.project}: ${reuse ? `updated, ${redrawn} drawings changed${rebuilt ? `, ${rebuilt} canvases made again` : ""}` : `new, ${g.sprites.length} canvases`}, ${(statSync(path.join(folder, `${base}.webp`)).size / 1024).toFixed(1)} KB, ${((Date.now() - started) / 1000).toFixed(1)} s`);
}
pcs.close();
// Deletes the working copies, and the working folders when nothing else is in them
for (const f of temp) rmSync(f, { force: true });
for (const d of [...new Set(temp.flatMap((f) => [path.dirname(f), path.dirname(path.dirname(f))]))].concat(path.join(WORK, "exports"), WORK).sort((a, b) => b.length - a.length)) if (d.startsWith(WORK)) try { rmdirSync(d); } catch {}

function compact(meta, g) {
  const list = Array.isArray(meta.frames) ? meta.frames.map((f) => [f.filename, f]) : Object.entries(meta.frames);
  const out = { sheet: `${path.basename(g.out)}.webp`, sprites: {} };
  for (const s of g.sprites) {
    const mine = g.sprites.length === 1 ? list : list.filter(([n]) => n.startsWith(s.name) && /^[^a-z0-9]|^$/i.test(n.slice(s.name.length)) && !g.sprites.some((o) => o !== s && o.name.length > s.name.length && n.startsWith(o.name)));
    const total = Object.values(s.anims).reduce((a, b) => a + b.n, 0);
    if (mine.length !== total) throw new Error(`${s.name}: ${mine.length} frames exported, ${total} drawn. First names: ${list.slice(0, 4).map((x) => x[0])}`);
    const e = { size: [s.w, s.h], pivot: s.pivot, frames: mine.map(([, f]) => [f.frame.x, f.frame.y, f.frame.w, f.frame.h, f.spriteSourceSize.x, f.spriteSourceSize.y]), anims: {} };
    let at = 0;
    for (const [name, a] of Object.entries(s.anims)) { e.anims[name] = { from: at, n: a.n, fps: a.fps, loop: !!a.loop }; at += a.n; }
    out.sprites[s.name] = e;
  }
  return out;
}
