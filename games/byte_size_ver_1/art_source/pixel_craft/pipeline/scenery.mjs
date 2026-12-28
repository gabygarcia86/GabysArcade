/* Parallax backgrounds (three layers per world, 480 x 288, repeating sideways), level decorations and overworld maps. */
import { Img, R, INK, rng, mix, bayer } from "./px.mjs";
import { WORLDS } from "./tiles.mjs";

const W = 480, H = 288, PI2 = Math.PI * 2, S = Math.sin, C = Math.cos;
const wide = () => { const im = new Img(W, H); im.wrap = true; return im; };
const sky = (im, stops) => im.each((x, y) => {
  const v = (y / (H - 1)) * (stops.length - 1);
  im.set(x, y, stops[Math.min(stops.length - 1, Math.floor(v + bayer(x, y)))]);
});
const digits = (im, x, y, bit, c) => im.rows(x, y, bit ? [".1.", "11.", ".1.", ".1.", "111"] : ["111", "1.1", "1.1", "1.1", "111"], { 1: c });
function trace(im, r, x, y, n, c, via) {
  im.ell(x, y, 2, 2, via);
  for (let i = 0; i < n; i++) {
    const l = 12 + Math.floor(r() * 34), d = Math.floor(r() * 3) - 1;
    const nx = x + l, ny = y + d * Math.min(l, 18);
    if (d) im.line(x, y, x + Math.abs(ny - y), ny, c).line(x + Math.abs(ny - y), ny, nx, ny, c);
    else im.line(x, y, nx, ny, c);
    x = nx; y = ny;
  }
  im.ell(x, y, 2, 2, via);
}
function gear(im, x, y, r, a, c1, c2, blades = 7) {
  im.ell(x, y, r, r, c1);
  im.ell(x, y, r - 3, r - 3, mix(c1, "#000000", 0.45));
  for (let i = 0; i < blades; i++) { const g = a + (i / blades) * PI2; im.poly([[x + C(g) * 4, y + S(g) * 4], [x + C(g + 0.15) * (r - 5), y + S(g + 0.15) * (r - 5)], [x + C(g + 0.62) * (r - 6), y + S(g + 0.62) * (r - 6)]], c2); }
  im.ell(x, y, r * 0.24, r * 0.24, c1);
}

