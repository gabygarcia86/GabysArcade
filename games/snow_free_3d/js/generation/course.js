// The endless mountain as pure math: how high the snow is at any place, and what stands on it.
// x is metres to the right, s is metres down the mountain. The same seed always gives the same mountain.
// Nothing here draws anything, so tests can run it in Node.
import { clamp, lerp, smooth, rng, makeNoise } from '../core/utils.js';
import { difficulty } from '../core/config.js';
import { ZONES, NUMBERS } from './zones.js';
import { RAMP_SHAPES } from '../gameplay/rampShapes.js';

export const SECTION = 64; // metres. Obstacles, ramps and terrain meshes all come in pieces of this length.
const STEP = 2; // metres between the stored heights of the middle line
const BLEND = 110; // metres over which one zone turns into the next
export const EDGE = 200; // the terrain reaches this far to both sides
const LIFT_SIDE = 15; // how far the chairlift runs outside the course

// How each thing on the mountain behaves when it's hit.
//   r: radius, h: height in metres. hit: big (a hard fall), small (a lighter one), burst (it breaks).
export const THINGS = {
  tree_spruce_a: { r: 0.62, h: 9, hit: 'big', shadow: 5 }, tree_spruce_b: { r: 0.75, h: 12, hit: 'big', shadow: 6 }, tree_fir_c: { r: 0.55, h: 6, hit: 'big', shadow: 4.2 },
  tree_young: { r: 0.42, h: 2.1, hit: 'small', shadow: 2 }, tree_dead: { r: 0.42, h: 7, hit: 'big', shadow: 1.6 },
  rock_boulder_a: { r: 1.45, h: 2.1, hit: 'big', shadow: 3.4 }, rock_boulder_b: { r: 2.1, h: 3.1, hit: 'big', shadow: 5 }, rock_slab: { r: 1.75, h: 1.2, hit: 'big', shadow: 4.6 },
  rock_small: { r: 0.62, h: 0.65, hit: 'small', shadow: 1.6 }, rock_spire: { r: 2.3, h: 10, hit: 'big', shadow: 6 },
  log_fallen: { r: 0.42, h: 0.72, half: 2.6, hit: 'small', shadow: 0 }, ice_blades: { r: 1.2, h: 2.4, hit: 'big', shadow: 3 }, ice_serac: { r: 3.4, h: 6, hit: 'big', shadow: 7 },
  snowman: { r: 0.62, h: 2.0, hit: 'burst', shadow: 1.5 }, sign_bigfoot: { r: 0.2, h: 2.2, hit: 'small', shadow: 0 }, gate_red: { r: 0.4, h: 1.7, hit: 'burst', shadow: 0 }, gate_blue: { r: 0.4, h: 1.7, hit: 'burst', shadow: 0 },
  fence_snow: { r: 0.25, h: 1.1, half: 1.8, hit: 'small', shadow: 0 }, lift_pylon: { r: 0.45, h: 11, hit: 'big', shadow: 1.6 }, cabin: { r: 4.0, h: 5, hit: 'big', shadow: 0 },
};
const BIG_TREES = { tree_spruce_a: 4, tree_spruce_b: 2, tree_fir_c: 4, tree_dead: 0.5 };

export class Course {
  constructor(seed) {
    this.seed = seed >>> 0;
    this.noise = makeNoise(this.seed);
    this.Y = [0]; this.G = []; this.C = [0]; // height, slope and middle line at every STEP
    this.zones = []; // { s0, id }
    this.zoneRng = rng(this.seed, 1);
    this.sections = new Map();
    this._zone(0);
    this._p = {}; this._ps = NaN;
  }

