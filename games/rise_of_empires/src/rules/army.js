/*
 * Army building rules: budget, capacity, faction rosters, unlocks and copy limits.
 * Used by the Army Builder, the AI and the server (which re-checks every army).
 */
import { UNIT_BY_ID, STARTER_UNITS } from "../data/units.js";
import { FACTION_BY_ID, ARMY_BUDGET, armyCapacity, unitCost, factionCanUse, isStarterFor } from "../data/factions.js";

/** Is a unit available to this player for this faction? owned: Set of unlocked unit ids, or null = everything. */
export function unitAvailable(factionId, unitId, owned) {
  if (!factionCanUse(factionId, unitId)) return false;
  if (!owned) return true;
  return isStarterFor(factionId, unitId, STARTER_UNITS) || owned.has(unitId);
}

export function armyCost(factionId, unitIds) {
  return unitIds.reduce((s, id) => s + unitCost(factionId, id), 0);
}

/**
 * Checks an army. Returns { ok, error, cost, count, capacity }.
 * owned: Set of unlocked unit ids (null skips the unlock check, e.g. for the AI).
 */
export function validateArmy(factionId, unitIds, owned = null) {
  const f = FACTION_BY_ID[factionId];
  const capacity = armyCapacity(factionId);
  const res = { ok: false, error: "", cost: 0, count: 0, capacity, budget: ARMY_BUDGET };
  if (!f) return { ...res, error: "Choose a faction." };
  if (!Array.isArray(unitIds) || unitIds.length === 0) return { ...res, error: "Add at least one unit to your army." };
  res.count = unitIds.length;
  if (unitIds.length > capacity) return { ...res, error: `Your army can have at most ${capacity} units.` };
  const counts = {};
  for (const id of unitIds) {
    const u = UNIT_BY_ID[id];
    if (!u) return { ...res, error: "Unknown unit in army." };
    if (!factionCanUse(factionId, id)) return { ...res, error: `${u.name} can't fight for ${f.name}.` };
    if (!unitAvailable(factionId, id, owned)) return { ...res, error: `${u.name} is locked. Unlock it in the Unit Collection.` };
    counts[id] = (counts[id] || 0) + 1;
    if (counts[id] > u.max) return { ...res, error: `At most ${u.max} ${u.name}${u.max > 1 ? "s" : ""} per army.` };
  }
  res.cost = armyCost(factionId, unitIds);
  if (res.cost > ARMY_BUDGET) return { ...res, error: `Army costs ${res.cost} points; the budget is ${ARMY_BUDGET}.` };
  return { ...res, ok: true };
}

/** Battle statistics of one unit for its faction (the faction ability is applied here). */
export function unitStats(unitId, factionId) {
  const u = UNIT_BY_ID[unitId];
  const m = (FACTION_BY_ID[factionId] && FACTION_BY_ID[factionId].mods) || {};
  const hp = Math.max(1, Math.round(u.hp * (1 + (m.hpPct || 0) / 100)));
  const def = Math.max(0, u.def + (m.def || 0));
  let move = u.move + (m.move || 0);
  if (m.fastMovePenalty && u.move >= 4) move -= m.fastMovePenalty;
  move = Math.max(1, move);
  return { hp, atk: u.atk, def, move, range: u.range, minRange: u.minRange || 1, speed: u.speed };
}

/** Sorts an army for display: by category, then cost, high to low. */
export function sortArmy(unitIds) {
  const order = ["Unique", "Heavy", "Cavalry", "Infantry", "Ranged", "Fantasy", "Support", "Siege"];
  return unitIds.slice().sort((a, b) => {
    const ua = UNIT_BY_ID[a], ub = UNIT_BY_ID[b];
    return order.indexOf(ua.cls) - order.indexOf(ub.cls) || ub.cost - ua.cost || a.localeCompare(b);
  });
}
