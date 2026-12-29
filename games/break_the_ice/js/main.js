/*
 * Break The Ice: start-up and the glue between the game, the menus and the device.
 *
 * Boot: load the three Blender models, build the scene, render menu thumbnails, then
 * wait for a tap on the splash screen (js/splash.js). That first tap goes full screen in
 * landscape, unlocks audio and asks for motion-sensor permission on iOS, which browsers
 * only allow from inside a user gesture.
 */
import * as THREE from "three";
import { Stage } from "./render/stage.js";
import { createWater } from "./render/water.js";
import { Sparks, Ripples, Debris, Snow, Flash } from "./render/effects.js";
import { Environment } from "./render/environment.js";
import { CameraRig } from "./render/camera.js";
import { renderThumbnail } from "./render/thumbs.js";
import { loadAssets, template, forEachMesh, upgradeIceMaterial } from "./core/assets.js";
import { loadSettings, saveSettings, loadSave, storeSave, resetSave } from "./core/storage.js";
import { PhysicsWorld } from "./physics/world.js";
import { Platform } from "./game/platform.js";
import { Penguin } from "./game/penguin.js";
import { Hammers } from "./game/hammer.js";
import { Game } from "./game/game.js";
import { Input } from "./controls/input.js";
import { GyroTilt } from "./controls/gyro.js";
import { Audio } from "./audio/audio.js";
import { UI } from "./ui/ui.js";
import * as board from "./ui/leaderboard.js";
import { capturePage, copyCanvas } from "./ui/snapshot.js";
import { TYPE_ORDER } from "./game/iceTypes.js";
import { SKINS, checkUnlocks } from "./game/skins.js";
import { CHALLENGES } from "./game/levels.js";

const isTouch = matchMedia("(pointer: coarse)").matches;
const gyroSupported = "DeviceOrientationEvent" in window;

let settings = loadSettings();
let save = loadSave();
let game = null;
let gyroPermitted = GyroTilt.needsPermission() ? null : true; // null = not asked yet
let gyroFailed = false;
let previewSkin = save.skin;
let lastResults = null;
let lastSubmitted = null;
let submitted = false;
let boardToken = 0;
let started = false;

const ui = new UI({ onAction: (action, el) => onAction(action, el) });
const audio = new Audio();

