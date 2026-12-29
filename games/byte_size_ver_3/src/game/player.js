/*
 * Byte under the player's control: turns the input into movement, and looks after hearts, the firewall
 * armor, falling, hazards, checkpoints and losing a life. How the body moves is in body.js.
 */
import { gfx, post, T } from "../core/gfx.js";
import { FORMS } from "../config.js";
import { save, maxHearts, settings } from "../core/storage.js";
import { input } from "../core/input.js";
import { sfx, sound } from "../core/audio.js";
import { G } from "./state.js";
import { cam, shake, resetCam } from "./camera.js";
import { burst, bits, puff, ring, spark, blob } from "./fx.js";
import { Body } from "./body.js";
import { gun, resetGun } from "./combat.js";
export const ARMOR = [1, 2, 3, 4, 5], armorWait = () => (save.up.firewall > 1 ? 4.5 : 7); // seconds without damage until a bar comes back
export function skills() { const b = G.body, m = save.up.move; b.skill.air = m > 0 ? 2 : 0; b.skill.dash = m > 1; b.skill.hover = m > 2; b.haste = m > 3 ? 1.1 : 1; }
// Reads the upgrades again. fill: also fills hearts, armor and energy
export function refreshStats(fill) { const hp = maxHearts() * 2, old = G.maxHp; G.maxHp = hp; G.maxArmor = ARMOR[save.up.firewall]; if (fill) { G.hp = hp; G.armor = G.maxArmor; } else if (hp > old) G.hp += hp - old; G.hp = Math.min(G.hp, hp); G.armor = Math.min(G.armor, G.maxArmor); G.hero?.setArmor(save.up.firewall); if (G.body) skills(); }
export function spawnPlayer(p, fill = true) { G.body = new Body(p.x, p.y + 0.02, p.z); G.body.yaw = p.yaw || 0; G.dead = false; G.hurtT = 0; G.safe = { x: p.x, y: p.y, z: p.z, yaw: p.yaw || 0, t: 0 }; refreshStats(fill); resetGun(); resetCam(G.body, p.yaw || 0); G.hero.group.visible = true; G.hero.aim = 0; G.hero.lock = 0; G.hero.yaw = G.body.yaw; G.hero.actor.root.scale.setScalar(FORMS[G.hero.form].scale); G.hero.move(0, G.body); }

// from: where it comes from (pushes Byte away). Returns true when it did damage
export function hurt(n, from, o = {}) {
  const b = G.body; if (G.dead || G.hurtT > 0 || G.god || G.mode !== "play" || (b.dash > 0 && !o.fall && save.up.move > 3)) return false; n = Math.max(1, Math.round(n)); G.calm = 0; G.armorT = G.armorFrom = 0; if (G.run) G.run.hits = (G.run.hits || 0) + 1;
  if (!o.fall && G.armor > 0) { // the firewall takes it
    if (save.up.firewall > 3 && (G.half = !G.half)) n = Math.max(0, n - 1); const took = Math.min(G.armor, n); G.armor -= took; n -= took; G.ui.armor(); sfx(G.armor > 0 ? "shield" : "shieldHit"); ring({ x: b.x, y: b.y + 0.6, z: b.z }, 0x5dffb0, 1.9, 0.35, { up: 0 }); burst({ x: b.x, y: b.y + 0.7, z: b.z }, 0x5dffb0, 14, { kind: "square", size: 0.2 }); if (save.up.firewall > 2) for (const f of G.foes) if (f.on && Math.hypot(f.x - b.x, f.z - b.z) < 2.6 && Math.abs(f.y - b.y) < 2) f.hit(18 * FORMS[save.form].power, { x: f.x - b.x, z: f.z - b.z, heavy: true }); if (!G.armor) G.ui.toast("Firewall down! It comes back when you avoid damage.", "shield");
  }
  if (n > 0) { G.hp = Math.max(0, G.hp - n); G.ui.hearts(); sfx("hurt"); post.hurt = 1; post.glitch = Math.max(post.glitch, 0.5); G.hero.face.set("hurt", 0.7); burst({ x: b.x, y: b.y + 0.7, z: b.z }, [0xff5d7a, FORMS[save.form].glow], 12); G.stop = Math.max(G.stop, 0.06); }
  G.hurtT = 1.15; G.hero.actor.flash(1, 0.25, 0.35, 0.2); shake(n > 0 ? 0.55 : 0.3); if (navigator.vibrate && input.last === "touch") try { navigator.vibrate(n > 0 ? 60 : 25); } catch { /* not allowed */ }
  if (from && !o.fall) { const dx = b.x - from.x, dz = b.z - from.z, d = Math.hypot(dx, dz) || 1, p = o.push ?? 7; b.vx = (dx / d) * p; b.vz = (dz / d) * p; b.vy = Math.max(b.vy, 4.4); b.ground = null; if (n > 0) G.hero.once("hurt", { lock: 0.22 }); }
  if (G.hp <= 0) die(); return true;
}
export function heal(n) { if (G.hp >= G.maxHp) return false; G.hp = Math.min(G.maxHp, G.hp + n); G.ui.hearts(); bits(G.body, 0xff8aa0, 10); return true; }
export function die() { if (G.dead) return; G.dead = true; G.deadT = 0; G.body.vx = G.body.vz = 0; sfx("death"); G.hero.face.set("dead"); G.hero.once("defeat", { lock: 9 }); post.glitch = 1; G.slow = 0.45; burst({ x: G.body.x, y: G.body.y + 0.7, z: G.body.z }, FORMS[save.form].glow, 26, { speed: 7 }); gun.charge = 0; G.onDeath?.(); }
function fell() { const b = G.body, s = G.safe; splash(b); sfx("fall"); G.hurtT = 0; const g = G.god; if (!g) hurt(1, null, { fall: true }); if (G.dead) return; b.place(s.x, s.y + 0.05, s.z); b.yaw = s.yaw; cam.x = b.x; cam.y = b.y + 1.25; cam.z = b.z; cam.yaw = s.yaw; cam.now = cam.dist; G.hurtT = 1.6; post.fade = 0; G.ui.fell(); ring(b, FORMS[save.form].glow, 2, 0.5); bits(b, FORMS[save.form].glow, 14); sfx("warp", 0.5); }
const splash = (b) => { burst({ x: b.x, y: b.y + 0.5, z: b.z }, gfx.scene.fog?.color.getHex() || 0xffffff, 16, { lift: 6 }); };

