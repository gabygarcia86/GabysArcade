/*
 * The solid world: a grid of cells with half-cell layers, plus boxes that may move. No drawing and no
 * browser features in here, so the level checker in tools/ runs exactly the same physics.
 */
export const STEP = 0.52; // how high a character walks up without jumping
const EPS = 0.001;
export class World {
  constructor(lv) {
    Object.assign(this, { W: lv.w, D: lv.d, H: lv.h, mat: lv.mat, shape: lv.shape });
    this.static = new Map(); this.movers = [];
    for (const b of lv.boxes) this.addBox(b);
  }
  addBox(b) { for (let x = Math.floor(b.x0); x < b.x1; x++) for (let y = Math.floor(b.y0); y < b.y1; y++) { const k = x + y * this.W; if (!this.static.has(k)) this.static.set(k, []); this.static.get(k).push(b); } }
  removeBox(b) { for (const [k, l] of this.static) { const i = l.indexOf(b); if (i >= 0) { l.splice(i, 1); if (!l.length) this.static.delete(k); } } }
  at(x, y, k) { return x < 0 || y < 0 || x >= this.W || y >= this.D || k < 0 || k >= this.H ? 0 : this.mat[x + this.W * (y + this.D * k)]; }
  // Height of the surface of layer k in this cell (ramps depend on the place inside the cell)
  surface(x, y, k, fx, fy) { const s = this.shape[x + this.W * (y + this.D * k)]; if (!s) return (k + 1) / 2; const t = s === 1 ? fx - x : s === 2 ? 1 - (fx - x) : s === 3 ? fy - y : 1 - (fy - y); return k / 2 + Math.max(0, Math.min(1, t)) * 0.5; }
  // The highest floor at or below zMax under a square of half size r. -Infinity over a pit
  floor(x, y, zMax, r, out) {
    let best = -Infinity, on = null; const a0 = Math.floor(x - r + EPS), a1 = Math.floor(x + r - EPS), b0 = Math.floor(y - r + EPS), b1 = Math.floor(y + r - EPS);
    for (let a = a0; a <= a1; a++) for (let b = b0; b <= b1; b++) {
      if (a >= 0 && b >= 0 && a < this.W && b < this.D) for (let k = Math.min(this.H - 1, Math.ceil(zMax * 2 + EPS)); k >= 0; k--) { if (!this.at(a, b, k)) continue; const s = this.surface(a, b, k, Math.max(a, Math.min(a + 1, x)), Math.max(b, Math.min(b + 1, y))); if (s <= zMax + EPS) { if (s > best) { best = s; on = null; } break; } }
      const l = this.static.get(a + b * this.W); if (l) for (const q of l) if (q.z1 <= zMax + EPS && q.z1 > best && x + r > q.x0 && x - r < q.x1 && y + r > q.y0 && y - r < q.y1) { best = q.z1; on = q; }
    }
    for (const q of this.movers) if (!q.off && q.z1 <= zMax + EPS && q.z1 > best && x + r > q.x0 && x - r < q.x1 && y + r > q.y0 && y - r < q.y1) { best = q.z1; on = q; }
    if (out) out.on = on;
    return best;
  }
  // Is anything solid between z0 and z1 for this square?
  hits(x, y, z0, z1, r) {
    const a0 = Math.floor(x - r + EPS), a1 = Math.floor(x + r - EPS), b0 = Math.floor(y - r + EPS), b1 = Math.floor(y + r - EPS), k0 = Math.floor(z0 * 2 + EPS), k1 = Math.floor(z1 * 2 - EPS);
    for (let a = a0; a <= a1; a++) for (let b = b0; b <= b1; b++) {
      for (let k = Math.max(0, k0); k <= k1; k++) if (this.at(a, b, k) && !this.shape[a + this.W * (b + this.D * k)]) return true;
      const l = this.static.get(a + b * this.W); if (l) for (const q of l) if (z1 > q.z0 + EPS && z0 < q.z1 - EPS && x + r > q.x0 && x - r < q.x1 && y + r > q.y0 && y - r < q.y1) return true;
    }
    for (const q of this.movers) if (!q.off && !q.thru && z1 > q.z0 + EPS && z0 < q.z1 - EPS && x + r > q.x0 && x - r < q.x1 && y + r > q.y0 && y - r < q.y1) return true;
    return false;
  }
  solid(x, y, z) { return this.hits(x, y, z, z + 0.01, 0.01); }
  // Nothing solid on the straight line between two points
  clear(x, y, z, X, Y, Z) { const n = Math.ceil(Math.hypot(X - x, Y - y, Z - z) * 3) || 1; for (let i = 1; i < n; i++) { const t = i / n; if (this.solid(x + (X - x) * t, y + (Y - y) * t, z + (Z - z) * t)) return false; } return true; }
  /*
   * Moves a body { x, y, z, vx, vy, vz, r, h, ground, on } by its speed for dt seconds.
   * Walks up half steps, follows stairs down, rides on boxes. Returns what it bumped into.
   */
  move(e, dt) {
    const hit = { wall: false, head: false, land: 0 };
    if (e.ground && e.on && e.on.dx !== undefined) { // carried along
      const q = e.on, nx = e.x + q.dx, ny = e.y + q.dy; if (!this.hits(nx, e.y, e.z + STEP, e.z + e.h, e.r)) e.x = nx; if (!this.hits(e.x, ny, e.z + STEP, e.z + e.h, e.r)) e.y = ny; if (!q.off) e.z = q.z1;
    }
    const dist = Math.max(Math.abs(e.vx), Math.abs(e.vy)) * dt, n = Math.max(1, Math.ceil(dist / 0.2)), t = dt / n, step = e.ground ? STEP : 0.3;
    for (let i = 0; i < n; i++) {
      for (const ax of ["x", "y"]) {
        const v = ax === "x" ? e.vx : e.vy; if (!v) continue;
        const X = ax === "x" ? e.x + v * t : e.x, Y = ax === "y" ? e.y + v * t : e.y;
        if (this.hits(X, Y, e.z + step, e.z + e.h, e.r)) { hit.wall = true; if (ax === "x") e.vx = 0; else e.vy = 0; continue; }
        const f = this.floor(X, Y, e.z + step, e.r);
        if (f > e.z + EPS) { if (this.hits(X, Y, f + 0.02, f + e.h, e.r) || (!e.ground && e.vz > 2)) { hit.wall = true; if (ax === "x") e.vx = 0; else e.vy = 0; continue; } e.z = f; if (!e.ground && e.vz <= 0) { hit.land = -e.vz; e.vz = 0; e.ground = true; } }
        e.x = X; e.y = Y;
      }
    }
    if (e.fly) { const Z = e.z + e.vz * dt; if (!this.hits(e.x, e.y, Z, Z + e.h, e.r)) e.z = Z; else e.vz = 0; return hit; }
    const out = {}, was = e.z, up = e.vz > 0;
    e.z += e.vz * dt;
    if (up) {
      if (this.hits(e.x, e.y, e.z + e.h * 0.6, e.z + e.h, e.r)) { e.z = was; e.vz = 0; hit.head = true; }
      e.ground = false; e.on = null; e.floorZ = this.floor(e.x, e.y, e.z + 0.02, e.r, out); return hit;
    }
    const f = this.floor(e.x, e.y, was + (e.ground ? STEP * 0.2 : 0.06), e.r, out); e.floorZ = f;
    if (e.z <= f + EPS || (e.ground && was - f <= STEP && f > -1)) { if (!e.ground) hit.land = -e.vz; e.z = f; e.vz = 0; e.ground = true; e.on = out.on; } else { e.ground = false; e.on = null; }
    return hit;
  }
}

