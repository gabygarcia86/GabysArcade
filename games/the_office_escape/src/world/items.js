/*
 * Puts a room's collectibles, keys and clues into it, always somewhere the player can walk
 * to. The room's seeded random stream decides, so a room looks the same when it's rebuilt.
 */
import * as THREE from "three";
import { instantiate } from "../core/assets.js";
import { CARD_COLORS } from "./puzzles.js";
import { panel, stickyTexture, whiteboardTexture } from "../core/signs.js";
import { isFree } from "./collision.js";
import { glow } from "../core/materials.js";

let haloMap;
export function halo(color, size = 0.55) {
  if (!haloMap) {
    const c = document.createElement("canvas"); c.width = c.height = 64;
    const g = c.getContext("2d"), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, "rgba(255,255,255,.85)"); gr.addColorStop(0.35, "rgba(255,255,255,.25)"); gr.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    haloMap = new THREE.CanvasTexture(c);
  }
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloMap, color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.55 }));
  s.scale.setScalar(size);
  return s;
}

// ---------- the three clues with the arcade's door code ----------
const PINK = "#ff1fae", CYAN = "#12d2ff"; // the arcade's own colors, used for no other clue
let signMap;
/** The little neon sign above the clue: a game controller and the words ARCADE CODE. */
function codeSign() {
  if (signMap) return signMap;
  const c = document.createElement("canvas"); c.width = 384; c.height = 256;
  const g = c.getContext("2d"); g.lineJoin = g.lineCap = "round";
  g.beginPath(); g.roundRect(16, 16, 352, 224, 34); g.fillStyle = "#0b0a22"; g.fill();
  const neon = (color, width, draw) => { g.strokeStyle = g.fillStyle = color; g.shadowColor = color; g.shadowBlur = 18; g.lineWidth = width; draw(); g.shadowBlur = 6; draw(); };
  neon(CYAN, 7, () => { g.beginPath(); g.roundRect(22, 22, 340, 212, 30); g.stroke(); });
  neon(PINK, 9, () => {
    g.beginPath(); g.moveTo(152, 56); g.lineTo(232, 56); g.bezierCurveTo(272, 56, 284, 100, 285, 130); g.bezierCurveTo(285, 158, 254, 157, 241, 134); g.quadraticCurveTo(234, 123, 222, 123); g.lineTo(162, 123); g.quadraticCurveTo(150, 123, 143, 134); g.bezierCurveTo(130, 157, 99, 158, 99, 130); g.bezierCurveTo(100, 100, 112, 56, 152, 56); g.closePath(); g.stroke();
  });
  neon("#ffffff", 8, () => { g.beginPath(); g.moveTo(153, 74); g.lineTo(153, 106); g.moveTo(137, 90); g.lineTo(169, 90); g.stroke(); for (const [x, y] of [[217, 98], [239, 80]]) { g.beginPath(); g.arc(x, y, 7, 0, 7); g.fill(); } });
  g.textAlign = "center"; g.font = "800 42px Sora"; g.shadowColor = CYAN; g.shadowBlur = 14; g.fillStyle = "#e9fbff"; g.fillText("ARCADE CODE", 192, 208, 308);
  signMap = new THREE.CanvasTexture(c); signMap.colorSpace = THREE.SRGBColorSpace; signMap.anisotropy = 4;
  return signMap;
}
/**
 * Lights up a clue so it can't be missed: a halo, sparks, a light on its surroundings and a neon
 * sign floating above it. Goes out once the clue has been read.
 *   at     what to light up      sign   how high above it the sign floats
 *   frame  { ry, w, h }  it hangs on a wall: a neon frame around it, and the glow lies on the wall
 *   beam   { y, radius, h }  it stands somewhere: a ring and a shaft of light from height y
 */
