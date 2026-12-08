/*
 * Saved armies: the player's last army for each faction (this device), plus the
 * chosen faction. A faction without a saved army gets a sensible starter army built
 * from the units the player owns.
 */
import { storage } from "../core/storage.js";
import { FACTION_BY_ID, FACTION_IDS } from "../data/factions.js";
import { validateArmy, sortArmy } from "../rules/army.js";
import { chooseArmy } from "../ai/ai.js";
import { mulberry32 } from "../rules/rng.js";
import { profile } from "./profileStore.js";

function load() {
  const s = storage.get("armies", null);
  return s && typeof s === "object" ? { faction: s.faction || "valor", lists: s.lists || {} } : { faction: "valor", lists: {} };
}

let data = load();

export const armies = {
  get faction() {
    return FACTION_BY_ID[data.faction] ? data.faction : "valor";
  },
  setFaction(id) {
    if (!FACTION_IDS.includes(id)) return;
    data.faction = id;
    storage.set("armies", data);
  },
  /** The saved army for a faction, repaired if units were locked or rules changed. */
  get(factionId) {
    const owned = profile.owned();
    const saved = data.lists[factionId];
    if (Array.isArray(saved) && saved.length && validateArmy(factionId, saved, owned).ok) return saved.slice();
    return armies.suggest(factionId);
  },
  set(factionId, list) {
    data.lists[factionId] = sortArmy(list);
    storage.set("armies", data);
  },
  /** A balanced army from owned units (deterministic per faction, so it doesn't jump around). */
  suggest(factionId, seed = 7) {
    const owned = profile.owned();
    let seedN = seed;
    for (const ch of factionId) seedN = (seedN * 31 + ch.charCodeAt(0)) >>> 0;
    const list = chooseArmy(factionId, "normal", mulberry32(seedN), owned);
    const v = validateArmy(factionId, list, owned);
    return v.ok ? sortArmy(list) : [];
  },
};
