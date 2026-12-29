/*
 * Draws every tiling surface of Byte Size Ver. 3.0 in Art Motion Studio.
 *   node textures.mjs            all surfaces
 *   node textures.mjs pcb chip   only these
 * Color, height, roughness and glow are painted from the same shapes, so a groove is dark, recessed and
 * rough in the same place. Normal and occlusion maps are generated from the painted height map.
 * Colors stay near white or gray: the game tints them per object. pack.py makes the files the game loads.
 */
import { connect } from "./ams_client.mjs";
import { fileURLToPath } from "node:url";
import { mkdirSync } from "node:fs";
const S = 1024, HERE = fileURLToPath(new URL("..", import.meta.url));
const g = (v) => { const h = Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0"); return `#${h}${h}${h}`; };
const col = (v) => (typeof v === "number" ? g(v) : v);
const rng = (s) => () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
const MAPS = { a: "albedo", h: "height", r: "roughness", e: "emission" };

// A painter that sends one shape to several maps at once and repeats it across the tile's edges
class Tile {
  constructor(name, base, grain = {}) { this.name = name; this.base = base; this.grain = grain; this.ops = { a: [], h: [], r: [], e: [] }; this.texts = []; }
  put(v, x0, y0, x1, y1, make) {
    for (const k of "ahre") {
      if (v[k] === undefined) continue;
      for (const dx of [-S, 0, S]) for (const dy of [-S, 0, S]) if (x1 + dx > 0 && x0 + dx < S && y1 + dy > 0 && y0 + dy < S) this.ops[k].push(make(dx, dy, col(v[k]), v.o ?? 1));
    }
    return this;
  }
  rect(x, y, w, h, v, radius = 0) { return this.put(v, x, y, x + w, y + h, (dx, dy, fill, opacity) => ["draw_shape", { shape: "rect", x: x + dx, y: y + dy, width: w, height: h, radius, fill, opacity }]); }
  disc(cx, cy, r, v) { return this.put(v, cx - r, cy - r, cx + r, cy + r, (dx, dy, fill, opacity) => ["draw_shape", { shape: "ellipse", x: cx - r + dx, y: cy - r + dy, width: 2 * r, height: 2 * r, fill, opacity }]); }
  poly(pts, v) { const X = pts.map((p) => p[0]), Y = pts.map((p) => p[1]); return this.put(v, Math.min(...X), Math.min(...Y), Math.max(...X), Math.max(...Y), (dx, dy, fill, opacity) => ["draw_shape", { shape: "path", points: pts.map(([x, y]) => ({ x: x + dx, y: y + dy })), fill, opacity }]); }
  line(pts, w, v) { const X = pts.map((p) => p[0]), Y = pts.map((p) => p[1]); return this.put(v, Math.min(...X) - w, Math.min(...Y) - w, Math.max(...X) + w, Math.max(...Y) + w, (dx, dy, color, opacity) => ["draw_line", { points: pts.map(([x, y]) => ({ x: x + dx, y: y + dy })), color, width: w, smooth: false, opacity }]); }
  text(t, x, y, size, v) { this.texts.push([t, x, y, size, v]); return this; }
}
const TILES = {
  // Solder mask with bundles of traces, vias and little pads
  pcb() {
    const t = new Tile("pcb", { a: 150, h: 96, r: 120, e: 0 }, { a: 3 }), R = rng(7);
    const trace = (pts, w = 9, lit = 0) => t.line(pts, w + 5, { h: 120, a: 162 }).line(pts, w, { a: 214, h: 150, r: 84, e: lit });
    const via = (x, y, r = 13) => t.disc(x, y, r, { a: 236, h: 168, r: 60 }).disc(x, y, r * 0.45, { a: 40, h: 40, r: 200 });
    for (let b = 0; b < 8; b++) {
      const y = 24 + b * 128, n = 2 + Math.floor(R() * 3), bend = 180 + R() * 520, drop = (R() < 0.5 ? -1 : 1) * 64;
      for (let k = 0; k < n; k++) { const yy = y + k * 24, lit = k === 0 ? 255 : k === 2 ? 110 : 0, bx = bend + k * (drop > 0 ? -10 : 10); if (b % 2) { trace([[-10, yy], [bx, yy], [bx + 64, yy + drop], [bx + 190, yy + drop]], 9, lit); via(bx + 196, yy + drop); trace([[bx + 330, yy], [S + 10, yy]], 9, lit); via(bx + 324, yy); } else trace([[-10, yy], [S + 10, yy]], 9, lit); }
    }
    for (let k = 0; k < 7; k++) { const x = 60 + R() * 900, y = 88 + Math.floor(R() * 8) * 128; t.rect(x, y, 74, 30, { a: 228, h: 140, r: 200 }, 4).rect(x + 4, y + 4, 18, 22, { a: 250, h: 190, r: 70 }, 2).rect(x + 52, y + 4, 18, 22, { a: 250, h: 190, r: 70 }, 2).rect(x + 22, y + 2, 30, 26, { a: 46, h: 220, r: 150 }, 3); }
    for (let k = 0; k < 16; k++) via(R() * S, 100 + Math.floor(R() * 8) * 128, 9);
    return t.text("R101", 110, 66, 24, { a: "#f2f2f2" }).text("C42", 640, 322, 24, { a: "#f2f2f2" }).text("BYTE-3", 300, 706, 26, { a: "#f2f2f2" });
  },
  // Clean plastic panels: seams, screws, vents and a stripe
  panel() {
    const t = new Tile("panel", { a: 70, h: 40, r: 190, e: 0 }, { a: 2 }), R = rng(21);
    const plate = (x, y, w, h, k) => {
      const s = 214 + (k % 3) * 9; t.rect(x + 5, y + 5, w - 10, h - 10, { a: s - 26, h: 120, r: 120 }, 22).rect(x + 11, y + 11, w - 22, h - 22, { a: s, h: 170, r: 92 }, 17);
      for (const [sx, sy] of [[36, 36], [w - 36, 36], [36, h - 36], [w - 36, h - 36]]) t.disc(x + sx, y + sy, 11, { a: 120, h: 110, r: 70 }).disc(x + sx, y + sy, 8, { a: 190, h: 150, r: 60 }).line([[x + sx - 5, y + sy - 5], [x + sx + 5, y + sy + 5]], 3, { a: 70, h: 90 });
    };
    plate(0, 0, 512, 512, 0); plate(512, 0, 512, 256, 1); plate(512, 256, 256, 256, 2); plate(768, 256, 256, 256, 0); plate(0, 512, 256, 256, 1); plate(256, 512, 256, 256, 2); plate(0, 768, 512, 256, 0); plate(512, 512, 512, 512, 1);
    t.rect(96, 150, 320, 212, { a: 176, h: 140, r: 130 }, 26).rect(104, 158, 304, 196, { a: 226, h: 186, r: 84 }, 20);
    for (let k = 0; k < 6; k++) t.rect(590, 74 + k * 20, 200, 10, { a: 52, h: 70, r: 210 }, 5);
    t.rect(850, 76, 90, 14, { a: 235, e: 255, h: 150, r: 60 }, 7).rect(850, 104, 50, 14, { a: 235, e: 200, h: 150, r: 60 }, 7);
    for (let k = 0; k < 5; k++) t.rect(80, 836 + k * 24, 170, 11, { a: 52, h: 70, r: 210 }, 5);
    t.rect(640, 640, 256, 256, { a: 172, h: 138, r: 130 }, 128).rect(652, 652, 232, 232, { a: 228, h: 188, r: 84 }, 116).disc(768, 768, 44, { a: 70, h: 90, r: 180 }).disc(768, 768, 30, { a: 236, h: 130, r: 60, e: 230 });
    for (let k = 0; k < 26; k++) { const x = R() * S, y = R() * S, a = R() * 6, l = 8 + R() * 30; t.line([[x, y], [x + Math.cos(a) * l, y + Math.sin(a) * l]], 1.5, { a: 160, r: 150, h: 160, o: 0.45 }); }
    return t;
  },
  // Black epoxy with a dimple and rows of solder balls
  chip() {
    const t = new Tile("chip", { a: 122, h: 128, r: 168, e: 0 }, { a: 7, h: 4 });
    t.rect(18, 18, 988, 988, { a: 134, h: 150, r: 150 }, 30).rect(34, 34, 956, 956, { a: 126, h: 142, r: 172 }, 22).disc(100, 100, 30, { a: 92, h: 96, r: 110 });
    for (let k = 0; k < 9; k++) { t.rect(160 + k * 80, 52, 42, 22, { a: 230, h: 178, r: 66 }, 4).rect(160 + k * 80, 950, 42, 22, { a: 230, h: 178, r: 66 }, 4); }
    t.rect(210, 640, 604, 5, { a: 186, r: 210 }).rect(210, 700, 380, 14, { a: 196, r: 210 }, 4); for (let k = 0; k < 24; k++) t.rect(210 + k * 25, 740, k % 3 ? 7 : 14, 74, { a: 196, r: 210 });
    return t.text("BS-3000", 210, 330, 150, { a: "#c9ccd2", r: "#d8d8d8" }).text("8-BIT HERO  REV C", 214, 512, 54, { a: "#b9bcc4", r: "#d8d8d8" });
  },
  metal() {
    const t = new Tile("metal", { a: 206, h: 128, r: 96, e: 0 }, { a: 2 }), R = rng(5);
    for (let k = 0; k < 340; k++) { const y = R() * S, x = R() * S, l = 160 + R() * 700, v = R(); t.line([[x, y], [x + l, y]], 1 + R() * 2.5, { a: 186 + v * 50, h: 116 + v * 24, r: 70 + v * 70, o: 0.42 }); }
    for (let k = 0; k < 16; k++) { const x = R() * S, y = R() * S, a = R() * 6, l = 14 + R() * 60; t.line([[x, y], [x + Math.cos(a) * l, y + Math.sin(a) * l]], 2, { a: 240, h: 92, r: 50, o: 0.7 }); }
    return t;
  },
  // The micro-surface of characters and props: faint speckle and scuffs
  plastic() {
    const t = new Tile("plastic", { a: 240, h: 128, r: 128, e: 0 }, { a: 2, h: 3 }), R = rng(11);
    for (let k = 0; k < 260; k++) t.disc(R() * S, R() * S, 2 + R() * 5, { h: R() < 0.5 ? 118 : 138, r: 112 + R() * 40, a: 232 + R() * 16, o: 0.6 });
    for (let k = 0; k < 60; k++) { const x = R() * S, y = R() * S, a = R() * 6, l = 10 + R() * 60; t.line([[x, y], [x + Math.cos(a) * l, y + Math.sin(a) * l]], 1.6, { a: 222, h: 112, r: 176, o: 0.55 }); }
    for (let k = 0; k < 9; k++) t.disc(R() * S, R() * S, 50 + R() * 60, { r: 146, a: 234, o: 0.35 });
    return t;
  },
  // Memory cells in rows. Some hold a one
  memory() {
    const t = new Tile("memory", { a: 96, h: 60, r: 170, e: 0 }, { a: 2 }), R = rng(3), c = 128;
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
      const v = 200 + R() * 34, one = R() < 0.24; t.rect(x * c + 7, y * c + 7, c - 14, c - 14, { a: v - 30, h: 130, r: 120 }, 18).rect(x * c + 13, y * c + 13, c - 26, c - 26, { a: v, h: 172, r: 82 }, 13);
      if (one) t.rect(x * c + 34, y * c + 34, 60, 60, { a: 120, h: 120, r: 60 }, 12).rect(x * c + 40, y * c + 40, 48, 48, { a: 245, h: 150, r: 50, e: 255 }, 9);
      else if (R() < 0.35) t.rect(x * c + 40, y * c + 58, 48, 10, { a: 130, h: 120, r: 160 }, 5);
    }
    for (let y = 0; y < 8; y += 2) t.line([[0, y * c], [S, y * c]], 6, { a: 210, h: 90, r: 60, e: 120 });
    return t;
  },
  // Giant pixels with stepped heights
  pixel() {
    const t = new Tile("pixel", { a: 60, h: 20, r: 180, e: 0 }, { a: 2 }), R = rng(17), c = 128;
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
      const lv = Math.floor(R() * 4), v = 176 + lv * 24; t.rect(x * c + 2, y * c + 2, c - 4, c - 4, { a: v - 22, h: 70 + lv * 34, r: 110 }, 5).rect(x * c + 9, y * c + 9, c - 18, c - 18, { a: v, h: 100 + lv * 38, r: 70 + lv * 14 }, 4).rect(x * c + 16, y * c + 16, 26, 10, { a: 252, r: 50 }, 3).rect(x * c + 16, y * c + 16, 10, 26, { a: 252, r: 50 }, 3);
      if (R() < 0.1) t.rect(x * c + 9, y * c + 9, c - 18, c - 18, { a: 250, e: 220 }, 4);
    }
    return t;
  },
  // Crystal facets on a warped triangle grid
  facet() {
    const t = new Tile("facet", { a: 190, h: 100, r: 90, e: 0 }), R = rng(29), n = 6, c = S / n, P = [];
    for (let y = 0; y < n; y++) { P.push([]); for (let x = 0; x < n; x++) P[y].push([(R() - 0.5) * c * 0.62, (R() - 0.5) * c * 0.62]); }
    const at = (x, y) => { const p = P[((y % n) + n) % n][((x % n) + n) % n]; return [x * c + p[0], y * c + p[1]]; };
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const q = [at(x, y), at(x + 1, y), at(x + 1, y + 1), at(x, y + 1)];
      for (const tri of R() < 0.5 ? [[0, 1, 2], [0, 2, 3]] : [[0, 1, 3], [1, 2, 3]]) { const v = R(); t.poly(tri.map((k) => q[k]), { a: 168 + v * 80, h: 70 + v * 130, r: 46 + v * 70 }); }
      for (const [a, b] of [[0, 1], [0, 3]]) t.line([q[a], q[b]], 4, { a: 250, h: 60, r: 40, e: R() < 0.4 ? 170 : 40 });
    }
    return t;
  },
  // Copper cold plate: hexagons, channels and bolts
  core() {
    const t = new Tile("core", { a: 128, h: 60, r: 150, e: 0 }, { a: 3 }), R = rng(41), nx = 6, ny = 8, w = S / nx, h = S / ny;
    for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) {
      const cx = x * w + (y % 2 ? w / 2 : 0), cy = y * h + h / 2, hex = (r) => [0, 1, 2, 3, 4, 5].map((k) => [cx + Math.cos((k + 0.5) * Math.PI / 3) * r, cy + Math.sin((k + 0.5) * Math.PI / 3) * r * 0.9]), v = 196 + R() * 40, hot = R() < 0.16;
      t.poly(hex(88), { a: hot ? 235 : 80, h: 40, r: 190, e: hot ? 255 : 0 }).poly(hex(80), { a: v - 34, h: 130, r: 110 }).poly(hex(72), { a: v, h: 176, r: 74 + R() * 34 });
      if (R() < 0.4) t.disc(cx, cy, 24, { a: v - 50, h: 130, r: 90 }).disc(cx, cy, 18, { a: v + 14, h: 200, r: 60 });
      else if (R() < 0.4) for (const k of [-1, 0, 1]) t.rect(cx - 38, cy + k * 20 - 5, 76, 10, { a: v - 62, h: 110, r: 150 }, 5);
    }
    return t;
  },
  // Drive casing: tracks, sector marks and embossed arcs
  sector() {
    const t = new Tile("sector", { a: 190, h: 120, r: 90, e: 0 }, { a: 2 }), R = rng(53);
    for (let y = 0; y < 16; y++) { t.rect(0, y * 64, S, 5, { a: 90, h: 70, r: 160 }).rect(0, y * 64 + 5, S, 3, { a: 240, h: 150, r: 60 }); let x = R() * 200; while (x < S + 150) { const l = 40 + R() * 190; t.rect(x, y * 64 + 22, l, 26, { a: 172 + R() * 60, h: 150, r: 60 + R() * 60 }, 13); if (R() < 0.22) t.rect(x + 10, y * 64 + 31, l - 20, 8, { a: 250, e: 255, r: 40 }, 4); x += l + 18; if (x + 60 > S) break; } }
    for (const [x, y] of [[256, 256], [768, 768]]) t.disc(x, y, 118, { a: 96, h: 80, r: 150 }).disc(x, y, 110, { a: 214, h: 168, r: 70 }).disc(x, y, 74, { a: 130, h: 110, r: 120 }).disc(x, y, 66, { a: 226, h: 190, r: 60 }).disc(x, y, 20, { a: 70, h: 60, r: 180 });
    return t;
  },
  // Rows of made-up code symbols on glass
  code() {
    const t = new Tile("code", { a: 60, h: 120, r: 50, e: 0 }), R = rng(61), n = 16, c = S / n;
    for (let x = 0; x < n; x++) for (let y = 0; y < n; y++) {
      const X = x * c, Y = y * c, lit = R() < 0.75 ? 60 + R() * 195 : 24, p = () => [X + 14 + Math.floor(R() * 3) * 18, Y + 12 + Math.floor(R() * 3) * 20];
      t.rect(X + 2, Y + 2, c - 4, c - 4, { a: 78, h: 134, r: 40 }, 6);
      for (let k = 0; k < 3; k++) { const a = p(), b = p(); t.line([a, [b[0], a[1]], b], 6, { a: 236, h: 160, e: lit, r: 60 }); }
    }
    return t;
  },
  // Ventilation mesh
  grate() {
    const t = new Tile("grate", { a: 200, h: 176, r: 84, e: 0 }, { a: 2 }), c = 128;
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { const cx = x * c + (y % 2 ? 64 : 0) + 32, cy = y * c + 64; t.disc(cx, cy, 50, { a: 150, h: 120, r: 110 }).disc(cx, cy, 43, { a: 22, h: 10, r: 230 }); }
    return t;
  },
  // Woven fabric and rubber grip
  weave() {
    const t = new Tile("weave", { a: 150, h: 70, r: 210, e: 0 }, { a: 4 }), c = 64;
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) (x + y) % 2 ? t.rect(x * c + 3, y * c + 10, c - 6, c - 20, { a: 226, h: 180, r: 190 }, 16).rect(x * c + 10, y * c + 18, c - 20, 6, { a: 246, h: 206, r: 180 }, 3) : t.rect(x * c + 10, y * c + 3, c - 20, c - 6, { a: 206, h: 160, r: 200 }, 16);
    return t;
  },
};
const STRENGTH = { plastic: 1.1, metal: 1.2, pcb: 2.6, code: 2, weave: 3, chip: 2 };
const want = process.argv.slice(2), app = await connect();
mkdirSync(`${HERE}exports`, { recursive: true });
for (const [name, make] of Object.entries(TILES)) {
  if (want.length && !want.includes(name)) continue;
  const t = make(), at = Date.now(), { project_id } = await app.call("create_texture_project", { name: `texture_${name}`, size: S, maps: ["albedo", "height", "roughness", "emission"] });
  for (const k of "ahre") {
    const m = await app.call("create_texture_map", { project_id, type: MAPS[k] }), layer = m.layer_id, args = (a) => ({ project_id, layer, ...a });
    await app.batch([{ tool: "fill_region", args: args({ color: col(t.base[k]) }) }, ...t.ops[k].map(([tool, a]) => ({ tool, args: args(a) }))]);
    if (t.grain[k]) await app.call("apply_filter", args({ filter: "addNoise", params: { amount: t.grain[k], mono: true, kind: "gaussian", seed: 7 } }));
    if (k === "h") await app.call("apply_filter", args({ filter: "gaussianBlur", params: { radius: 1.4 } }));
    for (const [text, x, y, size, v] of t.texts) if (v[k]) await app.call("draw_text", { project_id, text, x, y, size, color: v[k], weight: 700, font: "Consolas" });
  }
  await app.call("generate_normal_map", { project_id, source: "height", strength: STRENGTH[name] || 2.4, large_shapes: 0.35 });
  await app.call("generate_texture_map", { project_id, type: "ao", source: "height" });
  await app.call("save_project_as", { project_id, path: `${HERE}environment\\texture_${name}`.replaceAll("/", "\\") });
  await app.call("export_texture_maps", { project_id, folder: `${HERE}exports\\${name}`.replaceAll("/", "\\"), maps: ["albedo", "normal", "roughness", "ao", "emission"], format: "png" });
  await app.call("close_project", { project_id, discard_changes: true });
  console.log(name, `${((Date.now() - at) / 1000).toFixed(1)} s`);
}
app.close();
