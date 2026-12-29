/* World 1, The Motherboard: green boards, golden traces, capacitors as trees. Simple rules, wide platforms. */
import { Builder } from "./builder.js";
const make = (o) => new Builder({ area: "w1", music: "world1", ...o });

export function circuitCity() {
  const b = make({ id: "1-1", n: 1, name: "Circuit City", par: 150, intro: "Downtown on the motherboard. Mind the traffic." });
  let P = b.p(0, 0, 12, 14); P.hint("Hi, I'm Pip! WASD or the left stick to walk, Space to jump. Follow the Bytes: they always know the way.", 3, -3, 200).bytes(4, { v: 2 }).edges("led", 3).prop("chip", -4, 4);
  P = b.p(2, 0, 8, 9); P.foe("bug_crawler", 0, 1).corners("capacitor_gold").bytes(3, { x: 1, v: 3 });
  P = b.p(2.6, 1, 7, 7); P.prop("resistor", -2, 0).crate(2.2, 1).crate(2.2, 2.1, 2);
  P = b.p(3, 1, 6, 6); P.hint("Press jump again in the air for a double jump. Physics is off today.", -2, -1).bytes(4, { ring: 1.6 });
  b.branch(P, "r", (b) => { const S = b.p(3, 1.2, 4, 4); S.disk(0, 0).corners("led", { in: 0.5, s: 0.7 }); });
  P = b.p(5.5, 1.5, 9, 12); P.checkpoint(0, -4).foe("bug_crawler", -2, 1).foe("virus_basic", 2, 3).corners("capacitor").bytes(5);
  // City blocks: roofs at different heights around a crossing
  const cross = b.p(2.6, 0, 16, 16); cross.prop("socket", 0, 0, { s: 0.9 }).foe("bug_crawler", 4, 4).foe("bug_crawler", -4, -4).edges("led", 4).hint("Left mouse button, or the fire button, shoots. Viruses hate it.", 5, -6);
  b.branch(cross, "l", (b) => {
    let S = b.p(2, 1.4, 6, 6); S.crate(0, 0, 2, { gives: "heart" }); S = b.p(2, 1.5, 5, 5); S = b.p(1.6, 1.5, 6, 6); S.disk(0, 1).prop("heatsink", 0, -0.2, { ghost: 1, s: 0.4, yaw: 90 }); S.bytes(6, { ring: 2.2 });
    S.go("l"); const T = b.p(4, 1, 5, 5); T.secret("The roof garden").prop("circuit_tree", 0, 0.5, { s: 0.8 }).item("shield", -1.4, -1.4).bytes(5, { ring: 1.9 });
  });
  b.branch(cross, "r", (b) => { let S = b.p(2.4, 0, 6, 8); S.foe("virus_basic", 0, 1).bytes(4); S = b.p(3, -1, 7, 7); S.disk(2, 2).crack(0, 2.6).prop("usb_port", -2, 2.2, { s: 0.7 }); });
  P = cross.f.p(3, 1.2, 6, 10); P.bytes(5).laser(-3, 1, 3, 1, { ys: [0.5], on: 1.6, off: 1.6 }).hint("Blinking red posts mean a laser is coming. Jump it, or wait.", -2, -4);
  P = b.p(2.6, 1.2, 5, 5); P.foe("bug_bomb", 0, 0);
  P = b.stairs(4, 1.4, 1.6, 4, 3, { bytes: 1 });
  P = b.p(2, 1, 10, 10); P.checkpoint(-3, -3).foe("virus_basic", 0, 2).prop("chip", 3, 3, { s: 0.9 }).prop("coil", -3, 3);
  b.branch(P, "l", (b) => { b.mover(2, 0, 3.5, 3.5, [7, 2, 0], 6); const S = b.p(2, 0, 6, 6); S.disk(0, 1).corners("capacitor_gold").foe("spark_imp", 0, 0); });
  P = b.mover(1.5, 0, 4, 4, [10, 0, 0], 6); P.bytes(3, { x: 1 });
  P = b.p(1.5, 0, 8, 8); P.foe("bug_crawler", -2, 0).foe("bug_crawler", 2, 1).spring(0, 2.5, 18).hint("Bouncy springs. Hold on to your headphones.", -3, -2.5);
  P = b.p(2, 5, 7, 7); P.bytes(6, { ring: 2 }).prop("circuit_tree", 2, 1, { s: 0.9 });
  P = b.p(4, 0, 4, 9, { h: 1 }); P.bytes(4).laser(-2, 0, 2, 0, { on: 1.4, off: 1.5, phase: 0.5 });
  b.branch(P, "r", (b) => { const S = b.p(6, -1.5, 5, 5); S.disk(0, 0).prop("led", 1.5, 1.5).prop("led", -1.5, 1.5); });
  P = b.p(3, 1, 12, 13); P.goal(0, 4).foe("virus_basic", 3, 0).foe("bug_crawler", -3, 0).corners("capacitor").edges("led", 2, { in: 2.4 }).bytes(6, { x: 1, v: -3 });
  return b.done();
}
export function capacitorCanyon() {
  const b = make({ id: "1-2", n: 2, name: "Capacitor Canyon", par: 170, intro: "Tall, round and slightly charged.", depth: 20 });
  let P = b.p(0, 0, 10, 12); P.edges("capacitor", 3).hint("Zapper pads hum before they spark. When the floor glows, move your feet.", 2, -2, 200).bytes(3);
  P = b.p(3, 0.8, 5, 5, { round: 1 }); P.bytes(4, { ring: 1.4 });
  P = b.p(3, 0.9, 5, 5, { round: 1 }); P.foe("spark_imp", 0, 0);
  P = b.p(3, 0.9, 5, 5, { round: 1 }).go("l"); P = b.p(2.6, 0, 7, 12); P.zap(0, -2, 7, 2.4).zap(0, 2.6, 7, 2.4, { phase: 0.5 }).bytes(5).edges("capacitor_gold", 3);
  b.branch(P, "l", (b) => { let S = b.p(3, 1.5, 3, 3, { round: 1 }); S = b.p(3, 1.5, 3, 3, { round: 1 }); S = b.p(3, 1.5, 4.5, 4.5, { round: 1 }); S.disk(0, 0).bytes(5, { ring: 1.7 }); });
  P = b.p(2.6, 1, 9, 9); P.checkpoint(0, -2.5).foe("virus_basic", 2, 2).foe("bug_crawler", -2, 1).corners("capacitor");
  // The climb: a spiral of capacitors around a giant one
  P.go("r"); b.scenery("capacitor", b.x + 7, b.y - 12, b.z - 7, 9);
  P = b.stairs(9, 1.5, 1.7, 4, 3.4, { turn: 0, round: 0, bytes: 1, h: 2 }); P.foe("bug_crawler", 0, 0);
  P.go("l"); P = b.p(2, 1, 8, 8); P.bytes(6, { ring: 2.4 }).prop("coil", 0, 0).checkpoint(-2.6, -2.6);
  b.branch(P, "r", (b) => { const S = b.p(5.5, -3, 5, 5); S.disk(0, 0).crate(-1.4, 1).crate(1.4, 1, 2, { gives: "heart" }); });
  P = b.spin(3.4, 0, 8, 3, 0.6); P.bytes(3);
  P = b.p(3, 0.6, 6, 6, { round: 1 }); P.foe("spark_imp", 0, 0);
  P = b.spin(3.4, 0, 8, 2.6, -0.75); P = b.p(3, 0.6, 9, 10); P.foe("bug_bomb", -2, 2).foe("bug_bomb", 2, 0).crack(0, 4.4).prop("capacitor", 3.4, 4).prop("capacitor", -3.4, 4);
  b.branch(P, "f", (b) => { const S = b.p(0, 0, 5, 6); S.secret("Behind the cracked wall").disk(0, 1).bytes(6, { ring: 1.8 }).warp("s1", 0, -0.6).corners("led", { in: 0.5 }); });
  P.go("l"); P = b.p(3, 0, 4, 12, { h: 1 }); P.roller(-1.2, 5, 0, -10, { period: 4 }).roller(1.2, -5, 0, 10, { period: 4 }).bytes(6);
  P = b.p(3, 1.3, 7, 7); P.checkpoint(0, -1.6).fan(0, 1.6, 8);
  P = b.p(1.5, 7, 6, 6); P.bytes(6, { ring: 1.8 }).foe("bug_crawler", 0, 0);
  b.branch(P, "l", (b) => { b.crumble(2.6, 0, 3); b.crumble(2, 0, 3); const S = b.p(2.6, 1, 4, 4); S.disk(0, 0); });
  P = b.p(3, -1.5, 5, 5, { round: 1 }); P = b.p(3.6, -1.5, 5, 5, { round: 1 }); P.foe("spark_imp", 0, 0);
  P = b.p(5.6, -1, 8, 9); P.zap(0, 0, 8, 3).foe("virus_basic", 2, 3).corners("capacitor_gold").bytes(4);
  b.branch(P, "r", (b) => { b.mover(1.5, 0, 3, 3, [0, 5, 0], 5); const S = b.p(1.5, 0, 5, 5); S.disk(0, 0).prop("circuit_tree", 0, 1.6, { s: 0.7 }); });
  P = b.p(3, 1, 12, 12); P.goal(0, 3.5).corners("capacitor", { s: 1.4, in: 1.6 }).bytes(8, { ring: 3.4 });
  return b.done();
}
export function dataBridges() {
  const b = make({ id: "1-3", n: 3, name: "The Data Bridges", par: 170, intro: "Data must cross. So must you.", flowUnder: 1 });
  let P = b.p(0, 0, 10, 10); P.edges("led", 3).bytes(3).hint("Step on a switch to build a bridge out of light. Some only last a few seconds.", 2.6, -1, 200);
  P = b.p(2.6, 0, 7, 7); P.switch("a", 0, 1.6).foe("bug_crawler", 1, -1);
  P = b.p(0.2, 0, 3, 16, { sw: "a", tint: "light" }); P.bytes(7);
  P = b.p(0.2, 0, 9, 9); P.checkpoint(-2.6, -2.6).foe("virus_basic", 0, 1).corners("capacitor_gold").prop("usb_port", 2.6, 2.6, { yaw: 180, s: 0.8 });
  b.branch(P, "r", (b) => { let S = b.p(2.6, -1.4, 3, 9, { h: 1 }); S.laser(-1.5, 0, 1.5, 0, { on: 1.2, off: 1.5 }); S = b.p(2.6, 0, 6, 6); S.disk(0, 0).crate(-2, 2, 2).crate(2, 2); });
  // The conveyor highway
  P.go("f"); P = b.p(2.6, 0, 6, 18, { flow: 3.4, h: 1 }); P.bytes(8).foe("bug_crawler", 0, 5);
  P = b.p(3, 0, 6, 18, { flow: -3, h: 1 }); P.bytes(5, { u: 1.8 }).laser(-3, 4, 3, 4, { on: 1.4, off: 1.8 }).crate(-1.6, 0, 2);
  P = b.p(2.6, 1, 8, 8); P.checkpoint(0, -2).foe("spark_imp", 0, 2).switch("b", 3, 0, 9).hint("This one is on a timer. Run!", -2.8, 0);
  b.branch(P, "l", (b) => { let S = b.p(4, 2.6, 4, 4); S = b.p(4.6, 1, 4, 4); S.disk(0, 0).bytes(5, { ring: 1.4 }); });
  P = b.p(1, 0.6, 3, 7, { sw: "b", tint: "light" }); P = b.p(3, 0.8, 3, 7, { sw: "b", tint: "light" }); P.bytes(4); P = b.p(3, 0.8, 3, 7, { sw: "b", tint: "light" }); P.bytes(4);
  P = b.p(2, 0.6, 9, 9); P.foe("bug_crawler", 2, 2).foe("bug_crawler", -2, 2).foe("bug_bomb", 0, 0).corners("led").checkpoint(0, -3);
  P.go("r"); P = b.mover(2, 0, 4, 4, [0, 0, 7], 5); P.bytes(3, { x: 1 }); P = b.p(2, 0.5, 5, 5); b.branch(P, "r", (b) => { const S = b.p(3.4, 1.6, 4, 4); S.disk(0, 0); }); P = b.mover(2, 0, 4, 4, [0, 0, -7], 5); P = b.p(2, 0.5, 7, 7); P.foe("virus_basic", 0, 0).bytes(5, { ring: 2 });
  b.branch(P, "r", (b) => { const S = b.p(7, 0, 4, 4); S.secret("The spare lane").disk(0, 0).item("heart", 1.2, 0).item("energy", -1.2, 0); });
  P.go("f"); P = b.p(3, 0, 5, 14, { h: 1 }); P.sweeper(0, 0, { len: 4.6, speed: 1.3 }).bytes(6, { u: 1.6 });
  P = b.p(2.6, 1.2, 8, 8); P.switch("c", -2.4, 2).gate("c", 0, 3.6, 3.2).wall(-2.8, 3.6, 2.4, 0.5, 3).wall(2.8, 3.6, 2.4, 0.5, 3).foe("spark_imp", 1, 0).foe("bug_crawler", -1, -1);
  b.branch(P, "l", (b) => { const S = b.p(5.8, 2, 4, 4); S.disk(0, 0); });
  P = b.p(1, 0, 12, 12); P.goal(0, 3).edges("capacitor", 3).bytes(8, { ring: 3.4 }).foe("virus_basic", 3, -2);
  return b.done();
}
export function chipsetCaverns() {
  const b = make({ id: "1-4", n: 4, name: "Chipset Caverns", par: 190, intro: "Under the board, where the old chips sleep.", dark: 0.45, walls: 1, depth: 18 });
  const cave = (P, h = 4.6, n = 4, door = 0) => { // door: the side (1 or -1) whose middle stays open
    for (const a of [-1, 1]) for (let i = 0; i < n; i++) { if (a === door && i === n >> 1) continue; const k = (i + 0.5) / n - 0.5; P.wall(a * (P.w / 2 + 0.7), k * P.l, 1.6, P.l / n, h + ((i * 7) % 3) * 0.8, { up: -2, tint: "rock", yaw: ((i * 37) % 9) - 4 }); } return P; };
  let P = b.p(0, 0, 9, 13); cave(P).hint("It's dark down here. Glowing things are usually good. Usually.", 2.4, -1, 210).prop("led", -3, 2).prop("led", 3, 4);
  P = b.p(2.6, -1, 8, 9); cave(P).foe("bug_crawler", 0, 2).foe("bug_crawler", 2, 0).prop("led", -3, 3);
  P = b.p(3, -1.4, 7, 9); cave(P).crusher(0, 0, { period: 3.2 }).bytes(4, { u: 2.4 }).hint("Those blocks have a temper. They shake before they drop.", -2.4, -3.4);
  P = b.p(2.6, 0, 11, 11); P.checkpoint(0, -3.4).prop("chip", 0, 1, { s: 1.4 }).foe("spark_imp", 3, 3).foe("virus_basic", -3, 3).corners("led");
  b.branch(P, "l", (b) => { let S = b.p(2.6, 1.4, 5, 5); cave(S, 3, 2); S.crack(0, 2.2, 0, { w: 1.2 }); S = b.p(0, 0, 6, 6); S.secret("The sleeping chip").disk(0, 1).prop("chip", 0, 1, { ghost: 1, s: 0.9 }).bytes(6, { ring: 2.2 }).item("shield", 2, -1); });
  P.go("r"); P = b.p(2.4, 0, 5, 14, { h: 1.2 }); cave(P, 4, 5).crusher(-1, -3, { period: 3, phase: 0.1 }).crusher(1, 0.5, { period: 3, phase: 0.45 }).crusher(-1, 4, { period: 3, phase: 0.8 }).bytes(6);
  P = b.p(2.6, 0, 9, 9); P.checkpoint(-2.8, -2.8).fan(0, 0, 8).edges("led", 2);
  b.branch(P, "r", (b) => { const S = b.p(3, -2.4, 5, 7); S.disk(0, 1.6).foe("bug_bomb", 0, 0).prop("resistor", 0, 3); });
  P = b.p(1, 7, 8, 7); P.foe("virus_basic", 0, 0).bytes(4, { x: 1 });
  P.go("l"); P = b.crumble(2.6, 0.6, 3.4); P = b.crumble(2.6, 0.6, 3.4); P.byte(0, 0); P = b.crumble(2.6, 0.6, 3.4); P = b.p(2.6, 0.6, 8, 8); cave(P, 4, 3, 1).foe("bug_crawler", 0, 1).foe("bug_bomb", 2, 2).prop("coil", -2, 2);
  b.branch(P, "f", (b) => { const S = b.p(5, 2.6, 4, 4); S.disk(0, 0).prop("led", 1.4, 1.4); });
  P.go("r"); P = b.p(3, 0, 8, 12); cave(P).laser(-4, -2, 4, -2, { on: 1.2, off: 1.4, ys: [0.5] }).laser(-4, 1, 4, 1, { on: 1.2, off: 1.4, phase: 0.33, ys: [0.5] }).laser(-4, 4, 4, 4, { on: 1.2, off: 1.4, phase: 0.66, ys: [0.5] }).bytes(6);
  P = b.p(2.6, 1, 10, 10); P.checkpoint(0, -3).switch("a", 0, 1).foe("spark_imp", 3, 0).foe("spark_imp", -3, 0).corners("led").prop("usb_port", 0, 4, { yaw: 180 });
  b.branch(P, "r", (b) => { b.p(2, 1.4, 4, 4); b.p(2, 1.6, 4, 4); const S = b.p(3, 1.6, 5, 5); S.disk(0, 0).crate(1.6, 1.4, 2).crate(-1.6, 1.4, 1, { gives: "heart" }); });
  P.go("l"); P = b.p(1.6, 1, 3, 4, { sw: "a", tint: "light" }); P = b.p(2, 1, 3, 4, { sw: "a", tint: "light" }); P.byte(0, 0); P = b.p(2, 1, 3, 4, { sw: "a", tint: "light" });
  P = b.p(2.4, 1, 6, 14, { h: 1.4 }); cave(P, 4, 5).roller(0, 6, 0, -12, { period: 4.4, r: 0.9 }).crusher(1.6, 0, { period: 3 }).bytes(6, { u: -2 });
  b.branch(P, "l", (b) => { const S = b.p(4, 1.2, 4, 5); S.disk(0, 0); }, 0);
  P = b.p(2.6, 0, 12, 12); P.goal(0, 3.4).corners("led").prop("chip", -4, 0).prop("chip", 4, 0).foe("bug_crawler", 2, -2).foe("bug_crawler", -2, -2).bytes(6, { ring: 3 });
  return b.done();
}
export function corruptedCore() {
  const b = make({ id: "1-5", n: 5, name: "The Corrupted Core", par: 210, intro: "The infection starts here. Smells like burnt toast.", mood: "corrupt" });
  let P = b.p(0, 0, 10, 11); P.edges("capacitor", 2).bytes(3).hint("The Trojan Horse is close. Everything purple is infected, so don't lick it.", 3, 0, 200);
  P = b.p(3, 0.6, 7, 9); P.foe("virus_basic", 0, 2).foe("spark_imp", 2, 0).spikes(-2, 0, 2, 4);
  P = b.p(3, 0.6, 5, 12, { h: 1.2 }); P.zap(0, -3, 5, 2.6, { on: 1.4, off: 1.6 }).zap(0, 0, 5, 2.6, { on: 1.4, off: 1.6, phase: 0.33 }).zap(0, 3, 5, 2.6, { on: 1.4, off: 1.6, phase: 0.66 }).bytes(6);
  P = b.p(2.6, 1, 12, 12); P.checkpoint(0, -4).sweeper(0, 1, { len: 4.9, speed: 1.2, arms: 2 }).foe("bug_bomb", 4, 4).foe("bug_bomb", -4, 4).corners("capacitor_gold").bytes(8, { ring: 3.4, v: 1 });
  b.branch(P, "r", (b) => { b.crumble(2.6, 0.6, 3); b.crumble(2.6, 0.6, 3); const S = b.p(2.6, 0.6, 5, 5); S.disk(0, 0).item("energy", 1.4, 1.4); });
  P.go("l"); P = b.wheel(2, 0, 4, 4, 0.5); P = b.p(2, 0, 7, 7); P.foe("spark_imp", 0, 0).bytes(5, { ring: 2 });
  b.branch(P, "l", (b) => { b.p(3, 1.4, 3, 3); const S = b.p(5.5, 1.4, 4, 4); S.disk(0, 0); });
  P.go("f"); P = b.mover(2, 0, 4, 4, [6, 4, 0], 5); P = b.p(2, 0, 9, 9); P.checkpoint(-3, -3).foe("virus_basic", -2, 2).foe("virus_basic", 2, 2).foe("bug_crawler", 0, 0).corners("led");
  // Three locks
  const hub = P.f.p(3, 0, 16, 16); hub.prop("socket", 0, 0).foe("spark_imp", 5, 5).foe("spark_imp", -5, 5).hint("Two switches open the core. One left, one right.", 5, -6).checkpoint(0, -6);
  b.branch(hub, "l", (b) => { let S = b.p(3, 0.8, 4, 9, { h: 1 }); S.laser(-2, -1.5, 2, -1.5, { on: 1.3, off: 1.3 }).laser(-2, 1.5, 2, 1.5, { on: 1.3, off: 1.3, phase: 0.5 }).bytes(4); S = b.p(3, 0.8, 7, 7); S.switch("x", 0, 1.5).foe("virus_basic", 0, 0); S = b.p(4, 2.4, 4, 4); S.disk(0, 0); });
  b.branch(hub, "r", (b) => { let S = b.blink(2.6, 0.8, 4, 4, 2.2, 1.3); S = b.blink(2.6, 0.8, 4, 4, 2.2, 1.3, 0.5); S.byte(0, 0); S = b.p(2.6, 0.8, 7, 7); S.switch("y", 0, 1.5).foe("bug_bomb", 0, 0); S.crack(3, 0, 90); S.go("r"); const T = b.p(0.6, 0, 5, 5); T.secret("The infected pantry").disk(0, 0).bytes(5, { ring: 1.6 }).item("heart", 0, 1.6); });
  P = hub.f.p(1.6, 0, 6, 8); P.wall(-2.3, 0, 1.4, 1, 3.4).wall(2.3, 0, 1.4, 1, 3.4).gate("x", 0, -0.6, 3.2).gate("y", 0, 0.6, 3.2);
  P = b.p(3, 1, 7, 12); P.crusher(-1.8, -2, { period: 3 }).crusher(1.8, -2, { period: 3, phase: 0.5 }).crusher(-1.8, 2.4, { period: 3, phase: 0.5 }).crusher(1.8, 2.4, { period: 3 }).bytes(6);
  P = b.p(3, 1, 6, 6); P.spring(0, 1, 19).checkpoint(-2, -2);
  P = b.p(2, 5.6, 8, 8); P.foe("spark_imp", 2, 2).foe("spark_imp", -2, 2).foe("virus_basic", 0, 0);
  b.branch(P, "l", (b) => { const S = b.p(6.5, 1.6, 4, 4); S.disk(0, 0); });
  P = b.p(3.4, 0.8, 14, 14); P.goal(0, 4).edges("capacitor", 4).spikes(-4, 0, 2, 5).spikes(4, 0, 2, 5).bytes(8, { ring: 3 });
  return b.done();
}
