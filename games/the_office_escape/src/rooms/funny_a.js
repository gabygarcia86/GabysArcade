/* Funny rooms, part one. */
import * as THREE from "three";
import { desk, sitter, chatty, meetingTable, dress, wallArt, windows } from "./common.js";
import { Loose, ball, crowd, selfie, over, tint } from "./kit.js";
import { boxGeo, cylGeo, mergeGeo, at, dressGeometry } from "../world/geometry.js";
import { canvasTexture, panel } from "../core/signs.js";
import { look, CAST, BOXER_CAST } from "../actors/actor.js";
import { POSTER_LINES, GYM_POSTERS, POSTERS } from "../data/messages.js";
import { pick, rand, clamp, smooth, damp } from "../core/util.js";

const G = (fn) => ({ build: fn });

// ---------- 1. The Infinite Copy Room ----------
const copy_room = G((r) => {
  r.look({ floor: { tex: "carpet", color: "#7d8fa3" }, wall: { tex: "plaster", color: "#e8edf0", bands: [{ y0: 0, y1: 0.9, color: "#6f93b0" }] }, skirt: "#3a4a5c" });
  r.panels(2, 2, { power: 1 });
  const { state } = r;
  state.pile ??= 0.28;
  const face = selfie(r, { w: 256, h: 340, bg: "#f7f6f1", zoom: 0.92 });
  // a wall of paper in each corner, growing
  const page = canvasTexture(512, 512, (g) => { g.fillStyle = "#dfe1e4"; g.fillRect(0, 0, 512, 512); for (let i = 0; i < 150; i++) { g.save(); g.translate(Math.random() * 512, Math.random() * 512); g.rotate(Math.random() * 6); g.fillStyle = `hsl(45 20% ${88 + Math.random() * 11}%)`; g.shadowColor = "rgba(20,25,40,.45)"; g.shadowBlur = 7; g.shadowOffsetY = 3; g.fillRect(-32, -43, 64, 86); g.shadowColor = "transparent"; g.fillStyle = "#4a2c1a"; g.fillRect(-9, -30, 18, 8); g.fillStyle = "#f0bd95"; g.fillRect(-8, -23, 16, 14); g.fillStyle = "#a9c4ee"; g.fillRect(-13, -8, 26, 22); g.fillStyle = "#b5202e"; g.fillRect(-2, -8, 4, 16); g.fillStyle = "#232937"; g.fillRect(-10, 14, 20, 22); g.restore(); } });
  page.wrapS = page.wrapT = THREE.RepeatWrapping; r.own(page);
  const mat = r.own(new THREE.MeshStandardMaterial({ map: page, roughness: 0.9 }));
  const mound = new THREE.SphereGeometry(1, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2);
  { const p = mound.attributes.position, uv = mound.attributes.uv; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), n = 1 + 0.09 * Math.sin(x * 9 + z * 5) + 0.07 * Math.sin(z * 11 - x * 4); p.setXYZ(i, x * n, p.getY(i) ** 1.5 * n, z * n); uv.setXY(i, x * 1.6, z * 1.6); } mound.computeVertexNormals(); }
  const spots = [[-3.1, -3.0, 2.0, 2.1], [3.2, -3.1, 1.9, 1.8], [3.2, 3.2, 1.7, 1.5], [-3.3, 3.2, 1.6, 1.3]].map(([x, z, R, h]) => ({ x, z, R, h, m: r.mesh(mound, x, 0, z, mat), body: r.round(x, z, R * 0.8, 0.4, { y1: 1 }) }));
  for (const s of spots) { s.body.soft = true; s.body.noStand = true; s.body.noBlob = true; }
  const height = (s, x, z) => { const d = Math.hypot(x - s.x, z - s.z) / (s.R * (0.55 + 0.45 * state.pile)); return d < 1 ? s.h * state.pile * 1.25 * (1 - d * d) ** 0.75 : 0; };
  const grow = () => spots.forEach((s) => { const k = 0.55 + 0.45 * state.pile; s.m.scale.set(s.R * k, s.h * state.pile * 1.25, s.R * k); s.body.r = s.R * k * 0.72; s.body.y1 = s.h * state.pile; });
  grow();
  // loose sheets, each a portrait of the player
  const n = crowd(r, 260), sheets = r.swarm(new THREE.PlaneGeometry(0.21, 0.28), n, { material: r.own(new THREE.MeshStandardMaterial({ map: face, side: THREE.DoubleSide, roughness: 0.9 })), shadow: false });
  const rest = (b) => { const s = Math.random() < 0.72 ? pick(spots) : null; b.x = s ? s.x + rand(-1, 1) * s.R : rand(-4, 4); b.z = s ? s.z + rand(-1, 1) * s.R : rand(-4, 4); b.x = clamp(b.x, -4.3, 4.3); b.z = clamp(b.z, -4.3, 4.3); b.y = Math.max(0, ...spots.map((q) => height(q, b.x, b.z))) + 0.012 + Math.random() * 0.02; b.rx = -Math.PI / 2 + rand(-0.25, 0.25); b.ry = rand(0, 6.28); };
  const list = Array.from({ length: n }, () => { const b = { t: 1 }; rest(b); return b; });
  // the copier
  const cx = 0, cz = -1.1, copier = r.rig("photocopier", cx, cz, { s: 1.25 });
  const lid = copier.parts.Lid, light = copier.parts.Glow;
  let jam = 0, next = 0, i = 0, scan = 0, prints = 412 + Math.floor(state.pile * 900);
  const counter = r.own(canvasTexture(256, 128, () => {})), show = () => counter.redraw((g) => { g.fillStyle = "#06140d"; g.fillRect(0, 0, 256, 128); g.textAlign = "center"; g.fillStyle = jam ? "#ff6a5c" : "#7dffb0"; g.font = "700 30px Oxanium"; g.fillText(jam ? "PAPER JAM" : "COPIES LEFT", 128, 42); g.font = "700 46px Oxanium"; g.fillText(jam ? "(everywhere)" : "∞", 128, 98); });
  show();
  const m = panel(counter, 0.7, 0.35, { glow: 1.1 }); m.position.set(cx, 2.0, cz - 0.3); r.add(m); r.mesh(boxGeo(0.76, 0.41, 0.04, "#22262c", "plastic"), cx, 2.0, cz - 0.33); r.mesh(boxGeo(0.06, 0.9, 0.06, "#3a3f47", "metal"), cx, 1.5, cz - 0.36);
  r.tick((dt, t) => {
    if (jam > 0) { jam -= dt; if (Math.random() < dt * 12) r.burst("darksmoke", cx, 1.4, cz, 1); copier.obj.rotation.z = Math.sin(t * 50) * 0.02; if (jam <= 0) { show(); r.sfx("beep", cx, 1, cz); } }
    else {
      copier.obj.rotation.z = Math.sin(t * 21) * 0.006;
      next -= dt; scan += dt * 1.7;
      if (next < 0) { next = rand(0.32, 0.75); if (Math.random() < 0.6) r.sfx("print", cx, 1, cz, { rate: rand(0.8, 1.5), vol: 0.5 }); const b = list[i = (i + 1) % n]; b.t = 0; b.sx = cx + 0.75; b.sy = 1.15; b.sz = cz + 0.1; b.s = rand(2.2, 6); rest(b); if (state.pile < 1) { state.pile = Math.min(1, state.pile + 0.0035); grow(); } if (Math.random() < 0.035) malfunction(); }
    }
    if (lid) lid.rotation.x = -0.12 - Math.abs(Math.sin(t * 2.3)) * (jam > 0 ? 0.9 : 0.16);
    if (light) light.position.z = Math.sin(scan) * 0.18;
    for (let k = 0; k < n; k++) {
      const b = list[k];
      if (b.t < 1) { b.t = Math.min(1, b.t + dt / 2.1); const u = b.t, e = smooth(u), arc = Math.sin(u * Math.PI) * 1.1; sheets.set(k, b.sx + (b.x - b.sx) * e, b.sy + (b.y - b.sy) * e + arc, b.sz + (b.z - b.sz) * e, b.rx + (1 - u) * b.s, b.ry + (1 - u) * b.s * 1.7, (1 - u) * b.s); }
      else sheets.set(k, b.x, b.y, b.z, b.rx, b.ry, 0);
    }
    // wading through paper is slow
    const deep = Math.max(...spots.map((s) => height(s, r.p.x, r.p.z)));
    if (r.here) r.game.player.pace = deep > 0.12 ? 0.6 : 1;
  });
  const malfunction = () => {
    jam = 4.5; show(); r.sfx("jam", cx, 1, cz); r.sfx("alarm", cx, 1, cz, { vol: 0.35 });
    r.burst("paper", cx, 1.4, cz, 40, { up: 4, speed: [1, 4] }); r.burst("smoke", cx, 1.4, cz, 10);
    r.say(null, pick(["PC LOAD LETTER. Whatever that means.", "Too much of you. Please be someone else.", "Error: original is not original enough."]), { name: "Copier", voice: "robot" });
    r.after(1.6, cutout);
  };
  // a life-size copy slides out now and then
  const tall = selfie(r, { w: 256, h: 512, zoom: 0.94, pose: (p) => { p.ArmR.rotation.x = -2.6; p.ArmR.rotation.z = -0.4; } });
  const cards = [[-1.9, 1.3, 0.6], [2.0, 0.4, -0.7], [1.5, 2.6, -2.6]].map(([x, z, ry]) => { const c = new THREE.Mesh(new THREE.PlaneGeometry(0.98, 1.96), r.own(new THREE.MeshStandardMaterial({ map: tall, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.9 }))); c.position.set(x, 0.98, z); c.rotation.y = ry; c.castShadow = true; c.visible = false; r.add(c); return { c, body: r.round(x, z, 0.22, 1.8, { noStand: true, soft: true, off: true }) }; });
  let up = 0;
  const cutout = () => { const k = cards[up++]; if (!k) return; k.body.off = false; k.c.visible = true; r.sfx("pop", k.c.position.x, 1, k.c.position.z); over(r, 0.7, (u) => { k.c.scale.set(1, smooth(u), 1); k.c.position.y = 0.98 * smooth(u); k.c.rotation.z = Math.sin(u * 14) * 0.08 * (1 - u); }); };
  for (let k = 0; k < Math.min(3, Math.floor((state.pile - 0.2) * 3)); k++) cutout();
  r.loop("machine", cx, 1, cz, { vol: 0.6 });
  r.use({ x: cx, y: 1.0, z: cz, size: 0.7, label: () => (jam > 0 ? "KICK COPIER" : "PRESS STOP"), on: () => { if (jam > 0) { jam = 0.01; r.sfx("thud", cx, 0.6, cz); r.msg("It works again. Violence was, for once, the answer."); } else { r.sfx("print", cx, 1, cz, { rate: 1.6 }); r.msg(pick(["\"Stop\" also means \"more\".", "It has printed 400 extra copies to thank you.", "The button comes off in your hand."])); malfunction(); } } });
  r.sign("Please take only as many copies of yourself as you need.", { y: 1.7 });
  r.poster(...POSTERS[2]);
});