  // ---------------------------------------------------------------- Zones
  _zone(s) { // makes sure the zones reach past s
    const r = this.zoneRng, order = Object.keys(ZONES);
    while (!this.zones.length || this.zones[this.zones.length - 1].end < s + 1500) {
      const last = this.zones[this.zones.length - 1], n = this.zones.length;
      let id = ['forest', 'piste'][n];
      if (!id) {
        const w = {};
        for (const k of order) if (k !== last.id && k !== this.zones[n - 2].id) w[k] = k === 'lake' || k === 'canyon' ? 0.8 : k === 'forest' ? 0.6 : 1;
        id = r.weighted(w);
      }
      const s0 = last ? last.end : 0;
      this.zones.push({ id, s0, end: s0 + (ZONES[id].short ? r.range(260, 380) : n === 0 ? 620 : r.range(560, 980)) });
    }
  }
  zoneAt(s) { this._zone(s); let z = this.zones[0]; for (const q of this.zones) { if (q.s0 > s) break; z = q; } return z; }
  // The blended values of the zones around s. The result is reused, so read it at once.
  params(s) {
    if (s === this._ps) return this._p;
    this._zone(Math.max(0, s));
    let i = 0; while (i < this.zones.length - 1 && this.zones[i + 1].s0 <= s) i++;
    const z = this.zones[i], a = ZONES[z.id], next = this.zones[i + 1], b = ZONES[next.id], t = smooth(next.s0 - BLEND, next.s0, s), p = this._p;
    for (const k of NUMBERS) p[k] = lerp(a[k], b[k], t);
    p.rampRate = lerp(a.rampRate ?? 1, b.rampRate ?? 1, t); this._ps = s;
    return p;
  }

  // ---------------------------------------------------------------- The middle line
  _extend(i) {
    const n = this.noise;
    while (this.Y.length <= i + 2) {
      const k = this.Y.length, s = (k - 1) * STEP, p = this.params(s), d = difficulty(s);
      const start = smooth(0, 90, s); // the first metres are gentle
      let g = p.slope * (0.93 + 0.17 * d) + n(s / 210, 3.7) * 0.075 * start + n(s / 47, 9.1) * 0.10 * p.roll * start * smooth(60, 260, s);
      g = Math.max(0.05, g * (0.62 + 0.38 * start));
      this.G.push(g); this.Y.push(this.Y[k - 1] - g * STEP);
      this.C.push(n((s + STEP) / 330, 21.3) * 46 * smooth(60, 500, s) + n((s + STEP) / 140, 5.5) * 12 * smooth(60, 400, s));
    }
  }
  _line(arr, s) { // smooth curve through the stored points
    const f = Math.max(0, s) / STEP, i = Math.floor(f), t = f - i; this._extend(i + 1);
    const a = arr[Math.max(0, i - 1)], b = arr[i], c = arr[i + 1], d = arr[i + 2];
    return b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
  }
  center(s) { return this._line(this.C, s); }
  base(s) { return s < 0 ? this.Y[0] - s * 0.05 : this._line(this.Y, s); }

