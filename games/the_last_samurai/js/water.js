// Streams, ponds, puddles and waterfalls. Water knows how deep it is at every point (from the terrain
// under it), so shores fade out and foam gathers there, and its ripples follow a flow map that bends
// around the banks. On High and Ultra the nearest water also mirrors the real scene.
import * as THREE from 'three';
import { Shared } from './shared.js';
import { fbm2, lerp, clamp } from './utils.js';

let _normal = null;
function waveNormals() {
  if (_normal) return _normal;
  const s = 256;
  const H = new Float32Array(s * s);
  const wave = (x, y) => fbm2(x * 7, y * 7, 4) + 0.5 * (1 - Math.abs(fbm2(x * 11 + 9, y * 11, 3)) * 2);
  for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
    const u = x / s, v = y / s; // Blended with itself so that it tiles.
    H[y * s + x] = lerp(lerp(wave(u, v), wave(u - 1, v), u), lerp(wave(u, v - 1), wave(u - 1, v - 1), u), v);
  }
  const data = new Uint8Array(s * s * 4);
  for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
    const dx = (H[y * s + ((x + 1) % s)] - H[y * s + ((x - 1 + s) % s)]) * 9, dy = (H[((y + 1) % s) * s + x] - H[((y - 1 + s) % s) * s + x]) * 9;
    const k = 1 / Math.hypot(dx, dy, 1), i = (y * s + x) * 4;
    data[i] = (-dx * k * 0.5 + 0.5) * 255; data[i + 1] = (-dy * k * 0.5 + 0.5) * 255; data[i + 2] = clamp(H[y * s + x] * 0.5 + 0.5, 0, 1) * 255; data[i + 3] = 255;
  }
  _normal = new THREE.DataTexture(data, s, s);
  _normal.wrapS = _normal.wrapT = THREE.RepeatWrapping;
  _normal.minFilter = THREE.LinearMipmapLinearFilter; _normal.magFilter = THREE.LinearFilter;
  _normal.generateMipmaps = true; _normal.anisotropy = 4;
  _normal.needsUpdate = true;
  return _normal;
}

export const Mirror = { tex: { value: null }, matrix: { value: new THREE.Matrix4() }, on: { value: 0 } };

