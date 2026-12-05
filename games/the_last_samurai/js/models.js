// Character models. Every character is one skinned mesh on the shared humanoid rig (see animations.js),
// built from shaped low-poly parts with baked vertex colours and rigid skin weights, so each one is a
// single draw call per material group. If a GLB for a character is listed in
// assets/models/manifest.json, it is loaded and used instead (same bone and clip names).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { BONES, clipLibrary, LOOPING } from './animations.js';
import { DEG, rng, clamp } from './utils.js';

// ------------------------------------------------------------------ geometry toolkit
function prep(g) {
  if (g.index) g = g.toNonIndexed();
  if (g.attributes.uv) g.deleteAttribute('uv');
  if (g.attributes.uv1) g.deleteAttribute('uv1');
  g.computeVertexNormals();
  return g;
}
const V2 = (p) => new THREE.Vector2(p[0], p[1]);
export const G = {
  box: (w, h, d, sx = 1, sy = 1, sz = 1) => prep(new THREE.BoxGeometry(w, h, d, sx, sy, sz)),
  cyl: (rt, rb, h, seg = 8, hs = 1) => prep(new THREE.CylinderGeometry(rt, rb, h, seg, hs)),
  sph: (r, ws = 8, hs = 6) => prep(new THREE.SphereGeometry(r, ws, hs)),
  ico: (r, d = 0) => prep(new THREE.IcosahedronGeometry(r, d)),
  dodeca: (r) => prep(new THREE.DodecahedronGeometry(r, 0)),
  cone: (r, h, seg = 8) => prep(new THREE.ConeGeometry(r, h, seg)),
  torus: (r, t, rs = 6, ts = 12, arc = Math.PI * 2) => prep(new THREE.TorusGeometry(r, t, rs, ts, arc)),
  lathe: (pts, seg = 10) => prep(new THREE.LatheGeometry(pts.map(V2), seg)),
  extrude(pts, depth, bevel = 0) {
    const shape = new THREE.Shape(pts.map(V2));
    const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 1, curveSegments: 6 });
    g.translate(0, 0, -depth / 2);
    return prep(g);
  },
};
export function xf(g, pos = [0, 0, 0], rot = [0, 0, 0], scl = [1, 1, 1]) {
  const m = new THREE.Matrix4().compose(
    new THREE.Vector3(pos[0], pos[1], pos[2]),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(rot[0] * DEG, rot[1] * DEG, rot[2] * DEG, 'YXZ')),
    new THREE.Vector3(...(typeof scl === 'number' ? [scl, scl, scl] : scl)),
  );
  g.applyMatrix4(m);
  return g;
}
// Bend a slab around the Y axis so its +Z face bulges outward (armour plates, wrap-around skirts).
export function bend(g, R) {
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i);
    const a = x / R, r = R + z;
    p.setXYZ(i, Math.sin(a) * r, p.getY(i), Math.cos(a) * r - R);
  }
  g.computeVertexNormals();
  return g;
}
// Scale x/z linearly from the bottom (sb) to the top (st) of the geometry's height.
export function taper(g, sb, st, sxOnly = false) {
  g.computeBoundingBox();
  const { min, max } = g.boundingBox;
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const t = (p.getY(i) - min.y) / (max.y - min.y || 1);
    const s = sb + (st - sb) * t;
    p.setX(i, p.getX(i) * s);
    if (!sxOnly) p.setZ(i, p.getZ(i) * s);
  }
  g.computeVertexNormals();
  return g;
}
export function jitter(g, amount, seed = 1) {
  const r = rng(seed);
  const p = g.attributes.position;
  const map = new Map();
  for (let i = 0; i < p.count; i++) {
    const key = `${p.getX(i).toFixed(3)},${p.getY(i).toFixed(3)},${p.getZ(i).toFixed(3)}`;
    let o = map.get(key);
    if (!o) map.set(key, (o = [(r() - 0.5) * amount, (r() - 0.5) * amount, (r() - 0.5) * amount]));
    p.setXYZ(i, p.getX(i) + o[0], p.getY(i) + o[1], p.getZ(i) + o[2]);
  }
  g.computeVertexNormals();
  return g;
}

// Curved single-edged blade along +Z, from z0 for length L.
function blade(L, width, thick, curve, z0, tipLen = 0.12) {
  const g = new THREE.BoxGeometry(thick, width, L, 1, 1, 10).toNonIndexed();
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i) + L / 2;
    const t = z / L;
    // Kissaki: the tip narrows toward the spine side.
    const tipT = clamp((z - (L - tipLen)) / tipLen, 0, 1);
    if (y < 0) y = y + (width) * tipT * 0.9;
    else y = y - width * tipT * 0.08;
    // Edge is thinner than the spine.
    if (y < -width * 0.2) x *= 0.35;
    y += curve * t * t;
    p.setXYZ(i, x, y, z + z0);
  }
  if (g.attributes.uv) g.deleteAttribute('uv');
  g.computeVertexNormals();
  return g;
}

// ------------------------------------------------------------------ rig helpers
const BONE_INDEX = new Map(BONES.map((b, i) => [b[0], i]));
function boneWorld(offsets = {}) {
  const world = new Map();
  for (const [name, parent, off] of BONES) {
    const o = offsets[name] || off;
    const p = parent ? world.get(parent) : new THREE.Vector3();
    world.set(name, new THREE.Vector3(o[0], o[1], o[2]).add(p));
  }
  return world;
}

const MATTE = 0, METAL = 1, GLOW = 2;
class Builder {
  constructor(offsets = {}, seed = 7) {
    this.offsets = offsets;
    this.world = boneWorld(offsets);
    this.parts = [[], [], []];
    this.r = rng(seed);
  }
  // g is in bone-local space.
  add(bone, g, color, mt = MATTE, shade = 0.06) {
    const w = this.world.get(bone);
    g.translate(w.x, w.y, w.z);
    const n = g.attributes.position.count;
    const col = new Float32Array(n * 3);
    const c = new THREE.Color(color);
    const pos = g.attributes.position;
    for (let i = 0; i < n; i += 3) {
      const f = 1 + (this.r() - 0.5) * shade * 2;
      for (let k = 0; k < 3 && i + k < n; k++) {
        const y = pos.getY(i + k);
        const ao = 0.78 + 0.22 * clamp(y / 1.6, 0, 1);
        col[(i + k) * 3] = c.r * f * ao;
        col[(i + k) * 3 + 1] = c.g * f * ao;
        col[(i + k) * 3 + 2] = c.b * f * ao;
      }
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
    const bi = BONE_INDEX.get(bone);
    for (let i = 0; i < n; i++) { si[i * 4] = bi; sw[i * 4] = 1; }
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4));
    g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
    this.parts[mt].push(g);
    return g;
  }
  mirror(boneL, boneR, makeGeom, color, mt = MATTE) {
    this.add(boneL, makeGeom(1), color, mt);
    this.add(boneR, makeGeom(-1), color, mt);
  }
  build() {
    const geoms = [], mats = [];
    for (let mt = 0; mt < 3; mt++) {
      if (!this.parts[mt].length) continue;
      geoms.push(mergeGeometries(this.parts[mt], false));
      mats.push(mt);
    }
    const g = mergeGeometries(geoms, true);
    g.groups.forEach((grp, i) => (grp.materialIndex = mats[i]));
    g.computeBoundingSphere();
    return g;
  }
}

// ------------------------------------------------------------------ shared body parts
function head(b, o) {
  const skin = o.skin;
  b.add('neck', xf(G.cyl(0.05, 0.055, 0.12, 7), [0, 0.03, 0]), skin);
  const h = xf(G.sph(0.105, 8, 7), [0, 0.12, 0.005], [0, 0, 0], [0.92, 1.12, 1.0]);
  b.add('head', h, skin);
  // Jaw and chin.
  b.add('head', xf(G.box(0.15, 0.06, 0.12), [0, 0.04, 0.04], [10, 0, 0]), skin);
  // Nose, brow ridge, ears.
  b.add('head', xf(G.box(0.03, 0.05, 0.04), [0, 0.105, 0.105], [12, 0, 0]), o.skinDark || skin);
  b.add('head', xf(G.box(0.15, 0.022, 0.03), [0, 0.15, 0.092]), o.skinDark || skin);
  b.mirror('head', 'head', (s) => xf(G.box(0.02, 0.05, 0.035), [s * 0.1, 0.11, -0.005]), o.skinDark || skin);
  if (!o.noEyes) {
    const eye = o.eyeColor || 0x15110f;
    b.mirror('head', 'head', (s) => xf(G.box(0.032, 0.014, 0.01), [s * 0.04, 0.128, 0.1]), eye, o.eyeGlow ? GLOW : MATTE);
    b.mirror('head', 'head', (s) => xf(G.box(0.045, 0.012, 0.012), [s * 0.042, 0.148, 0.103], [0, 0, s * -12]), o.hair || 0x15110f);
  }
  if (o.mouth !== false) b.add('head', xf(G.box(0.05, 0.008, 0.01), [0, 0.06, 0.098]), 0x5a2e26);
}

