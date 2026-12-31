// The ocean: a Gerstner wave model shared by the GPU (water shader) and the CPU (buoyancy),
// plus the water surface mesh, the sky dome and the procedural textures they use.
import * as THREE from 'three';
import { gfx } from './gfx.js';
import { createRippleTexture, createFoamTexture } from './waterTextures.js';

export const GRAVITY = 9.81;
export const MAX_WAVES = 8;
const TAU = Math.PI * 2;

// ---------------------------------------------------------------- Wave model (CPU side)
export class WaveModel {
  constructor() {
    this.n = MAX_WAVES;
    this.dirX = new Float32Array(MAX_WAVES);
    this.dirZ = new Float32Array(MAX_WAVES);
    this.baseAmp = new Float32Array(MAX_WAVES);
    this.amp = new Float32Array(MAX_WAVES);
    this.k = new Float32Array(MAX_WAVES);
    this.omega = new Float32Array(MAX_WAVES);
    this.baseQ = new Float32Array(MAX_WAVES);
    this.q = new Float32Array(MAX_WAVES);
    this.phase = new Float32Array(MAX_WAVES);
    this.time = 0;
    this.intensity = 1;
    this.targetIntensity = 1;
    this.steepTotal = 1;
    this.uA = Array.from({ length: MAX_WAVES }, () => new THREE.Vector4());
    this.uB = Array.from({ length: MAX_WAVES }, () => new THREE.Vector4());
    this.uEventA = new THREE.Vector4();
    this.uEventB = new THREE.Vector4(1, 0, 9, 80);
    this.uSteep = { value: 1 };
    // A single travelling "mega wave" ridge used for massive wave events.
    this.event = { active: false, x: 0, z: 0, dx: 1, dz: 0, amp: 0, width: 9, halfLen: 90, front: 0, speed: 9, age: 0, life: 0, peak: 4.5 };
    this._d = { x: 0, y: 0, z: 0 };
  }

  // spec: { swellH, swellL, chopH, chopL, windDeg, speed }
  configure(spec, seed = 1) {
    const wind = (spec.windDeg || 0) * Math.PI / 180;
    const sL = spec.swellL, sH = spec.swellH, cL = spec.chopL, cH = spec.chopH;
    const defs = [
      [sL, sH * 0.62, 0.0, 0.8],
      [sL * 0.71, sH * 0.4, 0.42, 0.75],
      [cL, cH * 0.46, -0.62, 0.9],
      [cL * 0.77, cH * 0.33, 0.95, 0.85],
      [cL * 0.57, cH * 0.24, -1.3, 0.8],
      [cL * 0.38, cH * 0.13, 0.28, 0.7],
      [cL * 0.27, cH * 0.085, 1.75, 0.6],
      [cL * 0.19, cH * 0.055, -2.25, 0.5],
    ];
    let rnd = seed * 9301 + 49297;
    const rand = () => { rnd = (rnd * 9301 + 49297) % 233280; return rnd / 233280; };
    let total = 0;
    for (let i = 0; i < MAX_WAVES; i++) {
      const [L, A, off, steep] = defs[i];
      const k = TAU / Math.max(L, 0.5);
      const ang = wind + off;
      this.dirX[i] = Math.cos(ang);
      this.dirZ[i] = Math.sin(ang);
      this.baseAmp[i] = A;
      this.k[i] = k;
      this.omega[i] = Math.sqrt(GRAVITY * k) * (spec.speed || 1);
      this.baseQ[i] = steep;
      this.phase[i] = rand() * TAU;
      total += k * A * steep;
    }
    this.steepBase = total;
    this.applyIntensity(true);
  }

  // Scales amplitudes for weather; keeps the summed steepness below 0.85 so crests never loop.
  applyIntensity() {
    const I = this.intensity;
    const limit = this.steepBase * I > 0.85 ? 0.85 / (this.steepBase * I) : 1;
    let st = 0;
    for (let i = 0; i < MAX_WAVES; i++) {
      this.amp[i] = this.baseAmp[i] * I;
      this.q[i] = this.baseQ[i] * limit;
      st += this.k[i] * this.amp[i] * this.q[i];
      this.uA[i].set(this.dirX[i], this.dirZ[i], this.amp[i], this.k[i]);
      this.uB[i].set(this.omega[i], this.q[i], this.phase[i], 0);
    }
    this.steepTotal = Math.max(st, 0.05);
    this.uSteep.value = this.steepTotal;
  }

  setIntensity(v, instant = false) {
    this.targetIntensity = v;
    if (instant) { this.intensity = v; this.applyIntensity(); }
  }

  startEvent(x, z, dirAngle, opts = {}) {
    const e = this.event;
    e.active = true;
    e.x = x; e.z = z;
    e.dx = Math.cos(dirAngle); e.dz = Math.sin(dirAngle);
    e.peak = opts.amp || 4.5;
    e.width = opts.width || 10;
    e.halfLen = opts.halfLen || 90;
    e.speed = opts.speed || 8;
    e.front = opts.start != null ? opts.start : -120;
    e.life = opts.life || 30;
    e.age = 0;
  }

