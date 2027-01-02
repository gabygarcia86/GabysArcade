// What happens in the grass when the robot moves through it: blades that bend, leaves that fly, and the golden tufts.
import * as THREE from 'three';
import { SCORE } from '../config.js';
import { clamp } from '../core/utils.js';
import { G } from '../effects/shading.js';
import { PIC } from '../effects/Particles.js';

const GREENS = [[0.30, 0.58, 0.10], [0.42, 0.70, 0.16], [0.22, 0.46, 0.09], [0.60, 0.72, 0.20]], GLOW = [0.45, 1.0, 0.35], GOLD = [1.0, 0.76, 0.22];
const hand = new THREE.Vector3(), R = (a, b) => a + Math.random() * (b - a), pick = (l) => l[Math.floor(Math.random() * l.length)];

export class InteractionSystem {
  constructor(view, animator) {
    this.view = view;
    this.animator = animator;
    this.used = new Map(); // golden tufts that were touched: how much is left
    this.tufts = [];
    this.trail = 0;
  }
  reset() { this.used.clear(); this.tufts.length = 0; this.trail = 0; for (const g of G.uGold.value) g.set(0, 0, 0, 0); }

  // ---------------------------------------------------------------- Golden tufts
  // The four nearest ones glow. x, z: the robot in the world
  findGolden(x, z) {
    const near = [];
    if (SCORE.golden.enabled) for (const c of this.view.chunks.near.chunks.values()) {
      const l = c.lists.golden;
      if (!l?.length || Math.abs(c.x + 16 - x) > 90 || Math.abs(c.z + 16 - z) > 90) continue;
      for (let i = 0; i < l.length; i += 3) { const id = `${c.key}:${i}`, left = this.used.get(id) ?? 1; if (left > 0) near.push({ id, x: c.x + l[i], y: l[i + 1], z: c.z + l[i + 2], left, d: (c.x + l[i] - x) ** 2 + (c.z + l[i + 2] - z) ** 2 }); }
    }
    near.sort((a, b) => a.d - b.d);
    this.tufts = near.slice(0, 4);
    const o = this.view.origin;
    G.uGold.value.forEach((g, i) => { const t = this.tufts[i]; if (t) g.set(t.x - o.x, t.z - o.z, SCORE.golden.radius, 0.35 + 0.65 * t.left); else g.set(0, 0, 0, 0); });
  }
  goldenAt(x, z) { return this.tufts.find((t) => (t.x - x) ** 2 + (t.z - z) ** 2 < SCORE.golden.radius ** 2) || null; }
  // Uses up a tuft. Returns true when it is gone.
  drain(tuft, dt) {
    tuft.left = Math.max(0, tuft.left - dt / SCORE.golden.seconds);
    this.used.set(tuft.id, tuft.left);
    if (this.used.size > 800) this.used.delete(this.used.keys().next().value);
    return tuft.left <= 0;
  }

