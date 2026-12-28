/*
 * One 16 px tileset per world. Columns are 16 wide; the rows are:
 *   0  ground by neighbour mask (1 up, 2 right, 4 down, 8 left are the same material)
 *   1  second material, same masks
 *   2  0-7 ground interiors, 8-15 second material interiors
 *   3  platform left/middle/right/single, breakable, cracked wall, spikes up, spikes down,
 *      ladder, ladder top, hazard body, block A on/off, block B on/off, gate
 *   4  conveyor right x4, hazard surface x4, conveyor left x4, breakable with a hint of a disk, 3 grates
 */
import { Img, R, INK, rng, mix, bayer } from "./px.mjs";

const T = 16;
export const WORLDS = [
  { id: 1, name: "motherboard", base: R.board, cap: R.green, trace: R.gold, alt: R.dark, altCap: R.steel, plat: R.steel, haz: R.yellow, glow: "#ffe052", ladder: R.gold },
  { id: 2, name: "ram", base: ["#0a1240", "#14206a", "#1e3294", "#3454c8", "#7aa0ff"], cap: R.cyan, trace: R.cyan, alt: R.teal, altCap: R.gold, plat: R.cyan, haz: R.blue, glow: "#6cf0ff", ladder: R.cyan },
  { id: 3, name: "gpu", base: ["#1c0838", "#34105c", "#501c88", "#7a34bc", "#b478f4"], cap: R.pink, trace: R.purple, alt: ["#4a1450", "#8c2470", "#d04888", "#ff8a90", "#ffd8b0"], altCap: R.yellow, plat: R.pink, haz: R.pink, glow: "#ff86cc", ladder: R.lime },
  { id: 4, name: "cpu", base: ["#24100c", "#46201a", "#6c3426", "#9c5438", "#d88c5c"], cap: R.orange, trace: R.orange, alt: R.steel, altCap: R.white, plat: R.copper, haz: R.orange, glow: "#ffa84a", ladder: R.steel },
  { id: 5, name: "storage", base: ["#0c0e1c", "#1a1e34", "#2c3250", "#48507a", "#7c86b4"], cap: R.red, trace: R.red, alt: ["#080a10", "#12161e", "#1e2430", "#343c4c", "#5a6478"], altCap: R.green, plat: R.steel, haz: R.red, glow: "#ff6a5e", ladder: R.red },
];