function hair(b, o) {
  const c = o.hair;
  if (o.hairStyle === 'none') return;
  // Cap of hair over the skull.
  b.add('head', xf(G.sph(0.112, 8, 6), [0, 0.15, -0.012], [0, 0, 0], [0.96, 0.9, 1.04]), c);
  b.add('head', xf(G.box(0.2, 0.05, 0.05), [0, 0.2, 0.06], [20, 0, 0]), c);
  if (o.hairStyle === 'ponytail' || o.hairStyle === 'long') {
    const len = o.hairStyle === 'long' ? 0.5 : 0.36;
    b.add('head', xf(G.cyl(0.028, 0.045, 0.06, 6), [0, 0.2, -0.1], [-60, 0, 0]), o.tie || 0x8e1b24);
    b.add('head', xf(taper(G.cyl(0.05, 0.05, len, 6, 3), 0.25, 1), [0, 0.18 - len * 0.45, -0.15], [-14, 0, 0]), c);
    // Loose strands framing the face.
    b.mirror('head', 'head', (s) => xf(G.box(0.025, 0.12, 0.03), [s * 0.085, 0.1, 0.06], [0, 0, s * -6]), c);
  } else if (o.hairStyle === 'topknot') {
    b.add('head', xf(G.box(0.08, 0.04, 0.16), [0, 0.235, -0.02]), c);
    b.add('head', xf(G.cyl(0.03, 0.035, 0.05, 6), [0, 0.24, -0.1]), c);
  }
}

function hachimaki(b, color, tails = 1) {
  b.add('head', xf(G.cyl(0.118, 0.118, 0.035, 10), [0, 0.165, -0.01], [0, 0, 0], [0.96, 1, 1.06]), color);
  b.add('head', xf(G.box(0.05, 0.04, 0.03), [0, 0.165, -0.125]), color);
  b.add('head', xf(G.box(0.03, 0.2 * tails, 0.008), [0.03, 0.08 - 0.06 * (tails - 1), -0.15], [-25, 0, 8]), color);
  b.add('head', xf(G.box(0.03, 0.16 * tails, 0.008), [-0.03, 0.09 - 0.05 * (tails - 1), -0.145], [-20, 0, -12]), color);
}

function torso(b, o) {
  const bulk = o.bulk || 1;
  // Pelvis, abdomen, chest volume.
  b.add('hips', xf(G.box(0.3 * bulk, 0.18, 0.2 * bulk), [0, -0.01, 0]), o.under);
  b.add('spine', xf(taper(G.box(0.28 * bulk, 0.22, 0.19 * bulk), 1, 1.08), [0, 0.08, 0]), o.under);
  b.add('chest', xf(taper(G.box(0.3 * bulk, 0.34, 0.23 * bulk, 1, 2, 1), 0.95, 1.38, true), [0, 0.15, 0]), o.under);
  // Shoulders.
  b.mirror('upperArmL', 'upperArmR', (s) => xf(G.sph(0.07 * bulk, 7, 5), [0, -0.01, 0]), o.under);
}

function kimonoCollar(b, color) {
  b.mirror('chest', 'chest', (s) => xf(G.box(0.045, 0.3, 0.02), [s * 0.06, 0.18, 0.125], [-8, 0, s * -28]), color);
}

function armor(b, o) {
  const bulk = o.bulk || 1;
  const plate = o.plate, lace = o.lace, trim = o.trim || plate;
  // Do (cuirass): curved front and back plates with lacing rows.
  const front = bend(G.box(0.36 * bulk, 0.3, 0.035, 8, 1, 1), 0.22 * bulk);
  b.add('chest', xf(front, [0, 0.14, 0.1 * bulk]), plate, METAL);
  const back = bend(G.box(0.36 * bulk, 0.3, 0.035, 8, 1, 1), 0.22 * bulk);
  b.add('chest', xf(back, [0, 0.14, -0.1 * bulk], [0, 180, 0]), plate, METAL);
  for (let i = 0; i < 4; i++) {
    const y = 0.03 + i * 0.075;
    b.add('chest', xf(bend(G.box(0.36 * bulk, 0.012, 0.012, 8, 1, 1), 0.22 * bulk), [0, y, 0.12 * bulk]), lace);
  }
  // Waist plates (lower do).
  b.add('spine', xf(bend(G.box(0.32 * bulk, 0.14, 0.03, 8, 1, 1), 0.2 * bulk), [0, 0.06, 0.1 * bulk]), plate, METAL);
  b.add('spine', xf(bend(G.box(0.32 * bulk, 0.14, 0.03, 8, 1, 1), 0.2 * bulk), [0, 0.06, -0.1 * bulk], [0, 180, 0]), plate, METAL);
  b.add('spine', xf(bend(G.box(0.32 * bulk, 0.012, 0.012, 8, 1, 1), 0.2 * bulk), [0, 0.08, 0.118 * bulk]), lace);
  // Shoulder straps and the top trim.
  b.mirror('chest', 'chest', (s) => xf(G.box(0.07, 0.03, 0.26 * bulk), [s * 0.12 * bulk, 0.3, 0]), trim, METAL);
  b.add('chest', xf(bend(G.box(0.3 * bulk, 0.03, 0.03, 6, 1, 1), 0.2), [0, 0.29, 0.1 * bulk]), trim, METAL);
}

function sode(b, o, size = 1, broken = false) {
  // Layered shoulder guards hanging from the upper arms.
  const plate = o.plate, lace = o.lace;
  const rows = broken ? 2 : 3;
  for (const [bone, s] of [['upperArmL', 1], ['upperArmR', -1]]) {
    const r = broken && s > 0 ? 2 : 3;
    for (let i = 0; i < r; i++) {
      const w = (0.17 + i * 0.012) * size, y = (0.02 - i * 0.07) * size;
      const g = bend(G.box(w, 0.075 * size, 0.022, 5, 1, 1), 0.14 * size);
      b.add(bone, xf(g, [s * 0.075 * size, y, 0], [0, s * 90, s * -14]), plate, METAL);
      b.add(bone, xf(G.box(0.012, 0.075 * size, w * 0.9), [s * (0.088 + i * 0.004) * size, y, 0], [0, 0, s * -14]), lace);
    }
  }
}

function kusazuri(b, o, length = 0.24) {
  const plate = o.plate, lace = o.lace;
  const bulk = o.bulk || 1;
  // Front plates hang from the thighs so they swing with the legs.
  for (const [bone, s] of [['upperLegL', 1], ['upperLegR', -1]]) {
    b.add(bone, xf(bend(G.box(0.15 * bulk, length, 0.025, 4, 1, 1), 0.2), [s * 0.01, -length / 2 + 0.03, 0.1 * bulk], [8, 0, 0]), plate, METAL);
    b.add(bone, xf(G.box(0.15 * bulk, 0.012, 0.03), [s * 0.01, 0.0, 0.112 * bulk], [8, 0, 0]), lace);
    b.add(bone, xf(G.box(0.15 * bulk, 0.012, 0.03), [s * 0.01, -length * 0.5, 0.116 * bulk], [8, 0, 0]), lace);
  }
  // Side and back plates hang from the hips.
  for (const ang of [90, -90, 150, -150]) {
    const rad = ang * DEG;
    const g = bend(G.box(0.15 * bulk, length, 0.025, 4, 1, 1), 0.2);
    b.add('hips', xf(g, [Math.sin(rad) * 0.15 * bulk, -0.06 - length / 2 + 0.05, Math.cos(rad) * 0.12 * bulk], [8, ang, 0]), plate, METAL);
    b.add('hips', xf(G.box(0.15 * bulk, 0.012, 0.03), [Math.sin(rad) * 0.162 * bulk, -0.03, Math.cos(rad) * 0.13 * bulk], [8, ang, 0]), lace);
  }
}

function obi(b, color, knot = true, bulk = 1) {
  b.add('spine', xf(G.cyl(0.16 * bulk, 0.165 * bulk, 0.07, 10), [0, -0.03, 0], [0, 0, 0], [1, 1, 0.72]), color);
  if (knot) {
    b.add('spine', xf(G.box(0.08, 0.06, 0.04), [0.06, -0.03, 0.115 * bulk], [0, 0, 20]), color);
    b.add('spine', xf(G.box(0.03, 0.16, 0.012), [0.08, -0.12, 0.12 * bulk], [6, 0, 10]), color);
  }
}

