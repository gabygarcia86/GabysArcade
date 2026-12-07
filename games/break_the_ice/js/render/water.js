/*
 * The Arctic Ocean: a plane displaced by a few travelling waves in the vertex shader,
 * with fresnel sky reflection, a sun glint, sparkle and lighter water around the floe.
 */
import * as THREE from "three";
import { WATER_Y } from "./stage.js";

const VERT = /* glsl */ `
uniform float uTime;
uniform float uAmp;
varying vec3 vWorld;
varying vec3 vNormal;
#include <fog_pars_vertex>
void addWave(vec2 p, vec2 dir, float freq, float amp, float speed, inout float h, inout vec2 grad) {
  float ph = dot(dir, p) * freq + uTime * speed;
  h += amp * sin(ph);
  grad += amp * freq * cos(ph) * dir;
}
void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  vec2 p = world.xz;
  float h = 0.0;
  vec2 grad = vec2(0.0);
  addWave(p, normalize(vec2(1.0, 0.35)), 0.55, 0.055 * uAmp, 1.1, h, grad);
  addWave(p, normalize(vec2(-0.4, 1.0)), 0.8, 0.035 * uAmp, 1.6, h, grad);
  addWave(p, normalize(vec2(0.7, -0.8)), 1.3, 0.018 * uAmp, 2.2, h, grad);
  addWave(p, normalize(vec2(-1.0, -0.2)), 0.23, 0.09 * uAmp, 0.6, h, grad);
  world.y += h;
  vNormal = normalize(vec3(-grad.x, 1.0, -grad.y));
  vWorld = world.xyz;
  vec4 mvPosition = viewMatrix * world;
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;

const FRAG = /* glsl */ `
uniform float uTime;
uniform vec3 uDeep;
uniform vec3 uShallow;
uniform vec3 uSky;
uniform vec3 uHorizon;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform vec2 uCenter;
varying vec3 vWorld;
varying vec3 vNormal;
#include <fog_pars_fragment>
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
}
float ripple(vec2 q) {
  return noise(q) + 0.5 * noise(q * 2.3 + vec2(uTime * -0.21, uTime * 0.17));
}
void main() {
  vec3 n = normalize(vNormal);
  vec2 q = vWorld.xz * 1.25 + vec2(uTime * 0.11, uTime * 0.07);
  float e = 0.09;
  float r0 = ripple(q);
  float rx = ripple(q + vec2(e, 0.0));
  float rz = ripple(q + vec2(0.0, e));
  n = normalize(n + vec3(-(rx - r0) / e, 0.0, -(rz - r0) / e) * 0.07);
  vec3 v = normalize(cameraPosition - vWorld);
  float ndv = max(dot(n, v), 0.0);
  float fres = 0.03 + 0.97 * pow(1.0 - ndv, 5.0);
  vec3 r = reflect(-v, n);
  vec3 sky = mix(uHorizon, uSky, clamp(r.y * 1.8, 0.0, 1.0));
  vec3 water = mix(uDeep, uShallow, 0.25 + 0.35 * r0);
  float d = length(vWorld.xz - uCenter);
  water = mix(uShallow * 1.25, water, smoothstep(2.0, 8.0, d));
  vec3 col = mix(water, sky, clamp(fres * 0.9, 0.0, 1.0));
  float spec = pow(max(dot(r, uSunDir), 0.0), 380.0);
  col += uSunColor * spec * 2.6;
  float glint = smoothstep(0.93, 1.0, noise(vWorld.xz * 5.0 + uTime * 0.7));
  col += vec3(0.9, 0.97, 1.0) * glint * (0.08 + fres * 0.4);
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;

export function createWater(stage, segments) {
  const geo = new THREE.PlaneGeometry(320, 320, segments, segments);
  geo.rotateX(-Math.PI / 2);
  const uniforms = THREE.UniformsUtils.merge([
    THREE.UniformsLib.fog,
    {
      uTime: { value: 0 },
      uAmp: { value: 1 },
      uDeep: { value: new THREE.Color("#0a4f8a") },
      uShallow: { value: new THREE.Color("#2fb2df") },
      uSky: { value: new THREE.Color("#5aa6e6") },
      uHorizon: { value: stage.fogColor.clone() },
      uSunDir: { value: stage.sunDir.clone() },
      uSunColor: { value: new THREE.Color("#fff4dc") },
      uCenter: { value: new THREE.Vector2(0, 0) },
    },
  ]);
  const mat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms, fog: true });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = WATER_Y;
  mesh.receiveShadow = false;
  mesh.frustumCulled = false;
  mesh.renderOrder = -1;
  return mesh;
}

// Height of the same waves on the CPU, so floating things can bob in step.
export function waveHeight(x, z, t, amp = 1) {
  const w = (dx, dz, f, a, s) => {
    const l = Math.hypot(dx, dz);
    return a * Math.sin(((dx / l) * x + (dz / l) * z) * f + t * s);
  };
  return (
    w(1, 0.35, 0.55, 0.055 * amp, 1.1) +
    w(-0.4, 1, 0.8, 0.035 * amp, 1.6) +
    w(0.7, -0.8, 1.3, 0.018 * amp, 2.2) +
    w(-1, -0.2, 0.23, 0.09 * amp, 0.6)
  );
}
