// Turns what happened in the air into names and points, and keeps the combo multiplier.
import { SCORE } from '../core/config.js';
import { clamp } from '../core/utils.js';

const GRABS = ['', 'Indy Grab', 'Melon Grab', 'Method Grab', 'Nose Grab', 'Tail Grab'], TIMES = ['', '', 'Double ', 'Triple ', 'Quad '];
const spinPoints = (deg) => SCORE.spins[deg] ?? (deg > 1080 ? SCORE.spins[1080] + (deg - 1080) / 180 * SCORE.spinExtra : 0);

// What the rider has done so far in this jump.
export function describe({ spins, flips, grabTime, grabKind }) {
  const deg = Math.abs(spins) * 180, f = Math.abs(flips), parts = [];
  if (deg) parts.push({ id: `spin${deg}`, name: `${deg} Spin`, points: spinPoints(deg), kind: 'spin' });
  if (f) parts.push({ id: `${flips > 0 ? 'front' : 'back'}${f}`, name: `${TIMES[f] ?? `${f}x `}${flips > 0 ? 'Frontflip' : 'Backflip'}`, points: SCORE.flips[f] ?? SCORE.flips[4] + (f - 4) * 900, kind: 'flip' });
  if (grabTime > 0.12) parts.push({ id: `grab${grabKind}`, name: GRABS[grabKind] || 'Grab', points: SCORE.grab + Math.round(clamp(grabTime - 0.3, 0, 2) * SCORE.grabPerSecond / 10) * 10, kind: 'grab' });
  return parts;
}

export class Tricks {
  constructor() { this.reset(); }
  reset() { this.count = 0; this.best = { points: 0, name: '' }; this.chain = 0; this.chainLeft = 0; this.recent = []; this.points = 0; this.longest = 0; }
  get multiplier() { return Math.min(SCORE.chainMax, 1 + this.chain * SCORE.chainStep); }
  tick(dt, flying) { if (this.chainLeft > 0 && !flying) { this.chainLeft -= dt; if (this.chainLeft <= 0) this.chain = 0; } }
  bump() { this.chain = Math.min(12, this.chain + 1); this.chainLeft = SCORE.chainSeconds; } // near misses and smashes keep a combo going
  hold() { if (this.chain) this.chainLeft = Math.min(SCORE.chainSeconds, this.chainLeft + 3); }

  // info comes from Ride's landing. Returns { lines: [{ name, points }], total, name, how } or null for a plain hop.
  land(info) {
    const parts = describe(info), big = info.air >= SCORE.bigAirFrom ? Math.round(info.air * SCORE.bigAir / 10) * 10 : 0;
    if (info.how === 'crash') { this.chain = 0; this.chainLeft = 0; return parts.length ? { failed: true, name: parts.map((p) => p.name).join(' + '), total: 0, lines: [] } : null; }
    if (!parts.length && !big) return null;
    const lines = []; let sum = 0;
    for (const p of parts) { const again = this.recent.filter((id) => id === p.id).length, k = SCORE.repeat[Math.min(again, SCORE.repeat.length - 1)], pts = Math.round(p.points * k / 5) * 5; lines.push({ name: p.name, points: pts, again: again > 0 }); sum += pts; }
    const kinds = new Set(parts.map((p) => p.kind)).size; let combo = 0;
    if (kinds > 1) { combo = Math.round(sum * SCORE.comboBonus * (kinds - 1) / 10) * 10; lines.push({ name: 'Combo Bonus', points: combo, combo: true }); sum += combo; }
    if (big) { lines.push({ name: 'Big Air', points: big }); sum += big; }
    if (info.how === 'rough') sum = Math.round(sum * SCORE.sketchy); else if (info.perfect && parts.length) sum = Math.round(sum * SCORE.perfect);
    if (parts.length) this.bump(); const mult = this.multiplier, total = Math.round(sum * mult / 5) * 5, name = parts.length ? parts.map((p) => p.name).join(' + ') : 'Big Air';
    for (const p of parts) this.recent.push(p.id); while (this.recent.length > 8) this.recent.shift();
    this.count += parts.length; this.points += total; this.longest = Math.max(this.longest, this.chain); if (total > this.best.points) this.best = { points: total, name };
    return { lines, total, mult, name, how: info.how, perfect: info.perfect && info.how === 'clean', combo };
  }
}
