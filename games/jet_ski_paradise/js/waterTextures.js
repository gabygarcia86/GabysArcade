// Textures for the water, made once from fixed seeds: wind ripples from a wave spectrum, and
// foam, caustics and gusts from cell noise. Both tile without seams.
import * as THREE from 'three';

const TAU = Math.PI * 2;

function rng(seed) {
  let s = seed;
  return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
}

// In-place 2D inverse FFT of an n x n complex field (n is a power of two).
function ifft2(re, im, n) {
  const cos = new Float32Array(n / 2), sin = new Float32Array(n / 2);
  for (let i = 0; i < n / 2; i++) { cos[i] = Math.cos((TAU * i) / n); sin[i] = Math.sin((TAU * i) / n); }
  const run = (off, stride) => {
    for (let i = 1, j = 0; i < n; i++) {
      let bit = n >> 1;
      for (; j & bit; bit >>= 1) j ^= bit;
      j ^= bit;
      if (i < j) {
        const a = off + i * stride, b = off + j * stride;
        let t = re[a]; re[a] = re[b]; re[b] = t;
        t = im[a]; im[a] = im[b]; im[b] = t;
      }
    }
    for (let len = 2; len <= n; len <<= 1) {
      const half = len >> 1, step = n / len;
      for (let i = 0; i < n; i += len) {
        for (let k = 0; k < half; k++) {
          const a = off + (i + k) * stride, b = a + half * stride;
          const c = cos[k * step], s = sin[k * step];
          const xr = re[b] * c - im[b] * s, xi = re[b] * s + im[b] * c;
          re[b] = re[a] - xr; im[b] = im[a] - xi;
          re[a] += xr; im[a] += xi;
        }
      }
    }
  };
  for (let y = 0; y < n; y++) run(y * n, 1);
  for (let x = 0; x < n; x++) run(x, n);
}

function toTexture(data, size, anisotropy) {
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

// RG = surface slope along x and z, B = height. The spectrum favours waves that run with the
// wind (+x) but keeps some from every side, as on a real, slightly confused sea.
export function createRippleTexture(size = 512, anisotropy = 4) {
  const rand = rng(4711), n = size, m = n * n;
  const gauss = () => Math.sqrt(-2 * Math.log(rand() + 1e-9)) * Math.cos(TAU * rand());
  const hr = new Float32Array(m), hi = new Float32Array(m);
  const top = Math.min(n / 3, 110);
  for (let j = -n / 2; j < n / 2; j++) {
    for (let i = -n / 2; i < n / 2; i++) {
      const k = Math.hypot(i, j);
      // The random numbers depend only on the low frequencies, so every size shows the same sea.
      if (Math.abs(i) > 128 || Math.abs(j) > 128) continue;
      const a = gauss(), b = gauss();
      if (k < 2 || k > top) continue;
      const along = i / k;
      const dir = 0.22 + 0.78 * Math.pow(Math.max(0, along * 0.5 + 0.5), 5);
      const amp = Math.exp(-9 / (k * k)) * Math.pow(k, -2.05) * dir * Math.exp(-((k / top) ** 2) * 1.5);
      const p = ((j + n) % n) * n + ((i + n) % n);
      hr[p] = a * amp; hi[p] = b * amp;
    }
  }
  // Make the spectrum Hermitian so that the height is real: F(k) = h(k) + conj(h(-k)).
  const fr = new Float32Array(m), fi = new Float32Array(m), sr = new Float32Array(m), si = new Float32Array(m);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const p = y * n + x, q = ((n - y) % n) * n + ((n - x) % n);
      const r = hr[p] + hr[q], i = hi[p] - hi[q];
      fr[p] = r; fi[p] = i;
      const kx = x < n / 2 ? x : x - n, kz = y < n / 2 ? y : y - n;
      // slope x + i * slope z, both real fields, in one transform
      const xr = -kx * i, xi = kx * r, zr = -kz * i, zi = kz * r;
      sr[p] = xr - zi; si[p] = xi + zr;
    }
  }
  ifft2(fr, fi, n);
  ifft2(sr, si, n);
  let vs = 0, vh = 0;
  for (let p = 0; p < m; p++) { vs += sr[p] * sr[p] + si[p] * si[p]; vh += fr[p] * fr[p]; }
  const ks = 127 / (3.4 * Math.sqrt(vs / m / 2)), kh = 127 / (3.4 * Math.sqrt(vh / m));
  const data = new Uint8Array(m * 4);
  const c = (v) => Math.max(0, Math.min(255, Math.round(127.5 + v)));
  for (let p = 0; p < m; p++) {
    data[p * 4] = c(sr[p] * ks);
    data[p * 4 + 1] = c(si[p] * ks);
    data[p * 4 + 2] = c(fr[p] * kh);
    data[p * 4 + 3] = 255;
  }
  return toTexture(data, n, anisotropy);
}

