/*
 * The ten factions. Shared by the browser and the Edge Function.
 *
 * mods (the faction ability, applied by src/rules/army.js and src/rules/combat.js):
 *   hpPct, def, dmgPct            every unit
 *   meleeDmgPct, rangedDmgPct     attacks from 1 square / from further away
 *   mountedDmgPct, siegeDmgPct    attacks by mounted or siege units
 *   eliteDmgPct                   attacks by epic and legendary units
 *   move, fastMovePenalty         +move for all; -1 move for units with move >= 4
 *   healPct                       healing done by this faction's units
 *   burnBonus                     extra Burning damage per tick
 *   summonDur                     extra plies for summoned units
 *   capacity, costPct             army size limit and unit cost change
 */
import { UNIT_BY_ID } from "./units.js";

export const ARMY_BUDGET = 200;
export const ARMY_CAPACITY = 12;

const F = (o) => Object.freeze(o);

export const FACTIONS = Object.freeze([
  F({
    id: "valor", name: "Kingdom of Valor", short: "Valor", theme: "Honor & Defense",
    colors: { primary: "#1f4fa8", secondary: "#d4af37", accent: "#c7ccd6", dark: "#0d1f45" },
    material: { armor: "#c9ced8", armorMetal: 0.9, armorRough: 0.28, cloth: "#1f4fa8", trim: "#d4af37", leather: "#5a3b22" },
    base: "valor",
    identity: "Noble knights, royal guards and disciplined soldiers.",
    strengths: "Strong defense and balanced armies.",
    weaknesses: "No extreme specialization: relies on balanced tactics.",
    signature: ["royal_cavalier", "paladin", "holy_guardian"],
    starter: "mace_warrior",
    leader: "High King Aldric",
    ability: { name: "Shield of the Realm", desc: "Every unit has +2 Defense." },
    mods: { def: 2 },
    description: "A powerful kingdom built on honor, loyalty, and tradition. Its knights are among the most disciplined warriors in the known realms. The Kingdom of Valor believes in protecting its people and maintaining peace throughout the kingdoms.",
  }),
  F({
    id: "shadow", name: "The Shadow Legion", short: "Shadow", theme: "Darkness & Destruction",
    colors: { primary: "#9e1b24", secondary: "#141416", accent: "#5b5f66", dark: "#0a0a0c" },
    material: { armor: "#2a2b2f", armorMetal: 0.85, armorRough: 0.4, cloth: "#8e1420", trim: "#6b6f78", leather: "#1d1615" },
    base: "shadow",
    identity: "Dark knights, assassins and cursed warriors.",
    strengths: "High damage and aggressive attacks.",
    weaknesses: "Lower defensive capabilities.",
    signature: ["black_knight", "assassin", "spectral_knight"],
    starter: "duelist",
    leader: "Warlord Malgrath the Dread",
    ability: { name: "Ruthless", desc: "+12% damage dealt, but every unit has -2 Defense." },
    mods: { dmgPct: 12, def: -2 },
    description: "A ruthless military empire ruled by a mysterious warlord. Its armies rely on fear, overwhelming force, and brutal warriors. The Shadow Legion seeks to conquer every kingdom and establish an age of darkness.",
  }),
  F({
    id: "frostborn", name: "The Frostborn Clans", short: "Frostborn", theme: "Strength & Endurance",
    colors: { primary: "#7fc4e8", secondary: "#eef4f8", accent: "#8a9299", dark: "#1c2c38" },
    material: { armor: "#a7b1ba", armorMetal: 0.75, armorRough: 0.45, cloth: "#5fa9d4", trim: "#e8f2f8", leather: "#6b4a30", fur: "#d9d2c3" },
    base: "frostborn",
    identity: "Northern warriors, berserkers and giant beasts.",
    strengths: "High health and powerful melee attacks.",
    weaknesses: "Slower movement and limited ranged options.",
    signature: ["berserker", "war_bear", "axeman"],
    starter: "wolf_rider",
    leader: "Jarl Hrothgar Ice-Beard",
    ability: { name: "Northern Hardiness", desc: "+15% health and +8% melee damage. Units with 4+ Movement have -1 Movement; ranged attacks deal -10% damage." },
    mods: { hpPct: 15, meleeDmgPct: 8, fastMovePenalty: 1, rangedDmgPct: -10 },
    description: "Fierce warriors from the frozen northern mountains. Hardened by brutal winters and endless battles, the Frostborn Clans fear no opponent. Their armies are built around raw strength, endurance, and devastating close-range combat.",
  }),
  F({
    id: "emerald", name: "The Emerald Covenant", short: "Emerald", theme: "Nature & Precision",
    colors: { primary: "#2f7a3b", secondary: "#c9a227", accent: "#7a5230", dark: "#10261a" },
    material: { armor: "#8f8a5e", armorMetal: 0.55, armorRough: 0.45, cloth: "#2f7a3b", trim: "#c9a227", leather: "#6b4526" },
    base: "emerald",
    identity: "Elven warriors, archers, druids and forest creatures.",
    strengths: "Ranged attacks, mobility and healing.",
    weaknesses: "Weaker frontline units.",
    signature: ["shadow_ranger", "druid", "treant"],
    starter: "falconer",
    leader: "Queen Sylvaris of the Grove",
    ability: { name: "Forest's Grace", desc: "Ranged attacks deal +15% damage and healing is 25% stronger. Melee attacks deal -8% damage." },
    mods: { rangedDmgPct: 15, healPct: 25, meleeDmgPct: -8 },
    description: "Guardians of ancient forests who fight to protect their sacred lands. Their warriors combine extraordinary precision with powerful nature magic. The Emerald Covenant uses the forest itself as an ally on the battlefield.",
  }),
  F({
    id: "ironforge", name: "The Ironforge Dominion", short: "Ironforge", theme: "Armor & Engineering",
    colors: { primary: "#b06a2c", secondary: "#4a4d52", accent: "#7a1e1a", dark: "#1f1612" },
    material: { armor: "#b07a45", armorMetal: 0.9, armorRough: 0.35, cloth: "#7a1e1a", trim: "#d79a52", leather: "#3a2a1e" },
    base: "ironforge",
    identity: "Dwarven warriors, engineers and siege machines.",
    strengths: "Heavy armor and powerful siege units.",
    weaknesses: "Slow movement and expensive units.",
    signature: ["warhammer_brute", "engineer", "ballista"],
    starter: "crossbowman",
    leader: "Thane Borin Anvilheart",
    ability: { name: "Master Smiths", desc: "+3 Defense and siege attacks deal +20% damage. Units with 4+ Movement have -1 Movement, and units cost 10% more." },
    mods: { def: 3, siegeDmgPct: 20, fastMovePenalty: 1, costPct: 10 },
    description: "A powerful mountain kingdom famous for its master blacksmiths and legendary engineering. Its armies bring some of the toughest armor and deadliest war machines to battle. Ironforge warriors believe that superior craftsmanship wins wars.",
  }),
  F({
    id: "sunfire", name: "The Sunfire Sultanate", short: "Sunfire", theme: "Speed & Mobility",
    colors: { primary: "#e08a1e", secondary: "#f2e6c9", accent: "#b3261e", dark: "#3a1e08" },
    material: { armor: "#d6b25e", armorMetal: 0.85, armorRough: 0.3, cloth: "#f2e6c9", trim: "#e08a1e", leather: "#8a5a2b", sash: "#b3261e" },
    base: "sunfire",
    identity: "Desert warriors, mounted fighters and fire magic.",
    strengths: "Fast movement and powerful cavalry.",
    weaknesses: "Lower durability and weaker defensive units.",
    signature: ["light_cavalry", "javelin_thrower", "fire_mage"],
    starter: "javelin_thrower",
    leader: "Sultan Azhar the Radiant",
    ability: { name: "Desert Winds", desc: "+1 Movement for every unit and mounted attacks deal +10% damage, but -10% health." },
    mods: { move: 1, mountedDmgPct: 10, hpPct: -10 },
    description: "A wealthy desert empire whose armies travel swiftly across the battlefield. Its commanders specialize in mobile warfare, cavalry charges, and devastating surprise attacks. The Sunfire Sultanate controls vast desert territories and ancient trade routes.",
  }),
  F({
    id: "undying", name: "The Undying Kingdom", short: "Undying", theme: "Undead & Summoning",
    colors: { primary: "#6b3fa0", secondary: "#e8e0cc", accent: "#7fd14a", dark: "#140e1c" },
    material: { armor: "#5c5a55", armorMetal: 0.7, armorRough: 0.6, cloth: "#4a2a70", trim: "#e8e0cc", leather: "#2b2420", glow: "#7fd14a" },
    base: "undying",
    identity: "Skeletons, necromancers, ghosts and cursed knights.",
    strengths: "Summoning and overwhelming numbers.",
    weaknesses: "Weaker individual units and reliance on magical support.",
    signature: ["skeleton_warrior", "necromancer", "spectral_knight"],
    starter: "skeleton_warrior",
    leader: "The Eternal King Morthul",
    ability: { name: "Endless Legion", desc: "Army size limit is 14 instead of 12 and summoned units last 2 turns longer, but every unit deals -6% damage." },
    mods: { capacity: 14, summonDur: 4, dmgPct: -6 },
    description: "An ancient kingdom ruled by an immortal monarch. Its armies are made up of fallen warriors who have been brought back to serve their eternal ruler. The Undying Kingdom believes death is merely another weapon of war.",
  }),
  F({
    id: "dragoncrest", name: "The Dragoncrest Empire", short: "Dragoncrest", theme: "Fire & Power",
    colors: { primary: "#b01e23", secondary: "#e0b13a", accent: "#151012", dark: "#2a0708" },
    material: { armor: "#3a1416", armorMetal: 0.8, armorRough: 0.3, cloth: "#b01e23", trim: "#e0b13a", leather: "#2a1a14" },
    base: "dragoncrest",
    identity: "Dragon riders, fire warriors and elite knights.",
    strengths: "Powerful elite units and area attacks.",
    weaknesses: "Expensive units and smaller army sizes.",
    signature: ["dragon_rider", "phoenix", "fire_archer"],
    starter: "fire_archer",
    leader: "Empress Vyranna Flamecrown",
    ability: { name: "Dragonfire", desc: "Epic and Legendary units deal +15% damage and Burning deals +2 damage, but the army size limit is 10." },
    mods: { eliteDmgPct: 15, burnBonus: 2, capacity: 10 },
    description: "An empire that has built its power around the legendary dragons. Its warriors are feared for their mastery of fire and their mighty flying creatures. Dragoncrest rulers believe that only the strongest deserve to rule.",
  }),
  F({
    id: "savage", name: "The Savage Horde", short: "Savage", theme: "Brute Force & Chaos",
    colors: { primary: "#3f6b2a", secondary: "#a8763e", accent: "#2b2b2b", dark: "#141a10" },
    material: { armor: "#6e5a44", armorMetal: 0.6, armorRough: 0.6, cloth: "#3f6b2a", trim: "#a8763e", leather: "#4a3020", skin: "#6f8a4a" },
    base: "savage",
    identity: "Orcs, trolls, ogres and giant beasts.",
    strengths: "High damage and powerful charging units.",
    weaknesses: "Limited ranged options and weaker battlefield support.",
    signature: ["ogre", "troll", "minotaur"],
    starter: "boar_rider",
    leader: "Warchief Gorrak Skullsplitter",
    ability: { name: "Bloodlust", desc: "Melee attacks deal +15% damage, but ranged attacks deal -15% and healing is 30% weaker." },
    mods: { meleeDmgPct: 15, rangedDmgPct: -15, healPct: -30 },
    description: "A massive alliance of savage tribes united under a single war chief. Its armies favor overwhelming strength and terrifying battlefield monsters. The Savage Horde respects strength above everything and seeks to dominate the kingdoms through sheer force.",
  }),
  F({
    id: "celestial", name: "The Celestial Order", short: "Celestial", theme: "Magic & Divine Power",
    colors: { primary: "#5aa7e6", secondary: "#f4f6fb", accent: "#c0c6d4", dark: "#13203a" },
    material: { armor: "#e6eaf2", armorMetal: 0.85, armorRough: 0.22, cloth: "#f4f6fb", trim: "#5aa7e6", leather: "#8a7a62", glow: "#9fd4ff" },
    base: "celestial",
    identity: "Holy warriors, battle monks, magical guardians and mythical creatures.",
    strengths: "Healing, buffs and defensive magic.",
    weaknesses: "Lower damage output and reliance on support abilities.",
    signature: ["holy_guardian", "battle_monk", "griffin_rider"],
    starter: "field_medic",
    leader: "High Seraph Elyndra",
    ability: { name: "Divine Light", desc: "Healing is 50% stronger and every unit has +2 Defense, but deals -10% damage." },
    mods: { healPct: 50, def: 2, dmgPct: -10 },
    description: "A mysterious order of warriors devoted to protecting the balance of the realms. Its armies combine ancient magic with extraordinary discipline and powerful defensive abilities. The Celestial Order believes its purpose is to prevent any single kingdom from controlling the world.",
  }),
]);

