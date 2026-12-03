/*
 * Physics: gravity, axis-separated collision against solid and one-way platforms, moving
 * platforms that carry riders, conveyor belts, crumbling and illusion platforms, and the
 * gravity zones used by the dimensional levels. Delta-time based throughout.
 */
(function (SW) {
  "use strict";
  const C = () => SW.Collision;

  const GRAVITY = 2100;

  function candidates(world, x0, x1) {
    const lvl = world.level;
    const list = lvl.grid.query(x0 - 64, x1 + 64);
    const movers = lvl.movers;
    for (let i = 0; i < movers.length; i++) {
      const m = movers[i];
      if (m.x < x1 + 64 && m.x + m.w > x0 - 64) list.push(m);
    }
    return list;
  }

  function isSolid(s) {
    return !s.off && !s.fake && s.type !== "deco";
  }

  const Physics = {
    GRAVITY,

    // Gravity scale and direction at a point (gravity zones).
    gravityAt(world, x, y) {
      const zones = world.level.zones;
      for (let i = 0; i < zones.length; i++) {
        const z = zones[i];
        if (x >= z.x && x <= z.x + z.w && y >= z.y && y <= z.y + z.h) return z;
      }
      return null;
    },

    moveBody(b, dt, world, opts = {}) {
      const prevBottom = b.y + b.h;
      const prevTop = b.y;
      // Ride the platform we stood on last step.
      if (b.ground && b.ground.dx !== undefined && b.onGround) {
        b.x += b.ground.dx;
        b.y += b.ground.dy;
      }
      if (b.ground && b.ground.conveyor && b.onGround) b.x += b.ground.conveyor * dt;
      const gdir = b.gdir || 1;
      if (!b.noGravity) {
        b.vy += GRAVITY * (b.gScale === undefined ? 1 : b.gScale) * gdir * dt;
        const maxFall = b.maxFall || 1150;
        if (b.vy * gdir > maxFall) b.vy = maxFall * gdir;
      }
      const wasGround = b.onGround;
      b.onGround = false;
      b.hitL = b.hitR = b.hitC = null;
      const ground = b.ground;
      b.ground = null;

      // ---- X ----
      b.x += b.vx * dt;
      let list = candidates(world, b.x, b.x + b.w);
      for (let i = 0; i < list.length; i++) {
        const s = list[i];
        if (s.type !== "solid" || !isSolid(s)) continue;
        if (!C().overlap(b, s)) continue;
        // Don't snag on the platform we're riding when it moves sideways.
        const overlapX = Math.min(b.x + b.w, s.x + s.w) - Math.max(b.x, s.x);
        const overlapY = Math.min(b.y + b.h, s.y + s.h) - Math.max(b.y, s.y);
        if (overlapY < 6 && s === ground) continue;
        if (overlapY <= 4 && overlapX > overlapY) continue; // resolved on Y instead
        if (b.x + b.w / 2 < s.x + s.w / 2) {
          b.x = s.x - b.w;
          b.hitR = s;
        } else {
          b.x = s.x + s.w;
          b.hitL = s;
        }
        if (!opts.keepVx) b.vx = 0;
      }

      // ---- Y ----
      b.y += b.vy * dt;
      list = candidates(world, b.x, b.x + b.w);
      for (let i = 0; i < list.length; i++) {
        const s = list[i];
        if (!isSolid(s)) continue;
        if (s.type === "oneway") {
          if (gdir < 0 || b.dropTimer > 0 || b.vy < 0) continue;
          const sy = s.y;
          if (b.x + b.w <= s.x + 2 || b.x >= s.x + s.w - 2) continue;
          const riding = s.dy !== undefined && wasGround && ground === s;
          if ((prevBottom <= sy + 2 || riding) && b.y + b.h >= sy) {
            b.y = sy - b.h;
            b.vy = 0;
            b.onGround = true;
            b.ground = s;
          }
          continue;
        }
        if (s.type !== "solid") continue;
        if (!C().overlap(b, s)) continue;
        if (b.vy > 0 || (b.vy === 0 && b.y + b.h / 2 < s.y + s.h / 2)) {
          b.y = s.y - b.h;
          if (gdir > 0) {
            b.onGround = true;
            b.ground = s;
          } else b.hitC = s;
        } else {
          b.y = s.y + s.h;
          if (gdir < 0) {
            b.onGround = true;
            b.ground = s;
          } else b.hitC = s;
        }
        b.vy = 0;
      }
      // Stay glued to a platform that's moving down.
      if (!b.onGround && wasGround && ground && ground.dy > 0 && b.vy >= 0 && gdir > 0 && isSolid(ground)) {
        const top = ground.y;
        if (b.x + b.w > ground.x && b.x < ground.x + ground.w && b.y + b.h >= top - 8 && b.y + b.h <= top + 2) {
          b.y = top - b.h;
          b.vy = 0;
          b.onGround = true;
          b.ground = ground;
        }
      }
      if (b.onGround && b.ground) {
        const s = b.ground;
        if (s.crumble && !s.crumbling) s.crumbling = s.crumble;
        if (s.fakeTouch) s.fakeTouch(world);
      }
      if (b.dropTimer > 0) b.dropTimer -= dt;
      b.prevTop = prevTop;
    },

    // Is there something solid at this point?
    solidAt(world, x, y, includeOneway) {
      const list = candidates(world, x - 1, x + 1);
      for (let i = 0; i < list.length; i++) {
        const s = list[i];
        if (!isSolid(s)) continue;
        if (s.type === "oneway" && !includeOneway) continue;
        if (x >= s.x && x <= s.x + s.w && y >= s.y && y <= s.y + s.h) return s;
      }
      return null;
    },

    // Distance down to the first surface (for enemy ledge checks). Infinity if none.
    groundBelow(world, x, y, max = 600) {
      const list = candidates(world, x - 1, x + 1);
      let best = Infinity;
      for (let i = 0; i < list.length; i++) {
        const s = list[i];
        if (!isSolid(s)) continue;
        if (x < s.x || x > s.x + s.w) continue;
        if (s.y >= y - 2 && s.y - y < best && s.y - y <= max) best = s.y - y;
      }
      return best;
    },

    // True when nothing solid blocks the line (web lines, line of sight).
    lineClear(world, x1, y1, x2, y2, ignore) {
      const list = candidates(world, Math.min(x1, x2), Math.max(x1, x2));
      for (let i = 0; i < list.length; i++) {
        const s = list[i];
        if (s.type !== "solid" || !isSolid(s) || s === ignore) continue;
        const t = C().segRect(x1, y1, x2, y2, s);
        if (t >= 0 && t < 0.97) return false;
      }
      return true;
    },

    // Climbable wall beside a body. dir: 1 right, -1 left. Returns the solid or null.
    wallBeside(world, b, dir) {
      const x = dir > 0 ? b.x + b.w + 2 : b.x - 2;
      const list = candidates(world, x - 1, x + 1);
      for (let i = 0; i < list.length; i++) {
        const s = list[i];
        if (!s.climb || !isSolid(s) || s.type !== "solid") continue;
        if (x >= s.x && x <= s.x + s.w && b.y + b.h * 0.3 < s.y + s.h && b.y + b.h * 0.6 > s.y) return s;
      }
      return null;
    },

    updateSolids(world, dt) {
      const lvl = world.level;
      const t = world.time;
      for (let i = 0; i < lvl.movers.length; i++) {
        const m = lvl.movers[i];
        const ox = m.x;
        const oy = m.y;
        if (m.path === "circle") {
          const a = m.phase + (t / m.period) * Math.PI * 2 * (m.dir || 1);
          m.x = m.cx + Math.cos(a) * m.r - m.w / 2;
          m.y = m.cy + Math.sin(a) * m.r;
        } else if (m.path === "train") {
          // runs one way across its track, then waits off-screen and comes back around
          const cyc = (t + m.phase) % m.period;
          const run = m.span / m.speed;
          // parked out of sight behind the first platform between runs
          m.x = cyc < run ? m.from + cyc * m.speed : m.from;
          m.started = cyc < run && !m.moving;
          m.moving = cyc < run;
        } else if (m.path === "elevator") {
          // waits at each end
          const cyc = ((t + m.phase) % m.period) / m.period;
          let k;
          if (cyc < 0.2) k = 0;
          else if (cyc < 0.5) k = SW.U.easeInOut((cyc - 0.2) / 0.3);
          else if (cyc < 0.7) k = 1;
          else k = 1 - SW.U.easeInOut((cyc - 0.7) / 0.3);
          m.x = m.ax + (m.bx - m.ax) * k;
          m.y = m.ay + (m.by - m.ay) * k;
        } else {
          const k = (Math.sin(((t + m.phase) / m.period) * Math.PI * 2) + 1) / 2;
          m.x = m.ax + (m.bx - m.ax) * k;
          m.y = m.ay + (m.by - m.ay) * k;
        }
        m.dx = m.x - ox;
        m.dy = m.y - oy;
        if (Math.abs(m.dx) > 200) m.dx = 0; // a train wrapping around
      }
      // crumbling, phasing and illusion platforms
      for (let i = 0; i < lvl.special.length; i++) {
        const s = lvl.special[i];
        if (s.crumbling > 0) {
          s.crumbling -= dt;
          s.shakeX = SW.U.rand(-1.5, 1.5);
          if (s.crumbling <= 0) {
            s.off = true;
            s.respawn = 3.5;
            SW.FX.debris(s.x + s.w / 2, s.y + 6, s.debris || "#8c7a64", 8);
            SW.Audio.sfx("break", { gap: 0.15 });
          }
        } else if (s.off && s.respawn > 0) {
          s.respawn -= dt;
          s.shakeX = 0;
          if (s.respawn <= 0) {
            s.off = false;
            s.crumbling = 0;
          }
        }
        if (s.phasePeriod) {
          const cyc = ((t + s.phaseOffset) % s.phasePeriod) / s.phasePeriod;
          s.off = cyc > s.phaseOn;
          s.blink = cyc > s.phaseOn - 0.12 && cyc <= s.phaseOn;
        }
      }
    },
  };

  SW.Physics = Physics;
})(window.SW);