// ---------- 2. The Poop Emoji Room ----------
const POOP = ["#8a5a33", "#ff7ab8", "#6fd3ff", "#b48bff", "#ffd23f", "#7be07b", "#ff9a3c"];
const poop_room = G((r) => {
  r.look({ floor: { tex: "tiles", color: "#f9d9e6" }, wall: { tex: "plaster", color: "#ffd9a8", bands: [{ y0: 0, y1: 1.1, color: "#8fd6e8" }], rails: [[1.1, 0.06, 0.03, "#ffffff", "plastic"]] }, skirt: "#ffffff" });
  r.panels(2, 2, { power: 0.95, color: "#fff2e0" });
  const n = crowd(r, 46), sw = r.swarm("poop", n, { colors: POOP });
  const kinds = new Loose(r, sw, { radius: 0.24, lift: 0.24, roll: false, bounce: 0.55, friction: 4, kick: 1.5, onLand: (i, b) => { r.sfx(Math.random() < 0.35 ? "fart" : "squeak", b.x, 0.2, b.z, { vol: 0.4, size: 0.5, rate: rand(0.8, 1.6) }); b.squash = 1; }, onKick: (i, b) => { if (r.t - (b.said || 0) > 1) { b.said = r.t; r.sfx("squeak", b.x, 0.2, b.z, { vol: 0.5, rate: rand(0.7, 1.4) }); } } });
  kinds.scatter(0, 0.2, 0.75, 1.5);
  let k = 0;
  r.every(0.5, 1.6, () => { const p = r.freePoint(0.4), b = kinds.put(k++ % n, p.x, r.H - 0.3, p.z, rand(0.7, 1.6)); b.vy = -1; b.land = 0; r.burst("star", p.x, r.H - 0.2, p.z, 4); });
  r.tick((dt, t) => { for (const b of kinds.list) b.ry += Math.sin(t * 3 + b.i) * dt * 0.8; });
  // the big one
  const big = r.rig("poop", 0, -2.6, { s: 3.6, colors: { Swirl: "#c98a2e" } });
  r.tick((dt, t) => { const s = 3.6; big.obj.scale.set(s * (1 + Math.sin(t * 2) * 0.02), s * (1 - Math.sin(t * 2) * 0.03), s * (1 + Math.sin(t * 2) * 0.02)); });
  const lines = ["Hello! I'm the head of Number Two.", "Don't look at me like that. You made an appointment.", "Every great company starts at the bottom.", "I'm full of ideas. Mostly full, anyway.", "This room was designed by a focus group. They were four."];
  r.use({ x: 0, y: 1.1, z: -2.6, size: 1.1, range: 2.6, label: "SHAKE... HANDS?", on: () => { r.fart(0, 1.4, -2, 2.4); r.say({ x: 0, y: 1, z: -2.6, height: 1, title: "Mr. Number Two", voice: "giant", pitch: 1.3 }, pick(lines)); } });
  r.sign("Please watch your step. And your head.", { y: 1.7 }); r.poster("Aim", "High.");
});

// ---------- 3. The Underwear Meeting ----------
const underwear_meeting = G((r) => {
  r.look({ floor: { tex: "carpet", color: "#3c5a78" }, wall: { tex: "plaster", color: "#efe6d4", bands: [{ y0: 0, y1: 1.0, color: "#9a6a3d" }], rails: [[1.0, 0.07, 0.03, "#6c4424", "wood"]] }, skirt: "#5a3a22" });
  r.panels(3, 2, { power: 0.85 });
  const seats = meetingTable(r, 0.4, -0.2, 0, { keep: true, s: [1.15, 1, 1.1] });
  const people = seats.slice(0, 6).map(([x, z, ry], i) => r.person(0, { look: BOXER_CAST[i % 6], x, z, ry, pose: "sit", solid: false }));
  const boss = r.person(0, { look: BOXER_CAST[2], x: -3.0, z: -2.9, ry: 0.5, pose: "point" });
  boss.title = "Executive"; people.forEach((a) => { a.title = "Executive"; });
  const chart = canvasTexture(768, 448, (g, w, h) => { g.fillStyle = "#fbfcfb"; g.fillRect(0, 0, w, h); g.fillStyle = "#1f3a6b"; g.font = "800 40px Sora"; g.fillText("Q3 BRIEFS: FULL COVERAGE", 34, 62); const b = [120, 190, 150, 260]; b.forEach((v, i) => { g.fillStyle = ["#c22a36", "#d98a1f", "#2f7a4d", "#1f5f8f"][i]; g.beginPath(); const x = 70 + i * 120; g.moveTo(x, 400 - v); g.lineTo(x + 84, 400 - v); g.lineTo(x + 84, 400); g.lineTo(x + 52, 400); g.lineTo(x + 42, 400 - v * 0.45); g.lineTo(x + 32, 400); g.lineTo(x, 400); g.fill(); }); g.font = "600 26px Sora"; g.fillStyle = "#444"; ["Boxers", "Briefs", "Long", "Commando", "(forecast)"].slice(0, 4).forEach((t, i) => g.fillText(t, 66 + i * 120, 432)); g.fillText("Elastic demand", 560, 150); g.strokeStyle = "#c22a36"; g.lineWidth = 7; g.beginPath(); g.moveTo(560, 330); g.quadraticCurveTo(640, 320, 720, 180); g.stroke(); });
  r.prop("whiteboard", -1.2, -4.2, { solid: false }); r.claims.push({ wall: "N", u: -1.2, w: 2.2 });
  const m = panel(r.own(chart), 1.76, 1.02); m.position.set(-1.2, 1.52, -4.14); r.add(m);
  for (let i = 0; i < 5; i++) r.prop(i % 2 ? "mug" : "document", rand(-1.4, 2), rand(-0.6, 0.2), { y: 0.77, ry: rand(0, 6), rx: i % 2 ? 0 : -1.5, color: pick(["#c94f4f", "#f4f0e6"]) });
  const lines = ["Gentlemen, ladies: let's keep this brief.", "Our coverage is down. I think we can all see that.", "We must be transparent with the shareholders. But not this transparent.", "The elastic market is stretched to its limit.", "Who approved casual Friday? On a Tuesday?", "I move that we turn the heating up. All in favor?", "Let's circle back. Slowly. Without standing up.", "Are there any loose ends? Please check."];
  let i = 0, shock = 0;
  r.every(4, 5.5, () => { if (!r.here || shock > 0) return; const who = i % 2 ? pick(people) : boss; r.say(who, lines[i++ % lines.length]); people.forEach((a) => { a.lookAt = who === boss ? { x: boss.x, y: 1.6, z: boss.z } : { x: who.x, y: 1.2, z: who.z }; }); });
  r.onEnter(() => r.after(0.9, () => { shock = 4; [boss, ...people].forEach((a) => { a.lookAt = "player"; }); r.say(boss, pick(["You're overdressed.", "Close the door! There's a draft!", "Ah, the intern. Where are your official shorts?"])); }));
  r.tick((dt) => { if (shock > 0 && (shock -= dt) <= 0) people.forEach((a) => { a.lookAt = null; }); });
  chatty(r, boss, lines, "ASK ABOUT DRESS CODE");
  people.slice(0, 3).forEach((a) => chatty(r, a, ["Eyes up here, please.", "It's a power suit. Minus the suit.", "They have staplers on them. It's on brand."]));
  r.prop("coffee_machine", 4.6, -3.6, { ry: -Math.PI / 2, s: 0.6 }); r.prop("plant", -4.9, -3.7); r.prop("plant", 4.9, 3.6);
  r.sign("Dress code: business on top. That's it. That's the code.", { wall: "S", u: 1.5, y: 1.6 }); wallArt(r, 2, 0);
  dress(r, 2, ["filing_cabinet", "water_cooler", "trash_bin"]);
});

