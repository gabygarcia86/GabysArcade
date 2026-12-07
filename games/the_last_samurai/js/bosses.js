// The five boss duels. Each boss reuses the enemy attack runner (wind-up, telegraph, hit windows,
// lunges) with its own move table, phase thresholds and special behaviour:
//   Shadow Assassin  - vanishing smoke teleports, shuriken fans, smoke clones
//   Iron Warlord     - heavy cleaves, ground slams, charges, an armoured "iron stance" phase
//   Crimson Blade    - fast combos, crimson slash waves, an iai counter stance
//   Dragon General   - wide naginata sweeps, dragon flame, a guarded stance, reinforcements
//   Lord Akuma       - everything, then a second-phase transformation to dual blades and lightning
import * as THREE from 'three';
import { Enemy, ATTACKS } from './enemies.js';
import { angleDiff, clamp, rng } from './utils.js';
import { FX_COLORS } from './particles.js';

const _v = new THREE.Vector3();
const RED = new THREE.Color(0xff2a2a);
const VIOLET = new THREE.Color(0xb06cff);
const JADE = new THREE.Color(0x7cf0c4);
const FIRE = new THREE.Color(0xff8a2a);

// Shared helpers used inside move events.
const waveAt = (b, p, angleOffset = 0, color = 0xff3a3a, speed = 16, range = 22) => {
  const yaw = Math.atan2(p.pos.x - b.pos.x, p.pos.z - b.pos.z) + angleOffset;
  const dir = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
  b.game.combat.wave(b.pos.x + dir.x, b.pos.y + 1.1, b.pos.z + dir.z, dir, speed, range, { dmg: b.dmg * 0.9, source: b, knock: 4 }, color);
  b.game.audio.sfx('wave');
};
const shurikenFan = (b, p, count = 5, spread = 0.7) => {
  const from = b.model.bones.handL.getWorldPosition(new THREE.Vector3());
  const base = Math.atan2(p.pos.x - from.x, p.pos.z - from.z);
  for (let i = 0; i < count; i++) {
    const a = base + (i - (count - 1) / 2) * (spread / Math.max(1, count - 1));
    const dir = new THREE.Vector3(Math.sin(a), (p.pos.y + 1.1 - from.y) / 12, Math.cos(a));
    b.game.combat.projectile(from, dir, 19, { dmg: b.dmg * 0.55, source: b, knock: 2 }, 'shuriken');
  }
  b.game.audio.sfx('throw');
};

const BOSS_INFO = {
  shadow_assassin: { name: 'The Shadow Assassin', kanji: '影', title: 'Blade of the Unseen', hp: 620, dmg: 10, walk: 3.2, run: 8, phases: [0.6, 0.3], rim: 0x8a5ad0, trail: 0xb48aff },
  iron_warlord: { name: 'The Iron Warlord', kanji: '鉄', title: 'Wall of the Northern Pass', hp: 1250, dmg: 20, walk: 1.9, run: 4.2, phases: [0.66, 0.33], rim: 0xd08a4a, trail: 0xffc890 },
  crimson_blade: { name: 'The Crimson Blade', kanji: '紅', title: 'Commander of the Red Hand', hp: 1350, dmg: 15, walk: 2.8, run: 6.5, phases: [0.5], rim: 0xd03030, trail: 0xff4040 },
  dragon_general: { name: 'The Dragon General', kanji: '龍', title: 'Keeper of the Fortress of Ashes', hp: 1750, dmg: 18, walk: 2.2, run: 5.2, phases: [0.66, 0.33], rim: 0x4ad0a0, trail: 0x9affd8 },
  lord_akuma: { name: 'Lord Akuma', kanji: '悪魔', title: 'Warlord of the Black Flame', hp: 2600, dmg: 19, walk: 2.4, run: 6, phases: [0.5], rim: 0xd02020, trail: 0xff3030 },
};

