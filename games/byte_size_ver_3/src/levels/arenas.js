/* Boss arenas. The fight happens around 0, 0, 0; src/game/bosses.js knows what stands where. */
import { Builder } from "./builder.js";
const ring = (b, R, n, fn) => { for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; fn(Math.sin(a) * R, Math.cos(a) * R, (a * 180) / Math.PI, i); } };
const arena = (o, R, h = 4) => { const b = new Builder({ boss: true, music: "boss", depth: 18, arcs: false, spawnAt: [0, -R + 3], ...o }); b.z = -R; const P = b.p(0, 0, R * 2, R * 2, { round: 1, h }); b.floor = P; b.R = R; ring(b, R - 0.35, Math.round(R * 1.9), (x, z, yaw) => b.box(x, 0, z, 3.4, 0.6, 1.1, (yaw * Math.PI) / 180, { wall: true, tint: "rail" })); return b; };

export function trojan() { // four capacitors: a charging horse can't stop for them
  const b = arena({ id: "b1", bossId: 1, name: "The Trojan Horse", area: "w1", mood: "corrupt", intro: "A gift! How nice. Why is it growling?" }, 17), P = b.floor;
  for (const [u, v] of [[8, 8], [-8, 8], [8, -8], [-8, -8]]) P.prop("capacitor", u, v, { s: 1.5 });
  ring(b, 24, 8, (x, z, yaw, i) => b.scenery(i % 2 ? "capacitor" : "chip", x, -3 - (i % 3), z, 3, yaw)); P.item("heart", 13, 0).item("energy", -13, 0).item("shield", 0, 13.4); return b.done();
}
export function scam() { // islands around a floor, with cover
  const b = arena({ id: "b2", bossId: 2, name: "The Email Scam", area: "w2", mood: "night", intro: "You have 1 new message. And 9,999 old ones." }, 17), P = b.floor;
  ring(b, 9.5, 4, (x, z, yaw) => P.prop("ram_stick", -x, z, { s: 0.9, yaw: 90 - yaw })); ring(b, 26, 8, (x, z, yaw) => b.scenery("memory_tower", x, -4, z, 2, yaw)); P.item("heart", 0, 13).item("energy", 13, 0).item("shield", -13, 0); return b.done();
}
export function beast() { // three color pads: the beast takes the shape of the lit one
  const b = arena({ id: "b3", bossId: 3, name: "The Binary Beast", area: "w3", intro: "01000111 01110010 01110010. That means Grrr." }, 18), P = b.floor;
  for (const [u, v] of [[0, 9], [9, -5], [-9, -5]]) P.solid(u, v, 5, 5, 1.2, { look: { k: "slab" }, tint: "light" });
  ring(b, 26, 9, (x, z, yaw, i) => b.scenery(i % 3 ? "crystal" : "poly_tree", x, -3, z, 4, yaw)); P.item("heart", 0, 9, 2).item("energy", 9, -5, 2).item("shield", -9, -5, 2); return b.done();
}
export function hiv() { // two halves of the floor take turns, with fixed pillars between them
  const b = arena({ id: "b4", bossId: 4, name: "H.I.V.", area: "w4", mood: "corrupt", intro: "Hacker-Invaded Virus. It hacked its own name tag." }, 18), P = b.floor;
  for (const [u, v] of [[10, 0], [-10, 0], [0, 10], [0, -8]]) P.solid(u, v, 3.4, 3.4, 1.5, { look: { k: "slab" }, tint: "light" });
  ring(b, 27, 8, (x, z, yaw, i) => b.scenery(i % 2 ? "clock_tower" : "furnace", x, -5, z, i % 2 ? 1.6 : 3, yaw)); P.item("heart", 10, 0, 2.3).item("energy", -10, 0, 2.3).item("shield", 0, 10, 2.3); return b.done();
}
export function corruptor() { // one corner from every world
  const b = arena({ id: "b5", bossId: 5, name: "The Master Corruptor", area: "w5", mood: "final", music: "final", intro: "So this is who's been using all the bandwidth." }, 22, 6), P = b.floor;
  P.prop("capacitor", 11, 11, { s: 1.6 }).prop("capacitor", 14, 6, { s: 1.2 }).prop("ram_stick", -11, 11, { yaw: 45 }).prop("ram_stick", -14, 5, { yaw: 80, s: 0.8 });
  P.solid(12, -10, 5, 5, 1.3, { area: "w3", look: { k: "slab" } }); P.solid(-12, -10, 5, 5, 1.3, { area: "w4", look: { k: "slab" } });
  ring(b, 32, 10, (x, z, yaw, i) => b.scenery(["server_rack", "far_tower"][i % 2], x, -8, z, i % 2 ? 1.4 : 3, yaw)); P.item("heart", 12, -10, 2.1).item("heart", -12, -10, 2.1).item("energy", 11, 6).item("shield", -9, 8); return b.done();
}
