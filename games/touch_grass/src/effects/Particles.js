// All small flying things in one draw call: torn blades of grass, dust, petals, sparkles, splashes. A fixed number
// of them, used again and again. Each picks a picture from the sheet in effect_particles.webp.
import * as THREE from 'three';
import { texture } from '../core/assets.js';
import { FOG, G } from './shading.js';

export const PIC = { blade: 0, curl: 1, leaf: 2, petal: 3, glow: 4, puff: 5, puff2: 6, ring: 7, drop: 8, flake: 9, sparkle: 10, seed: 11 };
const N = 12; // numbers for each: x y z vx vy vz size turn spin age life drag

export class Particles {
  constructor(scene) {
    this.max = 900;
    this.data = new Float32Array(this.max * N);
    this.color = new Float32Array(this.max * 4); // r g b and how much it glows
    this.more = new Float32Array(this.max * 4); // picture, gravity, growth, wind
    this.count = 0;
    this.amount = 1;
    const g = (this.geometry = new THREE.InstancedBufferGeometry()), q = new THREE.PlaneGeometry(1, 1), attr = (n, size) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(this.max * size), size).setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a; };
    g.index = q.index;
    g.setAttribute('position', q.attributes.position);
    this.a = attr('aAt', 4);
    this.b = attr('aLook', 4);
    this.c = attr('aCol', 4);
    this.mat = new THREE.ShaderMaterial({
      uniforms: { ...G, tPic: { value: null } }, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, side: THREE.DoubleSide,
      vertexShader: `attribute vec4 aAt, aLook, aCol; varying vec2 vU; varying vec4 vC; varying float vA; varying vec3 vW;
        void main(){ float s = sin(aLook.x), c = cos(aLook.x); vec2 p = mat2(c, s, -s, c) * position.xy; float flat_ = aLook.w; vec4 mv = viewMatrix * vec4(aAt.xyz, 1.0);
          if (flat_ > 0.5) { mv = viewMatrix * vec4(aAt.xyz + vec3(p.x, 0.0, p.y) * aAt.w, 1.0); } else mv.xy += p * vec2(1.0, 1.0) * aAt.w;
          float cell = aLook.y; vU = (vec2(mod(cell, 4.0), floor(cell / 4.0)) + vec2(position.x + 0.5, 0.5 - position.y)) * 0.25; vC = aCol; vA = aLook.z; vW = aAt.xyz; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `varying vec2 vU; varying vec4 vC; varying float vA; varying vec3 vW; uniform sampler2D tPic; uniform vec3 uSunCol, uSkyCol; ${FOG}
        void main(){ vec4 t = texture2D(tPic, vU); float a = t.a * vA; if (a < 0.004) discard; vec3 lit = t.rgb * vC.rgb * (uSunCol * 0.62 + uSkyCol * 0.85), glow = t.rgb * vC.rgb; float g = min(vC.a, 1.0);
          vec3 c = mix(haze(lit, vW), glow * vC.a, g); gl_FragColor = vec4(c * a, a * (1.0 - g * 0.92));
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    this.mesh = new THREE.Mesh(g, this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 30;
    scene.add(this.mesh);
  }
  configure(amount) { this.amount = amount; this.limit = Math.min(this.max, Math.round(600 * amount)); this.mat.uniforms.tPic.value = texture('particles'); }
  // o: { pic, size, life, color: [r, g, b], glow, gravity, drag, grow, wind, turn, spin, flat }
  add(x, y, z, vx, vy, vz, o) {
    let i = this.count;
    if (i >= this.limit) i = Math.floor(Math.random() * this.limit); else this.count++;
    this.data.set([x, y, z, vx, vy, vz, o.size, o.turn ?? Math.random() * 6.28, o.spin ?? 0, 0, o.life, o.drag ?? 1], i * N);
    this.color.set([...(o.color || [1, 1, 1]), o.glow || 0], i * 4);
    this.more.set([o.pic + (o.flat ? 100 : 0), o.gravity ?? 0, o.grow ?? 0, o.wind ?? 0], i * 4);
  }
  // How many to make out of n, given the player's setting
  some(n) { const v = n * this.amount; return Math.floor(v) + (Math.random() < v % 1 ? 1 : 0); }
  update(dt, ground) {
    const d = this.data, m = this.more, c = this.color, w = G.uWind.value, A = this.a.array, B = this.b.array, C = this.c.array;
    let n = this.count;
    for (let i = 0; i < n; i++) {
      const k = i * N, q = i * 4;
      d[k + 9] += dt;
      if (d[k + 9] >= d[k + 10]) { // gone: the last one takes its place
        n--;
        if (i < n) { d.copyWithin(k, n * N, n * N + N); c.copyWithin(q, n * 4, n * 4 + 4); m.copyWithin(q, n * 4, n * 4 + 4); i--; }
        continue;
      }
      const drag = Math.exp(-d[k + 11] * dt), wind = m[q + 3] * w.z * 3;
      d[k + 3] = (d[k + 3] - w.x * wind) * drag + w.x * wind;
      d[k + 4] = (d[k + 4] - m[q + 1] * dt) * drag;
      d[k + 5] = (d[k + 5] - w.y * wind) * drag + w.y * wind;
      d[k] += d[k + 3] * dt;
      d[k + 1] += d[k + 4] * dt;
      d[k + 2] += d[k + 5] * dt;
      if (m[q + 1] > 0.5 && ground && d[k + 4] < 0) { const g = ground(d[k], d[k + 2]) + 0.03; if (d[k + 1] < g) { d[k + 1] = g; d[k + 3] *= 0.6; d[k + 4] = 0; d[k + 5] *= 0.6; d[k + 8] *= 0.6; } }
      d[k + 7] += d[k + 8] * dt;
    }
    this.count = n;
    for (let i = 0; i < n; i++) {
      const k = i * N, q = i * 4, t = d[k + 9] / d[k + 10], flat = m[q] >= 100;
      A[q] = d[k]; A[q + 1] = d[k + 1]; A[q + 2] = d[k + 2]; A[q + 3] = d[k + 6] * (1 + m[q + 2] * t);
      B[q] = d[k + 7]; B[q + 1] = m[q] % 100; B[q + 2] = Math.min(1, t * 9) * Math.min(1, (1 - t) * 2.6); B[q + 3] = flat ? 1 : 0;
      C[q] = c[q]; C[q + 1] = c[q + 1]; C[q + 2] = c[q + 2]; C[q + 3] = c[q + 3];
    }
    this.geometry.instanceCount = n;
    this.mesh.visible = n > 0;
    if (n) for (const a of [this.a, this.b, this.c]) { a.clearUpdateRanges(); a.addUpdateRange(0, n * 4); a.needsUpdate = true; }
  }
  clear() { this.count = 0; }
  shift(dx, dz) { for (let i = 0; i < this.count; i++) { this.data[i * N] += dx; this.data[i * N + 2] += dz; } }
}
