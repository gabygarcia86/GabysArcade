/*
 * A small pixel-art kit: hard-edged shapes, shaded with short colour ramps (no anti-aliasing).
 * The art scripts draw every body part on its own Img; build.mjs then places those parts as
 * separate layers and frames in Pixel Craft Studio projects.
 */
import { deflateSync } from "node:zlib";
import { writeFileSync } from "node:fs";

export const INK = "#10101f";
// Ramps run from dark to light. Every sprite in the game uses these.
export const R = {
  lav: ["#2a2a5c", "#4c4f96", "#7a7fd0", "#b3b8f0", "#e8ebff"],
  steel: ["#23283f", "#49526f", "#7f8aa8", "#b7c1d6", "#eef3fb"],
  navy: ["#0c1030", "#151c4e", "#22307a", "#3450b0", "#5b80e0"],
  blue: ["#0b2a86", "#0f52d6", "#1f86ff", "#3fc3ff", "#b5f2ff"],
  cyan: ["#064a6b", "#0a84a8", "#14c4e0", "#6cf0ff", "#e2ffff"],
  teal: ["#063f3e", "#0b6f64", "#15a98a", "#4fe0b0", "#c4ffe0"],
  green: ["#0b3d1a", "#167a2c", "#35b83a", "#86e84a", "#dcff9a"],
  lime: ["#2b4a08", "#5a8c0c", "#96cc1c", "#d0f24c", "#f8ffb0"],
  yellow: ["#6b3a05", "#b87410", "#f2b61e", "#ffe052", "#fffbc0"],
  gold: ["#5a3208", "#a0641a", "#dca035", "#ffd868", "#fff6c8"],
  orange: ["#5c1a08", "#a83a0c", "#f0701a", "#ffa84a", "#ffe0a8"],
  copper: ["#3f1a12", "#7c3620", "#b8603a", "#e59a68", "#ffd6b0"],
  red: ["#4a0818", "#961028", "#e02a38", "#ff6a5e", "#ffc0b0"],
  pink: ["#5a0a4a", "#a8187c", "#ec3fa8", "#ff86cc", "#ffd8f0"],
  purple: ["#260a4e", "#4c1c8c", "#7e3cd0", "#b478f4", "#e8ccff"],
  dark: ["#0a0a16", "#16162a", "#262640", "#3c3c60", "#5c5c88"],
  brown: ["#2c160c", "#5a3018", "#8c5428", "#c08648", "#ecc48c"],
  white: ["#6e78a0", "#a4aed0", "#d4dcf0", "#f0f4ff", "#ffffff"],
  board: ["#04201c", "#083a30", "#0d5a44", "#178060", "#36b482"],
};

