/* World 4: Motherboard Madness. See tools/README.md for the level kit. */
export const LEVELS = {
  "16": {
    par: 190, make(k) {
      k.size(92, 76, 16).use("mb_pcb", "mb_slot", "mb_cap");
      k.island(3, 50, 13, 13, 3, "mb_pcb", 3).at(7, 57).pip(10, 54, ["Welcome to Circuit City! Population: electricity.", "Somebody pulled the plug on the north gate. There are three generators.", "Any order. The city isn't going anywhere. It's soldered down."]).dress("capacitor", [[5, 51], [13, 51]]).prop("coil", 5, 61).bits(10, 57, 15, 57, 4);
      k.ramp(16, 55, 4, 4, 3, "E").floor(20, 52, 12, 9, 5, "mb_pcb", 4).wall(20, 51, 4, 1, 5, 2).foe("phisher", 27, 57).crates([[30, 59], [31, 59], [31, 58]]).dress("jumper", [[21, 53], [31, 53]]).bits(21, 57, 29, 57, 5).floor(25, 46, 4, 6, 5, "mb_slot", 2).bits(27, 51, 27, 46, 4);
      // The square in the middle
      k.floor(22, 30, 24, 16, 5, "mb_pcb", 4).wall(22, 28, 24, 2, 5, 3.5).cut(32, 28, 4, 2, 5, 9).floor(32, 28, 4, 2, 5, "mb_slot", 3).gate("power", 32, 28, 4, 1, 5, 3).sign(30, 31, "NORTH GATE. Closed until all three generators run. Thank you for your impedance.").check(34, 41).dress("heatsink", [[24, 32], [43, 32]]).prop("cmos_battery", 38, 37).foe("rogue_av", 40, 36).foe("trojan_minion", 27, 34).light(34, 36, 8, [0.5, 1.3, 0.5], 7).crates([[23, 44], [24, 44], [23, 43]]).item("heart", 44, 44);
      // West: capacitor steps between two coils
      k.block(18, 37, 2, 2, 0, 5.5, "mb_cap").block(14, 36, 2, 3, 0, 6, "mb_cap").floor(4, 32, 8, 10, 6.5, "mb_slot", 3).wall(4, 30, 8, 2, 6.5, 3).tesla(8, 38, { r: 2.4, on: 0.9, off: 1.9 }).button("power", 5, 36, "red").foe("rogue_av", 6, 34).item("energy", 10, 41).bits(18, 38, 9, 40, 5).dress("capacitor", [[5, 32], [10, 32]]).light(6, 36, 9, [1.5, 0.5, 0.4], 4);
      k.block(15, 42, 2, 2, 0, 4.5, "mb_cap").floor(12, 45, 5, 4, 3.5, "mb_cap", 1).disk(1, 13, 47).crates([[15, 46]]);
      // East: down into the slots, between the cards
      k.ramp(49, 37, 4, 4, 3, "W").floor(50, 33, 19, 13, 3, "mb_slot", 3).dress("pci_card", [[55, 35], [61, 35], [66, 35]]).wall(56, 33, 1, 8, 3, 2.5).wall(62, 38, 1, 8, 3, 2).laser(56, 41, 56, 45, { on: 1.2, off: 1.6 }).laser(62, 33, 62, 37, { on: 1.2, off: 1.6, phase: 1.2 }).foe("usb_worm", 59, 42).foe("phisher", 66, 42).button("power", 67, 37, "red").bits(52, 39, 58, 44, 5).bits(60, 35, 66, 36, 4).light(66, 38, 6, [1.5, 0.5, 0.4], 4).crates([[52, 34], [53, 34]], { type: "steel" });
      k.crack(65, 46, 3, 1, 3, 2, "mb_slot").floor(64, 46, 5, 5, 3, "mb_slot", 2).wall(64, 46, 1, 5, 3, 1.5).crack(65, 46, 3, 1, 3, 2, "mb_slot").disk(2, 67, 49).item("fragment", 65, 50).secret(64, 47, 5, 4, "Slot 7");
      // North-east: up the capacitors
      k.plat(47, 31, 5, 3, 3, [[4, 0, 1.5]], { speed: 1.9, mat: "mb_usb" }).floor(55, 26, 5, 6, 6.5, "mb_pcb", 2).foe("trojan_minion", 57, 28).block(61, 25, 3, 3, 0, 7.5, "mb_cap").block(65, 22, 3, 3, 0, 8.5, "mb_cap").floor(69, 17, 10, 9, 9, "mb_slot", 3).wall(69, 15, 10, 2, 9, 3).tesla(74, 22, { r: 2.2 }).foe("rogue_av", 76, 20).button("power", 77, 18, "red").item("armor", 70, 24).check(70, 20).dress("coil", [[71, 18], [74, 18]]).bits(62, 26, 66, 23, 3).light(76, 19, 11, [1.5, 0.5, 0.4], 4);
      k.floor(81, 20, 3, 3, 10, "mb_cap", 1).floor(80, 14, 5, 4, 11.5, "mb_pcb", 1).disk(3, 83, 15).item("star", 81, 15).dress("jumper", [[84, 17]]);
      // The tower in the north
      k.stairs(32, 27, 4, 2, 5, "N").floor(25, 10, 18, 16, 6, "mb_bios", 4).wall(25, 8, 18, 2, 6, 5).check(34, 24).arena("tower", 25, 10, 18, 13, [[["trojan_minion", 28, 14], ["phisher", 39, 14]], [["wall_breaker", 34, 13]]], { loot: "heart" }).exit(34, 13).dress("capacitor", [[26, 11], [41, 11]]).light(34, 14, 9, [0.5, 1.3, 0.6], 7).bits(28, 21, 40, 21, 6); k.goal.hidden = "tower";
    },
  },
  "17": {
    par: 200, dark: 0.45, env: { sun: [0.62, 0.7, 0.6], ambient: [0.12, 0.2, 0.24], back: [[0.02, 0.07, 0.09], [0.005, 0.02, 0.03], [0.4, 0.8, 0.7]] }, make(k) {
      k.size(96, 80, 14).use("mb_usb", "mb_pcb", "mb_slot");
      const room = (x, y, w, d, z, m = "mb_usb") => k.floor(x, y, w, d, z, m, 3).wall(x, y - 2, w, 2, z, 4).wall(x - 2, y - 2, 2, d + 2, z, 4);
      // Station A
      room(5, 60, 14, 12, 3); k.at(8, 67).pip(12, 64, ["The USB Underground. Mind the gap. Also mind the worms.", "Step on a port and you come out of its twin.", "It never works on the first try? That's a myth. It's usually the third."]).dress("usb_plug", [[8, 61]]).bits(10, 67, 15, 67, 4).port("a", 17, 67).light(17, 67, 4.5, [0.4, 0.9, 1.6], 5).light(8, 66, 6, [0.9, 1, 0.8], 7);
      // Station B: cables over the drain
      room(34, 58, 24, 14, 3, "mb_pcb"); k.cut(40, 58, 12, 14, 2, 3).liquid(40, 58, 12, 14, 2.7, 4, [0.4, 0.1]); k.port("a", 36, 69).check(37, 65).foe("usb_worm", 36, 61); for (const [x, y, w, d] of [[41, 65, 3, 2], [45, 63, 2, 3], [48, 66, 3, 2], [42, 60, 2, 2], [46, 59, 2, 2]]) k.block(x, y, w, d, 0, 3.5, "mb_cable");
      k.disk(1, 47, 60).foe("phisher", 54, 62).foe("usb_worm", 55, 69).crates([[56, 58], [57, 58], [57, 59]]).port("b", 56, 65).light(56, 65, 5, [1.4, 0.7, 0.3], 5).light(45, 65, 4, [1, 0.2, 0.9], 6).bits(42, 66, 50, 67, 5);
      // Station C: the shaft, floor by floor, with the new weapon at the top
      room(72, 56, 16, 16, 2, "mb_slot"); k.port("b", 75, 69).check(77, 66).fan(84, 67, 3.6, 2).floor(80, 64, 6, 3, 4.5, "mb_pcb", 1).foe("rogue_av", 84, 65).floor(74, 62, 5, 3, 5, "mb_pcb", 1).laser(79, 62, 79, 64, { z: 5, on: 1.1, off: 1.6 }).plat(72, 58, 5, 2, 3, [[0, 0, 2.5]], { speed: 1.8, mat: "mb_cap" }).floor(75, 57, 12, 4, 7.5, "mb_usb", 1).foe("phisher", 82, 59).gun(4, 78, 58).light(78, 58, 9.5, [1.4, 0.5, 1.2], 5).sign(80, 57, "THE QUANTUM CLEANER. It has already hit something. Probably.").port("c", 86, 58).light(86, 58, 9, [0.6, 1.5, 0.5], 4).item("energy", 85, 70);
      // Station D: the locked line. The key hides in the side tunnel
      room(5, 30, 26, 14, 3); k.port("c", 7, 41).check(9, 38).wall(20, 28, 1, 8, 3, 3).wall(20, 38, 1, 6, 3, 1).cut(20, 36, 1, 2, 3, 7).block(20, 36, 1, 2, 0, 3, "mb_usb"); k.foe("usb_worm", 14, 33).foe("rogue_av", 16, 41).crates([[6, 31], [7, 31], [6, 32]]).glitch(16, 37, [[4, 0], [-6, 0]], { speed: 2.6 }).dress("usb_plug", [[12, 31]]).bits(11, 37, 26, 37, 7);
      k.floor(24, 44, 3, 4, 3, "mb_cable", 1).floor(22, 48, 8, 5, 3, "mb_slot", 2).item("usb_key", 28, 50, undefined, { id: "line" }).foe("trojan_minion", 24, 50).light(28, 50, 4.5, [1.4, 1.2, 0.3], 4).wall(31, 28, 1, 4, 3, 4).wall(26, 28, 5, 2, 3, 4).door("line", 27, 34).wall(22, 34, 4, 1, 3, 2.5).wall(28, 34, 3, 1, 3, 2.5).port("d", 26, 31).light(26, 31, 5, [0.4, 0.9, 1.6], 4);
      k.crack(5, 44, 4, 1, 3, 2).floor(5, 44, 4, 1, 3).floor(3, 45, 8, 6, 3, "mb_bios", 2).disk(2, 5, 48).portal(9, 48, "s4").item("fragment", 4, 50).secret(3, 45, 8, 6, "The Unused Port").light(9, 48, 4.5, [1, 0.5, 1.4], 4);
      // Station E: the express. Platforms on rails to the terminal
      room(46, 34, 10, 12, 4, "mb_slot"); k.port("d", 48, 43).check(50, 40).item("heart", 54, 36).foe("phisher", 53, 38); k.plat(57, 40, 4, 3, 3, [[7, 0, 0], [7, -7, 1]], { speed: 3, mat: "mb_usb" }).plat(68, 33, 5, 3, 3, [[7, 0, 0]], { speed: 3, phase: 1, mat: "mb_usb" }).glitch(66, 41, [[0, -3], [0, 2]], { z: 4.2, speed: 2 }).bits(59, 41, 64, 41, 4, 4.4).bits(69, 34, 76, 34, 5, 5.4);
      k.floor(79, 26, 13, 14, 5, "mb_pcb", 3).wall(79, 24, 13, 2, 5, 4).check(81, 36).arena("express", 79, 26, 13, 14, [[["usb_worm", 82, 29], ["usb_worm", 88, 36]], [["rogue_av", 82, 28], ["trojan_minion", 88, 30], ["usb_worm", 85, 37]]], { loot: "energy" }).exit(88, 30).dress("usb_plug", [[82, 27], [88, 27]]).light(88, 30, 7.5, [0.6, 1.3, 0.6], 6); k.goal.hidden = "express"; k.floor(83, 41, 3, 2, 4.5, "mb_cable", 1).floor(82, 44, 5, 4, 4, "mb_slot", 1).disk(3, 84, 46).item("star", 86, 47);
    },
  },
  "18": {
    par: 170, env: { sun: [0.95, 0.95, 1], sky: [0.38, 0.45, 0.6], back: [[0.05, 0.12, 0.22], [0.01, 0.03, 0.08], [0.6, 0.85, 1]] }, make(k) {
      k.size(84, 84, 22).use("mb_cap", "mb_pcb", "mb_slot");
      const cap = (cx, cy, r, z) => k.disc(cx, cy, r, z, "mb_cap", Math.max(1, z));
      k.island(3, 66, 13, 13, 3, "mb_pcb", 3).at(7, 73).pip(10, 70, ["These capacitors store a charge. Then they un-store it. All at once.", "Blue flicker means: in a moment, somewhere else is better.", "Jump on the springs. They have a lot of potential."]).dress("capacitor", [[4, 68], [13, 68]]).bits(9, 73, 15, 73, 4);
      // The round roofs: each with a tower that sparks in turn
      cap(20, 72, 3.2, 3.5); k.tesla(19.5, 71.5, { r: 2, on: 0.8, off: 2 }); cap(28, 71, 3.2, 4); k.tesla(27.5, 70.5, { r: 2, on: 0.8, off: 2, phase: 0.9 }); cap(36, 73, 3.4, 4.5); k.foe("rogue_av", 36, 73).bits(20, 74, 36, 75, 8);
      k.floor(33, 78, 4, 4, 3, "mb_slot", 1).disk(1, 35, 80);
      k.spring(37, 71, 12.5).block(33, 60, 10, 8, 0, 7, "mb_pcb").wall(33, 58, 10, 2, 7, 2).check(35, 65).foe("trojan_minion", 40, 62).crates([[33, 60], [34, 60], [33, 61]]).item("energy", 41, 66).dress("coil", [[38, 61]]);
      // The storm bridge: four coils that answer each other
      k.floor(43, 61, 18, 5, 7, "mb_slot", 1.5); for (let i = 0; i < 4; i++) k.tesla(46 + i * 4, i % 2 ? 61 : 65, { r: 2.5, on: 0.7, off: 2.1, phase: i * 0.7 }); k.bits(44, 63, 60, 63, 8).foe("spark", 52, 63, { path: [[0, 0], [6, 0], [-6, 0]] });
      k.floor(61, 58, 11, 11, 7, "mb_pcb", 4).check(63, 63).foe("phisher", 69, 61).foe("rogue_av", 68, 66).item("armor", 70, 59).dress("heatsink", [[62, 59]]).crates([[70, 67], [71, 67], [71, 66]]).sign(65, 59, "DANGER. High voltage. Low patience.");
      k.floor(74, 65, 5, 5, 6, "mb_cap", 1).disk(2, 77, 67).item("fragment", 75, 69).secret(74, 65, 5, 5, "Ground Wire").tesla(76, 66, { r: 1.8, on: 0.8, off: 1.6 });
      // Bouncing up from roof to roof
      k.spring(66, 58, 14.5); cap(66, 52, 3, 10.5); k.foe("spark", 66, 52).spring(64, 50, 14.5, 10.5); cap(59, 48, 3.2, 13.5); k.tesla(58.5, 47.5, { r: 1.9, on: 0.7, off: 2 }).bits(66, 56, 66, 53, 3, 11.4).bits(64, 50, 62, 49, 3, 14.6); cap(51.5, 45.5, 3.6, 13); k.foe("trojan_minion", 50, 44).check(51, 47).item("heart", 49, 43);
      // Falling fuses to the control room
      k.drop(45, 44, 13, 2, 2).drop(42, 42, 13, 2, 2).drop(39, 41, 13.5, 2, 2).drop(36, 40, 13.5, 2, 2).bits(37, 41, 46, 44, 6, 14); k.floor(24, 34, 11, 12, 13, "mb_slot", 4).wall(24, 32, 11, 2, 13, 4).arena("storm", 24, 34, 11, 12, [[["rogue_av", 26, 37], ["rogue_av", 32, 37]], [["wall_breaker", 28, 38]]], { loot: "heart" }).gate("storm", 23, 38, 1, 4, 13, 2.5).floor(23, 38, 1, 4, 13, "mb_slot", 4).wall(23, 32, 1, 6, 13, 3).wall(23, 42, 1, 4, 13, 1).check(33, 44).light(29, 39, 16, [0.5, 0.9, 1.6], 7);
      k.floor(27, 48, 4, 4, 12, "mb_pcb", 1).item("star", 28, 49).disk(3, 30, 51);
      k.belt(13, 38, 10, 4, "E", 13, 2.6).floor(13, 38, 10, 4, 13, "mb_usb", 1.5).tesla(16, 37.5, { r: 2, on: 0.7, off: 1.9, z: 13 }).tesla(20, 42, { r: 2, on: 0.7, off: 1.9, phase: 1.2, z: 13 }).block(16, 37, 1, 1, 11.5, 13).block(20, 42, 1, 1, 11.5, 13).bits(14, 40, 22, 40, 6); cap(9, 40, 4.4, 13.5); k.exit(8, 40).dress("capacitor", [[7, 37], [11, 43]]).light(8, 40, 16, [0.6, 1.3, 0.6], 5);
    },
  },
  "19": {
    par: 210, dark: 0.5, env: { sun: [0.5, 0.52, 0.85], ambient: [0.16, 0.12, 0.3], sky: [0.26, 0.28, 0.5], fog: [0.03, 0.02, 0.1], back: [[0.02, 0.03, 0.2], [0.01, 0.01, 0.08], [0.5, 0.6, 1]] }, make(k) {
      k.size(88, 82, 18).use("mb_bios", "mb_slot", "mb_bios");
      k.floor(3, 64, 12, 12, 3, "mb_bios", 3).wall(3, 62, 12, 2, 3, 4).at(6, 71).pip(10, 67, ["This is the BIOS. It's older than you. Be polite.", "It has been corrupted. It thinks it's 1987.", "Press any key. No, not that one."]).dress("crt", [[5, 65], [12, 65]]).light(8, 68, 6, [0.5, 0.7, 1.6], 7).bits(9, 71, 14, 71, 4);
      // Boot order: colored blocks that take turns, one after another
      k.phase(0, 16, 70, 3, 3, 3).phase(1, 20, 70, 3, 3, 3).phase(0, 24, 69, 3.5, 3, 3).bits(17, 71, 25, 70, 5, 4.2); k.floor(28, 64, 13, 11, 3.5, "mb_slot", 3).wall(28, 62, 13, 2, 3.5, 3).check(30, 71).foe("rogue_av", 36, 67).foe("phisher", 38, 73).crates([[39, 64], [40, 64], [40, 65]]).sign(31, 65, "BOOT ORDER: 1. Cyan  2. Pink  3. Panic").light(35, 68, 6.5, [0.5, 0.6, 1.5], 6).dress("crt", [[36, 64]]);
      k.floor(33, 76, 3, 1, 3, "mb_bios", 1).floor(31, 77, 7, 4, 2.5, "mb_bios", 1).disk(1, 32, 79).glitch(34, 79, [[3, 0], [-3, 0]], { speed: 2.4 });
      // The laser corridor: read the gaps
      k.floor(41, 66, 22, 5, 3.5, "mb_bios", 2).wall(41, 65, 22, 1, 3.5, 3); for (let i = 0; i < 5; i++) k.laser(44 + i * 4, 66, 44 + i * 4, 70, { on: 1.1, off: 1.5, phase: i * 0.55, tall: i % 2 === 1 }); k.bits(42, 68, 61, 68, 9).foe("glitch", 53, 68).light(48, 68, 6, [1.3, 0.3, 0.5], 5).light(58, 68, 6, [1.3, 0.3, 0.5], 5);
      k.floor(63, 60, 14, 15, 3.5, "mb_slot", 3).wall(63, 58, 14, 2, 3.5, 4).check(65, 72).dress("crt", [[65, 61], [70, 61], [75, 61]]).foe("trojan_minion", 72, 65).foe("rogue_av", 74, 72).item("armor", 75, 62).item("heart", 64, 61).button("post", 70, 68, "blue").sign(68, 63, "POWER ON SELF TEST: stand on the button. Result: you can stand on buttons.").light(70, 67, 7, [0.4, 0.8, 1.6], 6);
      // Up through the memory test
      k.gate("post", 68, 59, 4, 1, 3.5, 3.5).cut(68, 58, 4, 2, 3.5, 9).block(68, 58, 4, 2, 0, 3.5, "mb_bios"); k.stairs(68, 57, 4, 4, 3.5, "N", "mb_bios").floor(62, 44, 14, 10, 5.5, "mb_bios", 3).foe("glitch", 66, 47).foe("phisher", 73, 50).glitch(69, 49, [[5, 0], [5, -4], [-5, -4], [-5, 0]], { speed: 3 }).crates([[62, 44], [63, 44], [62, 45]]).light(69, 48, 8, [0.9, 0.4, 1.4], 6);
      k.phase(0, 63, 40, 6.5, 3, 3).phase(1, 66, 37, 7.5, 3, 3).phase(0, 63, 34, 8.5, 3, 3).phase(1, 59, 34, 9, 3, 3).bits(64, 41, 60, 35, 5, 10); k.floor(77, 46, 1, 4, 5.5, "mb_slot", 1).crack(75, 47, 1, 2, 5.5, 2.5).wall(75, 44, 1, 3, 5.5, 2.5).wall(75, 49, 1, 5, 5.5, 2.5).floor(75, 47, 1, 2, 5.5, "mb_slot", 1).floor(78, 44, 6, 7, 5.5, "mb_slot", 1).disk(2, 82, 46).item("fragment", 80, 49).secret(77, 44, 7, 7, "The Year 1987").prop("crt", 82, 49);
      k.floor(44, 30, 14, 12, 9.5, "mb_slot", 4).wall(44, 28, 14, 2, 9.5, 4).check(56, 38).arena("bios", 44, 30, 14, 12, [[["glitch", 47, 33], ["glitch", 54, 33]], [["rogue_av", 47, 38], ["phisher", 53, 32], ["trojan_minion", 50, 34]]], { loot: "energy" }).gate("bios", 43, 34, 1, 4, 9.5, 2.5).floor(43, 34, 1, 4, 9.5, "mb_slot", 3).wall(43, 28, 1, 6, 9.5, 4).wall(43, 38, 1, 4, 9.5, 1.5).light(50, 35, 12, [0.5, 0.6, 1.5], 7).dress("crt", [[46, 30], [55, 30]]);
      // The blue screen: safe spots only
      k.floor(20, 32, 23, 8, 9.5, "mb_bios", 2); for (let i = 0; i < 6; i++) k.vent(24 + i * 3, 33 + (i % 3) * 2, { phase: i * 0.45, on: 1, off: 1.7 }).vent(25 + i * 3, 38, { phase: i * 0.45 + 1.3, on: 1, off: 1.7 }); k.laser(30, 32, 30, 39, { on: 1.1, off: 1.7 }).laser(37, 32, 37, 39, { on: 1.1, off: 1.7, phase: 1.3 }).bits(22, 36, 41, 36, 8);
      k.phase(1, 30, 28, 10.5, 3, 3).floor(29, 22, 5, 5, 11.5, "mb_slot", 1).disk(3, 31, 24).item("star", 33, 23);
      k.floor(6, 28, 13, 14, 10, "mb_slot", 4).wall(6, 26, 13, 2, 10, 5).foe("wall_breaker", 11, 33).check(17, 38).exit(10, 32).dress("crt", [[8, 29], [12, 29], [16, 29]]).light(10, 32, 13, [0.5, 1, 1.5], 6);
    },
  },
  "20": {
    par: 220, env: { sun: [0.9, 0.62, 0.7], ambient: [0.2, 0.14, 0.28], sky: [0.4, 0.3, 0.5], fog: [0.06, 0.01, 0.06], back: [[0.12, 0.03, 0.13], [0.03, 0.01, 0.05], [0.7, 1, 0.4]] }, make(k) {
      k.size(76, 74, 18).use("mb_pcb", "mb_slot", "mb_bios");
      k.island(3, 54, 13, 13, 3, "mb_pcb", 3).at(7, 61).pip(10, 58, ["He calls himself a hacker. He guessed my password.", "It was PASSWORD. I've changed it to PASSWORD1.", "The towers in his arena still listen to me. Use them."]).dress("jumper", [[5, 56], [13, 56]]).bits(9, 61, 15, 61, 4);
      k.ramp(16, 59, 4, 2, 3, "E").floor(18, 57, 9, 8, 4, "mb_slot", 3).foe("rogue_av", 23, 60).foe("phisher", 25, 63).crates([[19, 57], [20, 57]]).tesla(27.5, 60.5, { r: 2.2 }).floor(27, 59, 2, 4, 4, "mb_slot", 1).floor(20, 66, 4, 3, 3.5, "mb_cap", 1).disk(1, 21, 67);
      k.plat(30, 59, 4, 3, 3, [[5, 0, 1.5]], { speed: 2.2, mat: "mb_usb" }).floor(39, 54, 11, 10, 5.5, "mb_pcb", 3).check(41, 61).item("heart", 48, 62).item("energy", 48, 55).item("armor", 45, 55).foe("trojan_minion", 45, 58).crates([[40, 54], [41, 54]]).sign(43, 62, "AUTHORIZED PERSONNEL ONLY. Please don't pretend to be authorized.");
      k.spring(48, 58, 12.5).floor(52, 57, 5, 4, 8.5, "mb_cap", 1).disk(2, 55, 58).item("fragment", 56, 60);
      // The arena: four towers. Shoot a tower and the next surge hits him, not you
      k.stairs(42, 53, 5, 2, 5.5, "N").floor(41, 48, 7, 4, 6.5, "mb_slot", 3).gate("boss", 41, 47, 7, 1, 6.5, 1.5, { lock: true }).disc(44.5, 33, 14.5, 6.5, "mb_pcb", 4).disc(44.5, 33, 6, 6.5, "mb_bios", 4).block(41, 47, 7, 1, 2.5, 6.5, "mb_slot").boss("hiv", 44, 32, 10.5).light(44, 33, 10, [0.6, 1.3, 0.4], 9);
      for (const [x, y] of [[36, 25], [52, 25], [36, 41], [52, 41]]) k.tesla(x, y, { r: 2.6, boss: true, need: "never", z: 6.5 });
      k.floor(61, 30, 4, 5, 7, "mb_cap", 1).disk(3, 63, 32).crates([[61, 30], [61, 34]]);
    },
  },
  s4: {
    par: 110, plain: true, env: { sun: [1.05, 1.05, 1], ambient: [0.3, 0.3, 0.33], sky: [0.45, 0.47, 0.5], fog: [0.06, 0.07, 0.09], back: [[0.16, 0.18, 0.22], [0.05, 0.05, 0.08], [0.9, 0.9, 1]], kind: 1 }, make(k) {
      k.size(86, 50, 14).use("mb_bios", "mb_slot", "mb_slot");
      // Everything you ever printed is still in here
      k.floor(3, 34, 9, 9, 3, "mb_bios", 3).at(6, 39).sign(9, 35, "PRINT QUEUE. 1 of 4,096 documents. PC LOAD LETTER.").bits(8, 39, 11, 39, 3).prop("crt", 5, 35);
      k.floor(12, 36, 22, 6, 3, "mb_slot", 3).belt(12, 37, 22, 4, "W", 3, 2.4).crusher(16, 37, 2, 4, 3, { period: 2.2 }).crusher(21, 37, 2, 4, 3, { period: 2.2, phase: 0.7 }).crusher(26, 37, 2, 4, 3, { period: 2.2, phase: 1.4 }).crusher(31, 37, 2, 4, 3, { period: 2.2, phase: 0.3 }).bits(14, 39, 33, 39, 10);
      k.floor(34, 33, 8, 11, 3.5, "mb_bios", 3).check(36, 40).crates([[40, 33], [41, 33]], { type: "bits" }).item("heart", 40, 42).rain(42, 28, 16, 14, { every: 0.8 }).floor(36, 45, 3, 3, 2.5, "mb_slot", 1).disk(1, 37, 46);
      for (const [x, y, z] of [[43, 38, 3.5], [46, 36, 4], [49, 37, 4.5], [52, 35, 5], [49, 32, 5.5], [46, 30, 6], [55, 33, 5.5]]) k.floor(x, y, 2, 2, z, "mb_bios", 0.5).bits(x, y, x + 1, y + 1, 2); k.disk(2, 47, 31).floor(58, 30, 6, 7, 6, "mb_slot", 2).check(60, 34);
      k.plat(65, 32, 6, 3, 3, [[4, 0, 0], [4, -6, 1], [8, -6, 1]], { speed: 3, mat: "mb_usb" }).glitch(70, 30, [[0, 3], [0, -3]], { z: 6.4, speed: 2.4 }).glitch(71, 25, [[3, 0], [-3, 0]], { z: 7.4, speed: 2.4 });
      k.floor(77, 21, 7, 9, 7, "mb_bios", 3).wall(77, 19, 7, 2, 7, 3).exit(82, 23).chest(79, 22, ["bits", "bits", "life"]).item("heart_max", 79, 24).item("fragment", 82, 28).floor(70, 18, 4, 3, 7.5, "mb_slot", 1).disk(3, 71, 19).light(82, 24, 9, [1, 1, 1.2], 5);
    },
  },
};
