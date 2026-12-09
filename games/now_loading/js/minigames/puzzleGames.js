/*
 * Category I: Puzzle games (41-45).
 *  41 LOADING LOGIC   swap bars until they follow the rule
 *  42 DATA SORTER     flip conveyor gates so each block lands in its bin
 *  43 MEMORY BUFFER   remember the symbols, enter them (sometimes in reverse)
 *  44 FILE TRANSFER   draw the shortest safe path from the file to the folder
 *  45 REPAIR THE BAR  drag and rotate broken pieces back into the progress bar
 */
import { MiniGame } from "../miniGame.js";
import {
  TAU, clamp, lerp, rand, randi, pick, chance, shuffle, dist, text, fillRR, rr, circle, poly, star, line, shape, SHAPES,
  vgrad, grid, radial, hsl, face, progressBar, inRect, scanlines, pixelText, fileIcon, folderIcon, fitText,
} from "../draw.js";

// =====================================================================================
// 41. LOADING LOGIC
// =====================================================================================
const LL_RULES = [
  { txt: "Sort from shortest to longest", check: (a) => a.every((b, i) => i === 0 || a[i - 1].v < b.v) },
  { txt: "Sort from longest to shortest", check: (a) => a.every((b, i) => i === 0 || a[i - 1].v > b.v) },
  {
    txt: "Tallest in the middle, getting shorter to both sides",
    check: (a) => {
      const m = Math.floor(a.length / 2);
      for (let i = 1; i <= m; i++) if (a[i - 1].v >= a[i].v) return false;
      for (let i = m + 1; i < a.length; i++) if (a[i - 1].v <= a[i].v) return false;
      return true;
    },
  },
  { txt: "Alternate colours (blue, pink, blue...), each colour shortest to longest", check: (a) => {
    for (let i = 0; i < a.length; i++) if (a[i].c !== (i % 2 ? 1 : 0)) return false;
    for (let i = 2; i < a.length; i++) if (a[i - 2].v >= a[i].v) return false;
    return true;
  } },
];
const LL_COL = ["#4361ee", "#f72585"];

export class LoadingLogic extends MiniGame {
  setup() {
    this.timeLimit = 150;
    this.round = 0;
    this.progress = 0;
    this.newRound();
  }
  newRound() {
    const n = [5, 6, 7, 6][this.round];
    this.rule = LL_RULES[this.round];
    const vals = shuffle(Array.from({ length: 19 }, (_, i) => 5 + i * 5)).slice(0, n);
    this.bars = vals.map((v, i) => ({ v, c: i % 2, x: 0, id: i }));
    if (this.round === 3) this.bars.forEach((b, i) => (b.c = i < Math.ceil(n / 2) ? 0 : 1));
    do this.bars = shuffle(this.bars);
    while (this.rule.check(this.bars));
    this.sel = null;
    this.cur = 0;
    this.swaps = 0;
    this.solved = false;
    this.layout();
    this.bars.forEach((b, i) => (b.x = this.slotX(i)));
    this.banner(`Rule ${this.round + 1} of 4`, "#8d99ae");
  }
  layout() {
    if (!this.bars) return;
    const n = this.bars.length;
    this.bw = Math.min(80, (this.w - 40) / n - 12);
    this.gap = 12;
    this.x0 = (this.w - n * (this.bw + this.gap) + this.gap) / 2;
    this.base = this.h - 50;
    this.maxH = this.h - 170;
  }
  slotX(i) {
    return this.x0 + i * (this.bw + this.gap);
  }
  pickBar(i) {
    if (this.solved || this.over) return;
    if (this.sel == null) {
      this.sel = i;
      this.sfx("tap");
      return;
    }
    if (this.sel === i) {
      this.sel = null;
      return;
    }
    const a = this.sel;
    [this.bars[a], this.bars[i]] = [this.bars[i], this.bars[a]];
    this.sel = null;
    this.swaps++;
    this.sfx("whoosh", { vol: 0.5 });
    if (this.rule.check(this.bars)) {
      this.solved = true;
      this.hit();
      const pts = Math.max(100, 400 - this.swaps * 25);
      this.add(pts, this.w / 2, 90, "#2b2d42");
      this.sfx("good");
      this.round++;
      this.progress = this.round / 4;
      if (this.round >= 4) return this.win("Every bar in its place. Logic: loaded.");
      this.after(1, () => this.newRound());
    }
  }
  onDown(p) {
    const i = this.bars.findIndex((b, k) => p.x >= this.slotX(k) - this.gap / 2 && p.x <= this.slotX(k) + this.bw + this.gap / 2 && p.y > 100);
    if (i >= 0) {
      this.cur = i;
      this.pickBar(i);
    }
  }
  onKey(code) {
    if (code === "ArrowLeft" || code === "KeyA") this.cur = (this.cur + this.bars.length - 1) % this.bars.length;
    else if (code === "ArrowRight" || code === "KeyD") this.cur = (this.cur + 1) % this.bars.length;
    else if (code === "Space" || code === "Enter") this.pickBar(this.cur);
    else return;
    this.sfx("tick", { vol: 0.3 });
  }
  step(dt) {
    this.bars.forEach((b, i) => (b.x = lerp(b.x, this.slotX(i), Math.min(1, dt * 14))));
    this.status = `Swaps ${this.swaps}`;
  }
  draw(ctx) {
    const { w, h } = this;
    vgrad(ctx, 0, 0, w, h, "#edf2f4", "#d9dfe5");
    fillRR(ctx, 16, 14, w - 32, 56, 12, "#2b2d42");
    const sz = fitText(ctx, this.rule.txt, w - 60, 18, "sora", 700);
    text(ctx, this.rule.txt, w / 2, 42, { size: sz, color: "#edf2f4", font: "sora" });
    line(ctx, 20, this.base, w - 20, this.base, "#8d99ae", 2);
    this.bars.forEach((b, i) => {
      const bh = (b.v / 100) * this.maxH;
      const lift = this.sel === i ? 14 : 0;
      const x = b.x;
      const y = this.base - bh - lift;
      fillRR(ctx, x, y, this.bw, bh, 8, "rgba(0,0,0,0.06)", this.sel === i ? "#ef233c" : "rgba(43,45,66,0.25)", this.sel === i ? 3 : 1.5);
      // the bar is a vertical progress bar filled to its value
      const g = ctx.createLinearGradient(0, y + bh, 0, y);
      g.addColorStop(0, LL_COL[b.c]);
      g.addColorStop(1, b.c ? "#ffafcc" : "#a2d2ff");
      fillRR(ctx, x + 3, y + 3, this.bw - 6, bh - 6, 6, g);
      text(ctx, `${b.v}%`, x + this.bw / 2, y - 14, { size: 14, color: "#2b2d42", font: "mono" });
      if (this.cur === i && this.input.lastType === "keyboard") text(ctx, "▲", x + this.bw / 2, this.base + 18, { size: 16, color: "#ef233c" });
    });
    if (this.solved) text(ctx, "RULE SATISFIED ✓", w / 2, 100, { size: 22, color: "#2d6a4f" });
  }
}

