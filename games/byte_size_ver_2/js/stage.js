/*
 * One level while it's being played. Nothing in here draws or makes a sound: it only reports what
 * happens through emit(name, data), so the automatic tests can play levels without a browser.
 */
import { SCORE } from "./config.js";
import { World } from "./world.js";
import { createPlayer, stepPlayer } from "./player.js";
import { createFoe, stepFoe } from "./enemies.js";
import { stepShots, lob } from "./shots.js";
import { OBJECTS } from "./objects.js";
import { createBoss, stepBoss } from "./bosses.js";
import { rng } from "./kit.js";
const COMBO = [[35, 5], [20, 4], [10, 3], [5, 2]];
export const STILL = { mx: 0, my: 0, jump: false, jumpP: false, fire: false, dashP: false, swap: 0, aim: null };
export const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export class Stage {
  constructor(level, load, on = () => {}) {
    Object.assign(this, { level, load, on, stats: load.stats, hard: load.hard, world: new World(level), rand: rng(level.seed || 5), t: 0, time: 0, points: 0, combo: 0, comboT: 0, best: 0, kills: 0, bytes: 0, damage: 0, over: null, overT: 0, flags: {}, foes: [], shots: [], marks: [], rings: [], puddles: [], fallers: [], bits: [], items: [], objs: [], things: [], lines: [], secrets: [], disks: [...load.disks], newDisks: [false, false, false], found: [], gunsNew: [], boss: null, star: 0, freeze: 0, ice: level.ice });
    this.p = createPlayer(level.start || { x: level.w / 2, y: level.d / 2, z: 3 }, load); this.spawn = { ...this.p.safe }; this.foeTotal = 0;
    level.secrets.forEach((q, i) => this.secrets.push({ ...q, id: `s${i}`, found: load.found.includes(`s${i}`) }));
    level.ents.forEach((e, i) => this.add({ ...e, key: `${e.kind}${i}` }));
    if (level.boss) createBoss(this, level.boss);
    if (level.rising) this.rise = { ...level.rising, z: level.rising.from, on: false };
  }
  emit(name, d) { this.on(name, d, this); }
  add(e) {
    if (e.kind === "foe") { this.foes.push(createFoe(e.type, e.x, e.y, e.z, e)); this.foeTotal++; return; }
    if (e.kind === "bit") { this.bits.push({ x: e.x, y: e.y, z: e.z + 0.25, still: true, t: e.x + e.y }); return; }
    if (e.kind === "item" || e.kind === "disk") { const once = ["fragment", "heart_max", "disk"].includes(e.kind === "disk" ? "disk" : e.what); this.items.push({ ...e, what: e.what || "floppy", z: e.z + 0.2, t: e.x, old: once && (e.kind === "disk" ? this.disks[e.n] : this.load.found.includes(e.key)) }); return; }
    const K = OBJECTS[e.kind]; if (!K) return; e.t = 0; K.init?.(this, e); this.objs.push(e); if (K.hit) this.things.push(e);
  }
  // Enemies and bosses a shot can hit
  targets() { const l = []; for (const f of this.foes) if (!f.hidden && f.alpha > 0.3 && !(f.mode === "under")) l.push(f); if (this.boss) for (const q of this.boss.parts) if (!q.off) l.push(q); return l; }
  // ---------------------------------------------------------------- One sixtieth of a second
  step(input, dt = 1 / 60) {
    if (this.freeze > 0) { this.freeze -= dt; return; }
    this.t += dt; const p = this.p, w = this.world; if (!this.over) this.time += dt;
    if (this.comboT > 0 && (this.comboT -= dt) <= 0) { if (this.combo >= 5) this.emit("comboEnd", this.combo); this.combo = 0; }
    if (this.star > 0) this.star -= dt;
    if (p.calm) { if (input.fire || input.dashP || p.dead || Math.hypot(p.x - p.calm.x, p.y - p.calm.y) > 1) p.calm = null; else p.inv = 1; }
    for (const o of this.objs) { o.t += dt; const K = OBJECTS[o.kind]; K.step?.(this, o, dt); }
    this.squeeze();
    p.wet = false; this.fluids(dt);
    if (!p.dead) stepPlayer(this, p, this.over || this.cut ? STILL : input, dt); else { p.animT += dt; p.anim = "die"; if (p.z > -4) { p.vx *= 0.9; p.vy *= 0.9; p.vz -= 25 * dt; w.move(p, dt); } p.showZ = p.z; }
    for (const f of [...this.foes]) if (Math.abs(f.x - p.x) + Math.abs(f.y - p.y) < 26 || f.awake) stepFoe(this, f, dt);
    if (this.boss) stepBoss(this, this.boss, dt);
    stepShots(this, dt); this.zones(dt); this.pick(dt);
    if (this.rise) this.climb(dt);
    if (p.z < -4 && !p.dead) this.fall();
    if (this.over) this.overT += dt;
  }
  // Moving blocks push the player out of the way, or on top
  squeeze() {
    const p = this.p; if (p.dead) return;
    for (const q of this.world.movers) {
      if (q.off || q.thru || p.on === q) continue; if (!(p.x + p.r > q.x0 && p.x - p.r < q.x1 && p.y + p.r > q.y0 && p.y - p.r < q.y1 && p.z + p.h > q.z0 && p.z < q.z1 - 0.02)) continue;
      if (q.z1 - p.z < 0.75 && !this.world.hits(p.x, p.y, q.z1 + 0.05, q.z1 + p.h, p.r)) { p.z = q.z1; p.vz = Math.max(0, p.vz); continue; }
      if (q.crush) this.hurt(1, { x: p.x - (q.x0 + q.x1) / 2, y: p.y - (q.y0 + q.y1) / 2, kind: "crush" });
      const ways = [[q.x1 + p.r + 0.01, p.y], [q.x0 - p.r - 0.01, p.y], [p.x, q.y1 + p.r + 0.01], [p.x, q.y0 - p.r - 0.01]].map(([x, y]) => [x, y, Math.hypot(x - p.x, y - p.y)]).sort((a, b) => a[2] - b[2]);
      const free = ways.find(([x, y]) => !this.world.hits(x, y, p.z + 0.05, p.z + p.h, p.r - 0.02)); if (free) { p.x = free[0]; p.y = free[1]; } else { p.z = q.z1; }
    }
  }
  liquidAt(x, y, z) { for (const l of this.level.liquids) if (x > l.x && x < l.x + l.w && y > l.y && y < l.y + l.d && z < l.z - 0.08 && z > l.z - 2.5) return l; return null; }
  danger(x, y, z) { const l = this.liquidAt(x, y, z - 0.1) || (z < 0 ? this.liquidAt(x, y, 0) : null); return !!l && l.kind >= 2; }
  shove(e, dx, dy) { const w = this.world; if (!w.hits(e.x + dx, e.y, e.z + 0.52, e.z + e.h, e.r)) { const f = w.floor(e.x + dx, e.y, e.z + 0.52, e.r); if (f <= e.z + 0.02) e.x += dx; } if (!w.hits(e.x, e.y + dy, e.z + 0.52, e.z + e.h, e.r)) { const f = w.floor(e.x, e.y + dy, e.z + 0.52, e.r); if (f <= e.z + 0.02) e.y += dy; } }
  fluids(dt) {
    const p = this.p; if (p.dead) return; const l = this.liquidAt(p.x, p.y, p.z); if (!l) return;
    if (l.kind < 2) { p.wet = true; if (l.flow[0] || l.flow[1]) this.shove(p, l.flow[0] * dt, l.flow[1] * dt); if (this.t % 0.3 < dt) this.emit("splash", { x: p.x, y: p.y, z: l.z, kind: l.kind }); return; }
    this.emit("splash", { x: p.x, y: p.y, z: l.z, kind: l.kind, big: true }); this.fall(l.kind === 2 ? "heat" : "fall");
  }
  fall(kind = "fall") {
    const p = this.p; if (p.dead) return; if (this.star <= 0) { p.hearts -= 1; this.damage++; } p.slam = false; this.emit("fall", { x: p.x, y: p.y, z: p.z, kind });
    if (p.hearts <= 0) { p.hearts = 0; return this.die(kind); }
    p.safe = this.outside(p.safe); this.place(p.safe); p.inv = 2; p.hold = 0.35;
  }
  // A black hole may have opened where the player last stood: finds solid ground well away from it
  outside(q) {
    for (const o of this.objs) {
      if (o.kind !== "hole" || Math.hypot(q.x - o.x, q.y - o.y) > Math.min(o.r * 0.7, 5)) continue;
      const a = Math.atan2(this.p.vy, this.p.vx) + Math.PI;
      for (const R of [Math.min(o.r * 0.85, 6), 4, 7]) for (let k = 0; k < 12; k++) { const t = a + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.52, x = o.x + Math.cos(t) * R, y = o.y + Math.sin(t) * R, z = this.world.floor(x, y, q.z + 1.2, 0.3); if (z > q.z - 1.2 && !this.danger(x, y, z) && [[0.6, 0], [-0.6, 0], [0, 0.6], [0, -0.6]].every(([i, j]) => this.world.floor(x + i, y + j, z + 0.6, 0.05) > z - 0.6)) return { x, y, z }; }
    }
    return q;
  }
  place(q) { const p = this.p; Object.assign(p, { x: q.x, y: q.y, z: q.z + 0.02, vx: 0, vy: 0, vz: 0, showZ: q.z, ground: true, on: null, dash: 0, slam: false, stun: 0, coyote: 0 }); this.emit("placed", p); }
  climb(dt) { const r = this.rise, p = this.p; if (!r.on) { if ((r.x === undefined || p.x > r.x) && (r.y === undefined || p.y > r.y) && this.time > 1 && !this.over) { r.on = true; this.emit("rise", r); } return; } if (this.over) return; const gap = p.z - r.z; r.z = Math.min(r.to, r.z + r.speed * (gap > 5 ? 2.4 : gap < 1.4 ? 0.6 : 1) * dt); if (p.z < r.z - 0.25 && !p.dead) { this.emit("splash", { x: p.x, y: p.y, z: r.z, kind: r.kind, big: true }); r.z = Math.max(r.from, Math.min(r.z, p.safe.z - 0.8)); this.fall("heat"); } }
  // ---------------------------------------------------------------- Damage
  hurt(n, o = {}) {
    const p = this.p; if (p.dead || p.inv > 0 || this.star > 0 || this.over || p.away || this.cut || !(n > 0) && o.kind !== "lock") return false;
    const tier = this.load.tier;
    if (tier >= 2 && o.kind === "heat" && (p.cool2 = !p.cool2)) { p.inv = 0.9; this.emit("resist", p); return false; }
    if (o.kind === "hook" && o.hook?.owner) o.hook.owner.pull = 0.5;
    if (o.kind === "lock") { p.lock = 2.6; this.emit("lock", p); }
    if (n > 0) {
      if (p.shield > 0) { p.shield--; this.emit("shield", p); if (tier >= 4) { this.blast(p.x, p.y, p.z + 0.5, 2, 3, { quiet: true }); } } else { p.hearts -= n; this.damage++; this.emit("hurt", p); }
    }
    p.inv = p.form >= 4 ? 1.7 : 1.4; const d = Math.hypot(o.x || 0, o.y || 0); p.slam = false;
    if (tier < 3 && n > 0 && o.kind !== "hook") { p.stun = 0.2; p.vx = d ? (o.x / d) * 5 : 0; p.vy = d ? (o.y / d) * 5 : 0; if (p.ground) p.vz = 3.2; p.ground = false; }
    this.combo = Math.floor(this.combo / 2); if (n > 0) this.freeze = 0.05;
    if (p.hearts <= 0) { p.hearts = 0; this.die(o.kind); }
    return true;
  }
  die(kind) { const p = this.p; if (p.dead) return; p.dead = true; p.animT = 0; p.pose = null; this.over = "dead"; this.overT = 0; this.emit("die", { kind, x: p.x, y: p.y, z: p.z }); }
  // Back at the last checkpoint after losing a life. Enemies go home, and "safe mode" protects Byte until the player acts
  respawn() { const p = this.p; p.dead = false; this.over = null; this.overT = 0; p.hearts = p.maxHearts; p.energy = this.stats.energyMax; p.lock = 0; p.anim = "idle"; this.shots.length = this.marks.length = this.rings.length = this.puddles.length = this.fallers.length = 0; this.combo = 0; p.safe = { ...this.spawn }; this.place(this.spawn); p.inv = 2; p.calm = { x: p.x, y: p.y };
    for (const f of this.foes) if (!f.arena && !f.boss && !f.minor && f.home) { Object.assign(f, { x: f.home.x, y: f.home.y, z: f.home.z, vx: 0, vy: 0, vz: 0, mode: "idle", mt: 0, anim: "move", awake: false, hidden: false, alpha: 1, did: 0 }); }
    if (this.rise) { this.rise.z = Math.max(this.rise.from, Math.min(this.rise.z, this.spawn.z - 3)); this.rise.on = false; } for (const o of this.objs) OBJECTS[o.kind].reset?.(this, o); if (this.boss) { const b = this.boss; this.boss = null; b.clean?.(this); createBoss(this, this.level.boss, b); } }
  hurtFoe(f, n, o = {}) {
    if (f.part) return f.part(this, n, o);
    if (f.inv > 0) return false;
    if (f.block && !o.stomp && o.shot) { const a = Math.atan2(-o.y, -o.x); let d = Math.abs(((a - f.a + Math.PI * 3) % (Math.PI * 2)) - Math.PI); if (d < f.block && !o.shot.blast) return "block"; }
    if (f.hidden) f.flash = 0.2;
    n *= f.armor ?? 1; f.hp -= n; f.flash = 0.09; if (f.mode === "idle" && f.type !== "corrupt_file") f.t += 0; f.range = 99;
    const k = f.d.tier === "elite" || f.heavy ? 0.3 : 1; f.kx += (o.x || 0) * k * 1.3; f.ky += (o.y || 0) * k * 1.3;
    if (f.hp <= 0) this.killFoe(f, false, o); else this.emit("foeHit", f);
    return true;
  }
  mult() { for (const [n, m] of COMBO) if (this.combo >= n) return m; return 1; }
  score(n, x, y, z, big) { this.points += n; this.emit("points", { n, x, y, z, big }); }
  hitCombo(n = 1) { this.combo += n; this.comboT = 3.4; this.best = Math.max(this.best, this.combo); }
  killFoe(f, self, o = {}) {
    const i = this.foes.indexOf(f); if (i < 0) return; this.foes.splice(i, 1); f.dead = true;
    if (f.fell) { this.kills++; return; }
    this.emit("foeDie", { f, dx: o.x || 0, dy: o.y || 0 }); this.kills++;
    // Helpers a boss calls in are worth points and bytes only up to a limit, so nobody can farm them
    const pay = !f.boss || (this.helpers = (this.helpers || 0) + 1) <= 15; if (!self) { this.hitCombo(); if (pay) this.score(SCORE[f.d.tier] * this.mult(), f.x, f.y, f.z + 1); } if (!pay) return;
    if (f.minor) return;
    const n = { basic: 3, advanced: 5, elite: 10 }[f.d.tier]; for (let k = 0; k < n; k++) this.dropBit(f.x, f.y, f.z + 0.4);
    const r = this.rand(), p = this.p, low = p.hearts < p.maxHearts; if (low && r < { basic: 0.07, advanced: 0.16, elite: 0.6 }[f.d.tier]) this.dropItem("heart", f.x, f.y, f.z); else if (r > 0.86 && p.weapons.length > 1) this.dropItem("energy", f.x, f.y, f.z);
    if (f.type === "leak_blob" && !f.small) for (const k of [-1, 1]) { const b = createFoe("leak_blob", f.x + k * 0.3, f.y - k * 0.3, f.z + 0.2, { hp: 1 }); b.small = b.minor = true; b.scale = 0.62; b.r = 0.27; b.vz = 4; b.ground = false; b.kx = k * 4; b.ky = -k * 4; b.inv = 0.3; b.arena = f.arena; this.foes.push(b); }
    if (f.type === "trojan_minion") { const b = createFoe("byte_bug", f.x, f.y, f.z + 0.3, {}); b.minor = true; b.inv = 0.4; b.vz = 5; b.ground = false; b.arena = f.arena; this.foes.push(b); }
  }
  dropBit(x, y, z) { const a = this.rand() * 6.28, v = 1 + this.rand() * 2; this.bits.push({ x, y, z, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: 4 + this.rand() * 2.5, t: 0, wait: 0.35, r: 0.1, h: 0.2 }); }
  dropItem(what, x, y, z) { this.items.push({ kind: "item", what, x, y, z: z + 0.3, vz: 5, vx: 0, vy: 0, r: 0.15, h: 0.4, t: 0, wait: 0.3, drop: true, life: 14 }); }
  // An explosion. foe: it hurts the player, otherwise it hurts enemies and breaks things
  blast(x, y, z, r, n, o = {}) {
    if (!o.quiet) this.emit("blast", { x, y, z, r, foe: o.foe }); else this.emit("counter", { x, y, z, r });
    if (o.foe) { const p = this.p; if (Math.hypot(p.x - x, p.y - y) < r + 0.1 && Math.abs(p.z + 0.4 - z) < r) this.hurt(1, { x: p.x - x, y: p.y - y, kind: "blast" }); }
    else for (const f of this.targets()) { const d = Math.hypot(f.x - x, f.y - y); if (d < r + f.r && Math.abs(f.z + f.h / 2 - z) < r + f.h / 2 && !(o.hits?.has(f) && f.hp <= 0)) this.hurtFoe(f, n, { x: ((f.x - x) / (d || 1)) * 3, y: ((f.y - y) / (d || 1)) * 3 }); }
    for (const q of [...this.things]) if (Math.hypot(q.x - x, q.y - y) < r + 0.55 && Math.abs(q.z + 0.4 - z) < r + 0.5 && !q.gone) OBJECTS[q.kind].hit(this, q, { blast: true, damage: 4, mine: !o.foe });
    if (o.burn) this.puddles.push({ x, y, z: this.world.floor(x, y, z + 0.3, 0.1), r: r * 0.9, t: 0, life: 2, kind: "burn", c: [1, 0.55, 0.15], tick: 0 });
  }
  slam(p, v) {
    const r = p.form >= 4 ? 2.6 : 1.7; this.emit("slam", { x: p.x, y: p.y, z: p.z, r }); this.freeze = 0.04;
    for (const f of this.targets()) if (Math.hypot(f.x - p.x, f.y - p.y) < r + f.r && Math.abs(f.z - p.z) < 1.3) this.hurtFoe(f, 3 * this.stats.damage, { x: (f.x - p.x) * 3, y: (f.y - p.y) * 3 });
    for (const q of [...this.things]) if (Math.hypot(q.x - p.x, q.y - p.y) < r * 0.75 && Math.abs(q.z + 0.5 - p.z) < 1.1 && !q.gone) OBJECTS[q.kind].hit(this, q, { blast: true, slam: true, damage: 9, mine: true });
    if (p.form >= 4) for (const e of this.shots) if (!e.mine && Math.hypot(e.x - p.x, e.y - p.y) < 3) e.t = 99;
    p.inv = Math.max(p.inv, 0.35); p.vz = 3;
  }
  // Does this shot touch a crate, button or cracked wall?
  shootThing(q) { if (!q.mine) return false; for (const o of this.things) { if (o.gone) continue; const b = o.box; if (b ? q.x > b.x0 - 0.15 && q.x < b.x1 + 0.15 && q.y > b.y0 - 0.15 && q.y < b.y1 + 0.15 && q.z > b.z0 - 0.1 && q.z < b.z1 + 0.25 : Math.hypot(o.x - q.x, o.y - q.y) < 0.45 && Math.abs(q.z - o.z - 0.3) < 0.6) { if (OBJECTS[o.kind].hit(this, o, q) !== false) return true; } } return false; }
  // ---------------------------------------------------------------- Danger on the floor
  area(x, y, z, r, n) { const p = this.p; if (Math.hypot(p.x - x, p.y - y) < r + p.r * 0.5 && p.z < z + 0.9 && p.z > z - 1) this.hurt(n, { x: p.x - x, y: p.y - y, kind: "blast" }); }
  ring(x, y, z, max, speed, c, n) { this.rings.push({ x, y, z, r: 0.4, max, speed, c, n }); }
  puddle(x, y, z, r, life, kind, c) { if (z > -5 && this.puddles.length < 60) this.puddles.push({ x, y, z, r, t: 0, life, kind, c }); }
  bomb(x, y, z, X, Y, time, look, r, o = {}) { const g = this.world.floor(X, Y, this.p.z + 1.5, 0.1), Z = g > -5 ? g : this.p.z; this.marks.push({ kind: 11, x: X, y: Y, z: Z, rx: r, ry: r, t: 0, life: time, c: [1, 0.25, 0.3] }); lob(this, x, y, z, X, Y, Z + 0.1, time, look, { ghost: true, calm: true, life: time, land: (s) => { s.area(X, Y, Z, r, 1); s.emit("splat", { x: X, y: Y, z: Z, r }); o.land?.(s, X, Y, Z); } }); }
  beamHit(l, w = 0.28) { const p = this.p, dx = Math.cos(l.a), dy = Math.sin(l.a), t = (p.x - l.x) * dx + (p.y - l.y) * dy; if (t < 0 || t > l.len) return; const z = l.z + (l.slope || 0) * t; if (Math.abs((p.x - l.x) * -dy + (p.y - l.y) * dx) < w + p.r && p.z < z + 0.2 && p.z + p.h > z - 0.1) this.hurt(1, { x: dx, y: dy, kind: "zap" }); }
  drop(x, y, z, o = {}) { this.fallers.push({ x, y, z, t: 0, wait: o.wait ?? 0.95, r: o.r ?? 0.55, top: z + 9, mat: o.mat, look: o.look, land: o.land }); this.marks.push({ kind: 13, x, y, z, rx: o.r ?? 0.55, ry: o.r ?? 0.55, t: 0, life: (o.wait ?? 0.95) + 0.12, c: [1, 0.3, 0.35] }); }
  zones(dt) {
    const p = this.p, keep = (l, f) => { let n = 0; for (const q of l) if (f(q)) l[n++] = q; l.length = n; };
    keep(this.marks, (m) => (m.t += dt) < m.life);
    keep(this.rings, (r) => { r.r += r.speed * dt; const d = Math.hypot(p.x - r.x, p.y - r.y); if (r.n && Math.abs(d - r.r) < 0.3 && p.z < r.z + 0.38 && p.z > r.z - 0.6) this.hurt(r.n, { x: p.x - r.x, y: p.y - r.y, kind: "blast" }); return r.r < r.max; });
    keep(this.puddles, (q) => { q.t += dt; if (q.kind === "burn") { q.tick -= dt; if (q.tick <= 0) { q.tick = 0.35; for (const f of this.targets()) if (Math.hypot(f.x - q.x, f.y - q.y) < q.r + f.r && Math.abs(f.z - q.z) < 1) this.hurtFoe(f, 0.8 * this.stats.damage, {}); } } else if (p.ground && Math.hypot(p.x - q.x, p.y - q.y) < q.r + 0.05 && Math.abs(p.z - q.z) < 0.3) { if (q.kind === "fire") this.hurt(1, { x: p.x - q.x, y: p.y - q.y, kind: "heat" }); else p.slow = q.kind === "web" ? 0.4 : 0.15; } return q.t < q.life; });
    keep(this.fallers, (f) => { f.t += dt; if (f.t < f.wait) return true; f.h = Math.max(0, 9 - (f.t - f.wait) * 26); if (f.h <= 0) { this.area(f.x, f.y, f.z, f.r, 1); this.emit("thud", f); f.land?.(this, f); return false; } return true; });
    for (const q of this.secrets) if (!q.found && p.x > q.x && p.x < q.x + q.w && p.y > q.y && p.y < q.y + q.d && !p.dead) { q.found = true; this.found.push(q.id); this.score(SCORE.secret, p.x, p.y, p.z + 1.6, true); this.emit("secret", q); }
  }
  // ---------------------------------------------------------------- Things to pick up
  pick(dt) {
    const p = this.p, pull = this.stats.magnet;
    const grab = (q, range) => { q.t += dt; if (q.wait > 0) q.wait -= dt;
      const dx = p.x - q.x, dy = p.y - q.y, dz = p.z + 0.4 - q.z, d = Math.hypot(dx, dy, dz * 0.8);
      if (!(q.wait > 0) && !p.dead && d < 0.62) return true;
      if (!(q.wait > 0) && range && d < range && !p.dead) q.fly = true;
      if (q.fly) { const v = Math.min(14, 5 + (range - d) * 3) * dt, k = Math.min(1, v / (d || 1)); q.x += dx * k; q.y += dy * k; q.z += dz * k; } else if (!q.still && q.vz !== undefined) { q.vz -= 18 * dt; if (Math.abs(q.vx) + Math.abs(q.vy) > 0.05) { const X = q.x + q.vx * dt, Y = q.y + q.vy * dt; if (!this.world.solid(X, Y, q.z + 0.2)) { q.x = X; q.y = Y; } } q.z += q.vz * dt; const g = this.world.floor(q.x, q.y, q.z + 0.4, 0.05) + 0.25; if (q.z <= g) { q.z = g; if (q.vz < -2) { q.vz *= -0.45; q.vx *= 0.5; q.vy *= 0.5; } else { q.still = g > -5; q.vz = 0; } } if (q.z < -6) q.t = 99; }
      return false; };
    let n = 0; const B = this.bits; for (const b of B) { if (Math.abs(b.x - p.x) + Math.abs(b.y - p.y) < 14 || !b.still) { if (grab(b, pull)) { this.bytes++; this.score(SCORE.byte, 0, 0, 0); this.emit("byte", b); continue; } if (b.t > 90 && !b.still) continue; } B[n++] = b; } B.length = n;
    n = 0; const I = this.items; for (const q of I) { if (grab(q, q.what === "floppy" || q.what === "gun" ? 0 : pull * 0.7) && this.take(q)) continue; if (q.life && q.t > q.life) continue; I[n++] = q; } I.length = n;
  }
  take(q) {
    const p = this.p, st = this.stats;
    if (q.what === "heart") { if (p.hearts >= p.maxHearts) { this.score(200, q.x, q.y, q.z + 0.6); } else p.hearts = Math.min(p.maxHearts, p.hearts + 1); }
    else if (q.what === "armor") { if (p.shield >= p.maxShield) this.score(200, q.x, q.y, q.z + 0.6); else p.shield++; }
    else if (q.what === "energy") p.energy = Math.min(st.energyMax, p.energy + 60);
    else if (q.what === "star") this.star = 9;
    else if (q.what === "life") this.emit("life");
    else if (q.what === "usb_key") p.keys[q.id] = true;
    else if (q.what === "gun") { if (!p.weapons.includes(q.n)) { p.weapons.push(q.n); p.weapons.sort((a, b) => a - b); this.gunsNew.push(q.n); } p.weapon = q.n; p.energy = st.energyMax; }
    else if (q.what === "heart_max") { if (!q.old) { this.found.push(q.key); if (p.maxHearts < 10) p.maxHearts++; } p.hearts = p.maxHearts; }
    else if (q.what === "fragment") { if (!q.old) this.found.push(q.key); this.score(SCORE.fragment, q.x, q.y, q.z + 0.6); }
    else if (q.what === "floppy") { const n = q.n; if (!this.disks[n]) { this.newDisks[n] = true; this.disks[n] = true; this.score(SCORE.disk, q.x, q.y, q.z + 0.8, true); } else this.score(100, q.x, q.y, q.z + 0.8); this.freeze = 0.08; }
    this.emit("take", { what: q.what, n: q.n, old: q.old, x: q.x, y: q.y, z: q.z }); return true;
  }
  win(how = "goal") { if (this.over) return; this.over = how; this.overT = 0; const p = this.p; p.vx = p.vy = 0; p.pose = "celebrate"; p.animT = 0; this.shots = this.shots.filter((q) => q.mine); this.emit("win", how); }
  live(id) { return this.foes.some((f) => f.arena === id); }
}
