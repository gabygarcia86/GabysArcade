// How the board moves: carving, sliding on ice, leaving the ground, turning in the air, landing and
// crashing. It runs in fixed steps, so a run feels the same at 30 and at 144 frames per second.
// Places are in the course's own metres: x to the right, s down the mountain, y up.
import { clamp, damp, wrapAngle, lerp } from '../core/utils.js';
import { RIDE, cruiseSpeed } from '../core/config.js';
import { SECTION } from '../generation/course.js';

export const STEP = 1 / 120;
const PI = Math.PI, TAU = PI * 2, BODY = 0.34; // the rider's half width
const CLEAN = { flip: 0.50, spin: 0.60 }, ROUGH = { flip: 1.02, spin: 1.12 }; // radians off that still count as a clean, or as a rough landing

export class Ride {
  constructor(course, emit = () => {}) { this.course = course; this.emit = emit; this.reset(); }
  reset(s = 6) {
    const c = this.course; Object.assign(this, { state: 'ride', s, x: c.center(s), vx: 0, vs: 12, vy: 0, heading: 0, steer: 0, edge: 0, slip: 0, lean: 0, speed: 12, boost: 1, boosting: false, hearts: RIDE.hearts, ghost: 1.5, air: 0, airTime: 0, spin: 0, flip: 0, spinV: 0, flipV: 0, grab: 0, grabTime: 0, grabKind: 0, switched: false, crash: 0, crashKind: '', stumble: 0, top: s, start: s, ramp: null, lastRamp: null, wantJump: 0, popped: 0, ice: 0, time: 0, nx: 0, ny: 1, ns: 0, landed: 0, peak: 0, near: new Set(), dead: false, slow: 0, topSpeed: 0, airFrom: 0, compress: 0 });
    this.y = c.surface(this.x, s); this.vy = -this.vs * 0.2; this.px = this.x; this.py = this.y; this.ps = s;
  }
  get distance() { return this.top - this.start; }
  get flying() { return this.state === 'air'; }

  step(input) {
    const dt = STEP, c = this.course; this.px = this.x; this.py = this.y; this.ps = this.s; this.time += dt;
    this.ghost = Math.max(0, this.ghost - dt); this.stumble = Math.max(0, this.stumble - dt); this.wantJump = Math.max(0, this.wantJump - dt); this.landed = Math.max(0, this.landed - dt);
    if (input.jump) this.wantJump = 0.16;
    if (this.state === 'ride') this._ride(dt, input); else if (this.state === 'air') this._fly(dt, input); else if (this.state === 'crash') this._tumble(dt);
    this.speed = Math.hypot(this.vx, this.vs, this.state === 'air' ? 0 : this.vy); this.topSpeed = Math.max(this.topSpeed, this.speed); this.top = Math.max(this.top, this.s);
    if (this.state !== 'crash' && !this.dead) this._collide(c);
  }

  _normal() { const c = this.course, e = 0.45, gx = (c.surface(this.x + e, this.s) - c.surface(this.x - e, this.s)) / (2 * e), gs = (c.surface(this.x, this.s + e) - c.surface(this.x, this.s - e)) / (2 * e), l = Math.hypot(gx, 1, gs); this.gx = gx; this.gs = gs; return l; }
  _easeNormal(k, dt) { const l = Math.hypot(this.gx, 1, this.gs); this.nx = damp(this.nx, -this.gx / l, k, dt); this.ny = damp(this.ny, 1 / l, k, dt); this.ns = damp(this.ns, -this.gs / l, k, dt); }

