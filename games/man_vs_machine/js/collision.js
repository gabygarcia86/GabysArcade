/*
 * Collision: a uniform spatial grid for entity queries, and circle-vs-tile movement for
 * the arena's solid tiles. All of it works on the flat world plane (x, y).
 */
(function (M) {
  "use strict";

  class SpatialGrid {
    constructor(cell = 96) {
      this.cell = cell;
      this.cols = 1;
      this.rows = 1;
      this.buckets = [];
      this.stamp = 0;
      this.marks = new Map();
    }
    resize(worldW, worldH) {
      this.cols = Math.max(1, Math.ceil(worldW / this.cell) + 2);
      this.rows = Math.max(1, Math.ceil(worldH / this.cell) + 2);
      this.buckets = new Array(this.cols * this.rows);
      for (let i = 0; i < this.buckets.length; i++) this.buckets[i] = [];
    }
    clear() {
      for (const b of this.buckets) b.length = 0;
    }
    idx(cx, cy) {
      cx = cx < 0 ? 0 : cx >= this.cols ? this.cols - 1 : cx;
      cy = cy < 0 ? 0 : cy >= this.rows ? this.rows - 1 : cy;
      return cy * this.cols + cx;
    }
    insert(e) {
      const c = this.cell;
      const x0 = Math.floor((e.x - e.r) / c) + 1, x1 = Math.floor((e.x + e.r) / c) + 1;
      const y0 = Math.floor((e.y - e.r) / c) + 1, y1 = Math.floor((e.y + e.r) / c) + 1;
      for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) this.buckets[this.idx(cx, cy)].push(e);
    }
    // Calls fn(e) once for every entity whose cell overlaps the circle.
    query(x, y, r, fn) {
      const c = this.cell;
      const stamp = ++this.stamp;
      const x0 = Math.floor((x - r) / c) + 1, x1 = Math.floor((x + r) / c) + 1;
      const y0 = Math.floor((y - r) / c) + 1, y1 = Math.floor((y + r) / c) + 1;
      for (let cy = y0; cy <= y1; cy++) {
        for (let cx = x0; cx <= x1; cx++) {
          const b = this.buckets[this.idx(cx, cy)];
          for (let i = 0; i < b.length; i++) {
            const e = b[i];
            if (e._q === stamp) continue;
            e._q = stamp;
            if (fn(e) === false) return;
          }
        }
      }
    }
  }

  const T = M.TILE;
  const Collision = {
    SpatialGrid,

    solidAt(arena, x, y) {
      const tx = Math.floor(x / T), ty = Math.floor(y / T);
      if (tx < 0 || ty < 0 || tx >= arena.w || ty >= arena.h) return true;
      return arena.solid[ty * arena.w + tx] === 1;
    },

    // Moves a circle by (dx, dy), sliding along solid tiles. Returns true if it bumped a wall.
    move(arena, e, dx, dy) {
      let hit = false;
      const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / (e.r * 0.8)));
      const sx = dx / steps, sy = dy / steps;
      for (let i = 0; i < steps; i++) {
        e.x += sx;
        if (this.resolve(arena, e, 0)) hit = true;
        e.y += sy;
        if (this.resolve(arena, e, 1)) hit = true;
      }
      return hit;
    },

    resolve(arena, e) {
      const r = e.r;
      const tx0 = Math.floor((e.x - r) / T), tx1 = Math.floor((e.x + r) / T);
      const ty0 = Math.floor((e.y - r) / T), ty1 = Math.floor((e.y + r) / T);
      let hit = false;
      for (let ty = ty0; ty <= ty1; ty++) {
        for (let tx = tx0; tx <= tx1; tx++) {
          const solid = tx < 0 || ty < 0 || tx >= arena.w || ty >= arena.h || arena.solid[ty * arena.w + tx] === 1;
          if (!solid) continue;
          const bx0 = tx * T, by0 = ty * T;
          const cx = M.clamp(e.x, bx0, bx0 + T), cy = M.clamp(e.y, by0, by0 + T);
          let ddx = e.x - cx, ddy = e.y - cy;
          const d2 = ddx * ddx + ddy * ddy;
          if (d2 >= r * r) continue;
          hit = true;
          if (d2 > 0.0001) {
            const d = Math.sqrt(d2);
            e.x += (ddx / d) * (r - d);
            e.y += (ddy / d) * (r - d);
          } else {
            // Center inside the tile: push out along the shallowest side.
            const left = e.x - bx0, right = bx0 + T - e.x, top = e.y - by0, bottom = by0 + T - e.y;
            const m = Math.min(left, right, top, bottom);
            if (m === left) e.x = bx0 - r;
            else if (m === right) e.x = bx0 + T + r;
            else if (m === top) e.y = by0 - r;
            else e.y = by0 + T + r;
          }
        }
      }
      return hit;
    },

    // Is there a clear straight line between two points? (Used for enemy sight and spawning.)
    lineClear(arena, x0, y0, x1, y1) {
      const d = Math.hypot(x1 - x0, y1 - y0);
      const steps = Math.ceil(d / (T * 0.4));
      for (let i = 1; i < steps; i++) {
        const t = i / steps;
        if (this.solidAt(arena, x0 + (x1 - x0) * t, y0 + (y1 - y0) * t)) return false;
      }
      return true;
    },

    // Distance along a ray until it hits a solid tile (for beams and railguns).
    rayLength(arena, x, y, ang, maxLen) {
      const c = Math.cos(ang), s = Math.sin(ang);
      const step = 8;
      for (let d = 0; d < maxLen; d += step) {
        if (this.solidAt(arena, x + c * d, y + s * d)) return Math.max(0, d - step / 2);
      }
      return maxLen;
    },

    // Closest distance from point (px, py) to segment (ax, ay)-(bx, by), squared.
    segDist2(px, py, ax, ay, bx, by) {
      const vx = bx - ax, vy = by - ay;
      const l2 = vx * vx + vy * vy || 1;
      const t = M.clamp(((px - ax) * vx + (py - ay) * vy) / l2, 0, 1);
      const qx = ax + vx * t, qy = ay + vy * t;
      return (px - qx) * (px - qx) + (py - qy) * (py - qy);
    },
  };

  M.Collision = Collision;
})(window.MVM);
