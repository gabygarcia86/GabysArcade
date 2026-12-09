/*
 * Category G: Silly Loading games (31-35).
 *  31 PLEASE WAIT                 do NOT press the button; deal with the pop-ups
 *  32 LOADING FOREVER             a cursor's journey through five loading screens
 *  33 SPINNING POTATO             (Three.js) balance a spinning potato on a tilting plate
 *  34 DOWNLOAD A BEAR             catch the bear's pieces, then assemble the bear
 *  35 THE LOADING SCREEN ESCAPED  build firewalls to trap the runaway loading screen
 */
import { MiniGame } from "../miniGame.js";
import {
  TAU, FONT, clamp, lerp, rand, randi, pick, chance, shuffle, dist, segDist, text, fillRR, rr, circle, poly, star, line, shape,
  vgrad, grid, radial, hsl, face, progressBar, inRect, scanlines, spinner, ringSpinner, hourglass, cursor, virus, osWindow, bevel, fitText,
} from "../draw.js";

// =====================================================================================
// 31. PLEASE WAIT
// =====================================================================================
const TEMPT = ["PLEASE WAIT", "CLICK TO SKIP", "FREE RAM", "PRESS FOR CAKE", "DON'T. OR DO?", "SKIP AD ▶", "LOAD FASTER", "TOUCH ME", "100% HERE"];
const POPUPS = [
  { title: "Still there?", body: "Are you still waiting?", buttons: [{ label: "YES", ok: true }] },
  { title: "Waiting.exe", body: "Click OK to continue waiting.", buttons: [{ label: "OK", ok: true }] },
  { title: "Helpful tip", body: "Waiting is boring! Press the big button!", buttons: [{ label: "Sure!", ok: false }, { label: "No thanks", ok: true }] },
  { title: "Update", body: "An update is available. Install now? (restarts the wait)", buttons: [{ label: "Install", ok: false }, { label: "Later", ok: true }] },
  { title: "Captcha", body: "Prove you are human: pick the ✓", captcha: true },
  { title: "Survey", body: "How is your wait going?", buttons: [{ label: "😐", ok: true }, { label: "😐", ok: true }, { label: "😐", ok: true }] },
  { title: "Cookies", body: "This wait uses cookies. Accept?", buttons: [{ label: "Accept", ok: true }, { label: "Eat", ok: true }] },
];

export class PleaseWait extends MiniGame {
  setup() {
    this.timeLimit = 40;
    this.survival = true;
    this.lives = 3;
    this.maxLives = 3;
    this.popups = [];
    this.popT = 2.5;
    this.label = 0;
    this.labelT = 2;
    this.btn = null;
    this.dashT = 6;
    this.wob = 0;
    this.progress = 0;
  }
  layout() {
    const bw = clamp(this.w * 0.36, 170, 320);
    const bh = bw * 0.42;
    if (!this.btn) this.btn = { x: this.w / 2 - bw / 2, y: this.h / 2 - bh / 2, w: bw, h: bh, vx: 0, vy: 0, tx: null, ty: null };
    this.btn.w = bw;
    this.btn.h = bh;
    this.btn.x = clamp(this.btn.x, 0, this.w - bw);
    this.btn.y = clamp(this.btn.y, 10, this.h - bh);
  }
  spawnPopup() {
    const def = pick(POPUPS);
    const pw = Math.min(290, this.w - 30);
    const ph = 150;
    // pop-ups like to appear right on top of the big button
    const nearBtn = chance(0.5);
    const x = nearBtn ? clamp(this.btn.x + this.btn.w / 2 - pw / 2 + rand(-40, 40), 8, this.w - pw - 8) : rand(8, this.w - pw - 8);
    const y = nearBtn ? clamp(this.btn.y + this.btn.h / 2 - ph / 2 + rand(-30, 30), 8, this.h - ph - 8) : rand(8, this.h - ph - 8);
    let buttons = def.buttons;
    if (def.captcha) buttons = shuffle([{ label: "✓", ok: true }, { label: "✗", ok: false }, { label: "○", ok: false }]);
    const max = Math.max(3.2, 5.5 - this.t * 0.05) / this.level;
    const p = { x, y, w: pw, h: ph, title: def.title, body: def.body, t: max, max, buttons: buttons.map((b) => ({ ...b })) };
    const bw = Math.min(90, (pw - 20) / p.buttons.length - 8);
    p.buttons.forEach((b, i) => {
      b.r = { x: x + pw - 12 - (p.buttons.length - i) * (bw + 8) + 8, y: y + ph - 44, w: bw, h: 32 };
    });
    this.popups.push(p);
    this.sfx("ding");
  }
  pressBig() {
    this.fail(pick(["You pressed it. The wait restarts in 3... 2... just kidding, you lose.", "You had ONE job: nothing.", "Button pressed. Patience: 0%."]));
  }
  loseLife(msg, x, y) {
    this.lives--;
    this.miss(x, y, msg);
    this.shake(4);
    if (this.lives <= 0) this.fail("Too many pop-ups ignored. The computer is offended.");
  }
  onDown(p) {
    // pop-ups sit on top, newest first
    for (let i = this.popups.length - 1; i >= 0; i--) {
      const pp = this.popups[i];
      if (!inRect(p, pp)) continue;
      const b = pp.closeR && inRect(p, pp.closeR) ? { ok: true } : pp.buttons.find((q) => inRect(p, q.r));
      if (b) {
        this.popups.splice(i, 1);
        if (b.ok) {
          this.hit();
          this.add(40, p.x, p.y, "#4a4e69");
          this.sfx("click");
        } else this.loseLife(pp.title === "Helpful tip" ? "Nice try, tip." : "Wrong!", p.x, p.y);
      }
      return; // clicks on a pop-up never reach the button
    }
    if (inRect(p, this.btn)) this.pressBig();
  }
  onKey(code) {
    if (code === "Space" || code === "Enter" || code === "NumpadEnter") this.pressBig();
  }
  step(dt) {
    if (this.over) return;
    this.progress = this.t / 40;
    this.add(dt * 8);
    this.labelT -= dt;
    if (this.labelT <= 0) {
      this.labelT = rand(1.5, 3);
      this.label = randi(0, TEMPT.length - 1);
      this.wob = 0.5;
    }
    this.wob = Math.max(0, this.wob - dt);
    // the button drifts around, and every so often dashes toward the pointer
    const b = this.btn;
    this.dashT -= dt;
    if (this.dashT <= 0) {
      this.dashT = rand(4, 7);
      const ptr = this.input.pointer;
      b.tx = clamp(ptr.x - b.w / 2, 0, this.w - b.w);
      b.ty = clamp(ptr.y - b.h / 2, 10, this.h - b.h);
      this.sfx("whoosh");
    }
    if (b.tx != null) {
      b.x = lerp(b.x, b.tx, Math.min(1, dt * 5));
      b.y = lerp(b.y, b.ty, Math.min(1, dt * 5));
      if (Math.abs(b.x - b.tx) < 2 && Math.abs(b.y - b.ty) < 2) b.tx = null;
    } else {
      b.x += Math.sin(this.t * 0.9) * 40 * dt;
      b.y += Math.cos(this.t * 1.3) * 30 * dt;
      b.x = clamp(b.x, 0, this.w - b.w);
      b.y = clamp(b.y, 10, this.h - b.h);
    }
    this.popT -= dt;
    if (this.popT <= 0 && this.popups.length < 3) {
      this.popT = rand(2, 3.4) / this.level;
      this.spawnPopup();
    }
    for (let i = this.popups.length - 1; i >= 0; i--) {
      const pp = this.popups[i];
      pp.t -= dt;
      if (pp.t <= 0) {
        this.popups.splice(i, 1);
        this.loseLife("Ignored!", pp.x + pp.w / 2, pp.y + pp.h / 2);
        if (this.over) return;
      }
    }
    this.status = `Waited ${Math.floor(this.t)}s`;
  }
  draw(ctx) {
    const { w, h } = this;
    vgrad(ctx, 0, 0, w, h, "#f2e9e4", "#c9ada7");
    // a calm spinner and the honest progress bar
    spinner(ctx, w / 2, h - 60, 18, this.t, { color: "#4a4e69" });
    progressBar(ctx, w * 0.2, h - 30, w * 0.6, 10, this.t / 40, { fill: "#4a4e69", track: "rgba(74,78,105,0.2)" });
    text(ctx, "Please wait. Do not press anything. Seriously.", w / 2, 22, { size: 14, color: "#4a4e69", font: "sora" });
    // the big tempting button
    const b = this.btn;
    const wob = Math.sin(this.t * 40) * this.wob * 4;
    const pulse = 1 + Math.sin(this.t * 4) * 0.03;
    ctx.save();
    ctx.translate(b.x + b.w / 2 + wob, b.y + b.h / 2);
    ctx.scale(pulse, pulse);
    fillRR(ctx, -b.w / 2, -b.h / 2 + 8, b.w, b.h, b.h / 2, "#7a1020");
    const g = ctx.createLinearGradient(0, -b.h / 2, 0, b.h / 2);
    g.addColorStop(0, "#ff4d6d");
    g.addColorStop(1, "#c9184a");
    fillRR(ctx, -b.w / 2, -b.h / 2, b.w, b.h, b.h / 2, g, "#590d22", 3);
    fillRR(ctx, -b.w / 2 + 14, -b.h / 2 + 6, b.w - 28, b.h * 0.3, b.h * 0.15, "rgba(255,255,255,0.3)");
    text(ctx, TEMPT[this.label], 0, 2, { size: b.h * 0.28, color: "#fff", stroke: "#590d22" });
    ctx.restore();
    // pop-ups
    for (const p of this.popups) {
      p.closeR = osWindow(ctx, p.x, p.y, p.w, p.h, p.title).close;
      ctx.font = `600 14px ${FONT.sora}`;
      const words = p.body.split(" ");
      const lines = [];
      let cur = "";
      for (const wd of words) {
        const tryL = cur ? cur + " " + wd : wd;
        if (ctx.measureText(tryL).width > p.w - 28 && cur) {
          lines.push(cur);
          cur = wd;
        } else cur = tryL;
      }
      lines.push(cur);
      lines.forEach((ln, i) => text(ctx, ln, p.x + p.w / 2, p.y + 44 + i * 18, { size: 14, weight: 600, color: "#111", font: "sora" }));
      progressBar(ctx, p.x + 10, p.y + p.h - 52, p.w - 20, 4, p.t / p.max, { fill: p.t < 1.5 ? "#d00000" : "#4a4e69", track: "rgba(0,0,0,0.1)", r: 2 });
      for (const bt of p.buttons) {
        bevel(ctx, bt.r.x, bt.r.y, bt.r.w, bt.r.h);
        text(ctx, bt.label, bt.r.x + bt.r.w / 2, bt.r.y + bt.r.h / 2 + 1, { size: 14, color: "#000", font: "sora" });
      }
    }
  }
}

