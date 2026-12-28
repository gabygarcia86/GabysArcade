/* Level objects, pickups, projectiles, effects, map icons and HUD art. */
import { Img, R, INK, rng, mix, bayer, png } from "./px.mjs";
import { WORLDS } from "./tiles.mjs";
import { FORMS } from "./hero.mjs";
import { bone, tinyBomb } from "./enemies.mjs";

const PI2 = Math.PI * 2, S = Math.sin, C = Math.cos;
const loop = (n, fps) => ({ n, fps, loop: true });
// One layer is enough for small things: art(im, P) or art(layer, P) when it takes "multi".
function obj(name, w, h, anims, art, o = {}) {
  return {
    name, w, h, pivot: o.pivot ?? [w / 2, h / 2], anims: typeof anims === "number" ? { idle: loop(anims, o.fps ?? 8) } : anims,
    draw(P) {
      const im = new Img(w, h);
      art(im, P);
      return [[o.layer ?? "art", o.noline ? im : im.outline()]];
    },
  };
}

// ---------------------------------------------------------------- Level objects
export const OBJECTS = [
  ...WORLDS.flatMap((W) => [48, 32].map((w) => obj(`object_platform_w${W.id}_${w}`, w + 4, 20, 2, (im, P) => {
    const p = W.plat;
    im.box(2, 2, w, 8, p, 2).rect(3, 3, w - 2, 1, p[4]).rect(4, 6, w - 4, 2, INK);
    for (let x = 6; x < w - 2; x += 6) im.rect(x, 6, 3, 2, (x / 6 + P.i) % 2 < 1 ? W.glow : p[0]);
    im.box(w / 2 - 3, 10, 10, 4, R.steel, 1).rect(w / 2 - 1, 14, 6, 2 + P.i, W.haz[3]).rect(w / 2, 14, 4, 1, "#ffffff");
  }, { pivot: [2, 2], fps: 6 }))),
  obj("object_fall_platform", 36, 16, { idle: loop(1, 1), shake: loop(2, 16) }, (im, P) => {
    const d = P.anim === "shake" ? P.i * 2 - 1 : 0;
    im.box(2 + d, 2, 32, 7, R.red, 2).rect(4 + d, 4, 28, 2, R.red[3]);
    for (let x = 0; x < 4; x++) im.poly([[5 + x * 8 + d, 5], [9 + x * 8 + d, 5], [7 + x * 8 + d, 8]], INK);
    im.line(12 + d, 2, 15 + d, 8, INK).line(24 + d, 2, 22 + d, 8, INK);
  }, { pivot: [2, 2] }),
  obj("object_platter", 52, 52, 4, (im, P) => {
    im.ell(26, 26, 24, 24, R.steel[2]).ell(26, 26, 22, 22, R.steel[3]);
    for (const r of [19, 15, 11]) im.ell(26, 26, r, r, R.steel[2]).ell(26, 26, r - 1, r - 1, R.steel[3]);
    const a = (P.t * PI2) / 4;
    for (let k = 0; k < 4; k++) im.line(26 + C(a + k * 1.57) * 9, 26 + S(a + k * 1.57) * 9, 26 + C(a + k * 1.57) * 22, 26 + S(a + k * 1.57) * 22, k % 2 ? R.steel[4] : R.steel[1], 2);
    im.ball(26, 26, 7, 7, R.dark, { bias: 0.1 }).ell(26, 26, 2, 2, R.steel[4]);
  }, { fps: 12 }),
  obj("object_fan", 36, 16, loop && 4, (im, P) => {
    im.box(1, 6, 34, 8, R.steel, 1).rect(1, 6, 34, 1, R.steel[3]);
    for (let i = 0; i < 4; i++) { const w = [7, 4, 1, 4][(P.i + i) % 4]; im.rect(5 + i * 8 - w / 2 + 1, 3, w, 3, R.steel[4 - (i % 2)]); }
    im.rect(4, 9, 28, 3, INK).rect(5 + P.i * 7, 9, 5, 3, "#6cf0ff");
  }, { pivot: [18, 14], fps: 20 }),
  obj("object_zapper", 18, 18, 4, (im, P) => {
    im.box(3, 3, 12, 12, R.steel, 1).ball(8.5, 8.5, 4, 4, P.i % 2 ? R.yellow : R.cyan, { bias: 0.1 }).set(4, 4, R.steel[4]).set(13, 4, R.steel[4]).set(4, 13, R.steel[4]).set(13, 13, R.steel[4]);
  }, { fps: 12 }),
  obj("object_spring", 20, 22, { idle: loop(1, 1), bounce: { n: 3, fps: 16 } }, (im, P) => {
    const h = P.anim === "bounce" ? [4, 14, 10][P.i] : 8, y = 20 - h;
    for (let i = 0; i < h - 1; i += 3) im.line(5, y + i + 1, 14, y + i + 2, R.steel[3], 1.6);
    im.box(2, y - 4, 16, 4, R.pink, 2).rect(3, y - 4, 14, 1, R.pink[4]).box(3, 18, 14, 3, R.steel, 1);
  }, { pivot: [10, 21] }),
  obj("object_switch", 20, 20, { off: loop(2, 3), on: loop(1, 1) }, (im, P) => {
    const on = P.anim === "on";
    im.box(2, 14, 16, 5, R.steel, 1).box(5, on ? 12 : 7, 10, on ? 3 : 8, on ? R.green : R.red, 2).rect(7, on ? 12 : 8, 4, 1, "#ffffff");
    if (!on && P.i) im.rect(5, 8, 10, 2, R.red[4]);
  }, { pivot: [10, 19] }),
  obj("object_flame", 20, 52, { warn: loop(2, 10), fire: loop(4, 14) }, (im, P) => {
    const h = P.anim === "warn" ? 8 : 44;
    im.box(3, 46, 14, 5, R.steel, 1).rect(5, 46, 10, 1, INK);
    const lay = [[R.red[2], 7], [R.orange[2], 5.4], [R.yellow[2], 3.6], [R.yellow[4], 1.8]];
    lay.forEach(([c, r], k) => { for (let y = 0; y < h - k * 5; y++) { const w = r * (1 - (y / h) ** 2 * 0.75) + S(y * 0.5 - P.i * 1.6) * 0.9; im.rect(10 - w, 45 - y, w * 2, 1, c); } });
  }, { pivot: [10, 50] }),
  obj("object_crusher", 36, 38, { idle: loop(1, 1), slam: loop(2, 8) }, (im, P) => {
    im.rect(14, 0, 8, 8, R.steel[1]).rect(15, 0, 2, 8, R.steel[3]).box(2, 8, 32, 26, R.steel, 2);
    for (let i = 0; i < 4; i++) im.poly([[4 + i * 8, 33], [8 + i * 8, 33], [6 + i * 8, 37]], R.steel[4]);
    for (let i = -1; i < 5; i++) im.poly([[3 + i * 8, 27], [7 + i * 8, 27], [11 + i * 8, 33], [7 + i * 8, 33]], (x, y) => (x < 3 || x > 32 ? R.steel[2] : R.yellow[2]));
    const a = P.anim === "slam";
    im.rect(8, 14, 6, a ? 5 : 3, "#ffffff").rect(21, 14, 6, a ? 5 : 3, "#ffffff").rect(10, 15, 2, a ? 4 : 2, "#e02a38").rect(23, 15, 2, a ? 4 : 2, "#e02a38").line(7, 11, 14, 13, INK, 2).line(28, 11, 21, 13, INK, 2).rect(12, 22, 12, a ? 4 : 1, INK);
  }, { pivot: [18, 8] }),
  obj("object_checkpoint", 24, 40, { off: loop(1, 1), on: loop(4, 7) }, (im, P) => {
    const on = P.anim === "on", c = on ? R.green : R.steel;
    im.box(4, 34, 16, 5, R.steel, 1).box(10, 8, 4, 26, R.steel, 2);
    const w = on ? S(P.t * PI2) : 0;
    im.box(3, 3 + w, 18, 17, on ? R.blue : R.dark, 2).rect(7, 3 + w, 10, 6, R.steel[3]).rect(13, 4 + w, 2, 4, INK).rect(6, 11 + w, 12, 8, on ? "#ffffff" : R.steel[2]);
    im.rect(8, 13 + w, 8, 1, c[2]).rect(8, 15 + w, 6, 1, c[2]);
    if (on) im.line(9, 15 + w, 11, 17 + w, R.green[2], 2).line(11, 17 + w, 15, 12 + w, R.green[2], 2);
  }, { pivot: [12, 38] }),
  obj("object_goal", 44, 60, 6, (im, P) => {
    im.ell(22, 30, 20, 28, R.blue[1]).ell(22, 30, 18, 26, R.steel[3]).ell(22, 30, 15, 23, R.navy[0]);
    for (let k = 0; k < 5; k++) { const q = ((k + P.t) / 5) % 1; for (let a = 0; a < 40; a++) { const g = a * 0.157; if ((a + k * 3 + P.i) % 5 < 3) im.set(22 + C(g) * 15 * q, 30 + S(g) * 23 * q, q > 0.7 ? "#0f52d6" : q > 0.35 ? "#3fc3ff" : "#e2ffff"); } }
    im.ball(22, 30, 3, 5, R.cyan, { bias: 0.3 });
    for (let i = 0; i < 8; i++) { const a = i * 0.785 + 0.4; im.rect(22 + C(a) * 17 - 1, 30 + S(a) * 25 - 1, 3, 3, (i + P.i) % 3 ? R.green[3] : "#ffffff"); }
  }, { pivot: [22, 58], fps: 10 }),
  ...[["door", R.brown, "#ffe052"], ["warp_door", R.purple, "#ff86cc"], ["bonus_door", R.gold, "#86e84a"]].map(([n, q, g]) => obj(`object_${n}`, 36, 44, 4, (im, P) => {
    im.box(2, 2, 32, 40, q, 1).rect(5, 5, 26, 37, INK).rect(6, 6, 24, 36, mix(q[0], "#000000", 0.4));
    const r = rng(n.length);
    if (n === "door") { im.box(7, 7, 22, 35, q, 2).frame(10, 10, 16, 12, q[1]).frame(10, 25, 16, 13, q[1]).ball(25, 24, 1.8, 1.8, R.gold).rect(14, 13, 8, 5, P.i % 2 ? g : "#ffffff"); }
    else for (let k = 0; k < 46; k++) { const a = k * 0.42 + P.t * PI2, d = k * 0.37; im.set(18 + C(a) * d * 0.72, 25 + S(a) * d, k % 3 ? g : "#ffffff"); }
    im.rect(4, 2, 28, 2, q[4]).set(3, 6, g).set(32, 6, g).set(3, 38, g).set(32, 38, g);
  }, { pivot: [18, 43], fps: 9 })),
  obj("object_sign", 22, 24, 2, (im, P) => {
    im.rect(10, 14, 3, 9, R.brown[1]).box(2, 3, 18, 12, R.blue, 1).rect(3, 4, 16, 10, R.navy[0]).rows(5, 6, ["cc.ccc.cc", ".........", "ccc.cc.cc", "", "cc.cccc.."], { c: P.i ? "#6cf0ff" : "#3fc3ff" });
  }, { pivot: [11, 22], fps: 2 }),
  obj("object_purge_wall", 52, 64, 4, (im, P) => {
    const r = rng(3 + P.i);
    im.rect(0, 0, 40, 64, R.red[0]);
    for (let y = 0; y < 64; y += 4) { const w = 38 + Math.round(S(y * 0.2 + P.t * PI2) * 5 + r() * 4); im.rect(0, y, w, 4, R.red[1]).rect(w - 8, y, 6, 4, R.red[2]).rect(w - 3, y, 3, 4, R.orange[3]); }
    for (let i = 0; i < 16; i++) im.rect(r() * 34, r() * 62, 2 + r() * 6, 2, [INK, R.red[2], "#ff3fa8", INK][i % 4]);
  }, { pivot: [0, 0], noline: true, fps: 12 }),
  obj("object_stream", 20, 20, 4, (im, P) => {
    for (const [y, o] of [[4, 0], [10, 7], [16, 3]]) { const x = (o + P.i * 5) % 20; im.rect(x, y, 5, 1, "#6cf0ffb0").rect((x + 8) % 20, y - 1, 3, 2, "#e2ffffa0").rows((x + 13) % 18, y - 2, ["1", "1", "1"], { 1: "#3fc3ff90" }); }
  }, { noline: true, fps: 12, pivot: [0, 0] }),
  obj("object_portal_ring", 60, 60, 6, (im, P) => {
    for (let k = 0; k < 90; k++) { const a = k * 0.31 + P.t * PI2, d = k * 0.31; im.rect(30 + C(a) * d, 30 + S(a) * d, 2, 2, [R.purple[2], R.pink[3], R.cyan[3], "#ffffff"][k % 4]); }
  }, { fps: 14 }),
];

