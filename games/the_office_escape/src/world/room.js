/*
 * A room: its own flat space with the origin on the floor in the middle, +x to the east and
 * +z to the south. Room code (src/rooms/) fills it through the methods below; finish()
 * then packs the furniture into instanced meshes, bakes the light and hides the items.
 *
 *   r.prop(name, x, z, {...})     furniture that never changes shape (cheap, instanced)
 *   r.rig(name, x, z, {...})      a model with moving parts: handle.parts.Lid
 *   r.swarm(name, n, {...})       many copies that move every frame
 *   r.actor(kind, {...})          a character (actors/actor.js)
 *   r.lamp / r.panels             light
 *   r.sign / r.poster / r.screen  writing
 *   r.mockElevator(wall, u)       call this for an elevator that is scenery, so nothing hangs on it
 *   r.use({...})                  something the player can interact with
 *   r.tick / r.after / r.every    time, which only passes while the room is awake
 *   r.state                       saved with the run
 */
import * as THREE from "three";
import { TEMPLATES } from "../data/templates.js";
import { slotsOf } from "./generator.js";
import { DOOR, ELEVATOR_DOOR } from "../config.js";
import { merged, instantiate, model } from "../core/assets.js";
import { materials, glow } from "../core/materials.js";
import { signTexture, posterTexture, screenTexture, panel, SIGN_KINDS } from "../core/signs.js";
import { buildShell } from "./shell.js";
import { box, circle, isFree, resolve, groundUnder } from "./collision.js";
import { Actor, CAST, ROBOTS } from "../actors/actor.js";
import { SIGNS } from "../data/messages.js";
import { PAD, hasPad } from "./doors.js";
import { SURPRISES, surprise } from "../rooms/surprises.js";
import { placeItems } from "./items.js";
import { clamp, rand } from "../core/util.js";

/** The slot of each model that can have its own color per copy. */
const MAIN_SLOT = { balloon: "Balloon", duck: "Duck", chair_office: "Seat", chair_plain: "Seat", couch: "Seat", armchair: "Seat", partition: "Panel", filing_cabinet: "Cabinet", vending_machine: "Body", mug: "Mug", plant: "Pot", plant_small: "Pot", toilet: "Porcelain", lamp: "Lamp", poop: "Swirl", ice_crystal: "Ice", inflatable_chair: "Vinyl", inflatable_flamingo: "Vinyl", keycard: "Card", arcade_cabinet: "Cabinet", bunny_v2: "Fur", mouse: "Fur", oil_can: "Can", charging_station: "Shell", cheese_wedge: "Cheese", cheese_block: "Cheese", cheese_wheel: "Wax", brick_2x4: "Brick", brick_2x2: "Brick", brick_1x2: "Brick", brick_1x1: "Brick", brick_slope: "Brick", roach: "Shell", roach_fan: "Shell" };
/** Models players walk through or over. */
const SOFT = new Set(["oil_can", "bug_spray", "pizza_box", "ring_bell", "floor_mat", "banana", "paper_stack", "mug", "keyboard", "stapler", "paperclip", "badge", "document", "keycard", "light_panel", "coffer", "tick_clock", "wall_clock", "portrait", "duct", "vent", "window", "wall_panel", "slat_panel", "keypad", "card_reader", "balloon", "disco_ball", "paper_plane", "whiteboard", "elevator_panel", "lamp", "dumbbells", "trash_bin", "toy_train"]);
const TOPS = new Set(["desk", "desk_exec", "desk_retro", "conference_table", "round_table", "kitchen_counter", "filing_cabinet", "reception_desk"]);
const ROUND = new Set(["plant", "round_table", "chair_office", "cake", "trophy", "snowman", "duck", "poop"]);
const NO_SHADOW = new Set(["light_panel", "coffer", "wall_panel", "slat_panel", "floor_mat", "duct", "window"]);

const WALL_NORMAL = { N: [0, 1], S: [0, -1], W: [1, 0], E: [-1, 0] };
const V = new THREE.Vector3(), Q = new THREE.Quaternion(), E3 = new THREE.Euler(0, 0, 0, "YXZ"), S3 = new THREE.Vector3(), M = new THREE.Matrix4(), C = new THREE.Color();
const compose = (x, y, z, rx, ry, rz, s) => M.compose(V.set(x, y, z), Q.setFromEuler(E3.set(rx, ry, rz)), Array.isArray(s) ? S3.set(...s) : S3.setScalar(s));

