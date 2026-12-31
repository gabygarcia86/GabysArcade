// Where the on-screen buttons sit and how big they are, and the editor that lets the player
// change it. Positions are saved as a share of the screen, so a layout survives turning the
// device and other screen sizes. Buttons the player never moved keep their default place.
const MIN_PX = 44; // The smallest a button gets, so a finger can always hit it.
const EDGE = 4;
const GAP_TRICK = 6;
// Room for the pause, mute and full screen buttons (.corner in main.css).
const CORNER = { right: 172, bottom: 64 };

// [width, height, font size], then the same for screens up to 520 px high.
const TRICK = [[56, 44, 10.5], [50, 44, 9.5]];
const CONTROLS = {
  left: { name: 'Steer left', size: [[92, 92, 38], [78, 78, 38]] },
  right: { name: 'Steer right', size: [[92, 92, 38], [78, 78, 38]] },
  accel: { name: 'Gas', size: [[96, 96, 20], [82, 82, 20]] },
  brake: { name: 'Brake', size: [[70, 70, 13], [60, 60, 13]] },
  boost: { name: 'Boost', size: [[70, 70, 13], [60, 60, 13]] },
  jump: { name: 'Jump', size: [[82, 82, 15], [70, 70, 15]] },
  backflip: { name: 'Backflip', size: TRICK }, frontflip: { name: 'Frontflip', size: TRICK },
  rollLeft: { name: 'Roll left', size: TRICK }, rollRight: { name: 'Roll right', size: TRICK },
  spin: { name: '360 Spin', size: TRICK }, superman: { name: 'Superman', size: TRICK },
  noHander: { name: 'No-Hander', size: TRICK }, oneHander: { name: 'One-Hander', size: TRICK },
};
const IDS = Object.keys(CONTROLS);
const TRICK_IDS = IDS.slice(6);

export const TOUCH_SIZE = { min: 0.7, max: 1.4 }; // the slider for every button
export const TOUCH_FADE_MAX = 0.8;
const SCALE = { min: 0.6, max: 1.8 }; // one button

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const number = (v, fallback) => (typeof v === 'number' && Number.isFinite(v) ? v : fallback);

export class TouchControls {
  constructor(save) {
    this.save = save;
    this.root = document.getElementById('touch');
    this.app = document.getElementById('app');
    this.els = {};
    for (const id of IDS) this.els[id] = this.root.querySelector(`[data-key="${id}"]`);
    this.editing = false;
    this.selected = null;
    this.edit = null; // { layout, scales }: the unsaved copy while editing
    this.onSelect = null;
    this.bar = null;
    this.bindDrag();
  }

  get settings() {
    const s = this.save.settings;
    if (!s.touch || typeof s.touch !== 'object') s.touch = {};
    return s.touch;
  }

  get size() { return clamp(number(this.settings.size, 1), TOUCH_SIZE.min, TOUCH_SIZE.max); }
  get fade() { return clamp(number(this.settings.fade, 0), 0, TOUCH_FADE_MAX); }

  current() {
    const src = this.editing ? this.edit : this.settings;
    return { layout: src.layout || {}, scales: src.scales || {} };
  }

  scale(id) { return clamp(number(this.current().scales[id], 1), SCALE.min, SCALE.max); }

  // The screen, its safe areas (the notch) and the size of each group of buttons.
  measure() {
    const W = this.app.clientWidth, H = this.app.clientHeight;
    const cs = getComputedStyle(this.root); // #touch has the safe areas as its padding.
    const inset = { l: parseFloat(cs.paddingLeft) || 0, r: parseFloat(cs.paddingRight) || 0, t: parseFloat(cs.paddingTop) || 0, b: parseFloat(cs.paddingBottom) || 0 };
    const v = H <= 520 ? 1 : 0;
    const gap = v ? 8 : 10;
    const px = (id, k, i) => Math.max(MIN_PX, CONTROLS[id].size[v][i] * k);
    // The buttons on the right are stacked. On a low screen they only grow until the stack
    // reaches the corner buttons: the trick buttons give way first, then the others.
    const room = H - inset.t - inset.b - CORNER.bottom;
    const stack = (pad, trick) => 16 + px('accel', pad, 1) + gap + px('jump', pad, 1) + GAP_TRICK * 2 + px('spin', trick, 1) * 2;
    const S = this.size;
    let pad = S, trick = S;
    while (stack(pad, trick) > room && trick > Math.min(1, S)) trick -= 0.02;
    while (stack(pad, trick) > room && pad > 0.6) pad -= 0.02;
    const k = (id) => (TRICK_IDS.includes(id) ? trick : id === 'left' || id === 'right' ? S : pad);
    return { W, H, inset, gap, v, k, px };
  }

