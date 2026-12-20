/*
 * Plays a generated building on paper: walk everywhere, pick up every key and clue, open
 * what that opens, repeat. A run only starts when this reaches the arcade, so a lock can
 * never hide its own key.
 */
import { TEMPLATES } from "../data/templates.js";

export function solve(world) {
  const seen = new Set([world.start]);
  const items = new Set();
  const flags = new Set();
  const codeClues = world.nodes.flatMap((n) => n.items.filter((i) => i.kind === "clue" && i.about === "code").map((i) => i.id));
  let changed = true;
  while (changed) {
    changed = false;
    for (const id of seen) {
      const node = world.nodes[id];
      for (const it of node.items) if (it.kind !== "collectible" && !items.has(it.id)) { items.add(it.id); changed = true; }
      if (node.puzzle && !flags.has(node.puzzle.flag)) {
        // solvable once its memo has been read
        const memo = world.nodes.some((n) => seen.has(n.id) && n.items.some((i) => i.kind === "clue" && i.about === "gate" && i.text.includes(`Door ${world.edges[node.doors.find((d) => d >= 0)].number}`)));
        if (memo) { flags.add(node.puzzle.flag); changed = true; }
      }
    }
    for (const e of world.edges) {
      const inA = seen.has(e.a), inB = seen.has(e.b);
      if (inA === inB) continue;
      const l = e.lock;
      const open = !l || (l.type === "code" ? codeClues.every((c) => items.has(c)) : l.type === "remote" ? flags.has(l.flag) : items.has(l.needs));
      if (open) { seen.add(inA ? e.b : e.a); changed = true; }
    }
  }
  return seen;
}

export function validate(world) {
  const problems = [];
  const seen = solve(world);
  if (!seen.has(world.arcade)) problems.push("the arcade cannot be reached");
  if (seen.size !== world.nodes.length) problems.push(`${world.nodes.length - seen.size} rooms cannot be reached`);
  const start = world.nodes[world.start];
  if (start.doors.filter((d) => d >= 0).length !== 4) problems.push("the starting room needs four exits");
  for (const d of start.doors) if (d >= 0 && world.edges[d].lock) problems.push("an exit of the starting room is locked");
  for (const n of world.nodes) {
    n.doors.forEach((d, slot) => {
      if (d < 0) return;
      const e = world.edges[d];
      if (!((e.a === n.id && e.sa === slot) || (e.b === n.id && e.sb === slot))) problems.push(`door ${d} does not match room ${n.id}`);
    });
    if (n.tpl !== "elevator" && n.doors.filter((d) => d >= 0).length > TEMPLATES[n.tpl].max + (TEMPLATES[n.tpl].child ? 1 : 0)) problems.push(`too many doors in ${n.tpl}`);
  }
  for (const e of world.edges) {
    if (e.a === e.b) problems.push("a door leads back into its own room");
    for (const [id, s] of [[e.a, e.sa], [e.b, e.sb]]) if (world.nodes[id].tpl !== "elevator" && world.nodes[id].doors[s] !== e.id) problems.push(`edge ${e.id} is not wired up`);
  }
  if (new Set(world.nodes.map((n) => n.floor)).size < 2) problems.push("only one floor");
  return { ok: !problems.length, problems };
}
