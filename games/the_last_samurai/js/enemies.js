// Enemy soldiers and the encounter director.
// Each enemy runs a small state machine:
//   idle / patrol / investigate / return  (unaware)
//   chase / defend (circle at a distance) / approach / attack / recover  (in combat)
//   block / dodge / hit / stagger / knockdown / ambush / charge / dead
// The director hands out a limited number of attack tokens so groups take turns.
import * as THREE from 'three';
import { Character } from './character.js';
import { SwordTrail } from './combat.js';
import { POINTS } from './scoring.js';
import { angleDiff, clamp, damp, dampAngle, rng } from './utils.js';
import { FX_COLORS } from './particles.js';
import { CELL } from './fx.js';

export const TYPES = {
  samurai: {
    name: 'Clan Samurai', hp: 62, dmg: 10, walk: 2.0, run: 5.0, reach: 2.3, detect: 15, view: 1.15, poise: 1.6,
    blockChance: 0.12, dodgeChance: 0, attacks: ['slash', 'overhead', 'thrust'], gap: [1.0, 2.3], rim: 0x5a3a6a,
    clips: { idle: 'guard', walk: 'walkGuard', run: 'run', strafe: 'strafe', patrol: 'walk' },
  },
  ninja: {
    name: 'Shadow Ninja', hp: 42, dmg: 8, walk: 3.0, run: 7.4, reach: 2.1, detect: 17, view: 1.3, poise: 1.0,
    blockChance: 0.05, dodgeChance: 0.38, attacks: ['quick', 'quick', 'throw', 'slash'], gap: [0.6, 1.4], rim: 0x6a4aa0,
    clips: { idle: 'guard', walk: 'walkGuard', run: 'run', strafe: 'strafe', patrol: 'walk' }, nimble: true,
  },
  heavy: {
    name: 'Iron Guard', hp: 150, dmg: 17, walk: 1.6, run: 3.5, reach: 2.9, detect: 13, view: 1.0, poise: 4.5, armor: 0.45,
    blockChance: 0.0, dodgeChance: 0, attacks: ['smash', 'sweep', 'sweep'], gap: [1.6, 2.8], rim: 0x6a5a4a,
    clips: { idle: 'guard', walk: 'walkGuard', run: 'walk', strafe: 'strafe', patrol: 'walk' }, armored: true,
  },
  sumo: {
    name: 'Sumo Brute', hp: 190, dmg: 15, walk: 1.8, run: 3.4, reach: 2.5, detect: 13, view: 1.0, poise: 5,
    blockChance: 0, dodgeChance: 0, attacks: ['palm', 'palm', 'stomp', 'charge'], gap: [1.3, 2.5], rim: 0x7a5a3a,
    clips: { idle: 'sumoIdle', walk: 'sumoWalk', run: 'sumoWalk', strafe: 'sumoWalk', patrol: 'sumoWalk' }, unarmed: true,
  },
  elite: {
    name: 'Elite Guard', hp: 118, dmg: 13, walk: 2.4, run: 5.4, reach: 2.4, detect: 16, view: 1.25, poise: 2.6,
    blockChance: 0.45, dodgeChance: 0.1, counter: true, attacks: ['combo', 'slash', 'thrust', 'overhead'], gap: [0.8, 1.7], rim: 0x8a3a6a,
    clips: { idle: 'guard', walk: 'walkGuard', run: 'run', strafe: 'strafe', patrol: 'walkGuard' }, armored: true,
  },
  villager: { name: 'Villager', hp: 1, dmg: 0, walk: 1.4, run: 5.6, reach: 0, detect: 0, view: 0, poise: 0, attacks: [], gap: [9, 9], clips: { idle: 'cower', walk: 'walk', run: 'runVillager', strafe: 'walk', patrol: 'walk' }, harmless: true },
};

// Hit windows in clip seconds (see animations.js).
export const ATTACKS = {
  slash: { clip: 'e_slash', hits: [[0.55, 0.7]], range: 2.6, arc: 120, dmg: 1, telegraph: 0.44, lunge: [0.5, 0.66, 2.2] },
  overhead: { clip: 'e_overhead', hits: [[0.75, 0.9]], range: 2.7, arc: 80, dmg: 1.4, telegraph: 0.62, lunge: [0.72, 0.86, 2.0], knock: 5 },
  thrust: { clip: 'e_thrust', hits: [[0.49, 0.64]], range: 3.3, arc: 50, dmg: 1.15, telegraph: 0.38, lunge: [0.42, 0.58, 4.5] },
  quick: { clip: 'e_quick', hits: [[0.25, 0.38]], range: 2.4, arc: 130, dmg: 1, telegraph: 0.18, lunge: [0.2, 0.34, 3.6] },
  combo: { clip: 'e_combo', hits: [[0.45, 0.58], [0.86, 0.98], [1.32, 1.46]], range: 2.6, arc: 130, dmg: 0.8, telegraph: 0.36, lunge: [0.4, 0.55, 1.8], lunge2: [1.28, 1.42, 2.2] },
  smash: { clip: 'e_smash', hits: [[0.92, 1.06]], range: 3.1, arc: 80, dmg: 1.5, telegraph: 0.74, unblockable: true, shock: { at: 1.0, radius: 6, speed: 10 }, knockdown: true, lunge: [0.9, 1.0, 1.5] },
  sweep: { clip: 'e_sweep', hits: [[0.65, 0.85]], range: 3.3, arc: 210, dmg: 1.1, telegraph: 0.52, knock: 6 },
  palm: { clip: 'sumoPalm', hits: [[0.43, 0.58]], range: 2.7, arc: 80, dmg: 1, telegraph: 0.34, knock: 9, lunge: [0.38, 0.5, 4], knockdown: true },
  stomp: { clip: 'sumoStomp', hits: [], telegraph: 0.78, unblockable: true, shock: { at: 0.95, radius: 9, speed: 11 } },
  throw: { clip: 'throw', hits: [], telegraph: 0.2, throwAt: 0.34 },
  charge: { charge: true, telegraph: 0.6 },
};

