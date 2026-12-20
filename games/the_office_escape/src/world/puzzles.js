/*
 * Puzzle templates. Each one locks a door and puts what opens it somewhere the player can
 * reach without passing that door. To add a puzzle, add a function to GATES.
 *
 * Lock types the door understands (src/world/doors.js):
 *   card  needs the item `needs`     form  needs the item `needs`
 *   code  a keypad, `code`           remote  opens when a puzzle room sets `flag`
 */
import { TEMPLATES } from "../data/templates.js";

export const CARD_COLORS = { yellow: "#ffb52e", red: "#e8404a", blue: "#3f8cff", green: "#35c46a" };
export const COMPUTER_COLORS = ["RED", "BLUE", "GREEN", "YELLOW"];
export const LEVER_POSITIONS = ["UP", "MIDDLE", "DOWN"];
const MEDIA = ["sticky", "whiteboard", "terminal", "document", "phone"];
const ORDINAL = ["first", "second", "third"];

/** Rooms reachable from the start without opening `blocked`. Locks already made count. */
function reachable(p, blocked) {
  const { world } = p;
  const seen = new Set([world.start]);
  const queue = [world.start];
  while (queue.length) {
    const n = queue.shift();
    for (const e of world.edges) {
      if (e === blocked || (e.a !== n && e.b !== n)) continue;
      const to = e.a === n ? e.b : e.a;
      if (!seen.has(to)) { seen.add(to); queue.push(to); }
    }
  }
  return [...seen].map((id) => world.nodes[id]);
}

/** Pick `count` different rooms for an item, preferring the floor the lock is on. */
function hide(p, edge, count, floor, avoid = []) {
  const ok = reachable(p, edge).filter((n) => !["start", "arcade", "elevator", "stairs", "hidden_floor"].includes(n.tpl) && !avoid.includes(n) && n.floor <= floor);
  const list = [];
  for (let i = 0; i < count; i++) {
    const rest = ok.filter((n) => !list.includes(n));
    if (!rest.length) throw new Error("Nowhere to hide an item");
    list.push(p.rng.weighted(rest, (n) => (n.floor === floor ? 5 : 1) * (TEMPLATES[n.tpl].hall ? 0.3 : 1) / (1 + n.items.length * 2)));
  }
  return list;
}

let clueId = 0;
function clue(p, node, text, about, media) {
  node.items.push({ kind: "clue", id: `clue${clueId++}`, medium: media || p.rng.pick(MEDIA), text, about });
}

/** Attach a puzzle room to a floor the player can already reach. */
function addRoom(p, tpl, floor) {
  const { builder: b, members } = p;
  const open = members[floor].filter((n) => b.free(n).length);
  const halls = open.filter((n) => TEMPLATES[n.tpl].hall);
  const from = p.rng.pick(halls.length ? halls : open);
  if (!from) throw new Error("No door left for a puzzle room");
  const room = b.add(tpl, floor);
  const edge = b.connect(from, room);
  return { room, edge };
}

