/*
 * Streams the building. Only the player's room and, while a door is open, the room behind
 * it are awake. Each room is set down against the door that opens onto it, so rooms never
 * have to fit on a floor plan, while a door still always leads to the same place.
 */
import * as THREE from "three";
import { Rng } from "../core/rng.js";
import { TEMPLATES } from "../data/templates.js";
import { Room } from "./room.js";
import { DoorView } from "./doors.js";
import { library } from "../rooms/library.js";
import { DOOR } from "../config.js";
import { clamp, damp } from "../core/util.js";

const QUARTER = Math.PI / 2;

export class World {
  constructor(game, data) {
    this.game = game;
    this.data = data;
    this.rng = new Rng(`${data.seed}/world`);
    this.quality = game.gfx.quality;
    this.rooms = new Map();
    this.root = new THREE.Group();
    game.gfx.scene.add(this.root);
    for (const e of data.edges) { e.open = 0; e.goal = 0; }
    this.link = null; // the open door: { edge, room, door, to, toDoor }
    this.current = null;
    this.local = { x: 0, y: 0, z: 0 };
    this.buildWait = 0;
  }
  roomState(id) { return (this.game.run.rooms[id] ||= {}); }

  // ---------- building and forgetting rooms ----------
  room(id) {
    let r = this.rooms.get(id);
    if (!r) {
      const node = this.data.nodes[id];
      if (node.tpl === "elevator" && node.doors[0] < 0) node.doors[0] = this.roomState(id).edge ?? this.data.edges.find((e) => e.a === id || e.b === id).id;
      const def = library[node.tpl];
      r = new Room(this, node, def);
      def.build(r);
      r.finish();
      r.views = r.doors.map((d) => new DoorView(r, d));
      this.root.add(r.group);
      this.rooms.set(id, r);
    }
    r.used = performance.now();
    return r;
  }
  trim() {
    const keep = new Set([this.current, this.link?.to, this.link?.room]);
    const idle = [...this.rooms.values()].filter((r) => !keep.has(r)).sort((a, b) => a.used - b.used);
    while (this.rooms.size > this.quality.rooms && idle.length) this.forget(idle.shift());
  }
  forget(r) {
    for (const v of r.views) v.dispose();
    r.dispose();
    this.rooms.delete(r.node.id);
  }
  /** Build the rooms behind nearby doors ahead of time, one at a time. */
  prepare(dt) {
    this.buildWait -= dt;
    if (this.buildWait > 0 || this.link || !this.current) return;
    if (this.game.phase === "menu") return; // nobody opens a door there, and the models may still be downloading
    this.buildWait = 0.35;
    const r = this.current;
    const near = r.doors.filter((d) => d.edge && r.node.tpl !== "elevator").map((d) => ({ d, dist: r.range(d.x, d.z) })).filter((o) => o.dist < 9).sort((a, b) => a.dist - b.dist).slice(0, Math.max(1, this.quality.rooms - 2));
    for (const { d } of near) {
      const id = this.other(d.edge, r.node.id);
      if (this.rooms.has(id)) { this.rooms.get(id).used = performance.now(); continue; }
      this.room(id);
      this.trim();
      return;
    }
  }
  other(e, id) { return e.a === id ? e.b : e.a; }

  // ---------- starting ----------
  begin(id, at) {
    const r = this.room(id);
    r.group.position.set(0, 0, 0);
    r.group.rotation.y = 0;
    this.current = r;
    r.wake();
    const p = this.game.player;
    const spawn = at || library[r.node.tpl].spawn || (r.doors[0] ? { x: r.doors[0].x + r.doors[0].nx * 1.2, z: r.doors[0].z + r.doors[0].nz * 1.2, yaw: Math.atan2(-r.doors[0].nx, -r.doors[0].nz), y: r.doors[0].y } : { x: 0, z: 0, yaw: 0 });
    p.place(spawn.x, spawn.y || 0, spawn.z, spawn.yaw || 0);
    this.sync();
    this.showDoors();
    r.enter();
    this.game.arrived(r);
  }

  // ---------- doors ----------
  /** Put room `to` behind door `d` of room `from`. */
  setDown(to, td, from, d) {
    const a = from.group.rotation.y;
    const out = a + Math.atan2(-d.nx, -d.nz);
    const rot = Math.round((out - td.yaw) / QUARTER) * QUARTER;
    to.group.rotation.y = rot;
    const w = from.toWorld(d.x - d.nx * DOOR.wall, d.y, d.z - d.nz * DOOR.wall);
    const c = Math.cos(rot), s = Math.sin(rot);
    to.group.position.set(w.x - (td.x * c + td.z * s), w.y - td.y, w.z - (-td.x * s + td.z * c));
    to.group.updateMatrixWorld(true);
  }

