/* Byte and his evolutions: a living computer with sneakers, gloves and the AV Gun. */
import { Part, R, INK, sin, cos, PI, round, max } from "./vox.mjs";

const W = 48, D = 48, H = 60, FORWARD = -1, CX = 23.5, CY = 23; // x is mirrored around CX
export const FORMS = [
  { id: "byte", w: 20, d: 14, h: 16, kase: R.lav, trim: R.blue, screen: ["#0a2f9a", "#1560e0", "#2f9bff"], shoe: R.blue, glow: "#8ff6ff", leg: 7, arm: 3 },
  { id: "kilobyte", w: 22, d: 15, h: 17, kase: R.teal, trim: R.gold, screen: ["#04443a", "#0a8a64", "#2fd68c"], shoe: R.green, glow: "#a8ffc0", leg: 8, arm: 4 },
  { id: "megabyte", w: 22, d: 16, h: 19, kase: R.purple, trim: R.pink, screen: ["#5a0a6e", "#a81cb0", "#f04fd0"], shoe: R.pink, glow: "#ffb0f4", leg: 9, arm: 4 },
  { id: "gigabyte", w: 24, d: 17, h: 19, kase: R.copper, trim: R.steel, screen: ["#8a2408", "#e05014", "#ffa030"], shoe: R.red, glow: "#ffd868", leg: 10, arm: 5 },
  { id: "gigabyte_plus", w: 24, d: 17, h: 20, kase: R.dark, trim: R.orange, screen: ["#7a1010", "#e03018", "#ff8a28"], shoe: R.orange, glow: "#ffc24a", leg: 10, arm: 5 },
  { id: "terabyte", w: 25, d: 18, h: 21, kase: R.white, trim: R.gold, screen: ["#0d2aa0", "#1f6cf0", "#58c8ff"], shoe: R.gold, glow: "#fff6c8", leg: 11, arm: 5 },
];
export function hero(F) {
  const x0 = round(CX - F.w / 2 + 0.5), y0 = round(CY - F.d / 2), z0 = F.leg, front = y0 + F.d - 1, top = z0 + F.h - 1, parts = [];
  const part = (name, o) => { const p = new Part(name, o); parts.push(p); return p; };
  const hipZ = F.leg + 1, neck = [CX, CY, z0];
  // Legs with chunky sneakers
  for (const [name, s] of [["leg_l", -1], ["leg_r", 1]]) {
    const x = CX + s * 5, p = part(name, { pivot: [x, CY, hipZ] }), a = round(x - 1.5);
    p.box(a, CY - 1, 3, 4, 4, hipZ - 1, R.navy, { cut: 1 });
    const q = round(x - 3);
    p.box(q, CY - 3, 0, 7, 11, 2, R.white, { cut: 1, m: 3 }).box(q, CY - 3, 1, 7, 9, 4, F.shoe, { cut: 1 }).box(q + 1, CY + 5, 1, 5, 3, 3, R.white, { cut: 1, m: 3 });
    p.fill(q + 2, CY + 3, 4, 3, 2, 1, "#ffffff");
    if (F.leg > 8) p.box(a - 1, CY - 2, 5, 6, 6, 3, F.trim, { cut: 1 });
  }
  // The case
  const b = part("body", { pivot: neck });
  b.box(x0, y0, z0, F.w, F.d, F.h, F.kase, { cut: 2 });
  b.box(x0 + 2, y0 - 3, z0 + 2, F.w - 4, 4, F.h - 5, F.kase, { cut: 2, m: 1 }); // tube at the back
  for (let k = 0; k < 4; k++) b.fill(x0 + 5, y0 - 3, z0 + 4 + k * 2, F.w - 10, 1, 1, F.kase[0]); // vents
  b.fill(x0 + 2, front, z0 + 2, F.w - 4, 1, F.h - 4, F.kase[0]);
  b.fill(x0 + 3, front, z0 + 3, F.w - 6, 1, F.h - 6, null);
  for (const [k, c] of [[0, "#5cf06a"], [2, "#ffe052"]]) b.set(x0 + F.w - 4 - k, front, z0 + 1, c);
  b.fill(x0 - 0, CY - 3, z0 + 4, 1, 6, 5, F.kase[1]).fill(x0 + F.w - 1, CY - 3, z0 + 4, 1, 6, 5, F.kase[1]);
  // The screen with the face, always lit
  const s = part("screen", { on: "body", glow: 0.35 }), sx = x0 + 3, sw = F.w - 6, sh = F.h - 6, sz = z0 + 3;
  s.fill(sx, front - 1, sz, sw, 1, sh, (x, y, z, i, j, k) => F.screen[k > sh * 0.66 ? 2 : k > sh * 0.3 ? 1 : 0]);
  const eyes = (p, kind) => {
    const ez = sz + round(sh * 0.36), eh = 5, L = round(CX - 5.5), Rr = round(CX + 2.5);
    for (const x of [L, Rr]) {
      if (kind === "open") { p.fill(x, front, ez, 4, 1, eh, "#ffffff").fill(x + (x === L ? 2 : 1), front, ez + 1, 2, 1, 3, INK).set(x + (x === L ? 2 : 1), front, ez + 3, "#b5f2ff"); }
      if (kind === "blink") p.fill(x, front, ez + 1, 4, 1, 1, "#ffffff");
      if (kind === "happy") p.fill(x, front, ez + 2, 1, 1, 2, "#ffffff").fill(x + 3, front, ez + 2, 1, 1, 2, "#ffffff").fill(x + 1, front, ez + 4, 2, 1, 1, "#ffffff");
      if (kind === "angry") { p.fill(x, front, ez, 4, 1, eh - 1, "#ffffff").fill(x + (x === L ? 2 : 1), front, ez + 1, 2, 1, 2, INK); for (let k = 0; k < 4; k++) p.set(x + k, front, ez + eh - 1 - (x === L ? (k > 1 ? 1 : 0) : k < 2 ? 1 : 0), INK); }
      if (kind === "hurt") for (let k = 0; k < 4; k++) p.set(x + k, front, ez + k, "#ffffff").set(x + 3 - k, front, ez + k, "#ffffff");
    }
    const mz = sz + 1, mx = round(CX);
    if (kind === "open" || kind === "blink") p.fill(mx - 1, front, mz, 3, 1, 1, INK).set(mx - 2, front, mz + 1, INK).set(mx + 2, front, mz + 1, INK);
    if (kind === "happy" || kind === "angry") p.fill(mx - 2, front, mz, 5, 1, 2, INK).fill(mx - 1, front, mz, 3, 1, 1, "#ff5a6e");
    if (kind === "hurt") p.fill(mx - 1, front, mz, 3, 1, 2, INK);
    if (kind === "sad") { // its own little blue screen: :(
      p.fill(sx, front, sz, sw, 1, sh, "#1068e8"); for (const x of [mx - 4, mx + 3]) p.fill(x, front, ez + 1, 2, 1, 3, "#ffffff");
      p.fill(mx - 2, front, mz + 2, 5, 1, 1, "#ffffff").set(mx - 3, front, mz + 1, "#ffffff").set(mx + 3, front, mz + 1, "#ffffff");
    }
  };
  for (const kind of ["open", "blink", "happy", "angry", "hurt", "sad"]) eyes(part(`face_${kind}`, { on: "body", glow: 0.5, hidden: kind !== "open" }), kind);
  extras(F, part, { x0, y0, z0, front, top });
  // Arms. The right one holds the AV Gun
  const shZ = z0 + 6, aw = F.arm;
  const al = part("arm_l", { pivot: [x0 - 1, CY, shZ + 2] });
  al.box(x0 - aw, CY - 2, shZ - 4, aw, 4, 7, R.navy, { cut: 1 }).ball(x0 - aw / 2 - 0.5, CY, shZ - 6, 2.6, 2.6, 2.6, R.white, { m: 2 });
  const ar = part("arm_r", { pivot: [x0 + F.w, CY, shZ + 2] }), gx = x0 + F.w + 1;
  ar.box(x0 + F.w, CY - 2, shZ - 1, aw, 4, 4, R.navy, { cut: 1 }).box(x0 + F.w, CY + 1, shZ - 2, aw, 6, 4, R.navy, { cut: 1 }).ball(gx + 1, CY + 8, shZ - 1, 2.8, 2.8, 2.8, R.white);
  const g = part("gun", { on: "arm_r", metal: 1 });
  g.box(gx - 1, CY + 5, shZ + 1, 5, 11, 5, R.steel, { cut: 1 }).box(gx, CY + 3, shZ + 2, 3, 4, 6, R.steel, { m: 3 }).cyl("y", gx + 1, CY + 16, shZ + 3, 3, 1, F.trim);
  const gl = part("gun_glow", { on: "arm_r", glow: 0.5 });
  gl.fill(gx - 2, CY + 7, shZ + 3, 7, 6, 2, "#ff00ff").cyl("y", gx + 1, CY + 17, shZ + 3, 3, 2, R.white, { f: (k, a, b, e) => (e > 2.2 ? "#c000c0" : "#ff00ff") }); // magenta = the weapon's color, filled in by the game
  return { name: F.id, w: W, d: D, h: H, anchor: [CX + 0.5, CY + 0.5], parts, anims: anims(F) };
}
// What makes each form recognizable
function extras(F, part, { x0, y0, z0, front, top }) {
  const p = part("gear", { on: "body" }), g = part("gear_glow", { on: "body", glow: 0.5 }), k = F.kase, t = F.trim, glow = { f: () => F.glow }, right = x0 + F.w - 1, bar = (x, y, z, w, d, h) => g.fill(x, y, z, w, d, h, F.glow);
  if (F.id === "byte") {
    p.line(CX + 4.5, CY, top + 1, CX + 5.5, CY, top + 5, R.steel[2]).box(x0 + 3, y0 + 3, top + 1, 7, 6, 2, k, { cut: 1 });
    g.ball(CX + 5.5, CY, top + 7, 2, 2, 2, R.cyan, glow);
  }
  if (F.id === "kilobyte") { // two antennas, headphones and a floppy in the drive
    p.sym(CX); p.line(CX + 6.5, CY, top + 1, CX + 9.5, CY, top + 6, R.steel[2]).box(right + 1, CY - 3, z0 + 6, 2, 7, 7, t, { cut: 1 }).fill(CX + 0.5, CY - 1, top + 1, 11, 3, 1, t[1]).fill(right, CY - 1, z0 + 12, 2, 3, F.h - 11, t[2]);
    p.sym(null); p.box(round(CX) - 5, y0 + 4, top + 1, 11, 7, 2, k, { cut: 1, m: 3 }).fill(round(CX) - 3, y0 + 10, top + 1, 7, 1, 1, R.navy[1]);
    g.sym(CX); g.ball(CX + 10, CY, top + 7, 1.6, 1.6, 1.6, R.green, glow); bar(right + 2, CY - 1, z0 + 8, 1, 3, 3);
  }
  if (F.id === "megabyte") { // cooling fan on top, energy fins on the back, shoulder pads
    p.cyl("z", round(CX), CY - 1, top + 1, 7, 3, R.steel, { hole: 5 }).fill(round(CX) - 5, CY - 1, top + 2, 11, 1, 1, t[3]).fill(round(CX), CY - 6, top + 2, 1, 11, 1, t[3]).ball(round(CX), CY - 1, top + 2, 2, 2, 2, t);
    p.sym(CX); p.box(right + 1, CY - 4, z0 + 10, 5, 8, 4, t, { cut: 2 });
    for (let i = 0; i < 3; i++) p.box(CX + 3.5 + i * 3, y0 - 5, z0 + 5 + i * 2, 2, 4, 12 - i * 2, t, { cut: 1, m: 2 });
    g.sym(CX); for (let i = 0; i < 3; i++) bar(CX + 3.5 + i * 3, y0 - 6, z0 + 6 + i * 2, 1, 1, 11 - i * 2); bar(right + 2, CY - 1, z0 + 14, 3, 2, 1);
  }
  if (F.id === "gigabyte") { // heavy steel armor, heat sink on top, chest lights
    for (let i = 0; i < 7; i++) p.box(round(CX) - 9 + i * 3, y0 + 2, top + 1, 1, 12, 5, R.steel, { cut: 0, m: 2 + (i % 2) });
    p.sym(CX); p.box(right + 1, CY - 5, z0 + 9, 6, 10, 6, t, { cut: 2, m: 3 }).box(right - 2, front - 1, z0, 4, 3, F.h - 2, t, { cut: 1 }).box(CX + 4.5, y0 - 6, z0 + 2, 5, 4, 14, t, { cut: 1, m: 1 });
    g.sym(CX); bar(right + 3, CY + 4, z0 + 11, 2, 1, 2); for (let i = 0; i < 3; i++) bar(right, front + 2, z0 + 2 + i * 4, 1, 1, 2); bar(CX + 6.5, y0 - 7, z0 + 4, 1, 1, 10);
  }
  if (F.id === "gigabyte_plus") { // black and orange, horns, exhausts, burning seams
    p.sym(CX); p.box(right + 1, CY - 5, z0 + 9, 6, 11, 7, k, { cut: 2, m: 3 }).line(CX + 8.5, CY, top + 1, CX + 11.5, CY, top + 5, t, 1).line(CX + 11.5, CY, top + 5, CX + 10.5, CY, top + 9, t[3]).cyl("z", round(CX + 6.5), y0 - 4, z0 + 4, 2.6, 18, R.steel, { m: 1 }).box(right - 2, front - 1, z0, 4, 3, F.h - 1, k, { cut: 1, m: 3 });
    for (let i = 0; i < 4; i++) p.box(CX + 0.5 + i * 2, y0 + 3, top + 1, 1, 10 - i, 4 - i, t, { cut: 0 });
    g.sym(CX); g.cyl("z", round(CX + 6.5), y0 - 4, z0 + 22, 1.6, 2, R.orange, glow); bar(right + 2, CY - 4, z0 + 16, 4, 1, 1); bar(right + 2, CY + 5, z0 + 11, 4, 1, 1); bar(right, front + 2, z0 + 2, 1, 1, F.h - 6); bar(x0, CY - 5, z0 + 2, 1, 1, 14);
  }
  if (F.id === "terabyte") { // white and gold, crown, wings of light
    for (let i = 0; i < 16; i++) { const a = (i / 16) * PI * 2, x = CX + 0.5 + cos(a) * 7, y = CY + sin(a) * 6; p.fill(round(x), round(y), top + 1, 2, 2, i % 2 ? 3 : 6, (X, Y, Z, I, J, q) => t[q > 3 ? 4 : q > 0 ? 3 : 2]); }
    p.sym(CX); p.box(right + 1, CY - 5, z0 + 10, 6, 11, 6, k, { cut: 2, m: 2 }).box(right + 1, CY - 5, z0 + 9, 6, 11, 2, t, { cut: 1 }).box(right - 2, front - 1, z0, 4, 3, F.h - 1, t, { cut: 1 });
    g.sym(CX); for (let i = 0; i < 6; i++) g.line(CX + 4, y0 - 4, z0 + 9, CX + 21 - i * 1.6, y0 - 7, z0 + 27 - i * 5, i % 2 ? "#ffffff" : F.glow, 0).line(CX + 4, y0 - 4, z0 + 8, CX + 20 - i * 1.6, y0 - 7, z0 + 26 - i * 5, "#9fe8ff", 0);
    bar(right + 3, CY + 5, z0 + 12, 2, 1, 2); g.ball(CX + 0.5, CY + 6, top + 4, 1.6, 1.6, 1.6, R.cyan, { f: () => "#6cf0ff" });
  }
}
const faces = ["open", "blink", "happy", "angry", "hurt", "sad"];
const face = (kind) => Object.fromEntries(faces.map((k) => [`face_${k}`, { visible: k === kind ? 1 : 0 }]));
function anims(F) {
  const TAU = PI * 2, S = (a) => sin(a * TAU), C = (a) => cos(a * TAU), up = (z, o = {}) => ({ body: { z, ...o }, arm_l: { z }, arm_r: { z } });
  // Feet land in front, slide back under the body and swing forward through the air
  const gait = (t, reach, lift) => { const foot = (u) => { u = ((u % 1) + 1) % 1; const air = u > 0.5, k = air ? (u - 0.5) * 2 : u * 2; return { rx: (air ? -reach + 2 * reach * k : reach - 2 * reach * k) * FORWARD, z: air ? sin(k * PI) * lift : 0 }; }; return { leg_r: foot(t), leg_l: foot(t + 0.5) }; };
  const run = (t, i, o = {}) => { const b = [0, -1, 1, 2, 0, -1, 1, 2][i]; return { ...gait(t, 42, 4), body: { z: b, rx: 7, ry: S(t) * 3 }, arm_l: { z: b, rx: C(t) * 42 * FORWARD }, arm_r: { z: b, rx: C(t) * 8 }, ...o }; };
  const kick = [0, -3, -1];
  return {
    idle: { n: 6, fps: 6, loop: true, pose: (i, t) => { const z = -round(0.5 - C(t) * 0.5); return { ...face(i === 4 ? "blink" : "open"), body: { z }, arm_l: { z, ry: 4 }, arm_r: { z } }; } },
    walk: { n: 8, fps: 10, loop: true, pose: (i, t) => { const b = [0, 0, 1, 1, 0, 0, 1, 1][i]; return { ...face("open"), ...gait(t, 24, 2), body: { z: b, ry: S(t) * 2 }, arm_l: { z: b, rx: C(t) * 22 * FORWARD }, arm_r: { z: b } }; } },
    run: { n: 8, fps: 14, loop: true, pose: (i, t) => ({ ...face("open"), ...run(t, i) }) },
    jump: { n: 2, fps: 10, pose: (i) => ({ ...face("happy"), ...up(i), leg_l: { rx: 34 * FORWARD, z: 3 }, leg_r: { rx: -28 * FORWARD, z: 2 }, arm_l: { z: 1, ry: 60 + i * 15 } }) },
    fall: { n: 2, fps: 8, loop: true, pose: (i) => ({ ...face("open"), ...up(1), leg_l: { rx: 14 + i * 8, z: 1 }, leg_r: { rx: -14 - i * 8, z: 1 }, arm_l: { z: 2, ry: 95 + i * 20 } }) },
    land: { n: 2, fps: 14, pose: (i) => ({ ...face("blink"), ...up(i ? -2 : -4), leg_l: { ry: 12 - i * 6 }, leg_r: { ry: -12 + i * 6 }, arm_l: { z: -3 + i, ry: 40 - i * 20 } }) },
    shoot: { n: 3, fps: 16, pose: (i) => ({ ...face("angry"), body: { rx: -kick[i] }, arm_r: { y: kick[i], rx: kick[i] * 3 }, arm_l: { ry: 14 }, leg_l: { rx: -8 * FORWARD } }) },
    run_shoot: { n: 8, fps: 14, loop: true, pose: (i, t) => { const p = run(t, i); return { ...face("angry"), ...p, arm_r: { ...p.arm_r, y: [0, -3, -1, 0, 0, -3, -1, 0][i] } }; } },
    jump_shoot: { n: 2, fps: 12, loop: true, pose: (i) => ({ ...face("angry"), ...up(1), leg_l: { rx: 30 * FORWARD, z: 3 }, leg_r: { rx: -20 * FORWARD, z: 2 }, arm_r: { z: 1, y: i ? -3 : 0 }, arm_l: { z: 1, ry: 50 } }) },
    swap: { n: 4, fps: 12, pose: (i) => ({ ...face("happy"), arm_r: { rx: [-30, -75, -75, -30][i], z: [0, 1, 1, 0][i] }, arm_l: { rx: [-20, -50, -60, -20][i] } }) },
    hurt: { n: 2, fps: 8, pose: (i) => ({ ...face("hurt"), ...up(1 - i), body: { rx: -14 + i * 6, z: 1 }, leg_l: { rx: 26 * FORWARD }, leg_r: { rx: 14 * FORWARD }, arm_l: { ry: 80, z: 1 }, arm_r: { ry: -30 } }) },
    dash: { n: 2, fps: 12, loop: true, pose: (i) => ({ ...face("angry"), body: { rx: 20, z: 1 + i }, arm_l: { rx: -70 * FORWARD, z: 1 }, arm_r: { z: 1, y: 2 }, leg_l: { rx: -62 * FORWARD, z: 3 }, leg_r: { rx: -44 * FORWARD, z: 3 } }) },
    slam: { n: 2, fps: 12, loop: true, pose: (i) => ({ ...face("angry"), ...up(2 - i), leg_l: { z: 3, ry: 16 }, leg_r: { z: 3, ry: -16 }, arm_l: { z: 3, ry: 150 }, arm_r: { z: 3, rx: 40 } }) },
    collect: { n: 6, fps: 10, dirs: 1, pose: (i) => { const z = [-2, 1, 3, 3, 1, 0][i]; return { ...face("happy"), ...up(z), arm_l: { z, ry: [20, 90, 150, 165, 150, 60][i] }, leg_l: { z: max(0, z - 1) }, leg_r: { z: max(0, z - 1) } }; } },
    celebrate: { n: 8, fps: 10, loop: true, dirs: 1, pose: (i, t) => { const z = [0, 2, 4, 5, 4, 2, 0, -1][i], q = max(0, z); return { ...face(i === 7 ? "blink" : "happy"), body: { z, ry: S(t) * 8 }, arm_l: { z, ry: 150 + S(t * 2) * 25 }, arm_r: { z, ry: -110 + S(t * 2) * 25 }, leg_l: { z: q, ry: z > 1 ? 18 : 0 }, leg_r: { z: q, ry: z > 1 ? -18 : 0 } }; } },
    evolve: { n: 6, fps: 10, loop: true, dirs: 1, pose: (i, t) => ({ ...face(i % 3 === 2 ? "blink" : "happy"), body: { z: 3 + round(S(t)), rx: -8 }, arm_l: { z: 3, ry: 100 + i * 4 }, arm_r: { z: 3, ry: -80 - i * 4 }, leg_l: { z: 3, ry: 8 }, leg_r: { z: 3, ry: -8 } }) },
    talk: { n: 4, fps: 7, loop: true, dirs: 1, pose: (i) => ({ ...face(i % 2 ? "happy" : "open"), body: { ry: [0, 3, 0, -3][i] }, arm_l: { ry: [10, 45, 60, 30][i], rx: -20 } }) },
    sleep: { n: 4, fps: 3, loop: true, dirs: 1, pose: (i) => ({ ...face("blink"), ...up(-[3, 2, 2, 3][i], { ry: 6 }), arm_l: { z: -3, ry: 8 } }) },
    die: { n: 8, fps: 9, dirs: 1, pose: (i) => { const z = [2, 4, 3, 0, -3, -5, -6, -6][i], a = i < 3 ? 0 : (i - 2) * 6; return { ...face(i < 3 ? "hurt" : "sad"), body: { z, ry: a > 24 ? 14 : a / 2, rx: -a / 3 }, arm_l: { z, ry: [90, 130, 110, 80, 60, 50, 60, 55][i] }, arm_r: { z, ry: -[60, 90, 80, 70, 60, 50, 60, 55][i] }, leg_l: { ry: a * 1.6, z: i < 3 ? z : 0 }, leg_r: { ry: -a * 1.6, z: i < 3 ? z : 0 } }; } },
  };
}
export const HEROES = FORMS.map(hero);