// ---------------------------------------------------------------- Pickups
const spin = (P) => Math.abs(C((P.t * PI2) / 2));
export const ITEMS = [
  obj("item_byte", 16, 16, 6, (im, P) => {
    const w = Math.max(1, 5.4 * spin(P));
    im.ell(7.5, 7.5, w, 5.6, R.cyan[1]).ell(7.5, 7, w, 5.2, R.cyan[2]);
    if (w > 3) im.ell(7.5, 7, w - 1.4, 3.9, R.cyan[3]).rows(6, 5, P.i < 3 ? [".b.", "bb.", ".b.", ".b.", "bbb"] : ["bbb", "b.b", "b.b", "b.b", "bbb"], { b: R.cyan[0] });
    else im.rect(7, 3, 1, 9, "#ffffff");
  }, { fps: 9 }),
  obj("item_gem", 20, 20, 4, (im, P) => {
    const c = [R.pink, R.yellow, R.green, R.blue][P.i];
    im.poly([[10, 2], [17, 8], [10, 17], [3, 8]], c[2]).poly([[10, 2], [10, 17], [3, 8]], c[3]).poly([[7, 7], [10, 3], [13, 7]], c[4]).line(3, 8, 17, 8, c[1]);
  }, { fps: 7 }),
  obj("item_floppy", 22, 22, 6, (im, P) => {
    const k = Math.max(0.12, spin(P)), t = new Img(22, 22);
    t.box(3, 3, 16, 16, R.blue, 1).rect(18, 3, 1, 1, 0).rect(7, 3, 8, 6, R.steel[3]).rect(12, 4, 2, 4, INK).rect(5, 11, 12, 8, "#ffffff").rect(7, 13, 8, 1, R.red[2]).rect(7, 15, 8, 1, R.steel[2]).rect(7, 17, 5, 1, R.steel[2]).rect(3, 3, 1, 16, R.blue[3]);
    im.blit(t.scale(k, 1, 10.5, 11));
    if (P.i === 0) im.set(5, 5, "#fff");
  }, { fps: 8 }),
  obj("item_heart", 18, 18, 4, (im, P) => {
    const y = 4 - (P.i === 1 ? 1 : 0);
    im.rows(3, y, [".ll...mm.", "lwlm.mmmd", "lwmmmmmmd", "lmmmmmmmd", ".mmmmmmd.", "..mmmmd..", "...mmd...", "....d...."].map((r) => r.padEnd(11, ".")), { l: R.red[3], w: "#ffffff", m: R.red[2], d: R.red[1] });
  }, { pivot: [8, 8], fps: 5 }),
  obj("item_heart_container", 26, 26, 4, (im, P) => {
    im.box(3, 3, 20, 20, R.gold, 2).rect(5, 5, 16, 16, R.navy[0]);
    im.rows(8, 8 - (P.i % 2), [".ll...mm.", "lwlm.mmmd", "lwmmmmmmd", "lmmmmmmmd", ".mmmmmmd.", "..mmmmd..", "...mmd...", "....d...."], { l: R.red[3], w: "#ffffff", m: R.red[2], d: R.red[1] });
    [[4, 4], [21, 4], [21, 21], [4, 21]].forEach(([x, y], i) => im.set(x, y, i === P.i ? "#ffffff" : R.gold[4]));
  }, { fps: 5 }),
  obj("item_shield", 18, 20, 4, (im, P) => {
    im.poly([[8, 2], [15, 4], [14, 12], [8, 17], [3, 12], [2, 4]], R.orange[2]).poly([[8, 2], [8, 17], [3, 12], [2, 4]], R.orange[3]);
    for (let y = 5; y < 15; y += 3) im.line(4, y, 13, y, R.orange[1]);
    im.line(6, 5, 6, 7, R.orange[1]).line(10, 5, 10, 7, R.orange[1]).line(8, 8, 8, 10, R.orange[1]).rect(4, 3 + P.i * 3, 2, 2, "#ffffff");
  }, { fps: 6 }),
  // The full suit: a chest plate of firewall bricks with shoulder guards and a glowing core
  obj("item_armor", 38, 34, 8, (im, P) => {
    const t = new Img(38, 34), glow = [0, 1, 2, 1][P.i % 4];
    // Breastplate: wide chest, narrow waist, open neck
    t.poly([[9, 6], [14, 5], [16, 9], [21, 9], [23, 5], [28, 6], [29, 15], [26, 24], [11, 24], [8, 15]], R.red[0]);
    for (let j = 0; j < 5; j++) for (let i = -1; i < 5; i++) {
      const bx = 8 + i * 6 + (j % 2) * 3, by = 6 + j * 4;
      for (let v = 0; v < 3; v++) for (let u = 0; u < 5; u++) if (t.get(bx + u, by + v)) t.set(bx + u, by + v, v === 0 ? R.orange[3] : u === 4 || v === 2 ? R.orange[1] : R.orange[2]);
    }
    t.line(14, 5, 16, 9, R.gold[4], 2).line(23, 5, 21, 9, R.gold[2], 2).line(16, 10, 21, 10, R.gold[3], 2);
    // Belt and the plates that hang from it
    t.rect(11, 23, 16, 3, R.gold[2]).rect(11, 23, 16, 1, R.gold[4]).rect(17, 22, 4, 5, R.gold[3]).rect(18, 23, 2, 3, INK);
    for (const [x, h] of [[11, 4], [16, 5], [22, 4]]) t.box(x, 26, 5, h, R.steel, 2);
    // Shoulder guards: two sloping steel plates on each side
    for (const k of [-1, 1]) {
      const q = (x) => 18.5 + k * x;
      t.poly([[q(8), 5], [q(13), 5], [q(17), 11], [q(17), 15], [q(10), 13]], R.steel[1]).poly([[q(7), 3], [q(12), 3], [q(16), 8], [q(16), 11], [q(9), 9]], k < 0 ? R.steel[3] : R.steel[2]);
      t.line(q(7), 3, q(12), 3, R.steel[4]).line(q(12), 3, q(16), 8, R.steel[4]).line(q(9), 9, q(16), 11, R.gold[3]).set(q(12), 6, R.gold[4]);
    }
    // The shield sign in the middle, lit from inside
    t.poly([[14, 12], [18.5, 11], [23, 12], [22, 18], [18.5, 21], [15, 18]], R.navy[1]).poly([[16, 13], [18.5, 12], [21, 13], [20, 17], [18.5, 19], [17, 17]], [R.cyan[2], R.cyan[3], R.cyan[4]][glow]);
    // A light sweeps across it once per loop
    const at = P.i * 9 - 9;
    t.each((x, y, v) => v && Math.abs(x + (y - 15) * 0.5 - at) < 1.6 && t.set(x, y, mix(v, "#ffffff", 0.6)));
    im.blit(t);
  }, { fps: 9 }),
  obj("item_armor_piece", 26, 26, 4, (im, P) => {
    im.box(4, 4, 18, 18, R.red, 1);
    for (let j = 0; j < 4; j++) for (let i = 0; i < 3; i++) im.rect(5 + i * 6 - (j % 2) * 3 + (j % 2 && !i ? 3 : 0), 5 + j * 4, j % 2 && !i ? 2 : 5, 3, R.orange[2]).rect(5 + i * 6 - (j % 2) * 3 + (j % 2 && !i ? 3 : 0), 5 + j * 4, j % 2 && !i ? 2 : 5, 1, R.orange[4]);
    im.rect(22, 4, 2, 18, 0).line(3 + P.i * 6, 3, 3 + P.i * 6, 3, "#fff").set(3, 5 + P.i * 5, "#fff");
  }, { fps: 6 }),
  obj("item_energy", 18, 20, 4, (im, P) => {
    im.box(4, 5, 10, 13, R.green, 1).rect(7, 2, 4, 3, R.steel[3]).rect(5, 15 - P.i * 3, 8, 2 + P.i * 3, R.green[3]).poly([[10, 6], [6, 12], [9, 12], [8, 17], [12, 10], [9, 10]], "#ffffff");
  }, { fps: 6 }),
  obj("item_silicon", 20, 20, 4, (im, P) => {
    for (let i = 0; i < 3; i++) im.rect(1, 5 + i * 4, 18, 2, R.gold[3]).rect(5 + i * 4, 1, 2, 18, R.gold[3]);
    im.box(4, 4, 12, 12, R.dark, 2).rect(6, 6, 8, 8, R.purple[1]).rect(6 + (P.i % 2) * 4, 6 + (P.i >> 1) * 4, 4, 4, R.pink[3]);
  }, { fps: 6 }),
  obj("item_admin", 24, 24, 4, (im, P) => {
    const c = [R.yellow, R.pink, R.cyan, R.green][P.i], pts = [];
    for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * 0.628, r = i % 2 ? 4.6 : 10; pts.push([11.5 + C(a) * r, 12 + S(a) * r]); }
    im.poly(pts, c[2]).ell(11, 11, 4, 4, c[3]).rect(9, 10, 2, 3, INK).rect(13, 10, 2, 3, INK).set(9, 10, "#fff").set(13, 10, "#fff").rect(10, 14, 4, 1, INK);
  }, { fps: 10 }),
  ...["spread", "beam", "charge", "binary"].map((n, k) => obj(`item_weapon_${n}`, 30, 30, 4, (im, P) => {
    const q = [R.orange, R.cyan, R.pink, R.green][k];
    im.ell(14.5, 14.5, 13, 13, q[1]).ell(14.5, 14.5, 11.5, 11.5, R.navy[0]).line(6, 7, 9, 5, "#ffffff", 2);
    const g = weaponIcon(k + 1);
    im.blit(g, 6, 7 + (P.i % 2));
    for (let i = 0; i < 4; i++) im.set(14.5 + C(i * 1.57 + P.t * 1.57) * 13, 14.5 + S(i * 1.57 + P.t * 1.57) * 13, "#ffffff");
  }, { fps: 7 })),
];
function weaponIcon(k) {
  const g = new Img(18, 16), c = [R.blue, R.orange, R.cyan, R.pink, R.green][k];
  g.rect(1, 5, 9, 5, R.steel[2]).rect(1, 5, 9, 1, R.steel[4]).rect(3, 10, 3, 4, R.steel[1]).rect(3, 3, 4, 2, R.steel[3]);
  if (k === 0) g.rect(10, 4, 3, 7, R.steel[3]).rect(13, 5, 3, 5, c[3]);
  if (k === 1) g.poly([[10, 5], [15, 1], [15, 13], [10, 9]], c[2]).rect(15, 1, 1, 13, c[4]);
  if (k === 2) g.rect(10, 6, 7, 3, c[2]).rect(10, 7, 7, 1, "#ffffff").rect(11, 4, 1, 7, R.steel[3]).rect(14, 4, 1, 7, R.steel[3]);
  if (k === 3) g.ball(13, 7, 4, 4, c, { bias: 0.1 });
  if (k === 4) g.rect(10, 3, 6, 9, R.steel[1]).rows(11, 4, ["1.0", "1.0", "1.0"], { 1: c[3], 0: c[4] }).rows(11, 8, ["0.1", "0.1", "0.1"], { 1: c[3], 0: c[4] });
  return g.outline();
}

