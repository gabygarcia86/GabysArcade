/*
 * Now Loading... start-up: the boot screen (a loading bar that, naturally, sticks at 99%
 * until you press it), full screen and audio on that first press, menu wiring and the
 * animated menu background.
 */
import { SaveManager } from "./saveManager.js";
import { AudioManager } from "./audioManager.js";
import { InputManager } from "./inputManager.js";
import { ParticleSystem } from "./particleSystem.js";
import { TransitionManager } from "./transitionManager.js";
import { UIManager } from "./uiManager.js";
import { GameManager } from "./gameManager.js";
import { GAMES, byId } from "./registry.js";
import { warmIcons } from "./icons.js";
import { setupKeyboardView } from "./keyboardView.js";
import { setupLogoEasterEgg } from "./easterEgg.js";
import { BOOT_STEPS } from "./messages.js";
import { TAU, spinner, ringSpinner, hourglass, progressBar, circle, rand, pick } from "./draw.js";

const $ = (id) => document.getElementById(id);

const save = new SaveManager();
const audio = new AudioManager();
const input = new InputManager();
const fx = new ParticleSystem((navigator.hardwareConcurrency || 4) <= 4 ? 300 : 600);
const transitions = new TransitionManager($("transition"), save.settings);
const ui = new UIManager({ save, input, audio });
const gm = new GameManager({ ui, audio, input, save, fx, transitions });
let started = false;

// ------------------------------------------------------------------ boot
async function boot() {
  ui.initGrid((meta) => {
    audio.sfx("click");
    gm.playSingle(meta);
  });
  ui.initBoard();
  ui.bindSettings(onSettingChange);
  audio.setVolumes(save.settings);
  setupFullscreen();
  setupKeyboardView(".screen");
  setupLogoEasterEgg({ logo: $("menu-title"), audio, settings: save.settings });
  startBackground();
  window.__nlBooted = true;

  const fontLoad = document.fonts ? Promise.race([Promise.all([document.fonts.load('700 20px "Oxanium"'), document.fonts.load('400 16px "Sora"')]), wait(2500)]) : Promise.resolve();
  const fill = $("boot-fill");
  const msg = $("boot-msg");
  for (let i = 0; i < BOOT_STEPS.length; i++) {
    msg.textContent = BOOT_STEPS[i];
    fill.style.width = `${Math.min(99, Math.round(((i + 1) / BOOT_STEPS.length) * 99))}%`;
    if (i === 2) warmIcons();
    await wait(i === BOOT_STEPS.length - 1 ? 150 : 220 + Math.random() * 160);
  }
  await fontLoad;
  msg.textContent = "99%... stuck, as tradition demands.";
  $("boot-start").hidden = false;
  $("boot-start").focus();
}

function wait(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

// The first press: full screen, sound on, then the menu.
function onFirstPress() {
  if (started) return;
  started = true;
  enterFullscreen();
  audio.unlock();
  audio.setVolumes(save.settings);
  audio.sfx("startup");
  $("boot-fill").style.width = "100%";
  $("boot-msg").textContent = "100%! It actually loaded!";
  setTimeout(() => {
    transitions.run("wipe", () => {
      ui.show("menu");
      gm.menuMusic();
    });
  }, 350);
}
$("boot-start").addEventListener("click", onFirstPress);
window.addEventListener("keydown", (e) => {
  if (!started && ui.current === "boot" && !$("boot-start").hidden && (e.key === "Enter" || e.key === " ")) {
    e.preventDefault();
    onFirstPress();
  }
});
// a first tap outside the button also turns the sound on; audioManager.js keeps it going
window.addEventListener("pointerdown", () => audio.unlock(), { passive: true });

// ------------------------------------------------------------------ actions
document.addEventListener("click", async (e) => {
  const el = e.target.closest("[data-action]");
  if (!el) return;
  const a = el.dataset.action;
  if (!["pause", "restart", "exit"].includes(a)) audio.sfx("click");
  switch (a) {
    case "play-all":
      gm.playAll();
      break;
    case "select":
      ui.renderGrid();
      ui.show("select");
      break;
    case "random":
      gm.playRandom();
      break;
    case "challenge":
      gm.playChallenge();
      break;
    case "endless":
      gm.playEndless();
      break;
    case "leaderboard":
      ui.openBoard();
      ui.show("board");
      break;
    case "settings":
      ui.syncSettings();
      ui.show("settings");
      break;
    case "stats":
      ui.renderStats();
      ui.show("stats");
      break;
    case "credits":
      ui.renderCreditsNote();
      ui.show("credits");
      break;
    case "prize-done":
      gm.exitToMenu();
      break;
    case "back":
      ui.back();
      if (ui.current === "menu") gm.menuMusic();
      break;
    case "fullscreen":
      toggleFullscreen();
      break;
    case "mute":
      save.settings.muted = !save.settings.muted;
      save.saveSettings();
      ui.syncSettings();
      audio.setVolumes(save.settings);
      break;
    case "reset":
      if (await ui.confirm("Erase every score, completion and statistic? Settings stay. This can't be undone.", "Erase")) {
        save.reset();
        ui.syncSettings(); // takes the golden bars away again
        ui.refreshMenu();
        ui.toast("Progress reset. Back to 0%.");
      }
      break;
    case "pause":
      gm.pause();
      break;
    case "resume":
      gm.resume();
      break;
    case "restart":
      gm.restart();
      break;
    case "exit":
      gm.exitGame();
      break;
    case "howto":
      $("pause-ctl").hidden = !$("pause-ctl").hidden;
      break;
  }
});
$("intro-start").addEventListener("click", () => {
  audio.sfx("click");
  gm.beginGame();
});
$("intro-back").addEventListener("click", () => {
  audio.sfx("click");
  gm.introBack();
});
// Escape goes back on menu pages; Enter starts from the intro card.
window.addEventListener("keydown", (e) => {
  if (!started || !$("confirm").hidden) return;
  if (e.key === "Escape" && ["select", "settings", "stats", "credits", "board", "prize"].includes(ui.current)) {
    e.preventDefault();
    ui.back();
    if (ui.current === "menu") gm.menuMusic();
  } else if (e.key === "Escape" && ui.current === "intro") {
    e.preventDefault();
    gm.introBack();
  }
});
$("confirm").addEventListener("keydown", (e) => {
  if (e.key !== "Escape") return;
  e.stopPropagation(); // or the same key press would also resume a paused game
  $("confirm-no").click();
});

function onSettingChange(key) {
  save.saveSettings();
  audio.setVolumes(save.settings);
  if (key === "quality" || key === "reducedMotion") gm.resize(true);
  if (key === "touchControls" && gm.game) gm.onDeviceChange();
}

// ------------------------------------------------------------------ full screen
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
  } catch (e) {
    // the browser said no; everything works the same in a window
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
  }
}

