/*
 * All player input in one place.
 *
 *   tilt  { x, y } in -1..1: x to the right, y forward (away from the camera).
 *         Comes from the phone (gyro), dragging on the screen (drag), the on-screen
 *         stick (stick) or the keyboard, which always works on desktop.
 *   taps  a quick tap or click that didn't drag, used to pick an ice block.
 *   hover mouse position, for highlighting blocks on desktop.
 */
import { GyroTilt } from "./gyro.js";

const TAP_MOVE = 12; // pixels a tap may wander before it counts as a drag
const TAP_TIME = 450; // ms

export class Input {
  constructor(canvas, stickEl) {
    this.canvas = canvas;
    this.stickEl = stickEl;
    this.knob = stickEl.querySelector(".stick-knob");
    this.gyro = new GyroTilt();
    this.scheme = "drag"; // gyro | drag | stick
    this.enabled = false; // tilt accepted (gameplay)
    this.tiltLocked = false; // a challenge can switch tilting off
    this.tilt = { x: 0, y: 0 };
    this.keys = new Set();
    this.keyTilt = { x: 0, y: 0 };
    this.dragTilt = { x: 0, y: 0 };
    this.stickTilt = { x: 0, y: 0 };
    this.touchSensitivity = 1;
    this.usedTouchTilt = false;
    this.handlers = { tap: [], hover: [], key: [] };
    this.pointer = null;
    this.stickPointer = null;
    this.bind();
  }

  on(event, fn) {
    this.handlers[event].push(fn);
  }

  emit(event, ...args) {
    for (const fn of this.handlers[event]) fn(...args);
  }

  configure(settings) {
    this.touchSensitivity = settings.touchSensitivity;
    this.invertX = settings.invertX;
    this.invertY = settings.invertY;
    Object.assign(this.gyro.options, {
      maxTilt: settings.maxTilt,
      sensitivity: settings.gyroSensitivity,
      invertX: settings.invertX,
      invertY: settings.invertY,
    });
  }

  setScheme(scheme) {
    this.scheme = scheme;
    if (scheme === "gyro") this.gyro.start();
    this.stickEl.hidden = !(scheme === "stick" && this.enabled && !this.tiltLocked);
    this.dragTilt.x = this.dragTilt.y = 0;
    this.stickTilt.x = this.stickTilt.y = 0;
  }

  setEnabled(on) {
    this.enabled = on;
    this.stickEl.hidden = !(this.scheme === "stick" && on && !this.tiltLocked);
    if (!on) {
      this.dragTilt.x = this.dragTilt.y = 0;
      this.stickTilt.x = this.stickTilt.y = 0;
      this.resetKnob();
    }
  }

  setTiltLocked(locked) {
    this.tiltLocked = locked;
    this.setEnabled(this.enabled);
  }

  calibrate() {
    this.gyro.calibrate();
  }

