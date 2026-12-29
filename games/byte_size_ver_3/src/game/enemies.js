/*
 * The 22 enemies. FOES in config.js gives each one its numbers and an `ai`; the ways to behave are in AI
 * below. Ground enemies move with the same Body as Byte, so walls, ramps and moving platforms work for them too.
 */
import { gfx } from "../core/gfx.js";
import { FOES, POINTS, AREAS } from "../config.js";
import { Actor } from "./actor.js";
import { Body, MOVE } from "./body.js";
import { G } from "./state.js";
import { hurt } from "./player.js";
import { blast } from "./combat.js";
import { shoot, burst, bits, puff, ring, spark, blob } from "./fx.js";
import { sound, sfx } from "../core/audio.js";
import { clamp } from "./world.js";
import { shake } from "./camera.js";
import { T, surface } from "../core/gfx.js";
export const FOE_NAMES = (L) => [...new Set(L.foes.map((f) => f.k))].map((k) => `enemy_${k}`);
const rnd = (a, b) => a + Math.random() * (b - a), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), inp = { mx: 0, mz: 0, jump: false, hold: true, dash: false };
export const toughness = () => { const L = G.level; return L.matrix ? 2.6 : 1 + 0.35 * ((L.n || +String(L.id).replace(/\D/, "")[0] || 1) - 1); };

