/*
 * Films made with the game's own models: a stage built with the level kit, actors, a camera and a
 * script. A script is a generator: `yield 1.5` waits, `yield* f.say(...)` waits for a line to be read.
 * The player taps for the next line and can always skip the rest.
 */
import { build } from "./kit.js";
import { FORMS, WORLDS } from "./config.js";
import { WEAPONS } from "./data.js";
import { models, sheet, useTiles, spriteURL, lengthOf } from "./assets.js";
import { Stage } from "./stage.js";
import { testLoad, settings, save, formOf } from "./save.js";
import { cam, put, drawStage, lightsFor, bolt, drawFx as drawParts } from "./draw.js";
import { screenX, screenY } from "./gl.js";
import { meshAll, occupancy } from "./world.js";
import { burst, pop, shake, fx, clearFx } from "./fx.js";
import { faceOf } from "./player.js";
import { sfx, playMusic, stopMusic } from "./audio.js";
import { icon } from "./icons.js";
const EASE = { io: (t) => t * t * (3 - 2 * t), out: (t) => 1 - (1 - t) ** 3, in: (t) => t * t, line: (t) => t }, rnd = (a, b) => a + Math.random() * (b - a), esc = (s) => String(s).replace(/[&<>]/g, (c) => `&#${c.charCodeAt(0)};`);
const CONFETTI = [[1, 0.35, 0.8], [0.35, 0.95, 1], [1, 0.9, 0.3], [0.5, 1, 0.4]], env = (w, more) => ({ ...WORLDS[w - 1].env, ...more });
let R = null; export const useFilmRenderer = (r) => { R = r; };

// ---------------------------------------------------------------- The sets
const SETS = {
  home: { tiles: ["motherboard"], props: ["props_mb", "props_hd"], env: env(4, { sun: [0.42, 0.48, 0.85], ambient: [0.12, 0.13, 0.3], sky: [0.22, 0.27, 0.5], back: [[0.05, 0.07, 0.2], [0.01, 0.01, 0.06], [0.3, 0.6, 1]] }), make(k) {
    k.size(24, 24, 10).use("mb_pcb", "mb_slot", "mb_bios").island(4, 4, 16, 16, 3, "mb_pcb", 2.5).wall(5, 3, 14, 1, 3, 3).wall(4, 5, 1, 9, 3, 2).block(8, 6, 3, 2, 3, 3.5, "mb_bios");
    k.prop("cmos_battery", 6, 6).prop("lantern", 12, 6).dress("capacitor", [[15, 5], [16, 5], [17, 6]]).prop("crt", 6, 11).prop("jumper", 17, 12).prop("folder_stack", 14, 16); k.light(12, 6, 4.4, [1.2, 0.8, 0.4], 5).light(6, 11, 4, [0.3, 0.8, 1.2], 4);
  } },
  dream: { tiles: ["ram"], props: ["props_ram"], env: env(2, { sun: [1, 0.9, 1], back: [[0.5, 0.25, 0.6], [0.2, 0.12, 0.4], [1, 0.8, 1]], fog: [0.3, 0.15, 0.4] }), make(k) {
    k.size(26, 26, 14).use("ram_street", "ram_chip", "ram_tower").disc(13, 13, 9, 3, "ram_street", 2.5).disc(13, 13, 3, 3.5, "ram_cache", 1); for (const [x, y, h] of [[5, 7, 3], [7, 4, 5], [11, 3, 4], [16, 3, 6], [3, 11, 4]]) k.block(x, y, 2, 2, 3, 3 + h, "ram_tower"); k.light(13, 13, 6, [1.2, 0.7, 1.2], 7);
  } },
  valley: { tiles: ["gpu", "cpu", "motherboard", "drive"], props: ["props_gpu", "props_cpu", "props_mb", "props_hd"], env: env(4, { back: [[0.03, 0.12, 0.2], [0.01, 0.02, 0.07], [0.4, 0.9, 1]] }), make(k) {
    k.size(56, 30, 13).use("mb_pcb", "mb_slot", "mb_bios").island(2, 8, 12, 14, 3, "gpu_board", 2.5).island(15, 6, 12, 15, 3.5, "mb_pcb", 3).island(28, 8, 12, 14, 3, "cpu_lid", 2.5).island(41, 7, 13, 15, 4, "hd_platter", 3);
    k.floor(13, 14, 3, 2, 3, "mb_slot", 1).floor(26, 14, 3, 2, 3, "mb_slot", 1).floor(39, 14, 3, 2, 3.5, "mb_slot", 1); k.dress("pixel_tree", [[4, 10], [11, 10], [5, 19]]).prop("case_fan", 8, 9).prop("vram_chip", 10, 18).dress("capacitor", [[17, 8], [18, 8], [17, 18]]).prop("heatsink", 22, 9).prop("crt", 23, 18).prop("clock_tower", 34, 10).dress("gear", [[30, 11], [37, 19]]).prop("smokestack", 37, 10).dress("tombstone", [[44, 10], [51, 18]]).prop("server_rack", 47, 9).prop("dead_tree", 51, 9).prop("lantern", 44, 18);
    [[8, 14, [0.4, 1.4, 0.9]], [21, 13, [0.5, 1.3, 0.4]], [34, 14, [1.4, 0.8, 0.3]], [47, 13, [1.1, 0.5, 1.4]]].forEach(([x, y, c]) => k.light(x, y, 6, c, 7));
  } },
  stage: (w) => { const W = WORLDS[w - 1], M = { 1: ["gpu_board", "gpu_core", "gpu_fins", "pixel_tree", "vram_chip"], 2: ["ram_street", "ram_cache", "ram_tower", "street_lamp", "mailbox"], 3: ["cpu_lid", "cpu_copper", "cpu_factory", "transistor", "gear"], 4: ["mb_pcb", "mb_bios", "mb_slot", "capacitor", "coil"], 5: ["hd_platter", "hd_backup", "hd_case", "lantern", "server_rack"] }[w];
    return { tiles: [W.tiles], props: [W.props], env: W.env, make(k) { k.size(26, 26, 12).use(M[0], M[1], M[2]).disc(13, 13, 9.5, 3, M[0], 2.5).disc(13, 13, 4, 3.5, M[1], 1).disc(13, 13, 2, 4, M[2], 0.5); k.wall(8, 3, 9, 1, 3, 2.5).wall(3, 8, 1, 9, 3, 2).dress(M[3], [[7, 6], [6, 7], [18, 7]]).dress(M[4], [[10, 5], [5, 11]]); k.light(13, 13, 6.5, W.glow.map((v) => v * 1.3), 7).light(6, 13, 5, [0.6, 0.6, 1], 5); } }; },
  title: { tiles: ["motherboard", "gpu"], props: ["props_mb", "props_gpu", "props_ram", "props_cpu"], env: env(4, { back: [[0.04, 0.14, 0.24], [0.02, 0.03, 0.1], [0.3, 1, 0.9]], sun: [1.1, 1.02, 0.86] }), make(k) {
    k.size(40, 40, 12).use("mb_pcb", "mb_slot", "mb_bios").floor(0, 0, 40, 40, 3, "mb_pcb", 3).block(14, 14, 8, 8, 3, 3.5, "mb_bios").block(4, 12, 2, 16, 3, 4.5, "mb_slot").block(7, 12, 2, 16, 3, 4.5, "mb_slot").block(16, 5, 14, 2, 3, 4, "mb_slot").block(27, 14, 5, 4, 3, 3.5, "gpu_core").block(26, 25, 9, 6, 3, 4, "gpu_board");
    k.cut(10, 30, 9, 6, 0, 3).liquid(9, 29, 11, 8, 2.2, 1, [1.2, 0]).floor(13, 30, 2, 6, 3, "mb_cable", 1);
    k.dress("capacitor", [[11, 11], [12, 11], [13, 11], [24, 11], [25, 11], [24, 23], [23, 24]]).dress("coil", [[11, 16], [11, 19], [24, 17], [24, 20]]).prop("heatsink", 17, 10).prop("case_fan", 28, 26, { z: 4 }).prop("case_fan", 32, 28, { z: 4 }).prop("vram_chip", 28, 29, { z: 4 }).prop("cmos_battery", 21, 27).dress("transistor", [[31, 21], [33, 21]]).prop("ram_stick", 5, 9).prop("clock_tower", 32, 10).dress("jumper", [[20, 24], [13, 25]]).prop("crt", 33, 34).prop("usb_plug", 23, 34);
    for (const [x, y, c] of [[18, 18, [0.4, 1.2, 1.4]], [29, 28, [0.4, 1.3, 0.8]], [6, 20, [1.1, 0.5, 1.3]], [14, 33, [0.3, 0.7, 1.4]], [26, 12, [1.3, 0.9, 0.4]]]) k.light(x, y, 6, c, 7);
  } },
};
const made = new Map();
async function prepare(name) {
  const key = String(name), def = typeof name === "number" ? SETS.stage(name) : SETS[name]; await Promise.all([...def.props.map((p) => sheet(`environment/${p}`)), sheet("objects/objects"), sheet("effects/effects"), sheet("items/items"), sheet("characters/npcs")]);
  if (!made.has(key)) { const lv = build({ id: `set_${key}`, world: 1, seed: 11, plain: false }, def.make, models); lv.glow = [0.4, 0.9, 1]; lv.env = def.env; lv.sets = ["shared", ...def.tiles]; made.set(key, lv); } return made.get(key);
}
export const clearSets = () => made.clear();

