/*
 * The menu screens: real HTML in the game's pixel font, so they work with a mouse, fingers, a
 * keyboard, a gamepad and a screen reader. main.js fills `app` with what the buttons do.
 */
import { GAME, FORMS, WORLDS, SCORE } from "../config.js";
import { UPGRADES, CATEGORIES, WEAPONS, levelId } from "./data.js";
import { save, settings, storeSettings, up, buy, canBuy, totalScore, formOf, diskCount, levelsDone, worldsDone, furthestWorld, secretCount, nodeState, disksOf, loadout, resetSave } from "./save.js";
import { spriteURL } from "./assets.js";
import { sfx, volumes, setMuted } from "./audio.js";
import { ACTIONS, LABELS, keysText, rebind, cancelRebind, resetKeys } from "./input.js";
import { editTouch, resetTouch, placeTouch } from "./touch.js";
import { isTouch } from "./view.js";
import { canFullscreen, isFullscreen, toggleFullscreen } from "./fullscreen.js";
import { checkName, top10, submit, newId, explain, localScores, keepLocal, NAME_RULE } from "./leaderboard.js";
import { levelName, BONUS_NAMES } from "./overworld.js";

export const app = {};
let root, onBack = null, onClick = null, readyAt = 0, turn = 0;
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const num = (n) => Math.round(n).toLocaleString("en-US");
export const clock = (s) => { s = Math.floor(s); const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, q = String(s % 60).padStart(2, "0"); return h ? `${h}:${String(m).padStart(2, "0")}:${q}` : `${m}:${q}`; };
const icon = (name, k = 1) => { const u = spriteURL(name); return u ? `<img src="${u}" alt="" style="width:calc(var(--u) * ${SIZES[name] * k})">` : ""; };
const SIZES = { ui_heart_full: 11, ui_heart_empty: 11, ui_shield_full: 11, ui_shield_empty: 11, ui_disk_full: 13, ui_disk_empty: 13, ui_byte: 11, ui_chip: 13, ui_arrow: 14, ...Object.fromEntries([0, 1, 2, 3, 4].map((n) => [`ui_weapon_${n}`, 18])) };
const button = (act, label, cls = "", more = "") => `<button type="button" class="${cls}" data-act="${act}" ${more}>${label}</button>`;

export function initMenus() {
  root = document.getElementById("ui");
  root.addEventListener("click", (e) => {
    const b = e.target.closest("[data-act]");
    if (!b || b.disabled || performance.now() < readyAt) return;
    onClick?.(b.dataset.act, b);
  });
}
export const isOpen = () => root.classList.contains("open");
export function close() { cancelRebind(); turn++; document.activeElement?.blur?.(); root.className = "scroller"; root.innerHTML = ""; root.scrollTop = 0; onBack = onClick = null; pauseButton(true); }
// The pause button at the top right stays above every screen. It's off while a screen is open, so a
// tap on it in Options or the touch layout editor can't start the game. Only the Paused screen keeps it on
const pauseButton = (on) => { document.querySelector("#corner [data-a=pause]").disabled = !on; };
/*
 * Shows a screen. html: its content; act(name, button): a click; back(): Escape.
 * hold: milliseconds in which clicks are ignored, so a key that was still held from playing can't
 * close a screen before it's been seen. resumes: the pause button may close this screen.
 */
