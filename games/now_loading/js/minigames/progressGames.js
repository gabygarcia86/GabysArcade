/*
 * Category A: Progress Bar games (1-5).
 *   1 99% FOREVER        Win95 window, mash the bar, close pop-ups, fight rollbacks
 *   2 BAR BALANCER       tilt a beam (which is the progress bar) to keep a ball in a moving zone
 *   3 PROGRESS PANIC     several bars, click whichever one flashes
 *   4 LOADING BAR JUMPER 8-bit auto-runner across a progress bar with gaps and hazards
 *   5 FAKE PROGRESS      a lying bar: stop it on the target percentage
 */
import { MiniGame } from "../miniGame.js";
import {
  TAU, clamp, lerp, rand, randi, pick, chance, text, pixelText, fillRR, rr, circle, progressBar, osWindow, bevel, inRect,
  hourglass, spinner, face, vgrad, scanlines, grid, line, poly, hsl, fitText, shape,
} from "../draw.js";

// =====================================================================================
// 1. 99% FOREVER
// =====================================================================================
const ROLLBACK = ["Rolling back changes...", "Undoing progress for no reason...", "Recalculating... badly.", "Oops! Found more files.", "Re-checking the disk..."];
const ESTIMATES = ["2 seconds", "7 minutes", "3 hours", "4 days", "Almost there", "1 second", "∞", "A little longer", "Ask again later"];
const POPUPS = [
  ["Are you sure?", "Are you sure you want to continue loading?"],
  ["Update available", "A newer version of this loading bar is available!"],
  ["Warning", "Loading may cause loading. Continue?"],
  ["Survey", "How would you rate your waiting experience?"],
  ["Tip of the day", "Did you know? Clicking faster makes it faster."],
];

