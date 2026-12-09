/*
 * Category H: Reaction games (36-40).
 *  36 PERFECT TIMING     stop the bar as close to 100% as you can (without going over)
 *  37 LOADING RHYTHM     4-lane rhythm game synced to the generated song
 *  38 CLICK THE SPINNER  strike when the lit slice passes the target
 *  39 BUFFER BLITZ       press the button that matches the symbol, fast
 *  40 QUICK CONNECT      join matching nodes with straight lines that never cross
 */
import { MiniGame } from "../miniGame.js";
import {
  TAU, clamp, lerp, rand, randi, pick, chance, shuffle, dist, segDist, segmentsCross, text, fillRR, rr, circle, poly, star, line, shape, SHAPES,
  vgrad, grid, radial, hsl, face, progressBar, inRect, scanlines, spinner, ringSpinner, hourglass, wifi, fileIcon, angleDiff,
} from "../draw.js";

// =====================================================================================
// 36. PERFECT TIMING
// =====================================================================================
const PT_PATTERNS = ["linear", "accel", "stutter", "wave", "dark", "jump"];

export class PerfectTiming extends MiniGame {
  setup() {
    this.lives = 3;
    this.maxLives = 3;
    this.good = 0;
    this.need = 6;
    this.round = 0;
    this.progress = 0;
    this.newRound();
  }
  newRound() {
    this.round++;
    this.p = 0;
    this.pt = 0;
    this.state = "run"; // run | stopped
    // the first rounds are plain; then the bar gets tricky
    const pool = this.round <= 2 ? ["linear", "accel"] : this.round <= 4 ? PT_PATTERNS.slice(0, 4) : PT_PATTERNS;
    this.pattern = this.round === 1 ? "linear" : pick(pool);
    this.speed = this.lv(0.32 + this.round * 0.035, 0.12);
    this.jumped = false;
    this.label = { linear: "Steady", accel: "Speeding up", stutter: "Stuttering", wave: "Wobbly", dark: "Lights out", jump: "Skips ahead" }[this.pattern];
  }
  rate() {
    const p = this.p;
    switch (this.pattern) {
      case "accel":
        return this.speed * (0.5 + p * 1.4);
      case "stutter":
        return Math.sin(this.pt * 9) > 0.3 ? this.speed * 1.5 : this.speed * 0.15;
      case "wave":
        return this.speed * (1 + Math.sin(this.pt * 5) * 0.75);
      default:
        return this.speed;
    }
  }
  stop() {
    if (this.over || this.state !== "run") return;
    this.state = "stopped";
    const pct = this.p * 100;
    const { x, y } = this.barCenter();
    if (pct > 100) {
      this.loseOne(x, y, `${pct.toFixed(1)}% — OVERFLOW`);
    } else if (pct >= 95) {
      this.good++;
      this.hit();
      const perfect = pct >= 99.5;
      const pts = Math.round(100 + (pct - 95) * 60 + (perfect ? 200 : 0));
      this.add(pts, x, y - 40, perfect ? "#4df0a0" : "#778da9");
      this.pop(x, y - 70, perfect ? `PERFECT ${pct.toFixed(1)}%` : `${pct.toFixed(1)}%`, perfect ? "#1b4332" : "#0d1b2a", 22);
      this.sfx(perfect ? "bigwin" : "good");
      this.progress = this.good / this.need;
      if (this.good >= this.need) return this.win("Six perfect stops. You have the patience of a progress bar.");
    } else {
      this.loseOne(x, y, `${pct.toFixed(1)}% — too early`);
    }
    this.after(0.9, () => !this.over && this.newRound());
  }
  loseOne(x, y, msg) {
    this.lives--;
    this.miss(x, y - 40, msg);
    this.shake(4);
    if (this.lives <= 0) this.fail("Three bad stops. The bar now stops itself, out of pity.");
  }
  barCenter() {
    return { x: this.w / 2, y: this.h / 2 };
  }
  onDown() {
    this.stop();
  }
  onKey(code) {
    if (code === "Space" || code === "Enter") this.stop();
  }
  step(dt) {
    if (this.over || this.state !== "run") return;
    this.pt += dt;
    this.p += this.rate() * dt;
    if (this.pattern === "jump" && !this.jumped && this.p > 0.55) {
      this.jumped = true;
      this.p += 0.2;
      this.sfx("glitch", { vol: 0.5 });
    }
    if (this.p >= 1.1) {
      this.p = 1.1;
      this.state = "stopped";
      const { x, y } = this.barCenter();
      this.loseOne(x, y, "Missed it entirely");
      this.after(0.9, () => !this.over && this.newRound());
    }
    this.status = `Good ${this.good}/${this.need}`;
  }
  draw(ctx) {
    const { w, h } = this;
    vgrad(ctx, 0, 0, w, h, "#e0e1dd", "#c9ced6");
    const bw = Math.min(w * 0.8, 700);
    const bh = clamp(h * 0.1, 34, 64);
    const x = (w - bw) / 2;
    const y = h / 2 - bh / 2;
    text(ctx, `Round ${this.round} · ${this.label}`, w / 2, y - 60, { size: 18, color: "#415a77", font: "sora" });
    text(ctx, "Stop between 95% and 100%", w / 2, y - 34, { size: 13, color: "#778da9", font: "sora", weight: 600 });
    // the bar track extends to 110% so overflow is visible
    const full = bw / 1.1;
    fillRR(ctx, x, y, bw, bh, 10, "#fff", "#415a77", 2);
    ctx.fillStyle = "rgba(77,240,160,0.25)";
    ctx.fillRect(x + full * 0.95, y + 2, full * 0.05, bh - 4);
    ctx.fillStyle = "rgba(255,90,107,0.15)";
    ctx.fillRect(x + full, y + 2, bw - full - 2, bh - 4);
    const dark = this.pattern === "dark" && this.state === "run" && this.p > 0.45;
    if (!dark) {
      const pw = Math.min(this.p, 1.1) * full;
      fillRR(ctx, x + 3, y + 3, Math.max(0, pw - 6), bh - 6, 8, this.p > 1 ? "#ff5a6b" : "#415a77");
    } else {
      fillRR(ctx, x + 3, y + 3, bw - 6, bh - 6, 8, "#0d1b2a");
      text(ctx, "???", x + bw / 2, y + bh / 2, { size: bh * 0.45, color: "#778da9", font: "mono" });
    }
    line(ctx, x + full, y - 10, x + full, y + bh + 10, "#1b4332", 3);
    text(ctx, "100%", x + full, y + bh + 24, { size: 14, color: "#1b4332", font: "mono" });
    if (!dark) text(ctx, `${(this.p * 100).toFixed(this.state === "run" ? 0 : 1)}%`, w / 2, y + bh + 60, { size: 34, color: "#0d1b2a" });
    for (let i = 0; i < this.need; i++) circle(ctx, w / 2 + (i - (this.need - 1) / 2) * 26, h - 40, 8, i < this.good ? "#4df0a0" : "rgba(65,90,119,0.2)", "#415a77", 2);
  }
}