function open(html, { cls = "", act, back = null, hold = 0, focus = null, keep = false, resumes = false } = {}) {
  const top = keep ? root.scrollTop : 0;
  cancelRebind();
  turn++;
  root.className = `scroller open ${cls}${document.getElementById("corner").hidden ? "" : " cornered"}`;
  root.innerHTML = html;
  if (keep) root.classList.add("still");
  root.scrollTop = top;
  pauseButton(resumes);
  onClick = act; onBack = back; readyAt = performance.now() + hold;
  const first = (focus && root.querySelector(focus)) || root.querySelector("button.hot:not(:disabled)") || root.querySelector("button:not(:disabled)");
  // A focused text field would open a phone's keyboard, so only buttons get the focus
  first?.focus({ preventScroll: !focus || !keep });
  return turn;
}
// Direction keys and gamepads. Goes to the nearest control in that direction
export function key(a, e) {
  if (!isOpen()) return;
  if (a === "pause") { if (onBack && performance.now() >= readyAt) { sfx("ui_back"); onBack(); } return; }
  const now = document.activeElement, dirs = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] };
  if (a === "ok") { if (!e && now?.matches?.("button, a")) now.click(); return; }
  if (!dirs[a]) return;
  const slider = now?.matches?.('input[type="range"]');
  if (slider && dirs[a][0]) { if (!e) { now.value = +now.value + dirs[a][0] * 0.1; now.dispatchEvent(new Event("input", { bubbles: true })); } return; }
  e?.preventDefault();
  const all = [...root.querySelectorAll("button:not(:disabled), a[href], input")].filter((x) => x.offsetParent);
  if (!all.includes(now)) { all[0]?.focus(); return; }
  const [dx, dy] = dirs[a], r = now.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
  let best = null, score = Infinity;
  for (const x of all) {
    if (x === now) continue;
    const q = x.getBoundingClientRect(), ax = q.left + q.width / 2 - cx, ay = q.top + q.height / 2 - cy, along = ax * dx + ay * dy;
    // Distance sideways counts from the nearest edge, so wide buttons are easy to reach
    const side = dx ? Math.max(0, Math.abs(ay) - (r.height + q.height) / 2 + 2) : Math.max(0, Math.abs(ax) - (r.width + q.width) / 2 + 2);
    if (along <= 4 || (dx && side > 4)) continue;
    const s = along + side * 3 + Math.abs(dx ? ay : ax) * 0.1;
    if (s < score) { score = s; best = x; }
  }
  if (best) { best.focus({ preventScroll: true }); best.scrollIntoView({ block: "nearest" }); sfx("ui_move"); }
}

// ---------------------------------------------------------------- Title
export function title() {
  const go = save.started;
  open(`<nav class="title" aria-label="Main menu">
    ${go ? button("continue", "Continue Game", "big hot") : button("start", "Start Game", "big hot")}
    ${go ? button("start", "Start Game") : button("credits", "Credits")}
    ${button("levels", "Level Select")}${button("board", "Leaderboard")}
    ${button("upgrades", "Upgrades")}${button("options", "Options")}
    ${go ? button("credits", "Credits") : ""}
    <a href="../../index.html">Gaby's Arcade</a></nav>`, {
    cls: "titled", focus: ".big",
    act(a) {
      if (a === "start") { sfx("ui_ok"); return save.started ? confirm("Start a new game?", "Your progress, upgrades and disks will be deleted. Your settings stay.", "Yes, start over", () => app.newGame(), title) : app.newGame(); }
      sfx("ui_ok");
      if (a === "continue") app.toMap();
      if (a === "levels") levels();
      if (a === "board") board({ back: title });
      if (a === "upgrades") upgrades(title);
      if (a === "options") options(title);
      if (a === "credits") credits();
    },
  });
}
export function confirm(head, text, yes, then, back, no = "No, go back") {
  open(`<section class="panel c" role="alertdialog" aria-label="${esc(head)}"><h2>${esc(head)}</h2><p>${esc(text)}</p><div class="row">${button("no", esc(no), "hot")}${button("yes", esc(yes), "bad")}</div></section>`, {
    cls: "shade", back, act(a) { sfx(a === "yes" ? "ui_ok" : "ui_back"); a === "yes" ? then() : back(); },
  });
}
function credits() {
  open(`<section class="panel c"><h2>Credits</h2>
    <p class="gold">BYTE SIZE VER. 1.0</p><p>A game from Gaby's Arcade</p>
    <h3>Starring</h3><p>Byte, eight bits of pure courage<br>1,024 other bytes, as Kilobyte<br>Several billion bytes, as Terabyte</p>
    <h3>Also featuring</h3><p>34 kinds of malware<br>1 horse of doubtful origin<br>1 prince with an urgent business proposal</p>
    <h3>Made with</h3><p>Pixel art from Pixel Craft Studio<br>Music and sounds played live by your browser<br>HTML, CSS, JavaScript and 75 floppy disks</p>
    <p class="dim" style="margin-top:1em">No printers were harmed. One was deleted.</p>
    <div class="row">${button("back", "Back", "hot")}</div></section>`, { cls: "shade", back: title, act() { sfx("ui_back"); title(); } });
}

