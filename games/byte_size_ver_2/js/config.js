/* Byte Size Ver. 2.0: numbers a person might want to tune. Weapons, enemies and upgrades are in data.js. */
export const GAME = Object.freeze({
  title: "BYTE SIZE VER. 2.0", saveKey: "byteSize2.save.v1", settingsKey: "byteSize2.settings.v1", boardKey: "byteSize2.localScores.v1",
  startHearts: 3, maxHearts: 10, lives: 3, maxLives: 9, energy: 100, energyRegen: 13, // per second
});
// Cells and seconds. The level checker in tools/ uses these numbers too
export const MOVE = Object.freeze({
  speed: 5.4, accel: 46, airAccel: 30, brake: 52, gravity: 23.5, fallGravity: 27, maxFall: 15, jump: 8.05, cut: 0.42, double: 7.2, coyote: 0.12, buffer: 0.13, r: 0.27, h: 1.15,
  dash: 13, dashTime: 0.17, dashWait: 0.75, slam: 19,
});
export const SCORE = Object.freeze({
  basic: 100, advanced: 250, elite: 500, byte: 10, disk: 1000, fragment: 200, level: 2500, secret: 1000, boss: 10000, world: 5000, final: 25000, challenge: 750, warp: 1500, timeMax: 1500,
});
export const FORMS = Object.freeze([
  { id: "byte", name: "BYTE", size: "8 bits", perk: "Small, brave and mostly made of courage.", ability: "Run, jump and zap." },
  { id: "kilobyte", name: "KILOBYTE", size: "1,024 bytes", perk: "DOUBLE JUMP: press Jump again in the air.", ability: "Double jump" },
  { id: "megabyte", name: "MEGABYTE", size: "1,024 kilobytes", perk: "TURBO DASH: press Dash to rush forward, even through enemies.", ability: "Turbo dash" },
  { id: "gigabyte", name: "GIGABYTE", size: "1,024 megabytes", perk: "GROUND SLAM: press Dash in the air to crush what's below.", ability: "Ground slam" },
  { id: "gigabyte_plus", name: "GIGABYTE+", size: "1,024 megabytes, overclocked", perk: "SHOCKWAVE: slams send out a ring of energy and shields recharge.", ability: "Shockwave slam" },
  { id: "terabyte", name: "TERABYTE", size: "1,024 gigabytes", perk: "TRIPLE JUMP and unlimited weapon energy. You earned it.", ability: "Triple jump" },
]);
// Colors: sun, ambient (from below), sky (from above), fog, and the backdrop [top, bottom, lines]
export const WORLDS = Object.freeze([
  { id: 1, key: "gpu", tiles: "gpu", props: "props_gpu", name: "Graphics Card Galaxy", short: "GPU", boss: "trojan_horse", bossName: "THE TROJAN HORSE", bossLine: "\"Free gift! Please don't look inside.\"", color: "#4dffb8", glow: [0.3, 1, 0.72],
    env: { sun: [1.05, 0.98, 0.85], ambient: [0.2, 0.2, 0.36], sky: [0.36, 0.42, 0.62], fog: [0.03, 0.05, 0.13], back: [[0.05, 0.1, 0.24], [0.02, 0.02, 0.09], [0.25, 0.95, 0.75]], kind: 0 } },
  { id: 2, key: "ram", tiles: "ram", props: "props_ram", name: "RAM City", short: "RAM", boss: "email_scam", bossName: "THE EMAIL SCAM", bossLine: "\"Dear Sir or Byte, you have won EVERYTHING.\"", color: "#6cc8ff", glow: [0.42, 0.78, 1],
    env: { sun: [0.78, 0.76, 0.98], ambient: [0.22, 0.17, 0.38], sky: [0.34, 0.36, 0.66], fog: [0.06, 0.03, 0.15], back: [[0.13, 0.07, 0.3], [0.03, 0.02, 0.1], [0.5, 0.75, 1]], kind: 1 } },
  { id: 3, key: "cpu", tiles: "cpu", props: "props_cpu", name: "CPU Core", short: "CPU", boss: "binary_beast", bossName: "THE BINARY BEAST", bossLine: "\"01001000 01001001!\"  (It says HI. It doesn't mean it.)", color: "#ffb04a", glow: [1, 0.68, 0.28],
    env: { sun: [1.2, 0.92, 0.7], ambient: [0.3, 0.17, 0.17], sky: [0.5, 0.36, 0.34], fog: [0.13, 0.035, 0.02], back: [[0.2, 0.08, 0.06], [0.07, 0.015, 0.02], [1, 0.55, 0.2]], kind: 2 } },
  { id: 4, key: "motherboard", tiles: "motherboard", props: "props_mb", name: "Motherboard Madness", short: "BOARD", boss: "hiv", bossName: "H.I.V. (HACKER-INVASION VIRUS)", bossLine: "\"I'm in. I've been in since Tuesday.\"", color: "#8dff5a", glow: [0.55, 1, 0.35],
    env: { sun: [1.02, 1, 0.76], ambient: [0.15, 0.25, 0.25], sky: [0.33, 0.47, 0.45], fog: [0.015, 0.075, 0.07], back: [[0.03, 0.15, 0.14], [0.01, 0.04, 0.06], [0.55, 1, 0.45]], kind: 3 } },
  { id: 5, key: "drive", tiles: "drive", props: "props_hd", name: "Hard Drive Hell", short: "DISK", boss: "corruption", bossName: "THE DIGITAL CORRUPTION", bossLine: "\"I have read your terms and conditions. ALL OF THEM.\"", color: "#ff5ad2", glow: [1, 0.35, 0.82],
    env: { sun: [0.76, 0.66, 0.98], ambient: [0.25, 0.12, 0.32], sky: [0.38, 0.28, 0.54], fog: [0.075, 0.005, 0.1], back: [[0.13, 0.03, 0.2], [0.03, 0.005, 0.06], [1, 0.3, 0.85]], kind: 4 } },
]);
/*
 * Graphics presets. shadows: how far shadows are traced (0 = only the round ones under things),
 * lights: colored lights per pixel, bloom: strength of the glow, particles: amount, res: render size,
 * sharp: glow and fades at full screen resolution. The separate switches in the settings change one of these.
 */
export const QUALITY = Object.freeze({
  low: { name: "Low", shadows: 0, lights: 0, normals: false, bloom: 0, particles: 0.4, res: 1, sharp: false },
  medium: { name: "Medium", shadows: 9, lights: 4, normals: false, bloom: 0, particles: 0.7, res: 1, sharp: false },
  high: { name: "High", shadows: 14, lights: 10, normals: true, bloom: 0.75, particles: 1, res: 1, sharp: true },
  ultra: { name: "Ultra", shadows: 24, lights: 16, normals: true, bloom: 0.95, particles: 1.5, res: 1, sharp: true },
});
export const RES_STEPS = [1, 0.85, 0.7, 0.55]; // tried one after the other when frames stay slow
