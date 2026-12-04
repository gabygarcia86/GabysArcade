/*
 * Weapon handling: fire rate, magazines, reloads, swapping, minigun spin-up, bursts, beams
 * and hitscan guns, plus the shot patterns from upgrades (parallel/fan streams, rear and
 * side shots, seeker shots, halo rings, follow-up bursts, dual-wield).
 */
(function (M) {
  "use strict";
  const C = M.Collision;

  const W = {
    // Per-weapon runtime state for the player.
    newState(ws) {
      return { ammo: ws.mag, reloadT: 0, cd: 0, spin: 0, spinHoldT: 0, burstQ: 0, burstT: 0, extraQ: 0, extraT: 0, alt: 0, beamT: 0, triggers: 0 };
    },

    update(G, p, dt, wantFire) {
      const ws = p.ws;
      const st = p.wstate[ws.id];
      p.beam = null;
      if (p.swapT > 0) {
        p.swapT -= dt;
        return;
      }
      // minigun spin
      if (ws.spin) {
        if (wantFire && st.reloadT <= 0) {
          st.spin = Math.min(1, st.spin + dt / ws.spin);
          st.spinHoldT = ws.spinHold;
        } else if (st.spinHoldT > 0) st.spinHoldT -= dt;
        else st.spin = Math.max(0, st.spin - dt * 1.2);
        p.spinAnim += dt * (4 + st.spin * 40);
      }
      if (st.reloadT > 0) {
        st.reloadT -= dt;
        if (st.reloadT <= 0) {
          st.ammo = ws.mag;
          M.Audio.play("reload");
        }
        st.beamT = 0;
        return;
      }
      st.cd -= dt;
      // follow-up rounds from Burst Fire upgrades
      if (st.extraQ > 0) {
        st.extraT -= dt;
        if (st.extraT <= 0) {
          st.extraQ--;
          st.extraT = 0.06;
          this.shoot(G, p, ws, st, true);
        }
      }
      // weapon's own bursts (Burst Rifle)
      if (st.burstQ > 0) {
        st.burstT -= dt;
        if (st.burstT <= 0 && st.ammo > 0) {
          st.burstQ--;
          st.burstT = ws.burstGap;
          st.ammo--;
          this.shoot(G, p, ws, st, true);
          if (st.ammo <= 0) this.reload(p, ws, st);
        }
        return;
      }
      const rate = ws.rate * p.fireRateMult() * (ws.spin ? 0.18 + 0.82 * st.spin : 1);
      if (ws.beam) {
        if (wantFire && st.ammo > 0) {
          st.beamT += dt;
          this.beam(G, p, ws, st, dt, rate);
        } else st.beamT = Math.max(0, st.beamT - dt * 3);
        if (st.ammo <= 0) this.reload(p, ws, st);
        return;
      }
      if (st.cd < 0) st.cd = wantFire ? Math.max(st.cd, -1 / rate) : 0;
      while (wantFire && st.cd <= 0 && st.ammo > 0) {
        st.cd += 1 / rate;
        st.ammo--;
        st.triggers++;
        this.shoot(G, p, ws, st, false);
        if (ws.burst) {
          st.burstQ = ws.burst - 1;
          st.burstT = ws.burstGap;
        }
        if (p.stats.burst) {
          st.extraQ = p.stats.burst;
          st.extraT = 0.06;
        }
        if (st.ammo <= 0) {
          this.reload(p, ws, st);
          break;
        }
        if (ws.burst) break;
      }
      if (wantFire && st.ammo <= 0 && st.reloadT <= 0) this.reload(p, ws, st);
    },

    reload(p, ws, st) {
      if (st.reloadT > 0 || st.ammo >= ws.mag) return;
      st.reloadT = ws.reload;
      st.burstQ = 0;
      M.Audio.play("dryfire");
    },

    // Spawns one trigger pull's worth of projectiles. followUp skips the halo ring count.
    shoot(G, p, ws, st, followUp) {
      const s = p.stats;
      const aim = p.aim;
      const ox = p.x + Math.cos(aim) * 16, oy = p.y + Math.sin(aim) * 16;
      const dmg = ws.dmg * p.dmgMult();
      // stream layout: [angle offset, lateral offset]
      const streams = [];
      const fanStep = 0.13 * Math.max(1, s.spread);
      if (s.pattern === 2) {
        streams.push([0, -6], [0, 6]);
        for (let k = 0; k < s.extraProj; k++) streams.push([(k % 2 ? -1 : 1) * fanStep * (Math.floor(k / 2) + 1), 0]);
      } else {
        const n = s.pattern + s.extraProj;
        for (let k = 0; k < n; k++) streams.push([(k - (n - 1) / 2) * fanStep, 0]);
      }
      let dmgEach = dmg;
      if (s.dualWield && ws.cls === "bullet") {
        const extra = streams.map(([a, l]) => [a, l + 7]);
        for (const st2 of streams) st2[1] -= 7;
        streams.push(...extra);
        dmgEach *= 0.85;
      }
      for (const [off, lat] of streams) {
        const a = aim + off;
        const lx = -Math.sin(aim) * lat, ly = Math.cos(aim) * lat;
        this.emit(G, p, ws, st, ox + lx, oy + ly, a, dmgEach);
      }
      if (s.rearShot) this.emit(G, p, ws, st, p.x, p.y, aim + Math.PI, dmg, true);
      if (s.sideShots) {
        this.emit(G, p, ws, st, p.x, p.y, aim + Math.PI / 2, dmg, true);
        this.emit(G, p, ws, st, p.x, p.y, aim - Math.PI / 2, dmg, true);
      }
      if (s.seekShot) {
        const tgts = G.enemiesNear(p.x, p.y, 520).filter((e) => Math.abs(M.angleDiff(aim, Math.atan2(e.y - p.y, e.x - p.x))) > 0.35);
        tgts.sort((a, b) => M.dist2(a.x, a.y, p.x, p.y) - M.dist2(b.x, b.y, p.x, p.y));
        for (let k = 0; k < s.seekShot && k < tgts.length; k++) {
          const e = tgts[k];
          this.emit(G, p, ws, st, p.x, p.y, Math.atan2(e.y - p.y, e.x - p.x), dmg, true);
        }
      }
      if (!followUp && s.ringEvery && st.triggers % s.ringEvery === 0) {
        for (let k = 0; k < s.ringCount; k++) {
          const a = aim + (k / s.ringCount) * M.TAU;
          this.emit(G, p, ws, st, p.x, p.y, a, dmg * 0.8, true);
        }
        M.Effects.wave(p.x, p.y, 10, 70, 0.3, ws.color, 3);
      }
      // feel
      p.recoil = 1;
      p.muzzle = 1;
      st.alt ^= 1;
      M.Audio.play(ws.sfx);
      M.Effects.light(ox, oy, 22, 60, ws.color, 0.06);
      if (ws.recoil >= 8) M.Effects.shake(ws.recoil * 0.012);
      if (ws.cls === "bullet" && Math.random() < 0.6) {
        M.Particles.spawn("shell", p.x, p.y, 24, { vx: Math.cos(aim + 1.7) * 80, vy: Math.sin(aim + 1.7) * 80, vz: 90, life: 0.8, size: 1.4, color: "#d9b24a" });
      }
    },

    // One projectile (or one hitscan line) leaving the gun.
    emit(G, p, ws, st, x, y, ang, dmg, single) {
      const s = p.stats;
      if (ws.id === "rail") return this.rail(G, p, ws, x, y, ang, dmg);
      if (ws.id === "arc") return this.arc(G, p, ws, x, y, ang, dmg);
      const count = single ? 1 : ws.count;
      for (let k = 0; k < count; k++) {
        let a = ang + (Math.random() * 2 - 1) * ws.spread;
        if (count > 1) a += (k / (count - 1) - 0.5) * ws.fan;
        const lx = ws.alt ? -Math.sin(ang) * (st.alt ? 5 : -5) : 0, ly = ws.alt ? Math.cos(ang) * (st.alt ? 5 : -5) : 0;
        const sp = ws.speed * (0.94 + Math.random() * 0.12);
        M.Projectiles.firePlayer({
          kind: ws.proj, x: x + lx, y: y + ly, z: 22, ang: a, speed: sp, maxSpeed: sp, accel: ws.accel,
          dmg, size: ws.size, life: ws.life * (0.9 + Math.random() * 0.2), color: ws.color,
          pierce: ws.pierce, bounce: ws.bounce, ricochet: s.ricochet, homing: ws.homing + s.homing,
          explode: ws.explode, explodeMul: ws.explodeMul, burn: ws.burn, chill: ws.chill, frags: ws.frags,
          lob: ws.lob, returns: ws.returns, split: s.split, critBonus: ws.critBonus, critMultBonus: ws.critMultBonus,
          cls: ws.cls, weapon: ws.id, pelletBlast: ws.pelletBlast,
        });
      }
    },

    // Railgun: instant line that pierces everything up to the first wall.
    rail(G, p, ws, x, y, ang, dmg) {
      const len = C.rayLength(G.arena, x, y, ang, 1100 * p.stats.range);
      const x1 = x + Math.cos(ang) * len, y1 = y + Math.sin(ang) * len;
      const width = 10 * (ws.size / 7);
      for (const e of G.enemies) {
        if (e.dead || e.spawning > 0 || e.burrowed) continue;
        const rr = e.r + width;
        if (C.segDist2(e.x, e.y, x, y, x1, y1) < rr * rr) G.hitEnemy(e, { dmg, cls: "energy", x: e.x, y: e.y, vx: Math.cos(ang), vy: Math.sin(ang), critBonus: ws.critBonus, critMultBonus: ws.critMultBonus, kind: "rail", mods: true, dist: M.dist(x, y, e.x, e.y), hits: [] });
      }
      M.Effects.beam(x, y, x1, y1, 22, ws.color, width * 0.8, 0.22);
      M.Particles.sparks(x1, y1, 20, 8, ws.color, 220);
      M.Effects.shake(0.12);
    },

    // Arc gun: lightning that leaps between nearby enemies.
    arc(G, p, ws, x, y, ang, dmg) {
      const range = ws.range;
      let best = null, bd = 1e9;
      for (const e of G.enemies) {
        if (e.dead || e.spawning > 0 || e.burrowed) continue;
        const d = M.dist(x, y, e.x, e.y);
        if (d > range) continue;
        const da = Math.abs(M.angleDiff(ang, Math.atan2(e.y - y, e.x - x)));
        if (da > 0.5) continue;
        const score = d + da * 300;
        if (score < bd && C.lineClear(G.arena, x, y, e.x, e.y)) { bd = score; best = e; }
      }
      if (!best) {
        const len = C.rayLength(G.arena, x, y, ang, range * 0.7);
        M.Effects.arc(x, y, 22, x + Math.cos(ang) * len, y + Math.sin(ang) * len, 18, ws.color, 0.1, 1.5);
        return;
      }
      const hit = [best.uid];
      let cur = best, px = x, py = y, pz = 22, d = dmg;
      for (let k = 0; k <= ws.chain && cur; k++) {
        M.Effects.arc(px, py, pz, cur.x, cur.y, (cur.z || 0) + 18, ws.color, 0.14, 2);
        G.hitEnemy(cur, { dmg: d, cls: "energy", x: cur.x, y: cur.y, vx: cur.x - px, vy: cur.y - py, kind: "arc", mods: true, dist: 100, hits: [] });
        px = cur.x; py = cur.y; pz = (cur.z || 0) + 18;
        d *= 0.85;
        const next = G.nearestEnemy(cur.x, cur.y, ws.chainRange, hit);
        if (next) hit.push(next.uid);
        cur = next;
      }
    },

    // Particle cannon: a continuous piercing beam that ramps up while held.
    beam(G, p, ws, st, dt, rate) {
      const aim = p.aim;
      const x = p.x + Math.cos(aim) * 16, y = p.y + Math.sin(aim) * 16;
      const len = C.rayLength(G.arena, x, y, aim, ws.range);
      const x1 = x + Math.cos(aim) * len, y1 = y + Math.sin(aim) * len;
      const ramp = 1 + ws.ramp * Math.min(1, st.beamT / ws.rampTime);
      const width = ws.size * (0.8 + 0.4 * Math.min(1, st.beamT / ws.rampTime));
      p.beam = { x0: x, y0: y, x1, y1, width, color: ws.color, ramp };
      st.cd -= dt;
      p.muzzle = 0.6 + Math.random() * 0.4;
      if (st.cd > 0) return;
      st.cd = 1 / rate;
      st.ammo--;
      const dmg = (ws.dmg / 12) * ramp * p.dmgMult();
      for (const e of G.enemies) {
        if (e.dead || e.spawning > 0 || e.burrowed) continue;
        const rr = e.r + width;
        if (C.segDist2(e.x, e.y, x, y, x1, y1) < rr * rr) G.hitEnemy(e, { dmg, cls: "energy", x: e.x, y: e.y, vx: Math.cos(aim), vy: Math.sin(aim), kind: "beam", mods: true, dist: 200, hits: [], quiet: true });
      }
      M.Particles.sparks(x1, y1, 22, 2, ws.color, 160);
      M.Audio.play("particle");
    },
  };

  M.Weapons = W;
})(window.MVM);
