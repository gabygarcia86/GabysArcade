/* Keyboard, mouse, touch and gamepad, combined into one set of buttons for the game. */
import { settings, storeSettings, DEFAULT_SETTINGS } from "./save.js";

export const ACTIONS = ["left", "right", "up", "down", "jump", "fire", "swap", "pause"];
export const LABELS = { left: "Move left", right: "Move right", up: "Up / open door", down: "Down / Data Slam", jump: "Jump", fire: "Shoot", swap: "Change weapon", pause: "Pause" };
const held = { key: {}, mouse: {}, touch: {}, pad: {} }, hits = {}, prev = {};
export const touchState = held.touch;
let capture = null, onPress = null, playing = () => false;

export function hit(a) { hits[a] = true; }
export function releaseAll() { for (const s of Object.values(held)) for (const k in s) s[k] = false; for (const k in hits) delete hits[k]; for (const k in prev) prev[k] = false; }
const actionOf = (code) => ACTIONS.find((a) => settings.keys[a].includes(code));
const typing = (t) => t?.matches?.("input, textarea, select");

export function initInput({ isPlaying, press }) {
  playing = isPlaying; onPress = press;
  window.addEventListener("keydown", (e) => {
    if (capture) { e.preventDefault(); e.stopPropagation(); const f = capture; capture = null; f(e.code === "Escape" ? null : e.code); return; }
    if (typing(e.target) || e.ctrlKey || e.metaKey || e.altKey) return;
    const a = actionOf(e.code);
    if (!a) { if (!e.repeat) onPress?.(e.code === "Enter" ? "ok" : null, e); return; }
    if (playing()) e.preventDefault();
    if (!e.repeat) { held.key[a] = true; hits[a] = true; onPress?.(a, e); }
  }, true);
  window.addEventListener("keyup", (e) => { const a = actionOf(e.code); if (a) held.key[a] = settings.keys[a].some((c) => c !== e.code && down.has(c)); down.delete(e.code); }, true);
  const down = new Set();
  window.addEventListener("keydown", (e) => down.add(e.code), true);
  window.addEventListener("blur", () => { down.clear(); releaseAll(); });
  // Left button shoots, right button changes weapon. Only on the game picture, and not for fingers
  window.addEventListener("pointerdown", (e) => { if (e.pointerType !== "mouse" || !playing() || e.target.closest?.("button, .panel, #touch")) return; const a = e.button === 2 ? "swap" : e.button === 0 ? "fire" : null; if (a) { held.mouse[a] = true; hits[a] = true; e.preventDefault(); } });
  window.addEventListener("pointerup", (e) => { if (e.pointerType === "mouse") { if (e.button === 0) held.mouse.fire = false; if (e.button === 2) held.mouse.swap = false; } });
  window.addEventListener("contextmenu", (e) => { if (!typing(e.target)) e.preventDefault(); });
}
function pads() {
  const p = held.pad, g = navigator.getGamepads?.() || [];
  let any = null;
  for (const q of g) if (q?.connected && q.buttons.length > 9) { any = q; break; }
  if (!any) { if (p.live) { for (const k in p) p[k] = false; } return; }
  const b = (n) => !!any.buttons[n]?.pressed, now = { left: any.axes[0] < -0.4 || b(14), right: any.axes[0] > 0.4 || b(15), up: any.axes[1] < -0.55 || b(12), down: any.axes[1] > 0.55 || b(13), jump: b(0), fire: b(2) || b(7), swap: b(3) || b(5), pause: b(9) };
  for (const k in now) { if (now[k] && !p[k]) { hits[k] = true; onPress?.(k === "jump" ? "ok" : k, null); } p[k] = now[k]; }
  p.live = true;
}
const on = (a) => held.key[a] || held.mouse[a] || held.touch[a] || held.pad[a] || false;
export function pollPads() { pads(); }
// Called once per game step. A quick tap between two steps still counts
export function sample() {
  const s = { x: (on("right") ? 1 : 0) - (on("left") ? 1 : 0) };
  for (const a of ["up", "down", "jump", "fire", "swap"]) { s[a] = on(a) || !!hits[a]; s[a + "P"] = !!hits[a] || (on(a) && !prev[a]); prev[a] = on(a); hits[a] = false; }
  return s;
}
export const idle = () => ({ x: 0, up: false, upP: false, down: false, downP: false, jump: false, jumpP: false, fire: false, fireP: false, swap: false, swapP: false });

// ---------------------------------------------------------------- Changing keys
export const keyName = (c) => ({ Space: "Space", ArrowLeft: "←", ArrowRight: "→", ArrowUp: "↑", ArrowDown: "↓", Escape: "Esc", ShiftLeft: "L Shift", ShiftRight: "R Shift", ControlLeft: "L Ctrl", ControlRight: "R Ctrl", Enter: "Enter" }[c] || c.replace(/^(Key|Digit)/, "").replace(/^Numpad/, "Num "));
export const keysText = (a) => settings.keys[a].map(keyName).join(" / ");
export const isCapturing = () => !!capture;
export function rebind(action, done) {
  capture = (code) => {
    let note = "";
    if (code) {
      // One key, one action. An action that loses its only key gets this one's old key
      const old = settings.keys[action];
      for (const a of ACTIONS) if (a !== action && settings.keys[a].includes(code)) { const rest = settings.keys[a].filter((c) => c !== code); settings.keys[a] = rest.length ? rest : [old[0]]; if (!rest.length) note = `${LABELS[a]} is now ${keyName(old[0])}.`; }
      settings.keys[action] = [code];
      storeSettings();
    }
    done(note);
  };
}
export const cancelRebind = () => { capture = null; };
export function resetKeys() { settings.keys = structuredClone(DEFAULT_SETTINGS.keys); storeSettings(); }
