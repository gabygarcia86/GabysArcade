// Plants grown in code: bare trees whose branches split into smaller and smaller branches, bushes with
// berries, and dry grass that pokes through the snow. A handful of each is grown once from fixed seeds, so
// they look the same on every visit and add nothing to the download. scatter.js then places them.
import * as THREE from 'three';
import { rng, lerp, TAU } from '../core/utils.js';

const _d = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0);

const _ico = new THREE.IcosahedronGeometry(1, 0), BALL = [], BALL_I = []; // twelve corners, twenty faces
for (let i = 0; i < 60; i++) { const v = [0, 1, 2].map((k) => _ico.attributes.position.array[i * 3 + k]), at = BALL.findIndex((b) => Math.hypot(b[0] - v[0], b[1] - v[1], b[2] - v[2]) < 0.01); BALL_I.push(at < 0 ? BALL.push(v) - 1 : at); }

class Mesh {
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; this.i = []; }
  // A bent, tapering tube through the points. pts: [Vector3, radius]
  tube(pts, sides, color, v0 = 0) {
    const base = this.p.length / 3; let v = v0; _a.set(1, 0, 0.3);
    pts.forEach(([p, r], k) => {
      const q = pts[Math.min(k + 1, pts.length - 1)][0], o = pts[Math.max(k - 1, 0)][0]; _d.copy(q).sub(o).normalize(); _a.addScaledVector(_d, -_a.dot(_d)).normalize(); if (_a.lengthSq() < 0.5) _a.set(0, 0, 1); _b.crossVectors(_d, _a); if (k) v += p.distanceTo(pts[k - 1][0]) * 0.5;
      for (let s = 0; s <= sides; s++) { const t = s / sides * TAU, x = Math.cos(t), y = Math.sin(t); this.p.push(p.x + (_a.x * x + _b.x * y) * r, p.y + (_a.y * x + _b.y * y) * r, p.z + (_a.z * x + _b.z * y) * r); this.n.push(_a.x * x + _b.x * y, _a.y * x + _b.y * y, _a.z * x + _b.z * y); this.u.push(s / sides, v); this.c.push(...color); }
    });
    for (let k = 0; k < pts.length - 1; k++) for (let s = 0; s < sides; s++) { const a = base + k * (sides + 1) + s, b = a + sides + 1; this.i.push(a, a + 1, b, b, a + 1, b + 1); }
    return v;
  }
  ball(p, r, color) { const base = this.p.length / 3; for (const [x, y, z] of BALL) { this.p.push(p.x + x * r, p.y + y * r, p.z + z * r); this.n.push(x, y, z); this.u.push(0, 0); this.c.push(...color); } this.i.push(...BALL_I.map((k) => base + k)); }
  blade(p, dir, bend, h, w, lo, hi) { // one leaf of grass
    const base = this.p.length / 3, side = _a.set(-dir.z, 0, dir.x).normalize(); for (let k = 0; k <= 2; k++) { const t = k / 2, y = h * t * (1 - bend * t * 0.35), o = h * bend * t * t, c = lo.map((v, j) => lerp(v, hi[j], t)); for (const s of k < 2 ? [-1, 1] : [0]) { this.p.push(p.x + dir.x * o + side.x * w * s * (1 - t * 0.5), p.y + y, p.z + dir.z * o + side.z * w * s * (1 - t * 0.5)); this.n.push(dir.x * 0.3, 0.9, dir.z * 0.3); this.u.push(0, 0); this.c.push(...c); } } this.i.push(base, base + 1, base + 2, base + 1, base + 3, base + 2, base + 2, base + 3, base + 4);
  }
  done() { const g = new THREE.BufferGeometry(); for (const [k, v, n] of [['position', this.p, 3], ['normal', this.n, 3], ['uv', this.u, 2], ['color', this.c, 3]]) g.setAttribute(k, new THREE.Float32BufferAttribute(v, n)); g.setIndex(this.i); return g; }
}

