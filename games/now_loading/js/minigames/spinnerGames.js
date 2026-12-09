/*
 * Category B: Spinning Loader games (6-10).
 *   6 SPINNER SURVIVOR  neon maze, momentum steering, % pickups, lasers
 *   7 SPIN CYCLE        tap rhythm to hold RPM in a band; overheating
 *   8 SPINNER SMASH     comic-book survival against a giant spinner's arms and gap shockwaves
 *   9 SPINNING CIRCUS   plate spinning: keep each plate's speed in its zone
 *  10 SPIN THE DOWNLOAD holographic wheel, stop on the requested piece
 */
import { MiniGame } from "../miniGame.js";
import {
  TAU, clamp, lerp, rand, randi, pick, chance, shuffle, text, fillRR, rr, circle, poly, star, line, spinner, ringSpinner,
  vgrad, grid, halftone, burstShape, face, segDist, angleDiff, shape, SHAPES, skull, fileIcon, radial, hsl, progressBar,
} from "../draw.js";

// =====================================================================================
// 6. SPINNER SURVIVOR
// =====================================================================================
export class SpinnerSurvivor extends MiniGame {
  setup() {
    this.timeLimit = 90;
    this.lives = 3;
    this.maxLives = 3;
    this.inv = 0;
    this.vx = 0;
    this.vy = 0;
    this.holding = false;
    this.ptr = null;
    this.trail = [];
    this.x = undefined;
    this.y = undefined;
    this.lastCs = 0;
    this.portrait = this.h > this.w;
    this.cols = this.portrait ? 7 : 11;
    this.rows = this.portrait ? 10 : 7;
    this.makeMaze();
    this.progress = 0;
  }
  makeMaze() {
    const C = this.cols;
    const R = this.rows;
    // walls[c][r] = { n, e, s, w }
    this.cells = Array.from({ length: C }, () => Array.from({ length: R }, () => ({ n: true, e: true, s: true, w: true, seen: false })));
    const stack = [[0, 0]];
    this.cells[0][0].seen = true;
    while (stack.length) {
      const [c, r] = stack[stack.length - 1];
      const nb = [];
      if (r > 0 && !this.cells[c][r - 1].seen) nb.push([c, r - 1, "n", "s"]);
      if (c < C - 1 && !this.cells[c + 1][r].seen) nb.push([c + 1, r, "e", "w"]);
      if (r < R - 1 && !this.cells[c][r + 1].seen) nb.push([c, r + 1, "s", "n"]);
      if (c > 0 && !this.cells[c - 1][r].seen) nb.push([c - 1, r, "w", "e"]);
      if (!nb.length) {
        stack.pop();
        continue;
      }
      const [nc, nr, a, b] = pick(nb);
      this.cells[c][r][a] = false;
      this.cells[nc][nr][b] = false;
      this.cells[nc][nr].seen = true;
      stack.push([nc, nr]);
    }
    // knock out a few extra walls so there are loops
    for (let i = 0; i < Math.floor(C * R * 0.08); i++) {
      const c = randi(0, C - 2);
      const r = randi(0, R - 1);
      this.cells[c][r].e = false;
      this.cells[c + 1][r].w = false;
    }
    const spots = [];
    for (let c = 0; c < C; c++) for (let r = 0; r < R; r++) if ((c > 1 || r > 1) && !(c === C - 1 && r === R - 1)) spots.push([c, r]);
    shuffle(spots);
    this.pickups = spots.slice(0, 6).map(([c, r]) => ({ c, r, got: false }));
    this.lasers = spots.slice(6, 6 + Math.round(this.lv(3, 0.3))).map(([c, r]) => ({ c, r, horiz: chance(0.5), ph: rand(0, 3) }));
    this.pc = 0;
    this.pr = 0;
    this.exitOpen = false;
  }
  layout() {
    const pad = 14;
    this.cs = Math.floor(Math.min((this.w - pad * 2) / this.cols, (this.h - pad * 2) / this.rows));
    this.ox = Math.floor((this.w - this.cs * this.cols) / 2);
    this.oy = Math.floor((this.h - this.cs * this.rows) / 2);
    this.r = this.cs * 0.24;
    if (this.x === undefined || this.lastCs !== this.cs) {
      const fx = this.x === undefined ? 0.5 : (this.x - (this.lastOx || 0)) / (this.lastCs || 1);
      const fy = this.y === undefined ? 0.5 : (this.y - (this.lastOy || 0)) / (this.lastCs || 1);
      this.x = this.ox + fx * this.cs;
      this.y = this.oy + fy * this.cs;
    }
    this.lastCs = this.cs;
    this.lastOx = this.ox;
    this.lastOy = this.oy;
    // wall segments
    this.segs = [];
    const { cs, ox, oy } = this;
    for (let c = 0; c < this.cols; c++)
      for (let r = 0; r < this.rows; r++) {
        const k = this.cells[c][r];
        const x = ox + c * cs;
        const y = oy + r * cs;
        if (k.n) this.segs.push([x, y, x + cs, y]);
        if (k.w) this.segs.push([x, y, x, y + cs]);
        if (c === this.cols - 1 && k.e) this.segs.push([x + cs, y, x + cs, y + cs]);
        if (r === this.rows - 1 && k.s) this.segs.push([x, y + cs, x + cs, y + cs]);
      }
  }
  onDown(p) {
    this.holding = true;
    this.ptr = p;
  }
  onMove(p) {
    this.ptr = p;
  }
  onUp() {
    this.holding = false;
  }
  laserOn(l) {
    return (this.t + l.ph) % 2.4 < 1.2;
  }
  crash(msg) {
    if (this.inv > 0) return;
    this.lives--;
    this.mistakes++;
    this.inv = 1.5;
    this.sfx("hit");
    this.shake(7);
    this.pop(this.x, this.y - 20, msg, "#ff3df0");
    this.burst(this.x, this.y, 18, ["#00e5ff", "#ff3df0"], { speed: 240, gravity: 0 });
    if (this.lives <= 0) this.fail("The spinner crashed one too many times.");
  }
  step(dt) {
    this.inv = Math.max(0, this.inv - dt);
    if (this.over) return;
    const maxV = this.cs * 3.2;
    let { x: ax, y: ay } = this.axis();
    if (!ax && !ay && this.holding && this.ptr) {
      const dx = this.ptr.x - this.x;
      const dy = this.ptr.y - this.y;
      const d = Math.hypot(dx, dy);
      if (d > 6) {
        ax = dx / d;
        ay = dy / d;
      }
    }
    const acc = this.cs * 7;
    this.vx += ax * acc * dt;
    this.vy += ay * acc * dt;
    const fr = Math.exp(-dt * 2.6);
    this.vx *= fr;
    this.vy *= fr;
    const sp = Math.hypot(this.vx, this.vy);
    if (sp > maxV) {
      this.vx *= maxV / sp;
      this.vy *= maxV / sp;
    }
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    // walls
    const wt = Math.max(3, this.cs * 0.06);
    for (const [x1, y1, x2, y2] of this.segs) {
      const d = segDist(this.x, this.y, x1, y1, x2, y2);
      if (d < this.r + wt) {
        const horiz = y1 === y2;
        let nx = 0;
        let ny = 0;
        if (horiz) ny = this.y < y1 ? -1 : 1;
        else nx = this.x < x1 ? -1 : 1;
        // end caps: push away from the nearest point instead
        if ((horiz && (this.x < Math.min(x1, x2) || this.x > Math.max(x1, x2))) || (!horiz && (this.y < Math.min(y1, y2) || this.y > Math.max(y1, y2)))) {
          const ex = this.x < Math.min(x1, x2) ? Math.min(x1, x2) : this.x > Math.max(x1, x2) ? Math.max(x1, x2) : this.x;
          const ey = this.y < Math.min(y1, y2) ? Math.min(y1, y2) : this.y > Math.max(y1, y2) ? Math.max(y1, y2) : this.y;
          const l = Math.hypot(this.x - ex, this.y - ey) || 1;
          nx = (this.x - ex) / l;
          ny = (this.y - ey) / l;
        }
        const push = this.r + wt - d;
        this.x += nx * push;
        this.y += ny * push;
        const impact = -(this.vx * nx + this.vy * ny);
        if (impact > 0) {
          if (impact > maxV * 0.6) this.crash("CRASH!");
          else if (impact > maxV * 0.2) this.sfx("land", { vol: 0.4 });
          this.vx += nx * impact * 1.5;
          this.vy += ny * impact * 1.5;
        }
      }
    }
    this.x = clamp(this.x, this.ox + this.r, this.ox + this.cs * this.cols - this.r);
    this.y = clamp(this.y, this.oy + this.r, this.oy + this.cs * this.rows - this.r);
    const c = Math.floor((this.x - this.ox) / this.cs);
    const r = Math.floor((this.y - this.oy) / this.cs);
    for (const p of this.pickups) {
      if (!p.got && p.c === c && p.r === r) {
        p.got = true;
        this.hit();
        this.add(150, this.x, this.y - 20, "#ffe14d");
        this.sfx("coin");
        this.burst(this.x, this.y, 14, ["#ffe14d", "#fff"], { speed: 200, gravity: 0 });
      }
    }
    const got = this.pickups.filter((p) => p.got).length;
    this.progress = got / 7;
    this.status = `% ${got}/6`;
    if (got === 6 && !this.exitOpen) {
      this.exitOpen = true;
      this.banner("EXIT UNLOCKED!", "#4df0a0");
      this.sfx("powerup");
    }
    for (const l of this.lasers) {
      if (l.c === c && l.r === r && this.laserOn(l)) {
        const mid = l.horiz ? this.oy + (r + 0.5) * this.cs : this.ox + (c + 0.5) * this.cs;
        if (Math.abs((l.horiz ? this.y : this.x) - mid) < this.r + 3) this.crash("ZAPPED!");
      }
    }
    if (this.exitOpen && c === this.cols - 1 && r === this.rows - 1) {
      this.progress = 1;
      this.add(Math.round(this.timeLeft * 10) + this.lives * 200, this.x, this.y);
      this.win("The spinner found its way home. It's still spinning, though.");
    }
    this.trail.push(this.x, this.y);
    if (this.trail.length > 30) this.trail.splice(0, 2);
  }
  draw(ctx) {
    const { w, h, cs, ox, oy } = this;
    ctx.fillStyle = "#06001a";
    ctx.fillRect(0, 0, w, h);
    grid(ctx, w, h, cs / 2, "rgba(0,229,255,0.05)", ox, oy);
    // exit
    const ex = ox + (this.cols - 0.5) * cs;
    const ey = oy + (this.rows - 0.5) * cs;
    circle(ctx, ex, ey, cs * 0.36, this.exitOpen ? "rgba(77,240,160,0.35)" : "rgba(255,255,255,0.06)", this.exitOpen ? "#4df0a0" : "#555", 3);
    text(ctx, this.exitOpen ? "EXIT" : "🔒", ex, ey, { size: cs * 0.22, color: this.exitOpen ? "#4df0a0" : "#888", font: this.exitOpen ? "ox" : "sora" });
    // lasers
    for (const l of this.lasers) {
      const x = ox + l.c * cs;
      const y = oy + l.r * cs;
      const on = this.laserOn(l);
      ctx.globalAlpha = on ? 0.9 : 0.15;
      if (l.horiz) line(ctx, x + 4, y + cs / 2, x + cs - 4, y + cs / 2, "#ff2bd6", on ? 4 : 2);
      else line(ctx, x + cs / 2, y + 4, x + cs / 2, y + cs - 4, "#ff2bd6", on ? 4 : 2);
      ctx.globalAlpha = 1;
    }
    // walls with neon glow
    ctx.lineCap = "round";
    ctx.shadowColor = "#00e5ff";
    ctx.shadowBlur = 10;
    ctx.strokeStyle = "#00e5ff";
    ctx.lineWidth = Math.max(3, cs * 0.06) * 1.6;
    ctx.beginPath();
    for (const [x1, y1, x2, y2] of this.segs) {
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
    }
    ctx.stroke();
    ctx.shadowBlur = 0;
    // pickups
    for (const p of this.pickups) {
      if (p.got) continue;
      const x = ox + (p.c + 0.5) * cs;
      const y = oy + (p.r + 0.5) * cs + Math.sin(this.t * 3 + p.c) * 3;
      text(ctx, "%", x, y, { size: cs * 0.36, color: "#ffe14d", shadow: "#ffe14d", blur: 10 });
    }
    // trail + spinner
    for (let i = 0; i < this.trail.length; i += 2) {
      ctx.globalAlpha = (i / this.trail.length) * 0.4;
      circle(ctx, this.trail[i], this.trail[i + 1], this.r * (i / this.trail.length), "#ff3df0");
    }
    ctx.globalAlpha = 1;
    if (!(this.inv > 0 && Math.floor(this.t * 14) % 2)) {
      circle(ctx, this.x, this.y, this.r * 1.1, "rgba(255,61,240,0.15)");
      spinner(ctx, this.x, this.y, this.r, this.t, { color: "#ff3df0", spokes: 8, speed: 4 + Math.hypot(this.vx, this.vy) / cs * 3, width: this.r * 0.28 });
    }
  }
}

