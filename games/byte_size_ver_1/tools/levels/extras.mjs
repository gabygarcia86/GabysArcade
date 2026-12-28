/* Rooms outside the 25 levels: five bonus rooms, five boss arenas and the warp room. */
import { make } from "../level_kit.mjs";

const arena = (n, boss, w, meta, build) => make(`boss_${n}`, n, "", w, 17, { arena: true, boss, ...meta }, (l) => {
  l.g(0, 14, w).t("#", 0, 0, 2, 17).t("#", w - 2, 0, 2, 17).start(4, 14);
  build(l);
});

export default [
  // ---------------- Bonus rooms: no enemies, a clock, and more bytes than you can carry
  make("bonus_1", 1, "Silicon Valley", 84, 20, { bonus: true, seconds: 40, tint: "#ffe89a", hint: "Grab everything. It's a tech startup." }, (l) => {
    l.g(0, 16, 84).start(3, 16).sign(6, 16, "BONUS ROOM! 40 seconds. No bugs were harmed, because there are none.").box(9, 13, 6, 3);
    l.spring(17, 16, 8.4).a(20, 8, 8, 1).box(20, 6, 8, 2).item("silicon", 24, 5).p(31, 13, 4).c(31, 12, 4).p(36, 10, 4).c(36, 9, 4).p(41, 7, 4).c(41, 6, 4).item("gem", 43, 4);
    l.t("B", 48, 13, 6, 3).box(48, 11, 6, 2).a(57, 13, 4, 3).c(57, 12, 4).a(61, 10, 4, 6).c(61, 9, 4).a(65, 7, 5, 9).c(65, 6, 5).item("silicon", 67, 5).box(72, 13, 6, 3).goal(80, 16);
  }),
  make("bonus_2", 2, "Lucky RAM Dip", 90, 22, { bonus: true, seconds: 45, tint: "#a0f0ff", hint: "Blue. Red. Blue. Rich." }, (l) => {
    l.g(0, 18, 10).start(3, 18).sign(6, 18, "BONUS ROOM! Hop with the beat. Miss and you just lose a little time.");
    l.t("a", 11, 17, 5).box(11, 15, 5, 2).t("b", 18, 15, 5).box(18, 13, 5, 2).t("a", 25, 13, 5).box(25, 11, 5, 2).a(32, 11, 4, 1).item("silicon", 33, 10).t("b", 38, 13, 5).box(38, 11, 5, 2).t("a", 45, 11, 5).box(45, 9, 5, 2).a(52, 9, 4, 1).item("gem", 53, 8);
    l.g(10, 21, 60).a(58, 18, 32, 4).spring(66, 18, 9).p(69, 8, 8).box(69, 6, 8, 2).item("silicon", 73, 5).box(70, 15, 10, 2).p(56, 19, 2).goal(86, 18);
  }),
  make("bonus_3", 3, "Pixel Rain", 80, 28, { bonus: true, seconds: 45, tint: "#ffb0e8", hint: "Up is free today." }, (l) => {
    l.g(0, 24, 80).start(3, 24).sign(6, 24, "BONUS ROOM! Every fan is rented by the minute.");
    for (const [x, h] of [[12, 18], [26, 14], [40, 20], [54, 16]]) { l.fan(x, 24, h).c(x, 24 - h + 1, 2); for (let k = 3; k < h - 1; k += 2) l.c(x, 24 - k, 2); }
    l.p(15, 9, 5).box(15, 7, 5, 2).p(21, 12, 4).c(21, 11, 4).p(29, 12, 5).box(29, 10, 5, 2).item("silicon", 31, 8).p(43, 7, 6).box(43, 5, 6, 2).item("gem", 45, 4).p(57, 11, 5).box(57, 9, 5, 2).item("silicon", 59, 8).box(64, 21, 8, 3).goal(76, 24);
  }),
  make("bonus_4", 4, "Overclock Sprint", 130, 20, { bonus: true, seconds: 40, tint: "#ffc880", hint: "Run. The belts are paying." }, (l) => {
    l.g(0, 16, 130).start(3, 16).sign(6, 16, "BONUS ROOM! Express belts. Please keep arms inside your data type.");
    l.t(">", 10, 16, 24).c(12, 14, 20).a(22, 13, 4, 1).c(22, 12, 4).t(">", 40, 13, 20).a(40, 14, 20, 2).p(37, 14, 2).c(41, 11, 18).p(48, 10, 6).c(48, 9, 6).item("silicon", 51, 8).t(">", 64, 16, 22).c(65, 14, 20).spring(75, 16, 8.6).p(77, 7, 8).box(77, 5, 8, 2).item("gem", 81, 4);
    l.t("B", 90, 13, 3, 3).item("silicon", 95, 15).t(">", 100, 16, 18).box(101, 13, 15, 2).goal(124, 16);
  }),
  make("bonus_5", 5, "The Temp Folder", 92, 30, { bonus: true, seconds: 50, tint: "#ffd0a0", hint: "Nobody checks this folder." }, (l) => {
    l.g(0, 26, 92).start(3, 26).sign(6, 26, "BONUS ROOM! 14 GB of temporary files. Take whatever you like.");
    l.orbit(20, 19, 5, 4, 480, 1).c(18, 13, 6).box(18, 24, 6, 2).a(28, 16, 5, 1).box(28, 14, 5, 2).item("silicon", 30, 13).orbit(42, 14, 5, 4, 480, -1).c(40, 8, 6).box(40, 24, 7, 2).a(50, 11, 6, 1).box(50, 9, 6, 2).item("gem", 52, 8).p(58, 15, 5).c(58, 14, 5).p(64, 19, 5).c(64, 18, 5).item("silicon", 66, 17).box(74, 23, 8, 3).goal(87, 26);
    l.p(13, 23, 3);
  }),

  // ---------------- Boss arenas. One screen, closed on both sides.
  arena(1, "trojan_horse", 34, { tint: "#ffc890" }, (l) => { l.p(6, 11, 5).p(23, 11, 5).p(14, 8, 6); }),
  arena(2, "email_scam", 34, { tint: "#a0c8ff" }, (l) => { l.p(5, 11, 4).p(25, 11, 4).p(11, 8, 4).p(19, 8, 4); }),
  arena(3, "binary_code", 34, { tint: "#ffa0e8", phaseMode: "switch" }, (l) => { l.t("a", 6, 11, 4).t("b", 24, 11, 4).t("b", 10, 8, 4).t("a", 20, 8, 4).p(15, 11, 4); }),
  arena(4, "hacker_virus", 36, { tint: "#ffa070" }, (l) => { l.p(5, 11, 5).p(26, 11, 5).p(15, 10, 6).p(10, 7, 4).p(22, 7, 4); }),
  arena(5, "master_virus", 38, { tint: "#e080ff" }, (l) => { l.p(5, 11, 5).p(28, 11, 5).p(16, 11, 6).p(10, 8, 5).p(23, 8, 5); }),

  // ---------------- The warp room: two pipes to other worlds
  make("warp_room", 0, "Backdoor Lounge", 36, 17, { warp: true, tint: "#c0a0ff" }, (l) => {
    l.g(0, 14, 36).t("#", 0, 0, 2, 17).t("#", 34, 0, 2, 17).t("#", 0, 0, 36, 2).start(4, 14).sign(8, 14, "WARP ZONE! Two backdoors, no receptionist. Stand at a door and press UP.");
    l.a(13, 12, 5, 2).a(23, 12, 5, 2).o("warp_to", 15, 12, { n: 0 }).o("warp_to", 25, 12, { n: 1 }).c(12, 9, 7).c(22, 9, 7).goal(31, 14);
  }),
];
