/*
 * Card database helpers. Pure functions, no DOM: shared by the browser and the
 * Supabase Edge Function (see tools/build-edge.mjs).
 */

/** Builds the lookup tables from data/cards.json and data/locations.json. */
export function buildCardDb(cardsJson, locationsJson) {
  const cards = {};
  for (const c of cardsJson.cards) cards[c.id] = c;
  const locations = {};
  for (const l of locationsJson.locations) locations[l.id] = l;
  return {
    cards,
    locations,
    cardList: cardsJson.cards,
    locationList: locationsJson.locations,
    backs: cardsJson.backs,
    locationBack: locationsJson.back,
  };
}

export function isCharacterDef(def) {
  return !!def && def.type === "Character";
}
export function isWeaponDef(def) {
  return !!def && def.subcategory === "Weapon";
}
export function isPowerUpDef(def) {
  return !!def && def.type === "Power Ups";
}
export function isCoinDef(def) {
  return !!def && def.type === "Coins";
}
export function isNegativeDef(def) {
  return !!def && typeof def.coinPower === "number" && def.coinPower < 0;
}
export function defHasTag(def, tag) {
  return !!def && Array.isArray(def.tags) && def.tags.includes(tag);
}
export function isGoombaDef(def) {
  return defHasTag(def, "goomba");
}
export function hasOngoing(def, kind) {
  return !!def && Array.isArray(def.ongoing) && def.ongoing.some((o) => o.kind === kind);
}
/** Wiggler and Nabbit: "Can't have Coin Power reduced". */
export function isProtectedDef(def) {
  return hasOngoing(def, "protected");
}
export function isMovableDef(def) {
  return hasOngoing(def, "movable");
}

/** Matches a hand card against a playFromHand filter ("shell", "hammer", "powerup", "any"). */
export function matchesFilter(def, filter) {
  if (!def) return false;
  if (filter === "any") return true;
  if (filter === "powerup") return isPowerUpDef(def);
  return defHasTag(def, filter);
}

/** Short value label used on chips and badges: "+3", "-4", "x2". */
export function powerLabel(def) {
  if (!def) return "?";
  if (def.multiplier) return "x" + def.multiplier;
  const v = def.coinPower || 0;
  return v > 0 ? "+" + v : String(v);
}
