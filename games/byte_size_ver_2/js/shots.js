/* Everything that flies and hurts: the player's five weapons and the enemies' shots. */
import { WEAPONS } from "./data.js";
const TAU = Math.PI * 2;
export const angleTo = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
// The enemy a shot should go for: close to the aim line, in reach and not behind a wall
export function target(s, x, y, z, a, cone, range) {
  let best = null, low = Infinity;
  for (const f of s.targets()) {
    const dx = f.x - x, dy = f.y - y, d = Math.hypot(dx, dy); if (d > range || d < 0.05) continue;
    const off = Math.abs(angleTo(a, Math.atan2(dy, dx))) - Math.atan2(f.r, d); if (off > cone) continue;
    const mz = f.z + f.h * 0.5; if (Math.abs(mz - z) > 4) continue; const v = d * (1 + Math.max(0, off) * 2) + Math.abs(mz - z) * 0.5; if (v < low && s.world.clear(x, y, z, f.x, f.y, mz)) { low = v; best = f; }
  }
  return best;
}
/*
 * The tip of the gun in the art (art_source/sprite_stacker/pipeline/heroes.mjs), in cells from the point where Byte stands:
 * how far ahead, and for each form how far to the side and how high. The pictures face 8 ways, and so does the gun.
 * HIGH stays at 0.62 or less: a level shot from higher up would skim over crates.
 */
const AHEAD = 0.56, SIDE = [0.39, 0.42, 0.42, 0.45, 0.45, 0.48], HIGH = [0.51, 0.54, 0.57, 0.6, 0.6, 0.62], EIGHTH = Math.PI / 4;
export function gunTip(p, a = p.aim, side = 1) {
  const k = Math.round(a / EIGHTH) * EIGHTH, cx = Math.cos(k), cy = Math.sin(k), q = SIDE[p.form] * side;
  return { x: p.x + cx * AHEAD + cy * q, y: p.y + cy * AHEAD - cx * q, z: p.z + HIGH[p.form] };
}
// Low steps don't stop a level shot, it skims over them
const wall = (w, x, y, z) => w.solid(x, y, z) && w.solid(x, y, z + 0.5);
const open = (w, a, b) => { const n = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) * 6) || 1; for (let i = 1; i <= n; i++) { const t = i / n; if (wall(w, a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, a.z)) return false; } return true; };
const touches = (o, x, y, z) => { const b = o.box; return b ? x > b.x0 && x < b.x1 && y > b.y0 && y < b.y1 && z > b.z0 && z < b.z1 : Math.hypot(o.x - x, o.y - y) < 0.4 && Math.abs(z - o.z - 0.3) < 0.6; };
// How far a level shot from the middle of the body gets before it meets a wall, crate or button
function reach(s, x, y, z, a, max) {
  const cx = Math.cos(a), cy = Math.sin(a);
  for (let d = 0.3; d < max; d += 0.1) { const X = x + cx * d, Y = y + cy * d; if (wall(s.world, X, Y, z) || s.things.some((o) => !o.gone && touches(o, X, Y, z))) return d; }
  return max;
}
/*
 * Where a shot starts, and its direction. It leaves the tip of the gun and meets the aim line at distance d, so it hits what
 * Byte looks at although the gun is beside the body. Next to a wall it starts closer to the body, never inside the wall.
 */
