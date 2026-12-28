/* Every ordinary enemy. All face right; the game flips them. Each has idle, move, attack, hurt and defeat;
   those that shoot also have cast: four frames of charging up, the shot, and a breath after it.
   The two that explode have ash (what is left of them) and reform (the parts fly back). */
import { Img, R, INK, dissolve, flat, rng, bayer, mix } from "./px.mjs";
import { CASTS, CAST } from "../../../js/data.js";

const PI2 = Math.PI * 2, S = Math.sin, C = Math.cos, ro = Math.round;

// ---------------------------------------------------------------- Shared parts
function eyes(im, x, y, P, o = {}) {
  const w = o.w ?? 4, h = o.h ?? 4, gap = o.gap ?? w + 2, iris = o.iris ?? "#e02a38";
  for (const k of [0, 1]) {
    const ex = ro(x + k * gap), ey = ro(y);
    if (P.dead) { im.line(ex, ey, ex + w - 1, ey + h - 1, o.x ?? INK).line(ex + w - 1, ey, ex, ey + h - 1, o.x ?? INK); continue; }
    if (P.anim === "idle" && P.i === 3 && !o.noblink) { im.rect(ex, ey + h - 2, w, 1, INK); continue; }
    im.rect(ex, ey, w, h, o.white ?? "#ffffff");
    im.rect(ex + w - 2 - (o.look ?? 0), ey + 1, 2, h - 1, iris).set(ex + w - 1 - (o.look ?? 0), ey + 2, INK);
    if (!o.calm) k ? im.line(ex - 1, ey + 1, ex + w, ey - 1, INK).set(ex, ey, INK) : im.line(ex - 1, ey - 1, ex + w, ey + 1, INK).set(ex + w - 1, ey, INK);
  }
}
function mouth(im, x, y, w, P, o = {}) {
  const open = P.dead ? 1 : ro((o.base ?? 1) + P.atk * (o.open ?? 3));
  im.rect(x, y, w, open + 1, o.c ?? INK);
  if (open > 1 && !o.noteeth) for (let i = 0; i < w; i += 2) im.set(x + i, y, "#ffffff");
  if (open > 2) im.rect(x + 1, y + open, w - 2, 1, "#ff4a5e");
}
// How far a foot is lifted, 0 to 1. Its x follows C(ph), so while walking it must be in the air when S(ph) is below 0: that's when
// x moves forward. A foot that is lifted on its way back makes the enemy walk backwards.
const lifted = (ph, P) => Math.max(0, P.stride ? -S(ph) : S(ph));
function bugLegs(im, cx, y, spread, P, c = R.dark[2], o = {}) {
  for (let i = 0; i < 3; i++) for (const s of [-1, 1]) {
    const ph = P.walk * PI2 + i * 2.1 + (s > 0 ? Math.PI : 0), x0 = cx + (i - 1) * spread, lift = lifted(ph, P) * 2;
    const fx = x0 + (i - 1) * 2 + C(ph) * 2 + s, fy = y + (o.len ?? 5) - lift;
    im.line(x0, y, (x0 + fx) / 2 + (i - 1), y + 1 - lift, c, 2).line((x0 + fx) / 2 + (i - 1), y + 1 - lift, fx, fy, c, 1.6);
  }
}
function spikes(im, cx, cy, r, n, P, ramp, o = {}) {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * PI2 + (o.spin ?? 0) + S(P.t * PI2 + i) * 0.08, l = r + (o.len ?? 4) + S(P.t * PI2 + i * 2) * 0.7 + P.atk * 2;
    im.line(cx + C(a) * (r - 1), cy + S(a) * (r - 1), cx + C(a) * l, cy + S(a) * l, ramp[1], o.thick ?? 2);
    im.ball(cx + C(a) * (l + 1), cy + S(a) * (l + 1), o.knob ?? 1.8, o.knob ?? 1.8, ramp, { bias: 0.1 });
  }
}
function wing(im, x, y, len, P, c1, c2, back) {
  const f = S(P.t * PI2 * 2 + (back ? 0.5 : 0)), up = f * 0.9;
  im.poly([[x, y], [x - len * 0.5, y - len * (0.5 + up * 0.5)], [x - len, y - len * up * 0.8 - 1], [x - len * 0.5, y + 2]], (a, b) => ((a + b) % 4 ? c1 : c2));
}
const feet = (im, cx, y, gap, P, ramp, w = 5) => {
  for (const s of [-1, 1]) {
    const ph = P.walk * PI2 + (s > 0 ? Math.PI : 0), dx = C(ph) * 3 * P.stride, up = lifted(ph, P) * 3 * P.stride;
    im.line(cx + s * gap, y - 5, cx + s * gap + dx, y - 2 - up, INK, 2);
    im.box(cx + s * gap + dx - 2, y - 2 - up, w, 3, ramp);
  }
};
const bolt = (im, x, y, dx, dy, seed, c = "#fffbc0") => {
  const r = rng(seed);
  let px = x, py = y;
  for (let i = 1; i <= 4; i++) {
    const qx = x + (dx * i) / 4 + (i < 4 ? (r() - 0.5) * 6 : 0), qy = y + (dy * i) / 4 + (i < 4 ? (r() - 0.5) * 6 : 0);
    im.line(px, py, qx, qy, c);
    px = qx; py = qy;
  }
};

export const tinyBomb = (im, x, y, r, i) => im.ball(x, y, r, r, i % 2 ? R.red : R.dark, { bias: i % 2 ? 0.1 : 0.08 }).rect(x - 1, y - r - 1, 3, 1, R.steel[3]).set(x + 2, y - r - 2, R.brown[3]).set(x + 3, y - r - 2 - (i % 2), "#ffe052").set(x - r * 0.4, y - r * 0.5, "#ffffff");
export const bone = (im, cx, cy, a, len = 5) => { const dx = C(a) * len, dy = S(a) * len, nx = -S(a) * 1.7, ny = C(a) * 1.7; im.line(cx - dx, cy - dy, cx + dx, cy + dy, R.white[3], 2.4); for (const s of [-1, 1]) for (const t of [-1, 1]) im.ell(cx + dx * s + nx * t, cy + dy * s + ny * t, 1.6, 1.6, t < 0 ? "#ffffff" : R.white[2]); return im; };

