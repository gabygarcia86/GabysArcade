/* Spooky rooms, part one. Creepy but cute: nothing here can hurt anybody. */
import * as THREE from "three";
import { desk, sitter, chatty, dress, wallArt } from "./common.js";
import { selfie } from "./kit.js";
import { boxGeo, cylGeo, mergeGeo, at, dressGeometry } from "../world/geometry.js";
import { canvasTexture, panel, signTexture, posterTexture } from "../core/signs.js";
import { glow, materials } from "../core/materials.js";
import { instantiate } from "../core/assets.js";
import { PLAYER_LOOK } from "../actors/actor.js";
import { SIGNS, POSTERS } from "../data/messages.js";
import { pick, rand, clamp, smooth, damp, dampAngle } from "../core/util.js";

const G = (fn) => ({ build: fn });
/** Light for a spooky room: dim, cold and a little foggy, but never too dark to see. */
export function gloom(r, o = {}) {
  r.mood = { ...r.mood, ambient: 0.22, color: "#b9c6e6", env: 0.24, key: 0.45, keyColor: "#bccbf0", fog: 0.035, fogColor: "#141a2a", exposure: 1.05, ...o };
}
const eyes = (r, size = 0.05, color = "#ffe27a") => { const g = new THREE.Group(); for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(size, 14, 10), glow(color, 2)); e.position.x = s * size * 2; e.scale.y = 1.25; g.add(e); const p = new THREE.Mesh(new THREE.SphereGeometry(size * 0.45, 10, 8), glow("#1a0a08", 1)); p.position.set(s * size * 2, 0, size * 0.8); g.add(p); } r.add(g); return g; };

// ---------- 1. The Endless Hallway ----------
const endless_hallway = G((r) => {
  r.look({ floor: { tex: "carpet", color: "#6a3038" }, wall: { tex: "plaster", color: "#b9ad92", bands: [{ y0: 0, y1: 0.9, color: "#5f4a38" }], rails: [[0.9, 0.06, 0.03, "#3f2e20", "wood"]] }, skirt: "#2c2018" });
  gloom(r, { ambient: 0.16, color: "#e6d8b8", keyColor: "#ffe9c4", fog: 0.15, fogColor: "#0b0908", env: 0.22, key: 0.4 });
  const STEP = 4, lamps = [];
  for (let z = -16; z <= 16; z += STEP) { r.prop("light_panel", 0, z, { y: r.H - 0.005, ry: Math.PI / 2, split: true, color: "#ffe6b8" }); lamps.push(r.lamp(0, r.H - 0.12, z, { color: "#ffe0ae", power: 0.8, reach: 4.6 })); }
  // everything that stands in the hallway repeats every 12 meters and can change behind the player's back
  const things = [], kinds = [
    (g) => { const d = instantiate("door", { colors: { Door: pick(["#8d5a30", "#49655b", "#8a3f3a", "#5f7482"]), DoorFrame: "#2c2420" } }); g.add(d); return () => { const m = d.userData.parts.Leaf; m.rotation.y = Math.random() < 0.3 ? 0.35 : 0; d.rotation.z = Math.random() < 0.15 ? Math.PI : 0; d.position.y = d.rotation.z ? 2.2 : 0; }; },
    (g) => { const m = panel(r.own(posterTexture(...pick(POSTERS), Math.floor(rand(0, 99)))), 0.62, 0.85); m.position.set(0, 1.55, 0.01); g.add(m); return () => { m.rotation.z = pick([0, 0, 0.15, -0.2, Math.PI]); m.scale.setScalar(pick([1, 1, 0.7, 1.5])); }; },
    (g) => { const c = instantiate("chair_plain", { colors: { Seat: "#4a5a7a" } }); c.position.z = 0.35; g.add(c); return () => { c.rotation.y = pick([0, Math.PI, 1.2]); c.position.y = Math.random() < 0.2 ? r.H : 0; c.rotation.x = c.position.y ? Math.PI : 0; c.visible = Math.random() < 0.8; }; },
    (g) => { const m = panel(r.own(signTexture(pick(SIGNS), pick(["plate", "paper"]))), 0.7, 0.44); m.position.set(0, 1.6, 0.012); g.add(m); return () => { m.visible = Math.random() < 0.85; m.rotation.z = pick([0, 0, 0.1]); }; },
    (g) => { const c = instantiate("plant"); c.position.z = 0.4; c.scale.setScalar(0.85); g.add(c); return () => { c.scale.setScalar(pick([0.85, 0.85, 1.25, 0.4])); c.visible = Math.random() < 0.85; }; },
    (g) => { const c = instantiate("wall_clock"); c.position.set(0, 1.8, 0.05); c.scale.setScalar(1.3); g.add(c); const p = c.userData.parts; return () => { p.Hour.rotation.z = rand(0, 6); p.Minute.rotation.z = rand(0, 6); }; },
  ];
  for (let i = 0; i < 18; i++) { const side = i % 2 ? 1 : -1, z = -17 + i * 2; if (Math.abs(z) > 16.4) continue; const g = new THREE.Group(); g.position.set(side * (r.hw - 0.01), 0, z); g.rotation.y = -side * Math.PI / 2; r.add(g); const change = kinds[i % 3 === 0 ? 0 : 1 + Math.floor(rand(0, 5))](g); things.push({ g, change, z }); }
  let loops = r.state.done ? 0 : 3, facing = 0, turns = 0;
  r.tick((dt, t) => {
    lamps.forEach((l, i) => { l.on = Math.sin(t * 1.7 + i * 9) > 0.93 || (i === 3 && Math.sin(t * 13) > 0.2) ? 0.12 : 1; });
    r.setLevel(Math.sin(t * 0.9) > 0.985 ? 0.35 : 1);
    if (!r.here) return;
    const p = r.p, lz = r.lookDir.z;
    // turning around: what was behind is not what it was
    const f = lz > 0.35 ? 1 : lz < -0.35 ? -1 : facing;
    if (f !== facing) { if (facing) { turns++; for (const q of things) if ((q.g.position.z - p.z) * facing < -0.5 || Math.random() < 0.25) q.change(); if (turns % 3 === 1) r.sfx("whisper", 0, 1.5, p.z + facing * 3, { vol: 0.4 }); } facing = f; }
    // walking on and on: three times the hallway quietly starts over
    if (loops > 0 && Math.abs(p.z) < 17) { const dir = r.from || (r.from = p.z > 0 ? -1 : 1); if (p.z * dir > 5.5) { const shift = -dir * 12, pl = r.game.player; const w = r.turn({ x: 0, y: 0, z: shift }); pl.pos.x += w.x; pl.pos.z += w.z; for (const q of things) { let z = q.g.position.z + shift; if (z > 17.5) z -= 36; if (z < -17.5) z += 36; q.g.position.z = z; } loops--; if (loops === 1) r.msg("Have you been here before?"); if (loops === 0) { r.state.done = 1; r.after(1, () => r.sfx("ding", 0, 1.5, dir * 17)); } } }
  });
  r.onEnter(() => { r.from = r.p.z > 0 ? -1 : 1; facing = 0; });
  for (const z of [-17.2, 17.2]) { const lift = r.doors.some((d) => d.lift && d.z * z > 0), ex = panel(r.own(canvasTexture(256, 96, (g) => { g.fillStyle = "#062a18"; g.fillRect(0, 0, 256, 96); g.fillStyle = "#7dffb0"; g.font = "800 64px Sora"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("EXIT?", 128, 52); })), 0.56, 0.21, { glow: 1.5 }); ex.position.set(0, lift ? 2.46 : 2.33, z > 0 ? 17.98 : -17.98); ex.rotation.y = z > 0 ? Math.PI : 0; r.add(ex); r.lamp(0, 2.1, z, { color: "#6affa8", power: 0.5, reach: 3 }); }
  r.every(5, 11, () => { if (r.here) r.sfx(pick(["buzz", "farstep", "creak"]), 0, 2, r.p.z + rand(-8, 8), { vol: 0.5 }); });
});

// ---------- 2. The Ghost Secretary ----------
const ghost_secretary = G((r) => {
  r.look({ floor: { tex: "carpet", color: "#3f4a6e" }, wall: { tex: "plaster", color: "#aeb6cc", bands: [{ y0: 0, y1: 1, color: "#6c7494" }], rails: [[1, 0.06, 0.03, "#383f5c", "wood"]] }, skirt: "#252b42" });
  gloom(r); r.panels(2, 2, { power: 0.5, color: "#cfdcff" });
  r.prop("reception_desk", 0, -1.9, { plain: true }); const pc = r.prop("monitor", 0.75, -2.25, { y: 0.76, ry: Math.PI, solid: false, plain: true }); r.display(pc, "YOUR APPOINTMENT\n\n3 DECEMBER 1974", { color: "#bfe8ff", bg: "#0a1522" });
  r.prop("phone_old", -0.7, -2.2, { y: 0.76, solid: false, plain: true }); r.prop("chair_office", 0, -2.95, { color: "#39406a", plain: true }); r.lamp(0, 1.9, -2.4, { color: "#8fd0ff", power: 0.7, reach: 4 });
  const g = r.actor("ghost", { x: 0, z: -2.75, solid: false }); g.title = "Secretary"; g.voice = "ghost"; g.lookAt = null; let mode = "desk", wait = 0, met = 0;
  const gone = (next, secs) => { r.burst("ghost", g.x, 1.1, g.z, 34); r.sfx("vanish", g.x, 1, g.z); g.visible = false; mode = "away"; wait = secs; g.next = next; };
  const lines = ["Do you have an appointment?", "He'll see you now. He's behind you. No, I am.", "Please take a seat. Please give it back.", "I've been holding that call for fifty years.", "Your file is very thin. So am I."];
  r.tick((dt) => {
    if (mode === "away") { if ((wait -= dt) > 0) return; if (g.next === "behind" && r.here) { const d = r.lookDir, n = Math.hypot(d.x, d.z) || 1; let x = r.p.x - (d.x / n) * 1.9, z = r.p.z - (d.z / n) * 1.9; x = clamp(x, -4.4, 4.4); z = clamp(z, -3.9, 3.9); g.x = x; g.z = z; g.face(r.p.x, r.p.z); g.visible = true; g.lookAt = "player"; mode = "behind"; wait = 7; r.sfx("ghost", g.x, 1.3, g.z); r.say(g, lines[met++ % lines.length]); } else { g.x = 0; g.z = -2.75; g.ry = 0; g.lookAt = null; g.visible = true; mode = "desk"; r.burst("ghost", 0, 1.1, -2.75, 16); } return; }
    if (mode === "desk") { if (r.here && g.range < 2.9 && r.sees(0, 1.2, -2.75, 0.5)) gone("behind", 1.3); }
    else if (mode === "behind") { wait -= dt; g.face(r.p.x, r.p.z, dt, 3); if ((r.sees(g.x, 1.3, g.z, 0.72) && wait < 5.4) || wait < 0) gone("desk", 1.6); }
  });
  r.every(0.12, 0.6, () => { if (mode === "desk" && r.here) r.sfx("type", 0, 1, -2.4, { vol: 0.3 }); }); r.every(1.5, 3, () => { if (g.visible) r.burst("ghost", g.x, 0.4, g.z, 2, { spread: 0.3 }); });
  r.use({ x: 0, y: 1.1, z: -1.5, size: 0.8, label: "RING THE BELL", on: () => { r.sfx("ding", 0, 1.1, -1.5, { rate: 1.6 }); if (mode === "desk") gone("behind", 1.6); else r.msg("Nobody comes. Somebody leaves."); } });
  r.prop("couch", -3.4, 3.6, { ry: Math.PI, color: "#4a5078" }); r.prop("couch", 3.4, 3.6, { ry: Math.PI, color: "#4a5078" }); for (const x of [-4.6, 4.6]) r.prop("filing_cabinet", x, -3.4, { ry: x < 0 ? 1.57 : -1.57 }); r.prop("plant", -4.5, -4); r.sign("Please wait to be haunted.", { wall: "N", u: 0, y: 1.9, w: 1 }); wallArt(r, 2, 1); dress(r, 2);
});