// =====================================================================================
// 7. SPIN CYCLE
// =====================================================================================
export class SpinCycle extends MiniGame {
  setup() {
    this.timeLimit = 60;
    this.rpm = 30;
    this.angle = 0;
    this.heat = 0;
    this.fill = 0;
    this.band = [55, 95];
    this.bandTarget = [55, 95];
    this.bandT = 6;
    this.stall = 0;
    this.humT = 0;
    this.taps = [];
    this.progress = 0;
    this.steam = 0;
  }
  layout() {
    this.cx = this.w / 2;
    this.cy = this.h * 0.47;
    this.R = Math.min(this.w * 0.3, this.h * 0.3, 190);
  }
  tap() {
    this.rpm += 13 * (1 - this.rpm / 260);
    this.sfx("tap", { pitch: 0.7 + this.rpm / 150 });
    this.taps.push(this.t);
    this.burst(this.cx, this.cy - this.R, 3, ["#fff", "#7ad3ff"], { speed: 120, angle: -Math.PI / 2, spread: 1.2 });
  }
  onDown() {
    this.tap();
  }
  onKey(code) {
    if (code === "Space" || code === "Enter" || code === "ArrowUp") this.tap();
  }
  step(dt) {
    this.angle += (this.rpm / 60) * TAU * dt * 0.5;
    if (this.over) return;
    this.rpm = Math.max(0, this.rpm - (this.rpm * 0.32 + 6) * dt);
    this.bandT -= dt;
    if (this.bandT <= 0) {
      this.bandT = rand(4.5, 7) / this.level;
      const c = rand(55, 130);
      const wdt = Math.max(22, 44 - this.t * 0.4);
      this.bandTarget = [c - wdt / 2, c + wdt / 2];
      this.banner("Speed zone moved!", "#ffcf56");
      this.sfx("whoosh");
    }
    this.band[0] = lerp(this.band[0], this.bandTarget[0], dt * 2);
    this.band[1] = lerp(this.band[1], this.bandTarget[1], dt * 2);
    const inBand = this.rpm >= this.band[0] && this.rpm <= this.band[1];
    if (inBand) {
      this.fill += dt / 22;
      this.add(dt * 30);
      this.hits += dt;
    }
    this.attempts += dt;
    if (this.rpm > this.band[1]) this.heat += ((this.rpm - this.band[1]) / 45) * dt * this.lv(1, 0.15);
    else this.heat = Math.max(0, this.heat - dt * 0.22);
    this.steam = this.heat;
    if (this.heat > 0.4 && Math.random() < this.heat * 0.5) this.burst(this.cx + rand(-this.R, this.R), this.cy - this.R * 0.6, 1, ["rgba(255,255,255,0.7)"], { speed: 60, angle: -Math.PI / 2, spread: 0.8, gravity: -80, size: 12, kind: 1, life: 1 });
    if (this.heat >= 1) return this.fail("OVERHEATED. The loading wheel melted into a loading puddle.");
    if (this.rpm < 12 && this.t > 2) {
      this.stall += dt;
      if (this.stall > 1.6) return this.fail("Stalled. The wheel stopped spinning, so time stopped too.");
    } else this.stall = 0;
    this.humT -= dt;
    if (this.humT <= 0) {
      this.humT = 0.12;
      this.sfx("hum", { pitch: 0.5 + this.rpm / 80, vol: 0.6 });
    }
    this.progress = this.fill;
    this.status = inBand ? "IN THE ZONE" : this.rpm > this.band[1] ? "TOO FAST!" : "TOO SLOW";
    this.tempo(0.7 + this.rpm / 160);
    if (this.fill >= 1) {
      this.progress = 1;
      this.win("Spin cycle complete. Your progress is clean and fluffy.");
    }
  }
  draw(ctx) {
    const { w, h, cx, cy, R } = this;
    vgrad(ctx, 0, 0, w, h, "#ffe9a8", "#ffb35c");
    // bubbles
    for (let i = 0; i < 14; i++) {
      const bx = ((i * 97 + this.t * 20 * (1 + (i % 3))) % (w + 60)) - 30;
      const by = h - ((i * 61 + this.t * 30) % (h + 60));
      circle(ctx, bx, by, 6 + (i % 4) * 3, "rgba(255,255,255,0.25)", "rgba(255,255,255,0.5)", 1.5);
    }
    // gauge arc above the wheel
    const gR = R * 1.35;
    const a0 = Math.PI * 1.15;
    const a1 = Math.PI * 1.85;
    const toA = (v) => a0 + (a1 - a0) * clamp(v / 160, 0, 1);
    ctx.lineCap = "butt";
    ctx.beginPath();
    ctx.arc(cx, cy, gR, a0, a1);
    ctx.strokeStyle = "rgba(0,0,0,0.15)";
    ctx.lineWidth = 22;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, gR, toA(this.band[0]), toA(this.band[1]));
    ctx.strokeStyle = "#2ecc71";
    ctx.lineWidth = 22;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, gR, toA(this.band[1]), a1);
    ctx.strokeStyle = "rgba(231,76,60,0.55)";
    ctx.stroke();
    const na = toA(this.rpm);
    line(ctx, cx + Math.cos(na) * (gR - 26), cy + Math.sin(na) * (gR - 26), cx + Math.cos(na) * (gR + 18), cy + Math.sin(na) * (gR + 18), "#222", 6);
    // machine body
    fillRR(ctx, cx - R * 1.25, cy - R * 1.2, R * 2.5, R * 2.55, 26, "#fffdf5", "#3a2a1a", 5);
    circle(ctx, cx, cy + R * 0.1, R, "#cfd8dc", "#3a2a1a", 5);
    circle(ctx, cx, cy + R * 0.1, R * 0.82, radial(ctx, cx - R * 0.2, cy - R * 0.1, R, "#9ee0ff", "#3a8fd6"));
    // spinning loading wheel inside
    ctx.save();
    ctx.translate(cx, cy + R * 0.1);
    ctx.rotate(this.angle);
    for (let i = 0; i < 8; i++) {
      ctx.rotate(TAU / 8);
      ctx.globalAlpha = 0.25 + 0.75 * (i / 7);
      fillRR(ctx, R * 0.25, -R * 0.07, R * 0.45, R * 0.14, R * 0.07, "#fff");
    }
    ctx.globalAlpha = 1;
    ctx.restore();
    face(ctx, cx, cy + R * 0.1, R * 0.22, this.heat > 0.6 ? "angry" : this.rpm < 25 ? "sad" : "happy", "#08324f");
    // heat thermometer
    const tx = cx + R * 1.5;
    const th = R * 2;
    if (tx + 20 < w) {
      fillRR(ctx, tx - 9, cy - th / 2, 18, th, 9, "#fff", "#3a2a1a", 3);
      fillRR(ctx, tx - 5, cy + th / 2 - 4 - (th - 8) * this.heat, 10, (th - 8) * this.heat, 5, this.heat > 0.7 ? "#e74c3c" : "#f39c12");
      text(ctx, "HEAT", tx, cy + th / 2 + 16, { size: 12, color: "#3a2a1a" });
    }
    text(ctx, `${Math.round(this.rpm)} RPM`, cx, cy + R * 1.5, { size: 22, color: "#3a2a1a", weight: 800 });
    text(ctx, this.touch ? "TAP TO SPIN" : "CLICK / SPACE TO SPIN", cx, h - 18, { size: 14, color: "#3a2a1a" });
  }
}

