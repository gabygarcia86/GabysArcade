// Trees, bushes and flowers, grown once when the game starts. A tree is a trunk that splits into smaller and
// smaller branches by a few rules and a seed, with clusters of leaves at the ends. Each kind comes in a few
// shapes and three levels of detail. All trees share one material and one picture of leaves, drawn below.
import * as THREE from 'three';
import { clamp, lerp, rng, TAU } from '../core/utils.js';
import { shade } from '../effects/shading.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

// ---------------------------------------------------------------- The picture of leaves: 2 x 2 cells
function leafSheet(size) {
  const c = document.createElement('canvas'), h = size / 2, g = c.getContext('2d'), r = rng(88);
  c.width = c.height = size;
  const leaf = (x, y, a, len, wide, color, vein) => {
    g.save();
    g.translate(x, y);
    g.rotate(a);
    const d = g.createLinearGradient(0, 0, 0, -len);
    d.addColorStop(0, color[0]);
    d.addColorStop(1, color[1]);
    g.fillStyle = d;
    g.beginPath();
    g.moveTo(0, 0);
    g.bezierCurveTo(wide, -len * 0.25, wide * 0.9, -len * 0.75, 0, -len);
    g.bezierCurveTo(-wide * 0.9, -len * 0.75, -wide, -len * 0.25, 0, 0);
    g.fill();
    if (vein) { g.strokeStyle = vein; g.lineWidth = size / 700; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -len * 0.92); for (let k = 1; k < 4; k++) { const v = -len * k * 0.22; g.moveTo(0, v); g.lineTo(wide * 0.5, v - len * 0.13); g.moveTo(0, v); g.lineTo(-wide * 0.5, v - len * 0.13); } g.stroke(); }
    g.restore();
  };
  const tint = (hue, sat, light) => [`hsl(${hue + r.range(-8, 8)} ${sat}% ${light * 0.78}%)`, `hsl(${hue + r.range(-10, 14)} ${sat + 6}% ${light + r.range(-4, 7)}%)`];
  const cluster = (cx, cy, n, spread, len, wide, hue, sat, light) => {
    g.strokeStyle = '#4b3a28';
    g.lineWidth = size / 260;
    for (let i = 0; i < 7; i++) { const a = r() * TAU, d = spread * r.range(0.5, 0.95); g.beginPath(); g.moveTo(cx, cy); g.quadraticCurveTo(cx + Math.cos(a) * d * 0.5 + r.range(-8, 8), cy + Math.sin(a) * d * 0.5, cx + Math.cos(a) * d, cy + Math.sin(a) * d); g.stroke(); }
    for (let i = 0; i < n; i++) { const a = r() * TAU, d = spread * Math.sqrt(r()) * 0.94; leaf(cx + Math.cos(a) * d, cy + Math.sin(a) * d, a + Math.PI / 2 + r.range(-0.9, 0.9), h * len * r.range(0.8, 1.25), h * wide * r.range(0.8, 1.2), tint(hue, sat, light * lerp(0.78, 1.08, i / n)), 'rgba(235,255,190,.22)'); }
  };
  cluster(h * 0.5, h * 0.5, 330, h * 0.42, 0.072, 0.027, 92, 48, 44); // oak
  cluster(h * 1.5, h * 0.5, 280, h * 0.42, 0.056, 0.024, 76, 56, 50); // birch
  for (let k = -1; k < 2; k++) { // a fir branch, seen from above: it grows from the bottom of the cell
    g.strokeStyle = '#3d2f22';
    const bx = h * 0.5, y0 = h * 2 - 6, tip = h + 12;
    g.lineWidth = size / 170;
    const side = k * h * 0.33;
    g.beginPath(); g.moveTo(bx, k ? y0 - h * 0.30 : y0); g.quadraticCurveTo(bx + side * 0.5, h * 1.5, bx + side, k ? h * 1.32 : tip); g.stroke();
  }
  for (let i = 0; i < 1500; i++) {
    const t = r(), k = r.int(-1, 1), x = h * 0.5 + k * h * 0.33 * t * (k ? 1 : 0) + r.range(-1, 1) * h * 0.02, y = k ? lerp(h * 1.70, h * 1.32, t) : lerp(h * 1.98, h + 14, t), s = r.chance(0.5) ? 1 : -1, len = h * lerp(0.19, 0.07, t) * r.range(0.7, 1.1);
    g.strokeStyle = `hsl(${r.range(118, 152)} ${r.range(28, 42)}% ${r.range(24, 44)}%)`;
    g.lineWidth = size / 420;
    g.beginPath(); g.moveTo(x, y); g.lineTo(clamp(x + s * len, 4, h - 4), Math.max(h + 6, y - len * r.range(0.35, 0.8))); g.stroke();
  }
  cluster(h * 1.5, h * 1.5, 330, h * 0.43, 0.056, 0.022, 102, 44, 40); // bush
  g.fillStyle = '#fff';
  g.fillRect(h - 5, h - 5, 10, 10); // plain white, for bark
  return bled(g, size);
}
// Gives the see-through parts of each cell the color of its leaves. A canvas keeps them black, and in the
// distance, where the graphics card mixes neighboring pixels, that would draw a dark line around every leaf.
function bled(g, size) {
  const px = g.getImageData(0, 0, size, size).data, out = new Uint8Array(px.length), h = size / 2;
  for (let cy = 0; cy < 2; cy++) for (let cx = 0; cx < 2; cx++) {
    const sum = [0, 0, 0, 0];
    for (let y = cy * h; y < (cy + 1) * h; y += 2) for (let x = cx * h; x < (cx + 1) * h; x += 2) { const i = (y * size + x) * 4; if (px[i + 3] > 200) { sum[0] += px[i]; sum[1] += px[i + 1]; sum[2] += px[i + 2]; sum[3]++; } }
    const mean = sum.map((v) => v / Math.max(1, sum[3]));
    for (let y = cy * h; y < (cy + 1) * h; y++) for (let x = cx * h; x < (cx + 1) * h; x++) { const i = (y * size + x) * 4, o = ((size - 1 - y) * size + x) * 4, a = px[i + 3], k = Math.min(1, a / 160); for (let q = 0; q < 3; q++) out[o + q] = mean[q] + (px[i + q] - mean[q]) * k; out[o + 3] = a; }
  }
  const t = new THREE.DataTexture(out, size, size, THREE.RGBAFormat, THREE.UnsignedByteType);
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}

