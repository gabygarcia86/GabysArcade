/* World 2: RAM City. See tools/README.md for the level kit. */
export const LEVELS = {
  "06": {
    par: 130, make(k) {
      k.size(92, 48, 14).use("ram_street", "ram_chip", "ram_tower");
      // Memory Lane: a street with moving lanes and roofs to walk on
      k.floor(2, 22, 12, 14, 3, "ram_street", 3).block(2, 15, 12, 7, 0, 8, "ram_tower").at(5, 29).pip(8, 26, ["This is Memory Lane. Everyone here is very nostalgic.", "The lanes move. The buses move too. Mostly at you.", "You can stand on a bus. The driver won't mind. There is no driver."]).dress("street_lamp", [[3, 23], [12, 34]]).prop("mailbox", 11, 23).prop("billboard", 6, 22, { soft: true }).bits(8, 30, 14, 30, 5);
      k.floor(14, 25, 28, 10, 3, "ram_street", 3).floor(14, 23, 28, 2, 3.5, "ram_chip", 3.5).floor(14, 35, 28, 2, 3.5, "ram_chip", 3.5).belt(14, 26, 28, 2, "W", 3, 2.4).belt(14, 31, 28, 2, "E", 3, 2.4);
      k.plat(38, 26, 4, 3, 2, [[-22, 0, 0]], { speed: 3.4, thick: 1, mat: "ram_cache" }).plat(15, 31, 4, 3, 2, [[23, 0, 0]], { speed: 3.4, thick: 1, mat: "ram_cache" });
      k.block(14, 13, 10, 10, 0, 6, "ram_tower").block(27, 13, 10, 10, 0, 6.5, "ram_module").block(40, 13, 5, 10, 0, 8, "ram_tower").spring(13, 24, 13).dress("street_lamp", [[18, 23], [30, 23], [24, 36], [36, 36]]).foe("spam_can", 28, 29).foe("leak_blob", 34, 29).foe("junk_mail", 20, 18).foe("junk_mail", 32, 17).bits(16, 18, 22, 18, 4).bits(28, 18, 35, 18, 5).disk(1, 35, 14).crates([[28, 14], [29, 14]]);
      // The missing bridge, and what fell off it
      k.plat(43, 28, 3, 3, 3, [[3, 0, 0]], { speed: 1.8, mat: "ram_cache" }).floor(43, 36, 5, 4, 1.5, "ram_chip", 1).disk(2, 46, 38).spring(43, 37, 11.5).bits(43, 34, 43, 36, 3, 3);
      k.floor(49, 21, 14, 16, 3, "ram_street", 3).check(51, 30).dress("street_lamp", [[50, 35], [61, 35]]).prop("ram_stick", 59, 27).prop("mailbox", 61, 30).foe("popup", 56, 31).foe("spam_can", 58, 24).item("heart", 61, 33).crates([[50, 22], [50, 23]]).light(56, 29, 6, [0.5, 0.8, 1.5], 6);
      k.block(49, 13, 5, 8, 0, 7, "ram_tower").crack(49, 21, 2, 1, 3, 1.5).cut(49, 16, 4, 5, 3, 5).disk(3, 50, 17, 3).item("fragment", 52, 17, 3).secret(49, 16, 4, 5, "The Forgotten Closet").light(51, 18, 4, [0.6, 0.9, 1.4], 4);
      k.crack(50, 21, 1, 1, 3, 1.5);
      // Uptown: the road climbs north against the traffic
      k.floor(55, 15, 8, 6, 3, "ram_street", 3).ramp(55, 14, 8, 4, 3, "N", "ram_street").floor(55, 3, 8, 8, 5, "ram_street", 4).belt(57, 4, 3, 6, "S", 5, 2.2).foe("popup", 61, 6).foe("leak_blob", 56, 8).block(55, 1, 8, 2, 0, 8, "ram_tower").check(62, 9);
      k.block(65, 4, 4, 5, 0, 5.5, "ram_module").block(71, 5, 4, 5, 0, 6, "ram_tower").foe("junk_mail", 72, 7).block(77, 3, 11, 9, 0, 6.5, "ram_module").wall(77, 2, 11, 1, 6.5, 2.5).foe("spam_can", 81, 6).exit(85, 7).dress("street_lamp", [[78, 4], [87, 4]]).prop("billboard", 82, 3, { soft: true }).bits(64, 6, 78, 7, 7, 6.6, 0.6).light(85, 7, 9, [0.5, 0.9, 1.4], 5);
    },
  },
  "07": {
    par: 150, env: { back: [[0.05, 0.1, 0.28], [0.02, 0.02, 0.1], [0.35, 1, 0.95]] }, make(k) {
      k.size(76, 66, 18).use("ram_cache", "ram_module", "ram_chip");
      // Three vaults, one inside the other: L3, L2 and L1
      k.floor(3, 50, 12, 11, 3, "ram_module", 3).wall(3, 49, 12, 1, 3, 3).at(6, 56).pip(9, 53, ["The cache keeps valuable things close by.", "Some buttons only hold for a few seconds. Then you hear ticking.", "Run. I'll cheer from here."]).bits(9, 56, 14, 56, 4).prop("ram_stick", 5, 51);
      k.block(18, 14, 46, 46, 1, 3, "ram_cache").floor(15, 54, 3, 4, 3, "ram_module", 1.5);
      k.wall(17, 12, 48, 2, 1, 7).wall(16, 12, 2, 38, 1, 6).foes("leak_blob", [[24, 54]]).foe("web_crawler", 30, 50).foe("junk_mail", 36, 55).dress("ram_stick", [[22, 58], [34, 58]]).bits(20, 56, 32, 56, 6).crates([[40, 57], [41, 57], [41, 56], [41, 57, 3.88]]);
      // The first timed gate
      k.block(44, 48, 2, 12, 3, 5, "ram_module").gate("t1", 44, 52, 2, 3, 3, 2).cut(44, 52, 2, 3, 3, 5).button("t1", 38, 50, "green", { time: 7 }).check(48, 57).foe("spam_can", 52, 51).sign(41, 53, "Green means go. For exactly seven seconds.").prop("mailbox", 60, 58).item("heart", 61, 56).foe("popup", 58, 53);
      // East side, up to L2 with lasers
      k.stairs(58, 47, 4, 4, 3, "N", "ram_module").block(24, 20, 38, 26, 1, 5, "ram_module").cut(58, 44, 4, 4, 5, 7).floor(58, 44, 4, 4, 5, "ram_module", 2).stairs(58, 47, 4, 4, 3, "N", "ram_module").laser(50, 42, 50, 45, { on: 1.3, off: 1.5 }).laser(44, 42, 44, 45, { on: 1.3, off: 1.5, phase: 1.4 }).wall(26, 41, 30, 1, 5, 1.5, "ram_chip").foe("junk_mail", 40, 44).foe("web_crawler", 32, 44).bits(30, 43, 52, 43, 8);
      k.gun(2, 27, 44).light(27, 44, 7, [0.7, 1.4, 0.4], 5).check(30, 44).laser(24, 38, 27, 38, { on: 1.2, off: 1.6 }).laser(24, 33, 27, 33, { on: 1.2, off: 1.6, phase: 1.4 }).wall(28, 24, 1, 17, 5, 1.5, "ram_chip").foe("spam_can", 26, 29).bits(25, 27, 25, 40, 5);
      // The L1 core: a timed run over its roof
      k.block(32, 25, 22, 13, 1, 8, "ram_cache").wall(32, 24, 22, 1, 8, 2.5, "ram_chip").cut(28, 24, 1, 3, 5, 9).stairs(27, 24, 3, 5, 5, "E", "ram_module").cut(32, 24, 2, 3, 8, 11).floor(32, 24, 2, 1, 8, "ram_cache", 3);
      k.foes("popup", [[40, 30]]).foe("leak_blob", 47, 34).foe("junk_mail", 45, 28).button("t2", 35, 35, "green", { time: 9 }).gate("t2", 48, 25, 1, 13, 8, 1.5).check(36, 28).crates([[43, 26], [43, 27]]).block(40, 34, 3, 3, 8, 9, "ram_module").bits(38, 31, 46, 31, 5).light(43, 31, 11, [0.3, 1.2, 1.2], 6);
      k.exit(51, 31).light(51, 31, 10.5, [0.5, 1.1, 1.4], 4);
      // Extras: an outer ledge, a high shelf and a hidden drawer
      k.floor(66, 38, 5, 5, 4, "ram_chip", 1).floor(64, 40, 2, 2, 3.5, "ram_module", 1).disk(1, 68, 40).block(56, 24, 4, 5, 5, 9, "ram_tower").disk(2, 58, 26, 9).item("fragment", 57, 28, 9);
      k.crack(18, 24, 6, 1, 3, 1.5, "ram_module").disk(3, 21, 17).item("armor", 19, 20).secret(18, 14, 6, 10, "The Dusty Corner of L3").foe("leak_blob", 22, 20).light(20, 18, 5, [0.5, 0.7, 1.4], 5).wall(18, 25, 6, 1, 3, 0.5, "ram_module").cut(18, 25, 6, 1, 3, 4);
    },
  },
  "08": {
    par: 140, env: { back: [[0.2, 0.08, 0.34], [0.05, 0.02, 0.13], [1, 0.6, 0.95]], sun: [0.95, 0.72, 0.95], sky: [0.42, 0.32, 0.66] }, make(k) {
      k.size(78, 70, 24).use("ram_module", "ram_street", "ram_tower");
      // Please wait while the level loads
      k.floor(3, 54, 12, 11, 2, "ram_street", 2).block(3, 48, 12, 6, 0, 8, "ram_tower").at(6, 60).pip(10, 57, ["The Buffer Zone. Everything here is still loading.", "Loading bars hold you for a moment. Only a moment.", "42 percent... 42 percent... 42 percent..."]).dress("street_lamp", [[4, 55], [14, 64]]).bits(9, 60, 14, 60, 4);
      for (let i = 0; i < 7; i++) k.drop(16 + i * 2, 59, 2 + (i >> 1) * 0.5, 2, 3, { hold: 0.7, mat: "ram_cache" }); k.bits(16, 60, 29, 60, 7, 3.5, 0.8);
      k.floor(31, 54, 11, 11, 4, "ram_module", 2.5).check(33, 60).foe("popup", 38, 60).foe("spam_can", 39, 56).crates([[32, 55], [33, 55], [41, 64]]).wall(31, 53, 11, 1, 4, 2).prop("ram_stick", 37, 55).floor(33, 66, 3, 3, 3, "ram_street", 1).disk(1, 34, 67);
      // Elevators up the first tower, one color at a time
      k.phase(0, 43, 58, 4.5, 3, 3).phase(1, 47, 58, 5, 3, 3).phase(0, 51, 58, 5.5, 3, 3).floor(55, 54, 9, 10, 5.5, "ram_street", 3).foe("junk_mail", 59, 59).foe("web_crawler", 60, 56).check(56, 62).block(55, 48, 9, 6, 0, 11, "ram_tower").prop("billboard", 62, 54, { soft: true }).plat(65, 57, 5.5, 3, 3, [[0, 0, 5.5]], { speed: 2.2, ride: false, mat: "ram_cache" });
      k.floor(65, 50, 6, 6, 11, "ram_module", 2).foe("spam_can", 69, 52).bits(66, 53, 57, 51, 6).foe("popup", 57, 50).stairs(55, 47, 4, 2, 11, "N", "ram_module").sign(63, 52, "Elevator music is available in the elevator. Please hum.");
      // The bridge of bars between the towers
      k.floor(53, 41, 8, 5, 12, "ram_module", 2).check(59, 43).item("heart", 54, 42); for (let i = 0; i < 6; i++) k.drop(50 - i * 2, 42, 12 + (i % 2) * 0.5, 2, 3, { hold: 0.6, mat: "ram_cache" }); k.foe("junk_mail", 46, 44, { z: 12 }).bits(51, 43, 40, 43, 6, 13);
      k.block(29, 36, 10, 11, 4, 12, "ram_tower").foe("popup", 33, 42).foe("leak_blob", 36, 38).crates([[30, 37], [31, 37], [30, 38]]).plat(30, 32, 12, 3, 3, [[0, 0, 4]], { speed: 2, mat: "ram_cache" }).block(29, 24, 9, 7, 6, 16, "ram_module").bits(31, 33, 31, 33, 1, 16.6).foe("web_crawler", 35, 26).check(30, 29).dress("street_lamp", [[29, 24], [37, 24]]);
      k.floor(24, 38, 4, 4, 11, "ram_street", 1).disk(2, 25, 39).phase(1, 39, 27, 16, 3, 3).phase(0, 43, 26, 16.5, 3, 3).phase(1, 47, 25, 17, 3, 3).floor(51, 20, 13, 9, 17, "ram_street", 3).wall(51, 19, 13, 1, 17, 3).foes("junk_mail", [[56, 24], [60, 26]]).foe("spam_can", 58, 22).exit(61, 24).light(61, 24, 19.5, [1, 0.6, 1.2], 5).prop("billboard", 57, 20, { soft: true });
      k.block(44, 16, 4, 4, 14, 18.5, "ram_tower").disk(3, 45, 17).item("fragment", 47, 18).phase(0, 45, 21, 17.5, 2, 2).secret(44, 16, 4, 4, "The Other 58 Percent");
    },
  },
  "09": {
    par: 170, env: { sun: [0.62, 0.72, 0.6], ambient: [0.17, 0.22, 0.24], sky: [0.3, 0.42, 0.4], fog: [0.03, 0.07, 0.05], back: [[0.05, 0.14, 0.12], [0.015, 0.04, 0.05], [0.65, 1, 0.3]] }, make(k) {
      k.size(66, 66, 12).use("ram_leak", "ram_module", "ram_chip");
      const W = (x, y, w, d) => k.block(x, y, w, d, 0, 5, "ram_chip"), H = (x, y, w, d, z = 2.55) => k.cut(x, y, w, d, 1, 3).liquid(x, y, w, d, z, 3, [0.3, 0.1]);
      // One big floor that leaks, with walls you can't see over (but we can)
      k.block(4, 6, 54, 54, 0, 3, "ram_leak"); k.wall(3, 4, 56, 2, 0, 7).wall(2, 4, 2, 57, 0, 7);
      k.at(8, 55).pip(11, 52, ["Memory Leak Maze. Somebody forgot to close something.", "Three valves drain the middle. They're somewhere. It's a maze.", "The green stuff is old memories. Don't step in old memories."]);
      W(4, 49, 14, 1); W(22, 49, 1, 11); W(22, 42, 1, 4); W(10, 42, 12, 1); W(10, 34, 1, 8); W(4, 26, 14, 1); W(16, 27, 1, 9); W(22, 34, 8, 1); W(29, 35, 1, 12); W(29, 52, 1, 8); W(23, 26, 1, 5);
      W(36, 48, 14, 1); W(36, 40, 1, 8); W(43, 34, 15, 1); W(50, 41, 1, 7); W(22, 18, 14, 1); W(35, 10, 1, 8); W(42, 18, 1, 8); W(42, 26, 9, 1); W(50, 13, 1, 7); W(10, 12, 1, 8); W(16, 6, 1, 7);
      H(16, 52, 5, 4); H(5, 36, 4, 5); H(24, 53, 4, 4); H(12, 36, 3, 4); H(31, 54, 4, 3); H(52, 50, 5, 3); H(44, 42, 4, 4); H(52, 36, 5, 3); H(25, 20, 5, 3); H(44, 20, 5, 4); H(37, 11, 4, 3); H(5, 14, 4, 5); H(18, 7, 4, 4);
      k.floor(18, 53, 1, 2, 3, "ram_module", 2).bits(16, 50, 21, 50, 4).foes("leak_blob", [[19, 46], [13, 31], [33, 44], [48, 38], [30, 14]]).foe("web_crawler", 26, 40).foe("spam_can", 40, 51).foe("popup", 54, 46).foe("popup", 13, 22).foe("junk_mail", 46, 30).foe("web_crawler", 38, 21).foe("spam_can", 54, 24);
      k.button("valve", 7, 30, "yellow").button("valve", 54, 56, "yellow").button("valve", 54, 9, "yellow").check(25, 45).check(46, 54).check(39, 28).bits(24, 45, 28, 45, 3).bits(31, 50, 46, 50, 6).bits(37, 37, 48, 37, 5).bits(14, 9, 14, 24, 6).bits(37, 16, 48, 16, 5);
      k.crates([[5, 28], [6, 28], [24, 58], [27, 51], [56, 58], [47, 14], [48, 14], [12, 17]]).crates([[33, 38]], { type: "bits" }).item("heart", 45, 46).item("armor", 26, 29).item("energy", 34, 57).dress("ram_stick", [[8, 45], [40, 44], [30, 23]], {}).chest(19, 39, ["bits", "energy"]);
      // The drain in the middle
      k.block(28, 27, 12, 7, 3, 4, "ram_module").gate("valve", 28, 29, 1, 3, 4, 2).wall(28, 27, 12, 1, 4, 2).wall(28, 32, 1, 2, 4, 2).wall(28, 28, 1, 1, 4, 2).wall(28, 33, 12, 1, 4, 1).wall(39, 28, 1, 5, 4, 1).stairs(26, 29, 3, 2, 3, "E", "ram_module").exit(36, 30).light(35, 30, 6.5, [0.6, 1.3, 0.5], 6).sign(23, 31, "Three yellow valves. The drain opens when all of them are pressed.");
      // Disks in dead ends, and one on top of the walls
      k.disk(1, 6, 24).disk(2, 33, 9).crack(23, 6, 1, 4, 3, 1.5).block(23, 10, 12, 1, 3, 5, "ram_chip").item("fragment", 30, 7).secret(24, 6, 11, 4, "A Leak Nobody Reported"); k.block(56, 28, 2, 4, 3, 5, "ram_tower").spring(56, 33, 11).portal(6, 9, "s2").crack(9, 6, 1, 6, 3, 2).block(4, 11, 5, 1, 3, 5.5, "ram_chip").disk(3, 56, 29, 5);
    },
  },
  "10": {
    par: 180, env: { sun: [0.9, 0.7, 0.75], ambient: [0.26, 0.15, 0.32], sky: [0.44, 0.3, 0.55], back: [[0.25, 0.05, 0.2], [0.05, 0.01, 0.08], [1, 0.45, 0.55]] }, make(k) {
      k.size(74, 66, 16).use("ram_street", "ram_module", "ram_tower");
      k.floor(4, 48, 11, 11, 3, "ram_street", 3).block(4, 42, 11, 6, 0, 9, "ram_tower").at(7, 54).pip(10, 51, ["You have 1 new message. It has 4,096 attachments.", "Whatever it offers you in there: it isn't free."]).dress("mailbox", [[5, 49], [13, 49]]).bits(10, 54, 14, 54, 3);
      k.phase(0, 16, 52, 3, 3, 3).phase(1, 20, 51, 3.5, 3, 3).floor(24, 48, 9, 9, 4, "ram_module", 3).foe("spam_can", 29, 50).foe("junk_mail", 28, 53).wall(24, 47, 9, 1, 4, 2).crates([[25, 48], [26, 48]]).item("armor", 31, 54).floor(26, 58, 3, 3, 3, "ram_chip", 1).disk(1, 27, 59);
      k.block(18, 40, 5, 5, 0, 6, "ram_tower").disk(2, 20, 42).floor(23, 44, 2, 3, 5, "ram_chip", 1).cut(24, 47, 1, 1, 4, 6);
      k.plat(34, 51, 4, 2, 3, [[4, 0, 1]], { speed: 1.9, mat: "ram_cache" }).floor(41, 47, 8, 8, 5, "ram_street", 3).check(43, 52).item("heart", 47, 48).item("energy", 47, 53).crates([[42, 48], [43, 48]]).foe("popup", 46, 50).sign(44, 47, "INBOX (1). Please wipe your feet.");
      k.stairs(44, 46, 4, 2, 5, "N").floor(43, 41, 6, 4, 6, "ram_module", 2).disc(45, 27, 13.5, 6, "ram_street", 3).wall(44, 13, 3, 1, 6, 3).gate("boss", 43, 40, 6, 1, 6, 1.5, { lock: true }).boss("email_scam", 45, 26, 10).dress("mailbox", [[37, 20], [53, 20], [37, 34], [53, 34]]).light(45, 27, 9.5, [1.1, 0.5, 0.7], 7);
      k.floor(60, 25, 4, 4, 6, "ram_chip", 1).disk(3, 62, 26).item("fragment", 61, 28).crates([[60, 25]]);
    },
  },
  s2: {
    par: 90, env: { sun: [0.8, 0.9, 1], back: [[0.02, 0.12, 0.2], [0.01, 0.03, 0.07], [0.3, 1, 1]] }, make(k) {
      k.size(64, 48, 14).use("ram_cache", "ram_chip", "ram_module");
      // Memory that lives on the hard disk: everything takes turns
      k.floor(3, 30, 8, 8, 3, "ram_module", 2).at(5, 34).sign(8, 31, "The swap file. When memory runs out, everybody takes turns existing.").bits(7, 34, 10, 34, 3);
      k.phase(0, 12, 32, 3, 3, 3).phase(1, 16, 32, 3.5, 3, 3).phase(0, 20, 32, 4, 3, 3).phase(1, 20, 28, 4.5, 3, 3).phase(0, 20, 24, 5, 3, 3).bits(13, 33, 21, 33, 5, 4.6).bits(21, 29, 21, 25, 3, 5.6);
      k.floor(24, 20, 9, 8, 5.5, "ram_chip", 2).check(26, 24).foe("popup", 30, 23).item("heart", 31, 21).floor(26, 30, 3, 3, 4.5, "ram_module", 1).disk(1, 27, 31);
      k.phase(1, 34, 22, 5.5, 3, 3).phase(0, 38, 22, 5.5, 3, 3).phase(1, 42, 22, 6, 3, 3).phase(0, 38, 18, 6.5, 3, 3).phase(1, 38, 14, 7.5, 3, 3).floor(37, 8, 5, 5, 8.5, "ram_module", 1).disk(2, 39, 10).bits(38, 23, 43, 23, 4, 6.8);
      k.floor(46, 18, 12, 10, 6.5, "ram_cache", 2).wall(46, 17, 12, 1, 6.5, 2).exit(55, 22).chest(48, 19, ["bits", "bits", "life"]).item("heart_max", 50, 19).item("fragment", 57, 27).foe("junk_mail", 52, 24).foe("junk_mail", 50, 21).floor(50, 30, 3, 3, 5.5, "ram_chip", 1).disk(3, 51, 31);
    },
  },
};
