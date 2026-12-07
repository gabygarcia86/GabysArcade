// @ts-nocheck
// GENERATED FILE: do not edit. Built by tools/build-edge.mjs from src/data, src/rules,
// supabase/functions/droid-factory/server.js and supabase/functions/droid-factory/entry.js.
// Droid Factory multiplayer server (Supabase Edge Function).
import { createClient } from "npm:@supabase/supabase-js@2";

// ===== src/data/catalog.js =====
/*
 * Droid Factory item catalog: the single source of truth for every part, weapon,
 * upgrade, paint, price and unlock rule.
 *
 * Used by the browser (shop, workshop, stats), by the multiplayer Edge Function
 * (bundled by tools/build-edge.mjs) and by tools/build-seed.mjs, which writes the
 * server's price list (supabase/seed.sql). After changing a price, re-run
 * `node tools/build-seed.mjs` and apply seed.sql, or the server will refuse the sale.
 *
 * Stat modifiers ("mods") are added to BASE_STATS. Keys:
 *   health, armor, speed (m/s), accel (m/s²), maneuver (deg/s turn rate),
 *   damage (%), reload (%), fireRate (%), accuracy (0-100), energy, special (%)
 *
 * Unlocks: { level: n } needs player level n; { tier: n } needs Tournament tier n won.
 * Every 3D part names its model node in a category GLB (see src/droids/models.js).
 */

const STARTING_CREDITS = 5000;
const MAX_SAVED_BUILDS = 12;

const STAT_KEYS = [
  "health", "armor", "speed", "accel", "maneuver", "damage",
  "reload", "fireRate", "accuracy", "energy", "special",
];

const STAT_INFO = {
  health: { label: "Health", short: "HP", max: 1400, fmt: (v) => Math.round(v) },
  armor: { label: "Armor", short: "ARM", max: 130, fmt: (v) => Math.round(v) },
  speed: { label: "Speed", short: "SPD", max: 9, fmt: (v) => v.toFixed(1) + " m/s" },
  accel: { label: "Acceleration", short: "ACC", max: 24, fmt: (v) => v.toFixed(1) },
  maneuver: { label: "Maneuverability", short: "MAN", max: 300, fmt: (v) => Math.round(v) + "°/s" },
  damage: { label: "Weapon Damage", short: "DMG", max: 170, fmt: (v) => Math.round(v) + "%" },
  reload: { label: "Reload Speed", short: "RLD", max: 180, fmt: (v) => Math.round(v) + "%" },
  fireRate: { label: "Fire Rate", short: "ROF", max: 170, fmt: (v) => Math.round(v) + "%" },
  accuracy: { label: "Weapon Accuracy", short: "AIM", max: 100, fmt: (v) => Math.round(v) },
  energy: { label: "Energy Capacity", short: "NRG", max: 280, fmt: (v) => Math.round(v) },
  special: { label: "Special Ability Power", short: "SPC", max: 220, fmt: (v) => Math.round(v) + "%" },
};

const BASE_STATS = {
  health: 400, armor: 10, speed: 5.0, accel: 10, maneuver: 160, damage: 100,
  reload: 100, fireRate: 100, accuracy: 70, energy: 100, special: 100,
};

/* Special abilities come from the main body. */
const SPECIALS = {
  shieldPulse: { name: "Shield Pulse", desc: "Projects an energy shield that absorbs damage for 3 s.", cooldown: 14, cost: 40 },
  phaseDash: { name: "Phase Dash", desc: "A burst of speed with a moment of invulnerability.", cooldown: 9, cost: 30 },
  bulwark: { name: "Bulwark", desc: "Locks the armor plates: 70% less damage for 3 s.", cooldown: 15, cost: 40 },
  groundSlam: { name: "Ground Slam", desc: "Slams the ground, damaging and throwing back anything nearby.", cooldown: 13, cost: 45 },
  overcharge: { name: "Overcharge", desc: "+40% weapon damage and +30% fire rate for 5 s.", cooldown: 16, cost: 45 },
  afterburner: { name: "Afterburner", desc: "Doubles top speed for 4 s at no energy cost.", cooldown: 12, cost: 25 },
  repairNanites: { name: "Repair Nanites", desc: "Restores 25% health over 4 s.", cooldown: 18, cost: 50 },
  fortress: { name: "Fortress Mode", desc: "Shield plus 35% damage reduction for 4 s.", cooldown: 17, cost: 50 },
};

const part = (o) => ({ mods: {}, unlock: null, ...o });

const BODIES = [
  part({ id: "body_standard", name: "Standard Astromech Body", price: 0, special: "shieldPulse",
    desc: "The dependable workhorse frame every factory droid starts with.",
    mods: { health: 150, armor: 10 } }),
  part({ id: "body_light", name: "Lightweight Frame", price: 1500, special: "phaseDash",
    desc: "Skeletal alloy ribs and open panels. Fast and nimble, but it can't take a beating.",
    mods: { health: 60, speed: 0.9, accel: 3, maneuver: 30 } }),
  part({ id: "body_reinforced", name: "Reinforced Body", price: 2200, special: "bulwark",
    desc: "Double-walled hull with banded reinforcement rings.",
    mods: { health: 260, armor: 22, speed: -0.3 } }),
  part({ id: "body_heavy", name: "Heavy Armor Body", price: 5500, special: "groundSlam", unlock: { level: 3 },
    desc: "A walking bulkhead. Slow to get moving, brutal to bring down.",
    mods: { health: 420, armor: 36, speed: -0.9, accel: -3, maneuver: -30 } }),
  part({ id: "body_combat", name: "Combat Chassis", price: 7500, special: "overcharge", unlock: { level: 5 },
    desc: "Angular battle frame with integrated fire-control relays.",
    mods: { health: 240, armor: 18, damage: 12, fireRate: 10 } }),
  part({ id: "body_speed", name: "High-Speed Chassis", price: 9000, special: "afterburner", unlock: { level: 6 },
    desc: "Tapered, aerodynamic shell around an oversized drive core.",
    mods: { health: 120, armor: 6, speed: 1.5, accel: 6, maneuver: 50 } }),
  part({ id: "body_experimental", name: "Experimental Chassis", price: 16000, special: "repairNanites", unlock: { tier: 3 },
    desc: "Prototype frame with an exposed lattice core and nanite reservoirs.",
    mods: { health: 200, armor: 14, energy: 60, special: 45, reload: 10 } }),
  part({ id: "body_advanced", name: "Advanced Reinforced Chassis", price: 24000, special: "fortress", unlock: { tier: 4 },
    desc: "Composite-layered elite hull. Tough, accurate and well powered.",
    mods: { health: 440, armor: 38, damage: 8, accuracy: 6, speed: -0.3, energy: 20 } }),
];

const DOMES = [
  part({ id: "dome_standard", name: "Standard Rounded Dome", price: 0,
    desc: "Classic rounded sensor dome with a single optic.", mods: { health: 40 } }),
  part({ id: "dome_reinforced", name: "Reinforced Dome", price: 1200,
    desc: "Thicker shell with protective ribbing.", mods: { health: 90, armor: 6 } }),
  part({ id: "dome_flat", name: "Flat-Top Dome", price: 1400,
    desc: "Low-profile cylinder head that tracks targets quickly.", mods: { health: 40, maneuver: 20, accuracy: 4 } }),
  part({ id: "dome_tactical", name: "Tactical Dome", price: 3000, unlock: { level: 2 },
    desc: "Faceted head with a slit visor and target designator.", mods: { health: 50, damage: 6, accuracy: 6 } }),
  part({ id: "dome_armored", name: "Armored Dome", price: 4500, unlock: { level: 3 },
    desc: "Heavy helmet with a recessed, shielded optic.", mods: { health: 130, armor: 12, maneuver: -10 } }),
  part({ id: "dome_sensor", name: "Sensor Dome", price: 6000, unlock: { level: 4 },
    desc: "Clustered lens array for sharper aim and faster reload cues.", mods: { health: 50, accuracy: 12, reload: 8 } }),
  part({ id: "dome_scanner", name: "Advanced Scanning Dome", price: 11000, unlock: { tier: 2 },
    desc: "Rotating scanner crown that maps the arena in real time.", mods: { health: 60, accuracy: 18, special: 15 } }),
  part({ id: "dome_prism", name: "Prism Crown Dome", price: 15000, unlock: { tier: 3 },
    desc: "Crystalline focusing prism that feeds the power core.", mods: { health: 70, energy: 45, special: 25 } }),
  part({ id: "dome_halo", name: "Halo Ring Dome", price: 20000, unlock: { tier: 4 },
    desc: "Levitating targeting halo over a sealed command head.", mods: { health: 80, accuracy: 10, damage: 8, energy: 30, special: 20 } }),
];

const MOBILITY = [
  part({ id: "legs_standard", name: "Standard Three-Point Legs", price: 0, kind: "legs",
    desc: "Two powered side legs and a retractable center foot.", mods: {} }),
  part({ id: "legs_reinforced", name: "Reinforced Legs", price: 1600, kind: "legs",
    desc: "Braced struts and wider footpads.", mods: { health: 60, armor: 5, speed: -0.1 } }),
  part({ id: "legs_light", name: "Lightweight Legs", price: 2400, kind: "legs",
    desc: "Slim alloy struts with sprint servos.", mods: { health: -20, speed: 0.6, accel: 2 } }),
  part({ id: "legs_strider", name: "Hydraulic Strider Legs", price: 3000, kind: "legs", unlock: { level: 2 },
    desc: "Twin piston pairs on every strut. Quick off the mark and steady under fire.", mods: { health: 30, armor: 3, accel: 3, maneuver: 10, speed: 0.1 } }),
  part({ id: "legs_extended", name: "Extended Legs", price: 3600, kind: "legs", unlock: { level: 2 },
    desc: "Tall telescoping legs. The higher vantage steadies the aim.", mods: { speed: 0.3, accuracy: 6, maneuver: -10 } }),
  part({ id: "legs_heavy", name: "Heavy-Duty Legs", price: 4200, kind: "legs", unlock: { level: 3 },
    desc: "Hydraulic columns built for heavy chassis.", mods: { health: 110, armor: 10, speed: -0.5, accel: -2 } }),
  part({ id: "mob_wheels", name: "Wheeled Drive", price: 5200, kind: "wheels", unlock: { level: 3 },
    desc: "Four-wheel drive bogie. Fast on the straight, wide in the turns.", mods: { speed: 1.2, accel: -1, maneuver: -20 } }),
  part({ id: "legs_raptor", name: "Raptor-Joint Legs", price: 6200, kind: "legs", unlock: { level: 4 },
    desc: "Reverse-bent knees and clawed toes. Blistering pace, thin plating.", mods: { health: -40, armor: -3, speed: 0.9, accel: 3, maneuver: 25 } }),
  part({ id: "legs_combat", name: "Combat Legs", price: 7000, kind: "legs", unlock: { level: 5 },
    desc: "Armored legs with stabilizer spurs for firing on the move.", mods: { damage: 6, armor: 6, accel: 2, maneuver: 10 } }),
  part({ id: "mob_treads", name: "Tracked Drive", price: 8500, kind: "treads", unlock: { level: 6 },
    desc: "Twin armored tracks. Turns on the spot and shrugs off hits.", mods: { health: 80, armor: 14, speed: -0.2, accel: 1, maneuver: 10 } }),
  part({ id: "legs_hover", name: "Hover-Pad Legs", price: 9800, kind: "legs", unlock: { level: 6 },
    desc: "Repulsor discs in place of feet. Glides and turns sharply, but the pads are fragile.", mods: { health: -60, speed: 1.0, accel: 4, maneuver: 35, energy: -10 } }),
  part({ id: "legs_siege", name: "Siege Anchor Legs", price: 12500, kind: "legs", unlock: { tier: 2 },
    desc: "Massive armored struts with outrigger stabilizers. A walking bunker with a rock-steady aim.", mods: { health: 170, armor: 18, accuracy: 8, speed: -0.9, accel: -3, maneuver: -30 } }),
  part({ id: "mob_gyro", name: "Gyro-Sphere Drive", price: 18000, kind: "gyro", unlock: { tier: 3 },
    desc: "A self-balancing drive sphere with stabilizer fins. Extremely agile.", mods: { health: -40, speed: 1.6, accel: 5, maneuver: 40 } }),
];

/* Accessory slots: dome_top, dome_side, body_front, body_back. One item per slot. */
const ACCESSORY_SLOTS = {
  dome_top: "Dome Top",
  dome_side: "Dome Side",
  body_front: "Body Front",
  body_back: "Body Back",
};

