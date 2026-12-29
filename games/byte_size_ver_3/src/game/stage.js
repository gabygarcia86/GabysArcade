/*
 * Builds the picture of a level from its data: stretches the platform pieces, merges everything that stands
 * still into chunks, draws repeated props as instances and keeps moving parts in step with world.js.
 */
import { T, gfx, sharedSurface, surface, SURFACES, streamMaterial, beamMaterial, setArea, uni } from "../core/gfx.js";
import { parts, make, get } from "../core/assets.js";
import { AREAS } from "../config.js";
import { MIRROR } from "../core/shaders.js";
import { random } from "../levels/builder.js";
const CHUNK = 36, M = new T.Matrix4(), Q = new T.Quaternion(), UP = new T.Vector3(0, 1, 0), V = new T.Vector3(), S3 = new T.Vector3();
const TINT = { setA: [1.0, 0.36, 0.72, 0.35], setB: [0.2, 0.92, 0.85, 0.35], light: [0.35, 0.95, 1, 0.45], rail: [0.72, 0.78, 0.9, 0], rock: [0.5, 0.46, 0.62, 0] };
const flowers = new Set(["poly_tree", "circuit_tree", "memory_bush"]);
export const PROP_NAMES = (L) => { const A = AREAS[L.area]; return [...new Set([...L.props.map((p) => `prop_${p.k}`), ...A.far.map((k) => `prop_${k}`)])]; };
export const KIT_NAMES = (L) => { const a = new Set([L.area]); for (const s of L.solids) if (s.look?.area) a.add(s.look.area); return [...a].flatMap((k) => ["block", "slab", "disc"].map((t) => `${t}_${k}`)); };

// Stretches a 2 x 2 piece without stretching its bevels, and gives it textures that continue across pieces
function piece(kind, area, s, o = {}) {
  const base = parts(`${kind}_${area}`), hw = s.t === 1 ? s.r : s.hw, hd = s.t === 1 ? s.r : s.hd, top = 0, h = s.t === 2 ? Math.max(0.5, s.y1 - s.y0) : s.y1 - s.y0, rise = s.t === 2 ? s.y2 - s.y1 : 0, tint = TINT[s.look?.tint], rnd = 0.95 + (((s.n || 0) * 37) % 11) / 100, c = Math.cos(s.yaw || 0), n = Math.sin(s.yaw || 0);
  return base.map(({ mat, geo }) => {
    const g = geo.clone(), p = g.attributes.position, no = g.attributes.normal, uv = g.attributes.uv, col = g.attributes.color, k = 1 / (SURFACES[mat] || 1), u1 = g.attributes.uv1;
    const st = (v, half) => (half < 1 ? v * half : Math.abs(v) < 0.02 ? v : v + Math.sign(v) * (half - 1));
    for (let i = 0; i < p.count; i++) {
      let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const nx = no.getX(i), ny = no.getY(i), nz = no.getZ(i);
      if (kind === "disc") { const r = Math.hypot(x, z) || 1e-6, r2 = r > 0.55 ? r + hw - 1 : (r * (hw - 0.45)) / 0.55; x *= r2 / r; z *= r2 / r; y *= h / 0.5; } else { x = st(x, hw); z = st(z, hd); if (kind === "slab") y *= h / 0.5; else if (h < 2) y *= h / 2; else if (y < -1.5) y -= h - 2; else if (y < -0.5) y = -0.5 + (y + 0.5) * (h - 1); }
      if (rise) y += rise * ((z + hd) / (2 * hd));
      let X = x, Z = z, NX = nx, NZ = nz; if (!o.local) { X = x * c + z * n; Z = -x * n + z * c; NX = nx * c + nz * n; NZ = -nx * n + nz * c; }
      const wx = o.local ? x : X + s.x, wy = y + (o.local ? 0 : s.y1), wz = o.local ? z : Z + s.z;
      p.setXYZ(i, X, y, Z); no.setXYZ(i, NX, ny, NZ); // textures follow the piece's own axes, so they don't look sheared on turned platforms
      const ax = Math.abs(nx), ay = Math.abs(ny), az = Math.abs(nz), lx = o.local ? x : wx * c - wz * n, lz = o.local ? z : wx * n + wz * c; if (ay >= ax && ay >= az) uv.setXY(i, lx * k, lz * k); else if (ax > az) uv.setXY(i, lz * k, wy * k); else uv.setXY(i, lx * k, wy * k);
      let r = col.getX(i) * rnd, gg = col.getY(i) * rnd, b = col.getZ(i) * rnd, a = col.getW(i);
      if (tint) { const l = Math.max(0.25, (r + gg + b) / 3); r = tint[0] * (0.35 + l); gg = tint[1] * (0.35 + l); b = tint[2] * (0.35 + l); if (tint[3] && ny > 0.4) a = Math.min(a, 1 - tint[3] * 0.4); }
      if (s.look?.k === "ice") { const l = (r + gg + b) / 3; r = 0.55 + l * 0.3; gg = 0.82 + l * 0.15; b = 0.98; u1.setX(i, 0.12); } if (s.look?.k === "platter") { const l = 0.62 + ((r + gg + b) / 3) * 0.3; r = gg = l; b = l * 1.06; u1.setXY(i, 0.24, 0.9); }
      col.setXYZW(i, Math.min(1, r), Math.min(1, gg), Math.min(1, b), a);
    }
    if (rise) g.computeVertexNormals(); return { mat, geo: g };
  });
}
const kindOf = (s) => (s.t === 1 ? "disc" : s.look.k === "slab" || s.look.k === "stream" || s.look.k === "road" || (s.look.k === "ice" && s.y1 - s.y0 < 1.7) || s.y1 - s.y0 < 1.3 ? "slab" : "block");
export function overlay(s, area) { // the moving surface of streams and speed roads
  const g = new T.PlaneGeometry(s.hw * 2 - 0.3, s.hd * 2 - 0.3).rotateX(-Math.PI / 2), n = g.attributes.position.count, z = new Float32Array(n * 2), p = g.attributes.position; for (let i = 0; i < n; i++) { z[i * 2] = s.hw * 2; z[i * 2 + 1] = s.hd * 2; g.attributes.uv.setXY(i, p.getX(i) > 0 ? 1 : 0, p.getZ(i) > 0 ? 1 : 0); if (s.t === 2) p.setY(i, (s.y2 - s.y1) * (p.getZ(i) / (2 * s.hd) + 0.5)); }
  g.setAttribute("size", new T.BufferAttribute(z, 2)); const m = new T.Mesh(g, streamMaterial(s.look.k === "road" || s.look.k === "slab" || s.look.k === "block", s.flow || 1, area)); m.position.set(s.x, s.y1 + 0.03, s.z); m.rotation.y = s.yaw; m.renderOrder = 1; return m;
}