// =====================================================================================
// 32. LOADING FOREVER
// =====================================================================================
const LF_PHASES = [
  { name: "THE SPINNER OF DOOM", hint: "Grab the 5 % signs. Avoid the arms." },
  { name: "LOADING TIPS", hint: "Dodge the falling tips for 9 seconds." },
  { name: "THE PROGRESS BAR", hint: "Travel through the bar without touching the walls." },
  { name: "THE HOURGLASS", hint: "Stand in the light for 5 seconds. Avoid the sand." },
  { name: "99%", hint: "Catch the 100% three times. It runs." },
];
const TIPS = ["Tip: blinking slows loading.", "Tip: press nothing.", "Tip: tips are loading.", "Tip: have you tried waiting?", "Tip: the cake is buffering.", "Tip: 99% is basically 100%.", "Tip: this tip is a tip."];

export class LoadingForever extends MiniGame {
  setup() {
    this.timeLimit = 120;
    this.lives = 3;
    this.maxLives = 3;
    this.hideCursor = true;
    this.phase = -1;
    this.cx = this.w / 2;
    this.cy = this.h / 2;
    this.inv = 0;
    this.dragLast = null;
    this.target = null;
    this.progress = 0;
    this.nextPhase();
  }
  nextPhase() {
    this.phase++;
    this.progress = this.phase / 5;
    if (this.phase >= 5) return this.win("You escaped all five loading screens. Your reward: another loading screen.");
    const P = LF_PHASES[this.phase];
    this.banner(`${this.phase + 1}/5 · ${P.name}`, "#f2e9e4");
    this.pop(this.w / 2, this.h - 40, P.hint, "#f2e9e4", 16);
    this.pt = 0;
    this.items = [];
    this.inv = 1;
    const { w, h } = this;
    const m = Math.min(w, h);
    if (this.phase === 0) {
      this.cx = h > w ? w / 2 : w * 0.12;
      this.cy = h > w ? h * 0.92 : h * 0.5;
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * TAU + 0.6;
        this.items.push({ x: w / 2 + Math.cos(a) * m * rand(0.3, 0.42), y: h / 2 + Math.sin(a) * m * rand(0.3, 0.42), got: false });
      }
    } else if (this.phase === 2) {
      this.cx = 30;
      this.chW = clamp(m * 0.07, 26, 40);
      this.cy = this.chanY(30);
    } else if (this.phase === 3) {
      this.light = { x: w / 2, y: h / 2, vx: 90, vy: 70, r: m * 0.14 };
      this.inLight = 0;
    } else if (this.phase === 4) {
      this.tok = { x: w * 0.8, y: h * 0.3, vx: 0, vy: 0 };
      this.caught = 0;
    }
    this.target = null;
    this.sfx("startup");
  }
  chanY(x) {
    const { w, h } = this;
    return h / 2 + Math.sin((x / w) * TAU * 1.5) * h * 0.22 + Math.sin((x / w) * TAU * 3.7) * h * 0.06;
  }
  onMove(p) {
    if (p.pointerType === "mouse") this.target = { x: p.x, y: p.y };
    else if (p.down && this.dragLast) {
      this.cx = clamp(this.cx + (p.x - this.dragLast.x) * 1.2, 0, this.w);
      this.cy = clamp(this.cy + (p.y - this.dragLast.y) * 1.2, 0, this.h);
      this.dragLast = { x: p.x, y: p.y };
    }
  }
  onDown(p) {
    if (p.pointerType === "mouse") this.target = { x: p.x, y: p.y };
    else this.dragLast = { x: p.x, y: p.y };
  }
  onUp() {
    this.dragLast = null;
  }
  hurt(msg) {
    if (this.inv > 0) return;
    this.lives--;
    this.mistakes++;
    this.inv = 1.3;
    this.sfx("hit");
    this.shake(6);
    this.pop(this.cx, this.cy - 24, msg, "#ff5a6b");
    if (this.lives <= 0) this.fail("Your cursor ran out of lives. It is now an hourglass forever.");
  }
  step(dt) {
    if (this.over) return;
    this.inv -= dt;
    this.pt += dt;
    const { w, h } = this;
    const m = Math.min(w, h);
    // move the cursor
    const ax = this.axis();
    if (ax.x || ax.y) {
      this.cx += ax.x * 380 * dt;
      this.cy += ax.y * 380 * dt;
      this.target = null;
    } else if (this.target) {
      const d = dist(this.cx, this.cy, this.target.x, this.target.y);
      const mv = Math.min(d, 900 * dt);
      if (d > 0.5) {
        this.cx += ((this.target.x - this.cx) / d) * mv;
        this.cy += ((this.target.y - this.cy) / d) * mv;
      }
    }
    this.cx = clamp(this.cx, 0, w);
    this.cy = clamp(this.cy, 0, h);
    const { cx, cy } = this;
    this.add(dt * 4);
    if (this.phase === 0) {
      this.ang = (this.ang || 0) + dt * this.lv(1.2 + this.pt * 0.03, 0.15);
      const R = m * 0.46;
      for (let i = 0; i < 3; i++) {
        const a = this.ang + (i / 3) * TAU;
        if (segDist(cx, cy, w / 2, h / 2, w / 2 + Math.cos(a) * R, h / 2 + Math.sin(a) * R) < 12) this.hurt("Spun!");
      }
      if (dist(cx, cy, w / 2, h / 2) < m * 0.08) this.hurt("Spun!");
      for (const it of this.items) {
        if (!it.got && dist(cx, cy, it.x, it.y) < 26) {
          it.got = true;
          this.add(60, it.x, it.y);
          this.sfx("coin");
        }
      }
      if (this.items.every((i) => i.got)) this.nextPhase();
    } else if (this.phase === 1) {
      if (Math.random() < dt * this.lv(2.2 + this.pt * 0.25, 0.2)) {
        const tw = rand(120, 220);
        this.items.push({ x: rand(0, w - tw), y: -30, w: tw, h: 28, vy: rand(140, 260), txt: pick(TIPS) });
      }
      for (const it of this.items) {
        it.y += it.vy * dt;
        if (cx > it.x && cx < it.x + it.w && cy > it.y && cy < it.y + it.h) this.hurt("Tipped!");
      }
      this.items = this.items.filter((i) => i.y < h + 40);
      if (this.pt >= 9) this.nextPhase();
    } else if (this.phase === 2) {
      // the cursor must stay inside the bar channel
      if (cx > 20 && Math.abs(cy - this.chanY(cx)) > this.chW) {
        this.hurt("Touched the bar!");
        this.cy = this.chanY(cx);
        this.target = null;
      }
      this.best = Math.max(this.best || 0, cx);
      if (cx >= w - 30) this.nextPhase();
    } else if (this.phase === 3) {
      const L = this.light;
      L.x += L.vx * dt;
      L.y += L.vy * dt;
      if (L.x < L.r || L.x > w - L.r) L.vx *= -1;
      if (L.y < L.r || L.y > h - L.r) L.vy *= -1;
      L.x = clamp(L.x, L.r, w - L.r);
      L.y = clamp(L.y, L.r, h - L.r);
      if (dist(cx, cy, L.x, L.y) < L.r) {
        this.inLight += dt;
        this.add(dt * 20);
      }
      if (Math.random() < dt * 14) this.items.push({ x: rand(0, w), y: -10, vy: rand(200, 360) });
      for (const s of this.items) {
        s.y += s.vy * dt;
        if (!s.hit && dist(s.x, s.y, cx, cy) < 9) {
          s.hit = true;
          this.hurt("Sand in the gears!");
        }
      }
      this.items = this.items.filter((s) => s.y < h + 10 && !s.hit);
      if (this.inLight >= 5) this.nextPhase();
    } else if (this.phase === 4) {
      const T = this.tok;
      const d = dist(cx, cy, T.x, T.y);
      const sp = this.lv(300, 0.1);
      if (d < 220) {
        T.vx = lerp(T.vx, ((T.x - cx) / (d || 1)) * sp, dt * 6);
        T.vy = lerp(T.vy, ((T.y - cy) / (d || 1)) * sp, dt * 6);
      } else {
        T.vx *= 1 - dt;
        T.vy *= 1 - dt;
      }
      // walls push it back toward the middle, so it can be cornered but not trapped forever
      if (T.x < 40 || T.x > w - 40) T.vx += (w / 2 - T.x) * dt * 6;
      if (T.y < 40 || T.y > h - 40) T.vy += (h / 2 - T.y) * dt * 6;
      T.x = clamp(T.x + T.vx * dt, 16, w - 16);
      T.y = clamp(T.y + T.vy * dt, 16, h - 16);
      if (d < 30) {
        this.caught++;
        this.add(120, T.x, T.y, "#4df0a0");
        this.sfx("powerup");
        this.burst(T.x, T.y, 20, ["#4df0a0", "#fff"], { speed: 220 });
        T.x = rand(w * 0.2, w * 0.8);
        T.y = rand(h * 0.2, h * 0.8);
        if (dist(T.x, T.y, cx, cy) < 200) T.x = cx > w / 2 ? w * 0.15 : w * 0.85;
        if (this.caught >= 3) this.nextPhase();
      }
    }
    this.status = this.phase < 5 ? `Screen ${this.phase + 1}/5` : "";
  }
  draw(ctx) {
    const { w, h } = this;
    const m = Math.min(w, h);
    const bgs = [["#22223b", "#4a4e69"], ["#1b263b", "#415a77"], ["#2b2d42", "#8d99ae"], ["#3d2c1e", "#7f5539"], ["#0b0820", "#22223b"]];
    const bg = bgs[clamp(this.phase, 0, 4)];
    vgrad(ctx, 0, 0, w, h, bg[0], bg[1]);
    if (this.phase === 0) {
      ctx.save();
      ctx.translate(w / 2, h / 2);
      ctx.lineCap = "round";
      const R = m * 0.46;
      for (let i = 0; i < 3; i++) {
        const a = (this.ang || 0) + (i / 3) * TAU;
        line(ctx, 0, 0, Math.cos(a) * R, Math.sin(a) * R, "#c9ada7", 16);
        line(ctx, 0, 0, Math.cos(a) * R, Math.sin(a) * R, "#f2e9e4", 6);
      }
      circle(ctx, 0, 0, m * 0.08, "#9a8c98", "#f2e9e4", 4);
      face(ctx, 0, 0, m * 0.05, "angry", "#22223b");
      ctx.restore();
      for (const it of this.items) if (!it.got) text(ctx, "%", it.x, it.y + Math.sin(this.t * 4 + it.x) * 4, { size: 30, color: "#ffe14d", stroke: "#000" });
    } else if (this.phase === 1) {
      for (const it of this.items) {
        fillRR(ctx, it.x, it.y, it.w, it.h, 6, "#e0e1dd", "#0d1b2a", 2);
        text(ctx, it.txt, it.x + it.w / 2, it.y + it.h / 2 + 1, { size: fitText(ctx, it.txt, it.w - 10, 12, "sora"), color: "#0d1b2a", font: "sora" });
      }
      progressBar(ctx, w * 0.2, h - 24, w * 0.6, 10, this.pt / 9, { fill: "#778da9" });
    } else if (this.phase === 2) {
      // walls drawn as a giant progress bar with a wavy hole
      ctx.fillStyle = "#4361ee";
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = "#2b2d42";
      ctx.beginPath();
      ctx.moveTo(0, this.chanY(0) - this.chW);
      for (let x = 0; x <= w; x += 8) ctx.lineTo(x, this.chanY(x) - this.chW);
      for (let x = w; x >= 0; x -= 8) ctx.lineTo(x, this.chanY(x) + this.chW);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,0.15)";
      for (let x = (this.t * 60) % 40 - 40; x < w; x += 40) ctx.fillRect(x, 0, 16, h);
      const fill = clamp((this.best || 0) / w, 0, 1);
      ctx.fillStyle = "rgba(77,240,160,0.25)";
      ctx.fillRect(0, 0, fill * w, h);
      text(ctx, "→ 100%", w - 50, this.chanY(w - 50), { size: 14, color: "#4df0a0", font: "mono" });
    } else if (this.phase === 3) {
      const L = this.light;
      ctx.fillStyle = "rgba(0,0,0,0.45)";
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = radial(ctx, L.x, L.y, L.r, "rgba(255,230,150,0.75)", "rgba(255,230,150,0)");
      ctx.beginPath();
      ctx.arc(L.x, L.y, L.r, 0, TAU);
      ctx.fill();
      circle(ctx, L.x, L.y, L.r, null, "rgba(255,230,150,0.6)", 2);
      hourglass(ctx, w - 50, 60, 50, this.t);
      ctx.fillStyle = "#e6b85c";
      for (const s of this.items) ctx.fillRect(s.x - 2, s.y - 4, 4, 8);
      progressBar(ctx, w * 0.2, h - 24, w * 0.6, 10, this.inLight / 5, { fill: "#ffd166" });
    } else if (this.phase === 4) {
      const T = this.tok;
      fillRR(ctx, T.x - 34, T.y - 16, 68, 32, 8, "#4df0a0", "#fff", 3);
      text(ctx, "100%", T.x, T.y + 1, { size: 16, color: "#0b0820" });
      face(ctx, T.x, T.y - 30, 10, dist(this.cx, this.cy, T.x, T.y) < 150 ? "o" : "happy", "#4df0a0");
      text(ctx, `Caught ${this.caught}/3`, w / 2, 24, { size: 16, color: "#4df0a0" });
      text(ctx, "99%", w / 2, h / 2, { size: m * 0.3, color: "rgba(255,255,255,0.06)" });
    }
    // the player's cursor
    const flick = this.inv > 0 && Math.floor(this.t * 16) % 2;
    if (!flick) cursor(ctx, this.cx, this.cy, 26, "#fff", "#000");
  }
}

