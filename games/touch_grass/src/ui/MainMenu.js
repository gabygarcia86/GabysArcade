// The main menu, choosing a mode, the short guide and the credits
import { DURATIONS, SCORE, VERSION } from '../config.js';
import { fmt } from '../core/utils.js';
import { ICON, points } from './icons.js';

export const head = (title, right = '') => `<div class="head"><button type="button" class="btn small ghost back" data-do="back" aria-label="Back">${ICON.back}<span>Back</span></button><h2>${title}</h2>${right}</div>`;

// What every key and button does. Shown in How to play and in Settings > Controls.
const keys = (title, list) => `<h3>${title}</h3><dl class="keys">${list.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl>`;
export const KEYS = {
  keyboard: keys('Keyboard and mouse', [['W A S D', 'Walk (or arrow keys)'], ['Mouse', 'Look around'], ['F (hold)', 'Touch the grass'], ['Wheel', 'Camera distance'], ['E', 'Roll. Hold to keep rolling'], ['Esc or P', 'Pause'], ['Space', 'Jump'], ['M', 'Sound on or off'], ['Shift (hold)', 'Run']]),
  touch: keys('Touch', [['Left side', 'Joystick. Push it all the way to sprint'], ['Right side', 'Swipe to look around'], ['Buttons', 'Touch Grass (hold), Roll, Jump, and Sprint (tap it on and off, or hold it)'], ['Two fingers', 'Camera distance']]),
  gamepad: keys('Gamepad', [['Sticks', 'Walk and look around'], ['X (hold)', 'Touch the grass'], ['A', 'Jump'], ['B', 'Roll'], ['Triggers', 'Run'], ['Start', 'Pause']]),
};

export class MainMenu {
  constructor(ui) { this.ui = ui; }
  html() {
    const d = this.ui.save.data;
    return `<div class="menu"><h1 class="logo"><span class="logo-img" role="img" aria-label="Touch Grass"></span></h1>
      <div class="menu-list">
        <button type="button" class="btn go big" data-do="open:modes" data-first>Play</button>
        <div class="duo"><button type="button" class="btn" data-do="open:shop">Customize Robot</button><button type="button" class="btn" data-do="open:boards">Leaderboards</button></div>
        <div class="pair"><button type="button" class="btn ghost" data-do="open:settings">Settings</button><button type="button" class="btn ghost" data-do="open:credits">Credits</button></div>
        <a class="btn ghost" href="../../index.html">${ICON.back}Gaby&rsquo;s Arcade</a>
      </div></div>
      <div class="menu-foot"><span class="wallet" title="Your points">${points(fmt(d.points))}</span></div>`;
  }
  enter() { this.ui.game.view.offset(innerWidth > innerHeight ? 0.17 : 0, 0); if (this.ui.game.state === 'shop') this.ui.game.closeShop(); }
}

export class ModeMenu {
  constructor(ui) { this.ui = ui; }
  html() {
    const d = this.ui.save.data;
    return `<div class="panel wide">${head('Choose how to play', `<button type="button" class="btn small ghost" data-do="open:help">How to play</button>`)}
      <div class="modes">
        <section class="mode"><h3>${ICON.clock}Timed Mode</h3><p>Earn as many points as you can before the time runs out. Each length has its own online leaderboard.</p>
          <div class="times">${DURATIONS.map((m, i) => `<button type="button" class="time" data-do="play:${m}" ${i === 0 ? 'data-first' : ''}><b>${m}</b><span>${m === 1 ? 'minute' : 'minutes'}</span><small>${d.best[m] ? `Best ${fmt(d.best[m])}` : 'No score'}</small></button>`).join('')}</div></section>
        <section class="mode zen"><h3>${ICON.leaf}Zen Mode</h3><p>No clock and no goal. Walk, roll and touch grass for as long as you like, through sunny days, rain, snow and moonlight.</p><button type="button" class="btn go" data-do="play:zen">Start Zen Mode</button></section>
      </div><p class="hint">Every point you earn, in both modes, is yours to spend on your robot.</p></div>`;
  }
  enter() { this.ui.game.view.offset(0, 0); }
}

export class Help {
  constructor(ui) { this.ui = ui; }
  html() {
    return `<div class="panel wide">${head('How to play')}<div class="scroll">
      <div class="earn">${[['Touch the grass', SCORE.touch], ['Roll through it', SCORE.roll], ['Walk through it', SCORE.walk]].map(([n, v]) => `<div><b>+${v}</b><span>${n}</span><small>points a second</small></div>`).join('')}</div>
      <p class="mid">Nothing counts in the air or on the stone paths. Look for <em>golden grass</em>: touching it pays double until it has had enough.</p>
      ${KEYS.keyboard}${KEYS.touch}${KEYS.gamepad}</div></div>`;
  }
}

export class Credits {
  constructor(ui) { this.ui = ui; }
  html() {
    return `<div class="panel wide">${head('Credits')}<div class="scroll credits">
      <h3>Touch Grass</h3><p>A Gaby&rsquo;s Arcade game. Version ${VERSION}.</p>
      <h3>Made with</h3><p>three.js for the 3D graphics (MIT license), Supabase for the online leaderboards, and Blender and Art Motion Studio for the robot, the stones and the pictures. The field itself, with its grass, trees, paths, sky and weather, is grown by the game&rsquo;s own code, and so are the music and the sounds.</p>
      <h3>Font</h3><p>Oxanium by Severin Meyer, SIL Open Font License 1.1.</p>
      <h3>And now</h3><p>Go outside for a bit. The real thing has even better graphics.</p></div></div>`;
  }
}