const _v = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const GLINT = new THREE.Color(0xfff6d8);
const PERIL = new THREE.Color(0xff3020);
let attackSerial = 1;

export class Enemy extends Character {
  constructor(game, type, opts = {}) {
    super(game, type, { rim: (TYPES[type] || TYPES.samurai).rim, seed: opts.seed });
    this.def = TYPES[type] || TYPES.samurai;
    const lvl = game.levelIndex || 1;
    this.levelHp = 1 + 0.11 * (lvl - 1);
    this.levelDmg = 1 + 0.07 * (lvl - 1);
    this.maxHp = Math.round(this.def.hp * this.levelHp * (opts.hpMult || 1));
    this.hp = this.maxHp;
    this.dmg = this.def.dmg * this.levelDmg;
    this.armored = !!this.def.armored;
    this.active = false;
    this.encounter = null;
    this.home = new THREE.Vector3();
    this.patrol = opts.patrol || null;
    this.patrolIdx = 0;
    this.waitT = 0;
    this.token = false;
    this.cooldown = 1 + Math.random();
    this.circleDir = Math.random() < 0.5 ? -1 : 1;
    this.strafeT = 0;
    this.poiseDmg = 0;
    this.atk = null;
    this.reactT = 0;
    this.lostT = 0;
    this.noisePos = new THREE.Vector3();
    this.r = rng(opts.seed || Math.floor(Math.random() * 1e6));
    this.seenBar = 0;
    this.trail = this.def.unarmed || this.def.harmless ? null : new SwordTrail(game.scene, 0xffe0d0, 10);
    this.onLand = () => this._landed();
    this.root.visible = false;
    this.alertRange = this.def.detect;
    this.boss = false;
  }

  get name() { return this.def.name; }

  spawn(x, z, yaw = 0, mode = 'placed') {
    this.place(x, z, yaw);
    this.home.set(x, this.pos.y, z);
    this.active = true;
    this.root.visible = true;
    this.game.levelGroup.add(this.root);
    if (mode === 'drop') {
      this.pos.y += 7;
      this.onGround = false;
      this.vy = -2;
      this.setState('ambush');
      this.play('fall', { fade: 0 });
      this.game.particles.leaves(this.pos.clone(), 10);
    } else if (mode === 'smoke') {
      this.game.particles.smokeBomb(this.pos);
      this.game.audio.sfx('smoke');
      this.alert(false);
    } else if (mode === 'run') {
      this.alert(false);
    } else {
      this.setState(this.patrol ? 'patrol' : 'idle');
      this.play(this.def.clips.idle, { fade: 0 });
    }
    this.sync(0);
  }

  isUnaware() { return this.state === 'idle' || this.state === 'patrol' || this.state === 'investigate' || this.state === 'return'; }
  get engaged() { return this.alive && this.active && !this.isUnaware() && this.state !== 'ambush' && !this.def.harmless; }

  // ---------------------------------------------------------------- perception
  canSee(p) {
    if (!p.alive) return false;
    const d = this.distTo(p);
    const night = this.game.levelDef && this.game.levelDef.stealth ? 0.65 : 1;
    const range = this.alertRange * night * (p.sprinting ? 1.25 : 1);
    if (d > range) return false;
    if (d < 3.2) return true;
    return this.angleTo(p.pos.x, p.pos.z) < this.def.view;
  }
  hear(pos, radius) {
    if (!this.isUnaware() || !this.alive || this.def.harmless) return;
    if (this.pos.distanceTo(pos) > radius) return;
    this.noisePos.copy(pos);
    this.setState('investigate');
    this.waitT = 0;
    this.game.ui.alertMark(this, '?');
  }
  alert(shout = true) {
    if (!this.alive || this.def.harmless) return;
    const was = this.isUnaware();
    this.setState('chase');
    if (was && shout) {
      this.game.audio.sfx('shout', { type: this.type });
      this.game.ui.alertMark(this, '!');
    }
    if (this.encounter) this.encounter.onAlert(this);
  }

