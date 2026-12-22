/* Funny rooms, part four: rooms made entirely of one thing. Cheese, cubes and toy bricks. */
import * as THREE from "three";
import { chatty } from "./common.js";
import { Loose, ball, crowd, over } from "./kit.js";
import { boxGeo, cylGeo, mergeGeo, at } from "../world/geometry.js";
import { SURFACES, materials, glow } from "../core/materials.js";
import { DOOR, ELEVATOR_DOOR } from "../config.js";
import { pick, rand, clamp, damp, dampAngle, wrap, smooth } from "../core/util.js";

const G = (fn) => ({ build: fn });

/** The parts of a rectangle on a wall that no door or door frame covers: [u0, u1, y0, y1]. */
function besideDoors(r, wall, u0, u1, y0, y1) {
  let list = [[u0, u1, y0, y1]];
  for (const d of r.doors) {
    if (d.wall !== wall) continue;
    const half = d.lift ? ELEVATOR_DOOR.frame / 2 : DOOR.w / 2 + 0.05, top = d.y + d.h + (d.lift ? 0.22 : 0.05);
    list = list.flatMap(([a, b, c, e]) => {
      const l = Math.max(a, d.u - half), h = Math.min(b, d.u + half);
      if (h <= l || c >= top) return [[a, b, c, e]];
      return [[a, l, c, e], [h, b, c, e], [l, h, top, e]].filter((q) => q[1] - q[0] > 0.01 && q[3] - q[2] > 0.01);
    });
  }
  return list;
}

/** Collects quads. Corners go around counterclockwise, seen from the front. */
class Faces {
  constructor() { this.p = []; this.n = []; this.uv = []; this.c = []; }
  add(q, n, color, uv) {
    for (const k of [0, 1, 2, 0, 2, 3]) { const c = Array.isArray(color) ? color[k] : color; this.p.push(...q[k]); this.n.push(...n); this.uv.push(...(uv ? uv[k] : [0, 0])); this.c.push(c.r, c.g, c.b); }
  }
  /** A flat piece of wall, `off` meters in front of it. */
  onWall(r, wall, u0, u1, y0, y1, off, color, n = null, offs = null) {
    const flip = wall === "S" || wall === "W";
    const pts = [[u0, y0], [u1, y0], [u1, y1], [u0, y1]].map(([u, y], i) => { const w = r.wallPoint(wall, u, offs ? offs[i] : off); return [w.x, y, w.z]; });
    const f = r.wallPoint(wall, 0, 1), g = r.wallPoint(wall, 0, 0);
    this.add(flip ? [pts[1], pts[0], pts[3], pts[2]] : pts, n || [f.x - g.x, 0, f.z - g.z], color);
  }
  geometry() {
    const g = new THREE.BufferGeometry(), set = (k, a, s) => g.setAttribute(k, new THREE.Float32BufferAttribute(a, s));
    set("position", this.p, 3); set("normal", this.n, 3); set("uv", this.uv, 2); set("color", this.c, 3);
    return g;
  }
  /** The same, ready for the shared material. */
  dressed(surface) {
    const g = this.geometry(), n = this.p.length / 3, s = SURFACES[surface], col = new Float32Array(n * 4), surf = new Uint8Array(n * 4);
    for (let i = 0; i < n; i++) { col.set([this.c[i * 3], this.c[i * 3 + 1], this.c[i * 3 + 2], 1], i * 4); for (let k = 0; k < 4; k++) surf[i * 4 + k] = s[k] * 255; }
    g.setAttribute("color", new THREE.BufferAttribute(col, 4)); g.setAttribute("aSurf", new THREE.BufferAttribute(surf, 4, true)); g.setAttribute("aSlot", new THREE.BufferAttribute(new Uint8Array(n), 1, true));
    return g;
  }
}
const rgb = (hex, k = 1) => new THREE.Color(hex).multiplyScalar(k);

