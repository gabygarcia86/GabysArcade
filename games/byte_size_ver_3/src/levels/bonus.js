/*
 * Secret levels: s1 to s5 are timed Byte hunts behind the warps in each world, m1 to m3 are The Matrix,
 * which opens once all 125 floppy disks are found. Its disks count on their own.
 */
import { Builder } from "./builder.js";
const secret = (o) => new Builder({ bonus: true, timed: 60, music: "secret", ...o });
const end = (P) => P.goal(0, 0);

export function s1() {
  const b = secret({ id: "s1", name: "The Hidden Trace", area: "w1", intro: "Sixty seconds. Grab everything that glows!" });
  let P = b.p(0, 0, 10, 10); P.bytes(10, { ring: 3.4 }); for (let i = 0; i < 6; i++) { P = b.p(2.6, i % 2 ? -1 : 1.4, 7, 7, { side: i % 2 ? 2 : -2 }); P.bytes(8, { ring: 2.2 }); if (i === 2) P.item("big", 0, 0); }
  b.branch(P, "r", (b) => { const S = b.p(3, 1.6, 6, 6); S.bytes(10, { ring: 2 }).item("big", 0, 0); });
  P = b.p(3, 1, 9, 9); P.item("heartMax", 0, 2.4, 1).bytes(8, { ring: 3.4 }); end(P); return b.done();
}
export function s2() {
  const b = secret({ id: "s2", name: "Lost Packets", area: "w2", intro: "These Bytes missed their connection. Pick them up!", flowUnder: 2 });
  let P = b.p(0, 0, 9, 9); P.bytes(8, { ring: 3 }); for (let i = 0; i < 4; i++) { P = b.p(3, i % 2 ? 0.8 : -0.8, 7, 16, { flow: i % 2 ? -3 : 4, h: 1, look: { k: "stream" } }); P.bytes(7, { u: 2 }).bytes(7, { u: -2 }); if (i % 2) P.item("big", 0, 3); }
  P = b.p(3, 0.6, 9, 9); P.item("heartMax", 0, 2.4, 1).bytes(8, { ring: 3.4 }); end(P); return b.done();
}
export function s3() {
  const b = secret({ id: "s3", name: "The Color Picker", area: "w3", intro: "Pick a color. Pick all of them." });
  let P = b.p(0, 0, 9, 9); P.bytes(8, { ring: 3 }).spring(0, 3, 17); for (let i = 0; i < 4; i++) { P = b.p(2, 4, 8, 8, { round: 1 }); P.bytes(10, { ring: 2.6 }).spring(0, 2.6, 17); if (i % 2) P.item("big", 0, 0); }
  P = b.p(2, 4, 10, 10); P.item("heartMax", 0, 2.6, 1).bytes(10, { ring: 3.6 }); end(P); return b.done();
}
export function s4() {
  const b = secret({ id: "s4", name: "The Tiny Clockworks", area: "w4", intro: "Round and round. Mind your lunch." });
  let P = b.p(0, 0, 9, 9); P.bytes(8, { ring: 3 }); for (let i = 0; i < 5; i++) { P = b.p(2.4, 0.6, 8, 8, { round: 1, m: { k: "spin", speed: i % 2 ? -1.1 : 1.1 } }); P.bytes(8, { ring: 2.6 }); if (i % 2) P.item("big", 0, 0); }
  P = b.p(2.6, 0.6, 10, 10); P.item("heartMax", 0, 2.6, 1).bytes(10, { ring: 3.6 }); end(P); return b.done();
}
export function s5() {
  const b = secret({ id: "s5", name: "Undelete", area: "w5", intro: "Someone emptied the recycle bin in here." });
  let P = b.p(0, 0, 9, 9); P.bytes(8, { ring: 3 }); for (let i = 0; i < 4; i++) { const f = P; for (const side of [-1, 1]) b.branch(f, "f", (b) => { b.move(0, 0, side * 5); const S = b.p(2.6, 1, 5, 5); S.bytes(7, { ring: 1.7 }); if (i === 1 || i === 3) S.item("big", 0, 0); }); f.go("f"); P = b.p(2.6, 0, 4, 6); P.bytes(4); }
  P = b.p(2.6, 0.6, 10, 10); P.item("heartMax", 0, 2.6, 1).bytes(10, { ring: 3.6 }); end(P); return b.done();
}
const matrix = (o) => new Builder({ bonus: true, matrix: true, area: "w6", music: "matrix", mood: "matrix", depth: 24, ...o });
export function m1() {
  const b = matrix({ id: "m1", name: "Falling Code", par: 180, intro: "You took the floppy disk. The story goes on." });
  let P = b.p(0, 0, 10, 12); P.edges("code_pillar", 2, { in: 1 }).bytes(4).hint("Whoa. We're behind the screen. Try not to touch the semicolons.", 3, 0, 200);
  P = b.p(3, 0.8, 7, 7); P.foe("bug_glitch", 0, 0); P = b.blink(2.4, 0.8, 3.8, 3.8, 2, 1.2); P = b.blink(2.4, 0.8, 3.8, 3.8, 2, 1.2, 0.5); P.byte(0, 0); P = b.p(2.4, 0.8, 9, 9); P.checkpoint(0, -3).flipper(0, 1).foe("virus_warp", 2, 2).corners("glitch_shard", { only: ["-11", "11"] });
  b.branch(P, "r", (b) => { const S = b.p(6, 1.4, 5, 5); S.disk(0, 0).bytes(6, { ring: 1.7 }); });
  P = b.set(1, 2, 0.8, 4); P = b.set(1, 2, 0.8, 4); P.byte(0, 0); P = b.p(2, 0.4, 6, 6); P.flipper(0, 0).foe("bug_glitch", 1.6, 1.6); P = b.set(0, 2, 0.8, 4); P = b.set(0, 2, 0.8, 4); P = b.p(2, 0.4, 10, 10); P.checkpoint(0, -3.4).foe("virus_giant", 0, 2).edges("crt", 2, { in: 1.2 }).bytes(8, { ring: 3 });
  b.branch(P, "l", (b) => { b.crumble(2.6, 1, 3); b.crumble(2.6, 1, 3); const S = b.p(2.6, 1, 5, 5); S.disk(0, 0).item("big", 1.5, 1.5); });
  P.go("r"); P = b.p(2.6, 0, 5, 20, { flow: 5, h: 1, look: { k: "stream" } }); P.bytes(8).laser(-2.5, -3, 2.5, -3, { on: 1, off: 1.4 }).laser(-2.5, 4, 2.5, 4, { on: 1, off: 1.4, phase: 0.5 }); P = b.p(5.6, 0, 8, 8); P.checkpoint(-2.6, -2.6).spring(0, 1.6, 19).foe("bug_glitch", 2, -1);
  b.branch(P, "r", (b) => { const S = b.p(3, -2, 5, 5); S.disk(0, 0).item("heart", 1.4, 1.4); });
  P = b.p(2, 5.6, 8, 8); P.foe("virus_warp", 0, 0).bytes(8, { ring: 2.6 }); P = b.spin(3.2, 0, 10, 3, 1); P.bytes(4); P = b.p(3.2, 0.6, 7, 7); P.foe("bug_glitch", 0, 1); b.branch(P, "l", (b) => { const S = b.p(5.6, 1.6, 4, 4); S.disk(0, 0); });
  P = b.wheel(1.8, 0, 4.4, 5, 0.6); P = b.p(1.8, 0, 8, 8); P.bytes(8, { ring: 2.6 }).checkpoint(0, -2.4); b.branch(P, "r", (b) => { b.blink(2.4, 0.8, 3.4, 3.4, 1.8, 1.2); const S = b.p(2.4, 0.8, 4, 4); S.disk(0, 0); });
  P = b.p(3, 0.6, 14, 14); P.goal(0, 4).corners("code_pillar", { in: 1.8 }).foe("virus_giant", 0, -1).bytes(12, { ring: 4 }); return b.done();
}
export function m2() {
  const b = matrix({ id: "m2", name: "Glitch Gardens", par: 200, intro: "Gravity.exe has stopped responding. Mostly.", autoToggle: 4 });
  let P = b.p(0, 0, 10, 10); P.edges("glitch_shard", 3).bytes(4).hint("This world swaps itself every four seconds. Count with me: one, two, uh, four.", 2.6, 0, 200);
  for (let i = 0; i < 3; i++) { P = b.set(i % 2 ? 0 : 1, 2, 0.4, 4.6, 4.6, { noFlip: 1 }); P = b.p(2, 0.4, 5, 5); P.bytes(4, { ring: 1.6 }); if (i === 1) { P.foe("bug_glitch", 0, 0); b.branch(P, "r", (b) => { const S = b.p(5.6, 1.4, 4, 4); S.disk(0, 0); }); } P.go("f"); }
  P = b.p(2.6, 0.6, 14, 14); P.checkpoint(0, -5).prop("giant_floppy", 0, 4).foe("bug_glitch", 4, 0).foe("bug_glitch", -4, 0).foe("virus_warp", 0, 0).corners("broken_window", { in: 2 }).bytes(10, { ring: 5 });
  b.branch(P, "l", (b) => { let S = b.p(3, 0.8, 6, 6, { round: 1, m: { k: "spin", speed: 1.4 } }); S = b.p(3, 0.8, 5, 5); S.disk(0, 0).item("big", 1.4, 1.4); }); b.branch(P, "r", (b) => { b.mover(1.8, 0, 3.6, 3.6, [0, 5, 0], 4.4); const S = b.p(1.8, 0, 5, 5); S.disk(0, 0).item("energy", 1.4, 1); });
  P.go("f"); P = b.p(2.6, 0, 4, 18, { flow: -4, h: 1, look: { k: "stream" } }); P.roller(0.8, 8, 0, -16, { period: 3.4 }).roller(-0.8, 8, 0, -16, { period: 3.4, phase: 0.5 }).bytes(8); P = b.p(2.6, 0.8, 9, 9); P.checkpoint(0, -3).fan(0, 1.6, 10).foe("virus_float", 2, 0).foe("virus_float", -2, 0);
  P = b.p(1.6, 8.6, 8, 8); P.foe("virus_giant", 0, 0).bytes(8, { ring: 3 }); b.branch(P, "l", (b) => { b.crumble(2.6, 0.6, 3); const S = b.p(2.6, 0.8, 4, 4); S.disk(0, 0); });
  P = b.p(3, 0, 4, 14, { h: 1.2 }); P.crusher(0, -3.6, { period: 2.4 }).crusher(0, 0.4, { period: 2.4, phase: 0.4 }).crusher(0, 4.4, { period: 2.4, phase: 0.8 }).bytes(6, { u: 1.5 }); P = b.p(2.6, 0.8, 7, 7); P.checkpoint(0, 0); b.branch(P, "r", (b) => { const S = b.p(5.4, 1.8, 4, 4); S.disk(0, 0); });
  P = b.p(3, 0.6, 14, 14); P.goal(0, 4).edges("glitch_shard", 4).foe("bug_glitch", 3, -1).foe("bug_glitch", -3, -1).bytes(12, { ring: 4 }); return b.done();
}
export function m3() {
  const b = matrix({ id: "m3", name: "Source Code Summit", par: 220, intro: "The top of everything. Bring a snack.", depth: 40 });
  let P = b.p(0, 0, 12, 12); P.corners("code_pillar", { in: 1.6 }).bytes(6, { ring: 3 }).hint("Up there is the line of code that made us all. I hope it has comments.", 3, 0, 200);
  P = b.stairs(5, 1.7, 1.8, 4, 3.4, { bytes: 1, turn: 0 }); P = b.p(2, 1.4, 9, 9, { h: 6 }); P.checkpoint(0, -3).foe("virus_warp", 0, 1).foe("bug_glitch", 2.4, 2); b.branch(P, "r", (b) => { const S = b.p(6.4, 0, 4, 4); S.disk(0, 0); });
  P.go("l"); P = b.mover(1.8, 0, 4, 4, [0, 7, 0], 5); P = b.p(1.8, 0, 8, 8, { h: 6 }); P.foe("virus_armored", 0, 0).bytes(8, { ring: 2.8 }); P = b.blink(2.4, 1.2, 3.6, 3.6, 1.8, 1.2); P = b.blink(2.4, 1.2, 3.6, 3.6, 1.8, 1.2, 0.5); P.byte(0, 0); P = b.p(2.4, 1.2, 9, 9, { h: 6 }); P.checkpoint(-3, -3).flipper(2.6, 0).spring(0, 2, 20).foe("bug_glitch", -2, 1);
  b.branch(P, "l", (b) => { const S = b.p(5.6, 1.2, 4, 4); S.disk(0, 0).item("heart", 1.2, 1.2); });
  P = b.p(2, 6.4, 8, 8, { h: 6 }); P.foe("virus_float", 2, 0).foe("virus_float", -2, 0).flipper(0, 2); P = b.set(1, 2, 1.2, 4); P = b.set(1, 2, 1.2, 4); P.byte(0, 0); P = b.p(2, 1.2, 6, 6); P.flipper(0, 0); P = b.set(0, 2, 1.2, 4); P = b.set(0, 2, 1.2, 4); P.byte(0, 0); P = b.p(2, 1.2, 10, 10, { h: 6 }); P.checkpoint(0, -3.6).sweeper(0, 0.6, { len: 4.4, speed: 1.5, arms: 3 }).bytes(8, { ring: 3, v: 0.6 }).foe("bug_glitch", 3.6, 3.6);
  b.branch(P, "r", (b) => { b.p(2.6, 1.6, 3, 3); b.p(2.6, 1.6, 3, 3); const S = b.p(2.6, 1.6, 4, 4); S.disk(0, 0).item("big", 1.2, 1.2); });
  P.go("l"); P = b.wheel(1.8, 0, 5, 6, 0.6); b.move(0, 3); P = b.p(1.6, 0, 7, 7, { h: 6 }); P.fan(0, 1, 11).checkpoint(-2, -2); b.branch(P, "l", (b) => { const S = b.p(5.6, 1.4, 4, 4); S.disk(0, 0); });
  P = b.p(1.6, 9.4, 8, 8, { h: 6 }); P.foe("virus_giant", 0, 0); b.branch(P, "r", (b) => { b.crumble(2.6, 1, 3); b.crumble(2.6, 1, 3); const S = b.p(2.6, 1, 4, 4); S.disk(0, 0); });
  P = b.stairs(4, 1.8, 1.8, 4, 3.4, { bytes: 1 }); P = b.p(2, 1.4, 18, 18, { h: 14 }); P.goal(0, 5).corners("code_pillar", { in: 2 }).prop("giant_floppy", -5, 5, { s: 1.3, yaw: 20 }).prop("giant_floppy", 5, 5, { s: 1.3, yaw: -20 }).bytes(16, { ring: 6 }).bytes(8, { ring: 3 }).item("heartMax", 0, -3, 1); return b.done();
}