  _ride(dt, i) {
    const c = this.course, onRamp = !!this.ramp; this._normal(); this._easeNormal(16, dt); this.ice = damp(this.ice, onRamp && this.ramp.kind === 'ice' ? 0.6 : c.iceAt(this.x, this.s), 10, dt);
    const gx = clamp(this.gx, -1.2, 1.2), gs = clamp(this.gs, -1.2, 1.2), l2 = 1 + gx * gx + gs * gs, v = Math.hypot(this.vx, this.vs);
    // Turning: the nose swings toward where the player steers and comes back by itself
    this.steer = damp(this.steer, i.steer, 9, dt); const want = this.steer * RIDE.maxHeading, fast = clamp((v - 8) / 26, 0, 1), rate = lerp(RIDE.turnSlow, RIDE.turnFast, fast) * (Math.abs(i.steer) > 0.05 ? 1 : 0.75);
    const dh = clamp(want - this.heading, -rate * dt * (0.35 + Math.abs(want - this.heading) * 1.6), rate * dt * (0.35 + Math.abs(want - this.heading) * 1.6)); this.heading += dh; this.edge = damp(this.edge, clamp(dh / dt / rate, -1, 1) * 0.55 + this.steer * 0.45, 8, dt);
    this.lean = damp(this.lean, i.lean, 7, dt);
    // Gravity down the slope against drag. The drag is set so that the board settles at this distance's normal speed.
    const cruise = cruiseSpeed(this.distance) * (1 - this.slow), tuck = Math.max(0, this.lean), brake = Math.max(0, -this.lean); this.slow = damp(this.slow, 0, 0.35, dt);
    this.boosting = !!i.boost && this.boost > 0.02 && !brake; if (this.boosting) this.boost = Math.max(0, this.boost - dt / RIDE.boostSeconds); else this.boost = Math.min(1, this.boost + RIDE.boostRefill * dt);
    let k = RIDE.pull * 0.40 / (cruise * cruise) * lerp(1, RIDE.tuckDrag, tuck); if (this.boosting) k *= RIDE.boostDrag;
    k *= 1 + Math.max(0, v / cruise - 1.3) * 4;
    const hx = Math.sin(this.heading), hs = Math.cos(this.heading); let ax = -RIDE.pull * gx / l2, as = -RIDE.pull * gs / l2; ax -= k * v * this.vx; as -= k * v * this.vs;
    if (this.boosting) { ax += hx * RIDE.boostPush; as += hs * RIDE.boostPush; } if (tuck) { ax += hx * tuck * 1.3; as += hs * tuck * 1.3; }
    if (brake && v > 3) { const b = Math.min(RIDE.brake * brake * lerp(1, 0.4, this.ice), v / dt) / v; ax -= this.vx * b; as -= this.vs * b; }
    if (v < 7) { ax += hx * 5; as += hs * 5; } // never quite stands still
    this.vx += ax * dt; this.vs += as * dt;
    // The edge holds the board on its line. On ice it slides.
    const along = this.vx * hx + this.vs * hs, side = this.vx * hs - this.vs * hx, grip = lerp(RIDE.grip, RIDE.iceGrip, this.ice) * (this.stumble ? 0.5 : 1), kept = side * Math.exp(-grip * dt), lost = Math.abs(side) - Math.abs(kept); const fwd = Math.max(along + lost * 0.62, 2);
    this.vx = hx * fwd + hs * kept; this.vs = hs * fwd - hx * kept; this.slip = damp(this.slip, clamp(side / 9, -1.4, 1.4), 12, dt);
    this._border(dt);
    this.x += this.vx * dt; this.s += this.vs * dt; const was = this.ramp, y = c.surface(this.x, this.s), vg = (y - this.y) / dt; this.ramp = c.on; if (c.on) this.lastRamp = c.on;
    // Off the ground when it falls away faster than the board can follow. Legs swallow small bumps.
    const next = this.vy - RIDE.gravity * dt, lip = was && !this.ramp;
    if (this.wantJump) { this.wantJump = 0; const r = this.ramp || was, late = r && (this.s - r.s) / (r.shape.length * r.cos) > 0.62; this._launch(Math.max(this.vy, was || this.ramp ? this.vy : Math.min(vg, 3)) + RIDE.jump + (late ? RIDE.rampPop : 0), r, late); return; }
    if (next - vg > (lip ? 0.6 : was ? 0.4 : 2.6) && this.time > 0.6) { this._launch(this.vy, was, false); return; }
    this.compress = damp(this.compress, clamp((vg - this.vy) * 0.05, -0.5, 1), 10, dt); this.y = y; this.vy = lerp(this.vy, clamp(vg, -40, 30), 1 - Math.exp(-(this.ramp ? 70 : 26) * dt));
  }
  _border(dt) { // deep snow at the edge of the forest slows the board and turns it back
    const c = this.course, u = this.x - c.center(this.s), out = Math.abs(u) - c.params(this.s).width / 2 - 5; if (out <= 0) return;
    this.vx -= Math.sign(u) * Math.min(out * 3, 24) * dt; const d = Math.exp(-Math.min(out, 12) * 0.022 * dt * 6); this.vs *= d; this.vx *= d; this.offCourse = true;
  }
  _launch(vy, ramp, perfect) {
    this.state = 'air'; this.vy = Math.min(vy, 13); this.air = 0; this.airTime = 0; this.spin = 0; this.flip = 0; this.spinV = 0; this.flipV = 0; this.grab = 0; this.grabTime = 0; this.airFrom = this.y; this.peak = 0; this.ramp = null; this.fromRamp = ramp || null; this.perfect = perfect; this.airStart = this.s; this.boosting = false;
    this.y += 0.01; this.emit('launch', { ramp: this.fromRamp, perfect, vy });
  }