export const FACTION_BY_ID = Object.freeze(Object.fromEntries(FACTIONS.map((f) => [f.id, f])));
export const FACTION_IDS = Object.freeze(FACTIONS.map((f) => f.id));

/** Can this faction field this unit at all? */
export function factionCanUse(factionId, unitId) {
  const u = UNIT_BY_ID[unitId];
  if (!u || !FACTION_BY_ID[factionId]) return false;
  return u.factions === "all" || u.factions.includes(factionId);
}

/** Units in a faction's roster, in database order. */
export function factionRoster(factionId) {
  return Object.values(UNIT_BY_ID).filter((u) => factionCanUse(factionId, u.id));
}

/** Point cost of a unit for a faction (Ironforge pays 10% more). */
export function unitCost(factionId, unitId) {
  const u = UNIT_BY_ID[unitId];
  const f = FACTION_BY_ID[factionId];
  if (!u) return 0;
  const pct = (f && f.mods.costPct) || 0;
  return Math.round(u.cost * (1 + pct / 100));
}

export function armyCapacity(factionId) {
  const f = FACTION_BY_ID[factionId];
  return (f && f.mods.capacity) || ARMY_CAPACITY;
}

/** Units a faction has without unlocking: global starters plus its starter unit. */
export function isStarterFor(factionId, unitId, starterUnits) {
  const f = FACTION_BY_ID[factionId];
  return starterUnits.includes(unitId) || (f && f.starter === unitId);
}
