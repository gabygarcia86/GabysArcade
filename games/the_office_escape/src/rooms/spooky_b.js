/* Spooky rooms, part two. */
import * as THREE from "three";
import { desk, sitter, chatty, dress, wallArt, windows } from "./common.js";
import { crowd, over } from "./kit.js";
import { gloom } from "./spooky_a.js";
import { boxGeo, cylGeo, mergeGeo, at, dressGeometry } from "../world/geometry.js";
import { canvasTexture, panel, signTexture } from "../core/signs.js";
import { glow, materials } from "../core/materials.js";
import { instantiate } from "../core/assets.js";
import { look } from "../actors/actor.js";
import { pick, rand, clamp, smooth, damp, dampAngle } from "../core/util.js";

const G = (fn) => ({ build: fn });
/** A pair of glowing eyes that blink. */
function eyePair(r, size = 0.05, color = "#ffe27a", gap = 2.2) {
  const g = new THREE.Group(); g.userData = { open: 1, blink: rand(1, 5) };
  for (const s of [-1, 1]) { const e = new THREE.Mesh(r.eyeGeo ||= new THREE.SphereGeometry(1, 14, 10), glow(color, 2.2)); e.scale.setScalar(size); e.position.x = (s * size * gap) / 1; g.add(e); const p = new THREE.Mesh(r.eyeGeo, glow("#150806", 1)); p.scale.setScalar(size * 0.45); p.position.set(s * size * gap, 0, size * 0.72); g.add(p); }
  r.add(g);
  r.tick((dt) => { const u = g.userData; u.blink -= dt; if (u.blink < -0.13) u.blink = rand(2, 6); g.scale.set(1, Math.max(0.02, u.open * (u.blink < 0 ? 0.08 : 1.2)), 1); });
  return g;
}

// ---------- 14. The Emergency Lockdown ----------
const lockdown = G((r) => {
  r.look({ floor: { tex: "carpet", color: "#6a727c" }, wall: { tex: "plaster", color: "#dcdcd6", bands: [{ y0: 0, y1: 0.9, color: "#a8b0b4" }, { y0: 1.02, y1: 1.1, color: "#d8402f" }] }, skirt: "#3a3f46" });
  gloom(r, { ambient: 0.36, color: "#ffffff", env: 0.36, key: 0.6, keyColor: "#fff2e2", fog: 0.012 }); r.panels(2, 2, { power: 0.8 });
  const ds = [desk(r, -3, -2.6, 0.1), desk(r, 3, -2.6, -0.1), desk(r, 3, 2.7, Math.PI)], a = sitter(r, ds[0], 4), b = r.person(9, { x: 1.2, z: -0.4, ry: 2 }); a.title = "Calm employee"; b.title = "Less calm employee";
  const beacons = [[-4.6, -4.1], [4.6, -4.1], [4.6, 4.1], [-4.6, 4.1]].map(([x, z]) => { r.mesh(cylGeo(0.09, 0.11, 0.07, "#22262c", "plastic", 16), x, 2.45, z); const m = r.mesh(new THREE.SphereGeometry(0.09, 16, 10), x, 2.53, z, glow("#5a1512", 1), false); const l = r.lamp(x * 0.9, 2.3, z * 0.9, { color: "#ff2a1c", power: 1.6, reach: 8, bake: false }); l.on = 0; l.boost = 2; return { m, l }; });
  const red = glow("#ff3a24", 3), off = glow("#5a1512", 1); let left = 0;
  const why = ["Emergency lockdown. Reason: somebody microwaved fish.", "Emergency lockdown. Reason: the good pen is missing.", "Emergency lockdown. Reason: Kevin tried to leave at four fifty-nine."];
  const start = () => { if (left > 0) return; left = 11; r.state.done = 1; r.sealed = "LOCKDOWN. The doors are sealed. Please remain productive."; r.sfx("shutter", 0, 1.5, 0); r.sfx("alarm", 0, 2, 0); r.game.player.shake = 0.5; const w = r.world; if (w.link) { w.link.edge.goal = 0; } r.after(0.9, () => r.say(null, pick(why), { name: "Building", voice: "pa" })); b.pose = "scream"; r.after(2.4, () => r.say(b, "WE'RE ALL GOING TO MISS LUNCH!")); r.after(6, () => r.say(a, "This happens every Tuesday.")); };
  r.onEnter(() => { if (!r.state.done) r.after(2.2, start); });
  r.tick((dt, t) => {
    if (left <= 0) return; left -= dt; const on = left > 0; r.setLevel(on ? 0.22 : 1); r.mood.keyColor = on ? "#ff6a50" : "#fff2e2"; r.mood.fogColor = on ? "#2a0806" : "#141a2a";
    beacons.forEach((q, i) => { const k = on ? Math.max(0, Math.sin(t * 5 + i * 1.57)) : 0; q.l.on = k; q.m.material = k > 0.4 ? red : off; }); if (Math.floor(t / 2.2) !== Math.floor((t - dt) / 2.2) && on) r.sfx("alarm", 0, 2, 0, { vol: 0.6 });
    if (!on) { r.sealed = null; r.sfx("unlock", 0, 1.5, 0); r.sfx("chime", 0, 2, 0); r.say(null, "Lockdown over. Thank you for panicking.", { name: "Building", voice: "pa" }); b.pose = "stand"; }
  });
  const bx = r.freeWall(0.5); if (bx) { const p = r.wallPoint(bx.wall, bx.u, 0.04); r.claims.push({ wall: bx.wall, u: bx.u, w: 0.6 }); const m = r.mesh(mergeGeo([at(boxGeo(0.28, 0.28, 0.08, "#f2c230", "plastic"), 0, 0, 0), at(cylGeo(0.09, 0.09, 0.06, "#d8402f", "gloss", 20), 0, 0, 0.06, 0, 1.5708)]), p.x, 1.3, p.z); m.rotation.y = p.ry; r.use({ x: p.x, y: 1.3, z: p.z, size: 0.3, label: "PRESS BIG RED BUTTON", on: () => { r.sfx("click", p.x, 1.3, p.z); start(); } }); }
  chatty(r, b, ["Is it over? Is it EVER over?", "I hid under my desk. It was full."]); chatty(r, a, ["The doors open again. They always open again. Coffee?", "Last week it was the stapler. Stapler's fine."]);
  r.sign("In case of emergency, look busy.", { style: "caution", w: 0.85 }); wallArt(r, 1, 1); dress(r, 3);
});

