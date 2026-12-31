// Hiroshi Kage: movement, light combos with input buffering, heavy / sprint / plunging attacks,
// auto-targeting with lunges, block and perfect parry, dodge roll with i-frames, Spirit Blade
// special, lock-on, footsteps and hit reactions.
import * as THREE from 'three';
import { Character } from './character.js';
import { SwordTrail } from './combat.js';
import { angleDiff, clamp, damp, dampAngle, rng } from './utils.js';
import { GAITS } from './animations.js';
import { FX_COLORS } from './particles.js';
import { CELL } from './fx.js';

// Hit windows are in clip seconds (see animations.js).
const ATTACKS = {
  slash1: { hit: [0.1, 0.25], range: 2.7, arc: 160, dmg: 12, knock: 2.5, stagger: 1, lunge: [0.02, 0.18], chain: 0.27 },
  slash2: { hit: [0.1, 0.25], range: 2.7, arc: 160, dmg: 12, knock: 2.5, stagger: 1, lunge: [0.02, 0.18], chain: 0.27 },
  slash4: { hit: [0.08, 0.44], range: 3.0, arc: 360, dmg: 11, knock: 3.5, stagger: 1, lunge: [0.0, 0.1], chain: 0.46 },
  slash5: { hit: [0.17, 0.33], range: 3.5, arc: 80, dmg: 20, knock: 5, stagger: 2, lunge: [0.12, 0.26], chain: 0.4, lungeBoost: 1.6 },
  slash3: { hit: [0.23, 0.37], range: 2.9, arc: 130, dmg: 22, knock: 6, stagger: 2, lunge: [0.18, 0.3], chain: 0.5, finisher: true },
  heavy: { hit: [0.44, 0.6], range: 3.2, arc: 230, dmg: 30, knock: 7.5, stagger: 3, guardBreak: true, heavy: true, lunge: [0.42, 0.56], chain: 0.7 },
  sprintAttack: { hit: [0.05, 0.34], range: 2.9, arc: 100, dmg: 20, knock: 6, stagger: 2, lunge: [0.0, 0.32], lungeBoost: 2.4, chain: 0.4 },
  jumpAttack: { hit: [0.12, 0.36], range: 3.3, arc: 360, dmg: 24, knock: 6, stagger: 2, slam: true, chain: 0.4 },
};
const CHAINS = { 3: ['slash1', 'slash2', 'slash3'], 4: ['slash1', 'slash2', 'slash4', 'slash3'], 5: ['slash1', 'slash2', 'slash4', 'slash5', 'slash3'] };

const _v = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const KI_COLOR = new THREE.Color(0x7ae0ff);

export class Player extends Character {
  constructor(game, wear = 0) {
    super(game, 'hiroshi', { wear, rim: 0x6688aa });
    this.stats = game.save.stats();
    this.maxHp = this.stats.maxHp;
    this.hp = this.maxHp;
    this.ki = 30;
    this.maxKi = 100;
    this.comboIndex = 0;
    this.hitSet = new Set();
    this.dodgeCd = 0;
    this.dodgeDir = new THREE.Vector3();
    this.blockStart = -10;
    this.counterT = 0;
    this.spiritT = 0;
    this.buffs = { damage: 0, speed: 0, defense: 0 };
    this.lockTarget = null;
    this.stepAcc = 0;
    this.stepSide = 0;
    this.sprinting = false;
    this.time = 0;
    this.lastHitBy = new Map();
    this.perfectDodgeIds = new Set();
    this.scripted = null;
    this.r = rng(5);
    this.trail = new SwordTrail(game.scene, 0xdfeaff, 16);
    this.play('idle', { fade: 0 });
    this.onLand = (impact) => this._landed(impact);
  }

  refreshStats() {
    const ratio = this.hp / this.maxHp;
    this.stats = this.game.save.stats();
    this.maxHp = this.stats.maxHp;
    this.hp = Math.max(1, Math.round(this.maxHp * ratio));
  }

  get damageMult() {
    let m = this.stats.dmgMult;
    if (this.buffs.damage > 0) m *= 1.5;
    if (this.spiritT > 0) m *= 1.4;
    return m;
  }
  get moveMult() {
    return this.stats.moveMult * (this.buffs.speed > 0 ? 1.3 : 1);
  }

