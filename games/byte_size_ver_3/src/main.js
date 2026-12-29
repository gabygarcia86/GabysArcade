/*
 * The start of everything: the splash screen, the main menu, pausing, the corner buttons and the loop.
 * G.mode says what's going on: splash, load, menu, play, pause, station, summary, over, final or film.
 */
import { T, gfx, post, initGfx, render, pace, applyQuality, isTouch, resize } from "./core/gfx.js";
import { missing } from "./core/assets.js";
import { loadSettings, settings, loadSave, resetSave, save, store, loadNote } from "./core/storage.js";
import { initInput, input, enable, unlock, lock, editLayout, poll } from "./core/input.js";
import { initAudio, ensure, setMuted, hush, playMusic, sfx, audioState } from "./core/audio.js";
import { enterFullscreen, toggleFullscreen, isFullscreen, canFullscreen } from "./core/fullscreen.js";
import { setupKeyboardView } from "./core/keyboardView.js";
import { FORMS, AREAS } from "./config.js";
import { G } from "./game/state.js";
import { openLevel, closeLevel, tick, focus, abandon, hub, leaveSecret, inSecret, toCheckpoint, fades, dropJobs, bank } from "./game/game.js";
import { loadMenu, loadRest, menuLevel, menuNames, rest } from "./game/preload.js";
import { Hero, Actor } from "./game/actor.js";
import { World } from "./game/world.js";
import { Stage } from "./game/stage.js";
import { initFx, updateFx, drawShots, bits, spark } from "./game/fx.js";
import { cam } from "./game/camera.js";
import { levelData } from "./levels/index.js";
import { spawnFoe } from "./game/enemies.js";
import { hurt } from "./game/player.js";
import { buildHud, hud } from "./ui/hud.js";
import { icon } from "./ui/icons.js";
import { initScreens, open, back, closeAll, actions, pages, padMenu, redraw } from "./ui/screens.js";
import { Gags } from "./ui/gags.js";
import { film, startFilm, updateFilm, skipFilm, seen } from "./films/index.js";
import { WORLDS } from "./config.js";
const $ = (id) => document.getElementById(id), wait = (ms) => new Promise((r) => setTimeout(r, ms));
let menu = null, upright = null, wasMode = "play", errors = 0;

// ---------------------------------------------------------------- What the game asks from the screen
let fading = 0; const ui = Object.assign(hud, {
  async fade(fn) { const f = $("fade"), n = ++fading; ui.fading = true; f.style.opacity = 1; f.style.pointerEvents = "auto"; await wait(260); try { await fn(); } catch (e) { if (e.lost) await lost(e, fn); else console.error(e); } if (n === fading) { f.style.opacity = 0; f.style.pointerEvents = "none"; ui.fading = false; } },
  loading(on, L) { const e = $("loading"); clearTimeout(ui.lt); if (!on) { e.hidden = true; return; } e.querySelector("b").textContent = L?.name || "Loading"; e.querySelector("p").textContent = L?.intro || "Moving the furniture..."; e.querySelector("i").style.width = "0"; ui.lt = setTimeout(() => (e.hidden = false), 260); }, progress(k) { $("loading").querySelector("i").style.width = `${Math.round(k * 100)}%`; },
  summary(s) { open("summary", s); corner(); }, gameOver() { sfx("gameOver"); playMusic("bsod"); post.glitch = 1; setTimeout(() => { hud.show(false); open("over"); corner(); }, 500); }, station() { station(); }, corner() { corner(); },
}); G.ui = ui;
G.film = (name, arg) => startFilm(name, arg); G.go = (fn) => play(() => fn({ openLevel })); // what comes after a film
G.finale = () => ui.fade(async () => { closeAll(); await menuScene(); G.mode = "final"; hud.show(false); unlock(); open("final"); playMusic("ending"); corner(); });

