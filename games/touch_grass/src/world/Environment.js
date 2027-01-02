// The sky, the sun and the moon, the mountains on the horizon and all the light in the scene.
// A mood is one time of day. Blending two moods changes everything together, so the light, the haze and what the
// robot's metal reflects always fit each other.
import * as THREE from 'three';
import { lerp, makeNoise, smooth, TAU } from '../core/utils.js';
import { FOG, G } from '../effects/shading.js';
import { Atmosphere, SCATTER } from './atmosphere.js';
import { Clouds } from './clouds.js';
import { makeMoon } from './moon.js';

// el, az: height and direction of the sun. top, mid, low: the sky from above to the horizon. air: how much of the calculated
// sky is mixed in, airK: how bright. sun: color, power. sky, ground: light from the sky and from the grass. rays: how strong
// the shafts of light are. The sunrise, the sunset and the moon stand over the low places between the mountains.
export const MOODS = {
  sunrise: { name: 'Sunrise', el: 0.128, az: 0.40, top: '#3a68ac', mid: '#a7b2d8', low: '#ffd0ae', sun: '#ffc08a', power: 3.0, sky: '#9db2e0', ground: '#67704e', amb: 0.92, glow: '#ffae74', clouds: 0.44, stars: 0.06, air: 0.28, airK: 1.0, haze: 1.3, mist: 0.80, exp: 1.02, rays: 0.55, grade: { saturation: 1.08, contrast: 1.07, tint: [1.01, 0.995, 1.005], shadows: [-0.004, 0.002, 0.026], lights: [0.022, 0.010, 0.0], vignette: 0.32 } },
  morning: { name: 'Morning', el: 0.40, az: 0.75, top: '#2a69b8', mid: '#7fb2e2', low: '#dbe8ec', sun: '#ffe3b8', power: 3.6, sky: '#a6c8ee', ground: '#5d7a3c', amb: 1.0, glow: '#ffe0a8', clouds: 0.44, stars: 0, air: 0.75, airK: 0.95, haze: 1.0, mist: 0.30, exp: 0.96, rays: 0.6, grade: { saturation: 1.12, contrast: 1.07, tint: [1.0, 1.0, 0.99], shadows: [-0.004, 0.003, 0.014], lights: [0.014, 0.008, -0.010], vignette: 0.28 } },
  midday: { name: 'Midday', el: 0.86, az: 1.15, top: '#1c5cb4', mid: '#64a6e4', low: '#cfe3f0', sun: '#fff4e0', power: 3.9, sky: '#9cc6f4', ground: '#628440', amb: 1.0, glow: '#fff0d2', clouds: 0.40, stars: 0, air: 0.85, airK: 0.88, haze: 0.8, mist: 0.05, exp: 0.94, grade: { saturation: 1.12, contrast: 1.07, tint: [1, 1, 1], shadows: [-0.004, 0.002, 0.014], lights: [0.006, 0.004, 0], vignette: 0.25 } },
  golden: { name: 'Golden hour', el: 0.235, az: -0.35, top: '#2f5a98', mid: '#93a6bf', low: '#f4cd98', sun: '#ffb866', power: 4.0, sky: '#93abd6', ground: '#7d7a40', amb: 0.86, glow: '#ffab52', clouds: 0.50, stars: 0, air: 0.55, airK: 1.25, haze: 1.7, mist: 0.28, exp: 0.96, rays: 0.5, grade: { saturation: 1.13, contrast: 1.09, tint: [1.02, 0.998, 0.965], shadows: [0.0, 0.0, 0.020], lights: [0.03, 0.014, -0.018], vignette: 0.33 } },
  sunset: { name: 'Sunset', el: 0.118, az: -0.25, top: '#232a66', mid: '#86609c', low: '#f79a62', sun: '#ff9050', power: 3.4, sky: '#7a7cc0', ground: '#665446', amb: 0.86, glow: '#ff7a34', clouds: 0.46, stars: 0.10, air: 0.22, airK: 1.0, haze: 1.9, mist: 0.34, exp: 1.06, rays: 0.55, grade: { saturation: 1.06, contrast: 1.10, tint: [1.02, 0.985, 0.995], shadows: [0.006, -0.003, 0.030], lights: [0.030, 0.008, -0.010], vignette: 0.37 } },
  moonlit: { name: 'Moonlight', el: 0.245, az: 0.42, top: '#040915', mid: '#0b1830', low: '#1f3557', sun: '#a9c6ff', power: 2.1, sky: '#4a6aa8', ground: '#26384a', amb: 0.92, glow: '#5f83c4', clouds: 0.28, stars: 1, air: 0, airK: 0, haze: 1, mist: 0.50, exp: 1.34, night: 1, rays: 0.5, grade: { saturation: 0.62, contrast: 1.10, tint: [0.86, 0.985, 1.14], shadows: [-0.004, 0.002, 0.020], lights: [0.0, 0.005, 0.012], vignette: 0.42 } },
};
export const DAY = ['sunrise', 'morning', 'midday', 'golden', 'sunset', 'moonlit'];
const COLORS = ['top', 'mid', 'low', 'sun', 'sky', 'ground', 'glow'], NUMS = ['el', 'az', 'power', 'amb', 'clouds', 'stars', 'exp', 'air', 'airK', 'haze', 'mist', 'night', 'rays'];
for (const m of Object.values(MOODS)) {
  for (const k of COLORS) m[k] = new THREE.Color(m[k]);
  m.night ??= 0;
  m.rays ??= 1;
}

