// Endless stone paths. A path is the line where a slow noise crosses zero: it winds, never ends, and needs
// no memory of what was made before. Two such networks lie over each other, so paths cross and fork.
import { clamp, hash2, lerp, makeNoise, smooth, TAU } from '../core/utils.js';

const MAIN = 1 / 118, SIDE = 1 / 83; // how often the two networks wind
const STEP = 0.8; // metres, for measuring how steep the noise is

export class StonePathGenerator {
  constructor(seed) {
    this.seed = seed;
    this.main = makeNoise(seed + 11);
    this.side = makeNoise(seed + 12);
    this.bend = makeNoise(seed + 13);
    this.wide = makeNoise(seed + 14);
  }
  _line(noise, x, z, f) {
    const v = noise(x * f, z * f), dx = noise((x + STEP) * f, z * f) - v, dz = noise(x * f, (z + STEP) * f) - v;
    return Math.abs(v) / Math.max(Math.hypot(dx, dz) / STEP, f * 0.42);
  }
  // Metres to the edge of the nearest path. Negative on the path itself.
  distance(x, z) {
    const bx = this.bend(x / 27, z / 27) * 3.2, bz = this.bend(z / 27 + 40, x / 27 - 17) * 3.2;
    const w = this.wide(x / 41, z / 41);
    const a = this._line(this.main, x + bx, z + bz, MAIN) - (1.25 + w * 0.55);
    // the side paths fade out here and there, which makes forks and dead ends
    const there = smooth(-0.12, 0.16, this.wide(x / 150 + 9, z / 150 - 4));
    if (there <= 0) return a;
    const b = this._line(this.side, x - bz, z + bx, SIDE) - lerp(-1.4, 0.85 - w * 0.3, there);
    const k = clamp(0.5 + (0.5 * (b - a)) / 0.9, 0, 1); // rounded corners where they meet
    return lerp(b, a, k) - 0.9 * k * (1 - k);
  }
  // The flagstones whose middle lies in a square of the world. put(x, z, size, turn, tilt, sink, kind)
  stones(x0, z0, span, put) {
    const cell = 0.74, i0 = Math.ceil(x0 / cell), i1 = Math.ceil((x0 + span) / cell), j0 = Math.ceil(z0 / cell), j1 = Math.ceil((z0 + span) / cell);
    for (let j = j0; j < j1; j++) {
      for (let i = i0; i < i1; i++) {
        const h = hash2(this.seed + 5, i, j), r = (k) => ((h >>> (k * 6)) & 63) / 63;
        const x = (i + 0.5 + (j & 1 ? 0.25 : -0.25) + (r(0) - 0.5) * 0.34) * cell, z = (j + 0.5 + (r(1) - 0.5) * 0.34) * cell;
        const d = this.distance(x, z);
        if (d > -0.16) continue;
        const edge = smooth(-0.1, -0.75, d); // smaller, looser stones along the edge
        if (r(2) > 0.42 + edge * 0.56) continue;
        put(x, z, lerp(0.78, 1.30, edge) * (0.90 + r(3) * 0.26), r(4) * TAU, (r(0) - 0.5) * 0.09 * (1.6 - edge), (r(1) - 0.5) * 0.035 - (1 - edge) * 0.018, (h >>> 27) % 6);
      }
    }
  }
}
