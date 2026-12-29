/* Every number that shapes the game: worlds, forms, weapons, upgrades, enemies, points and graphics. */
export const GAME = { name: "Byte Size Ver. 3.0", sub: "The Grand Finale", version: "3.0", saveKey: "byteSize3.save", settingsKey: "byteSize3.settings", boardKey: "byteSize3.scores" };

// ---------------------------------------------------------------- Graphics (every preset in one table)
export const PRESETS = ["low", "medium", "high", "ultra"];
export const QUALITY = {
  low: { pixel: 1, minScale: 0.55, samples: 0, tex: 512, normal: 0, shadow: 0, blob: 1, bloom: 0, ao: 0, reflect: 0, volume: 0, dof: 0, sss: 0, particles: 0.35, scenery: 0.45, far: 170, env: 1, grade: 1, aniso: 1, maxFoes: 10 },
  medium: { pixel: 1.25, minScale: 0.6, samples: 2, tex: 512, normal: 1, shadow: 1024, soft: 0, blob: 1, bloom: 0, ao: 0, reflect: 0, volume: 1, dof: 0, sss: 1, particles: 0.6, scenery: 0.7, far: 220, env: 1, grade: 1, aniso: 2, maxFoes: 14 },
  high: { pixel: 1.5, minScale: 0.65, samples: 4, tex: 1024, normal: 1, shadow: 2048, soft: 1, blob: 0, bloom: 1, ao: 1, reflect: 1, volume: 2, dof: 1, sss: 1, particles: 1, scenery: 1, far: 300, env: 1, grade: 1, aniso: 4, maxFoes: 18 },
  ultra: { pixel: 2, minScale: 0.8, samples: 4, tex: 1024, normal: 1, shadow: 4096, soft: 2, blob: 0, bloom: 1, ao: 2, reflect: 2, volume: 2, dof: 1, sss: 1, particles: 1.5, scenery: 1.3, far: 380, env: 1, grade: 1, aniso: 8, maxFoes: 24 },
};
// The separate switches in Settings, and which values of the table they turn off
export const EFFECTS = [
  { id: "shadows", name: "Shadows", off: { shadow: 0, blob: 1 }, on: { shadow: 1024, soft: 0, blob: 0 } },
  { id: "reflect", name: "Reflections", off: { reflect: 0 }, on: { reflect: 1 } },
  { id: "volume", name: "Light beams", off: { volume: 0 }, on: { volume: 1 } },
  { id: "bloom", name: "Bloom", off: { bloom: 0 }, on: { bloom: 1 } },
  { id: "ao", name: "Contact shading", off: { ao: 0 }, on: { ao: 1 } },
  { id: "particles", name: "Many particles", off: { particles: 0.3 }, on: { particles: 1 } },
  { id: "scenery", name: "Full scenery", off: { scenery: 0.4 }, on: { scenery: 1 } },
];

