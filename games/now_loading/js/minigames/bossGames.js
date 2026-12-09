/*
 * Category J: Boss Loading games (46-50).
 *  46 THE 100% BOSS              bullet-hell against a giant progress bar; shoot its weak points
 *  47 THE SPINNER KING           dodge the spinning king, strike its core when it gets dizzy
 *  48 FINAL DOWNLOAD             four stages: platform, dodge, ring puzzle, reaction
 *  49 LOADING SCREEN SIMULATOR   keep four installers alive by answering their problems
 *  50 THE ENDLESS LOADING SCREEN survive as long as you can (30s counts as a completion)
 */
import { MiniGame } from "../miniGame.js";
import {
  TAU, clamp, lerp, rand, randi, pick, chance, shuffle, dist, segDist, text, fillRR, rr, circle, poly, star, line, shape,
  vgrad, grid, radial, hsl, face, progressBar, inRect, scanlines, spinner, ringSpinner, osWindow, bevel, virus, fileIcon, vignette, fitText,
} from "../draw.js";

// Shared mover: mouse follows the pointer, touch drags relatively, keys/joystick steer.
class Mover {
  constructor(game, speedKeys = 340, speedPtr = 900) {
    this.g = game;
    this.sk = speedKeys;
    this.sp = speedPtr;
    this.target = null;
    this.last = null;
  }
  down(p) {
    if (p.pointerType === "mouse") this.target = { x: p.x, y: p.y };
    else this.last = { x: p.x, y: p.y };
  }
  move(p, obj) {
    if (p.pointerType === "mouse") this.target = { x: p.x, y: p.y };
    else if (p.down && this.last) {
      obj.x += (p.x - this.last.x) * 1.25;
      obj.y += (p.y - this.last.y) * 1.25;
      this.last = { x: p.x, y: p.y };
    }
  }
  up() {
    this.last = null;
  }
  step(dt, obj) {
    const a = this.g.axis();
    if (a.x || a.y) {
      obj.x += a.x * this.sk * dt;
      obj.y += a.y * this.sk * dt;
      this.target = null;
    } else if (this.target) {
      const d = dist(obj.x, obj.y, this.target.x, this.target.y);
      if (d > 0.5) {
        const m = Math.min(d, this.sp * dt);
        obj.x += ((this.target.x - obj.x) / d) * m;
        obj.y += ((this.target.y - obj.y) / d) * m;
      }
    }
  }
}

