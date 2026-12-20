/* The starting room, corridors, stairs, elevators and the floor that doesn't exist. */
import { dress, theme, wallArt, windows, frame } from "./common.js";
import { canvasTexture, panel, signTexture, fitText } from "../core/signs.js";
import { boxGeo } from "../world/geometry.js";
import { pick, rand } from "../core/util.js";

// ---------- the starting room: always the same, whatever the seed ----------
const DOOR_PANELS = 1; // meters left free on either side of a door's middle
function panelWalls(r) {
  for (const wall of ["N", "E", "S", "W"]) {
    const L = r.span(wall) / 2, doors = r.doors.filter((d) => d.wall === wall);
    for (let u = -L + 0.5; u < L; u += 1) {
      const d = doors.find((q) => Math.abs(q.u - u) < DOOR_PANELS);
      if (d) { // a narrow strip between the door frame and the next panel
        const side = Math.sign(u - d.u), w = 0.42, p = r.wallPoint(wall, d.u + side * (0.58 + w / 2), 0.03);
        r.prop("wall_panel", p.x, p.z, { ry: p.ry, s: [w, 1, 1] });
        continue;
      }
      const slats = doors.some((q) => Math.abs(q.u - u) < DOOR_PANELS + 1) || Math.abs(u) > L - 1;
      const p = r.wallPoint(wall, u, 0.03);
      r.prop(slats ? "slat_panel" : "wall_panel", p.x, p.z, { ry: p.ry });
    }
  }
}

const art = (seed) => canvasTexture(256, 256, (g) => {
  g.fillStyle = "#1d2328"; g.fillRect(0, 0, 256, 256);
  if (seed) { // a lake, in a frame of navy
    const s = g.createLinearGradient(0, 20, 0, 236); s.addColorStop(0, "#8fb6c6"); s.addColorStop(0.5, "#dfe9dc"); s.addColorStop(0.52, "#3d6f73"); s.addColorStop(1, "#1d4347");
    g.fillStyle = s; g.fillRect(16, 16, 224, 224);
    g.fillStyle = "#2c5246"; g.beginPath(); g.moveTo(16, 130); g.lineTo(80, 70); g.lineTo(130, 120); g.lineTo(190, 60); g.lineTo(240, 126); g.lineTo(240, 134); g.lineTo(16, 134); g.fill();
  } else { // the founder, who is a stapler
    g.fillStyle = "#42574a"; g.fillRect(16, 16, 224, 224);
    g.fillStyle = "#26302c"; g.beginPath(); g.ellipse(128, 250, 84, 80, 0, 0, 7); g.fill();
    g.fillStyle = "#e8e4d8"; g.fillRect(114, 168, 28, 40); g.fillStyle = "#9c2430"; g.beginPath(); g.moveTo(128, 176); g.lineTo(138, 220); g.lineTo(118, 220); g.fill();
    g.fillStyle = "#b5262e"; g.save(); g.translate(128, 112); g.rotate(-0.14); g.beginPath(); g.roundRect(-66, -34, 132, 40, 18); g.fill(); g.restore();
    g.fillStyle = "#22262a"; g.beginPath(); g.roundRect(60, 130, 136, 24, 8); g.fill();
    g.fillStyle = "#fff"; g.beginPath(); g.arc(106, 104, 11, 0, 7); g.arc(146, 98, 11, 0, 7); g.fill(); g.fillStyle = "#111"; g.beginPath(); g.arc(108, 106, 5, 0, 7); g.arc(148, 100, 5, 0, 7); g.fill();
  }
});

