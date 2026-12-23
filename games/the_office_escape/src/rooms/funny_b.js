/* Funny rooms, part two. */
import * as THREE from "three";
import { desk, sitter, chatty, meetingTable, dress, wallArt, windows } from "./common.js";
import { Loose, crowd, over, tint } from "./kit.js";
import { boxGeo, cylGeo, sphereGeo, mergeGeo, at, dressGeometry } from "../world/geometry.js";
import { canvasTexture, panel, signTexture } from "../core/signs.js";
import { CAST, robotLook } from "../actors/actor.js";
import { COMPUTER_JOKES } from "../data/messages.js";
import { pick, rand, clamp, smooth, damp } from "../core/util.js";

const G = (fn) => ({ build: fn });

// ---------- 16. The Penguin Board Meeting ----------
const penguin_meeting = G((r) => {
  r.look({ floor: { tex: "carpet", color: "#5b7f9c" }, wall: { tex: "plaster", color: "#e6f0f5", bands: [{ y0: 0, y1: 1, color: "#3f6484" }], rails: [[1, 0.06, 0.03, "#dfe9ef", "wood"]] }, skirt: "#26405a" });
  r.mood = { ...r.mood, color: "#eef7ff", keyColor: "#eaf5ff" }; r.panels(3, 2, { power: 0.9, color: "#eef7ff" });
  const seats = meetingTable(r, 0.5, 0, 0, { keep: true, s: [1.1, 1, 1] }), birds = [];
  const ties = ["#c22a36", "#1f5f8f", "#d98a1f", "#2f7a4d", "#6a3d94", "#22262e", "#c22a36"];
  seats.slice(0, 6).forEach(([x, z, ry], i) => birds.push(r.actor("penguin", { x, y: 0.5, z, ry, colors: { Tie: ties[i] }, solid: false, scale: rand(0.82, 0.95) })));
  const chair = r.actor("penguin", { x: -3.2, z: -2.6, ry: 0.4, colors: { Tie: "#f2c230" }, scale: 1.2 }); chair.title = "Chairpenguin"; birds.push(chair);
  const chart = canvasTexture(768, 448, (g, w, h) => { g.fillStyle = "#fbfcfb"; g.fillRect(0, 0, w, h); g.fillStyle = "#1f3a6b"; g.font = "800 42px Sora"; g.fillText("FISH", 40, 66); g.strokeStyle = "#1f5f8f"; g.lineWidth = 9; g.beginPath(); g.moveTo(60, 380); [[180, 330], [290, 350], [400, 240], [520, 260], [690, 100]].forEach(([x, y]) => g.lineTo(x, y)); g.stroke(); g.font = "600 30px Sora"; g.fillStyle = "#c22a36"; g.fillText("more fish", 560, 80); for (const [x, y] of [[180, 300], [400, 208], [690, 130]]) { g.fillStyle = "#6f93b0"; g.beginPath(); g.ellipse(x, y, 30, 15, 0, 0, 7); g.fill(); g.beginPath(); g.moveTo(x + 24, y); g.lineTo(x + 48, y - 16); g.lineTo(x + 48, y + 16); g.fill(); } });
  r.prop("whiteboard", -1.3, -4.2, { solid: false }); r.claims.push({ wall: "N", u: -1.3, w: 2.2 });
  const m = panel(r.own(chart), 1.76, 1.02); m.position.set(-1.3, 1.52, -4.14); r.add(m);
  for (let i = 0; i < 4; i++) r.prop("document", -1.2 + i * 1.1, rand(-0.5, 0.5), { y: 0.77, rx: -1.5, ry: rand(0, 6) });
  let watched = 0, quiet = 0;
  const one = birds[2]; one.neck = 3.1;
  r.tick((dt) => {
    const near = r.here && r.range(0, 0) < 5.5;
    if (near && !watched) { watched = 1; quiet = 5.5; r.sfx("squeak", 0, 1, 0, { vol: 0.5 }); birds.forEach((b) => { b.lookAt = "player"; b.flap = false; b.neck = 2.6; }); }
    if (watched && quiet > 0 && (quiet -= dt) <= 0) { birds.forEach((b) => { if (b !== one) b.lookAt = null; }); r.say(chair, "Noot. As I was saying: noot.", { voice: "duck" }); }
    if (!near && watched && r.range(0, 0) > 6.5) watched = 0;
  });
  r.every(1.1, 2.6, () => { if (quiet > 0 || !r.here) return; const b = pick(birds); b.flap = true; b.talk = 0.6; r.sfx("noot", b.x, 1, b.z, { vol: 0.5, rate: rand(0.8, 1.3) }); r.after(0.8, () => { b.flap = false; }); });
  birds.forEach((b) => r.use({ actor: b, size: 0.4, label: "SHAKE FLIPPER", on: () => { r.sfx("noot", b.x, 1, b.z); b.flap = true; r.after(1, () => { b.flap = false; }); r.msg(pick(["The motion to ignore you is carried, seven to nil.", "It hands you a fish-shaped business card. It's a fish.", "It has noted your visit in the minutes. The minutes say \"noot\"."])); } }));
  r.prop("fridge", 4.8, -3.8, { ry: -1.57 }); r.prop("snowman", -4.8, -3.6); r.prop("water_cooler", 5.1, 0.6, { ry: -1.57 }); r.sign("Board meeting in progress. Black tie only.", { wall: "S", u: 2, y: 1.6 }); wallArt(r, 1, 0);
});

// ---------- 17. The Coffee Flood ----------
const coffee_flood = G((r) => {
  r.look({ floor: { tex: "tiles", color: "#b98f66" }, wall: { tex: "tiles", color: "#f2e6d2", bands: [{ y0: 0, y1: 0.42, color: "#8a5a34" }, { y0: 2.2, y1: 2.35, color: "#c22a36" }] }, skirt: null });
  r.mood = { ...r.mood, color: "#fff0dc", keyColor: "#ffe9cc" }; r.floorSound = "hard"; r.pace = 0.66; r.wet = 0.3; r.panels(2, 2, { color: "#ffedd0" });
  const L = 0.3, geo = new THREE.PlaneGeometry(r.W - 0.02, r.D - 0.02, 26, 24); geo.rotateX(-Math.PI / 2);
  const coffee = new THREE.Mesh(geo, r.own(new THREE.MeshStandardMaterial({ color: "#5a3014", roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.93, envMapIntensity: 1.6 }))); coffee.position.y = L; coffee.receiveShadow = true; r.add(coffee);
  const base = geo.attributes.position.array.slice();
  // the machine, and the two streams it can't stop
  r.prop("coffee_machine", 0, -4.1, { s: 2.1, plain: true, keep: true });
  const stream = [-0.88, 0.88].map((x) => r.mesh(cylGeo(0.11, 0.15, 2.8, "#4a2510", "gloss", 14), x, 1.62, -3.5));
  r.loop("coffee", 0, 1, -3.4, { vol: 0.9 });
  // floating furniture that drifts in the current
  const floats = [["desk", 2.8, 0.5, 0.2], ["chair_office", -2.6, 1.4, 0.1], ["cardboard_box", 1.2, 2.8, 0.18], ["cardboard_box", -3.6, -1.4, 0.18], ["filing_cabinet", -1, 3.2, -0.45], ["inflatable_flamingo", 3.8, 3.4, 0.25], ["round_table", -3.6, 3.6, 0.1]].map(([name, x, z, lift], i) => { const h = r.rig(name, x, z, { solid: false }); const rad = { desk: 0.75, round_table: 0.5 }[name] || 0.36; const body = r.round(x, z, rad, 1.1, { noStand: true, soft: true }); return { h, body, x, z, lift, rad, vx: rand(-0.3, 0.3), vz: rand(-0.3, 0.3), i, ry: rand(0, 6) }; });
  const n = crowd(r, 26), cups = r.swarm("mug", n, { colors: ["#f4f0e6", "#c94f4f", "#3f6ea8", "#e2b23c", "#4f8a5b"] }), cl = Array.from({ length: n }, () => ({ x: rand(-5, 5), z: rand(-4, 4.5), ry: rand(0, 6), s: rand(1.2, 2) }));
  const ducks = r.swarm("duck", 3, { colors: ["#ffd21f"] });
  const wave = (x, z, t) => Math.sin(x * 1.7 + t * 1.6) * 0.022 + Math.sin(z * 2.3 - t * 1.2) * 0.018;
  r.tick((dt, t) => {
    const a = geo.attributes.position.array; for (let i = 0; i < a.length; i += 3) a[i + 1] = base[i + 1] + wave(base[i], base[i + 2], t); geo.attributes.position.needsUpdate = true; geo.computeVertexNormals();
    stream.forEach((s, i) => { s.scale.x = s.scale.z = 1 + Math.sin(t * 13 + i) * 0.07; if (Math.random() < dt * 14) r.burst("coffee", s.position.x, L + 0.05, -3.5, 2, { up: 2 }); });
    for (const f of floats) {
      f.vx += (Math.sin(t * 0.21 + f.i * 2) * 0.35 - f.vx) * dt * 0.5; f.vz += (Math.cos(t * 0.17 + f.i) * 0.3 + (f.z < -1.5 ? 0.35 : 0) - f.vz) * dt * 0.5;
      if (r.here) { const dx = f.x - r.p.x, dz = f.z - r.p.z, d = Math.hypot(dx, dz); if (d < f.rad + 0.42) { f.vx += (dx / d) * dt * 9; f.vz += (dz / d) * dt * 9; } }
      for (const g of floats) if (g !== f) { const dx = f.x - g.x, dz = f.z - g.z, d = Math.hypot(dx, dz) || 1, m = f.rad + g.rad; if (d < m) { f.x += (dx / d) * (m - d) * 0.5; f.z += (dz / d) * (m - d) * 0.5; } }
      f.x = clamp(f.x + f.vx * dt, -4.6, 4.6); f.z = clamp(f.z + f.vz * dt, -2.1, 4.1);
      f.ry += dt * 0.12 * (f.i % 2 ? 1 : -1); f.body.x = f.x; f.body.z = f.z; f.body.off = r.blocksDoor(f.x, f.z, 0);
      f.h.obj.position.set(f.x, L - 0.18 + f.lift - 0.1 + wave(f.x, f.z, t) * 1.5, f.z); f.h.obj.rotation.set(Math.sin(t + f.i) * 0.07, f.ry, Math.cos(t * 0.8 + f.i) * 0.07);
    }
    cl.forEach((c, i) => { c.x += Math.sin(t * 0.3 + i) * dt * 0.12; c.z += Math.cos(t * 0.23 + i * 2) * dt * 0.12; cups.set(i, c.x, L - 0.03 + wave(c.x, c.z, t), c.z, Math.sin(t + i) * 0.25, c.ry + t * 0.1, Math.cos(t * 1.1 + i) * 0.2, c.s); });
    for (let i = 0; i < 3; i++) { const x = Math.sin(t * 0.13 + i * 2.1) * 3.6, z = 1 + Math.cos(t * 0.11 + i * 2.1) * 2.6; ducks.set(i, x, L - 0.06 + wave(x, z, t), z, 0, t * 0.2 + i * 2, 0, 0.5); }
    if (r.here && r.game.player.moving && Math.random() < dt * 3) { r.sfx("splash", r.p.x, 0.3, r.p.z, { vol: 0.35, rate: rand(0.8, 1.3) }); r.burst("coffee", r.p.x, L, r.p.z, 4, { up: 1.2 }); }
    if (Math.random() < dt * 3) r.burst("smoke", rand(-4, 4), L + 0.1, rand(-3, 4), 1, { alpha: 0.16, size: [0.4, 0.8], life: [2, 3.5] });
  });
  const a = r.person(4, { x: 3.2, z: -3.4, ry: -0.6, pose: "shrug" }); a.title = "Barista"; a.lookAt = "player"; chatty(r, a, ["I pressed \"large\".", "Do you want room for milk? There's no room for milk.", "It's decaf. That's the real tragedy."]);
  r.use({ x: 0, y: 1.5, z: -3.4, size: 1, range: 2.4, label: "PRESS OFF", on: () => { r.sfx("beep", 0, 1.5, -3.6); r.burst("coffee", 0, 1.8, -3.2, 50, { up: 3 }); r.game.player.shake = 0.5; r.msg(pick(["\"Off\" is a subscription feature.", "It says: \"One more cup?\" It isn't asking.", "The button is decorative. The coffee is not."])); } });
  r.sign("Please do not talk to me before my coffee. This is before my coffee.", { w: 1, y: 1.75 }); r.poster("Drive", "Is mostly caffeine.");
});