export class NinetyNineForever extends MiniGame {
  setup() {
    this.timeLimit = 45;
    this.p = 0;
    this.shown = 0;
    this.popup = null;
    this.nextPopup = rand(5, 7);
    this.nextSetback = rand(8, 11);
    this.msg = "Installing Progress.exe...";
    this.est = ESTIMATES[0];
    this.estT = 0;
    this.taps = 0;
    this.press = 0;
    this.stuckTalk = 0;
    this.progress = 0;
  }
  layout() {
    const ww = Math.min(this.w * 0.92, 560);
    const wh = Math.min(this.h * 0.6, 280);
    this.wnd = { x: (this.w - ww) / 2, y: (this.h - wh) / 2 - 10, w: ww, h: wh };
    this.bar = { x: this.wnd.x + 24, y: this.wnd.y + wh * 0.42, w: ww - 48, h: Math.max(28, wh * 0.16) };
  }
  tap(x, y) {
    if (this.popup) {
      this.sfx("buzz", { vol: 0.5 });
      this.pop(this.w / 2, this.wnd.y + 30, "Close the pop-up first!", "#ffe14d", 16);
      return;
    }
    this.taps++;
    this.press = 0.08;
    const stuck = this.p >= 99;
    const add = stuck ? 0.07 + 0.02 * Math.random() : (1.5 + Math.random() * 0.8) / this.lv(1, 0.12);
    this.p = Math.min(100, this.p + add);
    this.add(stuck ? 12 : 4);
    this.sfx("click", { pitch: 0.8 + this.p / 160 });
    const bx = x ?? this.bar.x + (this.bar.w * this.p) / 100;
    this.burst(bx, (y ?? this.bar.y) + this.bar.h / 2, stuck ? 4 : 2, ["#0a1f8f", "#fff"], { speed: 120, size: 4, gravity: 300 });
    if (stuck && this.t > this.stuckTalk) {
      this.stuckTalk = this.t + 1.6;
      this.msg = pick(["99%... AGAIN?", "Almost there! Probably.", "Just one more percent...", "The last 1% is the hardest 99%.", "Still 99%. Keep going!"]);
    }
    if (this.p >= 100) {
      this.progress = 1;
      this.msg = "100%! Installation complete!";
      this.add(Math.round(this.timeLeft * 20), this.w / 2, this.bar.y - 20);
      this.win("It finally said 100%. Frame this moment.");
    }
  }
  onDown(p) {
    if (this.popup) {
      const pu = this.popup;
      if (inRect(p, pu.close)) return this.closePopup();
      if (inRect(p, pu.ok)) {
        // OK does what pop-ups always do: makes it worse
        this.miss(p.x, p.y, "Wrong button!");
        this.p = Math.max(0, this.p - 3);
        this.popup = null;
        this.spawnPopup(true);
        return;
      }
      this.tap(p.x, p.y);
      return;
    }
    const pad = 30;
    if (p.x > this.wnd.x - pad && p.x < this.wnd.x + this.wnd.w + pad && p.y > this.wnd.y - pad && p.y < this.wnd.y + this.wnd.h + pad) this.tap(p.x, p.y);
  }
  onKey(code) {
    if (code === "KeyX") {
      if (this.popup) this.closePopup();
    } else if (code === "Space" || code === "Enter") this.tap();
  }
  closePopup() {
    this.hit();
    this.sfx("pop");
    this.add(60, this.popup.close.x, this.popup.close.y);
    this.popup = null;
  }
  spawnPopup(extra) {
    const [title, body] = pick(POPUPS);
    const pw = Math.min(this.w * 0.8, 320);
    const ph = 130;
    const x = clamp(this.w / 2 - pw / 2 + rand(-60, 60), 6, this.w - pw - 6);
    const y = clamp(this.wnd.y + rand(-30, this.wnd.h - ph + 30), 6, this.h - ph - 6);
    this.popup = { title, body, x, y, w: pw, h: ph, close: { x: x + pw - 24, y: y + 6, w: 18, h: 16 }, ok: { x: x + pw / 2 - 40, y: y + ph - 36, w: 80, h: 26 }, t: 0, extra };
    this.attempts++;
    this.sfx("ding", { pitch: 0.8 });
  }
  step(dt) {
    this.press = Math.max(0, this.press - dt);
    if (!this.over) {
      // the bar slowly slides back while you're not pushing it
      this.p = Math.max(0, this.p - dt * (this.p >= 99 ? 0.05 : 0.9) * (this.p / 100));
      this.nextPopup -= dt;
      if (!this.popup && this.nextPopup <= 0) {
        this.spawnPopup();
        this.nextPopup = rand(5, 8) / this.lv(1, 0.2);
      }
      if (this.popup) {
        this.popup.t += dt;
        this.p = Math.max(0, this.p - dt * 1.2);
      }
      this.nextSetback -= dt;
      if (this.nextSetback <= 0 && this.p > 55) {
        this.nextSetback = rand(6, 9);
        const to = this.p >= 99 ? pick([95, 97, 98]) : Math.max(0, this.p - rand(4, 9));
        this.p = to;
        this.msg = pick(ROLLBACK);
        this.sfx("error");
        this.shake(6);
        this.banner(`ROLLBACK! ${Math.floor(to)}%`, "#ff5a6b");
      }
      this.estT -= dt;
      if (this.estT <= 0) {
        this.estT = 1.3;
        this.est = pick(ESTIMATES);
      }
      this.progress = Math.min(this.p, 99.9) / 100;
      this.tempo(1 + this.p / 140);
    }
    this.shown = lerp(this.shown, this.p, Math.min(1, dt * 14));
  }
  draw(ctx) {
    const { w, h } = this;
    ctx.fillStyle = "#008080";
    ctx.fillRect(0, 0, w, h);
    // desktop icons
    const icons = ["My Computer", "Recycle Bin", "Loading.txt"];
    icons.forEach((n, i) => {
      bevel(ctx, 16, 16 + i * 70, 36, 30, false, "#dfe3e8");
      text(ctx, n, 34, 60 + i * 70, { size: 11, color: "#fff", font: "sora", weight: 400 });
    });
    const W = this.wnd;
    const c = osWindow(ctx, W.x, W.y, W.w, W.h, "Installing Progress.exe", { close: false });
    text(ctx, this.msg, c.x + 10, c.y + 18, { size: 15, align: "left", color: "#000", font: "sora", weight: 600 });
    hourglass(ctx, c.x + c.w - 26, c.y + 22, 26, this.t);
    // the bar: blocky segments like the old days
    const B = this.bar;
    const sink = this.press > 0 ? 2 : 0;
    bevel(ctx, B.x, B.y + sink, B.w, B.h, true, "#fff");
    const segW = Math.max(10, B.h * 0.55);
    const n = Math.floor(((B.w - 8) * this.shown) / 100 / (segW + 3));
    ctx.fillStyle = this.p >= 99 && Math.floor(this.t * 6) % 2 ? "#3a6ee8" : "#0a1f8f";
    for (let i = 0; i < n; i++) ctx.fillRect(B.x + 4 + i * (segW + 3), B.y + 4 + sink, segW, B.h - 8);
    text(ctx, `${Math.floor(this.shown)}%`, W.x + W.w / 2, B.y + B.h + 26, { size: 26, color: "#000", font: "sora", weight: 800 });
    text(ctx, `Time remaining: ${this.est}`, W.x + W.w / 2, B.y + B.h + 54, { size: 13, color: "#333", font: "sora", weight: 400 });
    text(ctx, this.touch ? "TAP THE BAR!" : "CLICK THE BAR!  (or mash SPACE)", W.x + W.w / 2, W.y + W.h - 18, { size: 12, color: "#0a1f8f", font: "sora" });
    // mascot: Loading Larry, an hourglass with feelings
    const lx = W.x + W.w - 40;
    const ly = W.y + W.h + 44;
    if (ly + 30 < h) {
      circle(ctx, lx, ly, 26, "#ffe14d", "#000", 2);
      face(ctx, lx, ly, 22, this.p >= 99 ? "sad" : this.popup ? "angry" : "happy");
      fillRR(ctx, lx - 190, ly - 22, 150, 40, 8, "#ffffe1", "#000", 1.5);
      text(ctx, this.p >= 99 ? "So close... again." : this.popup ? "Not the OK button!" : "Faster! Faster!", lx - 115, ly - 2, { size: 12, color: "#000", font: "comic", weight: 400 });
    }
    // pop-up
    const pu = this.popup;
    if (pu) {
      const k = Math.min(1, pu.t * 8);
      ctx.save();
      ctx.translate(pu.x + pu.w / 2, pu.y + pu.h / 2);
      ctx.scale(k, k);
      ctx.translate(-(pu.x + pu.w / 2), -(pu.y + pu.h / 2));
      ctx.fillStyle = "rgba(0,0,0,0.3)";
      ctx.fillRect(pu.x + 6, pu.y + 6, pu.w, pu.h);
      osWindow(ctx, pu.x, pu.y, pu.w, pu.h, pu.title, { bar: 24, title1: "#8f0a0a", title2: "#e83a3a" });
      text(ctx, "⚠", pu.x + 28, pu.y + 56, { size: 26, color: "#e8a000", font: "sora" });
      wrapText(ctx, pu.body, pu.x + 52, pu.y + 46, pu.w - 64, 15, "#000");
      bevel(ctx, pu.ok.x, pu.ok.y, pu.ok.w, pu.ok.h);
      text(ctx, "OK", pu.ok.x + pu.ok.w / 2, pu.ok.y + pu.ok.h / 2, { size: 13, color: "#000", font: "sora" });
      if (Math.floor(this.t * 4) % 2) {
        ctx.strokeStyle = "#ffe14d";
        ctx.lineWidth = 3;
        ctx.strokeRect(pu.close.x - 3, pu.close.y - 3, pu.close.w + 6, pu.close.h + 6);
      }
      ctx.restore();
    }
  }
}

