/* World 5, The Storage Dimension: cold steel, spinning platters and a lot of forgotten files. */
import { Builder } from "./builder.js";
const make = (o) => new Builder({ area: "w5", music: "world5", ...o });
const platter = (b, gap, up, d, speed, o = {}) => b.p(gap, up, d, d, { round: 1, h: 0.8, m: { k: "spin", speed }, look: { k: "platter" }, ...o });

export function hardDriveHighway() {
  const b = make({ id: "5-1", n: 21, name: "Hard Drive Highway", par: 200, intro: "7200 turns a minute. Hold on to your bits." });
  let P = b.p(0, 0, 10, 10); P.corners("server_rack", { s: 0.6, in: 1.2 }).bytes(3).hint("The Storage Dimension. Nothing here is ever really deleted. Remember that before you post.", 2.6, 0, 200);
  P = platter(b, 2.6, 0, 12, 0.6); P.bytes(8, { ring: 4 }).foe("data_thief", 2, 2); P = platter(b, 2.6, 0.6, 9, -0.8); P.bytes(6, { ring: 3 }); P = b.p(2.6, 0.6, 9, 9); P.checkpoint(0, -3).foe("malware_mimic", 2, 1).foe("parasite", -2, 2).prop("platter_stack", 0, 3, { s: 0.6 });
  b.branch(P, "r", (b) => { const S = platter(b, 3, 0.8, 6, 1.2); const T = b.p(3, 0.8, 5, 5); T.disk(0, 0).crate(1.5, 1.5, 2); });
  P.go("l"); const road = { h: 1, look: { k: "road" } }; P = b.p(1.4, 0, 6, 24, { flow: 5.5, ...road }); P.bytes(8).laser(-3, -2, 3, -2, { on: 1.1, off: 1.4 }).laser(-3, 5, 3, 5, { on: 1.1, off: 1.4, phase: 0.5 }).foe("data_thief", 0, 9);
  P = platter(b, 5.5, -1, 12, -0.9); P.sweeper(0, 0, { len: 5.6, speed: 1, arms: 1 }).bytes(8, { ring: 4 }); b.branch(P, "l", (b) => { const S = b.p(6.4, 1, 5, 5); S.disk(0, 0).foe("parasite", 0, 0); });
  P = b.p(3, 0.6, 8, 8); P.checkpoint(0, -2.6).foe("virus_warp", 0, 1).edges("ssd", 1, { in: 1.4 }).fan(0, 2.4, 8); P = b.p(1.6, 7, 8, 8); P.foe("data_thief", 2, 0).foe("data_thief", -2, 0);
  P.go("r"); P = platter(b, 2.6, 0, 7, 1.6); P = platter(b, 2.6, 0.8, 6, -1.8); P.byte(0, 0); P = platter(b, 2.6, 0.8, 7, 1.6); P = b.p(2.6, 0.6, 8, 8); P.checkpoint(-2.6, -2.6).foe("malware_mimic", 0, 0).foe("parasite", 2, 2).crack(3.8, 0, 90);
  b.branch(P, "r", (b) => { const S = b.p(0.4, 0, 6, 6); S.secret("The hidden partition").disk(0, 0).item("heart", 1.8, 1.2).bytes(5, { ring: 1.7 }).prop("ssd", 0, 2.1); });
  P = b.p(3, 0, 5, 20, { flow: -4, ...road }); P.roller(1.4, 9, 0, -18, { period: 4 }).roller(-1.4, 9, 0, -18, { period: 4, phase: 0.5 }).bytes(7); b.branch(P, "l", (b) => { const S = b.p(5, 1.6, 4, 4); S.disk(0, 0); });
  P = b.p(2.6, 1, 8, 8); P.foe("virus_warp", 0, 1).checkpoint(0, -2.4); P = b.spin(3.2, 0.4, 10, 3, 0.9); P.bytes(3); P = b.p(3.2, 0.6, 7, 7); P.foe("data_thief", 0, 0); b.branch(P, "r", (b) => { b.blink(2.4, 0.8, 3.4, 3.4, 1.8, 1.2); const S = b.p(2.4, 0.8, 4, 4); S.disk(0, 0); });
  P = platter(b, 2.6, 0.4, 12, 0.6); P.bytes(8, { ring: 4 }); P = b.p(2.6, 0.4, 13, 13); P.goal(0, 4).corners("tape_reel", { in: 1.6 }).edges("platter_stack", 1, { s: 0.6, in: 2 }).foe("security_bot", 2, -2).foe("malware_mimic", -2, -2).bytes(8, { ring: 3.4 });
  return b.done();
}
export function sectorSeven() {
  const b = make({ id: "5-2", n: 22, name: "Sector Seven", par: 240, intro: "We don't talk about sector seven. We just walk through it.", mood: "alert" });
  let P = b.p(0, 0, 10, 10); P.hint("Three security keys, three sectors. The middle remembers which ones you've found.", 2.6, 0, 200).edges("server_rack", 2, { s: 0.6, in: 1.2 }).bytes(3);
  P = b.p(3, 0.6, 7, 9); P.foe("security_bot", 0, 1).bytes(4);
  const mid = b.p(2.6, 0.6, 22, 22); mid.checkpoint(0, -9).prop("server_rack", 4, 4, { yaw: 180 }).prop("server_rack", -4, 4, { yaw: 180 }).prop("server_rack", 4, -3).prop("server_rack", -4, -3).foe("data_thief", 0, 4).foe("security_bot", 7, 0).foe("security_bot", -7, 0).bytes(12, { ring: 7 });
  b.branch(mid, "l", (b) => { // Sector A: lasers
    let S = b.p(2.6, 0.6, 5, 14, { h: 1.2 }); S.laser(-2.5, -4, 2.5, -4, { on: 1, off: 1.2 }).laser(-2.5, 0, 2.5, 0, { on: 1, off: 1.2, phase: 0.33 }).laser(-2.5, 4, 2.5, 4, { on: 1, off: 1.2, phase: 0.66 }).bytes(6); S = b.p(2.6, 0.6, 9, 9); S.switch("a", 0, 1.6).foe("security_bot", 2, 0).foe("malware_mimic", -2, 0).corners("server_rack", { s: 0.5, in: 1.2, only: ["-11", "11"] });
    S.go("r"); S = b.p(5, 2, 5, 5); S.disk(0, 0).item("heart", 1.4, 1.2); });
  b.branch(mid, "r", (b) => { // Sector B: blinking and turning
    let S = b.blink(2.4, 0.8, 4, 4, 1.8, 1.2); S = platter(b, 2.4, 0.4, 7, 1.4); S = b.blink(2.4, 0.4, 4, 4, 1.8, 1.2, 0.5); S = b.p(2.4, 0.6, 9, 9); S.switch("b", 0, 1.6).foe("virus_warp", 0, 0).crack(4.2, 0, 90); S.go("r"); let T = b.p(0.4, 0, 6, 6); T.secret("Sector six and a half").disk(0, 0).warp("s5", 1.7, 1.4).bytes(5, { ring: 1.7 }); });
  mid.go("f"); P = b.p(1.4, 0, 7, 6); P.wall(-2.6, 0, 1.6, 1, 3.4).wall(2.6, 0, 1.6, 1, 3.4).gate("a", 0, -0.5, 3.4).gate("b", 0, 0.5, 3.4);
  P = b.p(2.6, 0.8, 12, 12); P.checkpoint(0, -4.4).foe("bug_armored", 3, 1).foe("parasite", -3, 1).foe("parasite", 0, 3).corners("server_rack", { s: 0.7, in: 1.3 });
  b.branch(P, "r", (b) => { b.mover(1.8, 0, 3.6, 3.6, [0, 5.4, 0], 4.6); let S = b.p(1.8, 0, 7, 7); S.foe("security_bot", 0, 0).bytes(4, { ring: 2 }); S = b.p(5.4, 0, 4, 4); S.disk(0, 0); });
  P.go("l"); P = b.p(2.6, 0, 5, 16, { flow: 4, h: 1, look: { k: "road" } }); P.roller(-1.6, 0, 3.2, 0, { period: 2 }).roller(1.6, 5, -3.2, 0, { period: 2 }).bytes(6); P = b.p(5.6, 0.4, 9, 9); P.checkpoint(-3, -3).switch("c", 0, 2, 10).foe("virus_warp", 0, 0);
  P = b.p(1.6, 0.8, 3, 4, { sw: "c", tint: "light" }); P.byte(0, 0); P = b.p(2.8, 0.8, 3, 4, { sw: "c", tint: "light" }); P.byte(0, 0); P = b.p(2.8, 0.8, 3, 4, { sw: "c", tint: "light" }); P.byte(0, 0);
  P = b.p(2.4, 0.8, 8, 8); P.checkpoint(0, -2.4).foe("data_thief", 0, 1).spring(2, 2, 18); b.branch(P, "l", (b) => { const S = b.p(5.4, 1.6, 4, 4); S.disk(0, 0); });
  P = b.p(2, 5, 7, 7); P.sweeper(0, 0, { len: 3.2, speed: 1.6, arms: 2 }).bytes(6, { ring: 2.4 }); b.branch(P, "r", (b) => { b.crumble(2.6, 0.8, 3); b.crumble(2.6, 0.8, 3); const S = b.p(2.6, 0.8, 4, 4); S.disk(0, 0); });
  P = b.p(3, 0.6, 14, 14); P.goal(0, 4).corners("server_rack", { in: 1.6 }).edges("ssd", 1, { in: 2 }).foe("security_bot", 3, -2).foe("security_bot", -3, -2).bytes(8, { ring: 3.4 });
  return b.done();
}
export function fileSystemFalls() {
  const b = make({ id: "5-3", n: 23, name: "File System Falls", par: 200, intro: "Down, down, down the folder tree.", flowUnder: 3, depth: 20 });
  const fall = (g, u, w, l, f = 5, o = {}) => b.p(g, u, w, l, { flow: f, h: 1, look: { k: "stream" }, ...o });
  let P = b.p(0, 0, 10, 10); P.edges("folder", 3, { s: 0.6 }).hint("Everything here falls downwards, which is the normal way. Aim before you jump.", 2.6, 0, 200).bytes(3);
  P = fall(1.6, 0, 6, 16); P.bytes(6).foe("mail_flyer", 0, 5); P = fall(3.6, -3, 6, 14, 5.5); P.bytes(5).laser(-3, 2, 3, 2, { on: 1.1, off: 1.4 }); P = fall(3.6, -3, 6, 14, 6); P.roller(-2, 0, 4, 0, { period: 2.4 }).bytes(5);
  b.branch(P, "r", (b) => { const S = b.p(4, 0.4, 5, 5); S.disk(0, 0).prop("folder", 0, 1.8, { s: 0.7 }); });
  P = b.p(3.6, -2, 11, 11); P.checkpoint(0, -4).foe("data_thief", 2, 1).foe("malware_mimic", -2, 2).corners("recycle_bin", { s: 0.8, in: 1.4 }); P.go("l");
  P = b.crumble(2.6, -1.4, 3.6); P = b.crumble(2.6, -1.4, 3.6); P.byte(0, 0); P = b.crumble(2.6, -1.4, 3.6); P = b.p(2.6, -1.4, 8, 8); P.foe("parasite", 1, 1).foe("parasite", -1, 1).bytes(5, { ring: 2 }).crack(3.8, 0, 90); b.branch(P, "r", (b) => { const S = b.p(0.4, 0, 6, 6); S.secret("The recycle bin").disk(0, 0).prop("recycle_bin", 1.7, 1.7).item("energy", -1.7, 1).bytes(5, { ring: 1.6 }); });
  P = fall(2.6, 0, 5, 18, -4); P.bytes(6).foe("mail_flyer", 0, 4).crate(1.2, 0, 2); P = b.p(2.6, 0.8, 9, 9); P.checkpoint(0, -3).fan(0, 1.4, 12).edges("tape_reel", 1, { s: 0.7, in: 1.2 }); b.branch(P, "l", (b) => { const S = b.p(5.8, 0.6, 4.6, 4.6); S.disk(0, 0); });
  P = b.p(1.6, 10.6, 8, 8); P.foe("virus_warp", 0, 1).bytes(4, { x: 1 }); P.go("r"); P = b.mover(1.8, 0, 4, 4, [7, -4, 0], 5); P.byte(0, 0); P = b.p(1.8, 0, 6, 6); P.foe("mail_flyer", 0, 0); P = b.mover(1.8, 0, 4, 4, [7, -4, 0], 5, { phase: 0.5 }); P.byte(0, 0);
  P = b.p(1.8, 0, 9, 9); P.checkpoint(-3, -3).foe("data_thief", 1, 1).foe("security_bot", 2, 3).prop("tape_reel", -2.6, 3); b.branch(P, "r", (b) => { const S = b.p(3, -2, 5, 5); S.disk(0, 0).item("heart", 1.4, 1.2); });
  P = fall(2, 0, 4, 18, 7); P.bytes(6).laser(-2, -2, 2, -2, { on: 1, off: 1.3 }).laser(-2, 4, 2, 4, { on: 1, off: 1.3, phase: 0.4 }); P = fall(7, -2, 4, 16, 7); P.bytes(5).spikes(-1, 2, 1.8, 1.8); b.branch(P, "l", (b) => { const S = b.p(4.6, 1, 4, 4); S.disk(0, 0); });
  P = b.p(5, -2, 14, 14); P.goal(0, 4).edges("folder", 4).corners("recycle_bin", { in: 2 }).foe("parasite", 2, -1).foe("malware_mimic", -2, -1).bytes(8, { ring: 3.4 });
  return b.done();
}
export function corruptedArchive() {
  const b = make({ id: "5-4", n: 24, name: "The Corrupted Archive", par: 250, intro: "Shh. The files are sleeping.", dark: 0.85, walls: 1, mood: "corrupt" });
  let P = b.p(0, 0, 9, 11); P.hint("Your screen is the only light in here. Stay close to yourself.", 2.4, 0, 200).edges("server_rack", 2, { s: 0.8 }).bytes(4);
  P = b.p(2.6, 0, 6, 14); P.edges("server_rack", 3, { in: 0.6, s: 0.8 }).foe("parasite", 0, 0).foe("malware_mimic", 0, 4).bytes(5); P = b.p(2.6, -1, 6, 14); P.edges("server_rack", 3, { in: 0.6, s: 0.8 }).crusher(0, 0, { period: 3 }).foe("parasite", 0, 5).bytes(4, { u: 1.4 });
  P = b.p(2.6, 0, 12, 12); P.checkpoint(0, -4).foe("virus_warp", 0, 2).prop("tape_reel", -4, 3).prop("tape_reel", 4, 3).prop("lamp", -4, -4).prop("lamp", 4, -4).bytes(6, { ring: 3 });
  b.branch(P, "l", (b) => { let S = b.p(2.6, 0, 5, 10); S.edges("server_rack", 2, { in: 0.6, s: 0.7 }).foe("parasite", 0, 0); S = b.p(2.6, 1, 6, 6); S.disk(0, 1).foe("malware_mimic", 1.4, 0).prop("lamp", -2, 2); S.crack(2.8, 0, 90); S.go("r"); S = b.p(0.4, 0, 5, 5); S.secret("The restricted section").disk(0, 0).item("heart", 1.4, 0).item("shield", -1.4, 0).bytes(5, { ring: 1.5 }); });
  P.go("r"); P = b.blink(2.4, 0.4, 3.8, 3.8, 2.2, 1.2); P = b.blink(2.4, 0.4, 3.8, 3.8, 2.2, 1.2, 0.5); P.byte(0, 0); P = b.p(2.4, 0.4, 8, 8); P.checkpoint(-2.6, -2.6).switch("lamp", 0, 1).prop("lamp", 2.8, 2.8).foe("data_thief", 0, -1).hint("Aha, a light switch! No idea what else it does.", 2.6, -2.4);
  P = b.p(1.4, 0, 3, 10, { sw: "lamp", tint: "light" }); P.bytes(4); P = b.p(1.4, 0.6, 8, 14); P.edges("server_rack", 3, { in: 0.7 }).laser(-3, -3, 3, -3, { on: 1.1, off: 1.4 }).laser(-3, 3, 3, 3, { on: 1.1, off: 1.4, phase: 0.5 }).foe("security_bot", 0, 0).bytes(5);
  b.branch(P, "f", (b) => { b.move(0, 0, 6); const S = b.p(3.6, 1.6, 4, 4); S.disk(0, 0).prop("led", 1.4, 1.4); }); P.go("l", 0);
  b.move(0, 0, 0); P = b.p(2.6, 0, 10, 10); P.checkpoint(0, -3.4).fan(0, 1.6, 8).edges("tape_reel", 1, { in: 1, s: 0.8 }).foe("parasite", 3, 0).foe("parasite", -3, 0);
  P = b.p(1.6, 6.8, 7, 7); P.foe("virus_warp", 0, 0); P = b.spin(3, 0, 8, 2.8, 0.8); P.bytes(3); P = b.p(3, 0.4, 6, 6); P.prop("lamp", 2, 2).foe("malware_mimic", 0, 0); b.branch(P, "r", (b) => { b.crumble(2.6, 0.6, 3); const S = b.p(2.6, 0.6, 4, 4); S.disk(0, 0); });
  P.go("l"); P = b.p(3, 0, 5, 16, { h: 1.4 }); P.crusher(0, -4.5, { period: 2.6 }).crusher(0, 0, { period: 2.6, phase: 0.4 }).crusher(0, 4.5, { period: 2.6, phase: 0.8 }).bytes(6, { u: 1.8 });
  P = b.p(2.6, 0.8, 9, 9); P.checkpoint(0, -3).foe("data_thief", 2, 1).foe("data_thief", -2, 1).corners("lamp"); b.branch(P, "l", (b) => { const S = b.p(5.6, 1, 4, 4); S.disk(0, 0).prop("led", 1.4, -1.4); });
  P = b.p(3, 0.6, 13, 13); P.goal(0, 4).edges("server_rack", 3).prop("lamp", -3, 4).prop("lamp", 3, 4).foe("virus_warp", 0, -1).bytes(8, { ring: 3.2 });
  return b.done();
}
export function finalBackup() {
  const b = make({ id: "5-5", n: 25, name: "The Final Backup", par: 300, intro: "Everything you've learned. All of it. Now.", mood: "corrupt" });
  const at = (area, o = {}) => ({ area, ...o });
  let P = b.p(0, 0, 12, 12); P.corners("server_rack", { in: 1.4 }).bytes(4).hint("Last stop before the Master Corruptor. I'm not crying, my LED is leaking.", 3, 0, 200);
  // A stretch of every world, one after another
  P = b.p(3, 0.8, 8, 9, at("w1")); P.foe("bug_crawler", 2, 0).foe("spark_imp", -2, 1).corners("capacitor"); P = b.p(2.6, 0.8, 5, 12, at("w1", { h: 1.2 })); P.zap(0, -3, 5, 2.6, { on: 1.3, off: 1.5 }).zap(0, 0, 5, 2.6, { on: 1.3, off: 1.5, phase: 0.33 }).zap(0, 3, 5, 2.6, { on: 1.3, off: 1.5, phase: 0.66 }).bytes(5);
  b.branch(P, "r", (b) => { const S = b.p(5, 1, 4, 4, at("w1")); S.disk(0, 0).prop("led", 1.4, 1.4); });
  P = b.p(2.6, 0.8, 9, 9, at("w2")); P.checkpoint(0, -3).foe("mail_spam", 2, 1).foe("popup", -2, 1).corners("ram_rgb", { s: 0.45, in: 1.4 }); P = b.blink(2.4, 0.6, 3.8, 3.8, 2, 1.2, 0, at("w2")); P = b.blink(2.4, 0.6, 3.8, 3.8, 2, 1.2, 0.33, at("w2")); P.byte(0, 0); P = b.blink(2.4, 0.6, 3.8, 3.8, 2, 1.2, 0.66, at("w2"));
  P = b.p(2.4, 0.6, 9, 9, at("w2")); P.checkpoint(-3, -3).foe("bug_flyer", 0, 0).foe("mail_flyer", 2, 2); b.branch(P, "l", (b) => { b.p(3, 1.4, 3, 3, at("w2")); const S = b.p(5.4, 1, 4, 4, at("w2")); S.disk(0, 0); }); P.go("r");
  P = b.p(1.6, 0, 6, 20, at("w3", { flow: 6.5, h: 1, look: { k: "road" } })); P.bytes(6).laser(-3, 0, 3, 0, { on: 1, off: 1.4 }); P = b.p(6.5, 0, 9, 9, at("w3")); P.checkpoint(0, -3).flipper(2.6, 0).foe("glitch_blob", -2, 2).foe("virus_split", 0, 2).corners("crystal", { only: ["-11", "11"] });
  P = b.set(1, 2, 0.8, 4); P = b.set(1, 2, 0.8, 4); P.byte(0, 0); P = b.p(2, 0.8, 8, 8, at("w3")); P.checkpoint(-2.4, -2.4).foe("virus_float", 0, 0).crack(3.8, 0, 90); b.branch(P, "r", (b) => { const S = b.p(0.4, 0, 6, 6); S.secret("The last secret").disk(0, 0).item("heart", 1.6, 1.4).item("shield", -1.6, 1.4).item("energy", 0, 2).bytes(6, { ring: 1.8 }); });
  P.go("l"); P = b.p(1.4, 0, 3, 9, at("w4", { m: { k: "beat", beat: 2.2, turn: Math.PI / 2 } })); b.move(0); P = b.p(1.4, 0.4, 9, 9, at("w4")); P.checkpoint(0, -3.4).crusher(-2, 1, { period: 2.6 }).crusher(2, 1, { period: 2.6, phase: 0.5 }).foe("security_bot", 0, 3.4).corners("piston", { s: 0.8, only: ["-11", "11"] });
  P = b.p(2.6, 0.6, 4, 12, at("w4", { slip: 1, h: 1, look: { k: "ice" } })); P.zap(0, 0, 4, 3, { on: 1.3, off: 1.5, heat: 1 }).bytes(4); P = b.p(2.6, 0.6, 7, 7, at("w4", { round: 1, m: { k: "spin", speed: 1.2 } })); P.bytes(4, { ring: 2 });
  P = b.p(2.6, 0.6, 9, 9); P.checkpoint(0, -3).fan(0, 1.4, 9).foe("data_thief", 3, 2).foe("parasite", -3, 2); b.branch(P, "l", (b) => { const S = b.p(5.6, 0.8, 4, 4); S.disk(0, 0); });
  P = b.p(1.6, 7.6, 8, 8); P.foe("virus_warp", 0, 1); P.go("r"); P = platter(b, 2.6, 0, 10, 0.9); P.sweeper(0, 0, { len: 4.8, speed: -1, arms: 2 }).bytes(6, { ring: 3.4 }); P = b.p(2.6, 0.6, 8, 8); P.checkpoint(-2.6, -2.6).foe("malware_mimic", 1, 1).foe("bug_armored", 0, 2).switch("z", 2.4, -2, 13);
  P = b.p(1.6, 0.8, 3, 4, at("w6", { sw: "z" })); P.byte(0, 0); P = b.p(2.8, 0.8, 3, 4, at("w6", { sw: "z" })); P.byte(0, 0); P = b.p(2.8, 0.8, 3, 4, at("w6", { sw: "z" })); P.byte(0, 0); P = b.p(2.8, 0.8, 3, 4, at("w6", { sw: "z" })); P.byte(0, 0);
  P = b.p(2.4, 0.6, 9, 9); P.checkpoint(0, -3).foe("bug_giant", 0, 1); b.branch(P, "l", (b) => { const S = b.p(5.6, 1.4, 4, 4); S.disk(0, 0); });
  P = b.p(3, 0.8, 16, 16); P.goal(0, 5).corners("server_rack", { in: 1.6 }).edges("platter_stack", 1, { s: 0.7, in: 2.4 }).foe("virus_warp", 3, -2).foe("security_bot", -3, -2).bytes(12, { ring: 4 });
  return b.done();
}
