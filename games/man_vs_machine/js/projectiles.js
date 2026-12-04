/*
 * Projectiles for the player and the robots, pooled. Player projectiles carry the upgrade
 * modifiers (pierce, ricochet, homing, splitting, returning, trails, static arcs...) and
 * hand hits to Game.hitEnemy, which works out the damage and on-hit effects.
 */
(function (M) {
  "use strict";
  const C = M.Collision;
  let nextSeed = 1;

  const make = () => ({ active: false, hits: [] });
  const Pr = {
    player: null,
    enemy: null,
    init() {
      this.player = new M.Pool(make, 900);
      this.enemy = new M.Pool(make, 700);
    },
    clear() {
      this.player.clear();
      this.enemy.clear();
    },

    // Player projectile. o carries everything the weapon and stats decided.
    firePlayer(o) {
      const p = this.player.get();
      if (!p) return null;
      p.owner = "p";
      p.kind = o.kind;
      p.x = o.x; p.y = o.y; p.z = o.z === undefined ? 22 : o.z;
      const sp = o.speed;
      p.vx = Math.cos(o.ang) * sp;
      p.vy = Math.sin(o.ang) * sp;
      p.speed = sp;
      p.maxSpeed = o.maxSpeed || sp;
      p.accel = o.accel || 0;
      p.dmg = o.dmg;
      p.size = p.baseSize = o.size;
      p.life = p.maxLife = o.life;
      p.color = o.color;
      p.pierce = o.pierce || 0;
      p.bounce = o.bounce || 0;
      p.ricochet = o.ricochet || 0;
      p.homing = o.homing || 0;
      p.explode = o.explode || 0;
      p.explodeMul = o.explodeMul || 1;
      p.burn = o.burn || 0;
      p.chill = o.chill || 0;
      p.frags = o.frags || 0;
      p.lob = !!o.lob;
      p.vz = o.lob ? 170 : 0;
      p.returns = !!o.returns;
      p.returning = false;
      p.split = o.split || 0;
      p.critBonus = o.critBonus || 0;
      p.critMultBonus = o.critMultBonus || 0;
      p.cls = o.cls || "bullet";
      p.weapon = o.weapon || null;
      p.pelletBlast = o.pelletBlast || 0;
      p.fromDrone = !!o.fromDrone;
      p.mods = o.mods !== false; // drone shots and fragments skip some modifiers
      p.dist = 0;
      p.trailT = 0;
      p.arcT = 0.1;
      p.hits.length = 0;
      p.hitAny = false;
      p.seed = nextSeed++;
      return p;
    },

    // Robot projectile.
    fireEnemy(o) {
      const p = this.enemy.get();
      if (!p) return null;
      p.owner = "e";
      p.kind = o.kind || "orb";
      p.x = o.x; p.y = o.y; p.z = o.z === undefined ? 20 : o.z;
      p.vx = Math.cos(o.ang) * o.speed;
      p.vy = Math.sin(o.ang) * o.speed;
      p.speed = o.speed;
      p.dmg = o.dmg;
      p.size = o.size || 5;
      p.life = p.maxLife = o.life || 3;
      p.color = o.color || "#ff3a3a";
      p.homing = o.homing || 0;
      p.explode = o.explode || 0;
      p.slow = o.slow || 0;
      p.burn = o.burn || 0;
      p.boss = !!o.boss;
      p.lob = !!o.lob;
      p.accel = o.accel || 0;
      if (o.lob) {
        // arc to the target point
        const T = Math.max(0.5, o.flight || 1);
        p.vx = (o.tx - o.x) / T;
        p.vy = (o.ty - o.y) / T;
        p.vz = (0.5 * 600 * T * T - p.z) / T;
        p.life = p.maxLife = T + 0.1;
      }
      p.seed = nextSeed++;
      return p;
    },

    update(dt, G) {
      const arena = G.arena;
      const s = G.player.stats;
      // ---------- player projectiles ----------
      const items = this.player.items;
      for (let i = 0; i < items.length; i++) {
        const p = items[i];
        if (!p.active) continue;
        p.life -= dt;
        if (p.life <= 0) {
          if (!p.returning && (p.returns || (s.returning && p.mods && !p.lob && p.kind !== "flame"))) {
            p.returning = true;
            p.life = p.maxLife * 1.2;
            p.hits.length = 0;
          } else {
            this.retire(p, G, true);
            continue;
          }
        }
        // steering
        if (p.returning) {
          const a = Math.atan2(G.player.y - p.y, G.player.x - p.x);
          const sp = Math.max(p.speed, 500);
          p.vx = M.lerp(p.vx, Math.cos(a) * sp, Math.min(1, dt * 8));
          p.vy = M.lerp(p.vy, Math.sin(a) * sp, Math.min(1, dt * 8));
          if (M.dist2(p.x, p.y, G.player.x, G.player.y) < 24 * 24) { p.active = false; continue; }
        } else if (p.homing > 0) {
          const tgt = G.nearestEnemy(p.x, p.y, 320, p.hits);
          if (tgt) {
            const cur = Math.atan2(p.vy, p.vx), want = Math.atan2(tgt.y - p.y, tgt.x - p.x);
            const na = M.turnTowards(cur, want, p.homing * dt);
            const sp = Math.hypot(p.vx, p.vy);
            p.vx = Math.cos(na) * sp;
            p.vy = Math.sin(na) * sp;
          }
        }
        if (p.accel) {
          const sp = Math.hypot(p.vx, p.vy) || 1;
          const ns = Math.min(p.maxSpeed * 2, sp + p.accel * dt);
          p.vx *= ns / sp;
          p.vy *= ns / sp;
        }
        const ox = p.x, oy = p.y;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        const step = Math.hypot(p.x - ox, p.y - oy);
        p.dist += step;
        if (p.lob) {
          p.vz -= 520 * dt;
          p.z += p.vz * dt;
          if (p.z <= 2) {
            if (p.bounce > 0) {
              p.z = 2;
              p.vz = Math.abs(p.vz) * 0.45;
              p.vx *= 0.6;
              p.vy *= 0.6;
              p.bounce--;
            } else {
              this.retire(p, G, true);
              continue;
            }
          }
        }
        if (s.grow && p.mods) p.size = p.baseSize * (1 + s.grow * Math.min(1, p.dist / 420));
        if (p.kind === "rocket" || p.kind === "missile") {
          if (Math.random() < 0.6) M.Particles.smoke(p.x, p.y, p.z, 1, 4, "#5a5a5a", 0.5);
          M.Particles.glowDot(p.x, p.y, p.z, "#ff9a3a", 4, 0.12);
        }
        // scorched path
        if (s.trail && p.mods && !p.lob) {
          p.trailT -= dt;
          if (p.trailT <= 0) {
            p.trailT = 0.09;
            G.addZone(p.x, p.y, 20, 1.6, p.dmg * 0.35, "fire");
          }
        }
        // static arcs from the projectile in flight
        if (s.arcProj && p.mods) {
          p.arcT -= dt;
          if (p.arcT <= 0) {
            p.arcT = 0.25;
            const t = G.nearestEnemy(p.x, p.y, 70, null);
            if (t) {
              M.Effects.arc(p.x, p.y, p.z, t.x, t.y, (t.z || 0) + 16, "#a6d8ff", 0.1, 1.5);
              G.damageEnemy(t, p.dmg * 0.25, { src: "arc", proc: false, x: t.x, y: t.y });
            }
          }
        }
        // walls
        if (C.solidAt(arena, p.x, p.y) && !(p.lob && p.z > 50)) {
          const bounces = p.bounce + (p.mods ? p.ricochet : 0);
          if (bounces > 0 && !p.lob) {
            const hitX = C.solidAt(arena, p.x, oy), hitY = C.solidAt(arena, ox, p.y);
            if (hitX || !hitY) p.vx = -p.vx;
            if (hitY || !hitX) p.vy = -p.vy;
            p.x = ox;
            p.y = oy;
            if (p.bounce > 0) p.bounce--;
            else p.ricochet--;
            p.hits.length = 0;
            M.Particles.sparks(p.x, p.y, p.z, 3, p.color, 160);
          } else {
            M.Particles.sparks(ox, oy, p.z, 4, p.color, 180);
            this.retire(p, G, true, ox, oy);
            continue;
          }
        }
        // enemies
        if (p.lob && p.z > 40) continue;
        let dead = false;
        const reach = p.size + 30;
        G.enemyGrid.query(p.x, p.y, reach, (e) => {
          if (e.dead || e.spawning > 0 || e.burrowed) return;
          if (p.hits.indexOf(e.uid) >= 0) return;
          const rr = e.r + p.size;
          if (M.dist2(p.x, p.y, e.x, e.y) > rr * rr) return;
          if (e.zMin && p.z < e.zMin) return;
          // Shield bots block shots that come from in front of them.
          if (e.blocksFrom && !(s.phase && p.mods) && e.blocksFrom(p.x - p.vx * 0.02, p.y - p.vy * 0.02)) {
            e.shieldHit = 1;
            M.Particles.sparks(p.x, p.y, p.z, 5, "#7ad8ff", 160);
            M.Audio.play("shieldBlock");
            if (p.kind !== "flame") { dead = true; return false; }
            return;
          }
          if (p.lob) { dead = true; return false; } // grenades burst on contact
          p.hits.push(e.uid);
          if (p.hits.length > 12) p.hits.shift();
          G.hitEnemy(e, p);
          if (!p.hitAny && p.split && p.mods) this.splitOff(p, G);
          p.hitAny = true;
          if (p.pierce > 0) {
            p.pierce--;
          } else if (p.mods && p.ricochet > 0) {
            p.ricochet--;
            const nt = G.nearestEnemy(p.x, p.y, 300, p.hits);
            if (nt) {
              const a = Math.atan2(nt.y - p.y, nt.x - p.x), sp = Math.hypot(p.vx, p.vy);
              p.vx = Math.cos(a) * sp;
              p.vy = Math.sin(a) * sp;
            } else { dead = true; return false; }
          } else { dead = true; return false; }
        });
        if (dead) this.retire(p, G, true);
      }

      // ---------- robot projectiles ----------
      const pl = G.player;
      const eitems = this.enemy.items;
      for (let i = 0; i < eitems.length; i++) {
        const p = eitems[i];
        if (!p.active) continue;
        p.life -= dt;
        if (p.homing && !p.lob) {
          const cur = Math.atan2(p.vy, p.vx), want = Math.atan2(pl.y - p.y, pl.x - p.x);
          const na = M.turnTowards(cur, want, p.homing * dt);
          const sp = Math.hypot(p.vx, p.vy);
          p.vx = Math.cos(na) * sp;
          p.vy = Math.sin(na) * sp;
        }
        if (p.accel) {
          const sp = Math.hypot(p.vx, p.vy) || 1;
          const ns = sp + p.accel * dt;
          p.vx *= ns / sp; p.vy *= ns / sp;
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.kind === "eRocket" && Math.random() < 0.5) M.Particles.smoke(p.x, p.y, p.z, 1, 4, "#4a4a4a", 0.4);
        if (p.lob) {
          p.vz -= 600 * dt;
          p.z += p.vz * dt;
          if (p.z <= 0 || p.life <= 0) {
            G.explode(p.x, p.y, p.explode || 60, p.dmg, { owner: "e", color: "#ff8a3a" });
            p.active = false;
          }
          continue;
        }
        if (p.life <= 0) {
          if (p.explode) G.explode(p.x, p.y, p.explode, p.dmg, { owner: "e" });
          p.active = false;
          continue;
        }
        if (C.solidAt(G.arena, p.x, p.y)) {
          if (p.explode) G.explode(p.x, p.y, p.explode, p.dmg, { owner: "e" });
          else M.Particles.sparks(p.x, p.y, p.z, 3, p.color, 120);
          p.active = false;
          continue;
        }
        // shield drone and orbitals eat bullets
        if (G.blockEnemyShot(p)) {
          M.Particles.sparks(p.x, p.y, p.z, 5, "#5af0ff", 150);
          p.active = false;
          continue;
        }
        const rr = pl.r + p.size;
        if (!pl.dead && M.dist2(p.x, p.y, pl.x, pl.y) < rr * rr) {
          if (p.explode) G.explode(p.x, p.y, p.explode, p.dmg, { owner: "e" });
          else G.hurtPlayer(p.dmg, "projectile", { slow: p.slow, burn: p.burn, boss: p.boss, x: p.x, y: p.y });
          M.Particles.sparks(p.x, p.y, p.z, 5, p.color, 160);
          p.active = false;
        }
      }
    },

    // Projectile finished: explode if it carries explosives, then free it.
    retire(p, G, impact, x = p.x, y = p.y) {
      if (impact) {
        if (p.explode) {
          G.explode(x, y, p.explode, p.dmg * p.explodeMul, { owner: "p", cls: p.cls, boosted: p.cls === "explosive", color: p.color });
          if (p.frags) {
            for (let k = 0; k < p.frags; k++) {
              const a = (k / p.frags) * M.TAU + Math.random() * 0.4;
              const f = this.firePlayer({ kind: "grenade", x, y, z: 10, ang: a, speed: 140 + Math.random() * 80, dmg: p.dmg * 0.35, size: 3.5, life: 0.5, color: p.color, explode: p.explode * 0.5, lob: true, cls: p.cls, mods: false });
              if (f) f.vz = 120 + Math.random() * 60;
            }
          }
        } else if (p.pelletBlast) {
          G.explode(x, y, 30, p.dmg * 0.4, { owner: "p", cls: "explosive", small: true, color: p.color });
        }
      }
      p.active = false;
    },

    splitOff(p, G) {
      const base = Math.atan2(p.vy, p.vx);
      for (const off of [-0.5, 0.5]) {
        const f = this.firePlayer({
          kind: "shard", x: p.x, y: p.y, z: p.z, ang: base + off, speed: Math.max(500, Math.hypot(p.vx, p.vy) * 0.8),
          dmg: p.dmg * 0.4, size: Math.max(2.5, p.baseSize * 0.6), life: 0.35, color: p.color, cls: p.cls, mods: false,
        });
        if (f) f.hits.push(...p.hits);
      }
    },

    render(g, view, t) {
      const draw = (pool) => {
        const items = pool.items;
        for (let i = 0; i < items.length; i++) {
          const p = items[i];
          if (!p.active) continue;
          const sx = p.x - p.y, sy = (p.x + p.y) * 0.5 - p.z;
          if (sx < view.x0 || sx > view.x1 || sy < view.y0 || sy > view.y1) continue;
          M.Art.projectile(g, p, sx, sy, t);
        }
      };
      draw(this.player);
      draw(this.enemy);
    },
    // Small shadows under lobbed and flying projectiles.
    renderShadows(g) {
      g.fillStyle = "rgba(0,0,0,0.3)";
      for (const pool of [this.player, this.enemy]) {
        for (const p of pool.items) {
          if (!p.active || !(p.lob || p.kind === "rocket" || p.kind === "eRocket" || p.kind === "plasma" || p.kind === "eBig")) continue;
          const sx = p.x - p.y, sy = (p.x + p.y) * 0.5;
          g.beginPath();
          g.ellipse(sx, sy, p.size + 2, (p.size + 2) * 0.5, 0, 0, M.TAU);
          g.fill();
        }
      }
    },
  };

  M.Projectiles = Pr;
})(window.MVM);
