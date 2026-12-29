/*
 * The ground of the main menu: a volcanic world seen from just above it, and the ledge Mando
 * stands on. Both are sculpted as heights and lit from the upper left, like the rocks in the
 * space stages, and painted once.
 */
(function (MQ) {
  const { glow, clamp, lerp, rng, makeCanvas } = MQ.U;
  const { surface, findSlopes, lit, outlined, noise, cells, embers } = MQ.SpaceRocks.relief;
  const { sin, min, max, sqrt, abs } = Math;

  const SHARP = 1.5; // Pixels per unit.

  /* ---------- The planet ---------- */

  const WORLD = { x: 420, y: 1010, rx: 720, ry: 460 };
  const TOP = 540;
  const RIGHT = 1150;
  const LAVA = [255, 122, 38];
  const SOIL = { sky: [0.2, 0.15, 0.2], under: [255, 116, 58], power: 0, glow: LAVA };

  function paintPlanet() {
    const s = surface(RIGHT * SHARP, (MQ.VH - TOP) * SHARP);
    const random = rng(41);
    // Craters, in the flat map of the surface. The ledge hides what's below it.
    const craters = Array.from({ length: 34 }, () => [random.range(-3.4, 4.6), random.range(-0.2, 3.1), random.range(0.05, 0.16)]);
    craters.push([1.15, 1.62, 0.3], [2.75, 1.75, 0.24], [-1.95, 1.75, 0.22], [0.4, 0.78, 0.2], [1.95, 0.8, 0.22]);
    const face = new Float32Array(s.z.length * 3);

    for (let py = 0; py < s.h; py++) {
      for (let px = 0; px < s.w; px++) {
        const i = py * s.w + px;
        const nx = ((px + 0.5) / SHARP - WORLD.x) / WORLD.rx;
        const ny = ((py + 0.5) / SHARP + TOP - WORLD.y) / WORLD.ry;
        const far = nx * nx + ny * ny;
        s.cover[i] = clamp((1 - sqrt(far)) * WORLD.ry * SHARP * 0.75 + 0.5, 0, 1);
        if (!s.cover[i]) continue;
        const nz = sqrt(max(0, 1 - far));
        // The map is squeezed together toward the horizon.
        const u = nx * 4.2 * (1 + nz * 0.35);
        const v = nz * 3.4;
        const wide = noise(u * 0.9 + 3, v * 1.1, 5);
        const hills = noise(u * 2.3, v * 2.6, 9);
        const ridge = 1 - abs(noise(u * 6.4 + wide, v * 7, 14));
        const fine = noise(u * 11, v * 12, 21);
        const grit = noise(u * 34, v * 36, 25);
        let z = wide * 0.5 + hills * 0.3 + ridge * ridge * 0.16 + fine * 0.07 + grit * 0.02;
        let tone = 0.8 + wide * 0.16 + hills * 0.1 + fine * 0.1 + grit * 0.08;
        let sunk = 0;
        for (const [cx, cy, r] of craters) {
          const dx = (u - cx) / r;
          const dy = (v - cy) / r;
          const d = sqrt(dx * dx + dy * dy) + fine * 0.08;
          if (d > 1.8) continue;
          if (d < 1) {
            z -= r * 1.5 * (1 - d * d);
            sunk = max(sunk, 1 - d);
            tone *= 0.8 + d * 0.2;
          }
          z += Math.exp(-(((d - 1.05) / 0.2) ** 2)) * r * 0.55;
        }
        // Lava in the deepest cracks of the lowlands.
        const crack = cells(u * 3 + hills * 0.4 + 20, v * 3.3 + fine * 0.12 + 20, 33);
        const low = clamp(0.28 - wide * 2.2 - hills * 1.1, 0, 1);
        const vein = clamp(1 - crack.edge / 0.1, 0, 1) * low * (1 - sunk);
        z -= vein * 0.13;
        s.glow[i] = vein * vein * 0.9 + clamp(1 - crack.edge / 0.4, 0, 1) * low * 0.12;
        s.z[i] = z * (0.35 + nz * 0.65);
        const rust = clamp(hills * 0.7 + wide * 1.2 + 0.42, 0, 1);
        s.color[i * 3] = lerp(74, 168, rust) * tone;
        s.color[i * 3 + 1] = lerp(50, 92, rust) * tone;
        s.color[i * 3 + 2] = lerp(56, 68, rust) * tone;
        face[i * 3] = nx;
        face[i * 3 + 1] = ny;
        face[i * 3 + 2] = nz;
      }
    }
    findSlopes(s, 11);
    // Relief on a globe: bend the slopes around it, so the far side falls into the night.
    for (let i = 0; i < s.cover.length; i++) {
      if (!s.cover[i]) continue;
      const x = s.nx[i] * 0.85 + face[i * 3] * 0.95;
      const y = s.ny[i] * 0.85 + face[i * 3 + 1] * 0.62;
      const z = s.nz[i] * 0.72 + face[i * 3 + 2] * 0.12;
      const l = 1 / sqrt(x * x + y * y + z * z);
      s.nx[i] = x * l;
      s.ny[i] = y * l;
      s.nz[i] = z * l;
    }
    const canvas = lit(s, SOIL);
    const c = canvas.getContext("2d");
    c.setTransform(SHARP, 0, 0, SHARP, 0, -TOP * SHARP);
    c.globalCompositeOperation = "source-atop";
    // Air over the horizon, and night toward the right.
    c.save();
    c.translate(WORLD.x, WORLD.y);
    c.scale(1, WORLD.ry / WORLD.rx);
    const air = c.createRadialGradient(0, 0, WORLD.rx * 0.82, 0, 0, WORLD.rx);
    air.addColorStop(0, "rgba(255,150,96,0)");
    air.addColorStop(0.7, "rgba(255,150,96,0.1)");
    air.addColorStop(0.93, "rgba(255,170,116,0.34)");
    air.addColorStop(1, "rgba(255,226,190,0.85)");
    c.fillStyle = air;
    c.fillRect(-WORLD.rx, -WORLD.rx, WORLD.rx * 2, WORLD.rx * 2);
    c.restore();
    const night = c.createLinearGradient(420, 0, RIGHT, 0);
    night.addColorStop(0, "rgba(8,8,22,0)");
    night.addColorStop(1, "rgba(8,8,22,0.8)");
    c.fillStyle = night;
    c.fillRect(0, TOP, RIGHT, MQ.VH - TOP);
    return { canvas, fire: embers(s, LAVA) };
  }

  // The air glows a little way out into space.
  function paintAir() {
    const canvas = makeCanvas(RIGHT, 220);
    const c = canvas.getContext("2d");
    c.translate(WORLD.x, WORLD.y - 500);
    c.scale(1, WORLD.ry / WORLD.rx);
    const air = c.createRadialGradient(0, 0, WORLD.rx * 0.985, 0, 0, WORLD.rx * 1.1);
    air.addColorStop(0, "rgba(255,150,92,0.62)");
    air.addColorStop(0.25, "rgba(236,104,84,0.26)");
    air.addColorStop(0.6, "rgba(150,70,130,0.09)");
    air.addColorStop(1, "rgba(120,60,140,0)");
    c.fillStyle = air;
    c.fillRect(-1200, -1200, 2400, 2400);
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalCompositeOperation = "destination-in";
    const fade = c.createLinearGradient(0, 0, RIGHT, 0);
    fade.addColorStop(0, "#000");
    fade.addColorStop(0.45, "#000");
    fade.addColorStop(1, "rgba(0,0,0,0.12)");
    c.fillStyle = fade;
    c.fillRect(0, 0, RIGHT, 220);
    return canvas;
  }

  /* ---------- The ledge ---------- */

  const LEDGE = { x: 64, y: 572, w: 410, h: 150 };
  const BASALT = { sky: [0.23, 0.18, 0.22], under: [255, 116, 58], power: 0.5, glow: LAVA };

  // The top is flat where Mando's boots stand, at 600.
  function paintLedge() {
    const s = surface(LEDGE.w * SHARP, LEDGE.h * SHARP);
    const between = (points, x) => {
      let i = 1;
      while (i < points.length - 1 && x > points[i][0]) i++;
      const [a, b] = [points[i - 1], points[i]];
      return lerp(a[1], b[1], clamp((x - a[0]) / (b[0] - a[0]), 0, 1));
    };
    // The back and front edges of the flat top, then the foot on either side.
    const back = [[108, 640], [122, 612], [146, 597], [176, 591], [250, 588], [318, 589], [352, 596], [380, 611], [398, 640]];
    const front = [[100, 650], [128, 624], [168, 612], [226, 609], [262, 614], [312, 610], [356, 616], [392, 640]];
    for (let py = 0; py < s.h; py++) {
      for (let px = 0; px < s.w; px++) {
        const i = py * s.w + px;
        const x = (px + 0.5) / SHARP + LEDGE.x;
        const y = (py + 0.5) / SHARP + LEDGE.y;
        const rough = noise(x / 13, y / 13, 4);
        const fine = noise(x / 5, y / 5, 6);
        const down = clamp((y - 612) / 108, 0, 1);
        // Slabs of basalt, wider than they're tall and leaning a little.
        const slab = cells((x + (y - 600) * 0.25) / 84, (y + x * 0.1) / 37 + rough * 0.05, 15);
        const [gap, id] = [slab.edge, slab.id];
        const chip = cells(x / 34 + rough * 0.06, (y - x * 0.12) / 20, 19);
        const step = (id - 0.5) * 6 * (0.4 + down);
        const left = 118 - down * 34 + step + rough * 3;
        const right = 384 + down * 48 + step + rough * 3;
        const topBack = between(back, x) + rough * 1.6;
        const inside = min(y - topBack, x - left + (y - 640) * 0.1, right - x + (y - 640) * 0.1);
        s.cover[i] = clamp(inside * SHARP + 0.5, 0, 1);
        if (!s.cover[i]) continue;
        const lip = between(front, x) + (id - 0.5) * 5 + rough * 2;
        const seam = clamp(1 - gap / 0.075, 0, 1);
        const grain = noise(x / 1.7, y / 1.7, 8);
        const k = clamp(chip.id * 1.3 - 0.2, 0, 1);
        let z;
        let tone;
        if (y < lip) {
          // The top faces the sky, so it catches the most light.
          z = (y - lip) * 1.15 + fine * 0.8 + grain * 0.35;
          tone = 0.88 + rough * 0.16 + fine * 0.08 + grain * 0.08;
        } else {
          const lean = (slab.dx * (id - 0.5) + slab.dy * (((id * 7.3) % 1) - 0.5)) * 34;
          const facet = (chip.dx * (chip.id - 0.5) + chip.dy * (((chip.id * 5.7) % 1) - 0.5)) * 13;
          z = lean + facet + id * 8 + chip.id * 1.6 - seam * seam * 6 + rough * 1.6 + fine * 0.9 + grain * 0.35;
          z -= clamp(1 - (y - lip) / 5, 0, 1) ** 2 * 3;
          tone = (0.78 + id * 0.3 + grain * 0.08) * (1 - seam * 0.6) * (1 - down * 0.3);
          const hot = clamp(noise(x / 46, y / 30, 31) * 2.1 - 0.15 + down * 0.45, 0, 1);
          s.glow[i] = seam * seam * hot * 0.95;
        }
        z -= clamp(1 - inside / 13, 0, 1) ** 2 * 10;
        s.z[i] = z;
        const dust = y < lip ? 0.55 + rough * 0.3 : 0;
        s.color[i * 3] = lerp(lerp(104, 78, k), 138, dust) * tone;
        s.color[i * 3 + 1] = lerp(lerp(76, 58, k), 94, dust) * tone;
        s.color[i * 3 + 2] = lerp(lerp(76, 62, k), 82, dust) * tone;
      }
    }
    findSlopes(s, 1.05);
    const canvas = makeCanvas(s.w, s.h);
    const c = canvas.getContext("2d");
    c.drawImage(outlined(s, 3), 0, 0);
    c.drawImage(lit(s, BASALT), 0, 0);
    return { canvas, fire: embers(s, LAVA) };
  }

  /* ---------- Drawing ---------- */

  let art = null;

  // The fire in the ground glows and fades.
  const pulse = (time) => 0.3 + sin(time * 1.3) * 0.2;

  function planet(ctx, time) {
    art ||= { planet: paintPlanet(), air: paintAir(), ledge: paintLedge() };
    const { planet: globe, air } = art;
    const height = MQ.VH - TOP;
    ctx.drawImage(air, 0, 500);
    ctx.drawImage(globe.canvas, 0, TOP, RIGHT, height);
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha *= pulse(time);
    ctx.drawImage(globe.fire, 0, TOP, RIGHT, height);
    ctx.restore();
  }

  function ground(ctx, time, standing) {
    planet(ctx, time);
    const { ledge } = art;
    // The ledge rests in its own shadow.
    ctx.save();
    ctx.translate(292, 712);
    ctx.scale(1, 0.16);
    glow(ctx, 0, 0, 290, "#07050b", 0.85);
    ctx.restore();
    ctx.drawImage(ledge.canvas, LEDGE.x, LEDGE.y, LEDGE.w, LEDGE.h);
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha *= pulse(time) + sin(time * 2.1 + 1) * 0.1;
    ctx.drawImage(ledge.fire, LEDGE.x, LEDGE.y, LEDGE.w, LEDGE.h);
    ctx.restore();
    if (!standing) return;
    // Mando's shadow on the ledge.
    ctx.save();
    ctx.translate(268, 602);
    ctx.scale(1, 0.1);
    glow(ctx, 0, 0, 92, "#07050b", 0.8);
    ctx.restore();
  }

  MQ.MenuArt = { ground, planet };
})(window.MQ);
