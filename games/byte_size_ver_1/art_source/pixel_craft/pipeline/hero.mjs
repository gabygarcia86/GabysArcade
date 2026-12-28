/* Byte and the four evolutions: a living monitor with sneakers, gloves and the AV Gun. */
import { Img, R, INK, mix } from "./px.mjs";

const W = 60, H = 50, FOOT = 45, CX = 24;

export const FORMS = [
  { name: "byte", w: 18, h: 15, side: 5, kase: R.lav, screen: R.blue, shoe: R.blue, glow: "#6cf0ff", leg: 7 },
  { name: "kilobyte", w: 19, h: 16, side: 5, kase: R.teal, screen: ["#04302c", "#075a4c", "#0d8a66", "#2cc88a", "#b8ffdc"], shoe: R.green, glow: "#86ffb4", leg: 7 },
  { name: "megabyte", w: 20, h: 17, side: 6, kase: R.purple, screen: ["#3a0a4e", "#6c148c", "#b426c0", "#f060d8", "#ffd0f8"], shoe: R.pink, glow: "#ff9cf0", leg: 7 },
  { name: "gigabyte", w: 21, h: 17, side: 6, kase: R.copper, screen: ["#4a1404", "#9a2c08", "#e8621a", "#ffa63a", "#ffeaa0"], shoe: R.red, glow: "#ffd868", leg: 7 },
  { name: "terabyte", w: 22, h: 18, side: 6, kase: R.white, screen: ["#0a1a5e", "#1538b8", "#2a78f8", "#5cd0ff", "#e8ffff"], shoe: R.gold, glow: "#fff6c8", leg: 7 },
];

const SHOE = ["..ddd....", ".dmmmwl..", ".mmmmwlw.", "mmmmmwwww", "wwwwwwwww"];

// far: the shoe on the other side of the body, one shade darker
function shoe(im, x, y, a, ramp, far) {
  const s = new Img(24, 24);
  s.rows(8, 10, SHOE, far ? { d: ramp[0], m: ramp[1], l: ramp[3], w: R.white[2] } : { d: ramp[1], m: ramp[2], l: ramp[4], w: "#f4f6ff" });
  s.rect(8, 14, 9, 1, R.white[far ? 0 : 1]);
  im.blit(s.rot(a, 11, 12), Math.round(x) - 11, Math.round(y) - 14);
}

function gun(F, flash) {
  const g = new Img(24, 14), s = R.steel;
  g.rect(1, 4, 11, 5, s[2]).rect(1, 4, 11, 1, s[4]).rect(1, 8, 11, 1, s[1]).rect(3, 2, 5, 2, s[3]).rect(3, 2, 5, 1, s[4]);
  g.rect(3, 6, 6, 2, R.navy[1]).set(4, 6, F.glow).set(6, 6, F.glow).set(8, 6, F.glow);
  g.rect(11, 2, 3, 9, s[3]).rect(11, 2, 1, 9, s[4]).rect(13, 2, 1, 9, s[1]);
  g.rect(14, 3, 3, 7, flash ? "#ffffff" : F.screen[3]).rect(16, 3, 1, 7, flash ? "#ffffff" : F.screen[4]);
  return g;
}
const glove = (im, x, y) => im.ball(x, y, 3, 3, R.white, { bias: 0.15 });

