/*
 * Computer opponent. It plays by exactly the same rules as a person: it only sends
 * actions through the engine, and it never sees or changes dice rolls. Difficulty
 * changes how well it thinks, not its luck.
 *
 * Each step it scores every legal action (attacks, moves, abilities) with a tactical
 * evaluation (expected damage, kill chance, unit value, threat to the moved unit,
 * approach, support positions) and plays the best, until nothing is worth doing.
 *   Easy    no threat awareness, lots of noise, ignores most abilities
 *   Normal  half threat awareness, some noise
 *   Hard    full threat awareness, focus fire, smart abilities
 *   Expert  Hard + exact enemy reach and a look-ahead at your best reply
 */
import { UNIT_BY_ID } from "../data/units.js";
import { factionRoster, unitCost, armyCapacity, ARMY_BUDGET } from "../data/factions.js";
import { unitAvailable } from "../rules/army.js";
import { dist, key } from "../rules/grid.js";
import {
  udef, fxOf, expectedHit, effMove, effRange, adjacentUnits, unitAt, occupied,
} from "../rules/combat.js";
import {
  legalMoves, attackTargets, abilityTargets, abilityBlock, abilityInfo, attackBlock, canTarget,
  unitsOf, deployRows, cloneState, applyAction,
} from "../rules/engine.js";
import { shuffle } from "../rules/rng.js";

export const PROFILES = Object.freeze({
  easy: { risk: 0, noise: 0.6, killBonus: 0.4, abilities: 0.35, aggr: 0.9, exact: false, look: 0, rarities: ["common", "uncommon"] },
  normal: { risk: 0.5, noise: 0.2, killBonus: 0.8, abilities: 0.8, aggr: 0.8, exact: false, look: 0, rarities: ["common", "uncommon", "rare"] },
  hard: { risk: 0.8, noise: 0.06, killBonus: 1.1, abilities: 1, aggr: 0.75, exact: false, look: 0, rarities: ["common", "uncommon", "rare", "epic"] },
  expert: { risk: 0.8, noise: 0.02, killBonus: 1.25, abilities: 1, aggr: 0.75, exact: true, look: 8, rarities: ["common", "uncommon", "rare", "epic", "legendary"] },
});

// ------------------------------------------------------------------ army building
function role(u) {
  if (u.cls === "Support") return "support";
  if (u.cls === "Ranged" || u.cls === "Siege" || (u.cls === "Fantasy" && u.range >= 3) || u.range >= 3) return "ranged";
  return "front";
}

export function chooseArmy(factionId, difficulty, rng, owned = null) {
  const P = PROFILES[difficulty] || PROFILES.normal;
  const pool = factionRoster(factionId).filter((u) => P.rarities.includes(u.rarity) && unitAvailable(factionId, u.id, owned));
  const cap = armyCapacity(factionId);
  const army = [];
  let budget = ARMY_BUDGET;
  const want = { front: 0.5, ranged: 0.3, support: 0.2 };
  const counts = {};
  const roles = { front: 0, ranged: 0, support: 0 };
  const useKing = pool.some((u) => u.id === "king") && rng() < (difficulty === "easy" ? 0.2 : 0.55);
  if (useKing) { army.push("king"); budget -= unitCost(factionId, "king"); counts.king = 1; roles.front++; }
  for (let guard = 0; guard < 40 && army.length < cap; guard++) {
    const slots = cap - army.length;
    const target = budget / Math.max(1, Math.min(slots, 8));
    const opts = pool.filter((u) => u.id !== "king" && unitCost(factionId, u.id) <= budget && (counts[u.id] || 0) < u.max);
    if (!opts.length) break;
    const total = Math.max(1, army.length);
    let best = null, bestW = -1;
    for (const u of opts) {
      const r = role(u);
      const need = Math.max(0.05, want[r] - roles[r] / total + 0.25);
      const c = unitCost(factionId, u.id);
      const fit = 1 / (1 + Math.abs(c - target) / Math.max(6, target));
      const rarityW = { common: 1, uncommon: 1.1, rare: 1.15, epic: 1.2, legendary: 1.25 }[u.rarity];
      const w = need * fit * rarityW * (0.4 + rng());
      if (w > bestW) { bestW = w; best = u; }
    }
    army.push(best.id);
    counts[best.id] = (counts[best.id] || 0) + 1;
    roles[role(best)]++;
    budget -= unitCost(factionId, best.id);
    if (budget < 6) break;
  }
  return army;
}

