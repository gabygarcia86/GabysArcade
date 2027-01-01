// Moves the robot. There are no recorded animations: every pose is worked out from what the robot is doing, so
// walking always fits the speed and the ground, and any movement can flow into any other.
//   1. Pose functions fill in numbers for standing, walking, touching, jumping and rolling.
//   2. The poses are mixed by how much of each is going on right now.
//   3. Legs and arms reach their targets with two-bone inverse kinematics: feet stand on slopes without
//      sliding, hands comb through the grass at the height of the ground.
// Forward is +z, the robot's left is +x. Angles are radians. For both sides: positive is forward, outward or bent.
import * as THREE from 'three';
import { clamp, damp, lerp, smooth, Spring, TAU, wrapAngle } from '../core/utils.js';

const SIDE = ['L', 'R'], SIGN = [1, -1];
export const FIELDS = ['hx', 'hy', 'hz', 'hrx', 'hry', 'hrz', 'sx', 'sy', 'sz', 'cx', 'cy', 'cz', 'nx', 'ny', 'nz', 'dx', 'dy', 'dz'];
for (const s of SIDE) FIELDS.push(...['sh', 'sf', 'ax', 'az', 'tw', 'eb', 'wf', 'wx', 'wy', 'c1', 'c2', 'c3', 'c4', 'th', 'sp'].map((k) => k + s));
export const zero = () => Object.fromEntries(FIELDS.map((f) => [f, 0]));
const mix = (out, a, b, t) => { for (const f of FIELDS) out[f] = a[f] + (b[f] - a[f]) * t; return out; };
const both = (P, k, l, r = l) => { P[`${k}L`] = l; P[`${k}R`] = r; };
const curl = (P, s, v, th = v * 0.7) => { P[`c1${s}`] = v * 0.92; P[`c2${s}`] = v; P[`c3${s}`] = v * 1.05; P[`c4${s}`] = v * 1.12; P[`th${s}`] = th; };

const THIGH = 0.33, SHIN = 0.327, ANKLE = 0.108, UPPER = 0.26, FORE = 0.24;
const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);
const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion();
const q1 = Q(), q2 = Q(), q3 = Q(), v1 = V(), v2 = V(), v3 = V(), m1 = new THREE.Matrix4();
const euler = new THREE.Euler();
const turn = (q, x, y, z) => q.setFromEuler(euler.set(x, y, z, 'YXZ'));

// Where one foot is in its step. p: 0 to 1, duty: the share of the time it stands on the ground.
// z: -1 (behind) to 1 (ahead), lift: 0 to 1, pitch: toe down is positive, toe: how much it bends
function footstep(p, duty, run, out) {
  if (p < duty) {
    const s = p / duty;
    out.z = 1 - 2 * s;
    out.lift = 0;
    out.pitch = lerp(-0.30, -0.05, run) * smooth(0.16, 0, s) + lerp(0.50, 0.75, run) * smooth(0.66, 1, s);
    out.toe = lerp(0.42, 0.55, run) * smooth(0.68, 1, s);
    out.down = true;
  } else {
    const s = (p - duty) / (1 - duty), e = s * s * (3 - 2 * s);
    out.z = -1 + 2 * lerp(s, e, 0.75);
    out.lift = Math.sin(Math.PI * s ** lerp(0.85, 0.7, run)) * (1 - 0.25 * s);
    out.pitch = lerp(lerp(0.50, 0.75, run), lerp(-0.30, -0.05, run), smooth(0.05, 0.92, s)) + lerp(0.15, 0.35, run) * Math.sin(Math.PI * s);
    out.toe = 0.3 * (1 - s);
    out.down = false;
  }
  return out;
}