function headParts(F, P) {
  const im = new Img(W, H), k = F.kase, x = Math.round(CX - F.w / 2 + 2 + P.hx), y = Math.round(FOOT - F.leg - F.h + P.hy);
  const T = R.steel;
  // Things on top of the case
  if (F.name === "byte") im.box(x + 3, y - 3, 8, 3, R.lav, 3).rect(x + 1, y - 2, 2, 2, k[0]);
  if (F.name === "kilobyte") {
    im.box(x + 2, y - 5, 12, 5, R.green, 1);
    for (let i = 0; i < 3; i++) im.rect(x + 3 + i * 4, y - 4, 2, 2, INK);
    im.rect(x + 3, y - 1, 10, 1, R.gold[3]);
  }
  if (F.name === "megabyte") {
    ["#ff4a6a", "#ffb02e", "#5cf06a", "#3fc3ff", "#b478f4"].forEach((c, i) => im.rect(x + 1 + i * 3, y - 4 + Math.abs(i - 2), 3, 4 - Math.abs(i - 2), c));
    im.rect(x, y - 1, 17, 1, k[0]);
  }
  if (F.name === "gigabyte") for (let i = 0; i < 6; i++) im.rect(x + 1 + i * 3, y - 5 + (i % 2), 2, 5, i % 2 ? T[2] : T[3]).set(x + 1 + i * 3, y - 5 + (i % 2), T[4]);
  if (F.name === "terabyte") {
    im.poly([[x + 1, y], [x + 1, y - 6], [x + 5, y - 3], [x + 9, y - 8], [x + 13, y - 3], [x + 17, y - 6], [x + 17, y]], R.gold[3]);
    im.rect(x + 1, y - 2, 17, 1, R.gold[2]).set(x + 9, y - 5, "#ff6a5e").set(x + 9, y - 6, "#ff6a5e").set(x + 2, y - 3, "#6cf0ff").set(x + 16, y - 3, "#6cf0ff");
  }
  // Side panel in perspective
  im.poly([[x - F.side, y + 2], [x, y], [x, y + F.h - 1], [x - F.side, y + F.h - 3]], k[1]);
  im.line(x - F.side, y + 2, x - 1, y, k[3]);
  if (F.name === "megabyte" || F.name === "terabyte") {
    im.ell(x - 3, y + F.h / 2, 2, 4, INK).line(x - 3, y + F.h / 2 - 3, x - 3, y + F.h / 2 + 3, F.glow).line(x - 4, y + F.h / 2, x - 2, y + F.h / 2, F.glow);
  } else for (let i = 0; i < 3; i++) im.line(x - F.side + 1, y + 5 + i * 3, x - 2, y + 4 + i * 3, k[0]);
  // Front bezel
  im.rect(x, y, F.w, F.h, k[3]).rect(x, y, F.w, 1, k[4]).rect(x, y, 1, F.h, k[4]);
  im.rect(x, y + F.h - 1, F.w, 1, k[1]).rect(x + F.w - 1, y + 1, 1, F.h - 1, k[2]);
  const sx = x + 2, sy = y + 2, sw = F.w - 4, sh = F.h - 4;
  im.frame(sx, sy, sw, sh, F.screen[0]);
  im.grad(sx + 1, sy + 1, sw - 2, sh - 2, F.screen, P.off ? 0 : 1.2, P.off ? 0.6 : 3.1);
  if (!P.off) im.line(sx + sw - 3, sy + 1, sx + sw - 2, sy + 2, F.screen[4]).set(sx + sw - 4, sy + 1, F.screen[4]);
  if (P.off && P.bsod) im.rect(sx + 1, sy + 1, sw - 2, sh - 2, "#0f52d6");

  // Face
  const ex = sx + Math.round(sw * 0.2) + (P.look || 0), ey = sy + 2, eg = Math.round(sw * 0.42), eh = Math.round(sh * 0.45) + 1, w = "#ffffff";
  for (const [n, bx] of [[0, ex], [1, ex + eg]]) {
    if (P.eye === "blink") im.rect(bx, ey + eh - 2, 4, 1, INK);
    else if (P.eye === "happy") im.set(bx, ey + 3, w).set(bx + 1, ey + 2, w).set(bx + 2, ey + 2, w).set(bx + 3, ey + 3, w).set(bx, ey + 2, w).set(bx + 3, ey + 2, w).set(bx + 1, ey + 1, w).set(bx + 2, ey + 1, w);
    else if (P.eye === "x") im.line(bx, ey, bx + 3, ey + 3, w).line(bx + 3, ey, bx, ey + 3, w);
    else if (P.eye === "sleep") im.rect(bx, ey + eh - 2, 4, 1, w);
    else if (P.eye === "glow") im.rect(bx - 1, ey - 1, 6, eh + 1, F.glow).rect(bx, ey, 4, eh - 1, w); // only while evolving
    else {
      const wide = P.eye === "wide";
      im.rect(bx, ey - (wide ? 1 : 0), 4, eh + (wide ? 1 : 0), w).rect(bx + (n ? 1 : 2), ey + 1, 2, eh - (wide ? 3 : 1), INK).set(bx + (n ? 1 : 2), ey + 1, wide ? INK : "#b5f2ff");
      if (P.eye === "angry") n ? im.line(bx - 1, ey + 1, bx + 3, ey - 1, INK) : im.line(bx, ey - 1, bx + 4, ey + 1, INK);
    }
  }
  const mx = ex + Math.round(eg / 2) + 1, my = sy + sh - 4;
  if (P.mouth === "open") im.rect(mx - 1, my, 5, 3, INK).rect(mx, my + 2, 3, 1, "#ff4a5e");
  else if (P.mouth === "grit") im.rect(mx - 2, my, 6, 2, w).set(mx - 1, my + 1, INK).set(mx + 1, my + 1, INK).set(mx + 3, my + 1, INK);
  else if (P.mouth === "o") im.rect(mx, my, 3, 3, INK);
  else if (P.mouth === "flat") im.rect(mx - 1, my + 1, 4, 1, INK);
  else im.set(mx - 1, my, INK).rect(mx, my + 1, 3, 1, INK).set(mx + 3, my, INK);
  return { im: P.tilt ? im.skewY(P.tilt, x + F.w / 2) : im, x, y };
}

