/* World 1: Graphics Card Galaxy. See tools/README.md for the level kit. */
export const LEVELS = {
  "01": {
    par: 95, make(k) {
      k.size(78, 50, 13).use("gpu_board", "gpu_core", "gpu_fins");
      // The start: a sleepy corner of the board
      k.island(2, 28, 13, 13, 3, "gpu_board", 2.5).wall(3, 28, 9, 1, 3, 2.5).wall(3, 29, 1, 5, 3, 1.5, "gpu_fins").at(5, 37);
      k.dress("pixel_tree", [[5, 31], [12, 30], [4, 35]]).prop("vram_chip", 8, 30).prop("led_pole", 13, 38);
      k.pip(8, 34, ["Morning, Byte! Move with the arrow keys or WASD.", "Something is chewing on the graphics card again.", "Jump over the gaps. Falling costs a heart. Ask me how I know."]);
      k.bits(7, 38, 12, 38, 4).crates([[11, 32], [12, 32]]);
      // Up the ramp to the first bugs
      k.ramp(15, 33, 4, 2, 3, "E").floor(17, 29, 11, 11, 4, "gpu_core", 2).wall(17, 28, 11, 1, 4, 2).foes("byte_bug", [[23, 34]]).prop("case_fan", 20, 29, { z: 4 }).prop("case_fan", 24, 29, { z: 4 });
      k.sign(18, 38, "Shoot with the left mouse button or X. Hold it down!").crates([[26, 38], [27, 38], [27, 37], [27, 38, 4.88]]).bits(19, 36, 25, 36, 5).light(22, 30, 5.5, [0.3, 1.2, 0.8], 5);
      // The upper way: over the cooling fins, with a disk behind the shroud
      k.stairs(18, 25, 3, 3, 4, "N").floor(17, 19, 5, 4, 5.5, "gpu_fins", 2).floor(23, 20, 3, 2, 6, "gpu_core", 1).floor(27, 19, 9, 4, 6, "gpu_board", 2).prop("shroud", 31, 20, { z: 6 }).disk(1, 34, 19, 6).bits(23, 21, 29, 21, 6, 6.2).foe("byte_bug", 30, 22);
      k.cut(18, 28, 3, 1, 4, 7).floor(18, 26, 3, 3, 4, "gpu_core", 2).floor(18, 23, 3, 1, 5.5, "gpu_fins", 2).ramp(18, 26, 3, 3, 4, "N", "gpu_fins");
      // Islands over the data stream
      k.liquid(28, 22, 22, 24, 1.4, 0, [0, 2.4]).floor(30, 31, 4, 5, 4, "gpu_board", 2).floor(36, 32, 3, 3, 4, "gpu_led", 1.5).floor(41, 30, 4, 5, 4.5, "gpu_board", 2).bits(28, 33, 30, 33, 3, 4.6, 0.7).bits(34, 33, 36, 33, 3, 4.6, 0.7).foe("dead_pixel", 42, 32);
      k.floor(31, 40, 4, 3, 2.5, "gpu_led", 1).disk(2, 33, 41).floor(31, 37, 2, 2, 3, "gpu_board", 1).spring(34, 40, 11.5);
      // The chip in the middle, with the first checkpoint
      k.floor(47, 25, 13, 13, 4.5, "gpu_core", 3).wall(47, 24, 13, 1, 4.5, 2.5).block(50, 27, 5, 4, 4.5, 6.5, "gpu_fins").check(49, 34).prop("heat_pipe", 57, 26).foes("byte_bug", [[54, 34], [57, 31]]).foe("ray_tracer", 52, 29).crates([[53, 31], [58, 36], [58, 35]]).item("heart", 58, 27).light(53, 33, 6, [0.4, 0.9, 1.3], 5);
      // Steps up to the star: a solid one in front, and a small one at the back
      k.block(50, 31, 2, 2, 4.5, 5.5, "gpu_led").floor(49, 27, 1, 1, 5.5, "gpu_fins").item("star", 53, 28, 6.5);
      // Down below, for the curious
      k.floor(61, 33, 4, 4, 3, "gpu_led", 1.5).chest(63, 34, ["bits", "energy"]).stairs(60, 34, 2, 1, 3, "W");
      // North, over moving platforms to the exit
      k.plat(54, 21, 4.5, 2, 2, [[0, -5, 1.5]], { speed: 1.8 }).floor(50, 6, 12, 9, 6, "gpu_board", 2.5).wall(50, 5, 12, 1, 6, 2).wall(49, 6, 1, 9, 6, 1.5).dress("pixel_tree", [[51, 7], [60, 7], [51, 13]]).foes("fan_bat", [[56, 10]]).foe("byte_bug", 58, 11).bits(53, 12, 59, 12, 5);
      k.crack(49, 9, 1, 2, 6, 1.5, "gpu_fins").floor(44, 8, 5, 4, 6, "gpu_led", 1.5).wall(44, 7, 5, 1, 6, 1.5).disk(3, 45, 10).item("fragment", 47, 9).secret(44, 8, 5, 4, "The Loose Heat Sink");
      k.floor(63, 9, 2, 2, 6.5, "gpu_led", 1).floor(66, 8, 2, 3, 7, "gpu_core", 1).floor(69, 5, 8, 8, 7, "gpu_core", 3).wall(69, 4, 8, 1, 7, 2.5).exit(74, 8).dress("led_pole", [[70, 6], [76, 6]]).bits(63, 10, 71, 9, 6, 7.4, 0.5).prop("vram_chip", 71, 11);
    },
  },
  "02": {
    par: 120, env: { back: [[0.05, 0.08, 0.28], [0.03, 0.02, 0.1], [0.5, 0.75, 1]], sky: [0.4, 0.42, 0.7] }, make(k) {
      k.size(94, 50, 12).use("gpu_board", "gpu_led", "gpu_fins");
      // The river comes down in three steps and falls off the end of the board
      const bed = (x, w, z) => k.floor(x, 20, w, 9, z, "gpu_grate", 2).liquid(x, 20, w, 9, z + 0.62, 0, [2.1, 0]); bed(1, 35, 3.5); bed(36, 25, 2.5); bed(61, 29, 1.5);
      // The north shore: a cliff with a road on top
      k.block(1, 12, 35, 8, 1, 4.5, "gpu_board").block(1, 9, 38, 5, 1, 7, "gpu_fins").wall(1, 8, 38, 1, 7, 1);
      // Start on the south shore
      k.island(2, 29, 14, 11, 4.5, "gpu_board", 3).at(5, 34).pip(9, 32, ["The RGB river! 16.7 million colors, all of them wet.", "Wading is fine, but the current pulls you along.", "Ride the rafts if you don't like wet socks."]).dress("pixel_tree", [[4, 31], [14, 37], [3, 37]]).prop("led_pole", 12, 30).bits(8, 35, 13, 35, 4);
      for (const [x, y, p] of [[15, 25, 0], [22, 22, 3]]) k.plat(x, y, 4.5, 3, 3, [[9, 0, 0]], { speed: 2.4, phase: p, mat: "gpu_led" });
      k.bits(17, 26, 24, 26, 6, 4.9).foe("byte_bug", 28, 17).foe("dead_pixel", 14, 16).crates([[4, 14], [5, 14], [4, 15]]).chest(3, 17, ["bits", "heart"]).dress("vram_chip", [[10, 15], [20, 15]]).dress("case_fan", [[16, 14], [24, 14]]);
      // The road on the cliff
      k.stairs(29, 17, 3, 5, 4.5, "N", "gpu_board").cut(29, 13, 3, 1, 7, 9).foes("byte_bug", [[22, 11], [14, 11]]).disk(1, 3, 11, 7).bits(8, 11, 26, 11, 8).prop("shroud", 18, 10).item("fragment", 37, 10).light(20, 11, 9, [1.1, 0.4, 0.9], 5);
      k.island(26, 29, 11, 9, 4.5, "gpu_board", 3).check(31, 33).foe("virus", 34, 35).crates([[27, 36], [28, 36]]).prop("pixel_tree", 35, 31).sign(29, 30, "The current gets stronger near the falls. Don't stop there.");
      // Second step: an island with a welcoming committee, and the dam
      k.floor(43, 21, 8, 7, 3.5, "gpu_core", 3).foes("virus", [[48, 25]]).foe("dead_pixel", 46, 22).item("armor", 49, 22).light(47, 24, 5.5, [0.4, 1, 1.3], 5).floor(39, 25, 2, 2, 3.5, "gpu_led", 2).floor(53, 21, 2, 2, 3.5, "gpu_led", 2);
      k.block(59, 14, 2, 17, 1, 6, "gpu_fins").cut(59, 24, 2, 2, 3.5, 6).gate("dam", 59, 24, 2, 2, 3.5, 2.5).floor(57, 24, 2, 2, 3.5, "gpu_core", 2);
      k.block(40, 11, 19, 9, 1, 4, "gpu_board").wall(40, 10, 20, 1, 4, 2).button("dam", 53, 14, "blue").foe("ray_tracer", 50, 13).foe("byte_bug", 54, 17).dress("broken_column", [[42, 12], [47, 12]]).crates([[44, 16], [45, 16]]).bits(43, 18, 55, 18, 5).sign(53, 17, "A blue button! Those open blue... well, any gate really.");
      // Below the dam on the south side
      k.floor(44, 29, 6, 6, 3, "gpu_board", 2.5).floor(52, 31, 3, 3, 3.5, "gpu_led", 1).floor(57, 33, 5, 5, 4, "gpu_board", 2).disk(2, 59, 36).bits(52, 32, 58, 34, 4, 4.4, 0.6).foe("fan_bat", 58, 34);
      // Last step: rafts in a circle, then out before the falls
      k.floor(61, 24, 3, 3, 3.5, "gpu_core", 3).plat(65, 25, 2.5, 3, 3, [[7, 0, 0], [7, -4, 0], [0, -4, 0]], { loop: true, speed: 2.6, wait: 0.4, mat: "gpu_led" }).check(62, 25);
      k.floor(75, 20, 5, 4, 2.5, "gpu_board", 2).floor(76, 25, 3, 3, 2.5, "gpu_led", 2).foe("dead_pixel", 77, 21).foe("fan_bat", 71, 24).bits(70, 23, 76, 22, 4, 3.2, 0.5);
      k.block(70, 13, 12, 7, 1, 3, "gpu_board").floor(82, 12, 9, 8, 4, "gpu_core", 3).stairs(80, 14, 3, 2, 3, "E").wall(70, 12, 12, 1, 3, 1.5).wall(82, 11, 9, 1, 4, 2.5).exit(88, 15).foe("virus", 84, 17).dress("led_pole", [[83, 13], [90, 13]]).prop("pixel_tree", 72, 14).light(88, 15, 6.5, [0.4, 1, 0.9], 5);
      // Behind the waterfall
      k.floor(85, 30, 5, 4, 1.5, "gpu_led", 1).disk(3, 88, 32).secret(85, 30, 5, 4, "The Driftwood Corner").floor(82, 29, 2, 2, 2, "gpu_board", 1).crates([[86, 33]], { type: "bits" });
    },
  },
  "03": {
    par: 130, dark: 6.5, env: { sun: [0.5, 0.55, 0.75], ambient: [0.16, 0.18, 0.34], sky: [0.26, 0.34, 0.52], back: [[0.03, 0.07, 0.17], [0.01, 0.01, 0.06], [0.4, 0.85, 1]] }, make(k) {
      k.size(70, 74, 20).use("gpu_grate", "gpu_board", "gpu_fins");
      const lamp = (x, y, z, c = [0.35, 0.9, 1.4]) => k.light(x, y, z, c, 5);
      // The cave mouth, at the bottom of the screen
      k.floor(4, 58, 14, 12, 2, "gpu_board", 2).block(3, 56, 16, 2, 0, 7, "gpu_fins").block(2, 56, 2, 14, 0, 6).at(8, 66).pip(12, 61, ["Welcome to the Cooling Fan Caverns. Bring a sweater.", "Step into the wind and it carries you up.", "Steer while you float. No refunds."]).dress("case_fan", [[7, 59], [14, 59]]).bits(12, 65, 17, 65, 4); lamp(9, 60, 5);
      k.floor(18, 62, 6, 6, 2, "gpu_grate", 2).foe("fan_bat", 21, 65).fan(20, 62, 4, 2);
      // First shelf
      k.block(18, 52, 13, 10, 0, 5, "gpu_board").wall(17, 50, 15, 2, 5, 4.5).wall(17, 52, 1, 8, 5, 3).foes("fan_bat", [[26, 56]]).foe("byte_bug", 28, 58).prop("heat_pipe", 22, 53).crates([[19, 53], [20, 53], [19, 54]]).bits(22, 58, 29, 58, 5); lamp(24, 54, 7.5); k.sign(23, 60, "Fans can be switched off. Usually by someone unhelpful.");
      // The weapon: on an island in the wind
      k.floor(35, 55, 7, 7, 5, "gpu_core", 3).gun(1, 38, 58).foe("ray_tracer", 40, 56).floor(32, 56, 2, 2, 5, "gpu_grate", 1).block(35, 53, 7, 2, 0, 7.5); lamp(38, 57, 7, [1.4, 0.7, 0.25]);
      k.crates([[36, 61], [37, 61], [38, 61]], { type: "steel" }).crates([[37, 60]], { type: "bomb" }).check(41, 60);
      // Up through the shaft: three fans, one above the other
      k.floor(43, 57, 5, 5, 4.5, "gpu_grate", 1.5).fan(45, 57, 4.2, 4.5).floor(44, 52, 5, 5, 8, "gpu_board", 1.5).wall(45, 50, 5, 2, 7, 5).foe("virus", 47, 54).fan(44, 52, 4, 8).floor(40, 48, 5, 4, 11, "gpu_grate", 1.5).bits(45, 54, 41, 50, 4, 12, 0.5).wall(40, 46, 5, 2, 11, 2.5);
      k.floor(50, 53, 4, 3, 7, "gpu_led", 1).disk(1, 52, 54);
      // The windy hall
      k.block(18, 38, 20, 9, 4, 11, "gpu_board").wall(17, 36, 22, 2, 9, 6).wall(17, 38, 1, 9, 11, 3).floor(38, 44, 2, 4, 11, "gpu_grate", 1.5).check(36, 44).foes("fan_bat", [[30, 41], [25, 43]]).foe("byte_bug", 27, 40).foe("ray_tracer", 25, 40).dress("case_fan", [[25, 38], [28, 38], [35, 38]]).crates([[34, 39], [35, 39]]).prop("shroud", 30, 39).bits(24, 44, 34, 44, 6); lamp(24, 40, 13.5); lamp(33, 41, 13.5, [1, 0.4, 0.9]);
      k.cut(20, 38, 3, 3, 9.5, 11).fan(20, 38, 4.6, 9.5);
      // A crack only the cannon opens quickly, with a portal behind it
      k.crack(17, 40, 1, 2, 11, 1.5).floor(10, 38, 7, 6, 11, "gpu_led", 2).wall(10, 37, 7, 1, 11, 3).wall(9, 37, 1, 7, 11, 2).portal(12, 41, "s1").item("fragment", 15, 39).secret(10, 38, 7, 6, "A Draft Behind the Wall"); lamp(12, 40, 13, [1.2, 0.4, 1.4]);
      // The high road to the exit
      k.floor(20, 28, 5, 6, 14, "gpu_grate", 2).floor(20, 36, 3, 2, 13.5, "gpu_fins", 2).cut(20, 36, 3, 2, 13.5, 16).foe("fan_bat", 22, 30).plat(26, 30, 14, 2, 2, [[5, 0, 0]], { speed: 2 }).floor(34, 26, 5, 7, 14, "gpu_board", 2).foe("virus", 36, 28).bits(27, 31, 33, 31, 4, 14.5).crates([[34, 26], [35, 26]]).wall(20, 26, 5, 2, 13, 4);
      k.fan(42, 29, 2.6, 13).floor(41, 29, 3, 2, 13, "gpu_grate", 1).floor(44, 26, 4, 5, 15, "gpu_grate", 2).disk(2, 46, 27).floor(38, 18, 8, 5, 15.5, "gpu_core", 3).floor(44, 24, 2, 2, 15.5, "gpu_grate", 1.5).wall(38, 17, 8, 1, 15.5, 3).exit(41, 20).dress("led_pole", [[39, 18], [45, 18]]).foe("byte_bug", 44, 21); lamp(41, 19, 18, [0.4, 1.2, 0.9]);
      k.plat(49, 27, 15, 2, 2, [[0, 6, -3.5]], { speed: 2.2 }).floor(52, 34, 4, 4, 11.5, "gpu_led", 1).disk(3, 54, 36).bits(50, 30, 50, 33, 3, 13.5);
    },
  },
  "04": {
    par: 150, env: { sun: [1.15, 0.9, 0.95], ambient: [0.24, 0.18, 0.36], sky: [0.44, 0.38, 0.62], back: [[0.14, 0.08, 0.27], [0.03, 0.02, 0.09], [1, 0.6, 0.85]] }, make(k) {
      k.size(82, 72, 16).use("gpu_ruin", "gpu_core", "gpu_ruin");
      // The gate of the ruins
      k.island(3, 52, 16, 14, 3, "gpu_ruin", 3).wall(4, 51, 14, 1, 3, 3).at(7, 61).pip(11, 56, ["The Rendering Ruins. Nobody finished drawing this place.", "Cyan blocks and pink blocks take turns being real.", "They blink before they go. So should you."]).dress("broken_column", [[6, 53], [10, 53], [14, 53], [17, 58]]).prop("teapot", 5, 57).bits(10, 62, 17, 62, 5).foe("dead_pixel", 15, 60);
      k.phase(0, 20, 59, 3, 3, 3).phase(1, 24, 59, 3, 3, 3).floor(28, 56, 10, 9, 3, "gpu_ruin", 3).wall(28, 55, 10, 1, 3, 2).foe("byte_bug", 32, 60).foe("ray_tracer", 35, 57).check(29, 62).dress("broken_column", [[30, 56], [36, 63]]).crates([[31, 56], [32, 56], [37, 57]]);
      // The temple: three teapots, three buttons, one gate
      k.stairs(31, 54, 4, 4, 3, "N").cut(31, 55, 4, 1, 3, 5).block(24, 34, 26, 17, 2, 5, "gpu_ruin").wall(24, 33, 26, 1, 5, 4).wall(23, 33, 1, 13, 5, 3).block(34, 38, 7, 6, 5, 6.5, "gpu_core").stairs(36, 45, 3, 3, 5, "N", "gpu_core").cut(36, 43, 3, 1, 6.5, 7);
      k.prop("teapot", 37, 40, { z: 6.5 }).dress("broken_column", [[25, 35], [30, 35], [44, 35], [48, 35], [25, 48], [48, 49]]).foes("byte_bug", [[29, 43], [46, 44]]).foe("virus", 43, 38).foe("dead_pixel", 30, 37).light(37, 40, 9, [1.3, 0.9, 0.4], 6).sign(33, 47, "Three buttons wake the old renderer. Nobody remembers why three.");
      k.button("ren", 40, 42, "yellow").bits(28, 40, 28, 47, 5).item("heart", 47, 46);
      k.phase(1, 20, 39, 5, 3, 2).phase(0, 17, 39, 5.5, 2, 2).floor(11, 36, 6, 7, 6, "gpu_ruin", 2).wall(11, 35, 6, 1, 6, 2).cut(23, 39, 1, 2, 5, 8).button("ren", 13, 38, "yellow").foe("virus", 14, 41).prop("broken_column", 12, 36).floor(8, 44, 4, 3, 6, "gpu_core", 1).disk(1, 9, 45).crates([[15, 37]], { type: "bits" });
      k.drop(51, 40, 5, 2, 2).drop(54, 40, 5.5, 2, 2).drop(57, 40, 6, 2, 2).floor(60, 37, 7, 8, 6, "gpu_ruin", 2.5).wall(60, 36, 7, 1, 6, 2.5).button("ren", 65, 38, "yellow").foe("ray_tracer", 62, 38).foe("byte_bug", 64, 42).bits(52, 41, 58, 41, 4, 6.5).check(61, 43).dress("broken_column", [[66, 44]]);
      k.phase(0, 62, 46, 5.5, 2, 2).phase(1, 62, 49, 5, 2, 2).floor(60, 52, 6, 5, 4.5, "gpu_core", 1.5).disk(2, 63, 55).foe("fan_bat", 63, 54);
      // Behind the gate: the unfinished stairs
      k.cut(35, 33, 4, 1, 5, 9).gate("ren", 35, 33, 4, 1, 5, 3).floor(33, 27, 8, 6, 5, "gpu_ruin", 3).check(34, 30).prop("teapot", 39, 28).phase(0, 35, 24, 6).phase(1, 38, 22, 7).phase(0, 41, 20, 8).floor(44, 17, 8, 7, 8.5, "gpu_ruin", 3).foe("virus", 48, 20).foe("dead_pixel", 50, 19).bits(36, 25, 42, 21, 4, 9.2).wall(44, 16, 8, 1, 8.5, 2);
      k.floor(44, 9, 4, 4, 9, "gpu_core", 1).phase(1, 45, 14, 9).disk(3, 45, 10).item("heart_max", 47, 11).secret(44, 9, 4, 4, "The Unrendered Room").wall(44, 8, 4, 1, 9, 2);
      k.drop(53, 19, 8.5, 2, 2).phase(0, 56, 19, 8.5).phase(1, 59, 19, 8.5).floor(62, 15, 12, 10, 8.5, "gpu_core", 3).wall(62, 14, 12, 1, 8.5, 4).dress("broken_column", [[63, 16], [72, 16], [63, 24]]).arena("end", 62, 15, 12, 10, [[["byte_bug", 65, 18], ["byte_bug", 70, 22]], [["virus", 66, 17], ["dead_pixel", 71, 19], ["fan_bat", 68, 21]]], { loot: "heart" }).exit(71, 18).light(68, 19, 12, [1, 0.6, 1.2], 6).crates([[65, 24], [66, 24]]);
      const g = k.goal; g.hidden = "end";
    },
  },
  "05": {
    par: 170, env: { back: [[0.16, 0.05, 0.16], [0.03, 0.015, 0.07], [1, 0.55, 0.4]], sun: [1.15, 0.9, 0.78] }, make(k) {
      k.size(74, 62, 14).use("gpu_core", "gpu_board", "gpu_fins");
      // A very short road to a very large gift
      k.island(3, 44, 12, 12, 3, "gpu_board", 3).at(6, 51).pip(9, 47, ["Somebody left a big wooden horse in the arena.", "The card says: from a friend. We don't have friends."]).dress("pixel_tree", [[5, 46], [12, 46]]).bits(9, 51, 14, 51, 4);
      k.ramp(15, 48, 4, 2, 3, "E", "gpu_board").floor(17, 45, 10, 9, 4, "gpu_core", 3).foe("virus", 23, 47).foe("byte_bug", 21, 51).crates([[25, 45], [26, 45], [26, 46]]).wall(17, 44, 10, 1, 4, 2).item("armor", 19, 46);
      k.block(24, 38, 3, 6, 2, 6, "gpu_fins").stairs(21, 43, 3, 3, 4, "N").floor(14, 38, 7, 5, 5.5, "gpu_led", 1.5).disk(1, 15, 39).foe("fan_bat", 17, 40);
      k.plat(28, 48, 4, 2, 2, [[4, 0, 0.5]], { speed: 1.8 }).floor(35, 44, 8, 8, 4.5, "gpu_board", 2.5).check(37, 47).item("heart", 41, 45).item("energy", 41, 50).crates([[36, 50], [37, 50]]).floor(40, 53, 3, 3, 3.5, "gpu_led", 1).disk(2, 41, 54).sign(39, 44, "Arena rules: no biting, no refunds, no horses. (Somebody scratched out the last one.)");
      // The arena: a great chip with four coolers. The horse can't stop in time
      k.stairs(38, 43, 4, 2, 4.5, "N").floor(38, 40, 4, 2, 5.5, "gpu_core", 2).floor(30, 16, 26, 24, 5.5, "gpu_core", 3).wall(29, 14, 28, 2, 5.5, 3.5).wall(28, 14, 2, 26, 5.5, 2.5).cut(38, 39, 4, 1, 5.5, 8).gate("boss", 38, 39, 4, 1, 5.5, 1.5, { lock: true });
      for (const [x, y] of [[35, 21], [49, 21], [35, 33], [49, 33]]) k.block(x, y, 2, 2, 5.5, 7, "gpu_fins"); k.boss("trojan_horse", 43, 27, 9.5).dress("led_pole", [[31, 17], [54, 17], [31, 38], [54, 38]]).light(43, 28, 9, [1.1, 0.7, 0.35], 7);
      k.floor(57, 25, 4, 4, 5.5, "gpu_led", 1).disk(3, 59, 26).floor(56, 26, 1, 2, 5.5, "gpu_core", 1);
    },
  },
  s1: {
    par: 90, deep: false, env: { sun: [0.6, 0.6, 0.9], ambient: [0.3, 0.2, 0.45], sky: [0.4, 0.35, 0.8], fog: [0.01, 0.01, 0.03], back: [[0.01, 0.01, 0.04], [0, 0, 0.01], [0.6, 0.5, 1]], kind: 4 }, make(k) {
      k.size(66, 40, 12).use("gpu_led", "gpu_core", "gpu_led");
      // Everybody waits for it to hit the corner
      k.disc(6, 20, 4.5, 4, "gpu_core", 1).at(5, 20).sign(8, 17, "You found the screensaver. It has been bouncing since 1996.");
      k.glitch(13, 12, [[8, 8, 0], [16, 0, 0], [8, -8, 0]], { speed: 4 });
      for (const [i, [x, y, z]] of [[12, 19, 4.5], [15, 17, 5], [18, 19, 5.5], [21, 21, 5.5], [24, 19, 6]].entries()) k.floor(x, y, 2, 2, z, i % 2 ? "gpu_core" : "gpu_led", 0.5).bits(x, y, x + 1, y + 1, 2);
      k.floor(28, 14, 12, 12, 6, "gpu_led", 1).glitch(29, 15, [[10, 10], [0, 0]], { speed: 5 }).glitch(38, 15, [[-9, 9], [0, 0]], { speed: 5 }).ring(34, 20, 4, 16, 6.3).check(29, 20).item("heart", 34, 20).foe("dead_pixel", 36, 17, {}).foe("dead_pixel", 31, 23);
      // The first platform waits level with the floor and lifts Byte to the next island; the spring is a shortcut. The second one goes down to disk 2 and back up to the exit
      k.spring(38, 22, 12.5).plat(41, 18, 6, 3, 3, [[1.5, 0, 2.5]], { speed: 1.8, wait: 1.2, ride: true }).floor(46, 18, 2, 2, 8.5, "gpu_core", 0.5).plat(49, 18, 8.5, 3, 3, [[1, 5, -1.5]], { speed: 2.2, wait: 1.2 }).bits(46, 18, 47, 19, 2);
      k.disc(58, 20, 4.5, 9, "gpu_led", 1).exit(60, 20).chest(57, 17, ["bits", "bits", "life"]).item("fragment", 58, 23).disk(1, 34, 10, 6.5).disk(2, 47, 26, 7).disk(3, 55, 20).floor(33, 9, 3, 3, 6, "gpu_core", 0.5).floor(46, 25, 3, 3, 6.5, "gpu_core", 0.5);
    },
  },
};