  // ---------------------------------------------------------------- update
  update(dt) {
    if (!this.active) return;
    this.stateTime += dt;
    if (this.cooldown > 0) this.cooldown -= dt;
    if (this.invuln > 0) this.invuln -= dt;
    this.poiseDmg = Math.max(0, this.poiseDmg - dt * 0.8);
    const p = this.game.player;
    if (this.alive && !this.def.harmless) this._think(dt, p);
    else if (this.def.harmless) this._villager(dt);
    this.physics(dt, { free: this.state === 'ambush' || this.def.harmless });
    this.speed = Math.hypot(this.vel.x, this.vel.z);
    // Only animate enemies near the camera at full rate.
    const camD = this.game.camera.position.distanceTo(this.pos);
    this.animScale = camD > 60 ? 0 : 1;
    if (camD > 60) this.model.mixer.update(0);
    this.sync(dt);
    if (this.trail) this.trail.update(dt, this.model.weaponBase, this.model.weaponTip);
    if (this.state === 'dead') this._deadTick(dt);
  }

  _think(dt, p) {
    const C = this.def.clips;
    const d = this.distTo(p);
    switch (this.state) {
      case 'idle':
        this.vel.set(0, 0, 0);
        this.play(C.idle, { fade: 0.3 });
        if (this.patrol && this.stateTime > 2) this.setState('patrol');
        if (this.canSee(p)) this.alert();
        break;
      case 'patrol': {
        const pt = this.patrol[this.patrolIdx];
        const dx = pt[0] - this.pos.x, dz = pt[1] - this.pos.z;
        const dd = Math.hypot(dx, dz);
        if (dd < 0.5) {
          this.vel.set(0, 0, 0);
          this.play(C.idle, { fade: 0.3 });
          this.waitT += dt;
          if (this.waitT > 2.2) { this.waitT = 0; this.patrolIdx = (this.patrolIdx + 1) % this.patrol.length; }
        } else {
          this._moveDir(dx / dd, dz / dd, this.def.walk * 0.8, dt);
          this.play(C.patrol, { fade: 0.3, speed: 0.85 });
        }
        if (this.canSee(p)) this.alert();
        break;
      }
      case 'investigate': {
        const dx = this.noisePos.x - this.pos.x, dz = this.noisePos.z - this.pos.z;
        const dd = Math.hypot(dx, dz);
        if (dd > 1.2 && this.stateTime < 8) {
          this._moveDir(dx / dd, dz / dd, this.def.walk * 1.3, dt);
          this.play(C.walk, { fade: 0.3 });
        } else {
          this.vel.set(0, 0, 0);
          this.play(C.idle, { fade: 0.3 });
          this.yaw += Math.sin(this.stateTime * 1.6) * dt * 1.2;
          if (this.stateTime > 10) this.setState('return');
        }
        if (this.canSee(p)) this.alert();
        break;
      }
      case 'return': {
        const dx = this.home.x - this.pos.x, dz = this.home.z - this.pos.z;
        const dd = Math.hypot(dx, dz);
        if (dd < 0.6) this.setState(this.patrol ? 'patrol' : 'idle');
        else { this._moveDir(dx / dd, dz / dd, this.def.walk, dt); this.play(C.walk, { fade: 0.3 }); }
        if (this.canSee(p)) this.alert();
        break;
      }
      case 'chase':
        if (!p.alive) { this.setState('return'); break; }
        if (d < 5) { this.setState('defend'); break; }
        this._seek(p.pos, this.def.run, dt);
        this.play(C.run, { fade: 0.2, speed: this.type === 'heavy' ? 1.3 : 1 });
        this._loseInterest(dt, d);
        break;
      case 'defend':
        this._defend(dt, p, d);
        break;
      case 'approach':
        if (!p.alive) { this._endAttack(); break; }
        if (d <= this.def.reach * 0.92) { this._startAttack(this.pendingAttack); break; }
        if (this.stateTime > 2.5) { this._endAttack(); break; }
        this._seek(p.pos, this.def.run, dt);
        this.play(C.run, { fade: 0.15 });
        break;
      case 'attack':
        this._attackTick(dt, p);
        break;
      case 'charge':
        this._chargeTick(dt, p);
        break;
      case 'recover':
        this.vel.multiplyScalar(Math.exp(-dt * 8));
        this.play(C.idle, { fade: 0.25 });
        this.faceTo(p.pos.x, p.pos.z, 3, dt);
        if (this.stateTime > this.reactT) this.setState('defend');
        break;
      case 'block':
        this.vel.multiplyScalar(Math.exp(-dt * 8));
        this.faceTo(p.pos.x, p.pos.z, 10, dt);
        if (this.stateTime > this.reactT) {
          if (this.def.counter && this.blockedSomething && d < 3.2) { this.blockedSomething = false; this._startAttack('quick', true); }
          else this.setState('defend');
        }
        break;
      case 'dodge': {
        const k = clamp(this.stateTime / 0.45, 0, 1);
        const v = 8 * (1 - k);
        this.vel.set(this.dodgeDir.x * v, 0, this.dodgeDir.z * v);
        this.faceTo(p.pos.x, p.pos.z, 10, dt);
        if (this.stateTime > (this.dodgeClip === 'backflip' ? 0.6 : 0.45)) this.setState('defend');
        break;
      }
      case 'hit':
      case 'stagger':
      case 'knockdown':
        this.vel.multiplyScalar(Math.exp(-dt * 6));
        if (this.stateTime > this.reactT) {
          this.setState('defend');
          // Getting hit often makes them want to swing back.
          if (this.token && this.r() < 0.4) this.cooldown = 0;
        }
        break;
      case 'ambush':
        this.vel.set(0, 0, 0);
        break;
      default: break;
    }
  }