// ---------- 4. The Toxic Fart Chamber ----------
const fart_chamber = G((r) => {
  r.look({ floor: { tex: "carpet_grid", color: "#5f7a3a" }, wall: { tex: "plaster", color: "#c9d8a0", bands: [{ y0: 0, y1: 1.2, color: "#6d8a3c" }, { y0: 1.24, y1: 1.32, color: "#f2c230" }] }, skirt: "#3a4a22", ceil: { tex: "ceiling", color: "#cfe0a8" } });
  r.mood = { ...r.mood, ambient: 0.4, color: "#dcff9a", key: 0.7, keyColor: "#e4ff9c", fog: 0.07, fogColor: "#7fa63a", env: 0.42 };
  r.panels(2, 2, { color: "#e2ff9c", power: 0.85 });
  r.ambient = "office"; r.loop("machine", 0, 1, 0, { vol: 0.25, rate: 0.6 });
  const toot = (x, y, z, size = 1) => { r.fart(x, y, z, size); if (r.here && r.range(x, z) < 2) r.game.player.shake = 0.25 * size; };
  desk(r, -2.4, -2.5, 0.2); desk(r, 2.5, -2.3, -0.3); desk(r, 2.4, 2.5, Math.PI);
  r.prop("couch", -2.6, 3.6, { ry: Math.PI, color: "#8a9a3c" }); r.prop("filing_cabinet", -4.1, -1.7, { ry: Math.PI / 2 }); r.prop("filing_cabinet", -4.1, 1.8, { ry: Math.PI / 2 }); r.prop("water_cooler", 4.1, -1.6, { ry: -Math.PI / 2 }); r.prop("printer", 2.9, -2.4, { y: 0.75 }); r.prop("trash_bin", -1.4, -3.9); r.prop("plant", 4, 4); r.prop("armchair", 1.2, -3.6, { ry: 0.2, color: "#a3b34a" });
  // everything in here is loaded
  const what = { desk: "LEAN ON DESK", couch: "SIT DOWN", armchair: "SIT DOWN", filing_cabinet: "OPEN CABINET", water_cooler: "DRINK WATER", printer: "PRINT", trash_bin: "LOOK IN BIN", plant: "SMELL PLANT", chair_office: "SIT DOWN", monitor: "USE COMPUTER" };
  for (const p of r.props) if (what[p.name]) { p.used = true; let ready = 0; r.use({ prop: p, label: what[p.name], minor: true, when: () => r.t > ready, on: () => { ready = r.t + 1.2; toot(p.x, p.y + 0.8, p.z, rand(1.2, 2)); over(r, 0.5, (u) => p.move?.({ y: Math.abs(Math.sin(u * 9)) * 0.06 * (1 - u), rz: Math.sin(u * 40) * 0.05 * (1 - u) })); if (Math.random() < 0.3) r.msg(pick(["It was the chair. Obviously the chair.", "A rich bouquet. Notes of cafeteria.", "Somewhere, a smoke detector faints."])); } }); }
  // whoopee cushions
  const cushion = tint(dressGeometry(new THREE.SphereGeometry(0.24, 18, 10).scale(1, 0.32, 1), "#ffffff", "rubber"));
  const cs = r.swarm(cushion, 7, { colors: ["#e84a6f", "#ff7a9a"] }), spots = [];
  for (let i = 0; i < 7; i++) spots.push({ ...[[-0.8, 2.4], [1.1, 1.3], [-1.2, 0.6], [0.9, -0.9], [-0.4, -2.1], [3.1, 0.4], [-3.0, 0.3]][i].reduce((o, v, k) => ({ ...o, [k ? "z" : "x"]: v }), {}), flat: 0 });
  r.tick((dt) => spots.forEach((s, i) => { if (s.flat > 0) s.flat -= dt; else if (r.here && r.range(s.x, s.z) < 0.42) { s.flat = 3; toot(s.x, 0.2, s.z, 1.4); } cs.set(i, s.x, 0.07 * (s.flat > 0 ? 0.3 : 1), s.z, 0, i, 0, s.flat > 0 ? 0.92 : 1); }));
  r.every(1.6, 4.2, () => { const p = r.freePoint(0.3); toot(p.x, rand(0.2, 1.4), p.z, rand(0.8, 2.6)); });
  r.every(0.1, 0.2, () => r.burst("fart", rand(-4, 4), rand(0.1, 1.8), rand(-4, 4), 1, { size: [0.5, 1.1], alpha: 0.35, life: [3, 5], speed: [0.1, 0.4] }));
  for (const [x, z] of [[-3, 0], [3, 0]]) r.prop("vent", x, z, { y: r.H - 0.01, rx: Math.PI / 2 });
  r.sign("Ventilation inspected. Ventilation quit.", { style: "caution" }); r.sign("He who smelt it files the report.", {}); r.poster("Breathe", "Just not in here.");
});

// ---------- 5. The Rubber Duck Factory ----------
const duck_factory = G((r) => {
  r.look({ floor: { tex: "concrete", color: "#c2ccd2" }, wall: { tex: "concrete", color: "#bfe0ea", bands: [{ y0: 0, y1: 1.3, color: "#f2b632" }, { y0: 1.3, y1: 1.42, color: "#26323c" }] }, skirt: "#26323c", ceil: { tex: "concrete", color: "#dfe6e8" } });
  r.floorSound = "hard"; r.panels(3, 2, { power: 1.1, reach: 9 });
  // a conveyor along the north wall, with a press in the middle
  const belt = (x, z, w, ry = 0) => { r.mesh(at(boxGeo(w, 0.16, 0.95, "#2b3036", "rubber"), 0, 0, 0, ry), x, 0.82, z); for (let i = -1; i <= 1; i += 2) r.mesh(at(boxGeo(w, 0.1, 0.06, "#f2b632", "metal"), 0, 0, i * 0.5, ry), x, 0.88, z); const legs = []; for (let i = -w / 2 + 0.3; i <= w / 2 - 0.2; i += 1.4) legs.push(at(boxGeo(0.1, 0.76, 0.8, "#59636d", "metal"), i, 0.38, 0)); r.mesh(at(mergeGeo(legs), 0, 0, 0, ry), x, 0, z); r.solid(x, z, ry ? 1.05 : w, ry ? w : 1.05, 1.0, { noStand: true }); };
  const bz = -4.4;
  belt(-3.7, bz, 4.6); belt(3.7, bz, 4.6);
  const bars = r.swarm(boxGeo(0.03, 0.012, 0.9, "#4a525a", "rubber"), 26, { shadow: false }), onBelt = r.swarm("duck", 12, { colors: ["#ffd21f"] });
  const press = (x) => { r.mesh(boxGeo(1.1, 0.5, 1.3, "#d8402f", "gloss"), x, 2.75, bz); for (const [a, b] of [[-0.5, -0.6], [0.5, -0.6], [-0.5, 0.6], [0.5, 0.6]]) r.mesh(boxGeo(0.12, 2.6, 0.12, "#59636d", "metal"), x + a, 1.3, bz + b); return r.mesh(mergeGeo([at(cylGeo(0.14, 0.14, 1.1, "#c9d0d6", "metal"), 0, 0.6, 0), at(boxGeo(0.8, 0.16, 0.8, "#30363d", "metal"), 0, 0, 0)]), x, 2, bz); };
  const p1 = press(-4.2), p2 = press(4.2);
  let run = 0;
  r.loop("machine", -4, 1, bz, { vol: 0.7 });
  // loose ducks on the floor
  const n = crowd(r, 42), ducks = r.swarm("duck", n, { colors: ["#ffd21f", "#ffd21f", "#ffca0a", "#ff9ac0", "#8fd8ff", "#b9f08a"] });
  const loose = new Loose(r, ducks, { radius: 0.17, lift: 0.17, roll: false, bounce: 0.55, kick: 1.7, onKick: (i, b) => { if (r.t - (b.said || -9) > 0.7) { b.said = r.t; r.sfx("ducksqueak", b.x, 0.2, b.z, { vol: 0.6, rate: rand(0.8, 1.4) }); } } });
  loose.scatter(0, 0.4, 0.42, 0.72);
  let k = 0;
  r.tick((dt, t) => {
    run += dt * 0.7;
    for (let i = 0; i < 26; i++) { const s = i < 13 ? -3.7 : 3.7, u = ((i % 13) * 0.36 + run) % 4.6; bars.set(i, s - 2.3 + u, 0.905, bz); }
    const stamp = (x, ph) => Math.max(0, Math.sin(run * 4.55 + ph));
    p1.position.y = 2.05 - stamp(0, 0) ** 4 * 0.75; p2.position.y = 2.05 - stamp(0, 2) ** 4 * 0.75;
    for (let i = 0; i < 12; i++) { const side = i < 6 ? -1 : 1, u = ((i % 6) * 0.77 + run) % 4.6, x = side * 3.7 - 2.3 + u; const done = u > 1.9, sq = done ? 0.62 : 0.4; onBelt.set(i, x, 0.91, bz, 0, 1.57, 0, sq); }
    if (Math.floor(run / 1.38) !== k) { k = Math.floor(run / 1.38); r.sfx("ducksqueak", -1.2, 1, bz, { vol: 0.35 }); r.sfx("thud", -4.2, 1, bz, { vol: 0.25 }); const b = loose.put(k % n, k % 2 ? -1.2 : 1.2, 1.2, bz + 0.2, rand(0.42, 0.7)); b.vx = k % 2 ? 1.2 : -1.2; b.vz = 1.4; b.land = 0; }
  });
  r.every(2, 5, () => { for (const b of loose.list) if (Math.random() < 0.15) { b.vy = rand(1.5, 3.5); b.land = 0; b.vx += rand(-1, 1); b.vz += rand(-1, 1); } r.sfx("ducksqueak", rand(-5, 5), 0.2, rand(-4, 4), { vol: 0.5, rate: rand(0.8, 1.5) }); });
  // and the big one, who has noticed the player
  const boss = r.actor("duck", { scale: 3.1, x: 3.6, z: 3.2, ry: 2.5 }); boss.lookAt = "player"; boss.neck = 1; boss.title = "The Duck";
  r.tick((dt) => { if (!r.here) return; if (boss.range > 2.6) boss.step(r.p.x, r.p.z, 0.75, dt, 2.5); else { boss.speed = 0; boss.face(r.p.x, r.p.z, dt, 1.5); } });
  r.every(5, 9, () => { if (r.here) { r.sfx("quack", boss.x, 1.5, boss.z, { size: 3 }); boss.talk = 0.7; r.game.player.shake = Math.max(r.game.player.shake, boss.range < 4 ? 0.35 : 0.1); } });
  r.use({ actor: boss, size: 1, range: 2.6, label: "ASK ABOUT THE EXIT", on: () => { r.sfx("quack", boss.x, 1.5, boss.z, { size: 3 }); boss.talk = 0.7; r.msg(pick(["\"Quack.\" It means it.", "The duck considers your question. Then it considers you.", "It stares into your soul and finds it squeaky."])); } });
  r.prop("cardboard_box", -5.4, 4.6, { s: 1.4 }); r.prop("cardboard_box", -5.5, 3.6); r.prop("cardboard_box", -5.4, 4.5, { y: 0.84 }); r.prop("shelf_metal", 5.9, -1.6, { ry: -Math.PI / 2 });
  r.sign("Quality control: if it quacks, ship it.", { style: "caution" }); r.poster("Quack", "Under pressure."); dress(r, 2, ["shelf_metal", "extinguisher"]);
});