  bind() {
    const c = this.canvas;
    c.addEventListener("pointerdown", (e) => {
      if (this.pointer) return;
      capture(c, e.pointerId);
      this.pointer = { id: e.pointerId, x0: e.clientX, y0: e.clientY, t0: performance.now(), dragging: false, type: e.pointerType };
    });
    c.addEventListener("pointermove", (e) => {
      const p = this.pointer;
      if (!p || p.id !== e.pointerId) {
        if (e.pointerType === "mouse") this.emit("hover", e.clientX, e.clientY);
        return;
      }
      const dx = e.clientX - p.x0;
      const dy = e.clientY - p.y0;
      if (!p.dragging && Math.hypot(dx, dy) > TAP_MOVE) p.dragging = true;
      // Dragging tilts in drag mode, and always with a mouse (desktop).
      if (p.dragging && (this.scheme === "drag" || p.type === "mouse")) {
        const r = 70 / this.touchSensitivity;
        this.dragTilt.x = clamp(dx / r);
        this.dragTilt.y = clamp(-dy / r);
        if (this.enabled && !this.tiltLocked) this.usedTouchTilt = true;
      }
      if (e.pointerType === "mouse") this.emit("hover", e.clientX, e.clientY);
    });
    const end = (e) => {
      const p = this.pointer;
      if (!p || p.id !== e.pointerId) return;
      const quick = performance.now() - p.t0 < TAP_TIME;
      if (!p.dragging && quick && e.type === "pointerup") this.emit("tap", e.clientX, e.clientY);
      this.pointer = null;
      this.dragTilt.x = this.dragTilt.y = 0;
    };
    c.addEventListener("pointerup", end);
    c.addEventListener("pointercancel", end);
    c.addEventListener("pointerleave", (e) => {
      if (e.pointerType === "mouse") this.emit("hover", -1, -1);
    });

    // on-screen stick
    const s = this.stickEl;
    s.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      capture(s, e.pointerId);
      this.stickPointer = e.pointerId;
      this.moveStick(e);
    });
    s.addEventListener("pointermove", (e) => {
      if (this.stickPointer === e.pointerId) this.moveStick(e);
    });
    const stickEnd = (e) => {
      if (this.stickPointer !== e.pointerId) return;
      this.stickPointer = null;
      this.stickTilt.x = this.stickTilt.y = 0;
      this.resetKnob();
    };
    s.addEventListener("pointerup", stickEnd);
    s.addEventListener("pointercancel", stickEnd);

    window.addEventListener("keydown", (e) => {
      if (e.target && /input|select|textarea/i.test(e.target.tagName)) return;
      this.keys.add(e.code);
      this.emit("key", e.code, e);
    });
    window.addEventListener("keyup", (e) => this.keys.delete(e.code));
    window.addEventListener("blur", () => this.keys.clear());
  }

  moveStick(e) {
    const r = this.stickEl.getBoundingClientRect();
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    const max = r.width * 0.36;
    let dx = e.clientX - cx;
    let dy = e.clientY - cy;
    const d = Math.hypot(dx, dy);
    if (d > max) {
      dx *= max / d;
      dy *= max / d;
    }
    this.knob.style.transform = `translate(${dx}px, ${dy}px)`;
    const sens = this.touchSensitivity;
    this.stickTilt.x = clamp((dx / max) * sens);
    this.stickTilt.y = clamp((-dy / max) * sens);
    if (this.enabled && !this.tiltLocked) this.usedTouchTilt = true;
  }

  resetKnob() {
    if (this.knob) this.knob.style.transform = "";
  }

  update(dt) {
    // keyboard: ease toward the held direction
    const kx = (this.keys.has("ArrowRight") || this.keys.has("KeyD") ? 1 : 0) - (this.keys.has("ArrowLeft") || this.keys.has("KeyA") ? 1 : 0);
    const ky = (this.keys.has("ArrowUp") || this.keys.has("KeyW") ? 1 : 0) - (this.keys.has("ArrowDown") || this.keys.has("KeyS") ? 1 : 0);
    const k = 1 - Math.exp(-dt * 7);
    this.keyTilt.x += (kx - this.keyTilt.x) * k;
    this.keyTilt.y += (ky - this.keyTilt.y) * k;

    let x = this.keyTilt.x;
    let y = this.keyTilt.y;
    const g = this.gyro.update(dt);
    if (this.scheme === "gyro" && this.gyro.alive) {
      x += g.x;
      y += g.y;
    }
    if (this.scheme === "stick") {
      x += this.stickTilt.x;
      y += this.stickTilt.y;
    } else {
      // drag works in drag mode, and with a mouse in any mode
      const ix = this.invertX && this.scheme === "drag" ? -1 : 1;
      const iy = this.invertY && this.scheme === "drag" ? -1 : 1;
      x += this.dragTilt.x * ix;
      y += this.dragTilt.y * iy;
    }
    const len = Math.hypot(x, y);
    if (len > 1) {
      x /= len;
      y /= len;
    }
    if (!this.enabled || this.tiltLocked) {
      x = 0;
      y = 0;
    }
    this.tilt.x = x;
    this.tilt.y = y;
    return this.tilt;
  }
}

// Keep receiving a pointer's moves after it leaves the element (fails harmlessly for stale ids).
function capture(el, id) {
  try {
    el.setPointerCapture?.(id);
  } catch (error) {
    // nothing to capture
  }
}

function clamp(v) {
  return Math.max(-1, Math.min(1, v));
}
