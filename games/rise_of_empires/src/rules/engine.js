/*
 * RISE OF EMPIRES match engine. Pure rules, no rendering, no networking.
 *
 * The same file runs in the browser (single player) and in the Supabase Edge
 * Function (online matches), so both always agree on what is legal. A match is a
 * plain JSON object (state); applyAction() checks an action, changes the state and
 * returns the list of events the client animates.
 *
 * Turn structure (each player, alternating):
 *   - one MOVE   (one unit, up to its Movement, along a legal path)
 *   - one ATTACK (one unit; may be the unit that moved)
 *   - one ABILITY (one unit with an active ability that's off cooldown)
 *   in any order, then END TURN. Each can be skipped.
 *
 * Durations are counted in "plies" (single player turns): an effect with dur 2 that
 * starts on your turn lasts through the enemy's turn and ends when your next turn
 * starts. state.turn counts plies from 1.
 */
import { UNIT_BY_ID, DICE } from "../data/units.js";
import { BOARD_SIZE, DEPLOY_ROWS } from "../data/maps.js";
import { unitStats, validateArmy } from "./army.js";
import { d6 } from "./rng.js";
import { dist, key, reachable, pathTo, inBounds, DIRS } from "./grid.js";
import {
  udef, fxOf, modsOf, unitAt, structureAt, occupied, unitById, targetById, adjacentUnits, immune,
  effMove, effRange, hiddenFrom, finalRoll, computeHit,
} from "./combat.js";

export const ENGINE_VERSION = 1;
/** A battle that reaches this many plies (single turns) ends in a draw. */
export const MAX_PLIES = 200;

// ------------------------------------------------------------------ creation
/**
 * players: [{ faction, army: [unitId,...], name }, {...}]. Side 0 deploys on rows 0-1,
 * side 1 on rows 8-9.
 */
export function createMatch({ mapId, players, size = BOARD_SIZE }) {
  return {
    v: ENGINE_VERSION,
    mapId,
    size,
    phase: "deploy",
    players: players.map((p, side) => ({ side, faction: p.faction, name: p.name || `Player ${side + 1}`, army: p.army.slice(), deployed: false })),
    units: [],
    structures: [],
    fallen: [],
    turn: 0,
    active: 0,
    firstSide: null,
    acts: freshActs(),
    winner: null,
    endReason: null,
    nextId: 1,
    kills: [0, 0],
    lastActions: [],
  };
}

function freshActs() {
  return { moved: null, moveDist: 0, attacked: null, ability: null, bonusMove: {} };
}

export function deployRows(state, side) {
  const rows = [];
  for (let i = 0; i < DEPLOY_ROWS; i++) rows.push(side === 0 ? i : state.size - 1 - i);
  return rows;
}

export function inDeployZone(state, side, x, y) {
  return inBounds(state.size, x, y) && deployRows(state, side).includes(y);
}

function makeUnit(state, side, type, x, y, extra = {}) {
  const s = unitStats(type, state.players[side].faction);
  const u = {
    id: (side === 0 ? "a" : "b") + state.nextId++,
    type, side, x, y,
    hp: s.hp, maxHp: s.hp, atk: s.atk, def: s.def, move: s.move, range: s.range, minRange: s.minRange,
    readyAt: 0, st: { buffs: [] }, ...extra,
  };
  return u;
}

/** placements: [{ type, x, y }] — must use exactly the side's army. Returns an error message or "". */
export function validateDeployment(state, side, placements) {
  if (state.phase !== "deploy") return "Deployment is over.";
  const p = state.players[side];
  if (!p) return "Unknown side.";
  if (!Array.isArray(placements)) return "Bad deployment.";
  if (placements.length !== p.army.length) return "Deploy every unit in your army before confirming.";
  const want = {};
  for (const id of p.army) want[id] = (want[id] || 0) + 1;
  const seen = new Set();
  for (const pl of placements) {
    if (!pl || typeof pl.type !== "string" || !Number.isInteger(pl.x) || !Number.isInteger(pl.y)) return "Bad deployment.";
    if (!want[pl.type]) return "That unit isn't in your army.";
    want[pl.type]--;
    if (!inDeployZone(state, side, pl.x, pl.y)) return "Units can only be placed in your deployment zone.";
    const k = key(pl.x, pl.y);
    if (seen.has(k)) return "Two units can't share a square.";
    seen.add(k);
  }
  return "";
}