// ---------------------------------------------------------------- Splash
async function boot() {
  loadSettings(); loadSave(); const bar = document.querySelector("#splash .load i"), msgs = ["Waking up the bits...", "Counting to 1 and back...", "Dusting the motherboard...", "Teaching viruses to sneeze...", "Almost there..."];
  buildHud(); initScreens(); initAudio(); setupKeyboardView("#ui"); cornerButtons();
  try { initGfx($("game")); } catch (e) { console.error(e); $("bootmsg").textContent = "This browser can't show 3D graphics (WebGL is missing or switched off)."; document.querySelector("#splash .load").hidden = true; return; }
  gfx.scene.add(gfx.camera); initFx(); initInput($("game"), onPause); for (const id of ["jump", "fire", "swap", "dash"]) $(`t-${id}`).innerHTML = icon(id); const show = (k) => { bar.style.width = `${Math.round(k * 100)}%`; $("bootmsg").textContent = msgs[Math.min(msgs.length - 1, Math.floor(k * msgs.length))]; };
  // Only what the main menu needs. The rest of the game follows in the background (see game/preload.js)
  await Promise.all([loadMenu(show), document.fonts?.load("600 20px Fredoka").catch(() => {})]);
  while (missing(menuNames()).length) { $("bootmsg").textContent = "No connection. Trying again..."; await wait(2500); await loadMenu(); }
  await menuScene(); try { await gfx.renderer.compileAsync(gfx.scene, gfx.camera); } catch { /* it compiles while drawing instead */ } G.mode = "splash"; frame(0.016); requestAnimationFrame(loop); const s = $("start"); s.hidden = false; document.querySelector("#splash .load").hidden = true; $("bootmsg").textContent = isTouch() ? "Best with sound and in full screen" : "Best with sound, in full screen"; s.focus({ preventScroll: true }); addEventListener("keydown", splashKey, true); $("splash").addEventListener("click", (e) => { if (!e.target.closest("a")) begin(); }); G.ready = true; loadRest();
}
const NOT = /^(Escape|Tab|Shift|Control|Alt|Meta|F\d+)$/; function splashKey(e) { if (e.repeat || NOT.test(e.key) || (e.target.closest?.("a") && G.mode === "splash")) return; e.preventDefault(); e.stopPropagation(); begin(); }
const turned = () => matchMedia("(orientation: portrait) and (pointer: coarse)").matches;
let begun = false, settled = false; async function begin() { // full screen, landscape and music, all from this one tap
  if (begun) return; begun = true; ensure(); playMusic("menu"); sfx("powerOn"); $("splash").classList.add("starting"); let full = null; screenOn().then((r) => (full = r)); const until = performance.now() + 1500; while (performance.now() < until && (full === null || (full && canTurn() && turned()))) await wait(50); upright = turned(); $("splash").classList.add("gone"); $("corner").hidden = false; toMenu(); setTimeout(() => { $("splash").hidden = true; removeEventListener("keydown", splashKey, true); }, 520); settled = true; syncRotate();
}
const canTurn = () => typeof screen.orientation?.lock === "function"; let declined = false;
async function screenOn() { const ok = await enterFullscreen(); if (!ok) return false; navigator.keyboard?.lock?.(["Escape"]).catch(() => {}); if (canTurn() && matchMedia("(pointer: coarse)").matches) try { await screen.orientation.lock("landscape"); } catch { /* not allowed here */ } return true; }
function syncRotate() { if (!begun || !settled) return; // not while the splash is still turning the screen
  const up = turned(); if (up === !$("rotate").hidden) return; $("rotate").hidden = !up; if (up) { document.activeElement?.blur?.(); pause(); } }

