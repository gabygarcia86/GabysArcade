/* The five bosses. Same scale as Byte (32 voxels = one cell), so they really are this big. */
import { Part, R, INK, sin, cos, PI, round, abs, max, min, hypot, hash, mix, rng } from "./vox.mjs";
const TAU = PI * 2, wave = (t) => sin(t * TAU), W = "#ffffff";
export const BOSSES = [];
function boss(name, size, h, build, anims, dirs = 8) {
  const parts = [], part = (n, q) => { const p = new Part(n, q); parts.push(p); return p; };
  build(part, size / 2 - 0.5);
  BOSSES.push({ name, w: size, d: size, h, anchor: [size / 2, size / 2], parts, dirs, anims: Object.fromEntries(Object.entries(anims).map(([k, [n, fps, loop, pose, d]]) => [k, { n, fps, loop, pose, dirs: d ?? dirs }])) });
}
const DIGIT = { 0: [".x.", "x.x", "x.x", "x.x", ".x."], 1: [".x.", "xx.", ".x.", ".x.", "xxx"] };

// ---------- 1: The Trojan Horse. Planks, brass wheels, a circuit heart and a hatch full of viruses
boss("trojan_horse", 88, 84, (part, C) => {
  const b = part("body", { pivot: [C, C, 24] }), g = part("glow", { on: "body", glow: 0.8 });
  b.box(28, 16, 20, 32, 48, 28, R.brown, { cut: 3, grain: 0.1 });
  for (let i = 0; i < 6; i++) b.fill(27, 19 + i * 8, 22, 34, 1, 26, (x, y, z) => (x < 29 || x > 58 || z > 46 ? R.brown[0] : null));
  for (const z of [24, 40]) b.fill(27, 18, z, 34, 45, 3, (x, y, q) => (x < 28 || x > 59 ? R.gold[(q - z) === 1 ? 3 : 2] : null));
  b.sym(C).box(60, 30, 28, 2, 18, 12, R.dark, { cut: 1 }).sym(null); g.sym(C); // round-shot ports with glowing traces
  for (let i = 0; i < 3; i++) g.fill(62, 32 + i * 5, 31, 1, 3, 6, "#ff4a2a"); g.line(61, 20, 34, 61, 30, 34, "#ff9a3a").line(61, 48, 34, 61, 60, 38, "#ff9a3a");
  const hatch = part("hatch", { pivot: [C, 30, 48] }); hatch.box(34, 24, 47, 20, 20, 3, R.brown, { cut: 1, m: 3 }).fill(42, 41, 50, 4, 2, 2, R.gold[3]);
  part("inside", { on: "body", glow: 0.6 }).fill(35, 25, 46, 18, 18, 2, (x, y) => ((x + y) % 4 ? "#7a1030" : "#ff3a5a"));
  const n = part("head", { pivot: [C, 58, 44] });
  n.box(35, 50, 40, 18, 16, 24, R.brown, { cut: 2, grain: 0.08 }).box(33, 54, 58, 22, 18, 17, R.brown, { cut: 2, m: 3 }).box(35, 68, 57, 18, 14, 12, R.brown, { cut: 2, m: 3 }).fill(36, 74, 58, 16, 9, 2, INK);
  n.sym(C).box(48, 56, 74, 4, 4, 7, R.brown, { cut: 1, m: 3 }).ball(C + 4, 82, 66, 1.6, 1.4, 1.6, R.dark).box(54, 60, 60, 2, 8, 9, R.gold, { cut: 1 }).sym(null);
  for (let i = 0; i < 9; i++) n.box(41, 48 - (i > 5 ? 0 : 1), 40 + i * 4, 6, 6, 4, R.red, { cut: 1, m: 1 + (i % 2) }); n.fill(33, 66, 59, 22, 2, 15, R.gold[2]);
  const e = part("eyes", { on: "head", glow: 1 }); e.sym(C).fill(55, 64, 66, 1, 5, 4, "#ff2a1a").fill(50, 72, 67, 4, 1, 3, "#ff2a1a").fill(51, 73, 68, 2, 1, 1, "#ffe0a0");
  part("jaw", { pivot: [C, 68, 57] }).box(36, 66, 52, 16, 14, 5, R.brown, { cut: 2, m: 2 }).fill(38, 78, 57, 12, 2, 1, W);
  part("tail", { pivot: [C, 16, 42] }).line(C, 15, 42, C, 8, 38, R.red[2], 2).line(C, 8, 38, C, 6, 24, R.red[1], 2);
  for (const [k, y] of [["wheel_f", 54], ["wheel_b", 25]]) { const p = part(k, { pivot: [C, y, 11] }); p.sym(C).cyl("x", 60, y, 11, 10, 5, R.gold, { hole: 0, f: (q, a, b2, d) => (d < 2.5 ? R.steel[3] : d < 7.5 ? (abs(a) < 1.5 || abs(b2) < 1.5 ? R.brown[2] : d > 6.6 ? R.gold[1] : q > 1 && q < 4 ? INK : null) : null) }).fill(48, y - 1, 10, 13, 3, 3, R.steel[1]); }
}, {
  idle: [4, 5, 1, (i, t) => ({ head: { rx: wave(t) * 4, z: round(wave(t)) }, jaw: { rx: wave(t) * 4, z: round(wave(t)) }, tail: { ry: wave(t) * 12 } })],
  roll: [6, 14, 1, (i, t) => ({ wheel_f: { rx: -i * 15 }, wheel_b: { rx: -i * 15 }, body: { z: i % 2, rx: wave(t) * 2 }, hatch: { z: i % 2 }, head: { z: i % 2, rx: 14 + wave(t) * 4 }, jaw: { z: i % 2, rx: 14 }, tail: { rx: 50, ry: wave(t) * 14 } })],
  rear: [3, 6, 0, (i) => { const r = [-8, -16, -20][i]; return { body: { rx: r, z: 2 + i * 2 }, hatch: { rx: r, z: 2 + i * 3 }, head: { rx: r * 1.4, z: 4 + i * 4, y: -i }, jaw: { rx: r * 1.4 - 10, z: 4 + i * 4, y: -i }, wheel_f: { z: 4 + i * 3 }, tail: { rx: r } }; }],
  spit: [3, 10, 0, (i) => ({ head: { rx: [-14, 8, 2][i], y: [-3, 4, 1][i] }, jaw: { rx: [-14, 40, 20][i], y: [-3, 3, 1][i], z: [0, -3, -1][i] } })],
  hatch: [4, 9, 0, (i) => ({ hatch: { rx: [20, 70, 105, 105][i], z: [1, 3, 4, 4][i], y: [-1, -3, -4, -4][i] }, body: { z: [-1, 0, 1, 0][i] }, head: { rx: -6 } })],
  stun: [4, 6, 1, (i, t) => ({ body: { z: -3 }, hatch: { z: -3 }, head: { rx: 26 + wave(t) * 5, z: -8 }, jaw: { rx: 40 + wave(t) * 5, z: -9 }, wheel_f: { ry: 6 }, wheel_b: { ry: -6 }, tail: { rx: -30 } })],
}, 8);