// ---------------------------------------------------------------- Turning the grid into triangles
const AO = [0.42, 0.62, 0.8, 1];
// Soft patches of brightness and color over many cells, so that repeated tiles don't look repeated
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
const soft = (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v; };
const toneAt = (x, y) => { const a = soft(x / 5.3, y / 5.3), b = soft(x / 2.1 + 9, y / 2.1 + 4), c = soft(x / 9 + 31, y / 9 + 17), v = 0.72 + a * 0.34 + b * 0.16; return [v * (0.9 + c * 0.2), v, v * (1.1 - c * 0.2)]; };
export const CHUNK = 14;
// Light materials are toned down a little, so that characters stand out on them
const SHADE = { gpu_core: 0.74, ram_module: 0.9, ram_cache: 0.7, ram_leak: 0.8, hd_platter: 0.85, mb_cap: 0.9 };
export function meshChunk(lv, cx, cy) {
  const { w, d, h, mat, shape } = lv, oz = lv.oz || 0, out = [], at = (x, y, k) => (x < 0 || y < 0 || x >= w || y >= d || k < 0 || k >= h ? 0 : mat[x + w * (y + d * k)]), full = (x, y, k) => (at(x, y, k) && !shape[x + w * (y + d * k)] ? 1 : 0);
  let bx0 = Infinity, by0 = Infinity, bx1 = -Infinity, by1 = -Infinity;
  const put = (p, uv, layer, face, ao, t) => { const flip = ao[0] + ao[3] < ao[1] + ao[2]; for (const i of flip ? [1, 3, 0, 0, 3, 2] : [0, 1, 2, 2, 1, 3]) { const q = p[i]; const c = face ? [t, t, t] : toneAt(q[0], q[1]); out.push(q[0], q[1], q[2], uv[i][0], uv[i][1], layer, face, ao[i], c[0] * t, c[1] * t, c[2] * t, 1); const sx = (q[0] - q[1]) * 32, sy = (q[0] + q[1]) * 16 - q[2] * 40; if (sx < bx0) bx0 = sx; if (sx > bx1) bx1 = sx; if (sy < by0) by0 = sy; if (sy > by1) by1 = sy; } };
  const corner = (a, b, c) => AO[a && b ? 0 : 3 - a - b - c];
  for (let y = cy * CHUNK; y < Math.min(d, (cy + 1) * CHUNK); y++) for (let x = cx * CHUNK; x < Math.min(w, (cx + 1) * CHUNK); x++) {
    let from = 0; // halves below the top of this stack of solid layers
    for (let k = h - 1; k >= 0; k--) {
      const m = at(x, y, k); if (!m) { from = 0; continue; }
      const L = (m - 1) * 8, dim = SHADE[lv.palette[m - 1]] || 1, z0 = k / 2 + oz, z1 = z0 + 0.5, s = shape[x + w * (y + d * k)], tint = (0.94 + hash(x, y + k) * 0.1) * dim;
      const above = full(x, y, k + 1);
      if (!above) {
        const q = k + 1, n = full(x, y - 1, q), S = full(x, y + 1, q), W = full(x - 1, y, q), E = full(x + 1, y, q), nw = full(x - 1, y - 1, q), ne = full(x + 1, y - 1, q), sw = full(x - 1, y + 1, q), se = full(x + 1, y + 1, q);
        const ao = [corner(n, W, nw), corner(n, E, ne), corner(S, W, sw), corner(S, E, se)], zz = s === 1 ? [z0, z1, z0, z1] : s === 2 ? [z1, z0, z1, z0] : s === 3 ? [z0, z0, z1, z1] : s === 4 ? [z1, z1, z0, z0] : [z1, z1, z1, z1];
        put([[x, y, zz[0]], [x + 1, y, zz[1]], [x, y + 1, zz[2]], [x + 1, y + 1, zz[3]]], [[0, 0], [1, 0], [0, 1], [1, 1]], L + (x & 1) + (y & 1) * 2, 0, s ? ao.map((v) => Math.min(1, v + 0.1)) : ao, tint * (s === 2 || s === 4 ? 0.9 : 1));
      }
      const cap = from < 2, layer = L + (cap ? 6 : 4), v = (from & 1) * 0.5, deep = 1 - Math.min(0.3, from * 0.025);
      if (!full(x, y + 1, k)) { // left wall
        const g = full(x, y + 1, k - 1), a = s === 1 ? [z0, z1] : s === 2 ? [z1, z0] : s === 4 ? null : [z1, z1], l = full(x - 1, y + 1, k), r = full(x + 1, y + 1, k);
        if (a) put([[x, y + 1, a[0]], [x + 1, y + 1, a[1]], [x, y + 1, z0], [x + 1, y + 1, z0]], [[0, v], [1, v], [0, v + 0.5], [1, v + 0.5]], layer + (x & 1), 1, [AO[l ? 1 : 3] * deep, AO[r ? 1 : 3] * deep, AO[g ? (l ? 0 : 1) : l ? 1 : 3] * deep, AO[g ? (r ? 0 : 1) : r ? 1 : 3] * deep], 1);
      }
      if (!full(x + 1, y, k)) { // right wall
        const g = full(x + 1, y, k - 1), a = s === 4 ? [z0, z1] : s === 3 ? [z1, z0] : s === 2 ? null : [z1, z1], l = full(x + 1, y + 1, k), r = full(x + 1, y - 1, k);
        if (a) put([[x + 1, y + 1, a[0]], [x + 1, y, a[1]], [x + 1, y + 1, z0], [x + 1, y, z0]], [[0, v], [1, v], [0, v + 0.5], [1, v + 0.5]], layer + (y & 1), 2, [AO[l ? 1 : 3] * deep, AO[r ? 1 : 3] * deep, AO[g ? (l ? 0 : 1) : l ? 1 : 3] * deep, AO[g ? (r ? 0 : 1) : r ? 1 : 3] * deep], 1);
      }
      from = s ? 0 : from + 1;
    }
  }
  return { data: new Float32Array(out), box: [bx0, by0, bx1, by1], id: cx + cy * 100 + (oz ? 10000 : 0) };
}
export function meshAll(lv) { const l = lv.deep ? meshAll(lv.deep) : []; for (let y = 0; y * CHUNK < lv.d; y++) for (let x = 0; x * CHUNK < lv.w; x++) l.push(meshChunk(lv, x, y)); return l; }
export function occupancy(lv) { const o = new Uint8Array(lv.w * lv.d * lv.h); for (let i = 0; i < o.length; i++) o[i] = lv.mat[i] ? (lv.shape[i] ? 70 : 255) : 0; for (const b of lv.boxes) if (!b.thin) for (let z = Math.round(b.z0 * 2); z < Math.round(b.z1 * 2) && z < lv.h; z++) for (let y = Math.round(b.y0); y < Math.round(b.y1); y++) for (let x = Math.round(b.x0); x < Math.round(b.x1); x++) if (x >= 0 && y >= 0 && x < lv.w && y < lv.d && z >= 0) o[x + lv.w * (y + lv.d * z)] = 255; return o; }