// ---------------------------------------------------------------- Main menu, with Byte and Pip in front of the Computer Core
async function menuScene() {
  await loadMenu(); dropJobs(); closeLevel(); menu?.dispose(); const L = menuLevel(), w = new World(L); G.level = L; G.world = w; G.boss = null; for (let n = 1; n <= 5; n++) w.press(`w${n}`); for (let k = 0; k < 60; k++) w.step(0.05); w.events.length = 0; G.stage = new Stage(w, L); if (G.hero?.form !== save.form || !G.hero) { G.hero?.dispose(); G.hero = new Hero(save.form); } gfx.scene.add(G.hero.group); const h = G.hero; h.setArmor(save.up.firewall); h.setWeapon(save.weapon, true); h.group.visible = true; h.group.position.set(2.2, 0, -16); h.group.rotation.set(0, Math.PI + 0.35, 0); h.actor.root.scale.setScalar(FORMS[save.form].scale); h.actor.cut = h.actor.cutTo = 0; h.actor.uniform("uCut", 0); h.actor.root.visible = true; h.actor.play("idle"); h.face.set("happy");
  const pip = new Actor("character_pip"); pip.root.position.set(4, 0, -15.6); pip.root.rotation.y = Math.PI + 0.6; pip.play("idle"); gfx.scene.add(pip.root); cam.free = true; const gags = new Gags(h, pip); let t = 0, next = 3, slide, look = 0, want = 1.25;
  // How far the camera stands to the left on a wide screen: enough for Pip to clear the buttons, as long as Byte stays in the picture.
  // 4.5 and 4.16: how many meters fit across the screen where Pip and Byte stand, per unit of its shape (width / height)
  const aside = (k) => { const n = document.querySelector(".p-main nav")?.getBoundingClientRect(); return n?.width ? Math.max(1.25, Math.min(1.9 + (n.right / innerWidth - 0.47) * 4.5 * k, 1.87 * k - 0.75)) : want; };
  menu = { gags, update(dt) { t += dt; w.step(dt); w.events.length = 0; G.stage.update(dt, w.t); h.update(dt); pip.update(dt); if (gags.active) { next = Math.max(next, 4); menu.back = 0; } else if ((next -= dt) <= 0) { next = 5 + Math.random() * 4; const c = ["wave", "victory", "idle2", "special", "scared"][Math.floor(Math.random() * 5)], d = h.actor.play(c, { once: true, again: true, fade: 0.25 }); h.face.set({ wave: "joy", victory: "star", special: "cool", scared: "wow" }[c] || "happy", d); pip.play(Math.random() < 0.5 ? "cheer" : "talk", { fade: 0.3 }); menu.back = d; } if (menu.back > 0 && (menu.back -= dt) <= 0) { h.actor.play("idle", { fade: 0.3 }); pip.play("idle", { fade: 0.3 }); } gags.update(dt, G.mode === "menu" && pages.top === "main" && !ui.fading); const c = gfx.camera, k = gfx.w / gfx.h, wide = k > 1.2; if ((look -= dt) <= 0) { look = 0.25; want = aside(k); } slide = slide === undefined ? want : slide + (want - slide) * Math.min(1, dt * 6); const side = wide ? slide : 0; c.position.set(2.4 + Math.sin(t * 0.17) * 0.8 + side, 1.75 + Math.sin(t * 0.23) * 0.22, -20.9); c.lookAt(2.5 + side, 1.5, -14); gfx.fov = wide ? 46 : 60; if (Math.random() < dt * 5) spark(Math.random() < 0.5 ? "one" : "zero", (Math.random() - 0.5) * 12, 0.3, -14 + Math.random() * 6, 0, 0.7, 0, 0x35e6ff, 0.3, 3, { drag: 0, gravity: 0 }); }, dispose() { gags.dispose(); pip.dispose(); menu = null; cam.free = false; } };
}
export function toMenu() { G.mode = "menu"; G.god = false; hud.show(false); enable(false); unlock(); closeAll(); open("main"); playMusic("menu"); hush(false); corner(); }
const goMenu = () => ui.fade(async () => { closeAll(); await menuScene(); toMenu(); });
// Something a level needs couldn't be downloaded: back to the menu, with a button to try again
async function lost(e, fn) { console.warn(`Byte Size 3: ${e.message}: ${e.lost.slice(0, 5).join(", ")}`); ui.loading(false); if (G.run) abandon(); closeAll(); await menuScene(); toMenu(); sfx("ui_no"); open("lost", { fn: () => play(fn) }); }

