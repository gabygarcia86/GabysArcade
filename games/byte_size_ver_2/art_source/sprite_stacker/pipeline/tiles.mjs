/*
 * Terrain materials. Each one has a top of 2x2 cells (64x64 voxels, seen from above) and a side of 2 cells wide:
 * 16 voxels of trim along the upper edge and 32 voxels of wall below it. Everything repeats without a seam.
 * They are lit softly here; the sun, the shadows and the colored lights are added by the game.
 */
import { Part, R, INK, sin, cos, PI, round, abs, max, min, hypot, hash, mix, rng, floor } from "./vox.mjs";
const N = 64, M = 4, w = (v) => ((round(v) % N) + N) % N;
export const TILES = {};
// Wrapped drawing: `t` puts relief on a ground of height 2, `g` holds the parts that shine
class Face { // u right, v down (top) or up (side), h = relief
  constructor() { this.a = new Map(); }
  put(u, v, h, c, glow = 0, H = N) { v = H === N ? w(v) : v; if (v < 0 || v >= H) return this; const k = `${w(u)},${round(v)}`, q = this.a.get(k) || { h: 0, c: null, glow: 0 }; if (h !== null) q.h = h; if (c) q.c = c; q.glow = glow; this.a.set(k, q); return this; }
}
function make(name, { top, side, H = 48 }) {
  const T = new Face(), S = new Face();
  const kit = (F, V) => {
    const k = {
      each: (f) => { for (let v = 0; v < V; v++) for (let u = 0; u < N; u++) { const r = f(u, v); if (r) F.put(u, v, r[0], r[1], r[2] || 0, V); } return k; },
      rect: (u, v, uw, vh, h, c, glow) => { for (let j = 0; j < vh; j++) for (let i = 0; i < uw; i++) F.put(u + i, v + j, h, typeof c === "function" ? c(i, j) : c, glow, V); return k; },
      // a plate with a light upper and a dark lower edge
      plate: (u, v, uw, vh, h, ramp, m = 2, grain = 0.06) => k.rect(u, v, uw, vh, h, (i, j) => { const dark = V === N ? j === vh - 1 || i === uw - 1 : j === 0 || i === uw - 1, light = V === N ? j === 0 || i === 0 : j === vh - 1 || i === 0; return ramp[max(0, min(4, m + (light ? 1 : dark ? -1 : 0) - (hash(u + i, v + j, h) < grain ? 1 : 0)))]; }),
      disc: (u, v, r, h, c, glow, hole = 0) => { for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const e = hypot(i, j); if (e <= r + 0.2 && e >= hole) F.put(u + i, v + j, h, typeof c === "function" ? c(i, j, e) : c, glow, V); } return k; },
      line: (u0, v0, u1, v1, h, c, glow = 0, t = 1) => { const n = max(abs(u1 - u0), abs(v1 - v0)) || 1; for (let q = 0; q <= n; q++) for (let a = 0; a < t; a++) for (let b = 0; b < t; b++) F.put(u0 + ((u1 - u0) * q) / n + a, v0 + ((v1 - v0) * q) / n + b, h, c, glow, V); return k; },
      // circuit traces: straight, then a 45 degree bend, then straight, ending in a pad
      traces: (n, seed, h, c, glow = 0, pad = null) => { const r = rng(seed); for (let q = 0; q < n; q++) { let u = floor(r() * 16) * 4, v = floor(r() * 16) * 4, d = floor(r() * 4), first = [u, v]; for (let s = 0; s < 3; s++) { const D = [[1, 0], [0, 1], [-1, 0], [0, -1]][d], l = 6 + floor(r() * 5) * 4; k.line(u, v, u + D[0] * l, v + D[1] * l, h, c, glow); u += D[0] * l; v += D[1] * l; const e = r() < 0.5 ? 1 : 3, D2 = [[1, 0], [0, 1], [-1, 0], [0, -1]][(d + e) % 4], b = 4; k.line(u, v, u + (D[0] + D2[0]) * b, v + (D[1] + D2[1]) * b, h, c, glow); u += (D[0] + D2[0]) * b; v += (D[1] + D2[1]) * b; if (r() < 0.5) d = (d + e) % 4; } if (pad) for (const [a, b] of [first, [u, v]]) k.disc(a, b, 2, h, pad, glow).disc(a, b, 0, h - 1, INK); } return k; },
      bolts: (list, ramp = R.steel) => { for (const [u, v] of list) k.disc(u, v, 2, 4, (i, j) => ramp[i + j < -1 ? 4 : i + j > 1 ? 1 : 3]).rect(u, v, 1, 1, 3, ramp[0]); return k; },
      noise: (ramp, h = 2, m = 2, a = 0.1, size = 1) => k.each((u, v) => { const q = hash(floor(u / size), floor(v / size), 7); return [h, ramp[max(0, min(4, m + (q < a ? -1 : q > 1 - a ? 1 : 0)))]]; }),
    };
    return k;
  };
  top(kit(T, N)); side(kit(S, H));
  // Voxel models with a wrapped margin, so that light and shade continue across the seams
  const D = N + M * 2, models = [];
  for (const glow of [0, 1]) {
    const lit = (q) => (glow ? (q.glow ? mix("#000000", q.c, q.glow) : "#000000") : q.c || "#ff00ff");
    const a = new Part("top", { glow: glow ? 1 : 0 }), g = new Part("top_glow", { glow: 0.6 });
    for (let y = 0; y < D; y++) for (let x = 0; x < D; x++) { const q = T.a.get(`${w(x - M)},${w(y - M)}`) || { h: 1, c: INK, glow: 0 }; for (let z = 0; z <= q.h; z++) (q.glow && !glow ? g : a).set(x, y, z, lit(q)); }
    models.push({ name: `${name}_top${glow ? "_glow" : ""}`, w: D, d: D, h: 12, parts: glow ? [a] : [a, g] });
    const b = new Part("side", { glow: glow ? 1 : 0 }), c = new Part("side_glow", { glow: 0.6 });
    for (let z = 0; z < H; z++) for (let x = 0; x < D; x++) { const q = S.a.get(`${w(x - M)},${z}`) || { h: 1, c: INK, glow: 0 }; for (let y = 0; y <= q.h; y++) (q.glow && !glow ? c : b).set(x, y + 1, z, lit(q)); }
    models.push({ name: `${name}_side${glow ? "_glow" : ""}`, w: D, d: 16, h: H, parts: glow ? [b] : [b, c] });
  }
  TILES[name] = models;
}
const grid = (step, off = 0) => { const l = []; for (let v = off; v < N; v += step) for (let u = off; u < N; u += step) l.push([u, v]); return l; };
const corners = (s, i = 4) => grid(s).flatMap(([u, v]) => [[u + i, v + i], [u + s - i - 1, v + i], [u + i, v + s - i - 1], [u + s - i - 1, v + s - i - 1]]);

