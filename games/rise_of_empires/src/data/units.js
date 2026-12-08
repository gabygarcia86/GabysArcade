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

export const CLASSES = ["Infantry", "Ranged", "Cavalry", "Heavy", "Support", "Siege", "Fantasy", "Unique"];
export const RARITIES = ["common", "uncommon", "rare", "epic", "legendary"];
export const RARITY_INFO = Object.freeze({
  common: { label: "Common", color: "#c9c4b8", unlock: 100, level: 1, max: 6 },
  uncommon: { label: "Uncommon", color: "#5fbf6a", unlock: 200, level: 1, max: 4 },
  rare: { label: "Rare", color: "#4f9cf0", unlock: 400, level: 3, max: 3 },
  epic: { label: "Epic", color: "#b06cf0", unlock: 750, level: 6, max: 2 },
  legendary: { label: "Legendary", color: "#f0a83c", unlock: 1200, level: 10, max: 1 },
});

/** Hit table for the six-sided die. */
export const DICE = Object.freeze({
  1: { kind: "weak", label: "Weak Hit", mult: 0.5 },
  2: { kind: "weak", label: "Weak Hit", mult: 0.5 },
  3: { kind: "medium", label: "Medium Hit", mult: 1.0 },
  4: { kind: "medium", label: "Medium Hit", mult: 1.0 },
  5: { kind: "hard", label: "Hard Hit", mult: 1.5 },
  6: { kind: "critical", label: "Critical Hit", mult: 2.0 },
});

const ALL = "all";
export const HP_SCALE = 0.65;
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

export const UNITS = Object.freeze(list);
export const UNIT_BY_ID = Object.freeze(Object.fromEntries(list.map((u) => [u.id, u])));
export const UNIT_IDS = Object.freeze(list.map((u) => u.id));

/** Units every player owns from the start (plus each faction's starter unit). */
export const STARTER_UNITS = Object.freeze(["swordsman", "spearman", "archer", "shield_guard", "axeman", "slinger", "king"]);

/** Unit is ranged when it attacks from further than 1 square. */
export function isRangedUnit(u) {
  return u.range > 1 && u.cls !== "Heavy" && u.id !== "spearman";
}

/** Every tag a unit has, including derived ones. */
export function unitTags(u) {
  const t = new Set(u.tags);
  if (u.def >= 12) t.add("armored");
  if (u.cls === "Ranged" || (u.range >= 3 && u.cls !== "Siege")) t.add("ranged");
  if (u.cls === "Siege") t.add("siege");
  return t;
}

export function unlockPrice(u) {
  return RARITY_INFO[u.rarity].unlock + Math.round(u.cost * 2);
}

export function unlockLevel(u) {
  return RARITY_INFO[u.rarity].level;
}

export const CATEGORY_ORDER = [
  ["Infantry", "Infantry: ground soldiers"],
  ["Ranged", "Ranged: distance attackers"],
  ["Cavalry", "Cavalry: mounted units"],
  ["Heavy", "Heavy: elite warriors"],
  ["Support", "Support: battlefield specialists"],
  ["Siege", "Siege: battlefield machines"],
  ["Fantasy", "Fantasy: magical warriors"],
  ["Unique", "Unique: unusual battlefield pieces"],
];