function arms(b, o) {
  const sleeve = o.sleeve || o.under;
  const thick = o.armThick || 1;
  b.mirror('upperArmL', 'upperArmR', (s) => xf(taper(G.cyl(0.058 * thick, 0.07 * thick, 0.28, 7), 1, 0.85), [0, -0.14, 0]), sleeve);
  b.mirror('lowerArmL', 'lowerArmR', (s) => xf(taper(G.cyl(0.042 * thick, 0.052 * thick, 0.25, 7), 0.8, 1), [0, -0.125, 0]), o.forearm || sleeve);
  if (o.kote) {
    b.mirror('lowerArmL', 'lowerArmR', (s) => xf(G.box(0.07 * thick, 0.2, 0.025), [s * 0.01, -0.12, 0.035 * thick]), o.kote, METAL);
    b.mirror('lowerArmL', 'lowerArmR', (s) => xf(G.cyl(0.052 * thick, 0.052 * thick, 0.02, 7), [0, -0.22, 0]), o.lace || o.kote);
  }
  b.mirror('handL', 'handR', (s) => xf(G.box(0.075 * thick, 0.09, 0.085 * thick), [0, -0.04, 0.01]), o.glove || o.skin);
  b.mirror('handL', 'handR', (s) => xf(G.box(0.025, 0.05, 0.03), [s * 0.045, -0.03, 0.04], [0, 0, s * 20]), o.glove || o.skin);
}

function legs(b, o) {
  const pants = o.pants;
  const bulk = o.legBulk || 1;
  if (o.legStyle === 'hakama') {
    b.mirror('upperLegL', 'upperLegR', (s) => xf(taper(G.cyl(0.1 * bulk, 0.12 * bulk, 0.46, 8), 1.25, 1), [s * 0.01, -0.21, 0]), pants);
    b.mirror('lowerLegL', 'lowerLegR', (s) => xf(taper(G.cyl(0.12 * bulk, 0.11 * bulk, 0.22, 8), 1.1, 1), [0, -0.08, 0]), pants);
    b.mirror('lowerLegL', 'lowerLegR', (s) => xf(G.cyl(0.05, 0.06, 0.22, 7), [0, -0.28, 0]), o.wrap || 0x2a2622);
  } else {
    b.mirror('upperLegL', 'upperLegR', (s) => xf(taper(G.cyl(0.07 * bulk, 0.085 * bulk, 0.44, 7), 1, 0.85), [0, -0.21, 0]), pants);
    b.mirror('lowerLegL', 'lowerLegR', (s) => xf(taper(G.cyl(0.05 * bulk, 0.068 * bulk, 0.4, 7), 0.8, 1), [0, -0.2, 0]), o.calf || pants);
    if (o.wraps) for (let i = 0; i < 4; i++) b.mirror('lowerLegL', 'lowerLegR', (s) => xf(G.cyl(0.066 * bulk, 0.066 * bulk, 0.018, 7), [0, -0.08 - i * 0.075, 0], [i * 4, 0, 0]), o.wraps);
  }
  if (o.suneate) {
    b.mirror('lowerLegL', 'lowerLegR', (s) => xf(bend(G.box(0.11, 0.26, 0.02, 4, 1, 1), 0.08), [0, -0.22, 0.055]), o.suneate, METAL);
    b.mirror('lowerLegL', 'lowerLegR', (s) => xf(G.box(0.11, 0.015, 0.03), [0, -0.1, 0.07]), o.lace || o.suneate);
  }
  if (o.haidate) {
    b.mirror('upperLegL', 'upperLegR', (s) => xf(bend(G.box(0.15, 0.2, 0.02, 4, 1, 1), 0.1), [0, -0.28, 0.08]), o.haidate, METAL);
  }
  // Tabi feet and straw sandals.
  b.mirror('footL', 'footR', (s) => xf(G.box(0.095, 0.07, 0.2), [0, -0.025, 0.045]), o.feet || 0x1d1b1a);
  b.mirror('footL', 'footR', (s) => xf(G.box(0.1, 0.07, 0.07), [0, 0.02, -0.01]), o.feet || 0x1d1b1a);
  if (o.sandals !== false) {
    b.mirror('footL', 'footR', (s) => xf(G.box(0.11, 0.022, 0.24), [0, -0.058, 0.045]), o.sandal || 0xb59a5e);
    b.mirror('footL', 'footR', (s) => xf(G.box(0.1, 0.012, 0.02), [0, -0.02, 0.1]), o.lace || 0x7a1a20);
  }
}

function capeBones(b, color, widths = [0.3, 0.34, 0.38], lens = [0.3, 0.3, 0.28], tattered = false, trim = null) {
  ['cape1', 'cape2', 'cape3'].forEach((bone, i) => {
    const w = widths[i], h = lens[i];
    b.add(bone, xf(G.box(w, h + 0.02, 0.018, 3, 1, 1), [0, -h / 2, 0]), color);
    if (trim) b.add(bone, xf(G.box(w + 0.01, 0.025, 0.022), [0, -h + 0.01, 0]), trim);
    if (tattered && i === 2) {
      for (let k = 0; k < 3; k++) b.add(bone, xf(G.box(w / 4, 0.09, 0.016), [(k - 1) * w * 0.32, -h - 0.04 - (k % 2) * 0.03, 0]), color);
    }
  });
}

function scarfTails(b, color, len = 1) {
  ['cape1', 'cape2', 'cape3'].forEach((bone, i) => {
    const h = 0.3 * len;
    b.add(bone, xf(G.box(0.08, h, 0.012), [0.05, -h / 2, 0], [0, 0, 3]), color);
    if (i < 2) b.add(bone, xf(G.box(0.07, h * 0.9, 0.012), [-0.05, -h / 2, 0.005], [0, 0, -4]), color);
  });
}

// ------------------------------------------------------------------ weapons (on the 'weapon' bone; blade along +Z)
const WEAPONS = {
  katana(b, o = {}) {
    const bone = o.bone || 'weapon';
    b.add(bone, xf(G.box(0.034, 0.04, 0.27), [0, 0, 0.02]), o.grip || 0x1a1614);
    for (let i = 0; i < 4; i++) b.add(bone, xf(G.box(0.037, 0.043, 0.014), [0, 0, -0.08 + i * 0.06]), o.wrap || 0x3b3430);
    b.add(bone, xf(G.cyl(0.05, 0.05, 0.014, 10), [0, 0, 0.16], [90, 0, 0]), o.guard || 0xb08d3a, METAL);
    b.add(bone, xf(G.box(0.022, 0.04, 0.03), [0, 0.002, 0.178]), o.guard || 0xb08d3a, METAL);
    const len = o.len || 0.78;
    b.add(bone, blade(len, o.width || 0.034, 0.009, o.curve ?? 0.05, 0.19), o.blade || 0xc9d1d9, METAL);
    if (o.edgeGlow) b.add(bone, xf(blade(len * 0.96, 0.008, 0.012, o.curve ?? 0.05, 0), [0, -0.016, 0.2]), o.edgeGlow, GLOW);
    b.add(bone, xf(G.cyl(0.024, 0.026, 0.02, 6), [0, 0, -0.115], [90, 0, 0]), o.guard || 0xb08d3a, METAL);
    return { tip: 0.19 + len, base: 0.22 };
  },
  ninjato(b, o = {}) {
    return WEAPONS.katana(b, { ...o, len: o.len || 0.6, curve: 0.006, guard: o.guard || 0x2b2b2e, width: 0.032 });
  },
  odachi(b, o = {}) {
    return WEAPONS.katana(b, { ...o, len: o.len || 1.25, width: 0.045, curve: 0.08 });
  },
  zanbato(b, o = {}) {
    const bone = 'weapon';
    b.add(bone, xf(G.box(0.05, 0.055, 0.5), [0, 0, -0.04]), 0x1c1715);
    for (let i = 0; i < 5; i++) b.add(bone, xf(G.box(0.054, 0.059, 0.018), [0, 0, -0.24 + i * 0.09]), 0x6b4a2c);
    b.add(bone, xf(G.box(0.07, 0.22, 0.05), [0, 0, 0.23]), 0x3e3a36, METAL);
    const g = new THREE.BoxGeometry(0.03, 0.26, 1.5, 1, 1, 6).toNonIndexed();
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const z = p.getZ(i) + 0.75, t = z / 1.5;
      let y = p.getY(i);
      if (t > 0.85 && y < 0) y += (t - 0.85) / 0.15 * 0.24;
      if (y < -0.08) p.setX(i, p.getX(i) * 0.3);
      p.setXYZ(i, p.getX(i), y - 0.04, z + 0.26);
    }
    g.deleteAttribute('uv'); g.computeVertexNormals();
    b.add(bone, g, o.blade || 0x8a8f96, METAL);
    b.add(bone, xf(G.box(0.034, 0.04, 1.3), [0, 0.07, 0.95]), 0x3a3634, METAL);
    if (o.edgeGlow) b.add(bone, xf(G.box(0.036, 0.02, 1.3), [0, -0.165, 0.95]), o.edgeGlow, GLOW);
    return { tip: 1.76, base: 0.4 };
  },
  kanabo(b, o = {}) {
    const bone = 'weapon';
    b.add(bone, xf(G.cyl(0.03, 0.03, 0.34, 6), [0, 0, 0], [90, 0, 0]), 0x2a1d14);
    b.add(bone, xf(G.cyl(0.045, 0.045, 0.04, 6), [0, 0, -0.17], [90, 0, 0]), 0x4a4440, METAL);
    b.add(bone, xf(G.cyl(0.09, 0.05, 0.85, 8), [0, 0, 0.6], [90, 0, 0]), o.club || 0x3a3632, METAL);
    const r = rng(3);
    for (let i = 0; i < 18; i++) {
      const a = (i % 6) / 6 * Math.PI * 2 + (i > 5 ? 0.5 : 0), z = 0.35 + Math.floor(i / 6) * 0.22 + r() * 0.05;
      const rad = 0.06 + (z - 0.2) * 0.035;
      b.add(bone, xf(G.cone(0.022, 0.05, 4), [Math.cos(a) * rad, Math.sin(a) * rad, z], [0, 0, (a / DEG) - 90]), 0x8d8a85, METAL);
    }
    return { tip: 1.05, base: 0.3 };
  },
  naginata(b, o = {}) {
    const bone = 'weapon';
    b.add(bone, xf(G.cyl(0.024, 0.024, 1.9, 6), [0, 0, 0.25], [90, 0, 0]), o.pole || 0x2c1a12);
    for (let i = 0; i < 6; i++) b.add(bone, xf(G.cyl(0.027, 0.027, 0.03, 6), [0, 0, -0.5 + i * 0.28], [90, 0, 0]), o.trim || 0xb69040, METAL);
    b.add(bone, xf(G.cyl(0.05, 0.05, 0.02, 8), [0, 0, 1.2], [90, 0, 0]), o.trim || 0xb69040, METAL);
    // Dragon head collar.
    b.add(bone, xf(G.box(0.07, 0.09, 0.12), [0, 0.02, 1.15]), o.trim || 0xb69040, METAL);
    b.add(bone, xf(G.cone(0.025, 0.12, 4), [0, 0.09, 1.12], [-50, 0, 0]), o.trim || 0xb69040, METAL);
    b.add(bone, blade(0.62, 0.06, 0.012, 0.12, 1.21, 0.2), o.blade || 0xc9d1d9, METAL);
    if (o.edgeGlow) b.add(bone, xf(blade(0.58, 0.012, 0.014, 0.12, 0, 0.2), [0, -0.03, 1.23]), o.edgeGlow, GLOW);
    b.add(bone, xf(G.cone(0.03, 0.08, 6), [0, 0, -0.72], [-90, 0, 0]), o.trim || 0xb69040, METAL);
    return { tip: 1.82, base: 0.9 };
  },
  none() { return { tip: 0.1, base: 0 }; },
};