// ---------- Shared
make("steel", {
  top: (k) => { k.each(() => [1, R.dark[1]]); grid(32).forEach(([u, v]) => k.plate(u + 1, v + 1, 30, 30, 2, R.steel, 2)); k.bolts(corners(32)); for (let i = 0; i < 4; i++) k.rect(10, 12 + i * 3, 12, 1, 1, R.steel[0]).rect(42, 44 + i * 3, 12, 1, 1, R.steel[0]); },
  side: (k) => { k.each(() => [1, R.dark[1]]); for (const u of [0, 32]) k.plate(u + 1, 0, 30, 31, 2, R.steel, 1).bolts([[u + 4, 4], [u + 27, 4], [u + 4, 27], [u + 27, 27]]); k.plate(0, 33, 64, 15, 4, R.steel, 2, 0.03); for (let u = 0; u < 64; u += 8) k.rect(u + 2, 38, 4, 4, 3, R.steel[0]); },
});
make("hazard", {
  top: (k) => { k.each((u, v) => [2, (u + v) % 16 < 8 ? R.yellow[2 - (hash(u, v, 1) < 0.12)] : R.dark[1]]); grid(32).forEach(([u, v]) => k.plate(u + 6, v + 6, 20, 20, 3, R.steel, 2)); k.bolts(corners(32, 9)); },
  side: (k) => { k.noise(R.dark, 2, 2); for (const u of [0, 32]) k.plate(u + 2, 2, 28, 28, 3, R.steel, 1); k.rect(0, 33, 64, 15, 4, (i, j) => ((i + j) % 16 < 8 ? R.yellow[2] : R.dark[1])); },
});
// ---------- World 1: Graphics Card Galaxy
make("gpu_board", {
  top: (k) => { k.noise(["#0c0a20", "#14102e", "#1d1740", "#2a2058", "#40307c"], 2, 2, 0.12, 2); k.traces(7, 11, 3, "#3a2c78"); k.traces(2, 5, 3, "#14e0ff", 1, "#9af6ff").traces(1, 17, 3, "#ff3ad0", 1, "#ffb0f0").traces(1, 23, 3, "#4aff7a", 1, "#c8ffd8"); k.plate(36, 6, 16, 10, 5, R.dark, 2).rect(38, 8, 6, 1, 5, R.steel[2]); for (let i = 0; i < 4; i++) k.rect(37 + i * 4, 4, 2, 2, 3, R.gold[3]).rect(37 + i * 4, 16, 2, 2, 3, R.gold[3]); },
  side: (k) => { k.each((u, z) => [1 + (z % 6 < 1 ? 0 : 1), z % 6 < 1 ? "#0a081a" : ["#17122f", "#1d1740", "#241c4e"][floor(z / 6) % 3]]); for (let u = 4; u < 64; u += 16) k.line(u, 0, u, 20, 3, "#32286a").line(u, 20, u + 5, 25, 3, "#32286a").line(u + 5, 25, u + 5, 32, 3, "#32286a"); k.line(20, 0, 20, 14, 3, "#14e0ff", 1).line(20, 14, 26, 20, 3, "#14e0ff", 1).line(26, 20, 26, 32, 3, "#14e0ff", 1); k.plate(0, 34, 64, 14, 4, ["#0c0a20", "#1d1740", "#2a2058", "#40307c", "#6a54b8"], 2); k.each((u, z) => (z === 40 ? [5, ["#ff3a5a", "#ffd23a", "#4aff7a", "#14e0ff", "#7a5aff", "#ff3ad0"][floor(u / 11) % 6], 1] : null)); },
});
make("gpu_core", {
  top: (k) => { k.each(() => [1, "#0e3a5a"]); grid(16).forEach(([u, v], i) => { k.plate(u + 1, v + 1, 14, 14, 3, R.lav, 2 + (hash(u, v, 3) > 0.7)); if (hash(u, v, 9) > 0.62) k.rect(u + 5, v + 5, 6, 6, 3, ["#6cf0ff", "#ff86cc", "#86e84a"][i % 3], 0.85); }); k.each((u, v) => (u % 16 === 0 || v % 16 === 0 ? [1, "#1a7aa8", 0.5] : null)); },
  side: (k) => { k.each(() => [1, "#101838"]); for (let v = 0; v < 2; v++) for (let u = 0; u < 4; u++) k.plate(u * 16 + 1, v * 16 + 1, 14, 14, 3, R.navy, 2).rect(u * 16 + 4, v * 16 + 7, 8, 2, 4, hash(u, v, 2) > 0.5 ? "#3fc3ff" : "#22307a", hash(u, v, 2) > 0.5 ? 0.8 : 0); k.plate(0, 33, 64, 15, 4, R.lav, 2); for (let u = 0; u < 64; u += 16) k.rect(u + 3, 38, 10, 3, 5, "#6cf0ff", 0.8); },
});
make("gpu_grate", {
  top: (k) => { k.each(() => [0, "#0a1c3c"]).each((u, v) => (hypot((u % 32) - 15.5, (v % 32) - 15.5) < 12 && (u + v) % 3 === 0 ? [0, "#1566b8", 0.5] : null)); k.each((u, v) => (u % 8 < 2 || v % 8 < 2 ? [3, R.steel[u % 8 === 0 || v % 8 === 0 ? 3 : 1]] : null)); k.each((u, v) => (u % 32 < 3 || v % 32 < 3 ? [4, R.steel[u % 32 === 0 || v % 32 === 0 ? 3 : 2]] : null)); },
  side: (k) => { k.each(() => [1, "#0a1226"]); for (let u = 0; u < 64; u += 8) k.rect(u + 1, 0, 5, 32, 4, (i) => R.steel[i === 0 ? 3 : i === 4 ? 0 : 1]); k.rect(0, 14, 64, 3, 5, R.steel[2]); k.plate(0, 33, 64, 15, 5, R.steel, 1).each((u, z) => (z === 38 && u % 8 < 5 ? [5, "#2f9bff", 0.9] : null)); },
});
make("gpu_fins", {
  top: (k) => { k.each((u, v) => (v % 8 < 5 ? [5, R.steel[v % 8 === 0 ? 4 : v % 8 === 4 ? 1 : 2 + (hash(u >> 3, v, 1) > 0.85)]] : [0, "#10142a"])); for (const u of [12, 44]) k.rect(u, 0, 7, 64, 6, (i) => R.copper[i === 0 ? 4 : i === 6 ? 1 : 3]); },
  side: (k) => { k.each((u) => (u % 8 < 5 ? [4, R.steel[u % 8 === 0 ? 3 : u % 8 === 4 ? 0 : 1]] : [0, "#0c1022"])); k.rect(0, 10, 64, 6, 5, (i, j) => R.copper[j === 5 ? 3 : j === 0 ? 0 : 2]); k.each((u, z) => (z >= 34 ? [z === 47 ? 5 : 4, u % 8 < 5 ? R.steel[z > 45 ? 4 : 2] : R.steel[0]] : null)); },
});
make("gpu_ruin", { // The Rendering Ruins: missing textures, wireframes and unshaded stone
  top: (k) => { k.each((u, v) => { const c = (floor(u / 16) + floor(v / 16)) % 2; return [2 + (hash(u >> 4, v >> 4, 8) > 0.6 ? 1 : 0), c ? (hash(u, v, 4) < 0.1 ? "#7a7298" : "#8d86ac") : hash(u, v, 4) < 0.1 ? "#5d5680" : "#6a638e"]; }); k.rect(32, 0, 16, 16, 2, (i, j) => ((i >> 2) + (j >> 2)) % 2 ? "#ff20d8" : "#140014", 0.35); k.each((u, v) => (u % 16 === 0 || v % 16 === 0 ? [1, "#2c2850"] : null)); k.line(0, 48, 16, 32, 3, "#4aff9a", 0.9).line(16, 32, 16, 48, 3, "#4aff9a", 0.9).line(0, 48, 16, 48, 3, "#4aff9a", 0.9).line(0, 32, 16, 32, 3, "#4aff9a", 0.9).line(0, 32, 0, 48, 3, "#4aff9a", 0.9); const r = rng(4); for (let q = 0; q < 4; q++) { let u = r() * 64, v = r() * 64; for (let s = 0; s < 9; s++) { const a = u + r() * 6 - 2, b = v + r() * 5 - 1; k.line(u, v, a, b, 0, "#1c1838"); u = a; v = b; } } },
  side: (k) => { k.each(() => [1, "#2c2850"]); for (let z = 0; z < 4; z++) for (let q = 0; q < 4; q++) k.plate(q * 16 + (z % 2 ? 8 : 0) + 1, z * 8 + 1, 14, 6, 2 + (hash(q, z, 1) > 0.6), ["#3a3560", "#4c4674", "#6a638e", "#8d86ac", "#b6b0d2"], 2 - (hash(q, z, 5) > 0.7)); k.rect(9, 9, 14, 6, 3, (i, j) => ((i >> 2) + (j >> 1)) % 2 ? "#ff20d8" : "#140014", 0.35); k.plate(0, 33, 64, 15, 4, ["#4c4674", "#6a638e", "#8d86ac", "#b6b0d2", "#dcd8f0"], 2); for (let u = 0; u < 64; u += 8) k.line(u, 36, u + 4, 44, 3, "#4aff9a", 0.7).line(u + 4, 44, u + 8, 36, 3, "#4aff9a", 0.7); },
});
make("gpu_led", {
  top: (k) => { k.noise(R.dark, 2, 1); grid(16).forEach(([u, v]) => { const c = ["#ff3a5a", "#ffb02a", "#4aff7a", "#14e0ff", "#7a5aff", "#ff3ad0"][((u + v) / 16) % 6]; k.plate(u + 1, v + 1, 14, 14, 3, R.dark, 3).disc(u + 7, v + 7, 4, 3, (i, j, e) => (e < 2 ? mix(c, "#ffffff", 0.6) : c), 0.9); }); },
  side: (k) => { k.noise(R.dark, 2, 2); for (let u = 0; u < 64; u += 16) k.plate(u + 2, 2, 12, 28, 3, R.dark, 2); k.plate(0, 33, 64, 15, 4, R.dark, 3); k.each((u, z) => (z > 37 && z < 43 && u % 8 < 6 ? [5, ["#ff3a5a", "#ffb02a", "#4aff7a", "#14e0ff", "#7a5aff", "#ff3ad0", "#ff3a5a", "#ffb02a"][floor(u / 8)], 0.9] : null)); },
});
// ---------- World 2: RAM City
make("ram_street", {
  top: (k) => { k.noise(["#10162c", "#182040", "#212b52", "#2c3868", "#3c4a84"], 2, 2, 0.14); k.each((u, v) => (u % 32 === 0 || v % 32 === 0 ? [1, "#0c1124"] : null)); k.each((u, v) => ((u === 15 || u === 16) && v % 16 < 9 ? [2, "#ffd23a", 0.7] : (v === 47 || v === 48) && u % 16 < 9 ? [2, "#3fc3ff", 0.7] : null)); for (let i = 0; i < 4; i++) k.rect(38 + i * 6, 4, 3, 14, 2, "#8fa0d8"); },
  side: (k) => { k.noise(["#0c1124", "#141b36", "#1c2546", "#28335e", "#3c4a84"], 2, 2, 0.1, 2); for (const u of [4, 36]) { k.disc(u + 11, 14, 8, 3, R.steel[1]).disc(u + 11, 14, 6, 0, "#060a18"); for (let i = 0; i < 4; i++) k.rect(u + 6 + i * 3, 9, 1, 11, 2, R.steel[1]); } k.plate(0, 33, 64, 15, 4, ["#1c2546", "#2c3868", "#46549a", "#6a7cc8", "#a0b0f0"], 2); k.each((u, z) => (z === 37 || z === 38 ? [5, "#3fc3ff", 0.9] : null)); },
});
make("ram_module", {
  top: (k) => { k.noise(R.board, 2, 2, 0.1, 2); k.traces(9, 31, 3, "#1c9a74").traces(3, 8, 3, "#ffd868", 0, "#ffe9a0"); for (const [u, v] of [[4, 6], [36, 38]]) { k.plate(u, v, 24, 16, 6, R.dark, 2, 0.02).rect(u + 3, v + 4, 9, 1, 6, R.steel[2]).rect(u + 3, v + 7, 14, 1, 6, R.steel[1]).disc(u + 20, v + 12, 1, 6, R.steel[2]); for (let i = 0; i < 6; i++) k.rect(u + 1 + i * 4, v - 2, 2, 2, 3, R.steel[3]).rect(u + 1 + i * 4, v + 16, 2, 2, 3, R.steel[2]); } },
  side: (k) => { k.noise(R.board, 2, 1, 0.1, 2); k.traces(0, 1, 2, null); for (let u = 0; u < 64; u += 8) k.rect(u + 1, 0, 5, 12, 3, (i, j) => (j === 11 ? R.gold[4] : i === 0 ? R.gold[3] : R.gold[2])); for (let u = 2; u < 64; u += 12) k.line(u, 13, u, 22, 3, "#1c9a74").line(u, 22, u + 5, 27, 3, "#1c9a74").line(u + 5, 27, u + 5, 32, 3, "#1c9a74"); k.plate(0, 33, 64, 15, 4, R.board, 2); for (let u = 0; u < 64; u += 16) k.rect(u + 5, 38, 5, 5, 5, u % 32 ? "#86ffb0" : R.board[1], u % 32 ? 0.9 : 0); },
});
make("ram_chip", {
  top: (k) => { k.each(() => [1, "#08080f"]); k.plate(1, 1, 62, 62, 4, R.dark, 2, 0.1); const r = rng(6); for (let j = 0; j < 5; j++) for (let i = 0; i < 9; i++) if (r() < 0.8) { k.rect(10 + i * 5, 18 + j * 7, 3, 1, 4, R.steel[2]).rect(10 + i * 5, 18 + j * 7 + (r() < 0.5 ? 2 : 4), 3, 1, 4, R.steel[1]); if (r() < 0.6) k.rect(10 + i * 5, 18 + j * 7, 1, 5, 4, R.steel[2]); } k.disc(52, 10, 3, 3, R.dark[1]).each((u, v) => (u > 2 && u < 61 && (v === 4 || v === 59) ? [5, "#3fc3ff", 0.5] : null)); },
  side: (k) => { k.noise(R.dark, 2, 1, 0.12); for (let u = 0; u < 64; u += 8) k.rect(u + 2, 0, 4, 20, 5, (i, j) => (j < 3 ? R.steel[4] : i === 0 ? R.steel[4] : i === 3 ? R.steel[1] : R.steel[3])); k.plate(0, 20, 64, 12, 3, R.dark, 2); k.plate(0, 33, 64, 15, 4, R.dark, 3); k.each((u, z) => (z === 44 ? [5, "#3fc3ff", 0.6] : null)); },
});
make("ram_tower", { // skyscrapers with lit windows
  top: (k) => { k.each(() => [2, "#1b2350"]); k.plate(1, 1, 62, 62, 3, ["#141a3c", "#1f2858", "#2c3876", "#40509c", "#6a7cc8"], 2); k.disc(32, 32, 18, 4, "#ffd23a", 0.4, 16).rect(26, 24, 3, 17, 4, "#ffd23a", 0.4).rect(36, 24, 3, 17, 4, "#ffd23a", 0.4).rect(28, 31, 9, 3, 4, "#ffd23a", 0.4); for (const [u, v] of [[4, 4], [50, 50], [4, 50]]) { k.plate(u, v, 10, 10, 6, R.steel, 2); for (let i = 0; i < 3; i++) k.rect(u + 2, v + 2 + i * 3, 6, 1, 5, R.steel[0]); } k.disc(55, 9, 1, 7, "#ff3a4a", 1); },
  side: (k) => { k.noise(["#10163a", "#1a2150", "#242d68", "#36428c", "#5a6ac0"], 3, 2, 0.05); for (let z = 0; z < 4; z++) for (let u = 0; u < 8; u++) { const q = hash(u, z, 21), on = q > 0.42; k.rect(u * 8 + 2, z * 8 + 2, 5, 5, 1, on ? (q > 0.86 ? "#ff9ae0" : q > 0.66 ? "#9af0ff" : "#ffe08a") : "#0c1130", on ? 0.75 : 0); } k.plate(0, 33, 64, 15, 5, ["#141a3c", "#1f2858", "#36428c", "#5a6ac0", "#a0b0f0"], 2); k.each((u, z) => (z > 38 && z < 42 ? [6, "#ff5ad0", 0.9] : null)); },
});
make("ram_cache", { // glowing data blocks
  top: (k) => { k.each(() => [1, "#0a3a6a"]); grid(32).forEach(([u, v]) => { k.plate(u + 1, v + 1, 30, 30, 3, R.blue, 2, 0).rect(u + 6, v + 6, 20, 20, 2, "#0b2a86").rect(u + 9, v + 9, 14, 14, 3, "#3fc3ff", 0.6).rect(u + 12, v + 12, 8, 8, 4, "#b5f2ff", 0.8); }); },
  side: (k) => { k.each(() => [1, "#0a2a6a"]); for (const u of [0, 32]) k.plate(u + 1, 1, 30, 30, 3, R.blue, 1, 0).rect(u + 6, 6, 20, 20, 2, "#0b2a86").rect(u + 10, 10, 12, 12, 3, "#3fc3ff", 0.6); k.plate(0, 33, 64, 15, 4, R.blue, 2, 0).each((u, z) => (z > 38 && z < 42 && u % 16 > 3 && u % 16 < 13 ? [5, "#b5f2ff", 0.8] : null)); },
});
make("ram_leak", { // walls eaten by a leak
  top: (k) => { k.noise(R.board, 2, 1, 0.16, 2); k.traces(5, 9, 3, "#1c7a5c"); const r = rng(14); for (let q = 0; q < 9; q++) { const u = r() * 64, v = r() * 64, s = 2 + floor(r() * 6); k.disc(round(u), round(v), s, 3, (i, j, e) => (e > s - 1 ? R.lime[1] : i + j < -s * 0.6 ? R.lime[4] : R.lime[2]), 0.35); } },
  side: (k) => { k.noise(["#06241e", "#0a3a30", "#0e4c3e", "#146a54", "#1c9a74"], 2, 1, 0.14, 2); for (let q = 0; q < 12; q++) { const u = q * 5.4, l = 8 + hash(q, 2, 2) * 26; k.rect(round(u), 40 - round(l), 3, round(l), 4, (i, j) => (j < 2 ? R.lime[3] : R.lime[i === 0 ? 3 : 2]), 0.35); } k.each((u, z) => (z >= 38 ? [4, R.lime[z > 45 ? 3 : hash(u >> 1, z >> 1, 1) < 0.2 ? 1 : 2], 0.3] : null)); },
});
// ---------- World 3: CPU Core
make("cpu_lid", {
  top: (k) => { k.each((u, v) => [2, R.steel[hash(u >> 4, v, 2) < 0.22 ? 2 : hash(u >> 3, v, 5) > 0.9 ? 4 : 3]]); k.each((u, v) => (u < 1 || v < 1 ? [1, R.steel[1]] : u === 1 || v === 1 ? [2, R.steel[4]] : null)); k.disc(12, 12, 2, 1, R.steel[1]); for (let j = 0; j < 3; j++) k.rect(24, 26 + j * 6, 22 - j * 5, 2, 2, R.steel[1]); },
  side: (k) => { k.each((u, z) => [2, R.steel[hash(u, z >> 3, 2) < 0.2 ? 1 : 2]]); k.rect(0, 0, 64, 5, 3, R.board[2]).rect(0, 5, 64, 2, 1, R.dark[1]); k.each((u) => (u % 32 === 0 ? [1, R.steel[0]] : null)); k.plate(0, 33, 64, 15, 4, R.steel, 3, 0.03); },
});
make("cpu_pins", {
  top: (k) => { k.noise(["#12341c", "#184a28", "#1f5e34", "#2a7a46", "#46a868"], 1, 2, 0.1); grid(8).forEach(([u, v]) => k.disc(u + 4, v + 4, 2, 5, (i, j) => R.gold[i + j < -1 ? 4 : i + j > 1 ? 1 : 3])); },
  side: (k) => { k.each(() => [0, "#0a1a10"]); for (let u = 0; u < 64; u += 8) k.rect(u + 2, 0, 4, 32, 4, (i, j) => (j < 3 ? R.gold[1] : R.gold[i === 0 ? 4 : i === 3 ? 1 : 3])); k.plate(0, 33, 64, 15, 4, ["#12341c", "#184a28", "#1f5e34", "#2a7a46", "#46a868"], 2); for (let u = 4; u < 64; u += 16) k.rect(u, 39, 8, 3, 5, R.gold[3]); },
});
make("cpu_die", {
  top: (k) => { k.noise(["#0c0e24", "#121a3a", "#1a2650", "#26366c", "#3a5090"], 2, 2, 0.1, 4); k.traces(6, 41, 3, "#2f4488").traces(3, 44, 3, "#ff8a2a", 0.9, "#ffd08a"); k.plate(4, 4, 20, 14, 4, R.navy, 2).plate(38, 30, 18, 24, 4, R.navy, 1); for (let i = 0; i < 6; i++) k.rect(40, 33 + i * 3, 14, 1, 4, i % 2 ? "#ff8a2a" : "#3a5090", i % 2 ? 0.8 : 0); },
  side: (k) => { k.each((u, z) => [2, ["#0e1430", "#141c40", "#1a2650"][floor(z / 4) % 3]]); for (let u = 2; u < 64; u += 10) k.line(u, 0, u, 32, 3, "#2f4488"); k.line(17, 0, 17, 32, 3, "#ff8a2a", 0.9).line(47, 0, 47, 12, 3, "#ff8a2a", 0.9).line(47, 12, 52, 17, 3, "#ff8a2a", 0.9).line(52, 17, 52, 32, 3, "#ff8a2a", 0.9); k.plate(0, 33, 64, 15, 4, R.navy, 2).each((u, z) => (z === 40 || z === 41 ? [5, "#ff8a2a", 0.9] : null)); },
});
make("cpu_factory", {
  top: (k) => { k.each(() => [1, R.dark[0]]); grid(32).forEach(([u, v]) => k.plate(u + 1, v + 1, 30, 30, 2, ["#3c1e16", "#6a3420", "#94502c", "#bc7038", "#e89c58"], 2, 0.14)); k.each((u, v) => ((u + v) % 8 < 2 && (u - v + 64) % 8 < 2 ? [3, "#c88044"] : null)); k.bolts(corners(32)); },
  side: (k) => { k.each(() => [1, R.dark[0]]); for (const u of [0, 32]) k.plate(u + 1, 0, 30, 31, 2, ["#2c1610", "#542a1a", "#7c4024", "#a05c30", "#c88044"], 2, 0.16).bolts([[u + 4, 4], [u + 27, 27], [u + 4, 27], [u + 27, 4]], R.copper); k.rect(0, 14, 64, 6, 5, (i, j) => R.steel[j === 5 ? 3 : j === 0 ? 0 : 2]); k.rect(0, 33, 64, 15, 4, (i, j) => (j < 3 || j > 11 ? "#7c4024" : (i + j) % 12 < 6 ? R.yellow[2] : R.dark[1])); },
});
make("cpu_hot", { // metal about to melt
  top: (k) => { k.noise(["#1c0c10", "#2c1218", "#401a1c", "#5a2420", "#7c3424"], 3, 2, 0.16, 2); const r = rng(19); for (let q = 0; q < 7; q++) { let u = r() * 64, v = r() * 64, a = r() * 6.3; for (let s = 0; s < 7; s++) { a += (r() - 0.5) * 1.6; const x = u + cos(a) * 6, y = v + sin(a) * 6; k.line(u, v, x, y, 1, s % 3 ? "#ff6a1a" : "#ffd04a", 1, s % 2 ? 1 : 2); u = x; v = y; } } },
  side: (k) => { k.noise(["#160a0e", "#241016", "#34161a", "#4a1e1c", "#6a2c20"], 2, 2, 0.14, 2); const r = rng(27); for (let q = 0; q < 6; q++) { let u = r() * 64, v = 32; while (v > 3) { const x = u + (r() - 0.5) * 7, y = v - 3 - r() * 4; k.line(u, v, x, y, 1, v > 18 ? "#ffb03a" : "#ff5a1a", 1, v > 20 ? 2 : 1); u = x; v = y; } } k.plate(0, 34, 64, 14, 4, ["#2c1218", "#401a1c", "#5a2420", "#8c3c28", "#c86038"], 2); },
});
make("cpu_copper", {
  top: (k) => { k.each((u, v) => { const q = v % 16; return [q < 2 ? 1 : 3 + round(2 * sin(((q - 2) / 13) * PI)), q < 2 ? R.copper[0] : R.copper[q < 5 ? 4 : q < 10 ? 3 : q < 14 ? 2 : 1]]; }); for (const u of [8, 40]) k.rect(u, 0, 6, 64, 7, (i) => R.steel[i === 0 ? 4 : i === 5 ? 1 : 3]); },
  side: (k) => { k.each((u, z) => { const q = z % 16; return [q < 1 ? 0 : 3, q < 1 ? R.copper[0] : R.copper[q < 4 ? 1 : q < 9 ? 2 : q < 14 ? 3 : 4]]; }); for (const u of [8, 40]) k.rect(u, 0, 6, 32, 5, (i) => R.steel[i === 0 ? 4 : i === 5 ? 1 : 2]); k.plate(0, 33, 64, 15, 5, R.copper, 2); },
});
// ---------- World 4: Motherboard Madness
make("mb_pcb", {
  top: (k) => { k.noise(["#06203e", "#0a3058", "#0f4474", "#165a94", "#2a80c0"], 2, 2, 0.08, 2); k.traces(10, 51, 3, "#2a80c0").traces(4, 53, 3, R.gold[3], 0, R.gold[4]); for (const [u, v] of [[9, 50], [54, 12], [30, 33]]) k.disc(u, v, 4, 3, R.gold[3]).disc(u, v, 2, 0, INK); k.plate(40, 44, 14, 8, 5, R.brown, 2).rect(40, 44, 3, 8, 5, R.steel[3]).rect(51, 44, 3, 8, 5, R.steel[3]); },
  side: (k) => { k.each((u, z) => [2, ["#08284a", "#0a3058", "#0d3a66"][floor(z / 5) % 3]]); for (let u = 6; u < 64; u += 16) k.line(u, 0, u, 32, 3, R.gold[2]); for (let u = 13; u < 64; u += 16) k.line(u, 0, u, 18, 3, "#2a80c0").line(u, 18, u + 4, 22, 3, "#2a80c0").line(u + 4, 22, u + 4, 32, 3, "#2a80c0"); k.plate(0, 33, 64, 15, 4, ["#0a3058", "#0f4474", "#165a94", "#2a80c0", "#7ac0f0"], 2); for (let u = 0; u < 64; u += 8) k.rect(u + 2, 38, 3, 6, 5, R.gold[3]); },
});
make("mb_slot", {
  top: (k) => { k.each(() => [3, "#d8d2c4"]).each((u, v) => (hash(u, v, 3) < 0.06 ? [3, "#bcb4a4"] : null)); for (const v of [8, 40]) { k.rect(0, v, 64, 14, 0, "#1a1a28"); for (let u = 0; u < 64; u += 6) k.rect(u + 1, v + 1, 3, 4, 2, R.gold[3]).rect(u + 1, v + 9, 3, 4, 2, R.gold[2]); } k.each((u, v) => (v === 0 || v === 32 ? [2, "#8c8678"] : null)); },
  side: (k) => { k.each((u, z) => [3, z % 16 === 0 ? "#8c8678" : hash(u, z, 3) < 0.05 ? "#a89f90" : "#c4bcac"]); for (let u = 0; u < 64; u += 16) k.rect(u + 4, 4, 8, 22, 1, (i, j) => (j > 19 ? "#6c6658" : "#9c9484")); k.rect(0, 33, 64, 15, 4, (i, j) => (j > 12 ? "#fffaf0" : j < 2 ? "#a89f90" : "#e4decf")); for (let u = 0; u < 64; u += 32) k.rect(u + 6, 38, 20, 4, 3, "#4cc4ff", 0.4); },
});
make("mb_usb", {
  top: (k) => { k.each((u, v) => [2, R.steel[hash(u >> 3, v, 2) < 0.2 ? 1 : 2]]); k.each((u, v) => (u % 32 < 2 ? [1, R.steel[0]] : null)); for (const [u, v] of [[8, 10], [40, 10], [8, 42], [40, 42]]) k.rect(u, v, 16, 11, 0, "#0a1030").rect(u + 2, v + 6, 12, 4, 2, "#1f86ff", 0.35); k.line(30, 32, 50, 32, 3, "#e8ebff").disc(30, 32, 2, 3, "#e8ebff").line(36, 32, 40, 28, 3, "#e8ebff").line(40, 28, 45, 28, 3, "#e8ebff").line(40, 32, 44, 36, 3, "#e8ebff"); },
  side: (k) => { k.each((u, z) => [2, R.steel[hash(u, z >> 2, 4) < 0.18 ? 0 : 1]]); for (const u of [3, 35]) k.rect(u, 6, 26, 18, 4, (i, j) => R.steel[j > 16 || i < 1 ? 4 : j < 1 || i > 24 ? 1 : 3]).rect(u + 3, 9, 20, 12, 1, "#060a1c").rect(u + 4, 14, 18, 5, 3, "#1f86ff", 0.5); k.plate(0, 33, 64, 15, 4, R.steel, 2); k.each((u, z) => (z === 40 ? [5, "#3fc3ff", 0.7] : null)); },
});
make("mb_cap", { // the vented top of a capacitor field
  top: (k) => { k.noise(["#101828", "#182238", "#22304a", "#30415e", "#46597c"], 1, 2); grid(32).forEach(([u, v], q) => { k.disc(u + 15, v + 15, 14, 5, (i, j, e) => (e > 12.5 ? R.steel[i + j < 0 ? 4 : 1] : R.steel[3])).line(u + 6, v + 6, u + 24, v + 24, 4, R.steel[0]).line(u + 24, v + 6, u + 6, v + 24, 4, R.steel[0]); if (q % 3 === 0) k.disc(u + 15, v + 15, 3, 5, "#ff7a2a", 0.7); }); },
  side: (k) => { k.each(() => [0, "#0c1220"]); for (const u of [1, 33]) k.each((x, z) => { const i = x - u; if (i < 0 || i > 29 || z > 31) return null; const a = (i - 14.5) / 15, h = round(6 * Math.sqrt(max(0, 1 - a * a))); return [h, i > 20 && i < 25 ? "#c8d4f0" : R.navy[a < -0.6 ? 2 : a < 0.1 ? 3 : a < 0.6 ? 2 : 1]]; }); k.plate(0, 33, 64, 15, 5, R.steel, 2); for (let u = 0; u < 64; u += 32) k.rect(u + 12, 39, 8, 2, 6, "#ff7a2a", 0.8); },
});
make("mb_bios", { // blue setup screens full of broken text
  top: (k) => { k.noise(["#050a30", "#0a1250", "#101c78", "#182aa0", "#2a44d0"], 2, 2, 0.04); const r = rng(33); for (let j = 0; j < 10; j++) for (let i = 0; i < 13; i++) { if (r() < 0.35) continue; const c = r() < 0.12 ? "#ffe04a" : r() < 0.1 ? "#ff4a5a" : "#c8d4ff"; for (let q = 0; q < 8; q++) if (r() < 0.6) k.rect(2 + i * 5 + (q % 3), 2 + j * 6 + floor(q / 3) * 1.4, 1, 1, 2, c, 0.6); } k.each((u, v) => (u === 0 || v === 0 ? [1, "#050a30"] : null)).rect(8, 26, 30, 5, 3, "#c8d4ff", 0.35).rect(10, 28, 12, 1, 3, "#101c78"); },
  side: (k) => { k.noise(["#040824", "#080e40", "#0c1660", "#142288", "#2a44d0"], 2, 2, 0.05); const r = rng(35); for (let j = 0; j < 5; j++) for (let i = 0; i < 12; i++) if (r() < 0.62) for (let q = 0; q < 6; q++) if (r() < 0.6) k.rect(3 + i * 5 + (q % 3), 3 + j * 6 + floor(q / 3) * 2, 1, 1, 2, r() < 0.15 ? "#ffe04a" : "#8fa4ff", 0.6); k.plate(0, 33, 64, 15, 4, ["#0a1250", "#101c78", "#2438c0", "#4a64f0", "#a0b4ff"], 2, 0).rect(4, 38, 24, 4, 5, "#c8d4ff", 0.5).rect(36, 38, 14, 4, 5, "#ff4a5a", 0.6); },
});
make("mb_cable", {
  top: (k) => { const C = [R.red, R.yellow, R.dark, R.blue]; k.each((u, v) => { const q = v % 16, r = C[floor(v / 16)]; return [q < 1 ? 0 : 2 + round(3 * sin((q / 15) * PI)), q < 1 ? INK : (u + q * 2) % 8 < 1 ? r[1] : r[q < 4 ? 4 : q < 8 ? 3 : q < 12 ? 2 : 1]]; }); for (const u of [20, 52]) k.rect(u, 0, 5, 64, 7, (i) => R.dark[i === 0 ? 4 : i === 4 ? 1 : 3]); },
  side: (k) => { const C = [R.blue, R.red]; k.each((u, z) => { const q = z % 16, r = C[floor(z / 16) % 2]; return z > 31 ? null : [q < 1 ? 0 : 4, q < 1 ? INK : (u + q * 2) % 8 < 1 ? r[0] : r[q < 4 ? 0 : q < 9 ? 1 : q < 14 ? 2 : 3]]; }); for (const u of [20, 52]) k.rect(u, 0, 5, 32, 6, (i) => R.dark[i === 0 ? 4 : i === 4 ? 1 : 3]); k.plate(0, 33, 64, 15, 5, R.dark, 3); },
});
// ---------- World 5: Hard Drive Hell
make("hd_platter", {
  top: (k) => { k.each((u, v) => { const e = hypot(u - 0, v - 128) % 16, c = floor(hypot(u, v - 128) / 8) % 3; return [e < 1 ? 1 : 2, R.steel[e < 1 ? 1 : c + 2 > 4 ? 4 : c + 2]]; }).each((u, v) => (hash(u >> 1, floor(hypot(u, v - 128) / 4), 6) > 0.965 ? [2, "#c078ff", 0.8] : null)); k.each((u, v) => (u === 0 || v === 0 ? [1, R.steel[1]] : null)); },
  side: (k) => { k.each((u, z) => [z % 8 < 2 ? 0 : 3, z % 8 < 2 ? "#0c0a1c" : R.steel[z % 8 === 7 ? 4 : 2 - (z % 8 === 2)]]); k.each((u, z) => (z % 8 < 2 && z < 32 && (u + z * 3) % 16 < 5 ? [1, "#8a3cff", 0.8] : null)); k.plate(0, 33, 64, 15, 4, R.steel, 3, 0); },
});
make("hd_case", {
  top: (k) => { k.noise(["#14121e", "#1e1b2c", "#2a263c", "#3a3552", "#565076"], 2, 2, 0.2); k.each((u, v) => (u % 32 === 0 || v % 32 === 0 ? [1, "#0c0a14"] : null)); k.bolts([[8, 8], [40, 40]], R.steel); k.rect(40, 8, 16, 8, 3, "#d8d2e8").rect(42, 10, 9, 1, 3, INK).rect(42, 13, 12, 1, 3, INK); },
  side: (k) => { k.noise(["#100e18", "#181524", "#221e32", "#302b46", "#4a4468"], 2, 2, 0.18); for (let u = 0; u < 64; u += 16) k.rect(u + 6, 0, 4, 32, 4, (i) => ["#3a3552", "#2a263c", "#2a263c", "#14121e"][i]); k.plate(0, 33, 64, 15, 4, ["#1e1b2c", "#2a263c", "#3a3552", "#565076", "#8078a8"], 2); k.each((u, z) => (z === 38 && u % 16 < 9 ? [5, "#a04aff", 0.8] : null)); },
});
make("hd_file", { // walls and floors of stacked folders
  top: (k) => { grid(32).forEach(([u, v], q) => { const r = [R.yellow, R.paper, R.paper, R.orange][q]; k.plate(u + 1, v + 4, 30, 27, 3, r, 2, 0.03).plate(u + 2, v + 1, 12, 4, 3, r, 3, 0); for (let i = 0; i < 3; i++) k.rect(u + 5, v + 10 + i * 5, 20 - i * 6, 1, 3, r[0]); }); k.each((u, v) => (u % 32 === 0 || v % 32 === 0 ? [0, "#2a1c10"] : null)); },
  side: (k) => { k.each((u, z) => { const s = floor(z / 3), r = [R.paper, R.paper, R.yellow, R.paper, R.orange, R.paper, R.blue][(s * 5 + floor((u + s * 7) / 32)) % 7]; return z > 31 ? null : [2 + (hash(s, u >> 4, 1) > 0.5), z % 3 === 0 ? r[1] : r[3 - (hash(u >> 2, s, 2) < 0.2)]]; }); k.plate(0, 33, 64, 15, 4, R.yellow, 2, 0.03); for (const u of [6, 38]) k.rect(u, 37, 18, 7, 5, R.paper[4]).rect(u + 2, 40, 12, 1, 5, INK); },
});
make("hd_corrupt", { // broken sectors
  top: (k) => { k.each((u, v) => { const q = hash(u >> 3, v >> 2, 3), p = hash(u >> 2, v >> 3, 8); return [2 + (q > 0.7) + (p > 0.8), q > 0.86 ? "#1c0a34" : p > 0.75 ? "#3a1668" : "#26104a"]; }); k.each((u, v) => { const q = hash(u >> 3, v >> 1, 13); return q > 0.955 ? [4, ["#ff2ad0", "#4af8ff", "#b478f4"][(u >> 3) % 3], 1] : null; }); k.each((u, v) => (hash(u >> 2, v >> 2, 23) > 0.96 ? [0, "#05020c"] : null)); },
  side: (k) => { k.each((u, z) => { const q = hash(u >> 3, z >> 2, 4); return [2 + (q > 0.65) * 2, q > 0.8 ? "#14062a" : q > 0.4 ? "#1e0c3c" : "#2c1254"]; }); k.each((u, z) => (hash(u >> 3, z >> 1, 14) > 0.94 ? [5, ["#ff2ad0", "#4af8ff", "#b478f4"][(u >> 3) % 3], 1] : null)); k.each((u, z) => (z >= 34 ? [4 + (hash(u >> 2, z >> 2, 1) > 0.7), hash(u >> 2, z >> 2, 1) > 0.7 ? "#6a28b0" : "#48188a"] : null)); k.each((u, z) => (z === 40 && hash(u >> 2, 1, 1) > 0.3 ? [5, "#ff2ad0", 1] : null)); },
});
make("hd_grave", { // deleted: cold grey dust and hollow outlines
  top: (k) => { k.noise(["#20242c", "#2e343e", "#3e4652", "#525c6a", "#707c8c"], 2, 2, 0.16, 2); for (const [u, v] of [[4, 6], [36, 34]]) for (let i = 0; i < 22; i += 1) if (i % 4 < 2) k.rect(u + i, v, 1, 1, 2, "#a8b8cc", 0.3).rect(u + i, v + 24, 1, 1, 2, "#a8b8cc", 0.3).rect(u, v + i, 1, 1, 2, "#a8b8cc", 0.3).rect(u + 22, v + i, 1, 1, 2, "#a8b8cc", 0.3); const r = rng(61); for (let q = 0; q < 4; q++) { let u = r() * 64, v = r() * 64; for (let s = 0; s < 8; s++) { const a = u + r() * 8 - 3, b = v + r() * 6 - 1; k.line(u, v, a, b, 0, "#14171e"); u = a; v = b; } } },
  side: (k) => { k.each(() => [0, "#14171e"]); for (let z = 0; z < 3; z++) for (let q = 0; q < 3; q++) k.plate(q * 21 + (z % 2 ? 10 : 0) + 1, z * 11, 20, 10, 2 + (hash(q, z, 9) > 0.5), ["#20242c", "#2e343e", "#3e4652", "#525c6a", "#707c8c"], 2 - (hash(q, z, 3) > 0.6), 0.14); k.plate(0, 34, 64, 14, 4, ["#2e343e", "#3e4652", "#525c6a", "#707c8c", "#a0aebe"], 2, 0.1); },
});
make("hd_backup", { // the last clean copy: white, gold and hopeful
  top: (k) => { k.each(() => [1, R.gold[2]]); grid(32).forEach(([u, v]) => k.plate(u + 1, v + 1, 30, 30, 3, ["#8090b8", "#b8c4e0", "#dce6f8", "#f4f8ff", "#ffffff"], 2, 0.03).rect(u + 11, v + 11, 10, 10, 3, (i, j) => (abs(i - 4.5) + abs(j - 4.5) < 5 ? "#6cf0ff" : R.gold[3]), 0.5)); },
  side: (k) => { k.each(() => [1, R.gold[1]]); for (const u of [0, 32]) k.plate(u + 1, 0, 30, 31, 3, ["#6474a0", "#98a6cc", "#c0cce6", "#e4ecfa", "#ffffff"], 2, 0.03).rect(u + 13, 4, 5, 22, 2, "#6cf0ff", 0.6); k.plate(0, 33, 64, 15, 5, R.gold, 3, 0); },
});
export const TILE_NAMES = Object.keys(TILES);
