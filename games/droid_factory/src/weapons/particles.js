/*
 * Pooled CPU particles drawn as one THREE.Points per system (one draw call each).
 * Used for sparks, fire, smoke, snow, embers, debris and impact bursts.
 */
import * as THREE from "three";
import { Settings } from "../core/settings.js";

const VERT = /* glsl */ `
attribute float aSize;
attribute float aAlpha;
attribute vec3 aColor;
varying float vAlpha;
varying vec3 vColor;
uniform float uScale;
void main() {
  vAlpha = aAlpha;
  vColor = aColor;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_PointSize = aSize * uScale / max(0.1, -mv.z);
  gl_Position = projectionMatrix * mv;
}`;

const FRAG = /* glsl */ `
varying float vAlpha;
varying vec3 vColor;
uniform float uSoft;
void main() {
  vec2 d = gl_PointCoord - 0.5;
  float r = length(d) * 2.0;
  float a = uSoft > 0.5 ? smoothstep(1.0, 0.0, r) * 0.8 : smoothstep(1.0, 0.25, r);
  if (a * vAlpha < 0.01) discard;
  gl_FragColor = vec4(vColor * (uSoft > 0.5 ? 1.0 : 1.0 + (1.0 - r) * 1.5), a * vAlpha);
}`;

const tmpC = new THREE.Color();

