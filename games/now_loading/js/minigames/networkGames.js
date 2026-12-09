/*
 * Category F: Network games (26-30).
 *  26 WIFI WARRIOR     carry your fading signal to the router, grab repeaters, dodge interference
 *  27 PING PONG        retro pong against the server, first to 7
 *  28 SERVER OVERLOAD  route each request to the server with the matching symbol
 *  29 PACKET RACER     pseudo-3D synthwave road race through the network
 *  30 ROUTER RESET     enter arrow combos and push the reset button on the beat
 */
import { MiniGame } from "../miniGame.js";
import {
  TAU, clamp, lerp, rand, randi, pick, chance, shuffle, dist, text, fillRR, rr, circle, poly, star, line, shape, SHAPES,
  vgrad, grid, radial, hsl, face, progressBar, inRect, scanlines, wifi, spinner, ringSpinner, pixelText, fileIcon,
} from "../draw.js";

// =====================================================================================
// 26. WIFI WARRIOR
// =====================================================================================
export class WifiWarrior extends MiniGame {
  setup() {
    this.timeLimit = 100;
    this.room = 0;
    this.rooms = 3;
    this.signal = 100;
    this.progress = 0;
    this.inv = 0;
    this.build();
  }
  build() {
    // world units: 1000 x 700, fitted to the screen in layout()
    const port = this.h > this.w;
    this.WW = port ? 700 : 1000;
    this.WH = port ? 1000 : 700;
    this.pos = port ? { x: 350, y: 920 } : { x: 70, y: 350 };
    this.router = port ? { x: rand(150, 550), y: 80 } : { x: 930, y: rand(150, 550) };
    this.vel = { x: 0, y: 0 };
    this.walls = [];
    const n = 3 + this.room;
    for (let i = 0; i < n; i++) {
      const k = (i + 1) / (n + 1);
      if (port) {
        const gap = rand(120, 560);
        const y = 920 - k * 840;
        this.walls.push({ x: 0, y: y - 10, w: gap - 75, h: 20 }, { x: gap + 75, y: y - 10, w: 700 - gap - 75, h: 20 });
      } else {
        const gap = rand(120, 580);
        const x = 70 + k * 860;
        this.walls.push({ x: x - 10, y: 0, w: 20, h: gap - 75 }, { x: x - 10, y: gap + 75, w: 20, h: 700 - gap - 75 });
      }
    }
    this.reps = [];
    for (let i = 0; i < 3 + this.room; i++) {
      const k = (i + 0.5) / (3 + this.room);
      this.reps.push(port ? { x: rand(80, 620), y: 920 - k * 840, got: false } : { x: 70 + k * 860, y: rand(80, 620), got: false });
    }
    this.noise = [];
    const kinds = ["microwave", "baby", "neighbor", "microwave"];
    for (let i = 0; i < 2 + this.room * 2; i++) {
      const k = (i + 0.7) / (2 + this.room * 2);
      const base = port ? { x: rand(80, 620), y: 880 - k * 760 } : { x: 120 + k * 760, y: rand(80, 620) };
      this.noise.push({ ...base, bx: base.x, by: base.y, r: rand(55, 85), kind: kinds[i % 4], ph: rand(0, TAU), amp: rand(60, 160) * (i % 2 ? 1 : 0) });
    }
    this.layout();
    this.banner(`Room ${this.room + 1} of ${this.rooms}`, "#48cae4");
  }
  layout() {
    if (!this.WW) return;
    this.s = Math.min(this.w / this.WW, this.h / this.WH);
    this.ox = (this.w - this.WW * this.s) / 2;
    this.oy = (this.h - this.WH * this.s) / 2;
  }
  toWorld(p) {
    return { x: (p.x - this.ox) / this.s, y: (p.y - this.oy) / this.s };
  }
  step(dt) {
    if (this.over) return;
    let { x: ax, y: ay } = this.axis();
    const ptr = this.input.pointer;
    if (!ax && !ay && ptr.down && this.input.lastType === "mouse") {
      const t = this.toWorld(ptr);
      const d = dist(this.pos.x, this.pos.y, t.x, t.y);
      if (d > 8) {
        ax = (t.x - this.pos.x) / d;
        ay = (t.y - this.pos.y) / d;
      }
    }
    const sp = 260;
    this.vel.x = lerp(this.vel.x, ax * sp, Math.min(1, dt * 9));
    this.vel.y = lerp(this.vel.y, ay * sp, Math.min(1, dt * 9));
    const r = 16;
    const tryMove = (dx, dy) => {
      const nx = clamp(this.pos.x + dx, r, this.WW - r);
      const ny = clamp(this.pos.y + dy, r, this.WH - r);
      for (const wl of this.walls) if (nx + r > wl.x && nx - r < wl.x + wl.w && ny + r > wl.y && ny - r < wl.y + wl.h) return false;
      this.pos.x = nx;
      this.pos.y = ny;
      return true;
    };
    if (!tryMove(this.vel.x * dt, 0)) this.vel.x = 0;
    if (!tryMove(0, this.vel.y * dt)) this.vel.y = 0;
    // interference moves around
    for (const n of this.noise) {
      n.ph += dt * 1.3;
      if (this.WW > this.WH) n.y = n.by + Math.sin(n.ph) * n.amp;
      else n.x = n.bx + Math.sin(n.ph) * n.amp;
    }
    // signal decays, faster inside interference
    let drain = this.lv(5.5, 0.2);
    this.inv -= dt;
    for (const n of this.noise) {
      if (dist(n.x, n.y, this.pos.x, this.pos.y) < n.r + r) {
        drain += 40;
        if (this.inv <= 0) {
          this.inv = 0.6;
          this.sfx("buzz", { vol: 0.4 });
          this.shake(3);
          this.mistakes++;
        }
      }
    }
    this.signal -= drain * dt;
    for (const p of this.reps) {
      if (!p.got && dist(p.x, p.y, this.pos.x, this.pos.y) < 34) {
        p.got = true;
        this.signal = Math.min(100, this.signal + 35);
        this.add(50, this.ox + p.x * this.s, this.oy + p.y * this.s, "#48cae4");
        this.sfx("powerup");
      }
    }
    this.status = `Signal ${Math.max(0, Math.round(this.signal))}%`;
    this.intensity(1 - this.signal / 100);
    const toRouter = dist(this.pos.x, this.pos.y, this.router.x, this.router.y);
    const total = this.WW > this.WH ? 860 : 840;
    this.progress = (this.room + clamp(1 - toRouter / total, 0, 1)) / this.rooms;
    if (toRouter < 46) {
      this.add(200 + Math.round(this.signal * 3), this.w / 2, this.h / 2, "#4df0a0");
      this.sfx("good");
      this.room++;
      this.progress = this.room / this.rooms;
      if (this.room >= this.rooms) return this.win("Connected! Full bars. You are the router whisperer.");
      this.signal = Math.min(100, this.signal + 40);
      this.build();
      return;
    }
    if (this.signal <= 0) {
      this.signal = 0;
      this.fail("No signal. You are now offline. Forever. (Or until you press replay.)");
    }
  }
  draw(ctx) {
    const { w, h, s, ox, oy } = this;
    vgrad(ctx, 0, 0, w, h, "#03045e", "#023e8a");
    ctx.save();
    ctx.translate(ox, oy);
    ctx.scale(s, s);
    fillRR(ctx, 0, 0, this.WW, this.WH, 16, "rgba(0,0,0,0.25)", "rgba(72,202,228,0.4)", 3);
    grid(ctx, this.WW, this.WH, 50, "rgba(72,202,228,0.07)");
    // router signal rings
    for (let i = 0; i < 3; i++) {
      const k = ((this.t * 0.6 + i / 3) % 1);
      circle(ctx, this.router.x, this.router.y, 40 + k * 260, null, `rgba(72,202,228,${0.35 * (1 - k)})`, 3);
    }
    for (const wl of this.walls) {
      fillRR(ctx, wl.x, wl.y, wl.w, wl.h, 4, "#6c757d", "#343a40", 2);
      ctx.fillStyle = "rgba(0,0,0,0.25)";
      for (let i = 0; i < Math.max(wl.w, wl.h); i += 24) {
        if (wl.w > wl.h) ctx.fillRect(wl.x + i, wl.y, 2, wl.h);
        else ctx.fillRect(wl.x, wl.y + i, wl.w, 2);
      }
    }
    for (const n of this.noise) {
      ctx.fillStyle = `rgba(255,0,84,${0.12 + Math.sin(this.t * 8 + n.ph) * 0.05})`;
      ctx.beginPath();
      ctx.arc(n.x, n.y, n.r, 0, TAU);
      ctx.fill();
      for (let i = 0; i < 6; i++) {
        ctx.strokeStyle = "rgba(255,0,84,0.6)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        const a = rand(0, TAU);
        const rr2 = rand(10, n.r);
        ctx.moveTo(n.x + Math.cos(a) * rr2, n.y + Math.sin(a) * rr2);
        ctx.lineTo(n.x + Math.cos(a) * rr2 + rand(-12, 12), n.y + Math.sin(a) * rr2 + rand(-12, 12));
        ctx.stroke();
      }
      const icon = { microwave: "📟", baby: "👶", neighbor: "📡" }[n.kind];
      if (n.kind === "microwave") {
        fillRR(ctx, n.x - 24, n.y - 16, 48, 32, 4, "#dee2e6", "#495057", 2);
        fillRR(ctx, n.x - 18, n.y - 10, 26, 20, 2, "#212529");
        circle(ctx, n.x + 15, n.y - 4, 3, "#495057");
        circle(ctx, n.x + 15, n.y + 6, 3, "#495057");
      } else text(ctx, icon, n.x, n.y, { size: 30, font: "sora" });
    }
    for (const p of this.reps) {
      if (p.got) continue;
      const b = Math.sin(this.t * 4 + p.x) * 3;
      circle(ctx, p.x, p.y + b, 20, "rgba(72,202,228,0.25)", "#48cae4", 2);
      wifi(ctx, p.x, p.y + 8 + b, 26, 3, "#caf0f8", "rgba(255,255,255,0.2)");
    }
    // router
    fillRR(ctx, this.router.x - 34, this.router.y - 14, 68, 30, 6, "#212529", "#48cae4", 3);
    line(ctx, this.router.x - 22, this.router.y - 14, this.router.x - 28, this.router.y - 40, "#adb5bd", 4);
    line(ctx, this.router.x + 22, this.router.y - 14, this.router.x + 28, this.router.y - 40, "#adb5bd", 4);
    for (let i = 0; i < 4; i++) circle(ctx, this.router.x - 18 + i * 12, this.router.y + 2, 3, Math.floor(this.t * 4 + i) % 3 ? "#4df0a0" : "#1b4332");
    // player phone
    const { x, y } = this.pos;
    const flick = this.inv > 0 && Math.floor(this.t * 20) % 2;
    ctx.globalAlpha = flick ? 0.4 : 1;
    fillRR(ctx, x - 13, y - 22, 26, 44, 5, "#111", "#48cae4", 2);
    fillRR(ctx, x - 10, y - 18, 20, 32, 2, "#caf0f8");
    const bars = this.signal > 66 ? 3 : this.signal > 33 ? 2 : this.signal > 8 ? 1 : 0;
    wifi(ctx, x, y + 6, 22, bars, bars < 2 ? "#ff006e" : "#0077b6", "rgba(0,0,0,0.15)");
    ctx.globalAlpha = 1;
    ctx.restore();
    // signal meter
    const mw = Math.min(280, w - 40);
    progressBar(ctx, (w - mw) / 2, 8, mw, 14, this.signal / 100, { fill: this.signal < 30 ? "#ff006e" : "#48cae4", track: "rgba(0,0,0,0.4)", stripes: true, t: this.t });
    text(ctx, `SIGNAL ${Math.max(0, Math.round(this.signal))}%`, w / 2, 15, { size: 10, color: "#fff", font: "mono" });
  }
}

