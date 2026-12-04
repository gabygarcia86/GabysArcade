/*
 * Robot AI. Every robot type runs a small state machine (approach, orbit, strafe, aim,
 * charge, leap, protect, retreat, teleport...). Shared code handles warp-in, status
 * effects, knockback, separation, pathfinding along the arena's flow field and contact
 * damage.
 */
(function (M) {
  "use strict";
  const TAU = M.TAU;
  const C = M.Collision;

  function create(G, type, x, y, o = {}) {
    const def = M.ENEMIES[type];
    const L = G.level;
    const st = G.stage;
    const elite = !!o.elite;
    const mod = st.mod;
    let armor = def.armor;
    if (mod === "armored" && !def.flying) armor = Math.min(0.6, armor + 0.1);
    let speed = def.speed * M.spdMul(L) * (mod === "fast" ? 1.15 : 1);
    const hpMul = M.hpMul(L) * (elite ? 3.2 : 1) * (o.hpMul || 1);
    const e = {
      uid: G.nextUid++, type, def, x, y, z: def.flying || 0, r: def.r * (elite ? 1.2 : 1),
      hp: def.hp * hpMul, maxHp: def.hp * hpMul, armor, elite, scale: elite ? 1.25 : 1,
      dmg: def.dmg * M.dmgMul(L) * (elite ? 1.4 : 1), contact: def.contact * M.dmgMul(L) * (elite ? 1.4 : 1),
      speed: speed * (elite ? 1.05 : 1), flying: !!def.flying,
      vx: 0, vy: 0, kx: 0, ky: 0, face: Math.random() * TAU, moveAng: 0, walk: Math.random() * 10, moving: 0,
      state: "approach", stateT: 0, cd: 1 + Math.random() * 1.5, cd2: 3 + Math.random() * 4, flash: 0,
      spawning: o.instant ? 0 : 0.8, dead: false, dying: 0, seed: Math.random() * 100,
      status: { burn: 0, burnDps: 0, poison: 0, poisonStacks: 0, poisonDps: 0, slow: 0, slowAmt: 0, freeze: 0, stun: 0, chill: 0 },
      orbitDir: Math.random() < 0.5 ? 1 : -1, strafeDir: Math.random() < 0.5 ? 1 : -1,
      contactCd: 0, recoil: 0, muzzle: 0, charge: 0, attackT: 0, losT: 0, los: false,
      score: def.score * (elite ? 3 : 1), xp: def.xp * (elite ? 3 : 1),
      summoned: !!o.summoned, noDrop: !!o.noDrop, flyer: !!def.flying,
    };
    if (type === "turret") e.deploy = 0;
    if (type === "shield") {
      e.blocksFrom = (sx, sy) => {
        if (e.shieldDown > 0 || e.status.stun > 0 || e.status.freeze > 0) return false;
        const a = Math.atan2(sy - e.y, sx - e.x);
        return Math.abs(M.angleDiff(e.face, a)) < 1.15;
      };
      e.shieldDown = 0;
    }
    if (type === "rocket") e.ammo = 4;
    if (e.flying) e.zMin = 0;
    return e;
  }

  /* ---------- movement helpers ---------- */
  function desire(e, ang, frac) {
    e.dvx = Math.cos(ang) * e.speed * frac;
    e.dvy = Math.sin(ang) * e.speed * frac;
  }
  // Heads for the player, following the flow field around walls when there's no straight path.
  function chase(G, e, frac, offsetAng = 0) {
    const p = G.player;
    let ang = Math.atan2(p.y - e.y, p.x - e.x) + offsetAng;
    if (!e.flying && !e.los) {
      const f = G.flowDir(e.x, e.y);
      if (f) ang = Math.atan2(f.y, f.x);
    }
    desire(e, ang, frac);
  }
  function keepRange(G, e, near, far, frac, strafe) {
    const p = G.player;
    const d = M.dist(e.x, e.y, p.x, p.y);
    const toP = Math.atan2(p.y - e.y, p.x - e.x);
    if (!e.los && !e.flying) return chase(G, e, frac);
    let ang, f = frac;
    if (d < near) ang = toP + Math.PI + e.strafeDir * 0.5;
    else if (d > far) ang = toP + e.strafeDir * 0.35;
    else if (strafe) { ang = toP + e.strafeDir * Math.PI / 2; f *= 0.7; }
    else { e.dvx = e.dvy = 0; return; }
    desire(e, ang, f);
  }
  function shoot(G, e, ang, o = {}) {
    const mod = G.stage.mod;
    const fast = mod === "longrange" ? 1.25 : 1;
    M.Projectiles.fireEnemy({
      x: e.x + Math.cos(ang) * (e.r + 6), y: e.y + Math.sin(ang) * (e.r + 6), z: (e.z || 0) + (o.z || 22), ang,
      speed: (o.speed || 300) * fast, dmg: o.dmg || e.dmg, size: o.size || 5, kind: o.kind || (mod === "frost" ? "eFrost" : "orb"),
      color: o.color || (mod === "frost" ? "#7ae8ff" : G.stage.robot.eye), life: (o.life || 2.6) * (mod === "longrange" ? 1.3 : 1),
      explode: o.explode || 0, homing: o.homing || 0, slow: mod === "frost" ? 0.3 : 0, lob: o.lob, tx: o.tx, ty: o.ty, flight: o.flight, accel: o.accel,
    });
    e.muzzle = 1;
    e.recoil = 1;
    M.Audio.play(o.sfx || "enemyShot");
  }
  function lead(G, e, speed) {
    const p = G.player;
    const d = M.dist(e.x, e.y, p.x, p.y);
    const t = d / speed;
    return Math.atan2(p.y + p.vy * t * 0.6 - e.y, p.x + p.vx * t * 0.6 - e.x);
  }
  function blink(G, e, minD, maxD) {
    const p = G.player;
    for (let k = 0; k < 12; k++) {
      const a = Math.random() * TAU, d = minD + Math.random() * (maxD - minD);
      const x = p.x + Math.cos(a) * d, y = p.y + Math.sin(a) * d;
      if (!C.solidAt(G.arena, x, y) && !C.solidAt(G.arena, x + e.r, y) && !C.solidAt(G.arena, x - e.r, y) && !C.solidAt(G.arena, x, y + e.r) && !C.solidAt(G.arena, x, y - e.r)) {
        M.Particles.sparks(e.x, e.y, 20, 10, G.stage.robot.eye, 200);
        M.Effects.wave(e.x, e.y, 5, 40, 0.25, G.stage.robot.eye, 3);
        e.x = x;
        e.y = y;
        M.Effects.wave(x, y, 40, 5, 0.25, G.stage.robot.eye, 3);
        M.Particles.sparks(x, y, 20, 10, G.stage.robot.eye, 200);
        M.Audio.play("warp");
        return true;
      }
    }
    return false;
  }
  function setState(e, s, t = 0) {
    e.state = s;
    e.stateT = t;
  }

  /* ---------- AI per type ---------- */
  const AI = {
    scout(G, e, dt, d, toP) {
      e.cd -= dt;
      if (e.state === "dart") {
        if (e.stateT <= 0) setState(e, "orbit");
        desire(e, e.dartAng, 1.6);
      } else {
        const want = 210;
        const ang = toP + e.orbitDir * (d > want ? 1.1 : Math.PI / 2 + (d < want - 60 ? 0.6 : 0));
        desire(e, ang, 1);
        if (Math.random() < dt * 0.25) { setState(e, "dart", 0.6); e.dartAng = toP + e.orbitDir * (0.6 + Math.random()); e.orbitDir *= -1; }
      }
      if (e.cd <= 0 && d < 420 && e.los) {
        e.cd = 1.7 + Math.random();
        shoot(G, e, lead(G, e, 320), { speed: 320, size: 4 });
      }
    },
    security(G, e, dt, d, toP) {
      e.cd -= dt;
      e.cd2 -= dt;
      if (e.state === "windup") {
        e.dvx = e.dvy = 0;
        if (e.stateT <= 0) {
          if (d < e.r + G.player.r + 26) G.hurtPlayer(e.contact * 1.2, "contact", { x: e.x, y: e.y });
          M.Particles.sparks(e.x + Math.cos(toP) * 18, e.y + Math.sin(toP) * 18, 20, 6, "#7ad8ff", 160);
          setState(e, "chase");
          e.cd = 0.9;
        }
        return;
      }
      chase(G, e, 1, e.orbitDir * (d < 120 ? 0.5 : 0.1));
      if (d < e.r + G.player.r + 18 && e.cd <= 0) { setState(e, "windup", 0.35); e.attackT = 0.35; }
      if (e.cd2 <= 0 && d > 90 && d < 300 && e.los) {
        e.cd2 = 3 + Math.random() * 2;
        shoot(G, e, lead(G, e, 280), { speed: 280 });
      }
    },
    assault(G, e, dt, d, toP) {
      e.cd -= dt;
      e.stateT -= 0;
      if (e.hp < e.maxHp * 0.3 && !e.retreated) {
        e.retreated = true;
        setState(e, "retreat", 2.2);
      }
      if (e.state === "retreat") {
        desire(e, toP + Math.PI + e.strafeDir * 0.4, 1.1);
        if (e.stateT <= 0) setState(e, "fight");
      } else {
        keepRange(G, e, 170, 290, 1, true);
        if (Math.random() < dt * 0.5) e.strafeDir *= -1;
      }
      if (e.burstQ > 0) {
        e.burstT -= dt;
        if (e.burstT <= 0) {
          e.burstQ--;
          e.burstT = 0.11;
          shoot(G, e, toP + (Math.random() - 0.5) * 0.12, { speed: 360, size: 4, kind: G.stage.mod === "frost" ? "eFrost" : "eLaser" });
        }
      } else if (e.cd <= 0 && e.los && d < 450) {
        e.cd = 2 + Math.random() * 0.8;
        e.burstQ = 3;
        e.burstT = 0;
      }
    },
    heavy(G, e, dt, d, toP) {
      e.cd -= dt;
      if (e.state === "windup") {
        e.dvx = e.dvy = 0;
        e.charge = 1 - e.stateT / 0.55;
        if (e.stateT <= 0) {
          for (let i = -2; i <= 2; i++) shoot(G, e, toP + i * 0.16, { speed: 300, size: 5.5, dmg: e.dmg });
          M.Effects.shake(0.08);
          setState(e, "chase");
          e.cd = 2.4;
          e.charge = 0;
        }
        return;
      }
      chase(G, e, 1);
      if (e.cd <= 0 && d < 260 && e.los) setState(e, "windup", 0.55);
      if (Math.random() < dt * 0.6) M.Audio.play("servo");
    },
    sniper(G, e, dt, d, toP) {
      e.cd -= dt;
      e.cd2 -= dt;
      if (e.state === "aim") {
        e.dvx = e.dvy = 0;
        e.charge = 1 - e.stateT / 1.2;
        e.aimAng = M.turnTowards(e.aimAng, toP, dt * 1.3);
        e.face = e.aimAng;
        if (!e.mark) e.mark = M.Effects.mark("line", { x: e.x, y: e.y, x1: e.x, y1: e.y, w: 6, dur: 1.25, color: G.stage.robot.eye });
        const len = C.rayLength(G.arena, e.x, e.y, e.aimAng, 900);
        Object.assign(e.mark, { x: e.x, y: e.y, x1: e.x + Math.cos(e.aimAng) * len, y1: e.y + Math.sin(e.aimAng) * len });
        if (e.stateT <= 0) {
          shoot(G, e, e.aimAng, { speed: 900, size: 4.5, kind: "eLaser", dmg: e.dmg, life: 1.2, sfx: "enemyLaser" });
          e.mark.t = e.mark.dur;
          e.mark = null;
          setState(e, "move");
          e.cd = 2.6 + Math.random();
          e.charge = 0;
        }
        return;
      }
      if (d < 200 && e.cd2 <= 0) {
        e.cd2 = 5;
        if (blink(G, e, 360, 460)) return;
      }
      keepRange(G, e, 330, 470, 0.9, true);
      if (e.cd <= 0 && e.los && d < 700) {
        setState(e, "aim", 1.2);
        e.aimAng = toP;
        M.Audio.play("charge");
      }
    },
    rocket(G, e, dt, d, toP) {
      e.cd -= dt;
      const hurt = e.hp < e.maxHp * 0.4;
      if (e.state === "aim") {
        e.dvx = e.dvy = 0;
        e.charge = 1 - e.stateT / 0.6;
        if (e.stateT <= 0) {
          shoot(G, e, toP + (Math.random() - 0.5) * 0.2, { kind: "eRocket", speed: 200, accel: 160, size: 5, explode: 58, color: "#ff7a3a", homing: 0.8, life: 3, sfx: "missile", z: 34 });
          e.ammo = (e.ammo + 3) % 4;
          setState(e, "move");
          e.cd = 2.6 + Math.random();
          e.charge = 0;
        }
        return;
      }
      keepRange(G, e, hurt ? 360 : 250, hurt ? 520 : 400, hurt ? 1.15 : 0.9, true);
      if (e.cd <= 0 && e.los && d < 560) setState(e, "aim", 0.6);
    },
    swarm(G, e, dt, d, toP) {
      if (e.state === "bounce") {
        desire(e, toP + Math.PI + e.orbitDir * 0.8, 1);
        if (e.stateT <= 0) setState(e, "seek");
        return;
      }
      const wob = Math.sin(G.time * 5 + e.seed) * 0.6;
      desire(e, toP + wob, 1);
      if (d < e.r + G.player.r + 4) setState(e, "bounce", 0.5);
    },
    shield(G, e, dt, d, toP) {
      e.cd -= dt;
      e.shieldDown = Math.max(0, e.shieldDown - dt);
      // protect the nearest ally by standing between it and the player
      if (!e.ally || e.ally.dead || Math.random() < dt * 0.3) {
        e.ally = null;
        let best = 330 * 330;
        for (const o of G.enemies) {
          if (o === e || o.dead || o.type === "shield" || o.boss) continue;
          const dd = M.dist2(o.x, o.y, e.x, e.y);
          if (dd < best) { best = dd; e.ally = o; }
        }
      }
      if (e.ally) {
        const p = G.player;
        const a = Math.atan2(p.y - e.ally.y, p.x - e.ally.x);
        const tx = e.ally.x + Math.cos(a) * 55, ty = e.ally.y + Math.sin(a) * 55;
        const dd = M.dist(e.x, e.y, tx, ty);
        if (dd > 12) desire(e, Math.atan2(ty - e.y, tx - e.x), Math.min(1.2, dd / 60));
        else e.dvx = e.dvy = 0;
      } else {
        // Alone: march in behind the shield and bash.
        chase(G, e, 0.9);
      }
      e.faceTarget = toP;
      e.turnRate = 1.8; // slow enough to flank
      if (e.cd <= 0 && e.los && d < 400) {
        e.cd = 2.6 + Math.random();
        e.shieldDown = 0.9; // the shield drops while it fires
        shoot(G, e, toP, { speed: 260, size: 5 });
      }
    },
    hunter(G, e, dt, d, toP) {
      e.cd -= dt;
      if (e.state === "windup") {
        e.dvx = e.dvy = 0;
        e.faceTarget = e.chargeAng;
        if (e.stateT <= 0) { setState(e, "charge", 0.42); M.Audio.play("dodge"); }
        return;
      }
      if (e.state === "charge") {
        desire(e, e.chargeAng, 3.2);
        e.faceTarget = e.chargeAng;
        e.attackT = 0.1;
        if (d < e.r + G.player.r + 8 && !e.hitThisCharge) {
          e.hitThisCharge = true;
          G.hurtPlayer(e.dmg, "contact", { x: e.x, y: e.y });
        }
        if (Math.random() < 0.6) M.Particles.glowDot(e.x, e.y, 14, G.stage.robot.eye, 5, 0.25);
        if (e.stateT <= 0) { setState(e, "recover", 0.6); e.cd = 1.6 + Math.random(); }
        return;
      }
      if (e.state === "recover") {
        e.dvx *= 0.9; e.dvy *= 0.9;
        if (e.stateT <= 0) setState(e, "stalk");
        return;
      }
      const want = 170;
      if (e.los || e.flying) desire(e, toP + e.orbitDir * (d > want ? 0.7 : Math.PI / 2), 1);
      else chase(G, e, 1);
      if (e.cd <= 0 && e.los && d < 320) {
        setState(e, "windup", 0.5);
        e.chargeAng = lead(G, e, 500);
        e.hitThisCharge = false;
        const len = Math.min(C.rayLength(G.arena, e.x, e.y, e.chargeAng, 500), 3.2 * e.speed * 0.42 + 30);
        M.Effects.mark("line", { x: e.x, y: e.y, x1: e.x + Math.cos(e.chargeAng) * len, y1: e.y + Math.sin(e.chargeAng) * len, w: 26, dur: 0.5, color: G.stage.robot.eye });
      }
    },
    exploder(G, e, dt, d, toP) {
      if (e.state === "prime") {
        desire(e, toP, 0.35);
        if (Math.floor(e.stateT * 10) !== Math.floor((e.stateT + dt) * 10)) M.Audio.play("beep");
        if (e.stateT <= 0) {
          e.selfDestruct = true;
          G.killEnemy(e, true);
        }
        return;
      }
      chase(G, e, 1);
      if (d < 70) {
        setState(e, "prime", 0.65);
        M.Effects.mark("circle", { x: e.x, y: e.y, r: 80, dur: 0.65, color: "#ff3a1a", follow: e });
      }
    },
    turret(G, e, dt, d, toP) {
      e.dvx = e.dvy = 0;
      e.deploy = Math.min(1, e.deploy + dt);
      if (e.deploy < 1) return;
      // A turret that can't see the player packs up and warps to a better spot.
      e.blindT = e.los ? 0 : (e.blindT || 0) + dt;
      if (e.blindT > 6) {
        e.blindT = 0;
        if (blink(G, e, 220, 380)) e.deploy = 0;
        return;
      }
      e.faceTarget = toP;
      e.turnRate = 2.4;
      e.cd -= dt;
      if (e.burstQ > 0) {
        e.burstT -= dt;
        if (e.burstT <= 0) {
          e.burstQ--;
          e.burstT = 0.12;
          shoot(G, e, e.face + (Math.random() - 0.5) * 0.1, { speed: 340, size: 4, z: 26 });
        }
      } else if (e.cd <= 0 && e.los && d < 560 && Math.abs(M.angleDiff(e.face, toP)) < 0.3) {
        e.cd = 2.4 + Math.random();
        e.burstQ = 6;
        e.burstT = 0;
      }
    },
    laser(G, e, dt, d, toP) {
      e.cd -= dt;
      if (e.state === "charge") {
        e.dvx = e.dvy = 0;
        e.charge = 1 - e.stateT / 1.1;
        e.aimAng = M.turnTowards(e.aimAng, toP, dt * 1.2);
        e.face = e.aimAng;
        const len = C.rayLength(G.arena, e.x, e.y, e.aimAng, 520);
        if (e.mark) Object.assign(e.mark, { x: e.x, y: e.y, x1: e.x + Math.cos(e.aimAng) * len, y1: e.y + Math.sin(e.aimAng) * len });
        if (e.stateT <= 0) { setState(e, "fire", 1.6); M.Audio.play("enemyLaser"); if (e.mark) e.mark.t = e.mark.dur; e.mark = null; }
        return;
      }
      if (e.state === "fire") {
        e.dvx = e.dvy = 0;
        e.aimAng = M.turnTowards(e.aimAng, toP, dt * 0.55);
        e.face = e.aimAng;
        const len = C.rayLength(G.arena, e.x, e.y, e.aimAng, 520);
        const x1 = e.x + Math.cos(e.aimAng) * len, y1 = e.y + Math.sin(e.aimAng) * len;
        e.beam = { x0: e.x + Math.cos(e.aimAng) * 14, y0: e.y + Math.sin(e.aimAng) * 14, x1, y1, color: G.stage.robot.eye, width: 7 };
        const p = G.player;
        if (C.segDist2(p.x, p.y, e.x, e.y, x1, y1) < (p.r + 6) * (p.r + 6)) G.hurtPlayer(e.dmg * dt * 1.6, "projectile", { beam: true, x: p.x, y: p.y, slow: G.stage.mod === "frost" ? 0.3 : 0 });
        if (Math.random() < 0.5) M.Particles.sparks(x1, y1, 20, 1, G.stage.robot.eye, 140);
        if (e.stateT <= 0) { setState(e, "move"); e.beam = null; e.cd = 2.6 + Math.random(); e.charge = 0; }
        return;
      }
      e.beam = null;
      keepRange(G, e, 200, 320, 0.85, true);
      if (e.cd <= 0 && e.los && d < 460) {
        setState(e, "charge", 1.1);
        e.aimAng = toP;
        M.Audio.play("charge");
        e.mark = M.Effects.mark("line", { x: e.x, y: e.y, x1: e.x, y1: e.y, w: 10, dur: 1.15, color: G.stage.robot.eye });
      }
    },
    spider(G, e, dt, d, toP) {
      e.cd -= dt;
      if (e.state === "leap") {
        const k = 1 - e.stateT / 0.6;
        e.x = M.lerp(e.lx0, e.lx1, k);
        e.y = M.lerp(e.ly0, e.ly1, k);
        e.leapZ = Math.sin(k * Math.PI) * 60;
        e.dvx = e.dvy = 0;
        e.noMove = true;
        if (e.stateT <= 0) {
          e.leapZ = 0;
          e.noMove = false;
          setState(e, "skitter");
          e.cd = 2.2 + Math.random() * 1.5;
          M.Effects.wave(e.x, e.y, 10, 60, 0.3, G.stage.robot.eye, 4);
          M.Particles.debris(e.x, e.y, 0, 5, ["#5a5a5a", "#7a6a5a"], 120);
          M.Audio.play("slam");
          if (M.dist(e.x, e.y, G.player.x, G.player.y) < 60 + G.player.r) G.hurtPlayer(e.dmg, "contact", { x: e.x, y: e.y });
        }
        return;
      }
      const zig = Math.sin(G.time * 6 + e.seed) * 0.9;
      chase(G, e, 1, zig);
      if (e.cd <= 0 && d > 80 && d < 240 && e.los) {
        let tx = G.player.x, ty = G.player.y;
        if (C.solidAt(G.arena, tx, ty)) return;
        setState(e, "leap", 0.6);
        e.lx0 = e.x; e.ly0 = e.y; e.lx1 = tx; e.ly1 = ty;
        M.Effects.mark("circle", { x: tx, y: ty, r: 60, dur: 0.6, color: G.stage.robot.eye });
      }
    },
    tank(G, e, dt, d, toP) {
      e.cd -= dt;
      e.cd2 -= dt;
      e.faceTarget = toP;
      e.turnRate = 1.6;
      keepRange(G, e, 220, 340, 0.9, false);
      if (e.cd <= 0 && d < 560) {
        e.cd = 3 + Math.random();
        const p = G.player;
        const tx = p.x + p.vx * 0.6, ty = p.y + p.vy * 0.6;
        const fl = 1.1;
        shoot(G, e, toP, { kind: "eShell", lob: true, tx, ty, flight: fl, dmg: e.dmg, explode: 75, size: 6, sfx: "grenade" });
        M.Effects.mark("circle", { x: tx, y: ty, r: 75, dur: fl, color: "#ff5a2a" });
        M.Effects.shake(0.06);
      }
      if (e.burstQ > 0) {
        e.burstT -= dt;
        if (e.burstT <= 0) { e.burstQ--; e.burstT = 0.1; shoot(G, e, toP + (Math.random() - 0.5) * 0.2, { speed: 360, size: 3.5, dmg: e.dmg * 0.35, z: 26 }); }
      } else if (e.cd2 <= 0 && d < 320 && e.los) { e.cd2 = 2.5; e.burstQ = 5; e.burstT = 0; }
    },
    elite(G, e, dt, d, toP) {
      e.cd -= dt;
      e.cd2 -= dt;
      e.guard = Math.max(0, (e.guard || 0) - dt);
      e.deployCd = (e.deployCd === undefined ? 4 : e.deployCd) - dt;
      if (e.burstQ > 0) {
        e.burstT -= dt;
        if (e.burstT <= 0) {
          e.burstQ--;
          e.burstT = 0.09;
          shoot(G, e, toP + (Math.random() - 0.5) * 0.1, { speed: 420, size: 4.5, kind: "eLaser", color: G.stage.robot.accent });
        }
      }
      keepRange(G, e, 160, 280, 1, true);
      if (Math.random() < dt * 0.4) e.strafeDir *= -1;
      if (e.cd <= 0 && e.los && d < 480) { e.cd = 1.8 + Math.random(); e.burstQ = 5; e.burstT = 0; }
      if (e.cd2 <= 0) {
        e.cd2 = 5 + Math.random() * 3;
        if (d < 150 || Math.random() < 0.5) blink(G, e, 200, 300);
        else { e.guard = 2; M.Audio.play("shieldBlock"); }
      }
      if (e.deployCd <= 0 && G.enemies.length < G.maxAlive + 6) {
        e.deployCd = 11;
        for (let k = 0; k < 3; k++) G.spawnEnemy("swarm", e.x + (Math.random() - 0.5) * 30, e.y + (Math.random() - 0.5) * 30, { instant: true, summoned: true, noDrop: true });
        M.Effects.wave(e.x, e.y, 5, 50, 0.3, G.stage.robot.accent, 3);
      }
    },
  };

  /* ---------- shared update ---------- */
  function update(G, e, dt) {
    const s = e.status;
    e.flash = Math.max(0, e.flash - dt * 7);
    e.recoil = Math.max(0, e.recoil - dt * 8);
    e.muzzle = Math.max(0, e.muzzle - dt * 10);
    e.attackT = Math.max(0, e.attackT - dt);
    e.shieldHit = Math.max(0, (e.shieldHit || 0) - dt * 4);
    e.contactCd = Math.max(0, e.contactCd - dt);
    if (e.spawning > 0) {
      e.spawning -= dt;
      return;
    }
    // status effects
    if (s.burn > 0) { s.burn -= dt; G.damageEnemy(e, s.burnDps * dt, { src: "status", proc: false, quiet: true, x: e.x, y: e.y }); if (Math.random() < dt * 14) M.Particles.fire(e.x, e.y, 10 + Math.random() * 20, 1, 5); }
    if (s.poison > 0) { s.poison -= dt; G.damageEnemy(e, s.poisonDps * s.poisonStacks * dt, { src: "status", proc: false, quiet: true, x: e.x, y: e.y }); if (Math.random() < dt * 6) M.Particles.glowDot(e.x, e.y, 20, "#7aff3a", 4, 0.5, 0, 0, 30); }
    else s.poisonStacks = 0;
    if (e.dead) return;
    s.slow = Math.max(0, s.slow - dt);
    s.freeze = Math.max(0, s.freeze - dt);
    s.stun = Math.max(0, s.stun - dt);
    s.chill = Math.max(0, s.chill - dt * 0.5);
    e.frozen = s.freeze;
    const disabled = s.freeze > 0 || s.stun > 0;

    const p = G.player;
    const dx = p.x - e.x, dy = p.y - e.y;
    const d = Math.hypot(dx, dy);
    const toP = Math.atan2(dy, dx);
    e.losT -= dt;
    if (e.losT <= 0) {
      e.losT = 0.25 + Math.random() * 0.15;
      e.los = e.flying || C.lineClear(G.arena, e.x, e.y, p.x, p.y);
    }
    e.stateT -= dt;
    e.dvx = e.dvx || 0;
    e.dvy = e.dvy || 0;
    e.faceTarget = null;
    if (!disabled && !p.dead) AI[e.type](G, e, dt, d, toP);
    else if (p.dead) { e.dvx *= 0.9; e.dvy *= 0.9; }
    else { e.dvx = 0; e.dvy = 0; e.beam = null; }
    if (G.stage.mod === "phase" && !disabled && ["assault", "hunter", "laser", "sniper", "elite", "spider"].includes(e.type)) {
      e.phaseCd = (e.phaseCd === undefined ? 4 + Math.random() * 6 : e.phaseCd) - dt;
      if (e.phaseCd <= 0 && d < 500) { e.phaseCd = 6 + Math.random() * 6; blink(G, e, 160, 320); }
    }

    // separation from neighbors so robots spread out and surround the player
    let sx = 0, sy = 0;
    G.enemyGrid.query(e.x, e.y, e.r * 2.2, (o) => {
      if (o === e || o.dead || o.flying !== e.flying || o.boss) return;
      const ddx = e.x - o.x, ddy = e.y - o.y;
      const dd = Math.hypot(ddx, ddy) || 0.01;
      const min = e.r + o.r + 4;
      if (dd < min) { sx += (ddx / dd) * (min - dd); sy += (ddy / dd) * (min - dd); }
    });

    let speedMul = 1;
    if (s.slow > 0) speedMul *= 1 - s.slowAmt;
    if (s.chill > 0) speedMul *= 1 - Math.min(0.6, s.chill);
    const hz = G.groundAt(e.x, e.y);
    if (!e.flying && hz === "quicksand") speedMul *= 0.6;
    const vx = e.dvx * speedMul + e.kx + sx * 6, vy = e.dvy * speedMul + e.ky + sy * 6;
    const fr = Math.max(0, 1 - dt * 7);
    e.kx *= fr;
    e.ky *= fr;
    if (!e.noMove) {
      if (e.flying) {
        e.x = M.clamp(e.x + vx * dt, M.TILE * 1.2, (G.arena.w - 1.2) * M.TILE);
        e.y = M.clamp(e.y + vy * dt, M.TILE * 1.2, (G.arena.h - 1.2) * M.TILE);
      } else C.move(G.arena, e, vx * dt, vy * dt);
    }
    const sp = Math.hypot(e.dvx * speedMul, e.dvy * speedMul);
    e.moving = Math.min(1, sp / 90);
    if (sp > 5) e.moveAng = Math.atan2(e.dvy, e.dvx);
    e.walk += dt * sp * 0.07;
    const target = e.faceTarget !== null ? e.faceTarget : d < 600 ? toP : e.moveAng;
    if (!disabled && !(e.state === "aim" || e.state === "charge" && e.type === "laser" || e.state === "fire")) e.face = M.turnTowards(e.face, target, dt * (e.turnRate || 6));

    // contact damage
    if (!disabled && e.contact > 0 && e.contactCd <= 0 && !p.dead) {
      const rr = e.r + p.r;
      if (d < rr && (!e.flying || e.z < 30)) {
        G.hurtPlayer(e.contact, "contact", { x: e.x, y: e.y });
        e.contactCd = 0.7;
        p.vx += (dx / (d || 1)) * 120;
        p.vy += (dy / (d || 1)) * 120;
      }
    }
  }

  M.Enemies = { create, update, AI, shoot, blink, chase, keepRange, desire, lead };
})(window.MVM);
