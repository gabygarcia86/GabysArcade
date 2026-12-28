/* World 5, Hard Drive Hell. Spinning platters, folders in folders, the Recycle Bin and the Firewall. */
import { make } from "../level_kit.mjs";

export default [
  make("21", 5, "The Storage Sector", 212, 42, { tint: null, hint: "Platters turn. Portals wait at the rim." }, (l) => {
    l.g(0, 28, 16).start(3, 28).sign(6, 28, "STORAGE SECTOR. 5,400 rotations per minute. Hold on to something.").en("corruptfile", 12, 28).c(8, 26, 5);
    l.pool(16, 39, 82, 3).orbit(25, 27, 5, 4, 480, 1).c(24, 20, 4).a(35, 26, 3, 16).orbit(45, 25, 5, 4, 480, -1).c(44, 18, 4).a(55, 24, 6, 18).cp(57, 24).ens("drone", [[30, 14], [50, 13]]);
    // Two wheels stacked: ride the upper one to a high shelf
    l.orbit(69, 24, 6, 5, 480, 1).a(66, 13, 8, 1).p(63, 15, 2).c(67, 12, 6).orbit(80, 14, 5, 4, 480, -1).a(88, 11, 7, 1).disk(92, 9).c(89, 10, 3).ens("wingvirus", [[76, 7]]).a(80, 25, 14, 17).ens("zombieprocess", [[88, 25]]).en("datavirus", 84, 20).item("gem", 94, 10);
    l.a(98, 23, 16, 19).p(95, 24, 2).ens("corruptfile", [[106, 23]]).cp(100, 23).e(98, 27, 14, 5).e(114, 23, 5, 19).ladder(113, 23, 9).e(112, 27, 2, 5).t("L", 113, 24, 1, 8).a(98, 32, 21, 10).ens("lagghost", [[106, 29]]).c(101, 31, 8).t("C", 100, 27, 1, 5).disk(98, 30).secret(98, 27, 2, 5).item("silicon", 99, 31);
    // Read head: a slim arm over a giant wheel, warp at the far rim
    l.a(119, 22, 6, 20).p(114, 23, 2).p(117, 21, 2).orbit(135, 21, 8, 6, 480, 1).c(134, 11, 4).c(134, 20, 4).pool(125, 39, 24, 3).a(136, 29, 1, 1).a(131, 34, 10, 1).p(130, 31, 1).p(141, 32, 2).exit("warp_door", 136, 34).secret(131, 30, 10, 4).c(132, 33, 3).a(149, 21, 12, 21).ens("firebot", [[156, 21]]).cp(151, 21);
    l.pool(161, 39, 36, 3).orbit(170, 20, 5, 3, 240, 1).a(180, 19, 3, 23).orbit(190, 18, 5, 3, 240, -1).ens("drone", [[180, 11]]).c(169, 13, 4).c(189, 11, 4).a(178, 9, 6, 1).disk(181, 7).c(179, 8, 2).p(174, 11, 2).p(185, 11, 2).a(199, 20, 13, 22).ens("corruptfile", [[204, 20]]).goal(208, 20);
    l.en("attachment", 160, 21).en("brokenusb", 90, 25);
  }),

  make("22", 5, "File System Frenzy", 160, 60, { tint: "#ffe890", hint: "C:/ > Folders > More Folders > Regret." }, (l) => {
    // Six folders, each a room; doors join them
    l.g(0, 0, 160, 60);
    // C:/ (hub)
    l.e(2, 4, 44, 12).start(5, 16).sign(8, 16, "C:/ This drive has 3 folders. Press UP at a door to open one.").a(20, 13, 8, 3).a(30, 10, 8, 6).c(20, 12, 8).c(30, 9, 8).ens("corruptfile", [[17, 16]]).cp(12, 16);
    l.sign(23, 13, "FOLDER: Documents").sign(33, 10, "FOLDER: Downloads (unsafe)").sign(41, 16, "FOLDER: System. Do not open. Seriously.").gate(39, 4, 12, "sys", 2);
    // Documents: paper hills
    l.door(26, 13, 54, 16).e(52, 4, 46, 12).a(60, 13, 6, 3).a(66, 11, 6, 5).a(72, 9, 5, 7).p(79, 9, 3).ens("corruptfile", [[69, 11], [84, 16]]).ens("envelope", [[78, 6], [88, 7]]).spikes(77, 16, 6).c(60, 12, 5).c(66, 10, 5).c(72, 8, 5).c(79, 8, 3).a(86, 12, 4, 1).p(83, 14, 2).item("shield", 88, 11).sw(94, 16, "sys").c(86, 15, 6);
    l.t("C", 98, 12, 1, 4).e(99, 11, 7, 5).disk(104, 14).secret(99, 11, 7, 5).item("gem", 101, 15);
    // Downloads: attachments and pop-ups
    l.door(36, 10, 6, 34).e(2, 22, 60, 12).cp(10, 34).ens("attachment", [[18, 34], [34, 34]]).ens("popup", [[26, 26], [44, 26]]).a(14, 31, 3, 3).a(22, 30, 6, 1).a(30, 28, 3, 6).pool(37, 32, 9, 2).e(37, 34, 0).p(38, 30, 2).p(42, 28, 2).a(46, 28, 4, 6).p(50, 31, 2).ens("mailbomb", [[52, 34]]).sw(58, 34, "sys").c(14, 30, 3).c(22, 29, 6).c(38, 29, 2).c(42, 27, 2).c(50, 32, 6);
    l.a(20, 25, 5, 1).p(17, 28, 2).p(25, 27, 2).door(22, 25, 70, 32).item("energy", 47, 27);
    // Secret folder "New Folder (2)", from the door high in Downloads
    l.e(67, 22, 28, 10).sign(72, 32, "New Folder (2). Nobody has ever been here. Not even New Folder (1).").fan(80, 32, 8).a(84, 25, 8, 1).disk(90, 23).box(85, 23, 4, 2).secret(67, 22, 28, 10).ens("lagghost", [[88, 29]]).item("heart_container", 93, 31).c(74, 30, 5);
    // System: down the stairs of doom
    l.door(44, 16, 5, 44).e(2, 38, 80, 6).cp(9, 44).ens("zombieprocess", [[18, 44], [30, 44]]).a(22, 41, 4, 3).flame(35, 44, 60, 100).flame(40, 44, 60, 100, 80).ens("firebot", [[46, 44]]).a(50, 41, 6, 3).spikes(56, 44, 5).p(58, 41, 2).ens("rogueapp", [[68, 44]]).c(12, 42, 8).c(34, 40, 8).c(51, 40, 4);
    l.e(82, 38, 6, 18).p(82, 44, 3).p(85, 47, 3).p(82, 50, 3).p(85, 53, 3).c(86, 46).c(83, 49).c(86, 52).e(82, 50, 70, 6).ambush(94, 50, 26, 6, [["corruptfile", 104, 56], ["shieldvirus", 110, 52], ["drone", 106, 51], ["zombieprocess", 114, 56]], [[92, 50, 6], [121, 50, 6]]).cp(124, 56).p(98, 53, 3).item("heart", 107, 54);
    l.a(128, 53, 5, 3).ens("firebot", [[138, 56]]).c(128, 52, 5).e(140, 40, 4, 10).p(140, 47, 2).p(142, 44, 2).p(140, 41, 2).p(140, 50, 2).p(142, 53, 2).t("S", 144, 40, 3, 3).e(147, 39, 7, 5).disk(151, 42).secret(147, 39, 7, 5).p(142, 43, 0).a(144, 43, 3, 1).box(148, 41, 2, 2).goal(148, 56);
  }),

  make("23", 5, "Recycle Bin Run", 268, 32, { tint: "#b0ff9a", hint: "The bin empties at the back. Do not be at the back." }, (l) => {
    // The purge follows from start to finish
    l.g(0, 22, 20).start(5, 22).sign(8, 22, "RECYCLE BIN. Emptying now. You have 30 seconds to regret everything.").purge(14, 1.34, 246).c(12, 20, 6);
    l.g(20, 23, 14).ens("corruptfile", [[28, 23]]).a(25, 20, 3, 3).c(25, 19, 3).fall(35, 22, 3, 3).a(45, 21, 8, 11).t("B", 49, 18, 2, 3).p(46, 18, 2).c(36, 20).c(39, 20).c(42, 20);
    // Choice: compactor below, conveyor above
    l.t(">", 54, 17, 14).a(54, 18, 14, 1).p(51, 19, 0).p(51, 17, 2).g(54, 25, 16).p(53, 22, 1).crusher(58, 19, 6, 120).crusher(63, 19, 6, 120, 60).c(55, 15, 12).c(56, 24, 12).ens("flybug", [[62, 12]]).item("heart", 68, 23).p(70, 22, 3).a(74, 19, 8, 13).c(70, 21, 3);
    l.a(83, 11, 6, 1).p(79, 16, 2).p(80, 13, 2).disk(87, 9).c(84, 10, 3).a(86, 20, 8, 12).p(82, 21, 0).ens("hopper", [[91, 20]]).spikes(88, 20, 0).fall(95, 19, 4, 4).c(95, 17).c(99, 17).c(103, 17).c(107, 17).ens("envelope", [[104, 12]]);
    l.a(112, 18, 12, 14).t("D", 116, 15, 2, 3).p(113, 15, 2).ens("deadpixel", [[121, 18]]).spring(123, 18, 6.4).a(127, 13, 10, 2).c(128, 12, 8).a(126, 21, 14, 11).ens("bombug", [[132, 21]]).c(127, 19, 10).p(140, 18, 3).p(145, 16, 3).c(140, 17, 3).c(145, 15, 3);
    // Junk pile: a hollow heap with a secret exit for the quick
    l.a(150, 18, 20, 14).e(154, 20, 14, 4).t("S", 150, 21, 4, 3).e(148, 21, 2, 3).a(147, 24, 3, 8).p(148, 21, 2).exit("bonus_door", 163, 24).secret(154, 20, 14, 4).disk(166, 22).c(156, 23, 5).ens("sparkbug", [[160, 18]]).c(152, 16, 14).e(150, 20, 4, 1).a(150, 18, 4, 3);
    l.mp(171, 18, 3, 6, 0, 120).a(182, 18, 6, 14).t(">", 190, 18, 10).a(190, 19, 10, 1).t("<", 202, 17, 6).a(202, 18, 6, 1).c(173, 16, 6).c(191, 16, 8).ens("drone", [[186, 10], [200, 10]]).pool(170, 30, 42, 2);
    l.a(210, 18, 12, 14).ens("zombieprocess", [[217, 18]]).p(213, 15, 2).p(216, 12, 2).a(219, 10, 5, 1).disk(222, 8).t("a", 224, 17, 3).t("a", 229, 16, 3).c(225, 15).c(230, 15).a(234, 17, 34, 15).ens("corruptfile", [[244, 17]]).spikes(239, 17, 2).item("shield", 250, 15).cp(252, 17).sign(255, 17, "Restored to original location. You smell like old JPEGs.").goal(262, 17);
    l.en("mailbomb", 80, 19).en("attachment", 256, 17);
  }),

  make("24", 5, "Firewall Fortress", 224, 44, { tint: "#ff8a60", hint: "It keeps bad things out. It has decided you are a bad thing." }, (l) => {
    l.g(0, 32, 18).start(3, 32).sign(6, 32, "FIREWALL. Papers, please.").ens("firebot", [[13, 32]]).c(9, 30, 4);
    // Outer wall with fire jets on the ramparts
    l.a(18, 29, 4, 15).a(22, 26, 4, 18).a(26, 23, 20, 21).flame(29, 23, 60, 120).flame(34, 23, 60, 120, 60).flame(39, 23, 60, 120, 120).ens("firebot", [[43, 23]]).c(28, 21, 14).e(28, 30, 16, 5).t("C", 26, 30, 2, 5).e(24, 30, 2, 5).e(22, 32, 2, 3).a(15, 35, 9, 9).e(15, 32, 9, 3).t("C", 18, 32, 1, 3).disk(41, 33).secret(28, 30, 16, 5).ens("shieldvirus", [[36, 31]]).box(31, 33, 5, 2).item("armor_piece", 43, 34);
    // Checkpoint gates: three switches in three towers
    l.g(46, 30, 52).cp(48, 30).a(54, 22, 5, 2).ladder(56, 22, 8).sw(58, 22, "fw").zap(62, 23, 7, "v", 70, 100).ens("firebot", [[66, 30]]).a(70, 26, 3, 4).a(75, 21, 6, 2).p(72, 23, 2).sw(79, 21, "fw").ens("drone", [[68, 17]]).zap(84, 23, 7, "v", 70, 100, 85).ens("rogueapp", [[88, 30]]).c(60, 28, 6).c(75, 20, 4).flame(77, 30, 60, 100).flame(81, 30, 60, 100, 80);
    l.a(98, 10, 4, 34).e(98, 25, 4, 5).g(98, 30, 4).gate(99, 25, 5, "fw", 2);
    // Inner keep: up a burning staircase
    l.g(102, 30, 22).ambush(105, 16, 17, 14, [["firebot", 112, 30], ["firebot", 118, 30], ["wingvirus", 108, 20], ["shieldvirus", 116, 22]], [[104, 16, 14]]).a(104, 14, 20, 2).p(106, 27, 3).p(112, 24, 3).p(118, 21, 3).p(112, 18, 3).e(112, 14, 3, 2).c(107, 26).c(113, 23).c(119, 20).c(113, 17).a(124, 16, 3, 28).item("heart", 120, 19);
    l.a(102, 4, 24, 2).a(102, 6, 2, 8).disk(105, 11).c(106, 13, 5).p(112, 14, 3).ens("sparkbug", [[121, 14]]).cp(117, 14).c(118, 12, 6);
    // Moat of molten rules
    l.a(127, 18, 4, 26).pool(131, 40, 42, 4).mp(132, 18, 3, 7, 0, 160).a(143, 18, 3, 26).flame(144, 18, 50, 110).fall(148, 17, 2, 4).a(156, 16, 3, 28).flame(157, 16, 50, 110, 80).mp(161, 16, 3, 0, 8, 160).mp(166, 24, 3, 5, 0, 160, 40).ens("drone", [[140, 9], [153, 8]]).ens("wingvirus", [[164, 11]]).c(133, 16, 8).c(149, 15).c(153, 15).c(162, 18, 1);
    l.p(162, 12, 2).a(166, 9, 5, 1).disk(169, 7).c(167, 8).a(173, 24, 14, 20).cp(175, 24).ens("zombieprocess", [[182, 24]]);
    // Last inspection: laser hall with a rhythm
    l.a(187, 12, 24, 6).g(187, 24, 37).zap(190, 18, 6, "v", 60, 60).zap(195, 18, 6, "v", 60, 60, 60).zap(200, 18, 6, "v", 60, 60).zap(205, 18, 6, "v", 60, 60, 60).ens("rogueapp", [[198, 24]]).ens("firebot", [[212, 24]]).c(188, 22, 20).goal(219, 24);
    l.en("giantbug", 202, 24).en("datavirus", 92, 24);
  }),

  make("25", 5, "The Final Download", 262, 48, { tint: "#d080ff", hint: "Everything you've learned, in one long progress bar." }, (l) => {
    // One stretch for each world, then the last climb
    l.g(0, 32, 14).start(3, 32).sign(6, 32, "DOWNLOADING COURAGE... 0%").c(9, 30, 4);
    // 20%: motherboard
    l.pool(14, 45, 40, 3).mp(15, 31, 3, 5, 0, 240).a(26, 30, 4, 18).ens("armorbug", [[28, 30]]).mp(32, 29, 3, 0, -7, 240).a(37, 22, 8, 26).ens("sparkbug", [[42, 22]]).zap(37, 14, 8, "v", 70, 110).c(17, 29, 6).c(38, 20, 6).p(47, 24, 3).p(51, 27, 3).c(47, 23, 3).t("S", 45, 30, 1, 0).a(56, 30, 12, 18).cp(58, 30).sign(61, 30, "DOWNLOADING COURAGE... 20%").en("spambot", 65, 30);
    l.e(39, 30, 6, 4).t("S", 44, 30, 1, 4).p(45, 34, 3).p(49, 32, 2).p(49, 30, 2).disk(40, 32).secret(39, 30, 5, 4);
    // 40%: RAM
    l.pool(68, 45, 34, 3).t("a", 69, 28, 3).t("b", 74, 26, 3).t("a", 79, 24, 3).fall(84, 23, 2, 3).t("b", 91, 22, 3).ens("envelope", [[76, 18], [90, 15]]).c(70, 26).c(75, 24).c(80, 22).c(84, 21).c(87, 21).c(92, 20).stream(68, 14, 28, 13, 0.25).a(96, 22, 12, 26).cp(98, 22).sign(101, 22, "DOWNLOADING COURAGE... 40%").en("lockvirus", 105, 18);
    // 60%: graphics card
    l.spring(107, 22, 9.4).a(109, 11, 8, 1).c(110, 10, 6).en("popup", 113, 6).p(119, 9, 3).a(123, 7, 5, 1).disk(126, 5).pool(108, 45, 34, 3).fan(110, 34, 15).a(108, 34, 6, 1).a(114, 21, 6, 1).ens("deadpixel", [[118, 21]]).fall(121, 21, 3, 4).c(121, 19).c(125, 19).c(129, 19).ens("wingvirus", [[127, 14]]).a(134, 21, 14, 27).cp(136, 21).sign(139, 21, "DOWNLOADING COURAGE... 60% (this bit always takes ages)").ens("rogueapp", [[145, 21]]);
    // 80%: processor
    l.t(">", 150, 20, 10).a(150, 21, 10, 1).crusher(153, 10, 10, 160).crusher(157, 10, 10, 160, 80).a(151, 8, 10, 2).flame(163, 20).a(162, 20, 4, 28).a(168, 18, 3, 30).flame(169, 18, 60, 100, 90).a(173, 16, 13, 32).ens("firebot", [[182, 16]]).c(151, 18, 9).c(168, 16, 2).pool(148, 45, 20, 3).cp(175, 16).sign(178, 16, "DOWNLOADING COURAGE... 80%").item("heart", 184, 14);
    // 99%: storage. Down through the platters, a last fight, a last climb
    l.orbit(194, 16, 5, 4, 480, 1).c(193, 9, 4).pool(186, 45, 26, 3).a(203, 17, 8, 31).ens("corruptfile", [[208, 17]]).e(203, 24, 8, 5).t("C", 203, 24, 1, 5).a(198, 29, 5, 1).p(197, 26, 1).p(196, 23, 2).disk(209, 27).secret(204, 24, 7, 5).box(205, 26, 3, 2);
    l.g(211, 20, 51).ambush(215, 6, 20, 14, [["heavyvirus", 224, 13], ["firebot", 226, 20], ["wingvirus", 220, 12], ["drone", 228, 10]], [[213, 6, 14], [236, 6, 14]]).p(219, 16, 4).p(227, 16, 4).item("energy", 223, 11).cp(239, 20).sign(243, 20, "DOWNLOADING COURAGE... 99%... 99%... 99%...").ens("giantbug", [[250, 20]]).c(240, 18, 8).goal(257, 20);
  }),
];