// ---------- 3. The Mannequin Office ----------
/** Blow a mannequin to pieces. Its collider goes at once, so it can never box the player in. */
function shatter(r, m) {
  r.colliders.splice(r.colliders.indexOf(m.body), 1);
  r.actors.splice(r.actors.indexOf(m), 1);
  const dx = m.x - r.p.x, dz = m.z - r.p.z, d = Math.hypot(dx, dz) || 1;
  m.mesh.frustumCulled = false; // the pieces leave the space it used to fill
  const bits = Object.values(m.parts).map((o) => {
    r.group.attach(o); // from here on every bone flies by itself, in the room's space
    return { o, vx: (dx / d) * rand(0.8, 2.6) + rand(-2.2, 2.2), vy: rand(1.8, 4.6), vz: (dz / d) * rand(0.8, 2.6) + rand(-2.2, 2.2), sx: rand(-11, 11), sz: rand(-11, 11), rest: o.name === "Head" || o.name === "Body" ? 0.13 : 0.05, flat: Math.random() < 0.5 ? -Math.PI / 2 : Math.PI / 2, down: false };
  });
  const colors = ["#e9ddcb", "#cfc0a8", "#8d7f6d"];
  r.burst("smoke", m.x, 0.9, m.z, 9, { spread: [0.15, 0.4, 0.15], life: [0.4, 0.9], alpha: 0.55 });
  r.burst("scrap", m.x, 1.1, m.z, 34, { spread: [0.15, 0.45, 0.15], colors, up: 1.5 });
  r.burst("spark", m.x, 1.1, m.z, 16, { spread: 0.15 });
  r.sfx("pop", m.x, 1.1, m.z, { rate: 0.55 }); r.sfx("thud", m.x, 1, m.z); r.after(0.55, () => r.sfx("bump", m.x, 0.1, m.z, { vol: 0.5 }));
  r.game.player.shake = Math.max(r.game.player.shake, 0.4);
  let t = 0;
  const fly = r.tick((dt) => {
    t += dt;
    for (const b of bits) {
      const p = b.o.position;
      b.vy -= 11 * dt;
      p.x += b.vx * dt; p.y += b.vy * dt; p.z += b.vz * dt;
      if (Math.abs(p.x) > r.hw - 0.2) { p.x = clamp(p.x, 0.2 - r.hw, r.hw - 0.2); b.vx *= -0.4; }
      if (Math.abs(p.z) > r.hd - 0.2) { p.z = clamp(p.z, 0.2 - r.hd, r.hd - 0.2); b.vz *= -0.4; }
      if (p.y < b.rest && b.vy < 0) { p.y = b.rest; b.vy = b.vy < -1.5 ? -b.vy * 0.35 : 0; b.vx *= 0.55; b.vz *= 0.55; b.down = true; }
      if (b.down) { b.o.rotation.x = dampAngle(b.o.rotation.x, b.flat, 12, dt); b.o.rotation.z = dampAngle(b.o.rotation.z, 0, 12, dt); } // it ends up lying down
      else { b.o.rotation.x += b.sx * dt; b.o.rotation.z += b.sz * dt; }
      b.o.scale.setScalar(clamp((2.6 - t) / 0.5, 0.001, 1));
    }
    if (t < 2.6) return;
    r.untick(fly);
    for (const b of bits) b.o.removeFromParent();
    m.obj.removeFromParent(); m.mesh.skeleton.dispose();
  });
}
const mannequin_office = G((r) => {
  r.look({ floor: { tex: "carpet_grid", color: "#77808c" }, wall: { tex: "plaster", color: "#c4c6c4", bands: [{ y0: 0, y1: 0.9, color: "#8d8a80" }] }, skirt: "#3a3c40" });
  gloom(r, { ambient: 0.28, color: "#e0e4ea" }); r.panels(3, 2, { power: 0.55, color: "#e8ecf4", dead: (i, j) => i === 1 && j === 1 }); r.flicker(0.006);
  for (const [x, z, ry] of [[-3.8, -2.8, 0.1], [3.8, -2.8, -0.1], [-3.8, 2.8, 3.2], [3.8, 2.8, 3], [0, 0.4, 0.5]]) desk(r, x, z, ry, { plain: true });
  const spots = [[-3.8, -1.3], [3.6, -1.2], [-2, 2.4], [2.2, 3.6], [0, -3.9], [-5.2, 0.5], [5.2, 0.4], [1.4, -1.6]], set = (m) => { const p = m.parts; p.ArmL && p.ArmL.rotation.set(rand(-2.4, 0.4), 0, rand(0, 0.6)); p.ArmR && p.ArmR.rotation.set(rand(-2.4, 0.4), 0, -rand(0, 0.6)); p.ForeL && (p.ForeL.rotation.x = -rand(0, 1.4)); p.ForeR && (p.ForeR.rotation.x = -rand(0, 1.4)); if (p.Head) p.Head.rotation.set(rand(-0.2, 0.2), rand(-0.6, 0.6), rand(-0.25, 0.25)); };
  const popped = (r.state.popped ||= []); // the ones blown up stay gone for the rest of the run
  const list = spots.flatMap(([x, z], id) => { if (popped.includes(id)) return []; const m = r.actor("mannequin", { x, z, pose: "free", ry: rand(0, 6) }); m.body.soft = true; set(m); m.was = true; m.id = id; return [m]; });
  let close = 0;
  r.tick((dt) => {
    if (!r.here) return;
    for (const m of list) {
      const seen = r.sees(m.x, 1.2, m.z, 0.5);
      if (seen) { m.was = true; continue; }
      if (m.was) { m.was = false; m.delay = rand(0.2, 0.9); set(m); continue; }
      if ((m.delay -= dt) > 0) continue;
      if (m.range > 1.25) { m.step(r.p.x, r.p.z, 2.1, dt, 1.2); if (Math.random() < dt * 0.9) r.sfx("creak", m.x, 1, m.z, { vol: 0.4, rate: rand(0.8, 1.3) }); } else if (!(m.near > r.t)) { m.near = r.t + 14; m.face(r.p.x, r.p.z); m.parts.ArmR?.rotation.set(-1.5, 0, 0); if (++close === 1) r.after(0.8, () => r.sfx("whisper", m.x, 1.6, m.z)); }
    }
  });
  // They can crowd round the player, so using one always clears the way. The cost lets it win over a door it stands in front of.
  list.slice().forEach((m) => { const u = r.use({ actor: m, size: 0.55, cost: -0.35, label: "BLOW UP MANNEQUIN", on: () => {
    list.splice(list.indexOf(m), 1); r.uses.splice(r.uses.indexOf(u), 1); popped.push(m.id);
    shatter(r, m);
    r.msg(list.length ? pick(["Firm handshake. A bit too firm.", "It said nothing. Management material.", "Its name tag said YOU.", "Let go, effective immediately.", "It fell apart under pressure."]) : "That's all of them. Now it's just an office.");
  } }); });
  r.sign("Employees are reminded to keep still while being observed.", { w: 0.95 }); r.poster("Posture", "Perfect."); wallArt(r, 1, 1); dress(r, 2);
});