// ---------------------------------------------------------------- The film
export class Film {
  constructor(script, args = {}) { this.script = script; this.args = args; this.actors = {}; this.tweens = []; this.hooks = []; this.t = 0; this.wait = 0; this.done = false; this.fade = 1; this.white = 0; this.glitch = 0; this.cam = { x: 12, y: 12, z: 3, zoom: 1 }; this.busy = false; this.line = null; this.box = document.getElementById("film"); }
  async start() { clearFx(); this.need = new Set(["characters/npcs", "effects/effects", `characters/character_${FORMS[formOf()].id}`]); this.run = this.script(this, this.args); const first = this.run.next(); await this.take(first); }
  async take(r) { if (r.done) { this.done = true; return; } const v = r.value; if (typeof v === "number") this.wait = v; else if (v?.set !== undefined) { this.busy = true; try { await Promise.all((v.sheets || []).map(sheet)); const lv = await prepare(v.set); await useTiles(lv.sets, lv.palette); R.setTerrain((lv.meshes ??= meshAll(lv)), (lv.occ ??= occupancy(lv)), lv.w, lv.d, lv.h); this.lv = lv; this.s = new Stage(lv, testLoad(0)); this.s.p.away = true; this.actors = {}; this.hooks = []; fx.parts.length = fx.sprites.length = 0; } finally { this.busy = false; } } else if (v?.until) this.until = v.until; }
  // ---------- For the scripts
  *set(name, sheets) { yield { set: name, sheets }; }
  put(id, model, x, y, o = {}) { const z = o.z ?? this.s.world.floor(x, y, 20, 0.1); return (this.actors[id] = { m: model, anim: "idle", t: 0, x, y, z, dir: 0, scale: 1, alpha: 1, lift: 0, ...o }); }
  act(id, anim, o) { const a = this.actors[id]; a.anim = anim; a.t = 0; if (o) Object.assign(a, o); return a; }
  tween(o, to, dur, ease = "io") { const from = {}; for (const k in to) from[k] = o[k] ?? 0; this.tweens = this.tweens.filter((q) => q.o !== o || !Object.keys(to).some((k) => k in q.to)); this.tweens.push({ o, from, to, dur, t: 0, ease }); return dur; }
  look(x, y, z, zoom = 1, dur = 0) { const to = { x, y, z, zoom }; if (!dur) { Object.assign(this.cam, to); this.tweens = this.tweens.filter((q) => q.o !== this.cam); return 0; } return this.tween(this.cam, to, dur); }
  walk(id, x, y, speed = 3.4, anim = "walk", then = "idle") { const a = this.actors[id], d = Math.hypot(x - a.x, y - a.y), dur = d / speed; a.dir = faceOf(x - a.x, y - a.y); a.anim = anim; a.then = then; this.tween(a, { x, y }, dur, "line"); this.tweens.at(-1).end = () => { a.anim = then; a.t = 0; }; this.tweens.at(-1).step = () => { if (!a.fly) a.z = this.s.world.floor(a.x, a.y, a.z + 0.8, 0.1); }; return dur; }
  hop(id, high = 0.6, dur = 0.4) { const a = this.actors[id]; this.tweens.push({ o: a, from: {}, to: {}, dur, t: 0, ease: "line", step: (k) => { a.lift = Math.sin(k * Math.PI) * high; } }); return dur; }
  hook(f) { this.hooks.push(f); return f; }
  unhook(f) { this.hooks = this.hooks.filter((h) => h !== f); }
  *fadeIn(d = 0.6) { yield this.tween(this, { fade: 0 }, d); }
  *fadeOut(d = 0.5) { yield this.tween(this, { fade: 1 }, d); }
  // who: name on the window; face: a sprite or an icon
  *say(who, words, { face = null, voice = "type", hold = 1.6, by = null, anim = "talk" } = {}) {
    const a = by && this.actors[by], back = a?.anim; if (a && models[a.m]?.anims[anim]) { a.anim = anim; a.t = 0; }
    const url = face && (face.includes("/") ? spriteURL(...face.split("/")) : ""), l = (this.line = { words, n: 0, t: 0, voice, hold: hold + words.length * 0.028, done: false });
    this.box.querySelector(".say").hidden = false; this.box.querySelector(".who").textContent = who; this.box.querySelector(".face").innerHTML = url ? `<img src="${url}" alt="">` : icon(face || "pip", 2); this.box.querySelector("p").textContent = "";
    yield { until: () => l.done }; if (this.line === l) this.line = null; if (a && a.anim === anim) { a.anim = back; a.t = 0; }
  }
  quiet() { this.line = null; this.box.querySelector(".say").hidden = true; }
  title(big, small = "", cls = "") { const b = this.box.querySelector(".big"); b.hidden = !big; b.className = `big ${cls}`; b.innerHTML = big ? `<div class="b">${[...big].map((c, i) => `<span style="animation-delay:${i * 0.07}s">${c === " " ? "&nbsp;" : esc(c)}</span>`).join("")}</div><div class="s">${esc(small)}</div>` : ""; }
  tap() { const l = this.line; if (!l) return; if (l.n < l.words.length) l.t = 1e3; else l.done = true; }
  close() { this.quiet(); this.title(""); this.box.querySelector(".roll").hidden = true; this.box.classList.remove("bars"); }
  // ---------- Every step
  step(dt) {
    if (this.busy || this.done) return; this.t += dt; if (this.s) this.s.t += dt;
    for (const id in this.actors) this.actors[id].t += dt;
    let n = 0; const list = [...this.tweens]; this.tweens = []; for (const q of list) { q.t += dt; const k = EASE[q.ease](Math.min(1, q.t / q.dur)); for (const p in q.to) q.o[p] = q.from[p] + (q.to[p] - q.from[p]) * k; q.step?.(Math.min(1, q.t / q.dur)); if (q.t < q.dur) list[n++] = q; else q.end?.(); } list.length = n; this.tweens = [...list, ...this.tweens];
    this.glitch = Math.max(0, this.glitch - dt * 1.4); this.white = Math.max(0, this.white - dt * 1.3);
    const l = this.line; if (l) { l.t += dt; const c = Math.min(l.words.length, Math.floor(l.t * 42)); if (c !== l.n) { l.n = c; this.box.querySelector(".say p").innerHTML = `${esc(l.words.slice(0, c))}<span class="rest">${esc(l.words.slice(c))}</span>`; if (c % 2 === 0) sfx(l.voice); } if (c >= l.words.length && (l.h = (l.h || 0) + dt) > l.hold) l.done = true; }
    if (this.until) { if (!this.until()) return; this.until = null; } else if ((this.wait -= dt) > 0) return;
    this.take(this.run.next());
  }
  draw(view) {
    if (!this.lv || this.busy) return this.black(view); const c = this.cam, s = this.s, q = settings.shake ? fx.shake : 0; s.p.x = c.x; s.p.y = c.y; s.p.z = c.z;
    cam.zoom = c.zoom * (view.portrait ? 0.86 : 1); cam.x = screenX(c.x, c.y) + rnd(-q, q) + (this.off?.x || 0) / cam.zoom; cam.y = screenY(c.x, c.y, c.z + 0.5) + rnd(-q, q) + (this.off?.y || 0) / cam.zoom + ((view.portrait ? 18 : 22) + Math.max(0, c.zoom - 1) * 28) / cam.zoom; cam.f = (c.x + c.y) * 0.612 + c.z * 0.5; cam.cut = null; if (cam.zoom === 1) { cam.x = Math.round(cam.x); cam.y = Math.round(cam.y); }
    const L = lightsFor(s); if (this.dim) for (const l of L) l.c = l.c.map((v) => v * (1 - this.dim)); for (const h of this.hooks) h.light?.(L);
    const e = this.lv.env, k = 1 - (this.dim || 0) * 0.65; R.begin(cam, { ...e, sun: e.sun.map((v) => v * k), sky: e.sky.map((v) => v * k), lights: L, fogZ: 1.9 }, this.t); drawStage(s, { ...view, W: view.W / cam.zoom, H: view.H / cam.zoom });
    for (const id in this.actors) { const a = this.actors[id]; if (a.hidden || a.alpha <= 0.01) continue; const M = models[a.m], one = M?.anims[a.anim]?.dirs.length === 1; if (!a.fly && a.shadow !== false) R.decal(10, a.x, a.y, this.s.world.floor(a.x, a.y, a.z + 0.3, 0.05) + 0.012, 0.36 * a.scale, 0.36 * a.scale, 0, 0, 0.02, 0.45 * a.alpha); put(a.m, a.anim, a.t, a.x, a.y, a.z + a.lift + (a.fly ? Math.sin(this.t * 2.4) * 0.07 : 0), { scale: a.scale, sx: a.sx, sy: a.sy, alpha: a.alpha < 1 ? a.alpha : undefined, key: a.key || WEAPONS[0].color, tint: a.tint, flash: a.flash, bias: 0.5, box: a.box, glow: a.glow }, one ? 0 : a.dir); }
    for (const h of this.hooks) h.draw ? h.draw(this, R, this.t) : h(this, R, this.t);
    drawParts(); R.end({ fade: Math.max(this.fade, this.wipe || 0), glitch: Math.max(this.glitch, settings.flashes ? fx.glitch : 0), tint: this.white > 0 && settings.flashes ? [1, 1, 1, Math.min(1, this.white)] : undefined, vignette: 0.9 });
  }
  black() { if (!R.opts || !this.lv) return; R.begin(cam, { ...this.lv.env, lights: [], fogZ: 1.9 }, 0); R.end({ fade: 1 }); }
}