const ACCESSORIES = [
  part({ id: "acc_antenna", name: "Whip Antenna", price: 400, slot: "dome_top",
    desc: "Long-range whip antenna.", mods: { accuracy: 2 } }),
  part({ id: "acc_pennant", name: "Victory Pennant", price: 300, slot: "dome_top", cosmetic: true,
    desc: "A little flag that says you mean business.", mods: {} }),
  part({ id: "acc_warning_light", name: "Warning Beacon", price: 600, slot: "dome_top", cosmetic: true,
    desc: "Rotating hazard beacon. Purely for style.", mods: {} }),
  part({ id: "acc_radar", name: "Radar Dish", price: 1800, slot: "dome_top", unlock: { level: 2 },
    desc: "Spinning radar dish for target tracking.", mods: { accuracy: 4, special: 5 } }),
  part({ id: "acc_comm_array", name: "Communication Array", price: 2500, slot: "dome_top", unlock: { level: 3 },
    desc: "Tri-mast relay array that boosts power routing.", mods: { energy: 15, special: 8 } }),
  part({ id: "acc_spotlight", name: "Spotlight", price: 900, slot: "dome_side",
    desc: "Swivel floodlight.", mods: { accuracy: 2 } }),
  part({ id: "acc_camera", name: "Camera Module", price: 1200, slot: "dome_side",
    desc: "Recording camera with zoom optics.", mods: { accuracy: 3, reload: 3 } }),
  part({ id: "acc_sensor_module", name: "Sensor Module", price: 1500, slot: "dome_side", unlock: { level: 2 },
    desc: "Twin-lens rangefinder.", mods: { accuracy: 5 } }),
  part({ id: "acc_deco_panel", name: "Decorative Panel", price: 500, slot: "body_front", cosmetic: true,
    desc: "Embossed front panel with factory insignia.", mods: {} }),
  part({ id: "acc_utility", name: "Utility Compartment", price: 1400, slot: "body_front",
    desc: "Tool bay that keeps spare cells close at hand.", mods: { reload: 6 } }),
  part({ id: "acc_holo_display", name: "Holographic Display", price: 3200, slot: "body_front", unlock: { level: 3 },
    desc: "Projected status hologram that coordinates abilities.", mods: { special: 10 } }),
  part({ id: "acc_fin", name: "Dorsal Fin", price: 800, slot: "body_back", cosmetic: true,
    desc: "Sleek back fin. Looks fast.", mods: {} }),
  part({ id: "acc_exhaust", name: "Exhaust Ports", price: 2000, slot: "body_back", unlock: { level: 2 },
    desc: "Thruster vents for quicker starts.", mods: { speed: 0.3, accel: 2 } }),
  part({ id: "acc_mech_arm", name: "Mechanical Arm", price: 4500, slot: "body_back", unlock: { level: 4 },
    desc: "Articulated loader arm that swaps cells mid-fight.", mods: { reload: 10 } }),
];

const ARMOR = [
  part({ id: "armor_plates", name: "Light Armor Plates", price: 1200,
    desc: "Bolt-on shoulder plates.", mods: { armor: 8, speed: -0.1 } }),
  part({ id: "armor_side", name: "Side Plating", price: 3000, unlock: { level: 2 },
    desc: "Wraparound side plates and skirt.", mods: { armor: 14, health: 40, speed: -0.2 } }),
  part({ id: "armor_heavy", name: "Heavy Siege Armor", price: 7000, unlock: { level: 4 },
    desc: "Layered siege plating. Very heavy.", mods: { armor: 24, health: 100, speed: -0.5, accel: -1 } }),
  part({ id: "armor_reactive", name: "Reactive Armor", price: 14000, unlock: { tier: 3 },
    desc: "Energized tiles that harden on impact.", mods: { armor: 18, health: 60, special: 10 } }),
];

/*
 * Weapons. Fire behaviour by kind:
 *   bolt    straight projectile (pellets: shotgun, burst: shots per trigger)
 *   homing  self-guided rocket (turn: deg/s)
 *   lob     ballistic shell that lands at the aimed distance (minRange, cluster)
 *   beam    continuous hitscan, damage per tick
 *   arc     short hitscan lightning that snaps to a target inside its cone
 *   cone    short-range spray (flame)
 *   wave    wide piercing pulse
 *   nova    burst all around the droid
 *   mine    dropped charge that arms and waits
 *   rail    instant piercing shot
 * Effects: burn {dps,dur}, slow {pct,dur}, stun {dur}, emp {dur}, drain {energy},
 *          knock (impulse m/s), pierce (passes through), shieldBonus (x vs shields)
 * damage is per projectile / per tick; rate is shots (or ticks) per second; reload in s.
 */
const weapon = (o) => ({ splash: 0, splashDamage: 0, pellets: 1, burst: 1, spread: 1.5, energy: 0, effects: {}, unlock: null, kind: "bolt", type: "energy", ...o });

const WEAPONS = [
  // ---- Energy
  weapon({ id: "w_laser", name: "Standard Laser Cannon", category: "Energy", price: 0,
    desc: "Reliable all-rounder. Medium damage, medium rate, no surprises.",
    damage: 22, rate: 3, mag: 12, reload: 1.6, speed: 60, range: 45, spread: 1.5, energy: 2, weight: 2, color: "#ff4d3d" }),
  weapon({ id: "w_rapid", name: "Rapid-Fire Laser Blaster", category: "Energy", price: 1800,
    desc: "Sprays light bolts. Low damage per shot, huge volume.",
    damage: 8, rate: 10, mag: 40, reload: 2.2, speed: 70, range: 35, spread: 4, energy: 0.7, weight: 2, color: "#ffb020" }),
  weapon({ id: "w_burst", name: "Burst-Fire Blaster", category: "Energy", price: 2600,
    desc: "Three-round bursts reward good tracking.",
    damage: 14, rate: 1.6, burst: 3, mag: 24, reload: 2.0, speed: 75, range: 42, spread: 1.8, energy: 1.5, weight: 2.5, color: "#ff5fae" }),
  weapon({ id: "w_dual", name: "Dual Energy Cannons", category: "Energy", price: 6000, unlock: { level: 3 },
    desc: "Twin barrels fire alternately for steady pressure.",
    damage: 17, rate: 5, mag: 24, reload: 2.0, speed: 65, range: 40, spread: 2.2, energy: 1.6, weight: 4, color: "#ff7a2f" }),
  weapon({ id: "w_rifle", name: "Precision Energy Rifle", category: "Energy", price: 5200, unlock: { level: 3 },
    desc: "Long, accurate and hard-hitting. Punishes misses with a slow cycle.",
    damage: 58, rate: 0.9, mag: 5, reload: 2.4, speed: 150, range: 80, spread: 0.2, energy: 6, weight: 3, color: "#7cf8ff" }),
  weapon({ id: "w_plasma", name: "Heavy Plasma Cannon", category: "Energy", price: 6500, unlock: { level: 4 },
    desc: "Slow plasma orbs that burst on impact.",
    damage: 70, rate: 0.8, mag: 4, reload: 2.8, speed: 34, range: 50, spread: 1, splash: 2.2, splashDamage: 30, energy: 10, weight: 5, color: "#b56bff" }),
  weapon({ id: "w_arc", name: "Lightning Arc Projector", category: "Energy", price: 7500, kind: "arc", type: "electric", unlock: { tier: 2 },
    desc: "Short-range lightning that snaps to targets and bypasses armor.",
    damage: 15, rate: 6, mag: 36, reload: 2.4, speed: 0, range: 17, spread: 22, energy: 1.2, weight: 3, color: "#8fd8ff",
    effects: { slow: { pct: 0.2, dur: 0.5 } } }),
  weapon({ id: "w_beam", name: "Charged Energy Beam", category: "Energy", price: 9000, kind: "beam", unlock: { level: 5 },
    desc: "A continuous cutting beam. Deadly if you can hold it on target.",
    damage: 7, rate: 10, mag: 40, reload: 3.0, speed: 0, range: 30, spread: 0.3, energy: 0.9, weight: 4, color: "#49ff9a" }),
  // ---- Explosive
  weapon({ id: "w_grenade", name: "Grenade Launcher", category: "Explosive", price: 3400, kind: "lob", type: "explosive",
    desc: "Arcing grenades that burst where you aim. Great over cover.",
    damage: 20, rate: 1.1, mag: 6, reload: 2.8, speed: 20, range: 32, spread: 2, splash: 3, splashDamage: 50, minRange: 4, weight: 3, color: "#ffd23f" }),
  weapon({ id: "w_rocket", name: "Rocket Launcher", category: "Explosive", price: 4800, kind: "bolt", type: "explosive", unlock: { level: 2 },
    desc: "Heavy rockets with a big blast. Very slow to reload.",
    damage: 55, rate: 0.7, mag: 2, reload: 3.4, speed: 30, range: 55, spread: 1, splash: 2.6, splashDamage: 45, weight: 5, color: "#ff8a3d",
    effects: { knock: 6 } }),
  weapon({ id: "w_egrenade", name: "Energy Grenade Launcher", category: "Explosive", price: 5800, kind: "lob", type: "energy", unlock: { level: 3 },
    desc: "Plasma grenades that also drain the target's energy.",
    damage: 15, rate: 1.0, mag: 4, reload: 2.6, speed: 20, range: 30, spread: 2, splash: 3.5, splashDamage: 38, minRange: 4, energy: 5, weight: 3, color: "#6ef0ff",
    effects: { drain: { energy: 25 } } }),
  weapon({ id: "w_mortar", name: "Heavy Mortar", category: "Explosive", price: 9500, kind: "lob", type: "explosive", unlock: { level: 5 },
    desc: "Massive shells at long range. Useless up close.",
    damage: 30, rate: 0.45, mag: 1, reload: 2.2, speed: 22, range: 70, spread: 3, splash: 4.2, splashDamage: 85, minRange: 12, weight: 7, color: "#ff6a00",
    effects: { knock: 8 } }),
  weapon({ id: "w_guided", name: "Guided Rocket Launcher", category: "Explosive", price: 11000, kind: "homing", type: "explosive", unlock: { tier: 2 },
    desc: "Rockets that steer themselves toward the enemy.",
    damage: 40, rate: 0.6, mag: 3, reload: 3.6, speed: 20, range: 60, spread: 4, splash: 2, splashDamage: 25, turn: 85, weight: 5, color: "#ff3d6e",
    effects: { knock: 4 } }),
  weapon({ id: "w_cluster", name: "Cluster Projectile Launcher", category: "Explosive", price: 12500, kind: "lob", type: "explosive", unlock: { tier: 3 },
    desc: "A canister that splits into five bomblets over the target area.",
    damage: 10, rate: 0.6, mag: 3, reload: 3.4, speed: 20, range: 40, spread: 2, splash: 1.8, splashDamage: 26, minRange: 6, cluster: 5, weight: 5, color: "#ffc857" }),
  // ---- Special
  weapon({ id: "w_pburst", name: "Plasma Burst Launcher", category: "Special", price: 3800, type: "energy", unlock: { level: 2 },
    desc: "A close-range plasma shotgun. Seven pellets per blast.",
    damage: 9, rate: 1.2, pellets: 7, mag: 6, reload: 2.4, speed: 45, range: 16, spread: 11, energy: 3, weight: 3, color: "#d36bff" }),
  weapon({ id: "w_flame", name: "Flame Thrower", category: "Special", price: 4200, kind: "cone", type: "fire", unlock: { level: 3 },
    desc: "Close-range fire stream that sets targets burning.",
    damage: 4, rate: 12, mag: 60, reload: 3.0, speed: 0, range: 9, spread: 18, weight: 4, color: "#ff7b1c",
    effects: { burn: { dps: 9, dur: 2 } } }),
  weapon({ id: "w_cryo", name: "Cryogenic Projectile Launcher", category: "Special", price: 5000, type: "cryo", unlock: { level: 3 },
    desc: "Freezing shells that slow the target to a crawl.",
    damage: 26, rate: 1.5, mag: 8, reload: 2.4, speed: 48, range: 40, spread: 1.2, energy: 2, weight: 3, color: "#a8e8ff",
    effects: { slow: { pct: 0.4, dur: 2.5 } } }),
  weapon({ id: "w_mine", name: "Energy Mine Dispenser", category: "Special", price: 5500, kind: "mine", type: "explosive", unlock: { level: 3 },
    desc: "Drops proximity mines. Up to three armed at once.",
    damage: 20, rate: 0.8, mag: 3, reload: 4.0, speed: 0, range: 2.4, spread: 0, splash: 3, splashDamage: 75, weight: 3, color: "#ff2a55",
    effects: { knock: 5 } }),
  weapon({ id: "w_sonic", name: "Sonic Pulse Cannon", category: "Special", price: 6800, kind: "wave", type: "sonic", unlock: { level: 4 },
    desc: "A wide pulse that passes through and shoves targets back.",
    damage: 32, rate: 1.0, mag: 6, reload: 2.6, speed: 26, range: 22, spread: 0, energy: 4, weight: 4, color: "#e6f3ff",
    effects: { knock: 10, pierce: true } }),
  weapon({ id: "w_shock", name: "Electrical Shock Cannon", category: "Special", price: 7000, type: "electric", unlock: { level: 4 },
    desc: "Electrified slugs that briefly lock the target's drive.",
    damage: 38, rate: 0.8, mag: 4, reload: 2.6, speed: 52, range: 42, spread: 1, energy: 5, weight: 4, color: "#9fe2ff",
    effects: { stun: { dur: 0.6 } } }),
  weapon({ id: "w_emp", name: "EMP Grenade Launcher", category: "Special", price: 8000, kind: "lob", type: "electric", unlock: { tier: 2 },
    desc: "EMP bursts jam weapons for a moment and stop energy regeneration.",
    damage: 10, rate: 0.7, mag: 3, reload: 3.2, speed: 20, range: 30, spread: 2, splash: 4, splashDamage: 22, minRange: 4, energy: 6, weight: 3, color: "#4de1ff",
    effects: { emp: { dur: 1.6 }, shieldBonus: 3 } }),
  weapon({ id: "w_shockwave", name: "Short-Range Shockwave Emitter", category: "Special", price: 9000, kind: "nova", type: "sonic", unlock: { level: 6 },
    desc: "Blasts everything around your droid away.",
    damage: 0, rate: 0.5, mag: 2, reload: 3.0, speed: 0, range: 0, spread: 0, splash: 6.5, splashDamage: 55, energy: 12, weight: 4, color: "#fff2b0",
    effects: { knock: 14 } }),
  // ---- Original prototypes
  weapon({ id: "w_swarm", name: "Swarm Micro-Missiles", category: "Explosive", price: 22000, kind: "homing", type: "explosive", unlock: { tier: 4 },
    desc: "Six tiny seeker missiles per salvo that overwhelm shields.",
    damage: 11, rate: 0.5, burst: 6, mag: 12, reload: 3.8, speed: 24, range: 50, spread: 14, splash: 1.2, splashDamage: 8, turn: 140, weight: 4, color: "#ff4f8b" }),
  weapon({ id: "w_rail", name: "Ion Lance Railgun", category: "Energy", price: 30000, kind: "rail", type: "energy", unlock: { tier: 4 },
    desc: "Instant, piercing ion lance. One devastating shot per cycle.",
    damage: 120, rate: 0.4, mag: 3, reload: 3.4, speed: 0, range: 90, spread: 0.1, energy: 14, weight: 6, color: "#5cf2ff",
    effects: { pierce: true } }),
];

