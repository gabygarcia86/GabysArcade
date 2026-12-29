/* Every menu and dialog: main menu, pause, settings, keypad, elevator panel and the ending. */
import { $, el, formatTime, isTouch } from "../core/util.js";
import { isFullscreen } from "../core/fullscreen.js";
import { top10, submit, explain, cleanName, badName, NAME_MAX, loadName, saveName } from "./leaderboard.js";
import { CREDITS } from "../data/credits.js";
import { TEMPLATES } from "../data/templates.js";
import { setupLogoGags } from "./logoGags.js";

const svgRunner = $("#splash .logo").cloneNode(true);

export class Menus {
  constructor(game) {
    this.game = game;
    this.root = $("#screens");
    this.open = null;
    this.stack = [];
    document.addEventListener("pointerover", (e) => { const b = e.target.closest?.("button"); if (b && b !== this.over && e.pointerType === "mouse") { this.over = b; game.audio.play("hover"); } else if (!b) this.over = null; });
    document.addEventListener("click", (e) => { if (e.target.closest?.("button")) game.audio.play("click"); });
  }

  /** Show one screen in place of the last. */
  show(id, ...content) {
    for (const s of this.root.children) if (s.id !== id) this.remove(s);
    const old = $(`#${id}`, this.root);
    const s = el("section", { id, class: `screen ${id === "menu" ? "" : "shade"}` }, ...content);
    if (old) { s.classList.add("on"); old.replaceWith(s); } else { this.root.append(s); requestAnimationFrame(() => s.classList.add("on")); }
    this.open = id;
    return s;
  }
  remove(s) { s.classList.remove("on"); s.inert = true; s.removeAttribute("id"); setTimeout(() => s.remove(), 300); }
  clear() { for (const s of [...this.root.children]) this.remove(s); this.open = null; this.onKey = null; }

  board(title, body, back, wide) {
    return el("div", { class: `board${wide ? " wide" : ""}` }, el("button", { type: "button", class: "back", "aria-label": "Back", onclick: back }, "✕"), el("h2", {}, title), ...body);
  }

  // ---------- main menu ----------
  menu() {
    const g = this.game, save = g.savedRun(), unsent = g.unsentRun();
    const item = (label, floor, fn) => el("li", {}, el("button", { type: "button", "data-floor": floor, onclick: fn }, label));
    const logo = svgRunner.cloneNode(true);
    setupLogoGags(logo, g.audio);
    this.show("menu", el("div", { class: "inner" },
      logo,
      el("nav", { class: "board" },
        el("ul", { class: "list" },
          save && item("CONTINUE", formatTime(save.elapsed), () => g.continueRun()),
          item("NEW GAME", save ? "Starts over" : "All floors", () => (save ? this.confirmNew() : g.newRun())),
          unsent && item("SUBMIT TIME", formatTime(unsent.elapsed), () => this.finish(unsent)),
          item("LEADERBOARD", "Fastest escapes", () => this.leaderboard(() => this.menu())),
          item("HOW TO PLAY", "Employee handbook", () => this.how(() => this.menu())),
          item("SETTINGS", "Climate control", () => this.settings(() => this.menu())),
          item("CREDITS", "Who to blame", () => this.credits(() => this.menu())))),
      el("div", { class: "menu-foot" }, el("a", { class: "home", href: "../../index.html" }, "← Gaby's Arcade"))));
  }
  confirmNew() {
    this.show("confirm", this.board("Start over?", [
      el("p", {}, "You have an escape in progress. A new game builds a different office and the old one is gone for good."),
      el("div", { class: "actions" }, el("button", { type: "button", class: "big", onclick: () => this.game.newRun() }, "NEW GAME"), el("button", { type: "button", class: "plain", onclick: () => this.menu() }, "Keep it"))], () => this.menu()));
  }

  /** The models for a game couldn't be downloaded. */
  undelivered(retry) {
    this.show("undelivered", this.board("The delivery is late", [
      el("p", {}, "Part of the office couldn't be downloaded. Check your connection and try again. A saved escape is still safe."),
      el("div", { class: "actions" }, el("button", { type: "button", class: "big", onclick: retry }, "TRY AGAIN"), el("button", { type: "button", class: "plain", onclick: () => this.menu() }, "Main menu"))], () => this.menu()));
  }