export class Foe {
  constructor(o, extra = {}) {
    const F = (this.F = FOES[o.k]); Object.assign(this, { k: o.k, x: o.x, y: o.y, z: o.z, r: F.r, h: F.h, s: F.scale, on: true, state: "idle", t: 0, wait: rnd(0.5, 2), yaw: rnd(-3, 3), kx: 0, kz: 0, hidden: false, home: G.level.plats[o.home], hx: o.x, hy: o.y, hz: o.z, seen: false, stun: 0, dir: 0, vy: 0, tough: true }, extra);
    this.hp = this.max = F.hp * toughness() * (this.small ? 0.35 : 1); if (this.small) { this.s *= 0.62; this.r *= 0.65; this.h *= 0.65; } this.b = new Body(this.x, this.y + 0.05, this.z); this.b.r = Math.min(0.9, this.r); this.b.h = this.h; this.b.noSpring = true; this.a = new Actor(`enemy_${o.k}`); this.a.root.scale.setScalar(this.s); gfx.scene.add(this.a.root); this.a.play("idle"); this.alt = this.y + (F.fly || 0); if (F.fly) this.y = this.alt; if (F.ai === "mimic") { this.state = "hide"; this.a.play("hide"); } if (F.ai === "popup") { this.state = "closed"; this.hidden = true; } this.a.root.visible = false; this.place();
  }
  go(s) { this.state = s; this.t = 0; }
  place() { const r = this.a.root; r.position.set(this.x, this.y + (this.bob || 0), this.z); r.rotation.y = this.yaw; }
  face(dx, dz, dt, v = 7) { this.yaw += clamp(wrap(Math.atan2(dx, dz) - this.yaw), -v * dt, v * dt); }
  // Walks on the ground. Stops at ledges unless `brave`
  walk(dx, dz, speed, dt, brave) {
    const b = this.b, l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l; let ok = speed > 0.01; if (ok && !brave && b.ground) { const n = b.r + 0.45, f = G.world.floorBelow(b.x + dx * n, b.y + 0.5, b.z + dz * n, 0.05); if (!f || f.y < b.y - 0.9) ok = false; } const k = this.stun > 0 ? 0 : speed / MOVE.run; inp.mx = ok ? dx * k : 0; inp.mz = ok ? dz * k : 0; const y = b.yaw; b.step(G.world, inp, dt); b.yaw = y; this.x = b.x; this.y = b.y; this.z = b.z; return ok;
  }
  jump(vy, vx = 0, vz = 0) { const b = this.b; b.vy = vy; b.vx = vx; b.vz = vz; b.ground = null; b.air = 1; b.jumps = 2; }
  fly(tx, ty, tz, v, dt) { const dx = tx - this.x, dy = ty - this.y, dz = tz - this.z, d = Math.hypot(dx, dy, dz) || 1, s = Math.min(v * dt, d), w = G.world.ray(this.x, this.y + this.h / 2, this.z, dx / d, dy / d, dz / d, s + this.r); const m = w < s + this.r ? Math.max(0, w - this.r) : s; this.x += (dx / d) * m; this.y += (dy / d) * m; this.z += (dz / d) * m; return d; }
  push(dx, dz, v) { if (this.r > 1) v *= 0.25; this.kx = dx * v; this.kz = dz * v; this.stun = Math.max(this.stun, 0.18); if (!this.F.fly) { this.b.vx += dx * v; this.b.vz += dz * v; } }
  hit(dmg, o = {}) {
    if (!this.on) return; if (this.state === "hide" || this.state === "closed") { this.go("wake"); this.hidden = false; sound("ambush", this); } if (this.F.armor && !o.heavy) { dmg *= 0.45; if (!o.quiet) sound("clank", this, { vol: 0.5 }); } this.hp -= dmg; this.seen = true; this.a.flash(1, 1, 1, 0.1); if (!o.quiet) sound("hit", this, { vol: 0.5 });
    const l = Math.hypot(o.x || 0, o.z || 0); if (l) this.push(o.x / l, o.z / l, o.heavy ? 6 : 2.2); if (this.hp <= 0) return this.die(o); if (this.F.ai !== "bomb" && (dmg > this.max * 0.2 || o.heavy) && this.r < 1 && !["rush", "dive", "beam"].includes(this.state)) { this.a.play("hurt", { once: true, again: true, fade: 0.05 }); this.stun = Math.max(this.stun, 0.22); }
  }
  die(o = {}) {
    if (!this.on) return; this.on = false; this.gone = 0; this.a.play("die", { once: true, fade: 0.06 }); this.a.dissolve(1, 1.5); this.a.uniform("uCut", 0); const c = { x: this.x, y: this.y + this.h * 0.5, z: this.z }, acc = AREAS[G.level.area].accent; burst(c, [0xffffff, acc, 0xff5de8], this.r > 1 ? 40 : 18, { speed: this.r > 1 ? 9 : 6 }); bits(c, 0x5dffb0, this.r > 1 ? 24 : 9); ring(this, acc, 1.6 + this.r, 0.4); sound(o.stomp ? "stompFoe" : "kill", this); if (this.r > 1) { sound("bigBoom", this); shake(0.5); G.stop = 0.08; }
    if (!o.lost) { G.objs?.drop(this.x, this.y, this.z, Math.ceil((this.F.bytes + (this.loot || 0)) * (this.small ? 0.4 : 1))); G.onKill?.(this); if (this.F.split && !this.small) { for (const q of [-1, 1]) { const f = new Foe({ k: this.k, x: this.x + q * 0.5, y: this.y, z: this.z, home: 0 }, { small: true, home: this.home, seen: true }); f.jump(6, q * 4, rnd(-2, 2)); f.a.root.visible = true; G.foes.push(f); } sound("rise", this); } if (Math.random() < 0.06 + (G.hp <= 2 ? 0.16 : 0)) G.objs?.gift("heart", this); }
    if (this.F.ai === "bomb" && !o.lost) blast(this, 2.6, 1, { foe: true, all: true, foeDmg: 40, skip: this });
  }
  update(dt) {
    if (!this.on) { this.gone += dt; this.a.update(dt); return this.gone < 1.4; } const b = G.body, dx = b.x - this.x, dz = b.z - this.z, dy = b.y - this.y, d = Math.hypot(dx, dz); this.t += dt; this.stun = Math.max(0, this.stun - dt); if (this.F.fly && (this.kx || this.kz)) { this.x += this.kx * dt; this.z += this.kz * dt; this.kx *= Math.exp(-7 * dt); this.kz *= Math.exp(-7 * dt); }
    const sight = this.F.sight * (this.seen ? 1.8 : 1), see = !G.dead && d < sight && Math.abs(dy - (this.F.fly || 0) * 0.5) < 4.5; if (see && !this.seen && !["hide", "closed"].includes(this.state)) { this.seen = true; sound("spot", this, { vol: 0.5 }); spark("star", this.x, this.y + this.h + 0.7, this.z, 0, 0.6, 0, 0xffe14d, 0.8, 0.5, { gravity: 0 }); this.wait = 0.35; } if (!see && this.seen && d > sight + 5) this.seen = false; if (this.wait > 0) this.wait -= dt;
    AI[this.F.ai](this, dt, see && this.stun <= 0, d, dx, dz, dy); if (this.x !== this.x) return false; if (this.y < G.level.seaY + 0.5 || (!this.F.fly && this.y < this.hy - 25)) { this.die({ lost: true }); return true; }
    this.place(); this.a.update(dt); if (!this.hidden && !this.F.fly) blob(this.x, this.y, this.z, this.r * 1.1); else if (this.F.fly && gfx.q.blob) { const f = G.world.floorBelow(this.x, this.y, this.z, 0.1); if (f && this.y - f.y < 8) blob(this.x, f.y, this.z, this.r * 0.8); }
    this.touch(d, dy); return true;
  }
  // Byte and the enemy meet: a jump on the head, a dash through it, or a bump
  touch(d, dy) {
    const b = G.body; if (this.hidden || G.dead || d > this.r + b.r + 0.05 || dy > this.h + 0.1 || dy < -b.h) return;
    if (b.vy < -1.5 && dy > this.h * 0.5 && this.state !== "hide") { b.vy = 10.5; b.jumps = 1; b.ground = null; b.dashed = false; G.hero.squash = -0.2; if (this.F.armor) { sound("clank", this); this.hit(1, { quiet: true }); } else { sound("stomp", this); this.hit(26 * (1 + 0.35 * G.hero.form), { stomp: true, quiet: true }); } ring({ x: b.x, y: b.y, z: b.z }, 0xffffff, 1.4, 0.25); this.stun = 0.4; this.a.play("hurt", { once: true, again: true, fade: 0.04 }); return; }
    if (b.dash > 0 && G.canRam) { if (!this.rammed || this.t - this.rammed > 0.4) { this.rammed = this.t; this.hit(45 * (1 + 0.3 * G.hero.form), { x: b.vx, z: b.vz, heavy: true }); G.stop = 0.04; } return; }
    if (this.stun > 0.05 || this.harmless) return; if (this.F.ai === "thief" && !this.loot) { const n = Math.min(12, G.run.bytes); if (n > 0) { G.run.bytes -= n; this.loot = n * 2; G.ui.bytes(); G.ui.toast(`The Data Thief took ${n} Bytes! Catch it to get them back.`, "warn"); sfx("steal"); this.go("flee"); G.hurtT = Math.max(G.hurtT, 0.6); return; } }
    if (hurt(this.F.dmg, this)) { this.a.play("attack", { once: true, again: true }); if (this.r < 1) this.push(-(b.x - this.x), -(b.z - this.z), 3); }
  }
  dispose() { this.a.dispose(); this.line?.removeFromParent(); this.line?.geometry.dispose(); this.line?.material.dispose(); }
}
const tell = (f, t, len) => { f.a.uniform("uGlow", 2.4 + Math.sin(t * 34) * 2.2 + 2); if (t > len) f.a.uniform("uGlow", 2.4); };
// Where a strolling enemy goes next
function stroll(f, dt) {
  const P = f.home; if (f.state === "idle") { f.a.play("idle"); if (!f.F.fly) f.walk(0, 0, 0, dt); if (f.t > 1.2 + (f.wait2 || 0)) { f.wait2 = rnd(0, 1.6); const a = rnd(0, 6.28), m = P ? Math.max(0.5, Math.min(P.w, P.l) / 2 - f.r - 0.6) : 2, u = rnd(0, m); f.tx = (P && !G.world.solids[P.s].m ? P.x : f.hx) + Math.cos(a) * u; f.tz = (P && !G.world.solids[P.s].m ? P.z : f.hz) + Math.sin(a) * u; f.go("walk"); } return; }
  const dx = (f.tx ?? f.hx) - f.x, dz = (f.tz ?? f.hz) - f.z; f.face(dx, dz, dt, 4); f.a.play("move", { speed: 0.7 }); const ok = f.F.fly ? f.fly(f.tx ?? f.hx, f.alt, f.tz ?? f.hz, f.F.speed * 0.4, dt) > 0.3 : f.walk(dx, dz, f.F.speed * 0.45, dt); if (!ok || Math.hypot(dx, dz) < 0.4 || f.t > 5) f.go("idle");
}
const calm = (f) => { if (f.state !== "idle" && f.state !== "walk") f.go("idle"); };
const muzzle = (f) => ({ x: f.x + Math.sin(f.yaw) * f.r, y: f.y + f.h * 0.6, z: f.z + Math.cos(f.yaw) * f.r });
export function aimed(from, speed, o = {}, off = 0) { const b = G.body, dx = b.x - from.x, dy = b.y + 0.65 - from.y, dz = b.z - from.z, d = Math.hypot(dx, dy, dz) || 1, a = Math.atan2(dx, dz) + off, h = Math.hypot(dx, dz) / d; return shoot(from, { x: Math.sin(a) * h * speed, y: (dy / d) * speed, z: Math.cos(a) * h * speed }, { foe: true, dmg: 1, size: 0.24, life: 3.4, color: 0xff5de8, long: 1.4, ...o }); }
export function lobbed(from, tx, ty, tz, time, o = {}) { const g = 16; return shoot(from, { x: (tx - from.x) / time, y: (ty - from.y) / time + (g * time) / 2, z: (tz - from.z) / time }, { foe: true, dmg: 1, size: 0.3, life: time + 1.5, grav: g, long: 1, color: 0xff7a9a, ...o }); }
const spit = (f, o = {}, off) => { aimed(muzzle(f), 10, { color: f.F.shot, ...o }, off); };