export function applyDeployment(state, side, placements) {
  const err = validateDeployment(state, side, placements);
  if (err) throw new Error(err);
  state.units = state.units.filter((u) => u.side !== side);
  for (const pl of placements) state.units.push(makeUnit(state, side, pl.type, pl.x, pl.y));
  state.players[side].deployed = true;
}

/** Both sides deployed: reveal, pick the first player at random, start turn 1. */
export function startBattle(state, rng, firstSide = null) {
  if (state.phase !== "deploy") throw new Error("Battle already started.");
  if (!state.players.every((p) => p.deployed)) throw new Error("Both armies must be deployed.");
  state.phase = "battle";
  state.firstSide = firstSide === 0 || firstSide === 1 ? firstSide : (rng() < 0.5 ? 0 : 1);
  state.active = state.firstSide;
  state.turn = 1;
  const events = [{ t: "start", first: state.firstSide }];
  beginTurn(state, events);
  return events;
}

/** A copy of the state with the opponent's deployment hidden (for the deploy phase online). */
export function redactForSide(state, side) {
  if (state.phase !== "deploy") return state;
  const s = JSON.parse(JSON.stringify(state));
  s.units = s.units.filter((u) => u.side === side);
  return s;
}

// ------------------------------------------------------------------ queries
export function unitsOf(state, side) {
  return state.units.filter((u) => u.side === side);
}

export function armyAlive(state, side) {
  return state.units.filter((u) => u.side === side && !u.summoned).length;
}

function canStepThrough(state, u, x, y) {
  const f = fxOf(u);
  const flying = udef(u).tags.includes("flying");
  const s = structureAt(state, x, y);
  if (s && !flying) return false;
  const o = unitAt(state, x, y);
  if (o && !flying && !f.phase) return false;
  return true;
}

/** Squares the unit could move to right now: Map(key -> {x,y,d}). Empty map if it can't move. */
export function legalMoves(state, unitOrId) {
  const u = typeof unitOrId === "string" ? unitById(state, unitOrId) : unitOrId;
  const empty = new Map();
  empty._all = new Map();
  if (!u || state.phase !== "battle" || u.side !== state.active) return empty;
  if (state.acts.moved) return empty;
  if (u.bornTurn === state.turn) return empty;
  const budget = effMove(state, u);
  if (budget <= 0) return empty;
  return reachable(state.size, u.x, u.y, budget, (x, y) => canStepThrough(state, u, x, y), (x, y) => !occupied(state, x, y));
}

/** Why a unit can't attack (or "" if it can, ignoring targets). */
export function attackBlock(state, u) {
  if (state.phase !== "battle") return "The battle hasn't started.";
  if (u.side !== state.active) return "It's not your turn.";
  if (state.acts.attacked) return "You already attacked this turn.";
  if (u.bornTurn === state.turn) return "Summoned units can't act on the turn they appear.";
  if (u.st.stun && !immune(u, "stun")) return "This unit is Stunned.";
  if (udef(u).speed === "slow" && state.acts.moved === u.id) return "Slow units can't attack after moving.";
  return "";
}

export function canTarget(state, u, t, from = null) {
  if (!t || t.side === u.side) return false;
  const ux = from ? from.x : u.x, uy = from ? from.y : u.y;
  const d = dist(ux, uy, t.x, t.y);
  if (d < (u.minRange || 1) || d > effRange(state, u)) return false;
  if (hiddenFrom(state, from ? { ...u, x: ux, y: uy } : u, t)) return false;
  return true;
}

/** Enemy units and structures this unit can attack now. */
export function attackTargets(state, unitOrId) {
  const u = typeof unitOrId === "string" ? unitById(state, unitOrId) : unitOrId;
  if (!u || attackBlock(state, u)) return [];
  const out = [];
  for (const t of state.units) if (canTarget(state, u, t)) out.push(t);
  for (const s of state.structures) if (canTarget(state, u, s)) out.push(s);
  return out;
}

export function abilityInfo(u) {
  const a = udef(u).ability;
  return a.kind === "active" ? a : null;
}

export function abilityBlock(state, u) {
  const a = abilityInfo(u);
  if (!a) return "This unit's ability is passive.";
  if (state.phase !== "battle") return "The battle hasn't started.";
  if (u.side !== state.active) return "It's not your turn.";
  if (state.acts.ability) return "You already used an ability this turn.";
  if (u.bornTurn === state.turn) return "Summoned units can't act on the turn they appear.";
  if (u.st.stun && !immune(u, "stun")) return "This unit is Stunned.";
  if (u.readyAt > state.turn) return `Ready in ${Math.ceil((u.readyAt - state.turn) / 2)} turn(s).`;
  if (a.effect.type === "summon") {
    const max = a.effect.max || 1;
    const alive = state.units.filter((x) => x.side === u.side && x.summoned && x.summoner === u.id).length;
    if (alive >= max) return `Already ${max} summoned.`;
  }
  return "";
}