// Tileable value noise with `cells` cells across.
function valueNoise(size, cells, rand) {
  const g = new Float32Array(cells * cells);
  for (let i = 0; i < g.length; i++) g[i] = rand();
  const out = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    const v = (y / size) * cells, j = Math.floor(v), t = v - j, ty = t * t * (3 - 2 * t);
    const r0 = (j % cells) * cells, r1 = ((j + 1) % cells) * cells;
    for (let x = 0; x < size; x++) {
      const u = (x / size) * cells, i = Math.floor(u), s = u - i, tx = s * s * (3 - 2 * s);
      const a = i % cells, b = (i + 1) % cells;
      out[y * size + x] = (g[r0 + a] * (1 - tx) + g[r0 + b] * tx) * (1 - ty) + (g[r1 + a] * (1 - tx) + g[r1 + b] * tx) * ty;
    }
  }
  return out;
}

function fractal(size, cells, octaves, rand) {
  const out = new Float32Array(size * size);
  let a = 1, sum = 0;
  for (let o = 0; o < octaves; o++) {
    const f = valueNoise(size, cells << o, rand);
    for (let i = 0; i < out.length; i++) out[i] += f[i] * a;
    sum += a; a *= 0.55;
  }
  for (let i = 0; i < out.length; i++) out[i] /= sum;
  return out;
}

// Distance from each pixel to the border between its two nearest cell centres (F2 - F1).
function cellBorders(size, cells, rand, wx, wy, warp) {
  const px = new Float32Array(cells * cells), py = new Float32Array(cells * cells);
  for (let i = 0; i < px.length; i++) { px[i] = 0.1 + rand() * 0.8; py[i] = 0.1 + rand() * 0.8; }
  const out = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const p = y * size + x;
      const u = (x / size + (wx[p] - 0.5) * warp) * cells + cells, v = (y / size + (wy[p] - 0.5) * warp) * cells + cells;
      const i = Math.floor(u), j = Math.floor(v);
      let f1 = 9, f2 = 9;
      for (let b = -1; b < 2; b++) {
        for (let a = -1; a < 2; a++) {
          const c = ((j + b) % cells) * cells + ((i + a) % cells);
          const dx = i + a + px[c] - u, dy = j + b + py[c] - v, d = dx * dx + dy * dy;
          if (d < f1) { f2 = f1; f1 = d; } else if (d < f2) f2 = d;
        }
      }
      out[p] = Math.sqrt(f2) - Math.sqrt(f1);
    }
  }
  return out;
}

function normalize(f) {
  // Spread by rank, so that a threshold t always covers a share 1 - t of the surface.
  const bins = new Uint32Array(1024);
  let lo = Infinity, hi = -Infinity;
  for (const v of f) { if (v < lo) lo = v; if (v > hi) hi = v; }
  const k = 1023 / (hi - lo || 1);
  for (const v of f) bins[Math.floor((v - lo) * k)]++;
  let sum = 0;
  const cdf = new Float32Array(1024);
  for (let i = 0; i < 1024; i++) { sum += bins[i]; cdf[i] = sum / f.length; }
  for (let i = 0; i < f.length; i++) f[i] = cdf[Math.floor((f[i] - lo) * k)];
  return f;
}