const start = {
  spawn: { x: 0, z: 5.2, yaw: 0 },
  build(r) {
    r.look({ floor: { tex: "carpet", color: "#5d8a68" }, wall: { color: "#f1f2ee", rails: [[2.27, 0.2, 0.03, "#1f2f4c"]] }, ceil: null, skirt: "#1f2f4c" });
    r.mood = { ...r.mood, ambient: 0.62, color: "#eefaf2", env: 0.62, key: 0.95, keyColor: "#f0fff4", fog: 0.004, fogColor: "#8fa096", exposure: 0.92 };
    // coffered ceiling, every other row lit
    for (let i = 0; i < 10; i++) for (let j = 0; j < 8; j++) {
      const x = -9 + i * 2, z = -7 + j * 2, lit = (i + j) % 2 === 0;
      r.prop("coffer", x, z, { y: r.H, split: true, s: [1, 0.62, 1], color: lit ? "#ffffff" : "#b9c4ba", glow: lit ? 1.7 : 0.5 });
      if (lit) r.lamp(x, r.H + 0.2, z, { color: "#f6fff6", power: 0.5, reach: 6.5 });
    }
    panelWalls(r);
    // four desks in a pinwheel around crossed dividers
    for (let k = 0; k < 4; k++) {
      const ry = (k * Math.PI) / 2, p = frame(0, 0, ry);
      const put = (n, x, z, o = {}) => { const [a, b] = p(x, z); return r.prop(n, a, b, { plain: true, keep: true, ...o, ry: ry + (o.ry || 0) }); };
      put("divider", 0.98, 0.02);
      put("desk_retro", 1.0, 0.5, { ry: Math.PI });
      const crt = put("crt_retro", 0.86, 0.36, { y: 0.76, solid: false });
      r.display(crt, ["GOOD MORNING.\n\nThe exit has been\nmoved to a better\nplace.", "DAYS SINCE LAST\nESCAPE:\n\n0000", "PLEASE CHOOSE\nA DOOR.\n\nAny door.", "ALL WORK AND\nNO ARCADE"][k], { color: "#9fe8ff", bg: "#0a1522", power: 0.95 });
      put("keyboard", 0.86, 0.7, { y: 0.76 });
      put("mug", 0.32, 0.6, { y: 0.76, color: "#1f3a6b" });
      if (k % 2 === 0) put("lamp", 1.62, 0.3, { y: 0.76, ry: 0.6 });
      else put("paper_stack", 1.55, 0.45, { y: 0.76, ry: 0.2 });
      if (k === 0) put("plant_small", 1.6, 0.62, { y: 0.76 });
      put("floor_mat", 0.95, 1.35, { y: 0.002, ry: 0.3 * k });
      put("chair_office", 0.9 + 0.1 * Math.sin(k * 3), 1.35, { ry: Math.PI + [0.25, -0.5, 0.1, 0.9][k], color: "#23262c", plain: false });
    }
    // a clock on each side wall that nobody agrees with
    for (const [wall, u, off] of [["W", 2.5, 0], ["E", -2.5, 5400]]) {
      const p = r.wallPoint(wall, u, 0.07), c = r.rig("tick_clock", p.x, p.z, { y: 1.72, ry: p.ry, solid: false });
      r.claims.push({ wall, u, w: 0.8 });
      r.tick((dt, t) => { const s = t + 36000 + off; c.parts.Second.rotation.z = -Math.floor(s) * (Math.PI / 30); c.parts.Minute.rotation.z = -(s / 3600) * Math.PI * 2; c.parts.Hour.rotation.z = -(s / 43200) * Math.PI * 2; });
      r.every(0.999, 1.001, () => { if (r.here) r.sfx("tick", p.x, 1.7, p.z, { vol: 0.16 }); });
    }
    r.hang(panel(r.own(art(0)), 0.42, 0.42, { rough: 0.3 }), 0.42, 0.42, { wall: "N", u: 0, y: 1.82, off: 0.06, fixed: true });
    r.hang(panel(r.own(art(1)), 0.36, 0.2, { rough: 0.3 }), 0.36, 0.2, { wall: "N", u: 0, y: 1.4, off: 0.06, fixed: true });
    r.hang(panel(r.own(signTexture("Four doors. One of them is fine.", "plate")), 0.56, 0.35), 0.56, 0.35, { wall: "S", u: 0.5, y: 1.6, off: 0.06 });
    // your own desk
    const [nx, nz] = frame(0, 0, 0)(0.3, 0.3);
    const note = panel(r.own(canvasTexture(256, 256, (g) => { g.fillStyle = "#ffe27a"; g.fillRect(0, 0, 256, 256); fitText(g, "Dear me,\nfind the ARCADE.\nIt's upstairs.\n- Me", 18, 18, 220, 220, { max: 34, color: "#3a3322", font: "'Segoe Print','Bradley Hand','Comic Sans MS',Sora" }); })), 0.16, 0.16);
    note.position.set(nx, 0.768, nz); note.rotation.set(-Math.PI / 2, 0, 0.15);
    r.add(note);
    r.use({ x: nx, y: 0.8, z: nz, size: 0.22, label: "READ NOTE", item: true, when: () => !r.state.note, on: () => { r.state.note = 1; r.sfx("clue"); r.game.hud.card("A note in your own handwriting", "Dear me, find the ARCADE. It's upstairs, behind a door with a code. Play the machine called THE OFFICE ESCAPE and you can go home. Love, me."); } });
  },
};

