// The cameras: behind the rider, around the menu, close to the shop's goods, and the opening shot.
// All of them glide from one place to the next, whatever the frame rate.
import * as THREE from 'three';
import { clamp, damp, lerp, smooth } from './utils.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export class Cameras {
  constructor(camera) { this.cam = camera; this.at = V(); this.look = V(); this.yaw = 0; this.back = 7; this.up = 2.7; this.fov = 60; this.shake = 0; this.kick = 0; this.time = 0; this.roll = 0; this.t = V(); this.l = V(); this.lift = 0; this.vel = V(); this.last = V(); this.wide = 0; }
  bump(v) { this.shake = Math.min(1, Math.max(this.shake, v)); }
  shift(dy, dz) { for (const v of [this.at, this.look, this.last]) { v.y += dy; v.z += dz; } }
  _finish(dt, fov, ground) {
    const c = this.cam, up = c.aspect < 1 ? lerp(1.34, 1, clamp((c.aspect - 0.45) / 0.55, 0, 1)) : 1; this.fov = damp(this.fov, Math.min(96, fov * up), 4, dt); this.shake = damp(this.shake, 0, 3.4, dt); this.time += dt;
    c.position.copy(this.at); if (ground !== undefined && c.position.y < ground) { c.position.y = ground; this.at.y = lerp(this.at.y, ground, 0.5); } const s = this.calm ? 0 : this.shake * this.shake, t = this.time * 31; c.position.x += Math.sin(t) * s * 0.16; c.position.y += Math.sin(t * 1.31 + 1) * s * 0.14; c.up.set(Math.sin(this.roll), Math.cos(this.roll), 0); c.lookAt(this.look); if (Math.abs(c.fov - this.fov) > 0.02) { c.fov = this.fov; c.updateProjectionMatrix(); } c.updateMatrixWorld();
    if (dt > 0) { this.vel.copy(c.position).sub(this.last).divideScalar(Math.max(dt, 0.004)); if (this.vel.lengthSq() > 10000) this.vel.setLength(100); } this.last.copy(c.position);
  }
  // r: the rider's state in the scene: { x, y, z, vx, vy, speed, heading, air, high, steer, boosting, crash }. far: 0 to 1, wider for Bigfoot
  chase(dt, r, far, floor, snap = false) {
    const k = (v) => (snap ? 1e4 : v), fast = clamp((r.speed - 14) / 30, 0, 1); this.wide = damp(this.wide, far, 1.4, dt); this.yaw = damp(this.yaw, clamp(r.heading, -1, 1) * 0.42, k(2.6), dt); this.lift = damp(this.lift, r.air ? clamp(r.high / 7, 0, 1) * 0.8 + 0.2 : 0, k(r.air ? 2.2 : 2.8), dt);
    const want = 5.5 + fast * 1.7 + this.lift * 3.4 + this.wide * 3.4 + (r.hunted || 0) * 2.4 + (r.boosting ? 0.7 : 0) + (r.crash ? 1.2 : 0); this.back = damp(this.back, want, k(2.4), dt); this.up = damp(this.up, 2.35 + fast * 0.25 + this.lift * 1.1 + this.wide * 1.2 + (r.hunted || 0) * 2.9 + (r.crash ? 0.7 : 0), k(2.6), dt);
    const sx = Math.sin(this.yaw), cz = Math.cos(this.yaw), slope = r.slope * this.back * 0.72; this.t.set(r.x - sx * this.back, r.y + this.up + slope, r.z + cz * this.back); this.l.set(r.x + sx * 6.5 + r.vx * 0.10, r.y + 0.95 - r.slope * 5.2 * (1 - this.lift * 0.35) - this.lift * 1.4, r.z - cz * 7.5);
    this.at.x = damp(this.at.x, this.t.x, k(9), dt); this.at.y = damp(this.at.y, this.t.y, k(r.air ? 7 : 11), dt); this.at.z = snap ? this.t.z : damp(this.at.z - this.moved, this.t.z, 14, dt); this.look.x = damp(this.look.x, this.l.x, k(11), dt); this.look.y = damp(this.look.y, this.l.y, k(r.air ? 9 : 12), dt); this.look.z = snap ? this.l.z : damp(this.look.z - this.moved, this.l.z, 14, dt);
    this.roll = damp(this.roll, this.calm ? 0 : -r.steer * 0.045 * (0.4 + fast), k(4), dt); if (snap) { this.fov = 58; } this._finish(dt, 57 + fast * 13 + (r.boosting ? 8 : 0) + this.wide * 4, floor);
  }
  // Glides to a place and looks at another one.
  hold(dt, at, look, fov, rate = 3, floor) { this.at.lerp(at, 1 - Math.exp(-rate * dt)); this.look.lerp(look, 1 - Math.exp(-rate * dt)); this.roll = damp(this.roll, 0, 3, dt); this._finish(dt, fov, floor); }
  set(at, look, fov) { this.at.copy(at); this.look.copy(look); this.fov = fov; this.roll = 0; this.last.copy(at); this.moved = 0; }
  // The opening: t from 0 to 1, from high over the summit down to the place behind the rider
  intro(dt, t, r, floor) {
    const a = smooth(0.08, 0.46, t), b = smooth(0.46, 0.98, t), ang = -0.42 - t * 0.5 + a * 3.3 + b * (Math.PI * 2 - 2.38), dist = lerp(lerp(13 - t * 6, 4.4, a), 5.6, b), h = lerp(lerp(3.1, 1.35, a), 2.4, b); this.t.set(r.x - Math.sin(ang) * dist, r.y + h, r.z + Math.cos(ang) * dist); this.l.set(r.x + b * 0.0, r.y + lerp(lerp(2.6, 1.25, a), 0.95, b) - r.slope * 5.2 * b, r.z - 7.5 * b); this.at.copy(this.t); this.look.copy(this.l); this.roll = 0; this.back = dist; this.up = h; this.yaw = 0; this.lift = 0; this._finish(dt, lerp(46, 57, b), floor);
  }
}