// ---------------------------------------------------------------- Worlds
const sky = (top, mid, low, sun, dir, amb, fog, o = {}) => ({ top, mid, low, sun, dir, amb, fog, sunPower: 4.3, ambPower: 0.62, fogNear: 45, stars: 0, ...o });
export const AREAS = {
  hub: { name: "The Computer Core", accent: 0x35e6ff, second: 0xff9a3d, sea: "grid", block: [0xffffff, 0xffffff], sky: sky(0x0b1640, 0x2450a8, 0x7fd4ff, 0xfff0d6, [0.7, 0.8, -0.35], 0x8fb4ff, 0x3d7fd0, { stars: 0.6 }), motes: 0x8ff2ff, far: ["far_tower", "far_tower", "cpu_tower"] },
  w1: { name: "The Motherboard", accent: 0x5dffb0, second: 0xffc53d, sea: "board", sky: sky(0x0c4a7a, 0x37b6c9, 0xd8ffd9, 0xfff3c9, [0.75, 0.72, -0.2], 0xb8ffe0, 0x7fd9c4), motes: 0xffe27a, far: ["capacitor", "chip", "heatsink", "far_tower"] },
  w2: { name: "The Memory Matrix", accent: 0xff5de8, second: 0x5db4ff, sea: "stream", sky: sky(0x140a3c, 0x4a1f8f, 0xff7ac8, 0xffd0f2, [-0.75, 0.65, -0.2], 0xc7a8ff, 0x7a3fb0, { stars: 0.9, sunPower: 3.5 }), motes: 0xff9af0, far: ["memory_tower", "ram_rgb", "ram_stick"] },
  w3: { name: "The Graphics Galaxy", accent: 0xffe14d, second: 0x54f0d8, sea: "clouds", sky: sky(0x3f6bff, 0x86c8ff, 0xfff0c2, 0xfff6de, [0.7, 0.75, -0.25], 0xffe8f6, 0xbfe0ff, { ambPower: 0.75 }), motes: 0xffffff, far: ["crystal", "poly_tree", "primitives", "pixel_cloud"] },
  w4: { name: "The Processor Kingdom", accent: 0xff8a3d, second: 0x4dc3ff, sea: "lava", sky: sky(0x1c1430, 0x6b2f3f, 0xffa35c, 0xffd9a6, [-0.5, 0.65, 0.5], 0xffb899, 0x8a4a48, { stars: 0.25 }), motes: 0xffb066, far: ["clock_tower", "cooler_tower", "furnace", "piston"] },
  w5: { name: "The Storage Dimension", accent: 0x6fd8ff, second: 0xff5d6c, sea: "disk", sky: sky(0x0a1733, 0x2f5f8f, 0xa6dcf5, 0xe6f6ff, [0.7, 0.65, 0.3], 0xb8d8f5, 0x4a7d9f, { stars: 0.7, sunPower: 3.7 }), motes: 0xa8e6ff, far: ["server_rack", "platter_stack", "tape_reel"] },
  w6: { name: "The Matrix", accent: 0x4dff88, second: 0xb066ff, sea: "code", sky: sky(0x010602, 0x04260f, 0x1f7a3c, 0xc9ffd9, [0.3, 0.9, 0.4], 0x7dffb0, 0x07301a, { stars: 0, code: 1, sunPower: 3.0 }), motes: 0x7dffa8, far: ["code_pillar", "glitch_shard", "giant_floppy", "crt"] },
};
// Changes of the sky for single levels
export const MOODS = {
  corrupt: { top: 0x12041f, mid: 0x4a1560, low: 0xd94fb0, fog: 0x5a2470, amb: 0xc9a0ff, sunPower: 3.2, stars: 0.4 },
  dawn: { top: 0x2a3f8f, mid: 0xe88fb0, low: 0xffe0a6, fog: 0xf0b6b0 }, night: { top: 0x060a24, mid: 0x26246b, low: 0xb45de0, fog: 0x382a72, amb: 0xa8b8ff, stars: 1, sunPower: 2.9 },
  cold: { top: 0x0e2a4f, mid: 0x4f9fd0, low: 0xe0fbff, fog: 0x9fd4ea, amb: 0xcdeeff }, alert: { top: 0x12060f, mid: 0x4f1426, low: 0xff6a5d, fog: 0x5a2030, amb: 0xffb0b0 },
  matrix: {}, final: { top: 0x04020c, mid: 0x3b0a2c, low: 0xff3d5a, fog: 0x3a0f2a, amb: 0xc090ff, sunPower: 3.4, stars: 0.8 },
};
export const WORLDS = [
  { n: 1, area: "w1", name: "The Motherboard", boss: "The Trojan Horse", form: 1, line: "World 1 is running smoothly again. World 2, The Memory Matrix, is unlocked!" },
  { n: 2, area: "w2", name: "The Memory Matrix", boss: "The Email Scam", form: 2, line: "Memory restored. World 3, The Graphics Galaxy, is unlocked!" },
  { n: 3, area: "w3", name: "The Graphics Galaxy", boss: "The Binary Beast", form: 3, line: "Looking sharp! World 4, The Processor Kingdom, is unlocked!" },
  { n: 4, area: "w4", name: "The Processor Kingdom", boss: "H.I.V. - Hacker-Invaded Virus", form: 4, line: "Temperature back to normal. World 5, The Storage Dimension, is unlocked!" },
  { n: 5, area: "w5", name: "The Storage Dimension", boss: "The Master Corruptor", form: 4, line: "The computer is saved!" },
];

