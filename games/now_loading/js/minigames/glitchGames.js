/*
 * Category E: Glitch and Buffering games (21-25).
 *  21 BUFFERING BOUNCE  bounce a buffering ring up a tower of platforms
 *  22 GLITCH HUNTER     click spreading corrupted pixels before they take over
 *  23 PIXEL REPAIR      drag the right coloured pixels into the holes of pixel art
 *  24 CONNECTION LOST   rotate network tiles to reconnect the signal
 *  25 GLITCH WORLD      platformer with vanishing floors, flipped gravity and reversed controls
 */
import { MiniGame } from "../miniGame.js";
import {
  TAU, clamp, lerp, rand, randi, pick, chance, shuffle, dist, text, fillRR, rr, circle, poly, star, line, shape, inRect,
  vgrad, grid, radial, hsl, face, progressBar, ringSpinner, spinner, scanlines, pixelText, wifi,
} from "../draw.js";

// =====================================================================================
// 21. BUFFERING BOUNCE
// =====================================================================================
export class BufferingBounce extends MiniGame {
  setup() {
    this.goal = 6000;
    this.timeLimit = 100;
    this.px = 0;
    this.py = 0;
    this.vx = 0;
    this.vy = -700;
    this.cam = 0;
    this.best = 0;
    this.targetX = null;
    this.plats = [];
    this.topY = 0;
    this.squash = 0;
    this.built = false;
    this.progress = 0;
  }
  layout() {
    this.colW = Math.min(this.w, this.h * 0.75);
    this.colX = (this.w - this.colW) / 2;
    this.s = this.h / 700;
    if (!this.built) {
      this.built = true;
      // world coordinates: x across the column (0..1 * colW), y upward in "units" (scaled by s)
      this.px = 0.5;
      this.py = 40;
      this.plats.push({ x: 0.5, y: 0, w: 1.2, type: "base" });
      let y = 0;
      while (y < this.goal + 200) {
        y += rand(80, 135) + (y / this.goal) * 30;
        const r = Math.random();
        const type = y > this.goal ? "finish" : r < 0.14 ? "move" : r < 0.26 ? "break" : r < 0.34 ? "spring" : r < 0.42 && y > 1200 ? "cloud" : "normal";
        this.plats.push({ x: rand(0.12, 0.88), y, w: type === "finish" ? 1.2 : 0.22, type, ph: rand(0, TAU), broken: false });
        if (type === "finish") break;
      }
    }
  }
  onMove(p) {
    if (p.pointerType === "mouse" || p.down) this.targetX = (p.x - this.colX) / this.colW;
  }
  onDown(p) {
    this.targetX = (p.x - this.colX) / this.colW;
  }
  onUp() {
    if (this.touch) this.targetX = null;
  }
  step(dt) {
    if (this.over) return;
    const g = 1500;
    const ax = this.axis().x;
    if (ax) {
      this.vx = lerp(this.vx, ax * 1.3, dt * 8);
      this.targetX = null;
    } else if (this.targetX !== null) {
      let d = this.targetX - this.px;
      this.vx = lerp(this.vx, clamp(d * 6, -1.4, 1.4), dt * 10);
    } else this.vx *= 1 - dt * 4;
    this.px += this.vx * dt;
    if (this.px < -0.05) this.px += 1.1;
    if (this.px > 1.05) this.px -= 1.1;
    const prevY = this.py;
    this.vy -= g * dt;
    this.py += this.vy * dt;
    this.squash = Math.max(0, this.squash - dt * 4);
    for (const p of this.plats) {
      if (p.type === "move") p.x = 0.5 + Math.sin(this.t * 1.2 + p.ph) * 0.35;
      const solidCloud = p.type !== "cloud" || (this.t + p.ph) % 3 < 2.1;
      if (this.vy < 0 && !p.broken && solidCloud && prevY >= p.y && this.py <= p.y && Math.abs(this.px - p.x) < p.w / 2 + 0.03) {
        this.py = p.y;
        const boost = p.type === "spring" ? 1250 : 760;
        this.vy = boost;
        this.squash = 1;
        if (p.type === "break") {
          p.broken = true;
          this.sfx("splat", { vol: 0.5 });
          this.burst(this.colX + p.x * this.colW, this.yToScreen(p.y), 10, ["#ffafcc", "#fff"], { speed: 160 });
        } else if (p.type === "spring") {
          this.sfx("boing", { pitch: 1.3 });
          this.pop(this.colX + p.x * this.colW, this.yToScreen(p.y) - 30, "BOING!", "#ffd670");
        } else this.sfx("boing", { pitch: 0.9 + Math.min(1, this.py / this.goal) * 0.5, vol: 0.5 });
        if (p.type === "finish") {
          this.progress = 1;
          return this.win("You bounced all the way to 100%. Buffering complete!");
        }
        if (!p.counted) {
          p.counted = true;
          this.add(15);
        }
      }
    }
    this.best = Math.max(this.best, this.py);
    const want = this.py - 260;
    if (want > this.cam) this.cam = lerp(this.cam, want, Math.min(1, dt * 5));
    this.progress = clamp(this.best / this.goal, 0, 1);
    if (this.py < this.cam - 120) this.fail("You fell back to 0%. The buffer has to start all over.");
  }
  yToScreen(y) {
    return this.h - (y - this.cam) * this.s - 60 * this.s;
  }
  draw(ctx) {
    const { w, h } = this;
    const k = this.progress;
    vgrad(ctx, 0, 0, w, h, hsl(200 + k * 120, 80, 85), hsl(330 + k * 40, 80, 88));
    // soft clouds drifting by
    for (let i = 0; i < 6; i++) {
      const cy = ((i * 170 + this.cam * 0.3 * this.s) % (h + 200)) - 100;
      const cx = (i * 233) % w;
      ctx.globalAlpha = 0.5;
      circle(ctx, cx, h - cy, 30, "#fff");
      circle(ctx, cx + 30, h - cy + 8, 24, "#fff");
      circle(ctx, cx - 28, h - cy + 10, 20, "#fff");
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = "rgba(255,255,255,0.35)";
    ctx.fillRect(this.colX, 0, this.colW, h);
    const pw = this.colW;
    for (const p of this.plats) {
      const y = this.yToScreen(p.y);
      if (y < -30 || y > h + 30 || p.broken) continue;
      const x = this.colX + (p.x - p.w / 2) * pw;
      const ww = p.w * pw;
      const ph = 12 * this.s + 4;
      if (p.type === "finish") {
        fillRR(ctx, this.colX, y, pw, ph * 1.4, 6, "#4df0a0", "#2d6a4f", 3);
        text(ctx, "100% · FINISH", this.colX + pw / 2, y - 18, { size: 20, color: "#2d6a4f" });
        continue;
      }
      const col = { normal: "#70d6ff", move: "#ff70a6", break: "#ffd670", spring: "#a2d2ff", cloud: "#ffffff", base: "#cdb4db" }[p.type];
      ctx.globalAlpha = p.type === "cloud" ? ((this.t + p.ph) % 3 < 2.1 ? ((this.t + p.ph) % 3 > 1.6 ? 0.4 : 1) : 0.15) : 1;
      fillRR(ctx, x, y, ww, ph, ph / 2, col, "rgba(0,0,0,0.25)", 2);
      if (p.type === "break") {
        line(ctx, x + ww * 0.3, y, x + ww * 0.45, y + ph, "rgba(0,0,0,0.4)", 2);
        line(ctx, x + ww * 0.65, y, x + ww * 0.55, y + ph, "rgba(0,0,0,0.4)", 2);
      }
      if (p.type === "spring") {
        ctx.strokeStyle = "#555";
        ctx.lineWidth = 3;
        ctx.beginPath();
        for (let i = 0; i < 5; i++) ctx.lineTo(x + ww / 2 + (i % 2 ? 6 : -6), y - i * 3);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
    // the buffering ring
    const bx = this.colX + this.px * pw;
    const by = this.yToScreen(this.py) - 18 * this.s - 4;
    const r = 16 * this.s + 6;
    ctx.save();
    ctx.translate(bx, by);
    ctx.scale(1 + this.squash * 0.25, 1 - this.squash * 0.25);
    circle(ctx, 0, 0, r + 4, "rgba(255,255,255,0.8)");
    ringSpinner(ctx, 0, 0, r, this.t, "#7b2cbf", 6, "rgba(123,44,191,0.2)");
    ctx.restore();
    text(ctx, `${Math.floor(this.progress * 100)}%`, bx, by + 1, { size: r * 0.7, color: "#7b2cbf" });
  }
}

// =====================================================================================
// 22. GLITCH HUNTER
// =====================================================================================
export class GlitchHunter extends MiniGame {
  setup() {
    this.timeLimit = 40;
    this.survival = true;
    const port = this.h > this.w;
    this.cols = port ? 10 : 16;
    this.rowsN = port ? 15 : 10;
    this.cells = [];
    for (let r = 0; r < this.rowsN; r++)
      for (let c = 0; c < this.cols; c++) {
        const y = r / this.rowsN;
        const x = c / this.cols;
        let col;
        const hill = 0.62 + Math.sin(x * 6) * 0.06;
        const sun = Math.hypot(x - 0.75, y - 0.25) < 0.12;
        if (sun) col = hsl(45, 100, 60);
        else if (y > hill + 0.12) col = hsl(110, 45, 28 + (r % 2) * 4);
        else if (y > hill) col = hsl(120, 50, 40);
        else col = hsl(200 + y * 30, 70, 70 - y * 25);
        this.cells.push({ c, r, base: col, bad: false, age: 0 });
      }
    this.seedT = 0.4;
    this.spreadT = 1;
    this.progress = 0;
  }
  layout() {
    this.cs = Math.floor(Math.min(this.w / this.cols, (this.h - 40) / this.rowsN));
    this.ox = Math.floor((this.w - this.cs * this.cols) / 2);
    this.oy = Math.floor((this.h - this.cs * this.rowsN) / 2) + 14;
  }
  cell(c, r) {
    if (c < 0 || r < 0 || c >= this.cols || r >= this.rowsN) return null;
    return this.cells[r * this.cols + c];
  }
  onDown(p) {
    const c = Math.floor((p.x - this.ox) / this.cs);
    const r = Math.floor((p.y - this.oy) / this.cs);
    const k = this.cell(c, r);
    if (!k) return;
    if (k.bad) {
      let n = 0;
      for (const [dc, dr] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const q = this.cell(c + dc, r + dr);
        if (q?.bad) {
          q.bad = false;
          n++;
        }
      }
      this.hit();
      this.add(10 * n, p.x, p.y, "#00ff9c");
      this.sfx("zap", { pitch: 1 + n * 0.1 });
      this.burst(p.x, p.y, 6 + n * 2, ["#00ff9c", "#ff00aa", "#fff"], { speed: 200, gravity: 0, size: 5 });
    } else this.miss(p.x, p.y, "Clean pixel!");
  }
  step(dt) {
    if (this.over) return;
    this.seedT -= dt;
    if (this.seedT <= 0) {
      this.seedT = Math.max(0.5, 1.6 - this.t * 0.025) / this.level;
      const k = pick(this.cells.filter((q) => !q.bad));
      if (k) {
        k.bad = true;
        this.sfx("glitch", { vol: 0.4 });
      }
    }
    this.spreadT -= dt;
    if (this.spreadT <= 0) {
      this.spreadT = Math.max(0.45, 1.1 - this.t * 0.012) / this.level;
      const bad = this.cells.filter((q) => q.bad);
      for (const k of bad) {
        if (Math.random() < 0.3) {
          const [dc, dr] = pick([[1, 0], [-1, 0], [0, 1], [0, -1]]);
          const q = this.cell(k.c + dc, k.r + dr);
          if (q) q.bad = true;
        }
      }
    }
    const frac = this.cells.filter((q) => q.bad).length / this.cells.length;
    this.corruption = frac;
    this.status = `Corruption ${Math.round(frac * 100)}%`;
    this.progress = this.t / 40;
    this.add(dt * (1 - frac) * 10);
    this.tempo(1 + frac);
    if (frac >= 0.35) this.fail("Corruption hit 35%. The image is now modern art.");
  }
  draw(ctx) {
    const { w, h, cs, ox, oy } = this;
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, w, h);
    for (const k of this.cells) {
      const x = ox + k.c * cs;
      const y = oy + k.r * cs;
      if (k.bad) {
        const off = Math.random() < 0.3 ? rand(-4, 4) : 0;
        ctx.fillStyle = pick(["#ff00aa", "#00ff9c", "#ffe600", "#00e5ff", "#000"]);
        ctx.fillRect(x + off, y, cs, cs);
        ctx.fillStyle = "rgba(255,255,255,0.6)";
        ctx.fillRect(x + off, y + rand(0, cs), cs, 2);
      } else {
        ctx.fillStyle = k.base;
        ctx.fillRect(x, y, cs - 1, cs - 1);
      }
    }
    // horizontal tear slices when corruption is high
    const c = this.corruption || 0;
    for (let i = 0; i < c * 12; i++) {
      const y = rand(oy, oy + cs * this.rowsN);
      const hh = rand(2, 10);
      ctx.drawImage(ctx.canvas, 0, y * (ctx.canvas.width / w), ctx.canvas.width, hh * (ctx.canvas.width / w), rand(-20, 20), y, w, hh);
    }
    const mw = Math.min(260, w - 20);
    progressBar(ctx, (w - mw) / 2, 6, mw, 12, c / 0.35, { fill: c > 0.25 ? "#ff00aa" : "#00ff9c", track: "#222", r: 2 });
    text(ctx, "CORRUPTION", w / 2, 12, { size: 9, color: "#fff", font: "mono" });
    scanlines(ctx, w, h, 0.15);
  }
}

// =====================================================================================
// 23. PIXEL REPAIR
// =====================================================================================
const ART = [
  {
    name: "ROCKET",
    pal: { r: "#e63946", w: "#f1faee", b: "#457b9d", o: "#f4a261", y: "#ffd60a" },
    rows: [
      ".....rr.....",
      "....rwwr....",
      "....wwww....",
      "...wwbbww...",
      "...wwbbww...",
      "...wwwwww...",
      "...wwwwww...",
      "..rwwwwwwr..",
      ".rrwwwwwwrr.",
      ".rr.wwww.rr.",
      "....oyyo....",
      ".....oo.....",
    ],
  },
  {
    name: "POTATO",
    pal: { p: "#c68b59", d: "#8b5a2b", k: "#1b1b1b", r: "#e63946" },
    rows: [
      "....pppp....",
      "..pppppppp..",
      ".pppdpppppp.",
      ".ppppppdppp.",
      "pppkppppkppp",
      "pppkppppkppp",
      "pppppppppppp",
      "ppprpppprppp",
      "pppprrrrpppp",
      ".pppdppppdp.",
      "..pppppppp..",
      "....pppp....",
    ],
  },
  {
    name: "CAT",
    pal: { k: "#f4a261", o: "#ff8fab", g: "#52b788", p: "#3d2c2e", w: "#ffffff" },
    rows: [
      ".k........k.",
      ".kk......kk.",
      ".kok....kok.",
      ".kkkkkkkkkk.",
      "kkkkkkkkkkkk",
      "kkgkkkkkkgkk",
      "kkggkkkkggkk",
      "kkkkkppkkkkk",
      "kwkkpkkpkkwk",
      ".kkkkkkkkkk.",
      "..kkkkkkkk..",
      "....kkkk....",
    ],
  },
];

export class PixelRepair extends MiniGame {
  setup() {
    this.timeLimit = 100;
    this.pic = 0;
    this.load();
    this.progress = 0;
  }
  load() {
    const A = ART[this.pic];
    this.grid = A.rows.map((row) => row.split(""));
    const filled = [];
    this.grid.forEach((row, r) => row.forEach((ch, c) => ch !== "." && filled.push({ c, r, ch })));
    const n = 6 + this.pic * 2;
    this.holes = shuffle(filled).slice(0, n).map((h2) => ({ ...h2, fixed: false }));
    const pal = Object.keys(A.pal);
    const pieces = this.holes.map((h2) => ({ ch: h2.ch }));
    for (let i = 0; i < 3; i++) pieces.push({ ch: pick(pal) });
    this.pieces = shuffle(pieces).map((p, i) => ({ ...p, i, used: false }));
    this.sel = null;
    this.drag = null;
    this.layout();
    this.banner(`Repair: ${A.name}`, "#e9c46a");
  }
  layout() {
    if (!this.grid) return;
    const port = this.h > this.w;
    const n = this.pieces.length;
    if (port) {
      this.ps = Math.floor(Math.min((this.w - 20) / 12, (this.h * 0.62) / 12));
      this.gx = Math.floor((this.w - this.ps * 12) / 2);
      this.gy = 46;
      const ts = Math.min(52, (this.w - 20) / Math.ceil(n / 2) - 8);
      const cols = Math.ceil(n / 2);
      this.trayR = this.pieces.map((p, i) => ({ x: (this.w - cols * (ts + 8)) / 2 + (i % cols) * (ts + 8), y: this.gy + this.ps * 12 + 20 + Math.floor(i / cols) * (ts + 8), w: ts, h: ts }));
    } else {
      this.ps = Math.floor(Math.min((this.w * 0.6) / 12, (this.h - 60) / 12));
      this.gx = Math.floor(this.w * 0.06);
      this.gy = Math.floor((this.h - this.ps * 12) / 2) + 10;
      const ts = Math.min(56, (this.h - 60) / Math.ceil(n / 3) - 8);
      const tx = this.gx + this.ps * 12 + 30;
      this.trayR = this.pieces.map((p, i) => ({ x: tx + (i % 3) * (ts + 8), y: this.gy + Math.floor(i / 3) * (ts + 8), w: ts, h: ts }));
    }
  }
  holeAt(x, y) {
    const c = Math.floor((x - this.gx) / this.ps);
    const r = Math.floor((y - this.gy) / this.ps);
    return this.holes.find((h2) => h2.c === c && h2.r === r && !h2.fixed);
  }
  place(piece, hole) {
    if (piece.ch === hole.ch) {
      hole.fixed = true;
      piece.used = true;
      this.hit();
      this.add(60, this.gx + (hole.c + 0.5) * this.ps, this.gy + hole.r * this.ps, "#e9c46a");
      this.sfx("coin", { pitch: 1 + this.holes.filter((q) => q.fixed).length * 0.05 });
      this.burst(this.gx + (hole.c + 0.5) * this.ps, this.gy + (hole.r + 0.5) * this.ps, 8, [ART[this.pic].pal[hole.ch], "#fff"], { speed: 150 });
      if (this.holes.every((q) => q.fixed)) {
        this.add(200);
        this.sfx("good");
        this.pic++;
        this.progress = this.pic / ART.length;
        if (this.pic >= ART.length) return this.win("Every pixel back in place. Lossless!");
        this.after(0.8, () => this.load());
      }
    } else this.miss(this.gx + (hole.c + 0.5) * this.ps, this.gy + hole.r * this.ps, "Wrong colour");
  }
  onDown(p) {
    const ti = this.trayR.findIndex((r, i) => inRect(p, r) && !this.pieces[i].used);
    if (ti >= 0) {
      this.drag = { piece: this.pieces[ti], x: p.x, y: p.y, id: p.id, sx: p.x, sy: p.y };
      this.sfx("tap");
      return;
    }
    if (this.sel) {
      const hole = this.holeAt(p.x, p.y);
      if (hole) {
        this.place(this.sel, hole);
        this.sel = null;
      }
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
    const d = this.drag;
    this.drag = null;
    if (dist(d.sx, d.sy, p.x, p.y) < 10) {
      // a tap selects the piece instead
      this.sel = this.sel === d.piece ? null : d.piece;
      return;
    }
    const hole = this.holeAt(p.x, p.y);
    if (hole) this.place(d.piece, hole);
  }
  draw(ctx) {
    const { w, h, ps, gx, gy } = this;
    vgrad(ctx, 0, 0, w, h, "#264653", "#1d3440");
    const A = ART[Math.min(this.pic, ART.length - 1)];
    fillRR(ctx, gx - 8, gy - 8, ps * 12 + 16, ps * 12 + 16, 8, "#e9c46a");
    // checker background
    for (let r = 0; r < 12; r++)
      for (let c = 0; c < 12; c++) {
        ctx.fillStyle = (r + c) % 2 ? "#2a4a55" : "#30535f";
        ctx.fillRect(gx + c * ps, gy + r * ps, ps, ps);
      }
    this.grid.forEach((row, r) =>
      row.forEach((ch, c) => {
        if (ch === ".") return;
        const hole = this.holes.find((q) => q.c === c && q.r === r);
        if (hole && !hole.fixed) {
          ctx.strokeStyle = Math.floor(this.t * 3) % 2 ? "#e9c46a" : "#f4a261";
          ctx.lineWidth = 2;
          ctx.setLineDash([3, 3]);
          ctx.strokeRect(gx + c * ps + 2, gy + r * ps + 2, ps - 4, ps - 4);
          ctx.setLineDash([]);
          return;
        }
        ctx.fillStyle = A.pal[ch];
        ctx.fillRect(gx + c * ps, gy + r * ps, ps, ps);
        ctx.fillStyle = "rgba(255,255,255,0.12)";
        ctx.fillRect(gx + c * ps, gy + r * ps, ps, 2);
      }),
    );
    // tray
    this.pieces.forEach((p, i) => {
      const r = this.trayR[i];
      if (!r) return;
      fillRR(ctx, r.x, r.y, r.w, r.h, 6, p.used ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.3)", this.sel === p ? "#fff" : "rgba(233,196,106,0.5)", this.sel === p ? 3 : 1.5);
      if (!p.used && this.drag?.piece !== p) {
        ctx.fillStyle = A.pal[p.ch] || "#fff";
        ctx.fillRect(r.x + r.w * 0.2, r.y + r.h * 0.2, r.w * 0.6, r.h * 0.6);
      }
    });
    if (this.drag) {
      ctx.fillStyle = A.pal[this.drag.piece.ch];
      ctx.fillRect(this.drag.x - ps / 2, this.drag.y - ps / 2, ps, ps);
      ctx.strokeStyle = "#fff";
      ctx.lineWidth = 2;
      ctx.strokeRect(this.drag.x - ps / 2, this.drag.y - ps / 2, ps, ps);
    }
    pixelText(ctx, `PICTURE ${Math.min(this.pic + 1, 3)}/3`, w / 2, 18, 2, "#e9c46a");
  }
}

// =====================================================================================
// 24. CONNECTION LOST
// =====================================================================================
const N = 1, E = 2, S = 4, W = 8;
const DIRS = [[N, 0, -1, S], [E, 1, 0, W], [S, 0, 1, N], [W, -1, 0, E]];
const rotCW = (m) => ((m << 1) | (m >> 3)) & 15;

export class ConnectionLost extends MiniGame {
  setup() {
    this.timeLimit = 110;
    this.lvl = 0;
    this.sizes = [[5, 4], [6, 5], [7, 6]];
    this.build();
    this.progress = 0;
  }
  build() {
    let [C, R] = this.sizes[this.lvl];
    if (this.h > this.w) [C, R] = [R, C + 1];
    this.C = C;
    this.R = R;
    // random path from the left edge to the right edge
    let path;
    for (let tries = 0; tries < 200; tries++) {
      const sy = randi(0, R - 1);
      path = [[0, sy]];
      const seen = new Set([`0,${sy}`]);
      let ok = false;
      for (let k = 0; k < C * R; k++) {
        const [c, r] = path[path.length - 1];
        if (c === C - 1 && path.length >= C + 1) {
          ok = true;
          break;
        }
        const opts = shuffle([[1, 0], [1, 0], [0, 1], [0, -1]]).filter(([dc, dr]) => {
          const nc = c + dc;
          const nr = r + dr;
          return nc >= 0 && nc < C && nr >= 0 && nr < R && !seen.has(`${nc},${nr}`);
        });
        if (!opts.length) break;
        const [dc, dr] = opts[0];
        path.push([c + dc, r + dr]);
        seen.add(`${c + dc},${r + dr}`);
      }
      if (ok) break;
      if (tries === 199) path = Array.from({ length: C }, (_, i) => [i, sy]);
    }
    this.src = path[0][1];
    this.dst = path[path.length - 1][1];
    const masks = Array.from({ length: R }, () => Array(C).fill(0));
    path.forEach(([c, r], i) => {
      let m = 0;
      const prev = i === 0 ? [c - 1, r] : path[i - 1];
      const next = i === path.length - 1 ? [c + 1, r] : path[i + 1];
      for (const [pc, pr] of [prev, next]) {
        for (const [bit, dc, dr] of DIRS) if (pc === c + dc && pr === r + dr) m |= bit;
      }
      masks[r][c] = m;
    });
    const decoys = [N | S, E | W, N | E, E | S, S | W, W | N, N | E | S];
    this.tiles = [];
    for (let r = 0; r < R; r++)
      for (let c = 0; c < C; c++) {
        let m = masks[r][c] || pick(decoys);
        const turns = randi(1, 3);
        for (let i = 0; i < turns; i++) m = rotCW(m);
        this.tiles.push({ c, r, m, rot: 0 });
      }
    this.solved = false;
    this.flow = new Set();
    this.layout();
    this.check();
  }
  layout() {
    if (!this.C) return;
    this.ts = Math.floor(Math.min((this.w - 100) / this.C, (this.h - 50) / this.R, 110));
    this.ox = Math.floor((this.w - this.ts * this.C) / 2);
    this.oy = Math.floor((this.h - this.ts * this.R) / 2) + 10;
  }
  tile(c, r) {
    if (c < 0 || r < 0 || c >= this.C || r >= this.R) return null;
    return this.tiles[r * this.C + c];
  }
  check() {
    const flow = new Set();
    const start = this.tile(0, this.src);
    let reached = false;
    if (start && start.m & W) {
      const q = [start];
      flow.add(start);
      while (q.length) {
        const t = q.shift();
        if (t.c === this.C - 1 && t.r === this.dst && t.m & E) reached = true;
        for (const [bit, dc, dr, opp] of DIRS) {
          if (!(t.m & bit)) continue;
          const n = this.tile(t.c + dc, t.r + dr);
          if (n && n.m & opp && !flow.has(n)) {
            flow.add(n);
            q.push(n);
          }
        }
      }
    }
    this.flow = flow;
    return reached;
  }
  onDown(p) {
    if (this.solved) return;
    const c = Math.floor((p.x - this.ox) / this.ts);
    const r = Math.floor((p.y - this.oy) / this.ts);
    const t = this.tile(c, r);
    if (!t) return;
    if (p.button === 2) {
      t.m = rotCW(rotCW(rotCW(t.m)));
      t.rot = -1;
    } else {
      t.m = rotCW(t.m);
      t.rot = 1;
    }
    this.attempts++;
    this.sfx("click", { pitch: 0.8 });
    if (this.check()) {
      this.solved = true;
      this.hits = this.attempts;
      this.add(300 + Math.round(this.timeLeft * 2), this.w / 2, this.oy - 10, "#1b98e0");
      this.sfx("powerup");
      this.burst(this.ox + this.ts * this.C, this.oy + (this.dst + 0.5) * this.ts, 30, ["#1b98e0", "#fff", "#ffe14d"], { speed: 300 });
      this.lvl++;
      this.progress = this.lvl / this.sizes.length;
      if (this.lvl >= this.sizes.length) return this.win("Connection restored. Three bars! THREE BARS!");
      this.after(1, () => this.build());
    }
  }
  accuracy() {
    return null;
  }
  step(dt) {
    for (const t of this.tiles) t.rot = lerp(t.rot, 0, Math.min(1, dt * 14));
    this.status = `Network ${Math.min(this.lvl + 1, 3)}/3`;
  }
  draw(ctx) {
    const { w, h, ts, ox, oy } = this;
    ctx.fillStyle = "#0d1b2a";
    ctx.fillRect(0, 0, w, h);
    grid(ctx, w, h, 20, "rgba(27,152,224,0.12)");
    grid(ctx, w, h, 100, "rgba(27,152,224,0.22)");
    // source and router
    const sy = oy + (this.src + 0.5) * ts;
    const dy = oy + (this.dst + 0.5) * ts;
    fillRR(ctx, ox - 46, sy - 22, 40, 44, 6, "#1b263b", "#ffe14d", 2);
    text(ctx, "⚡", ox - 26, sy, { size: 20, color: "#ffe14d", font: "sora" });
    line(ctx, ox - 6, sy, ox, sy, "#ffe14d", 6);
    fillRR(ctx, ox + ts * this.C + 6, dy - 22, 44, 44, 6, "#1b263b", this.solved ? "#4df0a0" : "#ff5a6b", 2);
    wifi(ctx, ox + ts * this.C + 28, dy + 10, 26, this.solved ? 3 : Math.floor(this.t * 2) % 2, this.solved ? "#4df0a0" : "#ff5a6b", "rgba(255,255,255,0.15)");
    for (const t of this.tiles) {
      const x = ox + t.c * ts;
      const y = oy + t.r * ts;
      ctx.strokeStyle = "rgba(255,255,255,0.15)";
      ctx.lineWidth = 1;
      ctx.strokeRect(x + 2, y + 2, ts - 4, ts - 4);
      const lit = this.flow.has(t);
      ctx.save();
      ctx.translate(x + ts / 2, y + ts / 2);
      ctx.rotate(-t.rot * (Math.PI / 2));
      ctx.lineCap = "round";
      ctx.strokeStyle = lit ? "#ffe14d" : "#e0e1dd";
      ctx.lineWidth = ts * 0.16;
      if (lit) {
        ctx.shadowColor = "#ffe14d";
        ctx.shadowBlur = 12;
      }
      ctx.beginPath();
      for (const [bit, dc, dr] of DIRS) {
        if (t.m & bit) {
          ctx.moveTo(0, 0);
          ctx.lineTo((dc * ts) / 2, (dr * ts) / 2);
        }
      }
      ctx.stroke();
      ctx.shadowBlur = 0;
      circle(ctx, 0, 0, ts * 0.12, lit ? "#ffe14d" : "#778da9");
      ctx.restore();
    }
    text(ctx, "CONNECTION LOST", w / 2, Math.max(16, oy - 18), { size: 16, color: this.solved ? "#4df0a0" : "#ff5a6b", font: "mono" });
  }
}

// =====================================================================================
// 25. GLITCH WORLD
// =====================================================================================
const GW_H = 400;
const GLITCHES = ["vanish", "gravity", "reverse", "lag"];

export class GlitchWorld extends MiniGame {
  setup() {
    this.timeLimit = 90;
    this.lives = 3;
    this.maxLives = 3;
    this.build();
    this.px = 60;
    this.py = 260;
    this.vx = 0;
    this.vy = 0;
    this.grav = 1;
    this.rev = false;
    this.lag = 0;
    this.ground = false;
    this.check = 60;
    this.glitchT = 4.5;
    this.warn = null;
    this.active = {};
    this.cam = 0;
    this.jumpBuf = 0;
    this.coyote = 0;
    this.progress = 0;
  }
  build() {
    this.plats = [{ x: -100, y: 330, w: 420, h: 70 }];
    let x = 360;
    let y = 330;
    while (x < 3400) {
      const w = rand(110, 230);
      y = clamp(y + rand(-70, 60), 170, 340);
      this.plats.push({ x, y, w, h: 18, glitchy: chance(0.4) });
      x += w + rand(60, 120);
    }
    this.L = x + 60;
    this.plats.push({ x: this.L - 60, y: 330, w: 260, h: 70 });
    // a ceiling strip for flipped gravity
    this.ceiling = 30;
    // checkpoints sit on solid (never vanishing) platforms near 1/3 and 2/3 of the level
    this.checkpoints = [0.33, 0.66].map((k) => {
      const solid = this.plats.filter((p) => !p.glitchy);
      const p = solid.reduce((a, b) => (Math.abs(b.x - this.L * k) < Math.abs(a.x - this.L * k) ? b : a));
      return { x: p.x + Math.min(40, p.w / 2), y: p.y };
    });
    this.spawn = { x: 60, y: 330 };
  }
  layout() {
    this.s = this.h / GW_H;
    this.vw = this.w / this.s;
  }
  onDown() {
    this.jumpBuf = 0.15;
  }
  onKey(code) {
    if (["Space", "ArrowUp", "KeyW"].includes(code)) this.jumpBuf = 0.15;
  }
  solidPlat(p) {
    return !(p.glitchy && this.active.vanish > 0);
  }
  die(msg) {
    this.lives--;
    this.mistakes++;
    this.sfx("glitch");
    this.sfx("hit");
    this.shake(8);
    this.pop(this.w / 2, this.h / 2, msg, "#e94560");
    if (this.lives <= 0) return this.fail("Segmentation fault (core dumped). Also, you.");
    this.px = this.spawn.x;
    this.py = this.spawn.y;
    this.vx = this.vy = 0;
    this.grav = 1;
    this.active = {};
    this.rev = false;
  }
  step(dt) {
    if (this.over) return;
    // glitch scheduler
    this.glitchT -= dt;
    if (this.warn) {
      this.warn.t -= dt;
      if (this.warn.t <= 0) {
        const g = this.warn.g;
        this.active[g] = g === "lag" ? 2.5 : 4;
        if (g === "gravity") this.grav = -1;
        if (g === "reverse") this.rev = true;
        this.sfx("glitch");
        this.shake(4);
        this.warn = null;
      }
    } else if (this.glitchT <= 0) {
      this.glitchT = rand(5, 7) / this.level;
      const g = pick(GLITCHES);
      this.warn = { g, t: 1.3 };
      this.banner({ vanish: "⚠ PLATFORMS DESYNCING...", gravity: "⚠ GRAVITY.EXE NOT RESPONDING", reverse: "⚠ CONTROLS REVERSING...", lag: "⚠ LAG SPIKE INCOMING" }[g], "#00f0ff");
      this.sfx("warn");
    }
    for (const k of Object.keys(this.active)) {
      this.active[k] -= dt;
      if (this.active[k] <= 0) {
        delete this.active[k];
        if (k === "gravity") this.grav = 1;
        if (k === "reverse") this.rev = false;
      }
    }
    // lag: the game stutters
    let sdt = dt;
    if (this.active.lag > 0) sdt = Math.floor(this.t * 8) % 3 === 0 ? dt * 2.2 : 0;
    let ax = this.axis().x;
    if (this.rev) ax = -ax;
    this.vx = lerp(this.vx, ax * 230, Math.min(1, dt * 12));
    this.jumpBuf -= dt;
    this.coyote -= dt;
    if (this.jumpBuf > 0 && (this.ground || this.coyote > 0)) {
      this.vy = -560 * this.grav;
      this.jumpBuf = 0;
      this.coyote = 0;
      this.ground = false;
      this.sfx("jump");
    }
    const holding = this.key("action") || this.key("up") || this.input.pointer.down;
    const g = (this.vy * this.grav < 0 && holding ? 900 : 1600) * this.grav;
    this.vy += g * sdt;
    this.vy = clamp(this.vy, -900, 900);
    // move and collide (x then y)
    const pw = 22;
    const ph = 30;
    this.px += this.vx * sdt;
    for (const p of this.plats) {
      if (!this.solidPlat(p)) continue;
      if (this.px + pw / 2 > p.x && this.px - pw / 2 < p.x + p.w && this.py > p.y && this.py - ph < p.y + p.h) {
        this.px = this.vx > 0 ? p.x - pw / 2 : p.x + p.w + pw / 2;
        this.vx = 0;
      }
    }
    this.py += this.vy * sdt;
    const was = this.ground;
    this.ground = false;
    for (const p of this.plats) {
      if (!this.solidPlat(p)) continue;
      if (this.px + pw / 2 > p.x && this.px - pw / 2 < p.x + p.w && this.py > p.y && this.py - ph < p.y + p.h) {
        if (this.vy * this.grav > 0) {
          // landing (on top with normal gravity, underneath with flipped)
          if (this.grav > 0) this.py = p.y;
          else this.py = p.y + p.h + ph;
          this.ground = true;
        } else {
          if (this.grav > 0) this.py = p.y + p.h + ph;
          else this.py = p.y;
        }
        this.vy = 0;
      }
    }
    if (this.grav < 0 && this.py - ph < this.ceiling) {
      this.py = this.ceiling + ph;
      this.vy = 0;
      this.ground = true;
    }
    if (was && !this.ground) this.coyote = 0.1;
    if (!was && this.ground) this.sfx("land", { vol: 0.4 });
    if (this.py > GW_H + 60) this.die("Fell out of the world!");
    for (const c of this.checkpoints) {
      if (this.px > c.x && this.check < c.x) {
        this.check = c.x;
        this.spawn = c;
        this.banner("CHECKPOINT SAVED", "#4df0a0");
        this.sfx("coin");
        this.add(150);
      }
    }
    this.cam = clamp(this.px - this.vw * 0.35, -50, this.L - this.vw + 200);
    this.progress = clamp(this.px / this.L, 0, 1);
    this.add(Math.max(0, this.vx) * dt * 0.05);
    if (this.px >= this.L) {
      this.progress = 1;
      this.add(this.lives * 250);
      this.win("You beat a level made of bugs. QA would be proud.");
    }
  }
  draw(ctx) {
    const { w, h, s } = this;
    ctx.fillStyle = "#1a1a2e";
    ctx.fillRect(0, 0, w, h);
    // glitch background blocks
    for (let i = 0; i < 18; i++) {
      const x = ((i * 191 - this.cam * 0.3) % (w + 200) + w + 200) % (w + 200) - 100;
      ctx.fillStyle = i % 3 ? "rgba(233,69,96,0.08)" : "rgba(0,240,255,0.08)";
      ctx.fillRect(x, (i * 67) % h, 80 + (i % 4) * 40, 10 + (i % 3) * 14);
    }
    ctx.save();
    ctx.scale(s, s);
    ctx.translate(-this.cam, 0);
    // ceiling
    ctx.fillStyle = this.grav < 0 ? "#0f3460" : "rgba(15,52,96,0.4)";
    ctx.fillRect(this.cam - 20, 0, this.vw + 40, this.ceiling);
    for (const p of this.plats) {
      if (p.x + p.w < this.cam - 20 || p.x > this.cam + this.vw + 20) continue;
      const solid = this.solidPlat(p);
      const warnV = p.glitchy && this.warn?.g === "vanish";
      if (!solid) {
        ctx.strokeStyle = "rgba(0,240,255,0.3)";
        ctx.setLineDash([6, 6]);
        ctx.strokeRect(p.x, p.y, p.w, p.h);
        ctx.setLineDash([]);
        continue;
      }
      const off = p.glitchy ? (warnV ? rand(-6, 6) : 2) : 0;
      if (p.glitchy) {
        ctx.fillStyle = "rgba(0,240,255,0.6)";
        ctx.fillRect(p.x - off, p.y, p.w, p.h);
        ctx.fillStyle = "rgba(255,43,214,0.6)";
        ctx.fillRect(p.x + off, p.y, p.w, p.h);
      }
      ctx.fillStyle = p.glitchy ? (warnV && Math.floor(this.t * 12) % 2 ? "#fff" : "#16213e") : "#0f3460";
      ctx.fillRect(p.x, p.y, p.w, p.h);
      ctx.fillStyle = p.glitchy ? "#00f0ff" : "#e94560";
      ctx.fillRect(p.x, p.y, p.w, 3);
    }
    for (const c of this.checkpoints) {
      ctx.fillStyle = this.check >= c.x ? "#4df0a0" : "#555";
      ctx.fillRect(c.x, c.y - 40, 4, 40);
      ctx.fillRect(c.x + 4, c.y - 40, 18, 12);
    }
    ctx.fillStyle = "#fff";
    ctx.fillRect(this.L, 250, 5, 80);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) {
      ctx.fillStyle = (i + j) % 2 ? "#000" : "#fff";
      ctx.fillRect(this.L + 5 + i * 8, 250 + j * 8, 8, 8);
    }
    // player: a glitchy little robot, flipped when gravity is
    const px = this.px;
    const py = this.py;
    ctx.save();
    ctx.translate(px, py - 15);
    if (this.grav < 0) ctx.scale(1, -1);
    const jit = this.active.lag > 0 ? rand(-3, 3) : 0;
    ctx.fillStyle = "rgba(255,43,214,0.7)";
    ctx.fillRect(-11 + jit - 2, -15, 22, 30);
    ctx.fillStyle = "rgba(0,240,255,0.7)";
    ctx.fillRect(-11 + jit + 2, -15, 22, 30);
    ctx.fillStyle = "#fff";
    ctx.fillRect(-11 + jit, -15, 22, 30);
    ctx.fillStyle = "#1a1a2e";
    ctx.fillRect(-6 + jit + (this.vx >= 0 ? 4 : -4), -8, 4, 5);
    ctx.fillRect(2 + jit + (this.vx >= 0 ? 4 : -4), -8, 4, 5);
    ctx.restore();
    ctx.restore();
    if (this.rev) text(ctx, "⇄ CONTROLS REVERSED", w / 2, h - 18, { size: 16, color: "#00f0ff", font: "mono" });
    if (this.grav < 0) text(ctx, "⇅ GRAVITY FLIPPED", w / 2, h - 40, { size: 16, color: "#e94560", font: "mono" });
    if (this.active.lag > 0) text(ctx, "LAG: 9999ms", w / 2, h - 62, { size: 16, color: "#ffe14d", font: "mono" });
    scanlines(ctx, w, h, 0.12);
  }
}
