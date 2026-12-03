/*
 * Collision: rectangle tests and a horizontal bucket grid so bodies only test the level
 * pieces near them, not the whole level.
 */
(function (SW) {
  "use strict";

  const CELL = 256;

  class Grid {
    constructor() {
      this.cells = new Map();
      this.stamp = 0;
      this.out = [];
    }

    add(item) {
      const c0 = Math.floor(item.x / CELL);
      const c1 = Math.floor((item.x + item.w) / CELL);
      for (let c = c0; c <= c1; c++) {
        let list = this.cells.get(c);
        if (!list) this.cells.set(c, (list = []));
        list.push(item);
      }
      item._stamp = 0;
    }

    // Items whose cells overlap x0..x1. The array is reused; copy it to keep it.
    query(x0, x1) {
      this.stamp++;
      const out = this.out;
      out.length = 0;
      const c0 = Math.floor(x0 / CELL);
      const c1 = Math.floor(x1 / CELL);
      for (let c = c0; c <= c1; c++) {
        const list = this.cells.get(c);
        if (!list) continue;
        for (let i = 0; i < list.length; i++) {
          const it = list[i];
          if (it._stamp !== this.stamp) {
            it._stamp = this.stamp;
            out.push(it);
          }
        }
      }
      return out;
    }
  }

  const Collision = {
    Grid,
    overlap(a, b) {
      return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
    },
    pointIn(px, py, r) {
      return px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h;
    },
    // Segment vs rectangle (Liang-Barsky). Returns the hit fraction 0-1 or -1.
    segRect(x1, y1, x2, y2, r) {
      let t0 = 0;
      let t1 = 1;
      const dx = x2 - x1;
      const dy = y2 - y1;
      const p = [-dx, dx, -dy, dy];
      const q = [x1 - r.x, r.x + r.w - x1, y1 - r.y, r.y + r.h - y1];
      for (let i = 0; i < 4; i++) {
        if (p[i] === 0) {
          if (q[i] < 0) return -1;
        } else {
          const t = q[i] / p[i];
          if (p[i] < 0) {
            if (t > t1) return -1;
            if (t > t0) t0 = t;
          } else {
            if (t < t0) return -1;
            if (t < t1) t1 = t;
          }
        }
      }
      return t0;
    },
    circleRect(cx, cy, cr, r) {
      const nx = Math.max(r.x, Math.min(cx, r.x + r.w));
      const ny = Math.max(r.y, Math.min(cy, r.y + r.h));
      return (cx - nx) * (cx - nx) + (cy - ny) * (cy - ny) <= cr * cr;
    },
  };

  SW.Collision = Collision;
})(window.SW);
