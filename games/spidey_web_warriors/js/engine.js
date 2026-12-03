/*
 * Core: the SW namespace, shared helpers, object pools, the fixed-step game loop and the
 * canvas that scales to any screen. Plain scripts (not ES modules) so the game also runs
 * when index.html is opened straight from disk.
 */
(function () {
  "use strict";
  const SW = (window.SW = window.SW || {});

  SW.VIEW = { w: 960, h: 540 }; // logical view; the width follows the screen's shape
  SW.GY = 480; // street level in world pixels
  SW.DEBUG = /[?&]debug\b/.test(location.search);

  const U = (SW.U = {
    clamp: (v, a, b) => (v < a ? a : v > b ? b : v),
    lerp: (a, b, t) => a + (b - a) * t,
    approach(v, target, step) {
      return v < target ? Math.min(v + step, target) : Math.max(v - step, target);
    },
    rand: (a = 0, b = 1) => a + Math.random() * (b - a),
    randi: (a, b) => Math.floor(a + Math.random() * (b - a + 1)),
    pick: (list) => list[Math.floor(Math.random() * list.length)],
    sign: (v) => (v < 0 ? -1 : 1),
    dist: (ax, ay, bx, by) => Math.hypot(bx - ax, by - ay),
    easeOut: (t) => 1 - (1 - t) * (1 - t),
    easeIn: (t) => t * t,
    easeInOut: (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2),
    overlap: (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y,
    fmt: (n) => Math.floor(n).toLocaleString("en-US"),
    time(sec) {
      sec = Math.max(0, Math.floor(sec));
      return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}`;
    },
    // Small seeded random generator, so level layouts are the same every visit.
    rng(seed) {
      let s = seed >>> 0 || 1;
      const next = function () {
        s = (s + 0x6d2b79f5) >>> 0;
        let t = s;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
      next.range = (a, b) => a + next() * (b - a);
      next.int = (a, b) => Math.floor(a + next() * (b - a + 1));
      next.pick = (list) => list[Math.floor(next() * list.length)];
      next.chance = (p) => next() < p;
      return next;
    },
    escape(text) {
      return String(text).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
    },
    wrap(ctx, text, maxWidth) {
      const words = String(text).split(/\s+/);
      const lines = [];
      let line = "";
      for (const word of words) {
        const test = line ? line + " " + word : word;
        if (ctx.measureText(test).width > maxWidth && line) {
          lines.push(line);
          line = word;
        } else line = test;
      }
      if (line) lines.push(line);
      return lines;
    },
    // Lightens (amt > 0) or darkens (amt < 0) a #rrggbb color.
    shade(hex, amt) {
      if (!hex || hex[0] !== "#") return hex;
      let c = hex.slice(1);
      if (c.length === 3) c = c.split("").map((x) => x + x).join("");
      const n = parseInt(c, 16);
      let r = (n >> 16) & 255;
      let g = (n >> 8) & 255;
      let b = n & 255;
      if (amt >= 0) {
        r += (255 - r) * amt;
        g += (255 - g) * amt;
        b += (255 - b) * amt;
      } else {
        r *= 1 + amt;
        g *= 1 + amt;
        b *= 1 + amt;
      }
      return "#" + [r, g, b].map((v) => Math.round(U.clamp(v, 0, 255)).toString(16).padStart(2, "0")).join("");
    },
    rgba(hex, a) {
      let c = hex.slice(1);
      if (c.length === 3) c = c.split("").map((x) => x + x).join("");
      const n = parseInt(c, 16);
      return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
    },
    angleTo: (ax, ay, bx, by) => Math.atan2(by - ay, bx - ax),
  });

  // Reusable object pool: avoids allocating new particles and projectiles every frame.
  class Pool {
    constructor(make, size) {
      this.make = make;
      this.items = [];
      for (let i = 0; i < size; i++) {
        const o = make();
        o.active = false;
        this.items.push(o);
      }
    }
    get() {
      for (let i = 0; i < this.items.length; i++) {
        if (!this.items[i].active) {
          this.items[i].active = true;
          return this.items[i];
        }
      }
      if (this.items.length > 1500) return null; // hard cap protects slow devices
      const o = this.make();
      o.active = true;
      this.items.push(o);
      return o;
    }
    each(fn) {
      for (let i = 0; i < this.items.length; i++) if (this.items[i].active) fn(this.items[i]);
    }
    clear() {
      for (let i = 0; i < this.items.length; i++) this.items[i].active = false;
    }
    count() {
      let n = 0;
      for (let i = 0; i < this.items.length; i++) if (this.items[i].active) n++;
      return n;
    }
  }
  SW.Pool = Pool;

  // Fixed 60 Hz simulation with an accumulator, so gameplay speed is the same at any frame rate.
  class Engine {
    constructor(canvas, hooks) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
      this.hooks = hooks;
      this.step = 1 / 60;
      this.acc = 0;
      this.last = 0;
      this.running = false;
      this.fps = 60;
      this.frames = 0;
      this.fpsTime = 0;
      this.quality = "high";
      this.timeScale = 1;
      this.frame = this.frame.bind(this);
      this.resize = this.resize.bind(this);
      window.addEventListener("resize", this.resize);
      window.addEventListener("orientationchange", () => setTimeout(this.resize, 200));
      document.addEventListener("fullscreenchange", this.resize);
      document.addEventListener("webkitfullscreenchange", this.resize);
      this.resize();
    }

    setQuality(quality) {
      this.quality = quality;
      this.resize();
    }

    resize() {
      const w = window.innerWidth || 960;
      const h = window.innerHeight || 540;
      SW.VIEW.h = 540;
      SW.VIEW.w = Math.round(U.clamp(540 * (w / h), 720, 1280));
      const maxRatio = this.quality === "low" ? 1 : this.quality === "medium" ? 1.5 : 2;
      const ratio = Math.min(window.devicePixelRatio || 1, maxRatio);
      const scale = Math.min(w / SW.VIEW.w, h / SW.VIEW.h);
      const cssW = Math.round(SW.VIEW.w * scale);
      const cssH = Math.round(SW.VIEW.h * scale);
      this.canvas.style.width = cssW + "px";
      this.canvas.style.height = cssH + "px";
      this.canvas.width = Math.max(1, Math.round(cssW * ratio));
      this.canvas.height = Math.max(1, Math.round(cssH * ratio));
      this.scale = (cssW * ratio) / SW.VIEW.w;
      this.cssScale = scale;
      this.ctx.imageSmoothingEnabled = true;
      if (this.hooks.resize) this.hooks.resize();
    }

    start() {
      if (this.running) return;
      this.running = true;
      this.last = performance.now();
      requestAnimationFrame(this.frame);
    }

    frame(now) {
      if (!this.running) return;
      let dt = (now - this.last) / 1000;
      this.last = now;
      if (dt > 0.25) dt = 0.25; // the tab was in the background
      this.acc += dt;
      let steps = 0;
      while (this.acc >= this.step && steps < 5) {
        try {
          this.hooks.update(this.step);
        } catch (error) {
          this.report(error);
        }
        this.acc -= this.step;
        steps++;
      }
      if (steps === 5) this.acc = 0;
      this.frames++;
      this.fpsTime += dt;
      if (this.fpsTime >= 1) {
        this.fps = Math.round(this.frames / this.fpsTime);
        this.frames = 0;
        this.fpsTime = 0;
      }
      const ctx = this.ctx;
      ctx.setTransform(this.scale, 0, 0, this.scale, 0, 0);
      try {
        this.hooks.render(ctx);
      } catch (error) {
        this.report(error);
      }
      requestAnimationFrame(this.frame);
    }

    // One bad frame shouldn't freeze the game; log it once and keep going.
    report(error) {
      if (this.lastError === String(error)) return;
      this.lastError = String(error);
      console.error(error);
      if (SW.onError) SW.onError(error);
    }
  }
  SW.Engine = Engine;
})();
