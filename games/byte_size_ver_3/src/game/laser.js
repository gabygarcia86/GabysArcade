/*
 * The picture of a laser trap: a white-hot beam in a red glow with lightning around it, flares at both emitters,
 * light on the ground, and a warning that charges up before it fires. One draw call per beam, no bloom needed.
 * world.js decides when it hurts; the bright core is as thick as the part that does.
 */
import { T, uni } from "../core/gfx.js";
// Flat pieces, told apart by `part`: 0 the beam, 1 a flare at an emitter, 2 a warning light on a post, 3 the ground.
// `end` is the post it belongs to (0 or 1)
function pieces() {
  const pos = [], part = [], idx = [], quad = (k, end) => { const n = pos.length / 3; for (const [x, y] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) { pos.push(x, y, end); part.push(k); } idx.push(n, n + 1, n + 2, n, n + 2, n + 3); };
  quad(3, 0); quad(0, 0); quad(1, 0); quad(1, 1); quad(2, 0); quad(2, 1); const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setAttribute("part", new T.Float32BufferAttribute(part, 1)); g.setIndex(idx); return g;
}
const VERT = `attribute float part; uniform float uLen, uY, uOn, uWarn, uFat; varying vec2 vP; varying float vPart;
void main() {
  vPart = part; vec3 c = position; vec4 v; const float LENS = .36;
  if (part < .5) { // turns around its own length to face the camera
    vec3 a = (modelMatrix * vec4(0., 0., LENS, 1.)).xyz, b = (modelMatrix * vec4(0., 0., uLen - LENS, 1.)).xyz, p = mix(a, b, c.y), side = normalize(cross(b - a, cameraPosition - p));
    vP = vec2(c.x * .62, c.y * (uLen - 2. * LENS)); v = viewMatrix * vec4(p + side * vP.x * uFat, 1.);
  } else if (part > 2.5) { vP = vec2(c.x * 1.5, c.y * uLen); v = modelViewMatrix * vec4(vP.x, .045 - uY, vP.y, 1.); }
  else { // always faces the camera, a little in front of the post
    bool lens = part < 1.5; vP = vec2(c.x, c.y * 2. - 1.); float z = lens ? LENS : -.04; v = modelViewMatrix * vec4(0., lens ? 0. : 1.79 - uY, mix(z, uLen - z, c.z), 1.);
    v.xy += vP * (lens ? .95 : .7) * uFat; v.xyz *= 1. - .3 / max(1., -v.z);
  }
  gl_Position = projectionMatrix * v;
}`;
const FRAG = `uniform float uTime, uOn, uWarn, uFlash, uLen, uSeed; varying vec2 vP; varying float vPart;
float hash(float n) { return fract(sin(n * 91.345 + uSeed) * 47453.5453); }
float noise(float x) { float i = floor(x), f = fract(x); return mix(hash(i), hash(i + 1.), f * f * (3. - 2. * f)) * 2. - 1.; }
float bolt(vec2 p, float k, float reach) { float s = floor(uTime * 26. + k * .37) * 7.3 + k * 31., x = noise(p.y * 2.6 + s) * reach + noise(p.y * 9. + s * 1.7) * reach * .45; float d = abs(p.x - x), w = max(.012, fwidth(p.x) * 1.1); return (smoothstep(w * 2., w * .5, d) + exp(-d * 34.) * .3) * step(.2, hash(s)); }
void main() {
  vec3 c = vec3(0.), RED = vec3(1., .006, .02), HOT = vec3(1., .2, .1); float a = 0., blink = step(.5, fract(uTime * (3. + uWarn * 8.)));
  if (vPart < .5) {
    float d = abs(vP.x), px = fwidth(vP.x), L = uLen - .72, ends = min(vP.y, L - vP.y), edge = smoothstep(.62, .3, d);
    if (uOn > .01) {
      float pulse = pow(.5 + .5 * sin(ends * 5. - uTime * 34.), 6.), w = (.036 + .008 * sin(uTime * 61.) + .016 * pulse + .05 * uFlash) * uOn;
      float core = smoothstep(w + max(.02, px), w * .5, d), glow = exp(-d * 17.) * (1. + pulse * .7) + exp(-d * 6.5) * .2;
      float arc = bolt(vP, 1., .24) + bolt(vP, 2., .33) + bolt(vP, 3., .16); arc = min(arc, 1.6) * smoothstep(.0, .5, ends + .15);
      c += (vec3(2.6, 1.5, 1.2) * core + RED * glow * 1.05 + HOT * arc * 2.1) * uOn * (1. + uFlash * 1.6) * edge; a = max(core, clamp(glow * 1.1 + arc * .7, 0., .92) * edge) * uOn;
    }
    if (uWarn > 0.) { // a thin dotted line that gets busier until it fires
      float line = smoothstep(.012 + max(.01, px), .004, d), dots = step(.45, fract(ends * 3. - uTime * (1.5 + uWarn * 4.))), k = line * dots * (.45 + uWarn) + exp(-d * 11.) * uWarn * uWarn * .7 + bolt(vP, 5., .1) * uWarn * uWarn * .35;
      c += RED * k * 2.6 * edge; a = max(a, clamp(k * .7, 0., .8) * edge);
    }
  } else if (vPart < 2.5) {
    float r = length(vP), fall = smoothstep(1., .1, r), an = atan(vP.y, vP.x); bool lens = vPart < 1.5; float k;
    if (lens) {
      float rays = pow(abs(sin(an * 4. + uTime * 2.3)), 10.) * .5 + pow(abs(sin(an * 3. - uTime * 3.1 + 1.)), 16.) * .7;
      k = uOn * (exp(-r * 9.) * 3. + exp(-r * 3.6) * .36 + rays * exp(-r * 3.6) * .9) * (.9 + .1 * sin(uTime * 73.)) * (1. + uFlash) + uWarn * (exp(-r * (11. - uWarn * 5.)) * 2. + smoothstep(.07, .0, abs(r - (1. - fract(uTime * 2.4)) * .75)) * uWarn * .6) + .22 * exp(-r * 9.);
    } else k = (uWarn > 0. ? blink * 1.5 : uOn * 1.1) * (exp(-r * 6.) * 1.7 + exp(-r * 2.6) * .4 + .5 * exp(-abs(vP.y) * 26.) * exp(-abs(vP.x) * 3.)) + .16 * exp(-r * 8.);
    k *= fall; c = RED * min(k, 1.2) * 1.5 + vec3(1., .5, .36) * max(0., k - .9) * 1.7; a = clamp(k * .8, 0., .9);
  } else {
    float d = abs(vP.x), ends = min(vP.y, uLen - vP.y), cap = smoothstep(.0, .25, ends), n = .5 + .5 * noise(vP.y * 7.) * noise(vP.x * 9. + 4.);
    float scorch = smoothstep(.2 + .1 * n, .03, d) * .55 * cap, light = (exp(-d * 6.) * .7 + exp(-d * 2.4) * .22 * smoothstep(1.5, .5, d)) * uOn * (.88 + .12 * sin(uTime * 47.) + uFlash * .8);
    float strip = smoothstep(.02, .0, abs(d - .3) - .025) * uWarn * (.35 + .65 * blink);
    c = RED * (light * 1.25 + strip * 1.6 + exp(-d * 5.) * uWarn * .3) * cap; a = max(scorch, clamp((light * .85 + strip * .7) * cap, 0., .8));
  }
  gl_FragColor = vec4(c, a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
let shape = null, free = null;
// A beam that goes from any point to any other, such as a boss's lasers. No posts and no strip on the ground.
// show(from, to, on, warn): on 0..1 fires, warn 0..1 is the dotted line before it
export class Beam {
  constructor(fat = 1.7) {
    if (!free) { free = pieces().clone(); free.setIndex([...free.index.array].slice(6, 24)); }
    const m = (this.m = new T.Mesh(free, new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, uniforms: { uTime: uni.uTime, uLen: { value: 1 }, uY: { value: 0 }, uFat: { value: fat }, uSeed: { value: Math.random() * 40 }, uOn: { value: 0 }, uWarn: { value: 0 }, uFlash: { value: 0 } }, vertexShader: VERT, fragmentShader: FRAG }))); m.frustumCulled = false; m.renderOrder = 3; m.visible = false; this.was = 0;
  }
  show(a, b, on, warn = 0, dt = 0) { const m = this.m, u = m.material.uniforms; m.visible = on > 0 || warn > 0; m.position.set(a.x, a.y, a.z); m.lookAt(b.x, b.y, b.z); u.uLen.value = Math.max(1, Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z)); u.uOn.value = on; u.uWarn.value = on > 0 ? 0 : warn; if (on > 0 && !this.was) u.uFlash.value = 1; this.was = on > 0; u.uFlash.value *= Math.exp(-dt * 9); }
  hide() { this.m.visible = false; this.was = 0; }
  dispose() { this.m.removeFromParent(); this.m.material.dispose(); }
}
// h: the hazard, y: the height of the beam above it
export function laserBeam(h, y) {
  const len = Math.hypot(h.bx, h.bz), m = new T.Mesh((shape ??= pieces()), new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, uniforms: { uTime: uni.uTime, uLen: { value: len }, uY: { value: y }, uFat: { value: 1 }, uSeed: { value: ((h.id || 0) * 3.7) % 40 }, uOn: { value: 0 }, uWarn: { value: 0 }, uFlash: { value: 0 } }, vertexShader: VERT, fragmentShader: FRAG }));
  m.position.set(h.x, h.y + y, h.z); m.rotation.y = Math.atan2(h.bx, h.bz); m.frustumCulled = false; m.renderOrder = 3; return m;
}
export function moveLaser(m, h, dt) {
  const u = m.material.uniforms; if (h.live && !m.userData.was) u.uFlash.value = 1; m.userData.was = h.live;
  u.uOn.value = h.live ? 1 : Math.max(0, u.uOn.value - dt * 14); u.uWarn.value = h.live ? 0 : h.warn; u.uFlash.value *= Math.exp(-dt * 9);
}