// =====================================================================================
// 27. PING PONG
// =====================================================================================
export class PingPong extends MiniGame {
  setup() {
    this.me = 0;
    this.cpu = 0;
    this.target = 7;
    this.pp = 0.5; // player paddle position 0..1 along its edge
    this.cp = 0.5;
    this.serveT = 1;
    this.ball = null;
    this.trail = [];
    this.rally = 0;
    this.lastPtr = null;
    this.progress = 0;
  }
  layout() {
    this.vert = this.h > this.w * 1.1; // portrait: play top-to-bottom
    const L = this.vert ? this.h : this.w;
    const S = this.vert ? this.w : this.h;
    this.L = L - 40;
    this.S = S - 40;
    this.padLen = this.S * 0.2;
    this.padW = 12;
  }
  // map field coords (u along the long axis 0..L, v across 0..S) to the screen
  scr(u, v) {
    return this.vert ? { x: 20 + v, y: 20 + this.L - u } : { x: 20 + u, y: 20 + v };
  }
  serve(dir) {
    const sp = this.lv(360, 0.12) * (this.L / 760);
    const a = rand(-0.5, 0.5);
    this.ball = { u: this.L / 2, v: this.S / 2, du: Math.cos(a) * sp * dir, dv: Math.sin(a) * sp, sp };
    this.rally = 0;
    this.sfx("blip", { pitch: 0.7 });
  }
  onMove(p) {
    this.lastPtr = this.vert ? (p.x - 20) / this.S : (p.y - 20) / this.S;
  }
  onDown(p) {
    this.onMove(p);
  }
  step(dt) {
    if (this.over) return;
    const ax = this.axis();
    const k = this.vert ? ax.x : ax.y;
    if (k) {
      this.pp += k * dt * 1.6;
      this.lastPtr = null;
    } else if (this.lastPtr != null) this.pp = lerp(this.pp, this.lastPtr, Math.min(1, dt * 18));
    const half = this.padLen / this.S / 2;
    this.pp = clamp(this.pp, half, 1 - half);
    if (!this.ball) {
      this.serveT -= dt;
      if (this.serveT <= 0) this.serve(chance(0.5) ? 1 : -1);
      return;
    }
    const b = this.ball;
    // CPU follows the ball, with a reaction lag and a top speed
    const want = b.du > 0 ? b.v / this.S : 0.5;
    const cpuSpeed = this.lv(0.9, 0.15) + this.cpu * 0.02 - this.me * 0.03;
    this.cp += clamp(want - this.cp, -cpuSpeed * dt, cpuSpeed * dt);
    this.cp = clamp(this.cp, half, 1 - half);
    const prevU = b.u;
    b.u += b.du * dt;
    b.v += b.dv * dt;
    const br = 8;
    if (b.v < br) {
      b.v = br;
      b.dv = Math.abs(b.dv);
      this.sfx("tick");
    }
    if (b.v > this.S - br) {
      b.v = this.S - br;
      b.dv = -Math.abs(b.dv);
      this.sfx("tick");
    }
    this.trail.push({ u: b.u, v: b.v });
    if (this.trail.length > 10) this.trail.shift();
    const paddle = (pos, edgeU, dir) => {
      const center = pos * this.S;
      if (Math.abs(b.v - center) < this.padLen / 2 + br) {
        const off = (b.v - center) / (this.padLen / 2);
        b.sp = Math.min(b.sp * 1.06, 1100 * (this.L / 760));
        const a = off * 0.9;
        b.du = Math.cos(a) * b.sp * dir;
        b.dv = Math.sin(a) * b.sp;
        b.u = edgeU + dir * (br + 1);
        return true;
      }
      return false;
    };
    const myEdge = 24;
    const cpuEdge = this.L - 24;
    if (b.du < 0 && prevU >= myEdge && b.u < myEdge) {
      if (paddle(this.pp, myEdge, 1)) {
        this.rally++;
        this.hit();
        this.add(10 + this.rally * 2);
        this.sfx("blip", { pitch: 1 + Math.min(1, this.rally * 0.05) });
        const p = this.scr(b.u, b.v);
        this.burst(p.x, p.y, 6, ["#33ff33", "#fff"], { speed: 120 });
      }
    }
    if (b.du > 0 && prevU <= cpuEdge && b.u > cpuEdge) {
      if (paddle(this.cp, cpuEdge, -1)) this.sfx("blip", { pitch: 0.8 });
    }
    if (b.u < -10) {
      this.cpu++;
      this.attempts++;
      this.mistakes++;
      this.sfx("error");
      this.shake(4);
      this.pop(this.w / 2, this.h / 2, pick(["Packet dropped!", "Request timed out", "Ping: ∞ ms"]), "#ff5a6b");
      this.ball = null;
      this.serveT = 1;
      this.trail = [];
      if (this.cpu >= this.target) return this.fail(`The server won ${this.cpu}-${this.me}. It says "pong".`);
    } else if (b.u > this.L + 10) {
      this.me++;
      this.add(150);
      this.sfx("coin");
      const p = this.scr(this.L, b.v);
      this.burst(p.x, p.y, 16, ["#33ff33", "#adff2f"], { speed: 220 });
      this.ball = null;
      this.serveT = 1;
      this.trail = [];
      this.progress = this.me / this.target;
      if (this.me >= this.target) {
        this.add((this.target - this.cpu) * 100);
        return this.win(`You won ${this.me}-${this.cpu}. Latency: legendary.`);
      }
    }
    this.status = `${this.me} – ${this.cpu}`;
  }
  draw(ctx) {
    const { w, h } = this;
    ctx.fillStyle = "#001100";
    ctx.fillRect(0, 0, w, h);
    const g = "#33ff33";
    // field outline and center dashes
    const a = this.scr(0, 0);
    const b = this.scr(this.L, this.S);
    ctx.strokeStyle = "rgba(51,255,51,0.35)";
    ctx.lineWidth = 2;
    ctx.strokeRect(Math.min(a.x, b.x), Math.min(a.y, b.y), Math.abs(b.x - a.x), Math.abs(b.y - a.y));
    ctx.setLineDash([10, 12]);
    const m1 = this.scr(this.L / 2, 0);
    const m2 = this.scr(this.L / 2, this.S);
    line(ctx, m1.x, m1.y, m2.x, m2.y, "rgba(51,255,51,0.5)", 3);
    ctx.setLineDash([]);
    // scores
    const sc = Math.min(w, h) / 90;
    const ps = this.scr(this.L * 0.25, this.S * 0.15);
    const cs = this.scr(this.L * 0.75, this.S * 0.15);
    pixelText(ctx, String(this.me), ps.x, ps.y, Math.max(3, sc), "rgba(51,255,51,0.6)");
    pixelText(ctx, String(this.cpu), cs.x, cs.y, Math.max(3, sc), "rgba(51,255,51,0.6)");
    const lb1 = this.scr(this.L * 0.25, this.S * 0.92);
    const lb2 = this.scr(this.L * 0.75, this.S * 0.92);
    text(ctx, "YOU", lb1.x, lb1.y, { size: 12, color: "rgba(51,255,51,0.6)", font: "mono" });
    text(ctx, "SERVER", lb2.x, lb2.y, { size: 12, color: "rgba(51,255,51,0.6)", font: "mono" });
    // paddles
    const pad = (pos, u) => {
      const c1 = this.scr(u - this.padW / 2, pos * this.S - this.padLen / 2);
      const c2 = this.scr(u + this.padW / 2, pos * this.S + this.padLen / 2);
      ctx.shadowColor = g;
      ctx.shadowBlur = 12;
      ctx.fillStyle = g;
      ctx.fillRect(Math.min(c1.x, c2.x), Math.min(c1.y, c2.y), Math.abs(c2.x - c1.x), Math.abs(c2.y - c1.y));
      ctx.shadowBlur = 0;
    };
    pad(this.pp, 18);
    pad(this.cp, this.L - 18);
    // ball (a little packet)
    this.trail.forEach((p, i) => {
      const q = this.scr(p.u, p.v);
      ctx.fillStyle = `rgba(51,255,51,${(i / this.trail.length) * 0.4})`;
      ctx.fillRect(q.x - 5, q.y - 5, 10, 10);
    });
    if (this.ball) {
      const q = this.scr(this.ball.u, this.ball.v);
      ctx.shadowColor = g;
      ctx.shadowBlur = 16;
      ctx.fillStyle = "#ccffcc";
      ctx.fillRect(q.x - 8, q.y - 8, 16, 16);
      ctx.shadowBlur = 0;
    } else {
      text(ctx, "PING...", w / 2, h / 2 + (this.vert ? 0 : -40), { size: 22, color: g, font: "mono" });
    }
    scanlines(ctx, w, h, 0.25);
  }
}