// ---------------------------------------------------------------- Factory
const A = { idle: { n: 4, fps: 6, loop: true }, move: { n: 4, fps: 9, loop: true }, attack: { n: 4, fps: 9 }, hurt: { n: 2, fps: 10 }, defeat: { n: 5, fps: 13 } };
const AIMED = [0.15, 0.2, 0.3, 0.1, 1, 0.5]; // the same for "cast": the fifth frame shoots
const ATK = [0.25, 0, 1, 0.6]; // the second frame winds up, the third strikes
function make(name, w, h, art, o = {}) {
  const cy = h - 3, pivot = o.pivot ?? [ro(w / 2), h - 2], cast = CASTS[name];
  // The glow that grows where the shot will come from, then the flash
  const charge = (im, P) => {
    const x = pivot[0] + cast.at[0], y = pivot[1] + cast.at[1], q = R[cast.glow];
    if (P.i < 4) {
      for (let k = 0; k < 5; k++) { const a = k * 1.26 + P.i * 0.7, d = 9 - P.i * 1.6; im.rect(x + C(a) * d, y + S(a) * d, P.i > 1 ? 1 : 2, 1, k % 2 ? "#ffffff" : q[3]); }
      im.ball(x, y, 1.2 + P.i * 0.9, 1.2 + P.i * 0.9, q, { bias: 0.2 }).set(x, y, "#ffffff");
    } else if (P.i === 4) {
      for (let k = 0; k < 8; k++) { const a = k * 0.785, d = k % 2 ? 5 : 8; im.line(x, y, x + C(a) * d, y + S(a) * d, k % 2 ? q[3] : q[4], 1.6); }
      im.ball(x, y, 3, 3, ["#ffffff"]);
    } else for (let k = 0; k < 6; k++) im.set(x + C(k * 1.05) * 7, y + S(k * 1.05) * 6, q[3]);
  };
  const pose = (P) => {
    const m = P.anim === "move", a = P.anim === "attack", d = P.anim === "hurt" || P.anim === "defeat", c = P.anim === "cast";
    return { ...P, cast: c, aim: c && P.i < 4 ? P.i + 1 : 0, walk: m ? P.t : 0, stride: m ? 1 : 0, atk: a ? ATK[P.i] : c ? AIMED[P.i] : 0, wind: (a && P.i < 2) || (c && P.i < 4) ? 1 : 0, dead: d, bob: S(P.t * PI2) };
  };
  const paint = (P) => {
    const L = [];
    const layer = (n, outline = true) => {
      const im = new Img(w, h);
      L.push([n, im, outline]);
      return im;
    };
    art(layer, P);
    if (P.cast && cast.glow) charge(layer("charge", false), P);
    return L.map(([n, im, ol]) => [n, ol ? im.outline() : im]);
  };
  return {
    name: `enemy_${name}`, id: name, w, h, pivot, anims: { ...A, ...(cast ? { cast: { n: 6, fps: CAST.fps } } : null), ...(o.ash ? { ash: { n: 4, fps: 6, loop: true }, reform: { n: 6, fps: 10 } } : null) },
    draw(P0) {
      const P = pose(P0);
      if (P0.anim === "ash" || (P0.anim === "reform" && P0.i < 3)) {
        const heap = new Img(w, h), smoke = new Img(w, h);
        o.ash(heap, P0, P0.anim === "reform" ? P0.i + 1 : 0);
        const L = [["heap", new Img(w, h).blit(heap.outline(), 0, h > 30 ? 2 : 1)]]; // down on the floor
        if (P0.anim === "ash") {
          // Smoke curls up and thins out
          for (let k = 0; k < 3; k++) { const t = ((P0.i / 4) + k / 3) % 1, r = 2.6 - t * 1.8; smoke.ell(w / 2 + S(t * 5 + k) * 2.5, cy - 8 - t * 13, r, r, t < 0.4 ? R.steel[2] : R.steel[1]); }
          return [["smoke", smoke], ...L];
        }
        return [...L, ["parts", dissolve(flat(paint({ ...P, anim: "idle", i: 0, t: 0 }), w, h), 0.86 - P0.i * 0.22, w * 31 + h)]];
      }
      if (P0.anim === "reform") {
        const base = flat(paint({ ...P, anim: "idle", i: 0, t: 0 }), w, h);
        if (P0.i === 3) return [["parts", dissolve(base, 0.2, w * 31 + h)]];
        return [["body", P0.i === 4 ? base.recolor(() => "#ffffff").scale(1.12, 0.86, w / 2, cy) : base.scale(0.94, 1.08, w / 2, cy)]];
      }
      if (P0.anim === "hurt") return paint({ ...P, i: 0, t: 0 }).map(([n, im]) => [n, im.scale(P0.i ? 0.94 : 1.12, P0.i ? 1.08 : 0.86, w / 2, cy)]);
      if (P0.anim === "defeat") {
        const base = flat(paint({ ...P, i: 0, t: 0 }), w, h).scale(1.1, 0.88, w / 2, cy);
        return [["body", dissolve(P0.i === 0 ? base.recolor(() => "#ffffff") : base, P0.i / 5, w * 31 + h)]];
      }
      return paint(P).map(([n, im]) => [n, P.wind ? im.scale(1.06, 0.92, w / 2, cy) : P.atk === 1 ? im.scale(0.96, 1.05, w / 2, cy) : im]);
    },
  };
}

