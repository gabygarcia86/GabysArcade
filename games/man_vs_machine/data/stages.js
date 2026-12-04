/*
 * The ten campaign stages. Each has its own palette, floor, scenery, hazards, robot
 * paint job, enemy roster and boss. Endless mode cycles through these themes.
 *
 *   roster   [enemy type, spawn weight, first level within the stage (1-10)]
 *   hazards  Floor zones (fire, conveyor, quicksand, ice, toxic, electric, oil, plasma),
 *            strikes (debris, vent, icicle, crusher, artillery, orbital), lines (barrier,
 *            firewall), mines and wind. levels.js turns some of them on for most levels.
 *   mod      Stage trait for robots: frost shots slow you, phase robots blink, etc.
 */
window.MVM = window.MVM || {};
MVM.STAGES = [
  {
    name: "The Fallen City", boss: "titan", music: "stage1", floor: "asphalt", weather: "embers", mod: null,
    obstacles: ["ruin", "car", "barrier", "rubble", "ruin2"],
    hazards: ["fire", "debris"],
    pal: { void1: "#0b0d12", void2: "#1c1512", tileA: "#3a3c40", tileB: "#33353a", line: "#24262a", accent: "#ff7a2a", accent2: "#ffc35a", light: "#ff8a3a", tint: "rgba(255,120,40,0.05)" },
    robot: { metal: "#6c7480", dark: "#2c3139", eye: "#ff3b30", accent: "#ff9a2a" },
    roster: [["security", 10, 1], ["scout", 6, 1], ["swarm", 4, 3], ["assault", 7, 4], ["exploder", 4, 6], ["sniper", 2, 8], ["shield", 2, 9]],
    blurb: "Ruined streets patrolled by security robots and drone flocks.",
  },
  {
    name: "The Industrial Complex", boss: "colossus", music: "stage2", floor: "metal", weather: "sparks", mod: "armored",
    obstacles: ["machine", "crates", "tank", "pipes", "machine2"],
    hazards: ["conveyor", "vent"],
    pal: { void1: "#0d0d0c", void2: "#221a0c", tileA: "#4a4c4e", tileB: "#3e4043", line: "#2a2b2d", accent: "#ffb11a", accent2: "#ff5a1a", light: "#ffb040", tint: "rgba(255,170,40,0.05)" },
    robot: { metal: "#8a7a5a", dark: "#3a3226", eye: "#ff7a1a", accent: "#ffcf3a" },
    roster: [["security", 8, 1], ["assault", 8, 1], ["heavy", 6, 1], ["turret", 4, 2], ["swarm", 4, 3], ["exploder", 4, 4], ["shield", 4, 5], ["rocket", 3, 7]],
    blurb: "Assembly lines, conveyors and heavy combat robots.",
  },
  {
    name: "The Desert Wasteland", boss: "sandstorm", music: "stage3", floor: "sand", weather: "sand", mod: "longrange",
    obstacles: ["bunker", "sandbags", "rock", "drums", "rock2"],
    hazards: ["quicksand", "wind"],
    pal: { void1: "#140e08", void2: "#3a2512", tileA: "#c2a271", tileB: "#b89767", line: "#9c7d50", accent: "#ffcf6a", accent2: "#ff8a3a", light: "#ffd08a", tint: "rgba(255,190,110,0.07)" },
    robot: { metal: "#b09a74", dark: "#4a3b28", eye: "#ffd23a", accent: "#e0703a" },
    roster: [["sniper", 8, 1], ["rocket", 7, 1], ["assault", 8, 1], ["scout", 6, 1], ["spider", 5, 3], ["heavy", 4, 4], ["turret", 3, 5], ["hunter", 3, 8]],
    blurb: "Scavenger robots and long-range snipers in the dunes.",
  },
  {
    name: "The Frozen Frontier", boss: "cryo", music: "stage4", floor: "snow", weather: "snow", mod: "frost",
    obstacles: ["iceblock", "snowcrate", "frozentank", "antenna", "iceblock2"],
    hazards: ["ice", "icicle"],
    pal: { void1: "#070b12", void2: "#0f2236", tileA: "#d9e6ef", tileB: "#cbdbe6", line: "#a9bfcf", accent: "#6ad8ff", accent2: "#c9f4ff", light: "#9ae8ff", tint: "rgba(120,200,255,0.06)" },
    robot: { metal: "#c8d8e6", dark: "#4a5a6c", eye: "#3ad8ff", accent: "#7ae8ff" },
    roster: [["hunter", 7, 1], ["assault", 7, 1], ["shield", 6, 1], ["laser", 5, 2], ["sniper", 4, 3], ["heavy", 5, 4], ["scout", 5, 1], ["spider", 4, 6], ["exploder", 3, 7]],
    blurb: "Frost-armored robots whose shots chill you to the bone.",
  },
  {
    name: "The Underground Laboratory", boss: "omega", music: "stage5", floor: "lab", weather: "spores", mod: "phase",
    obstacles: ["server", "vat", "pylon", "labcrate", "vat2"],
    hazards: ["toxic", "barrier"],
    pal: { void1: "#050b08", void2: "#0b2418", tileA: "#c9d4d0", tileB: "#bcc8c4", line: "#8fa39b", accent: "#5aff9a", accent2: "#c6ff5a", light: "#6aff9a", tint: "rgba(80,255,150,0.05)" },
    robot: { metal: "#e2e8e6", dark: "#3f4a48", eye: "#5aff7a", accent: "#b6ff3a" },
    roster: [["laser", 7, 1], ["spider", 7, 1], ["exploder", 6, 1], ["hunter", 6, 2], ["swarm", 5, 1], ["shield", 4, 3], ["elite", 2, 6], ["turret", 3, 4]],
    blurb: "Experimental robots that phase short distances.",
  },
  {
    name: "The Cyberpunk District", boss: "neon", music: "stage6", floor: "neon", weather: "rain", mod: "fast",
    obstacles: ["neonbldg", "vending", "holo", "neonbldg2", "barrierN"],
    hazards: ["electric", "debris"],
    pal: { void1: "#06030c", void2: "#1a0830", tileA: "#1c1a26", tileB: "#181622", line: "#0e0d14", accent: "#ff2ad4", accent2: "#2af0ff", light: "#ff4ae0", tint: "rgba(180,40,255,0.06)" },
    robot: { metal: "#2a2a36", dark: "#121218", eye: "#ff2ad4", accent: "#2af0ff" },
    roster: [["scout", 8, 1], ["hunter", 7, 1], ["swarm", 6, 1], ["laser", 5, 1], ["sniper", 5, 2], ["rocket", 4, 3], ["elite", 3, 5], ["exploder", 4, 4]],
    blurb: "Neon streets, holo-ads and advanced combat drones.",
  },
  {
    name: "The Machine Graveyard", boss: "reaper", music: "stage7", floor: "scrap", weather: "ash", mod: "salvage",
    obstacles: ["scrap", "robothead", "wreck", "tires", "scrap2"],
    hazards: ["oil", "crusher"],
    pal: { void1: "#0c0806", void2: "#24140c", tileA: "#5a4636", tileB: "#4f3d2f", line: "#3a2b20", accent: "#ff9a3a", accent2: "#d8ff5a", light: "#ffa050", tint: "rgba(200,120,60,0.06)" },
    robot: { metal: "#8a5a3a", dark: "#3a261a", eye: "#ffe03a", accent: "#ff6a2a" },
    roster: [["spider", 8, 1], ["heavy", 7, 1], ["tank", 4, 2], ["exploder", 6, 1], ["swarm", 6, 1], ["security", 5, 1], ["rocket", 5, 3], ["elite", 2, 7]],
    blurb: "Scrap fields where salvage robots rebuild the fallen.",
  },
  {
    name: "The Military Fortress", boss: "warmachine", music: "stage8", floor: "concrete", weather: "smoke", mod: "armored",
    obstacles: ["fortwall", "sandbags", "missilerack", "ammo", "fortwall2"],
    hazards: ["mines", "artillery"],
    pal: { void1: "#080a06", void2: "#1a2012", tileA: "#5c6150", tileB: "#545948", line: "#3e4236", accent: "#ff3a2a", accent2: "#ffe05a", light: "#ff6a4a", tint: "rgba(255,80,60,0.04)" },
    robot: { metal: "#55603e", dark: "#262b1c", eye: "#ff2a1a", accent: "#ffd23a" },
    roster: [["turret", 6, 1], ["tank", 5, 1], ["rocket", 6, 1], ["sniper", 5, 1], ["shield", 6, 1], ["heavy", 6, 1], ["elite", 3, 3], ["assault", 6, 1]],
    blurb: "Defensive turrets, armor and minefields.",
  },
  {
    name: "The AI Core", boss: "neural", music: "stage9", floor: "circuit", weather: "data", mod: "phase",
    obstacles: ["servertower", "datapillar", "coolant", "node", "servertower2"],
    hazards: ["firewall", "electric"],
    pal: { void1: "#02050c", void2: "#06163a", tileA: "#141c2c", tileB: "#111826", line: "#0a0f1a", accent: "#3aa8ff", accent2: "#ffffff", light: "#4ab0ff", tint: "rgba(60,140,255,0.06)" },
    robot: { metal: "#b8c4d4", dark: "#2a3344", eye: "#3ae0ff", accent: "#ffffff" },
    roster: [["elite", 5, 1], ["laser", 6, 1], ["hunter", 6, 1], ["sniper", 5, 1], ["shield", 6, 1], ["spider", 5, 1], ["scout", 5, 1], ["tank", 3, 4], ["turret", 3, 2]],
    blurb: "Elite AI defenders guarding the server complexes.",
  },
  {
    name: "The Final Frontier", boss: "architect", music: "stage10", floor: "alien", weather: "motes", mod: "elite",
    obstacles: ["monolith", "pylonA", "crystal", "spire", "monolith2"],
    hazards: ["plasma", "orbital"],
    pal: { void1: "#050208", void2: "#1c0828", tileA: "#221a2c", tileB: "#1d1626", line: "#120d18", accent: "#b84aff", accent2: "#ffd23a", light: "#c060ff", tint: "rgba(170,60,255,0.07)" },
    robot: { metal: "#2e2638", dark: "#141018", eye: "#ff3af0", accent: "#ffd23a" },
    roster: [["elite", 7, 1], ["tank", 5, 1], ["laser", 6, 1], ["hunter", 6, 1], ["rocket", 5, 1], ["spider", 5, 1], ["shield", 5, 1], ["sniper", 5, 1], ["turret", 3, 1], ["exploder", 4, 1], ["swarm", 4, 1]],
    blurb: "The Architect's headquarters. Everything it has left.",
  },
];

/* Arena layouts. levels.js builds each one from a seed, so every level has its own map. */
MVM.LAYOUTS = ["open", "corridors", "sections", "central", "obstacles", "yard", "cross", "rings"];
