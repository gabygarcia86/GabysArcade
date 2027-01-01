// The rules for points: one thing at a time, nothing in the air, on a path or without grass.
import test from 'node:test';
import assert from 'node:assert/strict';
import { SCORE } from '../src/config.js';
import { ScoringSystem } from '../src/gameplay/ScoringSystem.js';
import { TimedMode } from '../src/gameplay/TimedMode.js';
import { ZenMode } from '../src/gameplay/ZenMode.js';

const still = { grounded: true, rolling: false, touching: false, handsDown: false, moving: false, grass: 0.3, handGrass: 0.3, golden: false };
const earn = (a, seconds = 10, fps = 60) => { const s = new ScoringSystem(); for (let i = 0; i < seconds * fps; i++) s.update(1 / fps, { ...still, ...a }); return s.points; };

test('points a second', () => {
  assert.equal(earn({ moving: true }), 10 * SCORE.walk);
  assert.equal(earn({ rolling: true, moving: true }), 10 * SCORE.roll);
  assert.equal(earn({ touching: true, handsDown: true }), 10 * SCORE.touch);
  assert.equal(earn({ touching: true, handsDown: true, golden: true }), 10 * SCORE.touch * SCORE.golden.multiplier);
});
test('the frame rate makes no difference', () => { for (const fps of [20, 30, 59, 144]) assert.ok(Math.abs(earn({ rolling: true }, 10, fps) - 50) <= 1, String(fps)); });
test('nothing in the air', () => { for (const a of [{ moving: true }, { rolling: true }, { touching: true, handsDown: true }, { touching: true, handsDown: true, golden: true }]) assert.equal(earn({ ...a, grounded: false }), 0); });
test('nothing on a path or without grass', () => { assert.equal(earn({ moving: true, grass: 0 }), 0); assert.equal(earn({ rolling: true, grass: 0.02 }), 0); assert.equal(earn({ touching: true, handsDown: true, handGrass: 0, moving: true }), 0); });
test('nothing before the hands are down, and never two things at once', () => { assert.equal(earn({ touching: true, moving: true }), 0); assert.equal(earn({ touching: true, handsDown: true, moving: true, rolling: true }), 100); });
test('a touch counts once for as long as it is held', () => { const s = new ScoringSystem(); for (let i = 0; i < 100; i++) s.update(0.02, { ...still, touching: true, handsDown: true }); s.update(0.02, still); s.update(0.02, { ...still, touching: true, handsDown: true }); assert.equal(s.stats.touches, 2); });
test('floating numbers add up to the score', () => { const s = new ScoringSystem(); let n = 0; for (let i = 0; i < 1000; i++) { s.update(0.0167, { ...still, rolling: true }); if (i % 60 === 0) n += s.collect(); } n += s.collect(); assert.equal(n, s.points); });
test('a timed round pays for exactly its time', () => { for (const m of [1, 2, 3, 4, 5]) { const t = new TimedMode(m); let sum = 0, n = 0; while (!t.over && n++ < 1e6) sum += t.update(0.047); assert.ok(Math.abs(sum - m * 60) < 1e-6); assert.equal(t.update(0.05), 0); } });
test('Zen Mode has no end', () => { const z = new ZenMode(); for (let i = 0; i < 1e5; i++) z.update(1); assert.equal(z.over, false); assert.equal(z.ranked, false); });
