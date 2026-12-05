/*
 * Generated art and effects: the animated background, particle bursts, banners,
 * floating comic words, flashes and the start countdown. Everything is drawn with
 * Canvas 2D or CSS; no image files besides the card art.
 */
import { Settings } from "./settings.js";

const TAU = Math.PI * 2;
const INK = "#1d1a33";
const rand = (a, b) => a + Math.random() * (b - a);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const scaled = (ms) => ms * Settings.animFactor();

function fitCanvas(canvas, maxDpr = 2) {
  const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
  const w = window.innerWidth;
  const h = window.innerHeight;
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  }
  return { w, h, dpr };
}

// ===================================================================== background
export class Background {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.mode = "menu";
    this.t = 0;
    this.last = 0;
    this.running = false;
    this.clouds = [];
    this.coins = [];
    this.blocks = [];
    this.stars = [];
    this.seed();
    window.addEventListener("resize", () => this.drawOnce());
    document.addEventListener("visibilitychange", () => (document.hidden ? this.stop() : this.start()));
    Settings.subscribe(() => (Settings.get().backgroundMotion ? this.start() : (this.stop(), this.drawOnce())));
  }

  seed() {
    this.clouds = Array.from({ length: 7 }, (_, i) => ({ x: Math.random(), y: rand(0.05, 0.42), s: rand(0.6, 1.25), v: rand(0.004, 0.012), puffs: 3 + (i % 3) }));
    this.coins = Array.from({ length: 9 }, () => ({ x: Math.random(), y: rand(0.1, 0.62), ph: rand(0, TAU), bob: rand(0.5, 1.2), v: rand(0.002, 0.006) }));
    this.blocks = Array.from({ length: 4 }, (_, i) => ({ x: 0.12 + i * 0.25 + rand(-0.05, 0.05), y: rand(0.22, 0.5), ph: rand(0, TAU) }));
    this.stars = Array.from({ length: 70 }, () => ({ x: Math.random(), y: Math.random() * 0.75, r: rand(0.6, 1.8), ph: rand(0, TAU) }));
  }

  setMode(mode) {
    this.mode = mode;
    this.drawOnce();
  }

  start() {
    if (this.running || document.hidden || !Settings.get().backgroundMotion) return;
    this.running = true;
    this.last = performance.now();
    const loop = (now) => {
      if (!this.running) return;
      const dt = Math.min(0.05, (now - this.last) / 1000);
      this.last = now;
      // The match screen covers most of the background, so it animates at a lower rate.
      this.t += dt;
      this.draw(dt);
      this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
  }

  stop() {
    this.running = false;
    cancelAnimationFrame(this.raf);
  }

  drawOnce() {
    this.draw(0);
  }

  draw(dt) {
    const { w, h, dpr } = fitCanvas(this.canvas, this.mode === "game" ? 1.25 : 2);
    const c = this.ctx;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (this.mode === "game") this.drawNight(c, w, h, dt);
    else this.drawDay(c, w, h, dt);
  }

  drawDay(c, w, h, dt) {
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, "#2f9bf0");
    g.addColorStop(0.6, "#7fd3ff");
    g.addColorStop(1, "#c9f1ff");
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);

    // sun glow
    const sg = c.createRadialGradient(w * 0.85, h * 0.12, 10, w * 0.85, h * 0.12, Math.max(w, h) * 0.45);
    sg.addColorStop(0, "rgba(255,255,220,0.65)");
    sg.addColorStop(1, "rgba(255,255,220,0)");
    c.fillStyle = sg;
    c.fillRect(0, 0, w, h);

    // rays
    c.save();
    c.translate(w * 0.85, h * 0.12);
    c.rotate(this.t * 0.03);
    c.fillStyle = "rgba(255,255,255,0.08)";
    for (let i = 0; i < 12; i++) {
      c.rotate(TAU / 12);
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(Math.max(w, h), -60);
      c.lineTo(Math.max(w, h), 60);
      c.closePath();
      c.fill();
    }
    c.restore();

    for (const cl of this.clouds) {
      cl.x += cl.v * dt;
      if (cl.x > 1.25) cl.x = -0.25;
      this.cloud(c, cl.x * w, cl.y * h, 46 * cl.s * Math.max(0.7, Math.min(1.4, w / 1100)), cl.puffs, 1);
    }

    this.hills(c, w, h, h * 0.78, 0.55, "#7ad66d", "#4fae4a", this.t * 6, 1.25);
    this.hills(c, w, h, h * 0.86, 0.38, "#4fc24a", "#2d8a2f", this.t * 12, 1);

    for (const b of this.blocks) this.qblock(c, b.x * w, b.y * h + Math.sin(this.t * 1.6 + b.ph) * 8, Math.max(26, Math.min(46, w * 0.035)));
    for (const k of this.coins) {
      k.x += k.v * dt;
      if (k.x > 1.08) k.x = -0.08;
      this.coin(c, k.x * w, k.y * h + Math.sin(this.t * k.bob + k.ph) * 10, Math.max(10, Math.min(18, w * 0.013)), this.t * 3 + k.ph);
    }
    this.ground(c, w, h, h * 0.92);
  }

  drawNight(c, w, h, dt) {
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, "#141a4d");
    g.addColorStop(0.55, "#2b3f9a");
    g.addColorStop(1, "#5b7ee0");
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    for (const s of this.stars) {
      const a = 0.35 + 0.65 * Math.abs(Math.sin(this.t * 1.3 + s.ph));
      c.fillStyle = `rgba(255,255,230,${a})`;
      c.beginPath();
      c.arc(s.x * w, s.y * h, s.r, 0, TAU);
      c.fill();
    }
    for (const cl of this.clouds.slice(0, 4)) {
      cl.x += cl.v * dt * 0.5;
      if (cl.x > 1.25) cl.x = -0.25;
      c.globalAlpha = 0.18;
      this.cloud(c, cl.x * w, cl.y * h, 50 * cl.s, cl.puffs, 0);
      c.globalAlpha = 1;
    }
    this.hills(c, w, h, h * 0.84, 0.3, "#1f3a6e", "#152a52", this.t * 4, 1.3, true);
  }

  cloud(c, x, y, r, puffs, outline) {
    c.save();
    c.beginPath();
    const pts = [];
    for (let i = 0; i < puffs; i++) {
      const px = x + (i - (puffs - 1) / 2) * r * 0.9;
      const py = y - Math.sin((i / Math.max(1, puffs - 1)) * Math.PI) * r * 0.45;
      pts.push([px, py, r * (i === Math.floor(puffs / 2) ? 0.95 : 0.72)]);
    }
    for (const [px, py, pr] of pts) {
      c.moveTo(px + pr, py);
      c.arc(px, py, pr, 0, TAU);
    }
    c.rect(x - (puffs / 2) * r * 0.9, y - r * 0.1, puffs * r * 0.9, r * 0.6);
    if (outline) {
      c.lineWidth = 6;
      c.strokeStyle = "rgba(29,26,51,0.25)";
      c.stroke();
    }
    c.fillStyle = "#fff";
    c.fill();
    c.fillStyle = "rgba(160,210,255,0.45)";
    c.fillRect(x - (puffs / 2) * r * 0.9, y + r * 0.25, puffs * r * 0.9, r * 0.25);
    c.restore();
  }

  hills(c, w, h, base, scale, fill, shade, scroll, spacing, flat) {
    const R = Math.max(90, Math.min(260, w * 0.16)) * (0.8 + scale);
    const step = R * spacing;
    const off = scroll % step;
    for (let x = -step + off - R; x < w + R + step; x += step) {
      const hh = R * (0.75 + 0.25 * Math.sin(x * 0.013));
      c.beginPath();
      c.ellipse(x, base, R, hh, 0, Math.PI, 0);
      c.lineTo(x + R, h);
      c.lineTo(x - R, h);
      c.closePath();
      c.fillStyle = fill;
      c.fill();
      if (!flat) {
        c.lineWidth = 4;
        c.strokeStyle = shade;
        c.stroke();
        c.fillStyle = shade;
        for (let k = 0; k < 4; k++) {
          const ax = x + Math.cos(k * 1.7 + x) * R * 0.45;
          const ay = base - hh * (0.35 + 0.15 * Math.sin(k * 2.3 + x));
          c.beginPath();
          c.ellipse(ax, ay, R * 0.05, R * 0.09, 0, 0, TAU);
          c.fill();
        }
      }
    }
    c.fillStyle = fill;
    c.fillRect(0, base, w, h - base);
  }

  ground(c, w, h, top) {
    const gh = h - top;
    c.fillStyle = "#c8762f";
    c.fillRect(0, top, w, gh);
    const b = Math.max(18, gh * 0.5);
    c.strokeStyle = "rgba(29,26,51,0.45)";
    c.lineWidth = 2;
    for (let row = 0; row * b < gh + b; row++) {
      const y = top + 10 + row * b;
      c.beginPath();
      c.moveTo(0, y);
      c.lineTo(w, y);
      c.stroke();
      for (let x = (row % 2) * b; x < w; x += b * 2) {
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(x, y + b);
        c.stroke();
      }
    }
    c.fillStyle = "#43b047";
    c.fillRect(0, top - 2, w, 12);
    c.fillStyle = "#2d8a2f";
    for (let x = 0; x < w; x += 18) {
      c.beginPath();
      c.arc(x + 9, top + 10, 9, 0, Math.PI);
      c.fill();
    }
    c.strokeStyle = INK;
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(0, top - 2);
    c.lineTo(w, top - 2);
    c.stroke();
  }

  qblock(c, x, y, s) {
    c.save();
    c.translate(x, y);
    c.fillStyle = "#c25500";
    c.fillRect(-s / 2 + 3, -s / 2 + 3, s, s);
    const g = c.createLinearGradient(0, -s / 2, 0, s / 2);
    g.addColorStop(0, "#ffd25a");
    g.addColorStop(1, "#f39a10");
    c.fillStyle = g;
    c.fillRect(-s / 2, -s / 2, s, s);
    c.lineWidth = 3;
    c.strokeStyle = INK;
    c.strokeRect(-s / 2, -s / 2, s, s);
    c.fillStyle = INK;
    for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      c.beginPath();
      c.arc(dx * s * 0.36, dy * s * 0.36, s * 0.05, 0, TAU);
      c.fill();
    }
    c.font = `900 ${s * 0.72}px Arial Black, sans-serif`;
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillStyle = "#7a3a00";
    c.fillText("?", 2, 3);
    c.fillStyle = "#fff";
    c.fillText("?", 0, 1);
    c.restore();
  }

  coin(c, x, y, r, phase) {
    const sx = Math.abs(Math.cos(phase));
    c.save();
    c.translate(x, y);
    c.scale(Math.max(0.12, sx), 1);
    c.beginPath();
    c.ellipse(0, 0, r, r * 1.2, 0, 0, TAU);
    c.fillStyle = "#ffcc29";
    c.fill();
    c.lineWidth = 3;
    c.strokeStyle = INK;
    c.stroke();
    c.fillStyle = "#fff6b0";
    c.fillRect(-r * 0.18, -r * 0.65, r * 0.36, r * 1.3);
    c.restore();
  }
}

