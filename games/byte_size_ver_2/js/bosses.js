/*
 * The five bosses. Each has a list of moves for every phase (they get faster and meaner), and every
 * move first shows where it will hit. After its big mistake a boss is dizzy and takes extra damage.
 * b: { x, y, z: its place, z0: the arena floor, mode, mt: seconds in this mode, st: step of a move }
 */
import { createFoe } from "./enemies.js";
import { angleTo, enemyShot } from "./shots.js";
import { faceOf } from "./player.js";
const { PI, cos, sin, hypot, atan2, min, max, abs } = Math, TAU = PI * 2;
const PINK = [1, 0.3, 0.75], RED = [1, 0.25, 0.3], CYAN = [0.4, 0.9, 1], GREEN = [0.4, 1, 0.5], GOLD = [1, 0.8, 0.3];
// The pictures each boss and its helpers need
export const BOSS_SHEETS = { trojan_horse: ["bosses/boss_trojan_horse", "enemies/enemies_w1"], email_scam: ["bosses/boss_email_scam", "enemies/enemies_w2"], binary_beast: ["bosses/boss_binary_beast"], hiv: ["bosses/boss_hiv"], corruption: ["bosses/boss_corruption_mask", "bosses/boss_corruption_core", "enemies/enemies_w5"] };

// ---------------------------------------------------------------- Tools for the moves
const go = (b, mode, anim) => { b.mode = mode; b.mt = 0; b.st = 0; b.did = 0; pose(b, anim || "idle"); };
const pose = (b, anim) => { if (b.anim !== anim) { b.anim = anim; b.animT = 0; } };
const again = (b, anim) => { b.anim = anim; b.animT = 0; };
const next = (b, anim) => { b.st++; b.mt = 0; b.did = 0; if (anim) again(b, anim); };
const once = (b, t, n = 1) => { if (b.mt >= t && b.did < n) { b.did = n; return true; } return false; };
// Runs f(i) every `gap` seconds, n times
const every = (b, gap, n, f, from = 0) => { while (b.did < n && b.mt >= from + b.did * gap) f(b.did++); return b.did >= n; };
const turn = (b, a, rate, dt) => { const d = angleTo(b.a, a); b.a += max(-rate * dt, min(rate * dt, d)); };
const stands = (s, b, x, y, r = b.r * 0.6) => { const f = s.world.floor(x, y, b.z0 + 0.6, 0.2); return abs(f - b.z0) < 0.3 && !s.world.hits(x, y, b.z0 + 0.55, b.z0 + 1.4, r) && [[r, 0], [-r, 0], [0, r], [0, -r]].every(([i, j]) => abs(s.world.floor(x + i, y + j, b.z0 + 0.6, 0.1) - b.z0) < 0.3); };
function walk(s, b, a, v, dt) { const X = b.x + cos(a) * v * dt, Y = b.y + sin(a) * v * dt; if (stands(s, b, X, Y)) { b.x = X; b.y = Y; return true; } if (stands(s, b, X, b.y)) { b.x = X; return "slide"; } if (stands(s, b, b.x, Y)) { b.y = Y; return "slide"; } return false; }
const glide = (s, b, X, Y, v, dt) => { const d = hypot(X - b.x, Y - b.y); if (d < 0.15) return true; const k = min(1, (v * dt) / d); b.x += (X - b.x) * k; b.y += (Y - b.y) * k; return false; };
const mark = (s, x, y, r, life, c = RED, kind = 11) => s.marks.push({ kind, x, y, z: s.boss?.z0 ?? s.p.z, rx: r, ry: r, t: 0, life, c });
const ring = (s, b, speed = 5, c = PINK, reach = 13) => { s.ring(b.x, b.y, b.z0, reach, speed, c, 1); s.emit("stomp", { x: b.x, y: b.y, z: b.z0 }); };
const orb = (s, b, a, v, look, o = {}) => enemyShot(s, b.x + cos(a) * b.r * 0.9, b.y + sin(a) * b.r * 0.9, b.z0 + (o.up ?? 0.55), cos(a) * v, sin(a) * v, 0, look, { life: 5, ...o });
const fan = (s, b, n, wide, v, look, o) => { const c = atan2(s.p.y - b.y, s.p.x - b.x); for (let i = 0; i < n; i++) orb(s, b, c + (n > 1 ? i / (n - 1) - 0.5 : 0) * wide, v, look, o); s.emit("spit", { x: b.x, y: b.y, z: b.z0 + 0.6, h: 1 }); };
const summon = (s, b, list, r = 3) => { const alive = s.foes.filter((f) => f.boss).length; list.slice(0, max(0, 5 - alive)).forEach((type, i) => { for (let g = 0; g < 9; g++) { const a = b.a + (i - (list.length - 1) / 2) * 0.9 + g * 0.7, x = b.x + cos(a) * r, y = b.y + sin(a) * r; if (abs(s.world.floor(x, y, b.z0 + 0.6, 0.3) - b.z0) > 0.3 || hypot(x - s.p.x, y - s.p.y) < 1.6) continue; const f = createFoe(type, x, y, b.z0, {}); f.boss = f.minor = f.awake = true; f.born = s.t; f.inv = 0.5; s.foes.push(f); s.emit("spawn", f); break; } }); };
// A square of the floor that blinks and then strikes
const strike = (s, b, x, y, half, delay, c = GREEN) => { if (abs(s.world.floor(x, y, b.z0 + 0.6, 0.1) - b.z0) > 0.3) return; b.strikes.push({ x, y, half, t: -delay, c }); s.marks.push({ kind: 13, x, y, z: b.z0, rx: half, ry: half, t: 0, life: delay, c }); };
const spotNear = (s, b, r) => { const a = s.rand() * TAU, d = s.rand() * r; return [s.p.x + cos(a) * d, s.p.y + sin(a) * d]; };
const stun = (s, b, time) => { go(b, "stun", "stun"); b.left = time; b.rays.length = 0; s.emit("bossStun", b); };

