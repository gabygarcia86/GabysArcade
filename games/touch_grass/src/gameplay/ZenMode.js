// No clock, no end and no leaderboard: the player leaves when they like. Points go straight to their balance.
export class ZenMode {
  constructor() { this.id = 'zen'; this.minutes = 0; this.played = 0; this.over = false; }
  get ranked() { return false; }
  update(dt) { this.played += dt; return dt; }
}
