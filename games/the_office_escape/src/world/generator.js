/*
 * Builds the office as a graph: rooms are nodes, doors are edges. Pure logic, no three.js.
 *
 * A room has no fixed place in space. When a door opens, the room behind it is set down on
 * the other side of that door, so any room can connect to any other room on any floor, and
 * a door always leads to the same place (see world.js).
 *
 *   node  { id, tpl, floor, doors: [edgeId per slot], items: [], extraSlot }
 *   edge  { id, a, b, sa, sb, kind, number, lock }
 *         kind: door, secret (behind a bookcase) or elevator
 *         lock: null or { type, flag, ... }; the door opens once `flag` is set
 */
import { Rng } from "../core/rng.js";
import { TEMPLATES, HALLS, idsOf } from "../data/templates.js";
import { makeGate, makeArcadeLock, makeOptionalLock } from "./puzzles.js";
import { validate } from "./validate.js";

export const DEFAULT_CONFIG = {
  floors: [3, 5], // fewest and most floors
  rooms: [18, 28], // rooms per run, not counting corridors, stairs and elevators
  gateChance: 0.65, // how often the way to the next floor is locked
  loopsPerFloor: [1, 3],
  secrets: [1, 3],
  collectibles: [16, 24],
};

export const COLLECTIBLE_TYPES = ["badge", "paperclip", "mug", "document"];

const FUNNY = idsOf("funny");
const SPOOKY = idsOf("spooky");
const ORDINARY = idsOf("ordinary");

export function slotsOf(node) {
  const t = TEMPLATES[node.tpl];
  return t.child ? [...t.slots, t.child.slot] : t.slots;
}

class Builder {
  constructor(seed, cfg) {
    this.rng = new Rng(seed);
    this.cfg = cfg;
    this.nodes = [];
    this.edges = [];
    this.usedNumbers = new Set();
    this.used = new Set();
  }

  add(tpl, floor) {
    const node = { id: this.nodes.length, tpl, floor, doors: [], items: [] };
    node.doors = slotsOf(node).map(() => -1);
    this.nodes.push(node);
    this.used.add(tpl);
    return node;
  }

  /** Free door positions, the entrance first. Slots kept for a hidden child are left out. */
  free(node) {
    const t = TEMPLATES[node.tpl];
    if (node.tpl === "elevator") return [0];
    const used = node.doors.filter((d) => d >= 0).length;
    if (used >= t.max) return [];
    return t.slots.map((_, i) => i).filter((i) => node.doors[i] < 0);
  }

  number() {
    let n;
    do n = this.rng.int(101, 999); while (this.usedNumbers.has(n));
    this.usedNumbers.add(n);
    return n;
  }

  connect(a, b, opts = {}) {
    const pickSlot = (node, fixed) => {
      if (fixed !== undefined) return fixed;
      const f = this.free(node);
      if (!f.length) throw new Error(`No free door in ${node.tpl}`);
      // rooms are composed to be seen from their entrance, so use that one first
      return f[0] === 0 && !TEMPLATES[node.tpl].hall ? 0 : this.rng.pick(f);
    };
    const sa = pickSlot(a, opts.sa);
    const sb = pickSlot(b, opts.sb);
    const edge = { id: this.edges.length, a: a.id, b: b.id, sa, sb, kind: opts.kind || "door", number: this.number(), lock: null };
    this.edges.push(edge);
    if (a.tpl !== "elevator") a.doors[sa] = edge.id;
    if (b.tpl !== "elevator") b.doors[sb] = edge.id;
    return edge;
  }

  pickRoom() {
    const r = this.rng;
    const roll = r.next();
    let pool = roll < 0.46 ? FUNNY : roll < 0.84 ? SPOOKY : ORDINARY;
    let options = pool.filter((id) => !this.used.has(id));
    if (!options.length) options = ORDINARY;
    return r.weighted(options, (id) => TEMPLATES[id].w);
  }
}

/** Breadth-first distances from a node, ignoring locks. */
export function distances(world, from) {
  const dist = new Array(world.nodes.length).fill(Infinity);
  dist[from] = 0;
  const queue = [from];
  const adj = adjacency(world);
  while (queue.length) {
    const n = queue.shift();
    for (const { to } of adj[n]) if (dist[to] === Infinity) { dist[to] = dist[n] + 1; queue.push(to); }
  }
  return dist;
}

