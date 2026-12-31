// The level's walkable space: ground height, path corridors, arenas, static colliders and arena locks.
// Gameplay never raycasts against meshes for movement; it uses these simple shapes instead.
import { segDist2, smoothstep, lerp, clamp } from './utils.js';

const tmp = { t: 0, x: 0, z: 0 };

export class World {
  constructor() {
    this.segments = []; // {ax,az,ay,bx,bz,by,hw,blend,surface}
    this.areas = []; // {x,z,r,y,blend,surface}
    this.pads = []; // level ground under buildings, see addPad()
    this.terrain = () => 0;
    this.cell = 6;
    this.grid = new Map();
    this.colliders = [];
    this.locks = [];
    this.camBlockers = [];
    this.surfaceDefault = 'dirt';
    this.surfaceZones = []; // {x,z,r,surface}
    this.killY = -30;
  }

  // points: [[x, z, y], ...]; width is the full corridor width.
  addPath(points, width = 6, opts = {}) {
    const hw = width / 2;
    for (let i = 0; i < points.length - 1; i++) {
      const a = points[i], b = points[i + 1];
      const wa = a[3] != null ? a[3] / 2 : hw, wb = b[3] != null ? b[3] / 2 : hw;
      this.segments.push({
        ax: a[0], az: a[1], ay: a[2] ?? 0, bx: b[0], bz: b[1], by: b[2] ?? 0,
        wa, wb, blend: opts.blend ?? 7, surface: opts.surface || null, walk: opts.walk !== false,
      });
    }
  }

  addArea(x, z, r, y = 0, opts = {}) {
    const area = { x, z, r, y, blend: opts.blend ?? 8, surface: opts.surface || null, walk: opts.walk !== false };
    this.areas.push(area);
    return area;
  }

  // Nearest walkable feature, as an "edge distance" (negative inside) plus its floor height.
  feature(x, z, out = { e: 0, y: 0, blend: 7, surface: null, nx: 0, nz: 0 }) {
    let best = Infinity;
    for (const s of this.segments) {
      const d = segDist2(x, z, s.ax, s.az, s.bx, s.bz, tmp);
      const hw = lerp(s.wa, s.wb, tmp.t);
      const e = d - hw;
      if (e < best) {
        best = e;
        out.e = e; out.y = lerp(s.ay, s.by, tmp.t); out.blend = s.blend; out.surface = s.surface;
        out.nx = tmp.x; out.nz = tmp.z; out.hw = hw; out.d = d; out.walk = s.walk;
      }
    }
    for (const a of this.areas) {
      const dx = x - a.x, dz = z - a.z;
      const d = Math.sqrt(dx * dx + dz * dz);
      const e = d - a.r;
      if (e < best) {
        best = e;
        out.e = e; out.y = a.y; out.blend = a.blend; out.surface = a.surface;
        out.nx = a.x; out.nz = a.z; out.hw = a.r; out.d = d; out.walk = a.walk;
      }
    }
    if (best === Infinity) { out.e = 1e6; out.y = 0; }
    return out;
  }

  height(x, z) {
    const f = this.feature(x, z, this._f || (this._f = {}));
    const t = smoothstep(0, f.blend, f.e);
    if (t <= 0) return f.y;
    const h = lerp(f.y, this.terrain(x, z), t);
    return this.pads.length ? this._levelled(x, z, h, f.e) : h;
  }

  // Level ground for a building: flat inside the turned box, then back to the hillside over
  // `blend` metres. Walkable paths and arenas always keep their own height.
  addPad(x, z, hw, hd, rot, y, blend = 4.5) {
    this.pads.push({ x, z, hw, hd, y, blend, c: Math.cos(rot), s: -Math.sin(rot), r: Math.hypot(hw, hd) + blend });
  }

  // Where pads overlap, the nearest one counts most, so neighbours meet without a step.
  _levelled(x, z, h, edge) {
    let sum = 0, ys = 0, most = 0;
    for (const p of this.pads) {
      const rx = x - p.x, rz = z - p.z;
      if (rx * rx + rz * rz > p.r * p.r) continue;
      const dx = Math.max(0, Math.abs(rx * p.c + rz * p.s) - p.hw), dz = Math.max(0, Math.abs(-rx * p.s + rz * p.c) - p.hd);
      const w = 1 - smoothstep(0, p.blend, Math.sqrt(dx * dx + dz * dz));
      if (w <= 0) continue;
      const k = w / (1.0001 - w);
      sum += k; ys += k * p.y; most = Math.max(most, w);
    }
    return sum ? lerp(h, ys / sum, most * smoothstep(0, 1.5, edge)) : h;
  }

  // Lowest and highest ground under a turned box.
  groundRange(x, z, hw, hd, rot = 0) {
    const c = Math.cos(rot), s = -Math.sin(rot);
    let min = Infinity, max = -Infinity;
    for (let i = -4; i <= 4; i++) for (const j of [-1, 0, 1]) {
      const lx = (i / 4) * hw, lz = j * hd, h = this.height(x + lx * c - lz * s, z + lx * s + lz * c);
      if (h < min) min = h;
      if (h > max) max = h;
    }
    return { min, max };
  }

  surfaceAt(x, z) {
    for (const zn of this.surfaceZones) {
      const dx = x - zn.x, dz = z - zn.z;
      if (dx * dx + dz * dz < zn.r * zn.r) return zn.surface;
    }
    const f = this.feature(x, z, this._f2 || (this._f2 = {}));
    return (f.e < 0.5 && f.surface) || this.surfaceDefault;
  }