// R = foam: thick patches that thin out into lace and single strands as the threshold rises.
// G = caustics, the net of light on a shallow seabed. B = soft gust patches. A = fine bubbles.
export function createFoamTexture(size = 512, anisotropy = 4) {
  const rand = rng(90210), m = size * size;
  const wx = fractal(size, 4, 4, rand), wy = fractal(size, 4, 4, rand);
  const big = cellBorders(size, 9, rand, wx, wy, 0.16);
  const mid = cellBorders(size, 21, rand, wx, wy, 0.16);
  const small = cellBorders(size, 46, rand, wx, wy, 0.1);
  const patch = fractal(size, 4, 5, rand), fine = fractal(size, 32, 3, rand), gust = fractal(size, 3, 4, rand);
  const light = cellBorders(size, 8, rand, wx, wy, 0.09);
  const foam = new Float32Array(m);
  const web = (d, w) => { const t = Math.max(0, 1 - d / w); return t * t; };
  for (let i = 0; i < m; i++) {
    foam[i] = web(big[i], 0.42) * 0.55 + web(mid[i], 0.5) * 0.42 + web(small[i], 0.6) * 0.26 + (patch[i] - 0.5) * 1.5 + (fine[i] - 0.5) * 0.35;
  }
  normalize(foam);
  normalize(gust);
  const data = new Uint8Array(m * 4);
  for (let i = 0; i < m; i++) {
    data[i * 4] = foam[i] * 255;
    data[i * 4 + 1] = Math.min(1, Math.pow(Math.max(0, 1 - light[i] * 1.15), 4) * 1.05) * 255;
    data[i * 4 + 2] = gust[i] * 255;
    data[i * 4 + 3] = Math.min(1, web(small[i], 0.7) * 0.7 + fine[i] * 0.5) * 255;
  }
  return toTexture(data, size, anisotropy);
}

// Sprites for spray, four in a row of two: mist puff, burst of drops, ragged splash, foam patch.
export function createSprayTexture(size = 256) {
  const rand = rng(1337), half = size / 2, data = new Uint8Array(size * size * 4);
  const noise = fractal(half, 4, 4, rand), rough = fractal(half, 8, 4, rand);
  const drops = [];
  for (let i = 0; i < 46; i++) {
    const a = rand() * TAU, r = Math.pow(rand(), 0.7) * 0.4;
    drops.push([0.5 + Math.cos(a) * r, 0.5 + Math.sin(a) * r, 0.008 + rand() * rand() * 0.04, 0.5 + rand() * 0.5]);
  }
  const lace = cellBorders(half, 7, rand, noise, rough, 0.2);
  const ss = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  for (let y = 0; y < half; y++) {
    for (let x = 0; x < half; x++) {
      const u = (x + 0.5) / half, v = (y + 0.5) / half, r = Math.hypot(u - 0.5, v - 0.5) * 2, p = y * half + x;
      const edge = ss(1, 0.35, r);
      const mist = edge * ss(0.25, 0.8, noise[p] * 0.75 + (1 - r) * 0.5);
      let d = 0;
      for (const [cx, cy, s, a] of drops) d = Math.max(d, ss(s, s * 0.45, Math.hypot(u - cx, v - cy)) * a);
      const burst = Math.max(d * ss(1, 0.85, r), mist * 0.3);
      const ragged = ss(1, 0.8, r) * ss(0.5, 0.68, rough[p] * 0.7 + (1 - r) * 0.42) * (0.65 + 0.35 * noise[p]);
      const net = Math.pow(Math.max(0, 1 - lace[p] * 1.7), 1.6);
      const foam = ss(1, 0.55, r) * Math.min(1, net * 0.9 + ss(0.5, 0.8, noise[p]) * 0.35);
      const put = (ox, oy, a) => { const q = ((y + oy * half) * size + x + ox * half) * 4; data[q] = data[q + 1] = data[q + 2] = 255; data[q + 3] = Math.max(0, Math.min(1, a)) * 255; };
      put(0, 0, mist); put(1, 0, burst); put(0, 1, ragged); put(1, 1, foam);
    }
  }
  const tex = toTexture(data, size, 1);
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}
