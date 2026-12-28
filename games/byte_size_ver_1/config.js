/*
 * Byte Size Ver. 1.0 settings. Everything a person might want to tune is here.
 *
 * The Supabase publishable key is public by design: it only identifies the project, and the rules in
 * database/supabase_leaderboard.sql decide what a visitor can do. NEVER put a service-role or
 * secret key in this file or anywhere else in browser code.
 */
export const SUPABASE = Object.freeze({
  projectId: "rhlwushiprnnivtksvlu",
  url: "https://rhlwushiprnnivtksvlu.supabase.co",
  publishableKey: "sb_publishable_6wecWNZ6eUBc2VDVNv0q9Q__GSboSQe",
  clientModule: "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm",
  table: "byte_size_scores",
  timeoutMs: 9000,
});

export const GAME = Object.freeze({
  title: "BYTE SIZE VER. 1.0",
  saveKey: "byteSize.save.v1",
  boardKey: "byteSize.localScores.v1",
  startHearts: 3,
  maxHearts: 10, // the most hearts anyone can have, whatever they collect
  invincibleFrames: 90,
  pitDamage: 1,
  energyMax: 100,
  energyRegen: 0.07, // per frame
  adminModeFrames: 600, // the invincibility star
});

// Points. A level's best score counts once towards the total, so replaying can't farm points.
export const SCORE = Object.freeze({
  small: 100, medium: 250, large: 500, special: 750, byte: 25, gem: 250, disk: 1000, allDisks: 1500, secret: 500,
  level: 1000, noDamage: 2000, boss: 5000, world: 10000, warp: 1500, bonus: 2500, timeBonusMax: 1500,
});

export const FORMS = Object.freeze([
  { id: "byte", name: "BYTE", size: "8 bits", perk: "Small, brave and slightly confused." },
  { id: "kilobyte", name: "KILOBYTE", size: "1,024 bytes", perk: "DATA SLAM: press down in the air to pound the ground and smash blocks." },
  { id: "megabyte", name: "MEGABYTE", size: "1,024 kilobytes", perk: "RGB MAGNET: bytes and pickups fly towards you." },
  { id: "gigabyte", name: "GIGABYTE", size: "1,024 megabytes", perk: "HEAT SINK: weapon energy recharges twice as fast." },
  { id: "terabyte", name: "TERABYTE", size: "1,024 gigabytes", perk: "SELF-REPAIR: armor you wear slowly patches itself." },
]);

export const WORLDS = Object.freeze([
  { id: 1, key: "motherboard", name: "Motherboard Mayhem", boss: "trojan_horse", bossName: "TROJAN HORSE", bossLine: "\"Free gift! Definitely not full of malware!\"", glow: "#ffe052" },
  { id: 2, key: "ram", name: "RAM Rampage", boss: "email_scam", bossName: "EMAIL SCAM", bossLine: "\"Dear Sir or Byte, you have won EVERYTHING.\"", glow: "#6cf0ff" },
  { id: 3, key: "gpu", name: "Graphics Card Galaxy", boss: "binary_code", bossName: "BINARY CODE", bossLine: "\"01001000 01001001\"  (It says HI. It doesn't mean it.)", glow: "#ff86cc" },
  { id: 4, key: "cpu", name: "CPU Core Chaos", boss: "hacker_virus", bossName: "H.I.V. - HACKER-INFECTED VIRUS", bossLine: "\"I'm in. I've been in since Tuesday.\"", glow: "#ffa84a" },
  { id: 5, key: "storage", name: "Hard Drive Hell", boss: "master_virus", bossName: "THE MASTER VIRUS", bossLine: "\"I have read your terms and conditions. ALL OF THEM.\"", glow: "#ff6a5e" },
]);
