/* Starts everything and moves the game between its screens: title, cutscenes, world map and levels. */
import { GAME, FORMS, WORLDS, SCORE } from "../config.js";
import { MAPS, WEAPONS, WEAPON_ITEM, UPGRADES } from "./data.js";
import { save, settings, loadAll, store, resetSave, loadout, bank, complete, runPoints, totalScore, formOf, diskCount, disksOf, nodeState, canBuy } from "./save.js";
import { loadAssets, images, drawSprite, sprites, forget } from "./assets.js";
import { drawText } from "./font.js";
import { Stage } from "./stage.js";
import { LevelArt, Camera } from "./render.js";
import { Fx } from "./fx.js";
import { Hud } from "./hud.js";
import { initView, view, onResize, isTouch } from "./view.js";
import { initInput, sample, idle, pollPads, releaseAll, keyName, isCapturing } from "./input.js";
import { initTouch, showTouch, editTouch, isEditing, cancelEdit, placeTouch } from "./touch.js";
import { initAudio, sfx, playMusic, stopMusic, setMuted, hush, audioState } from "./audio.js";
import { setupKeyboardView } from "./keyboardView.js";
import { enterFullscreen, isFullscreen, toggleFullscreen, canFullscreen } from "./fullscreen.js";
import { showLogo, hideLogo } from "./logo.js";
import { Overworld, BONUS_NAMES, levelName } from "./overworld.js";
import { Cinema, intro, ending } from "./cinema.js";
import { evolve } from "./evolution.js";
import * as menus from "./menus.js";

const $ = (s) => document.querySelector(s);
const BOSS_OF = { trojan_horse: 0, email_scam: 1, binary_code: 2, hacker_virus: 3, master_virus: 4 };
const JOKES = ["Have you tried turning Byte off and on again?", "This crash was brought to you by Crash.", "Tip: enemies hurt. Consider not touching them.", "Collecting error report... Nobody will read it.", "Don't worry. We backed you up. Probably.", "0% complete. Please don't turn off your hero.", "If you see this screen again, that's twice."];
let mode = "boot", paused = false, t = 0, wipe = null, flash = 0;
let stage = null, art = null, cam = null, id = "", from = 0, map = null, film = null, afterFilm = null, wantFull = true, safe = { t: 0, l: 0, r: 0 };
const fx = new Fx(), hud = new Hud(), files = {};
let index = null;

// ---------------------------------------------------------------- Moving between screens
// Closes a blocky iris, runs `then` in the dark, and opens it again
function cut(then, x = view.W / 2, y = view.H / 2) { if (wipe) return; releaseAll(); wipe = { t: 0, x, y, then, wait: false }; }
function stepWipe() {
  if (!wipe) return;
  if (wipe.wait) return;
  wipe.t++;
  if (wipe.t === 20) { const w = wipe; w.wait = true; Promise.resolve(w.then()).catch(trouble).finally(() => { w.wait = false; w.x = view.W / 2; w.y = view.H / 2; if (stage && mode === "play") { w.x = stage.px - cam.x; w.y = stage.py - cam.y; } }); }
  if (wipe?.t >= 42) wipe = null;
}
function trouble(e) {
  console.error(e);
  menus.confirm("Download failed", "A level file couldn't be loaded. Check your connection and try again.", "Main menu", app.toTitle, () => app.toMap(), "World map");
}
function setMode(m) {
  mode = m; paused = false; hush(false);
  document.body.dataset.mode = m;
  $("#corner").hidden = !["play", "map"].includes(m);
  $("#mapbar").hidden = m !== "map";
  $("#skip")?.remove();
  showTouch(m === "play");
  placeTouch();
  $("#corner [data-a=pause]").setAttribute("aria-label", "Pause");
}
const app = menus.app;
app.store = store;
app.corner = corner;
app.newGame = () => { goFull(); resetSave(); save.started = true; store(); play_film(intro, {}, () => { save.intro = true; store(); showMap(1, "s", ["1"]); }); };
app.toMap = () => { goFull(); cut(() => showMap()); };
app.toTitle = () => { leaveLevel(); cut(showTitle); };
app.play = (level) => { goFull(); const n = /^\d/.test(level) ? String(((+level - 1) % 5) + 1) : level.startsWith("boss") ? "b" : "+", w = /^\d/.test(level) ? Math.floor((+level - 1) / 5) + 1 : +level.split("_")[1]; map.enter(w, n); startLevel(level); };
app.afterReset = () => { stage = null; map.enter(1, "s"); cut(showTitle); };
app.editTouch = (done) => { $("#ui").inert = true; showTouch(true); placeTouch(); editTouch(() => { $("#ui").inert = false; showTouch(false); done(); }); };

