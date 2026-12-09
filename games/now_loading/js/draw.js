/*
 * Shared drawing and math helpers. Every piece of art in Now Loading... is drawn by code,
 * and these are the building blocks the mini-games share: shapes, text, a tiny pixel
 * font, loading icons (spinners, hourglasses, Wi-Fi, files) and a seeded random generator.
 */
export const TAU = Math.PI * 2;
export const FONT = {
  ox: '"Oxanium", "Trebuchet MS", sans-serif',
  sora: '"Sora", "Segoe UI", sans-serif',
  mono: '"Consolas", "Courier New", monospace',
  comic: '"Comic Sans MS", "Chalkboard SE", "Oxanium", sans-serif',
  serif: 'Georgia, "Times New Roman", serif',
};

// ------------------------------------------------------------------ math
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const rand = (a = 0, b = 1) => a + Math.random() * (b - a);
export const randi = (a, b) => Math.floor(a + Math.random() * (b - a + 1));
export const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
export const chance = (p) => Math.random() < p;
export const dist = (ax, ay, bx, by) => Math.hypot(bx - ax, by - ay);
export const sign = (v) => (v < 0 ? -1 : 1);
export const ease = {
  out: (t) => 1 - (1 - t) * (1 - t),
  in: (t) => t * t,
  inOut: (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2),
  back: (t) => 1 + 2.7 * Math.pow(t - 1, 3) + 1.7 * Math.pow(t - 1, 2),
  elastic: (t) => (t === 0 || t === 1 ? t : Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * (TAU / 3)) + 1),
};
export function angleDiff(a, b) {
  let d = (b - a) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return d;
}
export function shuffle(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}
// mulberry32: a small seeded generator, so icons and music stay the same every visit
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function hashStr(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}
export function circleRect(cx, cy, r, x, y, w, h) {
  const nx = clamp(cx, x, x + w);
  const ny = clamp(cy, y, y + h);
  return (cx - nx) ** 2 + (cy - ny) ** 2 < r * r;
}
export function segDist(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const l = dx * dx + dy * dy || 1;
  const t = clamp(((px - ax) * dx + (py - ay) * dy) / l, 0, 1);
  return Math.hypot(px - (ax + dx * t), py - (ay + dy * t));
}
export function segmentsCross(a, b, c, d) {
  const o = (p, q, r) => (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x);
  const o1 = o(a, b, c);
  const o2 = o(a, b, d);
  const o3 = o(c, d, a);
  const o4 = o(c, d, b);
  return o1 * o2 < 0 && o3 * o4 < 0;
}

// ------------------------------------------------------------------ colour
export function hsl(h, s = 80, l = 60, a = 1) {
  return a === 1 ? `hsl(${h % 360} ${s}% ${l}%)` : `hsl(${h % 360} ${s}% ${l}% / ${a})`;
}
export function withAlpha(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

// ------------------------------------------------------------------ shapes
export function rr(ctx, x, y, w, h, r = 8) {
  r = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
export function fillRR(ctx, x, y, w, h, r, fill, stroke, lw = 2) {
  rr(ctx, x, y, w, h, r);
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lw;
    ctx.stroke();
  }
}
export function circle(ctx, x, y, r, fill, stroke, lw = 2) {
  ctx.beginPath();
  ctx.arc(x, y, Math.max(0, r), 0, TAU);
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lw;
    ctx.stroke();
  }
}
export function poly(ctx, x, y, r, n, rot = 0) {
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const a = rot + (i / n) * TAU - Math.PI / 2;
    ctx[i ? "lineTo" : "moveTo"](x + Math.cos(a) * r, y + Math.sin(a) * r);
  }
  ctx.closePath();
}
export function star(ctx, x, y, r, n = 5, inner = 0.45, rot = 0) {
  ctx.beginPath();
  for (let i = 0; i < n * 2; i++) {
    const a = rot + (i / (n * 2)) * TAU - Math.PI / 2;
    const rr2 = i % 2 ? r * inner : r;
    ctx[i ? "lineTo" : "moveTo"](x + Math.cos(a) * rr2, y + Math.sin(a) * rr2);
  }
  ctx.closePath();
}
export function line(ctx, x1, y1, x2, y2, color, w = 2) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.strokeStyle = color;
  ctx.lineWidth = w;
  ctx.stroke();
}
// Colour-blind-friendly symbols: every colour-coded thing in the games also has a shape.
export const SHAPES = ["circle", "square", "triangle", "diamond", "star", "hex"];
export function shape(ctx, kind, x, y, r, fill, stroke, lw = 2) {
  switch (kind) {
    case "square":
      ctx.beginPath();
      ctx.rect(x - r * 0.85, y - r * 0.85, r * 1.7, r * 1.7);
      break;
    case "triangle":
      poly(ctx, x, y + r * 0.15, r * 1.1, 3);
      break;
    case "diamond":
      poly(ctx, x, y, r * 1.05, 4);
      break;
    case "star":
      star(ctx, x, y, r * 1.15, 5, 0.5);
      break;
    case "hex":
      poly(ctx, x, y, r, 6, Math.PI / 6);
      break;
    default:
      ctx.beginPath();
      ctx.arc(x, y, r, 0, TAU);
  }
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lw;
    ctx.stroke();
  }
}

