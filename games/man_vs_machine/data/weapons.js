/*
 * Weapon database. Add a weapon by adding an entry here plus an unlock upgrade (data/upgrades.js
 * builds unlocks for every weapon automatically).
 *
 *   cls      bullet | energy | explosive | fire. Class damage upgrades key off this.
 *   dmg      Damage per projectile.          rate     Shots per second.
 *   mag      Magazine size.                  reload   Reload time in seconds.
 *   spread   Random inaccuracy (radians).    speed    Projectile speed (world units/s).
 *   life     Projectile lifetime (s).        count    Pellets per shot.
 *   fan      Angle the pellets are spread across (radians).
 *   pierce   Enemies a projectile passes through.
 *   proj     Projectile art.                 color    Projectile color.
 *   size     Projectile radius.              sfx      Sound effect name.
 *   move     Movement multiplier while firing.
 *   tier     0 = starting gun; 1-4 = how rare its unlock card is.
 *   gun      Gun art for the soldier and HUD.
 *   evo      Evolution: multipliers (x) and additions (+) applied when evolved.
 */
window.MVM = window.MVM || {};
MVM.WEAPONS = {
  ar: {
    name: "Assault Rifle", cls: "bullet", dmg: 10, rate: 8, mag: 30, reload: 1.4, spread: 0.035,
    speed: 980, life: 0.72, proj: "bullet", color: "#ffd35a", size: 4, sfx: "rifle", recoil: 4, move: 0.9, tier: 0,
    gun: { len: 30, body: "#3b4552", accent: "#ff9a2a", style: "rifle" },
    desc: "Balanced damage, steady fire rate and tight accuracy.",
    evo: { name: "Heavy Assault Rifle", x: { dmg: 1.6, mag: 1.5, size: 1.4 }, add: { pierce: 1 }, desc: "+60% damage, +50% magazine, bigger rounds that pierce 1 extra enemy." },
  },
  shotgun: {
    name: "Shotgun", cls: "bullet", dmg: 7, rate: 1.45, mag: 6, reload: 1.8, spread: 0.05, speed: 820, life: 0.36,
    count: 8, fan: 0.42, proj: "pellet", color: "#ffbe5a", size: 3.5, sfx: "shotgun", recoil: 10, move: 0.85, tier: 1,
    gun: { len: 30, body: "#4a3a2c", accent: "#d9a35a", style: "shotgun" },
    desc: "8 pellets in a wide cone. Devastating up close.",
    evo: { name: "Automatic Shotgun", x: { rate: 2.3, mag: 2 }, add: {}, desc: "Fully automatic: 2.3x fire rate and double the magazine." },
  },
  pistols: {
    name: "Dual Pistols", cls: "bullet", dmg: 9, rate: 9, mag: 24, reload: 1.1, spread: 0.05, speed: 900, life: 0.62,
    proj: "bullet", color: "#ffe27a", size: 3.5, sfx: "pistol", recoil: 3, move: 1, alt: true, tier: 1,
    gun: { len: 16, body: "#353b46", accent: "#ffd35a", style: "pistol" },
    desc: "Alternating pistols. No movement penalty while firing.",
    evo: { name: "Twin Hand Cannons", x: { dmg: 1.8, size: 1.3 }, add: { pierce: 1 }, desc: "+80% damage and rounds that pierce 1 extra enemy." },
  },
  smg: {
    name: "SMG", cls: "bullet", dmg: 6, rate: 15, mag: 40, reload: 1.3, spread: 0.12, speed: 880, life: 0.5,
    proj: "bullet", color: "#ffe58c", size: 3, sfx: "smg", recoil: 2.5, move: 0.95, tier: 1,
    gun: { len: 22, body: "#2e333b", accent: "#7fd1ff", style: "smg" },
    desc: "Very high fire rate with a loose spread.",
    evo: { name: "Vector Storm SMG", x: { rate: 1.35, mag: 1.6 }, add: { count: 1 }, desc: "+35% fire rate, +60% magazine and an extra round per shot." },
  },
  hmg: {
    name: "Heavy Machine Gun", cls: "bullet", dmg: 14, rate: 10, mag: 80, reload: 2.8, spread: 0.08, speed: 960, life: 0.8,
    proj: "bullet", color: "#ffb347", size: 4.5, sfx: "hmg", recoil: 5, move: 0.72, tier: 2,
    gun: { len: 36, body: "#3a3f2e", accent: "#c9b26a", style: "hmg" },
    desc: "Big belt-fed rounds. Slows you while firing.",
    evo: { name: "Devastator HMG", x: { dmg: 1.4, mag: 1.5 }, add: { pierce: 2 }, desc: "+40% damage, +50% belt and rounds that pierce 2 more enemies." },
  },
  sniper: {
    name: "Sniper Rifle", cls: "bullet", dmg: 80, rate: 1.1, mag: 5, reload: 2, spread: 0, speed: 2000, life: 0.7,
    proj: "sniper", color: "#ffffff", size: 4, sfx: "sniper", recoil: 12, move: 0.85, pierce: 4, critBonus: 0.25, tier: 2,
    gun: { len: 40, body: "#2c3340", accent: "#52e3ff", style: "sniper" },
    desc: "Huge damage, pierces 4 enemies, +25% crit chance.",
    evo: { name: "Anti-Materiel Rifle", x: { dmg: 1.7, rate: 1.2 }, add: { pierce: 6 }, desc: "+70% damage, +20% fire rate, pierces 6 more enemies." },
  },
  rocket: {
    name: "Rocket Launcher", cls: "explosive", dmg: 55, rate: 1.2, mag: 4, reload: 2.2, spread: 0.02, speed: 430, accel: 900,
    life: 1.4, proj: "rocket", color: "#ff7a2e", size: 6, sfx: "rocket", recoil: 10, move: 0.85, explode: 85, tier: 2,
    gun: { len: 34, body: "#3e4a36", accent: "#ff5a3a", style: "rocket" },
    desc: "Accelerating rockets that explode in a wide blast.",
    evo: { name: "Multi-Rocket Launcher", x: {}, add: { count: 2 }, fan: 0.35, desc: "Fires 3 rockets per shot in a spread." },
  },
  grenade: {
    name: "Grenade Launcher", cls: "explosive", dmg: 45, rate: 1.6, mag: 6, reload: 2, spread: 0.04, speed: 520, life: 0.9,
    proj: "grenade", color: "#9cff5a", size: 6, sfx: "grenade", recoil: 7, move: 0.9, explode: 90, lob: true, bounce: 2, tier: 2,
    gun: { len: 26, body: "#44503a", accent: "#9cff5a", style: "grenade" },
    desc: "Lobbed grenades that bounce, then explode.",
    evo: { name: "Cluster Bomber", x: { dmg: 1.2 }, add: { frags: 6 }, desc: "+20% damage, each grenade bursts into 6 bomblets." },
  },
  laser: {
    name: "Laser Rifle", cls: "energy", dmg: 12, rate: 10, mag: 40, reload: 1.3, spread: 0.01, speed: 1500, life: 0.55,
    proj: "laser", color: "#4ef0ff", size: 3.5, sfx: "laser", recoil: 2, move: 0.95, tier: 1,
    gun: { len: 30, body: "#dfe7ef", accent: "#4ef0ff", style: "laser" },
    desc: "Fast, precise energy bolts with glowing trails.",
    evo: { name: "Overcharged Laser Rifle", x: { dmg: 1.5, size: 1.6 }, add: { pierce: 3 }, desc: "+50% damage, thicker bolts that pierce 3 more enemies." },
  },
  plasma: {
    name: "Plasma Cannon", cls: "energy", dmg: 42, rate: 2, mag: 10, reload: 2, spread: 0.02, speed: 520, life: 1.1,
    proj: "plasma", color: "#c45cff", size: 11, sfx: "plasma", recoil: 8, move: 0.88, pierce: 2, explode: 40, tier: 2,
    gun: { len: 30, body: "#3d3350", accent: "#c45cff", style: "plasma" },
    desc: "Slow, huge plasma orbs that pierce and splash.",
    evo: { name: "Supercharged Plasma Cannon", x: { dmg: 1.6, size: 1.5 }, add: { explode: 50, pierce: 2 }, desc: "+60% damage, bigger orbs, much larger blast." },
  },
  rail: {
    name: "Railgun", cls: "energy", dmg: 130, rate: 0.8, mag: 4, reload: 2.2, spread: 0, speed: 0, life: 0,
    proj: "rail", color: "#7ab8ff", size: 7, sfx: "rail", recoil: 14, move: 0.82, hitscan: true, pierce: 99, tier: 3,
    gun: { len: 42, body: "#2a3140", accent: "#7ab8ff", style: "rail" },
    desc: "Instant hyper-velocity slug that pierces everything in a line.",
    evo: { name: "Gauss Annihilator", x: { dmg: 1.5, rate: 1.3, size: 1.6 }, add: {}, desc: "+50% damage, +30% fire rate, wider slug path." },
  },
  eshotgun: {
    name: "Energy Shotgun", cls: "energy", dmg: 9, rate: 1.8, mag: 8, reload: 1.7, spread: 0.04, speed: 900, life: 0.42,
    count: 6, fan: 0.36, proj: "epellet", color: "#5affc8", size: 4.5, sfx: "eshotgun", recoil: 8, move: 0.9, bounce: 1, tier: 2,
    gun: { len: 28, body: "#e5ecf2", accent: "#5affc8", style: "eshotgun" },
    desc: "6 energy pellets that bounce off walls.",
    evo: { name: "Prism Scattergun", x: { dmg: 1.3 }, add: { count: 4, bounce: 1 }, desc: "+30% damage, 4 more pellets and an extra bounce." },
  },
  flamer: {
    name: "Flamethrower", cls: "fire", dmg: 4.5, rate: 20, mag: 120, reload: 2.2, spread: 0.16, speed: 430, life: 0.38,
    proj: "flame", color: "#ff8a2a", size: 10, sfx: "flame", recoil: 1, move: 0.92, pierce: 99, burn: 0.6, tier: 2,
    gun: { len: 30, body: "#4a3b33", accent: "#ff6a1a", style: "flamer" },
    desc: "Continuous short-range fire that burns enemies over time.",
    evo: { name: "Inferno Projector", x: { dmg: 1.6, life: 1.3 }, add: {}, burnX: 1.6, desc: "+60% damage, +30% range, burns 60% hotter." },
  },
  arc: {
    name: "Arc Lightning Gun", cls: "energy", dmg: 16, rate: 6, mag: 30, reload: 1.6, spread: 0, speed: 0, life: 0,
    proj: "arc", color: "#a6d8ff", size: 3, sfx: "arc", recoil: 2, move: 0.95, hitscan: true, range: 330, chain: 3, chainRange: 150, tier: 2,
    gun: { len: 26, body: "#2b3346", accent: "#a6d8ff", style: "arc" },
    desc: "Lightning that leaps between up to 4 nearby enemies.",
    evo: { name: "Storm Caller", x: { dmg: 1.3 }, add: { chain: 4 }, desc: "+30% damage and chains to 4 more enemies." },
  },
  minigun: {
    name: "Minigun", cls: "bullet", dmg: 8, rate: 24, mag: 180, reload: 3, spread: 0.1, speed: 1000, life: 0.7,
    proj: "bullet", color: "#ffcf5a", size: 3.5, sfx: "minigun", recoil: 2, move: 0.7, spin: 1.2, tier: 3,
    gun: { len: 36, body: "#3c3f45", accent: "#ffcf5a", style: "minigun" },
    desc: "Spins up to a staggering fire rate. Slows you while firing.",
    evo: { name: "Death Blossom", x: { dmg: 1.3, mag: 1.5 }, add: { count: 1 }, desc: "+30% damage, +50% ammo and a second barrel stream." },
  },
  burst: {
    name: "Burst Rifle", cls: "bullet", dmg: 14, rate: 2.4, mag: 30, reload: 1.5, spread: 0.02, speed: 1150, life: 0.75,
    proj: "bullet", color: "#9effa0", size: 4, sfx: "burst", recoil: 4, move: 0.92, burst: 3, burstGap: 0.055, tier: 1,
    gun: { len: 32, body: "#30363e", accent: "#9effa0", style: "burst" },
    desc: "Accurate three-round bursts.",
    evo: { name: "Hyper Burst Rifle", x: { dmg: 1.4 }, add: { burst: 2 }, desc: "+40% damage and 5-round bursts." },
  },
  missile: {
    name: "Homing Missile Launcher", cls: "explosive", dmg: 30, rate: 3, mag: 12, reload: 2.2, spread: 0.3, speed: 420, accel: 400,
    life: 2.2, proj: "missile", color: "#ff5a7a", size: 5, sfx: "missile", recoil: 5, move: 0.9, explode: 55, homing: 5, tier: 3,
    gun: { len: 30, body: "#3f3842", accent: "#ff5a7a", style: "missile" },
    desc: "Mini-missiles that seek the nearest target.",
    evo: { name: "Swarm Missile Pod", x: { rate: 1.2 }, add: { count: 2 }, fan: 0.6, desc: "+20% fire rate and 3 missiles per shot." },
  },
  disc: {
    name: "Disc Launcher", cls: "energy", dmg: 28, rate: 2.5, mag: 8, reload: 1.8, spread: 0.02, speed: 640, life: 1.1,
    proj: "disc", color: "#ffe04a", size: 8, sfx: "disc", recoil: 4, move: 0.95, pierce: 3, bounce: 3, returns: true, tier: 2,
    gun: { len: 26, body: "#33373f", accent: "#ffe04a", style: "disc" },
    desc: "Razor discs that ricochet, pierce and fly back to you.",
    evo: { name: "Buzzsaw Barrage", x: { dmg: 1.4, size: 1.3 }, add: { count: 1, pierce: 3 }, desc: "+40% damage, 2 discs per shot, pierces 3 more." },
  },
  cryo: {
    name: "Cryo Blaster", cls: "energy", dmg: 11, rate: 7, mag: 35, reload: 1.5, spread: 0.03, speed: 900, life: 0.6,
    proj: "cryo", color: "#9ae8ff", size: 5, sfx: "cryo", recoil: 3, move: 0.95, chill: 0.4, tier: 2,
    gun: { len: 28, body: "#d8e6f0", accent: "#9ae8ff", style: "cryo" },
    desc: "Frost bolts that slow enemies by 40%. Repeated hits freeze them.",
    evo: { name: "Absolute Zero", x: { dmg: 1.5 }, add: { pierce: 2 }, chillX: 1.3, desc: "+50% damage, pierces 2 more enemies, colder chill." },
  },
  particle: {
    name: "Experimental Particle Cannon", cls: "energy", dmg: 70, rate: 12, mag: 60, reload: 2.4, spread: 0, speed: 0, life: 0,
    proj: "beam", color: "#ff4af0", size: 9, sfx: "particle", recoil: 1, move: 0.8, beam: true, range: 480, ramp: 1.5, tier: 4,
    gun: { len: 38, body: "#26202e", accent: "#ff4af0", style: "particle" },
    desc: "A piercing beam that grows stronger the longer you hold it (dmg is per second).",
    evo: { name: "Singularity Projector", x: { dmg: 1.6, size: 1.5 }, add: { range: 160 }, desc: "+60% damage, a wider beam and +160 range." },
  },
};
MVM.WEAPON_ORDER = Object.keys(MVM.WEAPONS);
