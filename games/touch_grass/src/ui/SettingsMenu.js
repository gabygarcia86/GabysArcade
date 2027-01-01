// Settings: graphics, sound, controls and a few choices about the game. Everything applies at once and is saved.
import { NEEDS_POST, PRESET_ORDER, SWITCHES } from '../config.js';
import { head, KEYS } from './MainMenu.js';

const NAME = { auto: 'Auto', low: 'Low', medium: 'Medium', high: 'High', ultra: 'Ultra', custom: 'Custom' };
const TABS = { graphics: 'Graphics', audio: 'Audio', controls: 'Controls', game: 'Game' };

export class SettingsMenu {
  constructor(ui) { this.ui = ui; this.tab = 'graphics'; }
  html() { return `<div class="panel wide">${head('Settings')}<div class="tabs" role="tablist">${Object.entries(TABS).map(([k, n]) => `<button type="button" role="tab" class="tab" data-do="tab:${k}">${n}</button>`).join('')}</div><div class="scroll" id="t-body"></div></div>`; }
  enter() { this.fill(); }
  fill() {
    const body = document.getElementById('t-body');
    if (!body) return;
    for (const t of document.querySelectorAll('.p-settings .tab')) { const on = t.dataset.do === `tab:${this.tab}`; t.classList.toggle('on', on); t.setAttribute('aria-selected', on); }
    body.innerHTML = this[this.tab]();
  }
  // ---------------------------------------------------------------- Rows
  check(key, name, on, note = '', off = false) { return `<label class="set"><span>${name}${note ? `<small>${note}</small>` : ''}</span><input type="checkbox" class="sw" data-set="${key}" ${on ? 'checked' : ''} ${off ? 'disabled' : ''}></label>`; }
  slide(key, name, v, min = 0, max = 100, step = 5) { return `<label class="set"><span>${name}</span><input type="range" data-set="${key}" min="${min}" max="${max}" step="${step}" value="${Math.round(v * 100)}"><output>${Math.round(v * 100)}%</output></label>`; }

  graphics() {
    const s = this.ui.save, g = s.gfx, now = s.custom ? 'custom' : s.settings.quality, chip = (k) => `<button type="button" class="chip ${now === k ? 'on' : ''}" data-do="preset:${k}" aria-pressed="${now === k}">${NAME[k]}</button>`;
    const note = now === 'auto' ? `Auto uses ${NAME[s.preset]} on this device.` : now === 'custom' ? `Based on ${NAME[s.preset]}, with your own changes. Choose a preset to undo them.` : now === 'ultra' ? 'For fast graphics cards.' : '';
    return `<div class="presets">${['auto', ...PRESET_ORDER, 'custom'].map(chip).join('')}</div><p class="hint">${note || '&nbsp;'}</p><div class="sets">${SWITCHES.map(([k, name, options]) => {
      const off = !g.post && (NEEDS_POST.includes(k));
      if (options === 'bool') return this.check(`gfx.${k}`, name, g[k], '', off);
      const list = options.filter((o) => !(k === 'aa' && o[0] === 'fxaa' && !g.post));
      return `<label class="set"><span>${name}</span><select data-set="gfx.${k}">${list.map(([v, n]) => `<option value="${v}" ${g[k] === v ? 'selected' : ''}>${n}</option>`).join('')}</select></label>`;
    }).join('')}</div>`;
  }
  audio() { const s = this.ui.save.settings; return `<div class="sets one">${this.slide('master', 'Everything', s.master)}${this.slide('music', 'Music', s.music)}${this.slide('sfx', 'Effects', s.sfx)}${this.slide('env', 'Wind, rain and birds', s.env)}${this.check('muted', 'Mute all sound', s.muted)}</div>`; }
  controls() {
    const s = this.ui.save.settings, t = this.ui.touch.cfg;
    const camera = `<h3>Camera</h3><div class="sets one">${this.slide('sensitivity', 'Camera speed', s.sensitivity, 30, 250, 10)}${this.check('invert', 'Invert up and down', s.invert)}${this.check('follow', 'Camera swings behind the robot', s.follow)}${this.check('capture', 'Catch the mouse during a game', s.capture, 'Off: hold a mouse button to look around')}</div>`;
    const touch = `${KEYS.touch}<div class="sets one">${this.slide('touch.size', 'Button size', t.size, 70, 150, 5)}${this.slide('touch.alpha', 'Button visibility', t.alpha, 25, 100, 5)}</div>
      <div class="pair"><button type="button" class="btn" data-do="edit">Edit touch layout</button><button type="button" class="btn ghost" data-do="layout">Restore default layout</button></div>`;
    return this.ui.wantsTouch ? touch + camera + KEYS.gamepad + KEYS.keyboard : KEYS.keyboard + camera + KEYS.gamepad + touch; // what this device uses comes first
  }
  game() { const s = this.ui.save.settings; return `<div class="sets one">${this.check('distance', 'Show the distance', s.distance)}${this.check('flashes', 'Lightning in thunderstorms', s.flashes, 'Off: thunder only')}${this.check('fps', 'Show frames per second', s.fps)}</div><div class="pair"><button type="button" class="btn ghost" data-do="open:help">How to play</button><button type="button" class="btn ghost" data-do="hints">Show the hints again</button></div>`; }