// ---------------------------------------------------------------- The moves
const BOSS = {
  trojan_horse: {
    hp: 125, r: 1, h: 2.3, rest: [1.25, 0.95, 0.65], intro: "rear", phases: [["spit", "charge", "hatch", "stomp"], ["charge", "wave", "hatch", "spit", "stomp"], ["charge", "spit", "wave", "stomp", "hatch"]],
    idle(s, b, dt, c) { turn(b, c.a, 3, dt); walk(s, b, c.a + (b.side || 1) * (c.d > 6 ? 0.5 : c.d < 3.4 ? 2.4 : 1.5), 1.9 + b.phase * 0.4, dt) || (b.side = -(b.side || 1)); },
    // Coughs up fans of malware
    spit(s, b, dt, c) { turn(b, c.a, 3, dt); if (b.st === 0) { pose(b, "rear"); if (b.mt > 0.55) next(b, "spit"); return; } if (every(b, 0.62, 2 + b.phase, (i) => { again(b, "spit"); fan(s, b, 3 + b.phase + (i % 2), 1.1, 5 + b.phase * 0.5, "shot_orb_pink"); })) return b.mt > 0.62 * (2 + b.phase) + 0.2; },
    // Scrapes its hooves, then runs in a straight line. It can't stop: the coolers make it dizzy
    charge(s, b, dt, c) {
      if (b.st % 2 === 0) { pose(b, "rear"); if (b.mt < 0.55) { turn(b, c.a, 5, dt); b.dir = b.a; } else if (once(b, 0.55)) { s.emit("bossWarn", b); for (let i = 1; i < 14; i++) mark(s, b.x + cos(b.dir) * i, b.y + sin(b.dir) * i, 0.5, 0.45); } if (b.mt > (b.st ? 0.85 : 1)) next(b, "roll"); return; }
      const v = 11 + b.phase, ok = walk(s, b, b.dir, v, dt); if (b.mt % 0.1 < dt) s.emit("dust", { x: b.x, y: b.y, z: b.z0 });
      if (ok !== true || b.mt > 1.5) { const wall = s.world.hits(b.x + cos(b.dir) * 0.8, b.y + sin(b.dir) * 0.8, b.z0 + 0.6, b.z0 + 1.3, 0.5); s.emit("stomp", { x: b.x, y: b.y, z: b.z0 }); if (wall || b.st >= 1 + b.phase * 2) { stun(s, b, wall ? 2.6 : 1.5); return; } next(b, "rear"); }
    },
    hatch(s, b, dt) { if (b.st === 0) { pose(b, "hatch"); if (b.mt > 0.6) { summon(s, b, [["byte_bug", "byte_bug"], ["virus", "byte_bug", "byte_bug"], ["virus", "virus", "byte_bug"]][b.phase]); next(b); } return; } return b.mt > 0.9; },
    stomp(s, b, dt, c) { turn(b, c.a, 4, dt); if (b.st % 2 === 0) { pose(b, "rear"); if (b.mt > 0.6) { ring(s, b, 5.2 + b.phase * 0.5); next(b, "idle"); } return; } if (b.mt > 0.45) { if (b.st >= 1 + b.phase * 2) return true; next(b, "rear"); } },
    // Waves of corrupted energy with a gap to walk through
    wave(s, b, dt, c) { turn(b, c.a, 2, dt); pose(b, "spit"); if (b.st === 0) { if (b.mt > 0.5) next(b); return; } return every(b, 0.85, 2 + b.phase, (i) => { again(b, "spit"); const n = 24, gap = c.a + (s.rand() - 0.5) * 1.6; for (let k = 0; k < n; k++) { const a = (k / n) * TAU; if (abs(angleTo(a, gap)) > 0.42) orb(s, b, a, 4.4 + b.phase * 0.4, "shot_orb"); } s.emit("spit", { ...b, z: b.z0 }); }) && b.mt > 0.85 * (2 + b.phase); },
  },
  email_scam: {
    hp: 190, r: 1.05, h: 2, rest: [1.1, 0.85, 0.6], hover: 0.35, intro: "cast", phases: [["mails", "attach", "fakes", "notify"], ["shower", "notify", "attach", "fakes", "replyall"], ["replyall", "shower", "fakes", "notify", "attach", "mails"]],
    idle(s, b, dt, c) { turn(b, c.a, 4, dt); const a = s.t * 0.5 * (b.side || 1) + b.phase, X = b.home.x + cos(a) * 4, Y = b.home.y + sin(a) * 4; glide(s, b, X, Y, 3.2 + b.phase * 0.5, dt); },
    mails(s, b, dt, c) { turn(b, c.a, 5, dt); return every(b, 0.42 - b.phase * 0.05, 5 + b.phase * 2, () => { again(b, "throw"); orb(s, b, c.a + (s.rand() - 0.5) * 0.4, 5, "shot_mail", { home: 1.1, life: 3.6 }); s.emit("mail", b); }, 0.35) && b.mt > 3; },
    // Attachments nobody asked for, thrown where you're standing
    attach(s, b, dt, c) { turn(b, c.a, 5, dt); if (every(b, 0.55 - b.phase * 0.08, 4 + b.phase * 2, () => { again(b, "throw"); const T = 0.95; s.bomb(b.x, b.y, b.z0 + 2.2, s.p.x + s.p.vx * T * 0.6, s.p.y + s.p.vy * T * 0.6, T, "shot_spam", 1.05, { land: (q, X, Y, Z) => q.puddle(X, Y, Z, 0.9, 4, "slow") }); }, 0.3)) return b.mt > 3.4; },
    // Free gifts. The ones that flicker are not free
    fakes(s, b, dt) { if (b.st === 0) { pose(b, "cast"); if (b.mt > 0.5) { const n = 4 + b.phase; for (let i = 0; i < n; i++) { const [x, y] = spotNear(s, b, 6); if (abs(s.world.floor(x, y, b.z0 + 0.6, 0.3) - b.z0) < 0.3 && hypot(x - s.p.x, y - s.p.y) > 1.6) b.traps.push({ x, y, z: b.z0, what: ["heart", "armor", "star", "life"][i % 4], t: 0 }); } if (s.p.hearts < s.p.maxHearts && s.rand() < 0.7) s.dropItem("heart", b.x + cos(b.a) * 2, b.y + sin(b.a) * 2, b.z0 + 0.5); s.emit("gift", b); next(b, "idle"); } return; } return b.mt > 0.5; },
    // Bing! Jump over the notification
    notify(s, b, dt, c) { if (b.st % 2 === 0) { pose(b, "slam"); b.lift = min(1.4, b.mt * 3); if (b.mt > 0.65) { b.lift = 0; ring(s, b, 5.4 + b.phase * 0.5, GOLD); s.emit("notify", b); next(b); } return; } if (b.mt > 0.5) { if (b.st >= 3 + b.phase * 2) { stun(s, b, 2.4); return; } next(b, "slam"); } },
    shower(s, b, dt, c) { pose(b, "cast"); if (b.mt % 1 < dt) again(b, "cast"); return every(b, 0.16, 16 + b.phase * 5, (i) => { const [x, y] = i % 3 ? spotNear(s, b, 5) : [s.p.x + s.p.vx * 0.5, s.p.y + s.p.vy * 0.5]; const z = s.world.floor(x, y, b.z0 + 0.6, 0.2); if (abs(z - b.z0) < 0.3) s.drop(x, y, z, { look: "shot_spam", r: 0.6, wait: 0.85 }); }, 0.4) && b.mt > 4; },
    replyall(s, b, dt) { if (b.st === 0) { pose(b, "cast"); if (glide(s, b, b.home.x, b.home.y, 9, dt) && b.mt > 0.5) next(b); return; } const arms = 2 + b.phase; b.a += dt * 3; return every(b, 0.17, 20 + b.phase * 5, (i) => { for (let k = 0; k < arms; k++) orb(s, b, i * 0.21 + (k / arms) * TAU, 4.2, i % 4 ? "shot_mail" : "shot_orb"); if (i % 3 === 0) s.emit("mail", b); }) && b.mt > 4; },
  },
  binary_beast: {
    hp: 215, r: 0.95, h: 2.1, rest: [1.05, 0.8, 0.5], intro: "roar", phases: [["burst", "leap", "stream", "dash"], ["floor", "leap", "clones", "stream", "dash"], ["clones", "floor", "dash", "stream", "leap", "burst"]],
    idle(s, b, dt, c) { pose(b, "run"); turn(b, c.a, 5, dt); walk(s, b, c.a + (b.side || 1) * (c.d > 5 ? 0.7 : 1.6), 3.2 + b.phase * 0.5, dt) || (b.side = -(b.side || 1)); },
    burst(s, b, dt, c) { pose(b, "roar"); if (b.mt % 0.6 < dt) again(b, "roar"); turn(b, c.a, 3, dt); return every(b, 0.5, 4 + b.phase, (i) => { const n = 14 + b.phase * 2; for (let k = 0; k < n; k++) orb(s, b, (k / n) * TAU + (i % 2) * (PI / n), 4.6, "shot_binary"); s.emit("spit", { ...b, z: b.z0 }); }, 0.5) && b.mt > 2.9; },
    leap(s, b, dt, c) {
      if (b.st % 2 === 0) { pose(b, "leap"); turn(b, c.a, 9, dt); if (b.mt > 0.45) { let X = s.p.x + s.p.vx * 0.35, Y = s.p.y + s.p.vy * 0.35; for (let k = 0; k < 10 && !stands(s, b, X, Y); k++) { X += (b.home.x - X) * 0.2; Y += (b.home.y - Y) * 0.2; } b.from = { x: b.x, y: b.y }; b.to = { x: X, y: Y }; mark(s, X, Y, 1.7, 0.72); next(b, "leap"); s.emit("bossWarn", b); } return; }
      const k = min(1, b.mt / 0.7); if (!b.did) { b.x = b.from.x + (b.to.x - b.from.x) * k; b.y = b.from.y + (b.to.y - b.from.y) * k; b.lift = sin(k * PI) * 3; if (k >= 1) { b.did = 1; b.lift = 0; s.area(b.x, b.y, b.z0, 1.7, 1); ring(s, b, 5.6 + b.phase * 0.4, GREEN); pose(b, "idle"); } }
      if (b.mt > 1.05) { if (b.st >= 1 + (1 + b.phase) * 2) { stun(s, b, 2.2); return; } next(b, "leap"); }
    },
    // One long stream of ones and zeros that sweeps across the arena
    stream(s, b, dt, c) {
      if (b.st === 0) { pose(b, "roar"); turn(b, c.a - 0.9 * (b.side || 1), 6, dt); b.rays = [{ a: b.a, len: 16, z: b.z0 + 0.5, warm: true, c: GREEN }]; if (b.mt > 0.95) { next(b, "beam"); s.emit("bossBeam", b); } return; }
      b.a += (b.side || 1) * dt * (0.95 + b.phase * 0.25); b.rays = [{ a: b.a, len: 16, z: b.z0 + 0.5, c: GREEN, code: true }]; if (b.phase > 1) b.rays.push({ a: b.a + PI, len: 16, z: b.z0 + 0.5, c: GREEN, code: true });
      if (b.mt > 2.3) { b.rays.length = 0; b.side = -(b.side || 1); return true; }
    },
    dash(s, b, dt, c) { if (b.st % 2 === 0) { pose(b, "leap"); if (b.mt < 0.35) { turn(b, c.a, 12, dt); b.dir = b.a; } else if (once(b, 0.35)) { s.emit("bossWarn", b); for (let i = 1; i < 12; i++) mark(s, b.x + cos(b.dir) * i, b.y + sin(b.dir) * i, 0.45, 0.4, GREEN); } if (b.mt > 0.75) next(b, "run"); return; } const ok = walk(s, b, b.dir, 13, dt); if (b.mt % 0.12 < dt) orb(s, b, b.dir + PI / 2 * (b.did++ % 2 ? 1 : -1), 3, "shot_binary", { life: 1.6 }); if (ok !== true || b.mt > 0.85) { if (b.st >= 3 + b.phase * 2) return true; next(b); } },
    // Copies of itself. The real one has a shadow, and the copies fall apart when hit
    clones(s, b, dt, c) {
      if (b.st === 0) { pose(b, "roar"); if (b.mt > 0.6) { const n = 2 + b.phase; b.spinA = s.rand() * TAU; for (let i = 1; i <= n; i++) b.clones.push(clone(s, b, i, n + 1)); s.emit("blink", { x: b.x, y: b.y, z: b.z0 }); next(b, "run"); } return; }
      b.spinA += dt * 0.95; const n = b.count = b.clones.length + 1, put = (q, i, N) => { const a = b.spinA + (i / N) * TAU, X = b.home.x + cos(a) * 6.2, Y = b.home.y + sin(a) * 6.2; glide(s, q, X, Y, 12, dt); q.a = atan2(s.p.y - q.y, s.p.x - q.x); }; put(b, 0, 4 + b.phase); for (const q of b.clones) { put(q, q.i, 4 + b.phase); q.anim = "run"; q.animT = b.animT; }
      every(b, 0.5, 13, (i) => { const l = [b, ...b.clones], q = l[i % l.length], a = atan2(s.p.y - q.y, s.p.x - q.x); for (const k of [-0.16, 0.16]) enemyShot(s, q.x + cos(a), q.y + sin(a), b.z0 + 0.6, cos(a + k) * 5.2, sin(a + k) * 5.2, 0, "shot_binary", { life: 4 }); }, 0.8);
      if (n === 1 && b.mt > 0.5) { b.clones.length = 0; stun(s, b, 2.8); return; } if (b.mt > 8) { b.clones.length = 0; return true; }
    },
    // The arena is rewritten: half of the floor turns into code
    floor(s, b, dt, c) { pose(b, "roar"); if (b.mt % 0.7 < dt) again(b, "roar"); const size = 3; return every(b, 1.5, 2 + b.phase, (i) => { s.emit("rewrite", b); const x0 = b.home.x - 10.5, y0 = b.home.y - 10.5; for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) if ((i % 3 === 2 ? x % 2 : (x + y + i) % 2) === 0) strike(s, b, x0 + x * size + 1.5, y0 + y * size + 1.5, size / 2 - 0.06, 1.15); }, 0.3) && b.mt > 1.5 * (2 + b.phase) + 0.3; },
  },
  hiv: {
    hp: 235, r: 0.9, h: 2.5, rest: [1, 0.75, 0.5], hover: 0.15, intro: "cast", phases: [["probe", "beams", "blink", "circuit"], ["copies", "beams", "probe", "circuit", "blink"], ["overload", "copies", "beams", "circuit", "probe"]],
    init(s, b) { // Four towers. A shot charges one, and a charged tower strikes him when he comes near
      b.towers = s.objs.filter((o) => o.kind === "tesla" && o.boss).map((o) => { const q = { o, x: o.x, y: o.y, z: o.z, r: 0.35, h: 1.4, on: 0 }; q.part = (S) => { if (b.mode === "wait" || b.mode === "intro") return "block"; if (q.on <= 0) { q.on = 9; S.emit("charge", q); } return true; }; return q; }); b.parts.push(...b.towers); },
    always(s, b, dt) { for (const q of b.towers) { q.off = q.on > 0; if (q.on > 0) { q.on -= dt; if (b.mode !== "stun" && b.inv <= 0 && !["phase", "intro", "wait", "dying"].includes(b.mode) && hypot(q.x - b.x, q.y - b.y) < 4.3) { q.on = 0; b.shock = 0.5; b.shocker = q; s.emit("zapBoss", b); b.hurt(s, 7, {}); if (b.mode !== "phase" && b.mode !== "dying") stun(s, b, 3); } } } if (b.shock > 0) b.shock -= dt; },
    idle(s, b, dt, c) { turn(b, c.a, 5, dt); if (!walk(s, b, c.a + (b.side || 1) * (c.d > 6 ? 0.6 : c.d < 3 ? 2.5 : 1.5), 2.7 + b.phase * 0.4, dt)) b.side = -(b.side || 1); },
    probe(s, b, dt, c) { turn(b, c.a, 6, dt); return every(b, 0.5 - b.phase * 0.07, 4 + b.phase * 2, (i) => { again(b, "cast"); if (i % 4 === 3) orb(s, b, c.a, 4, "shot_orb", { home: 1.6, kind: "lock", damage: 0, scale: 1.5, life: 4 }); else fan(s, b, 3, 0.55, 6, "shot_orb_pink"); }, 0.35) && b.mt > 3; },
    // Two or three hacking beams that turn around him, low enough to jump over
    beams(s, b, dt, c) { const n = 2 + b.phase; if (b.st === 0) { pose(b, "cast"); b.rays = Array.from({ length: n }, (_, i) => ({ a: b.a + (i / n) * TAU, len: 15, z: b.z0 + 0.4, warm: true, c: GREEN })); if (b.mt > 1) { next(b, "beam"); s.emit("bossBeam", b); } return; } const v = (b.side || 1) * (0.75 + b.phase * 0.12) * (b.mt > 2.6 ? -1 : 1) * (abs(b.mt - 2.6) < 0.3 ? 0 : 1); b.a += v * dt; b.rays = Array.from({ length: n }, (_, i) => ({ a: b.a + (i / n) * TAU, len: 15, z: b.z0 + 0.4, c: GREEN })); if (b.mt > 5) { b.rays.length = 0; b.side = -(b.side || 1); return true; } },
    blink(s, b, dt, c) { if (b.st % 2 === 0) { b.alpha = max(0, 1 - b.mt * 3); b.inv = 0.1; if (b.mt > 0.4) { for (let g = 0; g < 16; g++) { const a = s.rand() * TAU, X = s.p.x + cos(a) * 3.6, Y = s.p.y + sin(a) * 3.6; if (stands(s, b, X, Y)) { b.x = X; b.y = Y; break; } } mark(s, b.x, b.y, 1.2, 0.55, GREEN, 12); next(b, "spin"); } return; } b.alpha = min(1, b.mt * 3); b.a += dt * 12; if (once(b, 0.6)) { const n = 12; for (let k = 0; k < n; k++) orb(s, b, (k / n) * TAU, 5, k % 2 ? "shot_orb" : "shot_orb_pink"); s.emit("spit", { ...b, z: b.z0 }); } if (b.mt > 0.95) { if (b.st >= 3 + b.phase * 2) return true; next(b); } },
    // Current jumps between the towers and across the floor
    circuit(s, b, dt, c) { pose(b, "cast"); if (b.mt % 0.7 < dt) again(b, "cast"); turn(b, c.a, 3, dt); return every(b, 1.15, 3 + b.phase, (i) => { s.emit("rewrite", b); const flat = i % 2, o = floorTo(flat ? s.p.y : s.p.x, 1); for (let k = -11; k <= 11; k++) for (const off of b.phase > 0 ? [0, 4, -4] : [0]) strike(s, b, flat ? b.home.x + k * 1.5 : o + off + 0.5, flat ? o + off + 0.5 : b.home.y + k * 1.5, 0.72, 0.85, CYAN); }, 0.3) && b.mt > 1.15 * (3 + b.phase) + 0.4; },
    copies(s, b, dt, c) { if (b.st === 0) { pose(b, "cast"); if (b.mt > 0.6) { for (let i = 1; i <= 1 + b.phase; i++) { const q = clone(s, b, i, 3 + b.phase); q.hp = 5; b.clones.push(q); } s.emit("blink", { x: b.x, y: b.y, z: b.z0 }); next(b); } return; } const l = [b, ...b.clones]; l.forEach((q, i) => { const a = s.t * 0.55 + (i / l.length) * TAU, X = b.home.x + cos(a) * 7, Y = b.home.y + sin(a) * 7; glide(s, q, X, Y, 6, dt); q.a = atan2(s.p.y - q.y, s.p.x - q.x); if (q !== b) { q.anim = b.anim; q.animT = b.animT; } }); pose(b, "idle"); every(b, 0.62, 11, (i) => { const q = l[i % l.length], a = atan2(s.p.y - q.y, s.p.x - q.x); again(b, "cast"); enemyShot(s, q.x + cos(a), q.y + sin(a), b.z0 + 0.6, cos(a) * 6, sin(a) * 6, 0, "shot_orb_pink", { life: 4 }); }, 0.6); if (b.mt > 7 || (!b.clones.length && b.mt > 0.4)) { b.clones.length = 0; return true; } },
    // He takes all the power there is. Charged towers are the quickest way to stop him
    overload(s, b, dt, c) { if (b.st === 0) { pose(b, "cast"); if (glide(s, b, b.home.x, b.home.y, 9, dt) && b.mt > 0.6) { next(b, "spin"); s.emit("overload", b); } return; } b.a += dt * 7; b.x = b.home.x; b.y = b.home.y; if (b.mt % 1.6 < dt) ring(s, b, 5.4, CYAN); return every(b, 0.15, 44, (i) => { for (let k = 0; k < 2; k++) orb(s, b, i * 0.27 + k * PI, 4.4, k ? "shot_orb" : "shot_orb_pink"); }) && (stun(s, b, 3), false); },
  },
  corruption: {
    sprite: "corruption_mask", hp: 185, r: 1.25, h: 2.2, rest: [1, 0.8, 0.55], hover: 0.5, intro: "roar", phases: [["bites", "crash", "eyes", "call"], ["rain", "crash", "eyes", "void", "call"], ["crash", "bites", "void", "eyes", "rain"]],
    idle(s, b, dt, c) { turn(b, c.a, 4, dt); const X = b.home.x + cos(s.t * 0.45) * 5, Y = b.home.y + sin(s.t * 0.9) * 4; glide(s, b, X, Y, 3.6 + b.phase * 0.6, dt); },
    bites(s, b, dt, c) { turn(b, c.a, 5, dt); return every(b, 0.55, 4 + b.phase, (i) => { again(b, "roar"); fan(s, b, 5 + b.phase, 1.5, 4.6 + (i % 2) * 1.2, i % 2 ? "shot_orb" : "shot_orb_pink"); }, 0.4) && b.mt > 2.9; },
    // Hangs over the player and comes down
    crash(s, b, dt, c) {
      if (b.st % 3 === 0) { pose(b, "slam"); b.lift = min(3.4, b.mt * 7); let X = s.p.x, Y = s.p.y; for (let k = 0; k < 10 && !stands(s, b, X, Y, 0.7); k++) { X += (b.home.x - X) * 0.2; Y += (b.home.y - Y) * 0.2; } glide(s, b, X, Y, 6.6 + b.phase, dt); b.high = true; if (b.mt > 1.15) { mark(s, b.x, b.y, 1.9, 0.45); s.emit("bossWarn", b); next(b); } return; }
      if (b.st % 3 === 1) { if (b.mt > 0.42) b.lift = max(0, b.lift - 26 * dt); if (b.lift <= 0) { b.high = false; s.area(b.x, b.y, b.z0, 1.9, 1); ring(s, b, 5.6); if (b.phase) for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; s.puddle(b.x + cos(a) * 2.4, b.y + sin(a) * 2.4, b.z0, 0.8, 4, "fire"); } next(b); } return; }
      if (b.mt > 0.5) { if (b.st >= 2 + (1 + b.phase) * 3) { stun(s, b, 2.4); return; } next(b, "slam"); }
    },
    eyes(s, b, dt, c) { if (b.st === 0) { pose(b, "roar"); turn(b, c.a - 1.1 * (b.side || 1), 6, dt); b.rays = [-0.13, 0.13].map((k) => ({ a: b.a + k, len: 17, z: b.z0 + 0.5, warm: true, c: PINK })); if (b.mt > 0.95) { next(b, "beam"); s.emit("bossBeam", b); } return; } b.a += (b.side || 1) * dt * (1.05 + b.phase * 0.2); b.rays = (b.phase > 1 ? [-0.13, 0.13, PI] : [-0.13, 0.13]).map((k) => ({ a: b.a + k, len: 17, z: b.z0 + 0.5, c: PINK })); if (b.mt > 2.5) { b.rays.length = 0; b.side = -(b.side || 1); return true; } },
    call(s, b) { pose(b, "roar"); if (once(b, 0.6)) summon(s, b, [["broken_exe", "glitch"], ["glitch", "broken_exe", "null_pointer"], ["glitch", "glitch"]][b.phase], 3.4); return b.mt > 1.3; },
    rain(s, b, dt) { pose(b, "roar"); if (b.mt % 0.8 < dt) again(b, "roar"); return every(b, 0.17, 18 + b.phase * 4, (i) => { const [x, y] = i % 3 ? spotNear(s, b, 6) : [s.p.x + s.p.vx * 0.5, s.p.y + s.p.vy * 0.5]; const z = s.world.floor(x, y, b.z0 + 0.6, 0.2); if (abs(z - b.z0) < 0.3) s.drop(x, y, z, { r: 0.6, wait: 0.9 }); }, 0.4) && b.mt > 4.2; },
    // A hole in the middle of everything
    void(s, b, dt, c) { if (b.st === 0) { pose(b, "roar"); if (b.mt > 0.5) { b.hole = { kind: "hole", x: b.home.x, y: b.home.y, z: b.z0, r: 7.5, pull: 3.6, t: 0 }; s.objs.push(b.hole); s.emit("void", b); next(b); } return; } const a = s.t * 1.1; glide(s, b, b.home.x + cos(a) * 6.5, b.home.y + sin(a) * 6.5, 9, dt); turn(b, c.a, 6, dt); const done = every(b, 0.7, 6 + b.phase, () => { again(b, "roar"); fan(s, b, 3, 0.5, 5, "shot_orb_pink"); }, 0.6); if (done && b.mt > 5) { dropHole(s, b); return true; } },
  },
  core: {
    sprite: "corruption_core", hp: 195, r: 1.1, h: 2.1, rest: [0.9, 0.7, 0.45], hover: 0.3, intro: "cast", fixed: true, phases: [["spiral", "ring", "cross"], ["cross", "storm", "spiral", "ring"], ["storm", "cross", "spiral", "ring", "storm"]],
    init(s, b) { b.plates = []; plates(s, b); },
    // Four plates circle around the core. While one is left, the core can't be hurt
    always(s, b, dt) { b.pa = (b.pa || 0) + dt * (1.1 + b.phase * 0.35); const n = b.plates.length; b.plates.forEach((q, i) => { const a = b.pa + (q.i / q.n) * TAU, r = 2.3 + sin(s.t * 1.5) * 0.35; q.x = b.x + cos(a) * r; q.y = b.y + sin(a) * r; q.z = b.z0 + 0.35; q.a = a; if (q.flash > 0) q.flash -= dt; if (hypot(s.p.x - q.x, s.p.y - q.y) < 0.75 && s.p.z < q.z + 1 && b.mode !== "stun" && b.mode !== "dying") s.hurt(1, { x: cos(a), y: sin(a), kind: "touch" }); }); if (!n && b.shielded) { b.shielded = false; if (b.mode !== "phase" && b.mode !== "dying") { stun(s, b, 6.5); b.back = true; } } if (b.mode !== "stun" && b.back) { b.back = false; plates(s, b); } },
    idle(s, b, dt, c) { b.a += dt * 0.8; glide(s, b, b.home.x, b.home.y, 4, dt); },
    spiral(s, b, dt) { pose(b, "cast"); const arms = 2 + b.phase, dir = b.side || 1; if (every(b, 0.16, 24 + b.phase * 5, (i) => { for (let k = 0; k < arms; k++) orb(s, b, dir * i * 0.2 + (k / arms) * TAU, 4.2, k % 2 ? "shot_orb" : "shot_orb_pink"); if (i % 4 === 0) s.emit("spit", { ...b, z: b.z0 }); }, 0.4) && b.mt > 4.6) { b.side = -dir; return true; } },
    ring(s, b, dt) { pose(b, "cast"); return every(b, 1.1 - b.phase * 0.12, 3 + b.phase, (i) => { ring(s, b, 5.2 + b.phase * 0.4, i % 2 ? CYAN : PINK, 15); if (b.phase) for (let k = 0; k < 8; k++) orb(s, b, (k / 8) * TAU + i * 0.4, 3.6, "shot_orb"); }, 0.6) && b.mt > 1.1 * (3 + b.phase) + 0.5; },
    cross(s, b, dt) { const n = 3 + (b.phase > 1 ? 1 : 0); if (b.st === 0) { pose(b, "cast"); b.ra = b.ra ?? 0; b.rays = Array.from({ length: n }, (_, i) => ({ a: b.ra + (i / n) * TAU, len: 16, z: b.z0 + 0.42, warm: true, c: PINK })); if (b.mt > 1) { next(b); s.emit("bossBeam", b); } return; } b.ra += (b.side || 1) * dt * (0.62 + b.phase * 0.12) * (b.mt > 3 ? -1 : 1); b.rays = Array.from({ length: n }, (_, i) => ({ a: b.ra + (i / n) * TAU, len: 16, z: b.z0 + 0.42, c: PINK })); if (b.mt > 5.4) { b.rays.length = 0; return true; } },
    storm(s, b, dt) { pose(b, "cast"); every(b, 0.24, 20 + b.phase * 4, (i) => { const [x, y] = i % 3 ? spotNear(s, b, 6) : [s.p.x + s.p.vx * 0.5, s.p.y + s.p.vy * 0.5]; const z = s.world.floor(x, y, b.z0 + 0.6, 0.2); if (abs(z - b.z0) < 0.3) s.drop(x, y, z, { r: 0.6, wait: 0.9 }); if (i % 5 === 4) fan(s, b, 3, 0.5, 5, "shot_orb_pink"); if (i === 8) summon(s, b, b.phase > 1 ? ["glitch", "broken_exe"] : ["broken_exe"], 4); }, 0.3); return b.mt > 6; },
  },
};
const floorTo = (v, n) => Math.floor(v / n) * n;
const dropHole = (s, b) => { if (b.hole) { const i = s.objs.indexOf(b.hole); if (i >= 0) s.objs.splice(i, 1); b.hole = null; } };
const clone = (s, b, i, n) => { const q = { i, x: b.x, y: b.y, z: b.z0, r: b.r * 0.8, h: b.h, a: b.a, hp: 1, clone: true, model: b.sprite, anim: b.anim, animT: 0 }; q.part = (S, k) => { if ((q.hp -= k) > 0) { S.emit("foeHit", q); return true; } const at = b.clones.indexOf(q); if (at >= 0) { b.clones.splice(at, 1); S.emit("cloneDie", q); S.hitCombo(); S.score(100, q.x, q.y, q.z + 2); } return true; }; return q; };
const plates = (s, b) => { const n = 4 + (b.phase > 1 ? 1 : 0); b.shielded = true; b.plates = Array.from({ length: n }, (_, i) => { const q = { i, n, x: b.x, y: b.y, z: b.z0, r: 0.5, h: 1.1, a: 0, hp: 7 + b.phase * 2, plate: true, flash: 0 }; q.part = (S, k) => { if (b.mode === "intro" || b.mode === "dying" || b.inv > 0) return "block"; q.flash = 0.09; if ((q.hp -= k) > 0) { S.emit("foeHit", q); return true; } const at = b.plates.indexOf(q); if (at >= 0) { b.plates.splice(at, 1); S.emit("plateDie", q); S.hitCombo(); S.score(250, q.x, q.y, q.z + 1.2); } return true; }; return q; }); s.emit("shieldUp", b); };