  _fly(dt, i) {
    const c = this.course; this.air += dt; this.airTime = this.air; this.vy -= RIDE.gravity * dt; this.steer = damp(this.steer, i.steer, 9, dt); this.lean = damp(this.lean, i.lean, 6, dt); this.edge = damp(this.edge, this.steer * 0.3, 5, dt); this.slip = damp(this.slip, 0, 4, dt); this.compress = damp(this.compress, 0, 6, dt); this.ice = 0;
    const top = cruiseSpeed(this.distance) * 1.6, v = Math.hypot(this.vx, this.vs); if (v > top) { const k = Math.exp(-0.5 * dt); this.vx *= k; this.vs *= k; }
    this.vx += this.steer * RIDE.airSteer * dt; if (!i.steer) this.vx *= Math.exp(-0.25 * dt); this.heading = damp(this.heading, clamp(Math.atan2(this.vx, this.vs), -RIDE.maxHeading, RIDE.maxHeading), 2.2, dt); this._border(dt);
    // Held keys turn the body. When they are let go, it finishes the turn to the nearest good landing by itself.
    const turn = (held, now, speed, full, vel) => {
      let want; if (held) want = held * speed; else { const e = Math.round(now / full) * full - now; want = Math.abs(e) < 0.02 ? 0 : clamp(e * 7, -speed * 0.85, speed * 0.85); } return damp(vel, want, held ? 9 : 13, dt);
    };
    this.spinV = turn(i.spin, this.spin, RIDE.spinSpeed * (this.grab > 0.5 ? 1.08 : 1), PI, this.spinV); this.flipV = turn(i.flip, this.flip, RIDE.flipSpeed * (this.grab > 0.5 ? 1.08 : 1), TAU, this.flipV);
    this.spin += this.spinV * dt; this.flip += this.flipV * dt;
    const g = i.grab && this.air > 0.12; if (g && !this.grabKind) this.grabKind = i.steer < -0.3 ? 2 : i.steer > 0.3 ? 3 : i.lean > 0.3 ? 4 : i.lean < -0.3 ? 5 : 1; this.grab = damp(this.grab, g ? 1 : 0, 11, dt); if (this.grab > 0.7) this.grabTime += dt; if (!g && this.grab < 0.1) this.grabKind = 0; if (this.grab > 0.7) this.lastGrab = this.grabKind;
    this.x += this.vx * dt; this.s += this.vs * dt; this.y += this.vy * dt; const y = c.surface(this.x, this.s), high = this.y - y; this.peak = Math.max(this.peak, high);
    if (high < 9) { this._normal(); this._easeNormal(high < 2.5 ? 7 : 2, dt); }
    if (high <= 0 && (this.vy < 0 || high < -0.5)) this._land(y);
  }

  _land(y) {
    const c = this.course, half = Math.round(this.spin / PI), spinOff = Math.abs(this.spin - half * PI), flipOff = Math.abs(wrapAngle(this.flip)), long = this.air > 0.42, turned = Math.abs(this.spin) > 0.9 || Math.abs(this.flip) > 0.9; this._normal(); this.ramp = c.on;
    const vg = this.gx * this.vx + this.gs * this.vs, hard = vg - this.vy; let how = 'clean'; if (turned || flipOff > CLEAN.flip) how = flipOff < CLEAN.flip && spinOff < CLEAN.spin ? 'clean' : flipOff < ROUGH.flip && spinOff < ROUGH.spin ? 'rough' : 'crash';
    if (how !== 'crash' && this.grab > 0.75) how = how === 'clean' && this.air > 0.5 ? 'rough' : how; // let go of the board before landing
    const info = { how, air: this.air, spin: this.spin, flip: this.flip, spins: half, flips: Math.round(this.flip / TAU), grabTime: this.grabTime, grabKind: this.lastGrab || 1, peak: this.peak, hard, perfect: this.perfect, ramp: this.fromRamp, long, length: this.s - this.airStart };
    this.y = y; this.vy = vg; this.lastGrab = 0; this.landing = info;
    if (how === 'crash') { this.emit('land', info); this._crash('fall', 1); return; }
    this.state = 'ride'; if (Math.abs(half) % 2) this.switched = !this.switched; this.landed = 0.5; this.compress = clamp(hard * 0.075, 0, 1); this.offSpin = this.spin - half * PI; this.offFlip = wrapAngle(this.flip); this.spin = 0; this.flip = 0; this.grab = 0; this.grabKind = 0; this.spinV = this.flipV = 0;
    const keep = how === 'clean' ? 1 : 0.84; this.vx *= keep; this.vs *= keep; if (how === 'rough') this.stumble = 0.7; this.emit('land', info);
  }

