/*
 * The five bosses. Each one is a list of moves written as generators: they run frame by frame, and
 * `yield* this.wait(...)` reads like a script. Every strong attack is announced (glow, sound, marks on the
 * floor). Arenas are in levels/arenas.js, all around 0, 0, 0.
 *
 * What all fights share: a boss goes through the same moves in the same order (cycle(), one list per phase), and only
 * while its weak point is open do shots count (hurt()). One opening takes at most `SHARE` of a phase, so no weapon can
 * skip the pattern. How it opens, what the weak point is and what to do then is different for every boss:
 *   1 Trojan Horse: the molten heart in his chest. The hatch opens at the end of his pattern, or when he hits a capacitor
 *   2 Email Scam: his wax seal. Shoot his letters back at him until it cracks, or find the real one
 *   3 Binary Beast: three code cubes on its spine, one after another. Hold its pad to open them
 *   4 H.I.V.: the infected sac on his back. Clear his helpers, then get behind him
 *   5 Master Corruptor: the eye behind his screen. Break both hands while they're stuck in the floor
 */
import { T, gfx } from "../core/gfx.js";
import { BOSSES, FORMS } from "../config.js";
import { Actor } from "./actor.js";
import { G } from "./state.js";
import { hurt } from "./player.js";
import { blast } from "./combat.js";
import { shoot, burst, bits, puff, ring, spark, blob } from "./fx.js";
import { sound, sfx } from "../core/audio.js";
import { aimed, lobbed, wave, spawnFoe } from "./enemies.js";
import { danger } from "./danger.js";
import { WeakPoint } from "./weakpoint.js";
import { make } from "../core/assets.js";
import { Beam } from "./laser.js";
import { clamp } from "./world.js";
import { shake } from "./camera.js";
const MODEL = { 1: "boss_trojan_horse", 2: "boss_email_scam", 3: "boss_binary_beast", 4: "boss_hiv", 5: "boss_master_corruptor" }, rnd = (a, b) => a + Math.random() * (b - a), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), pick = (l) => l[Math.floor(Math.random() * l.length)];
export const BOSS_NAMES = (n) => [MODEL[n], ...({ 1: ["bug_crawler", "bug_bomb"], 2: ["mail_flyer", "popup"], 3: ["glitch_blob"], 4: ["virus_basic", "virus_float", "virus_split"], 5: ["bug_crawler", "glitch_blob", "parasite"] }[n] || []).map((k) => `enemy_${k}`), ...({ 2: ["boss_email_letter"], 5: ["boss_master_cable"] }[n] || [])];
const V = new T.Vector3(), SHARE = 0.55, OPEN = 4.6;
class Boss {
  constructor(n) { const B = BOSSES[n]; Object.assign(this, { n, name: B.name, hp: B.hp, max: B.hp, on: true, awake: false, x: 0, y: 0, z: 7, yaw: Math.PI, r: 1.6, h: 3.6, R: G.level.plats[0].w / 2 - 1.6, phase: 1, phases: 3, stunT: 0, room: 0, step: -1, solid: false, clanks: 0, bob: 0, scale: 1, t: 0, crit: 2, contact: true, shield: 0, dead: false }); this.look = new WeakPoint(n); this.wp = new T.Vector3(); this.spot = "weak"; this.wr = 0.7; this.a = new Actor(MODEL[n], { core: this.look.mat }); gfx.scene.add(this.a.root); this.a.play("idle"); this.run = null; this.body = this.part((p) => { p.x = this.x; p.y = this.y + this.low(); p.z = this.z; p.r = this.r * this.scale; p.h = this.h * this.scale; }, (d, o) => this.hurt(d, o, false)); this.weak = this.part((p) => { const v = this.wp; p.r = this.wr * this.scale; p.h = this.wr * 1.6 * this.scale; p.x = v.x; p.y = v.y - p.h / 2; p.z = v.z; p.lure = this.stunT > 0 ? 4 : 0; }, (d, o) => this.hurt(d, o, true)); this.place(); }
  low() { return 0; }
  part(where, hit) { return { on: true, boss: this, r: 1, h: 1, x: 0, y: -99, z: 0, where, hit, push() {} }; }
  // What shots can hit. While it's open the core comes first; `solid` bosses still stop shots that come from the wrong side
  *targets() { if (this.dead || !this.awake) return; if (this.stunT > 0) { yield this.weak; if (this.solid) yield this.body; } else yield this.body; if (this.extra) yield* this.extra; }
  // --- damage
  hurt(d, o = {}, weak) {
    if (this.dead || !this.awake) return; const open = this.stunT > 0 && this.room > 0;
    if (!open || !weak) {
      if (this.hunt && !open) { this.hunt.got += d; sound("hit", this, { vol: 0.5, step: 0.05 }); this.a.flash(1, 0.6, 0.2, 0.1); return; }
      if (o.quiet) return; sound("resist", this, { vol: 0.5, step: 0.12 }); if (o.at) spark("ring", o.at.x, o.at.y, o.at.z, 0, 0, 0, this.shield || 0xaab4d8, 1.2, 0.25);
      if (++this.clanks > 4 && this.t > (this.clankT || 0)) { this.clankT = this.t + 11; G.ui.bossHint?.(this.stunT > 0 ? this.aimHint : this.shield ? this.shieldHint : this.hint); } return;
    }
    sound("bossHit", this, { vol: 0.5, step: 0.05 }); const part = this.max / this.phases, floor = this.phase < this.phases ? this.max - this.phase * part : 0; d = Math.min(d * this.crit, this.room, this.hp - floor); this.room -= d; this.hp -= d; this.a.flash(1, 0.6, 0.2, 0.05); this.look.hit(); burst(this.wp, this.look.L.halo, 5, { speed: 5, size: 0.3 }); this.wounded?.();
    if (o.at && !o.quiet && !this.critT) { this.critT = 1; G.ui.pop("CRITICAL!", { x: this.weak.x, y: this.weak.y + 2.2, z: this.weak.z }, "crit"); } if (this.hp <= 0.01) return this.die(); if (this.hp - floor < 0.01) { this.phase++; this.room = 0; this.next = true; }
  }
  die() { this.dead = true; this.run = null; this.stunT = 0; this.clear?.(); this.a.play("die", { once: true, fade: 0.2 }); sound("bossDying", this); for (const f of G.foes) if (f.on) f.die({ lost: true }); this.dieT = 0; G.onBossDown?.(this); }
  // --- helpers for the moves
  *wait(s, fn) { for (let t = 0; t < s; ) { const dt = yield; t += dt; fn?.(t, dt); } }
  play(n, o) { return this.a.play(n, o); }
  face(v, dt) { const b = G.body; this.yaw += clamp(wrap(Math.atan2(b.x - this.x, b.z - this.z) - this.yaw), -v * dt, v * dt); }
  toward(a, b, v, dt) { const dx = a - this.x, dz = b - this.z, d = Math.hypot(dx, dz), s = Math.min(d, v * dt); if (d > 0.01) { this.x += (dx / d) * s; this.z += (dz / d) * s; } return d; }
  tell(s, color = 0xffe14d) { sound("bossWarn", this, { vol: 0.8, far: 60 }); const c = { x: this.x, y: this.y + this.low() + this.h * 0.7 * this.scale, z: this.z }; ring(c, color, 2.6, 0.4, { up: 0 }); return (function* (me) { yield* me.wait(s, (t) => me.a.uniform("uGlow", 2.4 + 3 * Math.abs(Math.sin(t * 14)))); me.a.uniform("uGlow", 2.4); })(this); }
  // The opening: the core shows for s seconds, or until it took all it can take at once. Then it closes and pushes Byte away
  *stun(s = OPEN, clip = "stun") {
    this.stunT = s; this.room = (this.max / this.phases) * SHARE; this.room0 = Math.min(this.room, this.hp - (this.max / this.phases) * (this.phases - this.phase)); this.clanks = 0; this.a.uniform("uGlow", 2.4); this.play(clip, { fade: 0.12 }); sound("bossStun", this); this.critT = 0; this.opens = (this.opens || 0) + 1; G.ui.cue(this.opens < 3 ? this.cue : "");
    for (let t = 0; t < s && this.room > 0; ) { const dt = yield; t += dt; this.y -= this.y * Math.min(1, dt * 9); if (Math.random() < 0.4) spark("dot", this.wp.x + rnd(-0.5, 0.5), this.wp.y + rnd(-0.4, 0.5), this.wp.z + rnd(-0.5, 0.5), rnd(-0.6, 0.6), 1.6, rnd(-0.6, 0.6), this.look.L.halo, 0.26, 0.6); }
    this.stunT = 0; this.room = 0; this.play("idle", { fade: 0.25 }); this.shove();
  }
  // Byte breaks a shield by standing on its pad for a second. Stepping off loses it slowly
  hold(x, z, dt) { const b = G.body, on = !G.dead && b.ground && b.y > 1 && b.y < 3 && Math.abs(b.x - x) < 2.4 && Math.abs(b.z - z) < 2.4, was = this.debug || 0; this.debug = clamp(was + (on ? dt / 1.1 : -dt / 3), 0, 1); if (on && Math.floor(this.debug * 4) > Math.floor(was * 4)) { sfx("type_pip"); G.ui.pop(`${Math.floor(this.debug * 4) * 25}%`, { x: b.x, y: b.y + 1.9, z: b.z }, "crit"); } if (this.debug < 1) return false; this.debug = 0; return true; }
  shove() { sound("shieldHit", this, { vol: 0.8, far: 50 }); ring({ x: this.x, y: 0.2, z: this.z }, this.color || 0xff5de8, 6, 0.4); const b = G.body, d = Math.hypot(b.x - this.x, b.z - this.z) || 1; if (d < 5) { b.vx += ((b.x - this.x) / d) * 12; b.vz += ((b.z - this.z) / d) * 12; } }
  // The next move of the pattern. ready() is the breath before each one
  *brain() { const l = this.cycle(); this.step = (this.step + 1) % l.length; this.last = l[this.step]; yield* this.ready(); yield* this[this.last](); }
  *ready() { this.play("idle"); yield* this.wait(0.75 - this.phase * 0.08, (t, dt) => this.face(4, dt)); }
  *rest() { yield* this.stun(OPEN); }
  *roar() { this.play("roar", { once: true }); sound("bossRoar", this, { vol: 1, far: 90 }); shake(0.6); ring({ x: this.x, y: this.y + 0.2, z: this.z }, 0xff5de8, 9, 0.7); const b = G.body, d = Math.hypot(b.x - this.x, b.z - this.z) || 1; if (d < 6) { b.vx += ((b.x - this.x) / d) * 11; b.vz += ((b.z - this.z) / d) * 11; } yield* this.wait(1.5); this.play("idle"); }
  *walkTo(x, z, v, s = 3) { this.play("move"); for (let t = 0; t < s; ) { const dt = yield; t += dt; this.yaw += clamp(wrap(Math.atan2(x - this.x, z - this.z) - this.yaw), -4 * dt, 4 * dt); if (this.toward(x, z, v, dt) < 0.3) break; } }
  mouth(up = 0.65) { return { x: this.x + Math.sin(this.yaw) * this.r * this.scale * 0.9, y: this.y + this.low() + this.h * up * this.scale, z: this.z + Math.cos(this.yaw) * this.r * this.scale * 0.9 }; }
  fan(n, w, v, o) { const m = this.mouth(o?.up); for (let i = 0; i < n; i++) aimed(m, v, { color: 0xff5de8, size: 0.3, ...o }, n > 1 ? (i / (n - 1) - 0.5) * w : 0); sound("throw", this, { vol: 0.8, far: 50 }); }
  minions(k, n, max = 5) { const have = G.foes.filter((f) => f.on).length; for (let i = 0; i < Math.min(n, max - have); i++) { const a = rnd(0, 6.28), d = rnd(4, this.R - 3); spawnFoe(Array.isArray(k) ? pick(k) : k, Math.sin(a) * d, 0.05, Math.cos(a) * d); } }
  hop(tx, tz, s, high, land) { const me = this; return (function* () { const x = me.x, z = me.z, y = me.y; for (let t = 0; t < s; ) { const dt = yield; t += dt; const k = Math.min(1, t / s); me.x = x + (tx - x) * k; me.z = z + (tz - z) * k; me.y = y + Math.sin(k * Math.PI) * high; } me.y = y; land?.(); })(); }
  slammed(r = 8, dmg = 1) { sound("bossBeam", this, { vol: 0 }); sound("slam", this, { vol: 1, far: 60 }); shake(0.65); puff({ x: this.x, y: 0, z: this.z }, 18, undefined, { size: 1.4, speed: 7 }); wave({ x: this.x, y: 0, z: this.z }, r, this.color, { dmg }); }
  // --- every frame
  update(dt) {
    this.t += dt; if (this.dead) { this.dieT += dt; this.a.update(dt); this.place(); this.after?.(dt); this.shine(dt, this.dieT < 2.4); if (this.dieT < 2.6 && Math.random() < dt * 11) { const p = { x: this.x + rnd(-2, 2), y: this.y + this.low() + rnd(0.5, this.h), z: this.z + rnd(-2, 2) }; burst(p, [0xffe27a, 0xff5de8, 0x5dffb0], 16, { speed: 6, size: 0.5 }); sound("boom", p, { vol: 0.5, step: 0.12, far: 60 }); } if (this.dieT > 2.2 && !this.a.cutTo) { this.a.uniform("uCut", 0); this.a.dissolve(1, 0.9); bits({ x: this.x, y: this.y + 1.5, z: this.z }, 0x5dffb0, 60, { r: 2, h: 2, lift: 3, life: 1.8 }); ring(this, 0x5dffb0, 14, 1); } return; }
    if (this.stunT > 0) this.stunT = Math.max(0.0001, this.stunT - dt); if (this.awake) { if (this.next && !this.busy) { this.next = false; this.run = this.change(); } this.run ||= this.brain(); const r = this.run.next(dt); if (r.done) this.run = null; }
    const m = this.R - (this.n === 5 ? 1 : 0), d = Math.hypot(this.x, this.z); if (d > m) { this.x *= m / d; this.z *= m / d; this.wall = true; } else this.wall = false; this.every?.(dt); this.place(); this.a.update(dt); this.after?.(dt); this.shine(dt); for (const p of this.targets()) p.where?.(p); blob(this.x, 0, this.z, this.r * 1.1 * this.scale); this.touch();
  }
  // Where the weak point is now, and its light
  shine(dt, on = true) { const b = this.a.bones[this.spot]; if (b) b.getWorldPosition(this.wp); this.look.update(dt, this.a.mats, this.wp, this.dead || this.stunT > 0, this.scale, on); }
  place() { const r = this.a.root; r.position.set(this.x, this.y + this.bob, this.z); r.rotation.y = this.yaw; r.scale.setScalar(this.scale); }
  *change() { this.stuck = false; this.stunT = 0; this.room = 0; const y = this.y; if (y) yield* this.wait(0.35, (t) => { this.y = y * Math.max(0, 1 - t / 0.35); }); this.y = 0; this.down = false; this.a.uniform("uGlow", 2.4); sfx("bossPhase"); G.ui.toast(this.lines?.[this.phase - 2] || "It's getting angry!", "warn"); this.step = -1; this.hunt = null; if (G.objs.restock()) G.ui.toast("Fresh supplies!", "heart"); yield* this.roar(); this.onPhase?.(); }
  touch() {
    if (!this.awake || G.dead || !this.contact) return; const b = G.body, d = Math.hypot(b.x - this.x, b.z - this.z), y0 = this.y + this.low(), r = this.r * this.scale, top = y0 + this.h * this.scale; if (d > r + b.r || b.y > top || b.y + b.h < y0) return; if (b.vy < -2 && b.y > top - 1) { b.vy = 11; b.jumps = 1; b.ground = null; sound("stomp", this); this.hurt(20 * FORMS[G.hero.form].power, {}, false); const k = d || 1; b.vx += ((b.x - this.x) / k) * 5; b.vz += ((b.z - this.z) / k) * 5; return; } if (this.stunT > 0) { const k = (r + b.r - d) / (d || 1); b.x += (b.x - this.x) * k; b.z += (b.z - this.z) * k; return; } hurt(1, this, { push: 10 });
  }
  dispose() { this.clear?.(); this.look.dispose(); this.a.dispose(); }
}

