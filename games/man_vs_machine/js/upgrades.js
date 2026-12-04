/*
 * Upgrade logic: the player's stat block, replaying picks, rolling three valid cards and
 * working out a weapon's effective numbers from its base stats, evolution and upgrades.
 */
(function (M) {
  "use strict";

  M.baseStats = () => ({
    // survivability
    maxHp: 100, regen: 0, regenMult: 1, healPickupMult: 1, healPickupFlat: 0, healMult: 1,
    armor: 0, armorCap: 100, dmgReduce: 0, lowHpSpeed: 0, hitGuard: 0, bossMaxHp: 0,
    resExplosive: 0, resProjectile: 0, resContact: 0, resStatus: 0, iframes: 0.5,
    levelHeal: 0, shieldMax: 20, shieldRegen: 8, shieldDelay: 3, bossRes: 0,
    // damage
    dmg: 1, dmgBullet: 1, dmgExplosive: 1, dmgEnergy: 1, dmgFire: 1,
    critChance: 0.05, critMult: 1.75, armorPen: 0, projSpeed: 1, projSize: 1,
    vsBoss: 1, vsElite: 1, vsArmored: 1, vsFlying: 1, vsMech: 1,
    killDmg: 0, lowHpDmg: 0, closeDmg: 0, farDmg: 0, comboDmg: 0, slowedDmg: 0,
    // firing
    fireRate: 1, reloadSpeed: 1, reloadFlat: 0, magSize: 1, spread: 1, range: 1,
    extraProj: 0, pattern: 1, seekShot: 0, rearShot: 0, sideShots: 0, ringEvery: 0, ringCount: 8,
    burst: 0, pierce: 0, ricochet: 0, swapSpeed: 1, dualWield: 0,
    // movement
    moveSpeed: 1, accel: 1, decel: 1, fireSlowRed: 0, dodgeDist: 1, dodgeCd: 1,
    speedBuff: 1, speedBuffDur: 1, killSpeed: 0, fullHpSpeed: 0, pickupSpeed: 0, adrenal: 0,
    // abilities
    pulseDmg: 1, pulseRadius: 1, pulseKnock: 1, pulseGain: 1, pulseCost: 10, pulseDot: 0, pulseChain: 0,
    pulseDouble: 0, pulseBoss: 1, pulseGuard: 0,
    novaDmg: 1, novaRadius: 1, novaGain: 1, novaCost: 24, novaBoss: 1, novaWaves: 0, novaChain: 0,
    novaLinger: 0, novaKnock: 1, novaGuard: 0,
    // projectile modifications
    explosiveChance: 0, incendiary: 0, shockChance: 0, freezeChance: 0, poison: 0, homing: 0, split: 0,
    returning: 0, impactBlast: 0, shardChance: 0, hitSlow: 0, splash: 0, fieldChance: 0, grow: 0,
    distDmg: 0, phase: 0, arcProj: 0, trail: 0,
    // drones
    drones: 0, droneDmg: 1, droneRate: 1, shieldDrone: 0, missileDrone: 0, laserDrone: 0, droneSpeed: 1,
    droneSmart: 0, healDrone: 0, collectDrone: 0, droneProj: 0, droneRange: 1, droneCrit: 0,
    // special combat
    deathExplode: 0, deathArc: 0, killHeal: 0, killFireRate: 0, critExplode: 0, critWave: 0, deathPool: 0,
    stunChance: 0, slowChance: 0, igniteChance: 0, chainChance: 0, streakDmg: 0, groupDmg: 0, surroundDmg: 0,
    // pickups and resources
    collectRadius: 1, magnet: 1, energyValue: 1, dropRate: 1, pulseDrop: 1, novaDrop: 1,
    xpGain: 1, scoreMult: 1, eliteScore: 1, bossScore: 1,
    // weapon-specific modifications, keyed by weapon id
    wm: {}, chainExtra: 0,
    // legendary and experimental
    overdrive: 0, lastStand: 0, chainReaction: 0, harvester: 0, phantom: 0, nuclear: 0, unstoppable: 0,
    orbitals: 0, orbitalDmg: 1, counter: 0, barrier: 0, barrierDur: 3, explosiveCounter: 0,
    stillDmg: 0, moveDmg: 0, postPulseDmg: 0, postNovaDmg: 0, fullHpEnemyDmg: 0, lowHpEnemyDmg: 0,
    extraExplosion: 0, statusDur: 1, levelBonus: 0,
    // inventory and bookkeeping
    weapons: ["ar"], evolved: {}, picks: {}, count: 0, healNow: 0, newWeapon: null,
  });

  const RARITY_WEIGHT = { common: 100, uncommon: 56, rare: 26, epic: 10, legendary: 3.2 };
  M.RARITY_COLORS = { common: "#b8c4d0", uncommon: "#5aff9a", rare: "#4ab8ff", epic: "#c45cff", legendary: "#ffc23a" };

  M.Upgrades = {
    apply(s, id) {
      const u = M.UPGRADE_BY_ID[id];
      if (!u) return;
      u.fx(s);
      s.picks[id] = (s.picks[id] || 0) + 1;
      s.count++;
    },

    // Stats for a run, rebuilt from its ordered list of picks.
    rebuild(ids) {
      const s = M.baseStats();
      for (const id of ids) this.apply(s, id);
      s.healNow = 0;
      s.newWeapon = null;
      return s;
    },

    isAvailable(u, s) {
      if ((s.picks[u.id] || 0) >= u.max) return false;
      if (u.minPicks && s.count < u.minPicks) return false;
      return !u.req || u.req(s);
    },

    // Three different cards the player can actually use, weighted by rarity. Luck rises with level.
    roll(s, level, rnd = Math.random) {
      let pool = M.UPGRADES.filter((u) => !u.fallback && this.isAvailable(u, s));
      if (pool.length < 3) pool = pool.concat(M.UPGRADES.filter((u) => u.fallback));
      const luck = Math.min(level, 120);
      const weight = (u) => {
        let w = RARITY_WEIGHT[u.rarity];
        if (u.rarity === "rare") w *= 1 + luck * 0.012;
        if (u.rarity === "epic") w *= 1 + luck * 0.025;
        if (u.rarity === "legendary") w *= 1 + luck * 0.035;
        if (u.cat === "W") w *= s.weapons.length < 2 + Math.floor(s.count / 9) ? 2.2 : 0.8;
        if (u.cat === "V") w *= 1.6;
        const taken = s.picks[u.id] || 0;
        if (taken > 3) w *= 0.7;
        return w;
      };
      const choices = [];
      // After the first pick, make sure a second gun shows up early.
      if (s.weapons.length === 1 && s.count >= 1) {
        const guns = pool.filter((u) => u.cat === "W" && M.WEAPONS[u.weapon].tier <= 2);
        if (guns.length) choices.push(guns[Math.floor(rnd() * guns.length)]);
      }
      let guard = 0;
      while (choices.length < 3 && guard++ < 200) {
        const left = pool.filter((u) => !choices.includes(u));
        if (!left.length) break;
        let total = 0;
        for (const u of left) total += weight(u);
        let r = rnd() * total;
        let chosen = left[left.length - 1];
        for (const u of left) {
          r -= weight(u);
          if (r <= 0) { chosen = u; break; }
        }
        choices.push(chosen);
      }
      // Shuffle so a forced weapon card isn't always first.
      for (let i = choices.length - 1; i > 0; i--) {
        const j = Math.floor(rnd() * (i + 1));
        [choices[i], choices[j]] = [choices[j], choices[i]];
      }
      return choices;
    },

    // A weapon's effective numbers for this run.
    weaponStats(s, id) {
      const w = M.WEAPONS[id];
      const e = s.evolved[id] ? w.evo : null;
      const ex = (e && e.x) || {}, ea = (e && e.add) || {};
      const m = s.wm[id] || {};
      const clsMul = { bullet: s.dmgBullet, energy: s.dmgEnergy, explosive: s.dmgExplosive, fire: s.dmgFire }[w.cls];
      const r = {
        id, def: w, name: e ? e.name : w.name, cls: w.cls, evolved: !!e,
        dmg: w.dmg * (ex.dmg || 1) * (1 + (m.dmg || 0)) * clsMul,
        rate: w.rate * (ex.rate || 1) * (1 + (m.rate || 0)),
        mag: Math.max(1, Math.round(w.mag * (ex.mag || 1) * s.magSize)),
        reload: Math.max(0.25, w.reload / s.reloadSpeed - s.reloadFlat),
        count: (w.count || 1) + (ea.count || 0) + (m.pellets || 0) + (m.rockets || 0),
        fan: (e && e.fan) || w.fan || 0.16,
        spread: w.spread * s.spread,
        pierce: (w.pierce || 0) + (ea.pierce || 0) + (m.pierce || 0) + s.pierce,
        size: w.size * (ex.size || 1) * (1 + (m.size || 0)) * (1 + (m.width || 0)) * s.projSize,
        speed: w.speed * s.projSpeed * (1 + (m.speed || 0)),
        life: w.life * (ex.life || 1) * s.range * (1 + (m.range || 0)),
        explode: w.explode ? (w.explode + (ea.explode || 0) + 50 * (m.blast && id === "plasma" ? m.blast : 0)) * (1 + (m.radius || 0)) : 0,
        explodeMul: id === "plasma" ? 1 + 0.5 * (m.blast || 0) : 1,
        homing: (w.homing || 0) * (1 + (m.homing || 0)),
        chain: (w.chain || 0) + (ea.chain || 0) + s.chainExtra,
        chainRange: w.chainRange || 150,
        bounce: (w.bounce || 0) + (ea.bounce || 0),
        burst: (w.burst || 0) + (ea.burst || 0),
        burstGap: w.burstGap || 0.06,
        frags: (ea.frags || 0) + (m.frags || 0),
        burn: (w.burn || 0) * ((e && e.burnX) || 1),
        chill: Math.min(0.75, (w.chill || 0) * ((e && e.chillX) || 1)),
        range: ((w.range || 0) + (ea.range || 0)) * s.range,
        spin: w.spin ? w.spin / (1 + (m.spinup || 0)) : 0,
        spinHold: m.spinHold || 0,
        critBonus: w.critBonus || 0,
        critMultBonus: m.crit || 0,
        ramp: w.ramp || 0,
        rampTime: 2.5 / (1 + (m.charge || 0)),
        pelletBlast: (id === "shotgun" || id === "eshotgun") && m.blast ? 1 : 0,
        accel: w.accel || 0,
        lob: !!w.lob, returns: !!w.returns, alt: !!w.alt, hitscan: !!w.hitscan, beam: !!w.beam,
        proj: w.proj, color: w.color, sfx: w.sfx, recoil: w.recoil, move: w.move,
      };
      return r;
    },
  };
})(window.MVM);