  _villager(dt) {
    if (this.fleeTo) {
      const dx = this.fleeTo[0] - this.pos.x, dz = this.fleeTo[1] - this.pos.z;
      const dd = Math.hypot(dx, dz);
      if (dd < 1) { this.active = false; this.root.visible = false; return; }
      this._moveDir(dx / dd, dz / dd, this.def.run, dt);
      this.play('runVillager', { fade: 0.2 });
    } else {
      this.vel.set(0, 0, 0);
      this.play('cower', { fade: 0.3 });
    }
  }

  _moveDir(dx, dz, speed, dt) {
    this.vel.x = damp(this.vel.x, dx * speed, 8, dt);
    this.vel.z = damp(this.vel.z, dz * speed, 8, dt);
    this.yaw = dampAngle(this.yaw, Math.atan2(dx, dz), 8, dt);
  }
  _seek(target, speed, dt) {
    const dx = target.x - this.pos.x, dz = target.z - this.pos.z;
    const dd = Math.hypot(dx, dz) || 1;
    this._moveDir(dx / dd, dz / dd, speed, dt);
  }
  _loseInterest(dt, d) {
    const locked = this.encounter && this.encounter.locked;
    if (d > 32 && !locked) {
      this.lostT += dt;
      if (this.lostT > 5) { this.lostT = 0; this._releaseToken(); this.setState('return'); }
    } else this.lostT = 0;
  }

  _defend(dt, p, d) {
    const C = this.def.clips;
    if (!p.alive) { this._releaseToken(); this.setState('return'); return; }
    this.faceTo(p.pos.x, p.pos.z, 9, dt);
    // React to the player's swing: block or dodge.
    if (p.state === 'attack' && d < 3.6 && !this._reacted) {
      this._reacted = true;
      const roll = this.r();
      if (roll < this.def.dodgeChance) return this._dodge(p);
      if (roll < this.def.dodgeChance + this.def.blockChance) { this._startBlock(0.7); return; }
    }
    if (p.state !== 'attack') this._reacted = false;

    if (this.token && this.cooldown <= 0) {
      const name = this._chooseAttack(d);
      if (name === 'throw' && d < 4) { this.pendingAttack = 'quick'; }
      else this.pendingAttack = name;
      const A = (this.attackTable || ATTACKS)[this.pendingAttack];
      if (A.charge || this.pendingAttack === 'throw' || A.shock && !A.hits.length || d <= this.def.reach) this._startAttack(this.pendingAttack);
      else this.setState('approach');
      return;
    }
    // Keep a fighting distance and circle.
    const ideal = this.token ? 3.2 : 5.2 + (this.type === 'ninja' ? 1 : 0);
    const dx = (p.pos.x - this.pos.x) / (d || 1), dz = (p.pos.z - this.pos.z) / (d || 1);
    let mx = 0, mz = 0;
    if (d > ideal + 1.2) { mx += dx; mz += dz; }
    else if (d < ideal - 1.2) { mx -= dx; mz -= dz; }
    this.strafeT -= dt;
    if (this.strafeT <= 0) { this.strafeT = 1.5 + this.r() * 2.5; if (this.r() < 0.4) this.circleDir *= -1; }
    mx += -dz * this.circleDir * 0.8;
    mz += dx * this.circleDir * 0.8;
    const ml = Math.hypot(mx, mz);
    const spd = d > ideal + 3 ? this.def.run : this.def.walk;
    if (ml > 0.01) {
      this.vel.x = damp(this.vel.x, (mx / ml) * spd, 6, dt);
      this.vel.z = damp(this.vel.z, (mz / ml) * spd, 6, dt);
    }
    const sideways = Math.abs(dx * this.vel.z - dz * this.vel.x) > Math.abs(dx * this.vel.x + dz * this.vel.z);
    this.play(d > ideal + 3 ? C.run : sideways ? C.strafe : C.walk, { fade: 0.25 });
    if (d > 9) this.setState('chase');
    this._loseInterest(dt, d);
  }

  _chooseAttack(d) {
    const list = this.def.attacks;
    let pick = list[Math.floor(this.r() * list.length)];
    if (pick === 'charge' && (d < 5 || d > 14)) pick = 'palm';
    if (pick === 'stomp' && d > 6) pick = 'palm';
    return pick;
  }

