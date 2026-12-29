/* Starts everything and moves the game between its screens: main menu, films, world maps and levels. */
import { FORMS, WORLDS, QUALITY, RES_STEPS, SCORE, GAME } from "./config.js";
import { WEAPONS, UPGRADES, DEATH_LINES, levelName, worldOf } from "./data.js";
import { save, settings, loadAll, store, resetSave, loadout, bank, complete, totalScore, formOf, bossCount, diskCount, canBuy, isOpen } from "./save.js";
import { createRenderer, screenX, screenY } from "./gl.js";
import { initView, view, onResize, isTouch, sizeCanvas } from "./view.js";
import { sheet, drop, loaded, useRenderer, models } from "./assets.js";
import { fontSheet } from "./font.js";
import { makeLevel, readyLevel, sheetsOf } from "./levels.js";
import { meshAll, occupancy } from "./world.js";
import { Stage } from "./stage.js";
import { cam, useR, follow, lightsFor, drawStage } from "./draw.js";
import { fx, onFx, stepFx, clearFx } from "./fx.js";
import { initInput, sample, pollPads, releaseAll, keyName, isCapturing } from "./input.js";
import { initTouch, showTouch, editTouch, isEditing, cancelEdit, placeTouch } from "./touch.js";
import { initAudio, sfx, onSound, playMusic, stopMusic, setMuted, hush, audioState } from "./audio.js";
import * as hud from "./hud.js";
import * as menus from "./menus.js";
import { Overworld, useMapRenderer, levelAt, nodeOf, VAULT } from "./overworld.js";
import { Film, useFilmRenderer, clearSets, intro, ending, titleScene } from "./cutscenes.js";
import { evolve, evolutionSheets } from "./evolution.js";
import { setupKeyboardView } from "./keyboardView.js";
import { logoURL } from "./logo.js";
import { enterFullscreen, isFullscreen, toggleFullscreen, canFullscreen } from "./fullscreen.js";
import { icon } from "./icons.js";
const $ = (s) => document.querySelector(s), app = menus.app, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), DT = 1 / 60;
let R = null, mode = "boot", paused = false, wipe = null, stage = null, id = "", map = null, film = null, afterFilm = null, wantFull = true, base = 0, songRate = 1, lost = false;

// ---------------------------------------------------------------- Graphics: presets, switches and slow devices
let auto = "high", resStep = 0;
const guess = () => (isTouch() ? ((navigator.hardwareConcurrency || 4) <= 4 || (navigator.deviceMemory || 4) < 4 ? "low" : "medium") : "high");
app.autoLevel = () => auto;
app.quality = () => {
  const q = { ...QUALITY[QUALITY[settings.quality] ? settings.quality : auto] }, s = settings.switches, full = QUALITY.high;
  if (s.shadows !== undefined) q.shadows = s.shadows ? q.shadows || full.shadows : 0; if (s.lights !== undefined) q.lights = s.lights ? q.lights || 6 : 0; if (s.normals !== undefined) q.normals = !!s.normals; if (s.bloom !== undefined) q.bloom = s.bloom ? q.bloom || full.bloom : 0;
  if (Number.isFinite(s.particles)) q.particles = clamp(s.particles, 0.4, 1.5); return q;
};
app.applyQuality = (fresh) => { if (fresh) { resStep = 0; slow.reset(); } const q = app.quality(); q.res = RES_STEPS[resStep]; view.sharp = q.sharp; sizeCanvas(); R.setQuality(q); R.resize(view.W, view.H); fx.amount = q.particles; redraw = 2; };
app.applyFx = () => { fx.on = settings.shake; };
// Watches the frame rate while playing. When it stays low, the picture gets smaller step by step, and in Auto the preset drops
const slow = {
  n: 0, t: 0, before: 0, give: 0, reset() { this.n = this.t = this.before = this.give = 0; },
  tick(ms) {
    if (ms > 250 || !["play", "map"].includes(mode) || paused || wipe) { this.n = this.t = 0; return; } this.n++; this.t += ms; if (this.t < 2500) return;
    const fps = (this.n * 1000) / this.t; this.n = this.t = 0; this.fps = fps; if (this.give > 1) return; if (this.before) { if (fps < this.before + 3) this.give++; this.before = 0; } // no gain: the device caps its frame rate
    if (fps > 45 || this.give > 1) return; this.before = fps; if (resStep < 2) { resStep++; R.setRes(RES_STEPS[resStep]); } else if (settings.quality === "auto" && auto !== "low") { auto = auto === "high" ? "medium" : "low"; resStep = 0; app.applyQuality(); } else if (resStep < RES_STEPS.length - 1) { resStep++; R.setRes(RES_STEPS[resStep]); } else this.give = 9;
  },
};

