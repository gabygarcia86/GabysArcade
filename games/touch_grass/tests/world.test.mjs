// The field is made up from a seed. These tests look at many seeds, so that no game starts in a strange place.
import test from 'node:test';
import assert from 'node:assert/strict';
import { FLOWERS, WorldGenerator } from '../src/world/WorldGenerator.js';

const SEEDS = [1, 77, 4242, 90210, 123456];

test('tall grass is there, but not too much, and very tall grass is rare', () => {
  let n = 0, tall = 0, giant = 0;
  for (const seed of SEEDS) {
    const w = new WorldGenerator(seed);
    for (let x = -300; x < 300; x += 7) for (let z = -300; z < 300; z += 7) { const g = w.at(x, z).grass; n++; if (g > 0.66) tall++; if (g > 1.1) giant++; }
  }
  assert.ok(tall / n > 0.04 && tall / n < 0.22, `tall: ${tall / n}`);
  assert.ok(giant / n > 0.001 && giant / n < 0.04, `very tall: ${giant / n}`);
});

test('a game never starts inside tall grass', () => {
  for (let seed = 1; seed < 60; seed++) { const w = new WorldGenerator(seed * 991), s = w.start(); assert.equal(w.thicket(s.x, s.z), null, `seed ${seed * 991}`); }
});

test('the same seed makes the same field', () => {
  const a = new WorldGenerator(5), b = new WorldGenerator(5);
  for (let i = 0; i < 200; i++) assert.deepEqual(a.at(i * 13.7, i * -9.1), b.at(i * 13.7, i * -9.1));
});

test('every kind of flower grows somewhere', () => {
  const kinds = new Set();
  for (const seed of SEEDS) { const w = new WorldGenerator(seed); for (let x = -4; x < 4; x++) for (let z = -4; z < 4; z++) { const l = w.near(x * 32, z * 32, 32).flowers; for (let i = 6; i < l.length; i += 8) kinds.add(l[i]); } }
  for (const [name, id] of Object.entries(FLOWERS)) assert.ok(kinds.has(id), name);
});
