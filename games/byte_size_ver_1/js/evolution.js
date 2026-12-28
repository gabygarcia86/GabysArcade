/*
 * The film after a world boss: the boss blows up and drops a piece of hardware, and Byte evolves.
 * Every evolution has its own show in the middle (SHOWS). Scripts work as in cinema.js: `yield` is one
 * frame. x is counted from the middle of the picture and y from the floor.
 */
import { drawSprite, makeCanvas } from "./assets.js";
import { drawText, textWidth, wrap } from "./font.js";
import { sfx, playMusic, stopMusic } from "./audio.js";
import { settings } from "./save.js";
import { view } from "./view.js";
import { FORMS, WORLDS } from "../config.js";

const PI2 = Math.PI * 2, S = Math.sin, C = Math.cos, clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const LIFT = -46, HEART = LIFT - 14; // how high Byte floats, and the middle of the light
const RGB = ["#ff4a6a", "#ffb02e", "#ffe052", "#5cf06a", "#3fc3ff", "#b478f4"];

// pal: the colours of the light, dark to bright. part: what the boss drops. A line each before the show and two after it
const LOOK = [
  null,
  { pal: ["#020c10", "#04241f", "#075a4c", "#0d8a66", "#2cc88a", "#b8ffdc"], hot: "#86ffb4", part: "MEMORY STICK", unit: "BYTES", before: [["BYTE", "Ooh, a memory stick! Finders keepers?"], ["SYSTEM", "Scanning... It's compatible. With your forehead."]], after: [["SYSTEM", "Upgrade complete. You are now 1,024 bytes. Please stop poking your own muscles."], ["KILOBYTE", "All 1,024 of me say hello!"]] },
  { pal: ["#0a0216", "#260a4e", "#6c148c", "#b426c0", "#f060d8", "#ffd0f8"], hot: "#ff9cf0", part: "RGB FAN", unit: "KILOBYTES", before: [["KILOBYTE", "It glows AND it spins! Everyone stand back! Stand further back!"], ["SYSTEM", "Colored lights make everything 40% faster. That's science."]], after: [["SYSTEM", "You're a Megabyte. In 1981 you would have filled a room and cost a house."], ["MEGABYTE", "Finally. I can hold an entire low-quality song."]] },
  { pal: ["#100306", "#3a0c08", "#9a2c08", "#e8621a", "#ffa63a", "#ffeaa0"], hot: "#ffd868", part: "HEAT SINK", unit: "MEGABYTES", before: [["MEGABYTE", "A heat sink? Is it warm in here or am I rendering?"], ["SYSTEM", "Both. Hold still. This one gets hot."]], after: [["SYSTEM", "Gigabyte reached. Browsers will now try to eat you. Do not open more than three tabs."], ["GIGABYTE", "I am the snack AND the lunchbox."]] },
  { pal: ["#04061c", "#0a1a5e", "#1538b8", "#2a78f8", "#ffd868", "#fff6c8"], hot: "#fff6c8", part: "THE CROWN OF STORAGE", unit: "GIGABYTES", before: [["GIGABYTE", "One more level? One more level. ONE MORE LEVEL!"], ["SYSTEM", "A crown. One size fits a trillion."]], after: [["SYSTEM", "TERABYTE clearance granted. The Master Virus just stopped laughing."], ["TERABYTE", "Hard Drive Hell? I AM a hard drive."]] },
];

// ---------------------------------------------------------------- Light
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
const packed = new Map();
const pack = (c) => { if (!packed.has(c)) { const n = parseInt(c.slice(1), 16); packed.set(c, ((255 << 24) | ((n & 255) << 16) | (n & 0xff00) | (n >> 16)) >>> 0); } return packed.get(c); };
// Light that fills the picture, worked out for every block of 2 x 2 pixels and dithered into a few colours
class Light {
  size(W, H, cx, cy) {
    const w = Math.ceil(W / 2), h = Math.ceil(H / 2), key = `${w} ${h} ${cx} ${cy}`;
    if (key === this.key) return;
    this.key = key; this.w = w; this.h = h;
    this.c = makeCanvas(w, h); this.g = this.c.getContext("2d", { willReadFrequently: true }); this.img = this.g.createImageData(w, h); this.buf = new Uint32Array(this.img.data.buffer);
    this.a = new Float32Array(w * h); this.d = new Float32Array(w * h);
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) { const u = x * 2 + 1 - cx, v = y * 2 + 1 - cy; this.a[i] = Math.atan2(v, u) / PI2 + 0.5; this.d[i] = Math.hypot(u, v); }
  }
  // shade(angle 0..1, distance) gives a place on the palette. cover 0..1: how much of the picture is lit
  paint(g, pal, shade, cover, until = 1e9) {
    const { w, h, a, d, buf } = this, col = pal.map(pack), top = col.length - 1, rows = Math.min(h, Math.ceil(until / 2));
    buf.fill(0);
    for (let y = 0, i = 0; y < rows; y++) for (let x = 0; x < w; x++, i++) {
      if (cover < 1 && BAYER[((y + 1) & 3) * 4 + ((x + 2) & 3)] >= cover) continue;
      const k = Math.floor(shade(a[i], d[i]) + BAYER[(y & 3) * 4 + (x & 3)]);
      buf[i] = col[k < 0 ? 0 : k > top ? top : k];
    }
    this.g.putImageData(this.img, 0, 0);
    g.drawImage(this.c, 0, 0, w * 2, h * 2);
  }
}
const light = new Light();
// Spiral arms that turn into the middle
const vortex = (t, speed = 1, power = 0) => (a, d) => 1.5 + power + 1.25 * S((a * 3 + t * 0.006 * speed) * PI2 + 5 * Math.log(d + 14)) + Math.max(0, (52 + power * 16 - d) / 20) - d / 150;
// Sunbeams
const rays = (t, n = 12) => (a, d) => { const s = S((a * n + t * 0.004) * PI2), q = S((a * n * 2.5 - t * 0.006) * PI2); return (s > 0 ? 3.1 : 1.6) + (q > 0.6 ? 0.7 : 0) - d / 110 + Math.max(0, (70 - d) / 26); };
// Circles that run outwards
const pulse = (t) => (a, d) => 0.7 + 1.2 * S(d * 0.09 - t * 0.12) + Math.max(0, (60 - d) / 22) - d / 260;

