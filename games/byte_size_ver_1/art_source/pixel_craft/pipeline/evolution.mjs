/*
 * Art for the evolution cinematics (js/evolution.js): poses of all five forms, the hardware each boss
 * drops, the close-up of the eyes, and the effects that go with them.
 */
import { Img, R, INK, rng } from "./px.mjs";
import { FORMS, hero } from "./hero.mjs";

const PI2 = Math.PI * 2, S = Math.sin, C = Math.cos;
const loop = (n, fps) => ({ n, fps, loop: true }), once = (n, fps) => ({ n, fps });
const one = (name, w, h, anims, art, o = {}) => ({ name, w, h, pivot: o.pivot ?? [w / 2, h / 2], anims, draw(P) { const im = new Img(w, h); return [[o.layer ?? "art", art(im, P) ?? (o.line ? im.outline() : im)]]; } });

// ---------------------------------------------------------------- Poses
const POSES = {
  awe: loop(2, 3), charge: loop(4, 14), float: loop(4, 6), glow: loop(4, 10), drop: loop(2, 14), touch: once(3, 9), pose: loop(6, 7),
};
function pose(F, k, { anim, i, t }) {
  const a = t * PI2;
  switch (anim) {
    case "awe": return { hy: i ? 0 : -1, tilt: -0.14, eye: "wide", mouth: "o", arm: [11, 4, 0.2], back: [-10, 0 - i], cape: 1 };
    case "charge": return { hx: i % 2, hy: 3 + (i === 2 ? 1 : 0), tilt: 0.05, eye: "x", mouth: "grit", l1: [-6, 0, 0], l2: [7, 0, 0], arm: [10, 5, 0.5], back: [-11, 1], cape: 2 + (i % 2) };
    case "float": case "glow": return { hy: -2, tilt: S(a) * 0.05, eye: anim === "glow" ? "glow" : "sleep", mouth: anim === "glow" ? "open" : "flat", l1: [-6 + S(a), -1 + C(a), 0.75], l2: [5, 0 + S(a), 0.45], arm: [14, -4 + S(a), -0.55], back: [-14, -6 + C(a)], cape: 5 + S(a) * 2 };
    case "drop": return { hy: -1, tilt: 0.12, eye: "angry", mouth: "open", l1: [-7, -6, 0.6], l2: [6, -3, -0.3], arm: [12, 5, 0.8], back: [-12, -10 + i], cape: 8 - i };
    case "touch": return [
      { hy: 6, tilt: 0.12, eye: "angry", mouth: "grit", l1: [-10, 0, 0], l2: [10, 0, 0], arm: [15, 9, 0.9], back: [-13, -9], cape: 7 },
      { hy: 5, tilt: 0.1, eye: "angry", mouth: "grit", l1: [-10, 0, 0], l2: [10, 0, 0], arm: [15, 8, 0.8], back: [-13, -8], cape: 4 },
      { hy: 3, tilt: 0.04, eye: "angry", mouth: "smile", l1: [-8, 0, 0], l2: [8, 0, 0], arm: [13, 5, 0.3], back: [-12, -3], cape: 2 },
    ][i];
    case "pose": {
      const b = i % 6, up = [0, 0, -1, -1, 0, 0][b];
      if (k === 2) { const d = b < 3; return { hy: b % 3 === 1 ? 1 : 0, hx: d ? 0 : 1, tilt: d ? -0.06 : 0.06, eye: "happy", mouth: "open", l1: [-7, d ? 0 : -2, 0], l2: [7, d ? -2 : 0, 0], arm: d ? [14, -9, -0.9] : [12, 5, 0.5], back: d ? [-10, 4] : [-14, -8] }; } // dances
      if (k === 3) return { hy: up + 1, eye: "angry", mouth: "smile", l1: [-9, 0, 0], l2: [9, 0, 0], arm: [15, -2 + up, -0.35], back: [-14, -5 - up] };
      if (k === 4) return { hy: up, eye: "angry", mouth: "smile", l1: [-6, 0, 0], l2: [7, 0, 0], arm: [10, -13 - up, -1.35], back: [-10, 2], cape: 4 + [0, 1, 2, 2, 1, 0][b] };
      return { hy: up, eye: "happy", mouth: "open", l1: [-7, 0, 0], l2: [7, 0, 0], arm: [10, -11 + up, -1.2], back: [-13, -9 - up] };
    }
  }
}
export const EVOLVERS = FORMS.map((F, k) => ({ name: `evolve_${F.name}`, w: 72, h: 60, pivot: [34, 53], anims: POSES, draw: (P) => hero(F, pose(F, k, P)).map(([n, im]) => [n, new Img(72, 60).blit(im, 10, 8)]) }));