// =====================================================================================
// 33. SPINNING POTATO (Three.js)
// =====================================================================================
export class SpinningPotato extends MiniGame {
  setup() {
    this.timeLimit = 40;
    this.survival = true;
    this.x = 0; // potato position across the plate (plate radius 2.7)
    this.vx = 0;
    this.tilt = 0;
    this.tiltTarget = 0;
    this.spin = 2;
    this.falling = 0;
    this.drop = 0;
    this.dragLast = null;
    this.mouseTilt = null;
    this.progress = 0;
    this.build();
    this.potato.position.set(0, 0.95, 0);
    this.potato.rotation.set(0, 0, 0);
  }
  build() {
    const THREE = this.env.THREE;
    if (this.renderer) return;
    this.renderer = new THREE.WebGLRenderer({ canvas: this.env.glCanvas, antialias: true, powerPreference: "high-performance" });
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color("#2a1a10");
    this.camera = new THREE.PerspectiveCamera(50, this.w / this.h, 0.1, 100);
    this.camera.position.set(0, 4.2, 9);
    this.camera.lookAt(0, 0.6, 0);
    this.scene.add(new THREE.HemisphereLight("#fff2d9", "#3a2412", 0.9));
    const dl = new THREE.DirectionalLight("#ffffff", 1.4);
    dl.position.set(4, 8, 6);
    this.scene.add(dl);
    // checkered tablecloth made with a canvas texture
    const cv = document.createElement("canvas");
    cv.width = cv.height = 128;
    const c2 = cv.getContext("2d");
    for (let y = 0; y < 8; y++)
      for (let x = 0; x < 8; x++) {
        c2.fillStyle = (x + y) % 2 ? "#c1121f" : "#fdf0d5";
        c2.fillRect(x * 16, y * 16, 16, 16);
      }
    const tex = new THREE.CanvasTexture(cv);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(6, 6);
    this.tex = tex;
    const table = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9 }));
    table.rotation.x = -Math.PI / 2;
    table.position.y = -1.4;
    this.scene.add(table);
    // a pedestal and the tilting plate
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.8, 1.3, 24), new THREE.MeshStandardMaterial({ color: "#8d6e63", roughness: 0.6 }));
    ped.position.y = -0.75;
    this.scene.add(ped);
    this.plate = new THREE.Group();
    this.scene.add(this.plate);
    const dish = new THREE.Mesh(new THREE.CylinderGeometry(3, 2.5, 0.25, 48), new THREE.MeshStandardMaterial({ color: "#f8f9fa", roughness: 0.3, metalness: 0.1 }));
    this.plate.add(dish);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(2.95, 0.08, 8, 64), new THREE.MeshStandardMaterial({ color: "#4361ee", roughness: 0.4 }));
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.13;
    this.plate.add(rim);
    // the potato: a lumpy, squashed sphere with sprout spots and googly eyes
    const geo = new THREE.SphereGeometry(1, 40, 28);
    const pos = geo.attributes.position;
    const v = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      const n = 1 + 0.07 * Math.sin(v.x * 4.1 + v.y * 2.3) + 0.05 * Math.sin(v.z * 5.3 - v.x * 1.7) + 0.03 * Math.sin(v.y * 9.1);
      v.multiplyScalar(n);
      pos.setXYZ(i, v.x * 1.45, v.y * 0.82, v.z * 0.95);
    }
    geo.computeVertexNormals();
    this.potato = new THREE.Group();
    const body = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: "#c68b59", roughness: 0.95 }));
    this.potato.add(body);
    const spotMat = new THREE.MeshStandardMaterial({ color: "#6f4518", roughness: 1 });
    const spotGeo = new THREE.SphereGeometry(0.07, 8, 6);
    for (let i = 0; i < 14; i++) {
      const a = rand(0, TAU);
      const b = rand(-1, 1);
      const s = new THREE.Mesh(spotGeo, spotMat);
      s.position.set(Math.cos(a) * Math.sqrt(1 - b * b) * 1.45, b * 0.8, Math.sin(a) * Math.sqrt(1 - b * b) * 0.95);
      this.potato.add(s);
    }
    const eyeW = new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.2 });
    const eyeB = new THREE.MeshBasicMaterial({ color: "#111111" });
    this.pupils = [];
    for (const sx of [-0.35, 0.35]) {
      const e = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 12), eyeW);
      e.position.set(sx, 0.32, 0.86);
      this.potato.add(e);
      const p = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), eyeB);
      p.position.set(sx, 0.32, 1.06);
      this.potato.add(p);
      this.pupils.push(p);
    }
    this.plate.add(this.potato);
    this.layout();
  }
  layout() {
    if (!this.renderer) return;
    this.renderer.setPixelRatio(this.env.dpr);
    this.renderer.setSize(this.w, this.h, false);
    this.camera.aspect = this.w / this.h;
    this.camera.fov = this.w < this.h ? 78 : 50;
    this.camera.updateProjectionMatrix();
  }
  onMove(p) {
    if (p.pointerType === "mouse") this.mouseTilt = clamp((p.x - this.w / 2) / (this.w * 0.4), -1, 1);
    else if (p.down && this.dragLast != null) {
      this.mouseTilt = clamp((this.mouseTilt ?? 0) + (p.x - this.dragLast) / (this.w * 0.3), -1, 1);
      this.dragLast = p.x;
    }
  }
  onDown(p) {
    if (p.pointerType !== "mouse") this.dragLast = p.x;
    else this.onMove(p);
  }
  onUp() {
    this.dragLast = null;
  }
  step(dt) {
    const MAXT = 0.32;
    const ax = this.axis().x;
    if (ax) {
      this.tiltTarget = clamp(this.tiltTarget + ax * dt * 2.2, -1, 1);
      this.mouseTilt = null;
    } else if (this.mouseTilt != null) this.tiltTarget = this.mouseTilt;
    else this.tiltTarget *= 1 - dt * 1.5;
    this.tilt = lerp(this.tilt, this.tiltTarget * MAXT, Math.min(1, dt * 8));
    if (!this.over && !this.falling) {
      this.spin = this.lv(2 + this.t * 0.18, 0.15);
      // the wobble pushes harder as the spin speeds up; the plate is slightly unstable on its own
      const k = this.lv(0.45 + this.t * 0.012, 0.15);
      const push = (Math.sin(this.t * 1.7) * 1.2 + Math.sin(this.t * 2.9 + 1) * 0.9 + Math.sin(this.t * 0.7 + 2) * 1.4) * k;
      const acc = this.tilt * 11 + push + this.x * 0.7;
      // tilting right drops the right side, so the potato slides right (x grows)
      this.vx += acc * dt;
      this.vx *= 1 - dt * 0.9;
      this.x += this.vx * dt;
      this.progress = this.t / 40;
      this.add(dt * (12 - Math.abs(this.x) * 3));
      this.status = `${Math.round(this.spin * 60)} RPM`;
      this.tempo(0.9 + this.spin * 0.08);
      if (Math.abs(this.x) > 2.6) {
        this.falling = 1;
        this.sfx("whoosh");
        this.sfx("boing", { pitch: 0.6 });
      }
    }
    if (this.falling) {
      this.falling += dt;
      this.drop += dt * dt * 60 + dt * 2;
      this.x += Math.sign(this.x) * dt * 3;
      if (this.falling > 1.5 && !this.over) this.fail("The potato rolled off. It's a hash brown now.");
    }
    if (this.potato) {
      this.potato.position.x = this.x;
      this.potato.position.y = 0.95 - this.drop;
      this.potato.rotation.y += this.spin * dt * (this.over && this.won ? 0.3 : 1);
      this.potato.rotation.z = -this.vx * 0.08 + Math.sin(this.t * this.spin) * 0.04 * this.spin;
      this.plate.rotation.z = -this.tilt;
    }
  }
  draw(ctx) {
    this.renderer.render(this.scene, this.camera);
    const { w, h } = this;
    // balance meter
    const mw = Math.min(360, w - 40);
    const x0 = (w - mw) / 2;
    const y0 = h - 36;
    fillRR(ctx, x0, y0, mw, 16, 8, "rgba(0,0,0,0.5)", "#d9a066", 2);
    fillRR(ctx, x0 + mw * 0.3, y0 + 2, mw * 0.4, 12, 6, "rgba(77,240,160,0.35)");
    const px = x0 + mw / 2 + (this.x / 2.6) * (mw / 2);
    circle(ctx, clamp(px, x0, x0 + mw), y0 + 8, 10, "#c68b59", "#fff", 2);
    text(ctx, "BALANCE", w / 2, y0 - 10, { size: 11, color: "#fdf0d5", font: "mono" });
    text(ctx, `🥔 ${Math.round(this.spin * 60)} RPM`, w / 2, 22, { size: 16, color: "#fdf0d5", font: "sora" });
  }
  cleanup() {
    if (this.renderer) {
      this.scene.traverse((m) => {
        m.geometry?.dispose?.();
        if (m.material) (Array.isArray(m.material) ? m.material : [m.material]).forEach((x) => x.dispose());
      });
      this.tex?.dispose();
      this.renderer.dispose();
      this.renderer.forceContextLoss?.();
      this.renderer = null;
    }
  }
}

