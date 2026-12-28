/*
 * Movement and collision for the player and walking enemies. It has no drawing and no browser
 * code, so tools/solver.mjs runs exactly the same rules to prove that levels can be finished.
 * Units are pixels and frames at 60 steps a second; a tile is 16 pixels.
 */
export const T = 16;
export const PHYS = {
  run: 2.15, accel: 0.15, airAccel: 0.12, friction: 0.2, airFriction: 0.05,
  jump: 5.3, gravityUp: 0.21, gravityCut: 0.52, gravityDown: 0.34, maxFall: 4.6,
  coyote: 6, buffer: 7, climb: 1.35, spring: 7.7, belt: 0.95, slam: 6.4, glideFall: 1.1,
};
export const PLAYER_W = 12, PLAYER_H = 22;

// ---------------------------------------------------------------- Tiles
const SOLID = new Set(["#", "%", "B", "D", "C", "<", ">"]);
export const BREAKABLE = new Set(["B", "D", "C"]);
export const PHASE_CYCLE = 240;
export const phaseOn = (ch, t) => (ch === "a") === (t % PHASE_CYCLE < PHASE_CYCLE / 2);

export class TileMap {
  constructor(rows) {
    this.rows = rows.map((r) => [...r]);
    this.h = rows.length;
    this.w = rows[0].length;
    this.time = 0;
    this.phaseMode = "time"; // or "switch"
    this.switched = false;
  }
  at(x, y) {
    if (y < 0 || y >= this.h) return ".";
    if (x < 0 || x >= this.w) return "#";
    return this.rows[y][x];
  }
  set(x, y, ch) {
    if (y >= 0 && y < this.h && x >= 0 && x < this.w) this.rows[y][x] = ch;
  }
  blockOn(ch) {
    return this.phaseMode === "switch" ? (ch === "a") !== this.switched : phaseOn(ch, this.time);
  }
  solid(x, y) {
    const ch = this.at(x, y);
    return SOLID.has(ch) || ((ch === "a" || ch === "b") && this.blockOn(ch));
  }
  oneWay(x, y) {
    const ch = this.at(x, y);
    return ch === "=" || ch === "T";
  }
  ladder(x, y) {
    const ch = this.at(x, y);
    return ch === "L" || ch === "T";
  }
  deadly(x, y) {
    const ch = this.at(x, y);
    return ch === "^" || ch === "v" || ch === "~" || ch === "w";
  }
  solidPx(px, py) {
    return this.solid(Math.floor(px / T), Math.floor(py / T));
  }
}

const overlap = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
export { overlap };

// ---------------------------------------------------------------- Moving a box
// env: { map, plats: [{x,y,w,dx,dy}], boxes: [{x,y,w,h}] }
export function moveX(a, dx, env) {
  if (!dx) return false;
  a.x += dx;
  const y0 = Math.floor(a.y / T), y1 = Math.floor((a.y + a.h - 0.01) / T);
  const tx = Math.floor((dx > 0 ? a.x + a.w - 0.001 : a.x) / T);
  for (let ty = y0; ty <= y1; ty++) if (env.map.solid(tx, ty)) {
    a.x = dx > 0 ? tx * T - a.w : (tx + 1) * T;
    return true;
  }
  for (const b of env.boxes || []) if (overlap(a, b)) {
    a.x = dx > 0 ? b.x - a.w : b.x + b.w;
    return true;
  }
  return false;
}

// Returns "floor", "roof" or null. Sets a.on to a moving platform when it lands on one.
export function moveY(a, dy, env, drop = false) {
  const before = a.y + a.h;
  a.y += dy;
  a.on = null;
  const x0 = Math.floor((a.x + 0.01) / T), x1 = Math.floor((a.x + a.w - 0.01) / T);
  if (dy >= 0) {
    const bottom = a.y + a.h, ty0 = Math.floor((before - 0.01) / T), ty = Math.floor(bottom / T);
    let best = Infinity, on = null;
    for (let y = Math.max(ty0, 0); y <= ty; y++) for (let x = x0; x <= x1; x++) {
      const top = y * T;
      if (top < best && bottom >= top && (env.map.solid(x, y) ? before <= top + 4.7 : !drop && env.map.oneWay(x, y) && !env.map.oneWay(x, y - 1) && before <= top + 0.6)) best = top;
    }
    for (const b of env.boxes || []) if (a.x < b.x + b.w && a.x + a.w > b.x && before <= b.y + 4.7 && bottom >= b.y && b.y < best) { best = b.y; on = null; }
    if (!drop) for (const p of env.plats || []) {
      if (a.x < p.x + p.w && a.x + a.w > p.x && before <= p.y - Math.min(0, p.dy) + Math.max(0, p.dy) + 1.5 && bottom >= p.y - 0.01 && p.y < best) { best = p.y; on = p; }
    }
    if (best < Infinity) {
      a.y = best - a.h;
      a.on = on;
      return "floor";
    }
    return null;
  }
  const ty = Math.floor(a.y / T);
  for (let x = x0; x <= x1; x++) if (env.map.solid(x, ty)) {
    // Clip a corner by a few pixels and the player slides around it instead of bumping
    if (a.nudge) for (const n of [1, 2, 3, 4, 5]) for (const s of [-1, 1]) {
      const l = Math.floor((a.x + s * n + 0.01) / T), r = Math.floor((a.x + s * n + a.w - 0.01) / T), m = Math.floor((a.y + a.h - 1) / T);
      if (!env.map.solid(l, ty) && !env.map.solid(r, ty) && !env.map.solid(l, m) && !env.map.solid(r, m)) { a.x += s * n; return null; }
    }
    a.y = (ty + 1) * T;
    return "roof";
  }
  for (const b of env.boxes || []) if (overlap(a, b)) { a.y = b.y + b.h; return "roof"; }
  return null;
}