function wrapText(ctx, str, x, y, maxW, lh, color) {
  ctx.font = `400 13px "Sora", sans-serif`;
  ctx.fillStyle = color;
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  let lineStr = "";
  for (const word of str.split(" ")) {
    const test = lineStr ? `${lineStr} ${word}` : word;
    if (ctx.measureText(test).width > maxW && lineStr) {
      ctx.fillText(lineStr, x, y);
      y += lh;
      lineStr = word;
    } else lineStr = test;
  }
  ctx.fillText(lineStr, x, y);
}

// =====================================================================================
// 2. BAR BALANCER
// =====================================================================================
export class BarBalancer extends MiniGame {
  setup() {
    this.timeLimit = 60;
    this.ball = 0.5; // position along the beam 0..1
    this.v = 0;
    this.tilt = 0;
    this.target = 0;
    this.fill = 0;
    this.zone = 0.5;
    this.zoneW = 0.26;
    this.wind = 0;
    this.windT = 2;
    this.windTarget = 0;
    this.pointerX = null;
    this.inside = false;
    this.progress = 0;
  }
  layout() {
    this.beamW = Math.min(this.w * 0.86, 720);
    this.cx = this.w / 2;
    this.cy = this.h * 0.58;
  }
  onMove(p) {
    this.pointerX = p.x;
  }
  onDown(p) {
    this.pointerX = p.x;
  }
  step(dt) {
    if (this.over) return;
    // control: the pointer sets the tilt directly, keys nudge it
    const ax = this.axis().x;
    if (ax) {
      this.target = clamp(this.target + ax * dt * 1.6, -1, 1);
      this.pointerX = null;
    } else if (this.pointerX !== null) {
      this.target = clamp((this.pointerX - this.cx) / (this.beamW * 0.4), -1, 1);
    } else this.target *= 1 - dt * 1.5;
    this.tilt = lerp(this.tilt, this.target, Math.min(1, dt * 7));
    // wind gusts that change direction
    this.windT -= dt;
    if (this.windT <= 0) {
      this.windT = rand(1.5, 3.2);
      this.windTarget = rand(-1, 1) * this.lv(0.32, 0.2) * (this.t > 20 ? 1.3 : 1);
    }
    this.wind = lerp(this.wind, this.windTarget, dt * 1.5);
    // the ball rolls downhill
    const a = this.tilt * 0.9 + this.wind - this.v * 0.9;
    this.v += a * dt;
    this.ball += this.v * dt;
    if (this.ball < 0.02) {
      this.ball = 0.02;
      this.v = Math.abs(this.v) * 0.4;
      this.sfx("land");
    } else if (this.ball > 0.98) {
      this.ball = 0.98;
      this.v = -Math.abs(this.v) * 0.4;
      this.sfx("land");
    }
    // the safe zone drifts but keeps its size
    this.zone = clamp(0.5 + Math.sin(this.t * 0.55) * 0.28 + Math.sin(this.t * 1.31 + 1) * 0.1, this.zoneW / 2 + 0.02, 1 - this.zoneW / 2 - 0.02);
    const inside = Math.abs(this.ball - this.zone) < this.zoneW / 2;
    if (inside !== this.inside) {
      this.inside = inside;
      if (inside) this.sfx("blip", { pitch: 1.2 });
      else this.sfx("warn", { vol: 0.5 });
    }
    // fills while the ball is in the zone and holds its level outside it (no draining)
    if (inside) {
      this.fill += dt * 0.126;
      this.add(dt * 120); // 3x the rate, so the level is worth the same now that it is 3x shorter
      this.hits += dt;
    }
    this.attempts += dt;
    this.progress = this.fill;
    this.tempo(inside ? 1 : 0.85);
    if (this.fill >= 1) {
      this.progress = 1;
      this.win("Perfectly balanced, as all loading bars should be.");
    }
  }
  draw(ctx) {
    const { w, h } = this;
    vgrad(ctx, 0, 0, w, h, "#f6f2e9", "#e6dfcf");
    // paper grid
    grid(ctx, w, h, 32, "rgba(0,0,0,0.04)");
    text(ctx, "HOLD IT STEADY", w / 2, h * 0.12, { size: Math.min(34, w / 14), color: "#2d2a26", weight: 800 });
    text(ctx, `${Math.round(this.fill * 100)}% loaded`, w / 2, h * 0.12 + 32, { size: 16, color: "#8a8170", font: "sora", weight: 400 });
    // wind indicator
    const wx = w / 2 + this.wind * 120;
    ctx.globalAlpha = Math.min(1, Math.abs(this.wind) * 3);
    for (let i = 0; i < 3; i++) {
      const y = h * 0.28 + i * 14;
      line(ctx, w / 2, y, wx, y, "#9fb3c8", 3);
      poly(ctx, wx, y, 6, 3, this.wind > 0 ? Math.PI / 2 : -Math.PI / 2);
      ctx.fillStyle = "#9fb3c8";
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    // the beam is the progress bar
    const L = this.beamW;
    const ang = this.tilt * 0.22;
    ctx.save();
    ctx.translate(this.cx, this.cy);
    ctx.rotate(ang);
    const bh = 26;
    fillRR(ctx, -L / 2, -bh / 2, L, bh, bh / 2, "#d9d1c0", "#2d2a26", 3);
    fillRR(ctx, -L / 2 + 3, -bh / 2 + 3, (L - 6) * this.fill, bh - 6, bh / 2 - 3, "#6fcf97");
    // safe zone
    const zx = -L / 2 + L * this.zone;
    const zw = L * this.zoneW;
    ctx.fillStyle = this.inside ? "rgba(39,174,96,0.35)" : "rgba(235,87,87,0.25)";
    rr(ctx, zx - zw / 2, -bh / 2 - 8, zw, bh + 16, 8);
    ctx.fill();
    ctx.strokeStyle = this.inside ? "#27ae60" : "#eb5757";
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 5]);
    ctx.stroke();
    ctx.setLineDash([]);
    // ball (the indicator)
    const bx = -L / 2 + L * this.ball;
    circle(ctx, bx, -bh / 2 - 15, 15, "#e07a5f", "#2d2a26", 3);
    ctx.save();
    ctx.translate(bx, -bh / 2 - 15);
    ctx.rotate((this.ball * L) / 15);
    line(ctx, -9, 0, 9, 0, "#2d2a26", 2);
    ctx.restore();
    ctx.restore();
    // pivot
    poly(ctx, this.cx, this.cy + 34, 26, 3);
    ctx.fillStyle = "#2d2a26";
    ctx.fill();
    ctx.fillStyle = "#c9c2b3";
    ctx.fillRect(0, this.cy + 52, w, h - this.cy - 52);
    text(ctx, this.touch ? "Drag left / right to tilt" : "Move the mouse (or ← →) to tilt", w / 2, h - 24, { size: 14, color: "#5c5546", font: "sora", weight: 400 });
  }
}