// ---------------------------------------------------------------- Moving between screens
// The picture breaks into dark blocks, `then` runs behind them, and they clear up again
function cut(then) { if (wipe) return false; releaseAll(); wipe = { k: 0, then, state: 0, t: 0 }; $("#ui").classList.add("going"); return true; }
function stepWipe(dt) {
  if (!wipe) return; const w = wipe;
  if (w.state === 0 && (w.k += dt * 3.2) >= 1) { w.k = 1; w.state = 1; Promise.resolve().then(w.then).catch(trouble).finally(() => { w.state = 2; $("#ui").classList.remove("going"); $("#loading").hidden = true; last = 0; }); }
  if (w.state === 1 && (w.t += dt) > 0.5) $("#loading").hidden = false;
  if (w.state === 2 && (w.k -= dt * 2.8) <= 0) wipe = null;
}
function trouble(e) { console.error(e); setMode("menu"); menus.confirm("Download failed", "A file of the game couldn't be loaded. Check your connection and try again.", "Main menu", app.toTitle, () => app.toMap(), "World map"); }
function setMode(m) {
  mode = m; paused = false; hush(false); document.body.dataset.mode = m; $("#corner").hidden = !["play", "map"].includes(m); $("#mapbar").hidden = m !== "map"; hud.showHud(m === "play"); $("#film").hidden = m !== "film";
  if (m !== "film" && m !== "title") film = null; if (m !== "play") stage = null; showTouch(m === "play", formOf() >= 2); placeTouch();
}
app.store = store; app.corner = corner;
app.newGame = () => { goFull(); resetSave(); save.started = true; store(); roll(intro, {}, () => { save.intro = true; store(); return showMap(1, "in", ["1"]); }); };
app.toMap = (w) => { goFull(); cut(() => (w && w !== save.pos.world ? showMap(w, "in") : showMap())); };
app.toTitle = () => { leaveLevel(); cut(showTitle); };
app.play = (level) => { goFull(); save.pos = { world: worldOf(level), node: nodeOf(level) }; startLevel(level); };
app.afterReset = () => { stage = null; cut(showTitle); };
app.editTouch = (done) => { $("#ui").inert = true; showTouch(true, true); placeTouch(); editTouch(() => { $("#ui").inert = false; showTouch(false, formOf() >= 2); done(); }); };
async function showTitle() { leaveLevel(); menus.close(); const f = new Film(titleScene); await f.start(); setMode("title"); film = f; menus.title(); playMusic("menu"); tidy(["environment/", "enemies/enemies_w1"]); }
async function showMap(world = save.pos.world, node = save.pos.node, news = []) {
  menus.close(); if (!save.worlds[world]) { world = 1; node = "in"; } const lv = await map.enter(world, node, news); terrain(lv); clearFx(); setMode("map"); store(); bar(true); playMusic("map"); tidy([`environment/${WORLDS[world - 1].props}`, "enemies/"]);
  const seen = (save.portals[`seen${world}`] ||= 0); if (!seen) { save.portals[`seen${world}`] = 1; store(); card(`World ${world}`, WORLDS[world - 1].name); }
}
function card(small, big) { const c = $("#card"); c.innerHTML = `<p>${small}</p><h2>${big}</h2>`; c.hidden = false; hud.fit(c.querySelector("h2")); c.classList.remove("go"); void c.offsetWidth; c.classList.add("go"); clearTimeout(card.t); card.t = setTimeout(() => (c.hidden = true), 3300); }
// Terrain of a level or map, built once and kept with it
function terrain(lv) { R.setTerrain((lv.meshes ??= meshAll(lv)), (lv.occ ??= occupancy(lv)), lv.w, lv.d, lv.h); }
// Pictures of other worlds leave the graphics memory. They come back when they're needed
function tidy(keep) { for (const k of loaded()) if (/^(bosses|enemies|environment)\/|\/evolution_/.test(k) && !keep.some((p) => k.startsWith(p))) drop(k); const me = `characters/character_${FORMS[formOf()].id}`; for (const k of loaded()) if (k.startsWith("characters/character_") && k !== me) drop(k); }
function roll(script, args, then) { cut(async () => { menus.close(); const f = new Film(script, args); await f.start(); setMode("film"); film = f; afterFilm = then; }); }
function endFilm() { if (mode !== "film" || wipe || !film) return; const f = afterFilm; cut(async () => { film?.close(); clearSets(); await f(); }); }