// ---------- 18. The Dinosaur Department ----------
const dino_department = G((r) => {
  r.look({ floor: { tex: "carpet_grid", color: "#8a9a5f" }, wall: { tex: "plaster", color: "#ece5cf", bands: [{ y0: 0, y1: 1, color: "#5f8a4f" }] }, skirt: "#34502c" });
  r.panels(3, 2, { power: 0.95 });
  const colors = ["#b5653a", "#5f9a4f", "#6a7fc0", "#c0a03f", "#b05a8a"], names = ["Rex from Sales", "Dinah from Payroll", "Terry Dactyl", "Steg from IT", "Try Sarah"];
  const ds = [desk(r, -4, -3, 0.1), desk(r, 4, -3, -0.1), desk(r, -4.2, 3.2, Math.PI)];
  const dinos = colors.map((c, i) => { const d = ds[i]; const a = r.actor("dino", { colors: { Suit: c }, x: d ? d.sit[0] : i === 3 ? 1.5 : -1, z: d ? d.sit[1] + (i === 2 ? -0.35 : 0.35) : i === 3 ? 1 : -1, ry: d ? d.sitRy : 0, scale: rand(0.86, 0.98) }); a.title = names[i]; a.desk = d; return a; });
  ds.forEach((d) => d.chair && r.removeProp(d.chair));
  const lines = ["Rawr. That means: per my last email.", "RAWR! Sorry. The fan in this suit is very loud.", "My arms are too short for this keyboard. And for hugs.", "We went extinct once. Then came the open-plan office.", "Who ate the intern? Show of tiny hands.", "The meteor is in the calendar for Thursday.", "I'm not slow. I'm in an inflatable."];
  r.every(2.4, 5, () => { if (!r.here) return; const d = pick(dinos); d.talk = 1; r.sfx("roar", d.x, 1.6, d.z, { size: rand(0.7, 1.3), vol: 0.55 }); });
  r.tick((dt, t) => { for (const d of dinos) if (!d.desk) d.wander(1.15, dt, 2.5); else if (d.kind) d.lean = Math.sin(t * 3 + d.x) * 0.03; });
  dinos.forEach((d) => { let ready = 0; r.use({ actor: d, size: 0.6, label: "SAY RAWR", when: () => r.t > ready, on: () => { ready = r.t + 3; r.sfx("roar", d.x, 1.6, d.z, { size: 1.2 }); d.lookAt = "player"; d.rest = 4; d.speed = 0; r.say(d, pick(lines), { pitch: 0.8 }); r.after(4, () => { d.lookAt = null; }); } }); });
  r.prop("cardboard_box", 5.6, 4.6); r.prop("plant", 5.7, -0.9, { s: 1.5 }); r.prop("plant", -5.8, 0.8, { s: 1.6 }); r.prop("plant", 1.9, -4.9, { s: 1.3 });
  r.sign("Days since last extinction: 24,107,000,000", { w: 0.9 }); r.poster("Adapt", "Or become petrol."); r.poster("Reach", "For the keyboard."); dress(r, 3);
});

