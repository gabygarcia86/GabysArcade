/*
 * A small voxel modelling kit. x goes right, y toward the viewer (the front of a model is its largest y),
 * z up; slice 0 stands on the ground. Shapes are shaded with short color ramps, dark to light.
 * Every movable or glowing piece is its own Part, which becomes its own layer in Sprite Stacker Studio.
 */
export const INK = "#12122a";
export const R = {
  lav: ["#2a2a5c", "#4c4f96", "#7a7fd0", "#b3b8f0", "#e8ebff"], steel: ["#23283f", "#49526f", "#7f8aa8", "#b7c1d6", "#eef3fb"],
  navy: ["#0c1030", "#151c4e", "#22307a", "#3450b0", "#5b80e0"], blue: ["#0b2a86", "#0f52d6", "#1f86ff", "#3fc3ff", "#b5f2ff"],
  cyan: ["#064a6b", "#0a84a8", "#14c4e0", "#6cf0ff", "#e2ffff"], teal: ["#063f3e", "#0b6f64", "#15a98a", "#4fe0b0", "#c4ffe0"],
  green: ["#0b3d1a", "#167a2c", "#35b83a", "#86e84a", "#dcff9a"], lime: ["#2b4a08", "#5a8c0c", "#96cc1c", "#d0f24c", "#f8ffb0"],
  yellow: ["#6b3a05", "#b87410", "#f2b61e", "#ffe052", "#fffbc0"], gold: ["#5a3208", "#a0641a", "#dca035", "#ffd868", "#fff6c8"],
  orange: ["#5c1a08", "#a83a0c", "#f0701a", "#ffa84a", "#ffe0a8"], copper: ["#3f1a12", "#7c3620", "#b8603a", "#e59a68", "#ffd6b0"],
  red: ["#4a0818", "#961028", "#e02a38", "#ff6a5e", "#ffc0b0"], pink: ["#5a0a4a", "#a8187c", "#ec3fa8", "#ff86cc", "#ffd8f0"],
  purple: ["#260a4e", "#4c1c8c", "#7e3cd0", "#b478f4", "#e8ccff"], dark: ["#0e0e1c", "#1a1a30", "#2a2a48", "#40406a", "#606092"],
  brown: ["#2c160c", "#5a3018", "#8c5428", "#c08648", "#ecc48c"], white: ["#6e78a0", "#a4aed0", "#d4dcf0", "#f0f4ff", "#ffffff"],
  board: ["#04201c", "#083a30", "#0d5a44", "#178060", "#36b482"], paper: ["#8a7a5c", "#c8b88c", "#efe2bc", "#fbf4dc", "#ffffff"],
};
const { floor, round, abs, sin, cos, max, min, hypot, PI } = Math;
export { floor, round, abs, sin, cos, max, min, hypot, PI };
export const clamp = (v, a, b) => max(a, min(b, v));
export function rng(seed) { let s = (seed * 2654435761) >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
const rgb = (c) => [1, 3, 5].map((k) => parseInt(c.slice(k, k + 2), 16));
export const mix = (a, b, t) => { const p = rgb(a), q = rgb(b); return "#" + p.map((v, k) => round(v + (q[k] - v) * t).toString(16).padStart(2, "0")).join(""); };
const hash = (x, y, z) => { let h = (x * 374761393 + y * 668265263 + z * 2147483647) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export { hash };

/* o: pivot [x, y, z] = the joint it turns around; glow 0..1 = shines by itself; on = the part it moves along with; opacity; metal */
export class Part {
  constructor(name, o = {}) { this.name = name; this.o = o; this.v = new Map(); this.mirror = null; }
  set(x, y, z, c) {
    x = round(x); y = round(y); z = round(z);
    if (z < 0 || x < 0 || y < 0) return this;
    const put = (X) => { const k = `${X},${y},${z}`; c ? this.v.set(k, c) : this.v.delete(k); };
    put(x); if (this.mirror !== null) put(2 * this.mirror - x);
    return this;
  }
  get(x, y, z) { return this.v.get(`${x},${y},${z}`); }
  // Mirrors everything drawn from now on around x = m (may be a half). null switches it off
  sym(m) { this.mirror = m; return this; }
  // f(x, y, z) returns a color or nothing
  fill(x, y, z, w, d, h, f) { for (let k = 0; k < h; k++) for (let j = 0; j < d; j++) for (let i = 0; i < w; i++) { const c = typeof f === "function" ? f(x + i, y + j, z + k, i, j, k) : f; if (c || f === null) this.set(x + i, y + j, z + k, c === "erase" ? null : c); } return this; } // "erase" removes
  // A box with lighter top edges, darker feet and cut corners (cut 0, 1 or 2)
  box(x, y, z, w, d, h, ramp, { m = 2, cut = 1, hollow = false, grain = 0 } = {}) {
    return this.fill(x, y, z, w, d, h, (X, Y, Z, i, j, k) => {
      const ex = min(i, w - 1 - i), ey = min(j, d - 1 - j), ez = min(k, h - 1 - k), near = [ex, ey, ez].sort((a, b) => a - b);
      if (cut && near[0] + near[1] < cut) return null;
      if (cut > 1 && ex + ey + ez < cut + 1) return null;
      if (hollow && near[0] > 1) return null;
      let s = m;
      if (k === h - 1) s = ex === 0 || ey === 0 ? m + 2 : m + 1; else if (near[0] + near[1] === (cut ? 1 : 0)) s = m + 1; else if (k === 0) s = m - 1;
      if (grain && hash(X, Y, Z) < grain) s -= 1;
      return ramp[clamp(s, 0, 4)];
    });
  }
  ball(cx, cy, cz, rx, ry, rz, ramp, { m = 2, from = -Infinity, to = Infinity, f = null } = {}) {
    for (let z = floor(cz - rz); z <= cz + rz + 1; z++) for (let y = floor(cy - ry); y <= cy + ry + 1; y++) for (let x = floor(cx - rx); x <= cx + rx + 1; x++) {
      const u = (x - cx) / rx, v = (y - cy) / ry, w = (z - cz) / rz, q = u * u + v * v + w * w;
      if (q > 1 || z < from || z > to) continue;
      const c = f?.(x, y, z, u, v, w);
      this.set(x, y, z, c ?? ramp[clamp(m + (w > 0.6 ? 2 : w > 0.1 ? 1 : w < -0.55 ? -1 : 0), 0, 4)]);
    }
    return this;
  }
  // axis "x", "y" or "z"; r may be a function of the place along the axis (0..1)
  cyl(axis, cx, cy, cz, r, len, ramp, { m = 2, hole = 0, f = null } = {}) {
    for (let k = 0; k < len; k++) {
      const q = typeof r === "function" ? r(len > 1 ? k / (len - 1) : 0) : r, n = Math.ceil(q);
      for (let a = -n; a <= n; a++) for (let b = -n; b <= n; b++) {
        const e = hypot(a, b);
        if (e > q + 0.2 || e < hole) continue;
        const [x, y, z] = axis === "x" ? [cx + k, cy + a, cz + b] : axis === "y" ? [cx + a, cy + k, cz + b] : [cx + a, cy + b, cz + k];
        const up = axis === "z" ? (k === len - 1 ? 1 : 0) : b / (q || 1), c = f?.(k, a, b, e);
        this.set(x, y, z, c ?? ramp[clamp(m + (up > 0.5 ? 1 : up < -0.6 ? -1 : 0) + (axis === "z" && k === len - 1 && e > q - 1 ? 1 : 0), 0, 4)]);
      }
    }
    return this;
  }
  line(x0, y0, z0, x1, y1, z1, c, r = 0) {
    const n = Math.ceil(max(abs(x1 - x0), abs(y1 - y0), abs(z1 - z0))) || 1;
    for (let k = 0; k <= n; k++) { const t = k / n, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t, z = z0 + (z1 - z0) * t; if (!r) this.set(x, y, z, Array.isArray(c) ? c[2] : c); else for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) for (let e = -r; e <= r; e++) if (hypot(a, b, e) <= r + 0.3) this.set(x + a, y + b, z + e, Array.isArray(c) ? c[e > 0 ? 3 : e < 0 ? 1 : 2] : c); }
    return this;
  }
  // Pixel art on the front (side "front"), back, left, right or top. rows from top to bottom; "." is left alone. depth: how thick
  stamp(rows, legend, x, y, z, side = "front", depth = 1) {
    rows.forEach((row, r) => [...row].forEach((ch, c) => {
      const v = legend[ch]; if (ch === "." || ch === " " || (!v && ch !== "-")) return;
      for (let k = 0; k < depth; k++) {
        const col = ch === "-" ? null : v, zz = z + rows.length - 1 - r;
        if (side === "front") this.set(x + c, y - k, zz, col); else if (side === "back") this.set(x - c, y + k, zz, col);
        else if (side === "right") this.set(x - k, y - c, zz, col); else if (side === "left") this.set(x + k, y + c, zz, col); else this.set(x + c, y + r, z - k, col);
      }
    }));
    return this;
  }
  paint(f) { for (const [k, c] of [...this.v]) { const [x, y, z] = k.split(",").map(Number), n = f(x, y, z, c); if (n === null) this.v.delete(k); else if (n) this.v.set(k, n); } return this; }
  move(dx, dy, dz) { const n = new Map(); for (const [k, c] of this.v) { const [x, y, z] = k.split(",").map(Number); if (z + dz >= 0) n.set(`${x + dx},${y + dy},${z + dz}`, c); } this.v = n; return this; }
  add(other, dx = 0, dy = 0, dz = 0) { for (const [k, c] of other.v) { const [x, y, z] = k.split(",").map(Number); this.set(x + dx, y + dy, z + dz, c); } return this; }
}

/*
 * A model: { name, w, d, h, parts, anchor [x, y], anims }.
 * anims: { walk: { n, fps, loop, dirs: 8 | 1 | [yaw...], pose(i, t) => ({ partName: { z: 1, rx: 20 } }) } }
 * Values: x, y, z in voxels, rx (lean forward), ry (sideways), rz (turn) in degrees, sx, sy, sz, opacity.
 */
const GLYPH = [..."abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!#$%&()*+,/:;<=>?@[]^_{|}~"];
export function steps(model) {
  const out = [{ tool: "create_model", args: { name: model.name, width: model.w, height: model.d, slices: model.h } }];
  const on = { model: model.name };
  for (const p of model.parts) {
    const base = model.parts.find((q) => q.name === p.o.on) || p, v = base.o.pivot || [model.w / 2, model.d / 2, 0];
    out.push({ tool: "create_layer", args: { ...on, name: p.name, pivot: { x: v[0], y: v[1], z: v[2] } } });
    const legend = {}, key = new Map(), slices = new Map(); let cut = 0;
    for (const [k, c] of p.v) {
      const [x, y, z] = k.split(",").map(Number);
      if (x >= model.w || y >= model.d || z >= model.h) { cut++; continue; }
      if (!key.has(c)) { if (key.size >= GLYPH.length) throw new Error(`${model.name}/${p.name}: too many colors`); key.set(c, GLYPH[key.size]); legend[GLYPH[key.size - 1]] = c; }
      if (!slices.has(z)) slices.set(z, []);
      slices.get(z).push([x, y, key.get(c)]);
    }
    if (cut > 6) console.log(`  ${model.name}/${p.name}: ${cut} voxels outside the model were left out`);
    const same = new Map();
    for (const [z, list] of slices) {
      const x0 = min(...list.map((q) => q[0])), x1 = max(...list.map((q) => q[0])), y0 = min(...list.map((q) => q[1])), y1 = max(...list.map((q) => q[1]));
      const g = Array.from({ length: y1 - y0 + 1 }, () => Array(x1 - x0 + 1).fill("."));
      for (const [x, y, c] of list) g[y - y0][x - x0] = c;
      const rows = g.map((r) => r.join("")), id = `${x0},${y0}\n${rows.join("\n")}`;
      if (same.has(id)) same.get(id).slices.push(z); else same.set(id, { slices: [z], x: x0, y: y0, rows });
    }
    if (same.size) out.push({ tool: "draw_slices", args: { ...on, layer: p.name, legend, drawings: [...same.values()] } });
    if (p.o.hidden) out.push({ tool: "set_layer_properties", args: { ...on, layer: p.name, visible: false } });
    if (p.o.opacity !== undefined) out.push({ tool: "set_layer_properties", args: { ...on, layer: p.name, opacity: p.o.opacity } });
  }
  const mats = new Map();
  for (const p of model.parts) { const id = p.o.glow ? `Glow ${p.o.glow}` : p.o.metal ? "Metal" : "Body"; if (!mats.has(id)) mats.set(id, []); mats.get(id).push(p); }
  for (const [id, list] of mats) out.push({ tool: "set_material_properties", args: { ...on, material: id, emissive: list[0].o.glow || 0, roughness: list[0].o.metal ? 0.6 : 0.85, metallic: list[0].o.metal ? 0.12 : 0, rounding: 0.25, layers: list.map((p) => p.name) } });
  const a = model.anchor || [model.w / 2, model.d / 2];
  out.push({ tool: "set_model_pivot", args: { ...on, what: "anchor", x: a[0], y: a[1], z: 0 } });
  for (const [name, an] of Object.entries(model.anims || {})) {
    out.push({ tool: "create_animation", args: { ...on, name: `${model.name}_${name}`, frames: an.n, fps: an.fps, loop: an.loop ? "loop" : "once" } });
    const poses = Array.from({ length: an.n }, (_, i) => an.pose(i, i / an.n)), keys = [];
    for (const p of model.parts) {
      const id = p.o.on || p.name, props = new Set(poses.flatMap((q) => [...Object.keys(q[p.name] || {}), ...Object.keys(q[id] || {})]));
      for (const prop of props) {
        let last = null;
        poses.forEach((q, i) => {
          const rest = /^s[xyz]$|opacity|visible/.test(prop) ? 1 : 0, own = q[p.name]?.[prop], from = p.o.on ? q[id]?.[prop] : undefined;
          const value = +(from !== undefined && own !== undefined ? (rest ? from * own : from + own) : own ?? from ?? rest).toFixed(3);
          if (value !== last) keys.push({ name: p.name, property: prop, frame: i + 1, value, ease: "hold" });
          last = value;
        });
      }
    }
    if (keys.length) for (let k = 0; k < keys.length; k += 2000) out.push({ tool: "create_keyframe", args: { animation: `${model.name}_${name}`, keys: keys.slice(k, k + 2000) } });
  }
  return out;
}
export const LIGHT = [
  { tool: "set_lighting_preset", args: { preset: "none", follow: "camera" } },
  { tool: "set_light_intensity", args: { light: "ambient", intensity: 0.62 } },
  { tool: "create_light", args: { type: "directional", name: "Sun", color: "#fff4e2", intensity: 0.85, yaw: -38, elevation: 58, cast_shadow: true } },
  { tool: "create_light", args: { type: "directional", name: "Sky", color: "#8fb4ff", intensity: 0.28, yaw: 120, elevation: 30, cast_shadow: false } },
  { tool: "set_shadow_settings", args: { on: true, intensity: 0.35, softness: 0.2, ground: false, contact: false, ao: true, ao_intensity: 0.45, ao_radius: 3 } },
  { tool: "set_render_settings", args: { outline: "none", background: "transparent", antialias: 1, projection: "orthographic", elevation: 30, yaw: 45 } },
];