// ---------- 2: The Email Scam. "You have won!" An envelope with a mouth, a crown of @ and sticky hands
boss("email_scam", 92, 84, (part, C) => {
  const b = part("body", { pivot: [C, C, 34] });
  b.box(16, 36, 12, 60, 18, 46, R.paper, { cut: 3, m: 2 });
  for (let i = 0; i < 29; i++) b.fill(17 + i, 54, 55 - round(i * 0.55), 1, 1, 2, R.paper[0]).fill(74 - i, 54, 55 - round(i * 0.55), 1, 1, 2, R.paper[0]);
  for (let i = 0; i < 60; i += 6) b.fill(16 + i, 54, 12, 3, 1, 3, R.red[2]).fill(19 + i, 54, 12, 3, 1, 3, R.blue[2]);
  b.fill(24, 54, 17, 44, 1, 17, INK).fill(26, 54, 18, 40, 1, 5, R.red[1]); for (let i = 0; i < 7; i++) b.fill(26 + i * 6, 55, 29 + (i % 2), 4, 1, 5 - (i % 2), W).fill(28 + i * 6, 55, 17, 3, 1, 4, W);
  const g = part("eyes", { on: "body", glow: 0.7 }); g.sym(C); for (let i = 0; i < 12; i++) for (let k = 0; k < 10; k++) if (k < 10 - (11 - i) * 0.0 && !(k > 5 + i * 0.4)) g.set(C + 4 + i, 55, 37 + k, W); g.sym(null);
  const pu = part("pupils", { on: "body", glow: 0.6 }); for (const x of [36, 51]) pu.fill(x, 56, 38, 5, 1, 5, "#c01030").fill(x + 1, 56, 39, 2, 1, 3, INK);
  const a = part("at", { pivot: [C, C, 62], glow: 0.7 }); // a crown made of an @
  for (let q = 0; q < 40; q++) { const u = 0.5 + q / 40 * 5.6; for (let y = 42; y < 47; y++) a.fill(round(C + cos(u) * 10), y, round(70 + sin(u) * 10), 2, 1, 2, "#ffd23a"); } for (let q = 0; q < 20; q++) { const u = q / 20 * TAU; a.fill(round(C + cos(u) * 4), 43, round(70 + sin(u) * 4), 2, 3, 2, "#fff0a0"); } a.fill(round(C + 5), 43, 64, 2, 3, 8, "#fff0a0");
  for (const [n, q] of [["hand_l", -1], ["hand_r", 1]]) { const p = part(n, { pivot: [C + q * 34, C + 4, 30] }), x = C + q * 38; p.box(round(x - 5), 44, 22, 11, 10, 12, R.white, { cut: 3, m: 2 }); for (let i = 0; i < 3; i++) p.box(round(x - 5 + i * 4), 52, 24, 3, 8, 6, R.white, { cut: 1, m: 3 }); p.box(round(x - 6), 42, 32, 13, 11, 4, R.red, { cut: 1 }).box(round(x + q * -7 - 1), 48, 28, 4, 7, 5, R.white, { cut: 1 }); }
  const s = part("stamp", { on: "body" }); s.box(62, 53, 44, 10, 3, 12, R.green, { cut: 1, m: 2 }).stamp(["..x..", ".xxx.", "x.x..", ".xxx.", "..x.x", ".xxx.", "..x.."], { x: "#fbf4dc" }, 65, 56, 46);
}, {
  idle: [6, 7, 1, (i, t) => ({ body: { z: round(wave(t) * 2), ry: wave(t) * 2 }, at: { z: round(wave(t + 0.1) * 3), rz: i * 12 - 30 }, hand_l: { z: round(wave(t + 0.3) * 3) }, hand_r: { z: round(wave(t + 0.6) * 3) } })],
  cast: [4, 9, 0, (i) => ({ body: { rx: [-6, -10, 8, 3][i], z: [1, 3, 0, 0][i] }, at: { z: [2, 5, 1, 0][i], rz: i * 40 }, hand_l: { z: [8, 20, 24, 14][i], rx: [-20, -70, -90, -40][i] }, hand_r: { z: [8, 20, 24, 14][i], rx: [-20, -70, -90, -40][i] } })],
  throw: [3, 10, 0, (i) => ({ body: { rz: [-14, 12, 4][i] }, at: { rz: i * 20 }, hand_r: { y: [-12, 16, 6][i], z: [12, 2, 0][i], rx: [-60, 30, 0][i] }, hand_l: { z: 2 } })],
  slam: [4, 9, 0, (i) => ({ body: { z: [6, 12, -8, -6][i], sz: [1, 1.05, 0.88, 0.94][i] }, at: { z: [8, 16, -10, -6][i] }, hand_l: { z: [16, 26, -20, -18][i], y: [0, 0, 8, 6][i] }, hand_r: { z: [16, 26, -20, -18][i], y: [0, 0, 8, 6][i] } })],
  stun: [4, 6, 1, (i, t) => ({ body: { z: -8, rx: 12, ry: wave(t) * 7 }, at: { z: -10, ry: 26 + wave(t) * 6, x: 8 }, hand_l: { z: -18, ry: 20 }, hand_r: { z: -18, ry: -20 }, pupils: { x: [0, 1, 0, -1][i], z: [1, 0, -1, 0][i] } })],
}, 8);