// ---------- 15. The Toy Department ----------
const toy_department = G((r) => {
  r.look({ floor: { tex: "carpet", color: "#7a4a6a" }, wall: { tex: "plaster", color: "#b9c8d8", bands: [{ y0: 0, y1: 0.9, color: "#c98a9a" }, { y0: 0.95, y1: 1.02, color: "#f2d06a" }] }, skirt: "#4a2c42" });
  gloom(r, { ambient: 0.27, color: "#f0dcf0", keyColor: "#ffe0e8" }); r.panels(2, 2, { power: 0.5, color: "#ffe4e0" }); r.flicker(0.004); r.onEnter(() => r.sfx("musicbox", 0, 1.2, -3, { vol: 0.5 })); r.every(9, 15, () => { if (r.here) r.sfx("musicbox", 0, 1.2, -3, { vol: 0.4, rate: rand(0.75, 1) }); });
  for (const [x, z, ry] of [[-5, -2.6, 1.57], [-5, 2.4, 1.57], [5, -2.6, -1.57], [5, 2.4, -1.57], [-2.9, -4.5, 0], [2.9, -4.5, 0]]) { r.prop("shelf_metal", x, z, { ry }); }
  const toy = (n, x, z, o = {}) => r.prop(n, x, z, { solid: false, ...o }); for (const [x, z, n, s] of [[-2.2, -1, "toy_robot", 1.6], [2.6, 1.4, "toy_robot", 1.2], [3.2, 3.6, "toy_blocks", 1.6], [-3.4, 3.8, "toy_blocks", 2], [3.6, -3.2, "duck", 0.9], [-3.6, -3.4, "duck", 0.6], [-1.6, 3.2, "inflatable_flamingo", 0.8]]) toy(n, x, z, { s, ry: rand(0, 6) });
  desk(r, 0, -2.6, 0, { clutter: false, plain: true });
  // a little train that never stops
  const R1 = 2.15, rail = r.mesh(mergeGeo([dressGeometry(new THREE.TorusGeometry(R1 - 0.07, 0.012, 6, 60).rotateX(Math.PI / 2), "#9aa1a9", "metal"), dressGeometry(new THREE.TorusGeometry(R1 + 0.07, 0.012, 6, 60).rotateX(Math.PI / 2), "#9aa1a9", "metal"), ...Array.from({ length: 36 }, (_, i) => at(boxGeo(0.26, 0.012, 0.05, "#7c4f2b", "wood"), Math.cos((i / 36) * 6.283) * R1, 0.006, Math.sin((i / 36) * 6.283) * R1, -(i / 36) * 6.283))]), 0, 0.01, 0.9, undefined, false); void rail;
  const train = r.rig("toy_train", 0, 0, { solid: false }); let tu = 0; r.tick((dt) => { tu += dt * 0.55; train.obj.position.set(Math.cos(tu) * R1, 0.02, 0.9 + Math.sin(tu) * R1); train.obj.rotation.y = -tu; if (Math.random() < dt * 3) r.burst("smoke", train.obj.position.x, 0.4, train.obj.position.z, 1, { size: [0.05, 0.1] }); }); r.loop("wheel", 0, 0.2, 0.9, { vol: 0.12 });
  // and the bear
  const b = r.actor("bear", { x: 0, y: 0.75, z: -2.6, scale: 1.15, solid: false }); b.title = "Mr. Buttons"; b.lookAt = "player"; b.neck = 0.8; const places = [[0, 0.75, -2.6], [-4.0, 0, 0], [4.1, 0, 0.2], [-2.0, 0, 3.9], [2.1, 0, 4.1], [0, 0, 0.9], [-3.1, 0, -2.4], [3.4, 0, -2.2], [1.3, 0, -0.6], [-1.2, 0, 1.9]]; let was = true, hid = 0, moves = 0;
  const go = (x, y, z) => { b.x = x; b.y = y; b.z = z; b.face(r.p.x, r.p.z); moves++; r.sfx(pick(["creak", "squeak", "farstep"]), x, 0.4, z, { vol: 0.5, rate: 0.8 }); if (moves === 3) r.msg("Wasn't the bear... over there?"); if (moves === 8) { r.sfx("whisper", x, 0.6, z); r.msg("He's getting better at this."); } };
  r.tick((dt) => { if (!r.here) return; const seen = r.sees(b.x, b.y + 0.4, b.z, 0.55); if (seen) { was = true; hid = 0; return; } hid += dt; if (was && hid > 0.5) { was = false; const free = places.filter(([x, , z]) => !r.sees(x, 0.4, z, 0.5) && Math.hypot(x - r.p.x, z - r.p.z) > 1.2); if (moves && moves % 3 === 2) { const d = r.lookDir, n = Math.hypot(d.x, d.z) || 1, x = clamp(r.p.x - (d.x / n) * 1.6, -4.6, 4.6), z = clamp(r.p.z - (d.z / n) * 1.6, -4.2, 4.2); if (r.free(x, z, 0.3)) return go(x, 0, z); } const q = pick(free); if (q) go(...q); } });
  r.use({ actor: b, size: 0.5, label: "HUG BEAR", on: () => { r.burst("heart", b.x, b.y + 0.7, b.z, 10); r.sfx("squeak", b.x, 0.5, b.z, { rate: 0.6 }); r.msg(pick(["He's warm. He's a bear. He's warm.", "A tiny voice: \"Again tomorrow?\"", "He hugs back. Slightly too long."])); } });
  r.sign("Toys must be back on their shelves before anybody turns around.", { w: 0.95 }); r.poster("Play", "Nicely. They remember.");
});

// ---------- 16. The Fog Room ----------
const fog_room = G((r) => {
  r.look({ floor: { tex: "carpet", color: "#56606a" }, wall: { tex: "plaster", color: "#8a94a0" }, skirt: "#2c333a" });
  gloom(r, { ambient: 0.34, color: "#cfdcea", fog: 0.27, fogColor: "#76838f", env: 0.3, key: 0.4 }); r.panels(3, 3, { power: 0.45, color: "#dce8f4" });
  for (const d of r.doors) { const p = [d.x + d.nx * 0.7, d.z + d.nz * 0.7]; r.lamp(p[0], 2.2, p[1], { color: "#ffd48a", power: 0.9, reach: 4 }); r.mesh(new THREE.SphereGeometry(0.06, 12, 8), d.x + d.nx * 0.12, 2.36, d.z + d.nz * 0.12, glow("#ffd48a", 3), false); }
  for (const [x, z, ry] of [[-3.6, -3.4, 0.6], [3.8, 3.2, 3.6], [3.6, -3.8, -0.4], [-3.9, 3.7, 2.4]]) desk(r, x, z, ry, { computer: false }); for (const [x, z] of [[-1.8, -1.2], [1.9, 1.4], [0.4, 3.1], [-5.6, 0.9], [5.4, -1.1]]) r.prop(r.rng.pick(["partition", "plant", "filing_cabinet", "cardboard_box"]), x, z, { ry: r.rng.range(0, 6) });
  const list = Array.from({ length: 6 }, (_, i) => { const e = eyePair(r, rand(0.045, 0.075), ["#ffe27a", "#9fffb0", "#ff9a6a"][i % 3]); e.userData.wait = 0; return e; });
  const place = (e) => { const p = r.freePoint(0.4); if (r.range(p.x, p.z) < 4) return false; e.position.set(p.x, rand(0.5, 2.2), p.z); return true; }; list.forEach(place);
  r.tick((dt) => { for (const e of list) { const u = e.userData, d = r.range(e.position.x, e.position.z); e.rotation.y = Math.atan2(r.p.x - e.position.x, r.p.z - e.position.z); if (u.gone) { u.open = damp(u.open, 0, 12, dt); e.visible = u.open > 0.05; if ((u.wait -= dt) < 0 && place(e)) { u.gone = false; } } else { u.open = damp(u.open, 1, 3, dt); e.visible = true; if (r.here && d < 2.7) { u.gone = true; u.wait = rand(2, 6); r.sfx("vanish", e.position.x, 1, e.position.z, { vol: 0.4 }); r.burst("mist", e.position.x, e.position.y, e.position.z, 5, { size: [0.5, 1], alpha: 0.25 }); } } } });
  r.every(0.1, 0.25, () => r.burst("mist", rand(-6, 6), rand(0.3, 1.8), rand(-6, 6), 1)); r.every(4, 9, () => { if (r.here) r.sfx(pick(["whisper", "farstep", "creak"]), rand(-6, 6), 1, rand(-6, 6), { vol: 0.5 }); });
  r.sign("Visibility is a privilege.", { w: 0.8 }); r.sign("If you can see this sign, you're too close to this sign.", { w: 0.8 });
});