// ---------------------------------------------------------------- Shots and effects
const burst = (im, P, r0, r1, ramp, n, seed) => {
  const r = rng(seed), k = P.t, rad = r0 + (r1 - r0) * Math.sqrt(k), cx = im.w / 2 - 0.5, cy = im.h / 2 - 0.5;
  if (k < 0.75) for (let y = 0; y < im.h; y++) for (let x = 0; x < im.w; x++) {
    const d = Math.hypot(x - cx, y - cy) / rad;
    if (d > 1 || (k > 0.2 && d < (k - 0.2) * 1.7) || (k > 0.3 && bayer(x, y) < (k - 0.3) * 1.3)) continue;
    im.set(x, y, ramp[Math.max(0, Math.min(4, Math.round(4 - d * 2.4 - k * 2)))]);
  }
  for (let i = 0; i < n; i++) { const a = r() * PI2, d = rad * (0.6 + r() * 0.7), s = Math.max(1, 3 - k * 3); im.rect(cx + C(a) * d, cy + S(a) * d, s, s, ramp[4 - Math.min(3, Math.round(k * 3))]); }
};
const once = (n, fps) => ({ play: { n, fps } });
const spinning = (name, w, art) => obj(name, w, w, 8, (im, P) => { const t = new Img(w, w); art(t); im.blit(t.rot(P.t * PI2, w / 2 - 0.5, w / 2 - 0.5)); }, { fps: 18 });
const aimed = (name, w, art) => obj(name, w, w, { play: loop(1, 1), diag: loop(1, 1), down: loop(1, 1) }, (im, P) => { const t = new Img(w, w); art(t); im.blit(t.rot({ play: 0, diag: Math.PI / 4, down: Math.PI / 2 }[P.anim], w / 2 - 0.5, w / 2 - 0.5)); });
export const EFFECTS = [
  obj("effect_explosion", 48, 48, once(8, 18), (im, P) => burst(im, P, 6, 21, ["#4a0818", "#e02a38", "#f0701a", "#ffe052", "#ffffff"], 14, 4), { noline: true }),
  obj("effect_explosion_blue", 48, 48, once(8, 18), (im, P) => burst(im, P, 6, 21, ["#0b2a86", "#0f52d6", "#1f86ff", "#6cf0ff", "#ffffff"], 14, 6), { noline: true }),
  obj("effect_big_boom", 112, 112, once(9, 14), (im, P) => burst(im, P, 14, 52, ["#4a0818", "#e02a38", "#f0701a", "#ffe052", "#ffffff"], 40, 9), { noline: true }),
  obj("effect_puff", 24, 24, once(5, 18), (im, P) => { for (let i = 0; i < 5; i++) { const a = i * 1.26, d = 2 + P.i * 2; im.ball(11.5 + C(a) * d, 14 + S(a) * d * 0.5, 4 - P.i * 0.8, 4 - P.i * 0.8, R.white, { bias: 0.15 }); } }, { noline: true }),
  obj("effect_hit", 24, 24, once(4, 24), (im, P) => { for (let i = 0; i < 8; i++) { const a = i * 0.785, d0 = P.i * 2.4, d1 = 4 + P.i * 2.4; im.line(11.5 + C(a) * d0, 11.5 + S(a) * d0, 11.5 + C(a) * d1, 11.5 + S(a) * d1, i % 2 ? "#ffffff" : "#6cf0ff", P.i < 2 ? 2 : 1); } }, { noline: true }),
  obj("effect_sparkle", 16, 16, once(5, 14), (im, P) => { const l = [2, 5, 7, 4, 2][P.i]; im.line(7.5 - l, 7.5, 7.5 + l, 7.5, "#ffe052").line(7.5, 7.5 - l, 7.5, 7.5 + l, "#ffe052").rect(7, 7, 2, 2, "#ffffff"); }, { noline: true }),
  obj("effect_muzzle", 20, 20, once(3, 26), (im, P) => { const r = [5, 7, 3][P.i]; for (let i = 0; i < 8; i++) { const a = i * 0.785 + P.i * 0.4; im.line(6, 9.5, 6 + C(a) * r, 9.5 + S(a) * r, "#6cf0ff", 2); } im.ell(6, 9.5, r * 0.5, r * 0.5, "#ffffff"); }, { noline: true, pivot: [6, 10] }),
  obj("effect_warp", 64, 64, once(10, 16), (im, P) => { const k = P.t; for (let i = 0; i < 120; i++) { const a = i * 0.52 + k * 9, d = (((i * 13) % 31) / 31) * 30 * (1 - k * 0.7); im.rect(32 + C(a) * d, 32 + S(a) * d, 2, 2, [R.purple[3], R.pink[3], R.cyan[3], "#ffffff"][i % 4]); } }, { noline: true }),
  obj("effect_evolve", 96, 96, loop(6, 12) && { play: loop(6, 12) }, (im, P) => { for (let i = 0; i < 16; i++) { const a = (i / 16) * PI2 + P.t * 0.39, l = 28 + ((i * 7 + P.i * 5) % 18); im.poly([[48 + C(a - 0.05) * 14, 48 + S(a - 0.05) * 14], [48 + C(a) * l, 48 + S(a) * l], [48 + C(a + 0.05) * 14, 48 + S(a + 0.05) * 14]], i % 2 ? "#ffe052" : "#ffffff"); } }, { noline: true }),
  // Putting on armour: bricks fly in from all sides and lock into a ring
  obj("effect_armor_up", 72, 72, once(9, 18), (im, P) => {
    for (let i = 0; i < 12; i++) {
      const k = Math.min(1, P.i / 5), a = (i / 12) * PI2 + (1 - k) * 1.4, d = 20 + (1 - k) * 15, x = 35.5 + C(a) * d, y = 35.5 + S(a) * d;
      if (P.i < 7 || (i + P.i) % 3 === 0) im.box(x - 3, y - 2, 7, 4, i % 2 ? R.orange : R.red, 2);
    }
    if (P.i > 3) { const r = 17 + (P.i - 4) * 4; for (let k = 0; k < 40; k++) { const a = (k / 40) * PI2; if (P.i < 7 || k % 2) im.rect(35.5 + C(a) * r, 35.5 + S(a) * r, P.i < 6 ? 2 : 1, P.i < 6 ? 2 : 1, P.i < 6 ? "#ffffff" : R.yellow[3]); } }
  }, { noline: true }),
  // Player shots
  ...[["s", 5, 3], ["m", 7, 4], ["l", 9, 5.4]].map(([n, rx, ry]) => obj(`shot_av_${n}`, 26, 16, 2, (im, P) => { im.ell(15, 7.5, rx, ry, R.blue[2]).ell(16, 7.5, rx - 1.5, ry - 1.2, R.cyan[3]).ell(17, 7.5, rx - 3, Math.max(1, ry - 2.4), "#ffffff"); for (let i = 0; i < 3; i++) im.rect(2 + i * 3 + P.i, 6 + ((i + P.i) % 3), 2, 1, "#6cf0ff"); }, { noline: true, pivot: [15, 8], fps: 14 })),
  obj("shot_fire", 18, 18, 3, (im, P) => { im.ball(8.5, 8.5, 6 - P.i * 0.6, 6 - P.i * 0.6, ["#961028", "#e02a38", "#f0701a", "#ffe052", "#ffffff"], { bias: 0.2, lx: 0.5 }); im.poly([[4, 5], [0, 8 + P.i], [4, 12]], "#f0701a"); }, { noline: true, fps: 16 }),
  obj("shot_beam", 16, 14, 2, (im, P) => { im.rect(0, 2 + P.i, 16, 10 - P.i * 2, R.cyan[1]).rect(0, 3 + P.i, 16, 8 - P.i * 2, R.cyan[2]).rect(0, 5, 16, 4, R.cyan[4]).rect(0, 6, 16, 2, "#ffffff"); for (let i = 0; i < 4; i++) im.set(i * 4 + P.i * 2, i % 2 ? 2 : 11, "#ffffff"); }, { noline: true, fps: 20, pivot: [0, 7] }),
  ...[["s", 5], ["m", 8], ["l", 13]].map(([n, r]) => obj(`shot_charge_${n}`, 32, 32, 3, (im, P) => { im.ball(15.5, 15.5, r, r, R.pink, { bias: 0.12, dither: true }); for (let i = 0; i < 5; i++) { const a = i * 1.26 + P.t * 2; im.rect(15 + C(a) * (r + 1), 15 + S(a) * (r + 1), 2, 2, i % 2 ? "#ffffff" : R.purple[3]); } im.ell(15.5, 15.5, r * 0.4, r * 0.4, "#ffffff"); }, { noline: true, fps: 16 })),
  ...[["0", ["11111", "1...1", "1...1", "1...1", "1...1", "1...1", "11111"]], ["1", ["..1..", ".11..", "..1..", "..1..", "..1..", "..1..", ".111."]]].map(([n, rows]) => obj(`shot_bit_${n}`, 20, 20, 2, (im, P) => { im.ell(9.5, 9.5, 8, 8, P.i ? R.green[1] : R.green[0]); im.rows(7, 6, rows, { 1: P.i ? "#ffffff" : R.green[4] }); }, { fps: 12 })),
  // Enemy shots
  obj("shot_enemy_orb", 14, 14, 2, (im, P) => im.ball(6.5, 6.5, 4 + P.i * 0.6, 4 + P.i * 0.6, R.red, { bias: 0.15 }), { fps: 10 }),
  obj("shot_enemy_data", 14, 14, 2, (im, P) => { im.box(3, 3, 8, 8, P.i ? R.pink : R.purple, 2).rect(5, 5, 3, 3, "#ffffff"); }, { fps: 10 }),
  obj("shot_enemy_mail", 20, 16, 2, (im, P) => { im.rect(3, 3 + P.i, 14, 10, R.white[3]).line(3, 3 + P.i, 10, 8 + P.i, R.white[0]).line(16, 3 + P.i, 10, 8 + P.i, R.white[0]).rect(9, 8 + P.i, 3, 3, R.red[2]); }, { fps: 8 }),
  obj("shot_enemy_gear", 18, 18, 4, (im, P) => { for (let i = 0; i < 6; i++) { const a = i * 1.047 + P.t * 1.047; im.rect(8 + C(a) * 6 - 1, 8 + S(a) * 6 - 1, 4, 4, R.steel[2]); } im.ell(8.5, 8.5, 5, 5, R.steel[3]).ell(8.5, 8.5, 2, 2, INK); }, { fps: 14 }),
  obj("shot_enemy_fire", 18, 18, 3, (im, P) => { im.ball(9.5, 8.5, 5.4, 5.4, R.orange, { bias: 0.15 }); im.poly([[6, 4], [0, 8 + P.i], [6, 13]], R.red[2]).ell(10, 8.5, 2.4, 2.4, "#fffbc0"); }, { fps: 14 }),
  obj("shot_enemy_hook", 20, 22, 2, (im, P) => { im.line(10, 0, 10, 13, R.steel[3], 2).line(10, 13, 7, 17, R.steel[3], 2).line(7, 17, 3, 15, R.steel[3], 2).line(3, 15, 3, 11, R.steel[4], 2).set(4, 10, "#fff").rect(9, 0, 3, 2, P.i ? R.red[3] : R.red[2]); }, { fps: 6 }),
  // One for every enemy that shoots. Those with "diag" and "down" point where they fly
  obj("shot_enemy_spit", 14, 14, 3, (im, P) => im.ball(6.5, 6.5, 4.4 + S(P.t * PI2) * 0.7, 4.4 - S(P.t * PI2) * 0.7, R.lime, { bias: 0.1 }).set(4 + P.i, 9, R.lime[4]).set(9, 5 + P.i, R.lime[1]), { fps: 10 }),
  aimed("shot_enemy_stinger", 18, (im) => im.poly([[1, 5], [11, 7], [11, 10], [1, 12]], R.gold[1]).poly([[7, 6], [17, 8.5], [7, 11]], R.steel[3]).line(8, 7, 15, 8, "#ffffff").rect(3, 6, 1, 5, INK).rect(1, 6, 1, 5, R.yellow[3])),
  obj("shot_enemy_rivet", 14, 14, 4, (im, P) => im.ball(6.5, 6.5, 4.4, 4.4, R.steel, { bias: 0.08 }).ball(6.5, 6.5, 2.4, 2.4, R.cyan, { bias: 0.15 }).set(6.5 + C(P.t * PI2) * 3.4, 6.5 + S(P.t * PI2) * 3.4, "#ffffff"), { fps: 14 }),
  obj("shot_enemy_bomb", 20, 20, 4, (im, P) => tinyBomb(im, 9.5, 11, 5.4, P.i), { fps: 9 }),
  obj("shot_enemy_glitch", 18, 16, 4, (im, P) => { const q = rng(P.i * 5 + 2); for (let y = 0; y < 5; y++) { const o = Math.round((q() - 0.5) * 6); im.rect(5 + o, 3 + y * 2, 7, 2, ["#ff3fa8", "#6cf0ff", "#ffffff", "#7e3cd0"][(y + P.i) % 4]); } }, { fps: 14 }),
  obj("shot_enemy_spark", 20, 18, 4, (im, P) => { const q = rng(P.i * 9 + 4); im.ball(9.5, 9, 3.4, 3.4, ["#ffffff", R.yellow[4], R.yellow[3]], { bias: 0.1 }); for (let k = 0; k < 5; k++) { const a = k * 1.26 + P.i * 0.6, x = 9.5 + C(a) * 5, y = 9 + S(a) * 4; im.line(9.5, 9, x, y + (q() - 0.5) * 3, R.yellow[3]).line(x, y, x + C(a) * 3 + (q() - 0.5) * 3, y + S(a) * 3, k % 2 ? "#6cf0ff" : R.yellow[4]); } }, { fps: 16 }),
  // A tiny virus of its own: slow, but it follows you. One shot pops it
  obj("shot_enemy_spore", 20, 20, 4, (im, P) => { for (let k = 0; k < 7; k++) { const a = k * 0.898 + P.t * 0.898; im.line(9.5, 9.5, 9.5 + C(a) * 7, 9.5 + S(a) * 7, R.pink[1]).rect(9 + C(a) * 7, 9 + S(a) * 7, 2, 2, R.pink[3]); } im.ball(9.5, 9.5, 4.8, 4.8, R.pink, { bias: 0.06 }).rect(7, 8, 2, 3, "#ffffff").rect(11, 8, 2, 3, "#ffffff").set(8, 9, INK).set(12, 9, INK).line(6, 7, 8, 8, INK).line(13, 7, 11, 8, INK); }, { fps: 10 }),
  obj("shot_enemy_mine", 20, 20, 4, (im, P) => { for (let k = 0; k < 8; k++) { const a = k * 0.785; im.line(9.5, 9.5, 9.5 + C(a) * 7, 9.5 + S(a) * 7, R.cyan[1], k % 2 ? 1 : 2); } im.ball(9.5, 9.5, 5, 5, R.navy, { bias: 0.12 }).ell(9.5, 9.5, 2, 2, P.i % 2 ? R.red[3] : R.red[1]).set(7, 7, "#ffffff"); }, { fps: 7 }),
  spinning("shot_enemy_key", 20, (im) => im.ell(5, 9.5, 4, 4, R.gold[3]).ell(5, 9.5, 1.6, 1.6, 0).rect(8, 9, 10, 2, R.gold[2]).rect(8, 9, 10, 1, R.gold[4]).rect(14, 11, 2, 3, R.gold[2]).rect(17, 11, 1, 2, R.gold[2]).set(3, 7, "#ffffff")),
  aimed("shot_enemy_feather", 20, (im) => im.poly([[1, 9], [6, 5], [15, 7], [18, 9.5], [14, 12], [6, 13]], R.red[2]).line(4, 7, 14, 8, R.red[3]).line(1, 9, 18, 9, R.orange[4]).line(6, 11, 8, 13, INK).line(9, 11, 11, 13, R.red[1])),
  spinning("shot_enemy_shield", 30, (im) => im.poly([[15, 1], [26, 6], [24, 18], [15, 28], [6, 18], [4, 6]], R.blue[2]).poly([[15, 1], [15, 28], [6, 18], [4, 6]], R.blue[3]).rect(14, 6, 3, 15, "#ffffff").rect(9, 11, 13, 3, "#ffffff").line(5, 6, 15, 2, R.blue[4])),
  spinning("shot_enemy_clip", 20, (im) => im.line(3, 6, 15, 6, R.steel[3], 2).line(16, 7, 16, 12, R.steel[3], 2).line(15, 13, 5, 13, R.steel[2], 2).line(4, 12, 4, 10, R.steel[2], 2).line(5, 9, 12, 9, R.steel[4], 2)),
  obj("shot_enemy_pixel", 14, 14, 4, (im, P) => im.box(3, 3, 8, 8, [R.pink, R.cyan, R.yellow, R.green][P.i], 2).rect(5, 5, 2, 2, "#ffffff"), { fps: 12 }),
  // Hangs in the air as a "loading" ring, then goes
  obj("shot_enemy_lag", 20, 20, 8, (im, P) => { im.ell(9.5, 9.5, 5.4, 5.4, R.lav[1]).ell(9.5, 9.5, 2.6, 2.6, R.lav[3]); for (let k = 0; k < 8; k++) { const q = (P.i - k + 8) % 8; im.rect(9 + C(k * 0.785) * 6.4, 9 + S(k * 0.785) * 6.4, 2, 2, q < 1 ? "#ffffff" : q < 3 ? R.lav[3] : R.lav[1]); } }, { fps: 14 }),
  aimed("shot_enemy_cursor", 20, (im) => im.poly([[18, 9.5], [4, 2], [7, 8], [1, 8], [1, 11], [7, 11], [4, 17]], "#ffffff").line(4, 17, 17, 10, R.white[1]).line(1, 11, 7, 11, R.white[1])),
  obj("shot_enemy_scan", 12, 34, 3, (im, P) => { for (let y = 0; y < 30; y++) { const o = Math.round(S(y * 0.5 + P.i * 2.1) * 1.4), c = ["#ff3fa8", "#ffe052", "#6cf0ff", "#86e84a", "#7e3cd0"][Math.floor(y / 6)]; im.rect(4 + o, 2 + y, 4, 1, c).set(7 + o, 2 + y, "#ffffff"); } }, { fps: 14 }),
  obj("shot_enemy_close", 18, 18, 2, (im, P) => im.box(2, 2, 14, 14, R.red, P.i ? 3 : 2).line(5, 5, 12, 12, "#ffffff", 2).line(12, 5, 5, 12, "#ffffff", 2), { fps: 9 }),
  spinning("shot_enemy_bone", 22, (im) => bone(im, 10.5, 10.5, 0, 6)),
  obj("shot_shockwave", 24, 26, 3, (im, P) => { for (let y = 0; y < 22; y++) { const w = 3 + (y / 22) ** 2 * 7 + S(y * 0.8 + P.i * 2); im.rect(11 - w * 0.6, 3 + y, w, 1, y > 14 ? R.red[2] : y > 7 ? R.orange[3] : R.yellow[4]); } }, { fps: 14, pivot: [11, 25] }),
  // Firewall armour, drawn over the player. One look per level.
  ...[1, 2, 3, 4, 5].map((k) => obj(`armor_${k}`, 56, 56, 4, (im, P) => {
    const q = [R.orange, R.red, R.cyan, R.purple, R.gold][k - 1], n = 3 + k, r = 21 + (k > 3 ? 2 : 0);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * PI2 + (P.t * PI2) / n, x = 27.5 + C(a) * r, y = 27.5 + S(a) * r * 1.05;
      im.box(x - 3, y - 2, k > 2 ? 7 : 6, k > 2 ? 6 : 4, q, 2).set(x - 1, y - 1, "#ffffff");
      if (k > 1) for (let j = 1; j < 4; j++) { const b = a + (j / 4) * (PI2 / n); if ((j + P.i) % 2) im.set(27.5 + C(b) * r, 27.5 + S(b) * r * 1.05, q[3]); }
      if (k > 3) im.set(27.5 + C(a) * (r + 4), 27.5 + S(a) * (r + 4), q[4]);
    }
  }, { fps: 8 })),
];

