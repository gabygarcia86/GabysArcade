/*
 * The five overworld maps. Each is a small level built with the same kit as the real ones, plus:
 *   nodes: name -> [x, y]   "in" where Byte arrives, "1" to "4" and "b" levels, "shop" upgrade station,
 *                           "save" save point, "s" secret area, "vault" disk vault, "out" the way to the next world
 *   paths: [from, to, needs, ...corners]   needs: what opens it, "" = always open, "1" = level 1 is done,
 *                           "s" = the secret was found. Corners are the turns on the way.
 */
const NEXT = "out";
export const MAPS = {
  1: { // A gaming PC's graphics card, green and glowing
    nodes: { in: [5, 24], 1: [11, 24], save: [11, 29], 2: [17, 20], shop: [23, 24], 3: [24, 15], s: [15, 11], 4: [32, 15], vault: [34, 23], b: [38, 9], out: [46, 9] },
    paths: [["in", "1", ""], ["1", "save", ""], ["1", "2", "1", [11, 20]], ["2", "shop", "1", [17, 24]], ["2", "3", "2", [17, 15]], ["3", "s", "s", [24, 11]], ["3", "4", "3"], ["4", "vault", "3", [34, 15]], ["4", "b", "4", [32, 9]], ["b", NEXT, "b"]],
    make(k) {
      k.size(54, 40, 12).use("gpu_board", "gpu_core", "gpu_fins");
      k.island(2, 19, 26, 14, 3, "gpu_board", 2.5).island(12, 7, 26, 14, 4, "gpu_board", 3).island(29, 4, 21, 11, 4.5, "gpu_core", 3).island(30, 14, 9, 13, 4, "gpu_led", 2);
      k.ramp(16, 19, 3, 2, 3, "N").ramp(28, 14, 1, 3, 4, "E", "gpu_fins").liquid(3, 9, 12, 11, 1.6, 0, [0.6, 1.6]).liquid(27, 26, 12, 8, 1.4, 0, [1.8, 0]);
      k.dress("pixel_tree", [[4, 21], [7, 21], [14, 27], [21, 28], [8, 30], [19, 9], [27, 9], [36, 24], [47, 6], [45, 12]]).dress("vram_chip", [[21, 18], [30, 6], [35, 6]]).dress("case_fan", [[13, 18], [29, 12]]).dress("led_pole", [[9, 26], [20, 13], [41, 6], [41, 12]]).prop("teapot", 25, 27).prop("shroud", 21, 9).prop("heat_pipe", 33, 25);
      for (const [x, y] of [[11, 24], [24, 15], [38, 9]]) k.light(x, y, 6, [0.3, 1.1, 0.8], 5);
    },
    folk: [["byte_bug", 8, 28, 5, 0], ["dead_pixel", 27, 18, 0, 0], ["fan_bat", 40, 12, 5, 0]],
  },
  2: { // Streets between the memory towers
    nodes: { in: [5, 8], 1: [11, 8], shop: [11, 14], 2: [18, 8], s: [25, 5], 3: [18, 17], save: [12, 20], 4: [27, 17], vault: [27, 24], b: [35, 12], out: [43, 12] },
    paths: [["in", "1", ""], ["1", "shop", ""], ["1", "2", "1"], ["2", "s", "s", [18, 5]], ["2", "3", "2"], ["3", "save", "2", [18, 20]], ["3", "4", "3"], ["4", "vault", "3"], ["4", "b", "4", [27, 12]], ["b", NEXT, "b"]],
    make(k) {
      k.size(52, 36, 16).use("ram_street", "ram_chip", "ram_tower");
      k.island(2, 2, 27, 24, 3, "ram_street", 3).island(23, 7, 25, 11, 3, "ram_street", 3).island(23, 16, 9, 12, 3, "ram_module", 2.5);
      k.floor(10, 2, 1, 24, 3, "ram_cache", 1).floor(18, 2, 1, 22, 3, "ram_cache", 1).floor(4, 8, 24, 1, 3, "ram_cache", 1).floor(27, 11, 19, 1, 3, "ram_cache", 1);
      for (const [x, y, w, d, h] of [[13, 3, 4, 3, 5], [5, 3, 4, 3, 3.5], [20, 11, 5, 4, 4], [30, 7, 4, 3, 5.5], [38, 7, 4, 3, 4], [13, 11, 4, 4, 2.5], [4, 12, 4, 4, 3]]) k.block(x, y, w, d, 3, 3 + h, "ram_tower");
      k.dress("street_lamp", [[9, 10], [16, 9], [20, 7], [25, 10], [33, 14], [41, 14], [16, 19]]).dress("mailbox", [[8, 19], [22, 19]]).dress("billboard", [[22, 4], [36, 9]]).dress("data_bus", [[6, 17], [30, 14]]).prop("ram_stick", 21, 22).prop("ram_stick", 8, 22).prop("tower_a", 44, 9).prop("tower_b", 29, 25);
      for (const [x, y, c] of [[11, 8, [0.5, 0.7, 1.4]], [18, 17, [1.2, 0.5, 1.2]], [35, 12, [1.2, 0.4, 0.9]], [27, 22, [0.4, 0.9, 1.3]]]) k.light(x, y, 5, c, 5);
    },
    folk: [["spam_can", 20, 9, 4, 0], ["leak_blob", 24, 21, 0, 0]],
  },
  3: { // The chip in the middle, over a lake of molten solder
    nodes: { in: [5, 20], 1: [10, 14], 2: [16, 8], save: [23, 8], 3: [21, 16], shop: [14, 21], 4: [29, 20], s: [30, 28], vault: [36, 25], b: [36, 13], out: [44, 13] },
    paths: [["in", "1", "", [5, 14]], ["1", "2", "1", [10, 8]], ["2", "save", "1"], ["2", "3", "2", [16, 16]], ["3", "shop", "2", [21, 21]], ["3", "4", "3", [29, 16]], ["4", "s", "s", [30, 20]], ["4", "vault", "3", [36, 20]], ["4", "b", "4", [29, 13]], ["b", NEXT, "b"]],
    make(k) {
      k.size(52, 38, 13).use("cpu_lid", "cpu_factory", "cpu_factory");
      k.island(2, 11, 13, 13, 3.5, "cpu_factory", 2.5).island(7, 4, 21, 8, 4, "cpu_lid", 3).island(12, 11, 21, 14, 4, "cpu_lid", 3).island(26, 17, 14, 14, 4, "cpu_copper", 3).island(28, 8, 21, 10, 4.5, "cpu_lid", 3).ramp(28, 12, 1, 6, 4, "E", "cpu_copper");
      k.floor(11, 13, 2, 3, 4, "cpu_factory", 2).floor(9, 11, 3, 1, 4, "cpu_factory", 2).liquid(1, 1, 50, 36, 1.2, 2, [0.4, 0.6]);
      k.dress("gear", [[7, 17], [25, 14], [33, 23]]).dress("smokestack", [[9, 5], [25, 5], [46, 10]]).dress("coolant_tank", [[4, 13], [19, 5]]).dress("transistor", [[18, 12], [13, 13], [41, 10]]).dress("resistor", [[24, 19], [38, 28]]).prop("furnace", 31, 10).prop("clock_tower", 23, 12);
      for (const [x, y] of [[10, 14], [21, 16], [36, 13], [30, 25]]) k.light(x, y, 6, [1.3, 0.7, 0.25], 5);
    },
    folk: [["web_crawler", 19, 10, 4, 0], ["spark", 31, 23, 0, 0]],
  },
  4: { // Circuit City at rush hour
    nodes: { in: [5, 6], 1: [12, 6], 2: [12, 14], s: [5, 18], shop: [19, 10], 3: [21, 18], save: [21, 25], 4: [30, 18], vault: [30, 25], b: [37, 9], out: [45, 9] },
    paths: [["in", "1", ""], ["1", "2", "1"], ["2", "s", "s", [5, 14]], ["1", "shop", "1", [19, 6]], ["2", "3", "2", [12, 18]], ["3", "save", "2"], ["3", "4", "3"], ["4", "vault", "3"], ["4", "b", "4", [30, 9]], ["b", NEXT, "b"]],
    make(k) {
      k.size(52, 36, 12).use("mb_pcb", "mb_slot", "mb_bios");
      k.island(2, 3, 32, 28, 3, "mb_pcb", 3).island(27, 3, 22, 13, 3.5, "mb_pcb", 3).ramp(27, 8, 3, 1, 3, "E").floor(28, 8, 4, 3, 3.5, "mb_pcb", 2);
      k.block(15, 11, 2, 9, 3, 4.5, "mb_slot").block(24, 5, 1, 10, 3, 4, "mb_slot").cut(15, 17, 2, 2, 3, 6).block(33, 4, 3, 2, 3.5, 6, "mb_usb").block(4, 25, 6, 3, 3, 4.5, "mb_usb");
      k.dress("capacitor", [[8, 9], [9, 9], [8, 10], [27, 21], [28, 22], [17, 22], [40, 5], [42, 5]]).dress("coil", [[25, 21], [14, 27]]).prop("cmos_battery", 9, 21).prop("heatsink", 21, 13).prop("crt", 26, 28).prop("pci_card", 42, 12).dress("usb_plug", [[6, 11]]).dress("jumper", [[34, 12], [16, 8]]);
      for (const [x, y] of [[12, 10], [21, 18], [37, 9], [30, 23]]) k.light(x, y, 6, [0.6, 1.2, 0.4], 5);
    },
    folk: [["usb_worm", 14, 25, 5, 0], ["rogue_av", 25, 25, 0, 0]],
  },
  5: { // The platters, spinning in the dark
    nodes: { in: [5, 12], 1: [11, 8], 2: [18, 12], s: [18, 4], save: [11, 17], 3: [25, 17], shop: [25, 24], 4: [31, 10], vault: [38, 17], b: [40, 9], out: [47, 9] },
    paths: [["in", "1", "", [5, 8]], ["1", "save", "", [11, 17]], ["1", "2", "1", [18, 8]], ["2", "s", "s"], ["2", "3", "2", [18, 17]], ["3", "shop", "2"], ["3", "4", "3", [31, 17]], ["4", "vault", "3", [31, 14], [38, 14]], ["4", "b", "4", [31, 9]], ["b", NEXT, "b"]],
    make(k) {
      k.size(54, 34, 12).use("hd_platter", "hd_case", "hd_case");
      k.disc(11.5, 12.5, 10, 3, "hd_platter", 2.5).disc(23.5, 15.5, 12, 3, "hd_platter", 3).disc(39.5, 11.5, 10.5, 3, "hd_platter", 3).block(11, 12, 2, 2, 3, 4, "hd_case").block(23, 13, 3, 2, 3, 4, "hd_case").block(35, 12, 2, 2, 3, 4, "hd_corrupt");
      k.liquid(0, 0, 54, 34, 0.9, 4, [0.3, 0.3]);
      k.dress("tombstone", [[8, 11], [9, 15], [15, 6], [14, 18], [28, 13], [29, 21]]).dress("dead_tree", [[4, 15], [21, 6], [20, 21], [43, 5]]).dress("lantern", [[9, 6], [16, 14], [27, 19], [34, 6], [43, 12]]).dress("corrupt_spike", [[37, 6], [44, 7], [33, 16]]).prop("server_rack", 28, 7).prop("folder_stack", 21, 25).prop("recycle_bin", 28, 25).prop("read_arm", 14, 14);
      for (const [x, y, c] of [[11, 8, [0.9, 0.5, 1.3]], [25, 17, [1.2, 0.35, 0.9]], [40, 9, [1.4, 0.2, 0.8]]]) k.light(x, y, 6, c, 6);
    },
    folk: [["null_pointer", 21, 22, 0, 0], ["corrupt_file", 34, 7, 0, 0]],
  },
};