// ---------------------------------------------------------------- Small painters
const rnd = (k) => { const x = S(k * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };
function line(g, x0, y0, x1, y1, w = 1) { const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)))); for (let k = 0; k <= n; k++) g.fillRect(Math.round(x0 + ((x1 - x0) * k) / n - w / 2), Math.round(y0 + ((y1 - y0) * k) / n - w / 2), w, w); }
function zap(g, x0, y0, x1, y1, seed, color) {
  const n = 9, len = Math.hypot(x1 - x0, y1 - y0) || 1, nx = -(y1 - y0) / len, ny = (x1 - x0) / len, p = [];
  for (let k = 0; k <= n; k++) { const q = k / n, j = k && k < n ? (rnd(seed + k * 3.3) - 0.5) * len * 0.24 : 0; p.push([x0 + (x1 - x0) * q + nx * j, y0 + (y1 - y0) * q + ny * j]); }
  for (const [w, c] of [[4, color], [2, "#ffffff"]]) { g.fillStyle = c; for (let k = 0; k < n; k++) line(g, ...p[k], ...p[k + 1], w); }
  g.fillStyle = color; const [bx, by] = p[4]; line(g, bx, by, bx + (rnd(seed + 50) - 0.5) * 70, by + 14 + rnd(seed + 51) * 34, 1);
}
// A column of light with broken edges
function beam(g, x, top, bottom, w, t, colors) {
  for (const [k, c] of colors.entries()) { const q = w * (1 - k / colors.length); g.fillStyle = c; g.fillRect(Math.round(x - q / 2), top, Math.round(q), bottom - top); for (let y = top - (Math.floor(t * 1.5) % 6); y < bottom; y += 6) { g.fillRect(Math.round(x - q / 2) - 2, y + k, 2, 3); g.fillRect(Math.round(x + q / 2), y + 3 - k, 2, 3); } }
}
// Ones, zeros and sparks that spiral into the middle. Worked out from the time, so nothing has to be stored
function stream(g, x, y, t, n, R, colors, digits) {
  for (let k = 0; k < n; k++) {
    const q = (t * (0.009 + rnd(k) * 0.009) + rnd(k + 90)) % 1, d = (1 - q) ** 1.6 * R + 8, a = rnd(k + 40) * PI2 + q * 2.6, px = x + C(a) * d, py = y + S(a) * d * 0.8, c = colors[k % colors.length];
    if (digits && k % 2) drawText(g, k % 4 === 1 ? "1" : "0", px, py - 4, { color: c, shadow: false });
    else { g.fillStyle = c; line(g, px, py, px + C(a) * (3 + d * 0.09), py + S(a) * (3 + d * 0.07), q > 0.7 ? 1 : 2); }
  }
}
const pad72 = () => { const c = makeCanvas(72, 60), g = c.getContext("2d"); g.imageSmoothingEnabled = false; return [c, g]; };
let work = null;
// Pictures of a form at frame size, to cut up and recolour. Its feet are at 34, 53
function cel(paint) { work ||= pad72(); const [c, g] = work; g.globalCompositeOperation = "source-over"; g.globalAlpha = 1; g.clearRect(0, 0, 72, 60); paint(g); g.globalCompositeOperation = "source-over"; return c; }
function shell(g, a, x, y, crack, look, t) {
  const c = cel((q) => {
    drawSprite(q, a.name, a.anim, a.t, 34, 53, { color: look.pal[1] });
    q.globalCompositeOperation = "source-atop";
    for (const [u, v] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) drawSprite(q, "evo_cracks", "play", crack, 34 + u, 53 + v, { color: look.pal[4] });
    drawSprite(q, "evo_cracks", "play", crack, 34, 53, { color: t % 10 < 5 ? "#ffffff" : look.hot });
  });
  g.drawImage(c, Math.round(x) - 34, Math.round(y) - 53);
}
function wire(g, name, anim, t, x, y, color) {
  const c = cel((q) => { for (const [u, v] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) drawSprite(q, name, anim, t, 34 + u, 53 + v, { color }); q.globalCompositeOperation = "destination-out"; drawSprite(q, name, anim, t, 34, 53, { color }); });
  g.drawImage(c, Math.round(x) - 34, Math.round(y) - 53);
}
let small = null;
function mosaic(g, name, anim, t, x, y, block, color, rows) {
  small ||= pad72();
  const [m, q] = small, w = Math.ceil(72 / block), h = Math.ceil(60 / block), c = cel((k) => drawSprite(k, name, anim, t, 34, 53, { color }));
  q.clearRect(0, 0, 72, 60); q.drawImage(c, 0, 0, 72, 60, 0, 0, w, h);
  const n = Math.ceil((rows * 60) / block);
  if (n > 0) g.drawImage(m, 0, 0, w, n, Math.round(x) - 34, Math.round(y) - 53, w * block, n * block);
}
let strip = null;
// The close-up: a slanted band with speed lines and the eyes of the new form
function closeUp(g, W, H, v, form, t) {
  const look = LOOK[form], k = v.cut, h = Math.round(Math.min(1, k / 7) * Math.min(1, v.cutEnd / 6) * 62), mid = Math.round(H * 0.38);
  g.globalAlpha = 0.62; g.fillStyle = "#05050c"; g.fillRect(0, 0, W, H); g.globalAlpha = 1;
  if (h < 2) return;
  if (!strip || strip.width !== W) strip = makeCanvas(W, 64);
  const q = strip.getContext("2d");
  for (let y = 0; y < 64; y += 4) { q.fillStyle = look.pal[1 + Math.min(2, Math.floor(Math.abs(y - 30) / 11))]; q.fillRect(0, y, W, 4); }
  for (let i = 0; i < 26; i++) { const len = 30 + rnd(i) * 110, x = W + 150 - ((t * (9 + rnd(i + 5) * 12) + rnd(i + 9) * 900) % (W + 300)); q.fillStyle = look.pal[i % 3 ? 3 : 4]; q.fillRect(Math.round(x), Math.floor(rnd(i + 20) * 31) * 2, Math.round(len), i % 4 ? 1 : 2); }
  const at = k < 12 ? "shut" : k < 28 ? "open" : "glow";
  drawSprite(q, `evo_eyes_${form}`, at, at === "open" ? k - 12 : k, W / 2 + Math.max(0, 9 - k) * 14, 32);
  for (let x = 0; x < W; x += 4) {
    const off = Math.round((W / 2 - x) * 0.07), y = mid - h / 2 + off;
    g.drawImage(strip, x, 32 - h / 2, 4, h, x, Math.round(y), 4, h);
    g.fillStyle = "#ffffff"; g.fillRect(x, Math.round(y) - 2, 4, 2); g.fillRect(x, Math.round(y) + h, 4, 2);
  }
}
const bar = (c) => Math.round(c.bars * 16);
const big = (n) => n.toLocaleString("en-US");