  // Button centres in pixels, before the player moves anything.
  defaults(m) {
    const { W, H, inset, gap, k, px } = m;
    const w = (id) => px(id, k(id), 0);
    const h = (id) => px(id, k(id), 1);
    const out = {};
    const x0 = inset.l + 14, y0 = H - inset.b - 18;
    out.left = { x: x0 + w('left') / 2, y: y0 - h('left') / 2 };
    out.right = { x: x0 + w('left') + 14 + w('right') / 2, y: y0 - h('right') / 2 };
    const x1 = W - inset.r - 14, y1 = H - inset.b - 16;
    const col2 = Math.max(w('accel'), w('jump')), col1 = Math.max(w('brake'), w('boost'));
    const cx2 = x1 - col2 / 2, cx1 = x1 - col2 - gap - col1 / 2;
    const y2 = y1 - h('accel') - gap;
    out.accel = { x: cx2, y: y1 - h('accel') / 2 };
    out.brake = { x: cx1, y: y1 - h('brake') / 2 };
    out.jump = { x: cx2, y: y2 - h('jump') / 2 };
    out.boost = { x: cx1, y: y2 - h('boost') / 2 };
    const tw = w('spin'), th = h('spin');
    const tx = W - inset.r - 12 - tw * 4 - GAP_TRICK * 3;
    const ty = y2 - h('jump') - GAP_TRICK * 2 - th * 2;
    TRICK_IDS.forEach((id, i) => {
      out[id] = { x: tx + (i % 4) * (tw + GAP_TRICK) + tw / 2, y: ty + Math.floor(i / 4) * (th + GAP_TRICK) + th / 2 };
    });
    return out;
  }

  // Keeps a button on the screen and clear of the pause, mute and full screen buttons.
  keepIn(p, w, h, m) {
    const { W, H, inset } = m;
    const fit = () => {
      p.x = clamp(p.x, inset.l + EDGE + w / 2, W - inset.r - EDGE - w / 2);
      p.y = clamp(p.y, inset.t + EDGE + h / 2, H - inset.b - EDGE - h / 2);
    };
    fit();
    const zoneX = W - inset.r - CORNER.right, zoneY = inset.t + CORNER.bottom;
    const dx = p.x + w / 2 - zoneX, dy = zoneY - (p.y - h / 2);
    if (dx > 0 && dy > 0) {
      if (dx < dy) p.x -= dx; else p.y += dy;
      fit();
    }
    return p;
  }

  apply() {
    const m = this.measure();
    if (!m.W || !m.H) return;
    const base = this.defaults(m);
    const { layout } = this.current();
    this.rects = {};
    for (const id of IDS) {
      const el = this.els[id];
      const zoom = m.k(id) * this.scale(id);
      const w = m.px(id, zoom, 0), h = m.px(id, zoom, 1);
      const s = layout[id];
      const moved = s && Number.isFinite(s.x) && Number.isFinite(s.y);
      const p = this.keepIn(moved ? { x: s.x * m.W, y: s.y * m.H } : base[id], w, h, m);
      this.rects[id] = { x: p.x, y: p.y, w, h };
      el.style.left = `${p.x}px`;
      el.style.top = `${p.y}px`;
      el.style.width = `${w}px`;
      el.style.height = `${h}px`;
      el.style.fontSize = `${(CONTROLS[id].size[m.v][2] * h) / CONTROLS[id].size[m.v][1]}px`;
      el.classList.toggle('selected', this.editing && this.selected === id);
    }
    const opacity = 1 - this.fade;
    this.root.style.opacity = this.editing ? Math.max(0.5, opacity) : opacity;
    this.root.classList.toggle('editing', this.editing);
    this.placeBar(m);
  }

