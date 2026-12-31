// On-screen touch controls: a joystick, the action buttons and a camera-drag area behind them.
// Every control can be moved and resized in the layout editor (Settings > Touch controls >
// Edit layout). Positions are stored as a share of the screen so they survive rotation and
// different phones, and each control has its own size on top of the global size slider.
import { clamp } from './utils.js';

// Centre of each control as a fraction of the screen, tuned for a landscape phone.
export const TOUCH_DEFAULTS = {
  stick: { x: 0.14, y: 0.7 },
  light: { x: 0.89, y: 0.72 },
  heavy: { x: 0.765, y: 0.86 },
  dodge: { x: 0.77, y: 0.6 },
  jump: { x: 0.935, y: 0.46 },
  block: { x: 0.65, y: 0.76 },
  special: { x: 0.82, y: 0.38 },
  lock: { x: 0.66, y: 0.56 },
  interact: { x: 0.55, y: 0.84 },
};
export const TOUCH_LABELS = {
  stick: 'Move stick', light: 'Attack', heavy: 'Heavy attack', dodge: 'Dodge / sprint', jump: 'Jump',
  block: 'Block', special: 'Special', lock: 'Lock on', interact: 'Use',
};
const SCALE_MIN = 0.6, SCALE_MAX = 1.8;
const STICK_DEAD = 0.12; // share of the stick's reach that reads as no input
const STICK_ZONE = 0.5; // a touch on this share of the screen, from the left, takes the stick

export class TouchControls {
  constructor(controls) {
    this.controls = controls;
    this.game = controls.game;
    this.root = document.getElementById('touch');
    this.bar = document.getElementById('touch-edit-bar');
    this.editing = false;
    this.editLayout = {};
    this.editScales = {};
    this.selected = null;
    // The placed stick is only a resting hint. The working stick floats: it appears wherever the
    // thumb lands and is positioned straight from the touch's screen coordinates.
    this.stickEl = this.root.querySelector('[data-ctl="stick"]');
    this.float = document.createElement('div');
    this.float.className = 'joy-float hidden';
    this.float.innerHTML = '<div class="joy-base active"><div class="joy-knob"></div></div>';
    this.root.appendChild(this.float);
    this.base = this.float.querySelector('.joy-base');
    this.knob = this.float.querySelector('.joy-knob');
    this.stickPointer = null;
    this._bindInput();
    this._bindEditor();
    addEventListener('resize', () => this.apply());
    // Entering or leaving full screen, or turning the device, can strand a touch mid-gesture:
    // start the controls afresh so the next touch is clean.
    const fresh = () => {
      this.stickPointer = null;
      this.controls.lookTouch.id = null;
      this.resetStick();
      this.apply();
    };
    document.addEventListener('fullscreenchange', fresh);
    document.addEventListener('webkitfullscreenchange', fresh);
    if (screen.orientation && screen.orientation.addEventListener) screen.orientation.addEventListener('change', fresh);
    this.apply();
  }

  get settings() {
    const s = this.game.save.settings;
    if (!s.touch) s.touch = {};
    const t = s.touch;
    if (t.size == null) t.size = 1;
    if (t.opacity == null) t.opacity = 0.85;
    if (t.forceShow == null) t.forceShow = false;
    if (!t.layout) t.layout = {};
    if (!t.scales) t.scales = {};
    return t;
  }