  // ---------------------------------------------------------------- Height
  // The snow itself, without the ramps standing on it.
  height(x, s) {
    let y = this._ground(x, s);
    const a = this._section(Math.floor(s / SECTION));
    for (const r of a.pads) y = this._pad(r, x, s, y);
    return y;
  }
  _pad(r, x, s, y) { // the ground under a ramp is a flat plane, so the model fits it exactly
    const ds = s - r.s, dx = Math.abs(x - r.x), L = r.shape.length;
    if (ds < -14 || ds > L + 16 || dx > r.shape.width / 2 + 14) return y;
    const k = smooth(-14, -3, ds) * (1 - smooth(L + 4, L + 16, ds)) * (1 - smooth(r.shape.width / 2 + 3, r.shape.width / 2 + 14, dx));
    return lerp(y, r.y - r.grade * ds, k);
  }
  _ground(x, s) {
    const n = this.noise, p = this.params(s), u = x - this.center(s), au = Math.abs(u), hw = p.width / 2, calm = smooth(0, 70, s);
    let y = this.base(s) + u * u * 0.0011 * calm;
    y += n(x / 74 + 7, s / 88) * 2.3 * p.roll * calm;
    y += (n(x / 23, s / 31 + 40) * 0.62 + n(x / 9.5 + 60, s / 12) * 0.15) * p.bumps * calm;
    const out = au - hw;
    if (out > 0) {
      y += p.bank * out * out / (out + 20) + n(x / 15, s / 17 + 90) * 1.1 * smooth(0, 14, out);
      if (p.cliff > 0.5) { // rock walls in uneven steps
        const wob = n(s / 38, Math.sign(u) * 13) * 9 + n(s / 11, Math.sign(u) * 31) * 2.5, e = out - 9 - wob, tall = p.cliff * (0.75 + 0.45 * n(s / 90, Math.sign(u) * 57));
        const rib = (1 - Math.abs(n(s / 13, x / 60 + 11))) ** 2 * 3.2 + (1 - Math.abs(n(s / 5.2, x / 30 + 23))) ** 2 * 1.1, f = e + rib - 2.2; // buttresses and gullies running down the wall
        y += tall * (0.30 * smooth(0, 3.2, f) + 0.27 * smooth(4.6, 7.8, f + n(s / 21, 17) * 1.6) + 0.20 * smooth(9.5, 12.5, f) + 0.23 * smooth(14, 19, f)) + smooth(0, 7, e) * n(x / 6, s / 6) * 1.5;
      }
      if (out > 12) { // fractal hills: ridges with smaller ridges on them, growing with the distance to the course
        const k = smooth(12, 58, out), a = 1 - Math.abs(n(x / 58 + 31, s / 64)), b = 1 - Math.abs(n(x / 25 + 57, s / 28 + a)), c = 1 - Math.abs(n(x / 10.5 + 83, s / 11.5 + b));
        y += k * ((a * a - 0.55) * 10.5 + (b * b - 0.55) * 4.4 * a + (c * c - 0.55) * 1.5 * b);
      }
      y += smooth(70, 170, out) * (16 + 26 * n(s / 160, u > 0 ? 71 : 83));
    }
    // Snow drifts: long on the way up, steep on the way down, so they throw the board into the air
    const a = this._section(Math.floor(s / SECTION)), b = this._section(Math.floor(s / SECTION) - 1), c = this._section(Math.floor(s / SECTION) + 1);
    for (const list of [a.mounds, b.mounds, c.mounds]) for (const m of list) {
      const ds = s - m.s, dx = (x - m.x) / m.w; if (Math.abs(dx) > 2.2 || ds < -m.l * 2.4 || ds > m.l * 1.6) continue;
      const t = ds < 0 ? ds / m.l : ds / (m.l * 0.55); y += m.h * Math.exp(-t * t - dx * dx);
    }
    return y;
  }
  // Snow plus ramps: what the board rides on. Returns the height and, in this.on, the ramp (or null).
  surface(x, s) {
    let y = this.height(x, s); this.on = null;
    const i = Math.floor(s / SECTION);
    for (const r of this._section(i).ramps) y = this._deck(r, x, s, y);
    if (s - i * SECTION < 24) for (const r of this._section(i - 1).ramps) y = this._deck(r, x, s, y);
    return y;
  }
  _deck(r, x, s, y) {
    const S = r.shape; if (Math.abs(x - r.x) > S.width / 2 + 0.25 || s < r.s - 0.5) return y;
    // The model leans with the slope: find the place on the deck that is above s.
    let a = (s - r.s) / r.cos; for (let i = 0; i < 3; i++) a = (s - r.s - S.height * clamp(a / S.length, 0, 1) ** S.curve * r.sin) / r.cos;
    if (a < 0 || a > S.length) return y;
    const h = S.height * (a / S.length) ** S.curve, top = r.y - a * r.sin + h * r.cos;
    if (top < y) return y;
    this.on = r; return top;
  }
  iceAt(x, s) { // 0 snow, 1 glassy ice
    const p = this.params(s); if (p.icy < 0.01) return 0;
    const u = Math.abs(x - this.center(s)), v = this.noise(x / 17 + 200, s / 24) * 0.5 + 0.5;
    return smooth(1 - p.icy, 1.12 - p.icy, v + 0.06) * (1 - smooth(p.width / 2 - 4, p.width / 2 + 5, u));
  }
  groomAt(x, s) { const p = this.params(s), u = Math.abs(x - this.center(s)); return p.groomed * (1 - smooth(p.width * 0.30, p.width * 0.36, u + this.noise(s / 20, 300) * 2)); }

  // ---------------------------------------------------------------- What stands on it
  // Two lines down the mountain that always stay free, so there is always a way through.
  safeLine(s, k = 0) {
    const p = this.params(s), hw = p.width / 2 - 5;
    return this.center(s) + hw * (k ? 0.72 * this.noise(s / 105, 140.5) - 0.3 * Math.sign(this.noise(0.5, 140)) : 0.78 * this.noise(s / 118 + 9, 120.5));
  }
  clearance(s) { return lerp(3.6, 2.5, difficulty(s)); }
  isSafe(x, s, r) { const c = this.clearance(s) + r; return Math.abs(x - this.safeLine(s)) > c && Math.abs(x - this.safeLine(s, 1)) > c * 0.8; }