// ---------------------------------------------------------------- Life of a boss
export function createBoss(s, e, old) {
  const kind = old?.kind === "core" ? "core" : e.type, D = BOSS[kind], z = e.z ?? 0, tough = s.hard ? 1.25 : 1;
  const b = { type: e.type, kind, sprite: D.sprite || kind, D, x: e.x, y: e.y, z, z0: z, a: 0.8, r: D.r, h: D.h, home: { x: e.x, y: e.y }, near: e.r, mode: "wait", mt: 0, st: 0, did: 0, anim: "idle", animT: 0, phase: old?.phase || 0, max: D.hp * tough, hp: 0, inv: 0, flash: 0, lift: 0, alpha: 1, turn: 0, parts: [], strikes: [], traps: [], rays: [], clones: [], met: !!old, focus: null };
  b.hp = b.max * (1 - b.phase / 3); b.part = (S, n, o) => b.hurt(S, n, o);
  b.hurt = (S, n) => { if (["wait", "intro", "phase", "dying", "gone", "morph"].includes(b.mode) || b.inv > 0 || b.high) return "block"; if (b.shielded) { S.emit("shieldHit", b); return "block"; } if (b.mode === "stun") n *= 1.7; b.hp -= n; b.flash = 0.08; S.emit("bossHit", { ...b, n, x: b.x, y: b.y, z: b.z + 1 }); const floor = b.max * (1 - (b.phase + 1) / 3); if (b.hp <= floor + 0.01) { b.hp = max(0, floor); calm(S, b); if (b.phase >= 2) { if (b.kind === "corruption") { go(b, "morph", "stun"); S.emit("bossMorph", b); } else { go(b, "dying", "stun"); S.flags.boss = "won"; S.emit("bossDying", b); } } else { b.phase++; go(b, "phase", "stun"); S.emit("bossPhase", b); } } return true; };
  b.clean = (S) => { dropHole(S, b); S.flags.boss = false; S.foes = S.foes.filter((f) => !f.boss); };
  b.draw = draw; b.parts = [b]; D.init?.(s, b); s.boss = b; return b;
}
// Everything dangerous disappears between phases
function calm(s, b) { b.rays.length = 0; b.strikes.length = 0; b.traps.length = 0; b.clones.length = 0; b.lift = 0; b.high = false; b.alpha = 1; dropHole(s, b); s.shots = s.shots.filter((q) => q.mine); s.marks.length = s.rings.length = s.fallers.length = s.puddles.length = 0; }
export function stepBoss(s, b, dt) {
  const p = s.p, D = b.D; b.mt += dt; b.animT += dt; if (b.inv > 0) b.inv -= dt; if (b.flash > 0) b.flash -= dt;
  const c = { d: hypot(p.x - b.x, p.y - b.y), a: atan2(p.y - b.y, p.x - b.x) }, bob = D.hover ? D.hover + sin(s.t * 2.4) * 0.12 : 0; b.z = b.z0 + b.lift + bob; b.parts = [b, ...b.clones, ...(b.plates || []), ...(b.towers || [])]; b.focus = null;
  if (b.mode === "wait") { b.a = 0.8; if (!p.dead && !s.over && hypot(p.x - b.home.x, p.y - b.home.y) < b.near && abs(p.z - b.z0) < 1.2 && p.ground) { s.flags.boss = "fight"; go(b, "intro", D.intro); b.time = b.met ? 1.2 : 4.2; s.cut = true; s.emit("bossIntro", b); } return; }
  if (b.mode === "intro") { b.focus = b; b.a = c.a; if (b.mt > 0.9 && once(b, 0.9)) { again(b, D.intro); if (!b.met) s.emit("bossRoar", b); } if (b.mt > b.time || (b.skip && b.mt > 0.4)) { s.cut = false; b.met = true; b.t0 = s.t; s.emit("bossStart", b); go(b, "rest", "idle"); } return; }
  if (b.mode === "dying") { b.focus = b; b.a += dt * 3; for (const f of [...s.foes]) if (f.boss) s.killFoe(f, true); every(b, 0.22, 14, () => s.emit("bigBoom", { x: b.x + (s.rand() - 0.5) * 2, y: b.y + (s.rand() - 0.5) * 2, z: b.z0 + s.rand() * 2, scale: 1 + s.rand() }), 0.2); if (b.mt > 3.4) { go(b, "gone"); b.parts = []; b.plates = []; if (b.towers) b.towers = []; for (let i = 0; i < 36; i++) s.dropBit(b.x, b.y, b.z0 + 1); if (b.kind !== "core") s.dropItem("heart", b.x, b.y, b.z0 + 1); s.flags.boss = true; s.emit("bossDead", b); } return; }
  if (b.mode === "gone") { b.parts = []; if (b.mt > 2.6 && !p.dead) s.win("goal"); return; }
  if (b.mode === "morph") { b.focus = b; b.a += dt * (4 + b.mt * 6); b.lift = min(1.2, b.mt * 0.5); every(b, 0.25, 11, () => s.emit("bigBoom", { x: b.x + (s.rand() - 0.5) * 2, y: b.y + (s.rand() - 0.5) * 2, z: b.z0 + s.rand() * 2, scale: 1 }), 0.2); if (b.mt > 3.2) { const n = createBoss(s, s.level.boss, { kind: "core", phase: 0 }); n.x = b.x; n.y = b.y; n.t0 = b.t0; go(n, "intro", "cast"); n.time = 2.6; n.met = true; s.cut = true; s.emit("bossSecond", n); } return; }
  D.always?.(s, b, dt); if (b.mode === "dying") return;
  if (b.mode === "phase") { b.inv = 0.2; if (b.mt > 0.9 && once(b, 0.9)) { again(b, D.intro); s.emit("bossRoar", b); ring(s, b, 6); if (b.kind === "core") plates(s, b); if (p.hearts <= 1) s.dropItem("heart", b.x + cos(c.a) * 2, b.y + sin(c.a) * 2, b.z0 + 1); } if (b.mt > 1.8) { b.turn = 0; go(b, "rest"); } }
  else if (b.mode === "stun") { b.lift = max(0, b.lift - 8 * dt); if (b.mt > b.left) go(b, "rest"); }
  else if (b.mode === "rest") { if (b.anim !== "run") pose(b, "idle"); D.idle(s, b, dt, c); if (b.mt > D.rest[b.phase] / (s.hard ? 1.25 : 1)) { const l = D.phases[b.phase]; go(b, l[b.turn++ % l.length]); } }
  else if (D[b.mode](s, b, dt, c) && b.mode !== "stun") go(b, "rest");
  // What it left behind
  for (const r of b.rays) if (!r.warm) s.beamHit({ x: b.x + cos(r.a) * 0.6, y: b.y + sin(r.a) * 0.6, z: r.z, a: r.a, len: r.len, slope: 0 }, 0.16);
  b.strikes = b.strikes.filter((q) => { const was = q.t; q.t += dt; if (q.t >= 0) { if (was < 0 && !b.zapT) s.emit("zapFloor", q); if (abs(p.x - q.x) < q.half + 0.1 && abs(p.y - q.y) < q.half + 0.1 && p.z < b.z0 + 0.5) s.hurt(1, { x: p.x - q.x, y: p.y - q.y, kind: "zap" }); } return q.t < 0.22; });
  b.traps = b.traps.filter((q) => { q.t += dt; if (q.t > 0.7 && hypot(p.x - q.x, p.y - q.y) < 0.75 && p.z < q.z + 0.9) { s.blast(q.x, q.y, q.z + 0.4, 1.3, 0, { foe: true }); s.emit("fake", q); return false; } if (s.shots.some((z) => z.mine && hypot(z.x - q.x, z.y - q.y) < 0.6)) { s.blast(q.x, q.y, q.z + 0.4, 1.2, 4, {}); s.score(50, q.x, q.y, q.z + 1); return false; } if (q.t > 9) { s.emit("blink", q); return false; } return true; });
  if (!["stun", "phase"].includes(b.mode) && b.alpha > 0.6 && !b.high) for (const q of [b, ...b.clones]) if (hypot(p.x - q.x, p.y - q.y) < q.r * 0.8 + p.r && p.z < (q === b ? b.z : b.z0) + b.h * 0.8 && p.z + p.h > (q === b ? b.z : b.z0)) s.hurt(1, { x: p.x - q.x, y: p.y - q.y, kind: "touch" });
  if (b.mode === "stun" && c.d < b.r * 0.7 + p.r && p.z < b.z + b.h * 0.7) s.shove(p, cos(c.a) * 3 * dt, sin(c.a) * 3 * dt);
}