// ---------------------------------------------------------------- Pieces the scripts share
const hero = (form = formOf()) => `characters/character_${FORMS[form].id}`;
const glitchCloud = (x, y, z, size, n = 26, alpha = 1) => (f, r, t) => { const k = Math.floor(t * 12); for (let i = 0; i < n; i++) { const h = (q) => { const v = Math.sin((i + 1) * q + k * 7.13) * 43758.5; return v - Math.floor(v); }; r.pixel(x + (h(12.9) - 0.5) * size, y + (h(78.2) - 0.5) * size, z + h(37.7) * size * 0.8, 6 + h(5.1) * 16, ...[[1, 0.2, 0.75], [0.25, 1, 1], [0.95, 0.95, 1], [0.08, 0.02, 0.14]][Math.floor(h(9.3) * 4)], 0.9 * alpha, i % 4 !== 3); } };
const beams = (x, y, z, c, n = 8) => ({ on: 0, draw(f, r, t) { for (let i = 0; i < n; i++) { const a = (i / n) * 6.283 + t * 0.5, l = 3 + Math.sin(t * 3 + i * 2) * 0.8; r.beam(x, y, z, x + Math.cos(a) * l * this.on, y + Math.sin(a) * l * this.on, z + 0.4 + (i % 3) * 0.7, 3 + (i % 2) * 3, ...c, 0.5 * this.on); } r.glow(x, y, z, 190 * this.on, ...c, 0.5); } });
const ringUp = (f, x, y, z, c) => { const q = { r: 0.3 }; f.tween(q, { r: 7 }, 0.9, "out"); const h = f.hook((_, r) => { for (const k of [0, 0.25]) r.decal(12, x, y, z + 0.05 + k, q.r, q.r, ...c, Math.max(0, 1 - q.r / 7)); }); setTimeout(() => f.unhook(h), 1200); };