// ---------------------------------------------------------------- Byte's five forms
export const FORMS = [
  { name: "Byte", model: "byte", scale: 0.92, glow: 0x35e6ff, size: "8 bits", power: 1, line: "Small, brave and slightly lost." },
  { name: "Kilobyte", model: "kilobyte", scale: 1, glow: 0x7dff5d, size: "1,024 bytes", power: 1.2, line: "A thousand times the Byte. And 24 more." },
  { name: "Megabyte", model: "megabyte", scale: 1.08, glow: 0xff5de8, size: "1,048,576 bytes", power: 1.45, line: "Big enough for a whole song. A short one." },
  { name: "Gigabyte", model: "gigabyte", scale: 1.16, glow: 0xff9a3d, size: "1,073,741,824 bytes", power: 1.75, line: "Now with cooling fins. Very aerodynamic." },
  { name: "Terabyte", model: "terabyte", scale: 1.24, glow: 0xffe14d, size: "1,099,511,627,776 bytes", power: 2.1, line: "All the space in the world. And a crown." },
];

// ---------------------------------------------------------------- The AV Gun
export const WEAPONS = [
  { id: "blaster", name: "AV Blaster", model: "blaster", cost: 0, dmg: 10, rate: 0.26, speed: 30, range: 24, size: 0.16, energy: 0, color: 0x35e6ff, sound: "shot_blaster", kick: 0.35, about: "Never runs out. Never complains." },
  { id: "rapid", name: "Rapid Blaster", model: "rapid", cost: 250, dmg: 6, rate: 0.095, speed: 38, range: 22, size: 0.11, energy: 1, color: 0x7dff5d, sound: "shot_rapid", kick: 0.2, spread: 0.035, about: "Many small shots. Great for small problems." },
  { id: "spread", name: "Spread Shot", model: "spread", cost: 500, dmg: 8, rate: 0.5, speed: 27, range: 13, size: 0.14, energy: 4, count: 6, fan: 0.42, color: 0xff9a3d, sound: "shot_spread", kick: 0.7, about: "Six at once. Aim roughly that way." },
  { id: "pulse", name: "Pulse Cannon", model: "pulse", cost: 900, dmg: 55, rate: 0.35, speed: 34, range: 34, size: 0.32, energy: 9, charge: 0.75, pierce: 3, color: 0xb07dff, sound: "shot_pulse", kick: 1, about: "Hold to charge, let go to regret nothing. Goes through enemies." },
  { id: "firewall", name: "Firewall Launcher", model: "firewall", cost: 1400, dmg: 34, rate: 0.9, speed: 16, range: 12, size: 0.3, energy: 14, wall: 2.6, color: 0xff5d3d, sound: "shot_firewall", kick: 1, about: "Throws up a wall of fire that burns enemies and stops their shots." },
];
export const ENERGY = { max: 100, regen: 7, delay: 0.7 };

// ---------------------------------------------------------------- Upgrade station. Costs per level
export const UPGRADES = {
  health: { name: "Health", icon: "heart", steps: [["+1 heart", 120], ["+1 heart, slow recovery", 320], ["+1 heart", 700], ["+1 heart, faster recovery", 1400]] },
  firewall: { name: "Firewall", icon: "shield", steps: [["Armor: 2 shield bars", 100], ["Shoulder plates: 3 bars, recovers faster", 300], ["Shield ring: 4 bars, hurts what hits you", 650], ["Hardened: 5 bars, half damage while up", 1300]] },
  damage: { name: "Gun power", icon: "bolt", group: "gun", steps: [["+20% damage", 110], ["+40% damage", 300], ["+65% damage", 650], ["+100% damage, bigger shots", 1300]] },
  speed: { name: "Gun speed", icon: "speed", group: "gun", steps: [["+12% firing speed", 110], ["+25% firing speed", 300], ["+40% firing speed, longer range", 650], ["+60% firing speed", 1200]] },
  energy: { name: "Gun energy", icon: "cell", group: "gun", steps: [["+30 energy", 100], ["Refills faster", 280], ["+50 energy", 600], ["Special weapons use 30% less", 1100]] },
  move: { name: "Movement", icon: "boot", steps: [["Better control in the air", 90], ["Air Dash: Shift or the dash button", 260], ["Hover: hold jump after a double jump", 600], ["Turbo shoes: +10% speed, the dash hits enemies", 1200]] },
};