// =====================================================================================
// 46. THE 100% BOSS
// =====================================================================================
export class Boss100 extends MiniGame {
  setup() {
    this.timeLimit = 150;
    this.lives = 3;
    this.maxLives = 3;
    this.hp = 100;
    this.ship = { x: this.w / 2, y: this.h * 0.85 };
    this.mover = new Mover(this, 360, 1000);
    this.shots = [];
    this.bullets = [];
    this.fireT = 0;
    this.patT = 1.5;
    this.spiralA = 0;
    this.lasers = [];
    this.inv = 0;
    this.hideCursor = true;
    this.phase = 1;
    this.dying = 0;
    this.progress = 0;
  }
  layout() {
    this.bw = Math.min(this.w * 0.62, 440);
    this.bh = clamp(this.h * 0.09, 46, 76);
  }
  bossPos() {
    return { x: this.w / 2 + Math.sin(this.t * 0.55) * (this.w - this.bw) * 0.4, y: Math.max(60, this.h * 0.16) };
  }
  weak() {
    const b = this.bossPos();
    return [-0.36, 0, 0.36].map((k, i) => {
      const cyc = (this.t + i * 0.9) % 2.8;
      return { x: b.x + k * this.bw, y: b.y + this.bh / 2 + 10, open: cyc < (this.phase === 3 ? 1.3 : 1.6) };
    });
  }
  onDown(p) {
    this.mover.down(p);
  }
  onMove(p) {
    this.mover.move(p, this.ship);
  }
  onUp() {
    this.mover.up();
  }
  shoot(x, y, a, sp, r = 7, kind = 0) {
    if (this.bullets.length > 400) return;
    this.bullets.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r, kind });
  }
  hurtShip() {
    if (this.inv > 0 || this.over) return;
    this.lives--;
    this.mistakes++;
    this.inv = 1.6;
    this.sfx("explode");
    this.shake(10);
    this.burst(this.ship.x, this.ship.y, 24, ["#f48c06", "#fff"], { speed: 260 });
    // clear bullets near the ship so the player gets a breather
    this.bullets = this.bullets.filter((b) => dist(b.x, b.y, this.ship.x, this.ship.y) > 160);
    if (this.lives <= 0) this.fail("The 100% Boss loaded you. Into the recycle bin.");
  }
  step(dt) {
    const { w, h } = this;
    if (this.dying) {
      this.dying += dt;
      if (Math.random() < 0.5) {
        const b = this.bossPos();
        this.burst(b.x + rand(-this.bw / 2, this.bw / 2), b.y + rand(-30, 30), 10, ["#f48c06", "#ffba08", "#fff"], { speed: 240 });
        this.sfx("explode", { vol: 0.4, pitch: rand(0.6, 1.2) });
      }
      if (this.dying > 1.6 && !this.over) this.win("0%! The 100% Boss has been unloaded. Permanently.");
      return;
    }
    if (this.over) return;
    this.inv -= dt;
    this.mover.step(dt, this.ship);
    this.ship.x = clamp(this.ship.x, 14, w - 14);
    this.ship.y = clamp(this.ship.y, h * 0.35, h - 14);
    // auto fire
    this.fireT -= dt;
    if (this.fireT <= 0) {
      this.fireT = 0.1;
      this.shots.push({ x: this.ship.x - 6, y: this.ship.y - 14 }, { x: this.ship.x + 6, y: this.ship.y - 14 });
      if (Math.random() < 0.3) this.sfx("laser", { vol: 0.12, pitch: 1.6 });
    }
    const weak = this.weak();
    const b = this.bossPos();
    for (const s of this.shots) {
      s.y -= 820 * dt;
      for (const wp of weak) {
        if (!s.dead && dist(s.x, s.y, wp.x, wp.y) < 20) {
          s.dead = true;
          if (wp.open) {
            this.hp -= this.lv(0.5, -0.1);
            this.add(8);
            if (Math.random() < 0.3) this.sfx("hit", { vol: 0.3, pitch: 1.4 });
            this.fx.burst(wp.x, wp.y, 2, ["#ffba08", "#fff"], { speed: 120, life: 0.3 });
          } else this.fx.burst(wp.x, wp.y, 1, ["#888"], { speed: 160, life: 0.25 });
        }
      }
      if (!s.dead && Math.abs(s.x - b.x) < this.bw / 2 && Math.abs(s.y - b.y) < this.bh / 2) s.dead = true;
    }
    this.shots = this.shots.filter((s) => !s.dead && s.y > -10);
    this.phase = this.hp > 66 ? 1 : this.hp > 33 ? 2 : 3;
    // attack patterns
    const L = this.level;
    this.patT -= dt;
    if (this.phase === 1 && this.patT <= 0) {
      this.patT = 1.25 / L;
      const a0 = Math.atan2(this.ship.y - b.y, this.ship.x - b.x);
      for (let i = -3; i <= 3; i++) this.shoot(b.x, b.y + this.bh / 2, a0 + i * 0.16, 210 * L);
      this.sfx("shoot", { vol: 0.25 });
    } else if (this.phase === 2) {
      this.spiralA += dt * 3.2;
      if (this.patT <= 0) {
        this.patT = 0.11 / L;
        this.shoot(b.x, b.y, this.spiralA, 170, 6, 1);
        this.shoot(b.x, b.y, this.spiralA + Math.PI, 170, 6, 1);
      }
      if (Math.random() < dt * 0.6) {
        const a0 = Math.atan2(this.ship.y - b.y, this.ship.x - b.x);
        for (let i = -1; i <= 1; i++) this.shoot(b.x, b.y, a0 + i * 0.2, 260, 8);
      }
    } else if (this.phase === 3) {
      if (this.patT <= 0) {
        this.patT = 0.14 / L;
        this.shoot(rand(0, w), -10, Math.PI / 2 + rand(-0.2, 0.2), rand(220, 300), 6, 2);
      }
      if (!this.lasers.length && Math.random() < dt * 0.5) {
        this.lasers.push({ x: this.ship.x, t: 0 });
        this.sfx("warn");
      }
    }
    for (const l of this.lasers) {
      l.t += dt;
      if (l.t > 0.9 && l.t < 1.5 && Math.abs(this.ship.x - l.x) < 26) this.hurtShip();
      if (l.t > 0.9 && !l.fired) {
        l.fired = true;
        this.sfx("zap");
        this.shake(5);
      }
    }
    this.lasers = this.lasers.filter((l) => l.t < 1.5);
    for (const bl of this.bullets) {
      bl.x += bl.vx * dt;
      bl.y += bl.vy * dt;
      if (dist(bl.x, bl.y, this.ship.x, this.ship.y) < bl.r + 4) {
        bl.dead = true;
        this.hurtShip();
      }
    }
    this.bullets = this.bullets.filter((bl) => !bl.dead && bl.x > -20 && bl.x < w + 20 && bl.y > -20 && bl.y < h + 20);
    this.intensity(0.5 + (100 - this.hp) / 200);
    this.tempo(1 + (3 - this.phase) * -0.05 + (this.phase === 3 ? 0.15 : 0));
    this.progress = 1 - this.hp / 100;
    this.status = `Boss ${Math.max(0, Math.ceil(this.hp))}%`;
    if (this.hp <= 0) {
      this.hp = 0;
      this.dying = 0.001;
      this.add(this.lives * 400);
      this.bullets = [];
      this.lasers = [];
      this.sfx("bigwin");
    }
  }
  draw(ctx) {
    const { w, h } = this;
    vgrad(ctx, 0, 0, w, h, "#1a0008", "#370617");
    // starfield
    for (let i = 0; i < 50; i++) {
      const y = ((i * 97 + this.t * (40 + (i % 3) * 40)) % h);
      ctx.fillStyle = `rgba(255,186,8,${0.15 + (i % 3) * 0.12})`;
      ctx.fillRect((i * 151) % w, y, 2, 2);
    }
    const b = this.bossPos();
    const shakeX = this.dying ? rand(-6, 6) : 0;
    // boss: an enormous angry progress bar
    ctx.save();
    ctx.translate(b.x + shakeX, b.y);
    fillRR(ctx, -this.bw / 2 - 10, -this.bh / 2 - 10, this.bw + 20, this.bh + 20, 18, "#03071e", "#f48c06", 4);
    const fillW = (this.bw - 8) * (this.hp / 100);
    if (fillW > 1) {
      const g = ctx.createLinearGradient(-this.bw / 2, 0, this.bw / 2, 0);
      g.addColorStop(0, "#dc2f02");
      g.addColorStop(1, "#ffba08");
      fillRR(ctx, -this.bw / 2 + 4, -this.bh / 2 + 4, fillW, this.bh - 8, 12, g);
    }
    text(ctx, `${Math.max(0, Math.ceil(this.hp))}%`, 0, 2, { size: this.bh * 0.5, color: "#fff", stroke: "#370617" });
    // eyebrows and eyes above the bar
    const mood = this.phase === 3 ? 1 : 0;
    for (const s of [-1, 1]) {
      circle(ctx, s * this.bw * 0.22, -this.bh / 2 - 26, 14, "#fff", "#03071e", 3);
      circle(ctx, s * this.bw * 0.22 + clamp((this.ship.x - b.x) / 60, -5, 5), -this.bh / 2 - 24, 6, "#03071e");
      line(ctx, s * this.bw * 0.22 - 18 * s, -this.bh / 2 - 48 + mood * 4, s * this.bw * 0.22 + 14 * s, -this.bh / 2 - 40 - mood * 6, "#03071e", 5);
    }
    ctx.restore();
    for (const wp of this.weak()) {
      if (this.dying) break;
      const pulse = Math.sin(this.t * 10) * 3;
      if (wp.open) {
        circle(ctx, wp.x, wp.y, 16 + pulse, "rgba(255,186,8,0.35)");
        circle(ctx, wp.x, wp.y, 10, "#fff", "#ffba08", 3);
      } else {
        circle(ctx, wp.x, wp.y, 12, "#333", "#777", 2);
        line(ctx, wp.x - 8, wp.y, wp.x + 8, wp.y, "#777", 2);
      }
    }
    for (const l of this.lasers) {
      if (l.t < 0.9) {
        ctx.fillStyle = `rgba(255,0,60,${0.15 + Math.sin(l.t * 30) * 0.1})`;
        ctx.fillRect(l.x - 26, 0, 52, h);
        line(ctx, l.x, 0, l.x, h, "rgba(255,0,60,0.6)", 2);
      } else {
        ctx.fillStyle = "rgba(255,240,240,0.95)";
        ctx.fillRect(l.x - 20, 0, 40, h);
        ctx.fillStyle = "rgba(255,0,60,0.5)";
        ctx.fillRect(l.x - 30, 0, 60, h);
      }
    }
    ctx.fillStyle = "#ffe14d";
    for (const s of this.shots) ctx.fillRect(s.x - 2, s.y - 8, 4, 12);
    for (const bl of this.bullets) {
      const col = bl.kind === 1 ? "#ff6bd6" : bl.kind === 2 ? "#5ab4ff" : "#f48c06";
      circle(ctx, bl.x, bl.y, bl.r + 3, col);
      circle(ctx, bl.x, bl.y, bl.r * 0.55, "#fff");
    }
    // ship: a brave little cursor
    if (!(this.inv > 0 && Math.floor(this.t * 20) % 2) && !this.over) {
      const { x, y } = this.ship;
      ctx.fillStyle = "#e0fbfc";
      ctx.beginPath();
      ctx.moveTo(x, y - 16);
      ctx.lineTo(x + 12, y + 12);
      ctx.lineTo(x, y + 6);
      ctx.lineTo(x - 12, y + 12);
      ctx.closePath();
      ctx.fill();
      circle(ctx, x, y, 4, "#f48c06");
      circle(ctx, x, y + 14, 3 + Math.random() * 3, "#ffba08");
    }
  }
}

