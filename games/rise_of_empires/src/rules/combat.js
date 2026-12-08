/*
 * Combat math, shared by the browser (preview, single player, AI) and the server.
 *
 * Damage, exactly as shown in the attack preview:
 *   1. Roll a d6. Fast units re-roll a natural 1 once. Roll bonuses are added (max 6).
 *      A target with Stone Skin turns a 6 into a 5.
 *   2. Basic damage   = round(Attack x dice multiplier - effective Defense), at least 1.
 *      (Weak 0.5x, Medium 1x, Hard 1.5x, Critical 2x. Piercing lowers Defense first.)
 *   3. Modifiers      = abilities, auras, statuses and the faction ability, added up
 *                       as percentages and applied to the basic damage (minimum 1).
 *   4. Extras         = Arcane Blade adds 10; thick hide subtracts 4 (still at least 1).
 *   A Weak Hit against an evasive unit (Duelist) misses completely.
 */
import { UNIT_BY_ID, DICE, unitTags } from "../data/units.js";
import { FACTION_BY_ID } from "../data/factions.js";
import { dist, DIRS } from "./grid.js";

export const udef = (u) => UNIT_BY_ID[u.type];
export function fxOf(u) {
  if (!u || u.structure) return {};
  const a = UNIT_BY_ID[u.type].ability;
  return (a.kind === "passive" && a.fx) || {};
}
export const modsOf = (state, side) => (FACTION_BY_ID[state.players[side].faction] || {}).mods || {};

export function unitAt(state, x, y) {
  for (const u of state.units) if (u.x === x && u.y === y) return u;
  return null;
}
export function structureAt(state, x, y) {
  for (const s of state.structures) if (s.x === x && s.y === y) return s;
  return null;
}
export function occupied(state, x, y) {
  return !!(unitAt(state, x, y) || structureAt(state, x, y));
}
export function unitById(state, id) {
  return state.units.find((u) => u.id === id) || null;
}
export function targetById(state, id) {
  return state.units.find((u) => u.id === id) || state.structures.find((s) => s.id === id) || null;
}

export function adjacentUnits(state, x, y) {
  const out = [];
  for (const [dx, dy] of DIRS) {
    const u = unitAt(state, x + dx, y + dy);
    if (u) out.push(u);
  }
  return out;
}

export function immune(u, what) {
  const f = fxOf(u);
  return !!(f.immune && f.immune.includes(what));
}

/** Aura effects a unit receives from allies (the best of each kind; a unit's own aura doesn't affect it). */
export function auraOn(state, u) {
  const best = {};
  for (const a of state.units) {
    if (a.side !== u.side || a.id === u.id) continue;
    const au = fxOf(a).aura;
    if (!au || dist(a.x, a.y, u.x, u.y) > au.range) continue;
    const cur = best[au.key];
    const val = (o) => (o.dmgPct || 0) + (o.def || 0) * 2 + (o.takenPct || 0) + (o.rangedRange || 0) * 10;
    if (!cur || val(au) > val(cur)) best[au.key] = au;
  }
  const r = { dmgPct: 0, def: 0, takenPct: 0, rangedRange: 0, sources: Object.keys(best) };
  for (const au of Object.values(best)) {
    r.dmgPct += au.dmgPct || 0;
    r.def += au.def || 0;
    r.takenPct += au.takenPct || 0;
    if (u.range >= 2) r.rangedRange += au.rangedRange || 0;
  }
  return r;
}

export function buffTotals(u) {
  const t = { def: 0, roll: 0, dmgPct: 0 };
  for (const b of u.st.buffs || []) {
    t.def += b.def || 0;
    t.roll = Math.max(t.roll, b.roll || 0);
    t.dmgPct += b.dmgPct || 0;
  }
  return t;
}

export function effMove(state, u) {
  let m = u.move;
  if (u.st.slow && !immune(u, "slow")) m -= u.st.slow.move || 0;
  m += (state.acts && state.acts.bonusMove && state.acts.bonusMove[u.id]) || 0;
  return Math.max(0, m);
}