// ================================================================ boot
async function boot() {
  const canvas = document.getElementById("scene");
  SplashScreen.progress(0.03, "Freezing the ocean…");
  const stage = new Stage(canvas, settings.quality);
  const water = createWater(stage, stage.quality.water);
  stage.scene.add(water);

  const assets = await loadAssets((f) => SplashScreen.progress(0.05 + f * 0.8, f < 1 ? "Carving the ice…" : "Waking Pebble up…"));
  const physical = stage.quality.physical;

  const physics = new PhysicsWorld();
  const platform = new Platform(stage.scene, assets, physics, physical);
  const env = new Environment(stage.scene, assets.environment);
  const penguin = new Penguin(assets.penguin);
  const mallet = template(assets.ice.scene, "IceHammer");
  const hammers = new Hammers(platform.group, mallet);
  const shards = [0, 1, 2, 3, 4].map((i) => {
    const t = template(assets.ice.scene, `Shard_${i}`);
    forEachMesh(t, (m) => (m.material = upgradeIceMaterial(m.material, physical)));
    return t;
  });
  const fx = {
    sparks: new Sparks(stage.scene),
    ripples: new Ripples(stage.scene),
    debris: new Debris(stage.scene, shards),
    snow: new Snow(stage.scene, stage.quality.snow),
    flash: new Flash(stage.scene),
  };
  const camRig = new CameraRig(stage.camera);
  camRig.sensitivity = settings.cameraSensitivity;
  const input = new Input(canvas, document.getElementById("stick"));
  input.configure(settings);

  SplashScreen.progress(0.9, "Painting the penguins…");
  await new Promise((r) => setTimeout(r, 0));
  makeThumbnails(stage, platform, assets);
  penguin.setSkin(save.skin);

  game = new Game({ stage, physics, platform, penguin, hammers, fx, audio, input, ui, camRig, env, water, save, settings, extras: assets.extras });
  game.onRunEnd = onRunEnd;
  game.onGyroUnavailable = onGyroUnavailable;
  game.onAutoDowngrade = autoDowngrade;
  game.showMenu();
  audio.playMusic(null);

  const resize = () => {
    stage.resize();
    const pr = stage.renderer.getPixelRatio();
    fx.sparks.setPixelScale(window.innerHeight, pr);
    fx.snow.setPixelScale(window.innerHeight, pr);
    camRig.menuShift = window.innerWidth / window.innerHeight >= 1.25 && window.innerHeight > 560 ? 1 : 0;
  };
  window.addEventListener("resize", resize);
  resize();
  bindDevice(input);
  ui.bindSettings(onSettingChange);
  ui.renderSettings(settings);
  ui.renderIceGuide();
  // penguins added after this save was made may already be earned: hand them over now
  if (checkUnlocks(save).length) storeSave(save);
  ui.renderNewSkins(save);
  bindLeaderboardUi();
  setupFullscreen();

  // main loop
  const clock = { last: performance.now(), time: 0, status: 0 };
  const frame = (now) => {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, Math.max(0, (now - clock.last) / 1000));
    clock.last = now;
    if (SplashScreen.turned) return;
    clock.time += dt;
    game.update(dt, clock.time);
    if (ui.current === "settings") settingsPreview(dt, clock);
    stage.render(clock.time);
  };
  requestAnimationFrame(frame);

  window.__btiBooted = true;
  SplashScreen.setup({
    onTap: onFirstTap,
    onOpen: () => ui.resetStack("menu"),
    onTurned: () => {
      if (game.state === "run" && !game.paused && game.run?.phase !== "over" && !ui.modal) pauseGame();
    },
  });
  SplashScreen.ready({ text: "Best with sound on · tilt your phone or use the keyboard" });
  window.__bti = { game, ui, audio, settings, get save() { return save; } }; // handy in the console
}

function makeThumbnails(stage, platform, assets) {
  const r = stage.renderer;
  const envMap = stage.scene.environment;
  for (const type of TYPE_ORDER) {
    const obj = platform.templates[type].clone(true);
    ui.thumbs.ice[type] = renderThumbnail(r, envMap, obj, { size: 128, view: [0.8, 1.05, 1.3], fill: 1.0 });
  }
  // power-ups and hazards, for How to Play
  const extra = (name) => template(assets.extras.scene, name);
  for (const [id, name] of [["fish", "PU_Fish"], ["gem", "PU_Gem"], ["star", "PU_Star"], ["double", "PU_Double"]]) {
    ui.thumbs.extras[id] = renderThumbnail(r, envMap, extra(name), { size: 128, view: [0.35, 0.3, 1], fill: 0.95 });
  }
  const leaper = extra("HZ_Fish");
  leaper.rotation.y = Math.PI / 2;
  ui.thumbs.extras.hz_fish = renderThumbnail(r, envMap, leaper, { size: 128, view: [0.2, 0.35, 1], fill: 0.95 });
  ui.thumbs.extras.hz_wave = renderThumbnail(r, envMap, extra("HZ_Wave"), { size: 128, view: [0.9, 0.35, 0.6], fill: 0.9 });
  ui.thumbs.extras.hz_berg = renderThumbnail(r, envMap, extra("HZ_Berg"), { size: 128, view: [0.6, 0.25, 1], fill: 0.95 });

  // a separate Pebble for portraits (materials are shared, so the real one is re-skinned after)
  const model = new Penguin(assets.penguin);
  model.setShadow(false);
  for (const skin of SKINS) {
    model.setSkin(skin.id);
    model.yaw = model.targetYaw = 0.35;
    model.update(1 / 60, { vel: new THREE.Vector2(), menu: true, faceYaw: 0.35 });
    ui.thumbs.skins[skin.id] = renderThumbnail(r, envMap, model.root, { size: 168, view: [0.25, 0.32, 1], fill: 0.92, yOffset: 0.02 });
  }
}