  // ---------------------------------------------------------------- main update
  update(dt, input) {
    this.time += dt;
    this.stateTime += dt;
    if (this.invuln > 0) this.invuln -= dt;
    if (this.dodgeCd > 0) this.dodgeCd -= dt;
    if (this.counterT > 0) this.counterT -= dt;
    if (this.comboResetT > 0) { this.comboResetT -= dt; if (this.comboResetT <= 0) this.comboIndex = 0; }
    for (const k in this.buffs) if (this.buffs[k] > 0) this.buffs[k] -= dt;
    if (this.spiritT > 0) {
      this.spiritT -= dt;
      if (this.spiritT <= 0) this.trail.setColor(0xdfeaff);
      if (this.r() < dt * 20) this.game.particles.magic(this.model.weaponTip.getWorldPosition(_v), KI_COLOR, 1, 0.1);
    }
    if (this.alive && this.state !== 'dead') this.ki = Math.min(this.maxKi, this.ki + this.stats.kiRegen * dt);

    this.guarding = false;
    if (this.scripted) this._scripted(dt);
    else if (this.alive && this.game.state === 'playing' && !this.game.cinematic) this._control(dt, input);
    else { this.vel.set(0, 0, 0); }

    // Movement integration.
    this.physics(dt);
    if (this.pos.y < this.game.world.killY) this.die();
    this._footsteps(dt);
    this._updateLock();
    this.sync(dt);
    this.trail.update(dt, this.model.weaponBase, this.model.weaponTip);
  }

  _control(dt, input) {
    const mv = input.readMove();
    const cam = this.game.cam;
    const f = cam.forward, r = cam.right;
    const wish =_v.set(f.x * mv.y + r.x * mv.x, 0, f.z * mv.y + r.z * mv.x);
    const mag = Math.min(1, wish.length());
    if (mag > 0.001) wish.divideScalar(Math.max(mag, 1e-3));

    // Holding block guards against any hit that lands this frame, whatever state we are in.
    this.guarding = input.held('block');
    if (input.pressed('lock')) this.toggleLock();
    if (input.pressed('interact')) this.game.interact();

    switch (this.state) {
      case 'idle':
      case 'move': this._stateMove(dt, input, wish, mag); break;
      case 'air': this._stateAir(dt, input, wish, mag); break;
      case 'attack': this._stateAttack(dt, input, wish, mag); break;
      case 'block': this._stateBlock(dt, input, wish, mag); break;
      case 'dodge': this._stateDodge(dt, input, wish, mag); break;
      case 'special': this._stateSpecial(dt); break;
      case 'hit': case 'stagger': case 'land': case 'parry': case 'blockHit':
        this.vel.multiplyScalar(Math.exp(-dt * 10));
        // Block straight out of a flinch, so the rest of an enemy combo is stopped. A blocked hit
        // plays its short recoil, then holds the guard instead of dropping it.
        if (input.held('block') && this.state !== 'parry' && (this.state !== 'blockHit' || this.stateTime >= this.reactTime)) {
          this._startBlock(input.pressed('block'));
          break;
        }
        // Allow dodging out of a light flinch.
        if (this.state !== 'stagger' && this.stateTime > 0.15 && input.pressed('dodge')) { this._startDodge(wish, mag); break; }
        if (this.state === 'parry' && (input.pressed('light') || input.pressed('heavy'))) { this._startAttack(input.pressed('heavy') ? 'heavy' : 'light', wish, mag); break; }
        if (this.stateTime >= this.reactTime) this._toMove();
        break;
      case 'knockdown':
        this.vel.set(0, 0, 0);
        if (this.stateTime >= 1.35) this._toMove();
        break;
      default: break;
    }
  }

  _toMove() {
    this.setState('move');
    this.attack = null;
    this.trail.stop();
  }

