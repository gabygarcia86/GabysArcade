/*
 * Tournament brackets. Single elimination: 8, 16 or 32 droids. The player fights one
 * match per round; the other AI-vs-AI matches are resolved by power rating with a
 * little luck. The bracket is plain JSON so it can be saved with the profile.
 */
import { TOURNAMENT_TIERS, tournamentRounds } from "../data/catalog.js";
import { aiFighter } from "../ai/ai.js";
import { computeStats, powerRating } from "../rules/stats.js";
import { mulberry32 } from "../rules/rng.js";

export function roundName(tier, r) {
  const total = tournamentRounds(tier);
  const left = total - r;
  if (left === 1) return "FINAL";
  if (left === 2) return "SEMIFINAL";
  if (left === 3) return "QUARTERFINAL";
  return `ROUND ${r + 1}`;
}

/** player: { name, build, upgrades } */
export function createBracket(tier, player, seed = Date.now() % 1e9) {
  const T = TOURNAMENT_TIERS[tier - 1];
  const rng = mulberry32(seed);
  const entrants = [{ id: 0, name: player.name, me: true, power: powerRating(computeStats(player.build, player.upgrades)) }];
  const used = new Set([player.name]);
  for (let k = 1; k < T.size; k++) {
    // the field gets tougher deeper in the draw; a couple of entrants come from the tier above
    let aiTier = T.aiTier;
    if (k > T.size * 0.75 && tier < 5) aiTier = Math.min(5, aiTier + (rng() < 0.4 ? 1 : 0));
    if (k < T.size * 0.25 && tier > 1) aiTier = Math.max(1, aiTier - (rng() < 0.5 ? 1 : 0));
    let f = aiFighter(aiTier, Math.floor(rng() * 1e9));
    let tries = 0;
    while (used.has(f.name) && tries++ < 5) f = aiFighter(aiTier, Math.floor(rng() * 1e9));
    used.add(f.name);
    entrants.push({ id: k, name: f.name, personality: f.personality, build: f.build, upgrades: f.upgrades, aiTier, power: powerRating(computeStats(f.build, f.upgrades)) });
  }
  // seed the draw: shuffle, then make sure the player isn't always in slot 0
  const order = entrants.map((e) => e.id);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  const rounds = [[]];
  for (let i = 0; i < order.length; i += 2) rounds[0].push({ a: order[i], b: order[i + 1], winner: null });
  return { tier, seed, entrants, rounds, round: 0, status: "active", difficulty: T.difficulty };
}

export function playerMatch(br) {
  const r = br.rounds[br.round];
  if (!r) return null;
  return r.find((m) => m.a === 0 || m.b === 0) || null;
}

export function opponentOf(br) {
  const m = playerMatch(br);
  if (!m) return null;
  return br.entrants[m.a === 0 ? m.b : m.a];
}

function resolveAi(br, m, rng) {
  const A = br.entrants[m.a], B = br.entrants[m.b];
  const pa = A.power, pb = B.power;
  const chanceA = 1 / (1 + Math.exp(-(pa - pb) / 9));
  m.winner = rng() < chanceA ? m.a : m.b;
  const loserHp = 0;
  m.score = m.winner === m.a ? [Math.round(30 + rng() * 70), loserHp] : [loserHp, Math.round(30 + rng() * 70)];
}

/** Records the player's result and advances the bracket. Returns the updated bracket. */
export function recordPlayerResult(br, won) {
  const rng = mulberry32(br.seed + br.round * 977);
  const r = br.rounds[br.round];
  const pm = playerMatch(br);
  if (pm) pm.winner = won ? 0 : (pm.a === 0 ? pm.b : pm.a);
  for (const m of r) if (m.winner === null) resolveAi(br, m, rng);
  if (!won) {
    br.status = "eliminated";
    // finish the rest of the tournament so the player can see who won
    while (br.rounds[br.round].length > 1) advance(br, rng, true);
    br.champion = br.rounds[br.round][0].winner;
    return br;
  }
  if (r.length === 1) {
    br.status = "won";
    br.champion = 0;
    return br;
  }
  advance(br, rng, false);
  return br;
}

function advance(br, rng, resolveAll) {
  const r = br.rounds[br.round];
  const next = [];
  for (let i = 0; i < r.length; i += 2) next.push({ a: r[i].winner, b: r[i + 1].winner, winner: null });
  br.rounds.push(next);
  br.round += 1;
  if (resolveAll) for (const m of next) resolveAi(br, m, rng);
}

export function totalRounds(br) {
  return tournamentRounds(br.tier);
}