  // ---------------------------------------------------------------- input
  _bindInput() {
    const c = this.controls;
    const joy = c.joy;
    const stick = this.stickEl;
    const look = document.getElementById('look-zone');
    // The stick centres exactly under the thumb, so the first touch never reads as a push.
    const grab = (e, el) => {
      c.usingTouch = true;
      joy.id = e.pointerId;
      this.stickPointer = e.pointerId;
      joy.ox = e.clientX; joy.oy = e.clientY; joy.x = 0; joy.y = 0;
      const size = stick.offsetWidth || 150;
      this.float.style.width = this.float.style.height = `${size}px`;
      this.float.classList.remove('hidden');
      stick.classList.add('in-use');
      this._placeBase();
      this.updateKnob(0, 0);
      if (el) try { el.setPointerCapture(e.pointerId); } catch (err) { /* older browsers */ }
    };
    // A thumb anywhere on the left part of the screen, or on the resting stick wherever the
    // player has placed it, takes the stick. Buttons sit above this layer and keep their touches.
    stick.addEventListener('pointerdown', (e) => {
      if (this.editing) return;
      e.preventDefault();
      grab(e, stick);
    });
    // Move and release are heard on the window, so they arrive wherever the thumb wanders and
    // even while the controls are hidden for a cutscene or the pause menu.
    addEventListener('pointermove', (e) => {
      if (e.pointerId === joy.id) this._moveStick(e);
      // A thumb still down after the stick was reset (cutscene, pause) takes it back on its next
      // move instead of leaving the stick dead until it is lifted.
      else if (joy.id === null && e.pointerId === this.stickPointer && !this.editing) grab(e, null);
    });
    const endStick = (e) => {
      if (e.pointerId !== this.stickPointer) return;
      this.stickPointer = null;
      this.resetStick();
    };
    addEventListener('pointerup', endStick);
    addEventListener('pointercancel', endStick);
    // Keep the browser's own gestures (scroll, zoom, pull-to-refresh, text selection) off the
    // controls. touch-action should already do this, but some tablets start a gesture anyway, and
    // a browser gesture cancels the touch, which would drop the stick the moment it appears.
    const block = (e) => { if (!this.editing && e.cancelable && e.target.closest && e.target.closest('#touch')) e.preventDefault(); };
    document.addEventListener('touchstart', block, { passive: false });
    document.addEventListener('touchmove', block, { passive: false });
    if (/[?&]touchdebug\b/.test(location.search)) this._debug();

    // Dragging on the right part of the screen (anywhere that isn't a control) turns the camera.
    const lt = c.lookTouch;
    look.addEventListener('pointerdown', (e) => {
      if (this.editing) return;
      c.usingTouch = true;
      if (joy.id === null && e.clientX < innerWidth * STICK_ZONE) { e.preventDefault(); grab(e, look); return; }
      lt.id = e.pointerId; lt.x = e.clientX; lt.y = e.clientY;
      try { look.setPointerCapture(e.pointerId); } catch (err) { /* older browsers */ }
    });
    look.addEventListener('pointermove', (e) => {
      if (e.pointerId !== lt.id) return;
      c.look.x += (e.clientX - lt.x) * 1.6;
      c.look.y += (e.clientY - lt.y) * 1.6;
      lt.x = e.clientX; lt.y = e.clientY;
    });
    const endLook = (e) => { if (e.pointerId === lt.id) lt.id = null; };
    look.addEventListener('pointerup', endLook);
    look.addEventListener('pointercancel', endLook);

    this.root.querySelectorAll('.t-btn[data-action]').forEach((btn) => {
      const action = btn.dataset.action;
      btn.addEventListener('pointerdown', (e) => {
        if (this.editing) return;
        e.preventDefault();
        c.usingTouch = true;
        try { btn.setPointerCapture(e.pointerId); } catch (err) { /* older browsers */ }
        btn.classList.add('down');
        c.press(action);
        if (action === 'dodge') c.press('sprint');
        if (navigator.vibrate) try { navigator.vibrate(8); } catch (err) { /* not allowed */ }
      });
      const up = () => {
        btn.classList.remove('down');
        c.release(action);
        if (action === 'dodge') c.release('sprint');
      };
      btn.addEventListener('pointerup', up);
      btn.addEventListener('pointercancel', up);
      btn.addEventListener('lostpointercapture', up);
      btn.addEventListener('contextmenu', (e) => e.preventDefault());
    });
  }

  _moveStick(e) {
    const joy = this.controls.joy;
    const R = (this.base.offsetWidth || 120) * 0.5;
    let dx = e.clientX - joy.ox, dy = e.clientY - joy.oy;
    const d = Math.hypot(dx, dy);
    if (d > R) {
      // Past the rim the base follows the thumb, so reversing direction responds at once.
      joy.ox += dx * (1 - R / d); joy.oy += dy * (1 - R / d);
      dx *= R / d; dy *= R / d;
      this._placeBase();
    }
    // Small deadzone so a resting thumb doesn't creep the player along.
    const n = Math.min(d, R) / R;
    const k = n < STICK_DEAD ? 0 : (n - STICK_DEAD) / (1 - STICK_DEAD) / (n || 1);
    joy.x = (dx / R) * k; joy.y = (-dy / R) * k;
    this.updateKnob(dx / R, -dy / R);
  }

