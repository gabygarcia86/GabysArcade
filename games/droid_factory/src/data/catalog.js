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

export const STARTING_CREDITS = 5000;
export const MAX_SAVED_BUILDS = 12;

export const STAT_KEYS = [
  "health", "armor", "speed", "accel", "maneuver", "damage",
  "reload", "fireRate", "accuracy", "energy", "special",
];

export const STAT_INFO = {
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

export const BASE_STATS = {
  health: 400, armor: 10, speed: 5.0, accel: 10, maneuver: 160, damage: 100,
  reload: 100, fireRate: 100, accuracy: 70, energy: 100, special: 100,
};

/* Special abilities come from the main body. */
export const SPECIALS = {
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

export const BODIES = [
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

export const DOMES = [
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

export const MOBILITY = [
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
export const ACCESSORY_SLOTS = {
  dome_top: "Dome Top",
  dome_side: "Dome Side",
  body_front: "Body Front",
  body_back: "Body Back",
};

export const ACCESSORIES = [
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

export const ARMOR = [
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

export const WEAPONS = [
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
export const UPGRADES = [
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
export const FINISHES = [
  { id: "finish_matte", name: "Matte", price: 0, rough: 0.82, metal: 0.05 },
  { id: "finish_glossy", name: "Glossy", price: 0, rough: 0.22, metal: 0.1, clearcoat: 0.8 },
  { id: "finish_metallic", name: "Metallic", price: 600, rough: 0.32, metal: 0.85 },
  { id: "finish_weathered", name: "Weathered", price: 900, rough: 0.7, metal: 0.35, weathered: true },
  { id: "finish_anodized", name: "Anodized", price: 1800, rough: 0.28, metal: 0.95, iridescence: 0.4 },
  { id: "finish_chrome", name: "Chrome", price: 2500, rough: 0.06, metal: 1.0, unlock: { level: 4 } },
];

export const PATTERNS = [
  { id: "pattern_none", name: "Solid", price: 0 },
  { id: "pattern_stripes", name: "Racing Stripes", price: 700 },
  { id: "pattern_hazard", name: "Hazard Bands", price: 1000 },
  { id: "pattern_hex", name: "Hex Grid", price: 1200 },
  { id: "pattern_camo", name: "Camouflage", price: 1500 },
  { id: "pattern_digital", name: "Digital Camo", price: 1800, unlock: { level: 2 } },
  { id: "pattern_carbon", name: "Carbon Weave", price: 2200, unlock: { level: 3 } },
  { id: "pattern_circuit", name: "Circuit Traces", price: 3000, unlock: { level: 5 } },
];

export const COLOR_CHANNELS = [
  ["body", "Main Body"], ["secondary", "Secondary"], ["dome", "Dome"], ["legs", "Legs"],
  ["weapon", "Weapons"], ["armor", "Armor"], ["panel", "Panels"], ["accent", "Accents"],
  ["metal", "Metal Finish"], ["light", "Lighting"],
];

export const PALETTES = [
  { name: "Factory Default", colors: { body: "#d8dde3", secondary: "#2b3440", dome: "#c9ced6", legs: "#d8dde3", weapon: "#3a4350", armor: "#5b6573", panel: "#e8892b", accent: "#ffb547", metal: "#9aa3ad", light: "#3ee8ff" } },
  { name: "Ember Forge", colors: { body: "#7c1f12", secondary: "#1d1a18", dome: "#a3301b", legs: "#2c2724", weapon: "#1d1a18", armor: "#3b2f2a", panel: "#f2a03d", accent: "#ffd166", metal: "#7a6d63", light: "#ff7a1a" } },
  { name: "Arctic Ops", colors: { body: "#eef4f8", secondary: "#5b7487", dome: "#dfe9ef", legs: "#c7d4dd", weapon: "#405566", armor: "#8aa2b3", panel: "#4aa8ff", accent: "#bff0ff", metal: "#b8c6d0", light: "#7ad7ff" } },
  { name: "Toxic Viper", colors: { body: "#1d2b14", secondary: "#0e0f0c", dome: "#2a3d1a", legs: "#151a10", weapon: "#0e0f0c", armor: "#33452a", panel: "#a6ff00", accent: "#e2ff6b", metal: "#5a6650", light: "#a6ff00" } },
  { name: "Royal Circuit", colors: { body: "#26206b", secondary: "#121032", dome: "#3a2f9a", legs: "#1b174f", weapon: "#121032", armor: "#4a3db3", panel: "#d6a73a", accent: "#ffe08a", metal: "#8f86c9", light: "#c06bff" } },
  { name: "Desert Runner", colors: { body: "#c9a46b", secondary: "#5a4632", dome: "#d8b880", legs: "#8a6a45", weapon: "#4a3a2a", armor: "#a0845a", panel: "#2f6f6a", accent: "#e8d2a6", metal: "#a89a85", light: "#ffcf5a" } },
  { name: "Night Stalker", colors: { body: "#17191d", secondary: "#2a2e35", dome: "#202328", legs: "#17191d", weapon: "#0d0e10", armor: "#2a2e35", panel: "#ff2a55", accent: "#ff6d86", metal: "#4b5058", light: "#ff2a55" } },
  { name: "Coral Reef", colors: { body: "#ff8f7a", secondary: "#1f3b4d", dome: "#ffd1c2", legs: "#2c5266", weapon: "#1f3b4d", armor: "#3e6d84", panel: "#30d5c8", accent: "#fff1a8", metal: "#a7bcc6", light: "#30d5c8" } },
];

export const DEFAULT_PAINT = {
  colors: { ...PALETTES[0].colors },
  finish: "finish_matte",
  pattern: "pattern_none",
};

export const STARTER_ITEMS = [
  "body_standard", "dome_standard", "legs_standard", "w_laser",
  "finish_matte", "finish_glossy", "pattern_none",
];

export function defaultBuild(name = "Unit DF-1") {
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
export const CATEGORIES = {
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

export const ITEMS = {};
for (const [type, cat] of Object.entries(CATEGORIES)) {
  for (const it of cat.list) ITEMS[it.id] = { ...it, type };
}

export function getItem(id) {
  return id ? ITEMS[id] || null : null;
}

export function upgradeCost(upgradeId, currentLevel) {
  const up = ITEMS[upgradeId];
  if (!up || up.type !== "upgrade") return null;
  return currentLevel < up.costs.length ? up.costs[currentLevel] : null;
}

/* ------------------------------------------------------------------ progression */
export function xpFor(stats) {
  return (stats.wins || 0) * 120 + (stats.losses || 0) * 50 + (stats.tournamentsWon || 0) * 600;
}
export function levelFor(xp) {
  return Math.min(50, 1 + Math.floor(Math.sqrt(Math.max(0, xp) / 150)));
}
export function xpForLevel(level) {
  return (level - 1) * (level - 1) * 150;
}

/** Returns null if unlocked, otherwise a short reason. highestTier = best tournament tier won. */
export function lockReason(item, level, highestTier) {
  const u = item && item.unlock;
  if (!u) return null;
  if (u.level && level < u.level) return `Reach level ${u.level}`;
  if (u.tier && highestTier < u.tier) return `Win Tournament Tier ${u.tier}`;
  return null;
}

/* ------------------------------------------------------------------ rewards */
export const DIFFICULTIES = {
  easy: { label: "EASY", reward: 300 },
  normal: { label: "NORMAL", reward: 600 },
  hard: { label: "HARD", reward: 1000 },
  expert: { label: "EXPERT", reward: 1600 },
};

export const MULTIPLAYER_REWARD = 1200;

export const TOURNAMENT_TIERS = [
  { tier: 1, name: "Factory Rookie", size: 8, reward: 500, difficulty: "easy", aiTier: 1 },
  { tier: 2, name: "Scrap Yard Challenge", size: 8, reward: 1000, difficulty: "normal", aiTier: 2 },
  { tier: 3, name: "Industrial Championship", size: 16, reward: 2000, difficulty: "hard", aiTier: 3 },
  { tier: 4, name: "Elite Droid League", size: 16, reward: 4000, difficulty: "expert", aiTier: 4 },
  { tier: 5, name: "Galactic Grand Championship", size: 32, reward: 8000, difficulty: "expert", aiTier: 5 },
];

export function tournamentRounds(tier) {
  const t = TOURNAMENT_TIERS[tier - 1];
  return Math.round(Math.log2(t.size));
}

/** Full reward for a tournament match victory: rises 25% each round. Champion bonus on top. */
export function tournamentMatchReward(tier, round) {
  const t = TOURNAMENT_TIERS[tier - 1];
  return Math.round(t.reward * (1 + 0.25 * round));
}
export function tournamentChampionBonus(tier) {
  return TOURNAMENT_TIERS[tier - 1].reward * 3;
}

/** Winner gets the full reward; loser gets exactly half; a draw pays both half. */
export function payout(fullReward, result) {
  return result === "win" ? fullReward : Math.floor(fullReward / 2);
}