// ================================================================ first tap
function onFirstTap() {
  if (started) return;
  started = true;
  // iOS: the permission request must start inside the tap itself
  let permission = null;
  if (wantsGyro() && GyroTilt.needsPermission()) permission = game.input.gyro.requestPermission();
  audio.unlock();
  audio.setVolumes(settings.music, settings.sfx);
  audio.playMusic("menu");
  audio.play("click");
  if (permission) {
    permission.then((ok) => {
      gyroPermitted = ok;
      if (!ok && settings.control === "gyro") ui.toast("Motion sensors are off, so you'll tilt by dragging instead.");
      applyScheme();
    });
  } else applyScheme();
}

// ================================================================ controls
function wantsGyro() {
  return settings.control === "gyro" || (settings.control === "auto" && isTouch && gyroSupported && !gyroFailed);
}

function resolveScheme() {
  if (settings.control === "drag" || settings.control === "stick") return settings.control;
  if (wantsGyro() && gyroPermitted === true && !gyroFailed) return "gyro";
  return "drag";
}

function applyScheme() {
  game.input.setScheme(resolveScheme());
}

function onGyroUnavailable() {
  gyroFailed = true;
  game.input.setScheme("drag");
  ui.toast("No tilt sensor is answering, so drag on the screen to tilt instead.");
}

function bindDevice(input) {
  input.on("key", (code, e) => {
    if (!started) return;
    if (code === "Escape" || code === "KeyP") {
      if (ui.modal) return;
      if (game.state === "run" && game.run && game.run.phase !== "over") {
        e.preventDefault();
        if (game.paused && ui.current === "pause") resume();
        else if (!game.paused) pauseGame();
      } else if (code === "Escape" && ui.current && ui.current !== "menu" && ui.current !== "loading") {
        onAction("back");
      }
    }
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      if (game.state === "run" && !game.paused && game.run?.phase !== "over" && !ui.modal) pauseGame();
      audio.suspend(true);
    } else {
      audio.suspend(false);
    }
  });
  const reorient = () => setTimeout(() => input.calibrate(), 350);
  if (screen.orientation?.addEventListener) screen.orientation.addEventListener("change", reorient);
  else window.addEventListener("orientationchange", reorient);
}

function settingsPreview(dt, clock) {
  const input = game.input;
  const live = input.scheme === "gyro" && input.gyro.alive;
  const g = game.state === "run" ? input.gyro.value : input.gyro.update(dt);
  ui.setLevelBubble(live ? g.x : 0, live ? g.y : 0);
  clock.status -= dt;
  if (clock.status > 0) return;
  clock.status = 0.5;
  let text;
  if (input.scheme === "gyro" && live) text = "Tilt is working. Hold your phone the way you like to play, then calibrate.";
  else if (input.scheme === "gyro") text = "Waiting for the tilt sensor…";
  else if (settings.control === "gyro" || (settings.control === "auto" && isTouch && gyroSupported)) {
    text = gyroPermitted === false ? "Motion access was declined. Choose “Tilt the phone” to ask again." : "Tilt isn't available, so drag to tilt instead.";
  } else if (!isTouch) text = "On a computer, tilt with the arrow keys, WASD or by dragging with the mouse.";
  else text = input.scheme === "stick" ? "Using the on-screen joystick." : "Using drag to tilt.";
  ui.setGyroStatus(text);
}