function showTitle() { setMode("title"); stage = null; menus.title(); playMusic("menu"); }
function showMap(world = save.pos.world, node = save.pos.node, news = []) {
  menus.close(); setMode("map"); stage = null; releaseAll();
  map.enter(world, node, news);
  store(); bar(true);
  playMusic("map");
}
function play_film(script, args, then) {
  cut(() => {
    menus.close(); setMode("film"); stage = null;
    film = new Cinema(script, args); afterFilm = then;
    const b = document.createElement("button");
    b.id = "skip"; b.className = "skip"; b.type = "button"; b.textContent = "Skip"; b.onclick = (e) => { e.stopPropagation(); sfx("ui_back"); endFilm(); };
    document.body.append(b);
  });
}
function endFilm() { if (mode !== "film" || wipe || !film) return; const f = afterFilm; cut(() => { film = null; f(); }); }

// ---------------------------------------------------------------- Levels
async function loadLevel(name) {
  index ??= await getJSON("maps/index.json");
  return (files[name] ??= await getJSON(index.find((l) => l.id === name).file));
}
async function getJSON(path) {
  for (let n = 0; ; n++) try { const r = await fetch(new URL(`../${path}`, import.meta.url)); if (!r.ok) throw new Error(`${r.status} ${path}`); return await r.json(); } catch (e) { if (n >= 2) throw e; await new Promise((ok) => setTimeout(ok, 500)); }
}
const labelOf = (l) => (l.warp ? "WARP ZONE" : l.bonus ? "BONUS ROOM" : l.boss ? `WORLD ${l.world} BOSS` : `WORLD ${l.world}-${((+l.id - 1) % 5) + 1}`);
const songOf = (l) => (l.boss ? null : l.warp || l.bonus ? "bonus" : `world${l.world}`);
function startLevel(name, warpFrom = 0) {
  cut(async () => {
    const level = await loadLevel(name);
    menus.close();
    id = name; from = warpFrom;
    stage = new Stage(level, loadout(name));
    if (level.warp) stage.warpNames = MAPS[from].to.map((w) => `WORLD ${w}`);
    art = new LevelArt(stage); cam = new Camera(); cam.follow(stage, view.W, view.H, true);
    fx.clear(); hud.reset(); flash = 0;
    setMode("play"); releaseAll();
    const song = songOf(level);
    song ? playMusic(song) : stopMusic(0.5);
  });
}
// Leaving halfway: the player keeps bytes, disks and other finds, but not the points
function leaveLevel() { if (stage && mode === "play" && stage.over !== "gone") { bank(id, stage); store(); stage.over = "gone"; } }
// The score if the game ended right now. Uses the same limits as totalScore()
function scoreNow() { const best = save.levels[id]?.best || 0, d = stage.newDisks.filter(Boolean).length; return totalScore() - best + Math.max(best, id === "warp_room" ? 0 : runPoints(stage)) + d * SCORE.disk + (d && stage.disksHeld.every(Boolean) ? SCORE.allDisks : 0) + stage.newSecrets.length * SCORE.secret; }