// =====================================================================================
// 47. THE SPINNER KING
// =====================================================================================
export class SpinnerKing extends MiniGame {
  setup() {
    this.lives = 3;
    this.maxLives = 3;
    this.timeLimit = 150;
    this.strikes = 0;
    this.need = 5;
    this.me = { x: this.w / 2, y: this.h * 0.82 };
    this.k = { x: this.w / 2, y: this.h * 0.3, vx: 0, vy: 0, ang: 0, spin: 0 };
    this.mode = "recover"; // spins up in place first, giving the player a moment
    this.modeT = 1.6;
    this.spokes = [];
    this.inv = 0;
    this.cool = 0;
    this.lunge = 0;
    this.progress = 0;
  }
  layout() {
    this.R = clamp(Math.min(this.w, this.h) * 0.09, 32, 70);
  }
  onKey(code) {
    if (code === "Space" || code === "Enter" || code === "KeyJ") this.strike();
  }
  onDown(p) {
    if (p.button === 2) this.strike();
  }
  setMode(m, t) {
    this.mode = m;
    this.modeT = t;
  }
  strike() {
    if (this.over || this.cool > 0) return;
    this.cool = 0.45;
    this.lunge = 0.15;
    const d = dist(this.me.x, this.me.y, this.k.x, this.k.y);
    // lunge toward the king
    if (d > 1) {
      const step = Math.min(50, d - this.R);
      this.me.x += ((this.k.x - this.me.x) / d) * step;
      this.me.y += ((this.k.y - this.me.y) / d) * step;
    }
    const d2 = dist(this.me.x, this.me.y, this.k.x, this.k.y);
    if (this.mode === "dizzy" && d2 < this.R + 60) {
      this.strikes++;
      this.hit();
      this.add(300, this.k.x, this.k.y - this.R, "#ffd60a");
      this.sfx("explode");
      this.sfx("bigwin");
      this.shake(12);
      this.burst(this.k.x, this.k.y, 30, ["#ffd60a", "#fff", "#9d4edd"], { speed: 320 });
      this.progress = this.strikes / this.need;
      if (this.strikes >= this.need) return this.win("The Spinner King has stopped spinning. Long live the progress bar!");
      this.banner(["OUCH! THE KING IS FURIOUS!", "HIS CROWN IS SLIPPING!", "THE KING IS WOBBLING!", "ONE MORE STRIKE!"][this.strikes - 1] || "STRIKE!", "#ffd60a");
      // knock the king away and make him angrier
      const a = Math.atan2(this.k.y - this.me.y, this.k.x - this.me.x);
      this.k.vx = Math.cos(a) * 500;
      this.k.vy = Math.sin(a) * 500;
      this.setMode("recover", 0.8);
    } else {
      this.sfx(this.mode === "dizzy" ? "error" : "hit", { pitch: 1.6, vol: 0.5 });
      this.attempts++;
      if (d2 < this.R * 2) this.pop(this.me.x, this.me.y - 30, this.mode === "dizzy" ? "Too far!" : "CLANG! Wait till it's dizzy", "#ffd60a");
    }
  }
  hurt() {
    if (this.inv > 0 || this.over) return;
    this.lives--;
    this.mistakes++;
    this.inv = 1.5;
    this.sfx("hit");
    this.shake(8);
    const a = Math.atan2(this.me.y - this.k.y, this.me.x - this.k.x);
    this.me.x += Math.cos(a) * 60;
    this.me.y += Math.sin(a) * 60;
    this.pop(this.me.x, this.me.y - 30, "SLICED!", "#ff5a6b");
    if (this.lives <= 0) this.fail("You got spun right out of the throne room.");
  }
  step(dt) {
    if (this.over) return;
    const { w, h } = this;
    const k = this.k;
    const lv = this.level * (1 + this.strikes * 0.14);
    this.inv -= dt;
    this.cool -= dt;
    this.lunge -= dt;
    // move the player (mouse: hold left button to walk toward the pointer)
    let { x: ax, y: ay } = this.axis();
    const ptr = this.input.pointer;
    if (!ax && !ay && ptr.down && this.input.lastType === "mouse") {
      const d = dist(this.me.x, this.me.y, ptr.x, ptr.y);
      if (d > 6) {
        ax = (ptr.x - this.me.x) / d;
        ay = (ptr.y - this.me.y) / d;
      }
    }
    this.me.x = clamp(this.me.x + ax * 300 * dt, 16, w - 16);
    this.me.y = clamp(this.me.y + ay * 300 * dt, 16, h - 16);
    // the king's moods
    this.modeT -= dt;
    const toMe = Math.atan2(this.me.y - k.y, this.me.x - k.x);
    if (this.mode === "spin") {
      k.spin = lerp(k.spin, 9 * lv, dt * 2);
      k.vx = lerp(k.vx, Math.cos(toMe) * 120 * lv, dt * 1.5);
      k.vy = lerp(k.vy, Math.sin(toMe) * 120 * lv, dt * 1.5);
      if (Math.random() < dt * 0.35 * lv) {
        // throw spokes in all directions
        const n = 6 + this.strikes;
        for (let i = 0; i < n; i++) {
          const a = (i / n) * TAU + k.ang;
          this.spokes.push({ x: k.x, y: k.y, vx: Math.cos(a) * 230, vy: Math.sin(a) * 230, a });
        }
        this.sfx("whoosh");
      }
      if (this.modeT <= 0) {
        if (chance(0.45)) {
          this.setMode("aim", 0.7);
          this.sfx("warn");
        } else this.setMode("slow", 1);
      }
    } else if (this.mode === "aim") {
      k.vx *= 1 - dt * 6;
      k.vy *= 1 - dt * 6;
      k.spin = lerp(k.spin, 16, dt * 4);
      this.dashA = toMe;
      if (this.modeT <= 0) {
        this.setMode("dash", 0.7);
        k.vx = Math.cos(this.dashA) * 640 * Math.min(1.5, lv);
        k.vy = Math.sin(this.dashA) * 640 * Math.min(1.5, lv);
        this.sfx("spin");
      }
    } else if (this.mode === "dash") {
      if (this.modeT <= 0) this.setMode("slow", 1);
    } else if (this.mode === "slow") {
      k.vx *= 1 - dt * 3;
      k.vy *= 1 - dt * 3;
      k.spin = lerp(k.spin, 0, dt * 3);
      if (this.modeT <= 0) {
        this.setMode("dizzy", Math.max(1.6, 2.8 - this.strikes * 0.2) / this.level);
        this.sfx("boing", { pitch: 0.6 });
        this.banner("IT'S DIZZY! STRIKE NOW!", "#ffd60a");
      }
    } else if (this.mode === "dizzy") {
      k.vx *= 1 - dt * 5;
      k.vy *= 1 - dt * 5;
      k.spin = Math.sin(this.t * 3) * 0.8;
      if (this.modeT <= 0) this.setMode("spin", rand(3.5, 5.5));
    } else if (this.mode === "recover") {
      k.vx *= 1 - dt * 3;
      k.vy *= 1 - dt * 3;
      k.spin = lerp(k.spin, 6, dt * 3);
      if (this.modeT <= 0) this.setMode("spin", rand(3.5, 5));
    }
    k.x += k.vx * dt;
    k.y += k.vy * dt;
    if (k.x < this.R || k.x > w - this.R) {
      k.vx *= -0.8;
      k.x = clamp(k.x, this.R, w - this.R);
      if (this.mode === "dash") this.shake(5);
    }
    if (k.y < this.R || k.y > h - this.R) {
      k.vy *= -0.8;
      k.y = clamp(k.y, this.R, h - this.R);
      if (this.mode === "dash") this.shake(5);
    }
    k.ang += k.spin * dt;
    // blades hurt while spinning fast; the body always bumps
    const d = dist(this.me.x, this.me.y, k.x, k.y);
    const bladeR = this.R * 1.7;
    if (Math.abs(k.spin) > 2 && d < bladeR + 10) this.hurt();
    else if (d < this.R + 12 && this.mode !== "dizzy") this.hurt();
    for (const s of this.spokes) {
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      if (dist(s.x, s.y, this.me.x, this.me.y) < 16) {
        s.dead = true;
        this.hurt();
      }
    }
    this.spokes = this.spokes.filter((s) => !s.dead && s.x > -30 && s.x < w + 30 && s.y > -30 && s.y < h + 30);
    this.status = `Strikes ${this.strikes}/${this.need}`;
    this.intensity(this.mode === "dizzy" ? 0.4 : 0.9);
  }
  draw(ctx) {
    const { w, h } = this;
    const k = this.k;
    vgrad(ctx, 0, 0, w, h, "#10002b", "#240046");
    // throne room floor tiles
    ctx.strokeStyle = "rgba(255,214,10,0.07)";
    for (let i = -h; i < w + h; i += 60) {
      line(ctx, i, 0, i + h, h, "rgba(255,214,10,0.06)", 1);
      line(ctx, i, h, i + h, 0, "rgba(255,214,10,0.06)", 1);
    }
    if (this.mode === "aim") {
      ctx.setLineDash([10, 8]);
      line(ctx, k.x, k.y, k.x + Math.cos(this.dashA) * 2000, k.y + Math.sin(this.dashA) * 2000, "rgba(255,90,107,0.6)", 4);
      ctx.setLineDash([]);
    }
    for (const s of this.spokes) {
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.rotate(s.a);
      fillRR(ctx, -14, -4, 28, 8, 4, "#ffd60a", "#7b2cbf", 2);
      ctx.restore();
    }
    // the king
    const R = this.R;
    const dizzy = this.mode === "dizzy";
    ctx.save();
    ctx.translate(k.x, k.y);
    if (!dizzy) {
      ctx.save();
      ctx.rotate(k.ang);
      const n = 8;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU;
        ctx.globalAlpha = 0.35 + (i / n) * 0.65;
        ctx.strokeStyle = "#ffd60a";
        ctx.lineWidth = R * 0.32;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * R * 0.9, Math.sin(a) * R * 0.9);
        ctx.lineTo(Math.cos(a) * R * 1.7, Math.sin(a) * R * 1.7);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      ctx.restore();
      if (Math.abs(k.spin) > 4) circle(ctx, 0, 0, R * 1.75, null, "rgba(255,214,10,0.25)", 6);
    }
    circle(ctx, 0, 0, R, "#7b2cbf", "#ffd60a", 4);
    face(ctx, 0, R * 0.05, R * 0.6, dizzy ? "o" : "angry", "#fff");
    // crown
    ctx.fillStyle = "#ffd60a";
    ctx.beginPath();
    ctx.moveTo(-R * 0.6, -R * 0.75);
    ctx.lineTo(-R * 0.6, -R * 1.25);
    ctx.lineTo(-R * 0.3, -R * 1.0);
    ctx.lineTo(0, -R * 1.35);
    ctx.lineTo(R * 0.3, -R * 1.0);
    ctx.lineTo(R * 0.6, -R * 1.25);
    ctx.lineTo(R * 0.6, -R * 0.75);
    ctx.closePath();
    ctx.fill();
    if (dizzy) {
      for (let i = 0; i < 4; i++) {
        const a = this.t * 4 + (i / 4) * TAU;
        ctx.fillStyle = "#ffd60a";
        star(ctx, Math.cos(a) * R * 1.1, -R * 1.3 + Math.sin(a) * R * 0.3, 9, 5);
        ctx.fill();
      }
      circle(ctx, 0, 0, R + 60, null, "rgba(255,214,10,0.35)", 2);
    }
    ctx.restore();
    // player knight (a tiny loading icon with a sword)
    const me = this.me;
    if (!(this.inv > 0 && Math.floor(this.t * 16) % 2)) {
      const a = Math.atan2(k.y - me.y, k.x - me.x);
      circle(ctx, me.x, me.y, 15, "#e0fbfc", "#03045e", 3);
      ringSpinner(ctx, me.x, me.y, 8, this.t, "#03045e", 3, "rgba(0,0,0,0.1)");
      const reach = this.lunge > 0 ? 38 : 26;
      line(ctx, me.x + Math.cos(a) * 14, me.y + Math.sin(a) * 14, me.x + Math.cos(a) * reach, me.y + Math.sin(a) * reach, "#e0fbfc", 5);
    }
    text(ctx, `${"👑".repeat(this.need - this.strikes)}`, w / 2, 20, { size: 16, font: "sora" });
  }
}

