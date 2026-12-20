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
      return read("READ WHITEBOARD", { x: q.x, y: 1.5, z: q.z, size: 0.9 });
    }
    medium = "sticky";
  }
  if (medium === "sticky") {
    const s = r.hang(panel(r.own(stickyTexture(it.text)), 0.34, 0.34), 0.34, 0.34, { y: 1.5, reach: true, tilt: rng.range(-0.06, 0.06) });
    if (s) return read("READ NOTE", { x: s.x, y: s.y, z: s.z, size: 0.35 });
    medium = "document";
  }
  if (medium === "terminal") {
    const h = stand(r, rng, "crt_retro");
    r.display(h, "1 NEW MESSAGE\n\nPRESS ENTER", { title: "OFFICE MAIL" });
    return read("READ TERMINAL", { x: h.x, y: 1.4, z: h.z, size: 0.4 }, () => r.sfx("type", h.x, 1.4, h.z));
  }
  if (medium === "phone") {
    const h = stand(r, rng, "phone_desk");
    const dot = r.mesh(new THREE.SphereGeometry(0.018, 10, 8), h.x, 1.25, h.z, glow("#ff5040", 2), false);
    r.tick((dt, t) => { dot.visible = !seen() && t % 1 < 0.5; });
    r.every(5, 9, () => { if (!seen() && r.here) r.sfx("ringsoft", h.x, 1.2, h.z); });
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