  _stateMove(dt, input, wish, mag) {
    const sprintHeld = input.held('sprint');
    if (input.pressed('dodge') && this.dodgeCd <= 0) return this._startDodge(wish, mag);
    if (input.pressed('jump') && this.onGround) return this._startJump(wish, mag);
    if (input.pressed('special')) { if (this.ki >= this.maxKi) return this._startSpecial(); this.game.ui.toast('Ki is not full yet'); }
    if (input.held('block')) return this._startBlock(input.pressed('block'));
    if (input.pressed('light')) return this._startAttack(this.sprinting && this.speed > 7 ? 'sprint' : 'light', wish, mag);
    if (input.pressed('heavy')) return this._startAttack('heavy', wish, mag);

    this.sprinting = sprintHeld && mag > 0.5 && this.stateTime > 0.05;
    const base = mag < 0.55 && input.usingTouch ? 2.6 : 6.2;
    const spd = (this.sprinting ? 9.4 : base * Math.max(mag, 0)) * this.moveMult;
    const lock = this.lockTarget && this.lockTarget.alive && !this.sprinting;
    this.vel.x = damp(this.vel.x, wish.x * spd, 12, dt);
    this.vel.z = damp(this.vel.z, wish.z * spd, 12, dt);
    this.speed = Math.hypot(this.vel.x, this.vel.z);
    if (lock) this.faceTo(this.lockTarget.pos.x, this.lockTarget.pos.z, 12, dt);
    else if (mag > 0.05) this.yaw = dampAngle(this.yaw, Math.atan2(wish.x, wish.z), 13, dt);

    let clip = 'idle', sp = 1;
    if (this.speed > 7.8) { clip = 'sprint'; sp = this.speed / GAITS.sprint; }
    else if (this.speed > 3.4) { clip = 'run'; sp = this.speed / GAITS.run; }
    else if (this.speed > 0.4) { clip = 'walk'; sp = this.speed / GAITS.walk; }
    this.play(clip, { fade: 0.18, speed: sp });
    if (this.state !== 'move') this.setState('move');
  }

  _startJump(wish, mag) {
    this.vy = 8.2;
    this.onGround = false;
    this.setState('air');
    this.airAttack = false;
    this.play('jump', { fade: 0.08 });
    this.game.audio.sfx('jump');
    this.game.particles.dust(this.pos, 6, FX_COLORS.dust, 0.6, 50);
  }

  _stateAir(dt, input, wish, mag) {
    const spd = 5.6 * this.moveMult;
    this.vel.x = damp(this.vel.x, wish.x * spd * mag, 4, dt);
    this.vel.z = damp(this.vel.z, wish.z * spd * mag, 4, dt);
    if (mag > 0.1) this.yaw = dampAngle(this.yaw, Math.atan2(wish.x, wish.z), 6, dt);
    if (!this.airAttack && input.pressed('light') || !this.airAttack && input.pressed('heavy')) {
      this.airAttack = true;
      this.vy = Math.min(this.vy, 2) - 12;
      this._beginAttack('jumpAttack');
      this.setState('air');
      return;
    }
    if (this.airAttack) this._attackTick(dt);
    else if (this.vy < 0 && this.animName !== 'fall') this.play('fall', { fade: 0.25 });
    // Safety: teleports and cutscenes can leave us grounded while still "in the air".
    if (this.onGround && this.stateTime > 0.15) this._landed(0);
  }

  _landed(impact) {
    if (this.state === 'air') {
      if (this.airAttack) {
        // Plunging strike: slam damage around the landing point.
        this.game.particles.shockwave(this.pos, 2.5);
        this.game.cam.shake(0.35);
        this.game.audio.sfx('slam');
        this._areaHit(3.4, ATTACKS.jumpAttack.dmg * this.damageMult, 6, 2);
        this.setState('land');
        this.reactTime = 0.32;
        this.play('land', { fade: 0.05 });
      } else {
        this.setState('land');
        this.reactTime = impact < -10 ? 0.28 : 0.12;
        if (impact < -6) this.play('land', { fade: 0.05 });
        this.game.audio.sfx('step', { surface: this.game.world.surfaceAt(this.pos.x, this.pos.z), vol: 1.2 });
        this.game.particles.dust(this.pos, 5, FX_COLORS.dust, 0.5, 50);
      }
      this.trail.stop();
      this.attack = null;
    }
  }

  // ---------------------------------------------------------------- attacks
  pickTarget(wish, mag) {
    const enemies = this.game.enemies.list;
    if (this.lockTarget && this.lockTarget.alive && this.distTo(this.lockTarget) < 9) return this.lockTarget;
    const dirYaw = mag > 0.2 ? Math.atan2(wish.x, wish.z) : this.yaw;
    let best = null, bestScore = Infinity;
    for (const e of enemies) {
      if (!e.alive || !e.active) continue;
      const d = this.distTo(e);
      if (d > 6.5) continue;
      const a = Math.abs(angleDiff(dirYaw, Math.atan2(e.pos.x - this.pos.x, e.pos.z - this.pos.z)));
      if (a > 1.9 && d > 2.2) continue;
      const score = d + a * 2.2;
      if (score < bestScore) { bestScore = score; best = e; }
    }
    return best;
  }

