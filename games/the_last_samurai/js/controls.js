// Unified input: keyboard + mouse (pointer lock), gamepad, and touch (virtual joystick, camera drag
// area and action buttons). Gameplay reads actions, never raw keys.
import { isTouchDevice, clamp } from './utils.js';
import { TouchControls } from './touchControls.js';

const KEYMAP = {
  KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right',
  Space: 'jump', ShiftLeft: 'dodge', ShiftRight: 'dodge', KeyF: 'block', KeyC: 'block', KeyE: 'interact', KeyQ: 'special',
  Tab: 'pause', Escape: 'pause', KeyP: 'pause', KeyR: 'lock', KeyJ: 'light', KeyK: 'heavy', KeyM: 'mute', Backquote: 'fps',
};

export class Controls {
  constructor(game, canvas) {
    this.game = game;
    this.canvas = canvas;
    this.down = new Set();
    this.pressedSet = new Set();
    this.releasedSet = new Set();
    this.move = { x: 0, y: 0 };
    this.look = { x: 0, y: 0 };
    this.zoom = 0;
    this.enabled = true;
    this.isTouch = isTouchDevice();
    this.usingTouch = this.isTouch;
    this.locked = false;
    this.joy = { id: null, ox: 0, oy: 0, x: 0, y: 0 };
    this.lookTouch = { id: null, x: 0, y: 0 };
    this.pad = null;
    this.padPrev = [];
    this.padSeen = new Map();
    this.lastInput = 'keyboard';
    this._bind();
  }

  // ---------------------------------------------------------------- action queries
  press(action) {
    if (!this.down.has(action)) this.pressedSet.add(action);
    this.down.add(action);
  }
  release(action) {
    if (this.down.has(action)) this.releasedSet.add(action);
    this.down.delete(action);
  }
  pressed(a) { return this.enabled && this.pressedSet.has(a); }
  held(a) { return this.enabled && this.down.has(a); }
  released(a) { return this.releasedSet.has(a); }
  consume(a) { this.pressedSet.delete(a); }
  endFrame() {
    this.pressedSet.clear();
    this.releasedSet.clear();
    this.look.x = 0; this.look.y = 0;
    this.zoom = 0;
  }
  releaseAll() {
    for (const a of [...this.down]) this.release(a);
    this.joy.id = null; this.joy.x = 0; this.joy.y = 0;
    this.lookTouch.id = null;
    if (this.touchUI) this.touchUI.resetStick();
  }

  // Movement vector: x = right, y = forward. Length 0..1.
  readMove() {
    let x = 0, y = 0;
    if (this.down.has('left')) x -= 1;
    if (this.down.has('right')) x += 1;
    if (this.down.has('up')) y += 1;
    if (this.down.has('down')) y -= 1;
    const kl = Math.hypot(x, y);
    if (kl > 1) { x /= kl; y /= kl; }
    if (this.pad) {
      const ax = this.pad.axes[0] || 0, ay = this.pad.axes[1] || 0;
      if (Math.hypot(ax, ay) > 0.18) { x = ax; y = -ay; }
    }
    // The on-screen stick wins while a thumb is on it.
    if (this.joy.id !== null) { x = this.joy.x; y = this.joy.y; }
    this.move.x = x; this.move.y = y;
    return this.move;
  }

  // Mouse-look capture, for real mice only. On a touch screen a pointer lock reroutes every touch
  // to the canvas at (0,0), which leaves the touch controls dead until full screen is toggled.
  requestLock() {
    if (this.usingTouch || this._touchedRecently() || this.locked || !this.canvas.requestPointerLock) return;
    try {
      const p = this.canvas.requestPointerLock({ unadjustedMovement: false });
      if (p && p.catch) p.catch(() => {});
    } catch (e) { /* not available */ }
  }
  _touchedRecently() { return performance.now() - (this.lastTouchAt || -1e9) < 1500; }
  exitLock() {
    if (document.pointerLockElement) document.exitPointerLock();
  }