  update(dt) {
    this.time += dt;
    if (Math.abs(this.intensity - this.targetIntensity) > 0.002) {
      this.intensity += (this.targetIntensity - this.intensity) * Math.min(1, dt * 0.35);
      this.applyIntensity();
    }
    const e = this.event;
    if (e.active) {
      e.age += dt;
      e.front += e.speed * dt;
      const fadeIn = Math.min(1, e.age / 3);
      const fadeOut = Math.min(1, (e.life - e.age) / 3);
      e.amp = e.peak * Math.max(0, Math.min(fadeIn, fadeOut));
      if (e.age >= e.life) { e.active = false; e.amp = 0; }
    }
    this.uEventA.set(e.x, e.z, e.front, e.active ? e.amp : 0);
    this.uEventB.set(e.dx, e.dz, e.width, e.halfLen);
  }

  eventHeight(x, z) {
    const e = this.event;
    if (!e.active || e.amp <= 0) return 0;
    const ox = x - e.x, oz = z - e.z;
    const s = ox * e.dx + oz * e.dz;
    const l = Math.abs(-ox * e.dz + oz * e.dx);
    const rel = s - e.front;
    const w = rel > 0 ? e.width * 0.75 : e.width * 1.5;
    const a = e.halfLen * 0.55;
    let lat = 1;
    if (l > a) { const t = Math.min(1, (l - a) / (e.halfLen - a)); lat = 1 - t * t * (3 - 2 * t); }
    return e.amp * Math.exp(-(rel * rel) / (w * w)) * lat;
  }

  // Gerstner displacement of the undisplaced point (x0, z0).
  displace(x0, z0, out) {
    const t = this.time;
    let dx = 0, dy = 0, dz = 0;
    for (let i = 0; i < MAX_WAVES; i++) {
      const A = this.amp[i];
      const f = this.k[i] * (this.dirX[i] * x0 + this.dirZ[i] * z0) - this.omega[i] * t + this.phase[i];
      const c = Math.cos(f);
      const qa = this.q[i] * A * c;
      dx += qa * this.dirX[i];
      dz += qa * this.dirZ[i];
      dy += A * Math.sin(f);
    }
    out.x = dx; out.y = dy; out.z = dz;
    return out;
  }

  // Water height at world (x, z). Gerstner waves move points sideways, so we search for the
  // undisplaced point that lands at (x, z) with a few fixed-point iterations.
  heightAt(x, z) {
    const d = this._d;
    let x0 = x, z0 = z;
    for (let it = 0; it < 3; it++) {
      this.displace(x0, z0, d);
      x0 = x - d.x;
      z0 = z - d.z;
    }
    this.displace(x0, z0, d);
    return d.y + this.eventHeight(x, z);
  }

  // Surface normal by finite differences (used for spray direction and the wave-launch helper).
  normalAt(x, z, out) {
    const e = 0.6;
    const h = this.heightAt(x, z);
    const hx = this.heightAt(x + e, z);
    const hz = this.heightAt(x, z + e);
    out.set(-(hx - h) / e, 1, -(hz - h) / e).normalize();
    return out;
  }
}