function beacon(r, seen, at, { sign = 0.5, frame, beam }) {
  if (seen()) return;
  if (!haloMap) halo("#fff").material.dispose(); // makes the soft round picture
  const root = new THREE.Group(), turn = new THREE.Group(), fades = [];
  root.position.set(at.x, 0, at.z); turn.rotation.y = frame?.ry || 0; root.add(turn);
  // ordinary blending, not added light: the colors have to survive on a white wall
  const look = (color, power = 1) => ({ color: new THREE.Color(color).multiplyScalar(power), transparent: true, depthWrite: false, fog: false });
  const add = (mesh, strength, beat = 0.25) => { mesh.renderOrder = 2; fades.push({ mat: mesh.material, strength, beat }); return mesh; };
  const mesh = (geo, o) => new THREE.Mesh(r.own(geo), r.own(new THREE.MeshBasicMaterial(o)));
  if (frame) {
    const { w, h } = frame, far = add(mesh(new THREE.PlaneGeometry(w + 1.7, h + 1.7), { ...look(PINK, 1.1), map: haloMap }), 0.95), near = add(mesh(new THREE.PlaneGeometry(w + 0.7, h + 0.7), { ...look(CYAN, 1.2), map: haloMap }), 0.85);
    far.position.set(0, at.y, -0.008); near.position.set(0, at.y, -0.004); near.renderOrder = 3; turn.add(far, near);
    const e = 0.06, t = 0.024, bar = (x, y, bw, bh, color) => { const m = add(mesh(new THREE.BoxGeometry(bw, bh, 0.024), look(color, 1.7)), 1, 0.12); m.renderOrder = 4; m.position.set(x, at.y + y, 0.02); turn.add(m); };
    for (const k of [-1, 1]) { bar(0, k * (h / 2 + e), w + e * 2 + t, t, CYAN); bar(k * (w / 2 + e), 0, t, h + e * 2 - t, CYAN); }
  } else {
    const far = add(new THREE.Sprite(new THREE.SpriteMaterial({ ...look(PINK, 1.1), map: haloMap })), 0.75); far.scale.setScalar(1.8); far.position.y = at.y; root.add(far);
  }
  if (beam) {
    const shaft = add(new THREE.Mesh(r.own(new THREE.CylinderGeometry(beam.radius * 1.15, beam.radius, beam.h, 28, 1, true)), r.own(shaftMaterial(CYAN))), 0.42);
    shaft.position.y = beam.y + beam.h / 2; root.add(shaft);
    const ring = add(mesh(new THREE.TorusGeometry(beam.radius, 0.014, 8, 44), look(CYAN, 1.7)), 1, 0.12); ring.rotation.x = Math.PI / 2; ring.position.y = beam.y + 0.016; root.add(ring);
  }
  const board = add(new THREE.Sprite(new THREE.SpriteMaterial({ ...look("#ffffff", 1.25), map: codeSign() })), 1, 0); board.renderOrder = 5; board.scale.set(0.6, 0.4, 1); root.add(board);
  const out = frame ? { x: Math.sin(frame.ry) * 0.16, z: Math.cos(frame.ry) * 0.16 } : { x: 0, z: 0 };
  r.group.add(root);
  const lamp = r.lamp(at.x + out.x * 6, at.y + 0.5, at.z + out.z * 6, { color: "#ff5cc4", power: 0.5, reach: 4.5, bake: false }); lamp.boost = 2.5;
  let k = 1;
  r.tick((dt, t) => {
    if (!root.visible) return;
    if (seen()) { if (k === 1) r.burst("star", at.x + out.x, at.y, at.z + out.z, 26, { colors: [PINK, CYAN, "#ffffff"] }); k -= dt * 1.6; if (k <= 0) { root.visible = false; lamp.on = 0; return; } }
    const wave = 0.5 + Math.sin(t * 3.4) * 0.5; lamp.on = k * (0.75 + wave * 0.25);
    for (const f of fades) { const v = f.strength * k * (1 - f.beat * wave); if (f.mat.uniforms) f.mat.uniforms.on.value = v; else f.mat.opacity = v; }
    board.position.set(out.x, at.y + sign + Math.sin(t * 2.4) * 0.04, out.z);
    const u = frame ? frame.w / 2 + 0.25 : 0;
    if (Math.random() < dt * 14) r.burst("magic", at.x + out.x * 0.6, at.y - 0.05, at.z + out.z * 0.6, 1, { spread: frame ? [Math.abs(Math.cos(frame.ry)) * u + 0.04, frame.h / 2 + 0.2, Math.abs(Math.sin(frame.ry)) * u + 0.04] : [beam.radius, 0.12, beam.radius], colors: [PINK, CYAN, "#ffffff"], size: [0.05, 0.12], up: 0.55, life: [1.1, 2.2] });
  });
}

