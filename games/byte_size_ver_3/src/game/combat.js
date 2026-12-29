/*
 * The AV Gun: five weapons, energy, charging, aiming, and every shot in the air (Byte's and the enemies').
 * Numbers come from WEAPONS and UPGRADES in config.js.
 */
import { T, gfx, uni } from "../core/gfx.js";
import { WEAPONS, FORMS, ENERGY } from "../config.js";
import { save, settings } from "../core/storage.js";
import { input } from "../core/input.js";
import { sfx, sound } from "../core/audio.js";
import { G } from "./state.js";
import { cam, shake } from "./camera.js";
import { shots, shoot, burst, ring, spark, puff } from "./fx.js";
import { hurt } from "./player.js";
import { clamp } from "./world.js";
export const DMG = [1, 1.2, 1.4, 1.65, 2], RATE = [1, 1.12, 1.25, 1.4, 1.6];
export const power = () => FORMS[save.form].power * DMG[save.up.damage], maxEnergy = () => ENERGY.max + (save.up.energy > 0 ? 30 : 0) + (save.up.energy > 2 ? 50 : 0);
const tip = new T.Vector3(), from = new T.Vector3(), aim = new T.Vector3(), dir = new T.Vector3(), eye = new T.Vector3(), ray = new T.Vector3(), tv = new T.Vector3();
export const gun = { cool: 0, charge: 0, full: false, hum: 0, target: null };
export const walls = [];
export function resetGun() { Object.assign(gun, { cool: 0, charge: 0, full: false, target: null }); for (const w of walls) drop(w); walls.length = 0; G.maxEnergy = maxEnergy(); G.energy = G.maxEnergy; }