// ---------- 6. The Tiny Boss ----------
const tiny_boss = G((r) => {
  r.look({ floor: { tex: "carpet", color: "#7a2a30" }, wall: { tex: "wood", color: "#8a5a36", rails: [[1.1, 0.08, 0.05, "#c9a24a", "metal"], [3.2, 0.14, 0.06, "#4a2c18", "wood"]] }, skirt: "#3a2112" });
  r.mood = { ...r.mood, ambient: 0.4, keyColor: "#ffe2b8" }; r.panels(2, 2, { color: "#ffe3b8", power: 0.95 });
  const D = 2.1, z = -2.7, top = 0.8 * D;
  r.prop("desk_exec", 0, z, { ry: 0, s: [1.5, D, 1.5], plain: true, top: false });
  r.prop("chair_office", 0, -4.1, { s: 2.2, color: "#5a1f24", plain: true });
  r.prop("lamp", -1.35, z, { y: top, s: 1.6 }); r.prop("trophy", 1.35, z - 0.1, { y: top, s: 0.7, solid: false, plain: true }); r.prop("paper_stack", 0.85, z + 0.2, { y: top, s: 1.6, solid: false }); r.prop("phone_desk", -0.75, z + 0.1, { y: top, s: 1.5, solid: false, plain: true });
  const boss = r.person(0, { look: look({ hair: "HairBald", wear: ["Tie", "Moustache"], Shirt: "#f4f0e6", Pants: "#22262e", Tie: "#c22a36", Hair: "#3a2a1a", Skin: "#f1a98c" }), x: 0, y: top, z: z + 0.1, scale: 0.42, solid: false, mood: "angry" });
  boss.lookAt = "player"; boss.title = "The Boss"; boss.voice = "tiny";
  const lines = ["YOU'RE LATE! DO YOU KNOW WHAT TIME IT IS? I DON'T! I CAN'T REACH THE CLOCK!", "LATE! AGAIN! IN MY DAY WE ARRIVED BEFORE WE LEFT!", "I'VE BEEN STANDING HERE FOR HOURS! THIS IS ME STANDING!", "DO I LOOK LIKE A MAN WHO LIKES WAITING? BEND DOWN AND LOOK!", "I WANT THAT REPORT ON MY DESK! NOT TOO CLOSE TO THE EDGE!", "YOU THINK YOU'RE SO BIG! WELL, YOU ARE! STOP IT!"];
  let anger = 0;
  const scream = (t = pick(lines)) => { r.say(boss, t, { voice: "tiny", pitch: 1.5 }); boss.pose = "scream"; r.burst("smoke", 0, top + 0.8, z + 0.1, 4, { size: [0.05, 0.12] }); r.after(3.6, () => { boss.pose = "stand"; }); };
  r.onEnter(() => r.after(1, () => scream(lines[0]))); r.every(7, 10, () => { if (r.here) scream(); });
  r.tick((dt, t) => { if (boss.pose === "scream") boss.y = top + Math.abs(Math.sin(t * 13)) * 0.08; else { boss.y = top; boss.x = Math.sin(t * 0.8) * 0.5; } boss.face(r.p.x, r.p.z, dt, 5); });
  r.use({ actor: boss, size: 0.9, range: 2.9, label: "APOLOGIZE", on: () => { anger++; if (anger < 3) scream(pick(["SORRY DOESN'T FIX THE CLOCK!", "LOUDER! I'M VERY FAR DOWN!", "APOLOGY RECEIVED! STAMPED! REJECTED!"])); else { anger = 0; scream("FINE! YOU'RE PROMOTED! NOW YOU'RE LATE AND EXPENSIVE! GET OUT!"); r.sfx("tada"); r.burst("confetti", 0, top + 1, z + 0.5, 50); } } });
  const p = r.wallPoint("N", 0, 0.08); r.prop("wall_clock", p.x, p.z, { y: 2.75, s: 2.2 });
  r.prop("cardboard_box", 1.9, -2.2, { s: 0.7 }); r.prop("cardboard_box", 2.0, -2.5, { y: 0.42, s: 0.5 }); r.prop("armchair", 2.9, 2.8, { ry: -2.4, color: "#4a2a22" }); r.prop("plant", -3.8, -4.1, { s: 1.4 }); r.prop("plant", 3.8, -4.1, { s: 1.4 }); r.prop("bookshelf", -4.2, 0.6, { ry: Math.PI / 2 }); r.prop("bookshelf", 4.2, 0.6, { ry: -Math.PI / 2 });
  r.sign("Be on time. Then be on time again.", { w: 0.95 }); r.poster("Height", "Is a state of mind. Mine is tall.");
});

// ---------- 7. The Banana Peel Disaster ----------
const banana_room = G((r) => {
  r.look({ floor: { tex: "tiles", color: "#f4efdc" }, wall: { tex: "plaster", color: "#ffe9a3", bands: [{ y0: 0, y1: 1, color: "#7fc7a6" }] }, skirt: "#3f7a60" });
  r.floorSound = "hard"; r.panels(2, 2); r.grip = 0.4;
  desk(r, -3.6, -2.6, 0); desk(r, 3.7, -2.7, 0.1); desk(r, -3.8, 2.7, Math.PI);
  for (const [x, z, y, s] of [[4.4, 3.4, 0, 1.2], [3.6, 3.7, 0, 1], [4.4, 3.4, 0.72, 0.9]]) r.prop("cardboard_box", x, z, { y, s });
  const n = crowd(r, 80), sw = r.swarm("banana", n), list = Array.from({ length: n }, (_, i) => ({ i, x: rand(-5, 5), z: rand(-4, 4), y: 0, ry: rand(0, 6), s: rand(0.9, 1.4), vx: 0, vy: 0, vz: 0, spin: 0, rx: 0 }));
  const lines = ["Whoops!", "Slip logged. Incident 4,112.", "Graceful.", "HR gives that one a 7.5."];
  let down = 0, slips = 0;
  r.tick((dt) => {
    const pl = r.game.player;
    down = Math.max(0, down - dt);
    if (r.here) { pl.grip = down > 0 ? 0.03 : 0.4; pl.roll = damp(pl.roll, down > 0.3 ? 0.35 * (slips % 2 ? 1 : -1) : 0, 7, dt); pl.eye = damp(pl.eye, down > 0.45 ? 0.75 : 1.6, 8, dt); }
    for (const b of list) {
      if (b.y > 0 || b.vy > 0) { b.vy -= 9 * dt; b.x = clamp(b.x + b.vx * dt, -5.3, 5.3); b.z = clamp(b.z + b.vz * dt, -4.3, 4.3); b.y = Math.max(0, b.y + b.vy * dt); b.rx += b.spin * dt; if (b.y === 0) { b.vy = 0; b.rx = 0; } }
      else if (r.here && down <= 0 && pl.moving && r.range(b.x, b.z) < 0.32) {
        const v = Math.hypot(pl.vel.x, pl.vel.z) || 1; down = 1.15; slips++;
        pl.vel.x *= 6.4 / v; pl.vel.z *= 6.4 / v; pl.shake = 0.5;
        b.vy = rand(3, 5); b.vx = rand(-2, 2); b.vz = rand(-2, 2); b.spin = rand(8, 16); b.y = 0.01;
        r.sfx("slip", b.x, 0.2, b.z); r.after(0.6, () => r.sfx("thud"));
        if (slips % 3 === 1) r.msg(pick(lines), 1.6);
      }
      sw.set(b.i, b.x, b.y, b.z, b.rx, b.ry, 0, b.s);
    }
  });
  r.onLeave(() => { const p = r.game.player; p.roll = 0; p.eye = 1.6; });
  const a = r.person(5, { x: 0.6, z: -3.5, pose: "shrug" }); a.lookAt = "player"; chatty(r, a, ["I ordered one banana. One.", "I've been standing here since Tuesday. I daren't move.", "The trick is to not have feet."]);
  r.sign("Caution: floor.", { style: "caution", y: 1.7 }); r.poster("Slip", "Into something comfortable."); r.poster("Peel", "The pressure."); dress(r, 2, ["plant", "water_cooler"]);
});