// ------------------------------------------------------------------ text
export function text(ctx, str, x, y, o = {}) {
  const size = o.size || 16;
  ctx.font = `${o.weight || 700} ${size}px ${FONT[o.font || "ox"] || o.font}`;
  ctx.textAlign = o.align || "center";
  ctx.textBaseline = o.baseline || "middle";
  if (o.shadow) {
    ctx.shadowColor = o.shadow;
    ctx.shadowBlur = o.blur ?? 12;
  }
  if (o.stroke) {
    ctx.lineJoin = "round";
    ctx.strokeStyle = o.stroke;
    ctx.lineWidth = o.lw || Math.max(2, size / 6);
    ctx.strokeText(str, x, y);
  }
  ctx.fillStyle = o.color || "#fff";
  ctx.fillText(str, x, y);
  if (o.shadow) ctx.shadowBlur = 0;
}
export function fitText(ctx, str, maxW, size, font = "ox", weight = 700) {
  ctx.font = `${weight} ${size}px ${FONT[font]}`;
  const w = ctx.measureText(str).width;
  return w > maxW ? Math.max(8, Math.floor((size * maxW) / w)) : size;
}

// A 5x5 pixel font for the retro games (rows are 5-bit masks, top to bottom).
const PIX = {
  A: [14, 17, 31, 17, 17], B: [30, 17, 30, 17, 30], C: [15, 16, 16, 16, 15], D: [30, 17, 17, 17, 30],
  E: [31, 16, 30, 16, 31], F: [31, 16, 30, 16, 16], G: [15, 16, 19, 17, 15], H: [17, 17, 31, 17, 17],
  I: [31, 4, 4, 4, 31], J: [7, 2, 2, 18, 12], K: [17, 18, 28, 18, 17], L: [16, 16, 16, 16, 31],
  M: [17, 27, 21, 17, 17], N: [17, 25, 21, 19, 17], O: [14, 17, 17, 17, 14], P: [30, 17, 30, 16, 16],
  Q: [14, 17, 21, 18, 13], R: [30, 17, 30, 18, 17], S: [15, 16, 14, 1, 30], T: [31, 4, 4, 4, 4],
  U: [17, 17, 17, 17, 14], V: [17, 17, 17, 10, 4], W: [17, 17, 21, 27, 17], X: [17, 10, 4, 10, 17],
  Y: [17, 10, 4, 4, 4], Z: [31, 2, 4, 8, 31], 0: [14, 19, 21, 25, 14], 1: [4, 12, 4, 4, 14],
  2: [30, 1, 14, 16, 31], 3: [30, 1, 14, 1, 30], 4: [18, 18, 31, 2, 2], 5: [31, 16, 30, 1, 30],
  6: [14, 16, 30, 17, 14], 7: [31, 1, 2, 4, 4], 8: [14, 17, 14, 17, 14], 9: [14, 17, 15, 1, 14],
  "%": [25, 26, 4, 11, 19], ".": [0, 0, 0, 0, 4], "!": [4, 4, 4, 0, 4], "?": [14, 1, 6, 0, 4],
  ":": [0, 4, 0, 4, 0], "-": [0, 0, 14, 0, 0], "/": [1, 2, 4, 8, 16], "+": [0, 4, 14, 4, 0],
  "x": [0, 17, 10, 4, 10], "'": [4, 4, 0, 0, 0], ",": [0, 0, 0, 4, 8], "=": [0, 31, 0, 31, 0],
  "<": [2, 4, 8, 4, 2], ">": [8, 4, 2, 4, 8], "#": [10, 31, 10, 31, 10], " ": [0, 0, 0, 0, 0],
};
export function pixelText(ctx, str, x, y, scale = 3, color = "#fff", align = "center") {
  str = String(str).toUpperCase();
  const cw = 6 * scale;
  const w = str.length * cw - scale;
  let sx = align === "center" ? x - w / 2 : align === "right" ? x - w : x;
  const sy = y - (5 * scale) / 2;
  ctx.fillStyle = color;
  for (const ch of str) {
    const rows = PIX[ch] || PIX["?"];
    for (let r = 0; r < 5; r++) {
      const m = rows[r];
      if (!m) continue;
      for (let c = 0; c < 5; c++) if (m & (16 >> c)) ctx.fillRect(Math.round(sx + c * scale), Math.round(sy + r * scale), scale, scale);
    }
    sx += cw;
  }
}