// ------------------------------------------------------------------ deployment
export function chooseDeployment(state, side, rng) {
  const rows = deployRows(state, side); // [front-most?] side 0: [0,1] -> front is 1
  const front = side === 0 ? Math.max(...rows) : Math.min(...rows);
  const back = side === 0 ? Math.min(...rows) : Math.max(...rows);
  const army = state.players[side].army.slice();
  const cols = [4, 5, 3, 6, 2, 7, 1, 8, 0, 9];
  const flank = [1, 8, 0, 9, 2, 7, 3, 6, 4, 5];
  const take = (row, order) => {
    for (const x of order) if (!used.has(key(x, row))) { used.add(key(x, row)); return [x, row]; }
    return null;
  };
  const used = new Set();
  const out = [];
  const sorted = shuffle(rng, army).sort((a, b) => prio(UNIT_BY_ID[a]) - prio(UNIT_BY_ID[b]));
  for (const id of sorted) {
    const u = UNIT_BY_ID[id];
    const r = role(u);
    let spot = null;
    if (u.cls === "Cavalry" || u.tags.includes("flying")) spot = take(front, flank) || take(back, flank);
    else if (r === "front" && id !== "king") spot = take(front, cols) || take(back, cols);
    else spot = take(back, cols) || take(front, cols);
    out.push({ type: id, x: spot[0], y: spot[1] });
  }
  return out;
}

function prio(u) {
  if (u.cls === "Cavalry") return 1;
  if (role(u) === "front") return 0;
  return 2;
}

// ------------------------------------------------------------------ evaluation
export function unitValue(u) {
  const d = udef(u);
  let v = d.cost * (0.55 + 0.45 * u.hp / u.maxHp);
  if (u.type === "king") v += 18;
  if (u.summoned) v *= 0.6;
  return v;
}

function structValue(s) {
  return 3 + 4 * s.hp / s.maxHp;
}

function attackValue(state, u, t, P, threatCache) {
  const e = expectedHit(state, u, t);
  if (t.structure) return (e.ev / t.maxHp) * structValue(t) * 0.6;
  const val = unitValue(t);
  let v = (e.ev / t.maxHp) * val + e.killP * val * P.killBonus;
  // killing a unit that threatens us is worth extra
  if (threatCache && e.killP > 0) v += e.killP * (threatCache.threatBy[t.id] || 0) * 0.5;
  const f = fxOf(u);
  if (f.splash || f.sweep || f.pierceLine) {
    const near = adjacentUnits(state, t.x, t.y).filter((x) => x.side !== u.side).length;
    v += near * e.ev * 0.3 / 40;
  }
  if (f.burn || f.slow || f.sunder) v += 1.5;
  return v;
}

/** Cached threats: for each pair (enemy attacker, my unit) the value of that attack. */
function buildThreats(state, side, P) {
  const enemies = unitsOf(state, 1 - side);
  const mine = unitsOf(state, side);
  const pair = new Map();
  const threatBy = {};
  const reach = new Map();
  for (const e of enemies) {
    const mv = effMove(state, { ...e, st: e.st }) + 0;
    if (P.exact) {
      // exact squares it could stand on next turn (ignores the slow/hit-and-run of this turn)
      const fake = { ...state, active: e.side, acts: { moved: null, moveDist: 0, attacked: null, ability: null, bonusMove: {} } };
      const r = legalMoves(fake, e);
      const tiles = [[e.x, e.y]];
      for (const n of r.values()) tiles.push([n.x, n.y]);
      reach.set(e.id, tiles);
    } else reach.set(e.id, { mv, x: e.x, y: e.y });
    let best = 0;
    for (const m of mine) {
      const h = expectedHit(state, e, m);
      const v = (h.ev / m.maxHp) * unitValue(m) + h.killP * unitValue(m) * P.killBonus;
      pair.set(e.id + ">" + m.id, v);
      best = Math.max(best, v);
    }
    threatBy[e.id] = best;
  }
  return { pair, threatBy, reach, enemies };
}

/** Can enemy e attack a unit standing on (x,y) next turn? */
function canThreaten(state, tc, e, x, y) {
  const rng = effRange(state, e);
  const minR = e.minRange || 1;
  const r = tc.reach.get(e.id);
  if (Array.isArray(r)) {
    for (const [tx, ty] of r) {
      const d = dist(tx, ty, x, y);
      if (d >= minR && d <= rng) return true;
    }
    return false;
  }
  const d = dist(r.x, r.y, x, y);
  return d <= r.mv + rng && (d >= minR || r.mv > 0);
}