// ---------- 19. The Disco Office ----------
const DISCO = ["#ff3d7f", "#ffb02e", "#3cf0c0", "#3c8cff", "#b04dff", "#ffe94d"];
/** Moves a desk and everything on it as one piece: up, a turn and a small tilt around the desk. */
function hopTogether([lead, ...kids], up, turn, tilt) {
  if (!lead.move) return;
  lead.move({ y: up, ry: turn, rz: tilt });
  const c = Math.cos(lead.ry), s = Math.sin(lead.ry), c2 = Math.cos(lead.ry + turn), s2 = Math.sin(lead.ry + turn);
  for (const p of kids) {
    const ox = p.x - lead.x, oy = p.y - lead.y, oz = p.z - lead.z, rel = p.ry - lead.ry;
    const lx = ox * c - oz * s, lz = ox * s + oz * c, tx = lx - oy * tilt;
    p.move({ x: tx * c2 + lz * s2 - ox, y: up + lx * tilt, z: lz * c2 - tx * s2 - oz, ry: turn, rx: -tilt * Math.sin(rel), rz: tilt * Math.cos(rel) });
  }
}
const disco_office = G((r) => {
  r.look({ floor: { tex: "carpet", color: "#2c2350" }, wall: { tex: "plaster", color: "#5a4a90", bands: [{ y0: 1.2, y1: 1.3, color: "#ff3d7f" }] }, skirt: "#17102e", ceil: { tex: "ceiling", color: "#6a5a9c" } });
  r.mood = { ...r.mood, ambient: 0.24, color: "#c9b4ff", env: 0.3, key: 0.45, keyColor: "#e0ccff", fog: 0.012, fogColor: "#1c1238" };
  r.music = "disco";
  const lamps = [[-2.6, -2.6], [2.6, 2.6], [-2.6, 2.6], [2.6, -2.6]].map(([x, z], i) => r.lamp(x, 2.9, z, { color: DISCO[i], power: 1.3, reach: 7 }));
  // a floor that lights up in time
  const N = 8, cells = new THREE.InstancedMesh(new THREE.BoxGeometry(0.66, 0.04, 0.66), r.own(new THREE.MeshBasicMaterial()), N * N), M = new THREE.Matrix4(), C = new THREE.Color();
  for (let i = 0; i < N * N; i++) { M.makeTranslation(((i % N) - 3.5) * 0.7, 0.02, (Math.floor(i / N) - 3.5) * 0.7); cells.setMatrixAt(i, M); cells.setColorAt(i, C.set("#222")); } r.add(cells);
  r.mesh(boxGeo(5.76, 0.03, 5.76, "#101018", "gloss"), 0, 0.012, 0, undefined, false);
  const ballY = 2.75, b = r.rig("disco_ball", 0, 0, { y: ballY, solid: false, s: 1.25 }); r.mesh(cylGeo(0.012, 0.012, 0.7, "#c9ced4", "metal", 8), 0, ballY + 0.6, 0);
  // spots of light thrown on the walls, floor and ceiling
  const dotTex = r.own(canvasTexture(64, 64, (g) => { const gr = g.createRadialGradient(32, 32, 4, 32, 32, 32); gr.addColorStop(0, "#fff"); gr.addColorStop(0.45, "#aaa"); gr.addColorStop(1, "#000"); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); }));
  const nd = crowd(r, 90), dots = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.34, 0.34), r.own(new THREE.MeshBasicMaterial({ map: dotTex, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, side: THREE.DoubleSide, opacity: 0.8 })), nd); dots.frustumCulled = false; r.add(dots);
  const dirs = Array.from({ length: nd }, (_, i) => { const y = 1 - (2 * (i + 0.5)) / nd, a = i * 2.39996; return { a, y, s: Math.sqrt(1 - y * y) }; }); dirs.forEach((d, i) => dots.setColorAt(i, C.set(DISCO[i % 6]).lerp(new THREE.Color("#fff"), 0.35)));
  const P = new THREE.Vector3(), Q = new THREE.Quaternion(), S = new THREE.Vector3(1, 1, 1), F = new THREE.Vector3(0, 0, 1), NN = new THREE.Vector3();
  const hops = []; // furniture that can't help itself
  for (const [x, z, ry] of [[-4.2, -3.7, 0.4], [4.2, -3.7, -0.4], [-4.2, 3.7, 2.7], [4.2, 3.7, -2.7]]) { const d = desk(r, x, z, ry, { plain: true }); hops.push([d, ...d.kids]); }
  for (const [n, x, z] of [["filing_cabinet", -5, -1.6], ["plant", 5, -1.5], ["water_cooler", -5.1, 1.7], ["photocopier", 4.7, 1.8]]) hops.push([r.prop(n, x, z, { ry: x < 0 ? 1.57 : -1.57, plain: true })]);
  r.tops = r.tops.filter((p) => !hops.some((g) => g.includes(p))); // nothing to find on furniture that jumps
  const crew = [[-1.4, -1], [1.3, -1.3], [1.5, 1.2], [-1.2, 1.5], [0, 0.1]].map(([x, z], i) => { const a = r.person(i * 2 + 2, { x, z, y: 0.04, ry: rand(0, 6), pose: "dance" }); chatty(r, a, ["Wooo! Quarterly results!", "This is my cardio and my career!", "The copier taught me this one!", "You can dance if you want to. It's in your contract."], "DANCE"); return a; });
  let beat = -1;
  r.tick((dt, t) => {
    const bt = t * 2, n = Math.floor(bt), f = bt - n;
    b.obj.rotation.y += dt * 0.7;
    if (n !== beat) { beat = n; for (let i = 0; i < N * N; i++) { const x = i % N, y = Math.floor(i / N), k = [x + y + n, (x ^ y) + n, Math.round(Math.hypot(x - 3.5, y - 3.5)) - n + 60, x * 3 + y * 5 + n * 7][Math.floor(n / 8) % 4]; cells.setColorAt(i, C.set(DISCO[((k % 6) + 6) % 6]).multiplyScalar((x + y + n) % 2 ? 0.95 : 0.35)); } cells.instanceColor.needsUpdate = true; lamps.forEach((l, i) => { l.color = DISCO[(i + n) % 6]; }); }
    lamps.forEach((l) => { l.on = 0.5 + 0.7 * (1 - f) ** 2; });
    const bounce = Math.abs(Math.sin(bt * Math.PI)); hops.forEach((g, i) => { const w = Math.sin(bt * Math.PI + i); hopTogether(g, (i % 2 ? bounce : 1 - bounce) * 0.11, w * 0.05, w * 0.02); });
    crew.forEach((a, i) => { a.ry += dt * Math.sin(t * 0.7 + i) * 0.9; });
    dirs.forEach((d, i) => { const a = d.a + b.obj.rotation.y, dx = Math.cos(a) * d.s, dz = Math.sin(a) * d.s, dy = d.y; const tx = dx ? ((dx > 0 ? r.hw : -r.hw) * 0.995) / dx : 1e9, tz = dz ? ((dz > 0 ? r.hd : -r.hd) * 0.995) / dz : 1e9, ty = dy > 0 ? (r.H - 0.02 - ballY) / dy : (0.05 - ballY) / dy, k = Math.min(tx, tz, ty); P.set(dx * k, ballY + dy * k, dz * k); NN.set(k === tx ? -Math.sign(dx) : 0, k === ty ? -Math.sign(dy) : 0, k === tz ? -Math.sign(dz) : 0); dots.setMatrixAt(i, M.compose(P, Q.setFromUnitVectors(F, NN), S)); }); dots.instanceMatrix.needsUpdate = true;
  });
  r.sign("Dance like nobody is updating your file.", { w: 0.9 }); r.poster("Groove", "Is a transferable skill.");
});

// ---------- 20. The Surprise Birthday Room ----------
const birthday = G((r) => {
  r.look({ floor: { tex: "carpet", color: "#5a6ea8" }, wall: { tex: "plaster", color: "#fbeedd", bands: [{ y0: 0, y1: 0.95, color: "#f08fa8" }] }, skirt: "#b5506c" });
  r.panels(2, 2, { power: 1 });
  r.prop("round_table", 0, -0.3, { plain: true, top: false, s: [1.5, 1, 1.5], keep: true });
  const cake = r.rig("cake", 0, -0.3, { y: 0.76, s: 0.62, solid: false });
  const crew = [[-2.4, -2.4], [0, -3.0], [2.4, -2.2], [-3, 0.6], [3.1, 0.8], [1.6, 2.2], [-1.8, 2.3]].map(([x, z], i) => { const c = CAST[(i * 3 + 1) % 14]; const a = r.person(0, { look: { hide: c.hide.filter((h) => h !== "PartyHat" && h !== "Cap").concat("Cap"), colors: { ...c.colors, Cap: ["#ff4d6d", "#ffd23f", "#3ddc97", "#4d8dff"][i % 4] } }, x, z, solid: false }); a.face(0, 3); a.title = ["Brenda", "Gary", "Mo", "Linda", "Kevin", "Janet", "Dave"][i]; return a; });
  const balloons = r.swarm("balloon", 18, { colors: ["#ff4d6d", "#ffd23f", "#3ddc97", "#4d8dff", "#a283ff"] }), bl = Array.from({ length: 18 }, (_, i) => ({ x: Math.cos(i * 2.4) * rand(2.5, 4.9), z: Math.sin(i * 2.4) * rand(2.5, 4.9), y: rand(1.7, 2.7) }));
  r.tick((dt, t) => bl.forEach((b, i) => balloons.set(i, b.x + Math.sin(t * 0.6 + i) * 0.08, b.y + Math.sin(t * 0.9 + i * 2) * 0.07, b.z, 0, i, Math.sin(t * 0.7 + i) * 0.06, 1)));
  const banner = panel(r.own(canvasTexture(1024, 200, (g) => { g.fillStyle = "#c22a6a"; g.fillRect(0, 0, 1024, 200); g.font = "800 92px Sora"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = "#ffe27a"; g.fillText("HAPPY BIRTHDAY [NAME]", 512, 106, 960); })), 4.6, 0.9); const bp = r.wallPoint("N", 0, 0.08); banner.position.set(bp.x, 2.75, bp.z); r.add(banner);
  const go = () => {
    r.state.done = 1; r.setLevel(1); r.sfx("cheer"); r.sfx("horn"); r.game.player.shake = 0.5;
    crew.forEach((a, i) => { a.pose = "cheer"; over(r, 0.25, (u) => { a.y = -1.1 * (1 - smooth(u)); }); a.lookAt = "player"; r.burst("confetti", a.x, 1.6, a.z, 22, { up: 4 }); r.after(4 + i * 0.3, () => { a.pose = pick(["stand", "shrug"]); }); });
    r.say(crew[1], "SURPRISE!", { pitch: 1.2 });
    r.after(3.2, () => r.say(crew[0], "Happy birthday... uh... whose birthday is it?")); r.after(6.6, () => r.say(crew[2], "I thought it was yours.")); r.after(9.4, () => r.say(crew[4], "It's nobody's. We just like the dark.")); r.after(12.5, () => crew.forEach((a) => { a.pose = "stand"; }));
  };
  if (!r.state.done) { crew.forEach((a) => { a.y = -1.1; }); r.setLevel(0.1); r.onEnter(() => { if (!r.state.done) r.after(1.5, go); }); }
  const boom = () => { r.sfx("boing", 0, 1, 0); over(r, 0.6, (u) => { cake.obj.scale.setScalar(0.62 * (1 + Math.sin(u * 22) * 0.12 * (1 - u) + u * 0.25)); }, () => { cake.obj.scale.setScalar(0.62); r.sfx("pop", 0, 1.4, -0.3); r.sfx("tada"); r.burst("confetti", 0, 1.8, -0.3, 150, { up: 6, speed: [2, 7] }); r.burst("star", 0, 1.8, -0.3, 30); r.game.player.shake = 0.6; r.shove(r.p.x, r.p.z + 0.3, 1.2); }); };
  r.use({ x: 0, y: 1.2, z: -0.3, size: 0.8, label: () => (r.state.done ? "CUT THE CAKE" : "FIND LIGHT SWITCH"), on: () => { if (!r.state.done) return go(); boom(); r.msg(pick(["The cake is load-bearing.", "It's confetti. All the way through.", "Serves 40. Or one confetti cannon."])); } });
  crew.forEach((a) => chatty(r, a, ["Did you sign the card? Nobody signed the card.", "I've been crouching since 9 a.m.", "Is it YOUR birthday? Please say yes.", "We do this every day. Morale is mostly confetti."]));
  r.prop("couch", -4.5, -4.4, { ry: 0.5, color: "#4d8dff" }); r.prop("trash_bin", 4.8, 4.6); r.sign("Birthdays are limited to one per year.", {}); dress(r, 2, ["plant", "water_cooler"]);
});

