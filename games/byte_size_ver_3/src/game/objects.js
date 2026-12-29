/*
 * Everything in a level that can be collected, used or avoided: Bytes, disks, hearts, checkpoints, springs,
 * switches, crates, gates, portals, lasers and the rest. world.js decides what is solid or dangerous,
 * this file shows it and tells the game (through hooks) what the player touched.
 */
import { T, gfx, sharedSurface, surface, beamMaterial, uni } from "../core/gfx.js";
import { make, parts } from "../core/assets.js";
import { AREAS, WORLDS } from "../config.js";
import { G } from "./state.js";
import { sound } from "../core/audio.js";
import { burst, bits, ring, puff, spark, blob } from "./fx.js";
import { cycle } from "./world.js";
import { laserBeam, moveLaser } from "./laser.js";
export const OBJECT_NAMES = ["item_byte", "item_byte_big", "item_disk", "item_heart", "item_heart_max", "item_shield", "item_energy", ...["checkpoint", "checkpoint_top", "portal", "spring_base", "spring_cap", "crate", "crack", "switch_base", "switch_cap", "terminal", "laser_post_v2", "crusher", "fan_frame", "fan_blades", "sweeper", "zapper", "spikes", "warp"].map((n) => `object_${n}`), "prop_gear_steel"];
export const HUB_NAMES = ["object_level_gate", "object_world_gate", "object_boss_gate", "object_station"];
const ITEM = { big: "item_byte_big", disk: "item_disk", heart: "item_heart", heartMax: "item_heart_max", shield: "item_shield", energy: "item_energy" }, SIZE = { big: 1.5, disk: 1.7, heart: 1.5, heartMax: 1.5, shield: 1.4, energy: 1.6 }, COLOR = { big: 0xffe14d, disk: 0x5db4ff, heart: 0xff5d7a, heartMax: 0xff5d7a, shield: 0x5dffb0, energy: 0x7dff5d };
const M = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(), V = new T.Vector3(), S = new T.Vector3();
// A swirling doorway
export function portalMaterial(color, power = 1) { return new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { uColor: { value: new T.Color(color) }, uTime: uni.uTime, uPower: { value: power }, uShut: { value: 0 } }, vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }", fragmentShader: `varying vec2 vUv; uniform vec3 uColor; uniform float uTime, uPower, uShut; void main(){ vec2 p = vUv * 2. - 1.; float r = length(p), a = atan(p.y, p.x); vec3 c; float al; if (uShut > .5) { vec2 g = abs(fract(vUv * vec2(9., 7.) + vec2(0., uTime * .15)) - .5); float l = smoothstep(.42, .48, max(g.x, g.y)); c = uColor * (.25 + l * 1.5); al = .35 + l * .45; } else { float s = sin(a * 3. + r * 9. - uTime * 3.) * .5 + .5, t = sin(a * 5. - r * 14. + uTime * 4.) * .5 + .5; c = mix(uColor * .35, uColor * 1.6, s * t) + vec3(1.2) * smoothstep(.5, .0, r) * .8; al = .88; } float e = smoothstep(1., .86, max(abs(p.x), abs(p.y))); gl_FragColor = vec4(c * uPower, al * e);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  }` }); }
// A floating sign: lines of [text, size, color]
export function sign(lines, w = 4, h = 2, bg = "rgba(6,12,30,.82)", edge = "#35e6ff") {
  const c = document.createElement("canvas"); c.width = 512; c.height = Math.round((512 * h) / w); const g = c.getContext("2d"), t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: t, transparent: true, side: T.DoubleSide, depthWrite: false })); m.renderOrder = 6; m.material.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace("#include <map_fragment>", "diffuseColor *= texture2D(map, gl_FrontFacing ? vMapUv : vec2(1. - vMapUv.x, vMapUv.y));"); }; // readable from behind too
  m.userData.write = (ls, e = edge) => { g.clearRect(0, 0, c.width, c.height); g.fillStyle = bg; g.strokeStyle = e; g.lineWidth = 7; g.beginPath(); g.roundRect(6, 6, c.width - 12, c.height - 12, 34); g.fill(); g.stroke(); g.textAlign = "center"; g.textBaseline = "middle"; const all = ls.reduce((a, l) => a + l[1] * 1.22, 0); let y = (c.height - all) / 2; for (const [s, z, k] of ls) { let q = z; do { g.font = `700 ${q}px Fredoka, "Trebuchet MS", sans-serif`; q -= 2; } while (g.measureText(s).width > c.width - 50 && q > 14); g.fillStyle = k || "#fff"; g.fillText(s, c.width / 2, y + z * 0.61); y += z * 1.22; } t.needsUpdate = true; };
  m.userData.write(lines); return m;
}
export class Objects {
  constructor(L, hooks, o = {}) {
    this.L = L; this.hooks = hooks; this.root = new T.Group(); gfx.scene.add(this.root); this.list = []; this.bytes = []; this.tick = []; this.trash = []; this.t = 0; this.A = AREAS[L.area]; this.o = o; this.solidOf = new Map(); this.near = null;
    L.objs.forEach((d, i) => { if (o.taken?.has(i)) return; this.add(d, i); }); for (const h of G.world.hazards) this.hazard(h);
    const [{ geo }] = parts("item_byte").length ? parts("item_byte") : [{ geo: new T.SphereGeometry(0.14) }]; this.mesh = new T.InstancedMesh(geo, (this.byteMat = surface("plastic", { glow: 1.5, flat: 1 })), 420); this.mesh.instanceColor = new T.InstancedBufferAttribute(new Float32Array(420 * 3).fill(1), 3); this.mesh.frustumCulled = false; this.mesh.castShadow = false; this.root.add(this.mesh); const col = new T.Color(); for (let i = 0; i < 420; i++) this.mesh.setColorAt(i, col.setHSL([0.52, 0.14, 0.85, 0.36][i % 4], 1, 0.6));
  }
  own(x) { this.trash.push(x); return x; }
  put(name, e, s = 1, o) { const m = make(name, o); m.position.set(e.x, e.y, e.z); m.rotation.y = e.yaw || 0; m.scale.setScalar(s); this.root.add(m); return m; }
  beam(e, color, r = 0.5, h = 6, power = 0.4, y = 0) { if (!gfx.q.volume) return null; const m = new T.Mesh(this.own(new T.CylinderGeometry(r * 0.75, r, h, 22, 1, true).scale(1, -1, 1)), this.own(beamMaterial(color, power))); m.position.set(e.x, e.y + h / 2 + y, e.z); m.renderOrder = 4; this.root.add(m); return m; }
  add(d, i = -1) {
    if (d.k === "byte") { this.bytes.push({ i, x: d.x, y: d.y, z: d.z, on: true, ph: (d.x + d.z) * 0.4, ride: d.on !== undefined ? { s: G.world.solids[d.on], ox: d.ox, oz: d.oz, oy: d.oy } : null }); return; }
    const e = { ...d, i, on: true, t: Math.random() * 6 }; this.list.push(e); if (d.on !== undefined) e.ride = { s: G.world.solids[d.on], ox: d.ox, oz: d.oz, oy: d.oy }; if (d.solid !== undefined) this.solidOf.set(d.solid, e); const A = this.A;
    switch (d.k) {
      case "big": case "disk": case "heart": case "heartMax": case "shield": case "energy": e.m = this.put(ITEM[d.k], e, SIZE[d.k]); e.old = d.k === "disk" && this.o.disks?.[d.n]; if (d.k === "heartMax" && this.o.bonusDone) { e.k = "heart"; } if (e.old) e.m.traverse((m) => { if (m.isMesh) m.material = sharedSurface("plastic", { tint: 0x6f7fa8, glow: 0.5 }); }); else if (d.k === "disk" || d.k === "heartMax") e.beam = this.beam(e, COLOR[d.k], 0.55, 5, 0.32, -0.8); break;
      case "checkpoint": e.m = this.put("object_checkpoint", e, 1.1); e.top = make("object_checkpoint_top", { mat: { tint: 0x7f8bb0, glow: 0.3 } }); e.top.position.y = 1.75; e.m.add(e.top); break;
      case "goal": case "exit": { const big = d.k === "goal"; e.m = this.put("object_portal", e, 1.15); const p = (e.p = new T.Mesh(this.own(new T.CircleGeometry(1.42, 40)), this.own(portalMaterial(big ? A.accent : 0xb07dff)))); p.position.set(0, 1.72, 0); e.m.add(p); e.beam = this.beam(e, big ? A.accent : 0xb07dff, 1.6, 12, 0.22); break; }
      case "spring": e.base = this.put("object_spring_base", e, 1.05); e.m = this.put("object_spring_cap", e, 1.12); break;
      case "fan": { e.m = this.put("object_fan_frame", e, d.r / 1.5); e.b = make("object_fan_blades"); e.b.position.y = 0.2; e.m.add(e.b); e.beam = this.beam(e, 0xbfe9ff, d.r * 0.9, d.h, 0.13); break; }
      case "crate": e.m = this.put("object_crate", e, 1.02); break;
      case "crack": e.m = this.put("object_crack", e, 1); e.m.scale.set(d.w, d.h, 1.15); break;
      case "gate": { const w = d.w, m = (e.m = new T.Mesh(this.own(new T.PlaneGeometry(w, d.h)), this.own(portalMaterial(0xff4d6a)))); m.material.uniforms.uShut.value = 1; m.position.set(e.x, e.y + d.h / 2, e.z); m.rotation.y = e.yaw; this.root.add(m); e.fade = 1; break; }
      case "switch": case "flipper": e.base = this.put("object_switch_base", e, 1.15); e.m = this.put("object_switch_cap", e, 1.15, { mat: d.k === "flipper" ? { tint: 0xffffff, glow: 1.2 } : { tint: 0xff8a5d, glow: 1.4 } }); if (d.k === "flipper") this.paint(e); break;
      case "terminal": e.m = this.put("object_terminal", e, 1.1); break;
      case "warp": e.used = !!this.o.warped?.includes(d.to); e.m = this.put("object_warp", e, 1.3, e.used ? { mat: { tint: 0x59658c, glow: 0.15 } } : undefined); if (!e.used) e.beam = this.beam(e, 0xb07dff, 0.9, 5, 0.5); break;
      case "lane": { const on = (e.open = !!G.world.switches[d.sw]?.on); e.m = this.put("object_warp", e, 1.35, { mat: on ? { glow: 2.4 } : { tint: 0x59658c, glow: 0.2 } }); if (on) e.beam = this.beam(e, 0xffc53d, 0.95, 5, 0.5); const s = sign(on ? [["EXPRESS TO", 34, "#ffe14d"], [d.label, 50]] : [["EXPRESS", 46, "#9aa6c8"], [`Beat boss ${d.boss} to open`, 38, "#ff9aa8"]], 3.4, 1.05, undefined, on ? "#ffe14d" : "#7f8bb0"); s.position.set(e.x, e.y + 3.1, e.z); s.rotation.y = e.yaw; this.root.add(s); this.own(s.geometry); this.own(s.material); break; }
      case "crusher": e.m = this.put("object_crusher", e, 1.2); e.s = G.world.solids[d.solid]; break;
      case "station": { e.m = this.put("object_station", e, 1.05); const s = sign([["UPGRADE STATION", 54, "#9fe8ff"], ["Spend your Bytes here", 34]], 4.4, 1.2); s.position.set(e.x, e.y + 5.3, e.z); s.rotation.y = e.yaw; this.root.add(s); this.own(s.geometry); this.own(s.material); break; }
      case "worldGate": case "levelGate": case "bossGate": case "matrixGate": this.door(e); break;
    }
  }
  paint(e) { e.m.traverse((m) => { if (m.isMesh) m.material = this.pinkTeal ??= surface("plastic", { glow: 2.2 }); }); this.own({ dispose: () => {} }); }
  door(e) {
    const kind = e.k, big = kind === "worldGate", n = e.n || +String(e.id)[0] || 0, area = kind === "matrixGate" ? "w6" : `w${kind === "levelGate" ? +e.id[0] : n}`, A = AREAS[area]; e.m = this.put({ worldGate: "object_world_gate", levelGate: "object_level_gate", bossGate: "object_boss_gate", matrixGate: "object_portal" }[kind], e, kind === "matrixGate" ? 1.6 : 1);
    const [w, h, y] = { worldGate: [8.3, 5.9, 3], levelGate: [2.6, 3.4, 1.75], bossGate: [6.2, 5.7, 2.9], matrixGate: [2.5, 2.5, 1.72] }[kind], p = (e.p = new T.Mesh(this.own(kind === "matrixGate" ? new T.CircleGeometry(1.42, 40) : new T.PlaneGeometry(w, h)), this.own(portalMaterial(kind === "bossGate" ? 0xff4d6a : A.accent)))); p.position.set(0, y, 0); e.m.add(p);
    const s = (e.sign = sign([["", 40]], big ? 8 : kind === "bossGate" ? 5.4 : 3.7, big ? 1.9 : 1.6)); s.position.set(e.x, e.y + { worldGate: 9, levelGate: 5.3, bossGate: 8.7, matrixGate: 6.4 }[kind], e.z); s.rotation.y = e.yaw; this.root.add(s); this.own(s.geometry); this.own(s.material); e.area = area; this.refresh(e);
  }
  // What a door's sign says. The game answers through hooks.door(e): { open, lines, done }
  refresh(only) { for (const e of only ? [only] : this.list) { if (!e.sign) continue; const d = this.hooks.door(e); e.open = d.open; e.p.material.uniforms.uShut.value = d.open ? 0 : 1; e.p.material.uniforms.uColor.value.set(d.open ? (e.k === "bossGate" ? 0xff4d6a : AREAS[e.area].accent) : 0x7f8bb0); e.p.visible = !(e.k === "worldGate" && d.open); e.sign.userData.write(d.lines, d.open ? `#${new T.Color(AREAS[e.area].accent).getHexString()}` : "#7f8bb0"); } }
  hazard(h) {
    const e = { hz: h, was: h.live }; if (h.k === "laser") {
      const yaw = Math.atan2(h.bx, h.bz); for (const [x, z, r] of [[h.x, h.z, yaw], [h.x + h.bx, h.z + h.bz, yaw + Math.PI]]) this.put("object_laser_post_v2", { x, y: h.y, z, yaw: r }, 0.95); e.beams = h.ys.map((y) => { const m = laserBeam(h, y); this.own(m.material); this.root.add(m); return m; });
    } else if (h.k === "sweeper") { e.m = new T.Group(); e.m.position.set(h.x, h.y, h.z); for (let i = 0; i < (h.arms || 1); i++) { const a = make("object_sweeper"); a.scale.x = h.len / 5; const r = new T.Group(); r.add(a); r.rotation.y = (i / (h.arms || 1)) * Math.PI * 2; e.m.add(r); } this.root.add(e.m); }
    else if (h.k === "roller") { e.m = new T.Group(); const g = make("prop_gear_steel"); g.rotation.order = "ZXY"; g.rotation.z = Math.PI / 2; g.scale.setScalar(h.r / 1.2); g.scale.y *= 1.6; const k = new T.Group(); k.add(g); e.m.add(k); e.k = k; e.m.rotation.y = Math.atan2(h.mx, h.mz); this.root.add(e.m); }
    else if (h.k === "spikes") { const nx = Math.max(1, Math.round((h.hw * 2) / 1.1)), nz = Math.max(1, Math.round((h.hd * 2) / 1.1)); for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const u = ((i + 0.5) / nx - 0.5) * h.hw * 2, v = ((j + 0.5) / nz - 0.5) * h.hd * 2, c = Math.cos(h.yaw), s = Math.sin(h.yaw); this.put("object_spikes", { x: h.x + u * c + v * s, y: h.y, z: h.z - u * s + v * c, yaw: h.yaw + i * 1.7 + j }, 0.62); } }
    else if (h.k === "zap") { const heat = !!h.heat, m = (e.m = new T.Mesh(this.own(new T.PlaneGeometry(h.hw * 2, h.hd * 2).rotateX(-Math.PI / 2)), this.own(new T.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, uniforms: { uTime: uni.uTime, uOn: { value: 0 }, uWarn: { value: 0 }, uC: { value: new T.Color(heat ? 0xff6a2a : 0x7df3ff) }, uS: { value: new T.Vector2(h.hw * 2, h.hd * 2) }, uHeat: { value: heat ? 1 : 0 } }, vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }", fragmentShader: `varying vec2 vUv; uniform vec3 uC; uniform vec2 uS; uniform float uTime, uOn, uWarn, uHeat; float h(vec2 p){ return fract(sin(dot(p, vec2(12.98, 78.2))) * 43758.5); } void main(){ vec2 p = vUv * uS, e = min(vUv, 1. - vUv) * uS; float edge = smoothstep(.16, .08, min(e.x, e.y)); vec2 g = abs(fract(p * 1.4) - .5); float grid = smoothstep(.4, .47, max(g.x, g.y)); float bolt = uHeat > .5 ? .5 + .5 * sin(p.x * 3. + sin(p.y * 2. + uTime * 4.) * 2.) : smoothstep(.12, .0, abs(fract(p.x * .7 + sin(p.y * 3. + floor(uTime * 22.) * 1.7) * .22) - .5) - .02); float k = uOn * (.5 + bolt * 1.4 + grid * .5) + uWarn * (grid * .8 + edge) * (.4 + .6 * step(.5, fract(uTime * (3. + uWarn * 9.)))) + edge * .5 + grid * .07; gl_FragColor = vec4(uC * k * 1.5, clamp(k * .75, 0., .95));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }` })))); m.position.set(h.x, h.y + 0.04, h.z); m.rotation.y = h.yaw; m.renderOrder = 2; this.root.add(m); if (!heat) for (const a of [-1, 1]) { const c = Math.cos(h.yaw), s = Math.sin(h.yaw), u = a * (h.hw - 0.1); this.put("object_zapper", { x: h.x + u * c, y: h.y, z: h.z - u * s, yaw: h.yaw }, 0.7); } }
    this.tick.push((dt, t) => this.moveHazard(e, dt, t));
  }
  moveHazard(e, dt, t) {
    const h = e.hz, b = G.body, close = b && Math.abs(h.x - b.x) + Math.abs(h.z - b.z) < 22;
    if (e.beams) { for (const m of e.beams) moveLaser(m, h, dt); if (close && h.live) this.crackle(h, dt, !e.was); }
    if (h.k === "sweeper") e.m.rotation.y = h.yaw; if (h.k === "roller") { e.m.position.set(h.x, h.y + h.r, h.z); e.px !== undefined && (e.k.rotation.x += ((h.x - e.px) * Math.sin(e.m.rotation.y) + (h.z - e.pz) * Math.cos(e.m.rotation.y)) / h.r); e.px = h.x; e.pz = h.z; blob(h.x, h.y, h.z, 0.7); }
    if (h.k === "zap") { const u = e.m.material.uniforms; u.uOn.value += ((h.live ? 1 : 0) - u.uOn.value) * Math.min(1, dt * 18); u.uWarn.value = h.warn; if (h.live && close && Math.random() < dt * 14 * gfx.q.particles) spark(h.heat ? "smoke" : "star", h.x + (Math.random() - 0.5) * h.hw * 2 * Math.cos(h.yaw), h.y + 0.1, h.z + (Math.random() - 0.5) * h.hd * 2, 0, 2.4, 0, h.heat ? 0xff7a3a : 0x9ff6ff, 0.4, 0.4, { gravity: h.heat ? 1 : -4 }); }
    if (close && h.live !== e.was) { if (h.live && h.k === "laser") sound("laserOn", h, { vol: 0.5, far: 16 }); if (h.live && h.k === "zap") sound(h.heat ? "vent" : "zap", h, { vol: 0.6, far: 16 }); } e.was = h.live;
  }
  // Sparks that spit from a laser's emitters, embers that fall off the beam, and a burst along it when it fires
  crackle(h, dt, first) {
    const y = h.y + h.ys[0], R = () => Math.random() - 0.5, at = (k, v, up, size, life) => spark(Math.random() < 0.4 ? "star" : "dot", h.x + h.bx * k, y, h.z + h.bz * k, R() * v, up + R() * v, R() * v, Math.random() < 0.3 ? 0xffb08a : 0xff3a2a, size, life, { gravity: -9, drag: 1 });
    if (first) for (let i = Math.round(16 * gfx.q.particles); i--; ) at(0.06 + Math.random() * 0.88, 3, 1.4, 0.2, 0.35); const n = Math.hypot(h.bx, h.bz) || 1; if (Math.random() < dt * 26 * gfx.q.particles) at(Math.random() < 0.5 ? 0.4 / n : 1 - 0.4 / n, 5, 1.6, 0.2, 0.4); if (Math.random() < dt * 9 * gfx.q.particles) at(0.1 + Math.random() * 0.8, 1.2, 0.3, 0.16, 0.5);
  }
  // Puts hearts, shields and energy back in a boss arena. Returns how many there are again
  restock() { let n = 0; for (const e of this.list) if (!e.on && ["heart", "shield", "energy"].includes(e.k)) { e.on = true; e.m.visible = true; ring(e, COLOR[e.k], 2.2, 0.5, { up: 0 }); n++; } return n; }
  drop(x, y, z, n) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, v = 1.5 + Math.random() * 2.5; let s = this.bytes.find((q) => !q.on && q.free); if (!s) { if (this.bytes.length >= 420) return; s = {}; this.bytes.push(s); } Object.assign(s, { x, y: y + 0.4, z, on: true, free: true, ph: i, vx: Math.cos(a) * v, vy: 5 + Math.random() * 3, vz: Math.sin(a) * v, wait: 0.35, floor: y, life: 14, ride: null }); } }
  update(dt) {
    this.t += dt; const t = this.t, b = G.body, w = G.world, mid = b ? b.y + 0.6 : 0, cam = gfx.camera.position; let n = 0;
    const reach = G.magnet || 2.1, dead = G.dead;
    for (const y of this.bytes) {
      if (!y.on) continue; if (y.ride) { const s = y.ride.s; y.x = s.x + y.ride.ox; y.z = s.z + y.ride.oz; y.y = s.y1 + y.ride.oy; if (!s.on) continue; }
      if (y.free && !y.pull) { y.wait -= dt; y.life -= dt; y.vy -= 16 * dt; y.x += y.vx * dt; y.z += y.vz * dt; y.y += y.vy * dt; const f = w.floorBelow(y.x, y.y + 0.6, y.z); const fy = f ? f.y : y.floor; if (y.y < fy + 0.45 && y.vy < 0) { y.y = fy + 0.45; y.vy *= -0.45; y.vx *= 0.6; y.vz *= 0.6; } if (y.life < 0) { y.on = false; continue; } }
      const dx = b.x - y.x, dy = mid - y.y, dz = b.z - y.z, d = Math.hypot(dx, dy, dz); if (!dead && (!y.free || y.wait <= 0)) { if (d < 0.75) { y.on = false; y.pull = 0; this.hooks.collect("byte", y); continue; } if (d < (y.free ? reach + 2.5 : reach) || y.pull) { y.pull = Math.min(1, (y.pull || 0) + dt * 4); const v = (6 + y.pull * 16) * dt; y.x += (dx / d) * v; y.y += (dy / d) * v; y.z += (dz / d) * v; y.ride = null; } }
      if (n < 420 && Math.abs(y.x - cam.x) + Math.abs(y.z - cam.z) < 95) { const s = y.life < 3 && Math.sin(t * 22) < 0 ? 0.4 : 1.55; M.compose(V.set(y.x, y.y + Math.sin(t * 2.4 + y.ph) * 0.09, y.z), Q.setFromEuler(E.set(0, t * 2.6 + y.ph, 0.18)), S.setScalar(s)); this.mesh.setMatrixAt(n++, M); }
    }
    this.mesh.count = n; this.mesh.instanceMatrix.needsUpdate = true; this.near = null;
    for (const e of this.list) {
      if (!e.on) { if (e.pop > 0 && (e.pop -= dt) <= 0) e.m.visible = false; continue; } if (e.ride) { const s = e.ride.s; e.x = s.x + e.ride.ox; e.z = s.z + e.ride.oz; e.y = s.y1 + e.ride.oy; }
      const dx = b.x - e.x, dz = b.z - e.z, dy = b.y - e.y, flat = Math.hypot(dx, dz), touch = !dead && flat < 1 && Math.abs(dy + 0.6) < 1.3;
      switch (e.k) {
        case "big": case "disk": case "heart": case "heartMax": case "shield": case "energy": if (e.loose) this.settle(e, dt); e.m.position.set(e.x, e.y + Math.sin(t * 2 + e.t) * 0.12, e.z); e.m.rotation.y = t * 1.6 + e.t; if (Math.random() < dt * 2.2 && !e.old && flat < 25) spark("star", e.x + (Math.random() - 0.5), e.y + (Math.random() - 0.5) * 0.9, e.z + (Math.random() - 0.5), 0, 0.5, 0, COLOR[e.k], 0.26, 0.7); if (touch && this.hooks.collect(e.k, e) !== false) { e.on = false; e.m.visible = false; if (e.beam) e.beam.visible = false; burst(e, COLOR[e.k], 22, { speed: 6 }); ring(e, COLOR[e.k], 2.2, 0.4, { up: 0 }); } break;
        case "checkpoint": if (!dead && !e.lit && flat < 1.9 && Math.abs(dy) < 1.6) { this.light(e); this.hooks.checkpoint(e); } e.top.rotation.y += dt * (e.lit ? 2.6 : 0.4); e.top.position.y = 1.75 + (e.lit ? Math.sin(t * 2.4) * 0.07 : 0); break;
        case "goal": case "exit": e.p.rotation.z = -t * 0.4; if (Math.random() < dt * 9 * gfx.q.particles) { const a = Math.random() * 6.28; spark(Math.random() < 0.5 ? "zero" : "one", e.x + Math.cos(a) * 1.7 * Math.cos(e.yaw), e.y + 1.9 + Math.sin(a) * 1.7, e.z - Math.cos(a) * 1.7 * Math.sin(e.yaw), 0, 0.6, 0, this.A.accent, 0.3, 0.9); } if (!dead && flat < 1.25 && dy > -0.6 && dy < 3) this.hooks.goal(e); break;
        case "spring": { const s = w.solids[e.solid]; if (s.boing) { s.boing = 0; e.up = 1; sound("spring", e); ring(e, 0x7dff5d, 1.8, 0.35, { up: 0.5 }); } e.up = Math.max(0, (e.up || 0) - dt * 2.4); e.m.position.y = e.y + 0.24 + Math.sin(e.up * Math.PI * 3) * e.up * 0.55; break; }
        case "fan": { const on = !e.sw || w.switches[e.sw]?.on; e.b.rotation.y += dt * (on ? 15 : 0.6); if (e.beam) e.beam.visible = !!on; if (on && flat < 24 && Math.random() < dt * 20 * gfx.q.particles) { const a = Math.random() * 6.28, r = Math.random() * e.r; spark("dot", e.x + Math.cos(a) * r, e.y + 0.3, e.z + Math.sin(a) * r, 0, 9, 0, 0xcfefff, 0.16, e.h / 10, { drag: 0.1, gravity: 0 }); } break; }
        case "crate": e.y = e.m.position.y = w.solids[e.solid].y0; // falls through: it comes down when the crate below is gone
        case "crack": if (e.shake > 0) { e.shake -= dt; e.m.position.x = e.x + Math.sin(t * 70) * e.shake * 0.25; } break;
        case "gate": { const s = w.solids[e.solid]; e.fade += ((s.on ? 1 : 0) - e.fade) * Math.min(1, dt * 7); e.m.visible = e.fade > 0.03; e.m.scale.y = e.fade; if (s.on !== e.wasOn && e.wasOn) { sound("gate", e); burst({ x: e.x, y: e.y + 1.4, z: e.z }, 0xff4d6a, 26); } e.wasOn = s.on; break; }
        case "switch": case "flipper": { const on = e.k === "switch" && w.switches[e.id]?.on, step = !dead && flat < 0.85 && dy > -0.2 && dy < 0.75; e.m.position.y = e.y + 0.14 - (on || step ? 0.11 : 0); if (step && !e.in) this.use(e); e.in = step; if (e.k === "flipper") this.pinkTeal.userData.uni.uTintC.value.set(w.toggle ? 0x35ecd8 : 0xff5db8); else if (on !== e.wasOn) { e.m.traverse((m) => { if (m.isMesh) m.material = sharedSurface("plastic", on ? { tint: 0x5dffb0, glow: 2.2 } : { tint: 0xff8a5d, glow: 1.4 }); }); e.wasOn = on; } if (on && w.switches[e.id].until < 1e8) { const left = w.switches[e.id].until - w.t, k = Math.ceil(left); if (k !== e.count) { e.count = k; sound("countdown", null, { vol: k < 4 ? 0.8 : 0.35 }); this.hooks.timer?.(left); } } break; }
        case "terminal": if (flat < 2.6 && Math.abs(dy) < 2) this.near = e; break;
        case "warp": if (!e.used) e.m.rotation.y = t * 0.8; if (!e.used && Math.random() < dt * 8) spark("star", e.x + (Math.random() - 0.5) * 1.6, e.y + 0.2, e.z + (Math.random() - 0.5) * 1.6, 0, 2.4, 0, 0xb07dff, 0.3, 0.8, { gravity: 0 }); if (!dead && flat < 0.9 && dy > -0.3 && dy < 1.2) this.hooks.warp(e); break;
        case "crusher": e.m.position.y = e.s.y0; if (e.s.falling && flat < 30) blob(e.x, e.y - 3.4, e.z, 1.5); break;
        case "station": if (flat < 3.4) this.near = e; break;
        case "lane": if (!e.open) break; e.m.rotation.y = t * 0.8; if (flat < 25 && Math.random() < dt * 8) spark("star", e.x + (Math.random() - 0.5) * 1.6, e.y + 0.2, e.z + (Math.random() - 0.5) * 1.6, 0, 2.4, 0, 0xffc53d, 0.3, 0.8, { gravity: 0 }); if (!dead && flat < 1.5 && Math.abs(dy) < 1.2) this.near = e; break;
        case "levelGate": case "bossGate": case "matrixGate": case "worldGate": { if (!e.open || dead) { if (flat < 3.6 && e.k !== "worldGate") this.near = e; break; } const c = Math.cos(e.yaw), s = Math.sin(e.yaw), lx = dx * c - dz * s, lz = dx * s + dz * c, half = e.k === "bossGate" ? 2.9 : 1.2; if (flat < 4 && e.k !== "worldGate") this.near = e; if (e.k !== "worldGate" && Math.abs(lx) < half && Math.abs(lz) < 0.45 && dy > -0.5 && dy < 4) this.hooks.enter(e); break; }
      }
    }
    for (const f of this.tick) f(dt, w.t);
  }
  light(e, quiet) { for (const q of this.list) if (q.k === "checkpoint" && q.lit) { q.lit = false; q.top.traverse((m) => m.isMesh && (m.material = sharedSurface("plastic", { tint: 0xffe14d, glow: 0.8 }))); } e.lit = true; e.top.traverse((m) => m.isMesh && (m.material = sharedSurface("plastic", { tint: 0x5dffb0, glow: 2.6 }))); if (!quiet) { sound("checkpoint", null); ring(e, 0x5dffb0, 3, 0.6); bits({ x: e.x, y: e.y + 1, z: e.z }, 0x5dffb0, 18, { lift: 2.4 }); } }
  use(e) { if (e.k === "flipper") { G.world.flip(); sound("flip", e); ring(e, 0xff5db8, 3); return; } if (!G.world.switches[e.id]?.on) { G.world.press(e.id, e.timer); sound("button", e); ring(e, 0x5dffb0, 2.4); this.hooks.used?.(e); } else if (e.timer) G.world.press(e.id, e.timer); }
  // A shot, a dash or a blast reached a solid. Returns true when it did something
  hitSolid(s, dmg, at) {
    const e = this.solidOf.get(s.id); if (!e || !e.on || (e.k !== "crate" && e.k !== "crack")) return false; e.hp = (e.hp ?? (e.k === "crate" ? 14 : 30)) - dmg; e.shake = 0.25;
    if (e.hp > 0) { sound(e.k === "crate" ? "crateHit" : "crateHit", e); puff(at || e, 3); return true; }
    e.on = false; e.m.visible = false; G.world.break(s); const c = { x: e.x, y: e.y + 0.6, z: e.z }; if (e.k === "crate") { sound("crate", e); burst(c, [0xffb35d, 0xd97a2b], 14, { kind: "square", size: 0.22, gravity: -14, power: 1 }); puff(c, 6); if (e.gives === "bytes") this.drop(e.x, e.y, e.z, 5); else this.gift(e.gives, e); } else { sound("wall", e); for (let k = 0; k < 3; k++) burst({ x: e.x, y: e.y + 0.6 + k * 0.7, z: e.z }, [0xb9c4de, 0x7f8bb0], 12, { kind: "square", size: 0.32, gravity: -15, power: 0.9, spread: 0.8 }); puff(c, 12, 0xcfd9f0, { size: 1.1, speed: 3 }); } this.hooks.broke(e); return true;
  }
  // A crate's present lies on top of the crates that come down in its place, and sinks when those break too
  gift(k, at) { this.add({ k, x: at.x, y: at.y + 0.8 + G.world.above(G.world.solids[at.solid]), z: at.z, yaw: 0, loose: true, vy: 0 }); }
  settle(e, dt) { const f = G.world.floorBelow(e.x, e.y, e.z), to = f ? f.y + 0.8 : e.y; if (e.y > to) { e.vy += 36 * dt; e.y = Math.max(to, e.y - e.vy * dt); } if (e.y <= to) { e.y = to; e.vy = 0; } }
  // A crate from higher up the stack reached the ground
  landed(s) { const e = this.solidOf.get(s.id); if (!e?.on) return; e.shake = 0.15; sound("crateHit", e); puff({ x: s.x, y: s.y0 + 0.1, z: s.z }, 5); }
  dispose() { this.root.removeFromParent(); for (const x of this.trash) x.dispose?.(); this.mesh.dispose(); }
}
export { cycle, WORLDS };