// ---------- corridors ----------
const EVENTS = {
  flicker(r) { r.flicker(0.012); },
  /** A colleague with paperwork hurries after the player, then gives up. */
  paper_chase(r) {
    const a = r.person(r.node.id, { pose: "carry", x: 0, z: 0, solid: false });
    a.visible = false;
    const stack = r.rig("paper_stack", 0, 0, { solid: false, s: 1.4 }); stack.obj.visible = false;
    let time = 0;
    r.onEnter((v) => { if (v !== 2 && Math.random() > 0.35) return; r.after(2.5, () => { if (!r.here) return; const s = farPoint(r); a.x = s.x; a.z = s.z; a.visible = stack.obj.visible = true; time = 14; r.say(a, pick(["Sign these! All of these!", "Wait! You forgot to initial page 212!", "It's only forty forms!"]), { name: "Colleague" }); }); });
    r.tick((dt) => {
      if (!a.visible) return;
      time -= dt;
      a.step(r.p.x, r.p.z, 2.5, dt, 0.9); a.lookAt = "player";
      stack.obj.position.set(a.x + Math.sin(a.ry) * 0.42, 1.0, a.z + Math.cos(a.ry) * 0.42); stack.obj.rotation.y = a.ry;
      if (Math.random() < dt * 3) r.burst("paper", a.x, 1.2, a.z, 1);
      if (a.range < 1 && time > 1) { time = 1; r.burst("paper", a.x, 1.3, a.z, 26); r.sfx("rustle", a.x, 1, a.z); r.say(a, "Oh no. They were in order.", { name: "Colleague" }); }
      if (time < 0) { a.visible = stack.obj.visible = false; r.burst("smoke", a.x, 0.9, a.z, 14); r.sfx("pop", a.x, 1, a.z, { vol: 0.5 }); }
    });
    r.onLeave(() => { a.visible = stack.obj.visible = false; });
  },
  /** A ghost looks in from the far end. */
  ghost_peek(r) {
    const g = r.actor("ghost", { solid: false }); g.visible = false;
    r.every(14, 30, () => { if (!r.here || g.visible) return; const p = farPoint(r); g.x = p.x; g.z = p.z; g.face(r.p.x, r.p.z); g.visible = true; r.sfx("ghost", g.x, 1.2, g.z, { vol: 0.5 }); r.after(2.4, () => { if (g.visible) { g.visible = false; r.burst("ghost", g.x, 1, g.z, 16); } }); });
    r.tick(() => { if (g.visible && g.range < 3.2) { g.visible = false; r.burst("ghost", g.x, 1, g.z, 20); r.sfx("vanish", g.x, 1, g.z); } });
  },
  /** One chicken, late for something. */
  chicken(r) {
    const c = r.actor("chicken", { hide: undefined, look: { hide: ["Tie"] }, solid: false });
    const p = r.freePoint(0.3); c.x = p.x; c.z = p.z;
    r.tick((dt) => c.wander(1.5, dt, 1)); r.every(3, 8, () => { if (r.here) r.sfx("cluck", c.x, 0.4, c.z); });
  },
  announcement() {},
  /** A cardboard box that is always a little closer. */
  box_follow(r) {
    const p = farPoint(r), b = r.rig("cardboard_box", p.x, p.z, { s: 1.15, solid: false });
    const body = r.round(b.x, b.z, 0.38, 0.68);
    body.noBlob = body.soft = true;
    r.tick((dt) => {
      const dx = r.p.x - b.x, dz = r.p.z - b.z, d = Math.hypot(dx, dz);
      if (!r.here || d < 1.5 || d > 12 || r.sees(b.x, 0.4, b.z, 0.35)) return; // only when nobody looks
      const q = { x: b.x + (dx / d) * dt * 1.1, z: b.z + (dz / d) * dt * 1.1 };
      body.off = true; r.resolveList(r.colliders, q, 0.4, 0, 1); body.off = false;
      b.x = body.x = q.x; b.z = body.z = q.z;
      b.obj.position.set(b.x, 0, b.z); b.obj.rotation.y += dt * 0.15;
      if (Math.random() < dt * 0.6) r.sfx("scrape", b.x, 0.2, b.z, { vol: 0.5 });
    });
    r.use({ x: 0, y: 0.5, z: 0, size: 0.5, label: "INSPECT BOX", when: () => { const u = r.boxUse; u.x = b.x; u.z = b.z; return true; }, on: () => { r.sfx("rustle", b.x, 0.5, b.z); r.msg(pick(["It's empty. It wasn't, a moment ago.", "Addressed to you. No sender.", "You hear it breathe in."])); } });
    r.boxUse = r.uses.at(-1);
  },
};
function farPoint(r) {
  let best = r.freePoint(0.35), d = 0;
  for (let i = 0; i < 12; i++) { const p = r.freePoint(0.35), q = r.range(p.x, p.z); if (q > d) { d = q; best = p; } }
  return best;
}

