/*
 * One pooled particle system shared by every mini-game. Particles and floating text are
 * recycled from fixed arrays, so the hot update loop never allocates. The pool is smaller
 * on low-end devices and with Reduced Motion on.
 */
import { TAU } from "./draw.js";

export class ParticleSystem {
  constructor(max = 600) {
    this.setMax(max);
    this.texts = Array.from({ length: 24 }, () => ({ alive: false, x: 0, y: 0, vy: 0, life: 0, max: 1, str: "", color: "#fff", size: 18 }));
    this.scale = 1;
  }

  setMax(max) {
    this.max = max;
    this.pool = Array.from({ length: max }, () => ({
      alive: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, max: 1, size: 4, color: "#fff", g: 0, drag: 0, kind: 0, spin: 0, rot: 0,
    }));
    this.cursor = 0;
  }

  clear() {
    for (const p of this.pool) p.alive = false;
    for (const t of this.texts) t.alive = false;
  }

  spawn() {
    for (let i = 0; i < this.max; i++) {
      const idx = (this.cursor + i) % this.max;
      const p = this.pool[idx];
      if (!p.alive) {
        this.cursor = (idx + 1) % this.max;
        return p;
      }
    }
    const p = this.pool[this.cursor];
    this.cursor = (this.cursor + 1) % this.max;
    return p;
  }

  /**
   * Burst of particles. kind: 0 square, 1 circle, 2 spark (line), 3 ring
   */
  burst(x, y, n = 12, colors = ["#fff"], o = {}) {
    n = Math.max(1, Math.round(n * this.scale));
    const speed = o.speed ?? 180;
    for (let i = 0; i < n; i++) {
      const p = this.spawn();
      const a = o.angle !== undefined ? o.angle + (Math.random() - 0.5) * (o.spread ?? TAU) : Math.random() * TAU;
      const s = speed * (0.3 + Math.random() * 0.7);
      p.alive = true;
      p.x = x + (o.jitter ? (Math.random() - 0.5) * o.jitter : 0);
      p.y = y + (o.jitter ? (Math.random() - 0.5) * o.jitter : 0);
      p.vx = Math.cos(a) * s;
      p.vy = Math.sin(a) * s;
      p.life = p.max = (o.life ?? 0.7) * (0.6 + Math.random() * 0.6);
      p.size = (o.size ?? 4) * (0.6 + Math.random() * 0.8);
      p.color = colors[(Math.random() * colors.length) | 0];
      p.g = o.gravity ?? 300;
      p.drag = o.drag ?? 1.5;
      p.kind = o.kind ?? 0;
      p.rot = Math.random() * TAU;
      p.spin = (Math.random() - 0.5) * 10;
    }
  }

  ring(x, y, color = "#fff", size = 40, life = 0.45) {
    const p = this.spawn();
    Object.assign(p, { alive: true, x, y, vx: 0, vy: 0, life, max: life, size, color, g: 0, drag: 0, kind: 3, rot: 0, spin: 0 });
  }

  pop(x, y, str, color = "#fff", size = 18) {
    let t = this.texts.find((q) => !q.alive) || this.texts[0];
    Object.assign(t, { alive: true, x, y, vy: -60, life: 0.9, max: 0.9, str: String(str), color, size });
  }

  update(dt) {
    for (const p of this.pool) {
      if (!p.alive) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.alive = false;
        continue;
      }
      const d = Math.max(0, 1 - p.drag * dt);
      p.vx *= d;
      p.vy = p.vy * d + p.g * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.spin * dt;
    }
    for (const t of this.texts) {
      if (!t.alive) continue;
      t.life -= dt;
      t.y += t.vy * dt;
      t.vy *= 1 - 2 * dt;
      if (t.life <= 0) t.alive = false;
    }
  }

  render(ctx) {
    for (const p of this.pool) {
      if (!p.alive) continue;
      const k = p.life / p.max;
      ctx.globalAlpha = Math.min(1, k * 1.5);
      ctx.fillStyle = p.color;
      if (p.kind === 1) {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (0.4 + 0.6 * k), 0, TAU);
        ctx.fill();
      } else if (p.kind === 2) {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = Math.max(1, p.size * 0.4);
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - p.vx * 0.04, p.y - p.vy * 0.04);
        ctx.stroke();
      } else if (p.kind === 3) {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 3 * k + 1;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (1.6 - k), 0, TAU);
        ctx.stroke();
      } else {
        const s = p.size * (0.5 + 0.5 * k);
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillRect(-s / 2, -s / 2, s, s);
        ctx.restore();
      }
    }
    ctx.globalAlpha = 1;
    for (const t of this.texts) {
      if (!t.alive) continue;
      ctx.globalAlpha = Math.min(1, (t.life / t.max) * 2);
      ctx.font = `800 ${t.size}px "Oxanium", sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.lineWidth = 4;
      ctx.lineJoin = "round";
      ctx.strokeStyle = "rgba(0,0,0,0.7)";
      ctx.strokeText(t.str, t.x, t.y);
      ctx.fillStyle = t.color;
      ctx.fillText(t.str, t.x, t.y);
    }
    ctx.globalAlpha = 1;
  }
}
