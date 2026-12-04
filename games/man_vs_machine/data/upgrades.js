/*
 * Upgrade database: 200 numbered upgrades, plus a "New Weapon" card for every weapon after the
 * starting rifle and an evolution card for every weapon (data/weapons.js): 239 cards in all.
 * Three repeatable fallback cards appear only when a very long run has maxed nearly everything.
 *
 * Each entry: id, name, cat (category letter), rarity, icon, desc, fx(stats), max (how many
 * times it can be taken) and an optional req(stats) that must be true for it to be offered.
 * fx only changes the stats object (see MVM.baseStats in js/upgrades.js), so a run can be
 * rebuilt exactly by replaying its list of picks.
 */
window.MVM = window.MVM || {};
(function (M) {
  "use strict";
  const W = () => M.WEAPONS;
  const has = (...ids) => (s) => ids.some((id) => s.weapons.includes(id));
  const hasCls = (cls) => (s) => s.weapons.some((w) => W()[w].cls === cls);
  const anyDrone = (s) => s.drones + s.missileDrone + s.laserDrone + s.shieldDrone + s.healDrone + s.collectDrone > 0;
  const shootingDrone = (s) => s.drones + s.missileDrone + s.laserDrone > 0;
  const canSlow = (s) => s.weapons.includes("cryo") || s.hitSlow > 0 || s.slowChance > 0 || s.freezeChance > 0;
  const makesExplosions = (s) => hasCls("explosive")(s) || s.weapons.includes("plasma") || s.explosiveChance > 0 || s.impactBlast > 0 ||
    s.deathExplode > 0 || s.critExplode > 0 || s.chainReaction > 0 || s.explosiveCounter > 0 || !!(s.wm.shotgun && s.wm.shotgun.blast);
  const chainSource = (s) => s.weapons.includes("arc") || s.shockChance > 0 || s.pulseChain > 0 || s.novaChain > 0 || s.chainChance > 0 || s.deathArc > 0;
  const wm = (s, id) => (s.wm[id] = s.wm[id] || {});
  const add = (s, id, key, v) => { const o = wm(s, id); o[key] = (o[key] || 0) + v; };

  const CATEGORIES = {
    A: { name: "Survival", icon: "heart", color: "#ff5a6a" },
    B: { name: "Firepower", icon: "crosshair", color: "#ff9a3a" },
    C: { name: "Weapon Handling", icon: "clock", color: "#ffd23a" },
    D: { name: "Mobility", icon: "boot", color: "#5aff9a" },
    E: { name: "Medium Pulse", icon: "pulse", color: "#4ab8ff" },
    F: { name: "Super Nova", icon: "nova", color: "#b45aff" },
    G: { name: "Projectile Mods", icon: "bullet", color: "#ffb45a" },
    H: { name: "Drones", icon: "drone", color: "#5ae0ff" },
    I: { name: "Combat Effects", icon: "skull", color: "#ff5a9a" },
    J: { name: "Resources", icon: "magnet", color: "#9aff5a" },
    K: { name: "Weapon Mods", icon: "wrench", color: "#ffa05a" },
    L: { name: "Legendary", icon: "crown", color: "#ffd23a" },
    M: { name: "Experimental", icon: "atom", color: "#c08aff" },
    W: { name: "New Weapon", icon: "gun", color: "#7affd0" },
    V: { name: "Evolution", icon: "evo", color: "#ffea5a" },
  };

  const list = [];
  const U = (n, name, cat, rarity, icon, desc, fx, max = 1, req = null) =>
    list.push({ id: "u" + n, num: n, name, cat, rarity, icon, desc, fx, max, req });

  /* ---------- A. Health and survivability ---------- */
  U(1, "Reinforced Frame", "A", "common", "heart", "+20 max health (and heal 20).", (s) => { s.maxHp += 20; s.healNow += 20; }, 10);
  U(2, "Titan Chassis", "A", "rare", "heartPlus", "+50 max health (and heal 50).", (s) => { s.maxHp += 50; s.healNow += 50; }, 4);
  U(3, "Nano Repair", "A", "uncommon", "regen", "Regenerate 1 health per second.", (s) => { s.regen += 1; }, 5);
  U(4, "Med Kit Training", "A", "common", "cross", "Health pickups heal 30% more.", (s) => { s.healPickupMult += 0.3; }, 4);
  U(5, "Ceramic Armor", "A", "common", "armor", "+12 armor. 100 armor halves the damage you take. Limited by your armor capacity.", (s) => { s.armor = Math.min(s.armorCap, s.armor + 12); }, 12, (s) => s.armor < s.armorCap);
  U(6, "Damage Dampeners", "A", "uncommon", "shieldDown", "Take 6% less damage from everything.", (s) => { s.dmgReduce += 0.06; }, 8);
  U(7, "Adrenaline Gland", "A", "uncommon", "boot", "+20% movement speed while below 50% health.", (s) => { s.lowHpSpeed += 0.2; }, 3);
  U(8, "Reactive Plating", "A", "rare", "armor", "After taking damage, take 35% less damage for 3 seconds.", (s) => { s.hitGuard = 0.35; }, 1);
  U(9, "Bio-Optimizer", "A", "uncommon", "regen", "All healing is 20% stronger.", (s) => { s.healMult += 0.2; }, 5);
  U(10, "Trophy Plating", "A", "rare", "crown", "Every boss you defeat permanently adds +25 max health.", (s) => { s.bossMaxHp += 25; }, 1);
  U(11, "Armor Capacity", "A", "uncommon", "armor", "+60 armor capacity and +10 armor.", (s) => { s.armorCap += 60; s.armor = Math.min(s.armorCap, s.armor + 10); }, 4);
  U(12, "Blast Liner", "A", "uncommon", "bomb", "Take 25% less damage from explosions.", (s) => { s.resExplosive += 0.25; }, 3);
  U(13, "Deflector Weave", "A", "uncommon", "shieldDown", "Take 15% less damage from enemy projectiles.", (s) => { s.resProjectile += 0.15; }, 3);
  U(14, "Impact Gel", "A", "uncommon", "armor", "Take 25% less damage from contact and melee attacks.", (s) => { s.resContact += 0.25; }, 3);
  U(15, "Phase Shift", "A", "uncommon", "dodge", "+0.25 seconds of invulnerability after being hit.", (s) => { s.iframes += 0.25; }, 4);
  U(16, "Field Medic", "A", "common", "cross", "Recover 15% of max health after clearing each level.", (s) => { s.levelHeal += 0.15; }, 4);
  U(17, "Accelerated Regen", "A", "uncommon", "regen", "+0.8 health regeneration per second and +25% regeneration rate.", (s) => { s.regen += 0.8; s.regenMult += 0.25; }, 4);
  U(18, "Hazard Suit", "A", "uncommon", "shieldDown", "Slows, burns and hazards affect you 30% less and wear off 30% sooner.", (s) => { s.resStatus = Math.min(0.6, s.resStatus + 0.3); }, 2);
  U(19, "Shield Capacitor", "A", "common", "shield", "+25 energy shield capacity.", (s) => { s.shieldMax += 25; }, 8);
  U(20, "Shield Recharger", "A", "uncommon", "shield", "Shield recharges 40% faster and starts recharging 0.5 seconds sooner.", (s) => { s.shieldRegen *= 1.4; s.shieldDelay = Math.max(0.75, s.shieldDelay - 0.5); }, 4);

  /* ---------- B. Weapon damage and firepower ---------- */
  U(21, "Calibrated Munitions", "B", "common", "crosshair", "+10% damage with all weapons.", (s) => { s.dmg += 0.1; }, 15);
  U(22, "Hollow Points", "B", "common", "bullet", "+18% damage with bullet weapons.", (s) => { s.dmgBullet += 0.18; }, 8, hasCls("bullet"));
  U(23, "High Explosives", "B", "common", "bomb", "+20% damage with explosive weapons and all explosions.", (s) => { s.dmgExplosive += 0.2; }, 8, makesExplosions);
  U(24, "Capacitor Overload", "B", "common", "bolt", "+18% damage with energy weapons.", (s) => { s.dmgEnergy += 0.18; }, 8, hasCls("energy"));
  U(25, "Weak Point Scanner", "B", "common", "crit", "+5% critical hit chance.", (s) => { s.critChance += 0.05; }, 10, (s) => s.critChance < 0.75);
  U(26, "Lethal Precision", "B", "uncommon", "crit", "+30% critical hit damage.", (s) => { s.critMult += 0.3; }, 8);
  U(27, "Armor Piercer", "B", "uncommon", "pierce", "Ignore 20% of enemy armor.", (s) => { s.armorPen = Math.min(0.8, s.armorPen + 0.2); }, 4);
  U(28, "Muzzle Booster", "B", "common", "speed", "+12% projectile speed.", (s) => { s.projSpeed += 0.12; }, 5);
  U(29, "Wide Bore", "B", "common", "size", "+15% projectile size, making shots easier to land.", (s) => { s.projSize += 0.15; }, 5);
  U(30, "Boss Breaker", "B", "uncommon", "skull", "+15% damage to bosses.", (s) => { s.vsBoss += 0.15; }, 5);
  U(31, "Elite Hunter", "B", "common", "crown", "+20% damage to elite robots.", (s) => { s.vsElite += 0.2; }, 5);
  U(32, "Shredder Rounds", "B", "common", "armor", "+18% damage to armored robots.", (s) => { s.vsArmored += 0.18; }, 5);
  U(33, "Flak Tuning", "B", "common", "drone", "+20% damage to flying robots.", (s) => { s.vsFlying += 0.2; }, 5);
  U(34, "Machine Bane", "B", "common", "gear", "+8% damage to all machines.", (s) => { s.vsMech += 0.08; }, 10);
  U(35, "Momentum", "B", "uncommon", "skull", "After a kill, +15% damage for 3 seconds.", (s) => { s.killDmg += 0.15; }, 4);
  U(36, "Desperation", "B", "uncommon", "heart", "+30% damage while below 40% health.", (s) => { s.lowHpDmg += 0.3; }, 4);
  U(37, "Point Blank", "B", "common", "fist", "+20% damage to enemies within 160 units.", (s) => { s.closeDmg += 0.2; }, 5);
  U(38, "Marksman", "B", "common", "crosshair", "+20% damage to enemies more than 320 units away.", (s) => { s.farDmg += 0.2; }, 5);
  U(39, "Rhythm", "B", "uncommon", "clock", "Each hit within 1 second of the last adds +2% damage, up to 10 stacks.", (s) => { s.comboDmg += 0.02; }, 3);
  U(40, "Cold Snap", "B", "uncommon", "snow", "+25% damage to slowed or frozen enemies.", (s) => { s.slowedDmg += 0.25; }, 4, canSlow);

  /* ---------- C. Fire rate and weapon behavior ---------- */
  U(41, "Rapid Cycler", "C", "common", "clock", "+10% fire rate.", (s) => { s.fireRate += 0.1; }, 15);
  U(42, "Speed Loader", "C", "common", "reload", "+20% reload speed.", (s) => { s.reloadSpeed += 0.2; }, 6);
  U(43, "Extended Mags", "C", "common", "mag", "+25% magazine size.", (s) => { s.magSize += 0.25; }, 6);
  U(44, "Quick Release", "C", "common", "reload", "Reloads take 0.15 seconds less.", (s) => { s.reloadFlat += 0.15; }, 4);
  U(45, "Rail Accelerator", "C", "uncommon", "speed", "+20% projectile speed and +10% range.", (s) => { s.projSpeed += 0.2; s.range += 0.1; }, 3);
  U(46, "Laser Sight", "C", "common", "crosshair", "-15% weapon spread and +3% critical hit chance.", (s) => { s.spread *= 0.85; s.critChance += 0.03; }, 4);
  U(47, "Stabilizer", "C", "common", "crosshair", "-25% weapon spread.", (s) => { s.spread *= 0.75; }, 4);
  U(48, "Scatter Choke", "C", "common", "fan", "+30% weapon spread and +12% fire rate.", (s) => { s.spread *= 1.3; s.fireRate += 0.12; }, 3);
  U(49, "Extra Barrel", "C", "rare", "fan", "+1 projectile per shot, fanned out.", (s) => { s.extraProj += 1; }, 4);
  U(50, "Double Tap", "C", "rare", "fan", "Weapons fire 2 parallel streams.", (s) => { s.pattern = 2; }, 1, (s) => s.pattern < 2);
  U(51, "Triple Threat", "C", "epic", "fan", "Upgrades Double Tap: weapons fire a 3-way spread.", (s) => { s.pattern = 3; }, 1, (s) => s.pattern === 2);
  U(52, "Pentashot", "C", "epic", "fan", "Upgrades Triple Threat: weapons fire a 5-way spread.", (s) => { s.pattern = 5; }, 1, (s) => s.pattern === 3);
  U(53, "Seeker Shot", "C", "rare", "homing", "Each shot also fires 1 projectile at the nearest other enemy.", (s) => { s.seekShot += 1; }, 2);
  U(54, "Rear Guard", "C", "uncommon", "rear", "Each shot also fires 1 projectile behind you.", (s) => { s.rearShot = 1; }, 1);
  U(55, "Flank Cannons", "C", "rare", "side", "Each shot also fires a projectile to each side.", (s) => { s.sideShots = 1; }, 1);
  U(56, "Halo Burst", "C", "rare", "ring", "Every 10th shot also fires a ring of 8 projectiles. Taking it again adds 4 to the ring.", (s) => { if (s.ringEvery) s.ringCount += 4; else s.ringEvery = 10; }, 3);
  U(57, "Burst Fire", "C", "rare", "burst", "Each shot fires 1 extra follow-up round.", (s) => { s.burst = Math.max(s.burst, 1); }, 1, (s) => s.burst === 0);
  U(58, "Burst Extender", "C", "rare", "burst", "+1 follow-up round per shot.", (s) => { s.burst += 1; }, 3, (s) => s.burst > 0);
  U(59, "Penetrator", "C", "uncommon", "pierce", "Projectiles pierce 1 more enemy.", (s) => { s.pierce += 1; }, 5);
  U(60, "Ricochet", "C", "uncommon", "ricochet", "Projectiles bounce 1 more time off walls, and off enemies toward a new target.", (s) => { s.ricochet += 1; }, 4);

  /* ---------- D. Movement and mobility ---------- */
  U(61, "Servo Legs", "D", "common", "boot", "+8% movement speed.", (s) => { s.moveSpeed += 0.08; }, 8);
  U(62, "Turbo Actuators", "D", "common", "boot", "+30% acceleration.", (s) => { s.accel += 0.3; }, 3);
  U(63, "Gyro Stabilizers", "D", "common", "gear", "Stop and change direction 35% faster.", (s) => { s.decel += 0.35; }, 3);
  U(64, "Run and Gun", "D", "uncommon", "boot", "Firing slows you down 40% less.", (s) => { s.fireSlowRed = Math.min(1, s.fireSlowRed + 0.4); }, 3, (s) => s.fireSlowRed < 1);
  U(65, "Jump Jets", "D", "common", "dodge", "Dodge travels 25% farther.", (s) => { s.dodgeDist += 0.25; }, 3);
  U(66, "Quick Recovery", "D", "common", "dodge", "Dodge cooldown -20%.", (s) => { s.dodgeCd *= 0.8; }, 3);
  U(67, "Stim Pack", "D", "common", "speed", "Speed boost pickups are 40% stronger and last 30% longer.", (s) => { s.speedBuff += 0.4; s.speedBuffDur += 0.3; }, 3);
  U(68, "Hit and Run", "D", "uncommon", "boot", "After a kill, +15% movement speed for 2 seconds.", (s) => { s.killSpeed += 0.15; }, 3);
  U(69, "Peak Condition", "D", "common", "heart", "+12% movement speed while at full health.", (s) => { s.fullHpSpeed += 0.12; }, 3);
  U(70, "Scavenger's Stride", "D", "common", "magnet", "After collecting a pickup, +20% movement speed for 2 seconds.", (s) => { s.pickupSpeed += 0.2; }, 3);

  /* ---------- E. Medium Pulse ---------- */
  U(71, "Pulse Amplifier", "E", "common", "pulse", "+25% Medium Pulse damage.", (s) => { s.pulseDmg += 0.25; }, 8);
  U(72, "Pulse Expander", "E", "common", "pulse", "+15% Medium Pulse radius.", (s) => { s.pulseRadius += 0.15; }, 5);
  U(73, "Concussive Pulse", "E", "common", "wave", "+40% Medium Pulse knockback.", (s) => { s.pulseKnock += 0.4; }, 3);
  U(74, "Pulse Conductor", "E", "common", "energyBlue", "Blue energy charges the Medium Pulse 25% more.", (s) => { s.pulseGain += 0.25; }, 4);
  U(75, "Efficient Pulse", "E", "uncommon", "energyBlue", "Medium Pulse needs 1 less energy to charge.", (s) => { s.pulseCost = Math.max(5, s.pulseCost - 1); }, 4, (s) => s.pulseCost > 5);
  U(76, "Searing Pulse", "E", "uncommon", "flame", "Medium Pulse sets enemies burning for 3 seconds.", (s) => { s.pulseDot = 1; }, 1);
  U(77, "Tesla Pulse", "E", "rare", "chain", "Medium Pulse also arcs lightning to 4 enemies beyond its blast.", (s) => { s.pulseChain += 4; }, 2);
  U(78, "Aftershock", "E", "rare", "wave", "Medium Pulse releases a second shockwave 0.4 seconds later at 60% damage.", (s) => { s.pulseDouble = 1; }, 1);
  U(79, "Pulse Breaker", "E", "uncommon", "skull", "Medium Pulse deals +50% damage to bosses.", (s) => { s.pulseBoss += 0.5; }, 3);
  U(80, "Pulse Guard", "E", "uncommon", "shield", "+1 second of invulnerability after using Medium Pulse.", (s) => { s.pulseGuard += 1; }, 2);

  /* ---------- F. Super Nova ---------- */
  U(81, "Nova Amplifier", "F", "common", "nova", "+25% Super Nova damage.", (s) => { s.novaDmg += 0.25; }, 8);
  U(82, "Nova Expander", "F", "common", "nova", "+15% Super Nova radius.", (s) => { s.novaRadius += 0.15; }, 4);
  U(83, "Nova Conductor", "F", "common", "energyPurple", "Purple energy charges the Super Nova 25% more.", (s) => { s.novaGain += 0.25; }, 4);
  U(84, "Efficient Nova", "F", "uncommon", "energyPurple", "Super Nova needs 3 less energy to charge.", (s) => { s.novaCost = Math.max(12, s.novaCost - 3); }, 4, (s) => s.novaCost > 12);
  U(85, "Titan Nova", "F", "uncommon", "skull", "Super Nova deals +50% damage to bosses.", (s) => { s.novaBoss += 0.5; }, 3);
  U(86, "Echo Nova", "F", "rare", "wave", "Super Nova releases 1 extra explosion wave.", (s) => { s.novaWaves += 1; }, 2);
  U(87, "Storm Nova", "F", "rare", "chain", "Super Nova strikes 8 enemies with chain lightning.", (s) => { s.novaChain += 8; }, 2);
  U(88, "Radiant Nova", "F", "rare", "pool", "Super Nova leaves a field that damages enemies for 4 seconds.", (s) => { s.novaLinger = 1; }, 1);
  U(89, "Nova Shockwave", "F", "common", "wave", "+50% Super Nova knockback.", (s) => { s.novaKnock += 0.5; }, 3);
  U(90, "Nova Aegis", "F", "uncommon", "shield", "+2 seconds of invulnerability after using Super Nova.", (s) => { s.novaGuard += 2; }, 2);

  /* ---------- G. Projectile modifications ---------- */
  U(91, "Explosive Rounds", "G", "uncommon", "bomb", "15% chance for hits to explode (50 radius, 50% damage).", (s) => { s.explosiveChance += 0.15; }, 3);
  U(92, "Incendiary Rounds", "G", "uncommon", "flame", "Hits set enemies burning for 3 seconds (15% of hit damage per second).", (s) => { s.incendiary += 0.15; }, 3);
  U(93, "Electric Rounds", "G", "uncommon", "bolt", "20% chance for a hit to zap a nearby enemy for 60% damage.", (s) => { s.shockChance += 0.2; }, 3);
  U(94, "Cryogenic Rounds", "G", "uncommon", "snow", "10% chance to freeze an enemy solid for 1.2 seconds. Bosses are slowed instead.", (s) => { s.freezeChance += 0.1; }, 3);
  U(95, "Venom Rounds", "G", "uncommon", "poison", "Hits poison enemies (10% of hit damage per second for 4 seconds, stacks 5 times).", (s) => { s.poison += 0.1; }, 3);
  U(96, "Smart Rounds", "G", "rare", "homing", "Projectiles curve toward enemies.", (s) => { s.homing += 2.5; }, 3);
  U(97, "Tungsten Core", "G", "common", "pierce", "Projectiles pierce 1 more enemy, and +10% damage to armored robots.", (s) => { s.pierce += 1; s.vsArmored += 0.1; }, 3);
  U(98, "Bank Shot", "G", "uncommon", "ricochet", "Projectiles ricochet 2 more times.", (s) => { s.ricochet += 2; }, 2);
  U(99, "Splitter Rounds", "G", "rare", "split", "Projectiles split into 2 fragments (40% damage) on their first hit.", (s) => { s.split = 1; }, 1);
  U(100, "Boomerang Rounds", "G", "rare", "return", "Projectiles fly back to you at the end of their flight, hitting enemies again.", (s) => { s.returning = 1; }, 1);
  U(101, "Impact Charges", "G", "rare", "bomb", "Every projectile explodes on impact (40 radius, 30% damage). Taking it again adds 30% damage.", (s) => { s.impactBlast += 0.3; }, 2);
  U(102, "Shrapnel", "G", "uncommon", "split", "30% chance on hit to launch a shard at another enemy (50% damage).", (s) => { s.shardChance += 0.3; }, 3);
  U(103, "Slowing Rounds", "G", "common", "snow", "Hits slow enemies by 25% for 1.5 seconds.", (s) => { s.hitSlow = Math.min(0.5, s.hitSlow + 0.25); }, 2);
  U(104, "Concussive Splash", "G", "uncommon", "wave", "Hits deal 25% damage to other enemies within 60 units.", (s) => { s.splash += 0.25; }, 3);
  U(105, "Energy Field", "G", "uncommon", "pool", "8% chance on hit to create an energy field that damages enemies for 2.5 seconds.", (s) => { s.fieldChance += 0.08; }, 3);
  U(106, "Swelling Rounds", "G", "uncommon", "size", "Projectiles grow up to 80% larger as they travel.", (s) => { s.grow = 0.8; }, 1);
  U(107, "Long Haul", "G", "uncommon", "speed", "Projectiles gain up to +40% damage over their flight distance.", (s) => { s.distDmg += 0.4; }, 2);
  U(108, "Phase Rounds", "G", "rare", "pierce", "Projectiles pierce 2 more enemies and pass through energy shields.", (s) => { s.pierce += 2; s.phase = 1; }, 1);
  U(109, "Static Rounds", "G", "rare", "bolt", "Projectiles zap enemies within 70 units as they fly (25% damage, 4 times a second).", (s) => { s.arcProj = 1; }, 1);
  U(110, "Scorched Path", "G", "rare", "flame", "Projectiles leave a burning trail that damages enemies.", (s) => { s.trail = 1; }, 1);

  /* ---------- H. Drones and support systems ---------- */
  U(111, "Attack Drone", "H", "rare", "drone", "An orbiting drone shoots nearby enemies.", (s) => { s.drones = Math.max(1, s.drones); }, 1, (s) => s.drones === 0);
  U(112, "Drone Firmware", "H", "common", "drone", "+25% drone damage.", (s) => { s.droneDmg += 0.25; }, 6, shootingDrone);
  U(113, "Drone Overclock", "H", "common", "clock", "+20% drone fire rate.", (s) => { s.droneRate += 0.2; }, 5, shootingDrone);
  U(114, "Wingman Drone", "H", "rare", "drone", "Adds a second attack drone.", (s) => { s.drones = 2; }, 1, (s) => s.drones === 1);
  U(115, "Squadron Drone", "H", "epic", "drone", "Adds a third attack drone.", (s) => { s.drones = 3; }, 1, (s) => s.drones === 2);
  U(116, "Shield Drone", "H", "rare", "droneShield", "A drone orbits close to you and destroys enemy bullets it touches.", (s) => { s.shieldDrone = 1; }, 1);
  U(117, "Missile Drone", "H", "rare", "droneMissile", "A drone fires homing missiles every 2 seconds.", (s) => { s.missileDrone = 1; }, 1);
  U(118, "Laser Drone", "H", "rare", "droneLaser", "A drone fires a piercing laser every 1.5 seconds.", (s) => { s.laserDrone = 1; }, 1);
  U(119, "Drone Thrusters", "H", "common", "speed", "Drones orbit and reposition 30% faster and their shots fly 30% faster.", (s) => { s.droneSpeed += 0.3; }, 3, anyDrone);
  U(120, "Targeting Uplink", "H", "uncommon", "crosshair", "Drones target the toughest enemy in range and deal +20% damage to elites and bosses.", (s) => { s.droneSmart = 1; }, 1, shootingDrone);
  U(121, "Medic Drone", "H", "rare", "droneHeal", "A drone heals you 2 health every 2 seconds.", (s) => { s.healDrone = 1; }, 1);
  U(122, "Salvage Drone", "H", "uncommon", "magnet", "A drone pulls pickups within 320 units to you.", (s) => { s.collectDrone = 1; }, 1);
  U(123, "Drone Multi-Shot", "H", "uncommon", "fan", "Drones fire 1 more projectile per shot.", (s) => { s.droneProj += 1; }, 3, (s) => s.drones + s.missileDrone > 0);
  U(124, "Drone Range", "H", "common", "crosshair", "+25% drone targeting range.", (s) => { s.droneRange += 0.25; }, 3, shootingDrone);
  U(125, "Drone Precision", "H", "common", "crit", "+10% drone critical hit chance.", (s) => { s.droneCrit += 0.1; }, 4, shootingDrone);

  /* ---------- I. Special combat effects ---------- */
  U(126, "Volatile Cores", "I", "uncommon", "bomb", "15% chance for destroyed robots to explode, damaging robots nearby.", (s) => { s.deathExplode += 0.15; }, 3);
  U(127, "Arc Discharge", "I", "uncommon", "bolt", "20% chance for destroyed robots to release 3 electric arcs.", (s) => { s.deathArc += 0.2; }, 3);
  U(128, "Vampiric Salvage", "I", "common", "heart", "Kills restore 1 health.", (s) => { s.killHeal += 1; }, 5);
  U(129, "Frenzy", "I", "uncommon", "clock", "Kills grant +4% fire rate for 3 seconds, stacking to 10 times.", (s) => { s.killFireRate += 0.04; }, 2);
  U(130, "Adrenal Servos", "I", "common", "boot", "Kills grant +3% movement speed for 4 seconds, stacking to 5 times.", (s) => { s.adrenal += 0.03; }, 2);
  U(131, "Critical Mass", "I", "rare", "bomb", "Critical hits explode (45 radius, 35% damage).", (s) => { s.critExplode += 0.35; }, 2);
  U(132, "Resonance", "I", "rare", "wave", "Critical hits release an energy wave (80 radius, 25% damage).", (s) => { s.critWave += 0.25; }, 2);
  U(133, "Meltdown", "I", "uncommon", "pool", "20% chance for destroyed robots to leave an energy pool for 3 seconds.", (s) => { s.deathPool += 0.2; }, 2);
  U(134, "Concussion", "I", "uncommon", "stun", "6% chance on hit to stun an enemy for 1 second.", (s) => { s.stunChance += 0.06; }, 3);
  U(135, "Gravity Rounds", "I", "common", "snow", "12% chance on hit to slow an enemy by 40% for 2 seconds.", (s) => { s.slowChance += 0.12; }, 3);
  U(136, "Spark Igniter", "I", "uncommon", "flame", "12% chance on hit to ignite an enemy (50% of hit damage per second for 3 seconds).", (s) => { s.igniteChance += 0.12; }, 3);
  U(137, "Conductive Strike", "I", "uncommon", "chain", "15% chance for hits to jump to a nearby enemy for 50% damage.", (s) => { s.chainChance += 0.15; }, 3);
  U(138, "Killing Spree", "I", "uncommon", "skull", "Each kill within 2 seconds of the last adds +2% damage, up to 20 stacks.", (s) => { s.streakDmg += 0.02; }, 2);
  U(139, "Crowd Control", "I", "uncommon", "fan", "+4% damage for each other enemy near your target (up to +40%).", (s) => { s.groupDmg += 0.04; }, 3);
  U(140, "Back to the Wall", "I", "uncommon", "fist", "+25% damage while 4 or more enemies are within 180 units of you.", (s) => { s.surroundDmg += 0.25; }, 3);

  /* ---------- J. Pickups and resources ---------- */
  U(141, "Collector Field", "J", "common", "magnet", "+30% pickup collection radius.", (s) => { s.collectRadius += 0.3; }, 3);
  U(142, "Energy Condenser", "J", "common", "energyBlue", "Energy pickups charge both abilities 25% more.", (s) => { s.energyValue += 0.25; }, 4);
  U(143, "Concentrated Meds", "J", "common", "cross", "Health pickups heal 10 more.", (s) => { s.healPickupFlat += 10; }, 4);
  U(144, "Salvage Protocol", "J", "common", "coin", "+20% pickup drop rate.", (s) => { s.dropRate += 0.2; }, 5);
  U(145, "Pulse Harvester", "J", "common", "energyBlue", "Blue Pulse energy drops 30% more often.", (s) => { s.pulseDrop += 0.3; }, 3);
  U(146, "Nova Harvester", "J", "common", "energyPurple", "Purple Nova energy drops 30% more often.", (s) => { s.novaDrop += 0.3; }, 3);
  U(147, "Combat Learner", "J", "common", "xp", "+25% rank experience. Each rank gives +2% damage and +3 max health.", (s) => { s.xpGain += 0.25; }, 4);
  U(148, "Showboat", "J", "common", "coin", "+15% score.", (s) => { s.scoreMult += 0.15; }, 6);
  U(149, "Bounty Hunter", "J", "common", "crown", "+100% score from elite robots.", (s) => { s.eliteScore += 1; }, 2);
  U(150, "Trophy Hunter", "J", "common", "skull", "+100% score from bosses.", (s) => { s.bossScore += 1; }, 2);

  /* ---------- K. Advanced weapon modifications ---------- */
  U(151, "Akimbo Protocol", "K", "epic", "gun", "Bullet weapons fire from two barrels: +1 parallel projectile, -15% damage per projectile.", (s) => { s.dualWield = 1; }, 1, hasCls("bullet"));
  U(152, "Choke Expansion", "K", "common", "fan", "Shotguns fire 2 more pellets.", (s) => { add(s, "shotgun", "pellets", 2); add(s, "eshotgun", "pellets", 2); }, 4, has("shotgun", "eshotgun"));
  U(153, "Rocket Pods", "K", "uncommon", "rocket", "Rocket and missile launchers fire 1 more rocket per shot.", (s) => { add(s, "rocket", "rockets", 1); add(s, "missile", "rockets", 1); }, 2, has("rocket", "missile"));
  U(154, "Lock-On", "K", "common", "homing", "+60% missile homing strength and +20% missile speed (launcher and Missile Drone).", (s) => { add(s, "missile", "homing", 0.6); add(s, "missile", "speed", 0.2); }, 3, (s) => s.weapons.includes("missile") || s.missileDrone > 0);
  U(155, "Arc Amplifier", "K", "uncommon", "chain", "All chain lightning jumps to 2 more targets.", (s) => { s.chainExtra += 2; }, 3, chainSource);
  U(156, "Long Nozzle", "K", "common", "flame", "+30% Flamethrower range.", (s) => { add(s, "flamer", "range", 0.3); }, 3, has("flamer"));
  U(157, "Napalm Mix", "K", "common", "flame", "+30% Flamethrower damage and burn.", (s) => { add(s, "flamer", "dmg", 0.3); }, 4, has("flamer"));
  U(158, "Beam Focus", "K", "common", "size", "+50% width for Laser Rifle bolts and the Particle Cannon beam.", (s) => { add(s, "laser", "width", 0.5); add(s, "particle", "width", 0.5); }, 3, has("laser", "particle"));
  U(159, "Prism Lens", "K", "uncommon", "pierce", "Laser Rifle bolts pierce 2 more enemies.", (s) => { add(s, "laser", "pierce", 2); }, 2, has("laser"));
  U(160, "Rail Overcharge", "K", "common", "bolt", "+30% Railgun damage and a wider slug path.", (s) => { add(s, "rail", "dmg", 0.3); add(s, "rail", "width", 0.3); }, 3, has("rail"));
  U(161, "Headhunter", "K", "uncommon", "crit", "+100% Sniper Rifle critical hit damage.", (s) => { add(s, "sniper", "crit", 1); }, 2, has("sniper"));
  U(162, "Pump Action Mastery", "K", "common", "clock", "+25% shotgun fire rate.", (s) => { add(s, "shotgun", "rate", 0.25); add(s, "eshotgun", "rate", 0.25); }, 3, has("shotgun", "eshotgun"));
  U(163, "Dragon's Breath", "K", "rare", "bomb", "Shotgun pellets explode on impact (30 radius, 40% damage).", (s) => { add(s, "shotgun", "blast", 1); add(s, "eshotgun", "blast", 1); }, 1, has("shotgun", "eshotgun"));
  U(164, "Big Bang", "K", "common", "bomb", "+30% Grenade Launcher explosion radius.", (s) => { add(s, "grenade", "radius", 0.3); }, 3, has("grenade"));
  U(165, "Cluster Shells", "K", "uncommon", "split", "Grenades burst into 4 more bomblets.", (s) => { add(s, "grenade", "frags", 4); }, 2, has("grenade"));
  U(166, "Rapid Spin", "K", "common", "clock", "Minigun spins up 40% faster.", (s) => { add(s, "minigun", "spinup", 0.4); }, 2, has("minigun"));
  U(167, "Flywheel", "K", "uncommon", "gear", "Minigun stays spun up for 2 seconds after you stop firing.", (s) => { add(s, "minigun", "spinHold", 2); }, 1, has("minigun"));
  U(168, "Plasma Inflator", "K", "common", "size", "+30% Plasma Cannon orb size.", (s) => { add(s, "plasma", "size", 0.3); }, 3, has("plasma"));
  U(169, "Plasma Detonator", "K", "uncommon", "bomb", "Plasma orb blasts are 50 units larger and deal 50% more damage.", (s) => { add(s, "plasma", "blast", 1); }, 2, has("plasma"));
  U(170, "Quick Charge", "K", "common", "bolt", "Particle Cannon ramps up 50% faster and Railgun fires 15% faster.", (s) => { add(s, "particle", "charge", 0.5); add(s, "rail", "rate", 0.15); }, 3, has("rail", "particle"));

  /* ---------- L. Legendary ---------- */
  U(171, "OVERDRIVE", "L", "legendary", "clock", "Destroying an elite robot or boss doubles your fire rate for 5 seconds.", (s) => { s.overdrive = 1; }, 1);
  U(172, "LAST STAND", "L", "legendary", "heart", "Below 30% health: +60% damage and take 30% less damage.", (s) => { s.lastStand = 1; }, 1);
  U(173, "MACHINE HUNTER", "L", "legendary", "gear", "+35% damage against all robots.", (s) => { s.vsMech += 0.35; }, 1);
  U(174, "CHAIN REACTION", "L", "legendary", "bomb", "Every destroyed robot explodes, damaging robots nearby. Blasts can chain.", (s) => { s.chainReaction = 1; }, 1);
  U(175, "ENERGY HARVESTER", "L", "legendary", "energyPurple", "Every kill adds 0.5 Pulse energy and 0.25 Nova energy.", (s) => { s.harvester = 1; }, 1);
  U(176, "TITAN SLAYER", "L", "legendary", "skull", "+60% damage to bosses and take 20% less damage from bosses.", (s) => { s.vsBoss += 0.6; s.bossRes = 0.2; }, 1);
  U(177, "BULLET STORM", "L", "legendary", "fan", "Every weapon fires 2 more projectiles per shot.", (s) => { s.extraProj += 2; }, 1);
  U(178, "PHANTOM CIRCUIT", "L", "legendary", "dodge", "15% chance to avoid incoming damage entirely.", (s) => { s.phantom = 0.15; }, 1);
  U(179, "NUCLEAR CORE", "L", "legendary", "atom", "Explosions deal 50% more damage and are 40% larger.", (s) => { s.nuclear = 1; }, 1, makesExplosions);
  U(180, "UNSTOPPABLE", "L", "legendary", "armor", "Take 50% less damage for 60 seconds after defeating a boss, and for 8 seconds after destroying an elite.", (s) => { s.unstoppable = 1; }, 1);

  /* ---------- M. Experimental ---------- */
  U(181, "Orbital Blades", "M", "rare", "orbit", "2 energy orbs circle you, damaging robots and blocking bullets.", (s) => { s.orbitals = 2; }, 1, (s) => s.orbitals === 0);
  U(182, "More Orbitals", "M", "uncommon", "orbit", "+1 orbiting energy orb.", (s) => { s.orbitals += 1; }, 4, (s) => s.orbitals > 0);
  U(183, "Orbital Edge", "M", "common", "orbit", "+40% orbiting orb damage.", (s) => { s.orbitalDmg += 0.4; }, 4, (s) => s.orbitals > 0);
  U(184, "Retaliation", "M", "uncommon", "ring", "When hit, fire 12 projectiles in all directions.", (s) => { s.counter = 1; }, 1);
  U(185, "Combat Barrier", "M", "rare", "barrier", "Every 20 seconds, a barrier blocks all damage for 3 seconds.", (s) => { s.barrier = 1; }, 1);
  U(186, "Barrier Extender", "M", "uncommon", "barrier", "Combat Barrier lasts 1.5 seconds longer.", (s) => { s.barrierDur += 1.5; }, 3, (s) => s.barrier > 0);
  U(187, "Reactive Explosive", "M", "uncommon", "bomb", "When hit, unleash an explosion around you (120 radius).", (s) => { s.explosiveCounter = 1; }, 1);
  U(188, "Tractor Beam", "M", "common", "magnet", "+40% pickup attraction distance.", (s) => { s.magnet += 0.4; }, 4);
  U(189, "Turret Stance", "M", "uncommon", "fist", "+25% damage after standing still for half a second.", (s) => { s.stillDmg += 0.25; }, 2);
  U(190, "Kinetic Rounds", "M", "common", "boot", "+12% damage while moving.", (s) => { s.moveDmg += 0.12; }, 3);
  U(191, "Pulse Afterglow", "M", "uncommon", "pulse", "+30% damage for 5 seconds after using Medium Pulse.", (s) => { s.postPulseDmg += 0.3; }, 2);
  U(192, "Nova Afterglow", "M", "uncommon", "nova", "+50% damage for 8 seconds after using Super Nova.", (s) => { s.postNovaDmg += 0.5; }, 2);
  U(193, "Long Barrel", "M", "common", "speed", "+20% weapon range.", (s) => { s.range += 0.2; }, 4);
  U(194, "Ammo Belt", "M", "uncommon", "mag", "+40% magazine size.", (s) => { s.magSize += 0.4; }, 3);
  U(195, "Quick Draw", "M", "common", "reload", "Swap weapons 50% faster.", (s) => { s.swapSpeed += 0.5; }, 2, (s) => s.weapons.length >= 2);
  U(196, "First Strike", "M", "common", "crit", "+40% damage to enemies at full health.", (s) => { s.fullHpEnemyDmg += 0.4; }, 3);
  U(197, "Executioner", "M", "common", "skull", "+30% damage to enemies below 35% health.", (s) => { s.lowHpEnemyDmg += 0.3; }, 3);
  U(198, "Secondary Detonation", "M", "rare", "bomb", "Explosions trigger a second, smaller blast at 50% damage.", (s) => { s.extraExplosion = 1; }, 1, makesExplosions);
  U(199, "Lingering Effects", "M", "uncommon", "clock", "Burn, poison, slow, freeze and stun effects you apply last 40% longer.", (s) => { s.statusDur += 0.4; }, 3);
  U(200, "Battle Ready", "M", "uncommon", "dice", "At the start of each level, gain a random combat bonus for 20 seconds.", (s) => { s.levelBonus = 1; }, 1);

  /* ---------- New weapons and evolutions ---------- */
  const TIER_RARITY = ["common", "uncommon", "rare", "epic", "legendary"];
  for (const id of Object.keys(M.WEAPONS)) {
    const w = M.WEAPONS[id];
    if (w.tier > 0) {
      list.push({
        id: "w_" + id, weapon: id, name: w.name, cat: "W", rarity: TIER_RARITY[w.tier], icon: "gun",
        desc: `New weapon. ${w.desc} Switch weapons with Q / E or the mouse wheel.`,
        fx: (s) => { if (!s.weapons.includes(id)) s.weapons.push(id); s.newWeapon = id; },
        max: 1, req: (s) => !s.weapons.includes(id),
      });
    }
    list.push({
      id: "v_" + id, weapon: id, name: w.evo.name, cat: "V", rarity: "epic", icon: "evo",
      desc: `Evolves your ${w.name}. ${w.evo.desc}`,
      fx: (s) => { s.evolved[id] = true; },
      max: 1, minPicks: 12, req: (s) => s.weapons.includes(id) && !s.evolved[id],
    });
  }

  /* ---------- Fallbacks: only offered once a very long run has maxed almost everything ---------- */
  const fallback = (id, name, cat, icon, desc, fx) => list.push({ id, name, cat, rarity: "rare", icon, desc, fx, max: Infinity, fallback: true });
  fallback("f_power", "Veteran Firepower", "B", "crosshair", "+6% damage with all weapons. Can be taken any number of times.", (s) => { s.dmg += 0.06; });
  fallback("f_armor", "Veteran Toughness", "A", "heartPlus", "+15 max health (and heal 15). Can be taken any number of times.", (s) => { s.maxHp += 15; s.healNow += 15; });
  fallback("f_speed", "Veteran Trigger", "C", "clock", "+5% fire rate. Can be taken any number of times.", (s) => { s.fireRate += 0.05; });

  M.UPGRADE_CATEGORIES = CATEGORIES;
  M.UPGRADES = list;
  M.UPGRADE_BY_ID = {};
  for (const u of list) M.UPGRADE_BY_ID[u.id] = u;
})(window.MVM);