/** Squares the ability can be aimed at: [{x,y}] (self abilities return the unit's own square). */
export function abilityTargets(state, unitOrId) {
  const u = typeof unitOrId === "string" ? unitById(state, unitOrId) : unitOrId;
  if (!u || abilityBlock(state, u)) return [];
  const a = abilityInfo(u);
  const out = [];
  switch (a.target) {
    case "self":
      out.push({ x: u.x, y: u.y });
      break;
    case "ally":
      for (const o of state.units) if (o.side === u.side && dist(u.x, u.y, o.x, o.y) <= a.range ) out.push({ x: o.x, y: o.y, id: o.id });
      break;
    case "enemy":
      for (const o of state.units) if (o.side !== u.side && dist(u.x, u.y, o.x, o.y) <= a.range && !hiddenFrom(state, u, o)) out.push({ x: o.x, y: o.y, id: o.id });
      break;
    case "empty":
      for (let x = 0; x < state.size; x++) for (let y = 0; y < state.size; y++) {
        const d = dist(u.x, u.y, x, y);
        if (d >= 1 && d <= a.range && !occupied(state, x, y)) out.push({ x, y });
      }
      break;
    case "dir":
      for (const [dx, dy] of DIRS) if (inBounds(state.size, u.x + dx, u.y + dy)) out.push({ x: u.x + dx, y: u.y + dy });
      break;
  }
  return out;
}

/** Squares hit by an ability aimed at (tx,ty), for highlighting. */
export function abilityArea(state, u, tx, ty) {
  const a = abilityInfo(u);
  if (!a) return [];
  const e = a.effect;
  const sq = [];
  if (e.type === "blast") {
    sq.push([tx, ty]);
    for (const [dx, dy] of DIRS) if (inBounds(state.size, tx + dx, ty + dy)) sq.push([tx + dx, ty + dy]);
  } else if (e.type === "line") {
    const dx = Math.sign(tx - u.x), dy = Math.sign(ty - u.y);
    for (let i = 1; i <= e.length; i++) if (inBounds(state.size, u.x + dx * i, u.y + dy * i)) sq.push([u.x + dx * i, u.y + dy * i]);
  } else if (e.type === "buff") {
    for (const o of state.units) if (o.side === u.side && (e.includeSelf || o.id !== u.id) && dist(u.x, u.y, o.x, o.y) <= e.area) sq.push([o.x, o.y]);
  } else if (e.type === "heal" && e.radius) {
    for (const o of state.units) if (o.side === u.side && dist(tx, ty, o.x, o.y) <= e.radius) sq.push([o.x, o.y]);
  } else if (e.type === "build" && e.row) {
    for (const dx of [-1, 0, 1]) if (inBounds(state.size, tx + dx, ty) && !occupied(state, tx + dx, ty)) sq.push([tx + dx, ty]);
  } else sq.push([tx, ty]);
  return sq;
}

// ------------------------------------------------------------------ actions
/**
 * Applies one action for the active side. action:
 *   { type: "move", unit, x, y }
 *   { type: "attack", unit, target }               target = unit or structure id
 *   { type: "ability", unit, x, y }                aimed square (ignored for self abilities)
 *   { type: "end" }
 *   { type: "resign", side }                       any time during the battle
 *   { type: "draw" }                               both players agreed (checked by the caller)
 * Returns { ok, error, events }. On error the state is unchanged.
 */
export function applyAction(state, action, rng) {
  const events = [];
  const fail = (error) => ({ ok: false, error, events: [] });
  if (!action || typeof action.type !== "string") return fail("Bad action.");
  if (action.type === "resign") {
    if (state.phase === "over") return fail("The match is over.");
    const side = action.side;
    if (side !== 0 && side !== 1) return fail("Bad action.");
    finish(state, 1 - side, "resign", events);
    return { ok: true, events };
  }
  if (action.type === "draw") {
    if (state.phase === "over") return fail("The match is over.");
    finish(state, null, "draw", events);
    return { ok: true, events };
  }
  if (action.type === "forfeit") {
    if (state.phase === "over") return fail("The match is over.");
    finish(state, 1 - action.side, "disconnect", events);
    return { ok: true, events };
  }
  if (state.phase !== "battle") return fail("The battle isn't in progress.");
  let r;
  switch (action.type) {
    case "move": r = doMove(state, action, events); break;
    case "attack": r = doAttack(state, action, rng, events); break;
    case "ability": r = doAbility(state, action, rng, events); break;
    case "end": r = doEnd(state, events); break;
    default: return fail("Unknown action.");
  }
  if (r) return fail(r);
  if (state.phase === "battle") checkVictory(state, events);
  state.lastActions = events.slice(0, 40);
  return { ok: true, events };
}