// ---------- 3: The Binary Beast. Black cubes, green digits, too many teeth
boss("binary_beast", 96, 76, (part, C) => {
  const D = R.dark, G = ["#0a5a2a", "#14a83a", "#3cff6a"];
  const code = (p, x0, y, z0, w, h, side, seed) => { const r = rng(seed); for (let z = z0; z + 5 <= z0 + h; z += 6) for (let x = 0; x + 3 <= w; x += 4) if (r() < 0.8) p.stamp(DIGIT[r() < 0.5 ? 0 : 1], { x: G[r() < 0.4 ? 2 : r() < 0.6 ? 1 : 0] }, side === "front" ? x0 + x : x0, side === "right" ? y - x : y + (side === "left" ? x : 0), z, side); };
  const b = part("body", { pivot: [C, C, 32] }), bg = part("body_code", { on: "body", glow: 0.8 });
  b.box(33, 30, 24, 30, 26, 24, D, { cut: 2, m: 2 }).box(37, 12, 22, 22, 20, 19, D, { cut: 2, m: 1 }).box(29, 42, 28, 38, 18, 24, D, { cut: 3, m: 2 });
  for (let i = 0; i < 5; i++) { const y = 16 + i * 9; b.box(45, y, 40 + min(i, 3) * 3, 6, 5, 9, R.green, { cut: 1, m: 1 }); }
  code(bg, 67, 58, 32, 15, 18, "right", 3); code(bg, 28, 44, 32, 15, 18, "left", 5); code(bg, 63, 52, 26, 11, 12, "right", 8); code(bg, 32, 33, 26, 11, 12, "left", 9);
  const h = part("head", { pivot: [C, 60, 44] }), hg = part("head_code", { on: "head", glow: 0.9 });
  h.box(31, 58, 38, 34, 20, 24, D, { cut: 3, m: 2 }).box(35, 74, 38, 26, 14, 13, D, { cut: 2, m: 3 }).fill(37, 80, 37, 22, 9, 2, null).sym(C).box(60, 60, 60, 5, 6, 13, R.green, { cut: 1, m: 2 }).box(66, 62, 50, 5, 6, 6, R.green, { cut: 1, m: 1 });
  for (let i = 0; i < 4; i++) h.fill(C + 2 + i * 3, 88 - (i > 2 ? 1 : 0), 35, 2, 1, 4, W); h.sym(null);
  hg.sym(C).fill(C + 5, 78, 52, 8, 1, 6, (x, y, z, i, j, k) => (k > 2 + i * 0.6 ? null : i < 3 && k < 3 ? W : "#3cff6a")).set(C + 4, 88, 47, "#3cff6a").fill(C + 3, 88, 46, 2, 1, 2, "#14a83a"); hg.sym(null); code(hg, 65, 76, 44, 15, 12, "right", 12); code(hg, 30, 60, 44, 15, 12, "left", 14);
  const j = part("jaw", { pivot: [C, 66, 38] }); j.box(36, 68, 29, 24, 18, 7, D, { cut: 2, m: 2 }).fill(38, 70, 35, 20, 14, 1, R.green[1]).sym(C); for (let i = 0; i < 4; i++) j.fill(C + 1 + i * 3, 85, 35, 2, 1, 3, W);
  for (const [n, q, y] of [["leg_fl", -1, 50], ["leg_fr", 1, 50], ["leg_bl", -1, 20], ["leg_br", 1, 20]]) { const x = round(C + q * 16 - 5), p = part(n, { pivot: [C + q * 14, y, 30] }); p.box(x, y - 6, 10, 11, 13, 22, D, { cut: 2, m: 2 }).box(x - 1, y - 6, 0, 13, 18, 11, D, { cut: 2, m: 3 }); for (let i = 0; i < 3; i++) p.fill(x + 1 + i * 4, y + 12, 0, 2, 3, 4, R.green[3]); code(p, x + 2, y + 12, 4, 9, 6, "front", x + y); }
  const t = part("tail", { pivot: [C, 13, 34] }); for (let i = 0; i < 5; i++) t.box(round(C - 3 + i * 0.4), 8 - i * 2 > 0 ? 8 - i * 2 : 0, 32 + i * 5, 7 - i, 7, 6, i === 4 ? R.green : D, { cut: 1, m: i === 4 ? 3 : 2 });
}, {
  idle: [4, 6, 1, (i, t) => ({ body: { z: round(wave(t)) }, head: { z: round(wave(t + 0.1) * 2), rx: wave(t) * 3 }, jaw: { z: round(wave(t + 0.1) * 2), rx: 6 + wave(t) * 6 }, tail: { rz: wave(t) * 14 } })],
  run: [6, 13, 1, (i, t) => ({ body: { z: round(wave(t) * 3), rx: wave(t + 0.2) * 5 }, head: { z: round(wave(t) * 3), rx: 6 }, jaw: { z: round(wave(t) * 3), rx: 14 }, tail: { rz: wave(t) * 20, z: 2 }, leg_fl: { rx: wave(t) * 40, z: max(0, -wave(t + 0.25)) * 5 }, leg_fr: { rx: wave(t + 0.12) * 40, z: max(0, -wave(t + 0.37)) * 5 }, leg_bl: { rx: wave(t + 0.5) * 40, z: max(0, -wave(t + 0.75)) * 5 }, leg_br: { rx: wave(t + 0.62) * 40, z: max(0, -wave(t + 0.87)) * 5 } })],
  roar: [4, 9, 0, (i) => ({ head: { rx: [-10, -24, -18, -8][i], z: [2, 6, 5, 2][i], y: [-3, -2, 0, 0][i] }, jaw: { rx: [0, 34, 40, 20][i], z: [2, -1, -2, 0][i], y: [-3, -2, 0, 0][i] }, body: { rx: [-3, -6, -4, 0][i] }, tail: { rx: 20 } })],
  beam: [3, 12, 1, (i) => ({ head: { rx: 4, y: [0, -1, 0][i] }, jaw: { rx: 30, z: -2, y: [0, -1, 0][i] }, body: { y: -(i % 2) } })],
  leap: [2, 8, 1, (i) => ({ body: { rx: i ? 10 : -14, z: 4 }, head: { rx: i ? 14 : -10, z: 6 }, jaw: { rx: 26, z: 4 }, leg_fl: { rx: -50, z: 8 }, leg_fr: { rx: -50, z: 8 }, leg_bl: { rx: 50, z: 5 }, leg_br: { rx: 50, z: 5 }, tail: { rx: -30, z: 4 } })],
  stun: [4, 6, 1, (i, t) => ({ body: { z: -10 }, head: { z: -24, rx: 14, ry: wave(t) * 7 }, jaw: { z: -25, rx: 30, ry: wave(t) * 7 }, tail: { z: -12, rx: -40 }, leg_fl: { rx: -70, z: -6 }, leg_fr: { rx: -70, z: -6 }, leg_bl: { rx: 70, z: -6 }, leg_br: { rx: 70, z: -6 } })],
}, 8);