// ---------------------------------------------------------------- Level select
let picked = 0;
export function levels(world = picked || save.pos.world, keep) {
  picked = world;
  const open_ = (w) => !!save.worlds[w], W = WORLDS[world - 1];
  const card = (id, head, name, state, extra = "") => {
    const locked = state === "locked" || state === "hidden", best = save.levels[id]?.best;
    return button(`go:${id}`, `<span class="${locked ? "dim" : state === "gold" ? "gold" : "green"}">${head}</span> ${locked ? (state === "hidden" ? "Not found yet" : "Locked") : esc(name)}<span class="dk">${extra}${best ? ` ${num(best)}` : locked ? "" : " New!"}</span>`, "", locked ? "disabled" : "");
  };
  const list = [1, 2, 3, 4, 5].map((n) => { const id = levelId(world, n), s = nodeState(world, String(n)); return card(id, `${world}-${n}`, levelName(world, n), s, s === "locked" ? "" : disksOf(id).map((d) => icon(d ? "ui_disk_full" : "ui_disk_empty", 0.8)).join(" ")); });
  list.push(card(`bonus_${world}`, "Bonus", BONUS_NAMES[world - 1], nodeState(world, "+")), card(`boss_${world}`, "Boss", W.bossName, nodeState(world, "b")));
  open(`<section class="panel wide"><h2>Level Select</h2>
    <div class="tabs five">${WORLDS.map((w) => button(`w:${w.id}`, `<span class="wd">World </span>${w.id}`, w.id === world ? "on" : "", open_(w.id) ? "" : "disabled")).join("")}</div>
    <p class="c" style="color:${W.glow};margin-bottom:.6em">${esc(W.name)}</p>
    <div class="lv">${save.started ? list.join("") : ""}</div>${save.started ? "" : `<p class="c">Start a game first. Every level you reach shows up here.</p>`}
    <div class="row">${button("back", "Back", "hot")}</div></section>`, {
    cls: "shade", back: title, keep, focus: keep ? `[data-act="w:${world}"]` : null,
    act(a) {
      if (a === "back") { sfx("ui_back"); return title(); }
      const [k, v] = a.split(":");
      sfx("ui_ok");
      if (k === "w") levels(+v, true); else app.play(v);
    },
  });
}

