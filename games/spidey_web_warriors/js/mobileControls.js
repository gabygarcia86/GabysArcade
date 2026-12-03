/*
 * On-screen touch controls: a virtual joystick and action buttons. In the layout editor
 * each control can be dragged anywhere and resized on its own; positions are stored as
 * a share of the screen so they survive rotation and different phones.
 */
(function (SW) {
  "use strict";

  const DEFAULTS = {
    stick: { x: 0.12, y: 0.74 },
    jump: { x: 0.91, y: 0.8 },
    attack: { x: 0.8, y: 0.89 },
    web: { x: 0.79, y: 0.67 },
    swing: { x: 0.91, y: 0.57 },
    dodge: { x: 0.68, y: 0.89 },
    special: { x: 0.68, y: 0.69 },
    teamup: { x: 0.57, y: 0.89 },
    interact: { x: 0.29, y: 0.88 },
  };

  const Touch = {
    DEFAULTS,
    root: null,
    input: null,
    visible: false,
    editing: false,
    editLayout: {},
    editScales: {},
    selected: null,
    hidden: { teamup: true, interact: true },
    stickId: null,

    init(input) {
      this.input = input;
      this.root = document.getElementById("touch");
      if (!this.root) return;
      const stickEl = this.root.querySelector('[data-ctl="stick"]');
      const knob = stickEl.querySelector(".t-knob");
      const moveStick = (e) => {
        const r = stickEl.getBoundingClientRect();
        let dx = (e.clientX - (r.left + r.width / 2)) / (r.width / 2);
        let dy = (e.clientY - (r.top + r.height / 2)) / (r.height / 2);
        const len = Math.hypot(dx, dy);
        if (len > 1) {
          dx /= len;
          dy /= len;
        }
        input.stick.x = dx;
        input.stick.y = dy;
        knob.style.transform = `translate(${dx * 38}%, ${dy * 38}%)`;
        input.touch.left = dx < -0.3;
        input.touch.right = dx > 0.3;
        const wasUp = input.touch.up;
        input.touch.up = dy < -0.5;
        input.touch.down = dy > 0.55;
        if (input.touch.up && !wasUp) input.hits.up = true;
      };
      const releaseStick = () => {
        this.stickId = null;
        input.stick.x = input.stick.y = 0;
        knob.style.transform = "";
        input.touch.left = input.touch.right = input.touch.up = input.touch.down = false;
      };
      stickEl.addEventListener("pointerdown", (e) => {
        if (this.editing) return;
        e.preventDefault();
        this.stickId = e.pointerId;
        try {
          stickEl.setPointerCapture(e.pointerId);
        } catch (error) {
          /* older browsers */
        }
        moveStick(e);
      });
      stickEl.addEventListener("pointermove", (e) => {
        if (this.stickId === e.pointerId) moveStick(e);
      });
      stickEl.addEventListener("pointerup", releaseStick);
      stickEl.addEventListener("pointercancel", releaseStick);

      this.root.querySelectorAll("[data-action]").forEach((btn) => {
        const action = btn.dataset.action;
        const on = (e) => {
          if (this.editing) return;
          e.preventDefault();
          if (!input.touch[action]) input.hits[action] = true;
          input.touch[action] = true;
          btn.classList.add("on");
          input.vibrate(8);
          try {
            btn.setPointerCapture(e.pointerId);
          } catch (error) {
            /* older browsers */
          }
        };
        const off = () => {
          input.touch[action] = false;
          btn.classList.remove("on");
        };
        btn.addEventListener("pointerdown", on);
        btn.addEventListener("pointerup", off);
        btn.addEventListener("pointercancel", off);
        btn.addEventListener("lostpointercapture", off);
        btn.addEventListener("contextmenu", (e) => e.preventDefault());
      });

      // Dragging and selecting controls in the layout editor.
      this.root.querySelectorAll(".t-ctl").forEach((el) => {
        el.addEventListener("pointerdown", (e) => {
          if (!this.editing) return;
          e.preventDefault();
          e.stopPropagation();
          this.select(el.dataset.ctl);
          try {
            el.setPointerCapture(e.pointerId);
          } catch (error) {
            /* older browsers */
          }
          const move = (ev) => {
            const x = SW.U.clamp(ev.clientX / window.innerWidth, 0.05, 0.95);
            const y = SW.U.clamp(ev.clientY / window.innerHeight, 0.18, 0.95);
            this.editLayout[el.dataset.ctl] = { x, y };
            this.place(el, x, y);
          };
          const up = () => {
            el.removeEventListener("pointermove", move);
            el.removeEventListener("pointerup", up);
            el.removeEventListener("pointercancel", up);
          };
          el.addEventListener("pointermove", move);
          el.addEventListener("pointerup", up);
          el.addEventListener("pointercancel", up);
        });
      });
      window.addEventListener("resize", () => this.apply());
      this.apply();
    },

    settings() {
      return SW.Save.data.settings.touch;
    },

    place(el, x, y) {
      el.style.left = x * 100 + "%";
      el.style.top = y * 100 + "%";
    },

    layout() {
      const saved = this.settings().layout || {};
      const out = {};
      for (const k of Object.keys(DEFAULTS)) {
        const s = saved[k];
        out[k] = s && Number.isFinite(s.x) && Number.isFinite(s.y) ? s : DEFAULTS[k];
      }
      return this.editing ? Object.assign(out, this.editLayout) : out;
    },

    scales() {
      const saved = this.settings().scales || {};
      const out = {};
      for (const k of Object.keys(DEFAULTS)) out[k] = SW.U.clamp(Number(saved[k]) || 1, 0.6, 1.8);
      return this.editing ? Object.assign(out, this.editScales) : out;
    },

    apply() {
      if (!this.root || !SW.Save.data) return;
      const t = this.settings();
      this.root.style.setProperty("--t-size", t.size);
      this.root.style.setProperty("--t-opacity", t.opacity);
      const lay = this.layout();
      const sc = this.scales();
      this.root.querySelectorAll(".t-ctl").forEach((el) => {
        const k = el.dataset.ctl;
        const p = lay[k];
        if (p) this.place(el, p.x, p.y);
        el.style.setProperty("--t-scale", sc[k] || 1);
        el.classList.toggle("ghost", !this.editing && !!this.hidden[k]);
        el.classList.toggle("selected", this.editing && this.selected === k);
      });
    },

    show(on) {
      this.visible = on;
      this.refresh();
    },

    refresh() {
      if (!this.root) return;
      const want = (this.visible && (this.input.usingTouch || this.settings().forceShow)) || this.editing;
      this.root.hidden = !want;
      if (!want) this.input.clear();
    },

    // Hides buttons that do nothing right now (Team-Up on solo missions, Use when nothing is near).
    setAvailable(ctl, on) {
      if (this.hidden[ctl] === !on) return;
      this.hidden[ctl] = !on;
      const el = this.root && this.root.querySelector(`[data-ctl="${ctl}"]`);
      if (el && !this.editing) el.classList.toggle("ghost", !on);
    },

    setReady(ctl, on) {
      const el = this.root && this.root.querySelector(`[data-ctl="${ctl}"]`);
      if (el) el.classList.toggle("ready", !!on);
    },

    select(ctl) {
      this.selected = ctl;
      this.apply();
      if (this.onSelect) this.onSelect(ctl);
    },

    selectedScale() {
      return this.selected ? this.scales()[this.selected] : 1;
    },

    setSelectedScale(s) {
      if (!this.selected) return;
      this.editScales[this.selected] = SW.U.clamp(s, 0.6, 1.8);
      this.apply();
    },

    startEdit() {
      this.editing = true;
      this.editLayout = {};
      this.editScales = {};
      this.selected = "jump";
      this.root.classList.add("editing");
      this.apply();
      this.refresh();
    },

    endEdit(save) {
      if (save) {
        const t = this.settings();
        t.layout = Object.assign({}, this.layout());
        t.scales = Object.assign({}, this.scales());
        SW.Save.write();
      }
      this.editing = false;
      this.selected = null;
      this.root.classList.remove("editing");
      this.apply();
      this.refresh();
    },

    resetLayout() {
      const t = this.settings();
      t.layout = {};
      t.scales = {};
      this.editLayout = {};
      this.editScales = {};
      SW.Save.write();
      this.apply();
    },
  };

  SW.Touch = Touch;
})(window.SW);
