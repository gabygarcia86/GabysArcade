/*
 * One input layer for mouse, touch, pen and keyboard.
 *  - Pointer events on the play canvas become { type: "down"|"move"|"up", id, x, y, button }
 *    in canvas CSS pixels, so multi-touch and right-click both work.
 *  - Keys become { type: "key"|"keyup", code } and are tracked for isDown()/axis().
 *  - On touch devices each mini-game gets its own on-screen controls (d-pad, left/right,
 *    joystick, action buttons) that send the same key codes as the keyboard.
 *  - lastType says which device the player is using right now, so the control guide and the
 *    on-screen controls follow it.
 */
const ACTIONS = {
  left: ["ArrowLeft", "KeyA"],
  right: ["ArrowRight", "KeyD"],
  up: ["ArrowUp", "KeyW"],
  down: ["ArrowDown", "KeyS"],
  action: ["Space", "Enter", "KeyZ"],
};
const BLOCK_DEFAULT = new Set(["Space", "ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Enter", "Tab"]);

export class InputManager {
  constructor() {
    this.held = new Set();
    this.stick = { x: 0, y: 0 };
    this.pointers = new Map();
    this.pointer = { x: 0, y: 0, down: false, inside: false };
    this.target = null; // function(event)
    this.canvas = null;
    this.gameKeys = false; // true while a mini-game is running
    this.coarse = typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches;
    this.lastType = this.coarse ? "touch" : "mouse";
    this.listeners = new Set();
    this._onKeyDown = (e) => this.keyDown(e);
    this._onKeyUp = (e) => this.keyUp(e);
    window.addEventListener("keydown", this._onKeyDown);
    window.addEventListener("keyup", this._onKeyUp);
    window.addEventListener("blur", () => this.releaseAll());
    // any touch anywhere switches the guide and controls to touch, a real mouse move switches back
    window.addEventListener("pointerdown", (e) => this.setType(e.pointerType === "mouse" ? "mouse" : "touch"), true);
    window.addEventListener("pointermove", (e) => {
      if (e.pointerType === "mouse" && (Math.abs(e.movementX) + Math.abs(e.movementY) > 2)) this.setType("mouse");
    }, true);
  }

  onTypeChange(fn) {
    this.listeners.add(fn);
  }
  setType(t) {
    if (t === this.lastType) return;
    this.lastType = t;
    for (const fn of this.listeners) fn(t);
  }

