/* Tables the rules are built on: enemies, weapons, upgrades and the overworld. Tune the game here. */

// ---------------------------------------------------------------- Enemies
// hp, tier (points), w/h body in pixels, v speed. air: flies. soft: no damage from touching it.
// spiky: hurts if you land on it. sheet: which sprite sheet holds it.
const E = (sheet, name, hp, tier, w, h, v, more) => ({ sheet, name, hp, tier, w, h, v, ...more });
export const ENEMIES = {
  // Bugs
  crawler: E("bugs", "Crawler Bug", 2, "small", 20, 14, 0.5),
  flybug: E("bugs", "Flying Bug", 2, "small", 20, 16, 0.7, { air: true }),
  armorbug: E("bugs", "Armored Bug", 6, "medium", 24, 18, 0.45, { spiky: true }),
  hopper: E("bugs", "Jumping Bug", 3, "small", 20, 20, 1.3),
  bombug: E("bugs", "Exploding Bug", 3, "small", 18, 20, 0.55),
  glitchbug: E("bugs", "Glitch Bug", 3, "medium", 22, 18, 0.7),
  sparkbug: E("bugs", "Electric Bug", 4, "medium", 22, 18, 0.45, { spiky: true }),
  giantbug: E("bugs", "Giant Bug", 22, "large", 44, 38, 0.35),
  swarmlet: E("bugs", "Bug Swarm", 1, "small", 12, 10, 1.1, { air: true, group: 4 }),
  // Viruses
  virus: E("viruses", "Basic Virus", 3, "small", 20, 20, 0.6, { air: true }),
  speedvirus: E("viruses", "Speed Virus", 3, "medium", 26, 18, 4.2, { air: true }),
  lockvirus: E("viruses", "Encrypted Virus", 6, "medium", 24, 26, 0.3, { air: true, spiky: true }),
  splitvirus: E("viruses", "Splitting Virus", 5, "medium", 26, 22, 1.5, { air: true }),
  wingvirus: E("viruses", "Flying Virus", 3, "medium", 26, 20, 1.2, { air: true }),
  datavirus: E("viruses", "Data Virus", 5, "medium", 24, 24, 0.3, { air: true }),
  shieldvirus: E("viruses", "Shield Virus", 5, "medium", 24, 24, 0.5, { air: true, spiky: true }),
  heavyvirus: E("viruses", "Heavy Virus", 24, "large", 42, 40, 0.4, { air: true }),
  // Junk mail
  envelope: E("mail_glitches", "Flying Envelope", 2, "small", 24, 16, 0.9, { air: true }),
  spambot: E("mail_glitches", "Spam Bot", 5, "medium", 22, 34, 0),
  notifier: E("mail_glitches", "Notification", 4, "medium", 20, 22, 0.3, { air: true }),
  mailbomb: E("mail_glitches", "Mail Bomb", 4, "medium", 22, 22, 1.2),
  attachment: E("mail_glitches", "Attachment", 4, "medium", 26, 24, 0.4, { spiky: true }),
  // Glitches
  deadpixel: E("mail_glitches", "Dead Pixel", 2, "small", 18, 20, 1.1),
  lagghost: E("mail_glitches", "Lag Ghost", 4, "medium", 22, 24, 0.6, { air: true, ghost: true }),
  nullpointer: E("mail_glitches", "Null Pointer", 4, "medium", 20, 26, 3.2, { air: true }),
  screentear: E("mail_glitches", "Screen Tear", 6, "medium", 18, 40, 0.25),
  // Other software
  popup: E("software", "Pop-up Window", 4, "medium", 30, 26, 0.8, { air: true }),
  corruptfile: E("software", "Corrupted File", 5, "medium", 20, 30, 0.5),
  drone: E("software", "Malware Drone", 4, "medium", 32, 18, 1.1, { air: true }),
  brokenusb: E("software", "Broken USB Device", 5, "medium", 30, 18, 2.6),
  rogueapp: E("software", "Rogue Application", 9, "large", 28, 36, 0.35),
  firebot: E("software", "Firewall Breaker", 8, "large", 24, 34, 0.5),
  errormsg: E("software", "Error Message", 5, "medium", 28, 26, 0.9, { spiky: true }),
  zombieprocess: E("software", "Zombie Process", 4, "medium", 20, 34, 0.35),
};
/*
 * Enemies that stop, charge up and shoot. at: where the shot leaves, from the middle of the feet
 * (x forward). glow: the colour ramp of the charge in the art. rest: frames between two shots.
 * art_source/pixel_craft/pipeline/enemies.mjs reads this too, so picture and shot always match.
 */