// ---------- 8. The Giant Sandwich Room ----------
const giant_sandwich = G((r) => {
  r.look({ floor: { tex: "floorboards", color: "#c98f5a" }, wall: { tex: "tiles", color: "#f6f1e2", bands: [{ y0: 1.5, y1: 1.7, color: "#d8402f" }, { y0: 0, y1: 0.35, color: "#2f8a55" }] }, skirt: "#2f8a55" });
  r.mood = { ...r.mood, ambient: 0.45 }; r.floorSound = "hard"; r.panels(2, 2, { power: 0.8, reach: 8 });
  r.mesh(cylGeo(2.2, 2.35, 0.14, "#f4f1ea", "gloss", 40), 0, 0.07, -1, undefined); r.mesh(cylGeo(2.28, 2.28, 0.02, "#c22a36", "gloss", 40), 0, 0.145, -1);
  const s = r.rig("sandwich", 0, -1, { y: 0.15, solid: false }); r.round(0, -1, 1.55, 1.6, { noStand: true });
  for (let i = 0; i < 3; i++) r.lamp([-2, 2, 0][i], 2.9, [-0.2, -0.2, 1.5][i], { color: "#ffdca0", power: 0.8, reach: 5 });
  const man = r.person(0, { look: look({ hair: "HairQuiff", wear: ["Tie", "Moustache", "PaperHat"], Shirt: "#f4d35e", Pants: "#2f8a55", Tie: "#c22a36", Hair: "#2a1b12" }), x: 0, y: 0.95, z: -0.9, scale: 0.46, solid: false });
  man.visible = false; man.title = "Salesman"; man.voice = "tiny"; man.lookAt = "player";
  let open = 0, goal = 0, pitch = 0;
  const y0 = s.parts.Top.rotation.x;
  const lines = ["Welcome! One careful owner! Four floors of ham!", "It seats six! It also eats six!", "Only nine hundred easy payments! Or one very hard one!", "Freshly made in 1994! Never opened! Until you opened it!", "Comes with lettuce, tomato and a two-year warranty on the cheese!", "Buy now and I'll throw in... me! I live here!"];
  const deals = ["SOLD! Please carry it out yourself. The doors are over there. They're too small.", "Your card was declined. By me. I like you too much.", "Excellent choice! Delivery in six to eight buildings."];
  const pop = () => { if (goal) return; goal = 1; r.sfx("creak", 0, 1.5, -1); r.after(0.7, () => { man.visible = true; man.pose = "wave"; r.sfx("pop", 0, 1.3, -1); r.sfx("tada"); r.burst("confetti", 0, 1.6, -0.6, 40); over(r, 0.4, (u) => { man.y = 0.5 + 0.45 * smooth(u); }); r.say(man, lines[0], { voice: "tiny" }); r.after(3, () => { man.pose = "stand"; }); }); };
  r.tick((dt) => { open = damp(open, goal, 3.2, dt); s.parts.Top.rotation.x = y0 - open * 1.15; s.parts.Top.position.y += 0; if (!goal && r.here && r.range(0, -1) < 3.4) pop(); });
  r.every(6, 9, () => { if (r.here && goal) { r.say(man, lines[++pitch % lines.length], { voice: "tiny" }); man.pose = pick(["wave", "point", "cheer", "shrug"]); } });
  r.use({ x: 0, y: 1.3, z: -0.4, size: 1.3, range: 2.2, label: () => (goal ? "BUY SANDWICH" : "OPEN SANDWICH"), on: () => { if (!goal) return pop(); r.sfx("coin", 0, 1, -1); man.pose = "cheer"; r.say(man, pick(deals), { voice: "tiny" }); r.burst("star", 0, 1.6, -0.6, 14); } });
  r.prop("round_table", -3.8, 3.5); r.prop("chair_plain", -3.8, 2.6, { color: "#d8402f" }); r.prop("chair_plain", -4.7, 3.6, { ry: 1.5, color: "#d8402f" }); r.prop("round_table", 3.8, 3.5); r.prop("chair_plain", 3.8, 2.6, { color: "#d8402f" }); r.prop("fridge", 4.9, -4.4, { ry: -1.57 }); r.prop("kitchen_counter", -4.2, -5.1);
  r.sign("Lunch is 30 minutes. This is not a 30-minute sandwich.", { w: 1 }); r.poster("Hunger", "Is just ambition in the stomach.");
});

// ---------- 9. The Sleeping Employees ----------
const sleeping_employees = G((r) => {
  r.look({ floor: { tex: "carpet", color: "#4a5685" }, wall: { tex: "plaster", color: "#d7dbe8", bands: [{ y0: 0, y1: 0.95, color: "#8088b5" }] }, skirt: "#333a62" });
  r.mood = { ...r.mood, ambient: 0.34, color: "#dfe4ff", key: 0.65, keyColor: "#dfe4ff", env: 0.38 }; r.panels(2, 2, { power: 0.6, color: "#e6e9ff" });
  const spots = [[-4.4, -2.7], [-2.15, -3.5], [2.15, -3.5], [4.4, -2.7], [-4, 1.6], [4, 1.6]];
  const notes = [48, 55, 60, 64, 67, 72], bed = [];
  spots.forEach(([x, z], i) => { const d = desk(r, x, z, [0.35, 0.12, -0.12, -0.35, 0.8, -0.8][i] * -1, { clutter: i % 2 === 0, seat: ["#6a5a9a", "#4f7d8c"][i % 2] }); const a = sitter(r, d, i + 2, { pose: "sleep" }); a.title = "Sleeping employee"; bed.push(a); const p = d.at(0, 0.3); r.lamp(p[0], 1.6, p[1], { color: "#bfc8ff", power: 0.3, reach: 2.5, live: false }); });
  // the conductor is the only one awake
  const c = r.person(9, { x: 0, z: 1.2, ry: Math.PI, pose: "free" }); c.title = "Conductor"; const baton = r.mesh(cylGeo(0.006, 0.01, 0.36, "#f4f0e6", "wood", 8), 0, 0, 0); c.parts.ForeR.add(baton); baton.position.set(0, -0.3, 0.14); baton.rotation.x = 1.2;
  r.mesh(boxGeo(0.9, 0.22, 0.9, "#7c4f2b", "wood"), 0, 0.11, 1.2); c.y = 0.22;
  r.tick((dt, t) => { const b = t * Math.PI * 1.1, p = c.parts; p.ArmR.rotation.set(-1.35 + Math.sin(b * 2) * 0.35, 0, -0.35 + Math.sin(b) * 0.4); p.ForeR.rotation.x = -0.5; p.ArmL.rotation.set(-1.1 + Math.sin(b * 2 + 1) * 0.25, 0, 0.3 - Math.sin(b) * 0.25); p.ForeL.rotation.x = -0.6; p.Body.rotation.y = Math.sin(b / 2) * 0.12; });
  // a slow lullaby, eight bars long, played on noses
  const song = [[0, 4], [2], [1, 5], [3], [0, 3], [4], [1, 2], [], [0, 5], [4], [1, 3], [2], [0, 2, 4], [3], [5], []];
  let beat = 0, clock = 0;
  r.tick((dt) => { clock += dt; if (clock < 0.91) return; clock -= 0.91; for (const i of song[beat++ % song.length]) { const a = bed[i]; if (a.awake) continue; r.sfx("snore", a.x, 1, a.z, { note: notes[i] + (beat % 32 > 16 ? 5 : 0) - 12, vol: 0.8 }); const f = [a.x + Math.sin(a.ry) * 0.35, a.z + Math.cos(a.ry) * 0.35]; r.burst("note", f[0], 1.15, f[1], 2); } });
  for (const a of bed) { let ready = 0; r.use({ actor: a, size: 0.5, label: "WAKE UP", when: () => r.t > ready, on: () => { ready = r.t + 6; a.awake = true; a.pose = "type"; a.lookAt = "player"; r.sfx("ring", a.x, 1, a.z, { vol: 0.3 }); r.say(a, pick(["I wasn't asleep! I was thinking with my eyes shut!", "Five more minutes, mom. I mean, sir.", "Is it the weekend? No? Then good night.", "You've ruined the second movement."])); r.after(4, () => { a.pose = "sleep"; a.lookAt = null; a.awake = false; }); } }); }
  chatty(r, c, ["Shh! They're just getting to the good part.", "The whole office, in B flat. Beautiful.", "Kevin snores sharp. We've talked about it."], "INTERRUPT");
  r.sign("Quiet please. Productivity in progress.", { w: 0.9 }); r.poster("Rest", "Is work you do lying down."); windows(r, "N", 3, { sky: "#27355e", power: 0.3 }); dress(r, 2, ["plant", "filing_cabinet"]);
});