// =====================================================================================
// 3. PROGRESS PANIC
// =====================================================================================
const FILES = ["cat_video.mp4", "homework_FINAL_v3.doc", "totally_legit.exe", "patch_9001.zip", "more_ram.dmg", "grandma_photos.zip"];
const FILE_COLORS = ["#ff6b35", "#3a86ff", "#8338ec", "#06d6a0", "#ef476f", "#ffbe0b"];

export class ProgressPanic extends MiniGame {
  setup() {
    this.timeLimit = 75;
    this.bars = [];
    for (let i = 0; i < 3; i++) this.addBar();
    this.flashT = 1.6;
    this.progress = 0;
  }
  addBar() {
    const i = this.bars.length;
    this.bars.push({ p: i > 2 ? 0.25 : 0, rate: rand(0.018, 0.028) * (i > 2 ? 1.5 : 1), flash: 0, shake: 0, name: FILES[i], color: FILE_COLORS[i], done: false, appear: 0 });
    if (i > 0) {
      this.banner(`New download: ${FILES[i]}`, FILE_COLORS[i]);
      this.sfx("ding");
    }
    this.layout();
  }
  layout() {
    const n = Math.max(1, this.bars?.length || 3);
    const top = 20;
    const gap = 10;
    const bh = Math.min(84, (this.h - top - 20 - gap * (n - 1)) / n);
    this.rows = [];
    const bw = Math.min(this.w - 32, 760);
    for (let i = 0; i < n; i++) this.rows.push({ x: (this.w - bw) / 2, y: top + i * (bh + gap), w: bw, h: bh });
  }
  hitBar(i, px, py) {
    const b = this.bars[i];
    if (!b || b.done) return;
    const r = this.rows[i];
    if (b.flash > 0) {
      b.flash = 0;
      b.p = Math.min(1, b.p + 0.03);
      this.hit();
      this.add(50, px ?? r.x + r.w / 2, py ?? r.y + r.h / 2);
      this.sfx("coin");
      this.burst(px ?? r.x + r.w * b.p, py ?? r.y + r.h / 2, 10, [b.color, "#fff"], { speed: 220 });
    } else {
      b.p = Math.max(0, b.p - 0.04);
      b.shake = 0.3;
      this.miss(px ?? r.x + r.w / 2, py ?? r.y + r.h / 2, "Not that one!");
    }
  }
  onDown(p) {
    this.rows.forEach((r, i) => {
      if (inRect(p, r)) this.hitBar(i, p.x, p.y);
    });
  }
  onKey(code) {
    const m = code.match(/^Digit([1-6])$/) || code.match(/^Numpad([1-6])$/);
    if (m) this.hitBar(Number(m[1]) - 1);
  }
  step(dt) {
    if (this.over) return;
    if (this.bars.length < 6 && this.t > [0, 0, 0, 12, 24, 36][this.bars.length]) this.addBar();
    let total = 0;
    let doneN = 0;
    for (const b of this.bars) {
      b.appear = Math.min(1, b.appear + dt * 3);
      b.shake = Math.max(0, b.shake - dt);
      if (b.done) {
        total += 1;
        doneN++;
        continue;
      }
      b.p = Math.min(1, b.p + b.rate * dt * this.lv(1, 0.1));
      if (b.flash > 0) {
        b.flash -= dt;
        if (b.flash <= 0) {
          b.p = Math.max(0, b.p - 0.25);
          b.shake = 0.5;
          this.mistakes++;
          this.attempts++;
          this.sfx("error");
          this.shake(5);
          const r = this.rows[this.bars.indexOf(b)];
          this.pop(r.x + r.w / 2, r.y + r.h / 2, "-25%! Too slow!", "#ff5a6b");
        }
      }
      if (b.p >= 1) {
        b.done = true;
        b.flash = 0;
        this.add(200);
        this.sfx("good");
        const r = this.rows[this.bars.indexOf(b)];
        this.burst(r.x + r.w, r.y + r.h / 2, 24, [b.color, "#fff", "#ffe14d"], { speed: 300 });
      }
      total += b.p;
    }
    this.progress = total / 6;
    this.status = `${doneN}/${this.bars.length} done`;
    this.flashT -= dt;
    if (this.flashT <= 0) {
      const live = this.bars.filter((b) => !b.done && b.flash <= 0);
      if (live.length) {
        const b = pick(live);
        b.flash = Math.max(0.9, 1.7 - this.t * 0.01) / Math.sqrt(this.level);
        this.sfx("warn", { vol: 0.6, pitch: 1 + this.bars.indexOf(b) * 0.08 });
      }
      this.flashT = Math.max(0.55, rand(1.0, 1.6) - this.t * 0.008) / this.level;
    }
    this.tempo(1 + this.bars.filter((b) => b.flash > 0).length * 0.08);
    if (this.bars.length === 6 && doneN === 6) this.win("All six downloads finished. Your bandwidth salutes you.");
  }
  draw(ctx) {
    const { w, h } = this;
    vgrad(ctx, 0, 0, w, h, "#fff4e0", "#ffd8a8");
    // retro sun stripes
    for (let i = 0; i < 8; i++) {
      ctx.fillStyle = i % 2 ? "rgba(255,107,53,0.07)" : "rgba(247,197,72,0.08)";
      ctx.beginPath();
      ctx.moveTo(w / 2, h * 1.2);
      ctx.arc(w / 2, h * 1.2, Math.max(w, h) * 1.3, Math.PI + (i / 8) * Math.PI, Math.PI + ((i + 1) / 8) * Math.PI);
      ctx.fill();
    }
    this.bars.forEach((b, i) => {
      const r = this.rows[i];
      if (!r) return;
      const sx = b.shake > 0 ? Math.sin(this.t * 60) * 6 * b.shake : 0;
      const x = r.x + sx + (1 - b.appear) * w;
      const flash = b.flash > 0 && Math.floor(this.t * 10) % 2 === 0;
      fillRR(ctx, x, r.y, r.w, r.h, 14, flash ? "#ff3b3b" : "#fff", "#2b2d42", 3);
      const pad = 10;
      const keyW = r.h - pad * 2;
      fillRR(ctx, x + pad, r.y + pad, keyW, keyW, 10, b.color);
      text(ctx, String(i + 1), x + pad + keyW / 2, r.y + r.h / 2, { size: keyW * 0.55, color: "#fff", weight: 800 });
      const bx = x + pad * 2 + keyW;
      const bw = r.w - keyW - pad * 3;
      const nameSize = Math.min(15, r.h * 0.22);
      text(ctx, b.name, bx, r.y + pad + nameSize * 0.6, { size: nameSize, align: "left", color: flash ? "#fff" : "#2b2d42", font: "mono" });
      text(ctx, b.done ? "DONE ✓" : flash ? "CLICK ME!" : `${Math.floor(b.p * 100)}%`, bx + bw, r.y + pad + nameSize * 0.6, { size: nameSize, align: "right", color: flash ? "#fff" : "#2b2d42" });
      const barH = Math.max(10, r.h - pad * 2 - nameSize * 1.6);
      progressBar(ctx, bx, r.y + r.h - pad - barH, bw, barH, b.p, { fill: b.done ? "#06d6a0" : b.color, track: "rgba(43,45,66,0.12)", stripes: !b.done, t: this.t });
      if (b.flash > 0) {
        // countdown ring
        const cx = x + r.w - 6;
        const cy = r.y + 6;
        ctx.beginPath();
        ctx.arc(cx, cy, 14, -Math.PI / 2, -Math.PI / 2 + TAU * (b.flash / 1.7));
        ctx.strokeStyle = "#ffe14d";
        ctx.lineWidth = 5;
        ctx.stroke();
      }
    });
  }
}

