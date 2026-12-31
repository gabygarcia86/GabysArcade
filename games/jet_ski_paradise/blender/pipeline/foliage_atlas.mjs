// Draws the plant cut-outs (palm frond, leaves, fern, grass, hibiscus) into one atlas.
//   node foliage_atlas.mjs <art_source folder for the PNG> <assets folder for the WebP>
// Cells in pixels, also used by world_build.py: see CELLS.
import sharp from 'sharp';

const W = 1024;
export const CELLS = {
  frond: [0, 0, 320, 1024], leavesA: [320, 0, 352, 352], leavesB: [672, 0, 352, 352], fern: [320, 352, 352, 352],
  banana: [672, 352, 176, 352], vine: [848, 352, 176, 352], grass: [320, 704, 352, 320], hibiscus: [672, 704, 352, 320],
};
let s = 7;
const r = (a = 1, b) => { s = (s * 16807) % 2147483647; const v = (s - 1) / 2147483646; return b === undefined ? v * a : a + v * (b - a); };
const hsl = (h, sa, l) => `hsl(${h.toFixed(0)},${sa.toFixed(0)}%,${l.toFixed(1)}%)`;
const p = (x) => x.toFixed(1);

// A leaf from (x, y) along angle a (radians), with a midrib and a lighter half.
function leaf(x, y, a, len, wid, h, sa, l, veins = 0) {
  const c = Math.cos(a), n = Math.sin(a), at = (u, v) => `${p(x + c * u - n * v)},${p(y + n * u + c * v)}`;
  let o = `<path d="M${at(0, 0)} C${at(len * 0.2, wid * 0.62)} ${at(len * 0.65, wid * 0.55)} ${at(len, 0)} C${at(len * 0.65, -wid * 0.55)} ${at(len * 0.2, -wid * 0.62)} ${at(0, 0)}Z" fill="${hsl(h, sa, l)}"/>`;
  o += `<path d="M${at(0, 0)} C${at(len * 0.2, wid * 0.62)} ${at(len * 0.65, wid * 0.55)} ${at(len, 0)}Z" fill="${hsl(h - 6, sa, l + 5)}"/>`;
  for (let i = 1; i <= veins; i++) {
    const u = len * (i / (veins + 1)) * 0.9, w = wid * 0.4 * Math.sin(Math.PI * Math.min(0.95, u / len + 0.12));
    for (const q of [1, -1]) o += `<path d="M${at(u, 0)} L${at(u + len * 0.12, q * w)}" stroke="${hsl(h - 8, sa * 0.8, l + 12)}" stroke-width="${p(Math.max(0.7, wid * 0.03))}" opacity=".55"/>`;
  }
  return `${o}<path d="M${at(0, 0)} L${at(len * 0.96, 0)}" stroke="${hsl(h - 12, sa * 0.75, l + 16)}" stroke-width="${p(Math.max(1, wid * 0.055))}"/>`;
}
const cell = (k, body) => { const [x, y, w, h] = CELLS[k]; return `<svg x="${x}" y="${y}" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" overflow="hidden">${body}</svg>`; };

function frond() {
  let o = '';
  const n = 46;
  for (let layer = 0; layer < 2; layer++) {
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5 * layer) / n, y = 985 - t * 900;
      const env = Math.sin(Math.PI * Math.min(1, 0.16 + t * 0.92)) ** 0.7;
      for (const q of [1, -1]) {
        const len = 168 * env * r(0.86, 1.06), a = -Math.PI / 2 + q * (1.12 - t * 0.62 + r(-0.07, 0.07));
        o += leaf(160 + q * 2, y, a, len, 17 * r(0.85, 1.1), r(84, 104), r(48, 62), (layer ? 31 : 22) + r(-3, 5) + t * 5, 0);
        if (r() < 0.16) o += leaf(160 + q * 2, y, a + r(-0.1, 0.1), len * 0.96, 8, r(48, 62), 45, 42); // a dry leaflet
      }
    }
  }
  return `${o}<path d="M156 1024 L158.5 118 L161.5 118 L165 1024Z" fill="${hsl(62, 42, 44)}"/><path d="M160.5 1024 L160 118 L161.5 118 L165 1024Z" fill="${hsl(58, 38, 34)}"/>`;
}