export class Room {
  constructor(world, node, def) {
    this.world = world; this.game = world.game; this.node = node; this.def = def;
    this.tpl = TEMPLATES[node.tpl];
    [this.W, this.D, this.H] = this.tpl.size;
    this.hw = this.W / 2; this.hd = this.D / 2;
    this.rng = world.rng.fork(`room${node.id}`);
    this.state = world.roomState(node.id);
    this.quality = world.quality;
    this.group = new THREE.Group();
    this.group.visible = false;
    this.props = []; this.colliders = []; this.lamps = []; this.uses = []; this.ticks = []; this.timers = [];
    this.actors = []; this.swarms = []; this.loops = []; this.owned = []; this.tops = []; this.claims = []; this.mocks = [];
    this.enters = []; this.leaves = []; this.renders = []; this.glows = [];
    this.level = 1; this.t = 0;
    this.p = { x: 0, y: 0, z: 0 }; this.lookDir = { x: 0, y: 0, z: -1 };
    this.plan = [[-this.hw, -this.hd, this.hw, this.hd]];
    this.shellSpec = { floor: { tex: "carpet", color: "#6f7a86" }, wall: { tex: "plaster", color: "#e9e4d8" }, ceil: { tex: "ceiling", color: "#f3f2ec" }, skirt: "#3b3f46" };
    this.mood = { ambient: 0.5, color: "#ffffff", env: 0.5, key: 1.1, keyColor: "#fff6e8", fog: 0.004, fogColor: "#20242c", exposure: 1 };
    this.doors = slotsOf(node).map((slot, i) => this.doorPose(slot, i)).filter((d) => d.edge || node.tpl === "elevator");
  }

  // ---------- layout ----------
  doorPose([wall, u, y = 0], slot) {
    const [nx, nz] = WALL_NORMAL[wall];
    const onX = wall === "N" || wall === "S";
    const at = wall === "N" ? -this.hd : wall === "S" ? this.hd : wall === "W" ? -this.hw : this.hw;
    const id = this.node.doors[slot];
    const edge = id >= 0 ? this.world.data.edges[id] : null;
    const lift = edge?.kind === "elevator" || this.node.tpl === "elevator";
    const size = lift ? ELEVATOR_DOOR : DOOR;
    const d = { slot, wall, u, y, nx, nz, x: onX ? u : at, z: onX ? at : u, axis: onX ? "x" : "z", at, w: size.w, h: size.h, yaw: Math.atan2(nx, nz), edge, lift };
    d.half = (lift ? size.frame : size.w) / 2; // nothing hangs closer to the middle than this
    if (hasPad(this.world.data, edge, this.node.id)) d.pad = u + PAD.at(d) * (nz - nx); // on the right of the door, seen from this room
    return d;
  }
  /** An elevator that is only scenery and leads nowhere. Signs and posters keep off it, like off a real one. */
  mockElevator(wall, u, y = 0) { this.mocks.push({ wall, u, y, half: ELEVATOR_DOOR.frame / 2 }); }
  /** Is this spot on a wall, in meters along it, at a door that exists in this run, or at its card reader? */
  nearDoor(wall, u, margin = 0.9, y = 1) {
    return [...this.doors, ...this.mocks].some((d) => d.wall === wall && Math.abs(d.y + 1 - y) < 2 && (Math.abs(d.u - u) < d.half + margin || (d.pad !== undefined && Math.abs(d.pad - u) < PAD.half + margin)));
  }
  /** Does a circle on the floor block a door that is used in this run? */
  blocksDoor(x, z, r) {
    return this.doors.some((d) => {
      const dx = x - d.x, dz = z - d.z;
      const out = dx * d.nx + dz * d.nz, side = Math.abs(dx * d.nz - dz * d.nx);
      return out < DOOR.clearDepth + r && side < DOOR.clearWidth / 2 + r;
    });
  }
  look(spec) { Object.assign(this.shellSpec, spec); }
  wallPoint(wall, u, off = 0) {
    const [nx, nz] = WALL_NORMAL[wall];
    const at = wall === "N" ? -this.hd : wall === "S" ? this.hd : wall === "W" ? -this.hw : this.hw;
    return { x: (nx ? at : u) + nx * off, z: (nz ? at : u) + nz * off, ry: Math.atan2(nx, nz) };
  }
  span(wall) { return wall === "N" || wall === "S" ? this.W : this.D; }

