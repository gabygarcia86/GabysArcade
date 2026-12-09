/*
 * Screen transitions drawn on a full-screen overlay canvas: the effect covers the screen,
 * the swap happens underneath, then the effect uncovers it. Each mini-game picks the one
 * that suits its look. Reduced Motion always uses a plain fade.
 *   pixel | glitch | wipe | spinner | fade | burst
 */
import { TAU, rand, spinner, text } from "./draw.js";

const TYPES = ["pixel", "glitch", "wipe", "spinner", "fade", "burst"];

export class TransitionManager {
  constructor(canvas, settings) {
    this.cv = canvas;
    this.ctx = canvas.getContext("2d");
    this.settings = settings;
    this.busy = false;
  }

  size() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.cv.width = Math.round(w * dpr);
    this.cv.height = Math.round(h * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.w = w;
    this.h = h;
  }

  async run(type = "fade", mid, color = "#0b0820") {
    if (this.settings.reducedMotion) type = "fade";
    if (!TYPES.includes(type)) type = "fade";
    if (this.busy) {
      await mid?.();
      return;
    }
    this.busy = true;
    this.size();
    this.cv.hidden = false;
    const seed = this.prep(type);
    await this.anim(type, seed, color, 0.34, false);
    try {
      await mid?.();
    } finally {
      await new Promise((r) => requestAnimationFrame(r));
      await this.anim(type, seed, color, 0.36, true);
      this.ctx.clearRect(0, 0, this.w, this.h);
      this.cv.hidden = true;
      this.busy = false;
    }
  }

  prep(type) {
    if (type === "pixel") {
      const s = Math.max(28, Math.round(Math.min(this.w, this.h) / 14));
      const cells = [];
      for (let y = 0; y < this.h; y += s) for (let x = 0; x < this.w; x += s) cells.push({ x, y, s, k: Math.random(), c: Math.random() < 0.12 ? ["#ff3df0", "#3dd8ff", "#ffe14d"][(Math.random() * 3) | 0] : null });
      return cells;
    }
    if (type === "glitch") return Array.from({ length: 28 }, () => ({ y: Math.random(), h: rand(0.02, 0.09), k: Math.random(), off: rand(-0.3, 0.3), c: ["#ff2bd6", "#00f0ff", "#f0ff00", "#0b0820", "#0b0820"][(Math.random() * 5) | 0] }));
    if (type === "burst") return Array.from({ length: 22 }, (_, i) => ({ a: (i / 22) * TAU + Math.random() * 0.3, s: rand(0.7, 1.3), c: ["#ff5ab4", "#5ad1ff", "#ffe14d", "#7cff8a", "#b07cff"][i % 5] }));
    return null;
  }

  anim(type, seed, color, dur, reveal) {
    return new Promise((resolve) => {
      const t0 = performance.now();
      const frame = (now) => {
        let k = Math.min(1, (now - t0) / 1000 / dur);
        this.draw(type, seed, color, reveal ? 1 - k : k, reveal, now / 1000);
        if (k < 1) requestAnimationFrame(frame);
        else resolve();
      };
      requestAnimationFrame(frame);
    });
  }

  draw(type, seed, color, p, reveal, time) {
    const { ctx, w, h } = this;
    ctx.clearRect(0, 0, w, h);
    if (type === "fade") {
      ctx.fillStyle = color;
      ctx.globalAlpha = p;
      ctx.fillRect(0, 0, w, h);
      ctx.globalAlpha = 1;
      return;
    }
    if (type === "pixel") {
      for (const c of seed) {
        if (c.k < p) {
          ctx.fillStyle = c.c && p < 0.95 ? c.c : color;
          ctx.fillRect(c.x, c.y, c.s + 1, c.s + 1);
        }
      }
      return;
    }
    if (type === "glitch") {
      ctx.fillStyle = color;
      ctx.globalAlpha = Math.min(1, p * 1.25);
      ctx.fillRect(0, 0, w, h);
      ctx.globalAlpha = 1;
      for (const s of seed) {
        if (s.k > p * 1.3) continue;
        ctx.fillStyle = s.c;
        ctx.fillRect(s.off * w * (1 - p) + (Math.random() - 0.5) * 30, s.y * h, w, s.h * h);
      }
      if (p > 0.4) text(ctx, "N0W L0AD1NG", w / 2 + (Math.random() - 0.5) * 12, h / 2, { size: Math.min(48, w / 12), color: "#00f0ff", font: "mono" });
      return;
    }
    if (type === "wipe") {
      const x = p * w;
      const g = ctx.createLinearGradient(0, 0, w, 0);
      g.addColorStop(0, "#2a0f5e");
      g.addColorStop(1, color);
      ctx.fillStyle = g;
      if (reveal) ctx.fillRect(w - x, 0, x, h);
      else ctx.fillRect(0, 0, x, h);
      const edge = reveal ? w - x : x;
      ctx.fillStyle = "#4df0a0";
      ctx.fillRect(edge - 6, 0, 12, h);
      text(ctx, `${Math.round(reveal ? 100 : p * 100)}%`, w / 2, h / 2, { size: Math.min(64, w / 8), color: "#fff", stroke: "#000" });
      return;
    }
    if (type === "spinner") {
      const R = Math.hypot(w, h) / 2;
      const r = (1 - p) * R;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.rect(0, 0, w, h);
      ctx.arc(w / 2, h / 2, Math.max(0, r), 0, TAU, true);
      ctx.fill("evenodd");
      if (p > 0.55) spinner(ctx, w / 2, h / 2, 34, time, { color: "#fff", spokes: 10, alpha: (p - 0.55) / 0.45 });
      return;
    }
    if (type === "burst") {
      const R = Math.hypot(w, h);
      for (const b of seed) {
        const d = p * R * 0.55 * b.s;
        ctx.fillStyle = b.c;
        ctx.beginPath();
        ctx.arc(w / 2 + Math.cos(b.a) * d * 0.6, h / 2 + Math.sin(b.a) * d * 0.6, Math.max(0, d * 0.75), 0, TAU);
        ctx.fill();
      }
      if (p > 0.7) {
        ctx.fillStyle = color;
        ctx.globalAlpha = (p - 0.7) / 0.3;
        ctx.fillRect(0, 0, w, h);
        ctx.globalAlpha = 1;
      }
    }
  }
}