// =====================================================================================
// 37. LOADING RHYTHM
// =====================================================================================
const LANE_COLORS = ["#ff9e00", "#ff6d00", "#c77dff", "#7b2cbf"];
const LANE_KEYS = [["KeyD", "ArrowLeft"], ["KeyF", "ArrowDown"], ["KeyJ", "ArrowUp"], ["KeyK", "ArrowRight"]];
const LANE_LABEL = ["D ←", "F ↓", "J ↑", "K →"];

export class LoadingRhythm extends MiniGame {
  setup() {
    this.bpm = 120;
    this.beat = 60 / this.bpm;
    this.travel = 1.7; // seconds a note takes to fall to the line
    this.notes = [];
    const seed = randi(1, 99999);
    this.seed = seed;
    // a chart of 8th notes, denser as the song goes on
    let last = -1;
    for (let b = 4; b < 68; b += 0.5) {
      const sec = Math.floor((b - 4) / 16);
      const onBeat = b % 1 === 0;
      const p = onBeat ? 0.62 + sec * 0.08 : 0.1 + sec * 0.1;
      if (Math.random() < p) {
        let lane = randi(0, 3);
        if (lane === last && chance(0.6)) lane = (lane + randi(1, 3)) % 4;
        last = lane;
        this.notes.push({ t: b * this.beat, lane, state: 0 }); // 0 waiting, 1 hit, 2 missed
        // a few chords: two lanes at once
        if (onBeat && sec >= 2 && chance(0.12)) this.notes.push({ t: b * this.beat, lane: (lane + 2) % 4, state: 0 });
      }
    }
    this.songEnd = 70 * this.beat;
    this.clock0 = null;
    this.combo = 0;
    this.maxCombo = 0;
    this.judged = 0;
    this.pts = 0;
    this.flash = [0, 0, 0, 0];
    this.judge = null;
    this.progress = 0;
  }
  onBegin() {
    // the game starts its own song so the chart lines up with the beat
    this.audio.playMusic("gameplay", { style: "rhythm", bpm: this.bpm, seed: this.seed, noCustom: true });
    const seq = this.audio.seq;
    this.useAudio = !!(seq && this.audio.ac && this.audio.ac.state === "running");
    this.clock0 = this.useAudio ? seq.nextTime : this.t;
    this.t0 = this.t;
  }
  songTime() {
    if (this.clock0 == null) return -1;
    if (this.useAudio) return this.audio.now() - this.clock0;
    return this.t - this.clock0;
  }
  layout() {
    const lw = Math.min(110, (this.w - 20) / 4);
    this.lw = lw;
    this.lx = (this.w - lw * 4) / 2;
    this.lineY = this.h - Math.max(70, this.h * 0.14);
  }
  press(lane) {
    if (this.over || this.clock0 == null) return;
    this.flash[lane] = 0.12;
    const now = this.songTime();
    let best = null;
    let bd = 0.2;
    for (const n of this.notes) {
      if (n.state || n.lane !== lane) continue;
      const d = Math.abs(n.t - now);
      if (d < bd) {
        bd = d;
        best = n;
      }
    }
    const x = this.lx + (lane + 0.5) * this.lw;
    if (!best) {
      this.combo = 0;
      this.sfx("tick", { vol: 0.3, pitch: 0.6 });
      return;
    }
    best.state = 1;
    this.judged++;
    const grade = bd < 0.055 ? "PERFECT" : bd < 0.11 ? "GOOD" : "OK";
    const val = grade === "PERFECT" ? 1 : grade === "GOOD" ? 0.75 : 0.45;
    this.pts += val;
    this.combo++;
    this.maxCombo = Math.max(this.maxCombo, this.combo);
    this.hits++;
    this.attempts++;
    this.add(Math.round(val * 40 * (1 + Math.min(this.combo, 50) * 0.02)));
    this.judge = { txt: grade, t: 0.5, color: grade === "PERFECT" ? "#ffe14d" : grade === "GOOD" ? "#4df0a0" : "#5ab4ff" };
    this.burst(x, this.lineY, grade === "PERFECT" ? 12 : 6, [LANE_COLORS[lane], "#fff"], { speed: 180, gravity: 0 });
  }
  onDown(p) {
    const lane = Math.floor((p.x - this.lx) / this.lw);
    if (lane >= 0 && lane < 4) this.press(lane);
  }
  onKey(code) {
    const lane = LANE_KEYS.findIndex((k) => k.includes(code));
    if (lane >= 0) this.press(lane);
  }
  accuracy() {
    return this.judged ? this.pts / this.notes.length : null;
  }
  step(dt) {
    for (let i = 0; i < 4; i++) this.flash[i] = Math.max(0, this.flash[i] - dt);
    if (this.judge) {
      this.judge.t -= dt;
      if (this.judge.t <= 0) this.judge = null;
    }
    if (this.over || this.clock0 == null) return;
    const now = this.songTime();
    for (const n of this.notes) {
      if (!n.state && now - n.t > 0.2) {
        n.state = 2;
        this.judged++;
        this.combo = 0;
        this.mistakes++;
        this.attempts++;
        this.judge = { txt: "MISS", t: 0.5, color: "#ff5a6b" };
      }
    }
    const acc = this.judged ? this.pts / this.judged : 1;
    this.status = `Acc ${Math.round(acc * 100)}% · Combo ${this.combo}`;
    this.progress = clamp(now / this.songEnd, 0, 1);
    this.intensity(clamp(this.combo / 30, 0.3, 1));
    // too far behind to reach 60% even with all perfects left? end early
    const best = (this.pts + (this.notes.length - this.judged)) / this.notes.length;
    if (best < 0.6) return this.fail("Out of sync. The loading bar lost the beat.");
    if (now >= this.songEnd) {
      const final = this.pts / this.notes.length;
      this.add(this.maxCombo * 5);
      if (final >= 0.6) this.win(`Song complete! Accuracy ${Math.round(final * 100)}%, best combo ${this.maxCombo}.`);
      else this.fail(`Accuracy ${Math.round(final * 100)}%. You needed 60%.`);
    }
  }
  draw(ctx) {
    const { w, h, lw, lx } = this;
    const now = this.songTime();
    const beatPulse = now > 0 ? Math.pow(1 - ((now / this.beat) % 1), 3) : 0;
    vgrad(ctx, 0, 0, w, h, "#10002b", "#3c096c");
    // background equalizer bars that pulse on the beat
    for (let i = 0; i < 24; i++) {
      const bh = (Math.sin(i * 1.7 + now * 3) * 0.5 + 0.5) * h * 0.25 * (0.4 + beatPulse * 0.6);
      ctx.fillStyle = `rgba(255,158,0,${0.06 + beatPulse * 0.05})`;
      ctx.fillRect((i / 24) * w, h - bh, w / 24 - 3, bh);
    }
    for (let i = 0; i < 4; i++) {
      const x = lx + i * lw;
      ctx.fillStyle = i % 2 ? "rgba(255,255,255,0.04)" : "rgba(255,255,255,0.07)";
      ctx.fillRect(x, 0, lw, h);
      if (this.flash[i] > 0) {
        ctx.fillStyle = `rgba(255,255,255,${this.flash[i] * 2})`;
        ctx.fillRect(x, 0, lw, this.lineY + 30);
      }
    }
    // hit line
    ctx.fillStyle = `rgba(255,158,0,${0.5 + beatPulse * 0.5})`;
    ctx.fillRect(lx, this.lineY - 3, lw * 4, 6);
    for (let i = 0; i < 4; i++) {
      const x = lx + (i + 0.5) * lw;
      circle(ctx, x, this.lineY, lw * 0.32, "rgba(0,0,0,0.3)", LANE_COLORS[i], 3);
      text(ctx, LANE_LABEL[i], x, this.lineY + lw * 0.5 + 10, { size: 12, color: "rgba(255,255,255,0.6)", font: "mono" });
    }
    // notes (each lane has its own loading icon)
    const pxPerSec = this.lineY / this.travel;
    for (const n of this.notes) {
      if (n.state === 1) continue;
      const dy = (n.t - now) * pxPerSec;
      const y = this.lineY - dy;
      if (y < -40 || y > h + 40) continue;
      const x = lx + (n.lane + 0.5) * lw;
      const r = lw * 0.28;
      ctx.globalAlpha = n.state === 2 ? 0.3 : 1;
      circle(ctx, x, y, r, LANE_COLORS[n.lane], "#fff", 2);
      if (n.lane === 0) spinner(ctx, x, y, r * 0.7, this.t, { color: "#fff", spokes: 6 });
      else if (n.lane === 1) hourglass(ctx, x, y, r * 1.1, this.t, "#fff", "#ffe14d");
      else if (n.lane === 2) wifi(ctx, x, y + r * 0.35, r * 1.3, 3, "#fff");
      else ringSpinner(ctx, x, y, r * 0.6, this.t, "#fff", 3);
      ctx.globalAlpha = 1;
    }
    if (this.judge) text(ctx, this.judge.txt, w / 2, this.lineY - 90 - (0.5 - this.judge.t) * 40, { size: 30, color: this.judge.color, stroke: "#10002b" });
    if (this.combo >= 5) text(ctx, `${this.combo} COMBO`, w / 2, 30, { size: 18, color: "#ff9e00" });
    if (this.clock0 != null && now < 4 * this.beat) text(ctx, now < 0 ? "" : ["4", "3", "2", "1"][Math.floor(now / this.beat)] || "", w / 2, h * 0.35, { size: 60, color: "rgba(255,255,255,0.5)" });
    progressBar(ctx, 10, h - 10, w - 20, 5, this.progress, { fill: "#ff9e00", track: "rgba(255,255,255,0.1)" });
  }
}