// ---------- 4. The Elevator That Shouldn't Exist ----------
const impossible_elevator = G((r) => {
  r.look({ floor: { tex: "concrete", color: "#8f8a84" }, wall: { tex: "concrete", color: "#c3bdb2", bands: [{ y0: 0, y1: 1, color: "#7d7468" }] }, skirt: "#3c3832", ceil: { tex: "concrete", color: "#a9a49a" } });
  gloom(r, { color: "#e4d8c8", ambient: 0.24 }); r.floorSound = "hard"; r.lamp(0, 2.5, 1, { color: "#ffd9a0", power: 0.7, reach: 6 }); r.prop("light_panel", 0, 1, { y: r.H - 0.005, split: true, color: "#ffd9a0" }); r.lamp(0, 2.2, -2.8, { color: "#ff8a5c", power: 0.7, reach: 4 }); r.flicker(0.01);
  // a blueprint that denies everything
  const plan = panel(r.own(canvasTexture(640, 448, (g, w, h) => { g.fillStyle = "#1d4f8a"; g.fillRect(0, 0, w, h); g.strokeStyle = "#cfe4ff"; g.lineWidth = 4; g.strokeRect(60, 90, 520, 280); g.beginPath(); g.moveTo(240, 90); g.lineTo(240, 370); g.moveTo(240, 230); g.lineTo(580, 230); g.stroke(); g.fillStyle = "#cfe4ff"; g.font = "700 30px Sora"; g.fillText("APPROVED FLOOR PLAN", 60, 60); g.font = "600 22px Sora"; g.fillText("stairs", 110, 240); g.fillText("no elevator here", 310, 165); g.fillText("really. no elevator.", 310, 310); g.strokeStyle = "#ff6a5c"; g.lineWidth = 7; g.beginPath(); g.ellipse(420, 100, 60, 34, 0, 0, 7); g.stroke(); g.fillStyle = "#ff8a7a"; g.font = "700 30px 'Segoe Print','Comic Sans MS',Sora"; g.fillText("then what is THIS", 300, 420); })), 1.5, 1.05); r.hang(plan, 1.5, 1.05, { wall: "W", u: -1.6, y: 1.6, fixed: true });
  r.sign("This building has no elevator on this side.", { wall: "N", u: -2.3, y: 1.65, w: 0.8, fixed: true }); r.sign("If you can read this, the elevator isn't here.", { wall: "N", u: 2.4, y: 1.6, w: 0.7, style: "caution", fixed: true });
  for (const x of [-1.9, 1.9]) { r.mesh(mergeGeo([at(boxGeo(1.1, 0.16, 0.05, "#f2b632", "plastic"), 0, 0.85, 0), at(boxGeo(1.1, 0.16, 0.05, "#1f2328", "plastic"), 0, 0.6, 0), at(boxGeo(0.06, 1, 0.3, "#d8402f", "plastic"), -0.45, 0.5, 0), at(boxGeo(0.06, 1, 0.3, "#d8402f", "plastic"), 0.45, 0.5, 0)]), x, 0, -1.7).rotation.y = x * 0.25; r.solid(x, -1.7, 1.1, 0.3, 1); }
  r.every(6, 12, () => { if (r.here) { r.sfx("ding", 0, 2, -4, { vol: 0.5, rate: rand(0.7, 1) }); const v = r.views?.find((q) => q.kind === "elevator"); if (v) { v.setSign(pick(["??", "-7", "13½", "!!", "HI"])); r.after(2, () => v.setSign("??")); } } });
  const a = r.person(8, { x: 2.8, z: 2.4, ry: -2.5, look: undefined }); a.title = "Building inspector"; chatty(r, a, ["That elevator isn't on the plans. So it isn't there. Don't use it.", "I measured the shaft. It's longer than the building.", "It keeps dinging. Elevators that don't exist shouldn't ding."], "ASK ABOUT ELEVATOR");
  r.prop("cardboard_box", -3.4, 3.3); r.prop("cardboard_box", -3.4, 3.3, { y: 0.6, s: 0.8 }); r.prop("filing_cabinet", -2.6, 3.6, { ry: Math.PI }); dress(r, 2, ["plant", "extinguisher", "trash_bin"]);
});

// ---------- 5. The Shadow Room ----------
const shadow_room = G((r) => {
  r.look({ floor: { tex: "wood", color: "#8a6a4a" }, wall: { tex: "plaster", color: "#e9d3ae" }, skirt: "#3f2c1c", ceil: { tex: "plaster", color: "#8f7a5c" } });
  gloom(r, { ambient: 0.3, color: "#ffdcae", env: 0.22, key: 0.35, keyColor: "#ffd9a0", fog: 0.02, fogColor: "#1c130a" }); r.floorSound = "hard";
  // one bulb, swinging
  const bulb = new THREE.Group(); bulb.position.y = r.H; const wire = new THREE.Mesh(cylGeo(0.008, 0.008, 1.1, "#1a1a1a", "plastic", 6), materials.solid); wire.position.y = -0.55; const shine = new THREE.Mesh(new THREE.SphereGeometry(0.07, 16, 12), glow("#ffe2a0", 2.4)); shine.position.y = -1.16; bulb.add(wire, shine); r.add(bulb); const l = r.lamp(0, 2.4, 0, { color: "#ffd08a", power: 1.35, reach: 9 });
  // the shadow: a silhouette laid over the walls, bending around the corners
  const shape = selfie(r, { w: 384, h: 512, zoom: 0.98, pose: (p) => { p.ArmL.rotation.set(-0.3, 0, 0.9); p.ArmR.rotation.set(-2.5, 0, -0.7); p.ForeR.rotation.x = -0.5; } });
  const COL = 26, Wd = 2.9, Ht = 3.3, g = new THREE.PlaneGeometry(Wd, Ht, COL, 1), mat = r.own(new THREE.MeshBasicMaterial({ map: shape, color: "#000000", transparent: true, opacity: 0.62, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 }));
  const sh = new THREE.Mesh(g, mat); sh.frustumCulled = false; sh.renderOrder = 2; r.add(sh);
  const W = r.W - 0.06, D = r.D - 0.06, P = 2 * (W + D), point = (u) => { u = ((u % P) + P) % P; if (u < W) return [-W / 2 + u, -D / 2]; u -= W; if (u < D) return [W / 2, -D / 2 + u]; u -= D; if (u < W) return [W / 2 - u, D / 2]; u -= W; return [-W / 2, D / 2 - u]; };
  const near = (x, z) => { const a = [[Math.abs(z + D / 2), x + W / 2], [Math.abs(x - W / 2), W + z + D / 2], [Math.abs(z - D / 2), W + D + W / 2 - x], [Math.abs(x + W / 2), 2 * W + D + D / 2 - z]]; a.sort((p, q) => p[0] - q[0]); return a[0][1]; };
  let u = 4, v = 1, size = 1, mode = "walk", tm = 5, said = 0;
  r.tick((dt, t) => {
    bulb.rotation.z = Math.sin(t * 1.3) * 0.16; bulb.rotation.x = Math.cos(t * 1.1) * 0.1; l.x = Math.sin(bulb.rotation.z) * 1.2; l.z = -Math.sin(bulb.rotation.x) * 1.2;
    tm -= dt; const me = near(r.p.x * 1.02, r.p.z * 1.02);
    if (tm < 0) { mode = pick(r.here ? ["walk", "follow", "follow", "big", "peek"] : ["walk"]); tm = rand(3, 7); if (mode === "big") r.sfx("ghost", ...point(u).flatMap((q, i) => (i ? [1.5, q] : [q])), { vol: 0.6, rate: 0.6 }); }
    let want = 0.9;
    if (mode === "follow" || mode === "big") { let d = me - u; d = ((d + P / 2) % P + P) % P - P / 2; want = clamp(d, -3, 3); } else if (mode === "peek") want = 0;
    v = damp(v, want, 2, dt); u += v * dt; size = damp(size, mode === "big" ? 1.08 : mode === "peek" ? 0.45 : 0.86, 3, dt);
    const p = g.attributes.position, sway = Math.sin(t * 2.4) * 0.05, flip = v < 0 ? -1 : 1;
    for (let i = 0; i <= COL; i++) { const k = i / COL - 0.5, [x, z] = point(u + k * Wd * size * flip); for (let j = 0; j < 2; j++) { const n = j * (COL + 1) + i; p.setXYZ(n, x, j ? 0.02 : Math.min(r.H - 0.02, Ht * size * (1 + sway * 0.4)), z); } }
    p.needsUpdate = true; mat.opacity = 0.56 + Math.sin(t * 5) * 0.04;
    if (r.here && Math.random() < dt * 0.5 && Math.abs(v) > 0.4) { const [x, z] = point(u); r.sfx("farstep", x, 0.3, z, { vol: 0.5 }); }
    const [x, z] = point(u); if (r.here && r.range(x, z) < 1.5 && mode !== "peek") { mode = "peek"; tm = 3; r.sfx("vanish", x, 1.5, z, { vol: 0.5 }); if (!said++) r.msg("It's shy. It's nine feet tall and it's shy."); }
  });
  r.prop("chair_plain", 0, 0.6, { color: "#7a4a2a", ry: 0.6 }); r.prop("trash_bin", 3.4, -3.8); r.prop("cardboard_box", -4.4, 4.2); r.sign("Please turn your shadow in at the front desk.", { y: 1.5 });
  r.use({ x: 0, y: 1.2, z: 0, size: 0.5, label: "PULL THE LIGHT CORD", on: () => { r.sfx("click", 0, 1.8, 0); r.setLevel(0.04); mode = "big"; tm = 5; r.after(1.1, () => { r.setLevel(1); u = near(r.p.x, r.p.z); r.sfx("ghost", r.p.x, 1.5, r.p.z); }); } });
});