// Everything that can be shot: enemies, and the parts of a boss
export function* targets() { for (const f of G.foes) if (f.on && !f.hidden) yield f; if (G.boss?.on) yield* G.boss.targets(); }
const mid = (f, out) => out.set(f.x, f.y + f.h * 0.5, f.z);
// Where the next shot goes. Mouse: the crosshair, with a little help. Touch and gamepad: the best enemy ahead
export function findAim() {
  const b = G.body, c = gfx.camera; eye.set(b.x, b.y + 0.85, b.z); let best = null, score = 1e9; const W = WEAPONS[save.weapon], range = W.range * (save.up.speed > 2 ? 1.2 : 1);
  if (input.last === "keys") {
    c.getWorldDirection(ray); const skip = Math.max(0, cam.now - 0.4), ox = c.position.x + ray.x * skip, oy = c.position.y + ray.y * skip, oz = c.position.z + ray.z * skip; let far = G.world.ray(ox, oy, oz, ray.x, ray.y, ray.z, 60);
    for (const f of targets()) { mid(f, tv); const dx = tv.x - ox, dy = tv.y - oy, dz = tv.z - oz, along = dx * ray.x + dy * ray.y + dz * ray.z; if (along < 0.5 || along > Math.min(far + 1, range + 6)) continue; const off = Math.sqrt(Math.max(0, dx * dx + dy * dy + dz * dz - along * along)) - f.r; if (off < (settings.aim ? 0.35 + along * 0.055 : 0) && off + along * 0.05 - (f.lure || 0) < score) { score = off + along * 0.05 - (f.lure || 0); best = f; } }
    if (best) mid(best, aim); else aim.set(ox + ray.x * far, oy + ray.y * far, oz + ray.z * far);
  } else {
    const move = Math.hypot(b.vx, b.vz) > 1, look = move ? b.yaw : cam.yaw;
    for (const f of targets()) { mid(f, tv); const dx = tv.x - eye.x, dy = tv.y - eye.y, dz = tv.z - eye.z, d = Math.hypot(dx, dy, dz); if (d > range) continue; let a = Math.atan2(dx, dz) - look; a = Math.abs(Math.atan2(Math.sin(a), Math.cos(a))); if (a > 1.25 && d > 5) continue; const s = d + a * 5 - (f.lure || 0); if (s < score && G.world.ray(eye.x, eye.y, eye.z, dx / d, dy / d, dz / d, d) >= d - 0.3) { score = s; best = f; } }
    if (best) mid(best, aim); else { const a = move ? b.yaw : cam.yaw; aim.set(eye.x + Math.sin(a) * 20, eye.y, eye.z + Math.cos(a) * 20); }
  }
  gun.target = best; return aim;
}
// Turns Byte and the gun arm towards the aim
function point() { const b = G.body, h = G.hero, dx = aim.x - b.x, dz = aim.z - b.z, d = Math.hypot(dx, dz); if (d > 0.4) { b.yaw = Math.atan2(dx, dz); h.yaw = b.yaw; } h.pitch = clamp(Math.atan2(aim.y - eye.y, Math.max(0.5, d)), -1.1, 1.1); h.aim = 0.45; }
const pay = (n) => { n *= save.up.energy > 3 ? 0.7 : 1; if (G.energy < n) return false; G.energy -= n; G.energyT = ENERGY.delay; return true; };
export function selectWeapon(i, quiet) { if (!save.weapons.includes(i) || i === save.weapon) return; save.weapon = i; gun.charge = 0; gun.full = false; G.hero.setWeapon(i); if (!quiet) { G.hero.once("swap", { lock: 0.12 }); sfx("swap"); G.ui.weapon(i); } }
export function updateGun(dt) {
  const W = WEAPONS[save.weapon], rate = RATE[save.up.speed]; gun.cool -= dt; G.energyT -= dt; if (G.energyT <= 0) G.energy = Math.min(G.maxEnergy, G.energy + ENERGY.regen * (save.up.energy > 1 ? 2 : 1) * dt);
  if (input.swap) { const l = save.weapons, at = l.indexOf(save.weapon); if (input.swap < 0) { if (l.includes(-input.swap - 1)) selectWeapon(-input.swap - 1); else sfx("locked_gun"); } else if (l.length > 1) selectWeapon(l[(at + (input.swap === 2 ? l.length - 1 : 1)) % l.length]); }
  if (G.dead) { gun.charge = 0; return; }
  if (gun.target && !gun.target.on) gun.target = null;
  if (W.charge) {
    if (input.fireHeld) { if (gun.charge === 0) { if (G.energy < W.energy * 0.4) { if (input.fire) sfx("empty"); return; } sfx("charge_up"); } gun.charge = Math.min(1, gun.charge + (dt / W.charge) * rate); findAim(); point(); G.hero.tip(tip); if (Math.random() < dt * 60) { const a = Math.random() * 6.28, r = 0.7; spark("dot", tip.x + Math.cos(a) * r, tip.y + Math.sin(a) * r, tip.z + (Math.random() - 0.5) * r, -Math.cos(a) * 3, -Math.sin(a) * 3, 0, W.color, 0.2 + gun.charge * 0.2, 0.22, { drag: 0 }); } if (gun.charge >= 1) { if (!gun.full) { gun.full = true; sfx("charge_full"); ring(tip, W.color, 1, 0.25, { up: 0 }); } spark("star", tip.x, tip.y, tip.z, 0, 0, 0, W.color, 0.5 + Math.random() * 0.35, 0.05); } }
    else if (gun.charge > 0) { const k = gun.charge < 1 ? 0.15 + gun.charge * 0.55 : 1; gun.charge = 0; gun.full = false; if (gun.cool <= 0 && pay(W.energy * (k < 1 ? 0.4 : 1))) fire(W, k); }
    return;
  }
  if (input.fire) gun.want = 0.15; else gun.want = Math.max(0, (gun.want || 0) - dt);
  if ((input.fireHeld || gun.want > 0) && gun.cool <= 0) { if (W.energy && G.energy < W.energy * (save.up.energy > 3 ? 0.7 : 1)) { if (input.fire) { sfx("empty"); G.ui.lowEnergy(); } gun.want = 0; gun.cool = 0.12; return; } pay(W.energy); gun.want = 0; fire(W, 1); }
}
function fire(W, k) {
  const b = G.body, h = G.hero, big = save.up.damage > 3 ? 1.35 : 1, range = W.range * (save.up.speed > 2 ? 1.2 : 1), dmg = W.dmg * power() * k; gun.cool = W.rate / RATE[save.up.speed]; findAim(); point(); h.group.position.set(b.x, b.y, b.z); h.group.rotation.y = b.yaw; h.kick = W.kick; h.tip(tip);
  if (G.world.ray(eye.x, eye.y, eye.z, (tip.x - eye.x), (tip.y - eye.y), (tip.z - eye.z), 1) < 0.98) tip.copy(eye); // never shoot from inside a wall
  // Something right in front of him can be closer than the end of the barrel. Then the shot starts at his body and goes there
  from.copy(tip); const long = Math.hypot(tip.x - b.x, tip.z - b.z); let near = 99; for (const f of targets()) { const dx = f.x - b.x, dz = f.z - b.z, d = Math.hypot(dx, dz) - f.r; if (d < long + 0.1 && d < near && f.y < b.y + 1.5 && f.y + f.h > b.y && dx * Math.sin(b.yaw) + dz * Math.cos(b.yaw) > (d + f.r) * 0.6) { near = d; mid(f, aim); } }
  if (near < 99) from.set(b.x, Math.min(eye.y, Math.max(b.y + 0.35, aim.y)), b.z);
  dir.subVectors(aim, from); if (dir.length() < 1.2) dir.set(Math.sin(b.yaw), Math.sin(h.pitch), Math.cos(b.yaw)); dir.normalize(); const n = W.count || 1; if (input.last !== "touch") cam.kick = Math.max(cam.kick, W.kick * 1.4);
  for (let i = 0; i < n; i++) { const s = W.spread || 0, a = n > 1 ? (i / (n - 1) - 0.5) * W.fan : (Math.random() - 0.5) * s, up = n > 1 ? (i % 2 ? 0.05 : -0.02) : (Math.random() - 0.5) * s, c = Math.cos(a), q = Math.sin(a), v = { x: (dir.x * c + dir.z * q) * W.speed, y: (dir.y + up) * W.speed, z: (dir.z * c - dir.x * q) * W.speed }; shoot(from, v, { dmg, size: W.size * big * (W.charge ? 0.6 + k * 0.7 : 1), life: range / W.speed, color: W.color, pierce: W.charge && k === 1 ? W.pierce : 0, kind: W.id, heavy: !!W.charge || !!W.wall, wall: W.wall, dirx: dir.x, dirz: dir.z, long: W.charge ? 1.5 : W.id === "rapid" ? 3.2 : 1.9 }); }
  sfx(W.sound, W.charge ? 0.6 + k * 0.4 : 0.8); burst(tip, W.color, W.kick > 0.6 ? 12 : 5, { speed: 4, life: 0.18, gravity: 0, lift: 0, size: 0.26 }); spark("star", tip.x, tip.y, tip.z, 0, 0, 0, W.color, 0.55 + W.kick * 0.5, 0.07);
  if (W.kick >= 0.7) { shake(0.2 + W.kick * 0.12); const p = W.kick * 2.2; b.vx -= dir.x * p; b.vz -= dir.z * p; } if (W.wall) { ring(b, W.color, 3.2, 0.4); for (const f of G.foes) { const dx = f.x - b.x, dz = f.z - b.z, d = Math.hypot(dx, dz); if (f.on && d < 3.2 && Math.abs(f.y - b.y) < 2.5) f.push(dx / d, dz / d, 9); } for (const s of shots) if (s.on && s.foe && Math.hypot(s.x - b.x, s.z - b.z) < 3.4) pop(s); }
}
const pop = (s) => { s.on = false; burst(s, s.color, 5, { speed: 3, life: 0.25, size: 0.22 }); };