  _startAttack(name, counter = false) {
    const A = (this.attackTable || ATTACKS)[name] || ATTACKS.slash;
    if (A.charge) return this._startCharge();
    this.atk = { name, A, hitDone: [], telegraphed: false, thrown: false, shocked: false, id: attackSerial++, fired: [] };
    this.setState('attack');
    const spd = (this.type === 'elite' && counter ? 1.25 : this.speedMult || 1) * (A.speed || 1);
    this.play(A.clip, { fade: 0.1, speed: spd, restart: true });
    this.vel.set(0, 0, 0);
    if (counter) this.game.ui.floatText(this.chestPos, 'Counter', 'red');
  }

  _attackTick(dt, p) {
    const a = this.atk;
    if (!a) return this._endAttack();
    const A = a.A;
    const t = this.animTime;
    // Track the player during the wind-up, commit once the swing starts.
    if (t < A.telegraph) this.faceTo(p.pos.x, p.pos.z, 6, dt);
    if (!a.telegraphed && t >= A.telegraph - 0.12) {
      a.telegraphed = true;
      const tip = this.model.weaponTip.getWorldPosition(_v);
      if (this.def.unarmed) tip.copy(this.chestPos);
      this.game.particles.glow.spawn(tip.x, tip.y, tip.z, 0, 0, 0, { cell: CELL.glint, rot: 0.3, spin: 2, life: 0.3, size: A.unblockable ? 420 : 280, endSize: 60, color: A.unblockable ? PERIL : GLINT, fadeIn: 0.25 });
      this.game.audio.sfx(A.unblockable ? 'peril' : 'glint');
      if (A.unblockable) this.flash(0xff2010, 0.5, 0.8);
      if (this.trail) this.trail.start();
      this.game.audio.sfx('swing', { pitch: 0.8, vol: 0.7, delay: 0.1 });
    }
    // Lunges.
    const L = (A.lunge2 && t >= A.lunge2[0]) ? A.lunge2 : A.lunge;
    if (L && t >= L[0] && t <= L[1]) {
      const f = this.forward;
      const v = L[2] / (L[1] - L[0]) * 0.5;
      const d = this.distTo(p);
      const k = d < 1.4 ? 0.2 : 1;
      this.vel.set(f.x * v * k, 0, f.z * v * k);
    } else this.vel.multiplyScalar(Math.exp(-dt * 10));
    // Hit windows.
    A.hits.forEach((w, i) => {
      if (a.hitDone[i] || t < w[0] || t > w[1]) return;
      const dx = p.pos.x - this.pos.x, dz = p.pos.z - this.pos.z;
      const d = Math.hypot(dx, dz) - p.radius;
      if (d > A.range * (this.scale > 1.2 ? 1.15 : 1)) return;
      if (Math.abs(angleDiff(this.yaw, Math.atan2(dx, dz))) > (A.arc * Math.PI) / 360) return;
      if (Math.abs(p.pos.y - this.pos.y) > 1.8) return;
      a.hitDone[i] = true;
      const res = p.receiveHit({ dmg: this.dmg * A.dmg, source: this, pos: this.pos.clone(), unblockable: A.unblockable, knock: A.knock || 3.5, knockdown: A.knockdown, id: `${a.id}-${i}` });
      if (this.onAttackResult) this.onAttackResult(res, A);
    });
    if (A.shock && !a.shocked && t >= A.shock.at) {
      a.shocked = true;
      const f = this.forward;
      const x = this.pos.x + f.x * 1.6 * this.scale, z = this.pos.z + f.z * 1.6 * this.scale;
      this.game.combat.shockwave(x, z, A.shock.radius, A.shock.speed, { dmg: this.dmg * 0.9, source: this, unblockable: true, knock: 6, knockdown: true, id: `${a.id}-s` });
      this.game.particles.shockwave(_v.set(x, this.game.world.height(x, z), z), 2.5);
      this.game.audio.sfx('slam');
      this.game.cam.shake(0.35);
    }
    // Scripted events (boss specials).
    if (A.events) A.events.forEach((ev, i) => {
      if (a.fired[i] || t < ev.at) return;
      a.fired[i] = true;
      ev.fn(this, p, a);
    });
    if (A.throwAt && !a.thrown && t >= A.throwAt) {
      a.thrown = true;
      const from = this.model.bones.handL.getWorldPosition(new THREE.Vector3());
      const lead = p.pos.clone().addScaledVector(p.vel, 0.25);
      lead.y += 1.1;
      const dir = lead.sub(from).normalize();
      this.game.combat.projectile(from, dir, 20, { dmg: this.dmg * 0.8, source: this, knock: 2, id: `${a.id}-p` }, this.r() < 0.5 ? 'shuriken' : 'kunai');
      this.game.audio.sfx('throw');
    }
    const last = A.hits.length ? A.hits[A.hits.length - 1][1] : (A.shock ? A.shock.at : A.throwAt || 0.4);
    if (this.trail && t > last + 0.05) this.trail.stop();
    if (t >= this.model.duration - 0.03) this._endAttack();
  }

