/* The war machines. Armor is painted once per part, then the parts are posed every frame. */
(function (MQ) {
  const { poly, oval, line, glow, box, shade, alpha, rng, lerp, clamp } = MQ.U;
  const { part, stamp, armor, hazard, scorch, crack, leg, groundShadow, poses } = MQ.BossKit;
  const { sin, cos, max, min, floor, PI } = Math;
  const INK = MQ.INK;
  const TAU = MQ.TAU;

  const STEEL = "#7d8894";
  const PLATE = "#97a2ac";
  const DARK = "#434c56";
  const FRAME = "#2a3037";
  const RED = "#b23a34";
  const COLD = { rim: "#eaf6ff", shadow: 0.42 };

  function piston(c, x0, y0, x1, y1, w = 7) {
    line(c, x0, y0, x1, y1, INK, w + 3);
    line(c, x0, y0, x1, y1, "#c4cdd6", w * 0.6);
    line(c, x0, y0, (x0 + x1) / 2, (y0 + y1) / 2, INK, w + 5);
    line(c, x0, y0, (x0 + x1) / 2, (y0 + y1) / 2, "#5a646f", w + 1);
  }

  function bearing(c, x, y, r) {
    oval(c, x, y, r, r, DARK, INK, 2);
    oval(c, x, y, r * 0.72, r * 0.72, STEEL, INK, 1.6);
    oval(c, x, y, r * 0.3, r * 0.3, FRAME, INK, 1.4);
    for (let i = 0; i < 6; i++) oval(c, x + cos((i / 6) * TAU) * r * 0.52, y + sin((i / 6) * TAU) * r * 0.52, 1.8, 1.8, "#2b323a");
  }

  const GUARDIAN = {
    hull: (hurt) => part(`guardian hull ${hurt}`, [-130, -290, 250, 190], (c) => {
      // Exhaust stacks and the engine block behind
      for (const [x, h] of [[-92, 34], [-74, 42]]) {
        armor(c, [x - 8, -206 - h, x + 6, -210 - h, x + 9, -200, x - 7, -200], DARK);
        oval(c, x - 1, -208 - h, 8, 3.6, "#15181d", INK, 1.6, -0.2);
      }
      armor(c, [-104, -206, -66, -226, -40, -222, -40, -136, -72, -128, -106, -148], DARK, { bolts: [-96, -200, -98, -154, -72, -138] });
      for (let i = 0; i < 6; i++) {
        poly(c, [-98, -192 + i * 9, -66, -198 + i * 9, -66, -192 + i * 9, -98, -186 + i * 9], "#14171c");
        line(c, -95, -187.5 + i * 9, -69, -192.5 + i * 9, "#b0532e", 1.6);
      }
      // Core
      armor(c, [-72, -150, -64, -222, -10, -246, 62, -238, 88, -198, 76, -142, 50, -122, -50, -120], "#59636e");
      // Shoulder plate with the fortress mark
      armor(c, [-60, -218, -14, -240, -14, -136, -32, -124, -56, -130], PLATE, { bolts: [-54, -210, -20, -228, -20, -142, -50, -138] });
      poly(c, [-59, -200, -14, -212, -14, -204, -59, -192], RED, alpha(INK, 0.6), 1.2);
      c.save();
      c.translate(-37, -170);
      oval(c, 0, 0, 14, 14, "#262b32");
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * TAU;
        poly(c, [cos(a - 0.22) * 5, sin(a - 0.22) * 5, cos(a - 0.34) * 12, sin(a - 0.34) * 12, cos(a + 0.34) * 12, sin(a + 0.34) * 12, cos(a + 0.22) * 5, sin(a + 0.22) * 5], "#cfd8e0");
      }
      oval(c, 0, 0, 3.4, 3.4, "#cfd8e0");
      c.restore();
      c.font = `800 10px ${MQ.FONT}`;
      c.fillStyle = "#262b32";
      c.textAlign = "center";
      c.fillText("G-07", -36, -142);
      // Front plate, chin and brow
      armor(c, [58, -204, 90, -198, 78, -146, 60, -140], PLATE, { bolts: [64, -196, 80, -192, 72, -150] });
      for (let i = 0; i < 3; i++) line(c, 66, -182 + i * 10, 80, -180 + i * 10, "#39424c", 3);
      armor(c, [-14, -138, 62, -138, 76, -144, 54, -120, 2, -118], STEEL);
      hazard(c, [-8, -135, 60, -135, 55, -127, -5, -127]);
      poly(c, [-6, -226, 58, -222, 88, -205, 84, -198, 54, -207, -6, -211], "#0c0e12", INK, 1.6);
      armor(c, [-16, -246, 54, -244, 92, -216, 90, -206, 56, -223, -10, -228], PLATE, { bolts: [-6, -238, 20, -238, 46, -237] });
      // Reactor frame
      armor(c, [-16, -207, 62, -207, 62, -137, -16, -137], DARK, { bolts: [-12, -203, 58, -203, 58, -141, -12, -141, -12, -172, 58, -172] });
      box(c, -9, -201, 64, 60, 5, "#101318", INK, 2);
      // Cables, aerial and frost from the fortress roof
      for (const [x, y, dx, dy] of [[-66, -146, -20, 30], [-60, -140, -10, 24]]) {
        c.beginPath();
        c.moveTo(x, y);
        c.quadraticCurveTo(x + dx, y + dy, x + 22, y + 26);
        c.strokeStyle = INK;
        c.lineWidth = 6;
        c.stroke();
        c.strokeStyle = "#5b2f2f";
        c.lineWidth = 3;
        c.stroke();
      }
      line(c, 30, -242, hurt > 1 ? 40 : 26, hurt > 1 ? -258 : -284, INK, 4);
      line(c, 30, -242, hurt > 1 ? 40 : 26, hurt > 1 ? -258 : -284, "#8d98a3", 1.8);
      const random = rng(17);
      for (let i = 0; i < 26; i++) {
        const x = lerp(-14, 52, random());
        oval(c, x, -245 + random.range(-1, 3), random.range(3, 8), random.range(1.5, 3), "#f2f8fc");
      }
      for (let i = 0; i < 24; i++) line(c, random.range(-58, 84), random.range(-230, -130), random.range(-58, 84), random.range(-230, -130), "rgba(255,255,255,0.02)", 1);
      if (hurt) {
        scorch(c, -48, -150, 13, 3);
        scorch(c, 74, -168, 11, 5);
        crack(c, [18, -245, 26, -238, 20, -232, 30, -226], 2);
      }
      if (hurt > 1) {
        scorch(c, -30, -206, 16, 8);
        scorch(c, 40, -128, 12, 9);
        scorch(c, -86, -170, 15, 11);
        crack(c, [-58, -186, -46, -180, -52, -168, -42, -158], 2.2);
      }
    }, COLD),

    waist: () => part("guardian waist", [-70, -142, 140, 60], (c) => {
      armor(c, [-44, -130, 44, -130, 36, -104, -36, -104], FRAME);
      for (let i = 0; i < 6; i++) line(c, -34 + i * 14, -126, -32 + i * 13, -108, "#4c5661", 5);
      armor(c, [-52, -112, 52, -112, 46, -96, -46, -96], STEEL, { bolts: [-40, -104, -20, -104, 0, -104, 20, -104, 40, -104] });
    }, COLD),

    door: () => part("guardian door", [-40, -24, 80, 48], (c) => {
      armor(c, [-31, -15, 31, -15, 31, 15, -31, 15], "#8b96a1", { bolts: [-26, -10, 26, -10] });
      hazard(c, [-28, 5, 28, 5, 28, 12, -28, 12], 11);
      box(c, -10, -8, 20, 7, 2, "#2a3037", INK, 1.4);
    }, { ...COLD, outline: 1.4 }),

    cannon: (hurt) => part(`guardian cannon ${hurt}`, [-50, -40, 150, 76], (c) => {
      for (const y of [-7, 7]) {
        armor(c, [14, y - 4.5, 72, y - 4, 72, y + 4, 14, y + 4.5], "#3c444d", { edge: 1.6 });
        for (let i = 0; i < 4; i++) line(c, 28 + i * 9, y - 5, 28 + i * 9, y + 5, "#707b86", 2.4);
        armor(c, [70, y - 6, 86, y - 6, 86, y + 6, 70, y + 6], DARK, { edge: 1.6 });
        oval(c, 85, y, 2, 3.4, "#0d0f13");
      }
      armor(c, [-30, -14, -16, -23, 14, -22, 26, -13, 26, 13, 12, 17, -24, 16], STEEL, { bolts: [-20, -14, 14, -15, 18, 9, -20, 9] });
      poly(c, [-8, -22, 0, -22, -4, 16, -12, 16], RED, alpha(INK, 0.6), 1.2);
      armor(c, [-42, -9, -30, -12, -30, 12, -42, 9], DARK);
      if (hurt) scorch(c, 8, -4, 10, 21);
    }, COLD),

    mount: () => part("guardian mount", [-70, -262, 80, 40], (c) => {
      armor(c, [-42, -250, -18, -250, -10, -230, -52, -224], DARK, { bolts: [-40, -232, -20, -236] });
    }, COLD),

    // Drone bay on the back. The hatch swings open when it launches.
    bay: () => part("guardian bay", [-30, -26, 60, 52], (c) => {
      armor(c, [-20, -14, 18, -18, 20, 12, -18, 16], DARK);
      poly(c, [-14, -9, 13, -12, 14, 7, -13, 10], "#0f1216", INK, 1.4);
    }, COLD),
    hatch: () => part("guardian hatch", [-24, -8, 48, 36], (c) => {
      armor(c, [-15, 0, 14, -2, 15, 20, -14, 22], PLATE, { bolts: [-10, 4, 10, 2] });
      line(c, -8, 14, 9, 12, RED, 4);
    }, { ...COLD, outline: 1.6 }),

    legs(far) {
      const o = { ...COLD, dark: far ? 0.45 : 0 };
      return {
        upper: 64,
        lower: 64,
        thigh: part(`guardian thigh ${far}`, [-40, -34, 80, 120], (c) => {
          armor(c, [-9, 0, 9, 0, 8, 64, -8, 64], FRAME);
          piston(c, 14, 6, 11, 56);
          armor(c, [-18, -16, 12, -18, 19, 6, 14, 40, 4, 48, -13, 42, -20, 8], STEEL, { bolts: [-11, -8, 8, -9, -7, 36] });
          poly(c, [-18, 14, 17, 12, 16, 20, -17, 22], RED, alpha(INK, 0.6), 1.2);
          bearing(c, 0, 0, 12);
        }, o),
        shin: part(`guardian shin ${far}`, [-40, -30, 80, 114], (c) => {
          armor(c, [-8, 0, 8, 0, 9, 64, -9, 64], FRAME);
          piston(c, -13, 10, -10, 58, 6);
          armor(c, [-6, 10, 15, 6, 18, 30, 12, 56, -7, 56, -10, 32], PLATE, { bolts: [2, 16, 6, 48] });
          for (let i = 0; i < 3; i++) line(c, 0, 26 + i * 7, 12, 25 + i * 7, "#39424c", 2.6);
          bearing(c, 0, 0, 17);
        }, o),
        foot: part(`guardian foot ${far}`, [-52, -28, 112, 52], (c) => {
          armor(c, [-30, 2, -14, -12, 16, -14, 40, 2, 44, 14, -36, 14], STEEL, { bolts: [-22, 6, 0, 0, 22, 2] });
          armor(c, [16, -8, 34, -2, 46, 14, 20, 14], PLATE);
          armor(c, [-36, 14, -34, 4, -20, 0, -14, 14], DARK);
          for (let i = 0; i < 7; i++) line(c, -30 + i * 12, 11, -26 + i * 12, 14, "#1d2126", 3);
          oval(c, 0, -10, 13, 7, DARK, INK, 1.6);
        }, { ...o, shadow: 0.3 }),
      };
    },

    // Painted upright. The near arm ends in a ram, the far one in a claw.
    arms(far) {
      const o = { ...COLD, dark: far ? 0.4 : 0 };
      return {
        upper: 96,
        lower: 96,
        thigh: part(`guardian upper arm ${far}`, [-46, -40, 92, 160], (c) => {
          armor(c, [-9, 0, 9, 0, 8, 96, -8, 96], FRAME);
          piston(c, 14, 20, 10, 88);
          armor(c, [-14, 30, 13, 28, 12, 74, 2, 82, -12, 76], STEEL, { bolts: [-8, 36, 7, 34, -6, 70] });
          armor(c, [-24, -20, 4, -28, 24, -16, 24, 14, 12, 30, -16, 30, -26, 12], PLATE, { bolts: [-16, -12, 14, -14, 14, 16, -14, 20] });
          poly(c, [-25, 2, 24, -2, 24, 6, -25, 10], RED, alpha(INK, 0.6), 1.2);
        }, o),
        shin: part(`guardian forearm ${far}`, [-44, -30, 88, 140], (c) => {
          armor(c, [-9, 0, 9, 0, 11, 96, -11, 96], FRAME);
          piston(c, -14, 14, -13, 84, 8);
          armor(c, [-10, 22, 18, 18, 21, 52, 16, 84, -8, 84, -12, 54], far ? STEEL : PLATE, { bolts: [0, 28, 12, 26, 10, 76, -2, 76] });
          for (let i = 0; i < 4; i++) line(c, -3, 42 + i * 8, 13, 41 + i * 8, "#39424c", 3);
          bearing(c, 0, 0, 16);
        }, o),
        foot: far
          ? part("guardian claw", [-46, -30, 96, 86], (c) => {
            for (const s of [-1, 1]) armor(c, s > 0 ? [2, 8, 22, 6, 32, 24, 18, 46, 10, 44, 18, 26, 6, 20] : [-2, 8, -6, 20, -18, 26, -10, 44, -18, 46, -32, 24, -22, 6], STEEL);
            armor(c, [-20, -14, 20, -14, 24, 10, -24, 10], DARK, { bolts: [-14, -6, 14, -6] });
          }, o)
          : part("guardian ram", [-54, -36, 108, 76], (c) => {
            armor(c, [-20, -24, 20, -24, 26, -8, -26, -8], DARK);
            armor(c, [-36, -10, 36, -10, 38, 18, -38, 18], PLATE, { bolts: [-30, -4, 30, -4, -30, 13, 30, 13] });
            hazard(c, [-24, -3, 24, -3, 24, 9, -24, 9], 14);
            armor(c, [-34, 18, 34, 18, 30, 28, -30, 28], FRAME);
            for (let i = 0; i < 5; i++) poly(c, [-28 + i * 12, 27, -20 + i * 12, 27, -24 + i * 12, 33], "#aeb8c2", INK, 1.2);
          }, o),
      };
    },
  };

  function smoke(ctx, x, y, t, seed, size = 1) {
    for (let i = 0; i < 4; i++) {
      const k = (t * 0.45 + i / 4 + seed) % 1;
      oval(ctx, x + sin(k * 5 + seed * 9) * 8 - k * 16, y - k * 66 * size, (5 + k * 15) * size, (5 + k * 13) * size, `rgba(38,36,42,${0.5 * (1 - k)})`);
    }
  }

  function sparks(ctx, x, y, t, seed) {
    const cycle = t * 1.7 + seed * 3.1;
    const k = cycle % 1;
    if (k > 0.3) return;
    const random = rng(floor(cycle) * 31 + floor(seed * 100) + 7);
    glow(ctx, x, y, 22, "#9fd8ff", 1 - k * 3);
    for (let i = 0; i < 5; i++) {
      const a = random() * TAU;
      const d = 6 + k * 70 * random();
      line(ctx, x + cos(a) * d * 0.5, y + sin(a) * d * 0.5, x + cos(a) * d, y + sin(a) * d + k * 20, "#dff3ff", 1.6);
    }
  }

  /* ---------- Imperial Guardian ---------- */

  // The arms rest low in front, rise at slam 0.5 and hit the ground at slam 1.
  function reachOf(slam, sway) {
    if (slam < 0.5) return [lerp(124, 108, slam * 2), lerp(-74 + sway, -268, slam * 2)];
    const k = slam * 2 - 1;
    return [lerp(108, 118, k), lerp(-268, -32, k * k)];
  }

  function guardian(ctx, b) {
    const t = b.time;
    const g = b.gait || 0;
    const slam = b.slam || 0;
    const open = b.open || 0;
    const hurt = b.hurt || 0;
    const fall = b.fall || 0;
    const power = b.power ?? 1;
    const sink = fall * 74;
    const idle = sin(t * 1.8) * 2 * (1 - fall);
    const bounce = b.moving ? Math.abs(sin(g)) * 5 : 0;

    groundShadow(ctx, 0, 112);
    for (const [x, o, far] of [[-46, 0, true], [40, PI, false]]) {
      const lift = b.moving ? max(0, sin(g + o)) * 18 : 0;
      const spread = fall * (far ? -44 : -62);
      leg(ctx, GUARDIAN.legs(far), x * 0.6, -112 + sink - bounce * 0.5, x + spread + (b.moving ? cos(g + o) * 24 : 0), -14 - lift, -1);
    }

    ctx.save();
    ctx.translate(0, sink - bounce + idle);
    if (fall) {
      ctx.translate(0, -110);
      ctx.rotate(fall * 0.13);
      ctx.translate(0, 110);
    }
    const inHull = (x, y) => {
      // Arms hang in world space, so their hands stay on the ground as the hull tilts.
      const a = fall * 0.13;
      return [x * cos(a) - (y + 110) * sin(a), x * sin(a) + (y + 110) * cos(a) - 110 + sink - bounce + idle];
    };
    ctx.restore();

    const arm = (far) => {
      const [sx, sy] = inHull(far ? 64 : 88, far ? -210 : -192);
      const late = far ? clamp(slam * 1.06 - 0.03, 0, 1) : slam;
      let [ex, ey] = reachOf(late, sin(t * 1.6 + (far ? 1.4 : 0)) * 4);
      if (far) {
        ex += 22 - late * 34;
        ey -= 16 * (1 - late) + (late > 0.9 ? 12 : 0);
      }
      ex = lerp(ex, far ? 168 : 132, fall);
      ey = lerp(ey, far ? -40 : -30, fall);
      leg(ctx, GUARDIAN.arms(far), sx, sy, ex, ey, 1);
    };
    arm(true);

    ctx.save();
    ctx.translate(0, sink - bounce + idle);
    ctx.translate(0, -110);
    ctx.rotate(fall * 0.13);
    ctx.translate(0, 110);
    stamp(ctx, GUARDIAN.waist());

    // Drone bay on the back
    const bay = b.bay || 0;
    stamp(ctx, GUARDIAN.bay(), -84, -228, -0.3);
    if (bay > 0.05) glow(ctx, -84, -228, 40 * bay, "#ff5348", 0.8);
    stamp(ctx, GUARDIAN.hatch(), -88, -238, -0.3 - bay * 2.1);

    stamp(ctx, GUARDIAN.mount());
    stamp(ctx, GUARDIAN.hull(hurt));

    // The scanner sweeps along the visor, stutters when damaged and dies with the machine.
    const flicker = hurt > 1 && sin(t * 23) + sin(t * 9.7) > 1.1 ? 0.25 : 1;
    const eye = power * flicker;
    if (eye > 0.02) {
      const scan = 0.5 + sin(t * 1.7) * 0.5;
      line(ctx, 0, -218, 54, -214, alpha("#ff3a30", eye * 0.7), 3.4);
      line(ctx, 54, -214, 82, -203, alpha("#ff3a30", eye * 0.7), 3.4);
      const sx = lerp(6, 74, scan);
      const sy = sx < 54 ? lerp(-218, -214, sx / 54) : lerp(-214, -203, (sx - 54) / 28);
      oval(ctx, sx, sy, 7, 2.6, alpha("#ffe3dc", eye));
      glow(ctx, sx, sy, 34, "#ff3a30", 0.8 * eye);
    }
    for (let i = 0; i < 2; i++) glow(ctx, i ? -75 : -93, i ? -252 : -244, 12, "#ff8a3d", (0.45 + hurt * 0.2) * power);

    // The armor doors slide apart to show the reactor.
    const heat = open * power;
    ctx.save();
    ctx.beginPath();
    ctx.rect(-9, -201, 64, 60);
    ctx.clip();
    if (open > 0.02) {
      const lit = power > 0.05;
      oval(ctx, 23, -171, 28, 28, "#22272e", INK, 2);
      // Coils turning around the core
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * TAU + t * 1.4 * power;
        ctx.beginPath();
        ctx.arc(23, -171, 22.5, a, a + 0.7);
        ctx.strokeStyle = i % 2 ? "#59636e" : lit ? "#ff9a3a" : "#4a3a30";
        ctx.lineWidth = 6;
        ctx.lineCap = "butt";
        ctx.stroke();
      }
      oval(ctx, 23, -171, 16, 16, lit ? "#ff8a24" : "#2c1f1c", INK, 2);
      oval(ctx, 23, -171, 12, 12, lit ? "#ffd45c" : "#3d2620");
      const beat = 7.5 + sin(t * 12) * 1.4 * power;
      oval(ctx, 23, -171, beat, beat, lit ? alpha("#ffffff", max(0.15, power)) : "#5e2c1c");
      if (lit) for (const y of [-181, -161]) line(ctx, 9, y, 37, y, alpha("#3a1c10", 0.55), 3);
    }
    stamp(ctx, GUARDIAN.door(), 23, -186 - open * 28);
    ctx.save();
    ctx.translate(23, -156 + open * 28);
    ctx.scale(1, -1);
    stamp(ctx, GUARDIAN.door());
    ctx.restore();
    ctx.restore();
    if (heat > 0.05) glow(ctx, 23, -171, 84 * heat, "#ff9a30", 0.75 + sin(t * 12) * 0.2);
    else if (hurt && power > 0.5) glow(ctx, 23, -171, 40, "#ff7a30", 0.18 * hurt + sin(t * 5) * 0.06);

    // Cannon
    ctx.save();
    ctx.translate(-30, -246);
    ctx.rotate(lerp(b.aim || 0, 0.55, fall));
    stamp(ctx, GUARDIAN.cannon(hurt));
    if (b.charge) {
      for (let i = 0; i < 4; i++) glow(ctx, 28 + i * 9, 0, 10, "#ff4a3d", b.charge * 0.8);
      glow(ctx, 86, 0, 22 + b.charge * 34, "#ff4a3d", 0.9);
    }
    ctx.restore();

    if (hurt) {
      smoke(ctx, -48, -152, t, 0.1, 0.8);
      sparks(ctx, 74, -168, t, 0.4);
    }
    if (hurt > 1) {
      smoke(ctx, -84, -176, t, 0.5, 1.2);
      smoke(ctx, 26, -236, t, 0.8, 0.8);
      sparks(ctx, -30, -204, t, 0.9);
      sparks(ctx, 40, -130, t, 0.65);
    }
    ctx.restore();
    arm(false);
  }

  poses.guardian = ["guardian", [0, 1, 2].map((hurt) => ({ time: 0, hurt }))];
  Object.assign(MQ.BossArt, { guardian });
})(window.MQ);
