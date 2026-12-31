// Keyboard, gamepad and touch, turned into the same few wishes: steer, lean, jump, spin, flip, grab, boost.
const KEYS = { KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', Space: 'jump', KeyQ: 'spinL', KeyE: 'spinR', KeyZ: 'back', KeyX: 'front', KeyC: 'grab', ShiftLeft: 'boost', ShiftRight: 'boost' };

export class Input {
  constructor() {
    this.held = new Set(); this.touch = { x: 0, y: 0 }; this.touchHeld = new Set(); this.jumped = false; this.usingTouch = false; this.enabled = false; this.onKey = () => false; this.padWas = []; this.out = { steer: 0, lean: 0, jump: false, spin: 0, flip: 0, grab: false, boost: false };
    window.addEventListener('keydown', (e) => {
      if (e.target.matches?.('input, textarea, select') && e.key !== 'Escape') return; // typing never steers
      if (this.onKey(e)) { e.preventDefault(); return; } const a = KEYS[e.code]; if (!a || !this.enabled || e.ctrlKey || e.metaKey || e.altKey) return; e.preventDefault(); this.usingTouch = false; if (a === 'jump' && !e.repeat) this.jumped = true; this.held.add(a);
    });
    window.addEventListener('keyup', (e) => { const a = KEYS[e.code]; if (a) this.held.delete(a); }); window.addEventListener('blur', () => this.clear());
  }
  clear() { this.held.clear(); this.touchHeld.clear(); this.touch.x = this.touch.y = 0; this.jumped = false; }
  press(a) { this.usingTouch = true; if (a === 'jump') this.jumped = true; this.touchHeld.add(a); }
  release(a) { this.touchHeld.delete(a); }
  // Newly pressed gamepad buttons go to onPad(name): menu buttons for the pages and Start for the pause.
  pads() {
    let pad = null; try { pad = [...(navigator.getGamepads?.() || [])].find((p) => p?.connected && p.mapping === 'standard') || null; } catch (e) { /* not allowed */ } this.pad = pad; if (!pad) return; const now = pad.buttons.map((b) => b.pressed), ax = pad.axes, stick = [ax[0] < -0.6, ax[0] > 0.6, ax[1] < -0.6, ax[1] > 0.6]; now.push(...stick); const n = pad.buttons.length, names = { 0: 'a', 1: 'b', 9: 'start', 12: 'up', 13: 'down', 14: 'left', 15: 'right', [n]: 'left', [n + 1]: 'right', [n + 2]: 'up', [n + 3]: 'down' };
    now.forEach((on, i) => { if (on && !this.padWas[i]) { if (this.enabled && i === 0) this.jumped = true; if (names[i]) this.onPad?.(names[i]); } }); this.padWas = now;
  }
  read() {
    const h = (a) => this.held.has(a) || this.touchHeld.has(a), o = this.out, p = this.pad, b = (i) => !!p?.buttons[i]?.pressed, dead = (v) => (Math.abs(v || 0) < 0.16 ? 0 : v), k = (a, c) => (h(a) ? 1 : 0) - (h(c) ? 1 : 0); const clip = (v) => Math.max(-1, Math.min(1, v));
    o.steer = clip(k('right', 'left') + this.touch.x + dead(p?.axes[0]) + (b(15) ? 1 : 0) - (b(14) ? 1 : 0)); o.lean = clip(k('up', 'down') + this.touch.y - dead(p?.axes[1]) + (b(12) ? 1 : 0) - (b(13) ? 1 : 0)); o.spin = clip(k('spinR', 'spinL') + (b(5) ? 1 : 0) - (b(4) ? 1 : 0)); o.flip = clip(k('front', 'back') + (b(3) ? 1 : 0) - (b(2) ? 1 : 0)); o.grab = h('grab') || b(1); o.boost = h('boost') || b(7); o.jump = this.jumped; this.jumped = false; return o;
  }
}
