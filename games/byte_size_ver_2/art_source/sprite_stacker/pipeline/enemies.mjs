/* Every enemy. The front is the largest y; x is mirrored around C. All stand on z = 0 (flyers are drawn low, the game lifts them). */
import { Part, R, INK, sin, cos, PI, round, abs, max, min, hypot, hash, mix } from "./vox.mjs";
const S = 44, C = 21.5, TAU = PI * 2, wave = (t) => sin(t * TAU);
export const ENEMIES = [];
function enemy(name, build, anims, o = {}) {
  const parts = [], part = (n, q) => { const p = new Part(n, q); parts.push(p); return p; };
  build(part);
  const s = o.size || S, h = o.h || 44;
  ENEMIES.push({ name, w: s, d: s, h, anchor: [s / 2, s / 2], parts, anims: Object.fromEntries(Object.entries(anims).map(([k, [n, fps, loop, pose, dirs]]) => [k, { n, fps, loop, pose, dirs: dirs ?? o.dirs ?? 8 }])) });
}
const W = "#ffffff";
// Six or eight thin legs on both sides, one part per tripod so that they can scuttle
function bugLegs(part, { z = 5, out = 9, y = [-6, 0, 6], ramp = R.dark, r = 0 }) {
  const a = part("legs_a", { pivot: [C, C, z] }), b = part("legs_b", { pivot: [C, C, z] });
  y.forEach((dy, i) => { for (const s of [-1, 1]) { const p = (i + (s > 0)) % 2 ? a : b, x = C + s * 5; p.line(x, C + dy * 0.6, z, C + s * out, C + dy, z + 3, ramp[3], r).line(C + s * out, C + dy, z + 3, C + s * (out + 3), C + dy * 1.25, 0, ramp[2], r); } });
}
const scuttle = (t, k = 1) => ({ legs_a: { rz: wave(t) * 9 * k, z: max(0, wave(t + 0.25)) * 1.5 }, legs_b: { rz: -wave(t) * 9 * k, z: max(0, -wave(t + 0.25)) * 1.5 } });
// Eyes that shine by themselves. kind: angry, round, slit
function eyes(p, dx, y, z, c = W, kind = "angry", s = 3) {
  for (const q of [-1, 1]) for (let i = 0; i < s; i++) for (let k = 0; k < s; k++) {
    if (kind === "angry" && k === s - 1 && i === 0) continue; // i counts away from the nose
    if (kind === "slit" && k !== 1) continue;
    p.set(C + q * (dx + i), y, z + k, (i === 0 && k < 2 && kind !== "slit") ? INK : c);
  }
}

// ---------- World 1: graphics card
enemy("byte_bug", (part) => { // a beetle whose shell is a little chip
  bugLegs(part, { ramp: R.dark });
  const b = part("body", { pivot: [C, C, 4] });
  b.sym(C).ball(C, C - 1, 6, 8.5, 9.5, 7, R.red, { from: 5, f: (x, y, z) => (abs(x - C) < 1 ? R.red[0] : null) }).ball(C, C, 5, 8, 9.5, 3, R.dark, { to: 5 });
  for (const [x, y] of [[4.5, -4], [5.5, 2], [2.5, -8]]) b.ball(C + x, C + y, 11, 1.8, 1.8, 2.5, R.yellow, { m: 2 });
  b.ball(C, C + 9, 6, 5, 4, 4, R.dark, { m: 1 }).line(C + 2.5, C + 11, 9, C + 5.5, C + 14, 14, R.dark[3]);
  const g = part("eyes", { on: "body", glow: 0.6 }); eyes(g, 1, C + 13, 5, "#ffe052"); g.sym(C).ball(C + 5.5, C + 14, 14, 1, 1, 1, R.yellow);
}, { move: [6, 12, 1, (i, t) => ({ ...scuttle(t), body: { z: i % 3 === 1 ? 1 : 0, rz: wave(t) * 3 } })], attack: [3, 10, 0, (i) => ({ body: { y: [-3, 4, 1][i], rx: [-10, 12, 0][i] } })] });

enemy("dead_pixel", (part) => { // a black pixel that lost its color, hopping about
  const b = part("body", { pivot: [C, C, 0] });
  b.box(13, 13, 2, 18, 18, 18, R.dark, { cut: 1, m: 2 });
  for (const [x, c] of [[14, "#ff3a4a"], [20, "#46e85a"], [26, "#3a8cff"]]) b.fill(x, 13, 20, 4, 18, 1, mix(c, "#101020", 0.55)); // its three dark subpixels
  const g = part("face", { on: "body", glow: 0.7 });
  g.fill(16, 31, 11, 12, 1, 5, "#ff2a4a").fill(20, 31, 12, 4, 1, 3, "#ffd0d8").fill(17, 31, 5, 10, 1, 1, "#ff2a4a"); for (let i = 0; i < 5; i++) g.set(17 + i * 2, 31, 6, "#ff2a4a");
  const f = part("feet", { pivot: [C, C, 0] }); f.sym(C).box(23, 14, 0, 6, 6, 2, R.red, { cut: 1 }).box(23, 25, 0, 6, 7, 2, R.red, { cut: 1 });
}, { move: [6, 12, 1, (i) => { const z = [0, 2, 5, 6, 4, 1][i]; return { body: { z, sz: [0.86, 1.08, 1.05, 1, 1, 0.92][i] }, feet: { z: max(0, z - 1) } }; }], attack: [3, 8, 0, (i) => ({ body: { sz: [0.7, 0.75, 1.1][i], z: [0, 0, 3][i] } })] });

