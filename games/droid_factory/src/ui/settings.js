/* SETTINGS: audio, graphics quality, controls and display. */
import { $, el } from "../utilities/dom.js";
import { Settings, QUALITY, detectQuality } from "../core/settings.js";
import { isFullscreen, toggleFullscreen } from "../core/fullscreen.js";
import { audio } from "../audio/audio.js";
import { confirmBox } from "./ui.js";
import { openTouchEditor } from "./touchEditor.js";

function hasCustomLayout() {
  const s = Settings.get();
  return Object.keys(s.touchLayout || {}).length > 0 || Object.values(s.touchScales || {}).some((v) => Number(v) !== 1);
}

export function createSettings(app) {
  const panel = $("#settings-panel");

  function slider(key, label, hint, min = 0, max = 1, step = 0.01) {
    const s = Settings.get();
    const input = el("input", { type: "range", min: String(min), max: String(max), step: String(step), value: String(s[key]) });
    const val = el("small", { text: fmtVal(key, s[key]) });
    input.addEventListener("input", () => {
      Settings.set({ [key]: Number(input.value) });
      val.textContent = fmtVal(key, Number(input.value));
    });
    input.addEventListener("change", () => audio.play("click"));
    return el("div.set-row", {}, el("label", {}, label, el("small", { text: hint })), val, input);
  }

  function toggle(key, label, hint, after) {
    const s = Settings.get();
    const b = el(`button.toggle${s[key] ? ".on" : ""}`, { "aria-pressed": String(!!s[key]), "aria-label": label });
    b.addEventListener("click", () => {
      const v = !Settings.get()[key];
      Settings.set({ [key]: v });
      b.classList.toggle("on", v);
      b.setAttribute("aria-pressed", String(v));
      audio.play("click");
      if (after) after(v);
    });
    return el("div.set-row", {}, el("label", {}, label, el("small", { text: hint })), b);
  }

  function render() {
    const s = Settings.get();
    const auto = detectQuality();
    panel.replaceChildren(
      el("h2", { text: "SETTINGS" }),
      el("h4", { text: "AUDIO" }),
      slider("master", "Master volume", "Everything"),
      slider("music", "Music", "Menu and battle music (add your own tracks in the audio folder)"),
      slider("sfx", "Sound effects", "Weapons, explosions and interface"),
      toggle("muted", "Mute all", "Silence the game", () => app.updateTopbar()),
      el("h4", { text: "GRAPHICS" }),
      el("div.set-row", {}, el("label", {}, "Quality", el("small", { text: `Recommended for this device: ${QUALITY[auto].label}` })),
        el("div.seg", {}, ...Object.entries(QUALITY).map(([k, q]) => el(`button${s.quality === k ? ".on" : ""}`, {
          text: q.label, onclick: () => { Settings.set({ quality: k }); app.applyQuality(); audio.play("click"); render(); },
        })), el("button", { text: "AUTO", onclick: () => { Settings.set({ quality: auto }); app.applyQuality(); render(); } }))),
      el("p.note", { text: "LOW: no shadows or glow, lower resolution. MEDIUM: shadows. HIGH: glow (bloom) and sharper image. ULTRA: maximum resolution and effects." }),
      el("h4", { text: "CONTROLS" }),
      slider("sensitivity", "Mouse sensitivity", "How fast the camera turns", 0.2, 3, 0.05),
      toggle("invertY", "Invert vertical look", "Push up to look down"),
      toggle("aimAssist", "Aim assist", "Gently snaps to targets near the crosshair"),
      el("h4", { text: "TOUCH CONTROLS" }),
      slider("touchSensitivity", "Touch sensitivity", "Aim stick and screen-drag speed", 0.2, 3, 0.05),
      toggle("touchTrack", "Camera follows target", "With aim assist on, the camera turns toward the enemy while you move, and shots lead a moving target"),
      toggle("autoFire", "Auto fire", "Both weapons fire nonstop. Also switches on and off with the AUTO button in battle"),
      slider("touchSize", "Button size", "All touch buttons and sticks", 0.6, 1.5, 0.05),
      slider("touchOpacity", "Button opacity", "How see-through the touch controls are", 0.25, 1, 0.05),
      el("div.set-row", {}, el("label", {}, "Button layout", el("small", { text: hasCustomLayout() ? "Custom layout" : "Default layout" })),
        el("div.seg", {},
          el("button", { text: "EDIT LAYOUT", onclick: () => { audio.play("click"); openTouchEditor({ onClose: render }); } }),
          el("button", { text: "RESET", onclick: async () => {
            if (!hasCustomLayout()) return;
            if (!(await confirmBox("Reset the touch layout?", "Every button and stick goes back to its default place and size."))) return;
            Settings.set({ touchLayout: {}, touchScales: {} });
            render();
          } }))),
      el("p.note", { text: "Edit layout: drag any button or stick where you want it, tap one and use − / + to resize it, then SAVE." }),
      el("h4", { text: "DISPLAY" }),
      toggle("showDamage", "Damage numbers", "Floating numbers on hits"),
      toggle("cameraShake", "Camera shake", "Explosions and hits shake the view"),
      toggle("autoFullscreen", "Full screen on start", "Switch to full screen when you enter the factory"),
      el("div.set-row", {}, el("label", {}, "Full screen", el("small", { text: isFullscreen() ? "On" : "Off" })), el("button.btn", { text: "TOGGLE", onclick: async () => { await toggleFullscreen(); setTimeout(render, 300); } })),
      el("div", { style: { marginTop: "18px" } }, el("button.btn.small", { text: "RESTORE DEFAULT SETTINGS", onclick: async () => {
        if (!(await confirmBox("Restore defaults?", "Audio, graphics and control settings go back to their defaults."))) return;
        Settings.reset();
        app.applyQuality();
        render();
      } })),
    );
  }

  return {
    enter() { app.factory.setMode("wide"); render(); },
    leave() {},
  };
}

function fmtVal(key, v) {
  if (["sensitivity", "touchSensitivity"].includes(key)) return `${v.toFixed(2)}×`;
  return `${Math.round(v * 100)}%`;
}