// =====================================================================================
// 48. FINAL DOWNLOAD
// =====================================================================================
const FD_STAGES = ["STAGE 1 · THE INSTALLER PATH", "STAGE 2 · PACKET STORM", "STAGE 3 · CHECKSUM RINGS", "STAGE 4 · THE FINAL 1%"];
const FD_HINT = [
  "← → to run, SPACE / GO to jump. Reach the flag.",
  "← → to dodge for 12 seconds.",
  "Tap a ring (or ← → and SPACE) to turn it. Line all gaps up at the top.",
  "Press SPACE / GO the moment the bar turns green. 3 times.",
];

export class FinalDownload extends MiniGame {
  setup() {
    this.timeLimit = 160;
    this.lives = 3;
    this.maxLives = 3;
    this.stage = -1;
    this.ptrHold = null;
    this.progress = 0;
    this.nextStage();
  }
  nextStage() {
    this.stage++;
    this.progress = this.stage / 4;
    if (this.stage >= 4) {
      this.add(this.lives * 300 + Math.round(this.timeLeft * 3));
      return this.win("FINAL DOWNLOAD COMPLETE. You can now... wait for the next update.");
    }
    this.banner(FD_STAGES[this.stage], "#dc2f02");
    this.pop(this.w / 2, this.h * 0.75, FD_HINT[this.stage], "#ffba08", 15);
    this.sfx("powerup");
    this.st = 0;
    if (this.stage === 0) this.buildPlat();
    if (this.stage === 1) {
      this.px = this.w / 2;
      this.drops = [];
    }
    if (this.stage === 2) {
      this.rings = [randi(1, 7), randi(1, 7), randi(0, 7)];
      this.rot = [0, 0, 0];
      this.sel = 0;
      this.solvedT = 0;
    }
    if (this.stage === 3) {
      this.got = 0;
      this.armRound();
    }
  }
  // ----- stage 1: platformer
  buildPlat() {
    this.plats = [];
    let x = -100;
    const L = 1900;
    this.plats.push({ x, w: 400 });
    x = 300;
    while (x < L) {
      x += rand(60, 110);
      const w = rand(140, 260);
      this.plats.push({ x, w });
      x += w;
    }
    this.L = x - 60;
    this.errs = this.plats.slice(1, -1).filter(() => chance(0.5)).map((p) => ({ x: p.x + p.w * rand(0.35, 0.7), home: p.x + 12 }));
    this.pl = { x: 40, y: 230, vx: 0, vy: 0, ground: false };
    this.jumpBuf = 0;
    this.cam = 0;
  }
  // ----- stage 4: reaction
  armRound() {
    this.waitT = rand(1.4, 3.6);
    this.green = false;
    this.window = this.lv(0.6 - this.got * 0.08, -0.1);
    this.greenT = 0;
  }
  act() {
    if (this.over) return;
    if (this.stage === 0) this.jumpBuf = 0.15;
    else if (this.stage === 2) this.turnRing(this.sel);
    else if (this.stage === 3) {
      if (this.green) {
        this.got++;
        this.hit();
        const ms = Math.round(this.greenT * 1000);
        this.add(200 + Math.max(0, 600 - ms), this.w / 2, this.h / 2 - 60, "#4df0a0");
        this.pop(this.w / 2, this.h / 2 + 70, `${ms} ms`, "#4df0a0", 22);
        this.sfx("good");
        if (this.got >= 3) return this.nextStage();
        this.armRound();
      } else this.loseLife("Too early!");
    }
  }
  loseLife(msg) {
    this.lives--;
    this.miss(this.w / 2, this.h / 2, msg);
    this.shake(6);
    if (this.lives <= 0) {
      this.fail("Download failed at the final stage... of patience.");
      return true;
    }
    if (this.stage === 3) this.armRound();
    return false;
  }
  turnRing(i) {
    // turning a ring also drags the next one with it (except the outer ring)
    this.rings[i] = (this.rings[i] + 1) % 8;
    this.rot[i] = 1;
    if (i < 2) {
      this.rings[i + 1] = (this.rings[i + 1] + 1) % 8;
      this.rot[i + 1] = 1;
    }
    this.sfx("click", { pitch: 0.8 + i * 0.2 });
    this.attempts++;
    if (this.rings.every((r) => r === 0)) {
      this.hit();
      this.add(300);
      this.sfx("bigwin");
      this.solvedT = 0.001;
    }
  }
  onKey(code) {
    if (code === "Space" || code === "ArrowUp" || code === "KeyW" || code === "Enter") return this.act();
    if (this.stage === 2) {
      if (code === "ArrowLeft" || code === "KeyA") this.sel = (this.sel + 2) % 3;
      if (code === "ArrowRight" || code === "KeyD") this.sel = (this.sel + 1) % 3;
      if (/^Digit[1-3]$/.test(code)) this.turnRing(+code.slice(5) - 1);
    }
  }
  onDown(p) {
    if (this.stage === 2) {
      const d = dist(p.x, p.y, this.w / 2, this.h / 2 + 10);
      const R = this.ringR();
      const i = d < R * 0.55 ? 0 : d < R * 0.82 ? 1 : d < R * 1.15 ? 2 : -1;
      if (i >= 0) {
        this.sel = i;
        this.turnRing(i);
      }
      return;
    }
    if (this.stage === 3) return this.act();
    // stages 1-2: tap the left or right third to move, the middle to jump
    const third = p.x < this.w / 3 ? -1 : p.x > (this.w * 2) / 3 ? 1 : 0;
    if (third === 0) this.act();
    else this.ptrHold = { id: p.id, dir: third };
  }
  onUp(p) {
    if (this.ptrHold && this.ptrHold.id === p.id) this.ptrHold = null;
  }
  moveX() {
    let x = this.axis().x;
    if (!x && this.ptrHold) x = this.ptrHold.dir;
    return x;
  }
  ringR() {
    return Math.min(this.w, this.h) * 0.32;
  }
  step(dt) {
    if (this.over) return;
    this.st += dt;
    const { w, h } = this;
    if (this.stage === 0) {
      const s = h / 300;
      this.s = s;
      const P = this.pl;
      P.vx = lerp(P.vx, this.moveX() * 210, Math.min(1, dt * 12));
      this.jumpBuf -= dt;
      if (this.jumpBuf > 0 && P.ground) {
        P.vy = -540;
        P.ground = false;
        this.jumpBuf = 0;
        this.sfx("jump");
      }
      const holding = this.key("action") || this.key("up");
      P.vy += (P.vy < 0 && holding ? 1000 : 1700) * dt;
      P.x += P.vx * dt;
      const prevY = P.y;
      P.y += P.vy * dt;
      P.ground = false;
      for (const pl of this.plats) {
        if (P.x + 8 > pl.x && P.x - 8 < pl.x + pl.w && prevY <= 250 && P.y >= 250 && P.vy >= 0) {
          P.y = 250;
          P.vy = 0;
          P.ground = true;
        }
      }
      for (const e of this.errs) {
        if (Math.abs(P.x - e.x) < 16 && P.y > 226) {
          if (!this.loseLife("ERROR BLOCK!")) {
            P.x = e.home;
            P.y = 200;
            P.vy = 0;
            P.vx = 0;
          }
          return;
        }
      }
      if (P.y > 340) {
        if (!this.loseLife("Fell into the void!")) {
          const back = this.plats.filter((pl) => pl.x < P.x).pop() || this.plats[0];
          P.x = back.x + 30;
          P.y = 200;
          P.vy = 0;
        }
        return;
      }
      this.cam = clamp(P.x - (w / s) * 0.35, -100, this.L);
      this.progress = (clamp(P.x / this.L, 0, 1)) / 4;
      if (P.x >= this.L) this.nextStage();
    } else if (this.stage === 1) {
      this.px = clamp(this.px + this.moveX() * 400 * dt, 20, w - 20);
      const rate = this.lv(3 + this.st * 0.4, 0.15);
      if (Math.random() < dt * rate) this.drops.push({ x: rand(10, w - 10), y: -20, vy: rand(220, 360), kind: pick(["virus", "block", "block"]) });
      for (const d of this.drops) {
        d.y += d.vy * dt;
        if (!d.dead && d.y > h - 70 && d.y < h - 30 && Math.abs(d.x - this.px) < 30) {
          d.dead = true;
          if (this.loseLife("Hit by a stray packet!")) return;
        }
      }
      this.drops = this.drops.filter((d) => !d.dead && d.y < h + 30);
      this.add(dt * 15);
      this.progress = (1 + Math.min(1, this.st / 12)) / 4;
      if (this.st >= 12) this.nextStage();
    } else if (this.stage === 2) {
      for (let i = 0; i < 3; i++) this.rot[i] = Math.max(0, this.rot[i] - dt * 8);
      this.progress = 0.5 + (this.rings.filter((r) => r === 0).length / 3) * 0.25;
      if (this.solvedT) {
        this.solvedT += dt;
        if (this.solvedT > 0.8) this.nextStage();
      }
    } else if (this.stage === 3) {
      if (!this.green) {
        this.waitT -= dt;
        if (this.waitT <= 0) {
          this.green = true;
          this.greenT = 0;
          this.sfx("go");
        }
      } else {
        this.greenT += dt;
        if (this.greenT > this.window) {
          this.green = false;
          if (this.loseLife("Too slow!")) return;
        }
      }
      this.progress = 0.75 + (this.got / 3) * 0.25;
    }
    this.status = `Stage ${Math.min(this.stage + 1, 4)}/4`;
  }
  draw(ctx) {
    const { w, h } = this;
    vgrad(ctx, 0, 0, w, h, "#03071e", "#370617");
    if (this.stage === 0) {
      const s = this.s || h / 300;
      ctx.save();
      ctx.scale(s, s);
      ctx.translate(-this.cam, 0);
      for (const pl of this.plats) {
        fillRR(ctx, pl.x, 250, pl.w, 60, 4, "#6a040f", "#dc2f02", 2);
        ctx.fillStyle = "#f48c06";
        ctx.fillRect(pl.x, 250, pl.w, 4);
      }
      for (const e of this.errs) {
        fillRR(ctx, e.x - 12, 226, 24, 24, 3, "#d00000", "#fff", 2);
        text(ctx, "!", e.x, 239, { size: 16, color: "#fff" });
      }
      ctx.fillStyle = "#fff";
      ctx.fillRect(this.L, 190, 4, 60);
      ctx.fillStyle = "#4df0a0";
      ctx.fillRect(this.L + 4, 190, 26, 16);
      const P = this.pl;
      fillRR(ctx, P.x - 9, P.y - 24, 18, 24, 4, "#ffba08", "#03071e", 2);
      circle(ctx, P.x + (P.vx >= 0 ? 3 : -3), P.y - 16, 2.5, "#03071e");
      ctx.restore();
    } else if (this.stage === 1) {
      for (const d of this.drops) {
        if (d.kind === "virus") virus(ctx, d.x, d.y, 12, this.t);
        else fillRR(ctx, d.x - 12, d.y - 12, 24, 24, 4, "#5ab4ff", "#03071e", 2);
      }
      fillRR(ctx, this.px - 28, h - 64, 56, 30, 8, "#ffba08", "#03071e", 3);
      text(ctx, "DL", this.px, h - 49, { size: 14, color: "#03071e", font: "mono" });
      progressBar(ctx, w * 0.2, 14, w * 0.6, 10, this.st / 12, { fill: "#ffba08" });
    } else if (this.stage === 2) {
      const cx = w / 2;
      const cy = h / 2 + 10;
      const R = this.ringR();
      [0.4, 0.68, 0.96].forEach((k, i) => {
        const r = R * k;
        const gapA = -Math.PI / 2 + ((this.rings[i] - this.rot[i] * 0) * TAU) / 8;
        ctx.lineWidth = R * 0.16;
        ctx.strokeStyle = this.sel === i ? "#ffba08" : "#dc2f02";
        ctx.beginPath();
        ctx.arc(cx, cy, r, gapA + 0.42, gapA + TAU - 0.42);
        ctx.stroke();
        if (this.rings[i] === 0) circle(ctx, cx + Math.cos(gapA) * r, cy + Math.sin(gapA) * r, 6, "#4df0a0");
      });
      ctx.fillStyle = "#4df0a0";
      ctx.beginPath();
      ctx.moveTo(cx, cy - R * 1.12);
      ctx.lineTo(cx - 12, cy - R * 1.12 - 18);
      ctx.lineTo(cx + 12, cy - R * 1.12 - 18);
      ctx.closePath();
      ctx.fill();
      text(ctx, "Turning a ring also turns the next ring out", w / 2, h - 20, { size: 13, color: "#ffba08", font: "sora" });
    } else if (this.stage === 3) {
      const bw = Math.min(w * 0.7, 520);
      const bh = 50;
      const x = (w - bw) / 2;
      const y = h / 2 - bh / 2;
      fillRR(ctx, x, y, bw, bh, 12, "rgba(255,255,255,0.08)", this.green ? "#4df0a0" : "#dc2f02", 3);
      fillRR(ctx, x + 4, y + 4, (bw - 8) * 0.99, bh - 8, 9, this.green ? "#4df0a0" : "#6a040f");
      text(ctx, this.green ? "100% — NOW!" : "99%", w / 2, h / 2 + 1, { size: 24, color: "#fff" });
      for (let i = 0; i < 3; i++) circle(ctx, w / 2 + (i - 1) * 30, y + bh + 40, 9, i < this.got ? "#4df0a0" : "rgba(255,255,255,0.15)");
    }
    text(ctx, FD_STAGES[Math.min(this.stage, 3)], w / 2, h - 44, { size: 13, color: "rgba(255,186,8,0.6)", font: "mono" });
    if (this.stage <= 1 && this.input.lastType !== "keyboard" && !this.input.coarse) {
      ctx.fillStyle = "rgba(255,255,255,0.04)";
      ctx.fillRect(0, 0, w / 3, h);
      ctx.fillRect((w * 2) / 3, 0, w / 3, h);
    }
  }
}