function saya(b, color = 0x111013, cord = 0x8e1b24, len = 0.82) {
  // Scabbard through the belt on the left hip, angled back and down.
  b.add('hips', xf(G.box(0.036, 0.045, len), [0.17, 0.03, -0.08], [-16, 6, 0]), color);
  b.add('hips', xf(G.box(0.04, 0.05, 0.03), [0.17, 0.08, 0.26], [-16, 6, 0]), 0xb08d3a, METAL);
  b.add('hips', xf(G.box(0.045, 0.02, 0.06), [0.17, 0.05, 0.16], [-16, 6, 0]), cord);
  b.add('hips', xf(G.box(0.01, 0.12, 0.012), [0.19, -0.02, 0.15], [0, 0, 0]), cord);
}

// ------------------------------------------------------------------ helmets and masks
function kabuto(b, o) {
  const c = o.helmet || o.plate;
  b.add('head', xf(G.lathe([[0, 0.14], [0.06, 0.135], [0.1, 0.11], [0.122, 0.07], [0.128, 0.03], [0.12, 0.02]], 10), [0, 0.1, -0.005]), c, METAL);
  // Neck guard (shikoro): flared layered plates.
  for (let i = 0; i < 3; i++) {
    const r = 0.135 + i * 0.022;
    b.add('head', xf(G.cyl(r, r + 0.02, 0.05, 10, 1), [0, 0.1 - i * 0.045, -0.025], [0, 0, 0], [1, 1, 1]), i % 2 ? o.lace || c : c, METAL);
  }
  // Fukigaeshi (turned-back wings at the sides).
  b.mirror('head', 'head', (s) => xf(G.box(0.07, 0.07, 0.02), [s * 0.14, 0.1, 0.05], [0, s * 40, s * 10]), c, METAL);
  // Visor.
  b.add('head', xf(bend(G.box(0.22, 0.025, 0.03, 5, 1, 1), 0.12), [0, 0.15, 0.09], [-20, 0, 0]), c, METAL);
}

function crest(b, kind, color) {
  if (kind === 'crescent') {
    const pts = [];
    for (let i = 0; i <= 10; i++) { const a = Math.PI * (0.1 + 0.8 * i / 10); pts.push([Math.cos(a) * 0.2, Math.sin(a) * 0.14]); }
    for (let i = 10; i >= 0; i--) { const a = Math.PI * (0.1 + 0.8 * i / 10); pts.push([Math.cos(a) * 0.15, Math.sin(a) * 0.08 + 0.02]); }
    b.add('head', xf(G.extrude(pts, 0.012), [0, 0.18, 0.1], [-10, 0, 0]), color, METAL);
  } else if (kind === 'kuwagata') {
    b.mirror('head', 'head', (s) => xf(taper(G.box(0.03, 0.26, 0.012, 1, 4, 1), 1, 0.35), [s * 0.07, 0.31, 0.1], [-8, 0, s * -22]), color, METAL);
  } else if (kind === 'horns') {
    b.mirror('head', 'head', (s) => xf(taper(G.cyl(0.035, 0.035, 0.3, 6, 4), 1, 0.1), [s * 0.13, 0.27, 0.03], [-10, 0, s * -40]), color, METAL);
  } else if (kind === 'oni') {
    // Lord Akuma: huge sweeping crescent plus demon horns.
    const pts = [];
    for (let i = 0; i <= 14; i++) { const a = Math.PI * (0.02 + 0.96 * i / 14); pts.push([Math.cos(a) * 0.42, Math.sin(a) * 0.34]); }
    for (let i = 14; i >= 0; i--) { const a = Math.PI * (0.02 + 0.96 * i / 14); pts.push([Math.cos(a) * 0.36, Math.sin(a) * 0.24 + 0.03]); }
    b.add('head', xf(G.extrude(pts, 0.014), [0, 0.12, 0.08], [-12, 0, 0]), color, METAL);
    b.mirror('head', 'head', (s) => xf(taper(G.cyl(0.04, 0.04, 0.22, 6, 4), 1, 0.05), [s * 0.08, 0.27, 0.02], [-20, 0, s * -20]), 0x5c0a10, METAL);
    b.add('head', xf(G.cyl(0.05, 0.05, 0.02, 8), [0, 0.2, 0.12], [80, 0, 0]), 0xc9a44a, METAL);
  } else if (kind === 'dragon') {
    // Dragon head crest with branching horns and whiskers.
    b.add('head', xf(G.box(0.08, 0.06, 0.16), [0, 0.27, 0.1], [-20, 0, 0]), color, METAL);
    b.add('head', xf(G.cone(0.04, 0.1, 5), [0, 0.3, 0.2], [70, 0, 0]), color, METAL);
    b.mirror('head', 'head', (s) => xf(taper(G.cyl(0.025, 0.025, 0.26, 5, 3), 1, 0.1), [s * 0.06, 0.38, 0.02], [-40, 0, s * -20]), color, METAL);
    b.mirror('head', 'head', (s) => xf(taper(G.cyl(0.018, 0.018, 0.12, 5, 2), 1, 0.1), [s * 0.1, 0.4, 0.05], [-10, 0, s * -60]), color, METAL);
    b.mirror('head', 'head', (s) => xf(G.box(0.008, 0.008, 0.22), [s * 0.05, 0.25, 0.25], [20, s * 30, 0]), 0xe8d27a, GLOW);
    b.mirror('head', 'head', (s) => xf(G.box(0.02, 0.014, 0.01), [s * 0.025, 0.29, 0.18]), 0x7cf0c4, GLOW);
  }
}