// ---------------------------------------------------------------- Little things to do while waiting
// t: seconds since it began, k: 0 to 1, how much of it shows
const ANTICS = {
  look: { time: 4.2, play(P, t, k) { const a = Math.sin(t * 1.55) * 0.75; P.dy += a * k; P.ny += a * 0.25 * k; P.cy += a * 0.18 * k; P.dx += Math.sin(t * 2.4) * 0.08 * k; P.dz += a * 0.08 * k; } },
  wave: { time: 2.8, mood: 'happy', play(P, t, k) {
    const w = Math.sin(t * 11) * 0.32;
    P.azR = lerp(P.azR, 2.35, k); P.axR = lerp(P.axR, 0.30, k); P.twR = lerp(P.twR, -1.2, k); P.ebR = lerp(P.ebR, 0.75 + w, k); P.shR = lerp(P.shR, 0.22, k); curl(P, 'R', lerp(P.c2R, 0.05, k)); P.spR = lerp(P.spR, 0.16, k);
    P.dz += 0.14 * k; P.cz += 0.07 * k; P.hx += 0.018 * k; P.dx -= 0.06 * k; } },
  hands: { time: 5.2, mood: 'curious', play(P, t, k) {
    const wig = (i) => 0.35 + 0.42 * Math.sin(t * 7 - i * 0.9);
    for (const s of SIDE) { P[`ax${s}`] = lerp(P[`ax${s}`], 0.62, k); P[`az${s}`] = lerp(P[`az${s}`], 0.16, k); P[`tw${s}`] = lerp(P[`tw${s}`], 0.12, k); P[`eb${s}`] = lerp(P[`eb${s}`], 1.35, k); P[`wy${s}`] = lerp(P[`wy${s}`], 1.15 + 0.35 * Math.sin(t * 1.7), k); for (let i = 1; i < 5; i++) P[`c${i}${s}`] = lerp(P[`c${i}${s}`], wig(i), k); P[`th${s}`] = lerp(P[`th${s}`], wig(0) * 0.8, k); }
    P.dx += 0.42 * k; P.nx += 0.12 * k; P.dy += Math.sin(t * 1.2) * 0.22 * k; } },
  stretch: { time: 3.4, mood: 'sleepy', play(P, t, k) {
    both(P, 'az', lerp(P.azL, 2.75, k), lerp(P.azR, 2.62, k)); both(P, 'eb', lerp(P.ebL, 0.30, k)); both(P, 'sh', lerp(P.shL, 0.3, k)); both(P, 'ax', lerp(P.axL, 0.1, k)); P.sx -= 0.12 * k; P.cx -= 0.16 * k; P.dx -= 0.22 * k; P.hy += 0.012 * k; P.sz += Math.sin(t * 1.6) * 0.09 * k; for (const s of SIDE) { curl(P, s, lerp(P[`c2${s}`], 0.1, k)); P[`sp${s}`] = 0.14 * k; } } },
  dance: { time: 5.6, mood: 'happy', play(P, t, k) {
    const b = t * TAU * 1.05, a = Math.sin(b), c = Math.sin(b * 2);
    P.hx += a * 0.055 * k; P.hrz += a * 0.10 * k; P.hy -= (0.035 + 0.030 * c) * k; P.cz -= a * 0.16 * k; P.cy += a * 0.22 * k; P.dz += a * 0.16 * k; P.dx += c * 0.07 * k;
    P.axL = lerp(P.axL, 0.75 + 0.45 * a, k); P.axR = lerp(P.axR, 0.75 - 0.45 * a, k); both(P, 'eb', lerp(P.ebL, 1.55, k)); both(P, 'az', lerp(P.azL, 0.42, k)); for (const s of SIDE) curl(P, s, lerp(P[`c2${s}`], 1.1, k)); } },
  scratch: { time: 3.0, mood: 'curious', play(P, t, k) {
    P.azR = lerp(P.azR, 1.95, k); P.axR = lerp(P.axR, 0.55, k); P.twR = lerp(P.twR, 0.9, k); P.ebR = lerp(P.ebR, 2.15 + 0.10 * Math.sin(t * 16), k); curl(P, 'R', lerp(P.c2R, 0.7 + 0.3 * Math.sin(t * 16), k)); P.dz -= 0.22 * k; P.dx += 0.10 * k; P.dy += 0.16 * k; } },
  proud: { time: 3.6, mood: 'happy', play(P, t, k) {
    for (const s of SIDE) { P[`az${s}`] = lerp(P[`az${s}`], 0.92, k); P[`ax${s}`] = lerp(P[`ax${s}`], -0.10, k); P[`tw${s}`] = lerp(P[`tw${s}`], 1.15, k); P[`eb${s}`] = lerp(P[`eb${s}`], 1.72, k); curl(P, s, lerp(P[`c2${s}`], 1.35, k)); }
    P.cx -= 0.14 * k; P.sx -= 0.05 * k; P.dx -= 0.12 * k; P.dy += Math.sin(t * 1.3) * 0.35 * k; P.dz += 0.06 * k; } },
};
const ANTIC_NAMES = Object.keys(ANTICS);

export class RobotAnimator {
  constructor(robot) {
    this.robot = robot;
    this.P = zero();
    this.idle = zero();
    this.move = zero();
    this.grab = zero();
    this.fly = zero();
    this.ball = zero();
    this.time = 0;
    this.phase = 0;
    this.w = { move: 0, run: 0, touch: 0, air: 0, roll: 0, kneel: 0 };
    this.squash = new Spring(0, 2.6, 0.52);
    this.lean = new Spring(0, 1.7, 0.8);
    this.bank = new Spring(0, 1.7, 0.8);
    this.ears = [0, 0].map(() => ({ x: new Spring(0, 3.6, 0.22), z: new Spring(0, 3.9, 0.22) }));
    this.pack = new Spring(0, 3.2, 0.35);
    this.feet = SIDE.map((s, i) => ({ side: i, x: 0, z: 0, yaw: 0, y: 0, lift: 0, pitch: 0, toe: 0, step: 1, fx: 0, fz: 0, fyaw: 0, step1: {}, down: true, target: V(), slope: 0 }));
    this.gaze = { yaw: 0, pitch: 0, wantYaw: 0, wantPitch: 0, next: 1 };
    this.face = { open: 1, smile: 0, tilt: 0, size: 1, x: 0, y: 0, blink: 0, nextBlink: 2, wink: 0, mood: 'calm', moodFor: 0 };
    this.antic = null;
    this.gag = null; // a gag from Gags.js that has taken over: { w (how much), P (pose), legs, feet, hands, head, fist }
    this.nextAntic = 5;
    this.hands = SIDE.map(() => ({ target: V(), world: V() }));
    this.bob = 0;
    this.spin = 0;
    this.fresh = true;
    this.drop = 0;
  }
  play(name) { if (ANTICS[name]) { this.antic = { name, t: 0 }; if (ANTICS[name].mood) this.mood(ANTICS[name].mood, ANTICS[name].time * 0.9); } }
  mood(name, seconds = 1.5) { this.face.mood = name; this.face.moodFor = seconds; }
  land(speed) { this.squash.d -= clamp(speed * 0.24, 0.35, 2.1); this.mood('squint', 0.22); }
  leap() { this.squash.d += 1.1; }
  reset() { this.fresh = true; this.antic = null; }

