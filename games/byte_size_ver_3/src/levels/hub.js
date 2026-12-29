/*
 * The overworld, "The Computer Core": a round plaza with the upgrade station, five gates to the worlds
 * at different heights, and a terrace with five level gates and the boss gate behind each of them.
 * Switch names: w1 to w5 (world open), done1 to done5 (boss beaten, opens the express pad to the next world), matrix (all disks).
 */
import { Builder } from "./builder.js";
import { WORLDS } from "../config.js";
export function computerCore() {
  const b = new Builder({ id: "hub", hub: true, name: "The Computer Core", area: "hub", music: "hub", depth: 26, arcs: false, spawnAt: [0, -16.6], reflect: 1 });
  b.z = -20; const plaza = b.p(0, 0, 40, 40, { round: 1, h: 4 });
  // The heart of the computer: a tower with a ledge around it that can be climbed
  plaza.prop("cpu_tower", 0, 0, { s: 0.8 }).put("station", 0, -11.5, { yaw: 180 }).solid(0, -11.5, 2.6, 2.6, 2.2, { look: null });
  plaza.hint("This is the Computer Core. Five gates, five worlds. Fix them all and I'll stop crying in the vents.", 4, -13.4, 170).bytes(16, { ring: 15 });
  for (const [u, v] of [[13, -13], [-13, -13], [17, 2], [-17, 2]]) plaza.prop("lamp", u, v, { yaw: 90 });
  for (const [u, v, k] of [[7, 13, "hologram"], [-7, 13, "hologram"], [12, -6, "cable_bundle"], [-12, -6, "cable_bundle"]]) plaza.prop(k, u, v, { yaw: u * 9 });
  plaza.crate(-15, -7, 2).crate(-14.8, -8.5).crate(15, -7, 1, { gives: "heart" });
  const terrace = [];
  const world = (n, deg, lift, area, build) => {
    plaza.go(deg); let P; const o = { h: 1.4 };
    if (lift === "flat") P = b.p(0, 0, 8, 12, o); else if (lift === "up") P = b.ramp(4.5, 16, 8, o); else if (lift === "down") P = b.ramp(-4.5, 16, 8, o);
    else if (lift === "steps") { for (let i = 0; i < 5; i++) P = b.p(i ? 1.6 : 0.4, 1.4, 6, 3.4, { h: 1.4 }); P.byte(0, 0); } else { P = b.p(0, 0, 8, 5, o); P = b.mover(1.2, 0, 5, 5, [0, 8, 0], 7, { rest: 0.24 }); }
    const T = b.p(lift === "lift" ? 1.2 : 0.4, 0, 30, 30, { area, h: 5 }); // the terrace
    T.put("worldGate", 0, -12.6, { yaw: 180, d: { n } }); T.solid(5.1, -12.6, 1.8, 1.4, 7, { look: null }); T.solid(-5.1, -12.6, 1.8, 1.4, 7, { look: null }); T.gate(`w${n}`, 0, -12.6, 8.4, { h: 6 }); T.wall(10.6, -12.6, 8.6, 1, 4).wall(-10.6, -12.6, 8.6, 1, 4);
    for (const s of [-1, 1]) T.wall(s * 14.6, -7.3, 0.8, 10, 1.1, { tint: "rail" }).wall(s * 14.6, 8.2, 0.8, 11, 1.1, { tint: "rail" }); // a gap in the middle for the side paths
    const spots = [[-10, -3, 60], [10, -3, -60], [-10, 5, 90], [10, 5, -90], [-6, 12, 150]];
    spots.forEach(([u, v, yaw], i) => { T.put("levelGate", u, v, { yaw: 180 + yaw * 0, d: { id: `${n}-${i + 1}` } }); for (const e of [-1.5, 1.5]) T.solid(u + e, v, 0.5, 0.6, 4, { look: null }); });
    T.put("bossGate", 5.5, 12, { yaw: 180, d: { id: `b${n}`, n } }); for (const e of [-3.6, 3.6]) T.solid(5.5 + e, 12, 1.4, 1.2, 6, { look: null });
    build(T); return (terrace[n] = T);
  };
  world(1, 0, "flat", "w1", (T) => {
    T.prop("circuit_tree", -12, -9).prop("circuit_tree", 12, -9).prop("capacitor", -13, 9).prop("capacitor", 13, 9).prop("chip", 0, 2, { s: 1.1 }).prop("coil", -4, 7).crate(4, 5, 2).bytes(6, { x: 1, v: -9, len: 14 });
    b.branch(T, "r", (b) => { let S = b.p(3, 1.4, 5, 5, { area: "w1" }); S.prop("led", 1.6, 1.6); S = b.p(3, 1.5, 5, 5, { area: "w1" }); S = b.p(3, 1.5, 6, 6, { area: "w1" }); S.secret("The lonely capacitor").prop("capacitor_gold", 0, 1.6).item("big", 0, -0.6).bytes(6, { ring: 2.2 }); });
  });
  world(2, 72, "up", "w2", (T) => {
    T.prop("memory_tower", -13, 12, { s: 0.8 }).prop("ram_rgb", 13, 0, { yaw: 90, s: 0.8 }).prop("ram_rgb", -13, 0, { yaw: 90, s: 0.8 }).prop("memory_bush", 3, -6).prop("memory_bush", -3, -6).prop("memory_arch", 0, 1).bytes(6, { x: 1, v: -9, len: 14 });
    b.branch(T, "f", (b) => { b.blink(2.4, 0.8, 4, 4, 2.4, 1.2, 0, { area: "w2" }); b.blink(2.4, 0.8, 4, 4, 2.4, 1.2, 0.5, { area: "w2" }); const S = b.p(2.4, 0.8, 6, 6, { area: "w2" }); S.secret("The memory balcony").item("big", 0, 0).bytes(6, { ring: 2.2 }).prop("memory_bush", 1.8, 1.8); }, -9);
  });
  world(3, 144, "steps", "w3", (T) => {
    T.prop("poly_tree", -13, -9).prop("poly_tree", 13, -9).prop("crystal", -13, 12).prop("crystal_teal", 13, 1).prop("gpu_fan", 0, 3).prop("easel", 3.6, 6, { yaw: 200 }).prop("rgb_pole", 4.4, -10).prop("rgb_pole", -4.4, -10).bytes(6, { x: 1, v: -9, len: 14 });
    b.branch(T, "l", (b) => { let S = b.p(3, 1, 5, 5, { round: 1, area: "w3", m: { k: "spin", speed: 1 } }); S = b.p(3, 1, 6, 6, { round: 1, area: "w3" }); S.secret("The spare pixel").item("big", 0, 0).bytes(6, { ring: 2.2 }).spring(1.8, 1.4, 18); });
  });
  world(4, 216, "lift", "w4", (T) => {
    T.prop("clock_tower", -13, 13, { s: 0.7 }).prop("piston", 13, 9).prop("piston", 13, 1).prop("furnace", 0, 4, { yaw: 180 }).prop("pipe_stack", -13, -8, { yaw: 90 }).prop("pipe_stack", 13, -8, { yaw: -90 }).bytes(6, { x: 1, v: -9, len: 14 });
    b.branch(T, "r", (b) => { let S = b.p(3, 0, 7, 7, { round: 1, area: "w4", m: { k: "spin", speed: 1 } }); S = b.p(3, 1.4, 6, 6, { area: "w4" }); S.secret("The steam room").item("big", 0, 0).item("heart", 1.6, 1.4).bytes(6, { ring: 2.2 }); });
  });
  world(5, 288, "down", "w5", (T) => {
    T.prop("server_rack", -13, 12).prop("server_rack", 13, 1, { yaw: -90 }).prop("server_rack", 13, -8, { yaw: -90 }).prop("platter_stack", 0, 3, { s: 0.8 }).prop("recycle_bin", -12, -9).prop("folder", 3.8, 7, { yaw: 180 }).bytes(6, { x: 1, v: -9, len: 14 });
    b.branch(T, "f", (b) => { b.crumble(2.4, 0.8, 3.4, 3.4, { area: "w5" }); b.crumble(2.4, 0.8, 3.4, 3.4, { area: "w5" }); const S = b.p(2.4, 0.8, 6, 6, { area: "w5" }); S.secret("The empty folder").item("big", 0, 0).bytes(6, { ring: 2.2 }).prop("folder", 0, 2, { s: 0.8, yaw: 180 }); }, -9);
  });
  // The climb around the tower: starts at a crate stack in the plaza and ends at the Matrix gate
  b.last = plaza; b.side = true; let a = 200, y = 0; const R = 9.4; let P;
  for (let i = 0; i < 13; i++) { const q = (a * Math.PI) / 180; b.x = Math.sin(q) * R; b.z = Math.cos(q) * R; b.y = y += i ? 1.55 : 1.4; b.yaw = q + Math.PI / 2; b.move(-1.5); P = b.p(0, 0, 3, 3, { h: 0.6 }); P.byte(0, 0); a += 29; if (i === 6) P.item("heart", 0.6, 0.6); }
  const q = ((a + 14) * Math.PI) / 180; b.x = Math.sin(q) * (R - 1); b.z = Math.cos(q) * (R - 1); b.y = y + 1.4; b.yaw = q; const M = b.p(0, 0, 12, 12, { area: "w6", h: 1.6 });
  M.secret("Above the clouds").put("matrixGate", 0, 2, { yaw: 180 }).bytes(8, { ring: 4 }).corners("code_pillar", { s: 0.5, in: 1.2 }).hint("125 floppy disks open this gate. Yes, all of them. I counted twice.", 4, -4, 200);
  // Express pads: beating a boss links that world's terrace with the next one, and the last with the top of the tower
  const pad = (P, u, v, sw, Q, u2, v2, label) => { const [x, z] = Q.at(u2, v2), [cx, cz] = Q.at(0, Q === M ? 2 : -2), yaw = Math.atan2(cx - x, cz - z); P.put("lane", u, v, { yaw: 180, d: { sw: `done${sw}`, boss: sw, label, to: { x, y: Q.y, z, yaw } } }); };
  for (let n = 1; n < 5; n++) { pad(terrace[n], 0, 13, n, terrace[n + 1], 12.2, 12.8, WORLDS[n].name); pad(terrace[n + 1], 12.2, 12.8, n, terrace[n], 0, 13, WORLDS[n - 1].name); }
  pad(terrace[5], 0, 13, 5, M, -4, -0.5, "The top of the tower"); pad(M, -4, -0.5, 5, terrace[5], 0, 13, WORLDS[4].name);
  return b.done();
}