function movesFor(type) {
  const base = (name, over) => ({ ...ATTACKS[name], ...over });
  switch (type) {
    case 'shadow_assassin': return {
      quick: base('quick', { speed: 1.15, dmg: 1 }),
      flurry: base('combo', { speed: 1.4, dmg: 0.75, telegraph: 0.3 }),
      dash: { clip: 'dashSlash', hits: [[0.16, 0.42]], range: 2.6, arc: 140, dmg: 1.3, telegraph: 0.12, lunge: [0.1, 0.38, 9], speed: 1 },
      fan: { clip: 'throw', hits: [], telegraph: 0.2, events: [{ at: 0.33, fn: (b, p) => shurikenFan(b, p, b.phase >= 2 ? 7 : 5) }] },
      vanish: { clip: 'crouch', hits: [], telegraph: 0.05, events: [{ at: 0.2, fn: (b, p) => b.vanishBehind(p) }] },
    };
    case 'iron_warlord': return {
      cleave: base('overhead', { speed: 0.82, dmg: 1.5, range: 3.6, knock: 7, shock: { at: 0.86, radius: 5, speed: 9 } }),
      sweep: base('sweep', { speed: 0.85, dmg: 1.2, range: 4.0, arc: 220 }),
      slam: base('smash', { speed: 0.9, dmg: 1.6, range: 3.6, shock: { at: 1.0, radius: 11, speed: 12 } }),
      charge: { charge: true, telegraph: 0.6 },
      quake: { clip: 'roar', hits: [], telegraph: 0.3, unblockable: true, events: [
        { at: 0.5, fn: (b, p) => b.quake(p, 0) }, { at: 0.9, fn: (b, p) => b.quake(p, 1) }, { at: 1.3, fn: (b, p) => b.quake(p, 2) }] },
    };
    case 'crimson_blade': return {
      combo: base('combo', { speed: 1.25, dmg: 0.85 }),
      slash: base('slash', { speed: 1.2 }),
      dash: { clip: 'dashSlash', hits: [[0.16, 0.42]], range: 2.8, arc: 150, dmg: 1.4, telegraph: 0.14, lunge: [0.1, 0.38, 10] },
      crescent: { ...ATTACKS.slash, speed: 1.1, events: [{ at: 0.62, fn: (b, p) => waveAt(b, p) }] },
      triple: { ...ATTACKS.sweep, speed: 1.0, hits: [[0.65, 0.84]], events: [{ at: 0.72, fn: (b, p) => { waveAt(b, p, -0.35); waveAt(b, p, 0); waveAt(b, p, 0.35); } }] },
    };
    case 'dragon_general': return {
      spin: base('sweep', { clip: 'e_spin', hits: [[0.42, 0.98]], range: 4.4, arc: 360, dmg: 1.1, telegraph: 0.32, speed: 0.95 }),
      thrust: base('thrust', { range: 4.8, dmg: 1.25, lunge: [0.42, 0.58, 6] }),
      combo: base('combo', { range: 3.8, speed: 1.05 }),
      charge: { clip: 'dashSlash', hits: [[0.16, 0.42]], range: 3.6, arc: 120, dmg: 1.5, telegraph: 0.14, lunge: [0.1, 0.38, 11], speed: 0.95 },
      flame: { clip: 'roar', hits: [], telegraph: 0.3, unblockable: true, speed: 1.1, events: [{ at: 0.38, fn: (b, p) => b.breathe(p) }] },
    };
    case 'lord_akuma': return {
      combo: base('combo', { speed: 1.15, dmg: 0.95, range: 3.2 }),
      overhead: base('overhead', { speed: 0.95, dmg: 1.5, range: 3.4, shock: { at: 0.86, radius: 7, speed: 11 }, unblockable: true, knockdown: true }),
      dash: { clip: 'dashSlash', hits: [[0.16, 0.42]], range: 3.2, arc: 150, dmg: 1.4, telegraph: 0.14, lunge: [0.1, 0.38, 11] },
      crescent: { ...ATTACKS.slash, speed: 1.15, events: [{ at: 0.62, fn: (b, p) => waveAt(b, p, 0, 0xff2020) }] },
      spin: base('sweep', { clip: 'e_spin', hits: [[0.42, 0.98]], range: 4.0, arc: 360, dmg: 1.1, telegraph: 0.3, speed: 1.1 }),
      storm: { clip: 'roar', hits: [], telegraph: 0.3, events: [{ at: 0.45, fn: (b, p) => b.lightningStorm(p) }] },
      triple: { ...ATTACKS.sweep, speed: 1.15, events: [{ at: 0.72, fn: (b, p) => { for (let i = -2; i <= 2; i++) waveAt(b, p, i * 0.28, 0xff2020, 17); } }] },
    };
    default: return {};
  }
}