// ---------------------------------------------------------------- Seabed map
// Seabed map: R = how shallow (0 deep, 1 beach), G = coral reef tint. fn(x, z) -> [shallow, reef].
export function createDepthTexture(rect, fn, size) {
  const data = new Uint8Array(size * size * 4);
  for (let j = 0; j < size; j++) {
    const z = rect.z0 + (j + 0.5) / size * rect.size;
    for (let i = 0; i < size; i++) {
      const x = rect.x0 + (i + 0.5) / size * rect.size;
      const [s, r] = fn(x, z);
      const k = (j * size + i) * 4;
      data[k] = Math.max(0, Math.min(1, s)) * 255;
      data[k + 1] = Math.max(0, Math.min(1, r)) * 255;
      data[k + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

// ---------------------------------------------------------------- Water surface
const WATER_VERT = /* glsl */`
uniform vec4 uWaveA[${MAX_WAVES}];
uniform vec4 uWaveB[${MAX_WAVES}];
uniform float uTime;
uniform vec4 uEventA;
uniform vec4 uEventB;
varying vec3 vWorld;
varying vec2 vP0;
varying vec3 vN;
varying float vCrest;
varying float vEvent;
varying float vFade;

float eventHeight(vec2 p) {
  if (uEventA.w <= 0.0) return 0.0;
  vec2 d = p - uEventA.xy;
  float s = dot(d, uEventB.xy);
  float l = abs(-d.x * uEventB.y + d.y * uEventB.x);
  float rel = s - uEventA.z;
  float w = rel > 0.0 ? uEventB.z * 0.75 : uEventB.z * 1.5;
  float lat = 1.0 - smoothstep(uEventB.w * 0.55, uEventB.w, l);
  return uEventA.w * exp(-rel * rel / (w * w)) * lat;
}

void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vec2 p0 = wp.xz;
  float dist = length(p0 - cameraPosition.xz);
  float fade = 1.0 - smoothstep(260.0, 640.0, dist);
  vec3 disp = vec3(0.0);
  vec3 n = vec3(0.0, 1.0, 0.0);
  float crest = 0.0;
  for (int i = 0; i < ${MAX_WAVES}; i++) {
    vec4 a = uWaveA[i];
    vec4 b = uWaveB[i];
    float A = a.z * (i < 2 ? 1.0 : fade);
    float f = a.w * dot(a.xy, p0) - b.x * uTime + b.z;
    float c = cos(f);
    float s = sin(f);
    disp.x += b.y * A * a.x * c;
    disp.z += b.y * A * a.y * c;
    disp.y += A * s;
    float wa = a.w * A;
    n.x -= a.x * wa * c;
    n.z -= a.y * wa * c;
    n.y -= b.y * wa * s;
    crest += b.y * wa * s;
  }
  float ev = eventHeight(p0);
  if (uEventA.w > 0.0) {
    n.x -= (eventHeight(p0 + vec2(0.6, 0.0)) - ev) / 0.6;
    n.z -= (eventHeight(p0 + vec2(0.0, 0.6)) - ev) / 0.6;
  }
  disp.y += ev;
  wp.xyz += disp;
  vWorld = wp.xyz;
  vP0 = p0;
  vN = normalize(n);
  vCrest = crest;
  vEvent = ev;
  vFade = fade;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const WATER_FRAG = /* glsl */`
uniform vec4 uWaveA[${MAX_WAVES}];
uniform vec4 uWaveB[${MAX_WAVES}];
uniform float uTime;
uniform vec4 uEventA;
uniform vec4 uEventB;
uniform float uSteep;
uniform vec2 uWind;
uniform float uRipple;
uniform float uMurk;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform vec3 uDeep;
uniform vec3 uShallow;
uniform vec3 uFoam;
uniform vec3 uSand;
uniform vec3 uReefA;
uniform vec3 uReefB;
uniform vec3 uSkyTop;
uniform vec3 uSkyHorizon;
uniform samplerCube uEnvMap;
uniform float uUseEnv;
uniform sampler2D uRippleMap;
uniform sampler2D uFoamMap;
uniform sampler2D uDepthMap;
uniform vec4 uDepthRect;
uniform vec3 uFogColor;
uniform float uFogDensity;
uniform float uRain;
uniform float uFlash;
uniform float uSpec;
uniform vec4 uHull;
uniform vec2 uHullState;
#ifdef REFLECT
uniform sampler2D uReflMap;
uniform mat4 uReflMat;
uniform float uReflY;
#endif
varying vec3 vWorld;
varying vec2 vP0;
varying vec3 vN;
varying float vCrest;
varying float vEvent;
varying float vFade;

float eventHeight(vec2 p) {
  vec2 d = p - uEventA.xy;
  float s = dot(d, uEventB.xy);
  float l = abs(-d.x * uEventB.y + d.y * uEventB.x);
  float rel = s - uEventA.z;
  float w = rel > 0.0 ? uEventB.z * 0.75 : uEventB.z * 1.5;
  float lat = 1.0 - smoothstep(uEventB.w * 0.55, uEventB.w, l);
  return uEventA.w * exp(-rel * rel / (w * w)) * lat;
}

vec3 skyColor(vec3 r) {
  if (uUseEnv > 0.5) return min(textureCube(uEnvMap, r).rgb, vec3(2.5));
  float h = clamp(r.y, 0.0, 1.0);
  return mix(uSkyHorizon, uSkyTop, pow(h, 0.5));
}

// Slope of one layer of wind ripples, turned by (c, s) relative to the wind.
vec2 ripple(vec2 p, vec2 turn, float tile, float speed) {
  vec2 d = vec2(uWind.x * turn.x - uWind.y * turn.y, uWind.x * turn.y + uWind.y * turn.x);
  vec2 q = vec2(dot(p, d), dot(p, vec2(-d.y, d.x))) / tile;
  vec2 s = texture2D(uRippleMap, q - vec2(uTime * speed / tile, 0.0)).xy * 2.0 - 1.0;
  return d * s.x + vec2(-d.y, d.x) * s.y;
}

#ifdef DETAIL
// Rings where raindrops land.
vec2 rainRings(vec2 p) {
  vec2 sum = vec2(0.0);
  for (int k = 0; k < 2; k++) {
    vec2 q = p * (1.7 + float(k) * 0.9) + float(k) * 13.7;
    vec2 cell = floor(q);
    vec3 h = fract(sin(vec3(dot(cell, vec2(127.1, 311.7)), dot(cell, vec2(269.5, 183.3)), dot(cell, vec2(419.2, 371.9)))) * 43758.5453);
    float t = fract(uTime * 1.3 + h.z * 7.0);
    vec2 d = q - cell - 0.3 - h.xy * 0.4;
    float r = length(d);
    float w = (r - t * 0.42) * 26.0;
    sum += d / max(r, 0.02) * sin(w) * exp(-w * w * 0.12) * (1.0 - t) * step(r, 0.5);
  }
  return sum;
}
#endif

void main() {
  vec3 N = vN;
  float crest = vCrest;
#ifdef PIXEL_NORMALS
  vec3 n = vec3(0.0, 1.0, 0.0);
  crest = 0.0;
  for (int i = 0; i < ${MAX_WAVES}; i++) {
    vec4 a = uWaveA[i];
    vec4 b = uWaveB[i];
    float A = a.z * (i < 2 ? 1.0 : vFade);
    float f = a.w * dot(a.xy, vP0) - b.x * uTime + b.z;
    float c = cos(f);
    float s = sin(f);
    float wa = a.w * A;
    n.x -= a.x * wa * c;
    n.z -= a.y * wa * c;
    n.y -= b.y * wa * s;
    crest += b.y * wa * s;
  }
  if (uEventA.w > 0.0) {
    float ev0 = eventHeight(vP0);
    n.x -= (eventHeight(vP0 + vec2(0.5, 0.0)) - ev0) / 0.5;
    n.z -= (eventHeight(vP0 + vec2(0.0, 0.5)) - ev0) / 0.5;
  }
  N = normalize(n);
#endif
  vec3 toCam = cameraPosition - vWorld;
  float dist = length(toCam);
  vec3 V = toCam / dist;
  float sunUp = max(uSunDir.y, 0.0);

  // Wind ripples in several sizes. Gusts leave some patches smoother than others.
  float gust = texture2D(uFoamMap, vWorld.xz * 0.0052 + uTime * uWind * 0.004).b;
  float rough = uRipple * (0.55 + 0.75 * gust);
  float far = smoothstep(20.0, 260.0, dist);
  vec2 slope = ripple(vWorld.xz, vec2(1.0, 0.0), 19.0, 1.5) * 0.24 + ripple(vWorld.xz, vec2(0.85, 0.53), 6.1, 0.9) * 0.22;
#ifdef DETAIL
  slope += ripple(vWorld.xz, vec2(0.78, -0.62), 2.3, 0.55) * 0.22 * (1.0 - far);
  slope += ripple(vWorld.xz, vec2(0.95, 0.31), 0.83, 0.3) * 0.16 * (1.0 - smoothstep(6.0, 30.0, dist));
#endif
  slope *= rough;
#ifdef DETAIL
  if (uRain > 0.0 && dist < 45.0) slope += rainRings(vWorld.xz) * uRain * 0.5 * (1.0 - dist / 45.0);
#endif
  slope *= 1.0 - far * 0.55;
  vec3 Nb = normalize(N + vec3(-slope.x, 0.0, -slope.y) * 0.35);
  N = normalize(N + vec3(-slope.x, 0.0, -slope.y));
  // Ripples too small to draw far away still blur the reflections.
  float alpha2 = 0.0011 + 0.020 * rough * rough * far + uRain * 0.01;

  // The seabed: depth in metres from the map, seen through the bent view ray.
  vec2 duv = (vWorld.xz - uDepthRect.xy) / uDepthRect.z;
  vec4 dm = uDepthRect.w > 0.5 && duv.x > 0.0 && duv.y > 0.0 && duv.x < 1.0 && duv.y < 1.0
    ? texture2D(uDepthMap, duv) : vec4(0.0);
  float shallow = dm.r;
  float depth = 11.0 * pow(1.0 - shallow, 1.35) + 0.12 + max(vWorld.y, -0.1) * 0.6;
  vec3 T = refract(-V, N, 0.752);
  float down = max(-T.y, 0.38);
  vec2 bed = vWorld.xz + T.xz / down * depth;
  float path = depth * (1.0 + 1.0 / down) * uMurk;
  vec3 trans = exp(-path * vec3(0.30, 0.055, 0.045));
  vec4 bedN = texture2D(uFoamMap, bed * 0.021);
  float bedF = texture2D(uFoamMap, bed * 0.17).a;
  vec3 floorCol = uSand * (0.78 + 0.30 * bedN.b) * (0.86 + 0.24 * bedF);
  float reef = dm.g * smoothstep(0.35, 0.6, bedN.r * 0.6 + bedF * 0.35 + dm.g * 0.35);
  vec3 reefCol = mix(uReefA, uReefB, smoothstep(0.35, 0.65, texture2D(uFoamMap, bed * 0.047 + 0.3).b)) * (0.45 + 0.75 * bedF);
  floorCol = mix(floorCol, reefCol, reef * 0.85);
#ifdef CAUSTICS
  // Two nets of light sliding over each other, stronger close to the surface.
  vec2 cuv = bed * 0.13 + slope * 0.05;
  float ca = min(texture2D(uFoamMap, cuv + uTime * vec2(0.021, 0.013)).g, texture2D(uFoamMap, cuv * 1.27 - uTime * vec2(0.017, 0.023) + 0.37).g);
  floorCol *= 0.84 + ca * 3.2 * exp(-depth * 0.28) * smoothstep(0.05, 0.5, uSunDir.y) * uSpec;
#endif
  float light = 0.42 + 0.58 * max(uSunDir.y, 0.15);
  vec3 scatter = mix(uDeep, uShallow, smoothstep(0.0, 1.0, shallow) * 0.72);
  vec3 body = mix(scatter, floorCol, trans * smoothstep(0.02, 0.3, shallow));
  // Light shining through the crests, strongest when looking toward the sun.
  float hgt = clamp(vWorld.y * 0.42 + 0.12 + crest * 0.35, 0.0, 1.0);
  vec3 through = normalize(uSunDir + N * 0.45);
  float sss = pow(max(dot(V, -through), 0.0), 3.0) * 1.5 + 0.16 * pow(max(dot(N, V), 0.0), 2.0);
  body += (uShallow * 0.65 + uDeep * 0.35) * hgt * sss * (0.35 + 0.65 * uSunColor.g);
  // Slopes that face the sun look lighter than those in the lee.
  body *= light * (0.86 + 0.28 * max(dot(N, uSunDir), 0.0)) + uFlash * 0.6;

  // Reflection. The Fresnel term allows for the ripples, so the horizon doesn't turn to glass.
  float facing = max(dot(N, V), 0.0);
  float sig = sqrt(alpha2 + 0.006 * rough);
  float fresnel = 0.02 + 0.98 * pow(1.0 - facing, 5.0 * exp(-2.69 * sig)) / (1.0 + 22.7 * pow(sig, 1.5));
  vec3 R = reflect(-V, N);
  R.y = abs(R.y) + sig * 0.35;
  R = normalize(R);
  vec3 refl = skyColor(R);
#ifdef REFLECT
  vec4 rp = uReflMat * vec4(vWorld.x, uReflY, vWorld.z, 1.0);
  vec2 bend = vec2(dot(Nb.xz, vec2(viewMatrix[0][0], viewMatrix[2][0])), abs(dot(Nb.xz, vec2(viewMatrix[0][2], viewMatrix[2][2]))) * 0.6);
  vec2 ruv = rp.xy / rp.w + bend * vec2(0.16, 0.24) * min(1.0, 9.0 / dist + 0.12);
  vec4 scene = texture2D(uReflMap, clamp(ruv, 0.002, 0.998), 1.6); // a little blurred: leaves would sparkle
  refl = mix(refl, scene.rgb / max(scene.a, 0.01), clamp(scene.a, 0.0, 1.0) * 0.92 * smoothstep(0.46, 0.2, dot(Nb, V)));
#endif
  vec3 col = mix(body, refl, clamp(fresnel, 0.0, 1.0));

  // Sun glitter from the slopes that are too small to see one by one.
  vec3 H = normalize(V + uSunDir);
  float nh = max(dot(N, H), 0.0);
  float tan2 = (1.0 - nh * nh) / max(nh * nh, 0.001);
  float lobe = exp(-tan2 / alpha2) / (3.14159 * alpha2 * nh * nh * nh * nh + 1e-5);
  float fh = 0.02 + 0.98 * pow(1.0 - max(dot(V, H), 0.0), 5.0);
  float glint = min(lobe * fh / (4.0 * max(facing, 0.12)), 14.0);
  float sheen = exp(-tan2 / (alpha2 + 0.03)) * 0.22;
  col += uSunColor * (glint + sheen) * uSpec * smoothstep(0.0, 0.05, uSunDir.y);

  // Foam: breaking crests, the mega wave ridge, the shore and the churn around the hull.
  vec4 f1 = texture2D(uFoamMap, vP0 * 0.058 + uTime * uWind * 0.006);
  vec4 f2 = texture2D(uFoamMap, vP0.yx * 0.19 - uTime * uWind * 0.012);
  float lace = f1.r * 0.62 + f2.r * 0.38;
  float cover = smoothstep(0.5, 1.15, crest / uSteep + (f1.b - 0.5) * 0.5) * 0.62;
  cover = max(cover, smoothstep(0.45, 1.0, vEvent / max(uEventA.w, 0.01)) * step(0.01, uEventA.w) * 0.85);
  // Swash: bands that run up the beach, break up and slide back.
  float swell = shallow * 26.0 - uTime * 0.9 + f1.b * 3.0;
  float band = pow(0.5 + 0.5 * sin(swell), 3.0);
  cover = max(cover, smoothstep(0.70, 0.96, shallow) * (0.12 + 0.72 * band));
  cover = max(cover, smoothstep(0.94, 1.0, shallow) * 0.8);
  vec2 hq = vWorld.xz - uHull.xy;
  vec2 hull = vec2(dot(hq, vec2(-uHull.w, uHull.z)) / 0.62, dot(hq, uHull.zw) / 1.75);
  float he = length(hull);
  float contact = uHullState.x * (1.0 - smoothstep(0.75, 1.5, he));
  cover = max(cover, uHullState.x * smoothstep(1.75, 0.95, he) * (0.35 + 0.5 * uHullState.y));
  float foam = smoothstep(1.0 - cover, 1.32 - cover * 0.9, lace + (f2.a - 0.4) * 0.16) * step(0.01, cover);
  // Air whipped into the water below the foam makes it milky.
  col = mix(col, mix(uShallow, uFoam, 0.35) * light, smoothstep(0.25, 1.0, cover) * 0.42 * (1.0 - foam));
  col *= 1.0 - contact * 0.45 * (1.0 - foam);
  float foamLight = 0.46 + 0.30 * sunUp + 0.34 * max(dot(N, uSunDir), 0.0);
  col = mix(col, uFoam * foamLight * (0.80 + 0.28 * f2.a) + uFlash * 0.3, foam * 0.92);

  float fogF = 1.0 - exp(-uFogDensity * uFogDensity * dist * dist);
  col = mix(col, uFogColor, clamp(fogF, 0.0, 1.0));
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

// A big plane whose vertices bunch up near the middle; it follows the camera.
function createWaterGeometry(n) {
  const half = 1100;
  const a = 0.32 * n;
  const b = half - a;
  const coords = new Float32Array(n + 1);
  for (let i = 0; i <= n; i++) {
    const u = (i / n) * 2 - 1;
    coords[i] = a * u + b * u * u * u;
  }
  const pos = new Float32Array((n + 1) * (n + 1) * 3);
  let p = 0;
  for (let j = 0; j <= n; j++) {
    for (let i = 0; i <= n; i++) {
      pos[p++] = coords[i];
      pos[p++] = 0;
      pos[p++] = coords[j];
    }
  }
  const idx = new Uint32Array(n * n * 6);
  let k = 0;
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const v = j * (n + 1) + i;
      idx[k++] = v; idx[k++] = v + n + 1; idx[k++] = v + 1;
      idx[k++] = v + 1; idx[k++] = v + n + 1; idx[k++] = v + n + 2;
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6);
  return g;
}

// Mirrors the camera in the sea and draws the scene from there, for the water to reflect.
// Everything on layer 1 (water, sky, spray, wakes) is left out: the sky comes from the cube map.
export const NOT_REFLECTED = 1;
class Reflection {
  constructor(uniforms) {
    this.uniforms = uniforms;
    this.target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 0, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
    this.camera = new THREE.PerspectiveCamera();
    this.camera.layers.set(0);
    this.plane = new THREE.Plane();
    this.clip = new THREE.Vector4();
    this.q = new THREE.Vector4();
    this.size = new THREE.Vector2();
    this.look = new THREE.Vector3();
    this.up = new THREE.Vector3();
    this.color = new THREE.Color();
    this.y = 0;
  }

  render(renderer, scene, cam, y, scale) {
    this.y += (y - this.y) * 0.15; // the sea level around the camera, without the chop
    y = this.y;
    renderer.getDrawingBufferSize(this.size).multiplyScalar(scale).floor();
    if (this.target.width !== this.size.x || this.target.height !== this.size.y) this.target.setSize(this.size.x, this.size.y);
    const m = this.camera;
    cam.updateMatrixWorld();
    m.position.setFromMatrixPosition(cam.matrixWorld);
    this.look.set(0, 0, -1).transformDirection(cam.matrixWorld).add(m.position);
    this.up.set(0, 1, 0).transformDirection(cam.matrixWorld);
    m.position.y = 2 * y - m.position.y;
    this.look.y = 2 * y - this.look.y;
    m.up.set(-this.up.x, this.up.y, -this.up.z);
    m.lookAt(this.look);
    m.updateMatrixWorld();
    m.projectionMatrix.copy(cam.projectionMatrix);
    m.matrixWorldInverse.copy(m.matrixWorld).invert();
    this.uniforms.uReflMat.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1)
      .multiply(m.projectionMatrix).multiply(m.matrixWorldInverse);
    this.uniforms.uReflY.value = y;
    // Clip away what is under water, so that seabeds don't show in the reflection.
    this.plane.setComponents(0, 1, 0, -(y - 0.08)).applyMatrix4(m.matrixWorldInverse);
    const c = this.clip.set(this.plane.normal.x, this.plane.normal.y, this.plane.normal.z, this.plane.constant);
    const p = m.projectionMatrix.elements;
    const q = this.q.set((Math.sign(c.x) + p[8]) / p[0], (Math.sign(c.y) + p[9]) / p[5], -1, (1 + p[10]) / p[14]);
    c.multiplyScalar(2 / c.dot(q));
    p[2] = c.x; p[6] = c.y; p[10] = c.z + 1; p[14] = c.w;
    m.projectionMatrixInverse.copy(m.projectionMatrix).invert();

    const alpha = renderer.getClearAlpha(), auto = renderer.shadowMap.autoUpdate;
    renderer.getClearColor(this.color);
    renderer.setClearColor(0x000000, 0);
    renderer.shadowMap.autoUpdate = false;
    renderer.setRenderTarget(this.target);
    renderer.clear();
    renderer.render(scene, m);
    renderer.setRenderTarget(null);
    renderer.shadowMap.autoUpdate = auto;
    renderer.setClearColor(this.color, alpha);
  }

  dispose() { this.target.dispose(); }
}

export class Water {
  constructor(waves) {
    this.waves = waves;
    this.emptyDepth = new THREE.DataTexture(new Uint8Array(4), 1, 1, THREE.RGBAFormat);
    this.emptyDepth.needsUpdate = true;
    this.uniforms = {
      uWaveA: { value: waves.uA },
      uWaveB: { value: waves.uB },
      uTime: { value: 0 },
      uEventA: { value: waves.uEventA },
      uEventB: { value: waves.uEventB },
      uSteep: waves.uSteep,
      uWind: { value: new THREE.Vector2(1, 0) },
      uRipple: { value: 1 },
      uMurk: { value: 1 },
      uSunDir: { value: new THREE.Vector3(0.3, 0.6, 0.2).normalize() },
      uSunColor: { value: new THREE.Color(1, 0.95, 0.85) },
      uDeep: { value: new THREE.Color('#0a4a6e') },
      uShallow: { value: new THREE.Color('#2ad4d0') },
      uFoam: { value: new THREE.Color('#ffffff') },
      uSand: { value: new THREE.Color('#ecd9a8') },
      uReefA: { value: new THREE.Color('#ff7a8a') },
      uReefB: { value: new THREE.Color('#ffc861') },
      uSkyTop: { value: new THREE.Color('#2d7fd3') },
      uSkyHorizon: { value: new THREE.Color('#bfe6ff') },
      uEnvMap: { value: null },
      uUseEnv: { value: 0 },
      uRippleMap: { value: null },
      uFoamMap: { value: null },
      uDepthMap: { value: this.emptyDepth },
      uDepthRect: { value: new THREE.Vector4(0, 0, 1, 0) },
      uFogColor: { value: new THREE.Color('#bfe6ff') },
      uFogDensity: { value: 0.0016 },
      uRain: { value: 0 },
      uFlash: { value: 0 },
      uSpec: { value: 1 },
      uHull: { value: new THREE.Vector4(0, 0, 0, 1) }, // the player's ski: x, z, forward x, forward z
      uHullState: { value: new THREE.Vector2(0, 0) }, // in the water 0-1, speed 0-1
      uReflMap: { value: null },
      uReflMat: { value: new THREE.Matrix4() },
      uReflY: { value: 0 },
    };
    this.mesh = null;
    this.setQuality();
  }

  // Reads its settings from the current preset in gfx.js.
  setQuality() {
    const g = gfx();
    const u = this.uniforms;
    if (!u.uFoamMap.value || u.uFoamMap.value.image.width !== g.waterTex) {
      if (u.uFoamMap.value) { u.uFoamMap.value.dispose(); u.uRippleMap.value.dispose(); }
      u.uRippleMap.value = createRippleTexture(g.waterTex, g.anisotropy);
      u.uFoamMap.value = createFoamTexture(g.waterTex, g.anisotropy);
    }
    if (g.reflect && !this.reflection) this.reflection = new Reflection(u);
    else if (!g.reflect && this.reflection) { this.reflection.dispose(); this.reflection = null; }
    u.uReflMap.value = this.reflection ? this.reflection.target.texture : null;
    const defines = {};
    if (g.waterDetail) { defines.PIXEL_NORMALS = 1; defines.DETAIL = 1; defines.CAUSTICS = 1; }
    if (g.reflect) defines.REFLECT = 1;
    const material = new THREE.ShaderMaterial({
      vertexShader: WATER_VERT,
      fragmentShader: WATER_FRAG,
      uniforms: u,
      defines,
    });
    if (this.mesh) {
      this.mesh.geometry.dispose();
      this.mesh.material.dispose();
      this.mesh.geometry = createWaterGeometry(g.waterGrid);
      this.mesh.material = material;
    } else {
      this.mesh = new THREE.Mesh(createWaterGeometry(g.waterGrid), material);
      this.mesh.frustumCulled = false;
      this.mesh.renderOrder = -1;
      this.mesh.layers.set(NOT_REFLECTED);
    }
  }

  // def: the environment, for its wind, chop and water colour.
  setCharacter(def) {
    const w = def.waves, a = THREE.MathUtils.degToRad(w.windDeg || 0);
    this.uniforms.uWind.value.set(Math.cos(a), Math.sin(a));
    this.uniforms.uRipple.value = Math.min(1.35, 0.62 + w.chopH * 1.1);
    this.uniforms.uMurk.value = def.murk || 1;
  }

  setDepthMap(tex, rect) {
    if (this.uniforms.uDepthMap.value && this.uniforms.uDepthMap.value !== this.emptyDepth) {
      this.uniforms.uDepthMap.value.dispose();
    }
    this.uniforms.uDepthMap.value = tex || this.emptyDepth;
    if (rect) this.uniforms.uDepthRect.value.set(rect.x0, rect.z0, rect.size, 1);
    else this.uniforms.uDepthRect.value.set(0, 0, 1, 0);
  }

  // The hull darkens the water it sits in and stirs up foam around it.
  setHull(x, z, fx, fz, wet, pace) {
    this.uniforms.uHull.value.set(x, z, fx, fz);
    this.uniforms.uHullState.value.set(wet, pace);
  }

  update(camera) {
    this.uniforms.uTime.value = this.waves.time;
    // Snap to a 2 m grid so the dense centre stays under the camera without jitter.
    this.mesh.position.set(Math.round(camera.position.x / 2) * 2, 0, Math.round(camera.position.z / 2) * 2);
  }

  renderReflection(renderer, scene, camera, focus) {
    if (this.reflection) this.reflection.render(renderer, scene, camera, this.waves.heightAt(focus.x, focus.z), gfx().reflect);
  }
}

// ---------------------------------------------------------------- Sky dome
const SKY_VERT = /* glsl */`
varying vec3 vDir;
void main() {
  vDir = position;
  vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  gl_Position = p.xyww;
}
`;

const SKY_FRAG = /* glsl */`
uniform vec3 uTop;
uniform vec3 uHorizon;
uniform vec3 uGround;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform vec3 uCloudColor;
uniform vec3 uCloudShade;
uniform float uCloud;
uniform float uTime;
uniform float uNight;
uniform float uFlash;
uniform float uSunSize;
uniform float uGain;
varying vec3 vDir;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}
float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < OCTAVES; i++) { v += a * noise(p); p = p * 2.03 + 7.1; a *= 0.5; }
  return v;
}

void main() {
  vec3 d = normalize(vDir);
  float h = d.y;
  vec3 col = mix(uHorizon, uTop, pow(clamp(h, 0.0, 1.0), 0.5));
  col = mix(col, uGround, smoothstep(0.0, -0.1, h));
  float sd = max(dot(d, uSunDir), 0.0);
  col += uSunColor * (pow(sd, 6.0) * 0.18 + pow(sd, 48.0) * 0.45);
  col += uSunColor * smoothstep(1.0 - uSunSize, 1.0 - uSunSize * 0.5, sd) * (3.0 - uNight * 1.6);

  if (uNight > 0.0 && h > 0.0) {
    vec2 c = floor(vec2(atan(d.z, d.x) * 260.0, h * 420.0));
    float st = step(0.9965, hash(c)) * (0.6 + 0.4 * sin(uTime * 3.0 + hash(c + 3.0) * 20.0));
    col += vec3(st) * uNight * smoothstep(0.02, 0.3, h) * (1.0 - uCloud);
  }

  if (h > -0.02) {
    vec2 uv = d.xz / (max(h, 0.0) + 0.14) * 0.85 + uTime * vec2(0.008, 0.003);
    float n = fbm(uv * 1.3);
    float cov = smoothstep(1.0 - uCloud * 0.95, 1.25 - uCloud * 0.75, n);
    float lit = fbm(uv * 1.3 + uSunDir.xz * 0.25);
    vec3 cc = mix(uCloudColor, uCloudShade, clamp((lit - n) * 3.0 + 0.45, 0.0, 1.0));
    cc += uSunColor * pow(sd, 10.0) * 0.6;
    col = mix(col, cc, cov * smoothstep(-0.02, 0.1, h) * 0.95);
    col += uFlash * vec3(0.55, 0.6, 0.85) * (0.25 + cov);
  }
  gl_FragColor = vec4(col * uGain, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

export class Sky {
  constructor(quality) {
    this.uniforms = {
      uTop: { value: new THREE.Color('#2d7fd3') },
      uHorizon: { value: new THREE.Color('#bfe6ff') },
      uGround: { value: new THREE.Color('#1a5c80') },
      uSunDir: { value: new THREE.Vector3(0.3, 0.6, 0.2).normalize() },
      uSunColor: { value: new THREE.Color(1, 0.95, 0.85) },
      uCloudColor: { value: new THREE.Color('#ffffff') },
      uCloudShade: { value: new THREE.Color('#9fb4c8') },
      uCloud: { value: 0.35 },
      uTime: { value: 0 },
      uNight: { value: 0 },
      uFlash: { value: 0 },
      uSunSize: { value: 0.0009 },
      uGain: { value: 1 }, // brightness of the whole sky
    };
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(1800, 40, 20), null);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = -2;
    this.mesh.layers.set(NOT_REFLECTED);
    this.setQuality(quality);
  }

  setQuality(quality) {
    if (this.mesh.material) this.mesh.material.dispose();
    this.mesh.material = new THREE.ShaderMaterial({
      vertexShader: SKY_VERT,
      fragmentShader: SKY_FRAG,
      uniforms: this.uniforms,
      side: THREE.BackSide,
      depthWrite: false,
      defines: { OCTAVES: quality === 'low' ? 3 : quality === 'medium' ? 4 : 5 },
    });
  }
}
