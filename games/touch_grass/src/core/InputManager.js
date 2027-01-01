// Keyboard, mouse, gamepad and touch, turned into the same few wishes: move, run, jump, roll, touch, look, zoom.
const KEYS = { KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', ShiftLeft: 'run', ShiftRight: 'run', Space: 'jump', KeyE: 'roll', KeyF: 'touch' };
const PAD_KEYS = { 0: 'a', 1: 'b', 9: 'start', 12: 'up', 13: 'down', 14: 'left', 15: 'right' };
const dead = (v) => (Math.abs(v || 0) < 0.16 ? 0 : v);

export class InputManager {
  constructor(surface) {
    this.surface = surface; // the picture: where the mouse and fingers turn the camera
    this.held = new Set();
    this.touchHeld = new Set();
    this.pressed = new Set(); // since the last read()
    this.touch = { x: 0, y: 0 }; // the joystick, -1 to 1
    this.enabled = false; // only while a game runs
    this.usingTouch = false;
    this.usingPad = false;
    this.capture = true; // the mouse is caught during a game. Otherwise it turns the camera while a button is down
    this.sensitivity = 1;
    this.invert = false;
    this.lookX = this.lookY = this.zoom = 0;
    this.onKey = () => false; // the pages look at every key first
    this.onPad = null;
    this.onFree = null; // the mouse was let go by the browser (Esc)
    this.onDrag = null; // (dx, dy) while no game runs
    this.padWas = [];
    this.sprint = false; // the Sprint button on a touch screen
    this.out = { x: 0, y: 0, run: false, jump: false, roll: false, rollPressed: false, touch: false, lookX: 0, lookY: 0, zoom: 0 };
    this._keys();
    this._pointer();
  }
  _keys() {
    window.addEventListener('keydown', (e) => {
      if (e.target.matches?.('input:not([type="range"]):not([type="checkbox"]), textarea') && e.key !== 'Escape') return; // typing never moves the robot
      if (this.onKey(e)) { e.preventDefault(); return; }
      const a = KEYS[e.code];
      if (!a || !this.enabled || e.ctrlKey || e.metaKey || e.altKey) return;
      e.preventDefault();
      this.usingTouch = this.usingPad = false;
      if (!e.repeat) this.pressed.add(a);
      this.held.add(a);
    });
    window.addEventListener('keyup', (e) => { const a = KEYS[e.code]; if (a) this.held.delete(a); });
    window.addEventListener('blur', () => this.clear());
  }
  _pointer() {
    const el = this.surface;
    let id = null, lx = 0, ly = 0;
    const other = new Map(); // a second finger, for zooming
    const turn = (dx, dy, k) => { if (this.enabled) { this.lookX += dx * k * this.sensitivity; this.lookY += dy * k * this.sensitivity * (this.invert ? -1 : 1); } else this.onDrag?.(dx, dy); };
    el.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse') { this.usingTouch = false; if (this.enabled && this.capture && !this.locked) this.lock(); } else this.usingTouch = true;
      if (id === null) { id = e.pointerId; lx = e.clientX; ly = e.clientY; } else other.set(e.pointerId, [e.clientX, e.clientY]);
      this.tapped?.(e);
    });
    window.addEventListener('pointermove', (e) => {
      if (this.locked && e.pointerType === 'mouse') { turn(e.movementX, e.movementY, 0.0024); return; }
      if (other.has(e.pointerId) || (e.pointerId === id && other.size)) {
        const p = [...other.values()][0], before = Math.hypot(lx - p[0], ly - p[1]);
        if (e.pointerId === id) { lx = e.clientX; ly = e.clientY; } else other.set(e.pointerId, [e.clientX, e.clientY]);
        const q = [...other.values()][0], now = Math.hypot(lx - q[0], ly - q[1]);
        this.zoom += (before - now) / 45;
        return;
      }
      if (e.pointerId !== id) return;
      turn(e.clientX - lx, e.clientY - ly, e.pointerType === 'mouse' ? 0.004 : 0.0062);
      lx = e.clientX; ly = e.clientY;
    });
    const up = (e) => { if (e.pointerId === id) { id = null; other.clear(); } other.delete(e.pointerId); };
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    window.addEventListener('wheel', (e) => { if (e.target.closest?.('.page > *')) return; this.zoom += Math.sign(e.deltaY); }, { passive: true });
    el.addEventListener('contextmenu', (e) => e.preventDefault());
    document.addEventListener('pointerlockchange', () => { const on = document.pointerLockElement === el; if (this.locked && !on && !this.freeing) this.onFree?.(); this.locked = on; this.freeing = false; });
    document.addEventListener('pointerlockerror', () => { this.locked = false; });
  }
  // The browser only allows this after a click or a key press. When it refuses, holding a button still works.
  lock() { if (!this.capture || this.usingTouch || this.locked) return; try { const p = this.surface.requestPointerLock?.(); p?.catch?.(() => {}); } catch (e) { /* not allowed right now */ } }
  free() { if (document.pointerLockElement) { this.freeing = true; document.exitPointerLock(); } }
  clear() { this.held.clear(); this.touchHeld.clear(); this.pressed.clear(); this.touch.x = this.touch.y = 0; this.lookX = this.lookY = this.zoom = 0; }
  press(a) { this.usingTouch = true; this.pressed.add(a); this.touchHeld.add(a); }
  release(a) { this.touchHeld.delete(a); }

  // Once a frame. Newly pressed gamepad buttons go to onPad(name): menu buttons for the pages, Start for the pause.
  pads() {
    let pad = null;
    try { pad = [...(navigator.getGamepads?.() || [])].find((p) => p?.connected && p.mapping === 'standard') || null; } catch (e) { /* not allowed here */ }
    this.pad = pad;
    if (!pad) return;
    const n = pad.buttons.length, a = pad.axes, now = [...pad.buttons.map((b) => b.pressed), a[0] < -0.6, a[0] > 0.6, a[1] < -0.6, a[1] > 0.6];
    now.forEach((on, i) => {
      if (!on || this.padWas[i]) return;
      this.usingPad = true;
      if (this.enabled) { if (i === 0) this.pressed.add('jump'); if (i === 1) this.pressed.add('roll'); }
      const name = PAD_KEYS[i] || ['left', 'right', 'up', 'down'][i - n];
      if (name) this.onPad?.(name);
    });
    this.padWas = now;
  }
  read(dt) {
    const o = this.out, p = this.enabled ? this.pad : null, has = (a) => this.held.has(a) || this.touchHeld.has(a), b = (i) => !!p?.buttons[i]?.pressed;
    let x = (has('right') ? 1 : 0) - (has('left') ? 1 : 0) + this.touch.x + dead(p?.axes[0]), y = (has('up') ? 1 : 0) - (has('down') ? 1 : 0) + this.touch.y - dead(p?.axes[1]);
    const l = Math.hypot(x, y);
    if (l > 1 || (this.sprint && l > 0.25)) { x /= l; y /= l; } // sprinting, half a push on the joystick is enough for full speed
    o.x = x;
    o.y = y;
    o.run = has('run') || this.sprint || Math.hypot(this.touch.x, this.touch.y) > 0.93 || b(6) || b(7) || b(10);
    o.jump = this.pressed.has('jump');
    o.rollPressed = this.pressed.has('roll');
    o.roll = has('roll') || b(1);
    o.touch = has('touch') || b(2);
    const turn = 2.6 * dt * this.sensitivity;
    o.lookX = this.lookX + dead(p?.axes[2]) * turn;
    o.lookY = this.lookY + dead(p?.axes[3]) * turn * 0.7 * (this.invert ? -1 : 1);
    o.zoom = this.zoom + (b(12) ? -dt * 6 : 0) + (b(13) ? dt * 6 : 0);
    this.lookX = this.lookY = this.zoom = 0;
    this.pressed.clear();
    return o;
  }
}
