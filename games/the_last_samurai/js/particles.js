// Pooled particle effects. Five draw calls cover every burst in the game:
//  - glow: light that adds up (embers, magic, glints)        - soft: smoke, dust, leaves, ink, explosions
//  - sparks: thin ribbons of hot metal that fly and bounce   - marks: rings and cracks, flat or facing the camera
//  - debris: rigid splinters from things that break
// The pictures come from the two sheets of fx.js. Sizes are in centimetres.
import * as THREE from 'three';
import { rng, clamp } from './utils.js';
import { CELL, FRAMES, FX_PARS, FxUniforms } from './fx.js';

const POINT_VERT = `
  attribute float aSize; attribute vec4 aColor; attribute vec3 aMore; // rotation, cell, height of the ground
  varying vec4 vColor; varying vec2 vRot; varying float vCell; varying vec2 vGround;
  uniform float uScale;
  #include <fog_pars_vertex>
  void main(){
    vColor = aColor; vRot = vec2(cos(aMore.x), sin(aMore.x)); vCell = aMore.y;
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = aSize * uScale / max(0.1, -mvPosition.z);
    float size = aSize * 0.01;
    vGround = vec2((position.y - aMore.z) / max(size, 0.001), smoothstep(0.35, 1.3, -mvPosition.z)); // both in sprite sizes
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }`;
const POINT_FRAG = `
  varying vec4 vColor; varying vec2 vRot; varying float vCell; varying vec2 vGround;
  uniform vec3 uLight;
  ${FX_PARS}
  #include <fog_pars_fragment>
  void main(){
    vec2 q = gl_PointCoord - 0.5;
    vec2 p = mat2(vRot.x, -vRot.y, vRot.y, vRot.x) * q + 0.5;
    if (vCell > 0.5 && (p.x < 0.0 || p.y < 0.0 || p.x > 1.0 || p.y > 1.0)) discard;
    vec4 t = fxCell(vCell, p);
    float a = t.a * vColor.a * vGround.y;
    #ifdef GLOW
      gl_FragColor = vec4(vColor.rgb * t.rgb * a * 1.5, a);
      #ifdef USE_FOG
        gl_FragColor.rgb *= 1.0 - tlsFogAt(vFogRel).a;
      #endif
    #else
      // Smoke and dust melt into the ground instead of being cut off by it.
      if (vCell > 50.0) a *= smoothstep(-0.02, 0.22, vGround.x - q.y);
      if (a < 0.008) discard;
      gl_FragColor = vec4(vColor.rgb * t.rgb * (vCell > 150.0 ? vec3(1.0) : uLight), a);
      #include <fog_fragment>
    #endif
  }`;

const dyn = (array, n) => new THREE.BufferAttribute(array, n).setUsage(THREE.DynamicDrawUsage);