function dangerAt(state, tc, u, x, y) {
  let worst = 0;
  for (const e of tc.enemies) {
    if (!canThreaten(state, tc, e, x, y)) continue;
    const v = tc.pair.get(e.id + ">" + u.id) || 0;
    if (v > worst) worst = v;
  }
  return worst;
}

/** The worst attack the enemy could make next turn against any of my units except `skip`. */
function otherDanger(state, tc, skip) {
  if (!tc.others) tc.others = new Map();
  if (tc.others.has(skip.id)) return tc.others.get(skip.id);
  let worst = 0;
  for (const m of state.units) if (m.side === skip.side && m.id !== skip.id) worst = Math.max(worst, dangerAt(state, tc, m, m.x, m.y));
  tc.others.set(skip.id, worst);
  return worst;
}

function posScore(state, tc, u, x, y, P) {
  const d = udef(u);
  let s = 0;
  const risk = P.risk * (u.type === "king" ? 1.6 : 1);
  // The enemy gets ONE attack next turn, so a square is only dangerous if it would make
  // this unit a better target than the best one the enemy already has.
  const quietTurns = Math.max(0, state.turn - (state.lastDamageTurn || 0) - 2);
  if (risk) s -= risk / (1 + quietTurns * 0.3) * Math.max(0, dangerAt(state, tc, u, x, y) - otherDanger(state, tc, u) * 0.85);
  // Squares from which this unit threatens enemies next turn are worth something too.
  if (P.risk) {
    let threat = 0;
    for (const e of tc.enemies) {
      const dd = dist(x, y, e.x, e.y);
      if (dd >= (u.minRange || 1) && dd <= effRange(state, u) + Math.max(0, u.move - 1)) threat = Math.max(threat, unitValue(e) * 0.1);
    }
    s += threat;
  }
  const enemies = tc.enemies;
  let nearest = 99;
  for (const e of enemies) nearest = Math.min(nearest, dist(x, y, e.x, e.y));
  if (nearest === 99) return s;
  // aggression grows over the match and quickly when nobody has drawn blood for a while
  const quiet = Math.max(0, state.turn - (state.lastDamageTurn || 0) - 2);
  const aggr = P.aggr * (1 + state.turn / 50 + quiet * 0.35);
  const isSupport = d.cls === "Support" || (fxOf(u).aura && u.range === 1 && d.cls !== "Heavy");
  if (isSupport) {
    // stay one or two squares behind the friendly front
    let allies = 0;
    for (const a of state.units) if (a.side === u.side && a.id !== u.id && dist(a.x, a.y, x, y) <= 2) allies++;
    s += Math.min(4, allies) * 0.8;
    s -= Math.max(0, nearest - 4) * aggr * 0.5;
  } else if (u.range >= 2) {
    const want = Math.max(u.minRange || 1, Math.min(effRange(state, u), 4));
    if (nearest > want) s -= (nearest - want) * aggr;
    if (nearest <= 1 && u.range > 2) s -= 2;
    if (nearest < (u.minRange || 1)) s -= 3;
  } else {
    s -= Math.max(0, nearest - 1) * aggr;
  }
  if (fxOf(u).formationDef && adjacentUnits(state, x, y).some((a) => a.side === u.side && a.id !== u.id)) s += 0.8;
  return s;
}

function bestAttackFrom(state, u, x, y, dmoved, P, tc) {
  if (state.acts.attacked) return 0;
  if (udef(u).speed === "slow") return 0;
  const ox = u.x, oy = u.y;
  const am = state.acts.moved, ad = state.acts.moveDist;
  u.x = x; u.y = y;
  state.acts.moved = u.id; state.acts.moveDist = dmoved;
  let best = 0;
  if (!attackBlock(state, u)) {
    for (const t of state.units) if (canTarget(state, u, t)) best = Math.max(best, attackValue(state, u, t, P, tc));
    for (const s of state.structures) if (canTarget(state, u, s)) best = Math.max(best, attackValue(state, u, s, P, tc) * 0.5);
  }
  u.x = ox; u.y = oy;
  state.acts.moved = am; state.acts.moveDist = ad;
  return best;
}

function bestAttackNow(state, side, P, tc) {
  if (state.acts.attacked) return 0;
  let best = 0;
  for (const u of unitsOf(state, side)) for (const t of attackTargets(state, u)) best = Math.max(best, attackValue(state, u, t, P, tc));
  return best;
}

