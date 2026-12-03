/*
 * Web swinging: picks the best overhead anchor, then simulates a rope. The rope only pulls
 * (it can go slack), gravity and the player's pumping build momentum, Up/Down reel the
 * line in and out, and letting go launches Spidey with the speed he's built.
 */
(function (SW) {
  "use strict";
  const U = SW.U;
  const MIN_LEN = 100;
  const MAX_LEN = 470;
  const REACH = 500;

  const WebSwing = {
    REACH,

    // The best anchor for a swing right now, or null.
    findAnchor(world, p) {
      const cx = p.x + p.w / 2;
      const cy = p.y + p.h / 2;
      const anchors = world.level.anchors;
      let best = null;
      let bestScore = -Infinity;
      const face = p.face;
      for (let i = 0; i < anchors.length; i++) {
        const a = anchors[i];
        if (a.off) continue;
        const dx = a.x - cx;
        const dy = a.y - cy;
        if (dy > -60 * (p.gdir || 1) && (p.gdir || 1) > 0) continue; // must be overhead
        if ((p.gdir || 1) < 0 && dy < 60) continue;
        const d = Math.hypot(dx, dy);
        if (d < 90 || d > REACH) continue;
        if (Math.abs(dx) > 430) continue;
        // prefer anchors ahead, fairly high, at a comfortable length
        let score = dx * face * 0.9 + Math.abs(dy) * 0.35 - Math.abs(d - 290) * 0.45;
        if (dx * face < -60) score -= 260;
        if (score > bestScore && SW.Physics.lineClear(world, cx, cy, a.x, a.y + 4)) {
          bestScore = score;
          best = a;
        }
      }
      return best;
    },

    attach(world, p, a) {
      const cx = p.x + p.w / 2;
      const cy = p.y + p.h / 2;
      const d = Math.hypot(a.x - cx, a.y - cy);
      const len = U.clamp(d * 0.96, MIN_LEN, MAX_LEN);
      // Keep the bottom of the arc above street level so swings over gaps stay on screen.
      // A longer line is reeled in smoothly rather than snapping.
      const maxLen = (p.gdir || 1) > 0 ? Math.max(MIN_LEN, Math.min(MAX_LEN, SW.GY - 50 - a.y)) : MAX_LEN;
      p.swing = { ax: a.x, ay: a.y, len, maxLen, t: 0, anchor: a, dist: 0, startX: cx };
      // Remove the part of the velocity that points away from the anchor.
      const nx = (cx - a.x) / d;
      const ny = (cy - a.y) / d;
      const vr = p.vx * nx + p.vy * ny;
      if (vr > 0) {
        p.vx -= nx * vr;
        p.vy -= ny * vr;
      }
      // a little starting push so short hops still swing
      p.vx += p.face * 120;
      SW.Audio.sfx("thwip");
      SW.FX.webBits(a.x, a.y, 3);
      SW.Save.data.stats.swings++;
      world.event("swing");
    },

    // One physics step while attached. Returns false when the swing ended.
    step(world, p, dt, input) {
      const s = p.swing;
      const st = p.stats;
      s.t += dt;
      const gdir = p.gdir || 1;
      let cx = p.x + p.w / 2;
      let cy = p.y + p.h / 2;
      let dx = cx - s.ax;
      let dy = cy - s.ay;
      let L = Math.hypot(dx, dy) || 1;
      // tangent pointing "forward-right" at the bottom of the arc
      const tx = (dy / L) * gdir;
      const ty = (-dx / L) * gdir;
      const below = U.clamp((dy * gdir) / L, 0, 1);
      // gravity
      p.vy += SW.Physics.GRAVITY * (p.gScale || 1) * gdir * dt;
      // pumping
      const axis = input.axis;
      const pump = 1050 * st.swing * (0.35 + 0.65 * below);
      if (axis) {
        p.vx += tx * axis * pump * dt;
        p.vy += ty * axis * pump * dt;
        p.face = axis > 0 ? 1 : -1;
      } else {
        // gentle assist in the direction already travelling
        const vt = p.vx * tx + p.vy * ty;
        const dir = Math.sign(vt) || p.face;
        p.vx += tx * dir * 380 * below * dt;
        p.vy += ty * dir * 380 * below * dt;
      }
      // reel in / out
      if (input.held("up")) s.len = Math.max(MIN_LEN, s.len - 260 * dt);
      else if (input.held("down")) s.len = Math.min(s.maxLen, s.len + 260 * dt);
      if (s.len > s.maxLen) s.len = Math.max(s.maxLen, s.len - 520 * dt);
      // speed cap
      const sp = Math.hypot(p.vx, p.vy);
      const cap = 1120 * st.swing;
      if (sp > cap) {
        p.vx *= cap / sp;
        p.vy *= cap / sp;
      }
      // move with collisions (gravity already applied)
      p.noGravity = true;
      SW.Physics.moveBody(p, dt, world, { keepVx: false });
      p.noGravity = false;
      // rope constraint
      cx = p.x + p.w / 2;
      cy = p.y + p.h / 2;
      dx = cx - s.ax;
      dy = cy - s.ay;
      L = Math.hypot(dx, dy) || 1;
      if (L > s.len) {
        const nx = dx / L;
        const ny = dy / L;
        p.x += -nx * (L - s.len);
        p.y += -ny * (L - s.len);
        const vr = p.vx * nx + p.vy * ny;
        if (vr > 0) {
          p.vx -= nx * vr;
          p.vy -= ny * vr;
        }
      }
      s.dist += Math.abs(p.vx) * dt;
      p.swingRot = Math.atan2(-dx, dy * gdir) * p.face * gdir;
      // end conditions
      if (p.onGround) return false;
      if ((s.ay - cy) * gdir > 30) return false; // swung up and over the anchor
      if (s.t > 6) return false;
      return true;
    },

    release(world, p, jump) {
      const s = p.swing;
      if (!s) return;
      p.swing = null;
      const gdir = p.gdir || 1;
      // release boost: keep momentum and add some lift
      const boost = 1.08;
      p.vx *= boost;
      p.vy = Math.min(p.vy, 0) * boost - (jump ? 420 : 170) * gdir;
      if (Math.abs(p.vx) < 150) p.vx = p.face * 150;
      p.airJumps = 1;
      p.flipT = 0.4;
      const st = SW.Save.data.stats;
      st.longestSwing = Math.max(st.longestSwing, Math.round(s.dist));
      SW.Audio.sfx("swing", { vol: 0.8 });
      world.event("swingRelease", { dist: s.dist });
    },

    // The web line from Spidey's hand to the anchor.
    draw(ctx, p) {
      const s = p.swing;
      if (!s) return;
      const cx = p.x + p.w / 2;
      const cy = p.y + p.h / 2;
      const dx = s.ax - cx;
      const dy = s.ay - cy;
      const L = Math.hypot(dx, dy) || 1;
      const hx = cx + (dx / L) * 22;
      const hy = cy + (dy / L) * 22;
      const slack = Math.max(0, s.len - L);
      const mx = (hx + s.ax) / 2 + slack * 0.2;
      const my = (hy + s.ay) / 2 + slack * 0.6;
      ctx.save();
      ctx.lineCap = "round";
      ctx.strokeStyle = "rgba(20,14,30,0.55)";
      ctx.lineWidth = 3.4;
      ctx.beginPath();
      ctx.moveTo(hx, hy);
      ctx.quadraticCurveTo(mx, my, s.ax, s.ay);
      ctx.stroke();
      ctx.strokeStyle = "#f4f7ff";
      ctx.lineWidth = 1.8;
      ctx.stroke();
      SW.Draw.web(ctx, s.ax, s.ay, 7, "rgba(240,246,255,0.9)", 6, 1, 1);
      ctx.restore();
    },

    // A thin hint ring on the anchor a swing would use.
    drawHint(ctx, world, p, t) {
      if (p.swing || p.onGround || !SW.Save.data.settings.hints) return;
      const a = this.findAnchor(world, p);
      p.hintAnchor = a;
      if (!a) return;
      ctx.save();
      ctx.strokeStyle = `rgba(255,255,255,${0.35 + Math.sin(t * 8) * 0.2})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(a.x, a.y, 11 + Math.sin(t * 8) * 2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    },
  };

  SW.WebSwing = WebSwing;
})(window.SW);
