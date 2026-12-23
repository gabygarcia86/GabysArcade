/* Furniture groups and decorating helpers shared by the rooms. */
import { POSTERS, SIGNS, SMALL_TALK } from "../data/messages.js";
import { pick } from "../core/util.js";

/** Rotate a small arrangement: at(lx, lz) gives the place in the room. */
export function frame(x, z, ry) {
  const c = Math.cos(ry), s = Math.sin(ry);
  return (lx, lz) => [x + lx * c + lz * s, z - lx * s + lz * c];
}

const SCREENS = ["INBOX (4,112)\n\nRE: RE: RE: FW: RE: stapler", "Q3 SYNERGY\n\n97% done\nfor 6 years", "UPDATING...\n\nDo not turn off\nyour computer.\nEver.", "SPREADSHEET\n\n#REF!\n#REF!\n#REF!", "CHAT\n\nJanet: who has my mug\nKevin: what mug", "SCREENSAVER\n\n  zZz"];

/**
 * A desk with a computer and a chair. The person at it looks towards -z before `ry` is
 * applied, so ry = 0 puts the chair on the south side.
 */
export function desk(r, x, z, ry = 0, o = {}) {
  const at = frame(x, z, ry), rng = r.rng;
  const kind = o.kind || "desk", top = { desk: 0.75, desk_exec: 0.8, desk_retro: 0.76 }[kind];
  const d = r.prop(kind, x, z, { ry: ry + Math.PI, color: o.color, plain: o.plain, solid: o.solid });
  d.kids = [];
  const put = (name, lx, lz, opts = {}) => { const [px, pz] = at(lx, lz); const p = r.prop(name, px, pz, { y: top, solid: false, ...opts, ry: ry + (opts.ry || 0) }); d.kids.push(p); return p; };
  if (o.computer !== false) {
    d.screen = put(o.crt ? "crt_retro" : "monitor", o.cx ?? -0.1, -0.16, { plain: o.plain });
    if (o.screen !== null) { const m = r.display(d.screen, o.screen || rng.pick(SCREENS), { color: o.ink || rng.pick(["#9fe8ff", "#b9ffcf", "#ffe2a0"]), bg: "#0b1420", power: 0.9 }); d.onGone = () => m.removeFromParent(); }
    put("keyboard", o.cx ?? -0.1, 0.15);
  }
  if (o.clutter !== false) {
    const extra = rng.shuffle(["mug", "paper_stack", "phone_desk", "binders", "lamp", "stapler", "plant_small", "document"]).slice(0, rng.int(1, 3));
    const places = rng.shuffle([[-0.62, -0.12], [0.58, -0.15], [0.55, 0.2], [-0.6, 0.22]]);
    extra.forEach((n, i) => put(n, ...places[i], { ry: rng.range(-0.4, 0.4), rx: n === "document" ? -1.5 : 0, color: n === "mug" ? rng.pick(["#f4f0e6", "#c94f4f", "#3f6ea8", "#e2b23c", "#4f8a5b"]) : undefined }));
  }
  if (o.chair !== false) { const [cx, cz] = at(o.chairX || 0, o.chairZ ?? 0.72); d.chair = r.prop("chair_office", cx, cz, { ry: ry + Math.PI + rng.range(-0.3, 0.3), color: o.seat || "#2c3038", plain: o.plain }); d.kids.push(d.chair); }
  d.sit = at(0, o.chairZ ?? 0.62); d.sitRy = ry + Math.PI; d.at = at; d.topY = top;
  return d;
}
/** Somebody sitting at a desk made by desk(). `robot: true` seats one of the robots. */
export function sitter(r, d, i, o = {}) {
  const a = r[o.robot ? "robot" : "person"](i, { x: d.sit[0], z: d.sit[1], ry: d.sitRy, pose: "type", solid: false, seat: 0.5, ...o });
  const gone = d.onGone;
  d.onGone = () => { gone?.(); a.visible = false; }; // no desk, no employee
  return a;
}
/** Somebody who answers when spoken to. */
export function chatty(r, a, lines = SMALL_TALK, label = "TALK") {
  let ready = 0;
  a.lookAt = null;
  r.use({ actor: a, size: 0.45, label, when: () => a.visible && r.t > ready, on: () => { a.lookAt = "player"; ready = r.t + 2.5; r.say(a, typeof lines === "function" ? lines() : pick(lines)); r.after(4, () => { if (!a.keepLooking) a.lookAt = null; }); } });
}

/** A long table with chairs. Returns the places to sit: [x, z, ry]. */
export function meetingTable(r, x, z, ry = 0, o = {}) {
  const at = frame(x, z, ry), seats = [];
  r.prop("conference_table", x, z, { ry, keep: o.keep, s: o.s });
  const L = 2 * (o.s?.[0] || 1);
  for (const side of [-1, 1]) for (let i = 0; i < 3; i++) seats.push([...at((i - 1) * L * 0.55, side * 1.02), ry + (side > 0 ? Math.PI : 0)]);
  if (o.head !== false) seats.push([...at(-L - 0.42, 0), ry + Math.PI / 2]);
  if (o.chairs !== false) for (const [sx, sz, sr] of seats) r.prop("chair_office", sx, sz, { ry: sr, color: o.seat || "#2c3038", plain: true, keep: o.keep });
  return seats;
}