  // ---------- static colliders ----------
  _cells(minX, minZ, maxX, maxZ, fn) {
    const c = this.cell;
    for (let ix = Math.floor(minX / c); ix <= Math.floor(maxX / c); ix++) {
      for (let iz = Math.floor(minZ / c); iz <= Math.floor(maxZ / c); iz++) fn(`${ix},${iz}`);
    }
  }
  _insert(col, minX, minZ, maxX, maxZ) {
    this._cells(minX, minZ, maxX, maxZ, (k) => {
      let list = this.grid.get(k);
      if (!list) this.grid.set(k, (list = []));
      list.push(col);
    });
    this.colliders.push(col);
    return col;
  }
  addCircle(x, z, r, tag = 'static', h = 3) {
    return this._insert({ type: 'c', x, z, r, tag, active: true, h }, x - r, z - r, x + r, z + r);
  }
  // Oriented box: centre, half width (x), half depth (z), rotation about Y.
  // rot follows Three.js: local X = (cos rot, -sin rot), local Z = (sin rot, cos rot).
  addBox(x, z, hw, hd, rot = 0, tag = 'static', h = 4) {
    const c = Math.cos(rot), s = -Math.sin(rot);
    const ex = Math.abs(c * hw) + Math.abs(s * hd), ez = Math.abs(s * hw) + Math.abs(c * hd);
    return this._insert({ type: 'b', x, z, hw, hd, c, s, tag, active: true, h }, x - ex, z - ez, x + ex, z + ez);
  }

  query(x, z, r, out = []) {
    out.length = 0;
    const seen = this._seen || (this._seen = new Set());
    seen.clear();
    this._cells(x - r, z - r, x + r, z + r, (k) => {
      const list = this.grid.get(k);
      if (!list) return;
      for (const col of list) {
        if (!col.active || seen.has(col)) continue;
        seen.add(col);
        out.push(col);
      }
    });
    return out;
  }

  // Pushes a circle (pos.x, pos.z, radius) out of colliders and back inside the walkable space.
  // y lets characters jump over low colliders.
  resolve(pos, radius, y = null, opts = {}) {
    const list = this.query(pos.x, pos.z, radius + 1, this._q || (this._q = []));
    for (const col of list) {
      if (y != null && col.h < 1.2 && y - this.height(pos.x, pos.z) > col.h) continue;
      if (col.type === 'c') {
        const dx = pos.x - col.x, dz = pos.z - col.z;
        const min = col.r + radius;
        const d2 = dx * dx + dz * dz;
        if (d2 < min * min) {
          const d = Math.sqrt(d2) || 0.0001;
          const push = min - d;
          pos.x += (dx / d) * push;
          pos.z += (dz / d) * push;
        }
      } else {
        // Into box space.
        const rx = pos.x - col.x, rz = pos.z - col.z;
        const lx = rx * col.c + rz * col.s;
        const lz = -rx * col.s + rz * col.c;
        const cx = clamp(lx, -col.hw, col.hw), cz = clamp(lz, -col.hd, col.hd);
        let dx = lx - cx, dz = lz - cz;
        let d2 = dx * dx + dz * dz;
        if (d2 < radius * radius) {
          let nlx, nlz;
          if (d2 < 1e-8) {
            // Centre inside the box: push out along the shallowest axis.
            const px = col.hw - Math.abs(lx), pz = col.hd - Math.abs(lz);
            if (px < pz) { nlx = Math.sign(lx || 1) * (col.hw + radius); nlz = lz; }
            else { nlx = lx; nlz = Math.sign(lz || 1) * (col.hd + radius); }
          } else {
            const d = Math.sqrt(d2);
            nlx = cx + (dx / d) * radius;
            nlz = cz + (dz / d) * radius;
          }
          pos.x = col.x + nlx * col.c - nlz * col.s;
          pos.z = col.z + nlx * col.s + nlz * col.c;
        }
      }
    }
    if (!opts.free) this.constrain(pos, radius);
    return pos;
  }

  constrain(pos, radius) {
    const f = this.feature(pos.x, pos.z, this._f3 || (this._f3 = {}));
    const limit = -radius * 0.5;
    if (f.e > limit) {
      // Pull back toward the nearest feature centre-line point.
      const dx = pos.x - f.nx, dz = pos.z - f.nz;
      const d = Math.sqrt(dx * dx + dz * dz) || 1;
      const target = f.hw + limit;
      pos.x = f.nx + (dx / d) * target;
      pos.z = f.nz + (dz / d) * target;
    }
    for (const lock of this.locks) {
      if (!lock.active) continue;
      const dx = pos.x - lock.x, dz = pos.z - lock.z;
      const d = Math.sqrt(dx * dx + dz * dz);
      const max = lock.r - radius;
      // A lock keeps fighters in; anyone well outside (reinforcements running in) is left alone.
      if (d > lock.r + 2.5) continue;
      if (d > max && d > 0) {
        pos.x = lock.x + (dx / d) * max;
        pos.z = lock.z + (dz / d) * max;
      }
    }
  }

  isWalkable(x, z, margin = 0) {
    return this.feature(x, z, this._f4 || (this._f4 = {})).e < -margin;
  }

  addLock(x, z, r) {
    const lock = { x, z, r, active: false };
    this.locks.push(lock);
    return lock;
  }

  clear() {
    this.segments.length = 0;
    this.pads.length = 0;
    this.areas.length = 0;
    this.grid.clear();
    this.colliders.length = 0;
    this.locks.length = 0;
    this.camBlockers.length = 0;
    this.surfaceZones.length = 0;
    this.terrain = () => 0;
  }
}