export class Particles {
  /** opts: { additive=true, soft=false } */
  constructor(scene, max = 1000, opts = {}) {
    this.max = max;
    this.n = 0;
    this.p = new Float32Array(max * 3);
    this.v = new Float32Array(max * 3);
    this.life = new Float32Array(max);
    this.maxLife = new Float32Array(max);
    this.size0 = new Float32Array(max);
    this.size1 = new Float32Array(max);
    this.grav = new Float32Array(max);
    this.drag = new Float32Array(max);
    this.col = new Float32Array(max * 3);
    this.alpha0 = new Float32Array(max);
    const g = new THREE.BufferGeometry();
    this.posAttr = new THREE.BufferAttribute(new Float32Array(max * 3), 3).setUsage(THREE.DynamicDrawUsage);
    this.sizeAttr = new THREE.BufferAttribute(new Float32Array(max), 1).setUsage(THREE.DynamicDrawUsage);
    this.alphaAttr = new THREE.BufferAttribute(new Float32Array(max), 1).setUsage(THREE.DynamicDrawUsage);
    this.colAttr = new THREE.BufferAttribute(new Float32Array(max * 3), 3).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute("position", this.posAttr);
    g.setAttribute("aSize", this.sizeAttr);
    g.setAttribute("aAlpha", this.alphaAttr);
    g.setAttribute("aColor", this.colAttr);
    g.setDrawRange(0, 0);
    const additive = opts.additive !== false;
    this.mat = new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader: FRAG,
      uniforms: { uScale: { value: 300 }, uSoft: { value: opts.soft ? 1 : 0 } },
      transparent: true, depthWrite: false,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    });
    this.points = new THREE.Points(g, this.mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = additive ? 5 : 4;
    scene.add(this.points);
  }

  /**
   * opts: { speed, dir:Vector3, spread (0..1), up, life, color, color2, size, size1, gravity, drag, alpha, jitter }
   */
  emit(pos, count, o = {}) {
    const q = Settings.quality().particles;
    const n = Math.max(1, Math.round(count * q));
    const c1 = tmpC.set(o.color ?? 0xffffff);
    const r1 = c1.r, g1 = c1.g, b1 = c1.b;
    let r2 = r1, g2 = g1, b2 = b1;
    if (o.color2 !== undefined) { tmpC.set(o.color2); r2 = tmpC.r; g2 = tmpC.g; b2 = tmpC.b; }
    for (let k = 0; k < n; k++) {
      let i = this.n;
      if (i >= this.max) {
        // recycle the oldest-looking slot
        i = (Math.random() * this.max) | 0;
      } else this.n++;
      const j = o.jitter || 0;
      this.p[i * 3] = pos.x + (Math.random() - 0.5) * j;
      this.p[i * 3 + 1] = pos.y + (Math.random() - 0.5) * j;
      this.p[i * 3 + 2] = pos.z + (Math.random() - 0.5) * j;
      const sp = (o.speed ?? 3) * (0.35 + Math.random() * 0.65);
      let dx = Math.random() * 2 - 1, dy = Math.random() * 2 - 1, dz = Math.random() * 2 - 1;
      const L = Math.hypot(dx, dy, dz) || 1;
      dx /= L; dy /= L; dz /= L;
      if (o.dir) {
        const s = o.spread ?? 0.4;
        dx = o.dir.x + dx * s; dy = o.dir.y + dy * s; dz = o.dir.z + dz * s;
        const L2 = Math.hypot(dx, dy, dz) || 1;
        dx /= L2; dy /= L2; dz /= L2;
      }
      this.v[i * 3] = dx * sp;
      this.v[i * 3 + 1] = dy * sp + (o.up || 0) * (0.5 + Math.random() * 0.5);
      this.v[i * 3 + 2] = dz * sp;
      const life = (o.life ?? 0.6) * (0.6 + Math.random() * 0.4);
      this.life[i] = life;
      this.maxLife[i] = life;
      this.size0[i] = (o.size ?? 0.08) * (0.7 + Math.random() * 0.6);
      this.size1[i] = o.size1 !== undefined ? o.size1 * (0.7 + Math.random() * 0.6) : this.size0[i] * 0.3;
      this.grav[i] = o.gravity ?? 0;
      this.drag[i] = o.drag ?? 1.5;
      const m = Math.random();
      this.col[i * 3] = r1 + (r2 - r1) * m;
      this.col[i * 3 + 1] = g1 + (g2 - g1) * m;
      this.col[i * 3 + 2] = b1 + (b2 - b1) * m;
      this.alpha0[i] = o.alpha ?? 1;
    }
  }

  update(dt) {
    this.mat.uniforms.uScale.value = window.innerHeight * Particles.dpr * 1.1;
    const P = this.posAttr.array, S = this.sizeAttr.array, A = this.alphaAttr.array, C = this.colAttr.array;
    let w = 0;
    for (let i = 0; i < this.n; i++) {
      let life = this.life[i] - dt;
      if (life <= 0) continue;
      // compact live particles to the front
      if (w !== i) {
        this.p[w * 3] = this.p[i * 3]; this.p[w * 3 + 1] = this.p[i * 3 + 1]; this.p[w * 3 + 2] = this.p[i * 3 + 2];
        this.v[w * 3] = this.v[i * 3]; this.v[w * 3 + 1] = this.v[i * 3 + 1]; this.v[w * 3 + 2] = this.v[i * 3 + 2];
        this.maxLife[w] = this.maxLife[i]; this.size0[w] = this.size0[i]; this.size1[w] = this.size1[i];
        this.grav[w] = this.grav[i]; this.drag[w] = this.drag[i]; this.alpha0[w] = this.alpha0[i];
        this.col[w * 3] = this.col[i * 3]; this.col[w * 3 + 1] = this.col[i * 3 + 1]; this.col[w * 3 + 2] = this.col[i * 3 + 2];
      }
      this.life[w] = life;
      const k = Math.exp(-this.drag[w] * dt);
      this.v[w * 3] *= k; this.v[w * 3 + 1] = this.v[w * 3 + 1] * k - this.grav[w] * dt; this.v[w * 3 + 2] *= k;
      this.p[w * 3] += this.v[w * 3] * dt;
      this.p[w * 3 + 1] += this.v[w * 3 + 1] * dt;
      this.p[w * 3 + 2] += this.v[w * 3 + 2] * dt;
      if (this.p[w * 3 + 1] < 0.02 && this.grav[w] > 0) {
        this.p[w * 3 + 1] = 0.02;
        this.v[w * 3 + 1] *= -0.3;
        this.v[w * 3] *= 0.6; this.v[w * 3 + 2] *= 0.6;
      }
      const f = life / this.maxLife[w];
      P[w * 3] = this.p[w * 3]; P[w * 3 + 1] = this.p[w * 3 + 1]; P[w * 3 + 2] = this.p[w * 3 + 2];
      S[w] = this.size1[w] + (this.size0[w] - this.size1[w]) * f;
      A[w] = this.alpha0[w] * Math.min(1, f * 2.5);
      C[w * 3] = this.col[w * 3]; C[w * 3 + 1] = this.col[w * 3 + 1]; C[w * 3 + 2] = this.col[w * 3 + 2];
      w++;
    }
    this.n = w;
    const g = this.points.geometry;
    g.setDrawRange(0, w);
    this.posAttr.needsUpdate = true;
    this.sizeAttr.needsUpdate = true;
    this.alphaAttr.needsUpdate = true;
    this.colAttr.needsUpdate = true;
  }

  clear() {
    this.n = 0;
    this.points.geometry.setDrawRange(0, 0);
  }

  dispose() {
    this.points.parent && this.points.parent.remove(this.points);
    this.points.geometry.dispose();
    this.mat.dispose();
  }
}

/** Renderer pixel ratio (gl_PointSize is in device pixels). Set by the renderer owner. */
Particles.dpr = 1;

export { Particles as Sparks };