  _section(i) { // shapes only: they change the height, so they must exist before anything is placed
    let a = this.sections.get(i); if (a) return a;
    a = { i, ramps: [], pads: [], mounds: [], things: null, tokens: null, chairs: null }; this.sections.set(i, a);
    if (i < 1) return a;
    const r = rng(this.seed, 1000 + i * 7), s0 = i * SECTION, p = this.params(s0 + 30), z = ZONES[this.zoneAt(s0 + 30).id], d = difficulty(s0), hw = p.width / 2;
    const drifts = p.icy > 0.6 ? 0 : r.chance(0.30 * p.roll + 0.10) ? r.int(1, 2) : 0;
    const wantRamp = i > 2 && r.chance((0.60 + 0.12 * d) * p.rampRate) && i % 2 === (this.seed & 1);
    if (wantRamp) {
      const w = { ...z.ramps }; if (w.mega) w.mega *= 0.35 + d; if (w.steep) w.steep *= 0.5 + d; if (s0 < 700) { delete w.mega; delete w.steep; }
      const kind = r.weighted(w), shape = RAMP_SHAPES[kind], s = s0 + r.range(16, SECTION - shape.length - 18), side = r.chance(0.7) ? this.safeLine(s) : this.center(s) + r.range(-0.6, 0.6) * (hw - shape.width);
      const x = clamp(side, this.center(s) - hw + shape.width / 2 + 3, this.center(s) + hw - shape.width / 2 - 3);
      const top = this._ground(x, s - 3), low = this._ground(x, s + shape.length + 6), grade = Math.max(0.08, (top - low) / (shape.length + 9)), y = top - grade * 3, len = Math.hypot(1, grade);
      const ramp = { kind, shape, x, s, y, grade, cos: 1 / len, sin: grade / len, id: i }; a.ramps.push(ramp); a.pads.push(ramp);
    }
    for (let k = 0; k < drifts; k++) {
      const m = { s: s0 + r.range(8, SECTION - 8), w: r.range(4, 9), l: r.range(5, 9), h: r.range(0.9, 1.9) * (0.8 + 0.4 * p.roll) }; m.x = this.center(m.s) + r.range(-0.8, 0.8) * hw;
      if (!a.ramps.some((q) => Math.abs(m.s - q.s - q.shape.length / 2) < q.shape.length / 2 + 22 && Math.abs(m.x - q.x) < q.shape.width / 2 + m.w * 2)) a.mounds.push(m);
    }
    return a;
  }