// ---------------------------------------------------------------- Levels
const songOf = (lv) => (lv.id[0] === "s" ? "secret" : lv.boss ? null : `world${lv.world}`);
const labelOf = (lv) => (lv.id[0] === "s" ? `SECRET ${lv.world}` : lv.boss ? `BOSS ${lv.world}` : `LEVEL ${lv.world}-${((+lv.id - 1) % 5) + 1}`);
function startLevel(name) {
  cut(async () => {
    leaveLevel(); menus.close(); const lv = await makeLevel(name), load = loadout(name); await Promise.all([readyLevel(lv), sheet(`characters/character_${load.name}`)]); terrain(lv); clearFx(); id = name; setMode("play"); stage = new Stage(lv, load, hear); base = totalScore() - (save.levels[name]?.best || 0);
    hud.resetHud(); if (lv.boss) hud.bossName(WORLDS[lv.world - 1].bossName); follow(stage.p, 0, view, { snap: true }); releaseAll(); songRate = 1; const song = songOf(lv); song ? playMusic(song) : stopMusic(0.5); card(labelOf(lv), levelName(name));
    tidy([`environment/${WORLDS[lv.world - 1].props}`, "environment/", ...sheetsOf(lv)]); const f = load.form, told = save.portals.told || 0;
    if (f > told) { save.portals.told = f; store(); setTimeout(() => stage && hud.note(words(FORMS[f].perk), "good", 6), 2600); }
  });
}
// Leaving halfway: the player keeps bytes, disks and other finds, but not the points
function leaveLevel() { if (stage && mode === "play" && !stage.gone) { bank(id, stage); stage.gone = true; store(); } }
function scoreNow() { const t = stage.tally || { disks: 0, secrets: 0 }, run = Math.max(0, stage.points - t.disks * SCORE.disk - t.secrets * SCORE.secret), best = save.levels[id]?.best || 0; return totalScore() + Math.max(0, run - best); }
function died() {
  stage.gone = "wait"; save.stats.deaths++; bank(id, stage); if (save.lives > 1) { save.lives--; store(); return cut(() => { stage.respawn(); stage.gone = false; clearFx(); hud.hush(); follow(stage.p, 0, view, { snap: true }); const s = songOf(stage.level); s ? playMusic(s) : stopMusic(0.2); hud.note(`${save.lives === 1 ? "Last life! No pressure." : `${save.lives} lives left.`} Safe mode is on until you move.`, "bad", 3.4); }); }
  // Out of lives
  const g = { score: scoreNow(), kills: save.stats.kills, disks: diskCount(), time: save.stats.time, joke: DEATH_LINES[Math.floor(Math.random() * DEATH_LINES.length)], retry: () => startLevel(id), map: () => cut(() => showMap()) };
  save.lives = GAME.lives; store(); stage.gone = true; paused = false; showTouch(false); $("#corner").hidden = true; hud.showHud(false); sfx("gameOver"); playMusic("bsod"); fx.glitch = 1; menus.bsod(g);
}
function finished() {
  const s = stage, w = s.level.world; if (s.over === "portal") { save.portals[s.to] = true; bank(id, s); s.gone = true; save.pos = { world: worldOf(s.to), node: "s" }; store(); return startLevel(s.to); }
  const next0 = nextOf(id), was = next0 && isOpen(next0), firstBoss = s.level.boss && !save.bosses[w - 1], r = complete(id, s); s.gone = true; showTouch(false); $("#corner").hidden = true; hud.showHud(false);
  const news = []; if (next0 && !was && isOpen(next0)) news.push(nodeOf(next0)); if (id === "24" && bossCount() < 4) r.tip = "The Digital Corruption is sealed in. Beat the bosses of worlds 1 to 4 to break the lock."; if (id.endsWith("3") || id.endsWith("8")) news.push("vault");
  const go = () => {
    if (s.level.boss) { const to = firstBoss ? formOf() : Math.max(1, Math.min(w, formOf())), film = { from: to - 1, to, world: w }; return roll(evolve, film, () => (w === 5 ? nextFilm(ending, {}, theEnd) : firstBoss ? showMap(w + 1, "in", ["1"]) : showMap(w, "b"))); }
    if (r.warp && r.first) return cut(() => showMap(r.warp, "in", ["1"])); cut(() => showMap(w, nodeOf(id), news));
  };
  if (s.level.boss) for (const k of evolutionSheets(firstBoss ? formOf() : Math.max(1, Math.min(w, formOf())), w)) sheet(k).catch(() => {}); // the film starts without a wait
  stopMusic(0.4); menus.results(r, { next: go, replay: s.level.boss ? null : () => startLevel(id) });
}
const nextOf = (n) => (n[0] === "s" || +n % 5 === 0 ? null : String(+n + 1).padStart(2, "0"));
async function nextFilm(script, args, then) { const f = new Film(script, args); await f.start(); film = f; setMode("film"); film = f; afterFilm = then; }
async function theEnd() { save.ended = true; store(); await showTitle(); setMode("title"); playMusic("ending"); menus.final(); }

