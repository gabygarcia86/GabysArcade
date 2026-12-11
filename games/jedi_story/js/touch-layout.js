/*
 * The touch layout from Options > Touch layout: an overall button size, how see-through the
 * buttons are, and, once the player drags them, where each control sits and its own size.
 *
 * Until a control is moved the buttons keep their responsive layout from style.css (arrows
 * bottom left, actions in an arc bottom right). Moved controls are stored by their centre as a
 * share of the screen, so a layout survives turning the phone or switching devices.
 */
(function (J) {
  const { clamp } = J.U;

  // The arrows move as one control, so a thumb can still slide from one to the other.
  const CONTROLS = ["move", "push", "deflect", "attack", "jump"];
  const LABELS = { move: "ARROWS", push: "PUSH", deflect: "DEFLECT", attack: "SABER", jump: "JUMP" };
  const SCALE = { min: 0.6, max: 1.8, step: 0.1 };
  const SIZE = { min: 0.7, max: 1.5, step: 0.05 };
  const OPACITY = { min: 0.3, max: 1, step: 0.05 };

  const defaults = () => ({ pos: null, scale: {}, size: 1, opacity: 1 });

  // Cleans up a stored layout: anything missing or out of range falls back to the default.
  function sanitize(raw) {
    const out = defaults();
    if (!raw || typeof raw !== "object") return out;
    if (raw.pos && CONTROLS.every((k) => raw.pos[k] && Number.isFinite(raw.pos[k].x) && Number.isFinite(raw.pos[k].y))) {
      out.pos = {};
      for (const k of CONTROLS) out.pos[k] = { x: clamp(raw.pos[k].x, 0, 1), y: clamp(raw.pos[k].y, 0, 1) };
    }
    for (const k of CONTROLS) {
      const s = Number(raw.scale && raw.scale[k]);
      if (Number.isFinite(s)) out.scale[k] = clamp(s, SCALE.min, SCALE.max);
    }
    if (Number.isFinite(raw.size)) out.size = clamp(raw.size, SIZE.min, SIZE.max);
    if (Number.isFinite(raw.opacity)) out.opacity = clamp(raw.opacity, OPACITY.min, OPACITY.max);
    return out;
  }

  const copy = (layout) => JSON.parse(JSON.stringify(layout));

  class TouchLayout {
    constructor(save) {
      this.save = save;
      this.root = document.getElementById("touch");
      this.editing = false;
      this.edit = null; // The layout being edited, saved or thrown away when editing ends.
      this.selected = "jump";
      this.onSelect = null;
      this.drag = null;
      this.measured = null; // Default centres, while an unmoved layout is being edited.
      this.controls = {};
      for (const k of CONTROLS) this.controls[k] = this.root.querySelector(`[data-ctl="${k}"]`);
      this.bindDrag();
      window.addEventListener("resize", () => this.apply());
      this.apply();
    }

    get saved() { return sanitize(this.save.options.touchLayout); }
    get current() { return this.editing ? this.edit : this.saved; }

    scaleOf(k) { return this.current.scale[k] || 1; }
    label(k) { return LABELS[k]; }

    apply() {
      const layout = this.current;
      const { root } = this;
      root.style.setProperty("--t-size", layout.size);
      root.style.setProperty("--t-opacity", layout.opacity);
      for (const k of CONTROLS) this.controls[k].style.setProperty("--s", layout.scale[k] || 1);
      // While editing an unmoved layout, the defaults are measured and shown as a custom layout,
      // so every control can be dragged. They are only stored once something moves.
      let pos = layout.pos;
      if (this.editing && !pos) pos = this.measured = this.measureDefaults();
      root.classList.toggle("custom", !!pos);
      for (const k of CONTROLS) {
        const el = this.controls[k];
        el.style.setProperty("--x", pos ? pos[k].x : "");
        el.style.setProperty("--y", pos ? pos[k].y : "");
        el.classList.toggle("selected", this.editing && this.selected === k);
      }
    }

    // Centre of each control in the default layout, at the sizes being edited.
    measureDefaults() {
      const { root } = this;
      root.classList.remove("custom");
      const w = root.clientWidth || 1;
      const h = root.clientHeight || 1;
      const out = {};
      for (const k of CONTROLS) {
        const r = this.controls[k].getBoundingClientRect();
        out[k] = { x: (r.left + r.width / 2) / w, y: (r.top + r.height / 2) / h };
      }
      return out;
    }

    // ---------- Editing ----------

    startEdit() {
      this.edit = copy(this.saved);
      this.editing = true;
      this.selected = "jump";
      this.root.classList.add("editing");
      // The controls must be on screen before the default layout can be measured.
      this.root.hidden = false;
      this.apply();
    }

    endEdit(keep) {
      if (keep) {
        this.save.setOption("touchLayout", copy(this.edit));
      }
      this.editing = false;
      this.edit = null;
      this.measured = null;
      this.drag = null;
      this.root.classList.remove("editing");
      this.apply();
    }

    // Back to the responsive default layout, while still editing.
    resetEdit() {
      this.edit = defaults();
      this.apply();
      if (this.onSelect) this.onSelect(this.selected);
    }

    select(k) {
      this.selected = k;
      this.apply();
      if (this.onSelect) this.onSelect(k);
    }

    stepScale(dir) {
      const k = this.selected;
      const next = clamp(Math.round((this.scaleOf(k) + dir * SCALE.step) * 10) / 10, SCALE.min, SCALE.max);
      this.edit.scale[k] = next;
      this.apply();
      return next;
    }

    setSize(v) {
      this.edit.size = clamp(v, SIZE.min, SIZE.max);
      this.apply();
    }

    setOpacity(v) {
      this.edit.opacity = clamp(v, OPACITY.min, OPACITY.max);
      this.apply();
    }

    // Drags run in the capture phase on #touch, so while editing they never reach the button
    // handlers in input.js and pressing a control to move it doesn't make the Jedi act.
    bindDrag() {
      const { root } = this;
      root.addEventListener("pointerdown", (event) => {
        if (!this.editing) return;
        const el = event.target.closest && event.target.closest(".t-ctl");
        if (!el) return;
        event.preventDefault();
        event.stopPropagation();
        const k = el.dataset.ctl;
        this.select(k);
        if (!this.edit.pos) this.edit.pos = copy(this.measured || this.measureDefaults());
        const start = this.edit.pos[k];
        this.drag = { id: event.pointerId, k, el, px: event.clientX, py: event.clientY, x: start.x, y: start.y };
        try {
          el.setPointerCapture(event.pointerId);
        } catch (error) {
          // Older browsers: the drag still works while the finger stays on the button.
        }
      }, true);
      root.addEventListener("pointermove", (event) => {
        const { drag } = this;
        if (!this.editing || !drag || drag.id !== event.pointerId) return;
        event.stopPropagation();
        const w = root.clientWidth || 1;
        const h = root.clientHeight || 1;
        const r = drag.el.getBoundingClientRect();
        // Keep the whole control on screen, and below the editor's bar.
        const bar = document.querySelector(".touch-bar");
        const top = bar ? bar.getBoundingClientRect().bottom + 6 : 0;
        const halfW = r.width / 2;
        const halfH = r.height / 2;
        const x = clamp(drag.x * w + event.clientX - drag.px, halfW, w - halfW);
        const y = clamp(drag.y * h + event.clientY - drag.py, Math.min(top + halfH, h - halfH), h - halfH);
        this.edit.pos[drag.k] = { x: x / w, y: y / h };
        drag.el.style.setProperty("--x", x / w);
        drag.el.style.setProperty("--y", y / h);
      }, true);
      const end = (event) => {
        if (!this.drag || this.drag.id !== event.pointerId) return;
        event.stopPropagation();
        this.drag = null;
      };
      root.addEventListener("pointerup", end, true);
      root.addEventListener("pointercancel", end, true);
    }
  }

  TouchLayout.SIZE = SIZE;
  TouchLayout.OPACITY = OPACITY;
  TouchLayout.SCALE = SCALE;
  J.TouchLayout = TouchLayout;
})(window.JEDI);
