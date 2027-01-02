// Everything that stands in the grass: flagstones, pebbles, flowers, mushrooms, logs, boulders and trees.
// The chunks say where. This class turns that into as few draw calls as possible: one for each shape and level
// of detail, filled again whenever the chunks in view change.
import * as THREE from 'three';
import { model } from '../core/assets.js';
import { hash2 } from '../core/utils.js';
import { shade } from '../effects/shading.js';
import { growFlowers, growTrees } from './Plants.js';

const M = new THREE.Matrix4(), P = new THREE.Vector3(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), E = new THREE.Euler();
const TREE_LOD = [42, 130]; // metres
export const SOLID = { trees: [0.42, 0.26, 0.40, 0.62], boulders: { 2: 0.50, 3: 0.78, 4: 1.32 } }; // radius of what stops the robot

class Batch {
  constructor(scene, geometry, material, cast, max = 64) {
    Object.assign(this, { scene, geometry, material, cast, max, n: 0 });
    this._make();
  }
  _make() {
    if (this.mesh) { this.scene.remove(this.mesh); this.mesh.dispose(); }
    this.mesh = new THREE.InstancedMesh(this.geometry, this.material, this.max);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = this.cast;
    this.mesh.receiveShadow = true;
    this.mesh.count = 0;
    this.scene.add(this.mesh);
  }
  begin() { this.n = 0; }
  add(list) {
    const need = this.n + list.length / 16;
    if (need > this.max) { const old = this.mesh.instanceMatrix.array, n = this.n; this.max = Math.ceil(need * 1.4); this._make(); this.mesh.instanceMatrix.array.set(old.subarray(0, n * 16)); }
    this.mesh.instanceMatrix.array.set(list, this.n * 16);
    this.n = need;
  }
  end() {
    const m = this.mesh;
    m.count = this.n;
    m.visible = this.n > 0;
    if (this.n) { m.instanceMatrix.clearUpdateRanges(); m.instanceMatrix.addUpdateRange(0, this.n * 16); m.instanceMatrix.needsUpdate = true; }
  }
}

// A simple stone for the distance: the outline of the real one with a flat top
function flatten(g) {
  const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv, best = Array(9).fill(null), top = { h: 0, u: 0, v: 0, k: 0 };
  for (let i = 0; i < p.count; i++) {
    if (n.getY(i) < 0.6) continue;
    const x = p.getX(i), z = p.getZ(i), a = Math.floor(((Math.atan2(z, x) / (Math.PI * 2) + 1) % 1) * 9), r = x * x + z * z;
    if (!best[a] || r > best[a].r) best[a] = { r, i };
    if (r < 0.004) { top.h += p.getY(i); top.u += uv.getX(i); top.v += uv.getY(i); top.k++; }
  }
  const rim = best.filter(Boolean);
  if (!top.k || rim.length < 5) return g;
  const pos = [0, top.h / top.k, 0], nor = [0, 1, 0], tex = [top.u / top.k, top.v / top.k], idx = [], m = rim.length;
  for (const { i } of rim) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); nor.push(n.getX(i), n.getY(i), n.getZ(i)); tex.push(uv.getX(i), uv.getY(i)); }
  for (const { i } of rim) { pos.push(p.getX(i) * 1.02, 0, p.getZ(i) * 1.02); nor.push(p.getX(i), 0.2, p.getZ(i)); tex.push(uv.getX(i), uv.getY(i)); }
  for (let k = 0; k < m; k++) { const a = 1 + k, b = 1 + ((k + 1) % m); idx.push(0, b, a, a, b, a + m, b, b + m, a + m); }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  out.setAttribute('uv', new THREE.Float32BufferAttribute(tex, 2));
  out.setIndex(idx);
  return out;
}

