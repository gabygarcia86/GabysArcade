// The player's points, robot, best scores and settings, kept in this browser. Everything about progress is one plain
// object (`data`), so it could later be copied to an account as it is. A broken or blocked store never stops the
// game, and a save that can't be read is set aside, not thrown away.
import { DURATIONS, guessQuality, NEEDS_POST, PRESET_ORDER, PRESETS, SWITCHES } from '../config.js';
import { DEFAULT_LOOK, itemOf, SLOTS } from '../player/RobotCustomization.js';
import { clamp } from './utils.js';

const KEY = 'touchGrass.save', LAST = 'touchGrass.save.last', BROKEN = 'touchGrass.save.broken';
export const SAVE_VERSION = 1;

const fresh = () => ({
  version: SAVE_VERSION,
  points: 0, // what the player can spend
  earned: 0, // everything ever earned
  name: '',
  best: Object.fromEntries(DURATIONS.map((m) => [m, 0])), // best score for each number of minutes
  totals: { runs: 0, zenSeconds: 0, distance: 0, rolls: 0, touches: 0, golden: 0 },
  robot: { look: { ...DEFAULT_LOOK }, owned: [] },
  seen: {}, // hints that were shown
  settings: { quality: 'auto', auto: '', gfx: {}, master: 0.9, music: 0.6, sfx: 0.8, env: 0.8, muted: false, sensitivity: 1, invert: false, capture: true, follow: true, distance: true, flashes: true, fps: false, touch: {} },
});
const num = (v, lo, hi, or) => (Number.isFinite(v) ? clamp(v, lo, hi) : or);
const whole = (v) => Math.floor(num(v, 0, 1e12, 0));

// Changes an older save into today's shape, one version at a time. Nothing to do yet.
const UPGRADES = {};

// Takes over everything that makes sense from an older or damaged save, and defaults for the rest.
export function repair(raw) {
  const d = fresh();
  if (!raw || typeof raw !== 'object') return d;
  for (let v = raw.version || 1; v < SAVE_VERSION; v++) UPGRADES[v]?.(raw);
  d.points = whole(raw.points);
  d.earned = Math.max(d.points, whole(raw.earned));
  d.name = typeof raw.name === 'string' ? raw.name.slice(0, 16) : '';
  for (const m of DURATIONS) d.best[m] = whole(raw.best?.[m]);
  for (const k in d.totals) d.totals[k] = num(raw.totals?.[k], 0, 1e12, 0);
  if (Array.isArray(raw.robot?.owned)) d.robot.owned = [...new Set(raw.robot.owned.filter((o) => typeof o === 'string' && itemOf(...o.split(':'))))];
  for (const slot in SLOTS) { const id = raw.robot?.look?.[slot], item = itemOf(slot, id); if (item && (item.price === 0 || d.robot.owned.includes(`${slot}:${id}`))) d.robot.look[slot] = id; }
  if (raw.seen && typeof raw.seen === 'object') for (const k of Object.keys(raw.seen).slice(0, 40)) if (raw.seen[k] === true) d.seen[k] = true;
  const s = raw.settings, t = d.settings;
  if (s && typeof s === 'object') {
    if (s.quality === 'auto' || PRESET_ORDER.includes(s.quality)) t.quality = s.quality;
    if (PRESET_ORDER.includes(s.auto)) t.auto = s.auto;
    for (const k of ['master', 'music', 'sfx', 'env']) t[k] = num(s[k], 0, 1, t[k]);
    t.sensitivity = num(s.sensitivity, 0.3, 2.5, 1);
    for (const k of ['muted', 'invert', 'capture', 'follow', 'distance', 'flashes', 'fps']) if (typeof s[k] === 'boolean') t[k] = s[k];
    if (s.gfx && typeof s.gfx === 'object') for (const [k, , options] of SWITCHES) if (options === 'bool' ? typeof s.gfx[k] === 'boolean' : options.some((o) => o[0] === s.gfx[k])) t.gfx[k] = s.gfx[k];
    if (s.touch && typeof s.touch === 'object') t.touch = s.touch; // TouchControls.js checks every value
  }
  return d;
}

export class SaveManager {
  constructor(store) {
    try { this.store = store || globalThis.localStorage; } catch (e) { this.store = null; } // blocked in this browser
    this.blocked = false;
    this.data = repair(this._read(KEY) || this._read(LAST));
    this.json = JSON.stringify(this.data);
  }
  _read(key) {
    let text = null;
    try { text = this.store?.getItem(key); return text ? JSON.parse(text) : null; } catch (error) {
      console.warn('A save could not be read.', error);
      try { if (text) this.store.setItem(BROKEN, text); } catch (e) { /* nothing more to do */ }
      return null;
    }
  }
  get settings() { return this.data.settings; }
  write() {
    try {
      const next = JSON.stringify(this.data);
      this.store.setItem(LAST, this.json); // the one before, in case the browser is closed in the middle of writing
      this.store.setItem(KEY, next);
      this.json = next;
      this.blocked = false;
    } catch (error) {
      if (!this.blocked) console.warn('Progress cannot be saved in this browser.', error);
      this.blocked = true;
    }
    return !this.blocked;
  }
  // ---- graphics: the preset in use, and all its values with the player's own changes on top
  get preset() { const s = this.settings; return s.quality === 'auto' ? s.auto || guessQuality() : s.quality; }
  get gfx() {
    const g = { ...PRESETS[this.preset], ...this.settings.gfx };
    if (!g.post) { for (const k of NEEDS_POST) g[k] = false; if (g.aa === 'fxaa') g.aa = 'off'; } // these are part of the post-processing
    return g;
  }
  get custom() { return Object.keys(this.settings.gfx).length > 0; }

  // ---- points
  earn(points) { const n = Math.max(0, Math.floor(points)); this.data.points += n; this.data.earned += n; return n; }
  // At the end of a run. Returns { record, best (the one before) }
  finish(minutes, score, stats) {
    const d = this.data, best = minutes ? d.best[minutes] : 0, record = !!minutes && score > best;
    if (record) d.best[minutes] = score;
    if (minutes) d.totals.runs++;
    for (const k of ['distance', 'rolls', 'touches', 'golden']) d.totals[k] += Math.floor(stats[k] || 0);
    this.write();
    return { record, best };
  }
}
