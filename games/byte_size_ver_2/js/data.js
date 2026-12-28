/* What's in the game: weapons, enemies, upgrades, levels and jokes. Behavior is in the other files. */
export const WEAPONS = Object.freeze([
  { id: "blaster", name: "AV BLASTER", icon: "gun_blaster", color: [0.35, 0.95, 1], css: "#5af2ff", rate: 0.25, damage: 1, energy: 0, speed: 15, life: 0.75, sound: "laser", about: "A clean little laser. Never runs out." , mastery: "TWIN SCAN: fires two lasers side by side." },
  { id: "cannon", name: "FIREWALL CANNON", icon: "gun_cannon", color: [1, 0.55, 0.15], css: "#ff9a3a", rate: 0.72, damage: 3.6, energy: 13, speed: 10.5, life: 1, blast: 1.25, sound: "cannon", about: "Slow, heavy fireballs that explode.", mastery: "BURN NOTICE: explosions leave a burning ring behind." },
  { id: "buster", name: "BUG BUSTER", icon: "gun_buster", color: [0.6, 1, 0.3], css: "#9cff50", rate: 0.085, damage: 0.5, energy: 2.3, speed: 17, life: 0.55, spread: 0.13, sound: "bug", about: "Rapid fire. Bugs hate it. Neighbors too.", mastery: "DEBUGGER: every shot curves towards its target." },
  { id: "disruptor", name: "DATA DISRUPTOR", icon: "gun_disruptor", color: [0.75, 0.5, 1], css: "#c08aff", rate: 0.55, damage: 1, energy: 10, speed: 12, life: 0.34, pellets: 7, fan: 1.15, push: 5, sound: "wave", about: "A wide blast that shoves enemies away.", mastery: "PACKET LOSS: the blast deletes enemy shots." },
  { id: "quantum", name: "QUANTUM CLEANER", icon: "gun_quantum", color: [1, 0.45, 0.85], css: "#ff7ade", rate: 0.46, damage: 2.4, energy: 12, speed: 9.5, life: 1.5, home: 6, pierce: 3, sound: "quantum", about: "Finds its target in every universe at once.", mastery: "SUPERPOSITION: splits in three when it hits." },
]);
/*
 * tier: basic, advanced or elite (points and drops). dmg: hearts lost when touched. fly: hovers.
 * need: the smallest player "form" the game expects, used only to spread them over the worlds.
 */