// ---------------------------------------------------------------- Opening
export function* intro(f) {
  const PIP = { face: "pip/idle", voice: "type_pip", by: "pip" }, ME = { face: "byte/idle", by: "byte", anim: "talk" }, BAD = { face: "corruption_mask/idle", voice: "type_low" };
  playMusic("intro"); f.box.classList.add("bars");
  yield* f.set("home", [hero(0), "bosses/boss_corruption_mask"]);
  f.put("byte", "byte", 9.5, 7.2, { anim: "sleep", z: 3.5 }); f.look(12, 11, 3, 1); f.look(9.5, 8, 3.4, 2, 5);
  yield* f.fadeIn(1.2); f.title("BYTE_OS", "Somewhere inside an ordinary computer. 03:00 at night.", "calm"); yield 3.4; f.title("");
  yield* f.say("BYTE", "Zzz... just a little... bigger... zzz...", { ...ME, anim: "sleep" });
  f.quiet(); yield* f.fadeOut(0.5);
  // The dream
  yield* f.set("dream", [hero(5), "enemies/enemies_w1"]); f.put("tera", "terabyte", 13, 13, { anim: "celebrate", scale: 2 }); const fans = [[9, 15], [11, 17], [15, 17], [17, 15], [16.5, 11], [8.5, 11.5]]; fans.forEach(([x, y], i) => f.put(`fan${i}`, "byte_bug", x, y, { anim: "move", dir: faceOf(13 - x, 13 - y) }));
  f.hook((_, r, t) => { if (Math.random() < 0.4) burst(rnd(8, 18), rnd(8, 18), 8, { n: 2, c: CONFETTI, v: 0.6, up: 0, g: 3, life: 2, size: 3 }); r.glow(13, 13, 5, 220, 1, 0.8, 1, 0.3 + Math.sin(t * 3) * 0.08); }); f.look(13, 14, 4.2, 1); f.look(13, 13, 5, 1.4, 5);
  yield* f.fadeIn(0.5); for (let i = 0; i < 6; i++) f.hop(`fan${i}`, 0.8, 0.5 + i * 0.05); yield* f.say("CROWD", "TE-RA-BYTE! TE-RA-BYTE!", { face: "byte_bug/move", voice: "spot", hold: 0.8 });
  for (let i = 0; i < 6; i++) f.hop(`fan${i}`, 0.8, 0.5 + i * 0.05); yield* f.say("DREAM BYTE", "Thank you! Yes, I can hold ALL your holiday photos! Even the blurry ones!", { face: "terabyte/idle", hold: 1.4 });
  f.quiet(); f.glitch = 1; sfx("glitch"); shake(6); yield 0.5; f.white = 1; sfx("evoCrack"); yield 0.15;
  // Awake
  stopMusic(0.1); playMusic("danger"); f.fade = 1; yield* f.set("home", []); f.put("byte", "byte", 9.5, 7.2, { anim: "sleep", z: 3.5 }); f.look(10, 9, 3.4, 1.5); f.dim = 0.55; let siren = 0; f.hook({ light: (l) => { siren += 0.05; l.unshift({ x: 12, y: 9, z: 7, r: 12, c: [1.6 * Math.abs(Math.sin(siren)), 0.1, 0.15], d: -1 }); }, draw() {} });
  yield* f.fadeIn(0.2); sfx("rise"); shake(5); yield 0.4; f.act("byte", "hurt"); f.hop("byte", 0.9, 0.45); yield 0.5; f.look(11.5, 11.5, 3.2, 1.5, 0.9); f.walk("byte", 11.5, 10.5, 4, "run"); yield 1.1; f.actors.byte.dir = 0;
  yield* f.say("BYTE", "Who's there?! I'm eight bits, and I'm not afraid to use them!", ME);
  f.put("pip", "pip", 17, 8, { fly: true, z: 5, alpha: 0 }); f.tween(f.actors.pip, { x: 13.6, y: 10.6, z: 3.3, alpha: 1 }, 1, "out"); f.actors.byte.dir = 1; sfx("whoosh"); yield 0.8; f.actors.pip.dir = 7; f.look(12.5, 10.5, 3.6, 2, 1.2);
  yield* f.say("PIP", "Good morning, Byte! I'm PIP, your Power Indicator Program. I blink when things go wrong.", PIP);
  yield* f.say("PIP", "I've been blinking since midnight.", PIP); f.quiet(); yield* f.fadeOut(0.35);
  // What happened
  yield* f.set("valley", ["bosses/boss_corruption_mask"]); f.dim = 0; f.put("bad", "corruption_mask", 47, 14, { alpha: 0, scale: 1, z: 6, fly: true, shadow: false }); const clouds = [[47, 14], [34, 14], [21, 13], [8, 14]]; f.look(8, 14, 3, 1); f.look(47, 13, 4, 1, 6.5); yield* f.fadeIn(0.4);
  yield* f.say("PIP", "Graphics card, processor, motherboard, hard drive: all of it was running so nicely...", { ...PIP, by: null, hold: 2 });
  f.quiet(); yield 0.6; f.glitch = 1; shake(9); sfx("bossRoar"); f.actors.bad.alpha = 1; f.white = 0.7; f.hook(glitchCloud(47, 14, 4, 5, 50)); f.look(47, 14, 5.4, 1, 0.5); yield 1;
  yield* f.say("THE DIGITAL CORRUPTION", "Hello, world. I am the DIGITAL CORRUPTION. I accepted ALL the cookies.", BAD);
  yield* f.say("THE DIGITAL CORRUPTION", "This computer is mine now. I have already changed the wallpaper. It is a photo of ME.", BAD); f.quiet();
  f.look(8, 14, 3, 1, 3.6); f.tween(f, { dim: 0.7 }, 3.2); for (const [i, [x, y]] of clouds.entries()) { if (!i) continue; f.hook(glitchCloud(x, y, 3, 6, 44)); sfx("glitch"); shake(6); burst(x, y, 4, { n: 40, c: [[1, 0.2, 0.75], [0.3, 1, 1]], v: 7, up: 5, life: 0.8, size: 4 }); yield 1; }
  yield 0.5; yield* f.fadeOut(0.35);
  // The plan
  playMusic("intro"); yield* f.set("home", ["items/items"]); f.dim = 0.15; f.put("byte", "byte", 11.5, 10.5, { dir: 1 }); f.put("pip", "pip", 13.6, 10.6, { fly: true, z: 3.3, dir: 7 }); f.look(12.5, 10.5, 3.6, 2); yield* f.fadeIn(0.4);
  yield* f.say("PIP", "Its helpers ate the antivirus. All of it. So we need a hero who is brave, strong and enormous.", PIP);
  yield* f.say("BYTE", "I'm one of those things!", ME);
  yield* f.say("PIP", "...You're also the only one who answered.", PIP);
  f.put("gun", "usb_key", 13.4, 10.6, { fly: true, z: 4.6, scale: 1 }); f.tween(f.actors.gun, { x: 11.9, y: 10.8, z: 4.1 }, 0.9); f.hook((_, r) => { if (f.actors.gun) r.glow(f.actors.gun.x, f.actors.gun.y, f.actors.gun.z + 0.4, 90, 0.3, 0.9, 1, 0.4); }); sfx("whoosh");
  yield* f.say("PIP", "Your AV Blaster is old and dusty, and its free trial ended in 2009. Here's a new license key.", PIP);
  f.actors.gun.hidden = true; f.act("byte", "collect"); sfx("weapon"); pop("sparkle", 11.5, 10.5, 4, { scale: 1.6 }); burst(11.5, 10.5, 4, { n: 26, c: CONFETTI, v: 3, up: 4, life: 0.8 }); yield 1.1; f.act("byte", "idle", { dir: 0 });
  yield* f.say("PIP", "Every world you save gives back its lost data. With enough data, even a Byte can grow.", PIP);
  yield* f.say("BYTE", "Grow? Like... all the way to a TERABYTE?!", { ...ME, anim: "celebrate" });
  yield* f.say("PIP", "Let's start with Tuesday.", PIP); f.quiet();
  sfx("warp"); f.put("port", "exit_port", 15.5, 14.5); f.actors.port.shadow = false; burst(15.5, 14.5, 4, { n: 30, c: [[0.4, 0.9, 1], [1, 1, 1]], v: 3, up: 4, life: 0.6 }); f.look(13.5, 12.5, 3.6, 1, 1.4); yield 0.6; yield f.walk("byte", 15.3, 14.3, 4.6, "run"); f.tween(f.actors.byte, { alpha: 0, scale: 0.4 }, 0.3); sfx("warp"); yield 0.7;
  f.title("BYTE SIZE", "VER. 2.0", "logo"); sfx("evoBurst"); yield 2.6; yield* f.fadeOut(0.7);
}

