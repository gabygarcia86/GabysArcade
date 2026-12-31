// What all the effects share: the two sprite sheets, how they're read in a shader, and the bigger
// effects that are meshes of their own (warning circles, shockwaves, flying slashes, the chapter's exit).
//   fx_painted.webp  painted in Art Motion Studio (art_source/art_motion/effects): petals, leaves, ink, brush strokes
//   fx_sim.webp      simulated in Blender (blender/pipeline/fx_sim.py): fire, an explosion, a puff of smoke
import * as THREE from 'three';
import { addImage, images } from './assets.js';
import { Shared } from './shared.js';

addImage('fx_painted', 'assets/textures/effects/fx_painted.webp');
addImage('fx_sim', 'assets/textures/effects/fx_sim.webp');

// Cells of the painted sheet, in rows of four. 0 is a plain soft dot.
export const CELL = { dot: 0, petal: 1, petal2: 2, maple: 3, bamboo: 4, splat: 5, slash: 6, glint: 7, flake: 8, wisp: 15, impact: 16, puff: 100, blast: 200 };
export const FRAMES = { puff: 16, blast: 24, flame: 32 };

export const FxUniforms = {
  uPaint: { value: null }, uSim: { value: null },
  uLight: { value: new THREE.Color(1, 1, 1) }, // the light in the scene, for things that don't glow
};
// Called once the pictures are here.
export function readyFx() {
  for (const [name, slot] of [['fx_painted', 'uPaint'], ['fx_sim', 'uSim']]) {
    if (FxUniforms[slot].value || !images[name]) continue;
    const t = new THREE.Texture(images[name]);
    t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
    FxUniforms[slot].value = t;
  }
}

export const NOISE = `
float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float n2(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x), f.y); }`;

// p runs from the top left (0,0) to the bottom right (1,1) of the cell.
export const FX_PARS = `
uniform sampler2D uPaint, uSim;
vec4 fxPaint(float i, vec2 p){ return texture2D(uPaint, (vec2(mod(i, 4.0), floor(i / 4.0)) + clamp(p, 0.01, 0.99)) / 4.0); }
// The smoke was lit in Blender. Here its grey only shades the color it gets in the game.
vec4 fxPuff(float i, vec2 p){ p = clamp(p, 0.01, 0.99); vec4 t = texture2D(uSim, vec2((mod(i, 8.0) + p.x) / 8.0, (5.0 + floor(i / 8.0) + p.y) / 8.0)); return vec4(min(t.rgb * 3.0, vec3(1.35)), t.a); }
vec4 fxBlast(float i, vec2 p){ p = clamp(p, 0.01, 0.99); vec4 t = texture2D(uSim, vec2((mod(i, 8.0) + p.x) / 8.0, (2.0 + floor(i / 8.0) + p.y) / 8.0)); float hot = max(0.0, t.r - t.b); return vec4(t.rgb * 1.3 + vec3(1.0, 0.55, 0.16) * hot * hot * 1.6, t.a); }
vec4 fxFlame(float i, vec2 p){ p = clamp(p, 0.02, 0.98); return texture2D(uSim, vec2((mod(i, 16.0) + p.x) / 16.0, (floor(i / 16.0) + p.y) / 8.0)); }
vec4 fxCell(float c, vec2 p){
  if (c < 0.5) { float d = length(p - 0.5) * 2.0; float a = max(0.0, 1.0 - d); return vec4(1.0, 1.0, 1.0, a * a * (0.6 + 0.4 * a)); }
  if (c < 50.0) return fxPaint(c - 1.0, p);
  float f = fract(c);
  if (c < 150.0) return mix(fxPuff(floor(c) - 100.0, p), fxPuff(min(15.0, floor(c) - 99.0), p), f);
  return mix(fxBlast(floor(c) - 200.0, p), fxBlast(min(23.0, floor(c) - 199.0), p), f);
}`;

const glowMat = (o) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, ...o, uniforms: { uTime: Shared.time, ...FxUniforms, ...o.uniforms } });
const UV_VERT = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';

// A circle on the ground that fills up until it goes off.
export function warningCircle(radius, color = 0xff2a1a) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(radius * 2.3, radius * 2.3), glowMat({
    blending: THREE.NormalBlending,
    uniforms: { uColor: { value: new THREE.Color(color) }, uK: { value: 0 } }, vertexShader: UV_VERT,
    fragmentShader: `${NOISE}${FX_PARS} uniform vec3 uColor; uniform float uK, uTime; varying vec2 vUv;
      void main(){
        vec2 p = (vUv - 0.5) * 2.3; float r = length(p), a = atan(p.y, p.x);
        float s = sin(uTime * 0.8), c = cos(uTime * 0.8); vec2 q = mat2(c, -s, s, c) * p;
        float brush = texture2D(uPaint, vec2(0.25, 0.75) + q * 0.186).a;
        float edge = smoothstep(0.035, 0.0, abs(r - 1.0)), inside = smoothstep(1.0, 0.98, r);
        float front = smoothstep(uK, uK - 0.03, r) * inside;
        float n = n2(vec2(a * 5.0, r * 6.0 - uTime * 3.0));
        float rim = smoothstep(0.10, 0.0, uK - r) * front;
        float al = max(edge * 0.95, brush * 0.75 * (0.75 + 0.25 * sin(uTime * 14.0))) + front * (0.20 + 0.18 * n * r) + rim * 0.6;
        vec3 col = uColor * (1.2 + rim * 2.0 + edge);
        gl_FragColor = vec4(col, min(al, 0.95));
      }`,
  }));
  m.rotation.x = -Math.PI / 2; m.renderOrder = 4;
  return m;
}