  _startAttack(kind, wish, mag) {
    let name;
    if (kind === 'heavy') name = 'heavy';
    else if (kind === 'sprint') name = 'sprintAttack';
    else {
      const chain = CHAINS[Math.min(5, this.stats.comboLen)] || CHAINS[3];
      if (this.comboIndex >= chain.length) this.comboIndex = 0;
      name = chain[this.comboIndex];
      this.comboIndex++;
    }
    const target = this.pickTarget(wish, mag);
    this.attackTarget = target;
    if (target) this.faceTo(target.pos.x, target.pos.z, 999);
    else if (mag > 0.2) this.yaw = Math.atan2(wish.x, wish.z);
    this._beginAttack(name);
  }

  _beginAttack(name) {
    const def = ATTACKS[name];
    this.attack = { name, def, hitDone: false, lungeDist: 0 };
    this.hitSet.clear();
    this.queued = null;
    this.setState('attack');
    this.sprinting = false;
    const speed = this.stats.atkSpeed * (name === 'heavy' ? 1 : 1.05);
    this.play(name, { fade: 0.06, speed, restart: true });
    // Lunge distance toward the target so swings connect.
    const t = this.attackTarget;
    let lunge = 0.8;
    if (t && t.alive) {
      const d = this.distTo(t) - t.radius;
      lunge = clamp(d - def.range * 0.55, 0.3, 3.6);
    }
    if (def.lungeBoost) lunge = Math.max(lunge, 2.2 * def.lungeBoost);
    this.attack.lungeDist = lunge;
    this.attack.swung = false;
    if (name === 'heavy') {
      this.game.audio.sfx('charge');
      this.game.particles.glow.spawn(this.pos.x, this.pos.y + 1.4, this.pos.z, 0, 0, 0, { cell: CELL.glint, rot: 0, life: 0.35, size: 220, endSize: 30, color: new THREE.Color(0xffe6a0), fadeIn: 0.3, spin: 3 });
    }
  }

  _stateAttack(dt, input, wish, mag) {
    const a = this.attack;
    if (!a) return this._toMove();
    // Buffer the next input during the swing.
    if (input.pressed('light')) this.queued = 'light';
    if (input.pressed('heavy')) this.queued = 'heavy';
    const t = this.animTime;
    const def = a.def;
    // Allow dodge-cancel once the hit window has passed.
    if (t > def.hit[1] && input.pressed('dodge') && this.dodgeCd <= 0) { this.comboIndex = 0; return this._startDodge(wish, mag); }
    // Block can cancel a swing at any point.
    if (input.held('block')) { this.comboIndex = 0; this.attack = null; return this._startBlock(input.pressed('block')); }
    // Slight steering before the strike.
    if (t < def.hit[0] && mag > 0.3 && !this.attackTarget) this.yaw = dampAngle(this.yaw, Math.atan2(wish.x, wish.z), 6, dt);
    if (this.attackTarget && this.attackTarget.alive && t < def.hit[1]) this.faceTo(this.attackTarget.pos.x, this.attackTarget.pos.z, 18, dt);
    this._attackTick(dt);
    if (t >= def.chain && this.queued) {
      const q = this.queued;
      this.queued = null;
      if (q === 'heavy') { this.comboIndex = 0; this._startAttack('heavy', wish, mag); }
      else this._startAttack('light', wish, mag);
      return;
    }
    const dur = this.model.duration;
    if (t >= dur - 0.02 || (!this.model.current.isRunning() && t > def.hit[1])) {
      // A short grace period lets a slightly late press continue the chain.
      if (def.finisher || a.name === 'heavy' || a.name === 'sprintAttack' || a.name === 'jumpAttack') this.comboIndex = 0;
      else this.comboResetT = 0.35;
      this._toMove();
    }
  }