// ---------------------------------------------------------------- Evolutions: one for each world
const EVO = [
  { size: "1,024 bytes of trouble", start: ["PIP", "The Trojan Horse was full of stolen data. It's all yours, Byte!"], me: "I feel... roomier!", joke: "You can finally store a whole email! A short one.", c: [0.3, 1, 0.72] },
  { size: "1,024 kilobytes, zero spam", start: ["PIP", "All the deleted mail is turning back into memory. Open wide!"], me: "I remember everything! Even my passwords!", joke: "Please don't say them out loud.", c: [0.45, 0.75, 1] },
  { size: "1,024 megabytes, slightly toasted", start: ["PIP", "The Beast's binary code is still hot. It might tingle."], me: "I can feel my GHz!", joke: "That's a lot of muscle for somebody without bones.", c: [1, 0.6, 0.2] },
  { size: "Overclocked and out of warranty", start: ["PIP", "The hacker left the root access open. Nobody's looking..."], me: "sudo make me AWESOME!", joke: "You just lost your warranty. It looks great on you.", c: [0.55, 1, 0.35] },
  { size: "1,024 gigabytes. ALL the holiday photos", start: ["PIP", "Every world is sending you its light. Byte... this is it."], me: "I'm... I'm a TERABYTE!", joke: "", c: [1, 0.55, 0.95] },
];
export function* evolve(f, { from, to, world, again = false }) {
  const E = EVO[world - 1], A = FORMS[from], B = FORMS[to], C = E.c, PIP = { face: "pip/idle", voice: "type_pip", by: "pip" }, x = 13, y = 13, z = 4; f.box.classList.add("bars"); playMusic("evolve", {});
  yield* f.set(world, [hero(from), hero(to), ...(world === 2 ? ["effects/effects"] : [])]);
  f.put("hero", A.id, 19, 19, { dir: 4 }); f.put("pip", "pip", 16.6, 11.6, { fly: true, z: 3.6, dir: 7 }); f.look(14, 14, 3.6, 1); const core = f.put("core", "fragment", x, y, { z: z + 1.2, fly: true, scale: 1.6, glow: 1 }); f.hook((_, r, t) => { if (!core.hidden) { r.glow(x, y, core.z + 0.6, 110 + Math.sin(t * 5) * 14, ...C, 0.5); if (Math.random() < 0.3) burst(x, y, core.z + 0.5, { n: 1, c: C, v: 1, up: 2, g: 1, life: 0.8 }); } });
  yield* f.fadeIn(0.6); f.walk("hero", 14.6, 14.6, 5, "run"); yield 1.2; yield* f.say(...E.start, PIP); f.quiet();
  // Up onto the platform
  yield f.walk("hero", 13.02, 13.02, 3, "walk"); f.actors.hero.dir = 0; f.look(13, 13, 5, 2, 1.6); yield 0.5; f.tween(core, { z: z + 0.5, scale: 0.5 }, 0.8, "in"); yield 0.8; core.hidden = true; sfx("pickup"); f.act("hero", "evolve"); f.white = 0.4; yield 0.3;
  // Gathering power: each world does it its own way
  const H = f.actors.hero, ray = f.hook(beams(x, y, z + 0.7, C)); let power = 0; f.tween(ray, { on: 1 }, 2.4); sfx("evoCharge"); H.shadow = false; f.tween(H, { lift: 0.9 }, 2.4);
  const gather = f.hook((_, r, t) => {
    power = Math.min(1, power + 0.006); const n = 10 + Math.floor(power * 26);
    for (let i = 0; i < n; i++) { const q = (t * (0.35 + power * 0.6) + i / n) % 1, a = i * 2.4 + t * (1.5 + power * 4), d = (1 - q) * 3.4, X = x + Math.cos(a) * d, Y = y + Math.sin(a) * d, Z = z + 0.4 + q * 1.2 + (i % 3) * 0.3;
      if (world === 1) r.pixel(X, Y, Z, 5, ...[[1, 0.3, 0.35], [0.35, 1, 0.45], [0.35, 0.55, 1]][i % 3], q);
      else if (world === 2 && i % 3 === 0) put("shot_mail", "idle", t + i, X, Y, Z, { glow: 1, scale: 0.9 * (1 - q * 0.6), alpha: q < 0.2 ? q * 5 : 1 });
      else if (world === 3) { r.pixel(X, Y, Z, 6 - q * 3, 1, 0.8 - q * 0.5, 0.2, q); if (i % 4 === 0) put("shot_binary", "idle", t + i, X, Y, Z, { glow: 1, scale: 0.8 }); }
      else if (world === 5) r.pixel(X, Y, Z, 6, ...WORLDS[i % 5].glow, q); else r.pixel(X, Y, Z, 4, ...C, q); }
    if (world === 3 && Math.random() < 0.25 + power * 0.5) { const a = rnd(0, 6.28); bolt(x + Math.cos(a) * 3, y + Math.sin(a) * 3, z + rnd(1, 4), x, y, z + 1.4, [1, 0.8, 0.4]); }
    if (world === 5) WORLDS.forEach((w, i) => { const a = (i / 5) * 6.283 + 0.6; r.beam(x + Math.cos(a) * 7, y + Math.sin(a) * 7, z + 5.5, x, y, z + 1.4, 3 + power * 6, ...w.glow, power); });
  });
  if (world === 4) { for (let i = 0; i < 4; i++) { const a = (i / 4) * 6.283, k = f.put(`twin${i}`, A.id, x + Math.cos(a) * 2.6, y + Math.sin(a) * 2.6, { anim: "evolve", alpha: 0.55, z: z, tint: i % 2 ? [1.4, 0.5, 1.2] : [0.5, 1.4, 1.4], shadow: false, lift: 0.9 }); f.tween(k, { x, y }, 2.5, "in"); } }
  for (let i = 0; i < 5; i++) { yield 0.42; shake(2 + i); sfx("evoCrack", 1, { step: i }); H.flash = [1, 1, 1, 0.8]; f.tween(H, { sx: 1 + (i % 2 ? 0.12 : -0.1), sy: 1 + (i % 2 ? -0.1 : 0.14) }, 0.12); yield 0.08; H.flash = undefined; }
  sfx("evoGather"); f.tween(H, { sx: 0.6, sy: 1.5 }, 0.5, "in"); yield 0.55;
  // The change
  for (let i = 0; i < 4; i++) delete f.actors[`twin${i}`]; f.unhook(gather); sfx("evoBurst"); shake(9); f.white = 1.5; ringUp(f, x, y, z, C); H.m = B.id; H.anim = "celebrate"; H.t = 0; H.sx = 1.5; H.sy = 0.6; f.tween(H, { sx: 1, sy: 1, lift: 0 }, 0.5, "out");
  for (let i = 0; i < 4; i++) burst(x, y, z + 0.6 + i * 0.4, { n: 30, c: [C, [1, 1, 1], ...CONFETTI], v: 6 + i, up: 6, life: 1.3, size: 4 }); f.look(13, 13, 5.8, 1.6, 0.5); f.tween(ray, { on: 0.45 }, 1.5); yield 0.7;
  [...B.name].forEach((_, i) => setTimeout(() => sfx("evoLetter", 1, { step: i }), i * 70)); f.title(B.name, E.size); H.shadow = true; yield 0.4 + lengthOf(models[B.id], "celebrate");
  H.anim = "idle"; H.dir = 0; yield 1.4; f.title(""); f.look(13, 13, 4, 1.6, 0.5); // lower than the words, then above the text box
  yield* f.say(B.name, E.me, { face: `${B.id}/idle`, by: "hero", anim: "talk" }); if (E.joke) yield* f.say("PIP", E.joke, PIP);
  if (!again || to > 0) { f.quiet(); f.look(13, 13, 5.8, 1.6, 0.4); sfx("levelUp"); f.title("NEW POWER", B.perk, "perk"); H.anim = "celebrate"; H.t = 0; yield 3.6; f.title(""); f.look(13, 13, 4, 1.6, 0.4); }
  if (world < 5) { H.anim = "idle"; yield* f.say("PIP", ["Next stop: RAM City. Mind the traffic, it's all 1s and 0s.", "The CPU is next. Bring sunscreen.", "Motherboard ahead! Call your mother, by the way.", "Only the hard drive is left. It's... not in great shape."][world - 1], PIP); f.quiet(); f.look(14.5, 14.5, 3.6, 1, 0.8); yield f.walk("hero", 19, 19, 6, "run") * 0.7; }
  f.quiet(); yield* f.fadeOut(0.6);
}

