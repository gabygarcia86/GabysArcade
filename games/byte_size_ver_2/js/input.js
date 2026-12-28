/* Keyboard, mouse, touch and gamepad, combined into one set of buttons for the game. */
import { settings, storeSettings, DEFAULT_SETTINGS } from "./save.js";
export const ACTIONS = ["up", "left", "down", "right", "jump", "fire", "dash", "prev", "next", "act", "pause"];
export const LABELS = { up: "Move up", left: "Move left", down: "Move down", right: "Move right", jump: "Jump", fire: "Shoot", dash: "Dash / Slam", prev: "Previous weapon", next: "Next weapon", act: "Interact / OK", pause: "Pause" };
const held = { key: {}, mouse: {}, touch: {}, pad: {} }, hits = {}, prev = {}, down = new Set();
export const stick = { x: 0, y: 0 }, mouse = { x: 0, y: 0, t: -1e9, over: false }; // the touch joystick, and the mouse in CSS pixels
const padStick = { x: 0, y: 0 };
export const touchState = held.touch;
let capture = null, onPress = null, playing = () => false, picked = null;
export const hit = (a) => { hits[a] = true; };
export function releaseAll() { for (const s of Object.values(held)) for (const k in s) s[k] = false; for (const k in hits) delete hits[k]; for (const k in prev) prev[k] = false; stick.x = stick.y = 0; picked = null; }
const actionOf = (code) => ACTIONS.find((a) => settings.keys[a].includes(code));
const typing = (t) => t?.matches?.("input, textarea, select");
export function initInput({ isPlaying, press }) {
  playing = isPlaying; onPress = press;
  window.addEventListener("keydown", (e) => {
    if (capture) { e.preventDefault(); e.stopPropagation(); const f = capture; capture = null; f(e.code === "Escape" ? null : e.code); return; }
    if (typing(e.target) || e.ctrlKey || e.metaKey || e.altKey) return;
    down.add(e.code); const a = actionOf(e.code), n = /^(Digit|Numpad)([1-5])$/.exec(e.code);
    if (n && !a) { if (playing()) picked = +n[2] - 1; return; }
    if (!a) { if (!e.repeat) onPress?.(null, e); return; }
    if (playing()) e.preventDefault();
    if (!e.repeat) { held.key[a] = true; hits[a] = true; onPress?.(a, e); }
  }, true);
  window.addEventListener("keyup", (e) => { down.delete(e.code); const a = actionOf(e.code); if (a) held.key[a] = settings.keys[a].some((c) => down.has(c)); }, true);
  window.addEventListener("blur", () => { down.clear(); releaseAll(); });
  // The mouse aims and shoots; the right button and the wheel change weapon. Not for fingers
  const onGame = (e) => e.pointerType === "mouse" && playing() && !e.target.closest?.("button, .panel, #touch");
  window.addEventListener("pointermove", (e) => { if (e.pointerType !== "mouse") return; mouse.x = e.clientX; mouse.y = e.clientY; mouse.t = performance.now(); });
  window.addEventListener("pointerdown", (e) => { if (!onGame(e)) return; mouse.x = e.clientX; mouse.y = e.clientY; if (e.button === 0) { held.mouse.fire = true; hits.fire = true; } if (e.button === 2) hits.next = true; e.preventDefault(); });
  window.addEventListener("pointerup", (e) => { if (e.pointerType === "mouse" && e.button === 0) held.mouse.fire = false; });
  let wheel = 0; window.addEventListener("wheel", (e) => { if (!playing() || performance.now() - wheel < 120) return; wheel = performance.now(); hits[e.deltaY > 0 ? "next" : "prev"] = true; }, { passive: true });
  window.addEventListener("contextmenu", (e) => { if (!typing(e.target)) e.preventDefault(); });
}
export function pollPads() {
  const p = held.pad; let g = null; for (const q of navigator.getGamepads?.() || []) if (q?.connected && q.buttons.length > 9) { g = q; break; }
  if (!g) { if (p.live) { for (const k in p) p[k] = false; padStick.x = padStick.y = 0; } return; }
  const b = (n) => !!g.buttons[n]?.pressed, X = g.axes[0] || 0, Y = g.axes[1] || 0, m = Math.hypot(X, Y); padStick.x = m > 0.22 ? X : b(15) - b(14); padStick.y = m > 0.22 ? Y : b(13) - b(12);
  const now = { left: X < -0.5 || b(14), right: X > 0.5 || b(15), up: Y < -0.5 || b(12), down: Y > 0.5 || b(13), jump: b(0), dash: b(1), fire: b(2) || b(7), prev: b(4), next: b(3) || b(5), pause: b(9), act: false };
  for (const k in now) { if (now[k] && !p[k]) { hits[k] = true; onPress?.(k === "jump" ? "act" : k === "dash" ? "back" : k, null); } p[k] = now[k]; } p.live = true;
}
const on = (a) => held.key[a] || held.mouse[a] || held.touch[a] || held.pad[a] || false;
// Called once per game step. A quick tap between two steps still counts. aimAt(x, y) turns the mouse into a direction
export function sample(aimAt) {
  let x = (held.key.right ? 1 : 0) - (held.key.left ? 1 : 0), y = (held.key.down ? 1 : 0) - (held.key.up ? 1 : 0); const k = Math.hypot(x, y); if (k > 1) { x /= k; y /= k; }
  if (!k) { x = stick.x || padStick.x; y = stick.y || padStick.y; }
  if (settings.move === "grid" && k) { const a = Math.SQRT1_2; [x, y] = [(x - y) * a, (x + y) * a]; }
  const s = { mx: x, my: y, swap: (hits.next ? 1 : 0) - (hits.prev ? 1 : 0), pick: picked, aim: null }; picked = null;
  for (const a of ["jump", "fire", "dash", "act"]) { s[a] = !!on(a) || !!hits[a]; s[`${a}P`] = !!hits[a] || (!!on(a) && !prev[a]); prev[a] = !!on(a); hits[a] = false; }
  hits.next = hits.prev = false; if (aimAt && s.fire && held.mouse.fire) s.aim = aimAt(mouse.x, mouse.y); return s;
}
// ---------------------------------------------------------------- Changing keys
export const keyName = (c) => ({ Space: "Space", ArrowLeft: "\u2190", ArrowRight: "\u2192", ArrowUp: "\u2191", ArrowDown: "\u2193", Escape: "Esc", ShiftLeft: "L Shift", ShiftRight: "R Shift", ControlLeft: "L Ctrl", ControlRight: "R Ctrl", Enter: "Enter" }[c] || c.replace(/^(Key|Digit)/, "").replace(/^Numpad/, "Num "));
export const keysText = (a) => settings.keys[a].map(keyName).join(" / ");
export const isCapturing = () => !!capture;
export function rebind(action, done) {
  capture = (code) => {
    let note = "";
    if (code) { // One key, one action. An action that loses its only key gets this one's old key
      const old = settings.keys[action];
      for (const a of ACTIONS) if (a !== action && settings.keys[a].includes(code)) { const rest = settings.keys[a].filter((c) => c !== code); settings.keys[a] = rest.length ? rest : [old[0]]; if (!rest.length) note = `${LABELS[a]} is now ${keyName(old[0])}.`; }
      settings.keys[action] = [code]; storeSettings();
    }
    done(note);
  };
}
export const cancelRebind = () => { capture = null; };
export function resetKeys() { settings.keys = structuredClone(DEFAULT_SETTINGS.keys); storeSettings(); }
