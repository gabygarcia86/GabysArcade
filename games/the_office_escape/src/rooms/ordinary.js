/*
 * Ordinary rooms, where hardly anything happens, and the two puzzle rooms. Plain rooms use
 * the messages in src/data/messages.js, so a new message shows up here by itself.
 */
import * as THREE from "three";
import { POSTERS, SIGNS } from "../data/messages.js";
import { desk, chatty, dress, wallArt, windows, theme } from "./common.js";
import { boxGeo, cylGeo, mergeGeo, at } from "../world/geometry.js";
import { canvasTexture, drawScreen, panel, signTexture, stickyTexture } from "../core/signs.js";
import { glow } from "../core/materials.js";
import { COMPUTER_COLORS, LEVER_POSITIONS } from "../world/puzzles.js";
import { pick, damp, dampAngle } from "../core/util.js";

const G = (fn) => ({ build: fn });

/** Somewhere near the middle that keeps every door free. */
function middle(r, size = 0.5, spread = 1) {
  for (let i = 0; i < 30; i++) { const x = r.rng.range(-spread, spread) * (i ? 1 : 0.4), z = r.rng.range(-spread, spread) * (i ? 1 : 0.4); if (!r.blocksDoor(x, z, size)) return [x, z]; }
  return [0, 0];
}
function plainRoom(r, power = 0.95, nx = 1, nz = 1) {
  const t = theme(r); r.mood.ambient = 0.46; r.panels(nx, nz, { power, color: t.lamp, reach: 6 }); return t;
}

// ---------- a single chair ----------
const lone_chair = G((r) => {
  plainRoom(r, 1.1); const [x, z] = middle(r, 0.4, 0.5), polite = r.rng.chance(0.75);
  const c = r.rig("chair_office", x, z, { ry: r.rng.range(2, 4.3), colors: { Seat: r.rng.pick(["#2c3038", "#7a2f3a", "#2f5a4a", "#c98a2b"]) } });
  // the sign hangs on the front of the backrest, so it faces whoever the chair faces
  const note = panel(r.own(signTexture(polite ? "I've been expecting you." : "The chair knows what you did.", "paper", 384, 240)), 0.3, 0.19); note.position.set(0, 0.86, -0.12); note.rotation.x = -0.12; c.obj.add(note); note.castShadow = true;
  let yaw = c.obj.rotation.y, stare = 0, squeak = 0, done = false;
  r.tick((dt) => {
    if (!r.here || r.range(x, z) > 3.4) { stare = 0; return; }
    stare += dt; if (stare < 0.7) return; const goal = Math.atan2(r.p.x - x, r.p.z - z), was = yaw; yaw = dampAngle(yaw, goal, 0.9, dt); c.obj.rotation.y = yaw;
    const v = Math.abs(yaw - was) / dt; squeak -= dt; if (v > 0.25 && squeak < 0) { squeak = 1.1; r.sfx("squeak", x, 0.5, z, { vol: 0.45, rate: 0.55 }); }
    if (!done && v < 0.06 && stare > 3) { done = true; r.after(0.8, () => r.sfx("sting", x, 1, z, { vol: 0.35 })); }
  });
  let sits = 0; r.use({ x, y: 0.7, z, size: 0.5, label: "SIT DOWN", on: () => { r.sfx("squeak", x, 0.5, z); r.msg(["The chair declines.", "The chair is not comfortable. The chair is never comfortable.", "It was expecting somebody. It was expecting you to stand.", "Fine. You sit. Nobody enjoys it."][sits++ % 4]); } });
});

// ---------- just a desk ----------
const desk_only = G((r) => {
  plainRoom(r, 1); const [x, z] = middle(r, 0.9, 0.7), text = r.rng.pick(SIGNS); desk(r, x, z, r.rng.pick([0, 0.2, -0.2, Math.PI]), { screen: text, clutter: r.rng.chance(0.4), seat: "#3a4048", ink: "#9fe8ff" });
  if (r.rng.chance(0.5)) r.sign();
});

// ---------- just a poster ----------
const poster_only = G((r) => {
  plainRoom(r, 0.85); const spot = r.lamp(0, 2.3, -1.2, { color: "#fff0d0", power: 0.8, reach: 3.4 }); const n = r.poster(...r.rng.pick(POSTERS), { wall: "N", u: 0, w: 1.05, y: 1.5 });
  if (n) { spot.x = n.x * 0.6; r.use({ x: n.x, y: 1.5, z: n.z, size: 0.6, label: "ADMIRE POSTER", on: () => { r.sfx("clue"); r.msg(pick(["You feel 0.4% more motivated.", "You admire it. It does not admire you back.", "The longer you look, the more it looks like a poster."])); } }); const b = r.wallPoint(n.wall, n.u, 2.2); if (!r.blocksDoor(b.x, b.z, 0.5)) r.prop("couch", b.x, b.z, { ry: b.ry + Math.PI, color: "#4d5a6a", s: 0.85 }); }
});

