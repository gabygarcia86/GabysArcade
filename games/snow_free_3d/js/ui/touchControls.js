// The controls on a touch screen: a stick that appears under the thumb, and the action buttons. Every one can be
// moved and resized (Settings > Touch > Edit touch layout). Places are kept as a share of the screen, one set
// for landscape and one for upright, so they fit every phone.
import { clamp } from '../core/utils.js';

const LANDSCAPE = { stick: { x: 0.13, y: 0.70 }, jump: { x: 0.915, y: 0.74 }, boost: { x: 0.80, y: 0.86 }, grab: { x: 0.80, y: 0.60 }, spinL: { x: 0.685, y: 0.80 }, spinR: { x: 0.915, y: 0.45 }, back: { x: 0.685, y: 0.56 }, front: { x: 0.80, y: 0.36 } };
const UPRIGHT = { stick: { x: 0.23, y: 0.83 }, jump: { x: 0.82, y: 0.85 }, boost: { x: 0.56, y: 0.92 }, grab: { x: 0.58, y: 0.80 }, spinL: { x: 0.42, y: 0.70 }, spinR: { x: 0.89, y: 0.725 }, back: { x: 0.575, y: 0.69 }, front: { x: 0.735, y: 0.69 } };
export const LABELS = { stick: 'Steering stick', jump: 'Jump', boost: 'Boost', grab: 'Grab', spinL: 'Spin left', spinR: 'Spin right', back: 'Backflip', front: 'Frontflip' };
const MIN = 0.6, MAX = 1.8, DEAD = 0.10, num = (v, a, b, or) => (Number.isFinite(v) ? clamp(v, a, b) : or);

export class TouchControls {
  constructor(input, save, corner) {
    this.input = input; this.save = save; this.corner = corner; this.root = document.getElementById('touch'); this.bar = document.getElementById('touch-bar'); this.els = Object.fromEntries([...this.root.querySelectorAll('[data-ctl]')].map((e) => [e.dataset.ctl, e])); this.editing = false; this.picked = null; this.id = null; this.edit = {}; this.scaleEdit = {};
    this.stick = this.els.stick; this.float = this.root.querySelector('.stick-float'); this.knob = this.float.querySelector('i'); this._play(); this._editor(); const fresh = () => { this.drop(); this.apply(); }; window.addEventListener('resize', fresh); document.addEventListener('fullscreenchange', fresh); this.apply();
  }
  get upright() { return innerHeight > innerWidth; } get key() { return this.upright ? 'upright' : 'landscape'; } get defaults() { return this.upright ? UPRIGHT : LANDSCAPE; }
  get cfg() { const t = (this.save.settings.touch ||= {}); t.size = num(t.size, 0.7, 1.5, 1); t.alpha = num(t.alpha, 0.25, 1, 0.8); for (const k of ['landscape', 'upright']) if (!t[k] || typeof t[k] !== 'object') t[k] = {}; return t; }
  place(k) { const e = this.editing && this.edit[k], s = e || this.cfg[this.key][k], d = this.defaults[k]; return { x: num(s?.x, 0.03, 0.97, d.x), y: num(s?.y, 0.05, 0.97, d.y) }; }
  scale(k) { if (this.editing && this.scaleEdit[k]) return this.scaleEdit[k]; return num(this.cfg[this.key][k]?.k, MIN, MAX, 1); }

  apply() {
    const c = this.cfg; this.root.style.setProperty('--alpha', this.editing ? 1 : c.alpha); const small = Math.min(innerWidth, innerHeight), fit = clamp(small / 390, 0.82, 1.35);
    for (const k in this.els) { const el = this.els[k], base = Number(el.dataset.size) * fit * c.size * this.scale(k), size = Math.max(44, base), p = this._clear(this.place(k), size); el.style.setProperty('--size', `${size}px`); el.style.left = `${p.x * 100}%`; el.style.top = `${p.y * 100}%`; el.classList.toggle('picked', this.editing && this.picked === k); }
    this.root.classList.toggle('editing', this.editing);
  }
  // Keeps a control on the screen and off the pause, mute and full screen buttons.
  _clear({ x, y }, size) { const r = size / 2, W = innerWidth, H = innerHeight, px = clamp(x * W, r + 4, W - r - 4); let py = clamp(y * H, r + 4, H - r - 4); const c = this.corner.getBoundingClientRect(); if (c.width && px + r > c.left - 8) py = Math.max(py, c.bottom + 8 + r); return { x: px / W, y: Math.min(py, H - r - 2) / H }; }
  show(on) { this.root.hidden = !on; if (on) this.apply(); else this.drop(); }
  drop() { this.id = null; this.input.touch.x = this.input.touch.y = 0; this.float.hidden = true; this.stick.classList.remove('in-use'); for (const k in this.els) { this.els[k].classList.remove('down'); this.input.release(k); } }