// ---------------------------------------------------------------- What happened in the level: effects, sounds, messages
// Hints name the player's own keys, or the buttons on a touch screen
export function words(t) {
  const k = settings.keys, n = (a) => keyName(k[a][0]); if (isTouch()) return t.replace("the arrow keys or WASD", "the joystick on the left").replace("the left mouse button or X", "the SHOOT button");
  return t.replace("the arrow keys or WASD", `${["up", "left", "down", "right"].map(n).join(" ")} or the arrow keys`).replace("mouse button or X", `mouse button or ${n("fire")}`).replace(/press (Jump|Dash)/g, (_, q) => `press ${n(q.toLowerCase())}`);
}
function hear(name, d, s) {
  onFx(name, d); onSound(name, d, s.p); if (!stage && name !== "placed") return;
  switch (name) {
    case "take": taken(d); break; case "life": save.lives = Math.min(GAME.maxLives, save.lives + 1); store(); hud.note("EXTRA LIFE!", "good"); break;
    case "check": bank(id, s); hud.note("Checkpoint. Game saved.", "good"); break;
    case "sign": if (settings.tips) hud.say("README.TXT", words(d.text), { icon: "disk", time: 7, key: d }); break; case "talk": hud.say(d.who, words(d.text), { time: 6, key: d.o }); break;
    case "secret": hud.note(`SECRET FOUND: ${d.name || "a hidden corner"}`, "good", 3); break; case "comboEnd": if (d >= 10) hud.note(`${d} COMBO! ${d >= 35 ? "UNSTOPPABLE!" : d >= 20 ? "Task killer!" : "Nice!"}`, "good"); break;
    case "fight": hud.note("AMBUSH! Delete them all!", "bad"); break; case "cleared": hud.note("Area clean!", "good"); break; case "locked": hud.note("Locked. A USB key would help.", ""); break;
    case "rise": hud.note("It's rising! CLIMB!", "bad", 3); playMusic(songOf(s.level), { rate: (songRate = 1.15) }); break; case "swap": hud.note(WEAPONS[s.p.weapon].name, "", 1); break; case "lock": hud.note("Weapon locked for a moment!", "bad", 1.6); break;
    case "bossIntro": { $("#card").hidden = true; const W = WORLDS[s.level.world - 1]; hud.banner(W.bossName, W.bossLine); stopMusic(0.3); break; }
    case "bossStart": hud.banner(""); playMusic(s.level.world === 5 ? "final" : "boss"); break; case "bossPhase": playMusic(s.level.world === 5 ? "final" : "boss", { rate: 1 + 0.07 * (d.phase || 1) }); break;
    case "bossDying": stopMusic(0.1); break; case "bossMorph": hud.note("...it isn't over.", "bad", 3); stopMusic(0.2); break; case "bossSecond": hud.bossName("THE CORRUPTION'S CORE"); playMusic("final", { rate: 1.12 }); break;
    case "win": if (d === "goal") { if (!s.level.boss) stopMusic(0.2); sfx("levelComplete"); } else sfx("warp"); hud.hush(); store(); break; case "die": stopMusic(0.3); hud.hush(); hud.banner(""); break;
    case "bossDead": sfx("levelUp"); break;
  }
}
function taken({ what, n, old }) {
  const w = what === "gun" ? WEAPONS[n] : null; if (w) return hud.note(`NEW WEAPON: ${w.name}! ${w.about}${isTouch() ? "" : ` ${keyName(settings.keys.next[0])} changes weapon.`}`, "good", 5);
  if (what === "floppy") return hud.note(old ? "You already have this disk." : `FLOPPY DISK ${stage.disks.filter(Boolean).length} OF 3`, "good"); if (old) return;
  const t = { heart_max: "HEART SECTOR! One more heart, for good.", fragment: "DATA FRAGMENT! Turned into a silicon chip.", armor: "FIREWALL PLATE! It takes one hit for you.", star: "FIREWALL FEVER! Nothing can hurt you!", usb_key: "USB KEY! It fits on the third try." }[what]; if (t) hud.note(t, "good", what === "heart_max" ? 4 : 2.4);
}