/** A free place on the floor that can be walked to, away from doors. */
function floorSpot(r, rng, gap = 0.3) {
  let best = null, score = -1;
  for (let i = 0; i < 60; i++) {
    const x = rng.range(-r.hw + 0.4, r.hw - 0.4), z = rng.range(-r.hd + 0.4, r.hd - 0.4);
    if (!r.free(x, z, gap) || !r.reachable(x, z) || r.blocksDoor(x, z, 0.1)) continue;
    // corners and places behind furniture score higher than the middle of the floor
    const s = Math.abs(x) / r.hw + Math.abs(z) / r.hd + rng.next() * 1.4 + (isFree(r.colliders, x, z, 0.7) ? 0 : 0.8);
    if (s > score) { score = s; best = { x, y: r.wet || 0, z }; }
  }
  if (best) return best;
  const d = r.doors[0];
  return d ? { x: d.x + d.nx * 1.5, y: 0, z: d.z + d.nz * 1.5 } : { x: 0, y: 0, z: 0 };
}

export const TOP_HEIGHT = { kitchen_counter: 0.91, reception_desk: 0.76, filing_cabinet: 1.11, desk: 0.75, desk_exec: 0.8, desk_retro: 0.76, conference_table: 0.76, round_table: 0.76 };

/** A place on a table top the player can reach from some side. */
function topSpot(r, rng) {
  for (const p of rng.shuffle(r.tops)) {
    if (p.itemTaken || p.gone) continue;
    const b = p.box, s = Array.isArray(p.s) ? p.s[0] : p.s, c = Math.cos(p.ry), n = Math.sin(p.ry);
    if (p.y + TOP_HEIGHT[p.name] * s > 1.5) continue;
    for (const u of rng.shuffle([-0.36, 0.36, 0.26, -0.26])) {
      const lx = (b.max.x - b.min.x) * u * s, lz = (p.name === "kitchen_counter" ? b.max.z - 0.2 : (b.max.z - b.min.z) * 0.25) * s;
      const x = p.x + lx * c + lz * n, z = p.z - lx * n + lz * c;
      let near = false;
      for (let a = 0; a < 6.3 && !near; a += 0.5) near = r.free(x + Math.cos(a), z + Math.sin(a), 0.28) && r.reachable(x + Math.cos(a), z + Math.sin(a));
      if (!near) continue;
      p.itemTaken = true;
      return { x, y: p.y + TOP_HEIGHT[p.name] * s, z };
    }
  }
  return null;
}

/** Turn one of the room's filing cabinets into one that opens. */
function drawerSpot(r, rng) {
  const options = r.props.filter((p) => {
    if (p.name !== "filing_cabinet" || p.used || p.o.plain || p.y > 0) return false;
    const x = p.x + Math.sin(p.ry) * 0.95, z = p.z + Math.cos(p.ry) * 0.95;
    return r.free(x, z, 0.28) && r.reachable(x, z);
  });
  return options.length ? openable(r, rng.pick(options), rng.int(0, 2)) : null;
}

export function openable(r, p, drawer) {
  p.used = true;
  r.props.splice(r.props.indexOf(p), 1);
  r.tops = r.tops.filter((t) => t !== p);
  const h = r.rig("filing_cabinet", p.x, p.z, { y: p.y, ry: p.ry, s: p.s, solid: false, colors: p.o.color ? { Cabinet: p.o.color } : undefined });
  const part = h.parts[`Drawer${drawer}`];
  const z0 = part.position.z;
  const id = `drawer${Math.round(p.x * 10)}_${Math.round(p.z * 10)}`;
  const spot = { x: 0, y: 0, z: 0, drawer: part, rig: h, open: !!r.state[id] };
  if (spot.open) part.position.z = z0 + 0.34;
  r.tick((dt) => { part.position.z += (z0 + (spot.open ? 0.34 : 0) - part.position.z) * Math.min(1, dt * 9); });
  r.use({
    x: p.x + Math.sin(p.ry) * 0.3, y: p.y + part.position.y + 0.12, z: p.z + Math.cos(p.ry) * 0.3, size: 0.4, label: "OPEN DRAWER", when: () => !spot.open,
    on: () => { spot.open = true; r.state[id] = 1; r.sfx("drawer", p.x, 0.6, p.z); spot.onOpen?.(); },
  });
  return spot;
}

const LABEL = { badge: "employee badge", paperclip: "paper clip", mug: "coffee cup", document: "strange document" };
const SIZE = { badge: 1.15, paperclip: 1.7, mug: 1.5, document: 0.95 };