  _attackTick(dt) {
    const a = this.attack;
    if (!a) return;
    const def = a.def, t = this.animTime;
    // Lunge forward during the lunge window.
    if (def.lunge && t >= def.lunge[0] && t <= def.lunge[1]) {
      const span = (def.lunge[1] - def.lunge[0]) / (this.stats.atkSpeed || 1);
      const v = a.lungeDist / Math.max(0.05, span);
      const f = this.forward;
      this.vel.set(f.x * v, 0, f.z * v);
    } else if (this.state === 'attack') this.vel.multiplyScalar(Math.exp(-dt * 14));
    this.speed = Math.hypot(this.vel.x, this.vel.z);
    // Trail and swing sound just before the hit window.
    if (!a.swung && t >= def.hit[0] - 0.04) {
      a.swung = true;
      this.trail.start();
      this.game.audio.sfx(def.heavy ? 'swingHeavy' : 'swing', { pitch: 0.9 + this.r() * 0.25 });
    }
    if (t >= def.hit[0] && t <= def.hit[1]) this._meleeHits(def);
    if (t > def.hit[1] + 0.05) this.trail.stop();
  }

  _damageFor(def) {
    let dmg = def.dmg * this.damageMult * (def.heavy ? this.stats.heavyMult : 1);
    if (this.counterT > 0) dmg *= 2;
    return dmg * (0.94 + this.r() * 0.12);
  }

  _meleeHits(def) {
    const enemies = this.game.enemies.list;
    for (const e of enemies) {
      if (!e.alive || !e.active || this.hitSet.has(e)) continue;
      const dx = e.pos.x - this.pos.x, dz = e.pos.z - this.pos.z;
      const d = Math.hypot(dx, dz) - e.radius;
      if (d > def.range) continue;
      if (Math.abs(e.pos.y - this.pos.y) > 2.4) continue;
      if (def.arc < 360 && Math.abs(angleDiff(this.yaw, Math.atan2(dx, dz))) > (def.arc * Math.PI) / 360) continue;
      this.hitSet.add(e);
      this._applyHit(e, def);
    }
    // Props and bamboo.
    this.game.destructibles.meleeHit(this, def, this.hitSet, this._damageFor(def));
  }

  _applyHit(e, def, dmgOverride) {
    const dir = _v2.set(e.pos.x - this.pos.x, 0, e.pos.z - this.pos.z).normalize();
    const dmg = dmgOverride ?? this._damageFor(def);
    const backstab = e.isUnaware && e.isUnaware() && Math.abs(angleDiff(e.yaw, Math.atan2(dir.x, dir.z))) < 1.2;
    const res = e.takeHit({
      dmg: backstab ? dmg * 4 : dmg, dir: dir.clone(), knock: def.knock * (def.heavy ? this.stats.heavyStagger : 1), stagger: def.stagger * (def.heavy ? this.stats.heavyStagger : 1),
      guardBreak: def.guardBreak || this.counterT > 0, heavy: def.heavy, source: this, counter: this.counterT > 0, backstab,
    });
    const hitPos = e.chestPos.lerp(this.model.weaponTip.getWorldPosition(_v), 0.35);
    if (res === 'blocked') {
      this.game.particles.clash(hitPos);
      this.game.audio.sfx('clash');
      this.game.combat.hitstop(0.06);
      this.game.cam.shake(0.18);
      this.applyKnockback(dir.clone().negate(), 3);
      return;
    }
    if (res === 'dodged' || res === 'immune') return;
    this.game.scoring.hit();
    this.ki = Math.min(this.maxKi, this.ki + (def.heavy ? 6 : 3.5));
    this.game.particles.hitBurst(hitPos, dir, def.heavy || def.finisher);
    if (this.spiritT > 0) this.game.particles.magic(hitPos, KI_COLOR, 10, 0.4);
    this.game.audio.sfx(e.armored ? 'hitArmor' : 'hit', { heavy: def.heavy || def.finisher });
    this.game.combat.hitstop(def.heavy ? 0.09 : def.finisher ? 0.07 : 0.045);
    this.game.cam.shake(def.heavy ? 0.32 : def.finisher ? 0.22 : 0.1);
    if (backstab) this.game.ui.floatText(e.chestPos, 'Silent Strike!', 'gold');
    else if (this.counterT > 0) this.game.ui.floatText(e.chestPos, 'Counter!', 'gold');
    if (this.counterT > 0) this.counterT = 0;
  }

  _areaHit(radius, dmg, knock, stagger) {
    for (const e of this.game.enemies.list) {
      if (!e.alive || !e.active) continue;
      if (this.distTo(e) - e.radius > radius) continue;
      this._applyHit(e, { knock, stagger, dmg, heavy: true }, dmg);
    }
    this.game.destructibles.areaHit(this.pos, radius, dmg, this);
  }