export function makeWaterMaterial(color = 0x2a5a6a, opts = {}) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: opts.rough ?? 0.08, metalness: 0.0, transparent: true, opacity: opts.opacity ?? 0.9, envMapIntensity: 1.5, depthWrite: false });
  const u = {
    uTime: Shared.time, uWaves: { value: waveNormals() }, uScale: { value: opts.repeat || 0.15 }, uBump: { value: opts.bump ?? 0.35 },
    uSpeed: { value: opts.speed ?? 1 }, uRain: { value: opts.rain || 0 }, uFoam: { value: opts.foam ?? 1 },
    uMirror: Mirror.tex, uMirrorM: Mirror.matrix, uMirrorOn: Mirror.on, uMine: { value: 0 },
  };
  m.userData.water = u;
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
      attribute float aDepth; attribute vec2 aFlow; varying float vDepth; varying vec2 vFlow; varying vec3 vW; varying vec4 vMir; uniform mat4 uMirrorM;`)
      .replace('#include <project_vertex>', `#include <project_vertex>
        vDepth = aDepth; vFlow = aFlow; vW = (modelMatrix * vec4(transformed, 1.0)).xyz; vMir = uMirrorM * vec4(vW, 1.0);`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      uniform sampler2D uWaves, uMirror; uniform float uTime, uScale, uBump, uSpeed, uRain, uFoam, uMirrorOn, uMine;
      varying float vDepth; varying vec2 vFlow; varying vec3 vW; varying vec4 vMir;
      vec3 wv(vec2 p, vec2 flow, float t){
        // Two copies half a cycle apart: one fades out before it stretches too far.
        float a = fract(t), b = fract(t + 0.5);
        vec3 n1 = texture2D(uWaves, p - flow * a).xyz, n2 = texture2D(uWaves, p + 0.37 - flow * b).xyz;
        return mix(n1, n2, abs(a * 2.0 - 1.0));
      }
      float rh(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      vec2 rings(vec2 p){ vec2 s = vec2(0.0);
        for (int k = 0; k < 2; k++) { vec2 q = p * (1.7 + float(k) * 1.1) + float(k) * 7.3; vec2 id = floor(q); vec2 f = fract(q) - 0.5; float r = rh(id);
          float t = fract(uTime * (0.9 + r * 0.5) + r * 7.0); f += (vec2(rh(id + 3.0), rh(id + 5.0)) - 0.5) * 0.4; float d = length(f);
          s += normalize(f + 1e-4) * sin((d - t * 0.45) * 55.0) * smoothstep(0.09, 0.0, abs(d - t * 0.45)) * (1.0 - t); }
        return s; }`)
      .replace('#include <map_fragment>', `
        vec2 wp = vW.xz * uScale;
        vec3 w1 = wv(wp, vFlow * 0.9, uTime * 0.22 * uSpeed), w2 = wv(wp * 2.7 + 0.31, vFlow * 1.5, uTime * 0.31 * uSpeed);
        vec2 slope = ((w1.xy - 0.5) * 1.2 + (w2.xy - 0.5) * 0.9) * uBump * 2.0;
        if (uRain > 0.0) slope += rings(vW.xz) * 0.35 * uRain;
        float deep = 1.0 - exp(-max(vDepth, 0.0) * 1.5);
        diffuseColor.rgb = mix(diffuseColor.rgb * 1.5 + 0.02, diffuseColor.rgb * 0.42, deep);
        diffuseColor.a = mix(0.35, diffuseColor.a, smoothstep(0.0, 0.8, vDepth)) * smoothstep(-0.02, 0.10, vDepth);
        float sp = length(vFlow);
        float foam = smoothstep(0.26, 0.02, vDepth + (w1.z - 0.5) * 0.30) * smoothstep(0.42, 0.62, w2.z + (0.26 - vDepth) * 0.9);
        foam += smoothstep(0.60, 0.80, w1.z * 0.55 + w2.z * 0.55) * smoothstep(0.35, 1.0, sp) * 0.6;
        foam = clamp(foam * uFoam, 0.0, 0.85);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.82, 0.88, 0.88), foam);
        diffuseColor.a = max(diffuseColor.a, foam * smoothstep(-0.02, 0.05, vDepth));`)
      .replace('#include <normal_fragment_maps>', `
        vec3 wN = normalize(vec3(-slope.x, 1.0, -slope.y));
        normal = normalize((viewMatrix * vec4(wN, 0.0)).xyz);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(roughness, 0.8, foam);')
      .replace('#include <opaque_fragment>', `
        {
          float fr = 0.03 + 0.97 * pow(1.0 - clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0), 4.0);
          if (uMirrorOn * uMine > 0.5) {
            vec2 mu = vMir.xy / vMir.w * 0.5 + 0.5 + slope * vec2(0.05, 0.10);
            vec3 mc = texture2D(uMirror, clamp(mu, 0.002, 0.998)).rgb;
            outgoingLight = mix(outgoingLight, mc, clamp(fr * 1.25 + 0.05, 0.0, 0.92) * (1.0 - foam));
          }
          diffuseColor.a = clamp(max(diffuseColor.a, fr * smoothstep(-0.02, 0.1, vDepth)), 0.0, 1.0);
        }
        #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'tls-water';
  return m;
}