  // ---------------------------------------------------------------- Changes
  changed(el) {
    const key = el.dataset.set;
    if (!key) return;
    const s = this.ui.save.settings, range = el.type === 'range', v = el.type === 'checkbox' ? el.checked : range ? Number(el.value) / 100 : el.value;
    if (range) el.nextElementSibling.textContent = `${el.value}%`;
    if (key.startsWith('gfx.')) {
      const k = key.slice(4), options = SWITCHES.find((o) => o[0] === k)[2];
      s.gfx[k] = options === 'bool' ? v : options.find((o) => String(o[0]) === v)[0];
      if (s.quality === 'auto') s.quality = this.ui.save.preset; // the player has chosen, so Auto must not change it anymore
      this._graphics(key);
    } else if (key.startsWith('touch.')) { this.ui.touch.cfg[key.slice(6)] = v; this.ui.touch.apply(); } else { s[key] = v; this.ui.audio.volumes(); this.ui.applyControls(); this.ui.sync(); if (key === 'sfx') this.ui.audio.play('point'); }
    this.ui.save.write();
  }
  _graphics(focus) {
    const body = document.getElementById('t-body'), top = body.scrollTop;
    this.ui.save.write();
    this.ui.game.applyGraphics();
    this.fill();
    body.scrollTop = top;
    body.querySelector(focus.startsWith('preset') ? `[data-do="${focus}"]` : `[data-set="${focus}"]`)?.focus({ preventScroll: true });
  }
  act(act, arg) {
    const s = this.ui.save.settings;
    if (act === 'tab') { this.tab = arg; this.fill(); document.querySelector('.p-settings .tab.on')?.focus({ preventScroll: true }); }
    if (act === 'preset') { if (arg === 'custom') { if (!this.ui.save.custom) this.ui.toast('Change any setting below to make your own.'); return; } s.quality = arg; s.auto = ''; s.gfx = {}; this._graphics(`preset:${arg}`); }
    if (act === 'edit') { this.ui.page.hidden = true; document.body.classList.add('is-editing'); this.ui.touch.start(() => { document.body.classList.remove('is-editing'); this.ui.page.hidden = false; this.ui.sync(); document.querySelector('[data-do="edit"]')?.focus({ preventScroll: true }); }); this.ui.sync(); }
    if (act === 'layout') { this.ui.touch.reset(); this.ui.toast('The touch controls are back in their places.'); }
    if (act === 'hints') { this.ui.save.data.seen = {}; this.ui.save.write(); this.ui.toast('You’ll see the hints in your next game.'); }
  }
}