// ---------- nothing at all ----------
const nothing = G((r) => {
  plainRoom(r, 0.9); r.mood.ambient = 0.5; let t = 0, n = 0; const lines = ["There is nothing here.", "Still nothing.", "You could leave. The nothing won't mind.", "The nothing is starting to like you.", "Congratulations! You've wasted a minute of your life."];
  r.tick((dt) => { if (!r.here) { t = 0; return; } t += dt; if (n < lines.length && t > [5, 14, 26, 42, 60][n]) r.msg(lines[n++]); });
  if (r.rng.chance(0.3)) r.sign("This page intentionally left blank.", { style: "paper", w: 0.5 });
});

// ---------- one strange sign ----------
const sign_room = G((r) => {
  plainRoom(r, 0.95); const big = r.rng.chance(0.55), text = r.rng.pick(SIGNS);
  if (big) { const n = r.sign(text, { wall: "N", u: 0, w: 2.3, y: 1.45, style: r.rng.pick(["plate", "notice", "caution", "brass"]) }); if (!n) r.sign(text, { w: 1.4 }); }
  else { const [x, z] = middle(r, 0.4, 0.4), face = Math.atan2(r.doors[0].x - x, r.doors[0].z - z), o = new THREE.Group(); const m = panel(r.own(signTexture(text, r.rng.pick(["plate", "notice", "paper"]))), 0.96, 0.6); m.position.set(0, 1.32, 0.03); o.add(m); const post = r.mesh(mergeGeo([at(cylGeo(0.03, 0.03, 1.1, "#3a3f46", "metal", 12), 0, 0.55, 0), at(cylGeo(0.26, 0.28, 0.05, "#3a3f46", "metal", 24), 0, 0.025, 0), at(boxGeo(1.02, 0.66, 0.035, "#2a2e34", "plastic"), 0, 1.32, 0)]), 0, 0, 0); o.add(post); o.position.set(x, 0, z); o.rotation.y = face; r.add(o); r.round(x, z, 0.3, 1.6); r.use({ x, y: 1.3, z, size: 0.6, label: "TURN SIGN", on: () => { o.rotation.y += Math.PI; r.sfx("creak", x, 1, z); r.msg(Math.cos(o.rotation.y - face) < 0 ? "The back says nothing. It says it very firmly." : text); } }); }
});

// ---------- storage ----------
const storage = G((r) => {
  r.look({ floor: { tex: "concrete", color: "#9a9c98" }, wall: { tex: "plaster", color: "#c9c5b6", bands: [{ y0: 0, y1: 1.1, color: "#8c9388" }] }, skirt: "#4a4e4a" }); r.mood.ambient = 0.36; r.floorSound = "hard"; r.panels(1, 2, { power: 0.7, color: "#f2f4dc" }); r.flicker(0.004);
  const rng = r.rng; for (let i = 0; i < 4; i++) { const s = r.freeWall(1.5, { y: 0.5 }); if (!s) break; const p = r.wallPoint(s.wall, s.u, 0.3); r.claims.push({ wall: s.wall, u: s.u, w: 1.4 }); if (!r.blocksDoor(p.x, p.z, 0.8)) r.prop("shelf_metal", p.x, p.z, { ry: p.ry }); }
  for (let i = 0; i < 7; i++) { const x = rng.range(-2.6, 2.6), z = rng.range(-3.1, 3.1); if (r.blocksDoor(x, z, 0.45) || !r.free(x, z, 0.42)) continue; const ry = rng.range(0, 3); const b = r.prop("cardboard_box", x, z, { ry, s: rng.range(0.8, 1.1) }); b.kids = []; if (rng.chance(0.45)) b.kids.push(r.prop("cardboard_box", x + 0.03, z, { y: 0.6 * b.s, ry: ry + rng.range(-0.4, 0.4), s: b.s * 0.8, solid: false })); else if (rng.chance(0.5)) b.kids.push(r.prop(rng.pick(["duck", "binders", "toy_blocks", "crt_retro", "plant_small"]), x, z, { y: 0.6 * b.s, ry: rng.range(0, 6), s: 0.8, solid: false })); }
  r.sign(pick(["Storage. Contains: storage.", "Boxes are for boxing. Not for living in. Kevin.", "Everything here is inventory. Including you."]), { style: "notice" }); dress(r, 1, ["shelf_metal", "filing_cabinet"]);
});

