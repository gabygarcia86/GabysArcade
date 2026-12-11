/*
 * Input maps the keyboard and the on-screen buttons onto named actions. Game code
 * asks isDown("jump") or pressed("attack"), and never looks at raw events.
 */
(function (J) {
  const KEYS = {
    KeyA: "left", ArrowLeft: "left",
    KeyD: "right", ArrowRight: "right",
    KeyW: "up", ArrowUp: "up",
    KeyS: "down", ArrowDown: "down",
    Space: "jump",
    KeyJ: "attack",
    KeyK: "push",
    KeyL: "deflect",
    Escape: "pause",
    Enter: "confirm",
  };

  class Input {
    constructor() {
      this.down = {};
      this.justPressed = {};
      this.justReleased = {};
      this.onAnyPress = null;

      window.addEventListener("keydown", (event) => {
        const action = KEYS[event.code];
        if (!action) return;
        // Typing in the Jedi name box shouldn't move anything.
        if (event.target && event.target.tagName === "INPUT" && event.target.type === "text") return;
        if (!event.target.closest || !event.target.closest("button, input") || action === "pause") event.preventDefault();
        if (!event.repeat) this.set(action, true);
      });
      window.addEventListener("keyup", (event) => {
        const action = KEYS[event.code];
        if (action) this.set(action, false);
      });
      window.addEventListener("blur", () => this.releaseAll());
    }

    set(action, isDown) {
      if (isDown && !this.down[action]) {
        this.justPressed[action] = true;
        if (this.onAnyPress) this.onAnyPress(action);
      }
      if (!isDown && this.down[action]) this.justReleased[action] = true;
      this.down[action] = isDown;
    }

    isDown(action) { return !!this.down[action]; }
    pressed(action) { return !!this.justPressed[action]; }
    released(action) { return !!this.justReleased[action]; }

    // Called once per frame after the game has read this frame's presses.
    endFrame() {
      this.justPressed = {};
      this.justReleased = {};
    }

    releaseAll() {
      this.releaseTouch();
      for (const action of Object.keys(this.down)) this.set(action, false);
    }

    // Lets go of every on-screen button, as if each finger had lifted.
    releaseTouch() {
      if (!this.holds || !this.holds.size) return;
      this.holds.clear();
      this.refreshTouch();
    }

    // Works out which actions the fingers on screen hold, from scratch, so a lost event can
    // never leave a button down once its finger is gone from this.holds.
    refreshTouch() {
      const { pad } = this.touchEls;
      const held = new Set();
      let middle = null;
      for (const hold of this.holds.values()) {
        if (hold.action) {
          held.add(hold.action);
          continue;
        }
        // A thumb can slide between the two arrows without lifting.
        if (middle === null) {
          middle = (pad.left.getBoundingClientRect().right + pad.right.getBoundingClientRect().left) / 2;
        }
        held.add(hold.x < middle ? "left" : "right");
      }
      // Only actions whose touch state changed are set, so a held key isn't let go.
      for (const [action, el] of this.touchEls.byAction) {
        const on = held.has(action);
        el.classList.toggle("on", on);
        if (on !== !!this.touchHeld[action]) {
          this.touchHeld[action] = on;
          this.set(action, on);
        }
      }
    }

    // Wires the DOM buttons from index.html. Pointer events give real multi-touch.
    //
    // Safari can drop the pointerup for a finger: when the controls are hidden while it's down
    // (pause, a cinematic, a popup), after a system gesture, or when capture fails. So every
    // held finger lives in this.holds, and several independent signals can remove it:
    // pointerup/pointercancel anywhere on the page, lostpointercapture, touchend checked against
    // the fingers really on the glass, the controls being hidden, and the page losing focus.
    bindTouch(onPause) {
      const root = document.getElementById("touch");
      root.addEventListener("contextmenu", (event) => event.preventDefault());

      const padEl = document.getElementById("touch-move");
      const pad = {
        left: padEl.querySelector('[data-dir="left"]'),
        right: padEl.querySelector('[data-dir="right"]'),
      };
      const byAction = new Map([["left", pad.left], ["right", pad.right]]);
      root.querySelectorAll("[data-action]").forEach((button) => byAction.set(button.dataset.action, button));
      this.touchEls = { pad, byAction };
      this.holds = new Map(); // pointerId -> { action (null for the arrow pad), x, y, pointerType }
      this.touchHeld = {};

      const press = (event, action, el) => {
        event.preventDefault();
        try {
          el.setPointerCapture(event.pointerId);
        } catch (error) {
          // The pointer is already gone. The window listeners below still clean up.
        }
        this.holds.set(event.pointerId, {
          action, x: event.clientX, y: event.clientY, pointerType: event.pointerType,
        });
        this.refreshTouch();
      };
      const lift = (event) => {
        if (this.holds.delete(event.pointerId)) this.refreshTouch();
      };

      padEl.addEventListener("pointerdown", (event) => press(event, null, padEl));
      padEl.addEventListener("lostpointercapture", lift);
      root.querySelectorAll("[data-action]").forEach((button) => {
        button.addEventListener("pointerdown", (event) => press(event, button.dataset.action, button));
        button.addEventListener("lostpointercapture", lift);
      });

      // On window, in the capture phase, so they run wherever the finger ends up and even if a
      // handler further down stops the event.
      window.addEventListener("pointermove", (event) => {
        const hold = this.holds.get(event.pointerId);
        if (!hold) return;
        hold.x = event.clientX;
        hold.y = event.clientY;
        if (!hold.action) this.refreshTouch();
      }, true);
      window.addEventListener("pointerup", lift, true);
      window.addEventListener("pointercancel", lift, true);

      // Touch events list every finger still on the glass. Any hold with no finger near where it
      // was last seen has lost its pointerup, so it's let go.
      const reconcile = (event) => {
        const touches = event.touches;
        let changed = false;
        for (const [id, hold] of this.holds) {
          if (hold.pointerType !== "touch") continue;
          let near = false;
          for (let i = 0; i < touches.length && !near; i++) {
            near = Math.hypot(touches[i].clientX - hold.x, touches[i].clientY - hold.y) < 72;
          }
          if (!near) {
            this.holds.delete(id);
            changed = true;
          }
        }
        if (changed) this.refreshTouch();
      };
      window.addEventListener("touchend", reconcile, { capture: true, passive: true });
      window.addEventListener("touchcancel", reconcile, { capture: true, passive: true });

      // Hidden controls get no more events, so whatever they hold is let go right away.
      new MutationObserver(() => {
        if (root.hidden) this.releaseTouch();
      }).observe(root, { attributes: true, attributeFilter: ["hidden"] });
      document.addEventListener("visibilitychange", () => {
        if (document.hidden) this.releaseAll();
      });
      window.addEventListener("pagehide", () => this.releaseAll());

      document.getElementById("touch-pause").addEventListener("click", onPause);
    }
  }

  J.Input = Input;
})(window.JEDI);
