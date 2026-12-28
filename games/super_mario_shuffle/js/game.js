/*
 * Single-player match controller. Runs the same rules engine the server runs, with
 * the computer as player 2. Exposes the same shape as RemoteMatch (multiplayer.js),
 * so the board code doesn't care which mode it's in.
 */
import { createAI } from "./aiManager.js";
import { Settings } from "./settings.js";

export class LocalMatch {
  constructor(rules, { difficulty = "medium", playerName = "You" } = {}) {
    this.kind = "local";
    this.rules = rules;
    this.difficulty = difficulty;
    this.playerName = playerName || "You";
    this.listeners = new Set();
    this.timer = null;
    this.paused = false;
    this.busyUntil = 0;
    this.start();
  }

  start() {
    clearTimeout(this.timer);
    this.paused = false;
    this.ai = createAI(this.rules, this.difficulty);
    const label = { easy: "Easy", medium: "Medium", hard: "Hard" }[this.difficulty] || "";
    this.state = this.rules.newMatch({ names: [this.playerName, `Computer (${label})`] });
    this.emit();
    this.schedule();
  }

  get view() {
    return this.rules.viewFor(this.state, 0);
  }
  get you() {
    return 0;
  }
  get opponentOnline() {
    return true;
  }

  onUpdate(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }
  emit() {
    const v = this.view;
    for (const fn of this.listeners) fn(v, null);
  }

  /** The board calls this while its animations play so the computer waits for them. */
  holdFor(ms) {
    this.busyUntil = Math.max(this.busyUntil, Date.now() + ms);
  }

  async act(action) {
    const r = this.rules.apply(this.state, 0, action);
    if (!r.ok) return { ok: false, error: r.error };
    this.state = r.state;
    this.emit();
    this.schedule();
    return { ok: true };
  }

  /** Lets the computer take its next action after a natural pause. */
  schedule() {
    clearTimeout(this.timer);
    if (this.paused || this.state.phase === "MATCH_COMPLETE") return;
    const view = this.rules.viewFor(this.state, 1);
    const action = this.ai.decide(view);
    if (!action) return;
    const base = Settings.aiDelayMs();
    const delay =
      action.type === "submit" ? base * 0.9 + 300 : action.type === "choose" ? base * 0.8 : action.type === "reveal" ? base : base * 0.6;
    const go = () => {
      const wait = this.busyUntil - Date.now();
      if (wait > 0) {
        this.timer = setTimeout(go, wait + 60);
        return;
      }
      if (this.paused) return;
      const r = this.rules.apply(this.state, 1, action);
      if (r.ok) this.state = r.state;
      else console.warn("Computer move rejected:", r.error, action);
      this.emit();
      this.schedule();
    };
    this.timer = setTimeout(go, delay);
  }

  pause(on) {
    this.paused = on;
    if (!on) this.schedule();
    else clearTimeout(this.timer);
  }

  async rematch() {
    this.start();
  }

  async leave() {
    this.dispose();
  }

  dispose() {
    clearTimeout(this.timer);
    this.listeners.clear();
  }
}