enemy("fan_bat", (part) => { // a case fan that grew teeth and wings
  const b = part("body", { pivot: [C, C, 14] });
  b.cyl("y", 21, 17, 14, 8, 8, R.steel, { hole: 6 }).cyl("y", 21, 18, 14, 2, 7, R.dark);
  b.fill(13, 24, 6, 17, 1, 1, null);
  const s = part("blades", { pivot: [21.5, 21, 14.5], on: undefined });
  for (let q = 0; q < 5; q++) { const a = (q / 5) * TAU; for (let r = 2; r < 7; r++) for (const o of [0, 0.25, 0.45]) s.set(21 + cos(a + o) * r, 20, 14 + sin(a + o) * r, R.purple[r > 4 ? 3 : 2]).set(21 + cos(a + o) * r, 21, 14 + sin(a + o) * r, R.purple[3]); }
  for (const [n, q] of [["wing_l", -1], ["wing_r", 1]]) { const w = part(n, { pivot: [C + q * 8, C, 15] }); for (let i = 0; i < 11; i++) for (let j = 0; j < 9 - i * 0.5; j++) w.set(C + q * (9 + i), C - 4 + j + (i % 4 === 3 ? 1 : 0), 15 + (i > 4 ? 1 : 0), i % 4 === 3 ? R.purple[1] : R.purple[2 + (j === 0)]); }
  const g = part("eyes", { on: "body", glow: 0.7 }); eyes(g, 1, 25, 14, "#ff5a6e"); for (let i = 0; i < 4; i++) g.set(18 + i * 2, 25, 10, W).set(19 + i * 2, 25, 11, W);
}, { move: [4, 14, 1, (i, t) => ({ blades: { ry: i * 18 }, wing_l: { ry: wave(t) * 34 }, wing_r: { ry: -wave(t) * 34 }, body: { z: 0 } })], attack: [2, 14, 1, (i) => ({ body: { rx: 24 }, blades: { rx: 24, ry: i * 36 }, wing_l: { ry: 48, y: -2 }, wing_r: { ry: -48, y: -2 } })] });

enemy("ray_tracer", (part) => { // a lamp robot on a tripod that draws lines of light
  const l = part("base"); for (let q = 0; q < 3; q++) { const a = (q / 3) * TAU + PI / 2; l.line(C, C, 10, C + cos(a) * 11, C + sin(a) * 11, 0, R.steel[2], 1).ball(C + cos(a) * 11, C + sin(a) * 11, 1, 2, 2, 1.6, R.dark); }
  l.cyl("z", 21, 21, 8, 3, 5, R.steel);
  const h = part("head", { pivot: [C, C, 17] });
  h.box(13, 11, 13, 18, 16, 12, R.teal, { cut: 2 }).cyl("y", 21, 27, 19, 6, 4, R.steel, { hole: 4 }).box(11, 14, 17, 2, 9, 5, R.gold).box(31, 14, 17, 2, 9, 5, R.gold).line(17, 14, 25, 14, 12, 31, R.steel[3]).ball(14, 12, 31, 1.5, 1.5, 1.5, R.red);
  const g = part("lens", { on: "head", glow: 0.8 }); g.cyl("y", 21, 28, 19, 4, 1, R.green, { f: (k, a, b, e) => (e < 1.6 ? W : e < 3 ? "#b0ff60" : "#46d828") }); for (let i = 0; i < 4; i++) g.fill(15 + i * 4, 13, 25, 2, 10, 1, ["#ff3a4a", "#ffe052", "#46e85a", "#3a8cff"][i]);
}, { move: [4, 5, 1, (i, t) => ({ head: { rz: wave(t) * 8, z: i % 2 } })], attack: [4, 10, 0, (i) => ({ head: { rx: [-10, -6, 8, 2][i], y: [0, -1, -3, -1][i] } })] });

// ---------- World 2: RAM
enemy("leak_blob", (part) => { // leaked memory: a slime with loose bits inside
  const b = part("body", { pivot: [C, C, 0], opacity: 1 });
  b.ball(C, C, 5, 12, 11, 12, R.green, { from: 0, m: 2, f: (x, y, z, u, v, w) => (hash(x >> 1, y >> 1, z >> 1) < 0.06 && w > -0.1 ? R.green[4] : null) }).ball(C, C, 0, 14, 13, 2.4, R.green, { from: 0, m: 1 });
  b.ball(C - 5, C - 3, 16, 3, 3, 2, R.green, { m: 4 });
  const g = part("face", { on: "body", glow: 0.35 }); g.sym(C);
  for (let i = 0; i < 4; i++) for (let k = 0; k < 5; k++) g.set(C + 2.5 + i, C + 11 - (i > 2 ? 1 : 0) - (k > 3 ? 1 : 0), 6 + k, i > 0 && i < 3 && k < 3 ? INK : W);
  g.sym(null).fill(19, 33, 3, 6, 1, 1, INK).fill(20, 33, 2, 4, 1, 1, "#ff6a8a");
  const t = part("bits", { on: "body", glow: 0.6 }); for (const [x, y, z] of [[13, 16, 12], [28, 14, 11], [24, 24, 17], [16, 27, 13]]) t.fill(x, y, z, 2, 2, 2, "#e8ffb0");
}, { move: [6, 9, 1, (i, t) => ({ body: { sz: 1 + wave(t) * 0.14, sx: 1 - wave(t) * 0.08, sy: 1 - wave(t) * 0.08 } })], attack: [3, 9, 0, (i) => ({ body: { sz: [0.6, 1.35, 1.1][i], sx: [1.15, 0.86, 0.95][i], sy: [1.15, 0.86, 0.95][i] } })] });