  // Everything in a section, ready to draw: things, tokens and chairlift parts.
  section(i) {
    const a = this._section(i); if (a.things) return a;
    a.things = []; a.tokens = []; a.chairs = null;
    const r = rng(this.seed, 5000 + i * 11), s0 = i * SECTION, z = ZONES[this.zoneAt(s0 + 30).id], d = difficulty(s0), ramps = [...(i > 0 ? this._section(i - 1).ramps : []), ...a.ramps, ...this._section(i + 1).ramps];
    const add = (type, x, s, o = {}) => {
      const t = THINGS[type], k = o.k ?? r.range(0.85, 1.2), it = { type, x, s, y: this.height(x, s), k, rot: o.rot ?? r() * 6.283, r: t.r * k, h: t.h * k, half: (t.half || 0) * k, hit: t.hit, on: !!o.on, id: i * 1000 + a.things.length };
      if (type.startsWith('rock') || type.startsWith('ice')) it.y -= 0.12 * k; if (o.tilt) it.tilt = o.tilt; a.things.push(it); return it;
    };
    // Keeps ramps, the way onto them and the landing free.
    const nearRamp = (x, s, m) => ramps.some((q) => s > q.s - 26 - m && s < q.s + q.shape.length + 46 + q.shape.height * 9 && Math.abs(x - q.x) < q.shape.width / 2 + 2 + m);
    const free = (x, s, m, gap) => !nearRamp(x, s, m) && !a.things.some((t) => (t.x - x) ** 2 + (t.s - s) ** 2 < (t.r + t.half + m + gap) ** 2);
    const place = (types, n, gap = 2.6) => {
      for (let k = 0, tries = 0; k < n && tries < n * 6; tries++) {
        const s = s0 + r() * SECTION, hw = this.params(s).width / 2, x = this.center(s) + r.range(-1, 1) * (hw + 1), type = typeof types === 'string' ? types : r.weighted(types), t = THINGS[type], m = t.r * 1.2 + (t.half || 0);
        if (!this.isSafe(x, s, m) || !free(x, s, m, gap)) continue;
        add(type, x, s, { on: true, rot: t.half ? r.range(-0.35, 0.35) + (r.chance(0.5) ? Math.PI : 0) : undefined }); k++;
      }
    };
    const p = { ...this.params(s0 + SECTION / 2) }, area = p.width * SECTION / 1000, start = smooth(110, 420, s0), dens = start * (0.42 + 1.05 * d), count = (v) => { const e = v * area * dens; return Math.floor(e) + (r() < e % 1 ? 1 : 0); };
    if (i >= 0) {
      // Now and then a formation instead of only chance: a wall with a gap, or gates to weave through
      if (s0 > 500 && r.chance(0.10 + 0.14 * d) && !ramps.some((q) => Math.abs(q.s - s0 - 32) < 70)) {
        if (r.chance(0.55)) {
          const s = s0 + r.range(18, 46), hw = this.params(s).width / 2, step = r.range(4.2, 5.4), kind = p.rocks > 1.5 ? { rock_boulder_a: 2, rock_small: 2 } : p.blades > 1 ? { ice_blades: 2, rock_small: 1 } : { tree_young: 3, tree_fir_c: 2 };
          for (let x = this.center(s) - hw + 3; x < this.center(s) + hw - 3; x += step) { const q = s + r.range(-1.6, 1.6), type = r.weighted(kind); if (r.chance(0.6 + 0.25 * d) && this.isSafe(x, q, THINGS[type].r * 1.2) && free(x, q, 1, 1)) add(type, x, q, { on: true }); }
        } else for (let k = 0; k < 4; k++) { const s = s0 + 6 + k * 15, x = this.safeLine(s) + (k % 2 ? 1 : -1) * (this.clearance(s) + 0.8); if (free(x, s, 0.5, 1)) add(k % 2 ? 'gate_blue' : 'gate_red', x, s, { on: true, k: 1, rot: 0 }); }
      }
      place({ ...BIG_TREES, tree_young: 3.5 }, count(p.trees), 2.4); place({ rock_small: 3, rock_boulder_a: 2.2, rock_slab: 1.2, rock_boulder_b: 0.5 + d }, count(p.rocks), 2.8); place('ice_blades', count(p.blades), 3); place('log_fallen', count(p.logs), 3);
      if (s0 > 250 && r.chance(0.13)) place('snowman', 1); if (s0 > 700 && r.chance(0.07)) { const s = s0 + 20, side = r.chance(0.5) ? 1 : -1; add('sign_bigfoot', this.center(s) + side * (this.params(s).width / 2 + 1), s, { k: 1.15, rot: r.range(-0.2, 0.2) }); }
      if (z.lift || r.chance(0.10)) for (let k = 0; k < 3; k++) if (r.chance(0.35)) { const s = s0 + 8 + k * 20, side = r.chance(0.5) ? 1 : -1; add('fence_snow', this.center(s) + side * (this.params(s).width / 2 + 2.2), s, { k: 1, rot: Math.PI / 2 + r.range(-0.15, 0.15) }); }
    }
    // Chairlift along the left side
    if (z.lift && i >= 0) { const s = s0 + 32, x = this.center(s) - this.params(s).width / 2 - LIFT_SIDE; a.chairs = { x, s, y: this.height(x, s) }; add('lift_pylon', x, s, { k: 1, rot: 0 }); }
    if (i > 3 && p.cliff < 5 && p.icy < 0.3 && r.chance(0.10)) { const s = s0 + r.range(12, 50), side = z.lift ? 1 : r.chance(0.5) ? 1 : -1, x = this.center(s) + side * (this.params(s).width / 2 + r.range(12, 20)); if (free(x, s, 4, 2)) add('cabin', x, s, { k: 1, rot: side * -Math.PI / 2 + r.range(-0.5, 0.5) }).y -= 0.9; }
    // The forest beside the course, thicker in clumps, thinner far out
    const nT = Math.round(p.forest * SECTION * 0.24 * 8);
    for (let k = 0; k < nT; k++) {
      const s = s0 + r() * SECTION, side = r.chance(0.5) ? 1 : -1, hw = this.params(s).width / 2, o = 1.5 + r() ** 1.7 * 112, x = this.center(s) + side * (hw + o); if (this.noise(x / 26, s / 26 + 500) * 0.8 + r() < 0.22 + o * 0.0022) continue;
      if (z.lift && side < 0 && Math.abs(o - LIFT_SIDE) < 5.5) continue;
      const g = Math.abs(this.height(x + 1, s) - this.height(x - 1, s)) / 2; if (g > 1.0 || !free(x, s, 0.7, 1)) continue;
      add(r.weighted({ ...BIG_TREES, tree_dead: 1, tree_young: 1 }), x, s, { k: r.range(0.75, 1.35) });
    }
    if (p.cliff > 5 || p.rocks > 1) for (let k = 0; k < 5; k++) { const s = s0 + r() * SECTION, side = r.chance(0.5) ? 1 : -1, x = this.center(s) + side * (this.params(s).width / 2 + r.range(4, 46)), type = p.icy > 0.2 ? r.pick(['ice_serac', 'ice_blades', 'rock_spire']) : r.pick(['rock_spire', 'rock_boulder_b', 'rock_boulder_b', 'rock_slab']); if (free(x, s, 2.5, 2)) add(type, x, s, { k: r.range(0.8, 1.5), tilt: r.range(-0.12, 0.12) }); }
    this._tokens(a, r, s0, d, free);
    return a;
  }