// ---------------------------------------------------------------- HUD and map
const HEART = [".hh...hh.", "hwhh.hhhh", "hwhhhhhhd", "hhhhhhhhd", ".hhhhhhd.", "..hhhhd..", "...hhd...", "....d...."];
const pad = (w, h, f) => (im) => f(im);
const icon = (name, w, h, f, anims = 1) => obj(name, w, h, anims, f, { fps: 6 });
export const UI = [
  icon("ui_heart_full", 11, 10, (im) => im.rows(1, 1, HEART, { h: R.red[2], w: "#ffffff", d: R.red[1] })),
  icon("ui_heart_empty", 11, 10, (im) => im.rows(1, 1, HEART, { h: R.dark[2], w: R.dark[3], d: R.dark[1] })),
  icon("ui_shield_full", 11, 11, (im) => im.rows(1, 1, ["ooooooooo", "owooroooo", "rrrrrrrrr", "oooroooro", "rrrrrrrrr", ".ooorooo.", "..rrrrr..", "...ooo...", "....o...."], { o: R.orange[2], w: R.orange[4], r: R.orange[1] })),
  icon("ui_shield_empty", 11, 11, (im) => im.rows(1, 1, ["ooooooooo", "o.......o", "o.......o", "o.......o", "o.......o", ".o.....o.", "..o...o..", "...o.o...", "....o...."], { o: R.dark[3] })),
  icon("ui_disk_full", 13, 13, (im) => im.box(1, 1, 11, 11, R.blue, 2).rect(4, 1, 5, 4, R.steel[3]).rect(7, 2, 1, 2, INK).rect(3, 6, 7, 6, "#ffffff").rect(4, 8, 5, 1, R.red[2])),
  icon("ui_disk_empty", 13, 13, (im) => im.rect(1, 1, 11, 11, R.dark[1]).frame(1, 1, 11, 11, R.dark[3]).rect(4, 1, 5, 3, R.dark[2])),
  icon("ui_byte", 11, 11, (im) => im.ell(5, 5, 4, 4, R.cyan[2]).ell(5, 5, 2.6, 2.6, R.cyan[3]).rect(5, 3, 1, 5, R.cyan[0])),
  icon("ui_chip", 13, 13, (im) => { for (let i = 0; i < 2; i++) im.rect(1, 4 + i * 4, 11, 1, R.gold[3]).rect(4 + i * 4, 1, 1, 11, R.gold[3]); im.box(3, 3, 7, 7, R.purple, 2); }),
  ...[0, 1, 2, 3, 4].map((k) => ({ ...icon(`ui_weapon_${k}`, 18, 16, () => {}), draw: () => [["art", weaponIcon(k)]] })),
  // Map nodes
  icon("map_node_locked", 28, 24, (im) => im.ball(13.5, 14, 11, 7, R.dark).ell(13.5, 12, 8, 4.6, R.dark[2]).rect(10, 9, 8, 6, R.steel[2]).frame(11, 5, 6, 5, R.steel[3]).rect(13, 11, 2, 2, INK)),
  icon("map_node_open", 28, 24, (im, P) => im.ball(13.5, 14, 11, 7, R.blue).ell(13.5, 12, 8, 4.6, P.i % 2 ? R.cyan[4] : R.cyan[3]).ell(13.5, 12, 5 - (P.i % 2), 2.6, "#ffffff"), 2),
  icon("map_node_done", 28, 24, (im) => im.ball(13.5, 14, 11, 7, R.green).ell(13.5, 12, 8, 4.6, R.green[3]).line(9, 11, 12, 14, "#ffffff", 2).line(12, 14, 18, 9, "#ffffff", 2)),
  icon("map_node_gold", 28, 24, (im, P) => { im.ball(13.5, 14, 11, 7, R.gold).ell(13.5, 12, 8, 4.6, R.gold[3]); const p = []; for (let i = 0; i < 10; i++) { const a = -1.57 + i * 0.628, r = i % 2 ? 2.4 : 5.6; p.push([13.5 + C(a) * r, 11.5 + S(a) * r * 0.85]); } im.poly(p, "#ffffff"); im.set(6 + P.i * 5, 9, "#ffffff"); }, 4),
  icon("map_node_boss", 34, 36, (im, P) => { im.ball(16.5, 28, 14, 7, R.red).box(6, 9, 21, 18, R.dark, 2); for (const x of [6, 14, 22]) im.rect(x, 5, 5, 4, R.dark[3]); im.rect(13, 18, 8, 9, INK).rect(9, 13, 4, 4, P.i % 2 ? "#ffe052" : "#ff4a5e").rect(21, 13, 4, 4, P.i % 2 ? "#ffe052" : "#ff4a5e").line(16, 5, 16, 0, R.steel[3]).poly([[17, 1], [24, 2 + P.i % 2], [17, 5]], R.red[2]); }, 2),
  icon("map_node_boss_done", 34, 36, (im) => { im.ball(16.5, 28, 14, 7, R.green).poly([[5, 27], [6, 17], [10, 20], [13, 14], [17, 21], [22, 16], [27, 27]], R.steel[1]).line(16, 18, 16, 3, R.steel[3]).poly([[17, 3], [27, 5], [17, 10]], R.green[3]); }),
  icon("map_node_bonus", 28, 28, (im, P) => { im.ball(13.5, 19, 11, 6, R.gold).box(7, 8, 14, 11, R.brown, 2).rect(7, 12, 14, 2, R.gold[3]).rect(12, 11, 4, 5, R.gold[4]).set(8 + P.i * 6, 5 - P.i, "#ffffff").set(14, 5 + P.i, "#ffe052"); }, 2),
  icon("map_node_warp", 28, 28, (im, P) => { im.ball(13.5, 18, 11, 7, R.purple); for (let k = 0; k < 40; k++) { const a = k * 0.5 + P.t * PI2; im.set(13.5 + C(a) * k * 0.22, 14 + S(a) * k * 0.16, k % 2 ? R.pink[3] : "#ffffff"); } }, 4),
  icon("map_path_dot", 8, 8, (im) => im.ball(3.5, 3.5, 2.4, 2.4, R.white)),
  icon("map_path_dot_off", 8, 8, (im) => im.ball(3.5, 3.5, 2, 2, R.dark)),
  icon("map_path_dot_secret", 8, 8, (im) => im.ball(3.5, 3.5, 2.4, 2.4, R.pink)),
  icon("ui_arrow", 14, 12, (im, P) => im.poly([[2, 2 + P.i], [11, 2 + P.i], [6.5, 9 + P.i]], R.yellow[3]), 2),
];

