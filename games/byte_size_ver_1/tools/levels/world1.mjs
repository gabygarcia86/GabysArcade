/* World 1, Motherboard Mayhem. Teaches running, jumping, shooting, secrets, lifts, fans and belts. */
import { make } from "../level_kit.mjs";

export default [
  make("01", 1, "Welcome to the Motherboard", 186, 30, { tint: null, hint: "Shoot cracked blocks. Things hide in them." }, (l) => {
    l.g(0, 22, 26).start(3, 22);
    l.sign(6, 22, "ARROWS or A/D to move. SPACE to jump. Hold it to jump higher!").c(9, 19, 4).p(15, 19, 4).c(15, 17, 4);
    l.g(29, 22, 14).arc(25, 20, 5, 2).sign(31, 22, "Z or left click fires the AV Gun. Bugs hate it.").en("crawler", 38, 22);
    l.g(43, 20, 10).en("crawler", 49, 20).a(46, 16, 5, 1).c(46, 15, 5);
    // First breakable cache: a disk over the crates
    l.t("B", 55, 17, 3, 3).g(53, 20, 16).t("D", 56, 16).disk(56, 15).sign(53, 20, "Cracked block? Shoot it. That's called debugging.");
    l.en("hopper", 63, 20).c(60, 17, 3).spikes(66, 20, 2);
    // Chip valley with a lower route
    l.g(69, 24, 24).p(70, 21, 3).p(75, 19, 4).p(82, 20, 4).c(75, 18, 4).en("flybug", 79, 16).ens("crawler", [[76, 24], [85, 24]]).item("heart", 91, 22);
    // Fake wall: the hill to the right hides a room at its foot
    l.g(93, 20, 16).e(95, 21, 11, 3).t("S", 93, 21, 2, 3).secret(96, 21, 10, 3).box(97, 22, 5, 2).disk(104, 22).item("gem", 102, 23);
    l.cp(96, 20).sign(99, 20, "SAVE POINT. Computers love those.").en("crawler", 105, 20);
    // Capacitor tower: first climb
    l.g(109, 22, 40).a(114, 12, 3, 10).ladder(113, 12, 10).e(113, 11, 1).c(113, 14, 4, 0, 2).a(117, 12, 4, 1).p(123, 14, 3).p(128, 16, 3).c(123, 13, 3).c(128, 15, 3);
    l.a(108, 8, 5, 1).p(106, 10, 2).item("silicon", 109, 7).c(110, 7, 3).en("flybug", 124, 10).ens("crawler", [[121, 22], [127, 22]]).en("sparkbug", 134, 22);
    l.e(136, 22, 3, 8).e(143, 22, 3, 8).arc(135, 20, 5, 2).arc(142, 20, 5, 2);
    // Roof route to disk three
    l.a(139, 16, 3, 1).p(134, 18, 3).a(146, 13, 12, 1).p(142, 14, 2).en("swarmlet", 151, 9).disk(156, 11).c(148, 12, 6);
    l.g(149, 20, 12).en("hopper", 156, 20).g(161, 22, 25).ens("crawler", [[165, 22], [170, 22]]).en("virus", 168, 18).item("energy", 159, 17);
    l.a(172, 19, 2, 3).a(174, 17, 2, 5).c(172, 18, 2).c(174, 16, 2).goal(181, 22);
  }),

  make("02", 1, "Circuit City", 214, 38, { tint: "#8fa8ff", hint: "The tallest chip in town keeps a secret." }, (l) => {
    // A skyline of chips. Streets below, rooftops above, lifts between.
    l.g(0, 32, 30).start(3, 32).en("crawler", 14, 32).a(18, 28, 9, 4).p(15, 30, 2).c(18, 27, 8).en("envelope", 24, 22);
    l.mp(30, 28, 3, 0, -8, 240).a(35, 20, 12, 18).en("armorbug", 42, 20).c(36, 19, 8).a(39, 16, 4, 1).p(36, 18, 2).item("gem", 40, 15);
    // Street level under the first tower: disk behind crates
    l.g(30, 34, 5).g(47, 34, 26).e(37, 30, 10, 4).t("C", 35, 31, 2, 3).a(35, 34, 12, 4).disk(38, 32).box(41, 31, 4, 2).secret(37, 30, 10, 4).ens("crawler", [[52, 34], [58, 34]]).zap(55, 30, 4, "v", 70, 110).spikes(63, 34, 3).item("heart", 70, 32);
    l.mp(49, 21, 3, 6, 0, 240).c(50, 19, 6).a(60, 22, 9, 12).en("bombug", 65, 22).ladder(69, 22, 12).e(69, 21, 1);
    l.a(73, 18, 14, 20).p(70, 20, 2).ens("crawler", [[78, 18], [83, 18]]).zap(80, 14, 4, "v", 60, 120, 40).cp(75, 18).c(76, 16, 9);
    // Power lines
    l.p(90, 17, 3).p(96, 15, 3).p(102, 13, 3).en("flybug", 95, 11).en("flybug", 104, 9).c(90, 16, 3).c(96, 14, 3).c(102, 12, 3).g(87, 35, 31).pool(87, 33, 21, 2);
    // The tallest chip: inside is a shaft with lifts, on top is the secret exit
    l.a(108, 8, 16, 26).e(110, 10, 12, 22).e(108, 10, 2, 3).a(108, 13, 2, 21).e(122, 28, 2, 4).ladder(121, 24, 8).p(117, 24, 4).p(110, 13, 3).mp(114, 14, 3, 0, 8, 240).p(110, 18, 2).p(119, 19, 3).c(119, 18, 3).en("virus", 116, 28);
    l.a(110, 32, 12, 1).a(108, 33, 14, 5).spikes(110, 32, 6).en("hopper", 119, 32).c(118, 30, 3).p(105, 10, 2).p(103, 7, 3).a(106, 5, 2, 1).c(109, 7, 8).en("envelope", 116, 3).disk(121, 6).exit("bonus_door", 113, 8);
    l.g(122, 32, 14).en("spambot", 131, 32).a(136, 28, 10, 10).p(133, 30, 2).e(138, 30, 6, 2).t("S", 136, 30, 2, 2).item("silicon", 142, 31).secret(138, 30, 6, 2).c(138, 27, 6);
    // Lift alley with zappers
    l.g(146, 35, 22).pool(146, 34, 22, 4).mp(147, 27, 3, 5, 0, 240).mp(158, 25, 3, 5, 0, 240, 120).zap(155, 20, 6, "v", 80, 100).c(148, 25, 4).c(159, 23, 4);
    l.a(168, 22, 12, 16).en("armorbug", 175, 22).cp(170, 22).a(172, 18, 5, 1).en("sparkbug", 174, 18).c(172, 17, 5);
    l.a(183, 24, 4, 14).a(190, 20, 4, 18).a(197, 24, 4, 14).arc(181, 20, 4, 1).arc(188, 17, 3, 1).ens("flybug", [[187, 15], [195, 18]]).a(190, 30, 4, 1);
    // A drop between two chips
    l.p(194, 30, 3).disk(195, 29).p(194, 27, 1).g(201, 32, 13).ladder(200, 24, 8).e(200, 23, 1).a(201, 24, 1, 5).goal(209, 32);
  }),

  make("03", 1, "Capacitor Canyon", 172, 58, { tint: "#ffb0d0", hint: "What blows up must come down. Ride the fans." }, (l) => {
    l.g(0, 14, 18).start(3, 14).en("crawler", 11, 14).sign(6, 14, "CAPACITOR CANYON. Please do not lick the capacitors.").c(8, 12, 5);
    // The descent, ledge by ledge
    l.g(0, 14, 8).a(18, 18, 5, 40).a(26, 22, 5, 36).a(34, 27, 6, 31).c(19, 17, 3).c(27, 21, 3).ens("flybug", [[24, 15], [32, 19]]).en("hopper", 36, 27);
    l.e(18, 40, 16, 6).a(18, 46, 22, 12).t("C", 32, 42, 2, 4).e(34, 42, 7, 4).secret(20, 40, 11, 6).box(22, 43, 6, 2).disk(20, 44).item("heart_container", 24, 41).a(23, 42, 3, 1).e(23, 41, 3);
    l.g(40, 46, 30).en("armorbug", 52, 46).p(43, 43, 3).p(47, 40, 3).p(43, 37, 3).p(47, 34, 3).c(43, 36, 3).en("virus", 54, 40).cp(43, 46);
    // Fans blow the player back up the canyon wall
    l.fan(60, 46, 23).a(64, 24, 8, 34).c(60, 42, 1).c(61, 40, 8, 0, -2).e(64, 36, 6, 4).secret(64, 36, 6, 4).item("gem", 66, 39).item("gem", 68, 39).c(65, 37, 4).en("bombug", 69, 24);
    // Pillars over nothing
    l.a(75, 26, 3, 32).a(81, 23, 3, 35).a(87, 25, 3, 33).a(93, 22, 4, 36).arc(72, 22, 4, 1.4).arc(78, 21, 4, 1.4).arc(84, 21, 4, 1.4).ens("flybug", [[80, 17], [91, 18]]).en("sparkbug", 95, 22);
    l.fall(99, 24, 4, 4).c(99, 22, 1).c(103, 22).c(107, 22).c(111, 22);
    l.a(116, 24, 14, 5).cp(118, 24).item("weapon_spread", 123, 21).sign(121, 24, "FIREWALL BURST. X or right click swaps weapons.").t("B", 127, 21, 2, 3).ens("crawler", [[129, 24]]);
    // Down into the capacitor basement and back
    l.a(130, 24, 2, 20).a(140, 18, 4, 34).p(132, 28, 3).p(137, 32, 3).p(132, 36, 3).p(137, 40, 3).c(133, 27).c(138, 31).c(133, 35).c(138, 39).en("virus", 135, 33);
    l.a(116, 29, 14, 15).a(116, 44, 16, 14).a(132, 48, 40, 10).e(118, 44, 12, 4).a(118, 48, 12, 10).t("C", 130, 45, 2, 3).a(116, 44, 2, 5).a(118, 43, 14, 1).secret(118, 44, 12, 4).disk(119, 46).box(122, 45, 5, 2).item("silicon", 128, 47);
    l.e(140, 44, 4, 4).ens("armorbug", [[150, 48]]).en("hopper", 146, 48).fan(153, 48, 29).a(156, 20, 16, 28).c(153, 44, 11, 0, -2).p(146, 38, 3).p(149, 32, 2).disk(147, 36);
    l.p(148, 24, 3).c(148, 23, 3).en("envelope", 162, 14).ens("crawler", [[160, 20], [164, 20]]).goal(168, 20).e(140, 18, 4, 1);
  }),

  make("04", 1, "The Overclocked Factory", 220, 34, { tint: "#ffcf8a", hint: "One of the crushers guards a door that isn't on the map." }, (l) => {
    l.g(0, 26, 20).start(3, 26).sign(6, 26, "FACTORY FLOOR. 0 days since the last crash.").en("spambot", 15, 26);
    l.t(">", 20, 26, 14).g(20, 27, 14).crusher(24, 16, 10, 160).crusher(30, 16, 10, 160, 80).a(20, 14, 16, 2).c(21, 24, 12).item("energy", 33, 24);
    l.g(34, 26, 6).t("<", 40, 26, 16).g(40, 27, 16).ens("crawler", [[45, 26], [52, 26]]).crusher(43, 16, 10, 160).crusher(48, 16, 10, 160, 50).crusher(53, 16, 10, 160, 100).a(40, 14, 18, 2);
    // Over the crushers runs a service tunnel with a disk
    l.p(56, 23, 2).p(58, 20, 2).p(56, 17, 2).a(58, 14, 3, 1).e(56, 14, 2, 2).p(56, 14, 2).p(37, 13, 3).c(41, 12, 12).disk(38, 11).en("bombug", 46, 14).a(36, 14, 4, 2);
    l.g(56, 26, 10).cp(61, 26).e(66, 26, 26, 8).pool(66, 31, 26).t(">", 68, 25, 5).t("<", 76, 23, 5).t(">", 84, 21, 5).ens("flybug", [[74, 18], [82, 16]]).c(68, 23, 5).c(76, 21, 5).c(84, 19, 5).zap(74, 16, 6, "v", 70, 90);
    l.g(92, 22, 18).en("armorbug", 98, 22).en("sparkbug", 104, 22).crusher(107, 12, 10, 160).a(105, 10, 6, 2).t("a", 110, 22, 3).t("b", 115, 20, 3).t("a", 120, 18, 3).sign(94, 22, "BLUE blocks and RED blocks take turns. They have a union.").c(111, 20, 1).c(116, 18, 1).c(121, 16, 1).pool(110, 32, 16);
    // Upper floor: assembly line
    l.a(125, 16, 30, 2).t("<", 130, 16, 10).ens("crawler", [[133, 16], [138, 16], [143, 16]]).en("rogueapp", 149, 16).crusher(134, 6, 10, 160).crusher(141, 6, 10, 160, 60).a(128, 4, 22, 2).c(128, 14, 12);
    l.t("B", 152, 13, 3, 3).cp(156, 16).a(155, 16, 4, 18);
    // Lower floor below the line: boiler room with the hidden warp
    l.g(125, 28, 30).ladder(127, 16, 12).e(127, 15).ens("bombug", [[136, 28], [144, 28]]).flame(140, 28).flame(147, 28, 70, 110, 90).a(150, 24, 5, 1).c(131, 26, 8).disk(152, 23).p(147, 26, 2).e(126, 22, 1);
    l.e(125, 23, 2, 5).t("S", 119, 25, 6, 3).g(112, 28, 13).a(112, 23, 13, 2).a(110, 23, 2, 9).e(112, 25, 7, 3).secret(112, 25, 7, 3).exit("warp_door", 114, 28).item("gem", 118, 27);
    // Shipping: belts between flames and a crowd
    l.t(">", 162, 18, 6).t(">", 171, 20, 6).t("<", 180, 18, 6).a(162, 19, 6, 1).a(171, 21, 6, 1).a(180, 19, 6, 1).flame(165, 18, 60, 120).flame(174, 20, 60, 120, 60).flame(183, 18, 60, 120, 120).pool(159, 31, 30).en("envelope", 169, 12).en("envelope", 178, 12).item("heart", 183, 14).p(182, 15, 3);
    l.a(189, 20, 31, 14).ens("spambot", [[195, 20], [205, 20]]).a(198, 16, 4, 1).p(196, 18, 2).t("D", 199, 14, 2, 2).a(198, 12, 4, 1).a(203, 13, 2, 1).disk(199, 11).ens("hopper", [[201, 20]]).crusher(209, 10, 10, 160).a(207, 8, 6, 2).goal(216, 20);
  }),

  make("05", 1, "The Virus Nest", 196, 44, { tint: "#c08aff", hint: "The nest is hollow. Look for the soft walls." }, (l) => {
    // Solid board, carved into caves
    l.g(0, 0, 196, 44).e(1, 8, 18, 8).start(3, 16).sign(7, 16, "DANGER: INFECTED AREA. Wash your ports.").en("virus", 14, 11);
    l.e(19, 11, 6, 5).e(25, 11, 8, 18).p(25, 16, 3).p(30, 19, 3).p(25, 22, 3).p(30, 25, 3).c(26, 15).c(31, 18).c(26, 21).c(31, 24).en("virus", 29, 13);
    l.e(25, 29, 30, 5).ens("crawler", [[34, 34], [40, 34]]).en("splitvirus", 46, 30).spikes(37, 34, 2).a(48, 31, 4, 3).roofSpikes(42, 29, 3).c(34, 32, 6);
    // Hidden pocket under the shaft
    l.t("S", 21, 30, 4, 4).e(11, 29, 10, 5).secret(11, 29, 10, 5).disk(12, 32).box(15, 31, 4, 2).item("shield", 19, 33);
    l.e(55, 24, 20, 10).e(55, 20, 8, 5).p(56, 30, 3).p(61, 27, 3).a(66, 26, 9, 8).cp(68, 26).c(56, 29, 3).c(61, 26, 3).en("wingvirus", 60, 22);
    // First ambush
    l.e(75, 16, 24, 10).ambush(78, 16, 18, 10, [["virus", 82, 19], ["virus", 92, 19], ["armorbug", 90, 26], ["splitvirus", 87, 18]], [[75, 22, 4], [98, 22, 4]]).item("heart", 87, 21).p(85, 23, 5).a(75, 16, 1, 6).a(98, 16, 1, 6);
    // Nursery: chambers up and down
    l.e(99, 22, 10, 4).e(107, 10, 8, 26).p(107, 26, 3).p(112, 23, 3).p(107, 20, 3).p(112, 17, 3).p(107, 14, 3).ladder(114, 10, 5).c(108, 19).c(113, 16).en("swarmlet", 110, 18).ens("virus", [[111, 29]]).a(107, 36, 8, 1).p(110, 32, 3).p(107, 29, 2);
    l.e(115, 31, 16, 5).ens("bombug", [[120, 36], [126, 36]]).t("C", 131, 32, 2, 4).e(133, 30, 10, 6).secret(133, 30, 10, 6).disk(141, 34).box(135, 32, 4, 3).item("armor_piece", 139, 35);
    l.e(115, 6, 22, 8).e(107, 6, 8, 5).ens("crawler", [[122, 14], [130, 14]]).en("datavirus", 126, 9).spikes(125, 14, 3).p(125, 11, 3).cp(118, 14).c(119, 12, 5);
    l.e(137, 10, 6, 14).p(137, 14, 2).p(141, 17, 2).p(137, 20, 2).e(137, 24, 26, 6).en("splitvirus", 150, 26).ens("hopper", [[146, 30], [156, 30]]).a(152, 27, 3, 3).roofSpikes(148, 24, 2).c(143, 28, 6);
    // The high shelf: fan up a chimney for disk three
    l.e(158, 8, 3, 16).e(161, 8, 1, 5).fan(159, 30, 20).e(162, 8, 10, 5).disk(170, 11).secret(162, 8, 10, 5).c(159, 26, 7, 0, -2).c(164, 11, 4).item("silicon", 168, 12);
    l.e(163, 26, 8, 4).e(168, 22, 24, 14).a(168, 30, 4, 6).g(172, 36, 20).p(172, 33, 3).ambush(175, 22, 16, 14, [["wingvirus", 178, 25], ["datavirus", 186, 26], ["virus", 182, 28], ["splitvirus", 184, 30]], []).item("heart", 176, 34).sign(186, 36, "Something huge is behind this port. It says it is a FREE GIFT.").goal(190, 36);
    l.en("mailbomb", 160, 30);
  }),
];
