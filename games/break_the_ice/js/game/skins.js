/*
 * Penguin skins. Every skin shares Pebble's rig and animations; a skin can
 *   accessories  show accessory meshes from penguin.glb (ACC_*)
 *   hat          tuck away Pebble's head tuft so it doesn't poke through
 *   tint         multiply the feather colours (1 = unchanged): { back, belly }
 *   swap         put other materials on the body: { PG_Body: "PV_GoldBody", ... }
 *                (the PV_* materials ride along in penguin.glb, made in Blender)
 *   pose         a held expression: { eyes: size, lids: 0..1, jaw: 0..1, brows: [raise, angry] }
 *   fx           particles around Pebble: gold | crystal | shadow | lava | stars | bubbles | disco
 *   tier         "legendary" for the five rarest
 *   unlock       { type, value, text }, see unlockProgress() for the types
 *
 * The list runs roughly from easiest to hardest to unlock, so the Penguins screen
 * reads as a path through the game.
 */
export const SKINS = [
  // ------------------------------------------------------------------ the originals
  {
    id: "classic",
    name: "Classic Pebble",
    blurb: "The one and only. Slightly nervous around water.",
    accessories: [],
    unlock: null,
  },
  {
    id: "construction",
    name: "Construction Pebble",
    blurb: "Hard hat on. Breaking ice is technically demolition.",
    accessories: ["ACC_HardHat", "ACC_SafetyVest", "ACC_ToolBelt"],
    hat: true,
    unlock: { type: "games", value: 3, text: "Play 3 games" },
  },
  {
    id: "explorer",
    name: "Explorer Pebble",
    blurb: "Pith helmet, trusty scarf, no sense of direction.",
    accessories: ["ACC_PithHelmet", "ACC_ScarfRed"],
    hat: true,
    unlock: { type: "round", value: 3, text: "Clear round 3 in Classic" },
  },
  {
    id: "chef",
    name: "Chef Pebble",
    blurb: "Specialty: fish. Also fish. Tonight's special? Fish.",
    accessories: ["ACC_ChefHat", "ACC_Apron", "ACC_Spoon"],
    hat: true,
    unlock: { type: "pickups", value: 5, text: "Collect 5 power-ups in total" },
  },
  {
    id: "pirate",
    name: "Pirate Pebble",
    blurb: "Sails the seven floes. Can't swim either.",
    accessories: ["ACC_Tricorn", "ACC_Eyepatch"],
    hat: true,
    tint: { back: [0.8, 0.8, 0.85] },
    unlock: { type: "blocks", value: 150, text: "Break 150 ice blocks in total" },
  },
  {
    id: "bumblebee",
    name: "Bumblebee Pebble",
    blurb: "Bzzzz. The wings are purely for show.",
    accessories: ["ACC_Antennae", "ACC_BeeWings"],
    hat: true,
    swap: { PG_Body: "PV_BeeBody", PG_Dark: "PV_BeeDark", PG_Belly: "PV_BeeBelly" },
    unlock: { type: "challenges", value: 2, text: "Complete 2 challenges" },
  },
  {
    id: "cowboy",
    name: "Cowboy Pebble",
    blurb: "This floe ain't big enough for the both of us.",
    accessories: ["ACC_CowboyHat", "ACC_Bandana", "ACC_CowboyBoots", "ACC_SheriffBadge"],
    hat: true,
    unlock: { type: "round", value: 5, text: "Clear round 5 in Classic" },
  },
  {
    id: "snowboard",
    name: "Snowboard Pebble",
    blurb: "Shreds powder. Board stays on at all times.",
    accessories: ["ACC_Beanie", "ACC_Goggles", "ACC_Snowboard"],
    hat: true,
    unlock: { type: "combo", value: 5, text: "Hit a x5 combo" },
  },
  {
    id: "basketball",
    name: "Baller Pebble",
    blurb: "Number 23. Can't jump, but what a dribble.",
    accessories: ["ACC_Jersey", "ACC_Sweatbands", "ACC_Sneakers", "ACC_Basketball"],
    unlock: { type: "score", value: 10000, text: "Score 10,000 in one game" },
  },
  {
    id: "firefighter",
    name: "Firefighter Pebble",
    blurb: "Fights fires at the South Pole. Very quiet job.",
    accessories: ["ACC_FireHelmet", "ACC_FireJacket", "ACC_OxygenTank"],
    hat: true,
    unlock: { type: "survival", value: 120, text: "Stay dry for 2 minutes in one game" },
  },
  {
    id: "detective",
    name: "Detective Pebble",
    blurb: "Who cracked the ice? It was you. It's always you.",
    accessories: ["ACC_DetectiveHat", "ACC_TrenchCoat", "ACC_MagnifyingGlass"],
    hat: true,
    unlock: { type: "dodges", value: 5, text: "Dodge 5 leaping fish" },
  },
  {
    id: "dinosaur",
    name: "Dino Pebble",
    blurb: "RAWR! (A tiny, adorable rawr.)",
    accessories: ["ACC_DinoHood", "ACC_DinoSpikes", "ACC_DinoTail"],
    hat: true,
    swap: { PG_Body: "PV_DinoBody", PG_Dark: "PV_DinoDark", PG_Belly: "PV_DinoBelly" },
    unlock: { type: "blocks", value: 500, text: "Break 500 ice blocks in total" },
  },
  {
    id: "superhero",
    name: "Super Pebble",
    blurb: "Faster than a falling icicle. Cape: decorative.",
    accessories: ["ACC_HeroCape", "ACC_HeroMask", "ACC_HeroEmblem", "ACC_HeroBelt"],
    swap: { PG_Body: "PV_HeroBody", PG_Dark: "PV_HeroDark", PG_Belly: "PV_HeroBelly", PG_Feet: "PV_HeroBoots" },
    unlock: { type: "combo", value: 6, text: "Hit a x6 combo" },
  },
  {
    id: "royal",
    name: "Royal Pebble",
    blurb: "Rules the iceberg with a velvet flipper.",
    accessories: ["ACC_Crown", "ACC_Mantle"],
    hat: true,
    tint: { back: [1.35, 1.0, 1.7], belly: [1.0, 0.97, 0.88] },
    unlock: { type: "score", value: 20000, text: "Score 20,000 in one game" },
  },
  {
    id: "ninja",
    name: "Ninja Pebble",
    blurb: "Silent. Deadly. Waddles a bit loud, honestly.",
    accessories: ["ACC_NinjaHeadband", "ACC_NinjaSword", "ACC_NinjaSash"],
    swap: { PG_Body: "PV_NinjaBody", PG_Dark: "PV_NinjaDark", PG_Belly: "PV_NinjaBelly" },
    pose: { lids: 0.22, brows: [-0.004, 0.25] },
    unlock: { type: "wave", value: 4, text: "Clear wave 4 in Time Attack" },
  },
  {
    id: "rockstar",
    name: "Rockstar Pebble",
    blurb: "One chord. Plays it with total confidence.",
    accessories: ["ACC_LeatherJacket", "ACC_Shades", "ACC_Guitar"],
    unlock: { type: "lifetime", value: 100000, text: "Score 100,000 points across all games" },
  },
  {
    id: "knight",
    name: "Knight Pebble",
    blurb: "Sworn to protect the realm. The realm is one ice floe.",
    accessories: ["ACC_KnightHelmet", "ACC_Armor", "ACC_Shield", "ACC_KnightSword"],
    hat: true,
    unlock: { type: "challenges", value: 5, text: "Complete 5 challenges" },
  },
  {
    id: "astronaut",
    name: "Astronaut Pebble",
    blurb: "Trained for zero gravity. Unprepared for slippery ice.",
    accessories: ["ACC_Bubble", "ACC_JetPack"],
    unlock: { type: "challenges", value: 8, text: "Complete 8 challenges" },
  },
  {
    id: "robot",
    name: "Robo-Pebble",
    blurb: "BEEP BOOP. DOES NOT COMPUTE: WHY ICE SLIPPERY.",
    accessories: ["ACC_RobotParts"],
    hat: true,
    swap: {
      PG_Body: "PV_RobotBody", PG_Dark: "PV_RobotDark", PG_Belly: "PV_RobotBelly", PG_Beak: "PV_RobotBeak",
      PG_Feet: "PV_RobotDark", PG_EyeWhite: "PV_EyeDark", PG_Pupil: "PV_GlowCyanEye",
    },
    unlock: { type: "games", value: 25, text: "Play 25 games" },
  },
  {
    id: "zombie",
    name: "Zombie Pebble",
    blurb: "Braaains... no wait. Fiiish.",
    accessories: ["ACC_TornClothes"],
    swap: { PG_Body: "PV_ZombieBody", PG_Dark: "PV_ZombieDark", PG_Belly: "PV_ZombieBelly", PG_EyeWhite: "PV_ZombieEye" },
    pose: { lids: 0.45, jaw: 0.4, eyes: [1.15, 0.8], head: 0.12 },
    unlock: { type: "survival", value: 300, text: "Stay dry for 5 minutes in one game" },
  },
  {
    id: "vampire",
    name: "Count Pebbula",
    blurb: "Vants to suck your... krill. Hates sunny days.",
    accessories: ["ACC_VampCape", "ACC_Fangs", "ACC_SlickHair"],
    hat: true,
    swap: { PG_Body: "PV_VampBody", PG_Dark: "PV_VampDark", PG_Belly: "PV_VampBelly" },
    pose: { lids: 0.18, brows: [0, 0.2] },
    unlock: { type: "round", value: 8, text: "Clear round 8 in Classic" },
  },
  {
    id: "scientist",
    name: "Mad Scientist Pebble",
    blurb: "It's not a mistake, it's an experiment! (It was a mistake.)",
    accessories: ["ACC_LabCoat", "ACC_LabGoggles", "ACC_CrazyHair", "ACC_Flask"],
    hat: true,
    pose: { eyes: 1.12 },
    fx: "bubbles",
    unlock: { type: "pickups", value: 40, text: "Collect 40 power-ups in total" },
  },
  {
    id: "wizard",
    name: "Wizard Pebble",
    blurb: "You shall not... slip. (Slips.)",
    accessories: ["ACC_WizardHat", "ACC_WizardRobe", "ACC_WizardStaff"],
    hat: true,
    fx: "stars",
    unlock: { type: "score", value: 35000, text: "Score 35,000 in one game" },
  },
  {
    id: "mummy",
    name: "Mummy Pebble",
    blurb: "Wrapped up warm for 3,000 years. Still cold.",
    accessories: ["ACC_Bandages"],
    hat: true,
    swap: {
      PG_Body: "PV_MummyBody", PG_Dark: "PV_MummyDark", PG_Belly: "PV_MummyBelly",
      PG_EyeWhite: "PV_EyeDark", PG_Pupil: "PV_GlowYellow", PG_Cheek: "PV_MummyBelly",
    },
    pose: { lids: 0.3 },
    unlock: { type: "blocks", value: 1500, text: "Break 1,500 ice blocks in total" },
  },
  {
    id: "disco",
    name: "Disco Pebble",
    blurb: "Stayin' afloat, stayin' afloat. Ah, ah, ah, ah.",
    accessories: ["ACC_DiscoSuit", "ACC_DiscoShades", "ACC_PlatformShoes", "ACC_DiscoAfro"],
    hat: true,
    fx: "disco",
    unlock: { type: "taScore", value: 25000, text: "Score 25,000 in Time Attack" },
  },
  {
    id: "dragon",
    name: "Dragon Pebble",
    blurb: "Breathes fire. Lives on ice. Has questions.",
    accessories: ["ACC_DragonHorns", "ACC_DragonWings", "ACC_DragonTail", "ACC_DragonSpikes"],
    hat: true,
    swap: { PG_Body: "PV_DragonBody", PG_Dark: "PV_DragonDark", PG_Belly: "PV_DragonBelly" },
    pose: { brows: [0, 0.18] },
    unlock: { type: "combo", value: 8, text: "Hit a x8 combo" },
  },

  // ------------------------------------------------------------------ legendary
  {
    id: "golden",
    tier: "legendary",
    name: "Golden Pebble",
    blurb: "Solid gold, from beak to toe. Sinks even faster.",
    accessories: [],
    swap: { PG_Body: "PV_GoldBody", PG_Dark: "PV_GoldDark", PG_Belly: "PV_GoldBelly", PG_Beak: "PV_GoldBright", PG_Feet: "PV_GoldBright" },
    fx: "gold",
    unlock: { type: "lifetime", value: 500000, text: "Score 500,000 points across all games" },
  },
  {
    id: "crystal",
    tier: "legendary",
    name: "Crystal Pebble",
    blurb: "Carved from a glacier's heart. Glows a little at night.",
    accessories: ["ACC_Crystals"],
    hat: true,
    swap: {
      PG_Body: "PV_CrystalBody", PG_Dark: "PV_CrystalDark", PG_Belly: "PV_CrystalBelly", PG_Beak: "PV_CrystalBright",
      PG_Feet: "PV_CrystalBright", PG_Cheek: "PV_CrystalBright",
    },
    fx: "crystal",
    unlock: { type: "challenges", value: 14, text: "Complete every challenge" },
  },
  {
    id: "shadow",
    tier: "legendary",
    name: "Shadow Pebble",
    blurb: "Nobody sees it coming. Mostly because it's dark.",
    accessories: [],
    swap: {
      PG_Body: "PV_ShadowBody", PG_Dark: "PV_ShadowDark", PG_Belly: "PV_ShadowBelly", PG_EyeWhite: "PV_EyeDark",
      PG_Pupil: "PV_GlowPurpleEye", PG_Cheek: "PV_ShadowBelly",
    },
    pose: { lids: 0.32, brows: [0, 0.22] },
    fx: "shadow",
    unlock: { type: "round", value: 12, text: "Clear round 12 in Classic" },
  },
  {
    id: "lava",
    tier: "legendary",
    name: "Lava Pebble",
    blurb: "Hot stuff. The ice is genuinely worried.",
    accessories: [],
    swap: {
      PG_Body: "PV_LavaBody", PG_Dark: "PV_LavaDark", PG_Belly: "PV_LavaBelly", PG_Beak: "PV_LavaBeak", PG_Feet: "PV_LavaBeak",
      PG_EyeWhite: "PV_EyeDark", PG_Pupil: "PV_GlowOrangeEye", PG_Cheek: "PV_LavaBeak",
    },
    fx: "lava",
    unlock: { type: "combo", value: 10, text: "Hit a x10 combo" },
  },
  {
    id: "alien",
    tier: "legendary",
    name: "Alien Pebble",
    blurb: "Came in peace. Stayed for the fish.",
    accessories: ["ACC_AlienAntennae", "ACC_AlienSuit"],
    hat: true,
    swap: { PG_Body: "PV_AlienBody", PG_Dark: "PV_AlienDark", PG_Belly: "PV_AlienBelly", PG_EyeWhite: "PV_AlienEye", PG_Pupil: "PV_AlienEye" },
    pose: { eyes: 1.3 },
    unlock: { type: "penguins", value: 29, text: "Unlock every other penguin" },
  },
];