// ---------------------------------------------------------------- Pause and corner buttons
function pause() {
  if (paused || wipe || menus.isOpen() || isEditing()) return;
  if (mode === "play" && stage && !stage.over) { paused = true; hush(true); releaseAll(); showTouch(false); sfx("ui_back"); menus.pause({ level: `${labelOf(stage.level)}: ${levelName(id)}`, resume, restart: () => { leaveLevel(); startLevel(id); }, leave: () => { leaveLevel(); cut(() => showMap()); } }); }
  else if (mode === "map") { paused = true; hush(true); sfx("ui_back"); menus.pause({ resume }); }
}
function resume() { if (isEditing() || !["play", "map"].includes(mode)) return; menus.close(); paused = false; hush(false); releaseAll(); showTouch(mode === "play"); if (mode === "map") bar(true); }
function corner() { const m = $("#corner [data-a=mute]"), f = $("#corner [data-a=full]"); m.setAttribute("aria-pressed", settings.muted); m.setAttribute("aria-label", settings.muted ? "Turn sound on" : "Mute sound"); f.setAttribute("aria-pressed", isFullscreen()); f.setAttribute("aria-label", isFullscreen() ? "Leave full screen" : "Full screen"); }
// Full screen starts with the first press. A player who leaves it on purpose isn't pushed back in
function goFull() { if (wantFull && !isFullscreen()) enterFullscreen().then((ok) => ok && navigator.keyboard?.lock?.(["Escape"]).catch(() => {})); }