// ---------------------------------------------------------------- Logo
const GLYPH = {
  B: ["111110", "110011", "110011", "111110", "110011", "110011", "111110"], Y: ["110011", "110011", "110011", "011110", "001100", "001100", "001100"],
  T: ["111111", "111111", "001100", "001100", "001100", "001100", "001100"], E: ["111111", "110000", "110000", "111110", "110000", "110000", "111111"],
  S: ["011111", "110000", "110000", "011110", "000011", "000011", "111110"], I: ["111111", "001100", "001100", "001100", "001100", "001100", "111111"],
  Z: ["111111", "000011", "000110", "001100", "011000", "110000", "111111"],
};
function word(im, text, x0, y0, k, ramp, P) {
  [...text].forEach((ch, n) => {
    const g = GLYPH[ch], x = x0 + n * (6 * k + k), hop = P.i === (n * 2 + 2) % 12 ? -1 : 0;
    const on = (i, j) => g[j]?.[i] === "1";
    for (let d = 4; d > 0; d--) g.forEach((r, j) => [...r].forEach((c, i) => c === "1" && im.rect(x + i * k + d * 0.7, y0 + hop + j * k + d, k, k, d > 3 ? INK : ramp[0])));
    g.forEach((r, j) => [...r].forEach((c, i) => {
      if (c !== "1") return;
      for (let v = 0; v < k; v++) for (let u = 0; u < k; u++) {
        const yy = (j * k + v) / (7 * k), shine = Math.abs((x + i * k + u + (j * k + v) * 0.6) - P.t * 340) < 5;
        im.set(x + i * k + u, y0 + hop + j * k + v, shine ? "#ffffff" : ramp[Math.max(1, Math.min(4, Math.floor(4.4 - yy * 3.4 + bayer(x + u, v + j) - 0.5)))]);
      }
      if (!on(i, j - 1)) im.rect(x + i * k, y0 + hop + j * k, k, 1, ramp[4]);
    }));
  });
}
export const LOGO = [{
  name: "ui_logo", w: 232, h: 104, pivot: [116, 52], anims: { idle: loop(12, 10) },
  draw(P) {
    const a = new Img(232, 104), b = new Img(232, 104), c = new Img(232, 104);
    word(a, "BYTE", 22, 6, 5, R.blue, P);
    word(b, "SIZE", 76, 47, 5, R.pink, P);
    c.box(150, 88, 74, 13, R.navy, 1).rect(151, 89, 72, 11, INK);
    c.rows(156, 91, ["g.g.ggg.ggg......gg....ggg", "g.g.g...g.g.......g....g.g", "g.g.gg..gg........g....g.g", "g.g.g...g.g.......g....g.g", ".g..ggg.g.g.g....ggg.g.ggg"].map((r) => r.replace(/./g, "$&$&")), { g: P.i % 6 === 5 ? "#ffffff" : R.green[3] });
    return [["word_byte", a.outline()], ["word_size", b.outline()], ["version", c.outline()]];
  },
}];