// ================================================================ settings
function onSettingChange(key, value) {
  settings[key] = value;
  saveSettings(settings);
  const input = game.input;
  switch (key) {
    case "control":
      gyroFailed = false;
      if (value === "gyro" && GyroTilt.needsPermission() && gyroPermitted !== true) {
        ui.openModal("gyro-prompt");
        return;
      }
      applyScheme();
      if (value === "gyro" && !gyroSupported) ui.toast("This device has no tilt sensor.");
      break;
    case "music":
    case "sfx":
      audio.setVolumes(settings.music, settings.sfx);
      if (key === "sfx") audio.play("select");
      break;
    case "quality":
      setQuality(value);
      break;
    case "cameraSensitivity":
      game.camRig.sensitivity = value;
      break;
    default:
      input.configure(settings);
  }
}

function setQuality(name) {
  const stage = game.stage;
  stage.setQuality(name);
  game.fx.snow.setCount(stage.quality.snow);
  const pr = stage.renderer.getPixelRatio();
  game.fx.sparks.setPixelScale(window.innerHeight, pr);
  game.fx.snow.setPixelScale(window.innerHeight, pr);
}

function autoDowngrade() {
  const next = game.stage.qualityName === "high" ? "medium" : "low";
  setQuality(next);
}

// ================================================================ full screen
function fsElement() {
  return document.fullscreenElement || document.webkitFullscreenElement || null;
}

function fsSupported() {
  const el = document.documentElement;
  return !!(el.requestFullscreen || el.webkitRequestFullscreen) && (document.fullscreenEnabled ?? document.webkitFullscreenEnabled ?? true);
}

function enterFullscreen() {
  if (!fsSupported() || fsElement()) return;
  const el = document.documentElement;
  try {
    const p = el.requestFullscreen ? el.requestFullscreen({ navigationUI: "hide" }) : el.webkitRequestFullscreen();
    p?.catch?.(() => {});
  } catch (error) {
    // the browser said no; the game works the same in a window
  }
}

function toggleFullscreen() {
  if (fsElement()) {
    const exit = document.exitFullscreen || document.webkitExitFullscreen;
    exit?.call(document)?.catch?.(() => {});
  } else enterFullscreen();
}

function setupFullscreen() {
  if (!fsSupported()) {
    for (const b of document.querySelectorAll('[data-action="fullscreen"]')) b.hidden = true;
    return;
  }
  const sync = () => ui.setFullscreen(!!fsElement());
  document.addEventListener("fullscreenchange", sync);
  document.addEventListener("webkitfullscreenchange", sync);
  sync();
}

// ================================================================ runs
function startRun(mode, index = 0) {
  ui.hideScreens();
  lastResults = null;
  game.start(mode, { index });
  if (!fsElement() && fsSupported() && isTouch) enterFullscreen();
}

function pauseGame() {
  if (game.pause(true)) {
    ui.show("pause", { push: false });
    ui.stack = [];
  }
}

function resume() {
  ui.hideScreens();
  game.pause(false);
}

function toMenu() {
  game.quit();
  ui.resetStack("menu");
}

function onRunEnd(results) {
  lastResults = results;
  submitted = false;
  game.ui.showHud(false);
  if (results.mode === "challenge") {
    ui.showChallengeResult(results);
    ui.renderUnlockBox("#cr-unlock", save, results.unlocked);
    if (results.unlocked?.length) setTimeout(() => audio.play("victory"), 500);
    return;
  }
  ui.showResults(results, { name: board.loadName(), canSubmit: results.score > 0 && board.MODES.includes(results.mode) });
  ui.renderUnlockBox("#results-unlock", save, results.unlocked);
  if (results.newBest) setTimeout(() => audio.play("unlock"), 600);
  if (results.unlocked?.length) setTimeout(() => audio.play("victory"), 900);
}