export const CASTS = {
  crawler: { at: [10, -5], glow: "lime", rest: 190, range: 190 },
  flybug: { at: [2, -3], glow: "yellow", rest: 170, range: 220 },
  armorbug: { at: [-3, -20], glow: "cyan", rest: 190, range: 220 },
  hopper: { at: [13, -13], glow: "lime", rest: 150, range: 220 },
  bombug: { at: [0, -24], rest: 200, range: 210 },
  glitchbug: { at: [12, -11], glow: "pink", rest: 170, range: 230 },
  giantbug: { at: [23, -12], glow: "lime", rest: 170, range: 260 },
  virus: { at: [10, -10], glow: "pink", rest: 220, range: 210 },
  wingvirus: { at: [0, -5], glow: "orange", rest: 180, range: 230 },
  shieldvirus: { at: [14, -14], rest: 210, range: 220 },
  attachment: { at: [13, -19], glow: "cyan", rest: 180, range: 220 },
  deadpixel: { at: [10, -15], glow: "pink", rest: 170, range: 220 },
  lagghost: { at: [10, -13], glow: "lav", rest: 200, range: 240 },
  nullpointer: { at: [0, -17], glow: "purple", rest: 0, range: 260 },
  screentear: { at: [9, -28], glow: "cyan", rest: 170, range: 250 },
  brokenusb: { at: [16, -8], glow: "cyan", rest: 170, range: 230 },
  firebot: { at: [14, -32], glow: "orange", rest: 160, range: 240 },
  zombieprocess: { at: [10, -30], rest: 170, range: 220 },
};
export const CAST = { fps: 9, fire: 27, end: 40 }; // frames of the shared "cast" animation
export const TIER_BP = { small: 4, medium: 8, large: 20, special: 30 };

// ---------------------------------------------------------------- Weapons
export const WEAPONS = [
  { id: "av", name: "AV BLASTER", short: "AV", text: "Balanced, reliable, free forever. Uses no energy.", cost: 0, cool: 13 },
  { id: "spread", name: "FIREWALL BURST", short: "BURST", text: "A wide blast of fire at close range.", cost: 7, cool: 26, from: "03" },
  { id: "beam", name: "DATA BEAM", short: "BEAM", text: "Goes straight through every enemy in a line.", cost: 9, cool: 24, from: "08" },
  { id: "charge", name: "MALWARE BUSTER", short: "BUSTER", text: "Hold fire to charge, let go for a huge blast.", cost: 5, cool: 16, from: "13" },
  { id: "binary", name: "BINARY CANNON", short: "BINARY", text: "A stream of 0s and 1s that chase their target.", cost: 2.4, cool: 7, from: "18" },
];
export const WEAPON_ITEM = { weapon_spread: 1, weapon_beam: 2, weapon_charge: 3, weapon_binary: 4 };

