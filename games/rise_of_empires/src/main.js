/*
 * Rise of Empires: start-up. Loads the shared 3D assets, restores the player's
 * profile (and online sign-in, if any), waits for the first tap (which enters full
 * screen and starts the audio, as browsers require a gesture for both), then shows
 * the main menu over an animated battlefield backdrop.
 */
import * as THREE from "three";
import { $, el } from "./utilities/dom.js";
import { Renderer } from "./core/renderer.js";
import { Settings } from "./core/settings.js";
import { enterFullscreen } from "./core/fullscreen.js";
import { preload, unitPath, basePath, envPath, BOARD_PATH, DICE_PATH, PROJECTILES_PATH, STRUCTURES_PATH } from "./core/assets.js";
import { BoardScene } from "./board/boardScene.js";
import { Dice } from "./combat/dice.js";
import { Effects } from "./combat/effects.js";
import { audio } from "./audio/audio.js";
import { app } from "./app.js";
import { profile } from "./progression/profileStore.js";
import { armies } from "./progression/armies.js";
import { restoreSession, onAuthChange, updatePassword } from "./supabase/client.js";
import { MAP_IDS } from "./data/maps.js";
import { FACTION_IDS, FACTION_BY_ID } from "./data/factions.js";
import { STARTER_UNITS } from "./data/units.js";
import { chooseArmy } from "./ai/ai.js";
import { mulberry32 } from "./rules/rng.js";
import { go, openModal, closeModal, toast } from "./ui/ui.js";
import { applyUiScale } from "./ui/settings.js";
import "./ui/menu.js";
import "./ui/factions.js";
import "./ui/builder.js";
import "./ui/collection.js";
import "./ui/profile.js";
import "./ui/settings.js";
import "./ui/online.js";

const bootText = $("#boot-text");
const bootBar = $("#boot-bar");

function progress(k, text) {
  bootBar.style.width = `${Math.round(k * 100)}%`;
  if (text) bootText.textContent = text;
}

function webglOk() {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch (e) {
    return false;
  }
}

// ------------------------------------------------------------------ menu backdrop
let backdropAngle = 0;
async function showBackdrop() {
  const b = app.board;
  const rnd = mulberry32((Date.now() / 1000) >>> 0);
  const map = MAP_IDS[Math.floor(rnd() * MAP_IDS.length)];
  const mine = armies.faction;
  const others = FACTION_IDS.filter((f) => f !== mine);
  const foe = others[Math.floor(rnd() * others.length)];
  await b.loadMap(map, [mine, foe]);
  app.renderer.setScene(b.scene, b.camera);
  b.clearPieces();
  b.clearHighlights();
  b.setActive(false);
  b.camGoal = null;
  b.setBarsVisible("none");
  // a small tableau: both armies facing off across the middle of the board
  const place = async (side, faction, list) => {
    const xs = [4, 5, 3, 6, 2, 7];
    const jobs = list.slice(0, 6).map((type, i) => b.addPiece({ id: `m${side}${i}`, type, side, x: xs[i], y: side === 0 ? 3 + (i % 2) : 6 - (i % 2), hp: 1, maxHp: 1, st: {} }, faction, { appear: true, delay: 0.08 * i }));
    await Promise.all(jobs);
  };
  try {
    await Promise.all([
      place(0, mine, armies.get(mine)),
      place(1, foe, chooseArmy(foe, "hard", rnd, null)),
    ]);
  } catch (e) {
    /* the backdrop is decoration */
  }
  b.setBarsVisible("none");
  app.dice.restAt(6);
  app.dice.setFaction(mine);
}
app.showBackdrop = showBackdrop;

// ------------------------------------------------------------------ frame loop
let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const b = app.board;
  if (b && b.ready) {
    if (!app.battle) {
      // slow orbit behind the menus
      backdropAngle += dt * 0.07;
      const r = 17, h = 8.5;
      b.camera.position.set(Math.sin(backdropAngle) * r, h, Math.cos(backdropAngle) * r);
      b.controls.target.set(0, 0, 0);
    }
    b.update(dt);
    app.dice.update(dt);
    app.effects.update(dt);
    if (app.battle) app.battle.update(dt);
  }
  app.renderer.render(dt);
}

