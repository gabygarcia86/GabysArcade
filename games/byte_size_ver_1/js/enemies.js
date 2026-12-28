/*
 * The 34 enemies. Each has one small function that decides what it does this frame; walking,
 * falling, gravity, being hit and dying are shared. Numbers live in data.js.
 * Many also stop, charge up and shoot (casting and FIRE below, times in CASTS in data.js).
 *   e: { kind, x, y, w, h, vx, vy, hp, face, t, s (state), st (frames in state), anim, at }
 */
import { T, moveX, moveY, overlap } from "./physics.js";
import { ENEMIES, CASTS, CAST } from "./data.js";

const sgn = Math.sign, abs = Math.abs, hyp = Math.hypot;

export function spawnEnemy(stage, kind, cx, floorY, more = {}) {
  const d = ENEMIES[kind];
  if (d.group && !more.single) return Array.from({ length: d.group }, (_, k) => spawnEnemy(stage, kind, cx + (k % 2 ? 14 : -14) * ((k >> 1) + 0.5), floorY - k * 7, { ...more, single: true }));
  const hp = d.hp * (1 + 0.16 * ((stage.level.world || 1) - 1));
  const e = { kind, x: cx - d.w / 2, y: floorY - d.h, w: d.w, h: d.h, vx: 0, vy: 0, hp, max: hp, face: -1, dir: -1, t: Math.floor(stage.rand() * 60), s: "a", st: 0, anim: "idle", at: 0, flash: 0, hurtT: 0, appear: 0, home: { x: cx, y: floorY - d.h }, casting: 0, rest: 30 + stage.rand() * 80, ...more };
  stage.enemies.push(e);
  return e;
}
const go = (e, s) => { e.s = s; e.st = 0; };
const set = (e, a) => { if (e.anim !== a) { e.anim = a; e.at = 0; } };
const cx = (e) => e.x + e.w / 2, cy = (e) => e.y + e.h / 2;
const toward = (s, e) => (s.px < cx(e) ? -1 : 1);
const dist = (s, e) => hyp(s.px - cx(e), s.py - cy(e));
const inView = (s, e, d) => dist(s, e) < d && abs(s.px - cx(e)) < s.sight; // nobody shoots from off the screen
const level = (s, e, d = 26) => abs(s.p.y + s.p.h - (e.y + e.h)) < d;

// ---------------------------------------------------------------- Shared movement
function gravity(s, e, g = 0.28) {
  e.vy = Math.min(5, e.vy + g);
  const hit = moveY(e, e.vy, s.env);
  const was = e.ground;
  e.ground = hit === "floor";
  if (hit) e.vy = 0;
  if (e.on && e.ground) { moveX(e, e.on.dx, s.env); }
  return e.ground && !was;
}
const floorAhead = (s, e, d) => {
  const x = Math.floor((d > 0 ? e.x + e.w + 2 : e.x - 2) / T), y = Math.floor((e.y + e.h + 3) / T);
  return (s.map.solid(x, y) || s.map.oneWay(x, y)) && !s.map.deadly(x, y - 1);
};
// Walks and turns at walls and edges
function patrol(s, e, v) {
  gravity(s, e);
  if (!e.ground) return;
  if (e.on ? cx(e) + e.dir * e.w / 2 < e.on.x || cx(e) + e.dir * e.w / 2 > e.on.x + e.on.w : !floorAhead(s, e, e.dir)) e.dir *= -1;
  else if (moveX(e, e.dir * v, s.env)) e.dir *= -1;
  e.face = e.dir;
  set(e, "move");
}
// Flies towards a point, softly, without entering walls
function fly(s, e, tx, ty, v, ease = 0.05) {
  const a = Math.atan2(ty - cy(e), tx - cx(e)), d = hyp(ty - cy(e), tx - cx(e)), k = Math.min(1, d / 24);
  e.vx += (Math.cos(a) * v * k - e.vx) * ease;
  e.vy += (Math.sin(a) * v * k - e.vy) * ease;
  drift(s, e);
}
function drift(s, e) {
  if (ENEMIES[e.kind].ghost) { e.x += e.vx; e.y += e.vy; return false; }
  let hit = false;
  if (moveX(e, e.vx, s.env)) { e.vx *= -0.6; hit = true; }
  if (moveY(e, e.vy, s.env, true)) { e.vy *= -0.6; hit = true; }
  return hit;
}
const clear = (s, x, y, w, h) => { for (let ty = Math.floor(y / T); ty <= Math.floor((y + h - 1) / T); ty++) for (let tx = Math.floor(x / T); tx <= Math.floor((x + w - 1) / T); tx++) if (s.map.solid(tx, ty)) return false; return true; };
function leap(s, e, v, up) { e.vy = -up; e.vx = v; e.ground = false; e.y -= 1; }
function airborne(s, e) { if (moveX(e, e.vx, s.env)) { e.vx *= -0.5; } return gravity(s, e); }
function explode(s, e, r) {
  s.emit("boom", { x: cx(e), y: cy(e), r });
  if (hyp(s.px - cx(e), s.py - cy(e)) < r + 6) s.hurt(1, cx(e));
  // Only a smoking heap is left, which pulls itself together again. A boss's helpers don't come back
  if (e.minion) e.dead = e.gone = true;
  else { go(e, "ash"); e.hidden = true; e.flash = 0; e.vx = 0; set(e, "ash"); }
  for (const o of s.enemies) if (o !== e && !o.dead && !o.hidden && hyp(cx(o) - cx(e), cy(o) - cy(e)) < r) s.hitEnemy(o, 4, { kind: "blast", face: 0, pierce: true });
}
// After its explosion: a heap for a while, then the parts fly back and it carries on as before
const ASH = 110, REFORM = 36;
function rebuild(s, e) {
  gravity(s, e);
  set(e, e.st < ASH ? "ash" : "reform");
  if (e.st === ASH) s.emit("reform", { x: cx(e), y: cy(e) });
  if (e.st < ASH + REFORM) return;
  e.hidden = false; e.hp = e.max; e.hops = 0; e.rest = 60; e.fuse = 80;
  e.face = e.dir = toward(s, e);
  set(e, "idle"); go(e, "a");
}
const waves = (s, e, v) => { for (const d of [-1, 1]) s.bolt("shockwave", cx(e) + d * e.w / 2, e.y + e.h - 2, d * v, 0, { ground: true, r: 6, life: 80, stay: true }); s.emit("stomp", { x: cx(e), y: e.y + e.h }); };