  // ---------------------------------------------------------------- defence
  // Only a fresh press opens the parry window; holding through a blocked hit does not.
  _startBlock(fresh = true) {
    this.setState('block');
    this.blockStart = fresh ? this.time : -10;
    this.sprinting = false;
    this.play('block', { fade: 0.08 });
    this.trail.stop();
  }
  _stateBlock(dt, input, wish, mag) {
    if (!input.held('block')) return this._toMove();
    if (input.pressed('dodge') && this.dodgeCd <= 0) return this._startDodge(wish, mag);
    const spd = 1.9 * this.moveMult;
    this.vel.x = damp(this.vel.x, wish.x * spd * mag, 10, dt);
    this.vel.z = damp(this.vel.z, wish.z * spd * mag, 10, dt);
    this.speed = Math.hypot(this.vel.x, this.vel.z);
    const t = this.lockTarget && this.lockTarget.alive ? this.lockTarget : this.game.enemies.nearest(this.pos, 6);
    if (t) this.faceTo(t.pos.x, t.pos.z, 10, dt);
    else if (mag > 0.1) this.yaw = dampAngle(this.yaw, Math.atan2(wish.x, wish.z), 8, dt);
    if (this.animName !== 'block' && this.stateTime > 0.3) this.play('block', { fade: 0.1 });
  }

  _startDodge(wish, mag) {
    const dir = mag > 0.15 ? wish.clone().setY(0).normalize() : this.forward.multiplyScalar(-1);
    this.dodgeDir.copy(dir);
    this.yaw = Math.atan2(dir.x, dir.z);
    this.setState('dodge');
    this.dodgeCd = this.stats.dodgeCooldown + 0.45;
    this.trail.stop();
    this.attack = null;
    this.play('dodge', { fade: 0.05, speed: 1.1 });
    this.game.audio.sfx('dodge');
    this.perfectDodgeIds.clear();
  }
  get dodgeInvuln() { return this.state === 'dodge' && this.stateTime > 0.02 && this.stateTime < 0.36; }
  _stateDodge(dt, input, wish, mag) {
    const dur = 0.46;
    const dist = 4.6 * this.stats.dodgeDist;
    const k = clamp(this.stateTime / dur, 0, 1);
    // Keeps running speed at the end while a direction is held, so he rolls straight into a run.
    const on = mag > 0.3 ? Math.max(0, wish.x * this.dodgeDir.x + wish.z * this.dodgeDir.z) * 5.4 * this.moveMult : 0;
    const v = Math.max((dist / dur) * 1.6 * (1 - k * k), on);
    this.vel.set(this.dodgeDir.x * v, 0, this.dodgeDir.z * v);
    this.speed = v;
    if (this.stateTime >= dur) {
      this._toMove();
      if (input.held('sprint')) this.sprinting = true;
    }
  }

  // ---------------------------------------------------------------- special
  _startSpecial() {
    this.ki = 0;
    this.setState('special');
    this.special = { burst: false };
    this.invuln = 1.0;
    this.play('special', { fade: 0.05 });
    this.game.audio.sfx('specialCharge');
    this.game.cam.kickFov(8);
    this.game.combat.slowmo(0.5, 0.35);
    this.game.particles.magic(this.pos, KI_COLOR, 40, 1.4);
  }
  _stateSpecial(dt) {
    this.vel.set(0, 0, 0);
    const t = this.animTime;
    if (!this.special.burst && t >= 0.52) {
      this.special.burst = true;
      const dmg = 75 * this.stats.specialMult * (this.buffs.damage > 0 ? 1.5 : 1);
      this._areaHit(6.5, dmg, 10, 3);
      this.game.particles.ring(this.pos, 6.5, KI_COLOR, 60, 0.6);
      this.game.particles.petals(this.pos.clone().setY(this.pos.y + 1), 40);
      this.game.particles.shockwave(this.pos, 6, new THREE.Color(0x9ad8ff));
      this.game.audio.sfx('special');
      this.game.cam.shake(0.5);
      this.game.ui.flash('rgba(160,230,255,0.45)');
      this.spiritT = this.stats.spiritDuration;
      this.trail.setColor(0x7ae0ff);
      this.trail.start();
      this.game.ui.toast(`Spirit Blade awakened: ${Math.round(this.spiritT)}s`);
    }
    if (t > 0.8) this.trail.stop();
    if (t >= this.model.duration - 0.05) this._toMove();
  }

