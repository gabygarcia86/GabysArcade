/*
 * The space station over Mandalore in stage 2: pillars at each opening, and the long floors and
 * ceilings that carry turrets. Built of parts painted as heights and colors, then lit from above
 * the same way as the rocks. Everything is painted once, before the stage starts.
 */
(function (MQ) {
  const { glow, rng, clamp, lerp, makeCanvas } = MQ.U;
  const { surface, findSlopes, lit, outlined, noise } = MQ.SpaceRocks.relief;
  const { sin, max, min, floor, ceil, PI } = Math;
  const TAU = MQ.TAU;

  const STYLE = { sky: [0.24, 0.27, 0.31], under: [88, 214, 194], power: 0.4, gloss: 0.35 };
  const STEEL = "#7d8d96";
  const DARK = "#55636c";
  const PLATE = "#93a2a8";
  const VOID = "#141a20";
  const CLAN = "#4e8a80"; // Faded paint.
  const OCHRE = "#b88c46";
  const TEAL = "#6ff0dc";
  const WARM = "#ffd48a";
  const RED = "#ff5348";

  const SHARP = 1.5; // Pixels per unit.
  const PAD = 12; // Room for the outline and the flanges.
  const HIGH = 28; // Height of full white, in units.
  const STRIP = 640; // Floors and ceilings repeat after this.
  const DEEP = 116;

  /* ---------- Parts ---------- */

  // Draws the same shapes twice: as heights and as colors. y runs from the free end inwards.
  class Plan {
    constructor(width, height, left, fromTop) {
      const w = ceil(width * SHARP);
      const h = ceil(height * SHARP);
      const layer = () => {
        const c = makeCanvas(w, h).getContext("2d", { willReadFrequently: true });
        // A ceiling is painted upside down, so it's still lit from above.
        if (fromTop) c.setTransform(SHARP, 0, 0, -SHARP, left * SHARP, h - PAD * SHARP);
        else c.setTransform(SHARP, 0, 0, SHARP, left * SHARP, PAD * SHARP);
        return c;
      };
      Object.assign(this, { w, h, layer, z: layer(), c: layer(), lights: [] });
    }

    // Runs a drawing on both layers, with the fill already set.
    both(z, color, draw) {
      this.z.fillStyle = `rgb(${(z / HIGH) * 255},0,0)`;
      this.c.fillStyle = color;
      draw(this.z);
      draw(this.c);
    }

    slab(x, y, w, h, z, color) {
      this.both(z, color, (c) => c.fillRect(x, y, w, h));
    }

    disc(x, y, r, z, color) {
      this.both(z, color, (c) => {
        c.beginPath();
        c.arc(x, y, r, 0, TAU);
        c.fill();
      });
    }

    shape(points, z, color) {
      this.both(z, color, (c) => {
        c.beginPath();
        for (let i = 0; i < points.length; i += 2) c.lineTo(points[i], points[i + 1]);
        c.fill();
      });
    }

    // Round across its width.
    pipe(x, y, w, h, z, color, flat = false) {
      const across = flat ? h : w;
      const n = 8;
      for (let i = 0; i < n; i++) {
        const k = (i + 0.5) / n;
        const size = across / n + 0.3;
        const high = z + (across / 2) * sin(k * PI);
        if (flat) this.slab(x, y + (i * h) / n, w, size, high, color);
        else this.slab(x + (i * w) / n, y, size, h, high, color);
      }
    }

    paint(color, x, y, w, h) {
      this.c.fillStyle = color;
      this.c.fillRect(x, y, w, h);
    }

    bolts(x0, y0, x1, y1, count, z) {
      for (let i = 0; i < count; i++) {
        const k = count > 1 ? i / (count - 1) : 0.5;
        this.disc(lerp(x0, x1, k), lerp(y0, y1, k), 1.5, z + 1.4, PLATE);
      }
    }

    light(x, y, w, h, color, z = 8) {
      this.slab(x, y, w, h, z, "#1d2a2e");
      this.lights.push([x, y, w, h, color]);
    }

    hazard(x, y, w, h) {
      this.paint("#23292e", x, y, w, h);
      for (let i = 0; i < w; i += 12) {
        const c = this.c;
        c.save();
        c.beginPath();
        c.rect(x, y, w, h);
        c.clip();
        c.fillStyle = OCHRE;
        c.beginPath();
        for (const [px, py] of [[i, h], [i + 6, h], [i + 6 + h, 0], [i + h, 0]]) c.lineTo(x + px - h / 2, y + py);
        c.fill();
        c.restore();
      }
    }
  }

  /* ---------- Modules between the ribs ---------- */

  const MODULES = {
    // Lit rooms, some of them dark.
    windows(p, x, y, w, h, random) {
      p.slab(x, y, w, h, 11, STEEL);
      const cols = max(2, floor((w - 10) / 15));
      const rows = max(1, floor((h - 12) / 15));
      const [gx, gy] = [(w - 8) / cols, (h - 8) / rows];
      p.slab(x + 4, y + 4, w - 8, h - 8, 13, DARK);
      for (let r = 0; r < rows; r++) {
        const on = random();
        for (let i = 0; i < cols; i++) {
          const [wx, wy] = [x + 4 + gx * i + gx / 2 - 4.5, y + 4 + gy * r + gy / 2 - 3];
          p.slab(wx - 1.5, wy - 1.5, 12, 9, 15, STEEL);
          if (random() < 0.25 + on * 0.6) p.light(wx, wy, 9, 6, random() < 0.7 ? WARM : TEAL, 9);
          else p.slab(wx, wy, 9, 6, 8, VOID);
        }
      }
    },

    vents(p, x, y, w, h) {
      p.slab(x, y, w, h, 13, STEEL);
      p.slab(x + 6, y + 6, w - 12, h - 12, 4, VOID);
      for (let at = y + 8; at < y + h - 10; at += 7) p.slab(x + 6, at, w - 12, 4, 11, DARK);
      p.bolts(x + 3, y + 3, x + w - 3, y + 3, 4, 13);
      p.bolts(x + 3, y + h - 3, x + w - 3, y + h - 3, 4, 13);
    },

    pipes(p, x, y, w, h, random) {
      p.slab(x, y, w, h, 3, VOID);
      const colors = [STEEL, "#6d7a80", OCHRE, STEEL, CLAN, "#6d7a80"];
      const count = max(3, floor(w / 17));
      const size = w / count;
      const from = floor(random() * colors.length);
      for (let i = 0; i < count; i++) p.pipe(x + i * size + 1.5, y, size - 3, h, 5, colors[(from + i) % colors.length]);
      for (const at of [0.2, 0.75]) {
        p.slab(x, y + h * at, w, 6, 16, DARK);
        p.bolts(x + 5, y + h * at + 3, x + w - 5, y + h * at + 3, count, 16);
      }
    },

    // Plain armor, with a hatch and faded clan paint.
    armor(p, x, y, w, h, random) {
      p.slab(x, y, w, h, 14, PLATE);
      const cut = x + w * random.range(0.35, 0.65);
      p.slab(cut, y, 1.6, h, 10, DARK);
      p.slab(x, y + h * 0.62, cut - x, 1.6, 10, DARK);
      p.paint(CLAN, x, y + h * 0.68, cut - x, h * 0.2);
      p.bolts(x + 4, y + 4, x + 4, y + h - 4, 4, 14);
      p.bolts(x + w - 4, y + 4, x + w - 4, y + h - 4, 4, 14);
      const r = min(h, w - (cut - x)) * 0.3;
      const [hx, hy] = [(cut + x + w) / 2, y + h * 0.5];
      p.disc(hx, hy, r, 17, STEEL);
      p.disc(hx, hy, r * 0.74, 13, DARK);
      p.slab(hx - r * 0.6, hy - 1.4, r * 1.2, 2.8, 16, PLATE);
      p.slab(hx - 1.4, hy - r * 0.6, 2.8, r * 1.2, 16, PLATE);
    },

    // The plating is gone: girders, with power still running behind them.
    broken(p, x, y, w, h, random) {
      p.slab(x, y, w, h, 12, STEEL);
      const hole = [];
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * TAU;
        const k = i % 2 ? random.range(0.95, 1.05) : random.range(0.68, 0.86);
        hole.push(x + w / 2 + Math.cos(a) * w * 0.47 * k, y + h / 2 + sin(a) * h * 0.47 * k);
      }
      p.shape(hole, 1, VOID);
      const bar = (x0, y0, x1, y1) => {
        for (const [c, color] of [[p.z, `rgb(${(8 / HIGH) * 255},0,0)`], [p.c, DARK]]) {
          c.save();
          c.beginPath();
          for (let i = 0; i < hole.length; i += 2) c.lineTo(hole[i], hole[i + 1]);
          c.clip();
          MQ.U.line(c, x0, y0, x1, y1, color, 4.5, "butt");
          c.restore();
        }
      };
      bar(x, y, x + w, y + h);
      bar(x + w, y, x, y + h);
      bar(x + w / 2, y, x + w / 2, y + h);
      p.light(x + w * 0.24, y + h * 0.45, w * 0.12, 2.6, TEAL, 2);
      p.light(x + w * 0.62, y + h * 0.56, w * 0.13, 2.6, TEAL, 2);
      p.light(x + w * 0.56, y + h * 0.27, 2.6, h * 0.1, TEAL, 2);
    },
  };
  const KINDS = Object.keys(MODULES);

  /* ---------- Structures ---------- */

  // The lit collar at an opening. Its edge is exactly where a ship hits it.
  function pillar(p, w, h, random) {
    p.slab(0, 12, w, h + PAD, 8, DARK);
    let at = 38;
    let last = KINDS[floor(random() * KINDS.length)];
    while (at < h) {
      const tall = random.pick([46, 58, 70]);
      last = random.pick(KINDS.filter((kind) => kind !== last));
      MODULES[last](p, 19, at, w - 38, tall, random);
      at += tall;
      // A flange holds the sections together.
      p.slab(-3, at + 2, w + 6, 9, 19, STEEL);
      p.slab(-3, at + 5.7, w + 6, 1.6, 15, DARK);
      p.bolts(6, at + 4, w - 6, at + 4, 7, 19);
      at += 13;
    }
    for (const x of [0, w - 15]) {
      p.pipe(x, 30, 15, h + PAD, 9, STEEL);
      for (let y = 62; y < h; y += 72) p.slab(x, y, 15, 14, 18, PLATE);
    }
    p.shape([-4, 3, 2, 0, w - 2, 0, w + 4, 3, w + 4, 24, w - 3, 32, 3, 32, -4, 24], 21, PLATE);
    p.slab(-4, 24, w + 8, 1.8, 17, DARK);
    p.hazard(8, 11, w - 16, 9);
    p.light(4, 2.5, w - 8, 4, TEAL, 17);
  }

  // A deck that repeats. Turrets stand on its edge.
  function deck(p, h, random) {
    p.slab(-PAD, 10, STRIP + PAD * 2, h + PAD, 8, DARK);
    const widths = [100, 72, 128, 84, 72, 100, 84];
    let last = "";
    let x = 0;
    widths.forEach((w, i) => {
      last = random.pick(KINDS.filter((kind) => kind !== last && !(i === widths.length - 1 && kind === "windows")));
      if (i === 0) last = "windows";
      MODULES[last](p, x + 7, 27, w - 14, 48, random);
      x += w;
    });
    p.pipe(-PAD, 80, STRIP + PAD * 2, 12, 8, STEEL, true);
    p.pipe(-PAD, 94, STRIP + PAD * 2, 8, 7, "#6d7a80", true);
    x = 0;
    for (const w of [...widths, 0]) {
      // Ribs. The one at the seam is drawn at both ends.
      p.shape([x - 9, 20, x + 9, 20, x + 6, 34, x + 6, h + PAD, x - 6, h + PAD, x - 6, 34], 18, STEEL);
      p.slab(x - 1.2, 36, 2.4, h, 14, DARK);
      p.bolts(x, 30, x, 30, 1, 18);
      x += w;
    }
    p.slab(-PAD, 0, STRIP + PAD * 2, 20, 20, PLATE);
    p.slab(-PAD, 15, STRIP + PAD * 2, 1.6, 16, DARK);
    for (let i = 0; i < STRIP; i += 80) {
      p.slab(i - 0.8, 8, 1.6, 12, 16, DARK);
      if (i % 160) p.hazard(i + 6, 9, 32, 5);
      p.light(i + 5, 2.5, 70, 3.5, TEAL, 17);
    }
  }

  // Closes off both ends of a deck.
  function bulkhead(p, h) {
    p.slab(0, 0, 26, h + PAD, 22, PLATE);
    p.slab(5, 26, 16, h + PAD, 18, STEEL);
    p.slab(0, 20, 26, 1.8, 18, DARK);
    p.hazard(3, 9, 20, 7);
    p.light(3, 2.5, 20, 3.5, TEAL, 19);
    for (let y = 40; y < h; y += 22) p.disc(13, y, 4, 21, DARK);
  }

  /* ---------- Painting ---------- */

  // The average height around every pixel, to find edges and corners.
  function softened(z, w, h, r) {
    const half = new Float32Array(z.length);
    const out = new Float32Array(z.length);
    const pass = (from, to, count, length, step, next) => {
      for (let row = 0; row < count; row++) {
        const start = row * next;
        const at = (i) => from[start + clamp(i, 0, length - 1) * step];
        let sum = 0;
        for (let i = -r; i <= r; i++) sum += at(i);
        for (let i = 0; i < length; i++) {
          to[start + i * step] = sum / (r * 2 + 1);
          sum += at(i + r + 1) - at(i - r);
        }
      }
    };
    pass(z, half, h, w, 1, w);
    pass(half, out, w, h, w, 1);
    return out;
  }

  // Turns a plan into a lit picture, with grime in the corners and bare metal on the edges.
  function finish(p, { seed, tiles = false, tall }) {
    const { w, h } = p;
    const s = surface(w, h);
    const heights = p.z.getImageData(0, 0, w, h).data;
    const colors = p.c.getImageData(0, 0, w, h).data;
    const raw = new Float32Array(w * h);
    for (let i = 0; i < raw.length; i++) raw[i] = (heights[i * 4] / 255) * HIGH;
    s.z = softened(raw, w, h, 1);
    const around = softened(raw, w, h, 6);
    const wrap = (across) => (tiles ? Math.round(STRIP / across) : 0);
    for (let y = 0; y < h; y++) {
      const inwards = (tall ? h - y : y) / SHARP - PAD;
      const depth = clamp(1.04 - max(0, inwards - 40) / 620, 0.62, 1.04);
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        s.cover[i] = colors[i * 4 + 3] / 255;
        if (!s.cover[i]) continue;
        const ux = x / SHARP - (tiles ? PAD : 0);
        const uy = y / SHARP;
        const over = s.z[i] - around[i];
        const patch = noise(ux / 40, uy / 40, seed, wrap(40));
        const streak = noise(ux / 5, uy / 52, seed + 3, wrap(5));
        const grain = noise(ux / 1.6, uy / 1.6, seed + 5, wrap(1.6));
        const hollow = clamp(-over / 7, 0, 1);
        const worn = clamp((over - 1.2) / 3, 0, 1) * clamp(0.45 + patch * 0.9 + grain * 0.4, 0, 1) * 0.5;
        const tone = depth * (1 - hollow * 0.5) * (1 + patch * 0.13 + grain * 0.045 - clamp(streak * 0.9 - 0.1, 0, 1) * 0.3);
        for (let k = 0; k < 3; k++) s.color[i * 3 + k] = lerp(colors[i * 4 + k] * tone, 176 + k * 6, worn);
      }
    }
    findSlopes(s, 0.8);
    const canvas = makeCanvas(w, h);
    const c = canvas.getContext("2d");
    c.drawImage(outlined(s, 2.5), 0, 0);
    c.drawImage(lit(s, STYLE), 0, 0);
    // Lamps and windows, and the light they throw around them.
    const lamps = p.layer();
    for (const [x, y, lw, lh, color] of p.lights) {
      lamps.shadowColor = lamps.fillStyle = color;
      lamps.shadowBlur = 11;
      lamps.fillRect(x, y, lw, lh);
    }
    c.drawImage(lamps.canvas, 0, 0);
    return { canvas, lamps: lamps.canvas, w: w / SHARP, h: h / SHARP };
  }

  const made = new Map();
  const model = (key, build) => {
    if (!made.has(key)) made.set(key, build());
    return made.get(key);
  };

  const pillarModel = (w, h, fromTop) => model(`pillar${w}x${h}${fromTop}`, () => {
    const seed = 11 + floor(h) + (fromTop ? 400 : 0);
    const p = new Plan(w + PAD * 2, h + PAD, PAD, fromTop);
    pillar(p, w, h, rng(seed));
    return finish(p, { seed, tall: fromTop });
  });

  const deckModel = (fromTop) => model(`deck${fromTop}`, () => {
    // Painted a little wider than it repeats, so the light matches at the seam.
    const p = new Plan(STRIP + PAD * 2, DEEP + PAD, PAD, fromTop);
    deck(p, DEEP, rng(fromTop ? 23 : 8));
    return finish(p, { seed: 7, tiles: true, tall: fromTop });
  });

  const endModel = (fromTop) => model(`end${fromTop}`, () => {
    const p = new Plan(26 + PAD * 2, DEEP + PAD, PAD, fromTop);
    bulkhead(p, DEEP);
    return finish(p, { seed: 3, tall: fromTop });
  });

  /* ---------- Drawing ---------- */

  function wall(ctx, { x, y, w, h, fromTop }, time) {
    const { top, bottom } = MQ.SPACE.FIELD;
    const long = w > STRIP / 2;
    const edge = fromTop ? y + h : y;
    const pulse = 0.18 + sin(time * 2.4) * 0.14;
    // Puts a part of a model at x, with its free end on the edge.
    const put = (m, from, wide, at) => {
      const deep = min(m.h, h + PAD);
      const sy = fromTop ? m.h - deep : 0;
      const dy = fromTop ? edge + PAD - deep : edge - PAD;
      const copy = (image) => ctx.drawImage(image, from * SHARP, sy * SHARP, wide * SHARP, deep * SHARP, at, dy, wide, deep);
      copy(m.canvas);
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = pulse;
      copy(m.lamps);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";
    };
    ctx.save();
    if (long) {
      const m = deckModel(fromTop);
      for (let i = max(0, floor(-x / STRIP)); x + i * STRIP < min(MQ.VW, x + w); i++) put(m, PAD, min(STRIP + 1, w - i * STRIP), x + i * STRIP); // Overlaps a little, so no gap shows.
      const end = endModel(fromTop);
      for (const at of [x - PAD, x + w - 26 - PAD]) if (at > -60 && at < MQ.VW) put(end, 0, end.w, at);
    } else {
      const m = pillarModel(w, h, fromTop);
      put(m, 0, m.w, x - PAD);
    }
    ctx.restore();
    // Warning lamps on the corners of the opening.
    const blink = max(0, sin(time * 4 + x * 0.004)) ** 3;
    const lampY = clamp(edge + (fromTop ? -28 : 28), top, bottom);
    for (const at of long ? [x + 13, x + w - 13] : [x + 3, x + w - 3]) if (at > -30 && at < MQ.VW + 30) glow(ctx, at, lampY, 9 + blink * 13, RED, 0.45 + blink * 0.55);
  }

  function prepare(events) {
    const { top, bottom } = MQ.SPACE.FIELD;
    for (const e of events) {
      if (e.style !== "station") continue;
      if (e.type === "surface") {
        deckModel(e.side === "top");
        endModel(e.side === "top");
      }
      if (e.type === "opening") {
        pillarModel(e.width, e.y - e.size / 2 - top + 4, true);
        pillarModel(e.width, bottom - e.y - e.size / 2 + 4, false);
      }
    }
  }

  MQ.Station = { wall, prepare };
})(window.MQ);