// =====================================================================================
// 38. CLICK THE SPINNER
// =====================================================================================
export class ClickTheSpinner extends MiniGame {
  setup() {
    this.lives = 3;
    this.maxLives = 3;
    this.hitsN = 0;
    this.need = 12;
    this.segs = 12;
    this.ang = 0;
    this.dir = 1;
    this.speed = this.lv(2.4, 0.12);
    this.target = rand(0, TAU);
    this.cool = 0;
    this.progress = 0;
  }
  strike() {
    if (this.over || this.cool > 0) return;
    this.cool = 0.25;
    const segA = TAU / this.segs;
    // the lit slice's centre vs the target angle
    const d = Math.abs(angleDiff(this.ang, this.target));
    const R = this.R;
    const tx = this.cx + Math.cos(this.target) * R;
    const ty = this.cy + Math.sin(this.target) * R;
    if (d < segA * 0.62) {
      this.hitsN++;
      this.hit();
      const perfect = d < segA * 0.2;
      this.add(perfect ? 150 : 90, tx, ty, perfect ? "#ffe14d" : "#06d6a0");
      if (perfect) this.pop(this.cx, this.cy, "PERFECT!", "#ffe14d", 22);
      this.sfx("good", { pitch: 1 + this.hitsN * 0.04 });
      this.burst(tx, ty, 16, ["#06d6a0", "#fff", "#ffe14d"], { speed: 220 });
      this.progress = this.hitsN / this.need;
      if (this.hitsN >= this.need) return this.win("Twelve clean strikes. The spinner respects you now.");
      // speed up, maybe reverse, new target
      this.speed = Math.min(this.lv(2.4, 0.12) + this.hitsN * 0.28, 7);
      if (this.hitsN >= 4 && chance(0.35)) {
        this.dir *= -1;
        this.banner("REVERSE!", "#ef476f");
      }
      this.target = this.target + rand(1.2, TAU - 1.2);
    } else {
      this.lives--;
      this.miss(tx, ty, "MISS");
      this.shake(4);
      if (this.lives <= 0) this.fail("Three misses. The spinner keeps spinning, smugly.");
    }
  }
  layout() {
    this.cx = this.w / 2;
    this.cy = this.h / 2 + 10;
    this.R = Math.min(this.w, this.h) * 0.32;
  }
  onDown() {
    this.strike();
  }
  onKey(code) {
    if (code === "Space" || code === "Enter") this.strike();
  }
  step(dt) {
    this.cool -= dt;
    if (this.over) return;
    // the speed breathes a little so it can't be timed by rhythm alone
    this.ang += this.dir * this.speed * (1 + Math.sin(this.t * 1.3) * (this.hitsN > 6 ? 0.25 : 0.1)) * dt;
    this.status = `Hits ${this.hitsN}/${this.need}`;
  }
  draw(ctx) {
    const { w, h, cx, cy, R } = this;
    vgrad(ctx, 0, 0, w, h, "#073b4c", "#118ab2");
    const segA = TAU / this.segs;
    const lit = Math.round(this.ang / segA);
    // the wheel
    for (let i = 0; i < this.segs; i++) {
      const a = i * segA;
      const isLit = ((lit % this.segs) + this.segs) % this.segs === i;
      ctx.beginPath();
      ctx.arc(cx, cy, R, a - segA / 2 + 0.03, a + segA / 2 - 0.03);
      ctx.strokeStyle = isLit ? "#06d6a0" : "rgba(255,255,255,0.18)";
      ctx.lineWidth = R * 0.22;
      if (isLit) {
        ctx.shadowColor = "#06d6a0";
        ctx.shadowBlur = 20;
      }
      ctx.stroke();
      ctx.shadowBlur = 0;
    }
    // smooth sweeping highlight inside
    ctx.beginPath();
    ctx.arc(cx, cy, R * 0.78, this.ang - segA / 2, this.ang + segA / 2);
    ctx.strokeStyle = "rgba(6,214,160,0.5)";
    ctx.lineWidth = 6;
    ctx.stroke();
    // target marker
    const tx = cx + Math.cos(this.target) * (R + R * 0.24);
    const ty = cy + Math.sin(this.target) * (R + R * 0.24);
    ctx.save();
    ctx.translate(tx, ty);
    ctx.rotate(this.target + Math.PI / 2);
    ctx.fillStyle = "#ffd166";
    ctx.beginPath();
    ctx.moveTo(0, 14);
    ctx.lineTo(-12, -8);
    ctx.lineTo(12, -8);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.beginPath();
    ctx.arc(cx, cy, R, this.target - segA * 0.62, this.target + segA * 0.62);
    ctx.strokeStyle = "rgba(255,209,102,0.6)";
    ctx.lineWidth = R * 0.26;
    ctx.stroke();
    text(ctx, `${this.hitsN}`, cx, cy - 8, { size: R * 0.4, color: "#fff" });
    text(ctx, `of ${this.need}`, cx, cy + R * 0.22, { size: R * 0.12, color: "rgba(255,255,255,0.7)", font: "sora" });
  }
}