// ---------------------------------------------------------------- The player
export function newBody(x, y) {
  return { x, y, w: PLAYER_W, h: PLAYER_H, vx: 0, vy: 0, face: 1, ground: false, on: null, coyote: 0, buffer: 0, climbing: false, jumping: false, sprung: 0, airJumps: 0, drop: 0, slamming: false, gliding: false, nudge: true };
}
const NO_SKILLS = { speed: 1, doubleJump: false, glide: false, slam: false };

/*
 * One step. i: { x: -1..1, up, down, jump (held), jumpP (just pressed) }.
 * env also has fields: fans, streams [{x,y,w,h,fx,fy}] and springs [{x,y,w}].
 * Returns a list of things that happened: "jump", "double", "land", "spring", "slam", "slamLand".
 */
export function stepPlayer(p, i, env, skills = NO_SKILLS) {
  const did = [], map = env.map, was = p.ground;
  // Ride the platform first
  if (p.on) {
    const now = env.plats.find((q) => q.id === p.on.id);
    if (now && !now.gone) {
      moveX(p, now.dx, env);
      const y = now.y - p.h;
      if (!map.solidPx(p.x + 1, y) && !map.solidPx(p.x + p.w - 1, y)) p.y = y;
    }
  }
  const cx = p.x + p.w / 2, col = Math.floor(cx / T);
  const onLadder = (dy) => map.ladder(col, Math.floor((p.y + p.h + dy) / T));

  p.buffer = i.jumpP ? PHYS.buffer : Math.max(0, p.buffer - 1);
  if (p.drop > 0) p.drop--;

  if (!p.climbing && !p.slamming) {
    if (i.up && (onLadder(-2) || onLadder(-p.h + 4)) && p.vy > -2) p.climbing = true;
    else if (i.down && p.ground && onLadder(2)) { p.climbing = true; p.y += 2; }
  }
  if (p.climbing) {
    if (!onLadder(-1) && !onLadder(-p.h / 2) && !onLadder(1)) p.climbing = false;
    else {
      const want = col * T + T / 2 - p.w / 2;
      p.x += Math.max(-1.5, Math.min(1.5, want - p.x));
      p.vx = 0;
      p.vy = i.up ? -PHYS.climb : i.down ? PHYS.climb : 0;
      p.ground = false;
      p.airJumps = 0;
      if (i.x) p.face = Math.sign(i.x);
      if (p.buffer) {
        p.climbing = false;
        p.buffer = 0;
        p.vy = -PHYS.jump * 0.82;
        p.vx = i.x * PHYS.run * 0.8;
        p.jumping = true;
        did.push("jump");
      } else if (i.up) {
        // Step off at the top
        if (moveY(p, p.vy, { map }) !== "roof" && !onLadder(-1)) { p.climbing = false; p.y = Math.floor((p.y + p.h) / T + 0.5) * T - p.h; p.vy = 0; p.ground = true; }
        return did;
      } else if (i.down) {
        const y = Math.floor((p.y + p.h + p.vy) / T);
        if (map.solid(col, y)) { p.y = y * T - p.h; p.climbing = false; p.ground = true; p.vy = 0; } else p.y += p.vy;
        return did;
      } else return did;
    }
  }

  // Sideways
  const top = PHYS.run * skills.speed;
  if (i.x) {
    p.face = Math.sign(i.x);
    const acc = p.ground ? PHYS.accel : PHYS.airAccel, turn = Math.sign(p.vx) !== Math.sign(i.x) ? 2 : 1;
    if (Math.abs(p.vx) <= top || Math.sign(p.vx) !== Math.sign(i.x)) p.vx = Math.max(-top, Math.min(top, p.vx + i.x * acc * turn));
    else p.vx -= Math.sign(p.vx) * 0.05;
  } else {
    const f = p.ground ? PHYS.friction : PHYS.airFriction;
    p.vx = Math.abs(p.vx) <= f ? 0 : p.vx - Math.sign(p.vx) * f;
  }

  // Jumping
  p.coyote = p.ground ? PHYS.coyote : Math.max(0, p.coyote - 1);
  if (p.ground) p.airJumps = skills.doubleJump ? 1 : 0;
  if (p.buffer && p.ground && i.down && standsOnOneWay(p, env)) { p.drop = 9; p.buffer = 0; p.ground = false; p.coyote = 0; p.y += 1; }
  else if (p.buffer && p.coyote && !p.slamming) { p.vy = -PHYS.jump; p.jumping = true; p.sprung = 0; p.buffer = 0; p.coyote = 0; p.ground = false; did.push("jump"); }
  else if (p.buffer && !p.ground && p.airJumps > 0 && !p.slamming) { p.airJumps--; p.vy = -PHYS.jump * 0.88; p.jumping = true; p.sprung = 0; p.buffer = 0; did.push("double"); }

  // Data Slam
  if (skills.slam && !p.ground && !p.slamming && i.downP && !p.climbing) { p.slamming = true; p.vx = 0; did.push("slam"); }

  // Gravity, wind and streams
  let g = p.vy < 0 ? (p.sprung > 0 || (i.jump && p.jumping) ? PHYS.gravityUp : PHYS.gravityCut) : PHYS.gravityDown;
  if (p.sprung > 0) p.sprung--;
  p.vy = Math.min(PHYS.maxFall, p.vy + g);
  p.gliding = !!(skills.glide && i.jump && p.vy > PHYS.glideFall && !p.slamming && !p.buffer);
  if (p.gliding) p.vy = PHYS.glideFall;
  if (p.slamming) { p.vy = PHYS.slam; p.vx = 0; }
  let push = 0;
  const box = p;
  for (const f of env.fields || []) if (overlap(box, f)) {
    if (f.fy) { p.vy = f.fy < 0 ? Math.max(f.max ?? -3.1, p.vy + f.fy) : p.vy + f.fy; if (p.vy < 0) { p.jumping = false; p.sprung = 2; } p.slamming = false; }
    push += f.fx || 0;
  }
  if (p.ground) {
    const under = map.at(col, Math.floor((p.y + p.h + 1) / T));
    if (under === ">") push += PHYS.belt;
    if (under === "<") push -= PHYS.belt;
  }

  if (moveX(p, p.vx + push, env)) { if (Math.abs(p.vx) > 0.5) did.push("wall"); p.vx = 0; }
  const falling = p.vy;
  // Riding: keep contact with a platform that is moving down
  const hit = moveY(p, p.vy, env, p.drop > 0);
  if (hit === "floor") {
    if (p.slamming) { p.slamming = false; did.push("slamLand"); }
    else if (!was && falling > 1.5) did.push("land");
    p.ground = true;
    p.jumping = false;
    p.sprung = 0;
    p.vy = 0;
  } else {
    p.ground = false;
    if (hit === "roof") { p.vy = 0; p.sprung = 0; }
  }
  for (const s of env.springs || []) if (falling > 0 && p.x + p.w > s.x && p.x < s.x + s.w && p.y + p.h >= s.y && p.y + p.h <= s.y + 13) {
    p.y = s.y - p.h;
    p.vy = -(s.power ?? PHYS.spring);
    p.sprung = 90;
    p.ground = false;
    p.on = null;
    p.coyote = 0;
    p.slamming = false;
    p.airJumps = skills.doubleJump ? 1 : 0;
    s.hit = true;
    did.push("spring");
  }
  return did;
}

function standsOnOneWay(p, env) {
  if (p.on) return true;
  const y = Math.floor((p.y + p.h + 1) / T), x0 = Math.floor((p.x + 0.01) / T), x1 = Math.floor((p.x + p.w - 0.01) / T);
  let some = false;
  for (let x = x0; x <= x1; x++) { if (env.map.solid(x, y)) return false; if (env.map.oneWay(x, y)) some = true; }
  return some;
}

export function touchesDeadly(p, map) {
  // A little smaller than the body, so grazing a spike is forgiven
  const x0 = Math.floor((p.x + 3) / T), x1 = Math.floor((p.x + p.w - 3) / T), y0 = Math.floor((p.y + 4) / T), y1 = Math.floor((p.y + p.h - 1) / T);
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (map.deadly(x, y)) {
    const ch = map.at(x, y), top = y * T;
    if (ch === "^" && p.y + p.h < top + 6) continue;
    if (ch === "~" && p.y + p.h < top + 7) continue;
    if (ch === "v" && p.y > top + 10) continue;
    return ch;
  }
  return null;
}
