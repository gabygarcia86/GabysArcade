/*
 * Keyboard, mouse, gamepad and touch, all turned into one set of wishes that the game reads every frame:
 * move (x right, y forward), look, jump, fire, dash, swap and pause. Touch controls can be moved and
 * resized (editLayout); places are kept as shares of the screen, so they fit every phone.
 */
import { settings, storeSettings } from "./storage.js";
import { isTouch } from "./gfx.js";
const $ = (id) => document.getElementById(id), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const input = { x: 0, y: 0, lookX: 0, lookY: 0, jump: false, jumpHeld: false, fire: false, fireHeld: false, fireUp: false, dash: false, use: false, swap: 0, enabled: false, locked: false, last: "keys", editing: false };
const keys = new Set(), once = { jump: false, fire: false, fireUp: false, dash: false, use: false, swap: 0 }; let canvas, onPause = () => {}, stick = null, look = null, mouseFire = false, touchFire = 0, touchJump = 0, padPrev = {};
export const HELP = { keys: [["W A S D", "Walk and run"], ["Mouse", "Look around"], ["Space", "Jump. Again in the air: double jump"], ["Left mouse button", "Shoot. Hold for the Pulse Cannon"], ["Q or wheel, 1 to 5", "Change weapon"], ["Shift or right button", "Air Dash (upgrade)"], ["E", "Use the upgrade station"], ["Esc or P", "Pause"]], touch: [["Left stick", "Walk and run"], ["Drag the screen", "Look around"], ["Jump button", "Jump. Again in the air: double jump"], ["Fire button", "Shoot. Drag it to aim"], ["Swap button", "Change weapon"], ["Dash button", "Air Dash (upgrade)"]] };

export function initInput(el, pause) {
  canvas = el; onPause = pause;
  addEventListener("keydown", (e) => {
    if (/^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName) || e.metaKey || e.ctrlKey || e.altKey) return; input.last = "keys";
    if (e.code === "Escape" || e.code === "KeyP") { if (!e.repeat) onPause(e.code); return; } if (!input.enabled) return;
    if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Tab"].includes(e.code)) e.preventDefault(); if (e.repeat) return; keys.add(e.code);
    if (e.code === "Space") once.jump = true; if (e.code === "KeyQ") once.swap = 1; if (e.code === "KeyE" || e.code === "Enter") once.use = true; if (e.code === "ShiftLeft" || e.code === "ShiftRight") once.dash = true; if (e.code === "KeyF" || e.code === "KeyJ") { once.fire = true; mouseFire = true; } if (/^Digit[1-5]$/.test(e.code)) once.swap = -Number(e.code[5]);
  });
  addEventListener("keyup", (e) => { keys.delete(e.code); if ((e.code === "KeyF" || e.code === "KeyJ") && mouseFire) { mouseFire = false; once.fireUp = true; } });
  addEventListener("blur", clear); document.addEventListener("visibilitychange", () => document.hidden && clear());
  // The mouse is caught by the game while playing, so that it can turn forever
  canvas.addEventListener("mousedown", (e) => { if (!input.enabled || isTouch()) return; if (!input.locked && canvas.requestPointerLock) { lock(); } input.last = "keys"; if (e.button === 0) { mouseFire = true; once.fire = true; } if (e.button === 2) once.dash = true; });
  addEventListener("mouseup", (e) => { if (e.button === 0 && mouseFire) { mouseFire = false; once.fireUp = true; } }); canvas.addEventListener("contextmenu", (e) => e.preventDefault());
  addEventListener("mousemove", (e) => { if (!input.enabled || !(input.locked || (e.buttons & 1 && !isTouch()))) return; const mx = clamp(e.movementX || 0, -200, 200), my = clamp(e.movementY || 0, -200, 200); input.lookX += mx * 0.0024 * settings.sens; input.lookY += my * 0.0021 * settings.sens; });
  addEventListener("wheel", (e) => { if (input.enabled && Math.abs(e.deltaY) > 4 && performance.now() - (input.wheel || 0) > 180) { input.wheel = performance.now(); once.swap = e.deltaY > 0 ? 1 : 2; } }, { passive: true });
  document.addEventListener("pointerlockchange", () => { const was = input.locked; input.locked = document.pointerLockElement === canvas; if (was && !input.locked && input.enabled && !input.free) onPause("unlock"); });
  initTouch();
}
export function lock() { if (!isTouch() && canvas?.requestPointerLock) try { canvas.requestPointerLock()?.catch?.(() => {}); } catch { /* asks again on the next click */ } }
export function unlock() { if (document.pointerLockElement) { input.free = true; document.exitPointerLock(); setTimeout(() => { input.free = false; }, 200); } }
export function clear() { keys.clear(); mouseFire = false; touchFire = touchJump = 0; stick = look = null; Object.assign(once, { jump: false, fire: false, fireUp: false, dash: false, use: false, swap: 0 }); input.lookX = input.lookY = 0; knob(0, 0); }
export function enable(on) { input.enabled = on; clear(); $("touch")?.classList.toggle("on", on && isTouch()); }
// Called once at the start of every frame. dt makes keys and sticks independent of the frame rate
export function poll(dt) {
  let x = 0, y = 0; if (input.enabled) { const k = (a, b) => (keys.has(a) || keys.has(b) ? 1 : 0); x = k("KeyD", "ArrowRight") - k("KeyA", "ArrowLeft"); y = k("KeyW", "ArrowUp") - k("KeyS", "ArrowDown"); const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } if (stick) { x = stick.x; y = stick.y; } }
  const p = pad(dt); if (p && input.enabled) { if (Math.hypot(p.x, p.y) > 0.18) { x = p.x; y = p.y; } }
  input.x = x; input.y = y; input.jumpHeld = input.enabled && (keys.has("Space") || touchJump > 0 || !!p?.jump); input.fireHeld = input.enabled && (mouseFire || touchFire > 0 || !!p?.fire);
  for (const k of ["jump", "fire", "fireUp", "dash", "use", "swap"]) { input[k] = input.enabled ? once[k] : k === "swap" ? 0 : false; once[k] = k === "swap" ? 0 : false; }
}
function pad(dt) {
  const g = [...(navigator.getGamepads?.() || [])].find((q) => q?.connected); if (!g) return null; const b = (i) => !!g.buttons[i]?.pressed, now = { a: b(0), x: b(2) || (g.buttons[7]?.value || 0) > 0.4, y: b(3) || b(5), dash: b(1) || b(4), up: b(12), start: b(9) };
  if (Object.values(now).some(Boolean)) input.last = "pad"; const press = (k) => now[k] && !padPrev[k]; if (press("start")) onPause("pad"); if (input.enabled) { if (press("a")) once.jump = true; if (press("x")) once.fire = true; if (!now.x && padPrev.x) once.fireUp = true; if (press("y")) once.swap = 1; if (press("up")) once.use = true; if (press("dash")) once.dash = true; const dz = (v) => (Math.abs(v) < 0.16 ? 0 : v); input.lookX += dz(g.axes[2] || 0) * dt * 3 * settings.sens; input.lookY += dz(g.axes[3] || 0) * dt * 2 * settings.sens; }
  input.padNew = press("a"); padPrev = now; return { x: g.axes[0] || 0, y: -(g.axes[1] || 0), jump: now.a, fire: now.x };
}