function doMove(state, a, events) {
  const u = unitById(state, a.unit);
  if (!u) return "That unit isn't on the battlefield.";
  if (u.side !== state.active) return "That's not your unit.";
  if (state.acts.moved) return "You already moved a unit this turn.";
  if (!Number.isInteger(a.x) || !Number.isInteger(a.y)) return "Bad destination.";
  const reach = legalMoves(state, u);
  if (!reach.has(key(a.x, a.y))) return "That unit can't move there.";
  const path = pathTo(reach, a.x, a.y);
  const from = { x: u.x, y: u.y };
  u.x = a.x;
  u.y = a.y;
  state.acts.moved = u.id;
  state.acts.moveDist = path.length;
  events.push({ t: "move", unit: u.id, from, path });
  const f = fxOf(u);
  if (f.afterMoveAdj) {
    const hits = adjacentUnits(state, u.x, u.y).filter((e) => e.side !== u.side);
    if (hits.length) events.push({ t: "fx", kind: "scythe", unit: u.id });
    for (const e of hits) damage(state, e, f.afterMoveAdj, u, events, { kind: "scythe" });
  }
  return "";
}

/** Rolls the die for an attacker. Fast units re-roll a natural 1 once. */
function rollFor(state, att, tgt, rng) {
  const natural = d6(rng);
  let nat = natural, reroll = null;
  if (natural === 1 && udef(att).speed === "fast") { reroll = d6(rng); nat = reroll; }
  const { roll, shielded } = finalRoll(state, att, tgt, nat);
  return { natural, reroll, roll, bonus: roll - nat + (shielded ? 1 : 0), shielded };
}

function doAttack(state, a, rng, events) {
  const u = unitById(state, a.unit);
  if (!u) return "That unit isn't on the battlefield.";
  if (u.side !== state.active) return "That's not your unit.";
  const block = attackBlock(state, u);
  if (block) return block;
  const t = targetById(state, a.target);
  if (!t) return "That target isn't on the battlefield.";
  if (t.side === u.side) return "You can't attack your own units.";
  if (!canTarget(state, u, t)) {
    if (!t.structure && hiddenFrom(state, u, t)) return "That unit is hidden. Get within 2 squares or Mark it.";
    return "That target is out of range.";
  }
  state.acts.attacked = u.id;
  const f = fxOf(u);
  if (f.hitAndRun && !state.acts.moved) state.acts.bonusMove[u.id] = f.hitAndRun;
  if (f.stealth) u.st.revealed = { exp: state.turn + 2 };
  const r = rollFor(state, u, t, rng);
  const hit = computeHit(state, u, t, r.roll);
  events.push({ t: "attack", unit: u.id, target: t.id, ranged: dist(u.x, u.y, t.x, t.y) > 1 });
  events.push({ t: "roll", unit: u.id, target: t.id, ...r, kind: hit.kind, label: hit.label, dmg: hit.dmg, basic: hit.basic, pct: hit.pct, mods: hit.mods, evaded: hit.evaded });
  if (hit.evaded) {
    events.push({ t: "evade", unit: t.id });
    return "";
  }
  const tx = t.x, ty = t.y;
  const dealt = damage(state, t, hit.dmg, u, events, { kind: hit.kind, roll: r.roll });
  if (f.lifesteal && dealt > 0) heal(state, u, Math.round(dealt * f.lifesteal / 100), events, "lifesteal", false);
  if (t.hp > 0 && !t.structure) onHitEffects(state, u, t, r.roll, events);
  // secondary hits
  if (f.splash) splashAround(state, u, tx, ty, r.roll, f.splash, events, t.id);
  if (f.sweep) {
    for (const e of adjacentUnits(state, u.x, u.y)) if (e.side !== u.side && e.id !== t.id) secondaryHit(state, u, e, r.roll, f.sweep, events, "sweep");
  }
  if (f.pierceLine) {
    const dx = Math.sign(tx - u.x), dy = Math.sign(ty - u.y);
    const ddx = Math.abs(tx - u.x) >= Math.abs(ty - u.y) ? dx : 0;
    const ddy = ddx ? 0 : dy;
    const behind = unitAt(state, tx + ddx, ty + ddy);
    if (behind && behind.side !== u.side) secondaryHit(state, u, behind, r.roll, f.pierceLine, events, "pierce");
  }
  return "";
}