  /** The player uses a door. Checks locks, then opens. */
  use(room, d) {
    const e = d.edge, g = this.game, run = g.run;
    if (!e || (this.link?.edge === e && e.goal === 1)) return;
    if (room.sealed) { room.sfx("locked", d.x, 1, d.z); g.hud.message(room.sealed); return; }
    const l = e.lock;
    if (l && !run.flags.has(l.flag)) {
      const unlock = () => { run.flags.add(l.flag); g.audio.play("unlock", { at: room.toWorld(d.x, 1.2, d.z) }); room.views.forEach((v) => v.update()); g.progress(); g.save(); };
      if (this.other(e, e.a) === room.node.id && e.kind !== "elevator") unlock(); // from behind, a lock is just a handle
      else if (l.type === "card" || l.type === "form") {
        if (!run.keys.has(l.needs)) { room.sfx("locked", d.x, 1.2, d.z); g.hud.message(l.type === "card" ? `You need the ${l.color} keycard.` : "It wants Form 27-B. It won't say why."); run.met.add(e.id); return; }
        g.hud.message(l.type === "card" ? "The card works. You feel briefly important." : "The door chews the form. Approved.");
        unlock();
      } else if (l.type === "code") {
        run.met.add(e.id);
        g.ui.keypad({ code: l.code, digits: this.data.code, title: `DOOR ${e.number}`, done: () => { unlock(); setTimeout(() => this.use(room, d), 350); } });
        return;
      } else { room.sfx("locked", d.x, 1.2, d.z); run.met.add(e.id); g.hud.message(`Locked. Something behind Door ${l.roomDoor} controls it.`); return; }
    }
    this.open(room, d);
  }

  open(room, d) {
    const e = d.edge;
    if (this.link && this.link.edge !== e) { this.link.edge.goal = 0; this.next = { room, d }; return; }
    if (this.link) { e.goal = 1; return; }
    const id = this.other(e, room.node.id);
    const node = this.data.nodes[id];
    if (node.tpl === "elevator") { // the car comes to this floor
      const car = this.room(id);
      this.setCarEdge(car, e);
    }
    const to = this.room(id);
    const slot = node.tpl === "elevator" ? 0 : e.a === id ? e.sa : e.sb;
    const toDoor = to.doors.find((q) => q.slot === slot);
    this.setDown(to, toDoor, room, d);
    e.swing = e.a === room.node.id ? 1 : -1;
    e.goal = 1;
    this.link = { edge: e, room, door: d, to, toDoor, wait: d.lift && room.node.tpl !== "elevator" ? 0.9 : 0 };
    const first = !this.game.run.opened.has(e.id);
    this.game.run.opened.add(e.id);
    to.wake();
    to.wakeT = 0;
    this.showDoors();
    if (d.lift) room.sfx("ding", d.x, 2, d.z);
    else room.sfx(e.kind === "secret" ? "bookcase" : "door", d.x, 1, d.z, { rate: first ? 1 : 1.08 });
    this.trim();
  }
  setCarEdge(car, e) {
    car.node.doors[0] = e.id;
    car.state.edge = e.id;
    car.doors[0].edge = e;
    car.views[0].d.edge = e;
    car.views[0].build();
    car.arrived?.(e);
  }
  close() { if (this.link) this.link.edge.goal = 0; }

  showDoors() {
    for (const r of this.rooms.values()) for (const v of r.views) {
      // the neighbor's copy of the shared door stays hidden
      v.group.visible = !(this.link && r === this.link.to && v.d === this.link.toDoor && v.kind !== "secret");
    }
  }

  // ---------- every frame ----------
  sync() {
    const p = this.game.player, r = this.current;
    r.toLocal(p.pos, r.p);
    const c = Math.cos(r.group.rotation.y), s = Math.sin(r.group.rotation.y);
    r.lookDir.x = p.dir.x * c - p.dir.z * s; r.lookDir.y = p.dir.y; r.lookDir.z = p.dir.x * s + p.dir.z * c;
    const n = this.link && (this.link.to === r ? this.link.room : this.link.to);
    if (n) {
      n.toLocal(p.pos, n.p);
      const c2 = Math.cos(n.group.rotation.y), s2 = Math.sin(n.group.rotation.y);
      n.lookDir.x = p.dir.x * c2 - p.dir.z * s2; n.lookDir.y = p.dir.y; n.lookDir.z = p.dir.x * s2 + p.dir.z * c2;
    }
    return n;
  }

