// The endless field, as pure functions of a place and a seed. The same place always gives the same answer,
// so nothing has to be stored when the player walks away. Used by the worker (whole chunks at a time) and by
// the game itself (the ground under the robot's feet).
import { clamp, hash2, makeNoise, rng, smooth, TAU, toHalf } from '../core/utils.js';
import { StonePathGenerator } from './StonePathGenerator.js';

// Places where the grass stands much higher: about one in every other square of `cell` metres, each with its own size,
// outline and height. tall: up to the robot's chest, giant: over its head. Heights are the average of the blades in metres.
const TALL = { cell: 46, chance: 0.56, giants: 0.36, tall: { radius: [4.5, 11.5], height: [0.92, 1.25] }, giant: { radius: [3.6, 7.5], height: [1.40, 1.90] } };
// Which flowers grow together in one part of the field. The numbers are the kinds in Plants.js
const MIXES = [[1, 5, 0], [0, 2, 0], [4, 0, 1], [2, 7, 0], [3, 1, 0], [0, 4, 5], [6, 0, 2], [3, 2, 7]];
export const FLOWERS = { daisy: 0, cornflower: 1, buttercup: 2, poppy: 3, cosmos: 4, lupine: 5, tulip: 6, dandelion: 7, sunflower: 8 };

export class WorldGenerator {
  constructor(seed) {
    this.seed = seed >>> 0;
    this.paths = new StonePathGenerator(this.seed);
    this.hills = makeNoise(this.seed + 1);
    this.swell = makeNoise(this.seed + 2);
    this.bumps = makeNoise(this.seed + 3);
    this.patch = makeNoise(this.seed + 4);
    this.warmth = makeNoise(this.seed + 5);
    this.bloom = makeNoise(this.seed + 6);
    this.woods = makeNoise(this.seed + 7);
    this.thickets = new Map(); // squares that were looked at
  }

  // Height of the ground. far: without the small bumps, for the coarse map
  height(x, z, d = this.paths.distance(x, z)) {
    const h = this.hills(x / 260, z / 260) * 6.2 + this.hills(x / 118 + 7, z / 118) * 2.3 + this.swell(x / 47, z / 47) * 0.62;
    const flat = smooth(-0.6, 2.4, d); // paths are trodden down a little
    return h + this.bumps(x / 9.5, z / 9.5) * 0.10 * (0.25 + 0.75 * flat) - (1 - smooth(-0.9, 0.7, d)) * 0.075;
  }
  // The patch of tall grass that belongs to a square, or null
  _thicket(cx, cz) {
    const key = cx * 65536 + cz;
    let t = this.thickets.get(key);
    if (t !== undefined) return t;
    const r = rng(hash2(this.seed + 41, cx, cz), 6);
    t = null;
    if (r.chance(TALL.chance)) { const o = r.chance(TALL.giants) ? TALL.giant : TALL.tall, R = r.range(...o.radius); t = { x: (cx + 0.5) * TALL.cell + r.range(-0.32, 0.32) * TALL.cell, z: (cz + 0.5) * TALL.cell + r.range(-0.32, 0.32) * TALL.cell, R, high: r.range(...o.height), long: r.range(0.75, 1.3), turn: r() * TAU }; }
    if (this.thickets.size > 3000) this.thickets.clear();
    this.thickets.set(key, t);
    return t;
  }
  // How much a place belongs to a patch of tall grass (0 to 1), and how tall that is
  thicket(x, z) {
    const cx = Math.floor(x / TALL.cell), cz = Math.floor(z / TALL.cell);
    let k = 0, high = 0;
    for (let j = cz - 1; j <= cz + 1; j++) for (let i = cx - 1; i <= cx + 1; i++) {
      const t = this._thicket(i, j);
      if (!t) continue;
      const dx = x - t.x, dz = z - t.z, far = dx * dx + dz * dz;
      if (far > t.R * t.R * 3.2) continue;
      const c = Math.cos(t.turn), s = Math.sin(t.turn), d = Math.hypot((dx * c + dz * s) / t.long, (dz * c - dx * s) * t.long) / t.R, m = smooth(1, 0.58, d * (1 + this.bumps(x / 6.5 + 50, z / 6.5) * 0.42));
      if (m > k) { k = m; high = t.high * (1 + this.bumps(x / 3.1, z / 3.1 + 70) * 0.20); }
    }
    return k > 0 ? { k, high } : null;
  }
  // Height of the grass in metres, 0 on a path: short, medium and wild patches, and here and there very tall ones.
  grass(x, z, d = this.paths.distance(x, z)) {
    const a = this.patch(x / 46, z / 46), b = this.patch(x / 17 + 31, z / 17), c = this.patch(x / 90 - 12, z / 90 + 5);
    let h = 0.20 + 0.19 * smooth(-0.45, 0.25, a + b * 0.35) + 0.22 * smooth(0.12, 0.62, a + b * 0.3) + 0.24 * smooth(0.18, 0.55, c + b * 0.25);
    h *= 1 + b * 0.16;
    const t = this.thicket(x, z);
    if (t && t.high > h) h += (t.high - h) * t.k;
    return h * smooth(-0.05, 1.1, d) + 0.05 * smooth(-0.35, 0.1, d);
  }
  dry(x, z) { return smooth(0.02, 0.62, this.warmth(x / 72, z / 72) + this.warmth(x / 21, z / 21) * 0.3); }
  flowers(x, z) { return smooth(0.10, 0.60, this.bloom(x / 36, z / 36) + this.bloom(x / 11, z / 11) * 0.35); }