const inp = { mx: 0, mz: 0, jump: false, hold: false, dash: false };
export function updatePlayer(dt) {
  const b = G.body, h = G.hero, w = G.world; G.hurtT = Math.max(0, G.hurtT - dt); G.calm = (G.calm || 0) + dt; G.armorT += dt;
  if (G.dead) { G.deadT += dt; Object.assign(inp, { mx: 0, mz: 0, jump: false, hold: false, dash: false }); b.step(w, inp, dt); h.move(dt, b); return; }
  const s = Math.sin(cam.yaw), c = Math.cos(cam.yaw), lock = G.freeze > 0; if (lock) G.freeze -= dt; inp.mx = lock ? 0 : s * input.y - c * input.x; inp.mz = lock ? 0 : c * input.y + s * input.x; inp.jump = !lock && input.jump; inp.hold = input.jumpHeld; inp.dash = !lock && input.dash; const yaw = b.yaw;
  b.step(w, inp, dt); if (h.aim > 0 && b.dash <= 0) b.yaw = yaw + (b.ground?.da || 0); // while shooting, Byte keeps looking at the target
  const foot = { x: b.x, y: b.y, z: b.z }, glow = FORMS[h.form].glow;
  for (const e of b.ev) {
    if (e === "jump") { sfx("jump", 0.7); h.squash = -0.22; puff(foot, 5); } if (e === "double") { sfx("double", 0.7); h.actor.play("double", { once: true, again: true, fade: 0.05 }); ring(foot, glow, 1.5, 0.35); bits(foot, glow, 6, { lift: -1 }); }
    if (e === "land") { const v = Math.min(1, b.landV / 18); if (b.landV > 3) { sfx("land", 0.25 + v * 0.7); h.squash = 0.1 + v * 0.26; puff(foot, 3 + v * 9, undefined, { speed: 1.4 + v * 2 }); if (b.landV > 11 && Math.hypot(b.vx, b.vz) < 3) h.once("land", { lock: 0.12 }); if (b.landV > 17) shake(0.3); } G.stage?.press(b.ground); }
    if (e === "dash") { sfx("dash"); ring({ x: b.x, y: b.y + 0.7, z: b.z }, glow, 1.6, 0.3, { up: 0 }); G.dashT = 0.2; cam.kick = -5; } if (e === "spring") { h.squash = -0.35; h.actor.play("jump", { once: true, again: true, fade: 0.05 }); puff(foot, 8); } if (e === "shake") sfx("crumble", 0.5);
  }
  if (b.dash > 0) spark("dot", b.x, b.y + 0.7, b.z, 0, 0, 0, glow, 1.1, 0.25, { grow: -0.8 }); if (b.hovering) { sound("hover", b, { vol: 0.25, step: 0.12 }); if (Math.random() < dt * 40) spark("dot", b.x + (Math.random() - 0.5) * 0.4, b.y, b.z + (Math.random() - 0.5) * 0.4, 0, -3, 0, glow, 0.3, 0.3); }
  const v = Math.hypot(b.vx, b.vz); if (b.ground && v > 1.2) { G.stepT = (G.stepT || 0) + v * dt; if (G.stepT > (v > 4.6 ? 2.02 : 1.05)) { G.stepT = 0; sfx("step", v > 4.6 ? 0.32 : 0.16); if (v > 6) puff(foot, 1, undefined, { size: 0.4 }); } }
  // Dangerous things
  const hz = w.hazardAt(b); if (hz) hurt(hz.dmg || 1, hz.k === "laser" ? { x: b.x + Math.sin(b.yaw), z: b.z + Math.cos(b.yaw) } : hz, { push: 8 });
  if (b.squeeze) { if (hurt(2, null, { push: 0 }) || G.god) { if (!G.dead) { b.place(G.safe.x, G.safe.y + 0.05, G.safe.z); sfx("slam"); } } }
  // Remember the last solid spot. Never a moving one, or one next to a hazard
  G.safe.t += dt; const g = b.ground; if (g && G.safe.t > 0.15 && !g.m && !g.sw && !g.gate && !g.breaks && !g.spring && !g.prop && !g.flow) { G.safe.t = 0; if (!w.hazards.some((q) => Math.abs(q.x - b.x) < 2.4 + (q.hw || q.len || 0) && Math.abs(q.z - b.z) < 2.4 + (q.hd || q.len || 0) && Math.abs(q.y - b.y) < 2) && (w.topAt(g, b.x, b.z, -0.0) !== null)) { G.safe.x = b.x - (g.t === 1 ? 0 : 0); G.safe.y = b.y; G.safe.z = b.z; G.safe.yaw = b.yaw; inside(g, G.safe); } }
  if (b.y < G.level.seaY + 0.4 || (b.vy < -10 && b.y < G.safe.y - 7 && !w.floorBelow(b.x, b.y + 0.2, b.z, 1.2))) fell();
  // Recovery
  if (G.armor < G.maxArmor && G.armorT > armorWait()) { G.armor++; G.armorT = G.armorFrom = save.up.firewall > 1 ? 3 : 4.5; sfx("shieldUp", 0.6); G.ui.armor(); }
  const slow = save.up.health > 3 ? 8 : save.up.health > 1 ? 14 : 0; if (slow && G.calm > 5 && G.hp < G.maxHp) { G.healT = (G.healT || 0) + dt; if (G.healT > slow) { G.healT = 0; heal(1); } } else G.healT = 0;
  const back = h.aim > 0 && v > 0.5 && b.vx * Math.sin(b.yaw) + b.vz * Math.cos(b.yaw) < -0.2 * v; h.move(dt, b, { back }); h.group.visible = !cam.near && !(G.hurtT > 0 && G.hurtT < 1.05 && Math.sin(G.hurtT * 45) > 0.45); const f = w.floorBelow(b.x, b.y + 0.2, b.z, 0.2); if (f && b.y - f.y < 12) blob(b.x, f.y, b.z, 0.5 * (1 - Math.min(0.6, (b.y - f.y) / 12))); G.floorY = f?.y;
}
function inside(s, p) { // half a meter from the edge
  const dx = p.x - s.x, dz = p.z - s.z; if (s.t === 1) { const d = Math.hypot(dx, dz), m = Math.max(0, s.r - 0.7); if (d > m) { p.x = s.x + (dx / d) * m; p.z = s.z + (dz / d) * m; } return; } const c = s.c, n = s.s, x = Math.max(-s.hw + 0.7, Math.min(s.hw - 0.7, dx * c - dz * n)), z = Math.max(-s.hd + 0.7, Math.min(s.hd - 0.7, dx * n + dz * c)); p.x = s.x + x * c + z * n; p.z = s.z - x * n + z * c; if (s.t === 2) p.y = G.world.topAt(s, p.x, p.z, 0.1) ?? p.y;
}
export { settings, T };