// ---------- 4: H.I.V. A hooded hacker riding a virus made of cables
boss("hiv", 92, 92, (part, C) => {
  const v = part("virus", { pivot: [C, C, 24] });
  v.ball(C, C, 24, 20, 20, 17, R.red, { m: 1, f: (x, y, z, a, b, c) => { const u = hash(x >> 2, y >> 2, z >> 2); return u < 0.1 ? R.red[0] : u > 0.93 ? R.dark[2] : null; } });
  for (let q = 0; q < 22; q++) { const c = 0.7 - (q / 22) * 1.5, u = q * 2.4, k = Math.sqrt(1 - c * c); if (sin(u) * k > 0.6) continue; const p = (r) => [C + cos(u) * k * r, C + sin(u) * k * r, max(1, 24 + c * r * 0.86)]; v.line(...p(18), ...p(26), R.red, 1).ball(...p(27), 2.6, 2.6, 2.6, R.dark, { m: 3 }); }
  const e = part("maw", { on: "virus", glow: 0.9 }); for (let a = -8; a <= 8; a++) for (let k = 0; k < 9; k++) { if (abs(a) + k > 15) continue; const y = C + Math.sqrt(max(0, 1 - (a / 20) ** 2 - ((18 + k - 24) / 17) ** 2)) * 20; e.fill(C + a, y - 1, 18 + k, 1, 3, 1, k > 6 - (abs(a) % 3) || k < 2 - (abs(a) % 3) ? W : "#ff6a1a"); }
  const b = part("hacker", { pivot: [C, C, 42] });
  b.box(33, 34, 38, 26, 20, 26, R.dark, { cut: 3, m: 1 }).box(34, 33, 60, 24, 23, 24, R.dark, { cut: 4, m: 2 }).fill(37, 52, 61, 18, 4, 18, (x, y, z, i, j, k) => (i + k < 3 || 17 - i + 17 - k < 3 || i + 17 - k < 3 || 17 - i + k < 3 ? null : "erase")).fill(38, 50, 62, 16, 2, 16, INK);
  b.fill(44, 54, 40, 4, 1, 18, R.steel[1]).fill(38, 54, 46, 5, 1, 9, R.dark[1]).fill(49, 54, 46, 5, 1, 9, R.dark[1]);
  const g = part("face", { on: "hacker", glow: 1 }); g.fill(39, 52, 69, 5, 1, 4, "#ff2a2a").fill(48, 52, 69, 5, 1, 4, "#ff2a2a").fill(41, 53, 70, 2, 1, 2, "#ffd0a0").fill(49, 53, 70, 2, 1, 2, "#ffd0a0"); for (let i = 0; i < 6; i++) g.fill(40 + i * 2, 52, 64 + (i % 2), 2, 1, 1, "#ff2a2a"); g.stamp(DIGIT[1], { x: "#ff2a2a" }, 39, 55, 48).stamp(DIGIT[0], { x: "#ff2a2a" }, 50, 55, 48);
  for (const [n, q] of [["arm_l", -1], ["arm_r", 1]]) { const p = part(n, { pivot: [C + q * 13, C, 58] }), x = C + q * 16; p.line(x - q * 2, C, 57, C + q * 21, C + 6, 47, R.dark, 3).line(C + q * 21, C + 6, 47, C + q * 13, C + 17, 46, R.dark, 3).ball(C + q * 12, C + 19, 46, 3.4, 3.4, 3, R.red, { m: 2 }); }
  const k = part("deck", { pivot: [C, C + 20, 44] }); k.box(35, C + 15.5, 41, 22, 10, 2, R.steel, { cut: 1, m: 2 }); const kg = part("deck_glow", { on: "deck", glow: 0.9 }); for (let i = 0; i < 9; i++) for (let j = 0; j < 3; j++) kg.set(37 + i * 2, C + 17.5 + j * 2, 43, (i * 3 + j) % 4 ? "#ff5a3a" : W);
  for (const n of [0, 1, 2, 3]) { const u = PI / 4 + n * PI / 2, p = part(`cable_${n}`, { pivot: [C + cos(u) * 14, C + sin(u) * 14, 16] }); let o = [C + cos(u) * 16, C + sin(u) * 16, 14]; for (let i = 1; i <= 6; i++) { const r = 16 + i * 4, m = [C + cos(u + i * 0.09) * r, C + sin(u + i * 0.09) * r, [18, 20, 17, 11, 5, 2][i - 1]]; p.line(...o, ...m, i % 2 ? R.dark : R.steel, 1); o = m; } p.box(round(o[0]) - 2, round(o[1]) - 2, 0, 5, 5, 4, R.gold, { cut: 1 }); }
}, {
  idle: [6, 7, 1, (i, t) => ({ virus: { z: round(wave(t) * 2) }, hacker: { z: round(wave(t + 0.1) * 2), rx: 3 }, arm_l: { z: round(wave(t * 3)), y: i % 2 }, arm_r: { z: round(wave(t * 3 + 0.5)), y: (i + 1) % 2 }, deck: { z: round(wave(t + 0.1) * 2) }, cable_0: { rz: wave(t) * 8 }, cable_1: { rz: wave(t + 0.25) * 8 }, cable_2: { rz: wave(t + 0.5) * 8 }, cable_3: { rz: wave(t + 0.75) * 8 } })],
  cast: [4, 9, 0, (i) => ({ hacker: { rx: [-6, -14, 10, 4][i], z: [1, 3, 1, 0][i] }, arm_l: { rx: [-60, -130, -80, -30][i], z: [2, 5, 2, 0][i] }, arm_r: { rx: [-60, -130, -80, -30][i], z: [2, 5, 2, 0][i] }, virus: { sz: [1, 0.94, 1.08, 1][i] } })],
  beam: [3, 12, 1, (i) => ({ virus: { rx: -8, y: -(i % 2), sx: 1.04 }, hacker: { rx: -8, z: 1 }, arm_l: { ry: 40, z: 3 }, arm_r: { ry: -40, z: 3 }, deck: { z: 2 }, cable_0: { rz: i * 5 }, cable_1: { rz: -i * 5 } })],
  spin: [4, 13, 1, (i) => ({ virus: { rz: i * 22 }, hacker: { rx: 10 }, cable_0: { rz: i * 22 }, cable_1: { rz: i * 22 }, cable_2: { rz: i * 22 }, cable_3: { rz: i * 22 }, arm_l: { ry: 90, z: 3 }, arm_r: { ry: -90, z: 3 } })],
  stun: [4, 6, 1, (i, t) => ({ virus: { z: -6, sz: 0.86, ry: wave(t) * 5 }, hacker: { z: -10, rx: 24, ry: wave(t) * 10 }, arm_l: { z: -10, rx: 30 }, arm_r: { z: -10, rx: 30 }, deck: { z: -12, rx: 30, ry: 12 }, cable_0: { z: -1 } })],
}, 8);