  // ---------------------------------------------------------------- receiving damage
  // Returns 'hit' | 'blocked' | 'parried' | 'dodged' | 'immune'.
  receiveHit(info) {
    if (!this.alive || this.state === 'dead' || this.scripted || this.game.cinematic) return 'immune';
    const src = info.pos || (info.source ? info.source.pos : this.pos);
    // A dodge takes no damage at any point of the roll; only the early window counts as "perfect".
    if (this.state === 'dodge') {
      const id = info.id || info.source;
      if (this.dodgeInvuln && id && !this.perfectDodgeIds.has(id)) {
        this.perfectDodgeIds.add(id);
        this.ki = Math.min(this.maxKi, this.ki + 10);
        this.game.combat.slowmo(0.35, 0.45);
        this.game.ui.floatText(this.chestPos, 'Perfect Dodge', 'ki');
        this.game.audio.sfx('perfect');
      }
      return 'dodged';
    }
    if (this.invuln > 0 || this.state === 'knockdown') return 'immune';
    // Blocking stops every attack from any direction, unblockable ones included, for zero damage.
    // Unblockable (red flash) attacks can still be blocked, just not parried.
    // Holding the button counts too, so a hit that arrives mid-flinch or mid-swing is still blocked.
    if (this.state === 'block' || this.state === 'blockHit' || this.state === 'parry' || (this.guarding && this.state !== 'special')) {
      const sinceBlock = this.time - this.blockStart;
      const hitPos = this.chestPos.lerp(_v.set(src.x, this.pos.y + 1.2, src.z), 0.3);
      if (sinceBlock <= this.stats.parryWindow && this.state === 'block' && !info.unblockable) {
        // Perfect parry: no damage, the attacker is staggered and the next strike counters.
        this.game.particles.parryFlash(hitPos);
        this.game.audio.sfx('parry');
        this.game.combat.slowmo(0.25, 0.55);
        this.game.combat.hitstop(0.08);
        this.game.cam.shake(0.25);
        this.counterT = 1.4;
        this.ki = Math.min(this.maxKi, this.ki + 15);
        this.game.scoring.parries++;
        this.game.ui.floatText(this.chestPos, 'Parry!', 'gold');
        if (info.source && info.source.onParried) info.source.onParried(this);
        this.setState('parry');
        this.reactTime = 0.42;
        this.play('parry', { fade: 0.03, restart: true });
        return 'parried';
      }
      this.game.particles.clash(hitPos);
      this.game.audio.sfx('block');
      this.game.cam.shake(0.12);
      const away = _v2.set(this.pos.x - src.x, 0, this.pos.z - src.z).normalize();
      this.applyKnockback(away, (info.knock || 3) * 0.6);
      this.setState('blockHit');
      this.reactTime = 0.28;
      this.blockStart = -10;
      this.play('blockHit', { fade: 0.03, restart: true });
      return 'blocked';
    }
    let dmg = info.dmg * this.stats.dmgTaken * (this.buffs.defense > 0 ? 0.5 : 1);
    this._loseHp(dmg);
    this.game.scoring.damageTaken += dmg;
    this.game.scoring.breakCombo();
    this.flash(0xff3020, 0.2, 1.2);
    this.game.audio.sfx('hurt');
    this.game.ui.hurt(dmg / this.maxHp);
    this.game.cam.shake(info.unblockable || dmg > 20 ? 0.45 : 0.25);
    this.game.particles.hitBurst(this.chestPos, _v2.set(this.pos.x - src.x, 0, this.pos.z - src.z).normalize(), dmg > 20);
    this.trail.stop();
    this.attack = null;
    this.comboIndex = 0;
    if (this.hp <= 0) { this.die(); return 'hit'; }
    const away = _v2.set(this.pos.x - src.x, 0, this.pos.z - src.z).normalize();
    if (this.state === 'special') return 'hit';
    if (info.knockdown || dmg >= 26) {
      this.setState('knockdown');
      this.invuln = 1.5;
      this.applyKnockback(away, (info.knock || 6) * 1.2, 4);
      this.play('knockdown', { fade: 0.05, restart: true });
    } else {
      this.setState('hit');
      this.reactTime = 0.34;
      this.applyKnockback(away, info.knock || 3);
      this.play('hit', { fade: 0.04, restart: true });
    }
    return 'hit';
  }

  _loseHp(v) {
    this.hp = Math.max(0, this.hp - v);
  }

  heal(amount) {
    this.hp = Math.min(this.maxHp, this.hp + amount);
  }

