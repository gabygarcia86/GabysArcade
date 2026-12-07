/*
 * Score, combos and bonuses. Pure logic with no rendering, so it can be tested in Node.
 *
 * Combo: every break that lands within COMBO_WINDOW seconds of the previous one adds 1.
 * The multiplier is the combo count (x1, x2, x3 ...) capped at MAX_MULTIPLIER. The combo
 * drops when the window runs out or Pebble slips over an edge.
 */
import { ICE_TYPES } from "./iceTypes.js";

export const MAX_MULTIPLIER = 8;
export const SPEED_WINDOW = 1.0;

export const BONUS = {
  multiBreak: 100, // per extra block destroyed by one action (explosions)
  speed: 50, // Time Attack: a break within SPEED_WINDOW of the last one
  roundBase: 500, // Classic: survival bonus is roundBase + roundStep * round
  roundStep: 250,
  perfect: 1000, // a round without a single slip
  waveBase: 750, // Time Attack wave cleared
  challengeBase: 2000,
  challengeStep: 250,
  timeSurvived: 2000, // Time Attack: still standing when the clock runs out
};

export class Scoring {
  constructor({ comboWindow = 3 } = {}) {
    this.comboWindow = comboWindow;
    this.reset();
  }

  reset() {
    this.score = 0;
    this.combo = 0;
    this.comboTimer = 0;
    this.bestCombo = 0;
    this.bonusPoints = 0;
    this.blocks = 0;
    this.lastBreakAt = -Infinity;
    this.time = 0;
    this.boost = 1; // Double Points power-up
    this.boostTime = 0;
    this.boostDuration = 0;
  }

  get multiplier() {
    return Math.max(1, Math.min(MAX_MULTIPLIER, this.combo));
  }

  update(dt) {
    this.time += dt;
    if (this.boostTime > 0) {
      this.boostTime -= dt;
      if (this.boostTime <= 0) {
        this.boostTime = 0;
        this.boost = 1;
      }
    }
    if (this.combo > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.dropCombo();
    }
  }

  dropCombo() {
    const had = this.combo;
    this.combo = 0;
    this.comboTimer = 0;
    return had;
  }

  /*
   * One player action destroyed `types` (a list of ice type ids; more than one for
   * explosions). Returns a breakdown for popups.
   */
  registerBreak(types, { speedBonus = false } = {}) {
    if (!types.length) return null;
    this.combo += 1;
    this.comboTimer = this.comboWindow;
    this.bestCombo = Math.max(this.bestCombo, this.combo);
    const mult = this.multiplier;
    let base = 0;
    for (const t of types) base += (ICE_TYPES[t] || ICE_TYPES.standard).points;
    let bonus = 0;
    if (types.length > 1) bonus += (types.length - 1) * BONUS.multiBreak;
    const fast = speedBonus && this.time - this.lastBreakAt <= SPEED_WINDOW;
    if (fast) bonus += BONUS.speed;
    this.lastBreakAt = this.time;
    const total = (base + bonus) * mult * this.boost;
    this.score += total;
    this.bonusPoints += bonus * mult * this.boost;
    this.blocks += types.length;
    return { base, bonus, mult, total, fast, combo: this.combo, boosted: this.boost > 1 };
  }

  // Power-ups --------------------------------------------------------------
  // Points from a pickup: doubled while Double Points is running.
  addPickup(points) {
    return this.addBonus(points * this.boost);
  }

  startBoost(factor, seconds) {
    this.boost = factor;
    this.boostTime = this.boostDuration = seconds;
  }

  // The Combo Star: adds to the combo and refills its timer.
  bumpCombo(n) {
    this.combo += n;
    this.comboTimer = this.comboWindow;
    this.bestCombo = Math.max(this.bestCombo, this.combo);
    return this.combo;
  }

  addBonus(points) {
    const p = Math.max(0, Math.round(points));
    this.score += p;
    this.bonusPoints += p;
    return p;
  }

  static roundBonus(round) {
    return BONUS.roundBase + BONUS.roundStep * round;
  }

  static challengeBonus(index) {
    return BONUS.challengeBase + BONUS.challengeStep * index;
  }
}
