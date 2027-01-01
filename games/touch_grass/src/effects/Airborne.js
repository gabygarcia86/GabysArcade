// What fills the air around the camera: rain, snow, and floating seeds or fireflies. Every flake lives in a box that
// follows the camera and comes back in on the other side, all on the graphics card, so the number never changes.
import * as THREE from 'three';
import { FIELD, FOG, G } from './shading.js';

const VERT = `attribute vec4 aS; varying vec2 vP; varying float vA; varying vec3 vW; uniform vec3 uOff, uRel, uBox; uniform float uTime, uKind; uniform vec4 uWind;
  void main(){ vec3 c = cameraPosition, p = mod(aS.xyz * uBox + uOff - c, uBox) - uBox * 0.5 + c; float t = uTime * (0.7 + aS.w) + aS.x * 40.0; vec3 rel = uRel;
    float size, stretch, D0;
    if (uKind < 0.5) { size = 0.0072 + 0.0052 * aS.w; stretch = 0.034; } // rain
    else if (uKind < 1.5) { p.xz += vec2(sin(t), cos(t * 0.8)) * 0.30; size = 0.020 + 0.040 * aS.w * aS.w; stretch = 0.006; } // snow
    else { p += vec3(sin(t * 0.7), sin(t * 0.9 + aS.y * 9.0) * 0.6, cos(t * 0.6)) * 0.55; size = mix(0.012, 0.020, aS.w); stretch = 0.0; rel = vec3(0.0); } // seeds, fireflies
    vec4 mv = viewMatrix * vec4(p, 1.0); vec2 v = (viewMatrix * vec4(rel, 0.0)).xy - mv.xy / min(mv.z, -0.5) * (viewMatrix * vec4(rel, 0.0)).z; float L = length(v); vec2 d = L > 0.01 ? v / L : vec2(0.0, 1.0); float len = size + min(L * stretch, 0.75);
    vP = position.xy * 2.0; mv.xy += d * position.y * len + vec2(d.y, -d.x) * position.x * size; float D = -mv.z; vA = smoothstep(0.5, 1.8, D) * smoothstep(uBox.x * 0.5, uBox.x * 0.30, length(p - c));
    if (uKind > 1.5) vA *= 0.25 + 0.75 * pow(0.5 + 0.5 * sin(t * 2.3 + aS.z * 30.0), 3.0); vW = p; gl_Position = projectionMatrix * mv; }`;