function hall(r, lay) {
  const t = theme(r);
  r.mood = { ...r.mood, ambient: 0.42 - r.node.floor * 0.03, env: 0.46 - r.node.floor * 0.03, key: 0.8, keyColor: t.lamp, fog: 0.008 + r.node.floor * 0.004, fogColor: ["#59606a", "#3f4a48", "#5c4a30", "#352b3c", "#1c2538"][Math.min(4, r.node.floor)] };
  lay(t);
  if (r.rng.chance(0.55)) windows(r, r.rng.pick(["N", "E", "W"]), r.rng.int(1, 3), { sky: ["#bfe0ff", "#ffe0b0", "#f7b48c", "#8f7bc0", "#27406e"][Math.min(4, r.node.floor)] });
  wallArt(r, r.rng.int(1, 3), r.rng.int(1, 2));
  dress(r, r.rng.int(2, 5));
  // a directory near the elevators and stairs
  if (r.rng.chance(0.6)) directory(r);
  EVENTS[r.node.event]?.(r);
}
function directory(r) {
  const d = r.world.data, lines = d.floors.map((f) => `${f.label}   ${["Reception", "Accounting-ish", "Human Remains", "Middle Management", "Ideas (empty)"][f.index]}${f.index === d.floors.length - 1 ? " / fun?" : ""}`);
  const tex = canvasTexture(384, 512, (g, w, h) => { g.fillStyle = "#153528"; g.fillRect(0, 0, w, h); g.strokeStyle = "#dfe4e0"; g.lineWidth = 12; g.strokeRect(6, 6, w - 12, h - 12); g.font = "800 34px Sora"; g.fillStyle = "#f4f3ea"; g.textAlign = "left"; g.fillText("DIRECTORY", 36, 72); g.font = "600 23px Sora"; lines.forEach((l, i) => { g.fillStyle = i === r.node.floor ? "#ffc24a" : "#f4f3ea"; g.fillText(l, 36, 140 + i * 58); }); g.font = "500 18px Sora"; g.fillStyle = "#b9ccbf"; g.fillText("13½ is not a floor.", 36, h - 36); });
  r.hang(panel(r.own(tex), 0.66, 0.88), 0.66, 0.88, { y: 1.6 });
}
const straight = { build(r) { hall(r, (t) => r.panels(1, Math.round(r.D / 3.3), { ry: Math.PI / 2, color: t.lamp, power: 0.85, reach: 6.5 })); } };

