/*
 * Penguin skins. Every skin shares Pebble's rig and animations; a skin shows a set of
 * accessory meshes from penguin.glb and can tint the feathers.
 * tint.back / tint.belly multiply the feather colours (1 = unchanged).
 */
export const SKINS = [
  {
    id: "classic",
    name: "Classic Pebble",
    blurb: "The one and only. Slightly nervous around water.",
    accessories: [],
    unlock: null,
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
    id: "pirate",
    name: "Pirate Pebble",
    blurb: "Sails the seven floes. Can't swim either.",
    accessories: ["ACC_Tricorn", "ACC_Eyepatch"],
    hat: true,
    tint: { back: [0.8, 0.8, 0.85] },
    unlock: { type: "blocks", value: 150, text: "Break 150 ice blocks in total" },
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
    id: "royal",
    name: "Royal Pebble",
    blurb: "Rules the iceberg with a velvet flipper.",
    accessories: ["ACC_Crown", "ACC_Mantle"],
    hat: true,
    tint: { back: [1.35, 1.0, 1.7], belly: [1.0, 0.97, 0.88] },
    unlock: { type: "score", value: 20000, text: "Score 20,000 in one game" },
  },
  {
    id: "astronaut",
    name: "Astronaut Pebble",
    blurb: "Trained for zero gravity. Unprepared for slippery ice.",
    accessories: ["ACC_Bubble", "ACC_JetPack"],
    unlock: { type: "challenges", value: 8, text: "Complete 8 challenges" },
  },
];

export const ALL_ACCESSORIES = [...new Set(SKINS.flatMap((s) => s.accessories))];

// Progress toward a skin, from 0 to 1, using the save data.
export function unlockProgress(skin, save) {
  if (!skin.unlock) return 1;
  const { type, value } = skin.unlock;
  const have = {
    round: save.bestRound,
    blocks: save.totalBlocks,
    combo: save.bestCombo,
    score: Math.max(save.best.classic, save.best.time_attack),
    challenges: Object.values(save.challenges).filter((c) => c && c.done).length,
  }[type] || 0;
  return Math.min(1, have / value);
}

// Unlocks every skin whose requirement is met. Returns the newly unlocked skins.
export function checkUnlocks(save) {
  const fresh = [];
  for (const skin of SKINS) {
    if (save.unlocked.includes(skin.id)) continue;
    if (unlockProgress(skin, save) >= 1) {
      save.unlocked.push(skin.id);
      fresh.push(skin);
    }
  }
  return fresh;
}