// ---------------------------------------------------------------- Shooting
const world = (s) => s.level.world || 1;
const quick = (s) => 1 + 0.05 * (world(s) - 1); // shots get a little faster in every world
// Can it see the player, or is there a wall between them?
function sees(s, e, y = cy(e)) {
  const x = cx(e), dx = s.px - x, dy = s.py - y, n = Math.ceil(hyp(dx, dy) / 8);
  for (let k = 1; k < n; k++) if (s.blocked(x + (dx * k) / n, y + (dy * k) / n)) return false;
  return true;
}
// Throws in a curve that comes down where the player is now, after `time` frames
function lob(s, kind, x, y, time, g, more = {}) {
  const dx = s.px + (more.off || 0) - x, dy = s.py - y, max = more.max ?? 3.4;
  s.bolt(kind, x, y, Math.max(-max, Math.min(max, dx / time)), Math.max(-5.2, Math.min(3, (dy - 0.5 * g * time * time) / time)), { g, ...more });
}
// Explodes when it hits something or its time is up. Shooting it first makes it harmless
const bomb = (s, x, y) => lob(s, "bomb", x, y, 54, 0.14, { r: 6, bounce: 1, life: 96, soft: true, onEnd: (b) => { s.emit("boom", { x: b.x, y: b.y, r: 26 }); if (hyp(s.px - b.x, s.py - b.y) < 32) s.hurt(1, b.x); } });
const spore = (s, x, y, a = 0) => s.aim("spore", x, y, 0.95 * quick(s), a, { r: 6, home: 230, life: 280, soft: true });

// What leaves the muzzle at x, y. v: speed factor of this world
const FIRE = {
  crawler: (s, e, x, y) => lob(s, "spit", x, y, 46, 0.13),
  flybug: (s, e, x, y, v) => s.aim("stinger", x, y, 2.5 * v),
  armorbug(s, e, x, y, v) { for (const a of [-0.3, 0, 0.3]) s.aim("rivet", x, y, 2.2 * v, a); },
  hopper: (s, e, x, y, v) => s.aim("spit", x, y, 2.5 * v),
  bombug: (s, e, x, y) => bomb(s, x, y),
  glitchbug(s, e, x, y, v) { for (const w of [-1, 1]) s.aim("glitch", x, y, 2.1 * v, 0, { wave: w, r: 5 }); },
  giantbug(s, e, x, y) { for (const k of [-1, 0, 1]) lob(s, "spit", x, y, 54 + k * 12, 0.13, { off: k * 44, r: 7 }); },
  virus: (s, e, x, y) => spore(s, x, y),
  wingvirus(s, e, x, y, v) { for (const a of [-0.28, 0, 0.28]) s.aim("feather", x, y, 2.3 * v, a); },
  shieldvirus(s, e, x, y, v) { e.thrown = true; e.shield = false; s.aim("shield", x, y, 3.3 * v, 0, { r: 9, stay: true, ghost: true, tough: true, back: e, life: 240, onEnd: () => { e.thrown = false; } }); },
  attachment: (s, e, x, y, v) => s.aim("clip", x, y, 2.4 * v, 0, { bounce: 3, r: 5, life: 200 }),
  deadpixel(s, e, x, y, v) { for (let k = 0; k < 4; k++) s.aim("pixel", x, y, 2.6 * v, (s.rand() - 0.5) * 0.3, { wait: k * 6 }); },
  lagghost(s, e, x, y, v) { for (let k = 0; k < 3; k++) s.bolt("lag", x + e.face * (k === 1 ? 14 : 2), y + (k - 1) * 20, 0, 0, { r: 6, hang: 26 + k * 16, speed: 2.7 * v, ghost: true, life: 190 }); },
  nullpointer(s, e, x, y, v) { e.shot = true; for (const a of [-0.7, -0.35, 0, 0.35, 0.7]) s.aim("cursor", x, y, 2.2 * v, a); },
  screentear(s, e, x, y, v) { for (const k of [0, 1]) s.bolt("scan", x, e.y + e.h - 16, e.face * 2.1 * v, 0, { hh: 14, r: 4, wait: k * 44, life: 170 }); },
  brokenusb: (s, e, x, y, v) => { for (const a of [-0.12, 0.12]) s.aim("spark", x, y, 2.5 * v, a); },
  firebot(s, e, x, y) { for (const k of [0, 1]) lob(s, "fire", x, y, 48 + k * 16, 0.14, { off: k * 26, r: 5, bounce: 1, life: 130 }); },
  zombieprocess: (s, e, x, y) => lob(s, "bone", x, y, 52, 0.13, { r: 5 }),
};
// When it may start, besides having rested, being close and seeing the player
const READY = {
  armorbug: (s, e) => e.s === "a" && !(level(s, e) && abs(s.px - cx(e)) < 130), // close by on the same floor it charges instead
  hopper: (s, e) => e.ground === false && abs(e.vy) < 0.8, // at the top of its jump
  bombug: (s, e) => e.s === "a" && dist(s, e) > 70,
  lagghost: (s, e) => e.t % 230 > 60 && e.t % 230 < 130,
  nullpointer: (s, e) => e.s === "c" && e.st > 46 && !e.shot,
  screentear: (s, e) => e.t % 200 < 105,
  brokenusb: (s, e) => e.s === "a" && !(level(s, e, 40) && abs(s.px - cx(e)) < 190),
  firebot: (s, e) => e.s === "a" && !(level(s, e, 44) && abs(s.px - cx(e)) < 104),
  attachment: (s, e) => e.s === "a" && !(level(s, e, 50) && abs(s.px - cx(e)) < 90),
  zombieprocess: (s, e) => e.s !== "down" && dist(s, e) > 60,
  shieldvirus: (s, e) => e.s === "a" && !e.thrown,
};
// Returns true while it's busy with a shot. Enemies take turns, so shots come one after another
function casting(s, e, d) {
  const c = CASTS[e.kind];
  if (!c || e.mini) return false;
  if (e.casting) {
    e.casting++; e.t--; e.st--; // its own plans wait
    set(e, "cast");
    if (d.air || e.ground === false) { e.vx = 0; e.vy = 0; } else gravity(s, e);
    if (e.casting < CAST.fire - 8) e.face = toward(s, e);
    if (e.casting === CAST.fire) {
      const x = cx(e) + c.at[0] * e.face, y = e.y + e.h + c.at[1];
      FIRE[e.kind](s, e, x, y, quick(s));
      s.emit("enemyShoot", { x, y, kind: e.kind });
    }
    if (e.casting >= CAST.end) { e.casting = 0; e.rest = c.rest * (1.2 - 0.09 * (world(s) - 1)) * (0.85 + s.rand() * 0.3) * (e.minion ? 2 : 1); }
    return true;
  }
  if (e.rest > 0) { e.rest--; return false; }
  if (s.p.dead || s.trans || s.t - (s.castAt ?? -99) < 24 || !inView(s, e, c.range) || abs(s.py - cy(e)) > 130) return false;
  if (!(READY[e.kind] ? READY[e.kind](s, e) : e.s === "a" && (d.air || e.ground)) || !sees(s, e)) return false;
  s.castAt = s.t;
  e.casting = 1; e.at = 0; e.face = toward(s, e);
  s.emit("aim", { x: cx(e), y: cy(e) });
  return true;
}