  how(back) {
    const k = (...keys) => el("dt", {}, keys.map((x) => el("kbd", {}, x)));
    const touch = isTouch();
    const desktop = [el("h3", {}, "Keyboard and mouse"), el("dl", { class: "keys" }, k("W", "A", "S", "D"), el("dd", {}, "Move"), k("Mouse"), el("dd", {}, "Look around"), k("E"), el("dd", {}, "Use what you're looking at"), k("Esc"), el("dd", {}, "Pause"), k("F"), el("dd", {}, "Full screen"))];
    const phone = [el("h3", {}, "Phone and tablet"), el("p", {}, "The left stick moves. The right stick looks around, and so does swiping the view. USE works when something is in reach. Playing sideways gives you the best view.")];
    this.show("how", this.board("How to play", [
      el("p", {}, "You're stuck in an office where every door leads somewhere unexpected. Somewhere on the top floor is an arcade. Find the machine to exit the office."),
      el("h3", {}, "How to get there"),
      el("p", {}, "Doors have numbers, and a door always leads to the same place. Once you've been through, a sticky note on it says where it goes."),
      el("p", {}, "Read notes, whiteboards, terminals and phones. They tell you where keycards are. Three of them glow pink under an ARCADE CODE sign: each gives one number of the arcade's door code. Everything you read is kept in the pause menu."),
      el("p", {}, "Badges, paper clips, coffee cups and strange documents are worth nothing at all. Collect them anyway: they count on the leaderboard."),
      ...(touch ? [...phone, ...desktop] : [...desktop, ...phone])], back, true));
  }

  settings(back) {
    const g = this.game, s = g.settings;
    const range = (label, key, min, max, step, show) => {
      const out = el("output", {}, show(s[key]));
      const id = `set-${key}`;
      return el("div", { class: "row" }, el("label", { for: id }, label), el("input", { id, type: "range", min, max, step, value: s[key], oninput: (e) => { s[key] = +e.target.value; out.textContent = show(s[key]); g.applySettings(); }, onchange: () => g.audio.play("click") }), out);
    };
    const choice = (label, options, value, set) => {
      const box = el("div", { class: "choice", role: "group", "aria-label": label }, options.map(([v, t]) => el("button", { type: "button", "aria-pressed": String(v === value), onclick: (e) => { for (const b of box.children) b.setAttribute("aria-pressed", "false"); e.currentTarget.setAttribute("aria-pressed", "true"); set(v); } }, t)));
      return el("div", { class: "row two" }, el("span", {}, label), box);
    };
    const pct = (v) => `${Math.round(v * 100)}%`, x = (v) => `${v.toFixed(1)}×`;
    this.show("settings", this.board("Settings", [
      range("Master volume", "master", 0, 1, 0.05, pct),
      range("Sound effects", "sfx", 0, 1, 0.05, pct),
      range("Music", "music", 0, 1, 0.05, pct),
      range("Mouse sensitivity", "mouse", 0.2, 3, 0.1, x),
      range("Look stick sensitivity", "stick", 0.3, 2.5, 0.1, x),
      choice("Look up and down", [[false, "Normal"], [true, "Inverted"]], !!s.invert, (v) => { s.invert = v; g.applySettings(); }),
      choice("Graphics", [["low", "Low"], ["medium", "Medium"], ["high", "High"], ["ultra", "Ultra"]], g.gfx.level, (v) => g.setQuality(v)),
      choice("Full screen", [[true, "On"], [false, "Off"]], isFullscreen(), (v) => g.toggleFullscreen(v)),
      el("p", { class: "tag", style: "font-size:14px;margin-top:12px" }, "Graphics changes rebuild the room you're in.")], back, true));
  }

  credits(back) {
    this.show("credits", this.board("Credits", CREDITS.flatMap(([h, lines]) => [el("h3", {}, h), ...lines.map((l) => el("p", {}, l))]), back, true));
  }

  // ---------- leaderboard ----------
  leaderboard(back, mine, extra) {
    const slot = el("div", {});
    const s = this.show("leaderboard", this.board("Fastest escapes", [slot, el("div", { class: "actions" }, el("button", { type: "button", class: "plain", onclick: () => this.fillRanks(slot, mine) }, "Refresh"), extra)], back, true));
    this.fillRanks(slot, mine);
    return s;
  }
  async fillRanks(slot, mine) {
    slot.replaceChildren(el("p", { class: "state" }, "Asking HR for the records..."));
    try {
      const rows = await top10();
      if (!rows.length) { slot.replaceChildren(el("p", { class: "state" }, "Nobody has escaped yet. The first name on this board could be yours.")); return; }
      const date = (d) => new Date(d).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
      slot.replaceChildren(el("table", { class: "ranks" },
        el("thead", {}, el("tr", {}, ["Rank", "Employee", "Time", "Found", "Date"].map((h) => el("th", { scope: "col" }, h)))),
        el("tbody", {}, rows.map((r, i) => el("tr", { class: r.run_id === mine ? "me" : "" }, el("td", {}, String(i + 1)), el("td", {}, r.player_name), el("td", { class: "time" }, formatTime(r.elapsed_ms)), el("td", {}, `${r.collectibles_found}/${r.collectibles_total}`), el("td", { class: "date" }, date(r.created_at)))))));
      if (mine && !rows.some((r) => r.run_id === mine)) slot.append(el("p", { class: "state", style: "min-height:0" }, "Your time is saved, but it isn't in the top 10. Yet."));
    } catch (error) {
      slot.replaceChildren(el("p", { class: "state" }, explain(error)));
    }
  }