// ------------------------------------------------------------------ loading icons
export function spinner(ctx, x, y, r, t, o = {}) {
  const n = o.spokes || 8;
  const color = o.color || "#fff";
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(o.angle ?? t * (o.speed || 6));
  ctx.lineCap = "round";
  ctx.lineWidth = o.width || Math.max(2, r * 0.22);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    ctx.globalAlpha = (o.alpha ?? 1) * (0.15 + 0.85 * (i / (n - 1)));
    ctx.strokeStyle = o.colors ? o.colors[i % o.colors.length] : color;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * r * 0.45, Math.sin(a) * r * 0.45);
    ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    ctx.stroke();
  }
  ctx.restore();
  ctx.globalAlpha = 1;
}
export function ringSpinner(ctx, x, y, r, t, color = "#fff", w = 4, track = "rgba(255,255,255,0.15)") {
  ctx.lineCap = "round";
  circle(ctx, x, y, r, null, track, w);
  const a = t * 5;
  const len = 1.2 + Math.sin(t * 3) * 0.8;
  ctx.beginPath();
  ctx.arc(x, y, r, a, a + len);
  ctx.strokeStyle = color;
  ctx.lineWidth = w;
  ctx.stroke();
}
export function hourglass(ctx, x, y, s, t, color = "#ffd34d", sand = "#ffb000") {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.sin(t * 2) * 0.15);
  const w = s * 0.5;
  const h = s * 0.62;
  ctx.fillStyle = color;
  ctx.fillRect(-w - s * 0.06, -h - s * 0.08, (w + s * 0.06) * 2, s * 0.1);
  ctx.fillRect(-w - s * 0.06, h - s * 0.02, (w + s * 0.06) * 2, s * 0.1);
  ctx.beginPath();
  ctx.moveTo(-w, -h);
  ctx.lineTo(w, -h);
  ctx.lineTo(s * 0.06, 0);
  ctx.lineTo(w, h);
  ctx.lineTo(-w, h);
  ctx.lineTo(-s * 0.06, 0);
  ctx.closePath();
  ctx.fillStyle = "rgba(255,255,255,0.25)";
  ctx.fill();
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(1.5, s * 0.06);
  ctx.stroke();
  const f = (t * 0.3) % 1;
  ctx.fillStyle = sand;
  ctx.beginPath();
  ctx.moveTo(-w * (1 - f) * 0.9, -h * (1 - f) * 0.9 + 0.1);
  ctx.lineTo(w * (1 - f) * 0.9, -h * (1 - f) * 0.9 + 0.1);
  ctx.lineTo(0, -s * 0.04);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-w * 0.9, h * 0.95);
  ctx.lineTo(w * 0.9, h * 0.95);
  ctx.lineTo(0, h * (1 - f * 0.9));
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}
export function wifi(ctx, x, y, s, strength = 3, color = "#fff", dim = "rgba(255,255,255,0.2)") {
  ctx.lineCap = "round";
  ctx.lineWidth = s * 0.12;
  for (let i = 1; i <= 3; i++) {
    ctx.beginPath();
    ctx.arc(x, y, s * 0.3 * i, -Math.PI * 0.75, -Math.PI * 0.25);
    ctx.strokeStyle = i <= strength ? color : dim;
    ctx.stroke();
  }
  circle(ctx, x, y, s * 0.09, strength > 0 ? color : dim);
}
export function fileIcon(ctx, x, y, s, color = "#e8eef7", label = "", labelColor = "#234") {
  const w = s * 0.72;
  const h = s;
  const f = s * 0.24;
  ctx.beginPath();
  ctx.moveTo(x - w / 2, y - h / 2);
  ctx.lineTo(x + w / 2 - f, y - h / 2);
  ctx.lineTo(x + w / 2, y - h / 2 + f);
  ctx.lineTo(x + w / 2, y + h / 2);
  ctx.lineTo(x - w / 2, y + h / 2);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.strokeStyle = "rgba(0,0,0,0.35)";
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x + w / 2 - f, y - h / 2);
  ctx.lineTo(x + w / 2 - f, y - h / 2 + f);
  ctx.lineTo(x + w / 2, y - h / 2 + f);
  ctx.fillStyle = "rgba(0,0,0,0.18)";
  ctx.fill();
  if (label) text(ctx, label, x, y + h * 0.15, { size: s * 0.22, color: labelColor, font: "mono" });
}
export function folderIcon(ctx, x, y, s, color = "#ffcc4d") {
  const w = s;
  const h = s * 0.75;
  ctx.fillStyle = color;
  fillRR(ctx, x - w / 2, y - h / 2 - s * 0.1, w * 0.45, s * 0.2, 3, color);
  fillRR(ctx, x - w / 2, y - h / 2, w, h, 5, color, "rgba(0,0,0,0.3)", 1.5);
  fillRR(ctx, x - w / 2, y - h / 2 + s * 0.12, w, h - s * 0.12, 5, "rgba(255,255,255,0.18)");
}
export function cursor(ctx, x, y, s = 20, fill = "#fff", stroke = "#000") {
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x, y + s);
  ctx.lineTo(x + s * 0.28, y + s * 0.75);
  ctx.lineTo(x + s * 0.48, y + s * 1.1);
  ctx.lineTo(x + s * 0.62, y + s * 1.03);
  ctx.lineTo(x + s * 0.42, y + s * 0.68);
  ctx.lineTo(x + s * 0.75, y + s * 0.68);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 1.5;
  ctx.stroke();
}
export function virus(ctx, x, y, r, t, color = "#ff3b6b") {
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(1.5, r * 0.18);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + t;
    line(ctx, x + Math.cos(a) * r * 0.6, y + Math.sin(a) * r * 0.6, x + Math.cos(a) * r * 1.3, y + Math.sin(a) * r * 1.3, color, r * 0.18);
    circle(ctx, x + Math.cos(a) * r * 1.35, y + Math.sin(a) * r * 1.35, r * 0.17, color);
  }
  circle(ctx, x, y, r, color);
  circle(ctx, x - r * 0.3, y - r * 0.15, r * 0.22, "#fff");
  circle(ctx, x + r * 0.3, y - r * 0.15, r * 0.22, "#fff");
  circle(ctx, x - r * 0.26, y - r * 0.1, r * 0.1, "#000");
  circle(ctx, x + r * 0.34, y - r * 0.1, r * 0.1, "#000");
  ctx.beginPath();
  ctx.arc(x, y + r * 0.35, r * 0.3, Math.PI * 1.1, Math.PI * 1.9);
  ctx.strokeStyle = "#000";
  ctx.lineWidth = Math.max(1, r * 0.1);
  ctx.stroke();
}
export function skull(ctx, x, y, r, color = "#fff") {
  circle(ctx, x, y - r * 0.15, r * 0.8, color);
  ctx.fillStyle = color;
  ctx.fillRect(x - r * 0.45, y + r * 0.3, r * 0.9, r * 0.45);
  circle(ctx, x - r * 0.3, y - r * 0.15, r * 0.22, "#000");
  circle(ctx, x + r * 0.3, y - r * 0.15, r * 0.22, "#000");
  ctx.fillStyle = "#000";
  ctx.fillRect(x - r * 0.05, y + r * 0.12, r * 0.1, r * 0.14);
}
export function face(ctx, x, y, r, mood = "happy", color = "#111") {
  circle(ctx, x - r * 0.35, y - r * 0.15, r * 0.12, color);
  circle(ctx, x + r * 0.35, y - r * 0.15, r * 0.12, color);
  ctx.beginPath();
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(1.5, r * 0.1);
  ctx.lineCap = "round";
  if (mood === "happy") ctx.arc(x, y + r * 0.05, r * 0.4, 0.15 * Math.PI, 0.85 * Math.PI);
  else if (mood === "sad") ctx.arc(x, y + r * 0.55, r * 0.35, 1.15 * Math.PI, 1.85 * Math.PI);
  else if (mood === "angry") {
    ctx.moveTo(x - r * 0.3, y + r * 0.35);
    ctx.lineTo(x + r * 0.3, y + r * 0.35);
    ctx.moveTo(x - r * 0.55, y - r * 0.45);
    ctx.lineTo(x - r * 0.15, y - r * 0.3);
    ctx.moveTo(x + r * 0.55, y - r * 0.45);
    ctx.lineTo(x + r * 0.15, y - r * 0.3);
  } else {
    circle(ctx, x, y + r * 0.35, r * 0.15, null, color, r * 0.08);
  }
  ctx.stroke();
}
export function progressBar(ctx, x, y, w, h, p, o = {}) {
  const r = o.r ?? h / 2;
  fillRR(ctx, x, y, w, h, r, o.track || "rgba(255,255,255,0.12)", o.border, o.lw || 2);
  const pw = Math.max(0, Math.min(1, p)) * (w - (o.pad || 0) * 2);
  if (pw > 0.5) {
    const pad = o.pad || 0;
    if (o.grad) {
      const g = ctx.createLinearGradient(x, 0, x + w, 0);
      o.grad.forEach((c, i) => g.addColorStop(i / (o.grad.length - 1), c));
      fillRR(ctx, x + pad, y + pad, pw, h - pad * 2, Math.max(0, r - pad), g);
    } else fillRR(ctx, x + pad, y + pad, pw, h - pad * 2, Math.max(0, r - pad), o.fill || "#4df0a0");
    if (o.stripes) {
      ctx.save();
      rr(ctx, x + pad, y + pad, pw, h - pad * 2, Math.max(0, r - pad));
      ctx.clip();
      ctx.fillStyle = "rgba(255,255,255,0.18)";
      const off = ((o.t || 0) * 40) % (h * 2);
      for (let sx = x - h * 2 + off; sx < x + pw + h; sx += h * 2) {
        ctx.beginPath();
        ctx.moveTo(sx, y + h);
        ctx.lineTo(sx + h, y);
        ctx.lineTo(sx + h * 2, y);
        ctx.lineTo(sx + h, y + h);
        ctx.fill();
      }
      ctx.restore();
    }
  }
}