// =====================================================================================
// 34. DOWNLOAD A BEAR
// =====================================================================================
const BEAR = ["head", "body", "armL", "armR", "legL", "legR"];
const BEAR_SLOT = { head: [0, -1.25], body: [0, 0], armL: [-0.95, -0.15], armR: [0.95, -0.15], legL: [-0.45, 1.05], legR: [0.45, 1.05] };
const BROWN = "#8d5524";
const LIGHT = "#c68642";

function drawBearPart(ctx, part, x, y, s, alpha = 1, outline = false) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);
  const f = outline ? null : BROWN;
  const st = outline ? "rgba(255,219,172,0.6)" : "#4a2c12";
  const lw = outline ? 3 : 2;
  if (outline) ctx.setLineDash([6, 5]);
  if (part === "head") {
    circle(ctx, -s * 0.38, -s * 0.36, s * 0.2, f, st, lw);
    circle(ctx, s * 0.38, -s * 0.36, s * 0.2, f, st, lw);
    circle(ctx, 0, 0, s * 0.48, f, st, lw);
    if (!outline) {
      circle(ctx, -s * 0.38, -s * 0.36, s * 0.1, LIGHT);
      circle(ctx, s * 0.38, -s * 0.36, s * 0.1, LIGHT);
      circle(ctx, 0, s * 0.14, s * 0.2, LIGHT);
      circle(ctx, 0, s * 0.06, s * 0.07, "#1a1a1a");
      circle(ctx, -s * 0.17, -s * 0.1, s * 0.06, "#1a1a1a");
      circle(ctx, s * 0.17, -s * 0.1, s * 0.06, "#1a1a1a");
    }
  } else if (part === "body") {
    ctx.beginPath();
    ctx.ellipse(0, 0, s * 0.55, s * 0.68, 0, 0, TAU);
    if (f) {
      ctx.fillStyle = f;
      ctx.fill();
    }
    ctx.strokeStyle = st;
    ctx.lineWidth = lw;
    ctx.stroke();
    if (!outline) {
      ctx.beginPath();
      ctx.ellipse(0, s * 0.1, s * 0.33, s * 0.42, 0, 0, TAU);
      ctx.fillStyle = LIGHT;
      ctx.fill();
      text(ctx, "100%", 0, s * 0.1, { size: s * 0.18, color: "#4a2c12" });
    }
  } else {
    const arm = part.startsWith("arm");
    const side = part.endsWith("L") ? -1 : 1;
    ctx.rotate(arm ? side * 0.5 : 0);
    fillRR(ctx, -s * 0.17, -s * 0.36, s * 0.34, s * 0.72, s * 0.17, f, st, lw);
    if (!outline) circle(ctx, 0, s * 0.24, s * 0.1, LIGHT);
  }
  ctx.setLineDash([]);
  ctx.restore();
}