// ---------------------------------------------------------------- Moves the shows share
function* all(...list) { let run = list; for (;;) { run = run.filter((q) => !q.next().done); if (!run.length) return; yield; } }
function* later(n, f) { for (let k = 0; k < n; k++) yield; yield* f; }
function* lift(c, v, n = 54) {
  const { b, part } = v;
  c.act(b, "float"); v.pad = 1;
  sfx("evoCharge");
  yield* c.wait(n, (k) => { const q = (k + 1) / n, e = q * q * (3 - 2 * q); b.y = LIFT * e; v.cover = Math.min(1, q * 1.3); if (part) part.y = -72 + (LIFT + 2) * e; c.bars = Math.max(c.bars, q); if (k % 9 === 0) c.fx.burst((rnd(k) - 0.5) * 70, 0, 3, [v.look.hot, v.look.pal[4]], { speed: 0.6, up: 2.2, g: -0.02, life: 40 }); });
  b.tick = (a) => { a.y = LIFT + Math.round(S(a.t * 0.07) * 3); };
}
// Counts up by doubling. each(k) runs at every step
function* count(c, v, { wait = 13, each, side } = {}) {
  for (let k = 0; k <= 10; k++) { v.count = { n: 2 ** k, hit: 6, side }; sfx("evoTick", 1, k); each?.(k); yield* c.wait(Math.max(5, Math.round(wait - k * 0.7))); }
}