// ---------------------------------------------------------------- Looks
function draw(R, s, b, put, shadow, bolt) {
  if (b.mode === "gone") return; const t = s.t, name = b.sprite, face = (a) => { const d = faceOf(cos(a), sin(a)); return b.kind === "core" ? d >> 1 : d; }, j = b.mode === "dying" || b.mode === "morph" ? (Math.random() - 0.5) * 10 : 0, scale = b.mode === "morph" ? max(0.2, 1 - b.mt * 0.2) + sin(t * 30) * 0.05 : 1, angry = b.phase === 2 ? [1, 0.15, 0.25, 0.1 + sin(t * 9) * 0.08] : undefined;
  if (b.alpha > 0.1) shadow(s, b.x, b.y, b.z0 + 0.1, b.r * 1.25, 0.6);
  if (b.high) R.decal(11, b.x, b.y, b.z0 + 0.03, 1.9, 1.9, 1, 0.3, 0.4, 0.5);
  if (b.alpha > 0.02) put(name, b.anim, b.animT, b.x, b.y, b.z, { box: b.high || b.lift > 0.3 ? undefined : [b.r * 1.5, b.r * 1.5, b.h], bias: 0, ox: j, alpha: b.alpha < 1 ? b.alpha : undefined, scale, flash: b.flash > 0 ? [1, 1, 1, 0.7] : b.mode === "dying" && (t * 14) % 2 < 1 ? [1, 0.9, 0.7, 0.7] : angry, tint: b.shielded ? [0.7, 0.7, 0.95] : undefined }, face(b.a));
  for (const q of b.clones) put(name, q.anim, q.animT, q.x, q.y, q.z + (b.D.hover || 0), { alpha: 0.72 + sin(t * 17 + q.i) * 0.16, tint: [0.7, 1.2, 1.25], glow: 0.2 }, face(q.a));
  for (const q of b.plates || []) { shadow(s, q.x, q.y, q.z, 0.5); for (let i = 0; i < 9; i++) { const u = (i % 3) - 1, v = Math.floor(i / 3), X = q.x - sin(q.a) * u * 0.24, Y = q.y + cos(q.a) * u * 0.24, g = q.flash > 0 ? 2 : 0.8 + sin(t * 6 + i + q.i) * 0.2; R.pixel(X, Y, q.z + 0.15 + v * 0.34, 14, (i % 2 ? 1 : 0.35) * g, (i % 2 ? 0.25 : 0.85) * g, 0.85 * g, 1, i % 4 === 0); } R.beam(q.x, q.y, q.z + 0.5, b.x, b.y, b.z + 1, 1, 1, 0.3, 0.8, 0.35); }
  if (b.shielded) R.decal(12, b.x, b.y, b.z0 + 0.03, 2.3, 2.3, 1, 0.3, 0.8, 0.6);
  for (const r of b.rays) { const x = b.x + cos(r.a) * 0.5, y = b.y + sin(r.a) * 0.5, X = b.x + cos(r.a) * r.len, Y = b.y + sin(r.a) * r.len; R.beam(x, y, r.z, X, Y, r.z, r.warm ? ((t * 16) % 2 < 1 ? 1 : 2) : 7 + ((t * 30) | 0) % 2 * 2, ...r.c, r.warm ? 0.6 : 0.95); if (!r.warm) { R.beam(x, y, r.z, X, Y, r.z, 3, 1, 1, 1, 0.9); for (let i = 0; i < 9; i++) { const k = ((t * 1.6 + i / 9) % 1) * r.len; R.pixel(b.x + cos(r.a) * k, b.y + sin(r.a) * k, r.z + 0.1, i % 2 ? 6 : 4, ...r.c, 0.9); } } }
  for (const q of b.strikes) if (q.t >= 0) { const k = 1 - q.t / 0.22; R.decal(13, q.x, q.y, b.z0 + 0.03, q.half, q.half, q.c[0] * 1.6, q.c[1] * 1.6, q.c[2] * 1.6, k); for (let i = 0; i < 5; i++) R.pixel(q.x + (Math.random() - 0.5) * q.half * 2, q.y + (Math.random() - 0.5) * q.half * 2, b.z0 + Math.random() * 1.3 * k, 6, ...q.c, k); }
  for (const q of b.traps) { const g = (t * 5 + q.x) % 1.6 < 0.22; shadow(s, q.x, q.y, q.z + 0.2, 0.3); put(q.what, "idle", t, q.x + (g ? 0.06 : 0), q.y, q.z + 0.25 + sin(t * 2.6 + q.x) * 0.08, { glow: 0.4, tint: g ? [1.5, 0.3, 1.2] : undefined, alpha: q.t < 0.7 ? q.t : undefined }); if (g) for (let i = 0; i < 4; i++) R.pixel(q.x + Math.random() * 0.6 - 0.3, q.y + Math.random() * 0.6 - 0.3, q.z + Math.random() * 0.8, 7, 1, 0.2, 0.8, 0.9); }
  for (const q of b.towers || []) { const c = q.on > 0 ? [0.4, 1, 0.6] : [0.5, 0.5, 0.6]; R.decal(12, q.x, q.y, b.z0 + 0.03, 0.7 + (q.on > 0 ? sin(t * 8) * 0.1 : 0), 0.7, ...c, 0.8); if (q.on > 0) { R.glow(q.x, q.y, q.z + 1.4, 70, 0.4, 1, 0.6, 0.35); R.decal(12, q.x, q.y, b.z0 + 0.03, 4.3, 4.3, 0.4, 1, 0.6, 0.22); if (Math.random() < 0.3) bolt(q.x, q.y, q.z + 1.4, q.x + Math.random() - 0.5, q.y + Math.random() - 0.5, q.z + 0.4, [0.5, 1, 0.7], 2); } }
  if (b.shock > 0 && b.shocker) for (let i = 0; i < 3; i++) bolt(b.shocker.x, b.shocker.y, b.shocker.z + 1.4, b.x, b.y, b.z + 1, [0.5, 1, 0.7], 4);
  if (b.mode === "stun") for (let i = 0; i < 4; i++) { const a = t * 4 + (i / 4) * TAU; R.pixel(b.x + cos(a) * 0.7, b.y + sin(a) * 0.7, b.z + b.h + 0.3, 6, 1, 0.95, 0.4, 1); }
}
