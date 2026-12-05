// Unified input: keyboard + mouse (pointer lock), gamepad, and touch (virtual joystick, camera drag
// area and action buttons). Gameplay reads actions, never raw keys.
import { isTouchDevice, clamp } from './utils.js';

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
    this._updateKnob();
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
    if (this.joy.id !== null) { x = this.joy.x; y = this.joy.y; }
    if (this.pad) {
      const ax = this.pad.axes[0] || 0, ay = this.pad.axes[1] || 0;
      if (Math.hypot(ax, ay) > 0.18) { x = ax; y = -ay; }
    }
    this.move.x = x; this.move.y = y;
    return this.move;
  }

  requestLock() {
    if (this.usingTouch || this.locked || !this.canvas.requestPointerLock) return;
    try {
      const p = this.canvas.requestPointerLock({ unadjustedMovement: false });
      if (p && p.catch) p.catch(() => {});
    } catch (e) { /* not available */ }
  }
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
      if (this.usingTouch && e.pointerType === 'touch') return;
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
    const zone = document.getElementById('joy-zone');
    const look = document.getElementById('look-zone');
    const base = document.getElementById('joy-base');
    this.knob = document.getElementById('joy-knob');
    this.base = base;
    const R = 56;
    zone.addEventListener('pointerdown', (e) => {
      this.usingTouch = true;
      this.joy.id = e.pointerId;
      this.joy.ox = e.clientX; this.joy.oy = e.clientY;
      this.joy.x = 0; this.joy.y = 0;
      zone.setPointerCapture(e.pointerId);
      const rect = zone.getBoundingClientRect();
      base.style.left = `${e.clientX - rect.left}px`;
      base.style.top = `${e.clientY - rect.top}px`;
      base.classList.add('active');
      this._updateKnob();
    });
    zone.addEventListener('pointermove', (e) => {
      if (e.pointerId !== this.joy.id) return;
      let dx = e.clientX - this.joy.ox, dy = e.clientY - this.joy.oy;
      const d = Math.hypot(dx, dy);
      if (d > R) { dx *= R / d; dy *= R / d; }
      this.joy.x = dx / R; this.joy.y = -dy / R;
      this._updateKnob();
    });
    const endJoy = (e) => {
      if (e.pointerId !== this.joy.id) return;
      this.joy.id = null; this.joy.x = 0; this.joy.y = 0;
      base.classList.remove('active');
      this._updateKnob();
    };
    zone.addEventListener('pointerup', endJoy);
    zone.addEventListener('pointercancel', endJoy);

    look.addEventListener('pointerdown', (e) => {
      this.usingTouch = true;
      this.lookTouch.id = e.pointerId;
      this.lookTouch.x = e.clientX; this.lookTouch.y = e.clientY;
      look.setPointerCapture(e.pointerId);
    });
    look.addEventListener('pointermove', (e) => {
      if (e.pointerId !== this.lookTouch.id) return;
      this.look.x += (e.clientX - this.lookTouch.x) * 1.6;
      this.look.y += (e.clientY - this.lookTouch.y) * 1.6;
      this.lookTouch.x = e.clientX; this.lookTouch.y = e.clientY;
    });
    const endLook = (e) => { if (e.pointerId === this.lookTouch.id) this.lookTouch.id = null; };
    look.addEventListener('pointerup', endLook);
    look.addEventListener('pointercancel', endLook);

    document.querySelectorAll('#touch .t-btn').forEach((btn) => {
      const action = btn.dataset.action;
      btn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        this.usingTouch = true;
        btn.setPointerCapture(e.pointerId);
        btn.classList.add('down');
        this.press(action);
        if (action === 'dodge') this.press('sprint');
      });
      const up = () => {
        btn.classList.remove('down');
        this.release(action);
        if (action === 'dodge') this.release('sprint');
      };
      btn.addEventListener('pointerup', up);
      btn.addEventListener('pointercancel', up);
      btn.addEventListener('lostpointercapture', up);
    });
    document.getElementById('pause-btn').addEventListener('click', () => this.game.pause());
  }

  _updateKnob() {
    if (!this.knob) return;
    this.knob.style.transform = `translate(${this.joy.x * 40}px, ${-this.joy.y * 40}px)`;
  }

  // ---------------------------------------------------------------- per-frame polling (gamepad)
  poll(dt) {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    this.pad = null;
    for (const p of pads) if (p && p.connected) { this.pad = p; break; }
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