// ---------- 6. The Clock Room ----------
const clock_room = G((r) => {
  r.look({ floor: { tex: "wood", color: "#7a5a44" }, wall: { tex: "wood", color: "#6f5a70", rails: [[1.1, 0.07, 0.04, "#c9a24a", "metal"], [3.9, 0.1, 0.05, "#c9a24a", "metal"]] }, skirt: "#2c2030", ceil: { tex: "plaster", color: "#7c7088" } });
  gloom(r, { ambient: 0.3, color: "#e8d8f4", fog: 0.02 }); r.floorSound = "hard"; r.lamp(0, 3.4, -2.6, { color: "#ffdca0", power: 1.2, reach: 7 }); r.lamp(0, 3.4, 2.4, { color: "#e6ccff", power: 0.8, reach: 7 });
  // a clock the size of a car, running the wrong way
  const K = 1.75, c = new THREE.Group(); c.position.set(0, 2.2, -r.hd + 0.1); r.add(c);
  const faceTex = r.own(canvasTexture(512, 512, (g) => { const gr = g.createRadialGradient(256, 256, 40, 256, 256, 256); gr.addColorStop(0, "#fff8e2"); gr.addColorStop(1, "#e2cb98"); g.fillStyle = gr; g.beginPath(); g.arc(256, 256, 254, 0, 7); g.fill(); g.fillStyle = "#2c1d2c"; g.textAlign = "center"; g.textBaseline = "middle"; g.font = "800 50px Oxanium"; ["XII", "XI", "X", "IX", "VIII", "VII", "VI", "V", "IV", "III", "II", "I"].forEach((n, i) => { const a = (i / 12) * Math.PI * 2 - Math.PI / 2; g.fillText(n, 256 + Math.cos(a) * 196, 256 + Math.sin(a) * 196); }); for (let i = 0; i < 60; i++) { const a = (i / 60) * Math.PI * 2; g.fillRect(256 + Math.cos(a) * 238 - 2, 256 + Math.sin(a) * 238 - 2, 5, 5); } g.font = "600 20px Sora"; g.fillText("LATE SINCE 1902", 256, 350); }));
  const face = new THREE.Mesh(new THREE.CircleGeometry(K, 48), new THREE.MeshStandardMaterial({ map: faceTex, roughness: 0.5 })); face.userData.own = true; face.position.z = 0.06; c.add(face);
  const rim = new THREE.Mesh(dressGeometry(new THREE.TorusGeometry(K, 0.11, 12, 48), "#c9a24a", "metal"), materials.solid); rim.position.z = 0.06; c.add(rim);
  const hand = (w, l, z, col) => { const m = new THREE.Mesh(at(boxGeo(w, l, 0.03, col, "metal"), 0, l * 0.42, 0), materials.solid); m.position.z = z; m.castShadow = true; c.add(m); return m; }; const H = hand(0.13, 0.95, 0.1, "#2c1d2c"), Mi = hand(0.09, 1.4, 0.13, "#2c1d2c"), Se = hand(0.03, 1.5, 0.16, "#c22a36"); c.add(new THREE.Mesh(at(cylGeo(0.12, 0.12, 0.16, "#c9a24a", "metal"), 0, 0, 0.12, 0, Math.PI / 2), materials.solid));
  const gears = [[-3.1, 1.2, 0.5], [-2.5, 2.1, 0.36], [3.1, 1.3, 0.55], [2.5, 2.35, 0.34]].map(([x, y, R], i) => { const t = []; for (let k = 0; k < 12; k++) t.push(at(boxGeo(0.12, 0.14, 0.08, "#b98c3c", "metal"), Math.cos((k / 12) * 6.283) * R, Math.sin((k / 12) * 6.283) * R, 0, 0, 0, (k / 12) * 6.283 - 1.57)); const m = r.mesh(mergeGeo([dressGeometry(new THREE.TorusGeometry(R * 0.86, R * 0.16, 8, 28), "#b98c3c", "metal"), at(boxGeo(R * 1.7, 0.08, 0.06, "#8f6a2a", "metal"), 0, 0, 0), at(boxGeo(0.08, R * 1.7, 0.06, "#8f6a2a", "metal"), 0, 0, 0), ...t]), x, y, -r.hd + 0.14); m.userData.k = (i % 2 ? 1 : -1) / R; return m; });
  // four versions of the same room
  const sets = [new THREE.Group(), new THREE.Group(), new THREE.Group(), new THREE.Group()]; sets.forEach((s) => r.add(s)); const put = (s, n, x, y, z, o = {}) => { const m = instantiate(n, { colors: o.colors }); m.position.set(x, y, z); m.rotation.set(o.rx || 0, o.ry || 0, o.rz || 0); m.scale.setScalar(o.s || 1); sets[s].add(m); return m; };
  const table = [[-2.4, 0.6], [2.4, 0.6], [-2.4, 3.2], [2.4, 3.2]]; for (const [x, z] of table) { put(0, "desk", x, 0, z); put(0, "monitor", x, 0.75, z); r.solid(x, z, 1.6, 0.8, 0.75, { noStand: true }); // now: an office
    put(1, "desk_retro", x, 0, z); put(1, "crt_retro", x, 0.76, z); put(1, "lamp", x + 0.6, 0.76, z); // then: 1974
    put(2, "toy_blocks", x, 0, z, { s: 2.6 }); put(2, "plant", x + 0.7, 0, z, { s: 1.6 }); // long ago: a jungle
    put(3, "desk", x, 3.4, z, { rz: Math.PI }); put(3, "ice_crystal", x, 0, z, { s: 1.5 }); } // some other time entirely
  put(2, "inflatable_flamingo", 0, 0, 2.2, { ry: 0.6 }); put(1, "disco_ball", 0, 3.2, 1.6); put(3, "spider", 0, 4.1, 1, { rx: Math.PI, s: 0.8 });
  const LOOK = [["#ffffff", "#e8d8f4", "#141a2a", 0.02], ["#ffb873", "#ffd2a0", "#4a2a10", 0.03], ["#8fe07a", "#d0ffb0", "#1c3a14", 0.06], ["#6fb0ff", "#b8d8ff", "#0c1c40", 0.05]], mats = []; let ver = 0, age = 0, next = 9;
  const show = (k) => { ver = k; sets.forEach((s, i) => { s.visible = i === k; }); if (!mats.length) r.shell.mats.forEach((m) => mats.push([m, m.color.clone()])); mats.forEach(([m, col]) => m.color.copy(col).multiply(new THREE.Color(LOOK[k][0]))); r.mood = { ...r.mood, keyColor: LOOK[k][1], fogColor: LOOK[k][2], fog: LOOK[k][3] }; };
  sets.forEach((s, i) => { s.visible = i === 0; });
  const chime = () => { r.sfx("chime", 0, 2.2, -4.6); r.game.player.shake = 0.35; r.burst("magic", 0, 1.6, 0.5, 60, { spread: [3.5, 1.2, 3.5] }); show(1 + Math.floor(rand(0, 3))); age = 4.6; r.msg(pick(["The clock strikes yesterday.", "It's thirteen o'clock.", "You've been early for this since 1974."]), 2.4); };
  let spin = rand(0, 6); r.tick((dt, t) => { const s = Math.floor(t); const jerk = smooth((t - s) * 6); Se.rotation.z = ((s + jerk) * Math.PI) / 30; spin += dt * (age > 0 ? 3.4 : 0.1); Mi.rotation.z = spin; H.rotation.z = spin / 12; gears.forEach((m) => { m.rotation.z += dt * m.userData.k * (age > 0 ? 2 : 0.25); }); if (age > 0 && (age -= dt) <= 0) { show(0); r.sfx("vanish", 0, 1.5, 0, { vol: 0.5 }); next = rand(11, 17); } if (age <= 0 && r.here && (next -= dt) < 0) chime(); });
  r.every(0.99, 1.01, () => { if (r.here) r.sfx("tick", 0, 2.2, -4.6, { vol: 0.5, rate: 0.7 }); }); r.use({ x: 0, y: 1.6, z: -4.7, size: 1.4, range: 2.3, label: "WIND THE CLOCK", on: () => { if (age <= 0) chime(); } });
  r.prop("bookshelf", -4.25, -2.6, { ry: 1.57 }); r.prop("bookshelf", 4.25, -2.6, { ry: -1.57 }); r.sign("Time flies. Please duck.", {});
});

// ---------- 7. The Computer That Watches You ----------
const watching_computer = G((r) => {
  r.look({ floor: { tex: "carpet", color: "#3a4250" }, wall: { tex: "plaster", color: "#7d8796", bands: [{ y0: 0, y1: 0.95, color: "#535c6a" }] }, skirt: "#22272f" });
  gloom(r, { ambient: 0.17, key: 0.35 }); r.lamp(0, 2.6, 0, { color: "#b8ccff", power: 0.5, reach: 7 }); r.prop("light_panel", 0, 0, { y: r.H - 0.005, split: true, color: "#8fa4d8", glow: 0.6 });
  const spots = [[-3.1, -3.6, 0], [-1.55, -3.7, 0], [0, -3.75, 0], [1.55, -3.7, 0], [3.1, -3.6, 0], [-3.9, -1.2, 1.57], [3.9, -1.2, -1.57]], seen = [];
  for (const [x, z, ry] of spots) { const s = Math.abs(x) > 3.5 ? [1, 1, 0.9] : [0.95, 1, 0.85]; r.prop("desk", x, z, { ry, s, plain: true, keep: Math.abs(ry) < 1, top: z < -3 && x === 0 }); seen.push(r.prop("monitor", x, z, { y: 0.75, ry, s: 1.15, solid: false, plain: true })); }
  // the player's double is only visible to these cameras
  const twin = r.actor("employee", { look: PLAYER_LOOK, solid: false }); twin.mesh.layers.set(3); twin.mesh.castShadow = false;
  const W = 192, H = 112, cams = [], texs = [], screens = [];
  const live = r.quality.shadow > 0; let on = 0, turn = 0, tm = 0;
  for (let i = 0; i < spots.length; i++) { const rt = r.own(new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType })); const cam = new THREE.PerspectiveCamera(58, W / H, 0.1, 30); cam.layers.enable(3); cams.push(cam); texs.push(rt); const m = panel(rt.texture, 0.53 * 1.15, 0.3 * 1.15, { glow: 1.25 }), s = seen[i]; m.position.set(s.x + Math.sin(s.ry) * 0.042, s.y + 0.338 * 1.15, s.z + Math.cos(s.ry) * 0.042); m.rotation.y = s.ry; m.visible = false; r.add(m); screens.push(m); }
  const angles = [[4, 2.4, 4], [-4, 2.4, 4], [0, 2.6, 4.2], [4, 2.5, -3.4], [-4, 2.5, -3.4], null, null]; // the last two stand right behind the player
  const aim = (i) => { const a = angles[i], c = cams[i], p = r.p, d = r.lookDir, n = Math.hypot(d.x, d.z) || 1; let x, y, z; if (a) [x, y, z] = a; else { const b = i === 5 ? 1.7 : -1.5; x = clamp(p.x - (d.x / n) * b, -4.2, 4.2); z = clamp(p.z - (d.z / n) * b, -4.2, 4.2); y = i === 5 ? 1.9 : 1.6; } const w = r.toWorld(x, y, z), t = r.toWorld(p.x, 1.25, p.z); c.position.set(w.x, w.y, w.z); c.lookAt(t.x, t.y, t.z); };
  r.renders.push((dt) => {
    if (!on || !r.here) return;
    tm += dt; if (tm < (live ? 0.05 : 0.4)) return; tm = 0; turn = (turn + 1) % on;
    const R = r.game.gfx.renderer, sh = R.shadowMap.needsUpdate, old = R.toneMapping; aim(turn); R.shadowMap.needsUpdate = false; R.toneMapping = THREE.NoToneMapping; R.setRenderTarget(texs[turn]); R.clear(); R.render(r.game.gfx.scene, cams[turn]); R.setRenderTarget(null); R.toneMapping = old; R.shadowMap.needsUpdate = sh;
  });
  r.tick((dt) => { twin.x = r.p.x; twin.z = r.p.z; twin.ry = Math.atan2(r.lookDir.x, r.lookDir.z); twin.speed = r.game.player.moving ? 2 : 0; });
  const wake = () => { if (on >= spots.length || !r.awake) return; aim(on); screens[on].visible = true; const s = seen[on]; r.sfx("beep", s.x, 1.1, s.z, { vol: 0.5, rate: 0.8 + on * 0.08 }); r.lamp(s.x + Math.sin(s.ry) * 0.7, 1.2, s.z + Math.cos(s.ry) * 0.7, { color: "#9fc8ff", power: 0.5, reach: 2.6, bake: false }); on++; if (on === spots.length) r.after(1.4, () => r.msg("One of these cameras is right behind you.")); else r.after(rand(0.9, 1.6), wake); };
  let begun = false; r.onEnter(() => { if (!begun) { begun = true; r.after(1.3, wake); } }); r.loop("hum", 0, 1, -3, { vol: 0.5 });
  seen.forEach((s) => r.use({ x: s.x, y: 1.1, z: s.z, size: 0.4, label: "WAVE AT SCREEN", on: () => { twin.pose = "wave"; r.sfx("beep", s.x, 1.1, s.z); r.msg(pick(["You wave. You wave back. One of you was early.", "It zooms in on your tie.", "FILE SAVED AS: employee_confused_041.mov"])); r.after(2.5, () => { twin.pose = "stand"; }); } }));
  r.prop("chair_office", 0, -2.5, { ry: Math.PI, color: "#22262c" }); r.prop("server_rack", -4, 3.6, { ry: 1.57 }); r.prop("server_rack", 4, 3.6, { ry: -1.57 }); r.sign("Smile! You are being appreciated.", { y: 1.75 });
});