  die() {
    if (!this.alive) return;
    this.alive = false;
    this.hp = 0;
    this.setState('dead');
    this.vel.set(0, 0, 0);
    this.trail.stop();
    this.lockTarget = null;
    this.play('defeat', { fade: 0.1 });
    this.game.audio.sfx('defeat');
    this.game.combat.slowmo(0.3, 1.2);
    this.game.onPlayerDefeated();
  }

  revive(hpFrac = 1) {
    this.alive = true;
    this.hp = Math.round(this.maxHp * hpFrac);
    this.invuln = 2;
    this.setState('move');
    this.play('idle', { fade: 0.2 });
  }

  // ---------------------------------------------------------------- lock-on
  toggleLock() {
    if (this.lockTarget) { this.lockTarget = null; this.game.ui.setLock(null); return; }
    const camF = this.game.cam.forward;
    let best = null, bestScore = Infinity;
    for (const e of this.game.enemies.list) {
      if (!e.alive || !e.active) continue;
      const d = this.distTo(e);
      if (d > 18) continue;
      const dx = (e.pos.x - this.pos.x) / d, dz = (e.pos.z - this.pos.z) / d;
      const dot = dx * camF.x + dz * camF.z;
      const score = d * (1.6 - dot);
      if (score < bestScore) { bestScore = score; best = e; }
    }
    this.lockTarget = best;
    this.game.ui.setLock(best);
    if (best) this.game.audio.sfx('lock');
  }
  _updateLock() {
    if (!this.lockTarget) return;
    if (!this.lockTarget.alive || this.distTo(this.lockTarget) > 24) {
      const next = this.game.enemies.nearest(this.pos, 12, this.lockTarget);
      this.lockTarget = next || null;
      this.game.ui.setLock(this.lockTarget);
    }
  }

  // ---------------------------------------------------------------- footsteps
  _footsteps(dt) {
    if (!this.onGround || this.state === 'dodge' || this.state === 'knockdown' || this.state === 'dead') return;
    const sp = Math.hypot(this.vel.x, this.vel.z);
    if (sp < 0.5) return;
    // A step sounds when the foot lands. In other moves (guarding, slashing on the go) it goes by distance.
    this.stepAcc += sp * dt;
    const foot = this.model.footfall;
    if (foot < 0 ? this.stepAcc >= 0.72 : foot !== this.stepSide) {
      this.stepAcc = 0;
      this.stepSide = foot < 0 ? this.stepSide ^ 1 : foot;
      const surface = this.game.world.surfaceAt(this.pos.x, this.pos.z);
      this.game.audio.sfx('step', { surface, vol: sp > 7.5 ? 1.1 : sp > 3.4 ? 0.8 : 0.5 });
      const side = this.stepSide ? -0.08 : 0.08;
      const fx = this.pos.x + Math.cos(this.yaw) * side, fz = this.pos.z - Math.sin(this.yaw) * side;
      this.game.particles.footstep(_v.set(fx, this.pos.y + 0.05, fz), surface);
      if (surface === 'snow' && this.game.level) this.game.level.footprint(fx, fz, this.yaw);
    }
  }

  // ---------------------------------------------------------------- scripted movement (cinematics)
  walkTo(x, z, speed = 3, onArrive = null, run = false) {
    this.scripted = { x, z, speed, onArrive, run };
  }
  _scripted(dt) {
    const s = this.scripted;
    const dx = s.x - this.pos.x, dz = s.z - this.pos.z;
    const d = Math.hypot(dx, dz);
    if (d < 0.3) {
      this.vel.set(0, 0, 0);
      this.speed = 0;
      this.play(s.idleClip || 'idleRelaxed', { fade: 0.3 });
      const cb = s.onArrive;
      this.scripted = s.hold ? s : null;
      if (s.hold) { s.x = this.pos.x; s.z = this.pos.z; s.onArrive = null; }
      if (cb) cb();
      return;
    }
    this.vel.set((dx / d) * s.speed, 0, (dz / d) * s.speed);
    this.speed = s.speed;
    this.yaw = dampAngle(this.yaw, Math.atan2(dx, dz), 8, dt);
    this.play(s.speed > 5 ? 'run' : 'walk', { fade: 0.25, speed: s.speed / (s.speed > 5 ? GAITS.run : GAITS.walk) });
  }

  dispose() {
    this.trail.dispose();
    super.dispose();
  }
}

export { ATTACKS };