// ---------------------------------------------------------------- The hardware
// Seen from the front, 0,0 in the middle. Turning is a sideways squash with a dark edge
const HARDWARE = {
  // A stick of memory with gold contacts
  1: (im) => {
    im.box(5, 15, 38, 18, R.green, 1).rect(6, 16, 36, 1, R.green[3]);
    for (let x = 0; x < 4; x++) im.box(8 + x * 9, 18, 7, 8, R.dark, 1).rect(9 + x * 9, 19, 4, 1, R.dark[4]).set(9 + x * 9, 24, R.steel[4]);
    for (let x = 0; x < 12; x++) if (x !== 5) im.rect(7 + x * 3, 29, 2, 4, R.gold[3]).set(7 + x * 3, 29, R.gold[4]);
    im.rect(22, 30, 2, 3, 0).rect(5, 21, 1, 4, 0).rect(42, 21, 1, 4, 0);
  },
  // A copper heat sink
  3: (im) => {
    for (let x = 0; x < 9; x++) im.box(6 + x * 4, 9, 3, 24, R.copper, x % 2 ? 2 : 3).set(6 + x * 4, 9, "#fff6c8");
    im.box(4, 31, 40, 6, R.copper, 2).rect(4, 31, 40, 1, R.copper[4]);
    for (const y of [15, 23]) im.rect(3, y, 42, 3, R.orange[2]).rect(3, y, 42, 1, R.orange[4]).rect(3, y + 2, 42, 1, R.orange[1]);
    im.box(17, 37, 14, 3, R.steel, 3);
  },
  // A crown
  4: (im) => {
    im.poly([[6, 34], [4, 13], [14, 23], [24, 7], [34, 23], [44, 13], [42, 34]], (x, y) => R.gold[y > 28 ? 2 : x + y < 34 ? 4 : 3]);
    im.rect(7, 31, 35, 6, R.gold[2]).rect(7, 31, 35, 1, R.gold[4]).rect(7, 36, 35, 1, R.gold[1]);
    im.ball(4, 12, 2.6, 2.6, R.cyan).ball(24, 6, 3, 3, R.red).ball(44, 12, 2.6, 2.6, R.cyan);
    im.ball(24, 33.5, 3, 2.4, R.red).ball(14, 33.5, 2, 2, R.blue).ball(34, 33.5, 2, 2, R.blue).line(24, 13, 24, 24, R.gold[4]).line(23, 15, 23, 22, R.gold[4]);
  },
};
function fan(im, P) {
  const rgb = ["#ff4a6a", "#ffb02e", "#ffe052", "#5cf06a", "#3fc3ff", "#b478f4"];
  im.box(5, 5, 38, 38, R.dark, 1);
  for (let k = 0; k < 120; k++) { const a = (k / 120) * PI2, q = rgb[Math.floor((k / 20 + P.i * 0.75) % 6)]; im.rect(23.5 + C(a) * 17, 23.5 + S(a) * 17, 2, 2, q); }
  im.ell(24, 24, 15, 15, "#0a0a16");
  for (let b = 0; b < 7; b++) for (let r = 4; r < 15; r += 0.5) for (let w = 0; w < 0.52; w += 0.05) { const a = (b / 7 + P.t / 7) * PI2 + w + r * 0.05; im.set(24 + C(a) * r, 24 + S(a) * r, w > 0.42 ? R.white[4] : w > 0.18 ? R.white[2] : R.white[0]); }
  im.ball(24, 24, 5, 5, R.purple, { bias: 0.1 }).rect(23, 23, 2, 2, "#ffffff");
  for (const [x, y] of [[7, 7], [39, 7], [7, 39], [39, 39]]) im.rect(x, y, 2, 2, R.steel[4]);
}
function turning(art, edge) {
  return (im, P) => {
    const src = new Img(48, 48), c = C(P.t * PI2), k = Math.max(0.1, Math.abs(c)), side = Math.round(S(P.t * PI2) * 4);
    art(src);
    const at = (img, dx, dark) => img.each((x, y, v) => { if (v) { for (let q = 0; q < 1; q += k > 0.5 ? 1 : 0.5) im.set(24 + (x - 23.5) * k * Math.sign(c || 1) + dx, y, dark || v); } });
    for (let d = Math.abs(side); d > 0; d--) at(src, -Math.sign(side) * d, edge);
    at(src, 0, null);
    if (k > 0.9) src.each((x, y, v) => { if (v && Math.abs(x + y * 0.5 - 20 - P.i * 6) < 2) im.set(24 + (x - 23.5) * k, y, "#ffffff"); }); // a glint
  };
}
const eyes = (F, n) => one(`evo_eyes_${n}`, 148, 54, { shut: once(1, 1), open: once(4, 16), glow: loop(2, 10) }, (im, P) => {
  const open = P.anim === "shut" ? 0 : P.anim === "glow" ? 4 : P.i + 1;
  for (const s of [-1, 1]) {
    const w = 50, h = [0, 9, 22, 34, 36][open], x = s < 0 ? 10 : 88, y = 32 - h / 2, cx = x + w / 2, eye = new Img(148, 54);
    if (!open) { im.rect(x, 32, w, 3, F.screen[4]).rect(x + 3, 30, w - 6, 2, "#ffffff").rect(x + 5, 35, w - 10, 2, F.screen[2]); continue; }
    // Round corners: a superellipse
    for (let v = 0; v < h; v++) { const q = Math.abs((v + 0.5) / h - 0.5) * 2, half = Math.round((w / 2) * (1 - q ** 4) ** 0.28); eye.rect(cx - half, y + v, half * 2, 1, v > h - 5 && h > 12 ? F.screen[4] : "#ffffff"); }
    if (h > 12) {
      const px = cx - s * 8, ry = h / 2 - 3;
      if (P.anim === "glow") {
        eye.ell(px, 32, 12, ry, F.screen[2]).ell(px, 32, 10, ry - 2, F.screen[3]).ell(px, 32, 7, ry - 5, F.glow).ell(px, 32, 4, ry - 9, "#ffffff");
        const l = P.i ? 20 : 14; for (let d = 0; d < l; d++) { const t = d < l / 3 ? 2 : 1; eye.rect(px - d, 32, 1, t, "#ffffff").rect(px + d, 32, 1, t, "#ffffff").rect(px, 32 - d * 0.7, t, 1, "#ffffff").rect(px, 32 + d * 0.7, t, 1, "#ffffff"); }
      } else eye.ell(px, 32, 11, ry, INK).ell(px, 32 + ry * 0.4, 8, ry * 0.5, F.screen[1]).ell(px, 32 + ry * 0.55, 6, ry * 0.32, F.screen[3]).ell(px - 4, 32 - ry * 0.4, 3.5, 3.5, "#ffffff").ell(px + 5, 32 + ry * 0.5, 1.6, 1.6, "#ffffff");
    }
    // Angry brows. Nothing of the eye shows above them
    const inner = s < 0 ? x + w + 5 : x - 5, outer = s < 0 ? x - 5 : x + w + 5, top = Math.max(1, y - 8), at = (u) => top + ((u - outer) / (inner - outer)) * 15;
    eye.each((u, v, c) => { if (c && v > at(u) + 3) im.set(u, v, c); });
    for (let u = Math.min(inner, outer); u <= Math.max(inner, outer); u++) { const k = Math.abs(u - outer) / 60, t = 4 + Math.round(k * 4); im.rect(u, at(u), 1, t, INK).set(u, at(u), F.kase[3]).set(u, at(u) + 1, F.kase[1]); }
  }
});