export const ENEMIES = [
  // ---- Computer bugs
  make("crawler", 30, 24, (l, P) => {
    bugLegs(l("legs"), 14, 17, 4, P);
    const b = l("body"), y = 13 + (P.stride ? P.i % 2 : 0);
    b.ball(12, y, 9, 6.5, R.red);
    b.line(4, y - 1, 14, y - 6, R.red[0]).rect(8, y - 3, 2, 2, INK).rect(12, y - 1, 2, 2, INK).rect(6, y + 1, 2, 2, INK);
    const h = l("head");
    if (P.cast) h.oy = P.atk === 1 ? 1 : -1; // rears up to spit
    h.ball(21, y + 2, 5, 4.5, R.dark, { bias: 0.15 });
    h.line(22, y - 2, 25, y - 6 + P.bob, R.dark[2]).line(19, y - 2, 20, y - 7 - P.bob, R.dark[2]);
    eyes(h, 19, y, P, { w: 3, h: 3, gap: 4, noblink: true });
    h.line(24, y + 5, 27 + P.atk * 2, y + 6 - P.atk * 2, R.red[3]);
  }),
  make("flybug", 34, 28, (l, P) => {
    const y = 16 + ro(P.bob * 1.4);
    wing(l("wing_back"), 16, y - 4, 13, P, "#a8d8f0", "#d8f4ff", true);
    const b = l("body");
    b.ball(13, y + 1, 7, 5, R.yellow);
    for (let i = 0; i < 3; i++) b.line(8 + i * 4, y - 3, 7 + i * 4, y + 5, INK, 1.5);
    // The stinger; it curls forward under the body to shoot
    if (P.cast) b.poly([[8, y + 4], [15, y + 4], [18 + P.atk, y + 8 + P.atk]], R.steel[3]).line(9, y + 5, 17, y + 8, R.steel[1]);
    else b.poly([[6, y], [6, y + 3], [1 - P.atk * 2, y + 3 + P.atk]], R.steel[2]);
    const h = l("head");
    h.ball(22, y, 5.5, 5, R.orange);
    h.ball(20, y - 2, 2.8, 3, R.red, { bias: 0.1 }).ball(25, y - 2, 2.8, 3, R.red, { bias: 0.1 });
    if (P.dead) eyes(h, 18, y - 4, P, { w: 4, h: 4, x: "#fff" });
    else h.line(17, y - 5, 22, y - 3, INK).line(23, y - 3, 28, y - 5, INK);
    mouth(h, 21, y + 2, 5, P);
    wing(l("wing_front"), 18, y - 4, 14, P, "#d8f4ff", "#ffffff");
  }),
  make("armorbug", 34, 26, (l, P) => {
    bugLegs(l("legs"), 15, 19, 5, P, R.navy[2]);
    const b = l("shell"), y = 14 + (P.stride ? P.i % 2 : 0);
    b.ball(14, y, 11, 8, R.steel);
    b.line(4, y - 2, 13, y - 8, R.steel[1]).line(13, y - 8, 15, y + 7, R.steel[1]).line(21, y - 6, 24, y + 2, R.steel[1]);
    for (const [u, v] of [[7, 1], [10, -3], [18, -3], [19, 3], [10, 4]]) b.set(u, y + v, R.steel[4]).set(u + 1, y + v + 1, R.steel[0]);
    b.rect(3, y + 5, 22, 2, R.cyan[2]).rect(3, y + 5, 22, 1, R.cyan[3]);
    // The shell splits open to let its rivets out
    if (P.cast) b.poly([[14 - 1 - P.aim, y - 9], [14 + 1 + P.aim, y - 9], [15, y + 3], [13, y + 3]], P.i > 2 ? R.cyan[4] : R.cyan[2]);
    const h = l("head");
    h.ball(25, y + 3, 5, 4.5, R.navy, { bias: 0.15 });
    h.poly([[26, y], [30 + P.atk * 2, y - 8 + P.atk * 4], [29, y + 1]], R.steel[3]);
    eyes(h, 23, y + 1, P, { w: 3, h: 3, gap: 4, iris: "#14c4e0", noblink: true, x: "#fff" });
  }),
  make("hopper", 34, 32, (l, P) => {
    const air = P.anim === "move" ? [0, 1, 1, 0][P.i] : P.cast ? 1 : 0, y = 20 - (P.atk ? 2 : 0) + (P.wind ? 3 : 0);
    const g = l("legs");
    if (air) g.limb(10, y, 4, y + 6, 3, R.green).limb(4, y + 6, 1, y + 9, 2, R.green);
    else g.limb(12, y, 5, y - 8, 3, R.green).limb(5, y - 8, 8, 29, 2, R.green);
    g.line(20, y + 3, 21 + air * 3, 29 - air * 3, R.green[1], 1.6).line(16, y + 3, 16 + air * 3, 29 - air * 3, R.green[1], 1.6);
    const b = l("body");
    b.poly([[4, y + 1], [12, y - 4], [23, y - 3], [23, y + 4], [12, y + 5]], R.green[2]).line(6, y, 22, y - 3, R.green[3], 2).line(8, y + 3, 22, y + 3, R.green[1]);
    b.rect(11, y, 3, 1, R.lime[3]).rect(16, y, 3, 1, R.lime[3]);
    const h = l("head");
    h.ball(25, y - 4, 5.5, 6, R.lime);
    h.line(25, y - 9, 29, y - 15 + P.bob, R.green[1]).line(22, y - 9, 23, y - 15 - P.bob, R.green[1]);
    eyes(h, 22, y - 7, P, { w: 4, h: 5, gap: 4 });
    if (P.aim) h.ball(28, y - 1, 1.5 + P.aim * 0.5, 1.5 + P.aim * 0.5, R.lime, { bias: 0.2 }); // full cheeks
    mouth(h, 24, y, 4, P);
  }),
  make("bombug", 28, 30, (l, P) => {
    const y = 17 + (P.stride ? P.i % 2 : 0), hot = P.anim === "attack" ? P.i % 2 : 0;
    bugLegs(l("legs"), 13, 23, 4, P, R.dark[3], { len: 4 });
    const b = l("body");
    b.ball(13, y, 9.5, 9, hot ? R.red : R.dark, { bias: hot ? 0.15 : 0.02 });
    b.rect(8, y - 6, 3, 2, hot ? "#fff" : R.dark[4]).rect(10, y - 12, 7, 4, R.steel[2]).rect(10, y - 12, 7, 1, R.steel[3]);
    b.line(14, y - 13, 18, y - 15, R.brown[3], 1.5);
    b.rect(10, y + 5, 8, 2, R.dark[0]).rect(11, y + 5, 1, 2, "#ff4a5e").rect(13, y + 5, 1, 2, "#ff4a5e").rect(16, y + 5, 1, 2, "#ff4a5e");
    eyes(b, 11, y - 3, P, { w: 4, h: 5, gap: 6, x: "#fff" });
    const f = l("spark", false);
    if (!P.dead) f.set(19, y - 15, "#fff").set(20, y - 16 + (P.i % 2), "#ffe052").set(18 + (P.i % 2) * 2, y - 16, "#ffa84a").set(20, y - 14, "#ff6a5e").set(21, y - 15, "#ffe052");
    // Pulls a small bomb out of its own cap and throws it
    if (P.aim) tinyBomb(l("bomb"), 14, 8 - P.aim * 0.8, 2.4 + P.aim * 0.6, P.i);
  }, {
    // Broken shell halves with the cap on top; its eyes look out, and the embers glow
    ash(im, P, up) {
      im.poly([[3, 27], [5, 21], [9, 19], [12, 23], [15, 20], [20, 20], [24, 27]], R.dark[2]).poly([[5, 26], [6, 22], [9, 20], [10, 24]], R.dark[3]).line(12, 23, 14, 27, INK).line(18, 21, 17, 24, INK);
      im.rect(18, 17 - up, 6, 3, R.steel[1]).rect(18, 17 - up, 6, 1, R.steel[3]);
      const wink = P.i === 2;
      for (const x of [8, 14]) wink ? im.rect(x, 24, 3, 1, "#ff6a5e") : im.rect(x, 23, 3, 3, "#ffffff").rect(x + (P.i === 1 ? 0 : 2), 24, 1, 2, "#e02a38");
      for (const [x, y, k] of [[5, 26, 0], [12, 26, 1], [19, 25, 2], [22, 26, 3]]) im.set(x, y, (P.i + k) % 4 < 2 ? "#ffa84a" : "#a83a0c");
    },
  }),
  make("glitchbug", 32, 26, (l, P) => {
    bugLegs(l("legs"), 14, 18, 4, P, R.purple[1]);
    const t = new Img(32, 26), y = 13;
    t.ball(12, y, 9, 7, R.purple).rect(7, y - 4, 3, 2, "#6cf0ff").rect(12, y + 1, 4, 2, "#ff3fa8").rect(5, y + 2, 2, 2, "#6cf0ff").ball(22, y + 2, 5, 5, R.pink);
    eyes(t, 19, y, P, { w: 4, h: 4, gap: 4, iris: "#7e3cd0", noblink: true });
    const b = l("body"), r = rng(P.i * 13 + (P.anim === "attack" ? 50 : P.cast ? 70 : 3));
    const shift = [...Array(9)].map(() => (r() > 0.6 ? ro((r() - 0.5) * (5 + P.atk * 6)) : 0));
    t.each((x, yy, v) => v && b.set(x + shift[Math.floor(yy / 3)], yy, v));
    const g = l("glitch", false);
    for (let i = 0; i < 4; i++) g.rect(r() * 26, r() * 20 + 2, 2 + r() * 4, 1, r() > 0.5 ? "#6cf0ff" : "#ff3fa8");
  }),
  make("sparkbug", 34, 28, (l, P) => {
    bugLegs(l("legs"), 15, 20, 4, P, R.brown[2]);
    const b = l("body"), y = 15 + (P.stride ? P.i % 2 : 0);
    b.ball(13, y, 9.5, 7, R.yellow);
    b.poly([[14, y - 5], [9, y + 1], [13, y + 1], [10, y + 6], [18, y - 1], [14, y - 1]], INK);
    const h = l("head");
    h.ball(23, y + 1, 5, 5, R.blue, { bias: 0.1 });
    h.line(22, y - 4, 20, y - 9, R.steel[2]).line(25, y - 4, 28, y - 9, R.steel[2]).ball(20, y - 10, 1.6, 1.6, R.yellow).ball(28, y - 10, 1.6, 1.6, R.yellow);
    eyes(h, 20, y - 1, P, { w: 4, h: 4, gap: 4, iris: "#dca035", noblink: true, x: "#fff" });
    const e = l("electric", false);
    if (!P.dead) {
      bolt(e, 20, y - 10, 8, 0, P.i + 1);
      if (P.atk) for (let i = 0; i < 5; i++) bolt(e, 15 + C(i * 1.26) * 9, y + S(i * 1.26) * 6, C(i * 1.26) * 8, S(i * 1.26) * 8, i + P.i * 9, i % 2 ? "#6cf0ff" : "#fffbc0");
    }
  }),
  make("giantbug", 60, 50, (l, P) => {
    const g = l("legs"), y = 27 + (P.stride ? P.i % 2 : 0) - ro(P.atk * 2);
    for (let i = 0; i < 3; i++) for (const s of [-1, 1]) {
      const ph = P.walk * PI2 + i * 2.1 + (s > 0 ? Math.PI : 0), x0 = 16 + i * 10, fx = x0 + (i - 1) * 6 + C(ph) * 3 * P.stride + s * 2, fy = 46 - lifted(ph, P) * 4 * P.stride;
      g.limb(x0, y + 8, x0 + (i - 1) * 6, y + 10, 4, R.teal, 1).limb(x0 + (i - 1) * 6, y + 10, fx, fy, 3, R.teal, 1);
    }
    const b = l("shell");
    b.ball(23, y, 20, 15, R.green, { dither: true });
    b.line(5, y - 6, 24, y - 15, R.green[0]).line(24, y - 14, 26, y + 13, R.green[0], 2);
    for (const [u, v, q] of [[12, -3, 3.5], [17, 5, 2.6], [9, 4, 2], [33, -5, 3], [35, 4, 2.4], [19, -9, 2]]) b.ball(u, y + v, q, q, R.lime);
    for (const [u, v] of [[8, -11], [17, -15], [28, -15], [37, -11]]) b.poly([[u - 3, y + v + 2], [u, y + v - 6], [u + 3, y + v + 2]], R.lime[3]);
    const h = l("head");
    h.ball(45, y + 5, 10, 9, R.teal, { bias: 0.05 });
    h.line(42, y - 3, 40, y - 13 + P.bob, R.teal[2], 2).line(49, y - 3, 53, y - 12 - P.bob, R.teal[2], 2).ball(40, y - 14 + P.bob, 2, 2, R.red).ball(53, y - 13 - P.bob, 2, 2, R.red);
    eyes(h, 39, y, P, { w: 6, h: 6, gap: 8 });
    mouth(h, 41, y + 8, 10, P, { base: 1, open: 4 });
    h.poly([[50, y + 9], [57 + P.atk * 2, y + 7 - P.atk * 3], [54, y + 13]], R.lime[3]).poly([[40, y + 11], [38, y + 16], [44, y + 13]], R.lime[3]);
  }),
  make("swarmlet", 18, 16, (l, P) => {
    const y = 9 + ro(P.bob);
    const w = l("wings");
    P.i % 2 ? w.poly([[8, y - 1], [3, y - 6], [7, y - 7]], "#d8f4ff") : w.poly([[8, y], [2, y - 1], [4, y + 2]], "#d8f4ff");
    const b = l("body");
    b.ball(8, y, 4, 3, R.orange).line(7, y - 2, 6, y + 3, INK).ball(12, y, 2.6, 2.6, R.red);
    P.dead ? b.set(12, y, "#fff") : b.rect(12, y - 1, 2, 2, "#fff").set(13, y, INK);
    if (P.atk) b.line(14, y + 1, 16, y + 2, "#fff");
  }),

  // ---- Viruses
  make("virus", 34, 34, (l, P) => {
    const y = 17 + ro(P.bob * 1.5);
    spikes(l("spikes"), 17, y, 8, 9, P, R.purple, { len: 4, spin: P.t * 0.3 });
    const b = l("body");
    b.ball(17, y, 9, 9, R.purple, { dither: true });
    b.rect(11, y - 6, 2, 2, R.purple[4]).rect(22, y + 4, 2, 2, R.purple[1]).rect(11, y + 4, 2, 1, R.purple[1]);
    eyes(b, 12, y - 4, P, { w: 5, h: 5, gap: 7 });
    mouth(b, 14, y + 4, 8, P);
  }, { pivot: [17, 28] }),
  make("speedvirus", 40, 28, (l, P) => {
    const y = 14 + ro(P.bob), tr = l("trail", false);
    for (let i = 0; i < 5; i++) tr.rect(2 + ((i * 5 + P.i * 3) % 12), y - 7 + i * 3, 5 + (i % 3) * 3, 1, i % 2 ? "#6cf0ff" : "#ffffff");
    const s = l("spikes");
    for (let i = 0; i < 7; i++) { const a = 1.7 + i * 0.48; s.line(24 + C(a) * 7, y + S(a) * 6, 24 + C(a) * 9 - 6, y + S(a) * 9, R.cyan[1], 2).ball(24 + C(a) * 9 - 7, y + S(a) * 9, 1.6, 1.6, R.cyan); }
    const b = l("body");
    b.ball(25, y, 9, 7, R.cyan, { dither: true }).poly([[31, y - 5], [38 + P.atk, y], [31, y + 5]], R.cyan[2]);
    eyes(b, 21, y - 4, P, { w: 5, h: 4, gap: 7 });
    mouth(b, 24, y + 3, 7, P, { open: 2 });
  }, { pivot: [22, 23] }),
  make("lockvirus", 34, 38, (l, P) => {
    const y = 23 + ro(P.bob);
    spikes(l("spikes"), 17, y, 9, 8, P, R.green, { len: 3 });
    const sh = l("shackle");
    sh.ell(17, y - 10, 7, 8, R.steel[2]).ell(17, y - 10, 4, 5, 0).rect(10, y - 10, 3, 6, R.steel[2]).rect(21, y - 10, 3, 6, R.steel[1]).line(11, y - 14, 14, y - 17, R.steel[4]);
    const b = l("body");
    b.box(7, y - 8, 21, 17, R.gold, 2).rect(9, y - 6, 17, 13, R.gold[1]).rect(10, y - 5, 15, 11, R.green[2]).rect(10, y - 5, 15, 2, R.green[3]);
    for (const [u, v] of [[8, -7], [26, -7], [8, 7], [26, 7]]) b.set(u, y + v, R.gold[4]);
    eyes(b, 11, y - 3, P, { w: 5, h: 5, gap: 7 });
    mouth(b, 14, y + 3, 7, P, { open: 1 });
  }, { pivot: [17, 34] }),
  make("splitvirus", 38, 32, (l, P) => {
    const y = 18 + ro(P.bob), d = 5 + P.atk * 3 + (P.anim === "idle" ? P.bob * 0.6 : 0);
    const s = l("spikes");
    spikes(s, 18 - d, y + 2, 6, 6, P, R.green, { len: 3, spin: 0.4 });
    spikes(s, 19 + d, y - 1, 7, 7, P, R.lime, { len: 3 });
    const b = l("body");
    b.ball(18 - d, y + 2, 7.5, 7.5, R.green, { dither: true }).ball(19 + d, y - 1, 8, 8, R.lime, { dither: true });
    for (let i = -6; i <= 6; i += 2) b.set(18 + (i % 4 ? 0 : 1), y + i, INK);
    eyes(b, 9 - d + 5, y, P, { w: 3, h: 4, gap: 4 });
    eyes(b, 15 + d, y - 4, P, { w: 4, h: 4, gap: 5 });
    mouth(b, 17 + d, y + 3, 6, P, { open: 2 });
  }, { pivot: [19, 28] }),
  make("wingvirus", 46, 36, (l, P) => {
    const y = 19 - ro(P.bob * 2), f = P.cast ? (P.i < 4 ? 0.6 + P.i * 0.2 : -1) : S(P.t * PI2); // wings up, then a beat that throws feathers
    for (const s of [-1, 1]) {
      const w = l(s < 0 ? "wing_left" : "wing_right"), x = 23 + s * 7;
      const p = (a, b) => [x + s * a, y + b - f * a * 0.55];
      w.poly([p(0, -3), p(7, -9), p(15, -7), p(13, -1), p(10, -2), p(8, 4), p(5, 1), p(1, 5)], R.red[1]);
      w.line(...p(0, -3), ...p(7, -9), R.red[3], 2).line(...p(7, -9), ...p(15, -7), R.red[3]).line(...p(7, -9), ...p(8, 3), R.red[2]);
    }
    spikes(l("spikes"), 23, y, 7, 6, P, R.red, { len: 3, spin: 0.5 });
    const b = l("body");
    b.ball(23, y, 8.5, 8.5, R.red, { dither: true });
    b.poly([[17, y - 6], [16, y - 13], [21, y - 8]], R.red[3]).poly([[29, y - 6], [30, y - 13], [25, y - 8]], R.red[3]);
    eyes(b, 18, y - 4, P, { w: 5, h: 5, gap: 7, iris: "#dca035" });
    mouth(b, 20, y + 4, 7, P);
  }, { pivot: [23, 30] }),
  make("datavirus", 36, 36, (l, P) => {
    const y = 18 + ro(P.bob), r = rng(9), b = l("body");
    for (let j = -4; j < 4; j++) for (let i = -4; i < 4; i++) {
      const d = Math.hypot(i + 0.5, j + 0.5), k = r();
      if (d > 4.3 || (d > 3 && k < 0.3)) continue;
      const o = d > 3 ? ro(S(P.t * PI2 + k * 9) * (1 + P.atk * 2)) : 0;
      b.box(18 + i * 3 + (i < 0 ? -o : o), y + j * 3, 3, 3, k < 0.15 ? R.cyan : k < 0.3 ? R.pink : R.dark, k < 0.3 ? 2 : 3);
    }
    b.rect(11, y - 6, 15, 7, R.dark[0]);
    eyes(b, 12, y - 5, P, { w: 5, h: 5, gap: 8, white: "#6cf0ff", iris: "#0a84a8", x: "#6cf0ff" });
    mouth(b, 14, y + 4, 9, P, { c: "#6cf0ff", noteeth: true, open: 2 });
    const f = l("bits", false);
    for (let i = 0; i < 6; i++) f.set(4 + ((i * 11) % 28), y - 14 + ((i * 7 + P.i * 3) % 28), i % 2 ? "#6cf0ff" : "#ff3fa8");
  }, { pivot: [18, 32] }),
  make("shieldvirus", 40, 36, (l, P) => {
    const y = 18 + ro(P.bob);
    spikes(l("spikes"), 16, y, 8, 8, P, R.orange, { len: 3 });
    const b = l("body");
    b.ball(16, y, 9, 9, R.orange, { dither: true });
    eyes(b, 13, y - 4, P, { w: 4, h: 5, gap: 6 });
    mouth(b, 14, y + 4, 7, P);
    const s = l("shield"), x = 27 + (P.cast ? -P.aim : ro(P.atk * 5));
    if (P.cast && P.i > 3) return void s.line(26, y + 4, 31, y + (P.i === 4 ? -1 : 2), R.orange[2], 2).ball(31, y + (P.i === 4 ? -1 : 2), 2, 2, R.orange); // thrown: only its arm is left
    s.poly([[x, y - 12], [x + 6, y - 9], [x + 7, y + 3], [x, y + 13], [x - 3, y + 4], [x - 3, y - 9]], R.blue[2]);
    s.line(x - 2, y - 9, x, y - 11, R.blue[4]).line(x - 2, y - 8, x - 2, y + 4, R.blue[3], 2).line(x + 6, y - 7, x + 6, y + 3, R.blue[1]).line(x + 2, y - 6, x + 2, y + 5, "#fff", 2).line(x - 1, y - 1, x + 5, y - 1, "#fff", 2);
  }, { pivot: [18, 32] }),
  make("heavyvirus", 56, 54, (l, P) => {
    const y = 27 + (P.stride ? P.i % 2 : ro(P.bob * 0.7));
    feet(l("feet"), 27, 51, 9, P, R.purple, 9);
    spikes(l("spikes"), 27, y, 17, 12, P, R.pink, { len: 5, thick: 4, knob: 3 });
    const b = l("body");
    b.ball(27, y, 18, 18, R.purple, { dither: true });
    for (const [u, v, q] of [[-10, -9, 3], [10, 8, 2.6], [-12, 5, 2]]) b.ball(27 + u, y + v, q, q, R.pink);
    b.rect(10, y + 7, 35, 5, R.steel[1]).rect(10, y + 7, 35, 1, R.steel[3]).rect(23, y + 6, 9, 7, R.gold[2]).rect(23, y + 6, 9, 1, R.gold[4]);
    eyes(b, 17, y - 8, P, { w: 8, h: 8, gap: 12 });
    mouth(b, 20, y + 2, 15, P, { base: 2, open: 3 });
    const a = l("arms");
    for (const s of [-1, 1]) a.limb(27 + s * 17, y + 1, 27 + s * 22, y + 8 - P.atk * 12, 4, R.purple).ball(27 + s * 22, y + 10 - P.atk * 14, 4.5, 4.5, R.pink);
  }),

  // ---- Junk mail
  make("envelope", 36, 30, (l, P) => {
    const y = 16 + ro(P.bob * 1.5), t = new Img(36, 30), f = S(P.t * PI2 * 2);
    for (const s of [-1, 1]) t.poly([[17 + s * 10, y - 2], [17 + s * 17, y - 8 + f * 5], [17 + s * 16, y - 2 + f * 4], [17 + s * 10, y + 3]], R.steel[3]);
    l("wings").blit(t);
    const b = l("body");
    b.rect(6, y - 7, 23, 15, R.white[2]).rect(6, y - 7, 23, 1, "#fff").rect(6, y + 7, 23, 1, R.white[0]).rect(28, y - 6, 1, 14, R.white[1]);
    b.line(6, y + 7, 14, y, R.white[1]).line(28, y + 7, 20, y, R.white[1]);
    b.poly([[6, y - 7], [28, y - 7], [17, y + 1 - P.atk * 3]], "#ffffff").line(6, y - 7, 17, y + 1 - P.atk * 3, R.white[0]).line(28, y - 7, 17, y + 1 - P.atk * 3, R.white[0]);
    eyes(b, 11, y - 4, P, { w: 4, h: 4, gap: 8 });
    mouth(b, 13, y + 3, 9, P, { base: 1, open: 2 });
    b.rect(24, y + 2, 4, 4, R.red[2]);
  }, { pivot: [17, 26] }),
  make("spambot", 34, 44, (l, P) => {
    const y = 20 + (P.stride ? P.i % 2 : 0);
    feet(l("feet"), 16, 41, 5, P, R.steel, 6);
    const a = l("arms");
    a.limb(6, y + 4, 3, y + 11, 3, R.steel).ball(3, y + 13, 2.5, 2.5, R.red).limb(26, y + 4, 28 + P.atk * 2, y + 9 - P.atk * 7, 3, R.steel).ball(29 + P.atk * 2, y + 10 - P.atk * 8, 3, 3, R.red);
    const b = l("can");
    b.rect(6, y - 7, 21, 22, R.blue[1]).grad(6, y - 7, 5, 22, [R.blue[2]], 0, 0).rect(8, y - 7, 2, 22, R.blue[3]).rect(23, y - 7, 4, 22, R.blue[0]);
    b.rect(5, y - 9, 23, 3, R.steel[3]).rect(5, y - 9, 23, 1, R.steel[4]).rect(5, y + 14, 23, 3, R.steel[2]);
    b.rows(8, y + 5, ["yyy.yyy.yyy.y...y", "y...y.y.y.y.yy.yy", "yyy.yyy.yyy.y.y.y", "..y.y...y.y.y...y", "yyy.y...y.y.y...y"], { y: "#ffe052" });
    b.rect(9, y - 4, 16, 7, INK);
    eyes(b, 11, y - 3, P, { w: 5, h: 5, gap: 8, white: "#ffe052", x: "#ffe052" });
    const n = l("antenna");
    n.line(16, y - 10, 16, y - 15, R.steel[2]).ball(16, y - 16, 2, 2, P.i % 2 ? R.red : R.orange, { bias: 0.15 });
  }),
  make("notifier", 32, 36, (l, P) => {
    const y = 18 + ro(P.bob), k = S(P.t * PI2 + 0.6) * (P.anim === "attack" ? 0.4 : 0.18), t = new Img(32, 36);
    t.poly([[15, y - 11], [21, y - 8], [23, y + 3], [27, y + 8], [4, y + 8], [8, y + 3], [10, y - 8]], (x) => (x < 12 ? R.gold[3] : x > 21 ? R.gold[1] : R.gold[2]));
    t.rect(3, y + 7, 25, 3, R.gold[1]).rect(3, y + 7, 25, 1, R.gold[4]).rect(14, y - 13, 3, 3, R.gold[3]).line(11, y - 6, 10, y + 2, R.gold[4], 2);
    eyes(t, 10, y - 5, P, { w: 5, h: 5, gap: 7 });
    mouth(t, 12, y + 3, 8, P, { open: 2 });
    const c = l("clapper");
    c.ball(15 - k * 10, y + 12, 3, 3, R.steel);
    l("bell").blit(t.rot(k * 0.6, 15, y - 10));
    const b = l("badge");
    b.ball(25, y - 10, 5, 5, R.red, { bias: 0.1 }).rect(25, y - 13, 1, 6, "#fff").set(24, y - 12, "#fff").rect(24, y - 8, 3, 1, "#fff");
  }, { pivot: [15, 32] }),
  make("mailbomb", 34, 34, (l, P) => {
    const y = 20 + (P.stride ? -[0, 3, 4, 1][P.i] : ro(P.bob * 0.6)), hot = P.anim === "attack" && P.i % 2;
    feet(l("feet"), 16, 32, 5, P, R.red, 5);
    const b = l("body");
    b.ball(16, y - 1, 11.5, 10, hot ? R.red : R.dark, { bias: hot ? 0.2 : 0 });
    b.rect(5, y - 4, 23, 13, R.white[2]).rect(5, y - 4, 23, 1, "#fff").rect(5, y + 8, 23, 1, R.white[0]).poly([[5, y - 4], [27, y - 4], [16, y + 3]], "#fff").line(5, y - 4, 16, y + 3, R.white[0]).line(27, y - 4, 16, y + 3, R.white[0]);
    eyes(b, 10, y - 2, P, { w: 4, h: 4, gap: 8 });
    b.rows(12, y + 4, ["r.r.r", ".rrr.", "rrrrr", ".r.r."].slice(0, 4), { r: "#e02a38" });
    const f = l("fuse");
    f.line(16, y - 11, 20, y - 14, R.brown[3], 1.5);
    const s = l("spark", false);
    if (!P.dead) s.ball(21, y - 15, 1.6 + (P.i % 2) * 0.7, 1.6 + (P.i % 2) * 0.7, ["#ff6a5e", "#ffa84a", "#ffe052", "#ffffff"]);
  }, {
    // A burnt scrap of the letter over the broken shell
    ash(im, P, up) {
      im.poly([[4, 31], [6, 26], [11, 24], [16, 27], [21, 24], [27, 27], [29, 31]], R.dark[2]).poly([[6, 30], [8, 26], [11, 25], [12, 29]], R.dark[3]);
      im.poly([[9, 26 - up], [22, 22 - up], [26, 26 - up], [23, 29], [12, 30]], R.white[1]).line(9, 26 - up, 17, 28, R.white[3]).line(17, 28, 25, 25 - up, R.white[3]);
      for (const [x, y] of [[9, 26], [10, 25], [22, 22], [23, 23], [26, 26], [24, 28], [13, 30]]) im.set(x, y - (y < 27 ? up : 0), INK);
      for (const x of [11, 18]) P.i === 2 ? im.rect(x, 27, 3, 1, "#e02a38") : im.rect(x, 26, 3, 3, "#ffffff").rect(x + (P.i === 1 ? 0 : 2), 27, 1, 2, "#e02a38");
      for (const [x, y, k] of [[6, 30, 0], [15, 30, 1], [25, 29, 2], [28, 30, 3]]) im.set(x, y, (P.i + k) % 4 < 2 ? "#ffa84a" : "#a83a0c");
    },
  }),
  make("attachment", 36, 34, (l, P) => {
    const w = P.anim === "move" ? S(P.t * PI2) * 2 : P.bob, r = P.atk * 5, b = l("clip"), q = R.steel;
    const wire = (c, o) => {
      b.line(5 + o, 29, 5 + o, 14 + w, c, 2).line(5 + o, 14 + w, 9, 10 + w - o, c, 2).line(9, 10 + w - o, 15, 10 + w - o, c, 2).line(18 - o, 13 + w, 18 - o, 27, c, 2).line(18 - o, 27, 15, 30 - o, c, 2).line(15, 30 - o, 12, 30 - o, c, 2).line(10 + o, 27, 10 + o, 17, c, 2);
    };
    wire(q[2], 0);
    b.line(4, 28, 4, 14 + w, q[4]).line(9, 9 + w, 14, 9 + w, q[4]).line(17, 14 + w, 17, 26, q[4]);
    const h = l("head"), x = 20 + ro(r), y = 13 + ro(w);
    h.box(x - 6, y - 9, 16, 18, R.white, 3).poly([[x + 5, y - 9], [x + 10, y - 9], [x + 10, y - 4]], R.white[1]);
    h.rect(x - 4, y + 5, 12, 3, R.red[2]).rows(x - 3, y + 5, ["ww.w.w.ww", "w...w..w.", "ww.w.w.ww"], { w: "#fff" });
    eyes(h, x - 4, y - 5, P, { w: 5, h: 5, gap: 7 });
    mouth(h, x - 2, y + 1, 9, P, { base: 1, open: 2 });
  }),

  // ---- Glitches
  make("deadpixel", 28, 30, (l, P) => {
    const y = 27, pal = ["#ff3fa8", "#6cf0ff", "#ffe052", "#86e84a", "#ffffff", "#7e3cd0"], r = rng(P.i * 7 + (P.anim === "attack" || P.cast ? 90 : 1));
    feet(l("feet"), 13, y + 1, 4, P, R.dark, 5);
    const b = l("body"), up = P.stride ? P.i % 2 : 0;
    for (let j = 0; j < 6; j++) for (let i = 0; i < 6; i++) {
      if ((j === 0 && (i === 0 || i === 5 || i === 2)) || (j === 5 && i === 0)) continue;
      const jit = r() > 0.86 - P.atk * 0.2 ? ro((r() - 0.5) * 5) : 0;
      b.rect(4 + i * 3 + jit, 5 + j * 3 - up, 3, 3, r() > 0.45 ? R.dark[1 + ((i + j) % 2)] : pal[Math.floor(r() * 6)]);
    }
    b.rect(6, 9 - up, 15, 6, INK);
    eyes(b, 8, 10 - up, P, { w: 4, h: 4, gap: 7, x: "#fff" });
    mouth(b, 9, 18 - up, 8, P, { open: 2 });
  }),
  make("lagghost", 34, 36, (l, P) => {
    const y = 16 + ro(P.bob * 1.5);
    for (const [k, c] of [[2, "#4c4f9680"], [1, "#7a7fd0b0"]]) { const g = l("echo" + k, false); g.ell(16 - k * 4, y, 9, 10, c).rect(7 - k * 4, y, 19, 11, c); }
    const b = l("body");
    b.ball(17, y, 10, 11, R.lav, { dither: true }).rect(7, y, 21, 9, R.lav[2]).rect(7, y, 3, 9, R.lav[3]).rect(25, y, 3, 9, R.lav[1]);
    for (let i = 0; i < 4; i++) b.rect(7 + i * 5 + (i > 0 ? 1 : 0), y + 9, 4, 3 + ((i + P.i) % 2) * 2, R.lav[i ? 2 : 3]);
    eyes(b, 13, y - 5, P, { w: 5, h: 6, gap: 7, iris: "#260a4e" });
    // A little "loading" ring for a mouth
    for (let i = 0; i < 8; i++) b.set(19 + ro(C(i * 0.785) * 3), y + 5 + ro(S(i * 0.785) * 3), (i + P.i * 2) % 8 < 3 ? "#ffffff" : R.lav[0]);
  }, { pivot: [17, 32] }),
  make("nullpointer", 32, 38, (l, P) => {
    const y = 4 + ro(P.bob * 1.5), b = l("body"), k = P.atk * 0.3;
    const t = new Img(32, 38);
    t.poly([[8, y], [8, y + 25], [14, y + 20], [18, y + 29], [23, y + 27], [19, y + 18], [27, y + 18]], (x, yy) => (x < 11 ? R.white[4] : yy > y + 19 ? R.white[1] : R.white[3]));
    t.line(26, y + 17, 20, y + 17, R.white[1]);
    eyes(t, 10, y + 9, P, { w: 4, h: 5, gap: 5, iris: "#7e3cd0" });
    mouth(t, 11, y + 16, 6, P, { open: 2 });
    b.blit(t.rot(k, 16, 18));
    const f = l("nullsign", false);
    f.rows(20, y + 2, [".ww.", "w.xw", "wx.w", ".ww."], { w: "#b478f4", x: "#ffffff" });
  }, { pivot: [16, 33] }),
  make("screentear", 30, 48, (l, P) => {
    feet(l("feet"), 14, 45, 4, P, R.pink, 5);
    const t = new Img(30, 48);
    ["#ff3fa8", "#ffe052", "#6cf0ff", "#86e84a", "#7e3cd0", "#ff6a5e", "#1f86ff"].forEach((c, i) => t.rect(5, 6 + i * 5, 18, 5, c).rect(5, 6 + i * 5, 18, 1, mix(c, "#ffffff", 0.55)).rect(20, 7 + i * 5, 3, 4, mix(c, "#10101f", 0.35)));
    t.rect(7, 12, 14, 8, INK);
    eyes(t, 8, 13, P, { w: 5, h: 5, gap: 7, x: "#fff" });
    mouth(t, 10, 25, 8, P, { open: 4, base: 2 });
    const b = l("body");
    t.each((x, y, v) => v && b.set(x + ro(S(P.t * PI2 + Math.floor(y / 4) * 0.9) * (1.4 + P.atk * 2.6)), y, v));
  }),

  // ---- Everything else that goes wrong
  make("popup", 38, 36, (l, P) => {
    const y = 6 + ro(P.bob), k = P.atk * 2, b = l("window");
    b.box(4 - k, y - k, 29 + k * 2, 24 + k * 2, R.steel, 3).rect(5 - k, y + 1 - k, 27 + k * 2, 5, R.blue[1]).rect(5 - k, y + 1 - k, 27 + k * 2, 1, R.blue[2]);
    b.box(26 + k, y + 1 - k, 5, 5, R.red, 2).set(27 + k, y + 2 - k, "#fff").set(29 + k, y + 4 - k, "#fff").set(28 + k, y + 3 - k, "#fff").set(29 + k, y + 2 - k, "#fff").set(27 + k, y + 4 - k, "#fff");
    b.rect(7, y + 8, 23, 13, "#ffffff");
    eyes(b, 11, y + 9, P, { w: 5, h: 5, gap: 9 });
    mouth(b, 13, y + 16, 11, P, { open: 2 });
    const t = l("buttons");
    t.box(9, y + 24, 8, 5, R.green, 2).box(20, y + 24, 8, 5, R.red, 2);
  }, { pivot: [18, 33] }),
  make("corruptfile", 32, 40, (l, P) => {
    feet(l("feet"), 15, 38, 5, P, R.navy, 6);
    const b = l("page"), y = 5 + (P.stride ? P.i % 2 : 0), r = rng(4), t = new Img(32, 40);
    t.rect(5, y, 21, 28, R.white[3]).rect(5, y, 2, 28, "#ffffff").rect(24, y + 6, 2, 22, R.white[1]).poly([[19, y - 1], [27, y - 1], [27, y + 7]], 0).poly([[19, y], [19, y + 6], [25, y + 6]], R.white[1]);
    for (let i = 0; i < 4; i++) t.rect(8, y + 17 + i * 3, 14 - ((i * 5) % 7), 1, i % 2 ? "#ec3fa8" : R.blue[2]);
    for (let i = 0; i < 12; i++) t.rect(5 + r() * 19, y + 14 + r() * 13, 2 + r() * 3, 1, ["#6cf0ff", INK, "#ff3fa8"][i % 3]);
    eyes(t, 9, y + 5, P, { w: 5, h: 5, gap: 7 });
    mouth(t, 11, y + 12, 9, P, { open: 2 });
    t.each((x, yy, v) => v && b.set(x + (Math.floor((yy + P.i * 3) / 5) % 4 === 0 ? 2 + ro(P.atk * 3) : 0), yy, v));
  }),
  make("drone", 44, 30, (l, P) => {
    const y = 14 + ro(P.bob * 1.5);
    const p = l("rotors");
    for (const s of [-1, 1]) { const w = P.i % 2 ? 9 : 5; p.rect(21 + s * 14 - w / 2, y - 8, w, 1, R.steel[4]).rect(21 + s * 14 - 1, y - 8, 2, 4, R.steel[1]); }
    const a = l("arms");
    a.limb(9, y - 3, 33, y - 3, 3, R.steel);
    const b = l("body");
    b.ball(21, y, 10, 7, R.dark, { bias: 0.12 }).rect(12, y + 1, 19, 1, R.red[2]);
    b.ball(23, y + 1, 5, 5, R.steel).ball(24, y + 1, 3.4, 3.4, R.red, { bias: 0.1 + P.atk * 0.25 }).set(23, y, "#ffffff");
    if (P.dead) b.line(21, y - 1, 26, y + 4, "#fff").line(26, y - 1, 21, y + 4, "#fff");
    const g = l("gun");
    g.box(18, y + 7, 6, 4 + ro(P.atk * 2), R.steel, 1).set(20, y + 11 + ro(P.atk * 2), "#ff6a5e").set(21, y + 11 + ro(P.atk * 2), "#ff6a5e");
  }, { pivot: [21, 26] }),
  make("brokenusb", 42, 26, (l, P) => {
    const y = 16 + (P.stride ? P.i % 2 : 0), dx = ro(P.atk * 5 - P.wind * 3), t = l("cable");
    for (let i = 0; i < 9; i++) t.rect(1 + i, y + 2 + ro(S(P.t * PI2 + i * 0.8) * 2), 2, 2, i % 2 ? R.dark[3] : R.dark[2]);
    bugLegs(l("legs"), 17, y + 5, 4, P, R.navy[3], { len: 4 });
    const b = l("body");
    b.box(9 + dx, y - 6, 18, 12, R.navy, 3).rect(10 + dx, y - 5, 16, 2, R.navy[4]).rect(12 + dx, y + 3, 9, 1, R.cyan[3]);
    eyes(b, 14 + dx, y - 4, P, { w: 4, h: 5, gap: 6, x: "#fff" });
    const c = l("plug");
    c.box(27 + dx, y - 4, 9, 8, R.steel, 3).rect(29 + dx, y - 2, 2, 2, INK).rect(29 + dx, y + 1, 2, 2, INK).line(33 + dx, y - 4, 32 + dx, y, R.steel[1]).line(32 + dx, y, 34 + dx, y + 3, R.steel[1]);
    const s = l("spark", false);
    if (!P.dead) bolt(s, 36 + dx, y, 4, -4 + P.i * 2, P.i + 3, P.i % 2 ? "#6cf0ff" : "#fffbc0");
  }),
  make("rogueapp", 38, 46, (l, P) => {
    const y = 20 + (P.stride ? P.i % 2 : 0);
    feet(l("feet"), 18, 43, 6, P, R.teal, 7);
    const c = l("cog"), a0 = P.t * 0.785;
    for (let i = 0; i < 8; i++) c.rect(18 + C(a0 + i * 0.785) * 16 - 2, y + S(a0 + i * 0.785) * 16 - 2, 5, 5, R.steel[1]);
    c.ell(18, y, 15, 15, R.steel[2]).ell(18, y, 12, 12, R.steel[1]);
    const b = l("icon");
    b.rect(7, y - 10, 23, 21, R.teal[2]).rect(8, y - 11, 21, 23, R.teal[2]).rect(8, y - 11, 21, 2, R.teal[3]).rect(7, y - 9, 2, 18, R.teal[3]).rect(8, y + 10, 21, 2, R.teal[1]);
    b.rect(10, y - 7, 17, 9, R.teal[0]);
    eyes(b, 11, y - 6, P, { w: 6, h: 6, gap: 9, x: "#fff" });
    mouth(b, 13, y + 5, 11, P, { open: 2, base: 1 });
    const h = l("hand");
    h.limb(30, y + 4, 33, y + 8 - P.atk * 12, 3, R.steel).ball(33, y + 9 - P.atk * 14, 3, 3, R.steel);
  }),
  make("firebot", 34, 44, (l, P) => {
    const y = 21 + (P.stride ? P.i % 2 : 0);
    feet(l("feet"), 16, 41, 5, P, R.steel, 6);
    const f = l("flame");
    for (const [x, h, c] of [[16, 13, "#e02a38"], [12, 9, "#e02a38"], [20, 9, "#e02a38"], [16, 9, "#ffa84a"], [13, 6, "#ffa84a"], [19, 6, "#ffa84a"], [16, 5, "#ffe052"]]) f.poly([[x - 4, y - 7], [x + S(P.t * PI2 + x) * 2, y - 7 - h - P.atk * 3], [x + 4, y - 7]], c);
    const b = l("bricks");
    b.rect(5, y - 8, 23, 23, R.red[0]);
    for (let j = 0; j < 5; j++) for (let i = -1; i < 4; i++) {
      const x = 5 + i * 8 + (j % 2) * 4, x0 = Math.max(6, x + 1), x1 = Math.min(27, x + 8);
      if (x1 > x0) b.rect(x0, y - 7 + j * 4 + (j > 2 ? 1 : 0), x1 - x0, 3, R.copper[2]).rect(x0, y - 7 + j * 4 + (j > 2 ? 1 : 0), x1 - x0, 1, R.copper[3]);
    }
    b.rect(8, y - 4, 17, 8, INK);
    eyes(b, 10, y - 3, P, { w: 5, h: 5, gap: 8, white: "#ffe052", x: "#ffe052" });
    const a = l("arms");
    if (P.cast) return void a.limb(4, y + 4, 2, y + 11, 3, R.steel).limb(28, y + 4, 30, y - 5 + (P.atk === 1 ? 5 : 0), 3, R.steel).ball(31, y - 7 + (P.atk === 1 ? 6 : 0), 3, 3, R.orange, { bias: 0.15 });
    a.limb(4, y + 4, 2, y + 11, 3, R.steel).limb(28, y + 4, 30, y + 9 - P.atk * 7, 3, R.steel).ball(31, y + 10 - P.atk * 8, 3, 3, R.orange, { bias: P.atk * 0.2 });
  }),
  make("errormsg", 36, 36, (l, P) => {
    const hop = P.stride ? [0, 4, 5, 2][P.i] : 0, y = 30 - hop;
    const g = l("feet");
    g.box(10, 31 - hop * 0.6, 5, 3, R.dark, 3).box(21, 31 - hop * 0.6, 5, 3, R.dark, 3);
    const b = l("sign");
    b.poly([[17, y - 27], [20, y - 27], [34, y], [3, y]], INK).poly([[18, y - 25], [19, y - 25], [31, y - 2], [6, y - 2]], R.yellow[2]);
    b.line(17, y - 23, 7, y - 4, R.yellow[4]).line(20, y - 23, 30, y - 4, R.yellow[1]).rect(8, y - 3, 22, 1, R.yellow[1]);
    eyes(b, 13, y - 14, P, { w: 4, h: 5, gap: 7 });
    b.rect(18, y - 21, 2, 4, INK).set(18, y - 16, INK).set(19, y - 16, INK);
    mouth(b, 13, y - 7, 11, P, { open: 2 });
  }),
  make("zombieprocess", 32, 44, (l, P) => {
    const y = 14 + (P.stride ? P.i % 2 : ro(P.bob * 0.6));
    feet(l("feet"), 15, 42, 4, P, R.brown, 6);
    const b = l("body");
    b.poly([[6, y + 7], [24, y + 7], [16, y + 16], [24, y + 25], [6, y + 25], [14, y + 16]], "#b5f2ff").poly([[9, y + 25], [21, y + 25], [15, y + 19]], R.gold[3]).line(15, y + 14, 15, y + 22, R.gold[3]).poly([[11, y + 10], [19, y + 10], [15, y + 14]], R.gold[3]);
    b.rect(4, y + 24, 23, 3, R.brown[2]).rect(4, y + 24, 23, 1, R.brown[3]).rect(4, y + 5, 23, 3, R.brown[2]).rect(4, y + 5, 23, 1, R.brown[3]);
    const h = l("head");
    h.ball(16, y - 2, 9, 8, R.lime, { bias: -0.08 }).rect(8, y - 9, 5, 2, R.lime[1]).line(20, y - 9, 23, y - 5, R.red[1]).line(21, y - 6, 23, y - 8, R.red[1]);
    eyes(h, 11, y - 6, P, { w: 5, h: 5, gap: 7, iris: "#7f8aa8", calm: true });
    mouth(h, 12, y + 2, 9, P, { open: 2 });
    const a = l("arms");
    if (P.cast) { // a bone, held high and thrown
      if (P.aim) { a.limb(22, y + 11, 25, y + 1, 3, R.lime, 1); bone(a, 25, y - 3, 0.5 + P.i * 0.5, 4); } else a.limb(22, y + 11, 29, y + 10, 3, R.lime, 1);
      return void a.limb(8, y + 10, 16, y + 13, 3, R.lime, 1);
    }
    const r = 4 + P.atk * 4 + P.stride * 2;
    a.limb(8, y + 10, 14 + r, y + 9, 3, R.lime, 1).limb(22, y + 12, 24 + r / 2, y + 13, 3, R.lime, 1);
  }),
];