// ---------- 10. The Office Gym ----------
const office_gym = G((r) => {
  r.look({ floor: { tex: "floorboards", color: "#c7a071" }, wall: { tex: "plaster", color: "#eceef0", bands: [{ y0: 0, y1: 1.2, color: "#e0573a" }, { y0: 1.26, y1: 1.34, color: "#26323c" }] }, skirt: "#26323c" });
  r.floorSound = "hard"; r.panels(3, 2, { power: 1, reach: 8.5 });
  const xs = [-5, -2, 2.4], runners = [];
  xs.forEach((x, i) => { const w = r.rig("hamster_wheel", x, -3, { ry: i === 2 ? 0 : Math.PI / 2 * (i ? -1 : 1) * 0.35 }); const a = r.person([3, 6, 11][i], { x, y: 0.22, z: -3, ry: w.ry + (i === 2 ? 0 : 0), pose: "wheel", solid: false }); a.title = ["Accounting", "Legal", "The Champion"][i]; runners.push({ w, a, v: 3 + i }); r.tick((dt, t) => { w.parts.Wheel.rotation.x -= dt * runners[i].v * 0.8; if (Math.random() < dt * 1.5) r.burst("water", x, 1.9, -3, 2, { size: [0.02, 0.04] }); }); });
  r.loop("wheel", 0, 1, -3, { vol: 0.6 });
  // the player's wheel and the race
  const me = r.rig("hamster_wheel", 5.3, -3, { ry: 0 });
  const board = r.own(canvasTexture(512, 192, () => {})); let you = 0, them = 0, racing = 0, v = 0, spinMe = 0;
  const draw = (msg) => board.redraw((g) => { g.fillStyle = "#101820"; g.fillRect(0, 0, 512, 192); g.font = "700 30px Oxanium"; g.textAlign = "left"; [["YOU", you, "#45e0ff"], ["CHAMPION", them, "#ff9a3c"]].forEach(([n, d, c], i) => { g.fillStyle = c; g.fillText(n, 20, 48 + i * 48); g.fillStyle = "#24303c"; g.fillRect(200, 24 + i * 48, 290, 28); g.fillStyle = c; g.fillRect(200, 24 + i * 48, 290 * clamp(d / 100), 28); }); g.fillStyle = "#fff"; g.textAlign = "center"; g.font = "700 34px Oxanium"; g.fillText(msg, 256, 160); });
  draw("CHALLENGE THE CHAMPION");
  const m = panel(board, 2.4, 0.9, { glow: 1 }); const wp = r.wallPoint("N", 3.8, 0.06); m.position.set(wp.x, 2.95, wp.z); r.add(m);
  const champ = runners[2].a; champ.lookAt = "player";
  const finish = (won) => { racing = 0; r.game.player.pace = 1; draw(won ? "YOU WIN! (NOTHING)" : "THE CHAMPION WINS"); r.sfx(won ? "cheer" : "horn"); if (won) { r.burst("confetti", 5.3, 2, -2, 70); r.say(champ, "Impossible! I've been running since the merger!"); } else r.say(champ, "I do this every day instead of working!"); };
  r.use({ x: 5.3, y: 1.2, z: -2.4, size: 1.1, range: 2.4, label: () => (racing ? "RUN! RUN! RUN!" : "RACE THE CHAMPION"), on: () => {
    if (!racing) { racing = 1; you = them = v = 0; r.sfx("race"); r.say(champ, "Think you can out-hamster me? Mash that button!"); r.msg(r.game.input.touch ? "Tap USE as fast as you can!" : "Press E as fast as you can!", 3); r.after(2, () => { if (racing) { racing = 2; r.sfx("horn"); } }); return; }
    if (racing === 2) { v += 3.2; r.sfx("step", 5.3, 0.4, -3, { floor: "hard" }); }
  } });
  r.tick((dt) => { if (racing === 2) { v = Math.max(0, v - v * dt * 1.6); you += v * dt; them += dt * 8.6; draw(you > them ? "YOU LEAD" : "FASTER!"); runners[2].v = 9; if (r.range(5.3, -3) > 4.5) finish(false); else if (you >= 100 || them >= 100) finish(you >= them); } else { runners[2].v = 5; v *= 0.97; } spinMe += v * dt * 0.35; me.parts.Wheel.rotation.x = -spinMe; });
  // the rest of the gym
  const mill = r.prop("treadmill", -5.2, 3.3, { ry: Math.PI / 2 }); mill.onGone = () => { t1.visible = false; }; const t1 = r.person(8, { x: -5.2, y: 0.16, z: 3.3, ry: Math.PI / 2, pose: "wheel", solid: false }); chatty(r, t1, ["I'm twelve emails from home!", "Can't stop. It only goes faster."]);
  for (let i = 0; i < 3; i++) r.prop("dumbbells", 4.6 + i * 0.8, 3.9, {}); r.prop("water_cooler", 6.6, 3.2, { ry: -1.57 });
  const lifter = r.person(1, { x: 3.2, z: 3.2, ry: -2.6, pose: "free" }), bar = r.mesh(mergeGeo([at(cylGeo(0.02, 0.02, 1.5, "#c9d0d6", "metal", 10), 0, 0, 0, 0, 0, 1.5708), ...[-0.7, 0.7].map((x) => at(boxGeo(0.14, 0.34, 0.26, "#f1ead8", "paper"), x, 0, 0))]), 3.2, 1, 3.2);
  r.tick((dt, t) => { const u = (Math.sin(t * 1.5) + 1) / 2, p = lifter.parts; p.ArmL.rotation.x = p.ArmR.rotation.x = -0.5 - u * 2.4; p.ForeL.rotation.x = p.ForeR.rotation.x = -1.5 + u * 1.4; const f = 0.36 - u * 0.2; bar.position.set(3.2 + Math.sin(lifter.ry) * f, 1.3 + u * 0.72, 3.2 + Math.cos(lifter.ry) * f); bar.rotation.y = lifter.ry; });
  chatty(r, lifter, ["Two binders a side. Personal best.", "I only lift paperwork."]);
  for (const g of GYM_POSTERS) r.poster(...g); r.sign("Employees must sweat on their own time.");
});

// ---------- 11. The Ball Pit Office ----------
const BALLS = ["#ff4d5e", "#ffc22e", "#3cc6ff", "#5fd35f", "#a274ff", "#ff8a3c"];
const ball_pit = G((r) => {
  r.look({ floor: { tex: "carpet", color: "#3f63a8" }, wall: { tex: "plaster", color: "#fdf3dc", bands: [{ y0: 0, y1: 0.85, color: "#ff6f61" }, { y0: 0.9, y1: 1, color: "#3cc6ff" }] }, skirt: "#2a4378" });
  r.panels(2, 2, { power: 1 }); r.pace = 0.72;
  desk(r, -2.5, -2.2, 0.15); desk(r, 2.6, -2.4, -0.2); desk(r, 2.4, 2.4, Math.PI); r.prop("filing_cabinet", -4.6, -3.6, { ry: 1.57 }); r.prop("filing_cabinet", -4.6, -4.2, { ry: 1.57 });
  const n = crowd(r, 330), R = 0.155, sw = r.swarm(ball(R, "gloss"), n, { colors: BALLS, shadow: r.quality.shadow > 1024 });
  const loose = new Loose(r, sw, { radius: R, gravity: 8, bounce: 0.35, kick: 1.15, friction: 2.2, onKick: (i, b) => { if (Math.random() < 0.03) r.sfx("bump", b.x, 0.3, b.z, { vol: 0.3, rate: rand(0.9, 1.6) }); } });
  loose.scatter(0, 1.6);
  const a = r.person(6, { x: -2.6, z: 2.7, ry: 2.4, pose: "cheer" }); a.title = "Facilities"; a.y = -0.75; a.lookAt = "player";
  chatty(r, a, ["The budget said \"balls\". Nobody asked how many.", "I lost my phone in here. And Dave.", "Come in! The water's plastic!"]);
  r.every(4, 8, () => { const p = r.freePoint(0.5); for (const b of loose.list) { const d = Math.hypot(b.x - p.x, b.z - p.z); if (d < 1.1) { b.vy = rand(3, 6) * (1.2 - d); b.land = 0; } } r.sfx("pop", p.x, 0.3, p.z, { vol: 0.5 }); }); // something moves below
  r.use({ x: 0, y: 0.3, z: 0, size: 0.8, label: "DIG FOR THE FLOOR", on: () => { r.msg(pick(["You find a ball.", "You find somebody's shoe. It's warm.", "You find a smaller ball. It seems nervous."])); for (const b of loose.list) if (Math.hypot(b.x, b.z) < 1.3) { b.vy = rand(2, 5); b.vx += b.x * 3; b.vz += b.z * 3; b.land = 0; } r.sfx("boing", 0, 0.3, 0); } });
  r.sign("No diving. No meetings. Definitely no diving into meetings.", { w: 1 }); r.poster("Fun", "Is mandatory."); dress(r, 2, ["plant", "bookshelf"]);
});

