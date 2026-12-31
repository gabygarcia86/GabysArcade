// The sky, the sun, the sea of clouds, the mountains on the horizon and all the light in the scene.
// A mood is one time of day. Blending two moods changes everything together, so the light, the haze and
// the picture on the snow always fit each other.
import * as THREE from 'three';
import { shapes, texture } from '../core/assets.js';
import { G, FOG } from '../effects/shading.js';
import { lerp } from '../core/utils.js';
import { Atmosphere, SCATTER } from './atmosphere.js';
import { Clouds } from './clouds.js';
import { CloudSea } from './cloudsea.js';

const AZIMUTH = 0.70; // the sun stands ahead and to the left, so the snow sparkles and shadows fall across the course
// top, mid, low: sky from above to the horizon. air: how much of the calculated sky is mixed in, airK: how bright it is. sun: color, power. sky, ground: light from the sky and from the snow.
export const MOODS = {
  morning: { name: 'Morning', el: 0.40, top: '#1f5fae', mid: '#6ea9e0', low: '#d3e4f2', sun: '#ffe9c8', power: 3.5, sky: '#9cc4f2', ground: '#c9d6e8', amb: 1.15, glow: '#ffe2b4', clouds: 0.42, stars: 0, air: 0.8, airK: 0.92, haze: 0.8, exp: 1.0, grade: { saturation: 1.10, contrast: 1.07, tint: [1.0, 1.0, 1.01], shadows: [-0.004, 0.002, 0.018], lights: [0.012, 0.006, -0.008], vignette: 0.26 } },
  midday: { name: 'Midday', el: 0.58, top: '#1551a8', mid: '#5b9fe2', low: '#c6def3', sun: '#fff6e6', power: 3.8, sky: '#94c0f5', ground: '#ccd9ea', amb: 1.15, glow: '#fff1d6', clouds: 0.36, stars: 0, air: 0.85, airK: 0.86, haze: 0.7, exp: 0.96, grade: { saturation: 1.12, contrast: 1.08, tint: [1, 1, 1], shadows: [-0.004, 0.002, 0.016], lights: [0.006, 0.004, 0], vignette: 0.24 } },
  golden: { name: 'Golden hour', el: 0.21, top: '#28508f', mid: '#8a9fc0', low: '#f3c795', sun: '#ffb765', power: 3.9, sky: '#8fa9da', ground: '#d8b9a4', amb: 0.95, glow: '#ffa64d', clouds: 0.5, stars: 0, air: 0.55, airK: 1.25, haze: 1.6, exp: 1.04, grade: { saturation: 1.12, contrast: 1.09, tint: [1.02, 0.995, 0.97], shadows: [0.0, -0.002, 0.026], lights: [0.03, 0.012, -0.016], vignette: 0.32 } },
  dusk: { name: 'Alpenglow', el: 0.14, top: '#1b2358', mid: '#6d5a9c', low: '#f0a3a0', sun: '#ff8f74', power: 3.0, sky: '#7a80c8', ground: '#b096b8', amb: 1.0, glow: '#ff8a70', clouds: 0.46, stars: 0.35, air: 0.25, airK: 1.0, haze: 1.6, exp: 1.12, grade: { saturation: 1.08, contrast: 1.08, tint: [1.01, 0.98, 1.02], shadows: [0.006, -0.004, 0.034], lights: [0.028, 0.004, 0.004], vignette: 0.36 } },
  moonlit: { name: 'Moonlight', el: 0.55, top: '#050b1f', mid: '#122450', low: '#3a5686', sun: '#a9c6ff', power: 1.75, sky: '#3f5f9f', ground: '#4d6694', amb: 0.95, glow: '#8fb4ff', clouds: 0.36, stars: 1, air: 0, airK: 0, haze: 1, exp: 1.38, night: 1, grade: { saturation: 0.98, contrast: 1.07, tint: [0.96, 0.99, 1.05], shadows: [-0.004, 0.002, 0.024], lights: [0.0, 0.004, 0.01], vignette: 0.36 } },
};
const COLORS = ['top', 'mid', 'low', 'sun', 'sky', 'ground', 'glow'], NUMS = ['el', 'power', 'amb', 'clouds', 'stars', 'exp', 'air', 'airK', 'haze'];
for (const m of Object.values(MOODS)) { for (const k of COLORS) m[k] = new THREE.Color(m[k]); m.night ??= 0; }

const NOISE = `float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
  float fbm(vec2 p){ float a = 0.5, s = 0.0; for (int i = 0; i < OCT; i++) { s += a * vn(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 3.1; a *= 0.5; } return s; }`;