export function hero(F, P0) {
  const P = { hx: 0, hy: 0, l1: [-3, 0, 0], l2: [4, 0, 0], eye: "open", mouth: "smile", arm: [12, 3, 0], back: [-9, 3], tilt: 0, ...P0 };
  const L = [];
  const midX = CX + P.hx, hipY = FOOT - F.leg + P.hy - 1;
  if (F.name === "terabyte" && !P.nocape) {
    const c = new Img(W, H), s = P.cape ?? 0, top = hipY - 13;
    c.poly([[midX - 3, top], [midX - 10 - s, hipY + 2 - Math.abs(s) * 0.4], [midX - 14 - s * 1.4, FOOT - 1 - Math.abs(s) * 0.9], [midX - 1 - s * 0.6, FOOT - 1 - Math.abs(s) * 0.6], [midX + 3, top + 4]], (x, y) => ((x + (y >> 2)) % 5 === 0 ? "#0f52d6" : "#1538b8"));
    L.push(["cape", c.outline()]);
  }
  const b = new Img(W, H);
  b.limb(midX - 6, hipY - 4, midX + P.back[0], hipY - 5 + P.back[1], 3, R.navy);
  glove(b, midX + P.back[0] - 1, hipY - 4 + P.back[1]);
  L.push(["arm_back", b.outline()]);
  // A foot is [x, y, turn]. While walking also a gait { hip, knee, far }: the hip stays put and the knee bends forward
  const leg = (p, name) => {
    const im = new Img(W, H), fx = midX + p[0], fy = FOOT + p[1], g = p[3];
    if (g) {
      const hx = midX + g.hip, ramp = g.far ? [R.navy[0], R.navy[0], R.navy[1], R.navy[2], R.navy[3]] : R.navy;
      const ax = fx - 2 - S(p[2]) * 2, ay = fy - 4, kx = (hx + ax) / 2 + g.knee, ky = (hipY - 1 + ay) / 2;
      im.limb(hx, hipY - 1, kx, ky, 3, ramp).limb(kx, ky, ax, ay, 3, ramp);
    } else im.limb(midX + (p[0] > 0 ? 2 : -2), hipY - 1, fx - 1, fy - 4, 3, R.navy);
    shoe(im, fx, fy, p[2], F.shoe, g?.far);
    L.push([name, im.outline()]);
  };
  leg(P.l1, "leg_back");
  leg(P.l2, "leg_front");
  const h = headParts(F, P);
  L.push(["head", h.im.outline()]);
  const a = new Img(W, H), [ax, ay, ar] = P.arm, sx = midX + Math.round(F.w / 2) + 1, sy = hipY - 4;
  if (P.nogun) {
    a.limb(sx, sy, sx + ax - 10, sy + ay, 3, R.navy);
    glove(a, sx + ax - 9, sy + ay);
  } else {
    const gx = sx + ax - 13, gy = sy + ay - 8;
    a.limb(sx, sy, gx + 4, gy + 9, 3, R.navy);
    const t = new Img(W, H).blit(gun(F, P.flash), Math.round(gx), Math.round(gy));
    a.blit(t.rot(ar, gx + 5, gy + 7));
    glove(a, gx + 5, gy + 10);
  }
  L.push(["arm_gun", a.outline()]);
  if (P.fx) {
    const f = new Img(W, H);
    P.fx(f, midX, hipY);
    L.push(["effect", f]);
  }
  return L;
}

