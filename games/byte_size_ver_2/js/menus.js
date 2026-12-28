/*
 * The menu screens, drawn as the windows of BYTE_OS 2.0. Real HTML, so they work with a mouse, fingers,
 * a keyboard, a gamepad and a screen reader. main.js fills `app` with what the buttons do.
 */
import { FORMS, WORLDS, QUALITY } from "./config.js";
import { UPGRADES, WEAPONS, LEVELS, SECRETS, DIAGNOSTICS, TIPS, levelName } from "./data.js";
import { save, settings, storeSettings, up, buy, canBuy, totalScore, formOf, diskCount, levelsDone, bossCount, furthestWorld, secretCount, disksOf, isOpen as levelOpen, done, resetSave, rankOf, rankNeeds, maxHearts } from "./save.js";
import { spriteURL } from "./assets.js";
import { icon } from "./icons.js";
import { logoURL } from "./logo.js";
import { sfx, volumes, setMuted } from "./audio.js";
import { ACTIONS, LABELS, keysText, rebind, cancelRebind, resetKeys } from "./input.js";
import { resetTouch, placeTouch } from "./touch.js";
import { isTouch, view } from "./view.js";
import { canFullscreen, isFullscreen, toggleFullscreen } from "./fullscreen.js";
import { checkName, top10, submit, explain, localScores, keepLocal, NAME_RULE } from "./leaderboard.js";
import { CREDITS } from "./cutscenes.js";
export const app = {};
let root, onBack = null, onClick = null, readyAt = 0, turn = 0;
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`), num = (n) => Math.round(n).toLocaleString("en-US");
export const clock = (s) => { s = Math.floor(s); const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, q = String(s % 60).padStart(2, "0"); return h ? `${h}:${String(m).padStart(2, "0")}:${q}` : `${m}:${q}`; };
const button = (act, label, cls = "", more = "") => `<button type="button" class="${cls}" data-act="${act}" ${more}>${label}</button>`;
const art = (name, key) => `<img class="art" src="${spriteURL(name, "idle", 0, key)}" alt="">`;
// A window: name in the title bar, X to close when there's a way back
const win = (name, body, { cls = "", x = "back", foot = "" } = {}) => `<section class="panel win ${cls}" role="dialog" aria-label="${esc(name)}"><div class="bar"><span class="dot"></span><span>${esc(name)}</span><i></i>${x ? `<button type="button" class="x" data-act="${x}" aria-label="Close">X</button>` : ""}</div><div class="in">${body}${foot ? `<div class="row">${foot}</div>` : ""}</div></section>`;
export function initMenus() {
  root = document.getElementById("ui");
  root.addEventListener("click", (e) => { const b = e.target.closest("[data-act]"); if (!b || b.disabled || performance.now() < readyAt) return; onClick?.(b.dataset.act, b); });
}
export const isOpen = () => root.classList.contains("open");
export function close() { cancelRebind(); turn++; document.activeElement?.blur?.(); root.className = "scroller"; root.innerHTML = ""; root.scrollTop = 0; onBack = onClick = null; pauseButton(true); }
// The pause button at the top right stays above every screen. It's off while a screen is open, so a
// tap on it in the settings or the touch layout editor can't start the game. Only the Paused screen keeps it on
const pauseButton = (on) => { document.querySelector("#corner [data-a=pause]").disabled = !on; };
/*
 * Shows a screen. html: its content; act(name, button): a click; back(): Escape.
 * hold: milliseconds in which clicks are ignored, so a key that was still held from playing can't
 * close a screen before it's been seen. resumes: the pause button may close this screen.
 */
function open(html, { cls = "", act, back = null, hold = 0, focus = null, keep = false, resumes = false } = {}) {
  const top = keep ? root.scrollTop : 0; cancelRebind(); turn++; root.className = `scroller open ${cls}`; root.innerHTML = html; if (keep) root.classList.add("still"); root.scrollTop = top;
  pauseButton(resumes); onClick = act; onBack = back; readyAt = performance.now() + hold;
  const first = (focus && root.querySelector(focus)) || root.querySelector("button.hot:not(:disabled)") || root.querySelector("button:not(:disabled):not(.x)");
  first?.focus({ preventScroll: !focus || !keep }); // only buttons: a focused text field would open a phone's keyboard
  return turn;
}
// Direction keys and gamepads. Goes to the nearest control in that direction
export function key(a, e) {
  if (!isOpen()) return;
  if (a === "pause" || a === "back") { if (onBack && performance.now() >= readyAt) { sfx("ui_back"); onBack(); } return; }
  const now = document.activeElement, dirs = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] };
  if (a === "act") { if (!e && now?.matches?.("button, a")) now.click(); return; }
  if (!dirs[a]) return; const slider = now?.matches?.('input[type="range"]');
  if (slider && dirs[a][0]) { if (!e) { now.value = +now.value + dirs[a][0] * 0.1; now.dispatchEvent(new Event("input", { bubbles: true })); } return; }
  e?.preventDefault(); const all = [...root.querySelectorAll("button:not(:disabled), a[href], input")].filter((x) => x.offsetParent); if (!all.includes(now)) { (all.find((b) => !b.matches(".x")) || all[0])?.focus(); return; }
  const [dx, dy] = dirs[a], r = now.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2; let best = null, score = Infinity;
  for (const x of all) {
    if (x === now) continue; const q = x.getBoundingClientRect(), ax = q.left + q.width / 2 - cx, ay = q.top + q.height / 2 - cy, along = ax * dx + ay * dy;
    // Distance sideways counts from the nearest edge, so wide buttons are easy to reach
    const side = dx ? Math.max(0, Math.abs(ay) - (r.height + q.height) / 2 + 2) : Math.max(0, Math.abs(ax) - (r.width + q.width) / 2 + 2);
    if (along <= 4 || (dx && side > 4)) continue; const s = along + side * 3 + Math.abs(dx ? ay : ax) * 0.1; if (s < score) { score = s; best = x; }
  }
  if (best) { best.focus({ preventScroll: true }); best.scrollIntoView({ block: "nearest" }); sfx("ui_move"); }
}

// ---------------------------------------------------------------- Main menu
export function title() {
  const go = save.started, two = view.portrait, tip = TIPS[Math.floor(Math.random() * TIPS.length)];
  open(`<div class="desk"><h1><img src="${logoURL(two)}" alt="Byte Size Ver. 2.0"></h1><nav class="start win" aria-label="Main menu"><div class="bar"><span class="dot"></span><span>START</span><i></i></div><div class="in">
    ${go ? button("continue", "Continue", "hot big") : ""}${button("start", "New Game", go ? "" : "hot big")}${button("map", "World Map", "", go ? "" : "disabled")}${button("upgrades", "Upgrades", "", go ? "" : "disabled")}${button("board", "Leaderboard")}${button("options", "Settings")}${button("credits", "Credits")}<a class="btn" href="../../index.html">Gaby's Arcade</a></div></nav>
    <aside class="tip win"><div class="bar"><span>PIP.EXE</span><i></i></div><div class="in"><span>${icon("pip", 2)}</span><p>${esc(go ? tip : "Welcome to BYTE_OS! Press New Game and mind the viruses.")}</p></div></aside></div>
    <footer class="task"><span>${icon("byte")} BYTE_OS 2.0</span>${go ? `<span>${FORMS[formOf()].name}</span><span class="opt">${icon("disk")} ${diskCount()}/75</span><span>${num(totalScore())}</span>` : `<span class="opt">No hero found yet</span>`}<span class="time">${new Date().toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}</span></footer>`, {
    cls: "titled", focus: ".big",
    act(a) {
      sfx("ui_ok");
      if (a === "start") return save.started ? confirm("Start a new game?", "Your progress, upgrades and disks will be deleted. Your settings stay.", "Yes, start over", () => app.newGame(), title) : app.newGame();
      if (a === "continue") app.toMap(); if (a === "map") atlas(); if (a === "board") board({ back: title }); if (a === "upgrades") upgrades(title); if (a === "options") options(title); if (a === "credits") credits();
    },
  });
}
export function confirm(head, text, yes, then, back, no = "No, go back") {
  open(win(head, `<p class="c ask">${esc(text)}</p>`, { cls: "small", x: "no", foot: button("no", esc(no), "hot") + button("yes", esc(yes), "bad") }), { cls: "shade", back, act(a) { sfx(a === "yes" ? "ui_ok" : "ui_back"); a === "yes" ? then() : back(); } });
}
function credits() { open(win("CREDITS.TXT", `<div class="credits">${CREDITS}</div>`, { foot: button("back", "Back", "hot") }), { cls: "shade", back: title, act() { sfx("ui_back"); title(); } }); }

// ---------------------------------------------------------------- World map window: every world and level
let picked = 0;
export function atlas(world = picked || save.pos.world, keep) {
  picked = world; const W = WORLDS[world - 1], list = [...LEVELS.filter((l) => l.world === world).map((l) => l.id), `s${world}`];
  const card = (id) => { const l = save.levels[id], ok = levelOpen(id), sec = id[0] === "s", hid = sec && !ok, boss = !sec && +id % 5 === 0; return button(`go:${id}`, `<b>${sec ? "?" : boss ? "BOSS" : `${world}-${((+id - 1) % 5) + 1}`}</b><span class="nm">${hid ? "Not found yet" : esc(ok ? levelName(id) : "Locked")}</span><span class="dk">${ok ? disksOf(id).map((d) => icon(d ? "disk" : "disk_off")).join("") + (l?.medals || []).map((m) => icon("star", m ? 1 : 0.001)).join("") : icon("lock")}<em>${l?.best ? num(l.best) : ok ? "New!" : ""}</em></span>`, `lv ${done(id) ? "done" : ok ? "open" : ""}`, ok ? "" : "disabled"); };
  open(win("WORLD MAP", `<div class="tabs five">${WORLDS.map((w) => button(`w:${w.id}`, `<span class="wd">${w.short}</span><span class="wn">${w.id}</span>`, w.id === world ? "on" : "", save.worlds[w.id] ? "" : "disabled")).join("")}</div>
    <p class="c" style="color:${W.color}">World ${world}: ${esc(W.name)} ${save.bosses[world - 1] ? `<span class="green">(restored)</span>` : ""}</p><div class="lvs">${list.map(card).join("")}</div>`, { cls: "wide", foot: button("walk", "Go to this map", "hot") + button("back", "Back") }), {
    cls: "shade", back: title, keep, focus: keep ? `[data-act="w:${world}"]` : null,
    act(a) { if (a === "back") { sfx("ui_back"); return title(); } sfx("ui_ok"); if (a === "walk") return app.toMap(world); const [k, v] = a.split(":"); if (k === "w") atlas(+v, true); else app.play(v); },
  });
}

// ---------------------------------------------------------------- Upgrades
export function upgrades(back, { keep = false, bought = null } = {}) {
  const rank = rankOf(), a0 = rankNeeds(rank), a1 = rankNeeds(rank + 1), form = FORMS[formOf()];
  const card = (u) => {
    const n = up(u.id), c = u.costs[n], lock = u.gun !== undefined && !save.weapons.includes(u.gun), pips = u.costs.map((_, k) => `<i class="${k < n ? "on" : ""}"></i>`).join("");
    return `<button type="button" class="up ${!c ? "max" : lock ? "locked" : canBuy(u) ? "" : "poor"} ${bought === u.id ? "bought" : ""}" data-act="buy:${u.id}"><span class="ic">${lock ? icon("lock", 1.6) : art(u.icon)}</span><span class="tx"><b>${lock ? "???" : u.name}</b><span>${lock ? "Find this weapon first." : esc(u.about(n))}</span></span><span class="ft"><span class="pips">${pips}</span><span class="price">${!c ? "MAX" : `${icon("byte")} ${num(c[0])}${c[1] ? ` ${icon("chip")} ${c[1]}` : ""}`}</span></span></button>`;
  };
  open(win("UPGRADES", `<div class="hero"><img class="art" src="${spriteURL(form.id)}" alt=""><div><b>${form.name}</b><span>${esc(form.ability)}. ${maxHearts()} hearts.</span><div class="xp" title="Rank"><i style="width:${Math.round(((save.xp - a0) / (a1 - a0)) * 100)}%"></i></div><span class="dim">Rank ${rank + 1}: every new rank gives a silicon chip</span></div><div class="purse"><span>${icon("byte", 1.4)} ${num(save.bytes)}</span><span>${icon("chip", 1.4)} ${save.chips}</span></div></div>
    <h3>Byte</h3><div class="ups">${UPGRADES.filter((u) => u.gun === undefined).map(card).join("")}</div><h3>AV Gun mastery</h3><div class="ups">${UPGRADES.filter((u) => u.gun !== undefined).map(card).join("")}</div><p class="msg c" role="status">${bought ? `<span class="green">${UPGRADES.find((u) => u.id === bought).name} installed!</span>` : ""}</p>`, { cls: "wide", foot: button("back", "Back", "hot") }), {
    cls: "shade", back, keep, focus: bought ? `[data-act="buy:${bought}"]` : null,
    act(a, b) {
      if (a === "back") { sfx("ui_back"); return back(); } const v = a.split(":")[1], u = UPGRADES.find((q) => q.id === v), c = u.costs[up(v)]; if (buy(u)) { sfx("buy"); return upgrades(back, { keep: true, bought: v }); }
      sfx("ui_no"); const m = root.querySelector(".msg"); m.innerHTML = !c ? `${u.name} is already at its maximum.` : u.gun !== undefined && !save.weapons.includes(u.gun) ? "Find this weapon first. It's hidden in one of the levels." : `<span class="red">You need ${[save.bytes < c[0] ? `${num(c[0] - save.bytes)} more bytes` : "", save.chips < c[1] ? `${c[1] - save.chips} more ${c[1] - save.chips > 1 ? "chips" : "chip"}` : ""].filter(Boolean).join(" and ")}.</span>`; b.after(m); b.focus();
    },
  });
}

// ---------------------------------------------------------------- Settings
let page = "Sound";
const SWITCHES = { shadows: "Traced shadows", lights: "Colored lights", normals: "Surface detail", bloom: "Glow" };
export function options(back, { keep = false, note = "" } = {}) {
  const range = (id, label, v, min, max, step, small = "") => `<label class="set"><span>${label}${small ? `<small>${small}</small>` : ""}</span><input type="range" data-set="${id}" min="${min}" max="${max}" step="${step}" value="${v}" aria-label="${label}"></label>`;
  const toggle = (id, label, on, small = "") => `<div class="set"><span>${label}${small ? `<small>${small}</small>` : ""}</span>${button(`flip:${id}`, on ? "On" : "Off", on ? "sw on" : "sw", `aria-pressed="${on}" aria-label="${label}"`)}</div>`, q = app.quality();
  const body = {
    Sound: () => range("music", "Music", settings.music, 0, 1, 0.05) + range("sfx", "Sound effects", settings.sfx, 0, 1, 0.05) + toggle("muted", "Mute everything", settings.muted),
    Controls: () => ACTIONS.map((a) => `<div class="set"><span>${LABELS[a]}</span>${button(`key:${a}`, esc(keysText(a)), "", `aria-label="Change key for ${LABELS[a]}"`)}</div>`).join("") + `<div class="set"><span>Direction keys<small>${settings.move === "grid" ? "Along the tiles: Up goes up and to the right" : "Like the screen: Up goes straight up"}</small></span>${button("move", settings.move === "grid" ? "Tiles" : "Screen")}</div><p class="dim">The mouse aims, the left button shoots, the right button and the wheel change weapon. Gamepads work too.</p><div class="row">${button("keys", "Restore default keys")}</div>`,
    Touch: () => range("size", "Button size", settings.touch.size, 0.6, 1.8, 0.05) + range("clear", "Button transparency", 1 - settings.touch.alpha, 0, 0.8, 0.05) + `<div class="row">${button("layout", "Edit touch layout")}${button("touch", "Restore default layout")}</div>`,
    Graphics: () => `<div class="tabs five q">${["auto", "low", "medium", "high", "ultra"].map((p) => button(`q:${p}`, p === "auto" ? "Auto" : QUALITY[p].name, settings.quality === p ? "on" : "")).join("")}</div><p class="dim c">${settings.quality === "auto" ? `Auto picked ${QUALITY[app.autoLevel()].name} for this device.` : "Choosing a preset sets all the switches below."}</p>${Object.entries(SWITCHES).map(([k, l]) => toggle(`sw_${k}`, l, !!q[k])).join("")}<div class="set"><span>Particles</span>${button("parts", q.particles < 0.6 ? "Few" : q.particles < 1 ? "Some" : q.particles < 1.4 ? "Many" : "All of them")}</div>`,
    Game: () => (canFullscreen() ? toggle("full", "Full screen", isFullscreen()) : "") + toggle("shake", "Screen shake", settings.shake) + toggle("flashes", "Bright flashes", settings.flashes) + toggle("tips", "Hints while playing", settings.tips) + `<div class="set"><span>Reset progress<small>Deletes your save on this device.</small></span>${button("reset", "Reset", "bad")}</div>`,
  };
  open(win("SETTINGS", `<div class="tabs sets">${Object.keys(body).map((p) => button(`page:${p}`, p, p === page ? "on" : "")).join("")}</div>${body[page]()}<p class="msg c" role="status">${esc(note)}</p>`, { foot: button("back", "Back", "hot") }), {
    cls: "shade", back, keep, focus: keep ? (typeof keep === "string" ? keep : `[data-act="page:${page}"]`) : null,
    act(a, b) {
      const [k, v] = a.split(":"), again = (n) => options(back, { keep: `[data-act="${a}"]`, note: n });
      if (a === "back") { sfx("ui_back"); return back(); } if (k === "page") { page = v; sfx("ui_move"); return options(back, { keep: true }); }
      if (k === "key") { sfx("ui_ok"); b.textContent = "Press a key"; b.blur(); return rebind(v, (n) => { sfx("ui_ok"); again(n); }); }
      if (a === "keys") { resetKeys(); sfx("ui_ok"); return again("Keys restored."); } if (a === "move") { settings.move = settings.move === "grid" ? "screen" : "grid"; storeSettings(); sfx("ui_ok"); return again(); }
      if (a === "touch") { resetTouch(); sfx("ui_ok"); return again("Layout restored."); } if (a === "layout") { sfx("ui_ok"); return app.editTouch(() => options(back, { keep: '[data-act="layout"]' })); }
      if (k === "q") { settings.quality = v; settings.switches = {}; storeSettings(); app.applyQuality(true); sfx("ui_ok"); return again(); }
      if (a === "parts") { const l = [0.4, 0.7, 1, 1.5], n = l.findIndex((x) => x >= q.particles - 0.01); settings.switches.particles = l[(n + 1) % 4]; storeSettings(); app.applyQuality(); sfx("ui_ok"); return again(); }
      if (a === "reset") return confirm("Reset all progress?", "Levels, disks, upgrades and score will be deleted from this device. This can't be undone.", "Delete my save", () => { resetSave(); app.afterReset(); }, () => options(back));
      if (v === "full") { toggleFullscreen().then(() => setTimeout(() => { if (page === "Game" && root.querySelector('[data-act="flip:full"]')) again(); }, 120)); return; }
      if (v.startsWith("sw_")) { settings.switches[v.slice(3)] = !q[v.slice(3)]; storeSettings(); app.applyQuality(); } else if (v === "muted") { setMuted(!settings.muted); app.corner(); } else { settings[v] = !settings[v]; storeSettings(); app.applyFx(); }
      sfx("ui_ok"); again();
    },
  });
  root.querySelectorAll("[data-set]").forEach((el) => el.addEventListener("input", () => { const id = el.dataset.set, v = +el.value; if (id === "size" || id === "clear") { settings.touch[id === "size" ? "size" : "alpha"] = id === "size" ? v : 1 - v; placeTouch(); } else { settings[id] = v; volumes(); if (id === "sfx") sfx("pickup"); } storeSettings(); }));
}

// ---------------------------------------------------------------- Pause
export function pause({ level, resume, restart, leave, focus = null }) {
  // Coming back from a page selects that page's button, so a second press on Back can't hit Resume
  const again = (from) => pause({ level, resume, restart, leave, focus: `[data-act="${from}"]` });
  open(win("PAUSED", `${level ? `<p class="c dim">${esc(level)}</p>` : ""}<div class="col">${button("resume", "Resume", "hot")}${restart ? button("restart", "Restart Level") : button("upgrades", "Upgrades")}${button("options", "Settings")}${canFullscreen() ? button("full", isFullscreen() ? "Leave Full Screen" : "Full Screen") : ""}${restart ? button("leave", "Leave Level") : ""}${button("menu", "Main Menu")}</div>`, { cls: "small", x: "resume" }), {
    cls: "shade", back: resume, resumes: true, focus,
    act(a) {
      sfx("ui_ok"); if (a === "resume") resume(); if (a === "restart") restart(); if (a === "leave") leave(); if (a === "upgrades") upgrades(() => again("upgrades")); if (a === "options") options(() => again("options"));
      if (a === "full") toggleFullscreen().then(() => setTimeout(() => { if (root.querySelector('[data-act="full"]')) again("full"); }, 120)); if (a === "menu") app.toTitle();
    },
  });
}

// ---------------------------------------------------------------- Level complete
export function results(r, { next, replay }) {
  const row = (a, b, k, cls = "") => `<div class="${cls}" style="animation-delay:${k * 0.12}s"><span>${esc(a)}</span><span>${b}</span></div>`; let k = 0;
  const names = r.boss || r.secret ? ["Not a scratch"] : ["Not a scratch", "Deleted everything", `Under ${clock(r.par)}`], rich = UPGRADES.some(canBuy), again = () => results(r, { next, replay });
  open(win(r.boss ? "WORLD RESTORED" : r.secret ? "SECRET AREA CLEARED" : "LEVEL COMPLETE", `<div class="rate"><div class="stamp r${r.rating}">${r.rating}</div><div><b>${esc(levelName(r.id))}</b><p class="dk">${r.held.map((d) => icon(d ? "disk" : "disk_off", 1.6)).join(" ")}</p></div></div>
    <div class="res"><div class="half">${r.lines.map(([t, n]) => row(t, num(n), k++)).join("")}${r.once.map(([t, n]) => row(t, num(n), k++, "gold")).join("")}${row("Total score", num(r.total), k++, "sum")}</div>
    <div class="half">${row("Enemies", `${r.foes[0]}${r.boss ? "" : ` / ${r.foes[1]}`}`, k++)}${row("Time", clock(r.secs), k++)}${row("Best combo", r.best, k++)}${row("Bytes", `${icon("byte")} +${num(r.bytes)}`, k++)}${r.chips ? row("Silicon", `${icon("chip")} +${r.chips}`, k++) : ""}${names.map((n, i) => row(n, r.medals[i] ? icon("star", 1.2) : `<span class="dim">-</span>`, k++)).join("")}</div></div>
    ${r.gun !== undefined ? `<p class="c gold">New weapon: ${WEAPONS[r.gun].name}!</p>` : ""}${r.warp ? `<p class="c gold">A warp to world ${r.warp} is open!</p>` : ""}${r.tip ? `<p class="c">${esc(r.tip)}</p>` : ""}`, { cls: "wide", x: "", foot: button("next", "Continue", "hot") + (replay ? button("replay", "Play again") : "") + (rich ? button("up", "Upgrades") : "") }), {
    cls: "shade", hold: 600, back: next, act(a) { sfx("ui_ok"); if (a === "next") next(); if (a === "replay") replay(); if (a === "up") upgrades(again); },
  });
}

// ---------------------------------------------------------------- Blue screen of death, then Game Over
const stat = (list) => list.map(([a, b]) => `<div><span>${a}</span><span>${b}</span></div>`).join("");
export function bsod(g) {
  const me = open(`<section class="bs" aria-label="Byte has stopped responding"><p class="face" aria-hidden="true">:(</p><h2>BYTE HAS STOPPED RESPONDING</h2><p>${esc(g.joke)}</p><p class="diag" role="status"></p><div class="load"><i></i></div><p class="pc">0% complete</p><p class="dim">Stop code: OUT_OF_LIVES</p></section>`, { cls: "bsod", hold: 500, back: () => { pct = 100; }, act() {} });
  let pct = 0, n = 0; const bar = root.querySelector(".load i"), diag = root.querySelector(".diag"), pc = root.querySelector(".pc"), steps = [...DIAGNOSTICS].sort(() => Math.random() - 0.5);
  root.onclick = () => { if (turn === me && performance.now() > readyAt) pct = 100; };
  const id = setInterval(() => {
    if (turn !== me) return clearInterval(id); pct = Math.min(100, pct + Math.random() * 5.5); const i = Math.min(5, Math.floor(pct / 17)); if (i !== n || !diag.textContent) { n = i; diag.textContent = `${steps[i]}...`; sfx("type"); }
    bar.style.width = `${pct}%`; pc.textContent = pct > 96 && pct < 100 ? "99% complete (it always does this)" : `${Math.floor(pct)}% complete`; if (pct >= 100) { clearInterval(id); root.onclick = null; setTimeout(() => { if (turn === me) gameOver(g); }, 350); }
  }, 75);
}
export function gameOver(g) {
  const again = () => gameOver(g);
  open(`<section class="bs over" aria-label="Game over"><h2 class="t">GAME OVER</h2><p>${esc(g.joke)}</p><div class="st">${stat([["Final score", `<b>${num(g.score)}</b>`], ["World reached", furthestWorld()], ["Levels completed", `${levelsDone()} / 25`], ["Enemies defeated", num(g.kills)], ["Floppy disks", `${g.disks} / 75`], ["Time played", clock(g.time)]])}</div>
    <div class="opts">${button("retry", "&gt; Retry Level", "hot")}${button("map", "&gt; Return to World Map")}${button("submit", "&gt; Submit Score", "", g.score > 0 ? "" : "disabled")}${button("board", "&gt; View Leaderboard")}${button("menu", "&gt; Main Menu")}</div></section>`, {
    cls: "bsod", hold: 400, act(a) { sfx("ui_ok"); if (a === "retry") g.retry(); if (a === "submit") submitScore({ score: g.score, back: again, cls: "bsod" }); if (a === "board") board({ back: again, cls: "bsod" }); if (a === "map") g.map(); if (a === "menu") app.toTitle(); },
  });
}

// ---------------------------------------------------------------- The very end
export function final() {
  const row = [["Final score", num(totalScore())], ["Evolution", FORMS[formOf()].name], ["Worlds restored", `${bossCount()} / 5`], ["Levels completed", `${levelsDone()} / 25`], ["Floppy disks", `${diskCount()} / 75`], ["Secrets found", secretCount()], ["Secret areas", `${SECRETS.filter((s) => done(s.id)).length} / 5`], ["Enemies deleted", num(save.stats.kills)], ["Crashes", num(save.stats.deaths)], ["Time played", clock(save.stats.time)]];
  open(win("SYSTEM RESTORED", `<div class="hero c"><img class="art" src="${spriteURL(FORMS[formOf()].id, "celebrate", 2)}" alt=""></div><p class="c green">Every world is safe. Thank you for playing!</p><div class="res two">${row.map(([a, b], k) => `<div style="animation-delay:${k * 0.1}s"><span>${a}</span><span class="gold">${b}</span></div>`).join("")}</div>
    <p class="c dim">${diskCount() < 75 ? `${75 - diskCount()} floppy disks are still out there. Every level can be replayed.` : "All 75 floppy disks! That's a whole 108 megabytes!"}</p>`, { cls: "wide", x: "", foot: button("submit", "Submit Score", "hot") + button("board", "Leaderboard") + button("map", "Keep Playing") + button("menu", "Main Menu") }), {
    cls: "shade", hold: 500, act(a) { sfx("ui_ok"); if (a === "submit") submitScore({ score: totalScore(), back: final }); if (a === "board") board({ back: final }); if (a === "map") app.toMap(); if (a === "menu") app.toTitle(); },
  });
}

// ---------------------------------------------------------------- Leaderboard
let busy = false;
export function submitScore({ score, back, cls = "shade" }) {
  if (score <= save.submitted) return board({ back, cls, note: `You already sent ${num(save.submitted)}. Beat it to send a new score.` });
  const me = open(win("SUBMIT SCORE", `<p class="c big">${num(score)}</p><form class="name" autocomplete="off"><input type="text" name="nick" maxlength="16" placeholder="Nickname" aria-label="Nickname" value="${esc(settings.name)}" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="send"><button class="hot">Send</button></form><p class="msg" role="status">${NAME_RULE}. Please don't use your real name.</p>`, { cls: "small", foot: button("back", "Back") }), { cls, back, focus: ".row [data-act=back]", act() { sfx("ui_back"); back(); } });
  const form = root.querySelector("form"), field = form.nick, msg = root.querySelector(".msg"), btn = form.querySelector("button"); if (!isTouch()) field.focus();
  form.addEventListener("submit", async (e) => {
    e.preventDefault(); if (busy) return; const { name, error } = checkName(field.value); if (error) { msg.innerHTML = `<span class="red">${esc(error)}</span>`; sfx("ui_no"); return; }
    settings.name = name; storeSettings(); field.blur(); busy = btn.disabled = true; msg.innerHTML = `<span class="spin">*</span> Uploading at 56k...`;
    const entry = { name, score, worlds: bossCount(), levels: levelsDone(), disks: diskCount(), kills: save.stats.kills, seconds: save.stats.time };
    try { const id = await submit(entry); save.submitted = Math.max(save.submitted, score); app.store(); sfx("checkpoint"); if (turn === me) board({ back, cls, mine: id, note: "Score saved!" }); } catch (err) { const id = keepLocal(entry); sfx("ui_no"); if (turn === me) board({ back, cls, mine: id, local: true, note: `${explain(err)} Your score is saved on this device.`, retry: () => submitScore({ score, back, cls }) }); } finally { busy = false; if (btn.isConnected) btn.disabled = false; }
  });
}
export async function board({ back, mine = null, local = false, note = "", retry = null, cls = "shade" }) {
  const can = !retry && totalScore() > save.submitted && back === title;
  const me = open(win("LEADERBOARD", `<p class="msg c" role="status">${esc(note)}</p><div class="list"><p class="c"><span class="spin">*</span> Reading the disk...</p></div>`, { cls: "wide", foot: button("back", "Back", "hot") + (can ? button("submit", "Submit my score") : "") + (retry ? button("retry", "Try again") : button("refresh", "Refresh")) }), {
    cls, back, act(a) { if (a === "submit") { sfx("ui_ok"); return submitScore({ score: totalScore(), back }); } if (a === "retry") return retry(); if (a === "refresh") { sfx("ui_ok"); return board({ back, cls, mine }); } sfx("ui_back"); back(); },
  });
  const box = root.querySelector(".list"); let rows = [], shown = "online";
  if (local) { rows = localScores(); shown = "local"; } else try { rows = await top10(); } catch (e) { if (turn !== me) return; rows = localScores(); shown = "local"; root.querySelector(".msg").textContent = [note, explain(e)].filter(Boolean).join(" "); const b = root.querySelector('[data-act="refresh"]'); if (b) b.textContent = "Try again"; }
  if (turn !== me) return; const date = (d) => (d && !isNaN(d) ? d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "");
  box.innerHTML = `${shown === "local" ? `<p class="c dim">Scores on this device</p>` : ""}${rows.length ? `<table><thead><tr><th class="n">#</th><th>Name</th><th class="n">Score</th><th class="n opt">Worlds</th><th class="n opt">Levels</th><th class="n opt">Disks</th><th class="opt">Date</th></tr></thead><tbody>${rows.map((r, k) => `<tr class="${r.id === mine ? "me" : ""}"><td class="n">${k + 1}</td><td class="who">${esc(r.name)}</td><td class="n">${num(r.score)}</td><td class="n opt">${r.worlds}</td><td class="n opt">${r.levels}</td><td class="n opt">${r.disks}</td><td class="opt">${esc(date(r.date))}</td></tr>`).join("")}</tbody></table>${mine && !rows.some((r) => r.id === mine) ? `<p class="c">Your score is in, but it isn't in the top 10 yet.</p>` : ""}` : `<p class="c">No scores yet. Be the first!</p>`}`;
  box.querySelector(".me")?.scrollIntoView({ block: "nearest" });
}
