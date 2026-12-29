/*
 * How a character moves and collides: a standing cylinder with momentum, coyote time, a buffered jump
 * and a double jump. Used by the player and by the tests' robot player.
 */
import { clamp } from "./world.js";
export const MOVE = { run: 7.6, accel: 62, brake: 54, air: 30, up: 27, fall: 36, term: 27, jump: 11.2, double: 10.4, coyote: 0.12, buffer: 0.13, step: 0.42, dash: 17, dashTime: 0.2, hoverFall: 2.2, hoverTime: 1.1 };
// Highest jump and furthest gap, for level building: see tests/play_levels.mjs
export const REACH = { up1: MOVE.jump ** 2 / (2 * MOVE.up), up2: (MOVE.jump ** 2 + MOVE.double ** 2) / (2 * MOVE.up) };

export class Body {
  constructor(x, y, z) { Object.assign(this, { x, y, z, vx: 0, vy: 0, vz: 0, r: 0.38, h: 1.25, ground: null, air: 0, jumps: 0, buffer: 0, cut: false, cx: 0, cz: 0, yaw: 0, dash: 0, dashCool: 0, dashed: false, hover: 0, hovering: false, wind: 0, ev: [], landV: 0, squeeze: false, skill: { air: 0, dash: false, hover: false } }); }
  place(x, y, z) { this.x = x; this.y = y; this.z = z; this.vx = this.vy = this.vz = this.cx = this.cz = 0; this.ground = null; this.air = 0; this.jumps = 0; this.dash = 0; }
  // inp: mx and mz (wanted direction in the world, length 0 to 1), jump and dash (just pressed), hold (jump held)
  step(w, inp, dt) {
    const g = this.ground, M = MOVE; this.ev.length = 0;
    // 1. Ride whatever we stand on
    if (g && g.on) {
      let px = g.dx, pz = g.dz;
      if (g.da) { const c = Math.cos(g.da), s = Math.sin(g.da), rx = this.x - (g.x - g.dx), rz = this.z - (g.z - g.dz); px += rx * c + rz * s - rx; pz += rz * c - rx * s - rz; this.yaw += g.da; }
      if (g.flow) { px += (g.fx ?? g.s) * g.flow * dt; pz += (g.fz ?? g.c) * g.flow * dt; }
      this.x += px; this.z += pz; this.y += g.dy; const k = dt > 0 ? 1 / dt : 0; this.cx = clamp(px * k, -9, 9); this.cz = clamp(pz * k, -9, 9); this.lift = clamp(g.dy * k, 0, 5);
      if (g.m?.k === "crumble" && !(g.fall > 0)) { g.fall = 0.001; this.ev.push("shake"); }
    } else { const d = Math.exp(-1.1 * dt); this.cx *= d; this.cz *= d; this.lift = 0; }
    // 2. Timers
    if (g) { this.air = 0; this.jumps = 0; this.dashed = false; this.hover = M.hoverTime; } else this.air += dt;
    this.buffer = inp.jump ? M.buffer : Math.max(0, this.buffer - dt); this.dashCool = Math.max(0, this.dashCool - dt);
    // 3. Jump and dash
    if (this.buffer > 0 && this.dash <= 0) {
      if (g || (this.air < M.coyote && this.jumps === 0)) { this.vy = M.jump + (this.lift || 0) * 0.6; this.jumps = 1; this.buffer = 0; this.ground = null; this.air = M.coyote; this.cut = true; this.ev.push("jump"); }
      else if (inp.jump && this.jumps < 2) { this.vy = M.double; this.jumps = 2; this.buffer = 0; this.cut = true; this.ev.push("double"); }
    }
    if (inp.dash && this.skill.dash && this.dashCool <= 0 && !this.dashed) { const m = Math.hypot(inp.mx, inp.mz), a = m > 0.2 ? Math.atan2(inp.mx, inp.mz) : this.yaw; this.dash = M.dashTime; this.dashCool = 0.55; this.dashed = true; this.vx = Math.sin(a) * M.dash; this.vz = Math.cos(a) * M.dash; this.vy = 0; this.yaw = a; this.ev.push("dash"); }
    // 4. Speed
    const speed = M.run * (this.haste || 1), wx = inp.mx * speed, wz = inp.mz * speed, moving = inp.mx * inp.mx + inp.mz * inp.mz > 0.01;
    if (this.dash > 0) { this.dash -= dt; if (this.dash <= 0) { this.vx *= 0.5; this.vz *= 0.5; } }
    else {
      const slip = this.ground?.slip ? 0.16 : 1, rate = (this.ground ? (moving ? M.accel : M.brake) * slip : (moving ? M.air * (1 + this.skill.air * 0.35) : M.air * 0.55)) * dt, dx = wx - this.vx, dz = wz - this.vz, d = Math.hypot(dx, dz);
      if (d <= rate) { this.vx = wx; this.vz = wz; } else { this.vx += (dx / d) * rate; this.vz += (dz / d) * rate; }
      if (this.cut && !inp.hold && this.vy > 4.5) { this.vy = 4.5; this.cut = false; }
      if (this.vy <= 0) this.cut = false;
      this.hovering = this.skill.hover && !this.ground && inp.hold && this.vy < 0 && this.hover > 0 && this.jumps >= 2;
      this.vy -= (this.vy > 0 ? M.up : M.fall) * dt;
      if (this.hovering) { this.hover -= dt; this.vy = Math.max(this.vy, -M.hoverFall); }
      this.vy = Math.max(this.vy, -M.term);
    }
    // 5. Wind and streams
    this.wind = 0;
    for (const z of w.zones) {
      if (z.k !== "fan" || (z.sw && !w.switches[z.sw]?.on)) continue;
      const dx = this.x - z.x, dz = this.z - z.z;
      if (dx * dx + dz * dz < z.r * z.r && this.y > z.y - 0.5 && this.y < z.y + z.h) { const want = 9.5 * clamp((z.y + z.h - this.y) / 2.2, 0, 1); if (this.vy < want) this.vy = Math.min(want, this.vy + 85 * dt); this.wind = 1; this.jumps = Math.min(this.jumps, 1); this.dashed = false; }
    }
    if (moving && this.dash <= 0) { const want = Math.atan2(inp.mx, inp.mz); let d = want - this.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); this.yaw += clamp(d, -14 * dt, 14 * dt); }
    // 6. Move in small steps so nothing is passed through
    const mx = (this.vx + (this.ground ? 0 : this.cx)) * dt, my = this.vy * dt, mz = (this.vz + (this.ground ? 0 : this.cz)) * dt, n = Math.max(1, Math.ceil(Math.max(Math.hypot(mx, mz) / 0.2, Math.abs(my) / 0.3)));
    const was = this.ground; this.ground = null; this.squeeze = false;
    for (let i = 0; i < n; i++) this.shift(w, mx / n, my / n, mz / n, was);
    if (this.ground && !was) { this.ev.push("land"); }
    return this;
  }
  shift(w, mx, my, mz, was) {
    this.x += mx; this.z += mz;
    const list = w.near(this.x, this.z, this.r + 0.3), feet = this.y, stepUp = this.vy <= 0.01 && (was || this.ground) ? MOVE.step : 0.12;
    // Walls: push out sideways
    for (let pass = 0; pass < 2; pass++) for (const s of list) {
      if (s.pass) continue;
      const top = s.t === 2 ? this.w2(w, s) : s.y1;
      if (top === null || feet >= top - stepUp || feet + this.h <= s.y0 + 0.02) continue;
      const dx = this.x - s.x, dz = this.z - s.z; let px = 0, pz = 0;
      if (s.t === 1) { const d = Math.hypot(dx, dz) || 0.001, o = s.r + this.r - d; if (o <= 0) continue; px = (dx / d) * o; pz = (dz / d) * o; }
      else {
        const lx = dx * s.c - dz * s.s, lz = dx * s.s + dz * s.c, qx = clamp(lx, -s.hw, s.hw), qz = clamp(lz, -s.hd, s.hd); let ox = lx - qx, oz = lz - qz; const d = Math.hypot(ox, oz);
        if (d >= this.r) continue;
        if (d > 0.0001) { const k = (this.r - d) / d; ox *= k; oz *= k; } else { const a = s.hw - Math.abs(lx) + this.r, b = s.hd - Math.abs(lz) + this.r; if (a < b) { ox = Math.sign(lx || 1) * a; oz = 0; } else { ox = 0; oz = Math.sign(lz || 1) * b; } if (Math.min(a, b) > 0.7 && s.m) this.squeeze = true; }
        px = ox * s.c + oz * s.s; pz = -ox * s.s + oz * s.c;
      }
      this.x += px; this.z += pz; const l = Math.hypot(px, pz);
      if (l > 0.0001) { const nx = px / l, nz = pz / l, v = this.vx * nx + this.vz * nz; if (v < 0) { this.vx -= v * nx; this.vz -= v * nz; } const c = this.cx * nx + this.cz * nz; if (c < 0) { this.cx -= c * nx; this.cz -= c * nz; } }
    }
    // Floors and ceilings
    let floor = null, on = null, ceil = null; const next = feet + my, r = this.r * 0.72;
    for (const s of list) {
      const h = w.topAt(s, this.x, this.z, r); if (h === null) continue;
      const slack = s.t === 2 || was ? 0.32 : 0.02;
      if (this.vy <= 0.01 && h <= feet + stepUp + 0.02 + Math.max(0, s.dy) && h >= next - (was && this.vy <= 0 ? slack : 0) && (floor === null || h > floor)) { floor = h; on = s; }
      if (!s.pass && s.y0 >= feet + this.h - 0.15 && next + this.h > s.y0 && (ceil === null || s.y0 < ceil)) { ceil = s.y0; if (s.falling) this.squeeze = true; }
    }
    if (on) {
      this.y = floor; this.landV = -this.vy;
      if (on.spring && !this.noSpring) { this.vy = on.spring; this.jumps = 1; this.cut = false; this.dashed = false; this.hover = MOVE.hoverTime; this.ground = null; on.boing = 1; this.ev.push("spring"); return; }
      this.vy = 0; this.ground = on;
    } else { this.y = next; if (ceil !== null && this.vy > 0) { this.y = ceil - this.h - 0.001; this.vy = Math.min(this.vy, 0); this.cut = false; } }
  }
  w2(w, s) { return w.topAt(s, this.x, this.z, this.r); }
}
