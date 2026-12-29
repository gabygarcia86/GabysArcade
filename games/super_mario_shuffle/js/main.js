/*
 * Super Mario Shuffle: boot.
 *   1. Load the card data and build the rules engine.
 *   2. Start the generated background and cut the card artwork out of its sprite sheet.
 *   3. Wait for the first tap on the splash screen (splash.js): it unlocks audio and enters
 *      full screen in landscape (browsers only allow both after the player interacts), then
 *      opens the main menu.
 */
import { buildCardDb } from "./cardManager.js";
import { loadCardArt } from "./cardArt.js";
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

function fatal(message) {
  const box = document.createElement("div");
  box.className = "modal-backdrop";
  document.getElementById("splash").hidden = true;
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

  try {
    await loadCardArt(db, (p) => SplashScreen.progress(p, p < 1 ? `Shuffling the deck… ${Math.round(p * 100)}%` : "Ready!"));
  } catch (err) {
    console.error(err);
    fatal("The card artwork couldn't be loaded. Check your connection and reload the page.");
    return;
  }
  ui.drawCardArt();
  SplashScreen.setup({
    fullscreen: () => Settings.get().autoFullscreen,
    onTap: () => {
      audio.unlock();
      audio.sfx("coin");
      audio.playMusic("menu");
    },
    onOpen: () => ui.show("menu"),
    // A match against the computer waits in its pause menu. A card the player is choosing stays open.
    onTurned: () => {
      const match = ui.current === "game" && board.ctrl;
      if (match && match.kind !== "online" && !board.modal && board.view?.phase !== "MATCH_COMPLETE") board.openPause();
    },
  });
  SplashScreen.ready({ text: "Best with sound on" });

  // Keep the layout right when phones rotate or browser bars appear.
  window.addEventListener("orientationchange", () => setTimeout(() => window.dispatchEvent(new Event("resize")), 250));
  // Expose for debugging in the console.
  window.SMS = { rules, db, ui, board, audio, Settings };
}

boot();