const SHOWS = [
  null,
  // One Byte becomes two, then four, until 1,024 of them jump into one body
  function* (c, v) {
    const { b, part, look } = v, crowd = (v.crowd = []);
    v.pad = 0; c.act(b, "awe");
    playMusic("evolve");
    yield* c.wait(20, (k) => { v.dim = k / 20; });
    const spots = [];
    for (let r = 0; r < 6; r++) for (let i = 1; i < 22; i++) for (const s of [-1, 1]) spots.push({ x: s * (i * 27 - (r % 2 ? 13 : 0)), r, d: i * 27 + r * 34 + rnd(i * 7 + r) * 20 });
    spots.sort((p, q) => p.d - q.d);
    v.behind.push((g, W, H, mid, floor) => {
      for (let r = 5; r >= 0; r--) {
        for (const m of crowd) if (m.r === r && Math.abs(m.x) < W / 2 + 30) {
          const age = c.t - m.at, hop = age < 14 ? S((age / 14) * Math.PI) * 14 : v.cheer ? Math.abs(S(c.t * 0.16 + m.k)) * 9 : 0, q = clamp((c.t - (v.gather ?? 1e9) - m.k * 0.35) / 26), e = q * q;
          if (q >= 1) continue;
          drawSprite(g, "character_byte", v.cheer ? "victory" : "idle", c.t + m.k * 7, mid + m.x * (1 - e), floor - (r * 10 + hop) * (1 - e) + HEART * e, { color: q > 0 || age < 4 ? (rnd(m.x + m.r) > 0.5 ? "#ffffff" : look.hot) : undefined, flip: m.x > 0 });
        }
        if (r && !v.gather) { g.globalAlpha = 0.2; g.fillStyle = "#04120f"; g.fillRect(0, floor - 110, W, 112); g.globalAlpha = 1; }
      }
    });
    let n = 0;
    yield* count(c, v, { wait: 17, each: (k) => { const to = Math.min(spots.length, 2 ** k - 1); for (; n < to; n++) crowd.push({ ...spots[n], k: n % 60, at: c.t + (n % 5) }); c.fx.ring(0, -16, 30 + k * 16, k % 2 ? "#ffffff" : look.hot, 20); if (k > 6) c.shake = Math.max(c.shake, k * 1.5); } });
    v.cheer = true; sfx("levelComplete"); c.act(b, "pose"); c.shake = 10;
    yield* c.wait(56);
    v.gather = c.t; sfx("evoGather");
    yield* all(lift(c, v, 50), c.wait(56, (k) => { if (k % 7 === 6) { c.fx.ring(0, HEART, 34, k % 2 ? "#ffffff" : look.hot, 14); sfx("evoTick", 0.7, 4 + k / 7); } }));
    v.crowd = null; if (part) part.alpha = 1;
  },
  // Red, green and blue copies circle around and add up to white, to music
  function* (c, v) {
    const { b, look } = v;
    playMusic("evolve");
    yield* lift(c, v);
    v.bars = 0; v.orbit = 0;
    v.behind.push((g, W, H, mid, floor) => {
      const n = Math.ceil(W / 14);
      for (let k = 0; k < n; k++) { const u = Math.abs(k - (n - 1) / 2), h = Math.round((0.35 + 0.65 * Math.abs(S(c.t * 0.11 + k * 1.7) * S(c.t * 0.047 + k * 0.6))) * v.bars * (30 + u * 3.4) / 5); for (let y = 0; y < h; y++) { g.fillStyle = y === h - 1 ? "#ffffff" : RGB[(k + Math.floor(c.t / 14)) % 6]; g.fillRect(k * 14 + 2, floor - y * 5, 10, 3); } }
    });
    v.above.push((g, W, H, mid, floor) => {
      if (!v.orbit) return;
      const R = Math.max(0, 1 - v.orbit) * Math.min(100, W * 0.33);
      g.globalCompositeOperation = "lighter";
      ["#ff2a3a", "#2aff4a", "#2a5aff"].forEach((col, k) => { const a = v.orbit * v.orbit * 15 + (k / 3) * PI2; for (let e = 2; e >= 0; e--) drawSprite(g, b.name, "float", c.t, mid + C(a - e * 0.13) * R, floor + b.y + S(a - e * 0.13) * R * 0.34, { color: col, alpha: [1, 0.4, 0.2][e] }); });
      g.globalCompositeOperation = "source-over";
    });
    const note = (k) => { const a = c.actor("evo_note", (rnd(k) - 0.5) * 200, -8, { anim: "play", color: RGB[k % 6], tick: (q) => { q.y -= 1.1; q.x += S(q.t * 0.12) * 0.7; if (q.t > 90) q.alpha = 0; } }); return a; };
    yield* all(
      c.wait(190, (k, q) => { v.bars = Math.min(1, k / 26); v.orbit = 0.02 + q * 0.98; if (k % 13 === 0) note(k); if (k % 24 === 0) { c.fx.ring(0, HEART, 80, RGB[(k / 24) % 6], 30); sfx("evoTick", 0.5, k / 24); } }),
      later(26, count(c, v, { wait: 18, side: true, each: (k) => c.fx.burst(0, HEART, 5 + k, RGB, { speed: 2 + k * 0.2, g: 0, up: 0, life: 26 }) })));
    v.orbit = 0; c.fx.ring(0, HEART, 110, "#ffffff", 26); c.fx.burst(0, HEART, 40, RGB, { speed: 4, g: 0, up: 0, life: 40 }); sfx("weapon"); c.shake = 10;
    yield* c.wait(20, (k, q) => { v.bars = 1 - q * 0.6; });
  },
  // The new body is rendered: wires, big blocks, small blocks... and it gets stuck at 99 percent
  function* (c, v) {
    const { b, look, form, part } = v, now = `evolve_${FORMS[form].id}`;
    playMusic("evolve");
    yield* lift(c, v);
    if (part) part.alpha = 0;
    v.shade = pulse; v.pad = 0; v.done = 0; v.heat = 0; v.stage = 0;
    v.behind.push((g, W, H, mid, floor) => { // the floor of an old computer game
      const y0 = floor - 14; g.fillStyle = look.pal[3]; g.fillRect(0, y0, W, 1);
      for (let k = 0; k < 9; k++) { const q = ((k + (c.t % 20) / 20) / 9) ** 2.2; g.fillStyle = look.pal[q > 0.3 ? 4 : 3]; g.fillRect(0, Math.round(y0 + q * (H - y0)), W, 1); }
      g.fillStyle = look.pal[3]; for (let k = -12; k <= 12; k++) line(g, mid + k * 13, y0, mid + k * 62, H, 1);
      for (let k = 0; k < v.heat * 190; k++) { const q = (c.t * (0.012 + rnd(k) * 0.014) + rnd(k + 7)) % 1, x = rnd(k + 3) * W, s = Math.round((1 - q) * 11) + 1; g.fillStyle = [look.pal[5], look.pal[4], look.pal[3], look.pal[2]][Math.floor(q * 4)]; g.fillRect(Math.round(x + S(q * 9 + k) * 5), Math.round(H - q * H * 0.75 * v.heat), s, s + 1); }
    });
    b.alpha = 0;
    v.above.push((g, W, H, mid, floor) => {
      if (v.done >= 100) return;
      const y = floor + b.y, p = v.done, hot = v.heat > 0.5 && c.t % 16 < 8;
      if (p < 14) { drawSprite(g, b.name, "float", b.t, mid, y); mosaic(g, b.name, "float", b.t, mid, y, 1, "#ffffff", p / 14); }
      else if (p < 40) { wire(g, p % 10 < 5 ? b.name : now, "float", c.t, mid, y, look.hot); mosaic(g, now, "float", c.t, mid, y, 8, look.pal[3], (p - 14) / 26); }
      else { const step = p < 62 ? [8, 4, 40, 22] : p < 82 ? [4, 2, 62, 20] : [2, 1, 82, 17]; mosaic(g, now, "float", c.t, mid, y, step[0], look.pal[3], 1); mosaic(g, now, "float", c.t, mid, y, step[1], hot ? "#ffffff" : look.pal[4], (p - step[2]) / step[3]); wire(g, now, "float", c.t, mid, y, look.hot); }
      const sweep = p < 14 ? p / 14 : p < 40 ? (p - 14) / 26 : p < 62 ? (p - 40) / 22 : p < 82 ? (p - 62) / 20 : p < 99 ? (p - 82) / 17 : -1;
      if (sweep >= 0) { g.fillStyle = "#ffffff"; g.fillRect(mid - 46, Math.round(y - 53 + sweep * 60), 92, 1); g.fillStyle = look.hot; g.fillRect(mid - 46, Math.round(y - 52 + sweep * 60), 92, 1); }
    });
    v.titles.push((g, W) => {
      const w = 150, x = Math.round(W / 2 - w / 2), y = bar(c) + 8, p = Math.floor(v.done), hot = v.heat > 0;
      drawText(g, hot ? "TEMPERATURE: YES" : `RENDERING${".".repeat(1 + (Math.floor(c.t / 16) % 3))}`, x, y, { color: hot ? "#ff6a5e" : look.hot, outline: "#0b0b1a" });
      drawText(g, `${p}%`, x + w, y, { align: 1, outline: "#0b0b1a" });
      g.fillStyle = "#0b0b1a"; g.fillRect(x - 2, y + 11, w + 4, 9); g.fillStyle = look.pal[2]; g.fillRect(x, y + 13, w, 5); g.fillStyle = hot ? "#ff6a5e" : look.pal[4]; g.fillRect(x, y + 13, Math.round((w * v.done) / 100), 5);
    });
    c.zoom = 2;
    yield* c.wait(215, (k, q) => { v.done = q * 99; if (k % 18 === 0) sfx("evoTick", 0.6, k / 18); if (k % 54 === 53) { c.fx.ring(0, HEART, 70, look.hot, 24); sfx("zap"); } });
    v.done = 99; sfx("ui_no"); c.zoom = 1;
    yield* c.wait(64); // nobody likes 99 percent
    sfx("siren"); yield* c.wait(80, (k, q) => { v.heat = q; if (k % 10 === 0) c.shake = 6 + q * 10; if (k % 16 === 0) sfx("flame"); });
    v.titles.pop(); v.done = 100; b.alpha = 1; v.shade = null;
    if (part) part.alpha = 1;
  },
  // Everyone Byte used to be comes back, and the platters start to spin
  function* (c, v) {
    const { b, look, part } = v;
    playMusic("evolve");
    if (part) part.alpha = 0;
    yield* lift(c, v, 60);
    v.platter = 0; v.pad = 0;
    v.behind.push((g, W, H, mid, floor) => {
      for (let k = 0; k < 26; k++) { const q = (c.t * (0.006 + rnd(k) * 0.008) + rnd(k + 60)) % 1; g.fillStyle = k % 3 ? look.pal[4] : "#ffffff"; g.fillRect(Math.round(rnd(k + 5) * W), Math.round(H - q * H), 1, 4 + (k % 4) * 4); }
      drawSprite(g, "evo_platter", "play", c.t, mid, floor + 16 + Math.round((1 - v.platter) * 90));
    });
    sfx("gate"); yield* c.wait(34, (k, q) => { v.platter = Math.min(1, q * 1.05); });
    v.platter = 1;
    for (let k = 0; k < v.form - 1; k++) {
      const id = FORMS[k].id, x = (k % 2 ? 1 : -1) * 88, y = k < 2 ? -66 : -20;
      v.bolt = { x, y: y - 12, t: 14, seed: c.t }; sfx("zap"); sfx("evoTick", 1, k * 3);
      const m = c.actor(`evolve_${id}`, x, y, { anim: "pose", flip: x > 0, color: "#ffffff" });
      c.fx.ring(x, y - 14, 40, look.pal[4], 20); c.fx.play("evo_flare", x, y - 14);
      v.name = { t: FORMS[k].name, x, y: y + 6 };
      yield* c.wait(8); m.color = undefined; yield* c.wait(34);
      m.color = k % 2 ? "#ffffff" : look.pal[4]; v.name = null; sfx("evoGather", 0.6);
      const x0 = m.x, y0 = m.y; yield* c.wait(15, (j, q) => { const e = q * q; m.x = x0 * (1 - e); m.y = y0 + (LIFT - y0) * e; if (j % 2) c.fx.burst(m.x, m.y - 14, 3, [look.pal[4], "#ffffff"], { speed: 1, g: 0, up: 0, life: 20 }); });
      c.actors = c.actors.filter((a) => a !== m); c.fx.burst(0, HEART, 22, [look.pal[4], "#ffffff", look.pal[3]], { speed: 3.4, g: 0, up: 0 }); c.shake = 8;
    }
    yield* c.wait(10);
    sfx("evoCrown"); v.beam = 0;
    if (part) { part.alpha = 1; part.y = -210; }
    yield* c.wait(96, (k, q) => { v.beam = Math.min(1, q * 2.4) * 44; if (part) part.y = -210 + (210 + LIFT - 28) * (1 - (1 - q) ** 2); if (k % 6 === 0) c.fx.bit((rnd(k) - 0.5) * 44, -190, 0, 1.5, k % 12 ? "#ffffff" : look.pal[4], 80, 0, 2); });
    v.beam = 0;
  },
];

