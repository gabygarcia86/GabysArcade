/* Every shot leaves the tip of the gun and still hits what it did before: node tests/guns.mjs
 * Compares the start of each shot with the gun in the art, then tries enemies at arm's length, walls beside Byte, crates and buttons. */
import { build } from "../js/kit.js";
import { Stage, STILL } from "../js/stage.js";
import { createFoe } from "../js/enemies.js";
import { testLoad } from "../js/save.js";
import { gunTip } from "../js/shots.js";
import { WEAPONS } from "../js/data.js";
import { HEROES } from "../art_source/sprite_stacker/pipeline/heroes.mjs";
let bad = 0; const ok = (v, text) => { if (!v) bad++; console.log(`${v ? "ok " : "BAD"} ${text}`); }, few = (l) => (l.length ? `: ${l.length} wrong, ${l.slice(0, 6).join(" | ")}` : "");
const level = (f = () => {}) => build({ id: "test", world: 1, seed: 3 }, (k) => { k.size(28, 28, 12).use("gpu_board", "gpu_core", "gpu_fins").floor(2, 2, 24, 24, 3, "gpu_board", 2); k.at(14, 14); f(k); }, {});
const stage = (form, gun, lv, x = 14, y = 14) => { const s = new Stage(lv, testLoad(4, { hearts: 99, maxHearts: 99, shield: 0 })), p = s.p; Object.assign(p, { x, y, form, weapon: gun, weapons: [0, 1, 2, 3, 4], energy: 999, calm: null }); s.step(STILL); return s; };
const plain = level(), TURN = Math.PI / 4;

// The art: the end of the glowing barrel, in cells (32 voxels) from the point where the model stands
let l = [];
HEROES.forEach((h, form) => {
  const v = [...h.parts.find((q) => q.name === "gun_glow").v.keys()].map((k) => k.split(",").map(Number)), end = Math.max(...v.map((q) => q[1])), e = v.filter((q) => q[1] === end), mid = (i) => e.reduce((n, q) => n + q[i] + 0.5, 0) / e.length;
  const t = gunTip({ x: 0, y: 0, z: 0, form }, 0), art = [(end + 1 - h.anchor[1]) / 32, (mid(0) - h.anchor[0]) / 32, mid(2) / 32], off = [t.x - art[0], -t.y - art[1], t.z - art[2]];
  if (off.some((q) => Math.abs(q) > 0.05)) l.push(`${h.name} ${off.map((q) => q.toFixed(3))}`);
});
ok(!l.length, `the tip of the gun matches the models of all ${HEROES.length} forms${few(l)}`);

l = []; let n = 0;
for (let form = 0; form < 6; form++) for (let gun = 0; gun < 5; gun++) for (let k = 0; k < 16; k++) for (const how of ["stand", "run", "jump"]) {
  const s = stage(form, gun, plain), a = (k * Math.PI) / 8 + 0.01, aim = { x: Math.cos(a), y: Math.sin(a) }; let at = null; s.on = (e, d) => { if (e === "shot") at = d; };
  if (how === "jump") for (let i = 0; i < 8; i++) s.step({ ...STILL, jump: true, jumpP: !i }); s.step({ ...STILL, mx: how === "run" ? 1 : 0, fire: true, aim }); n++;
  const t = gunTip(s.p); if (!at || Math.hypot(at.x - t.x, at.y - t.y, at.z - t.z) > 0.02) l.push([form, gun, k, how]);
}
ok(!l.length, `${n} shots start at the tip of the gun, standing, running and jumping${few(l)}`);

// Without being pushed, frozen in place: the shot alone has to find the enemy
const hits = (s, f, a, ticks = 90) => { s.foes = [f]; Object.assign(f, { hp: 500, max: 500 }); const at = { x: f.x, y: f.y, z: f.z }; for (let i = 0; i < ticks; i++) { Object.assign(f, at); s.p.inv = 9; s.step({ ...STILL, fire: !i, aim: a === null ? null : { x: Math.cos(a), y: Math.sin(a) } }); if (f.hp < 500) return true; } return false; };
l = []; n = 0;
for (const type of ["byte_bug", "dead_pixel", "virus", "fan_bat"]) for (const form of [0, 5]) for (let gun = 0; gun < 5; gun++) for (let k = 0; k < 16; k++) for (const d of [0.25, 0.4, 0.6, 0.9, 1.5, 4]) for (const mouse of [true, false]) {
  const s = stage(form, gun, plain), a = (k * Math.PI) / 8; s.p.aim = a; n++; if (!hits(s, createFoe(type, 14 + Math.cos(a) * d, 14 + Math.sin(a) * d, 3, {}), mouse ? a : null)) l.push([type, form, WEAPONS[gun].id, k, d, mouse]);
}
ok(!l.length, `${n} shots hit enemies from arm's length to 4 cells away${few(l)}`);

// In a passage one cell wide the gun may touch the wall, but the shot still flies down the middle
const hall = level((k) => { k.at(14, 14); }); l = []; n = 0;
for (const form of [0, 3, 5]) for (let gun = 0; gun < 5; gun++) for (let k = 0; k < 4; k++) for (const shift of [-0.2, 0, 0.2]) {
  const a = k * 2 * TURN, cx = Math.round(Math.cos(a)), cy = Math.round(Math.sin(a)), s = stage(form, gun, hall, 14.5 + Math.abs(cy) * shift, 14.5 + Math.abs(cx) * shift);
  for (const q of [-1, 1]) s.world.addBox(cx ? { x0: 8, x1: 21, y0: 14.5 + q - 0.5, y1: 14.5 + q + 0.5, z0: 3, z1: 6 } : { y0: 8, y1: 21, x0: 14.5 + q - 0.5, x1: 14.5 + q + 0.5, z0: 3, z1: 6 });
  n++; if (!hits(s, createFoe("byte_bug", 14.5 + cx * 3, 14.5 + cy * 3, 3, {}), a)) l.push([form, gun, k, shift]);
}
ok(!l.length, `${n} shots fly through a passage one cell wide${few(l)}`);

// Crates and buttons straight ahead, without an enemy to aim at
l = []; n = 0;
for (const kind of ["crate", "button"]) for (const form of [0, 5]) for (let gun = 0; gun < 5; gun++) for (let k = 0; k < 4; k++) for (const d of [1, 2, 3]) {
  const a = k * 2 * TURN, s = stage(form, gun, plain, 14.5, 14.5), x = 14.5 + Math.round(Math.cos(a)) * d, y = 14.5 + Math.round(Math.sin(a)) * d; let hit = false;
  s.add(kind === "crate" ? { kind, type: "bit", x, y, z: 3 } : { kind, color: "red", id: "b", shot: true, x, y, z: 3 }); const o = s.things.at(-1); if (!o) { l.push([kind, "missing"]); continue; }
  s.p.aim = a; for (let i = 0; i < 60 && !hit; i++) { s.step({ ...STILL, fire: !i }); hit = !!(o.gone || o.down || o.flash || o.hp < (o.max ?? 0)) || !s.things.includes(o); } n++; if (!hit) l.push([kind, form, gun, k, d]);
}
ok(!l.length, `${n} shots hit crates and buttons straight ahead${few(l)}`);
console.log(bad ? `${bad} to look at.` : "The gun works."); process.exit(bad ? 1 : 0);