// =====================================================================================
// 4. LOADING BAR JUMPER (8-bit)
// =====================================================================================
const VH = 270; // virtual height in pixels

export class BarJumper extends MiniGame {
  setup() {
    this.lives = 3;
    this.maxLives = 3;
    this.L = 5600;
    this.groundY = 210;
    this.px = 60;
    this.py = this.groundY - 16;
    this.vy = 0;
    this.onGround = true;
    this.jumpHeld = false;
    this.inv = 0;
    this.speed = this.lv(120, 0.12);
    this.cam = 0;
    this.coyote = 0;
    this.buffer = 0;
    this.build();
    this.progress = 0;
    this.stars = Array.from({ length: 50 }, () => ({ x: rand(0, 2000), y: rand(0, 160), s: chance(0.2) ? 2 : 1 }));
  }
  build() {
    this.ground = [];
    this.obs = [];
    let x = -100;
    let first = true;
    while (x < this.L + 400) {
      const len = first ? 520 : rand(180, 420);
      this.ground.push({ x, w: len });
      if (!first && len > 220) {
        const k = randi(0, 2);
        const ox = x + rand(70, len - 60);
        if (k === 0) this.obs.push({ type: "spin", x: ox, y: this.groundY - 14, r: 12 });
        else if (k === 1) this.obs.push({ type: "pixel", x: ox, y: this.groundY - rand(40, 62), r: 9, ph: rand(0, 6) });
        else this.obs.push({ type: "glass", x: ox, y: this.groundY - 18, r: 12, ph: rand(0, 6) });
      }
      x += len;
      first = false;
      if (x < this.L - 100) x += rand(56, 86) + (x / this.L) * 30;
    }
  }
  layout() {
    this.s = this.h / VH;
    this.vw = this.w / this.s;
  }
  jump() {
    this.buffer = 0.12;
  }
  onDown() {
    this.jump();
    this.jumpHeld = true;
  }
  onUp() {
    this.jumpHeld = false;
  }
  onKey(code) {
    if (["Space", "ArrowUp", "KeyW", "Enter"].includes(code)) {
      this.jump();
      this.jumpHeld = true;
    }
  }
  onKeyUp(code) {
    if (["Space", "ArrowUp", "KeyW", "Enter"].includes(code)) this.jumpHeld = false;
  }
  groundAt(x) {
    for (const g of this.ground) if (x + 6 > g.x && x - 6 < g.x + g.w) return true;
    return false;
  }
  hurt(msg) {
    if (this.inv > 0) return;
    this.lives--;
    this.mistakes++;
    this.inv = 1.4;
    this.sfx("hit");
    this.shake(8);
    this.pop(this.w * 0.3, this.h * 0.4, msg, "#ff5a6b");
    this.burst((this.px - this.cam) * this.s, this.py * this.s, 16, ["#ff5a5a", "#ffe14d"], { speed: 200 });
    if (this.lives <= 0) this.fail("Out of hearts. The bar will remain unloaded.");
  }
  step(dt) {
    this.inv = Math.max(0, this.inv - dt);
    if (this.over) return;
    this.buffer -= dt;
    const sp = this.speed * (1 + this.px / this.L * 0.45);
    this.px += sp * dt;
    // gravity, lighter while jump is held going up
    const g = this.vy < 0 && (this.jumpHeld || this.key("action") || this.key("up")) ? 650 : 1500;
    this.vy += g * dt;
    this.py += this.vy * dt;
    const supported = this.groundAt(this.px);
    if (supported && this.py >= this.groundY - 16 && this.vy >= 0 && this.py < this.groundY + 4) {
      if (!this.onGround) this.sfx("land", { vol: 0.5 });
      this.py = this.groundY - 16;
      this.vy = 0;
      this.onGround = true;
      this.coyote = 0.09;
    } else {
      if (this.onGround) this.coyote = 0.09;
      this.onGround = false;
      this.coyote -= dt;
    }
    if (this.buffer > 0 && (this.onGround || this.coyote > 0)) {
      this.vy = -360;
      this.onGround = false;
      this.coyote = 0;
      this.buffer = 0;
      this.sfx("jump");
    }
    if (this.py > VH + 30) {
      this.hurt("Fell into a gap!");
      // respawn on the next solid ground
      let nx = this.px;
      while (!this.groundAt(nx) && nx < this.L + 500) nx += 10;
      this.px = nx + 20;
      this.py = this.groundY - 60;
      this.vy = 0;
    }
    for (const o of this.obs) {
      if (o.hit) continue;
      let oy = o.y;
      if (o.type === "pixel") oy += Math.sin(this.t * 3 + o.ph) * 10;
      if (o.type === "glass") oy += Math.abs(Math.sin(this.t * 4 + o.ph)) * -14;
      if (Math.abs(o.x - this.px) < o.r + 7 && Math.abs(oy - (this.py + 2)) < o.r + 8) {
        o.hit = true;
        this.hurt(o.type === "spin" ? "Spun out!" : o.type === "pixel" ? "Broken pixel!" : "Out of time!");
      } else if (!o.passed && o.x < this.px - 20) {
        o.passed = true;
        this.add(25);
      }
    }
    this.cam = this.px - this.vw * 0.3;
    this.progress = clamp(this.px / this.L, 0, 1);
    this.add(dt * 10);
    if (this.px >= this.L) {
      this.progress = 1;
      this.add(this.lives * 300, this.w / 2, this.h / 2);
      this.win("You ran the entire progress bar. Your legs are 100% loaded.");
    }
  }
  draw(ctx) {
    const { w, h } = this;
    const s = this.s;
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = "#1b1b3a";
    ctx.fillRect(0, 0, w, h);
    // pixel stars and a giant LOADING sign in the distance (parallax)
    for (const st of this.stars) {
      const x = ((st.x - this.cam * 0.2) % 2000 + 2000) % 2000;
      if (x * s > w) continue;
      ctx.fillStyle = "#c9b6ff";
      ctx.fillRect(Math.floor(x * s), Math.floor(st.y * s), st.s * s, st.s * s);
    }
    const sx = ((300 - this.cam * 0.35) % 1400 + 1400) % 1400 - 200;
    pixelText(ctx, "LOADING", sx * s, 70 * s, 6 * s, "rgba(105,54,104,0.7)");
    ctx.save();
    ctx.scale(s, s);
    ctx.translate(-Math.floor(this.cam), 0);
    // ground: the progress bar itself, with % markers
    for (const g of this.ground) {
      if (g.x + g.w < this.cam - 20 || g.x > this.cam + this.vw + 20) continue;
      ctx.fillStyle = "#0d0d22";
      ctx.fillRect(g.x, this.groundY, g.w, VH - this.groundY);
      const loaded = g.x < this.px;
      ctx.fillStyle = loaded ? "#3be37f" : "#2a5d48";
      ctx.fillRect(g.x, this.groundY, g.w, 14);
      ctx.fillStyle = loaded ? "#a6ffcb" : "#3a7d61";
      for (let x = g.x + ((-g.x % 12) + 12) % 12; x < g.x + g.w - 4; x += 12) ctx.fillRect(x, this.groundY + 3, 6, 8);
      ctx.fillStyle = "#693668";
      ctx.fillRect(g.x, this.groundY + 14, g.w, 3);
    }
    for (let pct = 10; pct <= 100; pct += 10) {
      const x = (pct / 100) * this.L;
      if (x < this.cam - 40 || x > this.cam + this.vw + 40) continue;
      pixelText(ctx, `${pct}%`, x, this.groundY + 34, 2, "#ffe14d");
    }
    // finish flag
    const fx = this.L;
    ctx.fillStyle = "#fff";
    ctx.fillRect(fx, this.groundY - 70, 3, 70);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) {
      ctx.fillStyle = (i + j) % 2 ? "#000" : "#fff";
      ctx.fillRect(fx + 3 + i * 6, this.groundY - 70 + j * 6, 6, 6);
    }
    // obstacles
    for (const o of this.obs) {
      if (o.x < this.cam - 40 || o.x > this.cam + this.vw + 40 || o.hit) continue;
      if (o.type === "spin") spinner(ctx, o.x, o.y, o.r, this.t, { color: "#ff5ab4", spokes: 8, width: 4 });
      else if (o.type === "pixel") {
        const oy = o.y + Math.sin(this.t * 3 + o.ph) * 10;
        ctx.fillStyle = ["#ff00aa", "#00f0ff", "#f0ff00"][Math.floor(this.t * 8) % 3];
        ctx.fillRect(o.x - 8, oy - 8, 16, 16);
        ctx.fillStyle = "#000";
        ctx.fillRect(o.x - 3, oy - 3, 6, 6);
      } else {
        const oy = o.y - Math.abs(Math.sin(this.t * 4 + o.ph)) * 14;
        hourglass(ctx, o.x, oy, 20, this.t, "#ffd34d", "#ffb000");
      }
    }
    // player: a little pixel loading-bot
    if (!(this.inv > 0 && Math.floor(this.t * 16) % 2)) {
      const x = Math.floor(this.px) - 8;
      const y = Math.floor(this.py) - 16;
      const run = this.onGround ? Math.floor(this.t * 12) % 2 : 2;
      ctx.fillStyle = "#ffe14d";
      ctx.fillRect(x, y, 16, 14);
      ctx.fillStyle = "#000";
      ctx.fillRect(x + 10, y + 4, 3, 3);
      ctx.fillStyle = "#ff5a5a";
      ctx.fillRect(x, y + 14, 16, 8);
      ctx.fillStyle = "#4df0a0";
      ctx.fillRect(x + 2, y + 16, 12 * this.progress + 1, 3);
      ctx.fillStyle = "#fff";
      if (run === 0) {
        ctx.fillRect(x + 2, y + 22, 4, 8);
        ctx.fillRect(x + 10, y + 22, 4, 6);
      } else if (run === 1) {
        ctx.fillRect(x + 2, y + 22, 4, 6);
        ctx.fillRect(x + 10, y + 22, 4, 8);
      } else {
        ctx.fillRect(x, y + 22, 4, 5);
        ctx.fillRect(x + 12, y + 20, 4, 5);
      }
    }
    ctx.restore();
    // top progress strip
    progressBar(ctx, 12, 10, w - 24, 10, this.progress, { fill: "#3be37f", track: "#0d0d22", r: 0 });
  }
}

