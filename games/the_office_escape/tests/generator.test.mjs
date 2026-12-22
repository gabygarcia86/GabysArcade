/* node --test tests/    Builds hundreds of offices and checks that each can be finished. */
import test from "node:test";
import assert from "node:assert/strict";
import { generateWorld } from "../src/world/generator.js";
import { validate } from "../src/world/validate.js";
import { TEMPLATES, idsOf } from "../src/data/templates.js";

const RUNS = 1500;
const worlds = Array.from({ length: RUNS }, (_, i) => generateWorld(`TEST-${i}`));

test("the specification's 52 rooms, plus 5 newer ones, are all in the library", () => {
  assert.equal(idsOf("funny").length, 32);
  assert.equal(idsOf("spooky").length, 25);
});

test("every building can be finished and is fully connected", () => {
  for (const w of worlds) assert.deepEqual(validate(w).problems, [], w.seed);
});

test("3 to 5 floors, 4 exits, a sensible size", () => {
  for (const w of worlds) {
    assert.ok(w.floors.length >= 3 && w.floors.length <= 5);
    assert.equal(w.nodes[w.start].tpl, "start");
    assert.equal(w.nodes[w.start].doors.filter((d) => d >= 0).length, 4);
    const rooms = w.nodes.filter((n) => ["funny", "spooky", "ordinary", "puzzle"].includes(TEMPLATES[n.tpl].cat)).length;
    assert.ok(rooms >= 15 && rooms <= 32, `${rooms} rooms`);
  }
});

test("the same seed builds the same office, another seed a different one", () => {
  const key = (w) => JSON.stringify([w.nodes.map((n) => [n.tpl, n.doors, n.items.map((i) => [i.kind, i.type, i.text])]), w.edges.map((e) => [e.a, e.b, e.number])]);
  assert.equal(key(generateWorld("SAME")), key(generateWorld("SAME")));
  assert.equal(new Set(worlds.map(key)).size, RUNS);
});

test("every room template turns up, rare ones less often", () => {
  const count = {};
  for (const w of worlds) for (const n of w.nodes) count[n.tpl] = (count[n.tpl] || 0) + 1;
  for (const id of Object.keys(TEMPLATES)) assert.ok(count[id] > 0, `${id} never appears`);
  assert.ok(count.boss_office < count.banana_room);
});

test("every kind of lock is used, and door numbers are unique", () => {
  const types = new Set();
  let secrets = 0, loops = 0;
  for (const w of worlds) {
    for (const e of w.edges) { if (e.lock) types.add(e.lock.puzzle || e.lock.type); if (e.kind === "secret") secrets++; }
    assert.equal(new Set(w.edges.map((e) => e.number)).size, w.edges.length);
    loops += w.edges.length - (w.nodes.length - 1);
  }
  assert.deepEqual([...types].sort(), ["card", "code", "form", "sequence"]);
  assert.ok(secrets > RUNS && loops > RUNS * 2);
});