class PointPool {
  constructor(max, glow) {
    this.max = max;
    for (const [k, n] of [['pos', 3], ['col', 4], ['size', 1], ['more', 3], ['vel', 3], ['life', 1], ['maxLife', 1], ['s0', 1], ['s1', 1], ['a0', 1], ['grav', 1], ['drag', 1], ['spin', 1], ['base', 3], ['fadeIn', 1], ['cell', 1], ['frames', 1]]) this[k] = new Float32Array(max * n);
    this.cursor = 0;
    this.heightFn = null;
    const g = this.geometry = new THREE.BufferGeometry();
    g.setAttribute('position', dyn(this.pos, 3));
    g.setAttribute('aColor', dyn(this.col, 4));
    g.setAttribute('aSize', dyn(this.size, 1));
    g.setAttribute('aMore', dyn(this.more, 3));
    this.material = new THREE.ShaderMaterial({
      uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), ...FxUniforms, uScale: { value: 6 } }, defines: glow ? { GLOW: '' } : {},
      vertexShader: POINT_VERT, fragmentShader: POINT_FRAG, transparent: true, depthWrite: false, fog: true,
      blending: glow ? THREE.CustomBlending : THREE.NormalBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
    });
    if (!glow) { this.material.blendSrc = THREE.SrcAlphaFactor; this.material.blendDst = THREE.OneMinusSrcAlphaFactor; }
    this.points = new THREE.Points(g, this.material);
    this.points.frustumCulled = false;
    this.points.renderOrder = glow ? 9 : 8;
    this.points.layers.set(1);
    this.anim = glow ? 0 : FRAMES.puff;
    this.first = glow ? CELL.dot : CELL.puff;
  }
  // o: life, size, endSize, color, alpha, gravity, drag, rot, spin, fadeIn, cell, frames (how many the cell plays through)
  spawn(x, y, z, vx, vy, vz, o) {
    const i = this.cursor, k = i * 3; // Ring buffer: the oldest one makes room when it's full.
    this.cursor = (this.cursor + 1) % this.max;
    this.pos[k] = x; this.pos[k + 1] = y; this.pos[k + 2] = z;
    this.vel[k] = vx; this.vel[k + 1] = vy; this.vel[k + 2] = vz;
    this.life[i] = this.maxLife[i] = o.life;
    this.cell[i] = o.cell ?? this.first; this.frames[i] = o.cell === undefined ? this.anim : o.frames || 0;
    const s = this.frames[i] === FRAMES.puff ? 1.2 : 1; // the puff doesn't fill its cell
    this.s0[i] = o.size * s; this.s1[i] = (o.endSize ?? o.size) * s;
    this.base[k] = o.color.r; this.base[k + 1] = o.color.g; this.base[k + 2] = o.color.b;
    this.a0[i] = o.alpha ?? 1; this.grav[i] = o.gravity ?? 0; this.drag[i] = o.drag ?? 0;
    this.more[k] = o.rot ?? Math.random() * 6.28;
    this.more[k + 2] = this.heightFn && this.cell[i] > 50 ? this.heightFn(x, z) : y - 99;
    this.spin[i] = o.spin ?? (this.frames[i] === FRAMES.puff ? Math.random() - 0.5 : 0);
    this.fadeIn[i] = o.fadeIn ?? 0.05;
  }
  update(dt) {
    let any = false;
    for (let i = 0; i < this.max; i++) {
      if (this.life[i] <= 0) { this.col[i * 4 + 3] = 0; this.size[i] = 0; continue; }
      any = true;
      this.life[i] -= dt;
      const k = i * 3, d = Math.max(0, 1 - this.drag[i] * dt);
      this.vel[k] *= d; this.vel[k + 1] = this.vel[k + 1] * d - this.grav[i] * dt; this.vel[k + 2] *= d;
      this.pos[k] += this.vel[k] * dt; this.pos[k + 1] += this.vel[k + 1] * dt; this.pos[k + 2] += this.vel[k + 2] * dt;
      const t = 1 - clamp(this.life[i] / this.maxLife[i], 0, 1);
      this.size[i] = this.s0[i] + (this.s1[i] - this.s0[i]) * (1 - (1 - t) * (1 - t));
      const fi = this.fadeIn[i] > 0 ? clamp(t / this.fadeIn[i], 0, 1) : 1;
      this.col[i * 4] = this.base[k]; this.col[i * 4 + 1] = this.base[k + 1]; this.col[i * 4 + 2] = this.base[k + 2];
      this.col[i * 4 + 3] = this.a0[i] * fi * (1 - t * t);
      this.more[k] += this.spin[i] * dt;
      this.more[k + 1] = this.cell[i] + (this.frames[i] ? Math.min(this.frames[i] - 1.01, t * this.frames[i]) : 0);
    }
    this.points.visible = any;
    if (any) for (const a of Object.values(this.geometry.attributes)) a.needsUpdate = true;
  }
  clear() { this.life.fill(0); }
}

const quads = (max, attrs) => {
  const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1);
  g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv);
  for (const [name, array, n] of attrs) g.setAttribute(name, new THREE.InstancedBufferAttribute(array, n).setUsage(THREE.DynamicDrawUsage));
  g.instanceCount = max;
  return g;
};