// =====================================================================================
// 5. FAKE PROGRESS
// =====================================================================================
const MODES = ["forward", "reverse", "pause", "jump", "stutter", "sprint"];

export class FakeProgress extends MiniGame {
  setup() {
    this.round = 0;
    this.rounds = 5;
    this.lives = 3;
    this.maxLives = 3;
    this.result = null;
    this.progress = 0;
    this.newRound();
  }
  newRound() {
    this.round++;
    this.target = randi(18, 92);
    this.v = rand(0, 15);
    this.mode = "forward";
    this.modeT = rand(0.6, 1.2);
    this.speed = this.lv(26 + this.round * 6, 0.12);
    this.lies = this.round >= 3;
    this.result = null;
    this.status = `Target ${this.round}/${this.rounds}`;
    this.labelOffset = 0;
  }
  layout() {
    const bw = Math.min(this.w * 0.86, 700);
    this.bar = { x: (this.w - bw) / 2, y: this.h * 0.38, w: bw, h: Math.max(34, this.h * 0.08) };
    const bs = Math.min(180, this.w * 0.42);
    this.btn = { x: this.w / 2 - bs / 2, y: Math.min(this.h - 100, this.h * 0.66), w: bs, h: Math.min(80, this.h * 0.14) };
  }
  stop() {
    if (this.result) return;
    const diff = Math.abs(this.v - this.target);
    const ok = diff <= 2.2;
    this.result = { ok, diff, t: 1.2, at: this.v };
    if (ok) {
      this.hit();
      const pts = Math.round(400 - diff * 100);
      this.add(pts, this.w / 2, this.bar.y - 30);
      this.sfx("good");
      this.burst(this.bar.x + (this.bar.w * this.v) / 100, this.bar.y + this.bar.h / 2, 20, ["#00f0ff", "#ff2bd6", "#fff"], { speed: 260 });
    } else {
      this.lives--;
      this.miss(this.w / 2, this.bar.y - 30, `Off by ${diff.toFixed(1)}%`);
      this.shake(8);
      if (this.lives <= 0) this.fail("The bar lied. You believed it. Classic.");
    }
    this.progress = this.hits / this.rounds;
  }
  onDown(p) {
    if (inRect(p, this.btn) || p.y > this.bar.y - 40) this.stop();
  }
  onKey(code) {
    if (code === "Space" || code === "Enter") this.stop();
  }
  step(dt) {
    if (this.result) {
      this.result.t -= dt;
      if (this.result.t <= 0 && !this.over) {
        if (this.hits >= this.rounds) {
          this.win("You saw through every lie. Trust no progress bar.");
          return;
        }
        if (this.round >= this.rounds + 3) return this.fail("Ran out of targets.");
        this.newRound();
      }
      return;
    }
    if (this.over) return;
    this.modeT -= dt;
    if (this.modeT <= 0) {
      this.mode = pick(this.round < 2 ? ["forward", "reverse", "pause", "forward"] : MODES);
      this.modeT = rand(0.4, 1.3) / Math.sqrt(this.level);
      if (this.mode === "jump") {
        this.v = clamp(this.v + rand(-18, 18), 0, 100);
        this.sfx("glitch");
        this.shake(3);
      }
      if (this.lies) this.labelOffset = randi(-9, 9);
    }
    let d = 0;
    if (this.mode === "forward") d = this.speed;
    else if (this.mode === "reverse") d = -this.speed * 0.8;
    else if (this.mode === "sprint") d = this.speed * 2.2;
    else if (this.mode === "stutter") d = Math.sin(this.t * 30) * this.speed * 3;
    this.v += d * dt;
    if (this.v > 100) {
      this.v = 100;
      this.mode = "reverse";
    }
    if (this.v < 0) {
      this.v = 0;
      this.mode = "forward";
    }
  }
  draw(ctx) {
    const { w, h } = this;
    vgrad(ctx, 0, 0, w, h, "#12001f", "#2b0f3a");
    // glitch blocks
    for (let i = 0; i < 6; i++) {
      if (Math.random() < 0.25) {
        ctx.fillStyle = pick(["rgba(255,43,214,0.15)", "rgba(0,240,255,0.15)", "rgba(240,255,0,0.1)"]);
        ctx.fillRect(rand(0, w), rand(0, h), rand(30, 200), rand(4, 20));
      }
    }
    const B = this.bar;
    const label = this.lies && !this.result ? clamp(Math.round(this.v) + this.labelOffset, 0, 100) : Math.round(this.v);
    text(ctx, `TARGET: ${this.target}%`, w / 2, B.y - 70, { size: Math.min(40, w / 12), color: "#f0ff00", font: "mono", shadow: "#f0ff00" });
    if (this.lies) text(ctx, "⚠ the label is lying: watch the bar", w / 2, B.y - 36, { size: 13, color: "#ff2bd6", font: "mono" });
    // RGB-split bar
    const jit = this.mode === "stutter" || this.mode === "jump" ? 3 : 0;
    for (const [c, o] of [["rgba(255,43,214,0.7)", -2 - jit], ["rgba(0,240,255,0.7)", 2 + jit]]) {
      ctx.fillStyle = c;
      ctx.fillRect(B.x + o, B.y, (B.w * this.v) / 100, B.h);
    }
    ctx.fillStyle = "#fff";
    ctx.fillRect(B.x, B.y, (B.w * this.v) / 100, B.h);
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 2;
    ctx.strokeRect(B.x, B.y, B.w, B.h);
    // target marker with tolerance band
    const tx = B.x + (B.w * this.target) / 100;
    ctx.fillStyle = "rgba(240,255,0,0.25)";
    ctx.fillRect(tx - (B.w * 2.2) / 100, B.y - 10, (B.w * 4.4) / 100, B.h + 20);
    line(ctx, tx, B.y - 14, tx, B.y + B.h + 14, "#f0ff00", 3);
    // fake label
    text(ctx, `${label}%`, B.x + (B.w * this.v) / 100, B.y + B.h + 30, { size: 22, color: "#00f0ff", font: "mono" });
    text(ctx, `status: ${this.mode === "forward" ? "loading" : this.mode === "reverse" ? "unloading?!" : this.mode === "pause" ? "thinking..." : this.mode === "jump" ? "TELEPORTING" : this.mode === "sprint" ? "turbo mode" : "having a moment"}`, w / 2, B.y + B.h + 60, { size: 14, color: "#b88cff", font: "mono" });
    // stop button
    const S = this.btn;
    const pulse = 1 + Math.sin(this.t * 6) * 0.03;
    ctx.save();
    ctx.translate(S.x + S.w / 2, S.y + S.h / 2);
    ctx.scale(pulse, pulse);
    fillRR(ctx, -S.w / 2, -S.h / 2, S.w, S.h, 14, "#ff2b4f", "#fff", 3);
    text(ctx, "STOP", 0, 0, { size: S.h * 0.45, color: "#fff", weight: 800 });
    ctx.restore();
    if (this.result) {
      const R = this.result;
      text(ctx, R.ok ? "ACCEPTED" : "REJECTED", w / 2, h * 0.2, { size: Math.min(54, w / 9), color: R.ok ? "#00f0ff" : "#ff2b4f", font: "mono", shadow: R.ok ? "#00f0ff" : "#ff2b4f" });
    }
    scanlines(ctx, w, h, 0.18);
  }
}
