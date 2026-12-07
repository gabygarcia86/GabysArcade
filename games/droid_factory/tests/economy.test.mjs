/* Guest (local) economy: purchases, upgrades, match rewards and saved droids. */
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";

const mem = new Map();
globalThis.localStorage = {
  getItem: (k) => (mem.has(k) ? mem.get(k) : null),
  setItem: (k, v) => mem.set(k, String(v)),
  removeItem: (k) => mem.delete(k),
};

const { Profile, StoreError } = await import("../src/economy/profileStore.js");
const { STARTING_CREDITS, ITEMS, MAX_SAVED_BUILDS, defaultBuild } = await import("../src/data/catalog.js");

beforeEach(async () => {
  mem.clear();
  await Profile.useLocal();
});

test("a new guest starts with 5,000 credits and one droid", () => {
  const p = Profile.get();
  assert.equal(p.credits, STARTING_CREDITS);
  assert.equal(p.builds.length, 1);
  assert.ok(p.owned.has("w_laser"));
});

test("buying charges the catalog price and can't be repeated", async () => {
  const s = Profile.store;
  await s.purchase("w_grenade");
  assert.equal(Profile.get().credits, STARTING_CREDITS - ITEMS.w_grenade.price);
  await assert.rejects(s.purchase("w_grenade"), StoreError);
  await assert.rejects(s.purchase("body_heavy"), /Locked/);
  await assert.rejects(s.purchase("nope"), StoreError);
});

test("can't spend more credits than you have", async () => {
  const s = Profile.store;
  await s.purchase("w_grenade"); // 3400 of 5000
  await assert.rejects(s.upgrade("up_shield"), /Not enough credits/); // 2500
  assert.equal(Profile.get().credits, STARTING_CREDITS - 3400);
  assert.equal(Profile.get().upgrades.up_shield, undefined);
});

test("upgrades cost their next level price", async () => {
  const s = Profile.store;
  await s.upgrade("up_armor");
  await s.upgrade("up_armor");
  assert.equal(Profile.get().upgrades.up_armor, 2);
  assert.equal(Profile.get().credits, STARTING_CREDITS - 800 - 1500);
});

test("a win pays the full reward, a loss exactly half, each match once", async () => {
  const s = Profile.store;
  const m1 = await s.startMatch("quick", { difficulty: "hard" });
  const r1 = await s.finishMatch(m1.token, "win", {});
  assert.equal(r1.reward, 1000);
  const m2 = await s.startMatch("quick", { difficulty: "hard" });
  const r2 = await s.finishMatch(m2.token, "loss", {});
  assert.equal(r2.reward, 500);
  await assert.rejects(s.finishMatch(m2.token, "win", {}), /already rewarded/);
  assert.equal(Profile.get().credits, STARTING_CREDITS + 1500);
  assert.equal(Profile.get().stats.wins, 1);
  assert.equal(Profile.get().stats.losses, 1);
});

test("tournament: winning every round crowns the champion and unlocks the next tier", async () => {
  const s = Profile.store;
  await assert.rejects(s.startTournament(2, {}), /Tier 1/);
  await s.startTournament(1, {});
  let total = 0;
  for (let round = 0; round < 3; round++) {
    const m = await s.startMatch("tournament");
    const r = await s.finishMatch(m.token, "win", {});
    total += r.reward + r.bonus;
  }
  assert.equal(total, 500 + 625 + 750 + 1500);
  assert.equal(Profile.get().tournament.status, "won");
  assert.equal(Profile.get().highestTier, 1);
});

test("saved droids are limited to 12", async () => {
  const s = Profile.store;
  for (let k = Profile.get().builds.length; k < MAX_SAVED_BUILDS; k++) await s.saveBuild(defaultBuild(`D${k}`));
  await assert.rejects(s.saveBuild(defaultBuild("Too many")), /12/);
  const first = Profile.get().builds[0].id;
  await s.deleteBuild(first);
  assert.equal(Profile.get().builds.length, MAX_SAVED_BUILDS - 1);
});