function leaves(size, count, len, wid, hue, sat, lum, veins, flowers = 0) {
  const [w, h] = size;
  let o = '';
  for (let i = 0; i < 9; i++) { const a = r(6.28), d = r(0.2, 0.36) * w; o += `<path d="M${w / 2} ${h / 2} Q${p(w / 2 + Math.cos(a) * d * 0.6 + r(-14, 14))} ${p(h / 2 + Math.sin(a) * d * 0.6)} ${p(w / 2 + Math.cos(a) * d)} ${p(h / 2 + Math.sin(a) * d)}" fill="none" stroke="${hsl(32, 30, 22)}" stroke-width="4"/>`; }
  for (let i = 0; i < count; i++) {
    const k = i / count, a = r(6.283), d = Math.sqrt(r()) * 0.33 * (1 - k * 0.25);
    const x = w / 2 + Math.cos(a) * d * w, y = h / 2 + Math.sin(a) * d * h;
    o += leaf(x, y, a + r(-0.75, 0.75), len * r(0.7, 1.12), wid * r(0.8, 1.1), hue + r(-9, 11), sat + r(-8, 8), lum - 11 + k * 17 + r(-3, 3), veins);
  }
  for (let i = 0; i < flowers; i++) {
    const a = r(6.283), d = Math.sqrt(r()) * 0.3, x = w / 2 + Math.cos(a) * d * w, y = h / 2 + Math.sin(a) * d * h, R = r(19, 27), t = r(6.28), c = i % 3;
    const base = [[342, 82, 52], [8, 85, 54], [46, 95, 58]][c];
    for (let k = 0; k < 5; k++) { const b = t + k * 1.2566; o += `<ellipse cx="${p(x + Math.cos(b) * R * 0.55)}" cy="${p(y + Math.sin(b) * R * 0.55)}" rx="${p(R * 0.62)}" ry="${p(R * 0.46)}" transform="rotate(${p(b * 57.3)} ${p(x + Math.cos(b) * R * 0.55)} ${p(y + Math.sin(b) * R * 0.55)})" fill="${hsl(base[0], base[1], base[2] + (k % 2) * 6)}"/>`; }
    o += `<circle cx="${p(x)}" cy="${p(y)}" r="${p(R * 0.24)}" fill="${hsl(base[0] - 10, 80, 30)}"/><path d="M${p(x)} ${p(y)} l${p(Math.cos(t) * R * 0.8)} ${p(Math.sin(t) * R * 0.8)}" stroke="#ffe07a" stroke-width="3.4" stroke-linecap="round"/>`;
  }
  return o;
}

function fern() {
  let o = '';
  for (let k = 0; k < 9; k++) {
    const side = (k / 8 - 0.5) * 2, len = 300 * (1 - Math.abs(side) * 0.22), lean = side * 1.12;
    const lum = 20 + (k % 3) * 6;
    let x = 176, y = 346, a = -Math.PI / 2 + lean * 0.45;
    const steps = 26;
    for (let i = 0; i < steps; i++) {
      const t = i / steps, L = 46 * Math.sin(Math.PI * Math.min(1, 0.14 + t * 0.86)) * 1.02;
      for (const q of [1, -1]) o += leaf(x, y, a + q * 1.15, L, 9, 98 + r(-6, 8), 50, lum + t * 9 + (q > 0 ? 3 : 0));
      const nx = x + Math.cos(a) * len / steps, ny = y + Math.sin(a) * len / steps;
      o += `<path d="M${p(x)} ${p(y)} L${p(nx)} ${p(ny)}" stroke="${hsl(70, 35, 30)}" stroke-width="2.4"/>`;
      x = nx; y = ny; a += lean * 0.045;
    }
  }
  return o;
}

function grass() {
  let o = '';
  for (let i = 0; i < 120; i++) {
    const k = i / 120, x = 176 + r(-70, 70), lean = (x - 176) / 70 * 0.55 + r(-0.45, 0.45), len = r(150, 305) * (1 - k * 0.25), w = r(5, 9);
    const tx = x + Math.sin(lean) * len, ty = 320 - Math.cos(lean) * len, mx = x + Math.sin(lean) * len * 0.35, my = 320 - len * 0.6;
    const c = r() < 0.12 ? hsl(48, 40, 45) : hsl(82 + r(-10, 14), 46 + r(-8, 8), 18 + k * 16 + r(-3, 4));
    o += `<path d="M${p(x - w / 2)} 320 Q${p(mx - w / 3)} ${p(my)} ${p(tx)} ${p(ty)} Q${p(mx + w / 1.6)} ${p(my)} ${p(x + w / 2)} 320Z" fill="${c}"/>`;
  }
  return o;
}