// ---------- utility room ----------
const utility = G((r) => {
  r.look({ floor: { tex: "concrete", color: "#868b8c" }, wall: { tex: "concrete", color: "#a9aca6", bands: [{ y0: 0, y1: 1.2, color: "#b3762f" }, { y0: 1.2, y1: 1.28, color: "#2a2a2a" }] }, skirt: "#3a3a3a", ceil: { tex: "concrete", color: "#9a9d9a" } }); r.mood.ambient = 0.34; r.floorSound = "hard"; r.panels(2, 1, { power: 0.85, color: "#ffefcc" }); r.loop("machine", 0, 1, -2, { vol: 0.3 });
  const racks = [-2.4, -1.5, 1.5, 2.4].map((x) => r.prop("server_rack", x, -3.3, {})); for (const z of [-1.9, 0.1]) r.prop("duct", -3.2, z, { y: 2.75, ry: Math.PI / 2 }); for (let i = 0; i < 3; i++) { const p = r.mesh(cylGeo(0.06, 0.06, 7.6, ["#c2452d", "#3f7fb0", "#c9a24a"][i], "metal", 12), 3.62 - i * 0.2, 2.9, 0); p.rotation.x = Math.PI / 2; }
  // a breaker that makes everybody upstairs complain
  const s = r.freeWall(0.9, { y: 1.4, reach: false }); if (s) { const p = r.wallPoint(s.wall, s.u, 0.06); r.claims.push({ wall: s.wall, u: s.u, w: 0.9 }); const box = r.mesh(mergeGeo([at(boxGeo(0.62, 0.86, 0.12, "#8c9496", "metal"), 0, 0, 0), at(boxGeo(0.5, 0.72, 0.02, "#5a6264", "metal"), 0, 0, 0.065)]), p.x, 1.45, p.z); box.rotation.y = p.ry; const h = r.mesh(boxGeo(0.1, 0.26, 0.1, "#d8402f", "gloss"), 0, 0.08, 0.11); box.add(h); let on = true, busy = false; r.use({ x: p.x, y: 1.45, z: p.z, size: 0.45, label: "PULL SWITCH", when: () => !busy, on: () => { busy = true; on = false; r.sfx("click", p.x, 1.4, p.z); r.after(0.15, () => { r.setLevel(0.05); r.sfx("buzz", 0, 2, 0); r.burst("spark", p.x, 1.4, p.z, 16); }); r.after(1.4, () => r.say(null, pick(["HEY! I was about to save that!", "Who turned off the Tuesday?", "Finally. A break."]), { name: "Somebody upstairs", voice: "pa" })); r.after(4, () => { on = true; r.setLevel(1); r.sfx("ding", 0, 2, 0); busy = false; }); } }); r.tick((dt) => { h.position.y = damp(h.position.y, on ? 0.08 : -0.12, 14, dt); }); }
  const led = racks.filter((k) => !k.gone).slice(0, 4).map((k) => r.mesh(new THREE.SphereGeometry(0.02, 8, 6), k.x + 0.2, 1.75, k.z + 0.5, glow("#5dff9a", 2), false)); r.every(0.3, 0.9, () => { const l = pick(led); if (l) l.material = glow(pick(["#5dff9a", "#ff5a4a", "#ffc24a"]), 2); });
  r.sign("Do not switch anything off. Do not switch anything on.", { style: "caution" }); dress(r, 2, ["extinguisher", "shelf_metal", "trash_bin"]);
});

// ---------- break room ----------
const break_room = G((r) => {
  r.look({ floor: { tex: "tiles", color: "#c9cfc6" }, wall: { tex: "plaster", color: "#f0e8d4", bands: [{ y0: 0, y1: 1, color: "#6ba58c" }], rails: [[1, 0.06, 0.03, "#f7f2e4", "plastic"]] }, skirt: "#4a6a5a" }); r.mood.ambient = 0.46; r.floorSound = "hard"; r.panels(2, 2, { power: 0.75 }); r.loop("hum", 2.8, 1, -3.3, { vol: 0.25 });
  r.prop("kitchen_counter", -2.2, -3.6, {}); r.prop("fridge", -0.2, -3.55, {}); r.prop("vending_machine", 2.2, -3.5, { color: r.rng.pick(["#c83a3a", "#2f6fc0", "#3a9a5a"]) }); r.prop("water_cooler", 3.5, -3.6, {}); r.prop("mug", -2.7, -3.5, { y: 0.92 }); r.prop("sink", 4.05, 3.2, { ry: -Math.PI / 2 });
  const [tx, tz] = [0.3, 0.3]; r.prop("round_table", tx, tz, {}); for (let i = 0; i < 4; i++) { const a = i * 1.57 + 0.6; r.prop("chair_plain", tx + Math.sin(a) * 1.02, tz + Math.cos(a) * 1.02, { ry: a + Math.PI + r.rng.range(-0.2, 0.2), color: r.rng.pick(["#d8573f", "#e7b93c", "#4f9a8a"]) }); }
  const a = r.person(r.rng.int(0, 9), { x: -2.0, z: -2.5, ry: 0.4 }); a.title = "Colleague on break"; chatty(r, a, ["I've been on break since March. Nobody has checked.", "The coffee machine and I aren't speaking.", "Somebody ate my lunch. It was me. I'm furious.", "If you find the exit, don't tell the boss. He'd have it carpeted."]);
  r.sign(r.rng.pick(["Your mother doesn't work here. She quit. Wash your mug.", "The microwave is not a filing system."]), { style: "paper", w: 0.6 }); windows(r, "E", 1); wallArt(r, 1, 0);
});