// A water surface in world space. ground(x, z) is the terrain height; flow is [x, z] in tiles per cycle.
export function waterSurface(cx, cz, w, d, rot, y, material, ground, flow = [0, 0], cell = 1) {
  const nx = Math.min(160, Math.max(2, Math.ceil(w / cell))), nz = Math.min(160, Math.max(2, Math.ceil(d / cell)));
  const g = new THREE.PlaneGeometry(w, d, nx, nz);
  g.rotateX(-Math.PI / 2);
  if (rot) g.rotateY(rot);
  g.translate(cx, y, cz);
  const p = g.attributes.position, n = p.count;
  const dep = new Float32Array(n), fl = new Float32Array(n * 2);
  const c = Math.cos(rot || 0), s = Math.sin(rot || 0);
  const fx = flow[0] * c + flow[1] * s, fz = -flow[0] * s + flow[1] * c;
  const sp = Math.hypot(fx, fz);
  for (let i = 0; i < n; i++) {
    const x = p.getX(i), z = p.getZ(i);
    dep[i] = y - ground(x, z);
    // Slide along the banks: drop the part of the flow that runs uphill.
    const gx = (ground(x + 0.7, z) - ground(x - 0.7, z)) / 1.4, gz = (ground(x, z + 0.7) - ground(x, z - 0.7)) / 1.4;
    const m = Math.hypot(gx, gz);
    let vx = fx, vz = fz;
    if (m > 0.05) { const nxg = gx / m, nzg = gz / m, k = clamp((fx * nxg + fz * nzg), -1, 1) * clamp(m, 0, 1); vx -= nxg * k; vz -= nzg * k; }
    const slow = clamp(dep[i] * 1.6, 0.15, 1);
    fl[i * 2] = vx * slow + (sp < 0.1 ? 0.12 * Math.sin(z * 0.2) : 0); fl[i * 2 + 1] = vz * slow + (sp < 0.1 ? 0.12 * Math.cos(x * 0.2) : 0);
  }
  g.setAttribute('aDepth', new THREE.BufferAttribute(dep, 1));
  g.setAttribute('aFlow', new THREE.BufferAttribute(fl, 2));
  const m = new THREE.Mesh(g, material);
  m.receiveShadow = true;
  m.renderOrder = 1;
  m.name = 'water';
  m.userData.waterY = y;
  return m;
}

// Planar reflection for one stretch of water at a time, at reduced resolution. Small things (grass,
// particles, weather) live on layer 1, which the mirror camera doesn't see.
export class WaterMirror {
  constructor(renderer, scene) {
    this.renderer = renderer; this.scene = scene;
    this.cam = new THREE.PerspectiveCamera();
    this.cam.layers.set(0);
    this.plane = new THREE.Plane(); this.clip = new THREE.Vector4(); this.q = new THREE.Vector4();
    this.box = new THREE.Box3(); this.fr = new THREE.Frustum(); this.m = new THREE.Matrix4();
    this.enabled = false; this.rt = null;
  }
  setEnabled(on) {
    this.enabled = on;
    if (!on) { Mirror.on.value = 0; if (this.rt) { this.rt.dispose(); this.rt = null; } }
  }
  render(camera, waters) {
    Mirror.on.value = 0;
    if (!this.enabled || !waters.length) return;
    this.fr.setFromProjectionMatrix(this.m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    let best = null, bd = 60;
    for (const w of waters) {
      if (!w.visible || w.material.userData.water == null) continue;
      if (!w.geometry.boundingBox) w.geometry.computeBoundingBox();
      this.box.copy(w.geometry.boundingBox);
      w.material.userData.water.uMine.value = 0;
      if (!this.fr.intersectsBox(this.box) || camera.position.y < w.userData.waterY + 0.05) continue;
      const d = this.box.distanceToPoint(camera.position);
      if (d < bd) { bd = d; best = w; }
    }
    if (!best) return;
    const y = best.userData.waterY;
    const size = this.renderer.getDrawingBufferSize(new THREE.Vector2()).multiplyScalar(0.5).floor();
    if (!this.rt) this.rt = new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType });
    else if (this.rt.width !== size.x || this.rt.height !== size.y) this.rt.setSize(size.x, size.y);
    const c = this.cam;
    c.matrixAutoUpdate = false; c.matrixWorldAutoUpdate = false;
    const R = this.m.set(1, 0, 0, 0, 0, -1, 0, 2 * y, 0, 0, 1, 0, 0, 0, 0, 1);
    // Reflecting twice in camera space keeps the triangles' winding right; the lookup flips it back.
    c.matrixWorld.multiplyMatrices(R, camera.matrixWorld).multiply(new THREE.Matrix4().makeScale(1, -1, 1));
    c.matrixWorldInverse.copy(c.matrixWorld).invert();
    c.projectionMatrix.copy(camera.projectionMatrix);
    c.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
    Mirror.matrix.value.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse);
    // Cut away everything under the water line (oblique near plane).
    this.plane.set(new THREE.Vector3(0, 1, 0), -(y - 0.05)).applyMatrix4(c.matrixWorldInverse);
    this.clip.set(this.plane.normal.x, this.plane.normal.y, this.plane.normal.z, this.plane.constant);
    const P = c.projectionMatrix.elements, q = this.q;
    q.x = (Math.sign(this.clip.x) + P[8]) / P[0]; q.y = (Math.sign(this.clip.y) + P[9]) / P[5]; q.z = -1; q.w = (1 + P[10]) / P[14];
    this.clip.multiplyScalar(2 / this.clip.dot(q));
    P[2] = this.clip.x; P[6] = this.clip.y; P[10] = this.clip.z + 1; P[14] = this.clip.w;
    const old = this.renderer.getRenderTarget(), sh = this.renderer.shadowMap.autoUpdate;
    for (const w of waters) w.visible = false;
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.setRenderTarget(this.rt);
    this.renderer.clear();
    this.renderer.render(this.scene, c);
    this.renderer.setRenderTarget(old);
    this.renderer.shadowMap.autoUpdate = sh;
    for (const w of waters) w.visible = true;
    Mirror.tex.value = this.rt.texture;
    Mirror.on.value = 1;
    best.material.userData.water.uMine.value = 1;
  }
}