// ---------------------------------------------------------------- Points
export const POINTS = { byte: 10, big: 100, disk: 500, allDisks: 2500, secret: 750, level: 1000, boss: 5000, crate: 20, checkpoint: 50, perSecond: 10, noDeath: 1000, bonus: 1500 };
export const MAX_SCORE = 9_999_999;

// ---------------------------------------------------------------- Enemies. ai: see game/enemies.js
const foe = (name, hp, ai, points, bytes, o = {}) => ({ name, hp, ai, points, bytes, speed: 2.4, sight: 9, scale: 1.35, r: 0.55, h: 1.1, dmg: 1, ...o });
export const FOES = {
  bug_crawler: foe("Crawler Bug", 20, "charge", 100, 3, { speed: 2.2, rush: 6.4 }), bug_flyer: foe("Flyer Bug", 20, "dive", 140, 4, { fly: 2, speed: 3 }), bug_bomb: foe("Boom Bug", 24, "bomb", 150, 4, { speed: 3.6 }),
  bug_armored: foe("Tank Bug", 70, "charge", 260, 8, { speed: 1.8, rush: 7.4, armor: 1, r: 0.75 }), bug_giant: foe("Bugzilla", 190, "jumper", 600, 20, { speed: 2, scale: 1.3, r: 1.3, h: 1.9, dmg: 2, sight: 12 }), bug_glitch: foe("Glitch Bug", 60, "warp", 300, 8, { speed: 3.4 }),
  virus_basic: foe("Sniffles", 24, "hop", 100, 3, { speed: 2.6 }), virus_float: foe("Floaty", 34, "shoot", 180, 5, { fly: 1.4, shot: 0xff5de8 }), virus_armored: foe("Hard Shell", 90, "shoot", 300, 8, { shot: 0xffb03d, armor: 1, speed: 1.6 }), virus_split: foe("Copy-Paste", 40, "hop", 200, 5, { split: 2 }), virus_warp: foe("Jumpy", 70, "warpShoot", 340, 9, { fly: 0.8, shot: 0xb07dff }), virus_giant: foe("Big Sneeze", 240, "jumper", 800, 26, { scale: 1.2, r: 1.3, h: 2.6, dmg: 2, sight: 13, spray: 1 }),
  mail_flyer: foe("Junk Mail", 22, "dive", 140, 4, { fly: 2.2, speed: 3.4 }), mail_spam: foe("Spam Can", 44, "lob", 200, 5, { shot: 0xff7a9a }), popup: foe("Pop-Up", 36, "popup", 170, 5, {}), ad_walker: foe("Ad Walker", 60, "shoot", 240, 6, { shot: 0xffe14d, speed: 1.8 }),
  glitch_blob: foe("Glitch Blob", 36, "hop", 160, 5, { speed: 3 }), security_bot: foe("Security Bot", 80, "beam", 320, 8, { fly: 0.3, shot: 0xff4d5d }), data_thief: foe("Data Thief", 50, "thief", 280, 12, { speed: 5 }), malware_mimic: foe("Mimic", 60, "mimic", 300, 12, { rush: 7 }), parasite: foe("Parasite", 34, "leap", 200, 5, { speed: 3.6 }), spark_imp: foe("Spark Imp", 26, "shoot", 150, 4, { shot: 0xffe14d, speed: 3 }),
};
export const BOSSES = { 1: { name: "The Trojan Horse", hp: 800, points: 5000, bytes: 150 }, 2: { name: "The Email Scam", hp: 1900, points: 7000, bytes: 220 }, 3: { name: "The Binary Beast", hp: 3900, points: 9000, bytes: 300 }, 4: { name: "H.I.V.", hp: 6500, points: 12000, bytes: 400 }, 5: { name: "The Master Corruptor", hp: 13000, points: 20000, bytes: 600 } };
export const LEVEL_NEEDS = [0, 0, 0, 2, 4]; // levels of a world to finish before each one opens
export const SUPABASE = { url: "https://rhlwushiprnnivtksvlu.supabase.co", key: "sb_publishable_6wecWNZ6eUBc2VDVNv0q9Q__GSboSQe", timeoutMs: 9000 };
