/* The player: a smooth first-person walker with a floor, a little weight and no jump. */
import * as THREE from "three";
import { PLAYER } from "./config.js";
import { clamp, damp } from "./core/util.js";

export class Player {
  constructor(game) {
    this.game = game;
    this.pos = new THREE.Vector3(); // the feet
    this.vel = new THREE.Vector3();
    this.dir = new THREE.Vector3(0, 0, -1);
    this.yaw = 0; this.pitch = 0;
    this.eye = PLAYER.eye;
    this.grip = 1; // 1 is carpet, 0.1 is banana peel
    this.pace = 1;
    this.walked = 0; this.bob = 0;
    this.shake = 0;
    this.roll = 0;
  }
  place(x, y, z, yaw) { this.pos.set(x, y, z); this.vel.set(0, 0, 0); this.yaw = yaw; this.pitch = 0; this.aim(); }
  aim() { const c = Math.cos(this.pitch); this.dir.set(-Math.sin(this.yaw) * c, Math.sin(this.pitch), -Math.cos(this.yaw) * c); }
  shove(x, z, up = 0) { this.vel.x += x; this.vel.z += z; if (up) this.vel.y = Math.max(this.vel.y, up); }
  get moving() { return Math.hypot(this.vel.x, this.vel.z) > 0.4; }

  update(dt, input) {
    const world = this.game.world;
    this.yaw -= input.look.x; this.pitch = clamp(this.pitch - input.look.y, -1.35, 1.35);
    this.aim();

    // wish direction, eased by grip
    const s = Math.sin(this.yaw), c = Math.cos(this.yaw);
    let mx = input.move.x, my = input.move.y;
    const len = Math.hypot(mx, my);
    if (len > 1) { mx /= len; my /= len; }
    const speed = PLAYER.speed * this.pace;
    const wx = (mx * c + my * s) * speed, wz = (-mx * s + my * c) * speed;
    const k = 1 - Math.exp(-PLAYER.accel * (this.air ? 0.12 : this.grip) * dt);
    this.vel.x += (wx - this.vel.x) * k; this.vel.z += (wz - this.vel.z) * k;

    // move in small steps so nothing is skipped
    const dist = Math.hypot(this.vel.x, this.vel.z) * dt, n = Math.max(1, Math.ceil(dist / 0.12));
    const before = { x: this.pos.x, z: this.pos.z };
    this.touching = null;
    for (let i = 0; i < n; i++) {
      this.pos.x += (this.vel.x * dt) / n; this.pos.z += (this.vel.z * dt) / n;
      this.touching = world.collide(this.pos, PLAYER.radius, this.pos.y) || this.touching;
    }
    const dx = this.pos.x - before.x, dz = this.pos.z - before.z;
    if (this.touching && dt > 0) { this.vel.x = damp(this.vel.x, dx / dt, 20, dt); this.vel.z = damp(this.vel.z, dz / dt, 20, dt); }

    // floor, steps and falling
    const ground = world.ground(this.pos, this.pos.y);
    if (this.vel.y > 0 || this.pos.y > ground + 0.32) {
      this.vel.y -= 13 * dt;
      this.pos.y += this.vel.y * dt;
      this.air = true;
      if (this.pos.y <= ground && this.vel.y <= 0) { if (this.vel.y < -4) this.game.audio.play("thud", { vol: 0.5 }); this.pos.y = ground; this.vel.y = 0; this.air = false; world.current.landed?.(); }
    } else { this.air = false; this.vel.y = 0; this.pos.y = damp(this.pos.y, ground, 16, dt); }

    // footsteps and a gentle sway
    const pace = Math.hypot(dx, dz);
    if (!this.air) this.walked += pace;
    if (this.walked > 1.45 && len > 0.1) { this.walked = 0; this.game.audio.play("step", { floor: world.current.floorSound || "carpet", vol: 0.6 }); }
    const going = !this.air && pace / Math.max(dt, 1e-4) > 1 && this.grip > 0.5 ? 1 : 0;
    this.sway = damp(this.sway || 0, going && this.game.settings.bob !== false ? 1 : 0, 8, dt);
    this.bob += pace * 4.3;
    this.shake = Math.max(0, this.shake - dt * 1.6);

    const cam = this.game.gfx.camera;
    const q = this.shake * this.shake * 0.05;
    cam.position.set(this.pos.x + (Math.random() - 0.5) * q, this.pos.y + this.eye + Math.sin(this.bob) * 0.016 * this.sway + (Math.random() - 0.5) * q, this.pos.z + (Math.random() - 0.5) * q);
    cam.rotation.set(this.pitch, this.yaw, this.roll, "YXZ");
  }
}