export class Scatter {
  constructor(scene) {
    this.group = new THREE.Group();
    scene.add(this.group);
    this.origin = { x: 0, z: 0 };
    this.box = new THREE.Box3();
    this.frustum = new THREE.Frustum();
    this.pv = new THREE.Matrix4();
    this.batches = {};
    this.key = '';
  }
  configure(range, textures) {
    this.range = range;
    this.key = '';
    const size = textures === 'low' ? 512 : 1024;
    if (this.sheet !== size) {
      this.sheet = size;
      this.wood?.map.dispose();
      const wood = (this.wood = growTrees(size));
      wood.trees.forEach((variants, k) => variants.forEach((lods, v) => lods.forEach((g, l) => this._batch(`tree${k}${v}${l}`, g, wood.material, l < 2))));
    }
    if (!this.garden) { this.garden = growFlowers(); this.garden.flowers.forEach((g, k) => this._batch(`flower${k}`, g, this.garden.material, false, 256)); }
    this.garden.fade.set(range.flowers * 0.78, range.flowers);
    this._props();
  }
  _batch(name, geometry, material, cast, max) {
    const old = this.batches[name];
    if (old) { this.group.remove(old.mesh); old.mesh.dispose(); old.geometry.dispose(); }
    this.batches[name] = new Batch(this.group, geometry, material, cast, max);
  }
  // The stone models arrive a little later than the first picture. Until then the paths are bare gravel.
  _props() {
    const file = model('props');
    if (!file || this.stones) return;
    file.updateMatrixWorld(true);
    const parts = {};
    let material = null;
    file.traverse((o) => {
      if (!o.isMesh) return;
      const [name, k] = o.name.split('_'), A = o.geometry.attributes, g = new THREE.BufferGeometry(), i = Number(k) - 1, at = { flag: [i * 1.2, 0], rock: [i * 2.6, -3.5], mushroom: [i * 0.8, -6.5], log: [0, -9] }[name];
      const plain = (a, size) => { const out = new Float32Array(a.count * size); for (let q = 0; q < a.count; q++) for (let c = 0; c < size; c++) out[q * size + c] = a.getComponent(q, c); return new THREE.BufferAttribute(out, size); };
      for (const [n, size] of [['position', 3], ['normal', 3], ['uv', 2]]) g.setAttribute(n, plain(A[n], size));
      g.setIndex(o.geometry.index);
      g.applyMatrix4(o.matrixWorld);
      g.translate(-at[0], 0, -at[1]);
      parts[`${name}${i}`] = g;
      material ??= o.material;
    });
    // glTF pictures are not turned over, so the coordinates fit as they are
    shade(material, { capped: true, id: 'props', color: 'diffuseColor.rgb *= mix(0.80, 1.16, vTint);' });
    material.envMapIntensity = 0.8;
    this.stones = parts;
    for (let k = 0; k < 6; k++) { this._batch(`flag${k}`, parts[`flag${k}`], material, false, 256); this._batch(`flat${k}`, flatten(parts[`flag${k}`]), material, false, 512); }
    for (let k = 0; k < 5; k++) this._batch(`rock${k}`, parts[`rock${k}`], material, true);
    for (let k = 0; k < 2; k++) this._batch(`mushroom${k}`, parts[`mushroom${k}`], material, false);
    this._batch('log0', parts.log0, material, true);
    this.key = '';
    this.version = (this.version || 0) + 1;
  }
  setOrigin(o) { this.origin = { x: o.x, z: o.z }; this.stamp = (this.stamp || 0) + 1; this.key = ''; }

  // The places of a chunk as matrices in the scene, sorted by batch. Kept with the chunk.
  _sorted(c) {
    const stamp = `${this.stamp || 0}|${this.version || 0}|${this.range.scatter}`, share = this.range.scatter; // lower presets leave some of the flowers out
    if (c.stamp === stamp) return c.sorted;
    const out = {}, ox = c.x - this.origin.x, oz = c.z - this.origin.z;
    const put = (name, l, i, lift = 0, size = 1) => {
      const s = l[i + 3] * size;
      M.compose(P.set(l[i] + ox, l[i + 1] + lift, l[i + 2] + oz), Q.setFromEuler(E.set(l[i + 5], l[i + 4], l[i + 5] * 0.6, 'YXZ')), S.set(s, s, s));
      (out[name] ??= []).push(...M.elements);
    };
    const each = (l, f) => { if (l) for (let i = 0; i < l.length; i += 8) f(l, i); };
    each(c.lists.stones, (l, i) => put(`flag${l[i + 6]}`, l, i, -0.046 * l[i + 3])); // the model is 15 cm thick and mostly under the ground
    each(c.lists.flowers, (l, i) => { if (l[i + 7] <= share) put(`flower${l[i + 6]}`, l, i); });
    each(c.lists.rocks, (l, i) => put(`rock${l[i + 6]}`, l, i));
    each(c.lists.extras, (l, i) => put(l[i + 6] === 1 ? 'log0' : `mushroom${l[i + 7] > 0.5 ? 1 : 0}`, l, i));
    for (const k in out) out[k] = Float32Array.from(out[k]);
    // large things are chosen one by one every frame
    const large = [];
    each(c.lists.trees, (l, i) => { M.compose(P.set(l[i] + ox, l[i + 1], l[i + 2] + oz), Q.setFromEuler(E.set(0, l[i + 4], 0)), S.set(l[i + 3], l[i + 3] * (0.9 + l[i + 7] * 0.25), l[i + 3])); large.push({ name: `tree${l[i + 6]}${hash2(7, Math.round(l[i] * 9), Math.round(l[i + 2] * 9)) & 1}`, x: P.x, y: P.y, z: P.z, r: l[i + 6] === 3 ? 1.6 : 7, m: Float32Array.from(M.elements), tree: true }); });
    each(c.lists.boulders, (l, i) => { M.compose(P.set(l[i] + ox, l[i + 1], l[i + 2] + oz), Q.setFromEuler(E.set(l[i + 5], l[i + 4], 0, 'YXZ')), S.setScalar(l[i + 3])); large.push({ name: `rock${l[i + 6]}`, x: P.x, y: P.y, z: P.z, r: 2.5, m: Float32Array.from(M.elements) }); });
    c.stamp = stamp;
    c.large = large;
    return (c.sorted = out);
  }