function muzzle(s, a, d) {
  const p = s.p, w = s.world, far = Math.max(d, AHEAD + 0.6), end = { x: p.x + Math.cos(a) * far, y: p.y + Math.sin(a) * far }, near = { x: p.x + Math.cos(a) * (d - 0.1), y: p.y + Math.sin(a) * (d - 0.1) };
  for (const side of [1, 0.66, 0.33, 0]) { const m = gunTip(p, a, side); if (open(w, { x: p.x, y: p.y, z: m.z }, m) && (d <= AHEAD || open(w, m, near))) return { ...m, a: Math.atan2(end.y - m.y, end.x - m.x) }; }
  return { x: p.x + Math.cos(a) * 0.42, y: p.y + Math.sin(a) * 0.42, z: p.z + HIGH[p.form], a }; // right up against something
}
export function shoot(s, input) {
  const p = s.p, w = WEAPONS[p.weapon], st = s.stats, z = p.z + HIGH[p.form], free = p.form >= 5 || w.energy === 0;
  if (p.cool > 0) return;
  if (!free && p.energy < w.energy) { p.cool = 0.25; s.emit("empty"); return; }
  if (!free) { p.energy -= w.energy; p.rest = 0.45; }
  p.cool = w.rate / st.rate; p.shotT = 0; p.shots++;
  let a = p.aim; const mouse = !!input.aim;
  if (mouse) a = Math.atan2(input.aim.y, input.aim.x);
  const t = target(s, p.x, p.y, z, a, mouse ? 0.2 : 0.8, 9.5), d = t && Math.hypot(t.x - p.x, t.y - p.y);
  if (t) { const full = Math.atan2(t.y - p.y, t.x - p.x); a = mouse ? a + angleTo(a, full) * 0.75 : full; }
  p.aim = a; const m0 = muzzle(s, a, t ? d : reach(s, p.x, p.y, z, a, w.speed * w.life)), cx = Math.cos(m0.a), cy = Math.sin(m0.a), size = st.size, damage = w.damage * st.damage, body = { x: p.x, y: p.y };
  const vz = t ? ((t.z + t.h * 0.5 - z) / Math.max(0.4, Math.hypot(t.x - m0.x, t.y - m0.y))) * w.speed : 0; a = m0.a;
  const add = (ang, o = {}) => s.shots.push({ mine: true, gun: p.weapon, x: m0.x + (o.ox || 0), y: m0.y + (o.oy || 0), z, from: body, vx: Math.cos(ang) * w.speed, vy: Math.sin(ang) * w.speed, vz, r: 0.16 * size, damage, life: w.life, t: 0, size, color: w.color, hits: null, ...o });
  const m = st.mastery[p.weapon];
  if (p.weapon === 0) { if (m) for (const k of [-0.17, 0.17]) add(a, { ox: -cy * k, oy: cx * k, damage: damage * 0.65 }); else add(a); }
  if (p.weapon === 1) add(a, { r: 0.24 * size, blast: w.blast * size, burn: m });
  if (p.weapon === 2) add(a + (s.rand() - 0.5) * w.spread * 2, { home: m ? 5 : 0, r: 0.13 * size });
  if (p.weapon === 3) for (let i = 0; i < w.pellets; i++) add(a + (i / (w.pellets - 1) - 0.5) * w.fan, { push: w.push, wave: true, erase: m, r: 0.22 * size, pierce: 9 });
  if (p.weapon === 4) add(a, { home: w.home, pierce: w.pierce, r: 0.25 * size, split: m });
  s.emit("shot", { gun: p.weapon, x: m0.x, y: m0.y, z, color: w.color });
}
/*
 * An enemy's shot. look: the sprite. g: falls down like a thrown thing (gravity). o.home: turns after
 * the player, o.land(s, q): what happens where it lands.
 */
export function enemyShot(s, x, y, z, vx, vy, vz, look, o = {}) { const q = { mine: false, x, y, z, vx, vy, vz, r: 0.18, damage: 1, life: 3.5, t: 0, look, ...o }; s.shots.push(q); return q; }
export function aimed(s, f, speed, look, o = {}) { const p = s.p, z = f.z + (o.from ?? f.h * 0.6), dx = p.x - f.x, dy = p.y - f.y, d = Math.max(0.5, Math.hypot(dx, dy)), a = Math.atan2(dy, dx) + (o.turn || 0); return enemyShot(s, f.x + Math.cos(a) * f.r, f.y + Math.sin(a) * f.r, z, Math.cos(a) * speed, Math.sin(a) * speed, ((p.z + 0.45 - z) / d) * speed, look, o); }
// A throw that comes down on a spot after `time` seconds
export function lob(s, x, y, z, X, Y, Z, time, look, o = {}) { const g = 15; return enemyShot(s, x, y, z, (X - x) / time, (Y - y) / time, (Z - z) / time + (g * time) / 2, look, { g, life: time + 0.6, ...o }); }