// ===================================================================== particles
export class FX {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.parts = [];
    this.running = false;
    window.addEventListener("resize", () => fitCanvas(this.canvas));
  }

  enabled() {
    return Settings.get().particles;
  }

  burst(x, y, kind = "spark", n = 18, opts = {}) {
    if (!this.enabled()) return;
    const colors = opts.colors || { coin: ["#ffcc29"], star: ["#ffe14d", "#fff6a8"], spark: ["#fff", "#9dffa8", "#ffe14d"], smoke: ["#5d5d72", "#8a8aa0"], confetti: ["#e52521", "#43b047", "#049cd8", "#fbd000", "#8e5cf0", "#ff8a1f"], ink: ["#1d1a33", "#2e2a55"], fire: ["#ffcf00", "#ff7b00", "#e52521"] }[kind] || ["#fff"];
    for (let i = 0; i < n; i++) {
      const a = opts.angle !== undefined ? opts.angle + rand(-opts.spread || -0.6, opts.spread || 0.6) : rand(0, TAU);
      const sp = rand(opts.minSpeed || 120, opts.speed || 420);
      this.parts.push({
        kind,
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - (kind === "coin" || kind === "confetti" ? rand(150, 350) : 0),
        g: kind === "coin" || kind === "confetti" ? 900 : kind === "smoke" ? -40 : kind === "star" ? 200 : 60,
        life: 0,
        max: rand(0.6, 1.2) * (kind === "confetti" ? 2.2 : 1) * Settings.animFactor(),
        size: opts.size || (kind === "coin" ? rand(7, 11) : kind === "smoke" ? rand(10, 22) : kind === "confetti" ? rand(5, 9) : kind === "star" ? rand(6, 12) : rand(2, 5)),
        rot: rand(0, TAU),
        vr: rand(-8, 8),
        color: colors[Math.floor(Math.random() * colors.length)],
      });
    }
    this.start();
  }

  rain(kind = "confetti", n = 140) {
    if (!this.enabled()) return;
    const w = window.innerWidth;
    for (let i = 0; i < n; i++) {
      setTimeout(() => this.burst(rand(0, w), -20, kind, 1, { angle: Math.PI / 2, spread: 0.4, speed: 260, minSpeed: 80 }), i * 18);
    }
  }

  start() {
    if (this.running) return;
    this.running = true;
    let last = performance.now();
    const loop = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      this.step(dt);
      if (this.parts.length) requestAnimationFrame(loop);
      else {
        this.running = false;
        const { w, h } = fitCanvas(this.canvas);
        this.ctx.setTransform(1, 0, 0, 1, 0, 0);
        this.ctx.clearRect(0, 0, w * 3, h * 3);
      }
    };
    requestAnimationFrame(loop);
  }

  step(dt) {
    const { w, h, dpr } = fitCanvas(this.canvas);
    const c = this.ctx;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, w, h);
    const keep = [];
    for (const p of this.parts) {
      p.life += dt;
      if (p.life >= p.max) continue;
      p.vy += p.g * dt;
      p.vx *= 1 - (p.kind === "smoke" ? 2 : 0.6) * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vr * dt;
      const k = 1 - p.life / p.max;
      c.save();
      c.globalAlpha = Math.min(1, k * 1.6);
      c.translate(p.x, p.y);
      c.rotate(p.rot);
      this.drawPart(c, p, k);
      c.restore();
      keep.push(p);
    }
    this.parts = keep;
  }

  drawPart(c, p, k) {
    const s = p.size;
    switch (p.kind) {
      case "coin": {
        c.scale(Math.max(0.15, Math.abs(Math.cos(p.rot * 1.5))), 1);
        c.beginPath();
        c.ellipse(0, 0, s, s * 1.2, 0, 0, TAU);
        c.fillStyle = "#ffcc29";
        c.fill();
        c.lineWidth = 2;
        c.strokeStyle = INK;
        c.stroke();
        c.fillStyle = "#fff6b0";
        c.fillRect(-s * 0.18, -s * 0.6, s * 0.36, s * 1.2);
        break;
      }
      case "star": {
        c.beginPath();
        for (let i = 0; i < 10; i++) {
          const r = i % 2 ? s * 0.45 : s;
          const a = (i / 10) * TAU - Math.PI / 2;
          c.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        c.closePath();
        c.fillStyle = p.color;
        c.fill();
        c.lineWidth = 1.5;
        c.strokeStyle = INK;
        c.stroke();
        break;
      }
      case "smoke":
      case "ink": {
        c.beginPath();
        c.arc(0, 0, s * (1.6 - k * 0.6), 0, TAU);
        c.fillStyle = p.color;
        c.fill();
        break;
      }
      case "confetti":
        c.fillStyle = p.color;
        c.fillRect(-s / 2, -s / 4, s, s / 2);
        break;
      case "fire": {
        c.beginPath();
        c.arc(0, 0, s * k + 1, 0, TAU);
        c.fillStyle = p.color;
        c.fill();
        break;
      }
      default: {
        c.beginPath();
        c.arc(0, 0, s, 0, TAU);
        c.fillStyle = p.color;
        c.shadowColor = p.color;
        c.shadowBlur = 8;
        c.fill();
      }
    }
  }
}