// ---------- 17. The Ringing Telephone ----------
const ringing_phone = G((r) => {
  r.look({ floor: { tex: "carpet", color: "#59313a" }, wall: { tex: "plaster", color: "#a8a08e", bands: [{ y0: 0, y1: 1, color: "#5c5046" }] }, skirt: "#2c2420" });
  gloom(r, { ambient: 0.19, color: "#e8dcc4", keyColor: "#ffe4b8" }); r.lamp(0, 2.3, 0, { color: "#ffe0a8", power: 1.2, reach: 4.2 }); r.mesh(mergeGeo([at(cylGeo(0.05, 0.26, 0.2, "#2f4a3c", "metal", 20), 0, 0, 0), at(cylGeo(0.008, 0.008, 0.5, "#1a1a1a", "plastic", 6), 0, 0.35, 0)]), 0, 2.4, 0); r.mesh(new THREE.SphereGeometry(0.07, 12, 8), 0, 2.32, 0, glow("#ffe6b0", 2.5), false);
  r.prop("round_table", 0, 0, { plain: true, top: false, keep: true }); const ph = r.rig("phone_old", 0, 0, { y: 0.76, solid: false, s: 1.25 }), hs = ph.parts.Handset, y0 = hs.position.y, r0 = hs.rotation.z; let ringing = !r.state.calls, held = 0, stay = 0; const sound = { t: 0 };
  const says = [["Leave. Immediately.", 3.5], ["I said leave. Why are you still holding the phone?", 5], ["Okay, now I'm just worried about you.", 4], ["Is this the pizza place? No? Then: LEAVE. IMMEDIATELY.", 5.5]];
  const answer = () => { ringing = false; held = 1; const n = r.state.calls = (r.state.calls || 0) + 1, [text, secs] = says[(n - 1) % says.length]; r.sfx("pickup", 0, 1, 0); r.after(0.8, () => r.say(null, text, { name: "Voice", voice: "phone", pitch: 0.7 })); r.after(0.8 + secs, () => { held = 0; r.sfx("click", 0, 1, 0); r.setLevel(0.06); r.sfx("buzz", 0, 2.3, 0); r.after(1.3, () => { r.setLevel(1); stay = 14; }); }); };
  r.tick((dt, t) => { if (ringing && r.here) { sound.t -= dt; if (sound.t < 0) { sound.t = 2.6; r.sfx("ring", 0, 0.9, 0); } const on = sound.t > 1.2; ph.obj.rotation.z = on ? Math.sin(t * 60) * 0.02 : 0; ph.obj.position.y = 0.76 + (on ? Math.abs(Math.sin(t * 45)) * 0.008 : 0); } hs.position.y = damp(hs.position.y, y0 + held * 0.35, 8, dt); hs.rotation.z = damp(hs.rotation.z, r0 + held * 0.7, 8, dt); if (stay > 0 && r.here && (stay -= dt) <= 0) { ringing = true; r.msg("It's ringing again. It knows."); } });
  r.use({ x: 0, y: 1.0, z: 0, size: 0.4, range: 2, label: "ANSWER PHONE", when: () => !held, on: () => { if (ringing) answer(); else { r.sfx("pickup", 0, 1, 0); r.msg(pick(["A dial tone. It sounds disappointed.", "Nobody there. Very much nobody."])); ringing = true; sound.t = 1.5; } } });
  r.prop("chair_plain", 0.95, 0.2, { ry: -1.8, color: "#4a3a34" }); r.sign("For a good time, hang up.", {}); r.prop("filing_cabinet", -3.3, -3.3, { ry: 0.8 }); r.prop("trash_bin", 3.2, -3.2); r.prop("plant", 3.1, 3.1);
});

// ---------- 18. The Endless Filing Cabinets ----------
const filing_maze = G((r) => {
  r.look({ floor: { tex: "concrete", color: "#8f9488" }, wall: { tex: "plaster", color: "#a9b0a4", bands: [{ y0: 0, y1: 1.2, color: "#6a7568" }] }, skirt: "#333a32" });
  gloom(r, { ambient: 0.27, color: "#dfe8d4", env: 0.6, key: 0.55, fog: 0.04, fogColor: "#141a14" }); r.floorSound = "hard"; r.panels(4, 3, { power: 0.5, color: "#eaf4d8", reach: 5.5, dead: (i, j) => (i * 3 + j * 5) % 7 === 0 }); r.flicker(0.006);
  // a maze on a 7 by 7 grid. Walls are back-to-back cabinets; extra gaps make loops
  const N = 7, cw = r.W / N, cd = r.D / N, rng = r.rng, right = new Set(), down = new Set(), seen = new Set(), id = (i, j) => i * 10 + j;
  const visit = (i, j) => { seen.add(id(i, j)); for (const [di, dj] of rng.shuffle([[1, 0], [-1, 0], [0, 1], [0, -1]])) { const a = i + di, b = j + dj; if (a < 0 || b < 0 || a >= N || b >= N || seen.has(id(a, b))) continue; if (di) right.add(id(Math.min(i, a), j)); else down.add(id(i, Math.min(j, b))); visit(a, b); } }; visit(3, 3);
  const cells = []; for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { if (i < N - 1 && !right.has(id(i, j)) && !rng.chance(0.12)) cells.push({ x: (i + 1) * cw - r.hw, z: (j + 0.5) * cd - r.hd, v: 1, L: cd }); if (j < N - 1 && !down.has(id(i, j)) && !rng.chance(0.12)) cells.push({ x: (i + 0.5) * cw - r.hw, z: (j + 1) * cd - r.hd, v: 0, L: cw }); }
  const tones = ["#8e9a95", "#929c78", "#7c8e9e", "#a09272"], drawers = [];
  for (const c of cells) { const tone = rng.pick(tones), n = 3, w = 0.465, tall = rng.chance(0.3); for (let k = 0; k < n; k++) { const o = (k - 1) * w, face = rng.chance(0.5) ? 1 : -1, x = c.x + (c.v ? 0 : o), z = c.z + (c.v ? o : 0), ry = c.v ? (face * Math.PI) / 2 : face > 0 ? 0 : Math.PI; const p = r.prop("filing_cabinet", x, z, { ry, color: tone, plain: true, top: false, s: [1, tall ? 1.85 : 1.6, 0.72] }); if (rng.chance(0.14) && drawers.length < 12) { drawers.push({ x, z, ry, tone, p, s: tall ? 1.85 : 1.6 }); } } }
  // some drawers open by themselves, and what's inside is not files
  const odd = [["duck", 0.45, "quack"], ["sandwich", 0.11, "squeak"], ["banana", 1.2, "slip"], ["hamster", 0.32, "hamster"], ["poop", 0.6, "fart"], ["toy_robot", 0.6, "robot"], ["trophy", 0.45, "tada"], ["paper_stack", 1, "rustle"], ["chicken", 0.45, "cluck"], ["bear", 0.5, "creak"], ["plant_small", 1.4, "rustle"], ["spider", 0.16, "scuttle"]];
  r.later = () => {}; drawers.forEach((d, i) => { const [n, s, snd] = odd[i % odd.length]; d.snd = snd; d.g = new THREE.Group(); d.g.position.set(d.x, 0, d.z); d.g.rotation.y = d.ry; const tray = new THREE.Mesh(mergeGeo([at(boxGeo(0.42, 0.3, 0.02, d.tone, "metal"), 0, 0.15, 0.4), at(boxGeo(0.4, 0.02, 0.4, "#59605c", "metal"), 0, 0.01, 0.2), at(boxGeo(0.02, 0.2, 0.4, "#59605c", "metal"), -0.2, 0.1, 0.2), at(boxGeo(0.02, 0.2, 0.4, "#59605c", "metal"), 0.2, 0.1, 0.2), at(boxGeo(0.12, 0.02, 0.04, "#c9ced4", "metal"), 0, 0.2, 0.42)]), materials.solid); d.t = new THREE.Group(); d.t.position.set(0, 1.0, -0.17); d.t.add(tray); const m = instantiate(n); m.scale.setScalar(s); m.position.set(0, 0.03, 0.2); d.m = m; d.t.add(m); d.g.add(d.t); d.t.visible = false; r.add(d.g); d.o = 0; d.goal = 0; });
  const toggle = (d, on) => { if (d.goal === on) return; d.goal = on; r.sfx("drawer", d.x, 1.1, d.z, { vol: 0.7, rate: rand(0.85, 1.2) }); if (on) r.after(0.45, () => { if (r.range(d.x, d.z) < 4) r.sfx(d.snd, d.x, 1.2, d.z, { vol: 0.5, size: 0.5 }); }); };
  r.tick((dt, t) => { for (const d of drawers) { d.o = damp(d.o, d.goal, 7, dt); d.t.visible = d.o > 0.02; d.t.position.z = -0.17 + d.o * 0.36; d.m.position.y = 0.03 + d.o * 0.12 + Math.sin(t * 4 + d.x) * 0.01; d.m.rotation.y = t * 0.8; } }); r.every(1.6, 4, () => { if (!drawers.length) return; const d = pick(drawers); toggle(d, d.goal ? 0 : 1); });
  drawers.forEach((d) => r.use({ x: d.x + Math.sin(d.ry) * 0.3, y: 1.15, z: d.z + Math.cos(d.ry) * 0.3, size: 0.3, range: 1.7, label: () => (d.goal ? "CLOSE DRAWER" : "OPEN DRAWER"), on: () => { toggle(d, d.goal ? 0 : 1); if (d.goal && Math.random() < 0.5) r.msg(pick(["Filed under: miscellaneous, alive.", "Not your file. You hope.", "It was expecting somebody taller."])); } }));
  r.sign("Filing system: A to Z to ¿ to teeth.", { w: 0.8 }); r.sign("If lost, file yourself under L.", { w: 0.7 });
});