/** Fill corners and walls with ordinary office things, where there is room. */
export function dress(r, n = 5, list = ["plant", "filing_cabinet", "water_cooler", "trash_bin", "printer_stand", "shelf_metal", "bookshelf", "extinguisher", "plant"]) {
  for (let i = 0; i < n; i++) {
    const name = r.rng.pick(list);
    const depth = { plant: 0.42, filing_cabinet: 0.34, water_cooler: 0.24, trash_bin: 0.26, printer_stand: 0.34, shelf_metal: 0.27, bookshelf: 0.18, extinguisher: 0.16, couch: 0.48, photocopier: 0.42, server_rack: 0.5, cardboard_box: 0.4, armchair: 0.5 }[name] || 0.4;
    const width = { shelf_metal: 1.3, bookshelf: 1.1, couch: 2.2, photocopier: 1.2, filing_cabinet: 0.55, armchair: 1 }[name] || 0.6;
    const s = r.freeWall(width + 0.2, { y: 0.5 });
    if (!s) return;
    const p = r.wallPoint(s.wall, s.u, depth + 0.03);
    if (!r.free(p.x, p.z, Math.min(0.5, width / 2)) || r.blocksDoor(p.x, p.z, width / 2)) continue;
    r.claims.push({ wall: s.wall, u: s.u, w: width });
    if (name === "printer_stand") { const c = r.prop("filing_cabinet", p.x, p.z, { ry: p.ry, top: false, plain: true }); c.kids = [r.prop("printer", p.x, p.z, { y: 1.11, ry: p.ry })]; }
    else if (name === "filing_cabinet") { r.prop(name, p.x, p.z, { ry: p.ry }); const q = r.wallPoint(s.wall, s.u + 0.48, depth + 0.03); if (r.rng.chance(0.6) && r.free(q.x, q.z, 0.22)) r.prop(name, q.x, q.z, { ry: p.ry }); }
    else r.prop(name, p.x, p.z, { ry: p.ry + (name === "plant" ? r.rng.range(0, 6) : 0) });
  }
}
export function wallArt(r, posters = 1, signs = 1) {
  for (let i = 0; i < posters; i++) r.poster(...r.rng.pick(POSTERS));
  for (let i = 0; i < signs; i++) r.sign(r.rng.pick(SIGNS));
}
/** Windows onto a sky that isn't quite right. */
export function windows(r, wall, n, o = {}) {
  const L = r.span(wall);
  for (let i = 0; i < n; i++) {
    const u = ((i + 0.5) / n - 0.5) * L * (o.spread || 0.9);
    if (r.nearDoor(wall, u, 0.95) || r.claims.some((c) => c.wall === wall && Math.abs(c.u - u) < (c.w + 1.7) / 2)) continue;
    const p = r.wallPoint(wall, u, 0.02);
    r.prop("window", p.x, p.z, { y: o.y || 0.9, ry: p.ry, split: false, colors: { Sky: o.sky || "#bfe0ff" } });
    r.claims.push({ wall, u, w: 1.8 });
    const q = r.wallPoint(wall, u, 0.5);
    r.lamp(q.x, 1.7, q.z, { color: o.sky || "#cfe6ff", power: o.power || 0.55, reach: 4.5, live: false });
  }
}

/** Looks for corridors and plain rooms, one per floor: the higher, the odder. */
export const THEMES = [
  { floor: { tex: "carpet_grid", color: "#7b8794" }, wall: { tex: "plaster", color: "#eee9dd", bands: [{ y0: 0, y1: 0.95, color: "#c8d0d2" }], rails: [[0.95, 0.06, 0.025, "#8c6a46", "wood"]] }, skirt: "#4c535c", lamp: "#fff3df" },
  { floor: { tex: "carpet", color: "#3f7d78" }, wall: { tex: "plaster", color: "#f0e9da", bands: [{ y0: 0, y1: 1.05, color: "#b57f4c" }], rails: [[1.05, 0.07, 0.03, "#7c4f2b", "wood"]] }, skirt: "#5b3a20", lamp: "#ffeccb" },
  { floor: { tex: "carpet_grid", color: "#b5803a" }, wall: { tex: "plaster", color: "#f3dfb4", bands: [{ y0: 1.15, y1: 1.3, color: "#d4622f" }, { y0: 1.35, y1: 1.45, color: "#8e3b25" }] }, skirt: "#6a3a22", lamp: "#ffe3b0" },
  { floor: { tex: "carpet", color: "#6d4a72" }, wall: { tex: "plaster", color: "#cfc3d6", bands: [{ y0: 0, y1: 1.2, color: "#8d7a9c" }], rails: [[1.2, 0.05, 0.03, "#453250", "wood"]] }, skirt: "#3a2c44", lamp: "#f3e2ff" },
  { floor: { tex: "carpet", color: "#2d3f63" }, wall: { tex: "plaster", color: "#8ea4bd", bands: [{ y0: 0, y1: 0.9, color: "#e07a3f" }], rails: [[0.9, 0.04, 0.03, "#f2c14e", "plastic"]] }, skirt: "#1d2940", lamp: "#ffd9a0" },
];
export function theme(r) {
  const t = THEMES[Math.min(r.node.floor, THEMES.length - 1)];
  r.look({ floor: { ...t.floor }, wall: { ...t.wall }, skirt: t.skirt });
  return t;
}
