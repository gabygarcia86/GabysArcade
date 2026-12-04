/*
 * The ten stage bosses. Each boss has a movement style and a list of attacks per phase.
 * Phases change at 66% and 33% health: the boss roars, knocks you back, calls in help
 * and gets faster. Attacks are built from shared patterns (sprays, rings, spirals,
 * slams, charges, strikes, mortars, missiles, sweeping beams, firewalls, summons).
 */
(function (M) {
  "use strict";
  const TAU = M.TAU;
  const C = M.Collision;

  const DEFS = {
    titan: { name: "TITAN ENFORCER", sub: "Riot suppression mech", r: 46, hp: 1, speed: 72, move: "walk", range: 230, color: "#ff3b30" },
    colossus: { name: "IRON COLOSSUS", sub: "Foundry war-walker", r: 56, hp: 1.15, speed: 52, move: "walk", range: 190, color: "#ff7a1a" },
    sandstorm: { name: "SANDSTORM DEVASTATOR", sub: "Burrowing siege scorpion", r: 52, hp: 1.1, speed: 110, move: "walk", range: 230, color: "#ffd23a" },
    cryo: { name: "CRYO TITAN", sub: "Glacial assault frame", r: 48, hp: 1.15, speed: 70, move: "walk", range: 250, color: "#3ad8ff" },
    omega: { name: "PROJECT OMEGA", sub: "Failed bio-mechanical experiment", r: 44, hp: 1.1, speed: 90, move: "hover", range: 270, color: "#5aff7a", flying: true },
    neon: { name: "NEON OVERLORD", sub: "Holographic city tyrant", r: 50, hp: 1.15, speed: 110, move: "hover", range: 300, color: "#ff2ad4", flying: true },
    reaper: { name: "SCRAP REAPER", sub: "Harvester of fallen machines", r: 46, hp: 1.2, speed: 95, move: "walk", range: 150, color: "#ffe03a" },
    warmachine: { name: "WAR MACHINE", sub: "Mobile fortress", r: 62, hp: 1.35, speed: 46, move: "walk", range: 320, color: "#ff2a1a" },
    neural: { name: "NEURAL DESTROYER", sub: "The AI's thinking weapon", r: 52, hp: 1.3, speed: 80, move: "hover", range: 320, color: "#3ae0ff", flying: true },
    architect: { name: "THE ARCHITECT", sub: "Creator of the machine uprising", r: 56, hp: 1.6, speed: 85, move: "hover", range: 300, color: "#c060ff", flying: true },
  };
  M.BOSSES = DEFS;
  M.BOSS_ORDER = Object.keys(DEFS);

  function create(G, kind, x, y) {
    const def = DEFS[kind];
    const L = G.level;
    const stageIdx = M.BOSS_ORDER.indexOf(kind);
    const hp = 2700 * M.hpMul(L) * def.hp * (1 + 0.04 * stageIdx);
    const b = M.Enemies.create(G, "elite", x, y, { instant: true });
    Object.assign(b, {
      boss: true, kind, bdef: def, name: def.name, type: "boss", r: def.r, hp, maxHp: hp, armor: 0.15,
      dmg: 13 * M.dmgMul(L), contact: 22 * M.dmgMul(L), speed: def.speed * M.spdMul(L), flying: !!def.flying, flyer: !!def.flying,
      phase: 1, attack: null, next: 2, lastAttack: null, scale: 1.3, score: 5000 + 2500 * stageIdx, xp: 300,
      spawning: 2.2, intro: true, spin: 0, cdMul: 1, z: def.flying ? 0 : 0, dying: 0, blocksFrom: null,
    });
    if (G.mode === "endless") b.cdMul = Math.max(0.6, 1 - (G.level - 10) * 0.004);
    return b;
  }

  /* ---------- attack patterns ---------- */
  const fire = (G, b, ang, o) => {
    M.Projectiles.fireEnemy(Object.assign({
      x: b.x + Math.cos(ang) * (b.r * 0.8), y: b.y + Math.sin(ang) * (b.r * 0.8), z: o.z || (b.flying ? 60 : 50), ang,
      speed: 260, dmg: b.dmg, size: 7, kind: "eBig", color: b.bdef.color, life: 4, boss: true,
    }, o));
  };
  const P = {
    spray: (o) => ({
      dur: o.shots * o.interval + 0.4, init(G, b) { this.n = 0; this.t = 0.3; M.Audio.play("bossCharge"); },
      update(G, b, dt) {
        this.t -= dt;
        if (this.t <= 0 && this.n < o.shots) {
          this.t = o.interval;
          this.n++;
          const base = Math.atan2(G.player.y - b.y, G.player.x - b.x) + (o.sweep ? Math.sin(this.n * 0.6) * o.sweep : 0);
          for (let i = 0; i < o.count; i++) {
            const a = base + (o.count > 1 ? (i / (o.count - 1) - 0.5) * o.spread : 0);
            fire(G, b, a, { speed: o.speed, size: o.size || 6, kind: o.kind || "eBig", color: o.color || b.bdef.color, slow: o.slow || 0, dmg: b.dmg * (o.dmg || 1) });
          }
          b.muzzle = 1;
          M.Audio.play(o.sfx || "enemyShot");
        }
      },
    }),
    ring: (o) => ({
      dur: o.waves * o.interval + 0.5, init() { this.n = 0; this.t = 0.4; },
      update(G, b, dt) {
        this.t -= dt;
        if (this.t <= 0 && this.n < o.waves) {
          this.t = o.interval;
          const off = this.n * (o.twist || 0.13) + Math.random() * 0.1;
          this.n++;
          for (let i = 0; i < o.count; i++) fire(G, b, off + (i / o.count) * TAU, { speed: o.speed, size: o.size || 7, kind: o.kind || "eBig", color: o.color || b.bdef.color, slow: o.slow || 0 });
          M.Effects.wave(b.x, b.y, b.r, b.r + 40, 0.3, o.color || b.bdef.color, 4);
          M.Audio.play("enemyShot");
        }
      },
    }),
    spiral: (o) => ({
      dur: o.dur, init() { this.a = Math.random() * TAU; this.t = 0; },
      update(G, b, dt) {
        this.t -= dt;
        this.a += dt * o.turn;
        if (this.t <= 0) {
          this.t = 1 / o.rate;
          for (let k = 0; k < o.arms; k++) fire(G, b, this.a + (k / o.arms) * TAU, { speed: o.speed, size: o.size || 5.5, kind: o.kind || "orb", color: o.color || b.bdef.color, slow: o.slow || 0, dmg: b.dmg * 0.8 });
          if (Math.random() < 0.3) M.Audio.play("enemyShot");
        }
      },
    }),
    slam: (o) => ({
      dur: 0.9 + (o.waves || 1) * 0.35 + 0.3, init(G, b) {
        this.fired = 0; this.t = 0.9;
        this.mark = M.Effects.mark("circle", { x: b.x, y: b.y, r: b.r + 30, dur: 0.9, color: "#ff3a1a" });
        M.Audio.play("bossCharge");
        b.slamming = true;
      },
      update(G, b, dt) {
        this.t -= dt;
        if (this.t <= 0 && this.fired < (o.waves || 1)) {
          this.fired++;
          this.t = 0.35;
          G.hazardWaves.push({ x: b.x, y: b.y, r: b.r, max: o.radius || 420, speed: o.speed || 380, dmg: b.dmg * 1.6, width: 18, hit: false, color: o.color || "#ffb03a" });
          M.Effects.shake(0.5);
          M.Audio.play("slam");
          M.Particles.debris(b.x, b.y, 0, 14, ["#5a5a5a", "#3a3a3a", "#7a6a5a"], 300);
          M.Particles.smoke(b.x, b.y, 4, 10, 26, "#4a4440", 1.2);
          if (o.ring) for (let i = 0; i < o.ring; i++) fire(G, b, (i / o.ring) * TAU, { speed: 220, size: 6 });
        }
      },
      end(G, b) { b.slamming = false; },
    }),
    charge: (o) => ({
      dur: 0.8 + o.dur + 0.4, init(G, b) {
        this.t = 0;
        this.ang = Math.atan2(G.player.y - b.y, G.player.x - b.x);
        const len = Math.min(C.rayLength(G.arena, b.x, b.y, this.ang, 900), o.speed * o.dur);
        M.Effects.mark("line", { x: b.x, y: b.y, x1: b.x + Math.cos(this.ang) * len, y1: b.y + Math.sin(this.ang) * len, w: b.r * 2, dur: 0.8, color: "#ff3a1a" });
        M.Audio.play("bossRoar");
        b.shieldUp = !!o.shield;
        this.hit = false;
      },
      update(G, b, dt) {
        this.t += dt;
        b.faceTarget = this.ang;
        if (this.t < 0.8) { b.dvx = b.dvy = 0; return; }
        if (this.t < 0.8 + o.dur) {
          b.dvx = Math.cos(this.ang) * o.speed;
          b.dvy = Math.sin(this.ang) * o.speed;
          b.charging = true;
          if (Math.random() < 0.5) M.Particles.smoke(b.x, b.y, 4, 1, 14, "#5a5048", 0.6);
          if (!this.hit && M.dist(b.x, b.y, G.player.x, G.player.y) < b.r + G.player.r + 6) {
            this.hit = true;
            G.hurtPlayer(b.dmg * 2, "contact", { boss: true, x: b.x, y: b.y });
            G.player.vx += Math.cos(this.ang) * 600;
            G.player.vy += Math.sin(this.ang) * 600;
          }
          if (o.trail && Math.random() < dt * 20) fire(G, b, this.ang + Math.PI / 2 * (Math.random() < 0.5 ? 1 : -1), { speed: 120, size: 5, kind: "orb" });
        } else { b.dvx = b.dvy = 0; b.charging = false; }
      },
      end(G, b) { b.shieldUp = false; b.charging = false; },
    }),
    summon: (o) => ({
      dur: 1.2, init(G, b) {
        M.Audio.play("bossRoar");
        const n = o.count + Math.floor(G.level / 25);
        for (let i = 0; i < n; i++) {
          const type = o.types[i % o.types.length];
          const a = (i / n) * TAU;
          let x = b.x + Math.cos(a) * (b.r + 70), y = b.y + Math.sin(a) * (b.r + 70);
          if (C.solidAt(G.arena, x, y)) { x = b.x; y = b.y; }
          if (G.enemies.length < G.maxAlive + 10) G.spawnEnemy(type, x, y, { summoned: true, hpMul: o.hpMul || 1 });
        }
        M.Effects.wave(b.x, b.y, b.r, b.r + 120, 0.5, b.bdef.color, 6);
      },
      update(G, b) { b.dvx = b.dvy = 0; },
    }),
    strikes: (o) => ({
      dur: o.waves * o.interval + o.delay + 0.3, init() { this.n = 0; this.t = 0; },
      update(G, b, dt) {
        this.t -= dt;
        if (this.t <= 0 && this.n < o.waves) {
          this.t = o.interval;
          this.n++;
          for (let i = 0; i < o.count; i++) {
            const p = G.player;
            const near = i === 0;
            const x = p.x + (near ? p.vx * 0.5 : (Math.random() - 0.5) * o.spread), y = p.y + (near ? p.vy * 0.5 : (Math.random() - 0.5) * o.spread);
            G.strike(x, y, o.radius, b.dmg * 1.5, o.delay, o.style || "explosion", o.color || b.bdef.color, true);
          }
        }
      },
    }),
    mortar: (o) => ({
      dur: o.count * o.interval + 1.3, init() { this.n = 0; this.t = 0.2; },
      update(G, b, dt) {
        this.t -= dt;
        if (this.t <= 0 && this.n < o.count) {
          this.t = o.interval;
          this.n++;
          const p = G.player;
          const tx = p.x + (Math.random() - 0.5) * (this.n === 1 ? 0 : 220), ty = p.y + (Math.random() - 0.5) * (this.n === 1 ? 0 : 220);
          const fl = 1.1;
          M.Projectiles.fireEnemy({ x: b.x, y: b.y, z: 80, ang: 0, speed: 0, kind: o.kind || "eShell", lob: true, tx, ty, flight: fl, dmg: b.dmg * 1.3, explode: o.radius || 80, size: 8, color: o.color || "#ff8a3a", boss: true });
          M.Effects.mark("circle", { x: tx, y: ty, r: o.radius || 80, dur: fl, color: o.color || "#ff5a2a" });
          if (o.fire) G.schedule(fl, () => G.addZone(tx, ty, (o.radius || 80) * 0.7, 4, b.dmg * 0.8, "slag", true));
          M.Audio.play("grenade");
        }
      },
    }),
    missiles: (o) => ({
      dur: o.count * 0.12 + 0.8, init() { this.n = 0; this.t = 0.4; M.Audio.play("warning"); },
      update(G, b, dt) {
        this.t -= dt;
        if (this.t <= 0 && this.n < o.count) {
          this.t = 0.12;
          this.n++;
          const a = Math.atan2(G.player.y - b.y, G.player.x - b.x) + (Math.random() - 0.5) * 2.4;
          fire(G, b, a, { kind: "eRocket", speed: 160, accel: 220, homing: o.homing || 1.6, explode: 55, size: 5, color: "#ff5a3a", life: 4, z: 70 });
          M.Audio.play("missile");
        }
      },
    }),
    beams: (o) => ({
      dur: 1 + o.dur, init(G, b) {
        this.t = 0;
        this.base = Math.atan2(G.player.y - b.y, G.player.x - b.x) + (o.offset || 0.5);
        this.marks = [];
        for (let i = 0; i < o.count; i++) {
          const a = this.base + (i / o.count) * TAU;
          this.marks.push(M.Effects.mark("line", { x: b.x, y: b.y, x1: b.x + Math.cos(a) * o.len, y1: b.y + Math.sin(a) * o.len, w: 16, dur: 1, color: o.color || b.bdef.color }));
        }
        M.Audio.play("bossCharge");
      },
      update(G, b, dt) {
        this.t += dt;
        b.dvx *= 0.9; b.dvy *= 0.9;
        b.beams = null;
        if (this.t < 1) return;
        const ang = this.base + (this.t - 1) * o.turn * (o.dir || 1);
        b.beams = [];
        for (let i = 0; i < o.count; i++) {
          const a = ang + (i / o.count) * TAU;
          const len = C.rayLength(G.arena, b.x, b.y, a, o.len);
          const x1 = b.x + Math.cos(a) * len, y1 = b.y + Math.sin(a) * len;
          b.beams.push({ x0: b.x, y0: b.y, x1, y1, color: o.color || b.bdef.color, width: 12 });
          const p = G.player;
          if (C.segDist2(p.x, p.y, b.x, b.y, x1, y1) < (p.r + 10) * (p.r + 10)) G.hurtPlayer(b.dmg * 2.2 * dt * 2, "projectile", { beam: true, boss: true, slow: o.slow || 0, x: p.x, y: p.y });
        }
        if (Math.random() < 0.2) M.Audio.play("particle");
      },
      end(G, b) { b.beams = null; },
    }),
    firewall: (o) => ({
      dur: 1.4 + 0.6, init(G, b) {
        const A = G.arena, T = M.TILE;
        const p = G.player;
        this.lines = [];
        for (let i = 0; i < o.count; i++) {
          const horiz = i % 2 === 0;
          const off = (i < 2 ? 0 : (Math.random() - 0.5) * 300);
          const l = horiz
            ? { x: T, y: p.y + off, x1: (A.w - 1) * T, y1: p.y + off }
            : { x: p.x + off, y: T, x1: p.x + off, y1: (A.h - 1) * T };
          this.lines.push(l);
          M.Effects.mark("line", Object.assign({ w: 34, dur: 1.4, color: o.color || b.bdef.color }, l));
        }
        this.t = 0;
        this.done = false;
        M.Audio.play("warning");
      },
      update(G, b, dt) {
        this.t += dt;
        if (this.t >= 1.4 && !this.done) {
          this.done = true;
          const p = G.player;
          for (const l of this.lines) {
            M.Effects.beam(l.x, l.y, l.x1, l.y1, 8, o.color || b.bdef.color, 14, 0.45);
            if (C.segDist2(p.x, p.y, l.x, l.y, l.x1, l.y1) < (17 + p.r) * (17 + p.r)) G.hurtPlayer(b.dmg * 2.2, "projectile", { boss: true, x: p.x, y: p.y });
          }
          M.Effects.shake(0.25);
          M.Audio.play("rail");
        }
      },
    }),
    teleport: (o = {}) => ({
      dur: 1.3, init(G, b) { this.t = 0; this.jumped = false; M.Audio.play("warp"); },
      update(G, b, dt) {
        this.t += dt;
        b.dvx = b.dvy = 0;
        b.teleport = this.t < 0.5 ? this.t / 0.5 : this.t < 0.8 ? 1 : Math.max(0, 1 - (this.t - 0.8) / 0.4);
        if (this.t >= 0.5 && !this.jumped) {
          this.jumped = true;
          const p = G.player;
          for (let k = 0; k < 20; k++) {
            const a = Math.random() * TAU, d = 220 + Math.random() * 120;
            const x = p.x + Math.cos(a) * d, y = p.y + Math.sin(a) * d;
            if (x < 2 * M.TILE || y < 2 * M.TILE || x > (G.arena.w - 2) * M.TILE || y > (G.arena.h - 2) * M.TILE) continue;
            if (!b.flying && C.solidAt(G.arena, x, y)) continue;
            b.x = x; b.y = y;
            break;
          }
          if (o.ring) for (let i = 0; i < o.ring; i++) fire(G, b, (i / o.ring) * TAU, { speed: 200, size: 6 });
          M.Effects.wave(b.x, b.y, 10, b.r * 2.5, 0.4, b.bdef.color, 6);
        }
      },
      end(G, b) { b.teleport = 0; },
    }),
    burrow: () => ({
      dur: 3.6, init(G, b) { this.t = 0; this.stage = 0; M.Audio.play("slam"); },
      update(G, b, dt) {
        this.t += dt;
        const p = G.player;
        if (this.t < 0.6) { b.burrow = this.t / 0.6; b.dvx = b.dvy = 0; if (Math.random() < 0.5) M.Particles.smoke(b.x, b.y, 2, 2, 20, "#c2a271", 0.8); return; }
        if (this.t < 2.4) {
          b.burrow = 1;
          b.burrowed = true;
          const a = Math.atan2(p.y - b.y, p.x - b.x);
          b.dvx = Math.cos(a) * 260; b.dvy = Math.sin(a) * 260;
          if (Math.random() < 0.7) M.Particles.debris(b.x, b.y, 0, 1, ["#c2a271", "#a8845a"], 80);
          if (!this.mark && this.t > 1.6) this.mark = M.Effects.mark("circle", { x: p.x, y: p.y, r: 110, dur: 0.8, color: "#ffb03a" });
          if (this.mark) { b.x = M.lerp(b.x, this.mark.x, dt * 6); b.y = M.lerp(b.y, this.mark.y, dt * 6); b.dvx = b.dvy = 0; }
          return;
        }
        if (this.stage === 0) {
          this.stage = 1;
          b.burrowed = false;
          M.Effects.shake(0.6);
          M.Audio.play("explosion", 1.4);
          M.Particles.debris(b.x, b.y, 0, 24, ["#c2a271", "#a8845a", "#6a5a40"], 360);
          M.Particles.smoke(b.x, b.y, 4, 14, 30, "#b89767", 1.6);
          if (M.dist(b.x, b.y, p.x, p.y) < 110 + p.r) G.hurtPlayer(b.dmg * 2.4, "explosive", { boss: true, x: b.x, y: b.y });
          for (let i = 0; i < 14; i++) fire(G, b, (i / 14) * TAU, { speed: 230, size: 6, color: "#ffd23a" });
        }
        b.burrow = Math.max(0, 1 - (this.t - 2.4) / 0.4);
        b.dvx = b.dvy = 0;
      },
      end(G, b) { b.burrow = 0; b.burrowed = false; },
    }),
    pull: (o) => ({
      dur: o.dur, init(G, b) { this.t = 0; M.Audio.play("bossCharge"); },
      update(G, b, dt) {
        this.t += dt;
        b.dvx = b.dvy = 0;
        const p = G.player;
        const a = Math.atan2(b.y - p.y, b.x - p.x);
        p.vx += Math.cos(a) * o.force * dt;
        p.vy += Math.sin(a) * o.force * dt;
        if (Math.random() < dt * 30) {
          const r = 260 + Math.random() * 100, aa = Math.random() * TAU;
          M.Particles.glowDot(b.x + Math.cos(aa) * r, b.y + Math.sin(aa) * r, 10, b.bdef.color, 4, 0.5, -Math.cos(aa) * r * 2, -Math.sin(aa) * r * 2, 0);
        }
        this.r = (this.r || 0) - dt;
        if (this.r <= 0) {
          this.r = 0.5;
          const base = Math.random() * TAU;
          for (let i = 0; i < 10; i++) fire(G, b, base + (i / 10) * TAU, { speed: 180, size: 6 });
        }
      },
    }),
    sweep: () => ({
      dur: 1.1, init(G, b) {
        this.t = 0;
        this.ang = Math.atan2(G.player.y - b.y, G.player.x - b.x);
        M.Effects.mark("circle", { x: b.x + Math.cos(this.ang) * 70, y: b.y + Math.sin(this.ang) * 70, r: 120, dur: 0.55, color: "#ffe03a" });
        b.state = "sweep";
        b.stateT = 0;
        this.done = false;
      },
      update(G, b, dt) {
        this.t += dt;
        b.stateT = Math.max(0, this.t - 0.5);
        b.faceTarget = this.ang;
        b.dvx = b.dvy = 0;
        if (this.t > 0.55 && !this.done) {
          this.done = true;
          const p = G.player;
          const cx = b.x + Math.cos(this.ang) * 70, cy = b.y + Math.sin(this.ang) * 70;
          if (M.dist(cx, cy, p.x, p.y) < 120 + p.r) G.hurtPlayer(b.dmg * 2.6, "contact", { boss: true, x: cx, y: cy });
          for (let i = -4; i <= 4; i++) fire(G, b, this.ang + i * 0.17, { speed: 300, size: 6, color: "#ffe03a" });
          M.Effects.wave(cx, cy, 20, 120, 0.3, "#ffe03a", 8);
          M.Audio.play("slam");
        }
      },
      end(G, b) { b.state = ""; },
    }),
  };

  // Attack list per boss and phase.
  const PLAN = {
    titan: [
      [P.spray({ shots: 10, interval: 0.11, count: 3, spread: 0.3, speed: 360, size: 5, kind: "orb", sweep: 0.6, sfx: "hmg" }), P.charge({ speed: 520, dur: 0.7, shield: true }), P.slam({ radius: 380 })],
      [P.summon({ types: ["security", "security", "assault"], count: 3 }), P.ring({ count: 18, waves: 3, interval: 0.4, speed: 230 })],
      [P.spray({ shots: 18, interval: 0.07, count: 5, spread: 0.6, speed: 380, size: 5, kind: "orb", sweep: 1, sfx: "hmg" }), P.slam({ radius: 460, waves: 2 })],
    ],
    colossus: [
      [P.mortar({ count: 5, interval: 0.35, radius: 80, fire: true, kind: "eBig", color: "#ff7a1a" }), P.slam({ radius: 420, waves: 2 }), P.spiral({ arms: 3, speed: 200, dur: 3, rate: 8, turn: 1.4, kind: "eBig", color: "#ff8a2a" })],
      [P.summon({ types: ["heavy", "exploder"], count: 2 }), P.ring({ count: 16, waves: 3, interval: 0.5, speed: 200, color: "#ff8a2a" })],
      [P.strikes({ waves: 4, interval: 0.5, count: 3, spread: 320, radius: 70, delay: 0.9, style: "vent", color: "#ffd0a0" }), P.mortar({ count: 9, interval: 0.2, radius: 80, fire: true })],
    ],
    sandstorm: [
      [P.burrow(), P.spray({ shots: 3, interval: 0.4, count: 1, spread: 0, speed: 720, size: 6, kind: "eLaser", sfx: "sniper" }), P.charge({ speed: 600, dur: 0.6 })],
      [P.spiral({ arms: 4, speed: 210, dur: 3.2, rate: 7, turn: 1.6, color: "#ffd23a" }), P.burrow()],
      [P.summon({ types: ["spider", "spider", "sniper"], count: 3 }), P.spray({ shots: 6, interval: 0.25, count: 3, spread: 0.25, speed: 680, size: 6, kind: "eLaser", sfx: "sniper" })],
    ],
    cryo: [
      [P.spray({ shots: 4, interval: 0.4, count: 7, spread: 0.9, speed: 300, size: 6, kind: "eFrost", color: "#9ae8ff", slow: 0.35 }), P.beams({ count: 1, dur: 2.5, turn: 0.7, len: 700, color: "#7ae8ff", slow: 0.4 }), P.strikes({ waves: 3, interval: 0.5, count: 4, spread: 360, radius: 60, delay: 1, style: "icicle", color: "#bff4ff" })],
      [P.ring({ count: 20, waves: 4, interval: 0.45, speed: 200, kind: "eFrost", color: "#9ae8ff", slow: 0.35 }), P.slam({ radius: 420, color: "#9ae8ff" })],
      [P.summon({ types: ["hunter", "hunter", "shield"], count: 3 }), P.beams({ count: 3, dur: 3, turn: 0.6, len: 650, color: "#7ae8ff", slow: 0.4 })],
    ],
    omega: [
      [P.teleport({ ring: 12 }), P.spray({ shots: 5, interval: 0.3, count: 5, spread: 0.7, speed: 260, size: 7, kind: "eToxic", color: "#7aff3a" }), P.beams({ count: 3, dur: 2.6, turn: 0.8, len: 600, color: "#5aff7a" })],
      [P.summon({ types: ["exploder", "spider", "exploder"], count: 3 }), P.strikes({ waves: 3, interval: 0.6, count: 3, spread: 300, radius: 70, delay: 1, style: "toxic", color: "#7aff3a" })],
      [P.spiral({ arms: 5, speed: 190, dur: 3.5, rate: 6, turn: -1.3, kind: "eToxic", color: "#7aff3a" }), P.teleport({ ring: 20 })],
    ],
    neon: [
      [P.spiral({ arms: 4, speed: 220, dur: 3.5, rate: 9, turn: 2, kind: "orb", color: "#ff2ad4" }), P.summon({ types: ["swarm", "swarm", "swarm", "swarm", "swarm", "swarm"], count: 6 }), P.firewall({ count: 2, color: "#2af0ff" })],
      [P.summon({ types: ["elite"], count: 2, hpMul: 0.35 }), P.ring({ count: 24, waves: 3, interval: 0.35, speed: 240, color: "#2af0ff", twist: 0.2 })],
      [P.beams({ count: 4, dur: 3, turn: 0.9, len: 650, color: "#ff2ad4" }), P.firewall({ count: 4, color: "#ff2ad4" })],
    ],
    reaper: [
      [P.sweep(), P.pull({ dur: 2.5, force: 520 }), P.strikes({ waves: 3, interval: 0.5, count: 5, spread: 380, radius: 55, delay: 0.9, style: "scrap", color: "#ffb03a" })],
      [P.summon({ types: ["security", "heavy", "spider"], count: 3 }), P.sweep(), P.charge({ speed: 560, dur: 0.6, trail: true })],
      [P.spiral({ arms: 3, speed: 230, dur: 3, rate: 9, turn: 1.8, color: "#ffe03a" }), P.sweep()],
    ],
    warmachine: [
      [P.spray({ shots: 3, interval: 0.5, count: 2, spread: 0.12, speed: 520, size: 9, kind: "eBig", color: "#ffb03a", dmg: 1.4, sfx: "rocket" }), P.missiles({ count: 8, homing: 1.6 }), P.mortar({ count: 6, interval: 0.25, radius: 85 })],
      [P.summon({ types: ["turret", "turret", "rocket"], count: 3 }), P.spray({ shots: 16, interval: 0.07, count: 2, spread: 0.3, speed: 400, size: 4.5, kind: "orb", sweep: 0.9, sfx: "hmg" })],
      [P.missiles({ count: 14, homing: 2 }), P.ring({ count: 22, waves: 3, interval: 0.4, speed: 250 })],
    ],
    neural: [
      [P.beams({ count: 4, dur: 3, turn: 0.7, len: 650, color: "#3ae0ff" }), P.spiral({ arms: 6, speed: 200, dur: 3, rate: 6, turn: 1.1, color: "#3ae0ff" }), P.teleport({ ring: 16 })],
      [P.firewall({ count: 4, color: "#3ae0ff" }), P.ring({ count: 26, waves: 3, interval: 0.4, speed: 220, color: "#ffffff" })],
      [P.summon({ types: ["elite", "laser", "laser"], count: 3 }), P.beams({ count: 6, dur: 3.2, turn: -0.6, len: 650, color: "#ff3a3a" })],
    ],
    architect: [
      [P.ring({ count: 24, waves: 4, interval: 0.45, speed: 220, color: "#c060ff", twist: 0.2 }), P.beams({ count: 2, dur: 3, turn: 0.9, len: 700, color: "#ffd23a" }), P.strikes({ waves: 3, interval: 0.5, count: 4, spread: 380, radius: 75, delay: 1, style: "orbital", color: "#c060ff" })],
      [P.summon({ types: ["elite", "elite", "tank"], count: 3 }), P.spiral({ arms: 6, speed: 220, dur: 3.5, rate: 8, turn: 1.5, color: "#ffd23a" }), P.firewall({ count: 4, color: "#c060ff" }), P.charge({ speed: 600, dur: 0.6, trail: true })],
      [P.beams({ count: 6, dur: 3.5, turn: 1, len: 700, color: "#ff3af0" }), P.strikes({ waves: 5, interval: 0.35, count: 5, spread: 420, radius: 80, delay: 0.85, style: "orbital", color: "#ff3af0" }), P.ring({ count: 32, waves: 5, interval: 0.3, speed: 260, color: "#ff3af0", twist: 0.15 })],
    ],
  };

  function attacksFor(b) {
    const plan = PLAN[b.kind];
    const list = [];
    for (let i = 0; i < b.phase; i++) list.push(...plan[i]);
    return list;
  }

  function update(G, b, dt) {
    const p = G.player;
    b.flash = Math.max(0, b.flash - dt * 7);
    b.recoil = Math.max(0, b.recoil - dt * 6);
    b.muzzle = Math.max(0, b.muzzle - dt * 8);
    b.spin += dt * (b.attack ? 30 : 4);
    if (b.dying > 0) return;
    // status effects still tick on bosses (they resist freeze and stun)
    const s = b.status;
    if (s.burn > 0) { s.burn -= dt; G.damageEnemy(b, s.burnDps * dt, { src: "status", proc: false, quiet: true, x: b.x, y: b.y }); }
    if (s.poison > 0) { s.poison -= dt; G.damageEnemy(b, s.poisonDps * s.poisonStacks * dt, { src: "status", proc: false, quiet: true, x: b.x, y: b.y }); } else s.poisonStacks = 0;
    s.slow = Math.max(0, s.slow - dt);
    s.chill = Math.max(0, s.chill - dt * 0.5);
    if (b.spawning > 0) {
      b.spawning -= dt;
      b.face = Math.atan2(p.y - b.y, p.x - b.x);
      return;
    }
    if (b.roar > 0) {
      b.roar -= dt;
      b.dvx = b.dvy = 0;
      return;
    }
    // phase changes
    const frac = b.hp / b.maxHp;
    const want = frac < 0.33 ? 3 : frac < 0.66 ? 2 : 1;
    if (want > b.phase) {
      b.phase = want;
      b.roar = 1.4;
      b.cdMul *= 0.82;
      if (b.attack && b.attack.end) b.attack.end(G, b);
      b.attack = null;
      b.beams = null;
      b.next = 1.6;
      M.Audio.play("bossRoar");
      M.Effects.shake(0.7);
      M.Effects.flash(b.bdef.color, 0.35);
      G.hazardWaves.push({ x: b.x, y: b.y, r: b.r, max: 300, speed: 500, dmg: b.dmg, width: 20, hit: false, color: b.bdef.color, push: 700 });
      G.toast(`${b.name}`, b.phase === 3 ? "FINAL PHASE: the machine is enraged!" : "PHASE 2: the machine adapts!", b.bdef.color);
      if (b.kind === "neural") b.nodes = b.phase === 3 ? 7 : 6;
      return;
    }
    const dx = p.x - b.x, dy = p.y - b.y, d = Math.hypot(dx, dy), toP = Math.atan2(dy, dx);
    b.faceTarget = null;
    // attacking
    if (b.attack) {
      b.attack.t += dt;
      b.attack.update(G, b, dt);
      if (b.attack.t >= b.attack.dur) {
        if (b.attack.end) b.attack.end(G, b);
        b.attack = null;
        b.next = (1.4 + Math.random() * 0.8) * b.cdMul;
      }
    } else {
      // movement between attacks
      const def = b.bdef;
      if (def.move === "hover") {
        const ang = toP + Math.PI / 2 * b.orbitDir + (d > def.range ? -0.6 * b.orbitDir : d < def.range - 80 ? 0.6 * b.orbitDir : 0);
        b.dvx = Math.cos(ang) * b.speed;
        b.dvy = Math.sin(ang) * b.speed;
        if (Math.random() < dt * 0.2) b.orbitDir *= -1;
      } else {
        if (d > def.range) {
          let ang = toP;
          if (!C.lineClear(G.arena, b.x, b.y, p.x, p.y)) { const f = G.flowDir(b.x, b.y); if (f) ang = Math.atan2(f.y, f.x); }
          b.dvx = Math.cos(ang) * b.speed;
          b.dvy = Math.sin(ang) * b.speed;
        } else if (d < def.range * 0.6) {
          b.dvx = -Math.cos(toP) * b.speed * 0.6;
          b.dvy = -Math.sin(toP) * b.speed * 0.6;
        } else {
          b.dvx = Math.cos(toP + Math.PI / 2 * b.orbitDir) * b.speed * 0.5;
          b.dvy = Math.sin(toP + Math.PI / 2 * b.orbitDir) * b.speed * 0.5;
        }
      }
      b.next -= dt;
      if (b.next <= 0 && !p.dead) {
        const list = attacksFor(b);
        let pick;
        do { pick = list[Math.floor(Math.random() * list.length)]; } while (list.length > 1 && pick === b.lastAttack);
        b.lastAttack = pick;
        b.attack = Object.create(pick);
        b.attack.t = 0;
        b.attack.init(G, b);
      }
    }
    // move
    let speedMul = s.slow > 0 ? 1 - s.slowAmt * 0.5 : 1;
    if (s.chill > 0) speedMul *= 1 - Math.min(0.3, s.chill * 0.5);
    const vx = b.dvx * speedMul + b.kx, vy = b.dvy * speedMul + b.ky;
    b.kx *= 0.85; b.ky *= 0.85;
    if (b.flying || b.burrowed) {
      b.x = M.clamp(b.x + vx * dt, M.TILE * 2, (G.arena.w - 2) * M.TILE);
      b.y = M.clamp(b.y + vy * dt, M.TILE * 2, (G.arena.h - 2) * M.TILE);
    } else C.move(G.arena, b, vx * dt, vy * dt);
    const sp = Math.hypot(b.dvx, b.dvy);
    b.moving = Math.min(1, sp / 60);
    if (sp > 5) b.moveAng = Math.atan2(b.dvy, b.dvx);
    b.walk += dt * sp * 0.035;
    b.face = M.turnTowards(b.face, b.faceTarget !== null ? b.faceTarget : toP, dt * 3);
    // contact
    b.contactCd = Math.max(0, b.contactCd - dt);
    if (!b.burrowed && b.contactCd <= 0 && d < b.r + p.r && !p.dead) {
      G.hurtPlayer(b.contact, "contact", { boss: true, x: b.x, y: b.y });
      b.contactCd = 0.8;
      p.vx += (dx / (d || 1)) * 400;
      p.vy += (dy / (d || 1)) * 400;
    }
    if (Math.random() < dt * 0.5 && !b.flying) M.Audio.play("servo");
    // damaged bosses smoke and spark
    if (b.phase >= 2 && Math.random() < dt * (b.phase === 3 ? 10 : 4)) {
      const ox = (Math.random() - 0.5) * b.r, oy = (Math.random() - 0.5) * b.r;
      M.Particles.smoke(b.x + ox, b.y + oy, 60 + Math.random() * 60, 1, 14, "#2a2a2a", 1.2);
      if (b.phase === 3) M.Particles.sparks(b.x + ox, b.y + oy, 70, 3, "#ffb03a", 200);
    }
  }

  M.Bosses = { create, update, DEFS };
})(window.MVM);