const PAINT = {
  1: {
    far(im, r) {
      sky(im, ["#030a18", "#04121f", "#051c28", "#07282e", "#0a3432", "#0c4038"]);
      for (let i = 0; i < 26; i++) trace(im, r, r() * W, r() * H, 2 + Math.floor(r() * 3), i % 3 ? "#0d4a42" : "#12685a", "#1c8a70");
      for (const [x, y, w, h] of [[60, 60, 92, 70], [290, 40, 120, 90], [190, 170, 70, 56]]) {
        im.rect(x, y, w, h, "#061a22").frame(x, y, w, h, "#115048").frame(x + 6, y + 6, w - 12, h - 12, "#0b3a38");
        for (let k = 6; k < w - 4; k += 9) im.rect(x + k, y - 5, 4, 5, "#1a6a58").rect(x + k, y + h, 4, 5, "#1a6a58");
      }
      for (let i = 0; i < 40; i++) im.rect(r() * W, r() * H, 1, 1, i % 3 ? "#4fe0b0" : "#ffe052");
    },
    mid(im, r) {
      const cap = (x, h, w, c) => { im.rect(x, H - h, w, h, c[1]).rect(x + 2, H - h, 3, h, c[2]).rect(x + w - 5, H - h, 5, h, c[0]).ell(x + w / 2, H - h, w / 2, 5, c[3]).ell(x + w / 2, H - h, w / 2 - 3, 3, c[2]).line(x + w / 2 - 4, H - h, x + w / 2 + 4, H - h, c[0]).rect(x + w - 9, H - h + 12, 4, h, c[4]); };
      const B = ["#071c30", "#0c2c48", "#154468", "#1e5c84", "#2a7ca0"], G = ["#08241c", "#0d3a2c", "#146048", "#1c7c5a", "#2aa474"];
      for (const [x, h, w, c] of [[10, 120, 34, B], [52, 84, 26, G], [150, 150, 40, B], [300, 104, 32, G], [340, 136, 36, B], [440, 92, 28, G]]) cap(x, h, w, c);
      for (const [x, h, w] of [[88, 70, 54], [200, 96, 84], [384, 72, 48]]) {
        im.rect(x, H - h, w, h, "#0a1420").frame(x, H - h, w, h, "#1c3c50").rect(x, H - h, w, 2, "#2c5a70");
        for (let k = 4; k < w - 4; k += 8) im.rect(x + k, H - h - 4, 4, 4, "#8a6a28");
        for (let j = 0; j < 5; j++) for (let k = 0; k < w / 10 - 1; k++) if (r() > 0.45) im.rect(x + 6 + k * 10, H - h + 12 + j * 12, 4, 3, ["#35b83a", "#ffe052", "#3fc3ff", "#154468"][Math.floor(r() * 4)]);
      }
    },
    near(im, r) {
      for (let x = 0; x < W; x += 60) { const h = 26 + Math.floor(r() * 26); im.rect(x, H - h, 44, h, "#04100f"); for (let k = 0; k < 44; k += 7) im.rect(x + k, H - h - 14, 4, 14, "#04100f"); im.rect(x, H - h, 44, 1, "#0f3a30"); }
      for (let i = 0; i < 4; i++) { const x = 40 + i * 120; for (let y = 0; y < 60; y++) im.rect(x + S(y * 0.07) * 8, y, 5, 1, "#04100f").set(x + S(y * 0.07) * 8, y, "#0f3a30"); }
    },
  },
  2: {
    far(im, r) {
      sky(im, ["#050822", "#080c30", "#0c1242", "#101a58", "#14246c", "#1a3084"]);
      for (let i = 0; i < 46; i++) { const x = Math.floor(r() * 80) * 6, y0 = r() * H, n = 4 + Math.floor(r() * 12); for (let k = 0; k < n; k++) digits(im, x, (y0 + k * 7) % H, r() > 0.5, k === n - 1 ? "#6cf0ff" : k > n - 4 ? "#2f6ad0" : "#1c3c98"); }
      im.each((x, y, v) => { const d = Math.hypot((x - 360) / 1.3, y - 80); if (d < 60 && bayer(x, y) < (60 - d) / 110) im.set(x, y, "#2f58c8"); });
    },
    mid(im, r) {
      for (const [x, h, w] of [[8, 150, 58], [96, 104, 50], [176, 176, 64], [276, 120, 54], [360, 158, 60], [436, 92, 36]]) {
        const y = H - h;
        im.rect(x, y, w, h, "#0c4a4c").rect(x, y, w, 2, "#2aa49a").rect(x, y, 2, h, "#1c7a78").rect(x + w - 3, y, 3, h, "#062c34").rect(x + w / 2 - 4, y, 8, 4, "#0a1240");
        for (let j = 0; j < 5; j++) if (y + 12 + j * 26 < H - 24) im.rect(x + 7, y + 12 + j * 26, w - 15, 18, "#081028").rect(x + 7, y + 12 + j * 26, w - 15, 1, "#2c4a80").rect(x + 11, y + 18 + j * 26, w - 30, 1, "#3a5a98").set(x + w - 13, y + 25 + j * 26, r() > 0.5 ? "#86e84a" : "#6cf0ff");
        for (let k = 3; k < w - 3; k += 5) im.rect(x + k, H - 14, 3, 14, "#c08a28").rect(x + k, H - 14, 1, 14, "#ffd868");
      }
    },
    near(im, r) {
      for (let i = 0; i < 9; i++) { const y = H - 14 - i * 9, x = r() * W, l = 60 + r() * 120; im.rect(x, y, l, 3, "#06102c").rect(x, y, l, 1, "#1c4a9c").rect(x + l, y - 1, 5, 5, "#3fc3ff"); }
      for (let i = 0; i < 7; i++) { const x = r() * W, s = 16 + Math.floor(r() * 16), y = H - s - r() * 40; im.rect(x, y, s, s, "#070e2c").frame(x, y, s, s, "#1a3a80"); digits(im, x + s / 2 - 1, y + s / 2 - 2, i % 2, "#2f6ad0"); }
    },
  },
  3: {
    far(im, r) {
      sky(im, ["#12042c", "#240848", "#421064", "#6c1a78", "#a02a80", "#d8486c", "#ff8a50"]);
      for (let i = 0; i < 70; i++) im.rect(r() * W, r() * 130, 1, 1, i % 4 ? "#b478f4" : "#ffffff");
      const cx = 330, cy = 150;
      for (let y = -56; y <= 56; y++) for (let x = -56; x <= 56; x++) if (x * x + y * y < 56 * 56 && !(y > 4 && (y - 4) % 10 < (y - 4) / 12)) im.set(cx + x, cy + y, ["#ffffb8", "#ffe052", "#ffb040", "#ff7a50", "#f04a88"][Math.max(0, Math.min(4, Math.floor((y + 56) / 23 + bayer(x + 60, y + 60) - 0.5)))]);
      im.rect(0, 206, W, H, "#2a0a50");
      for (let k = 0; k < 9; k++) im.rect(0, 206 + k * k * 1.1 + k, W, 1, "#ff3fa8");
      im.wrap = false;
      for (let k = -30; k <= 30; k++) im.line(240 + k * 14, 206, 240 + k * 48, H, "#b426c0");
      im.wrap = true;
    },
    mid(im, r) {
      const peak = (x, h, w, q) => { const y = H - h; im.poly([[x - w, H], [x, y], [x + w * 0.2, H]], q[1]).poly([[x + w * 0.2, H], [x, y], [x + w, H]], q[0]).line(x - w, H, x, y, q[2]).line(x, y, x + w, H, q[1]).line(x, y, x + w * 0.2, H, q[2]).poly([[x - w * 0.22, y + h * 0.22], [x, y], [x + w * 0.05, y + h * 0.3]], q[3]); };
      const a = ["#2a0a58", "#4a1486", "#b478f4", "#ff86cc"], b = ["#0c2a6a", "#14489c", "#3fc3ff", "#b5f2ff"], c = ["#5a0c50", "#9c1c74", "#ff86cc", "#ffe0a8"];
      peak(70, 120, 80, a); peak(180, 90, 66, b); peak(280, 146, 94, c); peak(400, 104, 78, a); peak(460, 74, 50, b);
      for (const [x, y, s] of [[120, 70, 14], [230, 50, 10], [360, 80, 16], [30, 110, 9]]) im.poly([[x, y - s], [x + s, y - s / 2], [x, y], [x - s, y - s / 2]], "#ffd8f0").poly([[x - s, y - s / 2], [x, y], [x, y + s], [x - s, y + s / 2]], "#ec3fa8").poly([[x + s, y - s / 2], [x, y], [x, y + s], [x + s, y + s / 2]], "#7e1c8c");
    },
    near(im, r) {
      for (const [x, rad] of [[60, 42], [210, 34], [330, 46], [440, 30]]) {
        for (let k = 0; k < 150; k++) { const g = (k / 150) * PI2; im.rect(x + C(g) * rad, H - 12 + S(g) * rad, 3, 3, ["#7a1430", "#7a5a10", "#1a6a2c", "#14508c", "#4c1c8c"][Math.floor(k / 30)]); }
        gear(im, x, H - 12, rad - 3, x, "#1c0838", "#34105c", 9);
      }
    },
  },
  4: {
    far(im, r) {
      sky(im, ["#120608", "#1e0a0c", "#300e0e", "#481610", "#682210", "#903412", "#b84c18"]);
      for (let y = 0; y < 5; y++) for (let x = 0; x < 8; x++) { const px = x * 60 + 6, py = y * 48 + 6; im.frame(px, py, 48, 38, "#4a1c14").frame(px + 5, py + 5, 38, 28, "#3a1410"); if (r() > 0.55) im.rect(px + 14, py + 12, 20, 14, "#8a3010").rect(px + 18, py + 15, 12, 8, "#d86418").rect(px + 21, py + 17, 6, 4, "#ffc860"); }
      for (let i = 0; i < 60; i++) im.rect(r() * W, 90 + r() * 190, 1, 1 + (i % 2), i % 2 ? "#ffa84a" : "#ffe052");
    },
    mid(im, r) {
      for (const [x, h, w] of [[6, 130, 70], [110, 92, 56], [196, 166, 84], [318, 112, 60], [400, 148, 72]]) {
        const y = H - h;
        for (let k = 0; k < w; k += 8) im.rect(x + k, y + (k % 16 ? 6 : 0), 5, h, "#54383a").rect(x + k, y + (k % 16 ? 6 : 0), 1, h, "#a07a72").rect(x + k + 4, y + 6, 1, h, "#2a1a1e");
        im.rect(x - 4, y + h * 0.4, w + 6, 8, "#7c3620").rect(x - 4, y + h * 0.4, w + 6, 2, "#d88c5c").rect(x - 4, y + h * 0.8, w + 6, 8, "#7c3620").rect(x - 4, y + h * 0.8, w + 6, 2, "#d88c5c");
      }
      for (const x of [88, 292, 384]) im.rect(x, 0, 12, H, "#5c2a1c").rect(x + 2, 0, 3, H, "#b8603a").rect(x + 10, 0, 2, H, "#2c1210").rect(x - 2, 60, 16, 6, "#8c4a30").rect(x - 2, 190, 16, 6, "#8c4a30");
    },
    near(im, r) {
      for (let i = 0; i < 3; i++) { const y = H - 20 - i * 26; im.rect(0, y, W, 9, "#1a0a0a").rect(0, y, W, 1, "#5c2414"); }
      for (let x = 20; x < W; x += 80) { im.rect(x, H - 90, 14, 90, "#1a0a0a").rect(x, H - 90, 1, 90, "#5c2414"); gear(im, x + 50, H - 26, 22, x, "#200c0c", "#3a1612", 6); }
    },
  },
  5: {
    far(im, r) {
      sky(im, ["#05050c", "#08080f", "#0d0a16", "#16091a", "#240a1c", "#3a0c20"]);
      const cx = 240, cy = 150;
      for (let k = 130; k > 20; k -= 10) im.ell(cx, cy, k * 1.35, k, (k / 10) % 2 ? "#12121f" : "#191a2c");
      for (let g = -0.3; g < 0.3; g += 0.004) for (let k = 30; k < 128; k += 1) if (bayer(k, Math.round(g * 250)) < 0.4 - Math.abs(g)) im.set(cx + C(g - 0.9) * k * 1.35, cy + S(g - 0.9) * k, "#3c4060");
      im.ell(cx, cy, 24, 18, "#2a2c44").ell(cx, cy, 10, 7, "#5a5e84");
      im.line(420, 40, 300, 130, "#2c3048", 7).line(420, 38, 300, 128, "#4a5074").ell(424, 40, 14, 14, "#2c3048").ell(424, 40, 6, 6, "#5a5e84");
      for (let i = 0; i < 30; i++) im.rect(r() * W, r() * H, 3 + r() * 14, 1, i % 3 ? "#5a1020" : "#a01c30");
    },
    mid(im, r) {
      for (const [x, h, w] of [[0, 164, 62], [74, 118, 50], [136, 190, 70], [224, 134, 56], [296, 176, 66], [376, 110, 44], [426, 150, 50]]) {
        const y = H - h;
        im.rect(x, y, w, h, "#10131e").rect(x, y, w, 2, "#3c445c").rect(x, y, 1, h, "#2a3044").rect(x + w - 2, y, 2, h, "#080a10");
        for (let j = y + 6; j < H - 6; j += 9) { im.rect(x + 4, j, w - 9, 6, "#1a1f2e").rect(x + 4, j, w - 9, 1, "#2c344a"); for (let k = 0; k < 4; k++) im.rect(x + 7 + k * 4, j + 3, 2, 1, r() > 0.55 ? ["#35b83a", "#ff4a5e", "#3fc3ff"][Math.floor(r() * 3)] : "#0c0e16"); im.rect(x + w - 18, j + 3, 10, 1, "#0a0c14"); }
      }
    },
    near(im, r) {
      for (let i = 0; i < 6; i++) { const x = i * 80 + r() * 30, y = H - 34 - r() * 22; im.rect(x, y, 22, 8, "#120810").rect(x, y + 5, 54, 60, "#120810").rect(x, y, 22, 1, "#5a1428").rect(x + 22, y + 5, 32, 1, "#5a1428"); }
      for (let i = 0; i < 7; i++) { const x0 = r() * W, x1 = x0 + 70 + r() * 80; for (let k = 0; k <= 60; k++) { const t = k / 60; im.rect(x0 + (x1 - x0) * t, S(t * Math.PI) * (28 + i * 5), 3, 3, "#120810"); } }
    },
  },
};
export const BACKGROUNDS = WORLDS.flatMap((w) => ["far", "mid", "near"].map((layer) => ({
  name: `background_${w.name}_${layer}`, w: W, h: H, pivot: [0, 0], anims: { idle: { n: 1, fps: 1 } },
  draw() { const im = wide(); PAINT[w.id][layer](im, rng(w.id * 100 + layer.length)); im.wrap = false; return [[layer, im]]; },
})));