// Every place a platform can be, moving ones along their whole way: a box or a circle (r) with a bottom and a top
function footprints(solids) {
  const l = []; for (const s of solids) {
    if (!s.look) continue; const m = s.m, y0 = s.b0, y1 = y0 + s.top - s.y0, R = Math.hypot(s.hw || s.r, s.hd || s.r), f = { x: s.x0, z: s.z0, c: Math.cos(s.yaw0), n: Math.sin(s.yaw0), hw: s.hw, hd: s.hd, r: s.t === 1 ? s.r : m?.k === "spin" || m?.k === "beat" ? R : 0, y0, y1 };
    if (m?.k === "move") { const n = Math.ceil(Math.hypot(m.x, m.y, m.z) / 2) || 1; for (let i = 0; i <= n; i++) l.push({ ...f, x: f.x + (m.x * i) / n, z: f.z + (m.z * i) / n, y0: y0 + (m.y * i) / n, y1: y1 + (m.y * i) / n }); }
    else if (m?.k === "orbit") l.push({ ...f, x: m.cx, z: m.cz, r: m.r + R, y0: m.cy - (m.flat ? 1 : m.r + 1), y1: m.cy + (m.flat ? 0 : m.r) }); else l.push(f);
  } return l;
}
const sizes = {}, sizeOf = (k) => (sizes[k] ??= parts(`prop_${k}`).reduce((o, { geo }) => { const p = geo.attributes.position; for (let i = 0; i < p.count; i++) { o.r = Math.max(o.r, Math.hypot(p.getX(i), p.getZ(i))); o.lo = Math.min(o.lo, p.getY(i)); o.hi = Math.max(o.hi, p.getY(i)); } return o; }, { r: 0, lo: 1e9, hi: -1e9 }));
// Does this piece of scenery stay out of every platform? Tall ones keep further away, so they don't block the camera either
function clear(p, prints) {
  const o = sizeOf(p.k), r = o.r * p.s, lo = p.y + o.lo * p.s, hi = p.y + o.hi * p.s;
  for (const f of prints) { if (hi < f.y0 - 1.5 || lo > f.y1 + 6) continue; const dx = p.x - f.x, dz = p.z - f.z, d = f.r ? Math.hypot(dx, dz) - f.r : Math.hypot(Math.max(0, Math.abs(dx * f.c - dz * f.n) - f.hw), Math.max(0, Math.abs(dx * f.n + dz * f.c) - f.hd)); if (d < r + (hi > f.y1 ? 5 : 2)) return false; }
  return true;
}