/** Put an object in a drawer, on a table or on the floor. Returns where to reach for it. */
function settle(r, spot, g, lift) {
  if (spot.drawer) {
    spot.drawer.add(g);
    g.position.set(0, 0.24, 0.14);
    g.visible = spot.open;
    spot.onOpen = () => { g.visible = true; };
    const h = spot.rig;
    return { x: h.x + Math.sin(h.ry) * 0.62, y: h.y + 0.95, z: h.z + Math.cos(h.ry) * 0.62 };
  }
  g.position.set(spot.x, spot.y + lift, spot.z);
  r.group.add(g);
  return { x: spot.x, y: spot.y + lift + 0.12, z: spot.z };
}

function collectible(r, rng, it) {
  if (r.game.run.collected.has(it.id)) return;
  const roll = rng.next();
  const spot = (roll < 0.4 && drawerSpot(r, rng)) || (roll < 0.78 && topSpot(r, rng)) || floorSpot(r, rng);
  const obj = instantiate(it.type);
  obj.scale.setScalar(SIZE[it.type]);
  if (it.type === "document") obj.rotation.x = -0.35;
  const g = new THREE.Group();
  const h = halo("#ffd873");
  h.position.y = 0.16;
  g.add(obj, h);
  const at = settle(r, spot, g, 0.1);
  it.at = at;
  const base = g.position.y;
  let taken = 0;
  r.tick((dt, t) => {
    if (taken) {
      taken += dt * 2.2;
      g.position.y += dt * 1.6; g.rotation.y += dt * 16;
      g.scale.setScalar(Math.max(0.001, 1 - taken));
      if (taken > 1) g.visible = false;
      return;
    }
    g.position.y = base + Math.sin(t * 2.1 + base * 9) * 0.025;
    g.rotation.y += dt * 1.1;
    h.material.opacity = 0.42 + Math.sin(t * 3) * 0.14;
  });
  r.every(1.5, 3.5, () => { if (!taken && g.visible) r.burst("magic", at.x, at.y, at.z, 2, { spread: 0.12 }); });
  r.use({ ...at, size: 0.3, label: `COLLECT ${LABEL[it.type].toUpperCase()}`, item: true, when: () => !taken && g.visible, on: () => { taken = 0.001; r.burst("star", at.x, at.y, at.z, 16); r.game.collect(it); } });
}

/**
 * Makes a door key (a keycard or Form 27-B) easy to spot from across the room, in the key's own
 * color: a big pulsing glow around it, a shaft of light with a ring where it lies, rising sparks
 * and a light on its surroundings. In a closed drawer the shaft rises from the cabinet's top, so
 * the player knows to open it. Everything fades out once the key is taken.
 *   g      the key's group (it carries the glow, so the glow bobs and spins with it)
 *   foot   { x, y, z } where the shaft of light starts
 */
function keyBeacon(r, it, g, foot, color) {
  if (!haloMap) halo("#fff").material.dispose(); // makes the soft round picture
  const taken = () => r.game.run.keys.has(it.id);
  const fades = [];
  const fade = (mat, strength, beat) => { fades.push({ mat, strength, beat }); return mat; };
  // ordinary blending for the wide glow, so it still shows on white walls and bright floors
  const wide = new THREE.Sprite(r.own(fade(new THREE.SpriteMaterial({ map: haloMap, color: new THREE.Color(color).multiplyScalar(1.15), transparent: true, depthWrite: false, fog: false }), 0.7, 0.3)));
  wide.scale.setScalar(1.5); wide.position.y = 0.1; wide.renderOrder = 2;
  const core = new THREE.Sprite(r.own(fade(new THREE.SpriteMaterial({ map: haloMap, color: "#ffffff", transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }), 0.75, 0.25)));
  core.scale.setScalar(0.55); core.position.y = 0.1; core.renderOrder = 3;
  g.add(wide, core);

  const root = new THREE.Group();
  root.position.set(foot.x, foot.y, foot.z);
  const radius = 0.32, h = Math.max(1, Math.min(2.2, r.H - foot.y - 0.15));
  const shaft = new THREE.Mesh(r.own(new THREE.CylinderGeometry(radius * 1.2, radius, h, 28, 1, true)), r.own(fade(shaftMaterial(color), 0.5, 0.35)));
  shaft.position.y = h / 2; shaft.renderOrder = 2;
  const ring = new THREE.Mesh(r.own(new THREE.TorusGeometry(radius, 0.016, 8, 44)), r.own(fade(new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(1.7), transparent: true, depthWrite: false, fog: false }), 1, 0.15)));
  ring.rotation.x = Math.PI / 2; ring.position.y = 0.02; ring.renderOrder = 2;
  root.add(shaft, ring);
  r.group.add(root);

  // well above the key: a light close to a shiny floor makes a glaring hot spot under it
  const lamp = r.lamp(foot.x, foot.y + 1.3, foot.z, { color, power: 0.35, reach: 3.5, bake: false });
  lamp.boost = 2.2;
  let k = 1;
  r.tick((dt, t) => {
    if (!root.visible) return;
    if (taken()) { k -= dt * 2; if (k <= 0) { root.visible = wide.visible = core.visible = false; lamp.on = 0; return; } }
    const wave = 0.5 + Math.sin(t * 3.2) * 0.5;
    for (const f of fades) { const v = f.strength * k * (1 - f.beat * wave); if (f.mat.uniforms) f.mat.uniforms.on.value = v; else f.mat.opacity = v; }
    wide.scale.setScalar(1.35 + wave * 0.35);
    ring.scale.setScalar(1 + wave * 0.18);
    lamp.on = k * (0.7 + wave * 0.3);
    if (k === 1 && Math.random() < dt * 9) r.burst("magic", foot.x, foot.y + 0.1, foot.z, 1, { spread: [radius, 0.1, radius], colors: [color, "#ffffff"], size: [0.05, 0.12], up: 0.6, life: [1, 2] });
  });
}