  // ---------- pause ----------
  pause() {
    const g = this.game, run = g.run;
    const notes = g.notes();
    this.show("pause", this.board("On a break", [
      el("dl", { class: "stats" }, ...g.statRows().map(([k, v]) => el("div", {}, el("dt", {}, k), el("dd", {}, v)))),
      el("h3", {}, "What to do"), el("p", {}, g.objective()),
      el("h3", {}, "Notes"),
      notes.length ? el("div", { class: "notes" }, notes.map((n) => el("p", { class: "note" }, n))) : el("p", { class: "tag" }, "Nothing yet. Read everything that can be read."),
      el("div", { class: "actions" },
        el("button", { type: "button", class: "big", onclick: () => g.resume() }, "RESUME"),
        el("button", { type: "button", class: "plain", onclick: () => this.settings(() => this.pause()) }, "Settings"),
        el("button", { type: "button", class: "plain", onclick: () => this.how(() => this.pause()) }, "How to play"),
        el("button", { type: "button", class: "plain", onclick: () => g.quit() }, "Save and quit")),
      el("p", { class: "tag", style: "font-size:13px;margin-top:14px" }, `Office ${run.seed}`)], () => g.resume(), true));
  }

  // ---------- dialogs in the game ----------
  keypad({ code, title, done }) {
    const g = this.game;
    let typed = "";
    const out = el("output", { "aria-live": "polite" }, "---");
    const draw = () => { out.textContent = typed.padEnd(code.length, "-"); };
    const press = (n) => {
      if (typed.length >= code.length || out.classList.contains("ok")) return;
      typed += n; g.audio.play("digit", { n: +n }); draw();
      if (typed.length < code.length) return;
      if (typed === code) { out.classList.add("ok"); setTimeout(() => { g.closeModal(); done(); }, 450); }
      else { g.audio.play("error"); out.classList.remove("bad"); void out.offsetWidth; out.classList.add("bad"); setTimeout(() => { typed = ""; draw(); }, 500); }
    };
    const erase = () => { typed = typed.slice(0, -1); draw(); };
    const known = g.knownDigits();
    this.show("keypad", el("div", { class: "pad" },
      el("button", { type: "button", class: "back", "aria-label": "Close", onclick: () => g.closeModal() }, "✕"),
      el("h2", {}, title), out,
      el("div", { class: "grid" }, [..."123456789"].map((n) => el("button", { type: "button", onclick: () => press(n) }, n)), el("button", { type: "button", "aria-label": "Delete", onclick: erase }, "⌫"), el("button", { type: "button", onclick: () => press("0") }, "0"), el("button", { type: "button", "aria-label": "Clear", onclick: () => { typed = ""; draw(); } }, "C")),
      el("p", { class: "known" }, known.some((d) => d !== null) ? `Your notes say: ${known.map((d) => d ?? "?").join(" ")}` : "You don't know any of these numbers yet.")));
    this.onKey = (e) => { if (/^[0-9]$/.test(e.key)) press(e.key); else if (e.key === "Backspace") erase(); };
    g.modal();
  }
  lift({ floors, here, pick }) {
    const g = this.game;
    this.show("lift", el("div", { class: "pad lift" },
      el("button", { type: "button", class: "back", "aria-label": "Close", onclick: () => g.closeModal() }, "✕"),
      el("h2", {}, "Choose a floor"), el("output", {}, here),
      el("div", { class: "grid" }, floors.map((f) => el("button", { type: "button", class: f.label === here ? "here" : "", onclick: () => { g.closeModal(); pick(f); } }, f.label)))));
    g.modal();
  }

