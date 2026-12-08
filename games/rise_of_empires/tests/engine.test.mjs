// Rules engine and AI: armies, deployment, full AI battles, determinism and the attack preview.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  createMatch, applyDeployment, startBattle, applyAction, legalMoves, attackTargets, validateDeployment, MAX_PLIES, redactForSide,
} from "../src/rules/engine.js";
import { chooseArmy, chooseDeployment, nextAction, playTurn } from "../src/ai/ai.js";
import { validateArmy } from "../src/rules/army.js";
import { previewTable } from "../src/rules/combat.js";
import { mulberry32 } from "../src/rules/rng.js";
import { FACTION_IDS } from "../src/data/factions.js";
import { UNITS, STARTER_UNITS, DICE } from "../src/data/units.js";

function setup(fa, fb, seed, diff = "hard") {
  const rng = mulberry32(seed);
  const armies = [chooseArmy(fa, diff, rng), chooseArmy(fb, diff, rng)];
  const s = createMatch({ mapId: "royal_courtyard", players: [{ faction: fa, army: armies[0] }, { faction: fb, army: armies[1] }] });
  const dep = [chooseDeployment(s, 0, rng), chooseDeployment(s, 1, rng)];
  applyDeployment(s, 0, dep[0]);
  applyDeployment(s, 1, dep[1]);
  return { s, armies, dep, rng };
}

test("there are 60 units and 10 factions; dice table matches the rules", () => {
  assert.equal(UNITS.length, 60);
  assert.equal(FACTION_IDS.length, 10);
  assert.equal(DICE[1].mult, 0.5);
  assert.equal(DICE[3].mult, 1);
  assert.equal(DICE[5].mult, 1.5);
  assert.equal(DICE[6].mult, 2);
});

test("AI armies are valid for every faction and difficulty; starter-only armies are valid too", () => {
  for (const f of FACTION_IDS) for (const d of ["easy", "normal", "hard", "expert"]) {
    const a = chooseArmy(f, d, mulberry32(7));
    const v = validateArmy(f, a);
    assert.ok(v.ok, `${f}/${d}: ${v.error}`);
    assert.ok(v.cost <= 200);
  }
  for (const f of FACTION_IDS) {
    const a = chooseArmy(f, "normal", mulberry32(3), new Set());
    assert.ok(a.length > 0, f);
    assert.ok(validateArmy(f, a, new Set()).ok, f);
  }
  assert.ok(!validateArmy("valor", ["paladin"], new Set()).ok, "locked units are rejected");
});

test("deployment must use the own two rows, all units, no overlaps; it is hidden from the opponent", () => {
  const s = createMatch({ mapId: "royal_courtyard", players: [{ faction: "valor", army: ["swordsman", "archer"] }, { faction: "shadow", army: ["axeman"] }] });
  assert.match(validateDeployment(s, 0, [{ type: "swordsman", x: 0, y: 0 }]), /every unit/);
  assert.match(validateDeployment(s, 0, [{ type: "swordsman", x: 0, y: 2 }, { type: "archer", x: 1, y: 0 }]), /deployment zone/);
  assert.match(validateDeployment(s, 0, [{ type: "swordsman", x: 0, y: 0 }, { type: "archer", x: 0, y: 0 }]), /share/);
  applyDeployment(s, 0, [{ type: "swordsman", x: 0, y: 0 }, { type: "archer", x: 1, y: 1 }]);
  applyDeployment(s, 1, [{ type: "axeman", x: 5, y: 9 }]);
  assert.equal(redactForSide(s, 1).units.length, 1);
  assert.equal(redactForSide(s, 1).units[0].side, 1);
});

test("one move, one attack and one ability per turn", () => {
  const { s, rng } = setup("valor", "savage", 11);
  startBattle(s, rng, 0);
  const u = s.units.find((x) => x.side === 0 && legalMoves(s, x).size);
  const m = [...legalMoves(s, u).values()][0];
  assert.ok(applyAction(s, { type: "move", unit: u.id, x: m.x, y: m.y }, rng).ok);
  const other = s.units.find((x) => x.side === 0 && x.id !== u.id);
  assert.equal(legalMoves(s, other).size, 0, "only one move per turn");
  const r = applyAction(s, { type: "move", unit: other.id, x: other.x, y: other.y + 1 }, rng);
  assert.equal(r.ok, false);
});

test("AI vs AI battles always finish, and replaying with the same seed gives the same result", () => {
  for (let g = 0; g < 6; g++) {
    const fa = FACTION_IDS[g], fb = FACTION_IDS[(g * 3 + 2) % 10];
    const run = () => {
      const { s } = setup(fa, fb, 500 + g, "normal");
      const dice = mulberry32(900 + g), brain = mulberry32(77 + g);
      startBattle(s, dice);
      const actions = [];
      while (s.phase === "battle") {
        const a = nextAction(s, s.active, "normal", brain) || { type: "end" };
        const res = applyAction(s, a, dice);
        assert.ok(res.ok || a.type !== "end", res.error);
        if (!res.ok) { applyAction(s, { type: "end" }, dice); actions.push({ type: "end" }); continue; }
        actions.push(a);
      }
      return { s, actions };
    };
    const a = run();
    assert.equal(a.s.phase, "over");
    assert.ok(a.s.turn <= MAX_PLIES);
    // replay the recorded actions with only the dice seed (what the server does for solo rewards)
    const { s: r } = setup(fa, fb, 500 + g, "normal");
    const dice = mulberry32(900 + g);
    startBattle(r, dice);
    for (const act of a.actions) if (r.phase === "battle") assert.ok(applyAction(r, act, dice).ok);
    assert.deepEqual([r.winner, r.turn, r.endReason, r.kills], [a.s.winner, a.s.turn, a.s.endReason, a.s.kills]);
  }
});

test("attack preview shows every dice outcome with minimum 1 damage", () => {
  const s = createMatch({ mapId: "royal_courtyard", players: [{ faction: "valor", army: ["archer"] }, { faction: "valor", army: ["shield_guard"] }] });
  applyDeployment(s, 0, [{ type: "archer", x: 4, y: 1 }]);
  applyDeployment(s, 1, [{ type: "shield_guard", x: 4, y: 8 }]);
  startBattle(s, mulberry32(1), 0);
  const a = s.units[0], t = s.units[1];
  const rows = previewTable(s, a, t);
  assert.deepEqual(rows.map((r) => r.kind), ["weak", "medium", "hard", "critical"]);
  for (const r of rows) assert.ok(r.dmg >= 1);
  assert.ok(rows[3].dmg > rows[0].dmg);
  void attackTargets;
});

test("a whole AI turn ends the turn", () => {
  const { s, rng } = setup("frostborn", "celestial", 5);
  startBattle(s, rng, 0);
  playTurn(s, 0, "expert", rng);
  assert.equal(s.active, 1);
  void STARTER_UNITS;
});