// ---------- 21. The Inflatable Room ----------
const inflatable_room = G((r) => {
  r.look({ floor: { tex: "corduroy", color: "#4db7e8" }, wall: { tex: "corduroy", color: "#ffd75e", bands: [{ y0: 0, y1: 1.6, color: "#ff7a8a" }, { y0: 3.2, y1: 5, color: "#7adf9c" }] }, skirt: null, ceil: { tex: "corduroy", color: "#f7f3ff" } });
  r.mood = { ...r.mood, ambient: 0.6, env: 0.6 }; r.panels(2, 2, { power: 1.1, reach: 9 });
  const dome = tint(dressGeometry(new THREE.SphereGeometry(1, 28, 10, 0, 6.3, 0, 1.5), "#ffffff", "gloss")), pads = [[-3, -3, 1.1], [3, -3, 1.1], [3, 3, 1.2], [-3, 3, 1.2], [0, 0, 1.5]].map(([x, z, R], i) => ({ x, z, R, i, sq: 0 }));
  const ds = r.swarm(dome, pads.length, { colors: ["#ff9a3c", "#b48bff", "#5fd35f", "#ff6fae", "#ffe04d"] });
  r.tick((dt) => pads.forEach((p) => { p.sq = damp(p.sq, 0, 5, dt); ds.set(p.i, p.x, 0, p.z); const a = ds.meshes[0].instanceMatrix.array, k = p.i * 16; a[k] = a[k + 10] = p.R * (1 + p.sq * 0.12); a[k + 5] = 0.42 * (1 - p.sq * 0.7); }));
  const boing = (v, x, z) => { const pl = r.game.player; pl.vel.y = v; pl.pos.y += 0.02; r.sfx("boing", x, 0.3, z, { rate: 6 / v }); };
  r.tick(() => { if (!r.here) return; const pl = r.game.player; if (pl.air) return; for (const p of pads) { const d = r.range(p.x, p.z); if (d < p.R) { p.sq = 1; boing(rand(7.4, 8.6), p.x, p.z); r.shove(r.p.x - p.x + rand(-0.4, 0.4), r.p.z - p.z + rand(-0.4, 0.4), 0.9); return; } } });
  let combo = 0; r.landed = () => { if (pads.some((p) => r.range(p.x, p.z) < p.R)) return; if (++combo < 3) boing(5.2 - combo * 1.6, r.p.x, r.p.z); else combo = 0; };
  for (const [n, x, z, ry, c] of [["inflatable_chair", -4.6, 0.8, 1.6, "#ff5d8f"], ["inflatable_chair", 4.6, -0.9, -1.6, "#5d8fff"], ["inflatable_flamingo", 4.4, 1.1, -2, "#ff8ac0"], ["inflatable_flamingo", -1.3, -4.5, 0.4, "#ff8ac0"], ["inflatable_chair", 1.4, 4.6, 3.1, "#5fd35f"]]) r.prop(n, x, z, { ry, color: c });
  const bn = crowd(r, 12), bb = r.swarm(tint(dressGeometry(new THREE.SphereGeometry(0.42, 22, 16), "#ffffff", "gloss")), bn, { colors: ["#ff6b6b", "#ffd93d", "#4dd3ff", "#8be36b", "#c48bff"] });
  new Loose(r, bb, { radius: 0.42, gravity: 3.2, bounce: 0.86, drag: 0.25, friction: 0.4, kick: 2.6, restless: true, onKick: (i, b) => { if (!(b.said > r.t)) { b.said = r.t + 0.6; r.sfx("boing", b.x, 0.5, b.z, { vol: 0.5, rate: 1.4 }); } }, force: (b) => { if (b.y < 0.45 && Math.random() < 0.008) b.vy = rand(2.5, 4); } }).scatter(0.5, 3);
  const a = r.person(7, { x: -1.6, z: 2, pose: "cheer", solid: false }); a.title = "Head of Ups and Downs"; r.tick((dt, t) => { a.y = Math.abs(Math.sin(t * 2.6)) * 1.3; a.lookAt = "player"; if (a.y < 0.05 && Math.random() < 0.2) r.sfx("boing", a.x, 0.2, a.z, { vol: 0.25, rate: 1.2 }); });
  chatty(r, a, ["I! Can't! Stop! It's! Been! A! Week!", "Sales! Are! Up! Now! Down! Now! Up!", "Sharp! Objects! Are! Banned!"]);
  r.sign("No shoes. No pens. No staplers. No regrets.", { w: 0.9, y: 1.8 });
});

// ---------- 22. The Hamster Accountant ----------
const hamster_accountant = G((r) => {
  r.look({ floor: { tex: "wood", color: "#a8703f" }, wall: { tex: "plaster", color: "#3f5f4c", rails: [[1.0, 0.08, 0.04, "#6c4424", "wood"], [2.7, 0.1, 0.05, "#6c4424", "wood"]], bands: [{ y0: 0, y1: 1, color: "#7c4f2b" }] }, skirt: "#4a2c18" });
  r.floorSound = "hard"; r.mood = { ...r.mood, ambient: 0.36, keyColor: "#ffe6c0" }; r.lamp(0, 2.6, 0, { color: "#ffdcae", power: 0.9, reach: 8 }); r.lamp(-0.9, 1.9, -2.2, { color: "#ffcf8a", power: 0.9, reach: 5 }); r.lamp(0, 2.5, 3, { color: "#ffdcae", power: 0.6, reach: 7 });
  const z = -2.1, K = 1.35, top = 0.8 * K; r.prop("desk_exec", 0, z, { s: K, plain: true, top: false }); r.prop("chair_office", 0, -3.4, { s: 1.5, color: "#5a3a22", plain: true });
  const h = r.actor("hamster", { x: 0, y: top, z: z - 0.1, scale: 0.75, solid: false }); h.title = "H. Amster, CPA"; h.voice = "tiny";
  for (const [x, dz, s] of [[-1.15, -0.2, 2], [-1.15, 0.2, 1.6], [1.15, -0.25, 2.2], [1.1, 0.25, 1.7], [0.75, -0.35, 1.5]]) { r.prop("paper_stack", x, z + dz, { y: top, s, solid: false, ry: rand(-0.3, 0.3) }); r.prop("paper_stack", x + 0.03, z + dz, { y: top + 0.09 * s, s: s * 0.95, solid: false, ry: rand(-0.4, 0.4) }); }
  r.prop("lamp", -0.75, z - 0.25, { y: top, s: 1.4 }); r.prop("mug", 0.5, z + 0.35, { y: top, s: 1.4, solid: false, color: "#c94f4f" });
  // an adding machine with a very long answer
  r.mesh(mergeGeo([at(boxGeo(0.34, 0.12, 0.3, "#e7e0cc", "plastic"), 0, 0.06, 0), at(boxGeo(0.3, 0.1, 0.1, "#3a3f47", "plastic"), 0, 0.16, -0.08), ...Array.from({ length: 12 }, (_, i) => at(boxGeo(0.045, 0.03, 0.045, i % 4 === 3 ? "#d8402f" : "#4b525b", "plastic"), -0.1 + (i % 4) * 0.066, 0.13, -0.01 + Math.floor(i / 4) * 0.055))]), 0.0, top, z + 0.32);
  const tape = r.mesh(boxGeo(0.14, 0.004, 2.4, "#fbf7ea", "paper"), 0, 0.02, z + 1.9); tape.position.y = 0.012; r.mesh(at(boxGeo(0.14, top, 0.004, "#fbf7ea", "paper"), 0, 0, 0, 0, 0.06), 0, top / 2, z + 0.72);
  let t0 = 0; r.tick((dt, t) => { t0 += dt; tape.scale.z = 0.5 + (t0 % 14) / 14; tape.position.z = z + 0.75 + 1.2 * tape.scale.z; h.x = Math.sin(t * 0.5) * 0.12; });
  r.every(0.14, 0.5, () => r.sfx(Math.random() < 0.12 ? "coin" : "type", 0, 1.2, z, { vol: 0.35, rate: rand(1.2, 1.7) })); r.every(4, 7, () => r.burst("paper", rand(-1, 1), top + 0.4, z, 3));
  const lines = ["I have audited your pockets. Disappointing.", "You owe this company eleven sunflower seeds. Plus tax.", "Line 14: one wheel. Line 15: another wheel. Business is turning.", "I work for peanuts. It's in the contract. Clause 3.", "Your expenses include \"one (1) exit\". Denied.", "Do not tap the glasses. They are prescription."];
  r.onEnter(() => r.after(1.2, () => { h.lookAt = "player"; r.sfx("hamster", 0, 1.4, z); r.say(h, lines[0], { pitch: 1.6 }); r.after(4, () => { h.lookAt = null; }); }));
  let i = 1; r.use({ actor: h, size: 0.7, range: 2.6, label: "REQUEST AN AUDIT", on: () => { r.sfx("hamster", 0, 1.4, z); h.lookAt = "player"; r.say(h, lines[i++ % lines.length], { pitch: 1.6 }); r.after(4, () => { h.lookAt = null; }); } });
  for (const x of [-3.6, 3.6]) for (const q of [-3.9, -3.4, -2.9]) r.prop("filing_cabinet", x, q, { ry: x < 0 ? 1.57 : -1.57 }); r.prop("bookshelf", -3.8, 0.4, { ry: 1.57 }); r.prop("bookshelf", 3.8, 0.4, { ry: -1.57 }); r.prop("chair_plain", 0.9, 0.6, { ry: Math.PI + 0.3, color: "#6a3a2a" }); r.prop("hamster_wheel", 2.8, 3.1, { ry: 2.2, s: 0.7 });
  r.sign("Accounting. Please knock quietly. Then pay.", { w: 0.85 }); r.poster("Numbers", "They go up. Then we nap.");
});

