/*
 * Finds out whether a level can be finished, and what the disks and secrets need.
 * It builds a map of every place Byte can stand, connects places he can walk, fall or jump between,
 * and then plays the jumps of the route it found with the game's real physics. A jump that fails
 * there is thrown out and the search starts again, so a route it reports has really been jumped.
 */
import { readFileSync } from "node:fs";
import { World } from "../js/world.js";
import { stepPlayer, createPlayer } from "../js/player.js";
import { build } from "../js/kit.js";
import { MOVE as M, WORLDS } from "../js/config.js";
import { testLoad } from "../js/save.js";
import { worldOf } from "../js/data.js";
import { OBJECTS } from "../js/objects.js";
const PROPS = {}; for (const w of WORLDS) for (const [n, m] of Object.entries(JSON.parse(readFileSync(new URL(`../assets/sprites/environment/${w.props}.json`, import.meta.url), "utf8")).models)) PROPS[n] = { name: n, box: m.box || null };
export async function getLevel(id) { const n = worldOf(id), mod = await import(`../js/levels/world${n}.js`), d = mod.LEVELS[id]; if (!d) return null; return build({ id, world: n, seed: n * 100 + (parseInt(id.replace("s", "9"), 10) || 0), ...d, make: undefined }, d.make, PROPS); }
const G = M.gravity, F = M.fallGravity, V = M.jump;
// The physics of one player without the rest of the game around it
function rig(world, form) { const load = testLoad(form); return { world, stats: load.stats, load, rand: Math.random, emit() {}, danger: () => false, targets: () => [], shots: [], slam(p) { p.vz = 3; }, t: 0 }; }
const AIR = (up, form) => { // seconds in the air when landing `up` higher (or lower) than the start
  let h = (V * V) / (2 * G), t = V / G; if (form >= 1) { h += (M.double * M.double) / (2 * G) * 0.92; t += M.double / G; } if (form >= 5) { h += (M.double * M.double) / (2 * G) * 0.92; t += M.double / G; } if (up > h + 0.12) return -1; return t + Math.sqrt((2 * Math.max(0, h - up)) / F); };