export class Boss extends Enemy {
  constructor(game, type, opts = {}) {
    super(game, type, opts);
    const info = BOSS_INFO[type];
    this.info = info;
    this.boss = true;
    this.def = {
      ...this.def, name: info.name, walk: info.walk, run: info.run, reach: type === 'dragon_general' ? 3.6 : type === 'iron_warlord' ? 3.4 : 2.6,
      poise: 999, blockChance: 0, dodgeChance: 0, gap: [0.6, 1.4], clips: { idle: 'guard', walk: 'walkGuard', run: 'run', strafe: 'strafe', patrol: 'walk' }, rim: info.rim,
    };
    this.maxHp = Math.round(info.hp * (opts.hpMult || 1));
    this.hp = this.maxHp;
    this.dmg = info.dmg;
    this.attackTable = movesFor(type);
    this.phase = 1;
    this.phaseMarks = info.phases;
    this.model.setRim(info.rim, 0.9);
    if (this.trail) this.trail.setColor(info.trail);
    this.alertRange = 60;
    this.staggerMeter = 0;
    this.r = rng(1234);
    this.speedMult = 1;
    this.special = null;
    this.armorT = 0;
    this.armorHits = 0;
    this.stanceT = 0;
    this.clones = [];
    this.reinforced = false;
    this.transformed = false;
  }

  get name() { return this.info.name; }

  // ---------------------------------------------------------------- brain
  _think(dt, p) {
    if (this.state === 'intro' || this.state === 'phaseShift') {
      this.vel.set(0, 0, 0);
      if (this.state === 'phaseShift') this._phaseShiftTick(dt);
      return;
    }
    if (this.state === 'stance') return this._stanceTick(dt, p);
    if (this.state === 'ironStance') return this._ironTick(dt, p);
    if (this.state === 'defend') return this._bossDefend(dt, p);
    if (this.state === 'chase' || this.state === 'idle' || this.state === 'patrol') { this.setState('defend'); return; }
    super._think(dt, p);
  }

  _bossDefend(dt, p) {
    const d = this.distTo(p);
    if (!p.alive) { this.vel.set(0, 0, 0); this.play('guard', { fade: 0.3 }); return; }
    this.faceTo(p.pos.x, p.pos.z, 8, dt);
    // Bosses react to swings too.
    if (p.state === 'attack' && d < 3.8 && !this._reacted && this.cooldown > 0.2) {
      this._reacted = true;
      const r = this.r();
      if (this.type === 'shadow_assassin' && r < 0.3) return this._dodge(p);
      if (this.type === 'crimson_blade' && r < 0.25) return this._dodge(p);
      if (this.type === 'dragon_general' && r < 0.25) return this._startBlock(0.9);
      if (this.type === 'lord_akuma' && r < 0.2) return this._startBlock(0.6);
    }
    if (p.state !== 'attack') this._reacted = false;
    if (this.cooldown <= 0) {
      const move = this.chooseMove(d);
      if (move === 'stance') return this._startStance();
      if (move === 'ironStance') return this._startIron();
      const A = this.attackTable[move];
      this.pendingAttack = move;
      if (!A.hits || !A.hits.length || A.charge || d <= this.def.reach || (A.lunge && A.lunge[2] >= 8 && d < 12)) this._startAttack(move);
      else this.setState('approach');
      return;
    }
    // Circle at mid range.
    const ideal = this.type === 'iron_warlord' ? 3.6 : 4.5;
    const dx = (p.pos.x - this.pos.x) / (d || 1), dz = (p.pos.z - this.pos.z) / (d || 1);
    let mx = -dz * this.circleDir * 0.7, mz = dx * this.circleDir * 0.7;
    if (d > ideal + 1) { mx += dx; mz += dz; } else if (d < ideal - 1.5) { mx -= dx * 0.7; mz -= dz * 0.7; }
    this.strafeT -= dt;
    if (this.strafeT <= 0) { this.strafeT = 1.2 + this.r() * 2; if (this.r() < 0.5) this.circleDir *= -1; }
    const ml = Math.hypot(mx, mz) || 1;
    const spd = d > ideal + 4 ? this.def.run : this.def.walk;
    this.vel.x += ((mx / ml) * spd - this.vel.x) * Math.min(1, dt * 6);
    this.vel.z += ((mz / ml) * spd - this.vel.z) * Math.min(1, dt * 6);
    this.play(d > ideal + 4 ? 'run' : 'strafe', { fade: 0.25 });
  }