function menpo(b, color, style = 'half', o = {}) {
  if (style === 'half') {
    b.add('head', xf(bend(G.box(0.17, 0.08, 0.025, 5, 1, 1), 0.1), [0, 0.06, 0.09]), color, METAL);
    b.add('head', xf(G.box(0.04, 0.05, 0.04), [0, 0.09, 0.115], [20, 0, 0]), color, METAL);
    if (o.mustache) b.mirror('head', 'head', (s) => xf(G.box(0.06, 0.012, 0.012), [s * 0.035, 0.075, 0.118], [0, 0, s * 18]), o.mustache);
  } else if (style === 'cloth') {
    b.add('head', xf(bend(G.box(0.19, 0.09, 0.02, 5, 1, 1), 0.1), [0, 0.07, 0.09]), color);
  } else if (style === 'oni') {
    b.add('head', xf(bend(G.box(0.2, 0.2, 0.03, 6, 2, 1), 0.11), [0, 0.1, 0.1]), color, METAL);
    b.add('head', xf(G.box(0.05, 0.06, 0.05), [0, 0.1, 0.13], [20, 0, 0]), color, METAL);
    b.mirror('head', 'head', (s) => xf(G.cone(0.012, 0.05, 4), [s * 0.04, 0.04, 0.12], [180, 0, 0]), 0xe8e2d2);
    b.mirror('head', 'head', (s) => xf(G.box(0.05, 0.02, 0.012), [s * 0.045, 0.15, 0.125], [0, 0, s * 20]), o.eye || 0xff2a1a, GLOW);
    b.mirror('head', 'head', (s) => xf(G.box(0.06, 0.012, 0.03), [s * 0.05, 0.172, 0.122], [0, 0, s * -24]), 0x0f0d0e, METAL);
  } else if (style === 'porcelain') {
    b.add('head', xf(G.sph(0.11, 8, 6), [0, 0.12, 0.025], [0, 0, 0], [0.9, 1.1, 0.95]), 0xe9e4da);
    b.mirror('head', 'head', (s) => xf(G.box(0.045, 0.012, 0.01), [s * 0.042, 0.13, 0.125], [0, 0, s * 10]), o.eye || 0xb06cff, GLOW);
    b.mirror('head', 'head', (s) => xf(G.box(0.012, 0.09, 0.01), [s * 0.05, 0.08, 0.115], [0, 0, s * 8]), 0xa3182a);
    b.add('head', xf(G.box(0.08, 0.01, 0.01), [0, 0.055, 0.118]), 0x2a2224);
  } else if (style === 'tusks') {
    b.add('head', xf(bend(G.box(0.19, 0.12, 0.03, 5, 1, 1), 0.1), [0, 0.07, 0.1]), color, METAL);
    b.mirror('head', 'head', (s) => xf(G.cone(0.018, 0.09, 5), [s * 0.06, 0.09, 0.12], [-30, 0, s * 20]), 0xe6dccb);
    b.mirror('head', 'head', (s) => xf(G.box(0.045, 0.016, 0.01), [s * 0.042, 0.135, 0.11]), o.eye || 0xff8a20, GLOW);
  }
}

function hood(b, color) {
  b.add('head', xf(G.sph(0.125, 8, 6), [0, 0.135, -0.01], [0, 0, 0], [0.98, 1.06, 1.06]), color);
  b.add('head', xf(G.box(0.18, 0.04, 0.02), [0, 0.2, 0.1]), color);
  b.add('head', xf(G.cyl(0.11, 0.14, 0.1, 8), [0, -0.01, -0.02]), color);
}

function jingasa(b, color, mon = 0xe8e2d2) {
  b.add('head', xf(G.cone(0.3, 0.13, 12), [0, 0.27, 0]), color, METAL);
  b.add('head', xf(G.cyl(0.302, 0.302, 0.012, 12), [0, 0.205, 0]), color, METAL);
  b.add('head', xf(G.cyl(0.045, 0.045, 0.01, 8), [0, 0.29, 0.13], [-62, 0, 0]), mon);
  b.mirror('head', 'head', (s) => xf(G.box(0.008, 0.16, 0.008), [s * 0.09, 0.08, 0.04], [0, 0, s * -6]), 0x2a2622);
}

function sashimono(b, pole = 0x3a2a1e, flag = 0x4a2a5e, mon = 0xe8e2d2) {
  b.add('chest', xf(G.cyl(0.012, 0.012, 1.1, 5), [0, 0.6, -0.17]), pole);
  b.add('chest', xf(G.box(0.26, 0.46, 0.01), [0.14, 0.9, -0.17]), flag);
  b.add('chest', xf(G.cyl(0.07, 0.07, 0.012, 10), [0.14, 0.92, -0.162], [90, 0, 0]), mon);
  b.add('chest', xf(G.box(0.3, 0.012, 0.012), [0.14, 1.13, -0.17]), pole);
}