function gameOver() {
  save.stats.deaths++; store();
  stage.over = "shown";
  const go = (f) => () => { leaveLevel(); f(); };
  sfx("gameOver"); playMusic("bsod");
  showTouch(false); $("#corner").hidden = true;
  menus.bsod({
    score: scoreNow(), kills: save.stats.kills + stage.kills, disks: diskCount() + stage.newDisks.filter(Boolean).length, time: save.stats.time + stage.t / 60, joke: JOKES[Math.floor(Math.random() * JOKES.length)],
    revive: stage.objects.some((o) => o.t === "checkpoint" && o.on) || stage.level.boss ? () => cut(() => { menus.close(); stage.revive(); hud.say = null; cam.follow(stage, view.W, view.H, true); setMode("play"); const s = songOf(stage.level); s ? playMusic(s) : stopMusic(); }) : null,
    restart: go(() => startLevel(id, from)), map: go(() => cut(() => showMap())), menu: app.toTitle,
  });
}
function finished() {
  const how = stage.over, level = stage.level, world = level.world;
  if (level.warp) {
    const to = MAPS[from].to[how === "to0" ? 0 : 1];
    save.warpUsed[from] = true; save.worlds[to] = true;
    bank(id, stage); stage.over = "gone"; store();
    return cut(() => { showMap(to, "s", ["1"]); });
  }
  const n = level.boss ? "b" : level.bonus ? "+" : String(((+id - 1) % 5) + 1), before = { next: +n ? nodeState(world, n === "5" ? "b" : String(+n + 1)) : "" };
  const r = complete(id, stage);
  stage.over = "gone";
  showTouch(false); $("#corner").hidden = true;
  const news = [];
  if (+n) { const k = n === "5" ? "b" : String(+n + 1); if (before.next === "locked" && nodeState(world, k) !== "locked") news.push(k); }
  if (r.opened) news.push(r.opened === "bonus" ? "+" : "w");
  if (id === "25" && formOf() < 4) r.tip = "The Master Virus is sealed in. Beat the bosses of Worlds 1 to 4 to break the lock.";
  const next = () => {
    if (level.boss && world === 5) return showEnding();
    // The film also plays when a boss is beaten again. Then the player stays in this world
    if (level.boss) return play_film(evolve, { form: r.worldDone ? formOf() : Math.min(world, formOf()), world }, () => (r.worldDone ? showMap(world + 1, "s", ["1"]) : showMap(world, n, news)));
    cut(() => showMap(world, n, news));
  };
  const head = level.boss ? "World Restored!" : level.bonus ? (how === "time" ? "Time's up!" : "Bonus cleared!") : how === "goal" ? "Level Complete!" : "Secret Exit!";
  menus.results(r, { head, name: level.name, next, replay: r.worldDone ? null : () => startLevel(id) });
}
function showEnding() {
  save.ended = true; store();
  play_film(ending, {}, () => { setMode("final"); playMusic("ending"); menus.final(); });
}