// ---------------------------------------------------------------- Upgrades
let tab = CATEGORIES[0];
export function upgrades(back, { keep = false, bought = null } = {}) {
  const l = loadout("01"), st = l.stats, form = FORMS[l.form];
  const card = (u) => {
    const n = up(u.id), c = u.costs[n], pips = u.costs.map((_, k) => `<i class="${k < n ? "on" : ""}"></i>`).join("");
    return `<button type="button" class="up ${!c ? "max" : canBuy(u) ? "" : "poor"} ${bought === u.id ? "bought" : ""}" data-act="buy:${u.id}">
      <span class="ic">${icon(u.icon, u.icon.includes("weapon") ? 1 : 1.4)}</span><b style="font-weight:normal">${u.name}</b>
      <p>${u.text}</p><span class="now">${n ? `Now: ${u.show(n)}` : "Not installed"}${c ? ` <span class="green">&gt; ${u.show(n + 1)}</span>` : ""}</span><span class="foot"><span class="pips">${pips}</span><span class="price">${c ? `${icon("ui_byte", 0.8)} ${num(c[0])}${c[1] ? ` &nbsp; ${icon("ui_chip", 0.8)} ${c[1]}` : ""}` : "MAX"}</span></span></button>`;
  };
  const guns = WEAPONS.map((w, k) => (l.weapons.includes(k) ? `<p>${icon(`ui_weapon_${k}`)} <span class="gold">${w.name}</span> ${w.text}</p>` : "")).join("");
  open(`<section class="panel wide"><h2>Upgrades</h2>
    <div class="purse"><span>${icon("ui_byte")}${num(save.bp)} <span class="dim">Byte Points</span></span><span>${icon("ui_chip")}${save.chips} <span class="dim">Silicon</span></span></div>
    <p class="c dim" style="margin-bottom:.8em">${form.name}: ${l.maxHearts} hearts, armor blocks ${l.armorMax}, ${Math.round(st.damage * 100)}% damage, ${Math.round(st.speed * 100)}% speed</p>
    <div class="tabs four big">${CATEGORIES.map((c) => button(`tab:${c}`, c, c === tab ? "on" : "")).join("")}</div>
    <div class="ups">${UPGRADES.filter((u) => u.cat === tab).map(card).join("")}</div>
    ${tab === "AV GUN" ? `<h3>Your weapons</h3><div class="col">${guns}</div>` : ""}
    <p class="msg c" role="status">${bought ? `<span class="green">${UPGRADES.find((u) => u.id === bought).name} installed!</span>` : ""}</p>
    <div class="row">${button("back", "Back", "hot")}</div></section>`, {
    cls: "shade", back, keep, focus: bought ? `[data-act="buy:${bought}"]` : keep ? `[data-act="tab:${tab}"]` : null,
    act(a, b) {
      const [k, v] = a.split(":");
      if (a === "back") { sfx("ui_back"); return back(); }
      if (k === "tab") { tab = v; sfx("ui_move"); return upgrades(back, { keep: true }); }
      const u = UPGRADES.find((q) => q.id === v), c = u.costs[up(v)];
      if (buy(u)) { sfx("buy"); return upgrades(back, { keep: true, bought: v }); }
      sfx("ui_no");
      root.querySelector(".msg").innerHTML = !c ? `${u.name} is already at its maximum.` : `<span class="red">You need ${[save.bp < c[0] ? `${num(c[0] - save.bp)} more Byte Points` : "", save.chips < c[1] ? `${c[1] - save.chips} more Silicon` : ""].filter(Boolean).join(" and ")}.</span>`;
      b.focus();
    },
  });
}