function abilityValue(state, u, tx, ty, P, tc) {
  const a = abilityInfo(u);
  const e = a.effect;
  const side = u.side;
  const enemies = tc.enemies;
  const nearEnemy = (o, r) => enemies.some((x) => dist(x.x, x.y, o.x, o.y) <= r);
  switch (e.type) {
    case "buff": {
      let v = 0;
      for (const o of state.units) {
        if (o.side !== side) continue;
        if (o.id === u.id ? !e.includeSelf : dist(u.x, u.y, o.x, o.y) > e.area) continue;
        if (!nearEnemy(o, 5)) continue;
        if (e.def) v += e.def * 0.12 * (dangerAt(state, tc, o, o.x, o.y) > 0 ? 1.4 : 0.5);
        if (e.roll) v += e.roll * (!state.acts.attacked && attackTargets(state, o).length ? 2.2 : 0.7);
      }
      return v;
    }
    case "aim":
      if (state.acts.attacked) return 0;
      return attackTargets(state, u).length ? 2.5 : 0;
    case "heal": {
      const group = e.radius ? state.units.filter((o) => o.side === side && dist(tx, ty, o.x, o.y) <= e.radius) : [unitAt(state, tx, ty)];
      let v = 0;
      for (const o of group) if (o) v += Math.min(o.maxHp - o.hp, e.amount) / o.maxHp * unitValue(o) * 0.9;
      return v;
    }
    case "build": {
      let near = 99;
      for (const x of enemies) near = Math.min(near, dist(x.x, x.y, tx, ty));
      if (near > 5) return 0;
      // prefer squares between enemies and our units
      const toward = enemies.length ? (side === 0 ? ty >= u.y : ty <= u.y) : false;
      return (toward ? 2.2 : 0.8) + (e.row ? 1 : 0);
    }
    case "summon": {
      let near = 99;
      for (const x of enemies) near = Math.min(near, dist(x.x, x.y, tx, ty));
      return 4 + Math.max(0, 6 - near) * 0.4;
    }
    case "mark": {
      const t = unitAt(state, tx, ty);
      if (!t) return 0;
      let shooters = 0;
      for (const o of state.units) if (o.side === side && dist(o.x, o.y, t.x, t.y) <= effRange(state, o) + effMove(state, o)) shooters++;
      return shooters ? unitValue(t) * 0.06 * Math.min(3, shooters) + (fxOf(t).stealth ? 3 : 0) : 0;
    }
    case "strike":
    case "blast":
    case "chain":
    case "line": {
      let v = 0;
      const hitTarget = (t, mult, extra = 0) => {
        const h = expectedHit(state, u, t, { mult, magic: true, ability: true });
        const val = unitValue(t);
        v += (h.ev / t.maxHp) * val + h.killP * val * P.killBonus * 0.8 + extra;
      };
      if (e.type === "line") {
        const dx = Math.sign(tx - u.x), dy = Math.sign(ty - u.y);
        for (let i = 1; i <= e.length; i++) {
          const o = unitAt(state, u.x + dx * i, u.y + dy * i);
          if (o && o.side !== side) hitTarget(o, e.mult, 2);
        }
        return v;
      }
      const t = unitAt(state, tx, ty);
      if (!t) return 0;
      hitTarget(t, e.mult || 1, (e.slow ? 3 : 0) + (e.stun ? 5 : 0) + (e.burn ? 1.5 : 0));
      if (e.type === "blast") for (const o of adjacentUnits(state, tx, ty)) if (o.side !== side) hitTarget(o, (e.mult || 1) * e.splash / 100, 1);
      if (e.type === "chain") {
        let n = 0;
        for (const o of enemies) if (o.id !== t.id && dist(o.x, o.y, t.x, t.y) <= e.jumpRange && n < e.jumps) { hitTarget(o, e.falloff[n + 1] / 100); n++; }
      }
      return v;
    }
  }
  return 0;
}

