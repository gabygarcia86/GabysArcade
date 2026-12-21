/*
 * Secret game 51, unlocked once all 50 games are completed.
 *   51 LOADING   a perfectly generic loading screen. Nothing happens. It takes 5 minutes.
 *
 * Timing uses the real clock, not frame time, so it is a solid 5 minutes on slow phones too.
 * Pausing (or switching tabs, which pauses the game) stops the clock.
 */
import { MiniGame } from "../miniGame.js";
import { clamp, text, progressBar, ringSpinner } from "../draw.js";

export const LOADING_SECONDS = 300;

export class JustLoading extends MiniGame {
  setup() {
    this.elapsed = 0;
    this.lastNow = null;
  }
  step() {
    if (this.over) return;
    const now = performance.now();
    // capped so time spent paused or in another tab doesn't count
    if (this.lastNow != null) this.elapsed += Math.min(0.25, Math.max(0, (now - this.lastNow) / 1000));
    this.lastNow = now;
    if (this.elapsed >= LOADING_SECONDS) {
      this.elapsed = LOADING_SECONDS;
      this.win("Loading complete.");
    }
  }
  pause() {
    super.pause();
    this.lastNow = null;
  }
  resume() {
    super.resume();
    this.lastNow = null;
  }
  get done() {
    return clamp(this.elapsed / LOADING_SECONDS, 0, 1);
  }
  draw(ctx) {
    const { w, h } = this;
    ctx.fillStyle = "#1e2126";
    ctx.fillRect(0, 0, w, h);
    const cx = w / 2;
    const cy = h * 0.46;
    const s = Math.min(1, w / 520, h / 420);
    ringSpinner(ctx, cx, cy - 70 * s, 26 * s, this.t, "#c8ccd2", Math.max(3, 5 * s), "rgba(255,255,255,0.08)");
    const dots = ".".repeat(1 + (Math.floor(this.t * 2) % 3));
    text(ctx, `Loading${dots}`, cx - 44 * s, cy, { size: 22 * s, color: "#e4e7eb", weight: 400, font: "sora", align: "left" });
    const bw = Math.min(w * 0.7, 420);
    const bh = Math.max(6, 8 * s);
    const gold = document.documentElement.classList.contains("gold-bars"); // the prize for beating this
    const look = gold ? { grad: ["#b8860b", "#ffd700", "#fff1a8", "#e6b422"] } : { fill: "#c8ccd2" };
    progressBar(ctx, cx - bw / 2, cy + 36 * s, bw, bh, this.done, { ...look, track: "rgba(255,255,255,0.1)" });
    text(ctx, `${Math.floor(this.done * 100)}%`, cx, cy + 36 * s + bh + 22 * s, { size: 14 * s, color: "#8d939b", weight: 400, font: "sora" });
  }
}
