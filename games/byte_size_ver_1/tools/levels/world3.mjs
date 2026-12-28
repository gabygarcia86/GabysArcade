/* World 3, Graphics Card Galaxy. Springs, colour switches, rafts, giant fans and glitches. */
import { make } from "../level_kit.mjs";

export default [
  make("11", 3, "Pixel Plains", 214, 36, { tint: null, hint: "The best pixels are above the clouds." }, (l) => {
    // Rolling hills below, sky islands above, springs in between
    l.g(0, 28, 20).start(3, 28).sign(6, 28, "PIXEL PLAINS. Now in 16 million colours. We use about 40.").en("popup", 14, 23).c(9, 26, 6);
    l.g(20, 26, 8).g(28, 24, 12).spring(33, 24, 9.2).en("hopper", 37, 24).g(40, 27, 14).ens("crawler", [[44, 27], [50, 27]]).c(29, 22, 3);
    l.a(34, 14, 10, 1).c(35, 13, 8).en("flybug", 42, 10).a(48, 12, 6, 1).c(48, 11, 6).spring(51, 12).a(56, 5, 6, 1).disk(59, 3).c(57, 4, 2).item("gem", 61, 4);
    l.g(54, 25, 6).e(60, 27, 6, 9).pool(60, 32, 6).p(61, 24, 4).g(66, 26, 20).cp(68, 26).a(72, 22, 5, 4).en("rogueapp", 82, 26).c(72, 21, 5);
    // A hill with a hollow core
    l.steps(86, 26, 3, 3, 2, -1).g(95, 20, 14).e(90, 28, 16, 4).e(84, 28, 6, 4).e(80, 28, 4, 4).ladder(79, 26, 6).e(78, 28, 1, 4).ens("sparkbug", [[92, 32]]).c(84, 31, 6).item("silicon", 88, 31).t("C", 97, 28, 2, 4).disk(103, 30).secret(99, 28, 7, 4).box(100, 30, 2, 2);
    l.g(78, 32, 30).en("spambot", 101, 20).en("popup", 98, 15).c(96, 18, 8).spring(107, 20, 9.4);
    // Sky road with the hidden bonus port
    l.a(110, 9, 8, 1).c(111, 8, 6).mp(120, 9, 3, 6, 0, 240).c(122, 7, 5).a(131, 8, 10, 1).en("wingvirus", 135, 4).c(132, 7, 6).exit("bonus_door", 139, 8).secret(131, 3, 10, 5);
    l.g(109, 24, 12).ens("deadpixel", [[116, 24]]).e(121, 26, 8, 10).pool(121, 32, 8).mp(121, 24, 3, 5, 0, 240).g(129, 24, 16).ens("hopper", [[134, 24]]).en("errormsg", 141, 24).a(136, 20, 4, 1).item("heart", 138, 19);
    l.g(145, 22, 12).cp(147, 22).spring(154, 22, 9.4).a(156, 11, 8, 1).en("envelope", 160, 7).c(157, 10, 6).fall(166, 11, 3, 3).c(166, 9).c(169, 9).c(172, 9).a(176, 10, 5, 1).disk(179, 8);
    l.e(157, 24, 26, 12).pool(157, 32, 26).p(159, 21, 4).p(166, 19, 4).p(173, 21, 4).ens("flybug", [[164, 15], [172, 16]]).c(160, 20, 2).c(167, 18, 2).c(174, 20, 2).g(180, 23, 34).ens("crawler", [[186, 23], [192, 23]]).en("rogueapp", 198, 23).en("popup", 194, 18).goal(208, 23);
    l.en("swarmlet", 60, 20).en("heavyvirus", 150, 16);
  }),

  make("12", 3, "Shader Showdown", 178, 40, { tint: "#a0ffb8", hint: "One switch, two colours. Think before you stomp.", phaseMode: "switch" }, (l) => {
    // Every switch swaps blue and red blocks across the whole level
    l.g(0, 30, 24).start(3, 30).sign(6, 30, "SHADER LAB. Step on a switch to swap BLUE blocks and RED blocks.").a(14, 26, 4, 4).p(11, 28, 2).c(14, 25, 4).en("errormsg", 20, 30);
    l.t("b", 24, 30, 6).pool(24, 37, 6, 3).sw(16, 26, "s1").g(30, 30, 16).ens("deadpixel", [[36, 30]]).t("a", 40, 24, 1, 6).c(31, 28, 6).p(33, 27, 3).p(37, 24, 2);
    // First puzzle: over or through
    l.g(46, 30, 16).cp(48, 30).en("lockvirus", 54, 26).t("a", 58, 27, 3).t("b", 61, 24, 3).t("a", 58, 21, 3).a(62, 18, 8, 2).disk(68, 16).sw(56, 30, "s2").c(59, 26).c(62, 23).c(59, 20).c(63, 17, 4).p(55, 24, 2);
    l.g(62, 28, 10).en("rogueapp", 68, 28).item("energy", 70, 26);
    // The bridge of two minds
    l.pool(72, 36, 34, 4).t("b", 72, 28, 5).a(77, 28, 3, 12).t("a", 80, 28, 5).a(85, 27, 3, 13).t("b", 88, 27, 5).a(93, 26, 13, 14).p(77, 25, 3).sw(78, 25, "s3").sw(86, 27, "s4").ens("flybug", [[82, 21], [91, 20]]).c(73, 26, 3).c(81, 26, 3).c(89, 25, 3);
    l.cp(96, 26).ens("hopper", [[102, 26]]).en("popup", 100, 21);
    // The dark room under the bridge end: a colour lock with a disk at the far end. Each of its three parts has
    // a switch, two tiles away from the walls, so nobody can be locked in (the third, s13, is at the end of the level)
    l.e(94, 30, 11, 5).ladder(106, 26, 9).e(105, 30, 2, 5).t("L", 106, 27, 1, 8).g(107, 26, 14).a(94, 35, 16, 5).e(107, 30, 3, 5).t("a", 105, 30, 1, 5).t("b", 99, 30, 1, 5).sw(108, 35, "s5").sw(102, 35, "s6").disk(94, 33).secret(94, 30, 5, 5).item("silicon", 98, 34);
    // Up the prism
    l.a(121, 26, 8, 14).t("a", 116, 23, 3).a(111, 20, 4, 1).sw(112, 20, "s12").t("b", 116, 17, 3).a(107, 15, 6, 1).sw(110, 15, "s7").t("a", 104, 13, 2).a(100, 11, 4, 1).disk(101, 9).c(117, 22).c(114, 19).c(117, 16).c(105, 12).en("envelope", 114, 11).sw(118, 26, "s8");
    l.ens("crawler", [[124, 26]]).e(129, 28, 6, 12).pool(129, 36, 6, 4).t("a", 129, 26, 6).a(135, 26, 16, 14).sw(127, 26, "s9").en("shieldvirus", 143, 22).en("rogueapp", 148, 26).cp(137, 26).t("b", 151, 24, 3).t("a", 155, 22, 3).t("b", 151, 20, 3).a(158, 20, 4, 20).sw(149, 26, "s10").sw(156, 22, "s11").pool(151, 36, 7, 4).c(152, 23).c(156, 21).c(152, 19).item("heart", 159, 18);
    l.a(162, 24, 16, 16).ens("errormsg", [[167, 24]]).goal(173, 24);
    l.sw(96, 35, "s13"); // the disk side of the dark room. Last, because saved games remember things by their place in the list
  }),

  make("13", 3, "Rendering Rapids", 210, 34, { tint: "#80c8ff", hint: "Rafts drift. Rivers don't wait." }, (l) => {
    l.g(0, 20, 14).start(3, 20).sign(6, 20, "RENDERING RAPIDS. Keep all vertices inside the raft.").c(9, 18, 4);
    l.pool(14, 25, 82).mp(15, 22, 4, 9, 0, 240).a(29, 21, 3, 13).mp(33, 21, 4, 9, 0, 240, 120).a(47, 20, 4, 14).arc(18, 18, 8, 1).arc(36, 18, 8, 1).ens("envelope", [[24, 14], [42, 13]]).en("wingvirus", 34, 12);
    // Waterfall one: up the back of the falls
    l.stream(52, 2, 4, 21, 0, 0.1).p(52, 22, 4).a(56, 12, 8, 22).ladder(55, 12, 11).e(55, 11, 1).c(55, 14, 4, 0, 2).ens("deadpixel", [[60, 12]]).a(66, 8, 4, 1).p(64, 10, 2).a(71, 6, 6, 1).disk(75, 4).c(67, 7, 3).c(72, 5, 2).en("virus", 70, 3);
    l.orbit(70, 18, 4, 3, 480, 1).c(70, 13, 3).orbit(82, 18, 4, 3, 480, -1).c(82, 13, 3).a(90, 18, 8, 16).cp(92, 18).item("shield", 95, 17).en("errormsg", 96, 18);
    // The canyon: a cave behind the second fall
    l.g(98, 22, 16).e(98, 24, 13, 4).e(111, 14, 3, 14).stream(111, 4, 3, 24, 0, 0.1).p(111, 22, 3).g(98, 28, 16).c(101, 27, 8).disk(99, 26).secret(98, 24, 11, 4).item("heart_container", 104, 27).en("sparkbug", 106, 28).ens("hopper", [[104, 22]]).a(114, 22, 10, 12).p(111, 26, 3).p(111, 24, 3);
    l.item("weapon_charge", 119, 19).sign(116, 22, "MALWARE BUSTER. Hold fire to charge. Let go to impress.").en("popup", 122, 17);
    // Log jam: small rafts at speed
    l.pool(124, 28, 48).mp(125, 22, 2, 6, 0, 160).mp(135, 21, 2, 0, -5, 160, 40).mp(139, 17, 2, 6, 0, 160, 80).a(149, 18, 4, 16).mp(154, 18, 2, 0, 5, 160).mp(158, 22, 2, 6, 0, 160, 80).ens("flybug", [[131, 15], [145, 12], [161, 16]]).c(127, 20, 5).c(141, 15, 5).c(160, 20, 5).cp(150, 18);
    l.a(168, 22, 5, 12).spring(170, 22, 9.4).a(162, 12, 5, 1).p(173, 12, 3).c(163, 11, 3).disk(163, 9).a(161, 9, 1, 3).p(163, 10, 2);
    l.g(173, 21, 37).ens("rogueapp", [[182, 21]]).ens("deadpixel", [[190, 21]]).e(194, 21, 5, 13).pool(194, 27, 5).p(195, 19, 3).ens("wingvirus", [[196, 13]]).en("errormsg", 202, 21).goal(206, 21);
    l.en("nullpointer", 180, 17).en("screentear", 117, 22);
  }),

  make("14", 3, "GPU Overdrive", 178, 60, { tint: "#ffa0e0", hint: "The top fan is broken. Behind it is a hole in the world." }, (l) => {
    // Shafts with giant fans, joined by hot corridors
    l.g(0, 0, 178, 60).e(1, 42, 24, 8).start(3, 50).sign(6, 50, "GPU AT 100%. Fans at 100%. Your warranty at 0%.").en("firebot", 18, 50).c(9, 48, 8);
    l.e(25, 14, 12, 36).fan(27, 50, 15).a(30, 36, 7, 1).c(27, 46, 5, 0, -2).fan(34, 36, 14).e(30, 35, 7, 1).ens("virus", [[32, 30]]).a(25, 24, 7, 1).c(34, 32, 4, 0, -2).spikes(26, 24, 2).p(34, 21, 3).e(25, 14, 12, 4).p(30, 18, 3).c(31, 17, 2);
    l.disk(26, 21).item("gem", 28, 21);
    // Hot corridor east at the top, with zappers
    l.e(37, 14, 34, 7).cp(39, 21).zap(45, 14, 7, "v", 70, 110).zap(52, 14, 7, "v", 70, 110, 60).zap(59, 14, 7, "v", 70, 110, 120).ens("deadpixel", [[49, 21]]).en("rogueapp", 65, 21).c(43, 19, 11).c(58, 19, 5).a(55, 18, 2, 3);
    // Shaft two: falling past fans that push sideways
    l.e(71, 10, 12, 44).p(71, 21, 3).stream(74, 24, 9, 6, -0.7).stream(71, 34, 9, 6, 0.7).a(71, 31, 5, 1).a(78, 41, 5, 1).spikes(71, 31, 2).spikes(81, 41, 2).ens("wingvirus", [[77, 28]]).c(77, 25, 6, 0, 2).c(76, 36, 5, 0, 2).p(74, 46, 4);
    l.fan(79, 21, 9).a(79, 21, 4, 1).p(76, 19, 2).e(83, 9, 14, 5).e(83, 10, 1, 4).c(80, 17, 3, 0, -2).ens("sparkbug", [[90, 14]]).t("S", 97, 9, 2, 5).e(99, 8, 8, 6).secret(99, 8, 8, 6).exit("warp_door", 104, 14).disk(101, 10).box(100, 12, 3, 2);
    // Bottom corridor: crushers and flames
    l.e(83, 47, 36, 7).cp(85, 54).a(90, 47, 24, 1).crusher(92, 48, 6, 160).flame(97, 54, 60, 100).crusher(101, 48, 6, 160, 80).flame(106, 54, 60, 100, 80).crusher(110, 48, 6, 160, 40).ens("firebot", [[114, 54]]).c(90, 53, 20).item("heart", 116, 52);
    // Shaft three: the overdrive. One huge ride with sparks on the walls
    l.e(119, 6, 14, 48).fan(121, 54, 17).fan(128, 40, 17).a(125, 40, 8, 1).a(119, 27, 6, 1).fan(121, 27, 15).ens("flybug", [[126, 46], [125, 33], [128, 20]]).c(121, 50, 6, 0, -2).c(128, 36, 6, 0, -2).c(121, 23, 5, 0, -2).p(124, 37, 2).p(125, 23, 2).a(127, 13, 6, 1).p(123, 12, 3);
    l.t("C", 133, 30, 2, 4).e(135, 29, 9, 5).secret(135, 29, 9, 5).disk(142, 32).p(130, 34, 3).item("silicon", 137, 33).box(138, 32, 3, 2);
    l.e(133, 7, 40, 7).ens("popup", [[144, 9]]).ens("shieldvirus", [[150, 10]]).cp(136, 14).zap(156, 7, 7, "v", 60, 120).a(160, 11, 3, 3).ens("rogueapp", [[163, 14]]).c(140, 12, 8).goal(169, 14);
    l.en("heavyvirus", 62, 18).en("glitchbug", 58, 21);
  }),

  make("15", 3, "The Artifact Zone", 204, 40, { tint: "#ff80a0", hint: "Not every wall is a wall. Not every floor is a floor." }, (l) => {
    // Glitches: walls you can walk through, floors that fall, blocks that blink
    l.g(0, 28, 16).start(3, 28).sign(6, 28, "RENDER ERROR: this sign is only half").en("deadpixel", 12, 28).t("S", 16, 24, 8, 16).t("S", 16, 26, 8, 2).e(16, 24, 8, 4).c(17, 26, 6);
    l.p(17, 28, 3).fall(21, 28, 1).g(24, 27, 14).en("glitchbug", 32, 27).a(28, 23, 4, 1).c(28, 22, 4).pool(16, 37, 8, 3);
    // A tower that isn't all there
    l.a(38, 14, 12, 26).t("S", 38, 23, 3, 4).e(41, 16, 6, 11).p(41, 24, 2).p(45, 21, 2).p(41, 18, 2).t("S", 47, 16, 3, 3).a(41, 27, 6, 1).c(42, 23).c(45, 20).c(42, 17).en("lagghost", 44, 22).a(41, 15, 6, 1);
    l.t("S", 41, 29, 5, 5).t("S", 38, 27, 0).e(41, 28, 1, 1).t("S", 41, 27, 2, 2).ladder(41, 27, 7).disk(44, 32).secret(41, 29, 5, 5).item("gem", 42, 33);
    l.t("a", 51, 19, 3).t("b", 56, 19, 3).t("a", 61, 19, 3).a(66, 19, 12, 21).cp(68, 19).ens("glitchbug", [[73, 19]]).c(52, 17).c(57, 17).c(62, 17).pool(50, 37, 16, 3).en("screentear", 76, 19);
    // Broken geometry: a field of falling polygons in two layers
    l.fall(79, 18, 3, 3).fall(88, 16, 3, 3).fall(82, 24, 5, 3).a(97, 14, 6, 1).a(98, 25, 8, 15).c(79, 16).c(82, 16).c(85, 16).c(88, 14).c(91, 14).c(94, 14).c(83, 22, 5, 3).disk(101, 12).ens("nullpointer", [[92, 11]]).en("wingvirus", 90, 20).spring(100, 25).pool(78, 37, 20, 3);
    l.p(107, 23, 3).a(111, 22, 14, 18).ens("popup", [[116, 17]]).en("rogueapp", 121, 22).cp(113, 22).t("D", 117, 19, 2, 1).item("energy", 118, 18);
    // Mirror hall: identical doors, one honest wall
    l.g(125, 22, 34).e(127, 24, 30, 5).t("T", 126, 22).t("L", 126, 23, 1, 6).e(126, 24, 0).g(125, 29, 34).t("%", 133, 24, 1, 5).t("S", 133, 26, 1, 3).t("%", 139, 24, 1, 5).t("S", 139, 24, 1, 2).p(136, 27, 2).t("%", 145, 24, 1, 5).t("S", 145, 26, 1, 3).ens("deadpixel", [[142, 29]]).en("lagghost", 150, 26).c(128, 28, 4).c(141, 28, 3).disk(155, 26).secret(146, 24, 11, 5).item("armor_piece", 152, 28);
    l.ens("glitchbug", [[132, 22], [140, 22]]).en("screentear", 148, 22).en("lagghost", 144, 18).c(130, 20, 12).item("heart", 154, 20);
    // Last frame: everything blinks
    l.pool(159, 37, 28, 3).t("a", 160, 21, 3).fall(164, 20, 1).t("b", 167, 19, 3).fall(171, 18, 1).t("a", 174, 18, 3).mp(178, 19, 3, 5, 0, 240).c(161, 19).c(168, 17).c(175, 16).ens("nullpointer", [[170, 13]]).g(187, 21, 17).ens("glitchbug", [[193, 21]]).goal(199, 21);
  }),
];