// =====================================================================================
// 42. DATA SORTER
// =====================================================================================
const DS_BINS = [
  { color: "#e07a5f", sym: "circle" },
  { color: "#81b29a", sym: "square" },
  { color: "#f2cc8f", sym: "triangle" },
  { color: "#9d8df1", sym: "star" },
];
export class DataSorter extends MiniGame {
  setup() {
    this.timeLimit = 130;
    this.sorted = 0;
    this.need = 24;
    this.errors = 0;
    this.maxErr = 4;
    this.gates = [0, 0, 0]; // 0 = left, 1 = right
    this.blocks = [];
    this.spawnT = 0.5;
    this.spawned = 0;
    this.gateAnim = [0, 0, 0];
    this.progress = 0;
  }
  layout() {
    const { w, h } = this;
    const top = 70;
    this.entry = { x: w / 2, y: top };
    this.g = [
      { x: w / 2, y: top + (h - top) * 0.22 },
      { x: w * 0.3, y: top + (h - top) * 0.5 },
      { x: w * 0.7, y: top + (h - top) * 0.5 },
    ];
    const by = h - 60;
    this.bins = [w * 0.16, w * 0.39, w * 0.61, w * 0.84].map((x, i) => ({ x, y: by, ...DS_BINS[i] }));
    this.size = clamp(Math.min(w, h) * 0.035, 14, 24);
  }
  // waypoints for a block, decided as it reaches each gate
  flip(i) {
    if (this.over) return;
    this.gates[i] ^= 1;
    this.gateAnim[i] = 0.2;
    this.sfx("click", { pitch: 0.8 + i * 0.15 });
  }
  onDown(p) {
    const i = this.g.findIndex((g) => dist(p.x, p.y, g.x, g.y) < 44);
    if (i >= 0) this.flip(i);
  }
  onKey(code) {
    const m = /^(?:Digit|Numpad)([1-3])$/.exec(code);
    if (m) this.flip(+m[1] - 1);
    else if (code === "ArrowLeft") this.flip(1);
    else if (code === "ArrowRight") this.flip(2);
    else if (code === "ArrowUp" || code === "Space") this.flip(0);
  }
  step(dt) {
    for (let i = 0; i < 3; i++) this.gateAnim[i] = Math.max(0, this.gateAnim[i] - dt);
    if (this.over) return;
    this.spawnT -= dt;
    const gapT = this.lv(Math.max(1.15, 2.6 - this.spawned * 0.06), -0.1);
    if (this.spawnT <= 0 && this.spawned < this.need + this.maxErr) {
      this.spawnT = gapT;
      this.spawned++;
      const k = randi(0, 3);
      this.blocks.push({ ...DS_BINS[k], k, x: this.entry.x, y: this.entry.y - 30, leg: 0, from: { x: this.entry.x, y: this.entry.y - 30 }, to: this.g[0], u: 0 });
    }
    const speed = this.lv(120 + this.sorted * 4, 0.12);
    for (const b of this.blocks) {
      const L = dist(b.from.x, b.from.y, b.to.x, b.to.y) || 1;
      b.u += (speed * dt) / L;
      if (b.u >= 1) {
        b.u = 0;
        b.from = b.to;
        b.leg++;
        if (b.leg === 1) {
          b.side = this.gates[0];
          b.to = this.g[1 + b.side];
        } else if (b.leg === 2) {
          b.bin = b.side * 2 + this.gates[1 + b.side];
          b.to = { x: this.bins[b.bin].x, y: this.bins[b.bin].y - 20 };
        } else {
          b.done = true;
          const bin = this.bins[b.bin];
          if (b.bin === b.k) {
            this.sorted++;
            this.hit();
            this.add(50, bin.x, bin.y - 50, bin.color);
            this.sfx("coin", { pitch: 0.8 + b.bin * 0.12 });
            this.progress = this.sorted / this.need;
            if (this.sorted >= this.need) return this.win("24 blocks sorted. Your data is tidier than your desktop.");
          } else {
            this.errors++;
            this.miss(bin.x, bin.y - 50, "Wrong bin!");
            this.shake(4);
            if (this.errors >= this.maxErr) return this.fail("Four blocks in the wrong bins. Data is now spaghetti.");
          }
        }
      }
      b.x = lerp(b.from.x, b.to.x, b.u);
      b.y = lerp(b.from.y, b.to.y, b.u);
    }
    this.blocks = this.blocks.filter((b) => !b.done);
    this.status = `Sorted ${this.sorted}/${this.need} · Errors ${this.errors}/${this.maxErr}`;
  }
  draw(ctx) {
    const { w, h } = this;
    vgrad(ctx, 0, 0, w, h, "#3d405b", "#2b2d42");
    const belt = (a, b) => {
      ctx.lineCap = "round";
      line(ctx, a.x, a.y, b.x, b.y, "#1d1e2c", 26);
      line(ctx, a.x, a.y, b.x, b.y, "#5c5f7a", 20);
      ctx.setLineDash([6, 10]);
      ctx.lineDashOffset = -this.t * 40;
      line(ctx, a.x, a.y, b.x, b.y, "rgba(255,255,255,0.25)", 3);
      ctx.setLineDash([]);
      ctx.lineDashOffset = 0;
    };
    belt({ x: this.entry.x, y: 30 }, this.g[0]);
    belt(this.g[0], this.g[1]);
    belt(this.g[0], this.g[2]);
    for (let i = 0; i < 4; i++) belt(this.g[1 + (i >> 1)], { x: this.bins[i].x, y: this.bins[i].y - 20 });
    // bins
    for (const b of this.bins) {
      fillRR(ctx, b.x - 42, b.y - 26, 84, 60, 10, "#1d1e2c", b.color, 3);
      shape(ctx, b.sym, b.x, b.y + 4, 16, b.color, "#fff", 2);
    }
    // gates show which way they point
    this.g.forEach((g, i) => {
      const s = 1 + this.gateAnim[i];
      circle(ctx, g.x, g.y, 30 * s, "#f2cc8f", "#1d1e2c", 3);
      const targ = i === 0 ? this.g[1 + this.gates[0]] : this.bins[(i - 1) * 2 + this.gates[i]];
      const a = Math.atan2(targ.y - g.y, targ.x - g.x);
      ctx.save();
      ctx.translate(g.x, g.y);
      ctx.rotate(a);
      ctx.fillStyle = "#1d1e2c";
      ctx.beginPath();
      ctx.moveTo(20, 0);
      ctx.lineTo(-8, -12);
      ctx.lineTo(-8, 12);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      text(ctx, String(i + 1), g.x + 34, g.y - 26, { size: 14, color: "#f2cc8f", font: "mono" });
    });
    for (const b of this.blocks) {
      fillRR(ctx, b.x - this.size, b.y - this.size, this.size * 2, this.size * 2, 5, "#f4f1de", "#1d1e2c", 2);
      shape(ctx, b.sym, b.x, b.y, this.size * 0.65, b.color);
    }
    text(ctx, "DATA IN", this.entry.x, 20, { size: 12, color: "#f2cc8f", font: "mono" });
  }
}