// Share Score: a screenshot of the screen as it is now, copied to the clipboard as an image.
// (Phones that can't take images on the clipboard get the share sheet, then a download.)
function share() {
  if (!lastResults || !game) return;
  let shot;
  try {
    shot = capturePage({
      glCanvas: game.stage.renderer.domElement,
      renderScene: () => game.stage.renderer.render(game.stage.scene, game.stage.camera),
      exclude: [document.getElementById("toasts")],
    });
  } catch (e) {
    console.warn("Screenshot failed", e);
    ui.toast("Couldn't take a screenshot.");
    return;
  }
  const flash = document.createElement("div");
  flash.className = "shot-flash";
  document.body.appendChild(flash);
  setTimeout(() => flash.remove(), 600);
  copyCanvas(shot, `break-the-ice-${lastResults.score}.png`).then(
    (how) => {
      if (how === "copied") ui.toast("Screenshot copied! Paste it anywhere.");
      else if (how === "downloaded") ui.toast("Screenshot saved to your downloads.");
    },
    (e) => {
      console.warn("Screenshot copy failed", e);
      ui.toast("Couldn't copy the screenshot.");
    },
  );
}

// ================================================================ leaderboard
function openBoard(mode, highlight = null) {
  ui.setBoardTab(mode);
  ui.renderBoard("loading");
  if (ui.current !== "leaderboard") ui.show("leaderboard");
  const token = ++boardToken;
  board
    .topScores(mode, 10)
    .then((rows) => token === boardToken && ui.renderBoard("ok", rows, highlight && highlight.mode === mode ? highlight : null))
    .catch(() => token === boardToken && ui.renderBoard("error"));
}

function bindLeaderboardUi() {
  for (const tab of document.querySelectorAll("[data-board]")) {
    tab.addEventListener("click", () => {
      audio.play("click");
      openBoard(tab.dataset.board, lastSubmitted);
    });
  }
  ui.submitForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const r = lastResults;
    if (!r || submitted) return;
    const name = board.cleanName(ui.playerName);
    if (!name) {
      ui.setSubmitState("error", "Type a name first.");
      return;
    }
    ui.setSubmitState("busy", "Sending…");
    try {
      await board.submitScore({ name, mode: r.mode, score: r.score, blocks: r.blocks, rounds: r.rounds, combo: r.bestCombo });
      submitted = true;
      board.saveName(name);
      lastSubmitted = { name, score: r.score, mode: r.mode };
      ui.setSubmitState("done", "Score added!");
      audio.play("score");
      setTimeout(() => {
        if (ui.current === "results") openBoard(r.mode, lastSubmitted);
      }, 700);
    } catch (error) {
      ui.setSubmitState("error", "Couldn't send your score. Check your connection and try again.");
    }
  });
}