// =====================================================================================
// 39. BUFFER BLITZ
// =====================================================================================
const BB_SYMS = ["circle", "square", "triangle", "diamond", "star", "hex"];
const BB_COLS = ["#ff006e", "#ffbe0b", "#3a86ff", "#8338ec", "#fb5607", "#06d6a0"];

export class BufferBlitz extends MiniGame {
  setup() {
    this.lives = 3;
    this.maxLives = 3;
    this.matched = 0;
    this.need = 25;
    this.nBtn = 4;
    this.order = shuffle(BB_SYMS.slice(0, this.nBtn).map((s, i) => i));
    this.cur = null;
    this.progress = 0;
    this.next();
  }
  next() {
    if (this.matched === 8 || this.matched === 16) {
      this.nBtn = Math.min(6, this.nBtn + 1);
      this.order = shuffle(Array.from({ length: this.nBtn }, (_, i) => i));
      this.banner("MORE BUTTONS!", "#ffbe0b");
      this.layout();
    } else if (this.matched > 4 && chance(0.25)) {
      this.order = shuffle(this.order);
      this.shuffled = 0.6;
      this.sfx("whoosh");
    }
    let s;
    do s = randi(0, this.nBtn - 1);
    while (this.cur && s === this.cur.sym && chance(0.7));
    // the colour sometimes lies: only the shape matters
    const liar = this.matched > 6 && chance(0.3);
    this.cur = { sym: s, color: liar ? BB_COLS[(s + randi(1, this.nBtn - 1)) % this.nBtn] : BB_COLS[s], max: this.lv(Math.max(0.95, 2.2 - this.matched * 0.05), -0.1), t: 0, liar };
    this.cur.t = this.cur.max;
  }
  layout() {
    const n = this.nBtn;
    const port = this.h > this.w;
    const cols = port && n > 4 ? 3 : n;
    const rows = Math.ceil(n / cols);
    const bs = Math.min(110, (this.w - 20) / cols - 12, (this.h * 0.4) / rows - 12);
    this.bs = bs;
    const total = cols * (bs + 12) - 12;
    this.btnR = [];
    for (let i = 0; i < n; i++) {
      const c = i % cols;
      const r = Math.floor(i / cols);
      this.btnR.push({ x: (this.w - total) / 2 + c * (bs + 12), y: this.h - 20 - rows * (bs + 12) + r * (bs + 12), w: bs, h: bs });
    }
  }
  choose(pos) {
    if (this.over || !this.cur || pos >= this.nBtn) return;
    const sym = this.order[pos];
    const r = this.btnR[pos];
    if (sym === this.cur.sym) {
      this.matched++;
      this.hit();
      const fast = this.cur.t / this.cur.max;
      this.add(Math.round(40 + fast * 60), r.x + r.w / 2, r.y, BB_COLS[sym]);
      this.sfx("coin", { pitch: 0.9 + (this.matched % 8) * 0.05 });
      this.progress = this.matched / this.need;
      this.tempo(1 + this.matched * 0.012);
      if (this.matched >= this.need) return this.win("25 matches! The buffer has been blitzed.");
      this.next();
    } else {
      this.lose(r.x + r.w / 2, r.y, this.cur.liar ? "Shape, not colour!" : "Wrong one!");
    }
  }
  lose(x, y, msg) {
    this.lives--;
    this.miss(x, y, msg);
    this.shake(4);
    if (this.lives <= 0) return this.fail("Buffer overflow. Too many wrong buttons.");
    this.next();
  }
  onDown(p) {
    const i = this.btnR.findIndex((r) => inRect(p, r));
    if (i >= 0) this.choose(i);
  }
  onKey(code) {
    const m = /^(?:Digit|Numpad)([1-6])$/.exec(code);
    if (m) this.choose(+m[1] - 1);
  }
  step(dt) {
    this.shuffled = Math.max(0, (this.shuffled || 0) - dt);
    if (this.over || !this.cur) return;
    this.cur.t -= dt;
    if (this.cur.t <= 0) this.lose(this.w / 2, this.h * 0.3, "Too slow!");
    this.status = `Matched ${this.matched}/${this.need}`;
  }
  draw(ctx) {
    const { w, h } = this;
    vgrad(ctx, 0, 0, w, h, "#3d0021", "#ff006e");
    halfDots(ctx, w, h, this.t);
    const c = this.cur;
    if (c) {
      const cy = Math.min(h * 0.3, (this.btnR[0]?.y || h) - 90);
      const r = clamp(Math.min(w, h) * 0.12, 40, 80);
      circle(ctx, w / 2, cy, r * 1.45, "rgba(0,0,0,0.3)");
      ctx.beginPath();
      ctx.arc(w / 2, cy, r * 1.45, -Math.PI / 2, -Math.PI / 2 + (c.t / c.max) * TAU);
      ctx.strokeStyle = c.t / c.max < 0.3 ? "#ff5a6b" : "#ffbe0b";
      ctx.lineWidth = 8;
      ctx.stroke();
      shape(ctx, BB_SYMS[c.sym], w / 2, cy, r, c.color, "#fff", 4);
    }
    this.btnR.forEach((r, i) => {
      const sym = this.order[i];
      const off = this.shuffled > 0 ? Math.sin(this.t * 40 + i) * 6 : 0;
      fillRR(ctx, r.x + off, r.y, r.w, r.h, 14, "#fff", "#000", 3);
      shape(ctx, BB_SYMS[sym], r.x + r.w / 2 + off, r.y + r.h * 0.45, r.w * 0.25, BB_COLS[sym], "#000", 2);
      text(ctx, String(i + 1), r.x + 14 + off, r.y + 14, { size: 14, color: "#555", font: "mono" });
    });
  }
}
function halfDots(ctx, w, h, t) {
  ctx.fillStyle = "rgba(255,190,11,0.12)";
  for (let y = 0; y < h; y += 26)
    for (let x = (y / 26) % 2 ? 13 : 0; x < w; x += 26) {
      ctx.beginPath();
      ctx.arc(x, y, 3 + Math.sin(t * 2 + x * 0.02 + y * 0.03) * 2, 0, TAU);
      ctx.fill();
    }
}

