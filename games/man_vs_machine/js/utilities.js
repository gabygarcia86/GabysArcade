/*
 * Man VS Machines: shared helpers. Everything hangs off one global, MVM, so the game
 * runs as plain scripts (no modules), straight from file:// or any static server.
 */
window.MVM = window.MVM || {};
(function (M) {
  "use strict";

  M.TAU = Math.PI * 2;
  M.TILE = 48; // world units per floor tile

  M.clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  M.lerp = (a, b, t) => a + (b - a) * t;
  M.rand = (a = 0, b = 1) => a + Math.random() * (b - a);
  M.randInt = (a, b) => Math.floor(a + Math.random() * (b - a + 1));
  M.chance = (p) => Math.random() < p;
  M.pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  M.dist2 = (ax, ay, bx, by) => (ax - bx) * (ax - bx) + (ay - by) * (ay - by);
  M.dist = (ax, ay, bx, by) => Math.sqrt(M.dist2(ax, ay, bx, by));
  M.angleTo = (ax, ay, bx, by) => Math.atan2(by - ay, bx - ax);
  M.wrapAngle = (a) => {
    while (a > Math.PI) a -= M.TAU;
    while (a < -Math.PI) a += M.TAU;
    return a;
  };
  M.angleDiff = (a, b) => M.wrapAngle(b - a);
  M.turnTowards = (a, target, maxStep) => {
    const d = M.angleDiff(a, target);
    return Math.abs(d) <= maxStep ? target : a + Math.sign(d) * maxStep;
  };
  M.easeOut = (t) => 1 - (1 - t) * (1 - t);
  M.easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

  /* Seeded random numbers, so a level's arena is the same every time it's played. */
  M.RNG = function (seed) {
    let s = seed >>> 0 || 1;
    const next = () => {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    return {
      next,
      range: (a, b) => a + next() * (b - a),
      int: (a, b) => Math.floor(a + next() * (b - a + 1)),
      pick: (arr) => arr[Math.floor(next() * arr.length)],
      chance: (p) => next() < p,
    };
  };

  /* ---------- isometric projection ----------
   * World space is a flat ground plane (x, y) plus height z. Screen space is 2:1 iso:
   *   sx = x - y,  sy = (x + y) / 2 - z
   */
  M.isoX = (x, y) => x - y;
  M.isoY = (x, y, z) => (x + y) * 0.5 - (z || 0);
  M.screenToWorld = (sx, sy) => ({ x: sy + sx / 2, y: sy - sx / 2 });
  // Direction on screen for a world-space angle, plus its foreshortening (0.5 to 1).
  M.screenDir = (a) => {
    const c = Math.cos(a), s = Math.sin(a);
    const dx = c - s, dy = (c + s) * 0.5;
    const len = Math.sqrt(dx * dx + dy * dy);
    return { x: dx / len, y: dy / len, ang: Math.atan2(dy, dx), fore: len / 1.41421356 };
  };
  // World direction that moves straight along a screen direction (for WASD).
  M.worldFromScreenDir = (sx, sy) => {
    const x = sy + sx / 2, y = sy - sx / 2;
    const len = Math.hypot(x, y) || 1;
    return { x: x / len, y: y / len };
  };

  /* ---------- object pools ---------- */
  M.Pool = class {
    constructor(factory, size) {
      this.items = [];
      this.factory = factory;
      for (let i = 0; i < size; i++) {
        const o = factory();
        o.active = false;
        this.items.push(o);
      }
      this.cursor = 0;
    }
    get() {
      const n = this.items.length;
      for (let i = 0; i < n; i++) {
        const idx = (this.cursor + i) % n;
        const o = this.items[idx];
        if (!o.active) {
          this.cursor = (idx + 1) % n;
          o.active = true;
          return o;
        }
      }
      return null; // pool exhausted; caller skips the effect
    }
    forEach(fn) {
      const it = this.items;
      for (let i = 0; i < it.length; i++) if (it[i].active) fn(it[i]);
    }
    clear() {
      for (const o of this.items) o.active = false;
    }
    count() {
      let c = 0;
      for (const o of this.items) if (o.active) c++;
      return c;
    }
  };

  /* ---------- formatting ---------- */
  M.fmt = (n) => Math.floor(n).toLocaleString("en-US");
  M.fmtTime = (sec) => {
    sec = Math.max(0, Math.floor(sec));
    const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
    const mm = String(m).padStart(h ? 2 : 1, "0"), ss = String(s).padStart(2, "0");
    return h ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
  };
  M.esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  /* ---------- colors ---------- */
  const rgbCache = new Map();
  M.rgb = (hex) => {
    let c = rgbCache.get(hex);
    if (!c) {
      const h = hex.replace("#", "");
      const n = parseInt(h.length === 3 ? h.split("").map((x) => x + x).join("") : h, 16);
      c = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
      rgbCache.set(hex, c);
    }
    return c;
  };
  const rgbaCache = new Map();
  M.rgba = (hex, a) => {
    const key = hex + "|" + (Math.round(a * 100) / 100);
    let v = rgbaCache.get(key);
    if (!v) {
      const c = M.rgb(hex);
      v = `rgba(${c[0]},${c[1]},${c[2]},${Math.round(a * 100) / 100})`;
      if (rgbaCache.size > 4000) rgbaCache.clear();
      rgbaCache.set(key, v);
    }
    return v;
  };
  const shadeCache = new Map();
  // amt -1..1: negative darkens toward black, positive lightens toward white.
  M.shade = (hex, amt) => {
    const key = hex + amt;
    let v = shadeCache.get(key);
    if (!v) {
      const c = M.rgb(hex);
      const t = amt < 0 ? 0 : 255, p = Math.abs(amt);
      const r = Math.round((t - c[0]) * p + c[0]);
      const g = Math.round((t - c[1]) * p + c[1]);
      const b = Math.round((t - c[2]) * p + c[2]);
      v = "#" + ((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1);
      shadeCache.set(key, v);
    }
    return v;
  };
  M.mix = (h1, h2, t) => {
    const a = M.rgb(h1), b = M.rgb(h2);
    const r = Math.round(a[0] + (b[0] - a[0]) * t), g = Math.round(a[1] + (b[1] - a[1]) * t), bl = Math.round(a[2] + (b[2] - a[2]) * t);
    return "#" + ((1 << 24) | (r << 16) | (g << 8) | bl).toString(16).slice(1);
  };

  /* Cached radial glow sprites: drawing an image with "lighter" is far cheaper than shadowBlur. */
  const glowCache = new Map();
  M.glowSprite = (color) => {
    let c = glowCache.get(color);
    if (!c) {
      c = document.createElement("canvas");
      c.width = c.height = 64;
      const g = c.getContext("2d");
      const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      grd.addColorStop(0, M.rgba(color, 1));
      grd.addColorStop(0.25, M.rgba(color, 0.55));
      grd.addColorStop(0.6, M.rgba(color, 0.15));
      grd.addColorStop(1, M.rgba(color, 0));
      g.fillStyle = grd;
      g.fillRect(0, 0, 64, 64);
      glowCache.set(color, c);
    }
    return c;
  };
  M.makeCanvas = (w, h) => {
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.ceil(w));
    c.height = Math.max(1, Math.ceil(h));
    return c;
  };

  /* Difficulty curves shared by arcade and endless. */
  M.hpMul = (L) => 1 + 0.085 * (L - 1) + 0.0011 * (L - 1) * (L - 1);
  M.dmgMul = (L) => 1 + 0.035 * (L - 1) + (L > 100 ? 0.0004 * (L - 100) * (L - 100) : 0);
  M.spdMul = (L) => 1 + Math.min(0.3, (L - 1) * 0.003);
  // Abilities and drones scale with the level so they stay useful late in the run.
  M.powerScale = (L) => Math.pow(M.hpMul(L), 0.85);
})(window.MVM);
