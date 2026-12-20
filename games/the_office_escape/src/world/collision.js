/* Collision in a room's own flat space: a circle for the player, boxes and circles for the rest. */

export function box(x, z, w, d, opts = {}) {
  const rot = opts.rot || 0;
  return { x, z, hx: w / 2, hz: d / 2, c: Math.cos(rot), s: Math.sin(rot), y0: opts.y0 ?? 0, y1: opts.y1 ?? 3, ...opts.extra };
}
export function circle(x, z, r, opts = {}) {
  return { x, z, r, y0: opts.y0 ?? 0, y1: opts.y1 ?? 3, ...opts.extra };
}

/** Distance from a point to a collider, negative inside, and the direction out of it. */
function separate(o, px, pz, out) {
  const dx = px - o.x, dz = pz - o.z;
  if (o.r) {
    const d = Math.hypot(dx, dz);
    out.d = d - o.r;
    if (d < 1e-5) { out.x = 1; out.z = 0; } else { out.x = dx / d; out.z = dz / d; }
    return out;
  }
  const lx = dx * o.c - dz * o.s, lz = dx * o.s + dz * o.c;
  const ax = Math.abs(lx) - o.hx, az = Math.abs(lz) - o.hz;
  let nx = 0, nz = 0;
  if (ax > 0 && az > 0) { const d = Math.hypot(ax, az); nx = (Math.sign(lx) * ax) / d; nz = (Math.sign(lz) * az) / d; out.d = d; }
  else if (ax > az) { nx = Math.sign(lx) || 1; out.d = ax; }
  else { nz = Math.sign(lz) || 1; out.d = az; }
  out.x = nx * o.c + nz * o.s;
  out.z = -nx * o.s + nz * o.c;
  return out;
}

const tmp = { d: 0, x: 0, z: 0 };

/** Push a circle out of everything. Returns the last thing it touched, or null. */
export function resolve(colliders, p, radius, feet, head, step = 0.3) {
  let touched = null;
  for (let pass = 0; pass < 3; pass++) {
    let moved = false;
    for (const o of colliders) {
      if (o.off || o.y1 <= feet + step || o.y0 >= head) continue;
      separate(o, p.x, p.z, tmp);
      if (tmp.d < radius) {
        const push = radius - tmp.d;
        p.x += tmp.x * push; p.z += tmp.z * push;
        touched = o; moved = true;
      }
    }
    if (!moved) break;
  }
  return touched;
}

/** Is a circle free of everything? */
export function isFree(colliders, x, z, radius, feet = 0, head = 1.7, step = 0.3) {
  for (const o of colliders) {
    if (o.off || o.y1 <= feet + step || o.y0 >= head) continue;
    if (separate(o, x, z, tmp).d < radius) return false;
  }
  return true;
}

/** The highest surface to stand on at or below the feet. */
export function groundUnder(colliders, x, z, feet, step = 0.3) {
  let top = 0;
  for (const o of colliders) {
    if (o.off || o.noStand || o.y1 > feet + step || o.y1 <= top) continue;
    if (separate(o, x, z, tmp).d < 0.1) top = o.y1;
  }
  return top;
}
