// The face of the moon, painted once when the game starts: bright highlands, the dark seas about where they really
// are, and craters, the largest with bright rays. red and green: the slope of the ground, blue: how bright it is.
import * as THREE from 'three';
import { clamp, lerp, makeNoise, rng, smooth } from '../core/utils.js';

// x, y (-1 to 1, north is up), half width, half height, how dark
const SEAS = [[-0.34, 0.50, 0.27, 0.24, 1], [0.22, 0.44, 0.17, 0.16, 0.95], [0.38, 0.14, 0.21, 0.17, 1], [0.69, 0.27, 0.085, 0.11, 0.95], [0.63, -0.08, 0.13, 0.19, 0.8], [0.43, -0.22, 0.10, 0.10, 0.75], [-0.62, 0.16, 0.24, 0.42, 0.85], [-0.24, -0.34, 0.22, 0.15, 0.8], [-0.56, -0.40, 0.11, 0.11, 0.9], [-0.30, 0.06, 0.26, 0.17, 0.7], [0.05, 0.82, 0.42, 0.045, 0.55]];
const RAYED = [[-0.14, -0.68, 0.045, 0.62], [-0.30, 0.16, 0.036, 0.24], [-0.60, 0.13, 0.022, 0.15]]; // Tycho, Copernicus, Kepler: x, y, radius, length of the rays

export function makeMoon(size = 256) {
  const rough = makeNoise(31), fine = makeNoise(32), r = rng(1969), pits = [], high = new Float32Array(size * size), out = new Uint8Array(size * size * 4);
  for (let i = 0; i < 190; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * 0.97; pits.push([Math.cos(a) * d, Math.sin(a) * d, 0.010 + 0.050 * r() ** 4]); }
  for (const c of RAYED) pits.push(c);
  const bright = new Float32Array(size * size);
  for (let j = 0, k = 0; j < size; j++) {
    for (let i = 0; i < size; i++, k++) {
      const x = ((i + 0.5) / size) * 2 - 1, y = ((j + 0.5) / size) * 2 - 1;
      if (x * x + y * y > 1.06) continue;
      const n1 = rough(x * 3.1 + 4, y * 3.1), n2 = rough(x * 7.3, y * 7.3 + 9), n3 = fine(x * 19, y * 19), wx = x + n1 * 0.07 + n2 * 0.035, wy = y + n2 * 0.06 - n1 * 0.05;
      let sea = 0;
      for (const [sx, sy, w, h, dark] of SEAS) sea = Math.max(sea, dark * smooth(1.25, 0.72, Math.hypot((wx - sx) / w, (wy - sy) / h)));
      let v = lerp(0.86 + n2 * 0.10 + n3 * 0.07, 0.40 + n1 * 0.07 + n3 * 0.04, sea);
      for (const [cx, cy, R, reach] of RAYED) {
        const dx = x - cx, dy = y - cy, d = Math.hypot(dx, dy), a = Math.atan2(dy, dx), ray = smooth(0.15, 0.75, fine(a * 3.2 + cx * 9, 3) * 0.7 + fine(a * 8.1, 7 + cy) * 0.6 + 0.25);
        v += (0.30 * ray * smooth(reach, R, d) + 0.22 * smooth(R * 2.6, R, d)) * (1 - v * 0.55);
      }
      bright[k] = v;
      high[k] = n3 * 0.0025 * (1 - sea * 0.7) + n2 * 0.006 * (1 - sea);
    }
  }
  for (const [cx, cy, R] of pits) { // a bowl with a raised rim
    const m = R * 1.5, i0 = Math.max(0, Math.floor(((cx - m + 1) / 2) * size)), i1 = Math.min(size - 1, Math.ceil(((cx + m + 1) / 2) * size)), j0 = Math.max(0, Math.floor(((cy - m + 1) / 2) * size)), j1 = Math.min(size - 1, Math.ceil(((cy + m + 1) / 2) * size));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const d = Math.hypot(((i + 0.5) / size) * 2 - 1 - cx, ((j + 0.5) / size) * 2 - 1 - cy) / R; high[j * size + i] += R * (0.16 * Math.exp(-(((d - 1) / 0.20) ** 2)) - 0.20 * smooth(0.95, 0.35, d)); bright[j * size + i] *= 1 - 0.10 * smooth(0.9, 0.4, d); }
  }
  for (let j = 0, k = 0; j < size; j++) {
    for (let i = 0; i < size; i++, k++) {
      const a = high[j * size + Math.max(0, i - 1)], b = high[j * size + Math.min(size - 1, i + 1)], c = high[Math.max(0, j - 1) * size + i], d = high[Math.min(size - 1, j + 1) * size + i], s = size * 0.25;
      out.set([clamp(128 + (a - b) * s * 255, 0, 255), clamp(128 + (c - d) * s * 255, 0, 255), clamp((bright[k] || 0.8) * 232, 0, 255), 255], k * 4);
    }
  }
  const t = new THREE.DataTexture(out, size, size, THREE.RGBAFormat, THREE.UnsignedByteType);
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}
