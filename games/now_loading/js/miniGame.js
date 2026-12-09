/*
 * The base class for all 50 mini-games. The game manager only ever talks to this interface:
 *   init(w, h)  start()  update(dt)  render(ctx)  handleInput(event)
 *   pause()  resume()  restart()  resize(w, h)  destroy()  getScore()  isComplete()
 *
 * A mini-game subclass fills in:
 *   setup()       reset its state (called by start and restart)
 *   layout()      position things for this.w x this.h (called after setup and on resize)
 *   step(dt)      game logic, dt in seconds
 *   draw(ctx)     drawing, in CSS pixels
 *   onDown(p) onMove(p) onUp(p)   pointer events: { id, x, y, button, type }
 *   onKey(code)   key presses (KeyboardEvent.code, also sent by the on-screen buttons)
 *   onTimeUp()    when this.timeLimit runs out (fails by default, wins if this.survival)
 * and reports with this.win(msg) / this.fail(msg), this.add(points), this.miss().
 * HUD values: this.progress (0..1), this.lives, this.status, this.timeLeft.
 */
import { clamp, pick } from "./draw.js";

const WIN_LINES = ["Loading complete!", "100%! Finally!", "Download successful!", "It actually finished!", "Installed. Somehow.", "Loaded like a legend."];
const FAIL_LINES = ["Loading failed.", "Connection lost.", "Error 404: Win not found.", "Please try again later.", "That did not load."];

export class MiniGame {
  constructor(env) {
    this.env = env;
    this.meta = env.meta;
    this.input = env.input;
    this.audio = env.audio;
    this.fx = env.fx;
    this.settings = env.settings;
    this.level = env.level || 1;
    this.w = 800;
    this.h = 600;
    this.t = 0;
    this._timers = [];
    this.timeLimit = null;
    this.survival = false;
  }

  // ------------------------------------------------------------ framework interface
  init(w, h) {
    this.w = w;
    this.h = h;
  }
  start() {
    this.t = 0;
    this.score = 0;
    this.over = false;
    this.won = false;
    this.reported = false;
    this.mistakes = 0;
    this.hits = 0;
    this.attempts = 0;
    this.progress = null;
    this.lives = null;
    this.status = "";
    this.endMsg = "";
    this.paused = false;
    this._timers.length = 0;
    this.fx.clear();
    this.setup();
    this.timeLeft = this.timeLimit ?? null;
    this.layout();
  }
  restart() {
    this.start();
  }
  pause() {
    this.paused = true;
  }
  resume() {
    this.paused = false;
  }
  resize(w, h) {
    this.w = w;
    this.h = h;
    this.layout();
  }
  update(dt) {
    if (this.paused) return;
    this.t += dt;
    for (let i = this._timers.length - 1; i >= 0; i--) {
      const tm = this._timers[i];
      tm.t -= dt;
      if (tm.t <= 0) {
        this._timers.splice(i, 1);
        tm.fn();
      }
    }
    if (!this.over && this.timeLeft != null) {
      this.timeLeft -= dt;
      if (this.timeLeft <= 0) {
        this.timeLeft = 0;
        this.onTimeUp();
      }
    }
    this.step(dt);
    if (this.over && !this.reported) {
      this.endDelay -= dt;
      if (this.endDelay <= 0) {
        this.reported = true;
        this.env.onEnd(this);
      }
    }
  }
  render(ctx) {
    this.draw(ctx);
  }
  handleInput(ev) {
    if (this.over || this.paused) return;
    if (ev.type === "down") this.onDown(ev);
    else if (ev.type === "move") this.onMove(ev);
    else if (ev.type === "up") this.onUp(ev);
    else if (ev.type === "key") this.onKey(ev.code, ev);
    else if (ev.type === "keyup") this.onKeyUp(ev.code, ev);
  }
  destroy() {
    this._timers.length = 0;
    this.cleanup();
  }
  getScore() {
    return Math.round(this.score);
  }
  isComplete() {
    return this.over && this.won;
  }

  // ------------------------------------------------------------ defaults
  setup() {}
  layout() {}
  step() {}
  draw() {}
  cleanup() {}
  onDown() {}
  onMove() {}
  onUp() {}
  onKey() {}
  onKeyUp() {}
  onTimeUp() {
    if (this.survival) this.win();
    else this.fail("Time's up! The loading bar gave up waiting for you.");
  }
  accuracy() {
    return this.attempts > 0 ? clamp(this.hits / this.attempts, 0, 1) : null;
  }
  get progressShown() {
    return this.progress;
  }

  // ------------------------------------------------------------ helpers
  win(msg) {
    if (this.over) return;
    this.over = true;
    this.won = true;
    this.endMsg = msg || pick(WIN_LINES);
    this.endDelay = 1.1;
    this.audio.sfx("win");
    this.fx.burst(this.w / 2, this.h / 2, 40, ["#4df0a0", "#ffe14d", "#5ab4ff", "#ff6bd6"], { speed: 420, size: 7, life: 1.2 });
    this.env.vibrate?.(40);
  }
  fail(msg) {
    if (this.over) return;
    this.over = true;
    this.won = false;
    this.endMsg = msg || pick(FAIL_LINES);
    this.endDelay = 1.2;
    this.audio.sfx("lose");
    this.shake(10);
    this.env.vibrate?.([60, 40, 60]);
  }
  add(points, x, y, color = "#ffe14d") {
    this.score += points;
    if (x !== undefined) this.fx.pop(x, y, (points >= 0 ? "+" : "") + Math.round(points), color);
  }
  hit() {
    this.hits++;
    this.attempts++;
  }
  miss(x, y, msg = "MISS") {
    this.mistakes++;
    this.attempts++;
    this.audio.sfx("error");
    if (x !== undefined) this.fx.pop(x, y, msg, "#ff5a6b");
    this.env.vibrate?.(30);
  }
  sfx(name, o) {
    this.audio.sfx(name, o);
  }
  shake(a) {
    this.env.shake(a);
  }
  pop(x, y, str, color, size) {
    this.fx.pop(x, y, str, color, size);
  }
  burst(x, y, n, colors, o) {
    this.fx.burst(x, y, this.settings.reducedMotion ? Math.ceil(n / 3) : n, colors, o);
  }
  after(sec, fn) {
    this._timers.push({ t: sec, fn });
  }
  banner(str, color) {
    this.env.banner(str, color);
  }
  tempo(m) {
    this.audio.setTempo(m);
  }
  intensity(v) {
    this.audio.setIntensity(v);
  }
  get touch() {
    return this.input.lastType === "touch";
  }
  // Shorthand for keyboard actions: "left" "right" "up" "down" "action"
  key(action) {
    return this.input.isDown(action);
  }
  axis() {
    return this.input.axis();
  }
  // Difficulty scaling: value grows by `per` (fraction) for every level above 1
  lv(base, per = 0.15) {
    return base * (1 + (this.level - 1) * per);
  }
}