// Cracks spread over the shell, from the middle to the edge
const paths = (() => { const r = rng(41), out = []; for (let b = 0; b < 11; b++) { let a = (b / 11) * PI2 + r() * 0.4, x = 34, y = 32; const p = [[x, y]]; for (let k = 0; k < 9; k++) { a += (r() - 0.5) * 1.5; x += C(a) * 4.6; y += S(a) * 4.6; p.push([x, y]); if (k === 3) { const q = [[x, y]]; let u = x, v = y, e = a + (r() > 0.5 ? 0.9 : -0.9); for (let j = 0; j < 4; j++) { e += (r() - 0.5); u += C(e) * 4; v += S(e) * 4; q.push([u, v]); } out.push([3, q]); } } out.push([0, p]); } return out; })();

export const EVO_FX = [
  one("evo_part_1", 48, 48, { play: loop(12, 12) }, turning(HARDWARE[1], R.green[0]), { line: true }),
  one("evo_part_2", 48, 48, { play: loop(8, 16) }, fan, { line: true }),
  one("evo_part_3", 48, 48, { play: loop(12, 12) }, turning(HARDWARE[3], R.copper[0]), { line: true }),
  one("evo_part_4", 48, 48, { play: loop(12, 12) }, turning(HARDWARE[4], R.gold[0]), { line: true }),
  ...FORMS.slice(1).map((F, k) => eyes(F, k + 1)),
  one("evo_cracks", 72, 60, { play: once(6, 6) }, (im, P) => { const n = (P.i + 1) * 1.6; for (const [from, p] of paths) for (let k = 0; k + 1 < p.length && k + from < n; k++) im.line(...p[k], ...p[k + 1], "#ffffff", k + from < n - 4 ? 3 : k + from < n - 2 ? 2 : 1); }, { pivot: [34, 53] }),
  ...[[[2, 3], [10, 1], [12, 8], [5, 12]], [[1, 6], [8, 2], [12, 11]]].map((p, k) => one(`evo_shard_${k}`, 16, 16, { play: loop(8, 14) }, (im, P) => {
    const s = new Img(16, 16); s.poly(p, "#ffffff").each((x, y, v) => { if (v && !s.get(x + 1, y + 1)) s.set(x, y, "#9fb4e8"); }); im.blit(s.rot(P.t * PI2, 7.5, 7.5));
  })),
  // A star of light at the moment of change
  one("evo_flare", 160, 160, { play: once(8, 18) }, (im, P) => {
    const l = [18, 46, 78, 74, 58, 40, 22, 10][P.i], w = [3, 6, 8, 6, 4, 3, 2, 1][P.i], c = 79.5;
    const arm = (len, wide, col) => { for (let d = 0; d < len; d++) { const q = Math.round(wide * (1 - d / len) ** 1.6); for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (let e = -q; e <= q; e++) im.set(c + u * d + v * e, c + v * d + u * e, col); } };
    arm(l, w + 3, "#8ff3ff"); arm(l * 0.86, w, "#ffffff");
    for (let d = 0; d < l * 0.45; d++) for (const [u, v] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) im.rect(c + u * d, c + v * d, d < l * 0.2 ? 3 : 1, d < l * 0.2 ? 3 : 1, d < l * 0.25 ? "#ffffff" : "#8ff3ff");
    im.ell(c, c, w * 2 + 3, w * 2 + 3, "#ffffff");
    if (P.i > 1) { const r = 20 + P.i * 8; for (let k = 0; k < 90; k++) if (P.i < 5 || (k + P.i) % 3) { const a = (k / 90) * PI2; im.rect(c + C(a) * r, c + S(a) * r, P.i < 5 ? 2 : 1, P.i < 5 ? 2 : 1, k % 2 ? "#ffffff" : "#8ff3ff"); } }
  }),
  // A shock wave along the ground
  one("evo_shock", 224, 60, { play: once(9, 20) }, (im, P) => {
    const rx = 16 + 94 * (P.i / 8) ** 0.7, ry = rx * 0.17;
    for (const [d, c] of [[-6, "#37b6ff"], [-3, "#8ff3ff"], [0, "#ffffff"]]) for (let k = 0; k < 260; k++) { const a = (k / 260) * PI2; if (P.i > 4 && (k + d) % (12 - P.i) < P.i - 4) continue; im.rect(111.5 + C(a) * (rx + d), 34 + S(a) * (ry + d * 0.2), P.i < 5 ? 3 : 2, P.i < 7 ? 2 : 1, c); }
    for (let k = 0; k < 22; k++) { const a = (k / 22) * PI2, h = Math.max(0, S(((P.i + 1) / 9) * Math.PI)) * (8 + (k * 7) % 14); im.rect(111.5 + C(a) * rx, 34 + S(a) * ry - h, 3, 3, k % 3 ? "#c9d6e8" : "#8b9ab4"); }
  }, { pivot: [112, 34] }),
  // The hologram Byte stands on
  one("evo_pad", 128, 30, { play: loop(6, 10) }, (im, P) => {
    for (const [r, n, w, c, dir] of [[60, 24, 0.7, "#37b6ff", 1], [50, 60, 1, "#1f86ff", 0], [44, 12, 0.5, "#8ff3ff", -1], [28, 40, 1, "#37b6ff", 0]]) for (let k = 0; k < 240; k++) { const q = (((k / 240) * n + (dir * P.i) / 6) % 1 + 1) % 1; if (q < w) im.set(63.5 + C((k / 240) * PI2) * r, 15 + S((k / 240) * PI2) * r * 0.22, c); }
    for (let k = 0; k < 6; k++) { const a = ((k + P.t) / 6) * PI2; im.rect(63 + C(a) * 36, 14 + S(a) * 36 * 0.22, 3, 2, "#ffffff"); }
  }),
  // A hard drive's platters, for the last evolution
  one("evo_platter", 200, 60, { play: loop(8, 18) }, (im, P) => {
    for (const [y, r] of [[38, 92], [28, 92]]) {
      for (let v = -r * 0.2; v <= r * 0.2; v++) for (let u = -r; u <= r; u++) { const d = Math.hypot(u / r, v / (r * 0.2)); if (d > 1) continue; const a = (Math.atan2(v / 0.2, u) / PI2 + P.t * 0.5 + 1) % 0.5; im.set(99.5 + u, y + v, d > 0.965 ? R.steel[4] : d < 0.2 ? R.steel[1] : d < 0.23 ? R.steel[4] : a < 0.03 ? "#ffffff" : a < 0.08 ? R.gold[4] : a < 0.13 ? R.steel[4] : Math.floor(d * 22) % 4 ? R.steel[2] : R.steel[3]); }
      for (let u = -r; u <= r; u++) { const v = Math.sqrt(1 - (u / r) ** 2) * r * 0.2; im.rect(99.5 + u, y + v, 1, 3, R.steel[1]); }
    }
    im.ell(99.5, 26, 14, 4, R.gold[2]).ell(99.5, 25, 12, 3, R.gold[3]).ell(98, 24.5, 6, 1.4, R.gold[4]);
  }, { pivot: [100, 26] }),
  one("evo_note", 14, 18, { play: loop(4, 6) }, (im, P) => { const d = [0, 1, 0, -1][P.i]; im.ell(4 + d, 13, 3, 2.4, "#ffffff").rect(6 + d, 3, 2, 10, "#ffffff").poly([[7 + d, 2], [12 + d, 5], [12 + d, 8], [7 + d, 5]], "#ffffff"); }, { line: true }),
];