export function effRange(state, u) {
  return u.range + auraOn(state, u).rangedRange;
}

export function effDef(state, t) {
  if (t.structure) return t.def;
  let d = t.def + buffTotals(t).def + auraOn(state, t).def;
  const f = fxOf(t);
  if (f.formationDef && adjacentUnits(state, t.x, t.y).some((a) => a.side === t.side)) d += f.formationDef;
  if (t.st.sunder) d -= t.st.sunder.amount;
  return Math.max(0, d);
}

export function rollBonus(state, u) {
  let b = buffTotals(u).roll + (fxOf(u).rollBonus || 0);
  if (u.st.aim) b += u.st.aim.roll;
  return b;
}

/** Is the target hidden from this attacker by Camouflage? */
export function hiddenFrom(state, att, tgt) {
  if (tgt.structure) return false;
  const s = fxOf(tgt).stealth;
  if (!s) return false;
  if (tgt.st.mark || tgt.st.revealed) return false;
  return dist(att.x, att.y, tgt.x, tgt.y) > s;
}

export function tagsOf(t) {
  if (t.structure) return new Set(["structure"]);
  return unitTags(UNIT_BY_ID[t.type]);
}

/** Applies a roll bonus and Stone Skin to a natural roll. */
export function finalRoll(state, att, tgt, natural, extraBonus = 0) {
  let r = Math.min(6, natural + rollBonus(state, att) + extraBonus);
  let shielded = false;
  if (r === 6 && !tgt.structure && fxOf(tgt).critShield) { r = 5; shielded = true; }
  return { roll: r, shielded };
}

/**
 * Damage of one hit for a final roll.
 * opts: { mult (ability multiplier), magic, ability (true for abilities), from: {x,y} attacker position override }
 * Returns { roll, kind, label, mult, atk, def, basic, mods:[{label,pct}], pct, dmg, evaded }.
 */
