// Entry point: boots the game, shows loading progress, then waits for the first tap or key press
// (needed to start audio and enter full screen) before showing the main menu.
import { Game } from './game.js';
import { loadModelManifest, warmModels } from './models.js';

const fill = document.getElementById('load-fill');
const text = document.getElementById('load-text');
const progress = (v, msg) => {
  fill.style.width = `${Math.round(v * 100)}%`;
  if (msg) text.textContent = msg;
};

async function boot() {
  if (!window.WebGLRenderingContext) throw new Error('This browser does not support WebGL, which The Last Samurai needs.');
  progress(0.05, 'Sharpening the blade...');
  await loadModelManifest((p) => progress(0.05 + p * 0.1));
  warmModels(['hiroshi', 'samurai', 'ninja', 'heavy', 'sumo', 'elite']);
  const game = new Game();
  window.__game = game;
  await game.init(progress);
  progress(1, 'Ready');
  document.getElementById('loading').classList.add('hidden');
  game.ui.splash(() => game.firstInteraction());
  // Any key also counts as the first interaction on the splash screen.
  const onKey = (e) => {
    if (game.ui.current !== 'splash') { removeEventListener('keydown', onKey); return; }
    if (e.code === 'Tab' || e.ctrlKey || e.metaKey || e.altKey) return;
    removeEventListener('keydown', onKey);
    game.firstInteraction();
  };
  addEventListener('keydown', onKey);
}

boot().catch((err) => {
  console.error(err);
  window.showBootError(`The Last Samurai couldn't start: ${err && err.message ? err.message : err}`);
});