/*
 * Upgrades are installed in the player's factory and apply to every droid they field.
 * per: stat added per level. costs: price of each level, in order.
 */
const UPGRADES = [
  { id: "up_armor", name: "Reinforced Armor", desc: "Extra armor layers on every chassis.", per: { armor: 6 }, costs: [800, 1500, 2600, 4200, 6500] },
  { id: "up_core", name: "Improved Power Core", desc: "Faster energy regeneration.", per: { regen: 15 }, costs: [900, 1700, 2900, 4600, 7000], extraLabel: (lv) => `+${lv * 15}% energy regen` },
  { id: "up_targeting", name: "Advanced Targeting System", desc: "Better aim and harder hits.", per: { accuracy: 4, damage: 3 }, costs: [1200, 2200, 3700, 5800, 8800] },
  { id: "up_cooling", name: "Enhanced Cooling System", desc: "Weapons cycle faster.", per: { fireRate: 6 }, costs: [1000, 1900, 3200, 5000, 7600] },
  { id: "up_reload", name: "Faster Weapon Reload", desc: "Quicker magazine swaps.", per: { reload: 8 }, costs: [900, 1700, 2900, 4500, 6800] },
  { id: "up_servos", name: "Improved Mobility Servos", desc: "Higher top speed and sharper turns.", per: { speed: 0.25, maneuver: 10 }, costs: [900, 1700, 2900, 4600, 7000] },
  { id: "up_capacity", name: "Increased Energy Capacity", desc: "Bigger energy cells.", per: { energy: 15 }, costs: [700, 1300, 2200, 3500, 5400] },
  { id: "up_accuracy", name: "Improved Weapon Accuracy", desc: "Stabilized barrels and gyros.", per: { accuracy: 5 }, costs: [800, 1500, 2600, 4100, 6200] },
  { id: "up_sensors", name: "Enhanced Sensors", desc: "Sharper target lock: better aim assist and guided weapons.", per: { accuracy: 2, special: 4 }, costs: [1100, 2000, 3400, 5300, 8000], extraLabel: (lv) => `+${lv * 10}% lock-on range` },
  { id: "up_propulsion", name: "Advanced Propulsion", desc: "Stronger acceleration and boost.", per: { accel: 1.2, boost: 8 }, costs: [1300, 2400, 4000, 6300, 9500], extraLabel: (lv) => `+${lv * 8}% boost power` },
  { id: "up_shield", name: "Shield Generator", desc: "A regenerating energy shield on top of your armor.", per: { shield: 45 }, costs: [2500, 6000, 12000], extraLabel: (lv) => `${lv * 45} shield points` },
];

/* Paint finishes and patterns. Colors themselves are always free. */
const FINISHES = [
  { id: "finish_matte", name: "Matte", price: 0, rough: 0.82, metal: 0.05 },
  { id: "finish_glossy", name: "Glossy", price: 0, rough: 0.22, metal: 0.1, clearcoat: 0.8 },
  { id: "finish_metallic", name: "Metallic", price: 600, rough: 0.32, metal: 0.85 },
  { id: "finish_weathered", name: "Weathered", price: 900, rough: 0.7, metal: 0.35, weathered: true },
  { id: "finish_anodized", name: "Anodized", price: 1800, rough: 0.28, metal: 0.95, iridescence: 0.4 },
  { id: "finish_chrome", name: "Chrome", price: 2500, rough: 0.06, metal: 1.0, unlock: { level: 4 } },
];

const PATTERNS = [
  { id: "pattern_none", name: "Solid", price: 0 },
  { id: "pattern_stripes", name: "Racing Stripes", price: 700 },
  { id: "pattern_hazard", name: "Hazard Bands", price: 1000 },
  { id: "pattern_hex", name: "Hex Grid", price: 1200 },
  { id: "pattern_camo", name: "Camouflage", price: 1500 },
  { id: "pattern_digital", name: "Digital Camo", price: 1800, unlock: { level: 2 } },
  { id: "pattern_carbon", name: "Carbon Weave", price: 2200, unlock: { level: 3 } },
  { id: "pattern_circuit", name: "Circuit Traces", price: 3000, unlock: { level: 5 } },
];

const COLOR_CHANNELS = [
  ["body", "Main Body"], ["secondary", "Secondary"], ["dome", "Dome"], ["legs", "Legs"],
  ["weapon", "Weapons"], ["armor", "Armor"], ["panel", "Panels"], ["accent", "Accents"],
  ["metal", "Metal Finish"], ["light", "Lighting"],
];

const PALETTES = [
  { name: "Factory Default", colors: { body: "#d8dde3", secondary: "#2b3440", dome: "#c9ced6", legs: "#d8dde3", weapon: "#3a4350", armor: "#5b6573", panel: "#e8892b", accent: "#ffb547", metal: "#9aa3ad", light: "#3ee8ff" } },
  { name: "Ember Forge", colors: { body: "#7c1f12", secondary: "#1d1a18", dome: "#a3301b", legs: "#2c2724", weapon: "#1d1a18", armor: "#3b2f2a", panel: "#f2a03d", accent: "#ffd166", metal: "#7a6d63", light: "#ff7a1a" } },
  { name: "Arctic Ops", colors: { body: "#eef4f8", secondary: "#5b7487", dome: "#dfe9ef", legs: "#c7d4dd", weapon: "#405566", armor: "#8aa2b3", panel: "#4aa8ff", accent: "#bff0ff", metal: "#b8c6d0", light: "#7ad7ff" } },
  { name: "Toxic Viper", colors: { body: "#1d2b14", secondary: "#0e0f0c", dome: "#2a3d1a", legs: "#151a10", weapon: "#0e0f0c", armor: "#33452a", panel: "#a6ff00", accent: "#e2ff6b", metal: "#5a6650", light: "#a6ff00" } },
  { name: "Royal Circuit", colors: { body: "#26206b", secondary: "#121032", dome: "#3a2f9a", legs: "#1b174f", weapon: "#121032", armor: "#4a3db3", panel: "#d6a73a", accent: "#ffe08a", metal: "#8f86c9", light: "#c06bff" } },
  { name: "Desert Runner", colors: { body: "#c9a46b", secondary: "#5a4632", dome: "#d8b880", legs: "#8a6a45", weapon: "#4a3a2a", armor: "#a0845a", panel: "#2f6f6a", accent: "#e8d2a6", metal: "#a89a85", light: "#ffcf5a" } },
  { name: "Night Stalker", colors: { body: "#17191d", secondary: "#2a2e35", dome: "#202328", legs: "#17191d", weapon: "#0d0e10", armor: "#2a2e35", panel: "#ff2a55", accent: "#ff6d86", metal: "#4b5058", light: "#ff2a55" } },
  { name: "Coral Reef", colors: { body: "#ff8f7a", secondary: "#1f3b4d", dome: "#ffd1c2", legs: "#2c5266", weapon: "#1f3b4d", armor: "#3e6d84", panel: "#30d5c8", accent: "#fff1a8", metal: "#a7bcc6", light: "#30d5c8" } },
];

const DEFAULT_PAINT = {
  colors: { ...PALETTES[0].colors },
  finish: "finish_matte",
  pattern: "pattern_none",
};

const STARTER_ITEMS = [
  "body_standard", "dome_standard", "legs_standard", "w_laser",
  "finish_matte", "finish_glossy", "pattern_none",
];

function defaultBuild(name = "Unit DF-1") {
  return {
    name,
    body: "body_standard",
    dome: "dome_standard",
    mobility: "legs_standard",
    armor: null,
    accessories: { dome_top: null, dome_side: null, body_front: null, body_back: null },
    weapons: ["w_laser", null],
    paint: JSON.parse(JSON.stringify(DEFAULT_PAINT)),
  };
}

/* ------------------------------------------------------------------ lookup tables */
const CATEGORIES = {
  body: { label: "Body Components", list: BODIES },
  dome: { label: "Domes", list: DOMES },
  mobility: { label: "Legs and Mobility", list: MOBILITY },
  accessory: { label: "Accessories", list: ACCESSORIES },
  weapon: { label: "Weapons", list: WEAPONS },
  armor: { label: "Armor", list: ARMOR },
  upgrade: { label: "Upgrades", list: UPGRADES },
  finish: { label: "Paint Finishes", list: FINISHES },
  pattern: { label: "Paint Patterns", list: PATTERNS },
};

const ITEMS = {};
for (const [type, cat] of Object.entries(CATEGORIES)) {
  for (const it of cat.list) ITEMS[it.id] = { ...it, type };
}

function getItem(id) {
  return id ? ITEMS[id] || null : null;
}

function upgradeCost(upgradeId, currentLevel) {
  const up = ITEMS[upgradeId];
  if (!up || up.type !== "upgrade") return null;
  return currentLevel < up.costs.length ? up.costs[currentLevel] : null;
}

/* ------------------------------------------------------------------ progression */
function xpFor(stats) {
  return (stats.wins || 0) * 120 + (stats.losses || 0) * 50 + (stats.tournamentsWon || 0) * 600;
}
function levelFor(xp) {
  return Math.min(50, 1 + Math.floor(Math.sqrt(Math.max(0, xp) / 150)));
}
function xpForLevel(level) {
  return (level - 1) * (level - 1) * 150;
}

/** Returns null if unlocked, otherwise a short reason. highestTier = best tournament tier won. */
function lockReason(item, level, highestTier) {
  const u = item && item.unlock;
  if (!u) return null;
  if (u.level && level < u.level) return `Reach level ${u.level}`;
  if (u.tier && highestTier < u.tier) return `Win Tournament Tier ${u.tier}`;
  return null;
}

/* ------------------------------------------------------------------ rewards */
const DIFFICULTIES = {
  easy: { label: "EASY", reward: 300 },
  normal: { label: "NORMAL", reward: 600 },
  hard: { label: "HARD", reward: 1000 },
  expert: { label: "EXPERT", reward: 1600 },
};

const MULTIPLAYER_REWARD = 1200;

const TOURNAMENT_TIERS = [
  { tier: 1, name: "Factory Rookie", size: 8, reward: 500, difficulty: "easy", aiTier: 1 },
  { tier: 2, name: "Scrap Yard Challenge", size: 8, reward: 1000, difficulty: "normal", aiTier: 2 },
  { tier: 3, name: "Industrial Championship", size: 16, reward: 2000, difficulty: "hard", aiTier: 3 },
  { tier: 4, name: "Elite Droid League", size: 16, reward: 4000, difficulty: "expert", aiTier: 4 },
  { tier: 5, name: "Galactic Grand Championship", size: 32, reward: 8000, difficulty: "expert", aiTier: 5 },
];

function tournamentRounds(tier) {
  const t = TOURNAMENT_TIERS[tier - 1];
  return Math.round(Math.log2(t.size));
}

/** Full reward for a tournament match victory: rises 25% each round. Champion bonus on top. */
function tournamentMatchReward(tier, round) {
  const t = TOURNAMENT_TIERS[tier - 1];
  return Math.round(t.reward * (1 + 0.25 * round));
}
function tournamentChampionBonus(tier) {
  return TOURNAMENT_TIERS[tier - 1].reward * 3;
}

/** Winner gets the full reward; loser gets exactly half; a draw pays both half. */
function payout(fullReward, result) {
  return result === "win" ? fullReward : Math.floor(fullReward / 2);
}

// ===== src/data/arenas.js =====
/*
 * Arena layouts: the one shared description of every battlefield.
 *
 * - blender/pipeline/build_arenas.py reads blender/pipeline/arenas.json (written from
 *   this file by `node tools/export-arenas.mjs`) and builds each arena's geometry so
 *   that every cover piece sits exactly on its collider.
 * - The browser uses the colliders for movement and projectile blocking.
 * - The multiplayer server uses them to validate positions and shots.
 *
 * Units are metres. The play area is a square from -half to +half on x and z.
 * Obstacles: { t:"box", x, z, w, d, h, style } (axis aligned, w along x, d along z)
 *            { t:"cyl", x, z, r, h, style }
 * Obstacles taller than 1.2 m block projectiles; lower ones only block movement
 * (lobbed shells always fly over cover).
 */

const box = (x, z, w, d, h, style) => ({ t: "box", x, z, w, d, h, style });
const cyl = (x, z, r, h, style) => ({ t: "cyl", x, z, r, h, style });

