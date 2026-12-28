/* The five world bosses. All face right. */
import { Img, R, INK, dissolve, flat, rng, mix, bayer } from "./px.mjs";

const PI2 = Math.PI * 2, S = Math.sin, C = Math.cos, ro = Math.round;
const A = {
  idle: { n: 6, fps: 7, loop: true }, move: { n: 6, fps: 10, loop: true }, warn: { n: 2, fps: 10, loop: true },
  attack_a: { n: 4, fps: 9 }, attack_b: { n: 4, fps: 9 }, hurt: { n: 2, fps: 12 }, phase: { n: 4, fps: 8, loop: true }, defeat: { n: 8, fps: 7 },
};

function boss(name, w, h, art, pivot, pad = 0) {
  h += pad;
  const pose = (P) => ({
    ...P, bob: S(P.t * PI2), dead: P.anim === "hurt" || P.anim === "defeat",
    a: P.anim === "attack_a" ? [0.3, 1, 0.9, 0.4][P.i] : 0, b: P.anim === "attack_b" ? [0.3, 1, 0.9, 0.4][P.i] : 0,
    warn: P.anim === "warn" ? 1 : 0, rage: P.anim === "phase" ? 1 : 0, walk: P.anim === "move" ? P.t : 0, moving: P.anim === "move",
  });
  const paint = (P) => {
    const L = [];
    art((n, ol = true) => { const im = new Img(w, h); im.oy = pad; L.push([n, im, ol]); return im; }, P);
    return L.map(([n, im, ol]) => [n, ol ? im.outline() : im]);
  };
  return {
    name: `boss_${name}`, id: name, w, h, pivot: pivot ?? [ro(w / 2), h - 4], anims: A,
    draw(P0) {
      const P = pose(P0);
      if (P0.anim === "defeat") {
        const base = flat(paint({ ...P, i: 0, t: 0 }), w, h), k = P0.i;
        if (k < 3) return [["body", k % 2 ? base.recolor((v, x, y) => ((x + y) % 3 ? "#ffffff" : "#ff6a5e")) : base.map((x, y) => [x + S(y * 0.8 + k) * 2, y])]];
        return [["body", dissolve(base, (k - 2) / 6, w + h)]];
      }
      const L = paint(P);
      if (P0.anim === "hurt") return L.map(([n, im]) => [n, im.map((x, y) => [x + (P0.i ? 2 : -2), y])]);
      if (P.warn) return L.map(([n, im]) => [n, im.scale(1.03, 0.95, w / 2, h - 4)]);
      if (P.rage) return [["shock", ring(w, h, P0.i)], ...L.map(([n, im]) => [n, im.scale(P0.i % 2 ? 1.05 : 0.97, P0.i % 2 ? 1.05 : 0.97, w / 2, h / 2).recolor((v, x, y) => (P0.i % 2 && (x + y) % 2 ? mix(v, "#ff3f6a", 0.5) : v))])];
      return L;
    },
  };
}
function ring(w, h, i) {
  const o = new Img(w, h), r = 20 + i * 12;
  for (let a = 0; a < 140; a++) o.rect(w / 2 + C(a * 0.045) * r, h / 2 + S(a * 0.045) * r, 2, 2, a % 3 ? "#ff3fa8" : "#ffffff");
  return o;
}
function eye(im, x, y, w, h, P, o = {}) {
  if (P.dead) { im.line(x, y, x + w - 1, y + h - 1, o.x ?? "#ffffff", 2).line(x + w - 1, y, x, y + h - 1, o.x ?? "#ffffff", 2); return; }
  const c = P.rage || P.warn ? ["#ffffff", "#ffe052"] : o.c ?? ["#ffffff", "#e02a38"];
  im.ell(x + w / 2 - 0.5, y + h / 2 - 0.5, w / 2, h / 2, c[0]);
  im.ell(x + w * 0.62, y + h * 0.55, w * 0.24, h * 0.3, c[1]).rect(x + w * 0.62, y + h * 0.5, Math.max(1, w * 0.16), Math.max(1, h * 0.25), INK);
  const s = o.slant ?? 1;
  im.poly([[x - 2, y - 2], [x + w + 1, y - 2], [x + w + 1, y + (s > 0 ? h * 0.42 : 0)], [x - 2, y + (s > 0 ? 0 : h * 0.42)]], o.lid ?? INK);
}
function teeth(im, x, y, w, h, open, o = {}) {
  im.rect(x, y, w, h + open, o.c ?? "#1a0410");
  for (let i = 0; i < w - 2; i += 4) {
    im.poly([[x + i, y], [x + i + 3, y], [x + i + 1.5, y + 3 + open * 0.3]], "#ffffff");
    if (open > 2) im.poly([[x + i + 2, y + h + open - 1], [x + i + 5, y + h + open - 1], [x + i + 3.5, y + h + open - 4]], R.white[2]);
  }
}

