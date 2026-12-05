// AI tests: every level plays only legal moves, and stronger levels beat weaker play.
import test from "node:test";
import assert from "node:assert/strict";
import { rules, seeded, randomAction } from "./helpers.mjs";
import { createAI } from "../js/aiManager.js";

function playMatch(seed, agents) {
  const rng = seeded(seed);
  let s = rules.newMatch({ rng, names: ["A", "B"] });
  let guard = 0;
  while (s.phase !== "MATCH_COMPLETE") {
    assert.ok(++guard < 3000, "match stuck");
    let acted = false;
    for (const p of [0, 1]) {
      const view = rules.viewFor(s, p);
      const a = agents[p] ? agents[p].decide(view) : randomAction(view, rng);
      if (!a) continue;
      const r = rules.apply(s, p, a, rng);
      assert.ok(r.ok, `${agents[p] ? agents[p].level : "random"} made an illegal move: ${r.error} ${JSON.stringify(a)}`);
      s = r.state;
      acted = true;
    }
    assert.ok(acted, "nobody could act in " + s.phase);
  }
  return s.result;
}

for (const level of ["easy", "medium", "hard"]) {
  test(`${level} AI only makes legal moves and finishes matches`, () => {
    for (let seed = 1; seed <= 12; seed++) playMatch(seed * 31, [createAI(rules, level, seeded(seed)), createAI(rules, level, seeded(seed + 99))]);
  });
}

test("medium and hard AI beat a random player most of the time", () => {
  for (const level of ["medium", "hard"]) {
    let wins = 0;
    const n = 30;
    for (let seed = 1; seed <= n; seed++) {
      const r = playMatch(seed * 101, [createAI(rules, level, seeded(seed)), null]);
      if (r.winner === 0) wins++;
    }
    console.log(`${level} vs random: ${wins}/${n}`);
    assert.ok(wins >= n * 0.7, `${level} only won ${wins}/${n}`);
  }
});

test("hard AI beats easy AI more often than not", () => {
  let wins = 0;
  let losses = 0;
  for (let seed = 1; seed <= 30; seed++) {
    const swap = seed % 2 === 0;
    const hard = createAI(rules, "hard", seeded(seed));
    const easy = createAI(rules, "easy", seeded(seed + 7));
    const r = playMatch(seed * 977, swap ? [easy, hard] : [hard, easy]);
    const hardSeat = swap ? 1 : 0;
    if (r.winner === hardSeat) wins++;
    else if (r.winner === 1 - hardSeat) losses++;
  }
  console.log(`hard vs easy: ${wins} wins, ${losses} losses`);
  assert.ok(wins > losses);
});