  _crash(kind, cost, from = null) {
    this.state = 'crash'; this.crash = 0; this.crashKind = kind; this.crashSpeed = Math.hypot(this.vx, this.vs); this.crashTime = kind === 'fall' ? 1.5 : kind === 'small' ? 1.45 : 1.9; this.boosting = false; this.ramp = null; this.hearts -= cost; this.crashSide = from ? Math.sign(this.x - from.x) || 1 : Math.sign(this.vx) || 1; this.crashFlip = this.flip; this.crashSpin = this.spin;
    if (from) { const big = kind === 'big'; this.vs = Math.max(this.vs, 6) * (big ? 0.16 : 0.45); this.vx = this.crashSide * (big ? 4.5 : 3); if (this.y - this.course.surface(this.x, this.s) < 0.3) this.vy = big ? 3.4 : 2.6; }
    if (this.hearts <= 0) { this.hearts = 0; this.dead = true; } this.emit('crash', { kind, thing: from, dead: this.dead, speed: this.crashSpeed });
  }
  _tumble(dt) {
    const c = this.course; this.crash += dt; this.vy -= RIDE.gravity * dt; this.x += this.vx * dt; this.s += this.vs * dt; this.y += this.vy * dt; const y = c.surface(this.x, this.s);
    if (this.y <= y) { this.y = y; this._normal(); const vg = this.gx * this.vx + this.gs * this.vs; this.vy = Math.max(vg, (vg - this.vy) * 0.22 + vg); if (this.vy - vg < 0.7) this.vy = vg; const k = Math.exp(-1.9 * dt); this.vx *= k; this.vs *= k; } this._easeNormal(6, dt); this.edge = damp(this.edge, 0, 5, dt); this.heading = damp(this.heading, 0, 1.5, dt);
    if (this.crash < this.crashTime) return; if (this.dead) { if (!this.over) { this.over = true; this.emit('over', {}); } return; }
    this.over = false; this.state = 'ride'; this.ghost = RIDE.ghostTime; this.spin = this.flip = this.spinV = this.flipV = 0; this.offSpin = this.offFlip = 0; this.slow = 0.35; this.vs = Math.max(this.vs, 9); this.vx *= 0.3; this.y = c.surface(this.x, this.s); this.vy = this.gs * this.vs; this.lean = 0; this.emit('up', {});
  }
  // Bigfoot got the rider.
  caught() { if (this.dead) return; this.dead = true; this.state = 'caught'; this.vx = this.vs = this.vy = 0; this.boosting = false; this.emit('caught', {}); }

  _collide(c) {
    const i = Math.floor(this.s / SECTION);
    for (let j = i - 1; j <= i + 1; j++) for (const t of c.section(j).things) {
      const ds = t.s - this.s; if (ds > 5 || ds < -5 || t.gone) continue; const dx = this.x - t.x; if (dx > 8 || dx < -8) continue;
      const R = t.r + BODY; let d, side = dx, along = ds;
      if (t.half) { const ca = Math.cos(t.rot), sa = Math.sin(t.rot), u = dx * ca + ds * sa, q = clamp(u, -t.half, t.half); side = dx - q * ca; along = ds - q * sa; } // a log or a fence: the nearest point on it
      d = Math.hypot(side, along);
      if (d < R + 1.25 && !t.half && t.hit !== 'burst' && !this.near.has(t.id) && this.state === 'ride' && Math.abs(along) < 0.7 && d > R && this.speed > 15 && !this.ghost && this.y < t.y + t.h) { this.near.add(t.id); if (this.near.size > 60) this.near.delete(this.near.values().next().value); this.emit('near', { thing: t }); }
      if (d > R || this.y > t.y + t.h) { if (d < R && t.hit !== 'burst' && this.state === 'air' && !this.near.has(t.id)) { this.near.add(t.id); this.emit('over it', { thing: t }); } continue; }
      if (t.hit === 'burst') { t.gone = true; this.emit('smash', { thing: t }); continue; }
      if (this.ghost) continue; this.near.add(t.id);
      const off = Math.abs(side) / R; if (t.hit === 'big' && off > 0.80 && this.state === 'ride') { this.vx += Math.sign(side || 1) * 5; this.vs *= 0.7; this.stumble = 0.8; this.ghost = 0.6; this.emit('scrape', { thing: t }); continue; }
      this._crash(t.hit, t.hit === 'big' ? 2 : 1, t); return;
    }
  }
}
