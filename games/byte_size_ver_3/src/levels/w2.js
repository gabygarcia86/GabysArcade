/* World 2, The Memory Matrix: neon memory at midnight. Platforms that forget they exist. */
import { Builder } from "./builder.js";
const make = (o) => new Builder({ area: "w2", music: "world2", ...o });

export function memoryLane() {
  const b = make({ id: "2-1", n: 6, name: "Memory Lane", par: 170, intro: "Ah, the good old days. All 640 KB of them." });
  let P = b.p(0, 0, 9, 16); P.edges("ram_rgb", 3, { s: 0.6 }).bytes(5).hint("Welcome to the RAM! It forgets everything when the power goes out. Don't take it personally.", 2, -4, 200);
  P = b.p(2.8, 0, 8, 10); P.foe("mail_flyer", 0, 2).edges("memory_bush", 3).prop("memory_arch", 0, 0);
  P = b.p(2.8, 0.8, 8, 14); P.foe("mail_spam", 0, 3).edges("ram_stick", 2, { s: 0.6 }).prop("memory_arch", 0, -4).prop("memory_arch", 0, 4).bytes(6);
  b.branch(P, "r", (b) => { let S = b.p(3, 1.6, 4, 4); S = b.p(3, 1.6, 4, 4); S = b.p(3, 1.6, 4, 4); S.disk(0, 0).prop("memory_bush", 1.2, 1.2); });
  P.go("l"); P = b.p(3, 0, 6, 6); P.bytes(5, { ring: 1.8 }).checkpoint(0, 0);
  P = b.blink(2.4, 0.4, 4, 4, 2.6, 1.2); P = b.blink(2.4, 0.4, 4, 4, 2.6, 1.2, 0.33); P.byte(0, 0); P = b.blink(2.4, 0.4, 4, 4, 2.6, 1.2, 0.66);
  P = b.p(2.4, 0.4, 10, 10); P.foe("bug_flyer", 2, 2).foe("mail_flyer", -2, 0).corners("memory_tower", { s: 0.6, in: 1.2 }).hint("Platforms that flicker are about to be forgotten.", -3, -1);
  b.branch(P, "l", (b) => { const S = b.p(6.4, 0, 5, 5); S.disk(0, 0).crate(-1.6, 0, 2).crate(1.6, 0, 1, { gives: "energy" }); });
  P.go("r"); P = b.p(3, 1, 5, 12, { flow: 3, h: 1 }); P.bytes(6); P = b.p(4.4, 0, 5, 12, { flow: 3, h: 1 }); P.foe("mail_spam", 0, 2);
  P = b.p(3, 1, 11, 11); P.checkpoint(0, -3).foe("popup", 0, 2).foe("mail_flyer", 3, 0).edges("memory_bush", 3).prop("data_cube", -3, 3, { up: 2 }).prop("data_cube", 3, 3, { up: 3 });
  b.branch(P, "r", (b) => { b.p(2.6, -1.8, 3, 3); const S = b.p(3, -1.8, 5, 5); S.secret("The forgotten corner").disk(0, 0).item("heart", 1.4, 1).prop("memory_bush", -1.6, 1.6); });
  P = b.mover(2, 0, 4, 4, [0, 5.5, 0], 5); P.bytes(2, { x: 1 }); P = b.p(2, 0, 8, 8); P.foe("bug_flyer", 0, 0).prop("memory_arch", 0, 2.6);
  P = b.p(3, 0, 3, 16, { h: 1 }); P.laser(-1.5, -4, 1.5, -4, { on: 1.4, off: 1.4 }).laser(-1.5, 0, 1.5, 0, { on: 1.4, off: 1.4, phase: 0.5 }).laser(-1.5, 4, 1.5, 4, { on: 1.4, off: 1.4 }).bytes(7);
  b.branch(P, "l", (b) => { const S = b.p(5, 1.8, 4, 4); S.disk(0, 0); });
  P = b.p(3, 0.6, 8, 8); P.checkpoint(-2.4, -2.4).spring(0, 1.5, 19); b.branch(P, "r", (b) => { const S = b.p(3, 0, 4, 4); S.crate(0, 0, 3); });
  P = b.p(2, 5.6, 6, 6); P.foe("popup", 0, 0); P = b.blink(2.8, 0, 3.6, 3.6, 2.4, 1.2); P = b.blink(2.8, 0, 3.6, 3.6, 2.4, 1.2, 0.5);
  b.branch(P, "r", (b) => { const S = b.p(3.4, -1.4, 4, 4); S.disk(0, 0); });
  P = b.p(2.8, 0, 12, 14); P.goal(0, 4.4).edges("ram_rgb", 2, { s: 0.7 }).foe("mail_spam", 2, 0).foe("mail_flyer", -2, 0).bytes(6, { x: 1, v: -3 });
  return b.done();
}
export function ramRapids() {
  const b = make({ id: "2-2", n: 7, name: "RAM Rapids", par: 170, intro: "The data stream is running high today.", flowUnder: 2 });
  const river = (gap, up, w, l, f, o) => b.p(gap, up, w, l, { flow: f, h: 1, look: { k: "stream" }, ...o });
  let P = b.p(0, 0, 10, 10); P.edges("memory_bush", 3).hint("Streams carry you along. Swim with them for speed, or against them for exercise.", 2.6, 0, 200);
  P = river(1.6, 0, 6, 22, 4.5); P.bytes(9).crate(1.6, 3).crate(-1.6, -2).foe("mail_flyer", 0, 6);
  P = river(4, -1, 6, 18, 5); P.bytes(6, { u: -1.8 }).laser(-3, 3, 3, 3, { on: 1.4, off: 1.4 });
  b.branch(P, "r", (b) => { const S = b.p(3.4, 0.6, 4.5, 4.5); S.disk(0, 0).prop("memory_bush", 1.4, 1.4); });
  P = b.p(3, 0, 9, 9); P.checkpoint(0, -2.6).foe("mail_spam", 0, 2).foe("bug_flyer", 2, 0).corners("ram_stick", { s: 0.5, in: 1.4 });
  P.go("l"); P = river(1.6, 0, 5, 16, -4); P.bytes(6).foe("bug_flyer", 0, 3); P = b.p(2.6, 1, 5, 5); P = b.mover(1.8, 0, 3.6, 3.6, [8, 0, 0], 5); P.bytes(2, { x: 1 }); P = b.mover(1.8, 0, 3.6, 3.6, [8, 0, 0], 5, { phase: 0.5 });
  P = b.p(1.8, 0, 8, 8); P.checkpoint(-2.4, -2.4).foe("popup", 1, 1).crack(3.6, 0, 90);
  b.branch(P, "r", (b) => { const S = b.p(0.4, 0, 6, 6); S.secret("The backwater").disk(0, 0).warp("s2", 1.8, 0).bytes(5, { ring: 1.8 }); });
  b.branch(P, "l", (b) => { let S = river(2, -1, 4, 12, 4); S.bytes(5); S = b.p(3, 1.4, 5, 5); S.disk(0, 0).crate(1.5, 1.5, 2); });
  // Down the falls: three streams, one below the other
  P = river(2.4, 1, 5, 12, 4); P = river(3, -2.4, 5, 12, 5); P.roller(-1.6, 4, 3.2, 0, { period: 2.6 }).bytes(4); P = river(3.4, -2.4, 5, 12, 5.5); P.laser(-2.5, 0, 2.5, 0, { on: 1.2, off: 1.5 }).bytes(4);
  P = b.p(3.4, -1, 10, 10); P.checkpoint(0, -3).fan(0, 1, 9).foe("mail_flyer", 3, 2).foe("mail_flyer", -3, 2).edges("memory_bush", 3);
  b.branch(P, "r", (b) => { b.blink(2.6, 0.8, 3.4, 3.4, 2.4, 1.2); b.blink(2.6, 0.8, 3.4, 3.4, 2.4, 1.2, 0.5); const S = b.p(2.6, 0.8, 4, 4); S.disk(0, 0); });
  P = b.p(2, 7.6, 7, 7); P.foe("bug_flyer", 0, 0).bytes(5, { ring: 2 }); P.go("r");
  P = river(2, 0, 3.4, 20, 5.5); P.bytes(8).laser(-1.7, -3, 1.7, -3, { on: 1, off: 1.6 }).laser(-1.7, 3, 1.7, 3, { on: 1, off: 1.6, phase: 0.4 });
  P = b.crumble(3.4, 0.4, 3.6); P = b.crumble(3, 0.4, 3.6); P.byte(0, 0);
  b.branch(P, "l", (b) => { const S = b.p(4.4, 1.6, 4, 4); S.disk(0, 0); });
  P = b.p(3, 0.4, 12, 12); P.goal(0, 3.6).edges("ram_rgb", 2, { s: 0.7 }).foe("mail_spam", -2, 0).foe("popup", 2, 0).bytes(7, { ring: 3 });
  return b.done();
}
export function cacheCrash() {
  const b = make({ id: "2-3", n: 8, name: "Cache Crash", par: 180, intro: "Now you see it. Now you", arcs: false });
  const bl = (g, u, ph, o = {}) => b.blink(g, u, o.w || 3.8, o.l || 3.8, o.on || 2.2, o.off || 1.4, ph, o);
  let P = b.p(0, 0, 9, 10); P.edges("ram_stick", 2, { s: 0.55 }).hint("The cache clears itself every few seconds. Blue flicker: about to go. Outline: about to come back.", 2.4, 0, 200);
  P = bl(2, 0, 0); P.byte(0, 0); P = bl(2, 0, 0.3); P.byte(0, 0); P = bl(2, 0, 0.6); P.byte(0, 0); P = b.p(2, 0.4, 7, 7); P.foe("bug_flyer", 0, 0).bytes(5, { ring: 2 });
  P.go("r"); P = bl(2, 0.8, 0); P = bl(2, 0.8, 0.5); P = bl(2, 0.8, 0); P.byte(0, 0); P = bl(2, 0.8, 0.5); P = b.p(2, 0.8, 8, 8); P.checkpoint(0, -2).foe("popup", 0, 1.6).corners("data_cube", { up: 1.2, s: 0.7 });
  b.branch(P, "r", (b) => { b.blink(2.4, 0, 3, 3, 1.8, 1.2); b.blink(2.4, 0, 3, 3, 1.8, 1.2, 0.5); const S = b.p(2.4, 0, 5, 5); S.disk(0, 0).crate(1.5, 1.5, 1, { gives: "heart" }).crate(-1.5, 1.5, 2); });
  // A floor of tiles that comes and goes in a checkerboard
  P.go("l"); const y0 = b.y; P = null; { const keep = [b.x, b.z, b.yaw], last = b.last; let path = null; for (let r = 0; r < 5; r++) for (let c = -1; c <= 1; c++) { [b.x, b.z, b.yaw] = keep; b.last = path || last; b.y = y0; const T = b.p(1 + r * 3.6, 0, 3.4, 3.4, { side: c * 3.6, m: { k: "blink", on: 2.3, off: 1.7, phase: (r + c + 1) % 2 ? 0.5 : 0 } }); if (c) T.skip = true; else { path = T; T.byte(0, 0); } if (c && r === 2) T.byte(0, 0, 1.8); } [b.x, b.z, b.yaw] = keep; b.move(1 + 18); b.last = path; }
  P = b.p(1.4, 0, 9, 9); P.checkpoint(0, -2.6).foe("mail_spam", 2, 1).foe("mail_flyer", -2, 2).edges("memory_bush", 2);
  b.branch(P, "l", (b) => { b.crumble(2.6, 1, 3); b.crumble(2.6, 1, 3); const S = b.p(2.6, 1, 4, 4); S.disk(0, 0); });
  P = b.mover(1.8, 0, 3.6, 3.6, [0, 5, 0], 4.6); P = bl(2, 0, 0, { w: 3.4 }); P = bl(2, 0.6, 0.5, { w: 3.4 }); P = b.p(2, 0.6, 5, 5); P.bytes(4, { ring: 1.4 }).foe("bug_flyer", 0, 0);
  P.go("r"); P = b.p(2.4, 0, 3, 14, { h: 1 }); P.laser(-1.5, -3, 1.5, -3, { on: 1, off: 1.3 }).laser(-1.5, 2, 1.5, 2, { on: 1, off: 1.3, phase: 0.5 }).bytes(6);
  P = b.p(2.4, 0.4, 8, 8); P.checkpoint(-2.4, -2.4).switch("a", 0, 1.6, 12).foe("popup", 2, 0).hint("Twelve seconds before the cache is cleared. No pressure.", 2.6, -2.4);
  b.branch(P, "r", (b) => { const S = b.p(6.6, 1.2, 4, 4); S.secret("Uncached").disk(0, 0).item("energy", 0, 1.3); });
  P = b.p(1.8, 0.8, 3, 3, { sw: "a", tint: "light" }); for (let i = 0; i < 4; i++) { P = b.p(2.4, 0.8, 3, 3, { sw: "a", tint: "light", side: i % 2 ? 1.4 : -1.4 }); P.byte(0, 0); }
  P = b.p(2, 0.8, 8, 8); P.checkpoint(0, -2).foe("mail_flyer", 2, 2).foe("mail_flyer", -2, 2);
  P = bl(2.4, 0, 0, { on: 1.8, off: 1.2 }); P = bl(2.6, 0.8, 0.33, { on: 1.8, off: 1.2 }); P.byte(0, 0); P = bl(2.6, 0.8, 0.66, { on: 1.8, off: 1.2 });
  b.branch(P, "l", (b) => { const S = b.p(4, 1.4, 4, 4); S.disk(0, 0); });
  P = b.p(2.6, 0.4, 7, 7); P.spring(0, 1, 18); b.branch(P, "r", (b) => { const S = b.p(4.6, -2, 4, 4); S.disk(0, 0).item("heart", 0, 1.2); });
  P = b.p(2, 5, 12, 12); P.goal(0, 3.4).corners("memory_tower", { s: 0.8, in: 1.4 }).foe("mail_spam", 2, -1).foe("popup", -2, -1).bytes(8, { ring: 3 });
  return b.done();
}
export function memoryMaze() {
  const b = make({ id: "2-4", n: 9, name: "Memory Maze", par: 230, intro: "You've been here before. Or have you?", walls: 1 });
  let P = b.p(0, 0, 8, 9); P.hint("A maze! Bytes mark the way out, dead ends hide treasure. Two switches open the gate at the far end.", 2, 0, 200).edges("memory_bush", 2);
  // One big floor with walls on a grid. # wall, letters are things. The top row is the far end
  const map = [
    "#########G#########",
    "#d..#......#.....d#",
    "#.#.#.####.#.###.##",
    "#.#...#..#...#....#",
    "#.#####.b#####.##.#",
    "#...f.#...c....#..#",
    "###.#.#######.##.##",
    "#x#.#.....e.#..#.y#",
    "#.#.#####.#.##.#.##",
    "#.f.....#.#..f.#..#",
    "#.#####.#.####.##.#",
    "#.b...#...#d.#....#",
    "#####.#####..####.#",
    "#d..e......f.....b#",
    "#########S#########"];
  const cell = 3.3, W = map[0].length, H = map.length, M = b.p(1.4, 0, W * cell, H * cell, { h: 2 }), at = (c, r) => [(c - (W - 1) / 2) * cell, ((H - 1) / 2 - r) * cell];
  for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) { // merge walls into long runs
    if (map[r][c] !== "#") continue; let n = 1; if (map[r][c - 1] !== "#" || c === 0) { while (map[r][c + n] === "#") n++; if (n > 1) { const [u, v] = at(c + (n - 1) / 2, r); M.wall(u, v, n * cell, 0.9, 2.9 + ((r * 7 + c * 3) % 3) * 0.25, { yaw: 0 }); } }
    if (r === 0 || map[r - 1][c] !== "#") { let m = 1; while (map[r + m]?.[c] === "#") m++; if (m > 1) { const [u, v] = at(c, r + (m - 1) / 2); M.wall(u, v, 0.9, m * cell, 3.05); } else if (n === 1 && map[r][c - 1] !== "#" && map[r][c + 1] !== "#") { const [u, v] = at(c, r); M.wall(u, v, 1.4, 1.4, 3.4); } }
  }
  for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) { const [u, v] = at(c, r); switch (map[r][c]) { case "d": M.disk(u, v); break; case "b": M.bytes(6, { ring: 0.9, u, v }); break; case "e": M.foe("mail_spam", u, v, { range: 1 }); break; case "f": M.foe("popup", u, v, { range: 1 }); break; case "c": M.checkpoint(u, v); break; case "x": M.switch("x", u, v); break; case "y": M.switch("y", u, v); break; case "G": M.gate("x", u, v - 0.4, 3.2).gate("y", u, v + 0.4, 3.2); break; default: if (map[r][c] === "." && (r * 5 + c * 3) % 7 === 0) M.byte(u, v); } }
  M.checkpoint(0, -H * cell / 2 + 4.8); M.walk = true;
  b.branch(P, "l", (b) => { const S = b.p(3, 2.4, 4, 4); S.disk(0, 0).hint("From up here the maze looks small. It isn't.", 1.2, 1.2); });
  P = M.f.p(1.6, 0, 8, 8); P.checkpoint(0, -2).foe("bug_flyer", 2, 1).foe("bug_flyer", -2, 1);
  P = b.blink(2.4, 0.8, 4, 4, 2.4, 1.2); P = b.blink(2.4, 0.8, 4, 4, 2.4, 1.2, 0.5); P = b.mover(2, 0, 3.6, 3.6, [0, 4.6, 0], 4.6); P = b.p(2, 0, 7, 7); P.bytes(6, { ring: 2 }).foe("popup", 0, 0);
  b.branch(P, "r", (b) => { const S = b.p(5, 1, 5, 5); S.secret("A view over the maze").item("heart", 0, 0).bytes(5, { ring: 1.6 }); });
  P = b.p(3, 0, 12, 12); P.goal(0, 3.4).corners("ram_rgb", { s: 0.6, in: 1.6 }).bytes(6, { x: 1, v: -2 });
  return b.done();
}
export function lostVault() {
  const b = make({ id: "2-5", n: 10, name: "The Lost Data Vault", par: 220, intro: "Every file anyone ever lost. Including your homework.", mood: "corrupt" });
  let P = b.p(0, 0, 10, 10); P.edges("folder", 3, { s: 0.7 }).hint("Shoot the round switches, too. It's quicker than walking.", 2.6, -1, 200);
  P = b.p(3, 0.8, 7, 8); P.foe("mail_spam", 0, 1).foe("mail_flyer", 2, 0).bytes(4);
  const hall = b.p(2.6, 0.8, 18, 18); hall.prop("memory_tower", 0, 2, { s: 0.9 }).checkpoint(0, -6.6).foe("popup", 5, 3).foe("popup", -5, 3).corners("ram_rgb", { s: 0.6, in: 2 }).bytes(10, { ring: 5 });
  b.branch(hall, "l", (b) => { let S = b.p(2.6, 0.8, 4, 10, { h: 1 }); S.zap(0, -2, 4, 2.4).zap(0, 2, 4, 2.4, { phase: 0.5 }).bytes(4); S = b.p(3, 0.8, 7, 7); S.switch("a", 0, 1.6).foe("bug_flyer", 0, 0); S = b.p(5, 2, 4, 4); S.disk(0, 0); });
  b.branch(hall, "r", (b) => { let S = b.mover(1.8, 0, 3.6, 3.6, [8, 1.5, 0], 5); S = b.p(1.8, 0, 7, 7); S.switch("b", 0, 1.6).foe("mail_spam", 1, -1).crack(3.3, 0, 90); S.go("r"); S = b.p(0.5, 0, 6, 6); S.secret("Homework folder").disk(0, 0).prop("folder", -1.8, 1.8, { s: 0.7 }).prop("folder", 1.8, 1.8, { s: 0.7 }).bytes(5, { ring: 1.8 }); });
  P = hall.f.p(1.6, 0, 7, 7); P.wall(-2.5, 0, 1.8, 1, 3.4).wall(2.5, 0, 1.8, 1, 3.4).gate("a", 0, -0.5, 3.2).gate("b", 0, 0.5, 3.2);
  P = b.p(2.6, 0, 5, 14, { h: 1.2 }); P.crusher(0, -3.5, { period: 3 }).crusher(0, 0.5, { period: 3, phase: 0.33 }).crusher(0, 4.5, { period: 3, phase: 0.66 }).bytes(6, { u: 1.8 });
  P = b.p(2.6, 1, 9, 9); P.checkpoint(-3, -3).foe("popup", 0, 2).foe("mail_flyer", 2, 0).foe("mail_flyer", -2, 0); P.go("l");
  P = b.blink(2.4, 0.6, 3.6, 3.6, 2, 1.2); P = b.spin(2.6, 0.4, 7, 2.8, 0.7); P.bytes(3); P = b.blink(2.6, 0.4, 3.6, 3.6, 2, 1.2, 0.5); P = b.p(2.4, 0.6, 7, 7); P.foe("mail_spam", 0, 0);
  b.branch(P, "r", (b) => { const S = b.p(6.6, 0, 4, 4); S.disk(0, 0).item("heart", 1.2, 1.2); });
  P = b.p(3, 0, 6, 16, { flow: -3.6, h: 1, look: { k: "stream" } }); P.roller(1.6, 7, 0, -14, { period: 4 }).roller(-1.6, 7, 0, -14, { period: 4, phase: 0.5 }).bytes(6);
  P = b.p(2.6, 1.2, 9, 9); P.checkpoint(0, -2.6).fan(0, 1.6, 9).edges("folder", 2, { s: 0.6 });
  b.branch(P, "l", (b) => { b.crumble(2.6, 1.2, 3); b.crumble(2.6, 1.2, 3); const S = b.p(2.6, 1.2, 4, 4); S.disk(0, 0); });
  P = b.p(1.6, 7.6, 8, 8); P.laser(-4, 0, 4, 0, { ys: [0.5], on: 1.2, off: 1.4 }).foe("popup", 0, 2).bytes(4, { x: 1, v: -2 });
  b.branch(P, "r", (b) => { const S = b.p(4, 2.6, 4, 4); S.disk(0, 0); });
  P = b.p(3, 0.8, 14, 14); P.goal(0, 4).edges("folder", 4).sweeper(0, -1.6, { len: 4.8, speed: 1.3, arms: 2 }).bytes(8, { ring: 3.6, v: -1.6 });
  return b.done();
}