// =====================================================================================
// 49. LOADING SCREEN SIMULATOR
// =====================================================================================
const LS_EVENTS = [
  { title: "Not Responding", msg: "This installer is not responding.", right: "Wait", wrong: "End Task" },
  { title: "Error", msg: "Error 0x00LOL. Try again?", right: "Retry", wrong: "Give up" },
  { title: "Disk Full", msg: "No space left for the rest of this install.", right: "Clean up", wrong: "Ignore" },
  { title: "Installer", msg: "This installer needs to install an installer.", right: "Install", wrong: "Uninstall" },
  { title: "Virus Alert", msg: "Something sketchy is in here.", right: "Quarantine", wrong: "Open it" },
  { title: "License", msg: "Accept the 400-page agreement?", right: "Accept", wrong: "Read it all" },
  { title: "Low Battery", msg: "Battery at 1%.", right: "Plug in", wrong: "Pray" },
  { title: "Restart", msg: "Restart now to finish? (You are not finished.)", right: "Later", wrong: "Restart" },
];
const LS_NAMES = ["Game.exe", "Homework.zip", "Cats_4K.mp4", "Totally_Legit.exe", "Drivers.msi", "Music.rar"];

export class LoadingSimulator extends MiniGame {
  setup() {
    this.timeLimit = 120;
    this.crashes = 0;
    this.maxCrash = 3;
    const names = shuffle(LS_NAMES.slice());
    this.wins = Array.from({ length: 4 }, (_, i) => ({
      name: names[i],
      p: 0,
      speed: rand(0.018, 0.03),
      ev: null,
      next: rand(1.5, 4),
      health: 1,
      crashT: 0,
      done: false,
    }));
    this.progress = 0;
  }
  layout() {
    const port = this.h > this.w * 1.15;
    const cols = port ? 1 : 2;
    const rows = 4 / cols;
    const gw = (this.w - 30 - (cols - 1) * 10) / cols;
    const gh = (this.h - 30 - (rows - 1) * 10) / rows;
    this.wins.forEach((win, i) => {
      win.r = { x: 15 + (i % cols) * (gw + 10), y: 15 + Math.floor(i / cols) * (gh + 10), w: gw, h: gh };
    });
  }
  onDown(p) {
    for (const win of this.wins) {
      if (!win.ev || !inRect(p, win.r)) continue;
      const b = win.ev.btns.find((q) => q.rect && inRect(p, q.rect));
      if (!b) return;
      if (b.ok) {
        win.ev = null;
        win.next = this.lv(rand(2.5, 5), -0.15);
        win.health = Math.min(1, win.health + 0.2);
        this.hit();
        this.add(40, p.x, p.y, "#c77dff");
        this.sfx("click");
      } else {
        win.health -= 0.35;
        this.miss(p.x, p.y, "Wrong button!");
        this.shake(3);
      }
      return;
    }
  }
  crash(win) {
    win.crashT = 1.6;
    win.ev = null;
    win.p = Math.max(0, win.p - 0.4);
    win.health = 1;
    win.next = rand(2, 4);
    this.crashes++;
    this.mistakes++;
    this.sfx("explode");
    this.shake(8);
    if (this.crashes >= this.maxCrash) this.fail(`${this.crashes} crashes. The computer has filed for retirement.`);
  }
  step(dt) {
    if (this.over) return;
    for (const win of this.wins) {
      if (win.done) continue;
      if (win.crashT > 0) {
        win.crashT -= dt;
        continue;
      }
      if (win.ev) {
        win.health -= dt * this.lv(0.16, 0.15);
        if (win.health <= 0) this.crash(win);
        continue;
      }
      win.p += win.speed * dt * (1 + this.t * 0.004);
      win.next -= dt;
      if (win.next <= 0 && win.p < 0.98) {
        const e = pick(LS_EVENTS);
        win.ev = { ...e, btns: shuffle([{ label: e.right, ok: true }, { label: e.wrong, ok: false }]) };
        this.sfx("ding");
      }
      if (win.p >= 1) {
        win.p = 1;
        win.done = true;
        this.add(250, win.r.x + win.r.w / 2, win.r.y + win.r.h / 2, "#4df0a0");
        this.sfx("good");
      }
    }
    const avg = this.wins.reduce((s, w2) => s + w2.p, 0) / 4;
    this.progress = avg;
    this.status = `Crashes ${this.crashes}/${this.maxCrash}`;
    this.intensity(0.4 + this.wins.filter((w2) => w2.ev).length * 0.15);
    if (this.wins.every((w2) => w2.done)) {
      this.add((this.maxCrash - this.crashes) * 200);
      this.win("All four installs finished. You are now the IT department.");
    }
  }
  draw(ctx) {
    const { w, h } = this;
    vgrad(ctx, 0, 0, w, h, "#240046", "#5a189a");
    for (const win of this.wins) {
      const r = win.r;
      if (win.crashT > 0) {
        ctx.fillStyle = "#0037da";
        ctx.fillRect(r.x, r.y, r.w, r.h);
        text(ctx, ":(", r.x + 30, r.y + 36, { size: 34, color: "#fff", align: "left" });
        text(ctx, "Your installer ran into a problem.", r.x + 30, r.y + 76, { size: 13, color: "#fff", align: "left", font: "sora" });
        continue;
      }
      const c = osWindow(ctx, r.x, r.y, r.w, r.h, win.name, { title1: "#3c096c", title2: "#c77dff", close: false });
      const mid = c.y + Math.min(40, c.h * 0.25);
      text(ctx, win.done ? "Installed ✓" : win.ev ? "Paused" : "Installing...", c.x + 10, mid - 16, { size: 13, color: "#222", align: "left", font: "sora" });
      progressBar(ctx, c.x + 10, mid, c.w - 20, 16, win.p, { fill: win.done ? "#2d6a4f" : "#5a189a", track: "#fff", border: "#777", r: 2, stripes: !win.ev && !win.done, t: this.t, lw: 1 });
      text(ctx, `${Math.floor(win.p * 100)}%`, c.x + c.w - 14, mid - 16, { size: 13, color: "#222", align: "right", font: "mono" });
      if (win.ev) {
        // the problem dialog inside the window
        // short windows (phones): the dialog covers the whole window body
        const compact = c.h < 170;
        const dw = compact ? c.w : Math.min(c.w - 20, 300);
        const dh = compact ? c.h : Math.min(c.h - 50, 110);
        const dx = compact ? c.x : c.x + (c.w - dw) / 2;
        const dy = compact ? c.y : Math.min(c.y + c.h - dh - 4, mid + 26);
        const dlg = osWindow(ctx, dx, dy, dw, dh, `⚠ ${win.ev.title}`, { bar: 20, close: false, title1: "#9d0208", title2: "#e85d04" });
        text(ctx, win.ev.msg, dx + dw / 2, dlg.y + 12, { size: fitText(ctx, win.ev.msg, dw - 16, 12, "sora"), color: "#111", font: "sora" });
        const bw = Math.min(110, (dw - 30) / 2);
        win.ev.btns.forEach((b, i) => {
          b.rect = { x: dx + dw / 2 + (i === 0 ? -bw - 6 : 6), y: dy + dh - 36, w: bw, h: 28 };
          bevel(ctx, b.rect.x, b.rect.y, b.rect.w, b.rect.h);
          text(ctx, b.label, b.rect.x + bw / 2, b.rect.y + 15, { size: fitText(ctx, b.label, bw - 8, 13, "sora"), color: "#000", font: "sora" });
        });
        progressBar(ctx, dx + 6, dy + dh - 6, dw - 12, 3, win.health, { fill: win.health < 0.35 ? "#d00000" : "#e85d04", track: "rgba(0,0,0,0.1)", r: 1 });
      }
    }
  }
}

