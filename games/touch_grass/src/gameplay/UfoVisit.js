// The visitors of Zen Mode. Every 5 to 8 minutes a group of flying saucers comes in over the horizon, searches the
// field with its spotlights for about a minute and shoots off again. On some visits one of them finds the robot, stays
// above it and keeps its light on it for a while. It is only something to see: it gives and takes no points.
// This file decides where they fly and where their lights point, in metres of the world. world/Ufos.js draws them.
import { UFO } from '../config.js';
import { clamp, damp, lerp, wrapAngle } from '../core/utils.js';

export class UfoVisit {
  constructor(random = Math.random) {
    this.random = random;
    this.onArrive = this.onLock = this.onLeave = null;
    this.reset();
  }
  _r(a = 0, b = 1) { return a + this.random() * (b - a); }
  // A new run: nobody is here, and the first visit is a few minutes away
  reset() { this.ships = []; this.phase = 'away'; this.t = 0; this.wait = this._r(...UFO.every); this.found = null; }
  get here() { return this.phase !== 'away'; }

  // o: { x, z (the robot), yaw (where the camera looks), count, ground(x, z) }
  begin(o) {
    this.phase = 'here';
    this.t = 0;
    this.stay = this._r(...UFO.lasts);
    // the one that finds the robot: from when, and for how long
    this.last = null;
    this.follow = this.random() < UFO.follow.chance ? { at: this._r(...UFO.follow.after), for: this._r(...UFO.follow.lasts) } : null;
    this.found = null;
    const from = o.yaw + this._r(-0.45, 0.45);
    this.ships = Array.from({ length: o.count }, (_, i) => {
      const a = from + this._r(-0.22, 0.22), d = this._r(1300, 1800), x = o.x + Math.sin(a) * d, z = o.z + Math.cos(a) * d;
      const s = { id: i, state: 'in', late: i * this._r(0.15, 0.55), x, z, y: o.ground(x, z) + this._r(130, 260), vx: 0, vy: 0, vz: 0, leanX: 0, leanZ: 0, turn: this._r(0, 6.28), beam: 0, lock: 0, tx: x, tz: z, ty: 0, radius: 5, seed: this.random(), clock: this._r(0, 50), goal: null, next: 0 };
      this._goal(s, o);
      return s;
    });
    this.onArrive?.();
  }
  // Ends the visit early or on time: the lights go out, and one after the other they shoot away
  leave(o) {
    if (this.phase !== 'here') return;
    this.phase = 'leaving';
    this.found = null;
    const yaw = o.yaw + this._r(-0.5, 0.5);
    for (const s of this.ships) { s.state = 'out'; s.late = this._r(0.7, 2.6); s.age = 0; s.away = yaw + this._r(-0.55, 0.55); s.climb = this._r(0.10, 0.30); }
    this.onLeave?.(Math.min(...this.ships.map((s) => s.late)));
  }

  // Somewhere new to search: mostly where the player is looking, and not where another one already is
  _goal(s, o) {
    let best = null, room = -1;
    for (let k = 0; k < 5; k++) {
      const a = o.yaw + (s.id % 4 === 3 ? this._r(-Math.PI, Math.PI) : this._r(-0.62, 0.62)), d = this._r(...UFO.distance), x = o.x + Math.sin(a) * d, z = o.z + Math.cos(a) * d;
      const near = Math.min(400, ...this.ships.filter((q) => q !== s && q.goal).map((q) => Math.hypot(q.goal.x - x, q.goal.z - z)));
      if (near > room) { room = near; best = { x, z, up: this._r(...UFO.height) + d * 0.035 }; }
    }
    s.goal = best;
    s.next = this._r(4.5, 8.5);
    s.fast = this.random() < 0.3; // now and then one darts
  }

  // dt: 0 while the game is paused. o: as in begin(), and may: a visit can start now
  update(dt, o) {
    if (!(dt > 0)) return;
    if (this.phase === 'away') {
      if (!o.may) return;
      this.wait -= dt;
      if (this.wait <= 0) this.begin(o);
      return;
    }
    this.t += dt;
    // how fast the robot moves, so that the light can aim a little ahead
    const was = this.last || o;
    this.runX = damp(this.runX || 0, clamp((o.x - was.x) / dt, -8, 8), 4, dt);
    this.runZ = damp(this.runZ || 0, clamp((o.z - was.z) / dt, -8, 8), 4, dt);
    this.last = { x: o.x, z: o.z };
    if (this.phase === 'here') {
      const F = this.follow;
      if (F && !this.found && !F.done && this.t > F.at) this.found = this.ships.filter((s) => s.state === 'search').sort((a, b) => Math.hypot(a.x - o.x, a.z - o.z) - Math.hypot(b.x - o.x, b.z - o.z))[0] || null;
      if (this.found?.locked) F.for -= dt;
      if (this.found && F.for < 0) { F.done = true; this.found.locked = false; this._goal(this.found, o); this.found = null; }
      if (this.t > this.stay) this.leave(o);
    }
    for (const s of this.ships) this._fly(s, dt, o);
    if (this.phase === 'leaving') {
      this.ships = this.ships.filter((s) => s.state !== 'gone');
      if (!this.ships.length) { this.phase = 'away'; this.wait = this._r(...UFO.every); }
    }
  }

