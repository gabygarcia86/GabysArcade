// How the robot moves: walking, running, jumping, rolling and crawling while it touches the grass. Places are in
// the world's own metres. It decides what the robot does; RobotAnimator.js decides what that looks like.
import { MOVE } from '../config.js';
import { clamp, damp, smooth, TAU, wrapAngle } from '../core/utils.js';

const BALL = 0.42; // radius of the rolled-up robot: how far one turn takes it
const TURNS = 2; // turns in one roll

export class RobotController {
  constructor() { this.world = null; this.scatter = null; this.chunks = null; this.events = {}; this.place(0, 0, 0); }
  place(x, z, yaw = 0) {
    Object.assign(this, { x, z, yaw, vx: 0, vz: 0, vy: 0, y: 0, speed: 0, turning: 0, grounded: true, touching: false, rolling: false, roll: 0, rollTo: 0, recover: 0, air: 0, late: 0, wantJump: 0, moved: 0, hold: 0 });
    if (this.world) { this.y = this.ground(x, z); this.here = this.world.at(x, z); }
  }
  // The ground including the stones, which stick out a little
  ground(x, z) { const d = this.world.paths.distance(x, z); return this.world.height(x, z, d) + 0.03 * smooth(0.0, -0.35, d); }

  // wish: { x, z (a direction in the world, up to 1 long), run, jump (pressed), roll (held), rollPressed, touch (held) }
  update(dt, wish) {
    const M = MOVE, E = this.events, amount = Math.min(1, Math.hypot(wish.x, wish.z));
    this.wantJump = wish.jump ? M.buffer : this.wantJump - dt;
    this.late = this.grounded ? M.coyote : this.late - dt;
    this.recover = Math.max(0, this.recover - dt);
    this.touching = !!wish.touch && this.grounded && !this.rolling && this.recover <= 0.1;
    this.hold = this.touching ? this.hold + dt : 0;

    // ---- rolling
    if (!this.rolling && wish.rollPressed && this.grounded && this.recover < 0.12) {
      this.rolling = true;
      this.touching = false;
      this.roll %= TAU;
      if (amount > 0.2) this.yaw += clamp(wrapAngle(Math.atan2(wish.x, wish.z) - this.yaw), -1.2, 1.2);
      this.roll = 0;
      this.rollTo = TAU * TURNS;
      E.roll?.();
    }
    if (!this.rolling && this.wantJump > 0 && this.late > 0) {
      this.vy = M.jump;
      this.grounded = false;
      this.late = this.wantJump = 0;
      this.touching = false;
      E.jump?.();
    }

    // ---- where to
    const was = this.yaw;
    if (this.rolling) {
      if (amount > 0.2) this.yaw += clamp(wrapAngle(Math.atan2(wish.x, wish.z) - this.yaw), -2.4 * dt, 2.4 * dt);
      const s = damp(this.speed, M.roll, 10, dt);
      this.vx = Math.sin(this.yaw) * s;
      this.vz = Math.cos(this.yaw) * s;
    } else {
      const top = this.touching ? M.touch : wish.run ? M.run : M.walk, slow = this.recover > 0 ? 0.6 : 1, k = this.grounded ? (amount > 0.05 ? M.accelerate : M.accelerate * 1.25) : M.airControl;
      if (this.grounded || amount > 0.05) { this.vx = damp(this.vx, wish.x * top * slow, k, dt); this.vz = damp(this.vz, wish.z * top * slow, k, dt); }
      if (amount > 0.08) { const a = wrapAngle(Math.atan2(wish.x, wish.z) - this.yaw); this.yaw += a * (1 - Math.exp(-(this.grounded ? (this.touching ? M.turn * 0.4 : M.turn) : 4) * dt)); }
    }
    this.yaw = wrapAngle(this.yaw);
    this.turning = damp(this.turning, wrapAngle(this.yaw - was) / Math.max(dt, 0.004), 14, dt);

    // ---- moving, and what stands in the way
    const ox = this.x, oz = this.z;
    this.x += this.vx * dt;
    this.z += this.vz * dt;
    if (this.scatter?.collide(this, M.radius, this.chunks) && dt > 0) { // only the part along the obstacle is left
      const nx = this.x - ox - this.vx * dt, nz = this.z - oz - this.vz * dt, l = Math.hypot(nx, nz);
      if (l > 1e-5) { const into = (this.vx * nx + this.vz * nz) / l; if (into < 0) { this.vx -= (nx / l) * into; this.vz -= (nz / l) * into; if (into < -3.5 && this.rolling) { this._stopRoll(); E.bump?.(); } } }
    }
    this.moved = Math.hypot(this.x - ox, this.z - oz);
    this.speed = dt > 0 ? Math.min(Math.hypot(this.vx, this.vz), this.moved / dt + 0.5) : 0;
    if (this.rolling) {
      this.roll += Math.max(this.moved, M.roll * dt * 0.35) / BALL;
      if (this.roll >= this.rollTo) { if (wish.roll) { this.roll -= TAU * TURNS; E.roll?.(true); } else this._stopRoll(); }
    }

    // ---- up and down
    this.here = this.world.at(this.x, this.z);
    const g = this.ground(this.x, this.z);
    if (this.grounded) { this.y = g; this.vy = 0; } else {
      this.vy -= M.gravity * dt;
      this.y += this.vy * dt;
      this.air += dt;
      if (this.y <= g && this.vy <= 0) { const v = -this.vy; this.y = g; this.vy = 0; this.grounded = true; this.air = 0; E.land?.(v); }
    }
  }
  _stopRoll() { this.rolling = false; this.roll = 0; this.recover = MOVE.recoverSeconds; }
  get handsDown() { return this.touching && this.hold > 0.28; }
}