// ---------------------------------------------------------------- Upgrades: [Byte Points, silicon chips] for each level
export const UPGRADES = [
  { id: "heart", cat: "HEALTH", icon: "ui_heart_full", name: "Extra Heart", text: "One more heart, permanently.", costs: [[750, 1], [2250, 2]], show: (n) => `+${n} ${n === 1 ? "heart" : "hearts"}` },
  { id: "luck", cat: "HEALTH", icon: "ui_heart_empty", name: "Backup Copy", text: "Enemies drop hearts more often.", costs: [[450, 0], [1400, 1]], show: (n) => `${6 + n * 5}% drop rate` },
  { id: "armor", cat: "FIREWALL", icon: "ui_shield_full", name: "Thicker Firewall", text: "Firewall armor you find blocks one more hit.", costs: [[500, 0], [1250, 1], [2750, 2]], show: (n) => `+${n} ${n === 1 ? "segment" : "segments"}` },
  { id: "patch", cat: "FIREWALL", icon: "ui_shield_empty", name: "Auto-Patch", text: "Armor you wear repairs itself while you avoid damage. It can't bring back armor that broke.", costs: [[1150, 1], [2500, 2]], show: (n) => (n ? `1 segment every ${n === 1 ? 20 : 11} s` : "off") },
  { id: "reactive", cat: "FIREWALL", icon: "ui_shield_full", name: "Reactive Ports", text: "Losing a segment blasts everything close to you.", costs: [[1900, 2]], show: (n) => (n ? "on" : "off") },
  { id: "damage", cat: "AV GUN", icon: "ui_weapon_0", name: "Signature Update", text: "Every weapon hits harder.", costs: [[400, 0], [900, 0], [1750, 1], [3000, 1], [4500, 2]], show: (n) => `${100 + n * 25}% damage` },
  { id: "rate", cat: "AV GUN", icon: "ui_weapon_4", name: "Fast Scan", text: "Less time between shots.", costs: [[450, 0], [1150, 0], [2250, 1], [3750, 1]], show: (n) => `${100 + n * 14}% fire rate` },
  { id: "size", cat: "AV GUN", icon: "ui_weapon_3", name: "Big Data", text: "Larger, faster projectiles.", costs: [[500, 0], [1400, 1], [2750, 1]], show: (n) => `${100 + n * 20}% size and speed` },
  { id: "multi", cat: "AV GUN", icon: "ui_weapon_1", name: "Multithreading", text: "More projectiles in every shot.", costs: [[2000, 2], [4250, 3]], show: (n) => `+${n} ${n === 1 ? "projectile" : "projectiles"}` },
  { id: "battery", cat: "AV GUN", icon: "ui_weapon_2", name: "Bigger Battery", text: "More energy, and it recharges faster.", costs: [[400, 0], [1150, 0], [2400, 1]], show: (n) => `${100 + n * 25} energy` },
  { id: "quarantine", cat: "AV GUN", icon: "ui_chip", name: "Quarantine Blast", text: "Deleted enemies burst and hurt the ones beside them.", costs: [[3250, 3]], show: (n) => (n ? "on" : "off") },
  { id: "speed", cat: "MOVEMENT", icon: "ui_byte", name: "Overclocked Legs", text: "Run faster.", costs: [[400, 0], [1000, 0], [2150, 1]], show: (n) => `${100 + n * 5}% speed` },
  { id: "double", cat: "MOVEMENT", icon: "ui_arrow", name: "Double Jump", text: "Jump again in the air.", costs: [[1900, 2]], show: (n) => (n ? "on" : "off") },
  { id: "glide", cat: "MOVEMENT", icon: "ui_disk_full", name: "Parachute.exe", text: "Hold jump while falling to float down.", costs: [[900, 1]], show: (n) => (n ? "on" : "off") },
  { id: "magnet", cat: "MOVEMENT", icon: "ui_byte", name: "Download Magnet", text: "Pulls bytes and pickups from further away.", costs: [[450, 0], [1250, 1]], show: (n) => `${n * 40} px` },
];
export const CATEGORIES = ["HEALTH", "FIREWALL", "AV GUN", "MOVEMENT"];

// ---------------------------------------------------------------- Overworld. Positions are pixels on the 480 x 272 maps.
export const MAPS = {
  1: { points: { s: [36, 214], 1: [84, 188], 2: [142, 214], 3: [200, 178], 4: [270, 204], 5: [342, 176], b: [416, 128], "+": [128, 122], w: [270, 104] }, bonus: "2", warp: "4", to: [2, 3] },
  2: { points: { s: [34, 88], 1: [82, 104], 2: [132, 72], 3: [192, 108], 4: [232, 172], 5: [312, 192], b: [408, 168], "+": [262, 72], w: [96, 186] }, bonus: "3", warp: "2", to: [3, 4] },
  3: { points: { s: [38, 216], 1: [92, 206], 2: [108, 140], 3: [178, 112], 4: [250, 144], 5: [318, 104], b: [402, 88], "+": [180, 214], w: [292, 210] }, bonus: "1", warp: "4", to: [4, 5] },
  4: { points: { s: [36, 72], 1: [88, 84], 2: [150, 110], 3: [140, 180], 4: [222, 206], 5: [288, 154], b: [392, 176], "+": [232, 80], w: [54, 204] }, bonus: "2", warp: "3", to: [5, 1] },
  5: { points: { s: [36, 206], 1: [80, 168], 2: [140, 200], 3: [204, 164], 4: [272, 192], 5: [330, 136], b: [408, 104], "+": [214, 88], w: [112, 92] }, bonus: "3", warp: "1", to: [1, 3] },
};
export const levelId = (world, n) => String((world - 1) * 5 + +n).padStart(2, "0");
