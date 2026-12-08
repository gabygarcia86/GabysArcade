// @ts-nocheck
// GENERATED FILE: do not edit. Built by tools/build-edge.mjs from src/data, src/rules,
// supabase/functions/rise-of-empires/server.js and supabase/functions/rise-of-empires/entry.js.
// RISE OF EMPIRES game server (Supabase Edge Function "rise-of-empires").
import { createClient } from "npm:@supabase/supabase-js@2";

// ===== src/data/units.js =====
const __m_src_data_units_js = (() => {

/*
 * RISE OF EMPIRES: the unit database. Every unit statistic in the game comes from here.
 *
 * Shared by the browser and the Supabase Edge Function (tools/build-edge.mjs bundles it),
 * so the server validates armies and resolves combat with exactly the same numbers.
 * tools/build-seed.mjs turns it into supabase/migrations/..._seed_units.sql for unlock prices.
 *
 * Fields
 *   hp, atk, def    Health, base attack damage, damage reduction
 *   move            Grid squares per move action (orthogonal steps)
 *   range           Attack range in grid squares (Manhattan distance). minRange for siege.
 *   speed           Attack speed: "fast"   a natural roll of 1 is re-rolled once
 *                                 "normal" no special rule
 *                                 "slow"   can't attack in a turn it has already moved
 *   cost            Army-building points
 *   cls             Infantry, Ranged, Cavalry, Heavy, Support, Siege, Fantasy or Unique
 *   rarity          common, uncommon, rare, epic, legendary
 *   factions        "all" or a list of faction ids that may field the unit
 *   tags            mounted, flying, armored (DEF 12+ is armored automatically), siege,
 *                   magic, undead, beast, large, construct
 *   ability         { name, kind: "passive" | "active", desc, fx | effect, cooldown, range }
 *   max             Copies allowed per army (defaults by rarity)
 */

const CLASSES = ["Infantry", "Ranged", "Cavalry", "Heavy", "Support", "Siege", "Fantasy", "Unique"];
const RARITIES = ["common", "uncommon", "rare", "epic", "legendary"];
const RARITY_INFO = Object.freeze({
  common: { label: "Common", color: "#c9c4b8", unlock: 100, level: 1, max: 6 },
  uncommon: { label: "Uncommon", color: "#5fbf6a", unlock: 200, level: 1, max: 4 },
  rare: { label: "Rare", color: "#4f9cf0", unlock: 400, level: 3, max: 3 },
  epic: { label: "Epic", color: "#b06cf0", unlock: 750, level: 6, max: 2 },
  legendary: { label: "Legendary", color: "#f0a83c", unlock: 1200, level: 10, max: 1 },
});

/** Hit table for the six-sided die. */
const DICE = Object.freeze({
  1: { kind: "weak", label: "Weak Hit", mult: 0.5 },
  2: { kind: "weak", label: "Weak Hit", mult: 0.5 },
  3: { kind: "medium", label: "Medium Hit", mult: 1.0 },
  4: { kind: "medium", label: "Medium Hit", mult: 1.0 },
  5: { kind: "hard", label: "Hard Hit", mult: 1.5 },
  6: { kind: "critical", label: "Critical Hit", mult: 2.0 },
});

const ALL = "all";
const HP_SCALE = 0.65;
const list = [];
function U(id, name, cls, rarity, s, speed, cost, factions, ability, description, extra = {}) {
  const [baseHp, atk, def, move, range] = s;
  // Health is tuned to 65% of the design sheet so units fall in 2-3 good hits and a full
  // battle takes about 30-40 turns each (one attack per turn, armies of up to 12).
  const hp = Math.round((baseHp * HP_SCALE) / 5) * 5;
  list.push(Object.freeze({
    id, name, cls, rarity, hp, atk, def, move, range, speed, cost, factions, ability, description,
    minRange: 1, tags: [], max: RARITY_INFO[rarity].max, ...extra,
  }));
}

// ============================================================ CATEGORY 1: INFANTRY
U("swordsman", "Swordsman", "Infantry", "common", [80, 28, 10, 3, 1], "normal", 10, ALL,
  { name: "Formation", kind: "passive", desc: "+4 Defense while next to a friendly unit.", fx: { formationDef: 4 } },
  "The backbone of every army: a disciplined soldier with sword and shield, balanced in attack and defense.");
U("spearman", "Spearman", "Infantry", "common", [72, 26, 8, 3, 2], "normal", 12, ALL,
  { name: "Set Spears", kind: "passive", desc: "+50% damage against mounted units. Reaches 2 squares.", fx: { bonusVs: [{ tag: "mounted", pct: 50 }] } },
  "A long spear lets this soldier strike from two squares away and stop cavalry in its tracks.");
U("axeman", "Axeman", "Infantry", "common", [82, 32, 7, 3, 1], "normal", 13, ALL,
  { name: "Armor Splitter", kind: "passive", desc: "Attacks ignore half of the target's Defense.", fx: { piercePct: 50 } },
  "A heavy-bladed fighter whose axe bites straight through plate and mail.");
U("mace_warrior", "Mace Warrior", "Infantry", "uncommon", [88, 29, 11, 3, 1], "normal", 15, ["valor", "ironforge", "celestial", "savage", "undying"],
  { name: "Crushing Blows", kind: "passive", desc: "Each hit lowers the target's Defense by 4 for 2 turns (up to -8).", fx: { sunder: { amount: 4, max: 8, dur: 4 } } },
  "Swings a flanged mace that dents armor and leaves enemies exposed to the next blow.");
U("duelist", "Duelist", "Infantry", "uncommon", [62, 30, 6, 4, 1], "fast", 15, ["shadow", "sunfire", "valor", "emerald", "dragoncrest"],
  { name: "Evasion", kind: "passive", desc: "Weak Hits (rolls of 1-2) against the Duelist miss completely.", fx: { evadeWeak: true } },
  "A quick, agile blade master who dances around clumsy blows and strikes twice as fast.");
U("shield_guard", "Shield Guard", "Infantry", "common", [105, 20, 16, 2, 1], "normal", 14, ALL,
  { name: "Shield Wall", kind: "active", cooldown: 2, range: 0, target: "self", desc: "This unit and adjacent allies gain +10 Defense until your next turn.", effect: { type: "buff", area: 1, includeSelf: true, def: 10, dur: 2 } },
  "A wall of steel. Shield Guards hold the line and protect the soldiers beside them.", { tags: ["armored"] });

// ============================================================ CATEGORY 2: RANGED
U("archer", "Archer", "Ranged", "common", [55, 26, 4, 2, 4], "normal", 12, ALL,
  { name: "Steady Aim", kind: "active", cooldown: 1, range: 0, target: "self", desc: "+1 to this unit's attack roll this turn (a 6 stays a 6).", effect: { type: "aim", roll: 1, dur: 1 } },
  "The standard longbow archer, raining arrows on the enemy from four squares away.");
U("crossbowman", "Crossbowman", "Ranged", "uncommon", [62, 36, 6, 2, 4], "slow", 16, ["valor", "ironforge", "shadow", "dragoncrest", "undying"],
  { name: "Heavy Bolts", kind: "passive", desc: "Bolts ignore 6 of the target's Defense.", fx: { pierce: 6 } },
  "Slow to reload, but every bolt hits like a hammer. Can't shoot in a turn it moved.");
U("mounted_archer", "Mounted Archer", "Ranged", "rare", [66, 24, 5, 5, 3], "normal", 22, ["sunfire", "emerald", "savage"],
  { name: "Harass", kind: "passive", desc: "Hits slow the target: -1 Movement on its next turn.", fx: { slow: { move: 1, dur: 2 } } },
  "A swift horse archer who fires from the saddle and keeps the enemy off balance.", { tags: ["mounted"] });
U("javelin_thrower", "Javelin Thrower", "Ranged", "common", [70, 30, 6, 3, 2], "normal", 13, ["sunfire", "savage", "frostborn", "emerald"],
  { name: "Armor Piercer", kind: "passive", desc: "+50% damage against armored units (Defense 12 or more).", fx: { bonusVs: [{ tag: "armored", pct: 50 }] } },
  "Hurls heavy javelins at medium range, punching through shields and armor.");
U("slinger", "Slinger", "Ranged", "common", [45, 20, 3, 3, 3], "fast", 8, ALL,
  { name: "Skirmisher", kind: "passive", desc: "Takes 30% less damage from ranged attacks.", fx: { rangedResist: 30 } },
  "Cheap, quick and hard to pin down: a lightly clad skirmisher with a sling and a pouch of stones.");
U("fire_archer", "Fire Archer", "Ranged", "uncommon", [55, 24, 4, 2, 4], "normal", 18, ["dragoncrest", "sunfire", "shadow"],
  { name: "Flaming Arrows", kind: "passive", desc: "Hits set the target Burning: 6 damage at the start of its next 2 turns.", fx: { burn: { dmg: 6, ticks: 2 } } },
  "Dips every arrow in pitch and fire. The flames keep burning long after the arrow lands.");

// ============================================================ CATEGORY 3: CAVALRY
U("knight_cavalry", "Knight Cavalry", "Cavalry", "uncommon", [110, 34, 13, 5, 1], "normal", 26, ["valor", "dragoncrest", "shadow", "celestial", "undying"],
  { name: "Charge", kind: "passive", desc: "+35% damage when it moved 3 or more squares this turn before attacking.", fx: { charge: { min: 3, pct: 35 } } },
  "An armored knight on a barded warhorse. Devastating when it builds up speed.", { tags: ["mounted"] });
U("light_cavalry", "Light Cavalry", "Cavalry", "uncommon", [74, 26, 7, 6, 1], "fast", 18, ["sunfire", "valor", "emerald"],
  { name: "Hit and Run", kind: "passive", desc: "If it attacks before moving, it gets +2 Movement for the rest of the turn.", fx: { hitAndRun: 2 } },
  "Fast riders who strike a flank and gallop away before the enemy can answer.", { tags: ["mounted"] });
U("heavy_horseman", "Heavy Horseman", "Cavalry", "rare", [135, 36, 14, 4, 1], "normal", 32, ["valor", "ironforge", "dragoncrest", "frostborn", "shadow", "undying"],
  { name: "Trampling Impact", kind: "passive", desc: "Hits knock the target back 1 square if the space behind it is free.", fx: { push: 1 } },
  "A huge rider on a massive destrier, smashing enemies out of formation.", { tags: ["mounted"] });
U("royal_cavalier", "Royal Cavalier", "Cavalry", "epic", [150, 38, 18, 5, 1], "normal", 44, ["valor"],
  { name: "Lance of the Crown", kind: "passive", desc: "+40% damage if it moved this turn before attacking. Immune to Slow.", fx: { charge: { min: 1, pct: 40 }, immune: ["slow"] } },
  "The king's own champions, in gilded plate on white chargers. Nothing turns them aside.", { tags: ["mounted"] });
U("charioteer", "Charioteer", "Cavalry", "rare", [110, 30, 10, 5, 1], "normal", 28, ["sunfire", "dragoncrest"],
  { name: "Scythed Wheels", kind: "passive", desc: "After moving, deals 10 damage to every enemy next to where it stops.", fx: { afterMoveAdj: 10 } },
  "A two-horse war chariot with scythes on its wheels that tear through tight formations.", { tags: ["mounted", "large"] });
U("wolf_rider", "Wolf Rider", "Cavalry", "uncommon", [80, 30, 7, 6, 1], "fast", 20, ["frostborn", "savage", "shadow"],
  { name: "Pack Hunter", kind: "passive", desc: "+20% damage for each other friendly unit next to the target (up to +60%).", fx: { pack: { pct: 20, max: 60 } } },
  "Rides a giant snarling wolf. Wolves hunt best in packs.", { tags: ["mounted", "beast"] });

// ============================================================ CATEGORY 4: HEAVY
U("warhammer_brute", "Warhammer Brute", "Heavy", "rare", [140, 42, 12, 2, 1], "normal", 30, ["ironforge", "frostborn", "savage"],
  { name: "Earthshaker", kind: "passive", desc: "Hits also deal 30% damage to enemies next to the target.", fx: { splash: 30 } },
  "A towering warrior with a hammer the size of an anvil. The ground shakes when it lands.");
U("greatsword_knight", "Greatsword Knight", "Heavy", "rare", [120, 38, 14, 3, 1], "normal", 30, ["valor", "dragoncrest", "celestial", "shadow"],
  { name: "Sweeping Strike", kind: "passive", desc: "Hits also deal 40% damage to other enemies next to the knight.", fx: { sweep: 40 } },
  "An elite knight with a two-handed blade, cutting wide arcs through the enemy line.");
U("berserker", "Berserker", "Heavy", "rare", [100, 36, 6, 4, 1], "fast", 26, ["frostborn", "savage"],
  { name: "Blood Rage", kind: "passive", desc: "+1% damage for every 1% of health it has lost (up to +75%).", fx: { lowHp: 75 } },
  "A frenzied northern warrior who grows more dangerous the more he bleeds.");
U("paladin", "Paladin", "Heavy", "epic", [130, 30, 16, 3, 1], "normal", 34, ["valor", "celestial"],
  { name: "Aegis", kind: "active", cooldown: 2, range: 0, target: "self", desc: "All allies within 2 squares (and the Paladin) gain +6 Defense for 2 turns.", effect: { type: "buff", area: 2, includeSelf: true, def: 6, dur: 4 } },
  "A holy warrior in shining plate whose faith shields everyone fighting beside him.");
U("black_knight", "Black Knight", "Heavy", "epic", [150, 40, 18, 3, 1], "normal", 40, ["shadow"],
  { name: "Dread Presence", kind: "passive", desc: "Enemies next to the Black Knight deal 20% less damage.", fx: { dread: 20 } },
  "A silent warrior in blackened plate. Even veterans falter when he draws near.");
U("executioner", "Executioner", "Heavy", "rare", [105, 40, 9, 3, 1], "normal", 28, ["shadow", "undying", "savage"],
  { name: "Execute", kind: "passive", desc: "+60% damage against targets below half health.", fx: { execute: { below: 0.5, pct: 60 } } },
  "A hooded brute with a great axe who finishes off the wounded without mercy.");

// ============================================================ CATEGORY 5: SUPPORT
U("standard_bearer", "Standard Bearer", "Support", "uncommon", [80, 18, 10, 3, 1], "normal", 18, ["valor", "sunfire", "dragoncrest", "ironforge", "frostborn", "celestial"],
  { name: "Rally Banner", kind: "passive", desc: "Allies within 2 squares deal +15% damage.", fx: { aura: { range: 2, dmgPct: 15, key: "banner" } } },
  "Carries the army's colors high. Soldiers fight harder when they can see the banner.");
U("field_medic", "Field Medic", "Support", "uncommon", [60, 12, 6, 3, 1], "normal", 16, ["valor", "ironforge", "sunfire", "celestial", "dragoncrest", "frostborn"],
  { name: "Field Dressing", kind: "active", cooldown: 1, range: 2, target: "ally", desc: "Heals a friendly unit within 2 squares for 25 health.", effect: { type: "heal", amount: 25 } },
  "Bandages, herbs and a steady hand: keeps wounded soldiers in the fight.");
U("war_horn", "War Horn", "Support", "uncommon", [75, 18, 8, 3, 1], "normal", 18, ["frostborn", "savage", "sunfire", "ironforge"],
  { name: "Battle Horn", kind: "active", cooldown: 2, range: 0, target: "self", desc: "Allies within 2 squares get +1 to attack rolls this turn and next turn.", effect: { type: "buff", area: 2, includeSelf: true, roll: 1, dur: 3 } },
  "Sounds a great horn that quickens the blood and steadies the aim of nearby troops.");
U("commander", "Commander", "Support", "rare", [100, 28, 12, 3, 1], "normal", 26, ALL,
  { name: "Tactical Command", kind: "passive", desc: "Allies within 2 squares get +3 Defense and +10% damage.", fx: { aura: { range: 2, dmgPct: 10, def: 3, key: "command" } } },
  "A veteran officer whose orders turn a crowd of soldiers into an army.");
U("engineer", "Engineer", "Support", "rare", [70, 18, 8, 3, 1], "normal", 20, ["ironforge", "valor", "sunfire"],
  { name: "Build Barricade", kind: "active", cooldown: 2, range: 1, target: "empty", desc: "Builds a wooden barricade (50 health, 10 Defense) on an empty square next to it. It blocks movement and lasts 6 turns.", effect: { type: "build", structure: "barricade", hp: 50, def: 10, dur: 12 } },
  "A sapper with hammer and timber who throws up fortifications in moments.");
U("battle_monk", "Battle Monk", "Support", "rare", [95, 26, 12, 3, 1], "normal", 24, ["celestial", "emerald"],
  { name: "Healing Palm", kind: "active", cooldown: 1, range: 1, target: "ally", desc: "Heals itself or an adjacent ally for 20 and gives +5 Defense until your next turn.", effect: { type: "heal", amount: 20, def: 5, dur: 2 } },
  "A warrior-monk who fights with staff and fist and mends wounds with a touch.");

// ============================================================ CATEGORY 6: SIEGE
U("battering_ram", "Battering Ram", "Siege", "uncommon", [160, 40, 16, 2, 1], "slow", 22, ["ironforge", "savage", "frostborn", "valor"],
  { name: "Ram", kind: "passive", desc: "Triple damage to barricades and terrain, +50% against siege. Takes 50% less damage from ranged attacks.", fx: { bonusVs: [{ tag: "structure", pct: 200 }, { tag: "siege", pct: 50 }], rangedResist: 50 } },
  "A roofed ram with an iron-capped log. Built to break walls and anything hiding behind them.", { tags: ["siege", "large"] });
U("trebuchet", "Trebuchet", "Siege", "epic", [85, 45, 6, 1, 7], "slow", 40, ["valor", "ironforge", "dragoncrest"],
  { name: "Boulder", kind: "passive", desc: "Hits also deal 50% damage to enemies next to the target. Can't hit targets closer than 3 squares.", fx: { splash: 50 } },
  "A towering counterweight engine that hurls boulders across the whole battlefield.", { minRange: 3, tags: ["siege", "large"] });
U("siege_tower", "Siege Tower", "Siege", "rare", [180, 14, 18, 2, 1], "normal", 30, ["valor", "ironforge", "sunfire"],
  { name: "Elevated Platform", kind: "passive", desc: "Friendly units next to the tower get +3 Defense; friendly ranged units next to it get +1 range.", fx: { aura: { range: 1, def: 3, rangedRange: 1, key: "tower" } } },
  "A rolling wooden fortress. Archers fire from its platform; soldiers shelter in its shadow.", { tags: ["siege", "large"] });
U("ballista", "Ballista", "Siege", "rare", [80, 42, 8, 1, 6], "slow", 30, ["ironforge", "emerald", "undying", "sunfire"],
  { name: "Piercing Bolt", kind: "passive", desc: "Ignores 8 Defense, and the bolt also hits the unit right behind the target for 60% damage.", fx: { pierce: 8, pierceLine: 60 } },
  "A giant crossbow on a wheeled frame. Its bolts go through the first target and into the next.", { minRange: 2, tags: ["siege"] });
U("catapult", "Catapult", "Siege", "rare", [85, 38, 6, 1, 6], "slow", 32, ["savage", "shadow", "dragoncrest", "undying"],
  { name: "Fire Pots", kind: "passive", desc: "Hits set the target Burning (6 damage for 2 turns) and deal 30% damage to enemies next to it.", fx: { splash: 30, burn: { dmg: 6, ticks: 2 } } },
  "A torsion catapult that lobs clay pots of burning oil over the enemy's heads.", { minRange: 2, tags: ["siege"] });
U("war_wagon", "War Wagon", "Siege", "rare", [150, 22, 16, 3, 1], "normal", 26, ["ironforge", "frostborn", "sunfire"],
  { name: "Mobile Fortress", kind: "passive", desc: "Friendly units next to the War Wagon take 20% less damage.", fx: { aura: { range: 1, takenPct: 20, key: "wagon" } } },
  "An iron-plated wagon with firing slits. Troops gather in its shelter as it rolls forward.", { tags: ["siege", "large"] });

// ============================================================ CATEGORY 7: FANTASY
U("fire_mage", "Fire Mage", "Fantasy", "rare", [60, 30, 4, 3, 3], "normal", 28, ["sunfire", "dragoncrest"],
  { name: "Fireball", kind: "active", cooldown: 2, range: 4, target: "enemy", desc: "Rolls the dice: full damage to the target and 50% to every enemy next to it, and sets them Burning (5 damage, 1 turn).", effect: { type: "blast", mult: 1, splash: 50, burn: { dmg: 5, ticks: 1 } } },
  "Conjures roaring fireballs that explode across clustered enemies.", { tags: ["magic"] });
U("ice_mage", "Ice Mage", "Fantasy", "rare", [62, 24, 5, 3, 3], "normal", 24, ["frostborn", "celestial"],
  { name: "Frost Bind", kind: "active", cooldown: 2, range: 4, target: "enemy", desc: "Rolls the dice for 60% damage and Slows the target for 2 turns: -2 Movement and -20% damage.", effect: { type: "strike", mult: 0.6, slow: { move: 2, weaken: 20, dur: 4 } } },
  "Freezes the ground and the blood of her foes, slowing every step and swing.", { tags: ["magic"] });
U("storm_mage", "Storm Mage", "Fantasy", "rare", [58, 30, 4, 3, 3], "normal", 30, ["celestial", "emerald", "shadow"],
  { name: "Chain Lightning", kind: "active", cooldown: 2, range: 4, target: "enemy", desc: "Rolls the dice: lightning hits the target, then jumps to up to 2 more enemies within 2 squares (70%, then 50%).", effect: { type: "chain", jumps: 2, jumpRange: 2, falloff: [100, 70, 50] } },
  "Calls down lightning that arcs from one enemy to the next.", { tags: ["magic"] });
U("druid", "Druid", "Fantasy", "rare", [70, 20, 6, 3, 3], "normal", 26, ["emerald", "celestial", "savage"],
  { name: "Rejuvenation", kind: "active", cooldown: 2, range: 3, target: "ally", desc: "Heals the chosen ally and every ally next to it for 16, plus 4 more at the start of your next 2 turns.", effect: { type: "heal", amount: 16, radius: 1, regen: { amount: 4, dur: 4 } } },
  "A keeper of the old groves who channels the forest's life into wounded allies.", { tags: ["magic"] });
U("necromancer", "Necromancer", "Fantasy", "epic", [60, 26, 5, 3, 3], "normal", 34, ["undying", "shadow"],
  { name: "Raise Dead", kind: "active", cooldown: 2, range: 1, target: "empty", desc: "Summons a temporary Skeleton Warrior on an empty square next to it. It crumbles after 5 turns. Up to 2 at a time.", effect: { type: "summon", unit: "skeleton_warrior", dur: 10, max: 2 } },
  "A dark sorcerer who drags fallen warriors back from the grave to fight again.", { tags: ["magic"] });
U("battle_mage", "Battle Mage", "Fantasy", "epic", [100, 32, 12, 3, 2], "normal", 34, ["celestial", "dragoncrest", "shadow"],
  { name: "Arcane Blade", kind: "passive", desc: "Every hit deals 10 extra magic damage that ignores Defense.", fx: { trueDamage: 10 } },
  "Wields a rune-etched blade that crackles with spellfire, striking from 2 squares away.", { tags: ["magic"] });

// ============================================================ CATEGORY 8: UNIQUE
U("stone_golem", "Stone Golem", "Unique", "epic", [200, 36, 22, 1, 1], "normal", 40, ["ironforge", "celestial", "emerald"],
  { name: "Stone Skin", kind: "passive", desc: "Immune to Burning, Slow and knockback. Critical Hits against it count as Hard Hits.", fx: { immune: ["burn", "slow", "push", "stun"], critShield: true } },
  "A walking monument of runed stone. Slow, but almost impossible to bring down.", { tags: ["construct", "large"] });
U("dragon_rider", "Dragon Rider", "Unique", "legendary", [170, 46, 15, 6, 2], "normal", 60, ["dragoncrest"],
  { name: "Dragon's Breath", kind: "active", cooldown: 2, range: 1, target: "dir", desc: "Breathes fire in a line 3 squares long: rolls the dice for 80% damage to every enemy in the line, and sets them Burning (8 damage, 2 turns). Flies over units.", effect: { type: "line", length: 3, mult: 0.8, burn: { dmg: 8, ticks: 2 } } },
  "An elite warrior astride a crimson dragon. Flies over the battlefield and burns everything below.", { tags: ["flying", "large", "mounted"] });
U("war_bear", "War Bear", "Unique", "rare", [140, 38, 12, 4, 1], "normal", 30, ["frostborn", "emerald"],
  { name: "Mauling Charge", kind: "passive", desc: "+30% damage after moving 2 or more squares. Thick hide: every hit it takes is reduced by 4.", fx: { charge: { min: 2, pct: 30 }, flatReduce: 4 } },
  "A giant bear in iron barding. It charges like a landslide and shrugs off wounds.", { tags: ["beast", "large"] });
U("skeleton_warrior", "Skeleton Warrior", "Unique", "common", [45, 20, 5, 3, 1], "normal", 6, ["undying"],
  { name: "Hollow Bones", kind: "passive", desc: "Takes 50% less damage from ranged attacks: arrows pass between its ribs.", fx: { rangedResist: 50 } },
  "A cheap, rattling soldier raised from an old battlefield. Weak alone, dangerous in numbers.", { tags: ["undead"] });
U("assassin", "Assassin", "Unique", "rare", [55, 40, 4, 5, 1], "fast", 26, ["shadow", "sunfire"],
  { name: "Ambush", kind: "passive", desc: "+80% damage against isolated targets (no allies next to them).", fx: { isolated: 80 } },
  "Fast, fragile and deadly. Strikes from the shadows at anyone left alone.");
U("troll", "Troll", "Unique", "epic", [170, 38, 10, 3, 1], "normal", 36, ["savage", "frostborn"],
  { name: "Regeneration", kind: "passive", desc: "Heals 12 at the start of each of your turns, unless it is Burning.", fx: { regen: 12 } },
  "A hulking cave troll whose wounds close as fast as you can make them. Fire stops it.", { tags: ["beast", "large"] });
U("falconer", "Falconer", "Unique", "uncommon", [60, 22, 5, 3, 3], "normal", 16, ["emerald", "sunfire", "frostborn", "valor"],
  { name: "Falcon Scout", kind: "active", cooldown: 1, range: 7, target: "enemy", desc: "Marks an enemy up to 7 squares away for 2 turns: it takes +20% damage and can't hide (reveals Camouflage).", effect: { type: "mark", pct: 20, dur: 4 } },
  "A scout whose trained falcon spots hidden enemies and calls them out for the archers.");
U("champion", "Champion", "Unique", "legendary", [160, 44, 16, 4, 1], "normal", 55, ALL,
  { name: "Heroic Might", kind: "passive", desc: "+1 to every attack roll. Immune to Slow, Stun and knockback.", fx: { rollBonus: 1, immune: ["slow", "push", "stun"] } },
  "A legendary hero of song and story. One per army, and worth a dozen soldiers.");
U("boar_rider", "Boar Rider", "Unique", "uncommon", [95, 32, 9, 5, 1], "normal", 20, ["savage", "frostborn"],
  { name: "Gore Charge", kind: "passive", desc: "After moving 2 or more squares: +20% damage, and hits knock the target back 1 square.", fx: { charge: { min: 2, pct: 20, push: 1 } } },
  "Rides a tusked war boar that bowls over anything in its path.", { tags: ["mounted", "beast"] });
U("minotaur", "Minotaur", "Unique", "epic", [160, 44, 12, 4, 1], "normal", 40, ["savage"],
  { name: "Gore", kind: "active", cooldown: 2, range: 1, target: "enemy", desc: "Rolls the dice for 120% damage, knocks the target back 2 squares and Stuns it (no attacks or abilities on its next turn).", effect: { type: "strike", mult: 1.2, push: 2, stun: 2 } },
  "A horned giant with a double axe. Its charge sends warriors flying.", { tags: ["beast", "large"] });
U("griffin_rider", "Griffin Rider", "Unique", "epic", [120, 36, 11, 6, 1], "normal", 42, ["celestial", "valor"],
  { name: "Swooping Strike", kind: "passive", desc: "Flies over units. +40% damage against ranged and siege units.", fx: { bonusVs: [{ tag: "ranged", pct: 40 }, { tag: "siege", pct: 40 }] } },
  "Swoops from the sky on a golden griffin to pick off archers and war machines.", { tags: ["flying", "mounted", "large"] });
U("shadow_ranger", "Shadow Ranger", "Unique", "rare", [60, 30, 5, 3, 4], "normal", 26, ["emerald", "shadow"],
  { name: "Camouflage", kind: "passive", desc: "Can't be targeted from more than 2 squares away unless Marked. Attacking reveals it until your next turn.", fx: { stealth: 2 } },
  "A cloaked ranger who melts into the terrain and shoots from cover.");
U("ogre", "Ogre", "Unique", "epic", [190, 46, 10, 2, 1], "normal", 38, ["savage"],
  { name: "Crushing Club", kind: "passive", desc: "Hard and Critical Hits Stun the target: no attacks or abilities on its next turn.", fx: { stunOnRoll: 5 } },
  "Enormous, slow and terribly strong. A good hit leaves enemies seeing stars.", { tags: ["large"] });
U("treant", "Treant", "Unique", "epic", [200, 30, 16, 2, 1], "normal", 40, ["emerald"],
  { name: "Root Wall", kind: "active", cooldown: 2, range: 2, target: "empty", desc: "Grows a wall of thorny roots on an empty square within 2 and the empty squares beside it in that row (32 health each). Lasts 4 turns.", effect: { type: "build", structure: "thicket", hp: 32, def: 8, dur: 8, row: true } },
  "An ancient living tree. Its roots split stone and raise walls of thorns.", { tags: ["large"] });
U("holy_guardian", "Holy Guardian", "Unique", "epic", [160, 36, 20, 3, 1], "normal", 46, ["valor", "celestial"],
  { name: "Sanctuary", kind: "passive", desc: "Adjacent allies heal 5 at the start of your turn. Takes 30% less damage from magic.", fx: { auraHeal: { range: 1, amount: 5 }, magicResist: 30 } },
  "A radiant knight with a glowing holy blade. Its light mends the soldiers around it.");
U("spectral_knight", "Spectral Knight", "Unique", "epic", [120, 36, 14, 4, 1], "normal", 40, ["shadow", "undying"],
  { name: "Ethereal", kind: "passive", desc: "Moves through units. Heals 30% of the damage it deals.", fx: { phase: true, lifesteal: 30 } },
  "A ghostly knight that drifts through the living and drains their strength.", { tags: ["undead"] });
U("phoenix", "Phoenix", "Unique", "legendary", [130, 40, 10, 6, 3], "normal", 58, ["dragoncrest"],
  { name: "Searing Flames", kind: "passive", desc: "Flies. Hits set the target Burning (8 damage for 2 turns) and deal 25% damage to enemies next to it.", fx: { burn: { dmg: 8, ticks: 2 }, splash: 25 } },
  "A rare firebird whose wings rain burning feathers on the battlefield.", { tags: ["flying", "beast", "magic"] });
U("king", "The King", "Unique", "legendary", [150, 36, 16, 3, 1], "normal", 40, ALL,
  { name: "Royal Decree", kind: "active", cooldown: 3, range: 0, target: "self", desc: "Every friendly unit on the battlefield gets +1 to attack rolls and +4 Defense until the end of your next turn.", effect: { type: "buff", area: 99, includeSelf: true, roll: 1, def: 4, dur: 3 } },
  "Your army's leader, crowned and armored. One per army. Its orders reach every soldier on the field.", { max: 1 });

const UNITS = Object.freeze(list);
const UNIT_BY_ID = Object.freeze(Object.fromEntries(list.map((u) => [u.id, u])));
const UNIT_IDS = Object.freeze(list.map((u) => u.id));

/** Units every player owns from the start (plus each faction's starter unit). */
const STARTER_UNITS = Object.freeze(["swordsman", "spearman", "archer", "shield_guard", "axeman", "slinger", "king"]);

/** Unit is ranged when it attacks from further than 1 square. */
function isRangedUnit(u) {
  return u.range > 1 && u.cls !== "Heavy" && u.id !== "spearman";
}

/** Every tag a unit has, including derived ones. */
function unitTags(u) {
  const t = new Set(u.tags);
  if (u.def >= 12) t.add("armored");
  if (u.cls === "Ranged" || (u.range >= 3 && u.cls !== "Siege")) t.add("ranged");
  if (u.cls === "Siege") t.add("siege");
  return t;
}

function unlockPrice(u) {
  return RARITY_INFO[u.rarity].unlock + Math.round(u.cost * 2);
}

function unlockLevel(u) {
  return RARITY_INFO[u.rarity].level;
}

const CATEGORY_ORDER = [
  ["Infantry", "Infantry: ground soldiers"],
  ["Ranged", "Ranged: distance attackers"],
  ["Cavalry", "Cavalry: mounted units"],
  ["Heavy", "Heavy: elite warriors"],
  ["Support", "Support: battlefield specialists"],
  ["Siege", "Siege: battlefield machines"],
  ["Fantasy", "Fantasy: magical warriors"],
  ["Unique", "Unique: unusual battlefield pieces"],
];

return { CLASSES, RARITIES, RARITY_INFO, DICE, HP_SCALE, UNITS, UNIT_BY_ID, UNIT_IDS, STARTER_UNITS, isRangedUnit, unitTags, unlockPrice, unlockLevel, CATEGORY_ORDER };
})();