// ------------------------------------------------------------------ character designs
const DESIGNS = {
  hiroshi(b, opts = {}) {
    const wear = opts.wear || 0;
    const fade = (hex, amt) => new THREE.Color(hex).lerp(new THREE.Color(0x6b6259), amt).getHex();
    const o = {
      skin: 0xc99872, skinDark: 0xb58460, hair: 0x15110f, hairStyle: 'ponytail', tie: 0x9a1b26,
      under: fade(0x2a2320, wear * 0.06), sleeve: 0x26201d, plate: fade(0x2b2b30, wear * 0.12), lace: fade(0xa3182a, wear * 0.15),
      trim: 0x3d3c40, pants: 0x232226, kote: 0x34343a, suneate: 0x303036, legStyle: 'hakama', wrap: 0x2b2420, glove: 0x2a211b,
    };
    torso(b, o); kimonoCollar(b, 0x9a1b26); armor(b, o); sode(b, o, 1, wear >= 3); kusazuri(b, o, 0.22);
    obi(b, 0x9a1b26); arms(b, o); legs(b, o); head(b, o); hair(b, o); hachimaki(b, 0xa3182a, wear >= 2 ? 0.7 : 1);
    // Distinctive face: scar over the left eye and stubble.
    b.add('head', xf(G.box(0.008, 0.07, 0.008), [0.045, 0.125, 0.105], [0, 0, -16]), 0x8a4a3c);
    b.add('head', xf(bend(G.box(0.13, 0.05, 0.01, 4, 1, 1), 0.1), [0, 0.045, 0.085]), 0x3a2c24);
    // Weathering: scratches on the plates, bandages, a torn scarf.
    if (wear >= 1) b.add('lowerArmL', xf(G.cyl(0.056, 0.056, 0.08, 7), [0, -0.06, 0]), 0xd8cdb4);
    if (wear >= 2) {
      b.add('chest', xf(G.box(0.006, 0.12, 0.006), [0.06, 0.14, 0.128], [0, 0, 30]), 0x8b8a86, METAL);
      b.add('chest', xf(G.box(0.006, 0.09, 0.006), [-0.08, 0.2, 0.124], [0, 0, -20]), 0x8b8a86, METAL);
      b.add('head', xf(G.box(0.06, 0.025, 0.01), [-0.05, 0.19, 0.1], [0, 0, 20]), 0xd8cdb4);
    }
    scarfTails(b, 0x9a1b26, wear >= 3 ? 0.75 : 1);
    saya(b);
    return { weapon: WEAPONS.katana(b, { guard: 0xb08d3a, wrap: 0x8a1a24 }) };
  },

  samurai(b) {
    const o = { skin: 0xc0906a, hair: 0x15110f, hairStyle: 'topknot', under: 0x3d2547, plate: 0x6b3a22, lace: 0x4a2a5e, trim: 0x4a2a1a, pants: 0x3a3230, legStyle: 'hakama', kote: 0x3a2a20, suneate: 0x5c341f, sleeve: 0x3d2547 };
    torso(b, o); armor(b, o); sode(b, o, 0.9); kusazuri(b, o, 0.2); obi(b, 0x2a1f2e, false); arms(b, o); legs(b, o); head(b, o); hair(b, o);
    jingasa(b, 0x2e1f17, 0xd8cfc0); menpo(b, 0x2a2422, 'cloth'); sashimono(b);
    return { weapon: WEAPONS.katana(b, { guard: 0x3a3632, wrap: 0x3d2547 }) };
  },

  ninja(b) {
    const o = { skin: 0xc0906a, hairStyle: 'none', under: 0x1d2030, sleeve: 0x1d2030, pants: 0x1d2030, legStyle: 'tight', wraps: 0x3c3f52, glove: 0x15161f, feet: 0x15161f, bulk: 0.92, kote: 0x2c2e3c, sandals: false, armThick: 0.9 };
    torso(b, o); arms(b, o); legs(b, o); head(b, { ...o, hair: 0x101018 }); hood(b, 0x1a1c2a);
    b.add('head', xf(bend(G.box(0.2, 0.1, 0.02, 5, 1, 1), 0.1), [0, 0.06, 0.092]), 0x1a1c2a);
    obi(b, 0x4a2a5e, true, 0.92);
    b.mirror('chest', 'chest', (s) => xf(G.box(0.05, 0.4, 0.02), [s * 0.05, 0.15, 0.12], [0, 0, s * 30]), 0x2c2e3c);
    scarfTails(b, 0x4a2a5e, 0.8);
    // Kunai pouch and a short blade on the back.
    b.add('spine', xf(G.box(0.08, 0.08, 0.05), [-0.12, -0.04, 0.08]), 0x2c2e3c);
    b.add('chest', xf(G.box(0.03, 0.5, 0.03), [0.05, 0.12, -0.14], [0, 0, 40]), 0x0f0f14);
    b.add('offhand', xf(G.box(0.012, 0.03, 0.16), [0, 0, 0.1]), 0xb8bec6, METAL);
    return { weapon: WEAPONS.ninjato(b, { wrap: 0x2c2e3c }) };
  },

  heavy(b) {
    const o = { skin: 0xb88660, hair: 0x15110f, hairStyle: 'none', under: 0x2c2430, plate: 0x3a3d42, lace: 0x5a2a6e, trim: 0x2a2c30, pants: 0x2e2a2a, legStyle: 'hakama', kote: 0x3a3d42, suneate: 0x3a3d42, haidate: 0x3a3d42, bulk: 1.22, legBulk: 1.18, armThick: 1.25, sleeve: 0x2c2430 };
    torso(b, o); armor(b, o); sode(b, o, 1.3); kusazuri(b, o, 0.28); obi(b, 0x1a1a1e, false, 1.2); arms(b, o); legs(b, o); head(b, o);
    kabuto(b, { ...o, helmet: 0x34373c }); crest(b, 'crescent', 0xb89a4a); menpo(b, 0x5a2a24, 'half', { mustache: 0xd8d0c0 });
    return { weapon: WEAPONS.kanabo(b) };
  },

  sumo(b) {
    const o = { skin: 0xc98d63, skinDark: 0xb07a52, hair: 0x15110f, hairStyle: 'topknot', bulk: 1.55, legBulk: 1.45, armThick: 1.7, legStyle: 'tight', pants: 0xc98d63, calf: 0xc98d63, sandals: false, feet: 0xc98d63, glove: 0xc98d63 };
    o.under = o.skin; o.sleeve = o.skin;
    torso(b, o);
    // Big belly and chest.
    b.add('spine', xf(G.sph(0.25, 10, 8), [0, 0.06, 0.06], [0, 0, 0], [1, 0.95, 0.9]), o.skin);
    b.add('chest', xf(G.sph(0.24, 10, 7), [0, 0.12, 0.02], [0, 0, 0], [1.08, 0.85, 0.85]), o.skin);
    b.mirror('chest', 'chest', (s) => xf(G.sph(0.11, 7, 5), [s * 0.2, 0.26, 0], [0, 0, 0], [1, 0.8, 1]), o.skin);
    arms(b, o); legs(b, o); head(b, o); hair(b, o);
    // Mawashi belt with hanging sagari strands.
    b.add('hips', xf(G.cyl(0.27, 0.25, 0.16, 12), [0, 0.0, 0.02], [0, 0, 0], [1, 1, 0.85]), 0x1d1a24);
    b.add('hips', xf(G.box(0.12, 0.2, 0.06), [0, -0.12, 0.17]), 0x1d1a24);
    for (let i = 0; i < 7; i++) b.add('hips', xf(G.box(0.018, 0.2, 0.01), [-0.12 + i * 0.04, -0.12, 0.22]), 0x5a2a6e);
    b.add('head', xf(G.cyl(0.118, 0.118, 0.03, 10), [0, 0.16, -0.01], [0, 0, 0], [0.96, 1, 1.06]), 0x5a2a6e);
    return { weapon: WEAPONS.none(b) };
  },

  elite(b) {
    const o = { skin: 0xc0906a, hair: 0x15110f, hairStyle: 'none', under: 0x1e1622, plate: 0x16151a, lace: 0x6a1f52, trim: 0xc9a44a, pants: 0x1c181e, legStyle: 'hakama', kote: 0x1d1c22, suneate: 0x1d1c22, haidate: 0x1d1c22, bulk: 1.05, sleeve: 0x2a1e2e };
    torso(b, o); armor(b, o); sode(b, o, 1.05); kusazuri(b, o, 0.24); obi(b, 0x6a1f52, false); arms(b, o); legs(b, o); head(b, o);
    kabuto(b, { ...o, helmet: 0x18171c }); crest(b, 'kuwagata', 0xc9a44a); menpo(b, 0x7a1620, 'half', { mustache: 0x15110f });
    capeBones(b, 0x2c1530, [0.3, 0.32, 0.34], [0.26, 0.26, 0.22], false, 0xc9a44a);
    saya(b, 0x16151a, 0xc9a44a);
    return { weapon: WEAPONS.katana(b, { guard: 0xc9a44a, wrap: 0x6a1f52 }) };
  },

  villager(b, opts = {}) {
    const r = rng(opts.seed || 1);
    const kimono = r.pick([0x4b5a6e, 0x6e5a44, 0x5a6b4e, 0x7a4e4e, 0x5e5470]);
    const o = { skin: 0xc99a74, hair: 0x1a1512, hairStyle: r() < 0.5 ? 'topknot' : 'ponytail', tie: 0x3a2a20, under: kimono, sleeve: kimono, pants: 0x3a342e, legStyle: r() < 0.5 ? 'hakama' : 'tight', calf: 0xc99a74, feet: 0x3a342e };
    torso(b, o); kimonoCollar(b, 0xd8cfc0); obi(b, 0x2a2420); arms(b, o); legs(b, o); head(b, o); hair(b, o);
    if (r() < 0.5) b.add('head', xf(G.cone(0.26, 0.12, 10), [0, 0.27, 0]), 0xb59a5e);
    return { weapon: WEAPONS.none(b) };
  },

  shadow_assassin(b) {
    const o = { skin: 0xd8d0c4, hairStyle: 'none', under: 0x121218, sleeve: 0x121218, pants: 0x121218, legStyle: 'tight', wraps: 0x3a2a4e, glove: 0x0c0c10, feet: 0x0c0c10, bulk: 0.95, kote: 0x23232c, sandals: false, noEyes: true, mouth: false };
    torso(b, o); arms(b, o); legs(b, o); head(b, o); hood(b, 0x101014); menpo(b, 0, 'porcelain', { eye: 0xb06cff });
    b.mirror('upperArmL', 'upperArmR', (s) => xf(G.box(0.1, 0.12, 0.12), [s * 0.04, -0.02, 0]), 0x23232c, METAL);
    obi(b, 0x3a2a4e, true, 0.95);
    b.mirror('chest', 'chest', (s) => xf(G.box(0.04, 0.42, 0.02), [s * 0.04, 0.14, 0.12], [0, 0, s * 32]), 0x3a2a4e);
    capeBones(b, 0x0d0d12, [0.12, 0.14, 0.16], [0.36, 0.36, 0.34], true);
    b.add('offhand', xf(blade(0.4, 0.03, 0.008, 0.01, 0.12), [0, 0, 0]), 0xb8bec6, METAL);
    b.add('offhand', xf(G.box(0.03, 0.035, 0.16), [0, 0, 0.03]), 0x15151a);
    return { weapon: WEAPONS.ninjato(b, { wrap: 0x3a2a4e, edgeGlow: 0x9a5cff }) };
  },

  iron_warlord(b) {
    const o = { skin: 0xb88660, hairStyle: 'none', under: 0x2a2420, plate: 0x4b4f55, lace: 0x7a4a2a, trim: 0x2e3034, pants: 0x2a2624, legStyle: 'hakama', kote: 0x4b4f55, suneate: 0x4b4f55, haidate: 0x4b4f55, bulk: 1.3, legBulk: 1.25, armThick: 1.35, sleeve: 0x2a2420, noEyes: true };
    torso(b, o); armor(b, o); sode(b, o, 1.5); kusazuri(b, o, 0.3); obi(b, 0x1c1a18, false, 1.25); arms(b, o); legs(b, o); head(b, o);
    kabuto(b, { ...o, helmet: 0x3e4247 }); crest(b, 'horns', 0x6d6a66); menpo(b, 0x3a3d42, 'tusks', { eye: 0xff8a20 });
    // Rivets and a rust-streaked chest plate.
    for (let i = 0; i < 5; i++) b.add('chest', xf(G.sph(0.012, 4, 3), [-0.12 + i * 0.06, 0.26, 0.14]), 0x8a8d92, METAL);
    b.add('chest', xf(G.box(0.08, 0.2, 0.01), [0.05, 0.12, 0.138]), 0x7a4a2a, METAL);
    capeBones(b, 0x3a2418, [0.4, 0.44, 0.48], [0.3, 0.3, 0.26], true);
    return { weapon: WEAPONS.zanbato(b) };
  },

  crimson_blade(b) {
    const o = { skin: 0xd3a27c, skinDark: 0xbd8c66, hair: 0xe8e2d8, hairStyle: 'long', tie: 0x15110f, under: 0x16121a, plate: 0x9c1c24, lace: 0x16121a, trim: 0xc9a44a, pants: 0x16121a, legStyle: 'hakama', kote: 0x7c141c, suneate: 0x7c141c, sleeve: 0x16121a };
    torso(b, o); kimonoCollar(b, 0xe8e2d8); armor(b, o); sode(b, o, 0.95); kusazuri(b, o, 0.22); obi(b, 0x15110f); arms(b, o); legs(b, o); head(b, o); hair(b, o);
    menpo(b, 0x16121a, 'half', {});
    b.mirror('head', 'head', (s) => xf(G.box(0.03, 0.012, 0.01), [s * 0.04, 0.128, 0.102]), 0xff3030, GLOW);
    capeBones(b, 0xa3182a, [0.26, 0.3, 0.34], [0.34, 0.34, 0.32], true, 0x15110f);
    saya(b, 0x7c141c, 0xc9a44a);
    return { weapon: WEAPONS.katana(b, { guard: 0x15110f, wrap: 0xa3182a, blade: 0xd8c8c8, edgeGlow: 0xff2a2a }) };
  },

  dragon_general(b) {
    const o = { skin: 0xc0906a, hairStyle: 'none', under: 0x14281f, plate: 0x2f6b4f, lace: 0xc9a447, trim: 0xc9a447, pants: 0x1b2a22, legStyle: 'hakama', kote: 0x2f6b4f, suneate: 0x2f6b4f, haidate: 0x2f6b4f, bulk: 1.18, legBulk: 1.12, armThick: 1.2, sleeve: 0x14281f };
    torso(b, o); armor(b, o); sode(b, o, 1.25); kusazuri(b, o, 0.28); obi(b, 0xc9a447, true, 1.15); arms(b, o); legs(b, o); head(b, o);
    // Dragon scale rows over the cuirass.
    for (let row = 0; row < 4; row++) for (let i = 0; i < 6; i++) {
      b.add('chest', xf(G.cone(0.03, 0.05, 4), [-0.13 + i * 0.052 + (row % 2) * 0.026, 0.05 + row * 0.065, 0.135], [100, 0, 0]), row % 2 ? 0x3c8a64 : 0x2f6b4f, METAL);
    }
    // Claw spikes on the shoulders.
    b.mirror('upperArmL', 'upperArmR', (s) => xf(G.cone(0.035, 0.18, 5), [s * 0.13, 0.08, 0], [0, 0, s * -60]), 0xc9a447, METAL);
    b.mirror('upperArmL', 'upperArmR', (s) => xf(G.cone(0.03, 0.14, 5), [s * 0.12, 0.04, 0.06], [30, 0, s * -70]), 0xc9a447, METAL);
    kabuto(b, { ...o, helmet: 0x2a5c44 }); crest(b, 'dragon', 0xc9a447); menpo(b, 0xc9a447, 'half', { mustache: 0xe8e2d2 });
    capeBones(b, 0x1b3a2c, [0.36, 0.4, 0.44], [0.32, 0.32, 0.3], false, 0xc9a447);
    return { weapon: WEAPONS.naginata(b, { edgeGlow: 0x7cf0c4 }) };
  },

  lord_akuma(b) {
    const o = { skin: 0xb88660, hairStyle: 'none', under: 0x120f12, plate: 0x121114, lace: 0x6e0f17, trim: 0x8c1420, pants: 0x161214, legStyle: 'hakama', kote: 0x121114, suneate: 0x121114, haidate: 0x121114, bulk: 1.16, legBulk: 1.1, armThick: 1.15, sleeve: 0x1e1418, noEyes: true };
    torso(b, o); armor(b, o); sode(b, o, 1.35); kusazuri(b, o, 0.3); obi(b, 0x6e0f17, false, 1.12); arms(b, o); legs(b, o); head(b, o);
    kabuto(b, { ...o, helmet: 0x0f0e11 }); crest(b, 'oni', 0xc9a44a); menpo(b, 0x5c0a10, 'oni', { eye: 0xff2a1a });
    // Glowing seams that flare in the second phase.
    b.add('chest', xf(G.box(0.012, 0.22, 0.012), [0, 0.14, 0.14]), 0xff2a1a, GLOW);
    b.mirror('chest', 'chest', (s) => xf(G.box(0.15, 0.01, 0.012), [s * 0.07, 0.24, 0.135], [0, 0, s * -20]), 0xff2a1a, GLOW);
    b.mirror('upperArmL', 'upperArmR', (s) => xf(G.cone(0.03, 0.16, 5), [s * 0.14, 0.06, -0.02], [0, 0, s * -70]), 0x2a2228, METAL);
    capeBones(b, 0x4a0a10, [0.44, 0.5, 0.56], [0.38, 0.38, 0.36], true, 0x1a0a0c);
    b.add('offhand', xf(blade(0.7, 0.036, 0.01, 0.04, 0.18), [0, 0, 0]), 0x2a2228, METAL);
    b.add('offhand', xf(blade(0.68, 0.008, 0.012, 0.04, 0.19), [0, -0.016, 0]), 0xff2a1a, GLOW);
    b.add('offhand', xf(G.box(0.034, 0.04, 0.25), [0, 0, 0.03]), 0x15110f);
    return { weapon: WEAPONS.odachi(b, { blade: 0x2a2228, edgeGlow: 0xff2a1a, guard: 0x8c1420, wrap: 0x6e0f17 }) };
  },
};