  _endAttack() {
    if (this.trail) this.trail.stop();
    this.atk = null;
    this.setState('recover');
    this.reactT = 0.45 + this.r() * 0.5;
    this._releaseToken();
    const g = this.def.gap;
    this.cooldown = g[0] + this.r() * (g[1] - g[0]);
  }
  _releaseToken() {
    if (this.token) { this.token = false; this.game.enemies.tokens--; }
  }

  _startCharge() {
    this.setState('charge');
    this.chargePhase = 0;
    this.play('roar', { fade: 0.1, speed: 1.6 });
    this.flash(0xff2010, 0.6, 0.8);
    this.game.audio.sfx('peril');
    this.chargeHit = false;
    this.atk = { id: attackSerial++ };
  }
  _chargeTick(dt, p) {
    if (this.chargePhase === 0) {
      this.vel.set(0, 0, 0);
      this.faceTo(p.pos.x, p.pos.z, 8, dt);
      if (this.stateTime > 0.7) {
        this.chargePhase = 1;
        this.stateTime = 0;
        this.chargeDir = this.forward;
        this.play('sumoCharge', { fade: 0.1 });
        this.game.audio.sfx('charge');
      }
      return;
    }
    const v = 10.5;
    this.vel.set(this.chargeDir.x * v, 0, this.chargeDir.z * v);
    if (this.r() < dt * 12) this.game.particles.dust(this.pos, 2, FX_COLORS.dust, 0.6, 60);
    const d = this.distTo(p);
    if (!this.chargeHit && d < this.radius + p.radius + 0.4) {
      this.chargeHit = true;
      p.receiveHit({ dmg: this.dmg * 1.3, source: this, pos: this.pos.clone(), unblockable: false, knock: 10, knockdown: true, id: `${this.atk.id}-c` });
    }
    // Smash through props on the way.
    this.game.destructibles.areaHit(this.pos, 1.6, 40, this);
    if (this.stateTime > 1.5 || (this.stateTime > 0.3 && this.speed < 2)) this._endAttack();
  }

  _startBlock(t) {
    this.setState('block');
    this.reactT = t;
    this.play('block', { fade: 0.08 });
  }

  _dodge(p) {
    const away = _v.set(this.pos.x - p.pos.x, 0, this.pos.z - p.pos.z).normalize();
    const side = new THREE.Vector3(-away.z, 0, away.x).multiplyScalar(this.r() < 0.5 ? -0.6 : 0.6);
    this.dodgeDir = away.clone().add(side).normalize();
    this.setState('dodge');
    this.invuln = 0.4;
    this.dodgeClip = this.def.nimble && this.r() < 0.5 ? 'backflip' : 'backstep';
    this.play(this.dodgeClip, { fade: 0.05, restart: true });
    this.game.audio.sfx('dodge', { vol: 0.6 });
    // Ninjas sometimes vanish in smoke and reappear behind the player.
    if (this.def.nimble && this.r() < 0.3) {
      this.game.particles.smokeBomb(this.pos);
      this.game.audio.sfx('smoke');
      const behind = Math.atan2(p.pos.x - this.pos.x, p.pos.z - this.pos.z);
      const nx = p.pos.x + Math.sin(behind) * 3.5, nz = p.pos.z + Math.cos(behind) * 3.5;
      if (this.game.world.isWalkable(nx, nz, 0.5)) {
        this.pos.set(nx, this.game.world.height(nx, nz), nz);
        this.game.particles.smokeBomb(this.pos);
      }
    }
  }

  _landed() {
    if (this.state === 'ambush') {
      this.game.particles.dust(this.pos, 8);
      this.game.audio.sfx('step', { surface: 'wood', vol: 1.2 });
      this.alert();
    }
  }

  // ---------------------------------------------------------------- taking damage
  takeHit(info) {
    if (!this.alive || this.def.harmless) return 'immune';
    if (this.invuln > 0 || this.state === 'dodge') return 'dodged';
    if (this.isUnaware()) this.alert();
    const toP = Math.atan2(info.source.pos.x - this.pos.x, info.source.pos.z - this.pos.z);
    const facing = Math.abs(angleDiff(this.yaw, toP)) < 1.2;
    if (this.state === 'block' && facing && !info.guardBreak) {
      this.blockedSomething = true;
      this.reactT = Math.max(this.reactT, this.stateTime + 0.35);
      this.play('blockHit', { fade: 0.03, restart: true });
      return 'blocked';
    }
    let dmg = info.dmg;
    if (this.armored && facing && !info.heavy && !info.counter) dmg *= 1 - (this.def.armor || 0.3);
    this.hp -= dmg;
    this.flash(info.counter ? 0xffd070 : 0xffffff, 0.14, 1.3);
    this.game.ui.damageNumber(this.chestPos, dmg, info.heavy || info.counter);
    this.seenBar = 4;
    if (this.hp <= 0) { this.die(info); return 'killed'; }
    // Poise decides whether the hit interrupts.
    this.poiseDmg += info.stagger || 1;
    const away = _v2.set(this.pos.x - info.source.pos.x, 0, this.pos.z - info.source.pos.z).normalize();
    const heavyBody = this.def.poise >= 4;
    this.applyKnockback(away, (info.knock || 2.5) * (heavyBody ? 0.35 : 1));
    if (this.state === 'attack' && this.poiseDmg < this.def.poise && !info.heavy) return 'hit';
    if (this.state === 'charge') return 'hit';
    if (this.poiseDmg >= this.def.poise * 2.2 || (info.heavy && info.stagger >= 3 && !heavyBody)) {
      this.poiseDmg = 0;
      this._interrupt('knockdown', 1.35);
      this.applyKnockback(away, 3, 3);
    } else if (this.poiseDmg >= this.def.poise) {
      this._interrupt('stagger', 0.85);
    } else if (!heavyBody) {
      this._interrupt('hit', 0.36);
    }
    return 'hit';
  }

