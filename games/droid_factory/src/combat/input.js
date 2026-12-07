/*
 * Battle input: keyboard + mouse (pointer lock) on desktop, twin virtual joysticks and
 * buttons on touch screens. Produces one plain state object per frame.
 *
 * Desktop: WASD/arrows move, mouse aims, left click weapon 1, right click weapon 2,
 *          Space special, Shift boost, R reload, Esc pause.
 * Touch:   the AUTO button toggles auto fire (both weapons fire nonstop), so one thumb
 *          can move while the other aims.
 */
import { Settings } from "../core/settings.js";
import { $ } from "../utilities/dom.js";

export class Input {
  constructor(canvas, touchRoot) {
    this.canvas = canvas;
    this.touchRoot = touchRoot;
    this.keys = new Set();
    this.mouse = [false, false];
    this.look = [0, 0];
    this.edges = { special: false, reload: false, pause: false };
    this.touch = { move: [0, 0], aim: [0, 0], fire: [false, false], boost: false };
    this.active = false;
    this.locked = false;
    this.usingTouch = false;
    this.sticks = {};
    this.handlers = [];
    this.onPauseRequest = null;
    this.autoFire = false;
  }

  on(target, evt, fn, opts) {
    target.addEventListener(evt, fn, opts);
    this.handlers.push(() => target.removeEventListener(evt, fn, opts));
  }

  attach(useTouch) {
    this.active = true;
    this.usingTouch = useTouch;
    const c = this.canvas;
    this.on(window, "keydown", (e) => {
      if (!this.active) return;
      if (e.target && /input|textarea/i.test(e.target.tagName)) return;
      const k = e.code;
      if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Tab"].includes(k)) e.preventDefault();
      if (e.repeat) return;
      this.keys.add(k);
      if (k === "Space") this.edges.special = true;
      if (k === "KeyR") this.edges.reload = true;
      if (k === "Escape" || k === "KeyP") this.edges.pause = true;
    });
    this.on(window, "keyup", (e) => this.keys.delete(e.code));
    this.on(window, "blur", () => { this.keys.clear(); this.mouse = [false, false]; });
    this.on(c, "mousedown", (e) => {
      if (!this.active || this.usingTouch) return;
      if (!this.locked) this.requestLock();
      if (e.button === 0) this.mouse[0] = true;
      if (e.button === 2) this.mouse[1] = true;
    });
    this.on(window, "mouseup", (e) => {
      if (e.button === 0) this.mouse[0] = false;
      if (e.button === 2) this.mouse[1] = false;
    });
    this.on(c, "contextmenu", (e) => e.preventDefault());
    this.on(window, "mousemove", (e) => {
      if (!this.active || this.usingTouch) return;
      if (this.locked) {
        this.look[0] += e.movementX || 0;
        this.look[1] += e.movementY || 0;
      }
    });
    this.on(document, "pointerlockchange", () => {
      const was = this.locked;
      this.locked = document.pointerLockElement === c;
      if (was && !this.locked && this.active && this.onPauseRequest) this.onPauseRequest();
    });
    if (useTouch) this.attachTouch();
  }

  requestLock() {
    if (this.usingTouch || !this.canvas.requestPointerLock) return;
    try {
      const p = this.canvas.requestPointerLock({ unadjustedMovement: true });
      if (p && p.catch) p.catch(() => { try { const q = this.canvas.requestPointerLock(); if (q && q.catch) q.catch(() => {}); } catch (e) { /* ignore */ } });
    } catch (e) {
      try { this.canvas.requestPointerLock(); } catch (e2) { /* ignore */ }
    }
  }

  releaseLock() {
    if (document.pointerLockElement && document.exitPointerLock) document.exitPointerLock();
  }