  // Everything the player's feet need to know.
  at(x, z) {
    const path = this.paths.distance(x, z);
    return { path, height: this.height(x, z, path), grass: this.grass(x, z, path) };
  }
  // A grassy place near a path to begin at, facing the open field.
  start() {
    const r = rng(this.seed, 3);
    for (let i = 0; i < 400; i++) {
      const x = r.range(-160, 160), z = r.range(-160, 160), d = this.paths.distance(x, z);
      if (d > 5 && d < 11 && this.grass(x, z, d) > 0.24 && !this.thicket(x, z) && this.woods(x / 95, z / 95) < 0.05) return { x, z };
    }
    return { x: 0, z: 0 };
  }

  // One page of the map as 16-bit floats: ground height, metres to a path, grass height, dryness.
  page(px, pz, span, cells) {
    const out = new Uint16Array(cells * cells * 4), s = span / cells;
    for (let j = 0, k = 0; j < cells; j++) {
      for (let i = 0; i < cells; i++, k += 4) {
        const x = px * span + (i + 0.5) * s, z = pz * span + (j + 0.5) * s, d = this.paths.distance(x, z);
        out[k] = toHalf(this.height(x, z, d));
        out[k + 1] = toHalf(clamp(d, -4, 30));
        out[k + 2] = toHalf(this.grass(x, z, d));
        out[k + 3] = toHalf(this.dry(x, z));
      }
    }
    return out;
  }

  // What stands on one page, as lists of numbers: x, y, z (from the corner of the page), size, turn, tilt, kind, extra.
  near(px, pz, span) {
    const x0 = px * span, z0 = pz * span, r = rng(hash2(this.seed, px, pz), 1), lists = { stones: [], flowers: [], rocks: [], extras: [], golden: [] };
    const put = (list, x, z, sink, size, turn, tilt, kind, extra = 0, d) => list.push(x - x0, this.height(x, z, d) - sink, z - z0, size, turn, tilt, kind, extra);
    this.paths.stones(x0, z0, span, (x, z, size, turn, tilt, sink, kind) => put(lists.stones, x, z, 0.028 - sink, size, turn, tilt, kind));
    const flower = (x, z, kind, grow, d) => put(lists.flowers, x, z, 0.01, grow * clamp(0.55 + this.grass(x, z, d) * 1.35, 0.6, 1.5), r() * TAU, (r() - 0.5) * 0.75, kind, r(), d);
    for (let i = 0; i < 900; i++) { // flowers come in drifts of a few kinds
      const x = x0 + r() * span, z = z0 + r() * span, pick = r(), f = this.flowers(x, z);
      if (pick > 0.05 + f * 0.62) continue;
      const d = this.paths.distance(x, z);
      if (d < 0.35 || this.thicket(x, z)?.k > 0.25) continue;
      const zone = this.bloom(x / 64 + 90, z / 64) + (r() - 0.5) * 0.28, mix = MIXES[clamp(Math.floor((zone + 0.62) * 6.5), 0, MIXES.length - 1)], which = r();
      flower(x, z, mix[which < 0.62 ? 0 : which < 0.86 ? 1 : 2], r.range(0.75, 1.25), d);
    }
    for (const chance of [0.72, 0.34, 0.12]) { // and in small, dense patches
      if (!r.chance(chance)) continue;
      const cx = x0 + r.range(3, span - 3), cz = z0 + r.range(3, span - 3), R = r.range(0.8, 2.5), kind = Number(r.weighted({ 0: 3, 1: 3, 2: 2, 3: 3, 4: 3, 5: 3, 6: 3, 7: 1, 8: 1.6 })), friend = kind === 8 ? 0 : r.pick([0, 1, 2, 4, 7]), big = kind === 8, n = Math.round(R * R * (big ? 2.6 : 13) * r.range(0.7, 1.2)) + 7;
      for (let i = 0; i < n; i++) {
        const a = r() * TAU, q = R * Math.sqrt(r()) * r.range(0.75, 1.1), x = cx + Math.cos(a) * q, z = cz + Math.sin(a) * q, d = this.paths.distance(x, z), other = r.chance(big ? 0.4 : 0.14);
        if (d < 0.35 || this.thicket(x, z)?.k > 0.25) continue;
        flower(x, z, other ? friend : kind, r.range(0.85, 1.2) * (1.12 - 0.25 * (q / R)), d);
      }
    }
    for (let i = 0; i < 16; i++) {
      const x = x0 + r() * span, z = z0 + r() * span, d = this.paths.distance(x, z), beside = smooth(2.6, 0.5, d), pick = r();
      if (d < 0.3 || pick > 0.12 + beside * 0.75) continue;
      put(lists.rocks, x, z, 0.05, r.range(0.5, 1.15), r() * TAU, (r() - 0.5) * 0.3, r.chance(0.6) ? 0 : 1, 0, d);
    }
    if (r.chance(0.30)) this._lone(lists.extras, px, pz, span, r, put, 0, 0.9, 1.6); // a ring of mushrooms
    if (r.chance(0.05)) this._lone(lists.extras, px, pz, span, r, put, 1, 0.9, 1.25); // a log
    if (r.chance(0.42)) { // a golden tuft
      const x = x0 + r.range(3, span - 3), z = z0 + r.range(3, span - 3), d = this.paths.distance(x, z);
      if (d > 2.6) lists.golden.push(x - x0, this.height(x, z, d), z - z0);
    }
    return lists;
  }
  _lone(list, px, pz, span, r, put, kind, lo, hi) {
    const x = px * span + r.range(3, span - 3), z = pz * span + r.range(3, span - 3), d = this.paths.distance(x, z);
    if (d < 1.4) return;
    if (kind === 1) return put(list, x, z, 0.02, r.range(lo, hi), r() * TAU, 0, 1, 0, d);
    const n = r.int(4, 9), a0 = r() * TAU, R = r.range(0.25, 0.8);
    for (let i = 0; i < n; i++) {
      const a = a0 + (i / n) * TAU + r.range(-0.3, 0.3), q = R * r.range(0.7, 1.2);
      put(list, x + Math.cos(a) * q, z + Math.sin(a) * q, 0.0, r.range(lo, hi), r() * TAU, (r() - 0.5) * 0.35, 0, r());
    }
  }

