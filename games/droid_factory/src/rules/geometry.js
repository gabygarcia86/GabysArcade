/* 2D ground-plane collision helpers shared by the browser and the server.
 * Obstacles come from src/data/arenas.js: boxes (axis aligned) and cylinders. */
import { BLOCK_HEIGHT } from "../data/arenas.js";

/** Pushes a circle out of every obstacle and keeps it inside the arena. */
export function resolveCircle(arena, x, z, r) {
  for (let pass = 0; pass < 2; pass++) {
    for (const o of arena.obstacles) {
      if (o.t === "box") {
        const hx = o.w / 2, hz = o.d / 2;
        const cx = Math.max(o.x - hx, Math.min(x, o.x + hx));
        const cz = Math.max(o.z - hz, Math.min(z, o.z + hz));
        let dx = x - cx, dz = z - cz;
        const d2 = dx * dx + dz * dz;
        if (d2 < r * r) {
          if (d2 > 1e-9) {
            const d = Math.sqrt(d2);
            x = cx + (dx / d) * r;
            z = cz + (dz / d) * r;
          } else {
            // centre inside the box: push out along the shallowest axis
            const px = hx + r - Math.abs(x - o.x), pz = hz + r - Math.abs(z - o.z);
            if (px < pz) x += Math.sign(x - o.x || 1) * px;
            else z += Math.sign(z - o.z || 1) * pz;
          }
        }
      } else {
        const dx = x - o.x, dz = z - o.z;
        const rr = o.r + r;
        const d2 = dx * dx + dz * dz;
        if (d2 < rr * rr) {
          const d = Math.sqrt(d2) || 1e-6;
          x = o.x + (dx / d) * rr;
          z = o.z + (dz / d) * rr;
        }
      }
    }
  }
  const lim = arena.half - r;
  x = Math.max(-lim, Math.min(lim, x));
  z = Math.max(-lim, Math.min(lim, z));
  return [x, z];
}

/** True if a circle overlaps any obstacle (with tolerance) or leaves the arena. */
export function circleBlocked(arena, x, z, r, tol = 0.05) {
  const lim = arena.half - r + tol;
  if (Math.abs(x) > lim || Math.abs(z) > lim) return true;
  const rr = r - tol;
  for (const o of arena.obstacles) {
    if (o.t === "box") {
      const cx = Math.max(o.x - o.w / 2, Math.min(x, o.x + o.w / 2));
      const cz = Math.max(o.z - o.d / 2, Math.min(z, o.z + o.d / 2));
      if ((x - cx) ** 2 + (z - cz) ** 2 < rr * rr) return true;
    } else if ((x - o.x) ** 2 + (z - o.z) ** 2 < (o.r + rr) ** 2) return true;
  }
  return false;
}

/** First t in [0,1] where segment p0->p1 enters a circle, or null. */
export function segmentCircle(x0, z0, x1, z1, cx, cz, r) {
  const dx = x1 - x0, dz = z1 - z0;
  const fx = x0 - cx, fz = z0 - cz;
  const a = dx * dx + dz * dz;
  const c = fx * fx + fz * fz - r * r;
  if (c <= 0) return 0;
  if (a < 1e-12) return null;
  const b = 2 * (fx * dx + fz * dz);
  const disc = b * b - 4 * a * c;
  if (disc < 0) return null;
  const t = (-b - Math.sqrt(disc)) / (2 * a);
  return t >= 0 && t <= 1 ? t : null;
}

function segmentBox(x0, z0, x1, z1, o) {
  let tmin = 0, tmax = 1;
  const dx = x1 - x0, dz = z1 - z0;
  const lo = [o.x - o.w / 2, o.z - o.d / 2], hi = [o.x + o.w / 2, o.z + o.d / 2];
  const p = [x0, z0], d = [dx, dz];
  for (let k = 0; k < 2; k++) {
    if (Math.abs(d[k]) < 1e-12) {
      if (p[k] < lo[k] || p[k] > hi[k]) return null;
    } else {
      let t1 = (lo[k] - p[k]) / d[k], t2 = (hi[k] - p[k]) / d[k];
      if (t1 > t2) [t1, t2] = [t2, t1];
      tmin = Math.max(tmin, t1);
      tmax = Math.min(tmax, t2);
      if (tmin > tmax) return null;
    }
  }
  return tmin;
}

/** First t where segment hits projectile-blocking cover (or the arena edge), or null. */
export function segmentBlocked(arena, x0, z0, x1, z1) {
  let best = null;
  for (const o of arena.obstacles) {
    if (o.h < BLOCK_HEIGHT) continue;
    const t = o.t === "box" ? segmentBox(x0, z0, x1, z1, o) : segmentCircle(x0, z0, x1, z1, o.x, o.z, o.r);
    if (t !== null && (best === null || t < best)) best = t;
  }
  const lim = arena.half + 0.5;
  if (Math.abs(x1) > lim || Math.abs(z1) > lim) {
    // clip to the boundary square
    let tb = 1;
    const dx = x1 - x0, dz = z1 - z0;
    if (Math.abs(x1) > lim && dx !== 0) tb = Math.min(tb, ((Math.sign(dx) * lim) - x0) / dx);
    if (Math.abs(z1) > lim && dz !== 0) tb = Math.min(tb, ((Math.sign(dz) * lim) - z0) / dz);
    tb = Math.max(0, tb);
    if (best === null || tb < best) best = tb;
  }
  return best;
}

/** Line of sight between two points (cover taller than BLOCK_HEIGHT blocks it). */
export function hasLineOfSight(arena, x0, z0, x1, z1) {
  const t = segmentBlocked(arena, x0, z0, x1, z1);
  return t === null || t >= 0.999;
}

export function angleDiff(a, b) {
  let d = (a - b) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}