  // ---------- the end ----------
  finish(result) {
    const g = this.game;
    const rows = [["Escape time", formatTime(result.elapsed)], ["Collectibles", `${result.found} / ${result.total}`], ["Rooms visited", String(result.rooms)], ["Floors explored", `${result.floors} / ${result.floorTotal}`], ["Clues found", `${result.clues} / ${result.clueTotal}`], ["World seed", result.seed]];
    const note = el("p", { class: "name-note", role: "status" });
    const input = el("input", { type: "text", maxLength: NAME_MAX, autocomplete: "off", autocapitalize: "words", spellcheck: false, enterKeyHint: "done", value: result.draft || loadName(), placeholder: "Nickname", oninput: () => g.keepDraft(input.value) });
    let done = false;
    // The keyboard's own "done" key counts as pressing SUBMIT. On a phone it only closes the keyboard,
    // so a half-typed name isn't sent by accident. Such a click has no pointer: detail is 0.
    const send = el("button", { type: "submit", class: "big", onclick: (e) => {
      if (e.detail || !isTouch() || document.activeElement !== input) return;
      e.preventDefault(); input.blur();
      note.textContent = cleanName(input.value) ? "Tap SUBMIT to put your time on the leaderboard." : "Type a nickname first.";
    } }, "SUBMIT");
    const form = el("form", { class: "name-form", onsubmit: async (e) => {
      e.preventDefault();
      const name = cleanName(input.value);
      if (!name) { note.textContent = "Type a nickname first."; return; }
      if (badName(name)) { note.textContent = "HR didn't approve that name. Try another."; return; }
      input.blur();
      send.disabled = input.disabled = true;
      note.textContent = "Sending your time to HR...";
      try {
        await submit({ ...result, name });
        saveName(name);
        done = true; g.submitted();
        this.leaderboard(() => this.ending(result, true), result.runId, el("button", { type: "button", class: "big", onclick: () => this.roll(result) }, "ROLL CREDITS"));
      } catch (error) {
        note.textContent = explain(error);
        if (error.code === "duplicate") { done = true; g.submitted(); return; }
        send.disabled = input.disabled = false;
      }
    } }, el("label", {}, "Nickname for the leaderboard", input), send);
    // leaving without submitting asks first
    const leave = (fn) => () => {
      if (done) return fn();
      const back = () => this.ending(result, false);
      this.show("unsent", this.board("Leave without submitting?", [
        el("p", {}, `Your time of ${formatTime(result.elapsed)} isn't on the leaderboard yet. You can also add it later from the main menu, until you finish another escape.`),
        el("div", { class: "actions" }, el("button", { type: "button", class: "big", onclick: back }, "ADD MY TIME"), el("button", { type: "button", class: "plain", onclick: fn }, "Not now"))], back));
    };
    this.ending = (r, sent) => this.show("end", el("div", { class: "board wide" },
      el("h2", {}, "CONGRATULATIONS!"), el("p", { class: "sub" }, "YOU'VE ESCAPED THE OFFICE!"),
      el("dl", { class: "stats" }, rows.map(([k, v]) => el("div", {}, el("dt", {}, k), el("dd", {}, v)))),
      el("p", { style: "margin-top:16px" }, result.message),
      sent ? null : form, sent ? null : note,
      el("div", { class: "actions", style: "justify-content:center" },
        sent ? null : el("button", { type: "button", class: "plain", onclick: () => this.leaderboard(() => this.ending(r, sent), r.runId) }, "Leaderboard"),
        el("button", { type: "button", class: "plain", onclick: leave(() => this.roll(r)) }, "Roll credits"),
        el("button", { type: "button", class: "plain", onclick: leave(() => g.newRun()) }, "New office"),
        el("button", { type: "button", class: "plain", onclick: leave(() => g.toMenu()) }, "Main menu"))));
    this.ending(result, false);
  }
  roll(result) {
    const g = this.game;
    g.audio.setMusic("credits");
    const after = () => this.show("after", el("div", { class: "board" }, el("h2", {}, "You can go home now."), el("ul", { class: "list" },
      ...[["PLAY A NEW OFFICE", "Different doors", () => g.newRun()], ["LEADERBOARD", "Fastest escapes", () => this.leaderboard(after, result.runId)], ["MAIN MENU", "Ground floor", () => g.toMenu()]].map(([t, f, fn]) => el("li", {}, el("button", { type: "button", "data-floor": f, onclick: fn }, t))))));
    const reel = el("div", { class: "reel", onanimationend: after }, svgRunner.cloneNode(true), ...CREDITS.map(([h, lines]) => el("div", {}, el("h3", {}, h), ...lines.map((l) => el("p", {}, l)))), el("p", {}, "Thank you for playing. Please close the door on your way out."));
    const s = this.show("credits-roll", reel, el("button", { type: "button", class: "plain skip", onclick: after }, "Skip"));
    s.classList.remove("shade");
  }
}
export const roomName = (id) => TEMPLATES[id].name;