enemy("spam_can", (part) => { // canned spam, best before 1998
  const b = part("body", { pivot: [C, C, 6] });
  b.box(11, 13, 5, 22, 17, 17, R.steel, { cut: 2 }).box(11, 13, 9, 22, 17, 10, R.blue, { cut: 2 }).fill(12, 30, 9, 20, 1, 10, R.yellow[2]);
  const F = { S: ["yyy", "y..", "yyy", "..y", "yyy"], P: ["yyy", "y.y", "yyy", "y..", "y.."], A: [".y.", "y.y", "yyy", "y.y", "y.y"], M: ["y.y", "yyy", "y.y", "y.y", "y.y"] };
  [..."SPAM"].forEach((c, i) => b.stamp(F[c], { y: "#9c1420" }, 14 + i * 4, 30, 9));
  b.fill(12, 20, 22, 20, 9, 1, R.pink[3]).box(12, 13, 22, 20, 9, 2, R.pink, { cut: 1 }); // the lid is off
  const lid = part("lid", { pivot: [C, 13, 23] }); lid.box(12, 12, 23, 20, 2, 11, R.steel, { cut: 1, m: 3 }).fill(19, 11, 28, 6, 1, 3, R.steel[1]);
  const g = part("eyes", { on: "body", glow: 0.5 }); eyes(g, 1, 31, 15, W, "angry", 4);
  for (const [n, q] of [["leg_l", -1], ["leg_r", 1]]) { const l = part(n, { pivot: [C + q * 5, C, 6] }); l.box(round(C + q * 5 - 2.5), 18, 0, 6, 9, 5, R.red, { cut: 1 }); }
  for (const [n, q] of [["arm_l", -1], ["arm_r", 1]]) { const l = part(n, { pivot: [C + q * 11, C, 14] }); l.line(C + q * 12, C, 14, C + q * 15, C + 3, 9, R.steel[2], 1).ball(C + q * 15, C + 4, 8, 2.6, 2.6, 2.6, R.white); }
}, { move: [6, 10, 1, (i, t) => ({ leg_l: { rx: wave(t) * 26 }, leg_r: { rx: -wave(t) * 26 }, body: { ry: wave(t) * 4, z: i % 3 === 1 ? 1 : 0 }, lid: { rx: i % 3 === 1 ? -8 : 0, ry: wave(t) * 4 }, arm_l: { rx: -wave(t) * 20 }, arm_r: { rx: wave(t) * 20 } })], attack: [4, 10, 0, (i) => ({ lid: { rx: [-10, -45, -35, 0][i] }, body: { z: [-1, 1, 0, 0][i], rx: [-8, 8, 4, 0][i] }, arm_r: { rx: [60, -120, -60, -20][i] }, arm_l: { rx: [60, -120, -60, -20][i] } })] });

enemy("junk_mail", (part) => { // an envelope with a big mouth and paper wings
  const b = part("body", { pivot: [C, C, 13] });
  b.box(11, 19, 6, 22, 5, 15, R.paper, { cut: 1, m: 2 }); for (let i = 0; i < 11; i++) b.fill(11 + i, 24, 20 - round(i * 0.7), 1, 1, 1, R.paper[0]).fill(32 - i, 24, 20 - round(i * 0.7), 1, 1, 1, R.paper[0]);
  b.fill(28, 24, 16, 4, 1, 4, R.red[2]).fill(13, 24, 7, 18, 1, 3, INK); for (let i = 0; i < 5; i++) b.set(14 + i * 4, 24, 9, W).set(15 + i * 4, 24, 9, W).set(16 + i * 4, 24, 7, W);
  const g = part("eyes", { on: "body", glow: 0.6 }); eyes(g, 2, 25, 12, "#ffcf3a");
  for (const [n, q] of [["wing_l", -1], ["wing_r", 1]]) { const w = part(n, { pivot: [C + q * 10, C, 15] }); for (let i = 0; i < 9; i++) for (let j = 0; j < 8 - (i >> 1); j++) w.set(C + q * (11 + i), C - 4 + j, 15 + (i >> 2), R.white[j % 3 === 0 ? 2 : 3]); }
}, { move: [4, 11, 1, (i, t) => ({ wing_l: { ry: wave(t) * 40 }, wing_r: { ry: -wave(t) * 40 }, body: { z: round(-wave(t)) } })], attack: [2, 12, 1, (i) => ({ body: { rx: 30, y: 1 }, wing_l: { ry: 60, rz: -20 }, wing_r: { ry: -60, rz: 20 } })] });

enemy("popup", (part) => { // a window nobody asked for. Its bar stops shots from the front
  const b = part("body", { pivot: [C, C, 4] });
  b.box(8, 19, 4, 28, 5, 24, R.white, { cut: 1, m: 2 }).fill(9, 24, 23, 26, 1, 4, R.blue[2]).fill(9, 24, 5, 26, 1, 18, "#f6f8ff").fill(31, 24, 24, 3, 1, 3, R.red[2]);
  b.fill(12, 24, 7, 8, 1, 4, R.green[2]).fill(24, 24, 7, 8, 1, 4, R.steel[2]); for (let i = 0; i < 3; i++) b.fill(12, 24, 13 + i * 2, 20 - i * 5, 1, 1, R.steel[3]);
  b.box(16, 18, 0, 12, 8, 4, R.dark, { cut: 1 });
  const g = part("eyes", { on: "body", glow: 0.5 }); g.fill(14, 25, 17, 5, 1, 5, R.red[2]).fill(25, 25, 17, 5, 1, 5, R.red[2]).fill(16, 25, 18, 2, 1, 3, W).fill(26, 25, 18, 2, 1, 3, W).stamp(["x.x", ".x.", "x.x"], { x: W }, 31, 25, 24);
}, { move: [4, 8, 1, (i, t) => ({ body: { ry: wave(t) * 5, z: i % 2 } })], attack: [4, 11, 0, (i) => ({ body: { sz: [0.4, 1.15, 1.05, 1][i], y: [0, 3, 1, 0][i] } })] });

