/*
 * What people built in the space stages: the station over Mandalore and the hulls of Gideon's
 * fleet, with pillars at each opening and long floors and ceilings that carry turrets, and the
 * loose crane arms and broken clan ships. Built of parts painted as heights and colors, then
 * lit from above the same way as the rocks. Everything is painted once, before the stage starts.
 */
(function (MQ) {
  const { glow, rng, clamp, lerp, makeCanvas } = MQ.U;
  const { surface, findSlopes, lit, outlined, noise } = MQ.SpaceRocks.relief;
  const { sin, max, min, floor, ceil, PI } = Math;
  const TAU = MQ.TAU;

  const STYLES = {
    station: { sky: [0.24, 0.27, 0.31], under: [88, 214, 194], power: 0.4, gloss: 0.35 },
    hull: { sky: [0.23, 0.22, 0.32], under: [178, 132, 255], power: 0.45, gloss: 0.4 },
  };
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
    constructor(width, height, left, fromTop = false, top = PAD) {
      const w = ceil(width * SHARP);
      const h = ceil(height * SHARP);
      const layer = () => {
        const c = makeCanvas(w, h).getContext("2d", { willReadFrequently: true });
        // A ceiling is painted upside down, so it's still lit from above.
        if (fromTop) c.setTransform(SHARP, 0, 0, -SHARP, left * SHARP, h - top * SHARP);
        else c.setTransform(SHARP, 0, 0, SHARP, left * SHARP, top * SHARP);
        return c;
      };
      Object.assign(this, { w, h, layer, z: layer(), c: layer(), lights: [], lamps: [] });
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

    bar(x0, y0, x1, y1, width, z, color) {
      MQ.U.line(this.z, x0, y0, x1, y1, `rgb(${(z / HIGH) * 255},0,0)`, width, "butt");
      MQ.U.line(this.c, x0, y0, x1, y1, color, width, "butt");
    }

    // A shape that's low along its top and bottom, and high in between.
    bulge(points, color, low, high, y0, y1) {
      this.shape(points, low, color);
      const g = this.z.createLinearGradient(0, y0, 0, y1);
      for (let i = 0; i <= 8; i++) g.addColorStop(i / 8, `rgb(${((low + (high - low) * sin((i / 8) * PI)) / HIGH) * 255},0,0)`);
      this.z.fillStyle = g;
      this.z.fill();
    }

    // Lifts part of a surface, keeping its curve.
    raise(points, amount, color) {
      for (const [c, fill] of [[this.z, `rgba(255,0,0,${amount})`], [this.c, color]]) {
        c.fillStyle = fill;
        c.beginPath();
        for (let i = 0; i < points.length; i += 2) c.lineTo(points[i], points[i + 1]);
        c.fill();
      }
    }

    // These follow the surface that's already there.
    groove(x0, y0, x1, y1, width) {
      MQ.U.line(this.z, x0, y0, x1, y1, "rgba(0,0,0,0.22)", width, "butt");
      MQ.U.line(this.c, x0, y0, x1, y1, "rgba(22,28,30,0.75)", width, "butt");
    }

    tint(points, color) {
      const { c } = this;
      c.save();
      c.globalCompositeOperation = "source-atop";
      c.fillStyle = color;
      c.beginPath();
      for (let i = 0; i < points.length; i += 2) c.lineTo(points[i], points[i + 1]);
      c.fill();
      c.restore();
    }

    burn(x, y, radius) {
      const { c } = this;
      const g = c.createRadialGradient(x, y, 0, x, y, radius);
      g.addColorStop(0, "rgba(16,14,14,0.85)");
      g.addColorStop(1, "rgba(16,14,14,0)");
      c.save();
      c.globalCompositeOperation = "source-atop";
      c.fillStyle = g;
      c.fillRect(x - radius, y - radius, radius * 2, radius * 2);
      c.restore();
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

    // A round light.
    lamp(x, y, r, color) {
      this.lamps.push([x, y, r, color]);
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

  /* ---------- The hulls of Gideon's fleet ---------- */

  const ARMOR = "#828aa3";
  const ARMOR_LOW = "#626a84";
  const ARMOR_DARK = "#4a506b";
  const DEPTHS = "#10111d";
  const VIOLET = "#c9a2ff";
  const PORT = "#dfe8ff";
  const CRIMSON = "#a3414c";

  // Machinery packed into the gaps between the armor: boxes and pipes piled over each other.
  function machinery(p, x, y, w, h, random) {
    p.slab(x, y, w, h, 2, DEPTHS);
    const colors = [ARMOR_DARK, ARMOR_LOW, "#5a6080", "#3a3f56", "#757da0"];
    const fits = (wide, tall) => [x + 2 + random() * max(0, w - wide - 4), y + 2 + random() * max(0, h - tall - 4)];
    const count = floor((w * h) / 150);
    const upright = h > w;
    for (let i = 0; i < count; i++) {
      const k = i / count; // The last ones are the smallest and stand highest.
      const kind = random();
      if (kind < 0.13) {
        // A run of pipe, along the longer side.
        const long = random.range(0.3, 0.6) * min(max(w, h), 150);
        const thin = random.range(3.5, 6);
        const [px, py] = upright ? fits(thin, long) : fits(long, thin);
        p.pipe(px, py, upright ? thin : long, upright ? long : thin, 5 + k * 6, random.pick(colors), !upright);
        continue;
      }
      const wide = min(w - 4, lerp(random.range(16, 42), random.range(4, 11), k));
      const tall = min(h - 4, lerp(random.range(10, 34), random.range(3, 9), k));
      const [px, py] = fits(wide, tall);
      const high = 4 + k * 11 + random() * 3;
      p.slab(px, py, wide, tall, high, random.pick(colors));
      if (wide > 14 && tall > 9) for (let g = 3; g < tall - 3; g += 4) p.slab(px + 3, py + g, wide * 0.4, 1.8, high - 4, DEPTHS);
      else if (kind > 0.8) p.light(px + 1.5, py + tall / 2 - 1.1, random.range(2.4, 4), 2.2, random() < 0.75 ? PORT : VIOLET, high);
    }
  }

  // Rows of tiny lit ports.
  function ports(p, x, y, w, rows, random) {
    for (let r = 0; r < rows; r++) {
      for (let px = x; px < x + w - 3; px += 7) if (random() < 0.62) p.light(px, y + r * 6, 3.2, 2.2, random() < 0.85 ? PORT : VIOLET, 14);
    }
  }

  // One slab of armor with its corners cut off.
  function armorPlate(p, x, y, w, h, random, z = 17) {
    const cut = min(9, w * 0.2, h * 0.3);
    const color = random() < 0.16 ? CRIMSON : random.pick([ARMOR, ARMOR_LOW, "#737b95"]);
    p.shape([x + cut, y, x + w, y, x + w, y + h - cut, x + w - cut, y + h, x, y + h, x, y + cut], z, color);
    const detail = random();
    if (w < 34 || h < 26) return;
    if (detail < 0.3) {
      const count = floor((h - 14) / 6);
      for (let i = 0; i < count; i++) p.slab(x + w * 0.55, y + 8 + i * 6, w * 0.3, 3, z - 7, DEPTHS);
    } else if (detail < 0.5) {
      const r = min(w, h) * 0.24;
      p.disc(x + w * 0.65, y + h / 2, r, z + 3, ARMOR_LOW);
      p.disc(x + w * 0.65, y + h / 2, r * 0.6, z - 3, ARMOR_DARK);
    } else if (detail < 0.75) {
      ports(p, x + 10, y + h / 2 - 5, w * 0.5, 2, random);
    } else {
      p.slab(x + w * 0.4, y, 1.5, h, z - 4, ARMOR_DARK);
      p.slab(x + w * 0.4, y + h * 0.5, w * 0.6, 1.5, z - 4, ARMOR_DARK);
    }
    p.bolts(x + 5, y + cut + 4, x + 5, y + h - 5, 3, z);
    p.bolts(x + w - 5, y + 5, x + w - 5, y + h - cut - 4, 3, z);
  }

  function hullPillar(p, w, h, random) {
    p.slab(0, 12, w, h + PAD, 8, ARMOR_DARK);
    const side = 66;
    machinery(p, side + 4, 34, w - side * 2 - 8, h, random);
    for (const x of [1, w - side - 1]) {
      for (let y = 36; y < h;) {
        const tall = random.range(38, 84);
        armorPlate(p, x, y, side, tall, random);
        y += tall + 2.5;
      }
    }
    for (let y = 118; y < h; y += 128) {
      // Braces across the middle.
      p.shape([side - 8, y, w - side + 8, y, w - side, y + 15, side, y + 15], 21, ARMOR);
      p.slab(side, y + 9, w - side * 2, 1.6, 17, ARMOR_DARK);
      p.bolts(side + 6, y + 4.5, w - side - 6, y + 4.5, 7, 21);
    }
    p.shape([-5, 4, 4, 0, w - 4, 0, w + 5, 4, w + 5, 22, w - 6, 34, 6, 34, -5, 22], 22, ARMOR);
    p.slab(-5, 20, w + 10, 1.8, 18, ARMOR_DARK);
    for (let x = 14; x < w - 20; x += 32) {
      p.light(x, 2.5, 26, 3.6, VIOLET, 18);
      p.slab(x + 4, 10, 18, 6, 15, x % 64 < 32 ? ARMOR_DARK : CRIMSON);
    }
  }

  function hullDeck(p, h, random) {
    p.slab(-PAD, 10, STRIP + PAD * 2, h + PAD, 8, ARMOR_DARK);
    machinery(p, 6, 66, STRIP - 12, 21, random);
    const widths = [96, 58, 122, 74, 104, 62, 124];
    let x = 0;
    for (const w of widths) {
      armorPlate(p, x + 1.2, 26, w - 2.4, 39, random);
      x += w;
    }
    x = -40;
    for (const w of [88, 120, 96, 136, 80, 120, 88]) {
      p.shape([x + 1, 88, x + w - 9, 88, x + w - 1, 95, x + w - 1, h + PAD, x + 1, h + PAD], 18, x % 3 ? ARMOR_LOW : "#737b95");
      if (x > 0 && x + w < STRIP) ports(p, x + 14, 95, w - 40, 1, random);
      x += w;
    }
    // A strut covers the place where the strip repeats.
    for (const at of [0, STRIP]) p.slab(at - 8, 64, 16, 25, 17, ARMOR_LOW);
    p.slab(-PAD, 0, STRIP + PAD * 2, 21, 21, ARMOR);
    p.slab(-PAD, 13, STRIP + PAD * 2, 1.6, 16, ARMOR_DARK);
    for (let i = 0; i < STRIP; i += 128) {
      p.slab(i - 1, 7, 2, 14, 15, ARMOR_DARK);
      p.light(i + 8, 2.5, 72, 3.4, VIOLET, 18);
      p.light(i + 92, 2.5, 24, 3.4, VIOLET, 18);
      p.shape([i + 40, 13.5, i + 76, 13.5, i + 70, 21, i + 34, 21], 17, i % 256 ? CRIMSON : ARMOR_LOW);
    }
  }

  function hullEnd(p, h) {
    p.shape([0, 6, 7, 0, 26, 0, 26, h + PAD, 0, h + PAD], 23, ARMOR);
    p.shape([5, 30, 21, 26, 21, h + PAD, 5, h + PAD], 18, ARMOR_LOW);
    p.slab(0, 20, 26, 1.8, 18, ARMOR_DARK);
    p.light(8, 2.5, 15, 3.4, VIOLET, 20);
    for (let y = 40; y < h; y += 16) p.slab(9, y, 8, 5, 11, DEPTHS);
  }

  /* ---------- Loose parts: spinning arms and clan ships ---------- */

  // A crane arm torn loose from the station. Its hit area is a bar as long as it looks.
  function crane(p, long) {
    for (const side of [-1, 1]) {
      const at = (x, w) => (side > 0 ? x : -x - w);
      p.slab(at(0, long), -9, long, 18, 4, "#2b343b");
      for (let x = 30; x < long - 30; x += 24) {
        for (const [y0, y1] of [[-8, 8], [8, -8]]) p.bar(side * x, y0, side * (x + 24), y1, 4, 9, DARK);
      }
      p.pipe(at(10, long - 20), -3.5, long - 20, 7, 7, OCHRE, true);
      p.pipe(at(10, long * 0.42), -5, long * 0.42, 10, 8, STEEL, true);
      for (const y of [-13, 6]) p.pipe(at(0, long - 4), y, long - 4, 7, 9, PLATE, true);
      for (let x = 44; x < long - 34; x += 34) {
        p.slab(at(x, 7), -14, 7, 28, 16, STEEL);
        p.bolts(side * (x + 3.5), -9.5, side * (x + 3.5), 9.5, 2, 16);
      }
      // The head: a clamp with two worn jaws.
      const head = [long - 32, -11, long - 24, -16, long - 2, -16, long + 13, -11, long + 13, -4, long + 1, -4, long + 1, 4, long + 13, 4, long + 13, 11, long - 2, 16, long - 24, 16, long - 32, 11];
      p.shape(head.map((v, i) => (i % 2 ? v : v * side)), 18, PLATE);
      p.hazard(at(long - 22, 14), -13, 14, 26);
      p.disc(side * (long - 2), 0, 4.5, 21, DARK);
    }
    p.disc(0, 0, 28, 13, STEEL);
    p.disc(0, 0, 24, 19, PLATE);
    p.disc(0, 0, 17, 10, DARK);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU + 0.2;
      p.disc(Math.cos(a) * 20.5, sin(a) * 20.5, 1.8, 21, DARK);
      p.bar(Math.cos(a) * 9, sin(a) * 9, Math.cos(a) * 17, sin(a) * 17, 3, 15, STEEL);
    }
    p.disc(0, 0, 10.5, 17, STEEL);
    p.disc(0, 0, 7.5, 12, "#123a38");
  }

  // A clan gunship, broken in two. The girders still hold the halves together.
  function clanShip(p, w, h, random) {
    const [kx, ky] = [w / 300, h / 100];
    const at = (points) => points.map((v, i) => v * (i % 2 ? ky : kx));
    const [HULL, LOW, DEEP_HULL] = ["#8c9c90", "#6d7c73", "#46524d"];
    // What's inside.
    p.shape(at([-46, -34, 44, -34, 48, 34, -40, 36]), 1, VOID);
    for (const [x0, y0, x1, y1] of [[-60, -24, 56, -30], [-60, 22, 60, 28], [-50, -2, 50, 4], [-26, -30, 8, 30], [10, -30, -18, 32], [26, -32, 30, 32]]) p.bar(x0 * kx, y0 * ky, x1 * kx, y1 * ky, 5, 6, DARK);
    p.lamp(-2 * kx, 2 * ky, 3, TEAL);

    const front = at([-150, 2, -138, -14, -108, -32, -70, -44, -34, -48, -20, -43, -27, -31, -11, -22, -22, -9, -5, 3, -19, 15, -7, 29, -26, 45, -60, 48, -112, 42, -140, 24]);
    const rear = at([16, -40, 40, -47, 112, -47, 128, -36, 142, -32, 142, 32, 126, 38, 62, 48, 26, 45, 33, 29, 13, 18, 27, 4, 9, -8, 25, -21]);
    for (const part of [front, rear]) p.bulge(part, HULL, 7, 21, -50 * ky, 50 * ky);

    // Engines, long cold.
    for (const y of [-29, 4]) {
      p.pipe(118 * kx, y * ky, 32 * kx, 25 * ky, 8, LOW, true);
      p.slab(146 * kx, (y + 2) * ky, 5 * kx, 21 * ky, 7, VOID);
      p.slab(128 * kx, (y - 1) * ky, 4 * kx, 27 * ky, 21, DEEP_HULL);
    }
    // Plates laid over the hull, and the seams between them.
    p.raise(at([-104, -26, -40, -40, -34, -18, -98, -8]), 0.14, HULL);
    p.raise(at([-128, 14, -60, 10, -44, 34, -108, 36]), 0.12, LOW);
    p.raise(at([46, -40, 108, -40, 114, -10, 40, -8]), 0.14, LOW);
    p.raise(at([44, 8, 112, 8, 110, 30, 66, 40, 48, 36]), 0.12, HULL);
    // Faded clan colors.
    p.tint(at([-88, -44, -66, -47, -44, 48, -68, 48]), "rgba(62,128,116,0.62)");
    p.tint(at([60, -47, 74, -47, 74, 48, 60, 48]), "rgba(62,128,116,0.55)");
    p.tint(at([80, -47, 84, -47, 84, 48, 80, 48]), "rgba(190,140,66,0.6)");
    p.raise(at([-108, 0, -98, -13, -84, -13, -76, 0, -84, 13, -98, 13]), 0.12, OCHRE);
    p.raise(at([-101, 0, -95, -8, -88, -8, -83, 0, -88, 8, -95, 8]), 0.05, DEEP_HULL);
    for (const line of [[-120, -26, -112, 42], [-62, -46, -34, 46], [-140, 4, -20, 2], [38, 0, 142, 0], [98, -47, 100, 44], [40, -46, 48, 46]]) p.groove(...at(line), 1.4);
    p.groove(...at([-130, 26, -30, 30]), 1.2);
    // The cockpit, with its glass broken in.
    p.shape(at([-141, -9, -116, -29, -92, -36, -90, -18, -120, -5]), 20, DEEP_HULL);
    p.shape(at([-134, -9, -114, -25, -106, -27, -110, -10, -122, -6]), 11, "#16242b");
    p.shape(at([-102, -28, -95, -31, -94, -20, -106, -14]), 11, "#16242b");
    p.tint(at([-130, -11, -115, -23, -112, -24, -124, -9]), "rgba(170,230,226,0.4)");
    // Holes shot through the plating.
    for (const [x, y, r] of [[92, -24, 12], [-52, 24, 10], [116, 20, 7], [-26, -34, 5]]) {
      const points = [];
      for (let i = 0; i < 11; i++) {
        const a = (i / 11) * TAU;
        const reach = r * (i % 2 ? 1 : random.range(0.55, 0.8));
        points.push(x * kx + Math.cos(a) * reach * 1.25, y * ky + sin(a) * reach);
      }
      p.burn(x * kx, y * ky, r * 2.4);
      p.shape(points, 3, VOID);
      if (r > 8) p.bar((x - r * 0.8) * kx, (y + 2) * ky, (x + r * 0.8) * kx, (y - 3) * ky, 2.5, 8, DARK);
    }
    for (const [x, y] of [[-16, -10], [18, 12], [-10, 34], [22, -34]]) p.burn(x * kx, y * ky, 26);
    for (const x of [52, 57, 62]) p.slab(x * kx, 14 * ky, 3, 14 * ky, 8, VOID);
    for (const [x, y] of [[-72, 26], [-64, 27], [-80, 25]]) p.light(x * kx, y * ky, 5, 3.4, random() < 0.6 ? WARM : TEAL, 12);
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

  /*
   * Turns a plan into a surface, with grime in the corners and bare metal on the edges. Loose
   * parts turn as they drift, so nothing has run down them and no end is darker.
   */
  function sculpt(p, { seed, tiles = false, tall = false, loose = false }) {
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
      const depth = loose ? 1 : clamp(1.04 - max(0, inwards - 40) / 620, 0.62, 1.04);
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        s.cover[i] = colors[i * 4 + 3] / 255;
        if (!s.cover[i]) continue;
        const ux = x / SHARP - (tiles ? PAD : 0);
        const uy = y / SHARP;
        const over = s.z[i] - around[i];
        const patch = noise(ux / 40, uy / 40, seed, wrap(40));
        const streak = loose ? 0 : noise(ux / 5, uy / 52, seed + 3, wrap(5));
        const grain = noise(ux / 1.6, uy / 1.6, seed + 5, wrap(1.6));
        const hollow = clamp(-over / 7, 0, 1);
        const worn = clamp((over - 1.2) / 3, 0, 1) * clamp(0.45 + patch * 0.9 + grain * 0.4, 0, 1) * 0.5;
        const tone = depth * (1 - hollow * 0.5) * (1 + patch * 0.13 + grain * 0.045 - clamp(streak * 0.9 - 0.1, 0, 1) * 0.3);
        for (let k = 0; k < 3; k++) s.color[i * 3 + k] = lerp(colors[i * 4 + k] * tone, 176 + k * 6, worn);
      }
    }
    findSlopes(s, 0.8);
    return s;
  }

  // Lights and windows, and the glow they throw around them.
  function lampsOf(p) {
    const c = p.layer();
    c.shadowBlur = 11;
    for (const [x, y, w, h, color] of p.lights) {
      c.shadowColor = c.fillStyle = color;
      c.fillRect(x, y, w, h);
    }
    for (const [x, y, r, color] of p.lamps) {
      c.shadowColor = c.fillStyle = color;
      c.beginPath();
      c.arc(x, y, r, 0, TAU);
      c.fill();
    }
    return c.canvas;
  }

  // The finished picture. With frames, one under the other, each lit as if turned a bit further.
  function finish(p, options) {
    const { w, h } = p;
    const { style = "station", frames = 1 } = options;
    const s = sculpt(p, options);
    const lamps = lampsOf(p);
    const edge = outlined(s, 2.5);
    const canvas = makeCanvas(w, h * frames);
    const c = canvas.getContext("2d");
    for (let f = 0; f < frames; f++) {
      c.drawImage(edge, 0, f * h);
      c.drawImage(lit(s, STYLES[style], (f / frames) * TAU), 0, f * h);
      c.drawImage(lamps, 0, f * h);
    }
    return { canvas, lamps, w: w / SHARP, h: h / SHARP };
  }

  const made = new Map();
  const model = (key, build) => {
    if (!made.has(key)) made.set(key, build());
    return made.get(key);
  };

  const PARTS = {
    station: { pillar, deck, end: bulkhead },
    hull: { pillar: hullPillar, deck: hullDeck, end: hullEnd },
  };

  const pillarModel = (style, w, h, fromTop) => model(`${style}Pillar${w}x${h}${fromTop}`, () => {
    const seed = 11 + floor(h) + (fromTop ? 400 : 0);
    const p = new Plan(w + PAD * 2, h + PAD, PAD, fromTop);
    PARTS[style].pillar(p, w, h, rng(seed));
    return finish(p, { style, seed, tall: fromTop });
  });

  const deckModel = (style, fromTop) => model(`${style}Deck${fromTop}`, () => {
    // Painted a little wider than it repeats, so the light matches at the seam.
    const p = new Plan(STRIP + PAD * 2, DEEP + PAD, PAD, fromTop);
    PARTS[style].deck(p, DEEP, rng(fromTop ? 23 : 8));
    return finish(p, { style, seed: 7, tiles: true, tall: fromTop });
  });

  const endModel = (style, fromTop) => model(`${style}End${fromTop}`, () => {
    const p = new Plan(26 + PAD * 2, DEEP + PAD, PAD, fromTop);
    PARTS[style].end(p, DEEP);
    return finish(p, { style, seed: 3, tall: fromTop });
  });

  const FRAMES = 8;
  const armModel = (long) => model(`arm${long}`, () => {
    const p = new Plan((long + 20) * 2, 72, long + 20, false, 36);
    crane(p, long);
    return finish(p, { seed: 31 + long, frames: FRAMES, loose: true });
  });

  const wreckModel = (w, h) => model(`wreck${w}x${h}`, () => {
    const p = new Plan(w + PAD * 2, h + PAD * 2, w / 2 + PAD, false, h / 2 + PAD);
    clanShip(p, w, h, rng(w));
    return finish(p, { seed: w, loose: true });
  });

  /* ---------- Drawing ---------- */

  function wall(ctx, o, time) {
    const { x, y, w, h, style, fromTop } = o;
    if (style === "wreck") {
      wreck(ctx, o, time);
      return;
    }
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
      const m = deckModel(style, fromTop);
      for (let i = max(0, floor(-x / STRIP)); x + i * STRIP < min(MQ.VW, x + w); i++) put(m, PAD, min(STRIP + 1, w - i * STRIP), x + i * STRIP); // Overlaps a little, so no gap shows.
      const end = endModel(style, fromTop);
      for (const at of [x - PAD, x + w - 26 - PAD]) if (at > -60 && at < MQ.VW) put(end, 0, end.w, at);
    } else {
      const m = pillarModel(style, w, h, fromTop);
      put(m, 0, m.w, x - PAD);
    }
    ctx.restore();
    // Warning lamps on the corners of the opening.
    const blink = max(0, sin(time * 4 + x * 0.004)) ** 3;
    const lampY = clamp(edge + (fromTop ? -28 : 28), top, bottom);
    for (const at of long ? [x + 13, x + w - 13] : [x + 3, x + w - 3]) if (at > -30 && at < MQ.VW + 30) glow(ctx, at, lampY, 9 + blink * 13, RED, 0.45 + blink * 0.55);
  }

  // Spins, but stays lit from above. The next frame fades in, so the light never jumps.
  function arm(ctx, { x, y, w, angle }, time) {
    const m = armModel(w);
    const turn = ((((angle / TAU) % 1) + 1) % 1) * FRAMES;
    const first = floor(turn) % FRAMES;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    const tall = m.canvas.height / FRAMES;
    const frame = (f) => ctx.drawImage(m.canvas, 0, f * tall, m.canvas.width, tall, -m.w / 2, -36, m.w, m.h);
    frame(first);
    ctx.globalAlpha = turn - floor(turn);
    frame((first + 1) % FRAMES);
    ctx.globalAlpha = 1;
    const beat = 0.6 + sin(time * 5) * 0.4;
    glow(ctx, 0, 0, 13 + beat * 5, TEAL, 1);
    const blink = sin(time * 8) > 0 ? 1 : 0.35;
    for (const side of [-1, 1]) glow(ctx, side * (w - 2), 0, 8 + blink * 8, RED, blink);
    ctx.restore();
  }

  function wreck(ctx, { x, y, w, h }, time) {
    const m = wreckModel(w, h);
    ctx.drawImage(m.canvas, x - PAD, y - PAD, m.w, m.h);
    const [cx, cy] = [x + w / 2, y + h / 2];
    // Loose cables still spark between the halves.
    const flash = sin(time * 31 + w) * sin(time * 7.3) * sin(time * 2.1 + w);
    if (flash > 0.3) {
      const spot = floor(time * 5) % 3;
      glow(ctx, cx + (spot - 1) * w * 0.05, cy + (1 - spot) * h * 0.22, 14 + flash * 34, "#9ff6ff", 0.5 + flash * 0.5);
    }
    if (sin(time * 5) > 0.2) glow(ctx, cx + w * 0.36, cy - h * 0.4, 13, RED, 0.9);
  }

  function prepare(events) {
    const { top, bottom } = MQ.SPACE.FIELD;
    for (const e of events) {
      if (e.type === "arm") armModel(e.length);
      if (e.type === "wreck") wreckModel(e.width, e.height);
      if (!PARTS[e.style]) continue;
      if (e.type === "surface") {
        deckModel(e.style, e.side === "top");
        endModel(e.style, e.side === "top");
      }
      if (e.type === "opening") {
        pillarModel(e.style, e.width, e.y - e.size / 2 - top + 4, true);
        pillarModel(e.style, e.width, bottom - e.y - e.size / 2 + 4, false);
      }
    }
  }

  MQ.Structures = { wall, arm, prepare };
})(window.MQ);