function onHitEffects(state, u, t, roll, events) {
  const f = fxOf(u);
  if (f.burn) applyBurn(state, u, t, f.burn, events);
  if (f.slow) applySlow(state, t, f.slow, events);
  if (f.sunder) {
    const cur = t.st.sunder ? t.st.sunder.amount : 0;
    t.st.sunder = { amount: Math.min(f.sunder.max, cur + f.sunder.amount), exp: state.turn + f.sunder.dur };
    events.push({ t: "status", unit: t.id, status: "sunder", value: t.st.sunder.amount });
  }
  if (f.stunOnRoll && roll >= f.stunOnRoll) applyStun(state, t, 2, events);
  if (f.push) push(state, u, t, f.push, events);
  if (f.charge && f.charge.push && state.acts.moved === u.id && state.acts.moveDist >= f.charge.min) push(state, u, t, f.charge.push, events);
}

function applyBurn(state, src, t, burn, events) {
  if (t.structure || immune(t, "burn")) return;
  const bonus = modsOf(state, src.side).burnBonus || 0;
  const dmg = burn.dmg + bonus;
  const cur = t.st.burn;
  t.st.burn = { dmg: Math.max(dmg, cur ? cur.dmg : 0), ticks: Math.max(burn.ticks, cur ? cur.ticks : 0) };
  events.push({ t: "status", unit: t.id, status: "burn", value: t.st.burn.dmg });
}

function applySlow(state, t, slow, events) {
  if (t.structure || immune(t, "slow")) return;
  t.st.slow = { move: slow.move, weaken: slow.weaken || 0, exp: state.turn + (slow.dur || 2) };
  events.push({ t: "status", unit: t.id, status: "slow", value: slow.move });
}

function applyStun(state, t, dur, events) {
  if (t.structure || immune(t, "stun") || t.hp <= 0) return;
  t.st.stun = { exp: state.turn + dur };
  events.push({ t: "status", unit: t.id, status: "stun" });
}

/** Knocks t away from the attacker, one square at a time, stopping at anything in the way. */
function push(state, att, t, n, events) {
  if (t.structure || t.hp <= 0 || immune(t, "push")) return;
  let dx = Math.sign(t.x - att.x), dy = Math.sign(t.y - att.y);
  if (Math.abs(t.x - att.x) >= Math.abs(t.y - att.y)) dy = 0; else dx = 0;
  if (!dx && !dy) return;
  const from = { x: t.x, y: t.y };
  for (let i = 0; i < n; i++) {
    const nx = t.x + dx, ny = t.y + dy;
    if (!inBounds(state.size, nx, ny) || occupied(state, nx, ny)) break;
    t.x = nx;
    t.y = ny;
  }
  if (t.x !== from.x || t.y !== from.y) events.push({ t: "push", unit: t.id, from, to: { x: t.x, y: t.y } });
}

function secondaryHit(state, u, e, roll, pct, events, kind, opts = {}) {
  if (!e || e.hp <= 0) return 0;
  const h = computeHit(state, u, e, roll, { ...opts });
  if (h.evaded) { events.push({ t: "evade", unit: e.id }); return 0; }
  const dmg = Math.max(1, Math.round(h.dmg * pct / 100));
  return damage(state, e, dmg, u, events, { kind, secondary: true });
}

function splashAround(state, u, x, y, roll, pct, events, skipId, opts = {}) {
  const hits = [];
  for (const [dx, dy] of DIRS) {
    const e = unitAt(state, x + dx, y + dy);
    if (e && e.side !== u.side && e.id !== skipId) hits.push(e);
  }
  for (const e of hits) secondaryHit(state, u, e, roll, pct, events, "splash", opts);
  return hits;
}