// ---------- World 3: CPU
enemy("web_crawler", (part) => { // a spider that indexes everything
  bugLegs(part, { z: 7, out: 12, y: [-10, -4, 3, 9], ramp: R.copper });
  const b = part("body", { pivot: [C, C, 7] });
  b.ball(C, C - 6, 9, 8, 8, 7, R.dark, { m: 1, f: (x, y, z, u, v, w) => (w > 0.35 && abs(u) + abs(v) < 0.55 && abs(u) + abs(v) > 0.25 ? R.cyan[2] : null) }).ball(C, C + 5, 7, 6, 6, 5, R.dark, { m: 2 });
  b.sym(C).line(C + 2.5, C + 10, 5, C + 3.5, C + 13, 2, R.red[3], 0);
  const g = part("eyes", { on: "body", glow: 0.8 }); g.sym(C).fill(C + 1.5, C + 11, 8, 2, 1, 2, "#6cf0ff").fill(C + 3.5, C + 10, 10, 1, 1, 1, "#6cf0ff").set(C + 0.5, C + 10, 11, "#6cf0ff");
}, { move: [6, 15, 1, (i, t) => ({ ...scuttle(t, 1.5), body: { z: i % 3 === 1 ? 1 : 0 } })], attack: [3, 10, 0, (i) => ({ body: { z: [-3, 4, 1][i], rx: [-14, 10, 0][i] }, legs_a: { z: [0, 3, 0][i] }, legs_b: { z: [0, 3, 0][i] } })] });

enemy("heat_sinker", (part) => { // an armored beetle: its hot fins only leave the back open
  bugLegs(part, { z: 5, out: 11, y: [-7, 0, 7], ramp: R.steel, r: 1 });
  const b = part("body", { pivot: [C, C, 5] });
  b.box(11, 10, 4, 22, 22, 7, R.steel, { cut: 2, m: 1 }); for (let i = 0; i < 7; i++) b.box(12, 12 + i * 3, 11, 20, 1, 9 - abs(3 - i), R.copper, { cut: 0, m: 2 });
  b.box(10, 30, 3, 24, 5, 13, R.steel, { cut: 2, m: 3 }).sym(C).line(C + 7, 35, 8, C + 9, 41, 12, R.white[2], 1);
  const g = part("glow", { on: "body", glow: 0.7 }); eyes(g, 2, 35, 8, "#ffb040", "slit", 4); for (let i = 0; i < 6; i++) g.fill(13, 13 + i * 3, 11, 18, 2, 1, "#ff7a1a"); g.fill(18, 9, 5, 8, 1, 5, "#ff3a1a");
}, { move: [6, 10, 1, (i, t) => ({ ...scuttle(t, 0.8), body: { z: i % 3 === 1 ? 1 : 0 } })], attack: [3, 12, 1, (i, t) => ({ ...scuttle(t, 1.6), body: { rx: 9, y: i % 2 } })] });

enemy("spark", (part) => { // stray current with a temper
  const b = part("core", { pivot: [C, C, 14], glow: 0.9 });
  b.ball(C, C, 14, 6, 6, 6, R.yellow, { m: 2 }).fill(18, 28, 14, 3, 1, 3, INK).fill(23, 28, 14, 3, 1, 3, INK).fill(20, 28, 11, 4, 1, 1, INK);
  for (const n of [0, 1]) { const a = part(`bolts_${n}`, { pivot: [C, C, 14], glow: 1, hidden: n > 0 }); for (let q = 0; q < 9; q++) { const u = q * 2.4 + n * 1.3, v = ((q * 5) % 9) / 9 * 2 - 1, k = Math.sqrt(1 - v * v), d = [cos(u) * k, sin(u) * k, v]; const e = (r, j) => [C + d[0] * r + (hash(q, j, n) - 0.5) * 5, C + d[1] * r + (hash(j, q, n) - 0.5) * 5, max(1, 14 + d[2] * r)]; let o = e(5, 0); for (const r of [8, 11, 14]) { const m = e(r, r); a.line(...o, ...m, r > 11 ? "#6cf0ff" : W); o = m; } } }
}, { move: [4, 14, 1, (i) => ({ bolts_0: { visible: i % 2 ? 0 : 1, rz: i * 40 }, bolts_1: { visible: i % 2, rz: i * 40 }, core: { z: [0, 1, 0, -1][i] } })], attack: [4, 14, 1, (i) => ({ bolts_0: { visible: 1, rz: i * 50, sx: 1.15, sy: 1.15 }, bolts_1: { visible: 1, rz: -i * 50 }, core: { sx: 1.25, sy: 1.25, sz: 1.25 } })] }, { dirs: 4 });