const AI = {
  charge(f, dt, see, d, dx, dz, dy) {
    if (f.state === "tell") { f.face(dx, dz, dt, 9); f.walk(0, 0, 0, dt); f.a.play("attack", { once: true }); tell(f, f.t, 0.55); if (f.t > 0.55) { f.dx = dx; f.dz = dz; f.go("rush"); sound("charge", f, { vol: 0.6 }); } }
    else if (f.state === "rush") { f.a.play("move", { speed: 2.2 }); const x = f.x, z = f.z, ok = f.walk(f.dx, f.dz, f.F.rush, dt); if (Math.random() < dt * 18) puff(f, 1); if (!ok || f.t > 1 || (f.t > 0.15 && Math.hypot(f.x - x, f.z - z) < f.F.rush * dt * 0.3)) f.go("tired"); }
    else if (f.state === "tired") { f.a.play("idle"); f.walk(0, 0, 0, dt); if (f.t > 0.9) f.go("chase"); }
    else if (see && f.wait <= 0) { if (f.state !== "chase") f.go("chase"); f.face(dx, dz, dt); f.a.play("move"); const ok = f.walk(dx, dz, f.F.speed, dt); if ((d < 5.2 && Math.abs(dy) < 1.6 && f.t > 0.3) || (!ok && d < 7 && f.t > 1)) f.go("tell"); } else { calm(f); stroll(f, dt); }
  },
  hop(f, dt, see, d, dx, dz) {
    const b = f.b; if (see && f.wait <= 0) { f.face(dx, dz, dt); if (b.ground) { f.walk(0, 0, 0, dt); f.a.play("idle"); if (f.t > (d < 4 ? 0.35 : 0.5)) { const v = f.F.speed * (d < 4 ? 1.5 : 1.15), q = Math.max(1, d), n = Math.min(1, d / 2), px = f.x + (dx / q) * v * 0.55, pz = f.z + (dz / q) * v * 0.55; if (G.world.floorBelow(px, f.y + 0.8, pz, 0.1)?.y > f.y - 1.6) { f.jump(d < 4 ? 8 : 6, (dx / q) * v * n, (dz / q) * v * n); f.a.play(d < 4 ? "attack" : "move", { once: true, again: true, speed: 1.4 }); sound("bump", f, { vol: 0.35, far: 16 }); } f.go("hop"); } } else { inp.mx = b.vx / MOVE.run; inp.mz = b.vz / MOVE.run; b.step(G.world, inp, dt); f.x = b.x; f.y = b.y; f.z = b.z; f.t = 0; if (b.ground) puff(f, 3); } } else if (!b.ground) f.walk(0, 0, 0, dt); else { calm(f); stroll(f, dt); }
  },
  leap(f, dt, see, d, dx, dz, dy) {
    const b = f.b; if (f.state === "air") { inp.mx = b.vx / MOVE.run; inp.mz = b.vz / MOVE.run; b.step(G.world, inp, dt); f.x = b.x; f.y = b.y; f.z = b.z; if (b.ground && f.t > 0.1) { f.go("tired"); puff(f, 6); sound("land", f, { vol: 0.4 }); } } else if (f.state === "tell") { f.face(dx, dz, dt, 10); f.walk(0, 0, 0, dt); tell(f, f.t, 0.5); if (f.t > 0.5) { const v = Math.min(8.5, d / 0.62); f.jump(9.4 + clamp(dy, 0, 2) * 1.4, (dx / (d || 1)) * v, (dz / (d || 1)) * v); f.a.play("attack", { once: true, again: true }); sound("throw", f); f.go("air"); } } else if (f.state === "tired") { f.a.play("idle"); f.walk(0, 0, 0, dt); if (f.t > 0.8) f.go("chase"); }
    else if (see && f.wait <= 0) { f.face(dx, dz, dt); f.a.play("move", { speed: 1.2 }); f.walk(dx, dz, f.F.speed, dt); if (d < 5.5 && f.t > 0.4) f.go("tell"); } else { calm(f); stroll(f, dt); }
  },
  jumper(f, dt, see, d, dx, dz) {
    const b = f.b; if (f.state === "air") { inp.mx = b.vx / MOVE.run; inp.mz = b.vz / MOVE.run; b.step(G.world, inp, dt); f.x = b.x; f.y = b.y; f.z = b.z; if (b.ground && f.t > 0.15) { f.go("tired"); sound("slam", f); shake(clamp(0.8 - d / 25, 0, 0.6)); puff(f, 16, undefined, { size: 1.1, speed: 5 }); wave(f, 5.4, f.F.shot || 0xff8a3d); if (f.F.spray) { sound("sneeze", f); for (let i = 0; i < 10; i++) { const a = (i / 10) * 6.283; shoot({ x: f.x, y: f.y + 0.7, z: f.z }, { x: Math.sin(a) * 7, y: 0, z: Math.cos(a) * 7 }, { foe: true, size: 0.26, life: 1.8, color: 0x7dff5d, long: 1.2 }); } } } } else if (f.state === "tell") { f.face(dx, dz, dt, 6); f.walk(0, 0, 0, dt); f.a.play("attack", { once: true }); tell(f, f.t, 0.75); if (f.t > 0.75) { const v = Math.min(7, d / 0.8), l = d || 1; let vx = (dx / l) * v, vz = (dz / l) * v; if (!(G.world.floorBelow(f.x + vx * 0.8, f.y + 1.5, f.z + vz * 0.8, 0.2)?.y > f.y - 2)) vx = vz = 0; f.jump(11, vx, vz); f.go("air"); } } else if (f.state === "tired") { f.a.play("idle"); f.walk(0, 0, 0, dt); if (f.t > 1.3) f.go("chase"); }
    else if (see && f.wait <= 0) { f.face(dx, dz, dt, 4); f.a.play("move"); f.walk(dx, dz, f.F.speed, dt); if (f.t > 1 && d < 11) f.go("tell"); } else { calm(f); stroll(f, dt); }
  },
  dive(f, dt, see, d, dx, dz) {
    f.bob = Math.sin(f.t * 3 + f.hx) * 0.14; if (f.state === "tell") { f.face(dx, dz, dt, 9); f.y += dt * 1.6; f.a.play("attack", { once: true }); tell(f, f.t, 0.55); if (f.t > 0.55) { f.tx = G.body.x + dx * 0.25; f.ty = G.body.y + 0.15; f.tz = G.body.z + dz * 0.25; f.go("dive"); sound("whoosh", f, { vol: 0.6 }); } } else if (f.state === "dive") { f.a.play("move", { speed: 2.4 }); if (f.fly(f.tx, f.ty, f.tz, 11, dt) < 0.4 || f.t > 1.1) f.go("up"); } else if (f.state === "up") { f.a.play("move", { speed: 1.5 }); f.fly(f.x + Math.sin(f.yaw) * 0.6, f.alt + 0.6, f.z + Math.cos(f.yaw) * 0.6, 4, dt); if (f.t > 1.1) f.go("chase"); }
    else if (see && f.wait <= 0) { f.face(dx, dz, dt); f.a.play("move"); const want = Math.max(f.alt, G.body.y + 2.2), away = d < 4 ? -1 : 1, l = d || 1; f.fly(f.x + (dx / l) * away * 2 + (dz / l) * Math.sin(f.t * 1.4) * 1.5, want, f.z + (dz / l) * away * 2 - (dx / l) * Math.sin(f.t * 1.4) * 1.5, f.F.speed, dt); if (f.t > 1.3 && d < 8) f.go("tell"); } else { calm(f); stroll(f, dt); f.y += (f.alt - f.y) * Math.min(1, dt); }
  },
  bomb(f, dt, see, d, dx, dz, dy) {
    if (f.state === "fuse") { f.face(dx, dz, dt); f.a.play("attack", { speed: 1.6 }); f.walk(dx, dz, d > 1 ? f.F.speed * 0.5 : 0, dt); const k = f.t / 1; f.a.root.scale.setScalar(f.s * (1 + 0.22 * k + Math.sin(f.t * 40 * (0.5 + k)) * 0.06)); f.a.flash(1, 0.3, 0.1, 0.05 + 0.08 * Math.max(0, Math.sin(f.t * 24))); sound("fuse", f, { vol: 0.5, step: 0.2 }); if (f.t > 1) { f.F.ai; f.on = false; f.gone = 1; f.a.root.visible = false; blast(f, 3, 2, { foe: true, all: true, foeDmg: 40, skip: f }); G.onKill?.(f, true); } } else if (see && f.wait <= 0) { f.face(dx, dz, dt); f.a.play("move", { speed: 1.4 }); f.walk(dx, dz, f.F.speed, dt); if (d < 1.9 && Math.abs(dy) < 2) f.go("fuse"); } else { calm(f); stroll(f, dt); } f.harmless = true;
  },
  shoot(f, dt, see, d, dx, dz) {
    const fly = f.F.fly, still = () => (fly ? 0 : f.walk(0, 0, 0, dt)); if (fly) f.bob = Math.sin(f.t * 2.4 + f.hx) * 0.16; if (f.state === "tell") { f.face(dx, dz, dt, 8); still(); f.a.play("attack", { once: true }); tell(f, f.t, 0.6); if (f.t > 0.6) { sound("spit", f); if (f.F.armor) for (const q of [-0.22, 0, 0.22]) spit(f, {}, q); else spit(f); f.n = (f.n || 0) + 1; f.go(f.F.armor || f.n % 3 === 0 ? "rest" : "chase"); f.t = f.F.armor ? 0 : 0.5; } } else if (f.state === "rest") { still(); f.a.play("idle"); f.face(dx, dz, dt); if (f.t > 1.5) f.go("chase"); }
    else if (see && f.wait <= 0) { f.face(dx, dz, dt); f.a.play("move"); const l = d || 1, s = d < 4.5 ? -1 : d > 7.5 ? 1 : 0, q = Math.sin(f.t * 0.9 + f.hx) > 0 ? 0.6 : -0.6; const mx = (dx / l) * s + (dz / l) * q, mz = (dz / l) * s - (dx / l) * q; if (fly) f.fly(f.x + mx, Math.max(f.alt, G.body.y + 0.6), f.z + mz, f.F.speed, dt); else f.walk(mx, mz, f.F.speed * Math.hypot(mx, mz), dt); if (f.t > 1.5 && d < 12) f.go("tell"); } else { calm(f); stroll(f, dt); }
  },
  lob(f, dt, see, d, dx, dz) {
    f.walk(0, 0, 0, dt); f.face(dx, dz, dt, see ? 6 : 0); if (f.state === "tell") { f.a.play("attack", { once: true }); tell(f, f.t, 0.6); if (f.t > 0.6) { const b = G.body, tx = b.x + b.vx * 0.45, tz = b.z + b.vz * 0.45, ty = G.floorY ?? b.y; sound("throw", f); ring({ x: tx, y: ty, z: tz }, 0xff5d5d, 1.5, 0.95, { from: 1.5 }); lobbed({ x: f.x, y: f.y + f.h, z: f.z }, tx, ty + 0.2, tz, 0.95, { color: f.F.shot, boom: 1.5 }); f.go("rest"); } } else if (f.state === "rest") { f.a.play("idle"); if (f.t > 1.7) f.go("idle"); } else { f.a.play("idle"); if (see && f.wait <= 0 && f.t > 0.4 && d > 1.5) f.go("tell"); }
  },
  warp(f, dt, see, d, dx, dz) { blinker(f, dt, see, d, dx, dz, () => { f.a.play("attack", { once: true, again: true }); if (f.t < 0.28) f.walk(dx, dz, 9, dt); else f.walk(0, 0, 0, dt); return f.t > 0.7; }, 2.4); },
  warpShoot(f, dt, see, d, dx, dz) { f.bob = Math.sin(f.t * 2 + f.hx) * 0.15; blinker(f, dt, see, d, dx, dz, () => { f.a.play("attack", { once: true }); if (!f.shot) { f.shot = true; sound("spit", f); for (const q of [-0.3, 0, 0.3]) spit(f, {}, q); } return f.t > 0.8; }, 5.5); },
  popup(f, dt, see, d, dx, dz) { // windows that open in your face. Closing them is a public service
    const s = f.a.root; if (f.state === "closed") { f.hidden = true; s.visible = false; if (!G.dead && d < f.F.sight * 0.75 && Math.abs(G.body.y - f.y) < 3 && f.t > (f.again ? 1.8 : 0)) { if (f.again) { const a = Math.atan2(G.body.vx, G.body.vz) + rnd(-0.6, 0.6), px = G.body.x + Math.sin(a) * 3.4, pz = G.body.z + Math.cos(a) * 3.4, q = G.world.floorBelow(px, G.body.y + 0.6, pz, 0.3); if (!q || q.y < G.body.y - 1.4 || q.s.m) return; f.b.place(px, q.y + 0.02, pz); f.x = px; f.y = q.y; f.z = pz; } f.hidden = false; f.again = true; f.go("wake"); sound("popup", f); bits(f, 0x5db4ff, 8); f.yaw = Math.atan2(G.body.x - f.x, G.body.z - f.z); } return; }
    f.walk(0, 0, 0, dt); const k = Math.min(1, f.t * 5); if (f.state === "wake") { s.visible = true; s.scale.set(f.s * k, f.s * k * (1 + Math.sin(k * 3.1) * 0.25), f.s * k); f.a.play("idle"); if (f.t > 0.9) f.go("chase"); return; } f.face(dx, dz, dt, 5); if (f.state === "tell") { f.a.play("attack", { once: true }); tell(f, f.t, 0.5); if (f.t > 0.5) { f.go("shut"); sound("beam", f, { vol: 0.5 }); for (const q of [-0.5, -0.17, 0.17, 0.5]) spit(f, { size: 0.2, color: 0x5db4ff }, q); } } else if (f.state === "shut") { f.a.play("idle"); if (f.t > 1.4) { f.go("closed"); sound("popup", f, { vol: 0.5 }); bits(f, 0x5db4ff, 6); } } else { f.a.play("move"); if (f.t > 0.5 && see) f.go("tell"); else if (!see && f.t > 3) f.go("closed"); }
  },
  beam(f, dt, see, d, dx, dz) {
    f.bob = Math.sin(f.t * 2) * 0.06; const L = 11; if (!f.line) { f.line = new T.Mesh(new T.CylinderGeometry(1, 1, 1, 8).rotateX(Math.PI / 2).translate(0, 0, 0.5), new T.MeshBasicMaterial({ color: new T.Color(3, 0.3, 0.4), transparent: true })); gfx.scene.add(f.line); f.line.visible = false; }
    const show = (w, a) => { const y = f.y + f.h * 0.55, vx = Math.sin(f.yaw), vz = Math.cos(f.yaw), n = G.world.ray(f.x, y, f.z, vx, 0, vz, L); f.line.visible = true; f.line.position.set(f.x + vx * f.r * 0.7, y, f.z + vz * f.r * 0.7); f.line.rotation.y = f.yaw; f.line.scale.set(w, w, n); f.line.material.opacity = a; return n; };
    if (f.state === "tell") { f.face(dx, dz, dt, 2.4); f.a.play("attack", { once: true }); show(0.02, 0.55 + 0.4 * Math.sin(f.t * 40)); if (f.t > 0.9) { f.go("beam"); sound("beam", f); } } else if (f.state === "beam") { f.face(dx, dz, dt, 0.75); const n = show(0.09 + Math.sin(f.t * 60) * 0.02, 1), b = G.body, vx = Math.sin(f.yaw), vz = Math.cos(f.yaw), al = dx * vx + dz * vz, off = Math.abs(dx * vz - dz * vx), y = f.y + f.h * 0.55; if (al > 0 && al < n && off < b.r + 0.1 && y > b.y && y < b.y + b.h) hurt(1, f, { push: 6 }); spark("star", f.x + vx * n, y, f.z + vz * n, rnd(-2, 2), rnd(0, 3), rnd(-2, 2), 0xff6a7a, 0.4, 0.3); if (f.t > 1.5) { f.go("rest"); f.line.visible = false; } } else if (f.state === "rest") { f.a.play("idle"); if (f.t > 1.4) f.go("chase"); }
    else { f.line.visible = false; if (see && f.wait <= 0) { f.face(dx, dz, dt, 5); f.a.play("move"); const l = d || 1, s = d < 4 ? -1 : d > 8 ? 1 : 0; const nx = f.x + (dx / l) * s, nz = f.z + (dz / l) * s; if (s && G.world.floorBelow(nx, f.y + 0.3, nz, 0.1)) f.fly(nx, f.alt, nz, f.F.speed, dt); if (f.t > 1 && d < 10) f.go("tell"); } else { calm(f); stroll(f, dt); } }
  },
  thief(f, dt, see, d, dx, dz) { if (f.state === "flee") { const l = d || 1; f.face(-dx, -dz, dt, 9); f.a.play("move", { speed: 1.8 }); if (Math.random() < dt * 8) spark("star", f.x, f.y + 1, f.z, 0, 1, 0, 0xffe14d, 0.3, 0.5); if (d < 13 && !f.walk(-dx / l, -dz / l, f.F.speed * 1.05, dt)) { const q = Math.sin(f.t * 1.3 + f.hx) > 0 ? 1 : -1; f.walk((dz / l) * q, (-dx / l) * q, f.F.speed * 1.05, dt); } else if (d >= 13) f.walk(0, 0, 0, dt); } else if (see && f.wait <= 0) { f.face(dx, dz, dt, 9); f.a.play("move", { speed: 1.5 }); f.walk(dx, dz, f.F.speed, dt); } else { calm(f); stroll(f, dt); } },
  mimic(f, dt, see, d, dx, dz, dy) { if (f.state === "hide") { f.a.play("hide"); f.walk(0, 0, 0, dt); f.harmless = true; if (Math.random() < dt * 0.5) f.a.flash(1, 0.9, 0.4, 0.15); if (d < 2.7 && Math.abs(dy) < 2 && !G.dead) { f.go("wake"); sound("ambush", f); f.a.flash(1, 0.3, 0.3, 0.3); f.a.play("attack", { once: true }); G.ui.toast("That's not a crate!", "warn"); } } else if (f.state === "wake") { f.walk(0, 0, 0, dt); f.harmless = false; if (f.t > 0.55) f.go("chase"); } else if (f.state === "tell") { f.walk(0, 0, 0, dt); f.face(dx, dz, dt, 9); tell(f, f.t, 0.35); if (f.t > 0.35) { const v = Math.min(f.F.rush, d / 0.5), l = d || 1; f.jump(7.4, (dx / l) * v, (dz / l) * v); f.a.play("attack", { once: true, again: true }); f.go("air"); } } else if (f.state === "air") { const b = f.b; inp.mx = b.vx / MOVE.run; inp.mz = b.vz / MOVE.run; b.step(G.world, inp, dt); f.x = b.x; f.y = b.y; f.z = b.z; if (b.ground && f.t > 0.1) { f.go("chase"); f.t = -0.5; puff(f, 5); sound("bump", f); } } else { if (!see) { f.a.play("idle"); f.walk(0, 0, 0, dt); if (f.t > 4) f.go("hide"); return; } f.face(dx, dz, dt, 8); f.a.play("move", { speed: 1.4 }); f.walk(dx, dz, 3.4, dt); if (f.t > 0.4 && d < 4.4) f.go("tell"); } },
};
// Vanish, appear close to Byte, attack
function blinker(f, dt, see, d, dx, dz, act, near) {
  const fly = f.F.fly, still = () => (fly ? 0 : f.walk(0, 0, 0, dt)); if (f.state === "out") { still(); if (f.t > 0.4) { const b = G.body; for (let i = 0; i < 9; i++) { const a = rnd(0, 6.28), px = b.x + Math.sin(a) * near, pz = b.z + Math.cos(a) * near, q = G.world.floorBelow(px, b.y + 1.2, pz, 0.3); if (q && q.y > b.y - 1.6 && !q.s.m && !q.s.prop) { f.x = px; f.z = pz; f.y = q.y + (fly || 0); f.b.place(px, q.y + 0.03, pz); break; } } f.yaw = Math.atan2(G.body.x - f.x, G.body.z - f.z); f.hidden = false; f.a.dissolve(0, 3); sound("warp", f, { vol: 0.5 }); bits(f, 0xb07dff, 10); f.go("tell"); } }
  else if (f.state === "tell") { f.face(dx, dz, dt, 6); still(); f.a.play("idle"); tell(f, f.t, 0.65); if (f.t > 0.65) { f.shot = false; f.go("act"); } } else if (f.state === "act") { if (fly) still(); if (act()) f.go("rest"); } else if (f.state === "rest") { still(); f.a.play("idle"); if (f.t > 1) f.go("chase"); } else if (see && f.wait <= 0) { f.face(dx, dz, dt); still(); f.a.play("move"); if (f.t > 0.6) { f.go("out"); f.hidden = true; f.a.dissolve(1, 3); bits(f, 0xb07dff, 10); sound("glitch", f, { vol: 0.5 }); } } else { calm(f); stroll(f, dt); }
}
// A shock wave along the floor: jump over it
export const waves = [];
export function wave(p, r, color = 0xff8a3d, o = {}) { waves.push({ x: p.x, y: p.y, z: p.z, r: 0.5, max: r, v: o.v || 7.5, dmg: o.dmg || 1, color, tick: 0 }); }
export function updateWaves(dt) { for (let i = waves.length - 1; i >= 0; i--) { const w = waves[i]; w.r += w.v * dt; const b = G.body, d = Math.hypot(b.x - w.x, b.z - w.z); if (!G.dead && Math.abs(d - w.r) < 0.45 && b.y < w.y + 0.55 && b.y > w.y - 1) hurt(w.dmg, w, { push: 6 }); w.tick -= dt; if (w.tick <= 0) { w.tick = 0.028; const n = Math.max(5, Math.round(w.r * 3 * gfx.q.particles)); for (let k = 0; k < n; k++) { const a = Math.random() * 6.283; spark(k % 2 ? "dot" : "smoke", w.x + Math.sin(a) * w.r, w.y + 0.2, w.z + Math.cos(a) * w.r, 0, 1.8, 0, w.color, 0.45, 0.24, { gravity: 0 }); } } if (w.r > w.max) waves.splice(i, 1); } }