const FRAG = `varying vec2 vP; varying float vA; varying vec3 vW; uniform vec3 uSunCol, uSkyCol; uniform float uKind, uGlow; ${FOG}
  void main(){ float r = dot(vP, vP), a, bk = pow(max(dot(normalize(vW - cameraPosition), uSunDir), 0.0), 6.0); vec3 c;
    if (uKind < 0.5) { a = smoothstep(1.0, 0.1, abs(vP.x)) * smoothstep(1.0, 0.6, abs(vP.y)) * vA * 0.62; c = uSkyCol * 1.8 + uSunCol * (0.12 + bk); }
    else if (uKind < 1.5) { a = smoothstep(1.0, 0.25, r) * vA * 0.92; c = vec3(0.98) * (uSkyCol * 1.7 + uSunCol * (0.6 + bk * 1.4)); }
    else { a = smoothstep(1.0, 0.0, r) * vA; c = mix(vec3(1.0, 0.98, 0.88) * (uSkyCol * 0.7 + uSunCol * (0.45 + bk * 2.2)), vec3(0.85, 1.0, 0.25) * 3.2, uGlow); }
    if (a < 0.01) discard; gl_FragColor = vec4(uKind > 1.5 && uGlow > 0.5 ? c : haze(c, vW), a);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;
// Rings where drops hit the ground around the player
const SPLASH = `attribute vec4 aS; varying vec2 vP; varying float vA; varying vec3 vW; uniform float uTime; uniform vec3 uMid; ${FIELD}
  void main(){ float t = uTime * 2.6 + aS.w * 7.0, k = floor(t), f = fract(t); vec2 r = fract(sin(vec2(dot(vec2(aS.x, k), vec2(12.98, 78.23)), dot(vec2(aS.y, k), vec2(39.34, 11.13)))) * 43758.5453) - 0.5; vec2 xz = uMid.xz + r * 16.0; vec4 g = field(xz);
    float low = step(g.z, 0.12); float s = mix(0.02, 0.085, f) * low; vP = position.xy * 2.0; vA = (1.0 - f) * low; vW = vec3(xz.x + position.x * s * 2.0, g.x + 0.045, xz.y + position.y * s * 2.0); gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0); }`;

class Air {
  constructor(scene, kind, box, most) {
    this.kind = kind;
    this.most = most;
    this.box = box;
    this.off = new THREE.Vector3();
    this.vel = new THREE.Vector3();
    const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1), s = new Float32Array(most * 4);
    for (let i = 0; i < s.length; i++) s[i] = Math.random();
    g.index = q.index;
    g.setAttribute('position', q.attributes.position);
    g.setAttribute('aS', new THREE.InstancedBufferAttribute(s, 4));
    this.u = { uOff: { value: this.off }, uRel: { value: new THREE.Vector3() }, uBox: { value: box }, uKind: { value: kind }, uGlow: { value: 0 } };
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { ...G, ...this.u }, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 32;
    this.mesh.visible = false;
    scene.add(this.mesh);
  }
  // amount: 0 to 1, vx, vy, vz: m/s, cam: how fast the camera moves
  update(dt, amount, vx, vy, vz, cam) {
    const n = Math.floor(this.most * Math.min(1, amount));
    this.mesh.visible = n > 0;
    if (!n) return;
    this.mesh.geometry.instanceCount = n;
    this.vel.set(vx, vy, vz);
    this.off.addScaledVector(this.vel, dt);
    for (const k of ['x', 'y', 'z']) this.off[k] = ((this.off[k] % this.box[k]) + this.box[k]) % this.box[k];
    this.u.uRel.value.copy(this.vel).sub(cam);
  }
}

export class Airborne {
  constructor(scene) {
    this.rain = new Air(scene, 0, new THREE.Vector3(26, 16, 26), 9000);
    this.snow = new Air(scene, 1, new THREE.Vector3(30, 18, 30), 9000);
    this.seeds = new Air(scene, 2, new THREE.Vector3(24, 7, 24), 260);
    const g = new THREE.InstancedBufferGeometry(), src = this.rain.mesh.geometry;
    g.index = src.index;
    g.setAttribute('position', src.attributes.position);
    g.setAttribute('aS', src.attributes.aS);
    this.splash = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { ...G, uMid: { value: new THREE.Vector3() } }, vertexShader: SPLASH, transparent: true, depthWrite: false,
      fragmentShader: `varying vec2 vP; varying float vA; varying vec3 vW; uniform vec3 uSkyCol; ${FOG} void main(){ float r = length(vP), a = smoothstep(0.55, 0.85, r) * smoothstep(1.0, 0.88, r) * vA * 0.6; if (a < 0.01) discard; gl_FragColor = vec4(haze(uSkyCol * 1.4, vW), a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` }));
    this.splash.frustumCulled = false;
    this.splash.renderOrder = 29;
    this.splash.visible = false;
    scene.add(this.splash);
  }
  // amount: the player's setting. w: the weather, night: 0 to 1, still: seeds and fireflies wanted
  update(dt, amount, life, w, night, cam, focus) {
    const x = G.uWind.value.x * G.uWind.value.z, z = G.uWind.value.y * G.uWind.value.z;
    this.rain.update(dt, w.raining * amount * 0.8, x * 4.5, -11.5, z * 4.5, cam);
    this.snow.update(dt, w.snowing * amount, x * 2.6, -1.35, z * 2.6, cam);
    this.seeds.u.uGlow.value = night > 0.5 ? 1 : 0;
    this.seeds.update(dt, (1 - w.raining) * (1 - w.snowing) * life * (night > 0.5 ? 0.55 : 0.45), x * 0.5, 0.02, z * 0.5, cam);
    const n = Math.floor(420 * w.raining * Math.min(1.5, amount));
    this.splash.visible = n > 0;
    this.splash.geometry.instanceCount = n;
    this.splash.material.uniforms.uMid.value.copy(focus);
  }
}
