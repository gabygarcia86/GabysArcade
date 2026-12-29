/* Marked danger on the floor: first a warning that fills up, then the strike. Circles, half floors and lanes. */
import { T, gfx, uni } from "../core/gfx.js";
import { G } from "./state.js";
import { hurt } from "./player.js";
import { spark } from "./fx.js";
export const dangers = []; const pool = { geo: null };
const mat = () => new T.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -5, uniforms: { uTime: uni.uTime, uK: { value: 0 }, uHit: { value: 0 }, uC: { value: new T.Color() }, uShape: { value: 0 }, uS: { value: new T.Vector2(1, 1) } }, vertexShader: "varying vec2 vUv; void main(){ vUv = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }", fragmentShader: `varying vec2 vUv; uniform float uTime, uK, uHit, uShape; uniform vec3 uC; uniform vec2 uS; float h(vec2 p){ return fract(sin(dot(p, vec2(12.98, 78.2))) * 43758.5); }
  void main(){ float r = length(vUv), e, fill; vec2 m = vUv * uS; if (uShape < .5) { if (r > 1.) discard; e = (1. - r) * uS.x; fill = step(r, uK); } else if (uShape < 1.5) { if (r > 1. || vUv.y < 0.) discard; e = min((1. - r) * uS.x, vUv.y * uS.y); fill = step(vUv.y, uK); } else { e = min((1. - abs(vUv.x)) * uS.x, (1. - abs(vUv.y)) * uS.y); fill = step(vUv.y * .5 + .5, uK); }
  float edge = smoothstep(.16, .06, e), st = step(.5, fract((m.x + m.y) * .7 - uTime * .9)); float a = edge * .95 + (.12 + fill * .2 + st * .09); vec2 g = abs(fract(m * .8) - .5); float grid = smoothstep(.42, .48, max(g.x, g.y)); vec3 c = uC; if (uHit > 0.) { float b = smoothstep(.14, .0, abs(fract(m.x * .5 + sin(m.y * 2. + floor(uTime * 24.) * 1.7) * .22) - .5) - .02); a = (.45 + b * .55 + grid * .3) * uHit; c = uC * (1.4 + b * 2.); } gl_FragColor = vec4(c, min(1., a));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  }` });
// shape: 0 circle (r), 1 half floor (r, yaw), 2 lane (w, l, yaw). warn and hit in seconds
export function danger(o) {
  pool.geo ||= new T.PlaneGeometry(2, 2).rotateX(Math.PI / 2).scale(1, 1, 1); let d = dangers.find((q) => !q.on); if (!d) { d = { m: new T.Mesh(pool.geo, mat()) }; d.m.material.side = T.DoubleSide; d.m.renderOrder = 2; gfx.scene.add(d.m); dangers.push(d); } Object.assign(d, { on: true, t: 0, shape: 0, r: 1.5, w: 1, l: 10, yaw: 0, y: 0, warn: 0.9, hit: 0.35, dmg: 1, high: 0.9, color: 0xff4d5d, fired: false, onHit: null, ...o }); d.m.visible = true; const u = d.m.material.uniforms; u.uC.value.set(d.color); u.uShape.value = d.shape; const sx = d.shape === 2 ? d.w / 2 : d.r, sz = d.shape === 2 ? d.l / 2 : d.r; u.uS.value.set(sx, sz); d.m.scale.set(sx, 1, sz); d.m.rotation.y = d.yaw; d.m.position.set(d.x + (d.shape === 2 ? Math.sin(d.yaw) * sz : 0), d.y + 0.06, d.z + (d.shape === 2 ? Math.cos(d.yaw) * sz : 0)); return d;
}
export function inside(d, x, z, r = 0) { const dx = x - d.x, dz = z - d.z, c = Math.cos(d.yaw), s = Math.sin(d.yaw), lx = dx * c - dz * s, lz = dx * s + dz * c; return d.shape === 0 ? dx * dx + dz * dz < (d.r + r) ** 2 : d.shape === 1 ? lz > -r && lx * lx + lz * lz < (d.r + r) ** 2 : Math.abs(lx) < d.w / 2 + r && lz > -r && lz < d.l + r; }
export function updateDangers(dt) {
  for (const d of dangers) { if (!d.on) continue; d.t += dt; const u = d.m.material.uniforms; u.uK.value = Math.min(1, d.t / d.warn); if (d.t < d.warn) { u.uHit.value = 0; continue; } if (!d.fired) { d.fired = true; d.onHit?.(d); } const k = (d.t - d.warn) / d.hit; u.uHit.value = Math.max(0, Math.min(1, (1 - k) * 3)); const b = G.body; if (!G.dead && b.y < d.y + d.high && b.y > d.y - 1 && inside(d, b.x, b.z, -0.1)) hurt(d.dmg, d.shape ? null : d, { push: 6 }); if (d.shape === 1 && Math.random() < dt * 40 * gfx.q.particles) { const a = d.yaw + (Math.random() - 0.5) * 3, q = Math.random() * d.r; spark("star", d.x + Math.sin(a) * q, d.y + 0.2, d.z + Math.cos(a) * q, 0, 3, 0, d.color, 0.4, 0.4); } if (k >= 1) { d.on = false; d.m.visible = false; } }
}
export function clearDangers() { for (const d of dangers) { d.on = false; d.m.visible = false; } }