// ---------- 8. The Moving Boxes ----------
const moving_boxes = G((r) => {
  r.look({ floor: { tex: "concrete", color: "#a59a8a" }, wall: { tex: "concrete", color: "#b5aa98", bands: [{ y0: 0, y1: 1.3, color: "#6f7f78" }, { y0: 1.34, y1: 1.42, color: "#e2a52c" }] }, skirt: "#3a3a36", ceil: { tex: "concrete", color: "#8f877a" } });
  gloom(r, { ambient: 0.25, color: "#ecdcc0", fog: 0.03 }); r.floorSound = "hard"; for (const [x, z] of [[-3, -3], [3, 3]]) { r.lamp(x, 3, z, { color: "#ffdca0", power: 1, reach: 7 }); r.prop("light_panel", x, z, { y: r.H - 0.005, split: true, color: "#ffdca0" }); } r.flicker(0.006);
  const CELL = 1.5, N = 7, taken = new Map(), pos = (i) => (i - 3) * CELL, ok = (i, j) => i >= 0 && j >= 0 && i < N && j < N && !taken.has(i * 9 + j) && !r.blocksDoor(pos(i), pos(j), 0.35) && Math.hypot(pos(i) - r.p.x, pos(j) - r.p.z) > 1.15;
  const sw = r.swarm("cardboard_box", 19), boxes = []; const free = []; for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) if (!r.blocksDoor(pos(i), pos(j), 0.35)) free.push([i, j]);
  r.rng.shuffle(free).slice(0, 15).forEach(([i, j], k) => { const s = r.rng.range(1.15, 1.75); taken.set(i * 9 + j, k); const b = { k, i, j, x: pos(i), z: pos(j), tx: pos(i), tz: pos(j), s, ry: r.rng.range(-0.12, 0.12), wait: rand(1, 9) }; b.body = r.solid(b.x, b.z, 0.6 * s, 0.6 * s, 0.6 * s, { noStand: true }); b.body.soft = true; boxes.push(b); });
  const top = boxes.slice(0, 4).map((b, i) => ({ b, k: 15 + i, s: b.s * 0.75, ry: rand(-0.4, 0.4) }));
  // the enormous one
  const big = r.rig("cardboard_box", 3.6, -3.4, { s: 3.2, solid: false }), bb = r.solid(3.6, -3.4, 1.9, 1.9, 2, { noStand: true }); bb.soft = true; let bx = 3.6, bz = -3.4, bv = 0, look = 0; const peep = eyes(r, 0.055); peep.visible = false;
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) taken.set(0 * i + 9999 + i * 3 + j, 1);
  r.tick((dt, t) => {
    for (const b of boxes) {
      const moving = Math.abs(b.tx - b.x) + Math.abs(b.tz - b.z) > 0.01;
      if (moving) { const st = dt * 1.5, hit = Math.hypot(b.tx - r.p.x, b.tz - r.p.z) < 0.95; if (!hit) { b.x += clamp(b.tx - b.x, -st, st); b.z += clamp(b.tz - b.z, -st, st); } }
      else if (r.here && (b.wait -= dt) < 0) { b.wait = rand(2, 8); const [di, dj] = pick([[1, 0], [-1, 0], [0, 1], [0, -1]]), i = b.i + di, j = b.j + dj; if (ok(i, j) && Math.hypot(pos(i) - bx, pos(j) - bz) > 1.9) { taken.delete(b.i * 9 + b.j); taken.set(i * 9 + j, b.k); b.i = i; b.j = j; b.tx = pos(i); b.tz = pos(j); r.sfx("scrape", b.x, 0.3, b.z, { vol: 0.55, rate: rand(0.85, 1.2) }); r.burst("dust", b.x, 0.1, b.z, 5, { spread: 0.4 }); } }
      b.body.x = b.x; b.body.z = b.z; sw.set(b.k, b.x, 0, b.z, 0, b.ry, 0, b.s);
    }
    for (const q of top) sw.set(q.k, q.b.x, 0.6 * q.b.s, q.b.z, 0, q.ry, 0, q.s);
    // it follows, and stops when stared at from close by
    const dx = r.p.x - bx, dz = r.p.z - bz, d = Math.hypot(dx, dz) || 1, stare = d < 3.4 && r.sees(bx, 1, bz, 0.8); bv = damp(bv, r.here && d > 2.3 && !stare ? 0.75 : 0, 3, dt);
    if (bv > 0.05) { const q = { x: bx + (dx / d) * bv * dt, z: bz + (dz / d) * bv * dt }; bb.off = true; const list = r.colliders; r.resolveList(list, q, 0.98, 0, 1.9); bb.off = false; if (!r.blocksDoor(q.x, q.z, 0.4)) { bx = q.x; bz = q.z; } if (Math.random() < dt * 1.4) { r.sfx("scrape", bx, 0.3, bz, { rate: 0.55 }); r.game.player.shake = Math.max(r.game.player.shake, 0.2); } }
    bb.x = bx; bb.z = bz; big.obj.position.set(bx, Math.abs(Math.sin(t * 5)) * 0.03 * bv, bz); big.obj.rotation.y = look = dampAngle(look, 0, 2, dt); big.obj.rotation.z = Math.sin(t * 5) * 0.015 * bv;
    peep.visible = stare && Math.sin(t * 2.2) > -0.6; if (peep.visible) { const nx = Math.abs(dx) > Math.abs(dz) ? Math.sign(dx) : 0, nz = nx ? 0 : Math.sign(dz); peep.position.set(bx + nx * 0.99, 1.25, bz + nz * 0.99); peep.rotation.y = Math.atan2(nx, nz); }
  });
  const bu = { x: 0, y: 1, z: 0, size: 1.1, range: 2, label: "KNOCK ON BOX", on: () => { r.sfx("thud", bx, 1, bz); r.after(0.6, () => { r.sfx("thud", bx, 1, bz, { rate: 0.6 }); r.msg(pick(["It knocks back.", "A muffled voice: \"Occupied.\"", "The label says: THIS WAY UP. An arrow points at you."])); }); } }; Object.defineProperties(bu, { x: { get: () => bx, enumerable: true }, z: { get: () => bz, enumerable: true } }); const u = r.use(bu); Object.defineProperties(u, { x: { get: () => bx }, z: { get: () => bz } });
  r.sign("Boxes will be moved. Do not ask by whom.", { w: 0.9, style: "caution" }); r.prop("shelf_metal", -5.7, 5, { ry: 1.57 }); r.prop("shelf_metal", 5.7, 5, { ry: -1.57 });
});