// ---------- 19. The Monster Under the Desk ----------
const under_desk_monster = G((r) => {
  r.look({ floor: { tex: "carpet", color: "#46566a" }, wall: { tex: "plaster", color: "#9aa3ac", bands: [{ y0: 0, y1: 0.95, color: "#5f6a78" }] }, skirt: "#252c36" });
  gloom(r, { ambient: 0.22 }); r.panels(3, 2, { power: 0.45, color: "#dce6ff", dead: (i, j) => i === 0 && j === 0 }); r.flicker(0.008);
  const spots = [[-3.8, -2.4, 0.1], [0, -2.9, 0], [3.8, -2.4, -0.1], [-3.8, 2.4, 3.1], [3.8, 2.4, 3.2]], ds = spots.map(([x, z, ry]) => { const d = desk(r, x, z, ry, { plain: true, chairZ: 1.15 }); d.kids.push(r.prop("divider", ...d.at(0, -0.4), { ry, s: [0.94, 0.5, 1], solid: false, plain: true })); return d; });
  const e = eyePair(r, 0.062, "#ffd23f", 1.9), teeth = r.mesh(mergeGeo(Array.from({ length: 7 }, (_, i) => at(cylGeo(0.018, 0.001, 0.06, "#fff8e6", "gloss", 4), (i - 3) * 0.045, -0.14 - Math.abs(i - 3) * -0.008, 0.02, 0, 0))), 0, 0, 0, undefined, false); e.add(teeth); let cur = null, hush = 0, found = 0; const live = () => ds.filter((d) => !d.gone);
  const under = (d) => { cur = d; const [x, z] = d.at(-0.15, 0.1); e.position.set(x, 0.36, z); r.burst("darksmoke", x, 0.2, z, 4, { size: [0.15, 0.3], alpha: 0.4 }); }; r.onEnter(() => { if (!cur && !hush) under(pick(live())); }); e.userData.open = 0;
  const flee = () => { if (!cur) return; r.sfx("vanish", e.position.x, 0.4, e.position.z); r.burst("darksmoke", e.position.x, 0.4, e.position.z, 22); const was = cur; cur = null; hush = rand(1.4, 3); e.userData.open = 0; found++; r.after(hush, () => { under(pick(live().filter((d) => d !== was))); r.sfx("roar", e.position.x, 0.4, e.position.z, { size: 0.5, vol: 0.5 }); }); if (found === 1) r.msg("Nothing there. Just dust and one warm sock."); if (found === 3) r.msg("A small note: \"pls stop looking. shy. also hungry. also sock?\""); if (found === 6) { r.msg("The monster offers you a paper clip. It's a truce."); r.burst("heart", was.x, 0.8, was.z, 12); } };
  r.tick((dt, t) => { e.visible = !!cur; if (!cur) return; e.userData.open = damp(e.userData.open, 1, 3, dt); e.rotation.y = dampAngle(e.rotation.y, Math.atan2(r.p.x - e.position.x, r.p.z - e.position.z), 5, dt); e.position.y = 0.36 + Math.sin(t * 1.6) * 0.015; if (r.here && r.range(e.position.x, e.position.z) < 1.35) flee(); });
  r.every(4, 8, () => { if (r.here && cur) r.sfx(pick(["creak", "scrape", "roar"]), e.position.x, 0.4, e.position.z, { vol: 0.4, size: 0.4 }); });
  for (const d of ds) r.use({ prop: d, size: 0.7, range: 2.1, label: "LOOK UNDER DESK", on: () => { if (d === cur) flee(); else { r.sfx("rustle", d.x, 0.4, d.z); r.msg(pick(["Gum. So much gum.", "A shoe, size 47. Single.", "Scratched into the wood: \"BEHIND YOU\". Nobody is."])); } } });
  r.sign("The thing under the desk is an independent contractor.", { w: 0.9 }); wallArt(r, 1, 1); dress(r, 3, ["plant", "filing_cabinet", "trash_bin", "bookshelf"]);
});

// ---------- 20. The Elevator Ghost ----------
const elevator_ghost = G((r) => {
  r.plan = [[-4, -4, 4, 4], [-1.1, -6.3, 1.1, -4]];
  r.look({ floor: { tex: "tiles", color: "#8d94a4" }, wall: { tex: "plaster", color: "#a7acb9", bands: [{ y0: 0, y1: 1.1, color: "#565d74" }], rails: [[1.1, 0.06, 0.03, "#c9a24a", "metal"]] }, skirt: "#262b3a" });
  gloom(r, { ambient: 0.25, color: "#dfe4f6" }); r.floorSound = "hard"; r.lamp(0, 2.6, 1, { color: "#e2e8ff", power: 0.8, reach: 6 }); r.prop("light_panel", 0, 1, { y: r.H - 0.005, split: true, color: "#e2e8ff" }); const car = r.lamp(0, 2.1, -5.2, { color: "#d4f0e0", power: 1, reach: 3.4, bake: false }); r.lamp(0, 2.2, -5.2, { color: "#d4f0e0", power: 0.7, reach: 2.6, live: false });
  r.mesh(mergeGeo([at(boxGeo(2.2, 0.8, 0.2, "#a7acb9", "paper"), 0, 2.56, -4.1), at(boxGeo(0.43, 2.16, 0.2, "#a7acb9", "paper"), -0.885, 1.08, -4.1), at(boxGeo(0.43, 2.16, 0.2, "#a7acb9", "paper"), 0.885, 1.08, -4.1), at(boxGeo(2.16, 2.2, 0.04, "#b98a58", "wood"), 0, 1.1, -6.26), at(boxGeo(0.04, 2.2, 2, "#b98a58", "wood"), -1.06, 1.1, -5.2), at(boxGeo(0.04, 2.2, 2, "#b98a58", "wood"), 1.06, 1.1, -5.2)]), 0, 0, 0);
  r.mockElevator("N", 0); const el = r.rig("elevator", 0, -4.1, { solid: false }), { DoorL: L, DoorR: R } = el.parts, lx = L.position.x, rx = R.position.x; const gate = r.solid(0, -4.1, 2.4, 0.3, 3, { noStand: true }); void gate;
  const tex = r.own(canvasTexture(128, 64, () => {})), show = (s) => tex.redraw((g) => { g.fillStyle = "#170705"; g.fillRect(0, 0, 128, 64); g.fillStyle = "#ff6a3c"; g.font = "700 44px Oxanium"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(s, 64, 35); }); show("13"); const m = panel(tex, 0.176, 0.088, { glow: 1.4 }); m.position.set(0, 2.23, -3.942); r.add(m);
  const a = r.person(0, { look: look({ hair: "HairBob", wear: ["Badge", "Tie"], Skin: "#d9e0dc", Shirt: "#e6ebe8", Pants: "#4a5060", Hair: "#22262e", Tie: "#5a6a7a" }), x: 0, z: -5.4, solid: false }); a.title = "Passenger"; a.voice = "ghost"; let open = 0, goal = 0, n = 0, busy = false;
  const call = () => { if (busy) return; busy = true; let f = 13; a.visible = true; a.pose = "stand"; a.lookAt = null; r.sfx("click", 1.2, 1.2, -4); const down = () => { show(String(f)); if (f-- > 9) r.after(0.3, down); else { r.sfx("ding", 0, 2, -4); r.after(0.5, act); } }; down(); };
  const act = () => { goal = 1; r.sfx("liftdoor", 0, 1, -4); n++; r.after(1.1, () => { a.lookAt = "player"; r.say(a, pick(["Going down? So am I. Since 1986.", "It's full. It's just me. It's full.", "Hold the door. Please. Nobody ever does.", "Which floor? There are so many more below."])); }); r.after(4.4, () => { goal = 0; r.sfx("liftdoor", 0, 1, -4); }); r.after(6, () => { a.visible = false; goal = 1; r.sfx("liftdoor", 0, 1, -4); r.after(0.8, () => { r.burst("ghost", 0, 1, -5.3, 26); r.sfx("vanish", 0, 1, -5.3); if (n === 1) r.msg("There was only one way out of that elevator. You were standing in it."); }); }); r.after(10, () => { goal = 0; r.sfx("liftdoor", 0, 1, -4); r.after(1.2, () => { busy = false; show("13"); }); }); };
  r.tick((dt, t) => { open = damp(open, goal, 3.2, dt); L.position.x = lx - open * 0.63 * Math.sign(-lx || 1); R.position.x = rx + open * 0.63 * Math.sign(rx || 1); car.on = open > 0.05 ? (Math.sin(t * 23) > 0.92 ? 0.3 : 1) : 0; });
  r.onEnter(() => r.after(2, call)); r.use({ x: 0, y: 1.2, z: -3.95, size: 0.9, range: 2.2, label: "CALL ELEVATOR", when: () => !busy, on: call });
  r.prop("couch", -2.6, 3.5, { ry: Math.PI, color: "#4a5078" }); r.prop("plant", 1.8, -3.5); r.prop("plant", -3.2, -3.5); r.sign("OUT OF ORDER", { wall: "N", u: -1.42, y: 1.7, w: 0.74, style: "caution", fixed: true }); r.sign("Maximum load: 8 persons, or 1 Gerald.", { wall: "N", u: 2.6, y: 1.65, w: 0.7, fixed: true }); r.poster("Rise", "Then fall. Then rise."); dress(r, 2, ["trash_bin", "filing_cabinet"]);
});