export const BOSSES = [
  // 1. TROJAN HORSE: a wooden gift horse on wheels. The hatch in its side lets malware out.
  boss("trojan_horse", 128, 112, (l, P) => {
    const W = R.brown, roll = P.walk * PI2, bob = ro(P.bob * 1.2) - ro(P.a * 3), wood = (x, y) => W[(y + (S(x * 0.35 + y * 0.12) * 1.4 | 0)) % 6 === 0 ? 1 : (x * 7 + y * 13) % 41 === 0 ? 3 : 2];
    const t = l("tail");
    for (let i = 0; i < 4; i++) t.line(22, 46 + bob + i * 2, 8 - i, 62 + i * 5 + S(P.t * PI2 + i) * 4, [R.red[2], R.cyan[2], R.yellow[2], R.green[2]][i], 2);
    const legs = l("legs");
    for (const x of [28, 40, 68, 80]) legs.box(x, 70 + bob, 9, 24 - bob, W, x % 8 === 4 ? 2 : 1).rect(x, 82, 9, 2, R.steel[2]);
    const base = l("cart");
    base.box(14, 92, 90, 8, W, 1).rect(14, 92, 90, 2, W[3]);
    for (let i = 0; i < 9; i++) base.set(18 + i * 10, 96, R.steel[4]).set(19 + i * 10, 97, R.steel[1]);
    const wh = l("wheels");
    for (const x of [28, 59, 90]) {
      wh.ball(x, 102, 8, 8, R.steel).ell(x, 102, 5, 5, W[1]).ell(x, 102, 1.6, 1.6, R.gold[3]);
      for (let k = 0; k < 4; k++) wh.line(x, 102, x + C(roll + k * 1.57) * 5, 102 + S(roll + k * 1.57) * 5, W[3]);
    }
    const b = l("body");
    b.poly([[18, 44 + bob], [28, 34 + bob], [84, 34 + bob], [94, 46 + bob], [92, 70 + bob], [82, 78 + bob], [28, 78 + bob], [18, 68 + bob]], wood);
    b.line(20, 44 + bob, 28, 35 + bob, W[4]).line(28, 35 + bob, 84, 35 + bob, W[4]).line(28, 77 + bob, 84, 77 + bob, W[0], 2);
    for (const x of [30, 48, 78]) b.line(x, 36 + bob, x, 76 + bob, W[0]);
    // circuit traces burned into the wood
    b.line(22, 60 + bob, 34, 60 + bob, R.cyan[2]).line(34, 60 + bob, 40, 54 + bob, R.cyan[2]).ball(41, 53 + bob, 1.5, 1.5, R.cyan).line(80, 42 + bob, 88, 50 + bob, R.cyan[2]).line(88, 50 + bob, 88, 62 + bob, R.cyan[2]).ball(88, 63 + bob, 1.5, 1.5, R.cyan);
    const hatch = l("hatch"), op = P.b * 12;
    hatch.rect(50, 48 + bob, 24, 22, "#0a0a16");
    if (op > 4) for (const [x, y] of [[54, 54], [63, 58], [56, 63]]) hatch.rect(x, y + bob, 3, 3, "#ff4a5e").rect(x + 5, y + bob, 3, 3, "#ff4a5e");
    hatch.box(50, 48 + bob - op, 24, 22 - op, W, 3).rect(52, 58 + bob - op * 1.4, 20, 2, R.steel[2]).rect(64, 50 + bob - op, 6, 3, R.gold[3]);
    const nk = l("neck"), hx = ro(P.a * 6), hy = bob - ro(P.a * 5) + (P.warn ? 4 : 0);
    nk.poly([[70, 40 + bob], [82, 14 + hy], [100, 16 + hy], [96, 50 + bob]], wood).line(71, 38 + bob, 82, 15 + hy, W[4]);
    const mane = l("mane");
    for (let i = 0; i < 7; i++) mane.line(82 + i * 1.4, 8 + hy + i, 68 - i * 0.5 + S(P.t * PI2 + i) * 2, 12 + hy + i * 5, [R.red, R.cyan, R.yellow, R.green][i % 4][2], 2.4);
    const h = l("head");
    h.poly([[82, 8 + hy], [98, 4 + hy], [120 + hx, 20 + hy], [121 + hx, 32 + hy], [110 + hx, 36 + hy], [84, 26 + hy]], wood).line(84, 8 + hy, 98, 5 + hy, W[4]).line(98, 5 + hy, 119 + hx, 20 + hy, W[4]);
    h.poly([[84, 8 + hy], [86, -1 + hy + 2], [92, 6 + hy]], W[3]).poly([[93, 5 + hy], [97, 0 + hy], [100, 6 + hy]], W[2]);
    eye(h, 94, 11 + hy, 10, 9, P, { lid: W[1] });
    h.rect(114 + hx, 23 + hy, 3, 2, INK);
    const jaw = l("jaw"), j = ro(P.a * 7 + P.rage * 6);
    jaw.poly([[92, 28 + hy], [116 + hx, 34 + hy + j], [112 + hx, 40 + hy + j], [92, 34 + hy + j * 0.5]], W[1]);
    for (let i = 0; i < 5; i++) jaw.rect(98 + i * 4 + hx * 0.6, 30 + hy + j * 0.3 + i, 3, 3, "#fff");
    const rib = l("ribbon");
    rib.rect(38, 34 + bob, 6, 44, R.red[2]).rect(38, 34 + bob, 2, 44, R.red[3]).ball(35, 30 + bob, 6, 4, R.red).ball(47, 30 + bob, 6, 4, R.red).ball(41, 32 + bob, 3, 3, R.red, { bias: 0.15 });
    // Words on sprites that turn around read the same in a mirror
    rib.box(20, 64 + bob, 19, 9, R.white, 3).rows(22, 66 + bob, ["f...f.fff.f...f", "f.f.f.f.f.f.f.f", "f.f.f.f.f.f.f.f", ".f.f..fff..f.f."], { f: "#e02a38" });
  }, [60, 117], 8),

  // 2. EMAIL SCAM: a very important message from a very real prince.
  boss("email_scam", 132, 116, (l, P) => {
    const y = 14 + ro(P.bob * 3), W = R.white, op = P.a * 10 + P.rage * 8 + (P.warn ? 3 : 0);
    const back = l("arm_back");
    back.limb(28, 58 + y, 12, 66 + y - P.b * 24, 5, R.navy).ball(11, 68 + y - P.b * 26, 7, 7, W, { bias: 0.1 });
    const paper = l("letter");
    if (op > 2) {
      paper.rect(40, 8 + y - op, 48, 30, "#fffbe0").rect(40, 8 + y - op, 48, 1, "#ffffff");
      paper.rows(45, 11 + y - op, ["g.g.ggg.g.g...g.g.ggg.g.g.g", "g.g.g.g.g.g...g.g.g.g.ggg.g", ".g..g.g.g.g...ggg.g.g.ggg..", ".g..ggg.ggg...ggg.ggg.g.g.g"], { g: "#167a2c" });
      for (let i = 0; i < 3; i++) paper.rect(45, 19 + y - op + i * 4, 36 - i * 6, 1, W[1]);
    }
    const b = l("body");
    b.rect(22, 34 + y, 84, 54, W[3]).rect(22, 34 + y, 3, 54, "#fff").rect(103, 34 + y, 3, 54, W[1]).rect(22, 85 + y, 84, 3, W[1]);
    for (let i = 0; i < 14; i++) b.rect(22 + i * 6, 86 + y, 3, 2, i % 2 ? R.red[2] : R.blue[2]).rect(22 + i * 6, 34 + y, 3, 2, i % 2 ? R.blue[2] : R.red[2]);
    b.line(24, 85 + y, 56, 62 + y, W[1], 2).line(104, 85 + y, 72, 62 + y, W[1], 2);
    b.box(84, 66 + y, 15, 17, R.green, 2).rect(86, 68 + y, 11, 13, R.green[3]).ball(91, 73 + y, 3, 3, R.gold).rect(87, 78 + y, 9, 2, R.gold[2]);
    const f = l("flap");
    f.poly([[22, 34 + y], [106, 34 + y], [64, 66 + y - op]], W[4]).line(22, 34 + y, 64, 66 + y - op, W[1], 2).line(106, 34 + y, 64, 66 + y - op, W[1], 2);
    f.ball(64, 62 + y - op, 7, 6, R.red).rows(61, 59 + y - op, ["..w..", ".www.", "w.w..", ".www.", "..w.w", ".www."], { w: R.red[4] });
    const face = l("face");
    eye(face, 38, 39 + y, 16, 14, P, { slant: 1, lid: W[4], c: ["#fff8c0", "#167a2c"] });
    eye(face, 73, 39 + y, 16, 14, P, { slant: -1, lid: W[4], c: ["#fff8c0", "#167a2c"] });
    face.line(36, 36 + y, 55, 41 + y, INK, 2).line(72, 41 + y, 91, 36 + y, INK, 2);
    teeth(face, 44, 70 + y, 38, 6, ro(op * 0.8 + P.b * 4));
    face.rect(60, 70 + y, 3, 4, R.gold[3]);
    const m = l("moustache");
    m.poly([[62, 66 + y], [46, 70 + y], [38, 64 + y], [48, 65 + y]], R.brown[0]).poly([[64, 66 + y], [80, 70 + y], [88, 64 + y], [78, 65 + y]], R.brown[0]);
    const c = l("crown");
    c.poly([[42, 34 + y], [38, 16 + y], [50, 25 + y], [64, 10 + y], [78, 25 + y], [90, 16 + y], [86, 34 + y]], R.gold[3]).rect(42, 29 + y, 45, 5, R.gold[2]).rect(42, 29 + y, 45, 1, R.gold[4]).line(40, 18 + y, 44, 33 + y, R.gold[4], 2);
    for (const [x, q] of [[50, R.red], [64, R.cyan], [78, R.green]]) c.ball(x, 31 + y, 2.5, 2.5, q);
    for (const [x, yy] of [[38, 15], [64, 9], [90, 15]]) c.ball(x, yy + y, 2.6, 2.6, R.red);
    const a = l("arm_hook"), ax = 118 + P.b * 4, ay = 62 + y - P.b * 22 + P.a * 6;
    a.limb(102, 58 + y, ax - 4, ay, 5, R.navy).ball(ax - 2, ay, 7, 7, W, { bias: 0.1 });
    a.line(ax, ay - 4, ax, ay - 26, W[1]).line(ax, ay - 26, ax + 5, ay - 30, R.steel[3], 2).line(ax + 5, ay - 30, ax + 8, ay - 25, R.steel[3], 2).line(ax + 8, ay - 25, ax + 4, ay - 21, R.steel[3], 2).set(ax + 3, ay - 23, "#fff");
  }, [64, 108]),

  // 3. BINARY CODE: thousands of digits that agree on a shape, for now.
  boss("binary_code", 120, 120, (l, P) => {
    const cx = 60, cy = 58, r = rng(5), ONE = [".1", "11", ".1", ".1", "11"], ZERO = ["111", "1.1", "1.1", "1.1", "111"];
    const shape = (x, y) => {
      const u = (x - cx) / 46, v = (y - cy) / 48;
      if (P.a) { const d = Math.hypot(u * 1.2, v); return d < 1 && d > 0.52 ? 1 : 0; }
      if (P.b) return Math.abs(u) < 0.3 && Math.abs(v) < 1 ? 1 : v < -0.45 && u < 0 && u > -0.7 && v > -1 + Math.abs(u + 0.2) * 0.4 && v < -0.5 + u * 0 ? 1 : v > 0.74 && Math.abs(u) < 0.75 && v < 1 ? 1 : 0;
      // default: a skull-like face with drifting arms of code
      const head = Math.hypot(u * 1.15, (v + 0.2) * 1.3) < 0.8, jaw = Math.abs(u) < 0.42 && v > 0.2 && v < 0.78;
      const arm = Math.abs(Math.abs(u) - 0.86) < 0.13 && v > -0.1 + S(P.t * PI2 + u * 3) * 0.12 && v < 0.6 + S(P.t * PI2 + u * 4) * 0.15;
      return head || jaw || arm ? 1 : 0;
    };
    const G = P.a ? R.cyan : P.b ? R.yellow : P.rage || P.warn ? R.pink : R.green;
    const back = l("glow", false), b = l("digits"), hi = l("bright_digits", false);
    for (let j = 0; j < 17; j++) for (let i = 0; i < 24; i++) {
      const jx = P.moving ? S(P.t * PI2 + j * 0.6) * 3 : S(P.t * PI2 + j * 0.4) * 1, x = 4 + i * 5 + jx, y = 4 + j * 7, k = r(), k2 = (k * 7 + P.t + j * 0.13) % 1;
      if (!shape(x + 1, y + 2)) { if (k > 0.965) hi.rows(x, y + ((P.i * 3) % 7), k > 0.98 ? ONE : ZERO, { 1: G[1] }); continue; }
      back.rect(x - 1, y - 1, 6, 8, G[0]);
      const bit = (k * 97 + P.i) % 2 < 1;
      (k2 > 0.82 ? hi : b).rows(ro(x), y, bit ? ONE : ZERO, { 1: k2 > 0.82 ? "#ffffff" : k2 > 0.4 ? G[3] : G[2] });
    }
    const f = l("face");
    const ey = cy - 24;
    if (P.a || P.b) {
      f.ball(cx, P.a ? cy : cy - 18, 12, 11, R.red, { dither: true });
      eye(f, cx - 8, (P.a ? cy : cy - 18) - 7, 17, 15, P, { lid: R.red[1], c: ["#ffffff", "#0a84a8"] });
    } else {
      for (const s of [-1, 1]) {
        f.poly([[cx + s * 6, ey + 10], [cx + s * 30, ey - 2], [cx + s * 26, ey + 16], [cx + s * 10, ey + 18]], "#04120a");
        if (P.dead) f.line(cx + s * 12, ey + 4, cx + s * 24, ey + 14, "#fff", 2).line(cx + s * 24, ey + 4, cx + s * 12, ey + 14, "#fff", 2);
        else f.poly([[cx + s * 11, ey + 10], [cx + s * 25, ey + 3], [cx + s * 22, ey + 13], [cx + s * 13, ey + 15]], P.warn ? "#ffffff" : "#ff4a5e").rect(cx + s * 18, ey + 7, 3, 5, "#fff");
      }
      f.poly([[cx, cy], [cx - 4, cy + 8], [cx + 4, cy + 8]], "#04120a");
      f.rect(cx - 18, cy + 16, 36, 12 + P.warn * 3, "#04120a");
      for (let i = 0; i < 6; i++) f.rect(cx - 16 + i * 6, cy + 17, 4, 4, "#dcff9a").rect(cx - 16 + i * 6, cy + 23 + P.warn * 3, 4, 4, "#86e84a");
    }
  }, [60, 112]),

  // 4. HACKER-INFECTED VIRUS: a virus in a hoodie. It learned to type.
  boss("hacker_virus", 136, 124, (l, P) => {
    const cx = 66, y = 60 + ro(P.bob * 2), V = R.red, D = R.dark;
    const s = l("spikes");
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * PI2 + 0.1 + S(P.t * PI2 + i) * 0.05, len = 46 + S(P.t * PI2 + i * 1.7) * 2 + P.a * 7 + P.rage * 6;
      s.line(cx + C(a) * 34, y + S(a) * 34, cx + C(a) * len, y + S(a) * len, V[1], 5).ball(cx + C(a) * (len + 2), y + S(a) * (len + 2), 5, 5, i % 2 ? V : R.purple, { bias: 0.05 });
    }
    const b = l("body");
    b.ball(cx, y, 38, 37, V, { dither: true, bias: -0.05 });
    for (const [u, v, q] of [[-26, 14, 4], [24, 20, 5], [-14, 28, 4], [30, -4, 3], [-31, -6, 3]]) b.ball(cx + u, y + v, q, q, R.purple);
    const h = l("hood");
    h.poly([[cx - 37, y + 16], [cx - 36, y - 16], [cx - 20, y - 38], [cx + 2, y - 47], [cx + 24, y - 36], [cx + 37, y - 14], [cx + 37, y + 16], [cx + 26, y + 26], [cx - 26, y + 26]], (x, yy) => (x < cx - 24 ? D[3] : x > cx + 24 ? D[1] : D[2]));
    h.line(cx - 35, y - 14, cx - 19, y - 37, D[4], 2).line(cx - 19, y - 37, cx + 2, y - 46, D[4], 2).line(cx - 12, y - 40, cx - 6, y - 32, D[1], 2);
    h.ell(cx + 2, y - 2, 27, 24, "#05050c").ell(cx + 2, y - 2, 25, 22, "#0a0a16");
    for (const u of [-1, 1]) h.line(cx + 2 + u * 9, y + 23, cx + 2 + u * 10, y + 35 + S(P.t * PI2 + u) * 2, "#ffffff", 2).rect(cx + 1 + u * 10, y + 35, 3, 4, R.steel[3]);
    const f = l("face");
    // scrolling code inside the hood
    for (let i = 0; i < 9; i++) for (let j = 0; j < 5; j++) if ((i * 7 + j * 5 + P.i) % 4 === 0 && Math.hypot((i - 4) * 5, (j - 2) * 8) < 20) f.rect(cx - 19 + i * 5, y - 20 + ((j * 8 + P.i * 2) % 36), 2, 3, "#0b3d1a");
    const gc = P.warn || P.rage ? ["#ffffff", "#ffe052"] : ["#86e84a", "#35b83a"];
    for (const u of [-1, 1]) {
      const ex = cx + 3 + u * 11;
      if (P.dead) f.line(ex - 5, y - 10, ex + 5, y, "#86e84a", 2).line(ex + 5, y - 10, ex - 5, y, "#86e84a", 2);
      else f.poly([[ex - 7, y - (u < 0 ? 12 : 6)], [ex + 7, y - (u < 0 ? 6 : 12)], [ex + 6, y + 2], [ex - 6, y + 2]], gc[1]).poly([[ex - 5, y - (u < 0 ? 9 : 5)], [ex + 5, y - (u < 0 ? 5 : 9)], [ex + 4, y], [ex - 4, y]], gc[0]).rect(ex, y - 5, 3, 5, "#05050c");
    }
    const mo = ro(P.a * 6 + P.rage * 5);
    f.rect(cx - 10, y + 8, 26, 3 + mo, gc[1]);
    for (let i = 0; i < 6; i++) f.rect(cx - 9 + i * 4, y + 8 + (i % 2), 3, 2 + mo * 0.5, gc[0]);
    const k = l("laptop"), ky = y + 40 + ro(P.b * 3);
    k.poly([[cx - 26, ky - 14], [cx + 26, ky - 14], [cx + 30, ky + 4], [cx - 30, ky + 4]], R.steel[1]).poly([[cx - 24, ky - 12], [cx + 24, ky - 12], [cx + 27, ky + 1], [cx - 27, ky + 1]], R.steel[2]);
    k.rows(cx - 5, ky - 11, [".wwwwwww.", "wwwwwwwww", "w..www..w", "w..www..w", "www.w.www", ".wwwwwww.", "..w.w.w.."], { w: P.b ? "#ff6a5e" : "#86e84a" });
    k.box(cx - 32, ky + 4, 64, 5, R.steel, 2);
    const g = l("hands");
    for (const u of [-1, 1]) {
      const tap = P.b ? ((P.i + (u > 0)) % 2) * 4 : ((P.i + (u > 0 ? 3 : 0)) % 6 < 2 ? 2 : 0), hx = cx + u * (34 + P.a * 18), hy = ky - 4 - tap - P.a * 34;
      g.limb(cx + u * 34, y + 14, hx, hy - 2, 6, D, 2).ball(hx, hy + 1, 7, 6, V, { bias: 0.1 }).ball(hx - u * 4, hy + 5, 2, 3, V, { bias: 0.1 }).ball(hx, hy + 6, 2, 3, V, { bias: 0.1 });
    }
  }, [66, 114]),

  // 5. THE MASTER VIRUS: everything bad that was ever downloaded, wearing a crown of cables.
  boss("master_virus", 160, 144, (l, P) => {
    const cx = 80, y = 62 + ro(P.bob * 2.5), Pp = R.purple, D = R.dark, hot = P.rage || P.warn;
    const ten = l("cables");
    for (let i = 0; i < 8; i++) {
      const u = i - 3.5, ph = P.t * PI2 + i;
      let x0 = cx + u * 11, y0 = y + 36;
      for (let j = 1; j <= 7; j++) {
        const x1 = cx + u * (11 + j * 2.1) + S(ph + j * 0.7) * j * 0.8 + P.b * u * 1.5, y1 = y + 36 + j * 6 - P.b * j * 1.5;
        ten.limb(x0, y0, x1, y1, Math.max(3, 7 - j * 0.6), i % 2 ? D : Pp, 2);
        x0 = x1; y0 = y1;
      }
      ten.box(x0 - 3, y0 - 1, 7, 6, R.steel, 2).rect(x0 - 1, y0 + 1, 1, 2, INK).rect(x0 + 1, y0 + 1, 1, 2, INK);
    }
    const sp = l("horns");
    for (const s of [-1, 1]) {
      sp.poly([[cx + s * 26, y - 30], [cx + s * 50, y - 44 - P.a * 4], [cx + s * 56, y - 60 - P.a * 6], [cx + s * 38, y - 52], [cx + s * 12, y - 42]], D[3]).line(cx + s * 14, y - 42, cx + s * 54, y - 59 - P.a * 6, D[4], 2);
      for (let k = 0; k < 4; k++) sp.line(cx + s * 38, y - 14 + k * 13, cx + s * (52 + P.a * 7 - k * 2), y - 20 + k * 17, R.pink[1], 5).ball(cx + s * (55 + P.a * 7 - k * 2), y - 21 + k * 17, 5, 5, R.pink);
    }
    const b = l("body");
    b.ball(cx, y, 45, 43, Pp, { dither: true, bias: -0.12 });
    b.poly([[cx - 30, y + 20], [cx + 30, y + 20], [cx + 22, y + 46], [cx - 22, y + 46]], D[2]).line(cx - 28, y + 21, cx - 21, y + 45, D[4], 2);
    // cracks that glow
    for (const [a0, b0, c0, d0] of [[-38, -12, -26, -24], [-26, -24, -20, -36], [34, -20, 24, -30], [40, 4, 28, 12], [-40, 8, -28, 14], [28, 12, 30, 22]]) b.line(cx + a0, y + b0, cx + c0, y + d0, hot ? "#ffffff" : R.pink[2], 2);
    const f = l("face");
    for (const s of [-1, 1]) {
      const ex = cx + s * 18;
      f.poly([[ex - s * 14, y - 4], [ex + s * 15, y - 22], [ex + s * 17, y - 2], [ex + s * 4, y + 8], [ex - s * 10, y + 6]], "#0a0410");
      if (P.dead) f.line(ex - 7, y - 10, ex + 7, y + 3, "#fff", 3).line(ex + 7, y - 10, ex - 7, y + 3, "#fff", 3);
      else { f.ball(ex + s * 3, y - 3, 8, 8, hot ? R.yellow : R.red, { bias: 0.12 }).ball(ex + s * 3 + 2, y - 3, 3, 5, [INK, INK, INK]).rect(ex + s * 3, y - 8, 3, 2, "#fff"); f.poly([[ex - s * 14, y - 6], [ex + s * 15, y - 25], [ex + s * 15, y - 13], [ex - s * 10, y - 3]], Pp[1]); }
      f.ball(ex - s * 2, y - 26, 3.4, 3.4, hot ? R.yellow : R.cyan, { bias: 0.1 }).set(ex - s * 2, y - 26, INK);
    }
    f.ball(cx, y - 32, 6, 6, hot ? R.yellow : R.red, { bias: 0.1 }).rect(cx - 1, y - 35, 3, 6, INK);
    const op = ro(P.a * 9 + P.rage * 8 + P.warn * 3);
    teeth(f, cx - 24, y + 14, 49, 9, op, { c: "#1a0420" });
    if (op > 4) f.ell(cx, y + 17 + op, 11, 3, R.pink[2]);
    const m = l("core");
    m.box(cx - 13, y + 33 + op * 0.5, 27, 13, R.steel, 1).rect(cx - 11, y + 35 + op * 0.5, 23, 9, "#1a0420");
    m.rows(cx - 9, y + 37 + op * 0.5, (P.i % 2 ? ["r.r.rrr.r.r.rrr.r.r", "rrr.rrr.rrr.rrr.rrr", "r.r.r.r.r.r.r.r.r.r"] : [".w.w.w.w.w.w.w.w.w.", "w.w.w.w.w.w.w.w.w.w", ".w.w.w.w.w.w.w.w.w."]), { r: "#ff4a5e", w: "#ff86cc" });
    const c = l("crown");
    c.poly([[cx - 26, y - 36], [cx - 32, y - 56], [cx - 17, y - 47], [cx - 9, y - 60], [cx, y - 48], [cx + 9, y - 60], [cx + 17, y - 47], [cx + 32, y - 56], [cx + 26, y - 36], [cx, y - 42]], D[2]).line(cx - 31, y - 54, cx - 25, y - 38, D[4], 2);
    for (const u of [-32, -9, 9, 32]) c.ball(cx + u, y - (Math.abs(u) > 20 ? 57 : 61), 3, 3, (P.i + (u > 0)) % 2 ? R.red : R.pink, { bias: 0.15 });
    const a = l("claws");
    for (const s of [-1, 1]) {
      const hx = cx + s * (60 + P.a * 6), hy = y + 26 - P.a * 32 + P.b * 14 + P.bob * 2;
      a.limb(cx + s * 40, y + 12, hx, hy, 7, D, 3).ball(hx, hy, 8, 8, Pp);
      for (let k = -1; k <= 1; k++) a.poly([[hx + s * 3 + k * 5 - 2, hy + 5], [hx + s * 3 + k * 5 + 2, hy + 5], [hx + s * 4 + k * 7, hy + 14]], "#ffffff");
    }
  }, [80, 142], 8),
];
