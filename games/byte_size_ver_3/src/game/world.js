/*
 * The rules of a level without any pictures: solid shapes, everything that moves, hazards and zones.
 * It doesn't use three.js, so tests/ can play whole levels in Node with the same code as the game.
 *
 * Solids: t 0 box, 1 cylinder, 2 ramp (a box whose top climbs from y1 at the back to y2 at the front).
 * Local axes of a box: x = (cos yaw, -sin yaw), z = (sin yaw, cos yaw), the same as three.js rotation.y.
 */
const CELL = 8, TAU = Math.PI * 2;
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const smooth = (k) => k * k * (3 - 2 * k);
// 0..1..0 with a rest at both ends
export function pingpong(t, period, rest = 0.12) { const k = ((t / period) % 1 + 1) % 1, u = k < 0.5 ? k * 2 : 2 - k * 2; return smooth(clamp((u - rest) / (1 - rest * 2), 0, 1)); }
// Timed things: seconds on, then seconds off
export const cycle = (t, c) => { const all = c.on + c.off, k = (((t + (c.phase || 0) * all) % all) + all) % all; return { on: k < c.on, left: k < c.on ? c.on - k : all - k, k }; };

export class World {
  constructor(level) {
    this.level = level; this.t = 0; this.toggle = 0; this.toggleT = 0; this.switches = {}; this.events = []; this.grid = new Map(); this.moving = [];
    this.solids = level.solids.map((s, id) => ({ ...s, id, on: true, x0: s.x, z0: s.z, b0: s.y0, yaw0: s.yaw || 0, yaw: s.yaw || 0, dx: 0, dy: 0, dz: 0, da: 0, ghost: 0, sunk: 0, vs: 0 }));
    for (const s of this.solids) { this.turn(s); if (s.m || s.sw || s.gate || s.breaks) this.moving.push(s); else this.insert(s); }
    this.hazards = level.hazards.map((h, id) => ({ ...h, id, live: true, x0: h.x, y0: h.y, z0: h.z, warn: 0 }));
    this.zones = level.zones || [];
    this.step(0);
    for (const s of this.moving) s.dx = s.dy = s.dz = s.da = 0;
  }
  turn(s) { s.c = Math.cos(s.yaw); s.s = Math.sin(s.yaw); s.top = s.t === 2 ? Math.max(s.y1, s.y2) : s.y1; s.R = s.t === 1 ? s.r : Math.hypot(s.hw, s.hd); }
  insert(s) {
    for (let i = Math.floor((s.x - s.R) / CELL); i <= Math.floor((s.x + s.R) / CELL); i++) for (let k = Math.floor((s.z - s.R) / CELL); k <= Math.floor((s.z + s.R) / CELL); k++) { const key = i * 4096 + k; const l = this.grid.get(key); if (l) l.push(s); else this.grid.set(key, [s]); }
  }
  // Every active solid whose outline could be within r of a point. The list is reused by the next call
  near(x, z, r, out = this._near || (this._near = [])) {
    out.length = 0; const mark = (this._mark = (this._mark || 0) + 1);
    for (let i = Math.floor((x - r) / CELL); i <= Math.floor((x + r) / CELL); i++) for (let k = Math.floor((z - r) / CELL); k <= Math.floor((z + r) / CELL); k++) { const l = this.grid.get(i * 4096 + k); if (l) for (const s of l) if (s.mark !== mark) { s.mark = mark; if (s.on) out.push(s); } }
    for (const s of this.moving) if (s.on) { const d = s.R + r, a = s.x - x, b = s.z - z; if (a * a + b * b < d * d) out.push(s); }
    return out;
  }
  // Height of a solid's top under a point, or null when a circle of radius r there doesn't touch it
  topAt(s, x, z, r) {
    const dx = x - s.x, dz = z - s.z;
    if (s.t === 1) return dx * dx + dz * dz <= (s.r + r) * (s.r + r) ? s.y1 : null;
    const lx = dx * s.c - dz * s.s, lz = dx * s.s + dz * s.c, ax = Math.max(0, Math.abs(lx) - s.hw), az = Math.max(0, Math.abs(lz) - s.hd);
    if (ax * ax + az * az > r * r) return null;
    return s.t === 2 ? s.y1 + (s.y2 - s.y1) * clamp((lz + s.hd) / (2 * s.hd), 0, 1) : s.y1;
  }
  floorBelow(x, y, z, r = 0.1) { let best = null, on = null; for (const s of this.near(x, z, r)) { const h = this.topAt(s, x, z, r); if (h !== null && h <= y + 0.05 && (best === null || h > best)) { best = h; on = s; } } return on ? { y: best, s: on } : null; }
  // Distance to the first solid along a ray, or max. Boxes, cylinders and ramps (as boxes)
  ray(ox, oy, oz, dx, dy, dz, max, skip) {
    let best = max; this.hit = null;
    for (const s of this.near(ox + (dx * max) / 2, oz + (dz * max) / 2, max / 2 + 0.2)) {
      if (s.pass || s === skip) continue;
      let a = 0, b = best;
      const slab = (o, d, lo, hi) => { if (Math.abs(d) < 1e-7) { if (o < lo || o > hi) b = -1; return; } let p = (lo - o) / d, q = (hi - o) / d; if (p > q) [p, q] = [q, p]; if (p > a) a = p; if (q < b) b = q; };
      const lx = ox - s.x, lz = oz - s.z;
      slab(oy, dy, s.y0, s.t === 2 ? s.top : s.y1);
      if (s.t === 1) { const A = dx * dx + dz * dz, B = lx * dx + lz * dz, C = lx * lx + lz * lz - s.r * s.r; if (A < 1e-9) { if (C > 0) continue; } else { const D = B * B - A * C; if (D < 0) continue; const q = Math.sqrt(D); a = Math.max(a, (-B - q) / A); b = Math.min(b, (-B + q) / A); } }
      else { slab(lx * s.c - lz * s.s, dx * s.c - dz * s.s, -s.hw, s.hw); slab(lx * s.s + lz * s.c, dx * s.s + dz * s.c, -s.hd, s.hd); }
      if (a > b || a <= 0.0001 || a >= best) continue;
      if (s.t === 2) { let k = a, hit = -1; for (; k <= b; k += 0.15) { const h = this.topAt(s, ox + dx * k, oz + dz * k, 0.05); if (h !== null && oy + dy * k <= h) { hit = k; break; } } if (hit < 0 || hit >= best) continue; a = hit; }
      best = a; this.hit = s;
    }
    return best;
  }
  press(id, timer) { const w = this.switches[id]; this.switches[id] = { on: true, until: timer ? this.t + timer : Infinity }; if (!w?.on) this.events.push({ e: "switch", id }); }
  flip() { if (this.t - this.toggleT < 0.4 && this.toggleT) return; this.toggle ^= 1; this.toggleT = this.t; this.events.push({ e: "toggle" }); }
  break(s) { if (!s.on || s.broken) return; s.broken = true; s.on = false; this.events.push({ e: "break", s }); }
  // Stacked crates (over: the one underneath). How far a crate has to come down, because crates below it are gone
  gap(s) { let y = 0; for (let q = this.solids[s.over]; q; q = this.solids[q.over]) if (q.broken) y += q.y1 - q.y0; return y; }
  // The height of the crates that are still standing on this one
  above(s) { let y = 0; for (let q = s; (q = this.moving.find((o) => o.over === q.id)); ) if (!q.broken) y += q.y1 - q.y0; return y; }
  // Puts every stack down at once, for crates that were broken before the level opened
  settle() { for (const s of this.moving) if (s.over !== undefined) { s.sunk = this.gap(s); s.vs = 0; } this.step(0); }
  step(dt) {
    this.t += dt; const t = this.t, L = this.level;
    if (L.autoToggle && Math.floor(t / L.autoToggle) !== Math.floor((t - dt) / L.autoToggle)) { this.toggle ^= 1; this.events.push({ e: "toggle" }); }
    for (const id in this.switches) { const w = this.switches[id]; if (w.on && t >= w.until) { w.on = false; this.events.push({ e: "switchOff", id }); } }
    for (const s of this.moving) {
      const m = s.m, px = s.x, py = s.y1, pz = s.z, pa = s.yaw;
      let x = s.x0, y = 0, z = s.z0, a = s.yaw0, on = !s.broken;
      if (m) switch (m.k) {
        case "move": { const k = m.once ? (this.switches[m.once]?.on ? smooth(clamp((s.go = (s.go || 0) + dt) / m.period, 0, 1)) : ((s.go = 0), 0)) : pingpong(t + (m.phase || 0) * m.period, m.period, m.rest); x += m.x * k; y = m.y * k; z += m.z * k; break; }
        case "spin": a += t * m.speed; break;
        case "orbit": { const q = t * m.speed + (m.phase || 0) * TAU; if (m.flat) { x = m.cx + Math.cos(q) * m.r; z = m.cz + Math.sin(q) * m.r; } else { const f = Math.cos(q) * m.r; x = m.cx + m.ux * f; z = m.cz + m.uz * f; y = m.cy + Math.sin(q) * m.r - s.b0; } break; }
        case "blink": { const c = cycle(t, m); on = on && c.on; s.warn = c.on && c.left < 0.7 ? 1 : 0; s.soon = !c.on && c.left < 0.45 ? 1 : 0; break; }
        case "set": on = on && this.toggle === m.set; break;
        case "crumble": if (s.fall > 0) { s.fall += dt; if (s.fall > (m.delay || 0.75)) { on = false; if (s.on) this.events.push({ e: "crumble", s }); } if (s.fall > (m.delay || 0.75) + (m.back || 3)) s.fall = 0; } s.warn = s.fall > 0 ? 1 : 0; break;
        case "beat": { const n = Math.floor(t / m.beat) + (m.phase || 0), k = (t / m.beat) % 1; a += (n + smooth(clamp(k * 3, 0, 1))) * m.turn; break; } // clockwork: one tick per beat
        case "press": { const p = ((t / m.period + (m.phase || 0)) % 1 + 1) % 1; y = p < 0.55 ? 0 : p < 0.7 ? Math.sin(p * 200) * 0.05 : p < 0.76 ? -m.drop * ((p - 0.7) / 0.06) ** 2 : p < 0.86 ? -m.drop : -m.drop * (1 - (p - 0.86) / 0.14); s.falling = p >= 0.7 && p < 0.77; if (p >= 0.76 && !s.slam) { s.slam = true; this.events.push({ e: "crush", s }); } else if (p < 0.7) s.slam = false; break; }
      }
      if (s.over !== undefined && !s.broken) { const to = this.gap(s); if (s.sunk < to) { s.vs += 36 * dt; s.sunk += s.vs * dt; if (s.sunk >= to) { s.sunk = to; s.vs = 0; this.events.push({ e: "land", s }); } } }
      y -= s.sunk;
      if (s.sw) on = on && !!this.switches[s.sw]?.on;
      if (s.gate) on = on && !this.switches[s.gate]?.on;
      const h = s.y1 - s.y0, h2 = s.t === 2 ? s.y2 - s.y1 : 0;
      s.x = x; s.z = z; s.yaw = a; s.y0 = s.b0 + y; s.y1 = s.y0 + h; if (s.t === 2) s.y2 = s.y1 + h2;
      s.dx = x - px; s.dy = s.y1 - py; s.dz = z - pz; s.da = a - pa; s.on = on; this.turn(s);
    }
    for (const h of this.hazards) {
      if (h.on !== undefined) { const c = cycle(t, h); h.live = c.on; h.warn = !c.on && c.left < 0.8 ? 1 - c.left / 0.8 : 0; }
      if (h.k === "sweeper") h.yaw = (h.yaw0 || 0) + t * h.speed;
      if (h.k === "roller") { const k = pingpong(t + (h.phase || 0) * h.period, h.period, 0.02); h.x = h.x0 + h.mx * k; h.z = h.z0 + h.mz * k; }
      if (h.gate) h.live = h.live && !this.switches[h.gate]?.on;
    }
  }
  // The hazard that touches a body, or null
  hazardAt(b) {
    const mid = b.y + b.h / 2;
    for (const h of this.hazards) {
      if (!h.live) continue;
      const dx = b.x - h.x, dz = b.z - h.z;
      if (h.k === "laser") { const n = Math.hypot(h.bx, h.bz), ux = h.bx / n, uz = h.bz / n, along = dx * ux + dz * uz; if (along < -0.1 || along > n + 0.1) continue; const off = Math.abs(dx * uz - dz * ux); if (off < b.r + 0.02 && h.ys.some((y) => h.y + y > b.y + 0.05 && h.y + y < b.y + b.h - 0.1)) return h; }
      else if (h.k === "sweeper") { const c = Math.cos(h.yaw), s = Math.sin(h.yaw), arms = h.arms || 1; for (let i = 0; i < arms; i++) { const q = (i / arms) * TAU, ax = c * Math.cos(q) - s * Math.sin(q), az = -(s * Math.cos(q) + c * Math.sin(q)), along = dx * ax + dz * az; if (along > 0.3 && along < h.len + b.r && Math.abs(dx * az - dz * ax) < b.r + 0.18 && b.y < h.y + 0.75 && b.y + b.h > h.y + 0.25) return h; } }
      else if (h.k === "roller") { if (dx * dx + dz * dz < (b.r + h.r) ** 2 && Math.abs(mid - h.y - h.r) < h.r + b.h / 2 - 0.1) return h; }
      else { const c = Math.cos(h.yaw || 0), s = Math.sin(h.yaw || 0), lx = dx * c - dz * s, lz = dx * s + dz * c; if (Math.abs(lx) < h.hw + b.r * 0.5 && Math.abs(lz) < h.hd + b.r * 0.5 && b.y < h.y + (h.h ?? 0.5) && b.y + b.h > h.y - 0.1) return h; }
    }
    return null;
  }
}
// Lets the tests' robot try a jump many times from the same moment
World.prototype.save = function () { return { t: this.t, toggle: this.toggle, toggleT: this.toggleT, sw: JSON.parse(JSON.stringify(this.switches, (k, v) => (v === Infinity ? 1e9 : v))), m: this.moving.map((s) => [s.fall, s.go, s.broken, s.sunk, s.vs]) }; };
World.prototype.load = function (d) { this.t = d.t; this.toggle = d.toggle; this.toggleT = d.toggleT; this.switches = JSON.parse(JSON.stringify(d.sw)); this.moving.forEach((s, i) => { [s.fall, s.go, s.broken, s.sunk, s.vs] = d.m[i]; }); this.step(0); for (const s of this.moving) s.dx = s.dy = s.dz = s.da = 0; this.events.length = 0; };