// ---------- 21. The Ventilation Room ----------
const ventilation = G((r) => {
  r.look({ floor: { tex: "concrete", color: "#8a9090" }, wall: { tex: "concrete", color: "#a4aaa8", bands: [{ y0: 0, y1: 1.2, color: "#5a6a68" }] }, skirt: "#2c3432", ceil: { tex: "concrete", color: "#8d9492" } });
  gloom(r, { ambient: 0.25, color: "#dbe8e2", fog: 0.045 }); r.floorSound = "hard"; for (const [x, z] of [[-2.6, 0], [2.6, 2], [0.6, -3.2]]) r.lamp(x, 2.2, z, { color: "#e4f4dc", power: 0.75, reach: 5.5 }); r.loop("fan", 0, 2.6, 0, { vol: 0.3, rate: 0.7 });
  // ducts under the ceiling, as one path the thing inside can follow
  const y = 2.55, path = [[-5, -2.4], [-1, -2.4], [3, -2.4], [3, 1.8], [-1, 1.8], [-5, 1.8]], segs = []; for (let i = 0; i < path.length - 1; i++) { const [ax, az] = path[i], [bx, bz] = path[i + 1], L = Math.hypot(bx - ax, bz - az), n = Math.round(L / 2), along = Math.abs(bx - ax) > 0.1; for (let k = 0; k < n; k++) { const u = (k + 0.5) / n, x = ax + (bx - ax) * u, z = az + (bz - az) * u; segs.push(r.prop("duct", x, z, { y, ry: along ? 0 : Math.PI / 2, s: [along ? L / n / 2 : L / n / 2, 1, 1], plain: true })); } } const total = path.reduce((s, p, i) => s + (i ? Math.hypot(p[0] - path[i - 1][0], p[1] - path[i - 1][1]) : 0), 0), on = (u) => { let d = ((u % total) + total) % total; for (let i = 1; i < path.length; i++) { const [ax, az] = path[i - 1], [bx, bz] = path[i], L = Math.hypot(bx - ax, bz - az); if (d <= L) return [ax + ((bx - ax) * d) / L, az + ((bz - az) * d) / L]; d -= L; } return path[0]; };
  const grilles = [[-1, -2.4], [3, -0.3], [1, 1.8], [-3.4, 1.8]].map(([x, z], i) => { const v = r.rig("vent", x, z, { y: y - 0.3, rx: Math.PI / 2, solid: false, s: 1 }); const e = eyePair(r, 0.04, "#b9ff7a", 1.9); e.position.set(x, y - 0.33, z); e.rotation.order = "YXZ"; e.visible = false; return { x, z, v, e, i, loose: 0 }; });
  let u = 0, v = 1.6, rest = 0, dust = 0; r.tick((dt, t) => {
    if (rest > 0) { rest -= dt; if (rest <= 0) { v = pick([1.4, 2.2, -1.6]); r.sfx("scuttle", ...(([x, z]) => [x, y, z])(on(u))); } } else { u += v * dt; if (Math.random() < dt * 0.35) rest = rand(1, 3); } const [x, z] = on(u), move = rest <= 0;
    segs.forEach((p) => { const d = Math.hypot(p.x - x, p.z - z), k = move && d < 1.3 ? 1 - d / 1.3 : 0; p.shake = damp(p.shake || 0, k, 10, dt); if (p.shake > 0.01 || p.was) { p.move({ y: Math.sin(t * 38 + p.x) * 0.018 * p.shake - 0.02 * p.shake, rz: Math.sin(t * 29) * 0.012 * p.shake }); p.was = p.shake > 0.01; } });
    if (move && (dust -= dt) < 0) { dust = rand(0.25, 0.6); r.burst("dust", x, y - 0.35, z, 6, { spread: [0.4, 0.02, 0.3], gravity: 1.4, size: [0.02, 0.05], colors: ["#cfc9b8"] }); if (Math.random() < 0.5) r.sfx("scuttle", x, y, z, { vol: 0.5 }); if (Math.random() < 0.25) r.sfx("vent", x, y, z, { vol: 0.5 }); }
    for (const g of grilles) { const near = Math.hypot(g.x - x, g.z - z) < 0.7; g.e.visible = near && (!move || Math.abs(v) < 2); g.e.rotation.set(1.15, Math.atan2(r.p.x - g.x, r.p.z - g.z), 0); g.v.obj.rotation.z = near && move ? Math.sin(t * 44) * 0.05 : 0; }
  });
  r.every(14, 24, () => { if (!r.here) return; const [x, z] = on(u); r.sfx("vent", x, y, z); r.burst("paper", x, y - 0.4, z, 3); r.msg(pick(["Something in the vents drops a memo: \"HI\".", "A paper clip falls out. Then another. Then a sigh.", "The vent hums the hold music."])); });
  grilles.forEach((g) => r.use({ x: g.x, y: 2.0, z: g.z, size: 0.6, range: 1.6, label: "KNOCK ON VENT", on: () => { r.sfx("thud", g.x, 2.2, g.z, { rate: 1.6 }); u = [4, 10.1, 14.2, 18.6][g.i]; rest = 2.2; r.after(0.5, () => r.sfx("scuttle", g.x, y, g.z)); r.after(0.9, () => r.msg(pick(["Two eyes. They blink. They're very polite about it.", "\"Maintenance,\" it lies.", "It passes you a business card. The card is blank and slightly chewed."]))); } }));
  r.prop("server_rack", -4.4, -3.9, { ry: 0.8 }); r.prop("shelf_metal", 4.6, 3.6, { ry: -1.57 }); r.prop("cardboard_box", 3.8, 4.3, {}); r.prop("janitor_cart", -3.9, 3.9, { ry: 2.4 }); r.sign("That noise is the air conditioning. We don't have air conditioning.", { w: 0.95 }); r.sign("Vents cleaned monthly by whatever lives there.", {}); dress(r, 1, ["extinguisher"]);
});

