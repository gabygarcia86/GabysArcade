/* World 3, The Graphics Galaxy: bright pixels, low-poly peaks and paint that hasn't decided on a color. */
import { Builder } from "./builder.js";
const make = (o) => new Builder({ area: "w3", music: "world3", ...o });

export function pixelPlanet() {
  const b = make({ id: "3-1", n: 11, name: "Pixel Planet", par: 180, intro: "Population: 16.7 million colors." });
  let P = b.p(0, 0, 12, 12); P.edges("poly_tree", 3).bytes(3).hint("The Graphics Galaxy! Everything here is drawn sixty times a second. No wonder it's tired.", 3, 0, 200);
  P = b.p(2.6, 1.2, 8, 8); P.foe("glitch_blob", 0, 1).prop("primitives", -2, -2, { ghost: 1 }); P = b.p(2.4, 1.2, 8, 8); P.foe("virus_float", 1, 0).corners("poly_tree", { only: ["-11", "11"] }).bytes(5, { ring: 2 });
  P = b.p(3, 0, 7, 7, { round: 1 }); P.spring(0, 0, 16).checkpoint(0, -2.4);
  P = b.p(2.6, 4, 14, 14); P.foe("glitch_blob", 3, 3).foe("glitch_blob", -3, 3).foe("virus_split", 0, 0).corners("crystal", { in: 1.6 }).prop("rgb_pole", 0, 5).bytes(8, { ring: 4.4 });
  b.branch(P, "l", (b) => { let S = b.p(2.6, 1.4, 4, 4); S = b.p(2.6, 1.4, 4, 4); S = b.p(5.4, 0, 6, 6); S.disk(0, 0).corners("poly_tree"); });
  b.branch(P, "r", (b) => { let S = b.p(2.6, -1.4, 5, 5); S.crate(0, 0, 3, { gives: "heart" }); S = b.p(4.4, -1.4, 5, 5); S.disk(0, 0).foe("virus_float", 0, 0); });
  P.go("f"); P = b.mover(2, 0, 4, 4, [6, 3, 0], 5); P.bytes(2, { x: 1 }); P = b.p(2, 0, 7, 10, { round: 0 }); P.foe("ad_walker", 0, 1).edges("primitives", 1, { s: 0.7 }).checkpoint(0, -3.6);
  // Little planets, each turning at its own speed
  P = b.p(3, 0.6, 6, 6, { round: 1, m: { k: "spin", speed: 0.8 } }); P = b.p(3, 0.6, 5, 5, { round: 1, m: { k: "spin", speed: -1 } }); P.byte(0, 0); P = b.p(3, 0.6, 6, 6, { round: 1, m: { k: "spin", speed: 1.1 } });
  b.branch(P, "r", (b) => { const S = b.p(5.6, 1, 4.6, 4.6, { round: 1 }); S.secret("The dwarf planet").disk(0, 0).item("energy", 0, 1.4).bytes(5, { ring: 1.7 }); });
  P = b.p(3, 0.6, 9, 9); P.foe("virus_split", 0, 1).prop("easel", 3, 3, { yaw: 200 }).prop("easel", -3, 3, { yaw: 160 }).fan(0, -2, 8);
  P = b.p(2, 6.6, 8, 8); P.checkpoint(-2.4, -2.4).foe("virus_float", 2, 2).foe("virus_float", -2, 2);
  P = b.p(3, 0, 3, 12, { h: 1 }); P.sweeper(0, 0, { len: 3.6, speed: 1.4 }).bytes(5, { u: 1 });
  b.branch(P, "l", (b) => { const S = b.p(5.4, 1.4, 4, 4); S.disk(0, 0); });
  P = b.stairs(4, 1.4, 1.8, 4, 3, { bytes: 1 }); P = b.p(2, 1, 8, 8); P.foe("glitch_blob", 2, 0).foe("glitch_blob", -2, 0); b.branch(P, "r", (b) => { b.crumble(2.6, 0, 3); const S = b.p(2.6, 0.8, 4, 4); S.disk(0, 0); });
  P = b.p(3, 0, 13, 13); P.goal(0, 4).corners("crystal_teal", { in: 1.6 }).edges("poly_tree", 2, { in: 2.6 }).foe("ad_walker", 0, -1).bytes(8, { ring: 3.4 });
  return b.done();
}
export function polygonPeaks() {
  const b = make({ id: "3-2", n: 12, name: "Polygon Peaks", par: 200, intro: "Mountains with a very low budget. All 12 triangles of it.", mood: "dawn", depth: 26 });
  let P = b.p(0, 0, 12, 12); P.edges("poly_tree", 4).bytes(3).hint("It's a long way up. If you fall, you usually land on something. Usually.", 3, -1, 200);
  P = b.stairs(4, 1.5, 1.6, 5, 4, { bytes: 1, h: 4 }); P = b.p(2, 1.4, 11, 9, { h: 6 }); P.foe("virus_split", 2, 1).foe("glitch_blob", -2, 1).prop("crystal", 4, 3).checkpoint(0, -3);
  b.branch(P, "l", (b) => { const S = b.p(3, 1.8, 5, 5, { h: 5 }); S.disk(0, 0).prop("poly_tree", 1.6, 1.6); });
  P.go("r"); P = b.stairs(3, 1.6, 1.8, 5, 4, { bytes: 1, h: 4 }); P = b.p(2, 1.4, 9, 9, { h: 8 }); P.foe("virus_float", 0, 0).foe("virus_float", 2, 2).edges("crystal_teal", 1, { s: 0.8 }).roller(3.4, 3, -6.8, 0, { period: 3.4, r: 0.9 });
  P.go("l"); P = b.mover(1.8, 0, 4, 4, [0, 6, 0], 5); P = b.p(1.8, 0, 7, 9, { h: 8 }); P.checkpoint(-2, -3).foe("bug_flyer", 0, 1).bytes(5);
  b.branch(P, "r", (b) => { b.crumble(2.6, 1, 3); b.crumble(2.6, 1, 3); const S = b.p(2.6, 1.4, 5, 5); S.disk(0, 0).crate(1.5, 1.5, 2); });
  P.go("l"); P = b.p(2.6, 1.4, 4, 10, { h: 3 }); P.spikes(-1, -1, 1.6, 1.6).spikes(1, 2, 1.6, 1.6).bytes(4); P = b.p(5.4, 1.4, 6, 6, { h: 5 }); P.spring(0, 0.6, 20).crack(2.9, 0, 90);
  b.branch(P, "r", (b) => { const S = b.p(0.6, 0, 6, 6); S.secret("The hidden polygon").disk(0, 0).warp("s3", 1.6, 1.2).corners("crystal", { s: 0.7 }).bytes(5, { ring: 1.8 }); });
  P = b.p(2, 6.4, 9, 9, { h: 10 }); P.foe("ad_walker", 0, 1).foe("glitch_blob", 2, 0).foe("glitch_blob", -2, 0).checkpoint(0, -3).corners("poly_tree");
  P.go("r"); P = b.p(3, 0.8, 5, 5, { round: 1 }); P = b.p(5.6, 1, 5, 5, { round: 1 }); P.foe("virus_float", 0, 0); P = b.p(5.6, 1, 5, 5, { round: 1 }); P.bytes(5, { ring: 1.6 });
  b.branch(P, "r", (b) => { const S = b.p(5, -3, 5, 5); S.disk(0, 0).item("heart", 0, 1.4); });
  P.go("l"); P = b.stairs(4, 1.6, 1.8, 4.4, 3.4, { h: 4, bytes: 1 }); P = b.p(2, 1, 9, 9, { h: 9 }); P.checkpoint(-3, -3).foe("virus_split", 1, 1).fan(2, 2, 9).prop("gpu_fan", -2.6, 3, { s: 0.7 });
  P = b.p(1.6, 7.6, 7, 7, { h: 8 }); P.foe("bug_flyer", 0, 0); P = b.spin(3.2, 0.4, 8, 2.8, 0.7); P.bytes(3); P = b.p(3.2, 0.6, 6, 6, { h: 6 });
  b.branch(P, "l", (b) => { const S = b.p(4.8, 2.4, 4, 4); S.disk(0, 0); });
  P = b.stairs(3, 1.6, 1.8, 4, 3.4, { h: 4 }); P = b.p(2, 1, 13, 13, { h: 12 }); P.goal(0, 3.6).corners("crystal", { s: 1.4, in: 2 }).bytes(8, { ring: 3.4 }).prop("rgb_pole", -5, 0).prop("rgb_pole", 5, 0);
  return b.done();
}
export function shaderSpeedway() {
  const b = make({ id: "3-3", n: 13, name: "Shader Speedway", par: 130, intro: "Please keep your antenna inside the vehicle.", mood: "night" });
  const road = (gap, up, w, l, f = 6.5, o = {}) => b.p(gap, up, w, l, { flow: f, h: 1, look: { k: "road" }, ...o });
  let P = b.p(0, 0, 10, 9); P.edges("rgb_pole", 3).hint("Speed roads push you forward. Jump at the end and you'll fly further than you'd think.", 2.6, -1, 200);
  P = road(1, 0, 7, 26); P.bytes(8).edges("rgb_pole", 4, { ghost: 1, in: 0.2 }).crate(1.8, 3).crate(-1.8, -3).foe("glitch_blob", 0, 8);
  P = road(7, 0, 7, 22); P.bytes(6, { u: 2 }).laser(-3.5, 0, 3.5, 0, { on: 1.2, off: 1.4 }).spikes(-1.8, 6, 3, 1.6);
  P = road(7, -1, 7, 18); P.bytes(6, { u: -2 }).spikes(1.8, 0, 3, 1.6).foe("virus_float", -1, 4);
  b.branch(P, "r", (b) => { const S = b.p(4, 1, 5, 5); S.disk(0, 0).prop("easel", 1.4, 1.4, { yaw: 200 }); });
  P = b.p(4, 0, 9, 9); P.checkpoint(0, -2.6).foe("ad_walker", 0, 2).corners("rgb_pole"); P.go("l");
  P = road(1, 0, 6, 24, 7); P.roller(-2, 8, 4, 0, { period: 2.4 }).roller(2, 0, -4, 0, { period: 2.4, phase: 0.3 }).bytes(8); P = b.ramp(2.6, 8, 6, { flow: 5, h: 1, look: { k: "road" } }); P.bytes(3);
  P = road(8, -1, 6, 20, 7); P.bytes(6).laser(-3, -4, 3, -4, { on: 1, off: 1.4 }).laser(-3, 4, 3, 4, { on: 1, off: 1.4, phase: 0.5 });
  b.branch(P, "l", (b) => { b.crumble(3, 1, 3); const S = b.p(3, 1, 5, 5); S.disk(0, 0).crate(1.6, 1.4, 1, { gives: "heart" }); });
  P = b.p(3, 0.4, 9, 9); P.checkpoint(-3, -3).spring(0, 2, 18).foe("virus_split", 2, 0); b.branch(P, "r", (b) => { let S = b.p(3, 0, 4, 4); S = road(3, 0, 4, 14, -5); S.bytes(5); S = b.p(3, 0, 5, 5); S.secret("The pit stop").disk(0, 0).item("energy", 1.4, 1).item("shield", -1.4, 1); });
  P = b.p(2, 5, 6, 6); P.bytes(4, { ring: 1.7 }); P.go("l");
  P = road(1, 0, 5, 20, 7.5); P.bytes(6).zap(0, 2, 5, 3, { on: 1.2, off: 1.6 }); P = road(7.5, 0, 5, 16, 7.5); P.bytes(5).roller(-1.6, 3, 3.2, 0, { period: 2 }); P = road(7.5, 1, 5, 16, 7.5); P.bytes(5).spikes(-1.2, 0, 2, 2).spikes(1.2, 5, 2, 2);
  b.branch(P, "r", (b) => { const S = b.p(5.6, 1.6, 4, 4); S.disk(0, 0); });
  P = b.p(5, 0, 9, 9); P.checkpoint(0, -3).foe("glitch_blob", 2, 1).foe("glitch_blob", -2, 1).foe("virus_float", 0, 2).corners("rgb_pole"); P.go("r");
  P = b.mover(2, 0, 4, 4, [14, 2, 0], 6); P.bytes(3, { x: 1 }); P = road(1.6, 0, 4, 18, 7); P.bytes(6).laser(-2, 0, 2, 0, { on: 1, off: 1.3 }); b.branch(P, "l", (b) => { const S = b.p(4.4, 1.8, 4, 4); S.disk(0, 0); });
  P = b.p(6, 0, 13, 13); P.goal(0, 4).edges("rgb_pole", 4).foe("ad_walker", 2, -2).foe("ad_walker", -2, -2).bytes(8, { ring: 3.4 });
  return b.done();
}
export function textureTunnels() {
  const b = make({ id: "3-4", n: 14, name: "Texture Tunnels", par: 200, intro: "The walls keep changing their minds.", swap: 1, walls: 1 });
  const tun = (P, h = 5, n = 3) => { for (const a of [-1, 1]) for (let i = 0; i < n; i++) P.wall(a * (P.w / 2 + 0.5), ((i + 0.5) / n - 0.5) * P.l, 1, P.l / n, h, { up: -1, tint: i % 2 ? "setA" : "setB" }); return P; };
  let P = b.p(0, 0, 8, 12); tun(P).hint("Pink and teal platforms take turns. Hit a paint button to swap the whole world's texture.", 2, 0, 200).bytes(4);
  P = b.p(2.4, 0, 8, 8); tun(P, 5, 2).flipper(0, 1).foe("glitch_blob", 2, 2);
  P = b.set(1, 2, 0, 4); P.byte(0, 0); P = b.set(1, 2, 0.6, 4); P = b.p(2, 0.6, 7, 7); P.flipper(0, 0).foe("virus_float", 2, 2); P = b.set(0, 2, 0.6, 4); P.byte(0, 0); P = b.set(0, 2, 0.6, 4);
  P = b.p(2, 0.6, 9, 11); P.checkpoint(0, -3.6).edges("rgb_pole", 1, { one: -1 }).foe("ad_walker", 0, 1).foe("virus_split", 2, 3).prop("easel", -2.6, 3.6, { yaw: 160 });
  P.go("r"); P = b.p(3, 0, 6, 7); P.flipper(0, -1).bytes(4, { ring: 1.6 });
  b.branch(P, "r", (b) => { b.set(1, 2, 0.6, 3.4); b.set(1, 2, 0.6, 3.4); const S = b.p(2, 0.6, 5, 5); S.disk(0, 0).crate(1.5, 1.5, 2).flipper(-1.6, -1.6); });
  P = b.set(0, 2, 0.4, 4); P = b.p(2, 0.4, 5, 5); P.flipper(0, 0); P = b.set(1, 2, 0.8, 3.6); P = b.set(1, 2.2, 0.8, 3.6); P.byte(0, 0); P = b.p(2, 0.8, 9, 9); P.checkpoint(-3, -3).foe("glitch_blob", 0, 2).foe("glitch_blob", 2, 0).corners("rgb_pole", { only: ["-11", "11"] });
  P.go("l"); P = b.p(2.6, 0, 6, 16, { h: 1.4 }); tun(P, 5, 4).crusher(-1.4, -4, { period: 3 }).crusher(1.4, 0, { period: 3, phase: 0.4 }).crusher(-1.4, 4, { period: 3, phase: 0.75 }).bytes(6);
  P = b.p(2.4, 1, 9, 9); P.checkpoint(0, -3).flipper(-2.8, 1).crack(4.2, 0, 90).foe("virus_float", 1, 2); b.branch(P, "r", (b) => { const S = b.p(0.3, 0, 6, 6); S.secret("The unused texture").disk(0, 0).prop("easel", 1.8, 1.6, { yaw: 210 }).prop("easel", -1.8, 1.6, { yaw: 150 }).bytes(5, { ring: 1.6, v: -0.4 }).item("heart", 0, -1.8); });
  b.branch(P, "l", (b) => { const S = b.p(6.6, 1.4, 4, 4); S.disk(0, 0); });
  // Swapping by itself, in time with the music
  P = b.set(0, 2, 0.6, 4); P = b.p(2, 0.4, 3.4, 3.4); P.flipper(0, 0); P = b.set(1, 2.2, 0.8, 4); P = b.p(2, 0.4, 3.4, 3.4); P.flipper(0, 0).byte(0, 0); P = b.set(0, 2.2, 0.8, 4); P = b.p(2, 0.6, 8, 8); P.checkpoint(0, -2).foe("ad_walker", 0, 1).fan(2.4, 2.4, 7.6);
  P = b.p(1.6, 6.4, 8, 12); tun(P, 5).laser(-4, -2, 4, -2, { on: 1.2, off: 1.3 }).laser(-4, 2, 4, 2, { on: 1.2, off: 1.3, phase: 0.5 }).bytes(5);
  b.branch(P, "f", (b) => { b.move(0, 0, 6.5); const S = b.p(3.4, 1.4, 4, 4); S.disk(0, 0); });
  P = b.p(3, 0, 7, 7); P.flipper(0, 0).foe("virus_split", 1, 2); b.branch(P, "l", (b) => { b.set(1, 2, 0.8, 3.4); const S = b.p(2, 0.8, 4, 4); S.disk(0, 0); });
  P = b.set(0, 2, 0.4, 5); P = b.p(2, 0.4, 13, 13); P.goal(0, 4).edges("easel", 2, { in: 1.4 }).corners("crystal", { in: 1.6 }).foe("glitch_blob", 2, -1).foe("glitch_blob", -2, -1).bytes(8, { ring: 3.2 });
  return b.done();
}
export function renderReactor() {
  const b = make({ id: "3-5", n: 15, name: "The Render Reactor", par: 230, intro: "Making every picture you've ever seen. And one of a cat.", mood: "corrupt" });
  let P = b.p(0, 0, 10, 10); P.corners("rgb_pole").bytes(3).hint("The Binary Beast lives behind this reactor. It changes shape a lot. Bit indecisive, really.", 2.6, 0, 200);
  P = b.spin(3, 0, 9, 3, 0.7); P.bytes(4); P = b.p(3, 0.4, 7, 7, { round: 1 }); P.foe("virus_float", 0, 0); P = b.spin(3, 0.4, 9, 3, -0.85); P = b.p(3, 0.4, 10, 10); P.checkpoint(0, -3.4).foe("glitch_blob", 2, 2).foe("glitch_blob", -2, 2).foe("virus_split", 0, 1).prop("gpu_fan", -3.4, 3.6).prop("gpu_fan", 3.4, 3.6);
  b.branch(P, "r", (b) => { b.blink(2.4, 0.8, 3.6, 3.6, 2, 1.2); b.blink(2.4, 0.8, 3.6, 3.6, 2, 1.2, 0.5); const S = b.p(2.4, 0.8, 5, 5); S.disk(0, 0).item("energy", 1.4, 1.4); });
  P.go("l"); P = b.wheel(1.8, 0, 4.4, 5, 0.5); b.move(0, 4.4 * 0.7); P = b.p(1.6, 0, 7, 7); P.foe("ad_walker", 0, 0).bytes(5, { ring: 2 });
  b.branch(P, "l", (b) => { const S = b.p(6.6, 0, 4, 4); S.disk(0, 0); });
  // The reactor ring: a turning disc with arms, around the core
  const ring = P.f.p(3, 0, 20, 20, { round: 1 }); ring.prop("crystal", 0, 0, { s: 2 }).sweeper(0, 0, { len: 9, speed: 0.8, arms: 3 }).bytes(12, { ring: 6 }).checkpoint(0, -8.4).foe("virus_float", 6, 2).foe("virus_float", -6, 2).foe("glitch_blob", 0, 6);
  b.branch(ring, "l", (b) => { let S = b.p(2.6, 0.8, 4, 8, { h: 1 }); S.laser(-2, 0, 2, 0, { on: 1.2, off: 1.3 }); S = b.p(2.6, 0.6, 6, 6); S.switch("a", 0, 0).foe("virus_split", 1, 1); S = b.p(4.6, 1.8, 4, 4); S.disk(0, 0); });
  b.branch(ring, "r", (b) => { let S = b.crumble(2.6, 0.6, 3.4); S = b.crumble(2.6, 0.6, 3.4); S = b.p(2.6, 0.6, 7, 7); S.switch("b", 0, 0).foe("glitch_blob", 1, 1).crack(0, 3.3); S = b.p(0.3, 0, 5, 5); S.secret("The cat picture").disk(0, 0).prop("easel", 0, 1.9, { yaw: 180 }).item("heart", 1.4, 0).bytes(5, { ring: 1.6, v: -0.4 }); });
  P = b.p(0, 0, 0.1, 0.1, { look: null, h: 0.1 }); b.plats.pop(); b.solids.pop(); b.last = ring; ring.go("f"); // back to the ring's front
  P = b.p(1.4, 0, 6, 6); P.wall(-2.2, 0, 1.5, 1, 3.4).wall(2.2, 0, 1.5, 1, 3.4).gate("a", 0, -0.5, 3).gate("b", 0, 0.5, 3);
  P = b.p(2.6, 0.6, 5, 14, { flow: 4, h: 1, look: { k: "road" } }); P.laser(-2.5, -3, 2.5, -3, { on: 1.1, off: 1.4 }).laser(-2.5, 3, 2.5, 3, { on: 1.1, off: 1.4, phase: 0.5 }).bytes(5);
  P = b.p(6, 0, 8, 8); P.checkpoint(0, -2).flipper(2.6, 0).foe("virus_float", 0, 2); P = b.set(1, 2, 0.8, 4); P = b.set(1, 2, 0.8, 4); P.byte(0, 0); P = b.p(2, 0.8, 6, 6); P.spring(0, 1, 19).flipper(-1.8, -1);
  P = b.p(2, 5.6, 9, 9); P.foe("ad_walker", 2, 0).foe("ad_walker", -2, 0).checkpoint(0, -3); b.branch(P, "l", (b) => { const S = b.p(6.4, 1.2, 4, 4); S.disk(0, 0); });
  P = b.p(3, 0.6, 5, 5, { round: 1, m: { k: "spin", speed: 1.4 } }); P = b.p(3, 0.6, 5, 5, { round: 1, m: { k: "spin", speed: -1.4 } }); P.byte(0, 0);
  P = b.p(3, 0.6, 14, 14); P.goal(0, 4).corners("crystal", { s: 1.3, in: 2 }).edges("rgb_pole", 3).bytes(8, { ring: 3.4 }).foe("virus_split", 3, -2).foe("virus_split", -3, -2);
  return b.done();
}