  _fly(s, dt, o) {
    s.clock += dt;
    s.turn += dt * 0.35;
    const floor = o.ground(s.x, s.z), mine = s === this.found;
    let wx = 0, wy = 0, wz = 0, quick = 1.6;
    if (s.state === 'out') {
      s.late -= dt;
      if (s.late < 0) { // a short tilt, and it's gone
        s.age += dt;
        const v = 30 + 1100 * s.age * s.age, c = Math.cos(s.climb);
        wx = Math.sin(s.away) * c * v; wz = Math.cos(s.away) * c * v; wy = Math.sin(s.climb) * v;
        quick = 7;
        if (s.age > 3.2) s.state = 'gone';
      } else wy = 2.5;
    } else if (s.late > 0) { s.late -= dt; } else {
      if (s.state === 'search' && !mine) { s.next -= dt; if (s.next < 0) this._goal(s, o); }
      const g = mine ? { x: o.x + this.runX * 0.5 + Math.sin(s.seed * 6.28) * 3.2, z: o.z + this.runZ * 0.5 + Math.cos(s.seed * 6.28) * 3.2, up: UFO.follow.height } : s.goal;
      const dx = g.x - s.x, dz = g.z - s.z, dy = o.ground(g.x, g.z) * 0.6 + floor * 0.4 + g.up - s.y, d = Math.hypot(dx, dz), most = s.state === 'in' ? 420 : mine ? 34 : s.fast ? 62 : 20, k = Math.min(most, d * (s.state === 'in' ? 1.15 : mine ? 1.5 : 0.8)) / Math.max(d, 0.01);
      wx = dx * k; wz = dz * k; wy = clamp(dy * (s.state === 'in' ? 1.1 : 0.9), -120, 30);
      quick = s.state === 'in' ? 3 : mine ? 2.6 : 1.5;
      if (s.state === 'in' && d < 26) s.state = 'search';
      for (const q of this.ships) { // they keep clear of each other
        if (q === s || q.state === 'out' || q.late > 0) continue;
        const ex = s.x - q.x, ez = s.z - q.z, e = Math.hypot(ex, ez) || 0.01, push = clamp(30 - e, 0, 30) * (mine ? 0.3 : 1.6);
        if (push > 0) { wx += (ex / e) * push; wz += (ez / e) * push; quick = Math.max(quick, 2.4); }
      }
    }
    const ax = s.vx, az = s.vz;
    s.vx = damp(s.vx, wx, quick, dt); s.vy = damp(s.vy, wy, quick, dt); s.vz = damp(s.vz, wz, quick, dt);
    s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt;
    s.y = Math.max(s.y, o.ground(s.x, s.z) + 12);
    // it leans into every change of speed, and wobbles a little while it hovers
    const lean = (v, a) => clamp(v * 0.006 + ((v - a) / dt) * 0.006, -0.42, 0.42);
    s.leanX = damp(s.leanX, lean(s.vx, ax) + Math.sin(s.clock * 1.3) * 0.035, 4, dt);
    s.leanZ = damp(s.leanZ, lean(s.vz, az) + Math.cos(s.clock * 1.1) * 0.035, 4, dt);

    // ---- the spotlight
    const up = s.y - floor;
    let tx, tz, slow = 2.4;
    if (mine) {
      const w = s.locked ? 0.5 : 2; // it searches around the robot for a moment, then it has it
      tx = o.x + this.runX * 0.3 + Math.sin(s.clock * 1.1) * w; tz = o.z + this.runZ * 0.3 + Math.cos(s.clock * 0.9) * w; slow = s.locked ? 2.1 : 1.8;
      if (!s.locked && Math.hypot(s.tx - o.x, s.tz - o.z) < 2.8 && Math.hypot(s.x - o.x, s.z - o.z) < 16) { s.locked = true; this.onLock?.(s); }
    } else {
      const w = up * 0.85;
      tx = s.x + s.vx * 0.5 + (Math.sin(s.clock * 0.62 + s.seed * 9) * 0.75 + Math.sin(s.clock * 1.37) * 0.25) * w;
      tz = s.z + s.vz * 0.5 + (Math.cos(s.clock * 0.47 + s.seed * 7) * 0.75 + Math.sin(s.clock * 1.13 + 2) * 0.25) * w;
    }
    if (s.state === 'in') { s.tx = tx; s.tz = tz; } else { s.tx = damp(s.tx, tx, slow, dt); s.tz = damp(s.tz, tz, slow, dt); }
    const far = Math.hypot(s.tx - s.x, s.tz - s.z), reach = up * 1.3; // never flatter than this
    if (far > reach) { s.tx = s.x + ((s.tx - s.x) / far) * reach; s.tz = s.z + ((s.tz - s.z) / far) * reach; }
    s.ty = o.ground(s.tx, s.tz);
    s.radius = damp(s.radius, mine ? UFO.follow.radius : lerp(4.5, 7, s.seed), 1.5, dt);
    s.lock = damp(s.lock, s.locked ? 1 : 0, 3, dt);
    s.beam = damp(s.beam, s.state === 'search' ? 1 : 0, s.state === 'out' ? 9 : 2.2, dt);
  }
  // How near the nearest one is (0 to 1), and on which side, for the sound
  hear(x, z, yaw) {
    let near = 0, side = 0;
    for (const s of this.ships) {
      if (s.late > 0 && s.state === 'in') continue;
      const d = Math.hypot(s.x - x, s.z - z, s.y * 0.5), v = 1 / (1 + (d / 42) ** 2);
      if (v > near) { near = v; side = Math.sin(wrapAngle(Math.atan2(s.x - x, s.z - z) - yaw)) * -clamp(Math.hypot(s.x - x, s.z - z) / 30, 0, 1); }
    }
    return { near, side, lock: this.found?.lock || 0 };
  }
}