const parse = (c) => {
  if (!c || c === "transparent") return 0;
  let h = c.slice(1);
  if (h.length === 3) h = [...h].map((x) => x + x).join("");
  return (parseInt(h.slice(0, 6), 16) * 256 + (h.length > 6 ? parseInt(h.slice(6), 16) : 255)) >>> 0;
};
const cache = new Map();
export const col = (c) => {
  if (typeof c === "number") return c;
  let v = cache.get(c);
  if (v === undefined) cache.set(c, (v = parse(c)));
  return v;
};
export const hex = (v) => "#" + (v >>> 0).toString(16).padStart(8, "0").replace(/ff$/, "");
export const mix = (a, b, t) => {
  const x = col(a), y = col(b);
  const ch = (s) => Math.round(((x >>> s) & 255) * (1 - t) + ((y >>> s) & 255) * t);
  return hex(((ch(24) * 16777216) + (ch(16) << 16) + (ch(8) << 8) + ch(0)) >>> 0);
};
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
export const bayer = (x, y) => BAYER[(y & 3) * 4 + (x & 3)];
export function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class Img {
  constructor(w, h) {
    this.w = w;
    this.h = h;
    this.d = new Uint32Array(w * h);
  }
  get(x, y) {
    return x < 0 || y < 0 || x >= this.w || y >= this.h ? 0 : this.d[y * this.w + x];
  }
  set(x, y, c) {
    x = Math.round(x);
    if (this.wrap) x = ((x % this.w) + this.w) % this.w; // backgrounds repeat sideways
    y = Math.round(y) + (this.oy || 0);
    if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.d[y * this.w + x] = col(c);
    return this;
  }
  each(f) {
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) f(x, y, this.d[y * this.w + x]);
    return this;
  }
  rect(x, y, w, h, c) {
    x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, c);
    return this;
  }
  frame(x, y, w, h, c) {
    return this.rect(x, y, w, 1, c).rect(x, y + h - 1, w, 1, c).rect(x, y, 1, h, c).rect(x + w - 1, y, 1, h, c);
  }
  // Raised box: light top and left edge, dark bottom and right edge.
  box(x, y, w, h, ramp, m = 2) {
    this.rect(x, y, w, h, ramp[m]);
    this.rect(x, y, w, 1, ramp[Math.min(4, m + 1)]).rect(x, y, 1, h, ramp[Math.min(4, m + 1)]);
    this.rect(x, y + h - 1, w, 1, ramp[Math.max(0, m - 1)]).rect(x + w - 1, y, 1, h, ramp[Math.max(0, m - 1)]);
    return this;
  }
  // Vertical gradient through a ramp, dithered between neighbours.
  grad(x, y, w, h, ramp, a = 0, b = 4, dither = true) {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const v = a + ((b - a) * j) / Math.max(1, h - 1);
      const k = dither ? Math.floor(v + bayer(x + i, y + j)) : Math.round(v);
      this.set(x + i, y + j, ramp[Math.max(0, Math.min(ramp.length - 1, k))]);
    }
    return this;
  }
  ell(cx, cy, rx, ry, c) {
    for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
      const u = (x - cx) / rx, v = (y - cy) / ry;
      if (u * u + v * v <= 1.02) this.set(x, y, c);
    }
    return this;
  }
  // Ellipse lit from the upper left.
  ball(cx, cy, rx, ry, ramp, o = {}) {
    const lx = o.lx ?? -0.5, ly = o.ly ?? -0.65, bias = o.bias ?? 0, n = ramp.length;
    for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
      const u = (x - cx) / rx, v = (y - cy) / ry, d = u * u + v * v;
      if (d > 1.02) continue;
      const z = Math.sqrt(Math.max(0, 1 - d));
      let k = (u * lx + v * ly + z * 0.62) * 0.62 + 0.36 + bias;
      k = k * n - (o.dither ? 1 - bayer(Math.round(x), Math.round(y)) : 0.5);
      this.set(x, y, ramp[Math.max(0, Math.min(n - 1, Math.round(k)))]);
    }
    return this;
  }
  poly(pts, c) {
    const ys = pts.map((p) => p[1]);
    for (let y = Math.floor(Math.min(...ys)); y <= Math.max(...ys); y++) {
      const xs = [];
      pts.forEach((p, i) => {
        const q = pts[(i + 1) % pts.length];
        const yy = y + 0.01;
        if (p[1] <= yy !== q[1] <= yy) xs.push(p[0] + ((yy - p[1]) * (q[0] - p[0])) / (q[1] - p[1]));
      });
      xs.sort((a, b) => a - b);
      for (let i = 0; i + 1 < xs.length; i += 2) for (let x = Math.round(xs[i]); x <= Math.round(xs[i + 1]); x++) this.set(x, y, typeof c === "function" ? c(x, y) : c);
    }
    return this;
  }
  line(x0, y0, x1, y1, c, w = 1) {
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
    for (let i = 0; i <= n; i++) {
      const x = x0 + ((x1 - x0) * i) / n, y = y0 + ((y1 - y0) * i) / n;
      if (w <= 1) this.set(x, y, c);
      else this.rect(x - (w - 1) / 2, y - (w - 1) / 2, w, w, c);
    }
    return this;
  }
  // A limb: dark thick line with a lighter core towards the light.
  limb(x0, y0, x1, y1, w, ramp, m = 2) {
    this.line(x0, y0, x1, y1, ramp[m - 1], w);
    this.line(x0 - 0.5, y0 - 0.5, x1 - 0.5, y1 - 0.5, ramp[m], Math.max(1, w - 1));
    return this;
  }
  rows(x, y, rows, legend) {
    rows.forEach((r, j) => [...r].forEach((ch, i) => {
      if (ch !== "." && ch !== " ") this.set(x + i, y + j, legend[ch]);
    }));
    return this;
  }
  blit(src, dx = 0, dy = 0, flip = false) {
    src.each((x, y, v) => {
      if (v) this.set(dx + (flip ? src.w - 1 - x : x), dy + y, v);
    });
    return this;
  }
  clone() {
    const o = new Img(this.w, this.h);
    o.d.set(this.d);
    return o;
  }
  map(f) {
    const o = new Img(this.w, this.h);
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      const [sx, sy] = f(x, y);
      o.d[y * this.w + x] = this.get(Math.round(sx), Math.round(sy));
    }
    return o;
  }
  rot(a, cx, cy) {
    if (!a) return this;
    const c = Math.cos(-a), s = Math.sin(-a);
    return this.map((x, y) => [cx + (x - cx) * c - (y - cy) * s, cy + (x - cx) * s + (y - cy) * c]);
  }
  // Squash and stretch around a point.
  scale(sx, sy, cx, cy) {
    return this.map((x, y) => [cx + (x - cx) / sx, cy + (y - cy) / sy]);
  }
  skewY(k, cx) {
    return this.map((x, y) => [x, y - (x - cx) * k]);
  }
  outline(c = INK) {
    const o = this.clone();
    this.each((x, y, v) => {
      if (!v && (this.get(x - 1, y) || this.get(x + 1, y) || this.get(x, y - 1) || this.get(x, y + 1))) o.d[y * this.w + x] = col(c);
    });
    return o;
  }
  recolor(f) {
    const o = this.clone();
    for (let i = 0; i < o.d.length; i++) if (o.d[i]) o.d[i] = col(f(o.d[i], i % this.w, Math.floor(i / this.w)));
    return o;
  }
  empty() {
    return !this.d.some(Boolean);
  }
}