// Sparks: ribbons along their own speed, at least a pixel wide so that they don't flicker far away.
class SparkPool {
  constructor(max) {
    this.max = max; this.cursor = 0; this.heightFn = null;
    this.p = new Float32Array(max * 3); this.v = new Float32Array(max * 3); this.c = new Float32Array(max * 4);
    this.base = new Float32Array(max * 3); this.life = new Float32Array(max); this.maxLife = new Float32Array(max); this.len = new Float32Array(max); this.fl = new Float32Array(max);
    this.geometry = quads(max, [['aP', this.p, 3], ['aV', this.v, 3], ['aC', this.c, 4], ['aLen', this.len, 1]]);
    this.lines = new THREE.Mesh(this.geometry, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      vertexShader: `attribute vec3 aP, aV; attribute vec4 aC; attribute float aLen; varying vec2 vUv; varying vec4 vC;
        void main(){ vUv = uv; vC = aC; vec4 a = modelViewMatrix * vec4(aP, 1.0), b = modelViewMatrix * vec4(aP - aV * aLen, 1.0);
          vec2 d = b.xy - a.xy; d = normalize(d + 1e-5); vec4 p = mix(a, b, uv.y); p.xy += vec2(-d.y, d.x) * position.x * max(0.018, -p.z * 0.0026) * smoothstep(0.4, 2.0, -p.z);
          gl_Position = aC.a > 0.0 ? projectionMatrix * p : vec4(2.0, 2.0, 2.0, 1.0); }`,
      fragmentShader: 'varying vec2 vUv; varying vec4 vC; void main(){ float x = 1.0 - abs(vUv.x - 0.5) * 2.0, y = 1.0 - vUv.y; float a = x * y * y * vC.a; gl_FragColor = vec4(mix(vC.rgb, vec3(1.0, 0.95, 0.85), y * y * 0.6) * a * 4.0, a); }',
    }));
    this.lines.frustumCulled = false; this.lines.renderOrder = 10; this.lines.layers.set(1);
  }
  spawn(x, y, z, vx, vy, vz, life, color, len = 0.04) {
    const i = this.cursor, k = i * 3;
    this.cursor = (this.cursor + 1) % this.max;
    this.p[k] = x; this.p[k + 1] = y; this.p[k + 2] = z; this.v[k] = vx; this.v[k + 1] = vy; this.v[k + 2] = vz;
    this.life[i] = this.maxLife[i] = life; this.len[i] = len;
    this.base[k] = color.r; this.base[k + 1] = color.g; this.base[k + 2] = color.b;
    this.fl[i] = this.heightFn ? this.heightFn(x, z) + 0.02 : -1e9;
  }
  update(dt) {
    let any = false;
    for (let i = 0; i < this.max; i++) {
      const k = i * 3, j = i * 4;
      if (this.life[i] <= 0) { this.c[j + 3] = 0; continue; }
      any = true;
      this.life[i] -= dt;
      this.v[k + 1] -= 11 * dt; const d = 1 - 1.6 * dt; this.v[k] *= d; this.v[k + 2] *= d;
      this.p[k] += this.v[k] * dt; this.p[k + 1] += this.v[k + 1] * dt; this.p[k + 2] += this.v[k + 2] * dt;
      if (this.p[k + 1] < this.fl[i] && this.v[k + 1] < 0) { this.p[k + 1] = this.fl[i]; this.v[k + 1] *= -0.45; this.v[k] *= 0.7; this.v[k + 2] *= 0.7; }
      const a = clamp(this.life[i] / this.maxLife[i], 0, 1);
      // Hot metal cools from its color to a dull red.
      this.c[j] = this.base[k]; this.c[j + 1] = this.base[k + 1] * (0.35 + 0.65 * a); this.c[j + 2] = this.base[k + 2] * a; this.c[j + 3] = Math.min(1, a * 1.8);
    }
    this.lines.visible = any;
    if (any) for (const n of ['aP', 'aV', 'aC', 'aLen']) this.geometry.attributes[n].needsUpdate = true;
  }
  clear() { this.life.fill(0); }
}