// ================================================================ buttons
async function onAction(action, el) {
  if (!game) return;
  const quiet = new Set(["tut-next", "newice-ok", "preview-skin", "skin-tab", "wear-new"]);
  if (!quiet.has(action)) audio.play("click");
  switch (action) {
    case "play":
    case "start-classic":
      startRun("classic");
      break;
    case "start-time":
      startRun("time_attack");
      break;
    case "start-challenge":
      startRun("challenge", Number(el.dataset.index));
      break;
    case "locked-challenge":
      ui.toast("Complete more of the earlier challenges to open this one.");
      break;
    case "modes":
      ui.renderModes(save);
      ui.show("modes");
      break;
    case "challenges":
      if (ui.current === "challenge-result") {
        toMenu();
        ui.renderModes(save);
        ui.show("modes");
      }
      ui.renderChallenges(save);
      ui.show("challenges");
      break;
    case "collection":
      previewSkin = save.skin;
      game.showCollection();
      ui.renderCollection(save, previewSkin);
      ui.show("collection");
      break;
    case "skin-tab":
      ui.skinTab = el.dataset.tier;
      audio.play("select");
      ui.renderCollection(save, previewSkin);
      break;
    case "wear-new":
      if (!save.unlocked.includes(el.dataset.skin)) break;
      save.skin = el.dataset.skin;
      save.newSkins = save.newSkins.filter((id) => id !== el.dataset.skin);
      storeSave(save);
      game.penguin.setSkin(save.skin);
      game.penguin.react("Hop");
      audio.play("happy");
      el.textContent = "Wearing ✔";
      el.disabled = true;
      el.classList.remove("primary");
      ui.renderNewSkins(save);
      break;
    case "preview-skin":
      previewSkin = el.dataset.skin;
      if (save.newSkins.includes(previewSkin)) {
        save.newSkins = save.newSkins.filter((id) => id !== previewSkin);
        storeSave(save);
      }
      game.penguin.setSkin(previewSkin);
      game.penguin.react("Hop");
      audio.play("select");
      ui.renderCollection(save, previewSkin);
      break;
    case "wear-skin":
      if (!save.unlocked.includes(el.dataset.skin)) break;
      save.skin = el.dataset.skin;
      storeSave(save);
      audio.play("happy");
      ui.renderCollection(save, previewSkin);
      break;
    case "leaderboard":
      openBoard("classic", lastSubmitted);
      break;
    case "results-board":
      openBoard(lastResults && board.MODES.includes(lastResults.mode) ? lastResults.mode : "classic", lastSubmitted);
      break;
    case "scores":
      ui.renderScores(save);
      ui.show("scores");
      break;
    case "howto":
      ui.show("howto");
      break;
    case "settings":
    case "controls":
      ui.renderSettings(settings);
      ui.show("settings");
      if (action === "controls") document.getElementById("settings-controls")?.scrollIntoView({ block: "start" });
      if (game.input.scheme === "gyro") game.input.gyro.start();
      break;
    case "fullscreen":
      toggleFullscreen();
      break;
    case "calibrate":
      game.input.calibrate();
      if (game.state === "run") ui.hint("Tilt re-centred", 1.4);
      else ui.toast(game.input.scheme === "gyro" ? "Tilt centred: this is now level." : "Calibration is for tilting with the phone.");
      break;
    case "back":
      if (ui.current === "collection") {
        game.leaveCollection();
        previewSkin = save.skin;
      }
      if (!ui.back()) ui.resetStack("menu");
      if (ui.current === "modes") ui.renderModes(save);
      break;
    case "pause":
      pauseGame();
      break;
    case "resume":
      resume();
      break;
    case "restart":
    case "again":
    case "cr-retry":
      ui.hideScreens();
      game.restart();
      break;
    case "cr-next": {
      const i = (lastResults?.index ?? 0) + 1;
      if (i < CHALLENGES.length) startRun("challenge", i);
      break;
    }
    case "quit":
      toMenu();
      break;
    case "share":
      share();
      break;
    case "newice-ok":
      audio.play("select");
      ui.closeModal();
      break;
    case "tut-next":
      audio.play("select");
      ui.tutorial?.next();
      break;
    case "gyro-allow": {
      const ok = await game.input.gyro.requestPermission();
      gyroPermitted = ok;
      ui.closeModal();
      if (!ok) ui.toast("Motion access was declined, so you'll drag to tilt.");
      applyScheme();
      break;
    }
    case "gyro-deny":
      ui.closeModal();
      settings.control = "drag";
      saveSettings(settings);
      ui.renderSettings(settings);
      applyScheme();
      break;
    case "confirm-yes":
      ui.closeModal(true);
      break;
    case "confirm-no":
      ui.closeModal(false);
      break;
    case "reset-progress":
      if (await ui.confirm("Reset progress?", "This clears your high scores, challenges and penguins on this device. Settings stay as they are.")) {
        save = resetSave();
        game.save = save;
        previewSkin = save.skin;
        game.penguin.setSkin(save.skin);
        ui.renderNewSkins(save);
        ui.toast("Progress reset. Fresh ice!");
      }
      break;
    default:
      break;
  }
}

boot().catch((error) => {
  console.error(error);
  window.showBootError?.(`Break The Ice couldn't start: ${error.message || error}. Reload to try again.`);
});
