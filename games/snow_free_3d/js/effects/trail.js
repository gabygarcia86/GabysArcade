// The groove the board leaves behind, as one long ribbon that is written over from the back.
import * as THREE from 'three';
import { shade } from './shading.js';

const N = 220, STEP = 0.42, ACROSS = 5;
export class Trail {
  constructor(scene) {
    const g = (this.geo = new THREE.BufferGeometry()), idx = []; this.pos = new Float32Array(N * ACROSS * 3); this.nor = new Float32Array(N * ACROSS * 3); this.data = new Float32Array(N * ACROSS * 2);
    for (let i = 0; i < N; i++) for (let k = 0; k < ACROSS - 1; k++) { const a = i * ACROSS + k, b = ((i + 1) % N) * ACROSS + k; idx.push(a, a + 1, b, b, a + 1, b + 1); } g.setIndex(idx);
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('normal', new THREE.BufferAttribute(this.nor, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('aT', new THREE.BufferAttribute(this.data, 2).setUsage(THREE.DynamicDrawUsage));
    const m = shade(new THREE.MeshStandardMaterial({ color: 0xc4d4e8, roughness: 0.6, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 }), { id: 'trail', vpars: 'attribute vec2 aT; varying vec2 vT;', vmain: 'vT = aT;', pars: 'varying vec2 vT;', color: 'diffuseColor.a = vT.y * smoothstep(1.0, 0.72, abs(vT.x)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.95, 0.97, 1.0), smoothstep(0.55, 0.85, abs(vT.x)));' });
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.receiveShadow = true; this.mesh.renderOrder = 2; scene.add(this.mesh); this.clear();
  }
  clear() { this.data.fill(0); for (let i = 0; i < N * ACROSS; i++) this.nor[i * 3 + 1] = 1; /* an empty direction would paint black */ this.head = 0; this.last = null; this.dirty = true; this.pos.fill(0); }
  shift(dy, dz) { for (let i = 0; i < N * ACROSS; i++) { this.pos[i * 3 + 1] += dy; this.pos[i * 3 + 2] += dz; } if (this.last) { this.last.y += dy; this.last.z += dz; } this.dirty = true; }
  // deep: 0 to 1, wide: metres to each side. course gives the height at both edges.
  add(course, o, x, s, dirX, dirS, wide, deep, on) {
    const z = -(s - o.s); if (this.last && Math.hypot(x - this.last.x, z - this.last.z) < STEP) return; const px = dirS, ps = -dirX; this.last = { x, y: 0, z };
    const L = course.surface(x - px * wide, s - ps * wide) - o.y, R = course.surface(x + px * wide, s + ps * wide) - o.y, i = this.head * ACROSS, tilt = [0.55, 0.7, 0, -0.7, -0.55]; const nx = -(R - L) / (2 * wide);
    for (let k = 0; k < ACROSS; k++) { const u = k / (ACROSS - 1) * 2 - 1, q = (i + k) * 3; this.pos[q] = x + px * wide * u; this.pos[q + 1] = L + (R - L) * (u + 1) / 2 + 0.035; this.pos[q + 2] = z - ps * wide * u; const t = tilt[k] * deep; this.nor[q] = nx * px + t * px; this.nor[q + 1] = 0.95; this.nor[q + 2] = 0.3 + -ps * t; this.data[(i + k) * 2] = u; this.data[(i + k) * 2 + 1] = on ? 0.35 + deep * 0.5 : 0; }
    this.head = (this.head + 1) % N; const e = this.head * ACROSS; for (let k = 0; k < ACROSS; k++) { this.data[(e + k) * 2 + 1] = 0; const b = ((this.head + 1) % N) * ACROSS + k; this.data[b * 2 + 1] = 0; } this.dirty = true;
    for (let k = 0; k < ACROSS; k++) for (let c = 0; c < 3; c++) { this.pos[(e + k) * 3 + c] = this.pos[(i + k) * 3 + c]; this.nor[(e + k) * 3 + c] = this.nor[(i + k) * 3 + c]; } // the newest end has no jump back to the oldest
  }
  flush() { if (!this.dirty) return; this.dirty = false; for (const k of ['position', 'normal', 'aT']) this.geo.attributes[k].needsUpdate = true; }
}
