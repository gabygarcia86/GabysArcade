/*
 * Location card effects. Pure functions shared with the server.
 *   bonus     +amount to matching character cards at that location
 *   mover     cards can move to and from it at the start of each round
 *   coinDraw  coin draws there are multiplied (Star Road: x2)
 */

export function locationBonusFor(locDef, cardDef) {
  if (!locDef || !cardDef || cardDef.type !== "Character") return 0;
  const e = locDef.effect;
  if (!e || e.kind !== "bonus") return 0;
  const byId = Array.isArray(e.ids) && e.ids.includes(cardDef.id);
  const bySub = Array.isArray(e.subcategories) && e.subcategories.includes(cardDef.subcategory);
  return byId || bySub ? e.amount : 0;
}

export function isMoverLocation(locDef) {
  return !!locDef && !!locDef.effect && locDef.effect.kind === "mover";
}

export function coinDrawCount(locDef) {
  if (locDef && locDef.effect && locDef.effect.kind === "coinDraw") return locDef.effect.multiplier || 2;
  return 1;
}
