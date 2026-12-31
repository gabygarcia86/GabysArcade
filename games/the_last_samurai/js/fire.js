// Fire and smoke that burn in place: one draw call for all the flames of a level and one for its smoke.
import * as THREE from 'three';
import { Shared } from './shared.js';
import { rng } from './utils.js';
import { FX_PARS, FxUniforms } from './fx.js';

const FLAME_VERT = `
  #include <fog_pars_vertex>
  attribute vec4 aFire; // xyz centre, w size
  attribute float aPhase;
  varying vec2 vUv; varying float vPhase; varying float vNear;
  void main(){
    vUv = uv; vPhase = aPhase;
    vec4 mvPosition = modelViewMatrix * vec4(aFire.xyz, 1.0);
    float s = aFire.w * (0.9 + 0.12 * sin(uTime * 7.0 + aPhase * 10.0));
    mvPosition.xy += (position.xy * vec2(1.0, 2.0)) * s;
    mvPosition.y += 0.80 * s;
    vNear = smoothstep(1.5, 6.0, -mvPosition.z / max(s, 0.5)); // a flame right in front of the camera would only be a blur
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }`;
const FLAME_FRAG = `
  #include <fog_pars_fragment>
  ${FX_PARS}
  uniform float uTime;
  varying vec2 vUv; varying float vPhase; varying float vNear;
  void main(){
    float f = mod(uTime * 24.0 + vPhase * 32.0, 32.0);
    vec2 p = vec2(vPhase > 0.5 ? vUv.x : 1.0 - vUv.x, 1.0 - vUv.y);
    vec3 c = mix(fxFlame(floor(f), p), fxFlame(mod(floor(f) + 1.0, 32.0), p), fract(f)).rgb;
    c *= smoothstep(0.0, 0.10, vUv.y) * vNear; // melts into what it burns on
    gl_FragColor = vec4(c * (1.1 + c * 2.4) * (1.0 - tlsFogAt(vFogRel).a), 1.0);
  }`;

export class FireField {
  constructor(fires) {
    // fires: [[x, y, z, size], ...]
    const n = Math.max(1, fires.length * 3);
    const g = new THREE.InstancedBufferGeometry();
    const quad = new THREE.PlaneGeometry(1, 1);
    g.index = quad.index;
    g.setAttribute('position', quad.attributes.position);
    g.setAttribute('uv', quad.attributes.uv);
    const fa = new Float32Array(n * 4), ph = new Float32Array(n);
    let k = 0;
    const r = rng(17);
    for (const [x, y, z, s] of fires) {
      for (let j = 0; j < 3; j++) {
        fa[k * 4] = x + r.range(-0.25, 0.25) * s; fa[k * 4 + 1] = y - 0.2 * s; fa[k * 4 + 2] = z + r.range(-0.25, 0.25) * s;
        fa[k * 4 + 3] = s * (j === 0 ? 1.3 : r.range(0.7, 1.0));
        ph[k] = r();
        k++;
      }
    }
    g.setAttribute('aFire', new THREE.InstancedBufferAttribute(fa, 4));
    g.setAttribute('aPhase', new THREE.InstancedBufferAttribute(ph, 1));
    g.instanceCount = fires.length * 3;
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
    const mat = new THREE.ShaderMaterial({
      uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uTime: { value: 0 } }]),
      vertexShader: 'uniform float uTime;\n' + FLAME_VERT, fragmentShader: FLAME_FRAG,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: true,
    });
    Object.assign(mat.uniforms, FxUniforms, { uTime: Shared.time });
    this.mesh = new THREE.Mesh(g, mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 7;
    this.fires = fires;
  }
}

const SMOKE_VERT = `
  #include <fog_pars_vertex>
  uniform float uTime; uniform vec2 uWind;
  attribute vec4 aOrigin; // xyz, w = height
  attribute vec4 aParams; // phase, speed, size, alpha
  varying vec2 vUv; varying float vAlpha; varying float vSeed;
  void main(){
    float t = fract(uTime * aParams.y + aParams.x);
    vec3 p = aOrigin.xyz + vec3(uWind.x * t * aOrigin.w * 0.6, t * aOrigin.w, uWind.y * t * aOrigin.w * 0.6);
    p.x += sin(t * 6.0 + aParams.x * 20.0) * 0.6 * t;
    vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
    float s = aParams.z * (0.6 + t * 2.2);
    float c = cos(aParams.x * 6.28 + t), sn = sin(aParams.x * 6.28 + t);
    mvPosition.xy += mat2(c, -sn, sn, c) * position.xy * s;
    vUv = uv; vSeed = aParams.x;
    vAlpha = aParams.w * smoothstep(0.0, 0.15, t) * (1.0 - t);
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }`;
const SMOKE_FRAG = `
  #include <fog_pars_fragment>
  ${FX_PARS}
  uniform vec3 uColor;
  varying vec2 vUv; varying float vAlpha; varying float vSeed;
  void main(){
    vec4 t = fxPuff(4.0 + floor(fract(vSeed * 7.3) * 8.0), vUv);
    gl_FragColor = vec4(uColor * (0.35 + t.rgb * 0.7), t.a * vAlpha);
    #include <fog_fragment>
  }`;

export class SmokeField {
  // columns: [{x, y, z, height, size, count, alpha}]
  constructor(columns, color = 0x2a2624) {
    let total = 0;
    for (const c of columns) total += c.count || 10;
    const g = new THREE.InstancedBufferGeometry();
    const quad = new THREE.PlaneGeometry(1, 1);
    g.index = quad.index;
    g.setAttribute('position', quad.attributes.position);
    g.setAttribute('uv', quad.attributes.uv);
    const o = new Float32Array(total * 4), p = new Float32Array(total * 4);
    const r = rng(29);
    let k = 0;
    for (const c of columns) {
      const n = c.count || 10;
      for (let i = 0; i < n; i++) {
        o[k * 4] = c.x + r.range(-0.5, 0.5); o[k * 4 + 1] = c.y; o[k * 4 + 2] = c.z + r.range(-0.5, 0.5); o[k * 4 + 3] = c.height || 14;
        p[k * 4] = i / n + r.range(0, 0.05); p[k * 4 + 1] = c.speed || r.range(0.05, 0.08); p[k * 4 + 2] = c.size || 3; p[k * 4 + 3] = c.alpha ?? 0.5;
        k++;
      }
    }
    g.setAttribute('aOrigin', new THREE.InstancedBufferAttribute(o, 4));
    g.setAttribute('aParams', new THREE.InstancedBufferAttribute(p, 4));
    g.instanceCount = total;
    const mat = new THREE.ShaderMaterial({
      uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uColor: { value: new THREE.Color(color) } }]),
      vertexShader: SMOKE_VERT, fragmentShader: SMOKE_FRAG, transparent: true, depthWrite: false, fog: true,
    });
    Object.assign(mat.uniforms, FxUniforms, { uTime: Shared.time, uWind: Shared.wind });
    this.mesh = new THREE.Mesh(g, mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 6;
  }
}
