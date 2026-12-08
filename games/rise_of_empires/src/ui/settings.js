/* Settings: graphics presets (with the recommended one marked), sound, controls and gameplay. */
import { el } from "../utilities/dom.js";
import { audio } from "../audio/audio.js";
import { Settings, QUALITY, RECOMMENDED_QUALITY } from "../core/settings.js";
import { toggleFullscreen, isFullscreen } from "../core/fullscreen.js";
import { app } from "../app.js";
import { registerScreen, header, confirmBox, toast } from "./ui.js";

function row(label, help, ctl) {
  return el("div.set-row", {}, el("span", {}, label, help ? el("small", { text: help }) : null), el("div.ctl", {}, ctl));
}

function toggle(key, onChange = null) {
  const c = el("input", { type: "checkbox", "aria-label": key });
  c.checked = !!Settings.get()[key];
  c.onchange = () => { audio.play("click"); Settings.set({ [key]: c.checked }); if (onChange) onChange(c.checked); };
  return c;
}

function slider(key, min, max, step, fmt = (v) => `${Math.round(v * 100)}%`, onChange = null) {
  const out = el("span.mute", { style: { minWidth: "3.2em", textAlign: "right" } });
  const r = el("input", { type: "range", min: String(min), max: String(max), step: String(step), "aria-label": key });
  r.value = String(Settings.get()[key]);
  out.textContent = fmt(Number(r.value));
  r.oninput = () => {
    out.textContent = fmt(Number(r.value));
    Settings.set({ [key]: Number(r.value) });
    if (onChange) onChange(Number(r.value));
  };
  r.onchange = () => audio.play("click");
  return el("div.row", { style: { flexWrap: "nowrap", width: "100%" } }, r, out);
}

export function applyGraphics() {
  if (app.renderer) app.renderer.applyQuality();
  if (app.board) app.board.applyQuality();
}

export function applyUiScale() {
  document.documentElement.style.setProperty("--ui-scale", String(Settings.get().uiScale || 1));
}

export function settingsPanel({ inBattle = false } = {}) {
  const q = Settings.get().quality;
  const presets = el("div.seg", {}, ...Object.entries(QUALITY).map(([id, p]) => el(`button${id === q ? ".on" : ""}`, {
    text: p.label + (id === RECOMMENDED_QUALITY ? " ★" : ""),
    title: id === RECOMMENDED_QUALITY ? "Recommended for this device" : "",
    onclick: () => { audio.play("click"); Settings.set({ quality: id }); applyGraphics(); redraw(); },
  })));
  const wrap = el("div");
  const redraw = () => wrap.replaceChildren(settingsPanel({ inBattle }));
  wrap.append(
    el("h4", { text: "Graphics" }),
    row("Quality preset", `★ = recommended for this device (${QUALITY[RECOMMENDED_QUALITY].label})`, presets),
    row("Shadows", "Turn off for better speed on slow devices", toggle("shadows", applyGraphics)),
    row("Particles", "Snow, embers, fireflies and battle sparks", toggle("particles", applyGraphics)),
    row("Glow effects", "Bloom on fire, magic and critical hits", toggle("effects", applyGraphics)),
    row("Camera shake", "Shake on heavy hits", toggle("cameraShake")),
    el("h4", { style: { marginTop: "14px" }, text: "Sound" }),
    row("Mute all", "", toggle("muted")),
    row("Master volume", "", slider("master", 0, 1, 0.05)),
    row("Music", "Add your own music: see audio/README.md", slider("music", 0, 1, 0.05)),
    row("Sound effects", "", slider("sfx", 0, 1, 0.05, undefined, () => audio.play("click"))),
    el("h4", { style: { marginTop: "14px" }, text: "Controls" }),
    row("Camera sensitivity", "Rotate, zoom and pan speed", slider("camSensitivity", 0.4, 2, 0.1, (v) => `${v.toFixed(1)}×`, () => app.board && app.board.applySensitivity())),
    row("Interface size", "", slider("uiScale", 0.8, 1.3, 0.05, (v) => `${Math.round(v * 100)}%`, applyUiScale)),
    row("Confirm moves", "Tap a square twice to move (always on for touch screens)", toggle("confirmMoves")),
    row("Reset camera", "Back to the default battlefield view", el("button.btn.small", { text: "RESET VIEW", onclick: () => { if (app.board) app.board.resetCamera(); toast("Camera reset."); } })),
    el("h4", { style: { marginTop: "14px" }, text: "Gameplay" }),
    row("Square coordinates", "Show A-J / 1-10 around the board", toggle("showCoords", () => app.board && app.board.applyQuality())),
    row("Damage numbers", "", toggle("showDamage")),
    row("Fast computer turns", "Shorter pauses between the computer's actions", toggle("fastAi")),
    el("h4", { style: { marginTop: "14px" }, text: "Display" }),
    row("Full screen on start", "Enter full screen when you tap to begin", toggle("autoFullscreen")),
    row("Full screen", "", el("button.btn.small", { text: isFullscreen() ? "EXIT FULL SCREEN" : "FULL SCREEN", onclick: async (e) => { await toggleFullscreen(); e.target.textContent = isFullscreen() ? "EXIT FULL SCREEN" : "FULL SCREEN"; } })),
    inBattle ? null : el("div.row.end", { style: { marginTop: "14px" } }, el("button.btn.danger.small", {
      text: "RESET ALL SETTINGS",
      onclick: async () => {
        if (!(await confirmBox("Reset settings?", "Every setting goes back to its default. Your progress isn't affected.", { yes: "RESET", danger: true }))) return;
        Settings.reset();
        applyGraphics();
        applyUiScale();
        redraw();
      },
    })));
  return wrap;
}

registerScreen("settings", () => {
  const node = el("div.col", { style: { flex: "1", minHeight: "0" } },
    header("SETTINGS"),
    el("div.panel.scroll", { style: { flex: "1", minHeight: "0", maxWidth: "820px", width: "100%", margin: "0 auto" } }, settingsPanel()));
  return { node };
});