// ---------------------------------------------------------------- What the new form can do
const SKILLS = [
  null,
  function* (c, v) { // DATA SLAM
    const { b, look, now } = v, bugs = [58, -58].map((x) => c.actor("enemy_crawler", x + Math.sign(x) * 90, 0, { anim: "move", flip: x > 0 }));
    yield* c.wait(42, () => bugs.forEach((m) => { m.x -= Math.sign(m.x) * 2.1; }));
    b.name = now; c.act(b, "jump"); sfx("jump"); yield* c.go(b, 0, 16, -52); c.act(b, "slam"); sfx("slam"); yield* c.wait(8); yield* c.go(b, 0, 7, 0);
    sfx("slamLand"); c.shake = 16; c.fx.play("evo_shock", 0, 0); c.fx.burst(0, -2, 30, ["#ffffff", look.hot, "#c9d6e8"], { speed: 4, up: 1.6 }); b.name = v.nowE; c.act(b, "touch");
    yield* c.wait(6); for (const m of bugs) { c.fx.play("effect_explosion", m.x, -8); c.act(m, "defeat"); m.vy = -1.5; m.vx = Math.sign(m.x) * 2.5; } sfx("boom"); yield* c.wait(36); bugs.forEach((m) => { m.alpha = 0; });
  },
  function* (c, v) { // RGB MAGNET
    const { b } = v, bits = [];
    for (let k = 0; k < 22; k++) { const s = k % 2 ? 1 : -1; bits.push(c.actor("item_byte", s * (90 + rnd(k) * 90), -10 - rnd(k + 8) * 110, { anim: "idle", go: 24 + k * 3 })); }
    c.act(b, "pose");
    yield* c.wait(112, (k) => { if (k % 12 === 0 && k < 90) c.fx.ring(0, -16, 90, RGB[(k / 12) % 6], 22); for (const m of bits) if (m.alpha && k >= m.go) { m.x += (0 - m.x) * 0.13; m.y += (-16 - m.y) * 0.13; if (Math.abs(m.x) < 8) { m.alpha = 0; sfx("byte"); c.fx.play("effect_sparkle", m.x, m.y); } } });
  },
  function* (c, v) { // HEAT SINK
    const { b, now } = v, target = c.actor("enemy_giantbug", 200, 0, { anim: "move", flip: true });
    yield* c.go(target, 104, 34); c.act(target, "idle"); target.flip = true; b.name = now;
    for (let k = 0; k < 13; k++) { b.anim = "shoot"; b.t = 0; sfx("shoot_av"); c.fx.play("effect_muzzle", 24, -14); const y = -13 - (k % 3) * 2; const s = c.actor("shot_av_m", 28, y, { anim: "play", vx: 8, tick: (q) => { if (q.x > 88 && q.alpha) { q.alpha = 0; q.vx = 0; c.fx.play("effect_hit", 92, q.y); sfx("hit"); } } }); s.y = y; if (k % 2) { c.fx.play("effect_puff", -4, -38, {}); } yield* c.wait(6); }
    yield* c.wait(8); c.fx.play("effect_big_boom", 104, -16); sfx("boom"); c.shake = 12; target.alpha = 0; b.name = v.nowE; c.act(b, "pose"); for (let k = 0; k < 6; k++) c.fx.play("effect_puff", -10 + k * 4, -40 - (k % 2) * 5, { t: -k * 3 }); yield* c.wait(34);
  },
  function* (c, v) { // SELF-REPAIR
    const { b } = v, suit = c.actor("armor_5", 0, -16, { anim: "play" });
    sfx("armorUp"); c.fx.play("effect_armor_up", 0, -16); yield* c.wait(30);
    sfx("armorBreak"); c.shake = 10; c.fx.burst(0, -16, 26, ["#ffa84a", "#ffe052", "#f0701a"], { speed: 3 }); suit.name = "armor_1"; c.act(b, "charge"); yield* c.wait(24); c.act(b, "pose");
    for (let k = 2; k <= 5; k++) { suit.name = `armor_${k}`; sfx("patch"); c.fx.ring(0, -16, 30 + k * 5, "#7dff8a", 20); c.fx.burst(0, -4, 6, ["#7dff8a", "#ffffff"], { up: 2, g: 0, life: 30 }); yield* c.wait(13); }
    c.fx.play("evo_flare", 0, -16); sfx("evoTick", 1, 12); yield* c.wait(18); suit.alpha = 0;
  },
];

