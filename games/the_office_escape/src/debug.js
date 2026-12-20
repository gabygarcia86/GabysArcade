/*
 * Developer tools, loaded only with ?debug in the address. In the browser console:
 *   __office.showRoom("copy_room")     walk around in one room
 *   __office.look(x, y, z, tx, ty, tz) fixed camera;  __office.look() gives it back
 *   __office.solve("SEED")             play that building to the end without drawing it: every
 *                                      door, clue, lock and puzzle. Returns what went wrong.
 */
import { TEMPLATES } from "./data/templates.js";
import { slotsOf, generateWorld } from "./world/generator.js";

/** A tiny building: the room, with a corridor behind each of its doors. */
export function testBuilding(tpl, { seed = "TEST", items = true, event = null, puzzle = null } = {}) {
  const t = TEMPLATES[tpl], nodes = [{ id: 0, tpl, floor: 1, items: [], doors: [] }], edges = [];
  nodes[0].doors = slotsOf(nodes[0]).map(() => -1);
  if (event) nodes[0].event = event;
  const link = (a, sa, b, sb, kind = "door") => { const e = { id: edges.length, a: a.id, b: b.id, sa, sb, kind, number: String(201 + edges.length), lock: null }; edges.push(e); if (TEMPLATES[a.tpl] && a.doors[sa] !== undefined) a.doors[sa] = e.id; b.doors[sb] = e.id; return e; };
  const hall = (floor) => { const n = { id: nodes.length, tpl: "hall_short", floor, items: [], doors: [-1, -1, -1, -1, -1, -1] }; nodes.push(n); return n; };
  if (tpl === "elevator") { for (let f = 0; f < 3; f++) link(nodes[0], 0, hall(f), 0, "elevator"); nodes[0].doors[0] = -1; }
  else t.slots.slice(0, Math.max(t.max, tpl === "start" ? 4 : 1)).forEach((s, i) => link(nodes[0], i, hall(1), 0));
  if (t.child) { const n = { id: nodes.length, tpl: t.child.template, floor: 1, items: [], doors: [-1] }; nodes.push(n); link(nodes[0], t.slots.length, n, 0, "elevator"); }
  if (tpl === "puzzle_computers") nodes[0].puzzle = { type: "sequence", order: [2, 0, 3, 1], flag: "open_0", edge: 0 };
  if (tpl === "puzzle_levers") nodes[0].puzzle = { type: "levers", target: [0, 2, 1], flag: "open_0", edge: 0 };
  if (puzzle) nodes[0].puzzle = puzzle;
  if (items) nodes[0].items = [{ kind: "collectible", id: "c0", type: "mug" }, { kind: "collectible", id: "c1", type: "badge" }, { kind: "clue", id: "k0", medium: "sticky", about: "arcade", text: "The arcade is upstairs." }];
  return { seed, floors: [5, 6, 7].map((n, index) => ({ index, label: String(n) })), nodes, edges, start: 0, arcade: -1, arcadeEdge: 0, collectibles: 2, clueTotal: 1, code: [1, 2, 3], flags: {} };
}

