/*
 * Explores a level with the game's real physics and reports everything the player can reach.
 * It plays without upgrades, without being hurt and without using damage as a boost, so whatever
 * it reaches, a player with the basic moves can reach too.
 */
import { TileMap, T, newBody, stepPlayer, touchesDeadly, overlap, PLAYER_H, PLAYER_W } from "../js/physics.js";
import { environment } from "../js/motion.js";

const CYCLE = 480;
// Macros: [direction, frames of run-up, frames the jump is held, direction in the air, frame of a mid-air change, new direction]
const MACROS = [];
for (const d of [-1, 1]) {
  MACROS.push([d, 10, 0, d, 0, 0], [d, 40, 0, d, 0, 0], [d, 10, 0, 0, 0, 0], [d, 24, 0, -d, 0, 0]);
  for (const run of [0, 7, 16]) for (const hold of [3, 12, 30]) MACROS.push([d, run, hold, d, 0, 0]);
  MACROS.push([d, 0, 30, d, 14, 0], [d, 7, 30, d, 22, -d], [d, 0, 30, 0, 18, d], [d, 0, 30, d, 26, -d], [d, 0, 30, 0, 30, d]);
}
MACROS.push([0, 0, 30, 0, 0, 0], [0, 0, 10, 0, 0, 0], ["drop"], ["up"], ["down"], ["wait", 40], ["wait", 120]);

// Ride a fan or a stream for a while, then steer out of it
const FAN_MACROS = [];
for (const d of [-1, 1]) for (const run of [7, 16, 30]) for (const wait of [30, 80, 150]) for (const nd of [-1, 1]) FAN_MACROS.push([d, run, 0, 0, wait, nd]);
for (const wait of [30, 80, 150]) for (const nd of [-1, 1]) FAN_MACROS.push([0, 0, 12, 0, wait, nd]);