// ---------- 23. The Balloon Explosion Room ----------
const BAL = ["#ff4d6d", "#ffd23f", "#3ddc97", "#4d8dff", "#a283ff", "#ff9a3c", "#ff8ad8"];
const balloon_room = G((r) => {
  r.look({ floor: { tex: "carpet", color: "#8a6ab0" }, wall: { tex: "plaster", color: "#fdf5e6", bands: [{ y0: 0, y1: 0.9, color: "#7fc7e8" }] }, skirt: "#4f3a78" });
  r.panels(2, 2); desk(r, -2.8, -2.8, 0.3); desk(r, 2.8, 2.8, Math.PI + 0.3);
  const n = crowd(r, 84), sw = r.swarm("balloon", n, { colors: BAL });
  let pops = 0;
  const loose = new Loose(r, sw, { radius: 0.2, gravity: 0.55, bounce: 0.6, drag: 1.9, float: true, roll: false, friction: 0.5, restless: true, kick: 0.9, force: (b, dt) => { b.vx += Math.sin(r.t * 0.7 + b.i) * dt * 0.35; b.vz += Math.cos(r.t * 0.6 + b.i * 2) * dt * 0.35; if (b.y < b.hover) b.vy += dt * 1.6; b.tilt = b.vz * 0.4; b.tiltZ = -b.vx * 0.4; if (!b.on) b.on = true; },
    onKick: (i, b) => { if (!b.on || b.safe > r.t) return; const roll = Math.random(); b.safe = r.t + 0.8; const c = BAL[i % 7];
      if (roll < 0.28) { r.sfx("squeak", b.x, b.y, b.z, { vol: 0.5, rate: rand(0.8, 1.5) }); return; }
      r.sfx("pop", b.x, b.y, b.z, { rate: rand(0.8, 1.3) }); r.burst("scrap", b.x, b.y, b.z, 9, { colors: [c] }); if (roll > 0.6) { r.burst("confetti", b.x, b.y, b.z, 26); r.sfx("tada", b.x, b.y, b.z, { vol: 0.25 }); }
      b.on = false; pops++; r.after(rand(6, 12), () => { const p = r.freePoint(0.3); loose.put(i, p.x, 0.25, p.z); b.hover = rand(0.6, 2.4); });
      for (const q of loose.list) { const d = Math.hypot(q.x - b.x, q.y - b.y, q.z - b.z); if (q !== b && d < 1.1) { q.vx += (q.x - b.x) * 2.4; q.vz += (q.z - b.z) * 2.4; q.vy += 1; } }
      if (pops === 12) r.msg("That's coming out of the party budget."); if (pops === 30) r.msg("Thirty balloons. You monster. Keep going."); } });
  loose.list.forEach((b) => { b.hover = rand(0.5, 2.5); const p = r.freePoint(0.3); loose.put(b.i, p.x, rand(0.4, 2.6), p.z); });
  const a = r.person(10, { x: 0.8, z: -3.4, pose: "scream" }); a.title = "Person afraid of balloons"; r.tick(() => { a.pose = a.talk > 0 ? "scream" : "stand"; a.lookAt = "player"; }); chatty(r, a, ["DON'T POP THEM! They know my name!", "Every bang takes a year off my pension!", "I asked for a transfer. They sent more balloons."]);
  r.sign("Do not pop. We mean it. Oh, go on then.", { style: "caution", w: 0.85 }); r.poster("Inflation", "Is under control."); dress(r, 2, ["plant", "filing_cabinet"]);
});

// ---------- 24. The Chicken Department ----------
const chicken_department = G((r) => {
  r.look({ floor: { tex: "floorboards", color: "#cfa873" }, wall: { tex: "wood", color: "#d9b27a", bands: [{ y0: 0, y1: 0.9, color: "#a8453a" }], rails: [[0.9, 0.06, 0.03, "#f4efe0", "wood"]] }, skirt: "#f4efe0" });
  r.floorSound = "hard"; r.panels(2, 2, { color: "#ffe9c4" });
  desk(r, -3.8, -2.8, 0.1); desk(r, 3.8, -2.8, -0.1); desk(r, -3.8, 2.8, Math.PI); r.prop("cardboard_box", 4.9, 3.7, {}); r.prop("cardboard_box", 4.2, 4.1, { s: 0.8 });
  const n = Math.max(9, Math.round(24 * Math.min(1, r.quality.crowd))), colors = ["#ffffff", "#f3e6cf", "#c98a4b", "#6b4a34", "#fff4d6"];
  const flock = Array.from({ length: n }, (_, i) => { const p = r.freePoint(0.35), c = r.actor("chicken", { look: { hide: ["Tie"] }, colors: { Feather: colors[i % 5] }, x: p.x, z: p.z, ry: rand(0, 6), scale: rand(0.75, 1), solid: false }); c.pace = rand(1.2, 2.6); return c; });
  flock.slice(0, 2).forEach((c, i) => { const d = r.tops[i]; if (d) { c.x = d.x + 0.3; c.z = d.z; c.y = 0.75; c.fix = true; } });
  r.tick((dt) => { for (const c of flock) { if (c.fix) { c.peck = true; continue; } const scared = r.here && c.range < 1; if (scared && !c.fly) { c.fly = 0.7; c.goal = null; c.rest = 0; if (Math.random() < 0.4) r.sfx("squawk", c.x, 0.4, c.z, { vol: 0.45 }); r.burst("feather", c.x, 0.5, c.z, 2); } if (c.fly > 0) { c.fly -= dt; c.flap = true; const dx = c.x - r.p.x, dz = c.z - r.p.z, d = Math.hypot(dx, dz) || 1; c.step(c.x + (dx / d) * 2, c.z + (dz / d) * 2, 3.6, dt); c.y = Math.sin(clamp(c.fly / 0.7) * Math.PI) * 0.35; } else { c.fly = 0; c.y = 0; c.flap = false; c.wander(c.pace, dt, 1.6); c.peck = c.rest > 0; } } });
  r.every(0.3, 1.1, () => { const c = pick(flock); r.sfx("cluck", c.x, 0.4, c.z, { vol: 0.5, rate: rand(0.8, 1.3) }); });
  // management
  const ceo = r.actor("chicken", { x: 0, z: -3.9, scale: 1.55, colors: { Feather: "#ffffff", Tie: "#c22a36" } }); ceo.title = "Chief Egg-secutive"; ceo.lookAt = "player"; ceo.neck = 1; let calm = 0;
  const bawk = ["BAWK! Your quarterly eggs are LATE!", "BAWK BAWK! Walk with me! Faster!", "BAWK! I'm putting this in your permanent feather!", "BAWK! Synergy! BAWK!"];
  r.onEnter(() => { calm = 1.6; r.after(1.2, () => { r.sfx("squawk", ceo.x, 1, ceo.z); r.say(ceo, bawk[0], { voice: "duck", pitch: 1.3 }); }); });
  r.tick((dt) => { if (!r.here) return; if (calm > 0) { calm -= dt; ceo.flap = false; ceo.speed = 0; ceo.face(r.p.x, r.p.z, dt); return; } ceo.flap = true; ceo.step(r.p.x, r.p.z, 2.9, dt, 0.5); if (ceo.range < 0.85) { calm = 3; r.sfx("sting"); r.shove(r.p.x - ceo.x, r.p.z - ceo.z, 4); r.burst("feather", ceo.x, 0.9, ceo.z, 14); r.game.player.shake = 0.3; r.say(ceo, pick(bawk), { voice: "duck", pitch: 1.3 }); } });
  r.use({ actor: ceo, size: 0.6, label: "OFFER A REPORT", on: () => { calm = 6; r.sfx("cluck", ceo.x, 0.8, ceo.z); r.burst("scrap", ceo.x, 0.9, ceo.z, 14, { colors: ["#fff"] }); r.msg("The chicken eats your report. It's the best review you've had."); } });
  for (let i = 0; i < 9; i++) r.mesh(sphereGeo(0.05, "#fff3df", "plastic").scale(1, 1.25, 1), rand(-5, 5), 0.055, rand(-4, 4));
  r.sign("All staff are free-range. Within reason.", { w: 0.85 }); r.poster("Hatch", "A plan."); r.poster("Cross", "The road. Report why."); dress(r, 2, ["plant", "filing_cabinet"]);
});