// =====================================================================================
// 50. THE ENDLESS LOADING SCREEN
// =====================================================================================
export class EndlessLoading extends MiniGame {
  setup() {
    this.lives = 3;
    this.maxLives = 3;
    this.me = { x: this.w / 2, y: this.h / 2 };
    this.mover = new Mover(this, 330, 700);
    this.haz = [];
    this.spawn = { dot: 0.5, spin: 8, ring: 16, laser: 24, wall: 34 };
    this.inv = 0;
    this.hideCursor = true;
    this.near = 0;
    this.progress = 0;
  }
  onDown(p) {
    this.mover.down(p);
  }
  onMove(p) {
    this.mover.move(p, this.me);
  }
  onUp() {
    this.mover.up();
  }
  get diff() {
    return this.level * (1 + this.t / 25);
  }
  edgeSpawn(speed) {
    const { w, h } = this;
    const side = randi(0, 3);
    const x = side === 0 ? -20 : side === 1 ? w + 20 : rand(0, w);
    const y = side === 2 ? -20 : side === 3 ? h + 20 : rand(0, h);
    const tx = rand(w * 0.2, w * 0.8);
    const ty = rand(h * 0.2, h * 0.8);
    const d = dist(x, y, tx, ty) || 1;
    return { x, y, vx: ((tx - x) / d) * speed, vy: ((ty - y) / d) * speed };
  }
  hurt() {
    if (this.inv > 0 || this.over) return;
    this.lives--;
    this.mistakes++;
    this.inv = 1.6;
    this.sfx("hit");
    this.shake(8);
    this.burst(this.me.x, this.me.y, 20, ["#7209b7", "#f72585", "#fff"], { speed: 240 });
    if (this.lives <= 0) {
      const s = this.t.toFixed(1);
      this.add(Math.round(this.t * 20));
      if (this.t >= 30) this.win(`You survived ${s} seconds. The loading screen is still loading. It always will be.`);
      else this.fail(`You lasted ${s} seconds. Survive 30 to beat it.`);
    }
  }
  step(dt) {
    if (this.over) return;
    const { w, h } = this;
    const D = this.diff;
    this.inv -= dt;
    this.mover.step(dt, this.me);
    this.me.x = clamp(this.me.x, 8, w - 8);
    this.me.y = clamp(this.me.y, 8, h - 8);
    // spawners unlock over time
    for (const k of Object.keys(this.spawn)) {
      this.spawn[k] -= dt;
      if (this.spawn[k] > 0) continue;
      if (k === "dot") {
        this.spawn.dot = rand(0.35, 0.7) / D;
        this.haz.push({ type: "dot", r: rand(7, 12), ...this.edgeSpawn(rand(140, 230) * Math.sqrt(D)) });
      } else if (k === "spin") {
        this.spawn.spin = rand(3, 5) / Math.sqrt(D);
        const e = this.edgeSpawn(rand(60, 100));
        this.haz.push({ type: "spin", ...e, a: 0, len: rand(50, 80), life: 14 });
      } else if (k === "ring") {
        this.spawn.ring = rand(4, 6) / Math.sqrt(D);
        this.haz.push({ type: "ring", ...this.edgeSpawn(120), life: 6.5 });
      } else if (k === "laser") {
        this.spawn.laser = rand(3.5, 5.5) / Math.sqrt(D);
        const horiz = chance(0.5);
        this.haz.push({ type: "laser", horiz, pos: horiz ? clamp(this.me.y + rand(-40, 40), 20, h - 20) : clamp(this.me.x + rand(-40, 40), 20, w - 20), t: 0 });
        this.sfx("warn", { vol: 0.5 });
      } else if (k === "wall") {
        this.spawn.wall = rand(6, 9) / Math.sqrt(D);
        const gap = rand(0.2, 0.8);
        this.haz.push({ type: "wall", x: w + 30, gap, gw: Math.max(70, 130 - this.t), vx: -120 - this.t });
      }
    }
    const me = this.me;
    let close = false;
    for (const z of this.haz) {
      if (z.type === "dot") {
        z.x += z.vx * dt;
        z.y += z.vy * dt;
        const d = dist(z.x, z.y, me.x, me.y);
        if (d < z.r + 6) {
          z.dead = true;
          this.hurt();
        } else if (d < z.r + 26) close = true;
        if (z.x < -60 || z.x > w + 60 || z.y < -60 || z.y > h + 60) z.dead = true;
      } else if (z.type === "spin") {
        z.x += z.vx * dt;
        z.y += z.vy * dt;
        z.a += dt * 2.2;
        z.life -= dt;
        for (let i = 0; i < 3; i++) {
          const a = z.a + (i / 3) * TAU;
          if (segDist(me.x, me.y, z.x, z.y, z.x + Math.cos(a) * z.len, z.y + Math.sin(a) * z.len) < 9) this.hurt();
        }
        if (z.life <= 0) z.dead = true;
      } else if (z.type === "ring") {
        const want = Math.atan2(me.y - z.y, me.x - z.x);
        const cur = Math.atan2(z.vy, z.vx);
        let da = want - cur;
        da = Math.atan2(Math.sin(da), Math.cos(da));
        const na = cur + clamp(da, -1.4 * dt, 1.4 * dt);
        const sp = 130 + this.t * 0.8;
        z.vx = Math.cos(na) * sp;
        z.vy = Math.sin(na) * sp;
        z.x += z.vx * dt;
        z.y += z.vy * dt;
        z.life -= dt;
        if (dist(z.x, z.y, me.x, me.y) < 18) {
          z.dead = true;
          this.hurt();
        }
        if (z.life <= 0) {
          z.dead = true;
          this.burst(z.x, z.y, 8, ["#7209b7", "#fff"], { speed: 120 });
        }
      } else if (z.type === "laser") {
        z.t += dt;
        if (z.t > 1.1 && z.t < 1.5) {
          if (!z.fired) {
            z.fired = true;
            this.sfx("zap");
          }
          if (Math.abs((z.horiz ? me.y : me.x) - z.pos) < 14) this.hurt();
        }
        if (z.t >= 1.5) z.dead = true;
      } else if (z.type === "wall") {
        z.x += z.vx * dt;
        const gy = z.gap * h;
        if (Math.abs(me.x - z.x) < 14 && Math.abs(me.y - gy) > z.gw / 2) this.hurt();
        if (z.x < -40) z.dead = true;
      }
    }
    this.haz = this.haz.filter((z) => !z.dead);
    if (close && this.inv <= 0) this.near += dt;
    if (this.near > 0.5) {
      this.near = 0;
      this.add(25, me.x, me.y - 20, "#f72585");
    }
    this.add(dt * 10 * D);
    this.progress = Math.min(1, this.t / 30);
    this.status = `${this.t.toFixed(1)}s${this.t >= 30 ? " ✓" : ""}`;
    this.intensity(clamp(D / 3, 0.4, 1));
    this.tempo(Math.min(1.35, 0.95 + this.t / 120));
    if (this.t >= 30 && !this.cleared) {
      this.cleared = true;
      this.banner("30 SECONDS! COMPLETION SECURED. KEEP GOING!", "#4df0a0");
      this.sfx("powerup");
    }
  }
  draw(ctx) {
    const { w, h } = this;
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, w, h);
    // the never-ending loading bar in the background
    const fake = 1 - 1 / (1 + this.t / 8);
    const bw = Math.min(w * 0.7, 520);
    ctx.globalAlpha = 0.5;
    progressBar(ctx, (w - bw) / 2, h / 2 - 10, bw, 20, fake, { grad: ["#3a0ca3", "#7209b7", "#f72585"], track: "rgba(255,255,255,0.05)" });
    text(ctx, `LOADING... ${(fake * 100).toFixed(this.t > 20 ? 4 : 1)}%`, w / 2, h / 2 + 34, { size: 16, color: "#b5179e", font: "mono" });
    text(ctx, `${this.t.toFixed(1)}s`, w / 2, h / 2 - 60, { size: Math.min(w, h) * 0.16, color: "rgba(114,9,183,0.35)" });
    ctx.globalAlpha = 1;
    for (const z of this.haz) {
      if (z.type === "dot") circle(ctx, z.x, z.y, z.r, "#f72585", "#fff", 2);
      else if (z.type === "spin") {
        ctx.save();
        ctx.translate(z.x, z.y);
        for (let i = 0; i < 3; i++) {
          const a = z.a + (i / 3) * TAU;
          line(ctx, 0, 0, Math.cos(a) * z.len, Math.sin(a) * z.len, "#7209b7", 8);
          line(ctx, 0, 0, Math.cos(a) * z.len, Math.sin(a) * z.len, "#e0aaff", 3);
        }
        circle(ctx, 0, 0, 10, "#3a0ca3", "#e0aaff", 2);
        ctx.restore();
      } else if (z.type === "ring") {
        ringSpinner(ctx, z.x, z.y, 12, this.t, "#f72585", 4, "rgba(247,37,133,0.2)");
      } else if (z.type === "laser") {
        if (z.t < 1.1) {
          ctx.fillStyle = `rgba(247,37,133,${0.12 + Math.sin(z.t * 30) * 0.08})`;
          if (z.horiz) ctx.fillRect(0, z.pos - 14, w, 28);
          else ctx.fillRect(z.pos - 14, 0, 28, h);
        } else {
          ctx.fillStyle = "#fff";
          if (z.horiz) ctx.fillRect(0, z.pos - 8, w, 16);
          else ctx.fillRect(z.pos - 8, 0, 16, h);
          ctx.fillStyle = "rgba(247,37,133,0.5)";
          if (z.horiz) ctx.fillRect(0, z.pos - 16, w, 32);
          else ctx.fillRect(z.pos - 16, 0, 32, h);
        }
      } else if (z.type === "wall") {
        const gy = z.gap * h;
        fillRR(ctx, z.x - 10, -10, 20, gy - z.gw / 2 + 10, 6, "#3a0ca3", "#e0aaff", 2);
        fillRR(ctx, z.x - 10, gy + z.gw / 2, 20, h - gy - z.gw / 2 + 10, 6, "#3a0ca3", "#e0aaff", 2);
      }
    }
    if (!(this.inv > 0 && Math.floor(this.t * 16) % 2)) {
      circle(ctx, this.me.x, this.me.y, 14, "rgba(224,170,255,0.2)");
      circle(ctx, this.me.x, this.me.y, 6, "#fff", "#e0aaff", 2);
    }
    vignette(ctx, w, h, 0.6);
  }
}
