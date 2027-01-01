// The controls on a touch screen: a joystick that appears under the thumb, and the action buttons. Every one can be
// moved and resized (Settings > Controls > Edit touch layout). Places are kept as a share of the screen.
import { clamp } from '../core/utils.js';

const DEFAULTS = { stick: { x: 0.13, y: 0.72 }, touch: { x: 0.90, y: 0.74 }, jump: { x: 0.775, y: 0.84 }, roll: { x: 0.79, y: 0.58 }, run: { x: 0.905, y: 0.43 } };
export const LABELS = { stick: 'Joystick', jump: 'Jump', roll: 'Roll', run: 'Sprint', touch: 'Touch Grass' };
const MIN = 0.6, MAX = 1.8, DEAD = 0.1, TAP = 350, num = (v, a, b, or) => (Number.isFinite(v) ? clamp(v, a, b) : or);

export class TouchControls {
  constructor(input, save, corner) {
    Object.assign(this, { input, save, corner });
    this.root = document.getElementById('touch');
    this.bar = document.getElementById('touch-bar');
    this.els = Object.fromEntries([...this.root.querySelectorAll('[data-ctl]')].map((e) => [e.dataset.ctl, e]));
    this.editing = false;
    this.picked = null;
    this.id = null;
    this.edit = {};
    this.sizes = {};
    this.stick = this.els.stick;
    this.float = this.root.querySelector('.stick-float');
    this.knob = this.float.querySelector('i');
    this._play();
    this._editor();
    const again = () => { this.drop(); this.apply(); };
    window.addEventListener('resize', again);
    document.addEventListener('fullscreenchange', again);
    this.apply();
  }
  get cfg() { const t = (this.save.settings.touch ||= {}); t.size = num(t.size, 0.7, 1.5, 1); t.alpha = num(t.alpha, 0.25, 1, 0.8); if (!t.at || typeof t.at !== 'object') t.at = {}; return t; }
  place(k) { const s = (this.editing && this.edit[k]) || this.cfg.at[k], d = DEFAULTS[k]; return { x: num(s?.x, 0.03, 0.97, d.x), y: num(s?.y, 0.05, 0.97, d.y) }; }
  scale(k) { return (this.editing && this.sizes[k]) || num(this.cfg.at[k]?.k, MIN, MAX, 1); }

  apply() {
    const c = this.cfg, fit = clamp(Math.min(innerWidth, innerHeight) / 390, 0.82, 1.35);
    this.root.style.setProperty('--alpha', this.editing ? 1 : c.alpha);
    for (const k in this.els) {
      const el = this.els[k], size = Math.max(44, Number(el.dataset.size) * fit * c.size * this.scale(k)), p = this._clear(this.place(k), size);
      el.style.setProperty('--size', `${size}px`);
      el.style.left = `${p.x * 100}%`;
      el.style.top = `${p.y * 100}%`;
      el.classList.toggle('picked', this.editing && this.picked === k);
    }
    this.root.classList.toggle('editing', this.editing);
  }
  // Keeps a control on the screen and off the pause, mute and full screen buttons
  _clear({ x, y }, size) {
    const r = size / 2, W = innerWidth, H = innerHeight, px = clamp(x * W, r + 4, W - r - 4), c = this.corner.getBoundingClientRect();
    let py = clamp(y * H, r + 4, H - r - 4);
    if (c.width && px + r > c.left - 8) py = Math.max(py, c.bottom + 8 + r);
    return { x: px / W, y: Math.min(py, H - r - 2) / H };
  }
  show(on) { if (this.root.hidden === !on) return; this.root.hidden = !on; if (on) this.apply(); else this.drop(); }
  drop() { this.id = null; this.input.touch.x = this.input.touch.y = 0; this.float.hidden = true; this.stick.classList.remove('in-use'); for (const k in this.els) { this.els[k].classList.remove('down'); this.input.release(k); } this._sprint(false); }
  // Sprint stays on after a tap, until the next one. Held down, it ends when it is let go.
  _sprint(on) { this.input.sprint = on; this.els.run.classList.toggle('on', on); this.els.run.setAttribute('aria-pressed', on); }