export class Stage {
  constructor(world, level) { this.w = world; this.L = level; this.root = new T.Group(); this.live = []; this.tick = []; this.trash = []; gfx.scene.add(this.root); setArea(level.area, level.mood, level.dark || 0, level.seaY); this.build(); }
  own(x) { this.trash.push(x); return x; }
  build() {
    const { L } = this, cells = new Map(), put = (x, z, mat, geo) => { const k = `${Math.floor(x / CHUNK)},${Math.floor(z / CHUNK)},${mat}`; const l = cells.get(k); l ? l.push(geo) : cells.set(k, [geo]); };
    for (const s of this.w.solids) {
      if (!s.look) continue; const area = s.look.area || L.area, kind = kindOf(s), moves = !!(s.m || s.sw || s.gate);
      if (moves) { this.mover(s, kind, area); continue; }
      for (const { mat, geo } of piece(kind, area, s)) { geo.translate(s.x, s.y1, s.z); put(s.x, s.z, mat, geo); }
      if (s.flow) { const m = overlay(s, area); this.own(m.geometry); this.own(m.material); this.root.add(m); }
    }
    for (const [k, l] of cells) { const mat = k.split(",")[2], g = this.own(l.length > 1 ? T.mergeGeometries(l) : l[0]); if (l.length > 1) l.forEach((q) => q.dispose()); const m = new T.Mesh(g, sharedSurface(mat)); m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false; this.root.add(m); }
    this.props(); this.motes();
  }
  mover(s, kind, area) {
    const g = new T.Group(), light = s.look.tint === "light" || !!s.sw, mats = [];
    for (const { mat, geo } of piece(kind, area, s, { local: true })) { const m = new T.Mesh(this.own(geo), light || s.m?.k === "blink" || s.m?.k === "set" || s.m?.k === "crumble" ? (mats.push(surface(mat, { glow: 2.4 })), mats.at(-1)) : sharedSurface(mat)); m.castShadow = m.receiveShadow = true; g.add(m); }
    if (s.flow) { const m = overlay({ ...s, x: 0, y1: 0, z: 0, yaw: 0 }, area); this.own(m.geometry); this.own(m.material); g.add(m); }
    if (s.m?.k === "blink" || s.m?.k === "set" || s.sw) { const e = new T.LineSegments(this.own(new T.EdgesGeometry(s.t === 1 ? new T.CylinderGeometry(s.r, s.r, 0.5, 24) : new T.BoxGeometry(s.hw * 2, 0.5, s.hd * 2))), this.own(new T.LineBasicMaterial({ color: s.look.tint === "setA" ? 0xff5db8 : s.look.tint === "setB" ? 0x35ecd8 : AREAS[area].accent, transparent: true, opacity: 0.35 }))); e.position.y = -0.25; e.userData.ghost = true; const box = new T.Group(); box.add(...g.children); g.add(box, e); g.userData = { box, edge: e }; }
    this.trash.push(...mats); this.root.add(g); this.live.push({ s, g, mats, show: s.on ? 1 : 0, boing: 0 });
  }
  props() {
    const { L } = this, q = gfx.q, A = AREAS[L.area], groups = new Map(), rnd = random(`${L.id}far`), B = L.bounds, add = (p, far) => { const k = `${p.k}|${far ? "far" : `${Math.floor(p.x / 60)},${Math.floor(p.z / 60)}`}`; const l = groups.get(k); l ? l.push(p) : groups.set(k, [p]); };
    for (const p of L.props) { if (p.spin !== undefined) this.gear(p); else add(p); }
    // Scenery below and around the level, so that the world never looks empty. It stands clear of the path
    const n = Math.round((L.hub ? 46 : 60) * q.scenery), spots = L.plats, cx = (B.x0 + B.x1) / 2, cz = (B.z0 + B.z1) / 2, rx = (B.x1 - B.x0) / 2 + 60, rz = (B.z1 - B.z0) / 2 + 60, prints = footprints(this.w.solids);
    for (let i = 0, tries = 0; i < n && tries < n * 12; tries++) { const x = cx + (rnd() * 2 - 1) * rx, z = cz + (rnd() * 2 - 1) * rz; let d = 1e9, y = 0; for (const P of spots) { const e = Math.hypot(P.x - x, P.z - z) - Math.max(P.w, P.l) * 0.6; if (e < d) { d = e; y = P.y; } } if (d < 9 || d > 95) continue; const k = A.far[Math.floor(rnd() * A.far.length)], sc = (k === "far_tower" ? 1.6 : k === "cpu_tower" ? 1 : 2.6 + rnd() * 3.4) * (0.8 + rnd() * 0.6), floats = k === "pixel_cloud"; const p = { k, x, y: floats ? y - 6 + rnd() * 16 : L.seaY - 0.4, z, yaw: rnd() * 6.3, s: sc * (floats ? 1.4 : 1) }; if (!clear(p, prints)) continue; add(p, true); i++; }
    for (const [key, list] of groups) for (const { mat, geo } of parts(`prop_${key.split("|")[0]}`)) {
      const k = key.split("|")[0], far = key.endsWith("far"), m = new T.InstancedMesh(geo, sharedSurface(mat, flowers.has(k) ? { wind: 1, sss: 0.9 } : {}), list.length); list.forEach((p, i) => m.setMatrixAt(i, M.compose(V.set(p.x, p.y, p.z), Q.setFromAxisAngle(UP, p.yaw || 0), S3.setScalar(p.s || 1)))); m.castShadow = !far; m.receiveShadow = !far; m.computeBoundingSphere(); this.root.add(m); this.own({ dispose: () => m.dispose() });
    }
    if (q.volume) for (const p of L.props) if (p.k === "lamp") { const m = new T.Mesh(this.cone ??= this.own(new T.CylinderGeometry(0.12, 1.5, 2.5, 20, 1, true).translate(0, -1.25, 0)), this.lampMat ??= this.own(beamMaterial(0xffe0a0, L.dark ? 0.5 : 0.28))); m.position.set(p.x + Math.sin(p.yaw) * 0.95 * p.s, p.y + 2.6 * p.s, p.z + Math.cos(p.yaw) * 0.95 * p.s); m.scale.setScalar(p.s); this.root.add(m); }
  }
  gear(p) { const g = new T.Group(); for (const { mat, geo } of parts(`prop_${p.k}`)) { const m = new T.Mesh(geo, sharedSurface(mat)); m.castShadow = true; g.add(m); } const o = new T.Group(); o.add(g); o.position.set(p.x, p.y, p.z); o.rotation.y = p.yaw; if (p.tilt) g.rotation.order = "ZYX", (g.rotation.z = Math.PI / 2); g.scale.setScalar(p.s); this.root.add(o); this.tick.push((dt, t) => { if (p.tilt) g.rotation.x = -t * p.spin; else g.rotation.y = t * p.spin; }); }
  motes() { // dust, sparks or snow in the air, moved in the shader around the camera
    const n = Math.round(170 * gfx.q.particles), g = this.own(new T.BufferGeometry()), p = new Float32Array(n * 3), rnd = random(5); for (let i = 0; i < n * 3; i++) p[i] = rnd(); g.setAttribute("position", new T.BufferAttribute(p, 3));
    const m = this.own(new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { uTime: uni.uTime, uC: { value: new T.Color(AREAS[this.L.area].motes) }, uCam: { value: gfx.camera.position }, uPix: { value: 1 } }, vertexShader: `uniform float uTime, uPix; uniform vec3 uCam; varying float a; void main(){ vec3 b = vec3(34., 18., 34.), w = position * b + vec3(sin(uTime * .3 + position.y * 40.), uTime * (.25 + position.x * .4), cos(uTime * .23 + position.x * 40.)); w = mod(w - uCam, b) - b * .5; a = smoothstep(17., 8., length(w)) * smoothstep(1., 3., length(w)) * (.5 + .5 * sin(uTime * 2. + position.z * 90.)); vec4 v = viewMatrix * vec4(w + uCam, 1.); gl_Position = projectionMatrix * v; gl_PointSize = uPix * (.6 + position.y) * 60. / -v.z; }`, fragmentShader: `uniform vec3 uC; varying float a; void main(){ float d = length(gl_PointCoord - .5); gl_FragColor = vec4(uC * smoothstep(.5, .0, d) * a * .9, 1.); }` }));
    const o = new T.Points(g, m); o.frustumCulled = false; o.renderOrder = 3; this.root.add(o); this.tick.push(() => { m.uniforms.uPix.value = gfx.renderer.getPixelRatio() * (gfx.h / 720); });
  }
  update(dt, t) {
    this.mirror();
    for (const e of this.live) {
      const { s, g } = e, was = e.show, want = s.on ? 1 : 0, blink = s.m?.k === "blink", solid = !!g.userData.box; e.show += Math.sign(want - e.show) * Math.min(Math.abs(want - e.show), dt * 7);
      g.position.set(s.x, s.y1, s.z); g.rotation.y = s.yaw; if (solid) { const { box, edge } = g.userData; box.visible = e.show > 0.02; edge.material.opacity = s.sw && !s.on ? 0.13 : 0.12 + 0.5 * (1 - e.show) + (s.soon ? 0.4 * (0.5 + 0.5 * Math.sin(t * 40)) : 0); } else g.visible = e.show > 0.02;
      if (e.show !== was || e.flick || s.warn) for (const m of e.mats) { m.userData.uni.uCut.value = e.show >= 1 ? 0 : (1 - e.show) * 1.05; const f = s.warn ? (0.5 + 0.5 * Math.sin(t * (blink ? 26 : 34))) * 0.45 : 0; m.userData.uni.uFlash.value.set(blink ? 0.4 : 1, blink ? 0.7 : 0.5, 1, f); e.flick = s.warn; }
      if (s.m?.k === "crumble") { const sh = s.fall > 0 && s.on ? 0.045 : 0; g.position.x += Math.sin(t * 61) * sh; g.position.z += Math.cos(t * 53) * sh; if (s.on && s.fall > 0) g.position.y -= 0.05; }
      if (e.dip) { e.dip = Math.max(0, e.dip - dt * 4); g.position.y -= Math.sin(e.dip * Math.PI) * 0.07; }
    }
    for (const f of this.tick) f(dt, t);
  }
  // The polished floor (only the overworld has one). It draws the scene a second time, so it exists only while the setting is on
  mirror() {
    const want = this.L.reflect ? gfx.q.reflect : 0; if (want === (this.shine || 0)) return; this.shine = want; if (this.glass) { this.root.remove(this.glass); this.glass.geometry.dispose(); this.glass.dispose(); this.glass = null; } if (!want) return;
    const P = this.L.plats[0], size = want > 1 ? 1024 : 640, m = (this.glass = new T.Reflector(new T.RingGeometry(5.6, 19.2, 64, 1), { textureWidth: Math.round(size * 1.6), textureHeight: size, clipBias: 0.003, multisample: want > 1 ? 4 : 0, shader: MIRROR, color: 0xd6ecff }));
    m.rotation.x = -Math.PI / 2; m.position.set(P.x, P.y + 0.03, P.z); m.material.transparent = true; m.material.depthWrite = false; m.material.polygonOffset = true; m.material.polygonOffsetFactor = -2; m.renderOrder = 1; this.root.add(m);
    const draw = m.onBeforeRender; m.onBeforeRender = function (r, s, c) { const far = c.far; c.far = 140; draw.call(m, r, s, c); c.far = far; };
  }
  press(s) { const e = this.live.find((q) => q.s === s); if (e && s.m?.k !== "crumble") e.dip = 1; }
  dispose() { gfx.scene.remove(this.root); if (this.glass) { this.glass.geometry.dispose(); this.glass.dispose(); } for (const x of this.trash) x.dispose?.(); this.live.length = this.tick.length = 0; }
}
export { get, make };