// ---------------------------------------------------------------- Decorations behind the level
const dec = (name, w, h, n, art) => ({ name, w, h, pivot: [Math.floor(w / 2), h - 1], anims: { idle: { n, fps: 7, loop: true } }, draw(P) { const im = new Img(w, h); art(im, P, rng(w * h)); return [["art", im.outline()]]; } });
const fan = (name, q, ring) => dec(name, 52, 52, 4, (im, P) => { im.box(2, 2, 48, 48, q, 1); gear(im, 25.5, 25.5, 22, (P.t * PI2) / 7, q[2], q[3], 7); if (ring) for (let k = 0; k < 90; k++) { const g = (k / 90) * PI2; im.rect(25 + C(g) * 21.5, 25 + S(g) * 21.5, 2, 2, ["#ff4a6a", "#ffb02e", "#5cf06a", "#3fc3ff", "#b478f4"][(Math.floor(k / 18) + P.i) % 5]); } for (const [x, y] of [[5, 5], [46, 5], [5, 46], [46, 46]]) im.rect(x - 1, y - 1, 3, 3, q[4]); });
export const DECOR = [
  dec("decor_w1_0", 26, 46, 2, (im, P) => { im.rect(4, 8, 18, 36, R.blue[1]).rect(6, 8, 4, 36, R.blue[2]).rect(18, 8, 4, 36, R.blue[0]).rect(16, 12, 3, 30, R.steel[3]).ell(12.5, 8, 8.6, 4, R.steel[3]).line(8, 8, 17, 8, R.steel[1]).line(12, 5, 12, 11, R.steel[1]); }),
  dec("decor_w1_1", 60, 36, 4, (im, P) => { for (let i = 0; i < 6; i++) im.rect(6 + i * 9, 1, 4, 34, R.steel[3]).rect(6 + i * 9, 1, 1, 34, R.steel[4]); im.box(2, 6, 56, 24, R.dark, 1).rows(10, 12, ["b.b.bbb.bbb.bbb", "bb..b.b.b...b.b", "b.b.bbb.bb..bbb", "b.b.b.b.b...b..", "bb..b.b.bbb.b.."], { b: R.dark[4] }).rect(48, 22, 4, 3, P.i % 2 ? "#86e84a" : R.green[1]).ell(8, 25, 2, 2, R.dark[0]); }),
  dec("decor_w1_2", 40, 20, 1, (im) => { im.rect(1, 9, 38, 2, R.steel[3]).ball(10, 10, 6, 7, R.brown).ball(29, 10, 6, 7, R.brown).rect(10, 5, 20, 11, R.brown[3]).rect(10, 5, 20, 2, R.brown[4]).rect(13, 5, 2, 11, R.red[2]).rect(18, 5, 2, 11, R.purple[2]).rect(23, 5, 2, 11, R.gold[3]); }),
  dec("decor_w1_3", 18, 34, 4, (im, P) => { im.line(6, 18, 6, 33, R.steel[3]).line(11, 18, 11, 33, R.steel[3]); const q = P.i < 2 ? R.red : [R.red[0], R.red[0], R.red[1], R.red[2], R.red[3]]; im.ball(8.5, 9, 6, 6, q, { bias: 0.1 }).rect(3, 9, 12, 9, q[2]).rect(4, 9, 2, 8, q[4]).rect(2, 17, 14, 2, q[1]); }),
  fan("decor_w1_4", R.steel),
  dec("decor_w2_0", 70, 40, 4, (im, P) => { im.rect(2, 4, 66, 28, R.green[1]).rect(2, 4, 66, 1, R.green[3]); for (let i = 0; i < 4; i++) im.box(6 + i * 16, 8, 12, 17, R.dark, 1).rect(8 + i * 16, 12, 6, 1, R.dark[4]).rect(8 + i * 16, 21, 3, 2, (i + P.i) % 4 === 0 ? "#86e84a" : R.dark[2]); for (let k = 4; k < 66; k += 4) if (k !== 32) im.rect(k, 31, 3, 7, R.gold[3]); }),
  dec("decor_w2_1", 36, 36, 4, (im, P) => { im.box(4, 4, 28, 28, R.blue, 1).frame(8, 8, 20, 20, R.cyan[2]); digits(im, 12, 15, P.i % 2, "#e2ffff"); digits(im, 20, 15, P.i > 1, "#6cf0ff"); }),
  dec("decor_w2_2", 24, 60, 4, (im, P) => { im.box(3, 2, 18, 56, R.navy, 1); for (let k = 0; k < 8; k++) digits(im, 7 + (k % 2) * 6, 4 + ((k * 7 + P.i * 2) % 48), (k + P.i) % 2, k % 3 ? R.cyan[2] : "#ffffff"); }),
  dec("decor_w2_3", 48, 26, 1, (im) => { im.box(2, 8, 44, 16, R.teal, 1).rect(6, 12, 36, 8, R.teal[0]); for (let k = 0; k < 6; k++) im.rect(8 + k * 6, 13, 3, 6, k < 4 ? "#4fe0b0" : R.teal[1]); }),
  dec("decor_w2_4", 40, 48, 4, (im, P) => { for (let k = 0; k < 4; k++) im.box(6 + (k % 2) * 4, 4 + k * 11 + (k === P.i ? -1 : 0), 24, 10, [R.blue, R.cyan][k % 2], 2).rect(10 + (k % 2) * 4, 8 + k * 11, 14, 2, INK); }),
  fan("decor_w3_0", R.purple, true),
  dec("decor_w3_1", 44, 44, 4, (im, P) => { const a = P.t * 1.57, p = [0, 1, 2, 3].map((k) => [22 + C(a + k * 1.57) * 17, 14 + S(a + k * 1.57) * 8]); for (let k = 0; k < 4; k++) { const q = p[(k + 1) % 4]; if (p[k][0] > q[0]) im.poly([p[k], q, [q[0], q[1] + 20], [p[k][0], p[k][1] + 20]], (p[k][1] + q[1]) / 2 > 14 ? (p[k][0] + q[0] > 44 ? R.pink[1] : R.pink[2]) : R.pink[0]); } im.poly(p, R.pink[4]); }),
  dec("decor_w3_2", 40, 48, 2, (im, P) => { im.poly([[20, 2], [36, 40], [4, 40]], R.lime[2]).poly([[20, 2], [36, 40], [20, 40]], R.green[1]).line(20, 2, 4, 40, R.lime[4]).rect(17, 40, 6, 7, R.brown[2]).rect(12, 26 + P.i, 3, 3, "#ff86cc").rect(24, 32 - P.i, 3, 3, "#ffe052"); }),
  dec("decor_w3_3", 30, 44, 3, (im, P) => { im.box(4, 34, 22, 9, R.dark, 2); for (let i = 0; i < 3; i++) im.rect(6 + i * 7, 6 + ((P.i + i) % 3) * 5, 5, 28 - ((P.i + i) % 3) * 5, ["#e02a38", "#35b83a", "#1f86ff"][i]).rect(6 + i * 7, 6 + ((P.i + i) % 3) * 5, 1, 28 - ((P.i + i) % 3) * 5, "#ffffff"); }),
  dec("decor_w3_4", 60, 34, 4, (im, P) => { im.box(2, 4, 56, 28, R.dark, 1).rect(5, 7, 50, 20, "#12042c"); for (let k = 0; k < 50; k++) im.rect(5 + k, 17 + S(k * 0.3 + P.t * PI2) * 7, 1, 2, ["#ff86cc", "#ffe052", "#6cf0ff"][Math.floor(k / 17)]); }),
  dec("decor_w4_0", 56, 50, 1, (im) => { for (let k = 0; k < 9; k++) im.rect(4 + k * 6, 4, 3, 38, R.steel[2]).rect(4 + k * 6, 4, 1, 38, R.steel[4]); im.box(2, 38, 53, 11, R.copper, 2).rect(8, 42, 41, 2, R.copper[0]); }),
  dec("decor_w4_1", 52, 52, 4, (im, P) => { im.box(2, 2, 48, 48, R.green, 0).box(9, 9, 34, 34, R.steel, 3).rect(14, 14, 24, 24, R.steel[2]); im.rows(17, 21, ["hhh.hhh.h.h", "h...h.h.h.h", "h...hhh.h.h", "h...h...h.h", "hhh.h...hhh"], { h: P.i % 2 ? "#e02a38" : INK }); im.rect(17, 30, 18, 2, R.steel[1]).rect(17, 30, 4 + P.i * 5, 2, "#ffa84a"); for (let k = 0; k < 8; k++) im.rect(4 + k * 6, 4, 3, 3, R.gold[3]).rect(4 + k * 6, 45, 3, 3, R.gold[3]); }),
  dec("decor_w4_2", 28, 56, 4, (im, P) => { im.box(4, 3, 20, 50, R.steel, 1).rect(8, 7, 12, 40, INK); const h = 14 + P.i * 6; im.rect(9, 46 - h, 10, h, R.orange[2]).rect(9, 46 - h, 3, h, R.orange[4]).rect(9, 46 - h, 10, 2, "#ffffff"); for (let k = 0; k < 6; k++) im.rect(16, 11 + k * 6, 4, 1, R.steel[3]); }),
  dec("decor_w4_3", 46, 34, 2, (im, P) => { im.poly([[6, 4], [22, 4], [34, 16], [22, 28], [6, 28]], R.gold[2]).poly([[8, 6], [21, 6], [31, 16], [21, 26], [8, 26]], R.gold[1]).line(0, 10, 6, 10, R.orange[3], 2).line(0, 22, 6, 22, R.orange[3], 2).line(34, 16, 45, 16, P.i ? "#ffffff" : R.orange[1], 2).rows(10, 13, ["ooo.o.o.oo.", "o.o.ooo.o.o", "ooo.ooo.o.o", "o.o.o.o.oo."], { o: R.gold[4] }); }),
  fan("decor_w4_4", R.copper),
  dec("decor_w5_0", 44, 62, 4, (im, P) => { im.box(2, 2, 40, 58, R.dark, 1); for (let k = 0; k < 6; k++) im.rect(6, 6 + k * 9, 32, 7, INK).rect(6, 6 + k * 9, 32, 1, R.dark[3]).rect(8, 9 + k * 9, 2, 2, (k + P.i) % 3 ? "#35b83a" : "#ff4a5e").rect(12, 9 + k * 9, 2, 2, (k * 2 + P.i) % 4 ? "#0b3d1a" : "#3fc3ff").rect(22, 9 + k * 9, 13, 1, R.dark[3]); }),
  dec("decor_w5_1", 56, 56, 4, (im, P) => { im.ell(28, 28, 26, 26, R.steel[2]); for (const q of [22, 17, 12]) im.ell(28, 28, q, q, R.steel[3]).ell(28, 28, q - 1, q - 1, R.steel[2]); const a = -0.8 + (P.t * PI2) / 4; for (let k = 0; k < 4; k++) im.line(28 + C(a + k * 1.57) * 9, 28 + S(a + k * 1.57) * 9, 28 + C(a + k * 1.57) * 24, 28 + S(a + k * 1.57) * 24, R.steel[4]); im.ell(28, 28, 7, 7, R.dark[2]).ell(28, 28, 3, 3, R.steel[3]).line(52, 4, 34, 24, R.dark[3], 3); }),
  dec("decor_w5_2", 40, 34, 1, (im) => { im.rect(2, 4, 16, 6, R.gold[2]).box(2, 8, 36, 24, R.gold, 3).rect(4, 12, 32, 1, R.gold[2]).rect(24, 24, 10, 4, R.white[3]); }),
  dec("decor_w5_3", 38, 46, 2, (im, P) => { im.poly([[6, 10], [32, 10], [29, 44], [9, 44]], R.steel[2]); for (let k = 0; k < 5; k++) im.line(10 + k * 5, 14, 12 + k * 4, 41, R.steel[1]); im.box(4, 6, 30, 5, R.steel, 3).box(14, 2 - P.i + 1, 10, 4, R.steel, 2).rows(13, 22, ["..g.g...", ".gg.gg..", "gg...gg.", ".g...g..", ".ggggg.."], { g: "#86e84a" }); }),
  dec("decor_w5_4", 50, 42, 4, (im, P) => { im.rect(2, 6, 46, 34, R.red[0]); for (let j = 0; j < 5; j++) for (let i = 0; i < 5; i++) im.rect(3 + i * 10 - (j % 2) * 4 + (j % 2 && !i ? 4 : 0), 7 + j * 6.6, j % 2 && !i ? 5 : 9, 5, (i * 3 + j + P.i) % 7 === 0 ? R.orange[3] : R.red[1]); for (let k = 0; k < 6; k++) im.poly([[4 + k * 8, 6], [8 + k * 8 + S(P.t * PI2 + k) * 2, 1], [12 + k * 8, 6]], k % 2 ? R.orange[2] : R.yellow[2]); }),
];

