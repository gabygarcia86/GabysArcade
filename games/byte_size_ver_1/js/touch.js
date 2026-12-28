/*
 * On-screen controls and their layout editor. Positions are saved as a share of the screen (0 to 1),
 * so a layout survives rotation and other phones. Every control can be dragged and resized.
 */
import { settings, storeSettings } from "./save.js";
import { touchState, hit } from "./input.js";
import { isTouch, onResize, view } from "./view.js";
import { sfx } from "./audio.js";

const CONTROLS = {
  pad: { name: "Direction pad", size: 144, land: [0.115, 0.74], port: [0.235, 0.83] },
  jump: { name: "Jump", size: 72, land: [0.925, 0.79], port: [0.87, 0.83] },
  fire: { name: "Shoot", size: 72, land: [0.825, 0.86], port: [0.65, 0.89] },
  swap: { name: "Change weapon", size: 56, land: [0.925, 0.53], port: [0.87, 0.71] },
};
const MIN = 0.6, MAX = 1.8;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
let root, bar, edit = null, picked = "jump", onClose = null, shown = false;
const els = {};

export function initTouch() {
  root = document.getElementById("touch"); bar = document.getElementById("touchbar");
  for (const id in CONTROLS) els[id] = root.querySelector(`[data-ctl="${id}"]`);
  // Direction pad: the finger may slide from one side to another
  const pad = els.pad;
  let finger = null;
  const steer = (e) => {
    const r = pad.getBoundingClientRect(), dx = (e.clientX - r.left - r.width / 2) / (r.width / 2), dy = (e.clientY - r.top - r.height / 2) / (r.height / 2);
    const now = { left: dx < -0.2 && Math.abs(dx) > Math.abs(dy) * 0.5, right: dx > 0.2 && Math.abs(dx) > Math.abs(dy) * 0.5, up: dy < -0.42 && Math.abs(dy) > Math.abs(dx) * 0.75, down: dy > 0.42 && Math.abs(dy) > Math.abs(dx) * 0.75 };
    for (const k in now) { if (now[k] && !touchState[k]) hit(k); touchState[k] = now[k]; pad.classList.toggle(k, now[k]); }
  };
  const let_go = () => { finger = null; for (const k of ["left", "right", "up", "down"]) { touchState[k] = false; pad.classList.remove(k); } };
  pad.addEventListener("pointerdown", (e) => { if (edit) return; e.preventDefault(); finger = e.pointerId; try { pad.setPointerCapture(e.pointerId); } catch { /* older browsers */ } steer(e); });
  pad.addEventListener("pointermove", (e) => { if (e.pointerId === finger && !edit) steer(e); });
  for (const t of ["pointerup", "pointercancel", "lostpointercapture"]) pad.addEventListener(t, (e) => { if (e.pointerId === finger) let_go(); });
  for (const id of ["jump", "fire", "swap"]) {
    const b = els[id], off = () => { touchState[id] = false; b.classList.remove("on"); };
    b.addEventListener("pointerdown", (e) => { if (edit) return; e.preventDefault(); touchState[id] = true; hit(id); b.classList.add("on"); try { b.setPointerCapture(e.pointerId); } catch { /* older browsers */ } });
    for (const t of ["pointerup", "pointercancel", "lostpointercapture"]) b.addEventListener(t, off);
  }
  // The editor: drag to move, tap to select
  for (const id in els) els[id].addEventListener("pointerdown", (e) => {
    if (!edit) return;
    e.preventDefault(); e.stopPropagation();
    pick(id);
    const el = els[id], r = el.getBoundingClientRect(), ox = e.clientX - (r.left + r.width / 2), oy = e.clientY - (r.top + r.height / 2);
    try { el.setPointerCapture(e.pointerId); } catch { /* older browsers */ }
    const move = (ev) => { edit.layout[id] = { ...at(id), x: (ev.clientX - ox) / innerWidth, y: (ev.clientY - oy) / innerHeight }; place(); const c = els[id].getBoundingClientRect(); Object.assign(edit.layout[id], { x: (c.left + c.width / 2) / innerWidth, y: (c.top + c.height / 2) / innerHeight }); };
    const up = () => { el.removeEventListener("pointermove", move); el.removeEventListener("pointerup", up); el.removeEventListener("pointercancel", up); };
    el.addEventListener("pointermove", move); el.addEventListener("pointerup", up); el.addEventListener("pointercancel", up);
  });
  bar.addEventListener("click", (e) => {
    const a = e.target.closest("button")?.dataset.a;
    if (!a || !edit) return;
    if (a === "less" || a === "more") { const c = at(picked); edit.layout[picked] = { ...c, k: clamp(Math.round((c.k + (a === "more" ? 0.1 : -0.1)) * 10) / 10, MIN, MAX) }; place(); pick(picked); sfx("ui_move"); }
    if (a === "defaults") { edit.layout = {}; place(); pick(picked); sfx("ui_ok"); }
    if (a === "cancel") finish(false);
    if (a === "save") finish(true);
  });
  onResize(place);
  place();
}
// Position and size of a control, with the default for anything missing or damaged
function at(id) {
  const c = CONTROLS[id], d = view.portrait ? c.port : c.land, l = (edit ? edit.layout : settings.touch.layout)?.[id], ok = l && [l.x, l.y].every((v) => Number.isFinite(v) && v >= 0 && v <= 1);
  return { x: ok ? l.x : d[0], y: ok ? l.y : d[1], k: clamp(Number.isFinite(l?.k) ? l.k : 1, MIN, MAX), set: !!ok };
}
function place() {
  if (!root) return;
  const w = innerWidth, h = innerHeight, all = clamp(Number(settings.touch.size) || 1, MIN, MAX) * clamp(Math.min(w, h) / 390, 0.84, 1.3); // a bit bigger on tablets
  root.style.setProperty("--alpha", clamp(Number(settings.touch.alpha) || 0.75, 0.2, 1));
  for (const id in CONTROLS) {
    const { x, y, k } = at(id), low = id === "pad" ? 100 : 44, size = Math.round(Math.max(low, Math.min(CONTROLS[id].size * all * k, Math.min(w, h) * 0.62))), r = size / 2;
    let px = clamp(x * w, r + 2, w - r - 2), py = clamp(y * h, r + 2, h - r - 2);
    // Keep clear of the pause, sound and full screen buttons in the top right corner
    const c = document.getElementById("corner")?.getBoundingClientRect();
    if (c?.width && px + r > c.left - 4 && py - r < c.bottom + 4) py = Math.min(h - r - 2, c.bottom + 6 + r);
    Object.assign(els[id].style, { width: `${size}px`, height: `${size}px`, left: `${Math.round(px - r)}px`, top: `${Math.round(py - r)}px` });
  }
}
export { place as placeTouch };
export function showTouch(on) { shown = on; root.classList.toggle("show", (on && isTouch()) || !!edit); }
function pick(id) { picked = id; for (const k in els) els[k].classList.toggle("picked", !!edit && k === id); const c = at(id); bar.querySelector("b").textContent = `${CONTROLS[id].name} ${Math.round(c.k * 100)}%`; }
export function editTouch(done) {
  edit = { layout: structuredClone(settings.touch.layout || {}) };
  onClose = done;
  document.body.classList.add("editing");
  bar.hidden = false;
  showTouch(shown); pick("jump"); place();
}
function finish(keep) {
  if (keep) { settings.touch.layout = edit.layout; storeSettings(); }
  edit = null;
  document.body.classList.remove("editing");
  bar.hidden = true;
  for (const k in els) els[k].classList.remove("picked");
  place(); showTouch(shown);
  sfx(keep ? "ui_ok" : "ui_back");
  onClose?.();
}
export const isEditing = () => !!edit;
export const cancelEdit = () => finish(false);
export function resetTouch() { settings.touch.layout = {}; settings.touch.size = 1; settings.touch.alpha = 0.75; storeSettings(); place(); }