// ---------------------------------------------------------------- A wall of fire
const fire1 = { vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }", fragmentShader: `varying vec2 vUv; uniform float uTime, uK; float h(vec2 p){ return fract(sin(dot(p, vec2(12.98, 78.2))) * 43758.5); } float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + 1.), f.x), f.y); } void main(){ vec2 p = vUv * vec2(5., 2.4); float f = n(p + vec2(0., -uTime * 3.2)) * .65 + n(p * 2.3 + vec2(3., -uTime * 5.)) * .35; float m = f * 1.35 - vUv.y * 1.15 + .12; m *= smoothstep(0., .12, vUv.x) * smoothstep(1., .88, vUv.x) * uK; vec3 c = mix(vec3(1.6, .18, .05), vec3(2.4, 1.5, .35), smoothstep(.2, .75, m)); vec2 g = abs(fract(vUv * vec2(12., 7.)) - .5); float a = smoothstep(.08, .3, m); c += vec3(.5, .15, .05) * smoothstep(.42, .48, max(g.x, g.y)) * uK; gl_FragColor = vec4(c * a, a * .7);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` };
function drop(w) { w.g.removeFromParent(); w.geo.dispose(); w.mat.dispose(); }
function makeWall(s) {
  const f = G.world.floorBelow(s.x, s.y + 0.6, s.z, 0.3); if (!f || s.y - f.y > 3) { burst(s, s.color, 18); return; } const yaw = Math.atan2(s.dirx, s.dirz), geo = new T.PlaneGeometry(4, 2.5).translate(0, 1.2, 0), mat = new T.ShaderMaterial({ ...fire1, transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, uniforms: { uTime: uni.uTime, uK: { value: 0 } } }), g = new T.Group(); for (const z of [-0.25, 0, 0.25]) { const m = new T.Mesh(geo, mat); m.position.z = z; m.renderOrder = 4; g.add(m); }
  g.position.set(s.x, f.y, s.z); g.rotation.y = yaw; gfx.scene.add(g); walls.push({ g, geo, mat, x: s.x, y: f.y, z: s.z, c: Math.cos(yaw), s: Math.sin(yaw), t: s.wall + (save.up.damage > 2 ? 0.8 : 0), tick: 0, dmg: s.dmg * 0.45, age: 0 }); sound("whoosh", s, { vol: 0.9 }); ring({ x: s.x, y: f.y, z: s.z }, s.color, 2.6, 0.4); shake(0.25); if (walls.length > 3) drop(walls.shift());
}
const inWall = (w, x, y, z, r) => { const dx = x - w.x, dz = z - w.z, lx = dx * w.c - dz * w.s, lz = dx * w.s + dz * w.c; return Math.abs(lx) < 2 + r && Math.abs(lz) < 0.45 + r && y > w.y - 1 && y < w.y + 2.6; };

