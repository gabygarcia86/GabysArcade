// Entry point: boots the game, shows loading progress, then waits for the first tap or key press on
// the splash screen (splash.js starts full screen, landscape and audio with it) before the main menu.
import { Game } from './game.js';
import { loadModelManifest, warmModels } from './models.js';

const progress = SplashScreen.progress;

async function boot() {
  if (!window.WebGLRenderingContext) throw new Error('This browser does not support WebGL, which The Last Samurai needs.');
  progress(0.05, 'Sharpening the blade...');
  await loadModelManifest((p) => progress(0.05 + p * 0.1));
  warmModels(['hiroshi', 'samurai', 'ninja', 'heavy', 'sumo', 'elite']);
  const game = new Game();
  window.__game = game;
  await game.init(progress);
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
}

boot().catch((err) => {
  console.error(err);
  window.showBootError(`The Last Samurai couldn't start: ${err && err.message ? err.message : err}`);
});