// ================================================================ 1. The Trojan Horse: laser eyes, and a hatch he can't keep shut
const CAPS = [[8, 8], [-8, 8], [8, -8], [-8, -8]], FAN = [-1.12, -0.84, -0.56, -0.28, 0, 0.28, 0.56, 0.84, 1.12];
class Trojan extends Boss {
  constructor() { super(1); this.r = 1.35; this.h = 3.8; this.color = 0xffc53d; this.solid = true; this.hint = "Too thick! Wait until the hatch on his chest opens."; this.cue = "His heart is open! Shoot it!"; this.aimHint = "Aim for the burning heart in his chest!"; this.lines = ["He's got company in there. And better aim!", "Now he's really horsing around!"]; this.beams = FAN.map(() => { const q = new Beam(); gfx.scene.add(q.m); return q; }); }
  clear() { for (const q of this.beams) q.dispose(); this.beams = []; }
  every() { if (this.stunT > 0 || this.next) this.dark(); }
  dark() { for (const q of this.beams) q.hide(); }
  cycle() { return { 1: ["shoot", "eyes", "charge", "rest"], 2: ["rake", "stomp", "eyes", "gift"], 3: ["rake", "charge", "eyes", "gift"] }[this.phase]; }
  *rest() { this.play("tell", { once: true }); sound("neigh", this, { vol: 0.8, far: 60 }); yield* this.wait(0.5); yield* this.stun(OPEN, "open"); }
  eye(i, out) { this.a.bones[i ? "eyeR" : "eyeL"].getWorldPosition(V); out.x = V.x; out.y = V.y; out.z = V.z; return out; }
  // Both eyes burn a line across the floor that follows Byte, a little slower than he runs. The second eye aims where he's going
  *eyes() {
    this.play("laser", { fade: 0.25 }); sound("neigh", this, { vol: 0.7, far: 60 }); sfx("bossWarn"); if (!this.told) { this.told = true; G.ui.toast("Laser eyes! Keep moving, or hide behind a capacitor.", "warn"); }
    const b = G.body, two = this.phase > 1, v = 4.6 + this.phase * 0.5, warn = 0.9, len = 2.6 + this.phase * 0.5, E = [{}, {}], d0 = Math.hypot(b.x - this.x, b.z - this.z) || 1, P = [0, 1].map(() => ({ x: this.x + ((b.x - this.x) / d0) * 3, y: 0.05, z: this.z + ((b.z - this.z) / d0) * 3 })); let hum = 0, on = false;
    yield* this.wait(warn + len, (t, dt) => {
      const fire = t > warn; if (fire && !on) { on = true; sfx("bossBeam"); shake(0.3); } if (fire && (hum -= dt) <= 0) { hum = 0.6; sound("bossBeam", this, { vol: 0.45, far: 60 }); } this.face(two ? 2.2 : 1.6, dt);
      for (let i = 0; i < 2; i++) {
        const p = P[i], lead = two && i ? 0.75 : 0, side = two ? 0 : i ? 0.28 : -0.28, c = Math.cos(this.yaw), n = Math.sin(this.yaw), tx = b.x + b.vx * lead, tz = b.z + b.vz * lead, dx = tx - p.x, dz = tz - p.z, d = Math.hypot(dx, dz), s = Math.min(d, (fire ? v : v * 1.6) * dt); if (d > 0.01) { p.x += (dx / d) * s; p.z += (dz / d) * s; } const a = this.eye(i, E[i]), q = this.reach(a, { x: p.x + side * c, y: 0.05, z: p.z - side * n }); this.beams[i].show(a, q, fire ? 1 : 0, Math.min(1, 0.15 + t / warn), dt);
        if (fire) { if (Math.random() < 0.7) spark("star", q.x, q.y + 0.1, q.z, rnd(-2, 2), rnd(1, 4), rnd(-2, 2), 0xff5a3d, 0.4, 0.35); if (Math.random() < 0.25) puff(q, 1, 0x5a4650, { size: 0.7 }); this.burns(a, q); }
      }
    }); this.dark(); this.play("idle", { fade: 0.3 }); yield* this.wait(0.35);
  }
  // Where a beam ends: at its target, or at the first capacitor in between
  reach(a, p) { const dx = p.x - a.x, dy = p.y - a.y, dz = p.z - a.z, l = Math.hypot(dx, dy, dz) || 1, go = G.world.ray(a.x, a.y, a.z, dx / l, dy / l, dz / l, l - 0.1); if (go >= l - 0.15) return p; return { x: a.x + (dx / l) * go, y: a.y + (dy / l) * go, z: a.z + (dz / l) * go }; }
  burns(a, q) { const b = G.body; if (G.dead) return; const dx = q.x - a.x, dy = q.y - a.y, dz = q.z - a.z, l2 = dx * dx + dy * dy + dz * dz || 1; for (const h of [0.3, 0.9]) { const px = b.x - a.x, py = b.y + h - a.y, pz = b.z - a.z, k = clamp((px * dx + py * dy + pz * dz) / l2, 0, 1); if (Math.hypot(px - dx * k, py - dy * k, pz - dz * k) < 0.5) { hurt(1, { x: q.x, y: 0, z: q.z }, { push: 5 }); return; } } }
  // A fan of beams along the floor, then one through the gaps. Stand between the lines, then step over
  *rake() {
    this.play("laser", { fade: 0.25 }); const b = G.body; this.yaw = Math.atan2(b.x - this.x, b.z - this.z); if (!this.toldR) { this.toldR = true; G.ui.toast("Stand between the lines, then switch!", "warn"); }
    for (let w = 0; w < 1 + this.phase; w++) {
      const warn = w ? 0.72 : 1.05, lanes = FAN.filter((_, i) => i % 2 === w % 2).map((a) => { const yaw = this.yaw + a, x = Math.sin(yaw), z = Math.cos(yaw), l = Math.max(3, Math.min(34, G.world.ray(this.x + x * 1.8, 0.7, this.z + z * 1.8, x, 0, z, 34) + 1.8)); danger({ shape: 2, x: this.x, z: this.z, yaw, w: 1.5, l, warn, hit: 0.3, high: 2.2, color: 0xff2e3d }); return { x, z, l }; }); sfx("bossWarn"); const E = {};
      yield* this.wait(warn); sfx("bossBeam"); shake(0.45); yield* this.wait(0.34, (t, dt) => lanes.forEach((q, i) => { const k = 2 + (q.l - 2) * Math.min(1, t / 0.2), p = { x: this.x + q.x * k, y: 0.08, z: this.z + q.z * k }; this.beams[i].show(this.eye(i % 2, E), p, 1 - Math.max(0, t - 0.24) * 8, 0, dt); if (Math.random() < 0.6) spark("star", p.x, 0.2, p.z, rnd(-2, 2), 3, rnd(-2, 2), 0xff5a3d, 0.4, 0.35); })); this.dark();
    } this.play("idle", { fade: 0.3 }); yield* this.wait(0.3);
  }
  *charge() {
    const runs = this.phase; for (let i = 0; i < runs; i++) { this.play("tell", { once: true, again: true }); sound("neigh", this, { vol: 0.9, far: 60 }); let lane; yield* this.tell(i ? 0.5 : 0.85, 0xff4d5d); { const b = G.body; this.yaw = Math.atan2(b.x - this.x, b.z - this.z); } lane = danger({ shape: 2, x: this.x, z: this.z, w: 2.6, l: 26, yaw: this.yaw, warn: 0.42, hit: 0.01, dmg: 0, high: -9 }); yield* this.wait(0.36); lane.on = false; lane.m.visible = false; const vx = Math.sin(this.yaw), vz = Math.cos(this.yaw), v = 14.5 + this.phase; this.play("move", { speed: 2 }); sound("charge", this, { vol: 1, far: 60 }); let hit = false;
      for (let t = 0; t < 1.9 && !hit; ) { const dt = yield; t += dt; this.x += vx * v * dt; this.z += vz * v * dt; puff({ x: this.x, y: 0, z: this.z }, 1, undefined, { size: 1 }); if (Math.random() < 0.3) sound("step", this, { vol: 0.8 }); for (const [cx, cz] of CAPS) if (Math.hypot(this.x - cx, this.z - cz) < 2.3) { hit = "cap"; burst({ x: cx, y: 2, z: cz }, [0x7df3ff, 0xffffff], 40, { speed: 9 }); sound("zap", this, { far: 60 }); } if (this.wall || Math.hypot(this.x, this.z) > this.R - 0.4) hit ||= "wall"; }
      shake(0.8); sound("slam", this, { vol: 1, far: 60 }); this.x -= vx * 0.8; this.z -= vz * 0.8; if (hit === "cap") { this.step = -1; yield* this.stun(OPEN + 0.8); return; } this.play("hurt", { once: true, again: true }); yield* this.wait(0.55); if (!this.toldC) { this.toldC = true; G.ui.toast("What if he ran into a capacitor?", "star"); } }
  }
  *stomp() { for (let i = 0; i < this.phase; i++) { this.play("slam", { once: true, again: true }); yield* this.tell(0.5); this.slammed(12); yield* this.wait(0.6, (t, dt) => this.face(3, dt)); } }
  *shoot() { this.play("tell", { once: true }); yield* this.tell(0.5); for (let i = 0; i < 3; i++) { this.play("shoot", { once: true, again: true }); yield* this.wait(0.25, (t, dt) => this.face(5, dt)); this.fan(i % 2 ? 4 : 5, 0.9, 11, { color: 0xffc53d }); yield* this.wait(0.3, (t, dt) => this.face(4, dt)); } }
  *gift() { this.play("special", { once: true }); yield* this.tell(0.6, 0xb07dff); sfx("ambush"); this.minions(this.phase > 2 ? ["bug_crawler", "bug_bomb"] : "bug_crawler", this.phase, 4); yield* this.stun(OPEN + 0.4, "open"); }
}
// ================================================================ 2. The Email Scam: fakes, junk mail and one honest envelope
class Scam extends Boss {
  constructor() { super(2); this.r = 1.7; this.h = 3.2; this.color = 0x5db4ff; this.fakes = []; this.letters = []; this.crack = 0; this.wr = 0.75; this.hint = "His wax seal holds. Shoot his big letters back at him!"; this.cue = "The seal is cracked! Shoot the hot wax!"; this.aimHint = "Aim for the cracked seal!"; this.lines = ["You've got mail. Lots of it!", "FINAL NOTICE! (It isn't.)"]; }
  cycle() { return { 1: ["mail", "stamp", "post"], 2: ["rain", "stamp", "post", "spam", "fake"], 3: ["stamp", "rain", "post", "spam", "mail", "fake"] }[this.phase]; }
  low() { return 1.4; }
  every(dt) { if (this.stunT <= 0 && !this.down) this.bob = Math.sin(this.t * 2) * 0.22; else this.bob += (0 - this.bob) * Math.min(1, dt * 6); for (const f of this.fakes) { f.a.root.position.set(f.x, this.y + this.bob, f.z); f.a.root.rotation.y = Math.atan2(G.body.x - f.x, G.body.z - f.z); f.a.update(dt); f.a.uniform("uAlpha", 1); f.a.uniform("uGhost", Math.sin(this.t * 3 + f.i) > 0.86 ? 1.1 : 0); } }
  get extra() { return [...this.fakes, ...this.letters]; }
  clear() { for (const f of this.fakes) f.a.dispose(); this.fakes = []; for (const l of this.letters) l.m.removeFromParent(); this.letters = []; }
  // The five pieces of the seal come apart a little with every phase and every letter that hits him
  after(dt) { const c = this.crack = this.stunT > 0 ? 0 : Math.max(this.crack - dt * 0.012, (this.phase - 1) * 0.3); if (this.stunT <= 0) for (let i = 0; i < 5; i++) { const b = this.a.bones[`seal${i}`], h = b && (b.userData.home ||= b.position.clone()), a = [0.925, 2.2, 3.45, 4.6, 5.916][i]; if (b) b.position.set(h.x + Math.cos(a) * 0.07 * c, h.y, h.z + Math.sin(a) * 0.07 * c); } const d = this.a.bones.drip; if (d && this.stunT <= 0) d.scale.set(1, 1, 0.12 + c * 0.35); if (!this.dead) this.mailbag(dt); }
  // Return to sender: big, slow letters that follow Byte. Two shots turn one around, and it cracks the seal
  *post() {
    const need = 2 + (this.phase > 1), n = need + 1, me = this; this.back = 0; G.ui.toast(this.toldP ? "Return to sender!" : "Shoot the big letters to send them back!", "star"); this.toldP = true;
    for (let i = 0; i < n && this.back < need; i++) { this.play("shoot", { once: true, again: true }); yield* this.wait(0.24, (t, dt) => this.face(6, dt)); const l = this.part(() => {}, (d) => { if (l.home) return; l.hp -= d; sound("hit", l, { vol: 0.6 }); burst(l, 0xffd9a0, 6, { speed: 4 }); if (l.hp <= 0) { l.home = true; l.t = 0; ring(l, 0xffe14d, 2, 0.35, { up: 0 }); sfx("unlock"); } }); l.m = make("boss_email_letter"); gfx.scene.add(l.m); Object.assign(l, { x: this.x + Math.sin(this.yaw) * 1.4, y: 2 + this.bob, z: this.z + Math.cos(this.yaw) * 1.4, r: 0.75, h: 0.9, t: 0, i, lure: 5, hp: 16 * FORMS[G.hero.form].power, v: 4.6 + this.phase * 0.6, yaw: this.yaw + (i % 2 ? 0.7 : -0.7) }); me.letters.push(l); sound("mail", this, { far: 60 }); yield* this.wait(1.15 - this.phase * 0.1, (t, dt) => this.face(4, dt)); }
    for (let t = 0; t < 6 && this.letters.length && this.back < need; ) { t += yield; this.face(4, 1 / 60); }
    if (this.back >= need) { for (const l of this.letters) this.lose(l); this.letters = []; G.ui.pop("RETURN TO SENDER!", { x: this.x, y: this.y + 4.6, z: this.z }, "crit"); yield* this.stun(OPEN + 0.6); } else { G.ui.toast("Not enough letters came back. Here's more!", "warn"); this.step -= 1; yield* this.mail(); }
  }
  lose(l) { l.on = false; l.m.removeFromParent(); burst({ x: l.x, y: l.y + 0.4, z: l.z }, 0xffd9a0, 14, { kind: "square" }); }
  mailbag(dt) {
    const b = G.body; for (const l of this.letters) {
      l.t += dt; const tx = l.home ? this.wp.x : b.x, ty = l.home ? this.wp.y - 0.45 : b.y + 0.3, tz = l.home ? this.wp.z : b.z, dx = tx - l.x, dy = ty - l.y, dz = tz - l.z, d = Math.hypot(dx, dz) || 1;
      if (l.home) { const v = Math.min(d, 24 * dt); l.x += (dx / d) * v; l.z += (dz / d) * v; l.y += dy * Math.min(1, dt * 9); l.yaw += dt * 22; spark("star", l.x, l.y + 0.45, l.z, 0, 0, 0, 0xffe14d, 0.5, 0.3); } else { l.yaw += clamp(wrap(Math.atan2(dx, dz) - l.yaw), -2.2 * dt, 2.2 * dt); l.x += Math.sin(l.yaw) * l.v * dt; l.z += Math.cos(l.yaw) * l.v * dt; l.y += clamp(dy, -2.4 * dt, 2.4 * dt); if (Math.random() < dt * 20) spark("dot", l.x, l.y + 0.4, l.z, 0, 0.4, 0, 0xff4a2a, 0.3, 0.5); }
      l.m.position.set(l.x, l.y + 0.45 + Math.sin(l.t * 6) * 0.08, l.z); l.m.rotation.set(Math.sin(l.t * 5) * 0.15, l.yaw, Math.sin(l.t * 7) * 0.2); l.m.scale.setScalar(Math.min(1, 0.3 + l.t * 4)); blob(l.x, 0, l.z, 0.6);
      if (l.home && d < 0.8) { this.back++; this.crack += 0.9; this.look.hit(); this.a.flash(1, 0.5, 0.2, 0.15); this.play("hurt", { once: true, again: true }); sound("stamp", this, { far: 60 }); shake(0.35); burst(this.wp, 0xff3a14, 18, { speed: 7 }); this.lose(l); } else if (!l.home && !G.dead && d < 0.9 && Math.abs(b.y + 0.5 - l.y - 0.45) < 1.2) { hurt(1, l, { push: 7 }); this.lose(l); } else if (!l.home && l.t > 7.5) this.lose(l);
    } if (this.letters.some((l) => !l.on)) this.letters = this.letters.filter((l) => l.on);
  }
  *ready() { this.play("idle"); const a = rnd(0, 6.28), d = rnd(4, 11); yield* this.walkTo(Math.sin(a) * d, Math.cos(a) * d, 5 + this.phase, 1.2); }
  *mail() { this.play("tell", { once: true }); yield* this.tell(0.5); for (let i = 0; i < 2 + this.phase; i++) { this.play("shoot", { once: true, again: true }); yield* this.wait(0.2, (t, dt) => this.face(6, dt)); const m = this.mouth(0.5); for (const q of [-0.5, 0.5]) aimed(m, 6.5, { color: 0xffffff, size: 0.34, home: 1.5, life: 3.6, long: 1 }, q); sound("mail", this, { far: 50 }); yield* this.wait(0.4, (t, dt) => this.face(4, dt)); } }
  *rain() { this.play("special", { once: true }); yield* this.tell(0.6, 0xff5de8); sfx("notify"); for (let i = 0; i < 5 + this.phase * 3; i++) { const b = G.body, near = i % 3 === 0, x = near ? b.x + b.vx * 0.4 : rnd(-1, 1) * this.R * 0.8, z = near ? b.z + b.vz * 0.4 : rnd(-1, 1) * this.R * 0.8; danger({ x, z, r: 1.7, warn: 1, hit: 0.2, color: 0xff5de8, high: 1.6, onHit: (d) => blast({ x: d.x, y: 0, z: d.z }, 1.7, 1, { color: 0xff5de8, foeDmg: 0 }) }); shoot({ x, y: 15, z }, { x: 0, y: -15, z: 0 }, { foe: true, dmg: 0, size: 0.45, life: 1, color: 0xffffff, ghost: true, long: 1.6 }); yield* this.wait(0.24 - this.phase * 0.03, (t, dt) => this.face(3, dt)); } yield* this.wait(0.8); }
  *stamp() { for (let i = this.phase; i--; ) yield* this.press(!i); }
  *press(last) { // rises over Byte and stamps the floor
    this.play("tell", { once: true }); yield* this.tell(0.4, 0xff4d5d); for (let t = 0; t < 0.95; ) { const dt = yield; t += dt; this.y += (4 - this.y) * Math.min(1, dt * 5); this.toward(G.body.x, G.body.z, 11, dt); } const m = danger({ x: this.x, z: this.z, r: 3, warn: 0.5, hit: 0.15, dmg: 2, high: 1.4 }); yield* this.wait(0.5); m.t = m.warn; this.down = true; this.play("slam", { once: true, again: true }); for (let v = 0; this.y > -1.1; ) { const dt = yield; v += 90 * dt; this.y = Math.max(-1.1, this.y - v * dt); } sound("stamp", this, { far: 60 }); this.slammed(10); yield* this.wait(last ? 0.8 : 0.35); this.down = false; for (let t = 0; t < 0.6; ) { const dt = yield; t += dt; this.y += (0 - this.y) * Math.min(1, dt * 7); } this.y = 0;
  }
  *spam() { G.ui.fakeNotice(this.phase); sfx("notify"); this.play("special", { once: true }); yield* this.wait(0.7); this.minions(["mail_flyer", "popup"], this.phase, 4); yield* this.mail(); }
}
Scam.prototype.fake = function* () { // copies that flicker. A shot at a copy only makes it angry
  this.clear(); this.play("special", { once: true }); yield* this.tell(0.6, 0xb07dff); bits({ x: this.x, y: 2.5, z: this.z }, 0x5db4ff, 40, { r: 2, h: 2 }); sfx("glitch"); const n = 2 + (this.phase > 2 ? 1 : 0), start = rnd(0, 6.28), me = this, spots = Array.from({ length: n + 1 }, (_, i) => start + (i / (n + 1)) * 6.283); const mine = Math.floor(Math.random() * (n + 1)); let k = 0;
  spots.forEach((a, i) => { if (i === mine) { me.x = Math.sin(a) * 9; me.z = Math.cos(a) * 9; return; } const f = this.part(() => {}, (d) => { if (!f.on || f.gone) return; f.hp -= d; f.a.flash(0.4, 0.7, 1, 0.1); if (f.hp > 0) return; f.on = false; f.gone = true; burst({ x: f.x, y: f.y + 1.4, z: f.z }, 0x5db4ff, 30, { kind: "square" }); G.ui.pop("FAKE!", { x: f.x, y: f.y + 2, z: f.z }, "warn"); sfx("popup"); this.fakes = this.fakes.filter((q) => q !== f); f.a.dispose(); if (G.foes.length < 4) spawnFoe("mail_flyer", f.x, 0.05, f.z); }); f.a = new Actor(MODEL[this.n]); gfx.scene.add(f.a.root); f.a.play("idle"); f.x = Math.sin(a) * 9; f.z = Math.cos(a) * 9; f.y = this.low(); f.r = this.r; f.h = this.h; f.i = k++; f.hp = 30 * FORMS[G.hero.form].power; this.fakes.push(f); });
  G.ui.toast("Which one is real? Copies flicker!", "warn"); const hunt = (this.hunt = { got: 0, need: 42 * FORMS[G.hero.form].power }); for (let t = 0, c = 0; t < 9 && this.fakes.length && hunt.got < hunt.need; ) { const dt = yield; t += dt; this.face(5, dt); const v = 0.5 * dt, s = Math.sin(v), o = Math.cos(v); for (const q of [this, ...this.fakes]) { const x = q.x * o + q.z * s, z = q.z * o - q.x * s; q.x = x; q.z = z; } if ((c -= dt) <= 0) { c = 1.1; const q = pick([this, ...this.fakes]); aimed({ x: q.x, y: 2.6, z: q.z }, 9, { color: 0x5db4ff, size: 0.3 }); sound("mail", q, { far: 50 }); } } for (const f of this.fakes) bits({ x: f.x, y: 2.5, z: f.z }, 0x5db4ff, 16); this.clear(); this.hunt = null; if (hunt.got >= hunt.need) { G.ui.pop("FOUND!", { x: this.x, y: this.y + 3.4, z: this.z }, "crit"); yield* this.stun(OPEN); } else { G.ui.toast("Too slow! He mixed them up again.", "warn"); this.step -= 1; yield* this.rain(); }
};
// ================================================================ 3. The Binary Beast: three shapes, three pads
const PADS = [[0, 9], [9, -5], [-9, -5]], SHAPE = [{ name: "HUNTER", color: 0xff5d5d, scale: 1, v: 6.5 }, { name: "GIANT", color: 0xffe14d, scale: 1.45, v: 3.2 }, { name: "SWARM", color: 0x54f0d8, scale: 0.72, v: 5 }];
class Beast extends Boss {
  constructor() { super(3); this.r = 1.4; this.h = 3; this.lines = ["01010100 01010010 01011001! It wants you to TRY.", "Error: too many teeth!"]; this.shape = -1; this.shieldHint = this.hint = "Its code is protected. Wait until its pad lights up, then stand on it!"; this.cue = "Its spine is open! Break the cubes, one by one!"; this.aimHint = "Aim for the glowing cube on its back!"; this.wr = 0.62; this.cube = 0; this.lift = [0, 0, 0]; this.spot = "code0"; this.live = false; this.debug = 0; this.pads = PADS.map(([x, z], i) => { const m = new T.Mesh(new T.CylinderGeometry(2.2, 2.2, 7, 28, 1, true).translate(0, 3.5, 0), new T.MeshBasicMaterial({ color: SHAPE[i].color, transparent: true, opacity: 0, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending })); m.position.set(x, 1.2, z); gfx.scene.add(m); return m; }); this.copies = []; }
  get color() { return SHAPE[Math.max(0, this.shape)].color; }
  get extra() { return this.copies; }
  clear() { for (const m of this.pads) { m.removeFromParent(); m.geometry.dispose(); m.material.dispose(); } this.pads = []; this.shed(); }
  shed() { for (const c of this.copies) c.a.dispose(); this.copies = []; }
  every(dt) {
    this.pads.forEach((m, i) => { const on = this.shield && i === this.shape; m.material.opacity += ((on ? (this.live ? 0.32 + 0.14 * Math.sin(this.t * 5) + this.debug * 0.4 : 0.08) : 0.02) - m.material.opacity) * Math.min(1, dt * 6); m.scale.setScalar(on && this.live ? 1 : 0.8); }); if (this.want) this.scale += (this.want - this.scale) * Math.min(1, dt * 5);
    if (this.shield) { const [x, z] = PADS[this.shape], done = this.live && this.hold(x, z, dt); if (done) { this.shield = 0; this.live = false; sfx("unlock"); G.ui.toast("DEBUGGED! Its shield is gone!", "star"); ring({ x, y: 1.3, z }, this.color, 5, 0.6); const n = 22; for (let i = 0; i < n; i++) spark(i % 2 ? "one" : "zero", x + (this.x - x) * (i / n), 2 + Math.sin((i / n) * 3.1) * 3, z + (this.z - z) * (i / n), 0, 0.6, 0, this.color, 0.7, 0.9); this.shed(); this.run = this.opened(); } else if (Math.random() < 0.25) { const a = rnd(0, 6.28); spark(pick(["zero", "one"]), this.x + Math.sin(a) * this.r * 1.5 * this.scale, this.y + rnd(0.4, 3) * this.scale, this.z + Math.cos(a) * this.r * 1.5 * this.scale, 0, 0.6, 0, this.color, 0.5, 0.6); } }
    for (const c of this.copies) { c.t += dt; const b = G.body, dx = b.x - c.x, dz = b.z - c.z, d = Math.hypot(dx, dz) || 1; c.yaw += clamp(wrap(Math.atan2(dx, dz) - c.yaw), -4 * dt, 4 * dt); const v = 4.2 + Math.sin(c.t * 2 + c.i * 2) * 2; c.x += Math.sin(c.yaw) * v * dt; c.z += Math.cos(c.yaw) * v * dt; c.a.root.position.set(c.x, 0, c.z); c.a.root.rotation.y = c.yaw; c.a.update(dt); blob(c.x, 0, c.z, 0.9); if (d < 1.2 && b.y < 1.7) hurt(1, c); }
  }
  // The hatches on its spine open one after another. Every cube takes a third of what one opening allows
  wounded() { const n = Math.min(2, Math.floor((1 - this.room / this.room0) * 3 + 0.001)); if (n <= this.cube && this.room > 0.01) return; burst(this.wp, 0xffa21a, 26, { speed: 9 }); bits(this.wp, 0xffd23c, 14, { r: 0.6 }); ring(this.wp, 0xffa21a, 2.4, 0.4, { up: 0 }); sfx("glitch"); shake(0.3); G.ui.pop(`${Math.min(3, this.cube + 1)} / 3`, { x: this.wp.x, y: this.wp.y + 1.2, z: this.wp.z }, "crit"); if (this.room > 0.01) { this.cube = n; this.spot = `code${n}`; } }
  after(dt) {
    if (this.stunT <= 0) { this.cube = 0; this.spot = "code0"; } const B = this.a.bones, open = this.stunT > 0 || this.dead;
    for (let i = 0; i < 3; i++) { const want = open && i === this.cube ? 1 : 0, gone = open && i < this.cube, k = (this.lift[i] += ((want || gone ? 1 : 0) - this.lift[i]) * Math.min(1, dt * 13)), c = B[`code${i}`]; if (!c) continue; const h = (c.userData.home ||= c.position.clone()); c.position.set(h.x, h.y, h.z + k * (0.66 + 0.06 * Math.sin(this.t * 4))); c.rotation.set(0, 0, k * this.t * 1.8); c.scale.setScalar(gone ? 0.001 : 0.62 + k * 0.78); for (const [s, q] of [["L", 1], ["R", -1]]) { const l = B[`lid${s}${i}`]; if (l) l.rotation.set(0, q * k * 1.9, 0); } if (gone && Math.random() < dt * 6) { c.getWorldPosition(V); spark("smoke", V.x, V.y, V.z, 0, 1.4, 0, 0x33405a, 0.5, 0.8); } }
  }
  *opened() { yield* this.stun(OPEN + 1); this.shape = -1; this.step = -1; }
  *morph() { // takes the next shape, with the pad that belongs to it
    this.shed(); const l = [0, 1, 2].filter((i) => i !== this.shape); this.shape = pick(l); const S = SHAPE[this.shape]; this.play("special", { once: true }); sfx("glitch"); G.ui.toast(`SHAPE: ${S.name}. Dodge until its pad is charged!`, "warn"); for (let t = 0; t < 1.2; ) { const dt = yield; t += dt; for (let k = 0; k < 2; k++) spark(pick(["zero", "one"]), this.x + rnd(-2, 2), this.y + rnd(0, 3.5), this.z + rnd(-2, 2), 0, 2, 0, S.color, 0.6, 0.6); } this.want = S.scale; const c = new T.Color(S.color); for (const m of this.a.mats) m.userData.uni.uTintC.value.setRGB(0.6 + c.r * 0.5, 0.6 + c.g * 0.5, 0.6 + c.b * 0.5); this.shield = S.color; ring(this, S.color, 7, 0.6); sound("bossRoar", this, { vol: 0.7, far: 60 });
    if (this.shape === 2) for (let i = 0; i < 1 + this.phase; i++) { const c = { on: true, t: i, i, x: this.x + rnd(-3, 3), z: this.z + rnd(-3, 3), y: 0, yaw: rnd(-3, 3), r: 0.9, h: 2.2, hp: 60 * FORMS[G.hero.form].power, push() {}, where() {}, hit: (d) => { if (!c.on) return; c.hp -= d; c.a.flash(); if (c.hp <= 0) { c.on = false; burst({ x: c.x, y: 1, z: c.z }, S.color, 30); sound("kill", c); G.objs.drop(c.x, 0, c.z, 4); this.copies = this.copies.filter((q) => q !== c); c.a.dispose(); } } }; c.a = new Actor(MODEL[3]); c.a.root.scale.setScalar(0.5); for (const m of c.a.mats) m.userData.uni.uTintC.value.set(S.color); gfx.scene.add(c.a.root); c.a.play("move", { speed: 1.5 }); this.copies.push(c); }
  }
  // Takes a shape, attacks twice, and only then its pad works. It keeps attacking until Byte has stood there long enough
  *brain() { if (!this.shield) { this.live = false; this.debug = 0; this.moves = 0; yield* this.morph(); return; } yield* this.ready(); const l = [["pounce", "bite"], ["quake", "boulders"], ["volley", "pounce"]][this.shape]; yield* this[(this.last = l[this.moves++ % 2])](); if (this.moves === 2 && this.shield) { this.live = true; sfx("unlock"); G.ui.toast("The pad is charged! Hold your ground on it.", "star"); ring({ x: PADS[this.shape][0], y: 1.3, z: PADS[this.shape][1] }, this.color, 6, 0.7); } }
  *pounce() { for (let i = 0; i < 1 + this.phase; i++) { this.play("tell", { once: true, again: true }); yield* this.tell(i ? 0.35 : 0.6, this.color); const b = G.body, x = clamp(b.x + b.vx * 0.25, -15, 15), z = clamp(b.z + b.vz * 0.25, -15, 15); this.yaw = Math.atan2(x - this.x, z - this.z); danger({ x, z, r: 2.2 * this.scale, warn: 0.62, hit: 0.15, color: this.color }); this.play("slam", { once: true, again: true }); yield* this.hop(x, z, 0.62, 3.4, () => this.slammed(this.scale > 0.9 ? 6 : 4)); yield* this.wait(0.35); } }
  *bite() { this.play("tell", { once: true }); yield* this.tell(0.5, this.color); this.play("move", { speed: 1.8 }); for (let t = 0; t < 2.4; ) { const dt = yield; t += dt; this.face(1.9, dt); this.x += Math.sin(this.yaw) * 9.5 * dt; this.z += Math.cos(this.yaw) * 9.5 * dt; } yield* this.wait(0.9); }
  *quake() { for (let i = 0; i < 1 + this.phase; i++) { this.play("slam", { once: true, again: true }); yield* this.tell(0.65, this.color); this.slammed(14); yield* this.wait(0.55, (t, dt) => this.face(3, dt)); } }
  *boulders() { this.play("shoot", { once: true }); yield* this.tell(0.5, this.color); for (let i = 0; i < 3 + this.phase * 2; i++) { const b = G.body, x = b.x + rnd(-3, 3) * (i ? 1 : 0), z = b.z + rnd(-3, 3) * (i ? 1 : 0); danger({ x, z, r: 1.7, warn: 1, hit: 0.15, color: this.color, high: 1.7 }); lobbed({ x: this.x, y: 4, z: this.z }, x, 0.2, z, 1, { size: 0.55, color: this.color, onLand: (p) => { puff(p, 8); sound("boom", p, { vol: 0.5, far: 50, step: 0.08 }); } }); yield* this.wait(0.16, (t, dt) => this.face(4, dt)); } yield* this.wait(1.1); }
  *volley() { this.play("shoot", { once: true }); yield* this.tell(0.45, this.color); for (let i = 0; i < 6 + this.phase * 2; i++) { this.fan(1, 0, 12, { color: this.color, size: 0.24, up: 0.6 }); yield* this.wait(0.15, (t, dt) => { this.face(6, dt); this.x += Math.cos(this.yaw) * 4 * dt; this.z -= Math.sin(this.yaw) * 4 * dt; }); } }
}
// ================================================================ 4. H.I.V.: a hacker in a virus suit. Half of the floor is always his
class Hiv extends Boss {
  constructor() { super(4); this.r = 1.9; this.h = 3.6; this.color = 0x7dff5d; this.solid = true; this.shieldHint = "His helpers protect him. Clear them out first!"; this.hint = "His shell is too hard. Beat his helpers and wear him out!"; this.cue = "He's worn out! Get behind him and shoot the sac!"; this.aimHint = "Not here! The sac is on his back!"; this.wr = 0.9; this.lines = ["He hacked the floor. Watch your half!", "He's typing faster now. Rude."]; this.beams = []; this.clock = 5; }
  cycle() { return { 1: ["sneeze", "crawl", "infect"], 2: ["beamsMove", "rest", "crawl", "infect"], 3: ["crawl", "sneeze", "infect", "beamsMove", "rest"] }[this.phase]; }
  clear() { for (const b of this.beams) b.removeFromParent(); this.beams = []; }
  every(dt) {
    if (this.awake && this.phase > 1 && (this.clock -= dt) <= 0) { this.clock = 7.5 - this.phase * 0.7; this.half = this.half === undefined ? Math.atan2(G.body.x, G.body.z) - 0.4 : this.half + Math.PI; danger({ shape: 1, x: 0, z: 0, r: 17, yaw: this.half, warn: 2, hit: 1.9, color: 0xff6a2a, high: 0.7, onHit: () => { sfx("overload"); shake(0.35); } }); sfx("bossWarn"); if (!this.told) { this.told = true; G.ui.toast("Half of the floor heats up! Jump on a pillar or run to the other side.", "warn"); } }
    if (this.shield) { if (!this.guard?.some((f) => f.on)) { this.shield = 0; sfx("unlock"); this.run = this.rest(); } else if (Math.random() < 0.3) { const a = rnd(0, 6.28), u = rnd(0, 3.6); spark("square", this.x + Math.sin(a) * 2.4, this.y + u, this.z + Math.cos(a) * 2.4, 0, 0, 0, 0x7dff5d, 0.4, 0.35); } }
    if (this.spin) { this.spin.t += dt; const s = this.spin, on = s.t > 1 && s.t < s.len, a = s.yaw + Math.max(0, s.t - 1) * s.v; this.beams.forEach((m, i) => { const q = a + (i / this.beams.length) * 6.283; m.visible = true; m.position.set(this.x, 0.5, this.z); m.rotation.y = q; const w = on ? 0.13 + Math.sin(this.t * 60) * 0.03 : 0.03; m.scale.set(w, w, 20); if (on && !G.dead) { const b = G.body, dx = b.x - this.x, dz = b.z - this.z, vx = Math.sin(q), vz = Math.cos(q), al = dx * vx + dz * vz; if (al > 1 && al < 20 && Math.abs(dx * vz - dz * vx) < 0.45 && b.y < 0.55) hurt(1, null); } }); if (s.t > s.len) { this.clear(); this.spin = null; } }
  }
  *ready() { this.play("idle"); const a = rnd(0, 6.28), d = rnd(2, 8); yield* this.walkTo(Math.sin(a) * d, Math.cos(a) * d, 4 + this.phase, 1.2); }
  *sneeze() { this.play("tell", { once: true }); yield* this.tell(0.6); for (let i = 0; i < 1 + this.phase; i++) { this.play("shoot", { once: true, again: true }); sound("sneeze", this, { far: 60 }); yield* this.wait(0.2, (t, dt) => this.face(6, dt)); this.fan(5 + this.phase, 1.5, 9.5, { color: 0x7dff5d, up: 0.45 }); yield* this.wait(0.5, (t, dt) => this.face(4, dt)); } }
  // Runs a ring around Byte and leaves a toxic trail that stays. One gap is left open, or Byte jumps over
  *crawl() {
    const b = G.body, R = 5.4, lim = this.R - R - 0.6, l = Math.hypot(b.x, b.z), k = l > lim ? lim / l : 1, cx = b.x * k, cz = b.z * k, way = Math.random() < 0.5 ? -1 : 1, a0 = Math.atan2(this.x - cx, this.z - cz); if (!this.toldS) { this.toldS = true; G.ui.toast("Toxic trail! Get out before the ring closes.", "warn"); }
    this.play("tell", { once: true }); yield* this.tell(0.55, 0x7dff5d); yield* this.walkTo(cx + Math.sin(a0) * R, cz + Math.cos(a0) * R, 12, 1.4); this.play("move", { speed: 2.6 }); let n = 0; const turn = 5.1 + this.phase * 0.14, len = 2.5 - this.phase * 0.2;
    yield* this.wait(len, (t, dt) => { const a = a0 + way * turn * (t / len); this.x = cx + Math.sin(a) * R; this.z = cz + Math.cos(a) * R; this.yaw = a + way * 1.57; if (t / len >= n / 13) { n++; danger({ x: this.x, z: this.z, r: 1.55, warn: 0.5, hit: 5 + this.phase, high: 0.45, color: 0x2c8a12 }); puff({ x: this.x, y: 0, z: this.z }, 4, 0x6dff2a, { size: 0.9 }); if (n % 3 === 0) sound("step", this, { vol: 0.9, far: 50 }); } });
    this.play("idle"); yield* this.wait(0.3, (t, dt) => this.face(9, dt)); yield* this.sneezeLight();
  }
  *infect() { this.play("special", { once: true }); yield* this.tell(0.7, 0x7dff5d); const before = new Set(G.foes); this.minions(this.phase > 2 ? ["virus_basic", "virus_float", "virus_split"] : ["virus_basic", "virus_float"], 1 + this.phase, 5); this.guard = G.foes.filter((f) => !before.has(f) || f.on); if (this.guard.length) { this.shield = 0x7dff5d; sfx("shieldUp"); G.ui.toast("He hides behind his helpers! Clear them out.", "warn"); } yield* this.wait(1); for (let t = 0; t < 13 && this.shield; ) { yield* this.sneezeLight(); t += 1.6; yield* this.wait(0.9, (q, dt) => this.face(3, dt)); } this.shield = 0; yield* this.rest(); }
  // He slumps down where he stands and doesn't turn, so there's time to run around him
  *rest() { sound("sneeze", this, { far: 60 }); yield* this.stun(OPEN + 2.2); }
  *sneezeLight() { this.play("shoot", { once: true, again: true }); yield* this.wait(0.4, (t, dt) => this.face(5, dt)); this.fan(3, 0.6, 9, { color: 0x7dff5d, up: 0.45 }); yield* this.wait(0.3); }
}
Hiv.prototype.beamsMove = function* () { this.play("special", { once: true }); sfx("bossWarn"); const n = 1 + this.phase; this.clear(); for (let i = 0; i < n; i++) { const m = new T.Mesh((Hiv.geo ||= new T.CylinderGeometry(1, 1, 1, 8).rotateX(Math.PI / 2).translate(0, 0, 0.5)), (Hiv.mat ||= new T.MeshBasicMaterial({ color: new T.Color(0.7, 3, 0.5) }))); m.visible = false; gfx.scene.add(m); this.beams.push(m); } this.spin = { t: 0, len: 6.5, yaw: rnd(0, 6), v: (Math.random() < 0.5 ? -1 : 1) * (0.75 + this.phase * 0.12) }; G.ui.toast("Jump over the beams!", "warn"); yield* this.wait(1); sfx("bossBeam"); yield* this.wait(5.6, (t, dt) => { if (t > 2 && Math.floor(t * 1.2) !== Math.floor((t - dt) * 1.2) && this.phase > 2) this.fan(1, 0, 9, { color: 0x7dff5d, up: 0.6 }); }); };
// ================================================================ 5. The Master Corruptor: he bends the whole room
class Corruptor extends Boss {
  constructor() {
    super(5); this.r = 2.2; this.h = 6.4; this.color = 0xff3d5a; this.phases = 5; this.z = 9; this.crit = 1.8; this.wr = 0.95; this.cells = []; this.cables = []; this.hint = "He's too strong. Wait until his hands get stuck in the floor!"; this.cue = "His screen is broken! Shoot the eye behind it!"; this.aimHint = "Aim for the eye in his screen!";
    this.lines = ["PHASE 2: His cables are under the floor. Find the gap!", "PHASE 3: He pulls you in. Run!", "PHASE 4: BLUE SCREEN. Find a safe tile!", "LAST PHASE: Everything. At once."];
  }
  cycle() { return { 1: ["hands", "spiral", "palms"], 2: ["cablesUp", "hands", "palms"], 3: ["dashes", "pull", "palms"], 4: ["blue", "cablesUp", "palms", "bugs", "blue", "palms"], 5: ["pull", "blue", "palms", "dashes", "cablesUp", "spiral", "palms"] }[this.phase]; }
  get extra() { return this.cells; }
  clear() { for (const c of this.cables) c.m.removeFromParent(); this.cables = []; this.cells = []; }
  every(dt) {
    const low = this.stunT > 0 || this.stuck; if (!low) this.bob = Math.sin(this.t * 1.4) * 0.3 + 0.5; else this.bob += (0 - this.bob) * Math.min(1, dt * 8);
    for (const c of this.cables) { c.t += dt; const k = c.t < c.warn ? 0 : c.t < c.warn + 0.12 ? (c.t - c.warn) / 0.12 : Math.max(0, 1 - Math.max(0, c.t - c.warn - 0.5) / 0.3); c.m.visible = k > 0; c.m.position.y = -2.7 + k * 2.7; c.m.rotation.y += dt * 5; if (k > 0 && !c.up) { c.up = true; puff({ x: c.m.position.x, y: 0, z: c.m.position.z }, 5, undefined, { size: 1 }); } if (c.t > c.warn + 0.9) { c.m.removeFromParent(); c.on = false; } } if (this.cables.some((c) => c.on === false)) this.cables = this.cables.filter((c) => c.on !== false);
  }
  // The cells on his hands: bright while they can be broken, dark once they are
  after() { for (const s of ["L", "R"]) { const b = this.a.bones[`palm${s}`], c = this.cells.find((q) => q.s === s); if (b) b.scale.setScalar(this.stuck ? (c?.on ? 1.35 + 0.12 * Math.sin(this.t * 9) : 0.3) : this.stunT > 0 ? 0.3 : 0.8); if (b && c) { b.getWorldPosition(V); c.x = V.x; c.y = V.y - 0.6; c.z = V.z; } } }
  shine(dt, on) { super.shine(dt, on); if (this.stuck && on !== false) this.look.mat.uniforms.uPow.value = 1; }
  *ready() { this.play("idle"); const a = Math.atan2(G.body.x, G.body.z) + Math.PI + rnd(-0.9, 0.9); yield* this.walkTo(Math.sin(a) * 11, Math.cos(a) * 11, 6 + this.phase * 0.6, 1.1); }
  *hands() { for (let i = 0; i < 2 + Math.min(2, this.phase); i++) { this.play("tell", { once: true, again: true }); yield* this.tell(0.4, 0xff4d5d); const b = G.body; for (const [x, z] of [[b.x + b.vx * 0.3, b.z + b.vz * 0.3], ...(this.phase > 2 ? [[b.x - b.vx * 0.5 + rnd(-4, 4), b.z + rnd(-4, 4)]] : [])]) danger({ x, z, r: 3, warn: 0.75, hit: 0.18, dmg: 2, high: 1.4, onHit: (d) => { sound("slam", d, { far: 70 }); shake(0.7); puff({ x: d.x, y: 0, z: d.z }, 14, undefined, { size: 1.4, speed: 6 }); wave({ x: d.x, y: 0, z: d.z }, 8, 0xff5de8); } }); this.play("slam", { once: true, again: true }); yield* this.wait(0.95, (t, dt) => this.face(3, dt)); } }
  *bugs() { this.play("special", { once: true }); yield* this.tell(0.6, 0xb07dff); this.minions(["bug_crawler", "parasite", "glitch_blob"], 3, 5); yield* this.wait(0.6); }
  *spiral() { this.play("shoot", { once: true }); yield* this.tell(0.8, 0xff5de8); const n = 26 + this.phase * 5, way = Math.random() < 0.5 ? -1 : 1; this.play("special"); for (let i = 0; i < n; i++) { const arms = this.phase > 3 ? 3 : 2; for (let k = 0; k < arms; k++) { const a = way * i * 0.27 + (k / arms) * 6.283; shoot({ x: this.x + Math.sin(a) * 2, y: 0.75, z: this.z + Math.cos(a) * 2 }, { x: Math.sin(a) * 8.5, y: 0, z: Math.cos(a) * 8.5 }, { foe: true, size: 0.3, life: 4, color: k % 2 ? 0x5db4ff : 0xff5de8, long: 1, ghost: false }); } if (i % 3 === 0) sound("spit", this, { vol: 0.5, far: 60 }); yield* this.wait(0.12); } this.play("idle"); }
  *dashes() { for (let i = 0; i < 3; i++) { this.play("tell", { once: true, again: true }); const b = G.body; this.yaw = Math.atan2(b.x - this.x, b.z - this.z); danger({ shape: 2, x: this.x, z: this.z, yaw: this.yaw, w: 4.4, l: 24, warn: 0.75, hit: 0.01, dmg: 0, high: -9 }); yield* this.tell(0.75, 0xff4d5d); this.play("move", { speed: 2.4 }); sound("charge", this, { far: 70 }); const x = Math.sin(this.yaw), z = Math.cos(this.yaw); for (let t = 0; t < 1; ) { const dt = yield; t += dt; this.x += x * 21 * dt; this.z += z * 21 * dt; bits({ x: this.x, y: 1, z: this.z }, 0xff5de8, 2, { r: 1.5 }); if (Math.hypot(this.x, this.z) > this.R - 1.5) break; } shake(0.5); yield* this.wait(0.3); } }
  // Walls of cables shoot out of the floor and roll over the arena. Every wall has a gap, a little further along than the last
  *cablesUp() {
    if (!this.toldC) { this.toldC = true; G.ui.toast("Cables! Follow the gap in the wall.", "warn"); } this.play("special", { once: true }); yield* this.tell(0.7, 0xb07dff); const b = G.body, yaw = this.yaw = Math.atan2(b.x - this.x, b.z - this.z), dx = Math.sin(yaw), dz = Math.cos(yaw), px = Math.cos(yaw), pz = -Math.sin(yaw), R = this.R + 1, off = b.x * px + b.z * pz; let gap = clamp(off + rnd(-2, 2), -12, 12), drift = Math.random() < 0.5 ? -1 : 1; const s0 = this.x * dx + this.z * dz + 3;
    for (let s = s0, i = 0; s < R - 1.5; s += 2.7, i++) {
      const half = Math.sqrt(Math.max(0, R * R - s * s)), G2 = 1.75; if (Math.abs(gap + drift * 1.5) > Math.min(half - 2, 13)) drift *= -1; gap += drift * (0.9 + this.phase * 0.14); const mx = dx * s, mz = dz * s, warn = 0.95;
      for (const q of [1, -1]) { const from = gap * q + G2, l = half - from; if (l < 1) continue; danger({ shape: 2, x: mx + px * q * from, z: mz + pz * q * from, yaw: Math.atan2(px * q, pz * q), w: 1.9, l, warn, hit: 0.5, high: 1.9, color: 0xff3ad6 }); for (let k = from + 0.7; k < half - 0.5; k += 2.6) { if (this.cables.length > 46) break; const m = make("boss_master_cable"); m.position.set(mx + px * q * k, -2.7, mz + pz * q * k); m.rotation.set(rnd(-0.12, 0.12), rnd(0, 6), rnd(-0.12, 0.12)); m.visible = false; gfx.scene.add(m); this.cables.push({ m, t: 0, warn }); } }
      if (i % 2 === 0) sound("slam", { x: mx, y: 0, z: mz }, { vol: 0.4, far: 60 }); yield* this.wait(0.42 - this.phase * 0.02);
    } yield* this.wait(0.7); this.play("idle");
  }
  // Everything slides towards him. Run away from the ring until he lets go, then jump the shock wave
  *pull() {
    if (!this.toldG) { this.toldG = true; G.ui.toast("He's pulling you in! Run!", "warn"); } this.play("roar", { once: true }); yield* this.tell(0.8, 0xb07dff); const len = 3.4 + this.phase * 0.15; danger({ x: this.x, z: this.z, r: 4.8, warn: 0.9, hit: len - 0.9, high: 3, color: 0xb03aff }); this.play("special", { once: true, speed: 0.45 }); let hum = 0;
    yield* this.wait(len, (t, dt) => { const b = G.body, x = this.x - b.x, z = this.z - b.z, d = Math.hypot(x, z) || 1, v = (3.6 + this.phase * 0.25) * Math.min(1, t * 2); if (d > 2 && !G.dead) { b.x += (x / d) * v * dt; b.z += (z / d) * v * dt; } if ((hum -= dt) <= 0) { hum = 0.5; sound("bossBeam", this, { vol: 0.4, far: 70 }); ring({ x: this.x, y: 0.2, z: this.z }, 0xb03aff, 12, 0.5); } for (let i = 0; i < 2; i++) { const a = rnd(0, 6.28), r = rnd(7, 16); spark(pick(["zero", "one", "dot"]), this.x + Math.sin(a) * r, rnd(0.2, 3), this.z + Math.cos(a) * r, -Math.sin(a) * r * 1.5, 0.4, -Math.cos(a) * r * 1.5, 0xd05aff, 0.45, 0.6, { gravity: 0, drag: 0 }); } });
    this.play("slam", { once: true, again: true }); sound("slam", this, { far: 70 }); shake(0.8); wave({ x: this.x, y: 0, z: this.z }, 17, 0xff5de8, { v: 11 }); yield* this.wait(0.9);
  }
  // The floor crashes in squares. First one half of the tiles, then the other
  *blue() {
    if (!this.toldB) { this.toldB = true; G.ui.toast("BLUE SCREEN! Stand on a tile without a mark.", "warn"); } this.play("special", { once: true }); yield* this.tell(0.6, 0x3f7bff); const W = 6.4, runs = this.phase > 4 ? 3 : 2;
    for (let k = 0; k < runs; k++) { sfx("bossWarn"); for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) { if ((i + j + k) & 1 || Math.hypot(i, j) * W > this.R - 1) continue; danger({ shape: 2, x: i * W, z: j * W - W / 2, yaw: 0, w: W, l: W, warn: k ? 1.15 : 1.5, hit: 0.45, high: 1.1, color: 0x2f6bff }); } yield* this.wait(k ? 1.15 : 1.5, (t, dt) => this.face(3, dt)); sfx("glitch"); sfx("overload"); shake(0.6); yield* this.wait(0.5); }
  }
  // Both hands go through the floor and stay there. Break the two cells and his screen gives in. Too slow, and he does his last move again
  *palms() {
    this.play("tell", { once: true, again: true }); yield* this.tell(0.6, 0xffe14d); this.face(9, 1); this.play("slam", { once: true, again: true }); const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw); danger({ x: this.x + fx * 2, z: this.z + fz * 2, r: 4.6, warn: 0.2, hit: 0.15, dmg: 2, high: 1.4 }); yield* this.wait(0.2); sound("slam", this, { far: 70 }); shake(0.9); this.stuck = true; this.play("jam", { fade: 0.12 });
    this.cells = ["L", "R"].map((s) => { const c = this.part(() => {}, (d, o) => { if (!c.on) return; c.hp -= d; this.look.hit(); sound("bossHit", c, { vol: 0.5, step: 0.05 }); burst({ x: c.x, y: c.y + 0.6, z: c.z }, 0xff3ad6, 5, { speed: 5 }); if (c.hp > 0) return; c.on = false; c.lure = 0; sfx("unlock"); shake(0.5); burst({ x: c.x, y: c.y + 0.6, z: c.z }, 0xff8af0, 36, { speed: 9 }); G.ui.pop(this.cells.some((q) => q.on) ? "ONE MORE!" : "BROKEN!", { x: c.x, y: c.y + 2, z: c.z }, "crit"); }); return Object.assign(c, { s, r: 0.7, h: 1.2, lure: 6, hp: 48 * FORMS[G.hero.form].power }); });
    G.ui.cue(this.toldH ? "" : "His hands are stuck! Break the cells on both of them."); this.toldH = true; let shot = 1.4;
    yield* (function* (me) { for (let t = 0; t < 7.5 && me.cells.some((c) => c.on); ) { const dt = yield; t += dt; if ((shot -= dt) <= 0) { shot = 1.7 - me.phase * 0.12; const n = 3 + (me.phase > 2 ? 2 : 0), m = { x: me.x + fx * 1.6, y: 2.6, z: me.z + fz * 1.6 }; for (let i = 0; i < n; i++) aimed(m, 8.5, { size: 0.3 }, (i / (n - 1) - 0.5) * 1.1); sound("throw", me, { far: 60 }); } } })(this);
    const won = !this.cells.some((c) => c.on); this.stuck = false; this.cells = []; if (won) { sfx("glitch"); shake(0.8); burst(this.wp, 0xff8af0, 40, { speed: 11 }); yield* this.stun(OPEN + 0.8); } else { G.ui.toast("He pulled his hands out!", "warn"); this.play("roar", { once: true }); this.step -= 2; yield* this.wait(0.8); }
  }
}
export const makeBoss = (n) => new [null, Trojan, Scam, Beast, Hiv, Corruptor][n]();