// ---------------------------------------------------------------- Options
let page = "Sound";
export function options(back, { keep = false, note = "" } = {}) {
  const range = (id, label, v, min, max, step, small = "") => `<label class="set"><span>${label}${small ? `<small>${small}</small>` : ""}</span><input type="range" data-set="${id}" min="${min}" max="${max}" step="${step}" value="${v}" aria-label="${label}"></label>`;
  const toggle = (id, label, on, small = "") => `<div class="set"><span>${label}${small ? `<small>${small}</small>` : ""}</span>${button(`flip:${id}`, on ? "On" : "Off", on ? "on" : "", `aria-pressed="${on}" aria-label="${label}"`)}</div>`;
  const body = {
    Sound: () => range("music", "Music", settings.music, 0, 1, 0.05) + range("sfx", "Sound effects", settings.sfx, 0, 1, 0.05) + toggle("muted", "Mute everything", settings.muted),
    Controls: () => ACTIONS.map((a) => `<div class="set"><span>${LABELS[a]}</span>${button(`key:${a}`, esc(keysText(a)), "", `aria-label="Change key for ${LABELS[a]}"`)}</div>`).join("") + `<p class="dim">The left mouse button also shoots and the right one changes weapon. Gamepads work too.</p><div class="row">${button("keys", "Restore default keys")}</div>`,
    Touch: () => range("size", "Button size", settings.touch.size, 0.6, 1.8, 0.05) + range("clear", "Button transparency", 1 - settings.touch.alpha, 0, 0.8, 0.05) + `<div class="row">${button("layout", "Edit touch layout")}${button("touch", "Restore default layout")}</div>`,
    Game: () => (canFullscreen() ? toggle("full", "Full screen", isFullscreen()) : "") + toggle("shake", "Screen shake", settings.shake) + toggle("flashes", "Bright flashes", settings.flashes) + toggle("hints", "Signs and hints", settings.hints) + `<div class="set"><span>Reset progress<small>Deletes your save on this device.</small></span>${button("reset", "Reset", "bad")}</div>`,
  };
  open(`<section class="panel"><h2>Options</h2><div class="tabs four">${Object.keys(body).map((p) => button(`page:${p}`, p, p === page ? "on" : "")).join("")}</div>${body[page]()}<p class="msg c" role="status">${esc(note)}</p><div class="row">${button("back", "Back", "hot")}</div></section>`, {
    cls: "shade", back, keep, focus: keep ? (typeof keep === "string" ? keep : `[data-act="page:${page}"]`) : null,
    act(a, b) {
      const [k, v] = a.split(":"), again = (n) => options(back, { keep: `[data-act="${a}"]`, note: n });
      if (a === "back") { sfx("ui_back"); return back(); }
      if (k === "page") { page = v; sfx("ui_move"); return options(back, { keep: true }); }
      if (k === "key") { sfx("ui_ok"); b.textContent = "Press a key"; b.blur(); return rebind(v, (n) => { sfx("ui_ok"); again(n); }); }
      if (a === "keys") { resetKeys(); sfx("ui_ok"); return again("Keys restored."); }
      if (a === "touch") { resetTouch(); sfx("ui_ok"); return again("Layout restored."); }
      if (a === "layout") { sfx("ui_ok"); return app.editTouch(() => options(back, { keep: '[data-act="layout"]' })); }
      if (a === "reset") {
        const again = () => options(back);
        return confirm("Reset all progress?", "Levels, disks, upgrades and score will be deleted from this device. This can't be undone.", "Delete my save", () => { resetSave(); app.afterReset(); }, again);
      }
      if (v === "full") { toggleFullscreen().then(() => setTimeout(() => { if (page === "Game" && root.querySelector('[data-act="flip:full"]')) again(); }, 120)); return; }
      if (v === "muted") { setMuted(!settings.muted); app.corner(); } else { settings[v] = !settings[v]; storeSettings(); }
      sfx("ui_ok");
      again();
    },
  });
  root.querySelectorAll("[data-set]").forEach((el) => el.addEventListener("input", () => {
    const id = el.dataset.set, v = +el.value;
    if (id === "size" || id === "clear") { settings.touch[id === "size" ? "size" : "alpha"] = id === "size" ? v : 1 - v; placeTouch(); } else { settings[id] = v; volumes(); if (id === "sfx") sfx("byte"); }
    storeSettings();
  }));
}

