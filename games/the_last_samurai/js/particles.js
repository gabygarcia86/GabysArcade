// Pooled particle effects. Three draw calls cover every burst in the game:
//  - glow points (additive): sparks' heads, embers, magic, pickups
//  - soft points (alpha): smoke, dust, mist, snow puffs, splashes, petals bursts
//  - spark streaks (additive line segments): weapon clashes and impacts
// Plus an instanced pool of rigid debris shards for destruction.
import * as THREE from 'three';
import { rng, clamp } from './utils.js';

const POINT_VERT = `
  attribute float aSize;
  attribute vec4 aColor;
  attribute float aRot;
  varying vec4 vColor;
  varying float vRot;
  uniform float uScale;
  #include <fog_pars_vertex>
  void main(){
    vColor = aColor; vRot = aRot;
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = aSize * uScale / max(0.1, -mvPosition.z);
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }`;
const POINT_FRAG = `
  varying vec4 vColor;
  varying float vRot;
  uniform float uSoft;
  uniform float uShape;
  #include <fog_pars_fragment>
  void main(){
    vec2 p = gl_PointCoord - 0.5;
    float c = cos(vRot), s = sin(vRot);
    p = mat2(c, -s, s, c) * p;
    float d;
    if (uShape > 0.5) { d = length(vec2(p.x * 2.2, p.y)) * 1.1; } else { d = length(p); }
    float a = smoothstep(0.5, 0.5 - uSoft, d) * vColor.a;
    if (a < 0.01) discard;
    gl_FragColor = vec4(vColor.rgb, a);
    #include <fog_fragment>
  }`;

class PointPool {
  constructor(max, additive) {
    this.max = max;
    this.pos = new Float32Array(max * 3);
    this.col = new Float32Array(max * 4);
    this.size = new Float32Array(max);
    this.rot = new Float32Array(max);
    this.vel = new Float32Array(max * 3);
    this.life = new Float32Array(max);
    this.maxLife = new Float32Array(max);
    this.s0 = new Float32Array(max);
    this.s1 = new Float32Array(max);
    this.a0 = new Float32Array(max);
    this.grav = new Float32Array(max);
    this.drag = new Float32Array(max);
    this.spin = new Float32Array(max);
    this.base = new Float32Array(max * 3);
    this.fadeIn = new Float32Array(max);
    this.alive = 0;
    this.cursor = 0;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aColor', new THREE.BufferAttribute(this.col, 4).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aSize', new THREE.BufferAttribute(this.size, 1).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aRot', new THREE.BufferAttribute(this.rot, 1).setUsage(THREE.DynamicDrawUsage));
    g.setDrawRange(0, max);
    this.geometry = g;
    this.material = new THREE.ShaderMaterial({
      uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uScale: { value: 6 }, uSoft: { value: additive ? 0.5 : 0.42 }, uShape: { value: 0 } }]),
      vertexShader: POINT_VERT, fragmentShader: POINT_FRAG,
      transparent: true, depthWrite: false, fog: true,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    });
    this.points = new THREE.Points(g, this.material);
    this.points.frustumCulled = false;
    this.points.renderOrder = additive ? 9 : 8;
    for (let i = 0; i < max; i++) this.life[i] = 0;
  }
  spawn(x, y, z, vx, vy, vz, o) {
    // Ring buffer: reuse the oldest slot when full.
    const i = this.cursor;
    this.cursor = (this.cursor + 1) % this.max;
    this.pos[i * 3] = x; this.pos[i * 3 + 1] = y; this.pos[i * 3 + 2] = z;
    this.vel[i * 3] = vx; this.vel[i * 3 + 1] = vy; this.vel[i * 3 + 2] = vz;
    this.life[i] = o.life; this.maxLife[i] = o.life;
    this.s0[i] = o.size; this.s1[i] = o.endSize ?? o.size;
    const c = o.color;
    this.base[i * 3] = c.r; this.base[i * 3 + 1] = c.g; this.base[i * 3 + 2] = c.b;
    this.a0[i] = o.alpha ?? 1;
    this.grav[i] = o.gravity ?? 0;
    this.drag[i] = o.drag ?? 0;
    this.rot[i] = o.rot ?? Math.random() * 6.28;
    this.spin[i] = o.spin ?? 0;
    this.fadeIn[i] = o.fadeIn ?? 0.05;
  }
  update(dt) {
    let any = false;
    for (let i = 0; i < this.max; i++) {
      if (this.life[i] <= 0) { this.col[i * 4 + 3] = 0; this.size[i] = 0; continue; }
      any = true;
      this.life[i] -= dt;
      const k = i * 3;
      const d = Math.max(0, 1 - this.drag[i] * dt);
      this.vel[k] *= d; this.vel[k + 1] = this.vel[k + 1] * d - this.grav[i] * dt; this.vel[k + 2] *= d;
      this.pos[k] += this.vel[k] * dt; this.pos[k + 1] += this.vel[k + 1] * dt; this.pos[k + 2] += this.vel[k + 2] * dt;
      const t = 1 - clamp(this.life[i] / this.maxLife[i], 0, 1);
      this.size[i] = this.s0[i] + (this.s1[i] - this.s0[i]) * t;
      const fi = this.fadeIn[i] > 0 ? clamp(t / this.fadeIn[i], 0, 1) : 1;
      this.col[i * 4] = this.base[k]; this.col[i * 4 + 1] = this.base[k + 1]; this.col[i * 4 + 2] = this.base[k + 2];
      this.col[i * 4 + 3] = this.a0[i] * fi * (1 - t * t);
      this.rot[i] += this.spin[i] * dt;
    }
    const g = this.geometry;
    g.attributes.position.needsUpdate = true;
    g.attributes.aColor.needsUpdate = true;
    g.attributes.aSize.needsUpdate = true;
    g.attributes.aRot.needsUpdate = true;
    this.points.visible = any;
  }
  clear() { this.life.fill(0); }
}