/**
 * A soft column of light, brightest at the bottom. `on` sets how strong it is.
 * vH is clamped: with anti-aliasing a graphics card can read it a little past 1 at the edge, and
 * pow() of a negative number is NaN, which the bloom pass smears over the whole screen (black).
 */
function shaftMaterial(color) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { color: { value: new THREE.Color(color) }, on: { value: 1 } },
    vertexShader: "varying float vH; void main() { vH = uv.y; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }",
    fragmentShader: "uniform vec3 color; uniform float on; varying float vH; void main() { gl_FragColor = vec4( color, pow( clamp( 1.0 - vH, 0.0, 1.0 ), 1.6 ) * clamp( on, 0.0, 1.0 ) );\n#include <colorspace_fragment>\n}",
  });
}

function keyItem(r, rng, it) {
  if (r.game.run.keys.has(it.id)) return;
  const spot = (rng.chance(0.35) && drawerSpot(r, rng)) || topSpot(r, rng) || floorSpot(r, rng);
  const card = it.type === "keycard";
  const color = card ? CARD_COLORS[it.color] : "#7ef0ff";
  const obj = instantiate(card ? "keycard" : "document", card ? { colors: { Card: color } } : {});
  obj.scale.setScalar(card ? 2 : 1.25);
  const g = new THREE.Group();
  const h = halo(color, 0.9);
  h.material.opacity = 0.8; h.position.y = 0.12;
  g.add(obj, h);
  const at = settle(r, spot, g, 0.14);
  it.at = at;
  const cab = spot.drawer && spot.rig;
  keyBeacon(r, it, g, cab ? { x: cab.x, y: cab.y + TOP_HEIGHT.filing_cabinet * cab.s, z: cab.z } : { x: spot.x, y: spot.y, z: spot.z }, color);
  const base = g.position.y;
  r.tick((dt, t) => { g.rotation.y += dt * 1.5; g.position.y = base + Math.sin(t * 2) * 0.03; });
  r.use({ ...at, item: true, label: `TAKE ${it.label.toUpperCase()}`, when: () => g.visible && !r.game.run.keys.has(it.id), on: () => { g.visible = false; r.burst("star", at.x, at.y, at.z, 20); r.game.takeKey(it); } });
}

/** A terminal or a phone on a filing cabinet, against a wall. */
function stand(r, rng, name) {
  const w = r.freeWall(0.7, { reach: true });
  let x, z, ry;
  if (w) { ({ x, z, ry } = r.wallPoint(w.wall, w.u, 0.36)); r.claims.push({ wall: w.wall, u: w.u, w: 0.8 }); }
  else { ({ x, z } = floorSpot(r, rng, 0.45)); ry = rng.range(0, 6.28); }
  r.prop("filing_cabinet", x, z, { ry, keep: true, plain: true, top: false });
  return r.rig(name, x, z, { y: 1.11, ry, solid: false });
}