// ---------------------------------------------------------------- Putting a plant together
class Builder {
  constructor() { this.p = []; this.n = []; this.uv = []; this.c = []; this.i = []; }
  vert(p, n, u, v, c) { this.p.push(p.x, p.y, p.z); this.n.push(n.x, n.y, n.z); this.uv.push(u, v); this.c.push(c[0], c[1], c[2]); return this.p.length / 3 - 1; }
  // a branch from a to b, bent in the middle
  tube(points, radii, sides, color) {
    let last = null;
    points.forEach((p, k) => {
      const d = V().subVectors(points[Math.min(k + 1, points.length - 1)], points[Math.max(0, k - 1)]).normalize(), a = V().crossVectors(d, Math.abs(d.y) > 0.9 ? V(1, 0, 0) : V(0, 1, 0)).normalize(), b = V().crossVectors(d, a), ring = [];
      for (let s = 0; s < sides; s++) { const w = (s / sides) * TAU, n = V().addScaledVector(a, Math.cos(w)).addScaledVector(b, Math.sin(w)); ring.push(this.vert(V().copy(p).addScaledVector(n, radii[k]), n, 0.5, 0.5, color)); }
      if (last) for (let s = 0; s < sides; s++) { const t = (s + 1) % sides; this.i.push(last[s], ring[s], last[t], last[t], ring[s], ring[t]); }
      last = ring;
    });
  }
  // a card with leaves. cell: which picture, right and up: half its width and height, mid: of the crown, for soft light
  card(p, right, up, cell, color, mid, bend = 0.12) {
    const u0 = (cell % 2) * 0.5 + 0.004, v0 = 0.5 - (cell >> 1) * 0.5 + 0.004, s = 0.492, nor = V().crossVectors(right, up).normalize(), first = this.p.length / 3;
    for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, 0]]) { const q = V().copy(p).addScaledVector(right, x).addScaledVector(up, y).addScaledVector(nor, x || y ? -bend * right.length() : bend * right.length()), n = V().subVectors(q, mid).normalize(); n.y += 0.35; this.vert(q, n.normalize(), u0 + (x * 0.5 + 0.5) * s, v0 + (y * 0.5 + 0.5) * s, color); }
    for (let k = 0; k < 4; k++) this.i.push(first + k, first + ((k + 1) % 4), first + 4);
  }
  done() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setIndex(this.i);
    return g;
  }
}
const BARK = [[0.16, 0.115, 0.080], [0.62, 0.60, 0.55], [0.13, 0.085, 0.058], [0.14, 0.10, 0.07]];