const hall_L = {
  build(r) {
    // x from -6.5: an upright leg along the west wall and a leg along the north wall
    r.plan = [[-6.5, -6.5, -3.5, 6.5], [-3.5, -6.5, 6.5, -3.5]];
    hall(r, (t) => { for (const z of [4.6, 1.4, -1.8]) lampPanel(r, -5, z, t); for (const x of [-5, -1.8, 1.4, 4.6]) lampPanel(r, x, -5, t, 0); });
  },
};
const hall_T = {
  build(r) {
    r.plan = [[-8, -5, 8, -2], [-1.6, -2, 1.6, 5]];
    hall(r, (t) => { for (const x of [-6, -3, 0, 3, 6]) lampPanel(r, x, -3.5, t, 0); for (const z of [0, 3]) lampPanel(r, 0, z, t); });
  },
};
const hall_cross = {
  build(r) {
    r.plan = [[-1.6, -6.5, 1.6, 6.5], [-6.5, -1.6, 6.5, 1.6], [-2.6, -2.6, 2.6, 2.6]];
    r.prop("plant", 2.05, 2.05); r.prop("plant", -2.05, -2.05);
    hall(r, (t) => { for (const k of [-5, 5]) { lampPanel(r, 0, k, t); lampPanel(r, k, 0, t, 0); } lampPanel(r, 0, 0, t); });
  },
};
function lampPanel(r, x, z, t, ry = Math.PI / 2) {
  r.prop("light_panel", x, z, { y: r.H - 0.005, ry, split: true, color: t.lamp });
  r.lamp(x, r.H - 0.12, z, { color: t.lamp, power: 0.85, reach: 6.5 });
}
const hall_lobby = {
  build(r) {
    hall(r, (t) => r.panels(3, 2, { color: t.lamp, power: 0.75 }));
    r.prop("couch", -3.6, 2.9, { ry: Math.PI, color: "#4f7d8c" }); r.prop("round_table", 3.6, 2.6); r.prop("armchair", 2.5, 2.9, { ry: 2.4 });
  },
};

const stairs = {
  build(r) {
    const t = theme(r);
    r.look({ floor: { tex: "concrete", color: "#b9bcbf" }, wall: { tex: "concrete", color: "#d6d8d6", bands: [{ y0: 0, y1: 1.1, color: t.skirt }] }, ceil: { tex: "concrete", color: "#c9c9c6" }, skirt: null });
    r.mood = { ...r.mood, ambient: 0.34, env: 0.4, key: 0.8, fog: 0.012, fogColor: "#33383e" };
    r.floorSound = "hard";
    r.prop("stairs", 0, 2, { s: [1.62, 1, 1], solid: false, plain: true });
    r.mesh(boxGeo(3.4, 0.16, 1.5, "#8f9499", "paper"), 0, 2.92, -3.75);
    r.mesh(boxGeo(3.4, 2.86, 0.1, "#7b8086", "paper"), 0, 1.42, -3.0);
    r.groundFn = (x, z, feet) => { const h = Math.max(0, Math.min(3, ((2 - z) / 5) * 3)); return h <= feet + 0.5 ? h : 0; };
    r.lamp(0, 2.7, 3.6, { power: 0.8, reach: 6 }); r.lamp(0, 5.6, -2.5, { power: 1, reach: 7 }); r.lamp(0, 5.6, 1.5, { power: 0.8, reach: 7, live: false });
    r.prop("light_panel", 0, -2.5, { y: 5.995, ry: Math.PI / 2, split: true }); r.prop("light_panel", 0, 2, { y: 5.995, ry: Math.PI / 2, split: true });
    const d = r.world.data, big = (text, y, z) => { const m = panel(r.own(canvasTexture(256, 256, (g) => { g.clearRect(0, 0, 256, 256); g.fillStyle = t.skirt; g.fillRect(0, 0, 256, 256); g.fillStyle = "#f4f1e6"; g.font = "800 150px Oxanium"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(text, 128, 138); })), 0.9, 0.9); m.position.set(1.69, y, z); m.rotation.y = -Math.PI / 2; r.add(m); };
    big(d.floors[r.node.floor].label, 1.75, 3.2); big(d.floors[r.node.floor + 1].label, 4.75, -3.7);
    r.sign(undefined, { wall: "W", u: 3.1, y: 1.6, fixed: true });
    const sign2 = panel(r.own(signTexture("You're halfway. Emotionally, not physically.", "paper")), 0.6, 0.38); sign2.position.set(-1.69, 3.3, 0); sign2.rotation.y = Math.PI / 2; r.add(sign2);
    r.every(9, 20, () => { if (r.here) r.sfx("farstep", 0, rand(0, 5), rand(-4, 4), { vol: 0.35 }); });
  },
};

