// Draws everything that stands on the mountain. Each kind of thing is one set of instances for each
// level of detail: full models close by, simple ones farther away, and pictures of trees at the back.
// The lists are filled again a few times a second with only what the camera can see.
import * as THREE from 'three';
import { SECTION } from './course.js';
import { VIEW_METRES } from '../core/config.js';
import { models, texture } from '../core/assets.js';
import { shade, worldMaterial, KEEP } from '../effects/shading.js';

const TREES = ['tree_spruce_a', 'tree_spruce_b', 'tree_fir_c', 'tree_young', 'tree_dead'], TREE_H = [11.73, 15.81, 7.752, 2.958, 8.077];
const RANGE = { tree: [34, 120], rock: [30, 95], log: [40, 1e9] }; // metres, times the view setting: where the next level takes over
const FADE = 0.16; // share of that distance over which one level dissolves into the next
const SHADOW_CASTERS = /^(tree|rock|ice|log|ramp|snowman|sign|gate|fence|lift|cabin)/;

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3();

// A set of instances that grows when it has to.
class Batch {
  constructor(group, parts, materials, o = {}) {
    this.group = group; this.cast = !!o.cast; this.cap = o.cap || 48; this.n = 0; this.extra = o.extra || 0;
    this.pieces = Object.keys(parts).map((name) => ({ geo: parts[name].clone(), mat: materials[name], mesh: null })); this._make();
  }
  _make() {
    const old = this.array; this.array = new Float32Array(this.cap * 16); if (old) this.array.set(old); this.attr = new THREE.InstancedBufferAttribute(this.array, 16); this.attr.setUsage(THREE.DynamicDrawUsage);
    if (this.extra) { const e = this.more; this.more = new Float32Array(this.cap * this.extra); if (e) this.more.set(e); this.moreAttr = new THREE.InstancedBufferAttribute(this.more, this.extra); this.moreAttr.setUsage(THREE.DynamicDrawUsage); }
    for (const p of this.pieces) {
      if (p.mesh) { this.group.remove(p.mesh); p.mesh.dispose(); }
      const mesh = (p.mesh = new THREE.InstancedMesh(p.geo, p.mat, 1)); mesh.instanceMatrix = this.attr; mesh.frustumCulled = false; mesh.castShadow = this.cast; mesh.receiveShadow = true; mesh.matrixAutoUpdate = false; if (this.extra) p.geo.setAttribute('iMore', this.moreAttr);
      this.group.add(mesh);
    }
  }
  begin() { this.n = 0; }
  // matrix: 16 numbers. dx, dy, dz are added to its place.
  put(m, o, dy, dz) { if (this.n >= this.cap) { this.cap *= 2; this._make(); } const a = this.array, k = this.n++ * 16; for (let i = 0; i < 16; i++) a[k + i] = m[o + i]; a[k + 13] += dy; a[k + 14] += dz; return this.n - 1; }
  end() {
    for (const p of this.pieces) { p.mesh.count = this.n; p.mesh.visible = this.n > 0; }
    if (!this.n) return; this.attr.clearUpdateRanges(); this.attr.addUpdateRange(0, this.n * 16); this.attr.needsUpdate = true; if (this.extra) { this.moreAttr.clearUpdateRanges(); this.moreAttr.addUpdateRange(0, this.n * this.extra); this.moreAttr.needsUpdate = true; }
  }
  dispose() { for (const p of this.pieces) { this.group.remove(p.mesh); p.mesh.dispose(); p.geo.dispose(); } }
}

export class Scatter {
  constructor(scene) { this.group = new THREE.Group(); scene.add(this.group); this.batches = {}; this.cache = new Map(); this.tick = 0; this.origin = { y: 0, s: 0 }; }