function clue(r, rng, it) {
  const seen = () => r.game.run.clues.has(it.id);
  const read = (label, at, extra) => { it.at = at; r.use({ ...at, label, item: true, on: () => { extra?.(); r.game.readClue(it); } }); };
  const light = (at, o) => it.about === "code" && beacon(r, seen, at, o);
  let medium = it.medium;
  if (medium === "whiteboard") {
    const s = r.freeWall(1.9, { reach: true });
    if (s) {
      const p = r.wallPoint(s.wall, s.u, 0.03), q = r.wallPoint(s.wall, s.u, 0.08);
      r.prop("whiteboard", p.x, p.z, { ry: p.ry, solid: false });
      r.claims.push({ wall: s.wall, u: s.u, w: 2 });
      const m = panel(r.own(whiteboardTexture(it.text)), 1.76, 1.02);
      m.position.set(q.x, 1.52, q.z); m.rotation.y = q.ry;
      r.group.add(m);
      light({ x: q.x, y: 1.52, z: q.z }, { sign: 0.93, frame: { ry: q.ry, w: 1.9, h: 1.16 } });
      return read("READ WHITEBOARD", { x: q.x, y: 1.5, z: q.z, size: 0.9 });
    }
    medium = "sticky";
  }
  if (medium === "sticky") {
    const s = r.hang(panel(r.own(stickyTexture(it.text)), 0.34, 0.34), 0.34, 0.34, { y: 1.5, reach: true, tilt: rng.range(-0.06, 0.06) });
    if (s) {
      light({ x: s.x, y: s.y, z: s.z }, { sign: 0.52, frame: { ry: s.ry, w: 0.34, h: 0.34 } });
      return read("READ NOTE", { x: s.x, y: s.y, z: s.z, size: 0.35 });
    }
    medium = "document";
  }
  if (medium === "terminal") {
    const h = stand(r, rng, "crt_retro");
    r.display(h, "1 NEW MESSAGE\n\nPRESS ENTER", { title: "OFFICE MAIL" });
    light({ x: h.x, y: 1.35, z: h.z }, { sign: 0.56, beam: { y: 0.01, radius: 0.46, h: 2.1 } });
    return read("READ TERMINAL", { x: h.x, y: 1.4, z: h.z, size: 0.4 }, () => r.sfx("type", h.x, 1.4, h.z));
  }
  if (medium === "phone") {
    const h = stand(r, rng, "phone_desk");
    const dot = r.mesh(new THREE.SphereGeometry(0.018, 10, 8), h.x, 1.25, h.z, glow("#ff5040", 2), false);
    r.tick((dt, t) => { dot.visible = !seen() && t % 1 < 0.5; });
    r.every(5, 9, () => { if (!seen() && r.here) r.sfx("ringsoft", h.x, 1.2, h.z); });
    light({ x: h.x, y: 1.25, z: h.z }, { sign: 0.5, beam: { y: 0.01, radius: 0.46, h: 2.1 } });
    return read("PLAY VOICE MESSAGE", { x: h.x, y: 1.25, z: h.z }, () => r.game.audio.voice(it.text, { kind: "phone", time: 4 }));
  }
  const spot = topSpot(r, rng) || floorSpot(r, rng);
  const doc = instantiate("document");
  doc.scale.setScalar(0.95);
  doc.position.set(spot.x, spot.y + 0.02, spot.z);
  doc.rotation.set(-1.5, rng.range(-0.4, 0.4), 0, "YXZ");
  const h = halo("#bfe4ff");
  h.position.set(spot.x, spot.y + 0.1, spot.z);
  r.group.add(doc, h);
  r.tick((dt, t) => { h.visible = !seen(); h.material.opacity = 0.35 + Math.sin(t * 2.5) * 0.12; });
  light({ x: spot.x, y: spot.y + 0.1, z: spot.z }, { sign: 0.68, beam: { y: spot.y + 0.005, radius: 0.24, h: 1.3 } });
  read("READ DOCUMENT", { x: spot.x, y: spot.y + 0.08, z: spot.z, size: 0.45 });
}

export function placeItems(r) {
  const rng = r.world.rng.fork(`items${r.node.id}`);
  const order = { clue: 0, key: 1, collectible: 2 }; // clues first: they need walls
  for (const it of r.node.items.slice().sort((a, b) => order[a.kind] - order[b.kind])) {
    if (it.kind === "clue") clue(r, rng, it);
    else if (it.kind === "key") keyItem(r, rng, it);
    else collectible(r, rng, it);
  }
}
