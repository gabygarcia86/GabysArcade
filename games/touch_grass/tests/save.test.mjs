// The save survives reloads, damage and old or foreign data, and points never get lost.
import test from 'node:test';
import assert from 'node:assert/strict';
import { repair, SaveManager } from '../src/core/SaveManager.js';
import { SLOTS } from '../src/player/RobotCustomization.js';

const store = (o = {}) => ({ o, getItem: (k) => o[k] ?? null, setItem: (k, v) => { o[k] = String(v); } });
const paid = SLOTS.head.items.find((i) => i.price > 0).id;

test('a new player starts empty', () => { const s = new SaveManager(store()); assert.equal(s.data.points, 0); assert.equal(s.settings.quality, 'auto'); });
test('everything comes back after a reload', () => { const st = store(), a = new SaveManager(st); a.earn(1234.9); a.data.robot.owned.push(`head:${paid}`); a.data.robot.look.head = paid; a.settings.music = 0.2; a.write(); const b = new SaveManager(st); assert.equal(b.data.points, 1234); assert.equal(b.data.robot.look.head, paid); assert.equal(b.settings.music, 0.2); });
test('a damaged save falls back to the one before and is kept', () => { const st = store(), a = new SaveManager(st); a.earn(500); a.write(); a.write(); st.o['touchGrass.save'] = '{"points": 9'; const b = new SaveManager(st); assert.equal(b.data.points, 500); assert.equal(st.o['touchGrass.save.broken'], '{"points": 9'); });
test('nonsense is replaced by defaults, good parts stay', () => {
  const d = repair({ points: 77, earned: -5, best: { 1: 12, 2: 'x', 3: NaN }, robot: { owned: ['head:nope', 5, `head:${paid}`], look: { head: 'nope', shell: {} } }, settings: { quality: 'mega', master: 7, gfx: { bloom: 'yes', density: 0.55, evil: 1 } }, seen: { walk: true, x: 'y' } });
  assert.equal(d.points, 77); assert.equal(d.earned, 77); assert.deepEqual(d.best, { 1: 12, 2: 0, 3: 0, 4: 0, 5: 0 }); assert.deepEqual(d.robot.owned, [`head:${paid}`]); assert.equal(d.robot.look.head, SLOTS.head.items[0].id); assert.equal(d.settings.quality, 'auto'); assert.equal(d.settings.master, 1); assert.deepEqual(d.settings.gfx, { density: 0.55 }); assert.deepEqual(d.seen, { walk: true });
  for (const bad of [null, 5, 'x', [], { settings: null, robot: null }]) assert.equal(repair(bad).points, 0);
});
test('parts that were not bought cannot be worn', () => assert.equal(repair({ robot: { look: { head: paid }, owned: [] } }).robot.look.head, SLOTS.head.items[0].id));
test('works without any storage', () => { const s = new SaveManager({ getItem() { throw new Error('no'); }, setItem() { throw new Error('full'); } }); const w = console.warn; console.warn = () => {}; s.earn(3); assert.equal(s.write(), false); console.warn = w; assert.equal(s.data.points, 3); });
test('a record is only set by a better score', () => { const s = new SaveManager(store()), st = { distance: 1, rolls: 0, touches: 0, golden: 0 }; assert.equal(s.finish(1, 100, st).record, true); assert.equal(s.finish(1, 90, st).record, false); assert.equal(s.data.best[1], 100); assert.equal(s.finish(0, 9999, st).record, false); });
