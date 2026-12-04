/*
 * The game world: level flow, the damage pipeline (hits, crits, status effects, on-hit and
 * on-kill upgrades), explosions, pickups, hazards, the camera and the isometric renderer.
 * Menus and the HUD live in ui.js; the frame loop and screen flow live in main.js.
 */
(function (M) {
  "use strict";
  const T = M.TILE;
  const TAU = M.TAU;
  const C = M.Collision;

  const G = {
    canvas: null, ctx: null, W: 0, H: 0, dpr: 1, zoom: 1, quality: "high",
    mode: "attract", state: "menu", phase: "intro", phaseT: 0,
    level: 1, stage: M.STAGES[0], cfg: null, arena: null, floor: null, director: null,
    player: null, enemies: [], pickups: [], zones: [], novas: [], hazardWaves: [], strikes: [], scheduled: [],
    enemyGrid: new C.SpatialGrid(96), nextUid: 1, time: 0, levelTime: 0, maxAlive: 10,
    cam: { x: 0, y: 0 }, boss: null, wind: null, toasts: [], stats: null, run: null,
    flowT: 0, hzT: 4, lineT: 6, windT: 5, decalBudget: 0, counterCd: 0, boomCount: 0,

    init(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
      M.Particles.init(1500);
      M.Projectiles.init();
      this.setQuality(M.Save.settings.quality);
      this.resize();
      window.addEventListener("resize", () => this.resize());
    },
    setQuality(q) {
      this.quality = q;
      M.Particles.setLimit(q === "low" ? 500 : q === "medium" ? 1000 : 1800);
      this.resize();
      if (this.arena) this.rebuildFloor();
      M.Effects.initWeather(this.stage.weather, this.W, this.H, q);
    },
    resize() {
      const c = this.canvas;
      if (!c) return;
      const maxDpr = this.quality === "low" ? 1 : this.quality === "medium" ? 1.5 : 2;
      this.dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
      this.W = window.innerWidth;
      this.H = window.innerHeight;
      c.width = Math.round(this.W * this.dpr);
      c.height = Math.round(this.H * this.dpr);
      c.style.width = this.W + "px";
      c.style.height = this.H + "px";
      this.zoom = M.clamp(Math.min(this.W / 1120, this.H / 660), 0.5, 1.8);
      if (M.Effects.weatherKind) M.Effects.initWeather(this.stage.weather, this.W, this.H, this.quality);
    },

    /* ================================================================
     * RUNS AND LEVELS
     * ============================================================== */
    newRunStats() {
      return { score: 0, kills: 0, bosses: 0, damage: 0, time: 0, upgrades: 0, levels: 0, abilities: 0, picks: [], damageTaken: 0 };
    },
    // opts: { snapshot } to continue a saved arcade run, { stage } for stage select, { seed } for endless.
    startRun(mode, opts = {}) {
      this.mode = mode;
      this.run = { mode, practice: !!opts.practice, seed: opts.seed || Math.floor(Math.random() * 1e9), startedAt: Date.now() };
      this.stats = this.newRunStats();
      let level = 1;
      let picks = [];
      const snap = opts.snapshot;
      if (snap) {
        level = snap.level;
        picks = snap.picks.slice();
        Object.assign(this.stats, { score: snap.score, kills: snap.kills, bosses: snap.bosses, damage: snap.damage, time: snap.time, upgrades: snap.picks.length, levels: snap.level - 1, abilities: snap.abilities || 0 });
        this.run.practice = !!snap.practice;
        this.run.seed = snap.seed || this.run.seed;
      } else if (opts.stage && opts.stage > 1) {
        // Stage select: start at the stage with a ready-made loadout of upgrades.
        level = (opts.stage - 1) * 10 + 1;
        let s = M.baseStats();
        for (let i = 0; i < level - 1; i++) {
          const ch = M.Upgrades.roll(s, i + 1);
          ch.sort((a, b) => Object.keys(M.RARITY_COLORS).indexOf(b.rarity) - Object.keys(M.RARITY_COLORS).indexOf(a.rarity));
          M.Upgrades.apply(s, ch[0].id);
          picks.push(ch[0].id);
        }
        this.stats.upgrades = picks.length;
        this.stats.levels = level - 1;
      }
      this.stats.picks = picks;
      const stats = M.Upgrades.rebuild(picks);
      this.player = new M.Player(stats);
      if (snap) {
        this.player.rank = snap.rank || 0;
        this.player.xp = snap.xp || 0;
        this.player.bonusHp = snap.bonusHp || 0;
        this.player.hp = Math.min(this.player.maxHp(), snap.hp || this.player.maxHp());
        this.player.pulse = snap.pulse || 0;
        this.player.nova = snap.nova || 0;
        if (snap.cur) this.player.cur = Math.max(0, this.player.weapons.indexOf(snap.cur));
        this.player.ws = this.player.wsAll[this.player.weapons[this.player.cur]];
      }
      M.Save.data.totals.runs++;
      this.startLevel(level);
    },

    // Main menu background: a random stage where the soldier fights on his own.
    startAttract() {
      this.mode = "attract";
      this.run = null;
      this.stats = this.newRunStats();
      const s = M.baseStats();
      const guns = ["ar", "smg", "laser", "plasma", "minigun", "shotgun", "rocket", "arc", "burst"];
      s.weapons = [M.pick(guns)];
      s.drones = Math.random() < 0.5 ? 1 : 0;
      s.orbitals = Math.random() < 0.3 ? 2 : 0;
      this.player = new M.Player(s);
      this.startLevel(M.randInt(0, 9) * 10 + M.randInt(2, 8));
    },

    startLevel(L) {
      this.level = L;
      const cfg = M.Levels.config(this.mode === "attract" ? "endless" : this.mode, L, this.run ? this.run.seed : 1);
      if (this.mode === "attract") {
        cfg.total = 1e9;
        cfg.isBoss = false;
        cfg.maxAlive = 12;
        cfg.hazards = [];
      }
      this.cfg = cfg;
      this.stage = cfg.stage;
      this.arena = M.Levels.build(cfg);
      this.enemyGrid.resize(this.arena.w * T, this.arena.h * T);
      this.rebuildFloor();
      this.enemies = [];
      this.pickups = [];
      this.zones = [];
      this.novas = [];
      this.hazardWaves = [];
      this.strikes = [];
      this.scheduled = [];
      this.boss = null;
      this.wind = null;
      M.Projectiles.clear();
      M.Particles.clear();
      M.Effects.clear();
      M.Effects.initWeather(this.stage.weather, this.W, this.H, this.quality);
      this.director = new M.Levels.Director(this, cfg);
      this.maxAlive = cfg.maxAlive;
      const p = this.player;
      p.x = this.arena.center[0];
      p.y = this.arena.center[1];
      p.vx = p.vy = 0;
      p.dead = false;
      p.deathT = 0;
      p.iT = 1.5;
      p.overshield = 0;
      p.t.barrierCd = 3;
      p.t.slow = 0;
      p.t.burn = 0;
      p.stacks.streak = 0;
      p.shield = p.stats.shieldMax;
      for (const id of p.weapons) {
        const st = p.wstate[id];
        st.ammo = p.wsAll[id].mag;
        st.reloadT = 0;
        st.burstQ = st.extraQ = 0;
      }
      p.syncDrones();
      for (const d of p.drones) { d.x = p.x; d.y = p.y; }
      this.cam.x = p.x;
      this.cam.y = p.y;
      this.levelTime = 0;
      this.phase = "intro";
      this.phaseT = cfg.isBoss ? 1.2 : 2.2;
      this.hzT = 4;
      this.lineT = 6;
      this.windT = 4;
      this.flowT = 0;
      M.Levels.buildFlow(this.arena, p.x, p.y);
      if (p.stats.levelBonus && this.mode !== "attract") {
        p.levelBonus = M.pick(["damage", "rate", "speed", "shield"]);
        p.t.bonus = 20;
        if (p.levelBonus === "shield") p.overshield = 60;
        const names = { damage: "+30% damage", rate: "+30% fire rate", speed: "+25% speed", shield: "+60 overshield" };
        this.schedule(2.4, () => this.toast("BATTLE READY", names[p.levelBonus] + " for 20 seconds", "#ffd23a"));
      }
      if (this.mode === "attract") {
        this.state = "menu";
        this.phase = "fight";
        p.iT = 1e9;
        return;
      }
      if (this.mode === "arcade") {
        M.Save.unlockLevel(L);
        this.saveSnapshot();
      }
      this.state = "play";
      M.Audio.playMusic(cfg.isBoss ? "boss" : this.mode === "endless" ? (L % 20 < 10 ? "endless" : this.stage.music) : this.stage.music);
      M.Audio.play("levelStart");
      M.UI.levelBanner(this);
    },

    rebuildFloor() {
      const scale = this.quality === "low" ? 0.7 : this.quality === "medium" ? 1 : Math.min(1.5, Math.max(1, this.zoom * this.dpr));
      this.floor = M.Art.buildFloor(this.arena, this.stage, scale);
    },

    saveSnapshot() {
      const p = this.player, s = this.stats;
      M.Save.data.arcadeRun = {
        level: this.level, picks: s.picks.slice(), score: s.score, kills: s.kills, bosses: s.bosses, damage: s.damage, time: s.time,
        abilities: s.abilities, rank: p.rank, xp: p.xp, hp: p.hp, pulse: p.pulse, nova: p.nova, cur: p.weapons[p.cur], bonusHp: p.bonusHp || 0,
        practice: this.run.practice, seed: this.run.seed, savedAt: Date.now(),
      };
      M.Save.write();
      this.levelSnap = JSON.parse(JSON.stringify(M.Save.data.arcadeRun));
    },
    restartLevel() {
      const snap = this.mode === "arcade" ? this.levelSnap : null;
      if (snap) {
        this.startRun("arcade", { snapshot: snap });
        M.Save.data.totals.runs--;
      } else if (this.mode === "endless") {
        // Endless restarts from the beginning: there are no checkpoints in survival.
        this.startRun("endless");
      }
    },

    levelCleared() {
      if (this.phase === "clear") return;
      this.phase = "clear";
      this.phaseT = 2.2;
      const p = this.player, s = p.stats;
      this.stats.levels++;
      const bonus = Math.round(250 * this.level * s.scoreMult);
      this.stats.score += bonus;
      if (s.levelHeal) p.heal(p.maxHp() * s.levelHeal);
      for (const pk of this.pickups) pk.magnet = true;
      M.Audio.play("levelClear");
      this.toast(this.cfg.isBoss ? "BOSS DESTROYED" : "LEVEL CLEAR", `+${M.fmt(bonus)} bonus`, "#5aff9a");
    },
    afterClear() {
      if (this.player.dead) return;
      if (this.cfg.isBoss && this.mode === "arcade") {
        this.state = "stageclear";
        M.UI.showStageClear(this);
      } else this.openUpgrades();
    },
    openUpgrades() {
      this.state = "upgrade";
      this.choices = M.Upgrades.roll(this.player.stats, this.level);
      M.UI.showUpgrades(this, this.choices);
    },
    chooseUpgrade(id) {
      const p = this.player;
      M.Upgrades.apply(p.stats, id);
      p.setStats(p.stats);
      this.stats.picks.push(id);
      this.stats.upgrades++;
      const u = M.UPGRADE_BY_ID[id];
      M.Audio.play("select", u.rarity);
      if (this.mode === "arcade" && this.level >= 100) {
        this.victory();
        return;
      }
      this.startLevel(this.level + 1);
    },

    victory() {
      this.state = "victory";
      M.Save.data.progress.campaignWins++;
      M.Save.data.arcadeRun = null;
      const best = M.Save.data.arcadeBest;
      if (this.stats.score > best.score) best.score = this.stats.score;
      best.level = 100;
      M.Save.addTotals(this.stats.kills, this.stats.bosses, this.stats.damage, this.stats.time);
      M.Audio.playMusic("victory");
      M.Audio.play("victory");
      M.UI.showVictory(this);
    },
    gameOver() {
      this.state = "gameover";
      const s = this.stats;
      if (this.mode === "arcade") {
        const best = M.Save.data.arcadeBest;
        if (s.score > best.score) best.score = s.score;
        best.level = Math.max(best.level, this.level);
      } else {
        const e = M.Save.data.endless;
        e.score = Math.max(e.score, s.score);
        e.level = Math.max(e.level, this.level);
        e.kills = Math.max(e.kills, s.kills);
        e.time = Math.max(e.time, s.time);
        e.bosses = Math.max(e.bosses, s.bosses);
        e.damage = Math.max(e.damage, s.damage);
      }
      M.Save.addTotals(s.kills, s.bosses, s.damage, s.time);
      M.Audio.stopMusic();
      M.Audio.play("gameOver");
      M.UI.showGameOver(this);
    },

    /* ================================================================
     * SPAWNING
     * ============================================================== */
    spawnEnemy(type, x, y, o = {}) {
      const e = M.Enemies.create(this, type, x, y, o);
      this.enemies.push(e);
      return e;
    },
    spawnBoss() {
      const a = this.arena;
      const p = this.player;
      let bx = a.center[0] - 260, by = a.center[1] - 260;
      if (C.solidAt(a, bx, by)) { bx = a.center[0]; by = a.center[1] - 300; }
      const b = M.Bosses.create(this, this.cfg.bossKind, bx, by);
      this.enemies.push(b);
      this.boss = b;
      M.Audio.play("bossIntro");
      M.UI.bossIntro(b);
      M.Effects.shake(0.5);
      for (let i = 0; i < 3; i++) M.Effects.wave(bx, by, 10, 200 + i * 60, 0.8 + i * 0.2, b.bdef.color, 8);
      p.iT = Math.max(p.iT, 2.5);
    },

    /* ================================================================
     * DAMAGE PIPELINE
     * ============================================================== */
    hitEnemy(e, p) {
      const s = this.player.stats;
      let dmg = p.dmg;
      if (p.mods !== false && s.distDmg && p.dist) dmg *= 1 + s.distDmg * Math.min(1, p.dist / 500);
      const chance = p.fromDrone ? 0.1 + (p.critBonus || 0) : s.critChance + (p.critBonus || 0);
      const crit = Math.random() < chance;
      if (crit) dmg *= s.critMult + (p.critMultBonus || 0);
      const proc = !p.fromDrone && p.mods !== false;
      this.damageEnemy(e, dmg, { src: "proj", crit, x: e.x, y: e.y, vx: p.vx, vy: p.vy, proc, quiet: p.quiet, knock: p.kind === "sniper" || p.kind === "plasma" || p.kind === "rail" ? 160 : 40 });
      if (p.burn) this.applyStatus(e, "burn", 2, p.dmg * p.burn * 6);
      if (p.chill) {
        e.status.chill = Math.min(1.2, e.status.chill + p.chill * 0.45);
        if (e.status.chill >= 1 && !e.boss) {
          this.applyStatus(e, "freeze", 1, 0);
          e.status.chill = 0;
        }
      }
    },

    damageEnemy(e, amount, o = {}) {
      if (e.dead || e.spawning > 0 || e.dying > 0 || amount <= 0) return 0;
      const p = this.player, s = p.stats;
      let m = 1;
      if (o.src !== "status") {
        m *= s.vsMech;
        if (e.boss) m *= s.vsBoss;
        if (e.elite) m *= s.vsElite;
        if (e.armor > 0) m *= s.vsArmored;
        if (e.flyer) m *= s.vsFlying;
        const d = M.dist(p.x, p.y, e.x, e.y);
        if (d < 160) m *= 1 + s.closeDmg;
        else if (d > 320) m *= 1 + s.farDmg;
        if (e.status.slow > 0 || e.status.freeze > 0 || e.status.chill > 0.05) m *= 1 + s.slowedDmg;
        const frac = e.hp / e.maxHp;
        if (frac >= 0.999) m *= 1 + s.fullHpEnemyDmg;
        else if (frac < 0.35) m *= 1 + s.lowHpEnemyDmg;
        if (s.groupDmg) {
          let n = 0;
          this.enemyGrid.query(e.x, e.y, 90, (o2) => { if (o2 !== e && !o2.dead) n++; });
          m *= 1 + Math.min(0.4, n * s.groupDmg);
        }
        if (o.src === "proj" && s.comboDmg) {
          p.stacks.combo = p.t.combo > 0 ? Math.min(10, p.stacks.combo + 1) : 1;
          p.t.combo = 1;
          m *= 1 + p.stacks.combo * s.comboDmg;
        }
      }
      m *= 1 - e.armor * (1 - s.armorPen);
      if (e.guard > 0) m *= 0.3;
      if (e.shieldUp) m *= 0.45;
      const dmg = amount * m;
      const before = e.hp;
      e.hp -= dmg;
      this.stats.damage += Math.min(dmg, Math.max(0, before));
      e.flash = 1;
      if (!o.quiet || Math.random() < 0.08) {
        M.Effects.number(e.x, e.y, (e.z || 0) + (e.boss ? 90 : 36), dmg, o.crit ? "#ffd23a" : o.src === "status" ? "#ffa05a" : "#ffffff", o.crit || o.big);
      }
      if (!o.quiet) {
        if (o.crit) M.Audio.play("crit");
        else M.Audio.play(e.armor >= 0.25 ? "armorHit" : "hit");
        if (Math.random() < 0.5) M.Particles.sparks(o.x || e.x, o.y || e.y, (e.z || 0) + 18, 2, e.armor >= 0.25 ? "#ffffff" : "#ffd080", 140);
      }
      if (o.vx !== undefined && o.knock && !e.boss) {
        const l = Math.hypot(o.vx, o.vy) || 1;
        const mass = e.r / 13;
        e.kx += (o.vx / l) * o.knock / mass;
        e.ky += (o.vy / l) * o.knock / mass;
      }
      if (o.proc) this.procs(e, dmg, o);
      if (e.hp <= 0) this.killEnemy(e);
      return dmg;
    },

    procs(e, dmg, o) {
      const s = this.player.stats;
      const r = Math.random;
      if (s.incendiary) this.applyStatus(e, "burn", 3, dmg * s.incendiary);
      if (s.igniteChance && r() < s.igniteChance) this.applyStatus(e, "burn", 3, dmg * 0.5);
      if (s.poison) this.applyStatus(e, "poison", 4, dmg * s.poison);
      if (s.hitSlow) this.applyStatus(e, "slow", 1.5, s.hitSlow);
      if (s.slowChance && r() < s.slowChance) this.applyStatus(e, "slow", 2, 0.4);
      if (s.freezeChance && r() < s.freezeChance) this.applyStatus(e, "freeze", 1.2, 0);
      if (s.stunChance && r() < s.stunChance) this.applyStatus(e, "stun", 1, 0);
      if (s.explosiveChance && r() < s.explosiveChance) this.explode(e.x, e.y, 50, dmg * 0.5, { owner: "p", small: true });
      if (s.impactBlast) this.explode(e.x, e.y, 40, dmg * s.impactBlast, { owner: "p", small: true, quietFx: true });
      if (s.shockChance && r() < s.shockChance) this.zap(e, dmg * 0.6, 150, 1 + s.chainExtra);
      if (s.chainChance && r() < s.chainChance) this.zap(e, dmg * 0.5, 130, 1 + s.chainExtra);
      if (s.shardChance && r() < s.shardChance) {
        const t = this.nearestEnemy(e.x, e.y, 300, [e.uid]);
        if (t) {
          const f = M.Projectiles.firePlayer({ kind: "shard", x: e.x, y: e.y, z: 22, ang: Math.atan2(t.y - e.y, t.x - e.x), speed: 700, dmg: dmg * 0.5, size: 3, life: 0.6, color: "#ffd080", mods: false });
          if (f) f.hits.push(e.uid);
        }
      }
      if (s.splash) {
        this.enemyGrid.query(e.x, e.y, 60 + 20, (o2) => {
          if (o2 === e || o2.dead || o2.spawning > 0) return;
          if (M.dist2(o2.x, o2.y, e.x, e.y) < (60 + o2.r) * (60 + o2.r)) this.damageEnemy(o2, dmg * s.splash, { src: "splash", quiet: true, x: o2.x, y: o2.y });
        });
      }
      if (s.fieldChance && r() < s.fieldChance) this.addZone(e.x, e.y, 46, 2.5, dmg * 0.6, "energy");
      if (o.crit) {
        if (s.critExplode) this.explode(e.x, e.y, 45, dmg * s.critExplode, { owner: "p", small: true });
        if (s.critWave) {
          M.Effects.wave(e.x, e.y, 10, 80, 0.3, "#ffd23a", 4);
          this.enemyGrid.query(e.x, e.y, 100, (o2) => {
            if (o2 === e || o2.dead || o2.spawning > 0) return;
            if (M.dist2(o2.x, o2.y, e.x, e.y) < (80 + o2.r) * (80 + o2.r)) this.damageEnemy(o2, dmg * s.critWave, { src: "wave", quiet: true, x: o2.x, y: o2.y });
          });
        }
      }
    },

    // Electric jump from one enemy to nearby ones.
    zap(from, dmg, range, jumps) {
      const hit = [from.uid];
      let cur = from;
      for (let k = 0; k < jumps; k++) {
        const t = this.nearestEnemy(cur.x, cur.y, range, hit);
        if (!t) break;
        hit.push(t.uid);
        M.Effects.arc(cur.x, cur.y, (cur.z || 0) + 18, t.x, t.y, (t.z || 0) + 18, "#a6d8ff", 0.14, 1.8);
        this.damageEnemy(t, dmg, { src: "arc", quiet: false, x: t.x, y: t.y });
        cur = t;
      }
      if (hit.length > 1) M.Audio.play("arc");
    },

    applyStatus(e, kind, dur, val) {
      if (e.dead) return;
      const s = this.player.stats;
      const st = e.status;
      dur *= s.statusDur;
      switch (kind) {
        case "burn": st.burn = Math.max(st.burn, dur); st.burnDps = Math.max(st.burnDps * (st.burn > 0 ? 0.8 : 0), val); break;
        case "poison": st.poison = dur; st.poisonStacks = Math.min(5, st.poisonStacks + 1); st.poisonDps = Math.max(st.poisonDps * 0.7, val); break;
        case "slow": st.slow = Math.max(st.slow, dur); st.slowAmt = Math.max(st.slowAmt, val); break;
        case "freeze":
          if (e.boss) { st.slow = Math.max(st.slow, dur); st.slowAmt = Math.max(st.slowAmt, 0.5); }
          else { st.freeze = Math.max(st.freeze, dur); M.Particles.sparks(e.x, e.y, 20, 6, "#bff4ff", 120); }
          break;
        case "stun":
          if (!e.boss) { st.stun = Math.max(st.stun, dur); if (e.type === "shield") e.shieldDown = dur; }
          break;
      }
    },

    killEnemy(e, selfDestruct) {
      if (e.dead) return;
      const p = this.player, s = p.stats;
      if (e.boss) {
        if (e.dying > 0) return;
        e.hp = 0;
        e.dying = 0.001;
        e.attack = null;
        e.beams = null;
        this.phase = "bossDeath";
        this.phaseT = 3.2;
        for (const o of this.enemies) if (o !== e && !o.dead) this.schedule(Math.random() * 1.2, () => this.killEnemy(o));
        M.Projectiles.enemy.clear();
        M.Audio.play("bossRoar");
        return;
      }
      e.dead = true;
      e.beam = null;
      if (e.mark) { e.mark.t = e.mark.dur; e.mark = null; }
      const L = this.level;
      const levelMul = 1 + (L - 1) * 0.05;
      if (this.mode !== "attract") {
        this.stats.score += Math.round(e.score * levelMul * s.scoreMult * (e.elite ? s.eliteScore : 1));
        this.stats.kills++;
        if (!e.summoned) this.director.killed++;
        this.director.lastKill = this.levelTime;
        p.addXP(this, e.xp);
      }
      // destruction effects
      const R = this.stage.robot;
      const big = e.r / 14;
      M.Particles.explosion(e.x, e.y, e.z || 0, 0.5 + big * 0.4, R.accent);
      M.Particles.debris(e.x, e.y, e.z || 0, Math.round(4 + big * 4), [R.metal, R.dark, M.shade(R.metal, 0.2)], 200);
      M.Effects.light(e.x, e.y, 10, 90 * big, R.eye, 0.25);
      M.Audio.play("robotDie");
      if (big > 1.2) M.Effects.shake(0.12 * big);
      this.scorch(e.x, e.y, 0.5 + big * 0.3);
      if (e.type === "exploder") {
        if (selfDestruct) this.explode(e.x, e.y, 80, e.dmg, { owner: "e", color: "#ff5a2a" });
        else this.explode(e.x, e.y, 80, 40 * M.powerScale(L), { owner: "p", color: "#ff5a2a", boosted: true });
      }
      if (this.mode === "attract") return;
      // on-kill upgrades
      if (s.killHeal) p.heal(s.killHeal);
      if (s.killDmg) p.t.killDmg = 3;
      if (s.killSpeed) p.t.killSpeed = 2;
      if (s.killFireRate) { p.stacks.frenzy = Math.min(10, p.stacks.frenzy + 1); p.t.frenzy = 3; }
      if (s.adrenal) { p.stacks.adrenal = Math.min(5, p.stacks.adrenal + 1); p.t.adrenal = 4; }
      if (s.streakDmg) { p.stacks.streak = p.t.streak > 0 ? Math.min(20, p.stacks.streak + 1) : 1; p.t.streak = 2; }
      if (e.elite && s.overdrive) { p.t.overdrive = 5; this.toast("OVERDRIVE", "Fire rate doubled!", "#ffd23a"); }
      if (e.elite && s.unstoppable) p.t.unstoppable = Math.max(p.t.unstoppable, 8);
      const ps = M.powerScale(L);
      if (s.deathExplode && Math.random() < s.deathExplode) this.explode(e.x, e.y, 70, 32 * ps, { owner: "p" });
      if (s.chainReaction) this.schedule(0.08, () => this.explode(e.x, e.y, 80, 28 * ps, { owner: "p", chain: true }));
      if (s.deathArc && Math.random() < s.deathArc) {
        const hit = [e.uid];
        for (let k = 0; k < 3 + s.chainExtra; k++) {
          const t = this.nearestEnemy(e.x, e.y, 200, hit);
          if (!t) break;
          hit.push(t.uid);
          M.Effects.arc(e.x, e.y, 20, t.x, t.y, 18, "#a6d8ff", 0.18, 2);
          this.damageEnemy(t, 22 * ps, { src: "arc", x: t.x, y: t.y });
        }
      }
      if (s.deathPool && Math.random() < s.deathPool) this.addZone(e.x, e.y, 55, 3, 18 * ps, "energy");
      if (s.harvester) { p.addEnergy("pulse", 0.5); p.addEnergy("nova", 0.25); }
      if (this.stage.mod === "salvage" && !e.summoned && e.type !== "swarm" && Math.random() < 0.18) {
        this.schedule(0.6, () => {
          for (let k = 0; k < 2; k++) this.spawnEnemy("swarm", e.x + (Math.random() - 0.5) * 20, e.y + (Math.random() - 0.5) * 20, { summoned: true, noDrop: true });
          M.Effects.wave(e.x, e.y, 5, 40, 0.3, R.eye, 3);
        });
      }
      if (!e.noDrop) this.dropPickups(e);
    },

    bossDefeated(b) {
      b.dead = true;
      const p = this.player, s = p.stats;
      const L = this.level;
      this.stats.bosses++;
      this.stats.kills++;
      this.stats.score += Math.round(b.score * (1 + (L - 1) * 0.05) * s.scoreMult * s.bossScore);
      p.addXP(this, b.xp);
      if (s.bossMaxHp) { p.bonusHp = (p.bonusHp || 0) + s.bossMaxHp; p.heal(s.bossMaxHp, true); }
      if (s.unstoppable) p.t.unstoppable = 60;
      if (s.overdrive) p.t.overdrive = 5;
      for (let i = 0; i < 12; i++) {
        const a = Math.random() * TAU;
        this.dropPickup(M.pick(["pulse", "nova", "score", "health", "score"]), b.x + Math.cos(a) * 30, b.y + Math.sin(a) * 30);
      }
      M.Particles.explosion(b.x, b.y, 40, 4, b.bdef.color);
      M.Effects.flash("#ffffff", 0.9);
      M.Effects.shake(1.2);
      M.Effects.wave(b.x, b.y, 20, 600, 1, b.bdef.color, 16);
      M.Effects.wave(b.x, b.y, 20, 420, 0.8, "#ffffff", 8);
      M.Audio.play("explosion", 3);
      M.Audio.play("nova");
      this.scorch(b.x, b.y, 3);
      this.boss = null;
      this.levelCleared();
    },

    explode(x, y, r, dmg, o = {}) {
      const p = this.player, s = p.stats;
      const mine = o.owner === "p";
      if (mine) {
        if (s.nuclear) { r *= 1.4; dmg *= 1.5; }
        if (!o.boosted) dmg *= s.dmgExplosive;
      }
      this.boomCount++;
      if (this.boomCount < 18 && !o.quietFx) {
        const scale = r / 70;
        M.Particles.explosion(x, y, 0, scale, o.color || "#ff8a2a");
        M.Effects.wave(x, y, r * 0.2, r, 0.35, o.color || "#ffb03a", 5);
        M.Effects.light(x, y, 10, r * 2.4, "#ff9a3a", 0.3);
        M.Effects.shake(Math.min(0.35, scale * (o.small ? 0.05 : 0.18)));
        M.Audio.play(o.small ? "smallBoom" : "explosion", scale);
        if (!o.small) this.scorch(x, y, scale);
      } else if (o.quietFx) {
        M.Particles.spawn("flash", x, y, 10, { size: r * 0.6, life: 0.12, color: "#ffd0a0", drag: 0 });
      }
      if (mine) {
        this.enemyGrid.query(x, y, r + 40, (e) => {
          if (e.dead || e.spawning > 0 || e.burrowed) return;
          const d = M.dist(x, y, e.x, e.y);
          if (d > r + e.r) return;
          const f = 1 - 0.5 * Math.min(1, d / r);
          const a = Math.atan2(e.y - y, e.x - x);
          this.damageEnemy(e, dmg * f, { src: "explosion", x: e.x, y: e.y, vx: Math.cos(a), vy: Math.sin(a), knock: o.small ? 30 : 160, quiet: o.small && dmg < 5 });
        });
        if (s.extraExplosion && !o.secondary && !o.small) {
          this.schedule(0.15, () => this.explode(x + (Math.random() - 0.5) * 20, y + (Math.random() - 0.5) * 20, r * 0.7, dmg * 0.5, { owner: "p", secondary: true, boosted: true, color: "#ffd23a" }));
        }
      } else {
        const d = M.dist(x, y, p.x, p.y);
        if (d < r + p.r) this.hurtPlayer(dmg * (1 - 0.4 * Math.min(1, d / r)), "explosive", { boss: o.boss, x, y });
        // robot explosions also hit other robots a little
        if (o.hurtsRobots) this.enemyGrid.query(x, y, r + 30, (e) => { if (!e.dead && !e.boss && M.dist(x, y, e.x, e.y) < r + e.r) this.damageEnemy(e, dmg * 0.5, { src: "explosion", quiet: true, x: e.x, y: e.y }); });
      }
    },

    scorch(x, y, size) {
      if (!this.floor || this.decalBudget <= 0) return;
      this.decalBudget--;
      const f = this.floor;
      M.Art.decal(f.g, this.stage, M.isoX(x, y), M.isoY(x, y, 0), "scorch", size);
    },

    hurtPlayer(amount, type, o = {}) {
      const p = this.player;
      if (p.dead || this.mode === "attract" || this.state !== "play" || this.phase === "clear" || this.phase === "bossDeath") return;
      const continuous = !!o.beam || type === "hazard";
      if (p.iT > 0 || p.rollT > 0) return;
      if (p.t.barrier > 0) {
        if (!continuous) M.Particles.sparks(p.x, p.y, 20, 4, "#7ad8ff", 140);
        return;
      }
      const s = p.stats;
      if (!continuous && s.phantom && Math.random() < s.phantom) {
        M.Effects.number(p.x, p.y, 50, "EVADED", "#c08aff", false);
        M.Audio.play("phantom");
        p.iT = 0.2;
        return;
      }
      let dmg = amount * p.defenseMult(type, o.boss);
      if (type === "hazard") dmg *= 1;
      if (p.overshield > 0) {
        const a = Math.min(p.overshield, dmg);
        p.overshield -= a;
        dmg -= a;
      }
      let shieldHit = false;
      if (p.shield > 0 && dmg > 0) {
        const a = Math.min(p.shield, dmg);
        p.shield -= a;
        dmg -= a;
        shieldHit = true;
      }
      p.hp -= dmg;
      this.stats.damageTaken += dmg;
      p.t.sinceHit = 0;
      if (o.slow) {
        p.t.slow = Math.max(p.t.slow, 1.5 * (1 - s.resStatus));
        p.slowAmt = Math.max(p.t.slow > 0 ? p.slowAmt : 0, o.slow * (1 - s.resStatus));
      }
      if (!continuous) {
        p.flash = 1;
        p.iT = s.iframes;
        M.Effects.shake(Math.min(0.5, 0.15 + amount / p.maxHp()));
        M.Audio.play(shieldHit && dmg <= 0 ? "shieldHit" : "hurt");
        if (dmg > 0) M.Effects.flash("#ff2020", 0.18);
        if (s.hitGuard) p.t.guard = 3;
        if (this.counterCd <= 0 && (s.counter || s.explosiveCounter)) {
          this.counterCd = 0.6;
          if (s.counter) {
            const ws = p.ws;
            for (let i = 0; i < 12; i++) M.Projectiles.firePlayer({ kind: "laser", x: p.x, y: p.y, z: 22, ang: (i / 12) * TAU, speed: 800, dmg: Math.max(10, ws.dmg) * p.dmgMult() * 0.8, size: 3.5, life: 0.5, color: "#ff9a2a", cls: "energy" });
          }
          if (s.explosiveCounter) this.explode(p.x, p.y, 120, 40 * M.powerScale(this.level), { owner: "p" });
        }
      } else {
        p.flash = Math.max(p.flash, 0.4);
      }
      if (p.hp <= 0) this.killPlayer();
    },

    killPlayer() {
      const p = this.player;
      if (p.dead) return;
      p.hp = 0;
      p.dead = true;
      p.deathT = 0.001;
      M.Audio.play("death");
      M.Particles.explosion(p.x, p.y, 10, 1.2, "#ff9a2a");
      M.Effects.flash("#ff2a2a", 0.6);
      M.Effects.shake(0.8);
      this.phase = "dead";
      this.phaseT = 2.6;
      if (this.mode === "arcade") M.Save.write();
    },

    /* ================================================================
     * QUERIES AND HELPERS
     * ============================================================== */
    nearestEnemy(x, y, r, exclude) {
      let best = null, bd = r * r;
      for (const e of this.enemies) {
        if (e.dead || e.spawning > 0 || e.burrowed) continue;
        if (exclude && exclude.indexOf(e.uid) >= 0) continue;
        const d = M.dist2(x, y, e.x, e.y);
        if (d < bd) { bd = d; best = e; }
      }
      return best;
    },
    enemiesNear(x, y, r) {
      return this.enemies.filter((e) => !e.dead && !(e.spawning > 0) && !e.burrowed && M.dist2(x, y, e.x, e.y) < r * r);
    },
    schedule(delay, fn) {
      this.scheduled.push({ t: delay, fn });
    },
    toast(title, sub, color) {
      M.UI.toast(title, sub, color);
    },
    addZone(x, y, r, dur, dps, kind, hurtsPlayer) {
      if (this.zones.length > 90) this.zones.shift();
      this.zones.push({ x, y, r, t: 0, dur, dps, kind, hurtsPlayer: !!hurtsPlayer, tick: 0 });
    },
    strike(x, y, r, dmg, delay, style, color, hurtsPlayer) {
      this.strikes.push({ x, y, r, dmg, delay, t: 0, style, color, hurtsPlayer });
      M.Effects.mark("circle", { x, y, r, dur: delay, color: color || "#ff3a2a" });
    },
    groundAt(x, y) {
      const a = this.arena;
      const tx = Math.floor(x / T), ty = Math.floor(y / T);
      if (tx < 0 || ty < 0 || tx >= a.w || ty >= a.h) return null;
      return a.ground[ty * a.w + tx];
    },
    conveyorDir(x, y) {
      const a = this.arena;
      const i = Math.floor(y / T) * a.w + Math.floor(x / T);
      return a.conv[i] || { x: 0, y: 0 };
    },
    flowDir(x, y) {
      return M.Levels.flowDir(this.arena, x, y);
    },
    blockEnemyShot(b) {
      const p = this.player;
      const s = p.stats;
      if (s.shieldDrone) {
        for (const d of p.drones) {
          if (d.kind !== "shield") continue;
          if (M.dist2(b.x, b.y, d.x, d.y) < (20 + b.size) * (20 + b.size)) return true;
        }
      }
      if (s.orbitals) {
        for (const [ox, oy] of p.orbitalPositions()) if (M.dist2(b.x, b.y, ox, oy) < (14 + b.size) * (14 + b.size)) return true;
      }
      return false;
    },

    /* ---------- pickups ---------- */
    dropPickups(e) {
      const s = this.player.stats;
      const chance = e.def.drop * s.dropRate * (e.elite ? 2.5 : 1);
      const n = (Math.random() < chance ? 1 : 0) + (e.elite ? 1 : 0) + (Math.random() < chance - 1 ? 1 : 0);
      for (let i = 0; i < n; i++) {
        const w = { pulse: 36 * s.pulseDrop, nova: 15 * s.novaDrop, health: 15, score: 12, damage: 4, rate: 4, speed: 4, shield: 5 };
        let tot = 0;
        for (const k in w) tot += w[k];
        let r = Math.random() * tot, kind = "pulse";
        for (const k in w) { r -= w[k]; if (r <= 0) { kind = k; break; } }
        this.dropPickup(kind, e.x, e.y);
      }
    },
    dropPickup(kind, x, y) {
      const a = Math.random() * TAU;
      this.pickups.push({ kind, x, y, vx: Math.cos(a) * 90, vy: Math.sin(a) * 90, t: 0, life: 20, seed: Math.random() * 10, magnet: false });
    },
    pullPickups(x, y, r, dt) {
      for (const k of this.pickups) if (M.dist2(k.x, k.y, x, y) < r * r) k.magnet = true;
    },
    collect(k) {
      const p = this.player, s = p.stats;
      const L = this.level;
      switch (k.kind) {
        case "health": {
          const amt = (p.maxHp() * 0.15 + s.healPickupFlat) * s.healPickupMult;
          const got = p.heal(amt);
          M.Effects.number(p.x, p.y, 50, "+" + Math.round(got), "#ff6a7a");
          break;
        }
        case "pulse": p.addEnergy("pulse", 1); break;
        case "nova": p.addEnergy("nova", 1); break;
        case "damage": p.buffs.damage = 8; this.toast("DAMAGE BOOST", "+35% damage", "#ff7a2a"); break;
        case "rate": p.buffs.rate = 8; this.toast("FIRE RATE BOOST", "+35% fire rate", "#ffd23a"); break;
        case "speed": p.buffs.speed = 6 * s.speedBuffDur; this.toast("SPEED BOOST", `+${Math.round(30 * s.speedBuff)}% speed`, "#5aff7a"); break;
        case "shield": p.shield = s.shieldMax; p.overshield = Math.max(p.overshield, 30); break;
        case "score": {
          const v = Math.round(100 * (1 + (L - 1) * 0.05) * s.scoreMult);
          this.stats.score += v;
          M.Effects.number(p.x, p.y, 50, "+" + v, "#ffd23a");
          break;
        }
      }
      if (s.pickupSpeed) p.t.pickupSpeed = 2;
      M.Particles.sparks(k.x, k.y, 14, 8, M.Art.PICK_COLORS[k.kind], 160);
      M.Audio.play("pickup", k.kind);
    },

    /* ================================================================
     * UPDATE
     * ============================================================== */
    update(dt) {
      this.time += dt;
      this.boomCount = 0;
      this.decalBudget = 3;
      this.counterCd = Math.max(0, this.counterCd - dt);
      const playing = this.state === "play" || (this.state === "menu" && this.mode === "attract");
      M.Effects.update(dt);
      if (!playing || !this.arena) return;
      const p = this.player;
      const input = this.mode === "attract" ? this.attractInput(dt) : this.readInput();
      this.levelTime += dt;
      if (this.mode !== "attract" && !p.dead && this.phase !== "clear") this.stats.time += dt;

      // scheduled callbacks
      for (let i = this.scheduled.length - 1; i >= 0; i--) {
        const s = this.scheduled[i];
        s.t -= dt;
        if (s.t <= 0) { this.scheduled.splice(i, 1); s.fn(); }
      }

      // phases
      this.phaseT -= dt;
      if (this.phase === "intro" && this.phaseT <= 0) {
        this.phase = "fight";
        if (this.cfg.isBoss) this.spawnBoss();
      } else if (this.phase === "fight") {
        this.director.update(this, dt);
        const live = this.enemies.some((e) => !e.dead);
        if (!this.cfg.isBoss && this.director.spawned >= this.cfg.total && !live) this.levelCleared();
      } else if (this.phase === "clear" && this.phaseT <= 0) {
        this.phase = "done";
        this.afterClear();
        return;
      } else if (this.phase === "bossDeath") {
        const b = this.boss;
        if (b) {
          b.dying += dt;
          if (Math.random() < dt * 14) {
            const ox = (Math.random() - 0.5) * b.r * 2, oy = (Math.random() - 0.5) * b.r * 2;
            M.Particles.explosion(b.x + ox, b.y + oy, 30 + Math.random() * 60, 0.8, b.bdef.color);
            M.Audio.play("explosion", 0.8);
            M.Effects.shake(0.25);
          }
          if (this.phaseT <= 0) this.bossDefeated(b);
        }
      } else if (this.phase === "dead" && this.phaseT <= 0) {
        this.phase = "over";
        this.gameOver();
        return;
      }

      // player actions
      if (this.mode !== "attract" && !p.dead) {
        const I = M.Input;
        if (I.pressed("Mouse2") || I.pressed("PadLB") || I.pressed("Touchpulse") || I.pressed("KeyF")) p.usePulse(this);
        if (I.pressed("Space") || I.pressed("PadRB") || I.pressed("Touchnova")) p.useNova(this);
        if (I.pressed("ShiftLeft") || I.pressed("ShiftRight") || I.pressed("PadLT") || I.pressed("Touchdodge") || I.pressed("PadA")) p.dodge();
        if (I.pressed("KeyE") || I.pressed("WheelDown") || I.pressed("PadY") || I.pressed("Touchswap")) p.swap(1);
        if (I.pressed("KeyQ") || I.pressed("WheelUp") || I.pressed("PadX")) p.swap(-1);
        if (I.pressed("KeyR") || I.pressed("PadB")) p.manualReload();
        for (let i = 1; i <= 9; i++) if (I.pressed("Digit" + i)) p.selectWeapon(i - 1);
      }
      p.aim = input.aim;
      p.update(this, dt, input);

      // flow field toward the player
      this.flowT -= dt;
      if (this.flowT <= 0) {
        this.flowT = 0.35;
        M.Levels.buildFlow(this.arena, p.x, p.y);
      }
      // spatial grid
      this.enemyGrid.clear();
      for (const e of this.enemies) if (!e.dead) this.enemyGrid.insert(e);
      let near = 0;
      for (const e of this.enemies) {
        if (e.dead) continue;
        if (e.boss) M.Bosses.update(this, e, dt);
        else M.Enemies.update(this, e, dt);
        if (M.dist2(e.x, e.y, p.x, p.y) < 180 * 180) near++;
      }
      p.surrounded = near >= 4;
      this.enemies = this.enemies.filter((e) => !e.dead || (e.boss && this.boss === e));

      M.Projectiles.update(dt, this);
      this.updateNovas(dt);
      this.updateZones(dt);
      this.updateHazards(dt);
      this.updatePickups(dt);
      M.Particles.update(dt, this.arena);

      // camera with a little look-ahead toward the aim
      const look = this.mode === "attract" ? 0 : 60;
      const tx = p.x + Math.cos(p.aim) * look, ty = p.y + Math.sin(p.aim) * look;
      let fx = tx, fy = ty;
      if (this.boss && this.boss.spawning > 0.6) { fx = M.lerp(p.x, this.boss.x, 0.7); fy = M.lerp(p.y, this.boss.y, 0.7); }
      const k = Math.min(1, dt * (this.mode === "attract" ? 1.2 : 6));
      this.cam.x += (fx - this.cam.x) * k;
      this.cam.y += (fy - this.cam.y) * k;
    },

    // Turns raw input into movement and an aim angle (with light aim assist on sticks).
    readInput() {
      const I = M.Input, S = I.state;
      const p = this.player;
      let aim = p.aim;
      if (S.aimActive) {
        const w = M.worldFromScreenDir(S.aimX, S.aimY);
        aim = Math.atan2(w.y, w.x);
        if (M.Save.settings.aimAssist) {
          let best = null, bd = 0.22;
          for (const e of this.enemies) {
            if (e.dead || e.spawning > 0) continue;
            const d = M.dist(p.x, p.y, e.x, e.y);
            if (d > 650) continue;
            const da = Math.abs(M.angleDiff(aim, Math.atan2(e.y - p.y, e.x - p.x)));
            if (da < bd) { bd = da; best = e; }
          }
          if (best) aim = M.lerp(aim, aim + M.angleDiff(aim, Math.atan2(best.y - p.y, best.x - p.x)), 0.7);
        }
      } else if (S.aimDevice === "mouse" && S.mouseIn) {
        const w = this.screenToWorld(S.mouseX, S.mouseY);
        aim = Math.atan2(w.y - p.y, w.x - p.x);
      }
      return { moveX: S.moveX, moveY: S.moveY, fire: S.fire, aim };
    },
    // Menu background: the soldier fights on his own.
    attractInput(dt) {
      const p = this.player;
      if (!this.attractT || this.attractT < 0 || M.dist(p.x, p.y, this.attractGoal[0], this.attractGoal[1]) < 40) {
        this.attractT = 3 + Math.random() * 3;
        const a = this.arena;
        for (let k = 0; k < 10; k++) {
          const x = (2 + Math.random() * (a.w - 4)) * T, y = (2 + Math.random() * (a.h - 4)) * T;
          if (!C.solidAt(a, x, y)) { this.attractGoal = [x, y]; break; }
        }
      }
      this.attractT -= dt;
      const g = this.attractGoal || [p.x, p.y];
      const f = M.Levels.flowDir(this.arena, p.x, p.y);
      let wx = g[0] - p.x, wy = g[1] - p.y;
      const l = Math.hypot(wx, wy) || 1;
      wx /= l; wy /= l;
      // convert the world direction to a screen direction for the movement code
      const sx = wx - wy, sy = (wx + wy) * 0.5;
      const sl = Math.hypot(sx, sy) || 1;
      const t = this.nearestEnemy(p.x, p.y, 520, null);
      const aim = t ? Math.atan2(t.y - p.y, t.x - p.x) : p.aim + dt * 0.5;
      if (p.nova >= p.stats.novaCost && Math.random() < dt * 0.2) p.useNova(this);
      if (p.pulse >= p.stats.pulseCost && t && M.dist(t.x, t.y, p.x, p.y) < 150) p.usePulse(this);
      if (this.enemies.filter((e) => !e.dead).length < 8 && Math.random() < dt * 2) {
        const pt = this.arena.spawns[Math.floor(Math.random() * this.arena.spawns.length)];
        const type = M.pick(this.cfg.roster)[0];
        this.spawnEnemy(type, pt[0], pt[1], { elite: Math.random() < 0.08 });
      }
      p.addEnergy("pulse", dt * 0.4);
      p.addEnergy("nova", dt * 0.15);
      return { moveX: sx / sl * 0.7, moveY: sy / sl * 0.7, fire: !!t, aim };
    },

    updateNovas(dt) {
      const s = this.player.stats;
      for (let i = this.novas.length - 1; i >= 0; i--) {
        const n = this.novas[i];
        n.r += n.speed * dt;
        for (const e of this.enemies) {
          if (e.dead || e.spawning > 0 || n.hit.has(e.uid)) continue;
          const d = M.dist(n.x, n.y, e.x, e.y);
          if (d > n.r) continue;
          n.hit.add(e.uid);
          let dmg = n.dmg;
          if (e.boss) dmg = n.dmg * s.novaBoss + e.maxHp * 0.06 * s.novaBoss * (n.dmg / (230 * M.powerScale(this.level) * s.novaDmg));
          this.damageEnemy(e, dmg, { src: "ability", x: e.x, y: e.y, big: true });
          if (!e.boss) {
            const a = Math.atan2(e.y - n.y, e.x - n.x);
            e.kx += Math.cos(a) * 500 * s.novaKnock;
            e.ky += Math.sin(a) * 500 * s.novaKnock;
          }
          M.Particles.sparks(e.x, e.y, 20, 4, "#e0a0ff", 200);
        }
        for (const pool of [M.Projectiles.enemy]) {
          for (const b of pool.items) if (b.active && M.dist2(b.x, b.y, n.x, n.y) < n.r * n.r) b.active = false;
        }
        if (n.r >= n.max) this.novas.splice(i, 1);
      }
    },

    updateZones(dt) {
      for (let i = this.zones.length - 1; i >= 0; i--) {
        const z = this.zones[i];
        z.t += dt;
        if (z.t >= z.dur) { this.zones.splice(i, 1); continue; }
        z.tick -= dt;
        if (z.tick > 0) continue;
        z.tick = 0.25;
        if (z.hurtsPlayer) {
          const p = this.player;
          if (M.dist(z.x, z.y, p.x, p.y) < z.r + p.r) this.hurtPlayer(z.dps * 0.25, "hazard", { x: p.x, y: p.y });
        } else {
          this.enemyGrid.query(z.x, z.y, z.r + 30, (e) => {
            if (e.dead || e.spawning > 0 || e.burrowed) return;
            if (M.dist2(z.x, z.y, e.x, e.y) < (z.r + e.r) * (z.r + e.r)) this.damageEnemy(e, z.dps * 0.25, { src: "zone", quiet: true, x: e.x, y: e.y });
          });
        }
      }
    },

    updateHazards(dt) {
      const p = this.player;
      const a = this.arena;
      const L = this.level;
      const dm = M.dmgMul(L);
      // boss shockwave rings
      for (let i = this.hazardWaves.length - 1; i >= 0; i--) {
        const w = this.hazardWaves[i];
        w.r += w.speed * dt;
        if (!w.hit && !p.dead) {
          const d = M.dist(w.x, w.y, p.x, p.y);
          if (Math.abs(d - w.r) < w.width + p.r * 0.5) {
            w.hit = true;
            this.hurtPlayer(w.dmg, "explosive", { boss: true, x: p.x, y: p.y });
            if (w.push) { const ang = Math.atan2(p.y - w.y, p.x - w.x); p.vx += Math.cos(ang) * w.push; p.vy += Math.sin(ang) * w.push; }
          }
        }
        if (w.r >= w.max) this.hazardWaves.splice(i, 1);
      }
      // pending strikes
      for (let i = this.strikes.length - 1; i >= 0; i--) {
        const s = this.strikes[i];
        s.t += dt;
        if (s.t < s.delay) continue;
        this.strikes.splice(i, 1);
        this.strikeFx(s);
        if (s.hurtsPlayer && M.dist(s.x, s.y, p.x, p.y) < s.r + p.r) this.hurtPlayer(s.dmg, "explosive", { x: s.x, y: s.y });
        this.enemyGrid.query(s.x, s.y, s.r + 30, (e) => {
          if (e.dead || e.boss || e.spawning > 0) return;
          if (M.dist(s.x, s.y, e.x, e.y) < s.r + e.r) this.damageEnemy(e, s.dmg * 0.8, { src: "hazard", quiet: true, x: e.x, y: e.y });
        });
      }
      if (this.mode === "attract" || this.phase !== "fight" || p.dead) return;
      const hz = a.hz;
      // floor hazards under the player
      const g = this.groundAt(p.x, p.y);
      if (g === "fire" || g === "toxic" || g === "plasma") {
        this.hurtPlayer(9 * dm * dt, "hazard", {});
        if (g === "fire" && Math.random() < dt * 4) { p.t.burn = 1; p.burnDps = 2 * dm * (1 - p.stats.resStatus); }
      } else if (g === "electric") {
        const tx = Math.floor(p.x / T), ty = Math.floor(p.y / T);
        if (Math.sin(this.time * 1.4 + (tx + ty) * 0.7) > 0.35) this.hurtPlayer(16 * dm * dt, "hazard", {});
      }
      // periodic strikes near the player
      if (hz.strikes && hz.strikes !== "vent") {
        this.hzT -= dt;
        if (this.hzT <= 0) {
          this.hzT = Math.max(2.4, 5.5 - L * 0.025) + Math.random() * 2;
          const n = 1 + Math.floor(Math.random() * Math.min(3, 1 + L / 30));
          for (let i = 0; i < n; i++) {
            const x = p.x + (i ? (Math.random() - 0.5) * 320 : p.vx * 0.6), y = p.y + (i ? (Math.random() - 0.5) * 320 : p.vy * 0.6);
            if (C.solidAt(a, x, y)) continue;
            const col = { debris: "#ffb03a", icicle: "#bff4ff", crusher: "#ffd23a", artillery: "#ff3a2a", orbital: "#c060ff" }[hz.strikes];
            this.strike(x, y, 60, 18 * dm, 1.1, hz.strikes, col, true);
          }
          if (hz.strikes === "artillery" || hz.strikes === "orbital") M.Audio.play("warning");
        }
      }
      if (a.vents.length) {
        for (const v of a.vents) {
          v.t -= dt;
          if (v.t <= 0) {
            v.t = 4 + Math.random() * 3;
            this.strike(v.x, v.y, 55, 16 * dm, 1, "vent", "#ffffff", true);
          }
        }
      }
      if (hz.lines) {
        this.lineT -= dt;
        if (this.lineT <= 0) {
          this.lineT = 7 + Math.random() * 3;
          const horiz = Math.random() < 0.5;
          const off = (Math.random() - 0.5) * 120;
          const l = horiz ? { x: T, y: p.y + off, x1: (a.w - 1) * T, y1: p.y + off } : { x: p.x + off, y: T, x1: p.x + off, y1: (a.h - 1) * T };
          const col = hz.lines === "firewall" ? "#3aa8ff" : "#5aff9a";
          M.Effects.mark("line", Object.assign({ w: 30, dur: 1.4, color: col }, l));
          M.Audio.play("warning");
          this.schedule(1.4, () => {
            M.Effects.beam(l.x, l.y, l.x1, l.y1, 10, col, 12, 0.4);
            M.Audio.play("rail");
            if (C.segDist2(p.x, p.y, l.x, l.y, l.x1, l.y1) < (15 + p.r) * (15 + p.r)) this.hurtPlayer(20 * dm, "projectile", {});
            for (const e of this.enemies) if (!e.dead && !e.boss && C.segDist2(e.x, e.y, l.x, l.y, l.x1, l.y1) < (15 + e.r) * (15 + e.r)) this.damageEnemy(e, 30 * dm, { src: "hazard", quiet: true, x: e.x, y: e.y });
          });
        }
      }
      if (hz.wind) {
        this.windT -= dt;
        if (this.windT <= 0) {
          if (this.wind) { this.wind = null; this.windT = 4 + Math.random() * 4; }
          else {
            const ang = Math.random() * TAU;
            this.wind = { x: Math.cos(ang) * 150, y: Math.sin(ang) * 150 };
            this.windT = 2.5;
            this.toast("SANDSTORM", "Strong winds!", "#ffcf6a");
          }
        }
      }
      for (const m of a.mines) {
        if (!m.live) continue;
        if (m.armed > 0) {
          m.armed -= dt;
          if (Math.floor(m.armed * 8) % 2 === 0) M.Audio.play("beep");
          if (m.armed <= 0) {
            m.live = false;
            this.explode(m.x, m.y, 85, 26 * dm, { owner: "e", hurtsRobots: true });
          }
        } else {
          let trig = M.dist2(m.x, m.y, p.x, p.y) < 55 * 55;
          if (!trig) for (const e of this.enemies) if (!e.dead && !e.flying && M.dist2(m.x, m.y, e.x, e.y) < 40 * 40) { trig = true; break; }
          if (trig) m.armed = 0.55;
        }
      }
    },

    strikeFx(s) {
      const scale = s.r / 70;
      switch (s.style) {
        case "icicle":
          M.Particles.debris(s.x, s.y, 0, 12, ["#dff6ff", "#a8d8f0", "#ffffff"], 220);
          M.Particles.sparks(s.x, s.y, 10, 12, "#bff4ff", 220);
          M.Audio.play("cryo");
          break;
        case "vent":
          M.Particles.smoke(s.x, s.y, 4, 14, 22, "#dddddd", 1.2);
          M.Particles.spawn("flash", s.x, s.y, 30, { size: 40, life: 0.3, color: "#ffffff", drag: 0 });
          M.Audio.play("flame");
          break;
        case "orbital":
          M.Effects.beam(s.x, s.y - 1, s.x, s.y, 0, s.color, 20, 0.3);
          for (let i = 0; i < 10; i++) M.Particles.glowDot(s.x, s.y, i * 25, s.color, 14, 0.4);
          M.Particles.explosion(s.x, s.y, 0, scale, s.color);
          M.Audio.play("rail");
          break;
        case "toxic":
          M.Particles.spawn("flash", s.x, s.y, 10, { size: 50, life: 0.3, color: "#7aff3a", drag: 0 });
          this.addZone(s.x, s.y, s.r * 0.7, 3, 10 * M.dmgMul(this.level), "toxic", true);
          M.Audio.play("smallBoom");
          break;
        default:
          M.Particles.explosion(s.x, s.y, 0, scale, s.color || "#ff8a2a");
          M.Audio.play("explosion", scale);
      }
      M.Effects.wave(s.x, s.y, 5, s.r, 0.3, s.color || "#ffb03a", 4);
      M.Effects.shake(0.15);
      this.scorch(s.x, s.y, scale);
    },

    updatePickups(dt) {
      const p = this.player;
      const s = p.stats;
      const cr = 24 * s.collectRadius, mr = 95 * s.magnet;
      for (let i = this.pickups.length - 1; i >= 0; i--) {
        const k = this.pickups[i];
        k.t += dt;
        k.vx *= 0.9; k.vy *= 0.9;
        const d = M.dist(k.x, k.y, p.x, p.y);
        if (!p.dead && (k.magnet || d < mr)) {
          const a = Math.atan2(p.y - k.y, p.x - k.x);
          const sp = 380 + (k.magnet ? 300 : 0);
          k.vx = Math.cos(a) * sp;
          k.vy = Math.sin(a) * sp;
        }
        k.x += k.vx * dt;
        k.y += k.vy * dt;
        if (!p.dead && d < cr + p.r && this.mode !== "attract") {
          this.collect(k);
          this.pickups.splice(i, 1);
          continue;
        }
        if (k.t > k.life) this.pickups.splice(i, 1);
      }
    },

    /* ================================================================
     * RENDER
     * ============================================================== */
    worldToScreen(x, y, z = 0) {
      const z0 = this.zoom * (1 + M.Effects.zoomKick);
      return {
        x: (M.isoX(x, y) - M.isoX(this.cam.x, this.cam.y)) * z0 + this.W / 2 + M.Effects.shakeX,
        y: (M.isoY(x, y, z) - M.isoY(this.cam.x, this.cam.y, 0)) * z0 + this.H / 2 + M.Effects.shakeY,
      };
    },
    screenToWorld(sx, sy) {
      const z0 = this.zoom * (1 + M.Effects.zoomKick);
      const ix = (sx - this.W / 2 - M.Effects.shakeX) / z0 + M.isoX(this.cam.x, this.cam.y);
      const iy = (sy - this.H / 2 - M.Effects.shakeY) / z0 + M.isoY(this.cam.x, this.cam.y, 0);
      // aim at body height rather than the floor
      return M.screenToWorld(ix, iy + 20);
    },

    render(dt) {
      const g = this.ctx;
      const W = this.W, H = this.H, dpr = this.dpr;
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      const P = this.stage.pal;
      const bg = g.createRadialGradient(W / 2, H * 0.4, 50, W / 2, H / 2, Math.max(W, H));
      bg.addColorStop(0, P.void2);
      bg.addColorStop(1, P.void1);
      g.fillStyle = bg;
      g.fillRect(0, 0, W, H);
      if (!this.arena) return;
      const z0 = this.zoom * (1 + M.Effects.zoomKick);
      const camX = M.isoX(this.cam.x, this.cam.y), camY = M.isoY(this.cam.x, this.cam.y, 0);
      const ox = W / 2 - camX * z0 + M.Effects.shakeX, oy = H / 2 - camY * z0 + M.Effects.shakeY;
      g.setTransform(dpr * z0, 0, 0, dpr * z0, dpr * ox, dpr * oy);
      const view = { x0: camX - W / 2 / z0 - 120, x1: camX + W / 2 / z0 + 120, y0: camY - H / 2 / z0 - 160, y1: camY + H / 2 / z0 + 220 };
      const t = this.time;

      // floor
      const f = this.floor;
      g.drawImage(f.canvas, -f.ox, -f.oy, f.W, f.H);
      this.renderGroundHazards(g, view, t);
      this.renderZones(g, t);
      M.Effects.renderGround(g, t);
      this.renderHazardWaves(g);

      // shadows
      g.fillStyle = "rgba(0,0,0,0.35)";
      const shadow = (x, y, r, z = 0) => {
        const sx = M.isoX(x, y), sy = M.isoY(x, y, 0);
        if (sx < view.x0 || sx > view.x1 || sy < view.y0 || sy > view.y1) return;
        const k = Math.max(0.4, 1 - z / 140);
        g.globalAlpha = k;
        g.beginPath();
        g.ellipse(sx, sy, r * 1.15 * k, r * 0.58 * k, 0, 0, TAU);
        g.fill();
      };
      const p = this.player;
      if (!p.dead || p.deathT < 2) shadow(p.x, p.y, 12);
      for (const e of this.enemies) if (!(e.spawning > 0.4)) shadow(e.x, e.y, e.r * (e.boss ? 1.2 : 1), e.z || (e.boss && e.flying ? 60 : 0));
      for (const d of p.drones) shadow(d.x, d.y, 8, d.z);
      g.globalAlpha = 1;
      M.Projectiles.renderShadows(g);

      // depth-sorted scene
      const list = [];
      const a = this.arena;
      const pDepth = p.x + p.y;
      const psx = M.isoX(p.x, p.y), psy = M.isoY(p.x, p.y, 0);
      for (let ty = 0; ty < a.h; ty++) {
        for (let tx = 0; tx < a.w; tx++) {
          const o = a.obst[ty * a.w + tx];
          if (!o) continue;
          const cx = (tx - ty) * T, cy = ((tx + ty + 1) * T) / 2;
          if (cx < view.x0 - T || cx > view.x1 + T || cy < view.y0 || cy > view.y1 + 200) continue;
          list.push({ d: (tx + ty + 1) * T, k: 0, tx, ty, o, cx, cy });
        }
      }
      for (const e of this.enemies) list.push({ d: e.x + e.y, k: 1, e });
      for (const pk of this.pickups) list.push({ d: pk.x + pk.y, k: 2, pk });
      list.push({ d: pDepth + 1, k: 3 });
      for (const dr of p.drones) list.push({ d: dr.x + dr.y + 30, k: 4, dr });
      list.sort((A, B) => A.d - B.d);
      for (const it of list) {
        if (it.k === 0) {
          const spr = it.o.wall ? M.Art.wallSprite(this.stage, it.o.front) : M.Art.obstacleSprite(it.o.kind, this.stage, it.o.variant);
          let alpha = 1;
          if (it.d > pDepth && spr.height > 30) {
            const top = it.cy - spr.height;
            if (psx > it.cx - T * 1.1 && psx < it.cx + T * 1.1 && psy - 50 < it.cy && psy > top - 10) alpha = 0.38;
          }
          if (alpha < 1) g.globalAlpha = alpha;
          g.drawImage(spr.canvas, it.cx - spr.ax, it.cy - spr.ay);
          if (alpha < 1) g.globalAlpha = 1;
        } else if (it.k === 1) this.drawEnemy(g, it.e, t, view);
        else if (it.k === 2) this.drawPickup(g, it.pk, t, view);
        else if (it.k === 3) this.drawPlayer(g, t);
        else if (it.k === 4) {
          const dr = it.dr;
          g.save();
          g.translate(M.isoX(dr.x, dr.y), M.isoY(dr.x, dr.y, dr.z));
          M.Art.drone(g, dr.kind, t, dr.face || p.aim);
          g.restore();
        }
      }

      // beams
      g.globalCompositeOperation = "lighter";
      const drawBeam = (b, z, pulse) => {
        const x0 = M.isoX(b.x0, b.y0), y0 = M.isoY(b.x0, b.y0, z), x1 = M.isoX(b.x1, b.y1), y1 = M.isoY(b.x1, b.y1, z);
        g.lineCap = "round";
        g.strokeStyle = M.rgba(b.color, 0.35);
        g.lineWidth = b.width * 2.6 * pulse;
        g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
        g.strokeStyle = M.rgba(b.color, 0.8);
        g.lineWidth = b.width * pulse;
        g.stroke();
        g.strokeStyle = "#ffffff";
        g.lineWidth = Math.max(1, b.width * 0.35);
        g.stroke();
        g.drawImage(M.glowSprite(b.color), x1 - 22, y1 - 22, 44, 44);
      };
      for (const e of this.enemies) {
        if (e.beam) drawBeam(e.beam, 24, 0.9 + Math.sin(t * 40) * 0.15);
        if (e.beams) for (const b of e.beams) drawBeam(b, e.flying ? 60 : 50, 0.9 + Math.sin(t * 30) * 0.15);
      }
      if (p.beam) drawBeam(p.beam, 22, 0.85 + Math.sin(t * 50) * 0.2);
      g.globalCompositeOperation = "source-over";

      M.Projectiles.render(g, view, t);
      M.Particles.render(g, view, false);
      M.Particles.render(g, view, true);
      this.renderNovas(g);
      M.Effects.renderTop(g, t);

      // screen-space overlays
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      M.Effects.renderWeather(g, dt, W, H, this.wind ? this.wind.x : 0);
      if (this.wind) {
        g.fillStyle = "rgba(200,160,100,0.12)";
        g.fillRect(0, 0, W, H);
      }
      g.fillStyle = P.tint;
      g.fillRect(0, 0, W, H);
      const vg = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.75);
      vg.addColorStop(0, "rgba(0,0,0,0)");
      vg.addColorStop(1, "rgba(0,0,0,0.6)");
      g.fillStyle = vg;
      g.fillRect(0, 0, W, H);
      if (this.mode !== "attract" && p.hp / p.maxHp() < 0.3 && !p.dead) {
        const pulse = 0.25 + Math.sin(t * 6) * 0.1;
        const rg = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.3, W / 2, H / 2, Math.max(W, H) * 0.7);
        rg.addColorStop(0, "rgba(255,0,0,0)");
        rg.addColorStop(1, `rgba(255,20,20,${pulse})`);
        g.fillStyle = rg;
        g.fillRect(0, 0, W, H);
      }
      if (M.Effects.flashA > 0) {
        g.fillStyle = M.rgba(M.Effects.flashColor, Math.min(1, M.Effects.flashA));
        g.fillRect(0, 0, W, H);
      }
    },

    drawPlayer(g, t) {
      const p = this.player;
      const sx = M.isoX(p.x, p.y), sy = M.isoY(p.x, p.y, 0);
      g.save();
      g.translate(sx, sy);
      if (p.iT > 0 && p.iT < 50 && !p.dead && Math.floor(t * 20) % 2 === 0 && this.mode !== "attract") g.globalAlpha = 0.55;
      M.Art.soldier(g, { aim: p.aim, moveAng: p.moveAng, moving: p.moving, walk: p.walk, recoil: p.recoil, muzzle: p.muzzle, flash: p.flash, weapon: p.ws.id, deathT: p.deathT, rollT: Math.max(0, p.rollT), spin: p.spinAnim }, t);
      g.globalAlpha = 1;
      // barrier and shield bubbles
      if (p.t.barrier > 0) {
        g.globalCompositeOperation = "lighter";
        g.strokeStyle = M.rgba("#7ad8ff", 0.6 + Math.sin(t * 10) * 0.2);
        g.lineWidth = 2;
        g.beginPath();
        g.ellipse(0, -24, 26, 32, 0, 0, TAU);
        g.stroke();
        g.fillStyle = "rgba(120,210,255,0.12)";
        g.fill();
        g.globalCompositeOperation = "source-over";
      }
      if (p.overshield > 0 || p.t.unstoppable > 0) {
        g.globalCompositeOperation = "lighter";
        g.strokeStyle = p.t.unstoppable > 0 ? "rgba(255,200,60,0.5)" : "rgba(90,240,255,0.45)";
        g.lineWidth = 1.5;
        g.beginPath();
        g.ellipse(0, -2, 20, 10, 0, 0, TAU);
        g.stroke();
        g.globalCompositeOperation = "source-over";
      }
      g.restore();
      // orbiting blades
      if (p.stats.orbitals) {
        g.globalCompositeOperation = "lighter";
        for (const [ox, oy] of p.orbitalPositions()) {
          const x = M.isoX(ox, oy), y = M.isoY(ox, oy, 20);
          g.drawImage(M.glowSprite("#c08aff"), x - 16, y - 16, 32, 32);
          g.fillStyle = "#ffffff";
          g.beginPath();
          g.arc(x, y, 3.5, 0, TAU);
          g.fill();
        }
        g.globalCompositeOperation = "source-over";
      }
    },

    drawEnemy(g, e, t, view) {
      const z = e.boss ? 0 : e.z || 0;
      const sx = M.isoX(e.x, e.y), sy = M.isoY(e.x, e.y, z);
      if (sx < view.x0 - 100 || sx > view.x1 + 100 || sy < view.y0 - 100 || sy > view.y1 + 200) return;
      const R = this.stage.robot;
      g.save();
      g.translate(sx, sy + (e.flying && !e.boss ? Math.sin(t * 3 + e.seed) * 3 : 0));
      if (e.spawning > 0) {
        // warp-in: a beam of light and the robot fading in
        const k = 1 - e.spawning / (e.boss ? 2.2 : 0.8);
        g.globalCompositeOperation = "lighter";
        const col = e.boss ? e.bdef.color : R.eye;
        g.fillStyle = M.rgba(col, 0.35 * (1 - Math.abs(k - 0.5) * 2) + 0.1);
        g.fillRect(-e.r * 0.8, -220, e.r * 1.6, 220);
        g.drawImage(M.glowSprite(col), -e.r * 2, -e.r, e.r * 4, e.r * 2);
        g.strokeStyle = M.rgba(col, 0.8);
        g.lineWidth = 2;
        g.beginPath();
        g.ellipse(0, z, e.r * (1.6 - k), e.r * 0.8 * (1.6 - k), 0, 0, TAU);
        g.stroke();
        g.globalCompositeOperation = "source-over";
        g.globalAlpha = Math.max(0, k * 1.4 - 0.3);
      }
      if (e.boss) M.Art.boss(g, e, t, R);
      else M.Art.robot(g, e, t, R);
      g.globalAlpha = 1;
      // status markers
      if (e.status.burn > 0 && Math.random() < 0.3) M.Particles.fire(e.x, e.y, 20, 1, 4);
      if (e.status.stun > 0) {
        for (let i = 0; i < 3; i++) {
          const a = t * 5 + (i * TAU) / 3;
          g.fillStyle = "#ffe03a";
          g.beginPath();
          g.arc(Math.cos(a) * 10, -e.r * 2.6 - 6 + Math.sin(a) * 3, 2, 0, TAU);
          g.fill();
        }
      }
      if (e.guard > 0) {
        g.strokeStyle = "rgba(255,210,80,0.7)";
        g.lineWidth = 2;
        g.beginPath();
        g.ellipse(0, -e.r * 1.6, e.r * 1.5, e.r * 2, 0, 0, TAU);
        g.stroke();
      }
      // small health bar for damaged non-boss robots
      if (!e.boss && e.hp < e.maxHp && e.spawning <= 0) {
        const w = e.r * 2.2, y = -e.r * 2.8 - (e.elite ? 16 : 6) - (e.type === "tank" ? 10 : 0);
        g.fillStyle = "rgba(0,0,0,0.6)";
        g.fillRect(-w / 2 - 1, y - 1, w + 2, 5);
        g.fillStyle = e.elite ? "#ffc23a" : "#ff4a4a";
        g.fillRect(-w / 2, y, w * Math.max(0, e.hp / e.maxHp), 3);
      }
      g.restore();
    },

    drawPickup(g, k, t, view) {
      const sx = M.isoX(k.x, k.y), sy = M.isoY(k.x, k.y, 0);
      if (sx < view.x0 || sx > view.x1 || sy < view.y0 || sy > view.y1) return;
      g.save();
      g.translate(sx, sy);
      if (k.life - k.t < 4 && Math.floor(t * 8) % 2) g.globalAlpha = 0.4;
      g.fillStyle = "rgba(0,0,0,0.3)";
      g.beginPath();
      g.ellipse(0, 0, 7, 3.5, 0, 0, TAU);
      g.fill();
      M.Art.pickup(g, k.kind, t, k.seed);
      g.restore();
    },

    renderGroundHazards(g, view, t) {
      const a = this.arena;
      const P = this.stage.pal;
      for (let ty = 0; ty < a.h; ty++) {
        for (let tx = 0; tx < a.w; tx++) {
          const h = a.ground[ty * a.w + tx];
          if (!h) continue;
          const cx = (tx - ty) * T, cy = ((tx + ty + 1) * T) / 2;
          if (cx < view.x0 - T || cx > view.x1 + T || cy < view.y0 - T || cy > view.y1 + T) continue;
          const dia = () => { g.beginPath(); g.moveTo(cx, cy - T / 2); g.lineTo(cx + T, cy); g.lineTo(cx, cy + T / 2); g.lineTo(cx - T, cy); g.closePath(); };
          switch (h) {
            case "fire": {
              dia();
              g.fillStyle = "rgba(60,10,0,0.5)";
              g.fill();
              g.globalCompositeOperation = "lighter";
              const fl = 0.5 + Math.sin(t * 9 + tx * 3 + ty) * 0.25;
              g.drawImage(M.glowSprite("#ff6a1a"), cx - 40, cy - 22, 80, 44);
              g.globalAlpha = fl;
              for (let i = 0; i < 3; i++) {
                const fx = cx + Math.sin(t * 3 + i * 2 + tx) * 18, fy = cy + Math.cos(t * 2 + i) * 6;
                g.drawImage(M.glowSprite(i % 2 ? "#ffb03a" : "#ff5a1a"), fx - 10, fy - 26 - ((t * 40 + i * 13) % 20), 20, 26);
              }
              g.globalAlpha = 1;
              g.globalCompositeOperation = "source-over";
              break;
            }
            case "toxic":
            case "plasma": {
              const col = h === "toxic" ? "#5aff3a" : "#c45cff";
              dia();
              g.fillStyle = M.rgba(col, 0.28 + Math.sin(t * 3 + tx) * 0.06);
              g.fill();
              g.globalCompositeOperation = "lighter";
              g.drawImage(M.glowSprite(col), cx - 34, cy - 17, 68, 34);
              const b = (t * 0.8 + tx * 0.37 + ty * 0.21) % 1;
              g.strokeStyle = M.rgba("#ffffff", 0.5 * (1 - b));
              g.beginPath();
              g.ellipse(cx + Math.sin(tx * 7) * 12, cy + Math.cos(ty * 5) * 5, 3 + b * 6, (3 + b * 6) * 0.5, 0, 0, TAU);
              g.stroke();
              g.globalCompositeOperation = "source-over";
              break;
            }
            case "electric": {
              const on = Math.sin(this.time * 1.4 + (tx + ty) * 0.7) > 0.35;
              dia();
              g.fillStyle = on ? "rgba(80,160,255,0.35)" : "rgba(40,60,90,0.35)";
              g.fill();
              g.strokeStyle = on ? "#9ad8ff" : "rgba(120,160,220,0.4)";
              g.lineWidth = 1.2;
              g.stroke();
              if (on) {
                g.globalCompositeOperation = "lighter";
                g.strokeStyle = "rgba(200,235,255,0.8)";
                g.beginPath();
                let x = cx - T * 0.6, y = cy;
                g.moveTo(x, y);
                for (let i = 0; i < 6; i++) { x += T * 0.2; y = cy + (Math.random() - 0.5) * 12; g.lineTo(x, y); }
                g.stroke();
                g.globalCompositeOperation = "source-over";
              }
              break;
            }
            case "conveyor": {
              dia();
              g.fillStyle = "#2a2a2a";
              g.fill();
              const c = a.conv[ty * a.w + tx];
              g.save();
              g.clip();
              const off = ((t * 1.6) % 1) * 2 - 1;
              g.strokeStyle = "rgba(255,190,40,0.7)";
              g.lineWidth = 2.5;
              for (let k = -1; k <= 1; k++) {
                const u = off + k * 0.9;
                const wx = c.x * u * T * 0.5, wy = c.y * u * T * 0.5;
                const px = cx + (wx - wy), py = cy + (wx + wy) * 0.5;
                const ax = (c.x - c.y), ay = (c.x + c.y) * 0.5;
                const nx = -ay, ny = ax;
                g.beginPath();
                g.moveTo(px - ax * 8 + nx * 10, py - ay * 8 + ny * 10);
                g.lineTo(px, py);
                g.lineTo(px - ax * 8 - nx * 10, py - ay * 8 - ny * 10);
                g.stroke();
              }
              g.restore();
              dia();
              g.strokeStyle = "rgba(0,0,0,0.6)";
              g.stroke();
              break;
            }
            case "quicksand": {
              dia();
              g.fillStyle = "rgba(120,80,40,0.4)";
              g.fill();
              g.strokeStyle = "rgba(80,50,20,0.5)";
              g.lineWidth = 1.2;
              for (let r = 1; r <= 3; r++) {
                g.beginPath();
                g.ellipse(cx, cy, (r * 9 + t * 8) % 30, ((r * 9 + t * 8) % 30) * 0.5, 0, 0, TAU);
                g.stroke();
              }
              break;
            }
            case "ice":
            case "oil": {
              dia();
              if (h === "ice") {
                g.fillStyle = "rgba(170,225,255,0.45)";
                g.fill();
                g.strokeStyle = "rgba(255,255,255,0.5)";
                g.beginPath();
                g.moveTo(cx - 20, cy - 4);
                g.lineTo(cx + 8, cy - 10);
                g.stroke();
              } else {
                const og = g.createLinearGradient(cx - T, cy, cx + T, cy);
                og.addColorStop(0, "rgba(20,15,10,0.7)");
                og.addColorStop(0.5, M.rgba(Math.floor(t) % 2 ? "#6a3aff" : "#3affc0", 0.18));
                og.addColorStop(1, "rgba(20,15,10,0.7)");
                g.fillStyle = og;
                g.fill();
              }
              break;
            }
          }
        }
      }
      // mines
      for (const m of a.mines) {
        if (!m.live) continue;
        const sx = M.isoX(m.x, m.y), sy = M.isoY(m.x, m.y, 0);
        g.fillStyle = "#3a3e2a";
        g.beginPath();
        g.ellipse(sx, sy, 9, 4.5, 0, 0, TAU);
        g.fill();
        g.strokeStyle = "rgba(0,0,0,0.6)";
        g.stroke();
        const blink = m.armed > 0 ? Math.floor(t * 16) % 2 : Math.floor(t * 2) % 2;
        if (blink) {
          g.globalCompositeOperation = "lighter";
          g.drawImage(M.glowSprite("#ff2a1a"), sx - 10, sy - 12, 20, 20);
          g.globalCompositeOperation = "source-over";
        }
      }
    },

    renderZones(g, t) {
      g.globalCompositeOperation = "lighter";
      for (const z of this.zones) {
        const k = 1 - z.t / z.dur;
        const sx = M.isoX(z.x, z.y), sy = M.isoY(z.x, z.y, 0);
        const col = { fire: "#ff6a1a", energy: "#5ae0ff", nova: "#c45cff", slag: "#ff5a1a", toxic: "#5aff3a" }[z.kind] || "#ffffff";
        g.globalAlpha = Math.min(1, k * 2) * 0.7;
        g.drawImage(M.glowSprite(col), sx - z.r * 1.2, sy - z.r * 0.6, z.r * 2.4, z.r * 1.2);
        g.strokeStyle = M.rgba(col, 0.5 * k);
        g.lineWidth = 1.5;
        g.beginPath();
        g.ellipse(sx, sy, z.r, z.r * 0.5, 0, 0, TAU);
        g.stroke();
        if (z.kind === "fire" || z.kind === "slag") {
          g.drawImage(M.glowSprite("#ffb03a"), sx - z.r * 0.4 + Math.sin(t * 9 + z.x) * 4, sy - z.r * 0.9, z.r * 0.8, z.r * 0.9);
        }
      }
      g.globalAlpha = 1;
      g.globalCompositeOperation = "source-over";
    },

    renderHazardWaves(g) {
      g.globalCompositeOperation = "lighter";
      for (const w of this.hazardWaves) {
        const sx = M.isoX(w.x, w.y), sy = M.isoY(w.x, w.y, 0);
        const k = 1 - w.r / w.max;
        g.strokeStyle = M.rgba(w.color, 0.85 * k + 0.15);
        g.lineWidth = w.width;
        g.beginPath();
        g.ellipse(sx, sy, w.r, w.r * 0.5, 0, 0, TAU);
        g.stroke();
        g.strokeStyle = M.rgba("#ffffff", 0.6 * k);
        g.lineWidth = 3;
        g.stroke();
      }
      g.globalCompositeOperation = "source-over";
    },

    renderNovas(g) {
      g.globalCompositeOperation = "lighter";
      for (const n of this.novas) {
        const sx = M.isoX(n.x, n.y), sy = M.isoY(n.x, n.y, 0);
        const k = 1 - n.r / n.max;
        g.save();
        g.translate(sx, sy);
        g.scale(1, 0.5);
        const gr = g.createRadialGradient(0, 0, n.r * 0.6, 0, 0, n.r);
        gr.addColorStop(0, "rgba(180,80,255,0)");
        gr.addColorStop(0.85, M.rgba("#c45cff", 0.35 * k + 0.05));
        gr.addColorStop(1, M.rgba("#ffffff", 0.7 * k));
        g.fillStyle = gr;
        g.beginPath();
        g.arc(0, 0, n.r, 0, TAU);
        g.fill();
        g.restore();
      }
      g.globalCompositeOperation = "source-over";
    },
  };

  M.Game = G;
})(window.MVM);