// lod: 0 near, 1 middle, 2 far
function broadleaf(seed, cell, o, lod) {
  const b = new Builder(), r = rng(seed), ends = [], sides = [9, 6, 4][lod], maxLevel = [o.levels, o.levels - 1, 1][lod], mid = V(0, o.tall * 0.68, 0);
  const grow = (from, dir, len, rad, level) => {
    const steps = level === 0 ? 5 : 3, pts = [from.clone()], rads = [rad], d = dir.clone(), p = from.clone();
    for (let k = 1; k <= steps; k++) { d.add(V(r.range(-1, 1), r.range(-0.2, 0.8) * o.up, r.range(-1, 1)).multiplyScalar(o.twist)).normalize(); p.addScaledVector(d, len / steps); pts.push(p.clone()); rads.push(rad * lerp(1, o.taper, k / steps)); }
    if (level === 0) rads[0] *= 1.65; // roots
    if (level <= maxLevel) b.tube(pts, rads, Math.max(3, sides - level * 2), BARK[cell === 3 ? 3 : cell]);
    if (level >= o.levels) { ends.push({ p: pts[steps], d }); ends.push({ p: pts[1], d }); return; }
    if (level === o.levels - 1) ends.push({ p: pts[steps - 1], d });
    const n = level === 0 ? o.first : r.int(2, 3), spin = r() * TAU;
    for (let k = 0; k < n; k++) {
      const at = level === 0 ? lerp(0.45, 1, (k + 0.5) / n) : lerp(0.55, 1, k / Math.max(1, n - 1)), i = Math.min(steps - 1, Math.floor(at * steps)), base = pts[i].clone().lerp(pts[i + 1], at * steps - i), a = spin + k * 2.4 + r.range(-0.3, 0.3), out = V(Math.cos(a), 0, Math.sin(a)), nd = d.clone().multiplyScalar(1 - o.open).add(out.multiplyScalar(o.open * r.range(0.8, 1.2))).normalize();
      grow(base, nd, len * r.range(0.55, 0.74) * (level === 0 ? 1 - at * 0.25 : 1), lerp(rads[i], rads[i + 1], 0.5) * r.range(0.5, 0.66), level + 1);
    }
    if (level === 0) grow(pts[steps], d, len * 0.52, rads[steps] * 0.8, level + 1);
  };
  grow(V(0, -0.15, 0), V(0, 1, 0), o.tall * o.trunk, o.girth, 0);
  const every = [1, 2, 5][lod], big = [1, 1.42, 2.15][lod];
  ends.forEach((e, k) => {
    if (k % every) return;
    const s = o.leaf * big * r.range(0.8, 1.2), dark = clamp(e.p.distanceTo(mid) / (o.tall * 0.42), 0.45, 1) * lerp(0.72, 1.05, clamp(e.p.y / o.tall, 0, 1)), c = [dark * r.range(0.9, 1.1), dark, dark * r.range(0.85, 1)];
    for (let q = 0; q < (lod === 2 ? 1 : 2); q++) { const n = V(r.range(-1, 1), r.range(-0.4, 1), r.range(-1, 1)).normalize(), right = V().crossVectors(n, V(0.2, 1, 0.1)).normalize().multiplyScalar(s), up = V().crossVectors(right, n).normalize().multiplyScalar(s); b.card(e.p, right, up, cell, c, mid); }
  });
  return b.done();
}
function fir(seed, lod) {
  const b = new Builder(), r = rng(seed), tall = 11.5, mid = V(0, tall * 0.35, 0), rows = [21, 15, 10][lod], per = [7, 6, 5][lod], dim = [0.020, 0.042, 0.018];
  b.tube([V(0, -0.2, 0), V(0, tall * 0.5, 0), V(0, tall * 0.97, 0)], [0.24, 0.14, 0.02], [8, 5, 3][lod], BARK[2]);
  b.tube([V(0, 1.15, 0), V(0, 1.7, 0), V(0, tall * 0.55, 0), V(0, tall * 0.96, 0)], [0.25, 0.80, 0.40, 0.03], [9, 7, 5][lod], dim); // the dark inside, so that the sky doesn't show through
  for (let k = 0; k < rows; k++) {
    const t = k / (rows - 1), y = lerp(1.1, tall * 0.94, t), len = lerp(2.95, 0.45, t ** 0.9), spin = r() * TAU;
    for (let i = 0; i < per; i++) {
      const a = spin + (i / per) * TAU + r.range(-0.2, 0.2), out = V(Math.cos(a), lerp(-0.42, 0.16, t), Math.sin(a)).normalize(), L = len * r.range(0.85, 1.12), side = V(-Math.sin(a), 0, Math.cos(a)).multiplyScalar(L * [0.36, 0.5, 0.75][lod]), dark = lerp(0.72, 1.08, t) * r.range(0.9, 1.08);
      for (const tilt of lod === 2 ? [0.7, -0.7] : [0.7, -0.7]) { // two cards like a roof, so that the branch has a shape from every side
        const w = side.clone().multiplyScalar(Math.cos(tilt)).add(V(0, -Math.sin(Math.abs(tilt)) * side.length() * Math.sign(tilt), 0));
        b.card(V(0, y, 0).addScaledVector(out, L * 0.5), w, out.clone().multiplyScalar(L * 0.52), 2, [dark, dark, dark], mid, 0.05);
      }
    }
  }
  return b.done();
}
function bush(seed, lod) {
  const b = new Builder(), r = rng(seed), mid = V(0, 0.25, 0), n = [34, 18, 8][lod], big = [1, 1.35, 1.9][lod];
  if (lod < 2) for (let k = 0; k < 5; k++) { const a = r() * TAU; b.tube([V(0, -0.1, 0), V(Math.cos(a) * 0.3, 0.45, Math.sin(a) * 0.3), V(Math.cos(a) * 0.6, 0.85, Math.sin(a) * 0.6)], [0.035, 0.022, 0.008], 3, BARK[3]); }
  for (let k = 0; k < n; k++) {
    const a = r() * TAU, u = Math.sqrt(r()), p = V(Math.cos(a) * u * 0.78, lerp(0.22, 1.08, r()) * Math.sqrt(1 - u * u * 0.6), Math.sin(a) * u * 0.78), s = 0.40 * big * r.range(0.8, 1.2), dark = lerp(0.5, 1.05, clamp(p.y / 1.0, 0, 1)), q = V(r.range(-1, 1), r.range(0, 1), r.range(-1, 1)).normalize(), right = V().crossVectors(q, V(0, 1, 0.1)).normalize().multiplyScalar(s);
    b.card(p, right, V().crossVectors(right, q).normalize().multiplyScalar(s), 3, [dark, dark, dark], mid);
  }
  return b.done();
}

