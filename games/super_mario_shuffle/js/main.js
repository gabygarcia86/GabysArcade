/*
 * Super Mario Shuffle: boot.
 *   1. Load the card data and build the rules engine.
 *   2. Start the generated background and preload every card image.
 *   3. Wait for the first tap: it unlocks audio and enters full screen (browsers only
 *      allow both after the player interacts), then opens the main menu.
 */
import { buildCardDb } from "./cardManager.js";
import { createRules } from "./gameRules.js";
import { Background, FX } from "./animationManager.js";
import { AudioManager } from "./audioManager.js";
import { BoardUI } from "./boardUI.js";
import { UIManager } from "./uiManager.js";
import { Settings } from "./settings.js";

async function loadJson(path) {
  const res = await fetch(path, { cache: "no-cache" });
  if (!res.ok) throw new Error(`${path}: ${res.status}`);
  return res.json();
}

function preload(urls, onProgress) {
  let done = 0;
  return Promise.all(
    urls.map(
      (u) =>
        new Promise((resolve) => {
          const img = new Image();
          img.decoding = "async";
          img.onload = img.onerror = () => {
            done++;
            onProgress(done / urls.length);
            resolve();
          };
          img.src = encodeURI(u);
        }),
    ),
  );
}

function fatal(message) {
  const box = document.createElement("div");
  box.className = "modal-backdrop";
  box.innerHTML = `<div class="modal panel"><h2>Can't start the game</h2><p style="font-weight:800">${message}</p></div>`;
  document.getElementById("overlay-root").appendChild(box);
}

async function boot() {
  const bg = new Background(document.getElementById("bg-canvas"));
  bg.drawOnce();
  bg.start();
  const fx = new FX(document.getElementById("fx-canvas"));

  let cardsJson;
  let locationsJson;
  try {
    [cardsJson, locationsJson] = await Promise.all([loadJson("data/cards.json"), loadJson("data/locations.json")]);
  } catch (err) {
    fatal("The card data couldn't be loaded. If you opened the file directly from your computer, run it from a web server instead (see the README).");
    return;
  }
  const db = buildCardDb(cardsJson, locationsJson);
  const rules = createRules(db);
  const audio = new AudioManager("audio/");
  audio.loadManifest();

  const ui = new UIManager({ rules, audio, fx, bg, board: null });
  const board = new BoardUI({ root: document.getElementById("screen-game"), rules, audio, fx, ui });
  ui.board = board;
  ui.init();

  const urls = [...db.cardList.map((c) => c.art), ...db.locationList.map((l) => l.art), ...Object.values(db.backs), db.locationBack];
  let loaded = false;
  const fill = document.getElementById("loader-fill");
  const text = document.getElementById("loader-text");
  const loading = preload(urls, (p) => {
    fill.style.width = Math.round(p * 100) + "%";
    fill.parentElement.setAttribute("aria-valuenow", String(Math.round(p * 100)));
    text.textContent = p < 1 ? `Shuffling the deck… ${Math.round(p * 100)}%` : "Ready!";
  }).then(() => (loaded = true));

  const splash = document.getElementById("screen-splash");
  let started = false;
  const go = async (e) => {
    if (started) return;
    if (e && e.type === "keydown" && ["F5", "F11", "F12", "Tab"].includes(e.key)) return;
    started = true;
    window.removeEventListener("keydown", go);
    audio.unlock();
    audio.sfx("coin");
    if (Settings.get().autoFullscreen) ui.requestFullscreen();
    if (!loaded) {
      ui.show("loading");
      await loading;
    }
    ui.show("menu");
  };
  splash.addEventListener("click", go);
  window.addEventListener("keydown", go);

  // Keep the layout right when phones rotate or browser bars appear.
  window.addEventListener("orientationchange", () => setTimeout(() => window.dispatchEvent(new Event("resize")), 250));
  // Expose for debugging in the console.
  window.SMS = { rules, db, ui, board, audio, Settings };
}

boot();
