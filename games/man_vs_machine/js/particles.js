/*
 * Pooled particle system. Particles live in world space (x, y, z) so they sit correctly in
 * the isometric scene. Quality settings cap how many can exist at once.
 */
(function (M) {
  "use strict";
  const TAU = M.TAU;

  const P = {
    pool: null,
    limit: 1500,
    init(limit) {
      this.limit = limit;
      this.pool = new M.Pool(() => ({ active: false }), limit);
    },
    setLimit(limit) {
      this.init(limit);
    },
    clear() {
      if (this.pool) this.pool.clear();
    },
    spawn(kind, x, y, z, o = {}) {
      const p = this.pool.get();
      if (!p) return null;
      p.kind = kind;
      p.x = x; p.y = y; p.z = z;
      p.vx = o.vx || 0; p.vy = o.vy || 0; p.vz = o.vz || 0;
      p.life = p.max = o.life || 0.5;
      p.size = o.size || 3;
      p.grow = o.grow || 0;
      p.color = o.color || "#ffffff";
      p.grav = o.grav === undefined ? (kind === "debris" || kind === "shell" ? 420 : 0) : o.grav;
      p.drag = o.drag === undefined ? 2 : o.drag;
      p.rot = Math.random() * TAU;
      p.vr = o.vr || (Math.random() - 0.5) * 12;
      p.alpha = o.alpha || 1;
      p.shape = o.shape || 0;
      return p;
    },

    /* ---------- presets ---------- */
    sparks(x, y, z, n, color, speed = 260, life = 0.35) {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * TAU, s = speed * (0.3 + Math.random() * 0.8);
        this.spawn("spark", x, y, z, { vx: Math.cos(a) * s, vy: Math.sin(a) * s, vz: Math.random() * s * 0.6, life: life * (0.5 + Math.random()), size: 1.5 + Math.random(), color, drag: 3, grav: 300 });
      }
    },
    directional(x, y, z, ang, spread, n, color, speed = 300) {
      for (let i = 0; i < n; i++) {
        const a = ang + (Math.random() - 0.5) * spread, s = speed * (0.4 + Math.random() * 0.8);
        this.spawn("spark", x, y, z, { vx: Math.cos(a) * s, vy: Math.sin(a) * s, vz: (Math.random() - 0.3) * 100, life: 0.2 + Math.random() * 0.25, size: 1.5, color, drag: 4, grav: 200 });
      }
    },
    smoke(x, y, z, n, size = 10, color = "#3a3a3a", life = 1.2) {
      for (let i = 0; i < n; i++) {
        this.spawn("smoke", x + (Math.random() - 0.5) * size, y + (Math.random() - 0.5) * size, z, {
          vx: (Math.random() - 0.5) * 30, vy: (Math.random() - 0.5) * 30, vz: 20 + Math.random() * 30,
          life: life * (0.6 + Math.random() * 0.6), size: size * (0.5 + Math.random() * 0.5), grow: size * 1.4, color, drag: 1.2,
        });
      }
    },
    fire(x, y, z, n, size = 8) {
      for (let i = 0; i < n; i++) {
        this.spawn("fire", x + (Math.random() - 0.5) * size, y + (Math.random() - 0.5) * size, z, {
          vx: (Math.random() - 0.5) * 60, vy: (Math.random() - 0.5) * 60, vz: 30 + Math.random() * 60,
          life: 0.3 + Math.random() * 0.4, size: size * (0.6 + Math.random() * 0.6), color: Math.random() < 0.5 ? "#ffb03a" : "#ff6a1a", drag: 2,
        });
      }
    },
    debris(x, y, z, n, colors, speed = 220) {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * TAU, s = speed * (0.3 + Math.random() * 0.8);
        this.spawn("debris", x, y, z + 5, {
          vx: Math.cos(a) * s, vy: Math.sin(a) * s, vz: 120 + Math.random() * 220, life: 1 + Math.random() * 0.8,
          size: 2 + Math.random() * 4, color: colors[i % colors.length], drag: 0.8, shape: Math.floor(Math.random() * 3),
        });
      }
    },
    glowDot(x, y, z, color, size, life, vx = 0, vy = 0, vz = 0) {
      return this.spawn("glow", x, y, z, { vx, vy, vz, size, life, color, drag: 1 });
    },
    explosion(x, y, z, scale, color = "#ff8a2a") {
      const q = M.Game.quality;
      const k = q === "low" ? 0.5 : q === "medium" ? 0.75 : 1;
      this.spawn("flash", x, y, z + 8, { size: 40 * scale, life: 0.18, color: "#fff2c0", drag: 0 });
      this.fire(x, y, z + 6, Math.round(14 * scale * k), 10 * scale);
      this.smoke(x, y, z + 10, Math.round(8 * scale * k), 14 * scale, "#2e2a28", 1.4);
      this.sparks(x, y, z + 6, Math.round(16 * scale * k), color, 340 * Math.sqrt(scale));
      this.debris(x, y, z, Math.round(6 * scale * k), ["#3a3a3a", "#5a5a5a", "#2a2420"], 200 * Math.sqrt(scale));
    },

    update(dt, arena) {
      const pool = this.pool.items;
      for (let i = 0; i < pool.length; i++) {
        const p = pool[i];
        if (!p.active) continue;
        p.life -= dt;
        if (p.life <= 0) { p.active = false; continue; }
        const dr = Math.max(0, 1 - p.drag * dt);
        p.vx *= dr; p.vy *= dr;
        p.vz -= p.grav * dt;
        p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
        p.rot += p.vr * dt;
        if (p.z < 0) {
          if (p.kind === "debris" || p.kind === "shell") {
            p.z = 0;
            p.vz = -p.vz * 0.35;
            p.vx *= 0.6; p.vy *= 0.6; p.vr *= 0.5;
          } else if (p.kind === "spark") {
            p.z = 0;
            p.vz = -p.vz * 0.3;
          } else p.z = 0;
        }
        if (p.grow) p.size += p.grow * dt;
      }
    },

    // Smoke and debris draw normally; sparks, fire and glows draw additively.
    render(g, view, additive) {
      const pool = this.pool.items;
      if (additive) g.globalCompositeOperation = "lighter";
      for (let i = 0; i < pool.length; i++) {
        const p = pool[i];
        if (!p.active) continue;
        const add = p.kind === "spark" || p.kind === "fire" || p.kind === "glow" || p.kind === "flash";
        if (add !== additive) continue;
        const sx = p.x - p.y, sy = (p.x + p.y) * 0.5 - p.z;
        if (sx < view.x0 || sx > view.x1 || sy < view.y0 || sy > view.y1) continue;
        const k = p.life / p.max;
        switch (p.kind) {
          case "spark": {
            const vsx = p.vx - p.vy, vsy = (p.vx + p.vy) * 0.5 - p.vz;
            g.globalAlpha = Math.min(1, k * 1.5);
            g.strokeStyle = p.color;
            g.lineWidth = p.size;
            g.beginPath();
            g.moveTo(sx, sy);
            g.lineTo(sx - vsx * 0.03, sy - vsy * 0.03);
            g.stroke();
            break;
          }
          case "fire":
          case "glow": {
            g.globalAlpha = p.kind === "fire" ? k : Math.min(1, k * 2) * p.alpha;
            const s = p.size * (p.kind === "fire" ? 0.6 + k * 0.8 : 1);
            g.drawImage(M.glowSprite(p.color), sx - s * 2, sy - s * 2, s * 4, s * 4);
            break;
          }
          case "flash": {
            g.globalAlpha = k;
            const s = p.size * (1.5 - k * 0.5);
            g.drawImage(M.glowSprite(p.color), sx - s * 2, sy - s * 2, s * 4, s * 4);
            break;
          }
          case "smoke": {
            g.globalAlpha = Math.min(0.5, k * 0.6) * p.alpha;
            g.fillStyle = p.color;
            g.beginPath();
            g.arc(sx, sy, p.size, 0, TAU);
            g.fill();
            break;
          }
          case "debris":
          case "shell": {
            g.globalAlpha = Math.min(1, k * 3);
            g.save();
            g.translate(sx, sy);
            g.rotate(p.rot);
            g.fillStyle = p.color;
            const s = p.size;
            if (p.shape === 0) g.fillRect(-s, -s * 0.5, s * 2, s);
            else {
              g.beginPath();
              g.moveTo(-s, -s * 0.6);
              g.lineTo(s, -s * 0.2);
              g.lineTo(s * 0.2, s * 0.8);
              g.closePath();
              g.fill();
            }
            g.restore();
            break;
          }
        }
      }
      g.globalAlpha = 1;
      g.globalCompositeOperation = "source-over";
    },
  };

  M.Particles = P;
})(window.MVM);