// ---------- elevators ----------
const CHATTER = ["Going up. Or in. Or through.", "Please stand clear of your expectations.", "This elevator is listening. It's a good listener.", "Floor information is a premium feature.", "You have chosen... poorly. Just kidding. Doors opening.", "Please do not press all the buttons. It tickles."];
const elevator = {
  build(r) {
    r.look({ floor: { tex: "tiles", color: "#59616b" }, wall: { tex: "wood", color: "#c08a55", rails: [[0.92, 0.05, 0.05, "#c9ced4", "metal"], [2.3, 0.2, 0.03, "#c9ced4", "metal"]] }, ceil: { color: "#e9e4d8" }, skirt: "#9aa1a9" });
    r.mood = { ...r.mood, ambient: 0.5, env: 0.6, key: 0.6, fog: 0.002 };
    r.floorSound = "hard"; r.music = "elevator";
    r.panels(1, 1, { color: "#fff0d2", power: 0.9, reach: 4 });
    r.rig("elevator_panel", 1.16, 0.35, { y: 1.25, ry: -Math.PI / 2, solid: false });
    const data = r.world.data;
    const tex = r.own(canvasTexture(128, 64, () => {})), show = (t) => tex.redraw((g) => { g.fillStyle = "#170705"; g.fillRect(0, 0, 128, 64); g.fillStyle = "#ff6a3c"; g.font = "700 46px Oxanium"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(t, 64, 35); });
    const m = panel(tex, 0.5, 0.25, { glow: 1.4 }); m.position.set(0, 2.08, -1.17); r.add(m); // above the back wall, seen when walking in
    const edges = () => data.edges.filter((e) => e.a === r.node.id || e.b === r.node.id);
    const floorOf = (e) => data.floors[data.nodes[e.a === r.node.id ? e.b : e.a].floor];
    const here = () => floorOf(data.edges[r.node.doors[0]]);
    const ready = () => show(here().label);
    r.arrived = ready; ready();
    const ghost = r.actor("ghost", { z: -0.75, solid: false }); ghost.visible = false;
    const company = r.rng.chance(0.4) ? r.rng.pick(["penguin", "chicken", "duck"]) : null;
    if (company) { const a = r.actor(company, { x: -0.8, z: -0.8, ry: 0.4, look: company === "chicken" ? { hide: ["Tie"] } : undefined }); a.lookAt = "player"; r.use({ actor: a, label: "SAY HELLO", on: () => { r.sfx({ penguin: "noot", chicken: "cluck", duck: "quack" }[company], a.x, 0.6, a.z); } }); }
    let riding = false;
    const ride = (target) => {
      if (riding) return;
      const w = r.world;
      if (target === data.edges[r.node.doors[0]]) { r.msg("You're already here. The elevator sighs."); return; }
      riding = true; r.sealed = "The elevator is moving. Probably.";
      if (w.link) { w.link.edge.goal = 0; w.link.force = true; }
      const go = () => {
        r.sfx("lift"); r.game.player.shake = 0.5;
        let n = 0;
        const stop = r.rng.chance(0.4), tick = () => { if (!riding) return; show(pick(["7", "B2", "42", "-1", "½", "??", "99", "LOL", here().label])); if (++n < 7 + (stop ? 5 : 0)) r.after(0.42, tick); else arrive(); };
        r.after(0.6, tick);
        r.say(null, pick(CHATTER), { name: "Elevator", voice: "pa" });
        if (stop) r.after(2.2, () => { r.setLevel(0.15); r.sfx("thud"); r.game.player.shake = 0.8; r.msg("The elevator stops between floors. For effect."); if (Math.random() < 0.6) { ghost.visible = true; ghost.lookAt = "player"; r.sfx("ghost", 0, 1, -0.7, { vol: 0.5 }); } r.after(1.9, () => { r.setLevel(1); if (ghost.visible) { ghost.visible = false; r.burst("ghost", 0, 1, -0.7, 12); } r.sfx("lift"); }); });
      };
      const arrive = () => { r.sealed = null; riding = false; w.setCarEdge(r, target); r.sfx("ding"); w.open(r, r.doors[0]); };
      const closed = () => (w.link ? r.after(0.15, closed) : go());
      closed();
    };
    r.use({ x: 1.12, y: 1.3, z: 0.35, size: 0.3, range: 1.9, label: "CHOOSE FLOOR", when: () => !riding, on: () => {
      const real = edges().map((e) => ({ label: floorOf(e).label, pick: () => ride(e) })).sort((a, b) => a.label - b.label);
      const odd = [["½", "Not enough floor to stand on."], ["ROOF", "The roof is in a meeting."], ["DO NOT", "It did not."], ["B9", "B9 is a vitamin. Not a floor."]].map(([label, text]) => ({ label, pick: () => { r.sfx("error"); r.msg(text); } }));
      r.game.ui.lift({ floors: [...real, ...odd.slice(0, 6 - real.length)], here: here().label, pick: (f) => f.pick() });
    } });
  },
};