// Returns { trees: [kind][variant][lod], material }
export function growTrees(size) {
  const map = leafSheet(size);
  const oak = { levels: 3, tall: 8.6, trunk: 0.52, girth: 0.33, first: 5, open: 0.62, twist: 0.13, up: 1, taper: 0.62, leaf: 1.16 }, birch = { levels: 3, tall: 9.6, trunk: 0.66, girth: 0.155, first: 7, open: 0.46, twist: 0.10, up: 0.7, taper: 0.5, leaf: 0.94 };
  const three = (f) => [0, 1, 2].map(f);
  const trees = [[three((l) => broadleaf(5, 0, oak, l)), three((l) => broadleaf(12, 0, { ...oak, first: 6, open: 0.7 }, l))], [three((l) => broadleaf(21, 1, birch, l)), three((l) => broadleaf(34, 1, birch, l))], [three((l) => fir(3, l)), three((l) => fir(8, l))], [three((l) => bush(4, l)), three((l) => bush(9, l))]];
  const material = shade(new THREE.MeshStandardMaterial({ map, vertexColors: true, alphaTest: 0.42, side: THREE.DoubleSide, roughness: 0.82 }), {
    wind: 0.0016, leaf: 0.016, thin: 0.85, noFlip: true, capped: true, id: 'tree', vpars: 'varying float vBark; varying vec3 vO;', vmain: 'vBark = step(abs(uv.x - 0.5) + abs(uv.y - 0.5), 0.0015); vO = position;', pars: 'varying float vBark; varying vec3 vO;',
    color: `if (distance(vW, cameraPosition) < 2.6 && smoothstep(0.9, 2.6, distance(vW, cameraPosition)) < dith(gl_FragCoord.xy)) discard; // never a wall of leaves in front of the camera
      if (vBark > 0.5) { vec4 bn = texture2D(tNoise, vec2(atan(vO.x, vO.z) * 0.32 + vO.x * 0.3, vO.y * 0.11)); float white = step(0.4, vColor.r); float b = mix(0.55 + 0.9 * bn.b, mix(1.0, 0.16, smoothstep(0.57, 0.64, texture2D(tNoise, vec2(vO.y * 0.55, atan(vO.x, vO.z) * 0.10)).b)), white); diffuseColor.rgb *= b; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.05, 0.10, 0.02), smoothstep(0.9, 0.0, vO.y) * smoothstep(0.45, 0.6, bn.r) * 0.8); }
      else { diffuseColor.rgb *= mix(vec3(0.84, 0.92, 0.80), vec3(1.18, 1.06, 0.90), vTint); vec2 qx = dFdx(vMapUv * ${size.toFixed(1)}), qy = dFdy(vMapUv * ${size.toFixed(1)}); diffuseColor.a *= 1.0 + max(0.0, 0.5 * log2(max(dot(qx, qx), dot(qy, qy)) + 1e-6)) * 0.30; }`,
  });
  return { trees, material, map };
}

