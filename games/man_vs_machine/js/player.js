/*
 * The soldier: movement, dodge, health/shield/armor, timed buffs, rank, weapon inventory,
 * the Medium Pulse and Super Nova abilities, support drones and orbiting blades.
 */
(function (M) {
  "use strict";
  const TAU = M.TAU;

  class Player {
    constructor(stats) {
      this.x = 0; this.y = 0; this.z = 0;
      this.vx = 0; this.vy = 0;
      this.r = 12;
      this.aim = 0.8; this.moveAng = 0.8; this.moving = 0; this.walk = 0;
      this.recoil = 0; this.muzzle = 0; this.flash = 0; this.spinAnim = 0;
      this.iT = 0; this.rollT = 0; this.dodgeCd = 0; this.rollDx = 0; this.rollDy = 0;
      this.dead = false; this.deathT = 0;
      this.wstate = {};
      this.cur = 0;
      this.swapT = 0;
      this.buffs = { damage: 0, rate: 0, speed: 0 };
      this.overshield = 0;
      this.t = { killDmg: 0, killSpeed: 0, pickupSpeed: 0, overdrive: 0, guard: 0, unstoppable: 0, postPulse: 0, postNova: 0, frenzy: 0, adrenal: 0, streak: 0, combo: 0, still: 0, slow: 0, burn: 0, sinceHit: 99, barrierCd: 20, barrier: 0, bonus: 0 };
      this.stacks = { frenzy: 0, adrenal: 0, streak: 0, combo: 0 };
      this.slowAmt = 0; this.burnDps = 0;
      this.levelBonus = null;
      this.rank = 0; this.xp = 0;
      this.pulse = 0; this.nova = 0;
      this.drones = [];
      this.orbitAng = 0;
      this.orbitHits = new Map();
      this.surrounded = false;
      this.setStats(stats, true);
      this.hp = this.stats.maxHp;
      this.shield = this.stats.shieldMax;
    }

    // Applies a new stat block (after an upgrade or when restoring a run).
    setStats(stats, fresh) {
      const oldMax = this.stats ? this.stats.maxHp : stats.maxHp;
      this.stats = stats;
      this.weapons = stats.weapons.slice();
      if (this.cur >= this.weapons.length) this.cur = 0;
      this.wsAll = {};
      for (const id of this.weapons) {
        const ws = M.Upgrades.weaponStats(stats, id);
        this.wsAll[id] = ws;
        if (!this.wstate[id]) this.wstate[id] = M.Weapons.newState(ws);
        else this.wstate[id].ammo = Math.min(this.wstate[id].ammo + Math.max(0, ws.mag - (this.wsMag && this.wsMag[id] || ws.mag)), ws.mag);
      }
      this.wsMag = {};
      for (const id of this.weapons) this.wsMag[id] = this.wsAll[id].mag;
      if (stats.newWeapon) {
        this.cur = this.weapons.indexOf(stats.newWeapon);
        stats.newWeapon = null;
      }
      this.ws = this.wsAll[this.weapons[this.cur]];
      if (!fresh) {
        if (stats.maxHp > oldMax) this.hp += 0; // healing from upgrades comes through healNow
        if (stats.healNow) this.heal(stats.healNow, true);
        stats.healNow = 0;
        this.hp = Math.min(this.hp, this.maxHp());
      }
      this.syncDrones();
    }

    maxHp() {
      return this.stats.maxHp + this.rank * 3 + (this.bonusHp || 0);
    }

    /* ---------- multipliers ---------- */
    dmgMult() {
      const s = this.stats, t = this.t;
      let m = s.dmg * (1 + this.rank * 0.02);
      if (this.buffs.damage > 0) m *= 1.35;
      if (t.killDmg > 0) m *= 1 + s.killDmg;
      const frac = this.hp / this.maxHp();
      if (frac < 0.4) m *= 1 + s.lowHpDmg;
      if (s.lastStand && frac < 0.3) m *= 1.6;
      if (this.stacks.streak) m *= 1 + this.stacks.streak * s.streakDmg;
      if (t.still > 0.5) m *= 1 + s.stillDmg;
      else if (this.moving > 0.3) m *= 1 + s.moveDmg;
      if (t.postPulse > 0) m *= 1 + s.postPulseDmg;
      if (t.postNova > 0) m *= 1 + s.postNovaDmg;
      if (this.surrounded) m *= 1 + s.surroundDmg;
      if (this.levelBonus === "damage" && t.bonus > 0) m *= 1.3;
      return m;
    }
    fireRateMult() {
      const s = this.stats;
      let m = s.fireRate;
      if (this.buffs.rate > 0) m *= 1.35;
      m *= 1 + this.stacks.frenzy * s.killFireRate;
      if (this.t.overdrive > 0) m *= 2;
      if (this.levelBonus === "rate" && this.t.bonus > 0) m *= 1.3;
      return m;
    }
    speedMult(firing) {
      const s = this.stats, t = this.t;
      let m = s.moveSpeed;
      if (this.buffs.speed > 0) m *= 1 + 0.3 * s.speedBuff;
      if (t.killSpeed > 0) m *= 1 + s.killSpeed;
      m *= 1 + this.stacks.adrenal * s.adrenal;
      const frac = this.hp / this.maxHp();
      if (frac < 0.5) m *= 1 + s.lowHpSpeed;
      if (frac >= 0.999) m *= 1 + s.fullHpSpeed;
      if (t.pickupSpeed > 0) m *= 1 + s.pickupSpeed;
      if (this.levelBonus === "speed" && t.bonus > 0) m *= 1.25;
      if (firing) m *= 1 - (1 - this.ws.move) * (1 - s.fireSlowRed);
      if (t.slow > 0) m *= 1 - this.slowAmt;
      return m;
    }
    // Damage taken multiplier from resistances and timed protection (not counting armor).
    defenseMult(type, boss) {
      const s = this.stats;
      let m = 1 - Math.min(0.6, s.dmgReduce);
      if (type === "explosive") m *= 1 - Math.min(0.75, s.resExplosive);
      if (type === "projectile") m *= 1 - Math.min(0.6, s.resProjectile);
      if (type === "contact") m *= 1 - Math.min(0.75, s.resContact);
      if (type === "hazard") m *= 1 - s.resStatus;
      if (boss) m *= 1 - s.bossRes;
      if (this.t.guard > 0) m *= 1 - s.hitGuard;
      if (s.lastStand && this.hp / this.maxHp() < 0.3) m *= 0.7;
      if (this.t.unstoppable > 0) m *= 0.5;
      return m * (100 / (100 + this.stats.armor));
    }

    heal(amount, raw) {
      if (this.dead) return 0;
      const a = raw ? amount : amount * this.stats.healMult;
      const before = this.hp;
      this.hp = Math.min(this.maxHp(), this.hp + a);
      return this.hp - before;
    }

    addXP(G, amount) {
      this.xp += amount * this.stats.xpGain;
      let need = this.xpNeed();
      while (this.xp >= need) {
        this.xp -= need;
        this.rank++;
        this.hp += 3;
        need = this.xpNeed();
        G.toast(`RANK ${this.rank + 1}`, "+2% damage, +3 max health", "#ffd23a");
        M.Audio.play("rankUp");
      }
    }
    xpNeed() {
      return Math.round(60 * Math.pow(this.rank + 1, 1.35));
    }

    addEnergy(kind, amount) {
      const s = this.stats;
      if (kind === "pulse") {
        const was = this.pulse >= s.pulseCost;
        this.pulse = Math.min(s.pulseCost, this.pulse + amount * s.pulseGain * s.energyValue);
        if (!was && this.pulse >= s.pulseCost) M.Audio.play("charged");
      } else {
        const was = this.nova >= s.novaCost;
        this.nova = Math.min(s.novaCost, this.nova + amount * s.novaGain * s.energyValue);
        if (!was && this.nova >= s.novaCost) M.Audio.play("charged");
      }
    }

    /* ---------- weapon inventory ---------- */
    swap(dir) {
      if (this.weapons.length < 2) return;
      this.selectWeapon((this.cur + dir + this.weapons.length) % this.weapons.length);
    }
    selectWeapon(i) {
      if (i === this.cur || i < 0 || i >= this.weapons.length) return;
      this.cur = i;
      this.ws = this.wsAll[this.weapons[i]];
      this.swapT = 0.35 / this.stats.swapSpeed;
      M.Audio.play("swap");
    }
    manualReload() {
      const st = this.wstate[this.ws.id];
      M.Weapons.reload(this, this.ws, st);
    }

    dodge() {
      if (this.dodgeCd > 0 || this.rollT > 0 || this.dead) return;
      let dx = this.vx, dy = this.vy;
      const l = Math.hypot(dx, dy);
      if (l < 20) { dx = Math.cos(this.aim); dy = Math.sin(this.aim); }
      else { dx /= l; dy /= l; }
      this.rollDx = dx;
      this.rollDy = dy;
      this.rollT = 1;
      this.dodgeCd = 1.4 * this.stats.dodgeCd;
      M.Audio.play("dodge");
      M.Particles.smoke(this.x, this.y, 2, 4, 8, "#6a6a6a", 0.5);
    }

    /* ---------- per-frame update ---------- */
    update(G, dt, input) {
      const s = this.stats;
      const t = this.t;
      for (const k in t) if (k !== "sinceHit" && k !== "barrierCd" && k !== "still") t[k] = Math.max(0, t[k] - dt);
      t.sinceHit += dt;
      for (const k in this.buffs) this.buffs[k] = Math.max(0, this.buffs[k] - dt);
      if (t.frenzy <= 0) this.stacks.frenzy = 0;
      if (t.adrenal <= 0) this.stacks.adrenal = 0;
      if (t.streak <= 0) this.stacks.streak = 0;
      if (t.combo <= 0) this.stacks.combo = 0;
      this.iT = Math.max(0, this.iT - dt);
      this.dodgeCd = Math.max(0, this.dodgeCd - dt);
      this.flash = Math.max(0, this.flash - dt * 6);
      this.recoil = Math.max(0, this.recoil - dt * 10);
      this.muzzle = Math.max(0, this.muzzle - dt * 18);

      if (this.dead) {
        this.deathT += dt;
        this.vx *= 0.9; this.vy *= 0.9;
        return;
      }

      // regeneration and shields
      if (s.regen > 0) this.heal(s.regen * s.regenMult * dt);
      if (t.sinceHit > s.shieldDelay && this.shield < s.shieldMax) this.shield = Math.min(s.shieldMax, this.shield + s.shieldRegen * dt);
      if (this.overshield > 0) this.overshield = Math.max(0, this.overshield - dt * 3);
      if (t.burn > 0) this.takeRaw(G, this.burnDps * dt, "burn");
      // combat barrier
      if (s.barrier) {
        t.barrierCd -= dt;
        if (t.barrierCd <= 0) {
          t.barrierCd = 20;
          t.barrier = s.barrierDur;
          M.Effects.wave(this.x, this.y, 10, 50, 0.4, "#7ad8ff", 4);
          M.Audio.play("shieldBlock");
        }
      }

      // movement
      const firing = input.fire && this.ws && this.wstate[this.ws.id].reloadT <= 0;
      let ix = input.moveX, iy = input.moveY;
      const mag = Math.min(1, Math.hypot(ix, iy));
      let dir = { x: 0, y: 0 };
      if (mag > 0.05) dir = M.worldFromScreenDir(ix, iy);
      const speed = 230 * this.speedMult(firing) * mag;
      if (this.rollT > 0) {
        const rs = 420 * s.dodgeDist;
        this.vx = this.rollDx * rs;
        this.vy = this.rollDy * rs;
        this.rollT -= dt / 0.32;
        if (Math.random() < 0.5) M.Particles.glowDot(this.x, this.y, 14, "#ff9a2a", 6, 0.2);
      } else {
        const tvx = dir.x * speed, tvy = dir.y * speed;
        const accelerating = tvx * this.vx + tvy * this.vy > 0 && mag > 0.05;
        let k = (accelerating ? 11 * s.accel : 14 * s.decel) * dt;
        const ground = G.groundAt(this.x, this.y);
        if (ground === "ice" || ground === "oil") k *= 0.14;
        if (ground === "quicksand") { this.vx *= 0.92; this.vy *= 0.92; }
        k = Math.min(1, k);
        this.vx += (tvx - this.vx) * k;
        this.vy += (tvy - this.vy) * k;
        if (ground === "conveyor") {
          const c = G.conveyorDir(this.x, this.y);
          this.vx += c.x * 260 * dt;
          this.vy += c.y * 260 * dt;
        }
      }
      if (G.wind) { this.vx += G.wind.x * dt; this.vy += G.wind.y * dt; }
      M.Collision.move(G.arena, this, this.vx * dt, this.vy * dt);
      const sp = Math.hypot(this.vx, this.vy);
      this.moving = Math.min(1, sp / 160);
      if (sp > 10) this.moveAng = Math.atan2(this.vy, this.vx);
      this.walk += dt * (sp / 230) * 11;
      if (sp < 15) t.still += dt;
      else t.still = 0;

      // weapons
      if (this.ws) M.Weapons.update(G, this, dt, input.fire && this.rollT <= 0);

      this.updateDrones(G, dt);
      this.updateOrbitals(G, dt);
    }

    // Direct health loss that ignores shields (burning).
    takeRaw(G, amount, why) {
      this.hp -= amount;
      if (this.hp <= 0) G.killPlayer();
    }

    /* ---------- abilities ---------- */
    usePulse(G) {
      const s = this.stats;
      if (this.pulse < s.pulseCost || this.dead) return false;
      this.pulse = 0;
      const radius = 190 * s.pulseRadius;
      const dmg = 48 * M.powerScale(G.level) * s.pulseDmg;
      const blast = (mult) => {
        const x = this.x, y = this.y;
        M.Effects.wave(x, y, 10, radius, 0.45, "#4ab8ff", 10);
        M.Effects.wave(x, y, 5, radius * 0.7, 0.35, "#ffffff", 4);
        M.Effects.light(x, y, 10, radius * 1.4, "#4ab8ff", 0.35);
        M.Particles.spawn("flash", x, y, 20, { size: 70, life: 0.25, color: "#bfe6ff", drag: 0 });
        for (let i = 0; i < 40; i++) {
          const a = (i / 40) * TAU;
          M.Particles.spawn("spark", x + Math.cos(a) * 20, y + Math.sin(a) * 20, 10, { vx: Math.cos(a) * radius * 2.4, vy: Math.sin(a) * radius * 2.4, vz: 40, life: 0.35, size: 2, color: "#7ad0ff", drag: 3, grav: 0 });
        }
        M.Effects.shake(0.35);
        M.Audio.play("pulse");
        for (const e of G.enemies) {
          if (e.dead || e.spawning > 0 || e.burrowed) continue;
          const d = M.dist(x, y, e.x, e.y);
          if (d > radius + e.r) continue;
          let dd = dmg * mult;
          if (e.boss) dd *= s.pulseBoss;
          G.damageEnemy(e, dd, { src: "ability", x: e.x, y: e.y, proc: false, big: true });
          const k = (380 * s.pulseKnock * (1 - d / (radius + e.r)) + 120) * (e.boss ? 0.1 : 1);
          const a = Math.atan2(e.y - y, e.x - x);
          e.kx += Math.cos(a) * k;
          e.ky += Math.sin(a) * k;
          if (s.pulseDot) G.applyStatus(e, "burn", 3, dmg * 0.25);
        }
        if (s.pulseChain) {
          const far = G.enemies.filter((e) => !e.dead && !e.spawning && M.dist(x, y, e.x, e.y) > radius && M.dist(x, y, e.x, e.y) < radius * 2.6);
          far.sort(() => Math.random() - 0.5);
          for (const e of far.slice(0, s.pulseChain + s.chainExtra)) {
            M.Effects.arc(x, y, 20, e.x, e.y, 16, "#7ad0ff", 0.25, 2.5);
            G.damageEnemy(e, dmg * 0.6 * mult, { src: "arc", x: e.x, y: e.y, proc: false });
          }
        }
      };
      blast(1);
      if (s.pulseDouble) G.schedule(0.4, () => blast(0.6));
      if (s.pulseGuard) this.iT = Math.max(this.iT, s.pulseGuard);
      if (s.postPulseDmg) this.t.postPulse = 5;
      G.stats.abilities++;
      return true;
    }

    useNova(G) {
      const s = this.stats;
      if (this.nova < s.novaCost || this.dead) return false;
      this.nova = 0;
      const radius = 620 * s.novaRadius;
      const dmg = 230 * M.powerScale(G.level) * s.novaDmg;
      const wave = (mult, delay) => G.schedule(delay, () => {
        G.novas.push({ x: this.x, y: this.y, r: 0, max: radius, dmg: dmg * mult, hit: new Set(), speed: radius / 0.55 });
        M.Effects.wave(this.x, this.y, 20, radius, 0.6, "#c45cff", 18);
        M.Effects.wave(this.x, this.y, 10, radius * 0.85, 0.5, "#ffffff", 6);
        M.Effects.wave(this.x, this.y, 10, radius * 0.6, 0.45, "#ff6af0", 10);
        M.Effects.shake(0.9 * mult + 0.2);
      });
      M.Effects.flash("#f4e8ff", 0.95);
      M.Effects.zoomKick = 0.12;
      M.Effects.light(this.x, this.y, 10, radius * 1.2, "#c45cff", 0.8);
      M.Particles.spawn("flash", this.x, this.y, 30, { size: 160, life: 0.5, color: "#ffffff", drag: 0 });
      for (let i = 0; i < 90; i++) {
        const a = Math.random() * TAU, sp = 400 + Math.random() * 900;
        M.Particles.spawn(i % 3 ? "spark" : "glow", this.x, this.y, 20, { vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, vz: Math.random() * 300, life: 0.6 + Math.random() * 0.5, size: i % 3 ? 2.5 : 6, color: i % 2 ? "#c45cff" : "#ffd0ff", drag: 2, grav: 100 });
      }
      for (let i = 0; i < 10; i++) {
        const a = Math.random() * TAU;
        M.Effects.arc(this.x, this.y, 30, this.x + Math.cos(a) * radius * 0.6, this.y + Math.sin(a) * radius * 0.6, 10, "#e0a0ff", 0.35, 3);
      }
      M.Audio.play("nova");
      wave(1, 0);
      for (let k = 0; k < s.novaWaves; k++) wave(0.6, 0.35 * (k + 1));
      if (s.novaChain) {
        const tg = G.enemies.filter((e) => !e.dead && !e.spawning).sort(() => Math.random() - 0.5).slice(0, s.novaChain + s.chainExtra);
        for (const e of tg) {
          M.Effects.arc(this.x, this.y, 30, e.x, e.y, 16, "#e0a0ff", 0.35, 3);
          G.damageEnemy(e, dmg * 0.5, { src: "arc", x: e.x, y: e.y, proc: false });
        }
      }
      if (s.novaLinger) G.addZone(this.x, this.y, radius * 0.45, 4, dmg * 0.12, "nova");
      if (s.novaGuard) this.iT = Math.max(this.iT, s.novaGuard);
      this.iT = Math.max(this.iT, 0.6);
      if (s.postNovaDmg) this.t.postNova = 8;
      G.stats.abilities++;
      return true;
    }

    /* ---------- drones ---------- */
    syncDrones() {
      const s = this.stats;
      const want = [];
      for (let i = 0; i < s.drones; i++) want.push("attack");
      if (s.missileDrone) want.push("missile");
      if (s.laserDrone) want.push("laser");
      if (s.shieldDrone) want.push("shield");
      if (s.healDrone) want.push("heal");
      if (s.collectDrone) want.push("collect");
      const old = this.drones;
      this.drones = want.map((kind, i) => {
        const o = old.find((d) => d.kind === kind && !d.used);
        if (o) { o.used = true; return o; }
        return { kind, x: this.x, y: this.y, z: 36, cd: Math.random(), ang: 0, face: 0 };
      });
      for (const d of this.drones) d.used = false;
    }

    updateDrones(G, dt) {
      const s = this.stats;
      const n = this.drones.length;
      if (!n) return;
      const L = G.level;
      const ps = M.powerScale(L) * s.droneDmg * (1 + (s.dmg - 1) * 0.5);
      const range = 330 * s.droneRange;
      this.orbitDr = (this.orbitDr || 0) + dt * 1.6 * s.droneSpeed;
      this.drones.forEach((d, i) => {
        const shield = d.kind === "shield";
        const r = shield ? 34 : 52;
        const a = this.orbitDr * (shield ? 2.2 : 1) + (i / n) * TAU;
        const tx = this.x + Math.cos(a) * r, ty = this.y + Math.sin(a) * r;
        const follow = Math.min(1, dt * 8 * s.droneSpeed);
        d.x += (tx - d.x) * follow;
        d.y += (ty - d.y) * follow;
        d.z = 36 + Math.sin(G.time * 3 + i) * 4;
        d.cd -= dt;
        const pickTarget = () => {
          if (s.droneSmart) {
            let best = null, bs = -1;
            for (const e of G.enemies) {
              if (e.dead || e.spawning > 0 || e.burrowed) continue;
              if (M.dist2(e.x, e.y, d.x, d.y) > range * range) continue;
              const sc = e.hp + (e.boss ? 1e6 : e.elite ? 1e5 : 0);
              if (sc > bs) { bs = sc; best = e; }
            }
            return best;
          }
          return G.nearestEnemy(d.x, d.y, range, null);
        };
        const crit = () => Math.random() < 0.1 + s.droneCrit;
        const smartMul = (e) => (s.droneSmart && (e.elite || e.boss) ? 1.2 : 1);
        if (d.kind === "attack" && d.cd <= 0) {
          const e = pickTarget();
          if (e) {
            d.cd = 0.65 / s.droneRate;
            d.face = Math.atan2(e.y - d.y, e.x - d.x);
            for (let k = 0; k <= s.droneProj; k++) {
              const off = (k - s.droneProj / 2) * 0.12;
              const p = M.Projectiles.firePlayer({ kind: "laser", x: d.x, y: d.y, z: d.z, ang: d.face + off, speed: 1100 * s.droneSpeed, dmg: 9 * ps * smartMul(e), size: 2.5, life: 0.5, color: "#ff9a2a", cls: "energy", mods: false, fromDrone: true });
              if (p) p.critBonus = s.droneCrit;
            }
            M.Audio.play("laser");
          } else d.cd = 0.2;
        } else if (d.kind === "missile" && d.cd <= 0) {
          const e = pickTarget();
          if (e) {
            d.cd = 2 / s.droneRate;
            const wm = s.wm.missile || {};
            for (let k = 0; k <= s.droneProj; k++) {
              M.Projectiles.firePlayer({ kind: "missile", x: d.x, y: d.y, z: d.z, ang: Math.atan2(e.y - d.y, e.x - d.x) + (Math.random() - 0.5) * 1.2, speed: 300 * s.droneSpeed * (1 + (wm.speed || 0)), accel: 500, maxSpeed: 500, dmg: 22 * ps * smartMul(e), size: 4, life: 2, color: "#ff5a7a", explode: 50, homing: 5 * (1 + (wm.homing || 0)), cls: "explosive", mods: false, fromDrone: true });
            }
            M.Audio.play("missile");
          } else d.cd = 0.3;
        } else if (d.kind === "laser" && d.cd <= 0) {
          const e = pickTarget();
          if (e) {
            d.cd = 1.5 / s.droneRate;
            const ang = Math.atan2(e.y - d.y, e.x - d.x);
            const len = M.Collision.rayLength(G.arena, d.x, d.y, ang, range * 1.4);
            const x1 = d.x + Math.cos(ang) * len, y1 = d.y + Math.sin(ang) * len;
            for (const t of G.enemies) {
              if (t.dead || t.spawning > 0 || t.burrowed) continue;
              const rr = t.r + 8;
              if (M.Collision.segDist2(t.x, t.y, d.x, d.y, x1, y1) < rr * rr) {
                const c = crit();
                G.damageEnemy(t, 30 * ps * smartMul(t) * (c ? s.critMult : 1), { src: "drone", x: t.x, y: t.y, crit: c, proc: false });
              }
            }
            M.Effects.beam(d.x, d.y, x1, y1, 26, "#4ef0ff", 4, 0.18);
            M.Audio.play("laser");
          } else d.cd = 0.3;
        } else if (d.kind === "heal" && d.cd <= 0) {
          d.cd = 2 / Math.max(1, s.droneRate * 0.5 + 0.5);
          if (this.hp < this.maxHp()) {
            this.heal(2);
            M.Effects.number(this.x, this.y, 40, "+2", "#5aff7a");
            M.Particles.glowDot(this.x, this.y, 30, "#5aff7a", 8, 0.5, 0, 0, 40);
          }
        } else if (d.kind === "collect") {
          G.pullPickups(this.x, this.y, 320, dt);
        }
      });
    }

    updateOrbitals(G, dt) {
      const s = this.stats;
      if (!s.orbitals) return;
      this.orbitAng += dt * 3.2;
      const dmg = 14 * M.powerScale(G.level) * s.orbitalDmg;
      const now = G.time;
      for (let i = 0; i < s.orbitals; i++) {
        const a = this.orbitAng + (i / s.orbitals) * TAU;
        const ox = this.x + Math.cos(a) * 58, oy = this.y + Math.sin(a) * 58;
        G.enemyGrid.query(ox, oy, 40, (e) => {
          if (e.dead || e.spawning > 0 || e.burrowed) return;
          if (M.dist2(ox, oy, e.x, e.y) > (e.r + 10) * (e.r + 10)) return;
          const key = e.uid * 16 + i;
          const last = this.orbitHits.get(key) || 0;
          if (now - last < 0.4) return;
          this.orbitHits.set(key, now);
          G.damageEnemy(e, dmg, { src: "orbital", x: e.x, y: e.y, proc: false });
          M.Particles.sparks(ox, oy, 20, 3, "#c08aff", 150);
        });
      }
      if (this.orbitHits.size > 500) this.orbitHits.clear();
    }
    orbitalPositions() {
      const s = this.stats;
      const out = [];
      for (let i = 0; i < s.orbitals; i++) {
        const a = this.orbitAng + (i / s.orbitals) * TAU;
        out.push([this.x + Math.cos(a) * 58, this.y + Math.sin(a) * 58]);
      }
      return out;
    }
  }

  M.Player = Player;
})(window.MVM);
