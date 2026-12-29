/*
 * The three space bosses. Hulls and weapons are painted once per damage level, then put
 * together every frame. They face -x, with 0,0 where the fight places the ship.
 */
(function (MQ) {
  const { poly, oval, line, glow, box, path, shade, alpha, rng, lerp, clamp, makeCanvas } = MQ.U;
  const { part, stamp, armor, hazard, scorch, crack } = MQ.BossKit;
  const { sin, cos, max, min, abs, atan2, floor, PI } = Math;
  const INK = MQ.INK;
  const TAU = MQ.TAU;

  const COLD = { rim: "#eaf6ff", shadow: 0.4, outline: 2.6 };
  const SMALL = { rim: "#eaf6ff", shadow: 0.35, outline: 1.8 };

  /* ---------- Shared pieces ---------- */

  // Points are written for the upper side; the lower side is their mirror image.
  function mirror(points, side) {
    if (side < 0) return points;
    const out = [];
    for (let i = points.length - 2; i >= 0; i -= 2) out.push(points[i], -points[i + 1]);
    return out;
  }

  // Small deck machinery: hatches, ducts and vents.
  function machinery(c, x, y, w, h, seed, count, color) {
    const random = rng(seed);
    for (let i = 0; i < count; i++) {
      const bw = random.range(6, 20);
      const bh = random.range(4, 9);
      const bx = random.range(x, x + w - bw);
      const by = random.range(y, y + h - bh);
      box(c, bx, by, bw, bh, 1.5, shade(color, random.range(-0.3, 0.2)), alpha(INK, 0.75), 1.2);
      line(c, bx + 1.5, by + 1.2, bx + bw - 1.5, by + 1.2, "rgba(255,255,255,0.22)", 1);
    }
  }

  // A row of lit windows. Some are dark, and more of them once the ship is damaged.
  function windows(c, x0, y0, x1, y1, count, color, seed, hurt = 0) {
    const random = rng(seed);
    for (let i = 0; i < count; i++) {
      const k = i / max(1, count - 1);
      const lit = random() > 0.12 + hurt * 0.24;
      const x = lerp(x0, x1, k);
      const y = lerp(y0, y1, k);
      box(c, x - 2.4, y - 1.6, 4.8, 3.2, 0.8, lit ? color : "#171a21", alpha(INK, 0.7), 0.9);
    }
  }

  function emblem(c, x, y, r, color, back = "#22262e") {
    oval(c, x, y, r, r, back, alpha(INK, 0.7), 1.2);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU;
      poly(c, [x + cos(a - 0.22) * r * 0.36, y + sin(a - 0.22) * r * 0.36, x + cos(a - 0.34) * r * 0.86, y + sin(a - 0.34) * r * 0.86,
        x + cos(a + 0.34) * r * 0.86, y + sin(a + 0.34) * r * 0.86, x + cos(a + 0.22) * r * 0.36, y + sin(a + 0.22) * r * 0.36], color);
    }
    oval(c, x, y, r * 0.24, r * 0.24, color);
  }

  // Torn-off plating with the ribs showing.
  function torn(c, points, seed) {
    poly(c, points, "#0d0e13", "#8a8f9a", 2.2);
    c.save();
    path(c, points);
    c.clip();
    const xs = points.filter((_, i) => !(i % 2));
    const ys = points.filter((_, i) => i % 2);
    const [x0, x1, y0, y1] = [min(...xs), max(...xs), min(...ys), max(...ys)];
    const ember = c.createRadialGradient((x0 + x1) / 2, (y0 + y1) / 2, 0, (x0 + x1) / 2, (y0 + y1) / 2, (x1 - x0) * 0.6);
    ember.addColorStop(0, "rgba(255,112,40,0.6)");
    ember.addColorStop(1, "rgba(255,80,30,0)");
    c.fillStyle = ember;
    c.fillRect(x0, y0, x1 - x0, y1 - y0);
    const random = rng(seed);
    for (let x = x0 + 5; x < x1; x += 9) line(c, x, y0, x + random.range(-3, 3), y1, "#3a3f4a", 2.6);
    line(c, x0, (y0 + y1) / 2, x1, (y0 + y1) / 2 + random.range(-3, 3), "#4b515d", 2.6);
    c.restore();
  }

  function flame(ctx, x, y, r, color, t, power) {
    if (power < 0.04) return;
    const length = r * (3.1 + sin(t * 31 + y) * 0.4 + sin(t * 17 + y * 2) * 0.3) * power;
    glow(ctx, x + r * 0.8, y, r * 3.6, color, 0.85 * power);
    poly(ctx, [x, y - r * 0.78, x + length * 0.45, y - r * 0.42, x + length, y, x + length * 0.45, y + r * 0.42, x, y + r * 0.78], alpha(color, 0.6));
    poly(ctx, [x, y - r * 0.5, x + length * 0.55, y, x, y + r * 0.5], "#fff1e0");
  }

  function nozzle(c, x, y, r) {
    armor(c, [x - r * 1.1, y - r * 0.8, x + r * 0.5, y - r * 1.12, x + r * 0.5, y + r * 1.12, x - r * 1.1, y + r * 0.8], "#39404a");
    for (let i = 0; i < 3; i++) line(c, x - r * 0.7 + i * r * 0.4, y - r * 0.8, x - r * 0.7 + i * r * 0.4, y + r * 0.8, "rgba(10,12,18,0.6)", 2);
    oval(c, x + r * 0.5, y, r * 0.32, r * 1.05, "#14171d", INK, 1.8);
  }

  // Smoke streams behind a ship under way, with a flickering fire at its root.
  function burning(ctx, x, y, t, seed, size = 1) {
    for (let i = 0; i < 5; i++) {
      const k = (t * 0.6 + i / 5 + seed) % 1;
      oval(ctx, x + k * 92 * size, y - k * 20 * size + sin(k * 6 + seed * 9) * 6, (5 + k * 13) * size, (4 + k * 11) * size, `rgba(30,28,34,${0.55 * (1 - k)})`);
    }
    glow(ctx, x, y, 26 * size, "#ff7a32", 0.6 + sin(t * 23 + seed * 20) * 0.25);
  }

  function sparks(ctx, x, y, t, seed) {
    const cycle = t * 1.6 + seed * 3.1;
    const k = cycle % 1;
    if (k > 0.3) return;
    const random = rng(floor(cycle) * 31 + floor(seed * 100) + 7);
    glow(ctx, x, y, 24, "#9fd8ff", 1 - k * 3);
    for (let i = 0; i < 5; i++) {
      const a = random() * TAU;
      const d = 8 + k * 90 * random();
      line(ctx, x + cos(a) * d * 0.5, y + sin(a) * d * 0.5, x + cos(a) * d, y + sin(a) * d, "#dff3ff", 1.6);
    }
  }

  // A shield beam, with pulses running along it.
  function energy(ctx, x0, y0, x1, y1, t, power) {
    line(ctx, x0, y0, x1, y1, `rgba(88,214,194,${0.28 * power})`, 13 + sin(t * 9 + x0) * 2);
    line(ctx, x0, y0, x1, y1, `rgba(190,255,242,${0.8 * power})`, 3);
    for (let i = 0; i < 3; i++) {
      const k = (t * 1.3 + i / 3) % 1;
      glow(ctx, lerp(x0, x1, k), lerp(y0, y1, k), 14, "#58d6c2", power * sin(k * PI));
    }
  }

  /* ---------- The core, shared by all three ---------- */

  const hexagon = (r) => Array.from({ length: 12 }, (_, i) => (i % 2 ? sin : cos)((floor(i / 2) / 6) * TAU) * r);

  const CORE = {
    frame: (r) => part(`ship core ${r}`, [-r - 16, -r - 16, r * 2 + 32, r * 2 + 32], (c) => {
      const out = hexagon(r + 11);
      const inner = hexagon(r);
      for (let i = 0; i < 6; i++) {
        const j = (i + 1) % 6;
        armor(c, [out[i * 2], out[i * 2 + 1], out[j * 2], out[j * 2 + 1], inner[j * 2], inner[j * 2 + 1], inner[i * 2], inner[i * 2 + 1]], i % 2 ? "#59626e" : "#67717d", { edge: 1.6 });
        const a = ((i + 0.5) / 6) * TAU;
        oval(c, cos(a) * (r * 0.87 + 5), sin(a) * (r * 0.87 + 5), 2.2, 2.2, "#20242b");
      }
      poly(c, inner, "#0c0e13", INK, 2);
    }, SMALL),
    shutter: (r) => part(`ship shutter ${r}`, [-6, -r * 0.6, r + 8, r * 1.2], (c) => {
      const x = cos(PI / 6) * cos(PI / 6) * r;
      armor(c, [0, 0, r * 0.88, -r * 0.5, r * 0.88, r * 0.5], "#6d7884", { edge: 1.6 });
      line(c, r * 0.35, 0, x * 0.95, 0, "rgba(14,17,23,0.65)", 3);
      line(c, r * 0.66, -r * 0.26, r * 0.66, r * 0.26, "rgba(14,17,23,0.5)", 2);
    }, { ...SMALL, outline: 0.8 }),
  };

  // Shutters slide apart when the core can be hurt.
  function drawCore(ctx, x, y, r, v) {
    const { time: t, power } = v;
    const color = v.heat > 0.5 ? "#ff4f3d" : v.shielded ? "#58d6c2" : "#ffb04d";
    const lit = power * (v.shielded ? 0.45 : 1);
    ctx.save();
    ctx.translate(x, y);
    stamp(ctx, CORE.frame(r));
    ctx.save();
    path(ctx, hexagon(r));
    ctx.clip();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU + t * (1 + v.heat * 1.6) * (power > 0.1 ? 1 : 0);
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.7, a, a + 0.5);
      ctx.strokeStyle = i % 2 ? "#4a535e" : alpha(color, 0.25 + lit * 0.7);
      ctx.lineWidth = r * 0.2;
      ctx.lineCap = "butt";
      ctx.stroke();
    }
    const beat = 1 + sin(t * (6 + v.heat * 6)) * 0.09;
    oval(ctx, 0, 0, r * 0.5, r * 0.5, lit > 0.1 ? shade(color, -0.35) : "#241c1c", INK, 2);
    if (lit > 0.05) {
      oval(ctx, 0, 0, r * 0.42 * beat, r * 0.42 * beat, alpha(color, max(0.3, lit)));
      oval(ctx, 0, 0, r * 0.24 * beat, r * 0.24 * beat, `rgba(255,255,255,${0.9 * lit})`);
    }
    const slide = v.open * r * 0.74;
    for (let i = 0; i < 6; i++) {
      const a = ((i + 0.5) / 6) * TAU;
      stamp(ctx, CORE.shutter(r), cos(a) * (slide + 1.4), sin(a) * (slide + 1.4), a);
    }
    if (v.open < 0.5) {
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * TAU;
        line(ctx, 0, 0, cos(a) * r, sin(a) * r, alpha(color, 0.75 * power * (1 - v.open)), 2);
      }
    }
    ctx.restore();
    poly(ctx, hexagon(r), null, alpha(color, 0.35 + 0.6 * power), 2.6);
    glow(ctx, 0, 0, r * 2.3, color, (v.shielded ? 0.3 : 0.7 + v.heat * 0.15) * power);
    ctx.restore();
  }

  // Beams start from these pods, which slide out to their lanes first.
  const emitter = () => part("ship emitter", [-34, -24, 74, 48], (c) => {
    armor(c, [-6, -12, 30, -9, 34, 0, 30, 9, -6, 12], "#4a515e");
    armor(c, [-28, -19, 4, -17, 10, -7, -10, -6], "#8b95a2");
    armor(c, [-10, 6, 10, 7, 4, 17, -28, 19], "#7b8592");
    line(c, 12, -4, 26, -4, "#b5303c", 3);
    oval(c, -5, 0, 5, 6, "#ff4f7d", INK, 1.6);
  }, SMALL);

  function drawEmitters(ctx, v, x) {
    for (let i = 0; i < v.lanes.length; i++) {
      const lane = v.lanes[i];
      if (lane.out <= 0.02) continue;
      const y = lane.y * lane.out;
      stamp(ctx, emitter(), x + 12 + (1 - lane.out) * 50, y);
      glow(ctx, x + 4, y, 12 + lane.out * 26, "#ff467a", lane.out);
    }
  }

  /* ---------- 1. Warden Gunship ---------- */

  const W = { hull: "#6b7580", plate: "#8b96a1", dark: "#3b434d", red: "#b8382f" };

  const WARDEN = {
    hull: (hurt) => part(`warden hull ${hurt}`, [-160, -112, 330, 224], (c) => {
      nozzle(c, 144, 0, 19);
      for (const side of [-1, 1]) {
        const at = (points) => mirror(points, side);
        nozzle(c, 122, side * 62, 15);
        // Pylon, then the gun and engine pod with its fin
        armor(c, at([14, -66, 40, -66, 92, -40, 92, -30, 0, -30]), W.dark);
        for (let i = 0; i < 4; i++) line(c, 30 + i * 13, side * 52, 24 + i * 15, side * 36, "rgba(12,15,20,0.6)", 3);
        armor(c, at([66, -82, 98, -108, 126, -108, 120, -80]), W.red);
        armor(c, at([92, -84, 106, -102, 118, -102, 113, -82]), shade(W.red, -0.35));
        armor(c, at([-28, -68, -6, -84, 40, -88, 118, -84, 122, -44, 40, -40, -10, -42, -28, -56]), W.hull);
        armor(c, at([-24, -67, -4, -82, 36, -85, 30, -64, -20, -61]), W.plate, { bolts: at([-6, -76, 26, -79]) });
        armor(c, at([48, -85, 112, -82, 114, -66, 42, -64]), W.plate, { bolts: at([54, -79, 106, -77]) });
        poly(c, at([40, -62, 114, -64, 115, -56, 38, -54]), W.red, alpha(INK, 0.7), 1.2);
        for (let i = 0; i < 4; i++) line(c, 62 + i * 11, side * 52, 66 + i * 11, side * 45, "#1b2027", 3.4);
        oval(c, -26, side * 62, 4, 8, "#12151a", INK, 1.6);
      }
      // Reactor block at the back, with cooling vents
      armor(c, [84, -44, 128, -36, 142, -20, 142, 20, 128, 36, 84, 42], W.dark, { bolts: [92, -36, 92, 34, 132, -18, 132, 18] });
      armor(c, [-148, -20, -112, -41, -36, -54, 88, -49, 100, -28, 102, 28, 88, 46, -46, 50, -118, 38, -148, 18], shade(W.hull, -0.12));
      // Bow: two armored jaws around the main gun
      armor(c, [-150, -10, -150, -19, -112, -42, -36, -55, -26, -32, -78, -34, -104, -11], W.plate, { bolts: [-104, -32, -48, -47] });
      armor(c, [-150, 9, -104, 11, -80, 34, -30, 32, -44, 50, -112, 39, -150, 18], shade(W.plate, -0.1), { bolts: [-108, 28, -52, 42] });
      poly(c, [-134, -28, -112, -41, -84, -47, -82, -40, -108, -33, -128, -22], W.red, alpha(INK, 0.7), 1.2);
      // Cockpit visor
      poly(c, [-122, -22, -100, -31, -72, -36, -74, -29, -98, -23, -112, -15], "#0a0c10", INK, 1.8);
      line(c, -115, -20.5, -78, -32.5, "#ff6a5a", 2.2);
      // Spine and flank
      armor(c, [-14, -52, 30, -52, 24, -22, -12, -22], W.plate, { bolts: [-8, -46, 20, -46, 18, -28] });
      armor(c, [34, -51, 82, -48, 84, -22, 30, -22], W.hull, { bolts: [76, -42] });
      armor(c, [-6, 24, 82, 24, 80, 44, -14, 47], W.hull, { bolts: [4, 30, 74, 30] });
      poly(c, [-10, -18, 86, -18, 88, 20, -8, 20], "#262c34", INK, 1.6);
      machinery(c, 0, -14, 34, 30, 5, 9, "#515b66");
      emblem(c, 56, -37, 11, "#d5dde4", W.dark);
      c.font = `800 11px ${MQ.FONT}`;
      c.fillStyle = "#20252c";
      c.textAlign = "center";
      c.fillText("W-04", 36, 38);
      for (let i = 0; i < 6; i++) box(c, 42 + i * 7.4, -13, 4.6, 28, 1.5, "#0e1116", "#59636f", 1);
      // Housing for the bomb bay
      armor(c, [-132, 34, -58, 40, -60, 57, -130, 57], W.dark);
      hazard(c, [-128, 37, -62, 42, -62, 47, -128, 43], 10);

      if (hurt) {
        scorch(c, 8, -38, 14, 3);
        scorch(c, 78, -70, 13, 5);
        scorch(c, -126, 24, 8, 9);
        crack(c, [-60, -52, -52, -42, -58, -37, -46, -33], 2);
        crack(c, [22, 28, 30, 36, 26, 40, 34, 45], 2);
      }
      if (hurt > 1) {
        torn(c, [44, 66, 62, 60, 84, 64, 104, 60, 100, 82, 74, 86, 50, 82], 6);
        torn(c, [34, -48, 50, -44, 62, -49, 74, -44, 70, -26, 52, -23, 38, -28], 8);
        scorch(c, -8, 38, 15, 14);
        scorch(c, -112, -34, 10, 16);
        crack(c, [-144, 12, -132, 18, -128, 13, -114, 22, -108, 18], 2.2);
        c.save();
        c.globalCompositeOperation = "destination-out";
        poly(c, [94, -112, 130, -112, 128, -92, 116, -97, 108, -90, 102, -98], "#000");
        c.restore();
      }
    }, COLD),

    cannon: () => part("warden cannon", [-206, -20, 122, 40], (c) => {
      armor(c, [-150, -9, -92, -12, -92, 12, -150, 9], "#39404a");
      armor(c, [-196, -7, -146, -7, -146, 7, -196, 7], "#59636f");
      for (let i = 0; i < 4; i++) armor(c, [-184 + i * 13, -10, -177 + i * 13, -10, -177 + i * 13, 10, -184 + i * 13, 10], "#7d8894", { edge: 1.4 });
      armor(c, [-202, -11, -190, -13, -190, 13, -202, 11], "#2e343d");
      oval(c, -200, 0, 3, 7, "#0b0d11", INK, 1.4);
    }, SMALL),

    guns: () => part("warden guns", [-70, -14, 48, 28], (c) => {
      for (const y of [-5, 5]) {
        armor(c, [-62, y - 3, -26, y - 3, -26, y + 3, -62, y + 3], "#59636f", { edge: 1.4 });
        armor(c, [-65, y - 4.4, -55, y - 4.4, -55, y + 4.4, -65, y + 4.4], "#2e343d", { edge: 1.2 });
      }
      armor(c, [-44, -9, -26, -10, -26, 10, -44, 9], "#434c56");
    }, SMALL),

    door: () => part("warden bay door", [-4, -6, 42, 14], (c) => {
      armor(c, [0, -3, 34, -3, 34, 4, 0, 4], "#7d8894", { edge: 1.4, bolts: [5, 0.5, 29, 0.5] });
      line(c, 11, 0.5, 23, 0.5, W.red, 3);
    }, SMALL),
  };

  function warden(ctx, v) {
    const { time: t, hurt, power, heat, bays } = v;
    flame(ctx, 152, 0, 17, "#ff8a5c", t, power);
    flame(ctx, 128, -62, 14, "#ff8a5c", t, power);
    // One engine sputters once the ship is badly hurt.
    flame(ctx, 128, 62, 14, "#ff8a5c", t, power * (hurt > 1 ? (sin(t * 19) + sin(t * 7.3) > 0 ? 0.75 : 0.15) : 1));

    const recoil = v.kick * 9;
    stamp(ctx, WARDEN.guns(), recoil * 0.7, -60);
    stamp(ctx, WARDEN.guns(), recoil * 0.7, 60);
    stamp(ctx, WARDEN.cannon(), recoil, 0);
    // Bombs hang in the bay, behind its doors.
    if (bays > 0.03) {
      box(ctx, -126, 50, 62, 8, 2, "#07080b");
      for (let i = 0; i < 3; i++) {
        const y = 48 + bays * 11;
        oval(ctx, -113 + i * 18, y, 7.5, 8.5, "#2b302c", INK, 2);
        oval(ctx, -113 + i * 18, y + 3, 3, 3, (t * 4 + i) % 2 < 1 ? "#ffb04d" : "#8a4a1c");
      }
      glow(ctx, -95, 58, 44 * bays, "#ff9b38", 0.6 * power);
    }
    stamp(ctx, WARDEN.hull(hurt));
    if (v.flash) brighten(ctx, WARDEN.hull(hurt));
    stamp(ctx, WARDEN.door(), -128, 56, bays * 1.9);
    ctx.save();
    ctx.translate(-62, 56);
    ctx.scale(-1, 1);
    stamp(ctx, WARDEN.door(), 0, 0, bays * 1.9);
    ctx.restore();

    // Vents: a faint red at rest, white-hot in overdrive.
    const hot = (0.18 + heat * (0.75 + sin(t * 11) * 0.15)) * power;
    for (let i = 0; i < 6; i++) box(ctx, 43 + i * 7.4, -12, 2.6, 26, 1, alpha(heat > 0.5 ? "#ffcf8a" : "#ff5a3c", hot));
    if (heat > 0.05) glow(ctx, 62, 1, 74, "#ff5a2c", heat * power * (0.8 + sin(t * 11) * 0.2));
    glow(ctx, -98, -27, 24, "#ff5348", 0.55 * power);
    for (const [x, y, k] of [[118, -104, 0], [118, 104, 1.6]]) {
      if (y < 0 && hurt > 1) continue;
      if ((t * 1.1 + k) % 2 < 1) glow(ctx, x, y, 13, "#ff5348", power);
    }

    drawCore(ctx, -60, 0, 26, v);
    if (hurt) {
      burning(ctx, 78, -70, t, 0.2, 0.9);
      sparks(ctx, 8, -38, t, 0.4);
    }
    if (hurt > 1) {
      burning(ctx, 74, 74, t, 0.55, 1.25);
      sparks(ctx, 54, -36, t, 0.8);
      sparks(ctx, -112, -34, t, 0.1);
    }
  }

  // A hit flashes the hull without a second painted copy of it.
  function brighten(ctx, p) {
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha *= 0.55;
    stamp(ctx, p);
    ctx.restore();
  }

  /* ---------- 2. Orbital Bastion ---------- */

  const B = { hull: "#66747e", plate: "#8a9aa3", dark: "#36424a", teal: "#58d6c2" };
  const RING_X = 180;
  const RING_Y = 195;

  const BASTION = {
    ring: (hurt) => part(`bastion ring ${hurt}`, [-216, -232, 432, 464], (c) => {
      const count = 32;
      const at = (a, d) => [cos(a) * (RING_X + d), sin(a) * (RING_Y + d)];
      const missing = hurt > 1 ? [5, 6, 19, 20, 21, 28] : hurt ? [20] : [];
      // Trusses from the hub to the ring
      for (let i = 0; i < 4; i++) {
        const a = PI / 4 + (i / 4) * TAU;
        const [nx, ny] = [-sin(a), cos(a)];
        const [x0, y0, x1, y1] = [cos(a) * 80, sin(a) * 80, ...at(a, -10)];
        for (const s of [-9, 9]) line(c, x0 + nx * s, y0 + ny * s, x1 + nx * s, y1 + ny * s, INK, 7);
        for (let k = 0; k < 6; k++) {
          const [p, q] = [k / 6, (k + 1) / 6];
          const s = k % 2 ? 9 : -9;
          line(c, lerp(x0, x1, p) + nx * s, lerp(y0, y1, p) + ny * s, lerp(x0, x1, q) - nx * s, lerp(y0, y1, q) - ny * s, "#4b5963", 3.4);
        }
        for (const s of [-9, 9]) line(c, x0 + nx * s, y0 + ny * s, x1 + nx * s, y1 + ny * s, B.hull, 3.6);
      }
      for (let i = 0; i < count; i++) {
        const [a0, a1] = [(i / count) * TAU, ((i + 1) / count) * TAU];
        const mid = (a0 + a1) / 2;
        const quad = (d0, d1, inset = 0) => [...at(a0 + inset, d1), ...at(a1 - inset, d1), ...at(a1 - inset, d0), ...at(a0 + inset, d0)];
        if (missing.includes(i)) {
          // Only the inner frame is left, bent and scorched.
          if (hurt > 1 && (i === 20 || i === 6)) continue;
          poly(c, quad(-7, 5, 0.02), "#17191f", INK, 1.6);
          for (let k = 0; k < 3; k++) {
            const a = lerp(a0, a1, 0.2 + k * 0.3);
            line(c, ...at(a, -12), ...at(a + 0.03, 13 - k * 4), "#4a4146", 3);
          }
          continue;
        }
        const tone = shade(i % 4 === 0 ? B.plate : B.hull, -sin(mid) * 0.16 + (i % 2) * 0.05);
        poly(c, quad(-16, 17), tone, INK, 1.8);
        poly(c, quad(5, 17, 0.012), shade(tone, 0.2));
        poly(c, quad(-16, -9, 0.012), shade(tone, -0.4));
        if (i % 4 === 0) {
          poly(c, quad(-19, 21, 0.03), shade(B.plate, -sin(mid) * 0.2), INK, 1.8);
          poly(c, quad(-6, 8, 0.06), B.dark, INK, 1.2);
          oval(c, ...at(mid, 1), 4, 4, B.teal);
        } else {
          for (let k = 0; k < 3; k++) {
            const [x, y] = at(lerp(a0, a1, 0.25 + k * 0.25), -2);
            oval(c, x, y, 2.1, 2.1, (i * 7 + k * 5) % 11 > 1 + hurt * 3 ? "#c9fff3" : "#1a2126");
          }
        }
      }
      if (hurt) {
        scorch(c, ...at(2.55, 0), 15, 4);
        scorch(c, ...at(5.6, 0), 14, 8);
      }
      if (hurt > 1) {
        scorch(c, ...at(0.75, 2), 15, 12);
        scorch(c, ...at(4.55, 0), 16, 15);
      }
    }, COLD),

    hub: (hurt) => part(`bastion hub ${hurt}`, [-140, -152, 280, 304], (c) => {
      // Command spire above, docking spire below
      line(c, 0, -118, 0, -148, INK, 5);
      line(c, 0, -118, 0, -148, B.plate, 2.2);
      line(c, 12, -112, 12, -132, INK, 4);
      line(c, 12, -112, 12, -132, B.plate, 1.8);
      armor(c, [-22, -84, -17, -112, -8, -122, 12, -122, 20, -112, 24, -84], B.plate, { bolts: [-13, -92, 15, -92] });
      windows(c, -11, -107, 14, -107, 5, "#c9fff3", 4, hurt);
      windows(c, -13, -100, 16, -100, 6, "#c9fff3", 9, hurt);
      armor(c, [-26, 82, 26, 82, 16, 122, 9, 140, -9, 140, -16, 122], B.dark);
      armor(c, [-20, 98, 20, 98, 16, 110, -16, 110], B.hull);
      hazard(c, [-13, 122, 13, 122, 10, 130, -10, 130], 9);
      // Turret arms
      for (let i = 0; i < 8; i++) {
        const a = ((i + 0.5) / 8) * TAU;
        line(c, cos(a) * 70, sin(a) * 70, cos(a) * 110, sin(a) * 110, INK, 22);
        line(c, cos(a) * 70, sin(a) * 70, cos(a) * 110, sin(a) * 110, B.dark, 17);
        line(c, cos(a) * 88 - sin(a) * 5, sin(a) * 88 + cos(a) * 5, cos(a) * 108 - sin(a) * 5, sin(a) * 108 + cos(a) * 5, "#5a6972", 3);
        oval(c, cos(a) * 112, sin(a) * 112, 15, 15, B.hull, INK, 2);
      }
      // Side bays
      armor(c, [80, -26, 118, -20, 122, 20, 80, 26], B.hull, { bolts: [88, -18, 88, 18] });
      box(c, 94, -11, 22, 22, 3, "#0d1215", INK, 1.6);
      line(c, 98, -5, 112, -5, B.teal, 2);
      line(c, 98, 5, 112, 5, B.teal, 2);
      // Hull: heavy outer plates around a recessed dish
      oval(c, 0, 0, 92, 92, B.dark, INK, 2);
      for (let i = 0; i < 12; i++) {
        const [a0, a1] = [(i / 12) * TAU + 0.02, ((i + 1) / 12) * TAU - 0.02];
        const tone = shade(i % 3 ? B.hull : B.plate, -sin((a0 + a1) / 2) * 0.24);
        c.beginPath();
        c.arc(0, 0, 91, a0, a1);
        c.arc(0, 0, 67, a1, a0, true);
        c.closePath();
        c.fillStyle = tone;
        c.fill();
        c.strokeStyle = INK;
        c.lineWidth = 1.8;
        c.stroke();
        c.beginPath();
        c.arc(0, 0, 88.5, a0 + 0.03, a1 - 0.03);
        c.strokeStyle = "rgba(255,255,255,0.3)";
        c.lineWidth = 1.8;
        c.stroke();
        const a = (a0 + a1) / 2;
        if (i % 3 === 0) emblem(c, cos(a) * 79, sin(a) * 79, 8, "#d8ece8", B.dark);
        else for (let k = -2; k <= 2; k++) {
          const w = a + k * 0.075;
          box(c, cos(w) * 78 - 2, sin(w) * 78 - 2, 4, 4, 1, (i * 3 + k + 9) % 7 > hurt ? "#c9fff3" : "#1a2126");
        }
      }
      oval(c, 0, 0, 66, 66, "#1c242a", INK, 2.4);
      for (let i = 0; i < 24; i++) {
        const a = (i / 24) * TAU;
        line(c, cos(a) * 50, sin(a) * 50, cos(a) * 62, sin(a) * 62, i % 2 ? "#46545d" : "#5f707a", 5, "butt");
      }
      c.beginPath();
      c.arc(0, 0, 56, 0, TAU);
      c.strokeStyle = "rgba(10,14,18,0.55)";
      c.lineWidth = 3;
      c.stroke();
      if (hurt) {
        scorch(c, 52, -58, 13, 3);
        scorch(c, -66, 44, 12, 6);
        crack(c, [30, 84, 36, 74, 28, 68, 38, 58], 2.2);
      }
      if (hurt > 1) {
        torn(c, [22, -86, 44, -82, 62, -66, 52, -52, 34, -60, 18, -66], 5);
        torn(c, [-88, 14, -72, 18, -66, 36, -54, 50, -66, 64, -84, 40], 9);
        scorch(c, 70, 34, 15, 12);
        scorch(c, 2, 76, 11, 17);
        crack(c, [-60, -66, -48, -56, -54, -48, -40, -40, -44, -32], 2.6);
      }
    }, COLD),

    lance: () => part("bastion lance", [-136, -24, 88, 48], (c) => {
      armor(c, [-98, -18, -56, -21, -56, 21, -98, 18], "#4a5761", { bolts: [-90, -11, -90, 11, -64, -13, -64, 13] });
      armor(c, [-124, -8, -92, -8, -92, 8, -124, 8], "#6c7b85");
      for (let i = 0; i < 2; i++) armor(c, [-116 + i * 12, -11, -109 + i * 12, -11, -109 + i * 12, 11, -116 + i * 12, 11], B.plate, { edge: 1.4 });
      armor(c, [-132, -12, -120, -14, -120, 14, -132, 12], "#2c343b");
      oval(c, -130, 0, 3, 7.5, "#0b0e11", INK, 1.4);
    }, SMALL),

    turret: () => part("bastion turret", [-32, -16, 50, 32], (c) => {
      for (const y of [-4, 4]) armor(c, [-26, y - 2.4, -4, y - 2.4, -4, y + 2.4, -26, y + 2.4], "#39444c", { edge: 1.2 });
      armor(c, [-9, -9, 5, -11, 12, -5, 12, 5, 5, 11, -9, 9], B.plate);
      oval(c, 1, 0, 3.4, 3.4, "#ff5348", INK, 1.2);
    }, SMALL),

    generator: (hurt) => part(`bastion generator ${hurt}`, [-46, -46, 92, 92], (c) => {
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * TAU;
        c.save();
        c.rotate(a);
        // Claws and cooling fins on the corners
        armor(c, [22, -9, 36, -13, 42, -5, 36, 0, 42, 5, 36, 13, 22, 9], B.dark);
        armor(c, [6, -26, 26, -6, 26, 6, 6, 26, 12, 6, 12, -6], i === 3 ? shade(B.plate, 0.1) : i === 1 ? B.hull : B.plate);
        line(c, 14, -11, 21, -4, "rgba(14,18,22,0.6)", 2);
        line(c, 14, 11, 21, 4, "rgba(14,18,22,0.6)", 2);
        c.restore();
      }
      poly(c, [-20, 0, 0, -20, 20, 0, 0, 20], "#10201f", INK, 2.4);
      if (hurt) {
        scorch(c, 18, -14, 9, 3);
        crack(c, [-28, 10, -20, 14, -22, 20, -12, 24], 2);
      }
    }, SMALL),

    wreck: () => part("bastion wreck", [-60, -50, 112, 100], (c) => {
      c.save();
      c.translate(-9, 5);
      c.rotate(-0.35);
      armor(c, [-30, 0, -8, -24, -3, -12, -8, -4, 0, 4, -6, 12, -2, 24, -14, 18], shade(B.hull, -0.3));
      armor(c, [-42, -5, -30, -11, -24, 0, -30, 10, -40, 6], B.dark);
      c.restore();
      c.save();
      c.translate(11, -4);
      c.rotate(0.4);
      armor(c, [4, -25, 26, -2, 14, 14, 8, 24, 2, 14, 9, 5, 0, -4, 7, -13], shade(B.plate, -0.35));
      c.restore();
      for (const [x0, y0, x1, y1] of [[-6, -8, 4, 2], [-4, 6, 8, 12], [2, -14, 10, -6]]) line(c, x0, y0, x1, y1, "#2a2024", 3);
      scorch(c, 2, 2, 12, 21);
    }, SMALL),
  };

  function bastion(ctx, v) {
    const { time: t, hurt, power, heat } = v;
    stamp(ctx, BASTION.ring(hurt));
    for (let i = 0; i < 8; i++) {
      if (hurt && (i * 5) % 8 < hurt * 2) continue;
      const a = (i / 8) * TAU + PI / 32;
      glow(ctx, cos(a) * (RING_X + 1), sin(a) * (RING_Y + 1), 15, heat > 0.5 ? "#ff5348" : B.teal, (0.55 + sin(t * 3 - i * 0.8) * 0.4) * power);
    }

    // Energy runs from each generator into the hub.
    for (const s of v.systems) {
      if (!s.alive) continue;
      const a = atan2(s.y, s.x);
      const [x0, y0, x1, y1] = [s.x - cos(a) * 22, s.y - sin(a) * 22, cos(a) * 92, sin(a) * 92];
      energy(ctx, x0, y0, x1, y1, t, power);
    }

    drawEmitters(ctx, v, -80);
    stamp(ctx, BASTION.lance(), v.kick * 9, 0);
    stamp(ctx, BASTION.hub(hurt));
    if (v.flash) brighten(ctx, BASTION.hub(hurt));
    for (let i = 0; i < 8; i++) {
      const a = ((i + 0.5) / 8) * TAU;
      const [x, y] = [cos(a) * 112, sin(a) * 112];
      const dead = power < 0.1 || (hurt && i === 3) || (hurt > 1 && (i === 0 || i === 6));
      stamp(ctx, BASTION.turret(), x, y, dead ? 0.5 - i : atan2(y - v.aimY, x - v.aimX));
      if (!dead) glow(ctx, x, y, 12, "#ff5348", 0.5 * power);
    }
    if ((t * 0.9) % 1 < 0.5) glow(ctx, 0, -148, 15, "#ff5348", power);
    if (heat > 0.05) {
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * TAU + PI / 12;
        line(ctx, cos(a) * 49, sin(a) * 49, cos(a) * 63, sin(a) * 63, alpha("#ff6a3c", heat * power * (0.6 + sin(t * 10 + i * 2) * 0.35)), 4);
      }
      glow(ctx, 0, 0, 128, "#ff4f2c", heat * power * 0.5);
    }

    for (const s of v.systems) {
      if (!s.alive) {
        stamp(ctx, BASTION.wreck(), s.x, s.y);
        glow(ctx, s.x, s.y, 26, "#ff7a32", 0.35 + sin(t * 12 + s.x) * 0.15);
        sparks(ctx, s.x, s.y, t, s.seed);
        continue;
      }
      stamp(ctx, BASTION.generator(s.hurt ? 1 : 0), s.x, s.y);
      const color = s.flash ? "#ffffff" : B.teal;
      const beat = 11 + sin(t * 5 + s.seed * 9) * 1.5;
      poly(ctx, [s.x - beat, s.y, s.x, s.y - beat, s.x + beat, s.y, s.x, s.y + beat], alpha(color, 0.4 + 0.6 * power));
      poly(ctx, [s.x - 5, s.y, s.x, s.y - 5, s.x + 5, s.y, s.x, s.y + 5], "#ffffff");
      glow(ctx, s.x, s.y, 44, color, 0.7 * power);
      if (s.hurt) sparks(ctx, s.x + 14, s.y - 10, t, s.seed);
    }

    drawCore(ctx, 0, 0, 40, v);
    if (hurt) burning(ctx, 54, -58, t, 0.3, 1);
    if (hurt > 1) {
      burning(ctx, -70, 42, t, 0.7, 1.2);
      burning(ctx, 70, 34, t, 0.1, 1);
      sparks(ctx, 40, -70, t, 0.5);
      sparks(ctx, 0, 76, t, 0.9);
    }
  }

  /* ---------- 3. Gideon's command ship ---------- */

  const C = { hull: "#59607a", plate: "#7b839c", dark: "#2d3142", red: "#b02c3a", violet: "#c26bff" };

  const COMMAND = {
    hull: (hurt) => part(`command hull ${hurt}`, [-160, -248, 432, 496], (c) => {
      for (const side of [-1, 1]) {
        const at = (points) => mirror(points, side);
        nozzle(c, 238, side * 190, 22);
        nozzle(c, 244, side * 62, 24);
        // Trusses between the hull and the booms
        armor(c, at([44, -172, 196, -172, 206, -108, 30, -124]), C.dark);
        for (let i = 0; i < 6; i++) {
          const x = 52 + i * 24;
          line(c, x, side * 164, x + 20, side * 124, "#4d546b", 5);
          line(c, x + 20, side * 164, x, side * 124, "#3d4358", 5);
        }
        // Weapon boom
        armor(c, at([-72, -186, -58, -214, 20, -230, 226, -224, 238, -196, 232, -164, 110, -156, -30, -160, -66, -172]), C.hull);
        armor(c, at([10, -227, 90, -228, 84, -204, 4, -202]), C.plate, { bolts: at([18, -221, 82, -221]) });
        armor(c, at([98, -228, 222, -222, 226, -200, 92, -204]), C.plate, { bolts: at([106, -221, 214, -215]) });
        poly(c, at([10, -198, 230, -196, 231, -188, 8, -190]), C.red, alpha(INK, 0.7), 1.2);
        windows(c, 16, side * 180, 224, side * 178, 20, "#d9ecff", 31 + side, hurt);
        machinery(c, 20, side < 0 ? -174 : 162, 190, 12, 44 + side, 15, "#5a627c");
        armor(c, at([130, -240, 176, -240, 184, -226, 122, -226]), C.dark);
        line(c, 152, side * 240, 160, side * 246, C.plate, 3);
      }

      // Main hull, with the bow cut open around the core
      armor(c, [-146, -44, -112, -130, 16, -154, 226, -124, 242, 0, 226, 124, 16, 154, -112, 130, -146, 44, -66, 34, -66, -34], C.hull);
      for (const side of [-1, 1]) {
        const at = (points) => mirror(points, side);
        // Bow jaws in stepped plates
        armor(c, at([-142, -46, -110, -127, -44, -139, -20, -84, -34, -48, -64, -38]), C.plate, { bolts: at([-134, -54, -56, -128, -34, -84]) });
        poly(c, at([-98, -129, -80, -133, -52, -45, -70, -41]), C.red, alpha(INK, 0.7), 1.2);
        armor(c, at([-6, -146, 14, -150, 116, -136, 104, -92, 0, -84, -14, -100]), C.plate, { bolts: at([4, -138, 104, -126, 94, -98]) });
        armor(c, at([122, -135, 222, -121, 230, -62, 196, -52, 112, -90]), shade(C.hull, 0.1), { bolts: at([130, -126, 214, -112, 220, -66]) });
        armor(c, at([-20, -78, 100, -85, 128, -64, 70, -50, -26, -44]), shade(C.hull, -0.12));
        // Long rows of cabins
        windows(c, -4, side * 126, 100, side * 118, 13, "#d9ecff", 61 + side, hurt);
        windows(c, 6, side * 116, 96, side * 108, 11, "#d9ecff", 71 + side, hurt);
        windows(c, 134, side * 112, 214, side * 100, 10, "#d9ecff", 81 + side, hurt);
        windows(c, 128, side * 96, 214, side * 88, 11, C.violet, 91 + side, hurt);
        windows(c, -14, side * 66, 84, side * 71, 14, "#d9ecff", 95 + side, hurt);
        for (let i = 0; i < 4; i++) line(c, 146 + i * 14, side * 80, 152 + i * 14, side * 68, "#23273a", 5);
      }
      // Central trench
      poly(c, [-34, -40, 62, -46, 82, -36, 82, 36, 62, 46, -34, 40, -48, 0], "#1a1d2a", INK, 2);
      machinery(c, -28, -34, 96, 26, 21, 20, "#474e66");
      machinery(c, -28, 10, 96, 26, 27, 20, "#40465d");
      box(c, -40, -7, 122, 14, 3, "#0e1018", INK, 1.6);
      // Cavity behind the core
      oval(c, -80, 0, 47, 47, "#12141e", INK, 2.4);
      for (let i = 0; i < 18; i++) {
        const a = (i / 18) * TAU;
        line(c, -80 + cos(a) * 38, sin(a) * 38, -80 + cos(a) * 45, sin(a) * 45, "#3c425a", 4, "butt");
      }
      // The bridge: a stepped citadel looking forward over the bow
      poly(c, [66, -46, 100, -58, 186, -52, 214, -20, 218, 26, 192, 60, 104, 66, 70, 52], "rgba(8,8,16,0.5)");
      armor(c, [62, -40, 98, -56, 180, -50, 208, -18, 208, 18, 180, 50, 98, 56, 62, 40], C.dark);
      armor(c, [70, -34, 102, -48, 174, -43, 198, -15, 198, 15, 174, 43, 102, 48, 70, 34], C.plate, { bolts: [78, -32, 78, 32, 170, -36, 170, 36, 190, 0] });
      armor(c, [88, -24, 112, -34, 156, -30, 174, 0, 156, 30, 112, 34, 88, 24], C.hull);
      poly(c, [79, -26, 91, -31, 91, 31, 79, 26], "#0a0b12", INK, 1.8);
      emblem(c, 134, 0, 17, C.red, "#1c1f2c");
      for (const y of [-40, 40]) {
        line(c, 150, y, 172, y * 1.5, INK, 6);
        line(c, 150, y, 172, y * 1.5, C.plate, 2.6);
      }

      if (hurt) {
        scorch(c, 44, -110, 17, 3);
        scorch(c, 150, 100, 16, 6);
        scorch(c, 60, -212, 14, 9);
        scorch(c, -50, 110, 13, 12);
        crack(c, [-128, -70, -116, -78, -120, -88, -106, -98], 2.4);
      }
      if (hurt > 1) {
        torn(c, [6, 92, 34, 88, 62, 94, 92, 90, 84, 124, 54, 132, 30, 126, 10, 136], 5);
        torn(c, [130, -122, 156, -116, 178, -119, 204, -108, 196, -84, 166, -88, 140, -98], 9);
        torn(c, [84, 208, 112, 202, 140, 210, 168, 204, 160, 222, 122, 226, 92, 224], 14);
        scorch(c, 130, 30, 17, 15);
        scorch(c, -42, -112, 15, 18);
        scorch(c, 30, 60, 13, 23);
        crack(c, [96, 40, 106, 26, 100, 18, 114, 6], 2.6);
        crack(c, [-122, 64, -108, 72, -112, 84, -96, 92, -98, 104], 2.6);
      }
    }, COLD),

    mount: () => part("command mount", [-40, -36, 84, 72], (c) => {
      armor(c, [-26, -24, 24, -28, 36, -14, 36, 14, 24, 28, -26, 24, -34, 0], C.dark, { bolts: [-20, -17, -20, 17, 26, -16, 26, 16] });
      oval(c, 4, 0, 22, 22, "#1a1d29", "#4a5168", 2.4);
    }, SMALL),

    heavy: () => part("command heavy", [-72, -28, 108, 56], (c) => {
      for (const y of [-9, 9]) {
        armor(c, [-58, y - 4, -12, y - 5, -12, y + 5, -58, y + 4], "#59607a", { edge: 1.6 });
        armor(c, [-66, y - 6, -54, y - 6, -54, y + 6, -66, y + 6], "#2d3142", { edge: 1.4 });
        line(c, -44, y - 4, -44, y + 4, "#23273a", 3);
        line(c, -34, y - 4, -34, y + 4, "#23273a", 3);
      }
      armor(c, [-22, -19, 8, -22, 26, -12, 28, 12, 8, 22, -22, 19], C.plate, { bolts: [-14, -13, -14, 13, 20, 0] });
      poly(c, [-4, -21, 6, -21.5, 6, 21.5, -4, 20.5], C.red, alpha(INK, 0.6), 1.2);
    }, SMALL),

    launcher: () => part("command launcher", [-50, -38, 92, 76], (c) => {
      armor(c, [-34, -28, 24, -31, 34, -16, 34, 16, 24, 31, -34, 28], C.dark);
      armor(c, [-42, -26, 14, -26, 14, 26, -42, 26], C.plate, { bolts: [8, -20, 8, 20] });
      for (let i = 0; i < 3; i++) {
        for (const x of [-30, -12]) {
          oval(c, x, -16 + i * 16, 7.4, 7.4, "#0d0e15", INK, 1.8);
          oval(c, x - 1, -16 + i * 16, 4.4, 4.4, "#ff6a3d");
          oval(c, x - 2, -17 + i * 16, 1.8, 1.8, "#ffd9b8");
        }
      }
      hazard(c, [-2, -26, 5, -26, 5, 26, -2, 26], 9);
    }, SMALL),

    lance: () => part("command lance", [-66, -38, 108, 76], (c) => {
      armor(c, [-20, -27, 24, -31, 34, -16, 34, 16, 24, 31, -20, 27, -28, 0], C.dark, { bolts: [16, -22, 16, 22] });
      armor(c, [-54, -16, 18, -20, 24, -8, -54, -6], C.plate);
      armor(c, [-54, 6, 24, 8, 18, 20, -54, 16], shade(C.plate, -0.1));
      for (let i = 0; i < 4; i++) armor(c, [-44 + i * 14, -19, -37 + i * 14, -19, -37 + i * 14, 19, -44 + i * 14, 19], C.red, { edge: 1.4 });
      line(c, -54, 0, 14, 0, "#0d0e15", 9, "butt");
    }, SMALL),

    wreck: (id) => part(`command wreck ${id}`, [-66, -42, 112, 84], (c) => {
      const random = rng(id.length * 13 + 5);
      armor(c, [-24, -20, -8, -29, 2, -20, 14, -28, 28, -14, 24, 2, 34, 14, 16, 27, 2, 20, -12, 27, -28, 12, -20, 0], shade(C.dark, 0.1));
      if (id !== "missile") {
        c.save();
        c.rotate(id === "upper" ? 0.55 : -0.5);
        armor(c, [-46, -6, -8, -7, -8, 5, -34, 4, -38, 8], shade(C.hull, -0.25), { edge: 1.4 });
        c.restore();
      } else {
        for (const [x, y] of [[-20, -10], [-16, 10]]) oval(c, x, y, 8, 8, "#0b0b10", "#6b5a58", 2);
      }
      for (let i = 0; i < 5; i++) line(c, random.range(-14, 10), random.range(-12, 12), random.range(-24, 26), random.range(-22, 22), "#6a5a5c", 2.4);
      scorch(c, 2, 0, 17, id.length * 7);
    }, SMALL),
  };

  function command(ctx, v) {
    const { time: t, hurt, power, heat } = v;
    for (const y of [-190, 190]) flame(ctx, 250, y, 21, "#b98cff", t, power);
    for (const y of [-62, 62]) flame(ctx, 256, y, 23, "#b98cff", t, power);
    stamp(ctx, COMMAND.hull(hurt));
    if (v.flash) brighten(ctx, COMMAND.hull(hurt));

    // Bridge windows and the power line feeding the core
    const tone = heat > 0.5 ? "#ff5348" : C.violet;
    poly(ctx, [82, -22, 88, -25, 88, 25, 82, 22], alpha(tone, 0.85 * power));
    glow(ctx, 84, 0, 46, tone, 0.6 * power);
    line(ctx, -36, 0, 76, 0, alpha(tone, 0.35 * power), 7);
    for (let i = 0; i < 5; i++) {
      const k = (t * 0.9 + i / 5) % 1;
      glow(ctx, lerp(76, -40, k), 0, 13, tone, sin(k * PI) * power);
    }
    for (const [x, y, k] of [[160, -244, 0], [160, 244, 1], [172, -60, 0.5], [172, 60, 1.5]]) if ((t + k) % 2 < 1) glow(ctx, x, y, 15, "#ff5348", power);

    drawEmitters(ctx, v, -90);
    for (const s of v.systems) {
      if (!s.alive) {
        stamp(ctx, COMMAND.wreck(s.id), s.x, s.y);
        burning(ctx, s.x + 4, s.y, t, s.seed, 0.8);
        sparks(ctx, s.x, s.y, t, s.seed);
        continue;
      }
      const color = s.flash ? "#ffffff" : s.id === "missile" ? "#ff6a3d" : "#ff4f7d";
      if (s.id === "missile") {
        stamp(ctx, COMMAND.launcher(), s.x, s.y);
        glow(ctx, s.x - 21, s.y, 38, color, (0.4 + sin(t * 4) * 0.15) * power);
      } else if (s.id === "lance") {
        stamp(ctx, COMMAND.lance(), s.x, s.y);
        line(ctx, s.x - 52, s.y, s.x + 12, s.y, alpha(color, 0.75 * power), 4);
        glow(ctx, s.x - 50, s.y, 32, color, (0.6 + sin(t * 7) * 0.2) * power);
      } else {
        stamp(ctx, COMMAND.mount(), s.x, s.y);
        const a = clamp(atan2(s.y - v.aimY, s.x - v.aimX), -0.7, 0.7);
        stamp(ctx, COMMAND.heavy(), s.x + 4 + v.kick * 5, s.y, power > 0.1 ? a : 0.3);
        oval(ctx, s.x + 12, s.y, 6, 6, alpha(color, 0.4 + 0.6 * power), INK, 1.6);
        glow(ctx, s.x + 12, s.y, 26, color, 0.6 * power);
      }
      if (s.hurt) burning(ctx, s.x + 16, s.y - 8, t, s.seed, 0.55);
    }

    drawCore(ctx, -80, 0, 34, v);
    if (heat > 0.05) glow(ctx, -60, 0, 170, "#ff3a4a", heat * power * (0.35 + sin(t * 8) * 0.1));
    if (hurt) {
      burning(ctx, 44, -110, t, 0.15, 1.2);
      burning(ctx, 150, 100, t, 0.6, 1.1);
    }
    if (hurt > 1) {
      burning(ctx, 50, 110, t, 0.35, 1.7);
      burning(ctx, 168, -102, t, 0.85, 1.6);
      burning(ctx, 128, 212, t, 0.5, 1.3);
      sparks(ctx, -42, -112, t, 0.2);
      sparks(ctx, 130, 30, t, 0.7);
    }
  }

  /* ---------- Putting a ship together ---------- */

  const RANGE = 700;
  const SHIPS = {
    warden: { draw: warden, size: [430, 260], burns: 100, places: [], broken: [18, -RANGE, 18, -96, 34, -58, 8, -34, 30, -8, 6, 18, 28, 44, 10, 70, 22, 100, 22, RANGE] },
    bastion: {
      draw: bastion, size: [470, 480], burns: 104, broken: [70, -RANGE, 60, -160, 28, -96, 40, -54, 4, -24, 16, 8, -18, 34, -6, 66, -44, 104, -60, 170, -70, RANGE],
      places: [["genA", 1, 0], ["genB", 0, 1], ["genC", -1, 0], ["genD", 0, -1]],
    },
    command: {
      draw: command, size: [580, 520], burns: 230, broken: [40, -RANGE, 36, -226, 58, -170, 30, -128, 56, -84, 34, -40, 60, -6, 28, 40, 50, 88, 22, 132, 48, 176, 30, 226, 36, RANGE],
      places: [["upper", -40, -198], ["missile", -105, -92], ["lance", -105, 92], ["lower", -40, 198]],
    },
  };

  // The usual pose, for story scenes and pictures.
  function pose(kind, time = 0, options = {}) {
    const { places } = SHIPS[kind];
    const down = options.wreck > 0;
    return {
      time, hurt: down ? 2 : 0, heat: 0, bays: 0, kick: 0, flash: false, aimX: -600, aimY: 60, lanes: [],
      shielded: places.length > 0 && !down, open: places.length > 0 && !down ? 0 : 1, power: down ? 0 : 1, wreck: 0, ...options,
      systems: places.map(([id, x, y], i) => {
        const a = time * 0.42 + (i / places.length) * TAU;
        return { id, x: kind === "bastion" ? cos(a) * RING_X : x, y: kind === "bastion" ? sin(a) * RING_Y : y, alive: !down, hurt: false, flash: false, seed: i * 0.23 };
      }),
    };
  }

  /*
   * wreck goes from 0 to 1 as the ship breaks in two. Each half is the whole ship, cut
   * along the same jagged line, so everything on it goes with it.
   */
  function split(ctx, v, broken, burns, paint, size = 1) {
    if (v.wreck < 0.01) {
      paint(ctx, v);
      return;
    }
    const cut = () => {
      ctx.beginPath();
      for (let i = 0; i < broken.length; i += 2) ctx.lineTo(broken[i], broken[i + 1]);
    };
    // Torn decks burn in the gap. Every stretch flickers on its own.
    const inner = broken.slice(2, -2).filter((_, i, all) => abs(all[i | 1]) <= burns);
    ctx.lineJoin = "round";
    for (const [color, width] of [["#1c0d0e", 84], ["#5c1c10", 50], ["#c2461a", 22], ["#ff9a3c", 8]]) {
      for (let i = 0; i < inner.length - 2; i += 2) {
        const flicker = 0.62 + sin(v.time * 15 + i * 1.9 + width) * 0.38;
        const drop = v.wreck * 14;
        line(ctx, inner[i], inner[i + 1] + drop, inner[i + 2], inner[i + 3] + drop, alpha(color, width > 40 ? 0.95 : flicker), width * size * v.wreck * (0.6 + flicker * 0.4));
      }
    }
    for (const side of [1, -1]) {
      ctx.save();
      ctx.translate(side * v.wreck * 34 * size, side * v.wreck * -12 * size + v.wreck * 14);
      ctx.rotate(side * v.wreck * 0.13);
      cut();
      ctx.lineTo(side * RANGE, RANGE);
      ctx.lineTo(side * RANGE, -RANGE);
      ctx.closePath();
      ctx.clip();
      paint(ctx, v);
      ctx.restore();
    }
    for (let i = 0; i < inner.length; i += 4) {
      const k = (v.time * 0.9 + i * 0.13) % 1;
      glow(ctx, inner[i] + sin(i * 3) * k * 60 * size, inner[i + 1] - k * 30 * size, (20 + k * 34) * size, i % 8 ? "#ff7a32" : "#ffc36a", (1 - k) * 0.9);
    }
  }

  function draw(ctx, kind, v) {
    const ship = SHIPS[kind];
    split(ctx, v, ship.broken, ship.burns, ship.draw);
  }

  // Paints everything before the fight, so nothing is painted in the middle of it.
  function prepare(kind) {
    const ctx = makeCanvas(1, 1).getContext("2d");
    for (let hurt = 0; hurt < 3; hurt++) {
      const v = pose(kind, 0);
      v.hurt = hurt;
      v.lanes = [{ y: 0, out: 1 }];
      for (const s of v.systems) {
        s.hurt = hurt === 1;
        s.alive = hurt < 2;
      }
      draw(ctx, kind, v);
    }
  }

  // One finished picture of the wreck, for the results screen.
  const stills = new Map();
  function wreckage(kind) {
    let still = stills.get(kind);
    if (still) return still;
    const [w, h] = SHIPS[kind].size;
    const canvas = makeCanvas(w, h);
    const ctx = canvas.getContext("2d");
    ctx.translate(w / 2, h / 2);
    draw(ctx, kind, pose(kind, 1, { wreck: 0.6 }));
    still = { canvas, w, h };
    stills.set(kind, still);
    return still;
  }

  for (const kind of Object.keys(SHIPS)) {
    MQ.VehicleArt.register(kind, (ctx, time, thrust, options) => draw(ctx, kind, pose(kind, time, options?.smoke ? { wreck: 0.35 } : {})));
  }

  MQ.BossShip = { draw, prepare, pose, wreckage, tools: { mirror, machinery, windows, emblem, torn, flame, nozzle, burning, sparks, brighten, energy, split } };
})(window.MQ);