export function computeHit(state, att, tgt, roll, opts = {}) {
  const ad = udef(att);
  const afx = fxOf(att);
  const tfx = fxOf(tgt);
  const am = modsOf(state, att.side);
  const ax = opts.from ? opts.from.x : att.x, ay = opts.from ? opts.from.y : att.y;
  const d = dist(ax, ay, tgt.x, tgt.y);
  const ranged = d > 1;
  const magic = opts.magic ?? unitTags(ad).has("magic");
  const dk = DICE[roll];
  const res = { roll, kind: dk.kind, label: dk.label, mult: dk.mult * (opts.mult ?? 1), atk: att.atk, def: 0, basic: 0, mods: [], pct: 0, dmg: 0, evaded: false };
  if (!tgt.structure && tfx.evadeWeak && dk.kind === "weak") {
    res.evaded = true;
    return res;
  }
  let defv = effDef(state, tgt);
  if (afx.pierce) defv = Math.max(0, defv - afx.pierce);
  if (afx.piercePct) defv = Math.round(defv * (1 - afx.piercePct / 100));
  res.def = defv;
  res.basic = Math.max(1, Math.round(att.atk * res.mult - defv));

  const mods = res.mods;
  const add = (label, pct) => { if (pct) mods.push({ label, pct }); };
  const tags = tagsOf(tgt);
  const atags = unitTags(ad);
  // faction ability
  add("Faction", am.dmgPct || 0);
  if (!ranged) add("Faction melee", am.meleeDmgPct || 0);
  else add("Faction ranged", am.rangedDmgPct || 0);
  if (atags.has("mounted")) add("Faction cavalry", am.mountedDmgPct || 0);
  if (atags.has("siege")) add("Faction siege", am.siegeDmgPct || 0);
  if (ad.rarity === "epic" || ad.rarity === "legendary") add("Faction elite", am.eliteDmgPct || 0);
  // auras and buffs
  const aura = auraOn(state, att);
  add("Allied aura", aura.dmgPct);
  add("Buff", buffTotals(att).dmgPct);
  // the attacker's passive
  const moved = state.acts && state.acts.moved === att.id ? state.acts.moveDist : 0;
  if (afx.charge && moved >= afx.charge.min && !opts.ability) add("Charge", afx.charge.pct);
  for (const b of afx.bonusVs || []) if (tags.has(b.tag)) add(`vs ${b.tag}`, b.pct);
  if (afx.pack && !tgt.structure) {
    const n = adjacentUnits(state, tgt.x, tgt.y).filter((a) => a.side === att.side && a.id !== att.id).length;
    add("Pack", Math.min(afx.pack.max, n * afx.pack.pct));
  }
  if (afx.lowHp) add("Blood Rage", Math.min(afx.lowHp, Math.round(100 * (1 - att.hp / att.maxHp))));
  if (afx.execute && !tgt.structure && tgt.hp < tgt.maxHp * afx.execute.below) add("Execute", afx.execute.pct);
  if (afx.isolated && !tgt.structure && !adjacentUnits(state, tgt.x, tgt.y).some((a) => a.side === tgt.side && a.id !== tgt.id)) add("Ambush", afx.isolated);
  // statuses
  if (att.st.slow && att.st.slow.weaken && !immune(att, "slow")) add("Slowed", -att.st.slow.weaken);
  if (!tgt.structure && tgt.st.mark) add("Marked", tgt.st.mark.pct);
  // enemy effects
  for (const e of adjacentUnits(state, ax, ay)) if (e.side !== att.side && fxOf(e).dread) { add("Dread", -fxOf(e).dread); break; }
  if (!tgt.structure) {
    const ta = auraOn(state, tgt);
    add("Shelter", -ta.takenPct);
    if (ranged && tfx.rangedResist) add("Ranged resist", -tfx.rangedResist);
    if (magic && tfx.magicResist) add("Magic resist", -tfx.magicResist);
  }
  res.pct = Math.max(-90, mods.reduce((s, m) => s + m.pct, 0));
  let dmg = Math.max(1, Math.round(res.basic * (1 + res.pct / 100)));
  if (afx.trueDamage && !opts.ability) dmg += afx.trueDamage;
  if (tfx.flatReduce) dmg = Math.max(1, dmg - tfx.flatReduce);
  res.dmg = dmg;
  return res;
}

/** Probability of each final roll 1..6, given fast re-rolls and roll bonuses. */
export function rollDistribution(state, att, tgt, extraBonus = 0) {
  const fast = udef(att).speed === "fast";
  const nat = [0, 0, 0, 0, 0, 0, 0];
  for (let k = 1; k <= 6; k++) nat[k] = fast ? (k === 1 ? 1 / 36 : 7 / 36) : 1 / 6;
  const out = [0, 0, 0, 0, 0, 0, 0];
  for (let k = 1; k <= 6; k++) out[finalRoll(state, att, tgt, k, extraBonus).roll] += nat[k];
  return out;
}

/** Expected damage and kill chance of an attack (used by the AI and the attack preview). */
export function expectedHit(state, att, tgt, opts = {}) {
  const p = rollDistribution(state, att, tgt);
  let ev = 0, killP = 0;
  const byRoll = {};
  for (let r = 1; r <= 6; r++) {
    if (!p[r]) continue;
    const h = computeHit(state, att, tgt, r, opts);
    byRoll[r] = h.dmg;
    ev += p[r] * Math.min(h.dmg, tgt.hp);
    if (h.dmg >= tgt.hp) killP += p[r];
  }
  return { ev, killP, byRoll, p };
}

/** Damage for each hit type, for the attack preview table. */
export function previewTable(state, att, tgt, opts = {}) {
  return [1, 3, 5, 6].map((r) => {
    const fr = r === 6 && !tgt.structure && fxOf(tgt).critShield ? 5 : r;
    const h = computeHit(state, att, tgt, fr, opts);
    return { roll: r, label: DICE[r].label, kind: DICE[r].kind, dmg: h.evaded ? 0 : h.dmg, evaded: h.evaded, basic: h.basic, pct: h.pct, mods: h.mods, def: h.def };
  });
}