export class DownloadBear extends MiniGame {
  setup() {
    this.timeLimit = 90;
    this.lives = 3;
    this.maxLives = 3;
    this.mode = "catch";
    this.queue = shuffle(BEAR.slice());
    this.caught = [];
    this.falling = [];
    this.spawnT = 0.6;
    this.junkCount = 0;
    this.px = this.w / 2;
    this.targetX = null;
    this.placed = {};
    this.drag = null;
    this.progress = 0;
  }
  layout() {
    this.s = clamp(Math.min(this.w, this.h) * 0.11, 34, 80);
    this.compY = this.h - 50;
    this.bear = { x: this.w > this.h ? this.w * 0.62 : this.w / 2, y: this.w > this.h ? this.h * 0.5 : this.h * 0.38 };
    if (this.mode === "build") this.layoutTray();
  }
  layoutTray() {
    const s = this.s;
    const port = this.h > this.w;
    this.tray = {};
    const left = this.caught.filter((p) => !this.placed[p]);
    this.caught.forEach((p, i) => {
      if (port) this.tray[p] = { x: this.w / 2 + (i - 2.5) * Math.min(s * 1.3, (this.w - 20) / 6), y: this.h - s * 1.1 };
      else this.tray[p] = { x: this.w * 0.12 + (i % 2) * s * 1.4, y: this.h * 0.2 + Math.floor(i / 2) * s * 1.5 };
    });
    return left;
  }
  onMove(p) {
    if (this.mode === "catch") {
      if (p.pointerType === "mouse" || p.down) this.targetX = p.x;
    } else if (this.drag && p.id === this.drag.id) {
      this.drag.x = p.x;
      this.drag.y = p.y;
    }
  }
  onDown(p) {
    if (this.mode === "catch") return (this.targetX = p.x);
    for (const part of this.caught) {
      if (this.placed[part]) continue;
      const t = this.tray[part];
      if (dist(p.x, p.y, t.x, t.y) < this.s * 0.65) {
        this.drag = { part, x: p.x, y: p.y, id: p.id };
        this.sfx("tap");
        return;
      }
    }
  }
  onUp(p) {
    if (this.mode === "catch") {
      if (this.touch) this.targetX = null;
      return;
    }
    if (!this.drag || p.id !== this.drag.id) return;
    const d = this.drag;
    this.drag = null;
    const s = this.s;
    // find the slot it was dropped on
    let best = null;
    let bd = s * 0.6;
    for (const part of BEAR) {
      if (this.placed[part]) continue;
      const [sx, sy] = BEAR_SLOT[part];
      const dd = dist(d.x, d.y, this.bear.x + sx * s, this.bear.y + sy * s);
      if (dd < bd) {
        bd = dd;
        best = part;
      }
    }
    if (!best) return;
    if (best === d.part || (best.slice(0, 3) === d.part.slice(0, 3))) {
      // arms and legs are interchangeable left/right
      this.placed[best] = true;
      if (best !== d.part) {
        // swap the identity so the tray stays consistent
        const i = this.caught.indexOf(d.part);
        const j = this.caught.indexOf(best);
        [this.caught[i], this.caught[j]] = [this.caught[j], this.caught[i]];
        this.layoutTray();
      }
      this.hit();
      this.add(80, p.x, p.y, "#ffdbac");
      this.sfx("pop");
      this.burst(p.x, p.y, 12, ["#ffdbac", "#8d5524"], { speed: 160 });
      this.progress = 0.5 + (Object.keys(this.placed).length / 6) * 0.5;
      if (BEAR.every((b) => this.placed[b])) {
        this.add(Math.round(this.timeLeft * 4));
        this.sfx("bigwin");
        this.win("Bear downloaded successfully. Please do not feed the bear.");
      }
    } else this.miss(p.x, p.y, "That's not where a " + (d.part === "head" ? "head" : d.part === "body" ? "body" : d.part.slice(0, 3)) + " goes");
  }
  step(dt) {
    if (this.over) return;
    if (this.mode !== "catch") return;
    const ax = this.axis().x;
    if (ax) {
      this.px += ax * 520 * dt;
      this.targetX = null;
    } else if (this.targetX != null) this.px = lerp(this.px, this.targetX, Math.min(1, dt * 12));
    this.px = clamp(this.px, 50, this.w - 50);
    this.spawnT -= dt;
    if (this.spawnT <= 0) {
      this.spawnT = this.lv(rand(0.8, 1.3), -0.1);
      const junkDue = this.junkCount < 1 + Math.floor(this.caught.length / 2) || chance(0.2);
      if (junkDue || !this.queue.length) {
        this.junkCount++;
        this.falling.push({ kind: "junk", type: pick(["virus", "toolbar", "fish"]), x: rand(40, this.w - 40), y: -40, vy: this.lv(rand(160, 240), 0.12), rot: rand(0, TAU) });
      } else {
        this.junkCount = 0;
        this.falling.push({ kind: "bear", part: this.queue.shift(), x: rand(40, this.w - 40), y: -40, vy: this.lv(rand(140, 200), 0.12), rot: 0 });
      }
    }
    const cw = 110;
    for (const f of this.falling) {
      f.y += f.vy * dt;
      f.rot += dt * 2;
      if (!f.done && f.y > this.compY - 40 && f.y < this.compY + 10 && Math.abs(f.x - this.px) < cw / 2 + 10) {
        f.done = true;
        if (f.kind === "bear") {
          this.caught.push(f.part);
          this.hit();
          this.add(60, f.x, f.y, "#ffdbac");
          this.sfx("coin");
          this.progress = (this.caught.length / 6) * 0.5;
        } else {
          this.lives--;
          this.mistakes++;
          this.sfx("explode");
          this.shake(6);
          this.pop(f.x, f.y - 20, f.type === "fish" ? "That's a fish." : f.type === "toolbar" ? "Toolbar installed!" : "VIRUS!", "#ff5a6b");
          if (this.lives <= 0) return this.fail("Your bear download got infected. It's now a sloth.");
        }
      }
      if (!f.done && f.y > this.h + 40) {
        f.done = true;
        if (f.kind === "bear") {
          this.queue.push(f.part);
          this.pop(f.x, this.h - 90, "Packet lost, resending...", "#ffdbac");
        }
      }
    }
    this.falling = this.falling.filter((f) => !f.done);
    if (this.caught.length === 6) {
      this.mode = "build";
      this.falling = [];
      this.layoutTray();
      this.banner("Download complete! Assemble your bear.", "#ffdbac");
      this.sfx("powerup");
    }
    this.status = this.mode === "catch" ? `Pieces ${this.caught.length}/6` : "Assemble!";
  }
  draw(ctx) {
    const { w, h, s } = this;
    vgrad(ctx, 0, 0, w, h, "#2d1b0e", "#8d5524");
    // forest silhouettes
    ctx.fillStyle = "rgba(0,0,0,0.25)";
    for (let i = 0; i < 9; i++) {
      const x = (i / 8) * w;
      ctx.beginPath();
      ctx.moveTo(x - 40, h);
      ctx.lineTo(x, h - 140 - (i % 3) * 40);
      ctx.lineTo(x + 40, h);
      ctx.fill();
    }
    if (this.mode === "catch") {
      for (const f of this.falling) {
        if (f.kind === "bear") {
          circle(ctx, f.x, f.y, s * 0.75, "rgba(255,219,172,0.15)");
          drawBearPart(ctx, f.part, f.x, f.y, s);
        } else if (f.type === "virus") virus(ctx, f.x, f.y, s * 0.35, this.t);
        else if (f.type === "toolbar") {
          fillRR(ctx, f.x - s * 0.6, f.y - s * 0.18, s * 1.2, s * 0.36, 4, "#ffd60a", "#000", 2);
          text(ctx, "★ TOOLBAR", f.x, f.y + 1, { size: s * 0.18, color: "#000" });
        } else {
          ctx.save();
          ctx.translate(f.x, f.y);
          ctx.rotate(Math.sin(f.rot) * 0.4);
          ctx.fillStyle = "#48cae4";
          ctx.beginPath();
          ctx.ellipse(0, 0, s * 0.4, s * 0.2, 0, 0, TAU);
          ctx.fill();
          ctx.beginPath();
          ctx.moveTo(s * 0.35, 0);
          ctx.lineTo(s * 0.6, -s * 0.18);
          ctx.lineTo(s * 0.6, s * 0.18);
          ctx.fill();
          circle(ctx, -s * 0.2, -s * 0.04, s * 0.05, "#000");
          ctx.restore();
        }
      }
      // the computer catching the download
      const x = this.px;
      const y = this.compY;
      fillRR(ctx, x - 55, y - 40, 110, 70, 8, "#e9ecef", "#343a40", 3);
      fillRR(ctx, x - 47, y - 33, 94, 48, 3, "#023047");
      progressBar(ctx, x - 40, y - 6, 80, 8, this.caught.length / 6, { fill: "#ffdbac", track: "rgba(255,255,255,0.15)" });
      text(ctx, "bear.zip", x, y - 20, { size: 11, color: "#ffdbac", font: "mono" });
      fillRR(ctx, x - 12, y + 30, 24, 10, 2, "#adb5bd");
      // collected pieces shown at the top
      this.caught.forEach((p, i) => drawBearPart(ctx, p, 30 + i * s * 0.7, 40, s * 0.5));
    } else {
      // assembly: outline with ghost slots, tray of pieces
      for (const part of BEAR) {
        const [sx, sy] = BEAR_SLOT[part];
        if (this.placed[part]) drawBearPart(ctx, part, this.bear.x + sx * s, this.bear.y + sy * s, s);
        else drawBearPart(ctx, part, this.bear.x + sx * s, this.bear.y + sy * s, s, 1, true);
      }
      for (const part of this.caught) {
        if (this.placed[part] || this.drag?.part === part) continue;
        const t = this.tray[part];
        circle(ctx, t.x, t.y, s * 0.62, "rgba(0,0,0,0.25)", "rgba(255,219,172,0.4)", 2);
        drawBearPart(ctx, part, t.x, t.y, s * 0.8);
      }
      if (this.drag) drawBearPart(ctx, this.drag.part, this.drag.x, this.drag.y, s);
      text(ctx, "Drag the pieces onto the outline", w / 2, 22, { size: 15, color: "#ffdbac", font: "sora" });
    }
  }
}