// ---------- 12. The Bathroom of Doom ----------
const bathroom_doom = G((r) => {
  r.look({ floor: { tex: "tiles", color: "#e6eef0" }, wall: { tex: "tiles", color: "#d9eef0", bands: [{ y0: 1.5, y1: 1.65, color: "#2f9aa8" }] }, skirt: "#2f9aa8" });
  r.floorSound = "hard"; r.panels(3, 2, { power: 0.95, color: "#f2feff" });
  const list = [];
  for (let i = 0; i < 8; i++) { const x = -4.1 + i * 1.17; const t = r.rig("toilet", x, -3.75, {}); list.push({ t, x, z: -3.75, i }); if (i) r.mesh(boxGeo(0.05, 1.5, 1.3, ["#2f9aa8", "#3fb0bd"][i % 2], "plastic"), x - 0.585, 0.95, -3.6), r.solid(x - 0.585, -3.6, 0.05, 1.3, 1.7, { noStand: true }); }
  // the throne
  r.mesh(cylGeo(0.95, 1.05, 0.2, "#7a4a9c", "gloss", 32), 0, 0.1, 0.2); r.mesh(cylGeo(0.97, 0.97, 0.03, "#f2c230", "metal", 32), 0, 0.2, 0.2); r.round(0, 0.2, 0.95, 0.5, { noStand: true });
  const th = r.rig("toilet", 0, 0.2, { y: 0.21, s: 1.35, colors: { Porcelain: "#f2c230" }, solid: false }); list.push({ t: th, x: 0, z: 0.2, i: 8, big: 1 });
  const jets = r.swarm(cylGeo(0.07, 0.12, 1, "#a8ecff", "glass", 14), 9, { material: r.own(new THREE.MeshStandardMaterial({ color: "#aeefff", transparent: true, opacity: 0.6, roughness: 0.05 })), shadow: false });
  const lids = list.map((o) => [o.t.parts.Lid, o.t.parts.Seat]);
  let show = -1;
  const perform = () => { show = 0; r.sfx("chime", 0, 1, -2, { vol: 0.4 }); };
  r.onEnter(() => r.after(1.4, () => { if (show < 0) perform(); })); r.every(8, 10, perform);
  const flushed = [];
  r.tick((dt, t) => {
    if (show >= 0) { show += dt; if (show > 6.2) show = -1; }
    list.forEach((o, k) => {
      let h = 0, flap = 0;
      if (show >= 0) {
        if (show < 2) flap = Math.sin(show * 9 + (k % 2) * Math.PI) > 0 ? 1 : 0; // castanets
        else if (show < 5.4) { const u = show - 2, wave = u < 2 ? Math.max(0, Math.sin(u * 5 - k * 0.75)) : 1; h = wave * (o.big ? 1.7 : 1.15) * (u > 2 ? 0.75 + 0.25 * Math.sin(t * 20 + k) : 1); flap = 1; if (u > 0.05 && !flushed[k]) { flushed[k] = 1; r.after(k * 0.05, () => r.sfx("flush", o.x, 0.6, o.z, { vol: 0.55, rate: 0.85 + k * 0.05 })); } if (Math.random() < dt * 16 * h) r.burst("water", o.x, 0.6 + h, o.z + 0.12, 2, { up: 1.5 }); }
        else flap = 0;
      } else flushed[k] = 0;
      o.h = damp(o.h || 0, h, 14, dt);
      if (o.h > 0.02) jets.set(k, o.x, (o.big ? 0.75 : 0.42) + o.h / 2, o.z + 0.12, 0, 0, 0, 1), jets.meshes[0].instanceMatrix.array[k * 16 + 5] = o.h; else jets.hide(k);
      o.f = damp(o.f ?? 0, flap, 18, dt);
      const [lid] = lids[k]; if (lid) lid.rotation.x = -o.f * 1.5;
    });
    if (show > 4 && show < 4.05) r.sfx("tada");
  });
  list.forEach((o) => r.use({ x: o.x, y: 0.6, z: o.z, size: 0.45, label: o.big ? "SIT ON THE THRONE" : "FLUSH", on: () => { if (show < 0) perform(); r.msg(o.big ? "You feel powerful. And slightly damp." : pick(["They all answer.", "You have angered the plumbing.", "It flushes back."])); } }));
  for (let i = 0; i < 4; i++) { const x = -3.4 + i * 1.1; if (r.nearDoor("S", x, 0.5)) continue; r.prop("sink", x, 4.0, { ry: Math.PI, keep: false }); }
  for (let i = 0; i < 2; i++) r.prop("trash_bin", 4.6, 3.6 - i * 0.6);
  r.sign("Please flush. They need the practice.", { wall: "S", u: 2.6, y: 1.65 }); r.sign("Employees must wash hands. Hands must wash employees.", { wall: "S", u: -2.4, y: 1.75 }); r.sign("Out of order. In every sense.", {});
});

// ---------- 13. The Paper Airplane War ----------
const plane_war = G((r) => {
  r.look({ floor: { tex: "carpet_grid", color: "#6a8a78" }, wall: { tex: "plaster", color: "#f0ead9", bands: [{ y0: 0, y1: 0.95, color: "#b8604a" }] }, skirt: "#5a3226" });
  r.panels(3, 2, { power: 0.95 });
  const teams = [[], []], barricade = (side) => { const x = side * 4.9; for (const z of [-3.2, -1.7, 1.7, 3.2]) { r.prop("desk", x - side * 0.4, z, { ry: side * Math.PI / 2, rx: 0, plain: true }); } r.prop("cardboard_box", x - side * 0.5, -2.4, { y: 0.75, s: 0.8, solid: false }); r.prop("binders", x - side * 0.45, 3.2, { y: 0.75 }); r.prop("partition", x - side * 0.9, side * 2.45, { ry: Math.PI / 2 }); [-3.2, -1.6, 1.8, 3.3].forEach((z, i) => { const a = r.person(i * 3 + (side > 0 ? 1 : 2), { x: x + side * 0.55, z, ry: -side * Math.PI / 2, pose: "throw", look: { ...CAST[i * 3 + (side > 0 ? 1 : 2)], colors: { ...CAST[i].colors, Shirt: side > 0 ? "#f0b7a8" : "#a9c9f0", Tie: side > 0 ? "#c22a36" : "#1f5f8f" } } }); a.title = side > 0 ? "Sales" : "Marketing"; a.side = side; a.cool = rand(0.3, 2.5); a.throwT = 0; teams[side > 0 ? 1 : 0].push(a); }); };
  barricade(-1); barricade(1);
  const n = 34, sw = r.swarm("paper_plane", n), planes = Array.from({ length: n }, (_, i) => ({ i, live: false, rest: 0 }));
  let hits = 0, next = 0;
  const launch = (x, y, z, dx, dy, dz, mine) => { const p = planes[next++ % n]; Object.assign(p, { live: true, x, y, z, vx: dx, vy: dy, vz: dz, t: 0, mine, roll: rand(-0.4, 0.4), s: rand(1.1, 1.6), rest: 0 }); r.sfx("whoosh", x, y, z, { vol: 0.35, rate: rand(1, 1.5) }); };
  const all = [...teams[0], ...teams[1]];
  r.tick((dt, t) => {
    for (const a of all) {
      a.cool -= dt; a.throwT = clamp(a.throwT + dt * (a.winding ? 5 : -2));
      if (a.winding && a.throwT >= 1) { a.winding = false; const target = r.here && Math.random() < 0.4 ? { x: r.p.x, y: r.p.y + 1.45, z: r.p.z } : (() => { const e = pick(teams[a.side > 0 ? 0 : 1]); return { x: e.x, y: 1.4, z: e.z }; })(); const dx = target.x - a.x, dz = target.z - a.z, d = Math.hypot(dx, dz) || 1, v = rand(5, 7.5); launch(a.x, 1.6, a.z, (dx / d) * v + rand(-0.5, 0.5), (target.y - 1.6) / (d / v) + rand(0.2, 0.9), (dz / d) * v + rand(-0.5, 0.5)); }
      if (a.cool < 0) { a.cool = rand(1.2, 3.6); a.winding = true; a.throwT = 0; }
      a.y = a.winding ? 0 : Math.sin(t * 2 + a.z) > 0.2 ? -0.35 : 0; // duck behind the desk
    }
    for (const p of planes) {
      if (!p.live) { if (p.rest > 0) { p.rest -= dt; sw.set(p.i, p.x, 0.04, p.z, 0.1, p.ry, 0.5, p.s); } else sw.hide(p.i); continue; }
      p.t += dt; p.vy -= dt * 0.55; const wob = Math.sin(p.t * 5 + p.i) * 0.5;
      p.x += (p.vx + wob * 0.4) * dt; p.y += p.vy * dt; p.z += (p.vz + wob) * dt;
      const ry = Math.atan2(p.vx, p.vz); p.ry = ry;
      sw.set(p.i, p.x, p.y, p.z, -Math.atan2(p.vy, Math.hypot(p.vx, p.vz)), ry, p.roll + wob * 0.3, p.s);
      if (r.here && !p.mine && Math.hypot(p.x - r.p.x, p.z - r.p.z) < 0.4 && p.y > r.p.y + 0.6 && p.y < r.p.y + 1.9) { p.live = false; hits++; r.sfx("sting"); r.game.player.shake = 0.35; r.shove(p.vx, p.vz, 0.25); r.burst("scrap", p.x, p.y, p.z, 6, { colors: ["#ffffff"] }); if (hits % 3 === 1) r.msg(pick(["Paper cut! HR has been notified.", "Hit! You're now in Marketing.", "Direct memo to the face."]), 1.8); continue; }
      if (p.mine) for (const a of all) if (Math.hypot(p.x - a.x, p.z - a.z) < 0.55 && p.y > 0.6) { p.live = false; r.say(a, pick(["I'm hit! Tell my spreadsheet I loved it!", "Man down! Well, desk down!", "That's going in your file!"])); a.mood = "worried"; r.after(3, () => { a.mood = ""; }); r.burst("star", p.x, p.y, p.z, 10); break; }
      if (p.y < 0.05 || Math.abs(p.x) > r.hw - 0.1 || Math.abs(p.z) > r.hd - 0.1) { p.live = false; p.rest = p.y < 0.3 ? 8 : 0; p.x = clamp(p.x, -6.8, 6.8); p.z = clamp(p.z, -4.8, 4.8); if (p.y > 0.3) r.burst("scrap", p.x, p.y, p.z, 2, { colors: ["#fff"] }); }
    }
  });
  r.prop("round_table", 0, 2.2, { plain: true }); r.prop("paper_stack", 0, 2.2, { y: 0.76, s: 1.4, solid: false, plain: true });
  r.use({ x: 0, y: 0.9, z: 2.2, size: 0.6, label: "THROW A PLANE", on: () => { const d = r.lookDir; launch(r.p.x + d.x * 0.5, r.p.y + 1.5, r.p.z + d.z * 0.5, d.x * 8, d.y * 8 + 0.6, d.z * 8, true); } });
  r.onEnter((v) => { if (v === 1) r.after(0.8, () => r.say(pick(all), "Incoming! Pick a side or pick a desk!")); });
  for (let i = 0; i < 2; i++) r.prop("trash_bin", rand(-2, 2), -4.5); r.sign("All memos must be delivered by hand. Not like that.", { w: 0.95 }); r.poster("Delivery", "Air mail is free."); windows(r, "N", 2);
});