// ---------------------------------------------------------------- What each one does
const AI = {
  crawler: (s, e, d) => patrol(s, e, d.v),
  flybug(s, e, d) {
    // Hovers in place, then swoops at the player and climbs back
    if (e.s === "a") {
      set(e, "move");
      e.vx = Math.sin(e.t * 0.02) * d.v; e.vy = Math.cos(e.t * 0.07) * 0.5 + (e.home.y - e.y) * 0.03;
      drift(s, e);
      e.face = toward(s, e);
      if (e.st > 70 && dist(s, e) < 130 && s.py > cy(e) + 10) { go(e, "b"); s.emit("alert", { x: cx(e), y: e.y }); }
    } else if (e.s === "b") {
      set(e, "attack");
      if (e.st === 20) { const a = Math.atan2(s.py - cy(e), s.px - cx(e)); e.vx = Math.cos(a) * 3; e.vy = Math.sin(a) * 3; }
      if (e.st < 20) { e.vx = 0; e.vy = -0.4; }
      const hit = drift(s, e);
      if (e.st > 55 || (e.st > 20 && hit)) go(e, "c");
    } else { set(e, "move"); fly(s, e, cx(e), e.home.y + e.h / 2, 1.3, 0.08); if (abs(e.y - e.home.y) < 5 || e.st > 140) go(e, "a"); }
  },
  armorbug(s, e, d) {
    if (e.s === "a") { patrol(s, e, d.v); if (e.st > 60 && e.ground && level(s, e) && abs(s.px - cx(e)) < 130) { e.dir = e.face = toward(s, e); go(e, "b"); s.emit("alert", { x: cx(e), y: e.y }); } }
    else if (e.s === "b") { set(e, "idle"); gravity(s, e); if (e.st > 28) go(e, "c"); }
    else { set(e, "attack"); gravity(s, e); if (!floorAhead(s, e, e.dir) || moveX(e, e.dir * 2.5, s.env) || e.st > 80) { e.dir *= -1; go(e, "a"); } }
  },
  hopper(s, e, d) {
    if (e.ground !== false) { set(e, e.st > 34 ? "attack" : "idle"); gravity(s, e); e.face = toward(s, e); if (e.st > 52 && e.ground) { leap(s, e, e.face * (abs(s.px - cx(e)) < 170 ? d.v : 0.8), 4.7); set(e, "move"); } }
    else if (airborne(s, e)) { go(e, "a"); }
  },
  bombug(s, e, d) {
    if (e.s === "ash") return rebuild(s, e);
    if (e.fuse > 0) e.fuse--; // just rebuilt: not again at once
    if (e.s === "a") { patrol(s, e, d.v); if (dist(s, e) < 46 && !(e.fuse > 0)) { go(e, "b"); s.emit("fuse", { x: cx(e), y: e.y }); } }
    else { set(e, "attack"); gravity(s, e); e.flash = e.st % 12 < 5 ? 2 : 0; if (e.st > 52) explode(s, e, 42); }
  },
  glitchbug(s, e, d) {
    if (e.s === "a") { patrol(s, e, d.v); if (e.st > 100) go(e, "b"); }
    else {
      set(e, "attack"); gravity(s, e);
      e.ghost = e.st > 10 && e.st < 26;
      if (e.st === 18) {
        const want = toward(s, e);
        for (const k of [56, 40, 24, -40]) { const x = e.x + want * k; if (clear(s, x, e.y, e.w, e.h) && s.map.solidPx(x + e.w / 2, e.y + e.h + 4) && abs(x + e.w / 2 - s.px) > 18) { s.emit("glitch", { x: cx(e), y: cy(e) }); e.x = x; s.emit("glitch", { x: cx(e), y: cy(e) }); break; } }
        e.dir = want;
      }
      if (e.st > 34) { e.ghost = false; go(e, "a"); }
    }
  },
  sparkbug(s, e, d) {
    const k = e.t % 190;
    if (k < 110) { patrol(s, e, d.v); e.aura = 0; }
    else { gravity(s, e); set(e, k < 140 ? "idle" : "attack"); e.aura = k < 140 ? -1 : 1; if (k === 140) { s.emit("zap", { x: cx(e), y: cy(e) }); for (const v of [-1.8, 1.8]) s.bolt("spark", cx(e) + v * 6, e.y + e.h - 2, v * quick(s), 0, { ground: true, r: 5, life: 90 }); } if (e.aura > 0 && dist(s, e) < 36) s.hurt(1, cx(e)); }
  },
  giantbug(s, e, d) {
    if (e.s === "a") { patrol(s, e, d.v); if (e.st > 100 && dist(s, e) < 170) { go(e, "b"); e.face = e.dir = toward(s, e); } }
    else if (e.s === "b") { set(e, "idle"); gravity(s, e); if (e.st > 30) { leap(s, e, e.dir * 1.3, 5); go(e, "c"); } }
    else { set(e, "attack"); if (airborne(s, e)) { s.shake = Math.max(s.shake, 8); waves(s, e, 2.3); go(e, "a"); } }
  },
  swarmlet(s, e, d) {
    // One at a time they pull back and dart at the player
    if (e.s === "b") {
      set(e, "attack");
      if (e.st === 1) { const a = Math.atan2(s.py - cy(e), s.px - cx(e)); e.go = [Math.cos(a), Math.sin(a)]; e.face = e.go[0] < 0 ? -1 : 1; }
      if (e.st < 18) { e.vx = -e.go[0] * 0.7; e.vy = -e.go[1] * 0.7; } else if (e.st === 18) { e.vx = e.go[0] * 3.3; e.vy = e.go[1] * 3.3; }
      if ((drift(s, e) && e.st > 18) || e.st > 44) { e.rest = 110 + s.rand() * 80; go(e, "a"); }
      return;
    }
    if (e.rest > 0) e.rest--; else if (dist(s, e) < 96 && s.t - (s.castAt ?? -99) > 24 && sees(s, e)) { s.castAt = s.t; e.st = 0; e.s = "b"; }
    set(e, "move");
    if (dist(s, e) < 190) fly(s, e, s.px + Math.sin(e.t * 0.06 + e.home.x) * 26, s.py - 6 + Math.cos(e.t * 0.05 + e.home.x) * 20, d.v, 0.035);
    else fly(s, e, e.home.x + Math.sin(e.t * 0.05) * 20, e.home.y + Math.cos(e.t * 0.04) * 12, 0.7);
    e.face = e.vx < 0 ? -1 : 1;
  },

  virus(s, e, d) {
    set(e, "move");
    if (dist(s, e) < 200) fly(s, e, s.px, s.py - 4 + Math.sin(e.t * 0.05) * 14, d.v, 0.03); else fly(s, e, e.home.x, e.home.y + Math.sin(e.t * 0.05) * 14, 0.5);
    e.face = toward(s, e);
  },
  speedvirus(s, e, d) {
    if (e.s === "a") { set(e, "move"); e.face = toward(s, e); fly(s, e, e.home.x, s.py < cy(e) - 60 || s.py > cy(e) + 60 ? e.home.y : s.py, 1, 0.06); if (e.st > 60 && dist(s, e) < 210) { go(e, "b"); s.emit("alert", { x: cx(e), y: e.y }); } }
    else if (e.s === "b") { set(e, "idle"); e.x -= e.face * 0.35; if (e.st > 26) { go(e, "c"); e.vx = e.face * d.v; e.vy = 0; } }
    else { set(e, "attack"); e.ghostTrail = true; if (e.st % 15 === 6) s.bolt("mine", cx(e), cy(e), 0, 0, { r: 6, life: 170, soft: true }); if (moveX(e, e.vx, s.env) || e.st > 46) { e.ghostTrail = false; e.home.x = cx(e); go(e, "a"); } }
  },
  lockvirus(s, e) {
    // Safe behind its encryption, except while it attacks
    e.vy = Math.sin(e.t * 0.05) * 0.4; e.vx = 0; drift(s, e);
    e.face = toward(s, e);
    const k = e.t % 200;
    e.locked = k < 110;
    set(e, e.locked ? "idle" : "attack");
    if (k === 110) s.emit("unlock", { x: cx(e), y: cy(e) });
    if ((k === 130 || k === 155) && inView(s, e, 260)) { for (const a of [-0.3, 0, 0.3]) s.aim("key", cx(e), cy(e), 2 * quick(s), a, { r: 5 }); s.emit("enemyShoot", { x: cx(e), y: cy(e) }); }
  },
  splitvirus(s, e, d) {
    // Swims in lurches: a push, then a long drift
    const k = e.t % 70, near = dist(s, e) < 220;
    e.face = toward(s, e);
    if (k === 0) { const a = near ? Math.atan2(s.py - cy(e), s.px - cx(e)) : e.t; e.vx = Math.cos(a) * d.v; e.vy = Math.sin(a) * d.v; }
    set(e, k < 24 ? "move" : k > 52 ? "attack" : "idle");
    // Each half spits once, on every second push
    if (k === 60 && e.t % 140 > 70 && inView(s, e, 210) && sees(s, e)) { for (const q of [-1, 1]) s.aim("spit", cx(e) + q * 9, cy(e), 2 * quick(s)); s.emit("enemyShoot", { x: cx(e), y: cy(e) }); }
    e.vx *= 0.97; e.vy *= 0.97; drift(s, e);
  },
  wingvirus(s, e, d) {
    if (e.s === "a") {
      set(e, "move");
      const near = dist(s, e) < 240, x = near ? s.px + Math.sin(e.t * 0.022) * 80 : e.home.x + Math.sin(e.t * 0.02) * 50;
      fly(s, e, x, near ? Math.min(e.home.y + 30, s.py - 74) : e.home.y, d.v, 0.05);
      e.face = e.vx < 0 ? -1 : 1;
      if (e.st > 110 && near && abs(s.px - cx(e)) < 60 && s.py > cy(e)) { go(e, "b"); s.emit("alert", { x: cx(e), y: e.y }); }
    } else if (e.s === "b") { set(e, "attack"); if (e.st < 22) { e.vy = -0.5; e.vx = 0; } if (e.st === 22) { e.vx = (s.px - cx(e)) / 40; e.vy = 3.6; } if (drift(s, e) || e.st > 62) go(e, "c"); }
    else { set(e, "move"); fly(s, e, cx(e), Math.min(e.home.y, s.py - 80), 1.5, 0.07); if (e.st > 60) go(e, "a"); }
  },
  datavirus(s, e) {
    e.vy = Math.sin(e.t * 0.04) * 0.45; e.vx = 0; drift(s, e);
    e.face = toward(s, e);
    const k = e.t % 150;
    set(e, k > 100 ? "attack" : "idle");
    if (k === 128 && inView(s, e, 280)) { for (const a of [-0.28, 0, 0.28]) s.aim("data", cx(e) + e.face * 10, cy(e), 2.3 * quick(s), a); s.emit("enemyShoot", { x: cx(e), y: cy(e) }); }
  },
  shieldvirus(s, e, d) {
    // Its shield points at you, and drops while it rams
    if (e.s === "a") {
      e.shield = !e.thrown;
      if (e.thrown) { set(e, "cast"); e.at = CAST.end; } else set(e, "move"); // no shield until it's back
      if (e.t % 24 === 0) e.face = toward(s, e);
      fly(s, e, dist(s, e) < 200 ? s.px - e.face * 84 : e.home.x, dist(s, e) < 200 ? s.py - 2 : e.home.y, d.v * 1.6, 0.04);
      if (e.st > 130 && !e.thrown && dist(s, e) < 150) { go(e, "b"); s.emit("alert", { x: cx(e), y: e.y }); }
    } else { set(e, "attack"); e.shield = false; if (e.st === 24) { e.vx = e.face * 3; e.vy = 0; } if (e.st < 24) e.vx = e.vy = 0; if (drift(s, e) || e.st > 60) { if (e.st > 90 || e.st > 60) go(e, "a"); } }
  },
  heavyvirus(s, e, d) {
    set(e, "move");
    e.face = toward(s, e);
    if (dist(s, e) < 260) fly(s, e, s.px - e.face * 90, s.py - 30 + Math.sin(e.t * 0.03) * 16, d.v, 0.03); else { e.vy = Math.sin(e.t * 0.03) * 0.3; e.vx = 0; drift(s, e); }
    const k = e.t % 170;
    if (k > 110) set(e, "attack");
    if (k === 140 && inView(s, e, 280)) { e.turn = !e.turn; if (e.turn) for (const a of [-0.5, -0.25, 0, 0.25, 0.5]) s.aim("orb", cx(e), cy(e), 1.9 * quick(s), a, { r: 5 }); else for (const a of [-0.9, 0.9]) spore(s, cx(e), cy(e) - 8, a); s.emit("enemyShoot", { x: cx(e), y: cy(e) }); }
  },

  envelope(s, e, d) {
    // Glides past in waves and drops junk mail when it's above you
    if (e.dir0 === undefined) e.dir0 = -1;
    e.vx = e.dir0 * d.v; e.vy = Math.cos(e.t * 0.06) * 0.8 + (e.home.y - e.y) * 0.02;
    if (abs(cx(e) - e.home.x) > 110) e.dir0 = cx(e) > e.home.x ? -1 : 1;
    if (moveX(e, e.vx, s.env)) e.dir0 *= -1;
    moveY(e, e.vy, s.env, true);
    e.face = e.dir0;
    if (e.cd > 0) e.cd--;
    if (abs(s.px - cx(e)) < 26 && s.py > cy(e) + 20 && !(e.cd > 0) && inView(s, e, 200)) { e.cd = 85; s.bolt("mail", cx(e), e.y + e.h, 0, 0.5, { g: 0.09, r: 6 }); s.emit("mail", { x: cx(e), y: cy(e) }); }
    set(e, e.cd > 65 ? "attack" : "move");
  },
  spambot(s, e) {
    gravity(s, e);
    e.face = toward(s, e);
    const k = e.t % 120;
    set(e, k > 84 ? "attack" : "idle");
    if ((k === 98 || k === 110) && inView(s, e, 260)) { const dx = s.px - cx(e), t = 58; s.bolt("mail", cx(e) + e.face * 10, e.y + 6, Math.max(-3, Math.min(3, dx / t)) * (k === 98 ? 1 : 0.75), -3.6, { g: 0.12, r: 6 }); s.emit("mail", { x: cx(e), y: cy(e) }); }
  },
  notifier(s, e) {
    fly(s, e, e.home.x + Math.sin(e.t * 0.015) * 24, e.home.y + Math.sin(e.t * 0.04) * 10, 0.5);
    e.face = toward(s, e);
    const k = e.t % 180;
    set(e, k > 120 ? "attack" : "idle");
    if (k === 121 && dist(s, e) < 260) s.emit("ding", { x: cx(e), y: cy(e) });
    if (k === 155 && inView(s, e, 260)) { s.ring("orb", cx(e), cy(e), 8, 1.6, e.t); s.emit("enemyShoot", { x: cx(e), y: cy(e) }); }
  },
  mailbomb(s, e, d) {
    if (e.s === "ash") return rebuild(s, e);
    if (e.fuse > 0) e.fuse--;
    if (e.s === "b") { set(e, "attack"); gravity(s, e); e.flash = e.st % 10 < 4 ? 2 : 0; if (e.st > 40) { s.ring("mail", cx(e), cy(e), 6, 2, 0.3, { g: 0.07, r: 6 }); explode(s, e, 46); } return; }
    if (e.ground !== false) { set(e, "idle"); gravity(s, e); e.face = toward(s, e); if ((dist(s, e) < 48 && !(e.fuse > 0)) || (e.hops || 0) > 5) { go(e, "b"); s.emit("fuse", { x: cx(e), y: e.y }); } else if (e.st > 30 && e.ground && dist(s, e) < 260) { e.hops = (e.hops || 0) + 1; leap(s, e, e.face * d.v, 3.9); set(e, "move"); } }
    else if (airborne(s, e)) go(e, "a");
  },
  attachment(s, e, d) {
    if (e.s === "a") { patrol(s, e, d.v); if (e.st > 50 && level(s, e, 50) && abs(s.px - cx(e)) < 110) { e.face = e.dir = toward(s, e); go(e, "b"); s.emit("alert", { x: cx(e), y: e.y }); } }
    else if (e.s === "b") { set(e, "idle"); gravity(s, e); if (e.st > 24) { leap(s, e, e.face * 3.1, 3); go(e, "c"); } }
    else { set(e, "attack"); if (airborne(s, e)) go(e, "a"); }
  },

  deadpixel(s, e, d) {
    // No plan at all
    if (e.ground !== false) {
      if (e.st > (e.wait ?? 30)) { e.wait = 14 + s.rand() * 40; e.st = 0; const r = s.rand(); e.dir = r < 0.65 ? toward(s, e) : -toward(s, e); if (r > 0.45) { leap(s, e, e.dir * (0.8 + s.rand() * 1.2), 2.6 + s.rand() * 2.6); set(e, "attack"); return; } }
      patrol(s, e, d.v);
    } else if (airborne(s, e)) set(e, "move");
  },
  lagghost(s, e, d) {
    const k = e.t % 230;
    e.face = toward(s, e);
    e.alpha = k > 150 && k < 210 ? (k < 170 ? 1 - (k - 150) / 20 : k < 190 ? 0 : (k - 190) / 20) : 1;
    e.hidden = e.alpha < 0.4;
    if (k === 180 && dist(s, e) < 320) { const side = -s.p.face; e.x = s.px + side * 62 - e.w / 2; e.y = s.py - e.h / 2 - 14; e.vx = e.vy = 0; s.emit("lag", { x: cx(e), y: cy(e) }); }
    if (k < 150 && dist(s, e) < 260) { set(e, k < 60 ? "attack" : "move"); fly(s, e, s.px, s.py, k < 60 ? 1.15 : d.v, 0.03); } else { set(e, "idle"); e.vx *= 0.9; e.vy *= 0.9; drift(s, e); }
  },
  nullpointer(s, e, d) {
    // Nearly invisible until it's close, then it points and flies
    if (e.s === "a") { set(e, "idle"); e.alpha = 0.18; e.hidden = true; e.face = toward(s, e); e.vy = Math.sin(e.t * 0.05) * 0.3; e.vx = 0; drift(s, e); if (dist(s, e) < 120 && e.st > 30) { go(e, "b"); s.emit("alert", { x: cx(e), y: e.y }); } }
    else if (e.s === "b") { e.alpha = Math.min(1, 0.2 + e.st / 25); e.hidden = e.shot = false; set(e, "attack"); if (e.st > 32) { const a = Math.atan2(s.py - cy(e), s.px - cx(e)); e.vx = Math.cos(a) * d.v; e.vy = Math.sin(a) * d.v; go(e, "c"); } }
    else { set(e, "move"); if (drift(s, e) || e.st > 44) { e.vx *= 0.92; e.vy *= 0.92; } if (e.st > 100) go(e, "a"); }
  },
  screentear(s, e) {
    gravity(s, e);
    e.face = toward(s, e);
    const k = e.t % 200, near = abs(s.px - cx(e)) < 130 && abs(s.py - cy(e)) < 34;
    set(e, k > 120 ? "attack" : "idle");
    e.field = k > 145 ? 1 : k > 120 ? -1 : 0;
    // Pulls the picture, and the player with it, towards the tear
    if (k > 145 && near && !s.p.dead) moveX(s.p, -e.face * 1.15, s.env);
    if (k === 146) s.emit("glitch", { x: cx(e), y: cy(e) });
  },

  popup(s, e, d) {
    // Gets in the way. Closing it once opens another one somewhere else
    if (dist(s, e) < 210) { const side = s.p.vx >= 0 ? 1 : -1; if (e.t % 90 === 0) e.side = side; fly(s, e, s.px + (e.side ?? 1) * 76, s.py - 4, d.v, 0.04); } else { e.vx = 0; e.vy = Math.sin(e.t * 0.05) * 0.3; drift(s, e); }
    e.face = toward(s, e);
    const k = e.t % 170;
    set(e, k > 130 ? "attack" : "move");
    if (k === 150 && inView(s, e, 200)) { for (const a of [-0.32, 0, 0.32]) s.aim("close", cx(e), cy(e), 2 * quick(s), a, { r: 6 }); s.emit("ding", { x: cx(e), y: cy(e) }); }
  },
  corruptfile(s, e, d) {
    if (e.s === "a") { patrol(s, e, d.v); if (e.st > 120 && dist(s, e) < 220) go(e, "b"); }
    else { gravity(s, e); set(e, "attack"); e.face = toward(s, e); if (e.st === 26 || e.st === 38) { s.bolt("data", cx(e) + e.face * 8, e.y + 10, e.face * (e.st === 26 ? 1.5 : 2.2), -2.2, { g: 0.14, bounce: 3, r: 4, life: 200 }); s.emit("enemyShoot", { x: cx(e), y: cy(e) }); } if (e.st > 56) go(e, "a"); }
  },
  drone(s, e, d) {
    const near = dist(s, e) < 240;
    fly(s, e, near ? s.px : e.home.x + Math.sin(e.t * 0.02) * 40, near ? Math.min(e.home.y + 24, s.py - 78) : e.home.y, d.v, 0.04);
    e.face = e.vx < 0 ? -1 : 1;
    const k = e.t % 130;
    set(e, k > 92 && near ? "attack" : "move");
    if (near && (k === 104 || k === 116)) { s.bolt("orb", cx(e), e.y + e.h, 0, 2.5, { r: 4 }); s.emit("enemyShoot", { x: cx(e), y: cy(e) }); }
  },
  brokenusb(s, e, d) {
    if (e.s === "a") { set(e, "idle"); gravity(s, e); e.face = e.dir = toward(s, e); if (e.st > 60 && level(s, e, 40) && abs(s.px - cx(e)) < 190) { go(e, "b"); s.emit("alert", { x: cx(e), y: e.y }); } }
    else if (e.s === "b") { set(e, "move"); gravity(s, e); if (e.st > 22) go(e, "c"); }
    else if (e.s === "c") { set(e, "attack"); gravity(s, e); if (!floorAhead(s, e, e.dir)) go(e, "a"); else if (moveX(e, e.dir * d.v, s.env)) { go(e, "d"); s.emit("stomp", { x: cx(e), y: e.y + e.h }); leap(s, e, -e.dir * 1.2, 2.4); } else if (e.st > 100) go(e, "a"); }
    else { set(e, "hurt"); airborne(s, e); if (e.ground) e.vx = 0; e.stunned = true; if (e.st > 80) { e.stunned = false; go(e, "a"); } }
  },
  rogueapp(s, e, d) {
    if (e.s === "a") { patrol(s, e, d.v); if (e.st > 90 && dist(s, e) < 230) go(e, "b"); }
    else { gravity(s, e); set(e, "attack"); e.face = toward(s, e); if (e.st === 24 || e.st === 42) { s.bolt("gear", cx(e) + e.face * 14, e.y + 10, e.face * 2.1, e.st === 24 ? -1 : -3.2, { g: 0.17, bounce: 4, r: 6, life: 190 }); s.emit("enemyShoot", { x: cx(e), y: cy(e) }); } if (e.st > 64) go(e, "a"); }
  },
  firebot(s, e, d) {
    if (e.s === "a") { patrol(s, e, d.v); if (e.st > 70 && level(s, e, 44) && abs(s.px - cx(e)) < 104) { e.face = e.dir = toward(s, e); go(e, "b"); s.emit("alert", { x: cx(e), y: e.y }); } }
    else if (e.s === "b") { set(e, "idle"); gravity(s, e); if (e.st > 30) go(e, "c"); }
    else { set(e, "attack"); gravity(s, e); if (e.st % 5 === 0) { s.bolt("fire", cx(e) + e.face * 14, e.y + 14, e.face * (2 + s.rand() * 0.8), (s.rand() - 0.4) * 0.7, { life: 30, r: 5 }); if (e.st % 10 === 0) s.emit("flame", { x: cx(e), y: cy(e) }); } if (e.st > 58) go(e, "a"); }
  },
  errormsg(s, e, d) {
    if (e.ground !== false) { set(e, e.st > 40 ? "attack" : "idle"); gravity(s, e); e.face = toward(s, e); if (e.st > 62 && e.ground && dist(s, e) < 260) { leap(s, e, e.face * d.v, 4.4); set(e, "move"); } }
    else if (airborne(s, e)) { waves(s, e, 1.7); go(e, "a"); }
  },
  zombieprocess(s, e, d) {
    if (e.s === "down") { set(e, "defeat"); e.at = Math.min(e.at, 20); gravity(s, e); e.hidden = true; if (e.st > 130) { e.hidden = false; e.hp = e.max * 0.6; e.risen = true; go(e, "a"); s.emit("revived", { x: cx(e), y: cy(e) }); } return; }
    patrol(s, e, dist(s, e) < 120 && level(s, e, 40) ? d.v * 2 : d.v);
    if (dist(s, e) < 120 && level(s, e, 40) && e.t % 30 === 0) e.dir = toward(s, e);
    set(e, dist(s, e) < 60 ? "attack" : "move");
  },
};