// The distance from f to the line between a and b
const gap = (f, a, b) => { const dx = b.x - a.x, dy = b.y - a.y, t = Math.max(0, Math.min(1, ((f.x - a.x) * dx + (f.y - a.y) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(f.x - a.x - dx * t, f.y - a.y - dy * t); };
export function stepShots(s, dt) {
  const p = s.p, w = s.world, list = s.shots;
  for (let i = 0; i < list.length; i++) {
    const q = list[i]; q.t += dt; let gone = q.t > q.life;
    if (q.home) { const T = q.mine ? target(s, q.x, q.y, q.z, Math.atan2(q.vy, q.vx), 2.4, 7) : p.dead ? null : p; if (T) { const v = Math.hypot(q.vx, q.vy), a = Math.atan2(q.vy, q.vx), na = a + Math.max(-q.home * dt, Math.min(q.home * dt, angleTo(a, Math.atan2(T.y - q.y, T.x - q.x)))); q.vx = Math.cos(na) * v; q.vy = Math.sin(na) * v; q.vz += (((T.z + T.h * 0.5 - q.z) / Math.max(0.5, Math.hypot(T.x - q.x, T.y - q.y))) * v - q.vz) * Math.min(1, dt * 6); } }
    if (q.g) q.vz -= q.g * dt;
    q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt;
    if (!gone && !q.ghost && w.solid(q.x, q.y, q.z)) {
      if (q.mine && !w.solid(q.x, q.y, q.z + 0.5)) q.z += 0.5; // skims over low steps
      else { gone = true; q.wall = true; s.shootThing(q); }
    }
    if (!gone && q.mine) {
      const from = q.t < 0.06 ? q.from : null; // at first a shot also hits what stands between the body and the tip of the gun
      for (const f of s.targets()) {
        if (q.hits?.has(f) || f.inv > 0) continue;
        if ((from ? gap(f, from, q) : Math.hypot(f.x - q.x, f.y - q.y)) > f.r + q.r + 0.08 || q.z < f.z - 0.4 || q.z > f.z + f.h + 0.4) continue;
        (q.hits ||= new Set()).add(f);
        const a = Math.atan2(q.vy, q.vx), did = s.hurtFoe(f, q.damage, { x: Math.cos(a) * (q.push || 1.2), y: Math.sin(a) * (q.push || 1.2), shot: q });
        if (did === "block") { gone = true; s.emit("clank", q); break; }
        if (q.split) { q.split = false; for (const k of [-0.8, 0.8]) list.push({ ...q, hits: new Set([f]), vx: Math.cos(a + k) * 9, vy: Math.sin(a + k) * 9, damage: q.damage * 0.5, size: q.size * 0.7, t: 0.5, split: false }); }
        if (q.blast) { gone = true; break; }
        if (!(q.pierce && q.pierce-- > 0)) { gone = true; break; }
      }
      if (!gone && s.shootThing(q)) gone = true;
      if (!gone && q.erase) for (const e of list) if (!e.mine && !e.solid && Math.hypot(e.x - q.x, e.y - q.y) < 0.5 && Math.abs(e.z - q.z) < 0.8) { e.t = 99; s.emit("spark", e); }
    }
    if (!gone && !q.mine && !q.calm && Math.hypot(p.x - q.x, p.y - q.y) < p.r + q.r && q.z > p.z - 0.15 && q.z < p.z + p.h + 0.1) { if (s.hurt(q.damage, { x: q.vx, y: q.vy, kind: q.kind || "shot", hook: q })) gone = !q.through; }
    if (gone) { list.splice(i--, 1); if (q.blast) s.blast(q.x, q.y, q.z, q.blast, q.damage * 0.8, q); else if (q.t < 90) s.emit("shotEnd", q); q.land?.(s, q); }
  }
}