// ---------- 9. The Spider Department ----------
const spider_department = G((r) => {
  r.look({ floor: { tex: "carpet", color: "#4b5a52" }, wall: { tex: "plaster", color: "#b8b6a6", bands: [{ y0: 0, y1: 1, color: "#5f6f64" }] }, skirt: "#26302a" });
  gloom(r, { ambient: 0.27, color: "#dfe8d8" }); r.panels(3, 2, { power: 0.6, color: "#eef4e0", dead: (i, j) => (i + j) % 3 === 0 });
  const ds = [[-3.9, -2.9, 0.1], [0, -3.3, 0], [3.9, -2.9, -0.1], [-3.9, 3, Math.PI], [3.9, 3, Math.PI]].map(([x, z, ry]) => desk(r, x, z, ry)); ds.forEach((d) => d.chair && r.removeProp(d.chair));
  // webs in the corners
  const web = r.own(canvasTexture(256, 256, (g) => { g.strokeStyle = "rgba(255,255,255,.75)"; g.lineWidth = 2; for (let i = 0; i <= 6; i++) { const a = (i / 6) * Math.PI / 2; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a) * 256, Math.sin(a) * 256); g.stroke(); } for (let k = 1; k < 8; k++) { g.beginPath(); for (let i = 0; i <= 6; i++) { const a = (i / 6) * Math.PI / 2, R = k * 34 * (i % 2 ? 0.93 : 1); g[i ? "lineTo" : "moveTo"](Math.cos(a) * R, Math.sin(a) * R); } g.stroke(); } })), wm = r.own(new THREE.MeshBasicMaterial({ map: web, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false }));
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const m = r.mesh(new THREE.PlaneGeometry(1.9, 1.9), sx * (r.hw - 0.68), r.H - 0.75, sz * (r.hd - 0.68), wm, false); m.rotation.set(0, Math.atan2(-sx, -sz), 0); m.rotation.z = -Math.PI / 4; m.receiveShadow = false; }
  const names = ["Kevin, web development", "Charlotte, networking", "Boris, threads", "Anansi, storytelling"], furs = ["#6a4f8a", "#8a5a3a", "#4a6a8a", "#8a4a5a"];
  const list = names.map((n, i) => { const s = r.actor("spider", { colors: { Fur: furs[i] }, scale: [0.85, 1.1, 0.7, 0.95][i], x: [-3.2, 1.4, 3.4, -1.5][i], z: [0.2, 0.6, 0.1, -0.9][i], y: r.H - 1, solid: false }); s.title = n; s.voice = "tiny"; s.state = "up"; s.wait = 0.8 + i * 1.1; s.lookAt = "player"; s.line = r.mesh(cylGeo(0.008, 0.008, 1, "#ffffff", "paper", 5), 0, 0, 0, undefined, false); s.curl = 0.5; s.lo = i === 0 || i === 2; return s; });
  const hello = ["Hi! Sorry! Was I in your hair?", "Eight legs, zero sick days!", "I'm not scary, I'm in IT.", "You have something on your... never mind, it's me.", "Please don't scream. It's an open-plan office."];
  let talkers = 0;
  r.tick((dt, t) => {
    for (const s of list) {
      if (s.state === "up") { s.y = r.H - 0.75; s.line.visible = false; if (r.here && (s.wait -= dt) < 0) { s.state = "drop"; s.vy = 0; r.sfx("whoosh", s.x, 2, s.z, { vol: 0.5 }); } }
      else if (s.state === "drop") { s.vy += dt * 5; s.y -= s.vy * dt; if (s.y < 0.9) { s.vy *= -0.5; s.y = 0.9; s.state = "hang"; s.wait = 1.4; r.sfx("boing", s.x, 1, s.z, { vol: 0.35 }); if (talkers++ < 4) r.say(s, hello[(talkers - 1) % 5], { pitch: 1.4 }); } }
      else if (s.state === "hang") { s.y = 0.9 + Math.sin(t * 5) * 0.12 * s.wait; if ((s.wait -= dt) < 0) { s.state = "walk"; s.curl = 0; s.trip = rand(8, 18); } }
      else if (s.state === "walk") { s.y = damp(s.y, s.perch ? 0.75 : 0, 7, dt); if (s.perch) { s.speed = 0.5; s.x = s.perch.x + Math.sin(t * 0.7) * 0.35; s.z = s.perch.z; s.ry += dt * 0.5; if ((s.trip -= dt) < 0) { s.perch = null; s.trip = rand(8, 16); s.goal = null; } } else { s.wander(1.25, dt, 2); if (s.range < 1.1) { s.rest = 0.5; s.goal = null; } if ((s.trip -= dt) < 0) { const d = pick(ds); if (!list.some((q) => q.perch === d) && Math.hypot(d.x - s.x, d.z - s.z) < 3) { s.perch = d; s.trip = rand(6, 12); r.sfx("scuttle", s.x, 0.7, s.z); } else s.trip = 2; } if (s.speed > 0.3 && Math.random() < dt * 1.6) r.sfx("scuttle", s.x, 0.2, s.z, { vol: 0.35 }); } }
      const th = s.state === "drop" || s.state === "hang"; s.line.visible = th; if (th) { const top = r.H, b = s.y + 0.5; s.line.position.set(s.x, (top + b) / 2, s.z); s.line.scale.y = top - b; }
    }
  });
  list.forEach((s) => r.use({ actor: s, size: 0.6, range: 2, label: "PET SPIDER", on: () => { r.burst("heart", s.x, s.y + 0.9, s.z, 8); r.sfx("squeak", s.x, 1, s.z, { rate: 0.7 }); r.say(s, pick(["Oh! Nobody ever does that!", "That's the spot! And that one! I have forty spots!", "You're my favorite fly. I mean guy.", "I'll knit you something. It'll be a web."]), { pitch: 1.4 }); s.rest = 2; } }));
  r.sign("Please wipe your feet. All eight.", { w: 0.8 }); r.poster("Network", "Often. Stickily."); wallArt(r, 1, 0); dress(r, 2);
});

// ---------- 10. The Refrigerator Room: a cold office inside the fridge ----------
const refrigerator_room = G((r) => {
  r.plan = [[-4, -4, 4, 4], [-0.5, -5.2, 0.5, -4], [-4.6, -14, 4.6, -5.2]];
  r.look({ floor: { tex: "tiles", color: "#dfe9ee" }, wall: { tex: "tiles", color: "#e7eef0", bands: [{ y0: 0, y1: 0.12, color: "#4a6a7a" }] }, skirt: null });
  gloom(r, { ambient: 0.36, color: "#eef4f8", env: 0.4, key: 0.6, fog: 0.018 }); r.floorSound = "hard"; r.panels(2, 2, { power: 0.75, color: "#fdf7ea" });
  // the fridge is the doorway
  r.mesh(mergeGeo([at(boxGeo(0.2, 2.15, 0.75, "#f4f6f7", "gloss"), -0.6, 1.08, 0), at(boxGeo(0.2, 2.15, 0.75, "#f4f6f7", "gloss"), 0.6, 1.08, 0), at(boxGeo(1.4, 0.2, 0.75, "#f4f6f7", "gloss"), 0, 2.2, 0), at(boxGeo(1.0, 0.7, 0.12, "#dfe9ee", "gloss"), 0, 2.5, -0.5)]), 0, 0, -3.66); for (const x of [-0.6, 0.6]) r.solid(x, -3.66, 0.2, 0.75, 2.2, { noStand: true });
  const door = new THREE.Group(); door.position.set(-0.68, 0, -3.27); r.add(door); door.add(new THREE.Mesh(mergeGeo([at(boxGeo(1.36, 1.5, 0.12, "#f4f6f7", "gloss"), 0.68, 0.8, 0.06), at(boxGeo(1.36, 0.6, 0.12, "#f4f6f7", "gloss"), 0.68, 1.9, 0.06), at(boxGeo(0.04, 0.9, 0.05, "#aab4ba", "metal"), 1.2, 0.9, 0.15), at(boxGeo(0.04, 0.3, 0.05, "#aab4ba", "metal"), 1.2, 1.85, 0.15)]), materials.solid)); const note = panel(r.own(signTexture("Kevin's. Do NOT open. It's bigger than it looks.", "paper")), 0.42, 0.26); note.position.set(0.55, 1.35, 0.125); door.add(note); door.traverse((m) => { if (m.isMesh) m.castShadow = true; });
  const body = r.solid(0, -3.2, 1.36, 0.14, 2.2, { noStand: true }); body.soft = true; let open = r.state.open ? 1 : 0, goal = open; body.off = !!goal;
  r.use({ x: 0, y: 1.2, z: -3.2, size: 0.8, range: 2.2, label: () => (goal ? "CLOSE FRIDGE" : "OPEN FRIDGE"), when: () => r.p.z > -3.4, on: () => { goal = goal ? 0 : 1; r.state.open = goal; r.sfx(goal ? "creak" : "doorshut", 0, 1.2, -3.2); if (goal) { r.burst("smoke", 0, 0.6, -3, 30, { dir: { x: 0, y: 0, z: 1.5 }, spread: [0.4, 0.6, 0.1] }); r.sfx("whoosh", 0, 1, -4); if (!r.state.seen) { r.state.seen = 1; r.after(0.8, () => r.msg("The light stays on. So does the weather.")); } } } });
  r.tick((dt) => { open = damp(open, goal, 4, dt); door.rotation.y = -open * 1.95; body.off = goal === 1 && open > 0.5 || (goal === 0 && r.p.z < -2.9 && r.p.z > -5); });
  // the frozen office
  const snow = new THREE.PlaneGeometry(9.2, 8.9, 30, 28); snow.rotateX(-Math.PI / 2); { const p = snow.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), e = Math.max(Math.abs(x) / 4.6, Math.abs(z - 0) / 4.4); p.setY(i, 0.03 + Math.max(0, e - 0.72) * 2.2 + Math.sin(x * 2.1 + z) * 0.025 + Math.sin(z * 3) * 0.02); } snow.computeVertexNormals(); } r.mesh(dressGeometry(snow, "#f4faff", "cloth"), 0, 0, -9.6);
  const sky = r.own(canvasTexture(1024, 256, (g, w, h) => { const s = g.createLinearGradient(0, 0, 0, h); s.addColorStop(0, "#081a3a"); s.addColorStop(0.6, "#1e5a86"); s.addColorStop(1, "#a5dcf0"); g.fillStyle = s; g.fillRect(0, 0, w, h); for (let k = 0; k < 3; k++) { g.beginPath(); for (let x = 0; x <= w; x += 16) g.lineTo(x, 60 + k * 22 + Math.sin(x / 70 + k * 2) * 24); for (let x = w; x >= 0; x -= 16) g.lineTo(x, 120 + k * 22 + Math.sin(x / 70 + k * 2) * 24); g.fillStyle = `rgba(${[90, 120, 180][k]},255,${[190, 160, 230][k]},.2)`; g.fill(); } g.fillStyle = "#fff"; for (let i = 0; i < 90; i++) g.fillRect(Math.random() * w, Math.random() * h * 0.5, 2, 2); g.fillStyle = "#e4f4fb"; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 64) g.lineTo(x, 190 - ((x * 7) % 90) * 0.7); g.lineTo(w, h); g.fill(); }));
  const wallp = (x, z, ry, w) => { const m = panel(sky, w, 2.8, { glow: 0.8 }); m.position.set(x, 1.4, z); m.rotation.y = ry; r.add(m); }; wallp(0, -13.96, 0, 9.2); wallp(-4.56, -9.6, 1.5708, 8.8); wallp(4.56, -9.6, -1.5708, 8.8); const roof = r.mesh(new THREE.PlaneGeometry(9.2, 8.8), 0, 2.79, -9.6, glow("#0a2148", 1), false); roof.rotation.x = Math.PI / 2; for (const x of [-2.55, 2.55]) wallp(x, -5.23, Math.PI, 4.1);
  for (const [x, z, p] of [[-2, -7.6, 1], [2, -7.6, 1], [0, -11, 1.2]]) r.lamp(x, 2.4, z, { color: "#a8dcff", power: p, reach: 6 }); r.lamp(0, 2.2, -4.6, { color: "#dff2ff", power: 0.8, reach: 2.5 });
  const D = (x, z, ry) => { const d = desk(r, x, z, ry, { plain: true, seat: "#9fd0e8" }); return d; }; D(-2.3, -9.4, 0.2); const d2 = D(2.4, -9.6, -0.2); const w1 = sitter(r, d2, 6); w1.title = "Frozen assets"; chatty(r, w1, ["It's c-c-casual Friday. I regret it.", "Who keeps opening the door? You're letting the warm in!", "I only came in for milk. That was in March."]);
  const peng = r.actor("penguin", { x: -1, z: -11.6, colors: { Tie: "#c22a36" } }); r.tick((dt) => { peng.step(peng.tx ??= -1, peng.tz ??= -11.6, 0.8, dt) && (peng.hold = (peng.hold || 1) - dt) < 0 && ((peng.tx = rand(-3, 3)), (peng.tz = rand(-12.6, -8)), (peng.hold = rand(1, 3))); }); r.every(4, 8, () => { if (r.here && r.p.z < -4) r.sfx("noot", peng.x, 0.8, peng.z, { vol: 0.5 }); });
  r.prop("snowman", -3.5, -12.4, { ry: 0.5, s: 1.2 }); r.prop("snowman", 3.4, -6.4, { ry: -2, s: 0.9 }); for (const [x, z, s] of [[-3.9, -6.2, 1.2], [3.9, -12.9, 1.6], [0.9, -13.3, 1.1], [-4, -9.2, 0.9], [4, -8.6, 1]]) r.prop("ice_crystal", x, z, { s, ry: x }); r.prop("water_cooler", 3.2, -13.2, {}); r.prop("cardboard_box", -2.4, -13, { ry: 0.3 });
  r.every(0.12, 0.3, () => { if (r.p.z < -2 || open > 0.3) r.burst("flake", rand(-4, 4), 2.6, rand(-13.5, -5.6), 2); }); r.tick((dt) => { const cold = r.p.z < -4.4; r.mood.fog = cold ? 0.05 : 0.018; r.mood.fogColor = cold ? "#7fb6d6" : "#141a2a"; r.floorSound = cold ? "carpet" : "hard"; if (cold && r.here && Math.random() < dt * 0.6) r.burst("smoke", r.p.x + r.lookDir.x * 0.5, 1.5, r.p.z + r.lookDir.z * 0.5, 2, { size: [0.05, 0.12], alpha: 0.35 }); });
  // the kitchen outside
  r.prop("kitchen_counter", -2.3, -3.62); r.prop("kitchen_counter", 2.3, -3.62); r.prop("round_table", -1.9, 1.5); r.prop("chair_plain", -1.9, 2.4, { ry: Math.PI, color: "#c97a3a" }); r.prop("chair_plain", -2.8, 1.4, { ry: 1.5, color: "#c97a3a" }); r.sign("Label your food. Label your climate.", {}); dress(r, 2, ["trash_bin", "plant", "vending_machine"]);
});

