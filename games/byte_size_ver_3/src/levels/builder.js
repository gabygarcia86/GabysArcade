/*
 * The level builder. A level is written as a walk: platforms are placed one after another from a
 * cursor that remembers where it is and which way it looks. The result is plain data (solids, hazards,
 * zones, objects, enemies, props) that world.js simulates and stage.js draws.
 *
 *   b.p(gap, up, width, length, opts)   a platform, `gap` meters ahead and `up` meters higher
 *   P.r / P.l / P.f                     leave the platform to the right, left or front (turns the cursor)
 *   b.branch(P, side, fn)               a side path. The cursor comes back afterwards
 *
 * Positions on a platform are (u, v): u to the right, v forward, from its center, in meters.
 * Every platform remembers which one it's reached from, and tests/play_levels.mjs checks each step.
 */
import { REACH } from "../game/body.js";
const D = Math.PI / 180, seg = (x, z, bx, bz) => { const k = Math.max(0, Math.min(1, (x * bx + z * bz) / (bx * bx + bz * bz || 1))); return Math.hypot(x - bx * k, z - bz * k); };
export function random(seed) { let a = typeof seed === "number" ? seed : [...String(seed)].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619), 2166136261); return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
// Props a player bumps into: radius and height at scale 1, or half sizes of a box.
// An arch is a row of ramps along the prop's own x: [x, top, underside] points and a half width
export const SOLID_PROPS = {
  cable_bundle: { hw: 0.86, arch: [[-3.05, 0.26, 0], [-2.4, 0.5, 0], [-1.6, 0.86, 0.4], [-0.8, 1.6, 1.28], [-0.25, 2, 1.5], [0.25, 2, 1.28], [0.8, 1.6, 0.4], [1.6, 0.86, 0], [2.4, 0.5, 0], [3.05, 0.26, 0]] },
  capacitor: { r: 0.66, h: 2.45 }, capacitor_gold: { r: 0.48, h: 1.35 }, chip: { hw: 1.35, hd: 1.35, h: 0.62 }, resistor: { hw: 0.75, hd: 0.3, h: 0.85 }, coil: { r: 0.85, h: 0.75 }, led: { r: 0.36, h: 1.2 }, circuit_tree: { r: 0.32, h: 2 }, heatsink: { hw: 1.65, hd: 1.25, h: 2.05 }, usb_port: { hw: 1.55, hd: 0.95, h: 1.65 },
  ram_stick: { hw: 2.25, hd: 0.28, h: 2.25 }, ram_rgb: { hw: 2.25, hd: 0.28, h: 2.4 }, memory_tower: { hw: 1.15, hd: 1.15, h: 6.4 }, crystal: { r: 0.6, h: 2.2 }, crystal_teal: { r: 0.6, h: 2.2 }, poly_tree: { r: 0.3, h: 2 }, rgb_pole: { r: 0.25, h: 3 },
  clock_tower: { hw: 1.6, hd: 1.6, h: 11 }, cooler_tower: { hw: 1.45, hd: 1, h: 5.2 }, furnace: { hw: 1.15, hd: 0.95, h: 3.3 }, piston: { r: 0.85, h: 3.2 }, platter_stack: { r: 2.25, h: 3 }, server_rack: { hw: 1.05, hd: 0.8, h: 4.5 }, ssd: { hw: 1.35, hd: 0.85, h: 0.45 }, recycle_bin: { r: 0.85, h: 2 }, crt: { hw: 1, hd: 0.9, h: 2.1 },
  code_pillar: { hw: 0.75, hd: 0.75, h: 6.4 }, folder: { hw: 1.25, hd: 0.2, h: 1.9 }, primitives: { hw: 1.5, hd: 0.7, h: 1 }, giant_floppy: { hw: 1.95, hd: 0.18, h: 3.9 }, lamp: { r: 0.14, h: 2.6 }, pipe_stack: { hw: 0.95, hd: 0.4, h: 3.9 }, tape_reel: { hw: 1.3, hd: 0.4, h: 2.7 }, gpu_fan: { hw: 1.7, hd: 0.4, h: 3.5 }, cpu_tower: { hw: 5.4, hd: 5.4, h: 26 },
  // Shapes made of several parts: x and z from the middle of the prop, low = the underside (0 when left out)
  hologram: [{ r: 1.1, h: 0.26 }, { r: 0.85, h: 2.5 }], memory_arch: [{ x: -2, hw: 0.47, hd: 0.5, h: 3.6 }, { x: 2, hw: 0.47, hd: 0.5, h: 3.6 }, { hw: 2.6, hd: 0.6, low: 3.5, h: 4.3 }],
  easel: [{ z: 0.05, hw: 1.05, hd: 0.27, h: 2.8 }, { z: -0.5, hw: 0.12, hd: 0.32, h: 1.6 }], socket: [{ hw: 3, hd: 3, h: 0.5 }, { hw: 2.35, hd: 2.35, h: 0.81 }, { hw: 1.75, hd: 1.75, h: 1.11 }],
  data_cube: [{ hw: 0.58, hd: 0.58, low: -0.58, h: 0.58 }], glitch_shard: [{ x: 0.1, z: -0.2, hw: 0.85, hd: 0.45, h: 2.5 }], broken_window: [{ hw: 1.35, hd: 0.16, h: 2 }, { x: 1.62, z: -0.2, hw: 0.28, hd: 0.28, h: 0.4 }],
};
class Plat {
  constructor(b, s, w, l) { this.b = b; this.s = s; this.w = w; this.l = l; this.yaw = s.yaw || 0; this.x = s.x; this.z = s.z; this.y = s.y1; this.prev = b.last; this.side = b.side; this.n = b.plats.length; b.plats.push(this); }
  at(u, v) { const c = Math.cos(this.yaw), n = Math.sin(this.yaw); return [this.x - u * c + v * n, this.z + u * n + v * c]; }
  top(u, v) { return this.s.t === 2 ? this.s.y1 + (this.s.y2 - this.s.y1) * ((v + this.l / 2) / this.l) : this.y; }
  put(k, u = 0, v = 0, o = {}) { const [x, z] = this.at(u, v), e = { k, x, y: this.top(u, v) + (o.up || 0), z, yaw: this.yaw + (o.yaw || 0) * D, ...o.d }; this.b.objs.push(e); if (this.s.m && !o.free) { e.on = this.s.n; e.ox = x - this.s.x; e.oz = z - this.s.z; e.oy = e.y - this.s.y1; } return this; }
  solid(u, v, w, d, h, o = {}) { const [x, z] = this.at(u, v), y = this.top(u, v) + (o.up || 0); return this.b.box(x, y, z, w, d, h, this.yaw + (o.yaw || 0) * D, { wall: true, ...o }); }
  // ---- where the path goes next
  go(dir, off = 0) { const b = this.b, a = { f: 0, r: -90, l: 90, b: 180 }[dir] ?? +dir, yaw = this.yaw + a * D, q = a * D; const reach = this.s.t === 1 ? this.w / 2 : Math.min(this.w / 2 / Math.max(1e-6, Math.abs(Math.sin(q))), this.l / 2 / Math.max(1e-6, Math.abs(Math.cos(q)))); b.yaw = yaw; b.x = this.x + Math.sin(yaw) * reach - Math.cos(yaw) * off; b.z = this.z + Math.cos(yaw) * reach + Math.sin(yaw) * off; b.y = this.s.t === 2 && dir !== "b" ? this.s.y2 : this.y; b.last = this; return b; }
  get f() { return this.go("f"); } get r() { return this.go("r"); } get l_() { return this.go("l"); }
  // ---- things to collect
  byte(u, v, up = 0.75) { return this.put("byte", u, v, { up }); }
  bytes(n = 5, o = {}) { // a line along the platform, or o.ring, o.x (across), o.up
    for (let i = 0; i < n; i++) { const k = n > 1 ? i / (n - 1) - 0.5 : 0; if (o.ring) { const a = (i / n) * Math.PI * 2; this.byte((o.u || 0) + Math.cos(a) * o.ring, (o.v || 0) + Math.sin(a) * o.ring, o.up); } else if (o.x) this.byte((o.u || 0) + k * (o.len || this.w - 1.6), o.v || 0, o.up); else this.byte(o.u || 0, (o.v || 0) + k * (o.len || this.l - 1.6), o.up); }
    return this;
  }
  disk(u, v, up = 0.9) { this.b.disks++; return this.put("disk", u, v, { up, d: { n: this.b.disks - 1, plat: this.n } }); }
  item(k, u = 0, v = 0, up = 0.8) { return this.put(k, u, v, { up, d: { plat: this.n } }); }
  // ---- things to use
  checkpoint(u = 0, v = 0) { return this.put("checkpoint", u, v, { d: { n: this.b.checks++ } }); }
  goal(u = 0, v = 0) { this.b.goal = this; return this.put("goal", u, v); }
  exit(u = 0, v = 0, d = {}) { return this.put("exit", u, v, { d }); }
  hint(text, u = 0, v = 0, yaw = 180) { return this.put("terminal", u, v, { yaw, d: { text } }); }
  switch(id, u = 0, v = 0, timer = 0) { return this.put("switch", u, v, { d: { id, timer } }); }
  flipper(u = 0, v = 0) { return this.put("flipper", u, v); }
  warp(to, u = 0, v = 0) { return this.put("warp", u, v, { d: { to, plat: this.n } }); }
  spring(u = 0, v = 0, power = 17) { const [x, z] = this.at(u, v), y = this.top(u, v); this.b.solids.push({ t: 1, x, z, r: 0.6, y0: y, y1: y + 0.36, spring: power, look: null, n: this.b.solids.length }); return this.put("spring", u, v, { d: { solid: this.b.solids.length - 1, power } }); }
  fan(u = 0, v = 0, h = 7, o = {}) { const [x, z] = this.at(u, v), y = this.top(u, v); this.b.zones.push({ k: "fan", x, y, z, r: o.r || 1.6, h, sw: o.sw }); return this.put("fan", u, v, { d: { h, sw: o.sw, r: o.r || 1.6 } }); }
  crate(u = 0, v = 0, n = 1, o = {}) { let over; for (let i = 0; i < n; i++) { const s = this.solid(u, v, 1, 1, 0.95, { up: i * 0.95, yaw: o.yaw ?? (i * 13) % 20, breaks: 1, look: null }); s.over = over; over = s.n; this.put("crate", u, v, { up: i * 0.95, yaw: o.yaw ?? (i * 13) % 20, d: { solid: s.n, gives: o.gives || "bytes" } }); } return this; }
  crack(u, v, yaw = 0, o = {}) { const w = o.w || 1, s = this.solid(u, v, 2 * w, 0.5, 2.4 * (o.h || 1), { yaw, breaks: 3, look: null }); return this.put("crack", u, v, { yaw, d: { solid: s.n, w, h: 1.2 * (o.h || 1) } }); }
  gate(id, u, v, w = 3, o = {}) { const s = this.solid(u, v, w, 0.4, o.h || 3, { yaw: o.yaw || 0, gate: id, look: null }); return this.put("gate", u, v, { yaw: o.yaw || 0, d: { solid: s.n, w, h: o.h || 3 } }); }
  wall(u, v, w, d, h = 2.6, o = {}) { this.solid(u, v, w, d, h, o); return this; }
  // ---- trouble
  haz(k, u, v, o) { const [x, z] = this.at(u, v); this.b.hazards.push({ k, x, y: this.top(u, v) + (o.up || 0), z, yaw: this.yaw + (o.yaw || 0) * D, dmg: 1, ...o }); return this; }
  laser(u, v, u2, v2, o = {}) { const [x, z] = this.at(u, v), [x2, z2] = this.at(u2, v2); this.b.hazards.push({ k: "laser", x, z, y: this.top(u, v), bx: x2 - x, bz: z2 - z, ys: o.ys || [0.55], dmg: 1, ...o }); for (const [px, pz] of [[x, z], [x2, z2]]) this.b.solids.push({ t: 1, x: px, z: pz, y0: this.top(u, v), y1: this.top(u, v) + 1.9, r: 0.24, look: null, prop: "laser_post", n: this.b.solids.length }); return this; }
  sweeper(u = 0, v = 0, o = {}) { return this.haz("sweeper", u, v, { len: 4.8, speed: 1.2, arms: 1, ...o }).solid(u, v, 0.7, 0.7, 0.9, { look: null }) && this; }
  zap(u, v, w, d, o = {}) { return this.haz("zap", u, v, { hw: w / 2, hd: d / 2, h: 0.7, on: 1.5, off: 1.9, ...o }); }
  spikes(u, v, w, d) { return this.haz("spikes", u, v, { hw: w / 2, hd: d / 2, h: 0.55 }); }
  roller(u, v, mu, mv, o = {}) { const [x, z] = this.at(u, v), [x2, z2] = this.at(u + mu, v + mv); this.b.hazards.push({ k: "roller", x, z, y: this.top(u, v), mx: x2 - x, mz: z2 - z, r: 0.75, period: 3, dmg: 1, ...o }); return this; }
  crusher(u, v, o = {}) { const s = this.solid(u, v, 2.4, 2.4, 2.6, { up: o.drop || 3.4, look: null, m: { k: "press", period: o.period || 3.2, phase: o.phase || 0, drop: (o.drop || 3.4) - 0.02 } }); return this.put("crusher", u, v, { up: o.drop || 3.4, d: { solid: s.n } }); }
  foe(k, u = 0, v = 0, o = {}) { const [x, z] = this.at(u, v); this.b.foes.push({ k, x, y: this.top(u, v), z, home: this.n, ...o }); return this; }
  prop(k, u, v, o = {}) { const [x, z] = this.at(u, v), s = o.s || 1, y = this.top(u, v) + (o.up || 0), yaw = this.yaw + (o.yaw || 0) * D; this.b.props.push({ k, x, y, z, yaw, s }); const c = SOLID_PROPS[k]; if (!c || o.ghost) return this;
    const cs = Math.cos(yaw), sn = Math.sin(yaw), add = (q) => this.b.solids.push({ yaw, ...q, look: null, prop: k, n: this.b.solids.length });
    if (c.arch) for (let i = 1; i < c.arch.length; i++) { const [a, t1, low] = c.arch[i - 1], [e, t2] = c.arch[i], m = ((a + e) / 2) * s; add({ t: 2, x: x + cs * m, z: z - sn * m, yaw: yaw + Math.PI / 2, y0: y + low * s, y1: y + t1 * s, y2: y + t2 * s, hw: c.hw * s, hd: ((e - a) / 2) * s }); }
    else for (const q of Array.isArray(c) ? c : [c]) { const a = (q.x || 0) * s, e = (q.z || 0) * s, at = { x: x + cs * a + sn * e, z: z - sn * a + cs * e, y0: y + (q.low || 0) * s, y1: y + q.h * s }; add(q.r ? { t: 1, r: q.r * s, ...at } : { t: 0, hw: q.hw * s, hd: q.hd * s, ...at }); }
    return this; }
  // The same prop at the platform's corners or along both edges
  corners(k, o = {}) { const e = o.in ?? 0.9; for (const [a, c] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) if (!o.only || o.only.includes(`${a}${c}`)) this.prop(k, a * (this.w / 2 - e), c * (this.l / 2 - e), { ...o, yaw: (o.yaw || 0) + (a > 0 ? 0 : 180) }); return this; }
  edges(k, n, o = {}) { const e = o.in ?? 0.8; for (let i = 0; i < n; i++) for (const a of o.one ? [o.one] : [-1, 1]) this.prop(k, a * (this.w / 2 - e), (n > 1 ? i / (n - 1) - 0.5 : 0) * (this.l - 2), { ...o, yaw: (o.yaw || 0) + (a > 0 ? -90 : 90) }); return this; }
  secret(name) { this.isSecret = true; const [x, z] = this.at(0, 0); this.b.secrets.push({ x, z, y: this.y, r: Math.max(this.w, this.l) / 2 + 0.5, name: name || "Secret area", n: this.b.secrets.length }); return this; }
}
export class Builder {
  constructor(o) { Object.assign(this, { area: "w1", music: "world1", x: 0, y: 0, z: 0, yaw: 0, thick: 3, arcs: true }, o); this.meta = o; this.solids = []; this.hazards = []; this.zones = []; this.objs = []; this.foes = []; this.props = []; this.plats = []; this.secrets = []; this.disks = 0; this.checks = 0; this.last = null; this.side = false; this.rnd = random(o.id || o.name); }
  add(s) { s.n = this.solids.length; this.solids.push(s); return s; }
  box(x, y, z, w, d, h, yaw = 0, o = {}) { const { m, sw, gate, breaks, look, slip, flow, tint, wall, pass, area } = o; return this.add({ t: 0, x, z, y0: y, y1: y + h, hw: w / 2, hd: d / 2, yaw, m, sw, gate, breaks, slip, flow, pass, look: look === null ? null : { k: h > 1.6 ? "block" : "slab", tint, wall, area, ...look } }); }
  move(f = 0, up = 0, side = 0) { this.x += Math.sin(this.yaw) * f - Math.cos(this.yaw) * side; this.z += Math.cos(this.yaw) * f + Math.sin(this.yaw) * side; this.y += up; return this; }
  turn(deg) { this.yaw += deg * D; return this; }
  // o: side (shift right), h (thickness), round, m (motion), sw / gate (switch id), slip, flow, tint, yaw (twist), look
  p(gap, up, w, l = w, o = {}) {
    const from = [this.x, this.y, this.z]; this.move(gap, up, o.side || 0);
    const h = o.h || (o.m || o.sw ? 0.5 : this.thick), cx = this.x + (Math.sin(this.yaw) * l) / 2, cz = this.z + (Math.cos(this.yaw) * l) / 2, yaw = this.yaw + (o.yaw || 0) * D;
    const look = o.look === null ? null : { k: o.round ? "disc" : h > 1.6 ? "block" : "slab", tint: o.tint, area: o.area, ...o.look }, base = { m: o.m, sw: o.sw, gate: o.gate, slip: o.slip, flow: o.flow, pass: o.pass };
    const s = this.add(o.round ? { t: 1, x: cx, z: cz, y0: this.y - h, y1: this.y, r: w / 2, yaw, look, ...base } : o.rise ? { t: 2, x: cx, z: cz, y0: Math.min(this.y, this.y + o.rise) - (o.h || 1), y1: this.y, y2: this.y + o.rise, hw: w / 2, hd: l / 2, yaw, look: look && { ...look, k: "ramp" }, ...base } : { t: 0, x: cx, z: cz, y0: this.y - h, y1: this.y, hw: w / 2, hd: l / 2, yaw, look, ...base });
    const P = new Plat(this, s, w, o.round ? w : l);
    if (o.yaw && !o.round) P.yaw = yaw;
    if (this.arcs && !o.noArc && !o.m && gap >= 2.4 && !this.side) { const n = gap > 4.6 ? 4 : 3; for (let i = 1; i <= n; i++) { const k = i / (n + 1); this.objs.push({ k: "byte", x: from[0] + (this.x - from[0]) * k, y: from[1] + up * k + 0.8 + Math.sin(k * Math.PI) * (gap > 4.6 ? 2.4 : 1.4), z: from[2] + (this.z - from[2]) * k }); } }
    this.move(l, o.rise || 0, -(o.side || 0) * (o.keep ? 0 : 1)); this.last = P; return P;
  }
  ramp(up, l, w = 4, o = {}) { return this.p(0, 0, w, l, { rise: up, ...o }); }
  // A platform that travels. to: [forward, up, right]. The cursor goes on from its far end
  mover(gap, up, w, l, to, period = 5, o = {}) { const [f, u, r] = to, y = this.yaw; const P = this.p(gap, up, w, l, { ...o, m: { k: "move", x: Math.sin(y) * f - Math.cos(y) * r, y: u, z: Math.cos(y) * f + Math.sin(y) * r, period, phase: o.phase || 0, rest: o.rest, once: o.once } }); this.move(f, u, r); return P; }
  spin(gap, up, len, w, speed = 0.7, o = {}) { const P = this.p(gap, up, w, len, { ...o, m: { k: "spin", speed } }); return P; }
  blink(gap, up, w, l, on = 2.2, off = 1.4, phase = 0, o = {}) { return this.p(gap, up, w, l, { ...o, m: { k: "blink", on, off, phase } }); }
  crumble(gap, up, w, l = w, o = {}) { return this.p(gap, up, w, l, { ...o, m: { k: "crumble", delay: o.delay, back: o.back } }); }
  set(n, gap, up, w, l = w, o = {}) { return this.p(gap, up, w, l, { ...o, tint: n ? "setB" : "setA", m: { k: "set", set: n } }); }
  // The body of a wheel's big gear, a little smaller than its teeth so nobody riding past underneath gets squeezed
  gear(x, y, z, yaw, r, flat) {
    const R = Math.min(r * 0.6, r - 1.65), h = r * 0.114, add = (q) => this.solids.push({ x, z, yaw, ...q, look: null, prop: "gear", n: this.solids.length }); if (flat) return add({ t: 1, r: r * 0.6, y0: y - h, y1: y + h });
    for (let i = 0; i < 8; i++) { const a = -1.125 + i * 0.28125, m = Math.max(Math.abs(a), Math.abs(a + 0.28125)); add({ t: 0, hw: h, hd: R * Math.sqrt(Math.max(0.03, 1 - m * m)), y0: y + R * Math.max(-1, a), y1: y + R * Math.min(1, a + 0.28125) }); }
  }
  // Platforms riding on a wheel. The cursor goes on from the far side
  wheel(gap, up, r, n, speed = 0.45, o = {}) { const w = o.w || 2.6, y = this.yaw, sx = Math.sin(y), sz = Math.cos(y); this.move(gap, up); const cx = this.x + sx * (r + w / 2), cz = this.z + sz * (r + w / 2), cy = this.y, keep = [this.x, this.y, this.z], prev = this.last; let first = null; for (let i = 0; i < n; i++) { const s = this.add({ t: 0, x: cx, z: cz, y0: cy - 0.5, y1: cy, hw: w / 2, hd: w / 2, yaw: y, look: { k: "slab", tint: o.tint }, m: { k: "orbit", cx, cz, cy, ux: sx, uz: sz, r, speed, phase: i / n, flat: o.flat } }); this.last = prev; const P = new Plat(this, s, w, w); P.x = cx; P.z = cz; P.y = cy; P.y = cy; P.wheel = true; if (i) P.skip = true; first ||= P; } if (o.hub !== false) { const gy = o.flat ? cy - 0.2 : cy + 0.25; this.props.push({ k: "gear", x: cx, y: gy, z: cz, yaw: y, s: r * 0.38, tilt: o.flat ? 0 : 1, spin: speed }); this.gear(cx, gy, cz, y, r, o.flat); } [this.x, this.y, this.z] = keep; this.move(2 * r + w); this.last = first; return first; }
  // Steps that climb. o.turn: degrees per step, for a spiral
  stairs(n, rise = 1.3, run = 1.6, w = 3, l = 2.6, o = {}) { let P; for (let i = 0; i < n; i++) { if (o.turn && i) this.turn(o.turn); P = this.p(run, rise, w, l, { h: o.h || 1.2, noArc: true, ...o, side: 0 }); if (o.bytes) P.byte(0, 0); } return P; }
  branch(P, dir, fn, off = 0) { const keep = [this.x, this.y, this.z, this.yaw, this.last, this.side]; P.go(dir, off); this.side = true; fn(this); [this.x, this.y, this.z, this.yaw, this.last, this.side] = keep; return P; }
  // Scenery that isn't on a platform. Positions are in the world
  scenery(k, x, y, z, s = 1, yaw = 0, o = {}) { this.props.push({ k, x, y, z, s, yaw: yaw * D, loose: 1, ...o }); return this; }
  // Bytes that landed inside scenery or a crate slide out sideways, so every one can be seen
  clearBytes() {
    const near = 0.42, S = this.solids.filter((s) => (s.prop || s.breaks) && !s.m); for (const o of this.objs) if (o.k === "byte" && o.on === undefined) for (let i = 0; i < 3; i++) for (const s of S) {
      if (o.y - 0.25 >= Math.max(s.y1, s.y2 ?? s.y1) || o.y + 0.25 <= s.y0) continue; const dx = o.x - s.x, dz = o.z - s.z;
      if (s.t === 1) { const d = Math.hypot(dx, dz), k = s.r + near; if (d < k - 0.001 && d > 0.01) { o.x = s.x + (dx / d) * k; o.z = s.z + (dz / d) * k; } continue; }
      const c = Math.cos(s.yaw), n = Math.sin(s.yaw), u = dx * c - dz * n, v = dx * n + dz * c, a = s.hw + near - Math.abs(u), e = s.hd + near - Math.abs(v); if (a <= 0.001 || e <= 0.001) continue;
      const U = a < e ? Math.sign(u || 1) * (s.hw + near) : u, V = a < e ? v : Math.sign(v || 1) * (s.hd + near); o.x = s.x + c * U + n * V; o.z = s.z - n * U + c * V;
    }
  }
  // Armor only comes back with a shield, so every part of a level between two checkpoints gets one if there is a free spot of
  // a platform in its middle. They go to the end of the list: the numbers of the other objects must not change
  addShields() {
    if (this.meta.boss || this.meta.hub || (this.meta.bonus && !this.meta.matrix)) return; const main = this.plats.filter((P) => !P.side && !P.skip), has = (P, k) => this.objs.some((o) => o.k === k && Math.abs(o.y - P.y) < 2.5 && Math.hypot(o.x - P.x, o.z - P.z) < Math.max(P.w, P.l) * 0.6), parts = [[]];
    for (const P of main) { if (has(P, "checkpoint")) parts.push([]); parts.at(-1).push(P); }
    parts.slice(1).forEach((l) => {
      if (l.some((P) => has(P, "shield"))) return; const mid = (l.length - 1) * 0.45, order = l.map((P, i) => [P, Math.abs(i - mid) + (P.w * P.l < 30 ? 1.5 : 0)]).sort((a, b) => a[1] - b[1]);
      for (const [P] of order) { const at = this.freeSpot(P); if (at) { P.item("shield", ...at); return; } }
    });
  }
  freeSpot(P) {
    const s = P.s; if (s.m || s.sw || s.gate || s.breaks || s.t === 2 || s.flow || s.slip || Math.min(P.w, P.l) < 3.6) return null; const list = [], a = P.w / 2 - 1.1, e = P.l / 2 - 1.1; for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) if (i || j) list.push([(a * i) / 2, (e * j) / 2]);
    list.sort((p, q) => Math.abs(Math.hypot(...p) - 2.2) - Math.abs(Math.hypot(...q) - 2.2)); if (s.t === 1) for (const p of list) if (Math.hypot(...p) > s.r - 1) p[0] = NaN;
    return list.find(([u, v]) => {
      if (isNaN(u)) return false; const [x, z] = P.at(u, v), y = P.y, near = (o, r) => Math.hypot(o.x - x, o.z - z) < r;
      if (this.objs.some((o) => Math.abs(o.y - y) < 4 && near(o, o.k === "byte" ? 0.9 : 1.7)) || this.foes.some((f) => Math.abs(f.y - y) < 3 && near(f, 1.1)) || this.zones.some((q) => near(q, (q.r || 2) + 1))) return false;
      if (this.hazards.some((h) => Math.abs(h.y - y) < 4 && (near(h, 1.5 + (h.r || 0) + (h.len || 0) + Math.hypot(h.hw || 0, h.hd || 0)) || (h.bx !== undefined && seg(x - h.x, z - h.z, h.bx, h.bz) < 1.5) || (h.mx !== undefined && seg(x - h.x, z - h.z, h.mx, h.mz) < 1.8)))) return false;
      return !this.solids.some((q) => q !== s && q.y0 < y + 2 && Math.max(q.y1, q.y2 ?? q.y1) > y + 0.05 && near(q, 0.8 + (q.t === 1 ? q.r : Math.hypot(q.hw, q.hd))));
    });
  }
  done() {
    this.clearBytes(); this.addShields();
    const start = this.plats[0], [sx, sz] = start.at(0, -start.l / 2 + 1.6), m = this.meta;
    let lo = Infinity, x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity, hi = -Infinity;
    for (const s of this.solids) { const R = s.t === 1 ? s.r : Math.hypot(s.hw, s.hd); lo = Math.min(lo, s.y1); hi = Math.max(hi, s.y1); x0 = Math.min(x0, s.x - R); x1 = Math.max(x1, s.x + R); z0 = Math.min(z0, s.z - R); z1 = Math.max(z1, s.z + R); }
    return { ...m, area: this.area, music: this.music, spawn: { x: m.spawnAt?.[0] ?? sx, y: start.y, z: m.spawnAt?.[1] ?? sz, yaw: start.yaw }, solids: this.solids, hazards: this.hazards, zones: this.zones, objs: this.objs, foes: this.foes, props: this.props, secrets: this.secrets, bounds: { x0, x1, z0, z1, lo, hi }, seaY: lo - (m.depth || 14), disks: this.disks, checks: this.checks, plats: this.plats.map((P) => ({ n: P.n, s: P.s.n, x: P.x, y: P.y, z: P.z, w: P.w, l: P.l, yaw: P.yaw, round: P.s.t === 1, prev: P.prev?.n ?? -1, side: P.side, skip: P.skip, secret: P.isSecret })), goal: this.goal?.n ?? -1 };
  }
}
export { REACH };