// ---------------------------------------------------------------- Overworld
// Points: s start, 1-5 levels, b boss, + bonus, w warp. The game reads the same table.
export const MAP_POINTS = {
  1: { s: [36, 214], 1: [84, 188], 2: [142, 214], 3: [200, 178], 4: [270, 204], 5: [342, 176], b: [416, 128], "+": [128, 122], w: [270, 104] },
  2: { s: [34, 88], 1: [82, 104], 2: [132, 72], 3: [192, 108], 4: [232, 172], 5: [312, 192], b: [408, 168], "+": [262, 72], w: [96, 186] },
  3: { s: [38, 216], 1: [92, 206], 2: [108, 140], 3: [178, 112], 4: [250, 144], 5: [318, 104], b: [402, 88], "+": [180, 214], w: [292, 210] },
  4: { s: [36, 72], 1: [88, 84], 2: [150, 110], 3: [140, 180], 4: [222, 206], 5: [288, 154], b: [392, 176], "+": [232, 80], w: [54, 204] },
  5: { s: [36, 206], 1: [80, 168], 2: [140, 200], 3: [204, 164], 4: [272, 192], 5: [330, 136], b: [408, 104], "+": [214, 88], w: [112, 92] },
};
export const MAP_EDGES = { 1: [["2", "+"], ["4", "w"]], 2: [["3", "+"], ["2", "w"]], 3: [["1", "+"], ["4", "w"]], 4: [["2", "+"], ["3", "w"]], 5: [["3", "+"], ["1", "w"]] };
const MW = 480, MH = 272;
export const MAPS = WORLDS.map((w) => ({
  name: `map_${w.name}`, w: MW, h: MH, pivot: [0, 0], anims: { idle: { n: 1, fps: 1 } },
  draw() {
    const sea = new Img(MW, MH), land = new Img(MW, MH), art = new Img(MW, MH), P = MAP_POINTS[w.id], r = rng(w.id * 77), b = w.base;
    // The void below: circuitry in the world's darkest colours
    const d0 = mix(b[0], "#000000", 0.35), d1 = b[0], d2 = mix(b[0], b[1], 0.7);
    sea.each((x, y) => sea.set(x, y, bayer(x, y) < 0.4 + S(x * 0.02 + w.id) * S(y * 0.03) * 0.4 ? d1 : d0));
    for (let i = 0; i < 40; i++) trace(sea, r, r() * MW - 30, r() * MH, 3, d2, b[1]);
    if (w.id === 2) for (let i = 0; i < 90; i++) digits(sea, Math.floor(r() * 80) * 6, Math.floor(r() * 38) * 7, r() > 0.5, d2);
    if (w.id === 5) for (let k = 220; k > 30; k -= 16) { for (let a = 0; a < 500; a++) sea.set(240 + C(a * 0.01257) * k * 1.2, 136 + S(a * 0.01257) * k * 0.8, d2); }
    // Land: blobs around every node and along every path
    const blobs = [], order = ["s", "1", "2", "3", "4", "5", "b"];
    const link = (a, z, q) => { for (let t = 0; t <= 1; t += 0.06) blobs.push([P[a][0] + (P[z][0] - P[a][0]) * t, P[a][1] + (P[z][1] - P[a][1]) * t + 4, q]); };
    for (let i = 0; i < 6; i++) link(order[i], order[i + 1], 15);
    for (const [a, z] of MAP_EDGES[w.id]) link(a, z, 10);
    for (const [k, [x, y]] of Object.entries(P)) blobs.push([x, y + 4, k === "b" ? 42 : 27]);
    const inside = (x, y) => { let v = 0; for (const [bx, by, q] of blobs) { const dx = (x - bx) / q, dy = (y - by) / (q * 0.72), d = dx * dx + dy * dy; if (d < 1.6) v = Math.max(v, 1.6 - d); } return v + (S(x * 0.35) + S(y * 0.41 + x * 0.1)) * 0.09 > 0.55; };
    const mask = new Uint8Array(MW * MH);
    for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) mask[y * MW + x] = inside(x, y) ? 1 : 0;
    const on = (x, y) => x >= 0 && y >= 0 && x < MW && y < MH && mask[y * MW + x];
    for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) {
      if (on(x, y)) {
        const edge = !on(x, y - 2) || !on(x - 2, y), low = !on(x, y + 2) || !on(x + 2, y);
        const chk = (Math.floor(x / 12) + Math.floor(y / 9)) % 2;
        land.set(x, y, edge ? w.cap[3] : low ? w.cap[1] : (x * 7 + y * 13) % 97 === 0 ? w.cap[3] : chk ? w.cap[2] : mix(w.cap[2], w.cap[1], 0.28));
      } else {
        for (let k = 1; k <= 10; k++) if (on(x, y - k)) { land.set(x, y, k === 1 ? INK : k > 8 ? INK : k < 4 ? b[3] : (x + k) % 6 === 0 ? b[1] : b[2]); break; }
        if (!land.get(x, y) && (on(x + 1, y) || on(x - 1, y) || on(x, y + 1))) land.set(x, y, INK);
      }
    }
    // Little landmarks, kept away from the paths
    const free = (x, y) => blobs.every(([bx, by]) => Math.hypot(x - bx, (y - by) * 1.3) > 21);
    const props = DECOR.filter((d) => d.name.startsWith(`decor_w${w.id}_`));
    let placed = 0;
    for (let i = 0; i < 400 && placed < 9; i++) {
      const x = 24 + r() * (MW - 48), y = 44 + r() * (MH - 60), p = props[placed % props.length];
      if (!free(x, y) || !free(x - 14, y - 16) || !free(x + 14, y - 16) || !free(x, y - 34)) continue;
      const pic = p.draw({ anim: "idle", i: 0, n: 1, t: 0 })[0][1];
      art.ell(x, y, p.w * 0.36, 5, mix(b[0], "#000000", 0.5));
      art.blit(pic, Math.round(x - p.w / 2), Math.round(y - p.h + 2));
      blobs.push([x, y, 10], [x - 18, y - 14, 10], [x + 18, y - 14, 10]);
      placed++;
    }
    return [["void", sea], ["land", land], ["landmarks", art]];
  },
}));