// ---------------------------------------------------------------- Touch
// Where each control stands (share of the screen) and its size in CSS pixels
export const CONTROLS = { stick: { x: 0.13, y: 0.72, size: 128, name: "Joystick" }, jump: { x: 0.91, y: 0.74, size: 82, name: "Jump" }, fire: { x: 0.79, y: 0.83, size: 74, name: "Fire" }, swap: { x: 0.92, y: 0.46, size: 54, name: "Change weapon" }, dash: { x: 0.8, y: 0.57, size: 58, name: "Dash" } };
const TOP = 74; // keeps the pause, mute and full screen buttons free
export function layoutOf(id, from = settings.layout) { const d = CONTROLS[id], l = from?.[id] || {}, ok = (v, a, b, z) => (Number.isFinite(v) ? clamp(v, a, b) : z); return { x: ok(l.x, 0, 1, d.x), y: ok(l.y, 0, 1, d.y), s: ok(l.s, 0.6, 1.8, 1) }; }
export function placeControls(from = settings.layout) {
  const box = $("touch"); if (!box) return; const W = innerWidth, H = innerHeight, k = clamp(Math.min(W, H) / 390, 0.85, 1.35); box.style.setProperty("--alpha", settings.btnAlpha);
  for (const id in CONTROLS) { const el = $(`t-${id}`), l = layoutOf(id, from), size = Math.max(id === "stick" ? 88 : 46, Math.round(CONTROLS[id].size * k * l.s * settings.btnSize)), r = size / 2; let x = clamp(l.x * W, r + 4, W - r - 4), y = clamp(l.y * H, r + 4, H - r - 4); if (x + r > W - 190 && y - r < TOP) y = Math.min(H - r, TOP + r); el.style.width = el.style.height = `${size}px`; el.style.left = `${Math.round(x - r)}px`; el.style.top = `${Math.round(y - r)}px`; }
}
export const tapUse = () => { once.use = true; }; // the button next to the upgrade station
export const showDash = (on) => $("t-dash")?.classList.toggle("off", !on);
function knob(x, y) { const k = $("knob"); if (k) k.style.transform = `translate(calc(-50% + ${x * 34}%), calc(-50% + ${y * 34}%))`; }
function initTouch() {
  const box = $("touch"), touches = new Map(); placeControls(); addEventListener("resize", () => placeControls(edit?.draft));
  const down = (e) => {
    if (input.editing || !input.enabled || e.pointerType === "mouse") return; const id = e.target.closest?.("[data-touch]")?.dataset.touch; e.preventDefault(); input.last = "touch"; const t = { id: id || "look", x: e.clientX, y: e.clientY }; touches.set(e.pointerId, t);
    if (id === "stick") moveStick(e); else if (id === "jump") { once.jump = true; touchJump++; press(id, 1); } else if (id === "fire") { once.fire = true; touchFire++; press(id, 1); } else if (id === "swap") { once.swap = 1; press(id, 1); } else if (id === "dash") { once.dash = true; press(id, 1); }
  };
  const press = (id, on) => $(`t-${id}`)?.classList.toggle("down", !!on);
  const moveStick = (e) => { const r = $("t-stick").getBoundingClientRect(); let x = (e.clientX - r.left - r.width / 2) / (r.width * 0.36), y = (e.clientY - r.top - r.height / 2) / (r.height * 0.36); const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } knob(x, y); const d = Math.min(1, l), m = d < 0.16 ? 0 : 1; stick = { x: x * m, y: -y * m }; };
  const move = (e) => { const t = touches.get(e.pointerId); if (!t) return; if (t.id === "stick") return moveStick(e); if (t.id === "look" || t.id === "fire" || t.id === "jump") { const dx = e.clientX - t.x, dy = e.clientY - t.y; t.x = e.clientX; t.y = e.clientY; const k = 0.0062 * settings.sens * (720 / Math.max(480, Math.min(innerWidth, 1100))); input.lookX += dx * k; input.lookY += dy * k * 0.8; } };
  const up = (e) => { const t = touches.get(e.pointerId); if (!t) return; touches.delete(e.pointerId); if (t.id === "stick") { stick = null; knob(0, 0); } if (t.id === "jump") touchJump = Math.max(0, touchJump - 1); if (t.id === "fire") { touchFire = Math.max(0, touchFire - 1); once.fireUp = true; } if (t.id !== "look") press(t.id, 0); };
  for (const el of [box, canvas]) { el.addEventListener("pointerdown", down); el.addEventListener("contextmenu", (e) => e.preventDefault()); } addEventListener("pointermove", move); addEventListener("pointerup", up); addEventListener("pointercancel", up);
  // iOS would otherwise zoom or scroll
  for (const type of ["touchstart", "touchmove"]) document.addEventListener(type, (e) => { if ((input.enabled || input.editing) && e.target.closest?.("#touch, canvas") && e.cancelable && !e.target.closest(".editbar")) e.preventDefault(); }, { passive: false }); document.addEventListener("gesturestart", (e) => e.preventDefault());
}
// ---------------------------------------------------------------- Layout editor: drag to move, tap to select, - and + to resize
let edit = null;
export function editLayout(done) {
  const box = $("touch"), bar = $("editbar"); if (edit) return; edit = { draft: JSON.parse(JSON.stringify(settings.layout || {})), sel: "jump" }; input.editing = true; box.classList.add("on", "edit"); $("t-dash").classList.remove("off"); bar.hidden = false; placeControls(edit.draft);
  const show = () => { for (const id in CONTROLS) $(`t-${id}`).classList.toggle("sel", id === edit.sel); $("edit-name").textContent = `${CONTROLS[edit.sel].name} ${Math.round(layoutOf(edit.sel, edit.draft).s * 100)}%`; }, set = (id, o) => { edit.draft[id] = { ...layoutOf(id, edit.draft), ...o }; placeControls(edit.draft); show(); }; let drag = null;
  const down = (e) => { const el = e.target.closest("[data-touch]"); if (!el) return; e.preventDefault(); edit.sel = el.dataset.touch; const r = el.getBoundingClientRect(); drag = { p: e.pointerId, dx: e.clientX - r.left - r.width / 2, dy: e.clientY - r.top - r.height / 2 }; show(); }, move = (e) => { if (drag?.p === e.pointerId) set(edit.sel, { x: clamp((e.clientX - drag.dx) / innerWidth, 0, 1), y: clamp((e.clientY - drag.dy) / innerHeight, 0, 1) }); }, up = () => { drag = null; };
  const click = (e) => { const a = e.target.closest("[data-edit]")?.dataset.edit; if (!a) return; if (a === "minus" || a === "plus") set(edit.sel, { s: clamp(Math.round((layoutOf(edit.sel, edit.draft).s + (a === "plus" ? 0.1 : -0.1)) * 10) / 10, 0.6, 1.8) }); if (a === "defaults") { edit.draft = {}; placeControls(edit.draft); show(); } if (a === "save") close(true); if (a === "cancel") close(false); };
  const close = (keep) => { if (keep) { settings.layout = edit.draft; storeSettings(); } edit = null; input.editing = false; box.classList.remove("on", "edit"); bar.hidden = true; box.removeEventListener("pointerdown", down); removeEventListener("pointermove", move); removeEventListener("pointerup", up); bar.removeEventListener("click", click); placeControls(); for (const id in CONTROLS) $(`t-${id}`).classList.remove("sel"); done?.(keep); };
  editLayout.close = close; box.addEventListener("pointerdown", down); addEventListener("pointermove", move); addEventListener("pointerup", up); bar.addEventListener("click", click); show();
}
