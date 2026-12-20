/* Starts the game: checks the device, loads the models, then waits for the first click. */
import { $ } from "./core/util.js";
import { webglAvailable } from "./core/gfx.js";
import { Game } from "./game.js";
import { setupKeyboardView } from "./ui/keyboardView.js";
import { enterFullscreen } from "./core/fullscreen.js";

const text = $("#boot-text"), bar = $("#boot-load .bar i"), start = $("#boot-start");

async function boot() {
  if (!webglAvailable()) {
    text.textContent = "This browser can't show 3D graphics (WebGL 2). Try an up-to-date Chrome, Edge, Firefox or Safari, and check that hardware acceleration is on.";
    $("#boot-load .bar").hidden = true;
    return;
  }
  setupKeyboardView(".screen");
  const game = new Game($("#view"));
  if (new URLSearchParams(location.search).has("debug")) (await import("./debug.js")).install(game);
  try {
    await game.load((done, label) => { bar.style.width = `${Math.round(done * 100)}%`; if (label) text.textContent = label; });
  } catch (error) {
    console.error(error);
    text.textContent = "The office couldn't be loaded. Check your connection and reload the page.";
    return;
  }
  $("#boot-load").hidden = true;
  start.hidden = false;
  start.addEventListener("click", () => {
    // full screen and sound both need this click
    enterFullscreen();
    game.audio.start();
    $("#boot").classList.add("gone");
    game.toMenu();
  }, { once: true });
  document.body.dataset.ready = "1";
}
boot();