  attachTouch() {
    const root = this.touchRoot;
    root.hidden = false;
    const stick = (el, which) => {
      const knob = el.querySelector("i");
      let id = null, cx = 0, cy = 0;
      const R = () => el.getBoundingClientRect().width * 0.42;
      const set = (x, y) => {
        const r = R();
        let dx = x - cx, dy = y - cy;
        const L = Math.hypot(dx, dy);
        if (L > r) { dx = (dx / L) * r; dy = (dy / L) * r; }
        knob.style.transform = `translate(${dx}px, ${dy}px)`;
        this.touch[which] = [dx / r, dy / r];
      };
      this.on(el, "pointerdown", (e) => {
        e.preventDefault();
        id = e.pointerId;
        el.setPointerCapture(id);
        const b = el.getBoundingClientRect();
        cx = b.left + b.width / 2;
        cy = b.top + b.height / 2;
        set(e.clientX, e.clientY);
      });
      this.on(el, "pointermove", (e) => { if (e.pointerId === id) set(e.clientX, e.clientY); });
      const end = (e) => {
        if (e.pointerId !== id) return;
        id = null;
        knob.style.transform = "";
        this.touch[which] = [0, 0];
      };
      this.on(el, "pointerup", end);
      this.on(el, "pointercancel", end);
    };
    stick($("#stick-move", root), "move");
    stick($("#stick-aim", root), "aim");
    const hold = (sel, fn) => {
      const el = $(sel, root);
      const down = (e) => { e.preventDefault(); el.classList.add("held"); fn(true); };
      const up = () => { el.classList.remove("held"); fn(false); };
      this.on(el, "pointerdown", down);
      this.on(el, "pointerup", up);
      this.on(el, "pointercancel", up);
      this.on(el, "pointerleave", up);
    };
    hold("#t-fire1", (v) => { this.touch.fire[0] = v; });
    hold("#t-fire2", (v) => { this.touch.fire[1] = v; });
    hold("#t-boost", (v) => { this.touch.boost = v; });
    hold("#t-special", (v) => { if (v) this.edges.special = true; });
    hold("#t-reload", (v) => { if (v) this.edges.reload = true; });
    // auto fire: a toggle, remembered between matches
    const auto = $("#t-auto", root);
    const showAuto = () => {
      auto.classList.toggle("on", this.autoFire);
      auto.setAttribute("aria-pressed", String(this.autoFire));
      auto.textContent = this.autoFire ? "AUTO ON" : "AUTO";
    };
    this.autoFire = !!Settings.get().autoFire;
    showAuto();
    this.on(auto, "pointerdown", (e) => {
      e.preventDefault();
      this.autoFire = !this.autoFire;
      Settings.set({ autoFire: this.autoFire });
      showAuto();
    });
    this.on(auto, "contextmenu", (e) => e.preventDefault());
    // free look: drag anywhere on the canvas's right half
    let lookId = null, lx = 0, ly = 0;
    this.on(this.canvas, "pointerdown", (e) => {
      if (e.pointerType !== "touch" || e.clientX < window.innerWidth * 0.4) return;
      lookId = e.pointerId;
      lx = e.clientX;
      ly = e.clientY;
    });
    this.on(window, "pointermove", (e) => {
      if (e.pointerId !== lookId) return;
      this.look[0] += (e.clientX - lx) * 1.6;
      this.look[1] += (e.clientY - ly) * 1.6;
      lx = e.clientX;
      ly = e.clientY;
    });
    this.on(window, "pointerup", (e) => { if (e.pointerId === lookId) lookId = null; });
  }

  detach() {
    this.active = false;
    for (const h of this.handlers) h();
    this.handlers = [];
    this.keys.clear();
    this.mouse = [false, false];
    this.touch = { move: [0, 0], aim: [0, 0], fire: [false, false], boost: false };
    this.releaseLock();
    if (this.touchRoot) this.touchRoot.hidden = true;
  }

  /** Reads and resets the per-frame state. dt for stick-based aiming. */
  read(dt) {
    const k = this.keys;
    const s = Settings.get();
    let mx = 0, my = 0;
    if (k.has("KeyW") || k.has("ArrowUp")) my += 1;
    if (k.has("KeyS") || k.has("ArrowDown")) my -= 1;
    if (k.has("KeyD") || k.has("ArrowRight")) mx += 1;
    if (k.has("KeyA") || k.has("ArrowLeft")) mx -= 1;
    if (this.usingTouch) {
      mx += this.touch.move[0];
      my -= this.touch.move[1];
    }
    const L = Math.hypot(mx, my);
    if (L > 1) { mx /= L; my /= L; }
    let lookX = this.look[0], lookY = this.look[1];
    this.look = [0, 0];
    const sens = this.usingTouch ? s.touchSensitivity : s.sensitivity;
    let yawD = lookX * 0.0024 * sens;
    let pitchD = lookY * 0.002 * sens * (s.invertY ? -1 : 1);
    if (this.usingTouch) {
      const [ax, ay] = this.touch.aim;
      const curve = (v) => Math.sign(v) * Math.pow(Math.abs(v), 1.6);
      yawD += curve(ax) * 2.6 * sens * dt;
      pitchD += curve(ay) * 1.2 * sens * dt * (s.invertY ? -1 : 1);
      yawD *= 1;
    }
    const out = {
      move: [mx, my],
      yawD, pitchD,
      fire: [this.mouse[0] || this.touch.fire[0] || k.has("KeyJ"), this.mouse[1] || this.touch.fire[1] || k.has("KeyK")],
      autoFire: this.usingTouch && this.autoFire,
      boost: k.has("ShiftLeft") || k.has("ShiftRight") || this.touch.boost,
      special: this.edges.special,
      reload: this.edges.reload,
      pause: this.edges.pause,
      aimStick: this.usingTouch && Math.hypot(this.touch.aim[0], this.touch.aim[1]) > 0.15,
    };
    out.aiming = out.aimStick || Math.abs(lookX) + Math.abs(lookY) > 0.5;
    if (out.autoFire) out.fire = [true, true];
    this.edges = { special: false, reload: false, pause: false };
    return out;
  }
}