// ---------- puzzle: four old computers, started in the right order ----------
const INK = ["#ff6a5c", "#63b4ff", "#62f090", "#ffd75a"], CASE = ["#c9483f", "#3f74b8", "#3f9a62", "#d9a935"];
const solved = (r, text) => { const g = r.game, P = r.node.puzzle, e = r.world.data.edges[P.edge]; g.run.flags.add(P.flag); g.progress(); g.save(); g.audio.play("tada"); r.after(1.2, () => r.sfx("unlock")); r.msg(`${text} Door ${e.number} unlocks.`, 5); };

const puzzle_computers = G((r) => {
  r.look({ floor: { tex: "carpet", color: "#5c5a4c" }, wall: { tex: "plaster", color: "#d8cfb4", bands: [{ y0: 0, y1: 1, color: "#8a7a58" }, { y0: 1.08, y1: 1.14, color: "#b5562f" }] }, skirt: "#4a3d2a" }); r.mood.ambient = 0.32; r.panels(2, 1, { power: 0.75, color: "#ffe9c4" }); r.loop("hum", 0, 1, -2.5, { vol: 0.3 });
  const P = r.node.puzzle || { order: [0, 1, 2, 3], flag: "none" }, flags = r.game.run.flags; let step = flags.has(P.flag) ? 4 : 0, bad = 0; const units = [];
  COMPUTER_COLORS.forEach((name, i) => {
    const x = -3 + i * 2, z = -2.7; r.prop("desk_retro", x, z, { plain: true, top: false, keep: true }); r.rig("crt_retro", x, z - 0.05, { y: 0.76, colors: { Case: "#d9d2bc" }, solid: false });
    const tex = r.own(canvasTexture(512, 384, () => {})), m = panel(tex, 0.335, 0.235, { glow: 1.15 }); m.position.set(x - 0.04, 0.76 + 0.3, z - 0.05 + 0.212); r.add(m); 
    r.mesh(mergeGeo([at(boxGeo(0.56, 0.05, 0.02, CASE[i], "gloss"), 0, 0.52, 0.22), at(boxGeo(0.62, 0.012, 0.52, CASE[i], "plastic"), 0, 0.004, 0.0)]), x, 0.76, z - 0.05, undefined, false);
    const label = panel(r.own(signTexture(name, "plate", 256, 96)), 0.34, 0.13); label.position.set(x, 0.55, z + 0.375); r.add(label); const l = r.lamp(x, 1.2, z + 0.6, { color: INK[i], power: 0.55, reach: 2.2, bake: false }); l.on = 0;
    units.push({ i, tex, l, on: false }); r.use({ x, y: 1.06, z: z + 0.1, size: 0.42, label: `START ${name} COMPUTER`, when: () => step < 4 && !units[i].on && !bad, on: () => press(i) });
  });
  const draw = (u) => u.tex.redraw((g, w, h) => drawScreen(g, w, h, bad ? "WRONG ORDER\n\n*beep of shame*" : step >= 4 ? "ALL SYSTEMS\nNOMINAL\n\nDOOR RELEASED" : u.on ? "BOOTED OK\n\nwaiting for\nfriends..." : "OFF-ish\n\npress to boot", { color: INK[u.i], bg: u.on || step >= 4 ? "#0c1812" : "#060908" })), all = () => units.forEach((u) => { draw(u); u.l.on = bad ? 0.2 : u.on || step >= 4 ? 1 : 0; });
  const press = (i) => { const x = -3 + i * 2; r.sfx("modem", x, 1, -2.7, { vol: 0.35 }); r.sfx("digit", x, 1, -2.7); units[i].on = true; if (P.order[step] === i) { step++; if (step === 4) solved(r, "The old machines agree on something."); } else { r.sfx("error", x, 1, -2.7); bad = 1; step = 0; r.after(1.6, () => { bad = 0; units.forEach((u) => (u.on = false)); all(); }); if (!flags.has(`hint_${P.flag}`)) { flags.add(`hint_${P.flag}`); r.msg("Wrong order. Somebody from IT must have written the right one down."); } } all(); }; all();
  r.hang(panel(r.own(stickyTexture("Boot order matters.\nAsk IT. No, not \"it\". I.T.")), 0.34, 0.34), 0.34, 0.34, { y: 1.5 }); r.poster("Legacy", "If it ain't broke, it's about to be."); dress(r, 3, ["filing_cabinet", "shelf_metal", "trash_bin", "plant"]); r.prop("chair_plain", 0.2, -1.3, { ry: 0.3 });
});

