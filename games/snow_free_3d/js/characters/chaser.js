// Bigfoot's mind: when he shows up, how he hunts the rider and when he gives up. It only knows places
// and speeds, so tests can run it without any graphics.
import { BIGFOOT, cruiseSpeed, difficulty } from '../core/config.js';
import { clamp, damp, lerp } from '../core/utils.js';
import { SECTION } from '../generation/course.js';

// hidden > roar > chase <> windup > lunge > stumble ... > tired > hidden, or caught
export class Chaser {
  constructor(course, random = Math.random, emit = () => {}) { this.course = course; this.rand = random; this.emit = emit; this.reset(); }
  between([a, b]) { return a + (b - a) * this.rand(); }
  reset() { this.state = 'hidden'; this.nextAt = this.between(BIGFOOT.firstAt); this.x = 0; this.s = 0; this.v = 0; this.time = 0; this.left = 0; this.lunge = 0; this.face = 0; this.seen = 0; this.gap = 99; this.anger = 0; this.passed = false; }
  get active() { return this.state !== 'hidden'; } get hunting() { return ['roar', 'chase', 'windup', 'lunge', 'stumble'].includes(this.state); }
  go(state) { this.state = state; this.time = 0; }

  appear(ride) {
    const c = this.course, side = this.rand() < 0.5 ? -1 : 1, s = ride.s + clamp(ride.speed * 2.1, 26, 66); this.side = side; this.s = s; const line = c.safeLine(s), edge = c.params(s).width / 2 - 4; this.x = clamp(ride.x + side * 11, c.center(s) - edge, c.center(s) + edge); if (Math.abs(this.x - line) < 6) this.x = line + side * 7;
    this.passed = false; this.v = 0; this.face = 0; this.left = this.between(BIGFOOT.seconds); this.lunge = 2.6; this.seen++; this.go('roar'); this.emit('appear', { side });
  }
  update(dt, ride) {
    this.time += dt; const c = this.course, d = difficulty(ride.s), cruise = cruiseSpeed(ride.distance), gap = ride.s - this.s, dx = ride.x - this.x; this.gap = gap; this.dist = Math.hypot(gap, dx);
    if (this.state === 'hidden') { if (ride.distance > this.nextAt && ride.state === 'ride' && ride.time > 10) this.appear(ride); return; }
    if (this.hunting) { this.left -= dt; if (ride.state === 'caught') { this.go('caught'); return; } }
    const hunt = () => { // speed and side while running after the rider
      // he works his way up to a few metres behind, and a fast or boosting rider gets away from him
      const most = lerp(BIGFOOT.speed, BIGFOOT.speedHard, d) * cruise + clamp((gap - 24) * 0.30, 0, 6), want = ride.speed + clamp((gap - BIGFOOT.hangAt) * 0.4, -2, BIGFOOT.closeIn); return ride.speed < cruise * 0.6 ? Math.max(want, ride.speed + 4) : Math.min(want, most);
    };
    if (this.state === 'roar') { this.face = Math.atan2(dx, -gap); if (gap > -5 && this.time > 0.7) { this.v = ride.speed * 0.45; this.go('chase'); this.emit('chase', {}); } if (this.time > 5) this.go('chase'); }
    else if (this.state === 'chase') {
      if (this.passed && gap < -2) { this.passed = false; this.time = 0; } // he overshot, so the rider passes him again
      if (!this.passed) { this.v = damp(this.v, ride.speed * 0.62, 3, dt); this._run(dt, Math.abs(dx) < 4.5 ? this.x - (Math.sign(dx) || 1) * 4 : this.x, 6); this.passed = gap > 9 || (this.time > 6 && gap > 0); return; } // first the rider gets past him
      this.v = damp(this.v, hunt(), 1.6, dt); this._run(dt, ride.x, 9 + d * 3); this.lunge -= dt; const near = gap < BIGFOOT.closeAt; if (near !== this.near) { this.near = near; if (near) this.emit('close', {}); }
      if (this.lunge <= 0 && gap < BIGFOOT.lungeAt && gap > 0 && ride.state === 'ride') { this.go('windup'); this.emit('windup', {}); } if (this.left <= 0 || gap > BIGFOOT.giveUpAt) { this.go('tired'); this.emit('escaped', {}); } if (ride.state === 'crash' || ride.speed < cruise * 0.45) this._catch(ride, 1.9);
    } else if (this.state === 'windup') { this.v = damp(this.v, ride.speed, 5, dt); this._run(dt, ride.x, 5); if (this.time > 0.6) { this.aim = ride.x + ride.vx * 0.22; this.go('lunge'); this.emit('lunge', {}); } }
    else if (this.state === 'lunge') { this.v = damp(this.v, ride.speed + 12, 9, dt); this._run(dt, this.aim, 7); this._catch(ride, BIGFOOT.catchAt); if (this.time > 0.85 && this.state === 'lunge') { this.go('stumble'); this.emit('missed', {}); } }
    else if (this.state === 'stumble') { this.v = damp(this.v, cruise * 0.45, 4, dt); this._run(dt, this.x, 0); if (this.time > 1.15) { this.lunge = this.between(BIGFOOT.lungeEvery) * lerp(1.25, 0.9, d); this.go('chase'); } }
    else if (this.state === 'tired') { this.v = damp(this.v, 0, 1.8, dt); this._run(dt, this.x, 0); if (gap > 90 || this.time > 9) { this.go('hidden'); this.nextAt = ride.distance + this.between(BIGFOOT.again) * lerp(1, 0.72, d); this.emit('gone', {}); } }
    else if (this.state === 'caught') { this.v = damp(this.v, 0, 5, dt); this.s += this.v * dt; }
  }
  _catch(ride, reach) { const high = ride.y - this.course.surface(ride.x, ride.s) > 1.9; if (this.dist < reach && this.passed && !high && !ride.dead && ride.state !== 'caught') { this.go('caught'); this.emit('caught', {}); ride.caught(); } }
  _run(dt, toX, side) {
    const c = this.course; this.s += this.v * dt; let want = toX; const i = Math.floor(this.s / SECTION); // runs around the big things and straight through the small ones
    for (let j = i; j <= i + 1; j++) for (const t of c.section(j).things) { const a = t.s - this.s; if (a < -1.5 || a > 11 || t.gone) continue; const b = this.x - t.x, r = t.r + t.half + 1.3; if (Math.abs(b) > r + 1) continue; if (t.hit === 'big') { if (Math.abs(b) < r) want = t.x + (Math.sign(b) || 1) * (r + 0.6); } else if (a < 1.2 && Math.abs(b) < r) { t.gone = true; this.emit('trample', { thing: t }); } }
    const step = clamp(want - this.x, -side * dt, side * dt); this.x += step; this.face = damp(this.face, clamp(step / dt / Math.max(this.v, 6), -0.6, 0.6), 6, dt);
  }
}