// ---------------------------------------------------------------- What happened in the level: sounds, effects, messages
const SOUND = {
  jump: "jump", double: "double", land: "land", spring: "spring", slam: "slam", slamLand: "slamLand", chargeStart: "chargeStart", charged: "charged", empty: "empty", swap: "swap", clink: "clink", hit: "hit", kill: "kill", boom: "boom", bigBlast: "bigBlast",
  break: "break", hurt: "hurt", patch: "patch", death: "death", switch: "switch", gate: "gate", checkpoint: "checkpoint", secret: "secret", door: "door", ambush: "ambush", ambushWon: "unlock", purge: "siren", purgeEnd: "unlock", fuse: "fuse", glitch: "glitch", zap: "zap",
  alert: "alert", aim: "aim", reform: "patch", unlock: "clink", enemyShoot: "enemyShoot", mail: "mail", ding: "ding", lag: "glitch", flame: "flame", stomp: "stomp", crash: "stomp", revived: "glitch", summon: "glitch", split: "glitch", bossWarn: "bossWarn", bossLaugh: "bossLaugh", siren: "siren", bossIntro: "bossIntro",
  bossHit: "bossHit", phase: "phase", bossDead: "bossDefeat", zoneOn: "zap", fall: "fall", splash: "splash", crushed: "crusher", crusher: "crusher", adminEnd: "swap", revive: "checkpoint",
};
const LOCAL = new Set(["crusher", "flame", "zap", "stomp", "fuse", "enemyShoot", "aim", "reform", "alert", "glitch", "mail", "ding"]);
const keyFor = (a) => (isTouch() ? { fire: "SHOOT", swap: "GUN", down: "DOWN", jump: "JUMP" }[a] : keyName(settings.keys[a][0]).toUpperCase());
function hear(e) {
  const near = e.x === undefined || (e.x > cam.x - 50 && e.x < cam.x + view.W + 50 && e.y > cam.y - 60 && e.y < cam.y + view.H + 60);
  if (LOCAL.has(e.type) && !near) return;
  fx.on(e, stage);
  switch (e.type) {
    case "shoot": sfx(e.weapon === "charge" && e.lvl === 2 ? "shoot_big" : `shoot_${e.weapon}`); break;
    case "armorHit": sfx(e.broke ? "armorBreak" : "armorHit"); hud.hit("armor"); if (e.broke) hud.note("FIREWALL DOWN!", "#ff5a5e", 90); break;
    case "hurt": hud.hit("heart"); break;
    case "patch": hud.hit("armor"); break;
    case "empty": hud.hit("empty"); break;
    case "swap": hud.hit("weapon"); hud.note(WEAPONS[e.weapon].name, "#8ff3ff", 60); break;
    case "points": hud.hit("score"); break;
    case "break": art.dirty(e.tx, e.ty); break;
    case "jumpcut": cam.follow(stage, view.W, view.H, true); break;
    case "take": take(e); break;
    case "ambush": hud.note("AMBUSH! DELETE THEM ALL!", "#ff5a5e", 110); break;
    case "purge": hud.note(stage.flood?.on ? "MEMORY OVERFLOW! CLIMB!" : "SYSTEM PURGE! RUN!", "#ff5a5e", 130); playMusic(songOf(stage.level), { rate: 1.18 }); break;
    case "purgeEnd": hud.note("PURGE STOPPED. NICE LEGS!", "#7dff8a"); playMusic(songOf(stage.level)); break;
    case "bossStart": playMusic(stage.level.world === 5 ? "final" : "boss"); break;
    case "say": hud.say = { text: e.text, t: 0 }; break;
    case "phase": if (settings.flashes) flash = 0.6; if (stage.level.world === 5 && e.phase >= 2) playMusic("final", { rate: 1.12 }); break;
    case "bossDead": stopMusic(0.1); if (settings.flashes) flash = 0.9; break;
    case "bigBlast": if (settings.flashes) flash = 0.7; break;
    case "finish": if (e.how !== "boss") stopMusic(0.2); sfx(e.how === "goal" ? "levelComplete" : e.how === "time" ? "ui_no" : e.how === "boss" ? "unlock" : "warp"); if (e.how === "goal") for (let k = 0; k < 4; k++) fx.burst(stage.goalAt + (k - 1.5) * 22, stage.p.y - 20, 14, ["#ffe052", "#ff86cc", "#6cf0ff", "#7dff8a"], { speed: 3, up: 2, life: 70 }); break;
  }
  if (SOUND[e.type]) sfx(SOUND[e.type]);
}
function take({ kind, n }) {
  const w = WEAPON_ITEM[kind];
  if (kind === "armor") { sfx("armorUp"); hud.hit("armor"); return hud.note(`FIREWALL ARMOR! Blocks ${n} ${n === 1 ? "hit" : "hits"}.`, "#ffb13b", 130); }
  sfx(kind === "shield" ? "patch" : kind === "byte" || kind === "gem" || kind === "floppy" ? kind : w || kind === "heart_container" || kind === "armor_piece" ? "weapon" : "pickup");
  if (kind === "byte") hud.hit("byte");
  if (kind === "heart") hud.hit("heart");
  if (kind === "shield") hud.hit("armor");
  if (kind === "floppy") { hud.hit(`disk${n}`); hud.note(`FLOPPY DISK ${stage.disksHeld.filter(Boolean).length} OF 3`); }
  if (kind === "silicon") hud.note("SILICON CHIP! Good for upgrades.", "#7dff8a");
  if (kind === "heart_container") hud.note("HEART CONTAINER! One more heart, forever.", "#ff86cc", 200);
  if (kind === "armor_piece") hud.note("ARMOR PIECE! One more firewall segment, forever.", "#ffb13b", 200);
  if (kind === "admin") hud.note("ADMIN MODE! Nothing can hurt you!", "#ffe052", 120);
  if (w) hud.note(`NEW WEAPON: ${WEAPONS[w].name}! ${WEAPONS[w].text} ${keyFor("swap")} changes weapon.`, "#ffe052", 320);
}