// ---------- 25. The Paper Tornado ----------
const paper_tornado = G((r) => {
  r.look({ floor: { tex: "concrete", color: "#a9b4bd" }, wall: { tex: "concrete", color: "#d3dade", bands: [{ y0: 0, y1: 1.2, color: "#4f7486" }] }, skirt: "#2c4450", ceil: { tex: "concrete", color: "#c9d1d6" } });
  r.floorSound = "hard"; r.panels(2, 2, { power: 1, reach: 9 });
  const fan = r.rig("fan_giant", 0, -5.1, { s: 1.25, solid: true }); const loop = r.loop("fan", 0, 1.5, -5, { vol: 0.9 });
  const n = crowd(r, 340), geo = tint(boxGeo(0.21, 0.28, 0.004, "#ffffff", "paper")), sw = r.swarm(geo, n, { colors: ["#ffffff", "#f7f2e2", "#eef4ff", "#fff3b0"], shadow: false });
  const list = Array.from({ length: n }, (_, i) => ({ h: Math.random(), a: rand(0, 6.28), s: rand(0.8, 1.3), w: rand(0.7, 1.4), j: rand(-0.3, 0.3), fx: rand(-5, 5), fz: rand(-5, 5.6), i }));
  let power = 1, on = true, cx = 0, cz = 0.4;
  r.tick((dt, t) => {
    power = damp(power, on ? 1 : 0, on ? 0.9 : 0.7, dt); fan.parts.Blades.rotation.z += dt * 16 * power;
    cx = Math.sin(t * 0.31) * 1.5; cz = 0.5 + Math.cos(t * 0.23) * 1.4;
    for (const p of list) {
      p.h += dt * 0.11 * p.w * power; if (p.h > 1) { p.h = 0; p.a = rand(0, 6.28); }
      const R = 0.45 + p.h ** 1.5 * 3.1 + p.j, sp = (3.6 - p.h * 1.9) * p.w; p.a += dt * sp * power;
      const x = cx * (0.4 + p.h * 0.6) + Math.cos(p.a) * R, z = cz + Math.sin(p.a) * R, y = 0.05 + p.h * (r.H - 0.4), k = smooth(clamp(power * 1.3 - p.j * 0.3));
      sw.set(p.i, p.fx + (clamp(x, -5.3, 5.3) - p.fx) * k, 0.01 + y * k, p.fz + (clamp(z, -5.8, 5.8) - p.fz) * k, k < 0.05 ? -Math.PI / 2 : p.a * 1.7 + p.i, p.a + p.i, k * Math.sin(t * 3 + p.i), p.s);
    }
    if (r.here && power > 0.25) { const dx = r.p.x - cx, dz = r.p.z - cz, d = Math.hypot(dx, dz) || 1, f = clamp(1.9 - d * 0.3, 0, 1.5) * power; const v = r.turn({ x: (-dz / d) * f - (dx / d) * f * 0.55, y: 0, z: (dx / d) * f - (dz / d) * f * 0.55 + (Math.abs(r.p.x) < 1.6 ? 0.4 : 0) }); r.game.player.vel.x += v.x * dt * 7; r.game.player.vel.z += v.z * dt * 7; r.game.player.shake = Math.max(r.game.player.shake, f * 0.16); if (Math.random() < dt * 2) r.sfx("rustle", r.p.x, 1.5, r.p.z, { vol: 0.4 }); }
  });
  r.use({ x: 0, y: 1.4, z: -4.6, size: 1.4, range: 2.4, label: () => (on ? "SWITCH FAN OFF" : "SWITCH FAN ON"), on: () => { on = !on; r.sfx("click", 0, 1.4, -4.6); r.msg(on ? "Back to work, paper." : "For a moment, everything is filed. On the floor."); loop.handle?.volume?.(on ? 0.9 : 0.12); } });
  const a = r.person(12, { x: 3.9, z: 4.4, ry: -2.4, pose: "scream" }); a.title = "Archivist"; a.lookAt = "player"; chatty(r, a, ["I had JUST alphabetized them!", "The B's are in the ceiling! The C's are in my mouth!", "Grab form 27! No, the other form 27!"]);
  for (const [x, z, ry] of [[-5.1, -3.4, 1.57], [-5.1, -2.9, 1.57], [5.1, -3.4, -1.57], [5.1, -2.9, -1.57], [-5.1, 4.6, 1.57]]) r.prop("filing_cabinet", x, z, { ry }); r.prop("trash_bin", -4.6, 5.4);
  r.sign("Please hold on to your documents.", { style: "caution", w: 0.85, y: 1.7 }); r.poster("Throughput", "Is just wind with goals.");
});

// ---------- 26. The Talking Computer ----------
const talking_computer = G((r) => {
  r.look({ floor: { tex: "carpet_grid", color: "#5c6b80" }, wall: { tex: "plaster", color: "#33415c", bands: [{ y0: 0, y1: 0.9, color: "#232f47" }], rails: [[0.9, 0.04, 0.02, "#45c4ff", "glow"]] }, skirt: "#161e30", ceil: { tex: "ceiling", color: "#8894ac" } });
  r.mood = { ...r.mood, ambient: 0.3, color: "#cfe0ff", key: 0.5, env: 0.35 }; r.lamp(0, 2.5, 1.6, { color: "#d6e6ff", power: 0.8, reach: 6 }); r.prop("light_panel", 0, 1.6, { y: r.H - 0.005, split: true, color: "#dfeaff" });
  const z = -2.6; r.prop("desk", 0, z, { s: [1.5, 1, 1.1], plain: true, top: false }); const K = 3.1, crt = r.rig("crt_retro", 0.1, z, { y: 0.75, s: K, solid: false, ry: 0 });
  const tex = r.own(canvasTexture(384, 288, () => {})), face = panel(tex, 0.335 * K, 0.235 * K, { glow: 1.25 }); face.position.set(0.1 - 0.04 * K, 0.75 + 0.3 * K, z + 0.212 * K); r.add(face); r.lamp(0, 1.7, z + 1.4, { color: "#5fe8ff", power: 0.9, reach: 4.5 });
  r.prop("keyboard", 0, z + 0.36, { y: 0.75, s: 1.5, plain: true }); for (const x of [-2.6, 2.6]) r.prop("server_rack", x, -3.4, {}); r.loop("hum", 0, 1, z, { vol: 0.4 });
  const me = { x: 0, y: 1, z, height: 0.8, title: "Computer", voice: "robot" }; let mood = "bored", t2 = 0, blink = 2, said = 0;
  const speak = (text, m = "smug") => { mood = m; t2 = r.say(me, text, { voice: "robot" }) || 2; r.after(t2 + 1, () => { mood = "bored"; }); };
  r.every(0.07, 0.09, () => {
    blink -= 0.08; if (blink < -0.15) blink = rand(2, 5);
    if (t2 > 0) t2 -= 0.08;
    tex.redraw((g, w, h) => {
      g.fillStyle = mood === "angry" ? "#2a0c12" : "#06202c"; g.fillRect(0, 0, w, h); const c = mood === "angry" ? "#ff7a6a" : "#7df3ff"; g.fillStyle = g.strokeStyle = c; g.lineWidth = 13; g.lineCap = "round";
      const dx = clamp((r.p.x - 0.1) * 12, -22, 22), lid = blink < 0 ? 0.1 : mood === "bored" ? 0.5 : 1;
      for (const s of [-1, 1]) { g.beginPath(); g.ellipse(w / 2 + s * 78 + dx, 112, 27, 34 * lid, 0, 0, 7); g.fill(); const tilt = mood === "angry" ? 17 : mood === "smug" ? (s > 0 ? -16 : 4) : 0; g.beginPath(); g.moveTo(w / 2 + s * 46 + dx, 56 + tilt); g.lineTo(w / 2 + s * 112 + dx, 56 - tilt + (mood === "smug" && s > 0 ? -10 : 0)); g.stroke(); }
      const o = t2 > 0 ? 8 + Math.abs(Math.sin(r.t * 17)) * 34 : 3; g.beginPath(); if (o > 4) { g.ellipse(w / 2 + dx, 208, 52, o, 0, 0, 7); g.fill(); } else { g.moveTo(w / 2 - 52 + dx, 204); g.quadraticCurveTo(w / 2 + dx, mood === "bored" ? 204 : 228, w / 2 + 52 + dx, mood === "bored" ? 204 : 196); g.stroke(); }
      g.fillStyle = "rgba(0,0,0,.2)"; for (let y = 0; y < h; y += 4) g.fillRect(0, y, w, 1.6);
    });
  });
  const wrong = () => { const run = r.game.run, d = r.world.data, real = d.edges[d.arcadeEdge]?.number, doors = r.doors.map((q) => q.edge?.number).filter((q) => q && q !== real); return `The exit? Easy. Door ${pick(doors)}. ${pick(["Trust me. I'm 40% sure.", "I have never lied. This week.", "You can't miss it. Well. YOU can."])}`.replace("undefined", String(100 + (run.opened.size % 9))); };
  const talk = () => { said++; if (said === 4) speak("Fine. You want directions? I'll give you directions.", "angry"); else if (said > 4 && said % 2) speak(wrong()); else speak(pick(COMPUTER_JOKES), pick(["smug", "smug", "angry"])); };
  r.onEnter((v) => r.after(1, () => speak(v > 1 ? "You came back. How embarrassing for both of us." : COMPUTER_JOKES[0]))); r.every(9, 13, () => { if (r.here && t2 <= 0) talk(); });
  r.use({ x: 0, y: 1.6, z, size: 1, range: 2.6, label: () => (said >= 4 ? "ASK FOR DIRECTIONS" : "TALK TO COMPUTER"), on: talk });
  r.use({ x: 0.9, y: 0.4, z: z + 0.3, size: 0.3, label: "PULL THE PLUG", on: () => { r.sfx("zap", 0.9, 0.4, z); r.burst("spark", 0.9, 0.4, z + 0.3, 20); r.setLevel(0.1); r.after(0.9, () => { r.setLevel(1); speak("Cute. I run on spite.", "angry"); }); } });
  r.sign("Please do not feed the computer's ego.", { w: 0.85 }); dress(r, 3, ["filing_cabinet", "cardboard_box", "plant", "trash_bin"]);
});