// ---------- 33. The Cheese Room: the walls are cheese, and so is the thing in the corner ----------
// A hole in Swiss cheese is a flat disc that shows the inside of a ball behind it, so it looks
// deep from every angle and costs two triangles. Clamped, like every shader here: no NaN pixels.
const HOLE_VERT = /* glsl */ `
varying vec3 vP; varying vec3 vRay; varying vec3 vUp;
void main() {
  mat4 m = modelMatrix * instanceMatrix;
  vP = position;
  vRay = position - ( inverse( m ) * vec4( cameraPosition, 1.0 ) ).xyz;
  vUp = normalize( vec3( m[ 0 ].y, m[ 1 ].y, m[ 2 ].y ) );
  gl_Position = projectionMatrix * viewMatrix * m * vec4( position, 1.0 );
}`;
const HOLE_FRAG = /* glsl */ `
uniform vec3 uLit; uniform vec3 uDeep; varying vec3 vP; varying vec3 vRay; varying vec3 vUp;
void main() {
  float r = length( vP.xy );
  vec3 d = normalize( vRay ), c = vec3( 0.0, 0.0, -0.3 ), o = vP - c;
  float b = dot( o, d ), q = max( b * b - dot( o, o ) + 1.09, 0.0 );
  vec3 h = vP + d * max( -b + sqrt( q ), 0.0 ), n = normalize( c - h );
  float depth = clamp( -h.z / 1.34, 0.0, 1.0 );
  float shade = clamp( 0.62 + 0.26 * dot( n, vUp ) + 0.16 * n.z, 0.25, 1.0 ) * mix( 1.0, 0.62, depth );
  vec3 col = mix( uLit, uDeep, smoothstep( 0.0, 0.9, depth ) ) * shade;
  col = mix( col, uLit * 1.04, smoothstep( 0.93, 0.985, r ) );
  gl_FragColor = vec4( col, 1.0 );
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

const cheese_room = G((r) => {
  const CHEESE = "#ffb52e";
  r.look({ floor: { tex: "plaster", color: "#f09f22" }, wall: { tex: "plaster", color: CHEESE }, ceil: { tex: "plaster", color: "#ffbd40" }, skirt: "#d88f1c" });
  r.mood = { ...r.mood, ambient: 0.5, color: "#ffeebf", keyColor: "#ffe9b8", env: 0.42, fog: 0.004, fogColor: "#5a3a08" };
  r.panels(2, 2, { power: 1, color: "#fff0cc" });
  // holes in the walls, in the ceiling and a few dents in the floor
  const holes = [], rng = r.rng;
  const hole = (surface, u, v, s) => { if (holes.some((h) => h.surface === surface && Math.hypot(h.u - u, h.v - v) < (h.s + s) * 1.12)) return; holes.push({ surface, u, v, s }); };
  for (const wall of ["N", "S", "E", "W"]) for (let i = 0; i < 46; i++) {
    const s = i < 6 ? rng.range(0.34, 0.52) : rng.range(0.07, 0.26), u = rng.range(-r.span(wall) / 2 + s + 0.05, r.span(wall) / 2 - s - 0.05), v = rng.range(s + 0.16, r.H - 0.5 - s);
    if (!r.nearDoor(wall, u, s + 0.12, v)) hole(wall, u, v, s);
  }
  for (let i = 0; i < 60; i++) { const s = i < 8 ? rng.range(0.4, 0.62) : rng.range(0.1, 0.3), x = rng.range(-r.hw + s, r.hw - s), z = rng.range(-r.hd + s, r.hd - s); if (Math.abs(Math.abs(x) - 3.05) > 0.7 + s || Math.abs(Math.abs(z) - 3.05) > 0.7 + s) hole("top", x, z, s); }
  for (let i = 0; i < 50; i++) { const s = rng.range(0.05, 0.17); hole("floor", rng.range(-6.2, 6.2), rng.range(-6.2, 6.2), s); }
  const pits = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 28), r.own(new THREE.ShaderMaterial({ uniforms: { uLit: { value: rgb("#f7a823", 0.92) }, uDeep: { value: rgb("#9a5208", 0.85) } }, vertexShader: HOLE_VERT, fragmentShader: HOLE_FRAG })), holes.length);
  const O = new THREE.Object3D(); O.rotation.order = "YXZ";
  holes.forEach((h, i) => {
    if (h.surface === "top") { O.position.set(h.u, r.H - 0.004, h.v); O.rotation.set(Math.PI / 2, 0, 0); }
    else if (h.surface === "floor") { O.position.set(h.u, 0.004, h.v); O.rotation.set(-Math.PI / 2, 0, 0); }
    else { const p = r.wallPoint(h.surface, h.u, 0.004); O.position.set(p.x, h.v, p.z); O.rotation.set(0, p.ry, 0); }
    O.scale.setScalar(h.s); O.updateMatrix(); pits.setMatrixAt(i, O.matrix);
  });
  pits.frustumCulled = false; r.add(pits);
  // melted cheese along the top of every wall
  for (const wall of ["N", "S", "E", "W"]) { const n = Math.round(r.span(wall) / 2), w = r.span(wall) / n; for (let i = 0; i < n; i++) { const p = r.wallPoint(wall, -r.span(wall) / 2 + (i + 0.5) * w, 0.05); r.prop("cheese_drip", p.x, p.z, { y: r.H + 0.05, ry: p.ry, s: [w / 2, rng.range(0.6, 1.05), 1], solid: false }); } }

  // The Big Cheese
  const S = 1.2, big = r.rig("cheese_monster", 4.25, -4.25, { s: S, solid: false }), P = big.parts, home = -Math.PI / 4;
  big.obj.rotation.y = home; r.round(big.x, big.z, 1.45, 3);
  const jaw0 = P.Jaw.position.y, brow0 = [P.BrowL.position.y, P.BrowR.position.y], say = (t) => r.say(null, t, { name: "The Big Cheese", voice: "giant", pitch: 1.1 });
  let chew = 0, mad = 0, blink = 2, yaw = 0, pitch = 0, fed = 0, busy = false;
  r.tick((dt, t) => {
    chew = Math.max(0, chew - dt); mad = Math.max(0, mad - dt); blink -= dt; if (blink < -0.16) blink = rand(1.6, 4.5);
    const dx = r.p.x - big.x, dz = r.p.z - big.z, dist = Math.hypot(dx, dz), sees = r.here;
    const aim = sees ? wrap(Math.atan2(dx, dz) - home) : 0.5 * Math.sin(t * 0.4);
    big.obj.rotation.y = dampAngle(big.obj.rotation.y, home + clamp(aim, -0.5, 0.5), 2, dt);
    const look = wrap(sees ? Math.atan2(dx, dz) - big.obj.rotation.y : 0);
    yaw = damp(yaw, clamp(look, -0.6, 0.6), 9, dt); pitch = damp(pitch, clamp(Math.atan2(2.3 * S - 1.6, Math.max(0.6, dist - 0.8)), -0.2, 0.5), 9, dt);
    P.EyeL.rotation.set(pitch, yaw, 0, "YXZ"); P.EyeR.rotation.set(pitch, yaw, 0, "YXZ");
    const lid = blink < 0 ? 1.2 : mad > 0 ? 0.25 : chew > 0 ? 0.55 : -0.35 + 0.12 * Math.sin(t * 0.7);
    P.LidL.rotation.x = damp(P.LidL.rotation.x, lid, 28, dt); P.LidR.rotation.x = damp(P.LidR.rotation.x, lid + (chew > 0 ? 0.2 : 0), 28, dt);
    P.BrowL.position.y = brow0[0] + (mad > 0 ? -0.07 : 0.04 * Math.sin(t * 1.1)); P.BrowR.position.y = brow0[1] + (mad > 0 ? -0.06 : 0.05 * Math.sin(t * 1.1 + 2)); P.BrowL.rotation.z = mad > 0 ? 0.35 : 0; P.BrowR.rotation.z = mad > 0 ? -0.35 : 0;
    P.Jaw.position.y = jaw0 + (chew > 0 ? 0.085 + 0.085 * Math.sin(t * 15) : mad > 0 ? -0.05 : 0.02 + 0.02 * Math.sin(t * 1.9));
    const br = Math.sin(t * 1.9), hop = chew > 0 ? 0.02 * Math.sin(t * 15) : 0;
    P.Body.scale.set(1 + 0.014 * br, 1 - 0.018 * br + hop, 1 + 0.014 * br); P.Body.rotation.z = 0.03 * Math.sin(t * 0.95);
    const grab = sees && dist < 3.6 && !busy ? 1 : 0;
    P.ArmL.rotation.set(damp(P.ArmL.rotation.x, -0.75 * grab - (mad > 0 ? 1.3 : 0), 5, dt), 0, 0.09 * Math.sin(t * 1.9 + 1) + 0.12 * grab * Math.sin(t * 7));
    P.ArmR.rotation.set(damp(P.ArmR.rotation.x, -0.75 * grab - (mad > 0 ? 1.3 : 0), 5, dt), 0, -0.09 * Math.sin(t * 1.9) - 0.12 * grab * Math.sin(t * 7 + 1));
    P.LegL.rotation.x = 0.05 * Math.sin(t * 0.95); P.LegR.rotation.x = -0.05 * Math.sin(t * 0.95);
  });
  const roar = () => { mad = 1.8; r.sfx("roar", big.x, 2, big.z, { size: 1.9, vol: 0.9 }); r.after(0.15, () => r.burst("coffee", big.x - 0.9, 2, big.z + 0.9, 16, { colors: ["#ffcb45", "#ffae2b"], dir: { x: -1, y: 0.1, z: 1 } })); };
  // a cracker for the monster
  const cracker = r.rig("cracker", 0, 0, { solid: false, s: 1.3 }); cracker.obj.visible = false;
  r.use({ x: big.x - 0.7, y: 1.5, z: big.z + 0.7, size: 1.1, range: 3, label: "FEED IT A CRACKER", when: () => !busy, on: () => {
    busy = true; fed++;
    const a = { x: r.p.x + r.lookDir.x * 0.4, y: 1.35, z: r.p.z + r.lookDir.z * 0.4 }, f = big.obj.rotation.y, b = { x: big.x + Math.sin(f) * 0.72 * S, y: 1.05 * S, z: big.z + Math.cos(f) * 0.72 * S };
    cracker.obj.visible = true; r.sfx("whoosh", a.x, a.y, a.z, { vol: 0.4 });
    over(r, 0.6, (k) => { cracker.obj.position.set(a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k + 4 * 0.7 * k * (1 - k), a.z + (b.z - a.z) * k); cracker.obj.rotation.set(k * 9, k * 4, 0); }, () => {
      cracker.obj.visible = false; chew = 2.2;
      for (let i = 0; i < 6; i++) r.after(i * 0.36, () => { r.sfx("munch", b.x, b.y, b.z); r.burst("scrap", b.x, b.y, b.z, 5, { colors: ["#e8b264", "#b9762f", "#ffcb45"], speed: [0.6, 1.8], size: [0.03, 0.07] }); });
      r.after(2.5, () => { r.sfx("fart", big.x, 2, big.z, { size: 1.6, rate: 0.8 }); r.burst("fart", b.x, b.y + 0.2, b.z, 12); });
      r.after(3.3, () => { say(fed % 4 === 0 ? "STILL HUNGRY. DO YOU WORK HERE? WOULD ANYONE NOTICE?" : pick(["MMM. DRY. LIKE THE QUARTERLY REPORT.", "I AM THE BIG CHEESE. NOW I AM THE BIGGER CHEESE.", "A CRACKER? I AM CHEESE. THIS IS JUST A SANDWICH.", "YOU ARE GRATE. GET IT? I HAVE BEEN IN HERE A LONG TIME."])); busy = false; });
    });
  } });
  let close = 0;
  r.tick(() => { if (!r.here || busy || r.t < close || r.range(big.x, big.z) > 2.6) return; close = r.t + 14; roar(); r.after(1.1, () => say(pick(["DO I SMELL LIKE FEET TO YOU?", "NO DIPPING.", "I HAVE MATURED FOR 18 MONTHS. HAVE YOU?", "MY HOLES ARE A MEDICAL CONDITION."]))); });

  // the fondue fountain in the middle
  const fon = r.rig("fondue_fountain", 0, 0, { solid: false }); r.round(0, 0, 0.62, 1.8); r.loop("coffee", 0, 1, 0, { vol: 0.35 });
  r.tick((dt, t) => { fon.parts.Flow.rotation.y = t * 0.9; const q = 0.012 * Math.sin(t * 5); fon.parts.Flow.scale.set(1 + q, 1 - q, 1 + q); });
  r.every(0.2, 0.5, () => { if (r.here) { const a = rand(0, 6.28); r.burst("coffee", Math.cos(a) * 0.5, 0.85, Math.sin(a) * 0.5, 2, { colors: ["#ffb52e", "#ffcf5a"], speed: [0.3, 0.8], size: [0.03, 0.06] }); } });
  r.use({ x: 0, y: 1, z: 0, size: 0.7, label: "DIP YOUR FINGER", on: () => { r.sfx("glug", 0, 1, 0); r.burst("coffee", 0, 1.4, 0, 14, { colors: ["#ffb52e"] }); r.msg(pick(["Warm. Stringy. You are now legally a nacho.", "You lost your finger in the fondue. Tradition says you owe everyone a drink.", "Tastes like cheddar, with notes of Kevin. Kevin dipped too."])); } });

  // cheese, everywhere
  const WAX = ["#d8322c", "#e88a1a", "#2f8f4e", "#7a3fa0", "#f2c531", "#2b2b30"];
  const stack = (x, z, n, s = 1.15) => { for (let i = 0; i < n; i++) r.prop("cheese_wheel", x + rng.range(-0.05, 0.05), z + rng.range(-0.05, 0.05), { y: i * 0.3 * s, s, ry: rng.range(0, 6.28), color: WAX[(i + n) % WAX.length], solid: false, keep: true }); r.round(x, z, 0.52 * s, n * 0.3 * s); };
  stack(-5.5, -5.5, 9); stack(-4.2, -5.6, 6); stack(-5.6, -4.2, 4); stack(-4.3, -4.3, 2, 1.3);
  const wedge = (x, z, s, ry, y = 0, o = {}) => r.prop("cheese_wedge", x, z, { s, ry, y, color: rng.pick(["#ffb52e", "#ffa51c", "#ffc250", "#f79a1e"]), keep: true, ...o });
  wedge(5.0, 5.0, 3.2, -2.5); wedge(3.6, 5.6, 1.7, 0.4); wedge(5.75, 3.5, 1.5, 2.1); wedge(5.75, 3.5, 1.1, 0.7, 0.45, { solid: false }); wedge(4.1, 4.3, 0.9, 1.2);
  const block = (x, z, y, ry, s, c) => r.prop("cheese_block", x, z, { y, ry, s, color: c, keep: true, solid: y < 0.1 });
  block(-5.4, 5.2, 0, 0.1, 2.2, "#f28a1c"); block(-5.5, 5.3, 0.74, 0.5, 1.7, "#ffc250"); block(-3.9, 5.7, 0, 1.6, 1.8, "#ffb52e"); block(-5.8, 3.6, 0, 0.1, 1.5, "#f7e3a6"); r.prop("cheese_blue", -4.4, 4.5, { s: 1.3, ry: 2.6, keep: true });
  // and heaps of it wherever there is room
  const heap = (x, z, n, s = 0.62) => {
    for (let i = 0; i < n; i++) { const a = i * 2.4, q = i < n * 0.6 ? 0.34 * s * Math.sqrt(i) : 0.2 * s * Math.sqrt(i - n * 0.6), y = i < n * 0.6 ? 0 : 0.29 * s * 1.5; (rng.chance(0.7) ? wedge : (px, pz, k, ry, h) => r.prop("cheese_block", px, pz, { s: k * 0.85, ry, y: h, color: rng.pick(["#f07c14", "#ffc250", "#ffb52e", "#f9dfa0"]), keep: true, solid: false }))(x + Math.cos(a) * q * 1.6, z + Math.sin(a) * q * 1.6, s * rng.range(1.2, 1.6), rng.range(0, 6.28), y, { solid: false }); }
    r.round(x, z, 0.62 * s * Math.sqrt(n) * 0.62 + 0.1, 0.9);
  };
  heap(-2.5, -2.4, 9); heap(5.7, -1.7, 7, 0.55); heap(-5.7, -1.8, 7, 0.55); heap(1.9, 5.7, 7, 0.55); heap(2.6, 2.3, 10); heap(-1.8, 5.8, 5, 0.5);
  // a tasting table, and somebody who takes it very seriously
  const tx = -3.3, tz = 2.3; r.prop("round_table", tx, tz, { keep: true });
  for (const [n, a, b, s, ry] of [["cheese_wheel", -0.22, -0.15, 0.34, 0.3], ["cheese_wedge", 0.2, 0.18, 0.42, 1], ["cheese_blue", 0.18, -0.24, 0.35, 0.2], ["cracker", -0.2, 0.26, 0.45, 0.4], ["cracker", -0.1, 0.33, 0.45, 1.1]]) r.prop(n, tx + a, tz + b, { y: 0.762, s, ry, solid: false });
  const monger = r.person(8, { x: tx - 0.95, z: tz + 0.1, ry: Math.PI / 2, pose: "idle" }); monger.title = "Senior Cheese Consultant";
  chatty(r, monger, ["This one has been aged longer than our intern program.", "The big one? We left a lunch in the fridge over the holidays.", "I can't leave. My shoes are melted to the floor.", "We don't say 'cut the cheese' in here. He takes it personally.", "Be brie-f. Sorry. It's the fumes."]);

  // mice
  const n = crowd(r, 16), mice = r.swarm("mouse", n, { colors: ["#a7a4a8", "#8a6f5a", "#d9d4cf", "#5d5a60", "#b98d6a"] });
  const M = Array.from({ length: n }, (_, i) => { const p = r.freePoint(0.25); return { i, x: p.x, z: p.z, ry: rand(0, 6.28), to: p, rest: rand(0, 3), s: rand(1.1, 1.5), sp: 0, seed: rand(0, 6) }; });
  r.tick((dt, t) => {
    for (const m of M) {
      const dp = r.here ? r.range(m.x, m.z) : 99, scared = dp < 1.7;
      m.rest -= dt;
      if (scared && (m.rest > 0 || m.sp < 2)) { const a = Math.atan2(m.x - r.p.x, m.z - r.p.z) + rand(-0.7, 0.7); m.to = { x: clamp(m.x + Math.sin(a) * 2, -6.2, 6.2), z: clamp(m.z + Math.cos(a) * 2, -6.2, 6.2) }; if (m.rest > 0 && Math.random() < 0.3) r.sfx("hamster", m.x, 0.1, m.z, { vol: 0.25, rate: 1.3 }); m.rest = 0; }
      const d = Math.hypot(m.to.x - m.x, m.to.z - m.z), go = m.rest <= 0 && d > 0.12;
      m.sp = damp(m.sp, go ? (scared ? 3 : 1.1) : 0, 8, dt);
      if (m.rest <= 0 && !go) { m.rest = rand(0.8, 3.5); m.to = r.freePoint(0.25); }
      if (go) m.ry = dampAngle(m.ry, Math.atan2(m.to.x - m.x, m.to.z - m.z), 9, dt);
      const nx = m.x + Math.sin(m.ry) * m.sp * dt, nz = m.z + Math.cos(m.ry) * m.sp * dt;
      if (r.free(nx, nz, 0.1)) { m.x = nx; m.z = nz; } else if (go) { m.to = r.freePoint(0.25); m.ry += dt * 5; }
      const nib = m.sp < 0.2 ? Math.max(0, Math.sin(t * 14 + m.seed)) * 0.08 : 0;
      mice.set(m.i, m.x, m.sp > 0.3 ? Math.abs(Math.sin(t * 18 + m.seed)) * 0.02 : 0, m.z, -nib, m.ry + (m.sp > 0.3 ? Math.sin(t * 18 + m.seed) * 0.1 : 0), 0, m.s);
    }
  });
  // cheese puffs to kick around
  const puffs = r.swarm(ball(0.07, "cloth"), crowd(r, 60), { colors: ["#ff9a1f", "#ffab3a", "#f58a12"] });
  new Loose(r, puffs, { radius: 0.07, bounce: 0.3, onKick: (i, b) => { if (Math.random() < 0.05) r.sfx("rustle", b.x, 0.1, b.z, { vol: 0.2 }); } }).scatter(0, 0.4, 0.8, 1.25);

  r.onEnter((v) => { r.after(0.9, () => { if (v === 1) { roar(); r.after(1.4, () => say("WHO CUT THE CHEESE?")); } }); });
  r.sign("Please do not feed the management.", { w: 0.9, y: 1.7 }); r.sign("Days since last fondue incident: 0", { w: 0.75, style: "caution", y: 1.7 }); r.poster("Mature", "Some of us improve with age.");
});

// ---------- 35. The Toy Brick Room: building with giant bricks ----------
const PITCH = 0.4, HIGH = 0.48; // one stud and one row of a full-size brick, in meters
const SIZES = [["brick_2x4", 4, 2], ["brick_2x4", 2, 4], ["brick_2x2", 2, 2], ["brick_1x2", 2, 1], ["brick_1x2", 1, 2], ["brick_1x1", 1, 1]];
/**
 * Turns cells into bricks: the largest that fit, laid the other way in every second row.
 * cells: Map "i,k,j" -> color, k is the row. A color of "*" matches any other, so cells
 * inside a shape don't cut it up. Returns [{ name, x, y, z, turn, color, bare }] in studs and rows.
 */
function bricks(cells) {
  const key = (i, k, j) => `${i},${k},${j}`, left = new Map(cells), out = [];
  const list = [...cells.keys()].map((s) => s.split(",").map(Number)).sort((a, b) => a[1] - b[1] || (a[1] % 2 ? a[0] - b[0] || a[2] - b[2] : a[2] - b[2] || a[0] - b[0]));
  for (const [i, k, j] of list) {
    if (!left.has(key(i, k, j))) continue;
    const sizes = k % 2 ? [SIZES[1], SIZES[0], SIZES[2], SIZES[4], SIZES[3], SIZES[5]] : SIZES;
    for (const [name, w, d] of sizes) {
      let color = "*", ok = true; const used = [];
      for (let a = 0; a < w && ok; a++) for (let b = 0; b < d; b++) { const q = key(i + a, k, j + b), c = left.get(q); if (!c || (c !== "*" && color !== "*" && c !== color)) { ok = false; break; } if (c !== "*") color = c; used.push([i + a, j + b, q]); }
      if (!ok) continue;
      for (const u of used) left.delete(u[2]);
      if (color !== "*") out.push({ name, x: i + w / 2, y: k, z: j + d / 2, turn: d > w ? Math.PI / 2 : 0, color, bare: used.every(([a, b]) => cells.has(key(a, k + 1, b))) });
      break;
    }
  }
  return out;
}
/** Cells of a shape given in meters: fn(x, y, z) returns a color or nothing. */
function cellsOf(fn, s, [x0, y0, z0], [x1, y1, z1]) {
  const p = PITCH * s, h = HIGH * s, cells = new Map();
  for (let i = Math.floor(x0 / p); i < x1 / p; i++) for (let k = Math.floor(y0 / h); k < y1 / h; k++) for (let j = Math.floor(z0 / p); j < z1 / p; j++) { const c = fn((i + 0.5) * p, (k + 0.5) * h, (j + 0.5) * p); if (c) cells.set(`${i},${k},${j}`, c); }
  return cells;
}
const near = (x, y, z, a, b, c, rx, ry, rz) => ((x - a) / rx) ** 2 + ((y - b) / ry) ** 2 + ((z - c) / rz) ** 2 < 1;

/** Rex from Accounting, about 3 m tall before he is scaled up, looking along +z. */
function rex(x, y, z) {
  const a = Math.abs(x), fang = (Math.floor(z / 0.16) + Math.floor(a / 0.16)) % 2 === 0; // every other brick is a tooth
  if (y > 2.02 && z > 0.42) { // head
    if (y < 2.3) return a < 0.33 && z < 1.5 && z > 0.62 ? (y > 2.2 && fang && (a > 0.2 || z > 1.35) && z > 0.8 ? "#fbf7ea" : "jaw") : z < 0.75 && a < 0.33 ? "#3aa655" : null;
    if (y < 2.5) return a < 0.4 && z < 1.65 ? (!fang && (a > 0.3 || z > 1.5) && z > 0.8 ? "#fbf7ea" : "#3aa655") : null;
    if (y > 2.88 && z > 0.78 && z < 1.1 && a > 0.16 && a < 0.48) return z < 0.94 ? "#3aa655" : a < 0.32 ? "#17181c" : "#ffffff"; // eyes on top, like a frog
    if (a < 0.42 && y < (z > 0.94 ? 2.88 : 3.08) && z < 1.65) return y > 2.68 && y < 2.88 && z > 1.48 && a > 0.16 && a < 0.33 ? "#1d5c2e" : "#3aa655";
    return null;
  }
  const spine = a < 0.1 && (near(x, y - 0.2, z, 0, 1.5, 0, 0.56, 0.66, 0.85) || (z < -0.6 && Math.abs(y - 0.2 - (1.5 + (z + 0.6) * 0.2)) < 0.3 * (1 + (z + 2.4) / 1.8) / 2)) && Math.floor((z + 9) / 0.32) % 2;
  if (near(x, y, z, 0, 1.5, 0, 0.56, 0.66, 0.85)) return a < 0.33 && z > 0.42 ? (a < 0.16 && z > 0.6 ? "#d8323a" : "#f4d35e") : "#3aa655";
  if (z > 0.2 && y > 1.6 && near(x, 0, z - (y - 1.7) * 0.45, 0, 0, 0.42, 0.36, 1, 0.38)) return a < 0.16 && z - (y - 1.7) * 0.45 > 0.58 ? "#d8323a" : "#3aa655";
  if (a > 0.3 && a < 0.62 && Math.abs(y - 1.45) < 0.14 && z > 0.5 && z < 1.12) return z > 0.96 ? "#fbf7ea" : "#2f8f4a";
  if (near(a, y, z, 0.4, 0.95, -0.05, 0.27, 0.5, 0.44)) return "#2f8f4a";
  if (a > 0.24 && a < 0.6 && y < 0.62 && z > -0.2 && z < (y < 0.2 ? 0.6 : 0.16)) return y < 0.2 && z > 0.44 ? "#fbf7ea" : "#2f8f4a";
  if (z < -0.5 && z > -2.4) { const k = (z + 2.4) / 1.9, r = 0.1 + 0.34 * k; if (Math.hypot(x, y - (1.45 + (z + 0.5) * 0.2)) < r) return "#3aa655"; }
  return spine ? "#f28a1c" : null;
}

const PRIMARY = ["#d7263d", "#1f6fd0", "#f7c325", "#2e9b4f", "#f07a1a", "#f2f4f6"];
const brick_room = G((r) => {
  const rng = r.rng, L = r.W / 2;
  r.look({ floor: { color: "#2f9a4c", rough: 0.4 }, wall: { color: "#c9ced4", rough: 0.4 }, skirt: null, ceil: { tex: "ceiling", color: "#f3f5f7" } });
  r.mood = { ...r.mood, ambient: 0.55, env: 0.55, keyColor: "#fffaf0" }; r.floorSound = "hard"; r.wet = 0.03;
  r.panels(2, 2, { power: 1.05 });
  // a baseplate for a floor
  const studs = [], stud = mergeGeo([at(cylGeo(0.115, 0.12, 0.03, "#37a556", "plastic", 14), 0, 0.015, 0)]);
  const plate = new THREE.InstancedMesh(stud, materials.solid, 32 * 32), O = new THREE.Object3D();
  for (let i = 0; i < 32; i++) for (let j = 0; j < 32; j++) { O.position.set((i - 15.5) * PITCH, 0, (j - 15.5) * PITCH); O.updateMatrix(); plate.setMatrixAt(studs.length, O.matrix); studs.push(1); }
  plate.receiveShadow = true; plate.frustumCulled = false; r.add(plate);
  // walls of bricks: thin panels with a slanted edge, so they catch the light like real ones
  const F = new Faces(), c = 0.014, D = 0.014, white = ["#eef1f4", "#e6eaee", "#f4f6f8"];
  for (const wall of ["N", "S", "E", "W"]) for (let k = 0; k < 10; k++) for (let u = -L - (k % 2 ? 0.8 : 0); u < L - 0.01; u += 1.6) {
    const hex = k < 2 ? rng.pick(["#1f6fd0", "#1f6fd0", "#2a7be0"]) : k === 9 ? "#f7c325" : rng.chance(0.13) ? rng.pick(PRIMARY) : rng.pick(white), col = rgb(hex);
    for (const [a, b, y0, y1] of besideDoors(r, wall, Math.max(-L, u) + 0.002, Math.min(L, u + 1.6) - 0.002, k * HIGH + 0.002, (k + 1) * HIGH - 0.002)) {
      F.onWall(r, wall, a + c, b - c, y0 + c, y1 - c, D, col);
      const f = r.wallPoint(wall, 0, 1), g = r.wallPoint(wall, 0, 0), nx = f.x - g.x, nz = f.z - g.z, ux = nz ? 0.7 : 0, uz = nx ? 0.7 : 0;
      const edge = (q, n) => { const flip = wall === "S" || wall === "W", p = q.map(([uu, yy, o]) => { const w = r.wallPoint(wall, uu, o); return [w.x, yy, w.z]; }); F.add(flip ? [p[1], p[0], p[3], p[2]] : p, n, col); };
      edge([[a, y0, 0.001], [b, y0, 0.001], [b - c, y0 + c, D], [a + c, y0 + c, D]], [nx * 0.7, -0.7, nz * 0.7]);
      edge([[a + c, y1 - c, D], [b - c, y1 - c, D], [b, y1, 0.001], [a, y1, 0.001]], [nx * 0.7, 0.7, nz * 0.7]);
      edge([[a, y0, 0.001], [a + c, y0 + c, D], [a + c, y1 - c, D], [a, y1, 0.001]], [nx * 0.7 - ux, 0, nz * 0.7 - uz]);
      edge([[b - c, y0 + c, D], [b, y0, 0.001], [b, y1, 0.001], [b - c, y1 - c, D]], [nx * 0.7 + ux, 0, nz * 0.7 + uz]);
    }
  }
  r.mesh(F.dressed("plastic"), 0, 0, 0, materials.solid, false);

  const put = (b, s, x, z, y = 0, ry = 0) => { const cs = Math.cos(ry), sn = Math.sin(ry), lx = b.x * PITCH * s, lz = b.z * PITCH * s; return r.prop(b.name, x + lx * cs + lz * sn, z - lx * sn + lz * cs, { y: y + b.y * HIGH * s, ry: ry + b.turn, s, color: b.color, hide: b.bare ? ["Studs"] : undefined, solid: false, keep: true }); };
  // a heap of giant bricks in the corner
  const heap = new Map(), high = (i, j) => Math.max(0, Math.round(6.4 - (i + j) * 0.62 + rng.range(-0.5, 0.5)));
  const tops = new Map(); for (let i = 0; i < 9; i += 2) for (let j = 0; j < 9; j += 2) tops.set(`${i >> 1},${j >> 1}`, i + j > 9 ? 0 : high(i, j));
  for (let i = 0; i < 9; i++) for (let j = 0; j < 9; j++) for (let k = 0; k < (tops.get(`${i >> 1},${j >> 1}`) || 0); k++) heap.set(`${i},${k},${j}`, PRIMARY[((i >> 2) * 3 + (j >> 1) * 2 + k * 5 + (k % 2) * (j >> 2)) % PRIMARY.length]);
  for (const b of bricks(heap)) put(b, 1, -L, -b.z * 2 * PITCH + L); // mirrored: it grows out of the south-west corner
  for (const [k, h] of tops) if (h) { const [i, j] = k.split(",").map(Number); r.solid(-L + (i + 0.5) * 0.8, L - (j + 0.5) * 0.8, 0.8, 0.8, h * HIGH, { extra: { noBlob: i + j < 2 } }); }
  // a gate to walk through
  const gate = new Map(); for (let k = 0; k < 8; k++) for (let i = -4; i < 4; i++) for (let j = 0; j < 2; j++) { if (k < 5 && Math.abs(i + 0.5) < 2) continue; if (k === 7 && (i + 4) % 4 > 1) continue; gate.set(`${i},${k},${j}`, k < 5 ? (k % 2 ? "#f7c325" : "#d7263d") : k === 7 ? "#d7263d" : k === 6 ? "#1f6fd0" : "#f7c325"); }
  for (const b of bricks(gate)) put(b, 1, 0, 2.6);
  for (const x of [-1.2, 1.2]) r.solid(x, 3.0, 0.8, 0.8, 4);

  // Rex from Accounting. The body stands still, the head turns to you and the jaw goes up and down
  const RS = 0.4, BIG = 1.22, rx = -3.55, rz = -3.75, ry0 = 0.72, shape = cellsOf(rex, RS, [-0.8, 0, -2.5], [0.8, 3.4, 1.8]);
  for (const k of [...shape.keys()]) { const [i, y, j] = k.split(",").map(Number); if ([[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].every(([a, b, d]) => shape.has(`${i + a},${y + b},${j + d}`))) shape.set(k, "*"); }
  const body = new Map(), head = new Map(), jaw = new Map(), row = (y) => Math.round(y / (HIGH * RS));
  for (const [k, v] of shape) { const [i, y, j] = k.split(",").map(Number), isHead = y >= row(2.11) && j * PITCH * RS > 0.4; if (v === "jaw" || (isHead && y < row(2.3) && j * PITCH * RS > 0.7)) jaw.set(k, v === "jaw" || v === "*" ? "#2f8f4a" : v); else (isHead ? head : body).set(k, v); }
  const shades = { "#3aa655": ["#3aa655", "#36a050", "#41ad5c"], "#2f8f4a": ["#2f8f4a", "#2b8745"] };
  const tone = (h) => (shades[h] ? rng.pick(shades[h]) : h);
  for (const b of bricks(body)) { b.color = tone(b.color); put(b, RS * BIG, rx, rz, 0, ry0); }
  r.round(rx, rz, 1.1, 3); { const s = Math.sin(ry0), q = Math.cos(ry0); r.round(rx - s * 1.8, rz - q * 1.8, 0.5, 2); r.solid(rx + s * 1.2, rz + q * 1.2, 1.05, 0.9, 3, { rot: ry0, y0: 1.4 }); }
  const moving = [...bricks(head).map((b) => ({ ...b, color: tone(b.color) })), ...bricks(jaw).map((b) => ({ ...b, jaw: true }))], sets = new Map();
  for (const b of moving) { const k = b.name + (b.bare ? "-" : ""); if (!sets.has(k)) sets.set(k, []); sets.get(k).push(b); }
  const swarms = [...sets.values()].map((list) => { const sw = r.swarm(list[0].name, list.length, { hide: list[0].bare ? ["Studs"] : undefined }); list.forEach((b, i) => sw.color(i, b.color)); return { sw, list }; });
  const neck = 0.55 * BIG, U = RS * BIG; let turn = 0, chomp = 0;
  r.tick((dt, t) => {
    chomp = Math.max(0, chomp - dt);
    const s0 = Math.sin(ry0), c0 = Math.cos(ry0), nx = rx + s0 * neck, nz = rz + c0 * neck;
    turn = damp(turn, r.here ? clamp(wrap(Math.atan2(r.p.x - nx, r.p.z - nz) - ry0), -0.6, 0.6) : 0.35 * Math.sin(t * 0.5), 3, dt);
    const a = ry0 + turn, s = Math.sin(a), q = Math.cos(a), drop = chomp > 0 ? 0.1 * Math.abs(Math.sin(t * 11)) : 0.02 + 0.02 * Math.sin(t * 1.5), bob = 0.012 * Math.sin(t * 1.5);
    for (const { sw, list } of swarms) list.forEach((b, i) => { const lx = b.x * PITCH * U, lz = b.z * PITCH * U - neck; sw.set(i, nx + lx * q + lz * s, b.y * HIGH * U + bob - (b.jaw ? drop : 0), nz - lx * s + lz * q, 0, a + b.turn, 0, U); });
  });
  const rexSays = (t) => { chomp = 1.6; r.sfx("roar", rx, 2.8, rz, { size: 1.3, vol: 0.7 }); r.after(0.7, () => r.say(null, t, { name: "Rex from Accounting", voice: "giant", pitch: 1.5 })); };
  r.use({ x: rx + 0.5, y: 1.7, z: rz + 0.5, size: 0.9, range: 3, label: "TALK TO REX", on: () => rexSays(pick(["I've been in this company for 65 million years. Still no parking spot.", "My arms are too short to reach the keyboard. Please file this for me.", "Careful. I've got 4 loose bricks and a deadline.", "I'm not extinct. I'm on a flexible schedule.", "The tie is load-bearing."])) });

  // a tower that wants to be pushed
  const T0 = { x: 3.9, z: 3.9 }, TS = 0.95, N = 9, tw = r.swarm("brick_2x2", N, { colors: PRIMARY });
  const wall = r.solid(T0.x, T0.z, 0.8 * TS, 0.8 * TS, 3.5), B = Array.from({ length: N }, (_, i) => ({ i, x: T0.x, y: i * HIGH * TS, z: T0.z, vx: 0, vy: 0, vz: 0, rx: 0, ry: 0, rz: 0, wx: 0, wz: 0, k: 1 }));
  let state = "up", sway = 0;
  r.tick((dt, t) => {
    sway = damp(sway, r.here && r.range(T0.x, T0.z) < 2 ? 1 : 0.35, 3, dt);
    for (const b of B) {
      const y0 = b.i * HIGH * TS;
      if (state === "up") { const w = sway * 0.012 * (b.i / N) ** 1.5 * b.i; tw.set(b.i, T0.x + w * Math.sin(t * 1.7), y0, T0.z + w * Math.cos(t * 1.3), 0, 0, 0, TS); continue; }
      if (state === "fall") {
        b.vy -= 11 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.rx += b.wx * dt; b.rz += b.wz * dt;
        const m = 0.5, lim = L - 0.45; if (Math.abs(b.x) > lim) { b.x = Math.sign(b.x) * lim; b.vx *= -0.4; } if (Math.abs(b.z) > lim) { b.z = Math.sign(b.z) * lim; b.vz *= -0.4; }
        const tilt = Math.max(Math.abs(Math.sin(b.rx)), Math.abs(Math.sin(b.rz))), floor = tilt * 0.16;
        if (b.y < floor) { b.y = floor; if (b.vy < -1.5) { r.sfx("thud", b.x, 0.2, b.z, { vol: Math.min(0.5, -b.vy * 0.07), rate: rand(1.3, 1.8) }); } b.vy = b.vy < -1.2 ? -b.vy * 0.32 : 0; b.vx *= m; b.vz *= m; b.wx *= 0.4; b.wz *= 0.4; }
        if (b.y < floor + 0.05) { const h = Math.PI / 2; b.rx = damp(b.rx, Math.round(b.rx / (2 * h)) * 2 * h, 9, dt); b.rz = damp(b.rz, Math.round(b.rz / (2 * h)) * 2 * h, 9, dt); const k = Math.exp(-5 * dt); b.vx *= k; b.vz *= k; }
      } else if (b.k < 1) { b.k = Math.min(1, b.k + dt * 2.4); const e = smooth(b.k), f = b.from; b.x = f.x + (T0.x - f.x) * e; b.z = f.z + (T0.z - f.z) * e; b.y = f.y + (y0 - f.y) * e + Math.sin(Math.PI * b.k) * 1.2 * (1 - b.i / N); b.rx = f.rx * (1 - e); b.rz = f.rz * (1 - e); b.ry = f.ry * (1 - e); if (b.k === 1) { r.sfx("brickclick", T0.x, y0, T0.z, { rate: 0.9 + b.i * 0.06 }); if (b.i === N - 1) { state = "up"; wall.off = false; } } }
      const up = Math.abs(Math.cos(b.rx) * Math.cos(b.rz)) > 0.5 && Math.cos(b.rx) * Math.cos(b.rz) < 0 ? HIGH * TS : 0; // on its head, it hangs from its feet
      tw.set(b.i, b.x, b.y + up, b.z, b.rx, b.ry, b.rz, TS);
    }
  });
  r.use({ x: T0.x, y: 1.3, z: T0.z, size: 0.7, label: "PUSH THE TOWER", when: () => state === "up", on: () => {
    state = "fall"; wall.off = true; const dx = T0.x - r.p.x, dz = T0.z - r.p.z, d = Math.hypot(dx, dz) || 1;
    for (const b of B) { const h = (b.i + 1) / N; b.x = T0.x; b.z = T0.z; b.y = b.i * HIGH * TS; b.rx = b.ry = b.rz = 0; b.vx = (dx / d) * h * 1.6 + rand(-1.5, 1.5) * h; b.vz = (dz / d) * h * 1.6 + rand(-1.5, 1.5) * h; b.vy = rand(0, 1.4); b.wx = rand(-4, 4) * h; b.wz = rand(-4, 4) * h; }
    r.sfx("whoosh", T0.x, 2, T0.z); r.burst("dust", T0.x, 0.3, T0.z, 14);
    r.after(1.6, () => r.msg(pick(["Timber! That took someone all morning.", "You have disrupted the org chart.", "It was a load-bearing tower. Emotionally."])));
    r.after(4.5, () => { state = "build"; B.forEach((b) => { b.k = 2; b.from = { ...b }; r.after(0.35 * b.i, () => { b.from = { ...b }; b.k = 0.001; r.sfx("whoosh", b.x, 0.3, b.z, { vol: 0.2, rate: 1.7 }); }); }); });
  } });

  // the Chief Brick Officer, at a desk that came with instructions
  const dx = 3.7, dz = -3.7, s = 0.78, top = 2 * HIGH * s;
  for (const [lx, col] of [[-0.62, "#1f6fd0"], [0.62, "#1f6fd0"]]) { r.prop("brick_2x2", dx + lx, dz, { s, color: col, hide: ["Studs"], keep: true, solid: false }); r.prop("brick_2x2", dx + lx, dz, { s, y: HIGH * s, color: "#f7c325", hide: ["Studs"], keep: true, solid: false }); }
  for (const lx of [-0.624, 0.624]) r.prop("brick_2x4", dx + lx, dz, { s: [s, s * 0.34, s], y: top, color: "#d7263d", keep: true, solid: false });
  r.solid(dx, dz, 2.5, 0.65, 1);
  const deskTop = top + HIGH * s * 0.34 + 0.02, mon = r.prop("monitor", dx - 0.35, dz + 0.05, { y: deskTop, ry: Math.PI, solid: false }); r.display(mon, "INSTRUCTIONS\n\nStep 1 of 4,812\n\nParts missing: 1", { color: "#ffe27a", bg: "#10233f", power: 0.9 });
  const boss = r.person(3, { x: dx + 0.15, z: dz - 0.85, ry: 0, pose: "idle" }); boss.title = "Chief Brick Officer";
  chatty(r, boss, ["We rebuilt the whole department. There was one piece left over. We don't talk about it.", "Our growth strategy? Stacking.", "Don't walk around barefoot. We lost a whole sales team that way.", "The coffee machine is somewhere in that heap. Start digging.", "Everything here is modular. Including my contract."]);
  // more of them, left where somebody got bored
  const pile = (x, z, list) => { let top = 0; list.forEach(([name, col, ry, ox = 0, oz = 0], i) => { r.prop(name, x + ox, z + oz, { y: i * HIGH, ry, color: col, solid: false, keep: true }); top = (i + 1) * HIGH; }); r.round(x, z, 0.62, top); };
  pile(-5.7, 1.9, [["brick_2x2", "#f07a1a", 0], ["brick_2x2", "#1f6fd0", 0], ["brick_2x2", "#f2f4f6", 0], ["brick_slope", "#d7263d", Math.PI / 2]]);
  pile(2.1, -5.7, [["brick_2x2", "#2e9b4f", 0], ["brick_2x2", "#f7c325", 0], ["brick_1x2", "#d7263d", 0, 0, -0.2]]);
  pile(-1.9, 5.5, [["brick_2x2", "#d7263d", 0.5], ["brick_2x2", "#f2f4f6", 0.5]]);
  for (const [name, x, z, y, a, col] of [["brick_slope", 5.6, -1.7, 0, Math.PI / 2, "#f07a1a"], ["brick_2x4", 5.7, -5.7, 0, Math.PI / 2, "#2e9b4f"], ["brick_2x2", 5.8, -5.9, HIGH, 0.3, "#f7c325"], ["brick_1x2", -1.7, -5.9, 0, 0.2, "#d7263d"], ["brick_2x4", 2.4, 5.8, 0, 0.1, "#1f6fd0"], ["brick_slope", 2.2, 5.75, HIGH, Math.PI + 0.1, "#f7c325"], ["brick_1x1", 5.6, 1.9, 0, 0.5, "#d7263d"], ["brick_2x4", 1.9, -2.1, 0, 0.9, "#f07a1a"]]) if (!r.blocksDoor(x, z, 0.5)) r.prop(name, x, z, { y, ry: a, color: col, solid: y < 0.1 });

  // small ones all over the floor. You know what happens next
  const loose = r.swarm("brick_2x2", crowd(r, 46), { colors: PRIMARY }), LS = 0.2;
  let hurt = 0;
  const step = (i, b) => { if (r.t < hurt || !r.game.player.moving) { if (Math.random() < 0.1) r.sfx("brickclick", b.x, 0.1, b.z, { vol: 0.3 }); return; } hurt = r.t + rand(9, 16); r.sfx("ow", r.p.x, 1.2, r.p.z); r.shove(-r.lookDir.x, -r.lookDir.z, 1.2); r.burst("star", r.p.x + r.lookDir.x * 0.5, 0.25, r.p.z + r.lookDir.z * 0.5, 8); r.msg(pick(["OW! You stepped on a brick.", "OW. Of course you found it with your foot.", "Brick: 1. Foot: 0.", "A pain known to parents everywhere."])); };
  new Loose(r, loose, { radius: 0.09, bounce: 0.25, roll: false, friction: 5, lift: 0.06, kick: 0.8, onKick: step }).scatter(0, 0.1);
  for (const q of loose.meshes) q.castShadow = true;
  const phys = loose.set; loose.set = (i, x, y, z, a, b, d, k) => phys(i, x, y, z, a, b, d, k * LS);

  r.onEnter((v) => { if (v === 1) r.after(1, () => rexSays("Mind the floor. The floor does not mind you.")); });
  r.sign("Warning: do not remove your shoes.", { w: 0.9, style: "caution", y: 1.7 }); r.sign("Some assembly required. Always.", { w: 0.75, y: 1.7 }); r.poster("Build", "Then lose one piece.");
});

// ---------- 34. The Blocky Room: half a meter is the smallest thing there is ----------
const CELL = 0.5;
// the tiles in assets/textures/blocky_world/blocks_albedo.png, in the order of tools/build_blocks.py
const TILES = ["grass", "grass_side", "dirt", "stone", "cobble", "log", "log_top", "leaves", "sand", "planks", "water", "clip", "bean", "gem", "path", "files", "crate_front", "crate", "lamp", "flower_red", "flower_blue", "blades", "bricks", "snow", "crack", "dark", "lava"];
// a little inside the tile, so no color comes from the next one
const tileUV = (name) => { const i = TILES.indexOf(name), a = 0.25 / 128, b = 0.25 / 64, u = (i % 8) / 8, v = 1 - (Math.floor(i / 8) + 1) / 4; return [u + a, v + b, u + 1 / 8 - a, v + 1 / 4 - b]; };
/** What a kind of block looks like: [top, side]. */
const LOOKS = { grass: ["grass", "grass_side"], log: ["log_top", "log"], snow: ["snow", "snow"], files: ["planks", "files"], crate: ["crate", "crate_front"] };
const SIDES = [ // normal, then the corners of a unit cube, counterclockwise from the lower left
  [[0, 1, 0], [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]]], [[0, -1, 0], [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]]],
  [[0, 0, 1], [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]]], [[0, 0, -1], [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]]],
  [[1, 0, 0], [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]]], [[-1, 0, 0], [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]]],
];
let atlas;
function blockTexture() {
  if (atlas) return atlas;
  atlas = new THREE.TextureLoader().load(new URL("../../assets/textures/blocky_world/blocks_albedo.png", import.meta.url).href);
  atlas.colorSpace = THREE.SRGBColorSpace; atlas.magFilter = atlas.minFilter = THREE.NearestFilter; atlas.generateMipmaps = false;
  return atlas;
}
/** One block on its own, with its middle at the origin. */
function cube(top, side = top, s = CELL) {
  const F = new Faces(), w = rgb("#ffffff");
  for (const [n, q] of SIDES) { const [a, b, c, d] = tileUV(n[1] ? top : side); F.add(q.map((p) => p.map((v) => (v - 0.5) * s)), n, w, [[a, b], [c, b], [c, d], [a, d]]); }
  return F.geometry();
}

const blocky_room = G((r) => {
  const rng = r.rng, NX = Math.round(r.W / CELL), NZ = Math.round(r.D / CELL), NY = Math.round(r.H / CELL);
  r.look({ floor: { color: "#5f9a3a" }, wall: { color: "#9fd0fb" }, skirt: null, ceil: { color: "#7ab6f2" } });
  r.mood = { ...r.mood, ambient: 0.62, color: "#eaf5ff", env: 0.5, key: 1.5, keyColor: "#fff2cf", fog: 0.004, fogColor: "#9fcdf5" };
  for (const [x, z, p] of [[-3.2, 3.2, 1.25], [3.2, 3.2, 0.95], [-3.2, -3.2, 0.95], [2, -1.5, 0.9]]) r.lamp(x, r.H - 0.4, z, { color: "#fff3d6", power: p, reach: 9 });
  const tex = blockTexture(), solidMat = r.own(new THREE.MeshStandardMaterial({ map: tex, vertexColors: true, roughness: 1 })), leafMat = r.own(new THREE.MeshStandardMaterial({ map: tex, vertexColors: true, roughness: 1, alphaTest: 0.5 }));

  // ---- the land ----
  const V = new Map(), ground = [], K = (i, k, j) => i + 64 * (j + 64 * k);
  const inside = (i, j) => i >= 0 && j >= 0 && i < NX && j < NZ;
  const set = (i, k, j, t) => { if (inside(i, j) && k >= 0 && k < NY) V.set(K(i, k, j), t); };
  const get = (i, k, j) => (k < 0 || !inside(i, j) ? "edge" : V.get(K(i, k, j)));
  const lane = (i, j) => (i > 10 && i < 15) || (j > 10 && j < 15); // from door to door, always free
  const rough = Array.from({ length: NX * NZ }, () => rng.range(-0.55, 0.55)), wob = (i, j) => (rough[j * NX + i] + rough[j * NX + Math.max(0, i - 1)] + rough[Math.max(0, j - 1) * NX + i]) / 2;
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
    ground[j * NX + i] = Math.abs(i - 12.5) < 1 || Math.abs(j - 12.5) < 1 ? "path" : "grass";
    if (lane(i, j)) continue;
    if (i > 14 && j < 11) { // the mountain
      const d = Math.hypot(25.5 - i, j + 0.5), h = clamp(Math.round(10.6 - d * 1.22 + wob(i, j)), 0, 9);
      for (let k = 0; k < h; k++) set(i, k, j, h > 7 && k === h - 1 ? "snow" : h < 3 ? (k === h - 1 ? "grass" : "dirt") : "stone");
    } else if (i < 11 && j < 11) { // a green hill
      const h = clamp(Math.round(4.6 - Math.hypot(i + 0.5, j + 0.5) * 0.66 + wob(i, j)), 0, 4);
      for (let k = 0; k < h; k++) set(i, k, j, k === h - 1 ? "grass" : "dirt");
    } else if (i > 14 && j > 14) { // the pond
      const d = Math.hypot((i - 19.6) / 3.9, (j - 19.4) / 3.2); if (d < 1) ground[j * NX + i] = "water"; else if (d < 1.42) ground[j * NX + i] = "sand";
    }
  }
  // a mine in the mountain, tall enough to walk into
  for (let j = 0; j < 7; j++) for (const [i, h] of [[16, 1.6], [17, 3.4]]) for (let k = 0, top = Math.round(h + wob(i, j) - (j > 4 ? 0.8 : 0)); k < top; k++) set(i, k, j, k === top - 1 && top < 3 ? "grass" : top < 3 ? "dirt" : "stone");
  for (let j = 0; j < 7; j++) for (let i = 18; i < 23; i++) for (let k = 0; k < (j < 5 ? 6 : 5); k++) if (!get(i, k, j)) set(i, k, j, "stone");
  for (let j = 2; j < 11; j++) for (let i = 19; i < 22; i++) { for (let k = 0; k < 4; k++) V.delete(K(i, k, j)); ground[j * NX + i] = "cobble"; }
  for (let k = 0; k < 4; k++) { set(18, k, 6, "log"); set(22, k, 6, "log"); }
  for (let i = 18; i < 23; i++) { set(i, 4, 6, "planks"); set(i, 5, 6, undefined); } set(20, 4, 4, "lamp");
  r.lamp(3.75, 1.7, -4, { color: "#ffcf7a", power: 0.55, reach: 4 });
  // trees
  const tree = (i, j, y, h) => {
    for (let k = 0; k < h; k++) set(i, y + k, j, "log");
    for (let k = h - 2; k <= h + 1; k++) { const w = k < h ? 2 : 1; for (let a = -w; a <= w; a++) for (let b = -w; b <= w; b++) { if ((a || b || k >= h) && !(Math.abs(a) === w && Math.abs(b) === w && (k === h + 1 || rng.chance(0.5))) && !get(i + a, y + k, j + b)) set(i + a, y + k, j + b, "leaves"); } }
  };
  tree(4, 20, 0, 6); tree(8, 23, 0, 6); tree(23, 23, 0, 6); tree(2, 2, 4, 3);
  // a workshop corner: crates, a shelf of files, a lamp on a post
  set(0, 0, 25, "crate"); set(1, 0, 25, "crate"); set(0, 1, 25, "crate"); set(0, 0, 24, "files"); set(0, 1, 24, "files"); set(0, 0, 23, "planks");
  for (const [i, j] of [[10, 10], [15, 15]]) { set(i, 0, j, "log"); set(i, 1, j, "log"); set(i, 2, j, "log"); set(i, 3, j, "lamp"); }

  // blocks you can mine: in the rock, with at least one side in the open
  const finds = { clip: ["1 paperclip. Only 63 more and you'll have a stack.", ["#cfd6df", "#8b8f96"]], bean: ["1 coffee bean. The deeper the mine, the darker the roast.", ["#4a2c18", "#8b8f96"]], gem: ["a shiny thing! It's a push pin. They're all push pins.", ["#2fc4b0", "#8b8f96"]] };
  const spots = [];
  for (let j = 0; j < 11; j++) for (let i = 15; i < NX; i++) for (let k = 0; k < 4; k++) if (get(i, k, j) === "stone") {
    const open = [[0, 1], [-1, 0], [1, 0], [0, -1]].find(([a, b]) => !get(i + a, k, j + b)); if (open) spots.push({ i, k, j, open });
  }
  const mined = [];
  for (const s of [...rng.shuffle(spots.filter((q) => q.i > 18 && q.i < 22)).slice(0, 4), ...rng.shuffle(spots)]) { if (mined.length >= 11) break; if (mined.some((m) => Math.abs(m.i - s.i) + Math.abs(m.j - s.j) + Math.abs(m.k - s.k) < 2)) continue; s.kind = ["clip", "bean", "gem"][mined.length % 3]; mined.push(s); }
  for (const s of mined) V.set(K(s.i, s.k, s.j), "ore");

  // ---- one mesh for all of it, without the faces nobody can see, and with darker corners ----
  const F = new Faces(), water = new Faces(), AO = [0.42, 0.62, 0.82, 1], blocks = (i, k, j) => { const t = get(i, k, j); return !!t && t !== "ore" && t !== "edge"; };
  const X = (i) => i * CELL - r.hw, Z = (j) => j * CELL - r.hd;
  const face = (i, k, j, [n, q], tile) => {
    const [a, b, c, d] = tileUV(tile), base = tile === "leaves" ? 0.95 : 1;
    const shade = q.map((p) => { // how many of the three blocks around this corner are there?
      const o = p.map((v, x) => (n[x] ? 0 : v ? 1 : -1)), ax = [0, 1, 2].filter((x) => !n[x]), one = [...n], two = [...n], both = [...n];
      one[ax[0]] += o[ax[0]]; two[ax[1]] += o[ax[1]]; both[ax[0]] += o[ax[0]]; both[ax[1]] += o[ax[1]];
      const [s1, s2, s3] = [one, two, both].map((e) => (blocks(i + e[0], k + e[1], j + e[2]) ? 1 : 0));
      const v = AO[s1 && s2 ? 0 : 3 - s1 - s2 - s3] * base; return new THREE.Color(v, v, v);
    });
    const pts = q.map((p) => [X(i + p[0]), (k + p[1]) * CELL + (k < 0 ? 0.004 : 0), Z(j + p[2])]), uv = [[a, b], [c, b], [c, d], [a, d]];
    // cut the square along the brighter diagonal, or the corners get a crooked shadow
    const flip = shade[0].r + shade[2].r < shade[1].r + shade[3].r, turn = (l) => (flip ? [l[1], l[2], l[3], l[0]] : l);
    F.add(turn(pts), n, turn(shade), turn(uv));
  };
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
    if (!blocks(i, 0, j)) { const g = ground[j * NX + i]; if (g === "water") water.add(SIDES[0][1].map((p) => [X(i + p[0]), 0.006, Z(j + p[2])]), [0, 1, 0], rgb("#ffffff"), SIDES[0][1].map((p) => [i + p[0], j - p[2]])); else face(i, -1, j, SIDES[0], g); }
    for (let k = 0; k < NY; k++) {
      const t = get(i, k, j); if (!t || t === "ore") continue;
      for (const s of SIDES) { const [n] = s, o = get(i + n[0], k + n[1], j + n[2]); if ((o && o !== "ore") || (n[1] > 0 && k === NY - 1)) continue; const l = LOOKS[t] || [t, t]; face(i, k, j, s, n[1] > 0 ? l[0] : n[1] < 0 && t === "grass" ? "dirt" : n[1] < 0 ? l[0] : l[1]); }
    }
  }
  r.mesh(F.geometry(), 0, 0, 0, solidMat);
  // flowers and grass: two crossed pictures, each drawn from both sides so neither side is dark
  const plants = new Faces();
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
    let k = 0; while (get(i, k, j) && k < NY) k++;
    const base = k ? get(i, k - 1, j) : ground[j * NX + i]; if (base !== "grass" || lane(i, j) || !rng.chance(0.3)) continue;
    const [a, b, c, d] = tileUV(rng.chance(0.62) ? "blades" : rng.pick(["flower_red", "flower_blue"])), x = X(i + 0.5), z = Z(j + 0.5), y = k * CELL, h = 0.21;
    for (const [dx, dz] of [[h, h], [h, -h], [-h, -h], [-h, h]]) plants.add([[x - dx, y, z - dz], [x + dx, y, z + dz], [x + dx, y + CELL * 0.9, z + dz], [x - dx, y + CELL * 0.9, z - dz]], [0, 1, 0], rgb("#ffffff"), [[a, b], [c, b], [c, d], [a, d]]);
  }
  r.mesh(plants.geometry(), 0, 0, 0, leafMat, false);
  // you can't walk through blocks: join the columns into a few boxes
  const tall = Array.from({ length: NX * NZ }, (_, n) => { const i = n % NX, j = Math.floor(n / NX); let h = 0; for (let k = 0; k < 4; k++) if (get(i, k, j)) h = k + 1; return h; });
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
    const h = tall[j * NX + i]; if (!h) continue;
    let w = 1, d = 1; while (i + w < NX && tall[j * NX + i + w] === h) w++;
    for (; j + d < NZ; d++) { let ok = true; for (let a = 0; a < w; a++) if (tall[(j + d) * NX + i + a] !== h) ok = false; if (!ok) break; }
    for (let b = 0; b < d; b++) for (let a = 0; a < w; a++) tall[(j + b) * NX + i + a] = 0;
    r.solid(X(i + w / 2), Z(j + d / 2), w * CELL, d * CELL, h === 4 ? r.H : h * CELL, { extra: { noBlob: true } });
  }
  // the pond moves one pixel at a time
  const px = new Uint8Array(16 * 16 * 4); for (let n = 0; n < 256; n++) { const y = n >> 4, x = n & 15, lite = (y === 3 && x > 2 && x < 9) || (y === 9 && x > 8 && x < 14) || (y === 13 && x > 0 && x < 5), c = lite ? [127, 184, 242] : pick([[63, 134, 216], [59, 128, 209], [68, 140, 223]]); px.set([...c, 255], n * 4); }
  const wet = r.own(new THREE.DataTexture(px, 16, 16)); wet.colorSpace = THREE.SRGBColorSpace; wet.wrapS = wet.wrapT = THREE.RepeatWrapping; wet.magFilter = wet.minFilter = THREE.NearestFilter; wet.needsUpdate = true;
  r.mesh(water.geometry(), 0, 0, 0, r.own(new THREE.MeshStandardMaterial({ map: wet, vertexColors: true, roughness: 0.25 })), false);
  const inPond = (x, z) => ground[Math.floor((z + r.hd) / CELL) * NX + Math.floor((x + r.hw) / CELL)] === "water";
  let drip = 0;
  r.tick((dt, t) => { wet.offset.set(Math.floor(t * 3) / 16, Math.floor(t * 1.3) / 16); if (r.here && r.game.player.moving && t > drip && inPond(r.p.x, r.p.z)) { drip = t + 0.45; r.sfx("splash", r.p.x, 0, r.p.z, { vol: 0.3 }); r.burst("water", r.p.x, 0.1, r.p.z, 8); } });

  // ---- the sky: a painted wall, as everything outside always is ----
  const sky = new Faces(), low = rgb("#a4dcff", 0.95), mid = rgb("#4aa4f8", 0.95), cloud = rgb("#f4f9ff", 0.95), far = [rgb("#5fae6a", 0.75), rgb("#84c795", 0.82)];
  for (const wall of ["N", "S", "E", "W"]) {
    let a = 2, b = 3; const puffs = Array.from({ length: 5 }, () => [rng.int(-13, 9), rng.int(6, 8), rng.int(3, 6)]);
    for (let u = -NX / 2; u < NX / 2; u++) {
      if (rng.chance(0.5)) a = clamp(a + rng.pick([-1, 1]), 1, 3); if (rng.chance(0.4)) b = clamp(b + rng.pick([-1, 1]), 2, 5);
      for (let k = 0; k < NY; k++) { const c = k < a ? far[0] : k < b ? far[1] : puffs.some(([x, y, w]) => (k === y && u >= x && u < x + w) || (k === y + 1 && u > x && u < x + w - 1)) ? cloud : low.clone().lerp(mid, clamp((k - 2) / 7)); for (const q of besideDoors(r, wall, u * CELL, (u + 1) * CELL, k * CELL, (k + 1) * CELL)) sky.onWall(r, wall, ...q, 0.004, c); }
    }
  }
  const y = r.H - 0.004; sky.add([[-r.hw, y, -r.hd], [r.hw, y, -r.hd], [r.hw, y, r.hd], [-r.hw, y, r.hd]], [0, -1, 0], mid);
  const painted = new THREE.Mesh(sky.geometry(), r.own(new THREE.MeshBasicMaterial({ vertexColors: true }))); r.add(painted);
  for (const [s, hex, p, d] of [[1.7, "#fff0b8", 0.95, 0.012], [1.2, "#ffe27a", 1.15, 0.018]]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(s, s), glow(hex, p)); m.rotation.x = Math.PI / 2; m.position.set(-3.5, r.H - d, 1.8); r.add(m); }
  const fluff = [];
  for (const [x, z, w, d] of [[-1.5, -2.4, 2.5, 1.5], [-0.8, -3.4, 1.5, 0.5], [2.6, 1.6, 2, 1], [3.2, 2.35, 2, 0.5], [0.6, 4.6, 2.5, 1]]) fluff.push(at(boxGeo(w, 0.28, d, "#f2f6fb", "paper"), x, r.H - 0.42, z));
  const clouds = r.mesh(mergeGeo(fluff), 0, 0, 0, materials.solid, false); fluff.forEach((g) => g.dispose());
  r.tick((dt, t) => { clouds.position.x = Math.round(Math.sin(t * 0.05) * 16) / 16; });

  // ---- mining: three hits, and it grows back ----
  const crack = r.mesh(cube("crack", "crack", CELL * 1.012), 0, -5, 0, r.own(new THREE.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: 0.4, polygonOffset: true, polygonOffsetFactor: -1 })), false);
  let total = 0;
  const oreGeo = {}; for (const k of Object.keys(finds)) oreGeo[k] = cube(k);
  for (const s of mined) {
    const x = X(s.i + 0.5), h = (s.k + 0.5) * CELL, z = Z(s.j + 0.5), [ox, oz] = s.open, m = r.mesh(oreGeo[s.kind], x, h, z, solidMat);
    let hits = 0, gone = false;
    r.use({ x: x + ox * 0.27, y: h, z: z + oz * 0.27, size: 0.3, label: "MINE", when: () => !gone, on: () => {
      hits++; r.sfx("dig", x, h, z, { rate: 0.9 + hits * 0.1 }); r.burst("scrap", x + ox * 0.3, h, z + oz * 0.3, 7, { colors: finds[s.kind][1], speed: [0.8, 2], size: [0.03, 0.07] });
      crack.position.set(x, h, z); crack.scale.setScalar(1); m.scale.setScalar(0.96); r.after(0.08, () => m.scale.setScalar(1));
      if (hits < 3) return;
      gone = true; hits = 0; total++; m.visible = false; crack.position.y = -5; r.sfx("pop", x, h, z); r.sfx("coin", x, h, z, { vol: 0.5 }); r.burst("scrap", x, h, z, 22, { colors: finds[s.kind][1], size: [0.05, 0.11] });
      r.msg(total === 5 ? "5 blocks mined. You've been promoted to Head of Digging. The pay is dirt." : `You mined ${finds[s.kind][0]}`);
      r.after(25, () => { gone = false; m.visible = true; over(r, 0.3, (k) => m.scale.setScalar(Math.max(0.01, k))); });
    } });
  }
  for (const [i, k, j, side] of [[1, 0, 25, -1]]) r.use({ x: X(i + 0.5), y: 0.35, z: Z(j + 0.5) + side * 0.25, size: 0.4, label: "OPEN CRATE", on: () => { r.sfx("creak", X(i), 0.4, Z(j)); r.msg(pick(["Inside: 64 staplers, stacked in one slot.", "Inside: a smaller crate. Inside that: a memo about crate safety.", "Empty, except for a feeling of being watched by a duck."])); } });

  // ---- who lives here ----
  const duck = Array.from({ length: Math.max(2, Math.round(4 * r.quality.crowd)) }, (_, i) => { const p = i < 2 ? { x: 2.9 + i * 0.8, z: 3 } : r.freePoint(0.35), h = r.rig("block_duck", p.x, p.z, { solid: false, s: rand(0.85, 1.1) }); return { h, x: p.x, z: p.z, ry: rand(0, 6.28), to: p, rest: rand(0, 2), sp: 0, flap: 0, seed: rand(0, 6) }; });
  r.tick((dt, t) => {
    for (const d of duck) {
      const P = d.h.parts, dp = r.here ? r.range(d.x, d.z) : 99; d.rest -= dt; d.flap = Math.max(0, d.flap - dt);
      if (dp < 0.9 && d.flap <= 0) { d.flap = 1.1; d.rest = 0; const a = Math.atan2(d.x - r.p.x, d.z - r.p.z); d.to = { x: clamp(d.x + Math.sin(a) * 2.5, -6, 6), z: clamp(d.z + Math.cos(a) * 2.5, -6, 6) }; r.sfx("quack", d.x, 0.4, d.z, { vol: 0.5 }); }
      const far = Math.hypot(d.to.x - d.x, d.to.z - d.z), go = d.rest <= 0 && far > 0.15; d.sp = damp(d.sp, go ? (d.flap > 0 ? 2.2 : 0.7) : 0, 6, dt);
      if (d.rest <= 0 && !go) { d.rest = rand(1, 4); d.to = r.freePoint(0.4); }
      if (go) d.ry = dampAngle(d.ry, Math.atan2(d.to.x - d.x, d.to.z - d.z), 5, dt);
      const nx = d.x + Math.sin(d.ry) * d.sp * dt, nz = d.z + Math.cos(d.ry) * d.sp * dt; if (r.free(nx, nz, 0.25)) { d.x = nx; d.z = nz; } else if (go) { d.to = r.freePoint(0.4); d.ry += dt * 3; }
      const swim = inPond(d.x, d.z), w = Math.sin(t * 13 + d.seed) * Math.min(1, d.sp * 1.4) * 0.7;
      d.h.obj.position.set(d.x, swim ? -0.14 + 0.015 * Math.sin(t * 2 + d.seed) : d.flap > 0 ? Math.abs(Math.sin(t * 11)) * 0.12 : 0, d.z); d.h.obj.rotation.y = d.ry;
      P.LegL.rotation.x = w; P.LegR.rotation.x = -w; P.Head.rotation.set(d.rest > 0 ? 0.25 * Math.max(0, Math.sin(t * 1.3 + d.seed)) : 0, d.rest > 0 ? Math.round(Math.sin(t * 0.8 + d.seed) * 1.4) * 0.5 : 0, 0);
      const f = d.flap > 0 ? 0.6 + 0.6 * Math.sin(t * 34) : 0; P.WingL.rotation.z = f; P.WingR.rotation.z = -f;
    }
  });
  const bx = -2.7, bz = 2.4, boss = r.rig("block_boss", bx, bz, { s: 0.93, solid: false }), BP = boss.parts; r.round(bx, bz, 0.32, 1.9);
  let head = 0, wave = 0, talk = 0;
  const speak = (s) => { talk = clamp(s.length * 0.06, 1.2, 6); r.say(null, s, { name: "Blocky Bob, Middle Management", voice: "robot", pitch: 0.8 }); };
  r.tick((dt, t) => {
    wave = Math.max(0, wave - dt); talk = Math.max(0, talk - dt); const to = r.here ? Math.atan2(r.p.x - bx, r.p.z - bz) : 0.6;
    boss.obj.rotation.y = dampAngle(boss.obj.rotation.y, to, 2, dt); head = damp(head, clamp(wrap(to - boss.obj.rotation.y), -0.9, 0.9), 8, dt);
    BP.Head.rotation.set(talk > 0 ? 0.08 * Math.sin(t * 12) : 0.04 * Math.sin(t), head, 0); BP.ArmL.rotation.set(0.07 * Math.sin(t * 1.4), 0, 0.05); BP.ArmR.rotation.set(wave > 0 ? -2.7 : -0.07 * Math.sin(t * 1.4), 0, wave > 0 ? 0.35 * Math.sin(t * 9) : -0.05);
  });
  r.use({ x: bx, y: 1.45, z: bz, size: 0.45, label: "TALK", on: () => { wave = 1.2; speak(pick(["Think outside the box? Friend, there is nothing outside the box.", "I tried to do a circle back meeting. It came out square.", "I built this office in one night. Then a goat ate the stairs.", "We work in blocks. Time blocks. Dirt blocks. Mostly dirt.", "My wellness coach told me to round my edges. I had her replaced by a tree."])); } });
  r.onEnter((v) => { if (v === 1) r.after(1, () => { wave = 1.6; speak("Welcome to the outdoors! We made it indoors."); }); });
  r.sign("Dig responsibly. The hole policy is on the back.", { w: 0.85, y: 1.6 }); r.poster("Square", "Be there.");
});

export default { cheese_room, blocky_room, brick_room };