// =====================================================================================
// 28. SERVER OVERLOAD
// =====================================================================================
const SRV = [
  { sym: "circle", color: "#e76f51" },
  { sym: "triangle", color: "#e9c46a" },
  { sym: "square", color: "#2a9d8f" },
  { sym: "star", color: "#8ecae6" },
];
export class ServerOverload extends MiniGame {
  setup() {
    this.timeLimit = 60;
    this.survival = true;
    this.queue = []; // requests waiting at the gateway
    this.load = [0, 0, 0, 0];
    this.spawnT = 0.5;
    this.flying = [];
    this.maxQ = 6;
    this.progress = 0;
  }
  layout() {
    const port = this.h > this.w;
    this.port = port;
    const sw = Math.min(150, (this.w - 50) / 4);
    const sh = Math.min(150, this.h * 0.26);
    this.srv = SRV.map((s, i) => ({ ...s, x: (this.w - (sw + 10) * 4 + 10) / 2 + i * (sw + 10), y: this.h - sh - 14, w: sw, h: sh }));
    this.gate = { x: this.w / 2, y: Math.max(70, this.h * 0.2) };
  }
  route(i) {
    const req = this.queue[0];
    if (!req) return;
    const s = this.srv[i];
    if (req.sym === s.sym) {
      this.queue.shift();
      this.hit();
      this.add(20 + Math.round(req.patience * 5), s.x + s.w / 2, s.y - 10, s.color);
      this.sfx("coin", { pitch: 0.9 + i * 0.1 });
      this.flying.push({ x: this.gate.x, y: this.gate.y, tx: s.x + s.w / 2, ty: s.y + 20, sym: req.sym, color: s.color, t: 0 });
      this.load[i] = Math.min(1, this.load[i] + 0.12);
    } else {
      this.miss(s.x + s.w / 2, s.y - 10, "404 Wrong server");
      this.load[i] = Math.min(1, this.load[i] + 0.25);
      this.shake(3);
      if (this.load[i] >= 1) this.fail("A server melted. Have you tried turning it off and on again?");
    }
  }
  onDown(p) {
    const i = this.srv.findIndex((s) => inRect(p, s));
    if (i >= 0) this.route(i);
  }
  onKey(code) {
    const m = /^Digit([1-4])$/.exec(code) || /^Numpad([1-4])$/.exec(code);
    if (m) this.route(+m[1] - 1);
  }
  step(dt) {
    if (this.over) return;
    this.spawnT -= dt;
    const rate = this.lv(Math.max(0.42, 1.1 - this.t * 0.012), -0.1);
    if (this.spawnT <= 0) {
      this.spawnT = rate * rand(0.7, 1.2);
      const s = pick(SRV);
      this.queue.push({ sym: s.sym, color: s.color, patience: 6, appear: 0 });
      this.sfx("tick", { vol: 0.4 });
    }
    for (const q of this.queue) q.appear = Math.min(1, q.appear + dt * 6);
    if (this.queue[0]) {
      this.queue[0].patience -= dt;
      if (this.queue[0].patience <= 0) {
        const s = this.srv.find((x) => x.sym === this.queue[0].sym);
        this.queue.shift();
        this.miss(this.gate.x, this.gate.y + 40, "Request timed out");
        const i = this.srv.indexOf(s);
        this.load[i] = Math.min(1, this.load[i] + 0.2);
      }
    }
    for (let i = 0; i < 4; i++) this.load[i] = Math.max(0, this.load[i] - dt * 0.05);
    for (const f of this.flying) f.t += dt * 3;
    this.flying = this.flying.filter((f) => f.t < 1);
    this.progress = this.t / 60;
    this.status = `Queue ${this.queue.length}/${this.maxQ}`;
    this.tempo(1 + (this.queue.length / this.maxQ) * 0.4);
    if (this.queue.length > this.maxQ) this.fail("Queue overflow! 503 Service Unavailable. Also, you.");
    if (this.load.some((l) => l >= 1)) this.fail("A server melted. Have you tried turning it off and on again?");
  }
  draw(ctx) {
    const { w, h } = this;
    vgrad(ctx, 0, 0, w, h, "#264653", "#1b3a4b");
    // conveyor from the top to the gate
    const g = this.gate;
    const sz = clamp(Math.min(w, h) * 0.06, 20, 34);
    ctx.fillStyle = "rgba(0,0,0,0.3)";
    ctx.fillRect(0, g.y - sz - 6, w, sz * 2 + 12);
    for (let x = (-this.t * 40) % 30; x < w; x += 30) {
      ctx.fillStyle = "rgba(255,255,255,0.05)";
      ctx.fillRect(x, g.y - sz - 6, 12, sz * 2 + 12);
    }
    // queue: the first request at the gate, the rest lined up to the right
    this.queue.forEach((q, i) => {
      const x = g.x + i * (sz * 2.3);
      const y = g.y;
      const s = 0.4 + q.appear * 0.6;
      if (i === 0) {
        circle(ctx, x, y, sz * 1.4, "rgba(255,255,255,0.1)", "#fff", 2);
        ctx.beginPath();
        ctx.arc(x, y, sz * 1.4, -Math.PI / 2, -Math.PI / 2 + (q.patience / 6) * TAU);
        ctx.strokeStyle = q.patience < 2 ? "#ff5a6b" : "#4df0a0";
        ctx.lineWidth = 4;
        ctx.stroke();
      }
      shape(ctx, q.sym, x, y, sz * s, q.color, "#fff", 2);
    });
    // overflow line
    const lx = g.x + this.maxQ * (sz * 2.3) + sz * 1.2;
    if (lx < w) {
      line(ctx, lx, g.y - sz - 6, lx, g.y + sz + 6, "#ff5a6b", 3);
      text(ctx, "OVERFLOW", lx, g.y + sz + 18, { size: 10, color: "#ff5a6b", font: "mono" });
    }
    text(ctx, "GATEWAY", g.x, g.y - sz - 18, { size: 12, color: "#e9c46a", font: "mono" });
    // servers
    this.srv.forEach((s, i) => {
      const hot = this.load[i];
      fillRR(ctx, s.x, s.y, s.w, s.h, 8, hsl(200 - hot * 200, 30 + hot * 50, 18 + hot * 10), s.color, 3);
      for (let k = 0; k < 4; k++) {
        const yy = s.y + 12 + k * (s.h * 0.14);
        fillRR(ctx, s.x + 8, yy, s.w - 16, s.h * 0.1, 3, "rgba(0,0,0,0.35)");
        circle(ctx, s.x + 16, yy + s.h * 0.05, 3, Math.floor(this.t * (5 + k + hot * 10)) % 2 ? s.color : "#333");
      }
      shape(ctx, s.sym, s.x + s.w / 2, s.y + s.h * 0.7, Math.min(s.w, s.h) * 0.15, s.color, "#fff", 2);
      progressBar(ctx, s.x + 8, s.y + s.h - 14, s.w - 16, 8, hot, { fill: hot > 0.7 ? "#ff5a6b" : "#f4a261", track: "rgba(0,0,0,0.4)" });
      text(ctx, String(i + 1), s.x + s.w - 14, s.y + 14, { size: 13, color: "#fff", font: "mono" });
      if (hot > 0.7) {
        ctx.globalAlpha = 0.5;
        for (let k = 0; k < 3; k++) circle(ctx, s.x + rand(0, s.w), s.y - rand(0, 20), rand(4, 10), "#999");
        ctx.globalAlpha = 1;
      }
    });
    for (const f of this.flying) {
      const x = lerp(f.x, f.tx, f.t);
      const y = lerp(f.y, f.ty, f.t) - Math.sin(f.t * Math.PI) * 60;
      shape(ctx, f.sym, x, y, sz * 0.6, f.color, "#fff", 2);
    }
  }
}