  _interrupt(state, time) {
    if (this.trail) this.trail.stop();
    if (this.state === 'attack' || this.state === 'charge') { this.atk = null; this._releaseToken(); this.cooldown = 0.8 + this.r(); }
    this.setState(state);
    this.reactT = time;
    this.play(state, { fade: 0.04, restart: true });
  }

  onParried(player) {
    this.poiseDmg = 0;
    this._interrupt('stagger', 1.6);
    this.flash(0x7ae0ff, 0.5, 1.2);
    const away = _v2.set(this.pos.x - player.pos.x, 0, this.pos.z - player.pos.z).normalize();
    this.applyKnockback(away, 3.5);
  }

  die(info) {
    if (!this.alive) return;
    this.alive = false;
    this.hp = 0;
    this._releaseToken();
    if (this.trail) this.trail.stop();
    this.setState('dead');
    this.play('defeat', { fade: 0.08 });
    if (info && info.source) {
      const away = _v2.set(this.pos.x - info.source.pos.x, 0, this.pos.z - info.source.pos.z).normalize();
      this.applyKnockback(away, 5);
    }
    this.game.onEnemyDefeated(this, info);
    if (this.encounter) this.encounter.onDeath(this);
  }

  _deadTick(dt) {
    this.vel.set(0, 0, 0);
    if (this.stateTime > 2.4 && !this.dissolved) {
      this.dissolved = true;
      this.game.particles.dissolve(this.pos, new THREE.Color(0x1a1418), 30);
      this.game.particles.embers(this.chestPos, 6);
    }
    if (this.stateTime > 2.6) {
      this.root.visible = false;
      this.active = false;
    }
  }

  dispose() {
    if (this.trail) this.trail.dispose();
    super.dispose();
  }
}

// ------------------------------------------------------------------ encounters
export class Encounter {
  constructor(manager, cfg) {
    this.manager = manager;
    this.game = manager.game;
    this.cfg = cfg;
    this.id = cfg.id;
    this.x = cfg.x; this.z = cfg.z;
    this.r = cfg.r || 14;
    this.waves = cfg.waves || [];
    this.waveIndex = -1;
    this.members = [];
    this.started = false;
    this.cleared = false;
    this.locked = false;
    this.lock = cfg.lock ? this.game.world.addLock(cfg.x, cfg.z, cfg.lockR || this.r + 2) : null;
    this.nextWaveDelay = 0;
    this.required = cfg.required !== false;
  }
  // Spawns the first wave's placed enemies at level start so they can patrol. Ambushers
  // (drop, smoke, run) in the first wave stay hidden until the fight starts.
  prepare() {
    if (!this.waves.length) return;
    this._spawnWave(0, true);
  }
  _spawnWave(i, initial = false, only = null) {
    this.waveIndex = i;
    const wave = only || this.waves[i];
    if (initial) this.deferred = [];
    for (const s of wave) {
      if (initial && s.spawn && s.spawn !== 'placed') { this.deferred.push(s); continue; }
      const e = this.manager.create(s.type, { patrol: s.patrol, seed: s.seed, hpMult: s.hpMult });
      e.encounter = this;
      this.members.push(e);
      const mode = initial ? (s.spawn || 'placed') : (s.spawn === 'placed' || !s.spawn ? 'run' : s.spawn);
      const delay = initial ? 0 : (s.delay || 0);
      const go = () => {
        e.spawn(s.x, s.z, s.yaw ?? Math.atan2(this.x - s.x, this.z - s.z), mode);
        if (!initial && mode === 'run') e.alert(false);
      };
      if (delay) setTimeout(go, delay * 1000); else go();
    }
    if (!initial && this.cfg.waveMessages && this.cfg.waveMessages[i]) this.game.ui.message(this.cfg.waveMessages[i]);
  }
  start() {
    if (this.started) return;
    this.started = true;
    if (this.deferred && this.deferred.length) { const d = this.deferred; this.deferred = []; this._spawnWave(0, false, d); }
    if (this.lock) { this.lock.active = true; this.locked = true; this.game.level.showLock(this, true); }
    for (const m of this.members) if (m.alive && m.isUnaware()) m.alert(false);
    // A message can be a function of the game, to name the right control for touch, pad or mouse.
    const msg = typeof this.cfg.message === 'function' ? this.cfg.message(this.game) : this.cfg.message;
    if (msg) this.game.ui.message(msg);
    this.game.audio.combat(true);
    if (this.cfg.onStart) this.cfg.onStart(this.game);
  }
  onAlert() {
    if (!this.started) this.start();
  }
  onDeath() {}
  get alive() { return this.members.filter((m) => m.alive).length; }
  update(dt) {
    if (this.cleared) return;
    const p = this.game.player;
    if (!this.started && p && p.alive) {
      const d = Math.hypot(p.pos.x - this.x, p.pos.z - this.z);
      if (d < (this.cfg.trigger || this.r * 0.8)) this.start();
    }
    if (!this.started) return;
    if (this.alive <= (this.cfg.nextAt ?? 1) && this.waveIndex < this.waves.length - 1) {
      this.nextWaveDelay += dt;
      if (this.nextWaveDelay > 1.2 || this.alive === 0) {
        this.nextWaveDelay = 0;
        this._spawnWave(this.waveIndex + 1);
      }
    }
    if (this.alive === 0 && this.waveIndex >= this.waves.length - 1) this._clear();
  }
  _clear() {
    this.cleared = true;
    if (this.lock) { this.lock.active = false; this.locked = false; this.game.level.showLock(this, false); }
    if (!this.cfg.silent) this.game.ui.message(this.cfg.clearMessage || 'Area cleared', 'small');
    this.game.audio.sfx('clear');
    if (this.cfg.onClear) this.cfg.onClear(this.game);
    this.game.level.onEncounterCleared(this);
    if (!this.manager.encounters.some((e) => e.started && !e.cleared)) this.game.audio.combat(false);
  }
}

