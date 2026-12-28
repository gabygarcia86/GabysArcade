/*
 * How every enemy thinks. Each has a "mode" with its own clock (f.mt). Before anything dangerous it
 * stops, blinks and shows where it will strike, so a careful player always has time to move.
 * f: { type, x, y, z, a: the way it looks, mode, mt, anim, home, ... }   c: where the player is.
 */
import { FOES } from "./data.js";
import { angleTo, aimed, enemyShot, lob } from "./shots.js";
const PI = Math.PI, cos = Math.cos, sin = Math.sin;
let id = 0;
export function createFoe(type, x, y, z, o = {}) { const d = FOES[type]; return { id: ++id, type, d, x, y, z: z + (d.fly || 0), vx: 0, vy: 0, vz: 0, r: d.r, h: d.h, hp: (o.hp || d.hp) * (o.tough || 1), max: (o.hp || d.hp) * (o.tough || 1), a: o.a ?? 0.8, mode: "idle", mt: 0, anim: "move", animT: 0, home: { x, y, z }, ground: !d.fly, fly: !!d.fly, base: z, flash: 0, inv: 0, kx: 0, ky: 0, wx: 0, wy: 0, t: 0, range: o.range ?? 6, stay: o.stay, path: o.path, scale: 1, alpha: 1, lift: 0, tough: o.tough, ...(o.guard && { guard: o.guard }) }; }
const go = (f, mode, anim) => { f.mode = mode; f.mt = 0; f.anim = anim || "move"; f.animT = 0; f.did = 0; };
const stop = (f) => { f.wx = f.wy = 0; };
const turn = (f, a, rate, dt) => { const d = angleTo(f.a, a); f.a += Math.max(-rate * dt, Math.min(rate * dt, d)); };
// Walk toward an angle, but never off a ledge or into danger
function walk(s, f, a, v) {
  if (f.stay) { stop(f); return false; }
  for (const k of [0, 0.8, -0.8, 1.5, -1.5]) { const X = f.x + cos(a + k) * (f.r + 0.4), Y = f.y + sin(a + k) * (f.r + 0.4), g = s.world.floor(X, Y, f.z + 0.6, 0.12); if (g < f.z - 0.6 || s.danger(X, Y, g)) continue; if (s.world.hits(X, Y, f.z + 0.55, f.z + f.h, 0.2)) continue; f.wx = cos(a + k) * v; f.wy = sin(a + k) * v; return true; }
  stop(f); return false;
}
function patrol(s, f, dt, v = f.d.speed * 0.45) {
  if (f.path) { const q = f.path[(f.leg || 0) % f.path.length], X = f.home.x + q[0], Y = f.home.y + q[1]; const d = Math.hypot(X - f.x, Y - f.y); if (d < 0.25) f.leg = (f.leg || 0) + 1; f.a = Math.atan2(Y - f.y, X - f.x); return walk(s, f, f.a, v); }
  if (!(f.wait > 0)) { f.wait = 0.8 + s.rand() * 1.6; const far = Math.hypot(f.x - f.home.x, f.y - f.home.y); f.want = far > 2.2 ? Math.atan2(f.home.y - f.y, f.home.x - f.x) : s.rand() * 6.28; f.idle = s.rand() < 0.35; }
  f.wait -= dt; if (f.idle) return stop(f); turn(f, f.want, 6, dt); if (!walk(s, f, f.want, v)) f.wait = 0;
}
const chase = (s, f, c, dt, v = f.d.speed) => { turn(f, c.a, 9, dt); return walk(s, f, c.a, v); };
// Flyers keep their height above the ground, or above the player
function hover(s, f, dt, over = f.d.fly) { const g = s.world.floor(f.x, f.y, f.z + 0.5, 0.2), z = Math.max(g > -1 ? g : f.base, f.base - 1) + over + sin(f.t * 3 + f.id) * 0.12; f.vz = Math.max(-4, Math.min(4, (z - f.z) * 4)); }
const flyTo = (f, X, Y, v) => { const d = Math.hypot(X - f.x, Y - f.y); if (d < 0.1) return stop(f); f.wx = ((X - f.x) / d) * v; f.wy = ((Y - f.y) / d) * v; };
const warn = (s, f) => s.emit("warn", f);
const mark = (s, kind, x, y, z, r, life, o) => s.marks.push({ kind, x, y, z, rx: r, ry: r, t: 0, life, c: [1, 0.25, 0.3], ...o });