const SKY_FRAG = `varying vec3 vD; uniform vec3 uTop, uMid, uSunC; uniform float uClouds, uStars, uTime, uStorm, uNight, uAir, uAirK, uCloudMix; uniform sampler2D tCloudA, tCloudB; ${FOG} ${SCATTER} ${NOISE}
  void main(){
    vec3 d = normalize(vD); float y = d.y, sd = max(dot(d, uSunDir), 0.0);
    vec3 hor = mix(uFogColor, uFogSun, pow(sd, 5.0));
    vec3 c = mix(hor, uMid, smoothstep(0.0, 0.26, y)); c = mix(c, uTop, smoothstep(0.02, 0.80, y));
    #ifdef AIR
      c = mix(c, mix(hor, air(d) * uAirK, smoothstep(0.0, 0.10, y)), uAir * (1.0 - uStorm));
    #endif
    #ifndef ENV
    if (uStars > 0.01 && y > 0.02) { vec3 q = floor(d * 190.0); float s = fract(sin(dot(q, vec3(12.98, 78.23, 37.72))) * 43758.5); c += vec3(0.8, 0.9, 1.0) * smoothstep(0.9975, 1.0, s) * uStars * (0.6 + 0.4 * sin(uTime * 2.0 + s * 900.0)) * smoothstep(0.02, 0.25, y) * 1.4; }
    #endif
    c += uSunC * (pow(sd, 380.0) * 1.2 + pow(sd, 28.0) * 0.12 + pow(sd, 6.0) * 0.05) * (1.0 - uStorm * 0.8);
    float disc = smoothstep(0.99955, 0.99975, sd); c += uSunC * disc * (1.0 - uStorm) * mix(16.0, 3.4, uNight);
    #ifdef VOLUME
    if (y > 0.0) { // the panorama from clouds.js: how much light reaches each place in the clouds, colored here
      vec2 u = vec2(atan(d.x, -d.z) / 6.2831853, sqrt(y)); u.x = fract(u.x); vec2 h = 0.75 / vec2(textureSize(tCloudA, 0)); vec4 k = vec4(0.0); for (int i = 0; i < 4; i++) { vec2 v = u + h * (vec2(float(i & 1), float(i >> 1)) * 2.0 - 1.0); k += mix(texture2D(tCloudA, v), texture2D(tCloudB, v), uCloudMix) * 0.25; } float dist = k.b * 40.0;
      vec3 cl = uSunC * k.r * (0.80 + pow(sd, 6.0) * 1.1 + pow(sd, 40.0) * 2.6) * (1.0 - uStorm * 0.6) + mix(mix(uFogColor, uMid, 0.55), uTop, 0.18) * k.g * 0.72; cl = mix(cl, hor, 1.0 - exp(-dist * 0.045)); c = mix(c, cl, k.a);
    }
    #else
    if (y > 0.0) { // painted clouds
      vec2 p = d.xz / (y + 0.13) * 0.62 + uTime * 0.0035; float n = fbm(p * vec2(1.0, 1.5) + fbm(p * 1.7) * 0.7), cov = mix(uClouds, 1.0, uStorm), a = smoothstep(0.80 - cov * 0.5, 1.02 - cov * 0.32, n) * smoothstep(0.015, 0.20, y);
      float lit = clamp(0.62 + (n - fbm(p * vec2(1.0, 1.5) + uSunDir.xz * 0.22 + 0.4)) * 1.6, 0.25, 1.25);
      vec3 cl = mix(mix(uMid, uFogColor, 0.6) * 0.85, mix(vec3(1.0), uSunC, 0.55) * max(max(uFogColor.r, uFogColor.g), uFogColor.b) * 1.12, lit * (1.0 - uStorm * 0.55)); cl += uSunC * pow(sd, 12.0) * 0.30 * (1.0 - a * 0.6) * (1.0 - uStorm);
      c = mix(c, cl, a * 0.92);
    }
    #endif
    gl_FragColor = vec4(c, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;
const PEAK_FRAG = `varying vec3 vW, vP; varying vec2 vU; varying float vFar, vH; varying vec4 vR; uniform sampler2D uMap; uniform vec3 uSunC, uSkyC, uGroundC, uMid; uniform float uStorm; ${FOG} ${NOISE}
  float ridge(vec2 p){ float a = 0.55, s = 0.0; for (int i = 0; i < DETAIL; i++) { s += a * (1.0 - abs(vn(p) * 2.0 - 1.0)); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 7.7; a *= 0.52; } return s; }
  void main(){
    vec4 t = texture2D(uMap, vU); vec2 xy = t.rg * 2.0 - 1.0; vec3 n = normalize(vec3(xy.x, sqrt(max(1.0 - dot(xy, xy), 0.05)), xy.y)); n = normalize(vec3(mat2(vR.x, vR.y, vR.z, vR.w) * n.xz, n.y).xzy);
    float baked = step(0.5, t.b), ao = 1.0 - (t.b - baked * 0.5) * 2.0, r0 = 0.5;
    #if DETAIL > 0 // gullies, ribs and ledges that the model is too coarse for
      vec2 q = vP.xz * 0.018 + vP.y * 0.006; r0 = ridge(q); vec2 g = vec2(ridge(q + vec2(0.05, 0.0)), ridge(q + vec2(0.0, 0.05))) - r0; n = normalize(n - vec3(g.x, 0.0, g.y) * 3.4 * (1.25 - n.y)); ao *= 0.62 + 0.55 * r0;
    #endif
    float ledge = sin(vP.y * 0.16 + r0 * 5.0) * 0.05, rock = smoothstep(-0.05, 0.09, 0.70 + (r0 - 0.5) * 0.42 + ledge + baked * 0.05 - n.y);
    vec3 stone = mix(vec3(0.15, 0.155, 0.18), vec3(0.30, 0.285, 0.28), clamp(r0 * 1.3 - 0.2 + ledge * 3.0, 0.0, 1.0)), alb = mix(vec3(0.90, 0.935, 0.98), stone, rock * 0.94); float ndl = max(dot(n, uSunDir), 0.0);
    vec3 c = alb * (uSunC * ndl * 1.12 * smoothstep(0.0, 0.30, ao) + mix(uGroundC, uSkyC, n.y * 0.5 + 0.5) * (0.25 + 0.75 * ao) * 0.86);
    float s = pow(max(dot(normalize(vW - cameraPosition), uSunDir), 0.0), 5.0); vec3 air = mix(mix(uFogColor, uMid, 0.52), uFogSun, s * 0.85);
    float a = clamp(0.20 + vFar * 0.32 + s * 0.16 + uStorm * 0.75, 0.0, 1.0); a = max(a, smoothstep(0.34, 0.04, vH)); gl_FragColor = vec4(mix(c, mix(air, mix(uFogColor, uFogSun, s), smoothstep(0.42, 0.0, vH)), a), 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

export class Sky {
  constructor(scene, renderer) {
    this.scene = scene; this.renderer = renderer; this.group = new THREE.Group(); scene.add(this.group); this.now = { grade: {} }; for (const k of COLORS) this.now[k] = new THREE.Color();
    const u = (this.u = { uTop: { value: new THREE.Color() }, uMid: { value: new THREE.Color() }, uSunC: { value: new THREE.Color() }, uSkyC: { value: new THREE.Color() }, uGroundC: { value: new THREE.Color() }, uClouds: { value: 0.4 }, uStars: { value: 0 }, uStorm: { value: 0 }, uNight: { value: 0 }, uAir: { value: 0 }, uAirK: { value: 1 }, tAir: { value: null }, tCloudA: { value: null }, tCloudB: { value: null }, uCloudMix: { value: 1 } });
    this.atmosphere = new Atmosphere(); u.tAir.value = this.atmosphere.texture; this.clouds = new Clouds(); this.sea = new CloudSea(scene, u);
    const vert = 'varying vec3 vD; void main(){ vD = (modelMatrix * vec4(position, 0.0)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
    const make = (defines) => new THREE.ShaderMaterial({ vertexShader: vert, fragmentShader: SKY_FRAG, uniforms: { ...G, ...u }, side: THREE.BackSide, depthWrite: false, depthTest: false, defines });
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(900, 40, 24), make({ OCT: 4 })); this.dome.renderOrder = -20; this.dome.frustumCulled = false; this.group.add(this.dome);
    this.envScene = new THREE.Scene(); this.envDome = new THREE.Mesh(new THREE.SphereGeometry(50, 24, 16), make({ OCT: 2, ENV: '' })); this.envScene.add(this.envDome);
    const bounce = new THREE.Mesh(new THREE.CircleGeometry(48, 24).rotateX(-Math.PI / 2).translate(0, -5, 0), (this.envGround = new THREE.MeshBasicMaterial({ color: 0xffffff }))); this.envScene.add(bounce);
    this.sun = new THREE.DirectionalLight(0xffffff, 3); this.sun.shadow.bias = -0.0006; this.sun.shadow.normalBias = 0.05; scene.add(this.sun, this.sun.target);
    this.hemi = new THREE.HemisphereLight(0xffffff, 0xffffff, 1); scene.add(this.hemi); this.pmrem = new THREE.PMREMGenerator(renderer);
  }
  configure(gfx) {
    const D = this.dome.material.defines, low = gfx.effects === 'low'; D.OCT = low ? 3 : gfx.effects === 'medium' ? 4 : 5; this.scatters = !low; this.clouds.configure(gfx.clouds === 'painted' ? 'off' : gfx.clouds); for (const [k, on] of [['AIR', !low], ['VOLUME', this.clouds.on]]) if (on) D[k] = ''; else delete D[k]; this.dome.material.needsUpdate = true; this.sea.mesh.visible = !low;
    this.peakMat ??= this._peakMaterial(); this.peakMat.defines.DETAIL = low ? 0 : gfx.effects === 'medium' ? 2 : 4; this.peakMat.needsUpdate = true; this.peakStep = gfx.effects === 'low' ? 3 : 2; if (this.peaks && this.peaks.step !== this.peakStep) { this.group.remove(this.peaks); this.peaks.traverse((m) => { m.geometry?.dispose(); }); this.peaks = null; } this.buildPeaks();
  }

  // The mountains around the horizon: three shapes, turned and scaled into three rings. They follow the camera.
  buildPeaks() {
    if (this.peaks || !shapes.mountain_1 || !shapes.mountain_2 || !shapes.mountain_3) return; const st = this.peakStep || 2; this.peaks = new THREE.Group(); this.peaks.step = st;
    this.peakMat ??= this._peakMaterial(); this._layPeaks(st);
  }
  _peakMaterial() {
    return new THREE.ShaderMaterial({ uniforms: { ...G, ...this.u, uMap: { value: texture('mountains') } }, fragmentShader: PEAK_FRAG, defines: { DETAIL: 4, OCT: 3 },
      vertexShader: `attribute vec4 iR; varying vec3 vW, vP; varying vec2 vU; varying float vFar, vH; varying vec4 vR; void main(){ vec4 p = instanceMatrix * vec4(position, 1.0); vP = p.xyz; vW = (modelMatrix * p).xyz; vU = uv; vFar = iR.z; vH = position.y / 300.0; vR = vec4(iR.x, iR.y, -iR.y, iR.x); gl_Position = projectionMatrix * modelViewMatrix * p; }` });
  }
  _layPeaks(st) {
    const W = 144, H = 72, spots = [[], [], []];
    const put = (shape, ang, dist, size, tall, sink, far, turn) => spots[shape].push({ ang, dist, size, tall, sink, far, turn });
    put(0, -0.66, 1560, 1.25, 1.16, 0, 0.35, 0.15); put(1, 0.10, 2050, 1.35, 1.72, 10, 0.6, -0.1); put(2, 0.70, 1520, 1.25, 1.10, 0, 0.3, -0.2); put(0, 1.35, 1550, 1.3, 1.3, 0, 0.45, 3.0); put(1, -1.35, 1550, 1.3, 1.35, 0, 0.45, 0.2);
    put(2, -0.30, 2500, 1.6, 1.50, 30, 1.0, 3.1); put(0, 0.42, 2550, 1.6, 1.55, 30, 1.0, 0.1); put(1, 2.3, 1600, 1.4, 1.6, 0, 0.5, 0); put(2, -2.3, 1600, 1.4, 1.6, 0, 0.5, 0); put(0, 3.14, 1500, 1.5, 2.0, 0, 0.4, 0);
    for (let i = 0; i < 3; i++) {
      const src = shapes[`mountain_${i + 1}`], xs = [], ys = [], pos = [], uv = [], idx = []; for (let x = 0; x < W; x += st) xs.push(x); if (xs[xs.length - 1] !== W - 1) xs.push(W - 1); for (let y = 0; y < H; y += st) ys.push(y); if (ys[ys.length - 1] !== H - 1) ys.push(H - 1);
      for (const y of ys) for (const x of xs) { pos.push((x / (W - 1) - 0.5) * 1024, src[y * W + x] / 65535 * 300, (y / (H - 1) - 0.5) * 512); uv.push((x + 0.5) / W, (i + (y + 0.5) / H) / 3); }
      for (let r = 0; r < ys.length - 1; r++) for (let c = 0; c < xs.length - 1; c++) { const a = r * xs.length + c, d = a + xs.length; idx.push(a, d, a + 1, a + 1, d, d + 1); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
      const m = new THREE.InstancedMesh(g, this.peakMat, spots[i].length), R = new Float32Array(spots[i].length * 4), q = new THREE.Quaternion(), M = new THREE.Matrix4();
      spots[i].forEach((s, k) => { const yaw = -s.ang + s.turn; q.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, yaw); M.compose(new THREE.Vector3(Math.sin(s.ang) * s.dist, -190 - s.sink, -Math.cos(s.ang) * s.dist), q, new THREE.Vector3(s.size, s.tall, s.size)); m.setMatrixAt(k, M); R.set([Math.cos(yaw), -Math.sin(yaw), s.far, 0], k * 4); });
      g.setAttribute('iR', new THREE.InstancedBufferAttribute(R, 4)); m.frustumCulled = false; m.renderOrder = -10; this.peaks.add(m);
    }
    this.group.add(this.peaks);
  }

  // a and b: names of moods, t: 0 to 1 between them. storm: 0 clear, 1 thick snowfall.
  set(a, b, t, storm, fogDensity) {
    const A = MOODS[a], B = MOODS[b], n = this.now, u = this.u; for (const k of COLORS) n[k].lerpColors(A[k], B[k], t); for (const k of NUMS) n[k] = lerp(A[k], B[k], t); n.night = lerp(A.night, B.night, t); n.storm = storm;
    const g = n.grade; for (const k of ['saturation', 'contrast', 'vignette']) g[k] = lerp(A.grade[k], B.grade[k], t); for (const k of ['tint', 'shadows', 'lights']) g[k] = A.grade[k].map((v, i) => lerp(v, B.grade[k][i], t)); g.saturation *= 1 - storm * 0.12;
    const e = n.el, dir = G.uSunDir.value.set(-Math.sin(AZIMUTH) * Math.cos(e), Math.sin(e), -Math.cos(AZIMUTH) * Math.cos(e));
    const gray = lerp(1, 0.9, storm), light = new THREE.Color().copy(n.low), dull = new THREE.Color(0.62, 0.68, 0.76).multiplyScalar(lerp(1, 0.22, n.night)).lerp(n.mid, 0.25);
    G.uFogColor.value.copy(light).lerp(dull, storm * 0.75).multiplyScalar(gray); G.uFogSun.value.copy(n.glow).lerp(G.uFogColor.value, 0.18 + storm * 0.72).multiplyScalar(lerp(1.18, 1, storm));
    const sunPow = n.power * lerp(1, 0.34, storm); this.sun.color.copy(n.sun).lerp(new THREE.Color(1, 1, 1), storm * 0.4); this.sun.intensity = sunPow; G.uSunCol.value.copy(this.sun.color).multiplyScalar(sunPow / Math.PI);
    this.hemi.color.copy(n.sky).lerp(G.uFogColor.value, storm * 0.6); this.hemi.groundColor.copy(n.ground); this.hemi.intensity = n.amb * lerp(1.45, 1.85, storm); this.scene.environmentIntensity = 0.42 * n.amb;
    u.uTop.value.copy(n.top).lerp(G.uFogColor.value, storm * 0.8); u.uMid.value.copy(n.mid).lerp(G.uFogColor.value, storm * 0.8); u.uSunC.value.copy(n.sun).multiplyScalar(n.power / 3); u.uSkyC.value.copy(this.hemi.color).multiplyScalar(this.hemi.intensity / Math.PI); u.uGroundC.value.copy(n.ground).multiplyScalar(this.hemi.intensity / Math.PI);
    u.uAir.value = n.air; u.uAirK.value = n.airK; u.uClouds.value = n.clouds; u.uStars.value = n.stars * (1 - storm); u.uStorm.value = storm; u.uNight.value = n.night; G.uFog.value.x = fogDensity; this.dir = dir;
  }
  bake() { // the picture of the sky that shiny things reflect
    this.envGround.color.copy(this.u.uGroundC.value).multiplyScalar(1.2); const old = this.env, tm = this.renderer.toneMapping; this.renderer.toneMapping = THREE.NoToneMapping; this.env = this.pmrem.fromScene(this.envScene, 0.02, 0.1, 100); this.renderer.toneMapping = tm; this.scene.environment = this.env.texture; old?.dispose();
  }
  // Called once for every drawn frame, before the picture itself.
  render(dt, wind) {
    if (this.scatters) this.atmosphere.update(this.renderer, this.now.el, this.now.haze); const c = this.clouds; if (!c.on) return;
    c.update(this.renderer, dt, this.dir, lerp(this.now.clouds, 0.95, this.now.storm), this.now.storm, wind); this.u.tCloudA.value = c.a; this.u.tCloudB.value = c.b; this.u.uCloudMix.value = c.mix;
  }
  restore() { this.atmosphere.reset(); this.clouds.reset(); } // after the graphics card lost everything
  follow(cam, level) { this.group.position.copy(cam.position); this.sea.follow(cam, level); }
}