// One branch and everything that grows out of it. The random numbers of a branch don't depend on how many
// levels are drawn, so the simple versions of a tree keep the same big branches as the detailed one.
function grow(m, seed, from, dir, len, rad, level, o, v = 0) {
  if (level > o.levels || rad < o.thin) return; const r = rng(seed, level + 1), parts = level === 0 ? 5 : level < 3 ? 3 : 2, pts = [[from.clone(), rad]], p = from.clone(), d = dir.clone(), kink = o.kink * (0.6 + level * 0.22), end = rad * (level === 0 ? 0.42 : 0.5), stops = [];
  for (let k = 1; k <= parts; k++) { d.x += r.range(-kink, kink); d.z += r.range(-kink, kink); d.y += o.rise * (level ? 0.10 : 0.16); d.normalize(); p.addScaledVector(d, len / parts); pts.push([p.clone(), lerp(rad, end, k / parts)]); stops.push([p.clone(), d.clone(), k / parts]); }
  const fine = Math.max(3, (o.sides || 7) - level * 2), shade = 1 - level * 0.06; v = m.tube(pts, fine, o.color.map((c) => c * shade), v);
  const kids = level === 0 ? o.kids : level === 1 ? 4 : 3;
  for (let k = 0; k < kids; k++) {
    const last = k === 0, t = last ? 1 : lerp(level === 0 ? o.from : 0.25, 0.96, (k - 0.4 + r() * 0.6) / Math.max(1, kids - 1)), i = Math.min(parts - 1, Math.floor(t * parts - 1e-6)), [a, ad] = i ? stops[i - 1] : [from, dir], [b] = stops[i], f = t * parts - i;
    const at = _b.clone().lerpVectors(a, b, f), turn = (k * 2.4 + r() * 1.2) + level, tilt = last ? r.range(0.1, 0.35) : r.range(o.open[0], o.open[1]); const side = new THREE.Vector3(Math.cos(turn), 0, Math.sin(turn)), nd = ad.clone(); side.addScaledVector(nd, -side.dot(nd)).normalize(); nd.multiplyScalar(Math.cos(tilt)).addScaledVector(side, Math.sin(tilt)).normalize();
    const size = last ? 0.72 : lerp(0.78, 0.46, t) * r.range(0.8, 1.15); grow(m, (seed * 7 + k * 131 + level * 17) >>> 0, at, nd, len * size * (level === 0 && !last ? 0.72 : 0.86), lerp(rad, end, t) * (last ? 0.95 : 0.62), level + 1, o, v);
  }
  if (o.berries && level === o.levels && r() < o.berries) m.ball(p, r.range(0.018, 0.028), r() < 0.8 ? [0.62, 0.03, 0.03] : [0.75, 0.16, 0.03]);
}

const TREE = { kids: 7, from: 0.34, open: [0.65, 1.15], kink: 0.10, rise: 0.5, color: [0.62, 0.60, 0.60], sides: 8 };
const SHAPES = {
  tree_dead: { ...TREE, seed: 11, len: 4.6, rad: 0.20 }, tree_dead_b: { ...TREE, seed: 47, len: 4.1, rad: 0.23, kids: 8, open: [0.8, 1.3], kink: 0.15, color: [0.80, 0.78, 0.76] }, tree_dead_c: { ...TREE, seed: 90, len: 5.0, rad: 0.18, kids: 6, open: [0.45, 0.85], kink: 0.07, color: [0.55, 0.50, 0.47] },
};
let plants = null;
// { name: { material: geometry } }, in the same shape as the parts of a downloaded model
export function growPlants() {
  if (plants) return plants; plants = {};
  for (const [name, o] of Object.entries(SHAPES)) [[5, 0.0035], [3, 0.012], [2, 0.03]].forEach(([levels, thin], lod) => { const m = new Mesh(); grow(m, o.seed, new THREE.Vector3(0, -0.4, 0), UP.clone(), o.len, o.rad, 0, { ...o, levels, thin, sides: lod === 0 ? 8 : lod === 1 ? 5 : 3 }); plants[lod ? `${name}_l${lod}` : name] = { bark: m.done() }; });
  for (let v = 0; v < 2; v++) { // bushes: several stems from one root
    const m = new Mesh(), r = rng(400 + v, 9), stems = 6; for (let k = 0; k < stems; k++) { const a = k / stems * TAU + r() * 0.8, t = r.range(0.25, 0.75); grow(m, 900 + v * 50 + k, new THREE.Vector3(Math.cos(a) * 0.06, -0.12, Math.sin(a) * 0.06), new THREE.Vector3(Math.cos(a) * Math.sin(t), Math.cos(t), Math.sin(a) * Math.sin(t)), r.range(0.42, 0.72), 0.0095, 0, { levels: 3, thin: 0.0012, kids: 4, from: 0.35, open: [0.45, 0.9], kink: 0.12, rise: 0.6, color: v ? [0.36, 0.22, 0.17] : [0.34, 0.27, 0.22], sides: 4, berries: v ? 0.5 : 0 }); } plants[`bush_${v ? 'b' : 'a'}`] = { twig: m.done() };
  }
  for (let v = 0; v < 2; v++) { const m = new Mesh(), r = rng(600 + v, 3), n = v ? 26 : 16; for (let k = 0; k < n; k++) { const a = r() * TAU, q = Math.sqrt(r()) * (v ? 0.26 : 0.14), h = r.range(0.22, v ? 0.62 : 0.42), tone = r.range(0.75, 1.1); m.blade(new THREE.Vector3(Math.cos(a) * q, -0.06, Math.sin(a) * q), new THREE.Vector3(Math.cos(a + r.range(-0.7, 0.7)), 0, Math.sin(a + r.range(-0.7, 0.7))), r.range(0.15, 0.95), h, r.range(0.006, 0.011), [0.30 * tone, 0.21 * tone, 0.11 * tone], [0.66 * tone, 0.50 * tone, 0.27 * tone]); } plants[`grass_${v ? 'b' : 'a'}`] = { grass: m.done() }; }
  return plants;
}