  // ---------------------------------------------------------------- Poses
  _stand(P, t) {
    const b = Math.sin(t * 1.55), sway = Math.sin(t * 0.43) + 0.5 * Math.sin(t * 0.71 + 1);
    for (const f of FIELDS) P[f] = 0;
    P.hy = -0.026 + b * 0.0035; P.hx = sway * 0.012; P.hrz = sway * 0.018; P.hry = Math.sin(t * 0.31) * 0.05;
    P.sx = 0.02 + b * 0.010; P.cx = -0.01 - b * 0.018; P.sz = -sway * 0.02; P.cy = -P.hry * 0.7; P.dz = -sway * 0.012;
    both(P, 'sh', b * 0.018); both(P, 'ax', 0.05 + b * 0.015, 0.02 - b * 0.012); both(P, 'az', 0.135 + b * 0.012); both(P, 'eb', 0.30, 0.26); both(P, 'tw', 0.12);
    curl(P, 'L', 0.38 + 0.07 * Math.sin(t * 0.9), 0.25); curl(P, 'R', 0.34 + 0.07 * Math.sin(t * 0.8 + 2), 0.25);
  }
  _stride(P, p, run, amount) {
    const left = Math.cos(p * TAU), twice = Math.cos((p - lerp(0.31, 0.18, run)) * TAU * 2), arm = lerp(0.42, 0.92, run) * amount;
    for (const f of FIELDS) P[f] = 0;
    P.hy = lerp(-0.040 + twice * 0.014, -0.070 - twice * 0.036, run); P.hx = Math.sin(p * TAU) * lerp(0.020, 0.010, run);
    P.hry = -left * lerp(0.13, 0.20, run) * amount; P.hrz = Math.sin(p * TAU) * lerp(-0.035, -0.055, run); P.hrx = lerp(0.03, 0.16, run);
    P.sx = lerp(0.03, 0.12, run); P.sy = left * lerp(0.10, 0.15, run) * amount; P.sz = -P.hrz * 0.7; P.cx = lerp(0.0, 0.06, run) + twice * 0.012; P.cy = left * lerp(0.15, 0.26, run) * amount; P.cz = -P.hrz * 0.3;
    P.nx = -lerp(0.01, 0.12, run); P.dx = -lerp(0.02, 0.16, run) - twice * 0.018; P.dy = -(P.hry + P.sy + P.cy) * 0.85;
    for (let i = 0; i < 2; i++) {
      const s = SIDE[i], a = -left * SIGN[i];
      P[`ax${s}`] = a * arm + lerp(0.02, 0.10, run); P[`az${s}`] = lerp(0.15, 0.20, run); P[`eb${s}`] = lerp(0.38, 1.50, run) + a * lerp(0.16, 0.30, run); P[`tw${s}`] = lerp(0.12, 0.34, run) + Math.max(0, a) * 0.25 * run; P[`sf${s}`] = a * 0.12 * amount;
      curl(P, s, lerp(0.42, 1.25, run) - a * 0.08, lerp(0.3, 0.85, run)); P[`wx${s}`] = a * 0.10;
    }
  }
  _reach(P, t, kneel) {
    for (const f of FIELDS) P[f] = 0;
    const b = Math.sin(t * 1.9);
    P.hy = lerp(-0.36, -0.445, kneel) + b * 0.006; P.hz = lerp(-0.10, -0.06, kneel); P.hx = Math.sin(t * 0.95) * 0.02;
    P.hrx = 0.36; P.sx = 0.40; P.cx = 0.26; P.hry = Math.sin(t * 0.95) * 0.05; P.cy = Math.sin(t * 0.95 + 0.6) * 0.10; P.sz = Math.sin(t * 0.95) * 0.04;
    P.nx = -0.24; P.dx = -0.22 + b * 0.03; P.dy = Math.sin(t * 0.95 + 0.9) * 0.20; P.dz = Math.sin(t * 0.6) * 0.07;
    both(P, 'ax', 1.1); both(P, 'eb', 0.4); both(P, 'az', 0.2); both(P, 'sf', 0.16);
    for (let i = 0; i < 2; i++) { const s = SIDE[i]; for (let k = 1; k < 5; k++) P[`c${k}${s}`] = 0.22 + 0.24 * Math.sin(t * 4.3 + i * 1.7 - k * 0.75); P[`th${s}`] = 0.15 + 0.1 * Math.sin(t * 4.3 + i); P[`sp${s}`] = 0.10 + 0.04 * Math.sin(t * 2.1 + i); }
  }
  _air(P, v) { // v: 1 on the way up, -1 on the way down
    for (const f of FIELDS) P[f] = 0;
    const up = clamp(v, 0, 1), down = clamp(-v, 0, 1);
    P.hy = 0.01; P.hrx = 0.05 + 0.08 * down; P.sx = 0.06 - 0.12 * up; P.cx = -0.10 * up + 0.10 * down; P.nx = -0.05; P.dx = -0.18 * up + 0.22 * down;
    P.axL = lerp(1.0, 0.25, down); P.axR = lerp(0.55, -0.1, down); both(P, 'az', lerp(0.45, 1.05, down)); P.ebL = 1.0; P.ebR = 0.85; both(P, 'tw', 0.1); both(P, 'sh', 0.12);
    for (const s of SIDE) { curl(P, s, 0.35 * (1 - down)); P[`sp${s}`] = 0.13; }
  }
  _tuck(P) {
    for (const f of FIELDS) P[f] = 0;
    P.sx = 0.62; P.cx = 0.55; P.nx = 0.42; P.dx = 0.38; both(P, 'ax', 1.25); both(P, 'az', 0.05); both(P, 'eb', 1.85); both(P, 'tw', 0.55); both(P, 'sf', 0.2); for (const s of SIDE) curl(P, s, 1.35, 1);
  }