class StreakPool {
  constructor(max) {
    this.max = max;
    this.pos = new Float32Array(max * 6);
    this.col = new Float32Array(max * 6);
    this.p = new Float32Array(max * 3);
    this.v = new Float32Array(max * 3);
    this.life = new Float32Array(max);
    this.maxLife = new Float32Array(max);
    this.c = new Float32Array(max * 3);
    this.len = new Float32Array(max);
    this.cursor = 0;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('color', new THREE.BufferAttribute(this.col, 3).setUsage(THREE.DynamicDrawUsage));
    this.geometry = g;
    this.lines = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
    this.lines.frustumCulled = false;
    this.lines.renderOrder = 10;
  }
  spawn(x, y, z, vx, vy, vz, life, color, len = 0.04) {
    const i = this.cursor;
    this.cursor = (this.cursor + 1) % this.max;
    this.p[i * 3] = x; this.p[i * 3 + 1] = y; this.p[i * 3 + 2] = z;
    this.v[i * 3] = vx; this.v[i * 3 + 1] = vy; this.v[i * 3 + 2] = vz;
    this.life[i] = life; this.maxLife[i] = life;
    this.c[i * 3] = color.r; this.c[i * 3 + 1] = color.g; this.c[i * 3 + 2] = color.b;
    this.len[i] = len;
  }
  update(dt) {
    let any = false;
    for (let i = 0; i < this.max; i++) {
      const k = i * 3, j = i * 6;
      if (this.life[i] <= 0) {
        for (let q = 0; q < 6; q++) this.col[j + q] = 0;
        continue;
      }
      any = true;
      this.life[i] -= dt;
      this.v[k + 1] -= 9 * dt;
      this.v[k] *= 1 - 2 * dt; this.v[k + 2] *= 1 - 2 * dt;
      this.p[k] += this.v[k] * dt; this.p[k + 1] += this.v[k + 1] * dt; this.p[k + 2] += this.v[k + 2] * dt;
      const L = this.len[i];
      this.pos[j] = this.p[k]; this.pos[j + 1] = this.p[k + 1]; this.pos[j + 2] = this.p[k + 2];
      this.pos[j + 3] = this.p[k] - this.v[k] * L; this.pos[j + 4] = this.p[k + 1] - this.v[k + 1] * L; this.pos[j + 5] = this.p[k + 2] - this.v[k + 2] * L;
      const a = clamp(this.life[i] / this.maxLife[i], 0, 1) * 2.5;
      this.col[j] = this.c[k] * a; this.col[j + 1] = this.c[k + 1] * a; this.col[j + 2] = this.c[k + 2] * a;
      this.col[j + 3] = this.c[k] * a * 0.2; this.col[j + 4] = this.c[k + 1] * a * 0.2; this.col[j + 5] = this.c[k + 2] * a * 0.2;
    }
    this.geometry.attributes.position.needsUpdate = true;
    this.geometry.attributes.color.needsUpdate = true;
    this.lines.visible = any;
  }
  clear() { this.life.fill(0); }
}

