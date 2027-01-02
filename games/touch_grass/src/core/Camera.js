// The camera: behind the robot during a game, slowly around it in the main menu, and close to it in the workshop.
import * as THREE from 'three';
import { CAMERA } from '../config.js';
import { clamp, damp, lerp, wrapAngle } from './utils.js';

const at = new THREE.Vector3();

export class CameraRig {
  constructor(camera) {
    this.camera = camera;
    this.mode = 'menu';
    this.yaw = 0; // the way the camera looks, seen from above
    this.pitch = 0.18;
    this.zoom = 1; // of the player's distance
    this.distance = CAMERA.distance;
    this.pos = new THREE.Vector3();
    this.focus = new THREE.Vector3();
    this.vel = new THREE.Vector3();
    this.last = new THREE.Vector3();
    this.time = 0;
    this.idle = 9;
    this.shake = 0;
    this.show = { yaw: 0.5, pitch: 0.08, dist: 3, part: 'all' };
    this.fresh = true;
    this.gag = { up: 0, dist: 1, pitch: 0 }; // what a gag in the main menu asks for
  }
  set(mode) { if (mode !== this.mode) { this.mode = mode; this.blend = this.fresh ? 1 : 0; this.from = { pos: this.pos.clone(), focus: this.focus.clone(), fov: this.camera.fov }; } }
  behind(yaw, pitch = 0.2) { this.yaw = yaw; this.pitch = pitch; }
  look(dx, dy) { if (!dx && !dy) return; this.yaw = wrapAngle(this.yaw - dx); this.pitch = clamp(this.pitch + dy, CAMERA.minPitch, CAMERA.maxPitch); this.idle = 0; }
  wheel(v) { if (this.mode === 'shop') this.show.dist = clamp(this.show.dist * (1 + v * 0.1), 1.1, 4.4); else this.distance = clamp(this.distance * (1 + v * 0.09), CAMERA.near, CAMERA.far); }
  shift(dx, dz) { for (const v of [this.pos, this.focus, this.last, this.from?.pos, this.from?.focus]) if (v) { v.x += dx; v.z += dz; } }

  // r: the robot's place in the scene and what it does. ground: the height at a place in the scene
  update(dt, r, ground) {
    const c = this.camera;
    this.time += dt;
    this.idle += dt;
    let fov = CAMERA.fov, d, y, p, a, soft = 1000;
    if (this.mode === 'play') {
      // left alone, it swings gently behind the robot, so that nobody has to steer it on a phone
      if (this.idle > 1.2 && r.speed > 1 && !r.touching) this.yaw = wrapAngle(this.yaw + Math.sin(wrapAngle(r.yaw - this.yaw)) * dt * 0.75 * clamp(r.speed / 5, 0, 1) * clamp(this.idle - 1.2, 0, 1) * (this.follow ?? 1));
      a = this.yaw;
      p = this.pitch;
      d = this.distance * (r.touching ? 0.86 : 1);
      y = lerp(CAMERA.height, 0.8, this.low = damp(this.low ?? 0, r.touching ? 1 : r.rolling ? 0.7 : 0, 4, dt));
      fov = lerp(CAMERA.fov, CAMERA.runFov, clamp((r.speed - 2.2) / 3.5, 0, 1));
      soft = 16;
    } else if (this.mode === 'shop') {
      const s = this.show, k = { all: [0.86, 1], head: [1.42, 0.5], upper: [1.12, 0.7], legs: [0.45, 0.72], back: [1.12, 0.8] }[s.part] || [0.86, 1];
      a = r.yaw + Math.PI + s.yaw;
      p = s.pitch;
      d = this.shopD = damp(this.shopD ?? 3, s.dist * k[1], 5, dt);
      y = this.shopY = damp(this.shopY ?? 0.86, k[0], 5, dt);
      fov = 40;
    } else if (this.mode === 'over') {
      a = this.yaw + this.time * 0.05; p = 0.12; d = 4.4; y = 1.0;
    } else { // the main menu: a slow walk around the robot, low in the grass
      const t = this.time * 0.045;
      a = r.yaw + Math.PI + 0.55 + Math.sin(t) * 0.95;
      p = 0.02 + 0.07 * (0.5 + 0.5 * Math.sin(this.time * 0.07));
      d = 3.5 + 0.5 * Math.sin(this.time * 0.052 + 1);
      y = 1.02 + this.gag.up;
      d *= this.gag.dist;
      p += this.gag.pitch;
      fov = 44;
    }
    at.set(r.x, r.y + y, r.z);
    if (this.fresh) this.focus.copy(at);
    const f = this.focus;
    f.x = damp(f.x, at.x, soft, dt); f.z = damp(f.z, at.z, soft, dt); f.y = damp(f.y, at.y, Math.min(soft, 9), dt);
    const wide = c.aspect < 1.2 ? 1.25 : 1, cp = Math.cos(p);
    this.d = damp(this.d ?? d, d * wide, 7, dt);
    this.pos.set(f.x - Math.sin(a) * cp * this.d, f.y + Math.sin(p) * this.d, f.z - Math.cos(a) * cp * this.d);
    const floor = ground(this.pos.x, this.pos.z) + (this.mode === 'play' ? 0.34 : 0.42);
    if (this.pos.y < floor) this.pos.y = floor;
    if ((this.blend ?? 1) < 1) { // flies over from where it was
      this.blend = Math.min(1, this.blend + dt / 1.1);
      const e = this.blend * this.blend * (3 - 2 * this.blend);
      this.pos.lerpVectors(this.from.pos, this.pos, e);
      f.lerpVectors(this.from.focus, f, e);
      fov = lerp(this.from.fov, fov, e);
      this.pos.y = Math.max(this.pos.y, ground(this.pos.x, this.pos.z) + 0.34);
    }
    this.shake = Math.max(0, this.shake - dt * 2.5);
    c.position.copy(this.pos);
    if (this.shake > 0) { const s = this.shake * this.shake * 0.05, t = this.time * 38; c.position.x += Math.sin(t) * s; c.position.y += Math.sin(t * 1.3 + 1) * s; }
    c.lookAt(f);
    const v = this.fresh || this.mode !== 'play' ? fov : damp(c.fov, fov, 4, dt);
    if (Math.abs(v - c.fov) > 0.01) { c.fov = v; c.updateProjectionMatrix(); }
    c.updateMatrixWorld();
    if (dt > 0) this.vel.copy(c.position).sub(this.last).divideScalar(dt);
    if (this.fresh || this.vel.lengthSq() > 900) this.vel.set(0, 0, 0);
    this.last.copy(c.position);
    this.fresh = false;
  }
}