// Per-type rig tweaks and stats used by the game.
export const CHARACTER_INFO = {
  hiroshi: { scale: 1, radius: 0.42 },
  samurai: { scale: 1, radius: 0.42 },
  ninja: { scale: 0.97, radius: 0.38 },
  heavy: { scale: 1.12, radius: 0.55, offsets: { upperArmL: [0.29, 0.26, 0], upperArmR: [-0.29, 0.26, 0], upperLegL: [0.12, -0.06, 0], upperLegR: [-0.12, -0.06, 0] } },
  sumo: { scale: 1.22, radius: 0.7, offsets: { upperArmL: [0.36, 0.24, 0], upperArmR: [-0.36, 0.24, 0], upperLegL: [0.15, -0.06, 0], upperLegR: [-0.15, -0.06, 0] } },
  elite: { scale: 1.04, radius: 0.45 },
  villager: { scale: 0.96, radius: 0.38 },
  shadow_assassin: { scale: 1.06, radius: 0.45 },
  iron_warlord: { scale: 1.5, radius: 0.85, offsets: { upperArmL: [0.31, 0.26, 0], upperArmR: [-0.31, 0.26, 0], upperLegL: [0.13, -0.06, 0], upperLegR: [-0.13, -0.06, 0] } },
  crimson_blade: { scale: 1.06, radius: 0.46 },
  dragon_general: { scale: 1.28, radius: 0.7, offsets: { upperArmL: [0.28, 0.26, 0], upperArmR: [-0.28, 0.26, 0], upperLegL: [0.12, -0.06, 0], upperLegR: [-0.12, -0.06, 0] } },
  lord_akuma: { scale: 1.34, radius: 0.72, offsets: { upperArmL: [0.28, 0.26, 0], upperArmR: [-0.28, 0.26, 0], upperLegL: [0.12, -0.06, 0], upperLegR: [-0.12, -0.06, 0] } },
};