// ---------------------------------------------------------------- Shots in the air
const P0 = new T.Vector3();
export function updateShots(dt) {
  for (let i = walls.length - 1; i >= 0; i--) { const w = walls[i]; w.t -= dt; w.age += dt; w.tick -= dt; w.mat.uniforms.uK.value = Math.min(1, w.age * 6, Math.max(0, w.t * 2.5)); if (w.tick <= 0) { w.tick = 0.3; for (const f of targets()) if (inWall(w, f.x, f.y + f.h * 0.4, f.z, f.r)) f.hit(w.dmg, { x: 0, z: 0, heavy: true, quiet: true }); } if (Math.random() < dt * 24 * gfx.q.particles) { const u = (Math.random() - 0.5) * 3.8; spark("dot", w.x + u * w.c, w.y + 0.3 + Math.random(), w.z - u * w.s, 0, 2 + Math.random() * 2, 0, 0xff8a3d, 0.24, 0.6, { gravity: 1 }); } if (w.t <= 0) { drop(w); walls.splice(i, 1); } }
  const b = G.body;
  for (const s of shots) {
    if (!s.on) continue; s.age += dt; s.life -= dt; if (s.grav) s.vy -= s.grav * dt;
    if (s.home && s.age < 2.6) { const sp = Math.hypot(s.vx, s.vy, s.vz), dx = b.x - s.x, dy = b.y + 0.6 - s.y, dz = b.z - s.z, d = Math.hypot(dx, dy, dz) || 1, k = s.home * dt; s.vx += (dx / d) * sp * k; s.vy += (dy / d) * sp * k; s.vz += (dz / d) * sp * k; const q = sp / Math.hypot(s.vx, s.vy, s.vz); s.vx *= q; s.vy *= q; s.vz *= q; }
    const v = Math.hypot(s.vx, s.vy, s.vz) || 0.001, len = v * dt, ux = s.vx / v, uy = s.vy / v, uz = s.vz / v; let go = len, solid = null; if (!s.ghost) { go = G.world.ray(s.x, s.y, s.z, ux, uy, uz, len); solid = go < len ? G.world.hit : null; }
    // closest point of this frame's path to a target
    const near = (x, y, z, r) => { const dx = x - s.x, dy = y - s.y, dz = z - s.z, a = clamp(dx * ux + dy * uy + dz * uz, 0, go), ex = dx - ux * a, ey = dy - uy * a, ez = dz - uz * a; return ex * ex + ey * ey + ez * ez < r * r ? a : -1; };
    let done = false;
    if (s.foe) {
      if (walls.some((w) => inWall(w, s.x, s.y, s.z, 0))) { pop(s); sound("shieldHit", s, { vol: 0.4 }); continue; }
      if (!G.dead && (near(b.x, b.y + 0.35, b.z, b.r + s.size * 0.8) >= 0 || near(b.x, b.y + 0.95, b.z, b.r + s.size * 0.8) >= 0)) { if (hurt(s.dmg, s, { push: 5 })) done = true; else if (G.hurtT <= 0) done = true; }
    } else for (const f of targets()) {
      if (s.hit?.includes(f)) continue; const tall = f.h > f.r * 2.4, a = Math.max(near(f.x, f.y + f.h * 0.5, f.z, Math.max(f.r, f.h * 0.45) + s.size), tall ? near(f.x, f.y + f.h * 0.25, f.z, f.r + s.size) : -1, tall ? near(f.x, f.y + f.h * 0.8, f.z, f.r + s.size) : -1); if (a < 0) continue;
      P0.set(s.x + ux * a, s.y + uy * a, s.z + uz * a); f.hit(s.dmg, { x: ux, z: uz, heavy: s.heavy, at: P0 }); burst(P0, s.color, s.dmg > 20 ? 12 : 6, { speed: 4, life: 0.3, size: 0.26 }); if (s.wall) { s.x = P0.x; s.y = P0.y; s.z = P0.z; makeWall(s); done = true; break; } if (s.pierce > 0) { s.pierce--; (s.hit ||= []).push(f); } else { done = true; break; }
    }
    if (done) { s.on = false; continue; }
    s.x += ux * go; s.y += uy * go; s.z += uz * go;
    if (solid) {
      s.on = false; const back = { x: s.x - ux * 0.15, y: s.y - uy * 0.15, z: s.z - uz * 0.15 }; if (!s.foe && G.objs?.hitSolid(solid, s.dmg, back)) { if (s.pierce > 0) s.on = true; } else { burst(back, s.color, s.dmg > 20 ? 14 : 5, { speed: 3.4, life: 0.3, size: 0.24 }); if (!s.foe && s.kind !== "rapid") sound("wallHit", s, { vol: 0.35, far: 22 }); }
      if (s.wall) { s.x = back.x; s.y = back.y; s.z = back.z; makeWall(s); } if (s.onLand) s.onLand(back); if (s.boom) blast(back, s.boom, s.dmg, { foe: true, color: s.color });
    } else if (s.life <= 0) { s.on = false; if (s.wall) makeWall(s); else if (s.onLand) s.onLand(s); else spark("dot", s.x, s.y, s.z, 0, 0, 0, s.color, 0.4, 0.15); }
    else if ((s.trail -= dt) <= 0) { s.trail = 0.03; if (s.size > 0.2 || s.foe) spark("dot", s.x, s.y, s.z, 0, 0, 0, s.color, s.size * 1.6, 0.22, { grow: -0.9, power: 1.2 }); }
  }
}
// An explosion: hurts Byte (foe) or enemies, or both
export function blast(p, r, dmg, o = {}) {
  ring(p, o.color || 0xff8a3d, r, 0.4, { up: 0.15 }); ring({ x: p.x, y: p.y + 0.4, z: p.z }, 0xffffff, r * 0.7, 0.28, { up: 0.3 }); burst({ x: p.x, y: p.y + 0.5, z: p.z }, [0xffe27a, o.color || 0xff8a3d, 0xff5d3d], 26, { speed: r * 3, size: 0.5, life: 0.5 }); puff(p, 10, 0x9aa3c0, { size: 1.2, speed: r * 1.2, life: 0.8 }); sound(o.big ? "bigBoom" : "boom", p, { vol: 0.9, far: 40 }); const b = G.body, d = Math.hypot(b.x - p.x, b.y + 0.5 - p.y, b.z - p.z); shake(clamp(1 - d / 22, 0, 1) * (o.big ? 0.9 : 0.6));
  if (o.foe && d < r + 0.2) hurt(dmg, p, { push: 9 }); if (o.all || !o.foe) for (const f of targets()) { const e = Math.hypot(f.x - p.x, f.y + f.h / 2 - p.y, f.z - p.z); if (f !== o.skip && e < r + f.r) f.hit(o.foeDmg || dmg, { x: (f.x - p.x) / (e || 1), z: (f.z - p.z) / (e || 1), heavy: true }); }
  for (const s of G.world.near(p.x, p.z, r)) if (s.breaks && Math.abs((s.y0 + s.y1) / 2 - p.y) < r + 1) G.objs?.hitSolid(s, 40, p);
}
