/*
 * Category C: Animated Dot games (11-15).
 *  11 DOT CATCHER    click numbered dots in order before they fade
 *  12 DOT DOMINO     link every dot; each link must share a colour or a shape
 *  13 DOT ESCAPE     lemmings-style: flip bridges and trapdoors so walking dots reach the exit
 *  14 DOT DETECTIVE  noir memory: repeat the blinking sequence
 *  15 DOT STORM      catch the target dots, dodge the corrupted ones
 */
import { MiniGame } from "../miniGame.js";
import {
  TAU, clamp, lerp, rand, randi, pick, chance, shuffle, dist, text, fillRR, rr, circle, poly, star, line, shape, SHAPES,
  vgrad, grid, radial, hsl, face, progressBar, inRect, scanlines,
} from "../draw.js";

// =====================================================================================
// 11. DOT CATCHER
// =====================================================================================
const DOT_COLORS = ["#ff6b6b", "#ffd93d", "#6bcb77", "#4d96ff", "#c77dff", "#ff9f1c", "#2ec4b6", "#f15bb5", "#9b5de5"];

export class DotCatcher extends MiniGame {
  setup() {
    this.lives = 3;
    this.maxLives = 3;
    this.wave = 0;
    this.waves = 6;
    this.dots = [];
    this.next = 1;
    this.gap = 0.6;
    this.shapesBg = Array.from({ length: 14 }, () => ({ x: rand(0, 1), y: rand(0, 1), r: rand(20, 70), k: pick(["triangle", "circle", "square", "hex"]), a: rand(0, TAU), v: rand(-0.3, 0.3), c: pick(DOT_COLORS) }));
    this.progress = 0;
  }
  startWave() {
    this.wave++;
    const n = Math.min(9, 3 + this.wave);
    const life = this.lv(Math.max(3.4, 6.2 - this.wave * 0.45), -0.08);
    this.dots = [];
    const r = clamp(Math.min(this.w, this.h) * 0.065, 22, 40);
    for (let i = 0; i < n; i++) {
      let x;
      let y;
      let tries = 0;
      do {
        x = rand(r + 10, this.w - r - 10);
        y = rand(r + 40, this.h - r - 10);
        tries++;
      } while (tries < 60 && this.dots.some((d) => dist(d.x, d.y, x, y) < r * 2.6));
      this.dots.push({ n: i + 1, x, y, r, life: life + i * 0.35, max: life + i * 0.35, delay: i * 0.12, color: DOT_COLORS[i], gone: false, shake: 0 });
    }
    this.next = 1;
    this.banner(`Wave ${this.wave} of ${this.waves}`, "#fff");
    this.sfx("whoosh");
  }
  onDown(p) {
    const live = this.dots.filter((d) => !d.gone && d.delay <= 0);
    let target = null;
    for (const d of live) if (dist(p.x, p.y, d.x, d.y) < d.r * 1.25) target = d;
    if (!target) return;
    if (target.n === this.next) {
      target.gone = true;
      this.hit();
      this.next++;
      const pts = Math.round(40 + 60 * (target.life / target.max));
      this.add(pts, target.x, target.y - target.r, target.color);
      this.sfx("pop", { pitch: 0.8 + target.n * 0.1 });
      this.burst(target.x, target.y, 16, [target.color, "#fff"], { speed: 240, gravity: 200 });
      this.fx.ring(target.x, target.y, target.color, target.r);
    } else {
      target.shake = 0.35;
      this.miss(target.x, target.y - target.r, `Find #${this.next}!`);
    }
  }
  step(dt) {
    for (const s of this.shapesBg) s.a += s.v * dt;
    if (this.over) return;
    if (!this.dots.length || this.dots.every((d) => d.gone)) {
      this.gap -= dt;
      if (this.gap <= 0) {
        if (this.wave >= this.waves) return this.win("Every dot caught, in order. The ellipsis is restored...");
        this.startWave();
        this.gap = 0.8;
      }
    }
    for (const d of this.dots) {
      if (d.gone) continue;
      d.shake = Math.max(0, d.shake - dt);
      if (d.delay > 0) {
        d.delay -= dt;
        continue;
      }
      d.life -= dt;
      if (d.life <= 0) {
        d.gone = true;
        this.lives--;
        this.mistakes++;
        this.attempts++;
        this.sfx("error");
        this.pop(d.x, d.y, "Faded away!", "#ff6b6b");
        if (d.n === this.next) this.next++;
        // later dots no longer need the missed one
        if (this.lives <= 0) return this.fail("Too many dots escaped. The ellipsis is now just a period.");
      }
    }
    // skip numbers of dots that already faded
    while (this.dots.some((d) => d.n === this.next && d.gone)) this.next++;
    this.progress = (this.wave - 1 + this.dots.filter((d) => d.gone).length / Math.max(1, this.dots.length)) / this.waves;
    this.status = `Wave ${this.wave}/${this.waves} · next #${this.next}`;
  }
  draw(ctx) {
    const { w, h } = this;
    vgrad(ctx, 0, 0, w, h, "#ffecd2", "#fcb69f");
    ctx.fillStyle = "rgba(161,140,209,0.25)";
    ctx.fillRect(0, h * 0.5, w, h * 0.5);
    for (const s of this.shapesBg) {
      ctx.save();
      ctx.translate(s.x * w, s.y * h);
      ctx.rotate(s.a);
      ctx.globalAlpha = 0.18;
      shape(ctx, s.k, 0, 0, s.r, s.c);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
    for (const d of this.dots) {
      if (d.gone || d.delay > 0) continue;
      const k = d.life / d.max;
      const sx = d.shake > 0 ? Math.sin(this.t * 70) * 5 : 0;
      const x = d.x + sx;
      // shrinking timer ring
      ctx.beginPath();
      ctx.arc(x, d.y, d.r + 7, -Math.PI / 2, -Math.PI / 2 + TAU * k);
      ctx.strokeStyle = k < 0.3 ? "#ff3b3b" : "#fff";
      ctx.lineWidth = 4;
      ctx.stroke();
      const isNext = d.n === this.next;
      circle(ctx, x, d.y, d.r * (isNext ? 1 + Math.sin(this.t * 8) * 0.05 : 1), d.color, "#fff", 3);
      ctx.save();
      ctx.translate(x, d.y);
      ctx.rotate(this.t * (isNext ? 2 : 0.6));
      ctx.setLineDash([5, 6]);
      circle(ctx, 0, 0, d.r * 0.78, null, "rgba(255,255,255,0.6)", 2);
      ctx.setLineDash([]);
      ctx.restore();
      text(ctx, String(d.n), x, d.y + 1, { size: d.r * 0.95, color: "#fff", stroke: "rgba(0,0,0,0.35)", weight: 800 });
    }
    if (this.wave === 0) text(ctx, "Get ready...", w / 2, h / 2, { size: 30, color: "#5a3e85" });
  }
}

// =====================================================================================
// 12. DOT DOMINO
// =====================================================================================
const DD_COLORS = ["#e63946", "#457b9d", "#2a9d8f", "#f4a261"];
const DD_SHAPES = ["circle", "square", "triangle", "star"];

export class DotDomino extends MiniGame {
  setup() {
    this.timeLimit = 80;
    this.levelN = 0;
    this.levels = [6, 8, 10];
    this.nextLevel();
    this.progress = 0;
  }
  nextLevel() {
    const n = this.levels[this.levelN];
    // build a guaranteed chain: each step shares colour or shape with the previous dot
    const chain = [{ c: randi(0, 3), s: randi(0, 3) }];
    const used = new Set([`${chain[0].c}${chain[0].s}`]);
    while (chain.length < n) {
      const prev = chain[chain.length - 1];
      let cand;
      let tries = 0;
      do {
        cand = chance(0.5) ? { c: prev.c, s: randi(0, 3) } : { c: randi(0, 3), s: prev.s };
        tries++;
      } while (used.has(`${cand.c}${cand.s}`) && tries < 40);
      if (used.has(`${cand.c}${cand.s}`)) break;
      used.add(`${cand.c}${cand.s}`);
      chain.push(cand);
    }
    this.dots = shuffle(chain.map((d, i) => ({ ...d, start: i === 0 })));
    this.path = [];
    this.dragging = false;
    this.placeDots();
    this.flash = 0;
    this.msg = "Start at the dot marked START";
  }
  placeDots() {
    const n = this.dots.length;
    const cx = this.w / 2;
    const cy = this.h / 2 + 10;
    const R = Math.min(this.w, this.h) * 0.36;
    this.dr = clamp(R * 0.14, 16, 30);
    const off = rand(0, TAU);
    this.dots.forEach((d, i) => {
      const a = off + (i / n) * TAU;
      const rr2 = R * (i % 2 ? 0.62 : 1);
      d.x = cx + Math.cos(a) * rr2 * (this.w > this.h ? 1.3 : 1);
      d.y = cy + Math.sin(a) * rr2 * 0.85;
      d.x = clamp(d.x, this.dr + 8, this.w - this.dr - 8);
      d.y = clamp(d.y, this.dr + 60, this.h - this.dr - 8);
    });
  }
  layout() {
    if (this.dots) this.placeDots();
  }
  dotAt(p) {
    return this.dots.find((d) => dist(p.x, p.y, d.x, d.y) < this.dr * 1.4);
  }
  link(d) {
    if (!d || this.path.includes(d)) return;
    if (!this.path.length) {
      if (!d.start) {
        this.miss(d.x, d.y - 30, "Start at START!");
        return;
      }
      this.path.push(d);
      this.sfx("blip");
      return;
    }
    const last = this.path[this.path.length - 1];
    if (last.c === d.c || last.s === d.s) {
      this.path.push(d);
      this.hit();
      this.add(30, d.x, d.y - 28, DD_COLORS[d.c]);
      this.sfx("blip", { pitch: 1 + this.path.length * 0.06 });
      if (this.path.length === this.dots.length) {
        this.add(300 + Math.round(this.timeLeft * 3));
        this.sfx("good");
        this.burst(this.w / 2, this.h / 2, 30, DD_COLORS, { speed: 300 });
        this.levelN++;
        this.progress = this.levelN / this.levels.length;
        if (this.levelN >= this.levels.length) return this.win("Domino effect achieved. The dots are all holding hands.");
        this.dragging = false;
        this.after(0.6, () => this.nextLevel());
        return;
      }
      // dead end?
      const left = this.dots.filter((x) => !this.path.includes(x));
      if (!left.some((x) => x.c === d.c || x.s === d.s)) {
        this.msg = "Dead end! Nothing matches. Starting over...";
        this.mistakes++;
        this.sfx("error");
        this.after(0.7, () => this.resetPath());
      }
    } else {
      this.miss(d.x, d.y - 30, "No match: chain reset!");
      this.flash = 0.4;
      this.shake(4);
      this.resetPath();
    }
  }
  resetPath() {
    this.path = [];
    this.dragging = false;
    this.msg = "Each link must share a colour OR a shape";
  }
  onDown(p) {
    const d = this.dotAt(p);
    if (!d) return;
    this.dragging = true;
    if (!this.path.length || this.path[this.path.length - 1] !== d) this.link(d);
  }
  onMove(p) {
    this.ptr = p;
    if (!this.dragging) return;
    const d = this.dotAt(p);
    if (d && !this.path.includes(d)) this.link(d);
  }
  onUp() {
    this.dragging = false;
  }
  step(dt) {
    this.flash = Math.max(0, this.flash - dt);
    this.status = `Board ${Math.min(this.levelN + 1, 3)}/3`;
  }
  draw(ctx) {
    const { w, h } = this;
    ctx.fillStyle = this.flash > 0 ? "#ffe5e5" : "#fafafa";
    ctx.fillRect(0, 0, w, h);
    grid(ctx, w, h, 24, "rgba(0,0,0,0.035)");
    text(ctx, this.msg, w / 2, 26, { size: Math.min(18, w / 26), color: "#222", font: "sora", weight: 600 });
    // the chain
    if (this.path.length) {
      ctx.strokeStyle = "#222";
      ctx.lineWidth = 4;
      ctx.lineCap = "round";
      ctx.beginPath();
      this.path.forEach((d, i) => ctx[i ? "lineTo" : "moveTo"](d.x, d.y));
      if (this.dragging && this.ptr) ctx.lineTo(this.ptr.x, this.ptr.y);
      ctx.stroke();
    }
    const last = this.path[this.path.length - 1];
    for (const d of this.dots) {
      const inPath = this.path.includes(d);
      const valid = last && !inPath && (last.c === d.c || last.s === d.s);
      if (valid) circle(ctx, d.x, d.y, this.dr * 1.35 + Math.sin(this.t * 6) * 2, "rgba(0,0,0,0.06)");
      shape(ctx, DD_SHAPES[d.s], d.x, d.y, this.dr, inPath ? DD_COLORS[d.c] : "#fff", DD_COLORS[d.c], 5);
      if (d.start && !this.path.length) {
        text(ctx, "START", d.x, d.y - this.dr - 14, { size: 13, color: "#222", weight: 800 });
        circle(ctx, d.x, d.y, this.dr * 1.5 + Math.sin(this.t * 5) * 3, null, "#222", 2);
      }
    }
    if (last) circle(ctx, last.x, last.y, 6, "#222");
  }
}

// =====================================================================================
// 13. DOT ESCAPE
// =====================================================================================
// # wall/floor  . air  S spawn  E exit  ^ spikes
// A, C timed bridges (click: solid for a few seconds)   B trapdoor (click: open/close)
const DE_LEVELS = [
  {
    dir: 1, count: 8, need: 5,
    map: [
      "####################",
      "#..................#",
      "#S.................#",
      "######AAA######..###",
      "######^^^######..###",
      "#..................#",
      "#..................#",
      "##BBB###############",
      "#..................#",
      "#..................#",
      "#..................#",
      "#..........E.......#",
      "####################",
      "####################",
    ],
  },
  {
    dir: -1, count: 9, need: 6,
    map: [
      "####################",
      "#..................#",
      "#.................S#",
      "###..AAA############",
      "###..^^^############",
      "#..................#",
      "#..................#",
      "###############BBB##",
      "#..................#",
      "#..................#",
      "#..................#",
      "#.E................#",
      "#####CCC############",
      "#####^^^############",
    ],
  },
];
const BRIDGE_TIME = 3.6;

export class DotEscape extends MiniGame {
  setup() {
    this.timeLimit = 120;
    this.lvl = 0;
    this.totalSaved = 0;
    this.loadLevel();
    this.progress = 0;
  }
  loadLevel() {
    const L = DE_LEVELS[this.lvl];
    this.map = L.map.map((r) => r.split(""));
    this.cols = this.map[0].length;
    this.rowsN = this.map.length;
    this.groups = { A: 0, B: false, C: 0 }; // A, C: seconds left on; B: open?
    this.walkers = [];
    this.spawned = 0;
    this.saved = 0;
    this.lost = 0;
    this.spawnT = 1.2;
    this.need = L.need;
    this.count = L.count;
    this.dir0 = L.dir;
    for (let r = 0; r < this.rowsN; r++) for (let c = 0; c < this.cols; c++) if (this.map[r][c] === "S") this.spawn = { c, r };
    this.banner(`Level ${this.lvl + 1}: save ${this.need} of ${this.count} dots`, "#ffe14d");
    this.layout();
  }
  layout() {
    if (!this.map) return;
    const bez = 18;
    this.ts = Math.floor(Math.min((this.w - bez * 2 - 8) / this.cols, (this.h - bez * 2 - 40) / this.rowsN));
    this.ox = Math.floor((this.w - this.ts * this.cols) / 2);
    this.oy = Math.floor((this.h - this.ts * this.rowsN) / 2) + 6;
  }
  tile(c, r) {
    if (r < 0 || r >= this.rowsN || c < 0 || c >= this.cols) return "#";
    return this.map[r][c];
  }
  solid(c, r) {
    const t = this.tile(c, r);
    if (t === "#") return true;
    if (t === "A" || t === "C") return this.groups[t] > 0;
    if (t === "B") return !this.groups.B;
    return false;
  }
  toggle(g) {
    if (g === "B") {
      this.groups.B = !this.groups.B;
      this.sfx(this.groups.B ? "whoosh" : "land");
    } else {
      this.groups[g] = BRIDGE_TIME;
      this.sfx("powerup", { pitch: 1.4 });
    }
    this.hit();
  }
  onDown(p) {
    const c = Math.floor((p.x - this.ox) / this.ts);
    const r = Math.floor((p.y - this.oy) / this.ts);
    // generous hit area: check the tile and its neighbours
    for (const [dc, dr] of [[0, 0], [0, -1], [0, 1], [-1, 0], [1, 0]]) {
      const t = this.tile(c + dc, r + dr);
      if (t === "A" || t === "B" || t === "C") return this.toggle(t);
    }
  }
  onKey(code) {
    if (code === "Digit1" || code === "KeyA") this.toggle("A");
    else if (code === "Digit2" || code === "KeyB") this.toggle("B");
    else if ((code === "Digit3" || code === "KeyC") && this.lvl === 1) this.toggle("C");
  }
  step(dt) {
    if (this.over) return;
    for (const g of ["A", "C"]) if (this.groups[g] > 0) this.groups[g] = Math.max(0, this.groups[g] - dt);
    this.spawnT -= dt;
    if (this.spawned < this.count && this.spawnT <= 0) {
      this.spawnT = 1.7 / Math.sqrt(this.level);
      this.spawned++;
      this.walkers.push({ x: this.spawn.c + 0.5, y: this.spawn.r + 1, dir: this.dir0, vy: 0, fallFrom: null, state: "walk", t: rand(0, 6) });
      this.sfx("pop", { pitch: 1.5 });
    }
    const speed = 2.3;
    for (const wk of this.walkers) {
      if (wk.state !== "walk") continue;
      wk.t += dt;
      // wk.y is the walker's feet: a whole number while standing on the tile row wk.y
      const c = Math.floor(wk.x);
      const under = Math.round(wk.y);
      const standing = wk.vy === 0 && Math.abs(wk.y - under) < 0.01 && this.solid(c, under);
      if (!standing) {
        if (wk.fallFrom === null) wk.fallFrom = wk.y;
        wk.vy = Math.min(14, wk.vy + 30 * dt);
        const ny = wk.y + wk.vy * dt;
        let landed = false;
        for (let L = Math.floor(wk.y) + 1; L <= Math.floor(ny); L++) {
          if (this.solid(c, L)) {
            wk.y = L;
            landed = true;
            break;
          }
        }
        if (landed) {
          wk.vy = 0;
          if (wk.y - wk.fallFrom > 7.5) this.kill(wk, "splat");
          wk.fallFrom = null;
        } else wk.y = ny;
      } else {
        const nx = wk.x + wk.dir * speed * dt;
        const front = Math.floor(nx + wk.dir * 0.3);
        if (this.solid(front, under - 1)) wk.dir *= -1;
        else wk.x = nx;
      }
      const here = this.tile(Math.floor(wk.x), Math.ceil(wk.y) - 1);
      if (here === "^") this.kill(wk, "spike");
      else if (here === "E") {
        wk.state = "saved";
        this.saved++;
        this.add(120, this.ox + wk.x * this.ts, this.oy + wk.y * this.ts - this.ts, "#4df0a0");
        this.sfx("coin");
        this.burst(this.ox + wk.x * this.ts, this.oy + (wk.y - 0.5) * this.ts, 12, ["#fff", "#4df0a0"], { speed: 160 });
      }
      if (wk.y > this.rowsN + 1) this.kill(wk, "fall");
    }
    const done = this.saved + this.lost;
    this.progress = (this.lvl + Math.min(1, this.saved / this.need)) / DE_LEVELS.length;
    this.status = `Saved ${this.saved}/${this.need} · Lost ${this.lost}`;
    if (this.count - this.lost < this.need) return this.fail("Too many dots got lost. They're still out there, buffering.");
    if (done >= this.count || (this.saved >= this.need && this.spawned >= this.count && this.walkers.every((w2) => w2.state !== "walk"))) {
      this.totalSaved += this.saved;
      this.lvl++;
      if (this.lvl >= DE_LEVELS.length) return this.win(`You guided ${this.totalSaved} dots to freedom.`);
      this.sfx("good");
      this.loadLevel();
    }
  }
  kill(wk, why) {
    if (wk.state !== "walk") return;
    wk.state = "dead";
    this.lost++;
    this.mistakes++;
    this.sfx(why === "spike" ? "hit" : "splat");
    this.burst(this.ox + wk.x * this.ts, this.oy + (wk.y - 0.5) * this.ts, 14, ["#fff", "#ff5a6b"], { speed: 180 });
    this.pop(this.ox + wk.x * this.ts, this.oy + (wk.y - 1) * this.ts, why === "spike" ? "Ouch!" : "Splat!", "#ff5a6b", 15);
  }
  draw(ctx) {
    const { w, h, ts, ox, oy } = this;
    vgrad(ctx, 0, 0, w, h, "#3a86ff", "#8338ec");
    // monitor bezel
    fillRR(ctx, ox - 18, oy - 18, ts * this.cols + 36, ts * this.rowsN + 36, 20, "#e9ecef", "#212529", 4);
    ctx.fillStyle = "#0b132b";
    ctx.fillRect(ox, oy, ts * this.cols, ts * this.rowsN);
    for (let r = 0; r < this.rowsN; r++)
      for (let c = 0; c < this.cols; c++) {
        const t = this.map[r][c];
        const x = ox + c * ts;
        const y = oy + r * ts;
        if (t === "#") {
          ctx.fillStyle = "#3a506b";
          ctx.fillRect(x, y, ts, ts);
          ctx.fillStyle = "#5bc0be";
          if (!this.solid(c, r - 1)) ctx.fillRect(x, y, ts, Math.max(2, ts * 0.15));
        } else if (t === "^") {
          ctx.fillStyle = "#ff5a6b";
          for (let k = 0; k < 3; k++) {
            ctx.beginPath();
            ctx.moveTo(x + (k * ts) / 3, y + ts);
            ctx.lineTo(x + ((k + 0.5) * ts) / 3, y + ts * 0.3);
            ctx.lineTo(x + ((k + 1) * ts) / 3, y + ts);
            ctx.fill();
          }
        } else if (t === "A" || t === "C" || t === "B") {
          const on = this.solid(c, r);
          const left = t === "B" ? 1 : this.groups[t] / BRIDGE_TIME;
          const blink = t !== "B" && on && this.groups[t] < 1 && Math.floor(this.t * 10) % 2;
          const col = t === "A" ? "#ffd60a" : t === "C" ? "#ff9f1c" : "#06d6a0";
          if (on && !blink) {
            ctx.fillStyle = col;
            ctx.fillRect(x + 1, y, ts - 2, ts * 0.5);
            if (t !== "B") {
              ctx.fillStyle = "rgba(0,0,0,0.35)";
              ctx.fillRect(x + 1, y + ts * 0.38, (ts - 2) * (1 - left), ts * 0.12);
            }
          } else {
            ctx.strokeStyle = col;
            ctx.setLineDash([4, 4]);
            ctx.lineWidth = 2;
            ctx.strokeRect(x + 2, y + 2, ts - 4, ts * 0.45);
            ctx.setLineDash([]);
          }
          if (c === 0 || this.map[r][c - 1] !== t) {
            const key = t === "A" ? "1" : t === "B" ? "2" : "3";
            fillRR(ctx, x - ts * 0.1, y - ts * 0.9, ts * 0.8, ts * 0.7, 5, col);
            text(ctx, key, x + ts * 0.3, y - ts * 0.55, { size: ts * 0.5, color: "#000" });
          }
        } else if (t === "E") {
          fillRR(ctx, x + ts * 0.1, y - ts * 0.6, ts * 0.8, ts * 1.6, 6, "#4df0a0", "#fff", 2);
          text(ctx, "EXIT", x + ts / 2, y - ts * 0.85, { size: ts * 0.38, color: "#4df0a0" });
        } else if (t === "S") {
          circle(ctx, x + ts / 2, y + ts / 2, ts * 0.4, null, "rgba(255,255,255,0.3)", 2);
        }
      }
    for (const wk of this.walkers) {
      if (wk.state !== "walk") continue;
      const x = ox + wk.x * ts;
      const y = oy + wk.y * ts - ts * 0.35 - Math.abs(Math.sin(wk.t * 10)) * ts * 0.12;
      circle(ctx, x, y, ts * 0.32, "#fff");
      circle(ctx, x + wk.dir * ts * 0.12, y - ts * 0.06, ts * 0.07, "#000");
    }
    scanlines(ctx, w, h, 0.06);
    text(ctx, this.touch ? "Tap a numbered block" : "Click a block, or press 1 / 2 / 3", w / 2, h - 12, { size: 12, color: "#fff" });
  }
}

// =====================================================================================
// 14. DOT DETECTIVE
// =====================================================================================
const CLUE = [
  { key: "ArrowUp", label: "↑", color: "#e9c46a", shape: "circle" },
  { key: "ArrowRight", label: "→", color: "#e76f51", shape: "square" },
  { key: "ArrowDown", label: "↓", color: "#2a9d8f", shape: "triangle" },
  { key: "ArrowLeft", label: "←", color: "#a8dadc", shape: "diamond" },
];

export class DotDetective extends MiniGame {
  setup() {
    this.lives = 3;
    this.maxLives = 3;
    this.round = 0;
    this.rounds = 7;
    this.seq = [];
    this.lit = -1;
    this.litT = 0;
    this.phase = "wait";
    this.phaseT = 1;
    this.rain = Array.from({ length: 70 }, () => ({ x: rand(0, 1), y: rand(0, 1), v: rand(0.6, 1.2) }));
    this.progress = 0;
  }
  layout() {
    const cx = this.w / 2;
    const cy = this.h * 0.55;
    const d = Math.min(this.w, this.h) * 0.24;
    this.r = Math.max(28, d * 0.42);
    this.pos = [
      { x: cx, y: cy - d },
      { x: cx + d, y: cy },
      { x: cx, y: cy + d },
      { x: cx - d, y: cy },
    ];
  }
  newCase() {
    this.round++;
    this.seq = [];
    for (let i = 0; i < 2 + this.round; i++) this.seq.push(randi(0, 3));
    this.playback();
  }
  playback() {
    this.phase = "show";
    this.showI = 0;
    this.showT = 0.6;
    this.lit = -1;
    this.entered = 0;
  }
  press(i) {
    if (this.phase !== "input") return;
    this.lit = i;
    this.litT = 0.25;
    this.sfx("beep", { pitch: [1, 1.25, 1.5, 0.84][i] });
    if (this.seq[this.entered] === i) {
      this.entered++;
      this.hit();
      this.add(20);
      if (this.entered === this.seq.length) {
        this.add(100 * this.round, this.w / 2, this.h * 0.2, "#e9c46a");
        this.sfx("good");
        this.progress = this.round / this.rounds;
        if (this.round >= this.rounds) return this.win("Case closed. The culprit was... the buffer. It's always the buffer.");
        this.phase = "wait";
        this.phaseT = 0.9;
      }
    } else {
      this.lives--;
      this.miss(this.pos[i].x, this.pos[i].y - this.r - 20, "Wrong clue!");
      this.shake(5);
      if (this.lives <= 0) return this.fail("The trail went cold. The dots got away with it.");
      this.phase = "wait";
      this.phaseT = 1.0;
      this.replay = true;
    }
  }
  onDown(p) {
    this.pos.forEach((q, i) => {
      if (dist(p.x, p.y, q.x, q.y) < this.r * 1.2) this.press(i);
    });
  }
  onKey(code) {
    const map = { ArrowUp: 0, KeyW: 0, ArrowRight: 1, KeyD: 1, ArrowDown: 2, KeyS: 2, ArrowLeft: 3, KeyA: 3, Digit1: 0, Digit2: 1, Digit3: 2, Digit4: 3 };
    if (code in map) this.press(map[code]);
  }
  step(dt) {
    for (const d of this.rain) {
      d.y += d.v * dt;
      d.x -= d.v * dt * 0.15;
      if (d.y > 1) {
        d.y = 0;
        d.x = rand(0, 1.2);
      }
    }
    this.litT -= dt;
    if (this.litT <= 0 && this.phase !== "show") this.lit = -1;
    if (this.over) return;
    if (this.phase === "wait") {
      this.phaseT -= dt;
      if (this.phaseT <= 0) {
        if (this.replay) {
          this.replay = false;
          this.playback();
        } else this.newCase();
      }
    } else if (this.phase === "show") {
      this.showT -= dt;
      if (this.showT <= 0) {
        if (this.lit >= 0) {
          this.lit = -1;
          this.showT = 0.16;
          this.showI++;
          if (this.showI >= this.seq.length) {
            this.phase = "input";
            this.entered = 0;
          }
        } else {
          this.lit = this.seq[this.showI];
          this.sfx("beep", { pitch: [1, 1.25, 1.5, 0.84][this.lit] });
          this.showT = Math.max(0.28, 0.55 - this.round * 0.03) / Math.sqrt(this.level);
        }
      }
    }
    this.status = `Case ${Math.max(1, this.round)}/${this.rounds}`;
  }
  draw(ctx) {
    const { w, h } = this;
    ctx.fillStyle = "#14110f";
    ctx.fillRect(0, 0, w, h);
    // desk lamp spotlight
    ctx.fillStyle = radial(ctx, w / 2, h * 0.55, Math.max(w, h) * 0.55, "rgba(233,196,106,0.22)", "rgba(0,0,0,0)");
    ctx.fillRect(0, 0, w, h);
    // window blinds shadow
    ctx.fillStyle = "rgba(0,0,0,0.25)";
    for (let i = 0; i < 10; i++) ctx.fillRect(0, h * 0.1 + i * h * 0.09, w, h * 0.03);
    ctx.strokeStyle = "rgba(180,200,220,0.25)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (const d of this.rain) {
      ctx.moveTo(d.x * w, d.y * h);
      ctx.lineTo(d.x * w - 4, d.y * h + 14);
    }
    ctx.stroke();
    text(ctx, `CASE #${String(this.round || 1).padStart(3, "0")}: THE MISSING MEGABYTE`, w / 2, 32, { size: Math.min(20, w / 26), color: "#e9d8a6", font: "serif", weight: 700 });
    const ptxt = this.phase === "show" ? "Watch the clues closely..." : this.phase === "input" ? `Your turn: ${this.entered}/${this.seq.length}` : "...";
    text(ctx, ptxt, w / 2, 62, { size: 16, color: "#a67c52", font: "serif", weight: 400 });
    this.pos.forEach((q, i) => {
      const cl = CLUE[i];
      const on = this.lit === i;
      if (on) circle(ctx, q.x, q.y, this.r * 1.6, radial(ctx, q.x, q.y, this.r * 1.6, cl.color, "rgba(0,0,0,0)"));
      shape(ctx, cl.shape, q.x, q.y, this.r, on ? cl.color : "#2b2520", on ? "#fff" : cl.color, 4);
      text(ctx, cl.label, q.x, q.y + 2, { size: this.r * 0.6, color: on ? "#14110f" : cl.color });
    });
    // magnifying glass follows the lit clue
    const tgt = this.lit >= 0 ? this.pos[this.lit] : { x: w / 2, y: h * 0.55 };
    circle(ctx, tgt.x + 20, tgt.y + 20, this.r * 0.55, null, "rgba(233,216,166,0.6)", 4);
    line(ctx, tgt.x + 20 + this.r * 0.4, tgt.y + 20 + this.r * 0.4, tgt.x + 20 + this.r, tgt.y + 20 + this.r, "rgba(233,216,166,0.6)", 7);
    // sepia grain
    ctx.fillStyle = "rgba(166,124,82,0.06)";
    for (let i = 0; i < 40; i++) ctx.fillRect(rand(0, w), rand(0, h), 2, 2);
  }
}