  // ---------------------------------------------------------------- Every frame
  // s: { x, y, z, yaw, vx, vz, vy, speed, turning, grounded, touching, rolling, roll, ground(x, z), look: {yaw, pitch} or null, calm }
  // x, y, z and ground() are in the scene.
  update(dt, s) {
    this.time += dt;
    const t = this.time, w = this.w, P = this.P, fast = smooth(2.5, 4.9, s.speed);
    const go = s.grounded && !s.rolling ? smooth(0.12, 0.9, s.speed) : 0;
    w.move = damp(w.move, go, 13, dt); w.run = damp(w.run, fast, 9, dt);
    w.touch = damp(w.touch, s.touching ? 1 : 0, s.touching ? 8.5 : 7, dt); w.air = damp(w.air, s.grounded ? 0 : 1, s.grounded ? 20 : 13, dt); w.roll = damp(w.roll, s.rolling ? 1 : 0, s.rolling ? 24 : 13, dt);
    w.kneel = damp(w.kneel, s.touching && s.speed < 0.25 ? 1 : 0, 6, dt);
    const sin = Math.sin(s.yaw), cos = Math.cos(s.yaw), fwd = s.vx * sin + s.vz * cos, side = s.vx * cos - s.vz * sin;
    if (this.fresh) { this.lastV = [fwd, side]; this.lastVy = s.vy; }
    const af = (fwd - this.lastV[0]) / Math.max(dt, 0.004), as = (side - this.lastV[1]) / Math.max(dt, 0.004), ay = (s.vy - this.lastVy) / Math.max(dt, 0.004);
    this.lastV = [fwd, side]; this.lastVy = s.vy;

    // ---- the poses and how they mix
    this._stand(this.idle, t);
    this._antic(dt, s);
    const crawl = w.touch, run = w.run, cycle = lerp(lerp(1.16, 2.25, run), 0.62, crawl), duty = lerp(0.62, 0.37, run), amount = smooth(0, 1.4, s.speed) * (1 - crawl * 0.5);
    const was = this.phase;
    this.phase = (this.phase + (dt * Math.hypot(fwd, side)) / cycle) % 1;
    this._stride(this.move, this.phase, run, amount);
    mix(P, this.idle, this.move, w.move);
    if (w.touch > 0.002) { this._reach(this.grab, t, w.kneel); mix(P, P, this.grab, smooth(0, 1, w.touch)); }
    if (w.air > 0.002) { this._air(this.fly, clamp(s.vy / 4.5, -1, 1)); mix(P, P, this.fly, w.air); }
    if (w.roll > 0.002) { this._tuck(this.ball); mix(P, P, this.ball, w.roll); }
    const gag = this.gag, own = gag ? gag.w : 0;
    if (own > 0) mix(P, P, gag.P, own);

    // ---- weight: leaning into the start, the stop and the curves, squatting when landing
    const free = 1 - w.roll;
    const lean = this.lean.step(clamp(af * 0.013, -0.16, 0.20) * free, dt), bank = this.bank.step(clamp(-s.turning * s.speed * 0.017, -0.24, 0.24) * free * (1 - w.touch), dt), sq = clamp(this.squash.step(0, dt), -0.26, 0.06);
    P.hrx += lean * 0.6; P.sx += lean * 0.5; P.hrz += bank * 0.6; P.sz += bank * 0.35; P.cz += bank * 0.2; P.dz -= bank * 0.55; P.dy += clamp(s.turning * 0.09, -0.4, 0.4) * (1 - w.roll) * (1 - own);
    P.hy += sq; if (sq < 0) { P.sx -= sq * 1.5; P.hrx -= sq * 0.9; P.dx += sq * 1.2; P.azL -= sq * 1.6; P.azR -= sq * 1.6; }

    // ---- where it looks
    const g = this.gaze;
    g.next -= dt;
    if (s.look) { g.wantYaw = clamp(wrapAngle(s.look.yaw - s.yaw), -1.0, 1.0); g.wantPitch = clamp(s.look.pitch, -0.45, 0.5); } else if (g.next < 0) { g.next = 0.8 + Math.random() * 2.6; const calm = Math.random() < 0.4; g.wantYaw = calm ? 0 : (Math.random() - 0.5) * 0.9; g.wantPitch = calm ? 0 : (Math.random() - 0.5) * 0.3; }
    const watch = (1 - w.roll) * (1 - 0.6 * w.touch) * (this.antic && !s.look ? 0.2 : 1) * (1 - 0.7 * w.run) * (1 - own);
    g.yaw = damp(g.yaw, g.wantYaw * watch, 5, dt); g.pitch = damp(g.pitch, g.wantPitch * watch, 5, dt);
    P.dy += g.yaw * 0.68; P.ny += g.yaw * 0.2; P.dx += g.pitch * 0.8;

    this._apply(dt, s, P, { sin, cos, fwd, side, cycle, duty, run, was });
    this._jiggle(dt, s, af, as, ay);
    this._eyes(dt, s);
    this.fresh = false;
  }
  _antic(dt, s) {
    if (this.gag) { this.antic = null; this.nextAntic = 6; return; }
    const quiet = s.grounded && s.speed < 0.15 && !s.touching && !s.rolling;
    if (!quiet) { this.nextAntic = 6 + Math.random() * 6; if (this.antic) { this.antic.out = (this.antic.out || 0) + dt * 6; if (this.antic.out >= 1) this.antic = null; } } else if (!this.antic && (this.nextAntic -= dt) < 0) { this.play(ANTIC_NAMES[Math.floor(Math.random() * ANTIC_NAMES.length)]); this.nextAntic = 5 + Math.random() * 8; }
    const a = this.antic;
    if (!a) return;
    const A = ANTICS[a.name];
    a.t += dt;
    if (a.t > A.time) { this.antic = null; return; }
    A.play(this.idle, a.t, smooth(0, 0.45, a.t) * smooth(A.time, A.time - 0.5, a.t) * (1 - clamp(a.out || 0, 0, 1)));
  }