// ---------------------------------------------------------------- Every frame
export function stepEnemy(s, e) {
  const d = ENEMIES[e.kind];
  if (e.dead) { e.deadT++; e.at++; if (!d.air && e.deadT < 40) gravity(s, e); if (e.deadT > 34) e.gone = true; return; }
  if (e.flash > 0) e.flash--;
  if (e.appear > 0) { e.appear--; if (e.appear === 0) s.emit("puff", { x: cx(e), y: cy(e) }); return; }
  const dx = abs(cx(e) - s.px), dy = abs(cy(e) - s.py);
  if (!e.awake && (dx > 330 || dy > 260)) return;
  if (dx > 700 && !e.owner) return;
  e.awake = true;
  e.t++; e.st++; e.at++;
  if (e.push) { moveX(e, e.push, s.env); e.push *= 0.7; if (abs(e.push) < 0.1) e.push = 0; }
  if (e.hurtT > 0 && e.casting && d.tier === "small") { e.casting = 0; e.rest = 70; } // a hit spoils a small one's shot
  if (e.hurtT > 0) { e.hurtT--; if (d.tier === "small" && !d.air) { gravity(s, e); return; } }
  if (!casting(s, e, d)) AI[e.kind](s, e, d);
  if (e.gone) return;
  if (!d.air || !d.ghost) {
    const deadly = s.map.at(Math.floor(cx(e) / T), Math.floor((e.y + e.h - 2) / T));
    if (!d.air && (deadly === "~" || deadly === "w" || e.y > s.h + 20)) { e.free = true; s.killEnemy(e, { kind: "pool" }); return; }
  }
  touchPlayer(s, e, d);
}
function touchPlayer(s, e, d) {
  const p = s.p;
  if (e.hidden || e.ghost || p.dead || s.over) return;
  const box = { x: e.x + 3, y: e.y + 3, w: e.w - 6, h: e.h - 4 };
  if (!overlap(p, box)) return;
  if (p.admin > 0) { s.hitEnemy(e, 99, { kind: "admin", face: p.face, pierce: true }); return; }
  // Landing on top bounces you off, unless it has spikes
  if (p.vy > 0.6 && p.y + p.h < e.y + e.h * 0.55 && !d.spiky) { p.vy = -4; p.jumping = true; p.y = e.y + 3 - p.h; s.emit("stomp", { x: s.px, y: e.y, player: true }); s.hitEnemy(e, 1 * s.stats.damage, { kind: "stomp", face: 0, pierce: true }); return; }
  if (e.stunned) return;
  s.hurt(1, cx(e));
}
// Does it shrug off this shot?
export function enemyBlocks(s, e, shot) {
  if (e.ghost || (e.hidden && e.kind !== "nullpointer")) return true;
  if (e.kind === "lockvirus") return e.locked && shot.kind !== "admin";
  if (e.kind === "shieldvirus") return e.shield && !shot.pierce && shot.face === -e.face;
  return false;
}
// Called when it runs out of health. Return true to stay alive.
export function enemyDied(s, e, shot) {
  if (e.kind === "zombieprocess" && !e.risen && e.s !== "down" && !["charge", "admin", "crusher", "pool"].includes(shot.kind)) { e.hp = 1; go(e, "down"); e.at = 0; e.anim = "defeat"; s.emit("puff", { x: cx(e), y: cy(e) }); return true; }
  if (e.kind === "popup" && !e.again && shot.kind !== "admin") { e.again = true; e.hp = e.max * 0.5; s.emit("ding", { x: cx(e), y: cy(e) }); s.emit("puff", { x: cx(e), y: cy(e) }); const nx = s.px + (s.px < cx(e) ? -80 : 80) - e.w / 2; if (clear(s, nx, e.y, e.w, e.h)) e.x = nx; e.vx = e.vy = 0; return true; }
  if (e.kind === "splitvirus" && !e.mini) for (const k of [-1, 1]) { const m = spawnEnemy(s, "virus", cx(e) + k * 12, e.y + e.h, { mini: true, free: e.free, owner: e.owner }); m.hp = 1; m.vx = k * 1.5; m.vy = -1.5; m.awake = true; }
  if (e.kind === "bombug" || e.kind === "mailbomb") { s.emit("boom", { x: cx(e), y: cy(e), r: 30 }); for (const o of s.enemies) if (o !== e && !o.dead && !o.hidden && hyp(cx(o) - cx(e), cy(o) - cy(e)) < 44) s.hitEnemy(o, 3, { kind: "blast", face: 0, pierce: true }); }
  return false;
}
