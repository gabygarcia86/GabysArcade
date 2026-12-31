// Small math helpers, seeded random numbers and noise. No dependencies, so tests can run it in Node.
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const damp = (a, b, rate, dt) => b + (a - b) * Math.exp(-rate * dt); // the same at any frame rate
export const wrapAngle = (a) => a - Math.PI * 2 * Math.round(a / (Math.PI * 2));
export const TAU = Math.PI * 2;

// A spring that settles without a set duration. half: about how long half of the way takes, in seconds.
export class Spring {
  constructor(v = 0, freq = 3, ratio = 0.8) { this.v = v; this.d = 0; this.freq = freq; this.ratio = ratio; }
  step(target, dt, freq = this.freq) {
    const w = freq * TAU, n = Math.max(1, Math.ceil(dt * 90)), h = dt / n;
    for (let i = 0; i < n; i++) { this.d += (w * w * (target - this.v) - 2 * this.ratio * w * this.d) * h; this.v += this.d * h; }
    return this.v;
  }
  set(v) { this.v = v; this.d = 0; }
}

// Random numbers that repeat for the same seed (sfc32).
export function rng(seed, stream = 0) {
  let a = seed >>> 0, b = (stream * 0x9e3779b1) >>> 0, c = 0x3c6ef372 ^ stream, d = 1;
  const next = () => {
    const t = (((a + b) | 0) + d) | 0; d = (d + 1) | 0; a = b ^ (b >>> 9); b = (c + (c << 3)) | 0; c = (c << 21) | (c >>> 11); c = (c + t) | 0;
    return (t >>> 0) / 4294967296;
  };
  for (let i = 0; i < 12; i++) next();
  next.range = (lo, hi) => lo + (hi - lo) * next();
  next.int = (lo, hi) => Math.floor(next.range(lo, hi + 1));
  next.pick = (list) => list[Math.floor(next() * list.length)];
  next.chance = (p) => next() < p;
  // weights: { name: weight }
  next.weighted = (weights) => { let sum = 0; for (const k in weights) sum += weights[k]; let r = next() * sum; for (const k in weights) { r -= weights[k]; if (r <= 0) return k; } return Object.keys(weights)[0]; };
  return next;
}

// Gradient noise in two dimensions, about -1 to 1, the same for the same seed.
export function makeNoise(seed) {
  const r = rng(seed, 77), p = new Uint8Array(512), gx = new Float64Array(256), gy = new Float64Array(256);
  for (let i = 0; i < 256; i++) { p[i] = i; const a = r() * TAU; gx[i] = Math.cos(a); gy[i] = Math.sin(a); }
  for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)), t = p[i]; p[i] = p[j]; p[j] = t; }
  for (let i = 0; i < 256; i++) p[i + 256] = p[i];
  return (x, y) => {
    const fx = Math.floor(x), fy = Math.floor(y), X = fx & 255, Y = fy & 255, u = x - fx, v = y - fy;
    const a = p[p[X] + Y], b = p[p[X + 1] + Y], c = p[p[X] + Y + 1], d = p[p[X + 1] + Y + 1];
    const su = u * u * u * (u * (u * 6 - 15) + 10), sv = v * v * v * (v * (v * 6 - 15) + 10);
    const n0 = gx[a] * u + gy[a] * v, n1 = gx[b] * (u - 1) + gy[b] * v, n2 = gx[c] * u + gy[c] * (v - 1), n3 = gx[d] * (u - 1) + gy[d] * (v - 1);
    const t = n0 + (n1 - n0) * su;
    return (t + (n2 + (n3 - n2) * su - t) * sv) * 1.45;
  };
}

export const isTouchDevice = () => typeof window !== 'undefined' && (window.matchMedia('(pointer: coarse)').matches || (navigator.maxTouchPoints > 1 && !window.matchMedia('(pointer: fine)').matches));
export const fmt = (n) => Math.round(n).toLocaleString('en-US');
export const escapeHtml = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