// ---------------------------------------------------------------- Flowers. The kinds are numbered in WorldGenerator.js
// Where something can sit on each kind: x, y, z at size 1, and how wide that place is
export const PERCH = [[0.02, 0.435, 0.015, 0.05], [0.02, 0.435, 0.015, 0.045], [0.02, 0.43, 0.015, 0.03], [0.02, 0.44, 0.015, 0.05], [0.02, 0.485, 0.015, 0.06], [0.015, 0.63, 0.01, 0.02], [0.01, 0.455, 0.01, 0.03], [0.015, 0.47, 0.01, 0.04], [0.02, 1.13, 0.085, 0.09]];
export function growFlowers() {
  const green = [0.13, 0.30, 0.06];
  const leaf = (b, r, y, len, wide, up = 0.7) => { const a = r() * TAU, d = V(Math.cos(a), up, Math.sin(a)).normalize(), s = V(-Math.sin(a), 0, Math.cos(a)), o = V(0, y, 0), f = [o, V().copy(o).addScaledVector(d, len * 0.5).addScaledVector(s, wide), V().copy(o).addScaledVector(d, len * 0.5).addScaledVector(s, -wide), V().copy(o).addScaledVector(d, len).add(V(0, -len * 0.18, 0))].map((p) => b.vert(p, V(0, 1, 0), 0, 0, green)); b.i.push(f[0], f[1], f[2], f[1], f[3], f[2]); };
  const make = (seed, o) => {
    const b = new Builder(), r = rng(seed), high = o.high ?? 0.42, top = V(0.02, high, 0.015);
    b.tube([V(0, 0, 0), V(0.015, high * 0.48, 0), top], [0.0055, 0.0045, 0.004], 3, green);
    for (let k = 0; k < 2; k++) { const a = r() * TAU, d = V(Math.cos(a), 0.7, Math.sin(a)).normalize(), s = V(-Math.sin(a), 0, Math.cos(a)), f = [V(0, 0.04 + k * 0.08, 0), V(0, 0.04 + k * 0.08, 0).addScaledVector(d, 0.07).addScaledVector(s, 0.014), V(0, 0.04 + k * 0.08, 0).addScaledVector(d, 0.07).addScaledVector(s, -0.014), V(0, 0.03 + k * 0.08, 0).addScaledVector(d, 0.14)].map((p) => b.vert(p, V(0, 1, 0), 0, 0, green)); b.i.push(f[0], f[1], f[2], f[1], f[3], f[2]); }
    for (let layer = 0; layer < o.layers; layer++) for (let k = 0; k < o.petals; k++) {
      const a = ((k + layer * 0.5) / o.petals) * TAU + r.range(-0.08, 0.08), up = o.cup + layer * 0.25, d = V(Math.cos(a), up, Math.sin(a)).normalize(), s = V(-Math.sin(a), 0, Math.cos(a)), L = o.size * r.range(0.9, 1.1) * (1 - layer * 0.25), W = o.wide * L, n = V(-Math.cos(a) * up, 1, -Math.sin(a) * up).normalize(), c = o.color.map((v) => v * r.range(0.9, 1.08)), dim = c.map((v, i) => v * o.heart[i]);
      const f = [[0.08, 0.25, dim], [0.08, -0.25, dim], [0.62, 1, c], [0.62, -1, c], [1, 0.35, c], [1, -0.35, c]].map(([u, w, q]) => b.vert(V().copy(top).addScaledVector(d, L * u).addScaledVector(s, W * w).add(V(0, u > 0.9 ? o.tip * L : 0, 0)), n, 0, 0, q));
      b.i.push(f[0], f[2], f[1], f[1], f[2], f[3], f[2], f[4], f[3], f[3], f[4], f[5]);
    }
    const ring = [], cy = b.vert(V(top.x, top.y + o.mid * 0.75, top.z), V(0, 1, 0), 0, 0, o.dot);
    for (let k = 0; k < 7; k++) { const a = (k / 7) * TAU, n = V(Math.cos(a), 0.5, Math.sin(a)).normalize(); ring.push(b.vert(V(top.x + Math.cos(a) * o.mid, top.y + 0.004, top.z + Math.sin(a) * o.mid), n, 0, 0, o.dot.map((v) => v * 0.7))); }
    for (let k = 0; k < 7; k++) b.i.push(cy, ring[(k + 1) % 7], ring[k]);
    return b.done();
  };
  // A spire of many small blossoms, pale at the top where they haven't opened yet
  const lupine = (seed) => {
    const b = new Builder(), r = rng(seed), rows = 9;
    b.tube([V(0, 0, 0), V(0.012, 0.3, 0.004), V(0.015, 0.64, 0.01)], [0.0065, 0.005, 0.002], 3, green);
    for (let k = 0; k < 4; k++) leaf(b, r, 0.06 + k * 0.05, 0.15, 0.018, 0.5);
    for (let k = 0; k < rows; k++) {
      const t = k / (rows - 1), y = 0.31 + t * 0.31, n = t > 0.8 ? 3 : 5, R = 0.034 * (1 - t * 0.72), spin = k * 1.1, c = [lerp(0.23, 0.50, t ** 2), lerp(0.10, 0.42, t ** 2), lerp(0.62, 0.66, t)];
      for (let i = 0; i < n; i++) {
        const a = spin + (i / n) * TAU, d = V(Math.cos(a), 0, Math.sin(a)), s = V(-Math.sin(a), 0, Math.cos(a)), m = V(0.014, y, 0.007), nor = V(d.x, 0.5, d.z).normalize(), q = c.map((v) => v * r.range(0.85, 1.15)), pale = q.map((v) => v * 0.55 + 0.38);
        const f = [[0.2, 0, -0.010, q], [0.85, 0.5, -0.004, q], [0.85, -0.5, -0.004, q], [1.05, 0, 0.018, pale]].map(([u, w, h, col]) => b.vert(V().copy(m).addScaledVector(d, R * u).addScaledVector(s, R * w).add(V(0, h * (1 - t * 0.4), 0)), nor, 0, 0, col));
        b.i.push(f[0], f[2], f[1], f[1], f[2], f[3]);
      }
    }
    return b.done();
  };
  // Petals that close to a cup
  const tulip = (seed) => {
    const b = new Builder(), r = rng(seed), y0 = 0.385, prof = [[0.006, 0, 0.010], [0.031, 0.022, 0.023], [0.034, 0.047, 0.021], [0.026, 0.074, 0.003]]; // from the middle, up, half width
    b.tube([V(0, 0, 0), V(0.012, 0.2, 0), V(0.01, y0, 0.01)], [0.0065, 0.0055, 0.005], 3, green);
    leaf(b, r, 0.01, 0.30, 0.020, 2.4); leaf(b, r, 0.01, 0.25, 0.020, 2.0);
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * TAU + 0.2, inner = k % 2 ? 0.90 : 1.04, d = V(Math.cos(a), 0, Math.sin(a)), s = V(-Math.sin(a), 0, Math.cos(a)), v = r.range(0.9, 1.1);
      let last = null;
      for (const [R, h, w] of prof) {
        const t = h / 0.074, c = [lerp(0.95, 0.80, t) * v, lerp(0.52, 0.10, Math.min(1, t * 2.2)) * v, lerp(0.20, 0.30, t) * v], n = V(d.x, lerp(-0.4, 0.5, t), d.z).normalize(), row = [1, -1].map((e) => b.vert(V(0.01, y0 + h * (k % 2 ? 1.04 : 1), 0.01).addScaledVector(d, R * inner).addScaledVector(s, w * e), n, 0, 0, c));
        if (last) b.i.push(last[0], row[0], last[1], last[1], row[0], row[1]);
        last = row;
      }
    }
    return b.done();
  };
  // A dandelion gone to seed: a ball of little parachutes
  const clock = (seed) => {
    const b = new Builder(), r = rng(seed), m = V(0.015, 0.43, 0.01), R = 0.036, seeds = 34;
    b.tube([V(0, 0, 0), V(0.01, 0.22, 0), m], [0.005, 0.0045, 0.004], 3, [0.24, 0.30, 0.10]);
    for (let k = 0; k < 3; k++) leaf(b, r, 0.01, 0.15, 0.016, 0.3);
    for (let k = 0; k < seeds; k++) {
      const y = 1 - ((k + 0.5) / seeds) * 1.85, a = k * 2.39996, q = Math.sqrt(1 - y * y), d = V(Math.cos(a) * q, y, Math.sin(a) * q), s = V().crossVectors(d, V(0.3, 0.9, 0.2)).normalize(), u = V().crossVectors(d, s), c = [0.80, 0.80, 0.76].map((v) => v * r.range(0.8, 1.1)), dim = [0.34, 0.30, 0.22], e = V().copy(m).addScaledVector(d, R);
      const stem = [b.vert(V().copy(m).addScaledVector(d, 0.006), d, 0, 0, dim), b.vert(V().copy(e).addScaledVector(s, 0.0011), d, 0, 0, c), b.vert(V().copy(e).addScaledVector(s, -0.0011), d, 0, 0, c)];
      b.i.push(stem[0], stem[1], stem[2]);
      for (let w = 0; w < 3; w++) { const g = (w / 3) * Math.PI + a, x = V().addScaledVector(s, Math.cos(g)).addScaledVector(u, Math.sin(g)), f = [b.vert(V().copy(e).addScaledVector(x, 0.0105).addScaledVector(d, 0.004), d, 0, 0, c), b.vert(V().copy(e).addScaledVector(x, -0.0105).addScaledVector(d, 0.004), d, 0, 0, c), b.vert(V().copy(e).addScaledVector(d, -0.0018), d, 0, 0, dim)]; b.i.push(f[0], f[1], f[2]); }
    }
    return b.done();
  };
  // Taller than the rest, with a heavy head that looks to one side
  const sunflower = (seed) => {
    const b = new Builder(), r = rng(seed), top = V(0.02, 1.07, 0.05), look = V(0, 0.55, 0.84).normalize(), sx = V(1, 0, 0), sy = V().crossVectors(look, sx).normalize();
    b.tube([V(0, 0, 0), V(0.015, 0.45, -0.005), V(0.02, 0.9, 0.0), V(0.02, 1.04, 0.02), top], [0.013, 0.011, 0.009, 0.009, 0.014], 5, green);
    for (let k = 0; k < 6; k++) leaf(b, r, 0.18 + k * 0.125, 0.25 - k * 0.018, 0.062 - k * 0.005, 0.35);
    for (let layer = 0; layer < 2; layer++) for (let k = 0; k < 15; k++) {
      const a = ((k + layer * 0.5) / 15) * TAU + r.range(-0.06, 0.06), d = V().addScaledVector(sx, Math.cos(a)).addScaledVector(sy, Math.sin(a)), s = V().crossVectors(look, d), L = 0.105 * r.range(0.88, 1.1), c = [0.96, 0.60 + layer * 0.08, 0.035].map((v) => v * r.range(0.9, 1.08)), dim = [c[0] * 0.75, c[1] * 0.50, 0.02], n = V().copy(look).addScaledVector(d, 0.25).normalize();
      const f = [[0.052, 0.009, 0, dim], [0.052, -0.009, 0, dim], [0.052 + L * 0.5, 0.017, 0.014, c], [0.052 + L * 0.5, -0.017, 0.014, c], [0.052 + L, 0, 0.004 - layer * 0.014, c]].map(([u, w, h, q]) => b.vert(V().copy(top).addScaledVector(d, u).addScaledVector(s, w).addScaledVector(look, h + 0.012), n, 0, 0, q));
      b.i.push(f[0], f[1], f[2], f[1], f[3], f[2], f[2], f[3], f[4]);
    }
    const rings = [[0.060, 0.010, [0.16, 0.075, 0.020]], [0.044, 0.026, [0.115, 0.050, 0.016]], [0.022, 0.026, [0.20, 0.13, 0.03]], [0, 0.021, [0.15, 0.13, 0.03]]];
    let last = null;
    for (const [R, h, c] of rings) { const row = []; for (let k = 0; k < 10; k++) { const a = (k / 10) * TAU, d = V().addScaledVector(sx, Math.cos(a)).addScaledVector(sy, Math.sin(a)); row.push(b.vert(V().copy(top).addScaledVector(d, R).addScaledVector(look, h), V().copy(look).addScaledVector(d, R * 9).normalize(), 0, 0, c)); } if (last) for (let k = 0; k < 10; k++) { const e = (k + 1) % 10; b.i.push(last[k], last[e], row[k], row[k], last[e], row[e]); } last = row; }
    return b.done();
  };
  const flowers = [
    make(1, { petals: 11, layers: 1, cup: 0.10, size: 0.058, wide: 0.20, tip: 0.02, color: [0.92, 0.92, 0.90], heart: [0.85, 0.88, 0.8], mid: 0.017, dot: [0.95, 0.62, 0.05] }),
    make(2, { petals: 9, layers: 2, cup: 0.55, size: 0.050, wide: 0.30, tip: 0.15, color: [0.16, 0.24, 0.85], heart: [0.7, 0.5, 0.8], mid: 0.010, dot: [0.20, 0.08, 0.45] }),
    make(3, { petals: 5, layers: 1, cup: 0.75, size: 0.044, wide: 0.55, tip: 0.10, color: [0.98, 0.74, 0.04], heart: [0.8, 0.7, 0.6], mid: 0.012, dot: [0.80, 0.52, 0.03] }),
    make(4, { petals: 5, layers: 1, cup: 0.60, size: 0.068, wide: 0.62, tip: 0.10, color: [0.88, 0.085, 0.045], heart: [0.25, 0.3, 0.3], mid: 0.014, dot: [0.05, 0.05, 0.04] }),
    make(5, { petals: 8, layers: 1, cup: 0.16, size: 0.072, wide: 0.40, tip: 0.03, high: 0.47, color: [0.86, 0.26, 0.55], heart: [0.72, 0.35, 0.62], mid: 0.014, dot: [0.95, 0.66, 0.06] }),
    lupine(6), tulip(7), clock(8), sunflower(9),
  ];
  const material = shade(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.7 }), { wind: 0.62, press: true, thin: 0.6, noFlip: true, capped: false, fade: (material_fade = new THREE.Vector2(40, 52)), id: 'flower', color: 'diffuseColor.rgb *= mix(0.85, 1.12, vTint);' });
  return { flowers, material, fade: material_fade };
}
let material_fade;
