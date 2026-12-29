/*
 * Shared painting tools for the large bosses. Fur, scales, bone and armor are painted once
 * per part, then the finished parts are posed every frame. The bosses themselves are in
 * beastArt.js and machineArt.js.
 */
(function (MQ) {
  const { poly, oval, line, glow, shade, mix, alpha, rng, lerp, clamp, makeCanvas } = MQ.U;
  const { sin, cos, min, max, hypot, atan2, PI } = Math;
  const INK = MQ.INK;
  const TAU = MQ.TAU;
  const DENSITY = 2;

  /* ---------- Painted parts ---------- */

  const parts = new Map();

  /*
   * Paints a part once. The ink outline, the shading from above and the bright upper edge
   * are added here, so every part matches. Options: outline (width), rim (color), dark
   * (0-1, for the legs on the far side) and fade ([from, to] height that melts into the body).
   */
  function part(key, [x, y, w, h], paint, { outline = 2.4, rim = "#ffe2b8", dark = 0, fade = null, shadow = 0.5, plain = false } = {}) {
    const cached = parts.get(key);
    if (cached) return cached;
    const layer = () => makeCanvas(w * DENSITY, h * DENSITY);
    const tint = (c, color) => {
      c.globalCompositeOperation = "source-in";
      c.fillStyle = color;
      c.fillRect(0, 0, w * DENSITY, h * DENSITY);
      c.globalCompositeOperation = "source-over";
    };

    const body = layer();
    const c = body.getContext("2d");
    c.setTransform(DENSITY, 0, 0, DENSITY, -x * DENSITY, -y * DENSITY);
    c.lineJoin = c.lineCap = "round";
    paint(c);
    if (plain) {
      const made = { canvas: body, x, y, w, h };
      parts.set(key, made);
      return made;
    }

    const edge = layer();
    const e = edge.getContext("2d");
    e.drawImage(body, 0, 0);
    e.globalCompositeOperation = "destination-out";
    e.drawImage(body, 0, 2.6 * DENSITY);
    tint(e, rim);

    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalCompositeOperation = "source-atop";
    const light = c.createLinearGradient(0, 0, 0, h * DENSITY);
    light.addColorStop(0, "rgba(255,238,210,0.14)");
    light.addColorStop(0.4, "rgba(20,14,30,0)");
    light.addColorStop(1, `rgba(20,14,30,${shadow})`);
    c.fillStyle = light;
    c.fillRect(0, 0, body.width, body.height);
    c.globalAlpha = 0.42;
    c.drawImage(edge, 0, 0);
    c.globalAlpha = 1;
    if (dark) {
      c.fillStyle = `rgba(16,12,24,${dark})`;
      c.fillRect(0, 0, body.width, body.height);
    }

    const canvas = layer();
    const f = canvas.getContext("2d");
    if (outline) {
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * TAU;
        f.drawImage(body, cos(a) * outline * DENSITY, sin(a) * outline * DENSITY);
      }
      tint(f, INK);
    }
    f.drawImage(body, 0, 0);
    if (fade) {
      const melt = f.createLinearGradient(0, (fade[0] - y) * DENSITY, 0, (fade[1] - y) * DENSITY);
      melt.addColorStop(0, "#000");
      melt.addColorStop(1, "rgba(0,0,0,0)");
      f.globalCompositeOperation = "destination-out";
      f.fillStyle = melt;
      f.fillRect(0, 0, canvas.width, canvas.height);
    }
    const made = { canvas, x, y, w, h };
    parts.set(key, made);
    return made;
  }

  function stamp(ctx, p, x = 0, y = 0, angle = 0) {
    ctx.save();
    ctx.translate(x, y);
    if (angle) ctx.rotate(angle);
    ctx.drawImage(p.canvas, p.x, p.y, p.w, p.h);
    ctx.restore();
  }

  /* ---------- Shapes and surfaces ---------- */

  // A smooth closed outline through the given points, as a list of [x, y].
  function smoothShape(flat, steps = 7) {
    const n = flat.length / 2;
    const at = (i) => [flat[((i + n) % n) * 2], flat[((i + n) % n) * 2 + 1]];
    const out = [];
    for (let i = 0; i < n; i++) {
      const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
      for (let s = 0; s < steps; s++) {
        const t = s / steps;
        out.push([0, 1].map((k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t)));
      }
    }
    return out;
  }

  function trace(ctx, shape) {
    ctx.beginPath();
    for (const [x, y] of shape) ctx.lineTo(x, y);
    ctx.closePath();
  }

  function fillShape(ctx, flat, fill, stroke, width = 1.6) {
    const shape = smoothShape(flat);
    trace(ctx, shape);
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = width;
      ctx.stroke();
    }
    return shape;
  }

  function inside(shape, x, y) {
    let hit = false;
    for (let i = 0, j = shape.length - 1; i < shape.length; j = i++) {
      const [ax, ay] = shape[i];
      const [bx, by] = shape[j];
      if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) hit = !hit;
    }
    return hit;
  }

  const bounds = (shape) => {
    const xs = shape.map((p) => p[0]);
    const ys = shape.map((p) => p[1]);
    return [min(...xs), min(...ys), max(...xs), max(...ys)];
  };

  // Shaggy coat: rows of pointed locks, painted from the bottom up so they overlap.
  function fur(ctx, shape, colors, { seed = 1, length = 24, width = 11, lean = 0.3, gap = 9 } = {}) {
    const random = rng(seed);
    const [x0, y0, x1, y1] = bounds(shape);
    for (let y = y1; y > y0 - gap; y -= gap) {
      for (let x = x0 - width; x < x1 + width; x += width * 0.72) {
        const px = x + random.range(-3, 3);
        const py = y + random.range(-4, 4);
        if (!inside(shape, px, py)) continue;
        const k = clamp((py - y0) / (y1 - y0), 0, 1);
        const color = shade(k < 0.45 ? mix(colors.light, colors.base, k / 0.45) : mix(colors.base, colors.dark, (k - 0.45) / 0.55), random.range(-0.16, 0.12));
        const l = length * random.range(0.75, 1.2);
        const w = width * random.range(0.8, 1.25);
        const slant = -l * (lean + random.range(-0.12, 0.12));
        ctx.beginPath();
        ctx.moveTo(px + w / 2, py - 2);
        ctx.quadraticCurveTo(px, py - w * 0.75, px - w / 2, py - 2);
        ctx.quadraticCurveTo(px - w * 0.7 + slant * 0.3, py + l * 0.6, px + slant, py + l);
        ctx.quadraticCurveTo(px + w * 0.75 + slant * 0.2, py + l * 0.5, px + w / 2, py - 2);
        ctx.fillStyle = color;
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(px + w / 2, py);
        ctx.quadraticCurveTo(px + w * 0.75 + slant * 0.2, py + l * 0.5, px + slant, py + l);
        ctx.strokeStyle = alpha(shade(color, -0.55), 0.55);
        ctx.lineWidth = 1.3;
        ctx.stroke();
      }
    }
  }

  // Overlapping reptile scales, larger along the back.
  function hide(ctx, shape, colors, { seed = 1, size = 11 } = {}) {
    const random = rng(seed);
    const [x0, y0, x1, y1] = bounds(shape);
    ctx.save();
    trace(ctx, shape);
    ctx.fillStyle = colors.dark;
    ctx.fill();
    ctx.clip();
    let row = 0;
    for (let y = y1 + size; y > y0 - size; y -= size * 0.72, row++) {
      const k = clamp((y - y0) / (y1 - y0), 0, 1);
      const tone = k < 0.4 ? mix(colors.light, colors.base, k / 0.4) : mix(colors.base, colors.dark, (k - 0.4) * 0.9);
      for (let x = x0 - size + (row % 2) * size * 0.55; x < x1 + size; x += size * 1.1) {
        const r = size * random.range(0.56, 0.68);
        oval(ctx, x, y, r, r * 0.86, shade(tone, random.range(-0.12, 0.1)), alpha(colors.dark, 0.75), 1.1);
        ctx.beginPath();
        ctx.arc(x, y, r * 0.6, PI * 1.1, PI * 1.7);
        ctx.strokeStyle = "rgba(255,244,220,0.16)";
        ctx.lineWidth = 1.3;
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  // A horn, tusk or claw between two edges that meet at the tip, with growth rings.
  function horn(ctx, outer, inner, color, rings = 0) {
    const [bx, by, c1x, c1y, tx, ty] = outer;
    const [ix, iy, c2x, c2y] = inner;
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.quadraticCurveTo(c1x, c1y, tx, ty);
    ctx.quadraticCurveTo(c2x, c2y, ix, iy);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
    ctx.strokeStyle = color; // Keeps the thin tip solid.
    ctx.lineWidth = 2.4;
    ctx.stroke();
    ctx.save();
    ctx.clip();
    // The inner edge falls into shadow.
    ctx.beginPath();
    ctx.moveTo(ix, iy);
    ctx.quadraticCurveTo(c2x, c2y, tx, ty);
    ctx.strokeStyle = alpha(shade(color, -0.45), 0.55);
    ctx.lineWidth = hypot(bx - ix, by - iy) * 0.55;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(lerp(bx, ix, 0.2), lerp(by, iy, 0.2));
    ctx.quadraticCurveTo(lerp(c1x, c2x, 0.2), lerp(c1y, c2y, 0.2), tx, ty);
    ctx.strokeStyle = "rgba(255,252,236,0.5)";
    ctx.lineWidth = hypot(bx - ix, by - iy) * 0.1;
    ctx.stroke();
    const on = (a, b, c, t) => (1 - t) * (1 - t) * a + 2 * (1 - t) * t * b + t * t * c;
    for (let i = 0; i < rings; i++) {
      const t = 0.05 + (i / rings) * 0.55;
      const ax = on(bx, c1x, tx, t);
      const ay = on(by, c1y, ty, t);
      const ex = on(ix, c2x, tx, t);
      const ey = on(iy, c2y, ty, t);
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.quadraticCurveTo((ax + ex) / 2 + (bx - ix) * 0.02 + (tx - bx) * 0.05, (ay + ey) / 2 + (ty - by) * 0.05, ex, ey);
      ctx.strokeStyle = alpha(shade(color, -0.6), 0.5 - t * 0.5);
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    ctx.restore();
  }

  // An armor plate with ridges, centered on its lower edge.
  function plate(ctx, x, y, angle, w, h, color, spike = 0) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    if (spike) {
      horn(ctx, [-w * 0.26, -h * 0.7, -w * 0.3, -h - spike * 0.6, -w * 0.42, -h - spike], [w * 0.2, -h * 0.75, w * 0.02, -h - spike * 0.3], "#d8ceb4", 3);
      poly(ctx, [-w * 0.26, -h * 0.7, -w * 0.33, -h - spike * 0.5, -w * 0.42, -h - spike, -w * 0.1, -h - spike * 0.35, w * 0.2, -h * 0.75], null, INK, 1.8);
    }
    const outline = [-w * 0.5, h * 0.2, -w * 0.52, -h * 0.4, -w * 0.4, -h, -w * 0.08, -h * 0.86, w * 0.34, -h * 0.5, w * 0.54, h * 0.14, w * 0.2, h * 0.32, -w * 0.2, h * 0.34];
    poly(ctx, outline, color, INK, 2.4);
    ctx.save();
    MQ.U.path(ctx, outline);
    ctx.clip();
    // Two facets meet in a worn ridge; the rear one is in shade.
    poly(ctx, [-w * 0.4, -h, -w * 0.12, h * 0.4, -w, h * 0.4, -w, -h], alpha(shade(color, -0.55), 0.55));
    poly(ctx, [-w * 0.4, -h, w * 0.34, -h * 0.5, w * 0.16, -h * 0.3, -w * 0.28, -h * 0.66], alpha(shade(color, 0.4), 0.5));
    line(ctx, -w * 0.38, -h * 0.94, -w * 0.12, h * 0.4, alpha(shade(color, 0.5), 0.55), 2);
    for (let i = 0; i < 3; i++) {
      const k = i * 0.2;
      line(ctx, -w * 0.02 + w * k, -h * (0.42 - k * 0.8), w * (0.06 + k), h * 0.3, alpha(shade(color, -0.5), 0.6), 2);
    }
    ctx.fillStyle = alpha(shade(color, -0.65), 0.45);
    ctx.fillRect(-w, h * 0.04, w * 2, h);
    ctx.restore();
    ctx.restore();
  }

  // A jagged crack with a lit lower lip.
  function crack(ctx, points, width = 2.4, color = INK) {
    const run = (dy, stroke, w) => {
      ctx.beginPath();
      for (let i = 0; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1] + dy);
      ctx.strokeStyle = stroke;
      ctx.lineWidth = w;
      ctx.stroke();
    };
    run(1.8, "rgba(255,236,206,0.4)", width * 0.8);
    run(0, color, width);
  }

  function scar(ctx, x, y, length, angle, color = "#a8604e") {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    for (let i = -1; i <= 1; i++) {
      const l = length * (i ? 0.7 : 1);
      ctx.beginPath();
      ctx.moveTo(-l / 2, i * 11);
      ctx.quadraticCurveTo(0, i * 11 - 5, l / 2, i * 11 + 2);
      ctx.quadraticCurveTo(0, i * 11 + 4, -l / 2, i * 11);
      ctx.fillStyle = color;
      ctx.fill();
      ctx.strokeStyle = "rgba(24,12,14,0.75)";
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }
    ctx.restore();
  }

  /* ---------- Shared anatomy ---------- */

  function groundShadow(ctx, x, w) {
    oval(ctx, x, 2, w, 8, "rgba(10,8,18,0.32)");
  }

  // Hip, knee and ankle. Limb parts are painted upright, with the joint at 0,0.
  function leg(ctx, kit, hx, hy, fx, fy, bend, toe = 0) {
    const { x, y, ex, ey } = MQ.Anim.ik(hx, hy, fx, fy, kit.upper, kit.lower, bend);
    stamp(ctx, kit.shin, x, y, atan2(ey - y, ex - x) - PI / 2);
    stamp(ctx, kit.foot, ex, ey, toe);
    stamp(ctx, kit.thigh, hx, hy, atan2(y - hy, x - hx) - PI / 2);
  }

  function eye(ctx, x, y, rx, ry, color, { closed = 0, slit = 0.28, lid = "#4a382c", brow = 0.25, shine = 16 } = {}) {
    if (closed > 0.85) {
      ctx.beginPath();
      ctx.ellipse(x, y - ry * 0.2, rx * 1.1, ry * 0.8, 0, 0.15, PI - 0.15);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      ctx.stroke();
      return;
    }
    oval(ctx, x, y, rx + 2.5, ry + 2.5, "#17100e");
    glow(ctx, x, y, shine, color, 0.75 * (1 - closed * 0.6));
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, TAU);
    ctx.clip();
    oval(ctx, x, y, rx, ry, color);
    oval(ctx, x, y + ry * 0.4, rx * 0.8, ry * 0.6, "rgba(255,255,255,0.35)");
    oval(ctx, x + rx * 0.15, y, max(1, rx * slit), ry * 0.95, "#120c0c");
    oval(ctx, x - rx * 0.3, y - ry * 0.4, rx * 0.2, ry * 0.22, "#ffffff");
    // The heavy upper lid drops when the beast is dazed or yields.
    const drop = lerp(-1.25, 1, max(closed, brow * 0.6)) * ry;
    poly(ctx, [x - rx * 1.4, y - ry * 2, x + rx * 1.4, y - ry * 2, x + rx * 1.4, y + drop + ry * brow, x - rx * 1.4, y + drop - ry * brow], lid, INK, 1.6);
    ctx.restore();
  }

  function stars(ctx, x, y, time) {
    for (let i = 0; i < 4; i++) {
      const a = time * 4 + (i * PI) / 2;
      glow(ctx, x + cos(a) * 34, y + sin(a) * 9, 13, "#ffe27a", 0.9);
      oval(ctx, x + cos(a) * 34, y + sin(a) * 9, 3, 3, "#fff6c9");
    }
  }

  /*
   * One ring of a neck or tail, 100 units across: scales from the back (left) to the flank,
   * then a belly plate. The free ends of the scales point down, over the ring before.
   */
  const ring = (name, odd, { base, light, dark, belly }) => part(`${name} ring ${odd}`, [-52, -34, 104, 60], (c) => {
    c.beginPath();
    c.rect(-50, -34, 100, 60);
    c.clip();
    c.fillStyle = base;
    c.fillRect(-50, -34, 72, 38);
    const random = rng(odd ? 5 : 11);
    for (let i = 0; i < 8; i++) {
      const x = -50 + i * 11.4 + (odd ? 5.7 : 0);
      if (x > 27) continue;
      const k = (x + 50) / 76;
      const tone = shade(k < 0.3 ? mix(light, base, k / 0.3) : mix(base, dark, (k - 0.3) * 0.95), random.range(-0.1, 0.1));
      c.beginPath();
      c.moveTo(x - 6.6, -12);
      c.quadraticCurveTo(x - 7.6, 6, x, 11);
      c.quadraticCurveTo(x + 7.6, 6, x + 6.6, -12);
      c.fillStyle = tone;
      c.fill();
      c.strokeStyle = alpha(shade(dark, -0.2), 0.75);
      c.lineWidth = 1.5;
      c.stroke();
      line(c, x - 3, -5, x - 3, 3, "rgba(255,246,222,0.2)", 1.8);
    }
    c.beginPath();
    c.moveTo(23, -34);
    c.lineTo(23, 5);
    c.quadraticCurveTo(37, 12, 50, 7);
    c.lineTo(50, -34);
    c.closePath();
    const plateLight = c.createLinearGradient(23, 0, 50, 0);
    plateLight.addColorStop(0, shade(belly, -0.12));
    plateLight.addColorStop(0.35, shade(belly, 0.12));
    plateLight.addColorStop(1, mix(belly, dark, 0.65));
    c.fillStyle = plateLight;
    c.fill();
    c.strokeStyle = alpha(shade(dark, -0.35), 0.85);
    c.lineWidth = 2;
    c.stroke();
  }, { plain: true });

  /*
   * A neck or tail through a list of { x, y, r }, laid ring over ring. The belly side is +1
   * when it lies to the right of the direction of travel, or -1 when it lies to the left.
   */
  function tube(ctx, points, look, { side = 1, spike = null } = {}) {
    const n = points.length;
    for (let i = 0; i < n; i++) {
      const a = points[max(0, i - 1)];
      const b = points[min(n - 1, i + 1)];
      const d = hypot(b.x - a.x, b.y - a.y) || 1;
      points[i].tx = (b.x - a.x) / d;
      points[i].ty = (b.y - a.y) / d;
    }
    // A point beside the spine: -1 is the back, 1 the belly.
    const px = (p, k, along = 0) => p.x - p.ty * side * p.r * k + p.tx * along;
    const py = (p, k, along = 0) => p.y + p.tx * side * p.r * k + p.ty * along;

    if (spike) {
      for (let i = spike.from || 1; i < n - 1; i += spike.every || 2) {
        const p = points[i];
        const size = spike.size(i / (n - 1), i);
        if (!size) continue;
        const w = size * 0.36;
        const ox = p.ty * side;
        const oy = -p.tx * side;
        const tipX = px(p, -1, -size * 0.75) + ox * size * 0.85;
        const tipY = py(p, -1, -size * 0.75) + oy * size * 0.85;
        ctx.beginPath();
        ctx.moveTo(px(p, -0.8, w), py(p, -0.8, w));
        ctx.quadraticCurveTo(px(p, -1, w * 0.4) + ox * size * 0.5, py(p, -1, w * 0.4) + oy * size * 0.5, tipX, tipY);
        ctx.quadraticCurveTo(px(p, -1.05, -w), py(p, -1.05, -w), px(p, -0.8, -w * 1.5), py(p, -0.8, -w * 1.5));
        ctx.closePath();
        ctx.fillStyle = spike.color;
        ctx.fill();
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.2;
        ctx.stroke();
        line(ctx, px(p, -0.9, -w * 0.9), py(p, -0.9, -w * 0.9), lerp(px(p, -1), tipX, 0.7), lerp(py(p, -1), tipY, 0.7), alpha("#6d5638", 0.45), 3);
        line(ctx, px(p, -1, w * 0.3), py(p, -1, w * 0.3), lerp(px(p, -1), tipX, 0.75), lerp(py(p, -1), tipY, 0.75), alpha("#fffaf0", 0.6), 2);
      }
    }

    ctx.beginPath();
    for (let i = 0; i < n; i++) ctx.lineTo(px(points[i], -1), py(points[i], -1));
    for (let i = n - 1; i >= 0; i--) ctx.lineTo(px(points[i], 1), py(points[i], 1));
    ctx.closePath();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 5.5;
    ctx.lineJoin = "round";
    ctx.stroke();
    ctx.fillStyle = look.base;
    ctx.fill();
    ctx.save();
    ctx.clip();
    const rings = [ring(look.name, 0, look), ring(look.name, 1, look)];
    for (let i = 0; i < n; i++) {
      const p = points[i];
      const k = p.r / 50;
      const step = hypot(p.x - points[max(0, i - 1)].x, p.y - points[max(0, i - 1)].y) || 10;
      // Rings stretch to cover the wide outside of a bend.
      const tall = max(k, (step * 1.9) / 26);
      const { canvas, x, y, w, h } = rings[i % 2];
      ctx.save();
      ctx.transform(-p.ty * side * k, p.tx * side * k, -p.tx * tall, -p.ty * tall, p.x, p.y);
      ctx.drawImage(canvas, x, y, w, h);
      ctx.restore();
    }
    ctx.restore();
  }

  // Lifts a head just enough that its lowest point stays on the ground.
  function aboveGround(y, angle, reach) {
    let low = 0;
    for (let i = 0; i < reach.length; i += 2) low = max(low, reach[i] * sin(angle) + reach[i + 1] * cos(angle));
    return min(y, 3 - low);
  }

  /* ---------- Machines ---------- */

  // A bevelled armor plate: lit upper edges, shaded lower edges, and bolts where asked.
  function armor(ctx, points, color, { bolts = [], edge = 3 } = {}) {
    const ys = points.filter((_, i) => i % 2);
    const top = min(...ys);
    const fill = ctx.createLinearGradient(0, top, 0, max(...ys));
    fill.addColorStop(0, shade(color, 0.16));
    fill.addColorStop(0.5, color);
    fill.addColorStop(1, shade(color, -0.3));
    poly(ctx, points, fill);
    ctx.save();
    MQ.U.path(ctx, points);
    ctx.clip();
    for (let i = 0; i < points.length; i += 2) {
      const [x0, y0, x1, y1] = [points[i], points[i + 1], points[(i + 2) % points.length], points[(i + 3) % points.length]];
      // Points run clockwise, so an edge going right faces up.
      const up = (x1 - x0) / (hypot(x1 - x0, y1 - y0) || 1);
      line(ctx, x0, y0, x1, y1, up > 0.15 ? `rgba(255,255,255,${0.42 * up})` : `rgba(8,10,16,${0.22 - up * 0.3})`, edge * 2);
    }
    ctx.restore();
    poly(ctx, points, null, INK, 1.8);
    for (let i = 0; i < bolts.length; i += 2) {
      oval(ctx, bolts[i], bolts[i + 1], 2.5, 2.5, shade(color, -0.5));
      oval(ctx, bolts[i] - 0.5, bolts[i + 1] - 0.7, 1.4, 1.4, shade(color, 0.4));
    }
  }

  function hazard(ctx, points, step = 13) {
    ctx.save();
    MQ.U.path(ctx, points);
    ctx.clip();
    const xs = points.filter((_, i) => !(i % 2));
    const ys = points.filter((_, i) => i % 2);
    const [x0, x1, y0, y1] = [min(...xs), max(...xs), min(...ys), max(...ys)];
    ctx.fillStyle = "#d39a35";
    ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
    const h = y1 - y0;
    for (let x = x0 - h; x < x1 + h; x += step) poly(ctx, [x, y1, x + h, y0, x + h + step / 2, y0, x + step / 2, y1], "#1f2228");
    ctx.restore();
    poly(ctx, points, null, INK, 1.6);
  }

  // A burnt patch with a hole punched through the plate.
  function scorch(ctx, x, y, r, seed = 1) {
    const random = rng(seed);
    const burn = ctx.createRadialGradient(x, y, r * 0.2, x, y, r * 1.6);
    burn.addColorStop(0, "rgba(14,10,12,0.9)");
    burn.addColorStop(1, "rgba(14,10,12,0)");
    ctx.save();
    ctx.globalCompositeOperation = "source-atop";
    ctx.fillStyle = burn;
    ctx.fillRect(x - r * 2, y - r * 2, r * 4, r * 4);
    ctx.restore();
    const hole = [];
    const rim = [];
    for (let i = 0; i < 14; i++) {
      // Torn metal: every other point is bent outwards.
      const d = r * (i % 2 ? random.range(0.5, 0.64) : random.range(0.74, 0.98));
      const a = (i / 14) * TAU;
      hole.push(x + cos(a) * d, y + sin(a) * d * 0.86);
      rim.push(x + cos(a) * d * 1.16 + 0.6, y + sin(a) * d * 1.02 + 1);
    }
    poly(ctx, rim, "#7c8590", "#1b1c22", 1);
    poly(ctx, hole, "#0b0a0e");
    const ember = ctx.createRadialGradient(x, y + r * 0.2, 0, x, y + r * 0.2, r * 0.55);
    ember.addColorStop(0, "rgba(255,120,48,0.75)");
    ember.addColorStop(1, "rgba(255,80,30,0)");
    ctx.fillStyle = ember;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
    line(ctx, x - r * 0.4, y - r * 0.15, x + r * 0.35, y + r * 0.2, "#22252c", 1.8);
  }

  /* ---------- Ready before the fight ---------- */

  // Each boss lists the poses that use all its parts, so nothing is painted mid-fight.
  const poses = {};

  function prepare(boss) {
    if (!poses[boss]) return;
    const ctx = makeCanvas(1, 1).getContext("2d");
    const [art, list] = poses[boss];
    for (const view of list) MQ.BossArt[art](ctx, view);
  }

  MQ.BossKit = {
    part, stamp, smoothShape, trace, fillShape, inside, fur, hide, horn, plate, crack, scar,
    groundShadow, leg, eye, stars, tube, aboveGround, armor, hazard, scorch, poses,
  };
  MQ.BossArt = { prepare };
})(window.MQ);