enemy("overclocker", (part) => { // an alarm clock running at 6 GHz
  const b = part("body", { pivot: [C, C, 8] });
  b.cyl("y", 21, 15, 17, 11, 12, R.red, { m: 2 }).cyl("y", 21, 26, 17, 9, 1, R.white, { f: (k, x, y, e) => (e > 7 && (abs(x) < 1 || abs(y) < 1) ? INK : R.white[3]) }).sym(C).ball(C + 7, C - 1, 29, 4, 4, 3.4, R.gold).sym(null).box(20, 20, 29, 4, 3, 5, R.steel);
  const g = part("face", { on: "body", glow: 0.4 }); g.fill(15, 27, 17, 4, 1, 4, "#ff2a1a").fill(24, 27, 17, 4, 1, 4, "#ff2a1a").set(18, 27, 18, W).set(24, 27, 18, W).fill(17, 27, 11, 9, 1, 3, INK); for (let i = 0; i < 4; i++) g.set(18 + i * 2, 27, 13, W);
  const h = part("hand", { pivot: [21.5, 27.5, 17.5] }); h.fill(21, 28, 17, 1, 1, 8, INK).fill(20, 28, 16, 3, 1, 3, R.gold[3]);
  for (const [n, q] of [["leg_l", -1], ["leg_r", 1]]) part(n, { pivot: [C + q * 6, C, 8] }).line(C + q * 6, C, 8, C + q * 6, C, 3, R.steel[2], 1).box(round(C + q * 6 - 2.5), 19, 0, 6, 9, 4, R.dark, { cut: 1, m: 3 });
}, { move: [6, 13, 1, (i, t) => ({ leg_l: { rx: wave(t) * 40, z: max(0, wave(t + 0.25)) * 2 }, leg_r: { rx: -wave(t) * 40, z: max(0, -wave(t + 0.25)) * 2 }, body: { ry: wave(t) * 7, rx: 6 }, hand: { ry: -i * 60 } })], attack: [4, 14, 0, (i) => ({ body: { ry: [12, -14, 14, 0][i], z: [0, 2, 2, 0][i] }, hand: { ry: -i * 90 } })] });

// ---------- World 4: motherboard
enemy("rogue_av", (part) => { // an antivirus robot that quarantines everybody
  const b = part("body", { pivot: [C, C, 12] });
  b.box(13, 15, 11, 18, 13, 13, R.white, { cut: 2, m: 2 }).box(15, 16, 25, 14, 11, 9, R.steel, { cut: 2, m: 2 }).fill(20, 28, 16, 4, 1, 6, R.red[2]).fill(18, 28, 18, 8, 1, 2, R.red[2]).line(C, C, 34, C, C, 38, R.steel[3]);
  const g = part("eye", { on: "body", glow: 0.9 }); g.fill(16, 27, 28, 12, 1, 3, "#ff2a3a").fill(21, 27, 28, 3, 1, 3, "#ffd0d0").ball(C, C, 39, 1.5, 1.5, 1.5, R.red);
  for (const [n, q] of [["leg_l", -1], ["leg_r", 1]]) part(n, { pivot: [C + q * 5, C, 12] }).box(round(C + q * 5 - 2), 19, 3, 5, 5, 9, R.dark, { m: 3 }).box(round(C + q * 5 - 3), 17, 0, 7, 11, 4, R.red, { cut: 1 });
  part("gun", { pivot: [32, C, 21] }).box(31, 17, 17, 6, 7, 7, R.red, { cut: 2 }).cyl("y", 34, 22, 18, 2.4, 13, R.steel);
  const s = part("shield", { pivot: [11, C, 20] }); s.box(7, 17, 17, 6, 7, 7, R.red, { cut: 2 }).box(4, 28, 8, 13, 2, 18, R.blue, { cut: 2, m: 2 }).fill(10, 30, 11, 1, 1, 12, W).fill(6, 30, 17, 9, 1, 1, W);
}, { move: [6, 9, 1, (i, t) => ({ leg_l: { rx: wave(t) * 26, z: max(0, wave(t + 0.25)) * 2 }, leg_r: { rx: -wave(t) * 26, z: max(0, -wave(t + 0.25)) * 2 }, body: { z: i % 3 === 1 ? 1 : 0 }, gun: { z: i % 3 === 1 ? 1 : 0 }, shield: { z: i % 3 === 1 ? 1 : 0 } })], attack: [3, 12, 0, (i) => ({ gun: { y: [0, -4, -2][i], rx: [0, -8, 0][i] }, shield: { x: -3, rz: 20 }, body: { rx: -3 } })] }, { h: 46 });

enemy("phisher", (part) => { // an angler fish. That shiny byte is not a gift
  const b = part("body", { pivot: [C, C, 14] });
  b.ball(C, C - 2, 13, 9, 11, 10, R.teal, { m: 2 }).ball(C, C + 6, 9, 7.5, 6, 5, R.teal, { m: 3 }).fill(14, 28, 9, 16, 6, 3, null).ball(C, C + 4, 10, 6.5, 6, 2, R.red, { m: 0 });
  b.sym(C); for (let i = 0; i < 3; i++) b.fill(C + 1.5 + i * 2, C + 11 - i, 8, 1, 1, 3, W).fill(C + 0.5 + i * 2, C + 12 - i, 11, 1, 1, 2, W); b.line(C + 8, C, 14, C + 13, C - 4, 17, R.teal[3], 1).sym(null).line(C, C + 2, 22, C, C + 8, 31, R.steel[3]).line(C, C + 8, 31, C, C + 15, 27, R.steel[3]);
  part("tail", { pivot: [C, C - 12, 14] }).sym(C).line(C, C - 12, 14, C, C - 15, 14, R.teal[2], 1).line(C, C - 15, 14, C, C - 19, 21, R.teal[3], 1).line(C, C - 15, 14, C, C - 19, 7, R.teal[1], 1);
  const g = part("glow", { on: "body", glow: 0.9 }); g.sym(C).fill(C + 3.5, C + 9, 15, 3, 1, 3, "#ffe052").set(C + 3.5, C + 9, 16, INK).sym(null).cyl("y", round(C), C + 15, 24, 2.4, 2, R.gold, { f: (k, x, y, e) => (e < 1.4 ? "#fffbc0" : "#ffd23a") });
}, { move: [6, 9, 1, (i, t) => ({ tail: { rz: wave(t) * 26 }, body: { z: round(wave(t)), rz: wave(t) * 4 } })], attack: [3, 10, 0, (i) => ({ body: { y: [-3, 5, 2][i], rx: [-16, 10, 0][i] }, tail: { y: [-3, 5, 2][i] } })] });