export function waterfallMesh(w, h, color = 0xcfe8f2) {
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: true, side: THREE.DoubleSide,
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uColor: { value: new THREE.Color(color) } }]),
    vertexShader: `
      #include <fog_pars_vertex>
      varying vec2 vUv; uniform float uTime;
      void main(){ vUv = uv; vec3 q = position;
        float t = 1.0 - uv.y; q.z += sin(uv.x * 9.0 + uTime * 1.4) * 0.10 + 0.55 * t * t + sin(uv.x * 23.0 + uv.y * 7.0 + uTime * 5.0) * 0.05;
        vec4 mvPosition = modelViewMatrix * vec4(q,1.0); gl_Position = projectionMatrix * mvPosition;
      #include <fog_vertex>
      }`,
    fragmentShader: `
      #include <fog_pars_fragment>
      uniform vec3 uColor; uniform float uTime;
      varying vec2 vUv;
      float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float n2(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
        return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x), f.y); }
      void main(){
        float t = uTime, fall = pow(1.0 - vUv.y, 0.75);
        float a1 = n2(vec2(vUv.x * 14.0 + n2(vec2(vUv.x * 5.0, fall * 3.0)) * 1.2, fall * 3.2 - t * 2.1));
        float a2 = n2(vec2(vUv.x * 46.0, fall * 5.5 - t * 3.6)), a3 = n2(vec2(vUv.x * 110.0, fall * 9.0 - t * 5.2));
        float streak = a1 * 0.5 + a2 * 0.32 + a3 * 0.18;
        float edge = smoothstep(0.0, 0.10, vUv.x + (a1 - 0.5) * 0.12) * smoothstep(1.0, 0.90, vUv.x - (a1 - 0.5) * 0.12);
        float foam = smoothstep(0.22, 0.0, vUv.y + (a2 - 0.5) * 0.15) + smoothstep(0.93, 1.0, vUv.y) * 0.4;
        vec3 c = mix(uColor * vec3(0.34, 0.50, 0.56), vec3(0.95, 0.99, 1.0), clamp(smoothstep(0.38, 0.74, streak) + foam, 0.0, 1.0));
        gl_FragColor = vec4(c, clamp((0.45 + streak * 0.75 + foam) * edge, 0.0, 1.0));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
  mat.uniforms.uTime = Shared.time;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h, 24, 24), mat);
  m.renderOrder = 2;
  return m;
}
