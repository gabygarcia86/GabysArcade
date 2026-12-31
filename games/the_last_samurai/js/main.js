// Entry point: loads what the main menu needs, then waits for the first tap or key press on the
// splash screen (splash.js starts full screen, landscape and audio with it) before the menu opens.
// Everything else is fetched after that, in the background (needs.js has the lists).
import { Game } from './game.js';

const progress = SplashScreen.progress;

async function boot() {
  if (!window.WebGLRenderingContext) throw new Error('This browser does not support WebGL, which The Last Samurai needs.');
  progress(0.02, 'Sharpening the blade...');
  const game = new Game();
  window.__game = game;
  await game.init(progress);
  for (;;) {
    try { await game.openMenu(progress); break; } catch (e) {
      if (!e.download) throw e;
      await SplashScreen.askAgain("The game couldn't be downloaded. Check your internet connection.");
      progress(0.1, 'Trying again...');
    }
  }
  progress(1, 'Ready');
  SplashScreen.setup({
    fullscreen: () => game.save.settings.fullscreen,
    onTap: () => {
      game.audio.unlock();
      game.audio.setMusic('menu');
    },
    onOpen: () => game.ui.mainMenu(),
    onTurned: () => game.pause(),
  });
  SplashScreen.ready();
  game.fetchRest();
}

boot().catch((err) => {
  console.error(err);
  window.showBootError(`The Last Samurai couldn't start: ${err && err.message ? err.message : err}`);
});