// What the inside of the ground looks like in each world
function interior(im, W, v, seed) {
  const b = W.base, r = rng(seed * 97 + v * 31 + W.id);
  im.rect(0, 0, T, T, b[1]);
  if (W.id === 1) {
    // circuit board: traces, vias, tiny parts
    im.each((x, y) => (x + y * 3) % 17 === 0 && im.set(x, y, b[2]));
    if (v === 1) im.line(0, 5, 8, 5, b[3]).line(8, 5, 12, 9, b[3]).line(12, 9, 15, 9, b[3]);
    if (v === 2) im.line(5, 0, 5, 6, b[3]).line(5, 6, 10, 11, b[3]).line(10, 11, 10, 15, b[3]).line(8, 0, 8, 5, b[2]).line(8, 5, 13, 10, b[2]);
    if (v === 3) im.ell(8, 8, 3, 3, W.trace[2]).ell(8, 8, 1.4, 1.4, b[0]).line(0, 8, 4, 8, b[3]).line(12, 8, 15, 8, b[3]);
    if (v === 4) im.rect(3, 4, 10, 8, INK).rect(4, 5, 8, 6, R.dark[2]).rect(4, 5, 8, 1, R.dark[3]).rect(2, 6, 1, 4, W.trace[3]).rect(13, 6, 1, 4, W.trace[3]);
    if (v === 5) im.rect(2, 6, 12, 4, R.brown[3]).rect(2, 6, 12, 1, R.brown[4]).rect(5, 6, 1, 4, R.red[2]).rect(7, 6, 1, 4, R.purple[2]).rect(10, 6, 1, 4, R.gold[3]).rect(0, 8, 2, 1, R.steel[3]).rect(14, 8, 2, 1, R.steel[3]);
    if (v === 6) for (let i = 0; i < 3; i++) im.line(0, 3 + i * 4, 15, 3 + i * 4, b[i % 2 ? 2 : 3]);
    if (v === 7) im.ell(4, 4, 1.5, 1.5, W.trace[2]).ell(11, 11, 1.5, 1.5, W.trace[2]).line(5, 5, 10, 10, b[3]);
  } else if (W.id === 2) {
    // memory module: chips and gold fingers
    for (let y = 3; y < T; y += 8) im.rect(0, y, T, 1, b[0]);
    if (v === 1 || v === 4) im.rect(2, 3, 12, 10, INK).rect(3, 4, 10, 8, R.dark[1]).rect(3, 4, 10, 1, R.dark[3]).rect(5, 7, 5, 1, R.dark[4]).rect(5, 9, 3, 1, R.dark[3]);
    if (v === 2) for (let i = 0; i < 4; i++) im.rect(1 + i * 4, 3, 2, 10, R.gold[2]).rect(1 + i * 4, 3, 1, 10, R.gold[3]);
    if (v === 3) im.rows(2, 3, ["ccc..c.ccc.", "c.c.cc.c.c.", "c.c..c.c.c.", "ccc..c.ccc.", "...........", ".c.ccc..c..", "cc.c.c.cc..", ".c.c.c..c..", ".c.ccc..c.."], { c: b[3] });
    if (v === 5) im.line(0, 8, 15, 8, W.trace[1]).rect((seed * 5) % 12, 7, 3, 3, W.trace[3]);
    if (v === 6) im.line(8, 0, 8, 15, W.trace[1]).rect(7, 6, 3, 3, W.trace[2]);
    if (v === 7) im.frame(3, 3, 10, 10, b[2]).frame(5, 5, 6, 6, b[3]);
  } else if (W.id === 3) {
    // rendered world: dithered triangles
    im.each((x, y) => { const k = ((x + y) % 32) / 16 + bayer(x, y) * 0.5; im.set(x, y, k > 1.2 ? b[2] : b[1]); });
    if (v === 1) im.poly([[1, 14], [8, 2], [14, 14]], b[2]).line(1, 14, 8, 2, b[3]).line(8, 2, 14, 14, b[0]);
    if (v === 2) im.rect(3, 3, 3, 10, "#e02a38").rect(7, 3, 3, 10, "#35b83a").rect(11, 3, 3, 10, "#1f86ff").rect(3, 3, 11, 1, "#ffffff");
    if (v === 3) { im.poly([[8, 1], [15, 5], [8, 9], [1, 5]], b[3]); im.poly([[1, 5], [8, 9], [8, 15], [1, 11]], b[2]); im.poly([[15, 5], [8, 9], [8, 15], [15, 11]], b[0]); }
    if (v === 4) for (let i = 0; i < 16; i++) im.rect((i % 4) * 4, (i >> 2) * 4, 3, 3, [b[2], b[3], b[1], "#b426c0"][Math.floor(r() * 4)]);
    if (v === 5) im.line(0, 0, 15, 15, b[3]).line(15, 0, 0, 15, b[3]).ell(8, 8, 2, 2, W.cap[2]);
    if (v === 6) im.rect(0, 7, 16, 2, W.cap[1]).rect((seed * 7) % 12, 7, 4, 2, W.cap[3]);
    if (v === 7) im.ell(8, 8, 6, 6, b[0]).ell(8, 8, 5, 5, b[2]).ball(8, 8, 4, 4, W.cap);
  } else if (W.id === 4) {
    // hot metal plates
    im.each((x, y) => (y % 4 === 3 ? im.set(x, y, b[0]) : y % 4 === 0 && im.set(x, y, b[2])));
    if (v === 1) im.box(1, 1, 14, 14, b, 2).set(3, 3, b[4]).set(12, 3, b[4]).set(3, 12, b[4]).set(12, 12, b[4]);
    if (v === 2) for (let i = 0; i < 4; i++) im.rect(1 + i * 4, 1, 2, 14, b[3]).rect(2 + i * 4, 1, 1, 14, b[0]);
    if (v === 3) im.rect(2, 5, 12, 6, INK).rect(3, 6, 10, 4, W.cap[1]).rect(3, 7, 10, 2, W.cap[3]);
    if (v === 4) im.line(0, 8, 6, 8, W.cap[2]).line(6, 8, 10, 4, W.cap[2]).line(10, 4, 15, 4, W.cap[2]).ell(10, 4, 1.5, 1.5, W.cap[4]);
    if (v === 5) im.rows(2, 4, [".hhhh.....", "h....h....", "hhhhhhhhhh", "h....h....", ".hhhh....."], { h: b[4] });
    if (v === 6) im.box(3, 3, 10, 10, R.gold, 1).rect(5, 5, 6, 6, R.gold[2]).rect(5, 5, 6, 1, R.gold[4]);
    if (v === 7) im.ell(8, 8, 5, 5, b[0]).ell(8, 8, 4, 4, b[2]).line(5, 8, 11, 8, b[0]);
  } else {
    // drive casing, platter grooves and corrupted sectors
    im.each((x, y) => (x + y) % 8 === 0 && im.set(x, y, b[0]));
    if (v === 1) for (let i = 1; i < 5; i++) im.ell(16, 16, i * 4, i * 4, i % 2 ? b[2] : b[1]);
    if (v === 2) im.rect(1, 4, 14, 3, INK).rect(1, 9, 14, 3, INK).set(3, 5, "#86e84a").set(5, 5, "#ff6a5e").set(3, 10, "#86e84a").rect(8, 5, 5, 1, b[3]).rect(8, 10, 5, 1, b[3]);
    if (v === 3) im.rows(2, 3, ["yyyyy......", "yyyyyyyyyyy", "yYYYYYYYYYy", "yYYYYYYYYYy", "yYYYYYYYYYy", "yYYYYYYYYYy", "yyyyyyyyyyy"], { y: b[3], Y: b[2] });
    if (v === 4) for (let i = 0; i < 7; i++) im.rect(r() * 13, r() * 14, 2 + r() * 3, 1, i % 2 ? W.cap[2] : W.cap[1]);
    if (v === 5) im.box(2, 2, 12, 12, b, 2).ell(8, 8, 3, 3, b[0]).ell(8, 8, 1, 1, b[4]);
    if (v === 6) im.line(0, 4, 15, 4, W.cap[1]).line(0, 11, 15, 11, b[2]).rect((seed * 3) % 13, 3, 3, 3, W.cap[3]);
    if (v === 7) im.rect(0, 6, 16, 4, b[0]).rect(2, 7, 2, 2, W.cap[2]).rect(7, 7, 2, 2, b[3]).rect(12, 7, 2, 2, b[3]);
  }
}
function altInterior(im, W, v) {
  const a = W.alt;
  im.rect(0, 0, T, T, a[2]);
  if (W.id === 1) { im.rect(0, 0, T, T, a[1]); if (v === 1) im.rows(2, 4, ["b.b.bbb.bbb", "b.b.b.b.b..", "bbb.b.b.bb.", "..b.b.b.b..", "..b.bbb.bbb"], { b: a[3] }); if (v === 2) im.ell(4, 4, 2, 2, a[0]).ell(4, 4, 1, 1, a[3]); if (v === 3) im.rect(2, 7, 12, 1, a[2]).rect(2, 10, 8, 1, a[2]); }
  if (W.id === 2) { im.rect(0, 0, T, T, a[1]).rect(0, 7, T, 1, a[0]).rect(7, 0, 1, T, a[0]); if (v === 1) im.box(1, 1, 5, 5, a, 3).box(9, 9, 5, 5, a, 3); if (v === 2) im.rows(4, 5, ["cc.c", "cc.c", "cc.c"], { c: a[4] }); if (v === 3) im.box(9, 1, 5, 5, a, 2); }
  if (W.id === 3) im.each((x, y) => im.set(x, y, a[1 + ((Math.floor(x / 8) + Math.floor(y / 8) + v) % 2)])).rect(0, 0, 8, 1, a[3]).rect(8, 8, 8, 1, a[3]);
  if (W.id === 4) { im.each((x, y) => im.set(x, y, x % 4 === 0 ? a[3] : x % 4 === 3 ? a[1] : a[2])); if (v === 1) im.rect(0, 6, 16, 3, a[1]).rect(0, 6, 16, 1, a[4]); if (v === 2) im.rect(6, 6, 4, 4, W.cap[2]).rect(6, 6, 4, 1, W.cap[4]); }
  if (W.id === 5) { im.rect(0, 0, T, T, a[1]); for (let y = 1; y < T; y += 5) im.rect(1, y, 14, 4, a[2]).rect(1, y, 14, 1, a[3]).set(3, y + 2, (y + v) % 2 ? "#86e84a" : "#ff6a5e").set(5, y + 2, v % 2 ? "#3fc3ff" : a[0]).rect(9, y + 2, 5, 1, a[0]); }
}