/** Applies damage; removes the unit or structure at 0 health. Returns damage dealt. */
function damage(state, t, amount, src, events, info = {}) {
  if (!t || t.hp <= 0) return 0;
  const dealt = Math.min(t.hp, Math.max(0, Math.round(amount)));
  t.hp -= dealt;
  if (dealt > 0 && src) state.lastDamageTurn = state.turn;
  events.push({ t: "damage", unit: t.id, amount: dealt, hp: t.hp, maxHp: t.maxHp, src: src ? src.id : null, ...info });
  if (t.hp <= 0) {
    t.hp = 0;
    if (t.structure) {
      state.structures = state.structures.filter((s) => s.id !== t.id);
      events.push({ t: "destroyed", unit: t.id, kind: t.kind });
    } else {
      state.units = state.units.filter((x) => x.id !== t.id);
      state.fallen.push({ id: t.id, type: t.type, side: t.side, summoned: !!t.summoned, turn: state.turn });
      if (src && src.side !== undefined && src.side !== t.side && !t.summoned) state.kills[src.side]++;
      events.push({ t: "defeat", unit: t.id, type: t.type, side: t.side });
      // summons crumble when their summoner falls? No: they stay until they expire.
    }
  }
  return dealt;
}

function heal(state, u, amount, events, kind = "heal", useFaction = true, healer = null) {
  if (!u || u.hp <= 0 || u.structure) return 0;
  let amt = amount;
  if (useFaction && healer) amt = Math.round(amount * (1 + (modsOf(state, healer.side).healPct || 0) / 100));
  const before = u.hp;
  u.hp = Math.min(u.maxHp, u.hp + Math.max(0, amt));
  const healed = u.hp - before;
  if (healed > 0) events.push({ t: "heal", unit: u.id, amount: healed, hp: u.hp, maxHp: u.maxHp, kind });
  return healed;
}

