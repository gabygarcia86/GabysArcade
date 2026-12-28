/* Draws a stage: turns the state of the game into sprites, blocks, lights and beams for the renderer. */
import { models, frameOf, layersOf } from "./assets.js";
import { WEAPONS } from "./data.js";
import { faceOf } from "./player.js";
import { phaseOf } from "./objects.js";
import { fx } from "./fx.js";
import { font } from "./font.js";
import { screenX, screenY } from "./gl.js";
import { rng } from "./kit.js";
export const cam = { x: 0, y: 0, f: 0, zoom: 1, z: 0, lx: 0, ly: 0, cut: null };
let R = null; const palettes = new Map(), PHASE_TINT = [[0.35, 1.25, 1.4], [1.45, 0.45, 1.15]];
export const useR = (r) => { R = r; };
const mat = (s, m) => { let p = palettes.get(s.level); if (!p) { palettes.clear(); palettes.set(s.level, (p = {})); } return (p[m] ||= layersOf(s.level.palette, m)); };
export function put(name, anim, t, x, y, z, o, dir = 0) { const m = models[name]; if (m) R.sprite(m.sheet, frameOf(m, anim, t, dir), x, y, z, o); }
const shadow = (s, x, y, z, r, a = 0.42) => { const g = s.world.floor(x, y, z + 0.15, 0.08); if (g > -4) { const k = Math.max(0.35, 1 - (z - g) * 0.12); R.decal(10, x, y, g + 0.012, r * k * 1.25, r * k * 1.25, 0, 0, 0.02, a * k); } };
// Follows the player: calm when jumping, looking a little ahead when running
export function follow(p, dt, view, o = {}) {
  const ground = p.ground || p.dead ? p.z : Math.min(Math.max(cam.z, p.z - 1.6), p.z + 0.6); cam.z += (ground - cam.z) * (o.snap ? 1 : Math.min(1, dt * 7));
  const k = o.snap ? 1 : Math.min(1, dt * 2.2), L = o.look ?? 0.42; cam.lx += (p.vx * L - cam.lx) * k; cam.ly += (p.vy * L - cam.ly) * k;
  const x = p.x + cam.lx, y = p.y + cam.ly, X = screenX(x, y) + (o.dx || 0), Y = screenY(x, y, cam.z + 0.6) + (view.portrait ? view.H * 0.12 : 0) + (o.dy || 0), j = o.snap ? 1 : Math.min(1, dt * 9);
  cam.fx = (cam.fx ?? X) + (X - (cam.fx ?? X)) * j; cam.fy = (cam.fy ?? Y) + (Y - (cam.fy ?? Y)) * j; if (o.snap) { cam.fx = X; cam.fy = Y; }
  const q = fx.shake; cam.x = Math.round(cam.fx + (q ? (Math.random() - 0.5) * q * 2 : 0)); cam.y = Math.round(cam.fy + (q ? (Math.random() - 0.5) * q * 2 : 0)); cam.f = (p.x + p.y) * 0.612 + p.z * 0.5; cam.cut = o.cut === false ? null : { x: p.x, y: p.y, z: p.z, r: 58 };
}
const seen = (x, y, z, W, H, m = 90) => { const X = screenX(x, y) - cam.x, Y = screenY(x, y, z) - cam.y; return X > -W / 2 - m && X < W / 2 + m && Y > -H / 2 - m && Y < H / 2 + m + 60; };
// Colored lights near the camera, plus those of shots and explosions
export function lightsFor(s) {
  const l = [], p = s.p;
  for (const q of s.level.lights) { const d = Math.abs(q.x - p.x) + Math.abs(q.y - p.y); if (d < 17) l.push({ x: q.x, y: q.y, z: q.z, r: q.r, c: q.c, d }); }
  let n = 0; for (const q of s.shots) if (n < 4 && (q.t * 60 | 0) % 1 === 0) { if (q.mine) { n++; l.push({ x: q.x, y: q.y, z: q.z, r: 2, c: q.color.map((v) => v * 0.9), d: 2 }); } else if (Math.abs(q.x - p.x) + Math.abs(q.y - p.y) < 7) { n++; l.push({ x: q.x, y: q.y, z: q.z, r: 1.7, c: [1, 0.4, 0.7], d: 3 }); } }
  for (const q of fx.sprites) if (q.m.name === "boom") l.push({ x: q.x, y: q.y, z: q.z + 0.6, r: 4.5, c: [2.2 * (1 - q.t * 2.4), 1.1 * (1 - q.t * 2.4), 0.3], d: 1 });
  if (s.level.dark) l.push({ x: p.x, y: p.y, z: p.z + 1.4, r: s.level.dark, c: [0.75, 0.85, 1], d: -9 });
  for (const o of s.objs) if (o.kind === "goal" && !o.closed) l.push({ x: o.x, y: o.y, z: o.z + 1, r: 3, c: [0.3, 0.9, 1], d: Math.abs(o.x - p.x) + Math.abs(o.y - p.y) });
  return l.sort((a, b) => a.d - b.d);
}
const DRAW = {
  goal(s, o, t) { put("exit_port", "idle", t, o.x, o.y, o.z, o.closed ? { tint: [0.4, 0.4, 0.5] } : undefined); if (!o.closed && Math.random() < 0.3) R.glow(o.x, o.y, o.z + 0.8, 70, 0.2, 0.8, 1, 0.12); },
  crate(s, o) { const hot = o.fuse && (s.t * 14) % 2 < 1; put(`crate_${o.type}`, "idle", 0, o.x, o.y, o.z, { box: [0.94, 0.94, 0.88], bias: 0, flash: hot ? [1, 0.6, 0.3, 0.7] : s.t - (o.flash || -9) < 0.07 ? [1, 1, 1, 0.6] : undefined }); },
  chest(s, o) { put("zip_chest", o.open ? "open" : "idle", o.open ? s.t - o.open : 0, o.x, o.y, o.z, { box: [0.86, 0.66, 0.7], bias: 0 }); },
  crack(s, o) { const m = mat(s, o.mat), q = s.t - (o.flash || -9) < 0.07; R.block(o.X, o.Y, o.z, o.X + o.w, o.Y + o.d, o.z + o.h, m, q ? [2, 2, 2] : [0.8, 0.8, 0.86]); const r = rng(o.X * 7 + o.Y * 3 + 1); for (let i = 0; i < 14 * Math.max(o.w, o.d); i++) { const face = r() < o.w / (o.w + o.d), a = r(), b = r() * (o.h - 0.1), x = face ? o.X + a * o.w : o.X + o.w + 0.01, y = face ? o.Y + o.d + 0.01 : o.Y + a * o.d; R.pixel(x, y, o.z + b, 2 + (r() * 2 | 0), 0.03, 0.03, 0.08, 0.85, false); } if ((s.t + o.X) % 2.4 < 0.12) R.pixel(o.X + o.w, o.Y + o.d, o.z + o.h * 0.7, 3, 1, 1, 0.8); },
  spring(s, o) { const t = s.t - o.hop, on = t < 0.28; put("spring", on ? "boing" : "idle", on ? t : 0, o.x, o.y, o.z, { box: [0.85, 0.85, 0.5], bias: 0 }); },
  fan(s, o, t) { put("floor_fan", "idle", o.live ? t : 0, o.x, o.y, o.z, { box: [2, 2, 0.12], bias: 0, tint: o.live ? undefined : [0.5, 0.5, 0.6] }); if (o.live) for (let i = 0; i < 5; i++) { const q = (t * 1.6 + i / 5) % 1; R.decal(12, o.x, o.y, o.z + 0.2 + q * o.high, 0.95 - q * 0.25, 0.95 - q * 0.25, 0.7, 0.95, 1, (1 - q) * 0.35); } },
  belt(s, o) { const on = !o.need || s.flags[o.need]; for (let i = 0; i < o.w; i++) for (let j = 0; j < o.d; j++) R.decal(o.dir[0] ? 14 : 15, o.x - o.w / 2 + i + 0.5, o.y - o.d / 2 + j + 0.5, o.z, 0.5, 0.5, on ? 1 : 0.4, on ? 0.85 : 0.4, on ? 0.2 : 0.4, (o.dir[0] || o.dir[1]) * (on ? 1 : 0.001)); },
  spin(s, o) { const a0 = (s.t * o.speed) / o.r, g = s.level.glow || [0.7, 0.9, 1]; for (const f of [0.34, 0.62, 0.92]) { const n = Math.round(o.r * f * 5); for (let i = 0; i < n; i++) { if (i % 4 === 3) continue; const a = a0 + (i / n) * 6.2832; R.pixel(o.x + Math.cos(a) * o.r * f, o.y + Math.sin(a) * o.r * f, o.z + 0.03, 3, ...g, 0.75); } } },
  plat(s, o) { const b = o.box; R.block(b.x0, b.y0, b.z0, b.x1, b.y1, b.z1, mat(s, o.mat)); if (o.ride && !o.going) R.decal(12, (b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, b.z1, 0.4, 0.4, 0.3, 1, 0.8, 0.5 + Math.sin(s.t * 5) * 0.3); const g = Math.sin(s.t * 5 + o.home[0]) * 0.25 + 0.6; for (const [x, y] of [[b.x0 + 0.12, b.y1], [b.x1 - 0.12, b.y1], [b.x1, b.y0 + 0.12]]) R.pixel(x, y, b.z0 - 0.04, 4, 0.4 * g, 1 * g, 1 * g); },
  drop(s, o) { if (o.state === 3) return; const b = o.box, j = o.state === 1 ? Math.sin(s.t * 70) * 0.035 : 0; R.block(b.x0 + j, b.y0 - j, b.z0, b.x1 + j, b.y1 - j, b.z1, mat(s, o.mat), o.state === 1 ? [1.3, 0.8, 0.7] : [1, 1, 1]); },
  phase(s, o) { const b = o.box, m = mat(s, "steel"), c = PHASE_TINT[o.color]; if (b.off) { const soon = o.left < 0.6 && (s.t * 10) % 2 < 1; R.block(b.x0, b.y0, b.z0, b.x1, b.y1, b.z1, m, c, soon ? 0.42 : 0.16); } else R.block(b.x0, b.y0, b.z0, b.x1, b.y1, b.z1, m, o.left < 0.6 && (s.t * 10) % 2 < 1 ? c.map((v) => v * 1.7) : c); },
  button(s, o) { put(`button_${o.color}`, o.down ? "down" : "idle", 0, o.x, o.y, o.z, { bias: 0.1 }); if (o.down && o.time) R.decal(12, o.x, o.y, o.z + 0.02, 0.8 * (o.left / o.time), 0.8 * (o.left / o.time), 1, 1, 0.4, 0.8); },
  gate(s, o) { if (o.k > 0.02) R.block(o.x, o.y, o.z, o.x + o.w, o.y + o.d, o.z + o.h * o.k, mat(s, o.mat), o.lock ? [1.3, 0.6, 0.7] : [1, 1, 1]); },
  door(s, o) { if (!o.open) put("keyhole_door", "idle", 0, o.x, o.y, o.z, { box: [2, 0.6, 1.95], bias: 0 }); },
  laser(s, o) { for (const [x, y] of [[o.x, o.y], [o.X, o.Y]]) put("laser_post", "idle", 0, x, y, o.z, { box: [0.45, 0.45, 1.25], bias: 0 }); const c = [1, 0.18, 0.3]; for (const h of o.tall ? [o.high, o.high + 0.5, o.high + 0.85] : [o.high]) if (o.live) R.beam(o.x, o.y, o.z + h, o.X, o.Y, o.z + h, 4 + (s.t * 30 | 0) % 2, ...c, 1); else if (o.warm) R.beam(o.x, o.y, o.z + h, o.X, o.Y, o.z + h, 1, ...c, 0.6); },
  vent(s, o) { put("vent", "idle", 0, o.x, o.y, o.z, { bias: 0.05 }); if (o.warm) R.decal(11, o.x, o.y, o.z + 0.03, 0.5, 0.5, 1, 0.5, 0.1, 0.8); if (o.live) for (let i = 0; i < 9; i++) { const q = (s.t * 3 + i * 0.37) % 1, a = i * 2.4 + s.t * 5; R.pixel(o.x + Math.cos(a) * 0.22 * (1 - q), o.y + Math.sin(a) * 0.22 * (1 - q), o.z + q * 1.5, 10 - q * 7, 1, 0.75 - q * 0.6, 0.2 - q * 0.2, 0.9 - q * 0.5); } },
  tesla(s, o) { put("tesla", "idle", 0, o.x, o.y, o.z, { box: [0.6, 0.6, 1.35], bias: 0 }); if (o.warm) R.decal(11, o.x, o.y, o.z + 0.02, o.r, o.r, 0.4, 0.75, 1, 0.9); if (o.live) { R.decal(12, o.x, o.y, o.z + 0.02, o.r, o.r, 0.5, 0.85, 1, 0.9); for (let i = 0; i < 4; i++) { const a = Math.random() * 6.28; bolt(o.x, o.y, o.z + 1.4, o.x + Math.cos(a) * o.r, o.y + Math.sin(a) * o.r, o.z + 0.05, [0.55, 0.85, 1]); } } },
  crusher(s, o) { const b = o.box, j = o.shake ? Math.sin(s.t * 60) * 0.03 : 0; R.block(b.x0 + j, b.y0, b.z0, b.x1 + j, b.y1, b.z1, mat(s, o.mat)); R.decal(13, o.x + o.w / 2, o.y + o.d / 2, o.z + 0.01, o.w / 2, o.d / 2, 1, 0.35, 0.2, o.shake ? 0.9 : 0.3); },
  glitch(s, o) { const r = rng((s.t * 14 | 0) + o.home[0] * 9); shadow(s, o.x, o.y, o.z + 0.2, 0.35); for (let i = 0; i < 16; i++) { const c = [[1, 0.2, 0.75], [0.25, 1, 1], [0.95, 0.95, 1], [0.08, 0.02, 0.14]][r() * 4 | 0], big = 5 + r() * 12 | 0; R.pixel(o.x + r() * 0.7 - 0.35, o.y + r() * 0.7 - 0.35, o.z + r() * 0.85, big, c[0], c[1], c[2], 0.95, i % 4 === 3 ? false : true); } },
  hole(s, o) { R.decal(16, o.x, o.y, o.z + 0.02, 1.15, 1.15, 0.8, 0.3, 1, 1); R.decal(12, o.x, o.y, o.z + 0.02, o.r * (1 - (s.t * 0.7) % 1), o.r * (1 - (s.t * 0.7) % 1), 0.7, 0.3, 1, 0.3); },
  port(s, o, t) { put("usb_port", "idle", 0, o.x, o.y, o.z, { box: [1.8, 1.8, 0.22], bias: 0 }); R.decal(12, o.x, o.y, o.z + 0.26, 0.5 + Math.sin(t * 4) * 0.1, 0.5 + Math.sin(t * 4) * 0.1, 0.3, 0.8, 1, o.lock ? 0.25 : 0.9); },
  portal(s, o, t) { put("floppy_portal", "idle", t, o.x, o.y, o.z); R.glow(o.x, o.y, o.z + 1, 90, 0.8, 0.3, 1, 0.14); },
  check(s, o) { put("checkpoint", o.done ? "on" : "idle", o.done ? s.t : 0, o.x, o.y, o.z, { tint: o.done && !o.live ? [0.7, 0.8, 0.8] : undefined }); },
  sign(s, o) { put("sign", "idle", 0, o.x, o.y, o.z); if (!o.near) R.text("i", o.x, o.y, o.z + 1.3 + Math.sin(s.t * 4) * 0.05, { font, color: [1, 1, 0.6] }); },
  pip(s, o, t) { const p = s.p, d = faceOf(p.x - o.x, p.y - o.y), z = o.z + 0.25 + Math.sin(t * 2.4) * 0.07; shadow(s, o.x, o.y, o.z + 0.1, 0.3); put("pip", o.near ? "talk" : "idle", t, o.x, o.y, z, undefined, d); if (!o.near) R.text("!", o.x, o.y, o.z + 1.55 + Math.sin(t * 5) * 0.06, { font, scale: 2, color: [0.5, 1, 0.7] }); },
};
export function bolt(x, y, z, X, Y, Z, c, w = 3) { let a = [x, y, z]; const n = 5; for (let i = 1; i <= n; i++) { const t = i / n, j = i === n ? 0 : 0.28, b = [x + (X - x) * t + (Math.random() - 0.5) * j, y + (Y - y) * t + (Math.random() - 0.5) * j, z + (Z - z) * t + (Math.random() - 0.5) * j]; R.beam(...a, ...b, w, ...c, 1); a = b; } }
const SHOT = { shot_orb: 0, shot_orb_pink: 0, shot_binary: 0, shot_mail: 0, shot_spam: 0, shot_cog: 0, shot_bolt: 0 };
export function drawPlayer(s, p, o = {}) {
  if (p.away) return; if (p.calm) { const q = (s.t * 0.8) % 1; R.decal(12, p.x, p.y, p.z + 0.03, 0.75, 0.75, 0.36, 1, 0.6, 0.9); R.decal(12, p.x, p.y, p.z + 0.03, 0.75 + q * 0.5, 0.75 + q * 0.5, 0.36, 1, 0.6, 1 - q); R.glow(p.x, p.y, p.z + 0.6, 90, 0.36, 1, 0.6, 0.3); } const blink = p.inv > 0 && !p.calm && !p.dead && !(p.dash > 0) && (s.t * 18) % 2 < 1, W = WEAPONS[p.weapon], t = p.animT, sq = p.squash || 0, one = models[p.name]?.anims[p.anim]?.dirs.length === 1, still = p.anim === "sleep" || p.pose === "celebrate";
  const f = p.hold ? Math.max(0, 1 - p.hold * 3) : 1, opt = { key: p.lock > 0 ? [0.35, 0.35, 0.4] : W.color, sx: (1 + sq * 0.6) * f, sy: (1 - sq) * (2 - f), sil: true, bias: 0.46, ...o };
  if (blink) opt.alpha = 0.45; if (s.star > 0) { const h = s.t * 9; opt.flash = [0.5 + 0.5 * Math.sin(h), 0.5 + 0.5 * Math.sin(h + 2.1), 0.5 + 0.5 * Math.sin(h + 4.2), s.star < 2 && (s.t * 10) % 2 < 1 ? 0 : 0.45]; } if (p.stun > 0) opt.flash = [1, 1, 1, 0.5];
  shadow(s, p.x, p.y, p.z, 0.3, 0.5); if (!p.ground && !p.dead) { const g = p.floorZ; if (g > -4 && p.z - g > 0.5) R.decal(12, p.x, p.y, g + 0.02, 0.33, 0.33, 0.5, 1, 1, 0.75); }
  if (p.dash > 0) for (let i = 1; i < 4; i++) put(p.name, "dash", t, p.x - p.dx * i * 0.42, p.y - p.dy * i * 0.42, p.showZ, { ...opt, sil: false, alpha: 0.4 - i * 0.09, glow: 1, tint: [0.5, 0.9, 1.2] }, p.face);
  put(p.name, p.anim, t, p.x, p.y, p.showZ, opt, one || still ? 0 : p.face);
  // Firewall plates circle around Byte, one for each point of armor
  const m = models.firewall_plate; if (m && p.shield > 0 && !p.dead) { const c = [[1, 0.6, 0.2], [1, 0.6, 0.2], [0.35, 0.9, 1], [0.75, 0.5, 1], [1, 0.4, 0.75]][s.load?.tier || 0]; for (let i = 0; i < p.shield; i++) { const a = s.t * 1.9 + (i / p.shield) * 6.283, x = p.x + Math.cos(a) * 0.62, y = p.y + Math.sin(a) * 0.62; R.sprite(m.sheet, frameOf(m, "idle", 0, faceOf(Math.cos(a), Math.sin(a))), x, y, p.showZ + 0.22 + Math.sin(s.t * 3 + i) * 0.04, { key: c, glow: 0.35, scale: 0.85 }); } }
}
export function drawFoe(s, f) {
  if (f.alpha <= 0.02) { if (f.mode === "under") shadow(s, f.x, f.y, f.z + 0.1, 0.4, 0.6); return; }
  f.dir = faceOf(Math.cos(f.a), Math.sin(f.a)); const born = f.born !== undefined ? Math.min(1, (s.t - f.born) * 3) : 1, sc = f.scale * born, j = f.jitter ? (Math.random() - 0.5) * 8 : 0;
  if (!f.sunk) shadow(s, f.x, f.y, f.z, f.r * 0.95);
  put(f.type, f.anim, f.animT, f.x, f.y, f.z + f.lift - (f.sunk || 0), { scale: sc, alpha: f.alpha < 1 ? f.alpha : undefined, flash: f.flash > 0 ? [1, 1, 1, 0.75] : f.hot ? [1, 0.45, 0.1, 0.35 + Math.sin(s.t * 20) * 0.15] : f.tough > 1 ? [1, 0.2, 0.5, 0.18] : undefined, ox: j }, f.dir);
  if (f.line) { const l = f.line; if (l.X !== undefined) R.beam(l.x, l.y, l.z, l.X, l.Y, l.Z, l.w, ...l.c, 0.9); else R.beam(l.x, l.y, l.z, l.x + Math.cos(l.a) * l.len, l.y + Math.sin(l.a) * l.len, l.z + l.slope * l.len, l.w, 1, 0.2, 0.3, l.warm ? 0.65 : 1); }
  if (f.pull > 0) R.beam(f.x, f.y, f.z + 0.8, s.p.x, s.p.y, s.p.z + 0.5, 1, 1, 0.9, 0.5, 0.9); else if (f.hook && s.shots.includes(f.hook)) R.beam(f.x, f.y, f.z + 0.8, f.hook.x, f.hook.y, f.hook.z, 1, 1, 0.9, 0.5, 0.8);
  if (f.hp < f.max && f.max > 3 && !f.dead) { const k = Math.max(0, f.hp / f.max), z = f.z + f.h + 0.45; for (let i = 0; i < 6; i++) R.pixel(f.x + (i - 2.5) * 0.07, f.y - (i - 2.5) * 0.07, z, 4, ...(i / 6 < k ? [1, 0.35, 0.4] : [0.12, 0.08, 0.16]), 1, false); }
}
function drawShot(s, q) {
  if (q.mine) {
    const a = q.size || 1, c = q.color, d = faceOf(q.vx, q.vy);
    if (q.gun === 0) put("shot_laser", "idle", 0, q.x, q.y, q.z - 0.15, { glow: 1, scale: a, bias: 0.5 }, d); else if (q.gun === 1) { put("shot_fire", "idle", q.t, q.x, q.y, q.z - 0.3, { glow: 1, scale: a * 1.1, bias: 0.5 }); if (Math.random() < 0.7) fx.parts.push({ x: q.x, y: q.y, z: q.z, vx: 0, vy: 0, vz: 1, g: 0, life: 0.3, t: 0, size: 5, c: [1, 0.5, 0.1], glow: true, drag: 0 }); }
    else if (q.gun === 2) put("shot_bug", "idle", 0, q.x, q.y, q.z - 0.1, { glow: 1, scale: a * 1.2, bias: 0.5 }, d); else if (q.gun === 3) { const k = q.t / q.life, l = 0.28 + k * 0.22, ang = Math.atan2(q.vy, q.vx); R.beam(q.x - Math.sin(ang) * l, q.y + Math.cos(ang) * l, q.z, q.x + Math.sin(ang) * l, q.y - Math.cos(ang) * l, q.z, 7 * a * (1 - k * 0.6), ...c, 1 - k * 0.7); }
    else put("shot_quantum", "idle", q.t, q.x, q.y, q.z - 0.4, { glow: 1, scale: a, bias: 0.5 });
    R.glow(q.x, q.y, q.z, 26 * a, ...c, 0.3); return;
  }
  const k = q.look in SHOT ? q.look : "shot_orb", z = q.z - (k === "shot_mail" || k === "shot_cog" || k === "shot_bolt" ? 0.35 : 0.2); shadow(s, q.x, q.y, q.z, 0.17, 0.35); put(k, "idle", q.t, q.x, q.y, z, { glow: 1, scale: q.scale || 1, bias: 0.5, tint: q.kind === "lock" ? [1, 0.4, 0.4] : undefined }); R.glow(q.x, q.y, q.z, 24 * (q.scale || 1), 1, 0.35, 0.6, 0.35);
}
const PUDDLE = { slow: [0.55, 0.95, 0.15], web: [0.85, 0.9, 1], fire: [1, 0.45, 0.1], burn: [1, 0.55, 0.15] };
export function drawStage(s, view) {
  const t = s.t, { W, H } = view, L = s.level;
  for (const p of L.scenery) if (seen(p.x, p.y, p.z, W, H, 150)) { const m = models[p.name], b = m?.box; put(p.name, "idle", t + p.x, p.x, p.y, p.z, b ? { box: [b[0], b[1], b[2] / 32], bias: 0, tint: p.tint } : { tint: p.tint, bias: 0.3 }); }
  for (const l of L.liquids) R.liquid(l.x, l.y, l.z - 0.12, l.w, l.d, l.kind, l.flow[0], l.flow[1]);
  if (s.rise) R.liquid(0, 0, s.rise.z, L.w, L.d, s.rise.kind, 0.3, 0.2);
  for (const o of s.objs) if (seen(o.x, o.y, o.box ? o.box.z1 : o.z, W, H, 200)) DRAW[o.kind]?.(s, o, t);
  for (const q of s.puddles) if (seen(q.x, q.y, q.z, W, H)) { const k = Math.min(1, (q.life - q.t) * 2, q.t * 6), c = PUDDLE[q.kind] || q.c; R.decal(10, q.x, q.y, q.z + 0.015, q.r * k * 1.3, q.r * k * 1.3, ...c, 0.75); if (q.kind === "web") for (let i = 0; i < 4; i++) { const a = i * 0.785; R.beam(q.x - Math.cos(a) * q.r * k, q.y - Math.sin(a) * q.r * k, q.z + 0.03, q.x + Math.cos(a) * q.r * k, q.y + Math.sin(a) * q.r * k, q.z + 0.03, 1, 0.9, 0.95, 1, 0.7); } if (q.kind === "fire" || q.kind === "burn") for (let i = 0; i < 5; i++) { const h = (t * 2.4 + i * 0.21) % 1, a = i * 1.9 + q.x; R.pixel(q.x + Math.cos(a) * q.r * 0.6, q.y + Math.sin(a) * q.r * 0.6, q.z + h * 0.7 * k, 7 - h * 5, 1, 0.7 - h * 0.5, 0.15, 0.85); } }
  for (const m of s.marks) R.decal(m.kind, m.x, m.y, m.z + 0.02, m.rx, m.ry, ...m.c, 0.95);
  for (const r of s.rings) for (const k of [0, 0.18]) R.decal(12, r.x, r.y, r.z + 0.03 + k, r.r, r.r, ...r.c, 0.9);
  for (const f of s.fallers) if (f.t >= f.wait) { shadow(s, f.x, f.y, f.z, 0.5); if (f.look) put(f.look, "idle", t, f.x, f.y, f.z + f.h); else R.block(f.x - 0.45, f.y - 0.45, f.z + f.h, f.x + 0.45, f.y + 0.45, f.z + f.h + 0.9, mat(s, f.mat || L.palette[0])); }
  const bit = models.byte_bit; if (bit) for (const b of s.bits) if (seen(b.x, b.y, b.z, W, H, 30)) R.sprite(bit.sheet, frameOf(bit, "idle", t + (b.x + b.y) * 0.13), b.x, b.y, b.z - 0.12 + Math.sin(t * 3 + b.x + b.y) * 0.05, { glow: 0.45, scale: 0.82 });
  for (const q of s.items) if (seen(q.x, q.y, q.z, W, H)) { if (q.life && q.life - q.t < 3 && (t * 9) % 2 < 1) continue; const n = q.what === "gun" ? WEAPONS[q.n].icon : q.what, bob = Math.sin(t * 2.6 + q.x) * 0.08; shadow(s, q.x, q.y, q.z + 0.2, 0.28); put(n, "idle", t, q.x, q.y, q.z + bob, { glow: 0.4, alpha: q.old ? 0.45 : undefined }); if (q.what === "floppy" || q.what === "gun" || q.what === "heart_max") R.glow(q.x, q.y, q.z + 0.5, 60 + Math.sin(t * 4) * 8, ...(q.what === "gun" ? WEAPONS[q.n].color : [0.5, 0.7, 1]), q.old ? 0.08 : 0.22); }
  for (const f of s.foes) if (seen(f.x, f.y, f.z, W, H)) drawFoe(s, f);
  s.boss?.draw?.(R, s, s.boss, put, shadow, bolt);
  for (const q of s.shots) drawShot(s, q);
  drawPlayer(s, s.p); drawFx();
}
export function drawFx() {
  for (const p of fx.parts) { const k = 1 - p.t / p.life, z = Math.max(1, Math.round(p.size * (0.5 + k * 0.7))); R.pixel(p.x, p.y, p.z, z, p.c[0], p.c[1], p.c[2], Math.min(1, k * 2), p.glow); }
  for (const p of fx.sprites) R.sprite(p.m.sheet, frameOf(p.m, "idle", p.t), p.x, p.y, p.z, { scale: p.scale || 1, glow: 0.9, bias: 0.7 });
  for (const c of fx.chunks) R.sprite(c.sheet, c.f, c.x, c.y, c.z, { rot: c.t * c.spin, key: c.key, scale: c.scale, alpha: c.t > c.life - 0.2 ? (c.life - c.t) * 5 : undefined, bias: 0.5 });
  for (const q of fx.texts) R.text(q.text, q.x, q.y, q.z, { font, color: q.c, scale: (q.scale || 1) * (q.t < 0.08 ? 1.5 : 1), alpha: Math.min(1, (q.life - q.t) * 4) });
}
