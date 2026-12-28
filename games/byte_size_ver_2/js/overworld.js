/* The world maps: Byte walks along the paths between levels, stations, vaults and secrets. */
import { WORLDS, FORMS } from "./config.js";
import { FOES, LEVELS, SECRETS, WEAPONS, levelName } from "./data.js";
import { MAPS } from "./levels/maps.js";
import { build } from "./kit.js";
import { models, sheet, useTiles } from "./assets.js";
import { save, store, done, isOpen, disksOf, diskCount, formOf, testLoad } from "./save.js";
import { Stage } from "./stage.js";
import { cam, put, drawStage, lightsFor, useR } from "./draw.js";
import { faceOf } from "./player.js";
import { font } from "./font.js";
import { view } from "./view.js";
import { screenX, screenY } from "./gl.js";
import { sfx } from "./audio.js";
export const VAULT = { need: 9, bytes: 400, chips: 2 };
export const levelAt = (w, n) => (n === "s" ? `s${w}` : n === "b" ? String(w * 5).padStart(2, "0") : /^[1-4]$/.test(n) ? String((w - 1) * 5 + +n).padStart(2, "0") : null);
export const nodeOf = (id) => (id[0] === "s" ? "s" : LEVELS[+id - 1].boss ? "b" : String(((+id - 1) % 5) + 1));
const SPEED = 7.2, cache = new Map(); let R = null;
export const useMapRenderer = (r) => { R = r; useR(r); };
const zoomOf = () => (view.sharp ? Math.min(1, Math.max(1, Math.round((view.portrait ? view.W * view.scale : view.H * view.scale) / (view.portrait ? 560 : 640))) / view.scale) : 1);
export class Overworld {
  constructor() { this.world = 1; this.node = "in"; this.walk = null; this.t = 0; this.face = 1; this.x = this.y = this.z = 0; this.news = []; }
  // Builds the map of a world and puts Byte on a node. news: nodes that just opened, they light up
  async enter(w, node = "in", news = []) {
    const W = WORLDS[w - 1], M = MAPS[w]; await Promise.all([`environment/${W.props}`, "objects/objects", "items/items", "effects/effects", `characters/character_${FORMS[formOf()].id}`, ...new Set(M.folk.map((f) => FOES[f[0]].sheet))].map(sheet));
    if (!cache.has(w)) { cache.clear(); const lv = build({ id: `map${w}`, world: w, seed: 40 + w }, M.make, models); cache.set(w, lv); } const lv = cache.get(w); lv.glow = W.glow;
    // A restored world shines brighter
    const e = W.env, k = save.bosses[w - 1] ? 1.25 : 1; lv.env = { ...e, sun: e.sun.map((v) => v * k), sky: e.sky.map((v) => v * k) };
    await useTiles(["shared", W.tiles], lv.palette); this.lv = lv; this.world = w; this.map = M; this.node = M.nodes[node] ? node : "in"; this.walk = null; this.news = news; this.newsT = 0;
    const s = (this.s = new Stage(lv, testLoad(formOf()))); s.p.away = true; [this.x, this.y] = this.spot(this.node); this.z = this.ground(this.x, this.y); this.pose = null; save.pos = { world: w, node: this.node }; this.aim(0, true); return lv;
  }
  spot(n) { const q = this.map.nodes[n]; return [q[0] + 0.5, q[1] + 0.5]; }
  ground(x, y) { const z = this.s.world.floor(x, y, 20, 0.1); return z > -5 ? z : this.z; }
  // Whether a node is on the map, and what it looks like
  state(n) {
    const w = this.world, id = levelAt(w, n);
    if (n === "s") return save.portals[`s${w}`] || done(`s${w}`) ? (done(id) ? "done" : "open") : "hidden";
    if (id) return done(id) ? "done" : isOpen(id) ? "open" : "locked";
    if (n === "vault") return save.portals[`vault${w}`] ? "done" : done(levelAt(w, "3")) ? "open" : "locked";
    if (n === "out") return w === 5 ? (save.bosses[4] ? "open" : "locked") : save.worlds[w + 1] && save.bosses[w - 1] ? "open" : "locked";
    if (n === "shop" || n === "save") { const p = this.map.paths.find((q) => q[1] === n); return this.clear(p) ? "open" : "locked"; }
    return "open";
  }
  clear(p) { const c = p[2]; if (!c) return true; if (c === "s") return this.state("s") !== "hidden"; return done(levelAt(this.world, c)); }
  route(p, back) { const l = [this.spot(p[0]), ...p.slice(3).map(([x, y]) => [x + 0.5, y + 0.5]), this.spot(p[1])]; return back ? l.reverse() : l; }
  exits(n = this.node) { return this.map.paths.filter((p) => (p[0] === n || p[1] === n) && this.clear(p)).map((p) => ({ to: p[0] === n ? p[1] : p[0], pts: this.route(p, p[0] !== n) })); }
  // Walk toward a direction on the screen
  move(dx, dy) {
    if (this.walk) return; let best = null, score = 0.35;
    for (const e of this.exits()) { const [a, b] = e.pts, X = screenX(b[0], b[1]) - screenX(a[0], a[1]), Y = (screenY(b[0], b[1], 0) - screenY(a[0], a[1], 0)) * 2, d = Math.hypot(X, Y), k = (X * dx + Y * dy) / (d * Math.hypot(dx, dy)); if (k > score) { score = k; best = e; } }
    if (best) this.go([best]); else sfx("ui_no");
  }
  go(list) { if (!list.length) return; this.walk = { list, leg: 1 }; this.pose = null; }
  // Tap on a node: walk there, or start it when Byte already stands on it
  tap(px, py, W, H) {
    const X = (px - W / 2) / cam.zoom + cam.x, Y = (py - H / 2) / cam.zoom + cam.y; let hit = null, d = 46;
    for (const n in this.map.nodes) { if (this.state(n) === "hidden") continue; const [x, y] = this.spot(n), q = Math.hypot(screenX(x, y) - X, (screenY(x, y, this.ground(x, y) + 0.3) - Y) * 1.2); if (q < d) { d = q; hit = n; } }
    if (!hit || this.walk) return null; if (hit === this.node) return "enter";
    const from = { [this.node]: null }, queue = [this.node]; while (queue.length) { const n = queue.shift(); for (const e of this.exits(n)) if (!(e.to in from)) { from[e.to] = { n, e }; queue.push(e.to); } }
    if (!from[hit]) { sfx("ui_no"); return "blocked"; } const list = []; for (let n = hit; from[n]; n = from[n].n) list.unshift(from[n].e); this.go(list); return "walk";
  }
  // What the bar at the bottom says about this node
  info(n = this.node) {
    const w = this.world, id = levelAt(w, n), W = WORLDS[w - 1], st = this.state(n);
    if (id) { const l = save.levels[id], boss = n === "b", sec = n === "s"; return { title: sec ? "Secret area" : boss ? `World ${w} boss` : `Level ${w}-${n}`, name: levelName(id), id, locked: st === "locked", note: st === "locked" ? (id === "25" && done("24") ? "Beat the bosses of worlds 1 to 4 first." : "Finish the level before this one.") : l?.done ? `Best ${(l.best || 0).toLocaleString("en-US")}` : boss ? "Somebody big lives here." : "New!", disks: disksOf(id), medals: l?.medals, act: st === "locked" ? null : "Play" }; }
    if (n === "shop") return { title: "Upgrade station", name: "Spend your bytes", note: `${save.bytes.toLocaleString("en-US")} bytes in your pocket`, act: "Open" };
    if (n === "save") return { title: "Save point", name: "Saves the game and fills up your lives", note: save.lives < 3 ? "You could use a break." : "Everything is safe.", act: "Save" };
    if (n === "vault") { const c = diskCount(w); return { title: "Disk vault", name: st === "done" ? "Empty now. Nice work!" : `Opens with ${VAULT.need} floppy disks from this world`, note: `${c} of 15 found`, act: st === "done" ? null : "Open" }; }
    if (n === "out") return { title: w === 5 ? "The way home" : `To world ${w + 1}`, name: w === 5 ? "Watch the ending again" : WORLDS[w].name, note: st === "open" ? "The way is clear." : "The boss guards this door.", act: st === "open" ? (w === 5 ? "Watch" : "Travel") : null };
    return { title: `World ${w}`, name: W.name, note: `${diskCount(w)} of 15 disks`, act: w > 1 ? `To world ${w - 1}` : null };
  }
  step(dt) {
    this.t += dt; this.s.t += dt; this.newsT += dt;
    for (const f of this.map.folk) { f.p ??= Math.random() * 6; f.p += dt; }
    if (this.walk) {
      const w = this.walk, pts = w.list[0].pts; let left = SPEED * dt;
      while (left > 0 && this.walk) { const [X, Y] = pts[w.leg], dx = X - this.x, dy = Y - this.y, d = Math.hypot(dx, dy); if (d > 0.01) this.face = faceOf(dx, dy); if (d <= left) { this.x = X; this.y = Y; left -= d; if (++w.leg >= pts.length) { this.node = w.list[0].to; w.list.shift(); w.leg = 1; sfx("walk"); if (!w.list.length) { this.walk = null; this.arrive(); } break; } } else { this.x += (dx / d) * left; this.y += (dy / d) * left; left = 0; } }
      if (this.t % 0.22 < dt) sfx("step");
    }
    this.z += (this.ground(this.x, this.y) - this.z) * Math.min(1, dt * 18); this.aim(dt);
  }
  arrive() { save.pos = { world: this.world, node: this.node }; this.face = 0; store(); this.on?.(this.node); }
  // The map shows more of the world than a level does, in pixels that stay whole
  aim(dt, snap) { const X = screenX(this.x, this.y), Y = screenY(this.x, this.y, this.z + 0.5) + (this.pad || 0) / 2 / zoomOf(), k = snap ? 1 : Math.min(1, dt * 5); this.fx = snap ? X : this.fx + (X - this.fx) * k; this.fy = snap ? Y : this.fy + (Y - this.fy) * k; cam.x = Math.round(this.fx); cam.y = Math.round(this.fy); cam.f = (this.x + this.y) * 0.612 + this.z * 0.5; cam.zoom = zoomOf(); cam.cut = { x: this.x, y: this.y, z: this.z, r: 46 }; }
  draw(view) {
    const s = this.s, t = this.t, W = WORLDS[this.world - 1], g = W.glow; s.p.x = this.x; s.p.y = this.y; s.p.z = this.z; const L = lightsFor(s);
    R.begin(cam, { ...this.lv.env, lights: L, fogZ: 1.9 }, t); drawStage(s, { ...view, W: view.W / cam.zoom, H: view.H / cam.zoom });
    for (const p of this.map.paths) {
      if (this.state(p[1]) === "hidden") continue; const ok = this.clear(p), pts = this.route(p); let d = 0;
      for (let i = 1; i < pts.length; i++) {
        const [a, b] = [pts[i - 1], pts[i]], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
        for (let q = 0.6 - (d % 0.6); q < l; q += 0.6) { const x = a[0] + ((b[0] - a[0]) * q) / l, y = a[1] + ((b[1] - a[1]) * q) / l, z = this.ground(x, y) + 0.03, run = ok ? (((d + q) * 0.5 - t * 1.4) % 3 + 3) % 3 : 9; R.decal(17, x, y, z, 0.25, 0.25, 0.02, 0.01, 0.08, 0.8); R.decal(17, x, y, z + 0.01, 0.17, 0.17, ...(ok ? (run < 0.6 ? [1, 1, 1] : [1, 0.86, 0.3]) : [0.5, 0.46, 0.62]), 1); }
        d += l;
      }
    }
    for (const n in this.map.nodes) this.drawNode(n);
    for (const f of this.map.folk) if (!save.bosses[this.world - 1]) { const [type, x, y, dx, dy] = f, q = Math.sin(f.p * 0.5), X = x + 0.5 + dx * (q * 0.5 + 0.5), Y = y + 0.5 + dy * (q * 0.5 + 0.5), z = this.ground(X, Y), fly = FOES[type].fly ? 0.9 : 0; R.decal(10, X, Y, z + 0.012, 0.4, 0.4, 0, 0, 0.02, 0.4); put(type, "move", t, X, Y, z + fly, undefined, faceOf(Math.cos(f.p * 0.5) * (dx || 0.01) + (dx || dy ? 0 : Math.cos(f.p * 0.3)), Math.cos(f.p * 0.5) * dy + (dx || dy ? 0 : Math.sin(f.p * 0.3)))); }
    const name = FORMS[formOf()].id, anim = this.walk ? "run" : this.pose || (t % 14 > 9 && !this.walk ? "idle" : "idle"); R.decal(10, this.x, this.y, this.z + 0.03, 0.4, 0.4, 0, 0, 0.02, 0.5);
    put(name, anim, t, this.x, this.y, this.z + (this.walk ? 0 : 0.12), { key: WEAPONS[save.weapon]?.color || WEAPONS[0].color, sil: true, bias: 0.6 }, models[name]?.anims[anim]?.dirs.length === 1 ? 0 : this.face);
  }
  drawNode(n) {
    const st = this.state(n); if (st === "hidden") return; const [x, y] = this.spot(n), z = this.ground(x, y), t = this.t, c = st === "done" ? [0.35, 1, 0.6] : st === "open" ? [1, 0.88, 0.32] : [0.5, 0.45, 0.65], shine = st === "locked" ? 0 : 1, up = (s, h, o) => R.text(s, x, y, z + h, { font, ...o, scale: view.sharp ? Math.max(2, Math.round((view.portrait ? view.W * view.scale : view.H * view.scale) / 380)) / (view.scale * cam.zoom) : 1 });
    const fresh = this.news.includes(n) && this.newsT < 5; if (fresh) { const q = (this.newsT * 1.2) % 1; R.decal(12, x, y, z + 0.05, 0.4 + q * 1.8, 0.4 + q * 1.8, ...c, 1 - q); R.glow(x, y, z + 0.4, 120, ...c, 0.35); }
    if (n === "shop") { put("upgrade_station", "idle", 0, x - 1.6, y - 1.2, z, { box: [1.75, 1, 0.7], bias: 0 }); this.pad_(x, y, z, c, shine); return up("UPGRADES", 2, { color: [0.6, 1, 0.8] }); }
    if (n === "save") { put("checkpoint", "on", t, x - 0.9, y - 0.9, z); this.pad_(x, y, z, [0.4, 0.8, 1], shine); return up("SAVE", 1.9, { color: [0.6, 0.85, 1] }); }
    if (n === "vault") { put("zip_chest", st === "done" ? "open" : "idle", 9, x - 1.1, y - 0.6, z, { box: [0.86, 0.66, 0.7], bias: 0, tint: st === "locked" ? [0.5, 0.5, 0.6] : undefined }); this.pad_(x, y, z, c, shine); if (st !== "done") put("floppy", "idle", t, x - 1.1, y - 0.6, z + 0.9 + Math.sin(t * 2) * 0.06, { glow: 0.4 }); return; }
    if (n === "s") { put("floppy_portal", "idle", t, x, y - 1.3, z); R.glow(x, y - 1.3, z + 1, 80, 0.8, 0.3, 1, 0.16); this.pad_(x, y, z, [0.85, 0.4, 1], shine); return up("SECRET", 2.6, { color: [0.9, 0.6, 1] }); }
    if (n === "out" || n === "in") { if (n === "in" && this.world === 1) return this.pad_(x, y, z, [0.6, 0.7, 0.9], 1); put("exit_port", "idle", t, x + (n === "in" ? -1.3 : 1.3), y, z, st === "locked" ? { tint: [0.4, 0.35, 0.5] } : undefined); this.pad_(x, y, z, c, shine); return up(n === "in" ? `WORLD ${this.world - 1}` : this.world === 5 ? "HOME" : `WORLD ${this.world + 1}`, 2.2, { color: st === "locked" ? [0.6, 0.55, 0.7] : [0.6, 0.95, 1] }); }
    if (n === "b") { put("fortress", "idle", 0, x + 0.2, y - 2.6, z, { box: [2.8, 2.8, 1.95], bias: 0, tint: st === "locked" ? [0.45, 0.42, 0.6] : undefined }); if (st === "open") R.glow(x, y - 1.4, z + 1.2, 110, 1, 0.25, 0.4, 0.2 + Math.sin(t * 3) * 0.06); }
    this.pad_(x, y, z, c, shine); if (st === "done") put("flag", "idle", t + x, x - 0.42, y - 0.42, z + 0.1);
    up(n === "b" ? "BOSS" : `${this.world}-${n}`, n === "b" ? 3.2 : this.node === n && !this.walk ? 1.9 : 1.15, { color: st === "locked" ? [0.65, 0.6, 0.75] : n === "b" ? [1, 0.45, 0.5] : [1, 1, 1], scale: st === "locked" ? 1 : 1 });
    const d = disksOf(levelAt(this.world, n)); if (st !== "locked") for (let i = 0; i < 3; i++) R.pixel(x + 0.62, y + 0.62, z + 0.02, 0, 0, 0, 0, 0), R.pixel(x + 0.55 + (i - 1) * 0.16, y + 0.55 - (i - 1) * 0.16, z + 0.12, 5, ...(d[i] ? [0.35, 0.65, 1] : [0.12, 0.12, 0.25]), 1, d[i]);
    if (st === "locked") for (let i = 0; i < 6; i++) { const h = Math.sin(Math.floor(t * 7 + i * 3) * 91.7 + x) * 0.5 + 0.5, q = Math.sin(Math.floor(t * 7) * 37.3 + i * 5 + y) * 0.45; R.pixel(x + q, y - q * 0.6 + h * 0.5 - 0.25, z + 0.1 + h * 0.5, 4 + (i % 3) * 2, ...[[1, 0.2, 0.75], [0.25, 1, 1], [0.1, 0.03, 0.18]][i % 3], 0.85, i % 3 < 2); }
  }
  pad_(x, y, z, c, shine) { put("node_pad", "idle", 0, x, y, z, { bias: 0.05, key: c, tint: shine ? undefined : [0.55, 0.52, 0.7] }); if (shine) { R.decal(12, x, y, z + 0.13, 0.6, 0.6, ...c, 0.75 + Math.sin(this.t * 3 + x) * 0.2); } }
}
export { SECRETS };
