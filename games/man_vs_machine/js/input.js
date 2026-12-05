/*
 * Twin-stick input: keyboard + mouse, standard gamepads (Gamepad API) and on-screen touch
 * sticks. Every device writes into the same state, read once per frame by the game.
 * Movement is in screen directions (W is straight up the screen).
 */
(function (M) {
  "use strict";

  const keys = new Set();
  const edges = new Set();
  const S = {
    moveX: 0, moveY: 0,
    aimDevice: "mouse", // mouse | pad | touch
    mouseX: 0, mouseY: 0, mouseIn: false,
    aimX: 1, aimY: 0, aimActive: false, // stick aim in screen space
    fire: false, mouseDown: false, padFire: false, touchFire: false,
    statsHeld: false,
    usingTouch: false, usingPad: false,
  };

  const Input = {
    state: S,
    gameActive: false,
    menuNav: null, // set by the UI: function(dir) for gamepad menu navigation

    init(canvas) {
      this.canvas = canvas;
      window.addEventListener("keydown", (e) => {
        if (e.target && (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA")) return;
        const k = e.code;
        if (["Tab", "Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(k) && this.gameActive) e.preventDefault();
        if (k === "Tab") e.preventDefault();
        if (!keys.has(k)) edges.add(k);
        keys.add(k);
        S.aimDevice = S.aimDevice === "touch" ? "mouse" : S.aimDevice;
      });
      window.addEventListener("keyup", (e) => keys.delete(e.code));
      window.addEventListener("blur", () => {
        keys.clear();
        S.mouseDown = false;
      });

      canvas.addEventListener("mousemove", (e) => {
        S.mouseX = e.clientX;
        S.mouseY = e.clientY;
        S.mouseIn = true;
        if (!S.usingTouch) S.aimDevice = "mouse";
      });
      canvas.addEventListener("mousedown", (e) => {
        if (e.button === 0) S.mouseDown = true;
        if (e.button === 2) edges.add("Mouse2");
        S.aimDevice = "mouse";
        S.mouseX = e.clientX;
        S.mouseY = e.clientY;
      });
      window.addEventListener("mouseup", (e) => {
        if (e.button === 0) S.mouseDown = false;
      });
      canvas.addEventListener("contextmenu", (e) => e.preventDefault());
      canvas.addEventListener("wheel", (e) => {
        if (!this.gameActive) return;
        e.preventDefault();
        edges.add(e.deltaY > 0 ? "WheelDown" : "WheelUp");
      }, { passive: false });

      this.initTouch();
    },

    // True once per press.
    pressed(name) {
      if (edges.has(name)) {
        edges.delete(name);
        return true;
      }
      return false;
    },
    down: (code) => keys.has(code),
    clearEdges() {
      edges.clear();
    },

    /* ---------- per-frame poll ---------- */
    update() {
      let mx = 0, my = 0;
      if (keys.has("KeyA") || keys.has("ArrowLeft")) mx -= 1;
      if (keys.has("KeyD") || keys.has("ArrowRight")) mx += 1;
      if (keys.has("KeyW") || keys.has("ArrowUp")) my -= 1;
      if (keys.has("KeyS") || keys.has("ArrowDown")) my += 1;
      if (mx || my) {
        const l = Math.hypot(mx, my);
        mx /= l;
        my /= l;
      }
      this.pollPad();
      S.statsHeld = keys.has("Tab") || pad.backHeld;
      // Touch and pad sticks override the keyboard when in use.
      if (touch.move.active) {
        mx = touch.move.x;
        my = touch.move.y;
      } else if (pad.moveMag > 0) {
        mx = pad.mx;
        my = pad.my;
      }
      S.moveX = mx;
      S.moveY = my;

      if (touch.aim.active && touch.aim.mag > 0.2) {
        S.aimDevice = "touch";
        S.aimX = touch.aim.x;
        S.aimY = touch.aim.y;
        S.aimActive = true;
      } else if (pad.aimMag > 0) {
        S.aimDevice = "pad";
        S.aimX = pad.ax;
        S.aimY = pad.ay;
        S.aimActive = true;
      } else {
        S.aimActive = false;
      }
      const set = M.Save.settings;
      S.touchFire = touch.aim.active && touch.aim.mag > 0.35 && set.touchAutoFire;
      S.fire = S.mouseDown || pad.fire || S.touchFire || touch.fireHeld || keys.has("KeyJ");
    },

    /* ---------- gamepad ---------- */
    pollPad() {
      pad.moveMag = 0;
      pad.aimMag = 0;
      pad.fire = false;
      const pads = navigator.getGamepads ? navigator.getGamepads() : [];
      let gp = null;
      for (const p of pads) if (p && p.connected) { gp = p; break; }
      if (!gp) {
        S.usingPad = false;
        pad.backHeld = false;
        return;
      }
      const dz = M.Save.settings.padDeadzone;
      const ax = (i) => gp.axes[i] || 0;
      const btn = (i) => !!(gp.buttons[i] && (gp.buttons[i].pressed || gp.buttons[i].value > 0.4));
      const val = (i) => (gp.buttons[i] ? gp.buttons[i].value : 0);
      const lx = ax(0), ly = ax(1), rx = ax(2), ry = ax(3);
      const lm = Math.hypot(lx, ly), rm = Math.hypot(rx, ry);
      if (lm > dz) {
        const k = Math.min(1, (lm - dz) / (1 - dz)) / lm;
        pad.mx = lx * k;
        pad.my = ly * k;
        pad.moveMag = lm;
      }
      if (rm > dz + 0.1) {
        pad.ax = rx / rm;
        pad.ay = ry / rm;
        pad.aimMag = rm;
      }
      pad.fire = val(7) > 0.25 || (M.Save.settings.padAutoFire && rm > 0.55);
      pad.backHeld = btn(8);
      // Edge-triggered buttons
      const map = { 4: "PadLB", 5: "PadRB", 9: "PadStart", 8: "PadBack", 0: "PadA", 1: "PadB", 2: "PadX", 3: "PadY", 6: "PadLT", 12: "PadUp", 13: "PadDown", 14: "PadLeft", 15: "PadRight", 10: "PadL3" };
      let any = false;
      for (const i in map) {
        const now = btn(+i);
        if (now) any = true;
        if (now && !pad.prev[i]) edges.add(map[i]);
        pad.prev[i] = now;
      }
      // Left stick also navigates menus
      const navY = ly < -0.6 ? -1 : ly > 0.6 ? 1 : 0;
      const navX = lx < -0.6 ? -1 : lx > 0.6 ? 1 : 0;
      const now = performance.now();
      if ((navX || navY) && (navX !== pad.navX || navY !== pad.navY || now - pad.navT > 260)) {
        if (navY < 0) edges.add("PadUp");
        if (navY > 0) edges.add("PadDown");
        if (navX < 0) edges.add("PadLeft");
        if (navX > 0) edges.add("PadRight");
        pad.navT = now;
      }
      pad.navX = navX;
      pad.navY = navY;
      if (any || lm > dz || rm > dz) {
        S.usingPad = true;
        if (rm > dz + 0.1) S.aimDevice = "pad";
      }
    },

    /* ---------- touch ---------- */
    initTouch() {
      const root = document.getElementById("touch");
      this.touchRoot = root;
      const moveEl = document.getElementById("stick-move");
      const aimEl = document.getElementById("stick-aim");
      const setStick = (el, st) => {
        el.style.left = st.ox + "px";
        el.style.top = st.oy + "px";
        el.classList.toggle("on", st.active);
        el.style.setProperty("--ss", M.Save.settings.stickSize);
        const knob = el.firstElementChild;
        knob.style.transform = `translate(${st.x * st.max}px, ${st.y * st.max}px)`;
      };
      const zoneFor = (x) => {
        const left = x < window.innerWidth / 2;
        const swap = M.Save.settings.leftHanded;
        return left !== swap ? "move" : "aim";
      };
      const start = (e) => {
        if (!this.gameActive) return;
        S.usingTouch = true;
        root.hidden = false;
        for (const t of e.changedTouches) {
          if (t.target.closest && t.target.closest(".t-btn, #hud-btns, #ui")) continue;
          const zone = zoneFor(t.clientX);
          const st = touch[zone];
          if (st.id !== null) continue;
          st.id = t.identifier;
          st.active = true;
          st.ox = t.clientX;
          st.oy = t.clientY;
          st.x = st.y = st.mag = 0;
          st.max = 46 * M.Save.settings.stickSize;
          setStick(zone === "move" ? moveEl : aimEl, st);
          e.preventDefault();
        }
      };
      const move = (e) => {
        for (const t of e.changedTouches) {
          for (const zone of ["move", "aim"]) {
            const st = touch[zone];
            if (st.id !== t.identifier) continue;
            let dx = t.clientX - st.ox, dy = t.clientY - st.oy;
            const d = Math.hypot(dx, dy);
            // The stick base follows a finger that drags past its edge.
            if (d > st.max * 1.4) {
              st.ox += (dx / d) * (d - st.max * 1.4);
              st.oy += (dy / d) * (d - st.max * 1.4);
              dx = t.clientX - st.ox;
              dy = t.clientY - st.oy;
            }
            const m = Math.min(1, Math.hypot(dx, dy) / st.max);
            const l = Math.hypot(dx, dy) || 1;
            st.x = (dx / l) * m;
            st.y = (dy / l) * m;
            st.mag = m;
            setStick(zone === "move" ? moveEl : aimEl, st);
            e.preventDefault();
          }
        }
      };
      const end = (e) => {
        for (const t of e.changedTouches) {
          for (const zone of ["move", "aim"]) {
            const st = touch[zone];
            if (st.id !== t.identifier) continue;
            st.id = null;
            st.active = false;
            st.x = st.y = st.mag = 0;
            setStick(zone === "move" ? moveEl : aimEl, st);
          }
        }
      };
      window.addEventListener("touchstart", start, { passive: false });
      window.addEventListener("touchmove", move, { passive: false });
      window.addEventListener("touchend", end);
      window.addEventListener("touchcancel", end);

      root.querySelectorAll(".t-btn").forEach((b) => {
        const act = b.dataset.act;
        b.addEventListener("touchstart", (e) => {
          e.preventDefault();
          if (M.Input.touchEditing) return;
          S.usingTouch = true;
          b.classList.add("down");
          if (act === "fire") touch.fireHeld = true;
          else edges.add("Touch" + act);
        }, { passive: false });
        const up = (e) => {
          e.preventDefault();
          b.classList.remove("down");
          if (act === "fire") touch.fireHeld = false;
        };
        b.addEventListener("touchend", up, { passive: false });
        b.addEventListener("touchcancel", up, { passive: false });
      });
    },

    showTouch(on) {
      if (!this.touchRoot) return;
      this.touchRoot.hidden = !(on && S.usingTouch);
      if (!on) {
        for (const z of ["move", "aim"]) Object.assign(touch[z], { id: null, active: false, x: 0, y: 0, mag: 0 });
        touch.fireHeld = false;
      }
    },
  };

  const pad = { mx: 0, my: 0, ax: 1, ay: 0, moveMag: 0, aimMag: 0, fire: false, prev: {}, navX: 0, navY: 0, navT: 0 };
  const touch = {
    move: { id: null, active: false, ox: 0, oy: 0, x: 0, y: 0, mag: 0, max: 46 },
    aim: { id: null, active: false, ox: 0, oy: 0, x: 0, y: 0, mag: 0, max: 46 },
    fireHeld: false,
  };

  M.Input = Input;
})(window.MVM);