// ---------- 11. The Floating Furniture Room ----------
const floating_furniture = G((r) => {
  r.look({ floor: { tex: "wood", color: "#6f6478" }, wall: { tex: "plaster", color: "#9a8fb8", bands: [{ y0: 0, y1: 1, color: "#574c78" }], rails: [[1, 0.06, 0.03, "#2f2744", "wood"]] }, skirt: "#221b34" });
  gloom(r, { ambient: 0.3, color: "#dcccff", keyColor: "#d0c0ff", fog: 0.025, fogColor: "#1c1430" }); r.lamp(0, 0.4, 0, { color: "#a07cff", power: 1.2, reach: 8 }); r.lamp(-3, 3.6, -3, { color: "#cdb8ff", power: 0.8, reach: 7 }); r.lamp(3, 3.6, 3, { color: "#b8d0ff", power: 0.8, reach: 7 }); r.pace = 0.85;
  const names = ["desk", "chair_office", "filing_cabinet", "couch", "monitor", "lamp", "bookshelf", "chair_office", "water_cooler", "plant", "cardboard_box", "printer", "desk", "armchair", "trash_bin", "crt_retro", "round_table", "chair_plain", "phone_desk", "mug"];
  const list = names.map((n, i) => { const a = i * 2.39996, R = 1.4 + ((i * 0.61803) % 1) * 3.4, x = Math.cos(a) * R, z = Math.sin(a) * R, p = r.prop(n, x, z, { y: 0, solid: false, plain: true, top: false, keep: true }); const h = p.box.max.y; return { p, x, z, y: 0.5 + ((i * 0.7548) % 1) * 2.3, h, ph: i * 1.7, rx: rand(-0.5, 0.5), rz: rand(-0.5, 0.5), sp: rand(-0.25, 0.25), lunge: 0, cool: rand(3, 14) }; });
  let hush = 0; r.tick((dt, t) => {
    hush -= dt;
    for (const f of list) {
      if (!f.p.move) continue; let x = f.x + Math.sin(t * 0.2 + f.ph) * 0.5, z = f.z + Math.cos(t * 0.17 + f.ph) * 0.5, y = f.y + Math.sin(t * 0.6 + f.ph) * 0.2; f.cool -= dt;
      if (f.cool < 0 && hush < 0 && f.lunge <= 0 && r.here && r.range(x, z) < 5 && r.range(x, z) > 1.5) { f.lunge = 1; hush = rand(2, 4.5); f.cool = rand(8, 18); f.tx = r.p.x; f.tz = r.p.z; r.sfx("whoosh", x, y, z, { rate: 0.7 }); }
      if (f.lunge > 0) { f.lunge -= dt / 2.6; const u = 1 - f.lunge, k = u < 0.22 ? smooth(u / 0.22) : u < 0.45 ? 1 : 1 - smooth((u - 0.45) / 0.55); const dx = f.tx - x, dz = f.tz - z, d = Math.hypot(dx, dz) || 1, go = Math.max(0, d - 0.95) * k; x += (dx / d) * go; z += (dz / d) * go; y += (1.25 - f.h / 2 - y) * k + (u > 0.22 && u < 0.45 ? Math.sin(t * 60) * 0.015 : 0); if (u > 0.2 && !f.said) { f.said = 1; r.game.player.shake = 0.3; r.sfx("thud", x, y, z, { vol: 0.4 }); } if (f.lunge <= 0) f.said = 0; }
      f.p.move({ x: x - f.p.x, y: Math.max(0.05, y), z: z - f.p.z, rx: Math.sin(t * 0.3 + f.ph) * f.rx, rz: Math.cos(t * 0.27 + f.ph) * f.rz, ry: t * f.sp + f.ph });
    }
    if (Math.random() < dt * 5) r.burst("magic", rand(-5, 5), rand(0, 1), rand(-5, 5), 1, { colors: ["#b48bff", "#8fd0ff"], life: [2, 4] });
  });
  r.use({ x: 0, y: 1.2, z: 0, size: 0.8, range: 2, label: "SAY \"DOWN\"", on: () => { r.msg(pick(["The furniture pretends not to hear.", "The couch turns over in its sleep.", "Something drops. It was the mood."])); hush = -1; list.forEach((f) => { f.cool = Math.min(f.cool, rand(0.2, 4)); }); } });
  r.sign("Please return your chair to an upright position.", { y: 1.6 }); r.sign("Floor maintenance has been cancelled. So has the floor.", {}); r.poster("Rise", "Above it. Like the couch.");
});