// ---------------------------------------------------------------- Pause
export function pause({ level, resume, restart, leave, focus = null }) {
  // Coming back from a page selects that page's button, so a second press on Back can't hit Resume
  const again = (from) => pause({ level, resume, restart, leave, focus: `[data-act="${from}"]` });
  open(`<section class="panel" style="max-width:calc(var(--u) * 170)"><h2>Paused</h2>${level ? `<p class="c dim">${esc(level)}</p>` : ""}<div class="col" style="margin-top:1em">
    ${button("resume", "Resume", "hot")}${restart ? button("restart", "Restart Level") : ""}${restart ? "" : button("upgrades", "Upgrades")}${button("options", "Options")}
    ${canFullscreen() ? button("full", isFullscreen() ? "Leave Full Screen" : "Full Screen") : ""}${restart ? button("leave", "Leave Level") : ""}${button("menu", "Main Menu")}</div></section>`, {
    cls: "shade", back: resume, resumes: true, focus,
    act(a) {
      sfx("ui_ok");
      if (a === "resume") resume();
      if (a === "restart") restart();
      if (a === "leave") leave();
      if (a === "upgrades") upgrades(() => again("upgrades"));
      if (a === "options") options(() => again("options"));
      if (a === "full") toggleFullscreen().then(() => setTimeout(() => { if (root.querySelector('[data-act="full"]')) again("full"); }, 120));
      if (a === "menu") app.toTitle();
    },
  });
}

// ---------------------------------------------------------------- Level complete
export function results(r, { head, name, next, replay }) {
  const line = (from) => ([t, n], k) => `<div style="animation-delay:${(from + k) * 0.13}s"><span>${esc(t)}</span><span>${num(n)}</span></div>`;
  const rows = r.lines.map(line(0)).join(""), sum = r.lines.length, extra = r.once.map(line(sum + 1)).join(""), after = (sum + 1 + r.once.length) * 0.13;
  const again = () => results(r, { head, name, next, replay });
  const rich = UPGRADES.some(canBuy), disks = /^\d/.test(r.id) ? `<p class="c" style="margin:.5em 0">${r.disks.map((d) => icon(d ? "ui_disk_full" : "ui_disk_empty", 1.6)).join(" ")}</p>` : "";
  open(`<section class="panel"><h2>${esc(head)}</h2><p class="c dim">${esc(name)}</p>${disks}
    <div class="res${sum + r.once.length > 5 ? " tight" : ""}">${rows}<div class="sum" style="animation-delay:${sum * 0.13}s"><span>This run</span><span>${num(r.run)}</span></div>${extra}
    <div style="animation-delay:${after}s"><span>${r.gained > 0 ? "Added to your score" : "Best run"}</span><span class="green">${r.gained > 0 ? `+${num(r.gained)}` : num(r.best)}</span></div>
    <div style="animation-delay:${after + 0.1}s"><span class="gold">Total score</span><span class="gold">${num(r.total)}</span></div></div>
    <p class="c dim" style="margin-top:.6em">${[`Time ${clock(r.secs)}`, `Deleted ${r.kills}`, `${icon("ui_byte", 0.8)} +${num(r.bp)}`, r.chips ? `${icon("ui_chip", 0.8)} +${r.chips}` : ""].filter(Boolean).map((t) => `<span class="bit">${t}</span>`).join(" ")}</p>
    ${r.weapon !== undefined ? `<p class="c gold">New weapon: ${WEAPONS[r.weapon].name}!</p>` : ""}${r.opened ? `<p class="c gold">A secret path opened on the map!</p>` : ""}${r.tip ? `<p class="c">${esc(r.tip)}</p>` : ""}
    <div class="row">${button("next", "Continue", "hot")}${replay ? button("replay", "Play again") : ""}${rich && replay ? button("up", "Upgrades") : ""}</div></section>`, {
    cls: "shade", hold: 700, back: next,
    act(a) { sfx("ui_ok"); if (a === "next") next(); if (a === "replay") replay(); if (a === "up") upgrades(again); },
  });
}