// =====================================================================================
// 8. SPINNER SMASH
// =====================================================================================
export class SpinnerSmash extends MiniGame {
  setup() {
    this.timeLimit = 45;
    this.survival = true;
    this.lives = 3;
    this.maxLives = 3;
    this.inv = 0;
    this.ang = 0;
    this.omega = 1.1;
    this.omegaTarget = 1.1;
    this.arms = 2;
    this.warn = 0;
    this.revT = 5;
    this.rings = [];
    this.ringT = 6;
    this.words = [];
    this.px = null;
    this.ptr = null;
    this.drag = null;
    this.hideCursor = true;
    this.progress = 0;
  }
  layout() {
    this.cx = this.w / 2;
    this.cy = this.h / 2;
    this.R = Math.min(this.w, this.h) * 0.46;
    this.hub = this.R * 0.14;
    if (this.px === null) {
      this.px = this.cx;
      this.py = this.cy - this.R * 0.6;
    }
    this.pr = Math.max(9, this.R * 0.04);
  }
  onDown(p) {
    if (p.pointerType !== "mouse") this.drag = { x: p.x, y: p.y, id: p.id };
    else this.ptr = p;
  }
  onMove(p) {
    if (this.drag && p.id === this.drag.id) {
      this.px += (p.x - this.drag.x) * 1.25;
      this.py += (p.y - this.drag.y) * 1.25;
      this.drag.x = p.x;
      this.drag.y = p.y;
    } else if (p.pointerType === "mouse") this.ptr = p;
  }
  onUp(p) {
    if (this.drag && p.id === this.drag.id) this.drag = null;
  }
  ouch(msg) {
    if (this.inv > 0) return;
    this.lives--;
    this.mistakes++;
    this.inv = 1.5;
    this.sfx("hit");
    this.shake(10);
    this.words.push({ x: this.px, y: this.py, t: 0.8, s: pick(["POW!", "BONK!", "WHAM!", "OOF!"]) });
    if (this.lives <= 0) this.fail(msg);
  }
  step(dt) {
    this.inv = Math.max(0, this.inv - dt);
    for (const wd of this.words) wd.t -= dt;
    this.words = this.words.filter((wd) => wd.t > 0);
    this.ang += this.omega * dt;
    this.omega = lerp(this.omega, this.omegaTarget, dt * 2.5);
    if (this.over) return;
    // movement
    const sp = this.R * 1.5;
    const a = this.axis();
    if (a.x || a.y) {
      this.px += a.x * sp * dt;
      this.py += a.y * sp * dt;
      this.ptr = null;
    } else if (this.ptr && !this.drag) {
      const dx = this.ptr.x - this.px;
      const dy = this.ptr.y - this.py;
      const d = Math.hypot(dx, dy);
      const m = Math.min(d, sp * 1.3 * dt);
      if (d > 0.5) {
        this.px += (dx / d) * m;
        this.py += (dy / d) * m;
      }
    }
    // keep inside the arena and outside the hub
    let dx = this.px - this.cx;
    let dy = this.py - this.cy;
    let d = Math.hypot(dx, dy) || 1;
    if (d > this.R - this.pr) {
      this.px = this.cx + (dx / d) * (this.R - this.pr);
      this.py = this.cy + (dy / d) * (this.R - this.pr);
    }
    if (d < this.hub + this.pr) {
      this.px = this.cx + (dx / d) * (this.hub + this.pr);
      this.py = this.cy + (dy / d) * (this.hub + this.pr);
    }
    // difficulty ramps
    this.arms = this.t < 12 ? 2 : this.t < 26 ? 3 : 4;
    const base = this.lv(1.0 + this.t * 0.022, 0.12);
    this.revT -= dt;
    if (this.revT < 0.9 && this.warn <= 0) {
      this.warn = 0.9;
      this.sfx("warn", { vol: 0.7 });
    }
    if (this.warn > 0) this.warn -= dt;
    if (this.revT <= 0) {
      this.revT = rand(3.5, 6);
      this.omegaTarget = -Math.sign(this.omegaTarget || 1) * base * rand(0.9, 1.25);
      this.words.push({ x: this.cx, y: this.cy - this.R * 0.3, t: 0.8, s: "WHOOSH!" });
      this.sfx("whoosh");
    } else this.omegaTarget = Math.sign(this.omegaTarget || 1) * base;
    // shockwave rings with a gap to slip through
    this.ringT -= dt;
    if (this.ringT <= 0 && this.t > 4) {
      this.ringT = Math.max(2.6, 5 - this.t * 0.05);
      this.rings.push({ r: this.hub, gap: rand(0, TAU), gw: Math.max(0.7, 1.2 - this.t * 0.01), hit: false });
      this.sfx("boing", { pitch: 0.6 });
    }
    for (const ring of this.rings) {
      ring.r += this.R * 0.42 * dt;
      const pd = Math.hypot(this.px - this.cx, this.py - this.cy);
      if (!ring.hit && Math.abs(pd - ring.r) < this.pr + 5) {
        const pa = Math.atan2(this.py - this.cy, this.px - this.cx);
        if (Math.abs(angleDiff(pa, ring.gap)) > ring.gw / 2) {
          ring.hit = true;
          this.ouch("Flattened by a shockwave. Comic-book style.");
        }
      }
    }
    this.rings = this.rings.filter((r) => r.r < this.R + 20);
    // arms
    for (let i = 0; i < this.arms; i++) {
      const aa = this.ang + (i / this.arms) * TAU;
      const ex = this.cx + Math.cos(aa) * this.R;
      const ey = this.cy + Math.sin(aa) * this.R;
      if (segDist(this.px, this.py, this.cx, this.cy, ex, ey) < this.R * 0.06 + this.pr) this.ouch("Smashed by the spinner.");
    }
    this.progress = this.t / 45;
    this.add(dt * 20);
    this.tempo(1 + this.t / 90);
  }
  draw(ctx) {
    const { w, h, cx, cy, R } = this;
    ctx.fillStyle = "#ffe14d";
    ctx.fillRect(0, 0, w, h);
    halftone(ctx, w, h, "rgba(255,120,0,0.35)", 14, this.t * 0.5);
    // speed lines
    ctx.strokeStyle = "rgba(0,0,0,0.12)";
    ctx.lineWidth = 3;
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * TAU + this.t * 0.2;
      line(ctx, cx + Math.cos(a) * R * 1.05, cy + Math.sin(a) * R * 1.05, cx + Math.cos(a) * R * 2, cy + Math.sin(a) * R * 2, "rgba(0,0,0,0.12)", 3);
    }
    circle(ctx, cx, cy, R, "#fff8d6", "#000", 6);
    // rings
    for (const ring of this.rings) {
      ctx.beginPath();
      ctx.arc(cx, cy, ring.r, ring.gap + ring.gw / 2, ring.gap - ring.gw / 2 + TAU);
      ctx.strokeStyle = "#ff3b3b";
      ctx.lineWidth = 10;
      ctx.stroke();
      ctx.strokeStyle = "#000";
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    // arms
    const warn = this.warn > 0 && Math.floor(this.t * 12) % 2;
    for (let i = 0; i < this.arms; i++) {
      const aa = this.ang + (i / this.arms) * TAU;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(aa);
      fillRR(ctx, 0, -R * 0.06, R, R * 0.12, R * 0.06, warn ? "#fff" : "#ff3b3b", "#000", 5);
      ctx.fillStyle = "rgba(255,255,255,0.4)";
      ctx.fillRect(R * 0.15, -R * 0.03, R * 0.75, R * 0.02);
      ctx.restore();
    }
    circle(ctx, cx, cy, this.hub, "#111", "#000", 4);
    face(ctx, cx, cy, this.hub * 0.8, "angry", "#ffe14d");
    // player
    if (!(this.inv > 0 && Math.floor(this.t * 14) % 2)) {
      circle(ctx, this.px, this.py, this.pr + 3, "#000");
      circle(ctx, this.px, this.py, this.pr, "#5ab4ff");
      circle(ctx, this.px - this.pr * 0.3, this.py - this.pr * 0.3, this.pr * 0.3, "#fff");
    }
    for (const wd of this.words) {
      const k = wd.t / 0.8;
      ctx.save();
      ctx.translate(wd.x, wd.y - (1 - k) * 30);
      ctx.rotate(-0.15);
      burstShape(ctx, 0, 0, 44 * (1.2 - k * 0.2), 10, "#fff");
      text(ctx, wd.s, 0, 0, { size: 20, color: "#ff3b3b", stroke: "#000", lw: 3, font: "comic", weight: 800 });
      ctx.restore();
    }
  }
}

