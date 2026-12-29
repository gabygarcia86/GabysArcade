/*
 * The mini-bosses of the space stages: troop transport, shield relay and picket cruiser,
 * with the relay's shield nodes. Painted like the big ships in bossShipArt.js.
 */
(function (MQ) {
  const { poly, oval, line, glow, box, shade, alpha, clamp, makeCanvas } = MQ.U;
  const { part, stamp, armor, hazard, scorch, crack } = MQ.BossKit;
  const { mirror, machinery, windows, emblem, torn, flame, nozzle, burning, sparks, brighten, energy, split } = MQ.BossShip.tools;
  const { sin, cos, max, atan2, PI } = Math;
  const INK = MQ.INK;
  const TAU = MQ.TAU;

  const COLD = { rim: "#eaf6ff", shadow: 0.4, outline: 2.4 };
  const SMALL = { rim: "#eaf6ff", shadow: 0.35, outline: 1.6 };

  function lettering(c, value, x, y, size, color) {
    c.font = `800 ${size}px ${MQ.FONT}`;
    c.fillStyle = color;
    c.textAlign = "center";
    c.fillText(value, x, y);
  }

  /* ---------- Imperial Troop Transport ---------- */

  const T = { hull: "#69737d", plate: "#8e98a2", dark: "#363d46", red: "#b8382f" };
  const BAYS = [-26, 32, 90];
  const BAY = { w: 46, top: -28, h: 44 };

  const TRANSPORT = {
    hull: (hurt) => part(`transport hull ${hurt}`, [-152, -84, 304, 150], (c) => {
      for (const y of [-27, 0, 27]) nozzle(c, 134, y, 11);
      // Roof: cargo spine and aerials
      line(c, 64, -58, 64, -78, INK, 4.4);
      line(c, 64, -58, 64, -78, T.plate, 2);
      line(c, 72, -56, 72, -70, INK, 4);
      line(c, 72, -56, 72, -70, T.plate, 1.8);
      armor(c, [-36, -42, -24, -60, 82, -60, 94, -42], T.dark);
      machinery(c, -20, -57, 98, 12, 6, 12, "#59636f");
      // Landing skids tucked under the belly
      for (const x of [-96, 56]) armor(c, [x, 42, x + 46, 42, x + 40, 54, x + 8, 54], T.dark);
      armor(c, [-142, 10, -121, -28, -84, -46, 122, -48, 134, -32, 136, 32, 120, 47, -104, 47, -136, 28], T.hull);
      // Cab
      armor(c, [-139, 9, -119, -28, -84, -44, -62, -44, -58, -6, -74, 10, -132, 14], T.plate, { bolts: [-68, -38, -66, -4, -126, 8] });
      poly(c, [-124, -9, -112, -27, -86, -36, -74, -35, -78, -18, -116, -5], "#0a0c10", INK, 1.8);
      line(c, -115, -14, -84, -26, "#ff9a5c", 2.4);
      line(c, -103, -29, -106, -9, "#3a424c", 2.6);
      poly(c, [-137, 17, -72, 14, -60, 2, -56, 2, -56, 12, -70, 24, -133, 26], T.red, alpha(INK, 0.7), 1.2);
      lettering(c, "T-31", -92, 40, 12, "#1f242b");
      // Troop bays, lit red inside
      for (const x of BAYS) {
        const left = x - BAY.w / 2;
        armor(c, [left - 5, BAY.top - 5, left + BAY.w + 5, BAY.top - 5, left + BAY.w + 5, BAY.top + BAY.h + 5, left - 5, BAY.top + BAY.h + 5], T.dark);
        const glowing = c.createLinearGradient(0, BAY.top, 0, BAY.top + BAY.h);
        glowing.addColorStop(0, "#8c2a1e");
        glowing.addColorStop(1, "#1c0d0f");
        box(c, left, BAY.top, BAY.w, BAY.h, 2, glowing, INK, 1.6);
        for (let i = 1; i < 4; i++) line(c, left + i * 11.5, BAY.top, left + i * 11.5, BAY.top + 9, "#3b1512", 2.4);
        hazard(c, [left - 3, BAY.top + BAY.h + 1, left + BAY.w + 3, BAY.top + BAY.h + 1, left + BAY.w + 3, BAY.top + BAY.h + 8, left - 3, BAY.top + BAY.h + 8], 9);
      }
      // Lower flank
      armor(c, [-50, 28, 122, 28, 118, 43, -44, 43], shade(T.hull, 0.08), { bolts: [-40, 35, 112, 35] });
      windows(c, -28, 35, 40, 35, 9, "#ffd9b0", 12, hurt);
      emblem(c, 66, 35.5, 6, "#d5dde4", T.dark);
      for (let i = 0; i < 4; i++) line(c, 82 + i * 7, 40, 86 + i * 7, 31, "#262c33", 3);
      if (hurt) {
        scorch(c, 4, -50, 11, 3);
        scorch(c, -62, 36, 11, 6);
        crack(c, [-96, -42, -90, -34, -95, -30, -84, -24], 2);
      }
      if (hurt > 1) {
        torn(c, [84, 28, 100, 32, 118, 28, 116, 44, 98, 47, 82, 43], 7);
        torn(c, [-14, -60, 6, -56, 24, -60, 40, -56, 34, -46, 10, -43, -10, -47], 4);
        scorch(c, -118, 12, 12, 11);
        scorch(c, 120, -30, 11, 15);
        crack(c, [-60, -22, -52, -12, -58, -4, -48, 6], 2.2);
      }
    }, COLD),

    // Three troopers, waiting by the door.
    troops: () => part("transport troops", [-24, -34, 48, 38], (c) => {
      for (const [x, y, k] of [[0, -3, 0.82], [-13, 0, 1], [13, 0, 1]]) {
        const tone = shade("#aeb8c2", k < 1 ? -0.4 : 0);
        c.save();
        c.translate(x, y);
        c.scale(k, k);
        poly(c, [-8, 3, -7, -13, -3, -16, 3, -16, 7, -13, 8, 3], "#2b3038", INK, 1.4);
        poly(c, [-6, -13, 6, -13, 5, -4, -5, -4], tone, INK, 1.2);
        poly(c, [-6, -17, -6, -24, -3, -29, 3, -29, 6, -24, 6, -17, 0, -15], tone, INK, 1.4);
        poly(c, [-5, -23, 5, -23, 4, -20, -4, -20], "#14171c");
        line(c, -7, -3, 5, -9, "#14171c", 3);
        c.restore();
      }
    }, { ...SMALL, outline: 1 }),

    door: () => part("transport door", [-26, -4, 52, 52], (c) => {
      armor(c, [-23, 0, 23, 0, 23, 44, -23, 44], T.plate, { bolts: [-18, 5, 18, 5, -18, 39, 18, 39] });
      armor(c, [-15, 9, 15, 9, 15, 19, -15, 19], T.hull, { edge: 1.4 });
      poly(c, [-15, 25, 15, 25, 15, 29, -15, 29], T.red);
      line(c, -8, 35, 8, 35, "#20252c", 3);
    }, { ...SMALL, outline: 0.8 }),

    hatch: () => part("transport hatch", [-4, -6, 32, 14], (c) => {
      armor(c, [0, -3, 24, -3, 24, 4, 0, 4], T.plate, { edge: 1.4 });
      line(c, 7, 0.5, 17, 0.5, "#d39a35", 3);
    }, SMALL),

    gun: () => part("transport gun", [-52, -14, 44, 28], (c) => {
      for (const y of [-4, 4]) armor(c, [-46, y - 2.6, -22, y - 2.6, -22, y + 2.6, -46, y + 2.6], "#4a535e", { edge: 1.2 });
      armor(c, [-26, -9, -12, -9, -12, 9, -26, 9], T.dark);
    }, SMALL),
  };

  function transport(ctx, v) {
    const { time: t, hurt, power, open } = v;
    for (const y of [-27, 0, 27]) {
      const weak = hurt > 1 && y < 0 ? (sin(t * 19) + sin(t * 7) > 0 ? 0.6 : 0.1) : 1;
      flame(ctx, 139, y, 10, "#ff8a5c", t, power * weak);
    }
    stamp(ctx, TRANSPORT.gun(), -104 + v.kick * 6, 1);
    // Drones drop from the belly hatch.
    if (open > 0.03) {
      box(ctx, -84, 42, 48, 8, 2, "#120a0a");
      poly(ctx, [-80, 48, -40, 48, -24, 48 + open * 34, -96, 48 + open * 34], alpha("#ff9b5c", 0.2 * open * power));
      glow(ctx, -60, 50, 34 * open, "#ff8a4c", 0.7 * power);
    }
    stamp(ctx, TRANSPORT.hull(hurt));
    if (v.flash) brighten(ctx, TRANSPORT.hull(hurt));
    stamp(ctx, TRANSPORT.hatch(), -86, 48, open * 1.8);
    ctx.save();
    ctx.translate(-34, 48);
    ctx.scale(-1, 1);
    stamp(ctx, TRANSPORT.hatch(), 0, 0, open * 1.8);
    ctx.restore();

    for (let i = 0; i < BAYS.length; i++) {
      const x = BAYS[i];
      // The doors open one after another. A damaged one hangs half open.
      let slide = clamp(open * 1.5 - i * 0.25, 0, 1);
      if (hurt > 1 && i === 1) slide = max(slide, 0.45 + sin(t * 31) * 0.02);
      ctx.save();
      ctx.beginPath();
      ctx.rect(x - BAY.w / 2, BAY.top, BAY.w, BAY.h);
      ctx.clip();
      if (slide > 0.02) {
        glow(ctx, x, BAY.top + 6, 46, "#ff5a3c", (0.5 + sin(t * 9) * 0.2) * power);
        stamp(ctx, TRANSPORT.troops(), x, BAY.top + BAY.h + 1 + sin(t * 3 + i * 2) * 0.8);
      }
      stamp(ctx, TRANSPORT.door(), x, BAY.top - slide * (BAY.h - 5));
      ctx.restore();
      const warn = slide > 0.05 && (t * 5) % 1 < 0.5;
      oval(ctx, x, BAY.top - 9, 2.6, 2.6, warn ? "#ffd45c" : alpha("#ff5348", 0.35 + 0.5 * power));
      glow(ctx, x, BAY.top - 9, warn ? 20 : 9, warn ? "#ffd45c" : "#ff5348", power);
    }
    glow(ctx, -100, -20, 26, "#ff9a5c", 0.45 * power);
    if ((t * 1.1) % 1 < 0.5) glow(ctx, 64, -78, 13, "#ff5348", power);
    if (hurt) burning(ctx, 4, -52, t, 0.2, 0.85);
    if (hurt > 1) {
      burning(ctx, 100, 38, t, 0.55, 1.1);
      burning(ctx, 116, -32, t, 0.8, 0.8);
      sparks(ctx, 34, -10, t, 0.3);
      sparks(ctx, -118, 12, t, 0.7);
    }
  }

  /* ---------- Shield Relay ---------- */

  const R = { hull: "#667680", plate: "#8b9ca5", dark: "#33404a", teal: "#58d6c2" };

  const RELAY = {
    hull: (hurt) => part(`relay hull ${hurt}`, [-84, -78, 176, 156], (c) => {
      // Radiator panels behind
      for (const side of [-1, 1]) {
        const at = (points) => mirror(points, side);
        line(c, 30, side * 14, 60, side * 14, INK, 9);
        line(c, 30, side * 14, 60, side * 14, R.dark, 5);
        armor(c, at([48, -29, 84, -33, 84, -5, 48, -5]), "#27414c");
        for (let i = 0; i < 4; i++) line(c, 56 + i * 7.5, side * 7, 56 + i * 7.5, side * 29, i % 2 ? "#4fa39c" : "#3a7378", 2.6);
      }
      // Four arms with gun pods
      for (let i = 0; i < 4; i++) {
        const a = PI / 4 + (i * PI) / 2;
        const [x, y] = [cos(a) * 56, sin(a) * 50];
        if (hurt > 1 && i === 3) {
          line(c, cos(a) * 30, sin(a) * 28, x * 0.82, y * 0.8, INK, 15);
          line(c, cos(a) * 30, sin(a) * 28, x * 0.82, y * 0.8, R.dark, 11);
          scorch(c, x * 0.84, y * 0.84, 11, 9);
          continue;
        }
        line(c, cos(a) * 28, sin(a) * 26, x, y, INK, 17);
        line(c, cos(a) * 28, sin(a) * 26, x, y, R.dark, 13);
        line(c, cos(a) * 30 - 3, sin(a) * 28, x - 3, y, "#566771", 2.6);
        armor(c, [x - 13, y - 6, x - 7, y - 13, x + 7, y - 13, x + 13, y - 6, x + 13, y + 6, x + 7, y + 13, x - 7, y + 13, x - 13, y + 6], R.plate, { edge: 2 });
        oval(c, x, y, 6.4, 6.4, "#1b2228", INK, 1.6);
      }
      // Gun toward the player
      armor(c, [-64, -4, -36, -6, -36, 6, -64, 4], "#55646e", { edge: 1.6 });
      armor(c, [-70, -7, -60, -7, -60, 7, -70, 7], "#262f36", { edge: 1.4 });
      // Hub: eight heavy plates around the emitter
      const at = (i, r) => [cos((i / 8) * TAU + PI / 8) * r, sin((i / 8) * TAU + PI / 8) * r];
      poly(c, Array.from({ length: 8 }, (_, i) => at(i, 43)).flat(), R.dark, INK, 2);
      for (let i = 0; i < 8; i++) {
        const mid = ((i + 1) / 8) * TAU;
        armor(c, [...at(i, 42), ...at(i + 1, 42), ...at(i + 1, 24), ...at(i, 24)], shade(i % 2 ? R.hull : R.plate, -sin(mid) * 0.2), { edge: 1.6 });
        if (i % 2 === 0) for (const s of [-0.13, 0, 0.13]) box(c, cos(mid + s) * 32 - 2, sin(mid + s) * 32 - 2, 4, 4, 1, hurt && s ? "#1b2228" : "#c9fff3");
        else oval(c, cos(mid) * 32, sin(mid) * 32, 2.6, 2.6, "#222b31");
      }
      oval(c, 0, 0, 23, 23, "#151c21", INK, 2);
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * TAU;
        line(c, cos(a) * 17, sin(a) * 17, cos(a) * 21, sin(a) * 21, "#4d5f69", 2.8, "butt");
      }
      if (hurt) {
        scorch(c, 24, -24, 9, 4);
        scorch(c, 68, 18, 9, 7);
        crack(c, [-34, 12, -28, 18, -31, 24, -22, 29], 2);
      }
      if (hurt > 1) {
        torn(c, [-34, -10, -24, -12, -16, -26, -14, -38, -30, -32, -40, -18], 5);
        scorch(c, 8, 35, 9, 12);
      }
    }, COLD),

    dish: () => part("relay dish", [-26, -24, 46, 48], (c) => {
      armor(c, [-2, -4, 12, -5, 12, 5, -2, 4], R.dark, { edge: 1.4 });
      c.beginPath();
      c.moveTo(-14, -20);
      c.quadraticCurveTo(12, 0, -14, 20);
      c.quadraticCurveTo(-4, 0, -14, -20);
      c.fillStyle = R.plate;
      c.fill();
      c.strokeStyle = INK;
      c.lineWidth = 1.6;
      c.stroke();
      c.beginPath();
      c.ellipse(-13.6, 0, 4.4, 19.4, 0, 0, TAU);
      c.fillStyle = "#aebcc4";
      c.fill();
      c.stroke();
      oval(c, -12.6, 0, 2.4, 13, "#6f818b");
      line(c, -13, -9, -21, 0, "#2a343b", 1.6);
      line(c, -13, 9, -21, 0, "#2a343b", 1.6);
      oval(c, -21, 0, 2.6, 2.6, R.teal, INK, 1);
    }, SMALL),

    node: (hurt) => part(`relay node ${hurt}`, [-32, -36, 64, 72], (c) => {
      armor(c, [-9, 14, 9, 14, 6, 27, -6, 27], R.dark);
      armor(c, [-6, -28, 6, -28, 9, -14, -9, -14], R.dark);
      for (const side of [-1, 1]) {
        const s = (points) => (side < 0 ? points : points.reduceRight((out, _, i, all) => (i % 2 ? out : [...out, -all[i], all[i + 1]]), []));
        armor(c, s([-25, -9, -13, -20, -3, -21, -8, -14, -15, -7, -15, 7, -8, 14, -3, 21, -13, 20, -25, 9]), R.plate, { bolts: [side * 20, 0] });
      }
      oval(c, 0, 0, 14, 14, "#10201f", INK, 2);
      if (hurt) {
        scorch(c, 14, -14, 8, 3);
        crack(c, [-22, 4, -16, 8, -18, 13, -10, 17], 1.8);
      }
    }, SMALL),
  };

  function relay(ctx, v) {
    const { time: t, hurt, power, charge } = v;
    // Dishes sweep the sky, top and bottom.
    stamp(ctx, RELAY.dish(), 2, -53, PI / 2 + sin(t * 0.8) * 0.55 * power);
    if (hurt < 2) stamp(ctx, RELAY.dish(), 2, 53, -PI / 2 + sin(t * 0.7 + 2) * 0.55 * power);
    else stamp(ctx, RELAY.dish(), 6, 50, -0.6);
    stamp(ctx, RELAY.hull(hurt));
    if (v.flash) brighten(ctx, RELAY.hull(hurt));
    for (let i = 0; i < 4; i++) {
      if (hurt > 1 && i === 3) continue;
      const a = PI / 4 + (i * PI) / 2;
      const [x, y] = [cos(a) * 56, sin(a) * 50];
      oval(ctx, x, y, 4, 4, alpha("#ff5348", 0.3 + 0.7 * power));
      glow(ctx, x, y, 12 + charge * 16, "#ff5348", (0.5 + charge * 0.5) * power);
    }
    // The emitter: teal, turning red as a volley builds.
    const color = charge > 0.05 ? "#ff4f7d" : R.teal;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU + t * (1 + charge * 6) * (power > 0.1 ? 1 : 0);
      ctx.beginPath();
      ctx.arc(0, 0, 14.5, a, a + 0.6);
      ctx.strokeStyle = alpha(color, 0.3 + 0.7 * power);
      ctx.lineWidth = 4;
      ctx.lineCap = "butt";
      ctx.stroke();
    }
    const beat = 7.5 + sin(t * 5) + charge * 3;
    oval(ctx, 0, 0, beat, beat, power > 0.1 ? alpha(color, power) : "#1c2a2b", INK, 1.6);
    if (power > 0.1) oval(ctx, 0, 0, beat * 0.5, beat * 0.5, `rgba(255,255,255,${0.9 * power})`);
    glow(ctx, 0, 0, 42 + charge * 24, color, 0.7 * power);
    if (hurt) burning(ctx, 24, -24, t, 0.3, 0.7);
    if (hurt > 1) {
      burning(ctx, 38, -36, t, 0.75, 0.9);
      sparks(ctx, -26, -24, t, 0.2);
      sparks(ctx, 8, 35, t, 0.6);
    }
  }

  // A shield node, with its beam to the relay it protects.
  function node(ctx, x, y, relayX, relayY, reach, t, hurt, flash, seed) {
    const a = atan2(relayY - y, relayX - x);
    energy(ctx, x + cos(a) * 16, y + sin(a) * 16, relayX - cos(a) * reach, relayY - sin(a) * reach, t, 1);
    stamp(ctx, RELAY.node(hurt ? 1 : 0), x, y);
    const color = flash ? "#ffffff" : R.teal;
    const beat = 9.5 + sin(t * 6 + seed) * 1.2;
    oval(ctx, x, y, beat, beat, color);
    oval(ctx, x - 2, y - 2.5, beat * 0.45, beat * 0.4, "#ffffff");
    glow(ctx, x, y, 38, color, 0.75);
    if (hurt) sparks(ctx, x + 12, y - 12, t, seed);
  }

  /* ---------- Imperial Picket Cruiser ---------- */

  const P = { hull: "#626d7c", plate: "#8793a3", dark: "#323947", red: "#a8323a", light: "#cfe8ff" };
  const GUNS = [[-120, -47], [-120, 47], [40, -41], [40, 40]];

  const PICKET = {
    hull: (hurt) => part(`picket hull ${hurt}`, [-224, -112, 446, 206], (c) => {
      for (const y of [-36, 0, 36]) nozzle(c, 198, y, 14);
      // Bridge tower, rising out of the stern
      line(c, 128, -88, 128, -106, INK, 4.6);
      line(c, 128, -88, 128, -106, P.plate, 2);
      line(c, 112, -88, 112, -98, INK, 4);
      line(c, 112, -88, 112, -98, P.plate, 1.8);
      armor(c, [64, -40, 82, -66, 156, -70, 174, -46], P.dark);
      armor(c, [84, -62, 92, -88, 142, -90, 154, -64], P.plate, { bolts: [96, -68, 146, -70] });
      poly(c, [91, -84, 141, -86, 144, -79, 89, -77], "#0b0e14", INK, 1.5);
      windows(c, 95, -80.5, 139, -82.4, 8, P.light, 3, hurt);
      // Hangar keel
      armor(c, [50, 40, 164, 46, 148, 72, 78, 70], P.dark);
      box(c, 84, 56, 62, 9, 2, "#0b1420", INK, 1.6);
      for (let i = 0; i < 5; i++) line(c, 90 + i * 12, 60.5, 96 + i * 12, 60.5, "#7fc4ff", 2.6);
      // Sponsons for the forward guns
      for (const side of [-1, 1]) {
        const at = (points) => mirror(points, side);
        armor(c, at([-150, -24, -142, -58, -98, -60, -74, -28]), P.hull, { bolts: at([-138, -52, -104, -54]) });
        armor(c, at([10, -34, 18, -50, 62, -53, 76, -38]), P.dark);
      }
      // The long hull widens toward the engines
      armor(c, [-152, -27, 20, -40, 150, -52, 194, -54, 201, -20, 201, 22, 194, 54, 150, 50, 20, 39, -152, 29], P.hull);
      armor(c, [-126, -26, 14, -37, 10, -18, -122, -12], P.plate, { bolts: [-116, -20, 4, -30] });
      armor(c, [22, -38, 146, -49, 146, -26, 18, -19], P.plate, { bolts: [30, -31, 138, -42] });
      armor(c, [152, -49, 190, -51, 196, -20, 152, -24], shade(P.hull, 0.12), { bolts: [186, -44] });
      armor(c, [-122, 14, 10, 19, 14, 36, -126, 27], shade(P.hull, 0.1));
      armor(c, [18, 20, 146, 25, 146, 47, 22, 37], shade(P.hull, 0.05));
      // Trench with exposed machinery, windows along the slope of the hull
      poly(c, [-128, -8, 146, -20, 146, 20, -128, 10], "#1a1f2a", INK, 1.8);
      machinery(c, -20, -10, 160, 24, 14, 30, "#4b5566");
      windows(c, -114, -17, 2, -25, 14, P.light, 21, hurt);
      windows(c, 28, -26, 138, -34, 13, P.light, 27, hurt);
      windows(c, -114, 21, 4, 27, 14, P.light, 33, hurt);
      windows(c, 28, 30, 138, 38, 13, P.light, 39, hurt);
      poly(c, [152, 26, 197, 24, 193, 36, 152, 38], P.red, alpha(INK, 0.7), 1.2);
      lettering(c, "IC-12", 173, -32, 11, "#1b2029");
      emblem(c, 173, 2, 12, "#d5e2ee", P.dark);
      // Missile hatch amidships
      armor(c, [-84, -11, -38, -13, -38, 13, -84, 11], P.dark, { bolts: [-79, -6, -43, -7, -79, 6, -43, 7] });
      for (const x of [-70, -53]) {
        oval(c, x, 0, 6.6, 6.6, "#0c0e14", INK, 1.6);
        oval(c, x, 0, 3.4, 3.4, "#ff6a3d");
      }
      // Hammerhead prow
      armor(c, [-216, -38, -198, -66, -158, -72, -136, -28, -132, 0, -136, 30, -158, 72, -198, 68, -216, 40], P.hull);
      for (const side of [-1, 1]) {
        const at = (points) => mirror(points, side);
        armor(c, at([-192, -65, -160, -69, -141, -30, -140, -6, -176, -6, -176, -46]), P.plate, { bolts: at([-184, -60, -164, -63, -148, -12, -170, -12]) });
        poly(c, at([-174, -45, -156, -47, -150, -36, -174, -35]), P.red, alpha(INK, 0.7), 1.2);
      }
      poly(c, [-213, -36, -196, -61, -181, -46, -181, 47, -196, 62, -213, 38], "#10141c", INK, 1.8);
      for (let i = 0; i < 9; i++) {
        const y = -40 + i * 10;
        const inset = max(0, Math.abs(y) - 30) * 0.5;
        line(c, -207 + inset, y, -188, y, i % 4 === 2 && hurt ? "#232a35" : P.light, 3);
      }
      if (hurt) {
        scorch(c, -160, 48, 13, 3);
        scorch(c, 88, -36, 13, 7);
        scorch(c, -30, 26, 10, 12);
        crack(c, [-152, -56, -158, -48, -150, -42, -160, -32], 2.2);
      }
      if (hurt > 1) {
        torn(c, [40, 24, 60, 22, 84, 27, 106, 24, 104, 42, 74, 44, 46, 38], 5);
        torn(c, [-92, -24, -70, -21, -50, -27, -34, -24, -38, -14, -66, -13, -88, -13], 8);
        scorch(c, 176, -38, 13, 16);
        scorch(c, 122, -68, 11, 20);
        scorch(c, -170, -26, 12, 23);
        crack(c, [146, -14, 138, -4, 146, 4, 136, 16], 2.4);
      }
    }, COLD),

    turret: () => part("picket turret", [-40, -18, 62, 36], (c) => {
      for (const y of [-5, 5]) {
        armor(c, [-34, y - 2.6, -6, y - 3.2, -6, y + 3.2, -34, y + 2.6], "#4a5464", { edge: 1.2 });
        armor(c, [-37, y - 4, -29, y - 4, -29, y + 4, -37, y + 4], "#232936", { edge: 1.2 });
      }
      armor(c, [-13, -11, 6, -13, 15, -6, 15, 6, 6, 13, -13, 11], P.plate, { edge: 2 });
      poly(c, [-3, -12, 3, -12.4, 3, 12.4, -3, 12], P.red);
    }, SMALL),
  };

  function picket(ctx, v) {
    const { time: t, hurt, power, charge } = v;
    for (const y of [-36, 0, 36]) {
      const weak = hurt > 1 && y > 0 ? (sin(t * 17) + sin(t * 6.1) > 0 ? 0.6 : 0.1) : 1;
      flame(ctx, 204, y, 13, "#7fb8ff", t, power * weak);
    }
    stamp(ctx, PICKET.hull(hurt));
    if (v.flash) brighten(ctx, PICKET.hull(hurt));
    glow(ctx, -198, 0, 40, "#9fd0ff", 0.35 * power);
    glow(ctx, 115, 60, 40, "#5aa8ff", 0.45 * power);
    glow(ctx, 116, -82, 34, "#9fd0ff", 0.35 * power);
    for (let i = 0; i < GUNS.length; i++) {
      const [x, y] = GUNS[i];
      const dead = power < 0.1 || (hurt > 1 && i === 3);
      // The upper and lower guns take turns, starting with the upper.
      const next = i < 2 && v.volley % 2 === i;
      const a = clamp(atan2(y - v.aimY, x - v.aimX), -0.8, 0.8);
      stamp(ctx, PICKET.turret(), x + (i < 2 && !next ? v.kick * 5 : 0), y, dead ? (y < 0 ? 0.4 : -0.5) : a);
      if (dead) continue;
      glow(ctx, x, y, 14, "#ff5348", 0.55 * power);
      if (next && charge) glow(ctx, x - cos(a) * 36, y - sin(a) * 36, 12 + charge * 26, "#ff4f7d", charge);
    }
    for (const [x, y, k] of [[128, -106, 0], [-178, -68, 0.7], [-178, 69, 1.4]]) if ((t * 1.1 + k) % 2 < 1) glow(ctx, x, y, 14, "#ff5348", power);
    if (hurt) {
      burning(ctx, -158, 48, t, 0.2, 0.9);
      burning(ctx, 88, -38, t, 0.6, 1);
    }
    if (hurt > 1) {
      burning(ctx, 76, 34, t, 0.4, 1.3);
      burning(ctx, -62, -20, t, 0.85, 1.1);
      sparks(ctx, 122, -68, t, 0.3);
      sparks(ctx, 40, 40, t, 0.75);
    }
  }

  /* ---------- Drawing ---------- */

  const RANGE = 500;
  const SHIPS = {
    transport: { draw: transport, burns: 60, broken: [6, -RANGE, 4, -62, 16, -44, -4, -24, 10, -4, -6, 14, 14, 32, 2, 52, 4, RANGE] },
    platform: { draw: relay, burns: 44, broken: [12, -RANGE, 14, -44, 2, -26, 14, -8, -8, 6, 6, 22, -10, 44, -12, RANGE] },
    capital: { draw: picket, burns: 58, broken: [-6, -RANGE, -10, -46, 12, -28, -8, -10, 14, 8, -4, 24, 8, 46, 2, RANGE] },
  };

  const pose = () => ({ time: 0, hurt: 0, power: 1, wreck: 0, open: 0, charge: 0, kick: 0, volley: 0, flash: false, aimX: -600, aimY: 60 });

  function draw(ctx, kind, v) {
    const ship = SHIPS[kind];
    split(ctx, v, ship.broken, ship.burns, ship.draw, 0.5);
  }

  // Paints everything before the stage starts.
  function prepare(kind) {
    const ctx = makeCanvas(1, 1).getContext("2d");
    const v = pose();
    v.open = 1;
    for (v.hurt = 0; v.hurt < 3; v.hurt++) SHIPS[kind].draw(ctx, v);
    if (kind === "platform") for (const hurt of [false, true]) node(ctx, 100, 0, 0, 0, 60, 0, hurt, false, 0);
  }

  for (const kind of Object.keys(SHIPS)) {
    MQ.VehicleArt.register(kind, (ctx, time, thrust, options) => {
      const v = pose();
      v.time = time;
      if (options?.smoke) v.hurt = 2;
      draw(ctx, kind, v);
    });
  }

  MQ.MiniBossArt = { has: (kind) => kind in SHIPS, pose, draw, node, prepare };
})(window.MQ);