// ---------------------------------------------------------------- Game over
const stat = (list) => list.map(([a, b]) => `<div><span>${a}</span><span>${b}</span></div>`).join("");
export function bsod(g) {
  const again = () => bsod({ ...g, quick: true });
  open(`<section class="bs" aria-label="Game over"><p class="face" aria-hidden="true">:(</p><h2 class="t" style="font-size:inherit;text-shadow:none;margin-bottom:.8em">SYSTEM FAILURE!</h2>
    <p>BYTE HAS STOPPED WORKING.</p><p>ERROR CODE: 0x0000BYTE</p><p>THE SYSTEM HAS ENCOUNTERED AN UNEXPECTED VIRUS.</p><p>RESTART REQUIRED.</p>
    <div class="st">${stat([["Final score", num(g.score)], ["Enemies defeated", num(g.kills)], ["Levels completed", `${levelsDone()} / 25`], ["Floppy disks", `${g.disks} / 75`], ["World reached", furthestWorld()], ["Time played", clock(g.time)]])}</div>
    <div class="opts">${g.revive ? button("revive", "&gt; Restore Checkpoint") : ""}${button("restart", "&gt; Restart Level")}${button("submit", "&gt; Submit Score", "", g.score > 0 ? "" : "disabled")}${button("board", "&gt; View Leaderboard")}${button("map", "&gt; World Map")}${button("menu", "&gt; Return to Main Menu")}</div>
    <p class="dim" style="margin-top:1em">${esc(g.joke)}</p></section>`, {
    cls: "bsod", hold: g.quick ? 0 : 600,
    act(a) {
      sfx("ui_ok");
      if (a === "revive") g.revive();
      if (a === "restart") g.restart();
      if (a === "submit") submitScore({ score: g.score, back: again, cls: "bsod" });
      if (a === "board") board({ back: again });
      if (a === "map") g.map();
      if (a === "menu") g.menu();
    },
  });
}

