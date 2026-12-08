// AI-vs-AI balance simulation: node tools/simulate.mjs [games] [difficulty]
import { createMatch, applyDeployment, startBattle, cloneState } from "../src/rules/engine.js";
import { chooseArmy, chooseDeployment, playTurn } from "../src/ai/ai.js";
import { mulberry32 } from "../src/rules/rng.js";
import { FACTION_IDS } from "../src/data/factions.js";
import { validateArmy } from "../src/rules/army.js";

const games = +process.argv[2] || 20;
const diff = process.argv[3] || "hard";
const diff2 = process.argv[4] || diff;
const stats = { turns: [], wins: [0, 0, 0], fac: {}, ms: [], kills: {} };
for (let g = 0; g < games; g++) {
  const rng = mulberry32(1000 + g);
  const fa = FACTION_IDS[g % 10], fb = FACTION_IDS[(g * 3 + 1) % 10];
  const armies = [chooseArmy(fa, diff, rng), chooseArmy(fb, diff2, rng)];
  for (const [i, a] of armies.entries()) { const v = validateArmy([fa, fb][i], a); if (!v.ok) throw new Error(v.error + " " + a); }
  const s = createMatch({ mapId: "royal_courtyard", players: [{ faction: fa, army: armies[0] }, { faction: fb, army: armies[1] }] });
  applyDeployment(s, 0, chooseDeployment(s, 0, rng));
  applyDeployment(s, 1, chooseDeployment(s, 1, rng));
  startBattle(s, rng);
  const t0 = Date.now();
  while (s.phase === "battle" && s.turn < 400) playTurn(s, s.active, s.active === 0 ? diff : diff2, rng);
  stats.ms.push(Date.now() - t0);
  stats.turns.push(s.turn);
  const w = s.winner === null ? 2 : s.winner;
  stats.wins[w]++;
  for (const [i, f] of [fa, fb].entries()) {
    stats.fac[f] = stats.fac[f] || { w: 0, g: 0 };
    stats.fac[f].g++;
    if (s.winner === i) stats.fac[f].w++;
  }
  console.log(`game ${g}: ${fa}(${armies[0].length}) vs ${fb}(${armies[1].length}) -> ${s.phase === "over" ? (s.winner === null ? "draw" : ["A", "B"][s.winner]) : "UNFINISHED"} in ${s.turn} plies, ${stats.ms.at(-1)}ms`);
}
const avg = (a) => (a.reduce((x, y) => x + y, 0) / a.length).toFixed(1);
console.log("avg plies", avg(stats.turns), "max", Math.max(...stats.turns), "avg ms", avg(stats.ms), "wins A/B/draw", stats.wins);
console.log(Object.entries(stats.fac).map(([f, v]) => `${f} ${v.w}/${v.g}`).join("  "));
