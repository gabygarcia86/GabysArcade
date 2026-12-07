/* SETTINGS: audio, graphics quality, controls and display. */
import { $, el } from "../utilities/dom.js";
import { Settings, QUALITY, detectQuality } from "../core/settings.js";
import { isFullscreen, toggleFullscreen } from "../core/fullscreen.js";
import { audio } from "../audio/audio.js";
import { confirmBox } from "./ui.js";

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
      slider("touchSensitivity", "Touch sensitivity", "Aim stick and screen-drag speed", 0.2, 3, 0.05),
      toggle("invertY", "Invert vertical look", "Push up to look down"),
      toggle("aimAssist", "Aim assist", "Gently snaps to targets near the crosshair"),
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
