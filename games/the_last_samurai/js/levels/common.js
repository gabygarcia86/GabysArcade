// Helpers shared by the level layouts: valley terrain, ground palettes, placement along paths
// and quick enemy spawn lists.
import * as THREE from 'three';
import { fbm2, smoothstep, lerp, clamp } from '../utils.js';

// Terrain that follows the nearest path height and rises into hills or cliffs away from it.
export function valley(world, o = {}) {
  const tmp = {};
  const rise = o.rise ?? 8, start = o.start ?? 3, width = o.width ?? 26, noise = o.noise ?? 2.5, freq = o.freq ?? 0.035;
  return (x, z) => {
    const f = world.feature(x, z, tmp);
    const e = Math.max(0, f.e);
    let h = f.y + smoothstep(start, start + width, e) * rise + fbm2(x * freq, z * freq, 3) * noise * smoothstep(0, 8, e);
    if (o.cliff) h += smoothstep(o.cliff[0], o.cliff[1], e) * o.cliff[2];
    if (o.carve) for (const c of o.carve) h = c(x, z, h, e);
    return h;
  };
}

// A carved channel (stream or chasm) along a line; returns a carve function for valley().
export function channel(ax, az, bx, bz, halfWidth, depth) {
  return (x, z, h) => {
    const dx = bx - ax, dz = bz - az;
    const len2 = dx * dx + dz * dz;
    let t = ((x - ax) * dx + (z - az) * dz) / len2;
    t = clamp(t, 0, 1);
    const d = Math.hypot(x - (ax + dx * t), z - (az + dz * t));
    return h - smoothstep(halfWidth + 3, halfWidth * 0.5, d) * depth;
  };
}

// Ground colours: path, edge, far, with optional high-altitude cap colour.
export function palette(c) {
  const P = new THREE.Color(c.path), P2 = new THREE.Color(c.path2 || c.path);
  const E = new THREE.Color(c.edge), F = new THREE.Color(c.far);
  const H = c.high ? new THREE.Color(c.high) : null;
  const out = new THREE.Color();
  return (x, z, y, f) => {
    const n = fbm2(x * 0.13, z * 0.13, 2);
    if (f.e < -0.6 + n * 0.8) {
      out.copy(P).lerp(P2, clamp(n * 0.8 + 0.5, 0, 1));
      if (c.tiles && (Math.floor(x * 0.9) + Math.floor(z * 0.9)) % 2 === 0) out.multiplyScalar(0.92);
      return out;
    }
    out.copy(E).lerp(F, smoothstep(0, c.spread || 12, f.e + n * 4));
    if (H && c.highAt != null) out.lerp(H, smoothstep(c.highAt, c.highAt + (c.highBlend || 4), y - f.y));
    return out;
  };
}

// Walk a polyline by distance: at(s, offset) gives a point beside the path plus facing angles.
export function polyline(points) {
  const segs = [];
  let total = 0;
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i], b = points[i + 1];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    segs.push({ a, b, len, start: total });
    total += len;
  }
  return {
    length: total,
    at(s, off = 0) {
      s = clamp(s, 0, total);
      const seg = segs.find((g) => s <= g.start + g.len) || segs[segs.length - 1];
      const t = (s - seg.start) / seg.len;
      const dx = (seg.b[0] - seg.a[0]) / seg.len, dz = (seg.b[1] - seg.a[1]) / seg.len;
      const nx = -dz, nz = dx;
      const x = seg.a[0] + (seg.b[0] - seg.a[0]) * t + nx * off;
      const z = seg.a[1] + (seg.b[1] - seg.a[1]) * t + nz * off;
      const sgn = off >= 0 ? 1 : -1;
      return { x, z, yaw: Math.atan2(dx, dz), face: Math.atan2(-nx * sgn, -nz * sgn) };
    },
  };
}

// Enemy spawn entry helpers.
export const S = (type, x, z, o = {}) => ({ type, x, z, ...o });
export const around = (type, cx, cz, r, n, o = {}) => Array.from({ length: n }, (_, i) => {
  const a = (i / n) * Math.PI * 2 + (o.phase || 0);
  return { type: Array.isArray(type) ? type[i % type.length] : type, x: cx + Math.cos(a) * r, z: cz + Math.sin(a) * r, ...o };
});
export const patrol = (type, pts, o = {}) => ({ type, x: pts[0][0], z: pts[0][1], patrol: pts, ...o });