export function solve(lv, form = 0, o = {}) {
  const world = new World(lv), S = { world, flags: {}, foes: [], objs: [], things: [], t: 0, p: { on: null, dead: true, x: -99, y: -99, z: -99, keys: {} }, emit() {}, foeTotal: 0, puddles: [] };
  const objs = lv.ents.filter((e) => OBJECTS[e.kind]).map((e) => ({ ...e })), free = new Set(["crate", "crack", "chest"]); const extra = [];
  for (const e of objs) { e.t = 0; if (e.kind === "plat") e.phase = 0; OBJECTS[e.kind].init?.(S, e); if (free.has(e.kind)) { world.removeBox(e.box); if (e.kind === "crate" || e.kind === "chest") extra.push(e.box); } }
  for (const e of objs) if (["phase"].includes(e.kind)) e.box.off = false; else if (e.kind === "crusher") e.box.off = true; else if (e.kind === "gate" && e.lock) e.box.off = true;
  const movers = objs.filter((e) => e.kind === "plat"); for (const e of movers) e.box.off = true;
  const nodes = [], at = new Map(), key = (x, y, z) => `${Math.round(x * 2)},${Math.round(y * 2)},${Math.round(z * 4)}`;
  const danger = (x, y, z) => lv.liquids.some((l) => l.kind >= 2 && x > l.x && x < l.x + l.w && y > l.y && y < l.y + l.d && z < l.z - 0.08 && z > l.z - 2.5);
  const addNode = (x, y, z, more) => { const n = { i: nodes.length, x, y, z, e: null, ...more }; nodes.push(n); if (!more?.plat) { const k = `${Math.floor(x)},${Math.floor(y)}`; if (!at.has(k)) at.set(k, []); at.get(k).push(n); } return n; };
  // Places to stand
  for (let y = 0; y < lv.d; y++) for (let x = 0; x < lv.w; x++) { let z = lv.h / 2 + 1; for (let g = 0; g < 12; g++) { const f = world.floor(x + 0.5, y + 0.5, z, 0.1); if (f < 0) break; if (!world.hits(x + 0.5, y + 0.5, f + 0.05, f + M.h, 0.24) && !danger(x + 0.5, y + 0.5, f)) addNode(x + 0.5, y + 0.5, f); z = f - 0.3; if (z < 0) break; } }
  for (const b of extra) { const X = (b.x0 + b.x1) / 2, Y = (b.y0 + b.y1) / 2; if (!world.hits(X, Y, b.z1 + 0.05, b.z1 + M.h, 0.24)) addNode(X, Y, b.z1, { crate: true }); }
  for (const e of objs) if (e.kind === "spring") { const n = near(e.x, e.y, e.z, 0.8, 0.7); if (n) n.spring = e.power; } else if (e.kind === "fan") addNode(e.x, e.y, e.z + e.high, { fan: e });
  // Platforms: a handful of positions along the way, all the same place because you can wait
  for (const e of movers) { const P = e.path, legs = []; for (let i = 0; i < P.length - (e.loop ? 0 : 1); i++) { const A = P[i], B = P[(i + 1) % P.length], L = Math.hypot(B[0] - A[0], B[1] - A[1], B[2] - A[2]), n = Math.max(1, Math.ceil(L)); for (let k = 0; k <= n; k++) legs.push(A.map((v, j) => v + ((B[j] - v) * k) / n)); } addNode(0, 0, 0, { plat: e, spots: legs.map((q) => ({ x: e.x + q[0], y: e.y + q[1], z: e.z + q[2], w: e.w, d: e.d })) }); }
  function near(x, y, z, r = 0.75, up = 0.8) { let best = null, low = 9; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) for (const n of at.get(`${Math.floor(x) + i},${Math.floor(y) + j}`) || []) { const d = Math.hypot(n.x - x, n.y - y), h = z - n.z; if (h < -0.4 || h > up) continue; if (d < r && d + Math.abs(h) * 0.5 < low) { low = d + Math.abs(h) * 0.5; best = n; } } return best; }
  const banned = new Set(), bid = (a, b) => `${a.i}>${b.i}`;
  const clearArc = (ax, ay, az, bx, by, bz, v0, T) => { // sampled path of a jump, with a slightly thin body
    const n = 14; for (let i = 1; i < n; i++) { const t = (i / n) * T, k = i / n, tu = v0 / G, top = az + (v0 * v0) / (2 * G); const z = Math.max(t < tu ? az + v0 * t - (G * t * t) / 2 : top - (F * (t - tu) * (t - tu)) / 2, i > n * 0.7 ? bz : -9); if (world.hits(ax + (bx - ax) * k, ay + (by - ay) * k, z + 0.32, z + M.h * 0.95, 0.16)) return false; } return true; };
  const spots = (n) => (n.plat ? n.spots : [n]);
  const edgePoint = (s, tx, ty) => (s.w ? [Math.max(s.x + 0.25, Math.min(s.x + s.w - 0.25, tx)), Math.max(s.y + 0.25, Math.min(s.y + s.d - 0.25, ty))] : [s.x, s.y]);
  function reach(a, b) { // can Byte get from a to b? Returns how
    if (banned.has(bid(a, b))) return null;
    for (const s of spots(a)) for (const q of spots(b)) {
      let [ax, ay] = edgePoint(s, q.w ? q.x + q.w / 2 : q.x, q.w ? q.y + q.d / 2 : q.y), [bx, by] = edgePoint(q, ax, ay); const d = Math.hypot(bx - ax, by - ay), up = q.z - s.z; if (d > 13) continue;
      if (a.fan) { if (up < -0.02 || Math.abs(up) < 0.3) { const T = Math.sqrt((2 * Math.max(0.05, -up + 0.2)) / F) + (form >= 1 ? 0.55 : 0); if (d <= 0.9 + T * M.speed * 0.85) return { how: "fan" }; } else if (form >= 1 && up < 0.85 && d < 2.6) return { how: "fan" }; continue; }
      if (b.fan) { if (d < 1.6 && s.z > b.fan.z - 0.3 && s.z < b.fan.z + b.fan.high + 0.6) return { how: "updraft" }; continue; }
      if (d < 1.5 && up <= 0.51 && up >= -0.51) { if (!world.hits((ax + bx) / 2, (ay + by) / 2, Math.max(s.z, q.z) + 0.05, Math.max(s.z, q.z) + M.h, 0.2)) return { how: "walk" }; }
      const v0 = a.spring || V, T = a.spring ? (() => { const h = (v0 * v0) / (2 * G) + (form >= 1 ? 1 : 0); return up > h - 0.1 ? -1 : v0 / G + Math.sqrt((2 * (h - up)) / F) + (form >= 1 ? 0.25 : 0); })() : AIR(up, form); if (T < 0) continue;
      const far = T * M.speed * 0.93 + (s.w ? 0.15 : 0.3) + (form >= 2 ? 1.5 : 0); if (d > far) continue;
      if (up <= 0 && d < 1.6 && clearArc(ax, ay, s.z, bx, by, q.z, 0.01, Math.sqrt((2 * Math.max(0.1, -up)) / F))) return { how: "drop", jump: true, s, q };
      if (clearArc(ax, ay, s.z, bx, by, q.z, form >= 1 && up > 1 && !a.spring ? 9.6 : v0, T)) return { how: a.spring ? "spring" : "jump", jump: true, s, q };
    }
    return null;
  }
  // Tries the jump with the real physics: several run-ups and moments to let go
  function play(a, b, r) {
    if (!r.jump || a.fan || b.fan) return true; const boxes = []; for (const [n, s] of [[a, r.s], [b, r.q]]) if (n.plat) boxes.push({ x0: s.x, x1: s.x + s.w, y0: s.y, y1: s.y + s.d, z0: s.z - 0.5, z1: s.z, dx: 0, dy: 0, dz: 0 }); for (const n of [a, b]) if (n.crate) boxes.push({ x0: n.x - 0.47, x1: n.x + 0.47, y0: n.y - 0.47, y1: n.y + 0.47, z0: n.z - 0.88, z1: n.z, dx: 0, dy: 0, dz: 0 });
    world.movers.push(...boxes); const [tx, ty] = edgePoint(r.q, ...edgePoint(r.s, r.q.w ? r.q.x + r.q.w / 2 : r.q.x, r.q.w ? r.q.y + r.q.d / 2 : r.q.y)), [ax, ay] = edgePoint(r.s, tx, ty), D = Math.hypot(tx - ax, ty - ay) || 1, ux = (tx - ax) / D, uy = (ty - ay) / D; let ok = false;
    out: for (const lead of [0, 0.3, 0.45]) for (const hold of [0.5, 0.2, 0.09]) for (const second of form >= 1 ? [0.3, 0.42, 9] : [9]) for (const dash of form >= 2 ? [9, 0.36] : [9]) {
      const s = rig(world, form), p = createPlayer({ x: ax, y: ay, z: r.s.z }, s.load); s.p = p; let air = 0; const done = () => Math.hypot(p.x - tx, p.y - ty) < 0.62 && Math.abs(p.z - r.q.z) < 0.3 && p.ground;
      if (a.spring) { p.vz = a.spring; p.ground = false; p.jumps = 0; }
      for (let i = 0; i < 150; i++) { const dx = tx - p.x, dy = ty - p.y, k = Math.min(1, Math.hypot(dx, dy) * 2.4), gone = (p.x - ax) * ux + (p.y - ay) * uy, start = !a.spring && !air && (r.how !== "drop" || lead > 0) && gone >= lead; if (!p.ground) air += 1 / 60; const wx = Math.hypot(dx, dy) < 0.08 ? 0 : (dx / Math.hypot(dx, dy)) * k, wy = Math.hypot(dx, dy) < 0.08 ? 0 : (dy / Math.hypot(dx, dy)) * k;
        const late = air > second && air < second + 0.03, input = { mx: (wx - wy) * Math.SQRT1_2, my: (wx + wy) * Math.SQRT1_2, jump: air < hold || late || (air > second && air < second + 0.4), jumpP: start || late, dashP: air > dash && air < dash + 0.02, swap: 0 };
        stepPlayer(s, p, input, 1 / 60); if (p.z < r.q.z - 3 && p.z < r.s.z - 3) break; if (done() && (air > 0 || r.how === "drop")) { ok = true; break out; } }
    }
    world.movers.length -= boxes.length; return ok;
  }
  // ---------- Search, again whenever a button, key or failed jump changes the map
  const buttons = objs.filter((e) => e.kind === "button"), gates = objs.filter((e) => e.kind === "gate" && !e.lock), keys = lv.ents.filter((e) => e.kind === "item" && e.what === "usb_key"), doors = objs.filter((e) => e.kind === "door");
  const start = near(lv.start.x, lv.start.y, lv.start.z + 0.1, 0.9, 1); if (!start) return { error: "The start is nowhere to stand" };
  const flags = new Set(); let from; const grid = new Map(); for (const n of nodes) if (!n.plat) { const k = `${Math.floor(n.x / 4)},${Math.floor(n.y / 4)}`; if (!grid.has(k)) grid.set(k, []); grid.get(k).push(n); } const plats = nodes.filter((n) => n.plat);
  const around = (n) => { const l = new Set(plats); for (const s of n.plat ? n.spots : [n]) { const R = n.spring || n.fan || form >= 2 ? 3 : 2, X = Math.floor(s.x / 4), Y = Math.floor(s.y / 4); for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) for (const q of grid.get(`${X + i},${Y + j}`) || []) l.add(q); } l.delete(n); return l; };
  const ports = objs.filter((e) => e.kind === "port"), live = (n) => !n.plat || !n.plat.need || flags.has(n.plat.need), wind = (n) => !n.fan || !n.fan.need || flags.has(n.fan.need);
  const cache = new Map(); let version = 0;
  function flood() {
    from = new Map([[start, null]]); const q = [start]; for (let i = 0; i < q.length; i++) { const a = q[i]; let list = cache.get(a); if (!list || list.v !== version) { list = []; list.v = version; for (const b of around(a)) { const r = reach(a, b); if (r) list.push([b, r]); } for (const p of ports) if (!a.plat && Math.hypot(p.x - a.x, p.y - a.y) < 0.75 && Math.abs(p.z - a.z) < 0.6) { const w = ports.find((z) => z.id === p.id && z !== p), t = w && near(w.x, w.y, w.z + 0.3, 1.2, 1); if (t) list.push([t, { how: "port" }]); } cache.set(a, list); }
      for (const [b, r] of list) if (!from.has(b) && live(b) && wind(b) && !banned.has(bid(a, b))) { from.set(b, [a, r]); q.push(b); } }
  }
  const find = (e, up = 1.2) => { const z = e.z; for (const n of from.keys()) { if (n.plat) { for (const s of n.spots) if (e.x > s.x - 0.5 && e.x < s.x + s.w + 0.5 && e.y > s.y - 0.5 && e.y < s.y + s.d + 0.5 && z - s.z > -0.5 && z - s.z < 1.8 + (form ? 1 : 0)) return n; } else if (n.fan) { if (Math.hypot(n.x - e.x, n.y - e.y) < 1.2 && z < n.z + 1.2 && z > n.fan.z) return n; } else { const h = z - n.z, d = Math.hypot(n.x - e.x, n.y - e.y); if (h > -0.6 && (h < up ? d < 0.95 : h < up + 0.9 + (form ? 1 : 0) && d < 1.2)) return n; } } return null; };
  const path = (n) => { const l = []; while (from.get(n)) { const [a, r] = from.get(n); l.unshift([a, n, r]); n = a; } return l; };
  function settle() { for (let g = 0; g < 12; g++) { flood(); let more = false; for (const id of new Set(buttons.map((b) => b.id))) if (!flags.has(id) && buttons.filter((b) => b.id === id).every((b) => find(b))) { flags.add(id); for (const e of gates) if (e.id === id) e.box.off = true; more = true; } for (const k of keys) if (!flags.has(`key-${k.id}`) && find(k)) { flags.add(`key-${k.id}`); for (const d of doors) if (d.id === k.id) world.removeBox(d.box); more = true; } for (const e of lv.ents) if (e.kind === "arena" && !flags.has(e.id) && [...from.keys()].some((n) => !n.plat && n.x > e.x + 1 && n.x < e.x + e.w - 1 && n.y > e.y + 1 && n.y < e.y + e.d - 1)) { flags.add(e.id); for (const g of gates) if (g.id === e.id) g.box.off = true; more = true; } if (!more) return; version++; } }
  const out = { nodes: nodes.length, missing: [] }, goals = [["goal", lv.goal], ...lv.disks.map((d, i) => [`disk${i + 1}`, d]), ...lv.ents.filter((e) => ["portal", "check"].includes(e.kind)).map((e, i) => [`${e.kind}${i}`, e]), ...lv.ents.filter((e) => e.kind === "item").map((e) => [`${e.what}@${Math.floor(e.x)},${Math.floor(e.y)}`, e]), ...lv.ents.filter((e) => e.kind === "chest").map((e) => [`chest@${Math.floor(e.x)},${Math.floor(e.y)}`, e]), ...buttons.map((b) => [`button ${b.id}@${Math.floor(b.x)},${Math.floor(b.y)}`, b]), ...lv.secrets.map((q) => [`secret ${q.name}`, null, q])];
  settle(); const good = new Set();
  for (let round = 0; round < 60; round++) { let bad = 0; for (const [, e, q] of goals) { const n = e ? find(e) : [...from.keys()].find((v) => !v.plat && v.x > q.x && v.x < q.x + q.w && v.y > q.y && v.y < q.y + q.d); if (!n) continue; for (const [a, b, r] of path(n)) { const k = bid(a, b); if (good.has(k)) continue; if (play(a, b, r)) good.add(k); else { banned.add(k); bad++; } } } if (!bad) break; settle(); }
  out.ok = {}; for (const [name, e, q] of goals) { if (e === null && !q) { out.ok[name] = false; out.missing.push(name); continue; } const n = e ? find(e) : [...from.keys()].find((v) => !v.plat && v.x > q.x && v.x < q.x + q.w && v.y > q.y && v.y < q.y + q.d); out.ok[name] = !!n; if (!n) out.missing.push(name); }
  if (o.route) { const n = lv.goal && find(lv.goal); out.route = n ? path(n) : null; out.from = from; out.nodesAll = nodes; } out.reached = from.size; out.banned = banned.size;
  // Every enemy and pickup needs something under it
  out.odd = lv.ents.filter((e) => ["foe", "item", "chest", "crate", "check", "button", "spring", "disk", "sign", "pip"].includes(e.kind) && !(e.z > 0)).map((e) => `${e.kind} ${e.type || e.what || ""} at ${Math.floor(e.x)},${Math.floor(e.y)} has no floor`);
  for (const e of lv.ents) if (["foe", "crate", "chest", "check", "pip", "button", "spring", "goal", "port", "tesla", "vent"].includes(e.kind) && world.hits(e.x, e.y, e.z + 0.05, e.z + 0.6, 0.2) && !["tesla"].includes(e.kind)) out.odd.push(`${e.kind} ${e.type || ""} at ${Math.floor(e.x)},${Math.floor(e.y)} is inside something`);
  return out;
}