function edges(im, W, mask, alt) {
  const b = alt ? W.alt : W.base, c = alt ? W.altCap : W.cap, up = mask & 1, rt = mask & 2, dn = mask & 4, lf = mask & 8;
  if (!lf) im.rect(0, 0, 1, T, INK).rect(1, 0, 1, T, b[3]).rect(2, 0, 1, T, b[2]);
  if (!rt) im.rect(15, 0, 1, T, INK).rect(14, 0, 1, T, b[0]).rect(13, 0, 1, T, b[0]);
  if (!dn) im.rect(0, 15, T, 1, INK).rect(0, 13, T, 2, b[0]);
  if (!up) {
    if (alt) {
      im.rect(0, 0, T, 1, INK).rect(0, 1, T, 1, c[4]).rect(0, 2, T, 2, c[2]).rect(0, 4, T, 1, b[0]);
      if (W.id === 1) for (let i = 0; i < 4; i++) im.rect(1 + i * 4, 1, 2, 4, R.steel[3]).rect(1 + i * 4, 1, 1, 4, R.steel[4]);
      if (W.id === 5) for (let i = 0; i < 4; i++) im.rect(2 + i * 4, 2, 2, 1, i % 2 ? c[3] : c[1]);
    } else {
      im.rect(0, 0, T, 1, INK).rect(0, 1, T, 1, c[4]).rect(0, 2, T, 2, c[3]).rect(0, 4, T, 1, c[2]);
      for (let x = 0; x < T; x++) {
        const d = [2, 3, 3, 1, 1, 2, 4, 4, 2, 1, 1, 3, 3, 2, 1, 1][(x + W.id * 3) % 16];
        im.rect(x, 5, 1, d, c[2]).set(x, 5 + d, c[1]);
      }
    }
  }
  if (!up && !lf) im.set(0, 0, 0).rect(0, 1, 1, 4, INK);
  if (!up && !rt) im.set(15, 0, 0).rect(15, 1, 1, 4, INK);
  if (!dn && !lf) im.set(0, 15, 0);
  if (!dn && !rt) im.set(15, 15, 0);
}