// ---------- 22. The Red Door: a door in an empty room that opens onto a beach ----------
const red_door = G((r) => {
  const FZ = -32, BK = FZ + 2.4; // the beach office is far away, where nobody walks. Its door stands free too, so both work from either side
  r.plan = [[-5.5, -5.5, 5.5, 5.5], [-6, FZ - 9, 6, BK]];
  r.look({ floor: { tex: "wood", color: "#cfc7c0" }, wall: { tex: "plaster", color: "#e2dfda" }, skirt: "#b9b4ae", ceil: { tex: "plaster", color: "#e6e2dc" } });
  const calm = { ambient: 0.3, color: "#e6e6ee", env: 0.3, key: 0.55, keyColor: "#fff0e8", fog: 0.012, fogColor: "#3c3a40" }; gloom(r, calm); r.floorSound = "hard"; r.lamp(0, 3.2, 0, { color: "#fff0e4", power: 1.1, reach: 8 });
  const mk = (z, ry) => { const d = instantiate("door", { colors: { Door: "#c0141c", DoorFrame: "#8f0c14" } }); d.position.set(0, 0, z); d.rotation.y = ry; r.add(d); for (const s of [-1, 1]) r.solid(s * 0.6, z, 0.16, 0.2, 2.2, { noStand: true }); const b = r.solid(0, z, 1, 0.2, 2.2, { noStand: true }); b.soft = true; return { d, leaf: d.userData.parts.Leaf, b, z }; };
  const A = mk(0, 0), B = mk(FZ - 0.12, 0); let open = 0, goal = 0;
  // the picture in the doorway: the other side, seen from the matching place
  const q = r.quality.scale * (r.quality.shadow ? 0.75 : 0.5), rt = r.own(new THREE.WebGLRenderTarget(Math.round(innerWidth * q), Math.round(innerHeight * q), { type: THREE.HalfFloatType, samples: r.quality.shadow ? 4 : 0 })), cam = new THREE.PerspectiveCamera();
  const pm = r.own(new THREE.ShaderMaterial({ uniforms: { map: { value: rt.texture } }, side: THREE.DoubleSide, vertexShader: "varying vec4 vP; void main() { vP = gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }", fragmentShader: "uniform sampler2D map; varying vec4 vP; void main() { gl_FragColor = vec4( texture2D( map, vP.xy / vP.w * 0.5 + 0.5 ).rgb, 1.0 );\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}" }));
  const quad = () => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 2.1), pm); m.visible = false; r.add(m); return m; }, PA = quad(), PB = quad(); PA.position.set(0, 1.05, 0); PB.position.set(0, 1.05, B.z);
  const P = new THREE.Plane(), N = new THREE.Vector3(), C = new THREE.Vector4(), Qv = new THREE.Vector4(), W = new THREE.Vector3(), L = { x: 0, y: 0, z: 0 };
  r.renders.push(() => {
    const here = r.here && open > 0.02, far = r.p.z < -15; PA.visible = open > 0.02 && !far; PB.visible = open > 0.02 && far; if (!here) return; const src = far ? B : A, dst = far ? A : B; if (Math.abs(r.p.z - src.z) > 11) return;
    const main = r.game.gfx.camera, R = r.game.gfx.renderer; r.toLocal(main.position, L); const w = r.toWorld(L.x, L.y, L.z - src.z + dst.z); cam.copy(main); cam.position.set(w.x, w.y, w.z); cam.rotation.copy(main.rotation); cam.updateMatrixWorld(true);
    // cut away everything between this camera and the other doorway (Lengyel's oblique near plane)
    const side = Math.sign(L.z - src.z) || 1, n = r.turn({ x: 0, y: 0, z: -side }), o = r.toWorld(0, 0, dst.z + side * 0.02); P.setFromNormalAndCoplanarPoint(N.set(n.x, n.y, n.z), W.set(o.x, o.y, o.z)).applyMatrix4(cam.matrixWorldInverse); C.set(P.normal.x, P.normal.y, P.normal.z, P.constant); const e = cam.projectionMatrix.elements; Qv.x = (Math.sign(C.x) + e[8]) / e[0]; Qv.y = (Math.sign(C.y) + e[9]) / e[5]; Qv.z = -1; Qv.w = (1 + e[10]) / e[14]; C.multiplyScalar(2 / C.dot(Qv)); e[2] = C.x; e[6] = C.y; e[10] = C.z + 1; e[14] = C.w;
    const f = r.game.gfx.fog, fd = f.density, fc = f.color.clone(), tm = R.toneMapping, sh = R.shadowMap.needsUpdate, bg = r.game.gfx.scene.background.clone(), ei = r.game.gfx.scene.environmentIntensity; const other = far ? calm : beach; f.density = other.fog; f.color.set(other.fogColor); r.game.gfx.scene.background.set(other.fogColor); r.game.gfx.scene.environmentIntensity = other.env; R.toneMapping = THREE.NoToneMapping; R.shadowMap.needsUpdate = false; PA.visible = PB.visible = false;
    R.setRenderTarget(rt); R.clear(); R.render(r.game.gfx.scene, cam); R.setRenderTarget(null); PA.visible = !far; PB.visible = far; f.density = fd; f.color.copy(fc); R.toneMapping = tm; R.shadowMap.needsUpdate = sh; r.game.gfx.scene.background.copy(bg); r.game.gfx.scene.environmentIntensity = ei;
  });
  const beach = { ambient: 0.7, color: "#fff6e0", env: 0.75, key: 1.8, keyColor: "#fff0cc", fog: 0.004, fogColor: "#a9e2f2", exposure: 1.05 };
  let lastZ = 0; r.tick((dt) => {
    open = damp(open, goal, 4, dt); if (goal === 0 && open < 0.01) open = 0; A.leaf.rotation.y = B.leaf.rotation.y = open * 1.7; A.b.off = B.b.off = open > 0.5;
    if (!r.here) return; const far = r.p.z < -15, src = far ? B : A, dst = far ? A : B, dz = r.p.z - src.z; if (open > 0.5 && Math.abs(r.p.x) < 0.55 && Math.sign(dz) !== Math.sign(lastZ) && Math.abs(dz) < 0.6 && lastZ !== 0) { const pl = r.game.player, w = r.turn({ x: 0, y: 0, z: dst.z - src.z }); pl.pos.x += w.x; pl.pos.z += w.z; const now = !far; r.mood = { ...r.mood, ...(now ? beach : calm) }; r.world.snap = true; r.game.gfx.pool.reset(); r.floorSound = now ? "carpet" : "hard"; r.sfx("whoosh"); if (now && !r.state.seen) { r.state.seen = 1; r.after(1, () => r.msg("This office has better benefits.")); } lastZ = 0; return; } lastZ = Math.abs(dz) < 3 ? dz : 0;
  });
  for (const D of [A, B]) r.use({ x: 0, y: 1.1, z: D.z, size: 0.75, range: 2.2, label: () => (goal ? "CLOSE RED DOOR" : "OPEN RED DOOR"), on: () => { goal = goal ? 0 : 1; r.sfx(goal ? "door" : "doorshut", 0, 1, D.z, { rate: 0.7 }); } });
  r.onLeave(() => { goal = 0; open = 0; });
  r.sign("There is nothing behind this door. Look behind it. See?", { w: 0.9 }); r.every(7, 13, () => { if (r.here && !goal) { r.sfx("thud", 0, 1, 0, { vol: 0.5 }); r.after(0.35, () => r.sfx("thud", 0, 1, 0, { vol: 0.5 })); } });
  // the beach office
  const cz = FZ - 4.5, long = BK - FZ + 9, mid = FZ - 9 + long / 2, sand = new THREE.PlaneGeometry(12, long, 34, 33); sand.rotateX(-Math.PI / 2); { const p = sand.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, 0.035 + Math.sin(p.getX(i) * 1.8 + p.getZ(i)) * 0.018 + Math.sin(p.getZ(i) * 2.7) * 0.016); sand.computeVertexNormals(); } r.mesh(dressGeometry(sand, "#f0d8a0", "cloth"), 0, 0, mid);
  const sea = r.own(canvasTexture(1024, 288, (g, w, h) => { const s = g.createLinearGradient(0, 0, 0, h); s.addColorStop(0, "#38a6e8"); s.addColorStop(0.55, "#c8f0fa"); s.addColorStop(0.56, "#1f9ab8"); s.addColorStop(0.86, "#6fe0d8"); s.addColorStop(0.9, "#f7f2dc"); s.addColorStop(1, "#f0d8a0"); g.fillStyle = s; g.fillRect(0, 0, w, h); g.fillStyle = "rgba(255,255,255,.9)"; for (const [x, y, k] of [[180, 60, 1], [560, 40, 1.3], [860, 80, 0.8]]) for (const [a, b, c] of [[0, 0, 26], [28, 6, 20], [-28, 7, 19], [8, -12, 20]]) { g.beginPath(); g.arc(x + a * k, y + b * k, c * k, 0, 7); g.fill(); } g.strokeStyle = "rgba(255,255,255,.7)"; g.lineWidth = 2; for (let i = 0; i < 40; i++) { const y = 168 + Math.random() * 74, x = Math.random() * w; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 20 + Math.random() * 40, y); g.stroke(); } }));
  const wp = (x, z, ry, w, k = 1) => { const m = panel(sea, w, 3.4, { glow: 1.05 }), uv = m.geometry.attributes.uv; for (let i = 0; i < 4; i++) uv.setX(i, (uv.getX(i) * w) / 12); m.position.set(x, 1.7, z); m.rotation.y = ry; m.scale.x = k; r.add(m); }; wp(0, FZ - 8.96, 0, 12); wp(-5.96, mid, 1.5708, long, -1); wp(5.96, mid, -1.5708, long, -1); wp(0, BK - 0.04, Math.PI, 12); const roof = r.mesh(new THREE.PlaneGeometry(12, long), 0, 3.39, mid, glow("#5fbdf0", 1.05), false); roof.rotation.x = Math.PI / 2; pickSide(roof); const sun = r.mesh(new THREE.CircleGeometry(0.5, 32), 2.8, 3.36, cz - 1, glow("#fff3b0", 2.6), false); sun.rotation.x = Math.PI / 2;
  for (const [x, z] of [[-3, cz - 2], [3, cz - 2], [-3, cz + 2], [3, cz + 2], [0, cz]]) r.lamp(x, 3, z, { color: "#fff2cc", power: 0.95, reach: 7 });
  const bd = desk(r, 2.2, cz - 1.6, -0.3, { plain: true, seat: "#ff9ac0" }), w1 = sitter(r, bd, 7, { look: look({ hair: "HairBald", wear: ["Tie", "Glasses"], Shirt: "#ff8a5c", Pants: "#3cc6ff", Skin: "#e8a078" }) }); w1.title = "Remote worker"; chatty(r, w1, ["I work from beach now. The sand gets in the spreadsheets.", "The commute is one door. Don't tell the others.", "My out-of-office is in the office. I'm out of it."]);
  for (const [x, z, s] of [[-4.6, cz - 3, 2], [4.8, cz + 2.4, 1.7], [-4.9, cz + 2.8, 1.5]]) r.prop("plant", x, z, { s }); r.prop("inflatable_flamingo", -2.6, cz - 1.8, { ry: 0.8 }); r.prop("inflatable_chair", -1.4, cz + 1.3, { ry: 2.5, color: "#ffd23f" }); r.prop("duck", 4.4, cz - 3.4, { ry: -0.6 }); r.prop("water_cooler", -4.9, cz, { ry: 1.57 }); const crab = r.actor("penguin", { x: 0.4, z: cz - 3, colors: { Tie: "#3ddc97" }, ry: 0.4 }); crab.lookAt = "player"; r.use({ actor: crab, label: "ASK FOR DIRECTIONS", on: () => { r.sfx("noot", crab.x, 0.8, crab.z); r.msg("\"Noot.\" He's on holiday. He's very clear about it."); } });
});
function pickSide(m) { m.material = m.material.clone(); m.material.side = THREE.DoubleSide; m.userData.own = true; }