const AI = {
  // Nibbles: runs over, crouches, jumps at you
  byte_bug(s, f, dt, c) {
    if (f.mode === "idle") { patrol(s, f, dt); if (c.sees) { go(f, "chase"); s.emit("spot", f); } }
    else if (f.mode === "chase") { chase(s, f, c, dt); if (!c.near) go(f, "idle"); else if (c.d < 1.9 && c.lvl && f.mt > 0.5) { go(f, "crouch", "attack"); warn(s, f); } }
    else if (f.mode === "crouch") { stop(f); turn(f, c.a, 5, dt); if (f.mt > 0.38) { go(f, "leap", "attack"); f.vz = 4.6; f.ground = false; f.kx = cos(f.a) * 5; f.ky = sin(f.a) * 5; } }
    else if (f.mode === "leap") { f.wx = cos(f.a) * 5; f.wy = sin(f.a) * 5; if (f.ground && f.mt > 0.15) go(f, "rest"); }
    else { stop(f); if (f.mt > 0.7) go(f, "chase"); }
  },
  // Blinks out and hops to a spot beside you
  dead_pixel(s, f, dt, c) {
    f.alpha = f.mode === "gone" ? 0 : f.mode === "fade" ? 1 - f.mt / 0.35 : 1;
    if (f.mode === "idle") { patrol(s, f, dt); if (c.sees) go(f, "chase"); }
    else if (f.mode === "chase") { chase(s, f, c, dt, f.ground ? 0 : 2.6); if (f.ground && f.mt > (f.hops || 0) * 0.55 + 0.2) { f.hops = (f.hops || 0) + 1; f.vz = 4.4; f.ground = false; if (f.hops > 3) { f.hops = 0; go(f, "fade", "attack"); } } if (!c.near) go(f, "idle"); }
    else if (f.mode === "fade") { stop(f); if (f.mt > 0.35) { go(f, "gone"); f.inv = 0.8; for (let i = 0; i < 8; i++) { const a = s.rand() * 6.28, X = s.p.x + cos(a) * 1.9, Y = s.p.y + sin(a) * 1.9, g = s.world.floor(X, Y, s.p.z + 1, 0.3); if (g > s.p.z - 1 && !s.world.hits(X, Y, g + 0.05, g + 1, 0.3) && !s.danger(X, Y, g)) { f.nx = X; f.ny = Y; f.nz = g; mark(s, 12, X, Y, g, 0.5, 0.75, { c: [0.6, 0.9, 1] }); break; } } } }
    else if (f.mode === "gone") { stop(f); if (f.mt > 0.75) { if (f.nx) { f.x = f.nx; f.y = f.ny; f.z = f.nz; f.nx = 0; } s.emit("blink", f); go(f, "chase"); f.a = c.a; } }
  },
  // Circles above, then dives through the place where you were
  fan_bat(s, f, dt, c) {
    if (f.mode === "idle") { hover(s, f, dt); flyTo(f, f.home.x + cos(f.t * 0.9 + f.id) * 1.6, f.home.y + sin(f.t * 0.9 + f.id) * 1.6, 1.6); f.a = Math.atan2(f.wy, f.wx); if (c.sees) { go(f, "circle"); s.emit("spot", f); } }
    else if (f.mode === "circle") { hover(s, f, dt, f.d.fly + 0.2); const a = f.t * 1.3 + f.id; flyTo(f, s.p.x + cos(a) * 2.6, s.p.y + sin(a) * 2.6, 3.4); f.a = c.a; if (f.mt > 1.7 && c.d < 4) { go(f, "aim", "attack"); warn(s, f); } if (!c.near) go(f, "idle"); }
    else if (f.mode === "aim") { stop(f); f.vz = 0.9; f.a = c.a; if (f.mt > 0.5) { go(f, "dive", "attack"); const T = Math.max(0.28, c.d / 8); f.dx = (s.p.x - f.x) / T; f.dy = (s.p.y - f.y) / T; f.dz = (s.p.z + 0.2 - f.z) / T; f.T = T; } }
    else if (f.mode === "dive") { f.wx = f.dx; f.wy = f.dy; f.vz = f.mt < f.T ? f.dz : 5; if (f.mt > f.T + 0.35) go(f, "circle"); }
  },
  // Stands still, draws a thin line, then fires a real beam along it
  ray_tracer(s, f, dt, c) {
    stop(f);
    if (f.mode === "idle") { f.a += dt * 0.7; if (c.sees) go(f, "aim"); }
    else if (f.mode === "aim") { turn(f, c.a, 3.2, dt); const z = f.z + 0.75; f.line = { x: f.x, y: f.y, z, a: f.a, slope: (s.p.z + 0.5 - z) / Math.max(1, c.d), len: 9, w: 1, warm: true }; if (f.mt > 1 && Math.abs(angleTo(f.a, c.a)) < 0.1) { go(f, "lock", "attack"); warn(s, f); } if (!c.near) { f.line = null; go(f, "idle"); } }
    else if (f.mode === "lock") { f.line.w = f.mt * 20 % 2 < 1 ? 1 : 3; if (f.mt > 0.45) { go(f, "fire", "attack"); s.emit("beam", f); } }
    else if (f.mode === "fire") { f.line.w = 6; f.line.warm = false; s.beamHit(f.line, 0.28); if (f.mt > 0.28) { f.line = null; go(f, "rest"); } }
    else { turn(f, c.a, 1.5, dt); if (f.mt > 1.1) go(f, "idle"); }
  },
  // Keeps its distance, hops and spits
  virus(s, f, dt, c) {
    if (f.mode === "idle") { patrol(s, f, dt); if (c.sees) { go(f, "dance"); s.emit("spot", f); } }
    else if (f.mode === "dance") { turn(f, c.a, 8, dt); const a = c.d > 4.5 ? c.a : c.d < 2.6 ? c.a + PI : c.a + (f.id % 2 ? 1.5 : -1.5); walk(s, f, a, f.d.speed); if (f.ground && f.mt % 0.5 < dt) { f.vz = 2.4; f.ground = false; } if (f.mt > 1.3) { go(f, "spit", "attack"); warn(s, f); } if (!c.near) go(f, "idle"); }
    else if (f.mode === "spit") { stop(f); f.a = c.a; if (f.mt > 0.42 && !f.did) { f.did = 1; for (const t of s.hard ? [-0.25, 0, 0.25] : [0]) aimed(s, f, 5.6, "shot_orb_pink", { turn: t }); s.emit("spit", f); } if (f.mt > 0.7) go(f, "dance"); }
  },
  // Slow, but leaves a slippery trail and splits in two
  leak_blob(s, f, dt, c) {
    if (c.sees) chase(s, f, c, dt); else patrol(s, f, dt);
    f.drip = (f.drip || 0) + dt; if (f.drip > 0.7 && f.ground) { f.drip = 0; s.puddle(f.x, f.y, f.z, 0.55, 3.2, "slow", [0.6, 0.95, 0.15]); }
    f.anim = c.d < 1.4 ? "attack" : "move";
  },
  // Shakes, then throws a round of tinned "offers"
  spam_can(s, f, dt, c) {
    if (f.mode === "idle") { patrol(s, f, dt); if (c.sees) go(f, "walk"); }
    else if (f.mode === "walk") { if (c.d > 3) chase(s, f, c, dt); else { stop(f); f.a = c.a; } if (f.mt > 1.2) { go(f, "throw", "attack"); warn(s, f); } if (!c.near) go(f, "idle"); }
    else if (f.mode === "throw") { stop(f); f.a = c.a; f.lift = f.mt < 0.45 ? Math.abs(sin(f.mt * 40)) * 0.06 : 0; if (f.mt > 0.45 && f.did < 3 && f.mt > 0.45 + f.did * 0.17) { const q = f.did++, a = q * 2.1 + s.rand(); const X = s.p.x + (q ? cos(a) * 1.3 : 0), Y = s.p.y + (q ? sin(a) * 1.3 : 0); s.bomb(f.x, f.y, f.z + 0.9, X, Y, 0.85, "shot_spam", 0.8); s.emit("throw", f); } if (f.mt > 1.3) go(f, "walk"); }
  },
  // Flies over you and drops letters
  junk_mail(s, f, dt, c) {
    hover(s, f, dt);
    if (f.mode === "idle") { flyTo(f, f.home.x + sin(f.t * 0.8 + f.id) * 2, f.home.y + cos(f.t * 0.8 + f.id) * 2, 1.7); f.a = Math.atan2(f.wy, f.wx); if (c.sees) go(f, "hunt"); }
    else { const k = f.t * 0.9 + f.id * 2; flyTo(f, s.p.x + cos(k) * 1.8, s.p.y + sin(k) * 1.8, f.d.speed); f.a = c.a; if (f.mt > 1.9) { f.mt = 0; f.anim = "attack"; f.animT = 0; aimed(s, f, 4.6, "shot_mail", { r: 0.24 }); s.emit("throw", f); } if (f.mt > 0.4) f.anim = "move"; if (!c.near) go(f, "idle"); }
  },
  // A window that stops shots from the front. It opens to slam down, and then it can be hit
  popup(s, f, dt, c) {
    f.block = f.mode !== "slam" && f.mode !== "rest" ? 1.1 : 0;
    if (f.mode === "idle") { patrol(s, f, dt); if (c.sees) { go(f, "chase"); s.emit("popup", f); } }
    else if (f.mode === "chase") { turn(f, c.a, 2.6, dt); walk(s, f, c.a, f.d.speed); if (c.d < 1.7 && c.lvl && f.mt > 0.6) { go(f, "wind", "attack"); warn(s, f); mark(s, 13, f.x + cos(c.a) * 1.1, f.y + sin(c.a) * 1.1, f.z, 0.75, 0.6); f.sx = f.x + cos(c.a) * 1.1; f.sy = f.y + sin(c.a) * 1.1; f.a = c.a; } if (!c.near) go(f, "idle"); }
    else if (f.mode === "wind") { stop(f); f.lift = Math.min(0.5, f.mt); if (f.mt > 0.6) { f.lift = 0; go(f, "slam", "attack"); s.area(f.sx, f.sy, f.z, 0.95, 1); s.emit("thud", { x: f.sx, y: f.sy, z: f.z }); } }
    else if (f.mode === "slam") { stop(f); if (f.mt > 0.35) go(f, "rest"); }
    else { stop(f); f.lift = 0; if (f.mt > 1.1) go(f, "chase"); }
  },
  // Quick, spins webs, pounces from far
  web_crawler(s, f, dt, c) {
    if (f.mode === "idle") { patrol(s, f, dt); if (c.sees) { go(f, "stalk"); s.emit("spot", f); } }
    else if (f.mode === "stalk") { turn(f, c.a, 10, dt); walk(s, f, c.a + (f.id % 2 ? 0.9 : -0.9) * (c.d < 3.5 ? 1.5 : 0.4), f.d.speed); if (f.mt > 1.1) { if (c.d < 4 && s.rand() < 0.6) { go(f, "crouch", "attack"); warn(s, f); } else go(f, "web", "attack"); } if (!c.near) go(f, "idle"); }
    else if (f.mode === "web") { stop(f); f.a = c.a; if (f.mt > 0.3 && !f.did) { f.did = 1; const X = s.p.x + s.p.vx * 0.4, Y = s.p.y + s.p.vy * 0.4; lob(s, f.x, f.y, f.z + 0.5, X, Y, s.p.z, 0.7, "shot_orb", { damage: 0, calm: true, land: (S, q) => S.puddle(q.x, q.y, S.world.floor(q.x, q.y, q.z + 0.4, 0.2), 0.8, 4, "web", [0.85, 0.9, 1]) }); s.emit("spit", f); } if (f.mt > 0.6) go(f, "stalk"); }
    else if (f.mode === "crouch") { stop(f); turn(f, c.a, 6, dt); if (f.mt > 0.4) { go(f, "leap", "attack"); f.v = Math.min(8, c.d * 2); f.vz = 5; f.ground = false; } }
    else if (f.mode === "leap") { f.wx = cos(f.a) * f.v; f.wy = sin(f.a) * f.v; if (f.ground && f.mt > 0.15) go(f, "rest"); }
    else { stop(f); if (f.mt > 0.6) go(f, "stalk"); }
  },
  // Heats up and charges, leaving fire. Shots do little while it glows
  heat_sinker(s, f, dt, c) {
    f.hot = f.mode === "charge" || f.mode === "wind"; f.armor = f.mode === "charge" ? 0.4 : 1;
    if (f.mode === "idle") { patrol(s, f, dt); if (c.sees) go(f, "walk"); }
    else if (f.mode === "walk") { chase(s, f, c, dt); if (f.mt > 1 && c.d < 5.5 && c.lvl) { go(f, "wind", "attack"); warn(s, f); } if (!c.near) go(f, "idle"); }
    else if (f.mode === "wind") { stop(f); if (f.mt < 0.45) f.a = c.a; f.lift = Math.abs(sin(f.mt * 45)) * 0.05; if (f.mt > 0.75) { go(f, "charge", "attack"); s.emit("charge", f); } }
    else if (f.mode === "charge") { const ok = walk(s, f, f.a, 7.5); f.drip = (f.drip || 0) + dt; if (f.drip > 0.14) { f.drip = 0; s.puddle(f.x, f.y, f.z, 0.4, 1.7, "fire", [1, 0.45, 0.1]); } if (!ok || f.mt > 0.85) go(f, "rest"); }
    else { stop(f); if (f.mt > 1.3) go(f, "walk"); }
  },
  // Follows its path and sparks: wait until it stops crackling
  spark(s, f, dt, c) {
    hover(s, f, dt);
    if (f.path) { const q = f.path[(f.leg || 0) % f.path.length], X = f.home.x + q[0], Y = f.home.y + q[1]; if (Math.hypot(X - f.x, Y - f.y) < 0.2) f.leg = (f.leg || 0) + 1; flyTo(f, X, Y, f.d.speed); } else if (c.sees) flyTo(f, s.p.x, s.p.y, f.mode === "zap" ? 0 : 1.9); else flyTo(f, f.home.x + sin(f.t + f.id) * 2, f.home.y + cos(f.t * 1.3 + f.id) * 2, 2);
    if (f.mode === "zap") { if (f.mt > 0.45 && !f.did) { f.did = 1; s.ring(f.x, f.y, f.z - 0.3, 1.9, 5, [1, 0.95, 0.3], 1); s.emit("zap", f); } if (f.mt > 0.8) go(f, "idle"); } else { f.mode = "idle"; if (f.mt > 1.6 && c.d < 2.6) { go(f, "zap", "attack"); warn(s, f); mark(s, 11, f.x, f.y, f.z - 0.35, 1.9, 0.45, { c: [1, 0.9, 0.2] }); } }
  },
  // Dashes in a zigzag, then a quick burst
  overclocker(s, f, dt, c) {
    if (f.mode === "idle") { patrol(s, f, dt); if (c.sees) { go(f, "wind", "attack"); s.emit("spot", f); } }
    else if (f.mode === "wind") { stop(f); f.a = c.a; f.lift = Math.abs(sin(f.mt * 60)) * 0.05; if (f.mt > 0.35) { go(f, "zip"); f.zig = (f.zig || 0) + 1; f.want = c.a + (f.zig % 2 ? 0.75 : -0.75) * (c.d < 2.5 ? 2.2 : 1); s.emit("whoosh", f); } }
    else if (f.mode === "zip") { f.a = f.want; walk(s, f, f.want, 9); if (f.mt > 0.26) go(f, f.zig % 3 ? "wind" : "burst", "attack"); }
    else if (f.mode === "burst") { stop(f); turn(f, c.a, 6, dt); if (f.mt > 0.35 + f.did * 0.12 && f.did < 5) { f.did++; aimed(s, f, 7.5, "shot_bolt", { turn: (s.rand() - 0.5) * 0.3 }); s.emit("zap", f); } if (f.mt > 1.6) go(f, c.near ? "wind" : "idle", "attack"); }
  },
  // Holds a shield: go around it, or wait until it fires
  rogue_av(s, f, dt, c) {
    f.block = f.mode === "fire" ? 0 : 1.15;
    if (f.mode === "idle") { patrol(s, f, dt); if (c.sees) { go(f, "march"); s.emit("spot", f); } }
    else if (f.mode === "march") { turn(f, c.a, 1.9, dt); walk(s, f, f.a, c.d > 2.2 ? f.d.speed : 0); if (f.mt > 1.8) { go(f, "fire", "attack"); warn(s, f); } if (!c.near) go(f, "idle"); }
    else if (f.mode === "fire") { stop(f); if (f.mt < 0.5) turn(f, c.a, 3, dt); if (f.mt > 0.6 + f.did * 0.22 && f.did < 3) { f.did++; aimed(s, f, 7, "shot_orb", { turn: 0 }); s.emit("spit", f); } if (f.mt > 1.9) go(f, "march"); }
  },
  // Throws its hook. Caught? Then it reels you in
  phisher(s, f, dt, c) {
    if (f.mode === "idle") { patrol(s, f, dt); if (c.sees) go(f, "walk"); }
    else if (f.mode === "walk") { if (c.d > 4) chase(s, f, c, dt); else if (c.d < 2.2) walk(s, f, c.a + PI, f.d.speed); else { stop(f); f.a = c.a; } if (f.mt > 1.4 && c.d < 6.5) { go(f, "cast", "attack"); warn(s, f); } if (!c.near) go(f, "idle"); }
    else if (f.mode === "cast") { stop(f); if (f.mt < 0.4) f.a = c.a; if (f.mt > 0.55 && !f.did) { f.did = 1; f.hook = aimed(s, f, 9, "shot_cog", { damage: 0.5, life: 0.75, r: 0.26, kind: "hook", owner: f, through: true }); s.emit("whoosh", f); } if (f.pull > 0) { f.pull -= dt; const p = s.p, d = Math.hypot(f.x - p.x, f.y - p.y); if (d > 1) { p.vx = ((f.x - p.x) / d) * 7; p.vy = ((f.y - p.y) / d) * 7; p.stun = 0.1; } } if (f.mt > 1.5) { f.hook = null; f.pull = 0; go(f, "walk"); } }
  },
  // Dives into the floor and comes up under you: watch the shaking ring
  usb_worm(s, f, dt, c) {
    f.alpha = f.mode === "under" || f.mode === "rise" ? 0 : 1; f.sunk = f.mode === "dive" ? Math.min(1, f.mt / 0.35) : 0;
    if (f.mode === "idle") { patrol(s, f, dt); if (c.sees) go(f, "dive", "attack"); }
    else if (f.mode === "dive") { stop(f); if (f.mt > 0.35) { go(f, "under"); s.emit("dig", f); } }
    else if (f.mode === "under") { f.inv = 0.1; walk(s, f, c.a, c.d > 0.3 ? 4.2 : 0); f.drip = (f.drip || 0) + dt; if (f.drip > 0.12) { f.drip = 0; s.emit("dust", f); } if ((c.d < 0.5 && f.mt > 0.6) || f.mt > 2.2) { go(f, "rise"); mark(s, 11, f.x, f.y, f.z, 0.85, 0.5); warn(s, f); } }
    else if (f.mode === "rise") { stop(f); f.inv = 0.1; if (f.mt > 0.5) { f.inv = 0; go(f, "bite", "attack"); s.area(f.x, f.y, f.z, 0.95, 1); s.emit("dig", f); f.vz = 3.5; f.ground = false; } }
    else if (f.mode === "bite") { stop(f); if (f.mt > 0.25 && !f.did && f.ground) { f.did = 1; f.a = c.a; if (c.d > 1.5) { aimed(s, f, 6, "shot_bolt"); s.emit("zap", f); } } if (f.mt > 1.7) go(f, c.near ? "dive" : "idle", "attack"); }
  },
  // Gallops. When it breaks, something is still inside
  trojan_minion(s, f, dt, c) {
    if (f.mode === "idle") { patrol(s, f, dt); if (c.sees) go(f, "turn"); }
    else if (f.mode === "turn") { stop(f); turn(f, c.a, 4, dt); f.lift = Math.abs(sin(f.mt * 16)) * 0.1; if (f.mt > 0.7) { go(f, "run", "attack"); s.emit("neigh", f); } if (!c.near) go(f, "idle"); }
    else if (f.mode === "run") { turn(f, c.a, 0.9, dt); const ok = walk(s, f, f.a, 6.2); if (!ok || f.mt > 1.25) go(f, "rest"); }
    else { stop(f); if (f.mt > 0.9) go(f, "turn"); }
  },
  // Big and slow. Its stomp sends a wave along the floor: jump over it
  wall_breaker(s, f, dt, c) {
    f.armor = 1; f.heavy = true;
    if (f.mode === "idle") { patrol(s, f, dt); if (c.sees) { go(f, "walk"); s.emit("roar", f); } }
    else if (f.mode === "walk") { chase(s, f, c, dt); if (f.mt > 1.5 && c.d < 4.5) { go(f, "wind", "attack"); warn(s, f); } if (!c.near) go(f, "idle"); }
    else if (f.mode === "wind") { stop(f); f.lift = Math.min(0.35, f.mt * 0.6); if (f.mt > 0.7) { f.lift = 0; go(f, "pound", "attack"); s.area(f.x, f.y, f.z, 1.2, 1); s.ring(f.x, f.y, f.z, 5.5, 5.5, [1, 0.5, 0.25], 1); s.emit("stomp", f); } }
    else { stop(f); if (f.mt > 1.1) go(f, "walk"); }
  },
  // Its padlock shots lock your weapon until they wear off
  ransomware(s, f, dt, c) {
    f.heavy = true;
    if (f.mode === "idle") { patrol(s, f, dt); if (c.sees) { go(f, "walk"); s.emit("roar", f); } }
    else if (f.mode === "walk") { turn(f, c.a, 7, dt); walk(s, f, c.d > 5 ? c.a : c.a + (f.id % 2 ? 1.4 : -1.4), f.d.speed); if (f.mt > 1.4) { go(f, s.rand() < 0.5 ? "lock" : "fan", "attack"); warn(s, f); } if (!c.near) go(f, "idle"); }
    else if (f.mode === "lock") { stop(f); f.a = c.a; if (f.mt > 0.5 && !f.did) { f.did = 1; aimed(s, f, 5.5, "shot_orb", { kind: "lock", home: 1.6, r: 0.28, life: 2.4 }); s.emit("spit", f); } if (f.mt > 1) go(f, "walk"); }
    else if (f.mode === "fan") { stop(f); f.a = c.a; if (f.mt > 0.55 && !f.did) { f.did = 1; for (let k = -2; k <= 2; k++) aimed(s, f, 5.8, "shot_binary", { turn: k * 0.3 }); s.emit("spit", f); } if (f.mt > 1.1) go(f, "walk"); }
  },
  // Looks like a harmless file until you come close
  corrupt_file(s, f, dt, c) {
    if (f.mode === "idle") { stop(f); f.anim = "idle"; f.hidden = true; if (c.sees || f.flash > 0) { f.hidden = false; go(f, "wake", "attack"); f.vz = 4; f.ground = false; s.emit("popup", f); } }
    else if (f.mode === "wake") { stop(f); f.a = c.a; if (f.mt > 0.45) go(f, "chase"); }
    else if (f.mode === "chase") { chase(s, f, c, dt); if (c.d < 2 && f.mt > 0.7 && c.lvl) { go(f, "crouch", "attack"); warn(s, f); } }
    else if (f.mode === "crouch") { stop(f); f.a = c.a; if (f.mt > 0.32) { go(f, "leap", "attack"); f.vz = 4.8; f.ground = false; } }
    else if (f.mode === "leap") { f.wx = cos(f.a) * 6; f.wy = sin(f.a) * 6; if (f.ground && f.mt > 0.15) go(f, "rest"); }
    else { stop(f); if (f.mt > 0.55) go(f, "chase"); }
  },
  // Skips from place to place and shoots from each one
  glitch(s, f, dt, c) {
    f.alpha = f.mode === "skip" ? (f.mt * 30 % 2 < 1 ? 0.3 : 0.9) : 1; f.jitter = f.mode === "skip" || f.flash > 0;
    if (f.mode === "idle") { patrol(s, f, dt); if (c.sees) go(f, "aim", "attack"); }
    else if (f.mode === "aim") { stop(f); f.a = c.a; if (f.mt > 0.5 && !f.did) { f.did = 1; for (const k of [0, 1, 2, 3]) aimed(s, f, 5, "shot_binary", { turn: (k - 1.5) * 0.42 }); s.emit("spit", f); } if (f.mt > 0.95) go(f, c.near ? "skip" : "idle"); }
    else if (f.mode === "skip") { stop(f); f.inv = 0.05; if (f.mt > 0.35) { for (let i = 0; i < 10; i++) { const a = s.rand() * 6.28, R = 2.4 + s.rand() * 2, X = s.p.x + cos(a) * R, Y = s.p.y + sin(a) * R, g = s.world.floor(X, Y, s.p.z + 1.2, 0.3); if (g > s.p.z - 1.6 && !s.world.hits(X, Y, g + 0.05, g + 1, 0.35) && !s.danger(X, Y, g)) { s.emit("blink", f); f.x = X; f.y = Y; f.z = g; break; } } s.emit("blink", f); f.a = c.a; go(f, "aim", "attack"); } }
  },
  // Its cursor follows you and stops. Then the space it points at is gone
  null_pointer(s, f, dt, c) {
    hover(s, f, dt); const p = s.p;
    if (f.mode === "idle") { flyTo(f, f.home.x + cos(f.t) * 1.5, f.home.y + sin(f.t) * 1.5, 1.6); f.a = Math.atan2(f.wy, f.wx); if (c.sees) go(f, "aim"); }
    else if (f.mode === "aim") { flyTo(f, p.x + cos(f.t * 0.7 + f.id) * 3, p.y + sin(f.t * 0.7 + f.id) * 3, f.d.speed); f.a = c.a; if (f.mt > 1.3) { go(f, "point", "attack"); const g = Math.max(s.world.floor(p.x, p.y, p.z + 0.2, 0.1), p.z - 1.5); f.px = p.x; f.py = p.y; f.pz = g; mark(s, 11, p.x, p.y, g, 1.05, 0.75, { c: [0.8, 0.3, 1] }); warn(s, f); } if (!c.near) go(f, "idle"); }
    else { stop(f); f.a = Math.atan2(f.py - f.y, f.px - f.x); if (f.mt > 0.75 && !f.did) { f.did = 1; f.line = { x: f.x, y: f.y, z: f.z + 0.4, X: f.px, Y: f.py, Z: f.pz, w: 5, c: [0.8, 0.35, 1] }; s.area(f.px, f.py, f.pz, 1.05, 1); s.emit("beam", f); } if (f.mt > 0.9) f.line = null; if (f.mt > 1.3) go(f, "aim"); }
  },
  // Runs at you with a lit fuse
  broken_exe(s, f, dt, c) {
    if (f.mode === "idle") { patrol(s, f, dt); if (c.sees) { go(f, "run"); s.emit("spot", f); } }
    else if (f.mode === "run") { chase(s, f, c, dt); if (c.d < 1.4 && Math.abs(c.dz) < 1.2) { go(f, "fuse", "attack"); warn(s, f); mark(s, 11, f.x, f.y, f.z, 1.5, 0.7); } if (!c.near) go(f, "idle"); }
    else { stop(f); f.flash = f.mt * 16 % 2 < 1 ? 0.05 : 0; f.scale = 1 + f.mt * 0.25; if (f.mt > 0.7) { s.killFoe(f, true); s.blast(f.x, f.y, f.z + 0.4, 1.5, 0, { foe: true }); } }
  },
};
export function stepFoe(s, f, dt) {
  const p = s.p, dx = p.x - f.x, dy = p.y - f.y, dz = p.z - f.z, d = Math.hypot(dx, dy);
  f.t += dt; f.mt += dt; f.animT += dt; if (f.flash > 0) f.flash -= dt; if (f.inv > 0) f.inv -= dt;
  if (f.stunned > 0) { f.stunned -= dt; f.wx = f.wy = 0; }
  else {
    const see = f.d.see * (f.mode === "idle" ? 1 : 1.7), sees = !p.dead && !p.away && d < see && Math.abs(dz) < (f.fly ? 5 : 2.4);
    // Awake enemies lose interest when you're far away; sight needs a free line only at the start
    const c = { d, dx, dy, dz, a: Math.atan2(dy, dx), near: sees, lvl: Math.abs(dz) < 0.9, sees: sees && (f.mode !== "idle" || s.world.clear(f.x, f.y, f.z + f.h * 0.7, p.x, p.y, p.z + 0.8)) };
    AI[f.type](s, f, dt, c);
  }
  const k = Math.min(1, dt * (f.fly ? 6 : 12)); f.vx += (f.wx - f.vx) * k; f.vy += (f.wy - f.vy) * k;
  f.kx *= Math.exp(-dt * 7); f.ky *= Math.exp(-dt * 7);
  const vx = f.vx, vy = f.vy; f.vx += f.kx; f.vy += f.ky;
  if (!f.fly) { f.vz = Math.max(-14, f.vz - 23 * dt); if (f.ground && (Math.abs(f.kx) + Math.abs(f.ky) > 0.5)) { const X = f.x + f.vx * dt * 3, Y = f.y + f.vy * dt * 3; if (s.world.floor(X, Y, f.z + 0.5, 0.1) < f.z - 0.7) { f.vx = f.vy = 0; f.kx = f.ky = 0; } } }
  s.world.move(f, dt); f.vx = vx; f.vy = vy;
  if (f.z < -3) { f.fell = true; s.killFoe(f, true); return; }
  // Touching hurts, but only when the bodies really overlap
  if (!p.dead && f.inv <= 0 && !f.hidden && f.alpha > 0.5 && d < f.r + p.r - 0.06 && p.z < f.z + f.h * 0.8 && p.z + p.h * 0.8 > f.z) {
    if (p.vz < -1 && p.z > f.z + f.h * 0.35 && !f.hot) { s.hurtFoe(f, 1.5, { x: 0, y: 0, stomp: true }); p.vz = 6.2; p.ground = false; p.cutable = false; p.jumps = 0; s.emit("stompFoe", f); }
    else if (p.dash > 0) { if (!(f.inv > 0)) { s.hurtFoe(f, 2, { x: p.dx * 5, y: p.dy * 5 }); f.inv = 0.3; } }
    else s.hurt(f.d.dmg, { x: dx, y: dy, kind: f.hot ? "heat" : f.type === "spark" ? "zap" : "touch" });
  }
}
