/*
 * The living part of a boss's weak point. The models have a material called "core" on those parts (core() in
 * make_bosses.py); it's replaced by one of these, a different one for every boss:
 *   1 a heart of molten rock   2 hot sealing wax   3 a cube of raw code   4 an infected sac   5 an eye in a broken screen
 * It also throws light on the boss's own body around it, and has a soft halo with rays, so it glows without bloom too.
 * power goes from 0 (closed, barely alive) to 1 (open). hdr makes it stronger where the picture gets its tone mapping at
 * the end (Medium and up): light is added in linear color there, which looks weaker than on Low. day: a halo behind it that covers instead of adding light,
 * because added orange turns white in front of a bright sky.
 */
import { T, gfx, uni } from "../core/gfx.js";
const LOOK = {
  1: { heat: 0xff6a18, halo: 0xff6210, size: 4.2, k: 9, rest: 0.25, ray: 1.6, dim: 0.3, hdr: 1.35 },
  2: { heat: 0xff3a14, halo: 0xff2a10, size: 3, k: 5, rest: 0.55, ray: 0.7, dim: 0.35 },
  3: { heat: 0xffa21a, halo: 0xff7a00, size: 7.5, k: 9, rest: 0.4, ray: 1.8, dim: 0.35, hdr: 2.2, day: true },
  4: { heat: 0x86ff2a, halo: 0x5dff20, size: 4, k: 6, rest: 0.12, ray: 0.5, dim: 0.1, hdr: 1.15 },
  5: { heat: 0xff2ad0, halo: 0xff1cb8, size: 5, k: 13, rest: 0.4, ray: 1.3, dim: 0.3 },
};
const VERT = `attribute vec2 uv1; varying vec2 vU; varying float vId; varying vec3 vN, vV, vO;
#include <common>
#include <skinning_pars_vertex>
void main() {
  vU = uv; vId = uv1.x;
  #include <beginnormal_vertex>
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <defaultnormal_vertex>
  #include <begin_vertex>
  #include <skinning_vertex>
  #include <project_vertex>
  vN = normalize(transformedNormal); vV = -mvPosition.xyz; vO = normal;
}`;
const HEAD = `uniform float uTime, uPow, uHit, uDim, uGain; varying vec2 vU; varying float vId; varying vec3 vN, vV, vO;
#ifndef saturate
#define saturate(a) clamp(a, 0., 1.)
#endif
float h2(vec2 p) { return fract(sin(dot(p, vec2(41.31, 289.17))) * 43758.5453); }
float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + 1.), f.x), f.y); }
float fbm(vec2 p) { return n2(p) * .5 + n2(p * 2.1 + 7.3) * .28 + n2(p * 4.3 + 1.7) * .15 + n2(p * 8.7) * .07; }
float beat(float t) { t = fract(t); return exp(-t * 7.) + .6 * exp(-abs(t - .22) * 16.); }
float line(float d, float w) { return smoothstep(w, w * .35, abs(d)); }
void main() {
  vec3 N = normalize(vN), V = normalize(vV), c = vec3(0.); float nv = saturate(dot(N, V)), f = 1. - nv, t = uTime; vec2 p = vU * 2. - 1.; float spec = pow(saturate(dot(reflect(-V, N), normalize(vec3(.35, .8, .45)))), 26.);
`;
const BODY = {
  // Dark crust that floats on a white-hot melt, with a heartbeat that runs outwards
  1: `float b = beat(t * 1.25 - length(p) * .22); vec2 q = p * 1.7 + vO.xy * .5; float w = fbm(q + vec2(t * .1, -t * .3)), v = fbm(q * 1.5 + w * 2.4 + t * .16), vein = pow(1. - abs(v * 2. - 1.), 7.), pool = smoothstep(.5, .74, w);
    float h = (vein * .9 + pool * .85) * (.72 + .6 * b) + nv * .3;
    c = vec3(.07, .006, .004) + vec3(1.5, .12, .006) * smoothstep(.12, .5, h) + vec3(2.1, 1.15, .06) * smoothstep(.42, .88, h) + vec3(1.2, 1.9, .9) * smoothstep(.85, 1.3, h); c += vec3(2., .42, .03) * f * f * (.7 + b * .6);`,
  // Thick wax that runs down slowly: deep red, orange where it's hottest, wet highlights
  2: `float w = fbm(vec2(p.x * 1.5, p.y * .9 + t * .14)), v = fbm(vec2(p.x * 2.6 + w * 1.6, p.y * 1.5 + t * .26)), h = smoothstep(.3, .72, v) * (.75 + .25 * sin(t * 5.)) + (1. - smoothstep(0., .95, length(p))) * .5;
    c = vec3(.5, .012, .01) + vec3(1.5, .2, .01) * smoothstep(.15, .7, h) + vec3(1.5, 1.2, .14) * smoothstep(.6, 1.1, h); c += vec3(1., .5, .3) * spec * .9 + vec3(.9, .06, .03) * f * f;`,
  // Digits that never stop changing behind glass, and a bright frame
  3: `vec2 g = vU * 4.; vec2 i = floor(g), q = fract(g) - .5; float tick = floor(t * 6. + h2(i) * 9.), r = h2(i + tick * .37), one = step(.5, r); q.x *= 1.35;
    float zero = line(length(q * vec2(1., .72)) - .22, .085), i1 = max(line(q.x, .075) * step(abs(q.y), .33), line(q.x + .1 - (q.y - .16) * -.6, .06) * step(abs(q.y - .22), .1)), d = mix(zero, i1, one), on = .35 + .95 * step(.35, h2(i * 1.7 + floor(t * 2.3)));
    float scan = .75 + .25 * sin(vU.y * 60. - t * 14.), bar = exp(-abs(fract(vU.y - t * .55) - .5) * 14.);
    c = vec3(1.5, .2, .003) + vec3(3.4, 2.3, .4) * d * on * scan + vec3(1., .85, .5) * d * bar * 1.6 + vec3(.8, .22, .01) * bar * .5 + vec3(1.2, .4, .02) * f * f;`,
  // A thin skin with a strand of DNA and cells floating behind it. The blisters are the bright kind
  4: `float s = .5 + .5 * sin(t * 4.2); if (vId > .25) { c = vec3(.55, .9, .04) * (.7 + .8 * s) + vec3(1., 1., .5) * pow(nv, 5.) * (.5 + s) + vec3(.7) * spec; } else {
    vec2 q = p * 1.05 + N.xy * .12; float a = q.y * 4.6 + t * 1.6, x1 = sin(a) * .34, x2 = -x1, z = cos(a), wd = .06, in1 = step(abs(q.y), .74), s1 = line(q.x - x1, wd * 1.5 + .025 * z), s2 = line(q.x - x2, wd * 1.5 - .025 * z), rung = line(fract(q.y * 3.2 + .1) - .5, .17) * step(min(x1, x2), q.x) * step(q.x, max(x1, x2));
    vec2 u = p * 2.6 + vec2(sin(t * .5), t * .22), j = floor(u), k = fract(u); float cell = 9.; for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++) { vec2 o = vec2(x, y), r = o + .5 + .4 * sin(t * .8 + 6.28 * vec2(h2(j + o), h2(j + o + 5.))) - k; cell = min(cell, dot(r, r)); }
    c = vec3(.012, .1, .008) + vec3(.05, .3, .012) * smoothstep(.45, .0, cell) + vec3(.2, .75, .05) * smoothstep(.05, .0, cell); float dk = in1 * smoothstep(.75, .3, abs(q.x)); c *= 1. - dk * .45;
    c += in1 * (vec3(2.2, .16, .4) * s1 * (1.1 + z * .5) + vec3(2.2, 1.5, .12) * s2 * (1.1 - z * .5) + vec3(.9, 1.7, .5) * rung * .7); c *= .62 + .26 * s; c += vec3(.25, 1.3, .03) * pow(f, 2.6) * 1.1 + vec3(.8, 1., .6) * spec; }`,
  // An iris that twists around a slit of light. On the hands: a cell with rings that turn against each other
  5: `float r = length(p), a = atan(p.y, p.x); if (vId > .25) {
    float s1 = line(r - .78, .1) * step(.25, fract(a * .955 + t * .5)), s2 = line(r - .5, .09) * step(.4, fract(a * .6366 - t * .8)), m = smoothstep(.36, .0, r); c = vec3(.22, .005, .12) + vec3(1.7, .06, 1.) * (s1 + s2) + vec3(1.9, .55, 1.6) * m * (.8 + .4 * sin(t * 8.)) + vec3(.8, .03, .5) * f;
    } else { vec2 l = p - vec2(sin(t * 1.3) * .09, sin(t * .9) * .05); r = length(l); float e = r * 2.4 - t * .5; vec2 d = mat2(cos(e), sin(e), -sin(e), cos(e)) * normalize(l + 1e-4); float fib = n2(d * 7. + r * 1.5) * .6 + n2(d * 17.) * .4, iris = smoothstep(.98, .72, r) * smoothstep(.1, .34, r), slit = abs(l.x) / max(.02, .17 * sqrt(max(0., 1. - l.y * l.y * 2.1))), hole = smoothstep(1.25, .85, slit) * step(abs(l.y), .69), rim = exp(-abs(slit - 1.15) * 2.6) * step(abs(l.y), .74);
    c = vec3(.09, .003, .1) + mix(vec3(.5, .03, 1.3), vec3(1.7, .05, .75), smoothstep(.85, .3, r)) * iris * (.25 + 1.5 * fib * fib) + vec3(1.8, .75, 1.3) * rim * .75 * smoothstep(.95, .2, r); c += vec3(1.2, .06, .9) * line(r - .86, .07) * (.6 + .4 * sin(a * 3. - t * 5.)); c *= 1. - hole * .97; c += vec3(.9, .8, 1.) * spec * .8 + vec3(.8, .03, .9) * f * f; }`,
};
const TAIL = `  c *= mix(uDim, 1.25 * uGain, uPow); c = mix(c, vec3(2.2, 2., 1.7), uHit * .65); gl_FragColor = vec4(c, 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
let glow = null, rays = null;
const draw = (fn) => { const c = document.createElement("canvas"); c.width = c.height = 256; const g = c.getContext("2d"); g.fillStyle = "#000"; g.fillRect(0, 0, 256, 256); g.globalCompositeOperation = "lighter"; g.translate(128, 128); fn(g); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t; };
function pictures() {
  glow ||= draw((g) => { const r = g.createRadialGradient(0, 0, 0, 0, 0, 128); [[0, 0.85], [0.18, 0.5], [0.4, 0.2], [0.7, 0.05], [1, 0]].forEach(([k, a]) => r.addColorStop(k, `rgba(255,255,255,${a})`)); g.fillStyle = r; g.fillRect(-128, -128, 256, 256); });
  rays ||= draw((g) => { for (let i = 0; i < 22; i++) { const w = 0.03 + ((i * 7) % 5) * 0.018, l = 70 + ((i * 37) % 58), r = g.createRadialGradient(0, 0, 14, 0, 0, l); r.addColorStop(0, "rgba(255,255,255,.55)"); r.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = r; g.save(); g.rotate((i / 22) * 6.283 + ((i * 13) % 7) * 0.03); g.beginPath(); g.moveTo(0, 0); g.lineTo(l, -l * w); g.lineTo(l, l * w); g.fill(); g.restore(); } });
}
export class WeakPoint {
  constructor(n) {
    pictures(); const L = (this.L = LOOK[n]); this.pow = 0; this.hitT = 0; this.heat = new T.Color(L.heat); this.V = new T.Vector3();
    this.mat = new T.ShaderMaterial({ uniforms: { uTime: uni.uTime, uPow: { value: 0 }, uHit: { value: 0 }, uDim: { value: L.dim }, uGain: { value: 1 } }, vertexShader: VERT, fragmentShader: HEAD + BODY[n] + TAIL });
    const sprite = (map) => { const s = new T.Sprite(new T.SpriteMaterial({ ...(L.day ? { alphaMap: map } : { map, blending: T.AdditiveBlending }), color: L.halo, depthWrite: false, transparent: true, fog: false })); s.visible = false; s.renderOrder = 4; gfx.scene.add(s); return s; };
    this.halo = sprite(glow); this.rays = L.ray ? sprite(rays) : null;
  }
  hit() { this.hitT = 1; }
  // p: the middle of the weak point. open: is it exposed? out: how far in front of it the halo floats
  update(dt, mats, p, open, scale = 1, show = true) {
    const L = this.L, t = uni.uTime.value, to = open ? 1 : 0; this.pow += (to - this.pow) * Math.min(1, dt * (open ? 7 : 5)); this.hitT = Math.max(0, this.hitT - dt * 7); const k = show ? L.rest + (1 - L.rest) * this.pow : 0, u = this.mat.uniforms, beat = 0.86 + 0.14 * Math.sin(t * 7.8), hdr = gfx.renderer.toneMapping === T.NoToneMapping ? L.hdr || 1 : 1; u.uGain.value = L.day ? 1.1 : 1;
    u.uPow.value = k; u.uHit.value = this.hitT; for (const m of mats) { const q = m.userData.uni; if (!q?.uHeat) continue; q.uHeat.value.set(p.x, p.y, p.z, L.k * (show ? this.pow * beat + L.rest * 0.12 : 0) * (1 + this.hitT * 0.5)); q.uHeatC.value.copy(this.heat); q.uHeatR.value = 1 / (scale * scale); }
    this.V.copy(gfx.camera.position).sub(p); const far = this.V.length() || 1; this.V.multiplyScalar(((L.day ? -1 : 1) * Math.min(0.9 * scale, far * 0.4)) / far);
    for (const s of [this.halo, this.rays]) { if (!s) continue; const a = this.pow * (show ? 1 : 0) * (s === this.rays ? 0.34 * L.ray : 0.5) * beat * hdr * (1 + this.hitT * 0.5); s.visible = a > 0.01; s.material.opacity = a; s.position.copy(p).add(this.V); s.scale.setScalar(L.size * scale * (s === this.rays ? 1.25 + 0.08 * Math.sin(t * 3.1) : 1) * (0.7 + 0.3 * this.pow)); if (s === this.rays) s.material.rotation = t * 0.22; }
  }
  dispose() { this.mat.dispose(); for (const s of [this.halo, this.rays]) if (s) { s.removeFromParent(); s.material.dispose(); } }
}