  // ---------------------------------------------------------------- event wiring
  _bind() {
    addEventListener('keydown', (e) => {
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT')) return;
      const a = KEYMAP[e.code];
      if (!a) return;
      if (e.code === 'Tab' || e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
      this.usingTouch = false;
      this.lastInput = 'keyboard';
      if (e.repeat) return;
      this.press(a);
      if (a === 'dodge') this.press('sprint');
    });
    addEventListener('keyup', (e) => {
      const a = KEYMAP[e.code];
      if (!a) return;
      this.release(a);
      if (a === 'dodge') this.release('sprint');
    });
    addEventListener('blur', () => this.releaseAll());

    const c = this.canvas;
    c.addEventListener('contextmenu', (e) => e.preventDefault());
    c.addEventListener('mousedown', (e) => {
      // Browsers follow a tap with a made-up mouse click. Mouse events carry no pointerType, so
      // spot those by their source or by a touch just before; a real mouse is never that close.
      if ((e.sourceCapabilities && e.sourceCapabilities.firesTouchEvents) || this._touchedRecently()) return;
      this.usingTouch = false;
      this.lastInput = 'mouse';
      if (this.game.state === 'playing' && !this.locked && !this.game.cinematic) {
        this.requestLock();
        return;
      }
      if (e.button === 0) this.press('light');
      else if (e.button === 2) this.press('heavy');
      else if (e.button === 1) { e.preventDefault(); this.press('lock'); }
    });
    addEventListener('mouseup', (e) => {
      if (e.button === 0) this.release('light');
      else if (e.button === 2) this.release('heavy');
      else if (e.button === 1) this.release('lock');
    });
    addEventListener('mousemove', (e) => {
      if (!this.locked) return;
      this.look.x += e.movementX;
      this.look.y += e.movementY;
    });
    c.addEventListener('wheel', (e) => { this.zoom += Math.sign(e.deltaY); e.preventDefault(); }, { passive: false });
    document.addEventListener('pointerlockchange', () => {
      const was = this.locked;
      this.locked = document.pointerLockElement === this.canvas;
      if (was && !this.locked && this.game.state === 'playing' && !this.usingTouch && !this.game.cinematic) this.game.pause();
    });

    this._bindTouch();
    addEventListener('gamepadconnected', () => this.game.ui && this.game.ui.toast('Controller connected'));
  }

  _bindTouch() {
    this.touchUI = new TouchControls(this);
    document.getElementById('pause-btn').addEventListener('click', (e) => {
      e.currentTarget.blur(); // so Space and Enter go back to the game
      // On the pause screen it resumes. pause() and resume() refuse everywhere else.
      if (this.game.state === 'paused') this.game.resume();
      else this.game.pause();
    });
    document.getElementById('mute-btn').addEventListener('click', (e) => {
      e.currentTarget.blur();
      this.game.toggleMute();
    });
    // Full screen toggle; hidden where the browser can't do it (for example iPhone Safari).
    const fs = document.getElementById('fs-btn');
    if (!(document.fullscreenEnabled || document.webkitFullscreenEnabled)) document.body.classList.add('no-fs');
    fs.addEventListener('click', async () => {
      this.game.audio.sfx('ui');
      await this.game.toggleFullscreen();
      fs.blur();
    });
    const sync = () => {
      const on = !!(document.fullscreenElement || document.webkitFullscreenElement);
      fs.classList.toggle('on', on);
      fs.setAttribute('aria-label', on ? 'Exit full screen' : 'Enter full screen');
      fs.title = on ? 'Exit full screen' : 'Full screen';
    };
    document.addEventListener('fullscreenchange', sync);
    document.addEventListener('webkitfullscreenchange', sync);
    sync();
    // Any touch on the page switches to touch controls (some touch laptops report a fine pointer),
    // and lets go of a mouse-look pointer lock, which would otherwise swallow every touch.
    const touched = (e) => {
      if (e.pointerType !== 'touch') return;
      this.lastTouchAt = performance.now();
      if (e.type !== 'pointerdown') return;
      if (document.pointerLockElement) this.exitLock();
      // A tap anywhere skips a cutscene (the touch buttons are hidden while one plays).
      if (this.game.cinematic) this.pressedSet.add('skip');
      if (this.usingTouch) return;
      this.usingTouch = true;
      if (this.game.ui) this.game.ui.refreshTouch();
    };
    addEventListener('pointerdown', touched, true);
    addEventListener('pointerup', touched, true);
    addEventListener('pointercancel', touched, true);
  }

  // Many phones report built-in sensors or key devices as "gamepads" whose axes sit at -1,
  // which would hold the player at full up-left. A pad only counts once a button or axis
  // has moved away from how it looked when first seen.
  _padTrusted(p) {
    const key = `${p.index}:${p.id}`;
    let s = this.padSeen.get(key);
    if (!s) {
      s = { trusted: false, axes: p.axes.map((a) => a || 0), buttons: p.buttons.map((b) => !!(b && (b.pressed || b.value > 0.5))) };
      this.padSeen.set(key, s);
      return false;
    }
    if (!s.trusted) {
      const moved = p.axes.some((a, i) => Math.abs((a || 0) - (s.axes[i] || 0)) > 0.35);
      const pressed = p.buttons.some((b, i) => !!(b && (b.pressed || b.value > 0.5)) !== !!s.buttons[i]);
      if (moved || pressed) s.trusted = true;
    }
    return s.trusted;
  }

  // ---------------------------------------------------------------- per-frame polling (gamepad)
  poll(dt) {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    this.pad = null;
    for (const p of pads) if (p && p.connected && this._padTrusted(p)) { this.pad = p; break; }
    if (!this.pad) return;
    const p = this.pad;
    const map = { 0: 'jump', 1: 'dodge', 2: 'light', 3: 'heavy', 5: 'block', 4: 'lock', 7: 'special', 6: 'block', 9: 'pause', 11: 'lock', 12: 'interact' };
    for (const [i, action] of Object.entries(map)) {
      const b = p.buttons[i];
      const on = !!(b && (b.pressed || b.value > 0.5));
      const was = !!this.padPrev[i];
      if (on && !was) { this.press(action); if (action === 'dodge') this.press('sprint'); this.usingTouch = false; this.lastInput = 'gamepad'; }
      if (!on && was) { this.release(action); if (action === 'dodge') this.release('sprint'); }
      this.padPrev[i] = on;
    }
    // Interact also on the X face when near something? Keep it on d-pad up (12) and E.
    const rx = p.axes[2] || 0, ry = p.axes[3] || 0;
    if (Math.abs(rx) > 0.15) this.look.x += rx * 900 * dt;
    if (Math.abs(ry) > 0.15) this.look.y += ry * 600 * dt;
  }
}
export { clamp };