  _tokens(a, r, s0, d, free) {
    const put = (x, s, up = 1, kind = 'star') => a.tokens.push({ x, s, y: Math.max(this.surface(x, s) + up, this.height(x, s) + 0.9), kind, on: true, id: a.i * 100 + a.tokens.length });
    for (const q of a.ramps) { // an arc of tokens in the air behind the lip, where a jump at normal speed goes
      const S = q.shape, v = 21 + 9 * d, ang = Math.atan(S.height * S.curve / S.length) - Math.atan(q.grade), vy = v * Math.sin(ang), vs = v * Math.cos(ang), y0 = q.y - S.length * q.sin + S.height * q.cos, air = clamp(vy / 8.2 + 0.7, 0.7, 2);
      for (let k = 1; k <= 5; k++) { const t = air * k / 6, s = q.s + S.length + vs * t, y = y0 + vy * t - 8.2 * t * t + 1.0; if (y > this.height(q.x, s) + 1) a.tokens.push({ x: q.x, s, y, kind: k === 3 && S.height > 2 ? 'flake' : 'star', on: true, id: a.i * 100 + a.tokens.length }); }
    }
    if (a.i < 1) return;
    if (r.chance(0.62)) { // a line to follow
      const n = r.int(4, 8), s1 = s0 + r.range(4, 20), k = r.chance(0.35) ? 1 : 0, wave = r.chance(0.4) ? r.range(1, 2.2) : 0;
      for (let j = 0; j < n; j++) { const s = s1 + j * 5; put(this.safeLine(s, k) + Math.sin(j * 1.1) * wave, s); }
    }
    if (r.chance(0.30 + 0.2 * d)) { // a bold one, close beside something hard
      const near = a.things.filter((t) => t.on && t.hit !== 'burst' && !t.half);
      if (near.length) { const t = r.pick(near), side = r.chance(0.5) ? 1 : -1, x = t.x + side * (t.r + 1.5); if (!near.some((o) => o !== t && Math.hypot(o.x - x, o.s - t.s) < o.r + 1.3)) put(x, t.s, 1, r.chance(0.35) ? 'flake' : 'star'); }
    }
    for (const m of a.mounds) if (r.chance(0.5)) put(m.x, m.s + m.l * 0.9, 2.2);
  }
  forget(before) { for (const i of this.sections.keys()) if (i < before) this.sections.delete(i); }
}
Course.shadowOf = (t) => { const r = THINGS[t.type]?.shadow; return r ? r * t.k * 0.62 : 0; };