export function solve(level, { maxNodes = 60000, seconds = 45, traps = false } = {}) {
  const deadline = Date.now() + seconds * 1000;
  let timedOut = false;
  const marks = [];
  level.objects.forEach((o, i) => {
    const std = (w, h) => ({ x: o.x * T + 8 - w / 2, y: o.y * T - h, w, h });
    if (o.t === "disk") marks.push({ i, key: `disk ${o.n + 1}`, must: true, box: { x: o.x * T, y: o.y * T, w: 16, h: 16 } });
    if (o.t === "goal") marks.push({ i, key: "goal", must: true, box: std(16, 40) });
    if (o.t === "bonus_door" || o.t === "warp_door") marks.push({ i, key: o.t, must: true, box: std(16, 30) });
    if (o.t === "checkpoint") marks.push({ i, key: `checkpoint ${o.x}`, must: true, box: std(20, 32) });
    if (o.t === "secret") marks.push({ i, key: `secret ${o.x},${o.y}`, must: true, box: { x: o.x * T, y: o.y * T, w: o.w * T, h: o.h * T } });
    if (o.t === "item") marks.push({ i, key: `item ${o.kind} ${o.x},${o.y}`, must: o.kind !== "byte", soft: o.kind === "byte", box: { x: o.x * T, y: o.y * T, w: 16, h: 16 } });
  });
  const got = new Map(), switches = level.objects.map((o, i) => ({ o, i })).filter((s) => s.o.t === "switch"), doors = level.objects.filter((o) => o.t === "door");
  const toggles = level.phaseMode === "switch";
  let flip = false, onSwitch = -1;
  const pressed = new Set(), dynamic = level.objects.some((o) => ["platform", "crusher"].includes(o.t)) || level.rows.some((r) => /[ab]/.test(r));
  const needs = {};
  for (const o of level.objects) if (o.t === "gate") needs[o.group] = o.need || 1;
  const state = { open: {}, switched: false };
  const open = () => { const n = {}; for (const i of pressed) n[level.objects[i].group] = (n[level.objects[i].group] || 0) + 1; for (const g in n) state.open[g] = n[g] >= (needs[g] || 1); };
  let nodes = [], seen = new Map(), route = null, broken = false, steps = 0;
  const map = () => { const m = new TileMap(broken ? level.rows.map((r) => r.replace(/[BDC]/g, ".")) : level.rows); m.phaseMode = level.phaseMode || "time"; return m; };
  let M = map();
  // The environment repeats every CYCLE frames when all periods divide it
  let cache = new Map();
  const envAt = (t) => { const k = dynamic ? t % CYCLE : 0; let e = cache.get(k); if (!e) cache.set(k, (e = environment(level, M, k, state))); M.time = k; return e; };
  // Tiles that something timed can touch. A move that never enters one gives the same result at any time.
  const mask = new Uint8Array(level.w * level.h);
  const mark = (x, y, w, h) => { for (let j = Math.floor(y) - 1; j <= y + h + 1; j++) for (let i = Math.floor(x) - 1; i <= x + w + 1; i++) if (i >= 0 && j >= 0 && i < level.w && j < level.h) mask[j * level.w + i] = 1; };
  for (const o of level.objects) {
    if (o.t === "platform") o.mode === "circle" ? mark(o.x - o.r, o.y - o.r - 1, o.r * 2 + o.w, o.r * 2 + 1) : mark(o.x + Math.min(0, o.dx), o.y + Math.min(0, o.dy) - 1, Math.abs(o.dx) + o.w, Math.abs(o.dy) + 1);
    if (o.t === "crusher") mark(o.x, o.y - 1, 1, o.drop + 1);
  }
  if (level.phaseMode !== "switch") level.rows.forEach((r, y) => [...r].forEach((ch, x) => (ch === "a" || ch === "b") && mark(x, y - 1, 0, 1)));
  let met = false;
  const edges = [];
  let legStart = 0;
  const fans = level.objects.filter((o) => o.t === "fan" || (o.t === "stream" && o.fy)).map((o) => [o.x - 7, o.x + (o.w || 2) + 7, o.t === "fan" ? o.y - o.h - 2 : o.y - 2, o.t === "fan" ? o.y + 4 : o.y + o.h + 4]);
  const nearFan = (p) => fans.some(([a, b, c, d]) => p.x / T > a && p.x / T < b && p.y / T > c && p.y / T < d);
  const bins = new Map();
  for (const m of marks) for (let b = Math.floor((m.box.x - 12) / 64); b <= Math.floor((m.box.x + m.box.w) / 64); b++) { if (!bins.has(b)) bins.set(b, []); bins.get(b).push(m); }
  const keyOf = (p, t) => {
    const plat = p.on && level.objects[p.on.id].t === "platform";
    if (plat) return `${flip ? "f" : ""}m${p.on.id}:${Math.round((p.x - p.on.x) / 12)}:${Math.floor((t % CYCLE) / 24)}`;
    const col = Math.floor((p.x + 6) / T), under = level.rows[Math.floor((p.y + p.h + 1) / T)]?.[col];
    const timed = level.phaseMode !== "switch" && (under === "a" || under === "b") ? ":" + Math.floor((t % CYCLE) / 24) : "";
    return `${flip ? "f" : ""}${p.climbing ? "c" : ""}${Math.round(p.x / 10)}:${Math.round(p.y / 4)}${timed}`;
  };
  function add(p, t, from, macro, t0) {
    const k = keyOf(p, t);
    if (traps && from) edges.push([from.key, k]);
    if (seen.has(k)) return;
    const n = { key: k, p: { ...p }, flip, t: t % CYCLE, from, macro, t0, broken, free: !(p.on && level.objects[p.on.id].t === "platform") && !k.endsWith("x") && k.split(":").length < 3 };
    seen.set(k, n);
    nodes.push(n);
  }
  const goalBox = marks.find((m) => m.key === "goal")?.box, finishers = new Set();
  function touch(p, node, macro, frames) {
    if (traps && goalBox && overlap(p, goalBox)) finishers.add(node.key);
    const near = bins.get(Math.floor(p.x / 64));
    if (near) for (const m of near) if (!got.has(m.key) && overlap(p, m.box)) { got.set(m.key, { node, macro, frames, t0: legStart, broken }); if (m.key === "goal") route = { node, macro, frames }; }
    if (toggles) {
      const now = switches.findIndex((s) => overlap(p, { x: s.o.x * T, y: s.o.y * T - 12, w: 16, h: 12 }));
      if (now >= 0 && now !== onSwitch) flip = !flip;
      onSwitch = now;
      return false;
    }
    for (const s of switches) if (!pressed.has(s.i) && overlap(p, { x: s.o.x * T, y: s.o.y * T - 12, w: 16, h: 12 })) { pressed.add(s.i); return true; }
    return false;
  }
  // Runs one macro from a node. Returns true when a switch changed the level.
  function run(node, t0, m) {
    const p = { ...node.p, on: node.p.on }, kind = m[0];
    legStart = t0;
    let t = t0, air = 0, left = false;
    flip = node.flip;
    onSwitch = toggles ? switches.findIndex((s) => overlap(p, { x: s.o.x * T, y: s.o.y * T - 12, w: 16, h: 12 })) : -1;
    for (let f = 0; f < 420; f++) {
      const i = { x: 0, jump: false, jumpP: false, up: false, down: false };
      if (kind === "drop") { i.down = f < 3; i.jumpP = f === 1; }
      else if (kind === "up") i.up = true;
      else if (kind === "down") i.down = true;
      else if (kind !== "wait") {
        const [d, runup, hold, ad, change, nd] = m;
        if (f < runup) i.x = d;
        else if (hold || !p.ground) {
          const af = f - runup;
          i.jumpP = !!hold && af === 0;
          i.jump = !!hold && af < hold;
          i.x = change && af > change ? nd : ad;
          if (!hold && f < runup + 2) i.x = d;
          if (left && p.ground) i.x = 0;
        }
      }
      const env = envAt(t);
      if (toggles) M.switched = flip;
      if (p.on) { const q = env.plats.find((x) => x.id === p.on.id); if (q) p.on = q; }
      stepPlayer(p, i, env);
      steps++; t++;
      if (dynamic && !met) { const a = Math.floor((p.x + 6) / T), b = Math.floor((p.y + 11) / T); if (b >= 0 && b < level.h && mask[b * level.w + a]) met = true; }
      if (p.y > level.h * T + 8 || touchesDeadly(p, M)) return false;
      // Caught inside something that became solid, or pushed through the floor
      if (M.solid(Math.floor((p.x + 6) / T), Math.floor((p.y + 11) / T))) return false;
      // Being pushed into a wall by a crusher counts as a death
      if (env.boxes.some((b) => b.crusher && overlap(p, { x: b.x + 2, y: b.y + 2, w: b.w - 4, h: b.h - 3 }))) return false;
      if (touch(p, node, m, f)) { add(p, t, node, [...m, "@", f], t0); return true; }
      if (p.climbing && f % 12 === 11) { add(p, t, node, [...m, "@", f], t0); if (f > 200) return false; continue; }
      if (!p.ground) { left = true; air++; continue; }
      const moving = kind === "wait" ? f < m[1] : typeof kind === "number" ? f < m[1] : false;
      if (kind === "up" && f > 6 && !p.climbing) { add(p, t, node, [...m, "@", f], t0); return false; }
      if (kind === "wait" && f % 24 === 23) add(p, t, node, [...m, "@", f], t0);
      if (!moving && Math.abs(p.vx) < 0.05 && (left || f > 2)) {
        add(p, t, node, [...m, "@", f], t0);
        for (const d of doors) if (overlap(p, { x: d.x * T, y: d.y * T - 30, w: 16, h: 30 })) { const q = newBody(d.to[0] * T + 2, d.to[1] * T - PLAYER_H); q.ground = true; add(q, t, node, [...m, "@", f, "door"], t0); }
        return false;
      }
    }
    return false;
  }
  function search() {
    for (let k = 0; k < nodes.length; k++) {
      if (nodes.length > maxNodes || Date.now() > deadline) { timedOut = true; return false; }
      if (!traps && got.size === marks.length) return false;
      const n = nodes[k];
      const list = nearFan(n.p) ? [...MACROS, ...FAN_MACROS] : MACROS;
      for (const m of list) {
        met = false;
        if (run(n, n.free ? 0 : n.t, m)) return true;
        if (n.free && met) for (const t of [60, 120, 180, 240, 300, 360, 420]) if (run(n, t, m)) return true;
      }
    }
    return false;
  }
  const s = newBody(level.start[0] * T + 2, level.start[1] * T - PLAYER_H);
  s.ground = true;
  // Explore; a pressed switch or broken blocks change the level, so explore again from there
  add(s, 0, null, null);
  for (let round = 0; round < 40; round++) {
    const changed = search();
    if (timedOut || (!traps && got.size === marks.length)) break;
    if (changed) open();
    else if (!broken) broken = true;
    else break;
    M = map();
    cache = new Map();
    const old = nodes;
    seen = new Map();
    nodes = [];
    for (const n of old) { flip = n.flip; const k = keyOf(n.p, n.t); if (!seen.has(k)) { seen.set(k, n); nodes.push(n); } }
  }
  const missing = marks.filter((m) => m.must && !got.has(m.key)).map((m) => m.key), softMissing = marks.filter((m) => m.soft && !got.has(m.key));
  // Places the player can stand in but not leave: no chain of moves leads from there to the goal
  let stuck = [];
  if (traps && route) {
    const back = new Map(), good = new Set(finishers), todo = [...finishers];
    for (const [a, b] of edges) { if (!back.has(b)) back.set(b, []); back.get(b).push(a); }
    while (todo.length) for (const a of back.get(todo.pop()) || []) if (!good.has(a)) { good.add(a); todo.push(a); }
    const goalX = level.objects.find((o) => o.t === "goal").x;
    stuck = [...new Set(nodes.filter((n) => !good.has(n.key) && n.p.x / T < goalX - 3).map((n) => `${Math.round(n.p.x / T / 3) * 3},${Math.round((n.p.y + PLAYER_H) / T)}`))];
  }
  // How far right the search got, to find where a level is blocked
  const far = Math.max(...nodes.map((n) => n.p.x / T));
  return { ok: missing.length === 0, timedOut, missing, softMissing: softMissing.map((m) => m.key), nodes: nodes.length, steps, far: Math.round(far), route, pressed: pressed.size, reach: nodes, stuck, got, broken };
}
