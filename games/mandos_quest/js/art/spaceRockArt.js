/*
 * Asteroids, wreckage and rock walls for the space stages. Each one is sculpted as a height
 * map, then lit from above, with the glow of the world below on its underside. Rocks are lit
 * once for eight directions, so the light stays put while they tumble.
 */
(function (MQ) {
  const { poly, line, glow, rng, clamp, lerp, makeCanvas } = MQ.U;
  const { sin, cos, min, max, floor, sqrt, PI } = Math;
  const hypot = (x, y) => sqrt(x * x + y * y); // Much faster than Math.hypot, and used for every pixel.
  const TAU = MQ.TAU;

  const FRAMES = 8;
  const VARIANTS = 3;
  const REACH = 1.2; // How far a painted rock extends, in radii.
  const LIGHT = [-0.46, -0.7, 0.55]; // Towards the light: left, up and out of the screen.
  const UNDER = [0.22, 0.95, 0.2];
  const SOLID_SIZE = 46; // Larger rocks can't be destroyed.

  const STYLES = {
    // Nevarro: dusty and cratered, over a volcanic world.
    stone: { base: [152, 134, 124], tint: [112, 92, 88], sky: [0.2, 0.17, 0.21], under: [255, 116, 58], power: 0.6, chunk: "#8a786e" },
    // Black basalt with lava still in its cracks.
    ember: { base: [98, 72, 70], tint: [66, 46, 50], sky: [0.2, 0.15, 0.18], under: [255, 104, 44], power: 0.7, chunk: "#6a4640", glow: [255, 118, 34], halo: "#ff6a2c" },
    // Mandalore: green stone grown through with crystal.
    jade: { base: [116, 144, 132], tint: [70, 104, 98], sky: [0.16, 0.22, 0.23], under: [88, 214, 194], power: 0.5, chunk: "#6f8f84", glow: [70, 226, 204], halo: "#58d6c2" },
    // Torn hull plating from the fleet.
    debris: { base: [142, 150, 168], sky: [0.18, 0.17, 0.26], under: [178, 132, 255], power: 0.4, gloss: 0.5, chunk: "#7c8496" },
  };

  /* ---------- Noise ---------- */

  function hash(x, y, seed) {
    let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(seed, 1274126177);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }

  // wrap repeats the pattern after that many cells, for strips that tile.
  const wrapped = (i, wrap) => (wrap ? ((i % wrap) + wrap) % wrap : i);

  function noise(x, y, seed, wrap = 0) {
    const ix = floor(x);
    const iy = floor(y);
    const fx = x - ix;
    const fy = y - iy;
    const u = fx * fx * (3 - 2 * fx);
    const v = fy * fy * (3 - 2 * fy);
    const x0 = wrapped(ix, wrap);
    const x1 = wrapped(ix + 1, wrap);
    return lerp(lerp(hash(x0, iy, seed), hash(x1, iy, seed), u), lerp(hash(x0, iy + 1, seed), hash(x1, iy + 1, seed), u), v) * 2 - 1;
  }

  // Split into cells: how far a point is from the nearest edge, and which cell it's in.
  const cell = { edge: 0, id: 0, dx: 0, dy: 0 };
  function cells(x, y, seed, wrap = 0) {
    const ix = floor(x);
    const iy = floor(y);
    let near = 99;
    let next = 99;
    let cx0 = 0;
    let cy0 = 0;
    for (let j = -1; j <= 1; j++) {
      for (let i = -1; i <= 1; i++) {
        const cx = wrapped(ix + i, wrap);
        const dx = ix + i + 0.15 + hash(cx, iy + j, seed) * 0.7 - x;
        const dy = iy + j + 0.15 + hash(cx, iy + j, seed + 1) * 0.7 - y;
        const d = dx * dx + dy * dy;
        if (d < near) {
          next = near;
          near = d;
          cx0 = cx;
          cy0 = iy + j;
          cell.dx = dx;
          cell.dy = dy;
        } else if (d < next) next = d;
      }
    }
    cell.id = hash(cx0, cy0, seed + 2);
    cell.edge = sqrt(next) - sqrt(near);
    return cell;
  }

  /* ---------- Relief ---------- */

  // A sculpted surface: height, color, light of its own and coverage for every pixel.
  function surface(w, h) {
    const n = w * h;
    return { w, h, z: new Float32Array(n), color: new Float32Array(n * 3), glow: new Float32Array(n), cover: new Float32Array(n), nx: new Float32Array(n), ny: new Float32Array(n), nz: new Float32Array(n) };
  }

  // Slopes from the heights. steep is the height of one unit in pixels.
  function findSlopes(s, steep, wrap = false) {
    const { w, h, z } = s;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        const left = x ? i - 1 : wrap ? i + w - 1 : i;
        const right = x < w - 1 ? i + 1 : wrap ? i - w + 1 : i;
        const up = y ? i - w : i;
        const down = y < h - 1 ? i + w : i;
        const gx = ((z[right] - z[left]) * steep) / 2;
        const gy = ((z[down] - z[up]) * steep) / 2;
        const l = 1 / Math.sqrt(gx * gx + gy * gy + 1);
        s.nx[i] = -gx * l;
        s.ny[i] = -gy * l;
        s.nz[i] = l;
      }
    }
  }

  // Lights the surface as if it were turned by an angle.
  function lit(s, style, angle = 0) {
    const { w, h, color, cover, nx, ny, nz } = s;
    const { sky, under, power, gloss = 0 } = style;
    const glowing = style.glow || [0, 0, 0];
    const [c, d] = [cos(angle), sin(angle)];
    const turn = ([x, y, out]) => [x * c + y * d, y * c - x * d, out];
    const [lx, ly, lz] = turn(LIGHT);
    const [ux, uy, uz] = turn(UNDER);
    const canvas = makeCanvas(w, h);
    const ctx = canvas.getContext("2d");
    const image = ctx.createImageData(w, h);
    const { data } = image;
    const [r0, g0, b0] = sky;
    const [r1, g1, b1] = under;
    const [r2, g2, b2] = glowing;
    for (let i = 0; i < cover.length; i++) {
      if (cover[i] <= 0) continue;
      const key = max(0, nx[i] * lx + ny[i] * ly + nz[i] * lz);
      const below = max(0, nx[i] * ux + ny[i] * uy + nz[i] * uz - 0.25) * power;
      const shine = gloss ? key ** 14 * gloss * 120 : 0;
      const bright = key * 1.12 + key * key * key * 0.22;
      const at = i * 4;
      const own = s.glow[i];
      const r = color[i * 3];
      const g = color[i * 3 + 1];
      const b = color[i * 3 + 2];
      data[at] = r * (r0 + bright) + r1 * below * (0.35 + r / 400) + r2 * own + shine;
      data[at + 1] = g * (g0 + bright) + g1 * below * (0.35 + g / 400) + g2 * own + shine;
      data[at + 2] = b * (b0 + bright) + b1 * below * (0.35 + b / 400) + b2 * own + shine;
      data[at + 3] = cover[i] * 255;
    }
    ctx.putImageData(image, 0, 0);
    return canvas;
  }

  // One flat color wherever the surface is.
  function silhouette(s, color) {
    const canvas = makeCanvas(s.w, s.h);
    const ctx = canvas.getContext("2d");
    const image = ctx.createImageData(s.w, s.h);
    for (let i = 0; i < s.cover.length; i++) {
      for (let k = 0; k < 3; k++) image.data[i * 4 + k] = color[k];
      image.data[i * 4 + 3] = s.cover[i] * 255;
    }
    ctx.putImageData(image, 0, 0);
    return canvas;
  }

  // Only the light a surface gives off, to pulse over it.
  function embers(s, [r, g, b]) {
    const canvas = makeCanvas(s.w, s.h);
    const ctx = canvas.getContext("2d");
    const image = ctx.createImageData(s.w, s.h);
    for (let i = 0; i < s.cover.length; i++) image.data.set([r, g, b, clamp(s.glow[i], 0, 1) * s.cover[i] * 255], i * 4);
    ctx.putImageData(image, 0, 0);
    return canvas;
  }

  function outlined(s, width) {
    const ink = silhouette(s, [22, 20, 28]);
    const canvas = makeCanvas(s.w, s.h);
    const ctx = canvas.getContext("2d");
    for (let i = 0; i < 16; i++) ctx.drawImage(ink, cos((i / 16) * TAU) * width, sin((i / 16) * TAU) * width);
    return canvas;
  }

  /* ---------- Asteroids ---------- */

  // A boulder is what's left after cutting flat faces off a ball from every side.
  function facets(random, count, flat) {
    const faces = [];
    for (let i = 0; i < count; i++) {
      const out = 1 - ((i + 0.5) / count) * 1.02;
      const a = i * 2.39996 + random.range(-0.35, 0.35);
      const side = Math.sqrt(max(0, 1 - out * out));
      const z = max(out, 0.05);
      faces.push({ x: cos(a) * side, y: sin(a) * side, z, reach: lerp(random.range(0.86, 1.05), flat, out * out), side });
    }
    return faces;
  }

  // How far a point is inside a shape. Negative outside.
  function depthIn(points, x, y) {
    let near = 9;
    let within = false;
    for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
      const [ax, ay] = points[j];
      const [bx, by] = points[i];
      const k = clamp(((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2), 0, 1);
      near = min(near, hypot(x - lerp(ax, bx, k), y - lerp(ay, by, k)));
      if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) within = !within;
    }
    return within ? near : -near;
  }

  // A few straight cuts, with torn metal along some of them.
  function tornOutline(random) {
    const corners = 6;
    const points = [];
    const torn = [random.pick([0, 1, 2]), random.pick([3, 4, 5])];
    const at = (i) => {
      const a = ((i + jitter[i % corners][0]) / corners) * TAU;
      return [cos(a) * jitter[i % corners][1], sin(a) * jitter[i % corners][1]];
    };
    const jitter = Array.from({ length: corners }, () => [random.range(-0.24, 0.24), random.range(0.9, 1.12)]);
    for (let i = 0; i < corners; i++) {
      const [ax, ay] = at(i);
      const [bx, by] = at(i + 1);
      points.push([ax, ay]);
      if (!torn.includes(i)) continue;
      for (let k = 1; k < 7; k++) {
        const f = (k + random.range(-0.25, 0.25)) / 7;
        const inwards = 1 - (k % 2 ? random.range(0.14, 0.32) : random.range(-0.02, 0.08));
        points.push([lerp(ax, bx, f) * inwards, lerp(ay, by, f) * inwards]);
      }
    }
    return points;
  }

  // The girders under the plating. They stick out where it's torn off.
  function girders(size, random) {
    const beams = [];
    const tilt = random.range(-0.3, 0.3);
    for (const [turn, count, gap] of [[tilt, 3, 0.46], [tilt + PI / 2, 3, 0.52]]) {
      for (let i = 0; i < count; i++) {
        const off = (i - (count - 1) / 2) * gap;
        const reach = Math.sqrt(1 - off * off);
        const [a, b] = [-reach * random.range(0.8, 1.02), reach * random.range(0.8, 1.02)];
        const [c, d] = [cos(turn), sin(turn)];
        beams.push([a * c - off * d, a * d + off * c, b * c - off * d, b * d + off * c]);
      }
    }
    const paint = (strokes) => {
      const canvas = makeCanvas(size, size);
      const c = canvas.getContext("2d", { willReadFrequently: true });
      c.translate(size / 2, size / 2);
      c.scale(size / 2 / REACH, size / 2 / REACH);
      for (const beam of beams) for (const [color, width] of strokes) line(c, ...beam, color, width, "butt");
      return c.getImageData(0, 0, size, size).data;
    };
    return { color: paint([["#6a7184", 0.13], ["#3c4150", 0.055]]), height: paint([["#c00000", 0.13], ["#500000", 0.055]]) };
  }

  // A piece torn from a warship: bent plating over girders.
  function hull(variant, solid) {
    const style = STYLES.debris;
    const size = solid ? 208 : 144;
    const seed = 90 + variant * 17 + (solid ? 300 : 0);
    const random = rng(seed);
    const s = surface(size, size);
    const unit = size / 2 / REACH;
    const outline = tornOutline(random);
    const frame = girders(size, random);
    const [hx, hy] = [random.range(-0.3, 0.3), random.range(-0.1, 0.3)];
    const hole = Array.from({ length: 11 }, (_, i) => {
      const [a, d] = [(i / 11) * TAU, i % 2 ? random.range(0.34, 0.46) : random.range(0.2, 0.3)];
      return [hx + cos(a) * d * 1.25, hy + sin(a) * d];
    });
    // Seams: one along the hull, and one across on either side of it.
    const along = random.range(-0.5, 0.5);
    const [c, d] = [cos(along), sin(along)];
    const middle = random.range(-0.25, 0.05);
    const across = [random.range(-0.45, -0.05), random.range(0.1, 0.5)];
    const tones = Array.from({ length: 4 }, () => random.range(0.82, 1.12));
    const tilts = Array.from({ length: 4 }, () => [random.range(-0.16, 0.16), random.range(-0.16, 0.16)]);
    const red = random.pick([0, 1, 2, 3]);
    const hatch = [random.range(-0.2, 0.2), middle + 0.42];

    for (let py = 0; py < size; py++) {
      for (let px = 0; px < size; px++) {
        const i = py * size + px;
        const x = (px + 0.5) / unit - REACH;
        const y = (py + 0.5) / unit - REACH;
        const edge = depthIn(outline, x, y);
        const beam = frame.color[i * 4 + 3] / 255;
        const inHole = solid ? -9 : depthIn(hole, x, y);
        const plated = clamp(min(edge, -inHole) * unit + 0.5, 0, 1);
        s.cover[i] = max(clamp(edge * unit + 0.5, 0, 1), beam);
        if (!s.cover[i]) continue;
        const grain = noise(x * 24, y * 24, seed);
        const soot = noise(x * 2.6, y * 2.6, seed + 2);

        // Inside: girders over darkness.
        const color = [0, 1, 2].map((k) => lerp([20, 20, 30][k], frame.color[i * 4 + k], beam) * (edge > 0 ? 0.8 : 1));
        let z = beam * (0.08 + (frame.height[i * 4] / 255) * 0.07);

        if (plated) {
          const u = x * c + y * d;
          const v = y * c - x * d;
          const row = v > middle ? 1 : 0;
          const id = row * 2 + (u > across[row] ? 1 : 0);
          const seam = min(Math.abs(v - middle), Math.abs(u - across[row]));
          const open = min(edge, -inHole);
          const curl = Math.exp(-open / 0.09);
          let skin = 0.34 - v * v * 0.24 + x * tilts[id][0] + y * tilts[id][1];
          skin += curl * (0.07 + noise(x * 5, y * 5, seed + 4) * 0.13); // Bent where it tore.
          skin += noise(x * 2.2, y * 2.2, seed + 6) * 0.045 + grain * 0.003;
          skin -= clamp(1 - seam / 0.03, 0, 1) * 0.05;
          // Rivets along the seams.
          const beside = seam === Math.abs(v - middle) ? u : v;
          const spot = hypot(seam - 0.075, (((beside % 0.13) + 0.13) % 0.13) - 0.065);
          skin += clamp(1 - spot / 0.024, 0, 1) * 0.022;
          let paint = id === red ? [158, 66, 60] : style.base;
          let tone = tones[id] * (1 + grain * 0.04) * (1 - clamp(soot * 1.3 - 0.1, 0, 1) * 0.42);
          if (solid) {
            // Heavy armor, marked as such.
            const band = Math.abs(v - middle - 0.42) - 0.1;
            if (band < 0) paint = ((((u + v) / 0.24) % 1) + 1) % 1 < 0.5 ? [226, 170, 62] : [44, 44, 54];
            skin += clamp(-band / 0.02, 0, 1) * 0.045;
            const round = hypot(u - hatch[0], v - middle + 0.4);
            skin += (clamp((0.2 - round) / 0.02, 0, 1) - clamp((0.14 - round) / 0.02, 0, 1)) * 0.05;
          }
          tone *= 1 - clamp(1 - seam / 0.022, 0, 1) * 0.6;
          tone *= 0.42 + 0.58 * clamp(open / 0.16 + noise(x * 9, y * 9, seed + 8) * 0.25, 0, 1); // Burnt.
          const bare = clamp(1 - open / 0.03, 0, 1);
          for (let k = 0; k < 3; k++) color[k] = lerp(color[k], lerp(paint[k] * tone, 170, bare * 0.35), plated);
          z = lerp(z, skin, plated);
        }
        s.z[i] = z;
        s.color.set(color, i * 3);
      }
    }
    findSlopes(s, unit);
    return { s, random, style, size, unit };
  }

  function sculpt(name, variant, solid) {
    if (name === "debris") return hull(variant, solid);
    const style = STYLES[name];
    const size = solid ? 208 : 144;
    const seed = variant * 31 + name.length * 7 + (solid ? 500 : 0);
    const random = rng(seed + 11);
    const faces = facets(random, 24, 0.84);
    const holes = [];
    const wanted = name === "stone" ? (solid ? 9 : 6) : solid ? 4 : 2;
    for (let i = 0; i < wanted; i++) {
      const [a, d] = [random.range(0, TAU), random.range(0.05, 0.82)];
      holes.push([cos(a) * d, sin(a) * d, i ? random.range(0.07, 0.2) : random.range(0.24, 0.34)]);
    }
    const s = surface(size, size);
    const unit = size / 2 / REACH; // Pixels in one radius.
    const dark = solid ? 0.8 : 1;

    for (let py = 0; py < size; py++) {
      for (let px = 0; px < size; px++) {
        const i = py * size + px;
        const x = (px + 0.5) / unit - REACH;
        const y = (py + 0.5) / unit - REACH;
        // The two lowest faces, blended for a worn edge between them.
        const rough = noise(x * 3.1, y * 3.1, seed) * 0.07 + noise(x * 8, y * 8, seed + 3) * 0.025;
        let low = 9;
        let second = 9;
        let inside = 9; // How far inside the outline, from the faces that form it.
        for (let f = 0; f < faces.length; f++) {
          const face = faces[f];
          const along = face.reach - x * face.x - y * face.y;
          const z = (along + rough * (1 - face.z * 0.4)) / face.z;
          if (face.z < 0.45) inside = min(inside, (along + rough) / face.side);
          if (z < low) {
            second = low;
            low = z;
          } else if (z < second) second = z;
        }
        const worn = 0.07;
        const gap = clamp((second - low) / worn, 0, 1);
        let z = low - (1 - gap) ** 2 * worn * 0.35;
        inside = min(inside, low * 0.7);
        s.cover[i] = clamp(inside * unit + 0.5, 0, 1);
        if (!s.cover[i]) {
          s.z[i] = 0;
          continue;
        }
        const grain = noise(x * 19, y * 19, seed + 5);
        let tone = 1 + noise(x * 2.2, y * 2.2, seed + 7) * 0.22 + grain * 0.1;
        const mixIn = clamp(noise(x * 1.6 + 5, y * 1.6, seed + 9) * 1.6, 0, 1);
        z += grain * 0.012 + noise(x * 38, y * 38, seed + 6) * 0.006;
        for (const [hx, hy, r] of holes) {
          const d = hypot(x - hx, y - hy) / r;
          if (d > 1.7) continue;
          z += d < 1 ? -r * 0.42 * (1 - d * d) : 0;
          z += Math.exp(-(((d - 1.06) / 0.2) ** 2)) * r * 0.13;
          if (d < 1) tone *= 0.72 + d * d * 0.28;
        }
        const r = lerp(style.base[0], style.tint[0], mixIn);
        const g = lerp(style.base[1], style.tint[1], mixIn);
        const b = lerp(style.base[2], style.tint[2], mixIn);
        const crack = cells(x * 2.3 + 9 + rough * 5, y * 2.3 + 9 + noise(x * 6, y * 6, seed + 2) * 0.12, seed);
        if (style.glow) {
          const vein = clamp(1 - crack.edge / (name === "ember" ? 0.13 : 0.07), 0, 1) * clamp(noise(x * 1.9, y * 1.9, seed + 21) * 2.4 + (name === "ember" ? 0.75 : 0.25), 0, 1);
          s.glow[i] = vein * vein * (3 - 2 * vein) * 1.15 + clamp(1 - crack.edge / 0.4, 0, 1) * vein * 0.2;
          z -= vein * 0.07;
        }
        // Rocks that can be shot apart are already split. Solid ones aren't.
        if (!solid) {
          const split = clamp(1 - crack.edge / 0.075, 0, 1);
          z -= split * 0.05;
          tone *= 1 - split * 0.55 * (1 - min(1, s.glow[i] * 2));
        }
        s.z[i] = z;
        tone *= dark;
        s.color[i * 3] = r * tone;
        s.color[i * 3 + 1] = g * tone;
        s.color[i * 3 + 2] = b * tone;
      }
    }
    findSlopes(s, unit);
    return { s, random, style, size, unit };
  }

  // Crystals stand on the rock: two faces each, one toward the light.
  function crystalPlan(random, count) {
    return Array.from({ length: count }, (_, i) => {
      const a = (i / count) * TAU + random.range(-0.5, 0.5);
      return { a, d: random.range(0.5, 0.72), long: random.range(0.3, 0.46), wide: random.range(0.08, 0.12), lean: random.range(-0.35, 0.35) };
    }).flatMap((c) => [{ ...c, a: c.a + 0.2, long: c.long * 0.62, lean: c.lean + 0.5 }, c]);
  }

  function crystal(c, x, y, angle, long, wide, turn, line_ = 0.03) {
    c.save();
    c.translate(x, y);
    c.rotate(angle);
    const facing = -cos(angle + turn - Math.atan2(LIGHT[1], LIGHT[0]) + PI / 2);
    const [near, far] = facing > 0 ? ["#d8fff6", "#3fb5a6"] : ["#3fb5a6", "#c4fbf0"];
    const outline = [0, -wide, long * 0.72, -wide, long, 0, long * 0.72, wide, 0, wide];
    poly(c, outline, "#5fd9c8", "#0f3a3a", line_ * 1.6);
    poly(c, [0, -wide, long * 0.72, -wide, long, 0, 0, 0], near);
    poly(c, [0, wide, long * 0.72, wide, long, 0, 0, 0], far);
    poly(c, [long * 0.72, -wide, long, 0, long * 0.72, wide], "rgba(255,255,255,0.55)");
    poly(c, outline, null, "#0f3a3a", line_);
    c.restore();
  }

  // Cracks that spread as a rock takes damage: a few at first, and more once it's nearly gone.
  function damage({ size, white, style }, random, unit) {
    const sheet = makeCanvas(size * 2, size);
    const c = sheet.getContext("2d");
    const lines = [];
    const grow = (x, y, a, width, length, late) => {
      while (length > 0 && width > 0.006) {
        const step = random.range(0.07, 0.15);
        a += random.range(-0.55, 0.55);
        const [nx, ny] = [x + cos(a) * step, y + sin(a) * step];
        lines.push([x, y, nx, ny, width, late]);
        [x, y] = [nx, ny];
        length -= step;
        width *= 0.88;
        if (random() < 0.24) grow(x, y, a + (random() < 0.5 ? -1 : 1) * random.range(0.6, 1.1), width * 0.7, length * 0.5, late);
      }
    };
    const from = random.range(0, TAU);
    for (let i = 0; i < 5; i++) {
      const a = from + (i / 5) * TAU + random.range(-0.3, 0.3);
      const d = random.range(0.1, 0.4);
      grow(cos(a) * d, sin(a) * d, a, 0.066, 0.95, i % 2 === 1);
      if (i < 2) grow(cos(a) * d, sin(a) * d, a + PI, 0.055, 0.5, false);
    }
    for (let stage = 0; stage < 2; stage++) {
      c.save();
      c.translate((stage + 0.5) * size, size / 2);
      c.scale(unit, unit);
      const draw = (color, wide, shift) => {
        for (const [x, y, nx, ny, width, late] of lines) if (stage || !late) line(c, x, y + shift, nx, ny + shift, color, width * wide);
      };
      draw("rgba(255,244,228,0.35)", 1, 0.02);
      draw("rgba(16,13,18,0.9)", 1, 0);
      if (style.halo) draw(style.halo, 0.28, 0);
      c.restore();
    }
    c.globalCompositeOperation = "destination-in";
    const mask = makeCanvas(size * 2, size);
    const k = mask.getContext("2d");
    k.drawImage(white, 0, 0);
    k.drawImage(white, size, 0);
    c.drawImage(mask, 0, 0);
    return sheet;
  }

  const made = new Map();

  function model(name, seed, solid) {
    const variant = seed % VARIANTS;
    const key = `${name}${variant}${solid}`;
    let m = made.get(key);
    if (m) return m;
    const { s, random, style, size, unit } = sculpt(name, variant, solid);
    const edge = outlined(s, solid ? 4 : 3);
    const crystals = name === "jade" ? crystalPlan(random, solid ? 4 : 3) : [];
    const sheet = makeCanvas(size * FRAMES, size);
    const c = sheet.getContext("2d");
    for (let f = 0; f < FRAMES; f++) {
      const angle = (f / FRAMES) * TAU;
      c.save();
      c.translate(f * size, 0);
      c.drawImage(edge, 0, 0);
      c.drawImage(lit(s, style, angle), 0, 0);
      c.translate(size / 2, size / 2);
      c.scale(unit, unit);
      for (const { a, d, long, wide, lean } of crystals) crystal(c, cos(a) * d, sin(a) * d, a + lean, long, wide, angle);
      c.restore();
    }
    m = { sheet, size, white: silhouette(s, [255, 255, 255]), fire: style.glow ? embers(s, style.glow) : null, cracks: null, style };
    if (!solid) {
      m.cracks = damage(m, random, unit);
    }
    made.set(key, m);
    return m;
  }

  // health is 1 for an untouched rock. Ones that can't be destroyed always have it.
  function rock(ctx, x, y, r, angle, seed, name, solid, flash, health, time) {
    const m = model(name, seed, solid);
    const { size } = m;
    const half = r * REACH;
    const turn = ((((angle / TAU) % 1) + 1) % 1) * FRAMES;
    const first = floor(turn) % FRAMES;
    const beat = m.fire ? 0.5 + sin(time * 2.6 + seed) * 0.5 : 0;
    if (m.style.halo) glow(ctx, x, y, r * 1.75, m.style.halo, 0.2 + beat * 0.12);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    const frame = (f) => ctx.drawImage(m.sheet, f * size, 0, size, size, -half, -half, half * 2, half * 2);
    const whole = ctx.globalAlpha;
    frame(first);
    // Fades into the next direction, so the light never jumps.
    ctx.globalAlpha = whole * (turn - floor(turn));
    frame((first + 1) % FRAMES);
    if (m.cracks && health < 0.99) {
      ctx.globalAlpha = whole * clamp(0.5 + (1 - health), 0, 1);
      ctx.drawImage(m.cracks, health < 0.5 ? size : 0, 0, size, size, -half, -half, half * 2, half * 2);
    }
    if (m.fire || flash) {
      ctx.globalCompositeOperation = "lighter";
      if (m.fire) {
        ctx.globalAlpha = whole * beat * 0.55;
        ctx.drawImage(m.fire, -half, -half, half * 2, half * 2);
      }
      if (flash) {
        ctx.globalAlpha = whole * 0.55;
        ctx.drawImage(m.white, -half, -half, half * 2, half * 2);
      }
    }
    ctx.restore();
  }

  /* ---------- Rock walls ---------- */

  const WALLS = {
    // Lava crust along the ground of Nevarro. A strip that repeats.
    crust: { base: [92, 66, 64], tint: [58, 40, 44], sky: [0.24, 0.17, 0.19], under: [255, 104, 44], power: 0.35, glow: [255, 112, 32], repeat: 640, deep: 90 },
    // Pillars of green stone, sized for their opening.
    rock: { base: [112, 138, 126], tint: [70, 100, 94], sky: [0.17, 0.22, 0.23], under: [88, 214, 194], power: 0.4, glow: [70, 226, 204] },
  };
  const SHARP = 1.5; // Pixels per unit.
  const PAD = 12; // Room for the uneven edge.
  const walls = new Map();

  /*
   * Built of split boulders. The free end is at the top, and ceilings are drawn upside down in
   * place, so they're lit the right way up. The edge stays within a few units of the hit area.
   */
  function wallModel(name, w, h, fromTop) {
    const style = WALLS[name];
    const { repeat } = style;
    const key = `${name}${repeat ? "" : `${w}x${h}`}${fromTop}`;
    let m = walls.get(key);
    if (m) return m;
    const [width, height] = repeat ? [repeat, style.deep + PAD] : [w + PAD * 2, h + PAD];
    const s = surface(Math.ceil(width * SHARP), Math.ceil(height * SHARP));
    const seed = repeat ? 5 : 40 + w + (fromTop ? 3 : 0);
    const big = repeat ? repeat / 12 : 50;
    const small = repeat ? repeat / 32 : 20;
    const wrap = (across) => (repeat ? Math.round(repeat / across) : 0);
    for (let py = 0; py < s.h; py++) {
      for (let px = 0; px < s.w; px++) {
        const i = py * s.w + px;
        const x = (px + 0.5) / SHARP - (repeat ? 0 : PAD);
        const rows = (py + 0.5) / SHARP;
        const y = (fromTop ? height - rows : rows) - PAD; // From the free end, inwards.
        const wobble = noise(x / 40, y / 40, seed, wrap(40)) * 0.18;
        const a = cells(x / big, y / big + wobble, seed, wrap(big));
        const [edgeBig, id] = [a.edge, a.id];
        const tilt = (a.dx * (id - 0.5) + a.dy * (hash(floor(id * 999), 1, seed) - 0.5)) * 26;
        const b = cells(x / small, y / small, seed + 9, wrap(small));
        const [edgeSmall, chip] = [b.edge, b.id];
        // Boulders bulge past the edge by different amounts.
        const uneven = (id - 0.5) * 9 + noise(x / 16, y / 16, seed + 4, wrap(16)) * 2.4;
        let inside = y + uneven;
        if (!repeat) inside = min(inside, x + uneven * 0.8 - 1, w - x + uneven * 0.8 - 1, (y + min(x, w - x) - 7) * 0.7);
        s.cover[i] = clamp(inside * SHARP + 0.5, 0, 1);
        if (!s.cover[i]) continue;
        const round = clamp(1 - inside / 20, 0, 1);
        const gapBig = clamp(1 - edgeBig / 0.13, 0, 1);
        const gapSmall = clamp(1 - edgeSmall / 0.12, 0, 1);
        const grain = noise(x / 3, y / 3, seed + 5, wrap(3) && Math.round(repeat / 3));
        s.z[i] = tilt + id * 7 + chip * 2.6 - gapBig * gapBig * 6 - gapSmall * 1.6 - round * round * 15 + grain * 0.5;
        // Deeper parts sink into the dark.
        const depth = clamp(1 - (inside - 26) / (repeat ? 90 : 420), 0.45, 1);
        const tone = (0.8 + id * 0.35 + grain * 0.09) * (1 - gapBig * 0.6) * (1 - gapSmall * 0.25) * depth;
        const k = clamp(chip * 1.2 - 0.1, 0, 1);
        for (let q = 0; q < 3; q++) s.color[i * 3 + q] = lerp(style.base[q], style.tint[q], k) * tone;
        const strength = repeat ? clamp(inside / 26, 0, 1) : clamp(noise(x / 60, y / 60, seed + 30) * 2 - 0.3, 0, 0.8);
        s.glow[i] = gapBig * gapBig * strength * 1.1;
      }
    }
    findSlopes(s, 1, !!repeat);
    const canvas = makeCanvas(s.w, s.h);
    const c = canvas.getContext("2d");
    const edge = outlined(s, 3);
    c.drawImage(edge, 0, 0);
    if (repeat) for (const side of [-1, 1]) c.drawImage(edge, side * s.w, 0);
    c.drawImage(lit(s, style), 0, 0);
    if (name === "rock") {
      // Crystals grow at the opening.
      const random = rng(seed);
      c.scale(SHARP, SHARP);
      for (let i = 0; i < 5; i++) {
        const at = PAD + w * (0.14 + i * 0.18) + random.range(-6, 6);
        const up = (fromTop ? 1 : -1) * (PI / 2) + random.range(-0.45, 0.45);
        crystal(c, at, fromTop ? height - PAD - 8 : PAD + 8, up, random.range(12, 20), random.range(3, 4.6), 0, 1);
      }
    }
    m = { canvas, fire: embers(s, style.glow), w: width, h: height };
    walls.set(key, m);
    return m;
  }

  function wall(ctx, { x, y, w, h, style, fromTop }, time) {
    const m = wallModel(style, w, h, fromTop);
    const beat = 0.25 + sin(time * 2.2) * 0.2;
    const top = fromTop ? y + h + PAD - m.h : y - PAD;
    const draw = (image) => {
      if (!WALLS[style].repeat) {
        ctx.drawImage(image, x - PAD, top, m.w, m.h);
        return;
      }
      const deep = min(m.h, h + PAD);
      const from = fromTop ? m.h - deep : 0;
      for (let i = max(0, floor(-x / m.w)); x + i * m.w < min(MQ.VW, x + w); i++) {
        const wide = min(m.w, x + w - (x + i * m.w));
        ctx.drawImage(image, 0, from * SHARP, wide * SHARP, deep * SHARP, x + i * m.w, top + from, wide + 0.7, deep); // Overlaps, so no gap shows.
      }
    };
    ctx.save();
    if (WALLS[style].repeat) {
      // The strip breaks off unevenly at both ends.
      const steps = [0, 7, 3, 11, 5, 9];
      const rows = steps.length - 1;
      const all = h + PAD;
      const y0 = fromTop ? y : y - PAD;
      ctx.beginPath();
      steps.forEach((s, i) => ctx.lineTo(x + s, y0 + (all * i) / rows));
      steps.forEach((s, i) => ctx.lineTo(x + w - s, y0 + all - (all * i) / rows));
      ctx.closePath();
      ctx.clip();
    }
    draw(m.canvas);
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha *= beat;
    draw(m.fire);
    ctx.restore();
  }

  /* ---------- Ready before the stage ---------- */

  function prepare(events) {
    const { top, bottom } = MQ.SPACE.FIELD;
    for (const e of events) {
      if (e.type === "rock") for (let i = 0; i < VARIANTS; i++) for (const solid of [false, e.radius > SOLID_SIZE]) model(e.options.style, i, solid);
      if (e.type === "surface" && WALLS[e.style]) wallModel(e.style, 0, 0, e.side === "top");
      if (e.type === "opening" && WALLS[e.style]) {
        wallModel(e.style, e.width, e.y - e.size / 2 - top + 4, true);
        wallModel(e.style, e.width, bottom - e.y - e.size / 2 + 4, false);
      }
    }
  }

  MQ.SpaceRocks = {
    rock, wall, prepare, SOLID_SIZE,
    relief: { surface, findSlopes, lit, outlined, noise, cells, embers }, // Also used by other art.
    isWall: (style) => style in WALLS,
    chunk: (style) => STYLES[style].chunk,
  };
})(window.MQ);