// ---------- 14. The Chair Racing Arena ----------
const chair_racing = G((r) => {
  r.look({ floor: { tex: "concrete", color: "#8d949c" }, wall: { tex: "concrete", color: "#dfe3e6", bands: [{ y0: 0, y1: 0.5, color: "#d8402f" }, { y0: 0.5, y1: 1, color: "#f4f4f0" }] }, skirt: "#22262c" });
  r.floorSound = "hard"; r.panels(3, 2, { power: 1.05, reach: 8.5 });
  const A = 4.9, B = 3.9; // half axes of the track
  const ring = (w, color, y) => { const s = new THREE.Shape(); s.absellipse(0, 0, A + w, B + w, 0, Math.PI * 2); const h = new THREE.Path(); h.absellipse(0, 0, A - w, B - w, 0, Math.PI * 2); s.holes.push(h); const g = new THREE.ShapeGeometry(s, 48); g.rotateX(-Math.PI / 2); return r.mesh(dressGeometry(g, color, "rubber"), 0, y, 0, undefined, false); };
  ring(1.05, "#f4f4f0", 0.006); ring(0.95, "#33383f", 0.01);
  const dash = []; for (let i = 0; i < 28; i++) { const a = (i / 28) * Math.PI * 2; dash.push(at(boxGeo(0.5, 0.004, 0.06, "#f2c230", "paper"), Math.cos(a) * A, 0.014, Math.sin(a) * B, -Math.atan2(Math.cos(a) * B, -Math.sin(a) * A))); } r.mesh(mergeGeo(dash), 0, 0, 0, undefined, false);
  const check = []; for (let i = 0; i < 8; i++) for (let j = 0; j < 2; j++) check.push(at(boxGeo(0.24, 0.004, 0.24, (i + j) % 2 ? "#111418" : "#f8f8f4", "paper"), (j - 0.5) * 0.24, 0.018, B - 0.84 + i * 0.24)); r.mesh(mergeGeo(check), 0, 0, 0, undefined, false);
  const racers = [0, 1, 2, 3, 4].map((i) => { const c = r.rig("chair_office", 0, 0, { solid: false, colors: { Seat: ["#c22a36", "#1f5f8f", "#f2c230", "#2f7a4d", "#a274ff"][i] } }); const a = r.person(i * 2 + 1, { pose: "sit", solid: false }); a.title = ["Brenda", "Gary", "Mo", "Linda", "Intern"][i]; const body = r.round(0, 0, 0.4, 1.4, { noStand: true, soft: true }); return { c, a, body, u: i * 1.25, v: 1, spin: 0, yaw: 0, lane: (i % 3 - 1) * 0.5, laps: 0 }; });
  r.tick((dt, t) => {
    for (const q of racers) {
      q.v = damp(q.v, 2.6 + Math.sin(t * 0.7 + q.u) * 0.9, 1, dt); q.u += (q.v / 4.4) * dt; q.lane = clamp(q.lane + Math.sin(t * 0.9 + q.laps) * dt * 0.25, -0.62, 0.62);
      const x = Math.cos(q.u) * (A + q.lane), z = Math.sin(q.u) * (B + q.lane), dir = Math.atan2(-Math.sin(q.u) * A, Math.cos(q.u) * B);
      if (Math.random() < dt * 0.22) { q.spin = 6.28 * 2; r.sfx("squeak", x, 0.5, z, { vol: 0.5 }); } q.spin = Math.max(0, q.spin - dt * 7);
      q.yaw = dir + q.spin; q.c.obj.position.set(x, 0, z); q.c.obj.rotation.y = q.yaw;
      q.a.x = x; q.a.z = z; q.a.ry = q.yaw; q.a.pose = q.spin > 0 ? "cheer" : "sit"; q.a.y = q.spin > 0 ? -0.35 : 0; q.body.x = x; q.body.z = z;
      if (r.here && r.range(x, z) < 0.78 && !(q.hit > t)) { q.hit = t + 1; const dx = r.p.x - x, dz = r.p.z - z, d = Math.hypot(dx, dz) || 1; r.shove(dx / d, dz / d, 4.2); r.game.player.shake = 0.4; r.sfx("bump", x, 0.7, z); r.say(q.a, pick(["Coming through!", "Pedestrian! Ten points!", "I have no brakes! Or license!", "Beep beep! That was my mouth!"])); }
      const lap = Math.floor((q.u - Math.PI / 2) / (Math.PI * 2)); if (lap !== q.laps) { q.laps = lap; if (Math.random() < 0.4) r.sfx("horn", x, 1, z, { vol: 0.35 }); }
    }
  });
  r.loop("wheel", 0, 0.5, 0, { vol: 0.5, rate: 1.4 });
  // infield
  r.prop("round_table", 0, 0, {}); r.prop("trophy", 0, 0, { y: 0.76, solid: false }); const fan = r.person(8, { x: 1.1, z: 0.5, pose: "cheer" }); fan.title = "Commentator"; r.tick((dt) => { const q = racers[0]; fan.face(q.a.x, q.a.z, dt, 3); });
  r.every(6, 9, () => r.say(fan, pick(["And Gary takes the corner! He has taken the corner home!", "Brenda's chair has lost a wheel and gained a personality!", "This is the closest race since payroll!", "The intern is going backwards! Bold strategy!"]), { pitch: 1.25 }));
  chatty(r, fan, ["Forty laps. First prize is a chair.", "We don't have insurance. We have helmets. One helmet."], "ASK WHO'S WINNING");
  for (const [x, z] of [[-6.4, -5.3], [6.4, -5.3], [6.4, 5.3], [-6.4, 5.3]]) { r.prop("cardboard_box", x, z, { s: 0.9 }); r.prop("cardboard_box", x - Math.sign(x) * 0.6, z, { s: 0.8 }); }
  r.sign("Office chairs are not toys. They are vehicles.", { style: "caution", w: 0.9 }); r.poster("Speed", "Limit: no."); r.poster("Roll", "With it.");
});

// ---------- 15. The Motivational Poster Room ----------
const poster_room = G((r) => {
  r.look({ floor: { tex: "carpet", color: "#394a6b" }, wall: { tex: "plaster", color: "#f4efe4" }, skirt: "#26324a" });
  r.mood = { ...r.mood, ambient: 0.38, env: 0.45 };
  r.panels(1, 4, { power: 0.5 });
  const list = r.rng.shuffle(POSTERS.slice()), talkers = []; let i = 0;
  for (const wall of ["W", "E"]) for (let k = 0; k < 6; k++) {
    const u = -5 + k * 2, [word, text] = list[i % list.length], h = r.poster(word, text, { wall, u, y: 1.62, w: k % 2 ? 0.95 : 0.75, seed: r.rng.int(0, 999), off: 0.05 });
    i++;
    if (!h) continue;
    const fr = r.mesh(boxGeo((k % 2 ? 0.95 : 0.75) + 0.08, (k % 2 ? 0.95 : 0.75) * 1.375 + 0.08, 0.04, "#22262c", "gloss"), h.x - Math.sin(h.ry) * 0.024, h.y, h.z - Math.cos(h.ry) * 0.024); fr.rotation.y = h.ry;
    r.lamp(h.x + Math.sin(h.ry) * 0.7, 2.6, h.z + Math.cos(h.ry) * 0.7, { color: "#ffe6bd", power: 0.4, reach: 2.6, live: false });
    r.mesh(at(cylGeo(0.05, 0.08, 0.16, "#22262c", "metal", 14), 0, 0, 0, h.ry, 0.5), h.x + Math.sin(h.ry) * 0.55, 2.72, h.z + Math.cos(h.ry) * 0.55);
    talkers.push({ h, fr, word, live: r.rng.chance(0.55), kind: r.rng.pick(["person", "giant", "tiny", "robot"]), pitch: r.rng.range(0.7, 1.4), t: 0 });
  }
  if (!talkers.some((t) => t.live) && talkers[0]) talkers[0].live = true;
  const speak = (q, text = pick(POSTER_LINES)) => { q.t = r.say({ x: q.h.x, y: 1, z: q.h.z, height: 0.7, title: `"${q.word}"`, voice: q.kind, pitch: q.pitch }, text) || 0; };
  r.tick((dt, t) => { for (const q of talkers) { q.t = Math.max(0, q.t - dt); const on = q.t > 0, k = on ? Math.abs(Math.sin(t * 15)) : 0; for (const m of [q.h.mesh, q.fr]) { m.scale.set(1 + k * 0.02, 1 - k * 0.045, 1); m.rotation.z = on ? Math.sin(t * 9) * 0.03 : 0; } } });
  for (const q of talkers) r.use({ x: q.h.x, y: 1.6, z: q.h.z, size: 0.55, label: "READ POSTER", on: () => (q.live ? speak(q) : r.msg(pick(["It's just a poster. It knows it, too.", "It says nothing, but in a judging way."]))) });
  r.every(5, 9, () => { if (!r.here || talkers.some((q) => q.t > 0)) return; const near = talkers.filter((q) => q.live && r.range(q.h.x, q.h.z) < 4); if (near.length) speak(pick(near), pick(["Psst. Hey. You.", ...POSTER_LINES])); });
  r.prop("couch", 0, 0, { ry: 0, color: "#8a3f3a" }); r.prop("plant", 0, 2.2); r.prop("plant", 0, -2.2);
});

export default { copy_room, poop_room, underwear_meeting, fart_chamber, duck_factory, tiny_boss, banana_room, giant_sandwich, sleeping_employees, office_gym, ball_pit, bathroom_doom, plane_war, chair_racing, poster_room };