// ---------------------------------------------------------------- World map
let barKey = "";
function bar(force) {
  const n = map.walk ? "walk" : map.node, worlds = [1, 2, 3, 4, 5].filter((w) => save.worlds[w]), k = [map.world, n, save.bytes, save.lives].join(); if (k === barKey && !force) return; barKey = k; const i = map.info(), w = map.world;
  $("#mapbar").innerHTML = `<div class="info"><b>${i.title}</b><span>${i.name}</span><small>${i.disks && !i.locked ? i.disks.map((d) => icon(d ? "disk" : "disk_off")).join("") + " " : ""}${(i.medals || []).map((m) => (m ? icon("star") : "")).join("")} ${i.note}</small></div><div class="purse"><span>${icon("life")} ${save.lives}</span><span>${icon("byte")} ${save.bytes.toLocaleString("en-US")}</span><span>${icon("chip")} ${save.chips}</span></div>
    <div class="btns">${worlds.length > 1 ? `<button type="button" data-a="prev" aria-label="Previous world" ${worlds.some((q) => q < w) ? "" : "disabled"}>&lt;</button><button type="button" data-a="next" aria-label="Next world" ${worlds.some((q) => q > w) ? "" : "disabled"}>&gt;</button>` : ""}<button type="button" data-a="up">Upgrades${UPGRADES.some(canBuy) ? `<span class="gold"> !</span>` : ""}</button><button type="button" class="hot" data-a="go" ${i.act && !map.walk ? "" : "disabled"}>${i.act || "Closed"}</button></div>`;
  requestAnimationFrame(() => { map.pad = ($("#mapbar").offsetHeight || 0) / view.css; });
}
function mapPress(a) {
  if (wipe || paused || map.walk) return; const w = map.world, n = map.node, lv = levelAt(w, n);
  if (a === "up") { sfx("ui_ok"); paused = true; return menus.upgrades(resume); }
  if (a === "prev" || a === "next") { const d = a === "next" ? 1 : -1; let q = w + d; while (q > 0 && q < 6 && !save.worlds[q]) q += d; if (save.worlds[q]) { sfx("ui_ok"); cut(() => showMap(q, d > 0 || !save.bosses[q - 1] ? "in" : "out")); } return; }
  if (a !== "go") return; const i = map.info(); if (!i.act) return sfx("ui_no");
  if (lv) { sfx("ui_ok"); store(); map.pose = "celebrate"; return startLevel(lv); }
  if (n === "shop") { sfx("ui_ok"); paused = true; return menus.upgrades(resume); }
  if (n === "save") { save.lives = Math.max(save.lives, GAME.lives); store(); sfx("checkpoint"); card("Game saved", `${save.lives} lives, ready to go`); return bar(true); }
  if (n === "vault") { if (diskCount(w) < VAULT.need) { sfx("locked"); return card("The vault stays shut", `${VAULT.need - diskCount(w)} more floppy disks from this world`); } save.portals[`vault${w}`] = 1; save.bytes += VAULT.bytes; save.chips += VAULT.chips; store(); sfx("chest"); sfx("levelUp"); card("Vault opened!", `+${VAULT.bytes} bytes, +${VAULT.chips} silicon chips`); return bar(true); }
  if (n === "out") { sfx("warp"); return w === 5 ? roll(ending, {}, theEnd) : cut(() => showMap(w + 1, "in")); } if (n === "in" && w > 1) { sfx("warp"); cut(() => showMap(w - 1, save.bosses[w - 2] ? "out" : "in")); }
}

// Every key, button and gamepad press lands here
function press(a, e) {
  if (isCapturing()) return; if (isEditing()) { if (a === "pause" || a === "back") cancelEdit(); return; }
  if (mode === "ready") { e?.preventDefault(); return begin(); } if (menus.isOpen()) return menus.key(a, e);
  if (mode === "film") { if (a === "pause") endFilm(); else if (!e || (e.target.id !== "skip" && !e.repeat)) film?.tap(); return; }
  if (a === "pause") return pause();
  if (mode === "play" && stage?.cut && stage.boss) { stage.boss.skip = true; return; } if (mode === "play" && a === "act" && !paused) return hud.hush();
  if (mode === "map" && !paused && !wipe) {
    if (e?.target.closest?.("#mapbar, #corner") && (a === "act" || a === "jump")) return; // the button handles it
    const d = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] }[a]; if (d) map.move(...d); else if (["act", "jump", "fire"].includes(a)) mapPress("go"); else if (a === "next") mapPress("next"); else if (a === "prev") mapPress("prev");
  }
}

