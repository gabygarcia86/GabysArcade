/*
 * Touch layout editor (opened from Settings). Shows the battle controls over a mock
 * arena: drag a control to move it, tap one to select it and change its size.
 * Nothing is saved until SAVE.
 */
import { el } from "../utilities/dom.js";
import { Settings } from "../core/settings.js";
import { audio } from "../audio/audio.js";
import { TOUCH_CONTROLS, SCALE_MIN, SCALE_MAX, savedTouchLayout, applyTouchLayout, scaleOf } from "../combat/touchLayout.js";

const STEP = 0.1;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export function openTouchEditor({ onClose } = {}) {
  let work = savedTouchLayout();
  let selected = "fire1";

  const ctl = (tag, key, text, extra = "") => el(`${tag}${extra}`, { dataset: { ctl: key }, text, type: tag.startsWith("button") ? "button" : undefined });
  const pad = el("div.touch.editing", {},
    el("div.stick.left", { dataset: { ctl: "move" } }, el("i")),
    el("div.stick.right", { dataset: { ctl: "aim" } }, el("i")),
    ctl("button.tbtn.fire1", "fire1", "W1"),
    ctl("button.tbtn.fire2", "fire2", "W2"),
    ctl("button.tbtn.auto", "auto", "AUTO"),
    ctl("button.tbtn.reload", "reload", "↻"),
    ctl("button.tbtn.boost", "boost", "BOOST"),
    ctl("button.tbtn.special", "special", "SPC"),
  );
  const bar = el("div.touch-edit-bar");
  const root = el("div.touch-editor", { role: "dialog", "aria-modal": "true", "aria-label": "Edit touch layout" },
    el("div.te-cross", { "aria-hidden": "true" }),
    el("p.te-portrait", { text: "Turn your device sideways: battles are laid out for landscape." }),
    pad, bar);

  const label = (k) => (TOUCH_CONTROLS.find((c) => c.key === k) || {}).label || k;

  function apply() {
    applyTouchLayout(pad, work);
    pad.querySelectorAll("[data-ctl]").forEach((n) => n.classList.toggle("selected", n.dataset.ctl === selected));
  }

  function renderBar() {
    const pct = Math.round(scaleOf(work, selected) * 100);
    const resize = (d) => {
      work.scales[selected] = clamp(Math.round((scaleOf(work, selected) + d) * 10) / 10, SCALE_MIN, SCALE_MAX);
      audio.play("click");
      apply();
      renderBar();
    };
    bar.replaceChildren(
      el("span.te-help", {}, el("b", { text: "Drag" }), " a button to move it. Tap one to select it."),
      el("span.te-sel", {}, "Selected: ", el("b", { text: label(selected) }),
        el("button.btn.small", { type: "button", text: "−", "aria-label": "Smaller", onclick: () => resize(-STEP) }),
        el("span.te-pct", { text: pct + "%" }),
        el("button.btn.small", { type: "button", text: "+", "aria-label": "Bigger", onclick: () => resize(STEP) })),
      el("span.te-acts", {},
        el("button.btn.small", { type: "button", text: "DEFAULTS", onclick: () => { work = { layout: {}, scales: {} }; audio.play("click"); apply(); renderBar(); } }),
        el("button.btn.small", { type: "button", text: "CANCEL", onclick: () => close(false) }),
        el("button.btn.small.primary", { type: "button", text: "SAVE", onclick: () => close(true) })),
    );
  }

  function select(k) {
    if (selected === k) return;
    selected = k;
    apply();
    renderBar();
  }

  pad.querySelectorAll("[data-ctl]").forEach((n) => {
    n.addEventListener("contextmenu", (e) => e.preventDefault());
    n.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      const k = n.dataset.ctl;
      select(k);
      const r = n.getBoundingClientRect();
      const offX = e.clientX - (r.left + r.width / 2);
      const offY = e.clientY - (r.top + r.height / 2);
      try { n.setPointerCapture(e.pointerId); } catch (err) { /* older browsers */ }
      n.classList.add("dragging");
      const move = (ev) => {
        if (ev.pointerId !== e.pointerId) return;
        const x = clamp((ev.clientX - offX) / window.innerWidth, 0.03, 0.97);
        const y = clamp((ev.clientY - offY) / window.innerHeight, 0.1, 0.97);
        work.layout[k] = { x: Math.round(x * 1000) / 1000, y: Math.round(y * 1000) / 1000 };
        apply();
      };
      const up = (ev) => {
        if (ev.pointerId !== e.pointerId) return;
        n.classList.remove("dragging");
        n.removeEventListener("pointermove", move);
        n.removeEventListener("pointerup", up);
        n.removeEventListener("pointercancel", up);
      };
      n.addEventListener("pointermove", move);
      n.addEventListener("pointerup", up);
      n.addEventListener("pointercancel", up);
    });
  });

  const onKey = (e) => { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); close(false); } };
  const onResize = () => apply();

  function close(save) {
    if (save) {
      Settings.set({ touchLayout: work.layout, touchScales: work.scales });
      audio.play("equip");
    } else {
      audio.play("click");
    }
    window.removeEventListener("keydown", onKey, true);
    window.removeEventListener("resize", onResize);
    root.remove();
    if (onClose) onClose(save);
  }

  window.addEventListener("keydown", onKey, true);
  window.addEventListener("resize", onResize);
  document.body.append(root);
  apply();
  renderBar();
}