  // Add ?touchdebug to the URL to see the raw pointer events and the stick's state on screen.
  _debug() {
    const box = document.createElement('div');
    box.className = 'touch-debug';
    document.body.appendChild(box);
    const lines = [];
    const log = (e) => {
      const t = e.target;
      lines.push(`${e.type.replace('pointer', '')} #${e.pointerId} ${e.pointerType} (${Math.round(e.clientX)},${Math.round(e.clientY)}) ${t.id || t.className || t.tagName}`);
      if (lines.length > 12) lines.shift();
    };
    for (const type of ['pointerdown', 'pointerup', 'pointercancel', 'lostpointercapture']) addEventListener(type, log, true);
    let lastMove = 0;
    addEventListener('pointermove', (e) => { if (performance.now() - lastMove > 250) { lastMove = performance.now(); log(e); } }, true);
    addEventListener('blur', () => { lines.push('window blur'); });
    const tick = () => {
      const j = this.controls.joy;
      box.textContent = `stick #${j.id} x ${j.x.toFixed(2)} y ${j.y.toFixed(2)} | held by #${this.stickPointer} | float ${this.float.classList.contains('hidden') ? 'hidden' : 'shown'} | ${innerWidth}x${innerHeight}\n${lines.join('\n')}`;
      requestAnimationFrame(tick);
    };
    tick();
  }

  // The floating stick is position: fixed, so the touch's own screen coordinates place it.
  _placeBase() {
    const joy = this.controls.joy;
    this.float.style.left = `${joy.ox}px`;
    this.float.style.top = `${joy.oy}px`;
  }

  // Back to rest: no input, floating stick hidden, resting stick shown. Also used when gameplay
  // drops all input (cutscenes, pause); the thumb, if still down, takes the stick back on its next move.
  resetStick() {
    const joy = this.controls.joy;
    joy.id = null; joy.x = 0; joy.y = 0;
    this.float.classList.add('hidden');
    this.stickEl.classList.remove('in-use');
    this.updateKnob(0, 0);
  }

  // x, y: the thumb's offset (-1..1, y up), drawn without the deadzone so the knob tracks the thumb.
  updateKnob(x = this.controls.joy.x, y = this.controls.joy.y) {
    const R = (this.base.offsetWidth || 120) * 0.36;
    this.knob.style.transform = `translate(${x * R}px, ${-y * R}px)`;
  }

  // ---------------------------------------------------------------- layout
  layout() {
    const saved = this.settings.layout;
    const out = {};
    for (const k of Object.keys(TOUCH_DEFAULTS)) {
      const s = saved[k];
      out[k] = s && Number.isFinite(s.x) && Number.isFinite(s.y) ? s : TOUCH_DEFAULTS[k];
    }
    return this.editing ? Object.assign(out, this.editLayout) : out;
  }
  scales() {
    const saved = this.settings.scales;
    const out = {};
    for (const k of Object.keys(TOUCH_DEFAULTS)) out[k] = clamp(Number(saved[k]) || 1, SCALE_MIN, SCALE_MAX);
    return this.editing ? Object.assign(out, this.editScales) : out;
  }

  apply() {
    const t = this.settings;
    this.root.style.setProperty('--t-size', t.size);
    this.root.style.setProperty('--t-opacity', t.opacity);
    const lay = this.layout(), sc = this.scales();
    this.root.querySelectorAll('.t-ctl').forEach((el) => {
      const k = el.dataset.ctl;
      const p = lay[k];
      el.style.setProperty('--t-scale', sc[k] || 1);
      if (p) { el.style.left = `${p.x * 100}%`; el.style.top = `${this._clear(el, p) * 100}%`; }
      el.classList.toggle('selected', this.editing && this.selected === k);
    });
    this.root.classList.toggle('editing', this.editing);
  }

  // How far down the control has to be to stay clear of the mute, full screen and pause buttons.
  _clear(el, { x, y }) {
    const half = el.offsetWidth / 2; // 0 while the controls are hidden; apply() runs again when they show
    const c = document.getElementById('corner').getBoundingClientRect();
    if (!half || !c.width || x * innerWidth + half < c.left - 6) return y;
    return Math.max(y, (c.bottom + 6 + half) / innerHeight);
  }