// =====================================================================================
// 15. DOT STORM
// =====================================================================================
const STORM = [
  { color: "#00f0ff", shape: "circle", name: "CYAN CIRCLES" },
  { color: "#ffe600", shape: "square", name: "YELLOW SQUARES" },
  { color: "#b26bff", shape: "triangle", name: "PURPLE TRIANGLES" },
  { color: "#4dff88", shape: "diamond", name: "GREEN DIAMONDS" },
];

export class DotStorm extends MiniGame {
  setup() {
    this.timeLimit = 70;
    this.lives = 3;
    this.maxLives = 3;
    this.fill = 0;
    this.dots = [];
    this.spawnT = 0;
    this.targetI = randi(0, 3);
    this.swapT = 8;
    this.px = null;
    this.vx = 0;
    this.progress = 0;
  }
  layout() {
    this.pw = clamp(this.w * 0.16, 70, 150);
    this.py = this.h - 46;
    if (this.px === null) this.px = this.w / 2;
  }
  onMove(p) {
    if (p.pointerType === "mouse" || p.down) this.targetX = p.x;
  }
  onDown(p) {
    this.targetX = p.x;
  }
  step(dt) {
    if (this.over) return;
    const a = this.axis().x;
    if (a) {
      this.vx = lerp(this.vx, a * this.w * 0.9, dt * 10);
      this.px += this.vx * dt;
      this.targetX = null;
    } else if (this.targetX != null) this.px = lerp(this.px, this.targetX, Math.min(1, dt * 18));
    this.px = clamp(this.px, this.pw / 2, this.w - this.pw / 2);
    this.swapT -= dt;
    if (this.swapT <= 0) {
      this.swapT = rand(6, 9);
      let n;
      do n = randi(0, 3);
      while (n === this.targetI);
      this.targetI = n;
      this.banner(`NOW CATCH: ${STORM[n].name}`, STORM[n].color);
      this.sfx("warn");
    }
    this.spawnT -= dt;
    if (this.spawnT <= 0) {
      this.spawnT = Math.max(0.12, 0.42 - this.t * 0.004) / this.level;
      const bad = chance(0.22 + this.t * 0.002);
      const k = chance(0.4) ? this.targetI : randi(0, 3);
      this.dots.push({ x: rand(14, this.w - 14), y: -20, vy: this.lv(rand(140, 260), 0.15) * (1 + this.t / 90), k, bad, r: bad ? 12 : 10, rot: rand(0, TAU), tr: [] });
    }
    for (const d of this.dots) {
      d.y += d.vy * dt;
      d.rot += dt * 4;
      d.tr.push(d.x, d.y);
      if (d.tr.length > 12) d.tr.splice(0, 2);
      if (d.y > this.py - 10 && d.y < this.py + 14 && Math.abs(d.x - this.px) < this.pw / 2 + d.r) {
        d.dead = true;
        if (d.bad) {
          this.lives--;
          this.mistakes++;
          this.sfx("explode");
          this.shake(9);
          this.pop(d.x, this.py - 30, "CORRUPTED!", "#ff3b6b");
          this.burst(d.x, this.py, 20, ["#ff3b6b", "#fff"], { speed: 280 });
          if (this.lives <= 0) return this.fail("The storm corrupted your catcher.");
        } else if (d.k === this.targetI) {
          this.fill += 0.04;
          this.hit();
          this.add(25, d.x, this.py - 26, STORM[d.k].color);
          this.sfx("coin", { pitch: 1 + this.fill * 0.5 });
          this.burst(d.x, this.py, 8, [STORM[d.k].color, "#fff"], { speed: 180 });
        } else {
          this.fill = Math.max(0, this.fill - 0.02);
          this.miss(d.x, this.py - 26, "Wrong dot");
        }
      }
      if (d.y > this.h + 20) d.dead = true;
    }
    this.dots = this.dots.filter((d) => !d.dead);
    this.progress = this.fill;
    this.status = STORM[this.targetI].name;
    if (this.fill >= 1) {
      this.progress = 1;
      this.win("You caught the storm. It's in a bucket now.");
    }
  }
  draw(ctx) {
    const { w, h } = this;
    vgrad(ctx, 0, 0, w, h, "#0a0014", "#2a0040");
    // synth sun + grid floor
    const sunY = h * 0.42;
    for (let i = 0; i < 10; i++) {
      ctx.fillStyle = i % 2 ? "rgba(255,0,170,0.06)" : "rgba(255,120,0,0.06)";
      ctx.fillRect(0, sunY - 60 + i * 12, w, 6);
    }
    ctx.strokeStyle = "rgba(255,0,170,0.25)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = -10; i <= 10; i++) {
      ctx.moveTo(w / 2 + i * 20, h * 0.6);
      ctx.lineTo(w / 2 + i * w * 0.15, h);
    }
    for (let k = 0; k < 8; k++) {
      const z = ((k + (this.t * 0.6) % 1) / 8) ** 2;
      ctx.moveTo(0, h * 0.6 + (h * 0.4) * z);
      ctx.lineTo(w, h * 0.6 + (h * 0.4) * z);
    }
    ctx.stroke();
    for (const d of this.dots) {
      const col = d.bad ? "#ff3b6b" : STORM[d.k].color;
      ctx.globalAlpha = 0.35;
      for (let i = 0; i < d.tr.length; i += 2) circle(ctx, d.tr[i], d.tr[i + 1], d.r * (i / d.tr.length) * 0.8, col);
      ctx.globalAlpha = 1;
      ctx.shadowColor = col;
      ctx.shadowBlur = 12;
      if (d.bad) {
        ctx.save();
        ctx.translate(d.x, d.y);
        ctx.rotate(d.rot);
        star(ctx, 0, 0, d.r * 1.3, 8, 0.45);
        ctx.fillStyle = col;
        ctx.fill();
        ctx.restore();
        text(ctx, "✕", d.x, d.y, { size: 12, color: "#fff", font: "sora" });
      } else shape(ctx, STORM[d.k].shape, d.x, d.y, d.r, col);
      ctx.shadowBlur = 0;
    }
    // catcher
    const T = STORM[this.targetI];
    fillRR(ctx, this.px - this.pw / 2, this.py, this.pw, 16, 8, T.color);
    fillRR(ctx, this.px - this.pw / 2, this.py, this.pw, 16, 8, null, "#fff", 2);
    shape(ctx, T.shape, this.px, this.py + 26, 8, T.color, "#fff", 2);
    text(ctx, `CATCH ${T.name}`, w / 2, 24, { size: Math.min(20, w / 22), color: T.color, shadow: T.color });
  }
}