// ---------------------------------------------------------------- Loop
// The mouse aims at what lies under it, at the height of Byte's gun
function aimAt(mx, my) { const p = stage.p, X = (mx / view.css - view.W / 2 + cam.x - screenX(p.x, p.y)) / 32, Y = (my / view.css - view.H / 2 + cam.y - screenY(p.x, p.y, p.z + 0.5)) / 16; return Math.abs(X) + Math.abs(Y) < 0.05 ? null : { x: (X + Y) / 2, y: (Y - X) / 2 }; }
function step() {
  if (paused) return;
  if (mode === "map") { map.step(DT); bar(); stepFx(DT); } if ((mode === "film" || mode === "title") && film && !(wipe && wipe.state === 1)) { film.step(DT); stepFx(DT); if (film.done && mode === "film") endFilm(); }
  if (mode === "play" && stage && (!wipe || wipe.state === 2)) {
    if (stage.gone) { stepFx(DT); sample(); return; } stage.step(sample(aimAt), DT); stepFx(DT); hud.stepHud(DT, () => sfx("type_pip", 0.7)); camera(DT); if (stage.over === "dead" && stage.overT > 1.5) died(); else if (stage.over && stage.over !== "dead" && stage.overT > (stage.over === "portal" ? 0.9 : 2.1)) finished();
  }
}
function camera(dt) {
  const s = stage, b = s.boss; if (b?.focus) return follow({ x: b.focus.x, y: b.focus.y, z: b.focus.z ?? b.z0, vx: 0, vy: 0, ground: true }, dt * 0.45, view, { cut: false });
  let dx = 0, dy = 0; if (b && b.hp > 0 && s.flags.boss === "fight") { const w = view.W, h = view.H; dx = clamp((screenX(b.x, b.y) - screenX(s.p.x, s.p.y)) * 0.42, -w * 0.27, w * 0.27); dy = clamp((screenY(b.x, b.y, b.z0 + 0.8) - screenY(s.p.x, s.p.y, s.p.z + 0.6)) * 0.45, -h * 0.25, h * 0.16); } follow(s.p, dt, view, { dx, dy });
}
let last = 0, acc = 0, redraw = 2, frames = 0;
function frame(now) {
  requestAnimationFrame(frame); if (document.hidden || mode === "boot" || lost) { last = now; return; } const ms = last ? now - last : 16.7; last = now; slow.tick(ms); acc += Math.min(100, ms); pollPads(); stepWipe(Math.min(0.05, ms / 1000)); if (mode === "boot") return;
  let n = 0; while (acc >= 1000 / 60 - 0.5 && n++ < 6) { acc = Math.max(0, acc - 1000 / 60); step(); } if (paused && !wipe && --redraw < 0 && frames++ % 12) return; draw();
}
function draw() {
  const fade = wipe ? wipe.k : 0; $("#ui").style.setProperty("--fade", fade);
  if ((mode === "film" || mode === "title" || mode === "ready") && film) { film.wipe = fade; const nav = mode !== "film"; film.off = nav ? (view.portrait ? { x: 0, y: view.H * (mode === "ready" ? 0.02 : 0.2) } : { x: mode === "ready" ? 0 : -view.W * 0.17, y: 0 }) : { x: 0, y: 0 }; film.draw(view); return; }
  const glitch = settings.flashes ? fx.glitch : fx.glitch * 0.3, f = fx.flash, tint = f && settings.flashes ? [...f.c, f.a * (1 - f.t / f.life)] : undefined;
  if (mode === "map" && map?.lv) { map.draw(view); R.end({ fade, vignette: 0.9 }); return; }
  if (mode === "play" && stage) { cam.zoom = 1; const e = stage.level.env; R.begin(cam, { ...e, lights: lightsFor(stage), fogZ: e.fogZ ?? 1.9 }, stage.t); drawStage(stage, view); R.end({ fade, glitch, tint, vignette: 0.9 }); if (!stage.gone) hud.drawHud(stage, { label: labelOf(stage.level), base, lives: save.lives }); }
}

