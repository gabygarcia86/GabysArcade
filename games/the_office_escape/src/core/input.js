/*
 * Keyboard and mouse on a desktop, two sticks and a button on a touchscreen. Both end up as
 * the same thing: input.move, input.look and the interact press.
 */
import { $, isTouch } from "./util.js";

const KEYS = { KeyW: [0, -1], ArrowUp: [0, -1], KeyS: [0, 1], ArrowDown: [0, 1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] };

export class Input {
  constructor(game, canvas) {
    this.game = game; this.canvas = canvas;
    this.move = { x: 0, y: 0 }; this.look = { x: 0, y: 0 };
    this.keys = new Set();
    this.mouse = { x: 0, y: 0 };
    this.sticks = { left: null, right: null, swipe: null };
    this.touch = isTouch();
    document.documentElement.classList.toggle("touch", this.touch);
    this.keyboard(); this.pointer(); this.touchControls();
  }
  get playing() { return this.game.phase === "play"; }

  keyboard() {
    const typing = (e) => e.target?.closest?.("input, textarea, select");
    addEventListener("keydown", (e) => {
      if (typing(e)) return;
      if (e.code === "KeyF" && !e.repeat && !e.ctrlKey && !e.metaKey) { this.game.toggleFullscreen(); return; }
      if (e.code === "Escape" && !e.repeat) { this.game.escape(); return; }
      if (!this.playing) return;
      if (KEYS[e.code]) { this.keys.add(e.code); e.preventDefault(); }
      if ((e.code === "KeyE" || e.code === "Enter") && !e.repeat) this.game.interact();
    });
    addEventListener("keyup", (e) => this.keys.delete(e.code));
    addEventListener("blur", () => this.release());
  }

  pointer() {
    const c = this.canvas;
    let drag = null;
    addEventListener("mousemove", (e) => {
      if (!this.playing || this.touchedRecently()) return;
      if (document.pointerLockElement === c || drag) {
        // some browsers report one huge jump after locking
        if (Math.abs(e.movementX) > 350 || Math.abs(e.movementY) > 350) return;
        this.mouse.x += e.movementX; this.mouse.y += e.movementY;
      }
    });
    c.addEventListener("mousedown", () => {
      if (!this.playing || this.touchedRecently()) return;
      drag = true;
      this.lock();
    });
    addEventListener("mouseup", () => { drag = null; });
    document.addEventListener("pointerlockchange", () => {
      const locked = document.pointerLockElement === c;
      if (this.locked && !locked && this.playing && !this.unlocking) this.game.pause();
      this.locked = locked; this.unlocking = false;
    });
    c.addEventListener("contextmenu", (e) => e.preventDefault());
  }
  touchedRecently() { return performance.now() - (this.lastTouch || -1e9) < 900; }
  /** Hide the cursor. The browser may refuse; dragging with the mouse works then. */
  lock() {
    if (this.touch || document.pointerLockElement === this.canvas) return;
    try { this.canvas.requestPointerLock?.()?.catch?.(() => {}); } catch { /* not available */ }
  }
  unlock() { if (document.pointerLockElement) { this.unlocking = true; document.exitPointerLock(); } }

  touchControls() {
    const ui = $("#touch");
    const stick = (side) => {
      const zone = $(`#stick-${side}`), knob = zone.querySelector("i");
      const set = (e) => {
        const b = zone.getBoundingClientRect(), R = b.width / 2;
        let x = (e.clientX - b.left - R) / (R * 0.72), y = (e.clientY - b.top - R) / (R * 0.72);
        const d = Math.hypot(x, y); if (d > 1) { x /= d; y /= d; }
        this.sticks[side] = { id: e.pointerId, x, y };
        knob.style.transform = `translate(${x * R * 0.5}px, ${y * R * 0.5}px)`;
      };
      const end = (e) => { if (this.sticks[side]?.id !== e.pointerId) return; this.sticks[side] = null; knob.style.transform = ""; zone.classList.remove("on"); };
      zone.addEventListener("pointerdown", (e) => { e.preventDefault(); this.lastTouch = performance.now(); try { zone.setPointerCapture(e.pointerId); } catch { /* synthetic event */ } zone.classList.add("on"); set(e); });
      zone.addEventListener("pointermove", (e) => { if (this.sticks[side]?.id === e.pointerId) { this.lastTouch = performance.now(); set(e); } });
      for (const n of ["pointerup", "pointercancel", "lostpointercapture"]) zone.addEventListener(n, end);
    };
    stick("left"); stick("right");
    $("#touch-use").addEventListener("pointerdown", (e) => { e.preventDefault(); this.lastTouch = performance.now(); this.game.interact(); });
    // swiping the view also turns the head
    this.canvas.addEventListener("pointerdown", (e) => {
      if (e.pointerType === "mouse") return;
      if (!this.touch) { this.touch = true; document.documentElement.classList.add("touch"); } // a laptop with a touchscreen
      this.lastTouch = performance.now();
      this.sticks.swipe = { id: e.pointerId, x: e.clientX, y: e.clientY };
    });
    addEventListener("pointermove", (e) => {
      const s = this.sticks.swipe;
      if (!s || s.id !== e.pointerId) return;
      this.lastTouch = performance.now();
      this.mouse.x += (e.clientX - s.x) * 2.2; this.mouse.y += (e.clientY - s.y) * 2.2;
      s.x = e.clientX; s.y = e.clientY;
    });
    for (const n of ["pointerup", "pointercancel"]) addEventListener(n, (e) => { if (this.sticks.swipe?.id === e.pointerId) this.sticks.swipe = null; });
    // no page scrolling, pinching or double-tap zoom while playing
    for (const n of ["touchmove", "gesturestart"]) document.addEventListener(n, (e) => { if (this.playing && e.cancelable) e.preventDefault(); }, { passive: false });
    ui.addEventListener("contextmenu", (e) => e.preventDefault());
  }

  release() {
    this.keys.clear(); this.mouse.x = this.mouse.y = 0;
    for (const s of ["left", "right"]) { this.sticks[s] = null; const z = $(`#stick-${s}`); z.classList.remove("on"); z.querySelector("i").style.transform = ""; }
    this.sticks.swipe = null;
  }

  /** Read everything once per frame. */
  poll(dt) {
    let x = 0, y = 0;
    for (const k of this.keys) { x += KEYS[k][0]; y += KEYS[k][1]; }
    const dead = (v) => (Math.abs(v) < 0.12 ? 0 : v);
    const l = this.sticks.left, r = this.sticks.right, s = this.game.settings;
    if (l) { x += dead(l.x); y += dead(l.y); }
    this.move.x = x; this.move.y = y;
    const m = 0.0021 * s.mouse * (s.invert ? 1 : 1);
    this.look.x = this.mouse.x * m; this.look.y = this.mouse.y * m * (s.invert ? -1 : 1);
    this.mouse.x = this.mouse.y = 0;
    if (r) { // slow near the middle for aiming, fast at the edge for turning
      const curve = (v) => Math.sign(v) * Math.abs(v) ** 1.7;
      this.look.x += curve(dead(r.x)) * 2.9 * s.stick * dt; this.look.y += curve(dead(r.y)) * 1.9 * s.stick * dt * (s.invert ? -1 : 1);
    }
  }
}