// ---------- 23. The Empty Office ----------
const empty_office = G((r) => {
  r.look({ floor: { tex: "carpet", color: "#7f8894" }, wall: { tex: "plaster", color: "#e2dfd4" }, skirt: "#4a4f57" });
  gloom(r, { ambient: 0.36, color: "#f4f4f4", env: 0.4, key: 0.65, fog: 0.008, keyColor: "#fff6ea" }); r.panels(2, 2, { power: 0.85 }); windows(r, r.rng.pick(["N", "E", "W"]), 2, { sky: "#8fa4c4" });
  const ds = [[-2.8, -2.6, 0], [2.8, -2.6, 0], [-2.8, 2.6, Math.PI], [2.8, 2.6, Math.PI]].map(([x, z, ry]) => desk(r, x, z, ry)); wallArt(r, 1, 0); dress(r, 3);
  // somebody walks here. They stop when you turn around, and they're a little behind
  let steps = 0, still = 0, told = 0; r.tick((dt) => { if (!r.here) return; const pl = r.game.player; if (pl.moving) { still = 0; steps -= dt; if (steps < 0) { steps = 0.62; r.after(0.28, () => behind(1.8)); } } else { still += dt; if (still > 2.5 && still < 8) { steps -= dt; if (steps < 0) { steps = 0.7; behind(Math.max(0.9, 6.5 - still)); } } else if (still >= 8 && !told) { told = 1; r.sfx("whisper", r.p.x - r.lookDir.x, 1.6, r.p.z - r.lookDir.z); r.after(2, () => r.msg("Nobody. There was definitely somebody being nobody.")); } } });
  const behind = (d) => { const l = r.lookDir, n = Math.hypot(l.x, l.z) || 1; r.sfx("farstep", r.p.x - (l.x / n) * d, 0.1, r.p.z - (l.z / n) * d, { vol: 0.9, rate: rand(0.9, 1.1) }); };
  r.every(9, 16, () => { const d = pick(ds); if (!r.here || d.gone || !d.chair?.move || r.sees(d.chair.x, 0.6, d.chair.z, 0.4)) return; const c = d.chair, a = (c.turned || 0) + rand(0.8, 2); over(r, 1.2, (u) => c.move({ ry: (c.turned || 0) + (a - (c.turned || 0)) * smooth(u) }), () => { c.turned = a; }); r.sfx("squeak", c.x, 0.5, c.z, { vol: 0.5, rate: 0.6 }); });
});