// ---------------------------------------------------------------- Pause and corner buttons
function pause() {
  if (paused || wipe || menus.isOpen() || isEditing()) return;
  if (mode === "play" && !stage.over) {
    paused = true; hush(true); releaseAll(); showTouch(false); sfx("ui_back");
    menus.pause({ level: `${labelOf(stage.level)}: ${stage.level.name}`, resume, restart: () => { leaveLevel(); startLevel(id, from); }, leave: () => { leaveLevel(); cut(() => showMap()); } });
  } else if (mode === "map") { paused = true; hush(true); sfx("ui_back"); menus.pause({ resume }); }
}
function resume() { if (isEditing()) return; menus.close(); paused = false; hush(false); releaseAll(); showTouch(mode === "play"); if (mode === "map") bar(true); }
function corner() {
  const m = $("#corner [data-a=mute]"), f = $("#corner [data-a=full]");
  m.setAttribute("aria-pressed", settings.muted); m.setAttribute("aria-label", settings.muted ? "Turn sound on" : "Mute sound");
  f.setAttribute("aria-pressed", isFullscreen()); f.setAttribute("aria-label", isFullscreen() ? "Leave full screen" : "Full screen");
}
// Full screen starts with the first press. A player who leaves it on purpose isn't pushed back in
function goFull() { if (wantFull && !isFullscreen()) enterFullscreen().then((ok) => ok && navigator.keyboard?.lock?.(["Escape"]).catch(() => {})); }

// ---------------------------------------------------------------- World map
let barKey = "";
function bar(force) {
  const i = map.info(), worlds = Object.keys(save.worlds).map(Number).sort(), key = [map.world, map.node, map.walking, worlds.length].join();
  if (key === barKey && !force) return;
  barKey = key;
  requestAnimationFrame(() => { map.pad = $("#mapbar").offsetHeight / view.css; });
  const can = !!map.target(), w = map.world;
  $("#mapbar").innerHTML = `<div class="info"><b>${i.title}</b> ${i.name}<br><span class="dim">${i.note}</span></div><div class="btns">${worlds.length > 1 ? `<button type="button" data-a="prev" aria-label="Previous world" ${worlds.some((q) => q < w) ? "" : "disabled"}>&lt;</button><button type="button" data-a="next" aria-label="Next world" ${worlds.some((q) => q > w) ? "" : "disabled"}>&gt;</button>` : ""}<button type="button" data-a="up">Upgrades${UPGRADES.some(canBuy) ? `<span class="gold"> !</span>` : ""}</button><button type="button" class="hot" data-a="go" ${can ? "" : "disabled"}>Play</button></div>`;
}
function mapPress(a) {
  if (wipe || paused) return;
  if (a === "go") { const q = map.target(); if (!q) return sfx("ui_no"); sfx(q.from ? "warp" : "ui_ok"); store(); return startLevel(q.id, q.from); }
  if (a === "up") { sfx("ui_ok"); paused = true; return menus.upgrades(resume); }
  if (a === "prev" || a === "next") { const d = a === "next" ? 1 : -1; let w = map.world + d; while (w > 0 && w < 6 && !save.worlds[w]) w += d; if (save.worlds[w]) { sfx("ui_ok"); cut(() => { map.enter(w, d > 0 ? "s" : save.bosses[w - 1] ? "b" : "s"); bar(true); }); } }
}