export function tileset(W) {
  const sheet = new Img(T * 16, T * 5);
  const put = (c, r, im) => sheet.blit(im, c * T, r * T);
  for (let m = 0; m < 16; m++) {
    const a = new Img(T, T), b = new Img(T, T);
    interior(a, W, [0, 0, 1, 0, 6, 7, 0, 0, 0, 2, 0, 0, 7, 0, 6, 0][m], m);
    edges(a, W, m, false);
    altInterior(b, W, m % 3 === 0 ? 1 : 0);
    edges(b, W, m, true);
    put(m, 0, a);
    put(m, 1, b);
  }
  for (let v = 0; v < 8; v++) {
    const a = new Img(T, T), b = new Img(T, T);
    interior(a, W, v, v);
    altInterior(b, W, v % 4);
    put(v, 2, a);
    put(8 + v, 2, b);
  }
  // One-way platforms
  for (let k = 0; k < 4; k++) {
    const a = new Img(T, T), p = W.plat;
    a.rect(0, 0, T, 1, INK).rect(0, 1, T, 1, p[4]).rect(0, 2, T, 3, p[2]).rect(0, 5, T, 1, p[1]).rect(0, 6, T, 1, INK);
    for (let x = 2; x < T; x += 5) a.rect(x, 3, 2, 1, W.glow);
    for (let x = 1; x < T; x += 7) a.line(x, 7, x + 3, 9, INK).line(x + 3, 9, x + 6, 7, INK);
    if (k === 0 || k === 3) a.rect(0, 0, 1, 10, 0).rect(1, 1, 1, 5, INK);
    if (k === 2 || k === 3) a.rect(15, 0, 1, 10, 0).rect(14, 1, 1, 5, INK);
    put(k, 3, a);
  }
  const crate = (hint) => {
    const a = new Img(T, T), p = [R.copper, R.navy, R.purple, R.brown, R.steel][W.id - 1];
    a.rect(0, 0, T, T, INK).box(1, 1, 14, 14, p, 2).frame(3, 3, 10, 10, p[1]).rect(4, 4, 8, 8, p[2]);
    a.line(8, 2, 6, 6, INK).line(6, 6, 9, 9, INK).line(9, 9, 7, 13, INK).line(6, 6, 3, 7, INK).line(9, 9, 13, 8, INK).line(9, 2, 7, 6, p[4]);
    if (hint) a.rect(10, 11, 2, 2, "#ffe052");
    return a;
  };
  put(4, 3, crate(false));
  put(12, 4, crate(true));
  const wall = new Img(T, T);
  interior(wall, W, 0, 3);
  wall.line(3, 2, 6, 6, W.base[0]).line(6, 6, 5, 10, W.base[0]).line(6, 6, 11, 8, W.base[0]).line(11, 8, 13, 13, W.base[0]).line(4, 2, 7, 6, W.base[3]).set(12, 9, W.base[3]);
  put(5, 3, wall);
  // Spikes: soldered pins, shards, hot fins
  const sp = new Img(T, T);
  for (let i = 0; i < 4; i++) {
    const x = i * 4, h = i % 2 ? 11 : 13;
    sp.poly([[x, 15], [x + 1.6, 15 - h], [x + 3, 15]], W.id === 4 ? W.haz[2] : R.steel[3]).line(x + 1, 15 - h, x + 0, 15, W.id === 4 ? W.haz[4] : "#ffffff").line(x + 2, 15 - h + 2, x + 3, 15, INK).set(x + 1, 15 - h, W.haz[3]).set(x + 1, 16 - h, W.haz[2]);
  }
  sp.rect(0, 14, T, 2, W.base[0]).rect(0, 14, T, 1, W.haz[1]);
  put(6, 3, sp);
  const sd = new Img(T, T);
  sp.each((x, y, v) => v && sd.set(x, 15 - y, v));
  put(7, 3, sd);
  // Ladder: a ribbon cable
  for (const top of [0, 1]) {
    const a = new Img(T, T), q = W.ladder;
    a.rect(2, 0, 2, T, q[2]).rect(2, 0, 1, T, q[4]).rect(12, 0, 2, T, q[1]).rect(12, 0, 1, T, q[3]).rect(1, 0, 1, T, INK).rect(14, 0, 1, T, INK);
    for (const y of [2, 10]) a.rect(4, y, 8, 2, q[3]).rect(4, y + 2, 8, 1, INK);
    if (top) a.rect(1, 0, 14, 2, q[4]).rect(1, 2, 14, 1, INK);
    put(8 + top, 3, a);
  }
  // Hazard pool
  const pool = (f, surface) => {
    const a = new Img(T, T), h = W.haz;
    a.each((x, y) => {
      const wave = Math.round(Math.sin(((x + f * 4) / 16) * Math.PI * 2) * 1.6) + 4;
      if (surface && y < wave) return;
      const k = surface && y < wave + 2 ? 4 : surface && y < wave + 4 ? 3 : (x * 5 + y * 3 + f * 4) % 23 < 2 ? 3 : (x + y * 7 + f) % 13 < 2 ? 1 : 2;
      a.set(x, y, h[k]);
    });
    return a;
  };
  put(10, 3, pool(0, false));
  for (let f = 0; f < 4; f++) put(4 + f, 4, pool(f, true));
  // Timed or switched blocks
  [[R.blue, 11], [R.red, 13]].forEach(([q, c], n) => {
    const on = new Img(T, T), off = new Img(T, T);
    on.rect(0, 0, T, T, INK).box(1, 1, 14, 14, q, 2).rect(4, 4, 8, 8, q[3]).rect(4, 4, 8, 1, q[4]).rect(4, 4, 1, 8, q[4]).rows(6, 6, n ? [".i.", "ii.", ".i.", "iii"] : ["iii", "i.i", "i.i", "iii"], { i: q[0] });
    for (let i = 0; i < T; i += 4) off.rect(i, 0, 2, 1, q[2]).rect(i, 15, 2, 1, q[2]).rect(0, i, 1, 2, q[2]).rect(15, i, 1, 2, q[2]);
    off.rows(6, 6, n ? [".i.", "ii.", ".i.", "iii"] : ["iii", "i.i", "i.i", "iii"], { i: q[1] });
    put(c, 3, on);
    put(c + 1, 3, off);
  });
  const gate = new Img(T, T);
  gate.rect(3, 0, 10, T, R.red[1]).rect(5, 0, 6, T, R.red[2]).rect(7, 0, 2, T, R.red[4]).rect(2, 0, 1, T, INK).rect(13, 0, 1, T, INK).rect(3, 7, 10, 2, R.gold[3]);
  put(15, 3, gate);
  // Conveyor belts
  for (let f = 0; f < 4; f++) for (const dir of [0, 1]) {
    const a = new Img(T, T);
    a.rect(0, 0, T, 1, INK).rect(0, 1, T, 5, R.dark[2]).rect(0, 1, T, 1, R.dark[4]).rect(0, 6, T, 1, INK).rect(0, 7, T, 7, R.steel[1]).rect(0, 7, T, 1, R.steel[3]).rect(0, 14, T, 1, INK).rect(0, 15, T, 1, R.dark[0]);
    for (let x = 0; x < T; x += 8) {
      const o = (x + (dir ? -f * 2 : f * 2) + 16) % 16;
      for (let k = 0; k < 3; k++) { const px = dir ? o + 2 - k : o + k; a.set((px + 16) % 16, 2 + k, R.yellow[3]).set((px + 16) % 16, 5 - (k > 1 ? 1 : k), R.yellow[2]); }
    }
    for (const x of [4, 12]) a.ball(x, 10.5, 2.6, 2.6, R.steel).set(x + [0, 1, 0, -1][f], 10 + [-1, 0, 1, 0][f], INK);
    put(f + (dir ? 8 : 0), 4, a);
  }
  for (let v = 0; v < 3; v++) {
    const a = new Img(T, T);
    a.frame(0, 0, T, T, W.base[2]);
    for (let i = 2; i < 14; i += 3) v === 1 ? a.rect(i, 2, 1, 12, W.base[2]) : a.rect(2, i, 12, 1, W.base[2]);
    if (v === 2) a.rect(6, 6, 4, 4, W.glow);
    put(13 + v, 4, a);
  }
  return sheet;
}