  _apply(dt, s, P, k) {
    const B = this.robot.bones, R = this.robot.rest, w = this.w, gag = this.gag;
    if (!B) return;
    // ---- feet: where they should stand in the scene
    const feet = this.feet, ground = s.ground;
    let lowest = Infinity;
    for (const f of feet) {
      const sg = SIGN[f.side], kneel = w.kneel * w.touch, st = footstep((this.phase + (f.side ? 0.5 : 0)) % 1, k.duty, k.run, f.step1);
      // walking: along the way it moves, so that a standing foot stays where it is
      const speed = Math.hypot(k.fwd, k.side), nx = speed > 0.05 ? k.side / speed : 0, nz = speed > 0.05 ? k.fwd / speed : 1, half = Math.min(k.cycle * k.duty * 0.5, 0.40), base = lerp(0.092, 0.060, k.run);
      const wide = lerp(base, 0.15, w.touch), lx = sg * wide + nx * st.z * half, lz = nz * st.z * half + lerp(0.0, -0.03, k.run);
      const gx = s.x + lx * k.cos + lz * k.sin, gz = s.z - lx * k.sin + lz * k.cos;
      // standing: a foot stays put until it is too far from its place, then takes a step
      const hx = sg * lerp(0.098, 0.15, w.touch), hz = kneel * (f.side ? -0.27 : 0.17), homeX = s.x + hx * k.cos + hz * k.sin, homeZ = s.z - hx * k.sin + hz * k.cos, toe = s.yaw + sg * 0.10;
      if (this.fresh) { f.x = homeX; f.z = homeZ; f.yaw = toe; f.step = 1; }
      if (w.move > 0.55 || !s.grounded || s.rolling) { f.x = f.px ?? homeX; f.z = f.pz ?? homeZ; f.yaw = s.yaw + sg * 0.06; f.step = 1; } else {
        const other = feet[1 - f.side], off = Math.hypot(homeX - f.x, homeZ - f.z), twist = Math.abs(wrapAngle(toe - f.yaw));
        if (f.step >= 1 && other.step >= 0.8 && (off > 0.075 || twist > 0.42)) { f.step = 0; f.fx = f.x; f.fz = f.z; f.fyaw = f.yaw; }
        if (f.step < 1) { f.step = Math.min(1, f.step + dt / 0.24); const e = smooth(0, 1, f.step); f.x = lerp(f.fx, homeX, e); f.z = lerp(f.fz, homeZ, e); f.yaw = f.fyaw + wrapAngle(toe - f.fyaw) * e; if (f.step >= 1) this.onStep?.(f.side, 0.35, f.x, f.z); }
      }
      const stepLift = f.step < 1 ? Math.sin(Math.PI * f.step) : 0, m = w.move;
      let x = lerp(f.x, gx, m), z = lerp(f.z, gz, m), lift = lerp(stepLift * 0.075, st.lift * lerp(lerp(0.095, 0.20, k.run), 0.07, w.touch), m), pitch = lerp(stepLift * 0.25, st.pitch, m), bend = lerp(0, st.toe, m);
      if (f.side && kneel > 0.01) { pitch += 1.02 * kneel; bend += 0.75 * kneel; lift += 0.085 * kneel; }
      f.px = x; f.pz = z;
      if (st.down && !f.down && m > 0.5 && s.grounded && !s.rolling) this.onStep?.(f.side, lerp(0.55, 1, k.run) * (1 - w.touch * 0.5), x, z);
      f.down = st.down;
      const gy = ground(x, z), ahead = ground(x + k.sin * 0.13, z + k.cos * 0.13), slope = clamp((ahead - gy) / 0.13, -0.6, 0.6);
      f.slope = damp(f.slope, Math.atan(slope), 16, dt);
      f.gy = gy;
      lowest = Math.min(lowest, gy - s.y);
      // into the robot's own space
      const dx = x - s.x, dz = z - s.z;
      f.target.set(dx * k.cos - dz * k.sin, gy - s.y + ANKLE + lift + Math.max(0, pitch) * 0.075, dx * k.sin + dz * k.cos);
      f.pitch = pitch - f.slope * (1 - clamp(lift * 8, 0, 1)); f.toe = bend; f.lyaw = wrapAngle(lerp(f.yaw, s.yaw + sg * 0.05, m) - s.yaw);
      if (gag) { const g = gag.feet[f.side], a = gag.legs; f.target.lerp(m1Vec.set(sg * 0.098 + g.x, ANKLE + g.y, g.z), a); f.pitch = lerp(f.pitch, g.pitch, a); f.toe = lerp(f.toe, g.toe, a); f.lyaw = lerp(f.lyaw, sg * 0.10 + g.yaw, a); }
    }
    // ---- hips
    this.drop = damp(this.drop, s.grounded ? clamp(lowest, -0.25, 0.05) * (1 - (gag ? gag.legs : 0)) : 0, 12, dt);
    const hips = v1.set(P.hx, R.hips.y + P.hy + this.drop * 0.85 * (1 - w.roll), P.hz), qh = turn(q1, P.hrx, P.hry, P.hrz);
    if (w.roll > 0.002) { // the whole ball turns around its middle
      const a = s.roll, r = w.roll, c = v2.set(0, 0.395, 0.02), off = v3.set(0, -0.145, -0.115).applyAxisAngle(X, a);
      hips.lerp(c.add(off), r);
      turn(q2, 0.25, 0, 0).premultiply(q3.setFromAxisAngle(X, a));
      if (r > 0.5 || s.rolling) qh.slerp(q2, r > 0.92 ? 1 : r); else qh.slerp(turn(q2, 0.25, 0, 0), r);
    }
    B.hips.position.copy(hips);
    B.hips.quaternion.copy(qh);
    turn(B.spine.quaternion, P.sx, P.sy, P.sz);
    turn(B.chest.quaternion, P.cx, P.cy, P.cz);
    turn(B.neck.quaternion, P.nx, P.ny, P.nz);
    turn(B.head.quaternion, P.dx, P.dy, P.dz);

    // ---- legs
    for (const f of feet) {
      const s2 = SIDE[f.side], sg = SIGN[f.side], hip = v2.copy(R[`thigh_${s2}`]).applyQuaternion(qh).add(hips), T = v3.copy(f.target);
      let pitch = f.pitch, bend = f.toe;
      if (w.air > 0.002) { const up = clamp(s.vy / 4.5, -1, 1), a = w.air, h = f.side ? 0 : 1; T.lerp(m1Vec.set(sg * 0.105, lerp(lerp(0.20, 0.34, h), lerp(0.10, 0.16, h), smooth(0.2, -0.9, up)), lerp(lerp(-0.20, 0.13, h), lerp(-0.06, 0.09, h), smooth(0.2, -0.9, up))), a); pitch = lerp(pitch, lerp(0.75, 0.15, smooth(0, -1, up)), a); bend = lerp(bend, 0.1, a); }
      if (w.roll > 0.002) { m1Vec.set(sg * 0.10, -0.13, 0.30).applyQuaternion(qh).add(hips); T.lerp(m1Vec, w.roll); pitch = lerp(pitch, 0.4, w.roll); }
      const d = T.sub(hip); // from the hip to the ankle
      qInv.copy(qh).invert(); d.applyQuaternion(qInv);
      const pole = m1Vec.set(sg * (lerp(0.10, 0.42, w.touch) + (gag ? gag.feet[f.side].out : 0)), 0.0, 1).normalize();
      const knee = this._limb(B[`thigh_${s2}`].quaternion, B[`shin_${s2}`].quaternion, THIGH, SHIN, d, pole, 1);
      B[`knee_${s2}`].quaternion.setFromAxisAngle(X, knee * 0.5);
      // the foot keeps its own angle to the ground, whatever the leg does
      q2.copy(qh).multiply(B[`thigh_${s2}`].quaternion).multiply(B[`shin_${s2}`].quaternion).invert();
      turn(q3, pitch, f.lyaw, 0);
      if (w.roll > 0.01) q3.slerp(qFoot.copy(qh).multiply(turn(qTmp, -0.6, 0, 0)), w.roll);
      B[`foot_${s2}`].quaternion.copy(q2.multiply(q3));
      B[`toe_${s2}`].quaternion.setFromAxisAngle(X, -bend);
    }

    // ---- arms
    const qc = qChest.copy(qh).multiply(B.spine.quaternion).multiply(B.chest.quaternion), pc = m2Vec.copy(R.spine).applyQuaternion(qh).add(hips);
    qTmp.copy(qh).multiply(B.spine.quaternion);
    pc.add(m1Vec.copy(R.chest).applyQuaternion(qTmp));
    const reach = smooth(0.25, 1, w.touch) * (1 - w.roll) * (1 - w.air);
    for (let i = 0; i < 2; i++) {
      const s2 = SIDE[i], sg = SIGN[i], g = (n) => P[n + s2], clav = B[`clav_${s2}`], up = B[`uparm_${s2}`], fore = B[`foarm_${s2}`], hand = B[`hand_${s2}`];
      turn(clav.quaternion, 0, -sg * g('sf'), sg * g('sh'));
      up.quaternion.setFromAxisAngle(X, -g('ax')).multiply(q2.setFromAxisAngle(Z, sg * g('az'))).multiply(q2.setFromAxisAngle(Y, -sg * g('tw')));
      fore.quaternion.setFromAxisAngle(X, -Math.max(0.02, g('eb')));
      turn(hand.quaternion, -g('wx'), -sg * g('wy'), -sg * g('wf'));
      const own = gag?.hands[i];
      if (own?.w > 0.002) { // a hand that reaches for a place beside the robot
        const qs = qShoulder.copy(qc).multiply(clav.quaternion), shoulder = m3Vec.copy(R[`uparm_${s2}`]).applyQuaternion(qs).add(m1Vec.copy(R[`clav_${s2}`]).applyQuaternion(qc)).add(pc), d = v2.set(own.x, own.y, own.z).sub(shoulder);
        qInv.copy(qs).invert(); d.applyQuaternion(qInv);
        this._limb(qA, qB, UPPER, FORE, d, v3.set(sg * 0.85, own.elbow, -0.45).applyQuaternion(qInv).normalize(), -1);
        up.quaternion.slerp(qA, own.w); fore.quaternion.slerp(qB, own.w);
      }
      if (reach > 0.002) {
        // the hands comb through the grass in slow circles in front of the robot
        const T = this.hands[i].target, a = this.time * 2.0 + i * 2.2, lx = sg * (0.20 + 0.075 * Math.sin(a)), lz = 0.42 + 0.085 * Math.cos(a) + 0.03 * Math.sin(a * 0.37 + i), wx = s.x + lx * k.cos + lz * k.sin, wz = s.z - lx * k.sin + lz * k.cos;
        T.set(lx, ground(wx, wz) - s.y + 0.118 + 0.022 * Math.sin(a * 1.7), lz);
        const qs = qShoulder.copy(qc).multiply(clav.quaternion), shoulder = m3Vec.copy(R[`uparm_${s2}`]).applyQuaternion(qs).add(m1Vec.copy(R[`clav_${s2}`]).applyQuaternion(qc)).add(pc);
        const d = v2.copy(T).sub(shoulder);
        qInv.copy(qs).invert(); d.applyQuaternion(qInv);
        const pole = v3.set(sg * 0.85, 0.35, -0.55).applyQuaternion(qInv).normalize();
        this._limb(qA, qB, UPPER, FORE, d, pole, -1);
        up.quaternion.slerp(qA, reach); fore.quaternion.slerp(qB, reach);
        // palms down, fingers forward and into the grass
        const roll = 0.16 * Math.sin(a + 0.8), F = v2.set(-sg * 0.22 + roll * 0.6, -0.42 + 0.16 * Math.sin(a * 1.7 + 1), 1).normalize(), down = v3.set(roll * 0.8, -1, -0.3).normalize();
        const by = m1Vec.copy(F).negate(), bx = m2V.copy(down).multiplyScalar(-sg); bx.addScaledVector(by, -bx.dot(by)).normalize(); const bz = m3V.crossVectors(bx, by);
        q3.setFromRotationMatrix(m1.makeBasis(bx, by, bz));
        q2.copy(qs).multiply(up.quaternion).multiply(fore.quaternion).invert();
        hand.quaternion.slerp(q2.multiply(q3), reach);
      }
      for (let f = 1; f < 5; f++) { const c = g(`c${f}`), spread = g('sp') * (f - 2.5) * 0.9; turn(B[`f${f}a_${s2}`].quaternion, spread, 0, -sg * c * 0.8); turn(B[`f${f}b_${s2}`].quaternion, 0, 0, -sg * c * 1.05); }
      const th = g('th'); turn(B[`tha_${s2}`].quaternion, 0, -sg * th * 0.9, -sg * th * 0.35); turn(B[`thb_${s2}`].quaternion, 0, -sg * th * 0.8, 0);
      B[`pad_${s2}`].quaternion.copy(up.quaternion).slerp(qId, 0.55); // shoulder armor follows half of the way
    }
    // ---- parts that come off, which only happens in gags
    if (gag || this.loose) { this._loose('head', gag?.head); for (let i = 0; i < 2; i++) this._loose(`hand_${SIDE[i]}`, gag?.fist.side === i ? gag.fist : null); this.loose = !!gag; }
  }
  // g: { w, x, y, z, rx, ry, rz } in the robot's own space, and spin and up for a part that turns on its thread
  _loose(name, g) {
    const b = this.robot.bones[name];
    b.position.copy(this.robot.rest[name]);
    if (!g) return;
    if (g.spin) b.quaternion.premultiply(qA.setFromAxisAngle(Y, g.spin));
    b.position.y += g.up || 0;
    if (g.w < 0.002) return;
    b.parent.updateWorldMatrix(true, false);
    b.position.lerp(b.parent.worldToLocal(v1.set(g.x, g.y, g.z).applyMatrix4(this.robot.group.matrixWorld)), g.w);
    b.quaternion.slerp(b.parent.getWorldQuaternion(qB).invert().multiply(this.robot.group.getWorldQuaternion(qA)).multiply(turn(qT, g.rx, g.ry, g.rz)), g.w);
  }
  // Two bones that reach for a place. d: the target from the first joint, pole: where the knee or elbow points,
  // dir: 1 for a knee, -1 for an elbow. All in the space of the first bone's parent. Returns the bend.
  _limb(qa, qb, l1, l2, d, pole, dir) {
    const L = clamp(d.length(), Math.abs(l1 - l2) + 0.09, l1 + l2 - 0.0015), a = Math.acos(clamp((l1 * l1 + L * L - l2 * l2) / (2 * l1 * L), -1, 1)), bend = Math.PI - Math.acos(clamp((l1 * l1 + l2 * l2 - L * L) / (2 * l1 * l2), -1, 1));
    const y = aY.copy(d).normalize().negate(), z = aZ.copy(pole).multiplyScalar(dir);
    z.addScaledVector(y, -z.dot(y)).normalize();
    const x = aX.crossVectors(y, z);
    qa.setFromRotationMatrix(m1.makeBasis(x, y, z)).multiply(qT.setFromAxisAngle(X, -dir * a));
    qb.setFromAxisAngle(X, dir * bend);
    return bend;
  }
  // Antennas, the pack and the hat swing after the rest
  _jiggle(dt, s, af, as, ay) {
    const B = this.robot.bones;
    if (!B) return;
    const step = this.w.move * Math.sin(this.phase * TAU * 2) * (0.05 + 0.12 * this.w.run);
    this.ears.forEach((e, i) => { B[`ear_${SIDE[i]}`].rotation.set(clamp(e.x.step(clamp(-af * 0.012, -0.4, 0.4) + step - clamp(ay * 0.003, -0.25, 0.25), dt), -0.7, 0.7), 0, clamp(e.z.step(clamp(as * 0.012, -0.3, 0.3) + s.turning * 0.03, dt), -0.5, 0.5)); });
    B.pack.rotation.x = clamp(this.pack.step(step * 0.35 - clamp(ay * 0.0015, -0.1, 0.1), dt), -0.16, 0.16);
    const hat = this.robot.look.hat;
    if (hat === 'propeller') { this.spin += dt * (2 + s.speed * 6 + (s.grounded ? 0 : 22)); B.hat.rotation.set(0, this.spin % TAU, 0); } else if (hat === 'halo') B.hat.rotation.set(Math.sin(this.time * 1.3) * 0.06, this.time * 0.5, Math.cos(this.time * 1.1) * 0.06); else B.hat.rotation.set(this.ears[0].x.v * 0.35, 0, this.ears[0].z.v * 0.35);
  }
  _eyes(dt, s) {
    const f = this.face, u = this.robot.u, w = this.w;
    f.moodFor -= dt;
    if (f.moodFor <= 0) f.mood = w.roll > 0.5 ? 'dizzy' : w.touch > 0.5 ? 'happy' : !s.grounded ? 'wide' : 'calm';
    const want = { calm: [1, 0, 0, 1], happy: [1, 1, 0.05, 1.03], wide: [1, 0, -0.10, 1.16], squint: [0.42, 0, 0.12, 1], sleepy: [0.5, 0, -0.14, 1], curious: [1, 0.15, -0.14, 1.08], dizzy: [0.62, 0, 0.14, 0.96] }[f.mood] || [1, 0, 0, 1];
    f.nextBlink -= dt;
    if (f.nextBlink < 0) { f.blink = 1; f.nextBlink = Math.random() < 0.18 ? 0.22 : 1.6 + Math.random() * 3.6; }
    f.blink = Math.max(0, f.blink - dt * 6.5);
    const lid = 1 - Math.sin(Math.min(1, f.blink) * Math.PI);
    f.open = damp(f.open, want[0], 16, dt); f.smile = damp(f.smile, want[1], 12, dt); f.tilt = damp(f.tilt, want[2], 12, dt); f.size = damp(f.size, want[3], 14, dt);
    f.x = damp(f.x, clamp(this.gaze.wantYaw, -0.6, 0.6) * 9 * (1 - w.touch), 14, dt); f.y = damp(f.y, clamp(-this.gaze.wantPitch, -0.4, 0.4) * 9 - w.touch * 3.5, 14, dt);
    u.uEyeA.value.set(Math.max(0.03, f.open * lid), f.smile, f.tilt, f.size);
    u.uEyeB.value.set(f.x, f.y, 0, f.mood === 'wink' ? 1 : 0);
  }
  // Where a hand is in the scene (after the matrices were updated)
  handAt(i, out) { return this.robot.bones ? this.robot.bones[`f2a_${SIDE[i]}`].getWorldPosition(out) : out; }
  footAt(i, out) { return this.robot.bones ? this.robot.bones[`foot_${SIDE[i]}`].getWorldPosition(out) : out; }
}
const m1Vec = V(), m2Vec = V(), m3Vec = V(), m2V = V(), m3V = V(), aX = V(), aY = V(), aZ = V();
const qInv = Q(), qFoot = Q(), qTmp = Q(), qChest = Q(), qShoulder = Q(), qA = Q(), qB = Q(), qT = Q(), qId = Q();
