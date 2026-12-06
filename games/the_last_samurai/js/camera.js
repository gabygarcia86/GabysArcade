// Third-person camera: mouse/touch/gamepad orbit, zoom, lock-on framing, collision avoidance
// against tall level colliders and the terrain, trauma-based shake, and scripted cinematic shots.
import * as THREE from 'three';
import { clamp, damp, dampAngle, smoothstep, lerp, noise2, angleDiff } from './utils.js';

const _v = new THREE.Vector3();
const _look = new THREE.Vector3();

export class CameraRig {
  constructor(game, camera) {
    this.game = game;
    this.camera = camera;
    this.yaw = 0;
    this.pitch = 0.32;
    this.dist = 5.6;
    this.curDist = 5.6;
    this.target = new THREE.Vector3();
    this.trauma = 0;
    this.shakeT = 0;
    this.shots = null;
    this.orbitCfg = null;
    this.idleLook = 0;
    // The yaw movement input is read against. It follows the camera, except that on touch it
    // holds still while the thumb is on the stick (see update).
    this.inputYaw = 0;
    this.fovBase = 60;
    this.fovKick = 0;
  }

  get forward() { return new THREE.Vector3(Math.sin(this.yaw), 0, Math.cos(this.yaw)); }
  get right() { return new THREE.Vector3(-Math.cos(this.yaw), 0, Math.sin(this.yaw)); }
  get moveForward() { return new THREE.Vector3(Math.sin(this.inputYaw), 0, Math.cos(this.inputYaw)); }
  get moveRight() { return new THREE.Vector3(-Math.cos(this.inputYaw), 0, Math.sin(this.inputYaw)); }

  shake(amount) {
    const s = this.game.save.settings.shake ?? 1;
    this.trauma = clamp(this.trauma + amount * s, 0, 1);
  }
  kickFov(a) { this.fovKick = Math.max(this.fovKick, a); }

  snapBehind(yaw) {
    this.yaw = yaw;
    this.inputYaw = yaw;
    this.pitch = 0.3;
    const p = this.game.player;
    if (p) this.target.set(p.pos.x, p.pos.y + 1.55, p.pos.z);
    this.curDist = this.dist;
    this._place(1);
  }

  // shots: [{ from:{pos,look}, to:{pos,look}, dur }], positions as arrays or Vector3.
  cinematic(shots, onEnd) {
    this.shots = shots.map((s) => ({
      ...s,
      fp: new THREE.Vector3(...(s.from.pos.isVector3 ? s.from.pos.toArray() : s.from.pos)),
      fl: new THREE.Vector3(...(s.from.look.isVector3 ? s.from.look.toArray() : s.from.look)),
      tp: new THREE.Vector3(...((s.to || s.from).pos.isVector3 ? (s.to || s.from).pos.toArray() : (s.to || s.from).pos)),
      tl: new THREE.Vector3(...((s.to || s.from).look.isVector3 ? (s.to || s.from).look.toArray() : (s.to || s.from).look)),
    }));
    this.shotIndex = 0;
    this.shotT = 0;
    this.onShotsEnd = onEnd;
  }
  skipCinematic() {
    if (!this.shots) return;
    this.shots = null;
    const cb = this.onShotsEnd;
    this.onShotsEnd = null;
    if (cb) cb();
  }
  orbit(center, radius, height, speed = 0.05) {
    this.orbitCfg = { center: center.clone(), radius, height, speed, a: 0 };
  }
  stopOrbit() { this.orbitCfg = null; }