function doAbility(state, a, rng, events) {
  const u = unitById(state, a.unit);
  if (!u) return "That unit isn't on the battlefield.";
  if (u.side !== state.active) return "That's not your unit.";
  const block = abilityBlock(state, u);
  if (block) return block;
  const ab = abilityInfo(u);
  const e = ab.effect;
  let tx = a.x, ty = a.y;
  if (ab.target === "self") { tx = u.x; ty = u.y; }
  if (!Number.isInteger(tx) || !Number.isInteger(ty)) return "Choose a target square.";
  const valid = abilityTargets(state, u).some((p) => p.x === tx && p.y === ty);
  if (!valid) return "That's not a valid target for this ability.";
  state.acts.ability = u.id;
  u.readyAt = state.turn + 2 * ((ab.cooldown || 0) + 1);
  events.push({ t: "ability", unit: u.id, ability: ab.name, kind: e.type, x: tx, y: ty });
  const T = state.turn;
  const magic = udef(u).tags.includes("magic");
  switch (e.type) {
    case "buff": {
      for (const o of state.units) {
        if (o.side !== u.side) continue;
        if (o.id === u.id ? !e.includeSelf : dist(u.x, u.y, o.x, o.y) > e.area) continue;
        o.st.buffs = (o.st.buffs || []).filter((b) => b.src !== u.type);
        o.st.buffs.push({ src: u.type, def: e.def || 0, roll: e.roll || 0, dmgPct: e.dmgPct || 0, exp: T + e.dur });
        events.push({ t: "status", unit: o.id, status: "buff", value: e.def || e.roll });
      }
      break;
    }
    case "aim":
      u.st.aim = { roll: e.roll, exp: T + e.dur };
      events.push({ t: "status", unit: u.id, status: "aim", value: e.roll });
      break;
    case "heal": {
      const tgt = unitAt(state, tx, ty);
      const group = e.radius ? state.units.filter((o) => o.side === u.side && dist(tx, ty, o.x, o.y) <= e.radius) : [tgt];
      for (const o of group) {
        if (!o) continue;
        heal(state, o, e.amount, events, "heal", true, u);
        if (e.def) {
          o.st.buffs = (o.st.buffs || []).filter((b) => b.src !== u.type);
          o.st.buffs.push({ src: u.type, def: e.def, roll: 0, dmgPct: 0, exp: T + e.dur });
        }
        if (e.regen) {
          const amt = Math.round(e.regen.amount * (1 + (modsOf(state, u.side).healPct || 0) / 100));
          o.st.regen = { amount: amt, exp: T + e.regen.dur };
          events.push({ t: "status", unit: o.id, status: "regen", value: amt });
        }
      }
      break;
    }
    case "build": {
      const squares = e.row ? [-1, 0, 1].map((dx) => [tx + dx, ty]) : [[tx, ty]];
      for (const [x, y] of squares) {
        if (!inBounds(state.size, x, y) || occupied(state, x, y)) continue;
        const s = { id: "s" + state.nextId++, structure: true, kind: e.structure, side: u.side, x, y, hp: e.hp, maxHp: e.hp, def: e.def, expires: T + e.dur };
        state.structures.push(s);
        events.push({ t: "build", unit: s.id, kind: s.kind, x, y, side: u.side, hp: s.hp });
      }
      break;
    }
    case "summon": {
      const dur = e.dur + (modsOf(state, u.side).summonDur || 0);
      const s = makeUnit(state, u.side, e.unit, tx, ty, { summoned: true, summoner: u.id, expires: T + dur, bornTurn: T });
      state.units.push(s);
      events.push({ t: "summon", unit: s.id, type: s.type, x: tx, y: ty, side: u.side, unitState: { ...s } });
      break;
    }
    case "mark": {
      const t = unitAt(state, tx, ty);
      t.st.mark = { pct: e.pct, exp: T + e.dur };
      events.push({ t: "status", unit: t.id, status: "mark", value: e.pct });
      break;
    }
    case "strike": {
      const t = unitAt(state, tx, ty);
      const r = rollFor(state, u, t, rng);
      const h = computeHit(state, u, t, r.roll, { mult: e.mult, magic, ability: true });
      events.push({ t: "roll", unit: u.id, target: t.id, ...r, kind: h.kind, label: h.label, dmg: h.dmg, basic: h.basic, pct: h.pct, mods: h.mods, evaded: h.evaded, ability: ab.name });
      if (h.evaded) { events.push({ t: "evade", unit: t.id }); break; }
      damage(state, t, h.dmg, u, events, { kind: h.kind, roll: r.roll, ability: true });
      if (t.hp > 0) {
        if (e.slow) applySlow(state, t, e.slow, events);
        if (e.push) push(state, u, t, e.push, events);
        if (e.stun) applyStun(state, t, e.stun, events);
      }
      break;
    }
    case "blast": {
      const t = unitAt(state, tx, ty);
      const r = rollFor(state, u, t, rng);
      const h = computeHit(state, u, t, r.roll, { mult: e.mult, magic, ability: true });
      events.push({ t: "roll", unit: u.id, target: t.id, ...r, kind: h.kind, label: h.label, dmg: h.dmg, basic: h.basic, pct: h.pct, mods: h.mods, evaded: h.evaded, ability: ab.name });
      const splashed = [];
      for (const [dx, dy] of DIRS) {
        const o = unitAt(state, tx + dx, ty + dy);
        if (o && o.side !== u.side) splashed.push(o);
      }
      if (!h.evaded) damage(state, t, h.dmg, u, events, { kind: h.kind, roll: r.roll, ability: true });
      else events.push({ t: "evade", unit: t.id });
      if (t.hp > 0 && !h.evaded && e.burn) applyBurn(state, u, t, e.burn, events);
      for (const o of splashed) {
        secondaryHit(state, u, o, r.roll, e.splash, events, "splash", { mult: e.mult, magic, ability: true });
        if (o.hp > 0 && e.burn) applyBurn(state, u, o, e.burn, events);
      }
      break;
    }
    case "chain": {
      const first = unitAt(state, tx, ty);
      const r = rollFor(state, u, first, rng);
      const h0 = computeHit(state, u, first, r.roll, { magic, ability: true });
      events.push({ t: "roll", unit: u.id, target: first.id, ...r, kind: h0.kind, label: h0.label, dmg: h0.dmg, basic: h0.basic, pct: h0.pct, mods: h0.mods, evaded: h0.evaded, ability: ab.name });
      const chain = [first];
      let last = first;
      for (let j = 0; j < e.jumps; j++) {
        const next = state.units
          .filter((o) => o.side !== u.side && !chain.includes(o) && dist(last.x, last.y, o.x, o.y) <= e.jumpRange)
          .sort((p, q) => dist(last.x, last.y, p.x, p.y) - dist(last.x, last.y, q.x, q.y) || p.hp - q.hp || (p.id < q.id ? -1 : 1))[0];
        if (!next) break;
        chain.push(next);
        last = next;
      }
      events.push({ t: "chain", unit: u.id, targets: chain.map((c) => c.id), points: chain.map((c) => [c.x, c.y]) });
      chain.forEach((o, i) => secondaryHit(state, u, o, r.roll, e.falloff[i], events, i ? "chain" : h0.kind, { magic, ability: true }));
      break;
    }
    case "line": {
      const dx = Math.sign(tx - u.x), dy = Math.sign(ty - u.y);
      const victims = [];
      for (let i = 1; i <= e.length; i++) {
        const o = unitAt(state, u.x + dx * i, u.y + dy * i);
        if (o && o.side !== u.side) victims.push(o);
      }
      const r = rollFor(state, u, victims[0] || u, rng);
      events.push({ t: "roll", unit: u.id, target: victims[0] ? victims[0].id : null, ...r, kind: DICE[r.roll].kind, label: DICE[r.roll].label, dmg: 0, ability: ab.name });
      events.push({ t: "line", unit: u.id, dir: [dx, dy], length: e.length });
      for (const o of victims) {
        secondaryHit(state, u, o, r.roll, 100, events, "breath", { mult: e.mult, magic: true, ability: true });
        if (o.hp > 0 && e.burn) applyBurn(state, u, o, e.burn, events);
      }
      break;
    }
    default:
      return "Unknown ability.";
  }
  return "";
}

