/*
 * On-screen controls and their layout editor. Positions are saved as a share of the screen (0 to 1),
 * so a layout survives rotation and other phones. Every control can be dragged and resized.
 */
import { settings, storeSettings } from "./save.js";
import { touchState, hit, stick } from "./input.js";
import { isTouch, onResize, view } from "./view.js";
import { sfx } from "./audio.js";
const CONTROLS = {
  stick: { name: "Joystick", size: 138, land: [0.125, 0.72], port: [0.235, 0.8] },
  jump: { name: "Jump", size: 78, land: [0.925, 0.75], port: [0.87, 0.785] },
  fire: { name: "Shoot", size: 74, land: [0.815, 0.85], port: [0.645, 0.86] },
  dash: { name: "Dash / Slam", size: 60, land: [0.825, 0.585], port: [0.645, 0.745] },
  swap: { name: "Weapon", size: 56, land: [0.93, 0.49], port: [0.875, 0.68] },
};
const MIN = 0.6, MAX = 1.8, BUTTONS = ["jump", "fire", "dash", "swap"], clamp = (v, a, b) => Math.max(a, Math.min(b, v));
let root, bar, edit = null, picked = "jump", onClose = null, shown = false, canDash = false;
const els = {};
export function initTouch() {
  root = document.getElementById("touch"); bar = document.getElementById("touchbar"); for (const id in CONTROLS) els[id] = root.querySelector(`[data-ctl="${id}"]`);
  const st = els.stick, knob = st.querySelector("i"); let finger = null;
  const steer = (e) => { const r = st.getBoundingClientRect(), R = r.width / 2; let x = (e.clientX - r.left - R) / (R * 0.72), y = (e.clientY - r.top - R) / (R * 0.72); const d = Math.hypot(x, y); if (d > 1) { x /= d; y /= d; } knob.style.transform = `translate(${x * R * 0.55}px, ${y * R * 0.55}px)`; const m = Math.min(1, d); if (m < 0.18) stick.x = stick.y = 0; else { const k = Math.min(1, (m - 0.1) / 0.75) / (m || 1); stick.x = x * k * (d > 1 ? 1 : 1); stick.y = y * k; } };
  const rest = () => { finger = null; stick.x = stick.y = 0; knob.style.transform = ""; st.classList.remove("on"); };
  st.addEventListener("pointerdown", (e) => { if (edit) return; e.preventDefault(); finger = e.pointerId; st.classList.add("on"); try { st.setPointerCapture(e.pointerId); } catch { /* older browsers */ } steer(e); });
  st.addEventListener("pointermove", (e) => { if (e.pointerId === finger && !edit) steer(e); });
  for (const t of ["pointerup", "pointercancel", "lostpointercapture"]) st.addEventListener(t, (e) => { if (e.pointerId === finger) rest(); });
  for (const id of BUTTONS) {
    const b = els[id], a = id === "swap" ? "next" : id, off = () => { touchState[a] = false; b.classList.remove("on"); };
    b.addEventListener("pointerdown", (e) => { if (edit) return; e.preventDefault(); touchState[a] = a !== "next"; hit(a); b.classList.add("on"); try { b.setPointerCapture(e.pointerId); } catch { /* older browsers */ } });
    for (const t of ["pointerup", "pointercancel", "lostpointercapture"]) b.addEventListener(t, off);
  }
  // The editor: drag to move, tap to select
  for (const id in els) els[id].addEventListener("pointerdown", (e) => {
    if (!edit) return;
    e.preventDefault(); e.stopPropagation(); pick(id);
    const el = els[id], r = el.getBoundingClientRect(), ox = e.clientX - (r.left + r.width / 2), oy = e.clientY - (r.top + r.height / 2); try { el.setPointerCapture(e.pointerId); } catch { /* older browsers */ }
    const move = (ev) => { edit.layout[id] = { ...at(id), x: clamp((ev.clientX - ox) / innerWidth, 0, 1), y: clamp((ev.clientY - oy) / innerHeight, 0, 1) }; place(); const c = els[id].getBoundingClientRect(); Object.assign(edit.layout[id], { x: (c.left + c.width / 2) / innerWidth, y: (c.top + c.height / 2) / innerHeight }); };
    const up = () => { el.removeEventListener("pointermove", move); el.removeEventListener("pointerup", up); el.removeEventListener("pointercancel", up); };
    el.addEventListener("pointermove", move); el.addEventListener("pointerup", up); el.addEventListener("pointercancel", up);
  });
  bar.addEventListener("click", (e) => {
    const a = e.target.closest("button")?.dataset.a; if (!a || !edit) return;
    if (a === "less" || a === "more") { const c = at(picked); edit.layout[picked] = { x: c.x, y: c.y, k: clamp(Math.round((c.k + (a === "more" ? 0.1 : -0.1)) * 10) / 10, MIN, MAX) }; place(); pick(picked); sfx("ui_move"); }
    if (a === "defaults") { edit.layout = {}; place(); pick(picked); sfx("ui_ok"); }
    if (a === "cancel") finish(false); if (a === "save") finish(true);
  });
  onResize(place); place();
}
// Position and size of a control, with the default for anything missing or damaged
function at(id) { const c = CONTROLS[id], d = view.portrait ? c.port : c.land, l = (edit ? edit.layout : settings.touch.layout)?.[id], ok = l && [l.x, l.y].every((v) => Number.isFinite(v) && v >= 0 && v <= 1); return { x: ok ? l.x : d[0], y: ok ? l.y : d[1], k: clamp(Number.isFinite(l?.k) ? l.k : 1, MIN, MAX) }; }
function place() {
  if (!root) return;
  const w = innerWidth, h = innerHeight, all = clamp(Number(settings.touch.size) || 1, MIN, MAX) * clamp(Math.min(w, h) / 390, 0.84, 1.3); // a bit bigger on tablets
  root.style.setProperty("--alpha", clamp(Number(settings.touch.alpha) || 0.75, 0.2, 1));
  for (const id in CONTROLS) {
    const { x, y, k } = at(id), low = id === "stick" ? 100 : 44, size = Math.round(Math.max(low, Math.min(CONTROLS[id].size * all * k, Math.min(w, h) * 0.62))), r = size / 2;
    let px = clamp(x * w, r + 2, w - r - 2), py = clamp(y * h, r + 2, h - r - 2);
    // Keep clear of the pause, sound and full screen buttons in the top right corner
    const c = document.getElementById("corner")?.getBoundingClientRect(); if (c?.width && px + r > c.left - 4 && py - r < c.bottom + 4) py = Math.min(h - r - 2, c.bottom + 6 + r);
    Object.assign(els[id].style, { width: `${size}px`, height: `${size}px`, left: `${Math.round(px - r)}px`, top: `${Math.round(py - r)}px`, fontSize: `${Math.max(11, Math.round(size * 0.2))}px` });
  }
}
export { place as placeTouch };
export function showTouch(on, dash = canDash) { shown = on; canDash = dash; root.classList.toggle("show", (on && isTouch()) || !!edit); root.classList.toggle("nodash", !dash && !edit); }
function pick(id) { picked = id; for (const k in els) els[k].classList.toggle("picked", !!edit && k === id); bar.querySelector("b").textContent = `${CONTROLS[id].name} ${Math.round(at(id).k * 100)}%`; }
export function editTouch(done) { edit = { layout: structuredClone(settings.touch.layout || {}) }; onClose = done; document.body.classList.add("editing"); bar.hidden = false; showTouch(shown); place(); pick("jump"); }
function finish(keep) {
  if (keep) { settings.touch.layout = edit.layout; storeSettings(); }
  edit = null; document.body.classList.remove("editing"); bar.hidden = true; for (const k in els) els[k].classList.remove("picked");
  place(); showTouch(shown); sfx(keep ? "ui_ok" : "ui_back"); onClose?.();
}
export const isEditing = () => !!edit;
export const cancelEdit = () => finish(false);
export function resetTouch() { settings.touch.layout = {}; settings.touch.size = 1; settings.touch.alpha = 0.75; storeSettings(); place(); }
