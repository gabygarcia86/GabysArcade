/*
 * Battlefields. Maps are purely visual: they never change the rules (there are no
 * map modifiers yet). Each one has its own environment model, lighting, ground,
 * scenery and particles. The board is always 10 x 10.
 *
 * bloom (optional) tunes the glow on High and Ultra. Glow picks up anything brighter
 * than the threshold before tone mapping, so bright maps (snow, marble) need a higher
 * threshold or their sunlit ground glows too and the whole view turns white.
 */
export const BOARD_SIZE = 10;
export const DEPLOY_ROWS = 2;

const M = (o) => Object.freeze(o);

export const MAPS = Object.freeze([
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

export const MAP_BY_ID = Object.freeze(Object.fromEntries(MAPS.map((m) => [m.id, m])));
export const MAP_IDS = Object.freeze(MAPS.map((m) => m.id));