// =====================================================================================
// 35. THE LOADING SCREEN ESCAPED
// =====================================================================================
export class ScreenEscaped extends MiniGame {
  setup() {
    this.timeLimit = 120;
    this.round = 0;
    this.rounds = 3;
    this.progress = 0;
    this.newRound();
  }
  newRound() {
    const port = this.h > this.w;
    this.C = port ? 11 : 15;
    this.R = port ? 15 : 11;
    this.cells = new Uint8Array(this.C * this.R);
    this.ex = Math.floor(this.C / 2);
    this.ey = Math.floor(this.R / 2);
    const pre = [20, 15, 11][this.round];
    let n = 0;
    while (n < pre) {
      const c = randi(0, this.C - 1);
      const r = randi(0, this.R - 1);
      if ((c === this.ex && r === this.ey) || this.cells[r * this.C + c]) continue;
      this.cells[r * this.C + c] = 1;
      n++;
    }
    this.moving = 0;
    this.trapped = false;
    this.anim = { x: this.ex, y: this.ey };
    this.builds = 0;
    this.layout();
    this.banner(`Round ${this.round + 1} of ${this.rounds}`, "#ffd60a");
  }
  layout() {
    if (!this.C) return;
    this.cs = Math.floor(Math.min((this.w - 20) / this.C, (this.h - 50) / this.R));
    this.ox = Math.floor((this.w - this.cs * this.C) / 2);
    this.oy = Math.floor((this.h - this.cs * this.R) / 2) + 14;
  }
  free(c, r) {
    return c >= 0 && r >= 0 && c < this.C && r < this.R && !this.cells[r * this.C + c];
  }
  // BFS from the escapee to the nearest edge: returns the first step, or null when trapped
  nextStep() {
    const { C, R } = this;
    const prev = new Int32Array(C * R).fill(-1);
    const start = this.ey * C + this.ex;
    prev[start] = start;
    const q = [start];
    const goals = [];
    let found = -1;
    while (q.length) {
      const k = q.shift();
      const c = k % C;
      const r = (k / C) | 0;
      if (c === 0 || r === 0 || c === C - 1 || r === R - 1) {
        if (found < 0) found = k;
        goals.push(k);
        continue;
      }
      for (const [dc, dr] of shuffle([[1, 0], [-1, 0], [0, 1], [0, -1]])) {
        const nc = c + dc;
        const nr = r + dr;
        if (!this.free(nc, nr)) continue;
        const nk = nr * C + nc;
        if (prev[nk] !== -1) continue;
        prev[nk] = k;
        q.push(nk);
      }
    }
    if (found < 0) return null;
    let k = found;
    while (prev[k] !== start && k !== start) k = prev[k];
    return { c: k % C, r: (k / C) | 0 };
  }
  onDown(p) {
    if (this.moving > 0 || this.trapped) return;
    const c = Math.floor((p.x - this.ox) / this.cs);
    const r = Math.floor((p.y - this.oy) / this.cs);
    if (!this.free(c, r) || (c === this.ex && r === this.ey)) return;
    this.cells[r * this.C + c] = 1;
    this.builds++;
    this.sfx("drum");
    this.burst(this.ox + (c + 0.5) * this.cs, this.oy + (r + 0.5) * this.cs, 6, ["#ff6b35", "#ffd60a"], { speed: 100 });
    const st = this.nextStep();
    if (!st) {
      // no way out: it's trapped
      this.trapped = true;
      this.hit();
      this.add(300 + Math.max(0, 40 - this.builds) * 10, this.ox + (this.ex + 0.5) * this.cs, this.oy + this.ey * this.cs, "#ffd60a");
      this.sfx("good");
      this.round++;
      this.progress = this.round / this.rounds;
      if (this.round >= this.rounds) return this.win("Contained! The loading screen has been returned to its monitor.");
      this.after(1.2, () => this.newRound());
      return;
    }
    // sometimes the escapee stops to buffer, which gives you a free wall
    if (chance([0.3, 0.22, 0.15][this.round] || 0.15)) {
      this.pop(this.ox + (this.ex + 0.5) * this.cs, this.oy + this.ey * this.cs, "Buffering...", "#ffd60a");
      return;
    }
    this.ex = st.c;
    this.ey = st.r;
    this.moving = 0.25;
    this.sfx("blip", { pitch: 0.7 });
    if (this.ex === 0 || this.ey === 0 || this.ex === this.C - 1 || this.ey === this.R - 1) {
      this.trapped = true; // stops further clicks
      this.after(0.3, () => this.fail("It escaped! A loading screen is now loose on the internet."));
    }
  }
  step(dt) {
    this.moving = Math.max(0, this.moving - dt);
    this.anim.x = lerp(this.anim.x, this.ex, Math.min(1, dt * 14));
    this.anim.y = lerp(this.anim.y, this.ey, Math.min(1, dt * 14));
    this.status = `Round ${Math.min(this.round + 1, 3)}/3 · Walls ${this.builds}`;
  }
  draw(ctx) {
    const { w, h, cs, ox, oy } = this;
    vgrad(ctx, 0, 0, w, h, "#003566", "#001d3d");
    for (let r = 0; r < this.R; r++)
      for (let c = 0; c < this.C; c++) {
        const x = ox + c * cs;
        const y = oy + r * cs;
        const edge = c === 0 || r === 0 || c === this.C - 1 || r === this.R - 1;
        if (this.cells[r * this.C + c]) {
          fillRR(ctx, x + 2, y + 2, cs - 4, cs - 4, 4, "#ff6b35", "#7a2e0e", 2);
          ctx.fillStyle = "rgba(0,0,0,0.25)";
          ctx.fillRect(x + 4, y + cs / 2 - 1, cs - 8, 2);
          ctx.fillRect(x + cs / 2 - 1, y + 4, 2, cs / 2 - 4);
          text(ctx, "🔥", x + cs / 2, y + cs * 0.72, { size: cs * 0.32, font: "sora" });
        } else fillRR(ctx, x + 2, y + 2, cs - 4, cs - 4, 4, edge ? "rgba(255,214,10,0.18)" : "rgba(255,255,255,0.07)", edge ? "rgba(255,214,10,0.4)" : null, 1);
      }
    // the escapee: a little loading window with legs
    const x = ox + (this.anim.x + 0.5) * cs;
    const y = oy + (this.anim.y + 0.5) * cs;
    const run = Math.sin(this.t * 18) * 3;
    line(ctx, x - cs * 0.15, y + cs * 0.15, x - cs * 0.2 + run, y + cs * 0.42, "#ffd60a", 3);
    line(ctx, x + cs * 0.15, y + cs * 0.15, x + cs * 0.2 - run, y + cs * 0.42, "#ffd60a", 3);
    fillRR(ctx, x - cs * 0.38, y - cs * 0.36, cs * 0.76, cs * 0.56, 4, "#fff", "#000", 2);
    fillRR(ctx, x - cs * 0.38, y - cs * 0.36, cs * 0.76, cs * 0.12, 2, "#003566");
    progressBar(ctx, x - cs * 0.28, y - cs * 0.02, cs * 0.56, cs * 0.1, (this.t * 0.3) % 1, { fill: "#ffd60a", track: "#ddd", r: 2 });
    const out = this.ex === 0 || this.ey === 0 || this.ex === this.C - 1 || this.ey === this.R - 1;
    face(ctx, x, y - cs * 0.12, cs * 0.14, this.trapped && !out ? "sad" : "happy", "#000");
    text(ctx, out ? "IT GOT OUT!" : this.trapped ? "TRAPPED!" : "Click a square to build a firewall", w / 2, Math.max(14, oy - 16), { size: 15, color: "#ffd60a", font: "sora" });
  }
}
