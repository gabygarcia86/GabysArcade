// Starts everything: the save, the sound, the pages and the game, and connects them to the splash screen.
import { Save } from './storage/save.js';
import { AudioEngine } from './audio/audio.js';
import { Input } from './core/input.js';
import { UI } from './ui/ui.js';
import { TouchControls } from './ui/touchControls.js';
import { setupKeyboardView } from './ui/keyboardView.js';
import { Game } from './core/game.js';
import { ZONES } from './generation/zones.js';
import { PORTRAIT_OK } from './core/config.js';

const splash = window.SplashScreen, save = new Save(), audio = new AudioEngine(save), input = new Input(), ui = new UI({ save, audio, input });

try {
  const game = new Game({ save, audio, input, ui }); ui.game = game; ui.touch = new TouchControls(input, save, document.getElementById('corner')); ui.touch.onSound = () => audio.play('click'); ui.names = Object.fromEntries(Object.entries(ZONES).map(([k, z]) => [k, z.name])); setupKeyboardView('.page'); window.snowFree = game;
  const upright = window.matchMedia('(orientation: portrait) and (pointer: coarse)');
  // The game can be played upright only on devices that can't be turned from here, such as iPhones.
  const canTurn = !!(document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen) && typeof screen.orientation?.lock === 'function';
  splash.setup({
    portrait: PORTRAIT_OK && !canTurn, portraitIfStuck: PORTRAIT_OK,
    onTap: () => { audio.unlock(); audio.setMusic('menu'); audio.play('start'); },
    onOpen: () => { ui.only('main'); ui.sync(); },
    onTurned: (now) => { ui.blocked = now; if (now) { if (ui.touch.editing) ui.touch.stop(false); game.pause(); } else { game.last = performance.now(); ui.sync(); } },
  });
  const pause = () => { if (game.state === 'run' || game.state === 'intro') game.pause(); };
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); }); window.addEventListener('blur', pause); let full = false;
  for (const t of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(t, () => { const now = !!(document.fullscreenElement || document.webkitFullscreenElement); if (full && !now) pause(); full = now; });
  upright.addEventListener?.('change', () => { if (game.state === 'run') game.pause(); });
  (async () => {
    for (;;) {
      try { await game.load((v) => splash.progress(v, 'Waxing the board')); break; } catch (error) { console.error(error); if (!error.download) { splash.fail('The game could not start on this device. It needs a browser with WebGL 2.'); return; } await splash.askAgain('The download failed. Check your connection and try again.'); }
    }
    ui.sync(); splash.ready();
  })();
} catch (error) { console.error(error); splash.fail('The game could not start on this device. It needs a browser with WebGL 2.'); }