// ------------------------------------------------------------------ backgrounds
export function vgrad(ctx, x, y, w, h, c1, c2) {
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, c1);
  g.addColorStop(1, c2);
  ctx.fillStyle = g;
  ctx.fillRect(x, y, w, h);
}
export function radial(ctx, x, y, r, c1, c2) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, c1);
  g.addColorStop(1, c2);
  return g;
}
export function scanlines(ctx, w, h, a = 0.12, gap = 3) {
  ctx.fillStyle = `rgba(0,0,0,${a})`;
  for (let y = 0; y < h; y += gap) ctx.fillRect(0, y, w, 1);
}
export function grid(ctx, w, h, size, color, ox = 0, oy = 0) {
  ctx.strokeStyle = color;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = ((ox % size) + size) % size; x < w; x += size) {
    ctx.moveTo(x + 0.5, 0);
    ctx.lineTo(x + 0.5, h);
  }
  for (let y = ((oy % size) + size) % size; y < h; y += size) {
    ctx.moveTo(0, y + 0.5);
    ctx.lineTo(w, y + 0.5);
  }
  ctx.stroke();
}
export function vignette(ctx, w, h, a = 0.5) {
  const g = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.3, w / 2, h / 2, Math.max(w, h) * 0.75);
  g.addColorStop(0, "rgba(0,0,0,0)");
  g.addColorStop(1, `rgba(0,0,0,${a})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
}
// Halftone dots for the comic-book games.
export function halftone(ctx, w, h, color, size = 10, t = 0) {
  ctx.fillStyle = color;
  for (let y = 0; y < h + size; y += size) {
    for (let x = (y / size) % 2 ? size / 2 : 0; x < w + size; x += size) {
      const r = (size * 0.32) * (0.6 + 0.4 * Math.sin(x * 0.02 + y * 0.015 + t));
      ctx.beginPath();
      ctx.arc(x, y, r, 0, TAU);
      ctx.fill();
    }
  }
}
// A comic "POW" burst.
export function burstShape(ctx, x, y, r, n = 12, fill = "#ffe14d", stroke = "#000") {
  star(ctx, x, y, r, n, 0.68);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 3;
  ctx.stroke();
}
// A 90s operating-system style window frame. Returns the client area.
export function osWindow(ctx, x, y, w, h, title, o = {}) {
  const bar = o.bar ?? 24;
  ctx.fillStyle = o.body || "#c3c7cb";
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = "#fff";
  ctx.fillRect(x, y, w, 2);
  ctx.fillRect(x, y, 2, h);
  ctx.fillStyle = "#555";
  ctx.fillRect(x, y + h - 2, w, 2);
  ctx.fillRect(x + w - 2, y, 2, h);
  const g = ctx.createLinearGradient(x, 0, x + w, 0);
  g.addColorStop(0, o.title1 || "#0a1f8f");
  g.addColorStop(1, o.title2 || "#3a6ee8");
  ctx.fillStyle = g;
  ctx.fillRect(x + 4, y + 4, w - 8, bar - 4);
  text(ctx, title, x + 10, y + 4 + (bar - 4) / 2, { size: Math.min(14, bar * 0.55), align: "left", font: "sora", color: "#fff" });
  if (o.close !== false) {
    const bx = x + w - bar - 2;
    bevel(ctx, bx, y + 6, bar - 8, bar - 8);
    text(ctx, "×", bx + (bar - 8) / 2, y + 6 + (bar - 8) / 2, { size: bar * 0.6, color: "#000", font: "sora" });
  }
  return { x: x + 6, y: y + bar + 4, w: w - 12, h: h - bar - 10, close: { x: x + w - bar - 2, y: y + 6, w: bar - 8, h: bar - 8 } };
}
export function bevel(ctx, x, y, w, h, pressed = false, face = "#c3c7cb") {
  ctx.fillStyle = face;
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = pressed ? "#555" : "#fff";
  ctx.fillRect(x, y, w, 2);
  ctx.fillRect(x, y, 2, h);
  ctx.fillStyle = pressed ? "#fff" : "#555";
  ctx.fillRect(x, y + h - 2, w, 2);
  ctx.fillRect(x + w - 2, y, 2, h);
}
export function inRect(p, r) {
  return p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
}