const ARENAS = [
  {
    id: "factory",
    name: "Droid Factory",
    desc: "Assembly floor between the stamping presses.",
    half: 22,
    spawns: [[0, -16, 0], [0, 16, Math.PI]],
    look: { sky: "#0d1118", fog: "#141a24", fogNear: 30, fogFar: 90, ambient: "#8aa0c0", sun: "#ffe2b8", sunIntensity: 2.2, accent: "#ffae3d", exposure: 1.1 },
    obstacles: [
      box(-9, 0, 3, 7, 2.6, "press"), box(9, 0, 3, 7, 2.6, "press"),
      box(0, -6, 6, 1.2, 1.0, "conveyor"), box(0, 6, 6, 1.2, 1.0, "conveyor"),
      cyl(-14, -12, 1.4, 3.2, "tank"), cyl(14, 12, 1.4, 3.2, "tank"),
      box(14, -11, 2.4, 2.4, 1.6, "crate"), box(-14, 11, 2.4, 2.4, 1.6, "crate"),
      box(-4, -13, 2, 2, 1.4, "crate"), box(4, 13, 2, 2, 1.4, "crate"),
      cyl(0, 0, 1.2, 4.0, "pillar"),
    ],
  },
  {
    id: "scrapyard",
    name: "Scrap Yard",
    desc: "Junk piles and crushed haulers under a rust-colored sky.",
    half: 24,
    spawns: [[-17, -17, Math.PI / 4], [17, 17, -3 * Math.PI / 4]],
    look: { sky: "#6b4a34", fog: "#8a6248", fogNear: 25, fogFar: 85, ambient: "#c99b78", sun: "#ffd1a0", sunIntensity: 2.6, accent: "#ff9f4a", exposure: 1.0 },
    obstacles: [
      box(-6, -8, 5, 2.4, 2.2, "wreck"), box(7, 7, 5, 2.4, 2.2, "wreck"),
      cyl(-12, 4, 2.2, 2.0, "junkpile"), cyl(12, -5, 2.2, 2.0, "junkpile"),
      cyl(0, 0, 2.6, 2.4, "junkpile"),
      box(-16, 12, 2, 6, 1.4, "barrier"), box(16, -12, 2, 6, 1.4, "barrier"),
      box(6, -15, 3, 3, 3.0, "crusher"), box(-6, 15, 3, 3, 3.0, "crusher"),
      cyl(-4, 5, 0.9, 1.1, "tire"), cyl(4, -5, 0.9, 1.1, "tire"),
    ],
  },
  {
    id: "desert",
    name: "Desert Outpost",
    desc: "A sun-baked relay station on the dune flats.",
    half: 24,
    spawns: [[-18, 0, Math.PI / 2], [18, 0, -Math.PI / 2]],
    look: { sky: "#e7b97a", fog: "#e9c38f", fogNear: 35, fogFar: 110, ambient: "#ffd9a8", sun: "#fff0d0", sunIntensity: 3.2, accent: "#ffcf5a", exposure: 1.0 },
    obstacles: [
      cyl(-8, -8, 1.8, 2.6, "rock"), cyl(8, 8, 1.8, 2.6, "rock"),
      box(0, 0, 4, 4, 3.2, "bunker"),
      box(-9, 9, 6, 1.2, 1.1, "sandbag"), box(9, -9, 6, 1.2, 1.1, "sandbag"),
      cyl(-15, -15, 1.1, 5.5, "tower"), cyl(15, 15, 1.1, 5.5, "tower"),
      box(0, -14, 2.4, 2.4, 1.8, "container"), box(0, 14, 2.4, 2.4, 1.8, "container"),
      cyl(13, -6, 1.3, 1.8, "rock"), cyl(-13, 6, 1.3, 1.8, "rock"),
    ],
  },
  {
    id: "frozen",
    name: "Frozen Research Station",
    desc: "Iced-over labs and frozen machinery at the edge of the world.",
    half: 22,
    spawns: [[0, -16, 0], [0, 16, Math.PI]],
    look: { sky: "#b9d6ea", fog: "#d4e6f2", fogNear: 20, fogFar: 75, ambient: "#cfe6ff", sun: "#ffffff", sunIntensity: 2.4, accent: "#7ad7ff", exposure: 1.0, snow: true },
    obstacles: [
      box(-10, -4, 4, 4, 2.8, "lab"), box(10, 4, 4, 4, 2.8, "lab"),
      cyl(-4, 6, 1.6, 3.6, "crystal"), cyl(4, -6, 1.6, 3.6, "crystal"),
      box(0, 0, 7, 1.2, 1.1, "snowbank"),
      cyl(-14, 13, 1.5, 2.2, "frozenmachine"), cyl(14, -13, 1.5, 2.2, "frozenmachine"),
      box(14, 10, 2, 5, 1.2, "snowbank"), box(-14, -10, 2, 5, 1.2, "snowbank"),
      cyl(0, -11, 0.9, 2.8, "crystal"), cyl(0, 11, 0.9, 2.8, "crystal"),
    ],
  },
  {
    id: "volcanic",
    name: "Volcanic Foundry",
    desc: "A smelting yard over open channels of molten metal.",
    half: 23,
    spawns: [[-16, -16, Math.PI / 4], [16, 16, -3 * Math.PI / 4]],
    look: { sky: "#1a0c0a", fog: "#2a120c", fogNear: 22, fogFar: 80, ambient: "#ff8a5c", sun: "#ffb27a", sunIntensity: 1.6, accent: "#ff5a1a", exposure: 1.15, lava: true },
    obstacles: [
      cyl(0, 0, 2.4, 4.5, "crucible"),
      box(-8, 8, 5, 1.6, 1.3, "slagwall"), box(8, -8, 5, 1.6, 1.3, "slagwall"),
      box(-12, -6, 3, 3, 3.4, "furnace"), box(12, 6, 3, 3, 3.4, "furnace"),
      cyl(-6, -14, 1.2, 2.4, "basalt"), cyl(6, 14, 1.2, 2.4, "basalt"),
      cyl(15, -14, 1.5, 2.0, "basalt"), cyl(-15, 14, 1.5, 2.0, "basalt"),
      box(0, -9, 2, 2, 1.5, "ingots"), box(0, 9, 2, 2, 1.5, "ingots"),
    ],
  },
  {
    id: "orbital",
    name: "Orbital Platform",
    desc: "A hangar deck open to space above a glowing planet.",
    half: 21,
    spawns: [[0, -15, 0], [0, 15, Math.PI]],
    look: { sky: "#03040a", fog: "#060914", fogNear: 40, fogFar: 140, ambient: "#7f8cff", sun: "#dfe6ff", sunIntensity: 2.4, accent: "#5cf2ff", exposure: 0.9, glow: 1.1, space: true },
    obstacles: [
      box(-7, 0, 2, 6, 2.4, "bulkhead"), box(7, 0, 2, 6, 2.4, "bulkhead"),
      cyl(0, -7, 1.3, 3.0, "reactor"), cyl(0, 7, 1.3, 3.0, "reactor"),
      box(-13, -11, 3, 3, 1.4, "cargo"), box(13, 11, 3, 3, 1.4, "cargo"),
      box(13, -11, 3, 1.2, 1.2, "railing"), box(-13, 11, 3, 1.2, 1.2, "railing"),
      cyl(-14, 2, 1.0, 4.2, "pylon"), cyl(14, -2, 1.0, 4.2, "pylon"),
    ],
  },
];

const ARENA_BY_ID = Object.fromEntries(ARENAS.map((a) => [a.id, a]));

const BLOCK_HEIGHT = 1.2;
const DROID_RADIUS = 0.6;

// ===== src/rules/rng.js =====
/* Deterministic hashing and random numbers. Shared by the browser and the server so a
 * shot's spread is the same on both. */

function hash32(...parts) {
  let h = 0x811c9dc5;
  for (const p of parts) {
    const s = String(p);
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 0x01000193);
    }
    h ^= 0x2f;
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** A float in [0, 1) from any key parts. */
function rand01(...parts) {
  let x = hash32(...parts);
  x ^= x >>> 16;
  x = Math.imul(x, 0x7feb352d);
  x ^= x >>> 15;
  x = Math.imul(x, 0x846ca68b);
  x ^= x >>> 16;
  return (x >>> 0) / 4294967296;
}

/** Small seeded PRNG for AI, brackets and other non-networked randomness. */
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ===== src/rules/geometry.js =====
/* 2D ground-plane collision helpers shared by the browser and the server.
 * Obstacles come from src/data/arenas.js: boxes (axis aligned) and cylinders. */

/** Pushes a circle out of every obstacle and keeps it inside the arena. */
function resolveCircle(arena, x, z, r) {
  for (let pass = 0; pass < 2; pass++) {
    for (const o of arena.obstacles) {
      if (o.t === "box") {
        const hx = o.w / 2, hz = o.d / 2;
        const cx = Math.max(o.x - hx, Math.min(x, o.x + hx));
        const cz = Math.max(o.z - hz, Math.min(z, o.z + hz));
        let dx = x - cx, dz = z - cz;
        const d2 = dx * dx + dz * dz;
        if (d2 < r * r) {
          if (d2 > 1e-9) {
            const d = Math.sqrt(d2);
            x = cx + (dx / d) * r;
            z = cz + (dz / d) * r;
          } else {
            // centre inside the box: push out along the shallowest axis
            const px = hx + r - Math.abs(x - o.x), pz = hz + r - Math.abs(z - o.z);
            if (px < pz) x += Math.sign(x - o.x || 1) * px;
            else z += Math.sign(z - o.z || 1) * pz;
          }
        }
      } else {
        const dx = x - o.x, dz = z - o.z;
        const rr = o.r + r;
        const d2 = dx * dx + dz * dz;
        if (d2 < rr * rr) {
          const d = Math.sqrt(d2) || 1e-6;
          x = o.x + (dx / d) * rr;
          z = o.z + (dz / d) * rr;
        }
      }
    }
  }
  const lim = arena.half - r;
  x = Math.max(-lim, Math.min(lim, x));
  z = Math.max(-lim, Math.min(lim, z));
  return [x, z];
}

/** True if a circle overlaps any obstacle (with tolerance) or leaves the arena. */
function circleBlocked(arena, x, z, r, tol = 0.05) {
  const lim = arena.half - r + tol;
  if (Math.abs(x) > lim || Math.abs(z) > lim) return true;
  const rr = r - tol;
  for (const o of arena.obstacles) {
    if (o.t === "box") {
      const cx = Math.max(o.x - o.w / 2, Math.min(x, o.x + o.w / 2));
      const cz = Math.max(o.z - o.d / 2, Math.min(z, o.z + o.d / 2));
      if ((x - cx) ** 2 + (z - cz) ** 2 < rr * rr) return true;
    } else if ((x - o.x) ** 2 + (z - o.z) ** 2 < (o.r + rr) ** 2) return true;
  }
  return false;
}

/** First t in [0,1] where segment p0->p1 enters a circle, or null. */
function segmentCircle(x0, z0, x1, z1, cx, cz, r) {
  const dx = x1 - x0, dz = z1 - z0;
  const fx = x0 - cx, fz = z0 - cz;
  const a = dx * dx + dz * dz;
  const c = fx * fx + fz * fz - r * r;
  if (c <= 0) return 0;
  if (a < 1e-12) return null;
  const b = 2 * (fx * dx + fz * dz);
  const disc = b * b - 4 * a * c;
  if (disc < 0) return null;
  const t = (-b - Math.sqrt(disc)) / (2 * a);
  return t >= 0 && t <= 1 ? t : null;
}

function segmentBox(x0, z0, x1, z1, o) {
  let tmin = 0, tmax = 1;
  const dx = x1 - x0, dz = z1 - z0;
  const lo = [o.x - o.w / 2, o.z - o.d / 2], hi = [o.x + o.w / 2, o.z + o.d / 2];
  const p = [x0, z0], d = [dx, dz];
  for (let k = 0; k < 2; k++) {
    if (Math.abs(d[k]) < 1e-12) {
      if (p[k] < lo[k] || p[k] > hi[k]) return null;
    } else {
      let t1 = (lo[k] - p[k]) / d[k], t2 = (hi[k] - p[k]) / d[k];
      if (t1 > t2) [t1, t2] = [t2, t1];
      tmin = Math.max(tmin, t1);
      tmax = Math.min(tmax, t2);
      if (tmin > tmax) return null;
    }
  }
  return tmin;
}

/** First t where segment hits projectile-blocking cover (or the arena edge), or null. */
function segmentBlocked(arena, x0, z0, x1, z1) {
  let best = null;
  for (const o of arena.obstacles) {
    if (o.h < BLOCK_HEIGHT) continue;
    const t = o.t === "box" ? segmentBox(x0, z0, x1, z1, o) : segmentCircle(x0, z0, x1, z1, o.x, o.z, o.r);
    if (t !== null && (best === null || t < best)) best = t;
  }
  const lim = arena.half + 0.5;
  if (Math.abs(x1) > lim || Math.abs(z1) > lim) {
    // clip to the boundary square
    let tb = 1;
    const dx = x1 - x0, dz = z1 - z0;
    if (Math.abs(x1) > lim && dx !== 0) tb = Math.min(tb, ((Math.sign(dx) * lim) - x0) / dx);
    if (Math.abs(z1) > lim && dz !== 0) tb = Math.min(tb, ((Math.sign(dz) * lim) - z0) / dz);
    tb = Math.max(0, tb);
    if (best === null || tb < best) best = tb;
  }
  return best;
}

/** Line of sight between two points (cover taller than BLOCK_HEIGHT blocks it). */
function hasLineOfSight(arena, x0, z0, x1, z1) {
  const t = segmentBlocked(arena, x0, z0, x1, z1);
  return t === null || t >= 0.999;
}