const S = Math.sin, PI2 = Math.PI * 2;
// The near foot in each of the 8 frames: x, y (up is negative), turn (toes up is negative), knee bend.
// The far foot is half a cycle later. On the ground, a foot moves back by the same distance every frame.
const WALK = [
  [6, -1, -0.3, 0], [3, 0, 0, 1], [0, 0, 0, 0], [-3, 0, 0, 0], // heel down, weight on it, passing, pushing
  [-6, -2, 0.4, 0], [-5, -4, 0.7, 2], [1, -4, 0.15, 3], [6, -3, -0.35, 2], // toe off, lift, swing past, reach
];
const RUN = [
  [9, -1, -0.25, 1], [3, 0, 0, 1], [-3, 0, 0, 0], [-9, -2, 0.5, 0],
  [-10, -4, 0.9, 1], [-4, -5, 0.7, 3], [4, -5, 0.1, 4], [9, -3, -0.35, 3],
];
const RUN_BOB = [-1, 0, -1, -2]; // lowest while the foot carries the weight, highest between two steps
function pose(F, { anim, i, n, t }) {
  const a = t * PI2;
  // One step cycle. A foot lands in front on its heel, slides BACK under the body while it carries the weight
  // and then swings forward through the air. Never the other way round, or Byte walks backwards.
  const stride = (G) => {
    const foot = (k, far) => { const [x, y, r, knee] = G[(i + k) % n]; return [x, y, r, { hip: far ? 1 : -1, knee, far }]; };
    return { l1: foot(n / 2, true), l2: foot(0, false) };
  };
  const swing = Math.cos(a); // 1 when the near foot is in front. The far arm swings with it
  switch (anim) {
    case "idle": return { hy: [0, 0, 1, 1, 0, 0][i], eye: i === 4 ? "blink" : "open", arm: [12, 3 + [0, 0, 1, 1, 0, 0][i], 0], cape: [0, 1, 1, 0, 0, 0][i] };
    case "walk": return { ...stride(WALK), hy: [-1, 0, -1, -2][i % 4], tilt: 0.03, arm: [12, 3 + [0, 1, 0, 0][i % 4], 0.05], back: [-8 + swing * 3, 3 - Math.abs(swing)], cape: 2 + [0, 0, 1, 1][i % 4] };
    case "run": return { ...stride(RUN), hx: 1, hy: RUN_BOB[i % 4], tilt: 0.12, eye: "angry", mouth: "open", arm: [12 - swing, 2 + [0, 1, 1, 0][i % 4], 0.15], back: [-10 + swing * 4, -swing * 2], cape: 5 + [0, 0, 1, 1][i % 4] };
    case "runshoot": return { ...stride(RUN), hx: 1, hy: RUN_BOB[i % 4], tilt: 0.06, eye: "angry", mouth: "open", flash: i % 4 === 0, arm: [i % 4 === 0 ? 11 : 13, 0, 0], back: [-10 + swing * 2, 0], cape: 5 + [0, 0, 1, 1][i % 4] };
    case "jump": return { hy: -1, l1: [-6, -2, 0.7], l2: [5, -5, -0.2], tilt: -0.08, eye: "wide", mouth: "open", arm: [12, 0, -0.25], back: [-10, -4 + i], cape: 2 + i };
    case "fall": return { hy: 0, l1: [-5, -5, 0.3], l2: [6, -2, -0.35], tilt: 0.08, eye: "wide", mouth: "o", arm: [12, 1 - i, -0.1], back: [-10, -7 + i], cape: 6 - i };
    case "land": return { hy: [4, 2][i], l1: [-6, 0, 0], l2: [7, 0, 0], eye: "blink", mouth: "grit", arm: [13, 3, 0.2], back: [-11, 2], cape: 1 };
    case "shoot": return { hx: [-1, 0, 0][i], eye: "angry", mouth: i ? "smile" : "open", flash: i === 0, arm: [[9, 11, 13][i], 0, [-0.2, -0.08, 0][i]], back: [-9, 2], l1: [-5, 0, 0], l2: [6, 0, 0], cape: 1 };
    case "airshoot": return { hy: -1, l1: [-6, -3, 0.6], l2: [5, -4, -0.2], eye: "angry", mouth: "open", flash: i === 0, arm: [i ? 13 : 10, 0, 0], back: [-10, -3], cape: 4 };
    case "switch": return { eye: i === 1 ? "happy" : "open", arm: [8, -6, -1.6 - i * 1.5], back: [-8, 1], fx: (f, x, y) => [[2, -22], [14, -24], [20, -16]].forEach(([u, v], k) => f.set(x + u, y + v + i, k === i ? "#ffffff" : F.glow).set(x + u + 1, y + v + i, F.glow)) };
    case "hurt": return { hx: -2, hy: i, tilt: -0.18, eye: "x", mouth: "grit", l1: [-7, -2, 0.5], l2: [5, -4, -0.6], arm: [9, -4, -0.7], back: [-11, -5], cape: 3 };
    case "death": return [
      { hx: -2, hy: -2, tilt: -0.15, eye: "x", mouth: "o", l1: [-6, -3, 0.4], l2: [6, -4, -0.5], arm: [9, -5, -0.8], back: [-11, -6] },
      { hy: 0, eye: "x", mouth: "flat", arm: [10, 5, 0.6], back: [-9, 5] },
      { hy: 2, tilt: 0.05, eye: "x", mouth: "flat", l1: [-6, 0, 0], l2: [7, 0, 0], arm: [10, 6, 0.9], back: [-10, 6] },
      { hy: 5, tilt: 0.1, off: true, bsod: true, eye: "x", mouth: "flat", l1: [-8, 0, 0], l2: [9, 0, 0], arm: [11, 5, 1.1], back: [-12, 3] },
      { hy: 6, tilt: 0.14, off: true, bsod: true, eye: "sleep", mouth: "flat", l1: [-8, 0, 0], l2: [9, 0, 0], arm: [11, 5, 1.2], back: [-12, 3] },
      { hy: 6, tilt: 0.14, off: true, eye: "sleep", mouth: "flat", l1: [-8, 0, 0], l2: [9, 0, 0], arm: [11, 5, 1.2], back: [-12, 3] },
    ][i];
    case "victory": return { hy: [0, -4, -6, -3][i], eye: "happy", mouth: "open", l1: [-4, [0, -3, -5, -2][i], 0.2], l2: [5, [0, -4, -6, -2][i], -0.2], arm: [8, -13, -1.4], back: [-10, -8 - (i % 2)], cape: i };
    case "slam": return { hy: 3, tilt: 0, eye: "angry", mouth: "grit", l1: [-3, -3, 0], l2: [4, -3, 0], arm: [10, -5, -0.8], back: [-10, -7], cape: 6, fx: (f, x, y) => { for (let k = -2; k <= 2; k++) f.line(x + k * 6, y - 26 + Math.abs(k) * 3 + i * 2, x + k * 6, y - 20 + Math.abs(k) * 3 + i * 2, F.glow); } };
    case "climb": return { nogun: true, look: 0, eye: "open", mouth: "flat", l1: [-3, [-5, -2, 0, -2][i], 0], l2: [4, [0, -2, -5, -2][i], 0], arm: [10, [-9, -5, -1, -5][i]], back: [-7, [-1, -5, -9, -5][i]], cape: 0 };
    case "sleep": return { hy: 5 + (i ? 1 : 0), nogun: true, off: true, eye: "sleep", mouth: "flat", l1: [-7, 0, 0], l2: [8, 0, 0], arm: [11, 5], back: [-10, 3] };
    case "talk": return { nogun: true, eye: "open", mouth: i ? "open" : "smile", hy: i ? 0 : 1, arm: [12, i ? -2 : 2], back: [-9, i ? 1 : 3] };
  }
}

export const HEROES = FORMS.map((F) => ({
  name: `character_${F.name}`, w: W, h: H, pivot: [CX, FOOT], breakAnims: false,
  anims: {
    idle: { n: 6, fps: 6, loop: true }, walk: { n: 8, fps: 15, loop: true }, run: { n: 8, fps: 20, loop: true },
    runshoot: { n: 8, fps: 20, loop: true }, jump: { n: 2, fps: 10 }, fall: { n: 2, fps: 10, loop: true }, land: { n: 2, fps: 18 },
    shoot: { n: 3, fps: 16 }, airshoot: { n: 2, fps: 14 }, switch: { n: 3, fps: 14 }, hurt: { n: 2, fps: 8 }, death: { n: 6, fps: 6 },
    victory: { n: 4, fps: 8, loop: true }, slam: { n: 2, fps: 14, loop: true }, climb: { n: 4, fps: 9, loop: true },
    sleep: { n: 2, fps: 2, loop: true }, talk: { n: 2, fps: 7, loop: true },
  },
  draw: (P) => hero(F, pose(F, P)),
}));
