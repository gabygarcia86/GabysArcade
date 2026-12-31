// Shared base for the player, enemies and bosses: model, movement integration, ground following,
// knockback, hit flash and animation helpers.
import * as THREE from 'three';
import { CharacterModel, CHARACTER_INFO } from './models.js';
import { angleDiff, clamp, dampAngle } from './utils.js';

const GRAVITY = 24;
const _flash = new THREE.Color();

export class Character {
  constructor(game, type, opts = {}) {
    this.game = game;
    this.type = type;
    this.model = new CharacterModel(type, { full: game.level.detail[type === 'hiroshi' ? 'hero' : 'models'] === 'high', ...opts });
    this.root = this.model.root;
    const info = CHARACTER_INFO[type] || {};
    this.radius = info.radius || 0.45;
    this.scale = info.scale || 1;
    this.height = 1.8 * this.scale;
    this.pos = new THREE.Vector3();
    this.vel = new THREE.Vector3();
    this.knock = new THREE.Vector3();
    this.vy = 0;
    this.yaw = 0;
    this.prevYaw = 0;
    this.turnRate = 0;
    this.onGround = true;
    this.maxHp = 100;
    this.hp = 100;
    this.alive = true;
    this.state = 'idle';
    this.stateTime = 0;
    this.flashT = 0;
    this.flashColor = new THREE.Color(1, 1, 1);
    this.flashPower = 1;
    this.animScale = 1;
    this.speed = 0;
    this.groundY = 0;
    this.invuln = 0;
    this.model.onFinished = (name) => this.onAnimFinished && this.onAnimFinished(name);
  }

  get forward() { return new THREE.Vector3(Math.sin(this.yaw), 0, Math.cos(this.yaw)); }
  get chestPos() { return new THREE.Vector3(this.pos.x, this.pos.y + 1.25 * this.scale, this.pos.z); }

  setState(s) {
    this.state = s;
    this.stateTime = 0;
  }

  play(name, opts) { return this.model.play(name, opts); }
  get animTime() { return this.model.time; }
  get animName() { return this.model.currentName; }

  place(x, z, yaw = 0) {
    this.pos.set(x, this.game.world.height(x, z), z);
    this.yaw = yaw;
    this.prevYaw = yaw;
    this.vel.set(0, 0, 0);
    this.knock.set(0, 0, 0);
    this.vy = 0;
    this.onGround = true;
    this.sync(0);
  }

  faceTo(x, z, lambda, dt) {
    const target = Math.atan2(x - this.pos.x, z - this.pos.z);
    this.yaw = lambda >= 999 ? target : dampAngle(this.yaw, target, lambda, dt);
  }
  angleTo(x, z) {
    return Math.abs(angleDiff(this.yaw, Math.atan2(x - this.pos.x, z - this.pos.z)));
  }
  distTo(o) {
    const dx = o.pos.x - this.pos.x, dz = o.pos.z - this.pos.z;
    return Math.sqrt(dx * dx + dz * dz);
  }

  applyKnockback(dir, force, up = 0) {
    this.knock.x += dir.x * force;
    this.knock.z += dir.z * force;
    if (up > 0 && this.onGround) { this.vy = up; this.onGround = false; }
  }

  flash(color = 0xffffff, time = 0.12, power = 1) {
    this.flashColor.set(color);
    this.flashT = time;
    this.flashTime = time;
    this.flashPower = power;
  }

  // Integrates intended velocity (this.vel), knockback and gravity, then resolves collisions.
  physics(dt, opts = {}) {
    const world = this.game.world;
    this.pos.x += (this.vel.x + this.knock.x) * dt;
    this.pos.z += (this.vel.z + this.knock.z) * dt;
    const k = Math.exp(-dt * 7);
    this.knock.x *= k; this.knock.z *= k;
    world.resolve(this.pos, this.radius, this.onGround ? null : this.pos.y, opts);
    const g = world.height(this.pos.x, this.pos.z);
    this.groundY = g;
    if (!this.onGround) {
      this.vy -= GRAVITY * (opts.gravityScale || 1) * dt;
      this.pos.y += this.vy * dt;
      if (this.pos.y <= g) {
        this.pos.y = g;
        const impact = this.vy;
        this.vy = 0;
        this.onGround = true;
        if (this.onLand) this.onLand(impact);
      }
    } else {
      // Follow the ground smoothly; step off ledges into a fall.
      if (this.pos.y - g > 0.6) { this.onGround = false; this.vy = 0; }
      else this.pos.y = g;
    }
  }

  sync(dt) {
    this.root.position.copy(this.pos);
    this.root.rotation.y = this.yaw;
    this.turnRate = dt > 0 ? angleDiff(this.prevYaw, this.yaw) / dt : 0;
    this.prevYaw = this.yaw;
    if (this.flashT > 0) {
      this.flashT -= dt;
      const t = clamp(this.flashT / (this.flashTime || 0.12), 0, 1);
      this.model.flash(_flash.copy(this.flashColor), t * t * this.flashPower);
    } else this.model.flash(_flash.setRGB(0, 0, 0), 0);
    const pace = Math.hypot(this.vel.x, this.vel.z);
    this.model.gait(dt, pace / this.scale, pace > 0.3 ? angleDiff(this.yaw, Math.atan2(this.vel.x, this.vel.z)) : 0);
    this.model.update(dt * this.animScale, this.speed, this.turnRate);
  }

  dispose() {
    this.model.dispose();
  }
}