const GATES = {
  /** Find a colored keycard. */
  card(p, g) {
    const color = p.rng.pick(Object.keys(CARD_COLORS).filter((c) => !p.usedCards?.includes(c)));
    (p.usedCards ||= []).push(color);
    const id = `card_${color}`;
    g.edge.lock = { type: "card", flag: `open_${g.edge.id}`, needs: id, color };
    const [home, hint] = hide(p, g.edge, 2, g.floor);
    home.items.push({ kind: "key", id, type: "keycard", color, label: `${color[0].toUpperCase()}${color.slice(1)} keycard` });
    clue(p, hint, `Lost: one ${color} keycard. Last seen behind Door ${doorTo(p, home)}. It opens Door ${g.edge.number}.`, "gate");
  },
  /** Find Form 27-B and feed it to the door. */
  form(p, g) {
    if (p.usedForm) return GATES.card(p, g);
    p.usedForm = true;
    g.edge.lock = { type: "form", flag: `open_${g.edge.id}`, needs: "form_27b" };
    const [home, hint] = hide(p, g.edge, 2, g.floor);
    home.items.push({ kind: "key", id: "form_27b", type: "form", label: "Form 27-B" });
    clue(p, hint, `Door ${g.edge.number} only opens for Form 27-B. Accounting left the last copy behind Door ${doorTo(p, home)}.`, "gate");
  },
  /** Start four old computers in the right order. */
  sequence(p, g) {
    if (p.usedSequence) return GATES.card(p, g);
    p.usedSequence = true;
    const { room, edge } = addRoom(p, "puzzle_computers", g.floor);
    const order = p.rng.shuffle([0, 1, 2, 3]);
    const flag = `open_${g.edge.id}`;
    room.puzzle = { type: "sequence", order, flag, edge: g.edge.id };
    g.edge.lock = { type: "remote", flag, puzzle: "sequence", room: room.id, roomDoor: edge.number };
    const [hint] = hide(p, g.edge, 1, g.floor, [room]);
    clue(p, hint, `IT says: boot the old computers behind Door ${edge.number} in this order: ${order.map((i) => COMPUTER_COLORS[i]).join(", ")}. It unlocks Door ${g.edge.number}.`, "gate");
  },
  /** Set three levers to match a memo. */
  levers(p, g) {
    if (p.usedLevers) return GATES.card(p, g);
    p.usedLevers = true;
    const { room, edge } = addRoom(p, "puzzle_levers", g.floor);
    const target = [p.rng.int(0, 2), p.rng.int(0, 2), p.rng.int(0, 2)];
    if (target.every((v) => v === 1)) target[0] = 0; // all levers start in the middle
    const flag = `open_${g.edge.id}`;
    room.puzzle = { type: "levers", target, flag, edge: g.edge.id };
    g.edge.lock = { type: "remote", flag, puzzle: "levers", room: room.id, roomDoor: edge.number };
    const [hint] = hide(p, g.edge, 1, g.floor, [room]);
    clue(p, hint, `Machine settings (Door ${edge.number}): red ${LEVER_POSITIONS[target[0]]}, blue ${LEVER_POSITIONS[target[1]]}, yellow ${LEVER_POSITIONS[target[2]]}. Opens Door ${g.edge.number}. Nobody knows what else it does.`, "gate");
  },
  /** The way up is behind a bookcase. A memo says which room it's in. */
  hidden(p, g) {
    const from = p.world.nodes[g.edge.a];
    if (g.edge.kind !== "door" || TEMPLATES[from.tpl].hall) return GATES[p.rng.pick(["card", "levers", "sequence"])](p, g);
    g.edge.kind = "secret";
    const [hint] = hide(p, g.edge, 1, g.floor, [from]);
    clue(p, hint, `Maintenance note: the bookcase behind Door ${doorTo(p, from)} isn't really a bookcase. The stairs are behind it.`, "gate");
  },
};

/** The number on the door that first leads into a room. */
function doorTo(p, node) {
  return (p.world.edges.find((e) => e.b === node.id) || p.world.edges.find((e) => e.a === node.id)).number;
}

export function makeGate(p, g) {
  const type = p.rng.weighted(Object.keys(GATES), (t) => ({ card: 3, form: 2, sequence: 2, levers: 2, hidden: 2 })[t]);
  GATES[type](p, g);
}

/** The last door: a keypad whose three digits are scattered over the building. */
export function makeArcadeLock(p, edge) {
  const digits = [p.rng.int(0, 9), p.rng.int(0, 9), p.rng.int(0, 9)];
  edge.lock = { type: "code", flag: `open_${edge.id}`, code: digits.join("") };
  const floor = p.floorCount - 1;
  const label = p.world.floors[floor].label;
  const homes = hide(p, edge, 4, floor);
  digits.forEach((d, i) => clue(p, homes[i], `${["Someone scratched this here:", "Found under a stapler:", "Reminder to self:"][i]} the ${ORDINAL[i]} number of the arcade code is ${d}.`, "code"));
  clue(p, homes[3], `There's an arcade in this building. Floor ${label}, Door ${edge.number}. HR denies everything.`, "arcade");
  const early = hide(p, edge, 1, 0);
  clue(p, early[0], `To escape, find the arcade and play the machine called THE OFFICE ESCAPE. Start by getting to Floor ${label}.`, "arcade", "whiteboard");
  // digits 0, 1 and 2, in order, for the keypad's memory and the hint system
  p.world.code = digits;
}

/** One dead-end room gets its own keycard and extra collectibles. Never needed to escape. */
export function makeOptionalLock(p) {
  const { world, rng } = p;
  const color = Object.keys(CARD_COLORS).find((c) => !p.usedCards?.includes(c));
  if (!color) return;
  const degree = (n) => n.doors.filter((d) => d >= 0).length;
  const options = world.nodes.filter((n) => degree(n) === 1 && ["funny", "spooky", "ordinary"].includes(TEMPLATES[n.tpl].cat) && !n.items.length && !TEMPLATES[n.tpl].child);
  if (!options.length) return;
  const room = rng.pick(options);
  const edge = world.edges[room.doors.find((d) => d >= 0)];
  if (edge.lock || edge.kind !== "door" || edge.a === world.start) return;
  const id = `card_${color}`;
  const [home] = hide(p, edge, 1, room.floor, [room]);
  edge.lock = { type: "card", flag: `open_${edge.id}`, needs: id, color, optional: true };
  home.items.push({ kind: "key", id, type: "keycard", color, label: `${color[0].toUpperCase()}${color.slice(1)} keycard` });
  room.bonus = true;
}