// ------------------------------------------------------------------ materials
function injectCharacterShading(mat, uniforms) {
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uFlash = uniforms.flash;
    shader.uniforms.uRim = uniforms.rim;
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uFlash;\nuniform vec3 uRim;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        {
          vec3 vdir = normalize(vViewPosition);
          float fres = pow(1.0 - clamp(dot(normal, vdir), 0.0, 1.0), 3.0);
          totalEmissiveRadiance += uRim * fres + uFlash;
        }`);
  };
  mat.customProgramCacheKey = () => 'tls-character';
}

function makeMaterials(rimColor) {
  const uniforms = { flash: { value: new THREE.Color(0, 0, 0) }, rim: { value: new THREE.Color(rimColor ?? 0x334455).multiplyScalar(0.6) } };
  const matte = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.84, metalness: 0.0 });
  const metal = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.36, metalness: 0.62, envMapIntensity: 1.2 });
  const glow = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  glow.color.setScalar(2.4);
  injectCharacterShading(matte, uniforms);
  injectCharacterShading(metal, uniforms);
  return { list: [matte, metal, glow], uniforms };
}

// ------------------------------------------------------------------ cache and instancing
const cache = new Map();
const glbCache = new Map();
let manifest = {};
let clips = null;

const _inverses = new Map();
function inversesFor(offsets) {
  const key = JSON.stringify(offsets || {});
  if (_inverses.has(key)) return _inverses.get(key);
  const world = boneWorld(offsets || {});
  const inv = BONES.map(([name]) => new THREE.Matrix4().makeTranslation(-world.get(name).x, -world.get(name).y, -world.get(name).z));
  _inverses.set(key, inv);
  return inv;
}

function buildDef(type, opts = {}) {
  const key = `${type}:${opts.wear || 0}:${opts.seed || 0}`;
  if (cache.has(key)) return cache.get(key);
  const info = CHARACTER_INFO[type] || CHARACTER_INFO.samurai;
  const b = new Builder(info.offsets || {}, 11 + (opts.seed || 0));
  const design = DESIGNS[type] || DESIGNS.samurai;
  const out = design(b, opts) || {};
  const def = { type, geometry: b.build(), offsets: info.offsets || {}, scale: info.scale, weapon: out.weapon || { tip: 0.9, base: 0.2 } };
  cache.set(key, def);
  return def;
}

export class CharacterModel {
  constructor(type, opts = {}) {
    this.type = type;
    clips = clips || clipLibrary();
    // Hiroshi's battle-worn stages are separate GLBs ("hiroshi@1" ... "hiroshi@3").
    const glb = (opts.wear && glbCache.get(`${type}@${opts.wear}`)) || glbCache.get(type);
    this.root = new THREE.Group();
    this.root.name = `char-${type}`;
    if (glb) this._fromGLB(glb, opts);
    else this._fromProcedural(buildDef(type, opts), opts);
    this.mixer = new THREE.AnimationMixer(this.animRoot);
    this.actions = new Map();
    this.current = null;
    this.currentName = '';
    this.mixer.addEventListener('finished', (e) => { if (this.onFinished) this.onFinished(e.action.getClip().name); });
    // Secondary motion state for capes and scarves.
    this.capeSwing = 0;
    this.capeLift = 0;
  }

  _fromProcedural(def, opts) {
    const bones = BONES.map(([name, , off]) => {
      const bone = new THREE.Bone();
      bone.name = name;
      const o = def.offsets[name] || off;
      bone.position.set(o[0], o[1], o[2]);
      return bone;
    });
    BONES.forEach(([name, parent], i) => { if (parent) bones[BONES.findIndex((b) => b[0] === parent)].add(bones[i]); });
    const { list, uniforms } = makeMaterials(opts.rim);
    const mesh = new THREE.SkinnedMesh(def.geometry, list);
    mesh.add(bones[0]);
    mesh.updateMatrixWorld(true);
    const skeleton = new THREE.Skeleton(bones, inversesFor(def.offsets).map((m) => m.clone()));
    mesh.bind(skeleton, new THREE.Matrix4());
    mesh.castShadow = true;
    mesh.receiveShadow = false;
    mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 1.8);
    this.root.add(mesh);
    this.root.scale.setScalar(def.scale);
    this.mesh = mesh;
    this.animRoot = mesh;
    this.materials = list;
    this.uniforms = uniforms;
    this.bones = Object.fromEntries(bones.map((b) => [b.name, b]));
    this._addWeaponMarkers(def.weapon);
  }

  // A model exported from Blender (blender/pipeline). Same bone and clip names as the built-in
  // rig, so gameplay code, procedural cape motion and fallback clips all keep working.
  _fromGLB(gltf, opts = {}) {
    const scene = SkeletonUtils.clone(gltf.scene);
    const uniforms = { flash: { value: new THREE.Color() }, rim: { value: new THREE.Color(opts.rim ?? 0x334455).multiplyScalar(0.6) } };
    this.materials = [];
    this.skinned = [];
    scene.traverse((o) => {
      if (!o.isMesh) return;
      o.castShadow = true;
      o.receiveShadow = false;
      o.frustumCulled = false;
      if (o.isSkinnedMesh) this.skinned.push(o);
      const ms = Array.isArray(o.material) ? o.material : [o.material];
      const cloned = ms.map((m) => {
        const c = m.clone();
        if (c.isMeshStandardMaterial) {
          c.envMapIntensity = c.metalness > 0.3 ? 1.2 : 1;
          injectCharacterShading(c, uniforms);
        }
        this.materials.push(c);
        return c;
      });
      o.material = Array.isArray(o.material) ? cloned : cloned[0];
    });
    this.root.add(scene);
    this.mesh = this.skinned[0] || scene;
    this.animRoot = scene;
    this.uniforms = uniforms;
    this.bones = {};
    scene.traverse((o) => { if (o.isBone) this.bones[o.name] = o; });
    this.glbClips = new Map(gltf.animations.map((c) => [c.name, c]));
    // Sword trail markers come from the character's weapon design.
    this._addWeaponMarkers(buildDef(this.type, {}).weapon);
  }

  _addWeaponMarkers(w) {
    const wb = this.bones.weapon || this.bones.handR;
    this.weaponTip = new THREE.Object3D();
    this.weaponBase = new THREE.Object3D();
    this.weaponTip.position.set(0, 0, w.tip);
    this.weaponBase.position.set(0, 0, w.base);
    if (wb) { wb.add(this.weaponTip); wb.add(this.weaponBase); }
    if (this.bones.offhand) this.bones.offhand.scale.setScalar(0.0001);
  }

  showOffhand(on) {
    if (this.bones.offhand) this.bones.offhand.scale.setScalar(on ? 1 : 0.0001);
  }

  action(name) {
    let a = this.actions.get(name);
    if (a) return a;
    const clip = (this.glbClips && this.glbClips.get(name)) || sharedClips.get(name) || clips[name];
    if (!clip) return null;
    a = this.mixer.clipAction(clip);
    if (!LOOPING.has(name)) { a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; }
    this.actions.set(name, a);
    return a;
  }

  // Cross-fade to a clip. Re-playing the current one-shot clip restarts it when restart is set.
  play(name, { fade = 0.15, speed = 1, restart = false } = {}) {
    const next = this.action(name);
    if (!next) return null;
    const prev = this.current;
    if (prev === next && !restart) { next.timeScale = speed; return next; }
    next.reset();
    next.timeScale = speed;
    next.enabled = true;
    next.setEffectiveWeight(1);
    if (prev && prev !== next && fade > 0) {
      next.play();
      prev.crossFadeTo(next, fade, false);
    } else {
      if (prev && prev !== next) prev.stop();
      next.play();
    }
    this.current = next;
    this.currentName = name;
    return next;
  }

  // Normalised progress (0..1) and time of the current clip.
  get time() { return this.current ? this.current.time : 0; }
  get duration() { return this.current ? this.current.getClip().duration : 1; }

  flash(color, amount) {
    this.uniforms.flash.value.copy(color).multiplyScalar(amount);
  }
  setRim(hex, strength = 0.6) {
    this.uniforms.rim.value.set(hex).multiplyScalar(strength);
  }

  update(dt, speed = 0, turn = 0) {
    this.mixer.update(dt);
    // Cape follows movement: lifts with speed, sways with turning.
    if (this.bones.cape1) {
      const t = performance.now() * 0.001;
      this.capeLift += ((-Math.min(speed, 9) * 0.09) - this.capeLift) * Math.min(1, dt * 5);
      this.capeSwing += ((-turn * 0.25) - this.capeSwing) * Math.min(1, dt * 4);
      const flutter = Math.sin(t * (6 + speed)) * 0.05 * (0.3 + speed * 0.1);
      this.bones.cape1.rotation.set(-0.12 + this.capeLift, 0, this.capeSwing);
      this.bones.cape2.rotation.set(0.1 + this.capeLift * 0.5 + flutter, 0, this.capeSwing * 0.6);
      this.bones.cape3.rotation.set(0.1 + this.capeLift * 0.3 - flutter, 0, this.capeSwing * 0.4);
    }
  }

  dispose() {
    this.mixer.stopAllAction();
    this.mixer.uncacheRoot(this.animRoot);
    for (const m of this.materials) m.dispose();
    this.root.removeFromParent();
  }
}

// ---------------------------------------------------------------- Blender models
// assets/models/manifest.json lists GLBs exported from Blender (blender/pipeline). Character
// models are loaded on demand per level; the shared animation library is loaded at boot and
// played on every rig. Missing or broken files fall back to the built-in models and clips.
const sharedClips = new Map();
const pending = new Map();
let loader = null;
function gltfLoader() {
  if (loader) return loader;
  const draco = new DRACOLoader();
  draco.setDecoderPath('https://cdn.jsdelivr.net/npm/three@0.186.1/examples/jsm/libs/draco/gltf/');
  loader = new GLTFLoader();
  loader.setDRACOLoader(draco);
  return loader;
}

export async function loadModelManifest(onProgress) {
  let data;
  try {
    const res = await fetch('assets/models/manifest.json', { cache: 'no-cache' });
    if (!res.ok) return;
    data = await res.json();
  } catch (e) {
    return;
  }
  manifest = data.characters || {};
  if (data.animations) {
    try {
      const gltf = await gltfLoader().loadAsync(data.animations)
        .catch(() => new Promise((r) => setTimeout(r, 400)).then(() => gltfLoader().loadAsync(data.animations)));
      for (const clip of gltf.animations) {
        // Keep rotations plus the hips position, so each rig keeps its own proportions.
        clip.tracks = clip.tracks.filter((t) => t.name.endsWith('.quaternion') || t.name === 'hips.position');
        sharedClips.set(clip.name, clip);
      }
    } catch (e) {
      console.warn(`[models] Could not load the animation library ${data.animations}; using the built-in clips.`, e);
    }
  }
  if (onProgress) onProgress(0.5);
  await ensureModels(['hiroshi']);
  if (onProgress) onProgress(1);
}

// Loads the GLBs for the given character types (and Hiroshi's worn stages) if listed.
export async function ensureModels(types) {
  const keys = new Set();
  for (const t of types) {
    if (manifest[t]) keys.add(t);
    for (let w = 1; w <= 3; w++) if (manifest[`${t}@${w}`]) keys.add(`${t}@${w}`);
  }
  await Promise.all([...keys].map((key) => {
    if (glbCache.has(key)) return null;
    if (!pending.has(key)) {
      // One retry covers a dropped connection before falling back to the built-in model.
      const load = () => gltfLoader().loadAsync(manifest[key]);
      pending.set(key, load().catch(() => new Promise((r) => setTimeout(r, 400)).then(load)).then((gltf) => {
        glbCache.set(key, gltf);
      }).catch((e) => {
        console.warn(`[models] Could not load ${manifest[key]}; using the built-in model for ${key}.`, e);
      }));
    }
    return pending.get(key);
  }));
}

// Pre-builds geometry so the first spawn doesn't hitch.
export function warmModels(types) {
  clips = clips || clipLibrary();
  for (const t of types) buildDef(t);
}