// ===== src/data/factions.js =====
const __m_src_data_factions_js = (() => {
const { UNIT_BY_ID } = __m_src_data_units_js;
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

const ARMY_BUDGET = 200;
const ARMY_CAPACITY = 12;

const F = (o) => Object.freeze(o);

const FACTIONS = Object.freeze([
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

const FACTION_BY_ID = Object.freeze(Object.fromEntries(FACTIONS.map((f) => [f.id, f])));
const FACTION_IDS = Object.freeze(FACTIONS.map((f) => f.id));

/** Can this faction field this unit at all? */
function factionCanUse(factionId, unitId) {
  const u = UNIT_BY_ID[unitId];
  if (!u || !FACTION_BY_ID[factionId]) return false;
  return u.factions === "all" || u.factions.includes(factionId);
}

/** Units in a faction's roster, in database order. */
function factionRoster(factionId) {
  return Object.values(UNIT_BY_ID).filter((u) => factionCanUse(factionId, u.id));
}

/** Point cost of a unit for a faction (Ironforge pays 10% more). */
function unitCost(factionId, unitId) {
  const u = UNIT_BY_ID[unitId];
  const f = FACTION_BY_ID[factionId];
  if (!u) return 0;
  const pct = (f && f.mods.costPct) || 0;
  return Math.round(u.cost * (1 + pct / 100));
}

function armyCapacity(factionId) {
  const f = FACTION_BY_ID[factionId];
  return (f && f.mods.capacity) || ARMY_CAPACITY;
}

/** Units a faction has without unlocking: global starters plus its starter unit. */
function isStarterFor(factionId, unitId, starterUnits) {
  const f = FACTION_BY_ID[factionId];
  return starterUnits.includes(unitId) || (f && f.starter === unitId);
}

return { ARMY_BUDGET, ARMY_CAPACITY, FACTIONS, FACTION_BY_ID, FACTION_IDS, factionCanUse, factionRoster, unitCost, armyCapacity, isStarterFor };
})();

// ===== src/data/maps.js =====
const __m_src_data_maps_js = (() => {

/*
 * Battlefields. Maps are purely visual: they never change the rules (there are no
 * map modifiers yet). Each one has its own environment model, lighting, ground,
 * scenery and particles. The board is always 10 x 10.
 *
 * bloom (optional) tunes the glow on High and Ultra. Glow picks up anything brighter
 * than the threshold before tone mapping, so bright maps (snow, marble) need a higher
 * threshold or their sunlit ground glows too and the whole view turns white.
 */
const BOARD_SIZE = 10;
const DEPLOY_ROWS = 2;

const M = (o) => Object.freeze(o);

const MAPS = Object.freeze([
  M({
    id: "royal_courtyard", name: "Royal Castle Courtyard", short: "Courtyard",
    desc: "Sunlit flagstones inside the walls of a great royal castle, banners snapping from every tower.",
    sky: ["#7fb2e6", "#dfe9f2"], fog: "#c9d6e2", fogNear: 28, fogFar: 70,
    sun: { color: "#fff1d6", intensity: 2.6, pos: [12, 20, 8] }, hemi: ["#cfe3ff", "#6b5a44", 0.85],
    board: "stone", particles: "dust", exposure: 1.0, music: "battle",
  }),
  M({
    id: "frozen_fortress", name: "Frozen Northern Fortress", short: "Frozen",
    desc: "A snowbound fortress in the northern peaks. Ice glitters on the battlements as snow drifts down.",
    sky: ["#9fb6cc", "#e6eef5"], fog: "#d7e3ee", fogNear: 20, fogFar: 60,
    sun: { color: "#dfefff", intensity: 2.1, pos: [-10, 16, 10] }, hemi: ["#e6f2ff", "#5a6a7a", 1.0],
    board: "ice", particles: "snow", exposure: 0.95, music: "battle",
    bloom: { threshold: 1.6, strength: 0.35 },
  }),
  M({
    id: "enchanted_forest", name: "Enchanted Forest", short: "Forest",
    desc: "An ancient glade ringed by giant trees and glowing mushrooms, where fireflies drift in the green light.",
    sky: ["#2f4a3a", "#8fb38a"], fog: "#5d7d63", fogNear: 16, fogFar: 52,
    sun: { color: "#f5ffd9", intensity: 1.9, pos: [8, 18, -6] }, hemi: ["#bfe8c0", "#2a3a22", 0.9],
    board: "wood", particles: "fireflies", exposure: 1.05, music: "battle",
  }),
  M({
    id: "volcanic_wasteland", name: "Volcanic Wasteland", short: "Volcanic",
    desc: "Black rock and rivers of lava beneath a smoking volcano. Embers swirl on the hot wind.",
    sky: ["#2a0d08", "#a8401c"], fog: "#4a1a10", fogNear: 18, fogFar: 56,
    sun: { color: "#ffb27a", intensity: 2.0, pos: [-8, 14, -10] }, hemi: ["#ff9a6a", "#1a0a06", 0.8],
    board: "obsidian", particles: "embers", exposure: 1.0, music: "battle",
  }),
  M({
    id: "desert_kingdom", name: "Ancient Desert Kingdom", short: "Desert",
    desc: "Sandstone ruins and great pyramids under a blazing sun, with palms swaying at an oasis.",
    sky: ["#e8b66a", "#fbe8c4"], fog: "#e9cf9c", fogNear: 26, fogFar: 72,
    sun: { color: "#fff0c8", intensity: 3.0, pos: [14, 22, 4] }, hemi: ["#ffe7b8", "#8a5a2a", 0.9],
    board: "sandstone", particles: "sand", exposure: 0.95, music: "battle",
    bloom: { threshold: 1.1 },
  }),
  M({
    id: "haunted_graveyard", name: "Haunted Graveyard", short: "Graveyard",
    desc: "Crooked tombstones and dead trees around a ruined crypt, wrapped in a ghostly green mist.",
    sky: ["#0c0f1a", "#3a4a5a"], fog: "#2a3540", fogNear: 12, fogFar: 44,
    sun: { color: "#b8d0ff", intensity: 1.4, pos: [-10, 18, -4] }, hemi: ["#8aa0c0", "#141014", 0.7],
    board: "darkstone", particles: "wisps", exposure: 1.15, music: "battle",
  }),
  M({
    id: "dwarven_stronghold", name: "Dwarven Mountain Stronghold", short: "Stronghold",
    desc: "A great hall carved into the mountain, lit by forges and braziers, with a mighty stone gate behind.",
    sky: ["#1a1410", "#5a4030"], fog: "#2e2219", fogNear: 16, fogFar: 50,
    sun: { color: "#ffd2a0", intensity: 2.0, pos: [6, 18, 10] }, hemi: ["#ffc890", "#1a120c", 0.75],
    board: "iron", particles: "sparks", exposure: 1.1, music: "battle",
  }),
  M({
    id: "celestial_temple", name: "Celestial Temple", short: "Temple",
    desc: "A marble temple floating among the clouds, its pillars crowned with starlight.",
    sky: ["#3a4f8a", "#d8e4ff"], fog: "#c8d6f5", fogNear: 24, fogFar: 70,
    sun: { color: "#ffffff", intensity: 2.4, pos: [10, 22, -8] }, hemi: ["#e8eeff", "#6a7aa8", 1.0],
    board: "marble", particles: "sparkles", exposure: 1.0, music: "battle",
    bloom: { threshold: 1.9, strength: 0.35 },
  }),
]);

const MAP_BY_ID = Object.freeze(Object.fromEntries(MAPS.map((m) => [m.id, m])));
const MAP_IDS = Object.freeze(MAPS.map((m) => m.id));

return { BOARD_SIZE, DEPLOY_ROWS, MAPS, MAP_BY_ID, MAP_IDS };
})();

// ===== src/rules/rng.js =====
const __m_src_rules_rng_js = (() => {

/*
 * Random numbers. The rules engine never calls Math.random itself: whoever runs a
 * match passes in an rng() that returns a number in [0, 1).
 *   - Single player: a seeded mulberry32 generator in the browser.
 *   - Online: the Edge Function's crypto.getRandomValues. Clients never roll dice.
 */
function mulberry32(seed) {
  let a = seed >>> 0;
  return function rng() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function randomSeed() {
  return (Date.now() ^ Math.floor(Math.random() * 0x7fffffff)) >>> 0;
}

/** A fair six-sided die. */
function d6(rng) {
  return 1 + Math.min(5, Math.floor(rng() * 6));
}

function pick(rng, arr) {
  return arr[Math.min(arr.length - 1, Math.floor(rng() * arr.length))];
}

function shuffle(rng, arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

return { mulberry32, randomSeed, d6, pick, shuffle };
})();

// ===== src/rules/grid.js =====
const __m_src_rules_grid_js = (() => {

/*
 * The 10 x 10 grid: distances, neighbors, reachable squares and paths.
 *
 * Movement is orthogonal (up, down, left, right), one square per point of Movement.
 * Attack range uses the same distance (Manhattan). "Next to" means orthogonally
 * adjacent everywhere in the rules, so ranges and adjacency always agree.
 */
const DIRS = Object.freeze([[1, 0], [-1, 0], [0, 1], [0, -1]]);

const key = (x, y) => x * 16 + y;
const unkey = (k) => [k >> 4, k & 15];

function dist(ax, ay, bx, by) {
  return Math.abs(ax - bx) + Math.abs(ay - by);
}

function inBounds(size, x, y) {
  return x >= 0 && y >= 0 && x < size && y < size;
}

function neighbors(size, x, y) {
  const out = [];
  for (const [dx, dy] of DIRS) {
    const nx = x + dx, ny = y + dy;
    if (inBounds(size, nx, ny)) out.push([nx, ny]);
  }
  return out;
}

/**
 * Squares a unit can reach. passable(x,y) says whether it may step THROUGH a square,
 * standable(x,y) whether it may END there. Breadth-first search gives the shortest
 * orthogonal path to every square (all steps cost 1).
 * Returns Map(key -> { x, y, d, prev }).
 */
function reachable(size, sx, sy, budget, passable, standable) {
  const out = new Map();
  const seen = new Map([[key(sx, sy), { x: sx, y: sy, d: 0, prev: -1 }]]);
  let frontier = [[sx, sy]];
  for (let d = 1; d <= budget && frontier.length; d++) {
    const next = [];
    for (const [x, y] of frontier) {
      for (const [nx, ny] of neighbors(size, x, y)) {
        const k = key(nx, ny);
        if (seen.has(k)) continue;
        if (!passable(nx, ny)) continue;
        const node = { x: nx, y: ny, d, prev: key(x, y) };
        seen.set(k, node);
        next.push([nx, ny]);
        if (standable(nx, ny)) out.set(k, node);
      }
    }
    frontier = next;
  }
  out._all = seen;
  return out;
}

/** Path [[x,y],...] from the start (excluded) to the target square, from a reachable() result. */
function pathTo(reach, tx, ty) {
  const all = reach._all;
  let k = key(tx, ty);
  if (!reach.has(k)) return null;
  const path = [];
  while (k !== -1) {
    const n = all.get(k);
    if (!n || n.d === 0) break;
    path.push([n.x, n.y]);
    k = n.prev;
  }
  return path.reverse();
}

/**
 * A* search for one path, used by the AI to plan approaches beyond one turn of movement
 * (budget-free). Returns the path length or Infinity.
 */
function astarLength(size, sx, sy, tx, ty, passable) {
  if (sx === tx && sy === ty) return 0;
  const open = [[dist(sx, sy, tx, ty), 0, sx, sy]];
  const best = new Map([[key(sx, sy), 0]]);
  while (open.length) {
    let bi = 0;
    for (let i = 1; i < open.length; i++) if (open[i][0] < open[bi][0]) bi = i;
    const [, g, x, y] = open.splice(bi, 1)[0];
    if (g > (best.get(key(x, y)) ?? Infinity)) continue;
    for (const [nx, ny] of neighbors(size, x, y)) {
      if (nx === tx && ny === ty) return g + 1;
      if (!passable(nx, ny)) continue;
      const k = key(nx, ny);
      if (g + 1 < (best.get(k) ?? Infinity)) {
        best.set(k, g + 1);
        open.push([g + 1 + dist(nx, ny, tx, ty), g + 1, nx, ny]);
      }
    }
  }
  return Infinity;
}

return { DIRS, key, unkey, dist, inBounds, neighbors, reachable, pathTo, astarLength };
})();

// ===== src/rules/army.js =====
const __m_src_rules_army_js = (() => {
const { UNIT_BY_ID, STARTER_UNITS } = __m_src_data_units_js;
const { FACTION_BY_ID, ARMY_BUDGET, armyCapacity, unitCost, factionCanUse, isStarterFor } = __m_src_data_factions_js;
/*
 * Army building rules: budget, capacity, faction rosters, unlocks and copy limits.
 * Used by the Army Builder, the AI and the server (which re-checks every army).
 */

/** Is a unit available to this player for this faction? owned: Set of unlocked unit ids, or null = everything. */
function unitAvailable(factionId, unitId, owned) {
  if (!factionCanUse(factionId, unitId)) return false;
  if (!owned) return true;
  return isStarterFor(factionId, unitId, STARTER_UNITS) || owned.has(unitId);
}

function armyCost(factionId, unitIds) {
  return unitIds.reduce((s, id) => s + unitCost(factionId, id), 0);
}

/**
 * Checks an army. Returns { ok, error, cost, count, capacity }.
 * owned: Set of unlocked unit ids (null skips the unlock check, e.g. for the AI).
 */
function validateArmy(factionId, unitIds, owned = null) {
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
function unitStats(unitId, factionId) {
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
function sortArmy(unitIds) {
  const order = ["Unique", "Heavy", "Cavalry", "Infantry", "Ranged", "Fantasy", "Support", "Siege"];
  return unitIds.slice().sort((a, b) => {
    const ua = UNIT_BY_ID[a], ub = UNIT_BY_ID[b];
    return order.indexOf(ua.cls) - order.indexOf(ub.cls) || ub.cost - ua.cost || a.localeCompare(b);
  });
}

return { unitAvailable, armyCost, validateArmy, unitStats, sortArmy };
})();

// ===== src/rules/combat.js =====
const __m_src_rules_combat_js = (() => {
const { UNIT_BY_ID, DICE, unitTags } = __m_src_data_units_js;
const { FACTION_BY_ID } = __m_src_data_factions_js;
const { dist, DIRS } = __m_src_rules_grid_js;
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

const udef = (u) => UNIT_BY_ID[u.type];
function fxOf(u) {
  if (!u || u.structure) return {};
  const a = UNIT_BY_ID[u.type].ability;
  return (a.kind === "passive" && a.fx) || {};
}
const modsOf = (state, side) => (FACTION_BY_ID[state.players[side].faction] || {}).mods || {};

function unitAt(state, x, y) {
  for (const u of state.units) if (u.x === x && u.y === y) return u;
  return null;
}
function structureAt(state, x, y) {
  for (const s of state.structures) if (s.x === x && s.y === y) return s;
  return null;
}
function occupied(state, x, y) {
  return !!(unitAt(state, x, y) || structureAt(state, x, y));
}
function unitById(state, id) {
  return state.units.find((u) => u.id === id) || null;
}
function targetById(state, id) {
  return state.units.find((u) => u.id === id) || state.structures.find((s) => s.id === id) || null;
}

function adjacentUnits(state, x, y) {
  const out = [];
  for (const [dx, dy] of DIRS) {
    const u = unitAt(state, x + dx, y + dy);
    if (u) out.push(u);
  }
  return out;
}

function immune(u, what) {
  const f = fxOf(u);
  return !!(f.immune && f.immune.includes(what));
}

/** Aura effects a unit receives from allies (the best of each kind; a unit's own aura doesn't affect it). */
function auraOn(state, u) {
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

function buffTotals(u) {
  const t = { def: 0, roll: 0, dmgPct: 0 };
  for (const b of u.st.buffs || []) {
    t.def += b.def || 0;
    t.roll = Math.max(t.roll, b.roll || 0);
    t.dmgPct += b.dmgPct || 0;
  }
  return t;
}

function effMove(state, u) {
  let m = u.move;
  if (u.st.slow && !immune(u, "slow")) m -= u.st.slow.move || 0;
  m += (state.acts && state.acts.bonusMove && state.acts.bonusMove[u.id]) || 0;
  return Math.max(0, m);
}

function effRange(state, u) {
  return u.range + auraOn(state, u).rangedRange;
}

function effDef(state, t) {
  if (t.structure) return t.def;
  let d = t.def + buffTotals(t).def + auraOn(state, t).def;
  const f = fxOf(t);
  if (f.formationDef && adjacentUnits(state, t.x, t.y).some((a) => a.side === t.side)) d += f.formationDef;
  if (t.st.sunder) d -= t.st.sunder.amount;
  return Math.max(0, d);
}

function rollBonus(state, u) {
  let b = buffTotals(u).roll + (fxOf(u).rollBonus || 0);
  if (u.st.aim) b += u.st.aim.roll;
  return b;
}

/** Is the target hidden from this attacker by Camouflage? */
function hiddenFrom(state, att, tgt) {
  if (tgt.structure) return false;
  const s = fxOf(tgt).stealth;
  if (!s) return false;
  if (tgt.st.mark || tgt.st.revealed) return false;
  return dist(att.x, att.y, tgt.x, tgt.y) > s;
}

function tagsOf(t) {
  if (t.structure) return new Set(["structure"]);
  return unitTags(UNIT_BY_ID[t.type]);
}

/** Applies a roll bonus and Stone Skin to a natural roll. */
function finalRoll(state, att, tgt, natural, extraBonus = 0) {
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
function computeHit(state, att, tgt, roll, opts = {}) {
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
function rollDistribution(state, att, tgt, extraBonus = 0) {
  const fast = udef(att).speed === "fast";
  const nat = [0, 0, 0, 0, 0, 0, 0];
  for (let k = 1; k <= 6; k++) nat[k] = fast ? (k === 1 ? 1 / 36 : 7 / 36) : 1 / 6;
  const out = [0, 0, 0, 0, 0, 0, 0];
  for (let k = 1; k <= 6; k++) out[finalRoll(state, att, tgt, k, extraBonus).roll] += nat[k];
  return out;
}

/** Expected damage and kill chance of an attack (used by the AI and the attack preview). */
function expectedHit(state, att, tgt, opts = {}) {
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
function previewTable(state, att, tgt, opts = {}) {
  return [1, 3, 5, 6].map((r) => {
    const fr = r === 6 && !tgt.structure && fxOf(tgt).critShield ? 5 : r;
    const h = computeHit(state, att, tgt, fr, opts);
    return { roll: r, label: DICE[r].label, kind: DICE[r].kind, dmg: h.evaded ? 0 : h.dmg, evaded: h.evaded, basic: h.basic, pct: h.pct, mods: h.mods, def: h.def };
  });
}

return { udef, fxOf, modsOf, unitAt, structureAt, occupied, unitById, targetById, adjacentUnits, immune, auraOn, buffTotals, effMove, effRange, effDef, rollBonus, hiddenFrom, tagsOf, finalRoll, computeHit, rollDistribution, expectedHit, previewTable };
})();

// ===== src/rules/engine.js =====
const __m_src_rules_engine_js = (() => {
const { UNIT_BY_ID, DICE } = __m_src_data_units_js;
const { BOARD_SIZE, DEPLOY_ROWS } = __m_src_data_maps_js;
const { unitStats, validateArmy } = __m_src_rules_army_js;
const { d6 } = __m_src_rules_rng_js;
const { dist, key, reachable, pathTo, inBounds, DIRS } = __m_src_rules_grid_js;
const { udef, fxOf, modsOf, unitAt, structureAt, occupied, unitById, targetById, adjacentUnits, immune, effMove, effRange, hiddenFrom, finalRoll, computeHit } = __m_src_rules_combat_js;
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

const ENGINE_VERSION = 1;
/** A battle that reaches this many plies (single turns) ends in a draw. */
const MAX_PLIES = 200;

// ------------------------------------------------------------------ creation
/**
 * players: [{ faction, army: [unitId,...], name }, {...}]. Side 0 deploys on rows 0-1,
 * side 1 on rows 8-9.
 */
function createMatch({ mapId, players, size = BOARD_SIZE }) {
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

function deployRows(state, side) {
  const rows = [];
  for (let i = 0; i < DEPLOY_ROWS; i++) rows.push(side === 0 ? i : state.size - 1 - i);
  return rows;
}

function inDeployZone(state, side, x, y) {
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
function validateDeployment(state, side, placements) {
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

function applyDeployment(state, side, placements) {
  const err = validateDeployment(state, side, placements);
  if (err) throw new Error(err);
  state.units = state.units.filter((u) => u.side !== side);
  for (const pl of placements) state.units.push(makeUnit(state, side, pl.type, pl.x, pl.y));
  state.players[side].deployed = true;
}

/** Both sides deployed: reveal, pick the first player at random, start turn 1. */
function startBattle(state, rng, firstSide = null) {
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
function redactForSide(state, side) {
  if (state.phase !== "deploy") return state;
  const s = JSON.parse(JSON.stringify(state));
  s.units = s.units.filter((u) => u.side === side);
  return s;
}

// ------------------------------------------------------------------ queries
function unitsOf(state, side) {
  return state.units.filter((u) => u.side === side);
}

function armyAlive(state, side) {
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
function legalMoves(state, unitOrId) {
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
function attackBlock(state, u) {
  if (state.phase !== "battle") return "The battle hasn't started.";
  if (u.side !== state.active) return "It's not your turn.";
  if (state.acts.attacked) return "You already attacked this turn.";
  if (u.bornTurn === state.turn) return "Summoned units can't act on the turn they appear.";
  if (u.st.stun && !immune(u, "stun")) return "This unit is Stunned.";
  if (udef(u).speed === "slow" && state.acts.moved === u.id) return "Slow units can't attack after moving.";
  return "";
}

function canTarget(state, u, t, from = null) {
  if (!t || t.side === u.side) return false;
  const ux = from ? from.x : u.x, uy = from ? from.y : u.y;
  const d = dist(ux, uy, t.x, t.y);
  if (d < (u.minRange || 1) || d > effRange(state, u)) return false;
  if (hiddenFrom(state, from ? { ...u, x: ux, y: uy } : u, t)) return false;
  return true;
}

/** Enemy units and structures this unit can attack now. */
function attackTargets(state, unitOrId) {
  const u = typeof unitOrId === "string" ? unitById(state, unitOrId) : unitOrId;
  if (!u || attackBlock(state, u)) return [];
  const out = [];
  for (const t of state.units) if (canTarget(state, u, t)) out.push(t);
  for (const s of state.structures) if (canTarget(state, u, s)) out.push(s);
  return out;
}

function abilityInfo(u) {
  const a = udef(u).ability;
  return a.kind === "active" ? a : null;
}

function abilityBlock(state, u) {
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
function abilityTargets(state, unitOrId) {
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
function abilityArea(state, u, tx, ty) {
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
function applyAction(state, action, rng) {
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
function actionStatus(state) {
  return { moved: !!state.acts.moved, attacked: !!state.acts.attacked, ability: !!state.acts.ability };
}

/** Checks both armies at match creation (used by the server and single player). */
function validateArmies(players, ownedBySide = [null, null]) {
  for (let i = 0; i < players.length; i++) {
    const v = validateArmy(players[i].faction, players[i].army, ownedBySide[i]);
    if (!v.ok) return `Player ${i + 1}: ${v.error}`;
  }
  return "";
}

function cloneState(state) {
  return JSON.parse(JSON.stringify(state));
}


return { UNIT_BY_ID, ENGINE_VERSION, MAX_PLIES, createMatch, deployRows, inDeployZone, validateDeployment, applyDeployment, startBattle, redactForSide, unitsOf, armyAlive, legalMoves, attackBlock, canTarget, attackTargets, abilityInfo, abilityBlock, abilityTargets, abilityArea, applyAction, actionStatus, validateArmies, cloneState };
})();

// ===== supabase/functions/rise-of-empires/server.js =====
const __m_supabase_functions_rise_of_empires_server_js = (() => {
const { createMatch, applyDeployment, validateDeployment, startBattle, applyAction, redactForSide, deployRows } = __m_src_rules_engine_js;
const { validateArmy } = __m_src_rules_army_js;
const { mulberry32 } = __m_src_rules_rng_js;
const { FACTION_BY_ID } = __m_src_data_factions_js;
const { MAP_IDS, MAP_BY_ID } = __m_src_data_maps_js;
/*
 * RISE OF EMPIRES game server (server-authoritative multiplayer, unlocks and rewards).
 *
 * Plain JavaScript with no Supabase or Deno specifics: it reaches the database through
 * a small data-access object (dal), so the same code runs
 *   - in the Supabase Edge Function (entry.js wires dal to supabase-js with the
 *     service role), and
 *   - in Node tests (tests/server.test.mjs wires dal to an in-memory fake).
 *
 * What the server decides (never the browser):
 *   - whether an army is legal (budget, capacity, faction roster, the player's unlocks);
 *   - every dice roll (crypto random), every move, attack and ability, by running the
 *     shared rules engine (src/rules/engine.js) on its own saved state;
 *   - turn order, turn timers, disconnections, the winner;
 *   - gold and XP (in SQL, once per match), unlock prices (from the unit catalog);
 *   - single-player rewards, after replaying the whole match with the dice seed it
 *     issued at the start.
 * Browsers send only requests: "move unit a3 to (4,5)", "attack b7", "end turn".
 */

const LIMITS = Object.freeze({
  TURN_MS: 90000, // a turn that runs out ends automatically
  TURN_GRACE_MS: 4000,
  TIMEOUTS_TO_FORFEIT: 3, // three missed turns in a row lose the match
  DEPLOY_MS: 200000, // undeployed armies are placed automatically after this
  ABANDON_MS: 90000, // the opponent may claim the win after this long without a sign of life
  SAVE_RETRIES: 5,
  SOLO_MAX_ACTIONS: 4000,
});

class HttpError extends Error {
  constructor(status, code, message) {
    super(message || code);
    this.status = status;
    this.code = code;
  }
}

const ERR = {
  bad_request: [400, "Bad request."],
  not_signed_in: [401, "Sign in to play online."],
  not_in_match: [403, "You're not a player in that match."],
  not_host: [403, "Only the host can do that."],
  not_found: [404, "That match doesn't exist any more."],
  bad_army: [409, "That army isn't valid."],
  wrong_phase: [409, "The match isn't at that stage."],
  not_your_turn: [409, "It's not your turn."],
  illegal: [409, "That move isn't allowed."],
  not_ready: [409, "Both players need to choose an army and be ready."],
  too_early: [409, "Your opponent is still connected."],
  replay_failed: [409, "That match couldn't be verified, so it can't pay rewards."],
  busy: [503, "The server is busy. Try again."],
};
function httpError(code, message) {
  const [status, text] = ERR[code] || [400, code];
  return new HttpError(status, code, message || text);
}

const DIFFS = ["easy", "normal", "hard", "expert"];
const isStr = (v, max = 64) => typeof v === "string" && v.length > 0 && v.length <= max;
const isId = (v) => isStr(v, 64) && /^[0-9a-f-]{36}$/i.test(v);

/** Only the fields an action may carry, with the right types. */
function cleanAction(a) {
  if (!a || typeof a !== "object") return null;
  const t = a.type;
  if (t === "end") return { type: "end" };
  if (t === "move" && isStr(a.unit, 12) && Number.isInteger(a.x) && Number.isInteger(a.y)) return { type: "move", unit: a.unit, x: a.x, y: a.y };
  if (t === "attack" && isStr(a.unit, 12) && isStr(a.target, 12)) return { type: "attack", unit: a.unit, target: a.target };
  if (t === "ability" && isStr(a.unit, 12)) {
    const out = { type: "ability", unit: a.unit };
    if (Number.isInteger(a.x) && Number.isInteger(a.y)) { out.x = a.x; out.y = a.y; }
    return out;
  }
  return null;
}

function cleanArmy(army) {
  if (!Array.isArray(army) || army.length > 16) return null;
  if (!army.every((id) => isStr(id, 32))) return null;
  return army.slice();
}

function cleanPlacements(list) {
  if (!Array.isArray(list) || list.length > 16) return null;
  const out = [];
  for (const p of list) {
    if (!p || !isStr(p.type, 32) || !Number.isInteger(p.x) || !Number.isInteger(p.y)) return null;
    out.push({ type: p.type, x: p.x, y: p.y });
  }
  return out;
}

/** Places an army automatically (deployment timer ran out). */
function autoPlacements(state, side, rng) {
  const rows = deployRows(state, side);
  const squares = [];
  for (const y of rows) for (let x = 0; x < state.size; x++) squares.push({ x, y });
  // front row first, centre outwards, a little shuffled
  squares.sort((a, b) => Math.abs(a.y - (side === 0 ? 1 : state.size - 2)) - Math.abs(b.y - (side === 0 ? 1 : state.size - 2)) || Math.abs(a.x - 4.5) - Math.abs(b.x - 4.5) + (rng() - 0.5));
  return state.players[side].army.map((type, i) => ({ type, ...squares[i] }));
}

function createRoeServer({ dal, rng, broadcast = async () => {}, now = () => Date.now() }) {
  const iso = (ms) => new Date(ms).toISOString();

  async function ownedSet(uid) {
    return new Set(await dal.ownedUnits(uid));
  }

  async function checkArmy(uid, faction, army) {
    if (!FACTION_BY_ID[faction]) throw httpError("bad_army", "Choose a faction.");
    const a = cleanArmy(army);
    if (!a) throw httpError("bad_army");
    const v = validateArmy(faction, a, await ownedSet(uid));
    if (!v.ok) throw httpError("bad_army", v.error);
    return a;
  }

  async function loadMatch(uid, matchId) {
    if (!isId(matchId)) throw httpError("bad_request");
    const m = await dal.getMatch(matchId);
    if (!m) throw httpError("not_found");
    const players = await dal.getPlayers(matchId);
    const me = players.find((p) => p.player_id === uid);
    if (!me) throw httpError("not_in_match");
    return { m, players, me, side: me.side };
  }

  const uidOfSide = (m, side) => (side === 0 ? m.player_one_id : m.player_two_id);

  function publicMatch(m, players, state) {
    const sideOf = (id) => (id ? (id === m.player_one_id ? 0 : 1) : null);
    return {
      id: m.id, code: m.match_type === "private" ? m.match_code : null, type: m.match_type, status: m.status, map: m.map_id,
      turn: m.current_turn, activeSide: sideOf(m.active_player_id), winnerSide: m.status === "completed" ? sideOf(m.winner_id) : null,
      endReason: m.end_reason, turnDeadline: m.turn_deadline, deployDeadline: m.deploy_deadline, drawOfferSide: sideOf(m.draw_offer_by),
      version: m.version, serverNow: iso(now()), seq: state ? state.seq || 0 : 0,
    };
  }

  function publicPlayers(m, players, viewerSide) {
    return players.sort((a, b) => a.side - b.side).map((p) => ({
      side: p.side, name: p.display_name, avatar: p.avatar_url, level: p.level, faction: p.faction_id,
      // the opponent's army list is shown once deployment is over
      army: p.side === viewerSide || m.status === "battle" || m.status === "completed" || m.status === "lobby" ? p.army_configuration : null,
      armySize: Array.isArray(p.army_configuration) ? p.army_configuration.length : 0,
      lobbyReady: p.lobby_ready, deployReady: p.deployment_ready,
      seenAgo: Math.max(0, now() - Date.parse(p.last_seen)), result: p.result, gold: p.reward_amount, xp: p.xp_awarded, note: p.reward_note,
    }));
  }

  /** Reads the engine state, applies fn(state) and saves it (retrying on concurrent saves). */
  async function mutate(matchId, fn) {
    for (let attempt = 0; attempt < LIMITS.SAVE_RETRIES; attempt++) {
      const row = await dal.getState(matchId);
      if (!row) throw httpError("not_found");
      const state = row.state;
      const out = await fn(state);
      if (out && out.noSave) return out;
      state.seq = (state.seq || 0) + 1;
      if (await dal.saveState(matchId, state, row.version)) return { ...out, state };
    }
    throw httpError("busy");
  }

  async function startDeployment(m, players) {
    const p0 = players.find((p) => p.side === 0), p1 = players.find((p) => p.side === 1);
    const state = createMatch({
      mapId: m.map_id,
      players: [
        { faction: p0.faction_id, army: p0.army_configuration, name: p0.display_name },
        { faction: p1.faction_id, army: p1.army_configuration, name: p1.display_name },
      ],
    });
    state.seq = 0;
    state.timeouts = [0, 0];
    await dal.insertState(m.id, state); // does nothing if another request created it first
    const row = await dal.getState(m.id);
    return row ? row.state : state;
  }

  /** Public matches are created in SQL; their engine state is created on first use. */
  async function ensureState(matchId) {
    const row = await dal.getState(matchId);
    if (row) return row.state;
    const m = await dal.getMatch(matchId);
    if (!m || m.status !== "deploy") return null;
    const players = await dal.getPlayers(matchId);
    if (players.length < 2) return null;
    return startDeployment(m, players);
  }

  async function sendState(m, payload) {
    try {
      await broadcast(m.id, payload);
    } catch (e) {
      /* players also poll, so a lost broadcast only delays an update */
    }
  }

  async function finishIfOver(m, state, events) {
    if (state.phase !== "over") return null;
    const winner = state.winner === 0 || state.winner === 1 ? uidOfSide(m, state.winner) : null;
    const pub = { ...state, players: state.players };
    const results = await dal.rpc("rise_of_empires_complete_match", {
      p_match: m.id, p_winner: winner, p_reason: state.endReason || "eliminated", p_turn: state.turn,
      p_kills: { 0: state.kills[0], 1: state.kills[1] }, p_state: pub,
    });
    const bySide = {};
    for (const [uid, r] of Object.entries(results || {})) bySide[uid === m.player_one_id ? 0 : 1] = r;
    await sendState(m, { kind: "over", seq: state.seq, results: bySide, winner: state.winner, reason: state.endReason });
    return bySide;
  }

  /**
   * Applies one action for `side` and publishes the result. action may be a function
   * of the fresh state; guard(state) may throw to cancel (used by the turn timer).
   */
  async function act(m, side, action, playerId, extraEvents = [], guard = null) {
    let applied = null;
    const out = await mutate(m.id, (state) => {
      if (guard) guard(state);
      const a = typeof action === "function" ? action(state) : action;
      applied = a;
      if (state.phase === "over") throw httpError("wrong_phase", "The match is over.");
      if (a.type !== "resign" && a.type !== "forfeit" && a.type !== "draw") {
        if (state.phase !== "battle") throw httpError("wrong_phase");
        if (state.active !== side) throw httpError("not_your_turn");
      }
      const before = state.turn;
      const res = applyAction(state, a, rng);
      if (!res.ok) throw httpError("illegal", res.error);
      state.timeouts = state.timeouts || [0, 0];
      if (playerId) state.timeouts[side] = 0;
      return { events: [...extraEvents, ...res.events], turnChanged: state.turn !== before };
    });
    const state = out.state;
    const t = now();
    const patch = {
      current_turn: state.turn,
      active_player_id: state.phase === "battle" ? uidOfSide(m, state.active) : null,
      board_state: state.phase === "battle" || state.phase === "over" ? state : null,
      updated_at: iso(t),
    };
    if (out.turnChanged) { patch.turn_deadline = iso(t + LIMITS.TURN_MS); patch.draw_offer_by = null; }
    await dal.updateMatch(m.id, patch);
    await dal.insertEvent({ match_id: m.id, player_id: playerId || null, turn_number: state.turn, event_type: applied.type, event_data: { action: applied, events: out.events } });
    await sendState(m, { kind: "events", seq: state.seq, events: out.events, state, turnDeadline: patch.turn_deadline || m.turn_deadline });
    const results = await finishIfOver(m, state, out.events);
    return { ok: true, seq: state.seq, events: out.events, state, results };
  }

  /** Turn and deployment timers. Any player's request can trigger them. Returns true if something changed. */
  async function processTimers(m, players) {
    const t = now();
    try {
      if (m.status === "battle" && m.turn_deadline && Date.parse(m.turn_deadline) + LIMITS.TURN_GRACE_MS < t) {
        const row = await dal.getState(m.id);
        if (!row || row.state.phase !== "battle") return false;
        const side = row.state.active, turnAt = row.state.turn;
        let forfeit = false;
        await act(m, side, (state) => {
          state.timeouts = state.timeouts || [0, 0];
          state.timeouts[side] = (state.timeouts[side] || 0) + 1;
          forfeit = state.timeouts[side] >= LIMITS.TIMEOUTS_TO_FORFEIT;
          return forfeit ? { type: "forfeit", side } : { type: "end" };
        }, null, [{ t: "timeout", side }], (state) => {
          if (state.phase !== "battle" || state.turn !== turnAt || state.active !== side) throw httpError("wrong_phase");
        });
        return true;
      }
      if (m.status === "deploy" && m.deploy_deadline && Date.parse(m.deploy_deadline) < t) {
        await ensureState(m.id);
        let changed = false;
        for (const p of players) if (!p.deployment_ready) { await deploy(m, p, null); changed = true; }
        return changed;
      }
    } catch (e) {
      if (e instanceof HttpError) return false;
      throw e;
    }
    return false;
  }

  async function deploy(m, player, placements) {
    const side = player.side;
    const out = await mutate(m.id, (state) => {
      if (state.phase !== "deploy") throw httpError("wrong_phase", "Deployment is over.");
      const list = placements || autoPlacements(state, side, rng);
      const err = validateDeployment(state, side, list);
      if (err) throw httpError("illegal", err);
      applyDeployment(state, side, list);
      let events = [];
      if (state.players.every((p) => p.deployed)) events = startBattle(state, rng);
      return { events, started: state.phase === "battle" };
    });
    await dal.updatePlayer(m.id, side, { deployment_ready: true, last_seen: iso(now()) });
    const state = out.state;
    if (out.started) {
      const t = now();
      await dal.updateMatch(m.id, {
        status: "battle", current_turn: state.turn, active_player_id: uidOfSide(m, state.active), board_state: state,
        turn_deadline: iso(t + LIMITS.TURN_MS), updated_at: iso(t),
      });
      await dal.insertEvent({ match_id: m.id, player_id: null, turn_number: state.turn, event_type: "start", event_data: { events: out.events } });
      await sendState(m, { kind: "start", seq: state.seq, events: out.events, state, turnDeadline: iso(t + LIMITS.TURN_MS) });
    } else {
      await dal.updateMatch(m.id, { updated_at: iso(now()) });
      await sendState(m, { kind: "deployed", seq: state.seq, side });
    }
    return { ok: true, started: out.started, seq: state.seq };
  }

  async function view(uid, matchId, depth = 0) {
    const { m, players, me, side } = await loadMatch(uid, matchId);
    await dal.updatePlayer(matchId, side, { last_seen: iso(now()) });
    if (depth === 0 && await processTimers(m, players)) return view(uid, matchId, 1);
    let state = null;
    if (m.status === "deploy") state = await ensureState(matchId);
    else if (m.status === "battle" || m.status === "completed") {
      const row = await dal.getState(matchId);
      state = row ? row.state : m.board_state;
    }
    return {
      side,
      match: publicMatch(m, players, state),
      players: publicPlayers(m, players, side),
      state: state ? redactForSide(state, side) : null,
      me: { lobbyReady: me.lobby_ready, deployReady: me.deployment_ready },
    };
  }

  // ------------------------------------------------------------------ operations
  const OPS = {
    async unlock(uid, b) {
      if (!isStr(b.unit, 32)) throw httpError("bad_request");
      return await dal.rpc("rise_of_empires_unlock_unit", { p_uid: uid, p_unit: b.unit });
    },

    // ---------------- single player (signed-in players only; guests play offline)
    async solo_start(uid, b) {
      if (!DIFFS.includes(b.difficulty)) throw httpError("bad_request", "Unknown difficulty.");
      if (!MAP_BY_ID[b.map]) throw httpError("bad_request", "Unknown battlefield.");
      const army = await checkArmy(uid, b.faction, b.army);
      const opp = cleanArmy(b.opponentArmy);
      if (!opp || !FACTION_BY_ID[b.opponentFaction]) throw httpError("bad_request");
      const v = validateArmy(b.opponentFaction, opp, null);
      if (!v.ok) throw httpError("bad_army", "Opponent army: " + v.error);
      const seed = Math.floor(rng() * 2147483646) + 1;
      const id = await dal.insertSolo({
        player_id: uid, difficulty: b.difficulty, faction_id: b.faction, opponent_faction: b.opponentFaction,
        map_id: b.map, army, opponent_army: opp, seed,
      });
      return { soloId: id, seed };
    },

    async solo_finish(uid, b) {
      if (!isId(b.soloId)) throw httpError("bad_request");
      const s = await dal.getSolo(b.soloId);
      if (!s || s.player_id !== uid) throw httpError("not_found", "That single-player match wasn't found.");
      if (s.status === "completed") return await dal.rpc("rise_of_empires_award_solo", { p_solo: s.id, p_uid: uid, p_result: s.result, p_turns: s.turns || 0, p_kills: 0 });
      const dep = Array.isArray(b.deployments) ? b.deployments.map(cleanPlacements) : [];
      const actions = Array.isArray(b.actions) ? b.actions : null;
      if (dep.length !== 2 || !dep[0] || !dep[1] || !actions || actions.length > LIMITS.SOLO_MAX_ACTIONS) throw httpError("replay_failed");
      const state = createMatch({ mapId: s.map_id, players: [{ faction: s.faction_id, army: s.army }, { faction: s.opponent_faction, army: s.opponent_army }] });
      try {
        applyDeployment(state, 0, dep[0]);
        applyDeployment(state, 1, dep[1]);
      } catch (e) {
        throw httpError("replay_failed", "Deployment couldn't be verified.");
      }
      const dice = mulberry32(Number(s.seed));
      startBattle(state, dice);
      for (let i = 0; i < actions.length && state.phase === "battle"; i++) {
        const raw = actions[i];
        const a = raw && raw.type === "resign" ? (raw.side === 0 ? { type: "resign", side: 0 } : null) : cleanAction(raw);
        if (!a) throw httpError("replay_failed");
        const res = applyAction(state, a, dice);
        if (!res.ok) throw httpError("replay_failed", `Action ${i + 1} couldn't be verified: ${res.error}`);
      }
      if (state.phase !== "over") throw httpError("replay_failed", "The match isn't finished.");
      const result = state.winner === 0 ? "win" : state.winner === 1 ? "loss" : "draw";
      return await dal.rpc("rise_of_empires_award_solo", { p_solo: s.id, p_uid: uid, p_result: result, p_turns: state.turn, p_kills: state.kills[0] });
    },

    // ---------------- public matchmaking
    async queue_join(uid, b) {
      const army = await checkArmy(uid, b.faction, b.army);
      const map = MAP_IDS[Math.floor(rng() * MAP_IDS.length)];
      const r = await dal.rpc("rise_of_empires_enqueue", { p_uid: uid, p_faction: b.faction, p_army: army, p_map: map });
      if (r && r.match_id) await ensureState(r.match_id);
      return r;
    },
    async queue_status(uid) {
      const r = await dal.rpc("rise_of_empires_queue_status", { p_uid: uid });
      if (r && r.match_id) await ensureState(r.match_id);
      return r;
    },
    async queue_cancel(uid) {
      await dal.rpc("rise_of_empires_leave_all", { p_uid: uid });
      return { ok: true };
    },

    // ---------------- private lobbies
    async private_create(uid) {
      return await dal.rpc("rise_of_empires_create_private", { p_uid: uid });
    },
    async private_join(uid, b) {
      if (!isStr(b.code, 12)) throw httpError("bad_request", "Enter the six-character room code.");
      return await dal.rpc("rise_of_empires_join_private", { p_uid: uid, p_code: b.code });
    },
    async lobby_set(uid, b) {
      const { m, players, me, side } = await loadMatch(uid, b.match);
      if (m.status !== "lobby") throw httpError("wrong_phase");
      const patch = { last_seen: iso(now()) };
      if (b.faction !== undefined || b.army !== undefined) {
        if (!FACTION_BY_ID[b.faction]) throw httpError("bad_army", "Choose a faction.");
        patch.faction_id = b.faction;
        patch.army_configuration = cleanArmy(b.army || []) || [];
        patch.lobby_ready = false;
      }
      if (b.ready !== undefined) {
        const faction = patch.faction_id || me.faction_id;
        const army = patch.army_configuration || me.army_configuration;
        if (b.ready) await checkArmy(uid, faction, army);
        patch.lobby_ready = !!b.ready;
      }
      await dal.updatePlayer(m.id, side, patch);
      const mpatch = { updated_at: iso(now()), version: m.version + 1 };
      if (b.map !== undefined) {
        if (side !== 0) throw httpError("not_host", "Only the host chooses the battlefield.");
        if (!MAP_BY_ID[b.map]) throw httpError("bad_request", "Unknown battlefield.");
        mpatch.map_id = b.map;
      }
      await dal.updateMatch(m.id, mpatch);
      return { ok: true };
    },
    async lobby_start(uid, b) {
      const { m, players, side } = await loadMatch(uid, b.match);
      if (side !== 0) throw httpError("not_host", "Only the host can start the match.");
      if (m.status !== "lobby") throw httpError("wrong_phase");
      if (players.length < 2 || !players.every((p) => p.lobby_ready)) throw httpError("not_ready");
      for (const p of players) await checkArmy(p.player_id, p.faction_id, p.army_configuration);
      const t = now();
      const ok = await dal.updateMatch(m.id, { status: "deploy", started_at: iso(t), deploy_deadline: iso(t + LIMITS.DEPLOY_MS), updated_at: iso(t), version: m.version + 1 }, "lobby");
      if (!ok) throw httpError("wrong_phase");
      await startDeployment({ ...m, status: "deploy" }, players);
      await sendState(m, { kind: "deploy", seq: 0 });
      return { ok: true };
    },
    async lobby_leave(uid, b) {
      if (b.match) {
        const { m, side } = await loadMatch(uid, b.match);
        if (m.status === "deploy" || m.status === "battle") return OPS.resign(uid, b);
        if (side === 1 || m.status === "lobby") await dal.rpc("rise_of_empires_leave_all", { p_uid: uid });
      } else await dal.rpc("rise_of_empires_leave_all", { p_uid: uid });
      return { ok: true };
    },

    // ---------------- match
    async state(uid, b) {
      return await view(uid, b.match);
    },
    async ping(uid, b) {
      const { m, players, side } = await loadMatch(uid, b.match);
      await dal.updatePlayer(m.id, side, { last_seen: iso(now()) });
      const changed = await processTimers(m, players);
      const opp = players.find((p) => p.side !== side);
      return {
        ok: true, changed, status: m.status, version: m.version, turnDeadline: m.turn_deadline, serverNow: iso(now()),
        opponentSeenAgo: opp ? Math.max(0, now() - Date.parse(opp.last_seen)) : null, abandonAfter: LIMITS.ABANDON_MS,
      };
    },
    async deploy(uid, b) {
      const { m, players, me } = await loadMatch(uid, b.match);
      if (m.status !== "deploy") throw httpError("wrong_phase", "Deployment is over.");
      if (me.deployment_ready) throw httpError("wrong_phase", "Your army is already deployed.");
      const list = cleanPlacements(b.placements);
      if (!list) throw httpError("bad_request");
      await ensureState(m.id);
      return await deploy(m, me, list);
    },
    async action(uid, b) {
      const { m, side } = await loadMatch(uid, b.match);
      if (m.status !== "battle") throw httpError("wrong_phase", m.status === "completed" ? "The match is over." : "The battle hasn't started.");
      const a = cleanAction(b.action);
      if (!a) throw httpError("bad_request");
      await dal.updatePlayer(m.id, side, { last_seen: iso(now()) });
      return await act(m, side, a, uid);
    },
    async resign(uid, b) {
      const { m, side } = await loadMatch(uid, b.match);
      if (m.status !== "battle" && m.status !== "deploy") throw httpError("wrong_phase");
      await ensureState(m.id);
      return await act(m, side, { type: "resign", side }, uid);
    },
    async draw_offer(uid, b) {
      const { m, side } = await loadMatch(uid, b.match);
      if (m.status !== "battle") throw httpError("wrong_phase");
      if (m.draw_offer_by && m.draw_offer_by !== uid) {
        // both offered: that's agreement
        return await act(m, side, { type: "draw" }, uid);
      }
      await dal.updateMatch(m.id, { draw_offer_by: uid, updated_at: iso(now()), version: m.version + 1 });
      await sendState(m, { kind: "draw_offer", side });
      return { ok: true };
    },
    async draw_answer(uid, b) {
      const { m, side } = await loadMatch(uid, b.match);
      if (m.status !== "battle" || !m.draw_offer_by || m.draw_offer_by === uid) throw httpError("wrong_phase", "There's no draw offer to answer.");
      if (b.accept) return await act(m, side, { type: "draw" }, uid);
      await dal.updateMatch(m.id, { draw_offer_by: null, updated_at: iso(now()), version: m.version + 1 });
      await sendState(m, { kind: "draw_declined", side });
      return { ok: true };
    },
    /** The opponent has been silent too long: claim the win. */
    async claim(uid, b) {
      const { m, players, side } = await loadMatch(uid, b.match);
      if (m.status !== "battle" && m.status !== "deploy") throw httpError("wrong_phase");
      const opp = players.find((p) => p.side !== side);
      if (!opp || now() - Date.parse(opp.last_seen) < LIMITS.ABANDON_MS) throw httpError("too_early");
      await ensureState(m.id);
      return await act(m, opp.side, { type: "forfeit", side: opp.side }, null, [{ t: "abandoned", side: opp.side }]);
    },
  };

  async function handle(uid, body) {
    try {
      if (!body || typeof body !== "object" || typeof body.op !== "string") throw httpError("bad_request");
      if (!uid) throw httpError("not_signed_in");
      const fn = OPS[body.op];
      if (!fn) throw httpError("bad_request", "Unknown operation.");
      const out = await fn(uid, body);
      return { status: 200, body: out };
    } catch (e) {
      if (e instanceof HttpError) return { status: e.status, body: { error: e.code, message: e.message } };
      const msg = String((e && e.message) || e);
      const rule = msg.match(/ROE:\s*(.*)$/s);
      if (rule) return { status: 409, body: { error: "rule", message: rule[1].trim() } };
      return { status: 500, body: { error: "server", message: "The game server had a problem. Try again." }, internal: msg };
    }
  }

  return { handle, OPS };
}

return { LIMITS, HttpError, httpError, cleanAction, autoPlacements, createRoeServer };
})();

// ===== supabase/functions/rise-of-empires/entry.js =====
{
const { createRoeServer } = __m_supabase_functions_rise_of_empires_server_js;
/*
 * Supabase Edge Function entry (Deno). Wires server.js to the database with the
 * service-role key, which only exists here on the server and never in the browser.
 *
 * Do not deploy this file directly: run `node tools/build-edge.mjs`, which bundles the
 * shared rules engine, the unit, faction and map data, server.js and this file into
 * index.ts.
 */

const SUPABASE_URL = Deno.env.get("SUPABASE_URL");

function serviceKey() {
  const legacy = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (legacy) return legacy;
  try {
    const keys = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") || "{}");
    return keys.default || Object.values(keys)[0];
  } catch (e) {
    return undefined;
  }
}
const SERVICE_KEY = serviceKey();

const admin = createClient(SUPABASE_URL, SERVICE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

/** Dice and seeds come from the operating system's cryptographic random source. */
function cryptoRandom() {
  const buf = new Uint32Array(2);
  crypto.getRandomValues(buf);
  return (buf[0] * 2 ** 21 + (buf[1] >>> 11)) / 2 ** 53;
}

async function must(promise) {
  const { data, error } = await promise;
  if (error) {
    const e = new Error(String(error.message || error.details || error.code));
    e.cause = error;
    throw e;
  }
  return data;
}

const T = {
  matches: "rise_of_empires_matches",
  players: "rise_of_empires_match_players",
  state: "rise_of_empires_match_state",
  events: "rise_of_empires_match_events",
  solo: "rise_of_empires_solo_matches",
};

const dal = {
  async rpc(name, args) {
    return await must(admin.rpc(name, args));
  },
  async ownedUnits(uid) {
    return (await must(admin.rpc("rise_of_empires_owned_units", { p_uid: uid }))) || [];
  },
  async getMatch(id) {
    return await must(admin.from(T.matches).select("*").eq("id", id).maybeSingle());
  },
  async getPlayers(matchId) {
    return await must(admin.from(T.players).select("*").eq("match_id", matchId));
  },
  /** Returns true if a row was updated (optionally only while it has status expectStatus). */
  async updateMatch(id, patch, expectStatus = null) {
    let q = admin.from(T.matches).update(patch).eq("id", id);
    if (expectStatus) q = q.eq("status", expectStatus);
    const rows = await must(q.select("id"));
    return rows.length === 1;
  },
  async updatePlayer(matchId, side, patch) {
    await must(admin.from(T.players).update(patch).eq("match_id", matchId).eq("side", side));
  },
  async getState(id) {
    return await must(admin.from(T.state).select("state, version").eq("match_id", id).maybeSingle());
  },
  async insertState(id, state) {
    await must(admin.from(T.state).upsert({ match_id: id, state, version: 0 }, { onConflict: "match_id", ignoreDuplicates: true }));
  },
  /** Saves only if nobody saved since we read version `expected` (optimistic locking). */
  async saveState(id, state, expected) {
    const rows = await must(
      admin.from(T.state)
        .update({ state, version: expected + 1, updated_at: new Date().toISOString() })
        .eq("match_id", id)
        .eq("version", expected)
        .select("match_id"),
    );
    return rows.length === 1;
  },
  async insertEvent(row) {
    await must(admin.from(T.events).insert(row));
  },
  async insertSolo(row) {
    const r = await must(admin.from(T.solo).insert(row).select("id").single());
    return r.id;
  },
  async getSolo(id) {
    return await must(admin.from(T.solo).select("*").eq("id", id).maybeSingle());
  },
};

/** Sends validated results to both players on the private match channel. */
async function broadcast(matchId, payload) {
  const headers = { "Content-Type": "application/json", apikey: SERVICE_KEY };
  if (String(SERVICE_KEY).startsWith("eyJ")) headers.Authorization = `Bearer ${SERVICE_KEY}`;
  const res = await fetch(`${SUPABASE_URL}/realtime/v1/api/broadcast`, {
    method: "POST",
    headers,
    body: JSON.stringify({ messages: [{ topic: `roe-match:${matchId}`, event: "server", payload, private: true }] }),
  });
  if (!res.ok) console.warn("rise-of-empires: broadcast failed", res.status);
}

const server = createRoeServer({ dal, rng: cryptoRandom, broadcast });

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });

// Sign-ins are checked here (getUser), so the function is deployed with verify_jwt off.
// That works with both the legacy JWT secret and the newer JWT signing keys.
const userCache = new Map();
async function userIdFor(token) {
  if (!token) return null;
  const hit = userCache.get(token);
  if (hit && hit.until > Date.now()) return hit.uid;
  const { data, error } = await admin.auth.getUser(token);
  const uid = !error && data && data.user ? data.user.id : null;
  if (uid) {
    if (userCache.size > 500) userCache.clear();
    userCache.set(token, { uid, until: Date.now() + 60000 });
  }
  return uid;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    const asked = req.headers.get("Access-Control-Request-Headers");
    return new Response("ok", { headers: { ...CORS, "Access-Control-Allow-Headers": asked || CORS["Access-Control-Allow-Headers"], "Access-Control-Max-Age": "86400" } });
  }
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);
  const token = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
  const uid = await userIdFor(token);
  let body;
  try {
    body = await req.json();
  } catch (e) {
    return json({ error: "bad_request", message: "Body must be JSON." }, 400);
  }
  const res = await server.handle(uid, body);
  if (res.internal) console.error("rise-of-empires:", res.internal);
  return json(res.body, res.status);
});

}