// ===================================================================== DOM effects
const bannerQueue = [];
let bannerBusy = false;

/** Big announcement band across the screen. Banners queue so they never overlap. */
export function banner(big, small = "", cls = "", ms = 1500) {
  return new Promise((resolve) => {
    bannerQueue.push({ big, small, cls, ms, resolve });
    if (!bannerBusy) nextBanner();
  });
}
async function nextBanner() {
  const item = bannerQueue.shift();
  if (!item) {
    bannerBusy = false;
    return;
  }
  bannerBusy = true;
  const el = document.createElement("div");
  el.className = "banner " + item.cls;
  el.innerHTML = `<div class="band"><span class="big"></span>${item.small ? '<span class="small"></span>' : ""}</div>`;
  el.querySelector(".big").textContent = item.big;
  if (item.small) el.querySelector(".small").textContent = item.small;
  document.getElementById("overlay-root").appendChild(el);
  await wait(scaled(item.ms));
  el.classList.add("out");
  await wait(scaled(350));
  el.remove();
  item.resolve();
  nextBanner();
}
export function bannersIdle() {
  return !bannerBusy && !bannerQueue.length;
}

export function popWord(x, y, text, color = "#fff") {
  const el = document.createElement("div");
  el.className = "pop-word";
  el.textContent = text;
  el.style.left = x + "px";
  el.style.top = y + "px";
  el.style.setProperty("--pw", color);
  document.getElementById("fx-layer").appendChild(el);
  setTimeout(() => el.remove(), scaled(1200));
}