// ---------------------------------------------------------------- The end
export function* ending(f) {
  const T = { face: "terabyte/idle", by: "hero" }, PIP = { face: "pip/idle", voice: "type_pip", by: "pip" }; f.box.classList.add("bars"); playMusic("ending");
  yield* f.set("valley", [hero(5)]); f.dim = 0.75; const spots = [[47, 14], [34, 14], [21, 13], [8, 14]], clouds = spots.map(([x, y]) => { const q = { a: 1 }; const g = glitchCloud(x, y, 3, 6, 40); f.hook((_, r, t) => { if (q.a > 0.02) glitchCloud(x, y, 3 + (1 - q.a) * 5, 6, Math.floor(40 * q.a), q.a)(_, r, t); }); return Object.assign(q, { x, y, g }); });
  f.look(47, 14, 4, 1); yield* f.fadeIn(0.8); yield 0.6;
  for (const c of clouds) { f.look(c.x, c.y, 4, 1, 0.9); yield 0.8; f.tween(c, { a: 0 }, 0.9); f.tween(f, { dim: Math.max(0, f.dim - 0.19) }, 0.9); f.white = 0.35; sfx("cleared"); ringUp(f, c.x, c.y, 3.6, [0.5, 1, 1]); for (let i = 0; i < 3; i++) burst(c.x + rnd(-3, 3), c.y + rnd(-3, 3), 4, { n: 24, c: [[0.4, 1, 1], [1, 1, 1], [0.5, 1, 0.5]], v: 3, up: 8, life: 1.2, size: 4 }); yield 1; }
  // Circuits light up all over the computer
  f.hook((_, r, t) => { for (let i = 0; i < 26; i++) { const x = ((i * 7.3 + t * 5) % 54) + 1, y = 14.5 + Math.sin(i) * 0.6, z = f.s.world.floor(x, y, 20, 0.05); if (z > 0) r.pixel(x, y, z + 0.05, 5, ...WORLDS[i % 5].glow, 0.9); } }); f.look(28, 14, 4, 1, 1.6); yield 1.4; f.title("SYSTEM RESTORED", "0 threats found. 1 hero found.", "calm"); sfx("levelUp"); yield 3; f.title(""); yield* f.fadeOut(0.5);
  // The party
  yield* f.set("dream", [hero(5), hero(0), "enemies/enemies_w1", "enemies/enemies_w2", "enemies/enemies_w5"]); f.dim = 0; f.put("hero", "terabyte", 13, 13, { anim: "celebrate" }); f.put("pip", "pip", 15.6, 12, { fly: true, z: 4, dir: 7 }); const crowd = ["byte_bug", "spam_can", "corrupt_file", "dead_pixel", "leak_blob", "byte_bug", "popup", "spam_can"]; crowd.forEach((m, i) => { const a = (i / crowd.length) * 6.283 + 0.4; f.put(`c${i}`, m, 13 + Math.cos(a) * 5.4, 13 + Math.sin(a) * 5.4, { anim: "move", dir: faceOf(-Math.cos(a), -Math.sin(a)) }); });
  let beat = 0; f.hook((_, r, t) => { if (Math.floor(t * 1.87) !== beat) { beat = Math.floor(t * 1.87); crowd.forEach((_, i) => (i + beat) % 2 && f.hop(`c${i}`, 0.7, 0.4)); } if (Math.random() < 0.5) burst(rnd(7, 19), rnd(7, 19), 8, { n: 2, c: CONFETTI, v: 0.6, up: 0, g: 3, life: 2, size: 3 }); });
  f.look(13, 13, 4.4, 1); yield* f.fadeIn(0.5); yield 1.2; yield* f.say("PIP", "You did it! Everybody came. Even the viruses. They're in quarantine, but they brought cake.", PIP);
  f.actors.hero.anim = "idle"; f.actors.hero.dir = 1; yield* f.say("TERABYTE", "I thought being big would feel different.", T); yield* f.say("PIP", "And does it?", PIP); f.look(13.5, 13, 4.8, 2, 1.4); yield* f.say("TERABYTE", "I still have the same eight bits I started with. I just made a lot of friends.", { ...T, hold: 2.2 });
  yield* f.say("PIP", "That was beautiful. I'd save it, but you're almost full of holiday photos.", PIP); f.actors.hero.anim = "celebrate"; f.look(13, 13, 4.4, 1, 1); yield 1.6;
  f.quiet(); sfx("notify"); f.title("UPDATE READY", "Your computer needs to restart. It will only take a moment.", "calm"); yield 2.6; yield* f.say("EVERYBODY", "NOOOOOO!", { face: "byte_bug/move", voice: "spot", hold: 1 }); f.quiet(); f.title("");
  // Credits over the party
  const roll = f.box.querySelector(".roll"); roll.innerHTML = `<div>${CREDITS}</div>`; roll.hidden = false; yield 25; roll.hidden = true;
  f.title("THE END", "Installing update 1 of 3,512. Please don't turn off your hero.", "logo"); yield 3.6; yield* f.fadeOut(1);
}
export const CREDITS = `<h2>BYTE SIZE VER. 2.0</h2><p>A game from Gaby's Arcade</p>
  <h3>Starring</h3><p>Byte, and everybody Byte grew up to be</p><p>PIP, Power Indicator Program (blinked every single line)</p>
  <h3>The bad files</h3><p>The Trojan Horse</p><p>The Email Scam</p><p>The Binary Beast</p><p>The Hacker-Invasion Virus</p><p>The Digital Corruption, as itself</p>
  <h3>Stunts</h3><p>23 kinds of malware</p><p>75 floppy disks</p><p>1 rubber cooling fan</p>
  <h3>Made with</h3><p>Models stacked in Sprite Stacker Studio</p><p>Music and sounds played live by your browser</p><p>HTML, CSS, JavaScript and WebGL</p>
  <p>No printers were harmed. They were already like that.</p><h3>Thank you for playing!</h3>`;

