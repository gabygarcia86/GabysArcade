/* World 4, The Processor Kingdom: steel, steam and clockwork. Timing is everything. */
import { Builder } from "./builder.js";
const make = (o) => new Builder({ area: "w4", music: "world4", ...o });
// A beam that turns a quarter every beat. The cursor goes on from where it points next
const clock = (b, gap, up, len, w, dir, o = {}) => { const P = b.p(gap, up, w, len, { ...o, m: { k: "beat", beat: o.beat || 2.4, turn: Math.PI / 2, phase: o.phase || 0 } }); const yaw = b.yaw + (dir === "l" ? 1 : dir === "r" ? -1 : 0) * Math.PI / 2; b.x = P.x + Math.sin(yaw) * len / 2; b.z = P.z + Math.cos(yaw) * len / 2; b.yaw = yaw; b.last = P; return P; };
const gearDisc = (b, gap, up, d, speed) => b.p(gap, up, d, d, { round: 1, m: { k: "spin", speed } });

export function coreControl() {
  const b = make({ id: "4-1", n: 16, name: "Core Control", par: 200, intro: "Eight cores, eight opinions." });
  let P = b.p(0, 0, 12, 12); P.corners("piston").bytes(4).hint("The processor thinks four billion times a second. Mostly about lunch.", 3, 0, 200);
  P = b.p(2.6, 0.8, 8, 9); P.foe("bug_armored", 0, 1).edges("pipe_stack", 1); P = b.p(3, 0.8, 5, 12, { h: 1.4 }); P.crusher(0, -2.5, { period: 2.8 }).crusher(0, 2.5, { period: 2.8, phase: 0.5 }).bytes(6, { u: 1.8 });
  const core = b.p(2.6, 0.6, 20, 20); core.prop("furnace", 0, 0, { s: 1.4 }).checkpoint(0, -8).foe("security_bot", 5, 0).foe("security_bot", -5, 0).corners("piston", { in: 2 }).bytes(12, { ring: 6 }).hint("Core 1 is left, core 2 is right. Start both and the bridge comes up.", 4, -8);
  b.branch(core, "l", (b) => { let S = b.p(2.6, 0, 5, 12, { flow: -3, h: 1 }); S.laser(-2.5, 0, 2.5, 0, { on: 1.1, off: 1.4 }).bytes(5); S = b.p(2.6, 1, 8, 8); S.switch("a", 0, 2).foe("virus_armored", 0, 0).prop("pipe_stack", -2.6, 2.8); S.go("r"); S = b.p(5, 1.6, 4, 4); S.disk(0, 0); });
  b.branch(core, "r", (b) => { let S = gearDisc(b, 2.6, 0.4, 6, 0.9); S = gearDisc(b, 2.2, 0.4, 6, -0.9); S = b.p(2.6, 0.6, 8, 8); S.switch("b", 0, 2).foe("bug_armored", 0, 0).crack(3.7, 0, 90); S.go("r"); S = b.p(0.4, 0, 6, 6); S.secret("The ninth core").disk(0, 0).prop("furnace", 0, 2, { s: 0.7, yaw: 180 }).bytes(5, { ring: 1.7 }).item("heart", 1.8, -1); });
  core.go("f"); P = b.p(1, 0, 4, 9, { sw: "a", tint: "light" }); P.bytes(4); P = b.p(1.4, 0.4, 4, 9, { sw: "b", tint: "light" }); P.bytes(4);
  P = b.p(1.4, 0.4, 9, 9); P.checkpoint(0, -3).foe("security_bot", 0, 1).fan(0, 2.6, 8); b.branch(P, "r", (b) => { const S = b.p(6.6, 0.4, 5, 5); S.disk(0, 0).crate(1.5, 1.5, 2); });
  P = b.p(1.6, 7, 8, 8); P.foe("bug_giant", 0, 0).edges("piston", 1); P.go("l"); P = clock(b, 1.2, 0, 9, 3, "f"); P = b.p(1.2, 0.6, 7, 7); P.foe("security_bot", 0, 0).bytes(5, { ring: 2 });
  P = b.p(3, 0, 3, 14, { h: 1 }); P.laser(-1.5, -4, 1.5, -4, { on: 1.1, off: 1.2 }).laser(-1.5, 0, 1.5, 0, { on: 1.1, off: 1.2, phase: 0.33 }).laser(-1.5, 4, 1.5, 4, { on: 1.1, off: 1.2, phase: 0.66 }).bytes(6);
  b.branch(P, "l", (b) => { const S = b.p(5.4, 1.4, 4, 4); S.disk(0, 0); });
  P = b.p(2.6, 0.8, 7, 7); P.checkpoint(-2, -2).foe("virus_armored", 1, 1); b.branch(P, "r", (b) => { b.mover(1.8, 0, 3.4, 3.4, [0, 4.6, 0], 4.4); const S = b.p(1.8, 0, 4, 4); S.disk(0, 0); });
  P = b.p(3, 0.8, 14, 14); P.goal(0, 4).corners("clock_tower", { s: 0.6, in: 1.6 }).edges("piston", 2, { in: 2.8 }).foe("bug_armored", 2, -2).foe("bug_armored", -2, -2).bytes(8, { ring: 3.4 });
  return b.done();
}
export function coolingCrisis() {
  const b = make({ id: "4-2", n: 17, name: "Cooling Crisis", par: 200, intro: "Too hot. Too cold. Never just right.", mood: "cold" });
  const ice = (g, u, w, l, o = {}) => b.p(g, u, w, l, { slip: 1, look: { k: "ice" }, ...o });
  let P = b.p(0, 0, 10, 10); P.edges("cooler_tower", 2, { s: 0.7 }).hint("Coolant makes floors slippery, heaters make them hot. Your insurance covers neither.", 2.6, -1, 200).bytes(3);
  P = ice(2.6, 0, 8, 12); P.foe("bug_armored", 0, 2).bytes(5); P = ice(3, 0.6, 5, 10); P.spikes(-1.6, 0, 1.6, 3).spikes(1.6, 3.6, 1.6, 2).bytes(4, { u: 0.4 });
  P = b.p(2.6, 0.6, 9, 9); P.checkpoint(0, -3).zap(0, 1, 9, 4, { on: 1.6, off: 1.8, heat: 1 }).foe("security_bot", 0, 3).corners("pipe_stack", { only: ["-11", "11"], in: 1.2 });
  b.branch(P, "r", (b) => { let S = ice(3, 0, 4, 12, { h: 1 }); S.roller(0, 5, 0, -10, { period: 3.6 }).bytes(4, { u: 1.4 }); S = b.p(3, 0.8, 5, 5); S.disk(0, 0).item("energy", 1.4, 1.4); });
  P.go("l"); P = ice(2.6, 0, 5, 14); P.zap(0, -3, 5, 2.6, { on: 1.3, off: 1.6, heat: 1 }).zap(0, 3, 5, 2.6, { on: 1.3, off: 1.6, phase: 0.5, heat: 1 }).bytes(6);
  P = b.p(2.6, 0.6, 8, 8); P.fan(0, 0, 8).checkpoint(-2.6, -2.6).edges("cooler_tower", 1, { s: 0.6 }); b.branch(P, "l", (b) => { const S = b.p(3, -1.6, 5, 5); S.disk(0, 0).crate(1.4, 1.2, 1, { gives: "heart" }).crate(-1.4, 1.2, 2); });
  P = ice(1.4, 7, 7, 7); P.foe("virus_armored", 0, 0); P = b.p(2.8, 0, 3.4, 3.4, { slip: 1, look: { k: "ice" } }); P = b.p(2.8, 0.4, 3.4, 3.4, { slip: 1, look: { k: "ice" } }); P.byte(0, 0); P = b.mover(2, 0, 3.6, 3.6, [8, 0, 0], 5, { slip: 1 }); P.byte(0, 0);
  P = b.p(2, 0, 10, 10); P.checkpoint(0, -3.4).sweeper(0, 1, { len: 4.4, speed: 1.4, arms: 2 }).foe("security_bot", 3.4, 3.4).foe("bug_armored", -3, 3).bytes(7, { ring: 3, v: 1 }).crack(-4.7, 0, 90);
  b.branch(P, "l", (b) => { const S = b.p(0.4, 0, 6, 6); S.secret("The ice box").disk(0, 0).warp("s4", 1.8, 1.4).bytes(5, { ring: 1.7 }); });
  P.go("r"); P = ice(2.6, 0.6, 4, 16, { flow: -2.4, h: 1 }); P.bytes(6).crate(0, 2, 2); P = b.p(2.6, 0.8, 7, 7); P.spring(0, 1, 18).foe("bug_flyer", 1, 0);
  b.branch(P, "r", (b) => { b.crumble(2.6, 0.8, 3, 3, { slip: 1 }); b.crumble(2.6, 0.8, 3, 3, { slip: 1 }); const S = b.p(2.6, 0.8, 4, 4); S.disk(0, 0); });
  P = b.p(2, 5, 9, 9); P.checkpoint(0, -3).zap(-2.2, 1, 4.4, 5, { on: 1.5, off: 1.5, heat: 1 }).zap(2.2, 1, 4.4, 5, { on: 1.5, off: 1.5, phase: 0.5, heat: 1 }).foe("virus_armored", 0, 3).bytes(4);
  P = ice(3, 0.8, 5, 5, { round: 1 }); P = ice(3, 0.8, 5, 5, { round: 1 }); P.foe("bug_flyer", 0, 0); b.branch(P, "l", (b) => { const S = b.p(4.2, 1.3, 4, 4); S.disk(0, 0); });
  P = b.p(3, 0.8, 13, 13); P.goal(0, 4).edges("cooler_tower", 3, { s: 0.8, in: 1.2 }).foe("security_bot", 2, -1).foe("security_bot", -2, -1).bytes(8, { ring: 3.2 });
  return b.done();
}
export function clockworkCircuit() {
  const b = make({ id: "4-3", n: 18, name: "Clockwork Circuit", par: 180, intro: "Right on time. For once.", clock: 1 });
  let P = b.p(0, 0, 10, 10); P.corners("clock_tower", { s: 0.5, in: 1.4 }).bytes(3).hint("Everything here moves on the beat. Listen for the tick, then go.", 2.6, 0, 200);
  P = clock(b, 1.2, 0, 9, 3.2, "f"); P = b.p(1.2, 0.4, 6, 6); P.foe("bug_armored", 0, 0); P = clock(b, 1.2, 0.4, 9, 3.2, "l"); P = b.p(1.2, 0.4, 7, 7); P.bytes(5, { ring: 2 }).checkpoint(0, 0);
  P = gearDisc(b, 2.6, 0, 7, 1); P.bytes(4, { ring: 2 }); P = gearDisc(b, 2.6, 0.8, 6, -1.2); P = gearDisc(b, 2.6, 0.8, 7, 1); P = b.p(2.6, 0.6, 10, 10); P.checkpoint(-3.4, -3.4).crusher(-2, 1, { period: 2.4 }).crusher(2, 1, { period: 2.4, phase: 0.5 }).foe("security_bot", 0, 3.6).edges("piston", 1);
  b.branch(P, "l", (b) => { b.wheel(1.8, 0, 3.4, 4, -0.6); const S = b.p(1.8, 0, 5, 5); S.disk(0, 0).item("energy", 1.4, 1); });
  P.go("r"); P = b.wheel(1.8, 0, 5, 6, 0.55); b.move(0, 3.2); P = b.p(1.6, 0, 7, 7); P.foe("virus_armored", 0, 0).bytes(5, { ring: 2 });
  b.branch(P, "r", (b) => { const S = b.p(5, 2, 4, 4); S.disk(0, 0); });
  P = b.p(2.6, 0, 9, 9); P.checkpoint(0, -3).switch("a", 2.6, 1, 14).prop("clock_tower", -2.8, 2.4, { s: 0.6 }).hint("The big clock gives you fourteen seconds.", -2.6, -2);
  P = b.p(1.6, 0.8, 3, 5, { sw: "a", tint: "light" }); P.bytes(2); P = b.p(2.6, 0.8, 3, 5, { sw: "a", tint: "light" }); P.bytes(2); P = b.p(2.6, 0.8, 3, 5, { sw: "a", tint: "light" }); P.bytes(2); P = b.p(2.6, 0.8, 3, 5, { sw: "a", tint: "light" }); P.bytes(2);
  P = b.p(2, 0.6, 8, 8); P.checkpoint(0, -2).foe("bug_giant", 0, 1); b.branch(P, "l", (b) => { let S = clock(b, 1.2, 0, 8, 3, "f"); S = b.p(1.2, 0, 6, 6); S.secret("Behind the clock face").disk(0, 0).prop("clock_tower", 0, 1.8, { s: 0.4 }).item("shield", 1.8, 0).bytes(5, { ring: 1.8 }); });
  P.go("r"); P = b.p(3, 0, 5, 16, { h: 1.2 }); P.crusher(0, -5, { period: 2.4 }).crusher(0, -1.6, { period: 2.4, phase: 0.33 }).crusher(0, 1.8, { period: 2.4, phase: 0.66 }).crusher(0, 5.2, { period: 2.4 }).bytes(7, { u: 1.8 });
  P = b.p(2.6, 0.8, 7, 7); P.foe("security_bot", 0, 1).checkpoint(-2, -2).spring(1.6, 1.6, 18); P = b.p(2, 5, 6, 6); P.bytes(4, { ring: 1.7 }); b.branch(P, "r", (b) => { b.blink(2.4, 0, 3.4, 3.4, 1.8, 1.2); const S = b.p(2.4, 0.4, 4, 4); S.disk(0, 0); });
  P = clock(b, 1.2, 0, 9, 3, "r", { beat: 2 }); P = b.p(1.2, 0.4, 5, 5); P.byte(0, 0); P = clock(b, 1.2, 0.4, 9, 3, "f", { beat: 2 }); P = b.p(1.2, 0.4, 6, 6); P.foe("bug_flyer", 0, 0);
  b.branch(P, "l", (b) => { const S = b.p(5.2, 1.6, 4, 4); S.disk(0, 0); });
  P = gearDisc(b, 2.6, 0.4, 8, 1.4); P = b.p(2.6, 0.4, 13, 13); P.goal(0, 4).corners("clock_tower", { s: 0.7, in: 1.8 }).foe("bug_armored", 2, 0).foe("security_bot", -2, 0).bytes(8, { ring: 3.2 });
  return b.done();
}
export function threadedLabyrinth() {
  const b = make({ id: "4-4", n: 19, name: "Threaded Labyrinth", par: 240, intro: "Four threads. One of them is even useful.", walls: 1 });
  let P = b.p(0, 0, 9, 9); P.hint("Threads run side by side. The switches are on different ones, so expect some hopping.", 2.4, 0, 200).edges("pipe_stack", 1);
  const map = [
    "#########G#########",
    "#b....#..c..#....d#",
    "#.###.#.#.#.#.###.#",
    "#.#d#...#.#...#x#.#",
    "#.#.#####.#####.#.#",
    "#.#...e...f...e.#.#",
    "#.#####.#.#.#####.#",
    "#..d..#.#.#.#.....#",
    "#####.#.#.#.#.#####",
    "#y..#...#.#...#..b#",
    "#.#.#####.#####.#.#",
    "#.#f..........e.#.#",
    "#.###.###.###.###.#",
    "#.....#..c..#.....#",
    "#########S#########"];
  const cell = 3.2, W = map[0].length, H = map.length, M = b.p(1.4, 0, W * cell, H * cell, { h: 2 }), at = (c, r) => [(c - (W - 1) / 2) * cell, ((H - 1) / 2 - r) * cell];
  for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) {
    if (map[r][c] !== "#") continue; let n = 1; if (map[r][c - 1] !== "#" || c === 0) { while (map[r][c + n] === "#") n++; if (n > 1) { const [u, v] = at(c + (n - 1) / 2, r); M.wall(u, v, n * cell - cell + 0.9, 0.9, 2.8 + ((r * 5 + c) % 3) * 0.3); } }
    if (r === 0 || map[r - 1][c] !== "#") { let m = 1; while (map[r + m]?.[c] === "#") m++; if (m > 1) { const [u, v] = at(c, r + (m - 1) / 2); M.wall(u, v, 0.9, m * cell - cell + 0.9, 3); } else if (n === 1 && map[r][c - 1] !== "#" && map[r][c + 1] !== "#") { const [u, v] = at(c, r); M.wall(u, v, 1.4, 1.4, 3.4); } }
  }
  for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) { const [u, v] = at(c, r); switch (map[r][c]) { case "d": M.disk(u, v); break; case "b": M.bytes(6, { ring: 0.9, u, v }); break; case "e": M.foe("security_bot", u, v, { range: 1 }); break; case "f": M.foe("bug_armored", u, v, { range: 1 }); break; case "c": M.checkpoint(u, v); break; case "x": M.switch("x", u, v); break; case "y": M.switch("y", u, v); break; case "G": M.gate("x", u, v - 0.4, 3.2).gate("y", u, v + 0.4, 3.2); break; default: if (map[r][c] === "." && (r * 5 + c * 3) % 6 === 0) M.byte(u, v); } }
  M.laser(...at(1, 7).map((v, i) => v + (i ? 0 : -1.2)), at(1, 7)[0] + 1.2, at(1, 7)[1], { on: 1.2, off: 1.6 }).laser(at(17, 7)[0] - 1.2, at(17, 7)[1], at(17, 7)[0] + 1.2, at(17, 7)[1], { on: 1.2, off: 1.6, phase: 0.5 });
  P = M.f.p(1.6, 0, 8, 8); P.checkpoint(0, -2).foe("virus_armored", 0, 1.4);
  // The four threads: roads side by side, each in its own direction
  const mid = b.x, midz = b.z; P = b.p(2.6, 0, 16, 5); P.bytes(4, { x: 1 });
  P = b.p(1.6, 0, 4, 20, { flow: -3.5, h: 1 }); P.bytes(7).laser(-2, 0, 2, 0, { on: 1.1, off: 1.4 }); const A = P;
  b.branch(A, "r", (b) => { b.move(0, 0, 0); const S = b.p(1.4, 1.2, 14, 3.4, { flow: 0, h: 1 }); S.roller(-6, 0, 12, 0, { period: 3 }).bytes(4, { x: 1 }); S.go("f"); const T = b.p(3, 1.4, 5, 5); T.disk(0, 0).item("heart", 1.4, 1.4); });
  b.branch(A, "l", (b) => { const S = b.p(1.4, 1.4, 14, 3.4, { h: 1 }); S.crusher(-3, 0, { period: 2.8 }).crusher(3, 0, { period: 2.8, phase: 0.5 }); S.crack(0, 1.5); S.go("f"); const T = b.p(0.3, 0, 6, 5); T.secret("The idle thread").disk(0, 0.6).bytes(5, { ring: 1.5 }).item("energy", 1.8, 0); });
  A.go("f"); P = b.p(2.6, 0.8, 9, 9); P.checkpoint(0, -3).foe("bug_giant", 0, 1).foe("bug_flyer", 3, 3).fan(-2.6, 2.6, 8);
  P = b.p(1.6, 6.8, 7, 7); P.foe("security_bot", 0, 0).bytes(5, { ring: 2 }); P = clock(b, 1.2, 0, 9, 3, "f", { beat: 2.2 }); P = b.p(1.2, 0.6, 13, 13); P.goal(0, 4).corners("piston", { in: 1.6 }).foe("virus_armored", 2, -2).foe("virus_armored", -2, -2).bytes(8, { ring: 3.2 });
  return b.done();
}
export function overclockedFortress() {
  const b = make({ id: "4-5", n: 20, name: "The Overclocked Fortress", par: 260, intro: "Warranty void past this point.", mood: "corrupt" });
  let P = b.p(0, 0, 12, 12); P.corners("furnace", { in: 1.6 }).bytes(4).hint("H.I.V. is up there: the Hacker-Invaded Virus. The name was its own idea.", 3, -1, 200);
  P = b.p(3, 0.8, 7, 14); P.crusher(-1.8, -3.5, { period: 2.6 }).crusher(1.8, -3.5, { period: 2.6, phase: 0.5 }).crusher(-1.8, 1, { period: 2.6, phase: 0.5 }).crusher(1.8, 1, { period: 2.6 }).bytes(6).foe("security_bot", 0, 5);
  const yard = b.p(2.6, 0.8, 20, 20); yard.checkpoint(0, -8).foe("bug_giant", 0, 3).foe("virus_armored", 5, 0).foe("virus_armored", -5, 0).corners("clock_tower", { s: 0.7, in: 2 }).prop("furnace", 0, 7, { s: 1.3, yaw: 180 }).bytes(12, { ring: 6 });
  b.branch(yard, "l", (b) => { let S = b.p(2.6, 0.8, 4, 10, { slip: 1, h: 1, look: { k: "ice" } }); S.zap(0, 0, 4, 3, { on: 1.3, off: 1.5, heat: 1 }).bytes(4); S = gearDisc(b, 2.6, 0.4, 6, 1.2); S = b.p(2.6, 0.4, 7, 7); S.switch("a", 0, 1.6).foe("security_bot", 0, 0); S = b.p(5, 2, 4, 4); S.disk(0, 0); });
  b.branch(yard, "r", (b) => { let S = clock(b, 1.2, 0, 9, 3, "f"); S = b.p(1.2, 0.6, 7, 7); S.switch("b", 0, 1.6).foe("bug_armored", 0, 0).crack(3.3, 0, 90); S.go("r"); S = b.p(0.4, 0, 6, 6); S.secret("The armory").disk(0, 0).item("shield", 1.6, 1.6).item("energy", -1.6, 1.6).bytes(5, { ring: 1.6 }); });
  yard.go("f"); P = b.p(1, 0.4, 5, 7, { sw: "a", tint: "light" }); P.bytes(3); P = b.p(1, 0.6, 5, 7, { sw: "b", tint: "light" }); P.bytes(3);
  P = b.p(1, 0.6, 9, 9); P.checkpoint(0, -3).fan(0, 1.4, 9).foe("bug_flyer", 3, 3).foe("bug_flyer", -3, 3);
  P = b.p(1.6, 7.8, 8, 8); P.laser(-4, 0, 4, 0, { on: 1.1, off: 1.3, ys: [0.5] }).foe("security_bot", 0, 2.4); b.branch(P, "r", (b) => { const S = b.p(6.4, 0.8, 4, 4); S.disk(0, 0); });
  P.go("l"); P = b.wheel(1.8, 0, 4.4, 5, 0.6); b.move(0, 3); P = b.p(1.6, 0, 7, 7); P.foe("virus_armored", 0, 0).bytes(5, { ring: 2 });
  P = b.p(3, 0, 4, 16, { flow: -3, h: 1 }); P.roller(1, 7, 0, -14, { period: 3.6 }).roller(-1, 7, 0, -14, { period: 3.6, phase: 0.5 }).bytes(6); b.branch(P, "l", (b) => { b.crumble(2.6, 1, 3); const S = b.p(2.6, 1, 4, 4); S.disk(0, 0).item("heart", 0, 1.2); });
  P = b.p(2.6, 0.8, 9, 9); P.checkpoint(-3, -3).sweeper(0, 0, { len: 4, speed: 1.6, arms: 2 }).foe("bug_armored", 3, 3).foe("bug_armored", -3, 3); P.go("r");
  P = b.blink(2.4, 0.8, 3.6, 3.6, 1.8, 1.2); P = b.blink(2.4, 0.8, 3.6, 3.6, 1.8, 1.2, 0.5); P.byte(0, 0); P = b.mover(2, 0, 3.6, 3.6, [0, 5.5, 0], 4.4); P = b.p(2, 0, 8, 8); P.foe("security_bot", 1, 1).checkpoint(-2, -2); b.branch(P, "l", (b) => { const S = b.p(5.2, 1.6, 4, 4); S.disk(0, 0); });
  P = clock(b, 1.2, 0, 9, 3, "f", { beat: 2 }); P = b.p(1.2, 0.8, 15, 15); P.goal(0, 4.4).corners("clock_tower", { s: 0.8, in: 2 }).edges("furnace", 1).foe("bug_giant", 0, -2).bytes(10, { ring: 4 });
  return b.done();
}