const F = (world, tier, hp, speed, r, h, o = {}) => ({ sheet: `enemies/enemies_w${world}`, tier, hp, speed, r, h, dmg: 1, see: 6.5, ...o });
export const FOES = {
  byte_bug: F(1, "basic", 2, 2.1, 0.36, 0.7, { name: "Byte Bug" }),
  dead_pixel: F(1, "basic", 2, 3, 0.32, 0.95, { name: "Dead Pixel" }),
  fan_bat: F(1, "basic", 2, 2.6, 0.38, 0.6, { name: "Fan Bat", fly: 1.5 }),
  ray_tracer: F(1, "advanced", 4, 0, 0.36, 1.1, { name: "Ray Tracer", see: 8.5 }),
  virus: F(1, "advanced", 4, 1.8, 0.34, 0.8, { name: "Virus", see: 7 }),
  leak_blob: F(2, "basic", 3, 1.3, 0.4, 0.7, { name: "Memory Leak" }),
  spam_can: F(2, "advanced", 5, 1.2, 0.38, 1, { name: "Spam Can", see: 7.5 }),
  junk_mail: F(2, "basic", 2, 2.4, 0.38, 0.6, { name: "Junk Mail", fly: 1.7 }),
  popup: F(2, "advanced", 5, 1.5, 0.42, 1.1, { name: "Pop-up", see: 5.5 }),
  web_crawler: F(3, "basic", 3, 3.4, 0.4, 0.7, { name: "Web Crawler" }),
  heat_sinker: F(3, "advanced", 6, 1.5, 0.42, 0.7, { name: "Heat Sinker", hot: true }),
  spark: F(3, "basic", 3, 3.2, 0.34, 0.7, { name: "Stray Spark", fly: 0.4 }),
  overclocker: F(3, "advanced", 5, 2.6, 0.34, 1, { name: "Overclocker", see: 8 }),
  rogue_av: F(4, "advanced", 7, 1.6, 0.42, 1.1, { name: "Rogue Antivirus", see: 7.5 }),
  phisher: F(4, "advanced", 6, 1.5, 0.38, 1.1, { name: "Phisher", see: 7 }),
  usb_worm: F(4, "advanced", 6, 3, 0.36, 1, { name: "USB Worm", see: 7 }),
  trojan_minion: F(4, "advanced", 6, 1.8, 0.42, 1.1, { name: "Trojan Pony", see: 7 }),
  wall_breaker: F(4, "elite", 16, 1.5, 0.52, 1.4, { name: "Wall Breaker", see: 7, dmg: 1 }),
  ransomware: F(5, "elite", 11, 1.7, 0.4, 1.2, { name: "Ransomware", see: 8 }),
  corrupt_file: F(5, "advanced", 7, 3, 0.4, 1, { name: "Corrupt File", see: 2.6 }),
  glitch: F(5, "advanced", 6, 2.6, 0.36, 1, { name: "Glitch", see: 8 }),
  null_pointer: F(5, "advanced", 6, 2.2, 0.38, 0.9, { name: "Null Pointer", fly: 1.8, see: 8 }),
  broken_exe: F(5, "basic", 5, 3.4, 0.4, 1, { name: "Broken.exe", see: 7 }),
};
// costs: [bytes, chips] for each step. Chips come from ranks and data fragments
export const UPGRADES = Object.freeze([
  { id: "heart", name: "Extra Heart Sector", icon: "heart_max", costs: [[150, 0], [350, 1], [700, 2]], about: (n) => `One more heart, for good (${n}/3).` },
  { id: "firewall", name: "Firewall Tier", icon: "armor", costs: [[200, 0], [450, 1], [900, 2], [1500, 3]], about: (n) => ["Tier 1: carry 2 shield plates.", "Tier 2: 3 plates, and heat hurts half as often.", "Tier 3: 4 plates, start with one. No more knockback.", "Tier 4: 5 plates that fire back when they break.", "The wall is complete."][n] },
  { id: "damage", name: "Weapon Damage", icon: "gun_cannon", costs: [[180, 0], [400, 1], [800, 1], [1400, 2]], about: (n) => `Every weapon hits 25% harder per step (${n}/4).` },
  { id: "rate", name: "Fire Speed", icon: "gun_buster", costs: [[180, 0], [420, 1], [850, 2]], about: (n) => `Shoot 15% faster per step (${n}/3).` },
  { id: "size", name: "Shot Size", icon: "gun_quantum", costs: [[150, 0], [380, 1], [760, 1]], about: (n) => `Bigger shots are harder to dodge (${n}/3).` },
  { id: "battery", name: "Power Supply", icon: "energy", costs: [[160, 0], [400, 1], [800, 1]], about: (n) => `More weapon energy that refills faster (${n}/3).` },
  { id: "magnet", name: "Byte Magnet", icon: "byte_bit", costs: [[120, 0], [320, 0]], about: () => "Bytes and pickups come to you." },
  { id: "m0", name: "Blaster Mastery", icon: "gun_blaster", gun: 0, costs: [[500, 2]], about: () => WEAPONS[0].mastery },
  { id: "m1", name: "Cannon Mastery", icon: "gun_cannon", gun: 1, costs: [[600, 2]], about: () => WEAPONS[1].mastery },
  { id: "m2", name: "Buster Mastery", icon: "gun_buster", gun: 2, costs: [[600, 2]], about: () => WEAPONS[2].mastery },
  { id: "m3", name: "Disruptor Mastery", icon: "gun_disruptor", gun: 3, costs: [[700, 3]], about: () => WEAPONS[3].mastery },
  { id: "m4", name: "Quantum Mastery", icon: "gun_quantum", gun: 4, costs: [[900, 3]], about: () => WEAPONS[4].mastery },
]);
export const LEVELS = Object.freeze([
  "Pixel Processing Plains", "RGB River Run", "Cooling Fan Caverns", "The Rendering Ruins", "The Trojan Horse",
  "Memory Lane", "Cache Me If You Can", "The Buffer Zone", "Memory Leak Maze", "The Email Scam",
  "Core Temperature", "Clock Speed Canyon", "Overclocked Factory", "Thermal Runaway", "Binary Beast",
  "Circuit City", "USB Underground", "Capacitor Chaos", "The Corrupted BIOS", "H.I.V. (Hacker-Invasion Virus)",
  "Lost Files", "The Deleted Directory", "Corrupted Clusters", "The Final Backup", "The Digital Corruption",
].map((name, i) => ({ n: i + 1, id: String(i + 1).padStart(2, "0"), name, world: Math.floor(i / 5) + 1, boss: i % 5 === 4 })));
export const SECRETS = Object.freeze([
  { id: "s1", world: 1, name: "The Screensaver", to: 2 }, { id: "s2", world: 2, name: "The Swap File", to: 3 }, { id: "s3", world: 3, name: "Safe Mode", to: 4 },
  { id: "s4", world: 4, name: "The Print Queue", to: 5 }, { id: "s5", world: 5, name: "The Easter Egg", to: 0 },
]);
export const levelName = (id) => (id[0] === "s" ? SECRETS.find((s) => s.id === id) : LEVELS[+id - 1])?.name || id;
export const worldOf = (id) => (id[0] === "s" ? +id[1] : LEVELS[+id - 1].world);
export const GUN_AT = { "03": 1, "07": 2, "12": 3, "17": 4 }; // where each weapon is found
export const DEATH_LINES = [
  "Byte forgot to save before doing something heroic.", "Have you tried turning Byte off and on again?", "The problem is between the keyboard and the lava.", "Error 404: ground not found.",
  "Byte has encountered a virus. The virus also encountered Byte.", "This wasn't in the user manual. Nobody reads it anyway.", "Task failed successfully.", "Your warranty doesn't cover this.",
  "Byte is taking a short nap. A very flat one.", "Congratulations! You found a new way to crash.",
];
export const DIAGNOSTICS = ["Collecting excuses", "Blaming the mouse", "Counting missing pixels", "Asking the printer (it said no)", "Unplugging it and plugging it back in", "Sweeping up loose bits"];
export const TIPS = [
  "Shots curve towards enemies near your aim. You're welcome.", "The round shadow under Byte shows where you'll land.", "Every level hides 3 floppy disks. Look behind things.", "Cracked walls don't like being shot.",
  "Weapon energy refills on its own. Patience is a weapon too.", "Hold Jump for a high jump, tap it for a small one.", "Keep hitting things without a break to build up a combo.", "New abilities open old secrets. Come back later!",
  "Floppy portals lead to strange places.", "If it blinks red, stand somewhere else.",
];