  _play() {
    const I = this.input;
    this.stick.addEventListener('pointerdown', (e) => { if (!this.editing) this._grab(e); });
    // The left part of the screen starts the joystick, the right part turns the camera
    I.surface.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse' && !this.root.hidden && !this.editing && e.clientX < innerWidth * 0.42 && this.id === null) { e.stopImmediatePropagation(); this._grab(e); } }, true);
    window.addEventListener('pointermove', (e) => {
      if (e.pointerId !== this.id) return;
      let dx = e.clientX - this.ox, dy = e.clientY - this.oy;
      const d = Math.hypot(dx, dy), R = this.R;
      if (d > R) { this.ox += dx * (1 - R / d); this.oy += dy * (1 - R / d); dx *= R / d; dy *= R / d; this._base(); } // the ring follows the thumb
      const a = Math.min(1, Math.hypot(dx, dy) / R), k = a < DEAD ? 0 : Math.min(1, (a - DEAD) / (0.95 - DEAD)) / (a * R);
      I.touch.x = dx * k;
      I.touch.y = -dy * k;
      this.float.classList.toggle('run', Math.hypot(I.touch.x, I.touch.y) > 0.93);
      this.knob.style.transform = `translate(${dx}px, ${dy}px)`;
    });
    const end = (e) => { if (e.pointerId !== this.id) return; this.id = null; I.touch.x = I.touch.y = 0; this.float.hidden = true; this.stick.classList.remove('in-use'); };
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
    for (const k in this.els) {
      if (k === 'stick') continue;
      const b = this.els[k];
      if (k === 'run') {
        let since = 0, was = false;
        b.addEventListener('pointerdown', (e) => { if (this.editing) return; e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch (err) { /* older browsers */ } I.usingTouch = true; was = I.sprint; since = e.timeStamp; b.classList.add('down'); this._sprint(true); try { navigator.vibrate?.(8); } catch (err) { /* not allowed */ } });
        for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(t, (e) => { if (!since) return; const tap = t === 'pointerup' && e.timeStamp - since < TAP; since = 0; b.classList.remove('down'); this._sprint(tap && !was && I.sprint); });
        b.addEventListener('contextmenu', (e) => e.preventDefault());
        continue;
      }
      const up = () => { b.classList.remove('down'); I.release(k); };
      b.addEventListener('pointerdown', (e) => { if (this.editing) return; e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch (err) { /* older browsers */ } b.classList.add('down'); I.press(k); try { navigator.vibrate?.(8); } catch (err) { /* not allowed */ } });
      for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(t, up);
      b.addEventListener('contextmenu', (e) => e.preventDefault());
    }
    const block = (e) => { if (e.cancelable && e.target.closest?.('#touch, #view')) e.preventDefault(); }; // the browser's own gestures would cancel the touch
    document.addEventListener('touchstart', block, { passive: false });
    document.addEventListener('touchmove', block, { passive: false });
  }
  _grab(e) {
    this.id = e.pointerId; this.ox = e.clientX; this.oy = e.clientY;
    this.input.usingTouch = true;
    this.R = this.stick.offsetWidth * 0.46 || 60;
    this.float.style.setProperty('--size', `${this.stick.offsetWidth || 130}px`);
    this.float.hidden = false;
    this.stick.classList.add('in-use');
    this._base();
    this.knob.style.transform = 'none';
  }
  _base() { this.float.style.left = `${this.ox}px`; this.float.style.top = `${this.oy}px`; }

  // ---------------------------------------------------------------- Layout editor
  _editor() {
    for (const k in this.els) {
      const el = this.els[k];
      el.addEventListener('pointerdown', (e) => {
        if (!this.editing) return;
        e.preventDefault(); e.stopPropagation();
        this.picked = k;
        this.apply();
        this._bar();
        try { el.setPointerCapture(e.pointerId); } catch (err) { /* older browsers */ }
        const p0 = this.place(k), ox = e.clientX, oy = e.clientY;
        const move = (m) => { this.edit[k] = this._clear({ x: p0.x + (m.clientX - ox) / innerWidth, y: p0.y + (m.clientY - oy) / innerHeight }, el.offsetWidth); this.apply(); };
        const up = () => { el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up); };
        el.addEventListener('pointermove', move); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
      });
    }
    this.bar.addEventListener('click', (e) => {
      const a = e.target.closest('[data-te]')?.dataset.te;
      if (!a || !this.editing) return;
      this.onSound?.();
      if (a === 'minus' || a === 'plus') { if (this.picked) this.sizes[this.picked] = clamp(Math.round((this.scale(this.picked) + (a === 'plus' ? 0.1 : -0.1)) * 10) / 10, MIN, MAX); } else if (a === 'defaults') { for (const k in DEFAULTS) { this.edit[k] = { ...DEFAULTS[k] }; this.sizes[k] = 1; } } else { this.stop(a === 'save'); return; }
      this.apply();
      this._bar();
    });
  }
  start(done) { this.done = done; this.editing = true; this.edit = {}; this.sizes = {}; this.picked = 'touch'; this.input.clear(); this.root.hidden = false; this.bar.hidden = false; this.apply(); this._bar(); }
  stop(save) {
    if (!this.editing) return;
    if (save) { const t = this.cfg.at; for (const k in DEFAULTS) t[k] = { ...this.place(k), k: this.scale(k) }; this.save.write(); }
    this.editing = false; this.picked = null; this.bar.hidden = true; this.root.hidden = true;
    this.apply();
    const d = this.done; this.done = null; d?.(save);
  }
  reset() { this.cfg.at = {}; this.save.write(); this.apply(); }
  _bar() { const k = this.picked; this.bar.innerHTML = `<p>Drag a control to move it. Tap one to change its size.</p><div><span class="te-name">${LABELS[k] || ''}</span><button type="button" class="btn small" data-te="minus" aria-label="Smaller">&minus;</button><b>${Math.round(this.scale(k) * 100)}%</b><button type="button" class="btn small" data-te="plus" aria-label="Bigger">+</button><span class="te-gap"></span><button type="button" class="btn small ghost" data-te="defaults">Defaults</button><button type="button" class="btn small ghost" data-te="cancel">Cancel</button><button type="button" class="btn small go" data-te="save">Save</button></div>`; }
}