  // ---------------------------------------------------------------- Editor
  startEdit(onSelect) {
    const s = this.settings;
    this.edit = { layout: { ...(s.layout || {}) }, scales: { ...(s.scales || {}) } };
    this.editing = true;
    this.selected = 'accel';
    this.onSelect = onSelect;
  }

  endEdit(save) {
    if (!this.editing) return;
    if (save) {
      Object.assign(this.settings, this.edit);
      this.save.save();
    }
    this.editing = false;
    this.edit = null;
    this.selected = null;
    this.onSelect = null;
    this.bar = null;
    this.apply();
  }

  select(id) {
    this.selected = id;
    this.apply();
    if (this.onSelect) this.onSelect();
  }

  get selectedName() { return this.selected ? CONTROLS[this.selected].name : ''; }

  resizeSelected(step) {
    if (!this.editing || !this.selected) return;
    const next = Math.round((this.scale(this.selected) + step) * 10) / 10;
    this.edit.scales[this.selected] = clamp(next, SCALE.min, SCALE.max);
    this.select(this.selected);
  }

  // The editor's Defaults button. Nothing is saved until Save.
  clearEdit() {
    this.edit = { layout: {}, scales: {} };
    this.select(this.selected);
  }

  // Settings: Restore default layout.
  restore() {
    this.save.settings.touch = { size: 1, fade: 0, layout: {}, scales: {} };
    this.save.save();
    this.apply();
  }

  bindDrag() {
    let drag = null;
    this.root.addEventListener('pointerdown', (e) => {
      const btn = this.editing && !drag && e.target.closest('[data-key]');
      if (!btn) return;
      e.preventDefault();
      const id = btn.dataset.key;
      const r = this.rects[id];
      drag = { id, pointer: e.pointerId, dx: r.x - e.clientX, dy: r.y - e.clientY, x: e.clientX, y: e.clientY, moving: false };
      this.select(id);
    });
    window.addEventListener('pointermove', (e) => {
      if (!drag || e.pointerId !== drag.pointer || !this.editing) return;
      // A tap that wobbles a little only selects.
      if (!drag.moving && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 5) return;
      drag.moving = true;
      if (this.bar) this.bar.classList.add('away');
      const m = this.measure();
      const { w, h } = this.rects[drag.id];
      const p = this.keepIn({ x: e.clientX + drag.dx, y: e.clientY + drag.dy }, w, h, m);
      this.edit.layout[drag.id] = { x: p.x / m.W, y: p.y / m.H };
      this.apply();
    });
    for (const ev of ['pointerup', 'pointercancel']) {
      window.addEventListener(ev, (e) => {
        if (!drag || e.pointerId !== drag.pointer) return;
        drag = null;
        if (this.bar) this.bar.classList.remove('away');
        if (this.editing) this.apply();
      });
    }
  }

  // Puts the editor's bar where it covers the fewest buttons, so every one can be reached.
  placeBar(m) {
    const bar = this.bar;
    if (!bar || bar.classList.contains('away')) return;
    const { W, H, inset } = m;
    const w = bar.offsetWidth, h = bar.offsetHeight;
    const midX = (W - w) / 2, left = inset.l + 12;
    const right = W - inset.r - CORNER.right - w - 6; // beside the corner buttons
    const spots = [
      [Math.max(left, Math.min(midX, right)), inset.t + 10], [left, inset.t + 10], [midX, (H - h) / 2], [left, (H - h) / 2],
      [midX, H - inset.b - 10 - h], [left, H - inset.b - 10 - h], [W - inset.r - 12 - w, H - inset.b - 10 - h],
    ];
    let best = null, least = Infinity;
    for (const [x, y] of spots) {
      let covered = 0;
      for (const r of Object.values(this.rects)) {
        const ox = Math.min(x + w, r.x + r.w / 2) - Math.max(x, r.x - r.w / 2);
        const oy = Math.min(y + h, r.y + r.h / 2) - Math.max(y, r.y - r.h / 2);
        if (ox > 0 && oy > 0) covered += ox * oy;
      }
      if (covered < least) { least = covered; best = [x, y]; }
    }
    bar.style.left = `${best[0]}px`;
    bar.style.top = `${best[1]}px`;
  }
}