// ---------------------------------------------------------------- Playing
async function play(fn) { closeAll(); hush(false); menu?.dispose(); if (gfx.camera.parent !== gfx.scene) gfx.scene.add(gfx.camera); if (isTouch() && !declined) screenOn(); lock(); return ui.fade(async () => { await fn(); corner(); }); }
async function newGame() { resetSave(); await play(async () => { closeLevel(); await startFilm("intro"); }); }
actions({
  changed: () => corner(), corner: () => corner(), resume: () => resume(), quality: () => {},
  continue: () => play(() => openLevel("hub")), new: () => { if (save.started && (save.stats.bytes || save.bosses.length)) open("confirm", { title: "Start over?", text: "Your saved game will be replaced: levels, disks, upgrades, everything.", yes: "New Game", fn: newGame }); else newGame(); },
  level: (id) => { const from = G.mode; if (from !== "menu") abandon(); G.from = { gate: id }; play(() => openLevel(id)); },
  checkpoint: () => { closeAll(); G.mode = "play"; hush(false); enable(true); lock(); toCheckpoint(); corner(); }, tohub: () => { abandon(); G.secretFrom = null; play(() => openLevel("hub", { at: gateSpot() })); }, tomenu: () => { if (G.mode === "pause") abandon(); goMenu(); }, full: () => { fullscreen(); }, restart: () => { const id = inSecret() ? G.secretFrom.id : G.run.id; G.secretFrom = null; play(() => openLevel(id)); }, replay: () => { const id = G.run.id; play(() => openLevel(id)); }, matrix: () => play(() => openLevel("m1")),
  next: (s) => next(s), closed: (name) => { if (G.mode === "station") leaveStation(); else if (G.mode === "menu") open("main"); void name; }, bought: () => { bits(G.hero.group.position, 0xffe14d, 30, { lift: 2.5, r: 0.8 }); },
});
function gateSpot() { const L = levelData("hub"), g = G.from?.gate, e = g && L.objs.find((q) => q.id === g); return e ? { x: e.x + Math.sin(e.yaw) * 3.6, y: e.y, z: e.z + Math.cos(e.yaw) * 3.6, yaw: e.yaw } : null; }
// After the summary: back to the Computer Core, or on with the story after a boss
function next(s) {
  closeAll(); hush(false); if (G.secretFrom && /^s/.test(s.id)) { play(() => {}); return leaveSecret(); } G.god = false; if (s.boss && s.evolve) { const n = s.boss; return play(async () => { closeLevel(); await startFilm(n === 5 ? "ending" : "evolve", n); }); } play(() => openLevel("hub", { at: gateSpot(), quiet: true }));
}
function onPause(code) {
  if (!begun || !$("rotate").hidden) return; if (input.editing) { if (code !== "unlock") editLayout.close(false); return; }
  if (G.mode === "play") return code === "unlock" || !G.leaving ? pause() : 0; if (code === "unlock") return; if (G.mode === "film") return skipFilm(); if (pages.depth) back();
}
export function pause() { if (G.mode !== "play" || G.finish || G.leaving || G.dead) return; G.mode = "pause"; enable(false); unlock(); hush(true); bank(); store(); sfx("ui_open"); open("pause"); corner(); }
export function resume() { // only from the pause page itself, never while the layout editor is open
  if (G.mode !== "pause" || input.editing || pages.top !== "pause" || !$("rotate").hidden) return; closeAll(); G.mode = "play"; hush(false); enable(true); lock(); corner();
}
// The upgrade station: Byte in close-up, the shop next to it. From the pause menu it's just a page
let shop = null; function station() { G.mode = "station"; enable(false); unlock(); bank(); sfx("ui_open"); const b = G.body, st = G.objs?.near?.k === "station" ? G.objs.near : null; shop = { t: 0, yaw: st ? Math.atan2(b.x - st.x, b.z - st.z) : b.yaw }; b.yaw = shop.yaw; cam.free = true; hud.show(false); G.hero.group.visible = true; open("station"); corner(); }
function leaveStation() { shop = null; cam.free = false; G.mode = "play"; hud.show(true); hud.refresh(); enable(true); lock(); corner(); store(); }

