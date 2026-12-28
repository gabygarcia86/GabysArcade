/* World 5: Hard Drive Hell. See tools/README.md for the level kit. */
export const LEVELS = {
  "21": {
    par: 180, make(k) {
      k.size(92, 72, 18).use("hd_file", "hd_case", "hd_corrupt");
      k.island(3, 48, 13, 12, 3, "hd_file", 3).at(7, 55).pip(10, 52, ["Hard Drive Hell. Everything you ever lost is down here.", "Including that one sock. Don't ask.", "Some files aren't files. If a crate looks at you, shoot it."]).dress("folder_stack", [[5, 49], [13, 50]]).prop("lantern", 5, 57).bits(10, 55, 15, 55, 4);
      // Loose files, drifting
      k.drop(17, 54, 3, 2, 2).drop(20, 53, 3.5, 2, 2).drop(23, 52, 4, 2, 2).bits(17, 55, 24, 53, 6, 4.6); k.floor(26, 48, 9, 9, 4.5, "hd_file", 2).foe("corrupt_file", 30, 50).foe("broken_exe", 33, 54).crates([[28, 49], [33, 49], [34, 49]]).foe("corrupt_file", 28, 54).prop("folder_stack", 27, 48).check(27, 55);
      k.floor(29, 59, 4, 4, 3.5, "hd_case", 1).disk(1, 31, 61).foe("corrupt_file", 30, 60);
      // Up the archive: shelves
      k.plat(36, 50, 4.5, 3, 3, [[3, 0, 1], [3, -5, 2]], { speed: 2.4, mat: "hd_platter" }).floor(38, 38, 12, 7, 7, "hd_case", 5).wall(38, 36, 12, 2, 7, 4).foe("glitch", 45, 41).foe("null_pointer", 47, 39, { z: 7 }).dress("server_rack", [[39, 38], [42, 38], [47, 38]]).item("heart", 45, 38).bits(40, 43, 48, 43, 6);
      k.rain(38, 38, 12, 7, { every: 1.6 }).crack(50, 39, 1, 3, 7, 2, "hd_case").floor(50, 39, 5, 3, 7, "hd_case", 1.5).wall(50, 38, 5, 1, 7, 2).wall(50, 42, 1, 3, 7, 2).wall(50, 38, 1, 1, 7, 2).disk(2, 54, 40).item("fragment", 53, 39).secret(51, 38, 4, 4, "Homework (Final) (2)");
      // The great shelf: up and over
      k.stairs(40, 35, 3, 4, 7, "N", "hd_file").cut(40, 36, 3, 2, 7, 12).floor(40, 36, 3, 2, 7, "hd_case", 3).floor(30, 24, 16, 8, 9, "hd_file", 4).wall(30, 22, 16, 2, 9, 3).check(43, 29).foe("ransomware", 35, 27).foe("broken_exe", 40, 26).foe("corrupt_file", 32, 30).crates([[31, 24], [32, 24], [31, 25], [32, 29]]).item("armor", 45, 25).dress("folder_stack", [[37, 24], [44, 24]]).light(37, 27, 12, [1.2, 0.5, 1.2], 7);
      k.floor(24, 26, 4, 4, 10, "hd_case", 1).floor(18, 22, 5, 5, 11, "hd_file", 1).disk(3, 19, 23).foe("null_pointer", 21, 25, { z: 11 }).item("star", 21, 23);
      // Floating pages over the big nothing
      for (const [i, [x, y, z]] of [[47, 27, 9], [50, 25, 9.5], [53, 27, 9.5], [56, 25, 10], [59, 23, 10]].entries()) i % 2 ? k.drop(x, y, z, 2, 2) : k.floor(x, y, 2, 2, z, "hd_file", 0.5); k.bits(48, 28, 60, 24, 8, 11).foe("null_pointer", 55, 24, { z: 10 });
      k.floor(62, 18, 12, 12, 10, "hd_case", 4).wall(62, 16, 12, 2, 10, 4).check(63, 27).arena("lost", 62, 18, 12, 12, [[["broken_exe", 65, 21], ["broken_exe", 71, 27], ["corrupt_file", 70, 20]], [["ransomware", 68, 21], ["glitch", 71, 26]]], { loot: "heart" }).gate("lost", 74, 22, 1, 4, 10, 2.5).floor(74, 22, 1, 4, 10, "hd_case", 4).wall(74, 16, 1, 6, 10, 4).wall(74, 26, 1, 4, 10, 1.5).dress("server_rack", [[64, 18], [71, 18]]).light(68, 23, 13, [1.4, 0.4, 1.1], 7);
      k.floor(75, 21, 12, 7, 10, "hd_file", 2).wall(75, 19, 12, 2, 10, 2).exit(84, 24).dress("folder_stack", [[77, 21], [81, 21], [86, 21]]).foe("corrupt_file", 78, 25).bits(77, 24, 82, 24, 4).light(84, 24, 12, [0.6, 1, 1.3], 5);
    },
  },
  "22": {
    par: 200, dark: 0.5, env: { sun: [0.5, 0.5, 0.8], ambient: [0.16, 0.13, 0.28], sky: [0.28, 0.26, 0.48], back: [[0.06, 0.04, 0.15], [0.015, 0.01, 0.05], [0.6, 0.4, 0.9]] }, make(k) {
      k.size(88, 80, 14).use("hd_grave", "hd_case", "hd_corrupt");
      const graves = (l) => k.dress("tombstone", l);
      k.island(3, 58, 15, 14, 3, "hd_grave", 3).at(7, 67).pip(11, 63, ["The Deleted Directory. Speak softly. They were good files.", "The holes in the floor are hungry. Dash away if you can.", "The gate needs two keys. Naturally, they were deleted."]).dress("lantern", [[6, 63], [14, 69]]).prop("dead_tree", 5, 60); graves([[9, 60], [12, 60], [15, 61]]); k.bits(9, 67, 16, 67, 5).light(6, 63, 5, [1.4, 0.9, 0.4], 5);
      k.floor(18, 63, 6, 4, 3, "hd_case", 1).island(24, 56, 18, 16, 3.5, "hd_grave", 3).check(26, 66).hole(35, 62, { r: 3.4, pull: 3 }); graves([[27, 58], [30, 57], [33, 57], [28, 62], [31, 68], [39, 67]]); k.foe("ransomware", 37, 68).foe("broken_exe", 30, 60).dress("lantern", [[26, 63], [38, 58]]).light(26, 63, 5.5, [1.4, 0.9, 0.4], 5).light(38, 58, 5.5, [1.4, 0.9, 0.4], 5).dress("dead_tree", [[25, 58], [40, 70]]).crates([[39, 69], [40, 68]]).bits(28, 70, 36, 70, 5).sign(29, 65, "HERE LIES DRAFT_1. And DRAFT_2. And DRAFT_2_REAL.");
      k.floor(33, 73, 4, 4, 3, "hd_grave", 1).disk(1, 35, 75).prop("tombstone", 36, 73);
      // South-east: the mausoleum with the first key
      k.floor(42, 62, 3, 4, 3.5, "hd_case", 1).floor(47, 60, 5, 6, 4, "hd_grave", 2).foe("null_pointer", 49, 62, { z: 4 }).floor(54, 58, 13, 13, 4, "hd_case", 3).wall(54, 56, 13, 2, 4, 5).wall(67, 56, 2, 8, 4, 4).foe("glitch", 58, 62).foe("ransomware", 63, 66).item("usb_key", 65, 60, undefined, { id: "crypt" }).light(65, 60, 5.5, [1.4, 1.1, 0.3], 4).dress("recycle_bin", [[56, 58], [60, 58]]).check(56, 68).item("heart", 65, 69); graves([[58, 70], [61, 70]]); k.bits(55, 64, 64, 62, 6);
      k.crack(67, 64, 2, 3, 4, 2).floor(67, 64, 8, 5, 4, "hd_grave", 2).wall(67, 67, 2, 2, 4, 2).disk(2, 73, 66).item("fragment", 72, 65).secret(69, 63, 6, 6, "The Unmarked Grave").prop("tombstone", 73, 64);
      // North: over the swamp of corruption
      k.liquid(22, 32, 24, 23, 1.6, 4, [0.3, 0.15]).floor(30, 52, 4, 4, 3.5, "hd_case", 2); for (const [x, y, w, d, z] of [[31, 48, 2, 2, 3.5], [28, 45, 2, 2, 3.5], [31, 42, 3, 2, 4], [36, 43, 2, 2, 4], [39, 40, 2, 2, 4.5]]) k.block(x, y, w, d, 0, z, "hd_grave"); k.drop(35, 39, 4.5, 2, 2).glitch(34, 46, [[4, 0], [-4, 0]], { z: 3.6, speed: 2.5 }).bits(29, 46, 39, 41, 7, 5.2);
      k.floor(24, 26, 20, 11, 5, "hd_grave", 3).wall(24, 24, 20, 2, 5, 3).check(41, 34).hole(30, 31, { r: 3, pull: 3 }).foe("broken_exe", 37, 30).foe("ransomware", 34, 28).dress("lantern", [[25, 35], [42, 27]]).light(25, 35, 7, [1.4, 0.9, 0.4], 5).light(42, 27, 7, [1.4, 0.9, 0.4], 5).crates([[43, 26], [43, 27]]); graves([[27, 27], [33, 26], [38, 26], [36, 35]]); k.item("armor", 33, 35);
      k.floor(16, 28, 7, 3, 5.5, "hd_case", 1).floor(7, 24, 9, 10, 6, "hd_grave", 3).foe("null_pointer", 11, 28, { z: 6 }).foe("glitch", 12, 31).item("usb_key", 9, 26, undefined, { id: "crypt2" }).light(9, 26, 7.5, [1.4, 1.1, 0.3], 4).dress("dead_tree", [[8, 32], [15, 25]]); graves([[11, 25], [13, 25]]); k.bits(17, 29, 22, 29, 4);
      // East: two locked doors, one after another, and the way out
      k.floor(44, 28, 9, 6, 5, "hd_case", 3).wall(44, 26, 9, 2, 5, 3).floor(53, 22, 24, 16, 5, "hd_case", 4).wall(53, 20, 24, 2, 5, 5).wall(58, 26, 1, 5, 5, 3).wall(56, 22, 1, 5, 5, 4).wall(56, 27, 5, 1, 5, 2.5).wall(63, 27, 14, 1, 5, 2.5).door("crypt", 62, 27).check(61, 34).foe("ransomware", 70, 33).foe("glitch", 58, 35).foe("broken_exe", 74, 30).dress("recycle_bin", [[72, 28], [75, 28]]); graves([[66, 36], [69, 36], [72, 36]]);
      k.wall(57, 24, 14, 1, 5, 2.5).wall(73, 24, 4, 1, 5, 2.5).door("crypt2", 72, 24).wall(76, 25, 1, 3, 5, 2.5).foe("null_pointer", 67, 22, { z: 5 }); k.floor(77, 23, 9, 8, 5, "hd_grave", 2).wall(76, 28, 1, 10, 5, 2.5).exit(82, 26).light(82, 26, 7.5, [0.6, 1, 1.4], 5).dress("lantern", [[79, 23], [85, 29]]);
      k.floor(60, 41, 4, 3, 4.5, "hd_grave", 1).floor(63, 45, 5, 4, 4, "hd_case", 1).disk(3, 65, 47).item("star", 67, 46);
    },
  },
  "23": {
    par: 200, make(k) {
      k.size(92, 88, 18).use("hd_platter", "hd_case", "hd_corrupt");
      const platter = (cx, cy, r, z, v, hole = 0) => k.disc(cx, cy, r, z, "hd_platter", 1.5, hole).spin(cx, cy, r, v, z);
      k.floor(3, 70, 12, 11, 3, "hd_case", 3).wall(3, 68, 12, 2, 3, 3).at(6, 77).pip(10, 74, ["Corrupted Clusters. These platters turn 7,200 times a minute.", "The brakes still work a bit. Lucky you.", "Walk against the spin or ride along. Both are cardio."]).dress("read_arm", [[5, 71], [12, 71]]).bits(9, 77, 14, 77, 4);
      k.liquid(16, 40, 60, 44, 0.9, 4, [0.4, -0.2]);
      platter(22.5, 76.5, 6, 3, 3); k.foe("broken_exe", 24, 73).bits(18, 76, 27, 76, 6).block(22, 76, 1, 1, 3, 4.5, "hd_case"); platter(36.5, 74.5, 6, 3.5, -3.4); k.foe("glitch", 37, 71).foe("spark", 39, 77).block(36, 74, 1, 1, 3.5, 5, "hd_case").laser(36.5, 74.5, 42, 74.5, { on: 1.5, off: 1.5 });
      k.floor(35, 82, 4, 3, 3, "hd_case", 1).disk(1, 37, 83);
      k.floor(44, 68, 10, 12, 4, "hd_case", 3).check(46, 77).foe("ransomware", 50, 72).crates([[52, 78], [53, 78], [53, 77]]).item("heart", 52, 69).dress("server_rack", [[45, 68]]).sign(48, 78, "CLUSTER 7 IS CORRUPTED. Clusters 8 to 4,000,000,000 aren't feeling great either.");
      // Three rings, each higher than the last
      platter(62.5, 70.5, 7, 4.5, 4, 2.6); k.foe("null_pointer", 62, 65, { z: 4.5 }).ring(62.5, 70.5, 5, 10, 5.1); k.floor(60, 58, 5, 4, 5, "hd_case", 1); platter(62.5, 50.5, 6.5, 5.5, -4.2, 2.4); k.ring(62.5, 50.5, 4.6, 10, 6.1).glitch(62.5001, 45.8, [[4.4, 4.7], [0, 9.4], [-4.4, 4.7]], { z: 5.6, speed: 3.4 });
      k.floor(71, 48, 4, 4, 6.5, "hd_file", 1).floor(77, 49, 6, 7, 7, "hd_case", 2).wall(77, 48, 6, 1, 7, 2).disk(2, 81, 53).item("fragment", 80, 50).foe("corrupt_file", 79, 52).secret(77, 49, 6, 7, "Defragmented Corner");
      k.floor(44, 46, 11, 9, 6, "hd_case", 4).wall(44, 44, 11, 2, 6, 3).check(52, 52).foe("glitch", 47, 49).foe("broken_exe", 50, 47).item("armor", 45, 53).item("energy", 53, 47).crates([[44, 46], [45, 46], [44, 47]]);
      // The stack: platters over each other. Ride the arm to the next one
      platter(35.5, 48.5, 6, 6.5, 3.8); k.foe("ransomware", 34, 46).vent(39, 50, { phase: 0.4 }).vent(33, 52, { phase: 1.2 }); k.plat(27, 50, 6.5, 3, 3, [[0, -3, 1.5], [0, -8, 3]], { speed: 2.2, mat: "hd_case" }); platter(24.5, 35.5, 6, 9.5, -3.8, 1.6); k.foe("null_pointer", 26, 32, { z: 9.5 }).ring(24.5, 35.5, 4, 8, 10.1); k.floor(12, 34, 5, 5, 10.5, "hd_file", 1).disk(3, 13, 36).item("star", 13, 38);
      k.floor(32, 28, 11, 10, 9.5, "hd_case", 3).wall(32, 26, 11, 2, 9.5, 4).check(34, 36).arena("cluster", 32, 28, 11, 10, [[["glitch", 34, 30], ["corrupt_file", 40, 35], ["null_pointer", 40, 30]], [["ransomware", 35, 30], ["ransomware", 40, 34]]], { loot: "energy" }).gate("cluster", 43, 31, 1, 4, 9.5, 2.5).floor(43, 31, 1, 4, 9.5, "hd_case", 3).wall(43, 26, 1, 5, 9.5, 4).wall(43, 35, 1, 3, 9.5, 1.5).light(37, 32, 12, [1.4, 0.4, 1.2], 7).dress("server_rack", [[34, 28], [41, 28]]);
      platter(51.5, 32.5, 6.5, 9.5, 5); k.block(51, 32, 1, 1, 9.5, 11, "hd_case").laser(51.5, 32.5, 57.4, 32.5, { on: 1.4, off: 1.4, z: 9.5 }).laser(51.5, 32.5, 45.6, 32.5, { on: 1.4, off: 1.4, phase: 1.4, z: 9.5 }).laser(51.5, 32.5, 51.5, 26.6, { on: 1.4, off: 1.4, phase: 0.7, z: 9.5 }).ring(51.5, 32.5, 5, 8, 10.1);
      k.floor(60, 27, 11, 10, 10, "hd_case", 3).wall(60, 25, 11, 2, 10, 3).exit(67, 32).dress("read_arm", [[62, 28], [69, 28]]).foe("broken_exe", 63, 34).light(67, 32, 12, [0.6, 1, 1.4], 5);
    },
  },
  "24": {
    par: 230, env: { sun: [0.9, 0.85, 1.05], ambient: [0.2, 0.16, 0.32], sky: [0.38, 0.42, 0.62], back: [[0.05, 0.1, 0.22], [0.02, 0.01, 0.07], [0.4, 0.8, 1]] }, make(k) {
      k.size(94, 80, 20).use("hd_backup", "hd_case", "hd_corrupt");
      k.floor(3, 60, 13, 13, 3, "hd_backup", 3).wall(3, 58, 13, 2, 3, 4).at(7, 68).pip(11, 64, ["The Final Backup. The last clean copy of everything.", "The corruption wants it. We're standing in front of it. You see the problem.", "Whatever happens: it was an honor to be your power light."]).dress("server_rack", [[5, 60], [8, 60], [13, 60]]).light(8, 66, 6, [0.4, 0.9, 1.5], 7).bits(10, 68, 15, 68, 4);
      // First ward: sensors and turning floors
      k.floor(16, 64, 9, 6, 3, "hd_case", 2).laser(18, 64, 18, 69, { on: 1.2, off: 1.3 }).laser(21, 64, 21, 69, { on: 1.2, off: 1.3, phase: 0.8, tall: true }).foe("broken_exe", 24, 67); k.disc(31.5, 66.5, 6, 3.5, "hd_platter", 1.5).spin(31.5, 66.5, 6, 4, 3.5).foe("glitch", 31, 64).block(31, 66, 1, 1, 3.5, 5, "hd_case").laser(31.5, 66.5, 31.5, 72, { on: 1.3, off: 1.5, z: 3.5 }).bits(27, 68, 36, 68, 6);
      k.floor(30, 74, 4, 4, 3, "hd_backup", 1).disk(1, 31, 76);
      k.floor(38, 60, 13, 13, 4, "hd_backup", 3).wall(38, 58, 13, 2, 4, 4).check(40, 70).arena("ward1", 38, 60, 13, 13, [[["broken_exe", 41, 63], ["broken_exe", 48, 63], ["corrupt_file", 45, 70]], [["ransomware", 44, 62], ["null_pointer", 41, 66], ["null_pointer", 48, 68]]], { loot: "armor" }).gate("ward1", 44, 58, 4, 1, 4, 4).cut(44, 58, 4, 2, 4, 9).floor(44, 58, 4, 2, 4, "hd_backup", 3).dress("server_rack", [[39, 60], [49, 60]]).light(44, 66, 7, [0.5, 0.9, 1.5], 7);
      // Second ward: every trick so far, stacked
      k.stairs(44, 57, 4, 3, 4, "N", "hd_case").floor(42, 45, 9, 10, 5.5, "hd_case", 3).vent(44, 52, { phase: 0.2 }).vent(47, 50, { phase: 1 }).vent(44, 48, { phase: 1.8 }).vent(49, 47, { phase: 0.6 }).foe("ransomware", 46, 47).check(50, 53).item("heart", 42, 45).crates([[42, 53], [43, 53]]).sign(49, 54, "BACKUP PROCEDURE: 1. Make a backup. 2. Regret not making a backup.");
      k.plat(52, 47, 5.5, 3, 3, [[5, 0, 0.5], [5, -5, 1.5]], { speed: 2.8, mat: "hd_platter" }).glitch(55, 45, [[0, 4], [0, -2]], { z: 5.8, speed: 2.4 }).phase(0, 61, 42, 7.5, 3, 3).phase(1, 65, 42, 8, 3, 3).bits(62, 43, 66, 43, 4, 9.2); k.floor(69, 38, 14, 11, 8, "hd_backup", 4).wall(69, 36, 14, 2, 8, 4).check(71, 46).foe("glitch", 75, 42).foe("null_pointer", 79, 45, { z: 8 }).item("energy", 81, 39).crusher(74, 41, 2, 5, 8, { period: 2.4 }).crusher(78, 41, 2, 5, 8, { period: 2.4, phase: 1.1 }).dress("server_rack", [[71, 38], [76, 38]]).crates([[82, 46], [82, 47]]);
      k.floor(72, 51, 5, 4, 7, "hd_case", 1).foe("corrupt_file", 74, 52).disk(2, 73, 53).item("fragment", 76, 54).secret(72, 51, 5, 4, "Copy of Copy of Backup");
      // The vault wall: up the shelves while it rains
      k.cut(80, 36, 3, 2, 8, 12).floor(80, 36, 3, 2, 8, "hd_backup", 4).stairs(80, 35, 3, 3, 8, "N", "hd_case").floor(70, 26, 14, 7, 9.5, "hd_case", 3).wall(70, 24, 14, 2, 9.5, 4).rain(70, 26, 14, 7, { every: 1 }).foe("ransomware", 76, 29).foe("broken_exe", 72, 28).bits(72, 31, 81, 31, 6).drop(67, 28, 10, 2, 2).drop(64, 27, 10.5, 2, 2).drop(61, 26, 11, 2, 2).portal(83, 27, "s5");
      k.floor(46, 20, 14, 13, 11, "hd_backup", 4).wall(46, 18, 14, 2, 11, 5).check(58, 30).item("heart", 47, 31).item("armor", 58, 21).arena("vault", 46, 20, 14, 13, [[["glitch", 49, 23], ["glitch", 56, 29], ["broken_exe", 50, 30]], [["ransomware", 49, 24], ["ransomware", 56, 24]], [["wall_breaker", 52, 23], ["null_pointer", 49, 29], ["null_pointer", 56, 29]]], { loot: "life" }).gate("vault", 45, 24, 1, 4, 11, 2.5).floor(45, 24, 1, 4, 11, "hd_backup", 4).wall(45, 18, 1, 6, 11, 5).wall(45, 28, 1, 5, 11, 1.5).light(52, 26, 14, [0.4, 0.9, 1.6], 8).dress("server_rack", [[48, 20], [52, 20], [56, 20]]);
      k.floor(51, 35, 4, 3, 10.5, "hd_case", 1).floor(54, 39, 3, 3, 10, "hd_backup", 1).disk(3, 55, 40).item("star", 56, 41);
      k.floor(31, 21, 14, 10, 11, "hd_backup", 3).wall(31, 19, 14, 2, 11, 5).exit(34, 25).dress("server_rack", [[37, 21], [41, 21]]).light(34, 25, 13.5, [0.5, 1, 1.6], 6).bits(37, 25, 43, 25, 5);
    },
  },
  "25": {
    par: 300, env: { sun: [0.7, 0.42, 0.75], ambient: [0.24, 0.08, 0.28], sky: [0.42, 0.2, 0.5], fog: [0.09, 0, 0.1], back: [[0.22, 0.01, 0.2], [0.05, 0, 0.07], [1, 0.25, 0.7]] }, make(k) {
      k.size(80, 82, 18).use("hd_corrupt", "hd_case", "hd_corrupt");
      k.island(3, 62, 13, 13, 3, "hd_case", 3).at(7, 70).pip(10, 66, ["This is it, Byte. The thing that ate the computer.", "You came here as eight bits. Look at you now.", "I'll hold the light. You hold the line."]).dress("corrupt_spike", [[5, 64], [13, 63]]).bits(10, 70, 15, 70, 4).light(9, 68, 6, [1.4, 0.4, 1.2], 6);
      k.phase(0, 17, 68, 3.5, 3, 3).phase(1, 21, 67, 4, 3, 3).bits(18, 69, 22, 68, 4, 5); k.floor(25, 61, 10, 11, 4.5, "hd_corrupt", 3).foe("ransomware", 30, 65).foe("glitch", 33, 69).crates([[26, 61], [27, 61]]).item("armor", 34, 62).hole(31, 73.5, { r: 2, pull: 2, z: 4 }).floor(26, 74, 4, 3, 4, "hd_case", 1).disk(1, 27, 75).dress("corrupt_spike", [[30, 61], [34, 71]]);
      k.disc(41.5, 60.5, 5, 5, "hd_platter", 1.5).spin(41.5, 60.5, 5, 3.6, 5).foe("null_pointer", 41, 60, { z: 5 }).floor(47, 54, 10, 10, 5.5, "hd_case", 3).check(50, 62).item("heart", 55, 63).item("heart", 56, 62).item("energy", 48, 55).crates([[47, 54], [48, 54]]).sign(53, 62, "Are you sure you want to continue? [YES] [ALSO YES]");
      k.spring(56, 60, 12.5).floor(60, 58, 5, 5, 8.5, "hd_corrupt", 1).disk(2, 63, 60).item("fragment", 64, 62);
      // The arena: one big platter
      k.stairs(49, 53, 5, 2, 5.5, "N", "hd_case").floor(48, 47, 7, 5, 6.5, "hd_case", 3).gate("boss", 48, 46, 7, 1, 6.5, 1.5, { lock: true }).disc(51.5, 32, 15, 6.5, "hd_platter", 3).disc(51.5, 32, 5, 6.5, "hd_case", 3).block(48, 45, 7, 2, 4, 6.5, "hd_case").boss("corruption", 51, 31, 11).spin(51.5, 32, 14, 1.6, 6.5).light(51, 32, 10, [1.5, 0.3, 1.2], 9);
      k.floor(68, 30, 4, 5, 7, "hd_corrupt", 1).disk(3, 70, 32).crates([[68, 30], [68, 34]]);
    },
  },
  s5: {
    par: 120, plain: true, env: { sun: [1.1, 1, 0.8], ambient: [0.26, 0.22, 0.3], sky: [0.5, 0.45, 0.55], fog: [0.05, 0.02, 0.08], back: [[0.3, 0.16, 0.34], [0.08, 0.03, 0.14], [1, 0.85, 0.5]], kind: 0 }, make(k) {
      k.size(70, 58, 14).use("hd_backup", "hd_platter", "hd_case");
      // The people who made this computer left something here
      k.floor(3, 42, 10, 10, 3, "hd_backup", 3).at(6, 48).pip(9, 45, ["An Easter egg! Somebody hid this in 1987.", "They signed it and never told anyone. Until you."]).dress("teapot", [[4, 43], [11, 43]]).bits(8, 48, 12, 48, 4);
      for (const [i, [x, y, z]] of [[14, 47, 3.5], [17, 45, 4], [20, 46, 4.5], [23, 44, 5]].entries()) k.phase(i % 2, x, y, z, 2, 2).bits(x, y, x + 1, y + 1, 2, z + 0.6); k.phase(1, 11, 53, 3, 2, 2).floor(13, 52, 3, 3, 2.5, "hd_platter", 1).disk(1, 14, 53);
      k.disc(31.5, 42.5, 6, 5.5, "hd_platter", 1.5).spin(31.5, 42.5, 6, 4, 5.5).ring(31.5, 42.5, 4.4, 12, 6.1).prop("teapot", 31.5, 42.5).check(35, 45).spring(31, 37, 14, 5.5).floor(29, 29, 6, 5, 8.5, "hd_backup", 1).disk(2, 30, 31).dress("teapot", [[33, 29]]).item("heart", 32, 32);
      k.plat(38, 41, 5.5, 3, 3, [[5, 0, 1], [5, -6, 2], [10, -6, 2]], { speed: 3, mat: "hd_case" }).glitch(45, 38, [[0, 3], [0, -3]], { z: 6.8, speed: 2.4 }).floor(52, 30, 12, 11, 7.5, "hd_backup", 3).wall(52, 28, 12, 2, 7.5, 4).check(53, 38).dress("teapot", [[53, 30], [56, 30], [59, 30], [62, 30]]).chest(58, 31, ["bits", "bits", "bits", "life"]).item("fragment", 62, 39).exit(61, 34).sign(56, 33, "YOU FOUND IT. The cake is a pie chart.").light(58, 34, 10, [1.5, 1.2, 0.5], 7).crates([[53, 32], [54, 32], [53, 33]], { type: "bits" }).ring(58, 35.5, 2.5, 10, 8.1);
      k.floor(56, 43, 4, 3, 7, "hd_platter", 1).disk(3, 58, 45);
    }, props: ["props_gpu"],
  },
};