const STILL = { look: { x: 0, y: 0 }, move: { x: 0, y: 0 } };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Plays a whole run the way a player has to: through the doors, with found keys and clues only. */
export async function solve(game, seed, { win = true } = {}) {
  const problems = [], ui = game.ui, { keypad, lift } = ui, started = performance.now();
  if (seed) { game.run = game.emptyRun(seed); game.build(generateWorld(seed)); game.begin(); }
  const { player, run } = game, world = game.world, data = world.data;
  let secs = 0, slowest = [0, ""];
  const step = (n = 1) => { for (let i = 0; i < n; i++) { player.vel.x = player.vel.z = 0; player.update(0.05, STILL); world.update(0.05); secs += 0.05; } };
  const label = (u) => (typeof u.label === "function" ? u.label() : u.label);
  const stand = (r, x, z, y = 0) => { const w = r.toWorld(x, y, z); player.pos.set(w.x, w.y, w.z); step(2); };
  ui.keypad = (o) => { const known = game.knownDigits(); if (known.join("") !== o.code) problems.push(`the clues say ${known.join("")}, the keypad wants ${o.code}`); o.done(); };
  let floorWanted = "";
  ui.lift = ({ floors }) => { const f = floors.find((x) => x.label === floorWanted); if (f) f.pick(); else problems.push(`no button for floor ${floorWanted}`); };

  const passable = (e, from) => e.b === from || !e.lock || run.flags.has(e.lock.flag) || (e.lock.needs && run.keys.has(e.lock.needs)) || (e.lock.type === "code" && game.knownDigits().every((d) => d !== null));
  const tidy = (r) => { // take and read everything in this room
    for (const u of r.uses.filter((x) => label(x) === "OPEN DRAWER" && (!x.when || x.when()))) u.on();
    step(8);
    for (const u of r.uses.filter((x) => x.item && (!x.when || x.when()))) {
      let ok = false;
      for (let a = 0; a < 6.28 && !ok; a += 0.4) for (const d of [0.5, 1, 1.5]) if (r.inside(u.x + Math.sin(a) * d, u.z + Math.cos(a) * d, 0.2) && r.reachable(u.x + Math.sin(a) * d, u.z + Math.cos(a) * d)) ok = true;
      if (!ok) problems.push(`${r.node.tpl} (room ${r.node.id}): can't reach "${label(u)}"`);
      u.on(); step();
    }
  };
  const puzzle = (r) => {
    const P = r.node.puzzle, e = data.edges[P.edge];
    if (!run.notes.some((n) => n.includes(`Door ${e.number}`))) return;
    const press = (text) => { const u = r.uses.find((x) => label(x).startsWith(text) && x.when()); if (u) u.on(); else problems.push(`${r.node.tpl}: nothing to press for ${text}`); step(4); };
    if (P.type === "sequence") P.order.forEach((i) => press(`START ${["RED", "BLUE", "GREEN", "YELLOW"][i]}`));
    else P.target.forEach((t, i) => { const n = ["RED", "BLUE", "YELLOW"][i]; for (let k = 0; k < 3 && !r.uses.some((x) => label(x) === `${n} LEVER: ${["UP", "MIDDLE", "DOWN"][t]}`); k++) press(`${n} LEVER`); });
    step(40);
    if (!run.flags.has(P.flag)) problems.push(`${r.node.tpl}: solved, but nothing opened`);
  };
  const cross = async (e) => {
    const r = world.current, target = world.other(e, r.node.id);
    if (r.node.tpl === "elevator" && r.doors[0].edge !== e) {
      floorWanted = data.floors[data.nodes[target].floor].label; stand(r, 0.4, 0.3);
      r.uses.find((u) => label(u) === "CHOOSE FLOOR").on();
      for (let i = 0; i < 600 && r.doors[0].edge !== e; i++) step();
    }
    const d = r.doors.find((x) => x.edge === e);
    if (!d) { problems.push(`${r.node.tpl}: door ${e.number} is missing`); return false; }
    stand(r, d.x + d.nx * 0.7, d.z + d.nz * 0.7, d.y);
    for (let i = 0; i < 1200 && e.open < 1; i++) { if (i % 20 === 0) { stand(r, d.x + d.nx * 0.7, d.z + d.nz * 0.7, d.y); if (e.goal !== 1) world.use(r, d); if (e.lock?.type === "code") await sleep(400); } step(); }
    if (e.open < 1) { problems.push(`${r.node.tpl}: door ${e.number} never opened (${r.sealed || "no reason"})`); return false; }
    const out = r.turn({ x: -d.nx, y: 0, z: -d.nz });
    const mid = r.toWorld(d.x, 0, d.z);
    for (let i = 0, after = 0; i < 60 && after < 8; i++) { // walk forward, and steer back to the middle if somebody bumps into us
      const off = (player.pos.x - mid.x) * out.z - (player.pos.z - mid.z) * out.x, fix = Math.max(-0.06, Math.min(0.06, off));
      player.pos.x += out.x * 0.1 - out.z * fix; player.pos.z += out.z * 0.1 + out.x * fix; step(); if (world.current.node.id === target) after++;
    }
    if (world.current.node.id !== target) { const p = r.p; problems.push(`stuck in the door from ${r.node.tpl} to ${data.nodes[target].tpl} at ${p.x.toFixed(2)}, ${p.z.toFixed(2)}`); world.teleport(target); }
    if (Math.abs(world.current.p.y - (world.current.doors.find((x) => x.edge === e)?.y || 0)) > 0.4) problems.push(`wrong height ${world.current.p.y.toFixed(2)} entering ${world.current.node.tpl}`);
    return true;
  };
  const seen = new Set();
  for (let guard = 0; guard < 400; guard++) {
    const r = world.current, n = r.node;
    if (!seen.has(n.id)) { seen.add(n.id); const t = performance.now(); for (const d of r.doors) if (!r.reachable(d.x + d.nx * 0.55, d.z + d.nz * 0.55) && n.tpl !== "stairs") problems.push(`${n.tpl} (room ${n.id}): door ${d.edge?.number} is blocked`); tidy(r); if (performance.now() - t > slowest[0]) slowest = [Math.round(performance.now() - t), n.tpl]; await sleep(0); }
    if (n.puzzle && !run.flags.has(n.puzzle.flag)) puzzle(r);
    if (n.id === data.arcade) break;
    // the nearest room worth a visit; the arcade comes last
    const from = new Map([[n.id, null]]), queue = [n.id]; let goal = -1, last = -1;
    while (queue.length) {
      const at = queue.shift(), node = data.nodes[at];
      const wants = at !== n.id && (!seen.has(at) || (node.puzzle && !run.flags.has(node.puzzle.flag) && run.notes.some((x) => x.includes(`Door ${data.edges[node.puzzle.edge].number}`))));
      if (wants) { if (at === data.arcade) last = at; else { goal = at; break; } }
      for (const e of data.edges) if ((e.a === at || e.b === at) && passable(e, at)) { const to = world.other(e, at); if (!from.has(to)) { from.set(to, e); queue.push(to); } }
    }
    if (goal < 0) goal = last;
    if (goal < 0) { problems.push(`nowhere left to go from ${n.tpl}; seen ${seen.size} of ${data.nodes.length}`); break; }
    let e = null; for (let at = goal; at !== n.id;) { e = from.get(at); at = world.other(e, at); }
    if (!(await cross(e))) break;
  }
  Object.assign(ui, { keypad, lift });
  const r = world.current, arcade = r.node.id === data.arcade;
  if (win && arcade) { stand(r, 0, -5.2); r.uses.find((u) => label(u) === "PLAY THE OFFICE ESCAPE").on(); }
  return { seed: data.seed, floors: data.floors.length, rooms: `${seen.size}/${data.nodes.length}`, collected: `${run.collected.size}/${data.collectibles}`, clues: `${run.clues.size}/${data.clueTotal}`, arcade, phase: game.phase, gameSeconds: Math.round(secs), ms: Math.round(performance.now() - started), slowest, problems };
}