// Rings, brushed circles and impact stars. flat: lying on the ground, otherwise they face the camera.
const MARK = { ring: 0, enso: 1, star: 2, slash: 3 };
class MarkPool {
  constructor(max) {
    this.max = max; this.cursor = 0;
    this.at = new Float32Array(max * 4); this.how = new Float32Array(max * 4); this.col = new Float32Array(max * 3);
    this.items = Array.from({ length: max }, () => ({ life: 0 }));
    this.geometry = quads(max, [['aAt', this.at, 4], ['aHow', this.how, 4], ['aCol', this.col, 3]]);
    this.mesh = new THREE.Mesh(this.geometry, new THREE.ShaderMaterial({
      uniforms: { ...FxUniforms }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      vertexShader: `attribute vec4 aAt, aHow; attribute vec3 aCol; varying vec2 vUv; varying vec3 vC; varying float vKind, vA;
        void main(){ vUv = uv; vC = aCol; vKind = aHow.y; vA = aHow.z; float c = cos(aHow.x), s = sin(aHow.x); vec2 q = mat2(c, s, -s, c) * position.xy * aAt.w;
          vec4 p = aHow.w > 0.5 ? modelViewMatrix * vec4(aAt.xyz + vec3(q.x, 0.0, q.y), 1.0) : modelViewMatrix * vec4(aAt.xyz, 1.0) + vec4(q, 0.25, 0.0);
          gl_Position = aHow.z > 0.0 ? projectionMatrix * p : vec4(2.0, 2.0, 2.0, 1.0); }`,
      fragmentShader: `${FX_PARS} varying vec2 vUv; varying vec3 vC; varying float vKind, vA;
        void main(){ vec2 p = vec2(vUv.x, 1.0 - vUv.y); float a, r = length(vUv - 0.5) * 2.0;
          if (vKind < 0.5) a = smoothstep(0.55, 0.93, r) * smoothstep(1.0, 0.95, r) + smoothstep(0.05, 0.0, abs(r - 0.93)) * 0.8;
          else if (vKind < 1.5) a = texture2D(uPaint, vec2(p.x * 0.5, 0.5 + p.y * 0.5)).a;
          else a = fxPaint(vKind < 2.5 ? 15.0 : 5.0, p).a;
          gl_FragColor = vec4(vC * a * vA * 2.0, a * vA); }`,
    }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 10; this.mesh.layers.set(1);
  }
  spawn(p, o) {
    const it = this.items[this.cursor];
    this.cursor = (this.cursor + 1) % this.max;
    Object.assign(it, { x: p.x, y: p.y, z: p.z, kind: MARK[o.kind || 'ring'], life: o.life, max: o.life, s0: o.size / 100, s1: (o.endSize ?? o.size) / 100, color: o.color, alpha: o.alpha ?? 1, rot: o.rot ?? Math.random() * 6.28, spin: o.spin || 0, flat: o.flat ? 1 : 0 });
  }
  update(dt) {
    let any = false;
    this.items.forEach((it, i) => {
      if (it.life <= 0) { this.how[i * 4 + 2] = 0; return; }
      any = true; it.life -= dt; it.rot += it.spin * dt;
      const t = 1 - clamp(it.life / it.max, 0, 1), e = 1 - (1 - t) ** 3;
      this.at.set([it.x, it.y, it.z, it.s0 + (it.s1 - it.s0) * e], i * 4);
      this.how.set([it.rot, it.kind, it.alpha * (1 - t) ** 1.5, it.flat], i * 4);
      this.col.set([it.color.r, it.color.g, it.color.b], i * 3);
    });
    this.mesh.visible = any;
    if (any) for (const n of ['aAt', 'aHow', 'aCol']) this.geometry.attributes[n].needsUpdate = true;
  }
  clear() { for (const it of this.items) it.life = 0; }
}

// A splinter: a rough block that runs out into points.
function splinter() {
  const g = new THREE.BoxGeometry(1, 1, 1, 1, 3, 1).toNonIndexed(), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i), end = Math.abs(y) > 0.4, k = end ? 0.28 : 1, s = Math.sin(y * 9.1 + p.getX(i) * 3.3);
    p.setXYZ(i, p.getX(i) * k + (end ? 0.22 * Math.sign(y) : 0) + s * 0.08, y + (end ? p.getZ(i) * 0.35 : 0), p.getZ(i) * k + s * 0.10);
  }
  g.computeVertexNormals();
  return g;
}