// ------------------------------------------------------------------ menu background
function startBackground() {
  const cv = $("bg");
  const ctx = cv.getContext("2d");
  let w = 0;
  let h = 0;
  const items = [];
  const kinds = ["spinner", "ring", "dots", "bar", "hourglass", "pct"];
  const colors = ["#4df0a0", "#ff5ab4", "#5ad1ff", "#ffe14d", "#b07cff"];
  const size = () => {
    const dpr = Math.min(1.5, window.devicePixelRatio || 1);
    w = window.innerWidth;
    h = window.innerHeight;
    cv.width = Math.round(w * dpr);
    cv.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const n = Math.round(Math.min(34, (w * h) / 32000));
    items.length = 0;
    for (let i = 0; i < n; i++) items.push({ x: rand(0, w), y: rand(0, h), s: rand(10, 28), k: pick(kinds), c: pick(colors), vy: rand(-14, -5), vx: rand(-6, 6), ph: rand(0, 10), a: rand(0.12, 0.35) });
  };
  size();
  window.addEventListener("resize", size);
  let last = performance.now();
  const frame = (now) => {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (document.hidden || ui.current === "play") return;
    const t = now / 1000;
    const g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, "#0b0820");
    g.addColorStop(0.5, "#160d3a");
    g.addColorStop(1, "#0a1630");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    // perspective grid floor
    ctx.strokeStyle = "rgba(90,209,255,0.08)";
    ctx.lineWidth = 1;
    const horizon = h * 0.62;
    ctx.beginPath();
    for (let i = -12; i <= 12; i++) {
      ctx.moveTo(w / 2 + i * 30, horizon);
      ctx.lineTo(w / 2 + i * w * 0.18, h);
    }
    const off = save.settings.reducedMotion ? 0 : (t * 0.25) % 1;
    for (let k = 0; k < 10; k++) {
      const z = (k + off) / 10;
      const y = horizon + (h - horizon) * z * z;
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
    }
    ctx.stroke();
    const move = save.settings.reducedMotion ? 0 : 1;
    for (const it of items) {
      it.y += it.vy * dt * move;
      it.x += it.vx * dt * move;
      if (it.y < -40) {
        it.y = h + 40;
        it.x = rand(0, w);
      }
      if (it.x < -40) it.x = w + 40;
      if (it.x > w + 40) it.x = -40;
      ctx.globalAlpha = it.a;
      const tt = t * move + it.ph;
      if (it.k === "spinner") spinner(ctx, it.x, it.y, it.s, tt, { color: it.c });
      else if (it.k === "ring") ringSpinner(ctx, it.x, it.y, it.s, tt, it.c, 3, "rgba(255,255,255,0.05)");
      else if (it.k === "hourglass") hourglass(ctx, it.x, it.y, it.s * 1.2, tt, it.c, it.c);
      else if (it.k === "bar") progressBar(ctx, it.x - it.s * 2, it.y, it.s * 4, it.s * 0.5, (tt * 0.15) % 1, { fill: it.c });
      else if (it.k === "dots") for (let i = 0; i < 3; i++) circle(ctx, it.x + (i - 1) * it.s * 0.7, it.y - Math.max(0, Math.sin(tt * 4 - i)) * it.s * 0.4, it.s * 0.22, it.c);
      else {
        ctx.font = `800 ${it.s * 1.6}px Oxanium, sans-serif`;
        ctx.fillStyle = it.c;
        ctx.textAlign = "center";
        ctx.fillText("%", it.x, it.y);
      }
    }
    ctx.globalAlpha = 1;
    // tiny circuit sparks along the horizon
    ctx.fillStyle = "rgba(77,240,160,0.5)";
    for (let i = 0; i < 4; i++) {
      const x = ((t * 80 * move + i * 300) % (w + 200)) - 100;
      circle(ctx, x, horizon, 2, "rgba(77,240,160,0.6)");
    }
  };
  requestAnimationFrame(frame);
}

// handy for testing in the console
window.NL = { gm, ui, save, audio, input, GAMES, byId };

boot().catch((e) => {
  console.error(e);
  window.showBootError?.(`Now Loading... couldn't start: ${e.message}`);
});