// ------------------------------------------------------------------ manager / director
export class EnemyManager {
  constructor(game) {
    this.game = game;
    this.list = [];
    this.encounters = [];
    this.tokens = 0;
    this.maxTokens = 2;
  }
  create(type, opts) {
    const e = new Enemy(this.game, type, opts);
    this.list.push(e);
    return e;
  }
  add(enemy) { this.list.push(enemy); return enemy; }
  addEncounter(cfg) {
    const enc = new Encounter(this, cfg);
    this.encounters.push(enc);
    return enc;
  }
  nearest(pos, maxD = 10, exclude = null) {
    let best = null, bd = maxD;
    for (const e of this.list) {
      if (!e.alive || !e.active || e === exclude || e.def.harmless) continue;
      const d = Math.hypot(e.pos.x - pos.x, e.pos.z - pos.z);
      if (d < bd) { bd = d; best = e; }
    }
    return best;
  }
  noise(pos, radius) {
    for (const e of this.list) if (e.alive && e.active) e.hear(pos, radius);
  }
  update(dt) {
    for (const enc of this.encounters) enc.update(dt);
    // Attack tokens: a few at a time, nearest first.
    const engaged = this.list.filter((e) => e.engaged && !e.boss);
    this.tokens = engaged.filter((e) => e.token).length;
    if (this.tokens < this.maxTokens) {
      const p = this.game.player;
      const waiting = engaged.filter((e) => !e.token && e.cooldown <= 0 && (e.state === 'defend' || e.state === 'chase')).sort((a, b) => a.distTo(p) - b.distTo(p));
      for (const e of waiting) {
        if (this.tokens >= this.maxTokens) break;
        e.token = true;
        this.tokens++;
      }
    }
    for (const e of this.list) e.update(dt);
    this._separate();
  }
  _separate() {
    const p = this.game.player;
    const act = this.list.filter((e) => e.active && e.alive);
    for (let i = 0; i < act.length; i++) {
      const a = act[i];
      for (let j = i + 1; j < act.length; j++) {
        const b = act[j];
        const dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z;
        const min = a.radius + b.radius;
        const d2 = dx * dx + dz * dz;
        if (d2 < min * min && d2 > 1e-6) {
          const d = Math.sqrt(d2), push = (min - d) * 0.5;
          a.pos.x -= (dx / d) * push; a.pos.z -= (dz / d) * push;
          b.pos.x += (dx / d) * push; b.pos.z += (dz / d) * push;
        }
      }
      if (p && p.alive && p.state !== 'dodge') {
        const dx = p.pos.x - a.pos.x, dz = p.pos.z - a.pos.z;
        const min = a.radius + p.radius;
        const d2 = dx * dx + dz * dz;
        if (d2 < min * min && d2 > 1e-6) {
          const d = Math.sqrt(d2), push = min - d;
          const wa = a.scale > 1.2 ? 0.15 : 0.6;
          a.pos.x -= (dx / d) * push * wa; a.pos.z -= (dz / d) * push * wa;
          p.pos.x += (dx / d) * push * (1 - wa); p.pos.z += (dz / d) * push * (1 - wa);
        }
      }
    }
  }
  get engagedCount() { return this.list.filter((e) => e.engaged).length; }
  clear() {
    for (const e of this.list) e.dispose();
    this.list.length = 0;
    this.encounters.length = 0;
    this.tokens = 0;
  }
}

export { POINTS };