  _endAttack() {
    super._endAttack();
    // Bosses recover faster as the fight goes on, but always leave a punish window.
    const base = [1.0, 0.8, 0.6][this.phase - 1] || 0.6;
    // The Shadow Assassin is the first boss, so he leaves a little more room to strike back.
    this.cooldown = base + this.r() * 0.6 + (this.type === 'shadow_assassin' ? 0.25 : 0);
    this.reactT = 0.5 + (this.phase === 1 ? 0.3 : 0.1);
  }

  chooseMove(d) {
    const r = this.r();
    const P = this.phase;
    switch (this.type) {
      case 'shadow_assassin':
        if (d > 7) return r < 0.4 ? 'fan' : r < 0.8 ? 'dash' : 'vanish';
        if (P >= 2 && r < 0.25) return 'vanish';
        return r < 0.45 ? 'flurry' : r < 0.75 ? 'quick' : r < 0.9 ? 'dash' : 'fan';
      case 'iron_warlord':
        if (d > 8) return r < 0.6 ? 'charge' : P >= 2 ? 'quake' : 'slam';
        if (P >= 2 && r < 0.2) return 'quake';
        return r < 0.35 ? 'cleave' : r < 0.65 ? 'sweep' : r < 0.85 ? 'slam' : 'charge';
      case 'crimson_blade':
        if (d > 7) return r < 0.5 ? 'crescent' : P >= 2 ? 'triple' : 'dash';
        if (r < 0.18) return 'stance';
        return r < 0.5 ? 'combo' : r < 0.7 ? 'slash' : r < 0.85 ? 'dash' : P >= 2 ? 'triple' : 'crescent';
      case 'dragon_general':
        if (d > 8) return r < 0.6 ? 'charge' : 'thrust';
        if (P >= 2 && r < 0.22) return 'flame';
        return r < 0.3 ? 'spin' : r < 0.55 ? 'combo' : r < 0.8 ? 'thrust' : 'charge';
      case 'lord_akuma':
        if (d > 7) return r < 0.4 ? 'crescent' : r < 0.7 ? 'dash' : P >= 2 ? 'storm' : 'crescent';
        if (r < 0.14) return 'stance';
        if (P >= 2) return r < 0.35 ? 'combo' : r < 0.5 ? 'spin' : r < 0.65 ? 'triple' : r < 0.8 ? 'storm' : 'overhead';
        return r < 0.4 ? 'combo' : r < 0.6 ? 'overhead' : r < 0.8 ? 'dash' : 'crescent';
      default: return 'combo';
    }
  }

  // ---------------------------------------------------------------- specials
  vanishBehind(p) {
    this.game.particles.smokeBomb(this.pos, new THREE.Color(0x2a2236), 1.2);
    this.game.audio.sfx('smoke');
    const a = p.yaw + Math.PI + (this.r() - 0.5) * 1.2;
    const nx = p.pos.x + Math.sin(a) * 2.6, nz = p.pos.z + Math.cos(a) * 2.6;
    if (this.game.world.isWalkable(nx, nz, 0.6)) this.pos.set(nx, this.game.world.height(nx, nz), nz);
    this.faceTo(p.pos.x, p.pos.z, 999);
    this.game.particles.smokeBomb(this.pos, new THREE.Color(0x2a2236), 0.8);
    // Follow straight into a quick cut.
    setTimeout(() => { if (this.alive && this.state === 'attack') this._startAttack('quick'); }, 120);
  }

