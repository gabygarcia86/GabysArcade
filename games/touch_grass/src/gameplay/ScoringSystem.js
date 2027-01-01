// Turns what the robot does into points. Only one thing counts at a time: touching beats rolling beats walking.
// Nothing counts in the air, on a stone path or where there is no grass. The numbers are in config.js.
import { SCORE } from '../config.js';

export class ScoringSystem {
  constructor() { this.reset(); }
  reset() {
    this.score = 0; // with fractions. `points` is what counts
    this.rate = 0;
    this.kind = ''; // what earns points right now: walk, roll, touch or nothing
    this.golden = false;
    this.bank = 0; // points since the last floating number
    this.stats = { distance: 0, interactions: 0, rolls: 0, touches: 0, golden: 0, seconds: { walk: 0, roll: 0, touch: 0 } };
    this.counted = false;
  }
  get points() { return Math.floor(this.score + 1e-6); }

  // a: { grounded, rolling, handsDown, touching, moving, grass (height under the body), handGrass, golden }
  // Returns the points for this frame.
  update(dt, a) {
    let kind = '';
    if (a.grounded) {
      if (a.touching) { if (a.handsDown && a.handGrass >= SCORE.minHeight) kind = 'touch'; } else if (a.grass >= SCORE.minHeight) kind = a.rolling ? 'roll' : a.moving ? 'walk' : '';
    }
    this.kind = kind;
    this.golden = kind === 'touch' && a.golden;
    this.rate = kind ? SCORE[kind] * (this.golden ? SCORE.golden.multiplier : 1) : 0;
    if (kind) this.stats.seconds[kind] += dt;
    if (kind === 'touch') { if (!this.counted) { this.counted = true; this.stats.touches++; this.stats.interactions++; } } else if (!a.touching) this.counted = false;
    const got = this.rate * dt;
    this.score += got;
    this.bank += got;
    return got;
  }
  // The points since the last call, as a whole number for a floating number. 0 when there is less than one.
  collect() { const n = Math.floor(this.bank + 1e-6); this.bank -= n; return n; }
}