// ---------- 5: The Digital Corruption. A mask of broken windows with two claws; later a hungry black sun
boss("corruption_mask", 96, 92, (part, C) => {
  const P = R.purple, b = part("skull", { pivot: [C, C, 40] }), r = rng(77);
  b.box(18, 34, 34, 60, 28, 44, R.dark, { cut: 4, m: 1 }).box(26, 38, 18, 44, 24, 18, R.dark, { cut: 3, m: 2 });
  for (let i = 0; i < 34; i++) { const w = 3 + floor(r() * 9), h = 3 + floor(r() * 7), x = 18 + floor(r() * (58 - w)), z = 36 + floor(r() * (40 - h)), y = 61 + (i % 3); b.fill(x, y, z, w, 1, h, i % 4 === 0 ? R.blue[1] : i % 4 === 1 ? P[1] : i % 4 === 2 ? R.steel[1] : R.dark[2]).fill(x, y, z + h - 1, w, 1, 1, i % 3 ? P[2] : R.cyan[1]); }
  b.sym(C); for (let i = 0; i < 4; i++) b.box(C + 8 + i * 6, 44 - i * 2, 76 + (i % 2) * 2, 4, 6, 12 - i * 2, P, { cut: 1, m: 1 + (i % 2) }); b.fill(C + 6, 60, 50, 18, 6, 14, INK).fill(C + 0.5, 60, 38, 4, 5, 7, INK).sym(null);
  const g = part("eyes", { on: "skull", glow: 1 }); g.sym(C).fill(C + 8, 66, 52, 14, 1, 9, (x, y, z, i, j, k) => (k > 3 + i * 0.5 ? null : "#ff2ad0")).fill(C + 10, 67, 53, 5, 1, 3, W);
  const cr = part("cracks", { on: "skull", glow: 0.8 }); let q = [30, 72]; for (let i = 0; i < 16; i++) { const n = [q[0] + (r() - 0.3) * 6, q[1] - r() * 5]; if (n[0] < 20 || n[0] > 76 || n[1] < 36) break; cr.line(q[0], 65, q[1], n[0], 65, n[1], "#ff6af0"); q = n; }
  const j = part("jaw", { pivot: [C, C, 32] }); j.box(28, 40, 10, 40, 24, 12, R.dark, { cut: 3, m: 2 }); for (let i = 0; i < 8; i++) j.fill(30 + i * 5, 63, 20, 3, 2, 5, R.white[3]); for (let i = 0; i < 9; i++) b.fill(27 + i * 5, 62, 26, 3, 2, 8, R.white[2]);
  for (const [n, s] of [["claw_l", -1], ["claw_r", 1]]) { const p = part(n, { pivot: [C + s * 38, C, 34] }), x = round(C + s * 40); p.box(x - 6, 44, 26, 12, 14, 14, R.dark, { cut: 3, m: 2 }); for (let i = 0; i < 3; i++) p.line(x - 4 + i * 4, 56, 32, x - 4 + i * 4 - s * 2, 66, 24, P, 1).set(x - 4 + i * 4 - s * 2, 67, 23, "#ff6af0"); p.fill(x - 6, 44, 38, 12, 14, 2, P[2]); }
}, {
  idle: [6, 7, 1, (i, t) => ({ skull: { z: round(wave(t) * 2), x: i === 4 ? 2 : 0 }, jaw: { z: round(wave(t) * 2), x: i === 4 ? -2 : 0, rx: 3 + wave(t) * 3 }, claw_l: { z: round(wave(t + 0.3) * 4) }, claw_r: { z: round(wave(t + 0.6) * 4) } })],
  roar: [4, 9, 0, (i) => ({ skull: { rx: [-6, -14, -10, -3][i], z: [2, 5, 4, 1][i] }, jaw: { rx: [4, 26, 30, 12][i], z: [0, -6, -7, -2][i] }, claw_l: { z: [6, 16, 18, 8][i], ry: 30 }, claw_r: { z: [6, 16, 18, 8][i], ry: -30 } })],
  slam: [4, 9, 0, (i) => ({ skull: { rx: [-8, -12, 12, 6][i], z: [3, 5, -3, -2][i] }, jaw: { rx: 8, z: [3, 5, -4, -2][i] }, claw_l: { z: [18, 30, -24, -22][i], y: [0, -2, 14, 12][i], rx: [-40, -70, 20, 10][i] }, claw_r: { z: [18, 30, -24, -22][i], y: [0, -2, 14, 12][i], rx: [-40, -70, 20, 10][i] } })],
  beam: [3, 12, 1, (i) => ({ skull: { y: -(i % 2), rx: 3, z: 2 }, jaw: { rx: 24, z: -5, y: -(i % 2) }, claw_l: { rz: 40, y: 6 }, claw_r: { rz: -40, y: 6 } })],
  stun: [4, 6, 1, (i, t) => ({ skull: { z: -10, ry: 8 + wave(t) * 5, rx: 10 }, jaw: { z: -11, rx: 30 }, claw_l: { z: -24, rx: 30 }, claw_r: { z: -24, rx: 30 } })],
}, 8);