// =====================================================================================
// 43. MEMORY BUFFER
// =====================================================================================
const MB_SYMS = ["circle", "square", "triangle", "diamond", "star", "hex"];

export class MemoryBuffer extends MiniGame {
  setup() {
    this.lives = 3;
    this.maxLives = 3;
    this.round = 0;
    this.rounds = 6;
    this.progress = 0;
    this.press = {};
    this.newRound();
  }
  newRound() {
    const len = [3, 4, 5, 5, 6, 7][this.round];
    this.reverse = this.round === 2 || this.round === 4 || (this.round === 5 && chance(0.5));
    this.seq = Array.from({ length: len }, () => randi(0, 5));
    this.entered = [];
    this.phase = "show";
    this.showI = -1;
    this.showT = 0.6;
    this.banner(this.reverse ? `Round ${this.round + 1}: REMEMBER... (enter it REVERSED)` : `Round ${this.round + 1}: REMEMBER...`, "#ffb000");
  }
  layout() {
    const port = this.h > this.w;
    const cols = port ? 3 : 6;
    const bs = Math.min(90, (this.w - 30) / cols - 10);
    const rows = 6 / cols;
    this.btn = MB_SYMS.map((s, i) => ({
      x: (this.w - cols * (bs + 10) + 10) / 2 + (i % cols) * (bs + 10),
      y: this.h - 20 - rows * (bs + 10) + Math.floor(i / cols) * (bs + 10),
      w: bs,
      h: bs,
    }));
  }
  enter(i) {
    if (this.over || this.phase !== "input") return;
    this.press[i] = 0.15;
    this.entered.push(i);
    this.sfx("type", { pitch: 0.8 + i * 0.1 });
    const want = this.reverse ? this.seq.slice().reverse() : this.seq;
    const k = this.entered.length - 1;
    if (this.entered[k] !== want[k]) {
      this.lives--;
      this.miss(this.w / 2, this.h * 0.3, "Memory corrupted!");
      this.shake(5);
      this.sfx("glitch");
      if (this.lives <= 0) return this.fail("Out of memory. Please download more RAM.");
      this.phase = "wait";
      this.after(1, () => this.newRound());
      return;
    }
    if (this.entered.length === want.length) {
      this.hit();
      this.add(100 + want.length * 30 + (this.reverse ? 100 : 0), this.w / 2, this.h * 0.3, "#ffb000");
      this.sfx("good");
      this.round++;
      this.progress = this.round / this.rounds;
      if (this.round >= this.rounds) return this.win("Buffer full and perfectly ordered. Your memory is 64-bit.");
      this.phase = "wait";
      this.after(0.9, () => this.newRound());
    }
  }
  onDown(p) {
    const i = this.btn.findIndex((r) => inRect(p, r));
    if (i >= 0) this.enter(i);
  }
  onKey(code) {
    const m = /^(?:Digit|Numpad)([1-6])$/.exec(code);
    if (m) this.enter(+m[1] - 1);
    else if (code === "Backspace" && this.phase === "input" && this.entered.length) {
      this.entered.pop();
      this.sfx("tick");
    }
  }
  step(dt) {
    for (const k in this.press) this.press[k] -= dt;
    if (this.over) return;
    if (this.phase === "show") {
      this.showT -= dt;
      if (this.showT <= 0) {
        this.showI++;
        const per = Math.max(0.45, 0.85 - this.round * 0.07) / this.level;
        this.showT = per;
        if (this.showI >= this.seq.length) {
          this.phase = "input";
          this.banner(this.reverse ? "ENTER IT IN REVERSE ORDER" : "YOUR TURN", this.reverse ? "#ff5a6b" : "#ffb000");
        } else this.sfx("beep", { pitch: 0.7 + this.seq[this.showI] * 0.12 });
      }
    }
    this.status = `Round ${Math.min(this.round + 1, 6)}/6`;
  }
  draw(ctx) {
    const { w, h } = this;
    ctx.fillStyle = "#1a0f00";
    ctx.fillRect(0, 0, w, h);
    const amber = "#ffb000";
    // CRT frame
    fillRR(ctx, 10, 10, w - 20, h - 20, 24, null, "rgba(255,176,0,0.25)", 3);
    text(ctx, "MEMORY BUFFER v1.0", 30, 34, { size: 14, color: amber, font: "mono", align: "left" });
    const cy = Math.min(h * 0.34, (this.btn[0]?.y || h) - 90);
    const n = this.seq.length;
    const cs = Math.min(64, (w - 60) / n - 10);
    for (let i = 0; i < n; i++) {
      const x = w / 2 + (i - (n - 1) / 2) * (cs + 10);
      fillRR(ctx, x - cs / 2, cy - cs / 2, cs, cs, 8, "rgba(255,176,0,0.06)", "rgba(255,176,0,0.4)", 2);
      if (this.phase === "show" && i === this.showI) shape(ctx, MB_SYMS[this.seq[i]], x, cy, cs * 0.32, amber);
      else if (this.phase !== "show" && i < this.entered.length) shape(ctx, MB_SYMS[this.entered[i]], x, cy, cs * 0.28, "rgba(255,176,0,0.8)");
      else if (this.phase === "show" && i < this.showI) text(ctx, "▒", x, cy, { size: cs * 0.5, color: "rgba(255,176,0,0.3)", font: "mono" });
    }
    if (this.phase === "input") text(ctx, this.reverse ? "◀◀ REVERSE ◀◀" : "▶ ENTER ▶", w / 2, cy + cs / 2 + 30, { size: 18, color: this.reverse ? "#ff5a6b" : amber, font: "mono" });
    if (this.phase === "show") text(ctx, "MEMORIZE", w / 2, cy + cs / 2 + 30, { size: 18, color: amber, font: "mono" });
    this.btn.forEach((r, i) => {
      const on = (this.press[i] || 0) > 0;
      fillRR(ctx, r.x, r.y, r.w, r.h, 10, on ? amber : "rgba(255,176,0,0.08)", amber, 2);
      shape(ctx, MB_SYMS[i], r.x + r.w / 2, r.y + r.h / 2, r.w * 0.24, on ? "#1a0f00" : amber);
      text(ctx, String(i + 1), r.x + 12, r.y + 12, { size: 12, color: on ? "#1a0f00" : amber, font: "mono" });
    });
    scanlines(ctx, w, h, 0.25);
    ctx.fillStyle = `rgba(255,176,0,${0.02 + Math.random() * 0.02})`;
    ctx.fillRect(0, 0, w, h);
  }
}

