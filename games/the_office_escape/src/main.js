/* Starts the game: checks the device, loads the models, then waits for the first click on the splash screen (splash.js). */
import { $ } from "./core/util.js";
import { webglAvailable } from "./core/gfx.js";
import { Game } from "./game.js";
import { setupKeyboardView } from "./ui/keyboardView.js";

async function boot() {
  if (!webglAvailable()) {
    SplashScreen.fail("This browser can't show 3D graphics (WebGL 2). Try an up-to-date Chrome, Edge, Firefox or Safari, and check that hardware acceleration is on.");
    return;
  }
  setupKeyboardView(".screen");
  const game = new Game($("#view"));
  if (new URLSearchParams(location.search).has("debug")) (await import("./debug.js")).install(game);
  try {
    await game.load(SplashScreen.progress);
  } catch (error) {
    console.error(error);
    SplashScreen.fail("The office couldn't be loaded. Check your connection and reload the page.");
    return;
  }
  SplashScreen.setup({
    onTap: () => {
      game.audio.start();
      game.audio.setMusic("menu");
    },
    onOpen: () => game.toMenu(),
    onTurned: () => game.pause(),
  });
  SplashScreen.ready();
  document.body.dataset.ready = "1";
}
boot();