  update(dt) {
    const link = this.link;
    if (link) {
      const e = link.edge;
      if (link.wait > 0) link.wait -= dt;
      else {
        const speed = link.door.lift ? 1.1 : e.kind === "secret" ? 0.8 : 1.9;
        const before = e.open;
        e.open = clamp(e.open + Math.sign(e.goal - e.open) * dt * speed * (e.goal ? 1 : 1.25), 0, 1);
        if (before === 0 && e.open > 0 && link.door.lift) link.room.sfx("liftdoor", link.door.x, 1, link.door.z);
        if (before > 0 && e.open === 0) {
          const other = this.current === link.to ? link.room : link.to;
          this.current.sfx(link.door.lift ? "liftdoor" : "doorshut", ...(() => { const d = this.current === link.to ? link.toDoor : link.door; return [d.x, 1, d.z]; })());
          this.link = null;
          other.sleep();
          this.showDoors();
          for (const v of this.current.views) if (v.kind === "door" && v.d.edge === e) v.build(); // it now knows where it leads
          if (this.next) { const n = this.next; this.next = null; if (n.room === this.current) this.open(n.room, n.d); }
        }
      }
      for (const r of [link.room, link.to]) for (const v of r.views) if (v.d.edge === e) v.update();
    }

    const n = this.sync();
    const r = this.current;
    // through the door?
    if (this.link) {
      const d = r === this.link.room ? this.link.door : this.link.toDoor;
      const out = -((r.p.x - d.x) * d.nx + (r.p.z - d.z) * d.nz);
      const side = Math.abs((r.p.x - d.x) * d.nz - (r.p.z - d.z) * d.nx);
      if (out > DOOR.wall / 2 && side < 1) this.cross();
      else {
        const away = Math.hypot(r.p.x - d.x, r.p.z - d.z);
        if (this.link.edge.goal === 1 && this.link.edge.open === 1 && away > (d.lift ? 3.4 : 3) && !this.link.hold) this.link.edge.goal = 0;
        if (this.link.edge.goal === 0 && away < 0.75 && this.link.edge.open > 0.05 && !this.link.force) this.link.edge.goal = 1; // never closes on the player
      }
    }
    this.current.update(dt);
    if (n && this.link) n.update(dt);
    this.prepare(dt);
    this.mood(dt);
  }

  cross() {
    const l = this.link, from = this.current, to = from === l.to ? l.room : l.to;
    from.leave();
    this.current = to;
    this.sync();
    this.showDoors();
    to.enter();
    this.game.arrived(to);
  }
  /** Jump to another room through its first door: used by tests and by rooms that teleport. */
  teleport(id) {
    if (this.link) { this.link.edge.open = this.link.edge.goal = 0; (this.current === this.link.to ? this.link.room : this.link.to).sleep(); this.link = null; }
    this.next = null;
    this.current.leave(); this.current.sleep();
    this.begin(id);
    this.trim();
  }

  /** Walls, furniture and floor around a point in the world. */
  collide(pos, radius, feet) {
    let hit = null;
    const list = this.link && this.link.edge.open > 0.3 ? [this.current, this.current === this.link.to ? this.link.room : this.link.to] : [this.current];
    for (const r of list) {
      if (list.length > 1 && r !== this.current) { // the next room only matters near its door
        const d = r === this.link.to ? this.link.toDoor : this.link.door;
        if (Math.hypot(r.p.x - d.x, r.p.z - d.z) > 4) continue;
      }
      const q = r.toLocal(pos, this.local);
      const skip = r !== this.current ? r.colliders.filter((c) => !c.wall) : r.colliders;
      const x = q.x, z = q.z;
      const t = r.resolveList(skip, q, radius, feet - r.group.position.y, feet - r.group.position.y + 1.7);
      if (t && r === this.current) hit = t;
      if (q.x !== x || q.z !== z) { const w = r.toWorld(q.x, 0, q.z); pos.x = w.x; pos.z = w.z; }
    }
    return hit;
  }
  ground(pos, feet) {
    const r = this.current;
    const q = r.toLocal(pos, this.local);
    let g = r.ground(q.x, q.z, feet - r.group.position.y) + r.group.position.y;
    if (this.link && this.link.edge.open > 0.3) {
      const o = r === this.link.to ? this.link.room : this.link.to;
      const l = o.toLocal(pos, this.local);
      if (o.inside(l.x, l.z, 0)) g = o.ground(l.x, l.z, feet - o.group.position.y) + o.group.position.y;
      else { const d = r === this.link.to ? this.link.toDoor : this.link.door; if (Math.abs(d.y) > 0.1 && !r.inside(r.p.x, r.p.z, 0)) g = r.group.position.y + d.y; }
    }
    return g;
  }

  /** Blend light, fog and exposure towards the current room. */
  mood(dt) {
    const g = this.game.gfx, m = this.current.mood, lv = this.current.level;
    const k = this.snap ? 1 : 1 - Math.exp(-5 * dt);
    this.snap = false;
    g.scene.environmentIntensity += (m.env * (0.25 + 0.75 * lv) - g.scene.environmentIntensity) * k;
    g.key.intensity += (m.key * lv - g.key.intensity) * (lv < 0.6 ? 1 : k);
    g.key.color.lerp(g.tmp.set(m.keyColor), k);
    g.fog.density += (m.fog - g.fog.density) * k;
    g.fog.color.lerp(g.tmp.set(m.fogColor), k);
    g.renderer.toneMappingExposure = damp(g.renderer.toneMappingExposure, m.exposure, 5, dt);
    g.scene.background.copy(g.fog.color);
  }

  nameOf(id) { return TEMPLATES[this.data.nodes[id].tpl].name; }
  dispose() { for (const r of [...this.rooms.values()]) this.forget(r); this.root.removeFromParent(); }
}