// ---------------------------------------------------------------- Start
function begin() { if (mode !== "ready") return; goFull(); sfx("boot"); $("#press").remove(); mode = "title"; document.body.dataset.mode = "title"; menus.title(); playMusic("menu"); }
function makeRenderer() { R = createRenderer($("#game")); if (!R) return false; useRenderer(R); useR(R); useMapRenderer(R); useFilmRenderer(R); R.sheet("font", fontSheet()); app.applyQuality(); return true; }
function fail(text) { $("#bootmsg").textContent = text; const b = document.createElement("button"); b.textContent = "Try again"; b.onclick = () => location.reload(); $("#boot").append(b); }
async function boot() {
  loadAll(); auto = guess(); app.applyFx(); initView($("#game")); initAudio(); menus.initMenus(); hud.initHud(); hud.showHud(false); setupKeyboardView(".scroller");
  try { if (!makeRenderer()) return fail("This game needs WebGL 2, which this browser doesn't offer. Updating the browser usually helps."); } catch (e) { console.error(e); return fail("The graphics couldn't start on this device."); }
  initInput({ isPlaying: () => mode === "play" && !paused && !menus.isOpen() && !isEditing(), press }); initTouch(); corner(); map = new Overworld();
  onResize(() => { R.resize(view.W, view.H); redraw = 2; if (mode === "title" && menus.isOpen() && $(".desk")) menus.title(); if (mode === "map") bar(true); });
  for (const e of ["fullscreenchange", "webkitfullscreenchange"]) document.addEventListener(e, () => { corner(); if (isFullscreen()) wantFull = true; else { wantFull = false; if (mode === "play") pause(); } });
  document.addEventListener("visibilitychange", () => { if (document.hidden) { store(); if (mode === "play") pause(); } }); window.addEventListener("pagehide", store);
  // The graphics chip can be taken away, for example when a phone sleeps for long. Everything is rebuilt when it's back
  $("#game").addEventListener("webglcontextlost", (e) => { e.preventDefault(); lost = true; if (mode === "play") pause(); });
  $("#game").addEventListener("webglcontextrestored", async () => { makeRenderer(); clearSets(); if (stage) { await readyLevel(stage.level); terrain(stage.level); } else if (mode === "map") { terrain(await map.enter(map.world, map.node)); } else if (film) { const f = mode === "film" ? film : null; if (f) { lost = false; return endFilm(); } film = new Film(titleScene); await film.start(); } lost = false; redraw = 2; });
  $("#corner").addEventListener("click", (e) => { const b = e.target.closest("button"), a = b?.dataset.a; if (!b || b.disabled) return; if (a === "pause") paused && menus.isOpen() ? resume() : pause(); if (a === "mute") { setMuted(!settings.muted); corner(); sfx("ui_ok"); } if (a === "full") toggleFullscreen().then(corner); b.blur(); });
  if (!canFullscreen()) $("#corner [data-a=full]").title = "This browser has no full screen. The game already fills the page.";
  $("#mapbar").addEventListener("click", (e) => { const b = e.target.closest("button"); if (b && !b.disabled) mapPress(b.dataset.a); }); $("#skip").addEventListener("click", (e) => { e.stopPropagation(); sfx("ui_back"); endFilm(); });
  // Taps on the picture: start, next line, or walk on the map
  window.addEventListener("click", (e) => { if (e.target.closest?.("button, a, .panel, #mapbar, #touchbar")) return; if (mode === "ready") begin(); else if (mode === "film") film?.tap(); else if (mode === "play" && stage?.cut && stage.boss) stage.boss.skip = true; else if (mode === "map" && !paused && !wipe && !menus.isOpen()) { if (map.tap(e.clientX / view.css, e.clientY / view.css, view.W, view.H) === "enter") mapPress("go"); } });
  try {
    const need = ["characters/npcs", "objects/objects", "items/items", "effects/effects", `characters/character_${FORMS[formOf()].id}`, "enemies/enemies_w1", "environment/props_mb", "environment/props_gpu"]; let n = 0; const tick = () => { $("#boot i").style.width = `${Math.round((++n / (need.length + 2)) * 100)}%`; };
    await Promise.all(need.map((k) => sheet(k).then(tick))); await document.fonts?.load?.('16px "Byte Size"').catch(() => {}); tick(); film = new Film(titleScene); await film.start(); tick();
  } catch (e) { console.error(e); return fail("Some files didn't load. Check your connection."); }
  $("#boot").remove(); $("#press").insertAdjacentHTML("afterbegin", `<img src="${logoURL(view.portrait)}" alt="Byte Size Ver. 2.0">`); $("#press").hidden = false; $("#press span").textContent = isTouch() ? "TAP TO START" : "PRESS ANY KEY"; mode = "ready"; document.body.dataset.mode = "ready"; requestAnimationFrame((t) => { last = t; frame(t); });
}
// For the browser tests in tests/
Object.defineProperty(window, "byteSize2", { value: { card, get mode() { return mode; }, get stage() { return stage; }, get map() { return map; }, get film() { return film; }, get paused() { return paused; }, get wipe() { return wipe; }, get id() { return id; }, get R() { return R; }, get auto() { return auto; }, get resStep() { return resStep; }, slow, save, settings, view, app, cam, fx, hud, menus, models, audioState, store, step, draw, startLevel, endFilm, mapPress, showMap: (...a) => cut(() => showMap(...a)), roll, films: { intro, evolve, ending } } });
boot();