// the alien asks for every penguin except itself and the free classic one
SKINS.find((s) => s.id === "alien").unlock.value = SKINS.length - 2;

export const ALL_ACCESSORIES = [...new Set(SKINS.flatMap((s) => s.accessories))];
// every body material any skin swaps out, so a new skin can put them all back
export const SWAPPED_SLOTS = [...new Set(SKINS.flatMap((s) => Object.keys(s.swap || {})))];
export const LEGENDARY = SKINS.filter((s) => s.tier === "legendary");
export const REGULAR = SKINS.filter((s) => s.tier !== "legendary");

// How far the save has got on each kind of requirement.
export function statFor(type, save) {
  switch (type) {
    case "round": return save.bestRound;
    case "blocks": return save.totalBlocks;
    case "combo": return save.bestCombo;
    case "score": return Math.max(save.best.classic, save.best.time_attack);
    case "taScore": return save.best.time_attack;
    case "challenges": return Object.values(save.challenges).filter((c) => c && c.done).length;
    case "games": return save.gamesPlayed;
    case "pickups": return save.totalPickups;
    case "dodges": return save.totalDodges;
    case "survival": return save.longestSurvival;
    case "lifetime": return save.totalScore;
    case "wave": return save.bestWave;
    case "penguins": return save.unlocked.filter((id) => id !== "alien").length - 1; // classic is free
    default: return 0;
  }
}