  // ---------- models ----------
  prop(name, x, z, o = {}) {
    const p = { name, x, y: o.y || 0, z, ry: o.ry || 0, rx: o.rx || 0, rz: o.rz || 0, s: o.s || 1, o, room: this, box: model(name).box };
    this.props.push(p);
    if (o.solid ?? (!SOFT.has(name) && p.y < 1.2)) p.body = this.solidFor(p, o);
    if (o.top !== false && TOPS.has(name)) this.tops.push(p);
    return p;
  }
  solidFor(p, o = {}) {
    const b = p.box, s = Array.isArray(p.s) ? p.s : [p.s, p.s, p.s];
    const cx = ((b.min.x + b.max.x) / 2) * s[0], cz = ((b.min.z + b.max.z) / 2) * s[2];
    const c = Math.cos(p.ry), n = Math.sin(p.ry);
    const x = p.x + cx * c + cz * n, z = p.z - cx * n + cz * c;
    const w = (b.max.x - b.min.x) * s[0], d = (b.max.z - b.min.z) * s[2];
    const opts = { rot: p.ry, y0: p.y + b.min.y * s[1], y1: p.y + b.max.y * s[1], extra: { prop: p } };
    const body = ROUND.has(p.name) ? circle(x, z, (Math.min(w, d) / 2) * (o.fat || 0.85), opts) : box(x, z, w, d, opts);
    this.colliders.push(body);
    return body;
  }
  /** A model with moving parts, as a three.js object. */
  rig(name, x, z, o = {}) {
    const obj = instantiate(name, { colors: o.colors, hide: o.hide, material: o.material });
    obj.position.set(x, o.y || 0, z); obj.rotation.set(o.rx || 0, o.ry || 0, o.rz || 0, "YXZ"); obj.scale.setScalar(o.s || 1);
    this.group.add(obj);
    const h = { name, obj, parts: obj.userData.parts, x, z, y: o.y || 0, ry: o.ry || 0, s: o.s || 1, box: model(name).box, room: this };
    if (o.solid ?? !SOFT.has(name)) h.body = this.solidFor(h, o);
    return h;
  }
  /** Copies that move every frame: s.set(i, x, y, z, rx, ry, rz, scale). */
  swarm(name, count, o = {}) {
    const slot = MAIN_SLOT[name];
    const geos = typeof name === "string" ? merged(name, { slot, colors: o.slots, hide: o.hide, only: o.only }) : { solid: name };
    const meshes = Object.entries(geos).map(([k, g]) => {
      const m = new THREE.InstancedMesh(g, o.material || materials[k], count);
      m.frustumCulled = false; m.castShadow = o.shadow ?? k === "solid"; m.receiveShadow = true;
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      this.group.add(m);
      return m;
    });
    const s = {
      count, meshes, live: o.live !== false,
      color: (i, c) => { for (const m of meshes) m.setColorAt(i, C.set(c)); },
      set: (i, x, y, z, rx = 0, ry = 0, rz = 0, k = 1) => { compose(x, y, z, rx, ry, rz, k); for (const m of meshes) m.setMatrixAt(i, M); },
      hide: (i) => { M.makeScale(0, 0, 0); for (const m of meshes) m.setMatrixAt(i, M); },
      done: () => { for (const m of meshes) m.instanceMatrix.needsUpdate = true; },
    };
    if (o.colors) for (let i = 0; i < count; i++) s.color(i, o.colors[i % o.colors.length]);
    this.swarms.push(s);
    return s;
  }
  actor(kind, o = {}) { const a = new Actor(this, kind, o); this.actors.push(a); return a; }
  /** An employee from the cast. */
  person(i, o = {}) { return this.actor("employee", { look: CAST[i % CAST.length], ...o }); }
  /** A robot from the robot cast. It takes the same poses as an employee. */
  robot(i, o = {}) { return this.actor("office_robot", { look: ROBOTS[i % ROBOTS.length], ...o }); }
  add(obj) { this.group.add(obj); return obj; }
  mesh(geo, x = 0, y = 0, z = 0, mat = materials.solid, shadow = true) {
    const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = shadow; m.receiveShadow = true; this.group.add(m); return m;
  }
  solid(x, z, w, d, h = 3, o = {}) { const b = box(x, z, w, d, { y1: h, ...o }); this.colliders.push(b); return b; }
  round(x, z, r, h = 3, o = {}) { const b = circle(x, z, r, { y1: h, ...o }); this.colliders.push(b); return b; }