  // Shown during play on touch screens, or always when the player asks for it.
  get wanted() {
    return this.controls.usingTouch || this.settings.forceShow;
  }

  // ---------------------------------------------------------------- layout editor
  _bindEditor() {
    this.root.querySelectorAll('.t-ctl').forEach((el) => {
      el.addEventListener('pointerdown', (e) => {
        if (!this.editing) return;
        e.preventDefault();
        e.stopPropagation();
        this.select(el.dataset.ctl);
        try { el.setPointerCapture(e.pointerId); } catch (err) { /* older browsers */ }
        const move = (ev) => {
          const x = clamp(ev.clientX / innerWidth, 0.04, 0.96);
          const y = this._clear(el, { x, y: clamp(ev.clientY / innerHeight, 0.14, 0.96) });
          this.editLayout[el.dataset.ctl] = { x, y };
          el.style.left = `${x * 100}%`;
          el.style.top = `${y * 100}%`;
        };
        const up = () => {
          el.removeEventListener('pointermove', move);
          el.removeEventListener('pointerup', up);
          el.removeEventListener('pointercancel', up);
        };
        el.addEventListener('pointermove', move);
        el.addEventListener('pointerup', up);
        el.addEventListener('pointercancel', up);
      });
    });
    this.bar.addEventListener('click', (e) => {
      const b = e.target.closest('[data-te]');
      if (!b || !this.editing) return;
      this.game.audio.sfx('ui');
      const a = b.dataset.te;
      if (a === 'smaller' || a === 'bigger') this.setSelectedScale(this.selectedScale() + (a === 'bigger' ? 0.1 : -0.1));
      else if (a === 'defaults') { this.editLayout = { ...TOUCH_DEFAULTS }; this.editScales = {}; for (const k of Object.keys(TOUCH_DEFAULTS)) this.editScales[k] = 1; this.apply(); this._renderBar(); }
      else if (a === 'save') this.endEdit(true);
      else if (a === 'cancel') this.endEdit(false);
    });
  }

  select(k) {
    this.selected = k;
    this.apply();
    this._renderBar();
  }
  selectedScale() { return this.selected ? this.scales()[this.selected] : 1; }
  setSelectedScale(s) {
    if (!this.selected) return;
    this.editScales[this.selected] = clamp(Math.round(s * 10) / 10, SCALE_MIN, SCALE_MAX);
    this.apply();
    this._renderBar();
  }

  startEdit(onDone) {
    this.onDone = onDone;
    this.editing = true;
    this.editLayout = {};
    this.editScales = {};
    this.selected = 'light';
    this.controls.releaseAll();
    this.root.classList.remove('hidden');
    this.bar.classList.remove('hidden');
    this.game.ui.corner();
    this.apply();
    this._renderBar();
  }

  endEdit(save) {
    if (save) {
      const t = this.settings;
      t.layout = { ...this.layout() };
      t.scales = { ...this.scales() };
      this.game.save.save();
      this.game.ui.toast('Touch layout saved');
    }
    this.editing = false;
    this.selected = null;
    this.bar.classList.add('hidden');
    this.root.classList.add('hidden');
    this.apply();
    const cb = this.onDone;
    this.onDone = null;
    if (cb) cb();
  }

  resetLayout() {
    const t = this.settings;
    t.layout = {};
    t.scales = {};
    this.game.save.save();
    this.apply();
  }

  _renderBar() {
    const k = this.selected;
    this.bar.innerHTML = `
      <p class="te-hint">Drag any control to move it. Tap one to select it, then change its size.</p>
      <div class="te-row">
        <span class="te-sel">Selected: <b>${k ? TOUCH_LABELS[k] : 'None'}</b></span>
        <span class="te-size"><button type="button" class="btn small" data-te="smaller" aria-label="Smaller">−</button><b>${Math.round(this.selectedScale() * 100)}%</b><button type="button" class="btn small" data-te="bigger" aria-label="Bigger">+</button></span>
        <span class="te-actions"><button type="button" class="btn small" data-te="defaults">Defaults</button><button type="button" class="btn small ghost" data-te="cancel">Cancel</button><button type="button" class="btn small save" data-te="save">Save</button></span>
      </div>`;
  }
}