  // ---------------------------------------------------------------- Every frame
  // c: the controller, x, z: the robot in the scene, kind: what earns points, golden: true in a golden tuft
  update(dt, c, x, z, kind, golden) {
    const f = this.view.field, P = this.view.particles, grass = c.here.grass, inGrass = grass > SCORE.minHeight && c.grounded, sin = Math.sin(c.yaw), cos = Math.cos(c.yaw), y = c.y;
    if (c.y - c.ground(c.x, c.z) < 0.5) {
      const vx = clamp(c.vx * 0.2, -1, 1), vz = clamp(c.vz * 0.2, -1, 1), deep = clamp((grass - 0.6) / 0.7, 0, 1); // tall grass is pushed aside by the whole body
      if (c.rolling) { f.press(x, z, 0.52, 1, vx * 0.9, vz * 0.9, 0.95, 0.35); f.press(x - sin * 0.3, z - cos * 0.3, 0.46, 1, vx * 0.9, vz * 0.9, 1, 0.1); } else {
        f.press(x, z, 0.30 + 0.24 * deep, 0.9, vx, vz, 0.30 + 0.38 * deep);
        for (const i of [0, 1]) { this.animator.footAt(i, hand); if (hand.y - y < 0.24) f.press(hand.x + sin * 0.05, hand.z + cos * 0.05, 0.17, 1, vx, vz, 0.85); }
      }
    }
    if (c.handsDown || (c.touching && c.hold > 0.15)) {
      for (const i of [0, 1]) {
        this.animator.handAt(i, hand);
        f.press(hand.x, hand.z, 0.26, 1, 0, 0, 0.42, kind === 'touch' ? 0.95 : 0.25);
        if (kind !== 'touch') continue;
        const col = golden ? GOLD : GLOW;
        for (let n = P.some(dt * (golden ? 26 : 16)); n > 0; n--) P.add(hand.x + R(-0.2, 0.2), hand.y + R(-0.05, 0.1), hand.z + R(-0.2, 0.2), R(-0.25, 0.25), R(0.4, 1.1), R(-0.25, 0.25), { pic: Math.random() < 0.4 ? PIC.sparkle : PIC.glow, size: R(0.025, 0.07), life: R(0.7, 1.5), color: col, glow: 2.2, gravity: -0.35, drag: 1.2, wind: 0.25 });
        for (let n = P.some(dt * 5); n > 0; n--) this._blade(hand.x, hand.y, hand.z, R(-0.4, 0.4), R(0.7, 1.4), R(-0.4, 0.4));
      }
    }
    if (c.rolling && inGrass) {
      for (let n = P.some(dt * 60); n > 0; n--) this._blade(x + R(-0.35, 0.35) - sin * 0.3, y + R(0.05, 0.5), z + R(-0.35, 0.35) - cos * 0.3, R(-1.1, 1.1) + c.vx * 0.25, R(1.0, 3.0), R(-1.1, 1.1) + c.vz * 0.25);
      for (let n = P.some(dt * 12); n > 0; n--) P.add(x + R(-0.3, 0.3), y + 0.15, z + R(-0.3, 0.3), c.vx * 0.12, R(0.2, 0.6), c.vz * 0.12, { pic: PIC.glow, size: R(0.03, 0.06), life: R(0.5, 1.1), color: GLOW, glow: 1.6, gravity: -0.2, wind: 0.3 });
    }
    // now and then a seed or a petal flies up on its own
    if (inGrass && c.speed > 1 && Math.random() < dt * 1.2 * P.amount) P.add(x + R(-0.4, 0.4), y + grass, z + R(-0.4, 0.4), R(-0.3, 0.3), R(0.5, 1), R(-0.3, 0.3), { pic: Math.random() < 0.5 ? PIC.seed : PIC.petal, size: R(0.03, 0.05), life: R(2, 3.5), color: [0.95, 0.93, 0.85], gravity: 0.15, drag: 1.4, wind: 1, spin: R(-2, 2) });
    // golden tufts sparkle, so that they can be found
    for (const t of this.tufts) if (t.d < 3600 && Math.random() < dt * 7 * P.amount) { const a = Math.random() * 6.28, q = Math.sqrt(Math.random()) * SCORE.golden.radius * 0.8, o = this.view.origin; P.add(t.x - o.x + Math.cos(a) * q, t.y + R(0.2, 0.6), t.z - o.z + Math.sin(a) * q, 0, R(0.25, 0.7), 0, { pic: PIC.sparkle, size: R(0.05, 0.12), life: R(0.9, 1.8), color: GOLD, glow: 2.4, gravity: -0.1, wind: 0.2 }); }
  }
  _blade(x, y, z, vx, vy, vz) { this.view.particles.add(x, y, z, vx, vy, vz, { pic: pick([PIC.blade, PIC.blade, PIC.curl, PIC.leaf]), size: R(0.05, 0.11), life: R(0.8, 1.8), color: pick(GREENS), gravity: 5, drag: 1.6, wind: 0.6, spin: R(-7, 7) }); }

  // ---------------------------------------------------------------- Moments
  step(x, y, z, strength, grass, wet) {
    const P = this.view.particles;
    if (grass > SCORE.minHeight) for (let n = P.some(2.2 * strength); n > 0; n--) this._blade(x, y + 0.08, z, R(-0.6, 0.6), R(0.6, 1.5) * strength, R(-0.6, 0.6));
    else if (wet > 0.4) for (let n = P.some(5 * strength); n > 0; n--) P.add(x, y + 0.04, z, R(-0.9, 0.9), R(0.6, 1.4), R(-0.9, 0.9), { pic: PIC.drop, size: R(0.015, 0.035), life: 0.4, color: [0.8, 0.9, 1], gravity: 9, turn: 0 });
    else for (let n = P.some(2 * strength); n > 0; n--) P.add(x, y + 0.05, z, R(-0.2, 0.2), R(0.1, 0.3), R(-0.2, 0.2), { pic: PIC.puff, size: R(0.12, 0.2), life: R(0.5, 0.9), color: [0.62, 0.54, 0.42], grow: 1.6, drag: 2, wind: 0.5, spin: R(-1, 1) });
  }
  burst(x, y, z, power, grass) { // a landing, or the start of a roll
    const P = this.view.particles;
    if (grass > SCORE.minHeight) { for (let n = P.some(16 * power); n > 0; n--) { const a = Math.random() * 6.28, v = R(0.8, 2.4) * power; this._blade(x + Math.cos(a) * 0.2, y + 0.1, z + Math.sin(a) * 0.2, Math.cos(a) * v, R(1.2, 2.8) * power, Math.sin(a) * v); } } else for (let n = P.some(8 * power); n > 0; n--) { const a = Math.random() * 6.28; P.add(x, y + 0.06, z, Math.cos(a) * 1.2, 0.2, Math.sin(a) * 1.2, { pic: PIC.puff, size: 0.2, life: 0.8, color: [0.62, 0.54, 0.42], grow: 2, drag: 3 }); }
    P.add(x, y + 0.06, z, 0, 0, 0, { pic: PIC.ring, size: 0.5 * power, life: 0.45, color: [0.7, 0.95, 0.6], glow: 0.4, grow: 2.4, flat: true });
  }
  goldenDone(t) { const P = this.view.particles, o = this.view.origin; for (let n = P.some(40); n > 0; n--) { const a = Math.random() * 6.28, q = Math.random() * SCORE.golden.radius; P.add(t.x - o.x + Math.cos(a) * q, t.y + 0.3, t.z - o.z + Math.sin(a) * q, Math.cos(a) * 0.5, R(1, 2.6), Math.sin(a) * 0.5, { pic: PIC.sparkle, size: R(0.06, 0.16), life: R(0.8, 1.7), color: GOLD, glow: 2.8, gravity: 0.8, drag: 1.2 }); } }
}