  // ---------- light ----------
  /** power 1 is a normal ceiling lamp. live: also shines on moving things. bake: in the lightmap. */
  lamp(x, y, z, { color = "#fff4e2", power = 1, reach = 8, live = true, bake = true } = {}) {
    C.set(color);
    const l = { x, y, z, color, power, reach, live, bake, r: C.r, g: C.g, b: C.b, on: 1 };
    this.lamps.push(l);
    return l;
  }
  /** A grid of fluorescent panels in the ceiling. */
  panels(nx, nz, o = {}) {
    const list = [];
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
      const x = (o.x || 0) + ((i + 0.5) / nx - 0.5) * (o.w || this.W * 0.94), z = (o.z || 0) + ((j + 0.5) / nz - 0.5) * (o.d || this.D * 0.94);
      if (o.skip?.(x, z, i, j)) continue;
      const y = o.y ?? this.H, dead = !!o.dead?.(i, j);
      this.prop("light_panel", x, z, { y: y - 0.005, ry: o.ry || 0, split: true, color: o.color || "#fff8ea", dead });
      if (!dead) list.push(this.lamp(x, y - 0.12, z, { color: o.color || "#fff1dc", power: o.power ?? 1, reach: o.reach ?? 7.5 }));
    }
    return list;
  }
  /** Dim or flicker everything: 1 normal, 0 dark. */
  setLevel(v) { this.level = v; }
  flicker(chance = 0.02) {
    let left = 0;
    this.tick((dt) => {
      left -= dt;
      if (left < 0 && Math.random() < chance * dt * 60) { left = rand(0.08, 0.6); this.sfx("buzz", 0, this.H - 0.3, 0, { vol: 0.25 }); }
      this.setLevel(left > 0 ? (Math.random() < 0.5 ? 0.3 : 0.9) : 1);
    });
  }

  // ---------- writing ----------
  own(x) { this.owned.push(x); return x; }
  /** Put a flat picture on a wall. Without `wall` a free place is found. */
  hang(mesh, w, h, o = {}) {
    let spot = o.wall ? { wall: o.wall, u: o.u ?? 0 } : this.freeWall(w, o);
    if (!spot) { this.drop(mesh); return null; }
    if (o.wall && this.nearDoor(o.wall, spot.u, w / 2 - 0.02, o.y ?? 1.5)) { // a door is here in this run: move along, or leave it out
      const alt = !o.fixed && this.freeWall(w, { ...o, only: o.wall });
      if (!alt) { this.drop(mesh); return null; }
      spot = alt;
    }
    const mid = o.y ?? 1.55;
    const rail = Math.max(0, ...(this.shellSpec.wall.rails || []).filter(([y]) => Math.abs(y - mid) < h / 2 + 0.06).map((x) => x[2])); // in front of any rail on the wall
    const pt = this.wallPoint(spot.wall, spot.u, (o.off ?? 0.02) + rail);
    mesh.position.set(pt.x, o.y ?? 1.55, pt.z);
    mesh.rotation.y = pt.ry;
    if (o.tilt) mesh.rotation.z = o.tilt;
    this.group.add(mesh);
    this.claims.push({ wall: spot.wall, u: spot.u, w });
    return { mesh, wall: spot.wall, u: spot.u, x: pt.x, z: pt.z, y: mesh.position.y, ry: pt.ry };
  }
  drop(mesh) { mesh.material.map?.dispose(); mesh.material.dispose(); mesh.geometry.dispose(); }
  freeWall(w, o = {}) {
    const options = [];
    for (const wall of o.only ? [o.only] : ["N", "E", "W", "S"]) {
      const L = this.span(wall) / 2;
      for (let u = -L + w / 2 + 0.25; u <= L - w / 2 - 0.25; u += 0.4) {
        if (this.nearDoor(wall, u, w / 2 + 0.25) || this.claims.some((c) => c.wall === wall && Math.abs(c.u - u) < (c.w + w) / 2 + 0.12)) continue;
        const pt = this.wallPoint(wall, u, 0.6);
        const edge = this.wallPoint(wall, u, 0.05);
        if (!this.inside(pt.x, pt.z, 0.3) || !this.plan.some((r) => edge.x >= r[0] && edge.x <= r[2] && edge.z >= r[1] && edge.z <= r[3])) continue;
        if (o.reach && (!isFree(this.colliders, pt.x, pt.z, 0.3) || (this.nav && !this.reachable(pt.x, pt.z)))) continue;
        options.push({ wall, u });
      }
    }
    return options.length ? this.rng.pick(options) : null;
  }
  sign(text = this.rng.pick(SIGNS), o = {}) {
    const w = o.w || 0.8, h = o.h || w * 0.625;
    return this.hang(panel(this.own(signTexture(text, o.style || this.rng.pick(SIGN_KINDS))), w, h), w, h, o);
  }
  poster(word, caption, o = {}) {
    const w = o.w || 0.62, h = w * 1.375;
    const mesh = panel(this.own(posterTexture(word, caption, o.seed ?? this.rng.int(0, 999))), w, h, { rough: 0.35 });
    return this.hang(mesh, w, h, { y: 1.6, ...o });
  }
  screen(text, o = {}) { return this.own(screenTexture(text, o)); }
  /** A lit picture on a monitor or CRT (a prop or a rig). */
  display(h, texOrText, o = {}) {
    const crt = h.name === "crt_retro";
    const tex = typeof texOrText === "string" ? this.screen(texOrText, o) : texOrText;
    const mesh = panel(tex, crt ? 0.335 : 0.53, crt ? 0.235 : 0.3, { glow: o.power ?? 1.1 });
    const c = Math.cos(h.ry), s = Math.sin(h.ry);
    const [lx, ly, lz] = crt ? [-0.04, 0.3, 0.212] : [0, 0.338, 0.035];
    mesh.position.set(h.x + lx * c + lz * s, h.y + ly, h.z - lx * s + lz * c);
    mesh.rotation.y = h.ry;
    this.group.add(mesh);
    if (h.o) (h.screens ||= []).push({ mesh, local: new THREE.Matrix4().makeTranslation(lx, ly, lz) }); // moves when the monitor does
    return mesh;
  }

  // ---------- time ----------
  tick(fn) { this.ticks.push(fn); return fn; }
  untick(fn) { const i = this.ticks.indexOf(fn); if (i >= 0) this.ticks.splice(i, 1); }
  after(s, fn) { const t = { s, fn }; this.timers.push(t); return t; }
  every(a, b, fn) { const t = { s: rand(a, b), fn, a, b }; this.timers.push(t); return t; }
  onEnter(fn) { this.enters.push(fn); }
  onLeave(fn) { this.leaves.push(fn); }
  get awake() { return this.group.visible; }
  get here() { return this.world.current === this; }

  // ---------- sound, effects, speech ----------
  toWorld(x, y, z, out = {}) {
    const c = Math.cos(this.group.rotation.y), s = Math.sin(this.group.rotation.y), g = this.group.position;
    out.x = g.x + x * c + z * s; out.y = g.y + y; out.z = g.z - x * s + z * c;
    return out;
  }
  toLocal(v, out = {}) {
    const c = Math.cos(this.group.rotation.y), s = Math.sin(this.group.rotation.y), g = this.group.position;
    const dx = v.x - g.x, dz = v.z - g.z;
    out.x = dx * c - dz * s; out.y = v.y - g.y; out.z = dx * s + dz * c;
    return out;
  }
  turn(d) { const c = Math.cos(this.group.rotation.y), s = Math.sin(this.group.rotation.y); return { x: d.x * c + d.z * s, y: d.y, z: -d.x * s + d.z * c }; }
  sfx(name, x, y, z, o = {}) { return this.game.audio.play(name, { ...o, at: x === undefined ? null : this.toWorld(x, y, z) }); }
  /** A sound that goes on while the room is awake. */
  loop(name, x, y, z, o = {}) { const l = { name, x, y, z, o, handle: null }; this.loops.push(l); return l; }
  burst(kind, x, y, z, n, o = {}) {
    if (this.awake) this.game.particles.burst(kind, this.toWorld(x, y, z), Math.ceil(n * this.quality.crowd), { ...o, room: this, floor: this.group.position.y + (o.ground || 0), dir: o.dir && this.turn(o.dir) });
  }
  say(actor, text, o = {}) {
    if (!this.here) return 0;
    const time = clamp(text.length * 0.062, 1.2, 7);
    if (actor) actor.talk = time;
    this.game.hud.subtitle(o.name ?? (actor?.title || ""), text, time + 1.2);
    const at = actor ? this.toWorld(actor.x, actor.y + actor.height * 0.9, actor.z) : null;
    this.game.audio.voice(text, { kind: o.voice || actor?.voice || "person", pitch: o.pitch ?? actor?.pitch ?? 1, at, time });
    return time;
  }
  msg(text, secs) { if (this.here) this.game.hud.message(text, secs); }
  /** Fart sound and green cloud, the house speciality. */
  fart(x, y, z, size = 1) { this.sfx("fart", x, y, z, { size }); this.burst("fart", x, y, z, 14 * size, { spread: 0.18 * size }); }

  // ---------- interaction ----------
  /** o: { x, y, z }, { prop } or { actor }, plus label, on(), when(), range, size, cost (below 0 is picked first) */
  use(o) {
    const u = { label: "INTERACT", range: 2.3, ...o };
    if (o.prop) {
      const p = o.prop, b = p.box, s = Array.isArray(p.s) ? p.s[1] : p.s;
      u.x = p.x; u.y = p.y + ((b.min.y + b.max.y) / 2) * s; u.z = p.z;
      u.size = o.size ?? Math.max(b.max.x - b.min.x, b.max.y - b.min.y) * s * 0.5;
    }
    if (o.actor) Object.defineProperties(u, { x: { get: () => o.actor.x }, z: { get: () => o.actor.z }, y: { get: () => o.actor.y + o.actor.height * 0.7 } });
    u.size ??= 0.35;
    this.uses.push(u);
    return u;
  }

  // ---------- the player in this room ----------
  range(x, z) { return Math.hypot(this.p.x - x, this.p.z - z); }
  /** Is the player looking at this point? */
  sees(x, y, z, cos = 0.62) {
    const dx = x - this.p.x, dy = y - (this.p.y + 1.6), dz = z - this.p.z, d = Math.hypot(dx, dy, dz) || 1;
    return (dx * this.lookDir.x + dy * this.lookDir.y + dz * this.lookDir.z) / d > cos;
  }
  shove(x, z, power, up = 0) { const d = this.turn({ x, y: 0, z }); this.game.player.shove(d.x * power, d.z * power, up); }

  // ---------- walking ----------
  inside(x, z, m = 0.3) { return this.plan.some((r) => x > r[0] + m && x < r[2] - m && z > r[1] + m && z < r[3] - m); }
  free(x, z, r = 0.3, feet = 0) { return this.inside(x, z, Math.max(0, r - 0.15)) && isFree(this.colliders, x, z, r, feet); }
  freePoint(r = 0.35) {
    for (let i = 0; i < 40; i++) {
      const x = rand(-this.hw + r, this.hw - r), z = rand(-this.hd + r, this.hd - r);
      if (this.free(x, z, r) && (!this.nav || this.reachable(x, z))) return { x, z };
    }
    return { x: 0, z: 0 };
  }
  ground(x, z, feet) { return Math.max(this.groundFn ? this.groundFn(x, z, feet) : 0, groundUnder(this.colliders, x, z, feet)); }
  /** Which quarter-meter cells the player can walk to from the first door. */
  explore() {
    const s = 0.25, nx = Math.ceil(this.W / s), nz = Math.ceil(this.D / s);
    const seen = new Uint8Array(nx * nz);
    const cell = (x, z) => [clamp(Math.floor((x + this.hw) / s), 0, nx - 1), clamp(Math.floor((z + this.hd) / s), 0, nz - 1)];
    const first = this.doors[0];
    const queue = [first ? cell(first.x + first.nx * 0.55, first.z + first.nz * 0.55) : cell(0, 0)];
    seen[queue[0][1] * nx + queue[0][0]] = 1;
    const bodies = this.colliders.filter((c) => !c.actor && !c.soft);
    while (queue.length) {
      const [i, j] = queue.pop();
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const a = i + di, b = j + dj;
        if (a < 0 || b < 0 || a >= nx || b >= nz || seen[b * nx + a]) continue;
        const x = (a + 0.5) * s - this.hw, z = (b + 0.5) * s - this.hd;
        if (!this.inside(x, z, 0.1) || !isFree(bodies, x, z, 0.29)) continue;
        seen[b * nx + a] = 1; queue.push([a, b]);
      }
    }
    this.nav = { seen, nx, nz, cell };
  }
  reachable(x, z) {
    const { seen, nx, nz, cell } = this.nav;
    const [i, j] = cell(x, z);
    for (let b = j - 1; b <= j + 1; b++) for (let a = i - 1; a <= i + 1; a++) if (a >= 0 && b >= 0 && a < nx && b < nz && seen[b * nx + a]) return true;
    return false;
  }

  // ---------- finishing ----------
  finish() {
    const openings = this.doors.map((d) => ({ axis: d.axis, at: d.at, u: d.u, y: d.y, w: d.w, h: d.h }));
    // furniture never stands in front of a door that is used in this run
    for (const p of this.props) {
      if (!p.body || p.o.keep) continue;
      const bad = this.doors.some((d) => {
        for (let a = -0.5; a <= 0.5; a += 0.5) for (let o = 0.1; o <= DOOR.clearDepth; o += 0.4) if (!isFree([p.body], d.x + d.nx * o + d.nz * a, d.z + d.nz * o + d.nx * a, 0.3, d.y, d.y + 1.8)) return true;
        return false;
      });
      if (bad) this.removeProp(p);
    }
    this.props = this.props.filter((p) => !p.gone);
    this.tops = this.tops.filter((p) => !p.gone);
    this.uses = this.uses.filter((u) => !u.prop?.gone );

    this.explore();
    placeItems(this);
    for (const p of this.props.slice()) if (!p.o.plain && !p.used && SURPRISES[p.name] && this.rng.chance(SURPRISES[p.name].chance)) surprise(this, p);

    this.pack();
    const blobs = this.colliders.filter((c) => !c.actor && c.y0 < 0.4 && !c.noBlob && c.y1 > 0.2).map((c) => ({ ...c, k: 0.55 }));
    this.shell = buildShell({ ...this.shellSpec, plan: this.plan, h: this.H }, openings, { lamps: this.lamps.filter((l) => l.bake), blobs, ambient: { color: this.mood.color, power: this.mood.ambient }, texel: this.quality.texel, envMap: this.game.gfx.envMap });
    this.group.add(this.shell.group);
    if (this.shell.trim) { const t = new THREE.Mesh(this.shell.trim, materials.solid); t.receiveShadow = true; this.shell.group.add(t); }
    // walls you can't walk through, with gaps for the doors
    for (const s of this.shell.segs) {
      const holes = openings.filter((o) => o.axis === s.axis && Math.abs(o.at - s.at) < 0.02 && o.u > s.a && o.u < s.b).sort((a, b) => a.u - b.u);
      const add = (a, b, y0, y1) => {
        if (b - a < 0.01) return;
        const m = (a + b) / 2, at = s.at - s.sign * 0.1, o = { y0, y1, extra: { wall: true, noStand: true } };
        this.colliders.push(s.axis === "x" ? box(m, at, b - a, 0.2, o) : box(at, m, 0.2, b - a, o));
      };
      let from = s.a - 0.2;
      for (const o of holes) {
        add(from, o.u - o.w / 2, -2, this.H + 3);
        if (o.y > 0) add(o.u - o.w / 2, o.u + o.w / 2, -2, o.y);
        from = o.u + o.w / 2;
      }
      add(from, s.b + 0.2, -2, this.H + 3);
    }
    this.applyLevel(true);
    return this;
  }
  removeProp(p) {
    if (p.gone) return;
    p.gone = true;
    const i = this.colliders.indexOf(p.body);
    if (i >= 0) this.colliders.splice(i, 1);
    for (const k of p.kids || []) this.removeProp(k);
    p.onGone?.();
  }

  /** Instanced meshes for all the furniture. */
  pack() {
    const groups = new Map();
    for (const p of this.props) {
      const key = JSON.stringify([p.name, p.o.colors || 0, p.o.hide || 0, p.o.split ? [p.o.color, p.o.dead] : 0]);
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(p);
    }
    for (const list of groups.values()) {
      const p = list[0], slot = MAIN_SLOT[p.name];
      const geos = merged(p.name, { slot, colors: p.o.colors, hide: p.o.hide, split: p.o.split });
      const meshes = [];
      for (const [k, g] of Object.entries(geos)) {
        let mat = materials[k];
        if (k === "glow") { // lamps that dim with the room
          mat = p.o.dead ? glow("#5d625f") : this.own(new THREE.MeshBasicMaterial());
          if (!p.o.dead) this.glows.push({ mat, color: new THREE.Color(p.o.color || "#fff8ea"), power: p.o.glow || 1.25 });
        }
        const m = new THREE.InstancedMesh(g, mat, list.length);
        m.castShadow = k === "solid" && !NO_SHADOW.has(p.name);
        m.receiveShadow = k === "solid";
        meshes.push(m);
        this.group.add(m);
      }
      list.forEach((q, i) => {
        q.move = (d = {}) => {
          compose(q.x + (d.x || 0), q.y + (d.y || 0), q.z + (d.z || 0), q.rx + (d.rx || 0), q.ry + (d.ry || 0), q.rz + (d.rz || 0), d.s ?? q.s);
          for (const m of meshes) { m.setMatrixAt(i, M); m.instanceMatrix.needsUpdate = true; }
          for (const k of q.screens || []) { k.mesh.matrixAutoUpdate = false; k.mesh.matrix.multiplyMatrices(M, k.local); k.mesh.matrixWorldNeedsUpdate = true; }
        };
        q.move();
        q.paint = (c) => { for (const m of meshes) { m.setColorAt(i, C.set(c)); m.instanceColor.needsUpdate = true; } };
        if (slot) q.paint(q.o.color || model(q.name).slots[slot] || "#ffffff");
        q.meshes = meshes;
      });
      for (const m of meshes) { m.computeBoundingSphere(); m.boundingSphere.radius += 0.6; }
    }
  }
  applyLevel(force) {
    if (!force && this.level === this.lastLevel) return;
    this.lastLevel = this.level;
    this.shell?.setLevel(this.level);
    for (const g of this.glows) g.mat.color.copy(g.color).multiplyScalar(g.power * this.level);
  }

  // ---------- living ----------
  wake() {
    if (this.group.visible) return;
    this.group.visible = true;
    for (const l of this.loops) l.handle = this.game.audio.loop(l.name, { ...l.o, at: l.x === undefined ? null : this.toWorld(l.x, l.y, l.z) });
  }
  sleep() {
    this.group.visible = false;
    for (const l of this.loops) { l.handle?.stop(); l.handle = null; }
    this.game.particles.drop(this);
  }
  enter() { this.state.visits = (this.state.visits || 0) + 1; for (const f of this.enters) f(this.state.visits); }
  leave() { for (const f of this.leaves) f(); }
  update(dt) {
    this.t += dt;
    for (const f of this.ticks.slice()) f(dt, this.t);
    for (const t of this.timers.slice()) {
      if ((t.s -= dt) > 0) continue;
      if (t.b) t.s = rand(t.a, t.b); else this.timers.splice(this.timers.indexOf(t), 1);
      t.fn();
    }
    for (const a of this.actors) if (a.visible) a.update(dt, this.t);
    for (const s of this.swarms) if (s.live) s.done();
    this.applyLevel();
  }
  dispose() {
    this.gone = true;
    this.sleep();
    this.shell?.dispose();
    this.group.removeFromParent();
    this.group.traverse((o) => {
      if (o.isInstancedMesh) o.dispose();
      if (o.isSkinnedMesh) o.skeleton.dispose();
      if (o.isMesh && !o.geometry.userData.shared) o.geometry.dispose();
      if (o.userData.own) { o.material.map?.dispose(); o.material.dispose(); }
      if (o.isSprite) o.material.dispose();
    });
    for (const x of this.owned) x.dispose();
  }
  resolveList(list, p, r, feet, head) { return resolve(list, p, r, feet, head); }
}