// ---------- the floor that isn't in the directory: an office on the ceiling ----------
const hidden_floor = {
  build(r) {
    r.look({ floor: { tex: "ceiling", color: "#d8cfe8" }, wall: { tex: "plaster", color: "#b7a4d8", bands: [{ y0: 2.1, y1: 3.2, color: "#7d66ad" }], rails: [[3.08, 0.1, 0.03, "#3d2c66"]] }, ceil: { tex: "carpet", color: "#6a4d9c" }, skirt: null });
    r.mood = { ...r.mood, ambient: 0.4, color: "#e6d6ff", env: 0.5, key: 0.7, keyColor: "#e0c8ff", fog: 0.02, fogColor: "#3b2a5e" };
    r.ambient = "spooky";
    const up = (n, x, z, o = {}) => r.prop(n, x, z, { y: r.H - (o.y || 0), rx: Math.PI, solid: false, top: false, plain: true, ...o, ...(o.y ? { y: r.H - o.y } : {}) });
    for (const [x, z, k] of [[-2.6, -2.2, 0], [2.6, -2.2, 1], [-2.6, 1.4, 2], [2.6, 1.4, 3]]) {
      up("desk", x, z, { ry: k }); up("monitor", x, z, { y: 0.75, ry: k + Math.PI }); up("chair_office", x + Math.sin(k) * 0.9, z + Math.cos(k) * 0.9, { ry: k + 2.8 });
      const a = r.person(k + 4, { x: x + 0.9, z: z - 0.8, solid: false, pose: ["wave", "stand", "shrug", "dance"][k] });
      a.obj.rotation.order = "YXZ"; const place = a.place.bind(a); a.place = () => { place(); a.obj.position.y = r.H; a.obj.rotation.x = Math.PI; }; a.place();
    }
    up("filing_cabinet", 0, -4.6); up("plant", 4.6, -4.6); up("water_cooler", -4.7, 0);
    // the lights are on the floor, of course
    for (const [x, z] of [[0, -2.4], [0, 2], [-4.2, 3.6], [4.2, 3.6]]) { r.prop("light_panel", x, z, { y: 0.02, rx: Math.PI, split: true, color: "#f1dcff" }); r.lamp(x, 0.35, z, { color: "#e9ccff", power: 0.9, reach: 6 }); }
    r.prop("bookshelf", -5.2, 3, { ry: Math.PI / 2 }); r.prop("filing_cabinet", 5.1, 1.5, { ry: -Math.PI / 2 }); r.prop("filing_cabinet", 5.1, 0.95, { ry: -Math.PI / 2 });
    r.prop("trophy", 0, -4.4, { s: 1.3 });
    r.sign("This floor does not exist. Please act accordingly.", { wall: "N", u: 0, y: 1.9, w: 1.2 });
    r.every(5, 11, () => { if (r.here) r.say(null, pick(["You're upside down, you know.", "Mind your head. Our floor. Whatever.", "Don't look down. That's our up."]), { name: "Upstairs", pitch: 1.2 }); });
    r.every(2, 5, () => r.burst("paper", rand(-4, 4), 0.3, rand(-4, 4), 1, { gravity: -0.8, up: 0.5 })); // paper falls up
  },
};

export default { start, hall_long: straight, hall_short: straight, hall_L, hall_T, hall_cross, hall_lobby, stairs, elevator, hidden_floor };
export { farPoint };