// ---------------------------------------------------------------- Corner buttons
function cornerButtons() { const c = $("corner"); c.addEventListener("click", (e) => { const a = e.target.closest("button")?.dataset.corner; if (!a) return; if (a === "mute") { setMuted(!settings.muted); sfx("click"); if (pages.top === "settings") redraw(); } if (a === "full") fullscreen(); if (a === "pause") { if (G.mode === "play") pause(); else if (G.mode === "pause") { sfx("ui_ok"); resume(); } } if (document.activeElement?.closest?.("#corner")) document.activeElement.blur(); corner(); }); for (const t of ["fullscreenchange", "webkitfullscreenchange"]) document.addEventListener(t, () => { corner(); if (!isFullscreen() && begun && !declined && G.mode === "play" && !isTouch()) pause(); if (pages.top === "pause") redraw(); }); corner(); }
function fullscreen() { declined = isFullscreen(); if (isFullscreen()) toggleFullscreen(); else screenOn(); }
export function corner() {
  document.body.classList.toggle("paused", ["pause", "summary", "over", "station"].includes(G.mode));
  const [p, m, f] = $("corner").children, set = (b, ic, label, on) => { if (b.dataset.ic !== ic) { b.dataset.ic = ic; b.innerHTML = icon(ic); } b.setAttribute("aria-label", label); if (on !== undefined) b.setAttribute("aria-pressed", String(on)); };
  const main = G.mode === "pause" && pages.top === "pause" && !input.editing; set(p, G.mode === "pause" ? "play" : "pause", main ? "Resume" : "Pause"); p.disabled = !(G.mode === "play" || main); p.hidden = ["splash", "menu"].includes(G.mode); set(m, settings.muted ? "mute" : "sound", settings.muted ? "Sound on" : "Mute sound", settings.muted); set(f, isFullscreen() ? "small" : "full", isFullscreen() ? "Leave full screen" : "Full screen", isFullscreen()); f.hidden = !canFullscreen() && G.mode !== "play";
}
// ---------------------------------------------------------------- The loop
const F = new T.Vector3(); let last = 0;
function loop(now) {
  requestAnimationFrame(loop); const ms = now - last; last = now; const dt = Math.min(0.05, Math.max(0.001, ms / 1000)); if (document.hidden) return;
  try { frame(dt); errors = 0; } catch (e) { if (errors++ < 3) console.error(e); } pace(ms, G.mode === "play" && !ui.fading);
}
export function frame(dt) {
  padMenu(); const m = G.mode; if (!$("rotate").hidden) return;
  if (m === "film" || film()) { if (film()?.inLevel) tick(dt); else poll(dt); updateFilm(dt); if (!film() && !G.world) return; updateFx(dt); drawShots(); fades(dt); hud.frame(dt); const p = film()?.focus || (G.body ? F.set(G.body.x, G.body.y, G.body.z) : F.set(0, 0, 0)); render(dt, p); return; }
  if (m === "play") { tick(dt); if (G.world && G.mode !== "load") render(dt, focus()); return; }
  if (menu && ["menu", "splash", "final"].includes(m)) { poll(dt); menu.update(dt); updateFx(dt); fades(dt); render(dt, G.hero.group.position); return; }
  if (m === "station" && shop) { poll(dt); shop.t += dt; const h = G.hero, b = G.body, c = gfx.camera, k = 1 - Math.exp(-dt * 5), a = shop.yaw + 0.35 + Math.sin(shop.t * 0.3) * 0.18, wide = gfx.w / gfx.h > 1.2, d = 3.1; h.move(0, b); h.actor.now === "victory" || h.actor.now === "shoot" ? (h.lock -= dt) <= 0 && h.actor.play("idle") : h.actor.play("idle"); h.group.rotation.y += Math.sin(shop.t * 0.3) * 0.001; h.update(dt); G.stage.update(dt, G.world.t); const px = b.x + Math.sin(a) * d, pz = b.z + Math.cos(a) * d; F.set(px, b.y + 1.3, pz); c.position.lerp(F, k); const s = wide ? 1.05 : 0; c.lookAt(b.x - Math.cos(a) * s, b.y + 0.72, b.z + Math.sin(a) * s); gfx.fov = 46; updateFx(dt); fades(dt); render(dt, h.group.position); return; }
  if (m === "summary" && G.world) { poll(dt); G.stage.update(dt, G.world.t); G.hero.update(dt); const c = gfx.camera, b = G.body; shopCam = (shopCam || 0) + dt * 0.12; c.position.set(b.x + Math.sin(shopCam) * 6, b.y + 2.4, b.z + Math.cos(shopCam) * 6); c.lookAt(b.x, b.y + 1, b.z); G.objs.update(dt); updateFx(dt); fades(dt); render(dt, F.set(b.x, b.y, b.z)); return; }
  if (m === "pause" || m === "over") { poll(dt); fades(dt); if (gfx.dirty !== false) render(dt * 0.0001, G.body ? F.set(G.body.x, G.body.y, G.body.z) : null); }
}
let shopCam = 0;
document.addEventListener("visibilitychange", () => { if (document.hidden) pause(); }); addEventListener("blur", () => { if (!isTouch()) pause(); }); addEventListener("pagehide", () => { if (G.run) { bank(); store(); } }); addEventListener("beforeunload", () => { if (G.run) { bank(); store(); } }); for (const t of ["resize", "orientationchange"]) addEventListener(t, () => { syncRotate(); setTimeout(syncRotate, 200); }); addEventListener("contextmenu", (e) => { if (!/INPUT/.test(e.target.tagName)) e.preventDefault(); });
// For the tests
Object.assign(G, { dev: { spawnFoe, hurt, levelData, openLevel, closeLevel, save: () => save, settings, gfx, post, T, applyQuality, resize, startFilm, skipFilm, film, frame, input, cam, pages, audioState, AREAS, WORLDS, loadNote: () => loadNote, seen, hub, open, back, play, menu: () => menu, rest } }); if (/^(127\.0\.0\.1|localhost)$/.test(location.hostname)) window.BYTE = G; boot();
