// Starts everything: the save, the sound, the pages and the game, and connects them to the splash screen.
import { SaveManager } from './core/SaveManager.js';
import { AudioManager } from './core/AudioManager.js';
import { InputManager } from './core/InputManager.js';
import { Game } from './core/Game.js';
import { UI } from './ui/UI.js';
import { TouchControls } from './ui/TouchControls.js';
import { setupKeyboardView } from './ui/keyboardView.js';

const splash = window.SplashScreen, NO_START = 'The game could not start on this device. It needs a browser with WebGL 2.';

try {
  const save = new SaveManager(), audio = new AudioManager(save), input = new InputManager(document.getElementById('view')), ui = new UI({ save, audio, input });
  ui.applyControls = () => { const s = save.settings; input.sensitivity = s.sensitivity; input.invert = s.invert; input.capture = s.capture; if (ui.game) ui.game.weather.flashes = s.flashes; };
  const game = new Game({ save, audio, input, ui });
  ui.game = game;
  ui.touch = new TouchControls(input, save, document.getElementById('corner'));
  ui.touch.onSound = () => audio.play('click');
  ui.applyControls();
  setupKeyboardView('.page');
  window.touchGrass = game;

  splash.setup({
    onTap: () => { audio.unlock(); audio.setMusic('menu'); audio.play('start'); },
    onOpen: () => { ui.only('main'); },
    // Upright: the "Turn your device" screen covers the game. Turning back never resumes it.
    onTurned: (now) => { ui.blocked = now; if (now) { if (ui.touch.editing) ui.touch.stop(false); game.pause(); audio.hold(); } else { audio.release(); ui.sync(); } },
  });
  const pause = () => { if (game.state === 'play') game.pause(); };
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
  window.addEventListener('blur', pause);
  let full = false;
  for (const t of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(t, () => { const now = !!(document.fullscreenElement || document.webkitFullscreenElement); if (full && !now) pause(); full = now; });

  (async () => {
    for (;;) {
      try { await game.load((v) => splash.progress(v, 'Growing the grass')); break; } catch (error) {
        console.error(error);
        if (!error.download) { splash.fail(NO_START); return; }
        await splash.askAgain('The download failed. Check your connection and try again.');
      }
    }
    ui.sync();
    splash.ready();
  })();
} catch (error) { console.error(error); splash.fail(NO_START); }
