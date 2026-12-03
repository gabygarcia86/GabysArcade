/*
 * Input: rebindable keyboard, gamepad and on-screen touch controls all become the same set
 * of actions, polled once per game step. Touch handling lives in mobileControls.js and key
 * rebinding in controlCustomization.js.
 */
(function (SW) {
  "use strict";

  const ACTIONS = ["left", "right", "up", "down", "jump", "attack", "web", "swing", "dodge", "interact", "special", "teamup", "pause", "info"];
  const LABELS = {
    left: "Move Left",
    right: "Move Right",
    up: "Up / Climb / Aim Up",
    down: "Down / Drop / Climb Down",
    jump: "Jump",
    attack: "Basic Attack",
    web: "Web Shooter",
    swing: "Web Swing",
    dodge: "Dodge",
    interact: "Interact",
    special: "Spider Power Special",
    teamup: "Team-Up Attack",
    pause: "Pause",
    info: "Character Information",
  };

  const Input = {
    ACTIONS,
    LABELS,
    keysDown: new Set(),
    hits: {},
    down: {},
    prev: {},
    touch: {},
    pressedNow: {},
    stick: { x: 0, y: 0 },
    axis: 0,
    axisY: 0,
    gameActive: false,
    captureCb: null,
    usingTouch: false,

    init() {
      ACTIONS.forEach((a) => {
        this.down[a] = this.prev[a] = this.hits[a] = this.touch[a] = false;
      });
      window.addEventListener("keydown", (e) => this.onKey(e, true));
      window.addEventListener("keyup", (e) => this.onKey(e, false));
      window.addEventListener("blur", () => this.clear());
      this.usingTouch = window.matchMedia("(pointer: coarse)").matches || "ontouchstart" in window;
      window.addEventListener(
        "touchstart",
        () => {
          if (!this.usingTouch) {
            this.usingTouch = true;
            SW.Touch.refresh();
          }
        },
        { passive: true }
      );
      SW.Touch.init(this);
    },

    bindings() {
      return SW.Save.data.settings.keys;
    },

    actionForCode(code) {
      const keys = this.bindings();
      for (const a of ACTIONS) if (keys[a] && (keys[a][0] === code || keys[a][1] === code)) return a;
      return null;
    },

    onKey(e, isDown) {
      if (this.captureCb && isDown) {
        e.preventDefault();
        const cb = this.captureCb;
        this.captureCb = null;
        cb(e.code === "Escape" ? null : e.code);
        return;
      }
      const tag = e.target && e.target.tagName;
      if (tag === "INPUT" || tag === "SELECT" || tag === "TEXTAREA") return;
      const action = this.actionForCode(e.code);
      if (isDown) this.keysDown.add(e.code);
      else this.keysDown.delete(e.code);
      if (action && this.gameActive) {
        e.preventDefault();
        if (isDown && !e.repeat) this.hits[action] = true;
      } else if ((e.code === "Tab" || e.code === "Space") && this.gameActive) e.preventDefault();
      if (isDown && !e.repeat && this.onAnyKey) this.onAnyKey(e, action);
    },

    clear() {
      this.keysDown.clear();
      ACTIONS.forEach((a) => (this.touch[a] = false));
      this.stick.x = this.stick.y = 0;
    },

    capture(cb) {
      this.captureCb = cb;
    },

    poll() {
      const keys = this.bindings();
      const pad = this.readGamepad();
      for (const a of ACTIONS) {
        this.prev[a] = this.down[a];
        const k = keys[a] || ["", ""];
        this.down[a] = this.keysDown.has(k[0]) || this.keysDown.has(k[1]) || this.touch[a] || !!pad[a];
      }
      this.axis = (this.down.right ? 1 : 0) - (this.down.left ? 1 : 0);
      this.axisY = (this.down.down ? 1 : 0) - (this.down.up ? 1 : 0);
      const sx = this.stick.x;
      if (Math.abs(sx) > 0.25) this.axis = SW.U.clamp(sx * 1.35, -1, 1);
      else if (pad.axis) this.axis = pad.axis;
      for (const a of ACTIONS) {
        this.pressedNow[a] = (this.down[a] && !this.prev[a]) || this.hits[a];
        this.hits[a] = false;
      }
    },

    pressed(a) {
      return !!this.pressedNow[a];
    },

    held(a) {
      return !!this.down[a];
    },

    // Consumes a press so two systems don't both react to it.
    eat(a) {
      this.pressedNow[a] = false;
    },

    readGamepad() {
      const out = {};
      const pads = navigator.getGamepads ? navigator.getGamepads() : [];
      let p = null;
      for (let i = 0; pads && i < pads.length; i++) if (pads[i] && pads[i].connected) p = p || pads[i];
      if (!p) return out;
      const b = (i) => p.buttons[i] && p.buttons[i].pressed;
      const ax = p.axes[0] || 0;
      const ay = p.axes[1] || 0;
      out.left = b(14) || ax < -0.4;
      out.right = b(15) || ax > 0.4;
      out.up = b(12) || ay < -0.55;
      out.down = b(13) || ay > 0.55;
      out.jump = b(0);
      out.dodge = b(1);
      out.attack = b(2);
      out.web = b(3);
      out.swing = b(5) || b(7);
      out.special = b(4);
      out.teamup = b(6);
      out.interact = b(10) || b(11);
      out.pause = b(9);
      out.info = b(8);
      if (Math.abs(ax) > 0.25) out.axis = ax;
      if (this.onPad && (out.jump || out.pause)) this.onPad(out);
      return out;
    },

    vibrate(ms) {
      if (!SW.Save.data.settings.vibration || !this.usingTouch) return;
      try {
        if (navigator.vibrate) navigator.vibrate(ms);
      } catch (error) {
        /* not supported */
      }
    },

    keyName(code) {
      if (!code) return "—";
      if (code.startsWith("Key")) return code.slice(3);
      if (code.startsWith("Digit")) return code.slice(5);
      const names = { Space: "Space", ShiftLeft: "L-Shift", ShiftRight: "R-Shift", ArrowLeft: "←", ArrowRight: "→", ArrowUp: "↑", ArrowDown: "↓", Escape: "Esc", ControlLeft: "L-Ctrl", ControlRight: "R-Ctrl", AltLeft: "L-Alt", AltRight: "R-Alt", Enter: "Enter", Tab: "Tab", Backspace: "Bksp" };
      return names[code] || code;
    },
  };

  SW.Input = Input;
})(window.SW);