export function install(game) {
  game.solve = (seed, opts) => solve(game, seed, opts);
  const { player, gfx } = game;
  let fly = null;
  const update = player.update.bind(player);
  player.update = (dt, input) => {
    update(dt, input);
    if (!fly) return;
    const w = game.world.current.toWorld(fly[0], fly[1], fly[2]), t = game.world.current.toWorld(fly[3], fly[4], fly[5]);
    gfx.camera.position.set(w.x, w.y, w.z); gfx.camera.lookAt(t.x, t.y, t.z);
  };
  game.look = (...a) => { fly = a.length ? a : null; };
  game.showRoom = (tpl, opts) => {
    fly = null;
    const t = performance.now();
    game.run = game.emptyRun("TEST");
    game.build(testBuilding(tpl, opts));
    game.begin();
    const r = game.world.current;
    const blocked = r.doors.filter((d) => !r.reachable(d.x + d.nx * 0.55, d.z + d.nz * 0.55)).map((d) => d.wall);
    return { ms: Math.round(performance.now() - t), doors: r.doors.length, props: r.props.length, meshes: r.group.children.length, lamps: r.lamps.length, blocked };
  };
  game.lookFromCorner = (k = 1) => { const r = game.world.current; game.look(r.hw * 0.86 * k, Math.min(2.5, r.H - 0.4), r.hd * 0.86, -r.hw * 0.4 * k, 0.4, -r.hd * 0.4); };
  const render = gfx.render.bind(gfx), info = gfx.renderer.info;
  info.autoReset = false;
  gfx.render = (p) => { info.reset(); render(p); game.lastInfo = { calls: info.render.calls, tris: info.render.triangles }; };
  window.__office = game;
}