export function flash() {
  const el = document.createElement("div");
  el.className = "flash";
  document.getElementById("overlay-root").appendChild(el);
  setTimeout(() => el.remove(), 1000);
}

export function shakeScreen() {
  const app = document.getElementById("app");
  app.classList.remove("shake-screen");
  void app.offsetWidth;
  app.classList.add("shake-screen");
  setTimeout(() => app.classList.remove("shake-screen"), 700);
}

export async function countdown(onTick) {
  const el = document.createElement("div");
  el.className = "countdown";
  document.getElementById("overlay-root").appendChild(el);
  for (const n of ["3", "2", "1", "GO!"]) {
    el.innerHTML = "";
    const s = document.createElement("span");
    s.textContent = n;
    el.appendChild(s);
    if (onTick) onTick(n);
    await wait(n === "GO!" ? 700 : 800);
  }
  el.remove();
}

/** Clone of an element that bursts in place after the real one is gone. */
export function ghostBurst(rect, src, fx) {
  if (!rect || rect.width < 2) return;
  const g = document.createElement("div");
  g.className = "ghost";
  Object.assign(g.style, { left: rect.left + "px", top: rect.top + "px", width: rect.width + "px", height: rect.height + "px" });
  if (src) {
    const img = document.createElement("img");
    img.src = src;
    img.alt = "";
    g.appendChild(img);
  }
  document.getElementById("fx-layer").appendChild(g);
  if (fx) fx.burst(rect.left + rect.width / 2, rect.top + rect.height / 2, "smoke", 10, { speed: 160 });
  setTimeout(() => g.remove(), scaled(700));
}

/** FLIP: animates an element from where it used to be to where it is now. */
export function flipFrom(el, from, duration = 420) {
  const to = el.getBoundingClientRect();
  if (!from || !to.width || !from.width) return;
  const dx = from.left - to.left;
  const dy = from.top - to.top;
  const sx = from.width / to.width;
  const sy = from.height / to.height;
  if (Math.abs(dx) < 1 && Math.abs(dy) < 1 && Math.abs(sx - 1) < 0.01) return;
  el.animate(
    [
      { transform: `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})`, zIndex: 20 },
      { transform: "none", zIndex: 20 },
    ],
    { duration: scaled(duration), easing: "cubic-bezier(0.2, 0.9, 0.3, 1.05)" },
  );
}

export { wait, scaled };