// Rigid debris with velocity, spin and a bounce on the ground.
class DebrisPool {
  constructor(max, heightFn) {
    this.max = max;
    this.heightFn = heightFn;
    const m = new THREE.MeshStandardMaterial({ roughness: 0.9, flatShading: true });
    this.mesh = new THREE.InstancedMesh(splinter(), m, max);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.castShadow = true;
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    this.items = [];
    for (let i = 0; i < max; i++) {
      this.items.push({ alive: false, p: new THREE.Vector3(), v: new THREE.Vector3(), q: new THREE.Quaternion(), w: new THREE.Vector3(), s: new THREE.Vector3(1, 1, 1), life: 0, rest: false });
      this.mesh.setColorAt(i, new THREE.Color(1, 1, 1));
    }
    this.cursor = 0;
    this._m = new THREE.Matrix4();
    this._s = new THREE.Vector3();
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
    this.mesh.setColorAt(i, color);
    this.mesh.instanceColor.needsUpdate = true;
  }
  update(dt) {
    let any = false;
    for (let i = 0; i < this.max; i++) {
      const it = this.items[i];
      if (!it.alive) continue;
      any = true;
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
      this._m.compose(it.p, it.q, this._s.copy(it.s).multiplyScalar(clamp(it.life / 0.6, 0, 1)));
      this.mesh.setMatrixAt(i, this._m);
    }
    this.mesh.visible = any;
    if (any) this.mesh.instanceMatrix.needsUpdate = true;
  }
  clear() {
    for (let i = 0; i < this.max; i++) { this.items[i].alive = false; this.mesh.setMatrixAt(i, this._zero); }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

const C = (hex) => new THREE.Color(hex);
const PRESET = {
  spark: C(0xffc46a), sparkHot: C(0xffe6b0), blood: C(0xd8d8d8), ember: C(0xff7a2a), smoke: C(0x7a7068), dust: C(0xb8a68a),
  snow: C(0xf2f6fa), splash: C(0xeaf6ff), ki: C(0x7ae0ff), petal: C(0xf6b8cc), leaf: C(0x7a9a3a), gold: C(0xffd25a), red: C(0xff3030),
  violet: C(0xb06cff), heal: C(0x7aff9a), ink: C(0x16121a), white: C(0xffffff),
};

export class Particles {
  constructor(scene, heightFn) {
    this.scene = scene;
    this.density = 1;
    this.glow = new PointPool(1400, true);
    this.soft = new PointPool(1200, false);
    this.streaks = new SparkPool(360);
    this.marks = new MarkPool(36);
    this.debris = new DebrisPool(260, heightFn);
    scene.add(this.glow.points, this.soft.points, this.streaks.lines, this.marks.mesh, this.debris.mesh);
    this.r = rng(99);
    this._v = new THREE.Vector3();
    this._s = new THREE.Vector3();
    this.setHeightFn(heightFn);
  }
  setHeightFn(fn) { this.debris.heightFn = this.soft.heightFn = this.streaks.heightFn = fn; }
  setScale(h) {
    const k = h * 0.0087;
    this.glow.material.uniforms.uScale.value = k;
    this.soft.material.uniforms.uScale.value = k;
  }
  n(count) { return Math.max(1, Math.round(count * this.density)); }

  update(dt) { for (const p of [this.glow, this.soft, this.streaks, this.marks, this.debris]) p.update(dt); }
  clear() { for (const p of [this.glow, this.soft, this.streaks, this.marks, this.debris]) p.clear(); }

  // ---------------------------------------------------------------- effect recipes
  sparks(p, dir = null, count = 18, color = PRESET.spark, speed = 7) {
    const r = this.r;
    for (let i = 0; i < this.n(count); i++) {
      let vx = r.range(-1, 1), vy = r.range(-0.2, 1.2), vz = r.range(-1, 1);
      if (dir) { vx += dir.x * 1.5; vy += dir.y * 1.5; vz += dir.z * 1.5; }
      const s = speed * r.range(0.3, 1.25);
      this.streaks.spawn(p.x, p.y, p.z, vx * s, vy * s, vz * s, r.range(0.2, 0.65), color, r.range(0.02, 0.045));
    }
    this.glow.spawn(p.x, p.y, p.z, 0, 0, 0, { life: 0.1, size: 70, endSize: 30, color, alpha: 0.7, fadeIn: 0 });
  }
  hitBurst(p, dir, heavy = false) {
    // Non-graphic impact, like a brush hitting paper: a star, a stroke, ink and sparks.
    this.sparks(p, dir, heavy ? 30 : 16, PRESET.sparkHot, heavy ? 9 : 6.5);
    const r = this.r;
    this.marks.spawn(p, { kind: 'star', life: heavy ? 0.2 : 0.15, size: heavy ? 90 : 60, endSize: heavy ? 300 : 190, color: PRESET.sparkHot, alpha: 0.9 });
    this.marks.spawn(p, { kind: 'slash', life: 0.2, size: heavy ? 150 : 100, endSize: heavy ? 260 : 170, color: PRESET.white, alpha: 0.32 });
    this.glow.spawn(p.x, p.y, p.z, 0, 0, 0, { life: 0.14, size: heavy ? 150 : 100, endSize: 40, color: PRESET.sparkHot, alpha: 0.65, fadeIn: 0 });
    if (heavy) this.marks.spawn(p, { kind: 'ring', life: 0.28, size: 60, endSize: 330, color: PRESET.spark, alpha: 0.45 });
    for (let i = 0; i < this.n(heavy ? 3 : 1); i++) this.soft.spawn(p.x, p.y, p.z, r.range(-0.6, 0.6) + dir.x * 1.6, r.range(0.2, 1), r.range(-0.6, 0.6) + dir.z * 1.6, { cell: CELL.splat, life: r.range(0.25, 0.4), size: 26, endSize: r.range(60, heavy ? 120 : 80), color: PRESET.ink, alpha: 0.75, drag: 3, fadeIn: 0 });
    for (let i = 0; i < this.n(heavy ? 7 : 3); i++) this.soft.spawn(p.x, p.y, p.z, r.range(-1, 1) + dir.x * 2, r.range(0, 1), r.range(-1, 1) + dir.z * 2, { life: r.range(0.4, 0.8), size: 30, endSize: 100, color: PRESET.dust, alpha: 0.4, drag: 3 });
  }
  clash(p) {
    this.sparks(p, null, 40, PRESET.spark, 10);
    this.marks.spawn(p, { kind: 'star', life: 0.16, size: 70, endSize: 240, color: PRESET.sparkHot, alpha: 0.9 });
    this.glow.spawn(p.x, p.y, p.z, 0, 0, 0, { cell: CELL.glint, life: 0.24, size: 260, endSize: 90, color: PRESET.sparkHot, alpha: 1, fadeIn: 0, spin: 3 });
  }
  parryFlash(p) {
    this.clash(p);
    const r = this.r;
    this.marks.spawn(p, { kind: 'enso', life: 0.55, size: 90, endSize: 340, color: PRESET.ki, alpha: 1, spin: 2.5 });
    this.marks.spawn(p, { kind: 'ring', life: 0.35, size: 60, endSize: 460, color: PRESET.ki, alpha: 0.6 });
    this.glow.spawn(p.x, p.y, p.z, 0, 0, 0, { cell: CELL.glint, life: 0.45, size: 420, endSize: 120, color: PRESET.ki, alpha: 1, fadeIn: 0, rot: 0.4, spin: -1 });
    for (let i = 0; i < this.n(24); i++) {
      const a = (i / 24) * Math.PI * 2;
      this.streaks.spawn(p.x, p.y, p.z, Math.cos(a) * 8, r.range(-0.5, 2.5), Math.sin(a) * 8, r.range(0.3, 0.55), PRESET.ki, 0.05);
    }
  }
  dust(p, count = 10, color = PRESET.dust, spread = 1, size = 80) {
    const r = this.r;
    for (let i = 0; i < this.n(count); i++) this.soft.spawn(p.x + r.range(-0.3, 0.3) * spread, p.y + r.range(0, 0.3), p.z + r.range(-0.3, 0.3) * spread, r.range(-1.5, 1.5) * spread, r.range(0.2, 1.2), r.range(-1.5, 1.5) * spread, { life: r.range(0.7, 1.4), size: size * 0.5, endSize: size * r.range(1.2, 1.9), color, alpha: 0.42, drag: 2.5 });
  }
  shockwave(p, radius = 4, color = PRESET.dust) {
    const r = this.r, n = this.n(28);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + r.range(-0.1, 0.1), s = radius * r.range(1.8, 2.5);
      this.soft.spawn(p.x, p.y + 0.25, p.z, Math.cos(a) * s, r.range(0.4, 1.8), Math.sin(a) * s, { life: r.range(0.6, 1.1), size: 60, endSize: r.range(150, 240), color, alpha: 0.5, drag: 3.5 });
    }
    const flat = { x: p.x, y: p.y + 0.12, z: p.z };
    this.marks.spawn(flat, { kind: 'ring', flat: true, life: 0.5, size: 60, endSize: radius * 230, color: PRESET.spark, alpha: 0.7 });
    this.marks.spawn(flat, { kind: 'star', flat: true, life: 0.4, size: radius * 50, endSize: radius * 150, color: PRESET.sparkHot, alpha: 0.55 });
  }
  smokeBomb(p, color = C(0x8a7fa0), big = 1) {
    const r = this.r;
    for (let i = 0; i < this.n(24 * big); i++) this.soft.spawn(p.x + r.range(-0.4, 0.4), p.y + r.range(0.1, 1.4), p.z + r.range(-0.4, 0.4), r.range(-2.5, 2.5) * big, r.range(0, 1.6), r.range(-2.5, 2.5) * big, { life: r.range(1.0, 1.9), size: 90 * big, endSize: r.range(200, 320) * big, color, alpha: 0.8, drag: 2.2 });
    for (let i = 0; i < this.n(12); i++) this.streaks.spawn(p.x, p.y + 0.8, p.z, r.range(-4, 4), r.range(0, 4), r.range(-4, 4), r.range(0.3, 0.6), PRESET.violet, 0.04);
  }
  embers(p, count = 6, spread = 1) {
    const r = this.r;
    for (let i = 0; i < this.n(count); i++) this.glow.spawn(p.x + r.range(-0.5, 0.5) * spread, p.y, p.z + r.range(-0.5, 0.5) * spread, r.range(-0.7, 0.7), r.range(1.2, 3), r.range(-0.7, 0.7), { life: r.range(1, 2.4), size: r.range(8, 18), endSize: 3, color: PRESET.ember, alpha: 1, drag: 0.4, gravity: -0.3 });
  }
  explosion(p) {
    const r = this.r;
    // The fireball itself is a simulation, seen from three sides at once so it never looks flat.
    for (let i = 0; i < 3; i++) this.soft.spawn(p.x + r.range(-0.6, 0.6), p.y + 1.5 + i * 0.3, p.z + r.range(-0.6, 0.6), 0, 0.5, 0, { cell: CELL.blast, frames: FRAMES.blast, life: 1.05 + i * 0.22, size: 430 + i * 70, endSize: 620, color: C(0xffffff).multiplyScalar(1.7), alpha: 1, rot: r.range(-0.35, 0.35), spin: 0, fadeIn: 0 });
    for (let i = 0; i < this.n(14); i++) this.soft.spawn(p.x, p.y + 0.8, p.z, r.range(-3, 3), r.range(1, 4), r.range(-3, 3), { life: r.range(1.4, 2.8), size: 110, endSize: 420, color: PRESET.smoke, alpha: 0.65, drag: 1.8, fadeIn: 0.25 });
    const c = { x: p.x, y: p.y + 0.6, z: p.z };
    this.sparks(c, null, 56, PRESET.ember, 12);
    this.embers(c, 22, 2.4);
    this.marks.spawn({ x: p.x, y: p.y + 0.14, z: p.z }, { kind: 'ring', flat: true, life: 0.55, size: 100, endSize: 1000, color: PRESET.ember, alpha: 0.9 });
    this.glow.spawn(p.x, p.y + 1, p.z, 0, 0, 0, { life: 0.28, size: 900, endSize: 300, color: PRESET.ember, alpha: 0.8, fadeIn: 0 });
  }
  splash(p, count = 10) {
    const r = this.r;
    for (let i = 0; i < this.n(count); i++) this.soft.spawn(p.x, p.y, p.z, r.range(-1.2, 1.2), r.range(1.5, 3.5), r.range(-1.2, 1.2), { cell: CELL.dot, life: r.range(0.4, 0.75), size: r.range(12, 24), endSize: 10, color: PRESET.splash, alpha: 1, gravity: 9 });
    this.soft.spawn(p.x, p.y + 0.1, p.z, 0, 0.6, 0, { life: 0.5, size: 60, endSize: 140, color: PRESET.splash, alpha: 0.45 });
    this.marks.spawn({ x: p.x, y: p.y + 0.06, z: p.z }, { kind: 'ring', flat: true, life: 0.6, size: 20, endSize: 130, color: PRESET.splash, alpha: 0.3 });
  }
  leaves(p, count = 12, color = PRESET.leaf, cells = [CELL.bamboo, CELL.bamboo]) {
    const r = this.r;
    for (let i = 0; i < this.n(count); i++) this.soft.spawn(p.x + r.range(-0.5, 0.5), p.y + r.range(0, 1), p.z + r.range(-0.5, 0.5), r.range(-2, 2), r.range(0.5, 3), r.range(-2, 2), { cell: cells[i % 2], life: r.range(1.4, 2.6), size: r.range(20, 32), color: color.clone().multiplyScalar(r.range(0.8, 1.25)), alpha: 1, gravity: 1.6, drag: 1.8, spin: r.range(-6, 6) });
  }
  petals(p, count = 20) { this.leaves(p, count, PRESET.petal, [CELL.petal, CELL.petal2]); }
  magic(p, color = PRESET.ki, count = 30, radius = 1.5) {
    const r = this.r;
    for (let i = 0; i < this.n(count); i++) {
      const a = r.range(0, Math.PI * 2), d = r.range(0.2, radius), glint = r() < 0.3;
      this.glow.spawn(p.x + Math.cos(a) * d, p.y + r.range(0, 1.8), p.z + Math.sin(a) * d, Math.cos(a) * 0.5, r.range(0.5, 2.5), Math.sin(a) * 0.5, { cell: glint ? CELL.glint : CELL.dot, life: r.range(0.5, 1.1), size: glint ? r.range(30, 60) : r.range(12, 34), endSize: 0, color, drag: 1.5, spin: glint ? 2 : 0 });
    }
  }
  ring(p, radius, color = PRESET.ki, count = 40, up = 0.5) {
    const n = this.n(count), flat = { x: p.x, y: p.y + 0.14, z: p.z };
    this.marks.spawn(flat, { kind: 'enso', flat: true, life: 0.7, size: 80, endSize: radius * 230, color, alpha: 1, spin: 1.5 });
    this.marks.spawn(flat, { kind: 'ring', flat: true, life: 0.45, size: 80, endSize: radius * 260, color, alpha: 0.7 });
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      this.glow.spawn(p.x + Math.cos(a) * 0.3, p.y + 0.4, p.z + Math.sin(a) * 0.3, Math.cos(a) * radius * 2.5, up, Math.sin(a) * radius * 2.5, { life: 0.5, size: 36, endSize: 6, color, drag: 4 });
    }
  }
  pickup(p, color) {
    this.magic(p, color, 18, 0.6);
    this.marks.spawn({ x: p.x, y: p.y + 0.6, z: p.z }, { kind: 'enso', life: 0.45, size: 40, endSize: 170, color, alpha: 0.8, spin: 3 });
    this.glow.spawn(p.x, p.y + 0.6, p.z, 0, 0, 0, { cell: CELL.glint, life: 0.35, size: 220, endSize: 40, color, fadeIn: 0, spin: 2 });
  }
  dissolve(p, color = PRESET.ink, count = 40) {
    // Defeated enemies turn to ink and burnt paper that the wind carries off.
    const r = this.r;
    for (let i = 0; i < this.n(count); i++) {
      const flake = i % 3 > 0;
      this.soft.spawn(p.x + r.range(-0.4, 0.4), p.y + r.range(0, 1.8), p.z + r.range(-0.4, 0.4), r.range(-0.7, 0.7), r.range(0.4, 1.9), r.range(-0.7, 0.7), { cell: flake ? CELL.flake : CELL.puff, frames: flake ? 0 : FRAMES.puff, life: r.range(1, 2.3), size: flake ? r.range(7, 17) : 40, endSize: flake ? 3 : 120, color, alpha: flake ? 0.95 : 0.55, drag: 0.8, gravity: -0.4, spin: flake ? r.range(-5, 5) : 0 });
    }
  }
  footstep(p, surface) {
    if (surface === 'water' || surface === 'puddle') this.splash(p, 5);
    else if (surface === 'snow') this.dust(p, 3, PRESET.snow, 0.4, 40);
    else if (surface === 'dirt' || surface === 'sand') this.dust(p, 2, PRESET.dust, 0.3, 30);
  }
  shard(pos, vel, size, color, life) { this.debris.spawn(pos, vel, size, color, life); }
}
export { PRESET as FX_COLORS };
