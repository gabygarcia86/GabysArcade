/* World 4, CPU Core Chaos. Fire jets, fins, logic gates, overclocked belts and rising heat. */
import { make } from "../level_kit.mjs";

export default [
  make("16", 4, "Core Command", 206, 40, { tint: null, hint: "The command core only opens when both guards are gone." }, (l) => {
    l.g(0, 30, 22).start(3, 30).sign(6, 30, "CORE COMMAND. Authorised threads only.").en("firebot", 15, 30).c(9, 28, 5);
    // Outer wall: climb or sneak
    l.a(22, 18, 6, 22).ladder(21, 18, 12).c(21, 20, 4, 0, 2).p(17, 26, 2).p(14, 23, 3).c(14, 22, 3).t("C", 22, 27, 6, 3).g(22, 30, 40).ens("armorbug", [[36, 30]]).a(28, 18, 14, 2).en("shieldvirus", 34, 14).en("firebot", 38, 18);
    // Courtyard on two floors
    l.a(46, 24, 10, 2).p(42, 27, 3).p(42, 21, 3).ens("rogueapp", [[52, 24]]).c(46, 23, 10).flame(46, 30, 60, 120).flame(50, 30, 60, 120, 60).flame(54, 30, 60, 120, 120).cp(58, 30).a(62, 18, 4, 22).e(62, 27, 4, 3).c(62, 29, 4).item("heart", 53, 22);
    // Core one: an ambush
    l.g(66, 30, 34).a(66, 14, 34, 2).ambush(70, 16, 26, 14, [["firebot", 93, 30], ["rogueapp", 82, 30], ["wingvirus", 78, 20], ["wingvirus", 90, 20]], [[69, 16, 14], [97, 16, 14]]).a(76, 27, 5, 1).a(86, 27, 5, 1).a(81, 24, 5, 1).item("energy", 83, 22).a(66, 16, 3, 11).a(98, 16, 2, 11);
    // Behind the core: a duct with a disk
    l.a(98, 27, 2, 0).g(100, 30, 12).a(100, 14, 12, 12).e(101, 16, 10, 4).t("C", 100, 16, 1, 4).e(98, 16, 2, 4).a(92, 20, 6, 1).p(88, 22, 2).disk(108, 18).secret(101, 16, 10, 4).box(103, 18, 3, 2).item("silicon", 110, 19);
    // Elevator bank
    l.e(108, 22, 4, 4).a(112, 24, 6, 16).p(110, 27, 2).cp(114, 24).pool(118, 37, 26, 3).mp(120, 28, 3, 0, -10, 240).mp(126, 14, 3, 0, 12, 240, 60).mp(132, 26, 3, 0, -12, 240, 120).ens("drone", [[124, 12], [130, 10]]).c(121, 16, 1).c(127, 16).c(133, 14).a(138, 14, 6, 26).item("shield", 140, 12);
    l.a(144, 20, 10, 20).ens("firebot", [[150, 20]]).crusher(146, 10, 10, 160).a(154, 24, 10, 16).crusher(158, 12, 12, 160, 80).ens("bombug", [[161, 24]]).a(144, 8, 22, 2).p(142, 11, 2).c(146, 7, 14).en("notifier", 156, 5).disk(164, 6);
    // The reactor pool
    l.pool(164, 36, 18, 4).p(166, 26, 3).fall(171, 25, 2, 4).ens("virus", [[173, 19]]).c(171, 23).c(175, 23).e(164, 30, 0).a(178, 32, 5, 1).p(177, 28, 2).p(182, 29, 1).disk(180, 30).g(182, 24, 24).ens("rogueapp", [[190, 24]]).en("shieldvirus", 194, 20).goal(201, 24);
    l.en("splitvirus", 104, 28).en("speedvirus", 60, 15);
  }),

  make("17", 4, "Heat Sink Highway", 226, 34, { tint: "#ffe0a0", hint: "Fins are narrow. Fire is not." }, (l) => {
    l.g(0, 22, 14).start(3, 22).sign(6, 22, "HEAT SINK HIGHWAY. Speed limit: your melting point.").c(9, 20, 4);
    // Fins: a long row of thin pillars with jets between them
    l.pool(14, 31, 48, 3);
    [[16, 21], [21, 19], [26, 18], [31, 20], [36, 18], [41, 16], [46, 18], [51, 20], [56, 19]].forEach(([x, y], k) => { l.a(x, y, 2, 34 - y); if (k % 2) l.c(x, y - 3, 2); });
    l.flame(26, 18, 50, 110).flame(41, 16, 50, 110, 80).ens("flybug", [[24, 13], [39, 12], [49, 13]]).a(29, 11, 6, 1).fall(37, 13, 1).disk(30, 9).c(32, 10, 3).en("drone", 33, 7);
    // Express belts
    l.t(">", 61, 19, 16).g(61, 20, 16).ens("brokenusb", [[72, 19]]).t(">", 80, 19, 14).g(80, 20, 14).ens("bombug", [[88, 19]]).spikes(84, 19, 0).a(67, 17, 1, 2).a(85, 17, 1, 2).a(90, 16, 1, 3).c(62, 17, 4).c(70, 17, 5).c(81, 17, 3).c(87, 17, 2).pool(77, 31, 3, 3).cp(65, 19);
    // The exhaust pipes: go under the highway
    l.a(97, 21, 20, 13).e(99, 24, 16, 4).e(97, 21, 2, 7).p(97, 24, 1).ladder(98, 21, 7).ens("firebot", [[108, 28]]).c(101, 27, 10).t("C", 115, 24, 1, 4).e(116, 24, 5, 4).a(121, 21, 2, 13).a(117, 21, 4, 3).a(116, 28, 5, 6).disk(119, 26).secret(116, 24, 5, 4).item("heart_container", 118, 27);
    l.p(95, 19, 2).ens("sparkbug", [[106, 21]]).en("drone", 111, 14).flame(103, 21, 60, 120).flame(110, 21, 60, 120, 90).c(100, 19, 12);
    // Skyway: fast lifts with a crosswind
    l.cp(121, 21).stream(126, 6, 34, 16, -0.4).mp(125, 20, 3, 5, 0, 160).mp(135, 18, 3, 0, 5, 160, 40).a(140, 18, 3, 16).mp(145, 17, 3, 6, 0, 160, 80).a(156, 17, 4, 17).ens("wingvirus", [[138, 11], [152, 10]]).c(126, 18, 6).c(141, 16, 2).c(146, 15, 7).item("heart", 158, 14);
    // Fins two, with a secret port behind the biggest one
    l.a(163, 14, 3, 20).a(169, 11, 3, 23).a(175, 8, 7, 26).e(176, 11, 6, 6).a(181, 11, 1, 3).t("S", 181, 14, 1, 3).a(176, 17, 6, 1).exit("bonus_door", 178, 17).secret(176, 11, 5, 6).item("gem", 180, 16).p(182, 17, 2).c(164, 13).c(170, 10).c(177, 7, 4).en("popup", 178, 4);
    l.p(186, 15, 2).a(189, 18, 3, 16).a(195, 20, 3, 14).flame(190, 18, 50, 110).flame(196, 20, 50, 110, 80).ens("flybug", [[193, 13]]).disk(184, 25).a(182, 27, 5, 7).p(187, 24, 2).p(187, 21, 1).a(200, 21, 26, 13).ens("brokenusb", [[209, 21]]).ens("firebot", [[214, 21]]).goal(221, 21);
  }),

  make("18", 4, "Logic Gate Labyrinth", 150, 56, { tint: "#ffb0ff", hint: "AND gates want every switch. OR gates want a nap." }, (l) => {
    // A hub with four wings. The exit needs all three wing switches.
    l.g(0, 0, 150, 56).e(1, 24, 20, 8).start(3, 32).sign(6, 32, "LOGIC LAB. The big gate is an AND gate: it needs all THREE switches.").en("zombieprocess", 15, 32).c(9, 30, 6);
    l.e(21, 16, 46, 24).a(21, 32, 14, 8).a(53, 32, 14, 8).p(35, 32, 4).p(49, 32, 4).p(39, 37, 3).p(47, 37, 3).p(42, 34, 4).p(41, 28, 6).p(35, 25, 4).p(49, 25, 4).p(41, 21, 6).c(41, 27, 6).c(41, 20, 6).ens("drone", [[44, 24]]).cp(28, 32).en("lockvirus", 38, 20).a(21, 22, 6, 2).a(61, 22, 6, 2).p(27, 24, 3).p(58, 24, 3).p(31, 28, 3).p(55, 28, 2);
    // Bottom wing (A): under the hub, spikes and hoppers
    l.g(21, 40, 46).e(21, 44, 46, 6).e(43, 40, 3, 4).ladder(44, 40, 10).e(43, 39, 3, 1).ens("hopper", [[36, 50], [54, 50]]).spikes(38, 50, 3).spikes(50, 50, 3).ens("firebot", [[60, 50]]).sw(64, 50, "exit").sw(24, 50, "vault").c(28, 48, 8).c(54, 48, 6).ens("bombug", [[29, 50]]).a(35, 40, 14, 0);
    // Top left wing (B): a climbing shaft with red and blue bits
    l.e(4, 4, 17, 18).e(21, 17, 0, 5).e(19, 17, 3, 5).a(4, 20, 6, 2).t("a", 11, 18, 2).t("b", 7, 16, 2).t("a", 11, 13, 2).t("b", 7, 11, 2).a(11, 8, 9, 1).sw(17, 8, "exit").en("wingvirus", 14, 14).c(11, 17).c(7, 15).c(11, 12).c(7, 10).c(12, 7, 4).spikes(13, 22, 5).p(15, 20, 2).p(19, 22, 2);
    l.t("C", 3, 8, 1, 4).e(1, 7, 2, 5).p(4, 12, 2).disk(1, 9).secret(1, 7, 2, 5);
    // Top right wing (C): crushers in a row
    l.e(67, 14, 34, 8).e(67, 17, 1, 5).crusher(72, 14, 8, 160).crusher(78, 14, 8, 160, 40).crusher(84, 14, 8, 160, 80).crusher(90, 14, 8, 160, 120).ens("deadpixel", [[76, 22]]).ens("zombieprocess", [[88, 22]]).sw(97, 22, "exit").c(70, 20, 24).item("heart", 98, 20);
    // A lift from wing C to the ceiling vault
    l.e(93, 3, 8, 11).mp(98, 21, 2, 0, -14, 240).e(70, 3, 24, 6).ens("popup", [[86, 5]]).ens("sparkbug", [[80, 9]]).c(74, 7, 14).t("S", 66, 3, 4, 6).e(58, 3, 8, 6).exit("warp_door", 61, 9).secret(58, 3, 8, 6).item("silicon", 64, 8);
    // Vault: opened by the switch in wing A
    l.e(67, 44, 12, 6).gate(70, 44, 6, "vault").disk(76, 47).box(72, 47, 3, 2).item("weapon_binary", 78, 47).en("shieldvirus", 74, 45);
    // The AND gate and the way out
    l.e(67, 26, 36, 6).gate(70, 26, 6, "exit", 3).cp(74, 32).ambush(80, 26, 18, 6, [["zombieprocess", 88, 32], ["rogueapp", 94, 32], ["drone", 86, 28]], [[79, 26, 6], [99, 26, 6]]).e(103, 26, 6, 22).p(103, 32, 4).p(106, 35, 3).p(103, 38, 3).p(106, 41, 3).p(103, 44, 3).c(107, 34).c(104, 37).c(107, 40).c(104, 43);
    l.e(103, 42, 44, 6).ens("armorbug", [[118, 48]]).flame(113, 48, 60, 120).flame(122, 48, 60, 120, 60).a(126, 45, 5, 3).ens("firebot", [[134, 48]]).c(112, 46, 14).t("C", 126, 38, 3, 4).e(123, 34, 12, 4).disk(133, 36).secret(123, 34, 12, 4).spring(127, 45, 9.2).box(128, 35, 3, 2).goal(142, 48);
    l.en("brokenusb", 138, 48).en("errormsg", 114, 48);
  }),

  make("19", 4, "Overclocked", 236, 34, { tint: "#ff9070", hint: "Everything here runs at 5 GHz. Including you." }, (l) => {
    l.g(0, 24, 10).start(3, 24).sign(6, 24, "OVERCLOCKED ZONE. Do not touch the brakes. There are no brakes.");
    // Belt chain with short hops and crushers
    l.t(">", 10, 24, 14).g(10, 25, 14).crusher(15, 14, 10, 120).crusher(20, 14, 10, 120, 60).a(12, 12, 12, 2).t(">", 27, 23, 8).g(27, 24, 8).t(">", 38, 21, 8).g(38, 22, 8).t("<", 49, 20, 9).g(49, 21, 9).ens("brokenusb", [[54, 20]]).pool(24, 32, 40, 2).c(11, 22, 12).c(28, 21, 6).c(39, 19, 6).c(50, 18, 7).ens("flybug", [[33, 16], [44, 14]]);
    l.a(61, 20, 9, 14).cp(63, 20).item("energy", 67, 18).en("drone", 68, 13);
    // Turbo lifts, twice the usual speed
    l.pool(70, 32, 46, 2).mp(71, 20, 3, 7, 0, 120).mp(82, 20, 3, 0, -8, 120, 30).mp(87, 11, 3, 7, 0, 120, 75).c(74, 18, 6).c(88, 9, 9).ens("wingvirus", [[80, 10]]).a(98, 12, 6, 1).disk(101, 10).a(104, 8, 1, 5).mp(98, 21, 3, 0, -4, 120).a(88, 22, 7, 12).ens("firebot", [[92, 22]]).p(84, 23, 3).a(104, 19, 12, 15).cp(107, 19).en("rogueapp", 112, 19);
    // Press hall: eight crushers on alternating beats
    l.g(116, 21, 42).a(116, 8, 42, 3); 
    for (let k = 0; k < 8; k++) l.crusher(119 + k * 5, 11, 10, 120, k % 2 ? 60 : 0);
    l.c(118, 19, 38).ens("bombug", [[133, 21], [148, 21]]).item("shield", 137, 19);
    // Service duct below the presses, through the floor at the hall's end
    l.e(134, 24, 22, 4).e(156, 21, 2, 7).p(156, 21, 2).p(156, 24, 1).ladder(157, 22, 6).t("C", 138, 24, 1, 4).ens("sparkbug", [[148, 28]]).c(142, 27, 10).disk(135, 26).secret(134, 24, 4, 4).item("armor_piece", 136, 27);
    l.a(158, 20, 6, 14).cp(160, 20).pool(164, 32, 34, 2);
    // Flicker bridge, belts and jets at full tilt
    l.t("a", 165, 19, 3).t("b", 170, 18, 3).t("a", 175, 17, 3).a(180, 17, 3, 17).t(">", 186, 17, 7).a(186, 18, 7, 1).flame(189, 17, 40, 80).t("b", 196, 16, 3).a(201, 15, 4, 19).c(166, 17).c(171, 16).c(176, 15).c(187, 15, 5).c(197, 14).ens("drone", [[178, 10], [195, 9]]);
    l.p(203, 12, 2).mp(206, 10, 2, 5, 0, 120).a(214, 9, 5, 1).disk(216, 7).c(207, 8, 5).a(205, 19, 31, 15).a(205, 15, 1, 4).ens("firebot", [[212, 19]]).ens("rogueapp", [[220, 19]]).crusher(224, 9, 10, 120).a(222, 7, 6, 2).goal(231, 19);
    l.en("speedvirus", 200, 10).en("heavyvirus", 226, 13);
  }),

  make("20", 4, "Critical Temperature", 80, 124, { tint: "#ff7050", hint: "95 degrees and climbing. Climb faster.", vertical: true }, (l) => {
    l.a(0, 0, 3, 124).a(77, 0, 3, 124).g(0, 118, 80).start(8, 118).sign(12, 118, "CPU TEMPERATURE CRITICAL. Coolant left the chat. GO UP!").o("flood", 0, 0, { speed: 0.4, top: 14, delay: 240 }).ens("firebot", [[24, 118]]).c(15, 116, 6);
    // Fins to scramble up
    l.a(30, 115, 4, 3).a(36, 112, 4, 6).a(42, 109, 4, 9).a(48, 106, 4, 12).c(31, 113, 2).c(37, 110, 2).c(43, 107, 2).c(49, 104, 2).p(40, 115, 2).p(46, 115, 2).p(46, 112, 2).p(53, 115, 3).p(57, 112, 3).p(53, 109, 3).p(54, 104, 4).p(60, 101, 5).a(66, 98, 11, 2).ens("drone", [[58, 96]]).flame(69, 98, 60, 100).item("shield", 75, 96);
    l.t("<", 48, 96, 15).a(48, 97, 15, 1).crusher(52, 86, 10, 160).crusher(57, 86, 10, 160, 80).a(50, 84, 12, 2).c(49, 94, 13).a(36, 94, 10, 2).cp(40, 94).ens("rogueapp", [[37, 94]]);
    // A disk past the edge of the belt hall
    l.a(62, 86, 1, 8).p(66, 95, 3).p(72, 92, 3).p(66, 89, 3).a(70, 86, 7, 1).disk(74, 84).c(67, 94).c(73, 91).c(67, 88);
    l.p(31, 91, 3).p(26, 88, 3).p(28, 85, 3).a(6, 83, 18, 2).ens("firebot", [[14, 83]]).c(32, 90).c(27, 87).c(29, 84).c(8, 81, 10).spikes(17, 83, 2).p(3, 80, 3).p(7, 77, 3).p(3, 74, 3).c(4, 79).c(8, 76).c(4, 73);
    l.a(8, 71, 22, 2).cp(12, 71).flame(17, 71, 60, 100).flame(22, 71, 60, 100, 80).ens("sparkbug", [[27, 71]]).mp(32, 70, 3, 0, -9, 160).mp(38, 61, 3, 8, 0, 160, 80).c(40, 59, 8).a(52, 60, 14, 2).ens("zombieprocess", [[60, 60]]).item("heart", 64, 58);
    // Hot chimney with a fan and a hidden shelf
    l.fan(70, 60, 15).a(68, 60, 9, 2).a(66, 48, 3, 9).c(70, 56, 6, 0, -2).p(73, 47, 4).t("S", 66, 53, 3, 3).e(62, 52, 4, 4).a(61, 51, 5, 1).a(61, 56, 5, 1).a(61, 52, 1, 4).disk(63, 54).secret(62, 52, 4, 4).a(40, 45, 26, 2).a(66, 45, 3, 3).cp(60, 45).ens("rogueapp", [[52, 45]]).ens("wingvirus", [[46, 38]]);
    l.t("a", 35, 43, 3).t("b", 30, 41, 3).t("a", 25, 39, 3).a(8, 37, 14, 2).ens("firebot", [[14, 37]]).c(36, 41).c(31, 39).c(26, 37).p(4, 34, 3).fall(8, 32, 3, 3).c(8, 30).c(11, 30).c(14, 30).a(19, 30, 8, 2).cp(22, 30);
    l.mp(29, 29, 3, 8, 0, 160).mp(42, 28, 3, 0, -6, 160).a(47, 21, 10, 2).flame(51, 21, 60, 100).c(31, 27, 7).ens("drone", [[44, 17]]).p(59, 18, 3).p(64, 15, 3).a(54, 13, 9, 1).p(50, 16, 3).disk(51, 14).a(68, 14, 9, 2).c(60, 17).c(65, 14).item("energy", 57, 12).goal(73, 14);
    l.en("swarmlet", 30, 66).en("errormsg", 56, 13);
  }),
];