// Rigid debris: boxes with velocity, spin and a bounce on the ground.
class DebrisPool {
  constructor(max, heightFn) {
    this.max = max;
    this.heightFn = heightFn;
    const g = new THREE.BoxGeometry(1, 1, 1);
    const m = new THREE.MeshStandardMaterial({ roughness: 0.9, flatShading: true });
    this.mesh = new THREE.InstancedMesh(g, m, max);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.castShadow = true;
    this.mesh.frustumCulled = false;
    this.items = [];
    for (let i = 0; i < max; i++) {
      this.items.push({ alive: false, p: new THREE.Vector3(), v: new THREE.Vector3(), q: new THREE.Quaternion(), w: new THREE.Vector3(), s: new THREE.Vector3(1, 1, 1), life: 0, rest: false });
      this.mesh.setColorAt(i, new THREE.Color(1, 1, 1));
    }
    this.cursor = 0;
    this._m = new THREE.Matrix4();
    this._zero = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < max; i++) this.mesh.setMatrixAt(i, this._zero);
    this._dq = new THREE.Quaternion();
    this._e = new THREE.Euler();
  }
  spawn(pos, vel, size, color, life = 4) {
    const i = this.cursor;
    this.cursor = (this.cursor + 1) % this.max;
    const it = this.items[i];
    it.alive = true; it.rest = false;
    it.p.copy(pos); it.v.copy(vel);
    it.q.setFromEuler(this._e.set(Math.random() * 6, Math.random() * 6, Math.random() * 6));
    it.w.set((Math.random() - 0.5) * 14, (Math.random() - 0.5) * 14, (Math.random() - 0.5) * 14);
    it.s.copy(size);
    it.life = life;
    it.maxLife = life;
    this.mesh.setColorAt(i, color);
    this.mesh.instanceColor.needsUpdate = true;
  }
  update(dt) {
    let changed = false;
    for (let i = 0; i < this.max; i++) {
      const it = this.items[i];
      if (!it.alive) continue;
      changed = true;
      it.life -= dt;
      if (it.life <= 0) { it.alive = false; this.mesh.setMatrixAt(i, this._zero); continue; }
      if (!it.rest) {
        it.v.y -= 16 * dt;
        it.p.addScaledVector(it.v, dt);
        const gy = this.heightFn(it.p.x, it.p.z) + it.s.y * 0.5;
        if (it.p.y < gy) {
          it.p.y = gy;
          if (Math.abs(it.v.y) < 1.2) { it.v.set(0, 0, 0); it.w.set(0, 0, 0); it.rest = true; }
          else { it.v.y *= -0.35; it.v.x *= 0.6; it.v.z *= 0.6; it.w.multiplyScalar(0.6); }
        }
        this._dq.setFromEuler(this._e.set(it.w.x * dt, it.w.y * dt, it.w.z * dt));
        it.q.multiply(this._dq);
      }
      const shrink = clamp(it.life / 0.6, 0, 1);
      this._m.compose(it.p, it.q, this._tmpS || (this._tmpS = new THREE.Vector3()).copy(it.s).multiplyScalar(shrink));
      this.mesh.setMatrixAt(i, this._m);
    }
    if (changed) this.mesh.instanceMatrix.needsUpdate = true;
  }
  clear() {
    for (let i = 0; i < this.max; i++) { this.items[i].alive = false; this.mesh.setMatrixAt(i, this._zero); }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

const C = (hex) => new THREE.Color(hex);
const PRESET = {
  spark: C(0xffd27a), sparkHot: C(0xfff1c8), blood: C(0xd8d8d8), ember: C(0xff7a2a), smoke: C(0x3a3634), dust: C(0x9a8a72),
  snow: C(0xf2f6fa), splash: C(0xcfe6f2), ki: C(0x7ae0ff), petal: C(0xf6b8cc), leaf: C(0x7a9a3a), gold: C(0xffd25a), red: C(0xff3030),
  violet: C(0xb06cff), heal: C(0x7aff9a), ink: C(0x16121a), white: C(0xffffff),
};

export class Particles {
  constructor(scene, heightFn) {
    this.scene = scene;
    this.density = 1;
    this.glow = new PointPool(1400, true);
    this.soft = new PointPool(1100, false);
    this.petal = new PointPool(400, false);
    this.petal.material.uniforms.uShape.value = 1;
    this.petal.material.uniforms.uSoft.value = 0.12;
    this.streaks = new StreakPool(300);
    this.debris = new DebrisPool(260, heightFn);
    scene.add(this.glow.points, this.soft.points, this.petal.points, this.streaks.lines, this.debris.mesh);
    this.r = rng(99);
    this._v = new THREE.Vector3();
    this._s = new THREE.Vector3();
  }
  setHeightFn(fn) { this.debris.heightFn = fn; }
  // Sizes in the recipes are in centimetres of world space.
  setScale(h) {
    const k = h * 0.0087;
    this.glow.material.uniforms.uScale.value = k;
    this.soft.material.uniforms.uScale.value = k;
    this.petal.material.uniforms.uScale.value = k;
  }
  n(count) { return Math.max(1, Math.round(count * this.density)); }

  update(dt) {
    this.glow.update(dt);
    this.soft.update(dt);
    this.petal.update(dt);
    this.streaks.update(dt);
    this.debris.update(dt);
  }
  clear() { this.glow.clear(); this.soft.clear(); this.petal.clear(); this.streaks.clear(); this.debris.clear(); }

  // ---------------------------------------------------------------- effect recipes
  sparks(p, dir = null, count = 18, color = PRESET.spark, speed = 7) {
    const r = this.r;
    for (let i = 0; i < this.n(count); i++) {
      let vx = r.range(-1, 1), vy = r.range(-0.2, 1.2), vz = r.range(-1, 1);
      if (dir) { vx += dir.x * 1.5; vy += dir.y * 1.5; vz += dir.z * 1.5; }
      const s = speed * r.range(0.4, 1.2);
      this.streaks.spawn(p.x, p.y, p.z, vx * s, vy * s, vz * s, r.range(0.18, 0.45), color, 0.035);
    }
    this.glow.spawn(p.x, p.y, p.z, 0, 0, 0, { life: 0.12, size: 130, endSize: 40, color: PRESET.sparkHot, alpha: 1, fadeIn: 0 });
  }
  hitBurst(p, dir, heavy = false) {
    // Non-graphic impact: white-gold streaks, a flash and a puff of cloth dust.
    this.sparks(p, dir, heavy ? 26 : 14, PRESET.sparkHot, heavy ? 9 : 6);
    const r = this.r;
    for (let i = 0; i < this.n(heavy ? 8 : 4); i++) this.soft.spawn(p.x, p.y, p.z, r.range(-1, 1) + dir.x * 2, r.range(0, 1), r.range(-1, 1) + dir.z * 2, { life: r.range(0.35, 0.6), size: 40, endSize: 110, color: PRESET.dust, alpha: 0.35, drag: 3 });
    this.glow.spawn(p.x, p.y, p.z, 0, 0, 0, { life: 0.16, size: heavy ? 320 : 200, endSize: 30, color: PRESET.white, alpha: 0.9, fadeIn: 0 });
  }
  clash(p) {
    this.sparks(p, null, 34, PRESET.spark, 10);
    this.glow.spawn(p.x, p.y, p.z, 0, 0, 0, { life: 0.22, size: 420, endSize: 60, color: PRESET.sparkHot, alpha: 1, fadeIn: 0 });
  }
  parryFlash(p) {
    this.clash(p);
    const r = this.r;
    for (let i = 0; i < this.n(24); i++) {
      const a = (i / 24) * Math.PI * 2;
      this.glow.spawn(p.x, p.y, p.z, Math.cos(a) * 5, r.range(-0.5, 0.5), Math.sin(a) * 5, { life: 0.4, size: 50, endSize: 10, color: PRESET.ki, drag: 4 });
    }
  }
  dust(p, count = 10, color = PRESET.dust, spread = 1, size = 80) {
    const r = this.r;
    for (let i = 0; i < this.n(count); i++) this.soft.spawn(p.x + r.range(-0.3, 0.3) * spread, p.y + r.range(0, 0.3), p.z + r.range(-0.3, 0.3) * spread, r.range(-1.5, 1.5) * spread, r.range(0.2, 1.5), r.range(-1.5, 1.5) * spread, { life: r.range(0.6, 1.2), size: size * 0.6, endSize: size * 1.6, color, alpha: 0.4, drag: 2.5 });
  }
  shockwave(p, radius = 4, color = PRESET.dust) {
    const r = this.r;
    const n = this.n(32);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      this.soft.spawn(p.x, p.y + 0.2, p.z, Math.cos(a) * radius * 2.2, r.range(0.5, 1.5), Math.sin(a) * radius * 2.2, { life: 0.7, size: 70, endSize: 180, color, alpha: 0.5, drag: 3.5 });
    }
    this.glow.spawn(p.x, p.y + 0.3, p.z, 0, 0, 0, { life: 0.25, size: 700, endSize: 100, color: PRESET.sparkHot, alpha: 0.5, fadeIn: 0 });
  }
  smokeBomb(p, color = C(0x3a3442), big = 1) {
    const r = this.r;
    for (let i = 0; i < this.n(26 * big); i++) this.soft.spawn(p.x + r.range(-0.4, 0.4), p.y + r.range(0, 1.4), p.z + r.range(-0.4, 0.4), r.range(-2.5, 2.5) * big, r.range(0, 1.6), r.range(-2.5, 2.5) * big, { life: r.range(1.0, 1.8), size: 120 * big, endSize: 320 * big, color, alpha: 0.75, drag: 2.2 });
    for (let i = 0; i < this.n(10); i++) this.glow.spawn(p.x, p.y + 0.8, p.z, r.range(-3, 3), r.range(0, 3), r.range(-3, 3), { life: 0.5, size: 40, endSize: 0, color: PRESET.violet, drag: 3 });
  }
  embers(p, count = 6, spread = 1) {
    const r = this.r;
    for (let i = 0; i < this.n(count); i++) this.glow.spawn(p.x + r.range(-0.5, 0.5) * spread, p.y, p.z + r.range(-0.5, 0.5) * spread, r.range(-0.6, 0.6), r.range(1.2, 3), r.range(-0.6, 0.6), { life: r.range(1, 2.2), size: r.range(10, 22), endSize: 4, color: PRESET.ember, alpha: 1, drag: 0.4, gravity: -0.3 });
  }
  explosion(p) {
    const r = this.r;
    for (let i = 0; i < this.n(40); i++) this.glow.spawn(p.x, p.y + 0.6, p.z, r.range(-6, 6), r.range(1, 8), r.range(-6, 6), { life: r.range(0.35, 0.8), size: r.range(80, 200), endSize: 20, color: r() < 0.5 ? PRESET.ember : PRESET.sparkHot, drag: 3, gravity: 2 });
    for (let i = 0; i < this.n(26); i++) this.soft.spawn(p.x, p.y + 0.8, p.z, r.range(-3, 3), r.range(1, 4), r.range(-3, 3), { life: r.range(1.2, 2.4), size: 140, endSize: 420, color: PRESET.smoke, alpha: 0.7, drag: 1.8 });
    this.sparks(p.clone().setY(p.y + 0.6), null, 40, PRESET.ember, 12);
    this.glow.spawn(p.x, p.y + 1, p.z, 0, 0, 0, { life: 0.3, size: 1400, endSize: 300, color: PRESET.sparkHot, alpha: 0.9, fadeIn: 0 });
  }
  splash(p, count = 10) {
    const r = this.r;
    for (let i = 0; i < this.n(count); i++) this.soft.spawn(p.x, p.y, p.z, r.range(-1.2, 1.2), r.range(1.5, 3.5), r.range(-1.2, 1.2), { life: r.range(0.4, 0.7), size: 24, endSize: 12, color: PRESET.splash, alpha: 0.7, gravity: 9 });
  }
  leaves(p, count = 12, color = PRESET.leaf) {
    const r = this.r;
    for (let i = 0; i < this.n(count); i++) this.petal.spawn(p.x + r.range(-0.5, 0.5), p.y + r.range(0, 1), p.z + r.range(-0.5, 0.5), r.range(-2, 2), r.range(0.5, 3), r.range(-2, 2), { life: r.range(1.4, 2.6), size: r.range(22, 34), color: color.clone().multiplyScalar(r.range(0.8, 1.2)), alpha: 1, gravity: 1.6, drag: 1.8, spin: r.range(-6, 6) });
  }
  petals(p, count = 20) { this.leaves(p, count, PRESET.petal); }
  magic(p, color = PRESET.ki, count = 30, radius = 1.5) {
    const r = this.r;
    for (let i = 0; i < this.n(count); i++) {
      const a = r.range(0, Math.PI * 2), d = r.range(0.2, radius);
      this.glow.spawn(p.x + Math.cos(a) * d, p.y + r.range(0, 1.8), p.z + Math.sin(a) * d, Math.cos(a) * 0.5, r.range(0.5, 2.5), Math.sin(a) * 0.5, { life: r.range(0.5, 1.1), size: r.range(20, 50), endSize: 0, color, drag: 1.5 });
    }
  }
  ring(p, radius, color = PRESET.ki, count = 40, up = 0.5) {
    const n = this.n(count);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      this.glow.spawn(p.x + Math.cos(a) * 0.3, p.y + 0.4, p.z + Math.sin(a) * 0.3, Math.cos(a) * radius * 2.5, up, Math.sin(a) * radius * 2.5, { life: 0.45, size: 70, endSize: 10, color, drag: 4 });
    }
  }
  pickup(p, color) {
    this.magic(p, color, 18, 0.6);
    this.glow.spawn(p.x, p.y + 0.6, p.z, 0, 0, 0, { life: 0.3, size: 300, endSize: 20, color, fadeIn: 0 });
  }
  dissolve(p, color = PRESET.ink, count = 40) {
    // Defeated enemies fade into drifting ash/ink motes instead of anything graphic.
    const r = this.r;
    for (let i = 0; i < this.n(count); i++) this.soft.spawn(p.x + r.range(-0.4, 0.4), p.y + r.range(0, 1.8), p.z + r.range(-0.4, 0.4), r.range(-0.6, 0.6), r.range(0.4, 1.8), r.range(-0.6, 0.6), { life: r.range(1, 2), size: r.range(30, 60), endSize: 5, color, alpha: 0.8, drag: 0.8, gravity: -0.4 });
  }
  footstep(p, surface) {
    if (surface === 'water' || surface === 'puddle') this.splash(p, 5);
    else if (surface === 'snow') this.dust(p, 3, PRESET.snow, 0.4, 40);
    else if (surface === 'dirt' || surface === 'sand') this.dust(p, 2, PRESET.dust, 0.3, 30);
  }
  shard(pos, vel, size, color, life) {
    this.debris.spawn(pos, vel, size, color, life);
  }
}
export { PRESET as FX_COLORS };