// Every key, button and gamepad press lands here
function press(a, e) {
  if (isCapturing()) return;
  if (isEditing()) { if (a === "pause") cancelEdit(); return; }
  if (mode === "ready") { e?.preventDefault(); return begin(); }
  if (menus.isOpen()) return menus.key(a, e);
  if (mode === "film") { if (a === "pause") endFilm(); else if (!e || (e.target.id !== "skip" && !e.repeat)) film?.tap(); return; }
  if (a === "pause") return pause();
  if (mode === "map" && !paused && !wipe) {
    if (e?.target.closest?.("#mapbar, #corner") && (a === "ok" || a === "jump")) return; // the button handles it
    const d = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] }[a];
    if (d) { const r = map.move(...d); if (r?.world) cut(() => { map.enter(r.world, r.node); bar(true); }); } else if (a === "ok" || a === "jump" || a === "fire") mapPress("go"); else if (a === "swap") mapPress("up");
  }
}

// ---------------------------------------------------------------- Loop
function step() {
  t++;
  if (flash > 0) flash = Math.max(0, flash - 0.04);
  stepWipe();
  if (paused) return;
  if (mode === "map") { map.step(); bar(); }
  if (mode === "film" && film && !wipe?.wait && !(wipe && wipe.t < 20)) { film.step(); if (film.done) endFilm(); }
  if (mode === "play" && stage && !(wipe && wipe.t < 22)) {
    if (["shown", "gone"].includes(stage.over)) { fx.step(); sample(); return; }
    stage.sight = view.W / 2; stage.step(sample());
    for (const e of stage.drain()) hear(e);
    fx.step();
    cam.follow(stage, view.W, view.H);
    if (stage.over === "dead") gameOver();
    else if (stage.over && stage.overT > { goal: 120, boss: 10, time: 50 }[stage.over] || (stage.over && !["goal", "boss", "time"].includes(stage.over) && stage.overT > 30)) finished();
  }
}
let last = 0, acc = 0, ground = 0;
function frame(now) {
  requestAnimationFrame(frame);
  if (document.hidden || mode === "boot") { last = now; return; }
  acc += Math.min(100, now - last); last = now;
  pollPads();
  let n = 0;
  while (acc >= 1000 / 60 - 0.5 && n++ < 6) { acc = Math.max(0, acc - 1000 / 60); step(); }
  if (n) draw();
}
function draw() {
  const { g, W, H } = view;
  g.imageSmoothingEnabled = false;
  if (mode === "map") map.draw(g, W, H);
  else if (mode === "film" && film) { if (!settings.flashes) film.white = Math.min(film.white, 0.25); if (!settings.shake) film.shake = 0; film.draw(g, W, H); }
  else if (mode === "play" && stage) drawLevel(g, W, H);
  else backdrop(g, W, H);
  if (!["title", "ready"].includes(mode) || !view.portrait) hideLogo();
  if (flash > 0) { g.globalAlpha = flash; g.fillStyle = "#ffffff"; g.fillRect(0, 0, W, H); g.globalAlpha = 1; }
  if (wipe) drawWipe(g, W, H);
}
function drawLevel(g, W, H) {
  const s = stage, k = settings.shake && s.shake > 0 && !paused ? Math.min(4, s.shake / 5) : 0;
  const at = { x: cam.x + (k ? (Math.random() - 0.5) * 2 * k : 0), y: cam.y + (k ? (Math.random() - 0.5) * 2 * k : 0) };
  art.draw(g, at, W, H, fx, paused ? s.t : t);
  if (s.trans) { const a = s.trans.t < 16 ? s.trans.t / 14 : (32 - s.trans.t) / 14; g.globalAlpha = Math.max(0, Math.min(1, a)); g.fillStyle = "#07070f"; g.fillRect(0, 0, W, H); g.globalAlpha = 1; }
  if (s.over !== "gone" && s.over !== "shown") hud.draw(g, s, W, H, { safeR: (148 + safe.r) / view.css, safeT: safe.t / view.css, safeL: safe.l / view.css, corner: (54 + safe.t) / view.css, base: totalScore() - (save.levels[id]?.best || 0), t, label: labelOf(s.level), hints: settings.hints && !paused });
}
// A circle of darkness in 8-pixel blocks
function drawWipe(g, W, H) {
  const k = wipe.t <= 20 ? 1 - wipe.t / 20 : (wipe.t - 20) / 22, r = k * Math.hypot(W, H) * 0.75, q = 8;
  g.fillStyle = "#07070f";
  if (r < 6) { g.fillRect(0, 0, W, H); return; }
  for (let y = 0; y < H; y += q) { const d = y + q / 2 - wipe.y; if (Math.abs(d) >= r) { g.fillRect(0, y, W, q); continue; } const h = Math.round(Math.sqrt(r * r - d * d) / q) * q, l = Math.round((wipe.x - h) / q) * q, e = Math.round((wipe.x + h) / q) * q; if (l > 0) g.fillRect(0, y, l, q); if (e < W) g.fillRect(e, y, W - e, q); }
}
// Behind the menus: Byte runs through all five worlds, with company
function backdrop(g, W, H) {
  // In landscape the menu sits on the ground, so the ground is as high as the menu
  // and in portrait above the menu when that covers part of the picture
  const nav = document.querySelector(".title"), menuTop = nav ? nav.offsetTop : Infinity, want = view.portrait ? Math.min(H - 34, Math.round(menuTop / view.css) - 6) : H - (nav ? nav.offsetHeight / view.css + 14 : 40);
  if (nav || !ground || mode === "ready") ground = Math.abs(ground - want) > H / 2 ? want : ground + (want - ground) * 0.15;
  const span = 900, k = Math.floor(t / span) % 5, key = WORLDS[k].key, x = t * 1.5, floor = Math.round(ground), top = floor + 40 - 288;
  g.fillStyle = "#07070f"; g.fillRect(0, 0, W, H);
  ["far", "mid", "near"].forEach((l, n) => { const img = images[`background_${key}_${l}`], ox = Math.floor(x * [0.15, 0.4, 0.75][n]) % 480; for (let px = -ox; px < W; px += 480) { g.drawImage(img, px, top); if (!n && top > 0) g.drawImage(img, 0, 0, 480, 1, px, 0, 480, top); } });
  const tile = images[`tileset_${key}`];
  for (let px = -Math.floor(x) % 16 - 16; px < W + 16; px += 16) { g.drawImage(tile, 160, 0, 16, 16, px, floor, 16, 16); for (let y = floor + 16; y < H; y += 16) g.drawImage(tile, 0, 32, 16, 16, px, y, 16, 16); }
  const bx = W * 0.62 + Math.sin(t * 0.011) * 26, hop = (n, p = 260) => { const q = (((t + n) % p) + p) % p; return q < 36 ? Math.sin((q / 36) * Math.PI) * 38 : 0; }, up = hop(0);
  const chase = [["crawler", "armorbug", "hopper"], ["envelope", "notifier", "attachment"], ["deadpixel", "popup", "glitchbug"], ["sparkbug", "firebot", "drone"], ["corruptfile", "zombieprocess", "errormsg"]][k];
  chase.forEach((n, j) => drawSprite(g, `enemy_${n}`, "move", t, bx - 80 - j * 46 + Math.sin(t * 0.02 + j) * 8, floor - (["envelope", "notifier", "popup", "drone"].includes(n) ? 26 + Math.sin(t * 0.06 + j) * 5 : hop(-30 - j * 24) * 0.7)));
  drawSprite(g, `character_${FORMS[formOf()].id}`, up ? "jump" : "run", t * 0.7, bx, floor - up);
  for (let j = 0; j < 3; j++) drawSprite(g, "item_byte", "idle", t + j * 9, bx + 70 + j * 18, floor - 14 - Math.abs(j - 1) * -4);
  const edge = Math.min(t % span, span - (t % span));
  if (edge < 20) { g.globalAlpha = 1 - edge / 20; g.fillStyle = "#07070f"; g.fillRect(0, 0, W, H); g.globalAlpha = 1; }
  if (mode === "title" || mode === "ready") {
    const show = !menus.isOpen() || nav;
    if (view.portrait && show) showLogo({ t, top: safe.t, bottom: Math.min(menuTop, (mode === "ready" ? H * 0.6 : H) * view.css), ground: (floor - 42) * view.css, mask: wipe && ((c) => drawWipe(c, W, H)) });
    else { hideLogo(); if (show) drawSprite(g, "ui_logo", "idle", t, W / 2, 56 + Math.round(Math.sin(t * 0.04) * 2)); }
    if (mode === "ready" && t % 50 < 34) drawText(g, isTouch() ? "TAP TO START" : "PRESS ANY KEY", W / 2, view.portrait ? H * 0.62 : H * 0.6, { align: 0.5, color: "#ffe052", outline: "#0b0b1a" });
  }
}

