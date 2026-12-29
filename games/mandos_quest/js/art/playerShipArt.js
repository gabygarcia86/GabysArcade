/*
 * Mando's gunship, facing +x, with 0,0 in the middle of its hit area. The hull, engines and
 * every upgrade are painted once, then put together each frame, so the engines can swivel and
 * the guns recoil. Barrels end where spaceWeaponManager.js fires from: 1 unit in play is 1.92 here.
 */
(function (MQ) {
  const { poly, oval, line, glow, box, path, metal, shade, alpha, rng, clamp, makeCanvas } = MQ.U;
  const { part, armor, scorch, crack } = MQ.BossKit;
  const { machinery, torn, burning, sparks } = MQ.BossShip.tools;
  const { sin, cos, max, min, PI } = Math;
  const INK = MQ.INK;
  const TAU = MQ.TAU;

  const PLAY = 0.52; // The size in the space stages. Story scenes are larger, and get their own sharper parts.
  const C = { hull: "#a9b2ba", plate: "#c3cad0", dark: "#4a535d", deep: "#2b323a", rust: "#b4492f", gold: "#e2b14a", steel: "#737d87" };

  /* ---------- Painted parts ---------- */

  const DOME = { x: -6, y: -28, rx: 44, ry: 43 };
  const ENGINE_FAR = { x: -62, y: -34 };
  const ENGINE_NEAR = { x: -58, y: 21 };
  const NOZZLE = -46; // The end of an engine, from its middle.

  function canopyPath(c) {
    c.beginPath();
    c.moveTo(44, -15);
    c.quadraticCurveTo(43, -48, 58, -56);
    c.quadraticCurveTo(80, -63, 96, -45);
    c.quadraticCurveTo(108, -30, 116, -14);
    c.closePath();
  }

  // Bare metal shows where the paint has worn off.
  function worn(c, points, color, seed, count) {
    poly(c, points, color, alpha(INK, 0.65), 1.4);
    c.save();
    path(c, points);
    c.clip();
    const random = rng(seed);
    const xs = points.filter((_, i) => !(i % 2));
    const ys = points.filter((_, i) => i % 2);
    const [x0, x1, y0, y1] = [min(...xs), max(...xs), min(...ys), max(...ys)];
    for (let i = 0; i < count; i++) {
      const x = random.range(x0, x1);
      const y = random() < 0.5 ? random.range(y0, y0 + 3) : random.range(y1 - 3, y1);
      poly(c, [x - 5, y, x, y - 2.4, x + 5, y - 0.5, x + 1, y + 2.2], C.plate);
    }
    c.restore();
  }

  const PARTS = {
    // hurt is 0 to 3. trim is the paint: rust red, or gold for the Vanguard ship.
    hull: [[-92, -42, 240, 80], (c, hurt, trim) => {
      // Tail block and the spine behind the passenger dome
      armor(c, [-86, -18, -62, -20, -62, 16, -86, 12], C.dark);
      for (let i = 0; i < 3; i++) line(c, -80 + i * 6, -10, -80 + i * 6, 8, "#20262d", 2.6);
      armor(c, [-74, -22, -60, -33, 44, -33, 62, -22, 112, -17, 131, -8, 139, 0, 131, 9, 100, 19, 44, 27, -62, 27, -74, 14], C.hull);
      machinery(c, -72, -30, 18, 14, 5, 5, C.steel);
      // Belly, in shade
      armor(c, [-60, 13, 104, 9, 99, 18, 44, 26, -60, 26], C.steel, { edge: 2 });
      for (let i = 0; i < 4; i++) line(c, 4 + i * 8, 24, 9 + i * 8, 14, "#39414a", 3);
      box(c, 56, 13, 22, 8, 2, C.deep, INK, 1.4);
      // Flank plates
      armor(c, [-50, -25, -12, -25, -20, 10, -56, 10], C.plate, { edge: 2, bolts: [-46, -20, -52, 5] });
      armor(c, [-6, -25, 40, -25, 52, -13, 42, 9, -14, 10], C.plate, { edge: 2 });
      worn(c, [-54, -4, 36, -8, 44, -13, 51, -13, 43, 5, -56, 7], trim, 4, 11);
      line(c, -54, -9, 34, -12, trim, 2.6);
      // Nose: bare metal, with a painted band and the gun port
      armor(c, [84, -20, 112, -17, 131, -8, 139, 0, 131, 9, 100, 19, 84, 20, 92, 0], C.plate, { edge: 2 });
      worn(c, [96, -19, 107, -18, 114, 0, 106, 17, 96, 19, 103, 0], trim, 9, 4);
      armor(c, [122, -8, 134, -6, 141, 0, 134, 7, 122, 8], C.deep, { edge: 1.4 });
      // Nose art: a small friend with big ears
      oval(c, 13, -17, 9.5, 7, "#22303a", alpha(INK, 0.8), 1.2);
      poly(c, [11, -18, 1, -22, 5, -15, 11, -14], "#8fc46f");
      poly(c, [15, -18, 25, -22, 21, -15, 15, -14], "#8fc46f");
      oval(c, 13, -17, 4.6, 4.2, "#9bd07a");
      for (const x of [11.2, 14.8]) oval(c, x, -17, 1.1, 1.3, "#14181c");

      if (hurt) {
        scorch(c, 66, 2, 9, 4);
        crack(c, [-34, -26, -30, -18, -37, -12, -30, -2, -35, 5], 2.4);
      }
      if (hurt > 1) {
        torn(c, [2, -8, 20, -12, 36, -7, 32, 6, 14, 9, -2, 5], 3);
        scorch(c, 112, 5, 8, 11);
        crack(c, [84, -19, 88, -9, 83, -3, 90, 6], 2.2);
      }
      if (hurt > 2) {
        torn(c, [-58, 8, -40, 4, -22, 9, -24, 24, -46, 26, -60, 22], 8);
        scorch(c, 44, 18, 9, 21);
      }
    }],

    engine: [[-52, -24, 104, 48], (c, hurt, trim, far) => {
      // Nozzle petals
      armor(c, [-46, -11, -30, -15, -30, 15, -46, 11], C.deep);
      for (const y of [-6, 0, 6]) line(c, -44, y * 0.9, -32, y * 1.2, "rgba(150,164,178,0.5)", 1.8);
      armor(c, [-34, -17, 22, -18, 38, -12, 42, 0, 38, 13, 22, 18, -34, 17], far ? C.steel : C.hull);
      // Heat vents, a painted band and the intake
      armor(c, [-26, -10, 6, -10, 4, 9, -26, 9], C.dark, { edge: 1.6 });
      for (let i = 0; i < 4; i++) line(c, -20 + i * 7, -6, -20 + i * 7, 5, "#1b2027", 3);
      worn(c, [12, -18, 21, -18, 23, 0, 21, 18, 12, 18], trim, 6, 4);
      poly(c, [29, -16, 38, -12, 42, 0, 38, 13, 29, 16, 33, 0], C.deep, INK, 1.6);
      line(c, 38, -7, 40, 0, "#8fb4c8", 2);
      if (hurt > 1) scorch(c, 0, -6, 9, 17);
      if (hurt > 2) torn(c, [-22, -14, -6, -17, 10, -14, 6, 2, -12, 6, -24, 0], 12);
    }],

    // Upgrades
    cannon: [[-50, -10, 104, 20], (c) => {
      armor(c, [-8, -3, 44, -2.6, 44, 2.6, -8, 3], C.steel, { edge: 1.2 });
      armor(c, [36, -4.6, 50, -4.6, 50, 4.6, 36, 4.6], C.deep, { edge: 1.2 });
      armor(c, [-44, -5, -36, -7, -2, -7, 4, -4, 4, 4, -2, 7, -44, 6], C.dark, { edge: 1.6 });
      line(c, -30, 0, -10, 0, "#7fd4ff", 3);
    }],
    heavy: [[-14, -10, 50, 20], (c) => {
      armor(c, [-10, -7, 6, -7, 12, -3.4, 30, -3.4, 30, 3.4, 12, 3.4, 6, 7, -10, 7], C.steel, { edge: 1.4 });
      for (let i = 0; i < 3; i++) line(c, 14 + i * 5, -3, 14 + i * 5, 3, "#1b2027", 2);
      line(c, -6, 0, 4, 0, "#7fd4ff", 2.6);
    }],
    fan: [[-14, -13, 28, 26], (c) => {
      armor(c, [-11, -7, -3, -11, 9, -9, 11, 0, 9, 9, -3, 11, -11, 7], C.dark, { edge: 1.8 });
      oval(c, 0, 0, 4.4, 4.4, "#ffd45c", INK, 1.4);
    }],
    fanBarrel: [[-2, -6, 46, 12], (c) => {
      armor(c, [0, -3.2, 34, -2.4, 34, 2.4, 0, 3.2], C.steel, { edge: 1 });
      armor(c, [28, -4, 40, -3.4, 40, 3.4, 28, 4], "#e8b63c", { edge: 1 });
    }],
    tail: [[-46, -12, 60, 24], (c) => {
      armor(c, [-40, -3, -8, -3.4, -8, 3.4, -40, 3], C.steel, { edge: 1 });
      armor(c, [-43, -4.4, -34, -4.4, -34, 4.4, -43, 4.4], "#c9639a", { edge: 1 });
      armor(c, [-14, -8, 4, -9, 10, -4, 10, 5, 4, 9, -14, 8], C.dark, { edge: 1.6 });
    }],
    rack: [[-28, -12, 56, 24], (c) => {
      for (const y of [-3.4, 3.8]) {
        poly(c, [18, y - 3.2, 26, y, 18, y + 3.2], "#ff8a3d", INK, 1.2);
        line(c, 10, y, 18, y, "#d9dee2", 5.4, "butt");
      }
      armor(c, [-24, -6, -18, -9, 14, -9, 14, 9, -18, 9, -24, 6], C.dark, { edge: 1.8 });
      line(c, -14, 0, 6, 0, "#ff9b4d", 3);
    }],
    prong: [[-16, -12, 68, 16], (c) => {
      armor(c, [-12, -8, 8, -9, 44, -3, 47, 1, 34, 0, -12, 1], "#57496e", { edge: 1.6 });
      line(c, 0, -4, 34, -1.6, "#c58cff", 2.4);
    }],
  };

  const made = new Map();

  function piece(name, small, ...variant) {
    const key = `gunship ${name} ${small} ${variant.join(" ")}`;
    let p = made.get(key);
    if (p) return p;
    const [[x, y, w, h], paint] = PARTS[name];
    const s = small ? PLAY : 1;
    const pad = small ? 2 : 4;
    p = part(key, [x * s - pad, y * s - pad, w * s + pad * 2, h * s + pad * 2], (c) => {
      c.scale(s, s);
      paint(c, ...variant);
    }, { rim: "#ffffff", shadow: 0.34, outline: (name === "hull" || name === "engine" ? 1.5 : 1.1) * (small ? 1 : 1.7) });
    made.set(key, p);
    return p;
  }

  function put(ctx, v, p, x = 0, y = 0, angle = 0, flip = 1) {
    ctx.save();
    ctx.translate(x, y);
    if (angle) ctx.rotate(angle);
    if (v.small) ctx.scale(1 / PLAY, flip / PLAY);
    else if (flip < 0) ctx.scale(1, -1);
    ctx.drawImage(p.canvas, p.x, p.y, p.w, p.h);
    // A hit lights up the metal itself, so the crew stays visible.
    if (v.flash) {
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha *= 0.6;
      ctx.drawImage(p.canvas, p.x, p.y, p.w, p.h);
    }
    ctx.restore();
  }

  /* ---------- Moving pieces ---------- */

  function exhaust(ctx, r, t, seed, power, boost) {
    if (power < 0.03) return;
    const flicker = sin(t * 43 + seed) * 0.08 + sin(t * 27 + seed * 3) * 0.07;
    const length = r * (5.4 + boost * 0.9) * power * (1 + flicker);
    const outer = boost ? "#5ff0c0" : "#5fc4ff";
    glow(ctx, -r * 0.5, 0, r * 3.6 * min(1.25, power), "#7fd4ff", 0.75);
    if (boost) glow(ctx, -length * 0.6, 0, r * (1.6 + boost * 0.35), "#7dffb2", 0.55);
    for (const [width, reach, color] of [[1, 1, alpha(outer, 0.42)], [0.72, 0.74, alpha("#a5e6ff", 0.7)], [0.42, 0.5, "#ffffff"]]) {
      const l = length * reach;
      ctx.beginPath();
      ctx.moveTo(0, -r * width);
      ctx.bezierCurveTo(-l * 0.3, -r * width * 1.15, -l * 0.6, -r * width * 0.4, -l, 0);
      ctx.bezierCurveTo(-l * 0.6, r * width * 0.4, -l * 0.3, r * width * 1.15, 0, r * width);
      ctx.fillStyle = color;
      ctx.fill();
    }
  }

  // The engines swivel against a climb or dive.
  function engine(ctx, v, at, far) {
    const { hurt, time: t, levels } = v;
    ctx.save();
    ctx.translate(at.x, at.y);
    ctx.rotate(-v.bank * 0.13);
    ctx.save();
    ctx.translate(NOZZLE, 0);
    // The near engine misfires once the ship is badly damaged.
    const miss = hurt > 2 && !far && sin(t * 21) + sin(t * 8.3) < 0.1 ? 0.35 : 1;
    exhaust(ctx, far ? 9 : 10.5, t, far ? 2 : 5, v.thrust * miss, levels.speed);
    ctx.restore();
    put(ctx, v, piece("engine", v.small, far ? 0 : hurt, v.vanguard ? C.gold : C.rust, far));
    if (v.thrust > 0) {
      const heat = 0.35 + clamp(v.thrust - 0.6, 0, 0.7) * 0.8;
      for (let i = 0; i < 4; i++) {
        // Speed Up lights the vents green, one more for each level.
        const boosted = i > 0 && i <= levels.speed;
        line(ctx, -20 + i * 7, -5, -20 + i * 7, 4, boosted ? "#7dffb2" : alpha("#6fd0ff", heat * 0.7), 2);
      }
      if (levels.speed) glow(ctx, -10, 0, 16 + levels.speed * 3, "#7dffb2", 0.45);
    }
    ctx.restore();
  }

  function passenger(ctx, v) {
    const { x, y, rx, ry } = DOME;
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, PI, TAU);
    ctx.ellipse(x, y, rx, 14, 0, 0, PI);
    ctx.closePath();
    const back = ctx.createLinearGradient(0, y - ry, 0, y + 10);
    back.addColorStop(0, v.crew ? "rgba(26,52,70,0.75)" : "#24475c");
    back.addColorStop(1, "#0f1a22");
    ctx.fillStyle = back;
    ctx.fill();
    ctx.restore();
    if (!v.crew) return;
    // Padded seat, then Baby G. His ears trail behind the ship's movement.
    box(ctx, x - 21, y - 22, 42, 40, 14, "#6b3f30", INK, 2);
    box(ctx, x - 15, y - 17, 30, 30, 10, "#8a5542");
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(x, y, rx - 1, ry - 1, 0, PI, TAU);
    ctx.rect(x - rx + 1, y - 1, rx * 2 - 2, 20);
    ctx.clip();
    ctx.translate(x, y - 3);
    ctx.rotate(-v.bank * 0.12);
    ctx.scale(1.04, 1.04);
    MQ.CharacterArt.baby(ctx, v.mood, v.time, { pram: false, ears: v.bank * 0.22 });
    ctx.restore();
  }

  function dome(ctx, v) {
    const { x, y, rx, ry } = DOME;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, PI, TAU);
    ctx.fillStyle = v.crew ? "rgba(150,225,255,0.1)" : "rgba(120,200,240,0.22)";
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4.6;
    ctx.stroke();
    ctx.strokeStyle = "#cfeeff";
    ctx.lineWidth = 2.2;
    ctx.stroke();
    // Reflections
    ctx.lineCap = "round";
    ctx.strokeStyle = "rgba(255,255,255,0.6)";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(x, y, rx - 8, ry - 7, 0, PI * 1.12, PI * 1.36);
    ctx.stroke();
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(x, y, rx - 7, ry - 6, 0, PI * 1.76, PI * 1.88);
    ctx.stroke();
    if (v.hurt > 1) crack(ctx, [x + 40, y - 14, x + 30, y - 20, x + 27, y - 29, x + 18, y - 33], 1.8, "rgba(240,252,255,0.9)");
    // The metal collar holds the glass
    box(ctx, x - rx - 5, y - 4, rx * 2 + 10, 9, 4, metal(ctx, v.vanguard ? C.gold : C.steel, y - 4, y + 5), INK, 2);
    for (let i = 0; i < 6; i++) line(ctx, x - 36 + i * 14.4, y + 0.5, x - 32 + i * 14.4, y + 0.5, "rgba(20,24,30,0.7)", 2);
  }

  function cockpit(ctx, v) {
    canopyPath(ctx);
    ctx.fillStyle = v.crew ? "#101a22" : "#1c3a4c";
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 5;
    ctx.stroke();
    if (v.crew) {
      ctx.save();
      canopyPath(ctx);
      ctx.clip();
      box(ctx, 47, -48, 13, 38, 5, "#6b3f30", INK, 1.6);
      glow(ctx, 102, -20, 34, "#7fd4ff", 0.8);
      poly(ctx, [56, -10, 59, -25, 70, -29, 82, -26, 90, -10], metal(ctx, "#8d98a2", -29, -12), INK, 1.6);
      ctx.translate(75, -37 + sin(v.time * 1.9) * 0.4);
      ctx.rotate(v.bank * 0.1);
      ctx.scale(1.04, 1.04);
      MQ.CharacterArt.helmet(ctx, v.look, v.time);
      ctx.restore();
    }
    // Glass, frame and glare
    canopyPath(ctx);
    ctx.fillStyle = v.crew ? "rgba(130,210,245,0.12)" : "rgba(120,200,240,0.25)";
    ctx.fill();
    ctx.strokeStyle = v.vanguard ? C.gold : "#98a3ad";
    ctx.lineWidth = 2.6;
    ctx.stroke();
    line(ctx, 96, -45, 104, -16, INK, 4.6);
    line(ctx, 96, -45, 104, -16, v.vanguard ? C.gold : "#98a3ad", 2.2);
    line(ctx, 58, -51, 68, -54, "rgba(255,255,255,0.75)", 3);
    line(ctx, 50, -38, 52, -44, "rgba(255,255,255,0.5)", 2.4);
    if (v.hurt > 2) crack(ctx, [113, -20, 105, -24, 107, -31, 100, -36], 1.8, "rgba(240,252,255,0.9)");
  }

  const FAN = [0.2, 0.38];

  function guns(ctx, v) {
    const { levels, small, kick, time: t } = v;
    const back = kick * 5;
    const shot = v.vanguard ? "#9dffcf" : "#8fe6ff";
    const laser = levels.laser > 0;
    if (levels.spread) {
      for (let i = levels.spread - 1; i >= 0; i--) {
        for (const side of [-1, 1]) put(ctx, v, piece("fanBarrel", small), 68 - cos(FAN[i]) * back * 0.6, 2 + side * 3, side * FAN[i] * 1.25);
      }
      put(ctx, v, piece("fan", small), 66, 2);
      if (kick) for (const side of [-1, 1]) glow(ctx, 112, 2 + side * 14, 16, "#ffd45c", kick);
    }
    if (levels.twin > 1 || !laser) put(ctx, v, piece("heavy", small), 124 - back + (levels.twin > 1 ? 4 : -4), 0, 0);
    if (laser) {
      const heat = 0.35 + v.charge * 0.65;
      const open = 5 + v.charge * 4;
      for (const side of [-1, 1]) put(ctx, v, piece("prong", small), 112, side * open, side * v.charge * -0.06, side > 0 ? -1 : 1);
      const r = 3 + levels.laser + v.charge * 2.5;
      glow(ctx, 154, 0, 20 + levels.laser * 6 + v.charge * 16, "#c58cff", heat);
      oval(ctx, 152, 0, r, r * (1 + sin(t * 30) * 0.12), "#f1e2ff", "#a45cff", 2);
    }
    if (levels.twin) put(ctx, v, piece("cannon", small), 82 - back, 21);
    if (!kick) return;
    const flare = (x, y, size) => {
      glow(ctx, x, y, size * 1.5, shot, kick);
      poly(ctx, [x - 2, y - size * 0.24, x + size * 0.8, y, x - 2, y + size * 0.24], alpha("#ffffff", 0.9 * kick));
    };
    if (levels.twin) for (const y of [-21, 21]) flare(128, y, 24);
    if (levels.twin !== 1) flare(levels.twin ? 154 : 146, 0, levels.twin ? 28 : 24);
  }

  /* ---------- The whole ship ---------- */

  // The parts of a view that a caller can leave out.
  const NONE = { speed: 0, twin: 0, spread: 0, rear: 0, missile: 0, shield: 0, laser: 0 };
  const view = (options) => ({
    time: 0, thrust: 1, hp: 1, flash: false, mood: "idle", look: null, levels: NONE, vanguard: false,
    kick: 0, bank: 0, charge: 0, landed: false, small: true, crew: false, hurt: 0, ...options,
  });

  function build(ctx, v) {
    const { levels, small, time: t } = v;
    v.crew = !!v.look;
    v.hurt = v.hp >= 0.75 ? 0 : v.hp >= 0.5 ? 1 : v.hp >= 0.25 ? 2 : 3;
    const trim = v.vanguard ? C.gold : C.rust;

    engine(ctx, v, ENGINE_FAR, true);
    if (levels.twin) put(ctx, v, piece("cannon", small), 82 - v.kick * 5, -21);
    if (levels.rear) {
      const back = v.kick * 4;
      if (levels.rear > 1) for (const side of [-1, 1]) put(ctx, v, piece("tail", small), -80 + back, -6 + side * 3, side * 0.24);
      put(ctx, v, piece("tail", small), -78 + back, -6);
      if (v.kick) glow(ctx, -124, -8, 24, "#ff9bd2", v.kick);
    }
    passenger(ctx, v);
    if (v.landed) {
      for (const x of [52, 84]) {
        line(ctx, x - 5, 18, x, 38, INK, 8);
        line(ctx, x - 5, 18, x, 38, C.steel, 4.4);
        box(ctx, x - 10, 36, 20, 6, 2, C.dark, INK, 1.8);
      }
    }
    if (levels.missile > 1) put(ctx, v, piece("rack", small), -48, 46);
    cockpit(ctx, v);
    put(ctx, v, piece("hull", small, v.hurt, trim));
    dome(ctx, v);
    if (levels.missile) put(ctx, v, piece("rack", small), 16, 33);
    engine(ctx, v, ENGINE_NEAR, false);
    guns(ctx, v);

    // Navigation lights
    if (v.thrust > 0) {
      const blink = (t * 1.1) % 1 < 0.12 ? 1 : 0.15;
      oval(ctx, -68, -28, 2.6, 2.6, blink > 0.5 ? "#ff8a80" : "#8c2f2a");
      glow(ctx, -68, -28, 20, "#ff5348", blink);
    }
    if (v.hurt > 1) sparks(ctx, 20, -2, t, 0.3);
    if (v.hurt > 2) {
      ctx.save();
      ctx.translate(-44, 14);
      ctx.scale(-1, 1);
      burning(ctx, 0, 0, t, 0.4, 1.1);
      ctx.restore();
      sparks(ctx, 96, -20, t, 0.75);
    }
    if (v.flash) glow(ctx, 10, 0, 120, "#ff5348", 0.4);
  }

  function draw(ctx, options) {
    ctx.save();
    ctx.scale(PLAY, PLAY);
    build(ctx, view(options));
    ctx.restore();
  }

  // Paints everything before the stage, so nothing is painted in the middle of it.
  function prepare(look, vanguard) {
    const ctx = makeCanvas(1, 1).getContext("2d");
    const levels = { speed: 3, twin: 2, spread: 2, rear: 2, missile: 2, shield: 1, laser: 2 };
    for (const hp of [1, 0.6, 0.4, 0.1]) draw(ctx, { look, vanguard, levels, hp });
    draw(ctx, { look, vanguard });
    for (const kind of Object.keys(SHIELDS)) bubble(kind);
  }

  /* ---------- Shields and the laser ---------- */

  const SHIELDS = {
    energy: { rx: 82, ry: 46, color: "#9db0ff", lit: "#dfe6ff" },
    deflector: { rx: 92, ry: 54, color: "#5fd4ff", lit: "#e2faff" },
  };
  const bubbles = new Map();

  // Clear in the middle and bright at the edge, with a honeycomb that fades inwards.
  function bubble(kind) {
    let b = bubbles.get(kind);
    if (b) return b;
    const { rx, ry, color, lit } = SHIELDS[kind];
    const [w, h] = [rx * 2 + 16, ry * 2 + 16];
    const canvas = makeCanvas(w * 2, h * 2);
    const c = canvas.getContext("2d");
    c.scale(2, 2);
    c.translate(w / 2, h / 2);
    c.save();
    c.beginPath();
    c.ellipse(0, 0, rx, ry, 0, 0, TAU);
    c.clip();
    const size = 9;
    for (let row = -8; row <= 8; row++) {
      for (let col = -8; col <= 8; col++) {
        const x = (col + (row % 2 ? 0.5 : 0)) * size * 1.74;
        const y = row * size * 1.5;
        const d = Math.hypot(x / rx, y / ry);
        if (d < 0.55 || d > 1.1) continue;
        const cell = [];
        for (let i = 0; i < 6; i++) cell.push(x + sin((i / 6) * TAU) * size * 0.93, y + cos((i / 6) * TAU) * size * 0.93);
        poly(c, cell, alpha(color, (d - 0.55) * 0.3), alpha(lit, (d - 0.55) * 0.8), 1);
      }
    }
    c.scale(1, ry / rx);
    const fill = c.createRadialGradient(0, 0, rx * 0.5, 0, 0, rx);
    fill.addColorStop(0, alpha(color, 0.03));
    fill.addColorStop(0.75, alpha(color, 0.12));
    fill.addColorStop(1, alpha(color, 0.5));
    c.fillStyle = fill;
    c.fillRect(-rx, -rx, rx * 2, rx * 2);
    c.restore();
    oval(c, 0, 0, rx, ry, null, alpha(color, 0.5), 6);
    oval(c, 0, 0, rx, ry, null, lit, 2);
    b = { canvas, w, h, rx, ry, lit };
    bubbles.set(kind, b);
    return b;
  }

  // strength runs from 0 to 1. A weak shield flickers and thins out.
  function shield(ctx, kind, x, y, t, strength) {
    const { canvas, w, h, rx, ry, lit } = bubble(kind);
    const pulse = 1 + sin(t * 7) * 0.012;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(pulse, pulse);
    ctx.globalAlpha *= clamp(0.4 + strength * 0.6 + (strength < 0.35 ? sin(t * 38) * 0.14 : 0), 0, 1);
    ctx.drawImage(canvas, -w / 2, -h / 2, w, h);
    // Light runs around the edge.
    ctx.lineCap = "round";
    ctx.strokeStyle = lit;
    ctx.lineWidth = 3.4;
    for (let i = 0; i < 2; i++) {
      const a = (kind === "energy" ? -1 : 1) * t * 1.7 + i * PI;
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, a, a + 0.55);
      ctx.stroke();
    }
    ctx.restore();
  }

  function beam(ctx, x, y, half, t) {
    const right = MQ.VW;
    // Each layer opens from the emitter, then runs straight.
    for (const [width, color] of [[1.6, "rgba(172,104,255,0.35)"], [1.1, "rgba(196,130,255,0.6)"], [0.7, "#e2c4ff"], [0.32, "#ffffff"]]) {
      const h = half * width;
      poly(ctx, [x - 4, y - h * 0.2, x + 34, y - h, right, y - h, right, y + h, x + 34, y + h, x - 4, y + h * 0.2], color);
    }
    // Two strands wind around it.
    for (const side of [-1, 1]) {
      ctx.beginPath();
      for (let px = x; px <= right; px += 14) ctx.lineTo(px, y + sin(px * 0.045 - t * 46) * half * 1.25 * side * min(1, (px - x) / 60));
      ctx.strokeStyle = "rgba(233,208,255,0.85)";
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    glow(ctx, x + 4, y, 26 + half * 2.4, "#c58cff", 1);
    glow(ctx, x + 2, y, 12 + half, "#ffffff", 0.9);
  }

  // Story scenes, the main menu and the parked ship in level 1.
  MQ.VehicleArt.register("gunship", (ctx, time, thrust, options) => {
    build(ctx, view({ time, thrust, landed: thrust <= 0.3, hp: options?.smoke ? 0.4 : 1, small: (options?.scale ?? 1) < 0.8 }));
  });

  MQ.PlayerShip = { draw, prepare, shield, beam };
})(window.MQ);
