import { test } from "node:test";
import assert from "node:assert/strict";
import {
  ITEMS, WEAPONS, STARTER_ITEMS, DIFFICULTIES, TOURNAMENT_TIERS, MULTIPLAYER_REWARD,
  defaultBuild, payout, tournamentRounds, tournamentMatchReward, tournamentChampionBonus, levelFor, lockReason,
} from "../src/data/catalog.js";
import { ARENAS } from "../src/data/arenas.js";
import { computeStats, validateBuild } from "../src/rules/stats.js";
import { MatchSim } from "../src/rules/sim.js";
import { resolveCircle, circleBlocked } from "../src/rules/geometry.js";
import { DROID_RADIUS } from "../src/data/arenas.js";
import { runAiMatch } from "./helpers.mjs";


test("catalog has 24 weapons and every item id is unique", () => {
  assert.equal(WEAPONS.length, 24);
  const ids = Object.keys(ITEMS);
  assert.equal(new Set(ids).size, ids.length);
  for (const id of STARTER_ITEMS) assert.ok(ITEMS[id], `starter ${id} exists`);
});

test("rewards: winner gets the full amount, loser exactly half", () => {
  assert.deepEqual(Object.values(DIFFICULTIES).map((d) => d.reward), [300, 600, 1000, 1600]);
  assert.deepEqual(TOURNAMENT_TIERS.map((t) => t.reward), [500, 1000, 2000, 4000, 8000]);
  assert.deepEqual(TOURNAMENT_TIERS.map((t) => t.size), [8, 8, 16, 16, 32]);
  assert.deepEqual(TOURNAMENT_TIERS.map((t) => tournamentRounds(t.tier)), [3, 3, 4, 4, 5]);
  assert.equal(payout(600, "win"), 600);
  assert.equal(payout(600, "loss"), 300);
  assert.equal(payout(1001, "loss"), 500);
  assert.equal(payout(MULTIPLAYER_REWARD, "draw"), 600);
  assert.equal(tournamentMatchReward(1, 0), 500);
  assert.equal(tournamentMatchReward(5, 4), 16000);
  assert.equal(tournamentChampionBonus(3), 6000);
});

test("levels and unlock rules", () => {
  assert.equal(levelFor(0), 1);
  assert.equal(levelFor(150), 2);
  assert.equal(levelFor(600), 3);
  assert.match(lockReason(ITEMS.body_heavy, 1, 0), /level 3/);
  assert.equal(lockReason(ITEMS.body_heavy, 3, 0), null);
  assert.match(lockReason(ITEMS.body_experimental, 50, 2), /Tier 3/);
});

test("default build is valid with starter items and stats stay in range", () => {
  const v = validateBuild(defaultBuild(), new Set(STARTER_ITEMS));
  assert.ok(v.ok, v.errors.join(", "));
  const st = computeStats(v.build, {});
  assert.ok(st.health >= 150 && st.speed > 2);
  const up = computeStats(v.build, { up_armor: 5, up_shield: 3 });
  assert.ok(up.armor > st.armor);
  assert.equal(up.shield, 135);
});

test("validateBuild rejects parts the player doesn't own or that don't fit", () => {
  const b = { ...defaultBuild(), weapons: ["w_rail", null] };
  assert.equal(validateBuild(b, new Set(STARTER_ITEMS)).ok, false);
  const wrongSlot = { ...defaultBuild(), accessories: { dome_top: "acc_fin" } };
  assert.equal(validateBuild(wrongSlot, null).ok, false);
  const noWeapons = { ...defaultBuild(), weapons: [null, null] };
  assert.equal(validateBuild(noWeapons, null).ok, false);
});

test("every arena spawn is clear of cover", () => {
  for (const a of ARENAS) {
    for (const [x, z] of a.spawns) {
      assert.equal(circleBlocked(a, x, z, DROID_RADIUS), false, `${a.id} spawn ${x},${z}`);
      const [rx, rz] = resolveCircle(a, x, z, DROID_RADIUS);
      assert.ok(Math.hypot(rx - x, rz - z) < 1e-6);
    }
  }
});

test("the simulation is deterministic for the same inputs", () => {
  const run = () => runAiMatch({ arenaId: "desert", seed: 7, maxMs: 40000 });
  const a = run(), b = run();
  assert.deepEqual(a.sim.s.f.map((f) => [f.hp, f.shots]), b.sim.s.f.map((f) => [f.hp, f.shots]));
});

test("AI fights deal real damage in every arena", () => {
  for (const a of ARENAS) {
    const { sim } = runAiMatch({ arenaId: a.id, seed: 3, maxMs: 90000, skillA: "hard", skillB: "hard" });
    const dealt = sim.s.f[0].dmgDealt + sim.s.f[1].dmgDealt;
    assert.ok(dealt > 50, `${a.id}: damage ${dealt}`);
  }
});

test("a shot that hits deals damage reduced by armor, and ammo/cooldown are enforced", () => {
  const stats = computeStats(defaultBuild(), {});
  const sim = MatchSim.create({ seed: 1, arenaId: "frozen", fighters: [0, 1].map((i) => ({ id: i, stats, weapons: ["w_laser", null] })) });
  // face each other in the open
  const poses = [{ x: 0, z: -3, yaw: 0 }, { x: 0, z: 3, yaw: Math.PI }];
  for (const f of sim.s.f) Object.assign(f, poses[f.id]);
  const poseAt = (i) => poses[i];
  assert.equal(sim.trigger(0, 0, 0, poses[0], { yaw: 0, dist: 6 }, "a").ok, true);
  assert.equal(sim.trigger(0, 0, 1, poses[0], { yaw: 0, dist: 6 }, "b").reason, "cooldown");
  assert.equal(sim.trigger(0, 1, 1, poses[0], { yaw: 0, dist: 6 }, "c").reason, "empty");
  sim.advance(1000, poseAt);
  assert.ok(sim.s.f[1].hp < sim.s.f[1].mhp, "target took damage");
  assert.ok(sim.drain().some((e) => e.type === "hit" && e.i === 1));
});