// Breaks a picture into drifting pixels; t runs from 0 to 1. Used for every defeat animation.
export function dissolve(img, t, seed = 7) {
  const o = new Img(img.w, img.h), r = rng(seed);
  img.each((x, y, v) => {
    const a = r(), b = r();
    if (!v || a < t * 0.9) return;
    const k = t * t;
    o.set(x + (x - img.w / 2) * k * (0.5 + b) , y - k * 14 * b + k * 4 * a, b < t * 0.6 ? "#6cf0ff" : v);
  });
  return o;
}

export function png(img, file, scale = 1, bg = null) {
  const w = img.w * scale, h = img.h * scale, raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const v = img.get(Math.floor(x / scale), Math.floor(y / scale)) || (bg ? col(bg) : 0);
    raw.writeUInt32BE(v, y * (w * 4 + 1) + 1 + x * 4);
  }
  const chunk = (type, data) => {
    const b = Buffer.alloc(12 + data.length);
    b.writeUInt32BE(data.length, 0);
    b.write(type, 4, "latin1");
    data.copy(b, 8);
    let c = ~0;
    for (const v of b.subarray(4, 8 + data.length)) {
      c ^= v;
      for (let k = 0; k < 8; k++) c = c & 1 ? (c >>> 1) ^ 0xedb88320 : c >>> 1;
    }
    b.writeUInt32BE(~c >>> 0, 8 + data.length);
    return b;
  };
  const head = Buffer.alloc(13);
  head.writeUInt32BE(w, 0);
  head.writeUInt32BE(h, 4);
  head[8] = 8;
  head[9] = 6;
  writeFileSync(file, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", head), chunk("IDAT", deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]));
}

/*
 * A sprite: { name, w, h, anims: { idle: { n, fps, loop } }, draw(P) }.
 * draw gets P = { anim, i, n, t } and returns [[layerName, Img], ...] from bottom to top.
 */
export function frames(sprite) {
  const out = [];
  for (const [anim, a] of Object.entries(sprite.anims)) for (let i = 0; i < a.n; i++) {
    const layers = sprite.draw({ anim, i, n: a.n, t: i / a.n, w: sprite.w, h: sprite.h });
    out.push({ anim, i, layers });
  }
  return out;
}
export function flat(layers, w, h) {
  const o = new Img(w, h);
  for (const [, img] of layers) o.blit(img);
  return o;
}
export function contact(sprites, file, scale = 3, maxCols = 16, bg = "#3a4a78") {
  const lines = [];
  for (const s of sprites) {
    let line = [], anim = null;
    for (const f of frames(s)) {
      if (line.length >= maxCols || (s.breakAnims && anim && anim !== f.anim)) { lines.push(line); line = []; }
      anim = f.anim;
      line.push(flat(f.layers, s.w, s.h));
    }
    lines.push(line);
  }
  const W = Math.max(...lines.map((l) => l.reduce((a, b) => a + b.w + 1, 0)));
  const H = lines.reduce((a, l) => a + l[0].h + 1, 0);
  const sheet = new Img(W, H);
  let y = 0;
  for (const l of lines) {
    let x = 0;
    for (const im of l) { sheet.blit(im, x, y); x += im.w + 1; }
    y += l[0].h + 1;
  }
  png(sheet, file, scale, bg);
}
