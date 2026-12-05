// Points, combo multiplier and per-level statistics.
export const POINTS = {
  samurai: 100, ninja: 150, heavy: 200, sumo: 250, elite: 300, boss: 2000,
  collectible: 100, levelComplete: 500, flawless: 500,
};
const COMBO_WINDOW = 3.2;
const MAX_MULT = 4;

export class Scoring {
  constructor(game) {
    this.game = game;
    this.reset();
  }
  reset(baseScore = 0) {
    this.base = baseScore; // campaign score before this level
    this.level = 0; // points earned in this level
    this.hits = 0;
    this.comboTimer = 0;
    this.bestCombo = 0;
    this.kills = 0;
    this.destroyed = 0;
    this.collectibles = 0;
    this.coins = 0;
    this.steel = 0;
    this.damageTaken = 0;
    this.time = 0;
    this.parries = 0;
    this.doubleT = 0;
  }
  snapshot() {
    return { level: this.level, hits: 0, kills: this.kills, destroyed: this.destroyed, collectibles: this.collectibles, coins: this.coins, steel: this.steel, damageTaken: this.damageTaken, time: this.time, parries: this.parries, bestCombo: this.bestCombo };
  }
  restore(s) {
    Object.assign(this, s);
    this.comboTimer = 0;
    this.hits = 0;
  }
  get total() { return this.base + this.level; }
  get multiplier() { return Math.min(MAX_MULT, 1 + Math.floor(this.hits / 8) * 0.5); }
  get comboProgress() { return this.comboTimer / COMBO_WINDOW; }

  hit() {
    this.hits++;
    this.comboTimer = COMBO_WINDOW;
    if (this.hits > this.bestCombo) this.bestCombo = this.hits;
  }
  breakCombo() {
    this.hits = 0;
    this.comboTimer = 0;
  }
  // Adds points with the combo multiplier and double-score bonus. Returns what was added.
  add(base, opts = {}) {
    const mult = (opts.noCombo ? 1 : this.multiplier) * (this.doubleT > 0 ? 2 : 1);
    const pts = Math.round(base * mult);
    this.level += pts;
    return pts;
  }
  update(dt) {
    this.time += dt;
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.breakCombo();
    }
    if (this.doubleT > 0) this.doubleT -= dt;
  }

  // Letter rating from performance against the level's par time and enemy count.
  rating(par, enemyTotal, collectTotal) {
    let pts = 0;
    pts += this.time <= par ? 30 : this.time <= par * 1.5 ? 20 : 10;
    pts += this.damageTaken < 40 ? 30 : this.damageTaken < 120 ? 20 : this.damageTaken < 250 ? 10 : 0;
    pts += this.bestCombo >= 30 ? 20 : this.bestCombo >= 15 ? 14 : this.bestCombo >= 8 ? 8 : 2;
    pts += collectTotal ? Math.round((this.collectibles / collectTotal) * 20) : 10;
    if (enemyTotal && this.kills < enemyTotal * 0.6) pts -= 10;
    return pts >= 85 ? 'S' : pts >= 70 ? 'A' : pts >= 52 ? 'B' : pts >= 35 ? 'C' : 'D';
  }
}
