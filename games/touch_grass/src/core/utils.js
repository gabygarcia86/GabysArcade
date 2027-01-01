// Small math helpers, seeded random numbers and noise. No dependencies: the worker and the tests use it too.
export const TAU = Math.PI * 2;
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
export const damp = (a, b, rate, dt) => b + (a - b) * Math.exp(-rate * dt); // the same at any frame rate
export const wrapAngle = (a) => a - TAU * Math.round(a / TAU);

// A spring that settles by itself. freq: swings per second, ratio: 1 stops without overshooting.
export class Spring {
  constructor(v = 0, freq = 3, ratio = 0.8) { this.v = v; this.d = 0; this.freq = freq; this.ratio = ratio; }
  step(target, dt, freq = this.freq) {
    const w = freq * TAU, n = Math.max(1, Math.ceil(dt * 120)), h = dt / n;
    for (let i = 0; i < n; i++) {
      this.d += (w * w * (target - this.v) - 2 * this.ratio * w * this.d) * h;
      this.v += this.d * h;
    }
    return this.v;
  }
  set(v) { this.v = v; this.d = 0; return this; }
}

// Random numbers that repeat for the same seed (sfc32).
export function rng(seed, stream = 0) {
  let a = seed >>> 0, b = Math.imul(stream + 1, 0x9e3779b1) >>> 0, c = 0x3c6ef372 ^ stream, d = 1;
  const next = () => {
    const t = (((a + b) | 0) + d) | 0;
    d = (d + 1) | 0;
    a = b ^ (b >>> 9);
    b = (c + (c << 3)) | 0;
    c = (c << 21) | (c >>> 11);
    c = (c + t) | 0;
    return (t >>> 0) / 4294967296;
  };
  for (let i = 0; i < 12; i++) next();
  next.range = (lo, hi) => lo + (hi - lo) * next();
  next.int = (lo, hi) => Math.floor(next.range(lo, hi + 1));
  next.pick = (list) => list[Math.floor(next() * list.length)];
  next.chance = (p) => next() < p;
  next.weighted = (weights) => {
    let sum = 0;
    for (const k in weights) sum += weights[k];
    let r = next() * sum;
    for (const k in weights) {
      r -= weights[k];
      if (r <= 0) return k;
    }
    return Object.keys(weights)[0];
  };
  return next;
}
// One number for a place in the world, whichever order places are visited in.
export const hash2 = (seed, x, y) => {
  let h = Math.imul(seed | 0, 0x27d4eb2d) ^ Math.imul(x | 0, 0x85ebca6b) ^ Math.imul(y | 0, 0xc2b2ae35);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  return (h ^ (h >>> 15)) >>> 0;
};

// Gradient noise in two dimensions, about -1 to 1. period: repeats after so many cells (up to 256).
export function makeNoise(seed, period = 256) {
  const r = rng(seed, 77), p = new Uint8Array(512), gx = new Float64Array(256), gy = new Float64Array(256);
  for (let i = 0; i < 256; i++) {
    p[i] = i;
    const a = r() * TAU;
    gx[i] = Math.cos(a);
    gy[i] = Math.sin(a);
  }
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(r() * (i + 1)), t = p[i];
    p[i] = p[j];
    p[j] = t;
  }
  for (let i = 0; i < 256; i++) p[i + 256] = p[i];
  const wrap = (v) => ((v % period) + period) % period;
  return (x, y) => {
    const fx = Math.floor(x), fy = Math.floor(y), u = x - fx, v = y - fy;
    const X = wrap(fx), Y = wrap(fy), X1 = wrap(fx + 1), Y1 = wrap(fy + 1);
    const a = p[p[X] + Y], b = p[p[X1] + Y], c = p[p[X] + Y1], d = p[p[X1] + Y1];
    const su = u * u * u * (u * (u * 6 - 15) + 10), sv = v * v * v * (v * (v * 6 - 15) + 10);
    const n0 = gx[a] * u + gy[a] * v, n1 = gx[b] * (u - 1) + gy[b] * v, n2 = gx[c] * u + gy[c] * (v - 1), n3 = gx[d] * (u - 1) + gy[d] * (v - 1);
    const t = n0 + (n1 - n0) * su;
    return (t + (n2 + (n3 - n2) * su - t) * sv) * 1.45;
  };
}

// Numbers as the graphics card's 16-bit floats.
const f32 = new Float32Array(1), u32 = new Uint32Array(f32.buffer);
export function toHalf(v) {
  f32[0] = v;
  const x = u32[0], s = (x >>> 16) & 0x8000, e = ((x >>> 23) & 0xff) - 112;
  if (e <= 0) return s;
  if (e >= 31) return s | 0x7bff;
  return (s | (e << 10) | ((x >>> 13) & 0x3ff)) + ((x >>> 12) & 1);
}

export const isTouchDevice = () => typeof window !== 'undefined' && (window.matchMedia('(pointer: coarse)').matches || (navigator.maxTouchPoints > 1 && !window.matchMedia('(pointer: fine)').matches));
export const fmt = (n) => Math.floor(n).toLocaleString('en-US');
export const metres = (m) => (m >= 1000 ? `${(m / 1000).toFixed(m >= 10000 ? 1 : 2)} km` : `${fmt(m)} m`);
export const escapeHtml = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