function angleDiff(a, b) {
  let d = (a - b) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

// ===== src/rules/stats.js =====
/* Droid statistics and build validation. Shared by the browser and the server. */

const LIMITS = {
  health: [150, 2000], armor: [0, 150], speed: [2.5, 10], accel: [4, 32], maneuver: [60, 380],
  damage: [50, 220], reload: [40, 260], fireRate: [40, 240], accuracy: [0, 100], energy: [40, 400], special: [40, 300],
};

const WEIGHT_SPEED = 0.06;
const WEIGHT_ACCEL = 0.15;
const ENERGY_REGEN = 12;
const BOOST_MULT = 1.55;
const BOOST_DRAIN = 26;

function addMods(s, extra, mods, times = 1) {
  for (const [k, v] of Object.entries(mods || {})) {
    if (k in s) s[k] += v * times;
    else extra[k] = (extra[k] || 0) + v * times;
  }
}

/**
 * Full combat statistics for a build.
 * upgrades: { up_armor: level, ... }
 * Returns the 11 display stats plus combat extras (regen, boost, shield, special id, weight).
 */
function computeStats(build, upgrades = {}) {
  const s = { ...BASE_STATS };
  const extra = {};
  const parts = [build.body, build.dome, build.mobility, build.armor,
    ...Object.values(build.accessories || {})];
  for (const id of parts) {
    const it = ITEMS[id];
    if (it) addMods(s, extra, it.mods);
  }
  for (const [id, lv] of Object.entries(upgrades || {})) {
    const up = ITEMS[id];
    if (up && up.type === "upgrade" && lv > 0) addMods(s, extra, up.per, Math.min(lv, up.costs.length));
  }
  let weight = 0;
  for (const wid of build.weapons || []) {
    const w = ITEMS[wid];
    if (w && w.type === "weapon") weight += w.weight;
  }
  s.speed -= weight * WEIGHT_SPEED;
  s.accel -= weight * WEIGHT_ACCEL;
  for (const k of STAT_KEYS) s[k] = Math.max(LIMITS[k][0], Math.min(LIMITS[k][1], s[k]));
  const body = ITEMS[build.body];
  return {
    ...s,
    regen: ENERGY_REGEN * (1 + (extra.regen || 0) / 100),
    boost: BOOST_MULT * (1 + (extra.boost || 0) / 100),
    shield: extra.shield || 0,
    lockOn: 1 + ((upgrades && upgrades.up_sensors) || 0) * 0.1,
    specialId: (body && body.special) || "shieldPulse",
    weight,
  };
}

/** A 0-100 "power rating" used for matchmaking previews and AI tiers. */
function powerRating(stats) {
  const r = stats.health / 14 + stats.armor * 0.5 + stats.speed * 4 + stats.damage * 0.25 +
    stats.fireRate * 0.12 + stats.reload * 0.08 + stats.accuracy * 0.2 + stats.energy * 0.06 + stats.special * 0.05;
  return Math.round(r);
}

const HEX = /^#[0-9a-f]{6}$/i;

/**
 * Checks a build against the catalog and (optionally) what the player owns.
 * Returns { ok, errors, build } with a cleaned copy of the build.
 */
function validateBuild(input, owned = null) {
  const errors = [];
  const base = defaultBuild();
  const b = {
    name: String((input && input.name) || base.name).replace(/[^\w \-.'!#]/g, "").trim().slice(0, 24) || base.name,
    body: input && input.body, dome: input && input.dome, mobility: input && input.mobility,
    armor: (input && input.armor) || null,
    accessories: { ...base.accessories },
    weapons: [null, null],
    paint: { colors: { ...base.paint.colors }, finish: base.paint.finish, pattern: base.paint.pattern },
  };
  const has = (id) => !owned || owned.has(id);
  const need = (id, type, label) => {
    const it = ITEMS[id];
    if (!it || it.type !== type) errors.push(`${label}: unknown part`);
    else if (!has(id)) errors.push(`${label}: not owned`);
  };
  need(b.body, "body", "Body");
  need(b.dome, "dome", "Dome");
  need(b.mobility, "mobility", "Mobility");
  if (b.armor) need(b.armor, "armor", "Armor");
  const acc = (input && input.accessories) || {};
  for (const slot of Object.keys(ACCESSORY_SLOTS)) {
    const id = acc[slot] || null;
    if (!id) continue;
    const it = ITEMS[id];
    if (!it || it.type !== "accessory" || it.slot !== slot) errors.push(`Accessory ${slot}: wrong part`);
    else if (!has(id)) errors.push(`Accessory ${slot}: not owned`);
    else b.accessories[slot] = id;
  }
  const ws = (input && Array.isArray(input.weapons) ? input.weapons : []).slice(0, 2);
  ws.forEach((id, i) => {
    if (!id) return;
    const it = ITEMS[id];
    if (!it || it.type !== "weapon") errors.push(`Weapon ${i + 1}: unknown`);
    else if (!has(id)) errors.push(`Weapon ${i + 1}: not owned`);
    else b.weapons[i] = id;
  });
  if (!b.weapons[0] && !b.weapons[1]) errors.push("Equip at least one weapon");
  const p = (input && input.paint) || {};
  for (const [ch] of COLOR_CHANNELS) {
    const c = p.colors && p.colors[ch];
    if (c && HEX.test(c)) b.paint.colors[ch] = c.toLowerCase();
  }
  if (p.finish) {
    if (ITEMS[p.finish] && ITEMS[p.finish].type === "finish" && has(p.finish)) b.paint.finish = p.finish;
    else errors.push("Paint finish not owned");
  }
  if (p.pattern) {
    if (ITEMS[p.pattern] && ITEMS[p.pattern].type === "pattern" && has(p.pattern)) b.paint.pattern = p.pattern;
    else errors.push("Paint pattern not owned");
  }
  return { ok: errors.length === 0, errors, build: b };
}

function canSaveAnotherBuild(count) {
  return count < MAX_SAVED_BUILDS;
}

// ===== src/rules/sim.js =====
/*
 * Droid Factory combat simulation, shared by the browser and the multiplayer server.
 *
 * The whole match lives in one JSON-friendly state object, so the server can save it
 * between requests. Time is match milliseconds. The simulation steps at a fixed 30 Hz,
 * so it gives the same result whatever the frame rate.
 *
 * Who drives it:
 *   single player   the browser calls trigger()/special()/reload() and advance() every
 *                   frame, with poses from its own movement code (it is the authority).
 *   multiplayer     the Edge Function is the authority. It feeds validated movement
 *                   samples (poseAt) and the shots players report, and the browsers only
 *                   show the results it sends back.
 *
 * Ground plane: x, z in metres. yaw 0 faces +z; forward = (sin yaw, cos yaw).
 * Weapon slot 0 is mounted on the droid's right (-x local), slot 1 on its left.
 */

const STEP_MS = 1000 / 30;
const MATCH_MS = 180000;
const MUZZLE_SIDE = 0.62;
const MUZZLE_FWD = 0.45;
const BURST_GAP = 75;
const MAX_PROJECTILES = 160;
const MINE_LIFE = 25000;

function weaponDef(id) {
  const w = ITEMS[id];
  return w && w.type === "weapon" ? w : null;
}

/** Effective numbers for a weapon on a droid at time t. */
function weaponRuntime(def, st, f = null, t = 0) {
  const over = f && f.over > t;
  const rate = def.rate * (st.fireRate / 100) * (over ? 1.3 : 1);
  const dmgMult = (st.damage / 100) * (over ? 1.4 : 1);
  return {
    interval: 1000 / rate,
    reloadMs: (def.reload * 1000 * 100) / st.reload,
    spread: ((def.spread * Math.PI) / 180) * Math.max(0.45, Math.min(1.6, 1.6 - st.accuracy / 100)),
    dmg: def.damage * dmgMult,
    splashDmg: def.splashDamage * dmgMult,
    radius: def.kind === "wave" ? 1.0 : def.splash > 0 ? 0.22 : 0.12,
  };
}

function forward(yaw) {
  return [Math.sin(yaw), Math.cos(yaw)];
}

/** Muzzle position on the ground plane for a pose and weapon slot. */
function muzzleOrigin(x, z, yaw, slot) {
  const [fx, fz] = forward(yaw);
  const rx = -Math.cos(yaw), rz = Math.sin(yaw); // droid's right
  const side = slot === 0 ? MUZZLE_SIDE : -MUZZLE_SIDE;
  return [x + fx * MUZZLE_FWD + rx * side, z + fz * MUZZLE_FWD + rz * side];
}

function newFighter(spec, spawn) {
  const st = spec.stats;
  return {
    id: spec.id,
    name: spec.name || "Droid",
    st,
    w: (spec.weapons || [null, null]).map((id) => {
      const d = weaponDef(id);
      return d ? { id, ammo: d.mag, reloadAt: 0, next: 0 } : null;
    }),
    hp: st.health, mhp: st.health,
    sh: st.shield || 0, msh: st.shield || 0, shT: 0,
    en: st.energy, men: st.energy,
    x: spawn[0], z: spawn[1], yaw: spawn[2],
    boost: false,
    burn: { until: 0, dps: 0 }, slow: { until: 0, pct: 0 }, stun: 0, emp: 0, regenBlock: 0,
    pulse: { until: 0, hp: 0 }, bulwark: 0, over: 0, after: 0, invuln: 0, repair: { until: 0, rate: 0 }, fort: 0,
    spReady: 0, alive: true,
    dmgDealt: 0, hits: 0, shots: 0,
  };
}

class MatchSim {
  /** opts: { seed, arenaId, fighters: [{ id, name, stats, weapons }, ...] } */
  static create(opts) {
    const arena = ARENA_BY_ID[opts.arenaId];
    const state = {
      v: 1, seed: String(opts.seed), arenaId: opts.arenaId, t: 0, over: false, winner: null, reason: "",
      nextId: 1, evSeq: 0,
      f: opts.fighters.map((spec, i) => newFighter(spec, arena.spawns[i % arena.spawns.length])),
      p: [], m: [], ev: [],
      duration: opts.duration || MATCH_MS,
    };
    return new MatchSim(state);
  }

  constructor(state) {
    this.s = state;
    this.arena = ARENA_BY_ID[state.arenaId];
  }

  // ------------------------------------------------------------------ events
  emit(e) {
    e.seq = ++this.s.evSeq;
    if (e.t === undefined) e.t = this.s.t;
    this.s.ev.push(e);
    if (this.s.ev.length > 400) this.s.ev.splice(0, this.s.ev.length - 400);
  }

  /** Removes and returns all pending events (single player). */
  drain() {
    const out = this.s.ev;
    this.s.ev = [];
    return out;
  }

  eventsAfter(seq) {
    return this.s.ev.filter((e) => e.seq > seq);
  }

  // ------------------------------------------------------------------ queries
  enemyOf(i) {
    return i === 0 ? 1 : 0;
  }

  speedMult(i, t = this.s.t) {
    const f = this.s.f[i];
    if (!f.alive || f.stun > t) return 0;
    let m = 1;
    if (f.slow.until > t) m *= 1 - f.slow.pct;
    if (f.after > t) m *= 2;
    return m;
  }

  canBoost(i) {
    return this.s.f[i].en > 2;
  }

  setBoost(i, on) {
    this.s.f[i].boost = !!on && this.s.f[i].en > 2;
  }

  /** UI info for a weapon slot. */
  weaponStatus(i, slot, t = this.s.t) {
    const f = this.s.f[i];
    const ws = f.w[slot];
    if (!ws) return null;
    const def = weaponDef(ws.id);
    const rt = weaponRuntime(def, f.st, f, t);
    const reloading = ws.reloadAt > t;
    return {
      id: ws.id, name: def.name, mag: def.mag,
      ammo: ws.reloadAt && t >= ws.reloadAt ? def.mag : ws.ammo,
      reloading, reloadFrac: reloading ? 1 - (ws.reloadAt - t) / rt.reloadMs : 1,
      ready: !reloading && t >= ws.next && f.en >= def.energy && f.emp <= t,
      cooldownFrac: Math.max(0, Math.min(1, 1 - (ws.next - t) / rt.interval)),
    };
  }

  // ------------------------------------------------------------------ actions
  /**
   * Fire a weapon. pose: { x, z } of the shooter at time t (validated by the caller).
   * aim: { yaw, dist }. key: a unique shot id (deterministic spread).
   * Returns { ok, reason }.
   */
  trigger(i, slot, t, pose, aim, key) {
    const s = this.s;
    const f = s.f[i];
    if (s.over || !f.alive) return { ok: false, reason: "over" };
    const ws = f.w[slot];
    if (!ws) return { ok: false, reason: "empty" };
    const def = weaponDef(ws.id);
    const rt = weaponRuntime(def, f.st, f, t);
    if (f.emp > t) return { ok: false, reason: "jammed" };
    if (ws.reloadAt) {
      if (t < ws.reloadAt) return { ok: false, reason: "reloading" };
      ws.ammo = def.mag;
      ws.reloadAt = 0;
    }
    if (ws.ammo <= 0) {
      this.reload(i, slot, t);
      return { ok: false, reason: "reloading" };
    }
    if (t < ws.next - 10) return { ok: false, reason: "cooldown" };
    if (f.en < def.energy) return { ok: false, reason: "energy" };
    ws.ammo -= 1;
    ws.next = Math.max(t, ws.next) + rt.interval;
    f.en -= def.energy;
    f.shots += 1;
    if (ws.ammo <= 0) {
      ws.reloadAt = t + rt.reloadMs;
      this.emit({ t, type: "reload", i, slot, until: ws.reloadAt });
    }
    const yaw = Number(aim.yaw) || 0;
    const range = def.range || 0;
    const aimDist = Math.max(3, Math.min(range > 3 ? range : 40, Number(aim.dist) || 20));
    const [ox, oz] = muzzleOrigin(pose.x, pose.z, yaw, slot);
    const [fx, fz] = forward(yaw);
    const ax = pose.x + fx * aimDist, az = pose.z + fz * aimDist;
    const baseH = Math.atan2(ax - ox, az - oz);
    const k = String(key);

    if (def.kind === "mine") {
      const [bx, bz] = forward(yaw + Math.PI);
      const mine = { id: s.nextId++, o: i, w: ws.id, x: pose.x + bx * 0.9, z: pose.z + bz * 0.9, arm: t + 900, exp: t + MINE_LIFE };
      const mine3 = s.m.filter((m) => m.o === i);
      if (mine3.length >= 3) s.m.splice(s.m.indexOf(mine3[0]), 1);
      s.m.push(mine);
      this.emit({ t, type: "mine", i, slot, id: mine.id, x: mine.x, z: mine.z, w: ws.id });
      return { ok: true };
    }

    const bursts = def.burst || 1;
    const pellets = def.pellets || 1;
    for (let b = 0; b < bursts; b++) {
      for (let p = 0; p < pellets; p++) {
        const r = rand01(s.seed, i, k, b, p) - 0.5;
        const spread = def.kind === "arc" || def.kind === "cone" ? 0 : r * 2 * rt.spread;
        const h = baseH + spread;
        const proj = {
          id: s.nextId++, o: i, slot, w: ws.id, k: def.kind, x: ox, z: oz, h, sp: def.speed, d: 0,
          rg: range, s: t + b * BURST_GAP, dmg: rt.dmg, sd: rt.splashDmg, sr: def.splash || 0, r: rt.radius,
          hits: [], turn: def.turn || 0,
        };
        if (def.kind === "lob") {
          const r2 = rand01(s.seed, i, k, b, p, "d") - 0.5;
          const dist = Math.max(def.minRange || 3, Math.min(range, Math.hypot(ax - ox, az - oz) * (1 + r2 * 0.08)));
          proj.lx = ox + Math.sin(h) * dist;
          proj.lz = oz + Math.cos(h) * dist;
          proj.lt = proj.s + (dist / def.speed) * 1000;
        }
        s.p.push(proj);
        if (s.p.length > MAX_PROJECTILES) s.p.shift();
        this.emit({
          t: proj.s, type: "shot", i, slot, id: proj.id, w: ws.id, k: def.kind, x: ox, z: oz, h,
          sp: def.speed, rg: range, lx: proj.lx, lz: proj.lz, lt: proj.lt, b,
        });
      }
    }
    return { ok: true };
  }

  reload(i, slot, t) {
    const f = this.s.f[i];
    const ws = f.w[slot];
    if (!ws || !f.alive) return false;
    const def = weaponDef(ws.id);
    if (ws.reloadAt && t < ws.reloadAt) return false;
    if (ws.reloadAt && t >= ws.reloadAt) { ws.ammo = def.mag; ws.reloadAt = 0; }
    if (ws.ammo >= def.mag) return false;
    ws.reloadAt = t + weaponRuntime(def, f.st, f, t).reloadMs;
    this.emit({ t, type: "reload", i, slot, until: ws.reloadAt });
    return true;
  }

  special(i, t) {
    const s = this.s;
    const f = s.f[i];
    if (s.over || !f.alive) return { ok: false, reason: "over" };
    const id = f.st.specialId;
    const sp = SPECIALS[id];
    if (!sp) return { ok: false, reason: "none" };
    if (t < f.spReady) return { ok: false, reason: "cooldown" };
    if (f.en < sp.cost) return { ok: false, reason: "energy" };
    f.en -= sp.cost;
    f.spReady = t + sp.cooldown * 1000;
    const power = f.st.special / 100;
    switch (id) {
      case "shieldPulse": f.pulse = { until: t + 3000, hp: 130 * power }; break;
      case "phaseDash": f.invuln = t + 450; break;
      case "bulwark": f.bulwark = t + 3000; break;
      case "groundSlam": this.explode(f.x, f.z, 5.5, 70 * power, i, { knock: 12 }, t, "slam"); break;
      case "overcharge": f.over = t + 5000; break;
      case "afterburner": f.after = t + 4000; break;
      case "repairNanites": f.repair = { until: t + 4000, rate: (f.mhp * 0.25 * power) / 4 }; break;
      case "fortress": f.pulse = { until: t + 4000, hp: 100 * power }; f.fort = t + 4000; break;
      default: break;
    }
    this.emit({ t, type: "special", i, id, until: t + (id === "overcharge" ? 5000 : id === "afterburner" || id === "fortress" || id === "repairNanites" ? 4000 : 3000) });
    return { ok: true };
  }

  // ------------------------------------------------------------------ damage
  damage(j, raw, type, att, t, shieldBonus = 1) {
    const f = this.s.f[j];
    if (!f.alive || f.invuln > t || raw <= 0) return 0;
    let d = raw * (100 / (100 + f.st.armor * (type === "electric" ? 0.6 : 1)));
    if (f.bulwark > t) d *= 0.3;
    if (f.fort > t) d *= 0.65;
    const total = d;
    if (f.pulse.until > t && f.pulse.hp > 0) {
      const take = Math.min(f.pulse.hp, d * shieldBonus);
      f.pulse.hp -= take;
      d -= take / shieldBonus;
    }
    if (d > 0 && f.sh > 0) {
      const take = Math.min(f.sh, d * shieldBonus);
      f.sh -= take;
      d -= take / shieldBonus;
    }
    f.hp -= d;
    f.shT = t;
    if (att !== null && att !== undefined && att !== j) {
      this.s.f[att].dmgDealt += total;
      this.s.f[att].hits += 1;
    }
    if (f.hp <= 0) {
      f.hp = 0;
      f.alive = false;
      this.emit({ t, type: "ko", i: j, by: att });
    }
    return total;
  }

  applyEffects(j, eff, t, fromX, fromZ, att) {
    const f = this.s.f[j];
    if (!eff || !f.alive) return;
    if (eff.burn) f.burn = { until: t + eff.burn.dur * 1000, dps: eff.burn.dps };
    if (eff.slow) f.slow = { until: t + eff.slow.dur * 1000, pct: Math.max(f.slow.until > t ? f.slow.pct : 0, eff.slow.pct) };
    if (eff.stun) f.stun = Math.max(f.stun, t + eff.stun.dur * 1000);
    if (eff.emp) { f.emp = Math.max(f.emp, t + eff.emp.dur * 1000); f.regenBlock = Math.max(f.regenBlock, t + eff.emp.dur * 2000); }
    if (eff.drain) f.en = Math.max(0, f.en - eff.drain.energy);
    if (eff.knock) {
      let dx = f.x - fromX, dz = f.z - fromZ;
      const L = Math.hypot(dx, dz) || 1;
      this.emit({ t, type: "knock", i: j, vx: (dx / L) * eff.knock, vz: (dz / L) * eff.knock });
    }
    if (eff.burn || eff.slow || eff.stun || eff.emp) this.emit({ t, type: "status", i: j, by: att, burn: !!eff.burn, slow: !!eff.slow, stun: !!eff.stun, emp: !!eff.emp });
  }

  hit(j, dmg, def, att, t, fromX, fromZ, x, z) {
    const eff = def.effects || {};
    const done = this.damage(j, dmg, def.type, att, t, eff.shieldBonus || 1);
    if (done > 0 || this.s.f[j].invuln <= t) {
      this.applyEffects(j, eff, t, fromX, fromZ, att);
      this.emit({ t, type: "hit", i: j, by: att, dmg: Math.round(done), x, z, w: def.id });
    }
  }

  explode(x, z, radius, dmg, att, eff, t, w) {
    const def = weaponDef(w);
    this.emit({ t, type: "explode", x, z, r: radius, w, by: att });
    this.s.f.forEach((f, j) => {
      if (j === att || !f.alive) return;
      const d = Math.max(0, Math.hypot(f.x - x, f.z - z) - DROID_RADIUS * 0.5);
      if (d > radius) return;
      const fall = 1 - 0.6 * (d / radius);
      const e = def ? def.effects : eff;
      const done = this.damage(j, dmg * fall, def ? def.type : "explosive", att, t, (e && e.shieldBonus) || 1);
      this.applyEffects(j, e, t, x, z, att);
      this.emit({ t, type: "hit", i: j, by: att, dmg: Math.round(done), x: f.x, z: f.z, w: w || "slam", splash: true });
    });
  }

  // ------------------------------------------------------------------ stepping
  /** Steps the simulation up to time toT. poseAt(i, t) -> { x, z, yaw }. */
  advance(toT, poseAt) {
    let n = 0;
    while (!this.s.over && this.s.t + STEP_MS <= toT + 0.001 && n < 600) {
      this.step(poseAt);
      n++;
    }
  }

  step(poseAt) {
    const s = this.s;
    const t0 = s.t, t1 = t0 + STEP_MS, dt = STEP_MS / 1000;
    s.f.forEach((f, i) => {
      if (!f.alive) return;
      const p = poseAt(i, t1);
      if (p) { f.x = p.x; f.z = p.z; f.yaw = p.yaw; }
    });
    s.f.forEach((f, i) => {
      if (!f.alive) return;
      // energy
      if (f.boost && f.en > 0) {
        f.en = Math.max(0, f.en - BOOST_DRAIN * dt);
        if (f.en <= 0) f.boost = false;
      } else if (t1 >= f.regenBlock) {
        f.en = Math.min(f.men, f.en + f.st.regen * dt);
      }
      // reloads
      f.w.forEach((ws, slot) => {
        if (ws && ws.reloadAt && t1 >= ws.reloadAt) {
          ws.ammo = weaponDef(ws.id).mag;
          ws.reloadAt = 0;
          this.emit({ t: t1, type: "reloaded", i, slot });
        }
      });
      if (f.burn.until > t0) this.damage(i, f.burn.dps * dt * 1.6, "fire", null, t1);
      if (f.repair.until > t0) f.hp = Math.min(f.mhp, f.hp + f.repair.rate * dt);
      if (f.msh > 0 && t1 - f.shT > 3000) f.sh = Math.min(f.msh, f.sh + 12 * dt);
      if (f.pulse.until <= t1) f.pulse.hp = 0;
    });

    const keep = [];
    for (const p of s.p) {
      if (p.s > t1) { keep.push(p); continue; }
      if (s.over) break;
      const def = weaponDef(p.w);
      const alive = this.resolveProjectile(p, def, t0, t1, poseAt);
      if (alive) keep.push(p);
    }
    s.p = keep;

    // mines
    s.m = s.m.filter((m) => {
      if (t1 > m.exp) return false;
      if (t1 < m.arm) return true;
      const def = weaponDef(m.w);
      const j = this.enemyOf(m.o);
      const e = s.f[j];
      if (e && e.alive && Math.hypot(e.x - m.x, e.z - m.z) <= def.range + DROID_RADIUS) {
        const rt = weaponRuntime(def, s.f[m.o].st, s.f[m.o], t1);
        this.hit(j, rt.dmg, def, m.o, t1, m.x, m.z, e.x, e.z);
        this.explode(m.x, m.z, def.splash, rt.splashDmg, m.o, def.effects, t1, m.w);
        this.emit({ t: t1, type: "mineGone", id: m.id });
        return false;
      }
      return true;
    });

    s.t = t1;
    this.checkEnd();
  }

  resolveProjectile(p, def, t0, t1, poseAt) {
    const s = this.s;
    const j = this.enemyOf(p.o);
    const e = s.f[j];
    const k = p.k;
    // ---- instant kinds resolve at their spawn time
    if (k === "beam" || k === "rail" || k === "arc" || k === "cone" || k === "nova") {
      const tp = Math.max(t0, p.s);
      const ep = e.alive ? (poseAt(j, tp) || e) : null;
      const shooter = s.f[p.o];
      if (k === "nova") {
        this.explode(shooter.x, shooter.z, def.splash, p.sd, p.o, def.effects, tp, p.w);
        return false;
      }
      if (k === "arc" || k === "cone") {
        let hitIt = false;
        let x1 = p.x + Math.sin(p.h) * p.rg, z1 = p.z + Math.cos(p.h) * p.rg;
        if (ep) {
          const dist = Math.hypot(ep.x - p.x, ep.z - p.z);
          const ang = Math.abs(angleDiff(Math.atan2(ep.x - p.x, ep.z - p.z), p.h));
          const cone = ((k === "arc" ? def.spread : def.spread / 2) * Math.PI) / 180;
          if (dist <= p.rg + DROID_RADIUS && ang <= cone && hasLineOfSight(this.arena, p.x, p.z, ep.x, ep.z)) {
            hitIt = true;
            x1 = ep.x; z1 = ep.z;
            this.hit(j, p.dmg, def, p.o, tp, p.x, p.z, ep.x, ep.z);
          }
        }
        if (!hitIt) {
          const tb = segmentBlocked(this.arena, p.x, p.z, x1, z1);
          if (tb !== null) { x1 = p.x + (x1 - p.x) * tb; z1 = p.z + (z1 - p.z) * tb; }
        }
        this.emit({ t: tp, type: k, i: p.o, slot: p.slot, w: p.w, x0: p.x, z0: p.z, x1, z1, hit: hitIt });
        return false;
      }
      // beam / rail: ray
      let x1 = p.x + Math.sin(p.h) * p.rg, z1 = p.z + Math.cos(p.h) * p.rg;
      const tb = segmentBlocked(this.arena, p.x, p.z, x1, z1);
      if (tb !== null) { x1 = p.x + (x1 - p.x) * tb; z1 = p.z + (z1 - p.z) * tb; }
      let hitIt = false;
      if (ep) {
        const th = segmentCircle(p.x, p.z, x1, z1, ep.x, ep.z, DROID_RADIUS + 0.1);
        if (th !== null) {
          hitIt = true;
          if (!def.effects.pierce) { x1 = p.x + (x1 - p.x) * th; z1 = p.z + (z1 - p.z) * th; }
          this.hit(j, p.dmg, def, p.o, tp, p.x, p.z, ep.x, ep.z);
        }
      }
      this.emit({ t: tp, type: k, i: p.o, slot: p.slot, w: p.w, x0: p.x, z0: p.z, x1, z1, hit: hitIt });
      return false;
    }
    // ---- lobbed shells land on their target point
    if (k === "lob") {
      if (t1 < p.lt) return true;
      if (def.cluster) {
        for (let c = 0; c < def.cluster; c++) {
          const a = rand01(s.seed, p.id, "c", c) * Math.PI * 2;
          const r = 0.6 + rand01(s.seed, p.id, "r", c) * 2.2;
          this.explode(p.lx + Math.sin(a) * r, p.lz + Math.cos(a) * r, p.sr, p.sd, p.o, def.effects, p.lt, p.w);
        }
      } else {
        if (e.alive) {
          const ep = poseAt(j, p.lt) || e;
          if (Math.hypot(ep.x - p.lx, ep.z - p.lz) < DROID_RADIUS + 0.35) this.hit(j, p.dmg, def, p.o, p.lt, p.lx, p.lz, ep.x, ep.z);
        }
        this.explode(p.lx, p.lz, p.sr, p.sd, p.o, def.effects, p.lt, p.w);
      }
      this.emit({ t: p.lt, type: "land", id: p.id });
      return false;
    }
    // ---- flying projectiles (bolt / homing / wave)
    const from = Math.max(t0, p.s);
    const sdt = (t1 - from) / 1000;
    if (sdt <= 0) return true;
    if (k === "homing" && e.alive) {
      const want = Math.atan2(e.x - p.x, e.z - p.z);
      const lock = s.f[p.o].st.lockOn || 1;
      const maxTurn = ((p.turn * Math.PI) / 180) * sdt * lock;
      const d = angleDiff(want, p.h);
      p.h += Math.max(-maxTurn, Math.min(maxTurn, d));
    }
    const len = p.sp * sdt;
    const x1 = p.x + Math.sin(p.h) * len, z1 = p.z + Math.cos(p.h) * len;
    const tb = segmentBlocked(this.arena, p.x, p.z, x1, z1);
    let th = null;
    let ep = null;
    if (e.alive && !p.hits.includes(j)) {
      ep = poseAt(j, t1) || e;
      th = segmentCircle(p.x, p.z, x1, z1, ep.x, ep.z, DROID_RADIUS + p.r);
    }
    if (th !== null && (tb === null || th <= tb)) {
      const hx = p.x + (x1 - p.x) * th, hz = p.z + (z1 - p.z) * th;
      this.hit(j, p.dmg, def, p.o, t1, p.x, p.z, ep.x, ep.z);
      if (p.sr > 0) this.explode(hx, hz, p.sr, p.sd, p.o, def.effects, t1, p.w);
      if (def.effects.pierce) {
        p.hits.push(j);
      } else {
        this.emit({ t: t1, type: "impact", id: p.id, x: hx, z: hz, hit: true });
        return false;
      }
    }
    if (tb !== null) {
      const hx = p.x + (x1 - p.x) * tb, hz = p.z + (z1 - p.z) * tb;
      if (p.sr > 0) this.explode(hx, hz, p.sr, p.sd, p.o, def.effects, t1, p.w);
      this.emit({ t: t1, type: "impact", id: p.id, x: hx, z: hz, hit: false });
      return false;
    }
    p.x = x1; p.z = z1; p.d += len;
    if (p.d >= p.rg) {
      if (p.sr > 0) this.explode(p.x, p.z, p.sr, p.sd, p.o, def.effects, t1, p.w);
      this.emit({ t: t1, type: "impact", id: p.id, x: p.x, z: p.z, hit: false, fade: true });
      return false;
    }
    return true;
  }

  checkEnd() {
    const s = this.s;
    if (s.over) return;
    const alive = s.f.map((f) => f.alive);
    if (!alive[0] || !alive[1]) {
      s.over = true;
      s.winner = alive[0] ? 0 : alive[1] ? 1 : -1;
      s.reason = "ko";
    } else if (s.t >= s.duration) {
      s.over = true;
      const a = s.f[0].hp / s.f[0].mhp, b = s.f[1].hp / s.f[1].mhp;
      s.winner = Math.abs(a - b) < 0.005 ? -1 : a > b ? 0 : 1;
      s.reason = "time";
    }
    if (s.over) this.emit({ type: "end", winner: s.winner, reason: s.reason });
  }

  /** Ends the match early (forfeit / disconnect). */
  forfeit(loser, reason = "forfeit") {
    const s = this.s;
    if (s.over) return;
    s.over = true;
    s.winner = loser === 0 ? 1 : 0;
    s.reason = reason;
    this.emit({ type: "end", winner: s.winner, reason });
  }
}

// ===== supabase/functions/droid-factory/server.js =====
/*
 * Server-authoritative multiplayer combat for Droid Factory.
 *
 * Plain JavaScript with no Supabase or Deno specifics: it reaches the database through
 * a small data-access object (dal), so the same code runs
 *   - in the Supabase Edge Function (entry.js wires dal to supabase-js), and
 *   - in Node tests (tests/server.test.mjs wires dal to an in-memory fake).
 *
 * What the server decides (never the browser):
 *   - each droid's stats, from the server's catalog, the builds saved in the lobby
 *     (re-checked against the player's inventory) and the upgrades in their profile;
 *   - whether a movement sample is possible (top speed, walls), otherwise the droid is
 *     snapped back to its last valid position;
 *   - whether a shot can fire (ammo, cooldown, energy, jamming) and what it hits,
 *     by running the shared MatchSim (src/rules/sim.js) on its own saved state;
 *   - damage, health, KOs, the winner, and (in SQL) the credits each player receives.
 *
 * Browsers send only: timestamped poses [t, x, z, yaw, boost] and trigger pulls
 * { t, a: "fire" | "reload" | "special", slot, yaw, dist, key }.
 */

const SERVER_LIMITS = Object.freeze({
  SIM_LAG_MS: 80, // the simulation runs this far behind "now" so late inputs still count
  ACTION_PAST_MS: 1200, // oldest action accepted (lag compensation window)
  CLOCK_AHEAD_MS: 350, // a client clock may run this far ahead of the server's
  SAMPLE_MAX: 45,
  ACTION_MAX: 40,
  TRACK_KEEP_MS: 4000,
  SILENT_FORFEIT_MS: 15000, // counted from the later of the fight start and the player's last message
  SPEED_TOLERANCE: 1.25,
  SPEED_SLACK_M: 0.45,
  IMPULSE_ALLOW_M: 4.5, // extra distance allowed right after a knockback or dash
  WALL_TOLERANCE: 0.22,
  SAVE_RETRIES: 5,
  EVENTS_KEEP: 160,
  EVENTS_REPLY_MAX: 200,
});

class HttpError extends Error {
  constructor(status, code, message) {
    super(message || code);
    this.status = status;
    this.code = code;
  }
}

const ERR = {
  bad_request: [400, "Bad request."],
  not_signed_in: [401, "Sign in to play online."],
  not_in_match: [403, "You're not a player in that match."],
  not_found: [404, "That match doesn't exist any more."],
  not_ready: [409, "Both players need to be ready."],
  not_active: [409, "This match isn't in progress."],
  bad_build: [409, "A droid in this match uses parts its owner doesn't have. Re-save it in the workshop."],
  busy: [503, "The server is busy. Try again."],
};
function httpError(code, message) {
  const [status, text] = ERR[code] || [400, code];
  return new HttpError(status, code, message || text);
}

const num = (v) => (typeof v === "number" && Number.isFinite(v) ? v : null);

/** Fighter as sent to browsers: everything except the stat block (sent once, in sync). */
function publicFighter(f) {
  const { st, ...rest } = f;
  return rest;
}

/** Position of fighter i at match time t from its validated track (linear interpolation). */
function trackPose(track, f, t) {
  if (!track || !track.length) return { x: f.x, z: f.z, yaw: f.yaw };
  if (t <= track[0][0]) return { x: track[0][1], z: track[0][2], yaw: track[0][3] };
  const last = track[track.length - 1];
  if (t >= last[0]) return { x: last[1], z: last[2], yaw: last[3] };
  let i = track.length - 1;
  while (i > 0 && track[i - 1][0] > t) i--;
  const a = track[i - 1], b = track[i];
  const k = b[0] === a[0] ? 1 : (t - a[0]) / (b[0] - a[0]);
  let dy = b[3] - a[3];
  while (dy > Math.PI) dy -= Math.PI * 2;
  while (dy < -Math.PI) dy += Math.PI * 2;
  return { x: a[1] + (b[1] - a[1]) * k, z: a[2] + (b[2] - a[2]) * k, yaw: a[3] + dy * k };
}

/** True if a droid could not stand at (x, z), or would pass through cover moving there. */
function pathBlocked(arena, x0, z0, x1, z1) {
  const tol = SERVER_LIMITS.WALL_TOLERANCE;
  const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 0.3));
  for (let k = 1; k <= n; k++) {
    const x = x0 + ((x1 - x0) * k) / n, z = z0 + ((z1 - z0) * k) / n;
    if (circleBlocked(arena, x, z, DROID_RADIUS, tol)) return true;
  }
  return false;
}

/** Fastest this fighter could legitimately travel at time t, in metres per second. */
function maxSpeed(f, t) {
  const st = f.st;
  const after = f.after > t - 300 ? 2 : 1;
  return st.speed * (st.boost || 1.6) * after * SERVER_LIMITS.SPEED_TOLERANCE;
}

/** Recent knockbacks or dashes for fighter i give extra movement allowance. */
function impulseNear(sim, i, t0, t1) {
  return sim.s.ev.some((e) => e.i === i && e.t >= t0 - 700 && e.t <= t1 + 50 &&
    (e.type === "knock" || (e.type === "special" && e.id === "phaseDash")));
}

/**
 * dal: {
 *   getMatch(id), getInventory(uid) -> [itemId], getUpgrades(uid) -> { id: level },
 *   startMatch(id, state, arenaId, seed) -> row | null,
 *   getState(id) -> { state, version } | null,
 *   saveState(id, state, expectedVersion) -> boolean (false on a version conflict),
 *   completeMatch(id, winnerUid | null, reason) -> { [uid]: { result, reward } },
 *   getResults(id) -> { [uid]: { result, reward } },
 *   markForfeit?(id, uid)
 * }
 * clock(): wall time in ms. rng(): random number in [0, 1). broadcast(matchId, payload).
 */
function createDroidServer({ dal, clock = () => Date.now(), rng = Math.random, broadcast = async () => {} }) {
  const L = SERVER_LIMITS;

  async function loadForPlayer(uid, matchId) {
    if (!uid) throw httpError("not_signed_in");
    if (typeof matchId !== "string" || !/^[0-9a-f-]{36}$/i.test(matchId)) throw httpError("bad_request");
    const row = await dal.getMatch(matchId);
    if (!row) throw httpError("not_found");
    const me = row.host_id === uid ? 0 : row.guest_id === uid ? 1 : -1;
    if (me < 0) throw httpError("not_in_match");
    return { row, me };
  }

  const matchNow = (row) => clock() - Date.parse(row.fight_at);
  const uidOf = (row, i) => (i === 0 ? row.host_id : row.guest_id);

  // ---------------------------------------------------------------- start
  async function fighterSpec(row, i) {
    const uid = uidOf(row, i);
    const build = i === 0 ? row.host_build : row.guest_build;
    const owned = new Set(await dal.getInventory(uid));
    const v = validateBuild(build, owned);
    if (!v.ok) throw httpError("bad_build");
    const upgrades = (await dal.getUpgrades(uid)) || {};
    return {
      id: uid,
      name: String((i === 0 ? row.host_name : row.guest_name) || (i === 0 ? "Host" : "Challenger")).slice(0, 18),
      stats: computeStats(v.build, upgrades),
      weapons: v.build.weapons,
    };
  }

  async function start(uid, body) {
    const { row } = await loadForPlayer(uid, body.match);
    if (row.status === "active" || row.status === "finished") return { status: row.status };
    if (row.status !== "waiting" || !row.guest_id || !row.host_ready || !row.guest_ready) throw httpError("not_ready");
    const fighters = [await fighterSpec(row, 0), await fighterSpec(row, 1)];
    const arenaId = ARENA_BY_ID[row.arena_id] ? row.arena_id : ARENAS[Math.floor(rng() * ARENAS.length)].id;
    const seed = Math.floor(rng() * 2147483647);
    const sim = MatchSim.create({ seed, arenaId, fighters });
    const state = {
      sim: sim.s,
      tracks: sim.s.f.map((f) => [[-6000, f.x, f.z, f.yaw, 0]]),
      seen: [clock(), clock()],
      keys: [0, 0],
      summary: null,
    };
    const started = await dal.startMatch(row.id, state, arenaId, seed);
    return { status: started ? "active" : (await dal.getMatch(row.id)).status };
  }

  // ---------------------------------------------------------------- sync
  async function sync(uid, body) {
    const { row } = await loadForPlayer(uid, body.match);
    if (row.status !== "active" && row.status !== "finished") throw httpError("not_active");
    const saved = await dal.getState(row.id);
    if (!saved) throw httpError("not_active");
    const s = saved.state.sim;
    return {
      now: matchNow(row),
      arenaId: s.arenaId,
      seed: s.seed,
      duration: s.duration,
      seq: s.evSeq,
      fighters: s.f,
      over: s.over,
      winner: s.winner,
      reason: s.reason,
    };
  }

  // ---------------------------------------------------------------- movement
  function acceptSamples(state, sim, i, samples, now) {
    const track = state.tracks[i];
    const f = sim.s.f[i];
    let corrected = false;
    const list = samples
      .filter((p) => Array.isArray(p) && p.length >= 4 && p.slice(0, 4).every((v) => num(v) !== null))
      .map((p) => [Math.round(p[0]), p[1], p[2], p[3], p[4] ? 1 : 0])
      .sort((a, b) => a[0] - b[0]);
    for (const p of list) {
      const last = track[track.length - 1];
      if (p[0] <= last[0] || p[0] > now + L.CLOCK_AHEAD_MS || p[0] < sim.s.t - L.ACTION_PAST_MS) continue;
      if (!f.alive) break;
      const dt = (p[0] - last[0]) / 1000;
      const dist = Math.hypot(p[1] - last[1], p[2] - last[2]);
      let allowed = maxSpeed(f, p[0]) * dt + L.SPEED_SLACK_M;
      if (impulseNear(sim, i, last[0], p[0])) allowed += L.IMPULSE_ALLOW_M;
      if (p[0] < 0) allowed = L.SPEED_SLACK_M; // no driving before the fight starts
      if (dist > allowed || pathBlocked(sim.arena, last[1], last[2], p[1], p[2])) {
        corrected = true;
        continue;
      }
      track.push([p[0], p[1], p[2], p[3], p[4]]);
    }
    while (track.length > 2 && track[1][0] < sim.s.t - L.TRACK_KEEP_MS) track.shift();
    if (list.length) sim.setBoost(i, list[list.length - 1][4] === 1);
    return corrected;
  }

  // ---------------------------------------------------------------- combat
  function applyActions(state, sim, i, actions, now, poseAt) {
    const list = actions
      .filter((a) => a && typeof a === "object" && num(a.t) !== null && ["fire", "reload", "special"].includes(a.a))
      .filter((a) => a.t >= 0 && a.t <= now + L.CLOCK_AHEAD_MS && a.t >= sim.s.t - L.ACTION_PAST_MS)
      .sort((a, b) => a.t - b.t);
    for (const a of list) {
      if (sim.s.over) break;
      const t = Math.round(a.t);
      // bring the world up to the moment of the action (never past "now")
      if (t > sim.s.t) sim.advance(Math.min(t, now - L.SIM_LAG_MS), poseAt);
      if (sim.s.over) break;
      const slot = a.slot === 1 ? 1 : 0;
      if (a.a === "fire") {
        const key = Math.floor(Number(a.key));
        if (!Number.isFinite(key) || key <= state.keys[i]) continue; // replayed or duplicate shot
        state.keys[i] = key;
        const yaw = num(a.yaw), dist = num(a.dist);
        if (yaw === null || dist === null) continue;
        const pose = poseAt(i, t);
        sim.trigger(i, slot, t, pose, { yaw, dist }, `${i}:${key}`);
      } else if (a.a === "reload") {
        sim.reload(i, slot, t);
      } else {
        sim.special(i, t);
      }
    }
  }

  function summaryOf(sim, row) {
    const out = {};
    sim.s.f.forEach((f, i) => {
      const foe = sim.s.f[1 - i];
      out[uidOf(row, i)] = { damageDealt: Math.round(f.dmgDealt), damageTaken: Math.round(foe.dmgDealt), shots: f.shots, hits: f.hits };
    });
    return out;
  }

  function reply(sim, ack, extra = {}) {
    const events = sim.eventsAfter(Number(ack) || 0);
    return {
      events: events.slice(-L.EVENTS_REPLY_MAX),
      fighters: sim.s.f.map(publicFighter),
      over: sim.s.over,
      winner: sim.s.winner,
      reason: sim.s.reason,
      ...extra,
    };
  }

  async function finishIfOver(row, sim) {
    if (!sim.s.over) return null;
    const w = sim.s.winner;
    const winnerUid = w === 0 || w === 1 ? uidOf(row, w) : null;
    return await dal.completeMatch(row.id, winnerUid, sim.s.reason || "ko");
  }

  async function finishedReply(row, uid, ack) {
    const saved = await dal.getState(row.id);
    const rewards = await dal.getResults(row.id);
    if (!saved) return { over: true, winner: row.winner_id === row.host_id ? 0 : row.winner_id ? 1 : -1, reason: row.end_reason, rewards, events: [], now: matchNow(row) };
    const sim = new MatchSim(saved.state.sim);
    return { ...reply(sim, ack), over: true, rewards, now: matchNow(row) };
  }

  /**
   * One round trip from a player: their new poses and trigger pulls in, the
   * authoritative result out. Retries on a write conflict with the other player.
   */
  async function tick(uid, body, mode = "tick") {
    const samples = Array.isArray(body.samples) ? body.samples.slice(-L.SAMPLE_MAX) : [];
    const actions = Array.isArray(body.actions) ? body.actions.slice(0, L.ACTION_MAX) : [];
    for (let attempt = 0; attempt < L.SAVE_RETRIES; attempt++) {
      const { row, me } = await loadForPlayer(uid, body.match);
      if (row.status === "finished" || row.status === "cancelled") return await finishedReply(row, uid, body.ack);
      if (row.status !== "active") throw httpError("not_active");
      const saved = await dal.getState(row.id);
      if (!saved) throw httpError("not_active");
      const state = saved.state;
      const sim = new MatchSim(state.sim);
      const wall = clock();
      const now = matchNow(row);
      const seq0 = sim.s.evSeq;
      const poseAt = (i, t) => trackPose(state.tracks[i], sim.s.f[i], t);

      let corrected = false;
      if (!sim.s.over) {
        state.seen[me] = wall;
        if (mode === "forfeit") {
          sim.forfeit(me, "forfeit");
        } else {
          corrected = acceptSamples(state, sim, me, samples, now);
          applyActions(state, sim, me, actions, now, poseAt);
          if (!sim.s.over) sim.advance(now - L.SIM_LAG_MS, poseAt);
          // the other player left the match, or went silent
          const foe = 1 - me;
          if (!sim.s.over && row.forfeit_by && row.forfeit_by === uidOf(row, foe)) sim.forfeit(foe, "forfeit");
          else if (!sim.s.over && now > 0 && wall - Math.max(state.seen[foe], Date.parse(row.fight_at)) > L.SILENT_FORFEIT_MS) sim.forfeit(foe, "disconnect");
          if (!sim.s.over && row.forfeit_by && row.forfeit_by === uid) sim.forfeit(me, "forfeit");
        }
      }
      if (sim.s.ev.length > L.EVENTS_KEEP) sim.s.ev.splice(0, sim.s.ev.length - L.EVENTS_KEEP);
      if (sim.s.over && !state.summary) state.summary = summaryOf(sim, row);
      const saveOk = await dal.saveState(row.id, state, saved.version);
      if (!saveOk) continue; // the other player saved first: redo on the fresh state
      const rewards = await finishIfOver(row, sim);
      const out = reply(sim, body.ack, { now, corrected, rewards: rewards || null });
      const fresh = sim.s.ev.filter((e) => e.seq > seq0);
      if (fresh.length || sim.s.over) {
        await broadcast(row.id, { events: fresh, fighters: out.fighters, over: out.over, winner: out.winner, reason: out.reason, rewards: rewards || undefined }).catch(() => {});
      }
      return out;
    }
    throw httpError("busy");
  }

  // ---------------------------------------------------------------- router
  async function handle(uid, body) {
    try {
      if (!body || typeof body !== "object") throw httpError("bad_request");
      if (!uid) throw httpError("not_signed_in");
      let res;
      switch (body.op) {
        case "start": res = await start(uid, body); break;
        case "sync": res = await sync(uid, body); break;
        case "tick": res = await tick(uid, body); break;
        case "forfeit": res = await tick(uid, body, "forfeit"); break;
        default: throw httpError("bad_request", "Unknown operation.");
      }
      return { status: 200, body: res };
    } catch (e) {
      if (e instanceof HttpError) return { status: e.status, body: { error: e.code, message: e.message } };
      return { status: 500, body: { error: "server", message: "The game server had a problem. Try again." }, internal: e };
    }
  }

  return { handle, start, sync, tick };
}

// ===== supabase/functions/droid-factory/entry.js =====
/*
 * Supabase Edge Function entry (Deno). Wires server.js to the database with the
 * service-role key, which only exists here on the server and never in the browser.
 *
 * Do not deploy this file directly: run `node tools/build-edge.mjs`, which bundles the
 * shared combat rules, the catalog, server.js and this file into index.ts.
 */

const SUPABASE_URL = Deno.env.get("SUPABASE_URL");

function serviceKey() {
  const legacy = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (legacy) return legacy;
  try {
    const keys = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") || "{}");
    return keys.default || Object.values(keys)[0];
  } catch (e) {
    return undefined;
  }
}
const SERVICE_KEY = serviceKey();

const admin = createClient(SUPABASE_URL, SERVICE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

function cryptoRandom() {
  const buf = new Uint32Array(2);
  crypto.getRandomValues(buf);
  return (buf[0] * 2 ** 21 + (buf[1] >>> 11)) / 2 ** 53;
}

async function must(promise) {
  const { data, error } = await promise;
  if (error) {
    const e = new Error("Database error: " + (error.message || error.details || error.code));
    e.cause = error;
    throw e;
  }
  return data;
}

const dal = {
  async getMatch(id) {
    return await must(admin.from("droid_factory_matches").select("*").eq("id", id).maybeSingle());
  },
  async getInventory(uid) {
    const rows = await must(admin.from("droid_factory_player_inventory").select("item_id").eq("user_id", uid));
    return rows.map((r) => r.item_id);
  },
  async getUpgrades(uid) {
    const row = await must(admin.from("droid_factory_profiles").select("upgrades").eq("user_id", uid).maybeSingle());
    return (row && row.upgrades) || {};
  },
  async startMatch(id, state, arenaId, seed) {
    return await must(admin.rpc("droid_factory_start_match", { p_match: id, p_state: state, p_arena: arenaId, p_seed: seed }));
  },
  async getState(id) {
    return await must(admin.from("droid_factory_match_state").select("state, version").eq("match_id", id).maybeSingle());
  },
  async saveState(id, state, expected) {
    const rows = await must(
      admin.from("droid_factory_match_state")
        .update({ state, version: expected + 1, updated_at: new Date().toISOString() })
        .eq("match_id", id)
        .eq("version", expected)
        .select("match_id"),
    );
    return rows.length === 1;
  },
  async completeMatch(id, winner, reason) {
    return await must(admin.rpc("droid_factory_complete_match", { p_match: id, p_winner: winner, p_reason: reason }));
  },
  async getResults(id) {
    const rows = await must(admin.from("droid_factory_match_results").select("user_id, result, reward").eq("match_id", id));
    return Object.fromEntries(rows.map((r) => [r.user_id, { result: r.result, reward: r.reward }]));
  },
};

/** Sends the authoritative result to both players on the private match channel. */
async function broadcast(matchId, payload) {
  const headers = { "Content-Type": "application/json", apikey: SERVICE_KEY };
  if (String(SERVICE_KEY).startsWith("eyJ")) headers.Authorization = `Bearer ${SERVICE_KEY}`;
  const res = await fetch(`${SUPABASE_URL}/realtime/v1/api/broadcast`, {
    method: "POST",
    headers,
    body: JSON.stringify({ messages: [{ topic: `df-match:${matchId}`, event: "state", payload, private: true }] }),
  });
  if (!res.ok) console.warn("droid-factory: broadcast failed", res.status);
}

const server = createDroidServer({ dal, rng: cryptoRandom, broadcast });

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });

// Sign-ins are checked here (getUser), so the function is deployed with verify_jwt off.
// That works with both the legacy JWT secret and the newer JWT signing keys.
const userCache = new Map();
async function userIdFor(token) {
  if (!token) return null;
  const hit = userCache.get(token);
  if (hit && hit.until > Date.now()) return hit.uid;
  const { data, error } = await admin.auth.getUser(token);
  const uid = !error && data && data.user ? data.user.id : null;
  if (uid) {
    if (userCache.size > 500) userCache.clear();
    userCache.set(token, { uid, until: Date.now() + 60000 });
  }
  return uid;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    const asked = req.headers.get("Access-Control-Request-Headers");
    return new Response("ok", { headers: { ...CORS, "Access-Control-Allow-Headers": asked || CORS["Access-Control-Allow-Headers"], "Access-Control-Max-Age": "86400" } });
  }
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);
  const token = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
  const uid = await userIdFor(token);
  let body;
  try {
    body = await req.json();
  } catch (e) {
    return json({ error: "bad_request", message: "Body must be JSON." }, 400);
  }
  const res = await server.handle(uid, body);
  if (res.internal) console.error("droid-factory:", res.internal);
  return json(res.body, res.status);
});