// ------------------------------------------------------------------ boot
async function boot() {
  applyUiScale();
  if (!webglOk()) {
    progress(0, "");
    $("#boot-progress").hidden = true;
    $("#boot-note").textContent = "Rise of Empires needs WebGL (3D graphics). Please try an up-to-date browser such as Chrome, Edge, Firefox or Safari.";
    return;
  }
  profile.init();
  const renderer = new Renderer($("#scene"));
  app.renderer = renderer;
  const board = new BoardScene(renderer);
  app.board = board;
  app.dice = new Dice(board);
  app.effects = new Effects(board);
  renderer.setScene(board.scene, board.camera);
  requestAnimationFrame(frame);

  // shared models first, then the starter units so the first battle opens quickly
  const core = [BOARD_PATH, DICE_PATH, PROJECTILES_PATH, STRUCTURES_PATH, envPath("royal_courtyard"), basePath(FACTION_BY_ID[armies.faction].base)];
  const units = [...new Set([...STARTER_UNITS, FACTION_BY_ID[armies.faction].starter])].map(unitPath);
  try {
    await preload([...core, ...units], (k) => progress(0.08 + k * 0.82, k < 0.5 ? "Forging the realms…" : "Mustering the armies…"));
  } catch (e) {
    console.warn(e);
    $("#boot-note").textContent = "Some 3D models failed to load. Check your connection and reload.";
  }
  await Promise.all([app.dice.init(), app.effects.init()]);
  progress(0.95, "Raising the banners…");

  // online sign-in (only if the player signed in before)
  try {
    const session = await restoreSession();
    if (session) await profile.useCloud();
  } catch (e) {
    /* single player still works */
  }
  onAuthChange((event) => {
    if (event === "SIGNED_OUT") profile.useGuest();
    if (event === "PASSWORD_RECOVERY") askNewPassword();
  });
  if (/type=recovery/.test(location.hash)) askNewPassword();

  await showBackdrop();
  progress(1, "Ready");
  $("#boot-progress").hidden = true;
  const tap = $("#tap-start");
  tap.hidden = false;
  $("#boot").classList.add("over-scene");
  $("#boot-note").textContent = "Best with sound on · Gold is fictional in-game currency";
  const start = async () => {
    tap.removeEventListener("click", start);
    window.removeEventListener("keydown", key);
    if (Settings.get().autoFullscreen !== false) enterFullscreen();
    audio.unlock();
    audio.play("fanfare");
    $("#boot").classList.add("fade");
    setTimeout(() => { $("#boot").hidden = true; }, 650);
    await go("menu", {}, { replace: true });
  };
  const key = (e) => { if (e.key === "Enter" || e.key === " ") start(); };
  tap.addEventListener("click", start);
  window.addEventListener("keydown", key);
  // any later tap also resumes audio (mobile browsers suspend it in the background)
  window.addEventListener("pointerdown", () => audio.unlock(), { passive: true });
}

function askNewPassword() {
  const input = el("input", { type: "password", placeholder: "New password (6+ characters)", autocomplete: "new-password" });
  openModal([
    el("h2", { text: "Choose a new password" }),
    el("form.form", { onsubmit: (e) => e.preventDefault() }, input),
    el("div.acts", {}, el("button.btn.primary", {
      text: "SAVE",
      onclick: async () => {
        try {
          await updatePassword(input.value);
          toast("Password updated.", "good");
          closeModal();
          history.replaceState(null, "", location.pathname + location.search);
        } catch (e) {
          toast(e.message, "err");
        }
      },
    })),
  ]);
}

window.addEventListener("error", (e) => console.error("Rise of Empires:", e.error || e.message));
// handy in the browser console (read-only use; online play is refereed by the server)
window.roe = app;
boot();

export { THREE };
