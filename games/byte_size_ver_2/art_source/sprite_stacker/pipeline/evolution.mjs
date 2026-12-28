/*
 * Art for the evolution films (js/evolution.js): every form from 16 sides for the big turn, its face close up,
 * the hardware each boss leaves behind, and the platform it all happens on.
 */
import { Part, R, sin, cos, PI, round, abs, floor } from "./vox.mjs";
import { hero, FORMS } from "./heroes.mjs";
const TAU = PI * 2, W = "#ffffff", YAWS = Array.from({ length: 16 }, (_, k) => k * 22.5), only = (kind) => Object.fromEntries(["open", "blink", "happy", "angry", "hurt", "sad"].map((k) => [`face_${k}`, { visible: k === kind ? 1 : 0 }]));

// Arms out, chest up. Rendered twice as large as in the levels, because the camera comes close
export const SPINS = FORMS.map((F) => ({ ...hero(F), name: `evo_${F.id}`, zoom: 2, dirs: YAWS, anims: { spin: { n: 1, fps: 1, loop: true, dirs: YAWS, pose: () => ({ ...only("happy"), body: { rx: -5, z: 2 }, arm_l: { ry: 70, z: 2 }, arm_r: { ry: -48, z: 2 }, leg_l: { ry: 14, z: 2 }, leg_r: { ry: -14, z: 2 } }) } } }));
// Exactly 8 pixels for one voxel, seen from straight ahead
export const FACES = FORMS.slice(1).map((F) => { const m = hero(F); return { ...m, name: `eyes_${F.id}`, zoom: 8 / Math.SQRT2, elevation: 0, parts: m.parts.filter((p) => /^(body|screen|gear|gear_glow|face_(blink|open|angry))$/.test(p.name)), dirs: [0], anims: { look: { n: 3, fps: 6, loop: false, dirs: [0], pose: (i) => { const f = only(["blink", "open", "angry"][i]); return { face_blink: f.face_blink, face_open: f.face_open, face_angry: f.face_angry }; } } } }; });