  // Large things, which are seen from far away: trees, bushes and boulders. In groups, never on a path.
  far(px, pz, span) {
    const x0 = px * span, z0 = pz * span, r = rng(hash2(this.seed + 99, px, pz), 2), lists = { trees: [], boulders: [] }, taken = [];
    const free = (x, z, gap) => taken.every((t) => (t[0] - x) ** 2 + (t[1] - z) ** 2 > (gap + t[2]) ** 2);
    for (let i = 0; i < 330; i++) {
      const x = x0 + r() * span, z = z0 + r() * span, w = this.woods(x / 95, z / 95) + this.woods(x / 31, z / 31) * 0.25, pick = r(), kindPick = r(), size = r.range(0.72, 1.3), turn = r() * TAU;
      const chance = smooth(0.22, 0.62, w) * 0.72 + 0.012;
      if (pick > chance) continue;
      const kind = kindPick < 0.40 ? 0 : kindPick < 0.62 ? 1 : kindPick < 0.80 ? 2 : 3; // oak, birch, fir, bush
      const gap = kind === 3 ? 1.1 : 3.1, d = this.paths.distance(x, z);
      if (d < gap * 0.8 || !free(x, z, gap) || this._nearStart(x, z)) continue;
      taken.push([x, z, gap]);
      lists.trees.push(x - x0, this.height(x, z, d) - 0.05, z - z0, size, turn, 0, kind, r());
    }
    for (let i = 0; i < 26; i++) {
      const x = x0 + r() * span, z = z0 + r() * span, d = this.paths.distance(x, z), kind = r.weighted({ 2: 5, 3: 3, 4: 1.3 }), gap = [0.6, 0.9, 1.6][kind - 2], size = r.range(0.8, 1.25), turn = r() * TAU, tilt = (r() - 0.5) * 0.22;
      if (d < gap + 0.3 || !free(x, z, gap) || this._nearStart(x, z) || this.thicket(x, z)) continue; // nothing to bump into where it can't be seen
      taken.push([x, z, gap]);
      lists.boulders.push(x - x0, this.height(x, z, d) - gap * 0.10, z - z0, size, turn, tilt, Number(kind), 0);
    }
    return lists;
  }
  _nearStart(x, z) {
    this._start ??= this.start();
    return (this._start.x - x) ** 2 + (this._start.z - z) ** 2 < 49;
  }
}

// A whole chunk: its part of the map and everything that stands on it. Runs in the worker.
let made = null;
export function makeChunk({ key, far, px, pz, span, cells, seed }) {
  if (made?.seed !== seed) made = new WorldGenerator(seed);
  const raw = far ? made.far(px, pz, span) : made.near(px, pz, span), lists = {}, map = made.page(px, pz, span, cells);
  for (const name in raw) lists[name] = Float32Array.from(raw[name]);
  let low = Infinity, high = -Infinity;
  for (let i = 0; i <= 4; i++) for (let j = 0; j <= 4; j++) { const h = made.height((px + i / 4) * span, (pz + j / 4) * span); low = Math.min(low, h); high = Math.max(high, h); }
  return { key, far, px, pz, seed, map, lists, low, high };
}