// ---------- 27. The Office Cameo: an open floor that feels like one you've seen on TV, staffed by robots who make games ----------
const office_cameo = G((r) => {
  r.look({ floor: { tex: "carpet", color: "#8d95a0" }, wall: { tex: "plaster", color: "#ece4d0" }, skirt: "#5d6067" });
  r.mood = { ...r.mood, ambient: 0.46, env: 0.48 };
  r.panels(6, 4, { power: 0.72, reach: 7, dead: (i, j) => i === 4 && j === 2 });
  // x -13..13, z -8..8. The front door is on the south side, next to reception.
  const wall = (x0, z0, x1, z1, o = {}) => { const w = Math.abs(x1 - x0) || 0.12, d = Math.abs(z1 - z0) || 0.12; r.mesh(boxGeo(w, r.H, d, o.color || "#ece4d0", "paper"), (x0 + x1) / 2, r.H / 2, (z0 + z1) / 2); r.mesh(boxGeo(w + 0.03, 0.1, d + 0.03, "#5d6067", "wood"), (x0 + x1) / 2, 0.05, (z0 + z1) / 2); r.solid((x0 + x1) / 2, (z0 + z1) / 2, w, d); };
  const glass = (x, z, ry, n = 1, step = 2) => { for (let i = 0; i < n; i++) { const px = x + (ry ? 0 : i * step), pz = z + (ry ? i * step : 0); r.prop("glass_partition", px, pz, { ry, solid: false }); r.solid(px, pz, ry ? 0.1 : 2, ry ? 2 : 0.1, 2.6); } };
  // reception: a curved counter facing the door
  r.prop("reception_desk", -4.4, 3.6, { ry: 0, plain: true }); const rec = r.robot(0, { look: robotLook({ head: "Screen", wear: ["Badge", "Headset"], Shell: "#d98aa8", Eye: "#8dff9a" }), x: -4.4, z: 2.75, ry: 0, pose: "type", seat: 0.5 }); rec.title = "HELLO-1, Reception"; r.prop("chair_office", -4.4, 2.75, {}); const pc = r.prop("monitor", -3.7, 3.3, { y: 0.76, ry: Math.PI, solid: false }); r.display(pc, "BUILD 4,096\n\n1 error: you");
  r.prop("couch", -8.4, 7.3, { ry: Math.PI, color: "#6b7a5a" }); r.prop("plant", -10, 7.2); r.prop("plant", -6.7, 7.4);
  const logo = panel(r.own(canvasTexture(768, 256, (g, w, h) => { g.fillStyle = "#f4f1e6"; g.fillRect(0, 0, w, h); g.strokeStyle = "#2c3e50"; g.lineWidth = 8; g.strokeRect(14, 14, w - 28, h - 28); g.fillStyle = "#2c3e50"; g.textAlign = "center"; g.font = "800 56px Sora"; g.fillText("Gaby's Arcade Game Dev", w / 2, 122, 690); g.font = "600 34px Sora"; g.fillText("It's not a bug. It's a room.", w / 2, 190); })), 2.1, 0.7); logo.position.set(-4.4, 2.0, 1.16); r.add(logo); wall(-5.8, 1.08, -3, 1.08);
  // the manager's office and the conference room along the north wall
  wall(-7.6, -8, -7.6, -3.6); glass(-9.6 + 0.0, -3.6, 0, 1); glass(-11.8, -3.6, 0, 1); wall(-13, -3.6, -12.8, -3.6);
  const boss = desk(r, -9.6, -6, Math.PI, { kind: "desk_exec", clutter: false }); const b = sitter(r, boss, 0, { robot: true, look: robotLook({ head: "Dome", wear: ["Tie", "Badge", "Toupee", "Moustache"], Shell: "#5b6478", Eye: "#ffd257", Tie: "#8a5a9a" }), pose: "sit" }); b.title = "BOSS.EXE, Regional Somebody"; b.pitch = 0.65; boss.kids.push(r.prop("mug", -9.05, -5.85, { y: 0.8, color: "#f4f0e6", solid: false }), r.prop("trophy", -10.25, -6.05, { y: 0.8, s: 0.6, solid: false })); r.prop("chair_plain", -10.15, -4.7, { ry: Math.PI, color: "#4a5a7a" }); r.prop("chair_plain", -9.15, -4.7, { ry: Math.PI, color: "#4a5a7a" }); r.prop("toy_train", -8.5, -7.4); r.prop("bookshelf", -11.7, -7.75);
  const mugSign = panel(r.own(signTexture("World's Okayest Boss", "brass")), 0.5, 0.31); mugSign.position.set(-7.69, 1.6, -5.4); mugSign.rotation.y = -Math.PI / 2; r.add(mugSign);
  wall(1.2, -8, 1.2, -3.4); glass(-5.2, -3.4, 0, 1); glass(-3.2, -3.4, 0, 1); wall(-7.6, -3.4, -6.2, -3.4); wall(-0.3, -3.4, 1.2, -3.4);
  // one robot has run down in the meeting; the key in its back gives it half a minute
  const windUp = (a) => { a.wound = 0; a.title = "Z-Z-Z, Low battery"; r.use({ actor: a, size: 0.5, label: "WIND UP", when: () => a.pose === "sleep", on: () => { a.wound = 1.2; a.pose = "sit"; a.lookAt = "player"; r.sfx("robot", a.x, 1.2, a.z); r.after(1, () => r.say(a, pick(["I was not asleep. I was loading.", "I agree with everything that was said. What was said?", "Good morning. Is it still this meeting?"]))); r.after(5, () => { a.lookAt = null; }); r.after(28, () => { a.pose = "sleep"; }); } }); r.tick((dt) => { a.wound = Math.max(0, a.wound - dt); }); };
  const seats = meetingTable(r, -3.1, -5.8, 0, { keep: true, s: [0.95, 1, 0.95], seat: "#3a3f4a" }); seats.slice(0, 5).forEach(([x, z, ry], i) => { if (i === 1) return; const nap = i === 4, a = r.robot(i + 5, { ...(nap && { look: robotLook({ head: "Toaster", wear: ["Badge", "Key"], Shell: "#e0a63a", Eye: "#59d8ff" }) }), x, z, ry, pose: nap ? "sleep" : "sit", solid: false }); a.title = "Meeting robot"; if (nap) return windUp(a); a.lookAt = { x: -6.6, y: 1.5, z: -5.8 }; }); r.prop("whiteboard", -7.5, -5.8, { ry: 1.57, solid: false }); const wb = panel(r.own(canvasTexture(768, 448, (g, w, h) => { g.fillStyle = "#fbfcfb"; g.fillRect(0, 0, w, h); g.font = "700 46px 'Segoe Print','Comic Sans MS',Sora"; g.fillStyle = "#1f5f8f"; g.fillText("TODAY'S SPRINT", 50, 80); g.fillStyle = "#c22a36"; ["1. Fix one bug", "2. Find nine new ones", "3. Call them features", "4. Recharge"].forEach((t, i) => g.fillText(t, 70, 160 + i * 72)); })), 1.76, 1.02); wb.position.set(-7.43, 1.52, -5.8); wb.rotation.y = 1.57; r.add(wb);
  // clumps of desks in the middle
  const clump = (x, z, crew) => [[-0.82, 0.42, 0], [0.82, 0.42, 0], [-0.82, -0.42, Math.PI], [0.82, -0.42, Math.PI]].forEach(([dx, dz, ry], i) => { if (crew[i] === undefined) return; const d = desk(r, x + dx, z + dz, ry, { seat: "#3a3f4a", screen: r.rng.pick(screens) }); if (crew[i] >= 0) { const a = sitter(r, d, crew[i], { robot: true }); staff.push(a); } });
  const screens = ["COMPILING...\n\n99% since\nTuesday", "BUGS: 4,112\nFIXED: 1\nNEW: 9", "GIT BLAME\n\nKevin-9000", "FPS: 404\n\nnot found", "LEVEL 12\n\nneeds more\ncheese", "TODO:\nremove TODO"];
  const staff = []; clump(0.4, 1.2, [6, 11, 2, undefined]); clump(4.6, 0.2, [1, 9, undefined, -1]); clump(9.4, 1.0, [4, 8, 12, 13]); clump(1.6, 5.6, [7, -1, 10, undefined]);
  for (let i = 0; i < 5; i++) r.prop("filing_cabinet", -1.6 + i * 0.49, 7.65, { ry: Math.PI }); r.prop("photocopier", 5.2, 7.4, { ry: Math.PI }); r.prop("water_cooler", 6.4, 7.6, { ry: Math.PI });
  // accounting in the corner, the kitchen and the break room on the east side
  for (let i = 0; i < 2; i++) r.prop("partition", -9.6 + i * 1.56, 1.2, {}); const acc = desk(r, -11.4, 2.6, Math.PI / 2 * 0), ac = sitter(r, acc, 5, { robot: true }); ac.title = "ABACUS, Accounting"; r.prop("filing_cabinet", -12.7, 0.2, { ry: 1.57 }); r.prop("filing_cabinet", -12.7, -0.3, { ry: 1.57 });
  wall(6.4, -8, 6.4, -4.2); wall(6.4, -3.0, 9.6, -3.0); r.prop("kitchen_counter", 8.6, -7.6, { plain: false }); r.prop("fridge", 10.6, -7.5, {}); r.prop("vending_machine", 11.8, -7.5, {}); r.prop("round_table", 8.6, -5.2); r.prop("round_table", 11, -5.0); for (const [x, z, ry] of [[8.6, -4.2, Math.PI], [7.7, -5.1, 1.5], [11, -4.0, Math.PI], [11.9, -5.1, -1.5]]) r.prop("chair_plain", x, z, { ry, color: "#c97a3a" }); for (const [x, z, c, ry] of [[8.45, -5.3, "#d0312d", 0.6], [8.85, -5.05, "#e2b23c", 2.4], [11.1, -5.1, "#3f8f6a", 4]]) r.prop("oil_can", x, z, { y: 0.755, ry, color: c, solid: false });
  // lunch: a robot plugged in at the charging station
  r.prop("charging_station", 6.72, -6.75, { ry: Math.PI / 2, color: "#3f7f8c" }); r.prop("charging_station", 7.75, 7.7, { ry: Math.PI, color: "#c9573f" });
  const snack = r.robot(8, { x: 7.5, z: -6.75, ry: 0.7 }); snack.title = "WATT, On a break"; r.mesh(dressGeometry(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[6.9, 0.9, -6.665], [7.0, 0.72, -6.68], [7.2, 0.7, -6.85], [7.4, 1.02, -6.88]].map((p) => new THREE.Vector3(...p))), 20, 0.012, 7), "#e8743b", "rubber"));
  chatty(r, snack, ["It's oil day. Every day is oil day if you're brave.", "Somebody drank my oil. It had my name on it. My name is a barcode.", "I'm on 40 percent. Don't tell me anything important."]);
  // the drinks trolley drives itself round the office
  const cart = r.actor("coffee_bot", { x: -1.4, z: 4.2, ry: 1.2 }); cart.title = "MUG-E, Refreshments"; let wait = 0; r.tick((dt) => { wait -= dt; if (wait > 0) { cart.speed = 0; if (cart.range > 0.8) cart.face(r.p.x, r.p.z, dt, 4); } else cart.wander(0.85, dt, 4); });
  r.use({ actor: cart, size: 0.55, label: "TAKE A COFFEE", when: () => wait <= 0, on: () => { wait = 4; cart.lookAt = "player"; r.sfx("beep", cart.x, 1, cart.z); r.say(cart, pick(["One coffee. It is oil. It is always oil.", "Hot beverage detected. Human detected. Do not mix them up.", "Milk? Sugar? Lubricant?", "Please rate your coffee. Five stars is the only button."])); r.after(4, () => { cart.lookAt = null; }); } });
  windows(r, "S", 5, { spread: 0.95 }); windows(r, "E", 3);
  // a stapler in jelly
  const jx = 4.6 + 0.82, jz = 0.2 - 0.42 - 0.1; r.prop("stapler", jx, jz, { y: 0.83, solid: false, plain: true }); const jelly = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.17, 0.2), r.own(new THREE.MeshStandardMaterial({ color: "#ffd23f", transparent: true, opacity: 0.45, roughness: 0.05 }))); jelly.position.set(jx, 0.845, jz); r.add(jelly); let wob = 0; r.tick((dt, t) => { wob = Math.max(0, wob - dt); jelly.scale.set(1 + Math.sin(t * 30) * 0.06 * wob, 1 - Math.sin(t * 30) * 0.09 * wob, 1 + Math.cos(t * 30) * 0.06 * wob); });
  r.use({ x: jx, y: 0.9, z: jz, size: 0.4, label: "POKE THE JELLY", item: true, on: () => { wob = 1; r.sfx("squeak", jx, 0.9, jz); r.msg(pick(["There's a stapler in it. Again.", "It jiggles with institutional memory."])); } });
  // and everybody, sooner or later, looks straight at you
  const small = ["Is somebody filming this? My left eye is. I can send you the file.", "I've been looking at that camera for nine years. It never blinks. Neither do I.", "The boss has a surprise for us. Last time it was an update.", "We make games. I'm not allowed to play them. I would be too good.",
    "I made a game about an office. The testers say it's too realistic.", "I've been compiling since Tuesday. Please don't touch the door.", "It isn't a bug. It's a feature. It has legs and it's behind you.", "I passed the \"I am not a robot\" test. We don't talk about how.", "Beep. That's robot for good morning. It's also robot for help.", "I turn myself off and on again every night. It's called a weekend."];
  const kevin = ["Stapler? I've never seen a stapler. What is a stapler. Which stapler.", "They call me Kevin-9000. The other 8,999 are fine, thank you for asking."], chief = ["I'm not a regular boss. I'm a boss with firmware.", "This hair is real. It says so on the box.", "Great work, human. I assume. I wasn't recording.", "We're a family here. Same factory, same batch, same recall."];
  const jobs = ["LOOP-3, Programmer", "PX-16, Pixel artist", "QA-7, Bug finder", "BLEEP, Sound designer", "KEVIN-9000, Gameplay", "TODO, Intern", "MESH-9, 3D artist", "LAG-0, Network", "GRIND, Level designer", "NULL, Writer", "PATCH, Programmer"];
  staff.forEach((a, i) => { a.title = jobs[i % jobs.length]; chatty(r, a, a.title.startsWith("KEVIN") ? kevin : [...small, "My stapler has gone again. I have theories. Two theories. Both are Kevin-9000."]); }); staff.push(ac);
  chatty(r, ac, ["We sold nine games. I counted twice. It was seven.", "Everything here is ones and zeros. The budget is mostly zeros."]); chatty(r, b, chief); chatty(r, rec, ["Welcome to Gaby's Arcade Game Dev. Your visit may be recorded. It has been. It was fine.", "Do you have an appointment? Do you have a serial number? Do you have a minute?", ...small.slice(0, 3)]);
  r.every(5, 9, () => { if (!r.here) return; const a = pick(staff); a.lookAt = "player"; a.headRate = 3; a.pose = "sit"; r.after(0.9, () => { a.mood = "worried"; }); r.after(3, () => { a.lookAt = null; a.mood = ""; a.pose = "type"; }); }); r.every(2, 5, () => { if (r.here) r.sfx(pick(["type", "ringsoft", "staple", "drawer", "print"]), rand(-8, 10), 1, rand(-2, 6), { vol: 0.3 }); });
  wallArt(r, 2, 2);
});

export default { penguin_meeting, coffee_flood, dino_department, disco_office, birthday, inflatable_room, hamster_accountant, balloon_room, chicken_department, paper_tornado, talking_computer, office_cameo };
