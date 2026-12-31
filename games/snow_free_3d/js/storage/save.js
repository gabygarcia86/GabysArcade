// The player's progress and settings, kept in this browser. A broken or blocked store never stops the game.
import { guessQuality, PRESETS, PRESET_ORDER, SWITCHES } from '../core/config.js';
import { clamp } from '../core/utils.js';
import { BOARDS } from '../customization/boards.js';
import { HELMETS } from '../customization/helmets.js';
import { COLORS } from '../customization/outfit.js';

const KEY = 'snowFree3D.save', BACKUP = 'snowFree3D.save.old';
export const SAVE_VERSION = 1;

const fresh = () => ({
  version: SAVE_VERSION,
  currency: 0, earned: 0, best: 0, bestDistance: 0, bestTrick: '', runs: 0, name: '',
  boards: BOARDS.filter((b) => !b.cost).map((b) => b.id), helmets: HELMETS.filter((h) => !h.cost).map((h) => h.id),
  board: BOARDS[0].id, helmet: HELMETS[0].id, jacket: 'crimson', pants: 'black', gloves: 'black',
  history: [], // the best scores on this device
  settings: { quality: 'auto', auto: '', gfx: {}, resolution: 1, music: 0.6, sfx: 0.85, muted: false, shake: true, fps: false, touch: {} },
});

const num = (v, lo, hi, or) => (Number.isFinite(v) ? clamp(v, lo, hi) : or);
const known = (list, ids, base) => [...new Set([...base, ...(Array.isArray(ids) ? ids.filter((id) => list.some((x) => x.id === id)) : [])])];

// Takes over what makes sense from an older or damaged save, and defaults for the rest.
export function repair(raw) {
  const d = fresh();
  if (!raw || typeof raw !== 'object') return d;
  for (const k of ['currency', 'earned', 'best', 'bestDistance', 'runs']) d[k] = Math.floor(num(raw[k], 0, 1e9, 0));
  d.bestTrick = typeof raw.bestTrick === 'string' ? raw.bestTrick.slice(0, 60) : '';
  d.name = typeof raw.name === 'string' ? raw.name.slice(0, 16) : '';
  d.boards = known(BOARDS, raw.boards, d.boards); d.helmets = known(HELMETS, raw.helmets, d.helmets);
  if (d.boards.includes(raw.board)) d.board = raw.board;
  if (d.helmets.includes(raw.helmet)) d.helmet = raw.helmet;
  for (const k of ['jacket', 'pants', 'gloves']) if (COLORS.some((c) => c.id === raw[k])) d[k] = raw[k];
  if (Array.isArray(raw.history)) d.history = raw.history.filter((h) => h && Number.isFinite(h.score) && Number.isFinite(h.distance)).slice(0, 10);
  const s = raw.settings;
  if (s && typeof s === 'object') {
    const t = d.settings;
    if (s.quality === 'auto' || PRESET_ORDER.includes(s.quality)) t.quality = s.quality;
    if (PRESET_ORDER.includes(s.auto)) t.auto = s.auto;
    t.music = num(s.music, 0, 1, t.music); t.sfx = num(s.sfx, 0, 1, t.sfx); t.resolution = num(s.resolution, 0.5, 1, 1);
    for (const k of ['muted', 'shake', 'fps']) if (typeof s[k] === 'boolean') t[k] = s[k];
    if (s.gfx && typeof s.gfx === 'object') for (const [k, , options] of SWITCHES) if (options === 'bool' ? typeof s.gfx[k] === 'boolean' : options.some((o) => o[0] === s.gfx[k])) t.gfx[k] = s.gfx[k];
    if (s.touch && typeof s.touch === 'object') t.touch = s.touch; // touchControls.js checks each value
  }
  return d;
}

export class Save {
  constructor(store = globalThis.localStorage) {
    this.store = store; this.blocked = false;
    let raw = null;
    try { raw = JSON.parse(this.store.getItem(KEY)); } catch (error) {
      console.warn('The save could not be read, so a new one was started.', error);
      try { this.store.setItem(BACKUP, this.store.getItem(KEY)); } catch (e) { /* storage is blocked */ }
    }
    this.data = repair(raw);
  }
  get settings() { return this.data.settings; }
  write() {
    try { this.store.setItem(KEY, JSON.stringify(this.data)); this.blocked = false; } catch (error) {
      if (!this.blocked) console.warn('Progress cannot be saved in this browser.', error);
      this.blocked = true;
    }
    return !this.blocked;
  }
  // The preset in use, and all its values with the player's own changes on top.
  get preset() { const s = this.settings; return s.quality === 'auto' ? s.auto || guessQuality() : s.quality; }
  get gfx() { return { ...PRESETS[this.preset], ...this.settings.gfx }; }

  buy(kind, item) { // kind: boards or helmets
    const d = this.data;
    if (d[kind].includes(item.id)) return true;
    if (d.currency < item.cost) return false;
    d.currency -= item.cost; d[kind].push(item.id); this.write(); return true;
  }
  // Called once at the end of a run.
  finishRun(run) {
    const d = this.data, record = run.score > d.best, best = d.best;
    d.runs += 1; d.currency += run.currency; d.earned += run.currency; d.best = Math.max(d.best, run.score); d.bestDistance = Math.max(d.bestDistance, Math.floor(run.distance));
    d.history = [...d.history, { score: run.score, distance: Math.floor(run.distance), tricks: run.tricks, tokens: run.tokens, date: new Date().toISOString() }].sort((a, b) => b.score - a.score).slice(0, 10);
    this.write(); return { record, best };
  }
}
