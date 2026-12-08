/*
 * The 10 x 10 grid: distances, neighbors, reachable squares and paths.
 *
 * Movement is orthogonal (up, down, left, right), one square per point of Movement.
 * Attack range uses the same distance (Manhattan). "Next to" means orthogonally
 * adjacent everywhere in the rules, so ranges and adjacency always agree.
 */
export const DIRS = Object.freeze([[1, 0], [-1, 0], [0, 1], [0, -1]]);

export const key = (x, y) => x * 16 + y;
export const unkey = (k) => [k >> 4, k & 15];

export function dist(ax, ay, bx, by) {
  return Math.abs(ax - bx) + Math.abs(ay - by);
}

export function inBounds(size, x, y) {
  return x >= 0 && y >= 0 && x < size && y < size;
}

export function neighbors(size, x, y) {
  const out = [];
  for (const [dx, dy] of DIRS) {
    const nx = x + dx, ny = y + dy;
    if (inBounds(size, nx, ny)) out.push([nx, ny]);
  }
  return out;
}

/**
 * Squares a unit can reach. passable(x,y) says whether it may step THROUGH a square,
 * standable(x,y) whether it may END there. Breadth-first search gives the shortest
 * orthogonal path to every square (all steps cost 1).
 * Returns Map(key -> { x, y, d, prev }).
 */
export function reachable(size, sx, sy, budget, passable, standable) {
  const out = new Map();
  const seen = new Map([[key(sx, sy), { x: sx, y: sy, d: 0, prev: -1 }]]);
  let frontier = [[sx, sy]];
  for (let d = 1; d <= budget && frontier.length; d++) {
    const next = [];
    for (const [x, y] of frontier) {
      for (const [nx, ny] of neighbors(size, x, y)) {
        const k = key(nx, ny);
        if (seen.has(k)) continue;
        if (!passable(nx, ny)) continue;
        const node = { x: nx, y: ny, d, prev: key(x, y) };
        seen.set(k, node);
        next.push([nx, ny]);
        if (standable(nx, ny)) out.set(k, node);
      }
    }
    frontier = next;
  }
  out._all = seen;
  return out;
}

/** Path [[x,y],...] from the start (excluded) to the target square, from a reachable() result. */
export function pathTo(reach, tx, ty) {
  const all = reach._all;
  let k = key(tx, ty);
  if (!reach.has(k)) return null;
  const path = [];
  while (k !== -1) {
    const n = all.get(k);
    if (!n || n.d === 0) break;
    path.push([n.x, n.y]);
    k = n.prev;
  }
  return path.reverse();
}

/**
 * A* search for one path, used by the AI to plan approaches beyond one turn of movement
 * (budget-free). Returns the path length or Infinity.
 */
export function astarLength(size, sx, sy, tx, ty, passable) {
  if (sx === tx && sy === ty) return 0;
  const open = [[dist(sx, sy, tx, ty), 0, sx, sy]];
  const best = new Map([[key(sx, sy), 0]]);
  while (open.length) {
    let bi = 0;
    for (let i = 1; i < open.length; i++) if (open[i][0] < open[bi][0]) bi = i;
    const [, g, x, y] = open.splice(bi, 1)[0];
    if (g > (best.get(key(x, y)) ?? Infinity)) continue;
    for (const [nx, ny] of neighbors(size, x, y)) {
      if (nx === tx && ny === ty) return g + 1;
      if (!passable(nx, ny)) continue;
      const k = key(nx, ny);
      if (g + 1 < (best.get(k) ?? Infinity)) {
        best.set(k, g + 1);
        open.push([g + 1 + dist(nx, ny, tx, ty), g + 1, nx, ny]);
      }
    }
  }
  return Infinity;
}