export function adjacency(world) {
  const adj = world.nodes.map(() => []);
  for (const e of world.edges) {
    adj[e.a].push({ to: e.b, edge: e });
    adj[e.b].push({ to: e.a, edge: e });
  }
  return adj;
}

function attempt(seed, cfg) {
  const b = new Builder(seed, cfg);
  const r = b.rng;
  const floorCount = r.int(...cfg.floors);
  const firstLabel = r.int(3, 9);
  const floors = Array.from({ length: floorCount }, (_, i) => ({ index: i, label: String(firstLabel + i) }));

  // 1. the fixed starting room
  const start = b.add("start", 0);

  // 2. corridors on every floor, joined in a chain
  const halls = floors.map((f) => {
    const n = f.index === 0 ? 2 : r.int(1, 2);
    const list = [];
    for (let i = 0; i < n; i++) list.push(b.add(r.weighted(HALLS, (id) => TEMPLATES[id].hall), f.index));
    return list;
  });
  halls.forEach((list, f) => { if (f > 0) for (let i = 1; i < list.length; i++) b.connect(list[i - 1], list[i]); });

  // 3. the ways up: stairs and elevators
  const connectors = [];
  for (let f = 0; f < floorCount - 1; f++) {
    const tpl = f === 0 && floorCount > 2 ? r.pick(["stairs", "elevator"]) : connectors.length && connectors[0].node.tpl === "stairs" ? "elevator" : r.pick(["stairs", "elevator"]);
    connectors.push({ node: b.add(tpl, f), floor: f });
  }

  // 4. hang rooms off corridors and off other rooms
  const total = r.int(...cfg.rooms);
  const perFloor = floors.map(() => Math.floor(total / floorCount));
  for (let i = 0; i < total - perFloor.reduce((x, y) => x + y, 0); i++) perFloor[i % floorCount]++;

  // all four exits of the starting room: two corridors and two rooms
  const exits = r.shuffle([0, 1, 2, 3]);
  b.connect(start, halls[0][0], { sa: exits[0] });
  b.connect(start, halls[0][1], { sa: exits[1] });

  const members = floors.map((f) => [...halls[f.index]]);
  const spareDoors = (f) => members[f].reduce((sum, n) => sum + b.free(n).length, 0);
  for (const f of floors) {
    for (let i = 0; i < perFloor[f.index]; i++) {
      const room = b.add(b.pickRoom(), f.index);
      if (f.index === 0 && i < 2) b.connect(start, room, { sa: exits[2 + i] });
      else {
        // leave room for the connector, the arcade and gates
        const open = members[f.index].filter((n) => b.free(n).length);
        const hallsOpen = open.filter((n) => TEMPLATES[n.tpl].hall);
        const others = open.filter((n) => !TEMPLATES[n.tpl].hall);
        const from = hallsOpen.length && (r.chance(0.58) || !others.length) ? r.pick(hallsOpen) : r.pick(others.length ? others : open);
        if (!from) throw new Error("No free door on the floor");
        b.connect(from, room);
      }
      members[f.index].push(room);
      const child = TEMPLATES[room.tpl].child;
      if (child) {
        const hidden = b.add(child.template, f.index);
        b.connect(room, hidden, { sa: TEMPLATES[room.tpl].slots.length, sb: 0, kind: "elevator" });
      }
    }
    if (spareDoors(f.index) < 3) throw new Error("Floor is too full");
  }

  // 5. join the floors: each connector starts far from where the player arrives
  const world = { seed, floors, nodes: b.nodes, edges: b.edges, start: start.id, flags: {} };
  const farFrom = (f, origin, count = 3) => {
    const dist = distances(world, origin);
    return members[f].filter((n) => b.free(n).length && dist[n.id] < Infinity).sort((x, y) => dist[y.id] - dist[x.id]).slice(0, count);
  };
  let arrival = start;
  for (const c of connectors) {
    const from = r.pick(farFrom(c.floor, arrival.id));
    const to = r.pick(halls[c.floor + 1].filter((n) => b.free(n).length));
    if (!from || !to) throw new Error("No place for the way up");
    const kind = c.node.tpl === "elevator" ? "elevator" : "door";
    c.lower = b.connect(from, c.node, { kind, sb: 0 });
    c.upper = b.connect(c.node, to, { kind, sa: c.node.tpl === "elevator" ? 0 : 1 });
    arrival = to;
  }

  // 6. the arcade, behind the farthest door of the last floor
  const last = floorCount - 1;
  const before = r.pick(farFrom(last, arrival.id, 2));
  const arcade = b.add("arcade", last);
  world.arcade = arcade.id;
  world.arcadeEdge = b.connect(before, arcade, { sb: 0 }).id;

  // 7. locks on the way, then loops and secrets that never bypass them
  const gates = connectors.map((c, i) => ({ floor: c.floor, edge: c.lower, locked: r.chance(cfg.gateChance) || (i === connectors.length - 1 && !connectors.some((x) => x.gated)), c }));
  const puzzle = { builder: b, world, members, floorCount, rng: r };
  for (const g of gates) {
    if (!g.locked) continue;
    g.c.gated = true;
    makeGate(puzzle, g);
  }
  makeArcadeLock(puzzle, b.edges[world.arcadeEdge]);

  for (const f of floors) {
    let loops = r.int(...cfg.loopsPerFloor);
    for (let tries = 0; loops > 0 && tries < 20; tries++) {
      const open = members[f.index].filter((n) => b.free(n).length);
      if (open.length < 2) break;
      const x = r.pick(open);
      const y = r.pick(open.filter((n) => n !== x && !b.edges.some((e) => (e.a === n.id && e.b === x.id) || (e.b === n.id && e.a === x.id))) || []);
      if (!y) continue;
      b.connect(x, y);
      loops--;
    }
  }
  let secrets = r.int(...cfg.secrets);
  for (let tries = 0; secrets > 0 && tries < 20; tries++) {
    // a secret passage may skip an unlocked floor, but not a locked one
    const reach = r.int(0, floorCount - 1);
    const next = connectors[reach] && !connectors[reach].gated && r.chance(0.6) ? reach + 1 : reach;
    const x = r.pick(members[reach].filter((n) => b.free(n).length && !TEMPLATES[n.tpl].hall));
    const y = r.pick(members[next].filter((n) => b.free(n).length && n !== x && !b.edges.some((e) => x && ((e.a === n.id && e.b === x.id) || (e.b === n.id && e.a === x.id)))));
    if (!x || !y) continue;
    b.connect(x, y, { kind: "secret" });
    secrets--;
  }
  makeOptionalLock(puzzle);

  // 8. collectibles: a few in many rooms, more in locked and hidden ones
  const count = r.int(...cfg.collectibles);
  const homes = b.nodes.filter((n) => !["start", "arcade", "elevator", "stairs"].includes(n.tpl));
  for (let i = 0; i < count; i++) {
    const home = r.weighted(homes, (n) => {
      const have = n.items.filter((it) => it.kind === "collectible").length;
      const rich = n.bonus ? 5 : n.tpl === "hidden_floor" ? 4 : TEMPLATES[n.tpl].hall ? 0.5 : 1;
      return rich / (1 + have * 3);
    });
    home.items.push({ kind: "collectible", id: `c${i}`, type: COLLECTIBLE_TYPES[i % COLLECTIBLE_TYPES.length] });
  }
  world.collectibles = count;

  // 9. small surprises
  for (const n of b.nodes) {
    if (TEMPLATES[n.tpl].hall && r.chance(0.5)) n.event = r.pick(["flicker", "paper_chase", "ghost_peek", "chicken", "announcement", "box_follow"]);
  }
  return world;
}

/** Generates a building, retrying with derived seeds until the solver can finish it. */
export function generateWorld(seed, config = {}) {
  const cfg = { ...DEFAULT_CONFIG, ...config };
  for (let i = 0; i < 60; i++) {
    let world;
    try {
      world = attempt(i ? `${seed}#${i}` : seed, cfg);
    } catch (error) {
      continue; // ran out of doors somewhere: try the next layout
    }
    const result = validate(world);
    if (result.ok) {
      world.seed = seed;
      world.attempts = i + 1;
      world.clueTotal = world.nodes.reduce((sum, n) => sum + n.items.filter((it) => it.kind === "clue").length, 0);
      return world;
    }
  }
  throw new Error(`Could not build an office for seed ${seed}`);
}