let order = 0;
export function spawnFoes(L) { G.foes = []; waves.length = 0; for (const o of L.foes) G.foes.push(new Foe(o)); G.run.foes = L.foes.length; order = 0; }
export function spawnFoe(k, x, y, z, o = {}) { const f = new Foe({ k, x, y, z, home: 0 }, { seen: true, minion: true, home: null, ...o }); f.a.root.visible = true; f.a.cut = 1; f.a.dissolve(0, 2.5); G.foes.push(f); sound("spawn", f, { vol: 0.5 }); bits(f, 0xff5de8, 10); return f; }
export function updateFoes(dt) {
  const b = G.body; if ((order -= dt) <= 0) { order = 0.35; const l = G.foes.filter((f) => { f.dist = Math.hypot(f.x - b.x, (f.y - b.y) * 1.5, f.z - b.z); return true; }).sort((p, q) => p.dist - q.dist); l.forEach((f, i) => { f.live = f.dist < 32 && i < gfx.q.maxFoes + 8; f.show = f.dist < 70 && i < gfx.q.maxFoes + 8; f.a.root.visible = f.show && !f.hidden && f.a.cut < 1; }); }
  G.foes = G.foes.filter((f) => { if (!f.on || f.live !== false) { if (f.hidden && f.F.ai !== "popup" && f.a.cut >= 1) f.a.root.visible = false; if (f.update(dt)) return true; f.dispose(); return false; } return true; });
}
export function clearFoes() { for (const f of G.foes) f.dispose(); G.foes = []; waves.length = 0; }
export { POINTS, surface };