function banana() {
  let o = `<path d="M84 352 L86 20 L90 20 L95 352Z" fill="${hsl(66, 45, 44)}"/>`;
  for (let i = 0; i < 30; i++) {
    const t = i / 30, y = 330 - t * 310, w = 84 * Math.sin(Math.PI * Math.min(1, 0.12 + t * 0.86)) ** 0.55;
    for (const q of [1, -1]) {
      if (r() < 0.1) continue; // a tear in the leaf
      o += `<path d="M88 ${p(y)} L${p(88 + q * w)} ${p(y - 26 - r(6))} L${p(88 + q * w * 0.98)} ${p(y - 40)} L88 ${p(y - 13.5)}Z" fill="${hsl(94 + r(-5, 5), 50, (q > 0 ? 33 : 25) + (i % 2) * 2.5)}"/>`;
    }
  }
  return `${o}<path d="M86 352 L88 24 L90 24 L93 352Z" fill="${hsl(66, 48, 52)}"/>`;
}

function vine() {
  let o = '';
  for (let k = 0; k < 5; k++) {
    const x0 = 22 + k * 33, len = r(230, 345);
    let d = `M${x0} 0`;
    for (let y = 0; y < len; y += 12) {
      const x = x0 + Math.sin(y * 0.035 + k * 2) * 8; d += ` L${p(x)} ${y}`;
      for (const q of [1, -1]) if (r() < 0.86) o += leaf(x, y, Math.PI / 2 + q * r(0.5, 1.1), r(20, 32), r(13, 19), 98 + r(-10, 10), 48, 19 + r(0, 16), 0);
    }
    o = `<path d="${d}" fill="none" stroke="${hsl(50, 30, 24)}" stroke-width="3"/>${o}`;
  }
  return o;
}

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${W}">${cell('frond', frond())}${
  cell('leavesA', leaves([352, 352], 150, 62, 34, 104, 44, 30, 4))}${cell('leavesB', leaves([352, 352], 230, 40, 20, 86, 46, 33, 0))}${
  cell('fern', fern())}${cell('banana', banana())}${cell('vine', vine())}${cell('grass', grass())}${
  cell('hibiscus', leaves([352, 320], 165, 48, 27, 108, 46, 28, 3, 11))}</svg>`;

const [, , src, out] = process.argv;
// Spread the leaf colours under the transparent parts, so no dark rims show at the cut edges.
const img = await sharp(Buffer.from(svg), { density: 72 }).ensureAlpha().raw().toBuffer();
const col = new Float32Array(W * W * 3), cov = new Float32Array(W * W);
for (let i = 0; i < W * W; i++) { const a = img[i * 4 + 3] / 255; cov[i] = a > 0.6 ? 1 : 0; for (let k = 0; k < 3; k++) col[i * 3 + k] = cov[i] ? img[i * 4 + k] : 0; }
for (let pass = 0; pass < 40; pass++) {
  const c2 = cov.slice(), k2 = col.slice();
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x;
    if (cov[i]) continue;
    let n = 0, R = 0, G = 0, B = 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const X = x + dx, Y = y + dy, j = Y * W + X;
      if (X < 0 || Y < 0 || X >= W || Y >= W || !cov[j]) continue;
      n++; R += col[j * 3]; G += col[j * 3 + 1]; B += col[j * 3 + 2];
    }
    if (n) { c2[i] = 1; k2[i * 3] = R / n; k2[i * 3 + 1] = G / n; k2[i * 3 + 2] = B / n; }
  }
  cov.set(c2); col.set(k2);
}
for (let i = 0; i < W * W; i++) for (let k = 0; k < 3; k++) img[i * 4 + k] = cov[i] ? col[i * 3 + k] : [52, 78, 30][k];
const pic = () => sharp(img, { raw: { width: W, height: W, channels: 4 } });
await pic().png().toFile(`${src}/texture_foliage.png`);
const info = await pic().webp({ quality: 66, alphaQuality: 80, effort: 6, exact: true }).toFile(`${out}/texture_foliage.webp`);
console.log('texture_foliage.webp', Math.round(info.size / 1024), 'KB');