// ---------- 12. The Watching Portraits ----------
const SITTERS = [["Founder", "#f1c19c", "#8d8d90", 0], ["Founder's Mother", "#dca278", "#4b2e1a", 1], ["Employee of 1911", "#8a5636", "#171516", 2], ["The Other Founder", "#f6d3b8", "#9c4420", 3], ["Head of Doors", "#b87a50", "#2a1b12", 1], ["A Very Good Dog", "#b98a52", "#8a5a30", 4], ["Treasurer (At Large)", "#f1c19c", "#171516", 2], ["Lady Ledger", "#5f3a25", "#171516", 1], ["Unknown. Still Here.", "#cfd8d0", "#5a6a60", 0], ["Vice Vice President", "#dca278", "#c18f48", 3]];
function portraitPicture(g, [, skin, hair, kind]) {
  const s = g.createRadialGradient(128, 130, 20, 128, 160, 220); s.addColorStop(0, "#7a6a48"); s.addColorStop(1, "#2a2118"); g.fillStyle = s; g.fillRect(0, 0, 256, 320);
  g.fillStyle = kind === 4 ? "#3a4a6b" : ["#22262e", "#5a2a3a", "#2f3f34", "#3a3350"][kind]; g.beginPath(); g.ellipse(128, 330, 108, 100, 0, 0, 7); g.fill(); g.fillStyle = "#efe6d2"; g.beginPath(); g.moveTo(98, 238); g.lineTo(158, 238); g.lineTo(128, 300); g.fill(); g.fillStyle = "#9c2430"; g.beginPath(); g.moveTo(120, 250); g.lineTo(136, 250); g.lineTo(140, 312); g.lineTo(116, 312); g.fill();
  if (kind === 1) { g.fillStyle = hair; g.beginPath(); g.ellipse(128, 140, 82, 96, 0, 0, 7); g.fill(); }
  g.fillStyle = skin; g.fillRect(106, 200, 44, 44); g.beginPath(); g.ellipse(128, 148, 62, 76, 0, 0, 7); g.fill(); g.fillStyle = "rgba(60,30,20,.18)"; g.beginPath(); g.ellipse(160, 156, 30, 66, 0, 0, 7); g.fill();
  g.fillStyle = hair; g.beginPath(); if (kind === 4) { g.ellipse(62, 130, 22, 56, 0.3, 0, 7); g.ellipse(194, 130, 22, 56, -0.3, 0, 7); g.fill(); g.fillStyle = "#f0dcc0"; g.beginPath(); g.ellipse(128, 186, 40, 32, 0, 0, 7); g.fill(); g.fillStyle = "#1a1210"; g.beginPath(); g.ellipse(128, 168, 15, 11, 0, 0, 7); g.fill(); } else if (kind === 0) { g.ellipse(70, 130, 13, 34, 0, 0, 7); g.ellipse(186, 130, 13, 34, 0, 0, 7); g.fill(); } else { g.ellipse(128, 92, 66, 34, 0, 0, 7); g.fill(); } if (kind === 2 || kind === 0) { g.beginPath(); g.ellipse(106, 190, 26, 10, -0.25, 0, 7); g.ellipse(150, 190, 26, 10, 0.25, 0, 7); g.fill(); }
  g.strokeStyle = "rgba(70,30,25,.75)"; g.lineWidth = 4; g.beginPath(); if (kind !== 4) { g.moveTo(108, 206); g.quadraticCurveTo(128, 200 + kind * 3, 148, 206); } g.stroke(); g.lineWidth = 7; g.strokeStyle = hair; g.beginPath(); g.moveTo(82, 112); g.lineTo(114, 108); g.moveTo(142, 108); g.lineTo(174, 112); g.stroke();
  g.fillStyle = "#fbf7ee"; for (const x of [100, 156]) { g.beginPath(); g.ellipse(x, 134, 18, 13, 0, 0, 7); g.fill(); } g.strokeStyle = "rgba(60,30,20,.6)"; g.lineWidth = 3; for (const x of [100, 156]) { g.beginPath(); g.ellipse(x, 134, 18, 13, 0, 0, 7); g.stroke(); }
  for (let i = 0; i < 500; i++) { g.fillStyle = `rgba(${Math.random() < 0.5 ? "255,240,200" : "40,25,15"},.05)`; g.fillRect(Math.random() * 256, Math.random() * 320, 14, 2); }
}
const watching_portraits = G((r) => {
  r.look({ floor: { tex: "carpet", color: "#6b2530" }, wall: { tex: "plaster", color: "#35503f", bands: [{ y0: 0, y1: 1.05, color: "#5a3a24" }], rails: [[1.05, 0.08, 0.04, "#3a2414", "wood"], [2.95, 0.08, 0.04, "#8a6a30", "metal"]] }, skirt: "#2a1a10", ceil: { tex: "plaster", color: "#8f8a72" } });
  gloom(r, { ambient: 0.28, color: "#ffe6bf", keyColor: "#ffe0b0", fog: 0.03, fogColor: "#15120c" });
  const list = []; let i = 0; for (const wall of ["W", "E"]) for (let k = 0; k < 5; k++) {
    const u = -5 + k * 2.5, who = SITTERS[i++], p = r.wallPoint(wall, u, 0.045); if (r.nearDoor(wall, u, 0.6)) continue;
    r.prop("portrait", p.x, p.z, { y: 1.95, ry: p.ry, solid: false }); r.claims.push({ wall, u, w: 1.2 });
    const g = new THREE.Group(); g.position.set(p.x, 1.95, p.z); g.rotation.y = p.ry; r.add(g); const pic = panel(r.own(canvasTexture(256, 320, (c) => portraitPicture(c, who))), 0.8, 1.0, { rough: 0.55 }); pic.position.z = 0.012; g.add(pic);
    const pup = [100, 156].map((x) => { const m = new THREE.Mesh(new THREE.CircleGeometry(0.02, 18), r.pupil ||= r.own(new THREE.MeshBasicMaterial({ color: "#100b09" }))); m.position.set((x / 256 - 0.5) * 0.8, (0.5 - 134 / 320) * 1, 0.016); g.add(m); return { m, x: m.position.x, y: m.position.y }; });
    const lid = [0, 1].map((e) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.125, 0.09), r.own(new THREE.MeshStandardMaterial({ color: who[1], roughness: 0.7 }))); m.position.set(pup[e].x, pup[e].y + 0.004, 0.02); m.visible = false; g.add(m); return m; });
    const tag = panel(r.own(signTexture(who[0], "brass", 384, 96)), 0.46, 0.115); tag.position.set(0, -0.68, 0.0); g.add(tag); r.lamp(p.x + Math.sin(p.ry) * 0.6, 2.9, p.z + Math.cos(p.ry) * 0.6, { color: "#ffd9a0", power: 0.55, reach: 3, live: k % 2 === 0 }); list.push({ p, pup, lid, who, wink: 0, blink: rand(1, 8) });
    r.use({ x: p.x, y: 1.8, z: p.z, size: 0.6, label: "LOOK CLOSER", on: () => { const q = list.find((o) => o.p === p); q.wink = 0.7; r.sfx("squeak", p.x, 1.8, p.z, { vol: 0.3, rate: 1.7 }); r.msg(`${who[0]}: ${pick(["\"Stop staring. I was here first.\"", "The paint is still wet. It's been wet since 1911.", "The eyes are a bit too good.", "It mouths the word \"help\". Or \"kelp\"."])}`); } });
  }
  const star = list[3] || list[0];
  r.tick((dt) => { for (const q of list) { const s = Math.sin(q.p.ry), c = Math.cos(q.p.ry), dx = r.p.x - q.p.x, dz = r.p.z - q.p.z, lx = dx * c - dz * s, lz = Math.max(0.25, dx * s + dz * c), ox = clamp(lx / lz, -1.6, 1.6) / 1.6 * 0.03, oy = clamp((1.6 - 2.02) / lz, -1, 1) * 0.02; for (const e of q.pup) { e.m.position.x = damp(e.m.position.x, e.x + ox, 9, dt); e.m.position.y = damp(e.m.position.y, e.y + oy, 9, dt); } q.blink -= dt; q.wink -= dt; if (q.blink < -0.14) q.blink = rand(3, 9); q.lid[0].visible = q.blink < 0 || q.wink > 0; q.lid[1].visible = q.blink < 0; } if (r.here && star && r.range(star.p.x, star.p.z) < 2 && !star.done) { star.done = 1; r.after(0.9, () => { star.wink = 0.6; r.sfx("ding", star.p.x, 1.9, star.p.z, { vol: 0.3, rate: 2 }); }); r.after(9, () => { star.done = 0; }); } });
  r.every(8, 14, () => { if (r.here) r.sfx("whisper", pick([-2.6, 2.6]), 1.9, rand(-5, 5), { vol: 0.5 }); }); r.prop("armchair", 0, -2.4, { ry: 0.4, color: "#5a2a30" }); r.prop("armchair", 0, 2.4, { ry: 3.4, color: "#5a2a30" }); r.prop("plant", 2.5, 6.4); r.prop("plant", -2.5, -6.4);
});

// ---------- 13. The Mirror Room ----------
const mirror_room = G((r) => {
  r.look({ floor: { tex: "wood", color: "#8a705a" }, wall: { tex: "plaster", color: "#b7bccb", bands: [{ y0: 0, y1: 1, color: "#5d6480" }], rails: [[1, 0.06, 0.03, "#343a52", "wood"]] }, skirt: "#23283a" });
  gloom(r, { ambient: 0.32, color: "#e2e8ff", fog: 0.018 }); r.floorSound = "hard"; r.panels(1, 2, { power: 0.95, color: "#eef2ff", d: 14 }); const tw = (n, x, z, o = {}) => { r.prop(n, x, z, { plain: true, ...o }); r.prop(n, x, -z, { plain: true, top: false, ...o, ry: Math.PI - (o.ry || 0) }); };
  // everything on this side also stands on the other side
  tw("desk", -2.6, 5.9, { ry: Math.PI }); tw("monitor", -2.6, 5.9, { y: 0.75, ry: Math.PI, solid: false }); tw("plant", 3.9, 6.3); tw("couch", 2.7, 6.3, { ry: Math.PI, color: "#4a5a8a" }); tw("filing_cabinet", -4.1, 1.9, { ry: 1.57 }); tw("filing_cabinet", -4.1, 1.4, { ry: 1.57 }); tw("water_cooler", 4.2, 1.6, { ry: -1.57 }); tw("chair_plain", 1.6, 2.6, { ry: 2.6, color: "#8a3f3a" });
  for (const d of r.doors) { const m = instantiate("door", { colors: { Door: "#7c5a44", DoorFrame: "#4a4f58" } }); m.position.set(d.x, 0, -d.z + (d.wall === "S" ? 0.02 : 0)); m.rotation.y = d.wall === "S" ? 0 : d.yaw; r.add(m); }
  // the glass, or what passes for it
  const frameMesh = []; for (const x of [-2.25, 0, 2.25]) frameMesh.push(at(boxGeo(0.07, r.H, 0.09, "#c9a24a", "metal"), x, r.H / 2, 0)); for (const x of [-4.46, 4.46]) frameMesh.push(at(boxGeo(0.12, r.H, 0.12, "#c9a24a", "metal"), x, r.H / 2, 0)); frameMesh.push(at(boxGeo(9, 0.12, 0.12, "#c9a24a", "metal"), 0, 0.06, 0), at(boxGeo(9, 0.12, 0.12, "#c9a24a", "metal"), 0, r.H - 0.06, 0)); r.mesh(mergeGeo(frameMesh), 0, 0, 0); r.solid(0, 0, 9, 0.16, 3, { noStand: true });
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(9, r.H), r.own(new THREE.MeshStandardMaterial({ color: "#dfeaff", transparent: true, opacity: 0.12, roughness: 0.02, metalness: 0.4, depthWrite: false }))); glass.position.set(0, r.H / 2, 0.02); r.add(glass);
  const me = r.actor("employee", { look: PLAYER_LOOK, solid: false }); let mode = "copy", tm = 5, n = 0, hx = 0, hz = -3;
  r.tick((dt, t) => {
    tm -= dt; const p = r.p, yaw = Math.atan2(r.lookDir.x, r.lookDir.z), mir = Math.PI - yaw;
    if (tm < 0) { if (mode === "copy" && r.here && p.z < 5) { mode = ["wave", "stare", "dance", "point", "late"][n++ % 5]; tm = { wave: 3.2, stare: 3.5, dance: 5, point: 3, late: 6 }[mode]; if (mode !== "late") r.sfx("ghost", me.x, 1.4, me.z, { vol: 0.35 }); if (mode === "wave" && n < 3) r.after(1, () => r.msg("You aren't waving.")); if (mode === "point") r.after(0.5, () => r.sfx("creak", p.x, 1, p.z + 2)); } else { mode = "copy"; tm = rand(4, 8); } }
    const copy = mode === "copy" || mode === "late"; if (copy) { const rate = mode === "late" ? 1.6 : 30; hx = damp(hx, p.x, rate, dt); hz = damp(hz, -Math.max(0.5, p.z), rate, dt); me.ry = dampAngle(me.ry, mir, rate, dt); me.speed = r.game.player.moving ? 2 : 0; me.pose = "stand"; me.lookAt = null; me.neck = 0.1; }
    else { me.speed = 0; me.face(p.x, p.z, dt, 5); me.neck = 1.2; me.lookAt = "player"; me.pose = mode === "stare" ? "stand" : mode; if (mode === "stare") { hz = damp(hz, -0.5, 2, dt); hx = damp(hx, p.x, 2, dt); } } me.x = clamp(hx, -4.2, 4.2); me.z = clamp(hz, -6.6, -0.42);
  });
  r.use({ x: 0, y: 1.5, z: 0, size: 4.3, range: 1.6, label: "KNOCK ON MIRROR", on: () => { r.sfx("thud", r.p.x, 1.5, 0, { rate: 1.8, vol: 0.5 }); mode = pick(["wave", "stare", "dance", "point"]); tm = 3.4; r.after(0.7, () => r.sfx("thud", r.p.x, 1.5, 0, { rate: 1.3, vol: 0.6 })); r.msg(pick(["Your reflection knocks back. Harder.", "It mouths: \"You first.\"", "It has straighter teeth than you."])); } });
  r.sign("Objects in mirror have more important things to do.", { wall: "S", u: 2.4, y: 1.95, w: 0.7 });
});

export default { endless_hallway, ghost_secretary, mannequin_office, impossible_elevator, shadow_room, clock_room, watching_computer, moving_boxes, spider_department, refrigerator_room, floating_furniture, watching_portraits, mirror_room };
