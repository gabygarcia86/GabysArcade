/*
 * The level kit. A level is a function that receives a Kit and builds itself with the calls below.
 * x grows toward the lower right of the screen, y toward the lower left; heights are in cells
 * (0.5 steps). Walls in front of the player (larger x or y) are kept low so that they hide nothing.
 * Leave out z and an object stands on whatever is on top at that place when the level is finished.
 */
export function rng(seed) { let s = (seed * 2654435761) >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
const DIRS = { E: [1, 0], W: [-1, 0], S: [0, 1], N: [0, -1] };
export class Kit {
  constructor(meta, props) {
    this.meta = meta; this.props = props; this.r = rng(meta.seed || 7); this.todo = []; this.palette = [];
    Object.assign(this, { liquids: [], boxes: [], scenery: [], ents: [], lights: [], disks: [null, null, null], secrets: [], start: null, goal: null });
    this.size(60, 60, 14);
  }
  size(w, d, h = 14) { this.w = w; this.d = d; this.h = h * 2; this.mat = new Uint8Array(w * d * this.h); this.shape = new Uint8Array(w * d * this.h); return this; }
  // The materials of the level: main floor, second floor, walls
  use(floor, second = floor, wall = floor) { this.F = floor; this.G = second; this.Wl = wall; return this; }
  id(m) { m ||= this.F; let i = this.palette.indexOf(m); if (i < 0) i = this.palette.push(m) - 1; return i + 1; }
  set(x, y, k, m, s = 0) { if (x < 0 || y < 0 || k < 0 || x >= this.w || y >= this.d || k >= this.h) return; const i = x + this.w * (y + this.d * k); this.mat[i] = m; this.shape[i] = s; }
  // Solid from z0 up to z1
  block(x, y, w, d, z0, z1, m) { const id = m === null ? 0 : this.id(m); for (let k = Math.round(z0 * 2); k < Math.round(z1 * 2); k++) for (let j = y; j < y + d; j++) for (let i = x; i < x + w; i++) this.set(i, j, k, id); return this; }
  cut(x, y, w, d, z0, z1) { return this.block(x, y, w, d, z0, z1, null); }
  // A piece of floor whose surface is at z; thick = how deep it goes
  floor(x, y, w, d, z, m, thick = 1.5) { return this.block(x, y, w, d, Math.max(0, z - thick), z, m); }
  // Floor with a chewed edge, so that islands don't look cut with a knife
  island(x, y, w, d, z, m, thick = 2) { for (let j = 0; j < d; j++) for (let i = 0; i < w; i++) { const e = Math.min(i, w - 1 - i, j, d - 1 - j), c = Math.min(i, w - 1 - i) + Math.min(j, d - 1 - j); if (c === 0 && w > 3 && d > 3) continue; const t = Math.max(0.5, thick - (e === 0 ? this.r() * thick * 0.6 : 0)); this.floor(x + i, y + j, 1, 1, z, m, Math.round(t * 2) / 2); } return this; }
  disc(cx, cy, r, z, m, thick = 1.5, hole = 0) { for (let j = Math.floor(cy - r); j <= cy + r; j++) for (let i = Math.floor(cx - r); i <= cx + r; i++) { const e = Math.hypot(i + 0.5 - cx, j + 0.5 - cy); if (e <= r && e >= hole) this.floor(i, j, 1, 1, z, m, thick); } return this; }
  // Goes up toward dir over `len` cells from z by half a cell per cell
  ramp(x, y, w, len, z, dir, m) { const id = this.id(m), s = { E: 1, W: 2, S: 3, N: 4 }[dir], [dx, dy] = DIRS[dir]; for (let q = 0; q < len; q++) for (let p = 0; p < w; p++) { const X = x + (dx ? dx * q : p), Y = y + (dy ? dy * q : p), k = Math.round(z * 2) + q; for (let b = Math.max(0, k - 3); b < k; b++) this.set(X, Y, b, id); this.set(X, Y, k, id, s); } return this; }
  stairs(x, y, w, len, z, dir, m) { const [dx, dy] = DIRS[dir]; for (let q = 0; q < len; q++) this.floor(dx ? x + dx * q : x, dy ? y + dy * q : y, dx ? 1 : w, dy ? 1 : w, z + (q + 1) / 2, m, 1.5 + q / 2 > 3 ? 3 : 1.5); return this; }
  // A wall along the back (north or west side) of an area
  wall(x, y, w, d, z, h, m = this.Wl) { return this.block(x, y, w, d, z, z + h, m); }
  // Pillars down into the dark, so that floors look carried
  legs(list, z, m = this.Wl, w = 1) { for (const [x, y] of list) this.block(x, y, w, w, 0, z, m); return this; }
  // Rows of text: digits are floor heights in half cells, letters come from the legend
  map(x, y, rows, legend = {}, m = undefined, thick = 1.5) { rows.forEach((row, j) => [...row].forEach((c, i) => { const n = parseInt(c, 36); if (c === "." || c === " ") return; if (legend[c]) return legend[c](x + i, y + j); if (n >= 0) this.floor(x + i, y + j, 1, 1, n / 2, m, thick); })); return this; }
  liquid(x, y, w, d, z, kind = 0, flow = [0, 0]) { this.liquids.push({ x, y, w, d, z, kind, flow }); return this; }

  // ---------- Things. Coordinates are cell centers unless they're fractions already
  c(v) { return Number.isInteger(v) ? v + 0.5 : v; }
  add(kind, x, y, z, o = {}) { const e = { kind, x: this.c(x), y: this.c(y), z, ...o }; this.ents.push(e); if (z === undefined || z === null) this.todo.push(e); return e; }
  at(x, y) { this.start = this.add("start", x, y); return this; }
  exit(x, y, z) { this.goal = this.add("goal", x, y, z); return this; }
  disk(n, x, y, z) { this.disks[n - 1] = this.add("disk", x, y, z, { n: n - 1 }); return this; }
  item(what, x, y, z, o) { this.add("item", x, y, z, { what, ...o }); return this; }
  gun(n, x, y, z) { this.add("item", x, y, z, { what: "gun", n }); return this; }
  foe(type, x, y, o = {}) { const e = this.add("foe", x, y, o.z, { type, ...o }); if (o.z === undefined) e.z = undefined; return this; }
  foes(type, list, o) { for (const [x, y] of list) this.foe(type, x, y, o); return this; }
  bits(x0, y0, x1, y1, n = 5, z, arc = 0) { for (let i = 0; i < n; i++) { const t = n > 1 ? i / (n - 1) : 0; const e = this.add("bit", this.c(x0) + (this.c(x1) - this.c(x0)) * t, this.c(y0) + (this.c(y1) - this.c(y0)) * t, z === undefined ? undefined : z + Math.sin(t * Math.PI) * arc); if (z === undefined) e.lift = Math.sin(t * Math.PI) * arc; } return this; }
  ring(cx, cy, r, n, z) { for (let i = 0; i < n; i++) this.add("bit", cx + Math.cos((i / n) * 6.283) * r + 0.0001, cy + Math.sin((i / n) * 6.283) * r + 0.0001, z); return this; }
  crate(x, y, o = {}) { this.add("crate", x, y, o.z, { type: "file", ...o }); return this; }
  crates(list, o) { for (const [x, y, z] of list) this.crate(x, y, { ...o, ...(z !== undefined && { z }) }); return this; }
  chest(x, y, loot, z) { this.add("chest", x, y, z, { loot }); return this; }
  spring(x, y, power = 12, z) { this.add("spring", x, y, z, { power }); return this; }
  fan(x, y, high = 5, z) { this.add("fan", x + 1.0001, y + 1.0001, z, { high }); return this; } // 2x2 cells
  belt(x, y, w, d, dir, z, speed = 2.6) { this.add("belt", x + w / 2 + 0.0001, y + d / 2 + 0.0001, z, { w, d, dir: DIRS[dir], speed }); return this; }
  // A turning disc that carries the player around its middle. speed: cells per second at the rim, negative = the other way
  spin(cx, cy, r, speed, z) { this.add("spin", cx + 0.0001, cy + 0.0001, z, { r, speed }); return this; }
  // path: offsets [x, y, z] visited one after the other and back again (loop: in a circle). wait: seconds at each stop
  plat(x, y, z, w, d, path, o = {}) { this.ents.push({ kind: "plat", x, y, z, w, d, path: [[0, 0, 0], ...path], speed: 2, wait: 0.7, mat: o.mat || this.G, thick: 0.5, ...o }); this.id(o.mat || this.G); return this; }
  drop(x, y, z, w = 1, d = 1, o = {}) { this.ents.push({ kind: "drop", x, y, z, w, d, mat: "hazard", ...o }); this.id(o.mat || "hazard"); return this; }
  // Blocks of two colors that take turns; color 0 cyan, 1 pink
  phase(color, x, y, z, w = 2, d = 2, h = 0.5) { this.ents.push({ kind: "phase", color, x, y, z, w, d, h }); this.id("steel"); return this; }
  button(id, x, y, color = "red", o = {}) { this.add("button", x, y, o.z, { id, color, ...o }); return this; }
  // A wall that sinks away when its button is pressed, its key is used or its enemies are gone
  gate(id, x, y, w, d, z, h = 2, o = {}) { this.ents.push({ kind: "gate", id, x, y, z, w, d, h, mat: o.mat || "hazard", ...o }); this.id(o.mat || "hazard"); return this; }
  door(id, x, y, z) { this.add("door", x + 0.0001, y, z, { id }); return this; } // two cells wide: x-1 and x. Opened with a key
  laser(x, y, X, Y, o = {}) { this.add("laser", x, y, o.z, { X: this.c(X), Y: this.c(Y), on: 1.4, off: 1.4, phase: 0, high: 0.55, ...o }); return this; }
  vent(x, y, o = {}) { this.add("vent", x, y, o.z, { on: 1, off: 1.6, phase: 0, ...o }); return this; }
  tesla(x, y, o = {}) { this.add("tesla", x, y, o.z, { r: 2, on: 0.8, off: 1.8, phase: 0, ...o }); return this; }
  crusher(x, y, w, d, z, o = {}) { this.ents.push({ kind: "crusher", x, y, z, w, d, lift: 2.5, phase: 0, period: 2.6, mat: "hazard", ...o }); this.id("hazard"); return this; }
  glitch(x, y, path, o = {}) { this.add("glitch", x, y, o.z, { path: [[0, 0], ...path], speed: 3, ...o }); return this; }
  rain(x, y, w, d, o = {}) { this.ents.push({ kind: "rain", x, y, w, d, every: 1.1, ...o }); return this; }
  hole(x, y, o = {}) { this.add("hole", x, y, o.z, { r: 3.2, pull: 3, ...o }); return this; }
  port(a, x, y, z) { this.add("port", x, y, z, { id: a }); return this; } // two ports with the same id belong together
  portal(x, y, to, z) { this.add("portal", x, y, z, { to }); return this; }
  check(x, y, z) { this.add("check", x, y, z); return this; }
  sign(x, y, text, z) { this.add("sign", x, y, z, { text }); return this; }
  pip(x, y, lines, z) { this.add("pip", x, y, z, { lines }); return this; }
  // A wall that looks solid but breaks when shot. Behind it is usually a secret
  crack(x, y, w, d, z, h, m = this.Wl) { this.cut(x, y, w, d, z, z + h); this.ents.push({ kind: "crack", x, y, z, w, d, h, mat: m }); this.id(m); return this; }
  secret(x, y, w, d, name = "") { this.secrets.push({ x, y, w, d, name }); return this; }
  // Enemies that appear when the player walks into the area; the gates with this id open when all are gone
  arena(id, x, y, w, d, waves, o = {}) { this.ents.push({ kind: "arena", id, x, y, w, d, waves, ...o }); return this; }
  // The floor of danger that climbs: { from, to, speed, kind }
  rise(o) { this.rising = o; return this; }
  light(x, y, z, c, r = 4) { this.lights.push({ x: this.c(x), y: this.c(y), z, c, r }); return this; }
  // The boss waits here. The gate "boss" closes when the player comes within r cells. The way in counts as the goal for the level checker
  boss(type, x, y, r = 8, z) { this.goal = this.add("boss", x, y, z, { type, r }); return this; }
  // Scenery. Solid unless soft is set
  prop(name, x, y, o = {}) { const e = { kind: "prop", name, x: this.c(x), y: this.c(y), z: o.z, soft: o.soft, tint: o.tint }; this.scenery.push(e); if (o.z === undefined) this.todo.push(e); return this; }
  dress(name, list, o) { for (const [x, y, z] of list) this.prop(name, x, y, { ...o, ...(z !== undefined && { z }) }); return this; }

  top(x, y, from = this.h - 1) { x = Math.floor(x); y = Math.floor(y); if (x < 0 || y < 0 || x >= this.w || y >= this.d) return 0; for (let k = from; k >= 0; k--) if (this.mat[x + this.w * (y + this.d * k)]) return (k + 1) / 2; return 0; }
  // Panels of the second material let into large floors, in blocks of a few cells
  panels() {
    const { w, d, h } = this, a = this.id(this.F), b = this.id(this.G), seed = this.meta.seed || 7, hash = (x, y) => { const s = Math.sin(x * 12.9898 + y * 78.233 + seed) * 43758.5453; return s - Math.floor(s); }, at = (x, y, k) => (x < 0 || y < 0 || x >= w || y >= d ? 0 : this.mat[x + w * (y + d * k)]);
    if (a === b) return; const swap = [];
    for (let y = 1; y < d - 1; y++) for (let x = 1; x < w - 1; x++) {
      const q = Math.floor(x / 4), v = Math.floor(y / 4), r = hash(q, v), ix = x - q * 4, iy = y - v * 4; if (r > 0.3) continue; const W = 1 + Math.floor(hash(q + 40, v) * 3), D = 1 + Math.floor(hash(q, v + 40) * 3); if (ix >= W || iy >= D) continue;
      for (let k = h - 1; k > 0; k--) { const m = at(x, y, k); if (!m) continue; if ((m !== a && m !== b) || this.shape[x + w * (y + d * k)]) break; let ok = true; for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (at(x + i, y + j, k) !== m || (k + 1 < h && at(x + i, y + j, k + 1))) ok = false; if (ok) swap.push([x + w * (y + d * k), m === a ? b : a]); break; }
    }
    for (const [i, m] of swap) this.mat[i] = m;
  }
  // Parts of the computer far below, half lost in the haze. Only to look at: nobody can stand there
  depths() {
    const { w, d } = this, r = rng((this.meta.seed || 7) + 99), h = 9, mat = new Uint8Array(w * d * h), shape = new Uint8Array(w * d * h), free = new Uint8Array(w * d), mats = [this.id(this.Wl), this.id(this.F), this.id(this.G)];
    for (let y = 0; y < d; y++) for (let x = 0; x < w; x++) { let ok = 1; for (let k = 0; k < 6 && ok; k++) if (this.mat[x + w * (y + d * k)]) ok = 0; free[x + w * y] = ok; }
    for (let n = 0; n < (w * d) / 26; n++) { const W = 1 + (r() * 5 | 0), D = 1 + (r() * 5 | 0), X = r() * w | 0, Y = r() * d | 0, H = 3 + (r() * r() * 6 | 0), m = mats[r() < 0.6 ? 0 : r() < 0.7 ? 1 : 2]; for (let y = Y; y < Y + D && y < d; y++) for (let x = X; x < X + W && x < w; x++) if (free[x + w * y]) for (let k = 0; k < H; k++) mat[x + w * (y + d * k)] = m; }
    return { w, d, h, mat, shape, palette: this.palette, oz: -4 };
  }
  finish() {
    const deep = this.meta.deep === false ? null : this.depths(); if (!this.meta.plain) this.panels();
    for (const e of this.todo) if (e.kind === "prop") e.z = this.top(e.x, e.y);
    for (const p of this.scenery) { const box = this.props[p.name]?.box; if (box && !p.soft) { const b = { x0: p.x - box[0] / 2, x1: p.x + box[0] / 2, y0: p.y - box[1] / 2, y1: p.y + box[1] / 2, z0: p.z, z1: p.z + box[2] / 32, prop: p, thin: Math.min(box[0], box[1]) < 0.7 }; this.boxes.push(b); } }
    for (const e of this.todo) if (e.kind !== "prop") { let z = this.top(e.x, e.y); for (const b of this.boxes) if (e.x > b.x0 && e.x < b.x1 && e.y > b.y0 && e.y < b.y1) z = Math.max(z, b.z1); e.z = z + (e.lift || 0); }
    const { w, d, h, mat, shape, palette, liquids, boxes, scenery, ents, lights, disks, secrets, start, goal, rising, meta } = this;
    return { ...meta, w, d, h, mat, shape, palette, liquids, boxes, scenery, ents, lights, disks, secrets, start, goal, rising, deep, boss: goal?.kind === "boss" ? goal : null };
  }
}
export function build(meta, make, props) { const k = new Kit(meta, props); make(k); return k.finish(); }
