/* Sparks, explosions, flying bits, score texts and camera shake. Only for the eyes: nothing here changes the game. */
import { models, frameOf } from "./assets.js";
const MAX = 520;
export const fx = { parts: [], sprites: [], texts: [], chunks: [], shake: 0, amount: 1, on: true, flash: null, glitch: 0 };
const rnd = (a = 1, b = 0) => b + Math.random() * a;
export function clearFx() { for (const k of ["parts", "sprites", "texts", "chunks"]) fx[k].length = 0; fx.shake = 0; fx.flash = null; fx.glitch = 0; }
// o: { v: speed out, up: speed up, g: gravity, life, size, c: color, n: how many, spread, glow }
export function burst(x, y, z, o = {}) {
  const n = Math.round((o.n || 8) * fx.amount);
  for (let i = 0; i < n && fx.parts.length < MAX; i++) { const a = rnd(6.283), v = (o.v ?? 3) * rnd(0.8, 0.4), c = Array.isArray(o.c?.[0]) ? o.c[Math.floor(rnd(o.c.length))] : o.c || [1, 1, 1], s = o.spread || 0; fx.parts.push({ x: x + rnd(s * 2, -s), y: y + rnd(s * 2, -s), z: z + rnd(s, 0), vx: Math.cos(a) * v + (o.dx || 0), vy: Math.sin(a) * v + (o.dy || 0), vz: (o.up ?? 2.5) * rnd(0.9, 0.4), g: o.g ?? 9, life: (o.life || 0.5) * rnd(0.6, 0.7), t: 0, size: o.size || 2, c, glow: o.glow ?? true, drag: o.drag || 0 }); }
}
export const pop = (model, x, y, z, o = {}) => { if (models[model]) fx.sprites.push({ m: models[model], x, y, z, t: 0, ...o }); };
export const say = (text, x, y, z, o = {}) => fx.texts.push({ text: String(text), x, y, z, t: 0, life: 0.95, c: [1, 1, 1], ...o });
export const shake = (n) => { if (fx.on) fx.shake = Math.min(9, Math.max(fx.shake, n)); };
// Breaks a sprite into flying squares of its own pixels
export function shatter(model, anim, dir, x, y, z, o = {}) {
  const m = models[model]; if (!m) return; const f = frameOf(m, anim, 0, dir), k = o.piece || 7, sc = o.scale || 1;
  for (let j = 0; j < f[3]; j += k) for (let i = 0; i < f[2]; i += k) { if (fx.amount < 1 && Math.random() > fx.amount) continue; const w = Math.min(k, f[2] - i), h = Math.min(k, f[3] - j), cx = (f[4] + i + w / 2) * sc, cy = (f[5] + j + h / 2) * sc; fx.chunks.push({ sheet: m.sheet, f: [f[0] + i, f[1] + j, w, h, -w / 2, -h / 2], x: x + cx / 64, y: y - cx / 64, z: z - cy / 40, vx: cx / 26 + rnd(2, -1) + (o.dx || 0) * 0.5, vy: -cx / 26 + rnd(2, -1) + (o.dy || 0) * 0.5, vz: rnd(4, 1.5) - cy / 40, t: 0, life: rnd(0.45, 0.5), floor: z, spin: rnd(16, -8), key: o.key, scale: sc }); }
}
export function stepFx(dt) {
  const keep = (l, f) => { let n = 0; for (const q of l) if (f(q)) l[n++] = q; l.length = n; };
  keep(fx.parts, (p) => { p.t += dt; p.vz -= p.g * dt; if (p.drag) { const k = Math.exp(-dt * p.drag); p.vx *= k; p.vy *= k; p.vz *= k; } p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; return p.t < p.life; });
  keep(fx.sprites, (p) => { p.t += dt; const a = p.m.anims.idle; return p.t < a.n / a.fps; });
  keep(fx.texts, (p) => { p.t += dt; p.z += dt * (p.t < 0.2 ? 2.4 : 0.5); return p.t < p.life; });
  keep(fx.chunks, (c) => { c.t += dt; c.vz -= 16 * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt; if (c.z < c.floor && c.vz < 0 && c.t < 0.9) { c.vz *= -0.4; c.vx *= 0.6; c.vy *= 0.6; c.z = c.floor; } return c.t < c.life; });
  fx.shake *= Math.exp(-dt * 9); if (fx.shake < 0.15) fx.shake = 0; fx.glitch = Math.max(0, fx.glitch - dt * 1.6);
  if (fx.flash && (fx.flash.t += dt) > fx.flash.life) fx.flash = null;
}
export const screenFlash = (c, a = 0.5, life = 0.25) => { if (fx.on) fx.flash = { c, a, life, t: 0 }; };
const CONFETTI = [[1, 0.35, 0.8], [0.35, 0.95, 1], [1, 0.9, 0.3], [0.5, 1, 0.4]];
// What the player sees when something happens
const SHOW = {
  jump: (p) => pop("puff", p.x, p.y, p.z, { scale: 0.7 }), double: (p) => { burst(p.x, p.y, p.z, { n: 10, c: [0.4, 0.9, 1], v: 2.4, up: 0.4, g: 1, life: 0.35 }); },
  land: (d) => { if (d.v > 6) pop("puff", d.x, d.y, d.z, { scale: Math.min(1.2, d.v * 0.08) }); if (d.v > 13) shake(2); }, dash: (p) => { burst(p.x, p.y, p.z + 0.4, { n: 12, c: [0.6, 0.95, 1], v: 1.4, up: 0.8, g: 1, life: 0.35, dx: -p.dx * 4, dy: -p.dy * 4 }); shake(1.5); },
  slam: (d) => { shake(6); pop("puff", d.x, d.y, d.z, { scale: 1.6 }); burst(d.x, d.y, d.z + 0.1, { n: 26, c: [[1, 0.8, 0.3], [1, 1, 1]], v: 6, up: 2, life: 0.45, size: 3 }); },
  shot: (d) => burst(d.x, d.y, d.z, { n: 3, c: d.color, v: 1.5, up: 0.7, g: 2, life: 0.18 }), shotEnd: (q) => { if (q.wave) return; if (q.mine) { pop("hit", q.x, q.y, q.z - 0.2, { scale: 0.6 + q.damage * 0.08 }); burst(q.x, q.y, q.z, { n: 4, c: q.color, v: 2, up: 1.4, life: 0.25 }); } else burst(q.x, q.y, q.z, { n: 5, c: [1, 0.5, 0.8], v: 1.8, up: 1.2, life: 0.25 }); },
  spark: (q) => burst(q.x, q.y, q.z, { n: 6, c: [0.8, 0.6, 1], life: 0.3 }), clank: (q) => { burst(q.x, q.y, q.z, { n: 6, c: [1, 1, 0.8], v: 3, life: 0.25 }); },
  foeHit: (f) => { burst(f.x, f.y, f.z + f.h * 0.6, { n: 4, c: [1, 1, 1], v: 2.4, life: 0.22 }); },
  foeDie: ({ f, dx, dy }) => { shatter(f.type, "move", f.dir || 0, f.x, f.y, f.z, { dx, dy, scale: f.scale }); pop("hit", f.x, f.y, f.z + 0.2, { scale: 1.2 }); burst(f.x, f.y, f.z + 0.5, { n: 12, c: CONFETTI, v: 4, up: 4, life: 0.6 }); shake(f.d.tier === "elite" ? 6 : 2.2); },
  stompFoe: (f) => pop("puff", f.x, f.y, f.z + f.h * 0.5, { scale: 0.9 }),
  blast: (d) => { pop("boom", d.x, d.y, d.z - 0.4, { scale: Math.max(0.8, d.r * 0.85) }); burst(d.x, d.y, d.z, { n: 18, c: [[1, 0.6, 0.15], [1, 0.9, 0.4]], v: 5, up: 4, life: 0.5, size: 3 }); shake(4); },
  counter: (d) => { burst(d.x, d.y, d.z, { n: 24, c: [1, 0.55, 0.2], v: 7, up: 1.5, life: 0.35, size: 3 }); shake(3); },
  byte: (b) => { burst(b.x, b.y, b.z, { n: 3, c: [0.5, 1, 0.9], v: 1.2, up: 1.6, life: 0.25 }); },
  take: (d) => { pop("sparkle", d.x, d.y, d.z - 0.1, { scale: d.what === "floppy" ? 1.6 : 1 }); burst(d.x, d.y, d.z + 0.2, { n: d.what === "floppy" ? 26 : 10, c: d.what === "floppy" ? CONFETTI : [1, 1, 0.7], v: 3, up: 3.5, life: 0.6 }); },
  points: (d) => { if (d.x) say(`+${d.n}`, d.x, d.y, d.z, d.big ? { c: [1, 0.9, 0.35], scale: 2, life: 1.4 } : { c: [1, 1, 1] }); },
  crate: (o) => { shatter(`crate_${o.type}`, "idle", 0, o.x, o.y, o.z, { piece: 9 }); pop("puff", o.x, o.y, o.z + 0.2, {}); }, crateHit: (o) => burst(o.x, o.y, o.z + 0.6, { n: 4, c: [0.9, 0.85, 0.6], v: 2, life: 0.25, glow: false }),
  wall: (o) => { burst(o.x, o.y, o.z + o.h * 0.5, { n: 34, c: [[0.7, 0.75, 0.85], [0.4, 0.45, 0.6]], v: 3.6, up: 4, life: 0.8, size: 4, spread: 0.7, glow: false }); pop("puff", o.x, o.y, o.z + 0.3, { scale: 1.7 }); shake(4); },
  chest: (o) => burst(o.x, o.y, o.z + 0.8, { n: 22, c: CONFETTI, v: 2, up: 6, life: 0.8 }), fuse: (o) => burst(o.x, o.y, o.z + 1, { n: 6, c: [1, 0.7, 0.2], life: 0.4 }),
  hurt: (p) => { shake(5); burst(p.x, p.y, p.z + 0.5, { n: 14, c: [1, 0.3, 0.35], v: 4, up: 3, life: 0.4 }); screenFlash([1, 0.1, 0.15], 0.28, 0.2); }, shield: (p) => { shake(3); burst(p.x, p.y, p.z + 0.5, { n: 18, c: [1, 0.6, 0.2], v: 5, up: 2, life: 0.4, size: 3 }); }, resist: (p) => say("RESISTED", p.x, p.y, p.z + 1.4, { c: [1, 0.7, 0.3] }),
  lock: (p) => say("WEAPON LOCKED", p.x, p.y, p.z + 1.6, { c: [1, 0.4, 0.4], life: 1.4 }), fall: (d) => { burst(d.x, d.y, Math.max(d.z, -3.5), { n: 16, c: d.kind === "heat" ? [1, 0.6, 0.2] : [0.6, 0.8, 1], up: 6, life: 0.6 }); fx.glitch = 0.5; }, placed: (p) => { pop("sparkle", p.x, p.y, p.z, { scale: 1.4 }); burst(p.x, p.y, p.z + 0.4, { n: 14, c: [0.5, 1, 1], v: 1.4, up: 3, life: 0.5, g: 2 }); },
  die: (d) => { shake(8); fx.glitch = 1; burst(d.x, d.y, d.z + 0.5, { n: 30, c: [[0.3, 0.6, 1], [1, 1, 1]], v: 5, up: 5, life: 0.9 }); }, splash: (d) => burst(d.x, d.y, d.z, { n: d.big ? 22 : 4, c: [[0.4, 0.8, 1], [0.3, 0.9, 1], [1, 0.6, 0.2], [0.7, 1, 0.3], [1, 0.3, 0.8]][d.kind], v: d.big ? 3.5 : 1.4, up: d.big ? 6 : 2.5, life: 0.5 }),
  warn: (f) => say("!", f.x, f.y, f.z + f.h + 0.35, { c: [1, 0.3, 0.3], scale: 2, life: 0.45 }), spot: (f) => say("?", f.x, f.y, f.z + f.h + 0.3, { c: [1, 0.95, 0.5], scale: 1, life: 0.4 }), popup: (f) => pop("puff", f.x, f.y, f.z, {}),
  blink: (f) => burst(f.x, f.y, f.z + 0.5, { n: 14, c: [[1, 0.3, 0.8], [0.3, 1, 1]], v: 2.5, up: 2, life: 0.35, size: 3 }), zap: (f) => burst(f.x, f.y, f.z + 0.4, { n: 10, c: [1, 0.95, 0.3], v: 4, life: 0.25 }), spit: (f) => burst(f.x, f.y, f.z + f.h * 0.6, { n: 5, c: [1, 0.5, 0.8], life: 0.25 }),
  dig: (f) => { pop("puff", f.x, f.y, f.z, { scale: 1.2 }); burst(f.x, f.y, f.z, { n: 12, c: [0.6, 0.6, 0.7], up: 4, glow: false }); }, dust: (f) => burst(f.x, f.y, f.z, { n: 3, c: [0.6, 0.62, 0.7], v: 1, up: 2, life: 0.3, size: 3, glow: false }), stomp: (f) => { shake(6); pop("puff", f.x, f.y, f.z, { scale: 1.8 }); }, thud: (d) => { shake(2.5); pop("puff", d.x, d.y, d.z, { scale: 1.1 }); burst(d.x, d.y, d.z + 0.1, { n: 10, c: [0.7, 0.8, 1], v: 3, up: 3, glow: false }); }, splat: (d) => { pop("hit", d.x, d.y, d.z, { scale: 1.3 }); burst(d.x, d.y, d.z + 0.1, { n: 12, c: [1, 0.5, 0.4], v: 3.4, up: 3 }); },
  crush: (d) => { shake(2); pop("puff", d.x, d.y, d.z, { scale: 1.2 }); }, crumble: (o) => burst(o.x + o.w / 2, o.y + o.d / 2, o.z - 0.4, { n: 10, c: [0.8, 0.7, 0.4], v: 1.5, up: 0.5, spread: 0.4, glow: false }), restore: (o) => pop("sparkle", o.x + o.w / 2, o.y + o.d / 2, o.z, {}),
  spring: (o) => pop("puff", o.x, o.y, o.z + 0.2, { scale: 0.8 }), button: (o) => { burst(o.x, o.y, o.z + 0.2, { n: 10, c: [1, 1, 0.6], v: 2 }); if (o.all) shake(2); }, gate: (d) => { shake(3); pop("puff", d.x, d.y, d.z, { scale: 1.4 }); }, door: (o) => { shake(3); shatter("keyhole_door", "idle", 0, o.x, o.y, o.z, { piece: 12 }); }, open: (o) => { pop("sparkle", o.x, o.y, o.z + 0.4, { scale: 2 }); burst(o.x, o.y, o.z + 0.5, { n: 30, c: CONFETTI, v: 3, up: 5, life: 0.9 }); },
  updraft: (o) => { for (let i = 0; i < 3; i++) burst(o.x + rnd(1.6, -0.8), o.y + rnd(1.6, -0.8), o.z + 0.2, { n: 1, c: [0.75, 0.95, 1], v: 0.1, up: 8, g: 0, life: o.high * 0.16, size: 2 }); }, vent: (o) => burst(o.x, o.y, o.z + 0.1, { n: 12, c: [[1, 0.5, 0.1], [1, 0.85, 0.3]], v: 0.5, up: 7, life: 0.5, size: 3 }), tesla: (o) => burst(o.x, o.y, o.z + 1.3, { n: 10, c: [0.6, 0.85, 1], v: 4, life: 0.25 }),
  check: (o) => { say("CHECKPOINT", o.x, o.y, o.z + 1.9, { c: [0.5, 1, 0.6], life: 1.5 }); burst(o.x, o.y, o.z + 1.2, { n: 24, c: CONFETTI, v: 3, up: 4, life: 0.8 }); }, warp: (p) => { burst(p.x, p.y, p.z + 0.5, { n: 26, c: [[0.4, 0.9, 1], [1, 1, 1]], v: 1, up: 6, g: 0, life: 0.5 }); screenFlash([0.5, 0.9, 1], 0.35, 0.2); }, secret: () => screenFlash([1, 0.9, 0.4], 0.25, 0.4), win: () => screenFlash([1, 1, 1], 0.4, 0.4),
  spawn: (f) => { pop("puff", f.x, f.y, f.z, { scale: 1.3 }); burst(f.x, f.y, f.z + 0.4, { n: 12, c: [1, 0.3, 0.6], v: 2, up: 3 }); }, bossHit: (d) => { burst(d.x, d.y, d.z + 0.4, { n: 4, c: [1, 0.95, 0.7], v: 3, life: 0.25 }); },
  bossRoar: (b) => { shake(8); burst(b.x, b.y, b.z + 1.4, { n: 40, c: [[1, 0.4, 0.6], [1, 0.8, 0.4]], v: 9, up: 3, life: 0.6, size: 3 }); fx.glitch = 0.6; }, bossWarn: (b) => say("!", b.x, b.y, b.z + b.h + 0.6, { c: [1, 0.3, 0.3], scale: 3, life: 0.5 }),
  bossStun: (b) => { shake(5); say("DIZZY!", b.x, b.y, b.z + b.h + 0.9, { c: [1, 0.95, 0.4], scale: 2, life: 1.3 }); pop("puff", b.x, b.y, b.z0, { scale: 2 }); }, bossPhase: (b) => { shake(9); screenFlash([1, 1, 1], 0.6, 0.35); fx.glitch = 1; pop("boom", b.x, b.y, b.z0 + 0.4, { scale: 2 }); },
  bossDying: () => { shake(9); screenFlash([1, 1, 1], 0.8, 0.5); fx.glitch = 1; }, bossMorph: () => { shake(9); fx.glitch = 1; screenFlash([1, 0.3, 0.8], 0.7, 0.6); }, bossSecond: () => { shake(9); screenFlash([1, 0.4, 0.9], 1, 0.7); fx.glitch = 1; },
  bossDead: (b) => { shake(9); screenFlash([1, 1, 1], 1, 0.9); shatter(b.sprite, "stun", 0, b.x, b.y, b.z, { piece: 10 }); for (let i = 0; i < 5; i++) burst(b.x, b.y, b.z + 0.5 + i * 0.4, { n: 24, c: CONFETTI, v: 5, up: 7, life: 1.4, size: 3 }); },
  cloneDie: (q) => { shatter(q.model, "idle", 0, q.x, q.y, q.z, { piece: 12 }); burst(q.x, q.y, q.z + 1, { n: 24, c: [0.4, 1, 0.6], v: 4, up: 3 }); }, plateDie: (q) => { shake(4); pop("boom", q.x, q.y, q.z, {}); burst(q.x, q.y, q.z + 0.5, { n: 26, c: [[1, 0.3, 0.8], [0.4, 0.9, 1]], v: 5, up: 4, size: 4 }); }, shieldHit: (b) => burst(b.x, b.y, b.z + 1, { n: 2, c: [1, 0.4, 0.9], v: 4, life: 0.2 }),
  zapBoss: (b) => { shake(8); screenFlash([0.5, 1, 0.7], 0.5, 0.3); say("SHOCKED!", b.x, b.y, b.z + b.h + 1.3, { c: [0.5, 1, 0.7], scale: 2, life: 1.3 }); }, charge: (q) => { burst(q.x, q.y, q.z + 1.4, { n: 16, c: [0.5, 1, 0.7], v: 3 }); say("CHARGED", q.x, q.y, q.z + 2.2, { c: [0.5, 1, 0.7] }); },
  notify: (b) => say("BING!", b.x, b.y, b.z + b.h + 0.6, { c: [1, 0.85, 0.4], scale: 2, life: 0.6 }), fake: (q) => say("SCAM!", q.x, q.y, q.z + 1.4, { c: [1, 0.4, 0.4], scale: 2 }), void: () => { fx.glitch = 1; shake(6); }, overload: () => { fx.glitch = 1; shake(8); }, zapFloor: () => { if (fx.shake < 2) shake(2); },
  bigBoom: (d) => { shake(8); pop("boom", d.x, d.y, d.z, { scale: d.scale || 2 }); burst(d.x, d.y, d.z + 0.5, { n: 30, c: [[1, 0.6, 0.15], [1, 0.95, 0.6]], v: 7, up: 6, life: 0.8, size: 4 }); },
};
export function onFx(name, d) { SHOW[name]?.(d); }
