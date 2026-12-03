/*
 * Combat: the shared damage pipeline (combos, Spider Power and Team Energy gain, hit
 * effects), melee hit boxes, and the pooled projectile system used by Spidey, buddies,
 * enemies and bosses. Explosions are shown as non-graphic colorful pops and smoke.
 */
(function (SW) {
  "use strict";
  const U = SW.U;
  const FX = () => SW.FX;
  const INK = "#120d1c";

  const Combat = {
    shots: null,

    init() {
      if (!this.shots) this.shots = new SW.Pool(() => ({}), 120);
      this.shots.clear();
    },

    // ---------- damage ----------
    // Applies a hit from Spidey's side (Spidey, buddy, team-up) to an enemy or boss part.
    hit(world, target, hit) {
      if (!target || target.dead || target.hp <= 0) return 0;
      const dealt = target.hurt(world, hit);
      if (dealt <= 0) {
        if (hit.from === "spidey" && !hit.quiet) {
          FX().spark(hit.x || target.x + target.w / 2, hit.y || target.y + target.h / 3, "#cfd6e6", 5, 160);
          SW.Audio.sfx("hit", { vol: 0.5 });
        }
        return 0;
      }
      const p = world.player;
      const cx = hit.x !== undefined ? hit.x : target.x + target.w / 2;
      const cy = hit.y !== undefined ? hit.y : target.y + target.h * 0.35;
      if (target.noCombo) return dealt; // crates and switches don't feed combos
      if (hit.from === "spidey" || hit.from === "team" || hit.from === "special") {
        world.combo.count++;
        world.combo.timer = 2.4;
        if (world.combo.count > world.combo.best) world.combo.best = world.combo.count;
        const st = SW.Save.data.stats;
        if (world.combo.count > st.maxCombo) st.maxCombo = world.combo.count;
        const powerGain = hit.from === "spidey" ? (hit.source === "web" ? 1.2 : 2.6) : 0.4;
        p.addPower(powerGain);
        if (world.buddy) p.addTeam((hit.source === "web" ? 1 : 2) * p.stats.team);
        world.addScore(Math.round(dealt * 3 * (1 + Math.min(world.combo.count, 30) * 0.05)));
      } else if (hit.from === "buddy" && world.buddy) {
        p.addTeam(0.9 * p.stats.team);
        world.addScore(Math.round(dealt * 2));
      }
      if (!hit.quiet) {
        const heavy = hit.heavy || dealt >= 25;
        FX().spark(cx, cy, hit.color || (hit.source === "web" ? "#e8f4ff" : "#ffe27a"), heavy ? 12 : 7, heavy ? 380 : 260);
        FX().number(cx, cy - 14, Math.round(dealt), hit.crit ? "#ffd23f" : "#ffffff", heavy ? 18 : 14);
        if (hit.source !== "web") {
          if (heavy || Math.random() < 0.28) FX().comic(cx, cy - 34, heavy ? "big" : "hit", heavy ? 1.15 : 0.9);
          FX().stop(heavy ? 0.075 : 0.035);
          FX().shake(heavy ? 6 : 2.5, 0.12);
          SW.Audio.sfx(heavy ? "hitHeavy" : hit.kick ? "kick" : "punch");
          SW.Input.vibrate(heavy ? 30 : 12);
        } else SW.Audio.sfx("webhit");
      }
      return dealt;
    },

    // Melee box against every hittable target. hitSet prevents hitting the same target twice per swing.
    melee(world, box, hit, hitSet) {
      const list = world.hittables();
      let n = 0;
      for (let i = 0; i < list.length; i++) {
        const t = list[i];
        if (t.dead || (hitSet && hitSet.has(t))) continue;
        if (!U.overlap(box, t)) continue;
        if (hitSet) hitSet.add(t);
        const h = Object.assign({}, hit);
        h.dir = hit.dir || U.sign(t.x + t.w / 2 - (box.x + box.w / 2));
        if (this.hit(world, t, h) > 0 || hit.countBlocked) n++;
      }
      return n;
    },

    // Area damage around a point.
    area(world, x, y, r, hit) {
      const list = world.hittables();
      let n = 0;
      for (let i = 0; i < list.length; i++) {
        const t = list[i];
        if (t.dead) continue;
        if (!SW.Collision.circleRect(x, y, r, t)) continue;
        const h = Object.assign({}, hit);
        h.dir = U.sign(t.x + t.w / 2 - x);
        if (this.hit(world, t, h) > 0) n++;
      }
      return n;
    },

    // ---------- projectiles ----------
    // cfg: {x, y, vx, vy, kind, team, dmg, r, life, g, color, web, pierce, homing, ghost, ...}
    spawn(cfg) {
      const s = this.shots.get();
      if (!s) return null;
      s.x = cfg.x;
      s.y = cfg.y;
      s.vx = cfg.vx || 0;
      s.vy = cfg.vy || 0;
      s.kind = cfg.kind || "pellet";
      s.team = cfg.team || "enemy";
      s.dmg = cfg.dmg || 8;
      s.r = cfg.r || 6;
      s.life = s.max = cfg.life || 3;
      s.g = cfg.g || 0;
      s.color = cfg.color || "#ff6a4a";
      s.web = cfg.web || 0;
      s.pierce = cfg.pierce || 0;
      s.homing = cfg.homing || 0;
      s.ghost = !!cfg.ghost;
      s.blast = cfg.blast || 0;
      s.puddle = cfg.puddle || null;
      s.returnTo = cfg.returnTo || null;
      s.from = cfg.from || (s.team === "player" ? "spidey" : "enemy");
      s.stun = cfg.stun || 0;
      s.slow = cfg.slow || 0;
      s.kb = cfg.kb === undefined ? 120 : cfg.kb;
      s.heavy = !!cfg.heavy;
      s.unblockable = !!cfg.unblockable;
      s.hitSet = s.hitSet || new Set();
      s.hitSet.clear();
      s.t = 0;
      s.rot = 0;
      s.ground = !!cfg.ground;
      s.h = cfg.h || 0;
      s.onHit = cfg.onHit || null;
      s.owner = cfg.owner || null;
      s.source = cfg.source || (cfg.kind === "web" ? "web" : "shot");
      return s;
    },

    update(world, dt) {
      const p = world.player;
      const P = SW.Physics;
      this.shots.each((s) => {
        s.t += dt;
        s.life -= dt;
        if (s.life <= 0) return this.expire(world, s, false);
        if (s.homing && s.team === "enemy") {
          const tx = p.x + p.w / 2;
          const ty = p.y + p.h / 2;
          const a = Math.atan2(ty - s.y, tx - s.x);
          const sp = Math.hypot(s.vx, s.vy) || 200;
          const cur = Math.atan2(s.vy, s.vx);
          let da = a - cur;
          while (da > Math.PI) da -= Math.PI * 2;
          while (da < -Math.PI) da += Math.PI * 2;
          const na = cur + U.clamp(da, -s.homing * dt, s.homing * dt);
          s.vx = Math.cos(na) * sp;
          s.vy = Math.sin(na) * sp;
        }
        if (s.returnTo && s.t > 0.55) {
          // boomerangs curve back to their thrower
          const o = s.returnTo;
          if (o.dead) return this.expire(world, s, false);
          const ox = o.x + o.w / 2;
          const oy = o.y + o.h / 3;
          const a = Math.atan2(oy - s.y, ox - s.x);
          s.vx = U.lerp(s.vx, Math.cos(a) * 520, 1 - Math.pow(0.02, dt));
          s.vy = U.lerp(s.vy, Math.sin(a) * 520, 1 - Math.pow(0.02, dt));
          if (Math.hypot(ox - s.x, oy - s.y) < 30) return this.expire(world, s, false, true);
        }
        s.vy += s.g * dt;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.rot += dt * (s.kind === "boomerang" || s.kind === "disc" ? 16 : 4);
        // ground waves hug the floor and stop at edges
        if (s.ground) {
          const gb = P.groundBelow(world, s.x, s.y - 20, 60);
          if (gb === Infinity) return this.expire(world, s, false);
          s.y = s.y - 20 + gb;
        } else if (!s.ghost && P.solidAt(world, s.x, s.y)) {
          return this.expire(world, s, true);
        }
        if (s.kind === "fireball" && Math.random() < 0.5) FX().trail(s.x, s.y, "rgba(255,150,40,0.6)", 5, 0.2);
        if (s.kind === "web" && Math.random() < 0.4) FX().trail(s.x, s.y, "rgba(240,246,255,0.6)", 3, 0.15);
        if (s.team === "player") {
          // player webs cancel enemy pellets
          if (s.kind === "web") {
            this.shots.each((o) => {
              if (o.team === "enemy" && o.kind === "pellet" && Math.abs(o.x - s.x) < o.r + s.r && Math.abs(o.y - s.y) < o.r + s.r) {
                o.active = false;
                FX().webBits(o.x, o.y, 4);
              }
            });
          }
          const list = world.hittables();
          for (let i = 0; i < list.length; i++) {
            const t = list[i];
            if (t.dead || s.hitSet.has(t)) continue;
            if (!SW.Collision.circleRect(s.x, s.y, s.r, t)) continue;
            s.hitSet.add(t);
            this.hit(world, t, { dmg: s.dmg, dir: U.sign(s.vx || 1), kb: s.kb, web: s.web, stun: s.stun, source: s.source, from: s.from, heavy: s.heavy, x: s.x, y: s.y, color: s.color });
            if (s.onHit) s.onHit(world, s, t);
            if (s.pierce-- <= 0) return this.expire(world, s, true);
          }
        } else {
          const rect = { x: s.x - s.r, y: s.y - (s.h || s.r), w: s.r * 2, h: (s.h || s.r) * 2 };
          if (!p.dead && U.overlap(rect, p)) {
            const hurt = p.hurt(world, s.dmg, s.x, { kb: s.kb, slow: s.slow, unblockable: s.unblockable, kind: s.kind });
            if (hurt !== "dodged") {
              if (s.onHit) s.onHit(world, s, p);
              return this.expire(world, s, true);
            }
          }
          const b = world.buddy;
          if (b && !b.down && U.overlap(rect, b) && Math.random() < 0.5) {
            b.knock(world, U.sign(s.vx || 1));
            return this.expire(world, s, true);
          }
        }
      });
    },

    expire(world, s, hitSomething, caught) {
      s.active = false;
      if (s.blast) {
        FX().blast(s.x, s.y, s.blast, s.color);
        SW.Audio.sfx("boom", { vol: 0.7 });
        FX().shake(5, 0.2);
        if (s.team === "enemy") {
          const p = world.player;
          if (SW.Collision.circleRect(s.x, s.y, s.blast, p)) p.hurt(world, s.dmg, s.x, { kb: 260 });
        } else this.area(world, s.x, s.y, s.blast, { dmg: s.dmg, kb: 200, source: "blast", from: s.from, heavy: true });
      } else if (s.puddle && hitSomething) {
        const gb = SW.Physics.groundBelow(world, s.x, s.y - 10, 300);
        if (gb !== Infinity) world.addHazard({ x: s.x - 30, y: s.y - 10 + gb - 10, w: 60, h: 12, kind: s.puddle, life: 4, dmg: Math.max(4, s.dmg * 0.4) });
      } else if (hitSomething && !caught) {
        if (s.kind === "web") FX().webBits(s.x, s.y, 4);
        else FX().spark(s.x, s.y, s.color, 4, 140);
      }
    },

    draw(ctx, cam) {
      const x0 = cam.x - 40;
      const x1 = cam.x + SW.VIEW.w + 40;
      this.shots.each((s) => {
        if (s.x < x0 || s.x > x1) return;
        ctx.save();
        ctx.translate(s.x, s.y);
        switch (s.kind) {
          case "web": {
            const a = Math.atan2(s.vy, s.vx);
            ctx.rotate(a);
            ctx.strokeStyle = "rgba(240,246,255,0.7)";
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.moveTo(-26, 0);
            ctx.lineTo(0, 0);
            ctx.stroke();
            ctx.fillStyle = "#f6f9ff";
            ctx.strokeStyle = INK;
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.arc(0, 0, s.r, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            SW.Draw.web(ctx, 0, 0, s.r * 1.4, "rgba(200,215,240,0.9)", 6, 1, 0.8);
            break;
          }
          case "fireball":
          case "orb":
          case "pellet":
          case "bolt": {
            const g = ctx.createRadialGradient(0, 0, 0, 0, 0, s.r * 2.2);
            g.addColorStop(0, "#ffffff");
            g.addColorStop(0.35, s.color);
            g.addColorStop(1, "rgba(0,0,0,0)");
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.arc(0, 0, s.r * 2.2, 0, Math.PI * 2);
            ctx.fill();
            if (s.kind === "bolt") {
              ctx.strokeStyle = "#e8fbff";
              ctx.lineWidth = 2;
              ctx.beginPath();
              ctx.moveTo(-s.vx * 0.03, -s.vy * 0.03);
              ctx.lineTo(0, 0);
              ctx.stroke();
            }
            break;
          }
          case "bomb": {
            ctx.rotate(s.rot);
            ctx.fillStyle = s.color;
            ctx.strokeStyle = INK;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(0, 0, s.r, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.strokeStyle = U.shade(s.color, -0.4);
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(-s.r * 0.5, -s.r * 0.8);
            ctx.quadraticCurveTo(-s.r * 0.2, 0, -s.r * 0.5, s.r * 0.8);
            ctx.moveTo(s.r * 0.5, -s.r * 0.8);
            ctx.quadraticCurveTo(s.r * 0.2, 0, s.r * 0.5, s.r * 0.8);
            ctx.stroke();
            ctx.fillStyle = (s.t * 8) % 2 < 1 ? "#ffe94a" : "#ff6a3a";
            ctx.beginPath();
            ctx.arc(0, -s.r - 2, 2.5, 0, Math.PI * 2);
            ctx.fill();
            break;
          }
          case "boomerang":
          case "disc": {
            ctx.rotate(s.rot);
            ctx.fillStyle = s.color;
            ctx.strokeStyle = INK;
            ctx.lineWidth = 2;
            ctx.beginPath();
            if (s.kind === "disc") {
              ctx.ellipse(0, 0, s.r, s.r, 0, 0, Math.PI * 2);
              ctx.fill();
              ctx.stroke();
              ctx.fillStyle = "#fff";
              ctx.beginPath();
              ctx.arc(s.r * 0.3, 0, s.r * 0.3, 0, Math.PI * 2);
              ctx.fill();
            } else {
              ctx.moveTo(-s.r, -s.r * 0.2);
              ctx.quadraticCurveTo(0, -s.r * 1.2, s.r, -s.r * 0.2);
              ctx.lineTo(s.r * 0.7, s.r * 0.3);
              ctx.quadraticCurveTo(0, -s.r * 0.4, -s.r * 0.7, s.r * 0.3);
              ctx.closePath();
              ctx.fill();
              ctx.stroke();
            }
            break;
          }
          case "blade": {
            ctx.rotate(Math.atan2(s.vy, s.vx));
            ctx.fillStyle = s.color;
            ctx.strokeStyle = INK;
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.moveTo(s.r * 1.8, 0);
            ctx.lineTo(-s.r, -s.r * 0.6);
            ctx.lineTo(-s.r * 0.4, 0);
            ctx.lineTo(-s.r, s.r * 0.6);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
            break;
          }
          case "glob":
          case "rock": {
            ctx.rotate(s.rot);
            ctx.fillStyle = s.color;
            ctx.strokeStyle = INK;
            ctx.lineWidth = 2;
            ctx.beginPath();
            for (let i = 0; i < 7; i++) {
              const a = (i / 7) * Math.PI * 2;
              const rr = s.r * (s.kind === "rock" ? 0.8 + ((i * 37) % 5) * 0.06 : 0.9 + Math.sin(s.t * 12 + i) * 0.12);
              ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
            }
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
            break;
          }
          case "wave": {
            const h = s.h || 26;
            ctx.fillStyle = U.rgba(s.color.length === 7 ? s.color : "#ffffff", 0.75);
            ctx.strokeStyle = INK;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(-s.r, 0);
            ctx.quadraticCurveTo(-s.r * 0.2, -h * 1.6, s.r * U.sign(s.vx), -h * 0.2);
            ctx.lineTo(s.r, 0);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
            break;
          }
          case "ring": {
            ctx.strokeStyle = s.color;
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.ellipse(0, 0, s.r * 0.6, s.r, 0, 0, Math.PI * 2);
            ctx.stroke();
            ctx.beginPath();
            ctx.ellipse(0, 0, s.r * 0.35, s.r * 0.6, 0, 0, Math.PI * 2);
            ctx.stroke();
            break;
          }
          case "missile": {
            ctx.rotate(Math.atan2(s.vy, s.vx));
            ctx.fillStyle = "#b8c0cc";
            ctx.strokeStyle = INK;
            ctx.lineWidth = 1.5;
            SW.Draw.roundRect(ctx, -s.r * 1.4, -s.r * 0.45, s.r * 2.6, s.r * 0.9, s.r * 0.45);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = s.color;
            ctx.beginPath();
            ctx.arc(-s.r * 1.6, 0, s.r * 0.5 + Math.random() * 2, 0, Math.PI * 2);
            ctx.fill();
            break;
          }
          default: {
            ctx.fillStyle = s.color;
            ctx.beginPath();
            ctx.arc(0, 0, s.r, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        ctx.restore();
      });
    },
  };

  SW.Combat = Combat;
})(window.SW);
