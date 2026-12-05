/*
 * Touch button layout: where the PULSE, NOVA, ROLL and SWAP buttons sit and how big they
 * are. Settings has one size slider for all of them; the layout editor lets each button
 * be dragged anywhere and resized on its own. Moved buttons are stored as a share of the
 * screen so they survive rotation and different phones. Buttons that were never moved keep
 * the default spot from style.css (top right, under the pause button).
 */
(function (M) {
  "use strict";

  const KEYS = ["pulse", "nova", "dodge", "swap"];
  const NAMES = { pulse: "PULSE", nova: "NOVA", dodge: "ROLL", swap: "SWAP" };
  const SCALE_MIN = 0.6, SCALE_MAX = 1.8;

  const TouchLayout = {
    KEYS, NAMES,
    root: null,
    editing: false,
    draft: null,
    selected: null,
    onSelect: null,

    init() {
      this.root = document.getElementById("touch");
      this.root.querySelectorAll(".t-btn").forEach((el) => {
        el.addEventListener("pointerdown", (e) => {
          if (!this.editing) return;
          e.preventDefault();
          e.stopPropagation();
          const key = el.dataset.act;
          this.select(key);
          try {
            el.setPointerCapture(e.pointerId);
          } catch (err) {
            /* older browsers */
          }
          // Drag by the point grabbed, so the button doesn't jump under the finger.
          const r = el.getBoundingClientRect();
          const offX = e.clientX - (r.left + r.width / 2), offY = e.clientY - (r.top + r.height / 2);
          const move = (ev) => {
            const W = window.innerWidth, H = window.innerHeight;
            const x = M.clamp((ev.clientX - offX) / W, 0.04, 0.96);
            const y = M.clamp((ev.clientY - offY) / H, 0.06, 0.95);
            const cur = this.entry(key);
            this.draft[key] = { x, y, s: cur.s };
            this.place(el, this.draft[key]);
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
      this.apply();
    },

    saved() {
      const s = M.Save.settings.touchLayout;
      return s && typeof s === "object" ? s : {};
    },

    // A button's stored spot: { x, y } as a share of the screen (or null for the default) and its own scale.
    entry(key) {
      const src = this.editing ? this.draft : this.saved();
      const e = src[key] || {};
      const pos = Number.isFinite(e.x) && Number.isFinite(e.y);
      return { x: pos ? e.x : null, y: pos ? e.y : null, s: M.clamp(Number(e.s) || 1, SCALE_MIN, SCALE_MAX) };
    },

    place(el, e) {
      el.style.left = e.x === null ? "" : e.x * 100 + "%";
      el.style.top = e.y === null ? "" : e.y * 100 + "%";
      el.style.setProperty("--s", e.s);
    },

    apply() {
      if (!this.root) return;
      this.root.style.setProperty("--bs", M.Save.settings.touchBtnSize);
      this.root.querySelectorAll(".t-btn").forEach((el) => {
        this.place(el, this.entry(el.dataset.act));
        el.classList.toggle("selected", this.editing && this.selected === el.dataset.act);
      });
    },

    select(key) {
      this.selected = key;
      this.apply();
      if (this.onSelect) this.onSelect(key);
    },

    selectedScale() {
      return this.selected ? this.entry(this.selected).s : 1;
    },

    // Grows or shrinks the selected button by step (e.g. +0.1).
    nudgeScale(step) {
      if (!this.selected) return;
      const cur = this.entry(this.selected);
      const s = Math.round(M.clamp(cur.s + step, SCALE_MIN, SCALE_MAX) * 10) / 10;
      this.draft[this.selected] = Object.assign({}, this.draft[this.selected], { s });
      this.apply();
    },

    startEdit() {
      this.editing = true;
      this.draft = JSON.parse(JSON.stringify(this.saved()));
      this.selected = "pulse";
      this.root.classList.add("editing");
      this.root.hidden = false;
      M.Input.touchEditing = true;
      this.apply();
    },

    endEdit(save) {
      if (save) {
        M.Save.settings.touchLayout = this.draft;
        M.Save.write();
      }
      this.editing = false;
      this.draft = null;
      this.selected = null;
      this.onSelect = null;
      this.root.classList.remove("editing");
      M.Input.touchEditing = false;
      M.Input.showTouch(M.Input.gameActive);
      this.apply();
    },

    // Puts every button back in its default spot at its default size (inside the editor, until Save).
    resetDraft() {
      this.draft = {};
      this.apply();
    },
  };

  M.TouchLayout = TouchLayout;
})(window.MVM);
