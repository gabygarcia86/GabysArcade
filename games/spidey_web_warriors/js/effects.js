/*
 * Effects: pooled particles, floating numbers, comic sound-effect words, screen shake,
 * hit-stop, flashes and slow motion. Quality settings scale the particle counts.
 */
(function (SW) {
  "use strict";
  const U = SW.U;
  const D = () => SW.Draw;

  const WORDS = {
    hit: ["POW!", "WHAM!", "BAM!", "THWACK!", "SMACK!", "KRAK!"],
    web: ["THWIP!", "THWIP!", "SPLAT!"],
    big: ["KA-POW!", "KRA-KOOM!", "WHAMMO!", "BLAMMO!"],
  };
  const WORD_COLORS = ["#ffd23f", "#ff5a4e", "#5ad1ff", "#ffffff", "#9dff6a"];

  const FX = {
    shakeEnabled: true,
    shakeAmt: 0,
    shakeTime: 0,
    sx: 0,
    sy: 0,
    hitstop: 0,
    slow: 0,
    slowScale: 1,
    flashColor: null,
    flashTime: 0,
    flashDur: 0,
    mult: 1,

    init() {
      this.parts = new SW.Pool(() => ({}), 400);
      this.floaters = new SW.Pool(() => ({}), 60);
    },

    setQuality(q) {
      this.mult = q === "low" ? 0.35 : q === "medium" ? 0.65 : 1;
      SW.Rig.glow = q !== "low";
    },

    clear() {
      this.parts.clear();
      this.floaters.clear();
      this.shakeAmt = this.shakeTime = this.hitstop = this.slow = this.flashTime = 0;
    },

    n(count) {
      return Math.max(1, Math.round(count * this.mult));
    },

    add(kind, x, y, vx, vy, life, size, color, extra) {
      const p = this.parts.get();
      if (!p) return null;
      p.kind = kind;
      p.x = x;
      p.y = y;
      p.vx = vx;
      p.vy = vy;
      p.life = p.max = life;
      p.size = size;
      p.color = color;
      p.g = extra && extra.g !== undefined ? extra.g : 0;
      p.rot = Math.random() * 6.28;
      p.vr = extra && extra.vr !== undefined ? extra.vr : U.rand(-8, 8);
      p.drag = extra && extra.drag !== undefined ? extra.drag : 0.9;
      p.add = !!(extra && extra.add);
      p.grow = extra && extra.grow !== undefined ? extra.grow : 0;
      return p;
    },

    // ---------- emitters ----------
    spark(x, y, color = "#ffe27a", count = 8, speed = 300) {
      for (let i = 0; i < this.n(count); i++) {
        const a = Math.random() * Math.PI * 2;
        const s = U.rand(0.3, 1) * speed;
        this.add("spark", x, y, Math.cos(a) * s, Math.sin(a) * s, U.rand(0.15, 0.35), U.rand(2, 4), color, { g: 300, drag: 0.88 });
      }
    },
    puff(x, y, color = "rgba(220,220,230,0.7)", count = 6, size = 10, up = 40) {
      for (let i = 0; i < this.n(count); i++) {
        this.add("puff", x + U.rand(-8, 8), y + U.rand(-6, 6), U.rand(-60, 60), U.rand(-up - 20, -up + 20), U.rand(0.4, 0.8), size * U.rand(0.6, 1.2), color, { grow: size * 1.4, drag: 0.92 });
      }
    },
    // Non-graphic "explosion": a bright pop of color, smoke and confetti-like sparks.
    blast(x, y, r = 40, color = "#ffb347") {
      this.ring(x, y, r * 1.6, color, 0.35, 6);
      this.add("glow", x, y, 0, 0, 0.3, r, color, { add: true, grow: r });
      this.puff(x, y, "rgba(90,80,100,0.55)", 8, r * 0.5, 30);
      this.spark(x, y, color, 14, r * 9);
      this.word(x, y - r * 0.6, U.pick(["KA-BOOM!", "FWOOSH!", "POOF!"]), 1.1);
    },
    debris(x, y, color = "#8a7f72", count = 8) {
      for (let i = 0; i < this.n(count); i++) {
        this.add("debris", x, y, U.rand(-260, 260), U.rand(-420, -120), U.rand(0.5, 1), U.rand(3, 7), color, { g: 1400, drag: 0.99 });
      }
    },
    webBits(x, y, count = 6) {
      for (let i = 0; i < this.n(count); i++) {
        const a = Math.random() * Math.PI * 2;
        this.add("strand", x, y, Math.cos(a) * U.rand(60, 200), Math.sin(a) * U.rand(60, 200), U.rand(0.3, 0.6), U.rand(5, 10), "#f4f6ff", { g: 200, drag: 0.9 });
      }
    },
    ring(x, y, r, color = "#fff", life = 0.3, width = 3) {
      const p = this.add("ring", x, y, 0, 0, life, r, color);
      if (p) p.w = width;
    },
    glow(x, y, r, color, life = 0.25) {
      this.add("glow", x, y, 0, 0, life, r, color, { add: true, grow: r * 0.5 });
    },
    trail(x, y, color, size = 6, life = 0.25) {
      this.add("dot", x, y, 0, 0, life, size, color, { drag: 1 });
    },
    drip(x, y, color, count = 3) {
      for (let i = 0; i < this.n(count); i++) this.add("dot", x + U.rand(-6, 6), y, U.rand(-30, 30), U.rand(-60, 0), U.rand(0.4, 0.8), U.rand(2, 4), color, { g: 900, drag: 0.98 });
    },
    leaves(x, y, color = "#5c9a3a", count = 5) {
      for (let i = 0; i < this.n(count); i++) this.add("leaf", x + U.rand(-20, 20), y + U.rand(-10, 10), U.rand(-80, 80), U.rand(-120, -20), U.rand(0.8, 1.4), U.rand(3, 5), color, { g: 160, drag: 0.96 });
    },
    bolt(x1, y1, x2, y2, color = "#9ff3ff", life = 0.14) {
      const p = this.add("bolt", x1, y1, 0, 0, life, 2, color);
      if (p) {
        p.x2 = x2;
        p.y2 = y2;
        p.seed = Math.random() * 1000;
      }
    },
    stars(x, y) {
      for (let i = 0; i < 3; i++) this.add("star", x, y, 0, 0, 0.9, 4, "#ffe04a", { drag: 1 });
    },

    // ---------- floating words and numbers ----------
    number(x, y, value, color = "#fff", size = 15) {
      const f = this.floaters.get();
      if (!f) return;
      f.kind = "num";
      f.x = x + U.rand(-6, 6);
      f.y = y;
      f.text = String(value);
      f.color = color;
      f.size = size;
      f.life = f.max = 0.8;
      f.vy = -70;
    },
    word(x, y, text, scale = 1, color) {
      const f = this.floaters.get();
      if (!f) return;
      f.kind = "word";
      f.x = x + U.rand(-10, 10);
      f.y = y;
      f.text = text;
      f.color = color || U.pick(WORD_COLORS);
      f.size = 22 * scale;
      f.life = f.max = 0.55;
      f.vy = -40;
      f.rot = U.rand(-0.25, 0.25);
    },
    comic(x, y, kind = "hit", scale = 1) {
      this.word(x, y, U.pick(WORDS[kind] || WORDS.hit), scale);
    },
    label(x, y, text, color = "#ffd23f", size = 14, life = 1.2) {
      const f = this.floaters.get();
      if (!f) return;
      f.kind = "num";
      f.x = x;
      f.y = y;
      f.text = text;
      f.color = color;
      f.size = size;
      f.life = f.max = life;
      f.vy = -40;
    },

    // ---------- screen effects ----------
    shake(amount, time = 0.25) {
      if (!this.shakeEnabled) return;
      this.shakeAmt = Math.max(this.shakeAmt, amount);
      this.shakeTime = Math.max(this.shakeTime, time);
    },
    stop(time) {
      this.hitstop = Math.max(this.hitstop, time);
    },
    flash(color, time = 0.15) {
      this.flashColor = color;
      this.flashTime = this.flashDur = time;
    },
    slowmo(time, scale = 0.35) {
      this.slow = Math.max(this.slow, time);
      this.slowScale = scale;
    },

    // Returns the time scale the world should use this step.
    timeScale(dt) {
      if (this.hitstop > 0) {
        this.hitstop -= dt;
        return 0.05;
      }
      if (this.slow > 0) {
        this.slow -= dt;
        return this.slowScale;
      }
      return 1;
    },

    update(dt) {
      if (this.shakeTime > 0) {
        this.shakeTime -= dt;
        const a = this.shakeAmt * Math.min(1, this.shakeTime * 5);
        this.sx = U.rand(-a, a);
        this.sy = U.rand(-a, a);
        if (this.shakeTime <= 0) this.shakeAmt = this.sx = this.sy = 0;
      }
      if (this.flashTime > 0) this.flashTime -= dt;
      this.parts.each((p) => {
        p.life -= dt;
        if (p.life <= 0) {
          p.active = false;
          return;
        }
        p.vy += p.g * dt;
        const d = Math.pow(p.drag, dt * 60);
        p.vx *= d;
        p.vy *= d;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rot += p.vr * dt;
        p.size += p.grow * dt;
      });
      this.floaters.each((f) => {
        f.life -= dt;
        if (f.life <= 0) f.active = false;
        f.y += f.vy * dt;
        f.vy *= 0.92;
      });
    },

    // World-space particles; the camera transform is already applied.
    draw(ctx, cam) {
      const x0 = cam.x - 50;
      const x1 = cam.x + SW.VIEW.w + 50;
      ctx.save();
      this.parts.each((p) => {
        if (p.x < x0 || p.x > x1) return;
        const k = p.life / p.max;
        switch (p.kind) {
          case "spark":
            ctx.strokeStyle = p.color;
            ctx.globalAlpha = Math.min(1, k * 2);
            ctx.lineWidth = p.size * 0.6;
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(p.x - p.vx * 0.03, p.y - p.vy * 0.03);
            ctx.stroke();
            break;
          case "puff":
            ctx.globalAlpha = k * 0.8;
            ctx.fillStyle = p.color;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
            ctx.fill();
            break;
          case "debris":
            ctx.globalAlpha = Math.min(1, k * 3);
            ctx.fillStyle = p.color;
            ctx.save();
            ctx.translate(p.x, p.y);
            ctx.rotate(p.rot);
            ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.7);
            ctx.restore();
            break;
          case "strand":
            ctx.globalAlpha = k;
            ctx.strokeStyle = p.color;
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.quadraticCurveTo(p.x + Math.cos(p.rot) * p.size, p.y + Math.sin(p.rot) * p.size, p.x + p.size, p.y + p.size * 0.3);
            ctx.stroke();
            break;
          case "ring":
            ctx.globalAlpha = k;
            ctx.strokeStyle = p.color;
            ctx.lineWidth = p.w * k + 0.5;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.size * (1 - k * 0.85), 0, Math.PI * 2);
            ctx.stroke();
            break;
          case "glow": {
            ctx.globalAlpha = k * 0.85;
            ctx.globalCompositeOperation = "lighter";
            const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, Math.max(1, p.size));
            g.addColorStop(0, p.color);
            g.addColorStop(1, "rgba(0,0,0,0)");
            ctx.fillStyle = g;
            ctx.fillRect(p.x - p.size, p.y - p.size, p.size * 2, p.size * 2);
            ctx.globalCompositeOperation = "source-over";
            break;
          }
          case "dot":
            ctx.globalAlpha = k;
            ctx.fillStyle = p.color;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.size * (0.4 + k * 0.6), 0, Math.PI * 2);
            ctx.fill();
            break;
          case "leaf":
            ctx.globalAlpha = Math.min(1, k * 2);
            ctx.fillStyle = p.color;
            ctx.save();
            ctx.translate(p.x, p.y);
            ctx.rotate(p.rot);
            ctx.beginPath();
            ctx.ellipse(0, 0, p.size, p.size * 0.45, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
            break;
          case "bolt": {
            ctx.globalAlpha = k;
            ctx.strokeStyle = p.color;
            ctx.lineWidth = 2.5;
            ctx.shadowColor = p.color;
            ctx.shadowBlur = SW.Rig.glow ? 10 : 0;
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            const segs = 7;
            const rnd = U.rng(Math.floor(p.seed + p.life * 60));
            for (let i = 1; i < segs; i++) {
              const t = i / segs;
              ctx.lineTo(U.lerp(p.x, p.x2, t) + (rnd() - 0.5) * 22, U.lerp(p.y, p.y2, t) + (rnd() - 0.5) * 22);
            }
            ctx.lineTo(p.x2, p.y2);
            ctx.stroke();
            ctx.shadowBlur = 0;
            break;
          }
          case "star": {
            const a = (1 - k) * 8 + p.rot;
            ctx.globalAlpha = Math.min(1, k * 2);
            D().burst(ctx, p.x + Math.cos(a) * 14, p.y - 6 + Math.sin(a) * 5, 4, 5, p.color, null, 0.45);
            break;
          }
        }
      });
      ctx.globalAlpha = 1;
      this.floaters.each((f) => {
        const k = f.life / f.max;
        ctx.globalAlpha = Math.min(1, k * 3);
        if (f.kind === "word") {
          ctx.save();
          ctx.translate(f.x, f.y);
          ctx.rotate(f.rot);
          const s = 1 + (1 - k) * 0.3 + (k > 0.85 ? (k - 0.85) * 3 : 0);
          ctx.scale(s, s);
          D().text(ctx, f.text, 0, 0, { size: f.size, color: f.color, align: "center", base: "middle", strokeW: 5 });
          ctx.restore();
        } else {
          D().text(ctx, f.text, f.x, f.y, { size: f.size, color: f.color, align: "center", base: "middle", strokeW: 3.5 });
        }
      });
      ctx.restore();
    },

    // Screen-space overlays.
    drawScreen(ctx) {
      if (this.flashTime > 0 && this.flashColor) {
        ctx.globalAlpha = (this.flashTime / this.flashDur) * 0.6;
        ctx.fillStyle = this.flashColor;
        ctx.fillRect(0, 0, SW.VIEW.w, SW.VIEW.h);
        ctx.globalAlpha = 1;
      }
    },
  };

  SW.FX = FX;
})(window.SW);
