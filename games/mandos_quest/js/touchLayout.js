/*
 * Touch control size, transparency and placement, and the layout editor (Options > Edit
 * touch layout). Every element with data-layout can be dragged and resized on its own.
 * The middle of a moved control is saved as a share of the screen, from 0 to 1, so the
 * layout survives rotation and fits other phones. Controls that weren't moved stay in
 * their usual place.
 */
(function (MQ) {
  const { clamp } = MQ.U;
  const NAMES = {
    move: "Arrows", drop: "Drop", weapon: "Weapon", force: "Force", fire: "Fire", jump: "Jump",
    stick: "Stick", upgrade: "Upgrade", shield: "Shield", rockets: "Rockets", spaceFire: "Fire",
  };
  const FIRST = { ground: "jump", space: "spaceFire" }; // Selected when the editor opens.
  const SCALE = { min: 0.6, max: 1.8, step: 0.1 }; // One control's own size.
  const EDGE = 4; // CSS pixels between a control and the screen edge or the corner buttons.
  const MIN_SIZE = 44; // The smallest a button can get, in CSS pixels.
  const DRAG_START = 5; // Less than this is a tap.

  // A control's box, without the empty room around the arrows and the stick.
  function rectOf(element) {
    const parts = element.matches(".touch-btn") ? [element] : [...element.querySelectorAll(".touch-btn, .stick-base")];
    const rects = parts.map((part) => part.getBoundingClientRect());
    return {
      left: Math.min(...rects.map((r) => r.left)),
      top: Math.min(...rects.map((r) => r.top)),
      right: Math.max(...rects.map((r) => r.right)),
      bottom: Math.max(...rects.map((r) => r.bottom)),
    };
  }

  class TouchLayout {
    /* containers: { ground, space }. settings() returns the saved settings; save(key, value) stores one. */
    constructor(app, corner, containers, settings, save) {
      this.app = app;
      this.corner = corner;
      this.containers = containers;
      this.settings = settings;
      this.save = save;
      this.kind = null; // "ground" or "space" while the editor is open.
      this.draft = null; // The editor's unsaved { spots, scales }.
      this.selected = null;
      this.drag = null;
      this.onClose = null;
      this.buildEditor();
      for (const container of Object.values(containers)) this.bindDrag(container);
    }

    get editing() {
      return this.kind !== null;
    }

    get spots() {
      return this.draft?.spots ?? this.settings().touchSpots;
    }

    get scales() {
      return this.draft?.scales ?? this.settings().touchScales;
    }

    controls(kind) {
      return [...this.containers[kind].querySelectorAll("[data-layout]")];
    }

    /* ---------- Applying the layout ---------- */

    apply() {
      const { touchScale, touchFade } = this.settings();
      for (const [kind, container] of Object.entries(this.containers)) {
        container.style.setProperty("--touch-scale", touchScale);
        container.style.opacity = 1 - touchFade;
        if (container.hidden) continue;
        for (const element of this.controls(kind)) {
          const id = element.dataset.layout;
          this.place(element, this.spots[id], this.scales[id] ?? 1);
          element.classList.toggle("is-selected", this.kind === kind && this.selected === id);
        }
      }
      if (this.editing) this.placeBar();
    }

    // Puts the middle of a control at a spot, or in its usual place without one. It's kept on
    // screen and off the corner buttons. Returns the spot it ended up at.
    place(element, spot, scale) {
      const { style } = element;
      const parts = element.matches(".touch-btn") ? [element] : [...element.querySelectorAll(".touch-btn, .stick-base")];
      const smallest = Math.min(...parts.map((part) => Math.min(part.offsetWidth, part.offsetHeight)));
      style.setProperty("--own", Math.max(scale, MIN_SIZE / smallest));
      style.setProperty("--dx", "0px");
      style.setProperty("--dy", "0px");

      const home = rectOf(element);
      const width = home.right - home.left;
      const height = home.bottom - home.top;
      const screen = this.app.getBoundingClientRect();
      const safe = getComputedStyle(this.app);
      const minX = screen.left + parseFloat(safe.paddingLeft) + EDGE;
      const minY = screen.top + parseFloat(safe.paddingTop) + EDGE;
      const maxX = screen.right - parseFloat(safe.paddingRight) - EDGE - width;
      const maxY = screen.bottom - parseFloat(safe.paddingBottom) - EDGE - height;

      let left = spot ? screen.left + spot[0] * screen.width - width / 2 : home.left;
      let top = spot ? screen.top + spot[1] * screen.height - height / 2 : home.top;
      left = clamp(left, minX, Math.max(minX, maxX));
      top = clamp(top, minY, Math.max(minY, maxY));

      const corner = this.corner.getBoundingClientRect();
      if (corner.width && left + width > corner.left - EDGE && top < corner.bottom + EDGE) {
        const down = corner.bottom + EDGE;
        const aside = corner.left - EDGE - width;
        const canDrop = down <= maxY;
        if (canDrop && (aside < minX || down - top <= left - aside)) top = down;
        else if (aside >= minX) left = aside;
      }

      style.setProperty("--dx", `${Math.round(left - home.left)}px`);
      style.setProperty("--dy", `${Math.round(top - home.top)}px`);
      return [
        clamp((left + width / 2 - screen.left) / screen.width, 0, 1),
        clamp((top + height / 2 - screen.top) / screen.height, 0, 1),
      ];
    }

    // Everything in Options > Touch, back to how it was at first.
    restoreDefaults() {
      this.save("touchSpots", {});
      this.save("touchScales", {});
      this.save("touchScale", 1);
      this.save("touchFade", 0);
    }

    /* ---------- The editor ---------- */

    buildEditor() {
      const editor = (this.editor = document.createElement("div"));
      editor.id = "touch-editor";
      editor.hidden = true;
      editor.innerHTML = `
        <div class="touch-editor-bar" role="dialog" aria-label="Edit touch layout">
          <p class="touch-editor-title">Drag to move, tap to select</p>
          <div class="touch-editor-row">
            <button type="button" class="btn" data-editor="smaller" aria-label="Smaller">&#8722;</button>
            <output class="touch-editor-name" aria-live="polite"></output>
            <button type="button" class="btn" data-editor="larger" aria-label="Larger">+</button>
            <button type="button" class="btn" data-editor="switch"></button>
          </div>
          <div class="touch-editor-row">
            <button type="button" class="btn" data-editor="defaults">Defaults</button>
            <button type="button" class="btn" data-editor="cancel">Cancel</button>
            <button type="button" class="btn primary" data-editor="save">Save</button>
          </div>
        </div>`;
      // The dimmed backdrop sits under the controls, and the bar above them.
      this.backdrop = document.createElement("div");
      this.backdrop.id = "touch-editor-backdrop";
      this.backdrop.hidden = true;
      this.app.append(this.backdrop, editor);

      editor.addEventListener("click", (event) => {
        switch (event.target.closest("button")?.dataset.editor) {
          case "smaller":
            this.resizeSelected(-SCALE.step);
            break;
          case "larger":
            this.resizeSelected(SCALE.step);
            break;
          case "switch":
            this.show(this.kind === "ground" ? "space" : "ground");
            break;
          case "defaults":
            for (const element of this.controls(this.kind)) {
              delete this.draft.spots[element.dataset.layout];
              delete this.draft.scales[element.dataset.layout];
            }
            this.refresh();
            break;
          case "cancel":
            this.close(false);
            break;
          case "save":
            this.close(true);
            break;
        }
      });
      window.addEventListener("keydown", (event) => {
        if (!this.editing || event.key !== "Escape") return;
        event.preventDefault();
        event.stopImmediatePropagation();
        if (!event.repeat) this.close(false);
      }, true);
    }

    open(kind, onClose) {
      this.onClose = onClose;
      this.draft = { spots: { ...this.spots }, scales: { ...this.scales } };
      this.app.classList.add("is-arranging");
      this.show(kind);
    }

    show(kind) {
      if (this.kind) this.containers[this.kind].classList.remove("is-editing");
      this.kind = kind;
      this.selected = FIRST[kind];
      this.drag = null;
      this.editor.hidden = false;
      this.backdrop.hidden = false;
      const container = this.containers[kind];
      container.classList.add("is-editing");
      container.querySelectorAll(".is-down, .is-over, .is-behind").forEach((el) => el.classList.remove("is-down", "is-over", "is-behind"));
      this.refresh();
    }

    // Goes back to the settings. Only Save keeps the changes.
    close(keep) {
      if (!this.editing) return;
      const { draft } = this;
      this.containers[this.kind].classList.remove("is-editing");
      this.app.classList.remove("is-arranging");
      this.kind = null;
      this.draft = null;
      this.selected = null;
      this.drag = null;
      this.editor.hidden = true;
      this.backdrop.hidden = true;
      if (keep) {
        this.save("touchSpots", draft.spots);
        this.save("touchScales", draft.scales);
      }
      this.app.dispatchEvent(new Event("touchlayoutchange"));
      this.onClose?.();
    }

    resizeSelected(change) {
      const scale = this.scales[this.selected] ?? 1;
      this.draft.scales[this.selected] = Math.round(clamp(scale + change, SCALE.min, SCALE.max) * 10) / 10;
      this.refresh();
    }

    // Shows the controls as the draft has them, then updates the bar.
    refresh() {
      const scale = this.scales[this.selected] ?? 1;
      const find = (name) => this.editor.querySelector(`[data-editor="${name}"]`);
      this.editor.querySelector("output").textContent = `${NAMES[this.selected]} ${Math.round(scale * 100)}%`;
      find("smaller").disabled = scale <= SCALE.min;
      find("larger").disabled = scale >= SCALE.max;
      find("switch").textContent = this.kind === "ground" ? "Space" : "Ground";
      find("switch").setAttribute("aria-label", this.kind === "ground" ? "Show the space controls" : "Show the ground controls");
      this.app.dispatchEvent(new Event("touchlayoutchange"));
    }

    // Puts the bar wherever it covers the least of the controls and the corner buttons.
    placeBar() {
      const taken = [...this.controls(this.kind).map(rectOf), this.corner.getBoundingClientRect()];
      let best = null;
      for (const spot of ["top", "middle", "bottom"]) {
        this.editor.dataset.spot = spot;
        const bar = this.editor.firstElementChild.getBoundingClientRect();
        let covered = 0;
        for (const r of taken) {
          const w = Math.min(bar.right, r.right) - Math.max(bar.left, r.left);
          const h = Math.min(bar.bottom, r.bottom) - Math.max(bar.top, r.top);
          if (w > 0 && h > 0) covered += w * h;
        }
        if (!best || covered < best.covered) best = { spot, covered };
        if (!covered) break;
      }
      this.editor.dataset.spot = best.spot;
    }

    bindDrag(container) {
      const ours = (event) => this.drag && event.pointerId === this.drag.pointer;

      // Capture, so the game's own touch handling never sees a drag in the editor.
      container.addEventListener("pointerdown", (event) => {
        if (!container.classList.contains("is-editing")) return;
        event.preventDefault();
        event.stopPropagation();
        const element = event.target.closest("[data-layout]");
        if (!element || this.drag) return;
        this.selected = element.dataset.layout;
        this.refresh();
        const r = rectOf(element);
        this.drag = {
          element,
          pointer: event.pointerId,
          startX: event.clientX,
          startY: event.clientY,
          // From the finger to the middle of the control.
          offsetX: (r.left + r.right) / 2 - event.clientX,
          offsetY: (r.top + r.bottom) / 2 - event.clientY,
          at: null,
        };
        element.classList.add("is-dragging");
        try {
          container.setPointerCapture(event.pointerId);
        } catch (error) {
          // The pointer was already released.
        }
      }, true);

      container.addEventListener("pointermove", (event) => {
        if (!ours(event)) return;
        event.stopPropagation();
        const { drag } = this;
        if (!drag.at && Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) < DRAG_START) return;
        const screen = this.app.getBoundingClientRect();
        const spot = [
          (event.clientX + drag.offsetX - screen.left) / screen.width,
          (event.clientY + drag.offsetY - screen.top) / screen.height,
        ];
        drag.at = this.place(drag.element, spot, this.scales[drag.element.dataset.layout] ?? 1);
      }, true);

      const end = (event) => {
        if (!ours(event)) return;
        event.stopPropagation();
        const { element, at } = this.drag;
        this.drag = null;
        element.classList.remove("is-dragging");
        if (!at) return;
        this.draft.spots[element.dataset.layout] = at;
        this.refresh();
      };
      container.addEventListener("pointerup", end, true);
      container.addEventListener("pointercancel", end, true);
    }
  }

  TouchLayout.CONTROLS = Object.keys(NAMES);
  TouchLayout.SCALE = SCALE;
  TouchLayout.SIZE = { min: 0.7, max: 1.4 }; // The size slider, for all controls at once.
  TouchLayout.FADE_MAX = 0.8; // The transparency slider.
  MQ.TouchLayout = TouchLayout;
})(window.MQ);