// ---------- puzzle: the machine with three levers ----------
const puzzle_levers = G((r) => {
  r.look({ floor: { tex: "concrete", color: "#80858a" }, wall: { tex: "plaster", color: "#b7bfc4", bands: [{ y0: 0, y1: 1.2, color: "#4f6470" }, { y0: 1.2, y1: 1.27, color: "#f2c14e" }] }, skirt: "#2a3238" }); r.mood.ambient = 0.32; r.floorSound = "hard"; r.panels(2, 1, { power: 0.8, color: "#eef6ff" }); r.loop("machine", 0, 1, -3, { vol: 0.35 });
  const P = r.node.puzzle || { target: [0, 1, 2], flag: "none" }, flags = r.game.run.flags, m = r.rig("lever_machine", 0, -3.2, { s: 1.15 }), names = ["RED", "BLUE", "YELLOW"], set = flags.has(P.flag) ? P.target.slice() : (r.state.set ||= [1, 1, 1]), now = set.slice(); let done = flags.has(P.flag), shake = 0;
  const bulbs = names.map((_, i) => r.mesh(new THREE.SphereGeometry(0.05, 14, 10), (i - 1) * 0.5175, 2.42, -2.72, glow("#5a2018", 1), false)); const lit = () => bulbs.forEach((b) => (b.material = done ? glow("#62f090", 2.6) : glow("#5a2018", 1))); lit();
  names.forEach((n, i) => { const x = (i - 1) * 0.5175; const tag = panel(r.own(signTexture(n, "plate", 192, 80)), 0.26, 0.108); tag.position.set(x, 1.12, -2.68); r.add(tag); r.use({ x, y: 0.8, z: -2.5, size: 0.28, range: 2, label: () => `${n} LEVER: ${LEVER_POSITIONS[set[i]]}`, when: () => !done, on: () => { set[i] = (set[i] + 1) % 3; r.sfx("thud", x, 0.8, -2.6, { rate: 1.5, vol: 0.5 }); r.sfx("click", x, 0.8, -2.6); r.burst("smoke", x, 1.4, -2.6, 2); r.hush = (r.hush || 0) + 1; const k = r.hush; r.after(0.9, () => { if (k === r.hush) check(); }); } }); });
  const check = () => { if (done) return; if (P.target.every((v, i) => v === set[i])) { done = true; lit(); shake = 1.6; r.game.player.shake = 0.3; r.burst("smoke", 0, 2.2, -3, 24); solved(r, "The machine does whatever it does."); } else { shake = 0.5; r.sfx(pick(["fart", "buzz"]), 0, 1.4, -3, { vol: 0.6 }); r.burst("darksmoke", 0, 2.1, -3, 6); } };
  r.tick((dt, t) => { shake = Math.max(0, shake - dt); m.obj.position.x = Math.sin(t * 60) * 0.012 * Math.min(1, shake * 2); for (let i = 0; i < 3; i++) { now[i] = damp(now[i], set[i], 12, dt); m.parts[`Lever${i}`].rotation.x = (now[i] - 1) * 0.6; } });
  r.sign("Nobody knows what this does. It's load-bearing.", { style: "caution", w: 0.9 }); r.prop("crt_retro", 2.9, -3.2, { y: 0.76 }); r.prop("desk_retro", 2.9, -3.2, { top: false }); r.prop("chair_plain", 2.8, -2.3, { ry: 3.3 }); dress(r, 3, ["server_rack", "shelf_metal", "extinguisher", "cardboard_box"]);
});

export default { lone_chair, desk_only, poster_only, nothing, sign_room, storage, utility, break_room, puzzle_computers, puzzle_levers };