  // Makes the sets for the models that have arrived. Called again when more have.
  configure(gfx) {
    this.view = gfx.view; this.far = VIEW_METRES * gfx.view; const detail = gfx.textures !== 'low', key = `${gfx.view}|${detail}|${Object.keys(models).length}|${gfx.aa}`;
    if (key === this.key) return; this.key = key; for (const b of Object.values(this.batches)) b.dispose(); this.batches = {}; this.levels = {};
    const add = (type, level, parts, lod, far) => { const mats = {}; for (const m in parts) mats[m] = worldMaterial(m, lod, detail && !far); for (const m in mats) if (m === 'foliage') mats[m].alphaToCoverage = gfx.aa === 'msaa'; this.batches[`${type}${level}`] = new Batch(this.group, parts, mats, { cast: SHADOW_CASTERS.test(type) && level === 0 }); };
    for (const file of ['trees', 'rocks', 'ramps', 'props']) {
      if (!models[file]) continue; const P = models[file].parts;
      for (const name in P) {
        if (/_l\d$|^token/.test(name)) continue;
        const R = name.startsWith('tree') ? RANGE.tree : P[`${name}_l1`] ? (name.startsWith('log') ? RANGE.log : RANGE.rock) : null, a = R ? R[0] * this.view : 1e6, b = R ? R[1] * this.view : 1e6, steps = [];
        const two = !!P[`${name}_l2`], pic = name.startsWith('tree');
        add(name, 0, P[name], R ? new THREE.Vector4(1.6, 4.2, a, a * (1 + FADE)) : null); steps.push(a * (1 + FADE));
        if (R) { const end = two || pic; add(name, 1, P[`${name}_l1`], new THREE.Vector4(a, a * (1 + FADE), end ? b : 1e6, end ? b * (1 + FADE) : 1e6 + 1), true); steps.push(end ? b * (1 + FADE) : 1e9); if (two) { add(name, 2, P[`${name}_l2`], new THREE.Vector4(b, b * (1 + FADE), 1e6, 1e6 + 1), true); steps.push(1e9); } }
        this.levels[name] = { steps, from: [0, a, b], pic: pic ? TREES.indexOf(name) : -1, size: P[name] };
      }
    }
    if (models.trees) this._pictures(RANGE.tree[1] * this.view);
    this._cables(); this.cache.clear(); this.tick = 0;
  }
  // Trees as pictures, all kinds in one draw call
  _pictures(from) {
    const g = new THREE.PlaneGeometry(0.52, 1.04).translate(0, 0.5, 0), n = g.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, (g.attributes.position.getX(i)) * 1.4, 0.55, 0.75);
    this.picMat?.dispose();
    this.picMat = shade(new THREE.MeshStandardMaterial({ map: texture('impostors'), alphaTest: 0.35, roughness: 0.9 }), { lod: new THREE.Vector4(from, from * (1 + FADE), 1e6, 1e6 + 1), thin: 0.6, noFlip: true, id: 'pic', color: KEEP(1280, 512), vpars: 'attribute vec2 iMore;', vmain: 'vMapUv = vec2((mix(0.05, 0.95, uv.x) + iMore.x) * 0.2, 1.0 - mix(0.01, 0.985, uv.y));' });
    this.batches.pictures = new Batch(this.group, { p: g }, { p: this.picMat }, { cap: 1024, extra: 2 }); this.picFrom = from;
  }
  _cables() {
    if (!models.props) return; const g = new THREE.CylinderGeometry(0.035, 0.035, 1, 4, 1, true).rotateX(Math.PI / 2);
    this.cableMat ??= shade(new THREE.MeshStandardMaterial({ color: 0x23272c, roughness: 0.6 }), { id: 'cable' }); this.batches.cable = new Batch(this.group, { c: g }, { c: this.cableMat }, { cap: 32 });
  }

  // The matrices of a section, worked out once and kept.
  _section(course, i) {
    const a = course.section(i); let c = this.cache.get(i); if (c && c.src === a) return c;
    const list = [...a.things.map((t) => ({ t, type: t.type })), ...a.ramps.map((r) => ({ t: r, type: `ramp_${r.kind}`, ramp: true }))]; c = { src: a, n: list.length, m: new Float32Array(list.length * 16), items: list };
    list.forEach(({ t, ramp }, k) => {
      if (ramp) { _e.set(-Math.atan(t.grade), 0, 0); _s.setScalar(1); } else { _e.set(t.tilt || 0, t.rot, (t.tilt || 0) * 0.7, 'YXZ'); _s.setScalar(t.k); }
      _m.compose(_p.set(t.x, t.y, -t.s), _q.setFromEuler(_e), _s).toArray(c.m, k * 16); t.slot = k;
    });
    this.cache.set(i, c); return c;
  }

  // cam: { x, y, z } in the shifted world, dir: where it looks, along the ground. half: half of its field of view.
  update(course, cam, dir, half, time, now = false) {
    if (!now && this.tick++ % 6) { this._lift(course, time); return; }
    const o = this.origin, here = Math.floor((o.s - cam.z) / SECTION), last = Math.ceil(this.far / SECTION) + 1, B = this.batches, cosH = Math.cos(Math.min(1.5, half + 0.10)), far2 = this.far * this.far;
    for (const k in B) B[k].begin();
    const fx = dir.x, fz = dir.z;
    for (let d = -1; d <= last; d++) {
      const i = here + d; if (i < -3) continue; const c = this._section(course, i);
      for (let k = 0; k < c.n; k++) {
        const it = c.items[k], t = it.t; if (t.gone) continue; const L = this.levels[it.type]; if (!L) continue;
        const dx = t.x - cam.x, dz = -(t.s - o.s) - cam.z, D2 = dx * dx + dz * dz; if (D2 > far2) continue;
        const D = Math.sqrt(D2), along = dx * fx + dz * fz; if (D > 26 && (along + 14) < (D + 14) * cosH) continue;
        for (let l = 0; l < L.steps.length; l++) if (D < L.steps[l] && D >= L.from[l]) B[`${it.type}${l}`].put(c.m, k * 16, -o.y, o.s);
        if (L.pic >= 0 && D >= this.picFrom) { // turned toward the camera
          const h = TREE_H[L.pic] * t.k, p = B.pictures, nx = -dx / D, nz = -dz / D; _m.set(nz * h, 0, nx * h, t.x, 0, h, 0, t.y, -nx * h, 0, nz * h, -t.s, 0, 0, 0, 1); const q = p.put(_m.elements, 0, -o.y, o.s); p.more[q * 2] = L.pic;
        }
      }
    }
    for (const k in B) if (k !== 'lift_chair0' && k !== 'cable') B[k].end();
    this._lift(course, time);
    for (const i of this.cache.keys()) if (i < here - 3) this.cache.delete(i);
  }
  _lift(course, time) { // chairs moving along their cables
    const ch = this.batches.lift_chair0, ca = this.batches.cable; if (!ch || !ca) return; ch.begin(); ca.begin(); const o = this.origin, here = Math.floor(o.s / SECTION) + Math.floor((this.riderS - o.s) / SECTION), n = Math.min(7, Math.ceil(this.far / SECTION));
    for (let d = -1; d < n; d++) {
      const a = course.section(Math.max(0, here + d)).chairs, b = course.section(Math.max(0, here + d) + 1).chairs; if (!a || !b || here + d < 0) continue;
      const len = Math.hypot(b.x - a.x, b.y - a.y, b.s - a.s);
      for (const side of [-1, 1]) {
        _p.set((a.x + b.x) / 2 + side * 2.6, (a.y + b.y) / 2 + 11.24, -(a.s + b.s) / 2); _m.lookAt(_p, _s.set(b.x + side * 2.6, b.y + 11.24, -b.s), THREE.Object3D.DEFAULT_UP); _m.scale(_s.set(1, 1, len)); _m.setPosition(_p); ca.put(_m.elements, 0, -o.y, o.s);
        for (let k = 0; k < 3; k++) { let u = (k + ((time * 2.6 / 21.33) % 1)) / 3; if (side < 0) u = 1 - u; _m.makeRotationY(side > 0 ? 0 : Math.PI).setPosition(a.x + (b.x - a.x) * u + side * 2.6, a.y + (b.y - a.y) * u + 11.2, -(a.s + (b.s - a.s) * u)); ch.put(_m.elements, 0, -o.y, o.s); }
      }
    }
    ch.end(); ca.end();
  }
  hide(t) { t.gone = true; this.tick = 0; }
  reset() { this.cache.clear(); this.tick = 0; }
}