  update(dt, input) {
    const cam = this.camera;
    if (this.shots) {
      const s = this.shots[this.shotIndex];
      this.shotT += dt;
      const t = smoothstep(0, 1, clamp(this.shotT / s.dur, 0, 1));
      cam.position.lerpVectors(s.fp, s.tp, t);
      _look.lerpVectors(s.fl, s.tl, t);
      this._applyShake(dt);
      cam.lookAt(_look);
      if (this.shotT >= s.dur) {
        this.shotIndex++;
        this.shotT = 0;
        if (this.shotIndex >= this.shots.length) {
          this.shots = null;
          const cb = this.onShotsEnd;
          this.onShotsEnd = null;
          if (cb) cb();
        }
      }
      this._fov(dt);
      return;
    }
    if (this.orbitCfg) {
      const o = this.orbitCfg;
      o.a += dt * o.speed;
      cam.position.set(o.center.x + Math.cos(o.a) * o.radius, o.center.y + o.height, o.center.z + Math.sin(o.a) * o.radius);
      cam.lookAt(o.center.x, o.center.y + 1.5, o.center.z);
      this._fov(dt);
      return;
    }
    const p = this.game.player;
    if (!p) return;
    const set = this.game.save.settings;
    const sens = (set.sensitivity || 1) * (input.usingTouch ? 1.4 : 1);
    if (input.look.x || input.look.y) this.idleLook = 0;
    else this.idleLook += dt;
    this.yaw -= input.look.x * 0.0024 * sens;
    this.pitch += input.look.y * 0.0019 * sens * (set.invertY ? -1 : 1);
    this.pitch = clamp(this.pitch, -0.3, 1.15);
    if (input.zoom) this.dist = clamp(this.dist + input.zoom * 0.6, 3, 9.5);

    // Lock-on keeps the target framed beside the player.
    const tgt = p.lockTarget;
    if (tgt && tgt.alive) {
      const want = Math.atan2(tgt.pos.x - p.pos.x, tgt.pos.z - p.pos.z);
      this.yaw = dampAngle(this.yaw, want, 5, dt);
      const dd = p.distTo(tgt);
      this.pitch = damp(this.pitch, clamp(0.18 + (tgt.boss ? 0.1 : 0) + 3 / (dd + 4) * 0.1, 0.1, 0.5), 3, dt);
    } else if (input.usingTouch && this.idleLook > 1.2 && p.speed > 1.5 && Math.abs(angleDiff(this.yaw, p.yaw)) < 2.2) {
      // On touch the camera keeps itself behind the player, so there's no need to steer it.
      // Running back toward the camera is left alone, or the view would spin right round.
      this.yaw = dampAngle(this.yaw, p.yaw, 3, dt);
    }
    // While a thumb holds the touch stick, movement keeps the frame it had when the thumb went
    // down. The camera swinging round behind the player then can't bend the run into a circle;
    // lifting the thumb re-aims the stick at the camera's new view.
    // Not while locked on: there the camera frames the target and circling it is the point.
    const stickHeld = input.usingTouch && input.joy.id !== null && !(tgt && tgt.alive);
    if (!stickHeld) this.inputYaw = this.yaw;

    const ty = p.pos.y + 1.55 * (p.crouchCam || 1);
    this.target.x = damp(this.target.x, p.pos.x, 14, dt);
    this.target.y = damp(this.target.y, ty, 8, dt);
    this.target.z = damp(this.target.z, p.pos.z, 14, dt);
    if (tgt && tgt.alive) {
      // Bias the look point toward the target so both stay on screen.
      const k = tgt.boss ? 0.3 : 0.2;
      this.target.x = lerp(this.target.x, tgt.pos.x, k * 0.2);
      this.target.z = lerp(this.target.z, tgt.pos.z, k * 0.2);
    }
    this._place(dt);
    this._applyShake(dt);
    cam.lookAt(_look.copy(this.target).add(this._lookOffset || _v.set(0, 0, 0)));
    this._fov(dt);
  }

  _place(dt) {
    const cp = Math.cos(this.pitch), sp = Math.sin(this.pitch);
    const dir = _v.set(-Math.sin(this.yaw) * cp, sp, -Math.cos(this.yaw) * cp);
    // Collision: march from the target outward and stop before tall colliders.
    let allowed = this.dist;
    const world = this.game.world;
    const steps = 10;
    const tmp = this._tmp || (this._tmp = []);
    for (let i = 1; i <= steps; i++) {
      const d = (this.dist * i) / steps;
      const x = this.target.x + dir.x * d, y = this.target.y + dir.y * d, z = this.target.z + dir.z * d;
      let blocked = y < world.height(x, z) + 0.35;
      if (!blocked) {
        world.query(x, z, 0.3, tmp);
        for (const c of tmp) {
          if (c.h < 2.4 || c.tag === 'enemy') continue;
          const top = world.height(c.x, c.z) + c.h;
          if (y > top) continue;
          if (c.type === 'c') { if (Math.hypot(x - c.x, z - c.z) < c.r + 0.2) { blocked = true; break; } }
          else {
            const rx = x - c.x, rz = z - c.z;
            const lx = rx * c.c + rz * c.s, lz = -rx * c.s + rz * c.c;
            if (Math.abs(lx) < c.hw + 0.2 && Math.abs(lz) < c.hd + 0.2) { blocked = true; break; }
          }
        }
      }
      if (blocked) { allowed = Math.max(1.4, (this.dist * (i - 1)) / steps); break; }
    }
    this.curDist = allowed < this.curDist ? damp(this.curDist, allowed, 20, dt) : damp(this.curDist, allowed, 3, dt);
    const cam = this.camera;
    cam.position.set(this.target.x + dir.x * this.curDist, this.target.y + dir.y * this.curDist, this.target.z + dir.z * this.curDist);
    const gy = world.height(cam.position.x, cam.position.z) + 0.4;
    if (cam.position.y < gy) cam.position.y = gy;
  }

  _applyShake(dt) {
    if (this.trauma <= 0) return;
    this.shakeT += dt * 40;
    const s = this.trauma * this.trauma;
    const cam = this.camera;
    cam.position.x += noise2(this.shakeT, 1.3) * 0.35 * s;
    cam.position.y += noise2(this.shakeT, 7.1) * 0.3 * s;
    cam.position.z += noise2(this.shakeT, 13.7) * 0.35 * s;
    this.trauma = Math.max(0, this.trauma - dt * 1.6);
  }

  _fov(dt) {
    this.fovKick = Math.max(0, this.fovKick - dt * 12);
    const sprint = this.game.player && this.game.player.state === 'move' && this.game.player.sprinting ? 6 : 0;
    const want = this.fovBase + sprint + this.fovKick;
    if (Math.abs(this.camera.fov - want) > 0.05) {
      this.camera.fov = damp(this.camera.fov, want, 6, dt);
      this.camera.updateProjectionMatrix();
    }
  }
}
export { angleDiff };