const NOISE = `float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
  float fbm(vec2 p){ float a = 0.5, s = 0.0; for (int i = 0; i < OCT; i++) { s += a * vn(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 3.1; a *= 0.5; } return s; }`;
const STAR = `vec3 star(vec3 d, float n, float rare, float size){ vec3 p = d * n, i = floor(p), h = fract(sin(vec3(dot(i, vec3(12.98, 78.23, 37.72)), dot(i, vec3(39.35, 11.14, 83.16)), dot(i, vec3(73.16, 52.24, 9.15)))) * 43758.5);
    if (h.x < rare) return vec3(0.0); float big = pow((h.x - rare) / (1.0 - rare), 5.0), r = length(fract(p) - 0.5 - (h.yzx - 0.5) * 0.5), a = smoothstep(size * (0.6 + 0.7 * big), 0.0, r);
    return mix(vec3(1.0, 0.84, 0.66), vec3(0.72, 0.84, 1.0), h.y) * a * (0.25 + 1.5 * big) * (0.78 + 0.22 * sin(uTime * (1.5 + 2.5 * h.z) + h.y * 60.0)); }`;
const SKY = `varying vec3 vD; uniform vec3 uTop, uMid, uSunC; uniform float uClouds, uStars, uTime, uStorm, uNight, uAir, uAirK, uCloudMix, uBolt; uniform vec3 uBoltDir; uniform sampler2D tCloudA, tCloudB, tMoon; uniform float uMoon; ${FOG} ${SCATTER} ${NOISE} ${STAR}
  void main(){
    vec3 d = normalize(vD); float y = d.y, sd = max(dot(d, uSunDir), 0.0);
    vec3 hor = mix(uFogColor, uFogSun, pow(sd, 5.0));
    vec3 c = mix(hor, uMid, smoothstep(0.0, 0.26, y)); c = mix(c, uTop, smoothstep(0.02, 0.80, y));
    #ifdef AIR
      c = mix(c, mix(hor, air(d) * uAirK, smoothstep(0.0, 0.10, y)), uAir * (1.0 - uStorm));
    #endif
    #ifndef ENV
    float veil = 1.0, moon = 0.0; vec3 face = vec3(0.0);
    if (uStars > 0.01 && y > 0.02) { // round stars of every size, and the Milky Way
      float band = dot(d, vec3(0.62, 0.44, -0.65)), milk = 0.0;
      #if OCT > 3
        milk = exp(-band * band * 16.0) * smoothstep(0.30, 0.85, fbm(d.xz * 5.0 + d.y * 4.0)); float rift = smoothstep(0.02, 0.10, abs(band + (fbm(d.zx * 6.0) - 0.45) * 0.25)); milk *= 0.35 + 0.65 * rift;
      #endif
      vec3 st = star(d, 74.0, 0.90, 0.10) * 1.5 + star(d.zxy, 150.0, 0.90 - milk * 0.25, 0.17) * 0.55;
      c += (st + vec3(0.30, 0.36, 0.55) * milk * 0.085) * uStars * smoothstep(0.02, 0.22, y);
    }
    if (uMoon > 0.01) {
      vec3 mr = normalize(cross(vec3(0.0, 1.0, 0.0), uSunDir)), mu = cross(uSunDir, mr); vec2 q = vec2(dot(d, mr), dot(d, mu)) / 0.046; float r2 = dot(q, q);
      if (sd > 0.9 && r2 < 1.2) { vec3 t = texture2D(tMoon, q * 0.5 + 0.5).rgb, n = normalize(vec3(q, sqrt(max(1.0 - r2, 0.0)))); n = normalize(n + vec3((t.rg - 0.5) * 2.2, 0.0)); moon = smoothstep(1.0, 1.0 - 3.0 * fwidth(r2) - 0.01, r2) * uMoon * (1.0 - uStorm);
        face = mix(vec3(0.86, 0.90, 1.0), vec3(1.0, 0.97, 0.90), t.b) * t.b * mix(0.035, 2.3, smoothstep(-0.06, 0.55, dot(n, normalize(vec3(-0.62, 0.20, 0.76))))); c = mix(c, face, moon); }
      c += uSunC * (pow(sd, 900.0) * 0.30 + pow(sd, 90.0) * 0.10) * uMoon * (1.0 - uStorm) * (1.0 - moon);
    }
    #endif
    c += uSunC * (pow(sd, 480.0) * 0.9 * (1.0 - uMoon) + pow(sd, 30.0) * 0.07 + pow(sd, 6.0) * 0.03) * (1.0 - uStorm * 0.85);
    float disc = smoothstep(0.99955, 0.99975, sd); c += uSunC * disc * (1.0 - uStorm) * mix(9.0, 3.4, uNight) * SUN;
    float bolt = uBolt * pow(max(dot(d, uBoltDir), 0.0), 5.0);
    #ifdef VOLUME
    if (y > 0.0) { // the panorama from clouds.js: how much light reaches each place in the clouds, colored here
      vec2 u = vec2(atan(d.x, -d.z) / 6.2831853, sqrt(y)); u.x = fract(u.x); vec2 h = 1.3 / vec2(textureSize(tCloudA, 0)); vec4 k = vec4(0.0); for (int i = 0; i < 9; i++) { vec2 v = u + h * (vec2(float(i % 3), float(i / 3)) - 1.0); k += mix(textureLod(tCloudA, v, 0.0), textureLod(tCloudB, v, 0.0), uCloudMix) / 9.0; } float dist = k.b * 40.0;
      vec3 cl = uSunC * k.r * (0.80 + pow(sd, 6.0) * 1.1 + pow(sd, 40.0) * 2.6) * (1.0 - uStorm * 0.72) + mix(mix(uFogColor, uMid, 0.55), uTop, 0.18) * k.g * 0.72; cl *= 1.0 - 0.42 * uNight; cl += vec3(0.62, 0.70, 1.0) * bolt * (0.35 + k.g); cl = mix(cl, hor, 1.0 - exp(-dist * 0.045)); c = mix(c, cl, k.a);
    }
    #else
    if (y > 0.0) { // painted clouds
      vec2 p = d.xz / (y + 0.13) * 0.62 + uTime * 0.0035; float n = fbm(p * vec2(1.0, 1.5) + fbm(p * 1.7) * 0.7), cov = mix(uClouds, 1.0, uStorm), a = smoothstep(0.80 - cov * 0.5, 1.02 - cov * 0.32, n) * smoothstep(0.015, 0.20, y);
      float lit = clamp(0.62 + (n - fbm(p * vec2(1.0, 1.5) + uSunDir.xz * 0.22 + 0.4)) * 1.6, 0.25, 1.25);
      vec3 cl = mix(mix(uMid, uFogColor, 0.6) * 0.85, mix(vec3(1.0), uSunC, 0.55) * max(max(uFogColor.r, uFogColor.g), uFogColor.b) * 1.12, lit * (1.0 - uStorm * 0.55)); cl += uSunC * pow(sd, 12.0) * 0.30 * (1.0 - a * 0.6) * (1.0 - uStorm) + vec3(0.62, 0.70, 1.0) * bolt * 0.8;
      c = mix(c, cl, a * 0.92);
    }
    #endif
    #ifndef ENV
      c = mix(c, face, moon * 0.42); // the moon shines through thin clouds
    #endif
    c = mix(c, uFogColor, uStorm * 0.94 * smoothstep(0.46, 0.16, y)); // rain and snow hide the sky low over the hills, and with it the outline of the mountains
    #ifdef ENV
      if (y < 0.0) c = mix(hor * 0.6, uFogColor * 0.3, smoothstep(0.0, -0.3, y));
    #endif
    gl_FragColor = vec4(c, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;
// Distant mountains: meadows and forest at their feet, then rock, then snow
const PEAKS = `varying vec3 vP, vN; varying vec2 vK; uniform vec3 uSunC, uSkyC, uGroundC, uMid; uniform float uStorm, uWhite; ${FOG} ${NOISE}
  float ridge(vec2 p){ float a = 0.55, s = 0.0; for (int i = 0; i < OCT; i++) { s += a * (1.0 - abs(vn(p) * 2.0 - 1.0)); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 7.7; a *= 0.52; } return s; }
  void main(){
    vec2 q = vP.xz * 0.010 + vP.y * 0.004; float r = ridge(q); vec2 g = vec2(ridge(q + vec2(0.06, 0.0)), ridge(q + vec2(0.0, 0.06))) - r; vec3 n = normalize(normalize(vN) - vec3(g.x, 0.0, g.y) * 2.4);
    float h = vP.y + (r - 0.5) * 60.0, steep = 1.0 - n.y;
    vec3 rock = mix(vec3(0.13, 0.13, 0.15), vec3(0.32, 0.30, 0.28), clamp(r * 1.2 - 0.15, 0.0, 1.0)), wood = mix(vec3(0.020, 0.055, 0.025), vec3(0.060, 0.120, 0.035), vn(vP.xz * 0.11 + vP.y * 0.05));
    vec3 alb = mix(wood, rock, smoothstep(70.0, 150.0, h + steep * 60.0)); float white = smoothstep(165.0, 235.0, h - steep * 70.0); white = max(white, uWhite * smoothstep(0.9, 0.45, steep) * 0.9); alb = mix(alb, vec3(0.86, 0.90, 0.96), white);
    float ndl = max(dot(n, uSunDir), 0.0), ao = 0.55 + 0.6 * r; vec3 c = alb * (uSunC * ndl * 1.1 + mix(uGroundC, uSkyC, n.y * 0.5 + 0.5) * ao);
    float s = pow(max(dot(normalize(vP), uSunDir), 0.0), 5.0); vec3 air = mix(mix(uFogColor, uMid, 0.50), uFogSun, s * 0.85); float a = clamp(0.34 + vK.x * 0.36 + s * 0.16 + uStorm * 0.55, 0.0, 1.0), low = smoothstep(90.0, -10.0, vP.y); a = max(a, low * 0.94);
    gl_FragColor = vec4(mix(c, mix(air, mix(uFogColor, uFogSun, s), low), a), 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

const _c = new THREE.Color(), _w = new THREE.Color(1, 1, 1);

export class Environment {
  constructor(scene, renderer) {
    this.scene = scene;
    this.renderer = renderer;
    this.group = new THREE.Group();
    scene.add(this.group);
    this.now = { grade: {} };
    for (const k of COLORS) this.now[k] = new THREE.Color();
    const C = () => ({ value: new THREE.Color() }), N = (v = 0) => ({ value: v });
    this.u = { uTop: C(), uMid: C(), uSunC: C(), uSkyC: C(), uGroundC: C(), uClouds: N(0.4), uStars: N(), uStorm: N(), uNight: N(), uAir: N(), uAirK: N(1), tAir: N(null), tCloudA: N(null), tCloudB: N(null), uCloudMix: N(1), uMoon: N(), tMoon: N(makeMoon()), uBolt: N(), uBoltDir: { value: new THREE.Vector3(1, 0.1, 0).normalize() }, uWhite: N() };
    this.atmosphere = new Atmosphere();
    this.u.tAir.value = this.atmosphere.texture;
    this.clouds = new Clouds();
    const vert = 'varying vec3 vD; void main(){ vD = (modelMatrix * vec4(position, 0.0)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
    const make = (defines) => new THREE.ShaderMaterial({ vertexShader: vert, fragmentShader: SKY, uniforms: { ...G, ...this.u }, side: THREE.BackSide, depthWrite: false, defines });
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(2900, 40, 24), make({ OCT: 4, SUN: '(1.0 - uMoon)' }));
    this.dome.renderOrder = 20; // last of the solid things, so that only the sky that can be seen is worked out
    this.dome.frustumCulled = false;
    this.group.add(this.dome);
    this.envScene = new THREE.Scene();
    this.envDome = new THREE.Mesh(new THREE.SphereGeometry(50, 24, 16), make({ OCT: 3, ENV: '', SUN: '1.0' }));
    this.envScene.add(this.envDome);
    this.envGround = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.envScene.add(new THREE.Mesh(new THREE.CircleGeometry(48, 24).rotateX(-Math.PI / 2).translate(0, -7, 0), this.envGround));
    this.sun = new THREE.DirectionalLight(0xffffff, 3);
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.03;
    this.hemi = new THREE.HemisphereLight(0xffffff, 0xffffff, 1);
    scene.add(this.sun, this.sun.target, this.hemi);
    this.pmrem = new THREE.PMREMGenerator(renderer);
    this.bolt = 0;
  }
  configure(gfx) {
    const low = gfx.detail === 'low', D = this.dome.material.defines;
    D.OCT = low ? 3 : gfx.detail === 'medium' ? 4 : 5;
    this.scatters = !low;
    this.clouds.configure(gfx.clouds === 'painted' ? 'off' : gfx.clouds);
    for (const [k, on] of [['AIR', !low], ['VOLUME', this.clouds.on]]) if (on) D[k] = ''; else delete D[k];
    this.dome.material.needsUpdate = true;
    this._peaks(low ? 1 : 2, low ? 2 : gfx.detail === 'medium' ? 3 : 5);
  }
  // Three ranges, one behind the other, all the way around. They follow the camera and are never reached.
  _peaks(fine, octaves) {
    if (this.peaks) { this.group.remove(this.peaks); this.peaks.geometry.dispose(); this.peaks.material.dispose(); }
    const n = makeNoise(4711), around = 260 * fine, deep = 9 * fine, pos = [], k = [], idx = [];
    const ranges = [[1150, 330, 105, 0], [1600, 480, 235, 0.5], [2200, 560, 410, 1]]; // distance, depth, height, how far it looks
    ranges.forEach(([dist, depth, tall, far], q) => {
      const first = pos.length / 3;
      for (let j = 0; j <= deep; j++) {
        for (let i = 0; i <= around; i++) {
          const a = (i / around) * TAU, w = j / deep, R = dist + w * depth, x = Math.sin(a) * R, z = Math.cos(a) * R, s = 1 / (330 + q * 130);
          let h = 0, amp = 0.62, f = s;
          for (let o = 0; o < 5; o++) { h += amp * (1 - Math.abs(n(x * f + q * 40 + o * 9, z * f - q * 23))) ** 1.4; amp *= 0.42; f *= 2.15; }
          const mass = smooth(-0.35, 0.55, n(Math.sin(a) * 2.3 + q * 5, Math.cos(a) * 2.3 + 11)), ends = Math.sin(Math.PI * Math.min(1, w * 0.75 + 0.12));
          pos.push(x, h * h * tall * (0.30 + 0.85 * mass) * ends * 1.15 - 34, z);
          k.push(far, w);
        }
      }
      for (let j = 0; j < deep; j++) for (let i = 0; i < around; i++) { const a = first + j * (around + 1) + i, b = a + around + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('aK', new THREE.Float32BufferAttribute(k, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    const N = g.attributes.normal; // the first and the last column are the same place
    for (let a = 0; a < N.count; a += around + 1) { const b = a + around, x = N.getX(a) + N.getX(b), y = N.getY(a) + N.getY(b), z = N.getZ(a) + N.getZ(b), l = Math.hypot(x, y, z) || 1; N.setXYZ(a, x / l, y / l, z / l); N.setXYZ(b, x / l, y / l, z / l); }
    this.peaks = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { ...G, ...this.u }, defines: { OCT: octaves }, side: THREE.DoubleSide, fragmentShader: PEAKS, vertexShader: 'attribute vec2 aK; varying vec3 vP, vN; varying vec2 vK; void main(){ vP = position; vN = normal.y < 0.0 ? -normal : normal; vK = aK; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }' }));
    this.peaks.frustumCulled = false;
    this.peaks.renderOrder = 10;
    this.group.add(this.peaks);
  }

  // a and b: names of moods, t: 0 to 1 between them. w: the weather right now (see WeatherSystem)
  set(a, b, t, w) {
    const A = MOODS[a], B = MOODS[b], n = this.now, u = this.u, storm = w.gloom, e = smooth(0, 1, t);
    for (const k of COLORS) n[k].lerpColors(A[k], B[k], e);
    for (const k of NUMS) n[k] = lerp(A[k], B[k], e);
    // the sun sets and the moon rises: the light goes out for a moment while its direction changes
    const swap = A.night !== B.night;
    u.uMoon.value = (swap && t < 0.5 ? A : swap ? B : A).night * (swap ? smooth(0.02, 0.22, Math.abs(t - 0.5)) : 1); // the moon takes the place of the sun's disc
    if (swap) { const s = t < 0.5 ? A : B; n.el = s.el * (t < 0.5 ? 1 - t * 1.4 : 0.3 + (t - 0.5) * 1.4); n.az = s.az; n.power *= smooth(0.02, 0.22, Math.abs(t - 0.5)); }
    const g = n.grade;
    for (const k of ['saturation', 'contrast', 'vignette']) g[k] = lerp(A.grade[k], B.grade[k], e);
    for (const k of ['tint', 'shadows', 'lights']) g[k] = A.grade[k].map((v, i) => lerp(v, B.grade[k][i], e));
    g.saturation *= 1 - storm * 0.14;
    G.uSunDir.value.set(-Math.sin(n.az) * Math.cos(n.el), Math.sin(n.el), -Math.cos(n.az) * Math.cos(n.el));
    const dull = _c.setRGB(0.50, 0.57, 0.64).multiplyScalar(lerp(1, 0.20, n.night)).lerp(n.mid, 0.25), fog = G.uFogColor.value.copy(n.low).lerp(dull, storm * 0.8).multiplyScalar(lerp(1, 0.86, storm));
    if (w.snowing > 0) fog.lerp(_c.setRGB(0.80, 0.85, 0.92).multiplyScalar(lerp(1, 0.25, n.night)), w.snowing * 0.55);
    G.uFogSun.value.copy(n.glow).lerp(fog, 0.18 + storm * 0.74).multiplyScalar(lerp(0.92, 0.95, storm));
    const power = n.power * lerp(1, 0.26, storm);
    this.sun.color.copy(n.sun).lerp(_w, storm * 0.4);
    this.sun.intensity = power;
    G.uSunCol.value.copy(this.sun.color).multiplyScalar(power / Math.PI);
    this.hemi.color.copy(n.sky).lerp(fog, storm * 0.6);
    this.hemi.groundColor.copy(n.ground).lerp(_w, G.uSnow.value * 0.4);
    this.hemi.intensity = n.amb * lerp(1.5, 1.75, storm) + this.bolt * 1.1;
    this.scene.environmentIntensity = 0.55 * n.amb;
    u.uTop.value.copy(n.top).lerp(fog, storm * 0.75);
    u.uMid.value.copy(n.mid).lerp(fog, storm * 0.78);
    u.uSunC.value.copy(n.sun).multiplyScalar(n.power / 3);
    u.uSkyC.value.copy(this.hemi.color).multiplyScalar(this.hemi.intensity / Math.PI);
    u.uGroundC.value.copy(n.ground).multiplyScalar(this.hemi.intensity / Math.PI);
    G.uSkyCol.value.copy(u.uSkyC.value).multiplyScalar(1.25);
    G.uGroundCol.value.copy(this.hemi.groundColor).multiplyScalar(this.hemi.intensity / Math.PI);
    u.uAir.value = n.air;
    u.uAirK.value = n.airK;
    u.uClouds.value = n.clouds;
    u.uStars.value = n.stars * (1 - storm);
    u.uStorm.value = storm;
    u.uNight.value = n.night;
    u.uBolt.value = this.bolt;
    u.uWhite.value = G.uSnow.value;
    G.uShadeK.value = 0.42 * (1 - storm * 0.85);
    G.uFog.value.set(0.00125 + w.fog * 0.0125, 2 + n.mist * 3, 0.10, Math.min(0.9, n.mist * 0.75 + w.fog * 0.3));
    this.storm = storm;
    this.dir = G.uSunDir.value;
  }
  // The picture of the sky that shiny things reflect. Only drawn again when the light has changed enough.
  bake(key) {
    if (key === this.baked) return;
    this.baked = key;
    this.envGround.color.copy(this.u.uGroundC.value).multiplyScalar(0.55).add(_c.copy(G.uSunCol.value).multiplyScalar(0.07));
    const old = this.env, tm = this.renderer.toneMapping;
    this.renderer.toneMapping = THREE.NoToneMapping;
    this.env = this.pmrem.fromScene(this.envScene, 0.02, 0.1, 100);
    this.renderer.toneMapping = tm;
    this.scene.environment = this.env.texture;
    old?.dispose();
  }
  // Once for every drawn frame, before the picture itself
  render(dt, wind) {
    if (this.scatters) this.atmosphere.update(this.renderer, this.now.el, this.now.haze);
    const c = this.clouds;
    if (!c.on) return;
    c.update(this.renderer, dt, this.dir, lerp(this.now.clouds, 0.95, this.storm), this.storm, wind);
    this.u.tCloudA.value = c.a;
    this.u.tCloudB.value = c.b;
    this.u.uCloudMix.value = c.mix;
  }
  restore() { this.atmosphere.reset(); this.clouds.reset(); this.baked = null; } // after the graphics card lost everything
  follow(camera) { this.group.position.copy(camera.position); }
}