enemy("usb_worm", (part) => { // it only fits the third time
  for (let i = 0; i < 3; i++) part(`seg_${i}`, { pivot: [C, C, 0] }).cyl("z", 21, 19, i * 7, 6 - i * 0.4, 7, i % 2 ? R.purple : R.dark, { m: 3 });
  const h = part("head", { pivot: [C, C - 2, 22] });
  h.box(14, 13, 21, 16, 14, 9, R.purple, { cut: 2 }).box(15, 27, 22, 14, 10, 7, R.steel, { cut: 1, m: 3 }).fill(16, 36, 23, 12, 1, 5, INK).fill(16, 35, 26, 12, 2, 2, R.white[3]).fill(17, 31, 28, 3, 3, 1, INK).fill(24, 31, 28, 3, 3, 1, INK);
  const g = part("eyes", { on: "head", glow: 0.8 }); g.sym(C).fill(C + 8.5, 20, 24, 1, 4, 3, "#ff5ae0").fill(C + 2.5, 26, 29, 4, 2, 2, "#ff5ae0"); g.sym(null); for (let i = 0; i < 4; i++) g.fill(17 + i * 3, 36, 27, 1, 1, 1, "#ffd23a");
}, { move: [6, 9, 1, (i, t) => ({ seg_1: { x: round(wave(t)) }, seg_2: { x: round(wave(t + 0.15) * 2) }, head: { x: round(wave(t + 0.3) * 2), rz: wave(t + 0.3) * 8 } })], attack: [4, 11, 0, (i) => ({ head: { y: [-4, -5, 4, 1][i], rx: [-22, -26, 12, 0][i] }, seg_2: { y: [-2, -2, 2, 0][i] } })] });

enemy("trojan_minion", (part) => { // a little wooden horse full of bad ideas
  const b = part("body", { pivot: [C, C, 10] });
  b.box(14, 11, 9, 16, 21, 10, R.brown, { cut: 1, grain: 0.12 }); for (let i = 0; i < 4; i++) b.fill(14, 14 + i * 5, 9, 16, 1, 11, R.brown[1]);
  b.box(18, 27, 17, 8, 7, 12, R.brown, { cut: 1, grain: 0.1 }).box(18, 30, 24, 8, 11, 7, R.brown, { cut: 1, m: 3 }).sym(C).fill(C + 1.5, 29, 31, 2, 2, 3, R.brown[3]).sym(null).fill(20, 25, 20, 4, 3, 13, R.red[2]).fill(20, 9, 12, 4, 3, 8, R.red[2]);
  const g = part("eyes", { on: "body", glow: 0.9 }); g.sym(C).fill(C + 4.5, 34, 27, 1, 3, 2, "#ff3a2a").fill(C + 1.5, 41, 28, 2, 1, 2, "#ff3a2a");
  for (const [n, y] of [["wheels_f", 28], ["wheels_b", 14]]) part(n, { pivot: [C, y, 4] }).sym(C).cyl("x", 30, y, 4, 4, 3, R.gold, { f: (k, a, e, d) => (d < 1.5 || abs(a) < 1 ? R.brown[1] : null) });
}, { move: [4, 10, 1, (i, t) => ({ wheels_f: { rx: i * 22 }, wheels_b: { rx: i * 22 }, body: { z: i % 2, rx: wave(t) * 3 } })], attack: [3, 12, 1, (i) => ({ wheels_f: { rx: i * 30 }, wheels_b: { rx: i * 30 }, body: { rx: 10, y: i % 2 } })] });

enemy("wall_breaker", (part) => { // a firewall's worst nightmare, with a hammer
  const b = part("body", { pivot: [C, C, 10] });
  b.box(11, 13, 9, 22, 16, 17, R.orange, { cut: 2, m: 1 }).box(9, 14, 20, 26, 14, 6, R.steel, { cut: 2 }).box(15, 17, 26, 14, 10, 8, R.dark, { cut: 2, m: 3 }); for (let i = 0; i < 11; i++) b.fill(11 + i * 2, 29, 10 + (i % 4), 2, 1, 3, i % 2 ? R.yellow[2] : INK);
  const g = part("eyes", { on: "body", glow: 0.9 }); g.fill(17, 27, 29, 4, 1, 2, "#ffd23a").fill(23, 27, 29, 4, 1, 2, "#ffd23a");
  for (const [n, q] of [["leg_l", -1], ["leg_r", 1]]) part(n, { pivot: [C + q * 6, C, 10] }).box(round(C + q * 6 - 3), 17, 0, 7, 11, 10, R.dark, { cut: 1, m: 3 });
  part("arm_l", { pivot: [9, C, 22] }).box(4, 18, 9, 6, 7, 14, R.steel, { cut: 2, m: 2 });
  part("hammer", { pivot: [35, C, 22] }).box(34, 18, 13, 6, 7, 10, R.steel, { cut: 2, m: 2 }).line(37, 24, 14, 37, 36, 20, R.brown[2], 1).box(32, 33, 15, 11, 8, 12, R.red, { cut: 1, m: 2 });
}, { move: [6, 8, 1, (i, t) => ({ leg_l: { rx: wave(t) * 24, z: max(0, wave(t + 0.25)) * 2 }, leg_r: { rx: -wave(t) * 24, z: max(0, -wave(t + 0.25)) * 2 }, body: { ry: wave(t) * 4 }, arm_l: { rx: -wave(t) * 20 }, hammer: { rx: wave(t) * 8 } })], attack: [5, 9, 0, (i) => ({ hammer: { rx: [-50, -110, -120, 40, 45][i] }, body: { rx: [-6, -14, -16, 14, 12][i] }, arm_l: { rx: [-20, -60, -60, 20, 20][i] } })] }, { size: 46 });

