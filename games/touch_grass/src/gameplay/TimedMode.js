// A round against the clock: 1 to 5 minutes. When it is over, nothing counts anymore.
export class TimedMode {
  constructor(minutes) { this.id = 'timed'; this.minutes = minutes; this.total = minutes * 60; this.left = this.total; this.played = 0; this.over = false; }
  get ranked() { return true; }
  // Returns how much of this frame still counts
  update(dt) {
    const now = Math.min(dt, this.left);
    this.left -= now;
    this.played += now;
    if (this.left <= 1e-6) { this.left = 0; this.over = true; }
    return now;
  }
}
