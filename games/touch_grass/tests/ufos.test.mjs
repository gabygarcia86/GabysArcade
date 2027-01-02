// The flying saucers of Zen Mode: when they come, how long they stay and where their lights point.
import test from 'node:test';
import assert from 'node:assert/strict';
import { UFO } from '../src/config.js';
import { UfoVisit } from '../src/gameplay/UfoVisit.js';

// numbers that look random but are the same in every run
const dice = (seed) => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const place = (o = {}) => ({ x: 0, z: 0, yaw: 0, may: true, count: 6, ground: (x, z) => Math.sin(x * 0.02) * 3 + Math.cos(z * 0.015) * 2, ...o });
// plays until `stop` says so, and returns the seconds it took
const play = (v, o, stop, most = 1000, each = () => {}) => { let t = 0; while (!stop(v) && t < most) { v.update(1 / 30, o); t += 1 / 30; each(v, t); } return t; };

test('a visit begins after 5 to 8 minutes, lasts 45 to 60 seconds, and the next one is just as far away', () => {
  for (let seed = 1; seed <= 12; seed++) {
    const v = new UfoVisit(dice(seed)), o = place();
    for (let n = 0; n < 2; n++) {
      const wait = play(v, o, (q) => q.here);
      assert.ok(wait >= 299 && wait <= 481, `waited ${wait}`);
      const stay = play(v, o, (q) => q.phase === 'leaving');
      assert.ok(stay >= UFO.lasts[0] - 0.1 && stay <= UFO.lasts[1] + 0.1, `stayed ${stay}`);
      const gone = play(v, o, (q) => !q.here);
      assert.ok(gone < 8, `took ${gone} to leave`);
      assert.equal(v.ships.length, 0);
    }
  }
});

test('nothing moves while the game is paused, and no visit begins when it may not', () => {
  const v = new UfoVisit(dice(5)), o = place({ may: false });
  assert.equal(play(v, o, (q) => q.here, 600) >= 600, true);
  v.begin(o);
  for (let i = 0; i < 300; i++) v.update(1 / 30, o);
  const before = JSON.stringify(v.ships);
  for (let i = 0; i < 300; i++) v.update(0, o);
  assert.equal(JSON.stringify(v.ships), before);
});

test('sometimes one finds the robot and its light stays with it, even when it runs', () => {
  let found = 0;
  for (let seed = 1; seed <= 60; seed++) {
    const v = new UfoVisit(dice(seed * 77)), o = place();
    let locked = 0, far = 0;
    v.begin(o);
    play(v, o, (q) => !q.here, 100, () => { o.x += 5.2 / 30; const s = v.found; if (s?.locked) { locked += 1 / 30; if (locked > 3) far = Math.max(far, Math.hypot(s.tx - o.x, s.tz - o.z)); } });
    if (v.follow) { found++; assert.ok(locked > 6, `seed ${seed}: in the light for ${locked} s`); assert.ok(far < 4.5, `seed ${seed}: the light was ${far} m behind`); } else assert.equal(locked, 0);
  }
  assert.ok(found > 15 && found < 45, `${found} of 60`);
});

test('they stay above the ground, off each other, and no number breaks', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const v = new UfoVisit(dice(seed * 31)), o = place({ count: 7 });
    let close = 0, all = 0;
    v.begin(o);
    play(v, o, (q) => !q.here, 100, () => {
      for (const s of v.ships) {
        for (const k of ['x', 'y', 'z', 'tx', 'ty', 'tz', 'leanX', 'leanZ', 'beam', 'radius']) assert.ok(Number.isFinite(s[k]), k);
        assert.ok(s.y - o.ground(s.x, s.z) >= 11.9);
        for (const q of v.ships) if (q.id > s.id && s.state === 'search' && q.state === 'search') { all++; if (Math.hypot(s.x - q.x, s.y - q.y, s.z - q.z) < 14) close++; }
      }
    });
    assert.ok(close / all < 0.01, `seed ${seed}: ${close} of ${all}`);
  }
});

test('a new run sends everybody away', () => {
  const v = new UfoVisit(dice(3)), o = place();
  v.begin(o);
  v.update(1 / 30, o);
  v.reset();
  assert.equal(v.here, false);
  assert.equal(v.ships.length, 0);
  assert.ok(v.wait >= UFO.every[0]);
});