const model = (name, [w, d, h], build, o = {}) => { const parts = [], part = (n, q) => { const p = new Part(n, q); parts.push(p); return p; }; build(part, w / 2 - 0.5, d / 2 - 0.5); return { name, w, d, h, anchor: [w / 2, d / 2], parts, box: [0, 0, 0], ...o }; };
const turning = (n, ...names) => ({ zoom: 2, dirs: [0], anims: { idle: { n, fps: 12, loop: true, dirs: [0], pose: (i) => Object.fromEntries(names.map((p) => [p, { rz: (i * 360) / n }])) } } });
export const PARTS = [
  // 1. The heart of the graphics card: a little card with its own fan
  model("evo_part_1", [44, 44, 40], (part, C) => {
    const o = { pivot: [C, C, 18] }, p = part("it", o), g = part("lit", { ...o, glow: 0.8 });
    p.box(4, 19, 10, 36, 4, 22, R.board, { cut: 1, m: 2 }).fill(8, 19, 5, 24, 3, 5, (x) => (x % 2 ? R.gold[3] : null)).box(3, 18, 5, 2, 6, 29, R.steel, { m: 3 }).box(8, 22, 12, 28, 4, 18, R.dark, { cut: 1, m: 3 }).box(8, 15, 12, 28, 4, 18, R.dark, { cut: 1, m: 2 });
    for (const y of [26, 14]) { p.cyl("y", 21.5, y, 21, 8, 1, R.steel, { hole: 6.4, m: 3 }); g.cyl("y", 21.5, y, 21, 6, 1, R.green, { f: (k, a, b, e) => (e < 1.8 ? W : ((Math.atan2(b, a) / TAU) * 6 + e * 0.16 + 6) % 1 < 0.55 ? "#4dffb8" : "#0a5a48") }); }
    g.fill(8, 26, 13, 2, 1, 2, "#ff4a6a").fill(34, 26, 13, 2, 1, 2, "#3fc3ff").fill(8, 20, 31, 28, 2, 1, "#8affd0");
  }, turning(12, "it", "lit")),
  // 2. A memory module with a heat spreader and a light bar
  model("evo_part_2", [48, 48, 34], (part, C) => {
    const o = { pivot: [C, C, 15] }, p = part("it", o), g = part("lit", { ...o, glow: 0.45 });
    p.fill(3, 22, 3, 42, 3, 4, (x) => (x % 3 && x !== 20 ? R.gold[3] : null)).box(3, 22, 6, 42, 3, 16, R.board, { cut: 0 }).box(5, 20, 9, 38, 7, 14, R.purple, { cut: 1, m: 2 }).box(8, 19, 11, 32, 9, 9, R.dark, { cut: 1, m: 3 });
    g.fill(5, 21, 23, 38, 5, 4, (x, y, z, i, j, k) => ["#f020a8", "#8a3cff", "#2a78ff", "#18d8e8"][floor(i / 9.6)]);
    for (const y of [27, 19]) for (let k = 0; k < 4; k++) g.fill(11 + k * 7, y, 13, 5, 1, 5, ["#f020a8", "#8a3cff", "#2a78ff", "#18d8e8"][k]);
  }, turning(12, "it", "lit")),
  // 3. The core of the processor, burning inside a copper cage
  model("evo_part_3", [44, 44, 44], (part, C) => {
    const o = { pivot: [C, C, 21] }, g = part("lit", { ...o, glow: 0.4 }), p = part("it", o), q = part("ring", { pivot: [C, C, 21] });
    g.box(14, 14, 14, 16, 16, 16, R.orange, { cut: 2, m: 2, grain: 0.12 }); for (const [a, b] of [[17, 17], [25, 20], [19, 26]]) g.fill(a, 29, b, 2, 1, 2, W).fill(29, a, b, 1, 2, 2, W).fill(a, 14, b, 2, 1, 2, W).fill(14, a, b, 1, 2, 2, W);
    for (const x of [11, 31]) for (const y of [11, 31]) p.box(x, y, 10, 3, 3, 24, R.copper, { m: 2 }); for (const z of [9, 32]) for (const k of [11, 31]) p.box(11, k, z, 23, 3, 3, R.copper, { m: 3 }).box(k, 11, z, 3, 23, 3, R.copper, { m: 3 });
    for (let i = 0; i < 120; i++) { const a = (i / 120) * TAU; q.fill(round(C + cos(a) * 19), round(C + sin(a) * 19), 20, 2, 2, 3, floor(i / 10) % 2 ? R.gold[3] : R.dark[3]); }
  }, { zoom: 2, dirs: [0], anims: { idle: { n: 12, fps: 12, loop: true, dirs: [0], pose: (i) => ({ it: { rz: i * 7.5 }, lit: { rz: i * 7.5 }, ring: { rz: -i * 5, rx: 14 } }) } } }),
  // 4. The root key: it opens everything
  model("evo_part_4", [40, 40, 50], (part, C) => {
    const o = { pivot: [C, C, 24] }, p = part("it", o), g = part("lit", { ...o, glow: 0.85 });
    p.cyl("y", 19, 17, 36, 11, 5, R.gold, { hole: 6, m: 2 }).box(17, 17, 4, 5, 5, 23, R.gold, { cut: 1, m: 2 }).box(22, 17, 5, 7, 5, 4, R.gold, { m: 2 }).box(22, 17, 11, 5, 5, 3, R.gold, { m: 2 }).box(22, 17, 16, 8, 5, 3, R.gold, { m: 2 }).box(14, 16, 24, 11, 7, 3, R.steel, { m: 3 });
    g.cyl("y", 19, 18, 36, 5.4, 3, R.green, { f: (k, a, b, e) => (e < 2 ? W : e < 3.8 ? "#8dff5a" : "#2a9a2a") }); for (const y of [22, 16]) g.fill(19, y, 6, 1, 1, 17, "#b8ff7a").fill(20, y, 12, 1, 1, 1, "#b8ff7a").fill(18, y, 18, 1, 1, 1, "#b8ff7a");
  }, turning(12, "it", "lit")),
  // 5. The last clean backup: a crystal in a ring of polished platters
  model("evo_part_5", [52, 52, 50], (part, C) => {
    const g = part("lit", { pivot: [C, C, 24], glow: 0.4 }), a = part("ring_a", { pivot: [C, C, 24] }), b = part("ring_b", { pivot: [C, C, 24] });
    for (let z = 6; z < 43; z++) { const r = z < 18 ? (z - 5) * 0.72 : (43 - z) * 0.37; for (let i = -10; i <= 10; i++) for (let j = -10; j <= 10; j++) if (abs(i) + abs(j) < r) { const c = ["#8a1fd0", "#2a6cf0", "#e0289c", "#ff5ad2"][(i > 0 ? 1 : 0) + (j > 0 ? 2 : 0)]; g.set(C + i, C + j, z, i === 0 || j === 0 ? "#ffd0f4" : (z + i) % 9 === 0 ? "#58c8ff" : c); } }
    for (let i = 0; i < 150; i++) { const q = (i / 150) * TAU; a.fill(round(C + cos(q) * 22), round(C + sin(q) * 22), 23, 2, 2, 2, i % 25 < 3 ? "#ff5ad2" : R.steel[4]); b.fill(round(C + cos(q) * 17), 25, round(24 + sin(q) * 17), 2, 2, 2, i % 25 < 3 ? "#5affff" : R.gold[3]); }
  }, { zoom: 2, dirs: [0], anims: { idle: { n: 12, fps: 12, loop: true, dirs: [0], pose: (i) => ({ lit: { rz: i * 7.5 }, ring_a: { rz: i * 5, rx: 18 }, ring_b: { rz: i * 15 } }) } } }),
];
// The platform: a dark disc with runes of light that run around it. Magenta takes on the color of the new form
export const PAD = model("evo_pad", [128, 128, 9], (part, C) => {
  const p = part("disc"), g = part("runes", { pivot: [C, C, 4], glow: 0.9 }), s = part("rim", { glow: 0.7 });
  p.cyl("z", 63, 63, 0, 60, 4, R.dark, { m: 3, hole: 30 }).cyl("z", 63, 63, 4, 57, 1, R.dark, { m: 2, hole: 33 }).cyl("z", 63, 63, 0, 28, 5, R.dark, { m: 3, hole: 20 });
  s.cyl("z", 63, 63, 5, 58.6, 1, R.white, { hole: 57.2, f: () => "#ff00ff" }).cyl("z", 63, 63, 5, 33.4, 1, R.white, { hole: 32, f: () => "#ff00ff" }).cyl("z", 63, 63, 5, 27, 1, R.white, { hole: 25.6, f: () => "#c000c0" });
  const glyph = [["xxxx", "x..x", "x..x", "x..x", "x..x", "xxxx"], ["..x.", ".xx.", "..x.", "..x.", "..x.", ".xxx"]];
  for (let k = 0; k < 12; k++) { const a = (k / 12) * TAU, ca = cos(a), sa = sin(a); glyph[k % 2].forEach((row, j) => [...row].forEach((ch, i) => { if (ch !== "x") return; for (let u = 0; u < 2.2; u += 0.5) for (let v = 0; v < 2.2; v += 0.5) { const r = 39.5 + j * 2.2 + v, t = (i - 1.5) * 2.2 + u; g.set(round(63 + ca * r - sa * t), round(63 + sa * r + ca * t), 5, "#ff00ff"); } })); }
}, { dirs: [45], anims: { idle: { n: 8, fps: 10, loop: true, dirs: [45], pose: (i) => ({ runes: { rz: (i * 60) / 8 } }) } } });
