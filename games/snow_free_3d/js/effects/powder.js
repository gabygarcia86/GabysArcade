// Snow in the air: spray from the board, bursts, clouds behind Bigfoot and the falling flakes. The
// graphics card moves every particle by itself; the game only writes the moment each one starts.
import * as THREE from 'three';
import { texture } from '../core/assets.js';
import { G, FOG } from './shading.js';

const BOX = new THREE.Vector3(46, 26, 46); // the flakes fill a box around the camera and wrap around in it

// Whole clouds of powder for hard landings, falls and Bigfoot: a smoke simulation from Blender
// (blender/pipeline/powder_sim.py), played as an animation that the game's own sun lights.
const CLOUDS = 14;
class Clouds {
  constructor(scene) {
    const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0); g.index = q.index; g.setAttribute('position', q.attributes.position); this.head = 0; this.scene = scene;
    this.a = [0, 1].map((i) => { const b = new THREE.InstancedBufferAttribute(new Float32Array(CLOUDS * 4), 4); b.setUsage(THREE.DynamicDrawUsage); g.setAttribute(`a${i}`, b); return b; }); g.instanceCount = CLOUDS; this.mat = new THREE.ShaderMaterial({ uniforms: { ...G, uMap: { value: texture('burst') }, uAmb: { value: new THREE.Color() }, uGrade: { value: 0.2 } }, transparent: true, depthWrite: false,
      vertexShader: `attribute vec4 a0, a1; varying vec3 vP; varying vec3 vW; varying vec2 vK; uniform float uTime, uGrade; uniform vec3 uWind;
        void main(){ float size = abs(a1.z), life = 0.75 + size * 0.16, age = uTime - a0.w, k = age / life; vW = vec3(0.0); vP = vec3(0.0); vK = vec2(0.0); if (k < 0.0 || k > 1.0 || size < 0.01) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
          float go = (1.0 - exp(-2.4 * age)) / 2.4; vec3 p = a0.xyz + vec3(a1.x, 0.0, a1.y) * go + uWind * age * age * 0.25; p.y += a1.y * go * uGrade; vec3 r = normalize(vec3(viewMatrix[0][0], 0.0, viewMatrix[2][0])); size *= 1.0 + k * 0.22;
          vP = vec3(a1.z < 0.0 ? 0.5 - position.x : position.x + 0.5, position.y, sign(a1.z)); p += r * position.x * size + vec3(0.0, (position.y * 0.667 - 0.05) * size, 0.0); vW = p; vec4 mv = viewMatrix * vec4(p, 1.0); float gas = step(1.5, a1.w); vK = vec2(pow(k, 0.72) * 28.99, (a1.w - gas * 2.0) * (1.0 - k * k) * smoothstep(mix(3.0, 1.6, gas), mix(6.8, 3.8, gas), -mv.z) + gas * 2.0); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `varying vec3 vP; varying vec3 vW; varying vec2 vK; uniform sampler2D uMap; uniform vec3 uSunCol, uAmb; ${FOG}
        vec4 cell(float f){ return texture2D(uMap, (vec2(mod(f, 6.0), floor(f / 6.0)) + vec2(vP.x, 1.0 - vP.y)) / vec2(6.0, 5.0)); }
        void main(){ float gas = step(1.5, vK.y), f = floor(vK.x); vec4 t = mix(cell(f), cell(f + 1.0), vK.x - f); float a = t.a * (vK.y - gas * 2.0); if (a < 0.004) discard; vec3 n = vec3((t.rg * 2.0 - 1.0) * vec2(vP.z, 1.0), 0.0); n.z = sqrt(max(1.0 - dot(n.xy, n.xy), 0.0)); vec3 L = (viewMatrix * vec4(uSunDir, 0.0)).xyz; float bk = pow(max(dot(normalize(vW - cameraPosition), uSunDir), 0.0), 4.0);
          vec3 col = mix(vec3(0.90, 0.94, 0.99), vec3(0.50, 0.72, 0.16), gas) * (uAmb * (1.12 + 0.38 * n.y) + uSunCol * (pow(max(dot(n, L) * 0.55 + 0.45, 0.0), 2.0) * 0.95 + 0.06 + bk * (1.0 - t.b) * (1.0 - t.b) * 1.3)); gl_FragColor = vec4(haze(col, vW), a);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }` });
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 5; scene.add(this.mesh); this.until = 0;
  }
  add(x, y, z, vx, vz, size, alpha) { const i = this.head * 4, [p, v] = this.a; p.array.set([x, y, z, G.uTime.value], i); v.array.set([vx, vz, Math.random() < 0.5 ? -size : size, alpha], i); p.needsUpdate = v.needsUpdate = true; this.head = (this.head + 1) % CLOUDS; this.until = Math.max(this.until, G.uTime.value + 0.75 + size * 0.16); }
  shift(dy, dz) { const p = this.a[0]; for (let i = 0; i < CLOUDS; i++) { p.array[i * 4 + 1] += dy; p.array[i * 4 + 2] += dz; } p.needsUpdate = true; }
  clear() { this.a[1].array.fill(0); this.a[1].needsUpdate = true; this.until = 0; }
  dispose() { this.scene.remove(this.mesh); this.mesh.geometry.dispose(); this.mat.dispose(); }
}

export class Powder {
  constructor(scene) { this.scene = scene; this.cap = 0; this.head = 0; this.from = 0; this.count = 0; this.amount = 1; this.mesh = null; this.sum = 0; }
  configure(gfx) {
    this.amount = gfx.particles; const cap = Math.round(3600 * gfx.particles); if (cap !== this.cap) { this.cap = cap; this._make(); }
    if (gfx.effects !== 'low') this.clouds ??= new Clouds(this.scene); else if (this.clouds) { this.clouds.dispose(); this.clouds = null; }
  }
  _make() {
    if (this.mesh) { this.scene.remove(this.mesh); this.mesh.geometry.dispose(); } const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1); g.index = q.index; g.setAttribute('position', q.attributes.position);
    this.a = [0, 1, 2, 3].map((i) => { const b = new THREE.InstancedBufferAttribute(new Float32Array(this.cap * 4), 4); b.setUsage(THREE.DynamicDrawUsage); g.setAttribute(`a${i}`, b); return b; }); g.instanceCount = this.cap; this.a[0].array.fill(-1000);
    this.mat ??= new THREE.ShaderMaterial({ uniforms: { ...G, uMap: { value: texture('puffs') }, uAmb: { value: new THREE.Color() } }, transparent: true, depthWrite: false,
      vertexShader: `attribute vec4 a0, a1, a2, a3; varying vec2 vUv2; varying vec4 vC; varying vec3 vW; varying float vR; uniform float uTime; uniform vec3 uWind;
        void main(){ float age = uTime - a0.w, k = age / a1.w; vUv2 = position.xy + 0.5; vR = a2.z + age * a2.w; vW = vec3(0.0); vC = vec4(0.0);
          if (k < 0.0 || k > 1.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
          float drag = a3.w; vec3 p = a0.xyz + a1.xyz * (1.0 - exp(-drag * age)) / drag + uWind * age * age * 0.10 * drag; p.y -= a3.z * age * age * 0.5;
          float s = mix(a2.x, a2.y, sqrt(k)); vec4 mv = viewMatrix * vec4(p, 1.0); float c = cos(vR), n = sin(vR); vec2 q = mat2(c, n, -n, c) * position.xy * s; mv.xy += q; vW = p; vC = vec4(a3.x, a3.y * (1.0 - k) * smoothstep(0.0, 0.06, k) * smoothstep(0.7, 2.6, -mv.z), k, 0.0); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `varying vec2 vUv2; varying vec4 vC; varying vec3 vW; varying float vR; uniform sampler2D uMap; uniform vec3 uSunCol, uAmb; ${FOG}
        void main(){ float cell = floor(vC.x + 0.1), gas = step(7.5, cell), a, th; cell -= gas * 8.0; vec3 n; if (cell > 3.5) { vec2 d = vUv2 * 2.0 - 1.0; float r = dot(d, d); a = smoothstep(1.0, 0.55, r); th = 0.5; n = vec3(d, sqrt(max(1.0 - r, 0.0))); }
          else { vec4 t = texture2D(uMap, (vUv2 + vec2(mod(cell, 2.0), floor(cell * 0.5))) * 0.5); a = t.a; th = t.b; n = vec3(t.rg * 2.0 - 1.0, 0.0); n.z = sqrt(max(1.0 - dot(n.xy, n.xy), 0.0)); }
          a *= vC.y; if (a < 0.004) discard; float c = cos(vR), s = sin(vR); n.xy = mat2(c, s, -s, c) * n.xy; vec3 L = (viewMatrix * vec4(uSunDir, 0.0)).xyz; float bk = pow(max(dot(normalize(vW - cameraPosition), uSunDir), 0.0), 4.0);
          vec3 col = mix(vec3(0.90, 0.94, 0.99), vec3(0.52, 0.74, 0.17), gas) * (uAmb + uSunCol * (max(dot(n, L), 0.0) * 0.55 + 0.26 + bk * (1.0 - th) * 0.9)); gl_FragColor = vec4(haze(col, vW), a);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }` });
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 6; this.scene.add(this.mesh); this.head = 0; this.from = 0; this.count = 0;
  }
  // One particle. cell: 0 to 3 a soft puff, 4 a small lump of snow, 8 to 11 a green puff (the gags in the menu).
  add(x, y, z, vx, vy, vz, life, s0, s1, alpha, cell = (Math.random() * 4) | 0, gravity = 2.2, drag = 2.4) {
    const i = this.head * 4, [p, v, m, k] = this.a; p.array[i] = x; p.array[i + 1] = y; p.array[i + 2] = z; p.array[i + 3] = G.uTime.value; v.array[i] = vx; v.array[i + 1] = vy; v.array[i + 2] = vz; v.array[i + 3] = life; m.array[i] = s0; m.array[i + 1] = s1; m.array[i + 2] = Math.random() * 6.28; m.array[i + 3] = (Math.random() - 0.5) * 1.6; k.array[i] = cell; k.array[i + 1] = alpha; k.array[i + 2] = gravity; k.array[i + 3] = drag;
    this.head = (this.head + 1) % this.cap; this.count++;
  }
  chance(n) { this.sum = n * this.amount; const k = Math.floor(this.sum); return k + (Math.random() < this.sum - k ? 1 : 0); }
  // A burst in all directions, as from a fall or a smashed snowman.
  // around: true when the rider is in the middle of it. The clouds then roll out to both sides, so the rider stays in sight.
  burst(x, y, z, n, power = 5, size = 1, vx = 0, vz = 0, around = false) {
    if (this.clouds && (n > 23 || size > 1.6)) { const w = Math.min(8, Math.max(1.8, power * size * 0.42)); if (around) for (const k of [-1, 1]) this.clouds.add(x + k * w * 0.44, y - 0.1, z - 0.2, vx * 0.5 + k * 2.2, vz * 0.5, w * 0.95, 0.82); else this.clouds.add(x, y - 0.1, z, vx * 0.45, vz * 0.45, w, n > 23 ? 0.8 : 0.5); }
    for (let i = this.chance(this.clouds && n > 23 ? n * 0.22 : n); i > 0; i--) { const a = Math.random() * 6.28, u = Math.random(), h = power * (0.3 + Math.random() * 0.8), c = Math.cos(a) * h * (0.4 + u), d = Math.sin(a) * h * (0.4 + u); this.add(x + c * 0.05, y + 0.1 + u * 0.3, z + d * 0.05, c + vx * 0.5, h * (0.35 + u * 0.8), d + vz * 0.5, 0.7 + u * 1.1, 0.25 * size, (0.9 + u * 1.5) * size, 0.5 + u * 0.3); }
    for (let i = this.chance(n * 0.6); i > 0; i--) { const a = Math.random() * 6.28, h = power * (0.4 + Math.random()); this.add(x, y + 0.2, z, Math.cos(a) * h + vx * 0.6, h * (0.6 + Math.random() * 0.7), Math.sin(a) * h + vz * 0.6, 0.6 + Math.random() * 0.7, 0.05 * size, 0.03 * size, 1, 4, 12, 0.7); }
  }
  shift(dy, dz) { this.clouds?.shift(dy, dz); const p = this.a[0]; for (let i = 0; i < this.cap; i++) { p.array[i * 4 + 1] += dy; p.array[i * 4 + 2] += dz; } p.clearUpdateRanges(); p.needsUpdate = true; this.full = true; }
  clear() { this.clouds?.clear(); if (!this.a) return; this.a[0].array.fill(-1000); this.a[0].clearUpdateRanges(); this.a[0].needsUpdate = true; this.full = true; }
  flush(hemi) { // sends only what is new
    this.mat.uniforms.uAmb.value.copy(hemi.color).lerp(hemi.groundColor, 0.45).multiplyScalar(hemi.intensity * 0.31); if (this.clouds) { const c = this.clouds; c.mat.uniforms.uAmb.value.copy(this.mat.uniforms.uAmb.value); c.mat.uniforms.uGrade.value = this.grade || 0; c.mesh.visible = c.until > G.uTime.value; } if (!this.count) return; const n = Math.min(this.count, this.cap), from = this.from;
    for (const b of this.a) { if (!this.full) { b.clearUpdateRanges(); if (from + n <= this.cap) b.addUpdateRange(from * 4, n * 4); else { b.addUpdateRange(from * 4, (this.cap - from) * 4); b.addUpdateRange(0, (from + n - this.cap) * 4); } } b.needsUpdate = true; } this.full = false; this.from = this.head; this.count = 0;
  }
}

export class Snowfall {
  constructor(scene) { this.scene = scene; this.off = new THREE.Vector3(); this.vel = new THREE.Vector3(); this.max = 0; this.density = 0.5; this.u = { uOff: { value: this.off }, uRel: { value: new THREE.Vector3() }, uBox: { value: BOX }, uAmb: { value: new THREE.Color() }, uBig: { value: 1 } }; }
  configure(gfx) {
    const max = Math.round(7000 * gfx.snowfall); if (max === this.max) return; this.max = max; if (this.mesh) { this.scene.remove(this.mesh); this.mesh.geometry.dispose(); }
    const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1), s = new Float32Array(max * 4); g.index = q.index; g.setAttribute('position', q.attributes.position); for (let i = 0; i < s.length; i++) s[i] = Math.random(); g.setAttribute('aS', new THREE.InstancedBufferAttribute(s, 4));
    this.mat ??= new THREE.ShaderMaterial({ uniforms: { ...G, ...this.u }, transparent: true, depthWrite: false,
      vertexShader: `attribute vec4 aS; varying vec2 vP; varying float vA; varying vec3 vW; uniform vec3 uOff, uRel, uBox; uniform float uTime, uBig;
        void main(){ vec3 c = cameraPosition, p = mod(aS.xyz * uBox + uOff - c, uBox) - uBox * 0.5 + c; float t = uTime * (0.7 + aS.w) + aS.x * 40.0; p.xz += vec2(sin(t), cos(t * 0.8)) * 0.35;
          vec4 mv = viewMatrix * vec4(p, 1.0); vec2 v = (viewMatrix * vec4(uRel, 0.0)).xy - mv.xy / min(mv.z, -0.5) * (viewMatrix * vec4(uRel, 0.0)).z; float L = length(v), size = (0.018 + 0.030 * aS.w * aS.w) * uBig; vec2 d = L > 0.01 ? v / L : vec2(0.0, 1.0); float len = size + min(L * 0.011, 0.9);
          vP = position.xy * 2.0; mv.xy += d * position.y * len + vec2(d.y, -d.x) * position.x * size; float D = -mv.z; vA = smoothstep(0.6, 2.2, D) * smoothstep(23.0, 14.0, length(p - c)) * mix(1.0, 0.42, clamp(L * 0.02, 0.0, 1.0)); vW = p; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `varying vec2 vP; varying float vA; varying vec3 vW; uniform vec3 uSunCol, uAmb; ${FOG}
        void main(){ float a = smoothstep(1.0, 0.25, dot(vP, vP)) * vA * 0.9; if (a < 0.01) discard; float bk = pow(max(dot(normalize(vW - cameraPosition), uSunDir), 0.0), 6.0); gl_FragColor = vec4(haze(vec3(0.95) * (uAmb * 1.25 + uSunCol * (0.45 + bk * 1.6)), vW), a);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }` });
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 7; this.scene.add(this.mesh);
  }
  // wind: m/s, fall: m/s downward, cam: how fast the camera moves, amount: 0 to 1
  update(dt, wind, fall, cam, amount, hemi) { if (!this.mesh) return; this.vel.set(wind.x, -fall, wind.z); this.off.addScaledVector(this.vel, dt); for (const k of ['x', 'y', 'z']) this.off[k] = ((this.off[k] % BOX[k]) + BOX[k]) % BOX[k]; this.u.uRel.value.copy(this.vel).sub(cam); this.mesh.geometry.instanceCount = Math.floor(this.max * amount); this.mesh.visible = amount > 0.01; this.u.uAmb.value.copy(hemi.color).lerp(hemi.groundColor, 0.4).multiplyScalar(hemi.intensity * 0.31); this.u.uBig.value = 0.9 + amount * 0.5; }
  shift(dy, dz) { this.off.y += dy; this.off.z += dz; }
}