// =====================================================================================
// 29. PACKET RACER
// =====================================================================================
export class PacketRacer extends MiniGame {
  setup() {
    this.timeLimit = 75;
    this.lives = 3;
    this.maxLives = 3;
    this.pos = 0; // distance along the road
    this.goal = 24000;
    this.speed = 0;
    this.max = this.lv(620, 0.1);
    this.x = 0; // -1..1 across the road
    this.objs = [];
    this.spawnZ = 400;
    this.lag = 0;
    this.inv = 0;
    this.targetX = null;
    this.curve = 0;
    this.progress = 0;
  }
  onMove(p) {
    if (p.pointerType === "mouse" || p.down) this.targetX = clamp(((p.x / this.w) - 0.5) * 2.4, -1, 1);
  }
  onDown(p) {
    this.onMove({ ...p, down: true });
  }
  onUp() {
    if (this.touch) this.targetX = null;
  }
  step(dt) {
    if (this.over) return;
    const ax = this.axis().x;
    if (ax) {
      this.x += ax * dt * 1.8;
      this.targetX = null;
    } else if (this.targetX != null) this.x = lerp(this.x, this.targetX, Math.min(1, dt * 8));
    this.x = clamp(this.x, -1, 1);
    this.lag -= dt;
    this.inv -= dt;
    const target = this.lag > 0 ? this.max * 0.35 : this.max;
    this.speed = lerp(this.speed, target, Math.min(1, dt * 1.5));
    this.pos += this.speed * dt;
    this.curve = Math.sin(this.pos / 900) * 0.6 + Math.sin(this.pos / 370) * 0.25;
    // spawn obstacles ahead
    while (this.spawnZ < this.pos + 3000) {
      this.spawnZ += rand(140, 260) / Math.min(1.6, this.level);
      const r = Math.random();
      const type = r < 0.45 ? "data" : r < 0.8 ? "wall" : "lag";
      const lane = randi(-1, 1);
      this.objs.push({ z: this.spawnZ, x: lane * 0.62, type, hit: false });
      if (type === "wall" && chance(0.3)) this.objs.push({ z: this.spawnZ, x: pick([-1, 1].map((k) => k * 0.62).filter((v) => v !== lane * 0.62)), type: "wall", hit: false });
    }
    for (const o of this.objs) {
      const dz = o.z - this.pos;
      if (!o.hit && dz < 60 && dz > 40 && Math.abs(o.x - this.x) < 0.3) {
        o.hit = true;
        if (o.type === "data") {
          this.add(25);
          this.hit();
          this.sfx("coin", { pitch: 1 + rand(0, 0.3) });
        } else if (this.inv <= 0) {
          if (o.type === "wall") {
            this.lives--;
            this.mistakes++;
            this.inv = 1.2;
            this.speed *= 0.3;
            this.sfx("explode");
            this.shake(10);
            this.pop(this.w / 2, this.h * 0.6, "FIREWALL!", "#ff5a6b");
            if (this.lives <= 0) return this.fail("Blocked by the firewall. Your packet was dropped.");
          } else {
            this.lag = 2.2;
            this.sfx("glitch");
            this.pop(this.w / 2, this.h * 0.6, "LAG SPIKE", "#ffe14d");
          }
        }
      }
    }
    this.objs = this.objs.filter((o) => o.z > this.pos - 50);
    this.progress = clamp(this.pos / this.goal, 0, 1);
    this.status = `${Math.round(this.speed / 6)} Mbps`;
    this.add(this.speed * dt * 0.01);
    this.tempo(0.8 + (this.speed / this.max) * 0.4);
    if (this.pos >= this.goal) {
      this.add(this.lives * 150 + Math.round(this.timeLeft * 5));
      this.win("Packet delivered. Zero loss. Very fast. Much bandwidth.");
    }
  }
  draw(ctx) {
    const { w, h } = this;
    const hor = h * 0.42;
    // sky: synthwave sunset
    vgrad(ctx, 0, 0, w, hor, "#2b1055", "#d53369");
    const sunR = Math.min(w, h) * 0.18;
    ctx.save();
    ctx.beginPath();
    ctx.arc(w / 2 - this.curve * 60, hor, sunR, Math.PI, 0);
    const sg = ctx.createLinearGradient(0, hor - sunR, 0, hor);
    sg.addColorStop(0, "#ffe259");
    sg.addColorStop(1, "#ff6ec7");
    ctx.fillStyle = sg;
    ctx.fill();
    ctx.fillStyle = "#d53369";
    for (let i = 0; i < 5; i++) ctx.fillRect(0, hor - sunR * 0.1 - i * sunR * 0.17, w, 2 + i * 0.6);
    ctx.restore();
    // mountains
    ctx.fillStyle = "#1b0a3c";
    ctx.beginPath();
    ctx.moveTo(0, hor);
    for (let x = 0; x <= w; x += 20) ctx.lineTo(x, hor - 20 - Math.abs(Math.sin((x + this.curve * 200) * 0.013)) * 50 - Math.sin(x * 0.041) * 12);
    ctx.lineTo(w, hor);
    ctx.fill();
    ctx.fillStyle = "#0d0221";
    ctx.fillRect(0, hor, w, h - hor);
    // road, drawn from far to near with perspective: scale = NEAR / z
    const NEAR = 40;
    const proj = (z, x) => {
      const zz = Math.max(4, z);
      const sc = NEAR / zz;
      const bend = this.curve * w * 0.55 * Math.pow(1 - Math.min(1, sc), 2);
      return { x: w / 2 + x * w * 0.42 * sc + bend, y: hor + (h - hor) * sc, s: sc * 22 };
    };
    const segs = 70;
    let prev = null;
    for (let i = segs; i >= 0; i--) {
      const z = NEAR * Math.pow(75, i / segs);
      const L = proj(z, -1.1);
      const R = proj(z, 1.1);
      if (prev) {
        const stripe = Math.floor((this.pos + z) / 120) % 2;
        ctx.fillStyle = stripe ? "#1a0b33" : "#25103f";
        ctx.beginPath();
        ctx.moveTo(prev.L.x, prev.L.y);
        ctx.lineTo(prev.R.x, prev.R.y);
        ctx.lineTo(R.x, R.y);
        ctx.lineTo(L.x, L.y);
        ctx.fill();
        line(ctx, prev.L.x, prev.L.y, L.x, L.y, "#ff6ec7", Math.max(1, L.s * 0.18));
        line(ctx, prev.R.x, prev.R.y, R.x, R.y, "#ff6ec7", Math.max(1, R.s * 0.18));
        if (stripe) {
          for (const lx of [-0.37, 0.37]) {
            const p1 = proj(prev.z, lx);
            const p2 = proj(z, lx);
            line(ctx, p1.x, p1.y, p2.x, p2.y, "rgba(0,255,255,0.6)", Math.max(1, p2.s * 0.08));
          }
        }
      }
      prev = { L, R, z };
    }
    // objects (far to near)
    const vis = this.objs.filter((o) => o.z - this.pos > 6 && o.z - this.pos < 3000).sort((a, b) => b.z - a.z);
    for (const o of vis) {
      if (o.hit && o.type === "data") continue;
      const p = proj(o.z - this.pos, o.x);
      const s = clamp(p.s * 1.6, 1, 90);
      if (o.type === "data") {
        ctx.save();
        ctx.translate(p.x, p.y - s);
        ctx.rotate(this.t * 3);
        ctx.fillStyle = "#00f5d4";
        ctx.shadowColor = "#00f5d4";
        ctx.shadowBlur = 10;
        poly(ctx, 0, 0, s * 0.5, 4, 0);
        ctx.fill();
        ctx.restore();
      } else if (o.type === "wall") {
        fillRR(ctx, p.x - s * 1.2, p.y - s * 1.6, s * 2.4, s * 1.6, s * 0.1, "#ff3b3b", "#ffb3b3", Math.max(1, s * 0.06));
        ctx.fillStyle = "rgba(0,0,0,0.3)";
        for (let r = 0; r < 3; r++) ctx.fillRect(p.x - s * 1.2, p.y - s * 1.6 + r * s * 0.53, s * 2.4, Math.max(1, s * 0.05));
        if (s > 12) text(ctx, "🔥", p.x, p.y - s * 0.8, { size: s * 0.7, font: "sora" });
      } else {
        ctx.globalAlpha = 0.8;
        ringSpinner(ctx, p.x, p.y - s, s * 0.6, this.t, "#ffe14d", Math.max(2, s * 0.15));
        ctx.globalAlpha = 1;
      }
    }
    // player packet
    const pp = proj(50, this.x);
    const s = 34;
    const flick = this.inv > 0 && Math.floor(this.t * 16) % 2;
    if (!flick) {
      ctx.save();
      ctx.translate(pp.x, pp.y - 10);
      ctx.rotate((this.axis().x || 0) * 0.15);
      ctx.fillStyle = "#00f5d4";
      ctx.shadowColor = "#00f5d4";
      ctx.shadowBlur = 20;
      ctx.beginPath();
      ctx.moveTo(0, -s);
      ctx.lineTo(s * 0.9, s * 0.4);
      ctx.lineTo(0, s * 0.1);
      ctx.lineTo(-s * 0.9, s * 0.4);
      ctx.closePath();
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.restore();
      text(ctx, "PKT", pp.x, pp.y - 2, { size: 10, color: "#0d0221", font: "mono" });
    }
    if (this.lag > 0) {
      ctx.fillStyle = "rgba(255,225,77,0.08)";
      ctx.fillRect(0, 0, w, h);
      text(ctx, "BUFFERING...", w / 2, hor + 30, { size: 18, color: "#ffe14d", font: "mono" });
    }
    scanlines(ctx, w, h, 0.1);
  }
}