// ---------------------------------------------------------------- The very end
export function final() {
  const row = [["Final score", num(totalScore())], ["Evolution", FORMS[formOf()].name], ["Worlds restored", `${worldsDone()} / 5`], ["Levels completed", `${levelsDone()} / 25`], ["Floppy disks", `${diskCount()} / 75`], ["Secrets found", secretCount()], ["Enemies deleted", num(save.stats.kills)], ["System failures", num(save.stats.deaths)], ["Time played", clock(save.stats.time)]];
  open(`<section class="panel wide"><h2>System Restored!</h2><p class="c green">Every world is safe. Thanks for playing!</p>
    <div class="res two" style="margin-top:.8em">${row.map(([a, b], k) => `<div style="animation-delay:${k * 0.1}s"><span>${a}</span><span class="gold">${b}</span></div>`).join("")}</div>
    ${diskCount() < 75 ? `<p class="c dim" style="margin-top:.6em">${75 - diskCount()} floppy disks are still out there. Every level can be replayed.</p>` : `<p class="c gold" style="margin-top:.6em">All 75 floppy disks! That's a whole 108 megabytes!</p>`}
    <div class="row">${button("submit", "Submit Score", "hot")}${button("board", "Leaderboard")}${button("map", "Keep Playing")}${button("menu", "Main Menu")}</div></section>`, {
    cls: "shade", hold: 500,
    act(a) { sfx("ui_ok"); if (a === "submit") submitScore({ score: totalScore(), back: final }); if (a === "board") board({ back: final }); if (a === "map") app.toMap(); if (a === "menu") app.toTitle(); },
  });
}

// ---------------------------------------------------------------- Leaderboard
const sent = new Map(); // score -> row id, so trying again after a lost answer can't add a second row
let busy = false;
export function submitScore({ score, back, cls = "shade" }) {
  if (score <= save.submitted) return board({ back, note: `You already sent ${num(save.submitted)}. Beat it to send a new score.` });
  const me = open(`<section class="panel"><h2>Submit Score</h2><p class="c gold">${num(score)}</p>
    <form class="name" autocomplete="off"><input type="text" name="nick" maxlength="16" placeholder="Nickname" aria-label="Nickname" value="${esc(settings.name)}" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="send"><button class="hot">Send</button></form>
    <p class="msg" role="status">${NAME_RULE}.</p><div class="row">${button("back", "Back")}</div></section>`, { cls, back, focus: "[data-act=back]", act() { sfx("ui_back"); back(); } });
  const form = root.querySelector("form"), field = form.nick, msg = root.querySelector(".msg"), btn = form.querySelector("button");
  if (!isTouch()) field.focus();
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (busy) return;
    const { name, error } = checkName(field.value);
    if (error) { msg.innerHTML = `<span class="red">${esc(error)}</span>`; sfx("ui_no"); return; }
    settings.name = name; storeSettings();
    field.blur();
    busy = btn.disabled = true;
    msg.innerHTML = `<span class="spin">*</span> Uploading at 56k...`;
    if (!sent.has(score)) sent.set(score, newId());
    const entry = { id: sent.get(score), name, score, worlds: worldsDone(), levels: levelsDone(), disks: diskCount(), evolution: FORMS[formOf()].id, seconds: save.stats.time };
    try {
      await submit(entry);
      save.submitted = Math.max(save.submitted, score); app.store();
      sfx("checkpoint");
      if (turn === me) board({ back, mine: entry.id, note: "Score saved!" });
    } catch (err) {
      const id = keepLocal(entry);
      sfx("ui_no");
      if (turn === me) board({ back, mine: id, local: true, note: `${explain(err)} Your score is saved on this device.`, retry: () => submitScore({ score, back, cls }) });
    } finally { busy = false; if (btn.isConnected) btn.disabled = false; }
  });
}
export async function board({ back, mine = null, local = false, note = "", retry = null }) {
  const can = !retry && totalScore() > save.submitted && back === title;
  const me = open(`<section class="panel wide"><h2>Leaderboard</h2><p class="msg c" role="status">${esc(note)}</p><div class="list"><p class="c"><span class="spin">*</span> Reading the disk...</p></div>
    <div class="row">${button("back", "Back", "hot")}${can ? button("submit", "Submit my score") : ""}${retry ? button("retry", "Try again") : ""}</div></section>`, {
    cls: "shade", back,
    act(a) { if (a === "submit") { sfx("ui_ok"); return submitScore({ score: totalScore(), back }); } if (a === "retry") return retry(); if (a === "refresh") return board({ back }); sfx("ui_back"); back(); },
  });
  const box = root.querySelector(".list");
  let rows = [], shown = "online";
  if (local) { rows = localScores(); shown = "local"; }
  else try { rows = await top10(); } catch (e) { if (turn !== me) return; rows = localScores(); shown = "local"; root.querySelector(".msg").textContent = [note, explain(e)].filter(Boolean).join(" "); root.querySelector(".row").insertAdjacentHTML("beforeend", button("refresh", "Try again")); }
  if (turn !== me) return;
  const date = (d) => (d && !isNaN(d) ? d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "");
  box.innerHTML = `${shown === "local" ? `<p class="c dim">Scores on this device</p>` : ""}${rows.length ? `<table><thead><tr><th class="n">#</th><th>Name</th><th class="n">Score</th><th class="n opt">Worlds</th><th class="n opt">Levels</th><th class="opt">Evolution</th><th class="opt">Date</th></tr></thead><tbody>
    ${rows.map((r, k) => `<tr class="${r.id === mine ? "me" : ""}"><td class="n">${k + 1}</td><td class="who">${esc(r.nickname)}</td><td class="n">${num(r.score)}</td><td class="n opt">${r.worlds}</td><td class="n opt">${r.levels}</td><td class="opt">${esc(r.evolution)}</td><td class="opt">${esc(date(r.date))}</td></tr>`).join("")}</tbody></table>
    ${mine && !rows.some((r) => r.id === mine) ? `<p class="c">Your score is in, but it isn't in the top 10 yet.</p>` : ""}` : `<p class="c">No scores yet. Be the first!</p>`}`;
  box.querySelector(".me")?.scrollIntoView({ block: "nearest" });
}
export { SCORE, GAME };
