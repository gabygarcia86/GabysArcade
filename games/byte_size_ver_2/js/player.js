/* Byte: moving, jumping, dashing and everything that makes it feel right. */
import { MOVE as M, FORMS } from "./config.js";
import { shoot } from "./shots.js";
export const faceOf = (dx, dy) => ((Math.round((Math.PI / 4 - Math.atan2(dy, dx)) / (Math.PI / 4)) % 8) + 8) % 8;
export function createPlayer(at, load) {
  return { x: at.x, y: at.y, z: at.z, vx: 0, vy: 0, vz: 0, r: M.r, h: M.h, ground: true, on: null, aim: Math.PI / 4, face: 0, form: load.form, name: FORMS[load.form].id, hearts: load.hearts, maxHearts: load.maxHearts, shield: load.shield, maxShield: load.maxShield, weapons: [...load.weapons], weapon: load.weapon, energy: load.energyMax, cool: 0, rest: 0, shotT: 9, shots: 0, inv: 0, coyote: 0, buffer: 0, jumps: 0, dash: 0, dashWait: 0, dashes: 1, slam: false, stun: 0, slow: 0, swapT: 9, lastSwap: 0, anim: "idle", animT: 0, landT: 9, still: 0, keys: {}, safe: { x: at.x, y: at.y, z: at.z }, safeT: 0, dead: false, showZ: at.z, squash: 0 };
}
export const canDouble = (p) => (p.form >= 5 ? 2 : p.form >= 1 ? 1 : 0);
export function stepPlayer(s, p, i, dt) {
  const w = s.world;
  for (const k of ["cool", "inv", "dashWait", "stun", "slow", "lock"]) if (p[k] > 0) p[k] -= dt;
  p.shotT += dt; p.swapT += dt; p.landT += dt; p.animT += dt; p.squash *= Math.exp(-dt * 12);
  if (p.rest > 0) p.rest -= dt; else p.energy = Math.min(s.stats.energyMax, p.energy + s.stats.energyRegen * dt * (p.form >= 5 ? 5 : 1));
  if (p.hold) { p.hold -= dt; p.vx = p.vy = 0; if (p.hold <= 0) p.hold = 0; animate(s, p, 0); return; }
  const stuck = p.stun > 0, mx = stuck ? 0 : i.mx, my = stuck ? 0 : i.my, len = Math.min(1, Math.hypot(mx, my));
  // Screen directions to the grid: right is +x -y, down is +x +y
  let wx = (mx + my) * Math.SQRT1_2, wy = (my - mx) * Math.SQRT1_2; const q = Math.hypot(wx, wy) || 1; wx = (wx / q) * len; wy = (wy / q) * len;
  const slow = (p.slow > 0 ? 0.5 : 1) * (p.wet ? 0.72 : 1), top = M.speed * slow;
  if (p.dash > 0) {
    p.dash -= dt; p.vz = 0; p.vx = p.dx * M.dash; p.vy = p.dy * M.dash; if (p.dash <= 0) { p.vx *= 0.42; p.vy *= 0.42; }
  } else if (!p.slam) {
    const tx = wx * top, ty = wy * top, a = (p.ground ? (len ? M.accel : M.brake) : M.airAccel) * (s.ice ? 0.3 : 1) * dt, dx = tx - p.vx, dy = ty - p.vy, d = Math.hypot(dx, dy);
    if (!stuck) { if (d <= a) { p.vx = tx; p.vy = ty; } else { p.vx += (dx / d) * a; p.vy += (dy / d) * a; } }
  } else { p.vx *= Math.exp(-dt * 10); p.vy *= Math.exp(-dt * 10); }
  if (len > 0.15 && p.dash <= 0) { if (p.shotT > 0.4) p.aim = Math.atan2(wy, wx); p.face = p.shotT > 0.4 ? faceOf(wx, wy) : faceOf(Math.cos(p.aim), Math.sin(p.aim)); }
  // Jumping: a little late or early still counts, and letting go early makes a small jump
  if (i.jumpP) p.buffer = M.buffer; else p.buffer -= dt;
  p.coyote = p.ground ? M.coyote : p.coyote - dt;
  if (p.buffer > 0 && !stuck && !p.slam) {
    if (p.coyote > 0) { p.vz = M.jump * (p.slow > 0 ? 0.8 : 1); p.ground = false; if (p.on?.dx !== undefined) { p.vx += (p.on.dx / dt) * 0.6; p.vy += (p.on.dy / dt) * 0.6; } p.on = null; p.coyote = 0; p.buffer = 0; p.jumps = 0; p.dash = 0; p.cutable = true; p.squash = -0.25; s.emit("jump", p); } else if (p.jumps < canDouble(p) && p.dash <= 0) { p.vz = M.double; p.jumps++; p.buffer = 0; p.cutable = true; p.squash = -0.25; s.emit("double", p); }
  }
  if (p.cutable && !i.jump && p.vz > 0) { p.vz *= M.cut; p.cutable = false; }
  // The special move: dash on the ground or in the air (Megabyte), slam in the air (Gigabyte) with Dash and no direction, or while falling
  if (i.dashP && !stuck) {
    const high = !p.ground && p.z - (p.floorZ ?? -9) > 0.7;
    if (p.form >= 3 && high && len < 0.3 && !p.slam) { p.slam = true; p.vz = 3; p.vx *= 0.2; p.vy *= 0.2; s.emit("slamStart", p); }
    else if (p.form >= 2 && p.dashWait <= 0 && p.dashes > 0 && !p.slam) { const a = len > 0.15 ? Math.atan2(wy, wx) : p.aim; p.dx = Math.cos(a); p.dy = Math.sin(a); p.face = faceOf(p.dx, p.dy); p.dash = M.dashTime; p.dashWait = M.dashWait; if (!p.ground) p.dashes--; p.inv = Math.max(p.inv, M.dashTime + 0.08); s.emit("dash", p); }
    else if (p.form < 2) s.emit("noDash");
  }
  if (p.dash <= 0) p.vz = Math.max(-M.maxFall, p.vz - (p.slam ? 60 : p.vz > 0 ? M.gravity : M.fallGravity) * dt);
  if (p.slam) p.vz = Math.max(p.vz, -M.slam);
  if (p.push) { p.vx += p.push[0] * dt; p.vy += p.push[1] * dt; p.push = null; }
  const speedZ = p.vz, was = p.z, hit = w.move(p, dt);
  if (hit.head) s.emit("bump", p);
  if (p.ground) p.dashes = 1;
  if (hit.land > 1.5) { p.landT = 0; p.squash = Math.min(0.35, hit.land * 0.03); s.emit("land", { x: p.x, y: p.y, z: p.z, v: hit.land }); }
  if (p.ground && p.slam) { p.slam = false; s.slam(p, -speedZ); }
  // Sprites glide over steps instead of jumping up
  p.showZ = p.ground && Math.abs(p.z - was) < 0.6 ? p.showZ + (p.z - p.showZ) * Math.min(1, dt * 22) : p.z; if (Math.abs(p.showZ - p.z) > 0.62) p.showZ = p.z;
  // The last safe place, for falls: solid ground on all sides, not on something that moves
  p.safeT -= dt;
  if (p.ground && !p.on && p.safeT <= 0 && !p.wet && p.inv <= 0) { p.safeT = 0.15; let ok = true; for (const [a, b] of [[0.6, 0], [-0.6, 0], [0, 0.6], [0, -0.6]]) if (w.floor(p.x + a, p.y + b, p.z + 0.6, 0.05) < p.z - 0.6) ok = false; if (ok && !s.danger(p.x, p.y, p.z)) p.safe = { x: p.x, y: p.y, z: p.z }; }
  if (i.swap && p.weapons.length > 1) { const k = p.weapons.indexOf(p.weapon); swapTo(s, p, p.weapons[(k + i.swap + p.weapons.length) % p.weapons.length], i.swap); }
  if (i.pick !== undefined && i.pick !== null && p.weapons.includes(i.pick)) swapTo(s, p, i.pick, 1);
  if (i.fire && !stuck && !(p.lock > 0) && !p.slam) { shoot(s, i); p.face = faceOf(Math.cos(p.aim), Math.sin(p.aim)); }
  p.still = len < 0.1 && p.ground && !i.fire ? p.still + dt : 0;
  animate(s, p, len);
}
function swapTo(s, p, n, dir) { if (n === p.weapon) return; p.weapon = n; p.lastSwap = dir; p.swapT = 0; p.cool = Math.max(p.cool, 0.12); s.emit("swap", { n }); }
function animate(s, p, len) {
  const v = Math.hypot(p.vx, p.vy), fire = p.shotT < 0.28; let a;
  if (p.dead) a = "die"; else if (p.pose) a = p.pose; else if (p.stun > 0) a = "hurt"; else if (p.dash > 0) a = "dash"; else if (p.slam) a = "slam";
  else if (!p.ground && (p.coyote <= 0 || p.vz > 0)) a = fire ? "jump_shoot" : p.vz > -1 ? "jump" : "fall";
  else if (len > 0.1 && v > 0.6) a = fire ? "run_shoot" : v > M.speed * 0.62 ? "run" : "walk";
  else a = fire ? "shoot" : p.swapT < 0.33 ? "swap" : p.landT < 0.13 ? "land" : p.still > 14 ? "sleep" : "idle";
  if (a !== p.anim) { const keep = ["run", "run_shoot", "walk"]; if (!(keep.includes(a) && keep.includes(p.anim))) p.animT = 0; p.anim = a; }
}