// Progress toward a skin, from 0 to 1, using the save data.
export function unlockProgress(skin, save) {
  if (!skin.unlock) return 1;
  return Math.min(1, (statFor(skin.unlock.type, save) || 0) / skin.unlock.value);
}

// "37 / 150", "1:12 / 2:00", "x4 / x5" for the Penguins screen.
export function progressText(skin, save) {
  if (!skin.unlock) return "";
  const { type, value } = skin.unlock;
  const have = Math.min(value, statFor(type, save) || 0);
  if (type === "survival") {
    const t = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
    return `${t(have)} / ${t(value)}`;
  }
  if (type === "combo") return `x${have} / x${value}`;
  return `${Math.floor(have).toLocaleString()} / ${value.toLocaleString()}`;
}

// The locked penguin the player is closest to, for the "next penguin" hint.
export function nextSkin(save) {
  let best = null;
  let bestP = -1;
  for (const skin of SKINS) {
    if (save.unlocked.includes(skin.id) || !skin.unlock) continue;
    const p = unlockProgress(skin, save) + (skin.tier === "legendary" ? -0.25 : 0);
    if (p > bestP) {
      bestP = p;
      best = skin;
    }
  }
  return best;
}

// Unlocks every skin whose requirement is met. Returns the newly unlocked skins.
export function checkUnlocks(save) {
  const fresh = [];
  // twice, so unlocking the last regular penguin can unlock the alien in the same pass
  for (let pass = 0; pass < 2; pass++) {
    for (const skin of SKINS) {
      if (save.unlocked.includes(skin.id)) continue;
      if (unlockProgress(skin, save) >= 1) {
        save.unlocked.push(skin.id);
        if (!save.newSkins.includes(skin.id)) save.newSkins.push(skin.id);
        fresh.push(skin);
      }
    }
  }
  return fresh;
}