// =====================================================================================
// 40. QUICK CONNECT
// =====================================================================================
const QC_COLS = ["#94d2bd", "#ee9b00", "#ae2012", "#0a9396", "#e9d8a6", "#bb3e03", "#9b5de5"];

export class QuickConnect extends MiniGame {
  setup() {
    this.timeLimit = 70;
    this.round = 0;
    this.rounds = 3;
    this.progress = 0;
    this.build();
  }
  build() {
    const pairs = 3 + this.round;
    const { w, h } = this;
    const pad = 46;
    const minLen = Math.min(w, h) * 0.3;
    let segs = [];
    for (let attempt = 0; attempt < 400 && segs.length < pairs; attempt++) {
      if (attempt % 120 === 119) segs = []; // start over if we painted ourselves into a corner
      const a = { x: rand(pad, w - pad), y: rand(pad + 20, h - pad) };
      const b = { x: rand(pad, w - pad), y: rand(pad + 20, h - pad) };
      const len = dist(a.x, a.y, b.x, b.y);
      if (len < minLen) continue;
      let ok = true;
      for (const s of segs) {
        if (segmentsCross(a, b, s.a, s.b)) ok = false;
        for (const p of [s.a, s.b]) {
          if (dist(p.x, p.y, a.x, a.y) < 70 || dist(p.x, p.y, b.x, b.y) < 70) ok = false;
          if (segDist(p.x, p.y, a.x, a.y, b.x, b.y) < 34) ok = false;
        }
        if (segDist(a.x, a.y, s.a.x, s.a.y, s.b.x, s.b.y) < 34 || segDist(b.x, b.y, s.a.x, s.a.y, s.b.x, s.b.y) < 34) ok = false;
        if (!ok) break;
      }
      if (ok) segs.push({ a, b });
    }
    this.nodes = [];
    segs.forEach((s, i) => {
      const sp = () => rand(18, 34) * (1 + this.round * 0.35) * (chance(0.5) ? 1 : -1);
      this.nodes.push({ ...s.a, vx: sp(), vy: sp(), pair: i, sym: SHAPES[i % SHAPES.length], color: QC_COLS[i % QC_COLS.length] });
      this.nodes.push({ ...s.b, vx: sp(), vy: sp(), pair: i, sym: SHAPES[i % SHAPES.length], color: QC_COLS[i % QC_COLS.length] });
    });
    this.links = [];
    this.drag = null;
    this.bw = w;
    this.bh = h;
    this.banner(`Network ${this.round + 1} of ${this.rounds}`, "#94d2bd");
  }
  layout() {
    // scale the nodes when the screen is resized mid-round
    if (!this.nodes || !this.bw) return;
    const sx = this.w / this.bw;
    const sy = this.h / this.bh;
    for (const n of this.nodes) {
      n.x *= sx;
      n.y *= sy;
    }
    this.bw = this.w;
    this.bh = this.h;
  }
  nodeAt(x, y) {
    return this.nodes.find((n) => dist(n.x, n.y, x, y) < 30);
  }
  linked(n) {
    return this.links.some((l) => l.a === n || l.b === n);
  }
  crosses(a, b) {
    return this.links.some((l) => segmentsCross(a, b, l.a, l.b));
  }
  onDown(p) {
    const n = this.nodeAt(p.x, p.y);
    if (n && !this.linked(n)) {
      this.drag = { from: n, x: p.x, y: p.y, id: p.id };
      this.sfx("tap");
    }
  }
  onMove(p) {
    if (this.drag && p.id === this.drag.id) {
      this.drag.x = p.x;
      this.drag.y = p.y;
    }
  }
  onUp(p) {
    if (!this.drag || p.id !== this.drag.id) return;
    const from = this.drag.from;
    this.drag = null;
    const to = this.nodeAt(p.x, p.y);
    if (!to || to === from) return;
    if (to.pair !== from.pair) return this.miss(p.x, p.y, "Not a match");
    if (this.linked(to)) return;
    if (this.crosses(from, to)) return this.miss(p.x, p.y, "Lines can't cross!");
    this.links.push({ a: from, b: to, color: from.color, t: 0 });
    this.hit();
    this.add(80, (from.x + to.x) / 2, (from.y + to.y) / 2, from.color);
    this.sfx("powerup", { pitch: 1 + this.links.length * 0.08 });
    if (this.links.length === this.nodes.length / 2) {
      this.add(150 + Math.round(this.timeLeft * 3));
      this.round++;
      this.progress = this.round / this.rounds;
      this.sfx("good");
      if (this.round >= this.rounds) return this.win("All networks connected. Not a single tangled cable!");
      this.after(0.9, () => this.build());
    }
  }
  step(dt) {
    for (const l of this.links) l.t = Math.min(1, l.t + dt * 4);
    // unlinked nodes drift, so a blocked pair opens up again (and an open one can close)
    for (const n of this.nodes) {
      if (this.linked(n)) continue;
      n.x += n.vx * dt;
      n.y += n.vy * dt;
      if (n.x < 30 || n.x > this.w - 30) n.vx *= -1;
      if (n.y < 50 || n.y > this.h - 30) n.vy *= -1;
      n.x = clamp(n.x, 30, this.w - 30);
      n.y = clamp(n.y, 50, this.h - 30);
    }
    this.status = `Network ${Math.min(this.round + 1, 3)}/3`;
  }
  draw(ctx) {
    const { w, h } = this;
    ctx.fillStyle = "#001219";
    ctx.fillRect(0, 0, w, h);
    grid(ctx, w, h, 32, "rgba(148,210,189,0.06)");
    for (const l of this.links) {
      const x2 = lerp(l.a.x, l.b.x, l.t);
      const y2 = lerp(l.a.y, l.b.y, l.t);
      ctx.shadowColor = l.color;
      ctx.shadowBlur = 14;
      line(ctx, l.a.x, l.a.y, x2, y2, l.color, 6);
      ctx.shadowBlur = 0;
      // data pulses travelling along the cable
      const k = (this.t * 0.8) % 1;
      circle(ctx, lerp(l.a.x, l.b.x, k), lerp(l.a.y, l.b.y, k), 4, "#fff");
    }
    if (this.drag) {
      const bad = this.crosses(this.drag.from, this.drag);
      ctx.setLineDash([8, 6]);
      line(ctx, this.drag.from.x, this.drag.from.y, this.drag.x, this.drag.y, bad ? "#ff5a6b" : this.drag.from.color, 4);
      ctx.setLineDash([]);
    }
    for (const n of this.nodes) {
      const done = this.linked(n);
      const pulse = done ? 0 : Math.sin(this.t * 4 + n.pair) * 2;
      circle(ctx, n.x, n.y, 24 + pulse, done ? n.color : "#0b2530", n.color, 3);
      shape(ctx, n.sym, n.x, n.y, 11, done ? "#001219" : n.color);
    }
    text(ctx, "Connect matching nodes. Lines can't cross. Nodes drift!", w / 2, 18, { size: 14, color: "#94d2bd", font: "sora" });
  }
}