// ---------------------------------------------------------------- Behind the main menu: life on the motherboard
export function* titleScene(f) {
  const H = FORMS[formOf()].id, foes = save.bosses[4] ? [] : [["byte_bug", 22.5, 26.5], ["dead_pixel", 26.5, 20.5], ["fan_bat", 12.5, 27.5]];
  yield* f.set("title", [hero(), "enemies/enemies_w1"]); f.fade = 0; f.put("hero", H, 18.5, 24.5, {}); f.put("pip", "pip", 20.2, 23.6, { fly: true, z: 3.4, dir: 7 }); foes.forEach(([m, x, y], i) => f.put(`foe${i}`, m, x, y, { anim: "move", fly: m === "fan_bat", z: m === "fan_bat" ? 4.4 : 3 }));
  const lanes = [[[3.5, 10.5], [3.5, 29.5], [21.5, 29.5], [21.5, 38]], [[36.5, 8.5], [23.5, 8.5], [23.5, 13], [12.5, 13], [12.5, 29]], [[25.5, 38], [25.5, 19.5], [36, 19.5]], [[10, 22.5], [36, 22.5]], [[20.5, 1], [20.5, 13]], [[14.5, 23.5], [14.5, 28.5], [36, 32.5]]];
  f.hook((_, r, t) => {
    lanes.forEach((l, n) => { let len = 0; const seg = []; for (let i = 1; i < l.length; i++) { const d = Math.hypot(l[i][0] - l[i - 1][0], l[i][1] - l[i - 1][1]); seg.push([l[i - 1], l[i], len, d]); len += d; } const c = WORLDS[n % 5].glow; for (let k = 0; k < 2; k++) { const at = (t * (5 + n) + (k * len) / 2) % len; for (let q = 0; q < 7; q++) { const p = at - q * 0.22, s = seg.find((s) => p >= s[2] && p < s[2] + s[3]); if (!s) continue; const u = (p - s[2]) / s[3], x = s[0][0] + (s[1][0] - s[0][0]) * u, y = s[0][1] + (s[1][1] - s[0][1]) * u; r.pixel(x, y, f.s.world.floor(x, y, 20, 0.02) + 0.05, 7 - q * 0.8, ...c, 1 - q * 0.13); } } });
    for (let i = 0; i < 14; i++) { const x = 8 + ((i * 5.7 + t * 0.25) % 26), y = 8 + ((i * 9.1) % 26), z = 4.6 + (i % 4) * 0.7 + Math.sin(t * 1.3 + i) * 0.25; put("byte_bit", "idle", t + i, x, y, z, { glow: 0.6, scale: 0.8 }); }
    if (Math.random() < 0.12) burst(rnd(8, 32), rnd(8, 32), 3.2, { n: 1, c: WORLDS[Math.floor(rnd(0, 5))].glow, v: 0.2, up: 1.2, g: -0.4, life: 2.4, size: 3 });
  });
  f.look(18.5, 24.5, 3.4, 1); const home = [[18.5, 24.5], [16.5, 25.5], [22.5, 28.5], [24.5, 26.5], [20.5, 22.8], [16.5, 23.5]]; let n = 0;
  const roam = function* (i, list) { for (;;) { const [x, y] = list[Math.floor(rnd(0, list.length))]; f.walk(`foe${i}`, x, y, 1.6, "move", "move"); yield 3 + Math.random() * 2; } }, R2 = foes.map((q, i) => ({ g: roam(i, [[q[1], q[2]], [q[1] + 3, q[2] + 1], [q[1] + 1, q[2] - 1.5]]), w: rnd(0, 2) }));
  for (;;) {
    n++; const [x, y] = home[n % home.length], d = f.walk("hero", x, y, n % 3 ? 2.6 : 4.8, n % 3 ? "walk" : "run"); f.look(x + 0.5, y - 0.5, 3.4, 1, d + 1.5); f.tween(f.actors.pip, { x: x + 1.6, y: y - 0.9 }, d + 1.2); let left = d + 0.3; const wait = function* (s) { while (s > 0) { yield 0.25; s -= 0.25; for (const r of R2) if ((r.w -= 0.25) <= 0) r.w = r.g.next().value; } };
    yield* wait(left); f.actors.hero.dir = 0; if (n % 4 === 1) { f.act("hero", "celebrate"); f.hop("hero", 0.7, 0.5); yield* wait(1.6); } else if (n % 4 === 3) { f.act("hero", "shoot"); yield* wait(0.8); } f.act("hero", "idle", { dir: 0 }); yield* wait(3 + (n % 3));
  }
}