boss("corruption_core", 96, 96, (part, C) => { // the last phase: its heart, a black hole with teeth
  const b = part("hole", { pivot: [C, C, 46] });
  b.ball(C, C, 46, 19, 19, 19, ["#020208", "#05050f", "#0a0a1c", "#14102e", "#2a1650"], { m: 1 });
  const e = part("eye", { pivot: [C, C, 46], glow: 1 }); for (let a = -12; a <= 12; a++) for (let k = -8; k <= 8; k++) { const q = (a / 12) ** 2 + (k / (8 - abs(a) * 0.4)) ** 2; if (q > 1) continue; const y = C + Math.sqrt(max(0, 361 - a * a - k * k)); e.fill(C + a, y - 1, 46 + k, 1, 3, 1, hypot(a, k) < 2.4 ? "#1a0020" : hypot(a, k) < 5 ? "#ff2ad0" : W); }
  for (const [n, rr, c, z] of [["ring_a", 27, ["#7e3cd0", "#ff6af0", "#ffffff"], 46], ["ring_b", 35, ["#1f86ff", "#6cf0ff", "#e2ffff"], 46], ["ring_c", 43, ["#7e3cd0", "#b478f4", "#ff6af0"], 46]]) { const p = part(n, { pivot: [C, C, z], glow: 0.8 }); for (let i = 0; i < 220; i++) { const u = i / 220 * TAU, k = hash(i >> 2, rr, 3); if (k < 0.24) continue; for (let w = 0; w < 4; w++) p.set(C + cos(u) * (rr - w), C + sin(u) * (rr - w), z + (k > 0.8 ? 1 : 0), c[w === 1 ? 2 : k > 0.6 ? 1 : 0]); } }
  const s = part("shards", { pivot: [C, C, 46] }), r = rng(9); for (let i = 0; i < 16; i++) { const u = i / 16 * TAU, z = 46 + (r() - 0.5) * 52, rr = 25 + r() * 14, w = 3 + floor(r() * 4); s.box(round(C + cos(u) * rr) - 2, round(C + sin(u) * rr) - 2, round(max(2, z)), w, w, w + 1, [R.dark, R.blue, R.purple, R.steel][i % 4], { cut: 1 }); }
}, {
  idle: [8, 10, 1, (i, t) => ({ hole: { sx: 1 + wave(t) * 0.05, sy: 1 + wave(t) * 0.05, sz: 1 + wave(t) * 0.05 }, ring_a: { rz: i * 45, rx: 14 }, ring_b: { rz: -i * 22.5, rx: -18, ry: 14 }, ring_c: { rz: i * 22.5, ry: -10 }, shards: { rz: i * 11.25, z: round(wave(t) * 2) } })],
  cast: [4, 11, 1, (i) => ({ hole: { sx: 0.86, sy: 0.86, sz: 0.86 }, eye: { sx: 1.25, sz: 1.25 }, ring_a: { rz: i * 60, rx: 50 }, ring_b: { rz: -i * 60, rx: -50 }, ring_c: { rz: i * 45, ry: 30 }, shards: { rz: i * 22, sx: 1.12, sy: 1.12 } })],
  stun: [4, 6, 1, (i, t) => ({ hole: { z: -14, sz: 0.8 }, eye: { z: -14, sz: 0.4 }, ring_a: { z: -30, rz: i * 5 }, ring_b: { z: -34, rz: -i * 5 }, ring_c: { z: -38 }, shards: { z: -20, rz: i * 4 } })],
}, 4);
function floor(v) { return Math.floor(v); }