// =====================================================================================
// 30. ROUTER RESET
// =====================================================================================
const ARROWS = { up: "↑", down: "↓", left: "←", right: "→" };
const ARROW_KEYS = { ArrowUp: "up", KeyW: "up", ArrowDown: "down", KeyS: "down", ArrowLeft: "left", KeyA: "left", ArrowRight: "right", KeyD: "right" };

export class RouterReset extends MiniGame {
  setup() {
    this.timeLimit = 75;
    this.heat = 0.2;
    this.resets = 0;
    this.need = 6;
    this.newCombo();
    this.progress = 0;
    this.press = {};
  }
  newCombo() {
    const n = Math.min(7, 3 + Math.floor(this.resets * 0.7));
    this.combo = Array.from({ length: n }, () => pick(Object.keys(ARROWS)));
    this.idx = 0;
    this.phase = "combo"; // then "push"
    this.ringA = 0;
    this.ringSpeed = this.lv(2.4 + this.resets * 0.35, 0.15);
  }
  layout() {
    const port = this.h > this.w;
    const bs = clamp(Math.min(this.w, this.h) * 0.13, 48, 86);
    this.bs = bs;
    this.router = { x: this.w / 2, y: port ? this.h * 0.26 : this.h * 0.3, s: Math.min(this.w, this.h) * (port ? 0.2 : 0.17) };
    const cy = port ? this.h - bs * 1.9 : this.h - bs * 1.7;
    const cx = port ? this.w / 2 - bs * 1.1 : this.w / 2 - bs * 1.6;
    this.btn = {
      up: { x: cx - bs / 2, y: cy - bs * 1.05 - bs / 2, w: bs, h: bs },
      down: { x: cx - bs / 2, y: cy + bs * 1.05 - bs / 2, w: bs, h: bs },
      left: { x: cx - bs * 1.05 - bs / 2, y: cy - bs / 2, w: bs, h: bs },
      right: { x: cx + bs * 1.05 - bs / 2, y: cy - bs / 2, w: bs, h: bs },
      push: { x: port ? this.w / 2 + bs * 0.6 : this.w / 2 + bs * 1.2, y: cy - bs * 0.75, w: bs * 1.8, h: bs * 1.5 },
    };
  }
  input2(dir) {
    if (this.over) return;
    this.press[dir] = 0.15;
    if (dir === "push") return this.doPush();
    if (this.phase !== "combo") return this.sfx("error", { vol: 0.4 });
    if (this.combo[this.idx] === dir) {
      this.idx++;
      this.hit();
      this.sfx("beep", { pitch: 1 + this.idx * 0.08 });
      if (this.idx >= this.combo.length) {
        this.phase = "push";
        this.sfx("powerup");
        this.banner("NOW PUSH THE RESET BUTTON IN THE GREEN!", "#4df0a0");
      }
    } else {
      this.miss(this.router.x, this.router.y - this.router.s * 0.6, "Wrong button!");
      this.heat = Math.min(1, this.heat + 0.08);
      this.idx = 0;
      this.shake(3);
    }
  }
  doPush() {
    if (this.phase !== "push") {
      this.miss(this.router.x, this.router.y - this.router.s * 0.6, "Not yet!");
      this.heat = Math.min(1, this.heat + 0.05);
      return;
    }
    // the ring needs to be inside the green window at the top
    const a = ((this.ringA % TAU) + TAU) % TAU;
    const off = Math.min(a, TAU - a);
    if (off < 0.42) {
      const perfect = off < 0.14;
      this.resets++;
      this.hit();
      this.heat = Math.max(0, this.heat - (perfect ? 0.3 : 0.2));
      this.add(perfect ? 250 : 150, this.router.x, this.router.y - this.router.s * 0.6, perfect ? "#4df0a0" : "#ffbe0b");
      if (perfect) this.pop(this.router.x, this.router.y - this.router.s * 0.8, "PERFECT RESET", "#4df0a0");
      this.sfx(perfect ? "bigwin" : "good");
      this.burst(this.router.x, this.router.y, 24, ["#4df0a0", "#ffbe0b", "#fff"], { speed: 260 });
      this.progress = this.resets / this.need;
      if (this.resets >= this.need) return this.win("Router reset. Lights are green. The Wi-Fi gods are pleased.");
      this.newCombo();
    } else {
      this.miss(this.router.x, this.router.y - this.router.s * 0.6, "Bad timing");
      this.heat = Math.min(1, this.heat + 0.12);
      this.shake(5);
    }
  }
  onDown(p) {
    for (const [k, r] of Object.entries(this.btn)) if (inRect(p, r)) return this.input2(k);
  }
  onKey(code) {
    if (ARROW_KEYS[code]) this.input2(ARROW_KEYS[code]);
    else if (code === "Space" || code === "Enter") this.input2("push");
  }
  step(dt) {
    if (this.over) return;
    for (const k in this.press) this.press[k] -= dt;
    this.ringA += this.ringSpeed * dt;
    this.heat += dt * this.lv(0.022, 0.2);
    this.status = `Resets ${this.resets}/${this.need}`;
    this.intensity(this.heat);
    if (this.heat >= 1) this.fail("The router melted. The internet is now a puddle.");
  }
  draw(ctx) {
    const { w, h } = this;
    const hot = this.heat;
    vgrad(ctx, 0, 0, w, h, hsl(40 - hot * 40, 100, 62 - hot * 12), hsl(20 - hot * 20, 95, 50 - hot * 10));
    const R = this.router;
    // heat waves
    if (hot > 0.5) {
      ctx.globalAlpha = (hot - 0.5) * 1.2;
      for (let i = 0; i < 5; i++) {
        const x = R.x - R.s + i * R.s * 0.5;
        ctx.strokeStyle = "rgba(255,255,255,0.5)";
        ctx.lineWidth = 3;
        ctx.beginPath();
        for (let y = 0; y < 50; y += 5) ctx.lineTo(x + Math.sin(y * 0.2 + this.t * 8) * 6, R.y - R.s * 0.55 - y);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
    // router body (cartoon)
    const jit = hot > 0.75 ? rand(-2, 2) : 0;
    ctx.save();
    ctx.translate(R.x + jit, R.y);
    line(ctx, -R.s * 0.6, -R.s * 0.2, -R.s * 0.75, -R.s * 0.75, "#222", 8);
    line(ctx, R.s * 0.6, -R.s * 0.2, R.s * 0.75, -R.s * 0.75, "#222", 8);
    fillRR(ctx, -R.s, -R.s * 0.3, R.s * 2, R.s * 0.7, 16, hsl(0, 0, 18 + hot * 10), "#000", 4);
    for (let i = 0; i < 5; i++) {
      const lit = this.phase === "push" ? "#4df0a0" : i < Math.round((this.idx / this.combo.length) * 5) ? "#ffbe0b" : "#3a3a3a";
      circle(ctx, -R.s * 0.6 + i * R.s * 0.3, R.s * 0.18, R.s * 0.06, Math.floor(this.t * 6 + i) % 4 || this.phase !== "push" ? lit : "#fff");
    }
    face(ctx, 0, -R.s * 0.08, R.s * 0.22, hot > 0.7 ? "panic" : hot > 0.4 ? "sad" : "happy", "#fff");
    // the timing ring around the router (push phase)
    const rr2 = R.s * 1.15;
    ctx.lineWidth = 8;
    ctx.strokeStyle = "rgba(0,0,0,0.25)";
    ctx.beginPath();
    ctx.arc(0, 0, rr2, 0, TAU);
    ctx.stroke();
    ctx.strokeStyle = "#4df0a0";
    ctx.beginPath();
    ctx.arc(0, 0, rr2, -Math.PI / 2 - 0.42, -Math.PI / 2 + 0.42);
    ctx.stroke();
    ctx.strokeStyle = "#fff";
    ctx.beginPath();
    ctx.arc(0, 0, rr2, -Math.PI / 2 - 0.14, -Math.PI / 2 + 0.14);
    ctx.stroke();
    const a = this.ringA - Math.PI / 2;
    circle(ctx, Math.cos(a) * rr2, Math.sin(a) * rr2, 11, this.phase === "push" ? "#fb5607" : "rgba(0,0,0,0.35)", "#fff", 3);
    ctx.restore();
    // combo display
    const cs = clamp(Math.min(w, h) * 0.07, 26, 44);
    const total = this.combo.length * (cs + 6);
    const cy = R.y + R.s * 1.32;
    this.combo.forEach((d, i) => {
      const x = w / 2 - total / 2 + i * (cs + 6);
      const done = i < this.idx;
      fillRR(ctx, x, cy, cs, cs, 6, done ? "#4df0a0" : i === this.idx && this.phase === "combo" ? "#fff" : "rgba(255,255,255,0.5)", "#000", 2);
      text(ctx, ARROWS[d], x + cs / 2, cy + cs / 2 + 1, { size: cs * 0.6, color: "#000", font: "sora" });
    });
    // heat meter
    const mw = Math.min(260, w - 40);
    progressBar(ctx, (w - mw) / 2, 8, mw, 14, hot, { grad: ["#ffe14d", "#fb5607", "#d00000"], track: "rgba(0,0,0,0.3)" });
    text(ctx, "ROUTER TEMPERATURE", w / 2, 15, { size: 10, color: "#fff", font: "mono", stroke: "#000" });
    // buttons
    for (const [k, r] of Object.entries(this.btn)) {
      const pressed = (this.press[k] || 0) > 0;
      const isPush = k === "push";
      fillRR(ctx, r.x, r.y + (pressed ? 3 : 0), r.w, r.h, isPush ? r.h / 2 : 12, isPush ? (this.phase === "push" ? "#d00000" : "#7a1c1c") : "#fff", "#000", 3);
      text(ctx, isPush ? "PUSH" : ARROWS[k], r.x + r.w / 2, r.y + r.h / 2 + (pressed ? 3 : 0), { size: isPush ? r.h * 0.3 : r.h * 0.5, color: isPush ? "#fff" : "#000", font: isPush ? "ox" : "sora" });
    }
  }
}