// ---------------------------------------------------------------- The film
export function* evolve(c, { form, world }) {
  const look = LOOK[form], next = FORMS[form], nowE = `evolve_${next.id}`, oldE = `evolve_${FORMS[form - 1].id}`, was = `character_${FORMS[form - 1].id}`;
  const v = { form, look, cover: 0, dim: 0, pad: 0, beam: 0, aura: 0, inflow: 0, storm: 0, crack: -1, cut: 0, cutEnd: 0, count: null, behind: [], above: [], titles: [], shade: null, now: `character_${next.id}`, nowE };
  const calm = () => !settings.flashes;

  c.painter = (g, W, H, mid, floor) => {
    if (v.dim && !v.cover) { g.globalAlpha = v.dim * 0.55; g.fillStyle = look.pal[0]; g.fillRect(0, 0, W, floor); g.globalAlpha = 1; }
    if (v.cover > 0) { light.size(W, H, mid, floor + (v.low ?? HEART)); light.paint(g, look.pal, (v.shade || vortex)(c.t, v.speed || 1, v.power || 0), v.cover, v.ground ? floor : 1e9); }
    for (const f of v.behind) f(g, W, H, mid, floor);
    if (v.pad) drawSprite(g, "evo_pad", "play", c.t, mid, floor + 2);
    if (v.beam > 0) beam(g, mid, 0, floor + 12, v.beam, c.t, [look.pal[3], look.pal[4], look.pal[5], "#ffffff"]);
    if (v.halo) { const p = v.part; g.fillStyle = look.hot; for (let k = 0; k < 12; k++) { const a = (k / 12) * PI2 + c.t * 0.03, r = 27 + (k % 2) * 3 + S(c.t * 0.12) * 2; line(g, mid + p.x + C(a) * r, floor + p.y + S(a) * r, mid + p.x + C(a) * (r + 7), floor + p.y + S(a) * (r + 7), 2); } }
    if (v.aura && v.b.alpha > 0) { const r = 1 + Math.floor((c.t / 5) % 3), a = v.b; for (const [u, w, col] of [[r + 1, 0, look.pal[4]], [r, 0, look.hot]]) for (let k = 0; k < 8; k++) drawSprite(g, a.name, a.anim, a.t, mid + a.x + C((k / 8) * PI2) * u, floor + a.y - 1 + S((k / 8) * PI2) * u + w, { color: col }); }
  };
  c.front = (g, W, H, mid, floor) => {
    if (v.inflow) stream(g, mid, floor + HEART, c.t, Math.round(v.inflow * 70), Math.max(W, H) * 0.6, [look.hot, look.pal[4], "#ffffff", look.pal[3]], true);
    for (const f of v.above) f(g, W, H, mid, floor);
    if (v.crack >= 0) {
      const n = Math.min(12, Math.floor(v.crack / 6)), R = Math.hypot(W, H) * 0.6;
      for (let k = 0; k < n; k++) { const a = k * 2.4 + 0.4 + S(c.t * 0.02 + k) * 0.08, w = 2 + (k % 3); g.fillStyle = k % 2 ? look.hot : "#ffffff"; for (let d = 15; d < R; d += 3) if (d < R * 0.4 || Math.floor(d / 3) % 2) g.fillRect(Math.round(mid + C(a) * d - w / 2), Math.round(floor + HEART + S(a) * d - w / 2), w + Math.floor(d / 50), w + Math.floor(d / 50)); }
      shell(g, v.b, mid + v.b.x, floor + v.b.y, v.crack, look, c.t);
    }
    const hit = Math.floor(c.t / 5);
    if (v.storm) for (let k = 0; k < Math.ceil(v.storm * 4); k++) if (rnd(hit + k * 31) < v.storm * (calm() ? 0.3 : 0.7)) { const a = rnd(hit * 3 + k) * PI2; zap(g, mid + C(a) * W * 0.55, floor + HEART + S(a) * H * 0.55, mid + C(a) * 14, floor + HEART + S(a) * 14, hit + k * 17, look.pal[4]); }
    if (v.bolt && v.bolt.t-- > 0) zap(g, mid + v.bolt.x * 1.3, 0, mid + v.bolt.x, floor + v.bolt.y, v.bolt.seed + Math.floor(v.bolt.t / 4), look.pal[4]);
    if (v.name) drawText(g, v.name.t, mid + v.name.x, floor + v.name.y, { align: 0.5, outline: "#0b0b1a", color: look.hot });
  };
  c.card = (g, W, H) => {
    for (const f of v.titles) f(g, W, H);
    if (v.count) { const q = v.count, y = bar(c) + 7, x = q.side && H < 330 ? W * 0.8 : W / 2; if (q.hit > 0) q.hit--; drawText(g, big(q.n), x, y, { align: 0.5, scale: q.hit > 3 ? 3 : 2, color: q.hit > 0 ? "#ffffff" : look.hot, outline: "#0b0b1a" }); drawText(g, q.n === 1 ? look.unit.slice(0, -1) : look.unit, x, y + (q.hit > 3 ? 28 : 20), { align: 0.5, outline: "#0b0b1a" }); }
    if (v.cut) closeUp(g, W, H, v, form, c.t);
    if (v.black) { g.fillStyle = "#05050c"; g.fillRect(0, 0, W, H); const w = Math.round(W * clamp(1 - v.black / 13)); g.fillStyle = "#ffffff"; g.fillRect(Math.round(W / 2 - w / 2), Math.round(H * 0.4), w, 2); }
  };

  // --- The boss falls apart
  stopMusic(0.3);
  c.dark = 1; c.bg(WORLDS[world - 1].key);
  const boss = c.actor(`boss_${WORLDS[world - 1].boss}`, 62, 0, { anim: "hurt", flip: true }), b = (v.b = c.actor(was, -84, 0));
  yield* all(c.fade(0, 18), c.wait(60, (k) => { c.bars = Math.min(1, k / 20); boss.x = 62 + (k % 4 < 2 ? 1 : -1); if (k % 11 === 5) { c.fx.play("effect_explosion", 62 + (rnd(k) - 0.5) * 80, -14 - rnd(k + 1) * 70); sfx("boom"); c.shake = 6; } }));
  c.act(boss, "defeat"); sfx("bigBlast"); c.white = 0.9; c.shake = 26;
  for (let k = 0; k < 6; k++) c.fx.play("effect_big_boom", 62 + (rnd(k + 3) - 0.5) * 90, -20 - rnd(k + 6) * 70, { t: -k * 4 });
  c.fx.burst(62, -40, 60, [look.hot, look.pal[4], "#ffffff", "#ff86cc"], { speed: 5, life: 70 });
  yield* c.wait(48); boss.alpha = 0;
  // --- Something is left over
  const part = (v.part = c.actor(`evo_part_${form}`, 62, -40, { anim: "play" }));
  v.halo = true; sfx("evoFind"); c.fx.play("evo_flare", 62, -40); c.fx.ring(62, -40, 60, look.hot, 30);
  part.tick = (a) => { a.oy = S(a.t * 0.08) * 3; };
  v.titles.push((g, W, H) => { const y = Math.round(H * 0.68) - 40 - 44; if (v.halo) drawText(g, look.part, W / 2 + part.x, y, { align: 0.5, color: look.hot, outline: "#0b0b1a" }); });
  c.act(b, "run"); yield* c.go(b, -4, 34); b.name = oldE; c.act(b, "awe");
  yield* c.wait(16);
  b.name = was; yield* c.say(...look.before[0], { talker: b, hold: 110 }); b.name = oldE; c.act(b, "awe");
  yield* c.say(...look.before[1], { hold: 110 });
  v.halo = false; v.titles.pop(); part.tick = null;
  sfx("warp"); yield* c.wait(30, (k) => { const q = (k + 1) / 30; part.x = 62 * (1 - q); part.y = -40 - 32 * q - S(q * Math.PI) * 26; b.x = -4 * (1 - q); if (k % 3 === 0) c.fx.bit(part.x, part.y, 0, 0.4, look.hot, 26, 0, 2); });
  part.x = 0; b.x = 0;

  // --- The show, then the shell
  yield* SHOWS[form](c, v);
  v.titles.length = 0; v.above.length = 0; v.count = null; b.alpha = 1; c.act(b, "charge");
  if (form !== 4) v.behind.length = 0;
  v.speed = 2; v.shade = null; c.zoom = 2; sfx("evoCharge");
  const y0 = part.y; yield* c.wait(12, (k) => { const q = ((k + 1) / 12) ** 2; part.y = y0 + (b.y - 30 - y0) * q; });
  part.alpha = 0; sfx("clink"); sfx("weapon"); c.shake = 14; c.fx.ring(0, b.y - 28, 50, "#ffffff", 22); c.fx.burst(0, b.y - 28, 24, [look.hot, "#ffffff"], { speed: 3 });
  b.tick = (a) => { a.y = LIFT; a.x = a.t % 4 < 2 ? 0 : 1; };
  v.aura = 1; yield* c.wait(26, (k, q) => { v.inflow = q; });
  v.crack = 0;
  yield* c.wait(92, (k, q) => { v.crack = k * 0.62; v.power = q * 1.6; v.speed = 2; v.storm = q; if (k % 15 === 0) { sfx("evoCrack", 1, k / 15); c.shake = 5 + q * 12; c.fx.burst(0, HEART, 8, [look.hot, "#ffffff"], { speed: 3, g: 0, up: 0 }); } });
  // --- Eyes open
  c.zoom = 1; v.storm = 0; v.inflow = 0; c.shake = 0; v.cutEnd = 99; stopMusic(0.5); sfx("evoEyes");
  yield* c.wait(66, (k) => { v.cut = k + 1; v.cutEnd = 66 - k; if (k === 27) sfx("evoCrown"); });
  v.cut = 0; v.black = 1; yield* c.wait(13, (k) => { v.black = 13 - k; });
  // --- Change
  v.black = 0; v.crack = -1; v.aura = 0; v.behind.length = 0; v.pad = 0; v.power = 0; v.shade = rays; b.name = nowE; b.tick = null; b.x = 0; b.y = LIFT; c.act(b, "glow"); b.color = "#ffffff";
  c.white = 1; c.shake = 34; sfx("evoBurst"); playMusic("evolved");
  c.fx.play("evo_flare", 0, HEART, { s: 2 });
  [150, 110, 70].forEach((r, k) => c.fx.ring(0, HEART, r, [look.hot, "#ffffff", look.pal[4]][k], 34));
  c.fx.burst(0, HEART, 90, [look.hot, "#ffffff", look.pal[4], look.pal[3]], { speed: 6, life: 70 });
  for (let k = 0; k < 26; k++) { const a = rnd(k) * PI2, s = 2 + rnd(k + 30) * 5; c.actor(`evo_shard_${k % 2}`, C(a) * 10, HEART + S(a) * 10, { anim: "play", t: k * 5, color: k % 3 ? undefined : look.hot, vx: C(a) * s, vy: S(a) * s - 1.6, tick: (q) => { q.vy += 0.16; if (q.y > 120) { q.alpha = 0; q.vx = q.vy = 0; } } }); }
  yield* c.wait(16); b.color = undefined; v.aura = 1;
  b.tick = (a) => { a.y = LIFT + Math.round(S(a.t * 0.07) * 3); };
  yield* c.wait(52);
  // --- Landing
  b.tick = null; c.act(b, "drop"); sfx("fall"); yield* c.go(b, 0, 7, LIFT - 14);
  yield* c.wait(9, (k) => { b.y = (LIFT - 14) * (1 - ((k + 1) / 9) ** 2); });
  b.y = 0; v.aura = 0; v.ground = true; v.low = -20; c.act(b, "touch"); sfx("slamLand"); sfx("stomp"); c.shake = 20; c.fx.play("evo_shock", 0, 0); c.fx.burst(0, -2, 40, ["#ffffff", "#c9d6e8", look.hot], { speed: 5, up: 1.8 });
  yield* c.wait(34); c.act(b, "pose");
  // --- The name, letter by letter
  c.actors = [b]; const name = next.name, t0 = c.t;
  v.titles.push((g, W) => {
    const k = 3, w = textWidth(name) * k, y = bar(c) + 8; let x = Math.round(W / 2 - w / 2);
    [...name].forEach((ch, j) => { const age = c.t - t0 - j * 5, lw = (textWidth(ch) + 1) * k; if (age >= 0) { const s = age < 3 ? 6 : age < 6 ? 4 : 3; drawText(g, ch, x + (lw - k) / 2, y - (s - 3) * 4, { align: 0.5, scale: s, color: age < 9 ? "#ffffff" : (Math.floor(c.t / 3) - j) % 34 === 0 ? "#ffffff" : look.hot, outline: "#0b0b1a" }); } x += lw; });
    const age = c.t - t0 - name.length * 5 - 8;
    if (age > 0) drawText(g, next.size.slice(0, Math.ceil(age / 2)), W / 2, y + 30, { align: 0.5, outline: "#0b0b1a" });
    if (age > 30) wrap(next.perk, Math.min(W - Math.max(24, view.portrait && innerWidth * 3 < innerHeight * 2 ? 0 : 172 / view.css), 270)).forEach((l, j) => drawText(g, l, W / 2, y + 43 + j * 11, { align: 0.5, color: "#7dff8a", outline: "#0b0b1a" }));
  });
  for (let j = 0; j < name.length; j++) { sfx("evoLetter", 1, j); c.shake = Math.max(c.shake, 4); yield* c.wait(5); }
  sfx("levelComplete"); yield* c.wait(50);
  yield* SKILLS[form](c, v);
  // --- How far Byte has come: everyone in a row, and who is still to come
  b.name = nowE; c.act(b, "pose"); c.actors = [b]; b.x = 0; b.y = 0; b.flip = false;
  const row = FORMS.map((f, k) => ({ f, k, x: (k - form) * 44 })).filter((r) => r.k !== form), t1 = c.t;
  const shift = form === 1 ? -36 : form === 2 ? 0 : form === 3 ? 26 : 52; // keeps the whole row in the picture
  yield* c.go(b, shift, 18); b.flip = false; c.act(b, "pose");
  v.behind.push((g, W, H, mid, floor) => row.forEach((r) => {
    const age = c.t - t1 - 18 - Math.abs(r.k - form) * 9; if (age < 0) return;
    const x = mid + shift + r.x * Math.min(1, (W - 40) / 250), past = r.k < form;
    if (past) { if (age < 8) drawSprite(g, `evolve_${r.f.id}`, "awe", 0, x, floor, { color: "#ffffff" }); else drawSprite(g, `character_${r.f.id}`, "walk", c.t, x, floor); }
    else { drawSprite(g, `character_${r.f.id}`, "idle", 0, x, floor, { color: "#0b0b1a" }); if (age > 8) drawText(g, "?", x + 2, floor - 54 + Math.round(S(c.t * 0.1 + r.k) * 2), { align: 0.5, color: look.hot, outline: "#0b0b1a", scale: 2 }); }
  }));
  for (let k = 0; k < 4; k++) { yield* c.wait(11); if (k < Math.max(form, 4 - form)) sfx("evoTick", 0.8, k * 2 + 3); }
  yield* c.say(...look.after[0]);
  b.name = v.now; yield* c.say(...look.after[1], { talker: b });
  yield* all(c.fade(1), later(13, (function* () { v.titles.length = 0; yield; })()));
  c.painter = c.front = c.card = null; c.bars = 0;
}

// The big light behind the last scene of the ending
export function halo(c, form, y) {
  const look = LOOK[form]; let cover = 0;
  c.painter = (g, W, H, mid, floor) => { cover = Math.min(0.94, cover + 0.02); light.size(W, H, mid, floor + y); light.paint(g, look.pal, rays(c.t, 14), cover, floor); };
}