  attach(canvas) {
    this.canvas = canvas;
    const pos = (e) => {
      const r = canvas.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    };
    canvas.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      canvas.setPointerCapture?.(e.pointerId);
      const p = pos(e);
      this.pointers.set(e.pointerId, p);
      Object.assign(this.pointer, p, { down: true, inside: true });
      this.emit({ type: "down", id: e.pointerId, x: p.x, y: p.y, button: e.button, pointerType: e.pointerType });
    });
    canvas.addEventListener("pointermove", (e) => {
      const p = pos(e);
      Object.assign(this.pointer, p, { inside: true });
      if (this.pointers.has(e.pointerId)) this.pointers.set(e.pointerId, p);
      this.emit({ type: "move", id: e.pointerId, x: p.x, y: p.y, button: e.button, down: this.pointers.has(e.pointerId), pointerType: e.pointerType });
    });
    const up = (e) => {
      const p = pos(e);
      if (!this.pointers.has(e.pointerId)) return;
      this.pointers.delete(e.pointerId);
      this.pointer.down = this.pointers.size > 0;
      this.emit({ type: "up", id: e.pointerId, x: p.x, y: p.y, button: e.button, pointerType: e.pointerType, cancel: e.type === "pointercancel" });
    };
    canvas.addEventListener("pointerup", up);
    canvas.addEventListener("pointercancel", up);
    canvas.addEventListener("pointerleave", (e) => {
      if (e.pointerType === "mouse") this.pointer.inside = false;
    });
    canvas.addEventListener("contextmenu", (e) => e.preventDefault());
  }

  emit(ev) {
    this.target?.(ev);
  }

  keyDown(e) {
    if (!this.gameKeys) return;
    if (e.target && (e.target.tagName === "INPUT" || e.target.tagName === "SELECT" || e.target.tagName === "TEXTAREA")) return;
    if (BLOCK_DEFAULT.has(e.code)) e.preventDefault();
    if (e.code !== "Escape" && e.code !== "KeyP") this.setType("keyboard");
    const fresh = !this.held.has(e.code);
    this.held.add(e.code);
    if (fresh && !e.repeat) this.emit({ type: "key", code: e.code, key: e.key });
  }
  keyUp(e) {
    if (!this.held.has(e.code)) return;
    this.held.delete(e.code);
    this.emit({ type: "keyup", code: e.code });
  }
  // Virtual buttons call these.
  press(code) {
    if (this.held.has(code)) return;
    this.held.add(code);
    this.emit({ type: "key", code, virtual: true });
  }
  release(code) {
    if (!this.held.delete(code)) return;
    this.emit({ type: "keyup", code, virtual: true });
  }
  releaseAll() {
    for (const c of [...this.held]) this.release(c);
    this.stick.x = this.stick.y = 0;
    this.pointers.clear();
    this.pointer.down = false;
  }

  isDown(action) {
    const codes = ACTIONS[action];
    if (!codes) return this.held.has(action);
    for (const c of codes) if (this.held.has(c)) return true;
    return false;
  }
  // -1..1 on each axis from keys and the joystick
  axis() {
    let x = this.stick.x;
    let y = this.stick.y;
    if (this.isDown("left")) x -= 1;
    if (this.isDown("right")) x += 1;
    if (this.isDown("up")) y -= 1;
    if (this.isDown("down")) y += 1;
    const l = Math.hypot(x, y);
    if (l > 1) {
      x /= l;
      y /= l;
    }
    return { x, y };
  }
  static actionOf(code) {
    for (const [a, codes] of Object.entries(ACTIONS)) if (codes.includes(code)) return a;
    return null;
  }

  // ------------------------------------------------------------ on-screen controls
  /**
   * Builds the touch controls for one mini-game into the two side containers.
   * pad: "none" | "lr" | "ud" | "dpad" | "stick"; buttons: [{ label, code }]
   */
  buildPad(leftEl, rightEl, pad, buttons = [], haptics = true) {
    leftEl.replaceChildren();
    rightEl.replaceChildren();
    this.stick.x = this.stick.y = 0;
    const buzz = () => haptics && navigator.vibrate?.(8);
    const mk = (parent, cls, label, code, aria) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = `pad-btn ${cls}`;
      b.innerHTML = label;
      b.setAttribute("aria-label", aria || label);
      b.tabIndex = -1;
      const down = (e) => {
        e.preventDefault();
        b.setPointerCapture?.(e.pointerId);
        b.classList.add("on");
        buzz();
        this.press(code);
      };
      const upFn = (e) => {
        e.preventDefault();
        b.classList.remove("on");
        this.release(code);
      };
      b.addEventListener("pointerdown", down);
      b.addEventListener("pointerup", upFn);
      b.addEventListener("pointercancel", upFn);
      b.addEventListener("lostpointercapture", upFn);
      b.addEventListener("contextmenu", (e) => e.preventDefault());
      parent.appendChild(b);
      return b;
    };
    if (pad === "lr") {
      const g = document.createElement("div");
      g.className = "pad-row";
      leftEl.appendChild(g);
      mk(g, "arrow", "◀", "ArrowLeft", "Left");
      mk(g, "arrow", "▶", "ArrowRight", "Right");
    } else if (pad === "ud") {
      const g = document.createElement("div");
      g.className = "pad-col";
      leftEl.appendChild(g);
      mk(g, "arrow", "▲", "ArrowUp", "Up");
      mk(g, "arrow", "▼", "ArrowDown", "Down");
    } else if (pad === "dpad") {
      const g = document.createElement("div");
      g.className = "dpad";
      leftEl.appendChild(g);
      mk(g, "arrow up", "▲", "ArrowUp", "Up");
      mk(g, "arrow left", "◀", "ArrowLeft", "Left");
      mk(g, "arrow right", "▶", "ArrowRight", "Right");
      mk(g, "arrow down", "▼", "ArrowDown", "Down");
    } else if (pad === "stick") {
      const base = document.createElement("div");
      base.className = "stick";
      base.setAttribute("aria-label", "Joystick");
      const knob = document.createElement("div");
      knob.className = "stick-knob";
      base.appendChild(knob);
      leftEl.appendChild(base);
      let pid = null;
      const move = (e) => {
        const r = base.getBoundingClientRect();
        const rad = r.width / 2;
        let dx = (e.clientX - (r.left + rad)) / rad;
        let dy = (e.clientY - (r.top + rad)) / rad;
        const l = Math.hypot(dx, dy);
        if (l > 1) {
          dx /= l;
          dy /= l;
        }
        const dead = 0.12;
        this.stick.x = Math.abs(dx) < dead ? 0 : dx;
        this.stick.y = Math.abs(dy) < dead ? 0 : dy;
        knob.style.transform = `translate(${dx * rad * 0.55}px, ${dy * rad * 0.55}px)`;
      };
      base.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        pid = e.pointerId;
        base.setPointerCapture?.(pid);
        move(e);
      });
      base.addEventListener("pointermove", (e) => {
        if (e.pointerId === pid) move(e);
      });
      const end = (e) => {
        if (e.pointerId !== pid) return;
        pid = null;
        this.stick.x = this.stick.y = 0;
        knob.style.transform = "";
      };
      base.addEventListener("pointerup", end);
      base.addEventListener("pointercancel", end);
    }
    if (buttons.length) {
      const g = document.createElement("div");
      g.className = buttons.length > 2 ? "pad-grid" : "pad-col";
      rightEl.appendChild(g);
      for (const b of buttons) mk(g, "act", b.label, b.code, b.aria || b.label);
    }
    return pad !== "none" || buttons.length > 0;
  }
}
