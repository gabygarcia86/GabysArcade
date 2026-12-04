/*
 * Procedural art, part 1: shared drawing helpers, floors, scenery, the soldier, guns,
 * projectiles, pickups, drones and icons. Everything is drawn with Canvas paths and
 * gradients; nothing is loaded from image files.
 *
 * Drawing happens in "iso pixel" space (see utilities.js). Characters are drawn around
 * their feet at (0, 0), with negative y going up the screen.
 */
(function (M) {
  "use strict";
  const T = M.TILE;
  const TAU = M.TAU;

  /* ---------- hit flash support: entity draw code wraps colors with c() ---------- */
  let FL = 0;
  const c = (hex) => (FL > 0 && typeof hex === "string" && hex[0] === "#" ? M.shade(hex, FL) : hex);
  const setFlash = (f) => { FL = f > 0 ? Math.min(0.9, Math.round(f * 10) / 10) : 0; };

  /* ---------- primitive helpers ---------- */
  const pr = (x, y, z) => [x - y, (x + y) / 2 - z];
  function poly(g, pts, fill, stroke, lw) {
    g.beginPath();
    g.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
    g.closePath();
    if (fill) { g.fillStyle = fill; g.fill(); }
    if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw || 1; g.stroke(); }
  }
  function vgrad(g, y0, y1, a, b) {
    const gr = g.createLinearGradient(0, y0, 0, y1);
    gr.addColorStop(0, a);
    gr.addColorStop(1, b);
    return gr;
  }
  function lgrad(g, x0, y0, x1, y1, stops) {
    const gr = g.createLinearGradient(x0, y0, x1, y1);
    stops.forEach((s, i) => gr.addColorStop(i / (stops.length - 1), s));
    return gr;
  }
  // An armor plate: polygon filled with a top-lit gradient and a dark outline.
  function plate(g, pts, base, outline = true) {
    let y0 = 1e9, y1 = -1e9;
    for (const p of pts) { if (p[1] < y0) y0 = p[1]; if (p[1] > y1) y1 = p[1]; }
    poly(g, pts, vgrad(g, y0, y1, c(M.shade(base, 0.28)), c(M.shade(base, -0.32))), outline ? "rgba(0,0,0,0.55)" : null, 1);
  }
  function ell(g, x, y, rx, ry, fill, stroke, lw) {
    g.beginPath();
    g.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), 0, 0, TAU);
    if (fill) { g.fillStyle = fill; g.fill(); }
    if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw || 1; g.stroke(); }
  }
  function ball(g, x, y, r, base) {
    const gr = g.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
    gr.addColorStop(0, c(M.shade(base, 0.45)));
    gr.addColorStop(0.6, c(base));
    gr.addColorStop(1, c(M.shade(base, -0.45)));
    ell(g, x, y, r, r, gr, "rgba(0,0,0,0.5)", 1);
  }
  function limb(g, x0, y0, x1, y1, w, color, cap = "round") {
    g.lineCap = cap;
    g.strokeStyle = c(color);
    g.lineWidth = w;
    g.beginPath();
    g.moveTo(x0, y0);
    g.lineTo(x1, y1);
    g.stroke();
  }
  // Two-segment limb with a joint; bend > 0 bends to the right of the direction of travel.
  function joint(g, x0, y0, x1, y1, len, bend, w0, w1, color, jointColor) {
    const dx = x1 - x0, dy = y1 - y0;
    const d = Math.hypot(dx, dy) || 1;
    const h = Math.sqrt(Math.max(0, (len * len) / 4 - (d * d) / 4)) * bend;
    const mx = (x0 + x1) / 2 - (dy / d) * h, my = (y0 + y1) / 2 + (dx / d) * h;
    limb(g, x0, y0, mx, my, w0, M.shade(color, 0.1));
    limb(g, mx, my, x1, y1, w1, color);
    if (jointColor) ell(g, mx, my, w0 * 0.55, w0 * 0.55, c(jointColor));
    return [mx, my];
  }
  function glow(g, x, y, r, color, a = 1) {
    const prev = g.globalCompositeOperation;
    const pa = g.globalAlpha;
    g.globalCompositeOperation = "lighter";
    g.globalAlpha = pa * a;
    g.drawImage(M.glowSprite(color), x - r, y - r, r * 2, r * 2);
    g.globalAlpha = pa;
    g.globalCompositeOperation = prev;
  }
  function eye(g, x, y, r, color) {
    glow(g, x, y, r * 4, color, 0.8);
    ell(g, x, y, r, r, color);
    ell(g, x - r * 0.25, y - r * 0.25, r * 0.4, r * 0.4, "#ffffff");
  }
  function rivets(g, pts, r = 0.9) {
    g.fillStyle = "rgba(0,0,0,0.45)";
    for (const p of pts) { g.beginPath(); g.arc(p[0], p[1], r, 0, TAU); g.fill(); }
  }
  // Isometric box (prism) with half extents ax, ay (world units), base height z and height h.
  function prism(g, x, y, z, ax, ay, h, base, opts = {}) {
    const top = opts.top || M.shade(base, 0.2), left = opts.left || base, right = opts.right || M.shade(base, -0.3);
    const P = (wx, wy, wz) => pr(x + wx, y + wy, z + wz);
    const L = [P(-ax, ay, 0), P(ax, ay, 0), P(ax, ay, h), P(-ax, ay, h)];
    const R = [P(ax, -ay, 0), P(ax, ay, 0), P(ax, ay, h), P(ax, -ay, h)];
    const Tp = [P(-ax, -ay, h), P(ax, -ay, h), P(ax, ay, h), P(-ax, ay, h)];
    const sk = opts.stroke === undefined ? "rgba(0,0,0,0.45)" : opts.stroke;
    poly(g, L, opts.grad ? vgrad(g, L[3][1], L[0][1], M.shade(left, 0.08), M.shade(left, -0.18)) : left, sk, 1);
    poly(g, R, opts.grad ? vgrad(g, R[3][1], R[0][1], M.shade(right, 0.06), M.shade(right, -0.2)) : right, sk, 1);
    poly(g, Tp, top, sk, 1);
    return {
      // point on the left (+y) face: u along the face 0..1, v up 0..1
      L: (u, v) => P(-ax + 2 * ax * u, ay, h * v),
      R: (u, v) => P(ax, ay - 2 * ay * u, h * v),
      T: (u, v) => P(-ax + 2 * ax * u, -ay + 2 * ay * v, h),
    };
  }
  function faceQuad(g, f, u0, v0, u1, v1, fill, stroke) {
    poly(g, [f(u0, v0), f(u1, v0), f(u1, v1), f(u0, v1)], fill, stroke, 1);
  }
  function cyl(g, x, y, z, r, h, base, opts = {}) {
    const [sx, sy] = pr(x, y, z);
    const ry = r * 0.5;
    const gr = g.createLinearGradient(sx - r, 0, sx + r, 0);
    gr.addColorStop(0, M.shade(base, 0.05));
    gr.addColorStop(0.35, M.shade(base, 0.25));
    gr.addColorStop(1, M.shade(base, -0.4));
    g.beginPath();
    g.moveTo(sx - r, sy);
    g.ellipse(sx, sy, r, ry, 0, Math.PI, 0, true);
    g.lineTo(sx + r, sy - h);
    g.ellipse(sx, sy - h, r, ry, 0, 0, Math.PI, true);
    g.closePath();
    g.fillStyle = gr;
    g.fill();
    g.strokeStyle = "rgba(0,0,0,0.45)";
    g.lineWidth = 1;
    g.stroke();
    ell(g, sx, sy - h, r, ry, opts.top || M.shade(base, 0.15), "rgba(0,0,0,0.4)");
    return [sx, sy];
  }

  /* ======================================================================
   * FLOORS
   * ==================================================================== */
  function tileNoise(g, cx, cy, rng, n, light, dark, size = 2) {
    for (let i = 0; i < n; i++) {
      const u = rng.next() * 2 - 1, v = rng.next() * 2 - 1;
      const x = cx + (u - v) * T * 0.5, y = cy + (u + v) * T * 0.25;
      g.fillStyle = rng.chance(0.5) ? light : dark;
      g.fillRect(x, y, size * (0.5 + rng.next()), size * 0.6);
    }
  }
  // Point inside a tile: u, v in -1..1 along the world x and y axes.
  const tp = (cx, cy, u, v) => [cx + (u - v) * T * 0.5, cy + (u + v) * T * 0.25];
  function line(g, pts, color, w) {
    g.strokeStyle = color;
    g.lineWidth = w;
    g.beginPath();
    g.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
    g.stroke();
  }

  const FLOORS = {
    asphalt(g, cx, cy, rng, tx, ty, P) {
      tileNoise(g, cx, cy, rng, 22, "rgba(255,255,255,0.05)", "rgba(0,0,0,0.12)");
      if (ty % 7 === 3) {
        if (tx % 2 === 0) line(g, [tp(cx, cy, -0.7, 0), tp(cx, cy, 0.7, 0)], "rgba(230,190,60,0.55)", 2.5);
      }
      if (tx % 9 === 4 && ty % 7 !== 3) line(g, [tp(cx, cy, 0, -0.9), tp(cx, cy, 0, 0.9)], "rgba(220,220,220,0.18)", 3);
      if (rng.chance(0.12)) {
        const pts = [];
        let u = rng.range(-0.8, 0.8), v = rng.range(-0.8, 0.8);
        for (let i = 0; i < 5; i++) { pts.push(tp(cx, cy, u, v)); u += rng.range(-0.4, 0.4); v += rng.range(-0.4, 0.4); }
        line(g, pts, "rgba(0,0,0,0.45)", 1);
      }
      if (rng.chance(0.025)) {
        ell(g, cx, cy, 12, 6, "#2a2c30", "rgba(0,0,0,0.6)");
        line(g, [[cx - 8, cy], [cx + 8, cy]], "rgba(255,255,255,0.08)", 1);
      }
    },
    metal(g, cx, cy, rng, tx, ty, P) {
      g.strokeStyle = "rgba(255,255,255,0.06)";
      g.lineWidth = 1.2;
      for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) {
        if ((i + j) % 2) continue;
        const [x, y] = tp(cx, cy, i * 0.26, j * 0.26);
        g.beginPath(); g.moveTo(x - 2, y - 1); g.lineTo(x + 2, y + 1); g.stroke();
      }
      poly(g, [tp(cx, cy, -0.92, -0.92), tp(cx, cy, 0.92, -0.92), tp(cx, cy, 0.92, 0.92), tp(cx, cy, -0.92, 0.92)], null, "rgba(0,0,0,0.35)", 1);
      rivets(g, [tp(cx, cy, -0.8, -0.8), tp(cx, cy, 0.8, -0.8), tp(cx, cy, 0.8, 0.8), tp(cx, cy, -0.8, 0.8)], 1.2);
      if (rng.chance(0.06)) {
        // hazard stripes
        g.save();
        g.beginPath();
        const q = [tp(cx, cy, -1, -0.3), tp(cx, cy, 1, -0.3), tp(cx, cy, 1, 0.3), tp(cx, cy, -1, 0.3)];
        poly(g, q, "#c99a1a");
        g.clip();
        for (let i = -6; i <= 6; i++) poly(g, [tp(cx, cy, i * 0.3, -0.4), tp(cx, cy, i * 0.3 + 0.15, -0.4), tp(cx, cy, i * 0.3 - 0.05, 0.4), tp(cx, cy, i * 0.3 - 0.2, 0.4)], "#1a1a1a");
        g.restore();
      } else if (rng.chance(0.07)) {
        poly(g, [tp(cx, cy, -0.6, -0.6), tp(cx, cy, 0.6, -0.6), tp(cx, cy, 0.6, 0.6), tp(cx, cy, -0.6, 0.6)], "#1c1a18", "rgba(0,0,0,0.6)");
        for (let i = -4; i <= 4; i++) line(g, [tp(cx, cy, i * 0.13, -0.55), tp(cx, cy, i * 0.13, 0.55)], "rgba(255,140,40,0.35)", 1.5);
      }
      tileNoise(g, cx, cy, rng, 8, "rgba(255,255,255,0.04)", "rgba(0,0,0,0.12)");
    },
    sand(g, cx, cy, rng, tx, ty, P) {
      for (let i = 0; i < 3; i++) {
        const v = rng.range(-0.8, 0.8);
        const pts = [];
        for (let u = -1; u <= 1.01; u += 0.25) pts.push(tp(cx, cy, u, v + Math.sin(u * 3 + tx) * 0.08));
        line(g, pts, i % 2 ? "rgba(255,240,200,0.22)" : "rgba(120,80,40,0.18)", 1.4);
      }
      tileNoise(g, cx, cy, rng, 14, "rgba(255,245,220,0.18)", "rgba(110,70,30,0.2)", 1.6);
      if (rng.chance(0.05)) ell(g, ...tp(cx, cy, rng.range(-0.5, 0.5), rng.range(-0.5, 0.5)), 4, 2.5, "#8a6a44", "rgba(0,0,0,0.3)");
    },
    snow(g, cx, cy, rng, tx, ty, P) {
      const gr = g.createRadialGradient(cx - 10, cy - 4, 2, cx, cy, T);
      gr.addColorStop(0, "rgba(255,255,255,0.4)");
      gr.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = gr;
      g.fillRect(cx - T, cy - T / 2, 2 * T, T);
      tileNoise(g, cx, cy, rng, 10, "rgba(255,255,255,0.9)", "rgba(120,160,200,0.18)", 1.4);
      if (rng.chance(0.1)) {
        ell(g, cx + rng.range(-12, 12), cy + rng.range(-5, 5), rng.range(10, 20), rng.range(5, 9), "rgba(150,210,240,0.45)", "rgba(255,255,255,0.5)");
      }
    },
    lab(g, cx, cy, rng, tx, ty, P) {
      line(g, [tp(cx, cy, 0, -1), tp(cx, cy, 0, 1)], "rgba(0,0,0,0.12)", 1);
      line(g, [tp(cx, cy, -1, 0), tp(cx, cy, 1, 0)], "rgba(0,0,0,0.12)", 1);
      poly(g, [tp(cx, cy, -1, -1), tp(cx, cy, 1, -1), tp(cx, cy, 1, 1), tp(cx, cy, -1, 1)], null, M.rgba(P.accent, 0.22), 1);
      if (rng.chance(0.05)) {
        ell(g, cx, cy, 9, 4.5, "#5a6662", "rgba(0,0,0,0.4)");
        for (let i = -2; i <= 2; i++) line(g, [[cx - 6, cy + i * 1.5], [cx + 6, cy + i * 1.5]], "rgba(0,0,0,0.4)", 0.8);
      }
      if (rng.chance(0.05)) ell(g, cx + rng.range(-12, 12), cy + rng.range(-5, 5), 10, 5, "rgba(90,200,120,0.18)");
      tileNoise(g, cx, cy, rng, 5, "rgba(255,255,255,0.3)", "rgba(0,0,0,0.05)");
    },
    neon(g, cx, cy, rng, tx, ty, P) {
      const gr = g.createLinearGradient(cx - T, cy, cx + T, cy);
      gr.addColorStop(0, "rgba(255,255,255,0.02)");
      gr.addColorStop(0.5, "rgba(255,255,255,0.06)");
      gr.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = gr;
      g.fillRect(cx - T, cy - T / 2, 2 * T, T);
      const col = (tx + ty) % 2 ? P.accent : P.accent2;
      poly(g, [tp(cx, cy, -1, -1), tp(cx, cy, 1, -1), tp(cx, cy, 1, 1), tp(cx, cy, -1, 1)], null, M.rgba(col, 0.16), 1);
      if (rng.chance(0.14)) {
        const [x, y] = tp(cx, cy, rng.range(-0.4, 0.4), rng.range(-0.4, 0.4));
        const pg = g.createRadialGradient(x, y, 1, x, y, 22);
        pg.addColorStop(0, M.rgba(rng.chance(0.5) ? P.accent : P.accent2, 0.3));
        pg.addColorStop(1, M.rgba(P.accent, 0));
        g.fillStyle = pg;
        ell(g, x, y, 22, 9, pg);
      }
      if (tx % 6 === 2) line(g, [tp(cx, cy, 0, -1), tp(cx, cy, 0, 1)], M.rgba(P.accent2, 0.25), 2);
      tileNoise(g, cx, cy, rng, 6, "rgba(255,255,255,0.05)", "rgba(0,0,0,0.2)");
    },
    scrap(g, cx, cy, rng, tx, ty, P) {
      tileNoise(g, cx, cy, rng, 20, "rgba(255,210,160,0.08)", "rgba(0,0,0,0.2)", 2.2);
      if (rng.chance(0.3)) {
        const [x, y] = tp(cx, cy, rng.range(-0.6, 0.6), rng.range(-0.6, 0.6));
        const r = rng.range(3, 6);
        g.fillStyle = rng.chance(0.5) ? "#6a6a6a" : "#7a5a3a";
        g.beginPath();
        for (let i = 0; i < 16; i++) {
          const a = (i / 16) * TAU, rr = i % 2 ? r : r * 0.7;
          g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr * 0.5);
        }
        g.fill();
      }
      if (rng.chance(0.2)) {
        const [x, y] = tp(cx, cy, rng.range(-0.6, 0.6), rng.range(-0.6, 0.6));
        poly(g, [[x, y], [x + rng.range(4, 10), y + rng.range(-3, 3)], [x + rng.range(2, 6), y + rng.range(2, 5)]], "#8a8a8a", "rgba(0,0,0,0.4)");
      }
      if (rng.chance(0.06)) ell(g, cx, cy, rng.range(12, 22), rng.range(6, 10), "rgba(10,8,6,0.5)");
    },
    concrete(g, cx, cy, rng, tx, ty, P) {
      poly(g, [tp(cx, cy, -0.97, -0.97), tp(cx, cy, 0.97, -0.97), tp(cx, cy, 0.97, 0.97), tp(cx, cy, -0.97, 0.97)], null, "rgba(0,0,0,0.25)", 1);
      tileNoise(g, cx, cy, rng, 16, "rgba(255,255,255,0.06)", "rgba(0,0,0,0.12)");
      if (ty % 8 === 2) line(g, [tp(cx, cy, -1, -0.6), tp(cx, cy, 1, -0.6)], "rgba(240,210,80,0.45)", 2.5);
      if (rng.chance(0.08)) line(g, [tp(cx, cy, -0.8, 0.3), tp(cx, cy, 0.8, 0.5)], "rgba(0,0,0,0.25)", 3);
      if (rng.chance(0.1)) {
        const pts = [];
        let u = rng.range(-0.8, 0.8), v = rng.range(-0.8, 0.8);
        for (let i = 0; i < 4; i++) { pts.push(tp(cx, cy, u, v)); u += rng.range(-0.4, 0.4); v += rng.range(-0.4, 0.4); }
        line(g, pts, "rgba(0,0,0,0.4)", 1);
      }
    },
    circuit(g, cx, cy, rng, tx, ty, P) {
      poly(g, [tp(cx, cy, -1, -1), tp(cx, cy, 1, -1), tp(cx, cy, 1, 1), tp(cx, cy, -1, 1)], null, M.rgba(P.accent, 0.1), 1);
      const n = rng.int(1, 3);
      for (let i = 0; i < n; i++) {
        let u = rng.chance(0.5) ? -1 : rng.range(-0.8, 0.8), v = u === -1 ? rng.range(-0.8, 0.8) : -1;
        const pts = [tp(cx, cy, u, v)];
        for (let k = 0; k < 3; k++) {
          if (k % 2 === 0) u = M.clamp(u + rng.range(0.3, 0.9), -1, 1);
          else v = M.clamp(v + rng.range(0.3, 0.9), -1, 1);
          pts.push(tp(cx, cy, u, v));
        }
        line(g, pts, M.rgba(P.accent, 0.18), 3);
        line(g, pts, M.rgba(P.accent, 0.6), 1);
        const e = pts[pts.length - 1];
        ell(g, e[0], e[1], 2.2, 1.4, M.rgba(P.accent2, 0.8));
      }
      if (rng.chance(0.08)) {
        poly(g, [tp(cx, cy, -0.3, -0.3), tp(cx, cy, 0.3, -0.3), tp(cx, cy, 0.3, 0.3), tp(cx, cy, -0.3, 0.3)], "#0a0e16", M.rgba(P.accent, 0.5));
      }
    },
    alien(g, cx, cy, rng, tx, ty, P) {
      const pts = [];
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * TAU + Math.PI / 6;
        pts.push([cx + Math.cos(a) * 20, cy + Math.sin(a) * 10]);
      }
      poly(g, pts, "rgba(255,255,255,0.02)", M.rgba(P.accent, 0.25), 1);
      if (rng.chance(0.3)) {
        const [x0, y0] = tp(cx, cy, rng.range(-1, 1), -1), [x1, y1] = tp(cx, cy, rng.range(-1, 1), 1);
        g.strokeStyle = M.rgba(P.accent, 0.35);
        g.lineWidth = 1.4;
        g.beginPath();
        g.moveTo(x0, y0);
        g.quadraticCurveTo(cx + rng.range(-20, 20), cy + rng.range(-8, 8), x1, y1);
        g.stroke();
      }
      if (rng.chance(0.05)) poly(g, [[cx, cy - 8], [cx + 3, cy], [cx, cy + 2], [cx - 3, cy]], M.rgba(P.accent2, 0.6));
      tileNoise(g, cx, cy, rng, 6, "rgba(255,200,255,0.05)", "rgba(0,0,0,0.2)");
    },
  };

  const Art = (M.Art = {
    c, setFlash, poly, plate, ell, ball, limb, joint, glow, eye, rivets, prism, faceQuad, cyl, vgrad, lgrad, pr, line,
  });

  /*
   * Floor: pre-rendered once per level into an offscreen canvas.
   * Returns { canvas, ox, oy, scale } where (ox, oy) is the iso pixel position of the canvas' corner.
   */
  Art.buildFloor = function (arena, stage, scale) {
    const P = stage.pal;
    const pad = 60, D = 46;
    const w = arena.w, h = arena.h;
    const W = (w + h) * T + pad * 2, H = ((w + h) * T) / 2 + D + pad * 2;
    const cv = M.makeCanvas(W * scale, H * scale);
    const g = cv.getContext("2d");
    g.scale(scale, scale);
    const ox = h * T + pad, oy = pad;
    g.translate(ox, oy);
    const rng = M.RNG(arena.seed + 99);

    // Platform edge: the arena reads as a slab floating over the dark void.
    const corner = (x, y) => [M.isoX(x, y), M.isoY(x, y, 0)];
    const S = corner(w * T, h * T), E = corner(w * T, 0), Wc = corner(0, h * T);
    const edgeL = [Wc, S, [S[0], S[1] + D], [Wc[0], Wc[1] + D]];
    const edgeR = [S, E, [E[0], E[1] + D], [S[0], S[1] + D]];
    poly(g, edgeL, vgrad(g, Wc[1], S[1] + D, M.shade(P.tileA, -0.35), M.shade(P.tileA, -0.8)));
    poly(g, edgeR, vgrad(g, E[1], S[1] + D, M.shade(P.tileA, -0.55), M.shade(P.tileA, -0.88)));
    for (let i = 1; i < 6; i++) {
      line(g, [[Wc[0], Wc[1] + (D * i) / 6], [S[0], S[1] + (D * i) / 6], [E[0], E[1] + (D * i) / 6]], "rgba(0,0,0,0.25)", 1);
    }
    line(g, [Wc, S, E], M.rgba(P.accent, 0.5), 1.5);

    for (let ty = 0; ty < h; ty++) {
      for (let tx = 0; tx < w; tx++) {
        const cx = (tx - ty) * T, cy = ((tx + ty + 1) * T) / 2;
        const dia = [[cx, cy - T / 2], [cx + T, cy], [cx, cy + T / 2], [cx - T, cy]];
        const shadeAmt = (rng.next() - 0.5) * 0.08;
        const base = (tx * 7 + ty * 13) % 5 === 0 ? P.tileB : P.tileA;
        poly(g, dia, M.shade(base, shadeAmt));
        g.save();
        g.beginPath();
        g.moveTo(dia[0][0], dia[0][1]);
        for (let i = 1; i < 4; i++) g.lineTo(dia[i][0], dia[i][1]);
        g.closePath();
        g.clip();
        FLOORS[stage.floor](g, cx, cy, rng, tx, ty, P);
        g.restore();
        poly(g, dia, null, M.rgba(P.line, 0.5), 0.6);
      }
    }
    // Ambient occlusion around solid tiles grounds the scenery.
    for (let ty = 0; ty < h; ty++) {
      for (let tx = 0; tx < w; tx++) {
        if (!arena.solid[ty * w + tx]) continue;
        const cx = (tx - ty) * T, cy = ((tx + ty + 1) * T) / 2;
        const gr = g.createRadialGradient(cx, cy, 6, cx, cy, T * 1.15);
        gr.addColorStop(0, "rgba(0,0,0,0.55)");
        gr.addColorStop(1, "rgba(0,0,0,0)");
        ell(g, cx, cy, T * 1.15, T * 0.6, gr);
      }
    }
    // Large decals across tiles.
    const decals = Math.floor(w * h * 0.025);
    for (let i = 0; i < decals; i++) {
      const x = rng.range(1, w - 1) * T, y = rng.range(1, h - 1) * T;
      const sx = M.isoX(x, y), sy = M.isoY(x, y, 0);
      Art.decal(g, stage, sx, sy, rng.next(), rng.range(0.7, 1.4));
    }
    return { canvas: cv, ox, oy, scale, W, H, g };
  };

  // Scorch marks, puddles and stains. Also used live by explosions (drawn straight into the floor).
  Art.decal = function (g, stage, sx, sy, kind, size = 1) {
    const P = stage.pal;
    const r = 22 * size;
    if (kind < 0.45 || kind === "scorch") {
      const gr = g.createRadialGradient(sx, sy, 1, sx, sy, r);
      gr.addColorStop(0, "rgba(0,0,0,0.55)");
      gr.addColorStop(0.6, "rgba(20,10,5,0.3)");
      gr.addColorStop(1, "rgba(0,0,0,0)");
      ell(g, sx, sy, r, r * 0.5, gr);
    } else if (kind < 0.75) {
      const col = { snow: "rgba(170,220,255,0.35)", sand: "rgba(90,60,30,0.22)", lab: "rgba(90,255,140,0.18)", neon: M.rgba(P.accent, 0.12), scrap: "rgba(10,8,6,0.45)", alien: M.rgba(P.accent, 0.14), circuit: M.rgba(P.accent, 0.1) }[stage.floor] || "rgba(0,0,0,0.25)";
      g.fillStyle = col;
      g.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * TAU, rr = r * (0.6 + Math.random() * 0.4);
        g.lineTo(sx + Math.cos(a) * rr, sy + Math.sin(a) * rr * 0.5);
      }
      g.fill();
    } else {
      g.strokeStyle = "rgba(0,0,0,0.3)";
      g.lineWidth = 1.2;
      for (let k = 0; k < 4; k++) {
        g.beginPath();
        g.moveTo(sx, sy);
        let x = sx, y = sy;
        const a = Math.random() * TAU;
        for (let i = 0; i < 4; i++) {
          x += Math.cos(a + (Math.random() - 0.5)) * r * 0.3;
          y += Math.sin(a + (Math.random() - 0.5)) * r * 0.15;
          g.lineTo(x, y);
        }
        g.stroke();
      }
    }
  };

  /* ======================================================================
   * SCENERY (obstacle sprites, cached per stage/kind/variant)
   * ==================================================================== */
  const A = 21; // obstacle half-extent (world units); tiles are 48 wide
  const windows = (g, f, cols, rows, lit, dark, rng, u0 = 0.1, u1 = 0.9, v0 = 0.12, v1 = 0.9) => {
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
      const uw = (u1 - u0) / cols, vh = (v1 - v0) / rows;
      const ua = u0 + i * uw + uw * 0.18, ub = u0 + (i + 1) * uw - uw * 0.18;
      const va = v0 + j * vh + vh * 0.2, vb = v0 + (j + 1) * vh - vh * 0.15;
      faceQuad(g, f, ua, va, ub, vb, rng.chance(0.25) ? lit : dark);
    }
  };
  const OBST = {
    // ---- 1. Fallen City ----
    ruin(g, P, rng) {
      const h = rng.range(70, 110);
      const b = prism(g, 0, 0, 0, A, A, h, "#5a5652", { grad: true });
      windows(g, b.L, 3, 4, "rgba(255,170,80,0.7)", "#1c1c20", rng);
      windows(g, b.R, 3, 4, "rgba(255,170,80,0.5)", "#141418", rng);
      // broken top
      const t = [pr(-A, -A, h), pr(A * 0.2, -A, h + 10), pr(A, -A * 0.3, h - 6), pr(A, A, h), pr(-A, A, h)];
      poly(g, t, "#6a6560", "rgba(0,0,0,0.4)");
      for (let i = 0; i < 5; i++) {
        const [x, y] = pr(rng.range(-A, A), rng.range(-A, A), h);
        poly(g, [[x, y], [x + 4, y - 3], [x + 6, y + 2]], "#7a756e");
      }
      glow(g, ...pr(A, 0, h * 0.4), 18, P.accent, 0.3);
    },
    ruin2(g, P, rng) {
      const h = rng.range(40, 60);
      const b = prism(g, 0, 0, 0, A, A, h, "#4e4a46", { grad: true });
      windows(g, b.L, 2, 2, "rgba(255,150,60,0.6)", "#18181c", rng);
      windows(g, b.R, 2, 2, "rgba(255,150,60,0.4)", "#121216", rng);
      prism(g, -6, -6, h, A * 0.55, A * 0.55, 20, "#5a5650");
      line(g, [pr(-A, A, h * 0.6), pr(0, A, h * 0.3), pr(A, A, h * 0.7)], "rgba(0,0,0,0.5)", 1.2);
    },
    car(g, P, rng) {
      const col = rng.pick(["#6a2a24", "#2a3a5a", "#5a5a5a", "#3a4a2a"]);
      prism(g, 0, 0, 3, A * 0.95, A * 0.55, 12, col, { grad: true });
      const cab = prism(g, -3, 0, 15, A * 0.5, A * 0.48, 10, M.shade(col, -0.1));
      faceQuad(g, cab.L, 0.1, 0.15, 0.9, 0.9, "#1a2028");
      faceQuad(g, cab.R, 0.1, 0.15, 0.9, 0.9, "#141a20");
      for (const [x, y] of [[-A * 0.6, A * 0.55], [A * 0.6, A * 0.55]]) { const [sx, sy] = pr(x, y, 4); ell(g, sx, sy, 5, 4, "#111", "#333"); }
      glow(g, ...pr(A, 0, 10), 10, "#ff6a2a", 0.4);
      for (let i = 0; i < 3; i++) { const [sx, sy] = pr(rng.range(-A, A), rng.range(-6, 6), 28); ell(g, sx, sy - i * 6, 6 + i * 2, 4 + i, `rgba(40,40,40,${0.25 - i * 0.06})`); }
    },
    barrier(g, P, rng) {
      const b = prism(g, 0, 0, 0, A, A * 0.45, 18, "#9a958c", { grad: true });
      faceQuad(g, b.L, 0, 0.35, 1, 0.55, "#c0392b");
      faceQuad(g, b.L, 0.1, 0.35, 0.3, 0.55, "#eee");
      faceQuad(g, b.L, 0.5, 0.35, 0.7, 0.55, "#eee");
    },
    rubble(g, P, rng) {
      for (let i = 0; i < 7; i++) {
        const x = rng.range(-A * 0.7, A * 0.7), y = rng.range(-A * 0.7, A * 0.7), s = rng.range(5, 11);
        prism(g, x, y, 0, s, s * rng.range(0.6, 1), rng.range(6, 18), rng.pick(["#6a645e", "#5a5652", "#7a746c"]));
      }
      line(g, [pr(-A, 0, 10), pr(0, -4, 26), pr(A * 0.6, 4, 18)], "#8a4a2a", 2);
    },
    // ---- 2. Industrial Complex ----
    machine(g, P, rng) {
      const h = rng.range(55, 70);
      const b = prism(g, 0, 0, 0, A, A, h, "#5a5e62", { grad: true });
      faceQuad(g, b.L, 0.1, 0.55, 0.9, 0.85, "#2a2c2e", "rgba(0,0,0,0.5)");
      for (let i = 0; i < 5; i++) faceQuad(g, b.L, 0.15 + i * 0.15, 0.6, 0.22 + i * 0.15, 0.8, "#111");
      faceQuad(g, b.R, 0.2, 0.2, 0.8, 0.45, "#1a1a1a");
      glow(g, ...b.R(0.5, 0.32), 14, "#ff7a1a", 0.7);
      faceQuad(g, b.R, 0.3, 0.26, 0.7, 0.38, "#ff9a3a");
      cyl(g, -8, -8, h, 6, 18, "#6a6e72");
      const [sx, sy] = pr(A * 0.6, A * 0.6, h + 2);
      eye(g, sx, sy - 3, 2.5, rng.chance(0.5) ? "#ffcf3a" : "#ff3a2a");
    },
    machine2(g, P, rng) {
      const b = prism(g, 0, 0, 0, A, A, 38, "#4e5256", { grad: true });
      faceQuad(g, b.L, 0, 0.75, 1, 0.9, "#d9a31a");
      for (let i = 0; i < 6; i++) faceQuad(g, b.L, i / 6, 0.75, i / 6 + 0.08, 0.9, "#1a1a1a");
      cyl(g, 0, 0, 38, 12, 14, "#7a7e82");
      cyl(g, 0, 0, 52, 6, 16, "#5a5e62");
    },
    crates(g, P, rng) {
      const col = "#8a6a3a";
      const draw = (x, y, z, s) => {
        const b = prism(g, x, y, z, s, s, s * 1.6, col, { grad: true });
        line(g, [b.L(0, 0), b.L(1, 1)], "rgba(0,0,0,0.3)", 1.5);
        line(g, [b.L(0, 1), b.L(1, 0)], "rgba(0,0,0,0.3)", 1.5);
        line(g, [b.R(0, 0), b.R(1, 1)], "rgba(0,0,0,0.3)", 1.5);
        faceQuad(g, b.R, 0.25, 0.35, 0.75, 0.6, "rgba(220,60,30,0.5)");
      };
      draw(-6, 4, 0, 13);
      draw(8, -6, 0, 12);
      if (rng.chance(0.7)) draw(-4, -2, 21, 11);
    },
    tank(g, P, rng) {
      const h = rng.range(48, 62);
      const [sx, sy] = cyl(g, 0, 0, 0, 20, h, "#7a8088");
      for (let i = 1; i < 4; i++) { g.strokeStyle = "rgba(0,0,0,0.3)"; g.beginPath(); g.ellipse(sx, sy - (h * i) / 4, 20, 10, 0, 0, Math.PI); g.stroke(); }
      g.fillStyle = "#d9a31a";
      g.fillRect(sx - 6, sy - h * 0.55, 12, 8);
      g.fillStyle = "#111";
      g.font = "bold 7px sans-serif";
      g.fillText("!", sx - 1.5, sy - h * 0.55 + 7);
      line(g, [[sx + 18, sy - h + 4], [sx + 26, sy - h + 4], [sx + 26, sy - 6]], "#4a4e52", 3);
    },
    pipes(g, P, rng) {
      for (let i = 0; i < 3; i++) {
        const y = -14 + i * 14;
        const [x0, y0] = pr(-A, y, 8 + i * 4), [x1, y1] = pr(A, y, 8 + i * 4);
        line(g, [[x0, y0], [x1, y1]], "#3a3c3e", 9);
        line(g, [[x0, y0 - 2], [x1, y1 - 2]], i === 1 ? "#c9a24a" : "#7a7e82", 6);
        line(g, [[x0, y0 - 3], [x1, y1 - 3]], "rgba(255,255,255,0.25)", 1.5);
      }
      prism(g, -A + 4, 0, 0, 4, A, 22, "#5a5e62");
      prism(g, A - 4, 0, 0, 4, A, 22, "#5a5e62");
    },
    // ---- 3. Desert Wasteland ----
    bunker(g, P, rng) {
      const b = prism(g, 0, 0, 0, A, A, 32, "#b09870", { grad: true });
      faceQuad(g, b.L, 0.15, 0.45, 0.85, 0.65, "#1a140c");
      faceQuad(g, b.R, 0.2, 0.45, 0.8, 0.65, "#120e08");
      const t = [pr(-A, -A, 32), pr(A, -A, 32), pr(A, A, 32), pr(-A, A, 32)];
      poly(g, t, "#c9b088");
      ell(g, ...pr(-4, -4, 34), 14, 6, "rgba(220,190,140,0.8)");
      line(g, [pr(6, 6, 32), pr(6, 6, 48)], "#4a4030", 1.5);
    },
    sandbags(g, P, rng) {
      for (let row = 0; row < 3; row++) {
        for (let i = 0; i < 4 - row; i++) {
          const x = -A + 8 + i * 11 + row * 5;
          const [sx, sy] = pr(x, 6, 4 + row * 7);
          ell(g, sx, sy, 8, 5, c("#a89060"), "rgba(0,0,0,0.4)");
          line(g, [[sx - 5, sy - 1], [sx + 5, sy - 1]], "rgba(255,255,255,0.15)", 1);
        }
      }
    },
    rock(g, P, rng) {
      const pts = [];
      const n = 7, h = rng.range(26, 40);
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU;
        pts.push(pr(Math.cos(a) * A * rng.range(0.7, 1), Math.sin(a) * A * rng.range(0.7, 1), 0));
      }
      const top = pts.map(([x, y]) => [x * 0.7, y * 0.7 - h]);
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        const lit = Math.cos((i / n) * TAU + 2.4);
        poly(g, [pts[i], pts[j], top[j], top[i]], M.shade("#a8845a", lit * 0.2 - 0.1), "rgba(0,0,0,0.25)");
      }
      poly(g, top, "#c8a074", "rgba(0,0,0,0.25)");
      line(g, [top[1], [top[1][0] + 4, top[1][1] + 14]], "rgba(0,0,0,0.2)", 1);
    },
    rock2(g, P, rng) {
      OBST.rock(g, P, rng);
      ell(g, ...pr(0, 0, 36), 10, 4, "rgba(255,230,180,0.25)");
    },
    drums(g, P, rng) {
      const pos = [[-8, -6], [8, 0], [-4, 10]];
      for (const [x, y] of pos) {
        const col = rng.pick(["#8a3a2a", "#3a5a6a", "#6a6a3a"]);
        const [sx, sy] = cyl(g, x, y, 0, 8, 22, col);
        line(g, [[sx - 8, sy - 7], [sx + 8, sy - 7]], "rgba(0,0,0,0.3)", 1);
        line(g, [[sx - 8, sy - 15], [sx + 8, sy - 15]], "rgba(0,0,0,0.3)", 1);
      }
    },
    // ---- 4. Frozen Frontier ----
    iceblock(g, P, rng) {
      const h = rng.range(40, 64);
      const b = prism(g, 0, 0, 0, A, A, h, "#8ccbe6", { top: "#e6f8ff", left: "rgba(140,205,235,0.95)", right: "rgba(90,160,200,0.95)" });
      line(g, [b.L(0.2, 0), b.L(0.4, 0.6), b.L(0.3, 1)], "rgba(255,255,255,0.6)", 1.2);
      line(g, [b.R(0.6, 0.1), b.R(0.5, 0.7)], "rgba(255,255,255,0.4)", 1.2);
      glow(g, ...b.L(0.5, 0.5), 20, "#9ae8ff", 0.35);
      for (let i = 0; i < 3; i++) {
        const [x, y] = b.T(rng.range(0.2, 0.8), rng.range(0.2, 0.8));
        poly(g, [[x - 4, y], [x, y - rng.range(10, 20)], [x + 4, y]], "rgba(220,245,255,0.9)", "rgba(80,150,190,0.6)");
      }
    },
    iceblock2(g, P, rng) {
      for (let i = 0; i < 4; i++) {
        const x = rng.range(-12, 12), y = rng.range(-12, 12), h = rng.range(26, 56);
        const [sx, sy] = pr(x, y, 0);
        poly(g, [[sx - 7, sy], [sx - 3, sy - h], [sx + 2, sy - h - 6], [sx + 7, sy]], "rgba(160,220,245,0.92)", "rgba(60,130,170,0.7)");
        line(g, [[sx - 1, sy - 2], [sx, sy - h]], "rgba(255,255,255,0.6)", 1);
      }
      glow(g, 0, -20, 26, "#9ae8ff", 0.3);
    },
    snowcrate(g, P, rng) {
      const b = prism(g, 0, 0, 0, A * 0.9, A * 0.9, 30, "#4a5a6a", { grad: true });
      faceQuad(g, b.L, 0.1, 0.3, 0.9, 0.7, "#3a4a5a", "rgba(0,0,0,0.4)");
      faceQuad(g, b.R, 0.35, 0.4, 0.65, 0.6, "#d9a31a");
      const t = [pr(-A, -A, 31), pr(A, -A, 33), pr(A, A, 31), pr(-A, A, 33)];
      poly(g, t, "#f2f8ff", "rgba(150,190,220,0.6)");
      for (let i = 0; i < 4; i++) { const p = b.L(i / 4 + 0.1, 1); ell(g, p[0], p[1] + 2, 4, 3, "#f2f8ff"); }
    },
    frozentank(g, P, rng) {
      const [sx, sy] = cyl(g, 0, 0, 0, 19, 46, "#5a7088");
      ell(g, sx, sy - 46, 19, 9.5, "#f2f8ff");
      for (let i = 0; i < 6; i++) poly(g, [[sx - 15 + i * 6, sy - 40], [sx - 13 + i * 6, sy - 30 + (i % 2) * 6], [sx - 11 + i * 6, sy - 40]], "rgba(210,240,255,0.9)");
      glow(g, sx, sy - 22, 16, "#7ae8ff", 0.4);
      g.fillStyle = "#7ae8ff";
      g.fillRect(sx - 2, sy - 28, 4, 12);
    },
    antenna(g, P, rng) {
      prism(g, 0, 0, 0, A * 0.6, A * 0.6, 14, "#5a6a7a");
      const [sx, sy] = pr(0, 0, 14);
      line(g, [[sx - 8, sy], [sx, sy - 70]], "#8a9aaa", 2);
      line(g, [[sx + 8, sy], [sx, sy - 70]], "#8a9aaa", 2);
      for (let i = 1; i < 6; i++) line(g, [[sx - 8 + i * 1.3, sy - i * 12], [sx + 8 - i * 1.3, sy - i * 12]], "#6a7a8a", 1);
      ell(g, sx + 8, sy - 60, 12, 7, "#d8e4ee", "#6a7a8a", 1.5);
      ell(g, sx + 8, sy - 60, 3, 2, "#6a7a8a");
      eye(g, sx, sy - 72, 2, "#ff3a2a");
    },
    // ---- 5. Underground Laboratory ----
    server(g, P, rng) {
      const b = prism(g, 0, 0, 0, A * 0.9, A * 0.7, 46, "#d8dedc", { grad: true });
      faceQuad(g, b.L, 0.1, 0.15, 0.9, 0.85, "#2a3432");
      for (let j = 0; j < 6; j++) for (let i = 0; i < 4; i++) {
        const lit = rng.chance(0.5);
        faceQuad(g, b.L, 0.15 + i * 0.18, 0.2 + j * 0.11, 0.25 + i * 0.18, 0.25 + j * 0.11, lit ? P.accent : "#1a2220");
      }
      faceQuad(g, b.R, 0.15, 0.2, 0.85, 0.8, "#b8c0be", "rgba(0,0,0,0.3)");
      glow(g, ...b.L(0.5, 0.5), 22, P.accent, 0.25);
    },
    vat(g, P, rng) {
      const [sx, sy] = cyl(g, 0, 0, 0, 18, 10, "#9aa4a2");
      // glass tube with green liquid and a specimen silhouette
      const gx = sx, gy = sy - 10, h = 50;
      g.fillStyle = vgrad(g, gy - h, gy, "rgba(120,255,160,0.35)", "rgba(40,200,100,0.6)");
      g.beginPath();
      g.moveTo(gx - 14, gy);
      g.lineTo(gx - 14, gy - h);
      g.ellipse(gx, gy - h, 14, 7, 0, Math.PI, 0);
      g.lineTo(gx + 14, gy);
      g.ellipse(gx, gy, 14, 7, 0, 0, Math.PI);
      g.fill();
      g.fillStyle = "rgba(20,60,40,0.6)";
      ell(g, gx, gy - 30, 5, 7, "rgba(20,60,40,0.7)");
      ell(g, gx, gy - 40, 4, 4, "rgba(20,60,40,0.7)");
      limb(g, gx - 2, gy - 24, gx - 6, gy - 14, 2.5, "#1e4a32");
      limb(g, gx + 2, gy - 24, gx + 5, gy - 14, 2.5, "#1e4a32");
      for (let i = 0; i < 5; i++) ell(g, gx + rng.range(-9, 9), gy - rng.range(5, 45), 1.5, 1.5, "rgba(220,255,230,0.7)");
      line(g, [[gx - 9, gy - h + 2], [gx - 9, gy - 4]], "rgba(255,255,255,0.4)", 2);
      glow(g, gx, gy - 25, 30, P.accent, 0.4);
      cyl(g, 0, 0, 60, 16, 8, "#9aa4a2");
    },
    vat2(g, P, rng) {
      OBST.server(g, P, rng);
    },
    pylon(g, P, rng) {
      prism(g, 0, 0, 0, A * 0.6, A * 0.6, 10, "#8a9490");
      const [sx, sy] = pr(0, 0, 10);
      poly(g, [[sx - 7, sy], [sx - 4, sy - 58], [sx + 4, sy - 58], [sx + 7, sy]], vgrad(g, sy - 58, sy, "#e8eeec", "#7a8480"), "rgba(0,0,0,0.4)");
      for (let i = 0; i < 4; i++) ell(g, sx, sy - 14 - i * 12, 6, 2.5, P.accent);
      eye(g, sx, sy - 62, 5, P.accent);
      glow(g, sx, sy - 40, 30, P.accent, 0.4);
    },
    labcrate(g, P, rng) {
      const b = prism(g, 0, 0, 0, A * 0.85, A * 0.85, 26, "#e0e6e4", { grad: true });
      faceQuad(g, b.L, 0.3, 0.3, 0.7, 0.75, "#f0c419");
      const [x, y] = b.L(0.5, 0.52);
      ell(g, x, y, 3, 3, "#1a1a1a");
      faceQuad(g, b.R, 0, 0.82, 1, 0.92, P.accent);
    },
    // ---- 6. Cyberpunk District ----
    neonbldg(g, P, rng) {
      const h = rng.range(90, 130);
      const b = prism(g, 0, 0, 0, A, A, h, "#22202e", { grad: true });
      windows(g, b.L, 3, 7, M.rgba(P.accent2, 0.8), "#0e0d16", rng);
      windows(g, b.R, 3, 7, M.rgba(P.accent, 0.6), "#0c0b12", rng);
      faceQuad(g, b.L, 0, 0.98, 1, 1, P.accent);
      faceQuad(g, b.R, 0, 0.98, 1, 1, P.accent2);
      // vertical neon sign
      const s0 = b.R(0.85, 0.35), s1 = b.R(0.85, 0.8);
      poly(g, [[s0[0] - 1, s0[1]], [s0[0] + 9, s0[1] - 5], [s1[0] + 9, s1[1] - 5], [s1[0] - 1, s1[1]]], "#0a0a10", P.accent, 1.5);
      glow(g, s0[0] + 4, (s0[1] + s1[1]) / 2, 30, P.accent, 0.6);
      for (let i = 0; i < 4; i++) {
        const y = s1[1] + 4 + i * ((s0[1] - s1[1]) / 4.5);
        g.fillStyle = i % 2 ? P.accent2 : P.accent;
        g.fillRect(s0[0] + 2, y - 2, 5, 3);
      }
    },
    neonbldg2(g, P, rng) {
      const h = rng.range(60, 80);
      const b = prism(g, 0, 0, 0, A, A, h, "#1c1a26", { grad: true });
      windows(g, b.L, 2, 4, M.rgba(P.accent, 0.6), "#0e0d16", rng);
      // holographic ad panel
      const q = [b.R(0.1, 0.4), b.R(0.9, 0.4), b.R(0.9, 0.85), b.R(0.1, 0.85)];
      poly(g, q, M.rgba(P.accent2, 0.35), P.accent2, 1);
      glow(g, ...b.R(0.5, 0.62), 30, P.accent2, 0.6);
      line(g, [b.R(0.25, 0.55), b.R(0.75, 0.75)], "#ffffff", 1.5);
      line(g, [b.R(0.25, 0.75), b.R(0.75, 0.55)], "#ffffff", 1.5);
    },
    vending(g, P, rng) {
      const b = prism(g, 0, 0, 0, A * 0.7, A * 0.5, 40, "#2a2834", { grad: true });
      faceQuad(g, b.L, 0.1, 0.25, 0.75, 0.9, M.rgba(P.accent2, 0.5), P.accent2);
      for (let j = 0; j < 4; j++) for (let i = 0; i < 3; i++) {
        const p = b.L(0.18 + i * 0.2, 0.35 + j * 0.15);
        ell(g, p[0], p[1], 2, 2, ["#ff3a5a", "#3aff9a", "#ffd23a"][(i + j) % 3]);
      }
      glow(g, ...b.L(0.4, 0.6), 24, P.accent2, 0.5);
      faceQuad(g, b.L, 0.8, 0.4, 0.92, 0.6, P.accent);
    },
    holo(g, P, rng) {
      prism(g, 0, 0, 0, A * 0.45, A * 0.45, 10, "#2a2834");
      const [sx, sy] = pr(0, 0, 10);
      line(g, [[sx, sy], [sx, sy - 40]], "#3a3846", 3);
      // floating hologram billboard
      const t = performance.now() / 1000;
      poly(g, [[sx - 26, sy - 46], [sx + 26, sy - 60], [sx + 26, sy - 90], [sx - 26, sy - 76]], M.rgba(P.accent, 0.25), M.rgba(P.accent, 0.9), 1.5);
      for (let i = 0; i < 6; i++) line(g, [[sx - 24, sy - 50 - i * 5], [sx + 24, sy - 64 - i * 5]], M.rgba(P.accent2, 0.25), 1);
      ell(g, sx - 6, sy - 68, 7, 7, "rgba(255,255,255,0.3)", P.accent2, 1.2);
      line(g, [[sx + 4, sy - 70], [sx + 18, sy - 74]], "#ffffff", 2);
      line(g, [[sx + 4, sy - 64], [sx + 14, sy - 67]], "#ffffff", 1.4);
      glow(g, sx, sy - 68, 40, P.accent, 0.5);
    },
    barrierN(g, P, rng) {
      const b = prism(g, 0, 0, 0, A, A * 0.35, 16, "#2a2834", { grad: true });
      faceQuad(g, b.L, 0, 0.6, 1, 0.75, P.accent);
      glow(g, ...b.L(0.5, 0.68), 26, P.accent, 0.4);
    },
    // ---- 7. Machine Graveyard ----
    scrap(g, P, rng) {
      for (let i = 0; i < 9; i++) {
        const x = rng.range(-A * 0.8, A * 0.8), y = rng.range(-A * 0.8, A * 0.8);
        const z = rng.range(0, 18 - Math.hypot(x, y) * 0.3);
        prism(g, x, y, Math.max(0, z), rng.range(4, 9), rng.range(3, 8), rng.range(5, 12), rng.pick(["#7a5a3a", "#6a6a6a", "#8a4a2a", "#5a5a4a"]));
      }
      const [sx, sy] = pr(4, -4, 22);
      g.fillStyle = "#5a5a5a";
      g.beginPath();
      for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU, r = i % 2 ? 9 : 6.5; g.lineTo(sx + Math.cos(a) * r, sy + Math.sin(a) * r * 0.6); }
      g.fill();
      ell(g, sx, sy, 3, 2, "#2a2a2a");
    },
    scrap2(g, P, rng) {
      OBST.scrap(g, P, rng);
      line(g, [pr(-A, 0, 8), pr(-6, -4, 34), pr(4, 0, 44)], "#6a4a2a", 3);
    },
    robothead(g, P, rng) {
      const b = prism(g, 0, 0, 0, A, A * 0.9, 40, "#6a5040", { grad: true });
      const e1 = b.L(0.3, 0.6), e2 = b.L(0.7, 0.6);
      ell(g, e1[0], e1[1], 6, 5, "#1a1210");
      ell(g, e2[0], e2[1], 6, 5, "#1a1210");
      if (rng.chance(0.5)) eye(g, e1[0], e1[1], 2, "#ffe03a");
      faceQuad(g, b.L, 0.2, 0.15, 0.8, 0.3, "#2a1a10");
      for (let i = 0; i < 5; i++) faceQuad(g, b.L, 0.24 + i * 0.11, 0.17, 0.3 + i * 0.11, 0.28, "#8a7a60");
      line(g, [b.T(0.5, 0.5), [b.T(0.5, 0.5)[0] + 6, b.T(0.5, 0.5)[1] - 20]], "#5a4030", 2);
      rivets(g, [b.R(0.2, 0.8), b.R(0.8, 0.8), b.R(0.2, 0.2), b.R(0.8, 0.2)], 1.5);
    },
    wreck(g, P, rng) {
      prism(g, 0, 0, 0, A * 0.9, A * 0.7, 20, "#6a4a32", { grad: true });
      const [sx, sy] = pr(0, 0, 20);
      line(g, [[sx - 10, sy], [sx - 18, sy - 22], [sx - 10, sy - 34]], "#7a5a3a", 5);
      line(g, [[sx + 8, sy], [sx + 16, sy - 18]], "#7a5a3a", 5);
      ell(g, sx - 10, sy - 34, 6, 5, "#5a3a22", "rgba(0,0,0,0.5)");
      ball(g, sx + 2, sy - 8, 9, "#5a4a3a");
      eye(g, sx + 4, sy - 10, 1.8, "#ff6a2a");
    },
    tires(g, P, rng) {
      for (let i = 0; i < 4; i++) {
        const [sx, sy] = pr(rng.range(-8, 8), rng.range(-8, 8), i * 6);
        ell(g, sx, sy, 13, 7, "#1a1a1a", "#333", 2);
        ell(g, sx, sy - 1, 6, 3, "#3a2a20");
      }
    },
    // ---- 8. Military Fortress ----
    fortwall(g, P, rng) {
      const b = prism(g, 0, 0, 0, A, A, 38, "#6a6e5a", { grad: true });
      faceQuad(g, b.L, 0.2, 0.55, 0.8, 0.7, "#1a1c14");
      faceQuad(g, b.R, 0.2, 0.55, 0.8, 0.7, "#141610");
      for (let i = 0; i < 4; i++) prism(g, -A + 5 + i * 11, -A + 5, 38, 4, 4, 6, "#7a7e6a");
      line(g, [b.L(0, 0.3), b.L(1, 0.3)], "rgba(255,210,60,0.6)", 2);
    },
    fortwall2(g, P, rng) {
      const b = prism(g, 0, 0, 0, A, A, 26, "#5a5e4a", { grad: true });
      cyl(g, 0, 0, 26, 12, 10, "#6a6e5a");
      const [sx, sy] = pr(0, 0, 40);
      line(g, [[sx, sy], [sx + 22, sy + 4]], "#3a3e2a", 4);
      eye(g, sx - 4, sy - 2, 1.6, "#ff2a1a");
    },
    missilerack(g, P, rng) {
      prism(g, 0, 0, 0, A, A * 0.6, 12, "#4a5038");
      for (let i = 0; i < 3; i++) {
        const [x0, y0] = pr(-A + 8 + i * 13, 0, 14);
        poly(g, [[x0 - 4, y0], [x0 - 4, y0 - 24], [x0, y0 - 30], [x0 + 4, y0 - 24], [x0 + 4, y0]], vgrad(g, y0 - 30, y0, "#d8d8d0", "#8a8a80"), "rgba(0,0,0,0.5)");
        g.fillStyle = "#c0392b";
        g.fillRect(x0 - 4, y0 - 24, 8, 3);
      }
    },
    ammo(g, P, rng) {
      for (let i = 0; i < 3; i++) {
        const b = prism(g, -6 + (i % 2) * 12, -6 + i * 6, i === 2 ? 16 : 0, 10, 7, 14, "#4a5a32", { grad: true });
        faceQuad(g, b.L, 0.2, 0.35, 0.8, 0.65, "#d9c35a");
      }
    },
    // ---- 9. AI Core ----
    servertower(g, P, rng) {
      const h = rng.range(80, 110);
      const b = prism(g, 0, 0, 0, A * 0.85, A * 0.85, h, "#1a2232", { grad: true });
      for (let j = 0; j < 12; j++) {
        faceQuad(g, b.L, 0.1, 0.06 + j * 0.075, 0.9, 0.1 + j * 0.075, j % 3 ? "#0e1420" : M.rgba(P.accent, 0.8));
        if (rng.chance(0.6)) { const p = b.L(rng.range(0.2, 0.8), 0.08 + j * 0.075); ell(g, p[0], p[1], 1.2, 1.2, rng.chance(0.3) ? "#ffffff" : P.accent); }
      }
      for (let j = 0; j < 6; j++) faceQuad(g, b.R, 0.45, 0.1 + j * 0.15, 0.55, 0.2 + j * 0.15, M.rgba(P.accent, 0.6));
      glow(g, ...b.L(0.5, 0.5), 30, P.accent, 0.3);
    },
    servertower2(g, P, rng) {
      OBST.servertower(g, P, rng);
    },
    datapillar(g, P, rng) {
      prism(g, 0, 0, 0, A * 0.7, A * 0.7, 12, "#1a2232");
      const [sx, sy] = pr(0, 0, 12);
      for (let i = 0; i < 4; i++) {
        const y = sy - 12 - i * 14;
        poly(g, [[sx, y - 10], [sx + 10, y - 5], [sx, y], [sx - 10, y - 5]], M.rgba(P.accent, 0.35 + i * 0.1), P.accent, 1);
      }
      glow(g, sx, sy - 40, 36, P.accent, 0.5);
      eye(g, sx, sy - 70, 4, "#ffffff");
    },
    coolant(g, P, rng) {
      const [sx, sy] = cyl(g, 0, 0, 0, 18, 40, "#2a3448");
      for (let i = 0; i < 3; i++) ell(g, sx, sy - 10 - i * 10, 18, 9, null, M.rgba(P.accent, 0.6), 1.5);
      ell(g, sx, sy - 40, 12, 6, M.rgba(P.accent, 0.6));
      glow(g, sx, sy - 40, 20, P.accent, 0.5);
    },
    node(g, P, rng) {
      prism(g, 0, 0, 0, A * 0.7, A * 0.7, 18, "#1a2232", { grad: true });
      const [sx, sy] = pr(0, 0, 32);
      ball(g, sx, sy, 10, "#2a4a7a");
      glow(g, sx, sy, 26, P.accent, 0.7);
      ell(g, sx, sy, 15, 5, null, M.rgba(P.accent, 0.8), 1.2);
    },
    // ---- 10. Final Frontier ----
    monolith(g, P, rng) {
      const h = rng.range(90, 130);
      const [sx, sy] = pr(0, 0, 0);
      poly(g, [[sx - 20, sy], [sx - 12, sy - h], [sx, sy - h - 14], [sx, sy + 8]], vgrad(g, sy - h, sy, "#3a2a4a", "#140e1a"), "rgba(0,0,0,0.5)");
      poly(g, [[sx, sy + 8], [sx, sy - h - 14], [sx + 12, sy - h], [sx + 20, sy]], vgrad(g, sy - h, sy, "#24182e", "#0a070e"), "rgba(0,0,0,0.5)");
      for (let i = 0; i < 4; i++) {
        const y = sy - 20 - i * (h / 5);
        line(g, [[sx - 12, y], [sx, y + 5], [sx + 12, y]], P.accent, 1.5);
      }
      glow(g, sx, sy - h * 0.5, 40, P.accent, 0.35);
      eye(g, sx, sy - h * 0.75, 3, P.accent2);
    },
    monolith2(g, P, rng) {
      OBST.monolith(g, P, rng);
    },
    pylonA(g, P, rng) {
      const [sx, sy] = pr(0, 0, 0);
      poly(g, [[sx - 16, sy], [sx - 4, sy - 70], [sx + 4, sy - 70], [sx + 16, sy]], vgrad(g, sy - 70, sy, "#4a3a5a", "#1a1222"), "rgba(0,0,0,0.5)");
      ell(g, sx, sy - 76, 9, 9, null, P.accent2, 2);
      eye(g, sx, sy - 76, 4, P.accent);
      glow(g, sx, sy - 76, 34, P.accent, 0.6);
      line(g, [[sx - 6, sy - 10], [sx - 2, sy - 60]], M.rgba(P.accent, 0.7), 1);
    },
    crystal(g, P, rng) {
      for (let i = 0; i < 5; i++) {
        const [sx, sy] = pr(rng.range(-12, 12), rng.range(-12, 12), 0);
        const h = rng.range(24, 60), w = rng.range(5, 9), lean = rng.range(-8, 8);
        poly(g, [[sx - w, sy], [sx - w * 0.6 + lean, sy - h], [sx + lean, sy - h - 10], [sx + w * 0.6 + lean, sy - h], [sx + w, sy]], M.rgba(P.accent, 0.75), M.shade(P.accent, 0.4), 1);
        line(g, [[sx, sy], [sx + lean, sy - h - 8]], "rgba(255,255,255,0.5)", 1);
      }
      glow(g, 0, -30, 40, P.accent, 0.5);
    },
    spire(g, P, rng) {
      const [sx, sy] = pr(0, 0, 0);
      poly(g, [[sx - 18, sy], [sx, sy - 120], [sx + 18, sy]], vgrad(g, sy - 120, sy, "#5a3a7a", "#160e1e"), "rgba(0,0,0,0.5)");
      line(g, [[sx, sy], [sx, sy - 118]], M.rgba(P.accent2, 0.7), 1.5);
      for (let i = 0; i < 3; i++) ell(g, sx, sy - 30 - i * 26, 12 - i * 3, 4, null, P.accent, 1.5);
      glow(g, sx, sy - 118, 26, P.accent2, 0.7);
    },
  };
  // Some kinds stand taller; used for sprite canvas size and transparency checks.
  const sprites = new Map();
  Art.obstacleSprite = function (kind, stage, variant) {
    const key = kind + "|" + stage.name + "|" + variant;
    let s = sprites.get(key);
    if (s) return s;
    const W = T * 2 + 40, H = 210;
    const cv = M.makeCanvas(W, H);
    const g = cv.getContext("2d");
    const ax = W / 2, ay = H - T / 2 - 14;
    g.translate(ax, ay);
    const rng = M.RNG(variant * 977 + kind.length * 131 + 7);
    (OBST[kind] || OBST.rubble)(g, stage.pal, rng);
    // measure the drawn top for transparency checks
    const data = g.getImageData(0, 0, W, H).data;
    let top = H;
    for (let y = 0; y < H && top === H; y++) for (let x = 0; x < W; x += 2) if (data[(y * W + x) * 4 + 3] > 10) { top = y; break; }
    s = { canvas: cv, ax, ay, height: ay - top };
    sprites.set(key, s);
    return s;
  };
  Art.clearSprites = () => sprites.clear();
  // The low perimeter wall pieces.
  Art.wallSprite = function (stage, front) {
    const key = "wall|" + stage.name + "|" + front;
    let s = sprites.get(key);
    if (s) return s;
    const W = T * 2 + 20, H = 140;
    const cv = M.makeCanvas(W, H);
    const g = cv.getContext("2d");
    const ax = W / 2, ay = H - T / 2 - 8;
    g.translate(ax, ay);
    const P = stage.pal;
    const base = M.shade(P.tileA, -0.35);
    const h = front ? 8 : 46;
    const b = prism(g, 0, 0, 0, T / 2, T / 2, h, base, { grad: true });
    if (!front) {
      faceQuad(g, b.L, 0, 0.82, 1, 0.9, M.rgba(P.accent, 0.7));
      faceQuad(g, b.R, 0, 0.82, 1, 0.9, M.rgba(P.accent, 0.5));
      rivets(g, [b.L(0.1, 0.5), b.L(0.9, 0.5), b.R(0.1, 0.5), b.R(0.9, 0.5)], 1.2);
    } else {
      faceQuad(g, b.L, 0, 0.5, 1, 1, M.rgba(P.accent, 0.4));
    }
    s = { canvas: cv, ax, ay, height: h + 30 };
    sprites.set(key, s);
    return s;
  };

  /* ======================================================================
   * GUNS (drawn along +x from the grip)
   * ==================================================================== */
  Art.gun = function (g, style, len, body, accent, spin = 0) {
    const L = len;
    const dk = M.shade(body, -0.4), lt = M.shade(body, 0.3);
    const box = (x, y, w, h, col) => { g.fillStyle = c(col); g.fillRect(x, y, w, h); };
    switch (style) {
      case "pistol":
        box(-2, -2.5, L * 0.85, 5, body);
        box(L * 0.85 - 2, -1.5, 4, 3, dk);
        box(-1, 1.5, 4, 5, dk);
        box(2, -2.5, L * 0.5, 1.2, accent);
        break;
      case "smg":
        box(-6, -2, 6, 4, dk);
        box(0, -3, L * 0.6, 6, body);
        box(L * 0.6, -2, L * 0.4, 4, dk);
        box(L * 0.25, 3, 3.5, 7, dk);
        box(2, -4, 6, 1.5, accent);
        break;
      case "shotgun":
        box(-10, -2.5, 10, 5, M.shade(body, -0.1));
        box(0, -3, L * 0.55, 6, body);
        box(L * 0.55, -2.4, L * 0.45, 3, dk);
        box(L * 0.45, 0.8, L * 0.35, 3, lt);
        box(L * 0.2, -3.6, L * 0.3, 1.2, accent);
        break;
      case "hmg":
        box(-8, -3, 8, 6, dk);
        box(0, -4.5, L * 0.6, 9, body);
        box(L * 0.6, -2, L * 0.4, 4, dk);
        for (let i = 0; i < 4; i++) box(L * 0.62 + i * 4, -3, 2, 6, "#222");
        box(L * 0.2, 4.5, 8, 6, "#5a5a3a");
        box(4, -5.5, 10, 1.5, accent);
        break;
      case "sniper":
        box(-10, -2.5, 10, 5, M.shade(body, -0.1));
        box(0, -2.5, L * 0.5, 5, body);
        box(L * 0.5, -1.2, L * 0.5, 2.4, dk);
        box(4, -7, L * 0.35, 3.5, "#1a1a1a");
        ell(g, 4 + L * 0.35, -5.3, 1.6, 1.6, c(accent));
        box(L * 0.3, 2.5, 3, 4, dk);
        break;
      case "rocket":
        box(-6, -5, L, 10, body);
        box(L - 6, -6, 6, 12, dk);
        box(-9, -6, 4, 12, dk);
        box(L * 0.3, -7.5, 6, 2.5, accent);
        box(L * 0.2, 5, 4, 5, dk);
        break;
      case "grenade":
        box(-6, -2.5, 8, 5, dk);
        ell(g, L * 0.3, 0, 7, 6, c(body), "rgba(0,0,0,0.5)");
        box(L * 0.45, -4, L * 0.55, 8, M.shade(body, -0.15));
        box(L * 0.3 - 1, -6, 2, 12, accent);
        break;
      case "laser":
      case "cryo":
      case "eshotgun":
        box(-6, -2.5, 6, 5, dk);
        g.fillStyle = lgrad(g, 0, -4, 0, 4, [c(lt), c(body), c(dk)]);
        g.beginPath();
        g.moveTo(0, -4); g.lineTo(L * 0.75, -3); g.lineTo(L, -1.5); g.lineTo(L, 1.5); g.lineTo(L * 0.75, 3); g.lineTo(0, 4);
        g.fill();
        box(L * 0.1, -1, L * 0.6, 2, accent);
        if (style === "eshotgun") box(L - 3, -4.5, 3, 9, accent);
        if (style === "cryo") for (let i = 0; i < 3; i++) poly(g, [[L * 0.3 + i * 5, -3], [L * 0.33 + i * 5, -8], [L * 0.36 + i * 5, -3]], c(accent));
        glow(g, L, 0, 7, accent, 0.6);
        break;
      case "plasma":
        box(-6, -3, 8, 6, dk);
        box(0, -4.5, L * 0.8, 9, body);
        ell(g, L * 0.45, 0, 5.5, 5.5, c(accent));
        glow(g, L * 0.45, 0, 12, accent, 0.7);
        box(L * 0.8, -3, L * 0.2, 6, dk);
        break;
      case "rail":
        box(-8, -3, 10, 6, dk);
        box(0, -4.5, L, 2.5, body);
        box(0, 2, L, 2.5, body);
        for (let i = 0; i < 5; i++) box(L * 0.15 + i * (L * 0.15), -2, 2.2, 4, accent);
        glow(g, L * 0.5, 0, 12, accent, 0.4);
        break;
      case "flamer":
        box(-6, -2.5, 8, 5, dk);
        box(0, -3, L * 0.7, 6, body);
        box(L * 0.7, -2, L * 0.3, 4, "#2a2a2a");
        ell(g, L * 0.3, 6, 7, 3.5, c("#a8321a"), "rgba(0,0,0,0.5)");
        glow(g, L, 0, 5, "#ff9a2a", 0.8);
        break;
      case "arc":
        box(-6, -3, 8, 6, dk);
        box(0, -3.5, L * 0.6, 7, body);
        g.strokeStyle = c(accent);
        g.lineWidth = 1.4;
        g.beginPath();
        for (let i = 0; i <= 6; i++) g.lineTo(L * 0.6 + i * (L * 0.4 / 6), i % 2 ? -3 : 3);
        g.stroke();
        ell(g, L, 0, 3, 3, c("#ffffff"));
        glow(g, L, 0, 10, accent, 0.8);
        break;
      case "minigun":
        box(-8, -4, 10, 8, dk);
        box(0, -5, L * 0.35, 10, body);
        for (let i = 0; i < 3; i++) {
          const o = Math.sin(spin + (i * TAU) / 3) * 3.2;
          box(L * 0.35, o - 0.9, L * 0.65, 1.8, i === 1 ? "#5a5a5a" : "#3a3a3a");
        }
        box(L * 0.9, -4, 2, 8, dk);
        ell(g, L * 0.15, 7, 6, 4, c("#5a5a3a"), "rgba(0,0,0,0.5)");
        break;
      case "burst":
        box(-4, -3, L * 0.7, 6, body);
        box(L * 0.7 - 4, -1.6, L * 0.34, 3.2, dk);
        box(L * 0.05, 3, 3.5, 6, dk);
        box(L * 0.2, -5, L * 0.3, 2.2, accent);
        break;
      case "missile":
        box(-6, -3, 8, 6, dk);
        box(0, -6, L * 0.8, 12, body);
        for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) ell(g, L * 0.8, -3 + j * 6, 2.2, 2.2, c("#1a1a1a"));
        box(L * 0.2, -7.5, L * 0.3, 2, accent);
        break;
      case "disc":
        box(-6, -3, 8, 6, dk);
        box(0, -3.5, L * 0.6, 7, body);
        g.save();
        g.translate(L * 0.82, 0);
        g.rotate(spin * 2);
        ell(g, 0, 0, 6, 6, c(accent), "rgba(0,0,0,0.5)");
        ell(g, 0, 0, 2, 2, c(dk));
        g.restore();
        break;
      case "particle":
        box(-8, -3.5, 10, 7, dk);
        box(0, -5, L * 0.85, 10, body);
        for (let i = 0; i < 4; i++) ell(g, L * 0.2 + i * L * 0.17, 0, 2, 6, null, c(accent), 1.5);
        box(L * 0.85, -2.5, L * 0.15, 5, dk);
        glow(g, L, 0, 10, accent, 0.7);
        break;
      default: // rifle
        box(-10, -2.5, 8, 5, M.shade(body, -0.1));
        box(-2, -3.2, L * 0.68, 6.4, body);
        box(L * 0.66, -1.5, L * 0.34, 3, dk);
        g.save();
        g.translate(L * 0.28, 3);
        g.rotate(0.25);
        box(0, 0, 4, 7, dk);
        g.restore();
        box(L * 0.1, -5, L * 0.25, 1.8, "#1a1a1a");
        box(L * 0.35, -1, L * 0.25, 1.2, accent);
    }
  };

  /* ======================================================================
   * THE SOLDIER
   * ==================================================================== */
  const ARMOR = "#56667c", ARMOR_DK = "#2a333f", SUIT = "#36402f", ACCENT = "#ff9a2a", VISOR = "#ffb43a";
  Art.soldier = function (g, p, t) {
    setFlash(p.flash);
    const d = M.screenDir(p.aim);
    const facingDown = d.y > -0.2;
    const side = d.x;
    const mv = p.moving;
    const bob = mv > 0.1 ? Math.abs(Math.sin(p.walk)) * 2 * mv : Math.sin(t * 2.2) * 0.6;
    const recoil = p.recoil;
    g.save();
    if (p.deathT > 0) {
      const k = Math.min(1, p.deathT / 0.8);
      g.rotate(k * 1.35 * (side >= 0 ? -1 : 1));
      g.globalAlpha = 1 - Math.max(0, p.deathT - 1.4) / 1.2;
    }
    if (p.rollT > 0) {
      g.translate(0, -12);
      g.rotate((1 - p.rollT) * TAU * (side >= 0 ? 1 : -1));
      g.scale(0.9, 0.8);
      g.translate(0, 12);
    }
    // ---- legs ----
    const m = M.screenDir(p.moveAng);
    for (let i = 0; i < 2; i++) {
      const ph = p.walk + i * Math.PI;
      const swing = Math.sin(ph) * 7 * mv;
      const lift = Math.max(0, Math.cos(ph)) * 3.5 * mv;
      const hx = (i ? 4.3 : -4.3) * (0.6 + 0.4 * Math.abs(d.y)), hy = -17 + bob;
      const fx = hx * 1.1 + m.x * swing, fy = -0.5 + m.y * swing * 0.5 - lift;
      joint(g, hx, hy, fx, fy - 2, 18, side >= 0 ? 0.6 : -0.6, 6.2, 5.4, ARMOR_DK, ARMOR);
      ell(g, fx + side * 1.2, fy - 1, 4.2, 2.6, c("#1c2026"));
    }
    // ---- gun & arms (behind the body when aiming away from the camera) ----
    const drawArms = () => {
      const px = side * 2.5, py = -27 + bob;
      const w = M.WEAPONS[p.weapon] || M.WEAPONS.ar;
      const gl = w.gun.len;
      const fore = 0.55 + 0.45 * d.fore;
      const ca = Math.cos(d.ang), sa = Math.sin(d.ang);
      const back = recoil * 4;
      const gx = px + ca * (4 - back), gy = py + sa * (4 - back) * 0.9;
      const gripX = gx + ca * 2, gripY = gy + sa * 2;
      const foreX = gx + ca * gl * 0.5 * fore, foreY = gy + sa * gl * 0.5 * fore;
      const shL = [-9, -33 + bob], shR = [9, -33 + bob];
      const rear = side >= 0 ? shL : shR, front = side >= 0 ? shR : shL;
      joint(g, rear[0], rear[1], gripX, gripY, 17, side >= 0 ? -0.5 : 0.5, 5, 4.4, ARMOR, ARMOR_DK);
      g.save();
      g.translate(gx, gy);
      g.rotate(d.ang);
      g.scale(fore, ca < 0 ? -1 : 1);
      Art.gun(g, w.gun.style, gl, w.gun.body, w.gun.accent, p.spin || 0);
      g.restore();
      joint(g, front[0], front[1], foreX, foreY, 18, side >= 0 ? 0.5 : -0.5, 5, 4.4, ARMOR, ARMOR_DK);
      ell(g, gripX, gripY, 2.4, 2.4, c("#1c2026"));
      ell(g, foreX, foreY, 2.4, 2.4, c("#1c2026"));
      // muzzle position, for the muzzle flash and projectile spawn
      p.muzzleSX = gx + ca * gl * fore;
      p.muzzleSY = gy + sa * gl * fore;
      if (p.muzzle > 0) {
        const mx = p.muzzleSX, my = p.muzzleSY;
        const fl = p.muzzle;
        glow(g, mx, my, 22 * fl + 8, w.color, 0.9);
        g.save();
        g.translate(mx, my);
        g.rotate(d.ang);
        g.globalCompositeOperation = "lighter";
        poly(g, [[0, -3 * fl], [14 * fl + 4, 0], [0, 3 * fl], [4, 0]], M.rgba("#ffffff", 0.9));
        poly(g, [[0, -6 * fl], [9 * fl, -2], [3, 0], [9 * fl, 2], [0, 6 * fl]], M.rgba(w.color, 0.8));
        g.restore();
      }
    };
    if (!facingDown) drawArms();
    // ---- torso ----
    const ty = bob;
    if (!facingDown) {
      // backpack
      plate(g, [[-8, -38 + ty], [8, -38 + ty], [7, -22 + ty], [-7, -22 + ty]], "#3a4436");
      limb(g, 4, -38 + ty, 6, -48 + ty, 1.2, "#222");
      eye(g, -4, -30 + ty, 1.3, "#5aff6a");
    }
    plate(g, [[-10, -36 + ty], [10, -36 + ty], [8.5, -24 + ty], [6, -18 + ty], [-6, -18 + ty], [-8.5, -24 + ty]], ARMOR);
    if (facingDown) {
      plate(g, [[-6.5 + side, -34 + ty], [6.5 + side, -34 + ty], [5 + side, -25 + ty], [-5 + side, -25 + ty]], M.shade(ARMOR, 0.15));
      limb(g, side, -34 + ty, side, -26 + ty, 0.8, ARMOR_DK);
      glow(g, -3 + side, -30 + ty, 6, ACCENT, 0.7);
      ell(g, -3 + side, -30 + ty, 1.3, 1, c(ACCENT));
    }
    g.fillStyle = c("#1e242c");
    g.fillRect(-7, -20.5 + ty, 14, 3);
    g.fillStyle = c(SUIT);
    g.fillRect(-6.5 + side * 2, -21 + ty, 3.5, 4);
    g.fillRect(3 + side * 2, -21 + ty, 3.5, 4);
    // shoulder pads
    for (const sx of [-10, 10]) {
      const gr = g.createRadialGradient(sx - 1, -36 + ty, 0.5, sx, -34 + ty, 6);
      gr.addColorStop(0, c(M.shade(ARMOR, 0.4)));
      gr.addColorStop(1, c(M.shade(ARMOR, -0.25)));
      ell(g, sx, -34 + ty, 5.2, 4.2, gr, "rgba(0,0,0,0.5)");
    }
    ell(g, (side >= 0 ? 10 : -10), -34.5 + ty, 2, 1.2, c(ACCENT));
    // ---- head ----
    const hx = side * 1.2, hy = -43.5 + ty;
    limb(g, 0, -37 + ty, hx * 0.5, hy + 4, 4, "#2a2f36");
    const hg = g.createRadialGradient(hx - 2, hy - 3, 1, hx, hy, 8);
    hg.addColorStop(0, c(M.shade(ARMOR, 0.45)));
    hg.addColorStop(0.7, c(ARMOR));
    hg.addColorStop(1, c(ARMOR_DK));
    ell(g, hx, hy, 7.2, 7.6, hg, "rgba(0,0,0,0.6)");
    limb(g, hx - 6 * Math.sign(side || 1) * -1, hy - 6, hx + 2 * side, hy - 9, 1.6, M.shade(ARMOR, 0.2));
    if (facingDown) {
      g.save();
      g.beginPath();
      const vx = hx + side * 2.6;
      g.ellipse(vx, hy + 0.5, 5.6, 2.8, side * 0.15, 0, TAU);
      const vg = g.createLinearGradient(vx - 5, hy - 2, vx + 5, hy + 3);
      vg.addColorStop(0, "#fff2c8");
      vg.addColorStop(0.4, VISOR);
      vg.addColorStop(1, "#b8561a");
      g.fillStyle = vg;
      g.fill();
      g.strokeStyle = "rgba(0,0,0,0.6)";
      g.stroke();
      g.restore();
      glow(g, hx + side * 2.6, hy + 0.5, 10, VISOR, 0.55);
      g.fillStyle = c(ARMOR_DK);
      g.fillRect(hx - 3 + side * 2, hy + 4, 6, 2.2);
    } else {
      line(g, [[hx - 5, hy - 1], [hx + 5, hy - 1]], "rgba(0,0,0,0.45)", 1);
      eye(g, hx, hy + 3, 0.9, "#ff3a2a");
    }
    if (facingDown) drawArms();
    g.restore();
    setFlash(0);
  };

  /* ======================================================================
   * PROJECTILES (drawn in iso pixel space at their projected position)
   * ==================================================================== */
  Art.projectile = function (g, b, sx, sy, t) {
    const d = M.screenDir(Math.atan2(b.vy, b.vx));
    const ca = d.x, sa = d.y;
    const s = b.size;
    switch (b.kind) {
      case "bullet":
      case "pellet":
      case "shard": {
        const L = b.kind === "pellet" ? 9 : 15;
        g.globalCompositeOperation = "lighter";
        line(g, [[sx - ca * L, sy - sa * L], [sx, sy]], M.rgba(b.color, 0.55), s * 1.1);
        line(g, [[sx - ca * L * 0.4, sy - sa * L * 0.4], [sx + ca * 2, sy + sa * 2]], "#fffbe8", s * 0.55);
        g.drawImage(M.glowSprite(b.color), sx - s * 3, sy - s * 3, s * 6, s * 6);
        g.globalCompositeOperation = "source-over";
        break;
      }
      case "sniper": {
        g.globalCompositeOperation = "lighter";
        line(g, [[sx - ca * 60, sy - sa * 60], [sx, sy]], M.rgba("#9adfff", 0.35), s * 1.6);
        line(g, [[sx - ca * 30, sy - sa * 30], [sx + ca * 4, sy + sa * 4]], "#ffffff", s * 0.7);
        g.drawImage(M.glowSprite("#9adfff"), sx - 14, sy - 14, 28, 28);
        g.globalCompositeOperation = "source-over";
        break;
      }
      case "laser":
      case "eLaser": {
        const L = b.kind === "laser" ? 26 : 18;
        g.globalCompositeOperation = "lighter";
        line(g, [[sx - ca * L, sy - sa * L], [sx + ca * 3, sy + sa * 3]], M.rgba(b.color, 0.55), s * 2.2);
        line(g, [[sx - ca * L * 0.8, sy - sa * L * 0.8], [sx + ca * 2, sy + sa * 2]], "#ffffff", s * 0.7);
        g.drawImage(M.glowSprite(b.color), sx - s * 4, sy - s * 4, s * 8, s * 8);
        g.globalCompositeOperation = "source-over";
        break;
      }
      case "plasma":
      case "eBig":
      case "orb":
      case "eToxic":
      case "eFrost": {
        const pulse = 1 + Math.sin(t * 20 + b.seed) * 0.12;
        g.globalCompositeOperation = "lighter";
        g.drawImage(M.glowSprite(b.color), sx - s * 3.2 * pulse, sy - s * 3.2 * pulse, s * 6.4 * pulse, s * 6.4 * pulse);
        ell(g, sx, sy, s * 0.95, s * 0.95, M.rgba(b.color, 0.9));
        ell(g, sx, sy, s * 0.5, s * 0.5, "#ffffff");
        if (b.kind === "plasma" || b.kind === "eBig") ell(g, sx, sy, s * 1.3 * pulse, s * 0.7 * pulse, null, M.rgba(b.color, 0.7), 1.2);
        g.globalCompositeOperation = "source-over";
        break;
      }
      case "rocket":
      case "missile":
      case "eRocket": {
        const L = b.kind === "missile" ? 7 : 10;
        g.save();
        g.translate(sx, sy);
        g.rotate(d.ang);
        g.globalCompositeOperation = "lighter";
        g.drawImage(M.glowSprite("#ff9a3a"), -L - 14, -9, 18, 18);
        poly(g, [[-L - 2, -2], [-L - 10 - Math.random() * 6, 0], [-L - 2, 2]], "#ffe08a");
        g.globalCompositeOperation = "source-over";
        g.fillStyle = b.kind === "eRocket" ? "#5a4a4a" : "#c8ccd0";
        g.fillRect(-L, -2.5, L * 2, 5);
        poly(g, [[L, -2.5], [L + 5, 0], [L, 2.5]], b.color);
        poly(g, [[-L, -2.5], [-L - 3, -5], [-L + 3, -2.5]], "#555");
        poly(g, [[-L, 2.5], [-L - 3, 5], [-L + 3, 2.5]], "#555");
        g.restore();
        break;
      }
      case "grenade":
      case "eShell": {
        const r = b.kind === "eShell" ? 6 : 5;
        ball(g, sx, sy, r, b.kind === "eShell" ? "#4a4a3a" : "#4a6a2a");
        if (Math.floor(t * 10 + b.seed) % 2) glow(g, sx, sy - 2, 8, b.kind === "eShell" ? "#ff3a2a" : b.color, 0.9);
        break;
      }
      case "disc": {
        g.save();
        g.translate(sx, sy);
        g.globalCompositeOperation = "lighter";
        g.drawImage(M.glowSprite(b.color), -s * 2.6, -s * 1.8, s * 5.2, s * 3.6);
        g.globalCompositeOperation = "source-over";
        ell(g, 0, 0, s, s * 0.5, "#d8d8d8", b.color, 1.5);
        const a = t * 30;
        for (let i = 0; i < 4; i++) {
          const aa = a + (i * TAU) / 4;
          line(g, [[0, 0], [Math.cos(aa) * s, Math.sin(aa) * s * 0.5]], "#555", 1);
        }
        g.restore();
        break;
      }
      case "flame": {
        const k = 1 - b.life / b.maxLife;
        const r = s * (0.6 + k * 1.6);
        g.globalCompositeOperation = "lighter";
        g.globalAlpha = Math.max(0, 1 - k * 0.9);
        g.drawImage(M.glowSprite(k < 0.4 ? "#ffd25a" : k < 0.7 ? "#ff7a1a" : "#a83a10"), sx - r * 1.6, sy - r * 1.6 - k * 10, r * 3.2, r * 3.2);
        g.globalAlpha = 1;
        g.globalCompositeOperation = "source-over";
        break;
      }
      case "cryo": {
        g.save();
        g.translate(sx, sy);
        g.rotate(d.ang);
        g.globalCompositeOperation = "lighter";
        g.drawImage(M.glowSprite(b.color), -16, -10, 32, 20);
        g.globalCompositeOperation = "source-over";
        poly(g, [[-10, 0], [0, -3.5], [8, 0], [0, 3.5]], "rgba(220,250,255,0.95)", b.color, 1);
        g.restore();
        break;
      }
      case "epellet": {
        g.globalCompositeOperation = "lighter";
        g.drawImage(M.glowSprite(b.color), sx - s * 3, sy - s * 3, s * 6, s * 6);
        line(g, [[sx - ca * 8, sy - sa * 8], [sx, sy]], M.rgba(b.color, 0.8), s);
        ell(g, sx, sy, s * 0.5, s * 0.5, "#ffffff");
        g.globalCompositeOperation = "source-over";
        break;
      }
      default: {
        g.globalCompositeOperation = "lighter";
        g.drawImage(M.glowSprite(b.color), sx - s * 3, sy - s * 3, s * 6, s * 6);
        ell(g, sx, sy, s * 0.7, s * 0.7, "#ffffff");
        g.globalCompositeOperation = "source-over";
      }
    }
  };

  /* ======================================================================
   * PICKUPS
   * ==================================================================== */
  const PICK_COLORS = { health: "#ff4a5a", pulse: "#3ab4ff", nova: "#b45aff", damage: "#ff7a2a", rate: "#ffd23a", speed: "#5aff7a", shield: "#5af0ff", score: "#ffcf3a" };
  Art.PICK_COLORS = PICK_COLORS;
  Art.pickup = function (g, kind, t, seed) {
    const col = PICK_COLORS[kind];
    const bob = Math.sin(t * 3 + seed) * 3;
    const y = -14 + bob;
    glow(g, 0, y, 26, col, 0.55);
    g.save();
    g.translate(0, y);
    switch (kind) {
      case "health":
        plate(g, [[-7, -7], [7, -7], [7, 7], [-7, 7]], "#e8e8e8");
        g.fillStyle = col;
        g.fillRect(-2, -5, 4, 10);
        g.fillRect(-5, -2, 10, 4);
        break;
      case "pulse":
      case "nova": {
        const spin = t * 2 + seed;
        const w = Math.abs(Math.cos(spin)) * 6 + 2;
        const big = kind === "nova" ? 1.3 : 1;
        poly(g, [[0, -10 * big], [w * big, 0], [0, 10 * big], [-w * big, 0]], vgrad(g, -10, 10, M.shade(col, 0.6), M.shade(col, -0.2)), "rgba(255,255,255,0.6)", 1);
        line(g, [[0, -10 * big], [0, 10 * big]], "rgba(255,255,255,0.6)", 1);
        if (kind === "nova") ell(g, 0, 0, 12, 5, null, M.rgba(col, 0.8), 1.2);
        break;
      }
      case "damage":
        ball(g, 0, 0, 7, col);
        poly(g, [[-3, 3], [0, -5], [3, 3]], "#fff");
        break;
      case "rate":
        ball(g, 0, 0, 7, col);
        line(g, [[0, 0], [0, -5]], "#222", 1.5);
        line(g, [[0, 0], [3.5, 1.5]], "#222", 1.5);
        break;
      case "speed":
        ball(g, 0, 0, 7, col);
        poly(g, [[-4, -3], [1, 0], [-4, 3]], "#fff");
        poly(g, [[0, -3], [5, 0], [0, 3]], "#fff");
        break;
      case "shield":
        poly(g, [[0, -8], [7, -5], [6, 3], [0, 8], [-6, 3], [-7, -5]], vgrad(g, -8, 8, "#dffcff", col), "rgba(0,0,0,0.4)");
        break;
      case "score":
        ell(g, 0, 0, Math.abs(Math.cos(t * 3 + seed)) * 7 + 1, 7, vgrad(g, -7, 7, "#fff3b0", "#c9900a"), "#8a6000");
        break;
    }
    g.restore();
  };

  /* ======================================================================
   * DRONES (player support)
   * ==================================================================== */
  Art.drone = function (g, kind, t, ang) {
    const col = { attack: "#ff9a2a", shield: "#5af0ff", missile: "#ff5a7a", laser: "#4ef0ff", heal: "#5aff7a", collect: "#ffd23a" }[kind];
    glow(g, 0, 0, 16, col, 0.4);
    ell(g, 0, 0, 9, 5, vgrad(g, -5, 5, "#c8d0d8", "#4a525c"), "rgba(0,0,0,0.5)");
    const d = M.screenDir(ang);
    ell(g, d.x * 3, d.y * 2, 3, 2, col);
    for (const s of [-1, 1]) {
      limb(g, s * 6, 0, s * 11, -2, 1.5, "#3a424c");
      ell(g, s * 11, -3, 5, 1.6 + Math.abs(Math.sin(t * 40)) * 1, "rgba(220,230,240,0.35)");
    }
    if (kind === "shield") ell(g, 0, 0, 12, 7, null, M.rgba(col, 0.6), 1.2);
    if (kind === "heal") { g.fillStyle = "#fff"; g.fillRect(-1, -4, 2, 5); g.fillRect(-2.5, -2.5, 5, 2); }
  };

  /* ======================================================================
   * ICONS (upgrade cards, HUD). Drawn in a box from -1 to 1, scaled by `size`.
   * ==================================================================== */
  Art.icon = function (g, key, size, color) {
    g.save();
    g.scale(size, size);
    g.lineCap = "round";
    g.lineJoin = "round";
    const S = (w) => { g.lineWidth = w / size * size * 0.1; };
    const stroke = (col = color, w = 0.12) => { g.strokeStyle = col; g.lineWidth = w; g.stroke(); };
    const fill = (col = color) => { g.fillStyle = col; g.fill(); };
    const path = (pts, close) => { g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]); if (close) g.closePath(); };
    const circ = (x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, TAU); };
    S(1);
    switch (key) {
      case "heart":
      case "heartPlus":
        g.beginPath();
        g.moveTo(0, 0.75);
        g.bezierCurveTo(-1, 0, -0.8, -0.85, 0, -0.35);
        g.bezierCurveTo(0.8, -0.85, 1, 0, 0, 0.75);
        fill();
        if (key === "heartPlus") { path([[0, -0.3], [0, 0.3]]); stroke("#fff", 0.16); path([[-0.3, 0], [0.3, 0]]); stroke("#fff", 0.16); }
        break;
      case "regen":
        g.beginPath(); g.arc(0, 0, 0.65, -2.6, 2.2); stroke(color, 0.16);
        path([[0.35, 0.72], [-0.05, 0.5], [0.3, 0.25]]); stroke(color, 0.16);
        path([[0, -0.3], [0, 0.3]]); stroke(color, 0.16); path([[-0.3, 0], [0.3, 0]]); stroke(color, 0.16);
        break;
      case "cross":
        path([[-0.25, -0.75], [0.25, -0.75], [0.25, -0.25], [0.75, -0.25], [0.75, 0.25], [0.25, 0.25], [0.25, 0.75], [-0.25, 0.75], [-0.25, 0.25], [-0.75, 0.25], [-0.75, -0.25], [-0.25, -0.25]], true);
        fill();
        break;
      case "armor":
      case "shieldDown":
      case "shield":
        path([[0, -0.85], [0.7, -0.55], [0.6, 0.25], [0, 0.85], [-0.6, 0.25], [-0.7, -0.55]], true);
        if (key === "shield") { stroke(color, 0.14); path([[0, -0.5], [0.35, -0.3], [0.3, 0.15], [0, 0.5], [-0.3, 0.15], [-0.35, -0.3]], true); fill(); }
        else { fill(); if (key === "shieldDown") { path([[0, -0.35], [0, 0.3]]); stroke("#111", 0.16); path([[-0.22, 0.1], [0, 0.35], [0.22, 0.1]]); stroke("#111", 0.16); } }
        break;
      case "boot":
        path([[-0.4, -0.8], [0.1, -0.8], [0.15, 0.2], [0.75, 0.35], [0.75, 0.75], [-0.45, 0.75]], true);
        fill();
        path([[-0.9, -0.2], [-0.55, -0.2]]); stroke(color, 0.1);
        path([[-0.95, 0.15], [-0.6, 0.15]]); stroke(color, 0.1);
        break;
      case "dodge":
        circ(0.25, -0.5, 0.22); fill();
        path([[0.2, -0.2], [-0.1, 0.25], [0.3, 0.7]]); stroke(color, 0.16);
        path([[-0.1, 0.25], [-0.55, 0.6]]); stroke(color, 0.16);
        path([[-0.9, -0.3], [-0.4, -0.3]]); stroke(color, 0.08);
        path([[-0.85, 0], [-0.45, 0]]); stroke(color, 0.08);
        break;
      case "crosshair":
        circ(0, 0, 0.55); stroke(color, 0.12);
        for (const [a, b] of [[[0, -0.9], [0, -0.3]], [[0, 0.3], [0, 0.9]], [[-0.9, 0], [-0.3, 0]], [[0.3, 0], [0.9, 0]]]) { path([a, b]); stroke(color, 0.12); }
        circ(0, 0, 0.1); fill();
        break;
      case "crit":
        path([[0, -0.9], [0.22, -0.22], [0.9, 0], [0.22, 0.22], [0, 0.9], [-0.22, 0.22], [-0.9, 0], [-0.22, -0.22]], true);
        fill();
        break;
      case "bullet":
        path([[-0.25, 0.8], [-0.25, -0.2], [0, -0.8], [0.25, -0.2], [0.25, 0.8]], true);
        fill();
        path([[-0.25, 0.45], [0.25, 0.45]]); stroke("#111", 0.08);
        break;
      case "bomb":
        circ(-0.1, 0.15, 0.6); fill();
        path([[0.25, -0.3], [0.5, -0.65]]); stroke(color, 0.12);
        circ(0.6, -0.75, 0.12); fill("#fff");
        break;
      case "bolt":
        path([[0.2, -0.9], [-0.45, 0.1], [0, 0.1], [-0.2, 0.9], [0.5, -0.15], [0.05, -0.15]], true);
        fill();
        break;
      case "pierce":
        path([[-0.9, 0], [0.9, 0]]); stroke(color, 0.12);
        path([[0.55, -0.3], [0.9, 0], [0.55, 0.3]]); stroke(color, 0.12);
        for (const x of [-0.4, 0.15]) { g.beginPath(); g.ellipse(x, 0, 0.12, 0.45, 0, 0, TAU); stroke(color, 0.08); }
        break;
      case "speed":
        for (const y of [-0.45, 0, 0.45]) { path([[-0.8, y], [0.3, y]]); stroke(color, 0.12); }
        path([[0.3, -0.7], [0.85, 0], [0.3, 0.7]]); stroke(color, 0.14);
        break;
      case "size":
        circ(0, 0, 0.3); fill();
        circ(0, 0, 0.7); stroke(color, 0.1);
        for (const [x, y] of [[-0.6, -0.6], [0.6, -0.6], [-0.6, 0.6], [0.6, 0.6]]) { path([[x * 0.6, y * 0.6], [x * 1.3, y * 1.3]]); stroke(color, 0.08); }
        break;
      case "skull":
        g.beginPath(); g.arc(0, -0.15, 0.6, Math.PI * 0.85, Math.PI * 0.15); g.lineTo(0.35, 0.7); g.lineTo(-0.35, 0.7); g.closePath(); fill();
        circ(-0.23, -0.1, 0.16); fill("#111");
        circ(0.23, -0.1, 0.16); fill("#111");
        path([[-0.1, 0.45], [-0.1, 0.65]]); stroke("#111", 0.06); path([[0.1, 0.45], [0.1, 0.65]]); stroke("#111", 0.06);
        break;
      case "crown":
        path([[-0.8, 0.5], [-0.8, -0.4], [-0.4, 0], [0, -0.7], [0.4, 0], [0.8, -0.4], [0.8, 0.5]], true);
        fill();
        break;
      case "gear":
        g.beginPath();
        for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU, r = i % 2 ? 0.85 : 0.62; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
        g.closePath(); fill();
        circ(0, 0, 0.25); fill("#111");
        break;
      case "fist":
        path([[-0.6, -0.3], [0.5, -0.3], [0.6, 0.6], [-0.5, 0.6]], true); fill();
        for (const x of [-0.35, -0.05, 0.25]) { path([[x, -0.3], [x, -0.65], [x + 0.25, -0.65], [x + 0.25, -0.3]]); stroke(color, 0.12); }
        break;
      case "snow":
        for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI; path([[Math.cos(a) * -0.85, Math.sin(a) * -0.85], [Math.cos(a) * 0.85, Math.sin(a) * 0.85]]); stroke(color, 0.12); }
        circ(0, 0, 0.18); fill();
        break;
      case "clock":
        circ(0, 0, 0.78); stroke(color, 0.13);
        path([[0, 0], [0, -0.5]]); stroke(color, 0.13); path([[0, 0], [0.38, 0.2]]); stroke(color, 0.13);
        break;
      case "reload":
        g.beginPath(); g.arc(0, 0, 0.62, 0.3, Math.PI * 1.75); stroke(color, 0.14);
        path([[0.62, -0.55], [0.55, -0.15], [0.15, -0.3]], true); fill();
        break;
      case "mag":
        path([[-0.35, -0.85], [0.35, -0.85], [0.45, 0.85], [-0.25, 0.85]], true); fill();
        for (const y of [-0.45, -0.05, 0.35]) { path([[-0.2, y], [0.25, y]]); stroke("#111", 0.08); }
        break;
      case "fan":
        for (const a of [-0.5, 0, 0.5]) { path([[0, 0.8], [Math.sin(a) * 0.9, 0.8 - Math.cos(a) * 1.4]]); stroke(color, 0.12); }
        circ(0, 0.8, 0.15); fill();
        break;
      case "homing":
        g.beginPath(); g.moveTo(-0.8, 0.7); g.quadraticCurveTo(-0.6, -0.6, 0.6, -0.4); stroke(color, 0.12);
        path([[0.3, -0.7], [0.75, -0.4], [0.35, -0.1]]); stroke(color, 0.12);
        circ(0.65, 0.5, 0.2); stroke(color, 0.08);
        break;
      case "rear":
        path([[0.8, 0], [-0.8, 0]]); stroke(color, 0.12);
        path([[-0.45, -0.35], [-0.8, 0], [-0.45, 0.35]]); stroke(color, 0.12);
        circ(0.7, 0, 0.16); fill();
        break;
      case "side":
        path([[0, -0.8], [0, 0.8]]); stroke(color, 0.12);
        path([[-0.3, -0.5], [0, -0.85], [0.3, -0.5]]); stroke(color, 0.12);
        path([[-0.3, 0.5], [0, 0.85], [0.3, 0.5]]); stroke(color, 0.12);
        circ(0, 0, 0.18); fill();
        break;
      case "ring":
        for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; circ(Math.cos(a) * 0.7, Math.sin(a) * 0.7, 0.13); fill(); }
        circ(0, 0, 0.2); fill();
        break;
      case "burst":
        for (const x of [-0.5, 0, 0.5]) { path([[x - 0.12, 0.6], [x - 0.12, -0.3], [x, -0.65], [x + 0.12, -0.3], [x + 0.12, 0.6]], true); fill(); }
        break;
      case "ricochet":
        path([[-0.8, -0.7], [0, 0.4], [0.8, -0.7]]); stroke(color, 0.12);
        path([[0.45, -0.7], [0.8, -0.7], [0.75, -0.35]]); stroke(color, 0.12);
        path([[-0.9, 0.7], [0.9, 0.7]]); stroke(color, 0.08);
        break;
      case "split":
        path([[0, 0.8], [0, 0]]); stroke(color, 0.12);
        path([[0, 0], [-0.6, -0.7]]); stroke(color, 0.12);
        path([[0, 0], [0.6, -0.7]]); stroke(color, 0.12);
        break;
      case "return":
        g.beginPath(); g.arc(0, 0, 0.6, Math.PI, Math.PI * 2.6); stroke(color, 0.13);
        path([[-0.85, -0.25], [-0.6, 0.05], [-0.3, -0.25]]); stroke(color, 0.13);
        break;
      case "flame":
        g.beginPath(); g.moveTo(0, -0.9); g.bezierCurveTo(0.7, -0.2, 0.7, 0.8, 0, 0.8); g.bezierCurveTo(-0.7, 0.8, -0.7, -0.1, -0.1, -0.3); g.closePath(); fill();
        g.beginPath(); g.moveTo(0, -0.1); g.bezierCurveTo(0.35, 0.2, 0.3, 0.7, 0, 0.7); g.bezierCurveTo(-0.3, 0.7, -0.3, 0.3, 0, -0.1); fill("#fff3c0");
        break;
      case "poison":
        g.beginPath(); g.moveTo(0, -0.85); g.bezierCurveTo(0.65, 0, 0.6, 0.75, 0, 0.75); g.bezierCurveTo(-0.6, 0.75, -0.65, 0, 0, -0.85); fill();
        circ(-0.18, 0.25, 0.12); fill("#fff");
        break;
      case "wave":
        for (const r of [0.3, 0.55, 0.8]) { g.beginPath(); g.arc(0, 0.4, r, Math.PI * 1.15, Math.PI * 1.85); stroke(color, 0.12); }
        circ(0, 0.4, 0.12); fill();
        break;
      case "pool":
        g.beginPath(); g.ellipse(0, 0.35, 0.85, 0.35, 0, 0, TAU); fill();
        for (const x of [-0.35, 0.1, 0.45]) { circ(x, -0.25 - Math.abs(x) * 0.3, 0.1); fill(); }
        break;
      case "stun":
        for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU - 1.57; circ(Math.cos(a) * 0.55, Math.sin(a) * 0.3 - 0.2, 0.16); fill(); }
        g.beginPath(); g.ellipse(0, -0.2, 0.75, 0.38, 0, 0, TAU); stroke(color, 0.08);
        circ(0, 0.45, 0.3); fill();
        break;
      case "chain":
        path([[-0.8, 0.6], [-0.2, -0.1], [0.1, 0.25], [0.8, -0.6]]); stroke(color, 0.12);
        for (const [x, y] of [[-0.8, 0.6], [0.1, 0.25], [0.8, -0.6]]) { circ(x, y, 0.15); fill(); }
        break;
      case "drone":
      case "droneShield":
      case "droneMissile":
      case "droneLaser":
      case "droneHeal":
        g.beginPath(); g.ellipse(0, 0.1, 0.5, 0.3, 0, 0, TAU); fill();
        path([[-0.45, 0], [-0.85, -0.3]]); stroke(color, 0.1); path([[0.45, 0], [0.85, -0.3]]); stroke(color, 0.1);
        g.beginPath(); g.ellipse(-0.85, -0.38, 0.3, 0.08, 0, 0, TAU); fill();
        g.beginPath(); g.ellipse(0.85, -0.38, 0.3, 0.08, 0, 0, TAU); fill();
        if (key === "droneShield") { g.beginPath(); g.arc(0, 0.1, 0.85, 0, TAU); stroke(color, 0.06); }
        if (key === "droneMissile") { path([[0, 0.45], [0, 0.95]]); stroke("#ff5a7a", 0.12); }
        if (key === "droneLaser") { path([[0, 0.4], [0, 1]]); stroke("#4ef0ff", 0.1); }
        if (key === "droneHeal") { path([[0, -0.05], [0, 0.3]]); stroke("#111", 0.1); path([[-0.17, 0.12], [0.17, 0.12]]); stroke("#111", 0.1); }
        break;
      case "magnet":
        g.beginPath(); g.arc(0, 0, 0.55, Math.PI, 0); stroke(color, 0.3);
        path([[-0.55, 0], [-0.55, 0.65]]); stroke(color, 0.3);
        path([[0.55, 0], [0.55, 0.65]]); stroke(color, 0.3);
        path([[-0.7, 0.62], [-0.4, 0.62]]); stroke("#fff", 0.18); path([[0.4, 0.62], [0.7, 0.62]]); stroke("#fff", 0.18);
        break;
      case "coin":
        g.beginPath(); g.ellipse(0, 0, 0.7, 0.75, 0, 0, TAU); fill();
        g.font = "bold 1px sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = "#111"; g.fillText("$", 0, 0.05);
        break;
      case "xp":
        path([[0, -0.85], [0.25, -0.25], [0.85, -0.25], [0.35, 0.15], [0.55, 0.8], [0, 0.4], [-0.55, 0.8], [-0.35, 0.15], [-0.85, -0.25], [-0.25, -0.25]], true);
        fill();
        break;
      case "pulse":
        circ(0, 0, 0.25); fill();
        circ(0, 0, 0.55); stroke(color, 0.12);
        circ(0, 0, 0.85); stroke(color, 0.06);
        break;
      case "nova":
        for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; path([[Math.cos(a) * 0.3, Math.sin(a) * 0.3], [Math.cos(a) * 0.9, Math.sin(a) * 0.9]]); stroke(color, 0.1); }
        circ(0, 0, 0.35); fill();
        break;
      case "energyBlue":
      case "energyPurple":
        path([[0, -0.9], [0.45, 0], [0, 0.9], [-0.45, 0]], true); fill();
        path([[0, -0.9], [0, 0.9]]); stroke("rgba(255,255,255,0.6)", 0.06);
        break;
      case "orbit":
        circ(0, 0, 0.25); fill();
        g.beginPath(); g.ellipse(0, 0, 0.8, 0.4, -0.4, 0, TAU); stroke(color, 0.08);
        circ(0.7, -0.35, 0.15); fill(); circ(-0.7, 0.35, 0.15); fill();
        break;
      case "barrier":
        g.beginPath(); g.arc(0, 0.5, 0.85, Math.PI, 0); stroke(color, 0.14);
        g.beginPath(); g.arc(0, 0.5, 0.55, Math.PI, 0); stroke(color, 0.08);
        circ(0, 0.35, 0.18); fill();
        break;
      case "atom":
        circ(0, 0, 0.18); fill();
        for (const a of [0, 1.05, 2.1]) { g.beginPath(); g.ellipse(0, 0, 0.85, 0.3, a, 0, TAU); stroke(color, 0.07); }
        break;
      case "dice":
        path([[-0.6, -0.6], [0.6, -0.6], [0.6, 0.6], [-0.6, 0.6]], true); stroke(color, 0.12);
        for (const [x, y] of [[-0.3, -0.3], [0.3, 0.3], [0, 0], [0.3, -0.3], [-0.3, 0.3]]) { circ(x, y, 0.1); fill(); }
        break;
      case "rocket":
        path([[0, -0.9], [0.25, -0.5], [0.25, 0.5], [-0.25, 0.5], [-0.25, -0.5]], true); fill();
        path([[-0.25, 0.2], [-0.5, 0.7], [-0.25, 0.5]], true); fill(); path([[0.25, 0.2], [0.5, 0.7], [0.25, 0.5]], true); fill();
        break;
      case "wrench":
        path([[-0.6, 0.6], [0.3, -0.3]]); stroke(color, 0.22);
        g.beginPath(); g.arc(0.45, -0.45, 0.35, 0.8, 5.5); stroke(color, 0.18);
        break;
      case "evo":
        path([[0, -0.9], [0.6, -0.2], [0.25, -0.2], [0.25, 0.4], [-0.25, 0.4], [-0.25, -0.2], [-0.6, -0.2]], true); fill();
        path([[-0.6, 0.75], [0.6, 0.75]]); stroke(color, 0.14);
        break;
      default:
        circ(0, 0, 0.6); fill();
    }
    g.restore();
  };

  // Gun portrait for cards and the HUD weapon panel.
  Art.gunIcon = function (g, weaponId, size) {
    const w = M.WEAPONS[weaponId];
    g.save();
    const L = w.gun.len;
    const k = size / (L + 14);
    g.scale(k, k);
    g.translate(-L / 2 + 2, 0);
    Art.gun(g, w.gun.style, L, w.gun.body, w.gun.accent, 0);
    g.restore();
  };
})(window.MVM);