function doEnd(state, events) {
  events.push({ t: "end", side: state.active, turn: state.turn });
  if (state.turn >= MAX_PLIES) {
    finish(state, null, "turn_limit", events);
    return "";
  }
  state.turn += 1;
  state.active = 1 - state.active;
  beginTurn(state, events);
  return "";
}

/** Start-of-turn upkeep: expire effects, burn, regenerate, remove expired summons and terrain. */
function beginTurn(state, events) {
  const T = state.turn;
  state.acts = freshActs();
  for (const u of state.units) {
    const st = u.st;
    for (const k of ["slow", "sunder", "stun", "mark", "regen", "revealed", "aim"]) if (st[k] && st[k].exp <= T) delete st[k];
    if (st.buffs && st.buffs.length) st.buffs = st.buffs.filter((b) => b.exp > T);
  }
  for (const s of state.structures.filter((x) => x.expires <= T)) {
    state.structures = state.structures.filter((x) => x.id !== s.id);
    events.push({ t: "expire", unit: s.id, kind: s.kind });
  }
  for (const u of state.units.filter((x) => x.summoned && x.expires <= T)) {
    state.units = state.units.filter((x) => x.id !== u.id);
    state.fallen.push({ id: u.id, type: u.type, side: u.side, summoned: true, turn: T });
    events.push({ t: "expire", unit: u.id, kind: "summon" });
  }
  events.push({ t: "turn", side: state.active, turn: T });
  const side = state.active;
  for (const u of state.units.filter((x) => x.side === side)) {
    if (u.st.burn) {
      const b = u.st.burn;
      damage(state, u, b.dmg, null, events, { kind: "burn" });
      b.ticks -= 1;
      if (b.ticks <= 0 || u.hp <= 0) delete u.st.burn;
      if (u.hp <= 0) continue;
    }
    const f = fxOf(u);
    if (f.regen && !u.st.burn && u.hp < u.maxHp) heal(state, u, f.regen, events, "regen", false);
    if (u.st.regen && u.hp < u.maxHp) heal(state, u, u.st.regen.amount, events, "regen", false);
  }
  for (const g of state.units.filter((x) => x.side === side && fxOf(x).auraHeal)) {
    const ah = fxOf(g).auraHeal;
    for (const o of state.units) if (o.side === side && o.id !== g.id && dist(g.x, g.y, o.x, o.y) <= ah.range && o.hp < o.maxHp) heal(state, o, ah.amount, events, "sanctuary", true, g);
  }
  checkVictory(state, events);
}

function checkVictory(state, events) {
  if (state.phase !== "battle") return;
  const a = armyAlive(state, 0), b = armyAlive(state, 1);
  if (a === 0 && b === 0) finish(state, null, "mutual", events);
  else if (a === 0) finish(state, 1, "eliminated", events);
  else if (b === 0) finish(state, 0, "eliminated", events);
}

function finish(state, winner, reason, events) {
  state.phase = "over";
  state.winner = winner;
  state.endReason = reason;
  events.push({ t: "over", winner, reason });
}

/** What the active player has already done this turn. */
export function actionStatus(state) {
  return { moved: !!state.acts.moved, attacked: !!state.acts.attacked, ability: !!state.acts.ability };
}

/** Checks both armies at match creation (used by the server and single player). */
export function validateArmies(players, ownedBySide = [null, null]) {
  for (let i = 0; i < players.length; i++) {
    const v = validateArmy(players[i].faction, players[i].army, ownedBySide[i]);
    if (!v.ok) return `Player ${i + 1}: ${v.error}`;
  }
  return "";
}

export function cloneState(state) {
  return JSON.parse(JSON.stringify(state));
}

export { UNIT_BY_ID };
