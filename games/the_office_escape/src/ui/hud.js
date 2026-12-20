/* The overlay during play: timer, prompt, subtitles, notes and what you carry. */
import { $, el, formatTime } from "../core/util.js";
import { CARD_COLORS } from "../world/puzzles.js";

export class Hud {
  constructor(game) {
    this.game = game;
    this.time = $("#hud-time b"); this.floor = $("#hud-floor"); this.items = $("#hud-items"); this.keys = $("#hud-keys");
    this.promptBox = $("#prompt"); this.dot = $("#dot"); this.useButton = $("#touch-use");
    this.boxes = { subtitle: $("#subtitle"), message: $("#message"), card: $("#card"), room: $("#room-name") };
    this.left = { subtitle: 0, message: 0, card: 0, room: 0 };
  }
  show(box, secs) { this.boxes[box].hidden = false; this.left[box] = secs; }
  subtitle(name, text, secs = 3) { this.boxes.subtitle.replaceChildren(name ? el("b", {}, `${name}:`) : "", text); this.show("subtitle", secs); }
  message(text, secs = 3.5) { this.boxes.message.textContent = text; this.show("message", secs); }
  card(title, text, secs = 9) {
    const c = this.boxes.card;
    c.hidden = true; void c.offsetWidth; // restart the animation
    c.children[0].textContent = title; c.children[1].textContent = text;
    this.show("card", secs);
  }
  roomName(text) { const b = this.boxes.room; b.hidden = true; void b.offsetWidth; b.textContent = text; this.show("room", 3.1); }
  prompt(label) {
    if (label === this.label) return;
    this.label = label;
    this.dot.classList.toggle("on", !!label);
    this.useButton.classList.toggle("on", !!label);
    this.promptBox.hidden = !label;
    if (!label) return;
    if (document.documentElement.classList.contains("touch")) this.promptBox.textContent = label;
    else this.promptBox.replaceChildren("PRESS", el("kbd", {}, "E"), `TO ${label}`);
  }
  refresh() {
    const run = this.game.run, data = this.game.world?.data;
    if (!run || !data) return;
    this.items.querySelector("b").textContent = `${run.collected.size} / ${data.collectibles}`;
    this.keys.replaceChildren(...[...run.keys].map((id) => id.startsWith("card_") ? el("li", { style: `--c:${CARD_COLORS[id.slice(5)]}` }, `${id.slice(5)} card`) : el("li", {}, "Form 27-B")));
  }
  collected() { this.refresh(); this.items.classList.remove("pop"); void this.items.offsetWidth; this.items.classList.add("pop"); }
  setFloor(text) { this.floor.textContent = text; }
  update(dt, elapsed) {
    const t = formatTime(elapsed);
    if (t !== this.lastTime) { this.lastTime = t; this.time.textContent = t; }
    for (const k of Object.keys(this.left)) if (this.left[k] > 0 && (this.left[k] -= dt) <= 0) this.boxes[k].hidden = true;
  }
  clear() { for (const k of Object.keys(this.left)) { this.left[k] = 0; this.boxes[k].hidden = true; } this.prompt(""); }
}