// ---------- World 5: hard drive
enemy("ransomware", (part) => { // pay up or stay locked
  const b = part("body", { pivot: [C, C, 4] });
  b.box(10, 13, 4, 24, 17, 18, R.gold, { cut: 2 }).cyl("y", 21, 30, 14, 3, 1, R.dark).fill(20, 30, 7, 3, 1, 6, INK);
  const s = part("shackle", { pivot: [C, C, 22] }); s.sym(C); for (let a = 0; a <= 10; a++) { const u = (a / 10) * PI / 2; s.ball(C + cos(u) * 7, C, 27 + sin(u) * 8, 1.8, 2, 1.8, R.steel, { m: 3 }); } s.fill(C + 5.5, C - 1.5, 21, 3, 4, 7, R.steel[3]);
  const g = part("eyes", { on: "body", glow: 0.8 }); g.fill(13, 31, 15, 5, 1, 4, "#ff2a5a").fill(26, 31, 15, 5, 1, 4, "#ff2a5a").fill(16, 31, 16, 2, 1, 2, W).fill(26, 31, 16, 2, 1, 2, W);
  for (const [n, q] of [["leg_l", -1], ["leg_r", 1]]) part(n, { pivot: [C + q * 6, C, 5] }).box(round(C + q * 6 - 3), 18, 0, 7, 11, 5, R.dark, { cut: 1, m: 3 });
}, { move: [6, 9, 1, (i, t) => ({ leg_l: { rx: wave(t) * 26 }, leg_r: { rx: -wave(t) * 26 }, body: { ry: wave(t) * 4, z: i % 3 === 1 ? 1 : 0 }, shackle: { ry: wave(t) * 4, z: i % 3 === 1 ? 1 : 0 } })], attack: [4, 9, 0, (i) => ({ shackle: { z: [2, 6, 6, 0][i], rz: [0, 40, 40, 0][i] }, body: { z: [0, 2, 1, 0][i] } })] });

enemy("corrupt_file", (part) => { // report_final_FINAL_v7.doc
  const b = part("body", { pivot: [C, C, 3] });
  b.box(11, 15, 3, 22, 9, 24, R.paper, { cut: 1, m: 2 }).fill(28, 15, 22, 5, 9, 5, null).fill(27, 15, 21, 1, 9, 6, R.paper[1]).fill(27, 15, 21, 6, 9, 1, R.paper[1]); for (let i = 0; i < 3; i++) b.fill(13, 24, 20 + i * 2, 12 - i * 2, 1, 1, R.blue[2]);
  b.fill(12, 24, 5, 20, 1, 8, INK); for (let i = 0; i < 5; i++) b.fill(13 + i * 4, 24, 10 + (i % 2), 2, 1, 3, W).fill(14 + i * 4, 24, 5, 2, 1, 2 + (i % 2), W);
  for (let i = 0; i < 26; i++) { const x = 11 + floorHash(i, 1) * 22, z = 3 + floorHash(i, 2) * 23; b.fill(round(x), 24, round(z), 2, 1, 1, [R.pink[2], R.cyan[2], INK][i % 3]); }
  const g = part("eyes", { on: "body", glow: 0.8 }); g.fill(14, 25, 15, 4, 1, 4, "#ff3af0").fill(24, 25, 15, 4, 1, 4, "#4af8ff").fill(16, 25, 16, 1, 1, 2, INK).fill(25, 25, 16, 1, 1, 2, INK);
  part("feet", { pivot: [C, C, 0] }).sym(C).box(23, 16, 0, 6, 9, 3, R.purple, { cut: 1 });
}, { move: [6, 11, 1, (i, t) => ({ body: { z: [0, 2, 4, 4, 2, 0][i], ry: wave(t) * 8, x: i === 3 ? 2 : 0 }, feet: { z: [0, 1, 3, 3, 1, 0][i] } })], attack: [3, 10, 0, (i) => ({ body: { rx: [-20, 26, 8][i], y: [-2, 5, 2][i] } })], idle: [1, 1, 1, () => ({ eyes: { visible: 0 }, feet: { visible: 0 } })] });
function floorHash(i, j) { return hash(i * 7, j * 13, 5); }

enemy("glitch", (part) => { // a ghost of a deleted program
  const b = part("body", { pivot: [C, C, 14] });
  b.ball(C, C, 20, 9, 9, 11, R.purple, { m: 2, from: 14 }).fill(13, 13, 6, 18, 18, 9, (x, y, z, i, j) => (hypot(x - C, y - C) < 9.2 && z > 5 + ((i * 7 + j * 3) % 6) ? R.purple[z < 9 ? 1 : 2] : null));
  const g = part("eyes", { on: "body", glow: 0.9 }); g.fill(15, 30, 19, 4, 1, 6, W).fill(24, 30, 19, 4, 1, 6, W).fill(17, 31, 20, 2, 1, 3, INK).fill(24, 31, 20, 2, 1, 3, INK).fill(20, 31, 13, 4, 1, 4, INK);
  for (const [n, c, z] of [["slip_a", "#4af8ff", 22], ["slip_b", "#ff3af0", 12]]) { const s = part(n, { pivot: [C, C, 14], glow: 0.5 }); for (let i = 0; i < 24; i++) { const a = i / 24 * TAU; s.set(C + cos(a) * 10, C + sin(a) * 10, z, c).set(C + cos(a) * 10, C + sin(a) * 10, z + 1, c); } }
}, { move: [6, 11, 1, (i, t) => ({ body: { z: round(wave(t)), x: i === 4 ? 2 : 0 }, slip_a: { x: [0, 3, -3, 0, 2, -2][i], z: [0, 2, -2, 1, 0, -1][i] }, slip_b: { x: [2, -3, 0, 3, -2, 0][i] } })], attack: [3, 12, 1, (i) => ({ body: { sx: [1.2, 0.8, 1.1][i], sz: [0.8, 1.2, 1][i] }, slip_a: { x: [5, -5, 3][i] }, slip_b: { x: [-5, 5, -3][i] } })] }, { dirs: 8 });

