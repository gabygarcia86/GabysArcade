/* World 3: CPU Core. See tools/README.md for the level kit. */
export const LEVELS = {
  "11": {
    par: 140, make(k) {
      k.size(88, 62, 14).use("cpu_lid", "cpu_copper", "cpu_die");
      k.island(3, 42, 13, 12, 4, "cpu_lid", 3).at(6, 48).pip(10, 45, ["The core is at 96 degrees. Celsius. I checked twice.", "Vents hiss before they fire. So do I.", "Coolant is friendly. Orange stuff is not coolant."]).dress("transistor", [[5, 44], [14, 44]]).prop("coolant_tank", 13, 52).bits(9, 49, 15, 49, 4);
      // The solder lake
      k.floor(16, 34, 30, 25, 1, "cpu_hot", 1).liquid(16, 34, 30, 25, 2.4, 2, [0.35, -0.2]).light(24, 46, 4, [1.5, 0.6, 0.15], 8).light(38, 42, 4, [1.5, 0.6, 0.15], 8);
      const rock = (x, y, w, d, z) => k.block(x, y, w, d, 0, z, "cpu_die"); rock(17, 47, 3, 3, 4); rock(22, 46, 3, 3, 4); rock(27, 48, 4, 4, 4); k.vent(23, 47).vent(28, 49, { phase: 1.2 }).foe("spark", 30, 45, { z: 4, path: [[0, 0], [-6, 0]] });
      rock(26, 42, 3, 3, 4.5); rock(22, 38, 4, 3, 5); k.disk(1, 23, 39).vent(27, 43, { phase: 0.6 }).plat(32, 48, 4, 2, 2, [[4, 0, 0], [4, -5, 0]], { speed: 2, mat: "cpu_copper" }); rock(37, 39, 8, 4, 4.5); k.foe("heat_sinker", 40, 41).bits(33, 48, 36, 45, 4, 4.6).item("energy", 38, 39); rock(30, 54, 3, 3, 3.5); k.disk(2, 31, 55).item("fragment", 32, 56);
      // The coolant station
      k.block(47, 33, 14, 14, 0, 4.5, "cpu_lid").wall(47, 32, 14, 1, 4.5, 3).check(48, 41).cut(51, 36, 6, 6, 3.5, 4.5).liquid(51, 36, 6, 6, 4.3, 1, [0.2, 0.1]).dress("coolant_tank", [[49, 34], [59, 34], [59, 45]]).foe("web_crawler", 55, 44).foe("overclocker", 58, 39).item("heart", 53, 38).crates([[48, 45], [49, 45]]).light(54, 39, 6, [0.3, 0.9, 1.5], 6).bits(50, 43, 58, 43, 5);
      // The furnace hall: vents in a rhythm. The button on the balcony turns them off
      k.cut(53, 32, 4, 1, 4.5, 9).ramp(53, 32, 4, 3, 4.5, "N", "cpu_lid").block(46, 14, 22, 16, 0, 6, "cpu_hot").wall(46, 12, 22, 2, 6, 4).wall(45, 12, 1, 18, 6, 3).dress("furnace", [[49, 15], [54, 15], [59, 15], [64, 15]]).dress("smokestack", [[47, 20], [47, 26]]);
      for (let y = 0; y < 4; y++) for (let x = 0; x < 6; x++) if ((x + y) % 2 === 0) k.vent(50 + x * 3, 18 + y * 3, { phase: ((x + y * 2) % 4) * 0.65, off2: "cool" }); k.foes("heat_sinker", [[58, 22], [63, 27]]).foe("spark", 52, 24).bits(50, 21, 66, 21, 7).light(56, 18, 8, [1.6, 0.6, 0.2], 7);
      k.stairs(44, 27, 3, 3, 6, "W", "cpu_copper").cut(45, 27, 1, 3, 6.5, 10).floor(37, 26, 5, 5, 7.5, "cpu_copper", 2).button("cool", 38, 27, "blue").sign(41, 26, "EMERGENCY COOLING. Press once. Say thank you.").foe("overclocker", 39, 29).item("armor", 40, 30);
      k.ramp(68, 21, 4, 2, 6, "E", "cpu_lid").floor(70, 18, 12, 10, 7, "cpu_lid", 3).wall(70, 17, 12, 1, 7, 3).check(71, 25).exit(79, 22).dress("transistor", [[71, 18], [81, 18]]).foe("web_crawler", 75, 21).prop("clock_tower", 76, 18).light(79, 22, 9.5, [1, 0.8, 0.4], 5).crates([[73, 26], [74, 26]]);
      k.drop(75, 29, 6.5, 2, 2).drop(75, 32, 6, 2, 2).floor(73, 35, 6, 5, 5, "cpu_copper", 1).disk(3, 76, 38).secret(73, 35, 6, 5, "The Cool Corner").prop("coolant_tank", 74, 36).item("star", 78, 36);
    },
  },
  "12": {
    par: 150, env: { sun: [1.15, 0.95, 0.8], back: [[0.22, 0.12, 0.08], [0.06, 0.025, 0.03], [1, 0.75, 0.35]] }, make(k) {
      k.size(84, 80, 22).use("cpu_copper", "cpu_pins", "cpu_die");
      // Two cliffs with everything between them ticking
      k.island(3, 62, 12, 13, 3, "cpu_copper", 3).at(6, 70).pip(10, 66, ["Clock Speed Canyon. Four billion ticks a second.", "We slowed it down for visitors.", "The hammers shake before they drop. Walk when they rise."]).prop("clock_tower", 6, 63).bits(9, 70, 14, 70, 4);
      k.floor(15, 66, 20, 7, 3, "cpu_pins", 2.5).wall(15, 64, 20, 2, 3, 4).crusher(18, 66, 3, 7, 3).crusher(23, 66, 3, 7, 3, { phase: 0.9 }).crusher(28, 66, 3, 7, 3, { phase: 1.8 }).bits(16, 69, 33, 69, 8).foe("web_crawler", 33, 68);
      k.floor(35, 62, 9, 12, 3.5, "cpu_copper", 3).check(37, 71).gun(3, 41, 64).light(41, 64, 6, [1, 0.6, 1.5], 5).foe("overclocker", 42, 70).foe("web_crawler", 39, 67).sign(36, 63, "Wide blasts push things. Edges are things too.").prop("gear", 40, 62).item("heart", 43, 73);
      k.floor(36, 75, 4, 4, 2.5, "cpu_pins", 1).disk(1, 38, 77);
      // First crossing, going up: platforms in time with each other
      k.plat(45, 66, 3.5, 3, 3, [[5, 0, 0]], { speed: 2.6, wait: 0.5, mat: "cpu_pins" }).plat(56, 66, 3.5, 3, 3, [[-3, 0, 0], [-3, 0, 2.5]], { speed: 2.4, wait: 0.5, phase: 1.2, mat: "cpu_pins" }).bits(46, 67, 52, 67, 4, 4.2);
      k.block(58, 54, 14, 16, 0, 6, "cpu_die").wall(72, 52, 2, 18, 0, 10).check(60, 67).foes("heat_sinker", [[66, 64]]).foe("spark", 64, 58, { path: [[0, 0], [5, 0], [5, 6], [0, 6]] }).dress("resistor", [[60, 55], [64, 55]]).prop("gear", 69, 55).crates([[70, 68], [70, 67], [69, 68]]).bits(62, 62, 62, 56, 5);
      k.floor(74, 58, 5, 5, 6, "cpu_pins", 1).crack(72, 59, 2, 2, 6, 1.5).disk(2, 76, 60).item("fragment", 78, 62).secret(74, 58, 5, 5, "Between Two Ticks").light(76, 60, 8, [1.4, 1, 0.4], 4);
      // The second crossing: hammers over a narrow bridge
      k.floor(60, 47, 4, 7, 6.5, "cpu_copper", 1).floor(38, 47, 22, 4, 6.5, "cpu_copper", 1.5).crusher(54, 47, 2, 4, 6.5, { period: 2.2 }).crusher(49, 47, 2, 4, 6.5, { period: 2.2, phase: 0.7 }).crusher(44, 47, 2, 4, 6.5, { period: 2.2, phase: 1.4 }).bits(40, 49, 58, 49, 8).item("armor", 52, 47);
      k.block(18, 38, 20, 14, 0, 7, "cpu_die").wall(18, 36, 20, 2, 7, 5).cut(24, 36, 4, 2, 7, 12).floor(24, 36, 4, 2, 7, "cpu_die", 7).wall(16, 36, 2, 16, 0, 11).check(35, 49).foes("overclocker", [[24, 44]]).foe("web_crawler", 30, 41).foe("heat_sinker", 21, 48).dress("gear", [[22, 38], [28, 38], [34, 38]]).crates([[19, 39], [20, 39], [19, 40]]).chest(36, 39, ["bits", "energy"]);
      // The big wheel: a circle of platforms around the clock tower
      k.block(29, 27, 3, 3, 0, 9, "cpu_pins").prop("clock_tower", 30, 28, { z: 9 }); for (let i = 0; i < 4; i++) k.plat(...[[24, 32], [35, 32], [35, 22], [24, 22]][i], 7.5, 3, 3, [1, 2, 3].map((j) => { const P = [[24, 32], [35, 32], [35, 22], [24, 22]], a = P[i], b = P[(i + j) % 4]; return [b[0] - a[0], b[1] - a[1], 0]; }), { loop: true, speed: 2.7, wait: 0.35, mat: "cpu_pins" }); k.bits(26, 33, 36, 33, 5, 8.4).bits(36, 32, 36, 24, 4, 8.4);
      k.floor(24, 14, 14, 7, 8, "cpu_copper", 3).wall(24, 12, 14, 2, 8, 4).foe("overclocker", 28, 17).foe("spark", 34, 17).check(26, 19).floor(12, 24, 9, 6, 8, "cpu_pins", 1).disk(3, 14, 26).foe("web_crawler", 17, 27).floor(21, 22, 2, 4, 8, "cpu_copper", 1);
      k.crusher(38, 15, 3, 4, 8, { period: 2.4 }).floor(38, 15, 3, 4, 8, "cpu_pins", 1.5).floor(41, 13, 12, 9, 8, "cpu_copper", 3).wall(41, 12, 12, 1, 8, 4).exit(49, 17).dress("transistor", [[42, 13], [52, 13]]).foe("heat_sinker", 45, 19).light(49, 17, 10.5, [1.3, 0.9, 0.4], 5);
    },
  },
  "13": {
    par: 170, env: { sun: [1.05, 0.85, 0.7], ambient: [0.27, 0.17, 0.2], back: [[0.16, 0.08, 0.08], [0.05, 0.015, 0.03], [1, 0.45, 0.25]] }, make(k) {
      k.size(92, 72, 18).use("cpu_factory", "cpu_lid", "cpu_die");
      k.floor(3, 52, 11, 13, 3, "cpu_factory", 3).wall(3, 50, 11, 2, 3, 5).at(6, 59).pip(10, 56, ["The factory makes heat. It used to make sense.", "Belts, hammers, lasers. Health and safety left last year.", "Follow the belts. Then stop following the belts."]).dress("smokestack", [[4, 52], [12, 52]]).bits(9, 60, 13, 60, 3);
      // Line one: with the belt, under the hammers
      k.floor(14, 54, 34, 9, 3, "cpu_factory", 3).wall(14, 52, 34, 2, 3, 5).belt(14, 57, 32, 4, "E", 3, 2.4).crusher(19, 57, 2, 4, 3, { period: 2.8 }).crusher(26, 57, 2, 4, 3, { period: 2.8, phase: 1 }).crusher(33, 57, 2, 4, 3, { period: 2.8, phase: 2 }).crates([[23, 58], [30, 59], [37, 58], [37, 59]]).crates([[23, 59]], { type: "bomb" }).foe("web_crawler", 40, 55).foe("overclocker", 44, 61).bits(16, 61, 44, 61, 9).dress("furnace", [[18, 55], [28, 55], [38, 55]]);
      k.floor(48, 53, 9, 11, 3, "cpu_lid", 3).check(50, 61).foe("heat_sinker", 54, 56).item("heart", 55, 62).floor(49, 65, 4, 4, 2, "cpu_factory", 1).disk(1, 51, 67).crates([[49, 65]]);
      // Line two: one floor up, against the belt, with lasers
      k.plat(53, 49, 3, 3, 3, [[0, 0, 3.5]], { speed: 2, mat: "cpu_lid" }).block(16, 38, 41, 10, 0, 6.5, "cpu_factory").wall(16, 36, 41, 2, 6.5, 4.5).cut(17, 36, 3, 2, 6.5, 11).belt(20, 41, 32, 4, "E", 6.5, 2).laser(47, 41, 47, 44, { on: 1.2, off: 1.6 }).laser(40, 41, 40, 44, { on: 1.2, off: 1.6, phase: 0.9 }).laser(33, 41, 33, 44, { on: 1.2, off: 1.6, phase: 1.8, tall: true }).foes("spark", [[43, 46, {}]]).foe("overclocker", 28, 46).foe("heat_sinker", 36, 39).foe("web_crawler", 22, 39).bits(24, 43, 50, 43, 9).crates([[30, 39], [31, 39], [30, 40]], { type: "steel" }).crates([[31, 40]], { type: "bomb" }).item("energy", 30, 38, 6.5).dress("gear", [[26, 38], [44, 38], [50, 38]]);
      k.check(18, 46).button("line", 18, 40, "red").sign(20, 47, "Line three needs power. The red button gives it power. That's how buttons work.").floor(9, 40, 6, 6, 6.5, "cpu_lid", 1.5).disk(2, 11, 42).floor(15, 42, 1, 2, 6.5, "cpu_lid", 1.5);
      // Line three: the gantry in the roof
      k.plat(17, 33, 6.5, 3, 3, [[0, 0, 4.5]], { speed: 2.2, need: "line", mat: "cpu_lid" }).floor(16, 24, 9, 8, 11, "cpu_lid", 1.5).foe("overclocker", 21, 27).floor(25, 26, 12, 3, 11, "cpu_factory", 1).belt(25, 26, 12, 3, "W", 11, 1.8).glitch(31, 27, [[0, 0], [-5, 0], [5, 0]], { speed: 2.4 }).bits(26, 27, 36, 27, 5).block(37, 22, 12, 11, 4, 11, "cpu_die").check(39, 31).wall(37, 20, 12, 2, 11, 4).foe("heat_sinker", 43, 27).foe("spark", 46, 30).dress("smokestack", [[38, 22], [47, 22]]).crates([[45, 23], [46, 23], [45, 24]]).item("armor", 48, 32);
      k.drop(50, 26, 11, 2, 3).drop(53, 26, 11.5, 2, 3).drop(56, 26, 12, 2, 3).floor(59, 22, 13, 11, 12, "cpu_lid", 3).wall(59, 20, 13, 2, 12, 4).arena("shift", 59, 22, 13, 11, [[["web_crawler", 62, 25], ["web_crawler", 69, 29]], [["overclocker", 62, 29], ["heat_sinker", 68, 25]]], { loot: "heart" }).exit(69, 27).light(66, 27, 15, [1.4, 0.7, 0.3], 7).prop("furnace", 65, 23); k.goal.hidden = "shift";
      k.floor(62, 35, 5, 4, 11, "cpu_factory", 1).disk(3, 64, 37).item("fragment", 66, 36).secret(62, 35, 5, 4, "The Night Shift").portal(35, 23, "s3").floor(33, 21, 4, 4, 12, "cpu_lid", 1).item("star", 33, 24);
    },
  },
  "14": {
    par: 130, env: { sun: [1.3, 0.8, 0.55], ambient: [0.36, 0.15, 0.13], back: [[0.32, 0.08, 0.04], [0.14, 0.02, 0.01], [1, 0.5, 0.1]], fogZ: -30 }, deep: false, make(k) {
      k.size(56, 78, 40).use("cpu_hot", "cpu_lid", "cpu_die");
      // Thermal runaway: the solder rises, and there's only one way: up and back
      k.rise({ from: -1, to: 26.5, speed: 0.34, kind: 2 });
      const tier = (i) => ({ y: 64 - i * 6, z: 3 + i * 2.5 }), slab = (i, x, w, m = "cpu_hot", d = 4, dz = 0) => k.block(x, tier(i).y, w, d, Math.max(0, tier(i).z - 6), tier(i).z + dz, m);
      slab(0, 6, 40, "cpu_lid", 8); k.at(9, 69).pip(13, 67, ["The good news: I found the thermostat.", "The bad news: it's at the top. The solder is not staying at the bottom.", "GO UP."]).check(15, 70).bits(18, 68, 38, 68, 8).foe("web_crawler", 30, 67).crates([[26, 65], [27, 65]]).dress("resistor", [[20, 65], [34, 70]]);
      k.stairs(38, 65, 4, 4, 3, "N", "cpu_lid"); slab(1, 8, 36); k.vent(30, 59, { phase: 0.4 }).vent(24, 60, { phase: 1.2 }).foe("heat_sinker", 20, 60).bits(12, 60, 34, 60, 8).dress("furnace", [[14, 59]]);
      k.spring(10, 58, 11.5).disk(1, 6, 57, 7).floor(5, 56, 2, 3, 6.5, "cpu_copper", 1); slab(2, 8, 15); slab(2, 25, 9); slab(2, 36, 8); k.check(18, 54).foe("spark", 28, 53).crates([[38, 53], [39, 53]]).bits(20, 54, 40, 54, 7, 8.6, 0);
      k.floor(40, 51, 4, 1, 9, "cpu_lid", 1).floor(40, 50, 4, 1, 9.5, "cpu_lid", 1); slab(3, 12, 32); k.crusher(33, 46, 2, 4, 10.5).crusher(26, 46, 2, 4, 10.5, { phase: 1.1 }).foe("overclocker", 20, 47).bits(16, 48, 38, 48, 7);
      k.plat(9, 46, 10.5, 3, 3, [[0, -5, 2.5]], { speed: 2.4, wait: 0.4, mat: "cpu_lid" }); slab(4, 12, 9); slab(4, 23, 6, "cpu_lid"); slab(4, 31, 13); k.check(15, 41).item("heart", 26, 41).foe("heat_sinker", 38, 42).bits(22, 42, 31, 42, 4, 13.8).fan(43, 38, 3.4, 13).floor(43, 38, 2, 5, 13, "cpu_lid", 1);
      slab(5, 26, 18); slab(5, 8, 14); k.foe("web_crawler", 32, 35).belt(26, 34, 16, 4, "E", 15.5, 2.2).bits(28, 36, 40, 36, 5).drop(22, 35, 15.5, 2, 2).drop(24, 35, 15.5, 2, 2).foe("overclocker", 13, 36).disk(2, 5, 36, 16).floor(4, 34, 3, 4, 15.5, "cpu_copper", 1);
      k.spring(10, 34, 11.5); slab(6, 8, 10); slab(6, 22, 4, "cpu_lid"); slab(6, 30, 4, "cpu_lid"); slab(6, 38, 8); k.check(12, 30).phase(0, 18, 29, 18, 3, 3).phase(1, 26, 29, 18, 3, 3).phase(0, 34, 29, 18, 3, 3).foe("spark", 41, 30).bits(20, 30, 38, 30, 6, 19);
      k.plat(43, 25, 18, 3, 3, [[0, -2, 2.5]], { speed: 2.2, wait: 0.4, mat: "cpu_lid" }); slab(7, 14, 28); k.vent(20, 23, { phase: 0.3 }).vent(25, 24, { phase: 1 }).vent(30, 23, { phase: 1.7 }).foe("heat_sinker", 34, 24).bits(18, 24, 38, 24, 7).stairs(14, 23, 4, 4, 20.5, "N", "cpu_lid"); slab(8, 14, 9, "cpu_hot", 4, 0); slab(8, 25, 4, "cpu_lid"); slab(8, 31, 4, "cpu_lid"); slab(8, 37, 8);
      k.check(20, 17).item("armor", 27, 17).foe("overclocker", 42, 18).bits(24, 17, 36, 17, 5, 23.8).disk(3, 48, 17).floor(47, 16, 3, 3, 23, "cpu_copper", 1).item("fragment", 49, 18).secret(47, 16, 3, 3, "The Thermostat's Spare Battery");
      k.floor(39, 13, 4, 3, 24, "cpu_lid", 1).floor(33, 11, 5, 3, 25, "cpu_lid", 1).block(14, 6, 18, 8, 18, 26, "cpu_lid").wall(14, 4, 18, 2, 26, 4).exit(18, 10).check(29, 11).prop("clock_tower", 24, 7).dress("coolant_tank", [[15, 7], [30, 7]]).bits(20, 11, 28, 11, 5).light(18, 10, 28.5, [0.4, 0.9, 1.6], 5);
    },
  },
  "15": {
    par: 190, env: { sun: [0.95, 0.95, 0.75], ambient: [0.17, 0.22, 0.17], sky: [0.32, 0.45, 0.35], back: [[0.03, 0.14, 0.08], [0.01, 0.04, 0.03], [0.4, 1, 0.45]], fog: [0.02, 0.07, 0.04] }, make(k) {
      k.size(76, 70, 16).use("cpu_die", "cpu_pins", "cpu_lid");
      k.island(3, 52, 12, 12, 3, "cpu_die", 3).at(6, 58).pip(10, 55, ["It speaks only in ones and zeros.", "I translated its last message. It says: GRRR.", "When the floor starts blinking, stand on the part that doesn't."]).bits(9, 58, 14, 58, 4).prop("gear", 6, 53);
      k.crusher(16, 56, 2, 4, 3).floor(15, 56, 6, 4, 3, "cpu_pins", 2).floor(21, 52, 9, 11, 3.5, "cpu_die", 3).foe("web_crawler", 26, 55).foe("overclocker", 27, 60).crates([[22, 53], [23, 53]]).item("armor", 28, 61).floor(23, 64, 3, 3, 2.5, "cpu_pins", 1).disk(1, 24, 65).wall(21, 51, 9, 1, 3.5, 2);
      k.spring(29, 53, 11.5).floor(31, 49, 4, 4, 6, "cpu_lid", 1).disk(2, 33, 50).plat(31, 56, 3.5, 3, 3, [[4, 0, 1.5]], { speed: 2, mat: "cpu_lid" }).floor(39, 52, 9, 10, 5, "cpu_die", 3).check(41, 59).item("heart", 46, 60).item("energy", 46, 53).crates([[40, 53], [40, 54]]).foe("spark", 44, 55).sign(47, 57, "01000100 01010101 01000011 01001011!");
      // The arena: a solid middle, and a ring that isn't always there
      k.stairs(42, 51, 4, 2, 5, "N").floor(41, 45, 6, 4, 6, "cpu_lid", 2).gate("boss", 41, 44, 6, 1, 6, 1.5, { lock: true }).floor(41, 44, 6, 1, 6, "cpu_lid", 2).floor(33, 20, 22, 24, 6, "cpu_die", 3).boss("binary_beast", 44, 31, 9.5).wall(33, 18, 22, 2, 6, 3);
      for (let i = 0; i < 5; i++) { k.phase(i % 2, 55, 21 + i * 4.4 | 0, 6, 4, 3).phase((i + 1) % 2, 29, 21 + i * 4.4 | 0, 6, 4, 3); } k.dress("transistor", [[34, 21], [53, 21]]).light(44, 31, 9.5, [0.5, 1.4, 0.6], 7);
      k.floor(61, 30, 4, 4, 6.5, "cpu_pins", 1).disk(3, 63, 31).item("fragment", 62, 33);
    },
  },
  s3: {
    par: 100, plain: true, env: { sun: [0.9, 0.9, 0.9], ambient: [0.28, 0.28, 0.3], sky: [0.45, 0.45, 0.47], fog: [0.02, 0.02, 0.02], back: [[0, 0, 0.35], [0, 0, 0.18], [0.75, 0.75, 0.75]], kind: 0 }, make(k) {
      k.size(70, 56, 16).use("steel", "steel", "steel");
      // Safe mode: 16 colors, no enemies, no excuses
      k.floor(3, 40, 8, 8, 3, "steel", 2).at(5, 44).sign(8, 41, "SAFE MODE. Only the most necessary floor has been loaded.").bits(7, 44, 10, 44, 3);
      const steps = [[13, 43, 3], [16, 42, 3.5], [19, 40, 4], [19, 37, 4.5], [22, 35, 5], [25, 35, 5], [28, 35, 5.5], [31, 37, 5.5]]; for (const [x, y, z] of steps) k.floor(x, y, 2, 2, z, "steel", 0.5).bits(x, y, x + 1, y + 1, 2);
      k.floor(34, 34, 7, 7, 6, "steel", 2).check(36, 39).item("heart", 39, 35).laser(37, 34, 37, 40, { on: 1.2, off: 1.5 }).floor(42, 40, 1, 1, 5.5, "steel", 0.5).floor(44, 42, 1, 1, 5.5, "steel", 0.5).floor(46, 44, 4, 4, 5, "steel", 1).disk(1, 48, 46);
      for (const [x, y, z] of [[42, 34, 6.5], [44, 32, 7], [44, 29, 7.5], [46, 27, 8], [49, 27, 8]]) k.drop(x, y, z, 2, 2, { hold: 0.8, mat: "steel" }).bits(x, y, x + 1, y + 1, 2, z + 0.4); k.floor(38, 26, 5, 4, 8, "steel", 1).disk(2, 39, 27).crates([[41, 28]], { type: "bits" });
      k.plat(52, 26, 8, 2, 2, [[4, 0, 0], [4, -6, 1.5]], { speed: 2.4, mat: "steel" }).floor(55, 10, 10, 9, 9.5, "steel", 2).exit(62, 13).chest(57, 11, ["bits", "bits", "life"]).item("heart_max", 59, 11).item("fragment", 64, 17).floor(50, 13, 3, 3, 9, "steel", 1).disk(3, 51, 14).check(57, 17);
    },
  },
};