// A low wall of force that runs outward over the ground. Its scale is its radius.
export function shockRing(color = 0xffc070) {
  const g = new THREE.CylinderGeometry(1, 1, 1, 72, 1, true); g.translate(0, 0.5, 0);
  const m = new THREE.Mesh(g, glowMat({
    uniforms: { uColor: { value: new THREE.Color(color) }, uA: { value: 1 } }, vertexShader: UV_VERT,
    fragmentShader: `${NOISE} uniform vec3 uColor; uniform float uA, uTime; varying vec2 vUv;
      void main(){ float y = vUv.y; float n = n2(vec2(vUv.x * 60.0, y * 2.0 - uTime * 5.0)) * 0.6 + n2(vec2(vUv.x * 140.0, y * 5.0 - uTime * 9.0)) * 0.4;
        float a = smoothstep(0.25 + y * 0.8, 0.9, n + (1.0 - y) * 0.35) + smoothstep(0.14, 0.0, y) * 0.9; gl_FragColor = vec4(uColor * 2.2 * a * uA, a * uA); }`,
  }));
  m.renderOrder = 12;
  return m;
}

// A slash that flies across the ground: a curved brush stroke with a hot edge.
export function flyingSlash(size, color = 0xff3a3a, arc = 2.2) {
  const n = 28, pos = [], uv = [], idx = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, a = (t - 0.5) * arc, w = size * 0.42 * Math.pow(Math.max(0, Math.cos((t - 0.5) * Math.PI)), 0.6);
    for (const [r, v] of [[size, 1], [size - w, 0]]) { pos.push(Math.sin(a) * r, (1 - v) * 0.10, Math.cos(a) * r - size + size * 0.18); uv.push(t, v); }
    if (i < n) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  const m = new THREE.Mesh(g, glowMat({ uniforms: { uColor: { value: new THREE.Color(color) }, uA: { value: 1 } }, vertexShader: UV_VERT, fragmentShader: `${FX_PARS} uniform vec3 uColor; uniform float uA, uTime; varying vec2 vUv;
    void main(){ float s = texture2D(uPaint, vec2(0.53 + 0.44 * abs(fract(vUv.x + uTime * 0.7) * 2.0 - 1.0), 0.54 + 0.17 * vUv.y)).a;
      float e = pow(vUv.y, 7.0), ends = smoothstep(0.0, 0.12, vUv.x) * smoothstep(1.0, 0.88, vUv.x); float a = (s * (0.25 + 0.6 * vUv.y) + e) * ends * uA;
      gl_FragColor = vec4(mix(uColor * 1.8, vec3(2.6), e * 0.7) * a, a); }` }));
  m.renderOrder = 12;
  return m;
}

// Where a chapter ends: a painted circle on the ground with light rising from it.
export function exitGate(r) {
  const g = new THREE.Group(), color = new THREE.Color(0xffcf86);
  const ring = new THREE.Mesh(new THREE.PlaneGeometry(r * 2.7, r * 2.7), glowMat({ uniforms: { uColor: { value: color } }, vertexShader: UV_VERT, fragmentShader: `${NOISE}${FX_PARS} uniform vec3 uColor; uniform float uTime; varying vec2 vUv;
    void main(){ vec2 p = vUv - 0.5; float s = sin(uTime * 0.25), c = cos(uTime * 0.25); vec2 q = mat2(c, -s, s, c) * p; float r = length(p) * 2.0;
      float a = texture2D(uPaint, vec2(0.25, 0.75) + q * 0.5).a * step(max(abs(q.x), abs(q.y)), 0.5); float pool = smoothstep(0.85, 0.0, r) * (0.16 + 0.05 * sin(uTime * 2.0));
      float ripple = smoothstep(0.05, 0.0, abs(r - fract(uTime * 0.35) * 0.8)) * (1.0 - fract(uTime * 0.35)) * 0.35;
      gl_FragColor = vec4(uColor * (a * 1.9 + pool + ripple), 1.0); }` }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.09; ring.renderOrder = 4;
  const veil = new THREE.CylinderGeometry(r * 0.86, r * 0.80, 7, 48, 1, true); veil.translate(0, 3.5, 0);
  const light = new THREE.Mesh(veil, glowMat({ uniforms: { uColor: { value: color } }, vertexShader: UV_VERT, fragmentShader: `${NOISE} uniform vec3 uColor; uniform float uTime; varying vec2 vUv;
    void main(){ float n = n2(vec2(vUv.x * 26.0, vUv.y * 1.5 - uTime * 0.5)) * 0.6 + n2(vec2(vUv.x * 60.0, vUv.y * 2.0 - uTime * 0.9)) * 0.4;
      float a = pow(1.0 - vUv.y, 2.2) * (0.10 + 0.55 * smoothstep(0.45, 0.85, n)); gl_FragColor = vec4(uColor * a, 1.0); }` }));
  const far = new THREE.CylinderGeometry(r * 0.28, r * 0.42, 34, 24, 1, true); far.translate(0, 17, 0);
  const beam = new THREE.Mesh(far, glowMat({ uniforms: { uColor: { value: color } }, vertexShader: 'varying vec2 vUv; varying float vF; void main(){ vUv = uv; vec4 p = modelViewMatrix * vec4(position, 1.0); vF = abs(normalize(normalMatrix * normal).z); gl_Position = projectionMatrix * p; }', fragmentShader: 'uniform vec3 uColor; varying vec2 vUv; varying float vF; void main(){ gl_FragColor = vec4(uColor * 0.16 * vF * vF * pow(1.0 - vUv.y, 1.3), 1.0); }' }));
  light.renderOrder = beam.renderOrder = 12;
  g.add(ring, light, beam);
  return g;
}