// ---------------------------------------------------------------- Start
function begin() { if (mode !== "ready") return; goFull(); sfx("ui_ok"); showTitle(); }
function measure() { const c = getComputedStyle($("#corner")); safe = { t: 0, l: 0, r: 0 }; const px = (v) => parseFloat(getComputedStyle(document.documentElement).getPropertyValue(v)) || 0; if (c) safe = { t: px("--st"), l: px("--sl"), r: px("--sr") }; }
async function boot() {
  loadAll();
  $("#game").addEventListener("contextrestored", () => { forget(); if (stage) art = new LevelArt(stage); });
  initView($("#game")); initAudio(); menus.initMenus(); setupKeyboardView(".scroller");
  initInput({ isPlaying: () => mode === "play" && !paused && !menus.isOpen() && !isEditing(), press });
  initTouch(); corner(); measure();
  onResize(() => { measure(); if (cam && stage) cam.follow(stage, view.W, view.H, true); if (map) map.cam = null; if (mode !== "boot") draw(); });
  for (const e of ["fullscreenchange", "webkitfullscreenchange"]) document.addEventListener(e, () => { corner(); if (isFullscreen()) wantFull = true; else { wantFull = false; if (mode === "play") pause(); } });
  document.addEventListener("visibilitychange", () => { if (document.hidden) { store(); if (mode === "play") pause(); } });
  window.addEventListener("pagehide", store);
  $("#corner").addEventListener("click", (e) => {
    const b = e.target.closest("button"), a = b?.dataset.a;
    if (!b || b.disabled) return;
    if (a === "pause") paused && menus.isOpen() ? resume() : pause();
    if (a === "mute") { setMuted(!settings.muted); corner(); sfx("ui_ok"); }
    if (a === "full") toggleFullscreen().then(corner);
    b.blur();
  });
  if (!canFullscreen()) $("#corner [data-a=full]").title = "This browser has no full screen. The game already fills the page.";
  $("#mapbar").addEventListener("click", (e) => { const b = e.target.closest("button"); if (b && !b.disabled) mapPress(b.dataset.a); });
  // Taps on the picture: start, next line, or walk on the map
  const tap = (e) => {
    if (e.target.closest?.("button, .panel, #mapbar, #touchbar")) return;
    if (mode === "ready") begin();
    else if (mode === "film") film?.tap();
    else if (mode === "map" && !paused && !wipe) { const [ox, oy] = map.offset(view.W, view.H), r = map.tap(e.clientX / view.css + ox, e.clientY / view.css + oy); if (r === "enter") mapPress("go"); }
  };
  window.addEventListener("click", tap);
  try { await loadAssets((k) => { $("#boot i").style.width = `${Math.round(k * 100)}%`; }); await document.fonts?.load?.('16px "Byte Size"').catch(() => {}); } catch (e) {
    console.error(e);
    $("#bootmsg").textContent = "Some files didn't load. Check your connection.";
    const b = document.createElement("button"); b.textContent = "Try again"; b.onclick = () => location.reload(); $("#boot").append(b);
    return;
  }
  map = new Overworld();
  $("#boot").remove();
  mode = "ready"; document.body.dataset.mode = "ready";
  requestAnimationFrame((n) => { last = n; frame(n); });
}
// For the browser tests in tests/
Object.defineProperty(window, "byteSize", { value: { get mode() { return mode; }, get stage() { return stage; }, get map() { return map; }, get film() { return film; }, get paused() { return paused; }, get wipe() { return wipe; }, get id() { return id; }, save, settings, view, app, menus, audioState, sprites, idle, disksOf, BOSS_OF, BONUS_NAMES, levelName, store, get formOf() { return formOf(); }, step, draw } });
boot();