  quake(p, i) {
    // Ground eruptions telegraphed around the player.
    const n = 3 + this.phase;
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2 + i;
      const r = i === 0 ? 0 : 2.5 + i * 1.5;
      const x = p.pos.x + Math.cos(a) * r, z = p.pos.z + Math.sin(a) * r;
      if (!this.game.world.isWalkable(x, z, 0)) continue;
      this.game.combat.circle(x, z, 1.8, 0.9, { dmg: this.dmg * 0.8, source: this, unblockable: true, knock: 6, knockdown: true }, {
        onFire: (h) => {
          this.game.particles.shockwave(_v.set(h.x, h.y, h.z), 1.8);
          this.game.particles.dust(_v.set(h.x, h.y, h.z), 14, FX_COLORS.dust, 1.5, 120);
          this.game.audio.sfx('slam', { vol: 0.6 });
        },
      });
      if (i === 0) break;
    }
    this.game.cam.shake(0.25);
  }

  breathe(p) {
    const f = this.forward;
    const origin = this.pos.clone().add(new THREE.Vector3(0, 2.2 * this.scale, 0)).addScaledVector(f, 1);
    this.game.audio.sfx('flame');
    this.game.combat.cone(this.pos.clone(), f, 9, 0.75, 1.2, { dmg: this.dmg * 1.1, source: this, unblockable: true, knock: 5 }, (h, dt) => {
      for (let i = 0; i < 6; i++) {
        const spread = (this.r() - 0.5) * 0.8;
        const dir = new THREE.Vector3(Math.sin(Math.atan2(f.x, f.z) + spread), -0.15, Math.cos(Math.atan2(f.x, f.z) + spread));
        const s = 10 + this.r() * 6;
        this.game.particles.glow.spawn(origin.x, origin.y, origin.z, dir.x * s, dir.y * s, dir.z * s, { life: 0.6, size: 90 + this.r() * 90, endSize: 220, color: this.r() < 0.5 ? JADE : FIRE, drag: 1.5 });
      }
    });
  }

  lightningStorm(p) {
    const n = 5 + this.phase;
    for (let k = 0; k < n; k++) {
      const a = this.r() * Math.PI * 2, r = k === 0 ? 0 : 2 + this.r() * 7;
      const x = p.pos.x + Math.cos(a) * r, z = p.pos.z + Math.sin(a) * r;
      if (!this.game.world.isWalkable(x, z, 0)) continue;
      this.game.combat.circle(x, z, 2.0, 1.0 + k * 0.18, { dmg: this.dmg * 0.9, source: this, unblockable: true, knock: 5, knockdown: true }, {
        color: 0xff3060,
        onFire: (h) => {
          this.game.weather.strike(true);
          this.game.weather.lightning.thunderAt = this.game.weather.time + 0.05;
          this.game.particles.sparks(_v.set(h.x, h.y + 0.5, h.z), null, 30, RED, 12);
          this.game.particles.shockwave(_v.set(h.x, h.y, h.z), 2, new THREE.Color(0xff5070));
          // Place the bolt right on the target.
          const L = this.game.weather.lightning;
          if (L.bolt) {
            const pts = [];
            let px = h.x, pz = h.z;
            for (let y = 40; y > h.y; y -= 5) { pts.push(new THREE.Vector3(px, y, pz)); px += (Math.random() - 0.5) * 2; pz += (Math.random() - 0.5) * 2; }
            pts.push(new THREE.Vector3(h.x, h.y, h.z));
            L.bolt.geometry.setFromPoints(pts);
          }
        },
      });
    }
  }

  _startStance() {
    // Counter stance: hitting him now triggers an instant counter-cut. Wait, or break it with a heavy.
    this.setState('stance');
    this.play('iai', { fade: 0.15 });
    this.stanceT = 2.4;
    this.flash(this.info.rim, 0.6, 0.8);
    this.game.audio.sfx('stance');
    this.game.ui.floatText(this.chestPos, 'Counter Stance', 'red');
  }
  _stanceTick(dt, p) {
    this.vel.set(0, 0, 0);
    this.faceTo(p.pos.x, p.pos.z, 4, dt);
    this.stanceT -= dt;
    if (this.r() < dt * 14) this.game.particles.glow.spawn(this.pos.x + (this.r() - 0.5), this.pos.y + this.r() * 2, this.pos.z + (this.r() - 0.5), 0, 1.5, 0, { life: 0.6, size: 30, endSize: 0, color: RED });
    if (this.stanceT <= 0) {
      if (this.distTo(p) < 6) this._startAttack('dash');
      else this.setState('defend');
    }
  }

  _startIron() {
    this.setState('ironStance');
    this.play('block', { fade: 0.2 });
    this.armorT = 7;
    this.armorHits = 0;
    this.model.setRim(0xffa040, 2.2);
    this.game.audio.sfx('stance');
    this.game.ui.message('Iron Stance: break his guard with heavy attacks', 'small');
  }
  _ironTick(dt, p) {
    this.vel.set(0, 0, 0);
    this.faceTo(p.pos.x, p.pos.z, 3, dt);
    this.armorT -= dt;
    if (this.armorT <= 0) { this.model.setRim(this.info.rim, 0.9); this._startAttack('slam'); }
  }

  // ---------------------------------------------------------------- damage and phases
  takeHit(info) {
    if (!this.alive) return 'immune';
    if (this.state === 'intro' || this.state === 'phaseShift' || this.state === 'dying') return 'immune';
    if (this.invuln > 0 || this.state === 'dodge') return 'dodged';
    if (this.state === 'stance') {
      if (info.heavy || info.guardBreak) {
        this.game.ui.floatText(this.chestPos, 'Stance Broken', 'gold');
        this._interrupt('stagger', 1.2);
        return this._damage(info, 1);
      }
      // Counter!
      this.game.particles.clash(this.chestPos);
      this.game.audio.sfx('clash');
      this._startAttack('dash', true);
      this.invuln = 0.3;
      return 'blocked';
    }
    if (this.state === 'ironStance') {
      if (info.heavy || info.counter) {
        this.armorHits++;
        this.game.particles.sparks(this.chestPos, null, 30, FIRE, 9);
        if (this.armorHits >= 3) {
          this.model.setRim(this.info.rim, 0.9);
          this.game.ui.floatText(this.chestPos, 'Armor Broken!', 'gold');
          this.game.audio.sfx('armorBreak');
          this._interrupt('knockdown', 2.2);
          return this._damage(info, 1.5);
        }
        return this._damage(info, 0.5);
      }
      this.game.particles.clash(this.chestPos);
      this.game.audio.sfx('hitArmor');
      return this._damage(info, 0.12) === 'killed' ? 'killed' : 'blocked';
    }
    const toP = Math.atan2(info.source.pos.x - this.pos.x, info.source.pos.z - this.pos.z);
    if (this.state === 'block' && Math.abs(angleDiff(this.yaw, toP)) < 1.2 && !info.guardBreak) {
      this.blockedSomething = true;
      this.play('blockHit', { fade: 0.03, restart: true });
      return 'blocked';
    }
    return this._damage(info, this.armored ? 0.85 : 1);
  }

  _damage(info, mult) {
    const dmg = info.dmg * mult;
    this.hp -= dmg;
    this.flash(info.counter ? 0xffd070 : 0xffffff, 0.12, 1.1);
    this.game.ui.damageNumber(this.chestPos, dmg, info.heavy || info.counter);
    // Bosses only stagger from parry counters and heavy finishers, building a stagger meter.
    this.staggerMeter += (info.heavy ? 18 : 6) + (info.counter ? 30 : 0);
    if (this.hp <= 0) { this.hp = 0; this.die(info); return 'killed'; }
    const next = this.phaseMarks[this.phase - 1];
    if (next && this.hp / this.maxHp <= next) { this._startPhaseShift(); return 'hit'; }
    if (this.staggerMeter >= 100 && this.state !== 'attack') {
      this.staggerMeter = 0;
      this._interrupt('stagger', 1.3);
    }
    return 'hit';
  }

  onParried(player) {
    this.staggerMeter += 40;
    this._interrupt('stagger', 1.4);
    this.flash(0x7ae0ff, 0.5, 1.2);
  }

  _startPhaseShift() {
    this.phase++;
    if (this.trail) this.trail.stop();
    this.atk = null;
    this.setState('phaseShift');
    this.invuln = 2.5;
    this.play('roar', { fade: 0.1 });
    this.game.audio.sfx('bossRoar');
    this.game.cam.shake(0.5);
    this.game.combat.slowmo(0.4, 0.8);
    this.game.ui.bossPhase(this.phase);
    this.speedMult = 1 + (this.phase - 1) * 0.12;
    this.cooldown = 2.2;
    const c = new THREE.Color(this.info.rim);
    this.game.particles.ring(this.pos, 7, c, 70, 1);
    this.game.particles.shockwave(this.pos, 7, c);
    // Push the player back.
    const p = this.game.player;
    if (this.distTo(p) < 6) p.applyKnockback(new THREE.Vector3(p.pos.x - this.pos.x, 0, p.pos.z - this.pos.z).normalize(), 9);
    this._onPhase(this.phase);
  }
  _phaseShiftTick(dt) {
    if (this.r() < dt * 25) this.game.particles.magic(this.pos, new THREE.Color(this.info.rim), 3, 1.2);
    if (this.stateTime > 1.6) this.setState('defend');
  }
  _onPhase(phase) {
    if (this.type === 'shadow_assassin') {
      this.spawnClones(phase === 2 ? 2 : 3);
    } else if (this.type === 'iron_warlord') {
      setTimeout(() => { if (this.alive) this._startIron(); }, 1700);
    } else if (this.type === 'crimson_blade') {
      this.model.setRim(0xff2020, 1.6);
      this.game.ui.message('The Crimson Blade burns brighter', 'small');
    } else if (this.type === 'dragon_general' && phase === 3 && !this.reinforced) {
      this.reinforced = true;
      this.game.level.reinforce(['elite', 'elite'], this);
      this.game.ui.message('Guards! Protect the General!', 'small');
    } else if (this.type === 'lord_akuma' && !this.transformed) {
      this.transformed = true;
      this.model.showOffhand(true);
      this.model.setRim(0xff1010, 2.2);
      this.game.ui.message('Lord Akuma unleashes the Black Flame', 'big');
      this.game.weather.cfg.lightningGap = 4;
      this.game.audio.setMusic('finalPhase');
      this.game.ui.flash('rgba(255,30,30,0.35)');
      this.attackTable.combo.speed = 1.4;
      this.attackTable.dash.lunge = [0.1, 0.38, 13];
    }
  }

  spawnClones(n) {
    const p = this.game.player;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + 0.7;
      const x = p.pos.x + Math.sin(a) * 6, z = p.pos.z + Math.cos(a) * 6;
      if (!this.game.world.isWalkable(x, z, 0.5)) continue;
      const c = new Enemy(this.game, 'shadow_assassin', { hpMult: 1 });
      c.def = { ...c.def, name: 'Shadow Clone', run: 7.2, walk: 3, reach: 2.2, dodgeChance: 0, blockChance: 0, attacks: ['quick', 'slash'], gap: [1.0, 2.0], poise: 0.1 };
      c.maxHp = c.hp = 1;
      c.dmg = this.dmg * 0.6;
      c.clone = true;
      c.model.setRim(0x8a5ad0, 1.5);
      c.materialsOpacity = true;
      this.game.enemies.add(c);
      c.spawn(x, z, 0, 'smoke');
      this.clones.push(c);
    }
    this.game.ui.message('Shadow clones! Each falls to a single strike', 'small');
  }

  die(info) {
    if (!this.alive) return;
    this.alive = false;
    this.hp = 0;
    if (this.trail) this.trail.stop();
    for (const c of this.clones) if (c.alive) { c.die(null); }
    this.setState('dying');
    this.play('defeat', { fade: 0.1 });
    this.game.onBossDefeated(this);
  }

  // Bosses don't dissolve until the finishing sequence ends.
  _deadTick() {}
  update(dt) {
    if (this.state === 'dying') {
      this.stateTime += dt;
      this.vel.set(0, 0, 0);
      this.physics(dt);
      this.sync(dt);
      if (this.trail) this.trail.update(dt, this.model.weaponBase, this.model.weaponTip);
      return;
    }
    super.update(dt);
  }
}

export function bossInfo(type) { return BOSS_INFO[type]; }
export { BOSS_INFO };
