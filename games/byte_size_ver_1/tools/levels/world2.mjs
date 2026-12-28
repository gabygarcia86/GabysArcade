/* World 2, RAM Rampage. Memory that comes and goes, streams that carry you, and floors that fall. */
import { make } from "../level_kit.mjs";

export default [
  make("06", 2, "Memory Lane", 206, 30, { tint: null, hint: "Blue is there, then red is there. Never both." }, (l) => {
    l.g(0, 22, 22).start(3, 22).sign(6, 22, "MEMORY LANE. Blocks here forget to exist sometimes.").en("deadpixel", 14, 22).c(9, 20, 6);
    // Rhythm one: alternating stepping stones
    l.pool(22, 28, 46);
    ["a", "b", "a", "b"].forEach((ch, k) => l.t(ch, 23 + k * 5, 21 - k, 3).c(24 + k * 5, 19 - k));
    l.a(43, 17, 8, 13).en("hopper", 48, 17).cp(45, 17);
    ["b", "a"].forEach((ch, k) => l.t(ch, 53 + k * 5, 17 + k, 3));
    l.a(63, 19, 5, 11).item("heart", 65, 16);
    // The basement under the lane: drop through at 65 and follow the pins
    l.g(68, 22, 26).e(70, 24, 22, 4).ladder(69, 22, 6).ens("crawler", [[76, 28], [84, 28]]).c(72, 27, 16).g(92, 22, 10).e(94, 24, 6, 4).t("C", 92, 24, 2, 4).secret(94, 24, 6, 4).disk(98, 26).box(95, 26, 2, 2).g(69, 28, 33);
    l.ens("envelope", [[74, 15], [86, 14]]).en("spambot", 88, 22).a(78, 18, 6, 1).p(75, 20, 2).c(78, 17, 6);
    // Rhythm two: a red and blue staircase to the roof
    l.g(102, 22, 8).t("b", 104, 19, 2).t("a", 107, 16, 2).t("b", 104, 13, 2).t("a", 107, 10, 2).a(110, 8, 14, 2).c(111, 7, 6).en("notifier", 118, 5).disk(122, 6).item("silicon", 120, 7);
    // Ground route on the long memory bank
    l.t("a", 110, 21, 6).t("b", 118, 21, 6).t("a", 126, 21, 6).c(111, 19, 4).c(119, 19, 4).c(127, 19, 4).pool(110, 28, 26).ens("flybug", [[116, 16], [128, 15]]);
    l.g(136, 21, 18).cp(138, 21).en("lockvirus", 146, 18).en("sparkbug", 150, 21).a(142, 17, 4, 1).item("energy", 144, 16).p(150, 19, 3);
    // Tower of forgetting: an island to cross on, and above it a blue block, then a red one, up to a disk. Never put
    // two blocks of one color above each other within a jump: they're solid at the same time, so the upper one is a ceiling
    l.a(154, 17, 4, 13).a(166, 17, 4, 13).p(159, 17, 6).t("a", 160, 14, 3).t("b", 165, 12, 3).disk(161, 8).p(160, 9, 4).c(161, 16, 2).c(161, 13).c(166, 11).pool(158, 28, 8).ens("virus", [[162, 6]]);
    l.t("a", 172, 17, 2).t("b", 176, 18, 2).t("a", 180, 19, 2).arc(171, 15, 10, 1).pool(170, 28, 14).g(184, 21, 22).ens("deadpixel", [[190, 21], [196, 21]]).en("hopper", 193, 21).goal(202, 21);
    l.ens("speedvirus", [[134, 16], [178, 18]]).ens("splitvirus", [[60, 22], [170, 21]]).en("mailbomb", 100, 22);
  }),

  make("07", 2, "Cache Me If You Can", 176, 48, { tint: "#a8ffd8", hint: "Switches open gates. One gate leads somewhere strange." }, (l) => {
    // A closed maze of tunnels on three floors
    l.g(0, 0, 176, 48).e(1, 8, 26, 7).start(3, 15).sign(6, 15, "CACHE TUNNELS. Red switch, open gate. Simple. Suspiciously simple.").en("crawler", 15, 15).c(10, 13, 8);
    l.e(27, 8, 4, 34).p(27, 15, 4).p(27, 19, 2).p(29, 23, 2).p(27, 27, 2).p(29, 31, 2).p(27, 35, 2).p(29, 38, 2).c(28, 18).c(29, 22).c(28, 26).c(29, 30).c(28, 34);
    // Top floor: gate one is right there, its switch is at the bottom
    l.e(31, 9, 34, 6).gate(33, 9, 6, "one").ens("deadpixel", [[42, 15], [52, 15]]).a(46, 12, 5, 3).c(46, 11, 5).en("spambot", 58, 15).item("gem", 64, 13);
    // Middle floor
    l.e(31, 22, 40, 6).ens("armorbug", [[40, 28]]).en("notifier", 48, 24).p(36, 25, 3).a(54, 25, 3, 3).spikes(50, 28, 4).c(36, 24, 3).c(50, 25, 4).en("bombug", 62, 28).cp(33, 28).gate(66, 22, 6, "two").item("shield", 58, 27);
    // Bottom floor: switch one behind a hopper pen
    l.e(9, 36, 18, 6).ens("hopper", [[18, 42], [14, 42]]).sw(11, 42, "one").c(14, 40, 8).e(31, 36, 30, 6).ens("crawler", [[38, 42], [46, 42]]).spikes(42, 42, 2).p(41, 39, 4).en("datavirus", 52, 38).sw(58, 42, "two").c(34, 41, 6).c(48, 40, 6);
    l.t("S", 6, 37, 3, 3).e(2, 34, 4, 6).secret(2, 34, 4, 6).disk(3, 35).p(2, 37, 2).box(3, 38, 3, 2);
    // Behind gate one: the way up and across, and the first shaft down
    l.e(65, 4, 8, 11).p(66, 12, 3).p(70, 9, 3).p(66, 6, 3).c(67, 11).c(71, 8).e(73, 4, 24, 5).ens("envelope", [[80, 6], [90, 6]]).c(75, 7, 10).e(97, 4, 5, 24).p(97, 12, 2).p(100, 16, 2).p(97, 20, 2).p(100, 24, 2).disk(100, 6);
    l.t("C", 102, 5, 2, 4).e(104, 4, 9, 5).secret(104, 4, 9, 5).exit("warp_door", 110, 9).item("heart_container", 106, 8).box(107, 7, 2, 2);
    // Behind gate two: straight through with a crowd
    l.e(71, 22, 26, 6).cp(74, 28).ambush(78, 22, 16, 6, [["spambot", 90, 28], ["deadpixel", 86, 28], ["envelope", 84, 24]], [[77, 22, 6], [95, 22, 6]]).a(82, 25, 3, 1).item("heart", 83, 24);
    // The junction: down to the big cache
    l.e(97, 28, 5, 14).p(97, 31, 2).p(100, 34, 2).p(97, 37, 2).p(100, 39, 1).e(85, 36, 12, 6).t("B", 94, 36, 2, 6).disk(87, 40).secret(85, 36, 9, 6).item("item", 0, 0);
    l.objects.pop();
    l.e(102, 34, 34, 8).ens("sparkbug", [[110, 42]]).a(114, 39, 4, 3).a(118, 36, 4, 6).spikes(122, 42, 6).p(124, 38, 3).c(114, 38, 4).c(118, 35, 4).c(124, 37, 3).en("lockvirus", 126, 36).sw(133, 42, "three").en("armorbug", 131, 42);
    l.e(136, 16, 5, 26).gate(136, 36, 6, "three").p(136, 39, 1).p(139, 38, 2).p(136, 35, 2).p(139, 32, 2).p(136, 29, 2).p(139, 26, 2).p(136, 23, 2).p(139, 20, 2).ens("virus", [[138, 30]]).c(140, 37).c(136, 34).c(140, 31).c(136, 28).c(140, 25);
    l.e(141, 14, 30, 6).e(136, 14, 5, 3).cp(144, 20).ens("deadpixel", [[150, 20], [156, 20]]).en("notifier", 153, 16).a(159, 18, 3, 2).c(147, 18, 8).goal(167, 20);
    l.ens("speedvirus", [[28, 13], [136, 39]]).en("attachment", 100, 42).en("mailbomb", 104, 42);
  }),

  make("08", 2, "The Data Stream", 216, 32, { tint: "#90d8ff", hint: "Let the current carry you. Most of the time." }, (l) => {
    l.g(0, 22, 18).start(3, 22).sign(6, 22, "THE DATA STREAM. Blue wind pushes you. No refunds.").en("envelope", 13, 17);
    // A river of data: long jumps with a tail wind
    l.pool(18, 29, 60).stream(16, 12, 30, 11, 0.9).a(23, 22, 4, 10).a(33, 21, 4, 11).a(43, 20, 7, 12).arc(27, 19, 7, 2).arc(37, 18, 7, 2).en("flybug", 31, 14).cp(47, 20);
    // Up streams: elevators made of wind
    l.stream(52, 6, 3, 22, 0, -0.62).c(53, 24, 8, 0, -2).a(56, 10, 10, 2).ens("deadpixel", [[62, 10]]).c(57, 9, 6).disk(64, 7).a(63, 8, 4, 1).p(60, 8, 2);
    l.a(56, 20, 8, 12).en("hopper", 60, 20).a(68, 18, 4, 14).a(75, 16, 6, 16).arc(64, 17, 4, 1).arc(72, 15, 3, 1).en("notifier", 71, 12);
    // Head wind: walk against the river between shelters
    l.g(81, 18, 40).stream(83, 8, 36, 10, -1.0).a(88, 15, 2, 3).a(97, 15, 2, 3).a(106, 15, 2, 3).ens("crawler", [[93, 18], [102, 18], [112, 18]]).ens("envelope", [[100, 11], [110, 12]]).c(90, 16, 6).c(99, 16, 6).item("energy", 108, 17).item("shield", 90, 17);
    // Under the head wind: a quiet pipe with a disk
    l.e(84, 21, 34, 4).ladder(83, 18, 7).e(83, 21, 1, 4).t("L", 83, 19, 1, 6).ens("sparkbug", [[96, 25]]).spikes(102, 25, 2).c(87, 24, 8).t("C", 109, 21, 1, 4).disk(115, 23).secret(110, 21, 7, 4).item("armor_piece", 113, 24);
    l.g(121, 20, 14).cp(123, 20).item("weapon_beam", 128, 17).sign(126, 20, "DATA BEAM. It goes through everything. EVERYTHING.").en("lockvirus", 133, 17);
    // Waterfall of bits: ride down, cross, ride up to the secret port
    l.e(135, 0, 6, 32).stream(135, 6, 3, 20, 0, 0.12).a(141, 27, 10, 5).p(135, 27, 6).ens("bombug", [[147, 27]]).c(142, 25, 6).stream(151, 5, 3, 23, 0, -0.62).c(152, 24, 8, 0, -2).a(154, 8, 9, 2).exit("bonus_door", 160, 8).c(156, 7, 3).secret(154, 4, 9, 4).a(151, 28, 3, 4);
    l.a(154, 22, 8, 10).en("spambot", 159, 22);
    // Rapids: cross winds over the pool
    l.pool(162, 29, 36).a(166, 21, 3, 11).a(174, 21, 3, 11).a(182, 20, 3, 12).a(190, 19, 3, 13).stream(162, 8, 14, 13, -0.55).stream(177, 7, 18, 13, 0.55).ens("flybug", [[171, 13], [187, 12]]).arc(169, 18, 5, 1).arc(177, 18, 5, 1).arc(185, 17, 5, 1).a(177, 13, 3, 1).p(174, 17, 2).p(176, 15, 1).disk(178, 11);
    l.g(196, 21, 20).ens("deadpixel", [[202, 21]]).en("datavirus", 206, 17).goal(212, 21);
    l.ens("speedvirus", [[80, 14], [196, 18]]).en("splitvirus", 120, 15).en("attachment", 212, 21);
  }),

  make("09", 2, "RAM Rush", 232, 30, { tint: "#ffb8f0", hint: "Something behind you is deleting the level. Run." }, (l) => {
    l.g(0, 22, 24).start(4, 22).sign(7, 22, "WARNING: garbage collection in progress. You are garbage. RUN!").purge(18, 1.42, 128).c(12, 20, 8);
    l.fall(25, 21, 3, 3).a(35, 20, 9, 10).en("crawler", 40, 20).c(26, 19).c(29, 19).c(32, 19).t("B", 41, 17, 2, 3).p(38, 17, 2).a(38, 14, 8, 1).c(39, 13, 6);
    l.p(46, 18, 4).p(52, 16, 4).p(58, 18, 4).fall(63, 19, 3, 3).a(72, 20, 12, 10).spikes(76, 20, 2).ens("hopper", [[81, 20]]).c(47, 17, 3).c(53, 15, 3).c(59, 17, 3);
    // High road over the chase: a disk for the brave
    l.p(84, 17, 3).fall(88, 15, 3, 3).a(97, 13, 4, 1).disk(99, 11).c(88, 13).c(91, 13).c(94, 13).fall(102, 15, 2, 3);
    l.a(86, 22, 14, 8).ens("deadpixel", [[94, 22]]).t("a", 101, 21, 3).t("a", 106, 20, 3).fall(110, 19, 2, 3).a(116, 18, 12, 12).c(102, 19, 2).c(107, 18, 2).spikes(121, 18, 2);
    l.a(128, 18, 14, 12).cp(133, 18).sign(136, 18, "Garbage collected. You were not on the list. Yet.").item("heart", 139, 16);
    // Now slower and meaner: moving memory over nothing
    l.mp(143, 18, 3, 6, 0, 240).mp(153, 16, 3, 0, 5, 240, 60).mp(158, 16, 3, 6, 0, 240, 120).c(145, 16, 6).c(160, 14, 6).ens("envelope", [[149, 13], [163, 11]]).a(169, 18, 10, 12).en("lockvirus", 173, 15).t("D", 170, 15, 2, 3);
    l.e(172, 21, 5, 4).a(169, 25, 10, 5).t("C", 178, 21, 1, 4).e(177, 21, 1, 4).p(180, 25, 3).p(180, 21, 2).p(183, 23, 2).disk(173, 23).secret(172, 21, 6, 4).box(174, 23, 2, 2);
    l.p(180, 17, 3).fall(185, 16, 4, 4).ens("flybug", [[190, 11], [198, 12]]).c(185, 14).c(189, 14).c(193, 14).c(197, 14).a(202, 17, 8, 13).cp(204, 17).en("spambot", 208, 17);
    l.t("b", 211, 15, 2).t("a", 214, 12, 2).p(210, 9, 3).disk(211, 7).c(214, 11).p(212, 19, 3).a(216, 20, 16, 10).ens("deadpixel", [[221, 20]]).en("sparkbug", 224, 20).goal(228, 20);
    l.ens("speedvirus", [[120, 14], [214, 14]]).en("splitvirus", 212, 20);
  }),

  make("10", 2, "Memory Overload", 72, 118, { tint: "#ff9ab0", hint: "The memory leak is rising. So should you.", vertical: true }, (l) => {
    // A tower. A leak floods it from below.
    l.a(0, 0, 3, 118).a(69, 0, 3, 118).g(0, 112, 72).start(8, 112).sign(12, 112, "MEMORY LEAK DETECTED. Please evacuate upwards.").o("flood", 0, 0, { speed: 0.34, top: 12, delay: 260 }).en("crawler", 24, 112).c(16, 110, 8);
    l.p(28, 109, 5).p(35, 106, 5).p(43, 104, 6).a(52, 102, 17, 2).ens("deadpixel", [[60, 102]]).c(29, 108, 3).c(36, 105, 3).c(44, 103, 4);
    l.t("a", 47, 99, 4).t("b", 40, 97, 4).t("a", 33, 95, 4).a(12, 93, 18, 2).en("hopper", 20, 93).c(48, 98, 2).c(41, 96, 2).c(34, 94, 2).item("shield", 14, 92);
    // Side pocket in the left wall
    l.a(3, 80, 8, 12).e(3, 86, 7, 4).t("C", 10, 86, 1, 4).p(12, 90, 3).disk(4, 88).secret(3, 86, 7, 4).c(6, 88, 3).a(3, 93, 9, 2);
    l.mp(16, 88, 3, 17, 0, 240).c(18, 86, 12).a(38, 86, 10, 2).cp(42, 86).en("spambot", 46, 86).p(50, 83, 4).p(56, 80, 4).p(50, 77, 4).p(56, 74, 4).ens("envelope", [[60, 78]]).c(51, 82, 2).c(57, 79, 2).c(51, 76, 2);
    l.a(28, 72, 26, 2).ens("sparkbug", [[36, 72]]).en("notifier", 44, 68).spikes(40, 72, 2).zap(32, 66, 6, "v", 70, 110).c(30, 70, 8);
    l.stream(20, 52, 4, 24, 0, -0.62).a(12, 76, 14, 2).p(24, 74, 4).c(21, 72, 9, 0, -2).a(25, 54, 14, 2).cp(28, 54).en("armorbug", 34, 54).item("heart", 37, 52).a(6, 58, 8, 1).p(15, 56, 4).disk(8, 56).c(10, 57, 3);
    l.t("b", 41, 52, 3).t("a", 46, 50, 3).t("b", 51, 48, 3).a(56, 46, 13, 2).ens("deadpixel", [[62, 46]]).en("lockvirus", 60, 42).c(42, 51).c(47, 49).c(52, 47);
    l.fall(52, 43, 1).fall(47, 41, 1).fall(42, 39, 1).a(26, 37, 14, 2).ens("hopper", [[32, 37]]).en("envelope", 44, 34).p(22, 34, 3).p(17, 31, 3).a(4, 28, 12, 2).cp(8, 28).c(23, 33).c(18, 30).item("energy", 5, 27);
    l.mp(16, 26, 3, 12, -4, 240).c(20, 23, 6).a(34, 21, 12, 2).en("datavirus", 40, 16).p(48, 18, 3).p(53, 15, 3).a(58, 12, 11, 2).t("S", 66, 9, 1, 3).a(66, 5, 3, 4).p(54, 9, 3).p(59, 7, 3).a(62, 6, 4, 1).disk(64, 4).c(49, 17).c(54, 14).goal(64, 12);
    l.en("splitvirus", 30, 109).en("speedvirus", 50, 60).en("mailbomb", 34, 112);
  }),
];
