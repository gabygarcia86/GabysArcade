/*
 * Everything in a level that isn't an enemy: platforms, doors, traps, crates and so on. init() runs
 * once, step() every tick, hit() when a shot, explosion or slam reaches it, reset() after a lost life.
 */
import { createFoe } from "./enemies.js";
const near = (p, o, r, up = 0.9) => Math.hypot(p.x - o.x, p.y - o.y) < r && p.z > o.z - 0.3 && p.z < o.z + up;
const over = (p, o, w = o.w, d = o.d, x = o.x, y = o.y) => p.x > x && p.x < x + w && p.y > y && p.y < y + d;
const mover = (s, o, h) => { o.box = { x0: o.x, y0: o.y, x1: o.x + o.w, y1: o.y + o.d, z0: o.z - h, z1: o.z, dx: 0, dy: 0, dz: 0, obj: o }; s.world.movers.push(o.box); };
const moveTo = (b, x, y, z) => { b.dx = x - b.x0; b.dy = y - b.y0; b.dz = z - b.z1; b.x0 += b.dx; b.x1 += b.dx; b.y0 += b.dy; b.y1 += b.dy; b.z0 += b.dz; b.z1 += b.dz; };
const cycle = (s, o) => { const T = o.on + o.off, t = (s.t + o.phase) % T; o.warm = t > o.off - 0.45 && t < o.off; return t >= o.off; };
const live = (s, o) => (o.need ? !!s.flags[o.need] : true) && !(o.off2 && s.flags[o.off2]);
export const PHASE = 2.6; // seconds each block color is solid
export const phaseOf = (s) => { const t = s.t % (PHASE * 2); return { on: t < PHASE ? 0 : 1, left: PHASE - (t % PHASE) }; };
const breakBox = (s, o) => { s.world.removeBox(o.box); o.gone = true; s.shaky = 1.5; s.things.splice(s.things.indexOf(o), 1); s.objs.splice(s.objs.indexOf(o), 1); };
const LOOT = { bits: 14, file: 3 };
export const OBJECTS = {
  goal: { init(s, o) { if (o.hidden) o.closed = true; }, step(s, o) { if (o.closed) { if (s.flags[o.hidden] === true) { o.closed = false; s.emit("open", o); } return; } if (!s.p.dead && !s.over && near(s.p, o, 0.62, 1)) s.win("goal"); } },
  crate: {
    init(s, o) { o.box = { x0: o.x - 0.47, x1: o.x + 0.47, y0: o.y - 0.47, y1: o.y + 0.47, z0: o.z, z1: o.z + 0.88, obj: o }; s.world.addBox(o.box); o.hp = o.type === "steel" ? 1 : 2; },
    step(s, o, dt) { if (o.fuse > 0 && (o.fuse -= dt) <= 0) { breakBox(s, o); s.blast(o.x, o.y, o.z + 0.4, 1.9, 6, {}); s.blast(o.x, o.y, o.z + 0.4, 1.5, 0, { foe: true, quiet: true }); return; } if (s.shaky > 0) { const f = s.world.floor(o.x, o.y, o.z + 0.02, 0.4, {}); if (f < o.z - 0.02) { o.z = Math.max(f, o.z - 5 * dt); o.box.z0 = o.z; o.box.z1 = o.z + 0.88; if (o.z < -5) breakBox(s, o); } } },
    hit(s, o, q) {
      if (o.type === "steel" && !q.blast) { s.emit("clank", q); return true; }
      if (o.type === "bomb") { if (!o.fuse) { o.fuse = q.blast ? 0.16 : 0.5; s.emit("fuse", o); } return true; }
      o.hp -= q.damage || 1; o.flash = s.t; if (o.hp > 0) { s.emit("crateHit", o); return true; }
      breakBox(s, o); s.emit("crate", o); s.score(20, o.x, o.y, o.z + 1); for (let i = 0; i < (LOOT[o.type] ?? 4); i++) s.dropBit(o.x, o.y, o.z + 0.4); if (o.loot) s.dropItem(o.loot, o.x, o.y, o.z); return true;
    },
  },
  chest: {
    init(s, o) { o.box = { x0: o.x - 0.43, x1: o.x + 0.43, y0: o.y - 0.33, y1: o.y + 0.33, z0: o.z, z1: o.z + 0.6 }; s.world.addBox(o.box); },
    step(s, o) { if (!o.open && Math.hypot(s.p.x - o.x, s.p.y - o.y) < 1 && Math.abs(s.p.z - o.z) < 0.9) OBJECTS.chest.hit(s, o); },
    hit(s, o) { if (o.open) return true; o.open = s.t; s.emit("chest", o); for (const l of [].concat(o.loot || "bits")) { if (l === "bits") for (let i = 0; i < 20; i++) s.dropBit(o.x, o.y, o.z + 0.7); else s.dropItem(l, o.x, o.y, o.z + 0.5); } return true; },
  },
  crack: {
    init(s, o) { o.box = { x0: o.x, y0: o.y, x1: o.x + o.w, y1: o.y + o.d, z0: o.z, z1: o.z + o.h, obj: o }; s.world.addBox(o.box); o.hp = 4; Object.assign(o, { X: o.x, Y: o.y, x: o.x + o.w / 2, y: o.y + o.d / 2 }); },
    hit(s, o, q) { o.hp -= q.blast ? 9 : q.damage || 1; o.flash = s.t; if (o.hp > 0) { s.emit("crateHit", o); return true; } breakBox(s, o); s.emit("wall", o); s.score(50, o.x, o.y, o.z + 1); return true; },
  },
  spring: { init(s, o) { o.hop = -9; }, step(s, o) { const p = s.p; if (!p.dead && Math.hypot(p.x - o.x, p.y - o.y) < 0.58 && p.z > o.z - 0.1 && p.z < o.z + 0.55 && p.vz <= 0.1) { p.z = o.z + 0.55; p.vz = o.power; p.ground = false; p.on = null; p.coyote = 0; p.jumps = 0; p.cutable = false; p.slam = false; p.dash = 0; o.hop = s.t; s.emit("spring", o); } } },
  fan: { step(s, o, dt) { const p = s.p; o.live = live(s, o) && (!o.on || (s.t + (o.phase || 0)) % (o.on + o.off) < o.on); if (!o.live || p.dead || p.slam) return; if (Math.abs(p.x - o.x) < 1 && Math.abs(p.y - o.y) < 1 && p.z > o.z - 0.2 && p.z < o.z + o.high + 1) { const want = Math.max(-2.5, Math.min(6.6, (o.z + o.high - p.z) * 3.2)); p.vz += (want - p.vz) * Math.min(1, dt * 7) + 26 * dt; p.ground = false; p.on = null; p.coyote = 0; p.jumps = 0; p.dashes = 1; p.cutable = false; if (s.t % 0.5 < dt) s.emit("updraft", o); } } },
  belt: { step(s, o, dt) { if (!live(s, o)) return; for (const e of [s.p, ...s.foes]) if (e.ground && over(e, o, o.w, o.d, o.x - o.w / 2, o.y - o.d / 2) && Math.abs(e.z - o.z) < 0.12) s.shove(e, o.dir[0] * o.speed * dt, o.dir[1] * o.speed * dt); } },
  spin: { step(s, o, dt) { for (const e of [s.p, ...s.foes]) { const dx = e.x - o.x, dy = e.y - o.y, d = Math.hypot(dx, dy); if (e.ground && d < o.r && Math.abs(e.z - o.z) < 0.12) { const w = (o.speed / o.r) * dt; s.shove(e, -dy * w, dx * w); } } } },
  plat: {
    init(s, o) { mover(s, o, o.thick); o.home = [o.x, o.y, o.z]; o.leg = 0; o.k = 0; o.rest = o.wait; o.back = false; if (o.phase) for (let i = 0; i < o.phase * 60; i++) OBJECTS.plat.step(s, o, 1 / 60); },
    step(s, o, dt) {
      const b = o.box; if (o.ride && !o.going) { if (s.p.on === b) { o.going = true; o.rest = 0.25; s.emit("click", o); } else { moveTo(b, b.x0, b.y0, b.z1); return; } }
      if (!live(s, o)) { moveTo(b, b.x0, b.y0, b.z1); return; }
      if (o.rest > 0) { o.rest -= dt; moveTo(b, b.x0, b.y0, b.z1); return; }
      const n = o.path.length, i = o.leg, j = o.loop ? (i + 1) % n : o.back ? i - 1 : i + 1, A = o.path[i], B = o.path[j], L = Math.hypot(B[0] - A[0], B[1] - A[1], B[2] - A[2]) || 0.01; o.k += (o.speed * dt) / L;
      if (o.k >= 1) { o.k = 0; o.leg = j; o.rest = o.wait; if (!o.loop && (j === n - 1 || j === 0)) o.back = j !== 0; if (o.once && j === n - 1) { o.rest = 1e9; } }
      const t = o.k, P = o.path[o.k ? i : o.leg], Q = o.path[o.k ? j : o.leg], e = t * t * (3 - 2 * t); moveTo(b, o.home[0] + P[0] + (Q[0] - P[0]) * e, o.home[1] + P[1] + (Q[1] - P[1]) * e, o.home[2] + P[2] + (Q[2] - P[2]) * e);
    },
    reset(s, o) { if (o.ride) { o.going = false; o.leg = 0; o.k = 0; o.back = false; o.rest = 0; moveTo(o.box, ...o.home); } },
  },
  drop: { init(s, o) { mover(s, o, 0.5); o.state = 0; }, step(s, o, dt) { const b = o.box; b.dx = b.dy = 0; if (o.state === 0 && s.p.on === b) { o.state = 1; o.c = 0; s.emit("crumble", o); } if (o.state === 1) { o.c += dt; if (o.c > (o.hold || 0.55)) { o.state = 2; o.v = 0; } } else if (o.state === 2) { o.v += 24 * dt; b.dz = -o.v * dt; b.z0 += b.dz; b.z1 += b.dz; if (b.z1 < o.z - 9) { o.state = 3; o.c = 0; b.off = true; } } else if (o.state === 3) { o.c += dt; if (o.c > 2.2) { b.z1 = o.z; b.z0 = o.z - 0.5; b.off = false; o.state = 0; s.emit("restore", o); } } } },
  phase: { init(s, o) { mover(s, o, o.h); }, step(s, o) { const q = phaseOf(s); o.box.off = q.on !== o.color; o.left = q.left; } },
  button: {
    init(s, o) { if (o.time) o.left = 0; (s.need ||= {})[o.id] = (s.need[o.id] || 0) + 1; },
    step(s, o, dt) { if (o.down && o.time) { o.left -= dt; if (o.left <= 0) { o.down = false; s.flags[o.id] = false; s.emit("click", o); } else if (o.left < 2 && o.left % 0.4 < dt) s.emit("tick", o); } if (!o.down && !s.p.dead && near(s.p, o, 0.62, 0.35) && s.p.ground) OBJECTS.button.press(s, o); },
    press(s, o) { o.down = true; o.left = o.time; const all = s.objs.filter((q) => q.kind === "button" && q.id === o.id).every((q) => q.down); if (all) s.flags[o.id] = true; s.emit("button", { ...o, all }); },
    hit(s, o) { if (o.shot && !o.down) { OBJECTS.button.press(s, o); return true; } return false; },
  },
  gate: { // opens downwards. lock: open at first, closed while its fight lasts
    init(s, o) { mover(s, o, 0); o.box.z0 = o.z; o.box.z1 = o.z + o.h; o.k = 1; if (o.lock) { o.k = 0; o.box.off = true; } }, step(s, o, dt) { const shut = o.lock ? s.flags[o.id] === "fight" : s.flags[o.id] !== true, was = o.k; o.k = Math.max(0, Math.min(1, o.k + (shut ? 5 : -2.2) * dt)); if (was === 1 && o.k < 1) s.emit("gate", { x: o.x + o.w / 2, y: o.y + o.d / 2, z: o.z }); const b = o.box; b.off = o.k < 0.25; b.dx = b.dy = b.dz = 0; b.z1 = o.z + o.h * o.k; b.z0 = o.z - 0.01; },
  },
  door: { init(s, o) { o.box = { x0: o.x - 1, x1: o.x + 1, y0: o.y - 0.3, y1: o.y + 0.3, z0: o.z, z1: o.z + 2 }; s.world.addBox(o.box); }, step(s, o) { if (o.open) return; if (Math.hypot(s.p.x - o.x, (s.p.y - o.y) * 1.2) < 1.5 && Math.abs(s.p.z - o.z) < 1) { if (s.p.keys[o.id]) { o.open = s.t; s.world.removeBox(o.box); s.emit("door", o); } else if (!(o.told > s.t)) { o.told = s.t + 4; s.emit("locked", o); } } } },
  laser: { step(s, o) { o.live = live(s, o) && (o.off ? cycle(s, o) : true); if (!o.live) return; const p = s.p, L = Math.hypot(o.X - o.x, o.Y - o.y), dx = (o.X - o.x) / L, dy = (o.Y - o.y) / L, t = (p.x - o.x) * dx + (p.y - o.y) * dy; if (t < 0 || t > L || Math.abs((p.x - o.x) * -dy + (p.y - o.y) * dx) > p.r + 0.06) return; const a = o.z + o.high, lo = p.z, hi = p.z + p.h; if ((lo < a + 0.08 && hi > a) || (o.tall && lo < a + 0.95 && hi > a)) { const k = Math.sign((p.x - o.x) * -dy + (p.y - o.y) * dx) || 1; s.hurt(1, { x: -dy * k, y: dx * k, kind: "zap" }); } } },
  vent: { step(s, o, dt) { o.live = live(s, o) && cycle(s, o); if (o.live && near(s.p, o, 0.62, 1.5)) s.hurt(1, { x: s.p.x - o.x, y: s.p.y - o.y, kind: "heat" }); if (o.live && !o.was) s.emit("vent", o); o.was = o.live; } },
  tesla: { init(s, o) { o.box = { x0: o.x - 0.3, x1: o.x + 0.3, y0: o.y - 0.3, y1: o.y + 0.3, z0: o.z, z1: o.z + 1.35 }; s.world.addBox(o.box); }, step(s, o) { o.live = live(s, o) && cycle(s, o); if (!live(s, o)) o.warm = false; if (o.live && near(s.p, o, o.r, 1.4)) s.hurt(1, { x: s.p.x - o.x, y: s.p.y - o.y, kind: "zap" }); if (o.live && !o.was) s.emit("tesla", o); o.was = o.live; } },
  crusher: { init(s, o) { mover(s, o, 0); o.box.crush = true; o.tall = o.tall || 1; o.box.z0 = o.z + o.lift; o.box.z1 = o.z + o.lift + o.tall; }, step(s, o) { const b = o.box, T = o.period, t = (s.t + o.phase) % T, was = o.off; o.shake = t > T * 0.45 && t < T * 0.62; o.off = t < T * 0.62 ? 1 : t < T * 0.67 ? 1 - (t - T * 0.62) / (T * 0.05) : t < T * 0.8 ? 0 : (t - T * 0.8) / (T * 0.2); if (o.off === 0 && was > 0) s.emit("crush", { x: o.x + o.w / 2, y: o.y + o.d / 2, z: o.z }); b.dx = b.dy = 0; b.z0 = o.z + 0.02 + o.lift * o.off; b.z1 = b.z0 + o.tall; b.dz = 0; } },
  glitch: { init(s, o) { o.home = [o.x, o.y, o.z]; o.leg = 0; }, step(s, o, dt) { const q = o.path[o.leg % o.path.length], X = o.home[0] + q[0], Y = o.home[1] + q[1], Z = o.home[2] + (q[2] || 0), d = Math.hypot(X - o.x, Y - o.y, Z - o.z), v = o.speed * dt; if (d <= v) { o.leg++; o.x = X; o.y = Y; o.z = Z; } else { o.x += ((X - o.x) / d) * v; o.y += ((Y - o.y) / d) * v; o.z += ((Z - o.z) / d) * v; } if (near(s.p, o, 0.55, 0.75)) s.hurt(1, { x: s.p.x - o.x, y: s.p.y - o.y, kind: "touch" }); } },
  rain: { init(s, o) { o.next = 1; }, step(s, o, dt) { const p = s.p; if (!live(s, o) || !over(p, o) || p.dead || s.over) return; if ((o.next -= dt) > 0) return; o.next = o.every * (0.8 + s.rand() * 0.4); const a = s.rand() * 6.28, r = s.rand() < 0.55 ? 0 : 1 + s.rand() * 2.5, x = Math.floor(p.x + p.vx * 0.5 + Math.cos(a) * r) + 0.5, y = Math.floor(p.y + p.vy * 0.5 + Math.sin(a) * r) + 0.5, z = s.world.floor(x, y, p.z + 1.6, 0.2); if (z > -2) s.drop(x, y, z, { mat: o.mat }); } },
  hole: { step(s, o, dt) { const p = s.p, d = Math.hypot(p.x - o.x, p.y - o.y); if (p.dead || s.over || Math.abs(p.z - o.z) > 2 || d > o.r) return; if (d < 0.5 && p.z < o.z + 0.9) { s.emit("warp", p); s.fall("hole"); return; } const k = o.pull * (1 - d / o.r) * (p.dash > 0 ? 0 : 1); s.shove(p, ((o.x - p.x) / d) * k * dt, ((o.y - p.y) / d) * k * dt); } },
  port: { step(s, o, dt) { const p = s.p; if (o.lock) { if (Math.hypot(p.x - o.x, p.y - o.y) > 1.1 || Math.abs(p.z - o.z) > 1) o.lock = false; return; } o.c = !p.dead && near(p, o, 0.6, 0.6) && p.ground ? (o.c || 0) + dt : 0; if (o.c > 0.28) { const b = s.objs.find((q) => q.kind === "port" && q.id === o.id && q !== o); o.c = 0; if (b) { s.emit("warp", p); s.place({ x: b.x, y: b.y, z: b.z + 0.25 }); p.safe = { x: b.x, y: b.y, z: b.z + 0.25 }; b.lock = true; p.inv = Math.max(p.inv, 0.6); s.emit("warp", p); } } } },
  portal: { step(s, o) { if (!s.p.dead && !s.over && near(s.p, o, 0.6, 1.1)) { s.to = o.to; s.win("portal"); } } },
  check: { step(s, o) { if (!o.done && !s.p.dead && near(s.p, o, 1.15, 1.6) && s.p.ground) { for (const q of s.objs) if (q.kind === "check") q.live = false; o.done = o.live = true; o.at = s.t; s.spawn = { x: s.p.x, y: s.p.y, z: s.p.z }; s.p.hearts = Math.min(s.p.maxHearts, s.p.hearts + 1); s.p.energy = s.stats.energyMax; s.emit("check", o); } } },
  sign: { step(s, o) { o.near = near(s.p, o, 1.5, 1.2); if (o.near && !o.was) s.emit("sign", o); o.was = o.near; } },
  pip: { step(s, o, dt) { const n = Math.hypot(s.p.x - o.x, s.p.y - o.y) < 2.3 && Math.abs(s.p.z - o.z) < 1.5; if (n) { if (!o.near) { o.line = o.line === undefined ? 0 : (o.line + 1) % o.lines.length; o.c = 0; s.emit("talk", { who: "PIP", text: o.lines[o.line], o }); } else if ((o.c += dt) > 4.2 && o.line < o.lines.length - 1) { o.line++; o.c = 0; s.emit("talk", { who: "PIP", text: o.lines[o.line], o }); } } o.near = n; } },
  arena: {
    init(s, o) { o.wave = -1; for (const w of o.waves) s.foeTotal += w.length; },
    step(s, o, dt) {
      if (o.done) return; const p = s.p;
      if (o.wave < 0) { if (p.dead || !over(p, o, o.w - 1.2, o.d - 1.2, o.x + 0.6, o.y + 0.6) || Math.abs(p.z - (o.z ?? p.z)) > 2) return; s.flags[o.id] = "fight"; o.wave = 0; o.c = 0.6; o.sent = false; s.emit("fight", o); return; }
      if (o.c > 0) { o.c -= dt; if (o.c <= 0) { for (const [type, x, y, more] of o.waves[o.wave]) { const X = x + 0.5, Y = y + 0.5, z = s.world.floor(X, Y, (o.z ?? p.z) + 3, 0.3), f = createFoe(type, X, Y, z, more); f.arena = o.id; f.awake = true; f.inv = 0.5; f.born = s.t; s.foes.push(f); s.emit("spawn", f); } o.sent = true; } return; }
      if (o.sent && !s.live(o.id)) { o.wave++; o.sent = false; if (o.wave >= o.waves.length) { o.done = true; s.flags[o.id] = true; s.hitCombo(3); s.score(500, p.x, p.y, p.z + 1.8, true); s.emit("cleared", o); if (o.loot) s.dropItem(o.loot, o.x + o.w / 2, o.y + o.d / 2, o.z ?? p.z); } else o.c = 0.8; }
    },
    reset(s, o) { if (o.wave >= 0 && !o.done) { s.foes = s.foes.filter((f) => f.arena !== o.id); o.wave = -1; s.flags[o.id] = false; } },
  },
};