// =====================================================================================
// 44. FILE TRANSFER
// =====================================================================================
export class FileTransfer extends MiniGame {
  setup() {
    this.timeLimit = 150;
    this.n = 0;
    this.need = 5;
    this.progress = 0;
    this.build();
  }
  build() {
    const port = this.h > this.w;
    this.C = port ? 7 : 11;
    this.R = port ? 10 : 7;
    const { C, R } = this;
    for (let tries = 0; tries < 100; tries++) {
      this.cells = new Uint8Array(C * R); // 0 free, 1 blocked, 2 corrupted, 3 flicker
      this.start = port ? { c: randi(0, C - 1), r: R - 1 } : { c: 0, r: randi(0, R - 1) };
      this.end = port ? { c: randi(0, C - 1), r: 0 } : { c: C - 1, r: randi(0, R - 1) };
      const nb = Math.floor(C * R * (0.18 + this.n * 0.02));
      for (let i = 0; i < nb; i++) this.cells[randi(0, C * R - 1)] = 1;
      const nc = 2 + this.n * 2;
      for (let i = 0; i < nc; i++) this.cells[randi(0, C * R - 1)] = this.n >= 2 && i % 2 ? 3 : 2;
      this.cells[this.start.r * C + this.start.c] = 0;
      this.cells[this.end.r * C + this.end.c] = 0;
      this.best = this.shortest();
      if (this.best && this.best > (port ? R : C)) break;
    }
    if (!this.best) {
      this.cells.fill(0);
      this.best = this.shortest();
    }
    this.path = [this.start];
    this.drawing = false;
    this.done = false;
    this.flickT = 0;
    this.layout();
    this.banner(`Transfer ${this.n + 1} of ${this.need}`, "#4361ee");
  }
  blocked(c, r) {
    const v = this.cells[r * this.C + c];
    return v === 1 || v === 2 || (v === 3 && this.flickOn);
  }
  // BFS shortest path length, treating flicker tiles as walls (the safe route)
  shortest() {
    const { C, R } = this;
    const d = new Int16Array(C * R).fill(-1);
    const s = this.start.r * C + this.start.c;
    d[s] = 1;
    const q = [s];
    while (q.length) {
      const k = q.shift();
      const c = k % C;
      const r = (k / C) | 0;
      if (c === this.end.c && r === this.end.r) return d[k];
      for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nc = c + dc;
        const nr = r + dr;
        if (nc < 0 || nr < 0 || nc >= C || nr >= R) continue;
        const nk = nr * C + nc;
        if (d[nk] !== -1 || this.cells[nk]) continue;
        d[nk] = d[k] + 1;
        q.push(nk);
      }
    }
    return 0;
  }
  layout() {
    if (!this.C) return;
    this.cs = Math.floor(Math.min((this.w - 20) / this.C, (this.h - 60) / this.R));
    this.ox = Math.floor((this.w - this.cs * this.C) / 2);
    this.oy = Math.floor((this.h - this.cs * this.R) / 2) + 16;
  }
  cellAt(x, y) {
    const c = Math.floor((x - this.ox) / this.cs);
    const r = Math.floor((y - this.oy) / this.cs);
    if (c < 0 || r < 0 || c >= this.C || r >= this.R) return null;
    return { c, r };
  }
  extend(cell) {
    if (this.done || !cell) return;
    const head = this.path[this.path.length - 1];
    if (head.c === cell.c && head.r === cell.r) return;
    // stepping back onto the previous cell undoes
    const prev = this.path[this.path.length - 2];
    if (prev && prev.c === cell.c && prev.r === cell.r) {
      this.path.pop();
      return;
    }
    if (Math.abs(head.c - cell.c) + Math.abs(head.r - cell.r) !== 1) return;
    if (this.path.some((p) => p.c === cell.c && p.r === cell.r)) return;
    if (this.blocked(cell.c, cell.r)) {
      const v = this.cells[cell.r * this.C + cell.c];
      if (v !== 1) {
        this.miss(this.ox + (cell.c + 0.5) * this.cs, this.oy + cell.r * this.cs, "Corrupted!");
        this.path = [this.start];
        this.drawing = false;
        this.shake(4);
      }
      return;
    }
    this.path.push(cell);
    this.sfx("tick", { pitch: 0.8 + this.path.length * 0.02, vol: 0.4 });
    if (cell.c === this.end.c && cell.r === this.end.r) this.complete();
  }
  complete() {
    this.done = true;
    this.drawing = false;
    const len = this.path.length;
    const ratio = this.best / len;
    const perfect = len <= this.best;
    this.hit();
    const pts = Math.round(150 + ratio * 250 + (perfect ? 150 : 0));
    this.add(pts, this.w / 2, this.oy - 10, perfect ? "#4df0a0" : "#4361ee");
    if (perfect) this.pop(this.w / 2, this.oy + 20, "SHORTEST PATH!", "#2d6a4f", 22);
    this.sfx(perfect ? "bigwin" : "good");
    this.n++;
    this.progress = this.n / this.need;
    this.transfer = 0;
    if (this.n >= this.need) return this.after(0.8, () => this.win("All files transferred. 0 files corrupted. Nice routing."));
    this.after(1.2, () => this.build());
  }
  onDown(p) {
    const cell = this.cellAt(p.x, p.y);
    if (!cell || this.done) return;
    const head = this.path[this.path.length - 1];
    const idx = this.path.findIndex((q) => q.c === cell.c && q.r === cell.r);
    if (idx >= 0) {
      // grab the path anywhere: trim back to that cell
      this.path.length = idx + 1;
      this.drawing = true;
    } else if (Math.abs(head.c - cell.c) + Math.abs(head.r - cell.r) === 1) {
      this.drawing = true;
      this.extend(cell);
    }
  }
  onMove(p) {
    if (!this.drawing || !p.down) return;
    this.extend(this.cellAt(p.x, p.y));
  }
  onUp() {
    this.drawing = false;
  }
  onKey(code) {
    if (this.done) return;
    const head = this.path[this.path.length - 1];
    const d = { ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1], ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0] }[code];
    if (d) {
      const c = head.c + d[0];
      const r = head.r + d[1];
      if (c >= 0 && r >= 0 && c < this.C && r < this.R) this.extend({ c, r });
    } else if (code === "Backspace" && this.path.length > 1) this.path.pop();
  }
  step(dt) {
    this.flickT += dt;
    const on = Math.floor(this.flickT / 1.6) % 2 === 1;
    if (on !== this.flickOn) {
      this.flickOn = on;
      // a flicker tile that switches on under your path cuts it
      if (on && !this.done) {
        const i = this.path.findIndex((p) => this.cells[p.r * this.C + p.c] === 3);
        if (i > 0) {
          this.path.length = i;
          this.drawing = false;
          this.pop(this.w / 2, this.oy - 10, "Corruption spread! Path cut.", "#ff5a6b");
          this.sfx("glitch");
        }
      }
    }
    if (this.done) this.transfer = Math.min(1, (this.transfer || 0) + dt * 1.2);
    this.status = `Files ${this.n}/${this.need}`;
  }
  draw(ctx) {
    const { w, h, cs, ox, oy } = this;
    vgrad(ctx, 0, 0, w, h, "#f8f9fa", "#dee2e6");
    for (let r = 0; r < this.R; r++)
      for (let c = 0; c < this.C; c++) {
        const x = ox + c * cs;
        const y = oy + r * cs;
        const v = this.cells[r * this.C + c];
        if (v === 1) fillRR(ctx, x + 2, y + 2, cs - 4, cs - 4, 6, "#adb5bd", "#6c757d", 2);
        else if (v === 2 || (v === 3 && this.flickOn)) {
          fillRR(ctx, x + 2, y + 2, cs - 4, cs - 4, 6, "#ef233c", "#8d0801", 2);
          for (let i = 0; i < 3; i++) {
            ctx.fillStyle = "rgba(0,0,0,0.3)";
            ctx.fillRect(x + rand(4, cs - 12), y + rand(4, cs - 8), rand(4, 10), 2);
          }
        } else if (v === 3) fillRR(ctx, x + 2, y + 2, cs - 4, cs - 4, 6, "rgba(239,35,60,0.15)", "rgba(239,35,60,0.5)", 2);
        else fillRR(ctx, x + 2, y + 2, cs - 4, cs - 4, 6, "#fff", "#ced4da", 1);
      }
    // path
    if (this.path.length > 1) {
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.strokeStyle = this.done ? "#4df0a0" : "#4361ee";
      ctx.lineWidth = cs * 0.28;
      ctx.beginPath();
      this.path.forEach((p, i) => {
        const x = ox + (p.c + 0.5) * cs;
        const y = oy + (p.r + 0.5) * cs;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.stroke();
    }
    // file travelling along the finished path
    let fp = this.start;
    if (this.done && this.transfer != null) fp = this.path[Math.min(this.path.length - 1, Math.floor(this.transfer * (this.path.length - 1)))];
    folderIcon(ctx, ox + (this.end.c + 0.5) * cs, oy + (this.end.r + 0.5) * cs, cs * 0.7);
    fileIcon(ctx, ox + (fp.c + 0.5) * cs, oy + (fp.r + 0.5) * cs, cs * 0.6, "#e8eef7", "DOC");
    text(ctx, `Path ${this.path.length} · Shortest ${this.best}`, w / 2, Math.max(14, oy - 14), { size: 14, color: "#4361ee", font: "sora" });
  }
}

// =====================================================================================
// 45. REPAIR THE BAR
// =====================================================================================
export class RepairTheBar extends MiniGame {
  setup() {
    this.timeLimit = 150;
    this.bar = 0;
    this.bars = 3;
    this.progress = 0;
    this.build();
  }
  build() {
    this.n = 4 + this.bar;
    this.hue = [190, 140, 300][this.bar];
    this.word = ["LOAD", "READY", "LOADED"][this.bar];
    this.pieces = Array.from({ length: this.n }, (_, i) => ({ i, rot: randi(1, 3), placed: false, x: 0, y: 0, drag: false }));
    // one piece may start the right way up, but not most
    if (chance(0.5)) this.pieces[randi(0, this.n - 1)].rot = 0;
    this.drag = null;
    this.layout(true);
    this.banner(`Bar ${this.bar + 1} of ${this.bars}`, "#56cfe1");
  }
  layout(scatter) {
    if (!this.pieces) return;
    const port = this.h > this.w;
    this.fw = Math.min(this.w * 0.9, 760);
    this.pw = this.fw / this.n;
    this.ph = clamp(this.pw * 0.75, 40, 90);
    this.fx0 = (this.w - this.fw) / 2;
    this.fy0 = port ? this.h * 0.2 : this.h * 0.22;
    if (scatter || !this.homes) {
      // tray spots for the loose pieces
      const cols = port ? 2 : Math.min(this.n, 4);
      const rows = Math.ceil(this.n / cols);
      const cellW = this.w / cols;
      const top = this.fy0 + this.ph + 40;
      const cellH = Math.max(this.ph * 1.6, (this.h - top - 10) / rows);
      const order = shuffle(this.pieces.map((p) => p.i));
      this.homes = {};
      order.forEach((id, k) => (this.homes[id] = { x: (k % cols + 0.5) * cellW, y: top + (Math.floor(k / cols) + 0.5) * cellH }));
    }
    for (const p of this.pieces) {
      if (p.placed) {
        p.x = this.slotX(p.i);
        p.y = this.fy0 + this.ph / 2;
      } else if (!p.drag) {
        p.x = this.homes[p.i].x;
        p.y = this.homes[p.i].y;
      }
    }
  }
  slotX(i) {
    return this.fx0 + (i + 0.5) * this.pw;
  }
  pieceAt(x, y) {
    for (let k = this.pieces.length - 1; k >= 0; k--) {
      const p = this.pieces[k];
      if (p.placed) continue;
      const r = Math.max(this.pw, this.ph) * 0.55;
      if (Math.abs(x - p.x) < r && Math.abs(y - p.y) < r) return p;
    }
    return null;
  }
  onDown(p) {
    const pc = this.pieceAt(p.x, p.y);
    if (!pc) return;
    if (p.button === 2) {
      pc.rot = (pc.rot + 3) % 4;
      this.sfx("click");
      return;
    }
    this.drag = { p: pc, id: p.id, sx: p.x, sy: p.y, ox: pc.x - p.x, oy: pc.y - p.y };
    pc.drag = true;
    // bring to the front
    this.pieces.splice(this.pieces.indexOf(pc), 1);
    this.pieces.push(pc);
  }
  onMove(p) {
    if (!this.drag || p.id !== this.drag.id) return;
    this.drag.p.x = p.x + this.drag.ox;
    this.drag.p.y = p.y + this.drag.oy;
  }
  onUp(p) {
    if (!this.drag || p.id !== this.drag.id) return;
    const d = this.drag;
    const pc = d.p;
    this.drag = null;
    pc.drag = false;
    if (dist(d.sx, d.sy, p.x, p.y) < 8) {
      // a tap rotates
      pc.rot = (pc.rot + 1) % 4;
      this.sfx("click");
      this.layout();
      return;
    }
    // dropped on the frame?
    const inFrame = pc.y > this.fy0 - this.ph * 0.6 && pc.y < this.fy0 + this.ph * 1.6;
    if (inFrame) {
      const slot = clamp(Math.floor((pc.x - this.fx0) / this.pw), 0, this.n - 1);
      const taken = this.pieces.some((q) => q.placed && q.i === slot);
      if (slot === pc.i && pc.rot === 0 && !taken) {
        pc.placed = true;
        this.hit();
        this.add(80, this.slotX(slot), this.fy0 - 10, hsl(this.hue, 80, 45));
        this.sfx("pop");
        this.burst(this.slotX(slot), this.fy0 + this.ph / 2, 10, [hsl(this.hue, 80, 60), "#fff"], { speed: 140 });
        if (this.pieces.every((q) => q.placed)) {
          this.add(200);
          this.sfx("bigwin");
          this.bar++;
          this.progress = this.bar / this.bars;
          if (this.bar >= this.bars) return this.win("All three bars repaired. Good as new (ish).");
          this.after(1, () => this.build());
        }
      } else if (slot === pc.i) this.miss(pc.x, pc.y - 30, "Right spot, wrong way up!");
      else this.miss(pc.x, pc.y - 30, "Doesn't fit there");
    }
    this.layout();
  }
  step() {
    this.status = `Bar ${Math.min(this.bar + 1, 3)}/3`;
  }
  drawPiece(ctx, p, x, y, alpha = 1) {
    const { pw, ph, n } = this;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(x, y);
    ctx.rotate((p.rot * Math.PI) / 2);
    // each piece is a slice of a gradient bar, with its letter and a fill level
    const g = ctx.createLinearGradient(-pw / 2, 0, pw / 2, 0);
    g.addColorStop(0, hsl(this.hue + (p.i / n) * 60, 80, 55));
    g.addColorStop(1, hsl(this.hue + ((p.i + 1) / n) * 60, 80, 55));
    const left = p.i === 0;
    const right = p.i === n - 1;
    ctx.beginPath();
    rrSides(ctx, -pw / 2, -ph / 2, pw, ph, left ? ph / 2 : 4, right ? ph / 2 : 4);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = "#023047";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = "rgba(255,255,255,0.35)";
    ctx.fillRect(-pw / 2 + 6, -ph / 2 + 5, pw - 12, ph * 0.16);
    // stripes give a clear "up"
    ctx.fillStyle = "rgba(0,0,0,0.12)";
    ctx.fillRect(-pw / 2 + 2, ph / 2 - ph * 0.2, pw - 4, ph * 0.18);
    text(ctx, this.word[p.i], 0, 2, { size: ph * 0.45, color: "#fff", stroke: "#023047" });
    ctx.restore();
  }
  draw(ctx) {
    const { w, h, pw, ph, fx0, fy0, n } = this;
    vgrad(ctx, 0, 0, w, h, "#e0fbfc", "#9bf6ff");
    grid(ctx, w, h, 24, "rgba(2,48,71,0.06)");
    // frame and ghost slots
    fillRR(ctx, fx0 - 8, fy0 - 8, this.fw + 16, ph + 16, ph / 2 + 8, "rgba(2,48,71,0.12)", "#023047", 3);
    for (let i = 0; i < n; i++) {
      ctx.setLineDash([5, 5]);
      ctx.strokeStyle = "rgba(2,48,71,0.3)";
      ctx.strokeRect(fx0 + i * pw + 3, fy0 + 3, pw - 6, ph - 6);
      ctx.setLineDash([]);
    }
    text(ctx, "Tap to rotate · Drag into the frame", w / 2, fy0 - 30, { size: 14, color: "#023047", font: "sora" });
    const placed = this.pieces.filter((p) => p.placed).length;
    text(ctx, `${Math.round((placed / n) * 100)}%`, w / 2, fy0 + ph + 22, { size: 16, color: "#023047", font: "mono" });
    for (const p of this.pieces) this.drawPiece(ctx, p, p.x, p.y, 1);
  }
}
function rrSides(ctx, x, y, w, h, rl, rr2) {
  ctx.moveTo(x + rl, y);
  ctx.lineTo(x + w - rr2, y);
  ctx.arcTo(x + w, y, x + w, y + rr2, rr2);
  ctx.lineTo(x + w, y + h - rr2);
  ctx.arcTo(x + w, y + h, x + w - rr2, y + h, rr2);
  ctx.lineTo(x + rl, y + h);
  ctx.arcTo(x, y + h, x, y + h - rl, rl);
  ctx.lineTo(x, y + rl);
  ctx.arcTo(x, y, x + rl, y, rl);
  ctx.closePath();
}