  _play() {
    const I = this.input, grab = (e) => { this.id = e.pointerId; this.ox = e.clientX; this.oy = e.clientY; I.usingTouch = true; this.R = this.stick.offsetWidth * 0.46 || 60; this.float.style.setProperty('--size', `${this.stick.offsetWidth || 130}px`); this.float.hidden = false; this.stick.classList.add('in-use'); this._base(); this.knob.style.transform = 'none'; };
    this.root.addEventListener('pointerdown', (e) => { if (this.editing || e.target.closest('button') || this.id !== null) return; if (e.clientX > innerWidth * 0.5 && !e.target.closest('.stick')) return; e.preventDefault(); grab(e); });
    window.addEventListener('pointermove', (e) => { if (e.pointerId !== this.id) return; let dx = e.clientX - this.ox, dy = e.clientY - this.oy; const d = Math.hypot(dx, dy), R = this.R; if (d > R) { this.ox += dx * (1 - R / d); this.oy += dy * (1 - R / d); dx *= R / d; dy *= R / d; this._base(); } const f = (v) => { const a = Math.abs(v) / R; return a < DEAD ? 0 : Math.sign(v) * Math.min(1, (a - DEAD) / (0.86 - DEAD)); }; I.touch.x = f(dx); I.touch.y = Math.abs(dy) > Math.abs(dx) * 0.7 ? -f(dy) : 0; this.knob.style.transform = `translate(${dx}px, ${dy}px)`; });
    const end = (e) => { if (e.pointerId !== this.id) return; this.id = null; I.touch.x = I.touch.y = 0; this.float.hidden = true; this.stick.classList.remove('in-use'); }; window.addEventListener('pointerup', end); window.addEventListener('pointercancel', end);
    for (const k in this.els) { if (k === 'stick') continue; const b = this.els[k]; b.addEventListener('pointerdown', (e) => { if (this.editing) return; e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch (err) { /* older browsers */ } b.classList.add('down'); I.press(k); try { navigator.vibrate?.(8); } catch (err) { /* not allowed */ } }); const up = () => { b.classList.remove('down'); I.release(k); }; for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(t, up); b.addEventListener('contextmenu', (e) => e.preventDefault()); }
    const block = (e) => { if (e.cancelable && e.target.closest?.('#touch')) e.preventDefault(); }; document.addEventListener('touchstart', block, { passive: false }); document.addEventListener('touchmove', block, { passive: false }); // the browser's own gestures would cancel the touch
  }
  _base() { this.float.style.left = `${this.ox}px`; this.float.style.top = `${this.oy}px`; }

  // ---------------------------------------------------------------- Layout editor
  _editor() {
    for (const k in this.els) { const el = this.els[k]; el.addEventListener('pointerdown', (e) => { if (!this.editing) return; e.preventDefault(); e.stopPropagation(); this.picked = k; this.apply(); this._bar(); try { el.setPointerCapture(e.pointerId); } catch (err) { /* older browsers */ } const p0 = this.place(k), ox = e.clientX, oy = e.clientY; const move = (m) => { this.edit[k] = this._clear({ x: p0.x + (m.clientX - ox) / innerWidth, y: p0.y + (m.clientY - oy) / innerHeight }, el.offsetWidth); this.apply(); }, up = () => { el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up); }; el.addEventListener('pointermove', move); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); }); }
    this.bar.addEventListener('click', (e) => { const a = e.target.closest('[data-te]')?.dataset.te; if (!a || !this.editing) return; this.onSound?.(); if (a === 'minus' || a === 'plus') { if (this.picked) this.scaleEdit[this.picked] = clamp(Math.round((this.scale(this.picked) + (a === 'plus' ? 0.1 : -0.1)) * 10) / 10, MIN, MAX); } else if (a === 'defaults') { for (const k in this.defaults) { this.edit[k] = { ...this.defaults[k] }; this.scaleEdit[k] = 1; } } else return this.stop(a === 'save'); this.apply(); this._bar(); });
  }
  start(done) { this.done = done; this.editing = true; this.edit = {}; this.scaleEdit = {}; this.picked = 'jump'; this.input.clear(); this.root.hidden = false; this.bar.hidden = false; this.apply(); this._bar(); }
  stop(save) { if (!this.editing) return; if (save) { const t = this.cfg[this.key]; for (const k in this.defaults) t[k] = { ...this.place(k), k: this.scale(k) }; this.save.write(); } this.editing = false; this.picked = null; this.bar.hidden = true; this.root.hidden = true; this.apply(); const d = this.done; this.done = null; d?.(save); }
  reset() { this.cfg.landscape = {}; this.cfg.upright = {}; this.save.write(); this.apply(); }
  _bar() { const k = this.picked; this.bar.innerHTML = `<p>Drag a control to move it. Tap one to change its size.</p><div><span class="te-name">${LABELS[k] || ''}</span><button type="button" class="btn small" data-te="minus" aria-label="Smaller">−</button><b>${Math.round(this.scale(k) * 100)}%</b><button type="button" class="btn small" data-te="plus" aria-label="Bigger">+</button><span class="te-gap"></span><button type="button" class="btn small ghost" data-te="defaults">Defaults</button><button type="button" class="btn small ghost" data-te="cancel">Cancel</button><button type="button" class="btn small gold" data-te="save">Save</button></div>`; }
}