  update(camera, chunks, focus) {
    this._props();
    const { near, far } = chunks, R = this.range, cp = camera.position, ox = this.origin.x, oz = this.origin.z, B = this.batches;
    this.frustum.setFromProjectionMatrix(this.pv.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    // small things, by whole chunks
    const seen = [];
    let key = `${near.version}|${this.stamp || 0}|${this.version || 0}`;
    for (const c of near.chunks.values()) {
      const x = c.x - ox, z = c.z - oz, dx = Math.max(x - cp.x, 0, cp.x - x - 32), dz = Math.max(z - cp.z, 0, cp.z - z - 32), d = Math.hypot(dx, dz);
      if (d > R.stones) continue;
      this.box.min.set(x - 3, c.low - 1, z - 3);
      this.box.max.set(x + 35, c.high + 2.5, z + 35);
      if (!this.frustum.intersectsBox(this.box) && Math.hypot(x + 16 - focus.x, z + 16 - focus.z) > 30) continue;
      const lod = (d < 14 ? 0 : 1) + (d < R.flowers ? 0 : 2);
      seen.push(c, lod);
      key += `,${c.key}:${lod}`;
    }
    if (key !== this.key) {
      this.key = key;
      for (const n in B) if (!n.startsWith('tree') && !/^rock[234]/.test(n)) B[n].begin();
      for (let i = 0; i < seen.length; i += 2) {
        const s = this._sorted(seen[i]), lod = seen[i + 1];
        for (const n in s) {
          if (n.startsWith('flag')) B[lod & 1 ? n.replace('flag', 'flat') : n]?.add(s[n]);
          else if (n.startsWith('flower')) { if (lod < 2) B[n]?.add(s[n]); } else B[n]?.add(s[n]);
        }
      }
      for (const n in B) if (!n.startsWith('tree') && !/^rock[234]/.test(n)) B[n].end();
    }
    // large things, one by one
    for (const n in B) if (n.startsWith('tree') || /^rock[234]/.test(n)) B[n].begin();
    this.trees = 0;
    const sphere = _s;
    for (const c of far.chunks.values()) {
      const x = c.x - ox, z = c.z - oz, dx = Math.max(x - cp.x, 0, cp.x - x - 256), dz = Math.max(z - cp.z, 0, cp.z - z - 256);
      if (Math.hypot(dx, dz) > R.trees) continue;
      this._sorted(c);
      for (const t of c.large) {
        const d = Math.hypot(t.x - cp.x, t.z - cp.z);
        if (d > (t.tree ? R.trees : R.trees * 0.55)) continue;
        sphere.center.set(t.x, t.y + t.r * 0.7, t.z);
        sphere.radius = t.r;
        if (!this.frustum.intersectsSphere(sphere) && Math.hypot(t.x - focus.x, t.z - focus.z) > 26) continue;
        B[t.tree ? `${t.name}${d < TREE_LOD[0] ? 0 : d < TREE_LOD[1] ? 1 : 2}` : t.name]?.add(t.m);
        this.trees++;
      }
    }
    for (const n in B) if (n.startsWith('tree') || /^rock[234]/.test(n)) B[n].end();
  }

  // Moves a circle out of trees and boulders. at: { x, z } in the world. Returns true when it touched something.
  collide(at, radius, chunks) {
    let hit = false;
    for (const c of chunks.far.chunks.values()) {
      if (at.x < c.x - 3 || at.x > c.x + 259 || at.z < c.z - 3 || at.z > c.z + 259) continue;
      for (const [list, size] of [[c.lists.trees, SOLID.trees], [c.lists.boulders, SOLID.boulders]]) {
        for (let i = 0; i < list.length; i += 8) {
          const dx = at.x - c.x - list[i], dz = at.z - c.z - list[i + 2], r = size[list[i + 6]] * list[i + 3] + radius, d = dx * dx + dz * dz;
          if (d >= r * r) continue;
          const l = Math.sqrt(d) || 0.001;
          at.x += (dx / l) * (r - l);
          at.z += (dz / l) * (r - l);
          hit = true;
        }
      }
    }
    return hit;
  }
}
const _s = new THREE.Sphere();