enemy("null_pointer", (part) => { // points at nothing, very fast
  const rows = ["w..........", "ww.........", "www........", "wwww.......", "wwwww......", "wwwwww.....", "wwwwwww....", "wwwwwwww...", "wwwwwwwww..", "wwwwwwwwww.", "wwwwww.....", "wwwwww.....", "ww..www....", "w...www....", ".....ww...."];
  const b = part("body", { pivot: [C, C, 18] }), at = (i, j) => rows[j]?.[i] === "w", border = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  for (let j = -1; j <= 15; j++) for (let i = -1; i < 12; i++) { const w = at(i, j); if (!w && !border.some(([p, q]) => at(i + p, j + q))) continue; b.fill(10 + i * 2, w ? 18 : 19, 33 - j * 2, 2, w ? 8 : 6, 2, (x, y, z, q, e, k) => (w ? R.white[e > 5 ? 3 : 2] : R.dark[k ? 2 : 1])); }
  const g = part("eye", { on: "body", glow: 0.9 }); g.fill(13, 26, 15, 8, 1, 6, "#ff2a3a").fill(16, 26, 16, 3, 1, 4, "#ffd0d0").fill(17, 26, 17, 1, 1, 2, INK);
}, { move: [4, 10, 1, (i, t) => ({ body: { z: round(wave(t) * 1.5), ry: wave(t) * 8, rz: wave(t) * 10 } })], attack: [2, 14, 1, (i) => ({ body: { ry: i ? 150 : 140, rx: 20 } })] });

enemy("broken_exe", (part) => { // a program about to crash, literally
  const b = part("body", { pivot: [C, C, 5] });
  b.box(11, 13, 5, 22, 17, 19, R.blue, { cut: 1, m: 1 }).fill(12, 30, 20, 20, 1, 3, R.steel[2]).fill(12, 30, 6, 20, 1, 14, "#0a1030").fill(11, 13, 14, 23, 18, 1, (x, y) => ((x + y) % 3 ? null : INK));
  b.line(C, C, 24, C + 2, C, 29, R.brown[2], 1);
  const g = part("glow", { on: "body", glow: 0.9 }); g.stamp(["r...r.r...r", ".r.r...r.r.", "..r.....r..", ".r.r...r.r.", "r...r.r...r"], { r: "#ff3a2a" }, 16, 31, 12).stamp(["w.w.w.w.w", ".w.w.w.w."], { w: "#ffd23a" }, 17, 31, 8).ball(C + 2, C, 31, 2, 2, 2, R.orange, { m: 3 });
  for (const [n, q] of [["leg_l", -1], ["leg_r", 1]]) part(n, { pivot: [C + q * 5, C, 5] }).box(round(C + q * 5 - 2.5), 18, 0, 6, 9, 5, R.orange, { cut: 1 });
}, { move: [6, 12, 1, (i, t) => ({ leg_l: { rx: wave(t) * 32 }, leg_r: { rx: -wave(t) * 32 }, body: { ry: wave(t) * 9, z: i % 3 === 1 ? 1 : 0 } })], attack: [4, 14, 1, (i) => ({ body: { sx: i % 2 ? 1.12 : 1, sy: i % 2 ? 1.12 : 1, sz: i % 2 ? 1.1 : 1, ry: i % 2 ? 4 : -4 } })] });

enemy("virus", (part) => { // the classic: round, spiky, rude
  const b = part("body", { pivot: [C, C, 12] });
  b.ball(C, C, 12, 8, 8, 8, R.lime, { m: 1, f: (x, y, z) => (hash(x >> 1, y >> 1, z >> 1) < 0.12 ? R.lime[1] : null) });
  for (let q = 0; q < 14; q++) { const v = 1 - (q + 0.5) / 7, u = q * 2.4, k = Math.sqrt(1 - v * v); if (sin(u) * k > 0.75) continue; b.line(C + cos(u) * k * 7, C + sin(u) * k * 7, 12 + v * 7, C + cos(u) * k * 11, C + sin(u) * k * 11, 12 + v * 10.5, R.lime[2]).ball(C + cos(u) * k * 11, C + sin(u) * k * 11, 12 + v * 10.5, 1.4, 1.4, 1.4, R.pink, { m: 3 }); }
  const g = part("eyes", { on: "body", glow: 0.6 }); eyes(g, 1, C + 8, 11, W, "angry", 4); g.fill(19, 30, 7, 6, 1, 2, INK).set(20, 30, 8, W).set(23, 30, 8, W);
}, { move: [6, 12, 1, (i, t) => ({ body: { z: [0, 2, 3, 3, 2, 0][i], ry: wave(t) * 12, sz: i ? 1 : 0.9 } })], attack: [3, 12, 0, (i) => ({ body: { rx: [-18, 16, 0][i], y: [-3, 5, 1][i] } })] });