// ---------- 24. The Haunted Janitor ----------
const janitor = G((r) => {
  r.look({ floor: { tex: "tiles", color: "#9aa49c" }, wall: { tex: "plaster", color: "#b4b9ab", bands: [{ y0: 0, y1: 1.3, color: "#5d7466" }, { y0: 1.3, y1: 1.38, color: "#d9c26a" }] }, skirt: "#2a352e" });
  gloom(r, { ambient: 0.2, color: "#dfead8", fog: 0.06, fogColor: "#10160f" }); r.floorSound = "hard"; for (let i = 0; i < 4; i++) { const z = -6 + i * 4; r.prop("light_panel", 0, z, { y: r.H - 0.005, ry: 1.57, split: true, color: "#e6f4d0", dead: i === 2 }); if (i !== 2) r.lamp(0, 2.66, z, { color: "#e2f0c8", power: 0.65, reach: 4.6 }); } r.flicker(0.012);
  const a = r.person(0, { look: look({ hair: "HairBald", wear: ["Cap", "Moustache"], Shirt: "#5f7f98", Pants: "#3f5568", Skin: "#c9d2cc", Hair: "#b9bdb9", Cap: "#3f5568" }), pose: "stand", solid: false }); a.title = "Janitor"; a.voice = "ghost"; const cart = r.rig("janitor_cart", 0, 0, { solid: false }); a.visible = cart.obj.visible = false; const loop = r.loop("wheel", 0, 0.4, 0, { vol: 0 }); let mode = "off", tm = 0, n = 0;
  const begin = () => { if (mode !== "off" || !r.here) return; const dir = r.p.z > 0 ? 1 : -1; a.dir = dir; a.x = 0.5; a.z = -dir * 6.6; a.ry = dir > 0 ? 0 : Math.PI; a.lookAt = null; a.visible = cart.obj.visible = true; mode = "push"; tm = 0; loop.handle?.volume?.(0.7); };
  r.tick((dt) => {
    tm += dt; if (mode === "off") return; const f = [Math.sin(a.ry), Math.cos(a.ry)];
    if (mode === "push") { a.z += a.dir * 1.15 * dt; a.speed = 1.2; a.pose = "carry"; if (Math.random() < dt * 0.7) r.sfx("squeak", a.x, 0.3, a.z, { vol: 0.4, rate: 0.6 }); if (a.range < 3.9 || a.z * a.dir > 5.5) { mode = "stare"; tm = 0; a.speed = 0; a.pose = "stand"; loop.handle?.volume?.(0); r.setLevel(0.5); } }
    else if (mode === "stare") { a.lookAt = "player"; a.headRate = 1.4; if (tm > 1.6 && !a.said) { a.said = 1; r.sfx("ghost", a.x, 1.6, a.z, { vol: 0.4 }); r.say(a, ["You're standing on my floor.", "I mopped here once. I'm still mopping.", "Wet. Always wet. Always will be.", "Seen my keys? I have 4,000 keys."][n++ % 4], { pitch: 0.75 }); } if (tm > 4.4 || a.range < 1.9) { r.setLevel(0.04); r.sfx("vanish", a.x, 1, a.z); r.burst("ghost", a.x, 1, a.z, 40); a.visible = cart.obj.visible = false; a.said = 0; mode = "off"; r.after(0.5, () => r.setLevel(1)); } }
    cart.obj.position.set(a.x + f[0] * 0.85, 0, a.z + f[1] * 0.85); cart.obj.rotation.y = a.ry;
  });
  r.onEnter(() => r.after(1.6, begin)); r.every(13, 22, begin);
  const puddle = new THREE.Mesh(new THREE.CircleGeometry(0.95, 28), r.own(new THREE.MeshStandardMaterial({ color: "#9fb4ac", transparent: true, opacity: 0.45, roughness: 0.02 }))); puddle.rotation.x = -Math.PI / 2; puddle.position.set(-0.6, 0.008, 1.2); puddle.scale.set(1, 1.5, 1); r.add(puddle); r.mesh(mergeGeo([at(boxGeo(0.34, 0.62, 0.02, "#f2c230", "plastic"), 0, 0.3, 0.12, 0, -0.36), at(boxGeo(0.34, 0.62, 0.02, "#f2c230", "plastic"), 0, 0.3, -0.12, 0, 0.36)]), 1.2, 0, 1.6); const wet = panel(r.own(signTexture("CAUTION: floor remembers you", "caution")), 0.3, 0.3); wet.position.set(1.2, 0.34, 1.745); wet.rotation.x = -0.36; r.add(wet);
  r.tick(() => { if (r.here) r.game.player.grip = Math.hypot(r.p.x + 0.6, (r.p.z - 1.2) / 1.5) < 0.95 ? 0.12 : 1; }); r.prop("janitor_cart", -2.0, -6.9, { ry: 1.2 }); r.prop("sink", 2.2, 5, { ry: -1.57 }); r.prop("shelf_metal", -2.2, 5.4, { ry: 1.57 }); r.sign("Employee of the month, every month, since 1931: the janitor.", { w: 0.9 }); r.sign("Please do not walk on the floor.", {});
});

// ---------- 25. The Boss's Office ----------
const boss_office = G((r) => {
  r.look({ floor: { tex: "carpet", color: "#5c1a24" }, wall: { tex: "wood", color: "#5a3a2c", rails: [[1.2, 0.1, 0.06, "#b98c3c", "metal"], [4.2, 0.18, 0.08, "#2a1810", "wood"]] }, skirt: "#21120c", ceil: { tex: "plaster", color: "#4a3a38" } });
  gloom(r, { ambient: 0.3, color: "#ffc8a8", keyColor: "#ffb890", fog: 0.02, fogColor: "#140808", env: 0.34, key: 0.6 }); r.lamp(0, 3, -1.6, { color: "#ffc088", power: 1.5, reach: 7.5 }); r.lamp(-4.6, 2.4, 1.5, { color: "#ff9a5c", power: 0.7, reach: 5 }); r.lamp(4.6, 2.4, 1.5, { color: "#ff9a5c", power: 0.7, reach: 5 }); r.lamp(0, 3.8, -5.2, { color: "#b05cff", power: 0.9, reach: 6 });
  // a desk far too big for anybody reasonable
  const z = -2.4, K = [2.3, 1.7, 1.6], top = 0.8 * 1.7; r.prop("desk_exec", 0, z, { s: K, plain: true, top: false, keep: true }); r.prop("lamp", -1.9, z, { y: top, s: 1.9, solid: false }); r.prop("phone_old", 1.7, z, { y: top, s: 1.6, solid: false }); for (let i = 0; i < 4; i++) r.prop("paper_stack", -0.9 + i * 0.55, z + 0.2, { y: top, s: 1.8, ry: rand(-0.3, 0.3), solid: false }); const plate = panel(r.own(signTexture("THE BOSS", "brass", 512, 128)), 1, 0.25); plate.position.set(0, top + 0.13, z + 0.62); plate.rotation.x = -0.3; r.add(plate);
  const c = r.actor("creature", { x: 0, z: -4.6, ry: Math.PI, solid: false, scale: 1.25 }); r.round(0, -4.6, 1.1, 3); c.title = "The Boss"; c.voice = "giant"; c.shut = true; c.headRate = 2; let mode = "away", tm = 0;
  const ask = () => { if (mode !== "away") return; mode = "turn"; tm = 0; r.sfx("creak", 0, 2, -4.6, { rate: 0.5 }); r.game.player.shake = 0.4; };
  r.onEnter(() => r.after(2.2, ask)); r.tick((dt) => { tm += dt; if (mode === "turn") { c.ry = Math.PI * (1 - smooth(clamp(tm / 4.2))); if (tm > 4.4) { mode = "ask"; tm = 0; c.shut = false; c.lookAt = "player"; r.sfx("roar", 0, 2, -4.6, { size: 2.6, vol: 0.5 }); r.after(0.7, () => r.say(c, "Did you finish your paperwork?", { pitch: 0.6 })); } } });
  const reply = (t, o) => { if (mode !== "ask") return ask(); tm = 0; r.say(c, t, { pitch: 0.6 }); o?.(); };
  r.use({ x: -1.2, y: 1.4, z: z + 0.9, size: 0.7, range: 2.6, label: "SAY \"YES\"", when: () => mode === "ask", on: () => reply(pick(["Good. Do it again.", "Liar. I respect that. You're a manager now.", "Excellent. Here is more."]), () => { r.burst("paper", 0, 3, z + 0.6, 60, { spread: [1.4, 0.3, 0.6] }); r.sfx("rustle", 0, 2, z); }) });
  r.use({ x: 1.2, y: 1.4, z: z + 0.9, size: 0.7, range: 2.6, label: "SAY \"NO\"", when: () => mode === "ask", on: () => reply(pick(["Honesty. How unpleasant. Take the rest of the day off. It's 11 p.m.", "Neither did I.", "THEN WHY ARE YOU STILL HERE? Use the door. Any door."]), () => { r.setLevel(0.3); r.game.player.shake = 0.9; r.sfx("roar", 0, 2, -4.6, { size: 3 }); r.after(1.2, () => r.setLevel(1)); }) });
  r.every(10, 16, () => { if (r.here && mode === "ask" && tm > 9) r.say(c, pick(["Tick. Tock.", "I can smell unfinished forms.", "My door is always open. It has no choice."]), { pitch: 0.6 }); });
  for (const x of [-5.7, 5.7]) { r.prop("bookshelf", x, -3.6, { ry: x < 0 ? 1.57 : -1.57, s: 1.5 }); r.prop("bookshelf", x, -1.6, { ry: x < 0 ? 1.57 : -1.57, s: 1.5 }); r.prop("lamp", x * 0.82, 1.5, { s: 3, solid: false }); } r.prop("chair_plain", 0, 1.4, { ry: Math.PI, color: "#3a1a1e", s: 0.8 }); r.prop("armchair", -3.6, 4.6, { ry: 2.4, color: "#4a1a20" }); r.prop("trophy", 4.6, -5.2, { s: 1.6 }); r.prop("trophy", -4.6, -5.2, { s: 1.6 }); for (let i = 0; i < crowd(r, 9); i++) r.prop("paper_stack", rand(-4, 4), rand(0, 5), { ry: rand(0, 6), s: rand(1, 1.8) }); r.sign("Think inside the box. The box is mine.", { w: 0.9 });
});

export default { lockdown, toy_department, fog_room, ringing_phone, filing_maze, under_desk_monster, elevator_ghost, ventilation, red_door, empty_office, janitor, boss_office };