// =====================================================================================
// 9. SPINNING CIRCUS
// =====================================================================================
const PLATE_COLORS = ["#ffd166", "#06d6a0", "#118ab2", "#ef476f", "#f78c6b"];
const PLATE_SHAPES = ["circle", "square", "triangle", "diamond", "star"];

export class SpinningCircus extends MiniGame {
  setup() {
    this.timeLimit = 45;
    this.survival = true;
    this.lives = 3;
    this.maxLives = 3;
    this.plates = [];
    this.addPlate();
    this.addPlate();
    this.progress = 0;
  }
  addPlate() {
    const i = this.plates.length;
    this.plates.push({ s: 0.8, ang: 0, decay: rand(0.09, 0.13), color: PLATE_COLORS[i], shape: PLATE_SHAPES[i], wob: 0, down: 0, fly: null });
    if (i >= 2) {
      this.banner(`Plate #${i + 1} joins the act!`, PLATE_COLORS[i]);
      this.sfx("ding");
    }
    this.layout();
  }
  layout() {
    const n = this.plates?.length || 2;
    this.slots = [];
    const span = Math.min(this.w * 0.9, n * 170);
    for (let i = 0; i < n; i++) this.slots.push({ x: this.w / 2 - span / 2 + (span / n) * (i + 0.5), top: this.h * 0.38 });
    this.pw = Math.min(70, (span / n) * 0.42);
  }
  spinPlate(i) {
    const p = this.plates[i];
    if (!p || p.down > 0) return;
    p.s = Math.min(1.5, p.s + 0.26);
    this.sfx("spin", { pitch: 0.8 + p.s * 0.6 });
    this.burst(this.slots[i].x, this.slots[i].top, 5, [p.color, "#fff"], { speed: 150, gravity: 0 });
  }
  onDown(pt) {
    let best = -1;
    let bd = 1e9;
    this.slots.forEach((s, i) => {
      const d = Math.abs(pt.x - s.x) + (pt.y < s.top - this.pw * 2 ? 999 : 0);
      if (d < bd && d < this.pw * 1.4) {
        bd = d;
        best = i;
      }
    });
    if (best >= 0) this.spinPlate(best);
  }
  onKey(code) {
    const m = code.match(/^(?:Digit|Numpad)([1-5])$/);
    if (m) this.spinPlate(Number(m[1]) - 1);
  }
  drop(p, i, why) {
    p.down = 2.2;
    p.fly = { x: this.slots[i].x, y: this.slots[i].top, vx: rand(-120, 120), vy: why === "fast" ? -320 : -60, r: 0 };
    this.lives--;
    this.mistakes++;
    this.sfx(why === "fast" ? "whoosh" : "splat");
    this.sfx("error");
    this.shake(6);
    this.pop(this.slots[i].x, this.slots[i].top - 40, why === "fast" ? "Spun right off!" : "CRASH!", "#ef476f");
    if (this.lives <= 0) this.fail("The plates have all hit the floor. The audience demands a refund.");
  }
  step(dt) {
    if (this.over) return;
    if (this.plates.length < 5 && this.t > [0, 0, 8, 18, 28][this.plates.length]) this.addPlate();
    let inZone = 0;
    this.plates.forEach((p, i) => {
      if (p.fly) {
        p.fly.vy += 900 * dt;
        p.fly.x += p.fly.vx * dt;
        p.fly.y += p.fly.vy * dt;
        p.fly.r += dt * 8;
      }
      if (p.down > 0) {
        p.down -= dt;
        if (p.down <= 0) {
          p.s = 0.75;
          p.fly = null;
        }
        return;
      }
      p.s -= p.decay * dt * this.lv(1, 0.15) * (1 + this.t / 80);
      p.ang += p.s * 14 * dt;
      p.wob = p.s < 0.45 ? (0.45 - p.s) * 2.2 : p.s > 1.0 ? (p.s - 1.0) * 1.6 : 0;
      if (p.s >= 0.45 && p.s <= 1.0) {
        inZone++;
        this.hits += dt;
      }
      this.attempts += dt;
      if (p.s <= 0.05) this.drop(p, i, "slow");
      else if (p.s >= 1.42) this.drop(p, i, "fast");
    });
    this.add(inZone * dt * 12);
    this.progress = this.t / 45;
    this.status = `${inZone}/${this.plates.length} happy`;
  }
  draw(ctx) {
    const { w, h } = this;
    // circus tent stripes
    const n = 12;
    for (let i = 0; i < n; i++) {
      ctx.fillStyle = i % 2 ? "#c1121f" : "#fdf0d5";
      ctx.beginPath();
      ctx.moveTo(w / 2, -h * 0.2);
      ctx.lineTo((i / n) * w * 1.6 - w * 0.3, h);
      ctx.lineTo(((i + 1) / n) * w * 1.6 - w * 0.3, h);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = "rgba(0,0,0,0.25)";
    ctx.fillRect(0, 0, w, h);
    // spotlights
    for (let i = 0; i < 2; i++) {
      const sx = w / 2 + Math.sin(this.t * 0.7 + i * 2) * w * 0.3;
      ctx.fillStyle = radial(ctx, sx, h * 0.75, w * 0.3, "rgba(255,250,210,0.35)", "rgba(255,250,210,0)");
      ctx.fillRect(0, 0, w, h);
    }
    // stage
    ctx.fillStyle = "#6a040f";
    ctx.fillRect(0, h * 0.82, w, h * 0.18);
    ctx.fillStyle = "#ffd166";
    ctx.fillRect(0, h * 0.82, w, 6);
    text(ctx, "THE GREAT LOADINI", w / 2, h * 0.08, { size: Math.min(30, w / 16), color: "#ffd166", stroke: "#6a040f", weight: 800 });
    this.plates.forEach((p, i) => {
      const s = this.slots[i];
      if (!s) return;
      const pole = h * 0.82 - s.top;
      const wob = Math.sin(this.t * 9 + i) * p.wob * 0.35;
      ctx.save();
      ctx.translate(s.x, h * 0.82);
      ctx.rotate(wob * 0.3);
      ctx.fillStyle = "#e0e0e0";
      ctx.fillRect(-3, -pole, 6, pole);
      ctx.restore();
      // speed gauge under the plate
      const gx = s.x - this.pw * 0.7;
      const gy = h * 0.86;
      const gw = this.pw * 1.4;
      fillRR(ctx, gx, gy, gw, 10, 5, "rgba(255,255,255,0.15)");
      ctx.fillStyle = "rgba(6,214,160,0.55)";
      ctx.fillRect(gx + (gw * 0.45) / 1.5, gy, (gw * 0.55) / 1.5, 10);
      circle(ctx, gx + gw * clamp(p.s / 1.5, 0, 1), gy + 5, 7, p.s < 0.45 || p.s > 1 ? "#ef476f" : "#fff", "#000", 2);
      text(ctx, String(i + 1), s.x, gy + 28, { size: 16, color: "#ffd166" });
      if (p.down > 0) {
        if (p.fly) {
          ctx.save();
          ctx.translate(p.fly.x, p.fly.y);
          ctx.rotate(p.fly.r);
          ctx.scale(1, 0.4);
          circle(ctx, 0, 0, this.pw / 2, p.color, "#000", 4);
          ctx.restore();
        }
        return;
      }
      const tilt = p.wob;
      ctx.save();
      ctx.translate(s.x + Math.sin(this.t * 7 + i) * p.wob * 10, s.top);
      ctx.rotate(Math.sin(this.t * 6 + i) * tilt * 0.5);
      ctx.scale(1, 0.32 + tilt * 0.2);
      circle(ctx, 0, 0, this.pw / 2, p.color, "#000", 5);
      circle(ctx, 0, 0, this.pw / 3, "rgba(255,255,255,0.35)");
      // spokes show the spin
      for (let k = 0; k < 4; k++) {
        const a = p.ang + (k / 4) * TAU;
        line(ctx, 0, 0, Math.cos(a) * this.pw * 0.45, Math.sin(a) * this.pw * 0.45, "rgba(0,0,0,0.35)", 4);
      }
      ctx.restore();
      shape(ctx, p.shape, s.x, s.top - this.pw * 0.45, 8, "#fff", "#000", 2);
    });
  }
}

// =====================================================================================
// 10. SPIN THE DOWNLOAD
// =====================================================================================
const PIECES = [
  { name: "HEADER", color: "#00ffd5", shape: "circle" },
  { name: "DATA", color: "#ffd60a", shape: "square" },
  { name: "PIXELS", color: "#ff7ad9", shape: "triangle" },
  { name: "AUDIO", color: "#7cff8a", shape: "diamond" },
  { name: "FOOTER", color: "#9d7bff", shape: "hex" },
];

export class SpinTheDownload extends MiniGame {
  setup() {
    this.timeLimit = 60;
    this.lives = 3;
    this.maxLives = 3;
    this.got = 0;
    this.need = 5;
    this.ang = 0;
    this.omega = this.lv(3.2, 0.12);
    this.state = "spin";
    this.wait = 0;
    this.order = shuffle(PIECES.slice());
    this.makeWheel();
    this.progress = 0;
  }
  makeWheel() {
    const segs = [];
    for (const p of PIECES) segs.push({ ...p, bad: false });
    for (const p of shuffle(PIECES.slice()).slice(0, 3)) segs.push({ ...p, bad: false });
    const bads = 2 + Math.min(3, this.got);
    for (let i = 0; i < bads; i++) segs.push({ name: "CORRUPT", color: "#ff3b6b", shape: "x", bad: true });
    this.segs = shuffle(segs);
  }
  get wanted() {
    return this.order[this.got % this.order.length];
  }
  layout() {
    this.cx = this.w / 2;
    this.R = Math.min(this.w * 0.42, this.h * 0.36, 260);
    this.cy = this.h * 0.56;
  }
  press() {
    if (this.state !== "spin") return;
    this.state = "brake";
    this.sfx("tick", { pitch: 0.7 });
  }
  onDown() {
    this.press();
  }
  onKey(code) {
    if (code === "Space" || code === "Enter") this.press();
  }
  segAt() {
    const n = this.segs.length;
    // pointer is at the top (-PI/2); find which segment is under it
    let a = (-Math.PI / 2 - this.ang) % TAU;
    if (a < 0) a += TAU;
    return Math.floor((a / TAU) * n) % n;
  }
  step(dt) {
    if (this.state === "spin") {
      this.ang += this.omega * dt;
      if (this.got >= 2 && Math.random() < dt * 0.25) {
        this.omega *= -1;
        this.sfx("whoosh", { vol: 0.5 });
      }
    } else if (this.state === "brake") {
      const s = Math.sign(this.omega);
      const v = Math.abs(this.omega) - 9 * dt;
      if (v <= 0) {
        this.state = "stopped";
        this.resolve();
      } else {
        this.ang += s * v * dt;
        this.omega = s * v;
      }
    } else if (this.state === "stopped") {
      this.wait -= dt;
      if (this.wait <= 0 && !this.over) {
        this.state = "spin";
        this.omega = Math.sign(this.omega || 1) * this.lv(3.2 + this.got * 0.45, 0.12) * (chance(0.5) ? 1 : -1);
        this.makeWheel();
      }
    }
    // tick sound as segments pass
    const idx = this.segAt();
    if (idx !== this.lastIdx && this.state !== "stopped") {
      this.lastIdx = idx;
      this.sfx("tick", { vol: 0.35, pitch: 1.4 });
    }
    this.progress = this.got / this.need;
    this.status = `Need: ${this.wanted.name}`;
  }
  resolve() {
    const seg = this.segs[this.segAt()];
    this.wait = 1.0;
    this.result = seg;
    this.resT = 1;
    if (seg.bad) {
      this.lives--;
      this.mistakes++;
      this.attempts++;
      this.sfx("glitch");
      this.sfx("error");
      this.shake(8);
      this.pop(this.cx, this.cy - this.R - 30, "CORRUPTED!", "#ff3b6b");
      if (this.lives <= 0) this.fail("Too much corruption. Your download is now a potato.");
    } else if (seg.name === this.wanted.name) {
      this.hit();
      this.got++;
      this.add(250, this.cx, this.cy - this.R - 30, seg.color);
      this.sfx("coin");
      this.burst(this.cx, this.cy - this.R, 20, [seg.color, "#fff"], { speed: 260 });
      if (this.got >= this.need) {
        this.progress = 1;
        this.win("All pieces downloaded. The wheel of fortune favours the patient.");
      }
    } else {
      this.miss(this.cx, this.cy - this.R - 30, `Got ${seg.name}, not ${this.wanted.name}`);
    }
  }
  draw(ctx) {
    const { w, h, cx, cy, R } = this;
    vgrad(ctx, 0, 0, w, h, "#001a33", "#000d1a");
    grid(ctx, w, h, 30, "rgba(0,255,213,0.06)", 0, this.t * 10);
    // holo rings
    for (let i = 1; i <= 3; i++) {
      ctx.beginPath();
      ctx.arc(cx, cy, R + i * 16, this.t * (i % 2 ? 0.6 : -0.6), this.t * (i % 2 ? 0.6 : -0.6) + Math.PI * 1.3);
      ctx.strokeStyle = `rgba(0,255,213,${0.35 - i * 0.08})`;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    const n = this.segs.length;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(this.ang);
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * TAU;
      const a1 = ((i + 1) / n) * TAU;
      const s = this.segs[i];
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, R, a0, a1);
      ctx.closePath();
      ctx.fillStyle = s.bad ? "rgba(255,59,107,0.45)" : i % 2 ? "rgba(0,255,213,0.12)" : "rgba(0,160,176,0.22)";
      ctx.fill();
      ctx.strokeStyle = "rgba(0,255,213,0.6)";
      ctx.lineWidth = 1.5;
      ctx.stroke();
      const am = (a0 + a1) / 2;
      const ix = Math.cos(am) * R * 0.68;
      const iy = Math.sin(am) * R * 0.68;
      if (s.bad) skull(ctx, ix, iy, R * 0.09, "#ff3b6b");
      else shape(ctx, s.shape, ix, iy, R * 0.075, s.color, "#001a33", 2);
    }
    ctx.restore();
    circle(ctx, cx, cy, R * 0.2, "#001a33", "#00ffd5", 3);
    text(ctx, `${this.got}/${this.need}`, cx, cy, { size: R * 0.12, color: "#00ffd5" });
    // pointer
    poly(ctx, cx, cy - R - 6, 16, 3, Math.PI);
    ctx.fillStyle = "#fff";
    ctx.fill();
    // wanted piece
    const want = this.wanted;
    fillRR(ctx, cx - 130, 14, 260, 56, 12, "rgba(0,26,51,0.85)", "#00ffd5", 2);
    text(ctx, "NEXT PIECE:", cx - 50, 42, { size: 15, color: "#8ffff0" });
    shape(ctx, want.shape, cx + 22, 42, 12, want.color, "#fff", 2);
    text(ctx, want.name, cx + 80, 42, { size: 15, color: want.color });
    if (this.state === "stopped" && this.result) {
      const r = this.result;
      text(ctx, r.bad ? "✖ CORRUPTED SLICE" : `Landed on ${r.name}`, cx, Math.min(h - 40, cy + R + 34), { size: 17, color: r.bad ? "#ff3b6b" : r.color });
    }
    text(ctx, this.touch ? "TAP TO STOP" : "CLICK / SPACE TO STOP", cx, h - 16, { size: 13, color: "#8ffff0" });
  }
}