// ------------------------------------------------------------------ choosing actions
function candidates(state, side, P, rng) {
  const tc = buildThreats(state, side, P);
  const out = [];
  const mine = unitsOf(state, side);
  if (!state.acts.attacked) {
    for (const u of mine) {
      for (const t of attackTargets(state, u)) out.push({ action: { type: "attack", unit: u.id, target: t.id }, v: attackValue(state, u, t, P, tc) * (t.structure ? 0.5 : 1) + 0.5 });
    }
  }
  if (!state.acts.moved) {
    const attackNow = bestAttackNow(state, side, P, tc);
    for (const u of mine) {
      const reach = legalMoves(state, u);
      if (!reach.size) continue;
      const base = posScore(state, tc, u, u.x, u.y, P);
      for (const n of reach.values()) {
        let v = posScore(state, tc, u, n.x, n.y, P) - base;
        const after = bestAttackFrom(state, u, n.x, n.y, n.d, P, tc);
        // moving is good if it creates a better attack than the one already available
        if (after > attackNow) v += (after - attackNow) * 0.95;
        out.push({ action: { type: "move", unit: u.id, x: n.x, y: n.y }, v });
      }
    }
  }
  if (!state.acts.ability && P.abilities > 0) {
    for (const u of mine) {
      if (abilityBlock(state, u)) continue;
      if (P.abilities < 1 && rng() > P.abilities) continue;
      for (const p of abilityTargets(state, u)) {
        const v = abilityValue(state, u, p.x, p.y, P, tc);
        if (v > 0) out.push({ action: { type: "ability", unit: u.id, x: p.x, y: p.y }, v });
      }
    }
  }
  return { list: out, tc };
}

/** Value of the opponent's best single attack against `side` (for the Expert look-ahead). */
function opponentBestReply(state, side, P) {
  const enemy = 1 - side;
  const fake = cloneState(state);
  fake.active = enemy;
  fake.acts = { moved: null, moveDist: 0, attacked: null, ability: null, bonusMove: {} };
  let best = 0;
  for (const e of unitsOf(fake, enemy)) {
    if (e.st.stun) continue;
    const tiles = [[e.x, e.y, 0]];
    for (const n of legalMoves(fake, e).values()) tiles.push([n.x, n.y, n.d]);
    const ox = e.x, oy = e.y;
    for (const [x, y, d] of tiles) {
      if (d > 0 && udef(e).speed === "slow") continue;
      e.x = x; e.y = y;
      fake.acts.moved = d > 0 ? e.id : null;
      fake.acts.moveDist = d;
      for (const t of fake.units) {
        if (t.side !== side || !canTarget(fake, e, t)) continue;
        const h = expectedHit(fake, e, t);
        const val = unitValue(t);
        // only kills really change the game; chip damage is already in the move scores
        best = Math.max(best, h.killP * val + (h.ev / t.maxHp) * val * 0.25);
      }
    }
    e.x = ox; e.y = oy;
  }
  return best;
}

/** Expected-value simulation of one action (attacks use a medium roll). */
function simulate(state, action) {
  const s = cloneState(state);
  const rng = () => 0.5; // a medium roll (4) for planning; real rolls come from the dice
  const r = applyAction(s, action, rng);
  return r.ok ? s : null;
}

/** The AI's next action for `side`, or { type: "end" } when nothing is worth doing. */
export function nextAction(state, side, difficulty, rng) {
  const P = PROFILES[difficulty] || PROFILES.normal;
  if (state.phase !== "battle" || state.active !== side) return null;
  const { list } = candidates(state, side, P, rng);
  for (const c of list) c.score = c.v * (1 + (rng() * 2 - 1) * P.noise) + (rng() - 0.5) * P.noise;
  list.sort((a, b) => b.score - a.score);
  if (P.look && list.length) {
    const before = opponentBestReply(state, side, P);
    for (const c of list.slice(0, P.look)) {
      if (c.action.type === "attack") continue; // attacks can't be simulated without the roll; keep their score
      const s = simulate(state, c.action);
      if (!s) continue;
      const after = opponentBestReply(s, side, P);
      c.score -= Math.max(0, after - before) * 0.5;
    }
    list.sort((a, b) => b.score - a.score);
  }
  const best = list[0];
  if (!best || best.score <= 0.05) return { type: "end" };
  return best.action;
}

/** Plays a whole AI turn synchronously (for tests and fast simulation). */
export function playTurn(state, side, difficulty, rng, maxSteps = 8) {
  const all = [];
  for (let i = 0; i < maxSteps; i++) {
    const a = nextAction(state, side, difficulty, rng);
    if (!a) break;
    const r = applyAction(state, a, rng);
    if (!r.ok) { applyAction(state, { type: "end" }, rng); break; }
    all.push(...r.events);
    if (a.type === "end" || state.phase !== "battle" || state.active !== side) return all;
  }
  if (state.phase === "battle" && state.active === side) all.push(...applyAction(state, { type: "end" }, rng).events);
  return all;
}
