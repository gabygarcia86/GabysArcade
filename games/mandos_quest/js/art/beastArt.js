/* The creatures: Mudhorn, Krayt Dragon, Mythosaur and the Nevarro Reptavians. */
(function (MQ) {
  const { poly, oval, line, glow, shade, mix, alpha, rng, lerp, clamp, smooth } = MQ.U;
  const { part, stamp, smoothShape, trace, fillShape, fur, hide, horn, plate, crack, scar, groundShadow, leg, eye, stars, tube, aboveGround, poses } = MQ.BossKit;
  const { sin, cos, min, max, PI } = Math;
  const INK = MQ.INK;
  const TAU = MQ.TAU;

  /* ---------- Mudhorn ---------- */

  const COAT = { light: "#b0855c", base: "#775540", dark: "#3f2b21" };
  const LEATHER = "#75604f";

  const MUDHORN = {
    body: (hurt) => part(`mudhorn body ${hurt}`, [-215, -235, 345, 235], (c) => {
      const shape = fillShape(c, [-160, -92, -164, -128, -138, -158, -92, -166, -48, -168, -10, -188, 36, -194, 74, -174, 92, -138, 86, -94, 58, -66, 8, -56, -60, -54, -122, -60, -150, -72], COAT.dark);
      fur(c, shape, COAT, { seed: 42, length: 27, width: 13, lean: 0.35, gap: 10 });
      // Dried mud along the belly.
      const random = rng(9);
      for (let i = 0; i < 30; i++) oval(c, random.range(-140, 66), random.range(-74, -46), random.range(3, 9), random.range(2, 5), alpha("#5b4632", 0.8));
      if (hurt) scar(c, -40, -98, 46, 0.5);
      if (hurt > 1) scar(c, -112, -112, 40, 0.8);
      // Overlapping plates grow out of the coat along the spine.
      const PLATES = [[-146, -138, -0.95, 44, 25], [-116, -156, -0.42, 52, 30], [-78, -160, -0.1, 56, 33], [-40, -165, -0.28, 60, 37], [0, -181, -0.36, 64, 41], [44, -186, 0.12, 62, 41]];
      PLATES.forEach(([x, y, angle, w, h], i) => {
        if (hurt > 1 && i === 2) return;
        plate(c, x, y, angle, w, h, i % 2 ? "#7d705f" : "#867864");
      });
      if (hurt) crack(c, [-2, -216, 6, -200, -6, -192, 4, -176]);
      if (hurt > 1) {
        crack(c, [-122, -182, -114, -172, -122, -164, -112, -154]);
        crack(c, [52, -222, 44, -208, 56, -198, 48, -184]);
      }
      // Tufts over the lower edges bed the plates into the coat.
      const roots = smoothShape([-152, -132, -116, -150, -78, -156, -40, -160, 0, -176, 44, -182, 72, -170, 70, -160, 40, -172, 0, -166, -40, -150, -78, -146, -116, -140, -148, -124]);
      fur(c, roots, { light: COAT.light, base: COAT.light, dark: COAT.base }, { seed: 5, length: 17, width: 10, lean: 0.35, gap: 7 });
    }, { shadow: 0.45 }),

    head: (hurt) => part(`mudhorn head ${hurt}`, [-60, -115, 205, 195], (c) => {
      const skull = fillShape(c, [-26, -30, 4, -44, 36, -40, 60, -18, 78, 4, 92, 26, 88, 46, 66, 54, 38, 50, 12, 48, -16, 34, -32, 2], LEATHER);
      c.save();
      trace(c, skull);
      c.clip();
      oval(c, 74, 34, 34, 26, shade(LEATHER, 0.1));
      oval(c, 26, 40, 40, 16, alpha(shade(LEATHER, -0.4), 0.6));
      const random = rng(3);
      for (let i = 0; i < 46; i++) oval(c, random.range(20, 94), random.range(-20, 56), random.range(1, 2.6), random.range(1, 2), alpha(shade(LEATHER, random() > 0.5 ? 0.25 : -0.35), 0.5));
      c.restore();
      for (const [x, y, w] of [[52, 20, 12], [56, 27, 11], [44, 14, 12]]) {
        c.beginPath();
        c.moveTo(x, y);
        c.quadraticCurveTo(x + w * 0.5, y + 5, x + w, y + 1);
        c.strokeStyle = alpha(shade(LEATHER, -0.55), 0.8);
        c.lineWidth = 2;
        c.stroke();
      }
      // Lip and nostril
      c.beginPath();
      c.moveTo(24, 40);
      c.quadraticCurveTo(56, 38, 90, 42);
      c.strokeStyle = alpha("#2a1a14", 0.8);
      c.lineWidth = 2.6;
      c.stroke();
      oval(c, 82, 25, 6, 4.5, "#1d120e", null, 0, 0.5);
      oval(c, 80, 21, 6, 2, alpha("#ffe6c4", 0.35), null, 0, 0.5);

      // Horns: the great one, and the small one behind it.
      horn(c, [36, -24, 40, -44, 34, -66], [62, -8, 58, -42], "#cbb892", 3);
      poly(c, [36, -24, 38, -46, 34, -66, 54, -36, 62, -10], null, INK, 1.8);
      const tip = hurt > 1 ? [133, -74] : [130, -98];
      horn(c, [48, -6, 100, -8, tip[0], tip[1]], [86, 30, 148, -8], "#dcc9a3", 6);
      c.beginPath();
      c.moveTo(48, -6);
      c.quadraticCurveTo(100, -8, tip[0], tip[1]);
      c.quadraticCurveTo(148, -8, 86, 30);
      c.strokeStyle = INK;
      c.lineWidth = 2.2;
      c.stroke();
      if (hurt) crack(c, [96, -20, 104, -10, 100, -2, 112, 2]);
      if (hurt > 1) crack(c, [122, -44, 116, -34, 124, -28]);
      // A rough collar of hide where the horn leaves the snout.
      for (let i = 0; i < 6; i++) oval(c, 50 + i * 7.2, -4 + i * 6.6, 7, 5, shade(LEATHER, i % 2 ? -0.1 : 0.06), alpha(INK, 0.6), 1.4, 0.7);

      // Bony brow
      fillShape(c, [-18, -30, 6, -46, 34, -42, 52, -20, 44, -6, 24, -12, 0, -12], "#94866f", INK, 2.2);
      for (let i = 0; i < 3; i++) line(c, 2 + i * 11, -38 + i * 3, 6 + i * 11, -18 + i * 2, alpha("#4d4233", 0.7), 2);
      if (hurt) crack(c, [20, -44, 16, -32, 24, -26, 20, -14]);

      // Mane and beard
      const mane = smoothShape([-34, -34, -8, -44, 6, -20, 4, 8, 14, 34, 6, 46, -18, 40, -36, 10]);
      fur(c, mane, COAT, { seed: 12, length: 22, width: 11, lean: 0.45, gap: 8 });
    }, { shadow: 0.4 }),

    jaw: () => part("mudhorn jaw", [-30, -24, 110, 70], (c) => {
      fillShape(c, [-14, -8, 14, -4, 44, -2, 60, 2, 62, 12, 44, 20, 12, 20, -12, 10], shade(LEATHER, -0.12));
      for (const x of [22, 33, 44]) fillShape(c, [x - 4, 0, x - 3, -8, x, -11, x + 4, -7, x + 5, 0], "#e6d8b8", INK, 1.3);
      fur(c, smoothShape([-14, 2, 20, 10, 38, 14, 20, 20, -10, 14]), COAT, { seed: 8, length: 18, width: 8, lean: 0.4, gap: 7 });
    }),

    tongue: "#8d3f3a",

    ear: () => part("mudhorn ear", [-50, -26, 66, 44], (c) => {
      fillShape(c, [6, -6, -14, -18, -40, -14, -34, 2, -12, 10, 6, 8], "#6b4d3a");
      fillShape(c, [-2, -2, -16, -11, -32, -10, -24, 0, -8, 5], "#3c2620");
      fur(c, smoothShape([-34, -8, -12, 2, 4, 2, 0, 8, -14, 8]), COAT, { seed: 4, length: 9, width: 6, lean: 0.5, gap: 5 });
    }, { outline: 2 }),

    tail: () => part("mudhorn tail", [-44, -16, 64, 96], (c) => {
      fillShape(c, [-8, -6, 8, -6, 6, 18, 2, 40, -8, 40, -8, 18], COAT.base);
      fur(c, smoothShape([-10, 24, 4, 24, 6, 44, -4, 54, -14, 44]), COAT, { seed: 6, length: 22, width: 8, lean: 0.15, gap: 6 });
    }, { outline: 2 }),

    kit(dark) {
      const o = { dark: dark ? 0.42 : 0 };
      const name = dark ? "far" : "near";
      return {
        upper: 46,
        lower: 46,
        thigh: part(`mudhorn thigh ${name}`, [-50, -50, 100, 130], (c) => {
          const shape = fillShape(c, [-24, -14, -4, -28, 22, -20, 28, 6, 21, 34, 15, 46, -14, 46, -20, 30, -29, 6], COAT.dark);
          fur(c, shape, { light: COAT.base, base: COAT.base, dark: COAT.dark }, { seed: 21, length: 19, width: 11, lean: 0.12, gap: 9 });
        }, { ...o, fade: [-30, 2] }),
        shin: part(`mudhorn shin ${name}`, [-40, -30, 80, 110], (c) => {
          const shape = fillShape(c, [-13, -10, 13, -10, 17, 12, 13, 32, 17, 46, -17, 46, -14, 32, -16, 12], "#4b372a");
          fur(c, shape, { light: COAT.base, base: "#5a4433", dark: "#46362a" }, { seed: 22, length: 13, width: 8, lean: 0.05, gap: 8 });
        }, o),
        foot: part(`mudhorn foot ${name}`, [-40, -24, 90, 54], (c) => {
          fillShape(c, [-17, -8, 14, -10, 28, -2, 36, 8, 34, 14, -20, 14, -24, 4], "#4c3b2e");
          for (const [x, r] of [[2, 8], [16, 9], [29, 8]]) {
            oval(c, x, 14 - r * 0.8, r, r * 0.8, "#5c4938", alpha(INK, 0.6), 1.4);
            fillShape(c, [x + 1, 14 - r * 1.1, x + r * 1.05, 14 - r * 0.7, x + r * 1.2, 14, x + 1, 14], "#d5c49e", INK, 1.5);
          }
          const random = rng(2);
          for (let i = 0; i < 9; i++) oval(c, random.range(-18, 24), random.range(0, 12), random.range(2, 4), 1.8, alpha("#2f241b", 0.7));
        }, { ...o, shadow: 0.35 }),
      };
    },
  };

  function mudhorn(ctx, b) {
    const t = b.time;
    const g = b.gait || 0;
    const rear = b.rear || 0;
    const down = b.fall || 0;
    const hurt = b.hurt || 0;
    const stride = (offset) => (b.moving ? cos(g + offset) * 28 : 0);
    const lift = (offset) => (b.moving ? max(0, sin(g + offset)) * 18 : 0);
    const paw = b.paw ? sin(t * 20) * 18 : 0;
    const breath = sin(t * 2.2) * (down ? 1.2 : 1.6);
    const sink = down * 33;
    const near = MUDHORN.kit(false);
    const far = MUDHORN.kit(true);
    const step = (kit, hx, hy, x, offset, bend, raise = 0, spread = 0) => {
      const up = lift(offset) + raise;
      leg(ctx, kit, hx, hy + sink, x + stride(offset) + spread * down, -14 - up, bend, up > 4 ? 0.3 : 0);
    };

    groundShadow(ctx, -30 + down * 10, 170);
    step(far, -96, -90, -92, 2, 1, 0, 56);
    step(far, 38, -92 - rear * 30, 50, 4.5, -1, rear * 50, 58);

    ctx.save();
    ctx.translate(-90, -70 + sink);
    ctx.rotate(-rear * 0.28 + down * 0.03);
    ctx.translate(90, 70);
    stamp(ctx, MUDHORN.tail(), -158, -118, 0.32 + sin(t * 3) * 0.14 * (1 - down));
    stamp(ctx, MUDHORN.body(hurt), 0, breath * 0.5);
    ctx.restore();

    // The front leg folds under the head once the beast is down.
    const foreleg = () => step(near, 54, -88 - rear * 30, 62 - paw, 3, -1, rear * 62 + Math.abs(paw) * 0.5, 34);
    if (down > 0.3) foreleg();

    ctx.save();
    ctx.translate(-90, -70 + sink);
    ctx.rotate(-rear * 0.28 + down * 0.03);
    ctx.translate(90, 70);
    ctx.save();
    ctx.translate(74 + down * 10, -120 + breath + down * 6);
    ctx.rotate((b.head || 0) * (1 - down) + down * 0.1);
    const open = b.mouth ? 1 : down * 0.25;
    if (open) {
      poly(ctx, [14, 34, 86, 42, 66, 46 + open * 38, 18, 50 + open * 6], "#421714");
      if (b.mouth) oval(ctx, 48, 57, 25, 7, MUDHORN.tongue, null, 0, 0.35);
    }
    stamp(ctx, MUDHORN.jaw(), 18, 38, open * 0.62);
    stamp(ctx, MUDHORN.head(hurt));
    stamp(ctx, MUDHORN.ear(), -10, -26, sin(t * 2.6) * 0.09 - (b.enraged ? 0.3 : 0) + down * 0.5);
    const color = b.dazed ? "#ffe27a" : b.enraged ? "#ff4a3d" : "#ffb347";
    eye(ctx, 27, 1, 7, 6, color, { closed: down > 0.5 ? 1 : b.dazed ? 0.55 : 0, lid: "#5d4a3b", brow: 0.5, shine: b.enraged ? 26 : 15 });
    if (b.snort) {
      for (let i = 0; i < 3; i++) {
        const k = (t * 2.4 + i / 3) % 1;
        oval(ctx, 92 + k * 38, 28 - k * 10, 5 + k * 14, 4 + k * 10, `rgba(235,220,200,${0.4 * (1 - k)})`);
      }
    }
    if (b.dazed) stars(ctx, 24, -66, t);
    ctx.restore();
    ctx.restore();

    step(near, -118, -88, -122, 0, 1, 0, 62);
    if (down <= 0.3) foreleg();
  }

  /* ---------- Krayt Dragon, rising out of the ground at the origin ---------- */

  const SAND = { light: "#dcb67c", base: "#a9804f", dark: "#573a24" };
  const BONE = "#dccba6";

  const KRAYT = {
    skull: (hurt) => part(`krayt skull ${hurt}`, [-70, -80, 215, 130], (c) => {
      const shape = smoothShape([-44, 8, -46, -18, -26, -44, 8, -54, 40, -46, 72, -30, 104, -28, 126, -14, 128, 2, 112, 12, 84, 8, 54, 14, 22, 18, -8, 28, -34, 26]);
      hide(c, shape, SAND, { seed: 7, size: 10 });
      c.save();
      trace(c, shape);
      c.clip();
      // Cheek muscle, muzzle and lip
      oval(c, -14, 8, 24, 18, alpha(SAND.dark, 0.35));
      fillShape(c, [58, -36, 100, -34, 130, -16, 130, -4, 96, -14, 66, -16], alpha(SAND.light, 0.65));
      c.beginPath();
      c.moveTo(-6, 22);
      c.quadraticCurveTo(50, 2, 128, 2);
      c.strokeStyle = shade(SAND.dark, -0.1);
      c.lineWidth = 7;
      c.stroke();
      c.restore();
      oval(c, 113, -14, 6, 3.6, "#22130c", null, 0, 0.45);
      for (let i = 0; i < 3; i++) {
        c.beginPath();
        c.moveTo(66 + i * 11, -14 + i);
        c.quadraticCurveTo(72 + i * 11, -6, 68 + i * 11, 1);
        c.strokeStyle = alpha(SAND.dark, 0.7);
        c.lineWidth = 2;
        c.stroke();
      }
      // Heavy brow with a row of short horns, down to the muzzle
      fillShape(c, [-28, -44, 6, -56, 40, -48, 62, -28, 46, -20, 24, -28, -6, -24, -26, -28], "#c79f68", INK, 2.2);
      for (const [x, y, s] of [[2, -50, 17], [22, -49, 15], [42, -41, 13], [62, -30, 11], [80, -27, 9], [97, -26, 7]]) {
        if (hurt > 1 && s === 15) continue;
        horn(c, [x - s * 0.3, y, x - s * 0.7, y - s * 0.7, x - s, y - s * 1.35], [x + s * 0.45, y + 2, x, y - s * 0.7], BONE);
        poly(c, [x - s * 0.3, y, x - s, y - s * 1.35, x + s * 0.45, y + 2], null, INK, 1.4);
      }
      // Cheek spines
      for (const [x, y, s] of [[-30, 4, 20], [-22, 18, 17]]) {
        horn(c, [x + 4, y - 6, x - s * 0.6, y - 5, x - s * 1.5, y + 2], [x + 8, y + 6, x - s * 0.4, y + 6], BONE);
        poly(c, [x + 4, y - 6, x - s * 1.5, y + 2, x + 8, y + 6], null, INK, 1.5);
      }
      if (hurt) scar(c, 62, -6, 34, 0.9);
      if (hurt > 1) crack(c, [-12, -48, -4, -38, -12, -32, -2, -26]);
      // Upper teeth: long at the front, crooked behind
      const TEETH = [[118, 4, 19, 5], [106, 7, 13, 5], [94, 7, 22, 6], [81, 8, 12, 5], [69, 9, 16, 5], [57, 11, 11, 5], [45, 13, 14, 5], [33, 15, 9, 4]];
      TEETH.forEach(([x, y, l, w], i) => {
        if (hurt > 1 && i === 2) l = 9;
        fillShape(c, [x - w, y - 4, x + w, y - 4, x + w * 0.3, y + l * 0.6, x - 3, y + l, x - w * 0.8, y + l * 0.5], "#f3e8cd", INK, 1.4);
      });
    }, { shadow: 0.42, rim: "#ffe9bd" }),

    // The hinge is at 0,0.
    jaw: () => part("krayt jaw", [-50, -40, 200, 90], (c) => {
      for (const [x, y, s] of [[2, 24, 20], [26, 30, 18], [50, 31, 15], [72, 28, 12]]) {
        horn(c, [x + 7, y - 4, x, y + s * 0.4, x - s * 0.8, y + s * 0.8], [x - 7, y - 6, x - s * 0.6, y + s * 0.2], BONE);
        poly(c, [x + 7, y - 4, x - s * 0.8, y + s * 0.8, x - 7, y - 6], null, INK, 1.5);
      }
      const shape = smoothShape([-22, -8, -4, -12, 24, 0, 60, 2, 104, -4, 120, -2, 122, 10, 104, 24, 66, 32, 24, 32, -10, 22, -26, 6]);
      hide(c, shape, { light: "#c39a63", base: "#94703f", dark: "#4c3320" }, { seed: 17, size: 10 });
      c.save();
      trace(c, shape);
      c.clip();
      c.beginPath();
      c.moveTo(4, -6);
      c.quadraticCurveTo(60, 10, 122, 0);
      c.strokeStyle = shade(SAND.dark, -0.15);
      c.lineWidth = 7;
      c.stroke();
      fillShape(c, [0, 24, 60, 24, 110, 14, 120, 40, 0, 44], alpha("#d8b684", 0.7));
      c.restore();
      for (const [x, l, w] of [[113, 20, 5], [100, 12, 5], [87, 17, 5], [74, 10, 5], [62, 14, 5], [49, 9, 4], [37, 11, 4]]) {
        fillShape(c, [x - w, 3, x + w, 3, x + w * 0.2, -l * 0.6, x - 2, -l, x - w * 0.8, -l * 0.5], "#eadfc4", INK, 1.4);
      }
    }, { shadow: 0.5 }),

    crest: (name) => part(`krayt crest ${name}`, [-130, -110, 160, 150], (c) => {
      const paint = (outer, inner, rings) => {
        horn(c, outer, inner, BONE, rings);
      };
      if (name === "top") paint([-14, -14, -30, -66, -84, -96], [16, -4, 2, -52], 5);
      else if (name === "mid") paint([-6, -14, -52, -36, -116, -34], [4, 14, -40, -12], 5);
      else paint([-4, -9, -36, 6, -84, 30], [6, 12, -34, 26], 4);
    }, { shadow: 0.35 }),

    kit(dark) {
      const o = { dark: dark ? 0.42 : 0 };
      const name = dark ? "far" : "near";
      const skin = { light: "#cda56b", base: "#97713f", dark: "#4f3520" };
      return {
        upper: 56,
        lower: 60,
        thigh: part(`krayt upper arm ${name}`, [-46, -44, 92, 130], (c) => {
          hide(c, smoothShape([-24, -14, 0, -26, 24, -14, 25, 14, 17, 40, 14, 58, -14, 58, -19, 38, -27, 14]), skin, { seed: 31, size: 10 });
        }, { ...o, fade: [-24, 4] }),
        shin: part(`krayt forearm ${name}`, [-44, -34, 88, 116], (c) => {
          horn(c, [-10, -10, -22, -20, -34, -28], [-14, 8, -24, -6], BONE);
          poly(c, [-10, -10, -34, -28, -14, 8], null, INK, 1.5);
          hide(c, smoothShape([-14, -10, 12, -12, 19, 8, 15, 34, 13, 60, -12, 60, -14, 36, -18, 10]), skin, { seed: 32, size: 9 });
        }, o),
        foot: part(`krayt claw ${name}`, [-34, -26, 104, 64], (c) => {
          for (const [x, y, l, drop] of [[-8, 6, 20, 15], [8, 4, 34, 17], [18, 0, 42, 18]]) {
            hide(c, smoothShape([x - 9, y - 9, x + l * 0.45, y - 9, x + l * 0.8, y + 1, x + l * 0.66, y + 9, x - 6, y + 9]), skin, { seed: 33, size: 7 });
            horn(c, [x + l * 0.55, y - 6, x + l * 1.05, y - 5, x + l * 1.05, y + drop], [x + l * 0.6, y + 8, x + l * 0.8, y + 6], "#c9b78f");
            c.beginPath();
            c.moveTo(x + l * 0.55, y - 6);
            c.quadraticCurveTo(x + l * 1.05, y - 5, x + l * 1.05, y + drop);
            c.quadraticCurveTo(x + l * 0.8, y + 6, x + l * 0.6, y + 8);
            c.strokeStyle = INK;
            c.lineWidth = 1.6;
            c.stroke();
          }
          hide(c, smoothShape([-16, -12, 12, -12, 22, -2, 18, 10, -14, 11, -20, 0]), skin, { seed: 34, size: 8 });
        }, o),
      };
    },
  };

  const KRAYT_SKIN = { name: "krayt", ...SAND, belly: "#e2c594" };
  const kraytNeck = Array.from({ length: 38 }, () => ({ x: 0, y: 0, r: 0, tx: 0, ty: 0 }));

  function krayt(ctx, b) {
    const t = b.time;
    const hurt = b.hurt || 0;
    const down = b.fall || 0;
    // Near the ground the skull lifts instead of the jaw dropping, so an open mouth still shows.
    const open = (b.mouth || 0) * 0.5;
    const hx = b.headX;
    const hy = min(b.headY, -44);
    const angle = min(b.head || 0, Math.asin(clamp((-hy - 34) / 118, 0, 1)) + 0.06 - open);
    const cx = -110;
    const cy = min(hy - 40, -120);
    const last = kraytNeck.length - 1;

    for (let i = 0; i <= last; i++) {
      const s = i / last;
      const u = 1 - s;
      const p = kraytNeck[i];
      p.x = u * u * u * -70 + 3 * u * u * s * cx + 3 * u * s * s * (hx - 150) + s * s * s * (hx - 8);
      p.y = u * u * u * 70 + 3 * u * u * s * cy + 3 * u * s * s * (hy + 20) + s * s * s * hy + sin(t * 3 - i * 0.25) * 3 * (1 - down);
      p.r = lerp(74, 39, Math.pow(s, 0.8)) + sin(t * 2.4 - i * 0.2) * 1.2 * (1 - down);
      // A slack neck lies on the ground instead of passing through it.
      const slack = down * smooth((s - 0.12) / 0.45);
      if (slack) p.y = lerp(p.y, min(p.y, -p.r * 0.94), slack);
    }

    const near = KRAYT.kit(false);
    const far = KRAYT.kit(true);
    leg(ctx, far, -30, -58, 66 + down * 8, -20, 1, 0.1);
    tube(ctx, kraytNeck, KRAYT_SKIN, {
      spike: { every: 3, from: 3, color: BONE, size: (s, i) => (hurt > 1 && (i === 15 || i === 27) ? 0 : hurt && i === 21 ? 16 : 26 + sin(s * PI) * 26) },
    });
    if (hurt) {
      const a = kraytNeck[19];
      scar(ctx, a.x - a.r * 0.1, a.y, 46, 0.7);
      if (hurt > 1) scar(ctx, kraytNeck[11].x, kraytNeck[11].y, 44, 0.4);
    }
    leg(ctx, near, -70, -56, 6 + down * 10, -18, 1, 0.1);

    ctx.save();
    ctx.translate(hx, hy);
    ctx.rotate(angle);
    const hinge = -8;

    ctx.save();
    ctx.translate(16, 8);
    stamp(ctx, KRAYT.crest("mid"), -34, -18, 0.1);
    ctx.restore();
    stamp(ctx, KRAYT.crest("low"), -30, 12);
    stamp(ctx, KRAYT.crest("top"), -24, -30);
    stamp(ctx, KRAYT.crest("top"), 4, -38, 0.24);

    // Throat, tongue and the light inside
    const jx = hinge + cos(open) * 116;
    const jy = 18 + sin(open) * 116;
    poly(ctx, [-14, 8, 60, 4, 118, 4, jx, jy, 40, 30 + open * 40, -10, 32], "#4a1613", INK, 2);
    if (open > 0.05) {
      ctx.save();
      ctx.translate(hinge + 14, 22);
      ctx.rotate(open * 0.62 + sin(t * 5) * 0.03 * (1 - down));
      fillShape(ctx, [0, -7, 34, -8, 66, -4, 82, 1, 62, 6, 30, 7, 0, 7], "#b04a44", INK, 1.6);
      line(ctx, 8, -1, 64, 0, "#7c2c2a", 2);
      ctx.restore();
      if (!down) glow(ctx, 34, 18 + open * 24, 34 + open * 60, b.weak ? "#ff8a3d" : "#c9423c", 0.75);
    }
    stamp(ctx, KRAYT.jaw(), hinge, 18, open);
    stamp(ctx, KRAYT.skull(hurt));
    stamp(ctx, KRAYT.crest("mid"), -36, -14);
    const color = b.dazed ? "#ffe27a" : b.enraged ? "#ff4a3d" : "#ffb02e";
    eye(ctx, 26, -17, 10, 7, color, { closed: down > 0.5 ? 1 : b.dazed ? 0.55 : 0, slit: 0.16, lid: "#8a6a41", brow: 0.45, shine: b.enraged ? 34 : 22 });
    if (b.dazed) stars(ctx, 14, -92, t);
    ctx.restore();
  }

  // Broken ground where it comes up: floor pushed up behind it, and loose soil in front.
  // Each shard: x, half width, height, lean (away from the middle).
  const SHARDS = [[-140, 24, 34, -20], [-104, 26, 52, -16], [92, 28, 50, 16], [132, 24, 32, 20], [-164, 14, 15, -12], [160, 14, 14, 12]];

  const heave = (time, i, digging) => (digging ? Math.abs(sin(time * 16 + i * 1.7)) * 12 : 0);

  function slabs(ctx, time, digging) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(-260, -260, 520, 264);
    ctx.clip();
    for (let i = 0; i < SHARDS.length; i++) {
      const [sx, w, tall, lean] = SHARDS[i];
      const h = (digging ? tall * 0.45 : tall) + heave(time, i, digging) * 0.6;
      const x = digging ? sx * 0.75 : sx;
      const side = Math.sign(lean);
      // Face, lit top and shaded edge of a tilted slab
      poly(ctx, [x - w, 10, x - w * 0.7 + lean, -h * 0.82, x + w * 0.5 + lean, -h, x + w + lean * 0.4, 10], "#80573a", INK, 2.4);
      poly(ctx, [x - w * 0.7 + lean, -h * 0.82, x + w * 0.5 + lean, -h, x + w * 0.36 + lean, -h * 0.74, x - w * 0.5 + lean, -h * 0.58], "#c08d59");
      poly(ctx, side > 0 ? [x + w * 0.5 + lean, -h, x + w + lean * 0.4, 10, x + w * 0.4, 10, x + w * 0.36 + lean, -h * 0.74] : [x - w * 0.7 + lean, -h * 0.82, x - w, 10, x - w * 0.4, 10, x - w * 0.5 + lean, -h * 0.58], alpha("#3f2618", 0.6));
      line(ctx, x + lean * 0.7, -h * 0.55, x - side * 5, 4, "#4c2f20", 2);
    }
    ctx.restore();
  }

  function soil(ctx, time, digging) {
    ctx.beginPath();
    ctx.moveTo(-150, 5);
    for (let i = 0; i <= 14; i++) {
      const k = i / 14;
      const dome = sin(k * PI);
      ctx.lineTo(-146 + k * 292, 4 - dome * (digging ? 26 : 11) - (i % 2) * 4 - heave(time, i, digging) * dome);
    }
    ctx.lineTo(150, 5);
    ctx.closePath();
    ctx.fillStyle = MQ.U.metal(ctx, "#94623c", -30, 6, 0.25);
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.2;
    ctx.stroke();
    for (let i = 0; i < 11; i++) {
      const a = -118 + i * 23.5;
      oval(ctx, a, -heave(time, i, digging) * 0.5 - (i % 3) * 2, 5 + (i % 4) * 1.6, 3.6 + (i % 3), i % 2 ? "#6d4529" : "#b07b4b", alpha(INK, 0.55), 1.2);
    }
  }

  /* ---------- Mythosaur ---------- */

  const STONE = { light: "#93a698", base: "#5d6e66", dark: "#29332f" };
  const SKULL = "#d9cfb6";
  const ARMOR = "#7f8d7c";
  // Ancient markings carved into the flank. They glow when the light runs through them.
  const MARKS = [
    [-128, -196, -110, -176, -128, -156, -146, -176, -128, -196],
    [-96, -204, -68, -176, -96, -148],
    [-62, -204, -34, -176, -62, -148],
    [-28, -198, -8, -176, -28, -154],
    [10, -206, 34, -178, 10, -150, -2, -164],
    [22, -178, 60, -178],
  ];

  const MYTHO = {
    body: (hurt) => part(`mythosaur body ${hurt}`, [-280, -380, 450, 340], (c) => {
      const shape = smoothShape([-204, -132, -200, -182, -164, -224, -104, -246, -34, -260, 44, -266, 98, -248, 124, -212, 128, -160, 116, -112, 72, -88, 10, -78, -60, -76, -136, -84, -184, -102]);
      hide(c, shape, STONE, { seed: 4, size: 15 });
      c.save();
      trace(c, shape);
      c.clip();
      // Belly bands
      for (let i = 0; i < 9; i++) {
        c.beginPath();
        c.moveTo(-160 + i * 34, -72);
        c.quadraticCurveTo(-150 + i * 34, -100, -164 + i * 34, -122);
        c.quadraticCurveTo(-138 + i * 34, -126, -128 + i * 34, -120);
        c.quadraticCurveTo(-118 + i * 34, -98, -126 + i * 34, -72);
        c.closePath();
        c.fillStyle = i % 2 ? "#74837a" : "#7f8e84";
        c.fill();
        c.strokeStyle = alpha(STONE.dark, 0.9);
        c.lineWidth = 2.4;
        c.stroke();
      }
      c.fillStyle = alpha(STONE.dark, 0.35);
      c.fillRect(-250, -104, 430, 60);
      // Folds over the shoulder and hip
      for (const [x, y, w, h, a] of [[84, -150, 56, 70, 0.1], [-150, -150, 52, 62, -0.1]]) {
        c.beginPath();
        c.ellipse(x, y, w, h, a, PI * 1.05, PI * 1.9);
        c.strokeStyle = alpha(STONE.dark, 0.6);
        c.lineWidth = 5;
        c.stroke();
      }
      c.restore();
      for (const mark of MARKS) {
        c.beginPath();
        for (let i = 0; i < mark.length; i += 2) c.lineTo(mark[i], mark[i + 1]);
        c.strokeStyle = "#16201d";
        c.lineWidth = 9;
        c.stroke();
      }
      if (hurt) scar(c, -60, -124, 60, -0.4, "#7e4c46");
      if (hurt > 1) scar(c, 62, -138, 56, 0.6, "#7e4c46");
      const PLATES = [[-190, -176, -0.98, 58, 34, 22], [-156, -212, -0.62, 68, 40, 30], [-110, -232, -0.3, 74, 46, 38], [-56, -246, -0.18, 78, 50, 44], [0, -254, -0.06, 80, 52, 46], [56, -252, 0.12, 76, 48, 40], [96, -234, 0.42, 62, 42, 30]];
      PLATES.forEach(([x, y, angle, w, h, spike], i) => {
        plate(c, x, y, angle, w, h, shade(ARMOR, i % 2 ? -0.08 : 0.04), hurt > 1 && i === 3 ? 0 : hurt && i === 1 ? 8 : spike);
      });
      // Smaller plates overlap down the flank and around the shoulder.
      [[-170, -186, -0.9], [-134, -210, -0.5], [-88, -224, -0.25], [-36, -234, -0.1], [18, -238, 0.02], [70, -232, 0.25], [104, -206, 0.62], [116, -172, 1.05], [114, -138, 1.4]].forEach(([x, y, angle], i) => plate(c, x, y, angle, 46, 22, shade(ARMOR, i % 2 ? -0.24 : -0.16)));
      if (hurt) crack(c, [-116, -274, -104, -258, -114, -246, -100, -232], 3);
      if (hurt > 1) {
        crack(c, [6, -300, -4, -282, 8, -268, -2, -248], 3);
        crack(c, [104, -270, 112, -256, 102, -246], 3);
      }
    }, { shadow: 0.42, rim: "#d8f4e4" }),

    skull: (hurt) => part(`mythosaur skull ${hurt}`, [-70, -80, 180, 160], (c) => {
      const shape = smoothShape([-48, 0, -46, -30, -24, -54, 8, -62, 36, -50, 54, -26, 74, 0, 90, 26, 92, 44, 76, 54, 52, 48, 34, 44, 14, 50, -4, 58, -26, 48, -44, 28]);
      trace(c, shape);
      c.fillStyle = SKULL;
      c.fill();
      c.save();
      c.clip();
      // Weathering: broad stains, then pits
      oval(c, -30, 30, 34, 30, "rgba(120,100,70,0.35)");
      oval(c, 60, 40, 40, 18, "rgba(120,100,70,0.3)");
      const random = rng(13);
      for (let i = 0; i < 60; i++) oval(c, random.range(-48, 92), random.range(-60, 58), random.range(0.8, 2.6), random.range(0.6, 1.8), alpha("#7d6c4c", 0.35));
      // Cheekbone
      fillShape(c, [-36, 14, -4, 20, 30, 20, 56, 32, 30, 36, -4, 38, -32, 32], "#efe7d2", alpha("#6a5a3e", 0.7), 2);
      oval(c, -18, 44, 16, 8, "#2a2118");
      c.restore();
      // Brow ridge over a deep socket
      fillShape(c, [-2, -10, 18, -16, 44, -8, 48, 6, 34, 16, 10, 14, -2, 4], "#0f1615", INK, 2);
      fillShape(c, [-16, -26, 12, -36, 40, -24, 56, -4, 46, 0, 26, -12, 2, -12, -12, -14], "#f0e8d4", INK, 2.2);
      line(c, -6, -24, 26, -22, alpha("#8f7f60", 0.7), 2);
      // Nose
      fillShape(c, [66, 6, 80, 22, 78, 34, 66, 30, 60, 16], "#17120d", INK, 1.8);
      line(c, 71, 12, 72, 30, SKULL, 2.4);
      // Carved crest on the forehead
      c.beginPath();
      for (const [x, y] of [[-26, -36], [-8, -50], [12, -46], [-6, -38], [-26, -36]]) c.lineTo(x, y);
      c.strokeStyle = "#3b3425";
      c.lineWidth = 4;
      c.stroke();
      // Teeth
      for (let i = 0; i < 7; i++) {
        const x = 26 + i * 8.6;
        const y = 44 + sin((i / 6) * PI) * 2 + i * 1.1;
        fillShape(c, [x - 4, y - 5, x + 4, y - 5, x + 3.4, y + 8, x, y + 11 - (i % 2) * 2, x - 3.4, y + 8], "#f4ecd8", INK, 1.4);
      }
      if (hurt) crack(c, [30, -52, 26, -40, 36, -32, 30, -24]);
      if (hurt > 1) crack(c, [-40, -10, -26, -4, -30, 8, -14, 12]);
    }, { shadow: 0.36, rim: "#ffffff" }),

    jaw: () => part("mythosaur jaw", [-30, -30, 130, 66], (c) => {
      fillShape(c, [-14, -14, 4, -10, 30, 0, 62, 2, 74, 2, 74, 14, 54, 22, 20, 20, -10, 8], "#bfb49a");
      for (let i = 0; i < 6; i++) fillShape(c, [20 + i * 9.4, 4, 27 + i * 9.4, 4, 26 + i * 9.4, -7, 21 + i * 9.4, -7], "#e9dfc8", INK, 1.3);
    }),

    tusk: (dark) => part(`mythosaur tusk ${dark}`, [-60, -30, 240, 130], (c) => {
      const outline = () => {
        c.beginPath();
        c.moveTo(-36, -4);
        c.bezierCurveTo(-42, 74, 74, 114, 164, 2);
        c.bezierCurveTo(98, 70, 6, 66, -2, 0);
        c.closePath();
      };
      outline();
      c.fillStyle = c.strokeStyle = "#eee4cb";
      c.lineWidth = 2;
      c.fill();
      c.stroke();
      c.save();
      c.clip();
      c.beginPath();
      c.moveTo(-38, 2);
      c.bezierCurveTo(-44, 82, 74, 122, 164, 6);
      c.strokeStyle = "rgba(122,100,64,0.5)";
      c.lineWidth = 15;
      c.stroke();
      c.beginPath();
      c.moveTo(-12, 0);
      c.bezierCurveTo(-4, 68, 94, 78, 156, 8);
      c.strokeStyle = "rgba(255,255,248,0.8)";
      c.lineWidth = 4;
      c.stroke();
      for (let i = 0; i < 4; i++) line(c, -42 + i * 5, 24 + i * 10, 2 + i * 7, 18 + i * 8, "rgba(110,88,54,0.55)", 2.2);
      c.restore();
      // Iron band around the root
      poly(c, [-40, 4, 1, 1, 4, 14, -38, 19], "#57635d", INK, 2);
      for (let i = 0; i < 3; i++) oval(c, -30 + i * 12, 10.5 - i * 1.2, 2.2, 2.2, "#b9c6bd");
    }, { shadow: 0.3, rim: "#ffffff", dark: dark ? 0.4 : 0 }),

    horn: (dark) => part(`mythosaur horn ${dark}`, [-110, -70, 140, 110], (c) => {
      horn(c, [-4, -16, -44, -34, -92, -56], [10, 14, -44, 8], "#cfc3a4", 5);
    }, { dark: dark ? 0.42 : 0 }),

    kit(dark) {
      const o = { dark: dark ? 0.42 : 0, rim: "#d8f4e4" };
      const name = dark ? "far" : "near";
      const skin = { light: "#7f9187", base: "#55655d", dark: "#27312d" };
      return {
        upper: 72,
        lower: 72,
        thigh: part(`mythosaur thigh ${name}`, [-70, -72, 140, 190], (c) => {
          const shape = smoothShape([-38, -22, -8, -46, 32, -34, 42, 6, 33, 44, 24, 70, -22, 70, -30, 44, -44, 10]);
          hide(c, shape, skin, { seed: 51, size: 14 });
          c.save();
          trace(c, shape);
          c.clip();
          c.beginPath();
          c.moveTo(20, -20);
          c.quadraticCurveTo(26, 30, 8, 66);
          c.strokeStyle = alpha(skin.dark, 0.5);
          c.lineWidth = 7;
          c.stroke();
          c.restore();
        }, { ...o, fade: [-46, -2] }),
        shin: part(`mythosaur shin ${name}`, [-50, -44, 100, 150], (c) => {
          hide(c, smoothShape([-20, -14, 18, -16, 27, 12, 20, 46, 25, 70, -25, 70, -20, 46, -25, 14]), skin, { seed: 52, size: 12 });
          for (let i = 0; i < 3; i++) plate(c, 12, 14 + i * 19, 1.25, 26, 14, shade(ARMOR, -0.1 + i * 0.03));
          plate(c, 8, -2, 0.75, 36, 22, ARMOR);
        }, o),
        foot: part(`mythosaur foot ${name}`, [-52, -36, 120, 72], (c) => {
          hide(c, smoothShape([-25, -14, 22, -16, 40, -2, 48, 12, 46, 20, -28, 20, -34, 4]), skin, { seed: 53, size: 9 });
          for (const [x, r] of [[-10, 10], [8, 12], [26, 13], [42, 11]]) {
            oval(c, x, 20 - r * 0.78, r, r * 0.78, "#64756c", alpha(INK, 0.75), 1.6);
            fillShape(c, [x + 1, 20 - r * 1.15, x + r * 1.05, 20 - r * 0.85, x + r * 1.5, 20, x + r * 0.2, 20], "#d9ccab", INK, 1.7);
          }
        }, { ...o, shadow: 0.35 }),
      };
    },
  };

  const points = (n) => Array.from({ length: n }, () => ({ x: 0, y: 0, r: 0, tx: 0, ty: 0 }));
  const mythoNeck = points(14);
  const mythoTail = points(24);
  const MYTHO_SKIN = { name: "mythosaur", base: STONE.base, light: STONE.light, dark: STONE.dark, belly: "#8b9a8f" };

  function curve(list, x0, y0, x1, y1, x2, y2, x3, y3, radius) {
    const last = list.length - 1;
    for (let i = 0; i <= last; i++) {
      const s = i / last;
      const u = 1 - s;
      list[i].x = u * u * u * x0 + 3 * u * u * s * x1 + 3 * u * s * s * x2 + s * s * s * x3;
      list[i].y = u * u * u * y0 + 3 * u * u * s * y1 + 3 * u * s * s * y2 + s * s * s * y3;
      list[i].r = radius(s);
    }
    return list;
  }

  function mythosaur(ctx, b) {
    const t = b.time;
    const g = b.gait || 0;
    const rear = b.rear || 0;
    const bow = b.bow || 0;
    const hurt = b.hurt || 0;
    const stride = (offset) => (b.moving ? cos(g + offset) * 36 : 0);
    const lift = (offset) => (b.moving ? max(0, sin(g + offset)) * 24 : 0);
    const breath = sin(t * 1.6) * 2;
    const near = MYTHO.kit(false);
    const far = MYTHO.kit(true);
    const step = (kit, hx, hy, x, offset, bend, raise = 0) => {
      const up = lift(offset) + raise;
      leg(ctx, kit, hx, hy, x + stride(offset), -20 - up, bend, up > 4 ? 0.25 : 0);
    };
    // Bowing: the chest sinks and the forelegs reach out in front.
    const chest = bow * 30;

    groundShadow(ctx, -20, 230);
    step(far, -126, -146, -124, 2, 1);
    step(far, 76, -150 - rear * 50 + chest, 98 + bow * 40, 4.6, -1, rear * 96);

    ctx.save();
    ctx.translate(-110, -120);
    ctx.rotate(-rear * 0.2 + bow * 0.14);
    ctx.translate(110, 120);
    const sway = sin(t * 1.5);
    curve(mythoTail, -140, -160, -230, -170, -270, -70 + sway * 8, -350, -30 - bow * 40 - rear * 46 + sway * 16, (s) => lerp(52, 2, Math.pow(s, 0.85)));
    tube(ctx, mythoTail, MYTHO_SKIN, { side: -1, spike: { every: 3, from: 3, color: SKULL, size: (s) => 34 * (1 - s) + 8 } });
    ctx.restore();

    ctx.save();
    ctx.translate(-110, -120);
    ctx.rotate(-rear * 0.2);
    ctx.translate(110, 120);
    const angle = b.head || 0;
    const hx = b.headX;
    const hy = aboveGround(b.headY, angle, [28, 76, 60, 82, 100, 66, 20, 60]);
    curve(mythoNeck, 40, -170 + chest, 110, -206 + chest, hx - 76, hy - 26, hx - 12, hy + 2, (s) => lerp(78, 42, Math.pow(s, 0.7)));
    tube(ctx, mythoNeck, MYTHO_SKIN, { spike: { every: 2, from: 5, color: SKULL, size: () => 30 } });
    ctx.restore();

    ctx.save();
    ctx.translate(-110, -120);
    ctx.rotate(-rear * 0.2 + bow * 0.14);
    ctx.translate(110, 120 + breath * 0.5);
    stamp(ctx, MYTHO.body(hurt));
    // Light runs along the carved markings.
    const color = b.dazed ? "#ffe27a" : b.enraged ? "#ff6a3d" : "#58d6c2";
    const base = b.mouth || b.weak || b.enraged ? 0.75 : 0.45;
    for (let i = 0; i < MARKS.length; i++) {
      const power = base + sin(t * 2.6 - i * 0.9) * 0.25;
      const mark = MARKS[i];
      ctx.beginPath();
      for (let k = 0; k < mark.length; k += 2) ctx.lineTo(mark[k], mark[k + 1]);
      ctx.strokeStyle = alpha(color, power);
      ctx.lineWidth = 4;
      ctx.lineJoin = ctx.lineCap = "round";
      ctx.stroke();
      glow(ctx, mark[2], mark[3], 34, color, power * 0.45);
    }
    ctx.restore();

    ctx.save();
    ctx.translate(-110, -120);
    ctx.rotate(-rear * 0.2);
    ctx.translate(110, 120);
    ctx.translate(hx, hy + breath);
    ctx.rotate(angle);
    stamp(ctx, MYTHO.horn(true), -8, -42, 0.16);
    stamp(ctx, MYTHO.tusk(true), 26, 0, -0.1);
    const open = b.mouth ? 0.6 + sin(t * 18) * 0.03 : 0;
    if (open) {
      poly(ctx, [-6, 34, 80, 44, 54, 96, 0, 66], "#3a1412", INK, 2);
      glow(ctx, 44, 58, 60, color, 0.6);
    }
    stamp(ctx, MYTHO.jaw(), -2, 44, open);
    stamp(ctx, MYTHO.skull(hurt));
    stamp(ctx, MYTHO.horn(false), -30, -26);
    const lid = bow * 0.55 + (b.dazed ? 0.4 : 0);
    oval(ctx, 25, 1, 8, 7 * (1 - lid * 0.7), color);
    oval(ctx, 26, 0, 3.4, 3.4 * (1 - lid * 0.7), "#f2fffb");
    glow(ctx, 25, 1, b.enraged ? 40 : 30, color, 0.9);
    stamp(ctx, MYTHO.tusk(false), -16, 8);
    if (b.weak) glow(ctx, 20, 0, 80, "#ffd45c", 0.35 + sin(t * 8) * 0.15);
    if (b.dazed) stars(ctx, 10, -100, t);
    ctx.restore();

    step(near, -150, -140, -152, 0, 1);
    step(near, 92, -140 - rear * 50 + chest, 112 + bow * 48, 3, -1, rear * 110);
  }

  /* ---------- Nevarro Reptavians, drawn from the center of the body ---------- */

  // The red hunter, the violet stalker and the matriarch.
  const FLOCK = [
    { base: "#93463a", light: "#cf7a5e", dark: "#3f191b", belly: "#d9a273", wing: "#b84a36", vein: "#5c1c1e", beak: "#d9a062", crest: "#e08f3e" },
    { base: "#6b4b72", light: "#a981b0", dark: "#291a31", belly: "#bfa3b4", wing: "#96538a", vein: "#3f1f42", beak: "#cbb09a", crest: "#63c3b4" },
    { base: "#4d4340", light: "#8d7c70", dark: "#1a1516", belly: "#b08b56", wing: "#d1902f", vein: "#6b3a12", beak: "#e2c27c", crest: "#ef6a2e" },
  ];

  const REPTAVIAN = {
    body: (n, hurt) => part(`reptavian body ${n} ${hurt}`, [-64, -52, 124, 100], (c) => {
      const skin = FLOCK[n];
      // Spines along the back
      for (let i = 0; i < 7; i++) {
        const x = -36 + i * 10;
        const y = -12 - sin((i / 6) * PI) * 11;
        const s = 9 + sin((i / 6) * PI) * 5;
        poly(c, [x - 5, y + 6, x - 8, y - s, x + 6, y + 4], shade(skin.crest, i % 2 ? -0.1 : 0.1), INK, 1.3);
      }
      const shape = smoothShape([-44, 2, -32, -14, -8, -22, 20, -22, 40, -12, 42, 6, 28, 22, 4, 30, -20, 26, -38, 14]);
      hide(c, shape, skin, { seed: 60 + n, size: 8 });
      c.save();
      trace(c, shape);
      c.clip();
      for (let i = 0; i < 7; i++) {
        const x = 40 - i * 11;
        const y = 8 + sin((i / 6) * PI) * 9;
        fillShape(c, [x - 7, y, x + 5, y - 3, x + 6, y + 20, x - 7, y + 22], shade(skin.belly, i % 2 ? -0.14 : 0), alpha(skin.dark, 0.8), 1.5);
      }
      c.beginPath();
      c.ellipse(16, -8, 20, 17, 0.2, 0.4, PI * 1.1);
      c.strokeStyle = alpha(skin.dark, 0.55);
      c.lineWidth = 4;
      c.stroke();
      c.restore();
      if (n === 2) scar(c, -8, 0, 28, 0.9, "#c98a6a");
      if (hurt) scar(c, 8, -2, 24, -0.5);
      if (hurt > 1) scar(c, -24, 6, 22, 0.3);
    }, { shadow: 0.4, outline: 2.2 }),

    // Spread out, seen from the side. The shoulder is at 0,0.
    wing: (n, hurt, far) => part(`reptavian wing ${n} ${hurt} ${far}`, [-140, -148, 172, 182], (c) => {
      const skin = FLOCK[n];
      const wing = far ? shade(skin.wing, -0.32) : skin.wing;
      const wrist = [4, -86];
      const tips = [[-88, -134], [-128, -78], [-112, -22], [-66, 12]];
      const sail = () => {
        c.beginPath();
        c.moveTo(8, 4);
        c.quadraticCurveTo(30, -40, wrist[0], wrist[1]);
        c.quadraticCurveTo(-34, -122, tips[0][0], tips[0][1]);
        c.quadraticCurveTo(-88, -100, tips[1][0], tips[1][1]);
        c.quadraticCurveTo(-94, -56, tips[2][0], tips[2][1]);
        c.quadraticCurveTo(-74, -16, tips[3][0], tips[3][1]);
        c.quadraticCurveTo(-42, 2, -22, 18);
        c.closePath();
      };
      sail();
      const light = c.createRadialGradient(-6, -40, 10, -30, -50, 120);
      light.addColorStop(0, shade(wing, -0.25));
      light.addColorStop(0.45, wing);
      light.addColorStop(0.85, shade(wing, 0.3));
      light.addColorStop(1, shade(wing, -0.1));
      c.fillStyle = light;
      c.fill();
      c.save();
      c.clip();
      // Folds between the fingers, then a web of veins
      for (const [tx, ty] of tips) {
        poly(c, [wrist[0], wrist[1], tx, ty, tx + 26, ty + 20], alpha(skin.vein, 0.3));
      }
      const random = rng(70 + n);
      for (let i = 0; i < 26; i++) {
        let x = random.range(-20, 4);
        let y = random.range(-84, 0);
        const a = random.range(2.5, 3.9);
        c.beginPath();
        c.moveTo(x, y);
        for (let k = 0; k < 5; k++) {
          x += cos(a + random.range(-0.5, 0.5)) * 18;
          y += sin(a + random.range(-0.5, 0.5)) * 18;
          c.lineTo(x, y);
        }
        c.strokeStyle = alpha(skin.vein, 0.35);
        c.lineWidth = random.range(0.8, 1.8);
        c.stroke();
      }
      if (n === 1) for (let i = 0; i < 9; i++) oval(c, random.range(-104, -30), random.range(-100, -10), random.range(3, 8), random.range(3, 6), alpha("#e2b8dc", 0.35));
      if (n === 2) {
        for (let i = 0; i < 3; i++) {
          c.beginPath();
          c.ellipse(4, -40, 74 + i * 20, 66 + i * 20, 0, PI * 0.8, PI * 1.45);
          c.strokeStyle = alpha("#2a1610", 0.45);
          c.lineWidth = 7;
          c.stroke();
        }
      }
      c.restore();
      // Finger bones and the thick arm
      for (const [tx, ty] of tips) {
        c.beginPath();
        c.moveTo(wrist[0], wrist[1]);
        c.quadraticCurveTo((wrist[0] + tx) / 2 + 4, (wrist[1] + ty) / 2 - 9, tx, ty);
        c.strokeStyle = shade(skin.base, -0.35);
        c.lineWidth = 5;
        c.stroke();
        c.strokeStyle = shade(skin.light, far ? -0.35 : 0);
        c.lineWidth = 1.8;
        c.stroke();
      }
      hide(c, smoothShape([-10, 6, 8, -8, 24, -36, 14, -78, 4, -92, -6, -86, 2, -60, 6, -36, -6, -12]), skin, { seed: 80, size: 6 });
      horn(c, [0, -88, 8, -98, 18, -106], [10, -80, 18, -90], BONE);
      // Tears: old ones on the matriarch, fresh ones as they get hurt
      c.globalCompositeOperation = "destination-out";
      const tears = [[-122, -52, -70, -62, -106, -34], [-100, -14, -60, -30, -80, 2], [-118, -106, -70, -90, -108, -90]];
      const count = (n === 2 ? 1 : 0) + hurt;
      tears.slice(0, count).forEach((t) => poly(c, t, "#000", "#000", 2));
      if (count > 1) oval(c, -58, -56, 7, 10, "#000", null, 0, 0.5);
      if (count > 2) oval(c, -40, -26, 6, 8, "#000", null, 0, -0.4);
      c.globalCompositeOperation = "source-over";
    }, { shadow: far ? 0.45 : 0.28, outline: 2 }),

    // Folded along the back, for standing and diving.
    folded: (n, far) => part(`reptavian folded ${n} ${far}`, [-116, -50, 150, 92], (c) => {
      const skin = FLOCK[n];
      const wing = far ? shade(skin.wing, -0.32) : skin.wing;
      const shape = smoothShape([14, 8, 20, -14, 12, -34, -14, -36, -58, -18, -106, 18, -76, 22, -56, 30, -34, 24, -14, 26]);
      trace(c, shape);
      const light = c.createLinearGradient(0, -36, 0, 30);
      light.addColorStop(0, shade(wing, 0.15));
      light.addColorStop(1, shade(wing, -0.35));
      c.fillStyle = light;
      c.fill();
      c.save();
      c.clip();
      for (const [tx, ty] of [[-108, 18], [-80, 24], [-54, 30], [-30, 27]]) {
        poly(c, [8, -26, tx, ty, tx + 14, ty + 4], alpha(skin.vein, 0.45));
        line(c, 8, -26, tx, ty, shade(skin.base, -0.35), 4.5);
        line(c, 8, -27, tx, ty - 1, shade(skin.light, far ? -0.35 : 0), 1.6);
      }
      c.restore();
      hide(c, smoothShape([4, 12, 18, 6, 24, -12, 16, -36, 4, -34, 8, -14, 2, 0]), skin, { seed: 81, size: 6 });
      horn(c, [8, -34, 16, -42, 28, -44], [18, -28, 24, -36], BONE);
    }, { shadow: 0.4, outline: 2 }),

    head: (n, hurt) => part(`reptavian head ${n} ${hurt}`, [-84, -84, 176, 122], (c) => {
      const skin = FLOCK[n];
      const blade = (points, color) => {
        fillShape(c, points, color, INK, 1.8);
      };
      if (n === 0) {
        blade([2, -14, -20, -30, -56, -44, -36, -22, -10, -4], skin.crest);
        blade([-2, -6, -24, -14, -46, -16, -28, -4, -8, 4], shade(skin.crest, -0.25));
        for (let i = 0; i < 4; i++) line(c, -4 - i * 9, -14 - i * 4, -14 - i * 9, -24 - i * 4, alpha("#6b3210", 0.55), 2);
      } else if (n === 1) {
        horn(c, [-6, -10, -36, -36, -30, -70], [8, -16, -12, -44], skin.crest, 4);
        poly(c, [-6, -10, -28, -34, -30, -70, -14, -40, 8, -16], null, INK, 1.6);
        horn(c, [-8, -2, -40, -14, -56, -40], [0, -10, -30, -24], shade(skin.crest, -0.2), 3);
        poly(c, [-8, -2, -36, -16, -56, -40, -28, -24, 0, -10], null, INK, 1.6);
      } else {
        // The crown: long spines with a torn sail between them
        const spines = [[16, -58], [-10, -70], [-38, -64], [-58, -44], [-66, -18]];
        c.beginPath();
        c.moveTo(16, -16);
        spines.forEach(([x, y], i) => {
          const prev = i ? spines[i - 1] : [22, -30];
          c.quadraticCurveTo((x + prev[0]) / 2 + 6, (y + prev[1]) / 2 + 14, x, y);
        });
        c.quadraticCurveTo(-34, -6, -8, 8);
        c.closePath();
        const flame = c.createRadialGradient(0, -8, 6, -14, -20, 62);
        flame.addColorStop(0, "#5a1f14");
        flame.addColorStop(0.55, skin.crest);
        flame.addColorStop(1, "#ffc257");
        c.fillStyle = flame;
        c.fill();
        c.strokeStyle = INK;
        c.lineWidth = 1.6;
        c.stroke();
        for (const [x, y] of spines) {
          line(c, 0, -8, x, y, "#2b1a16", 4.5);
          line(c, 0, -9, x, y, "#d9b57a", 1.6);
        }
      }
      // Skull
      hide(c, smoothShape([-14, 2, -12, -14, 4, -22, 22, -18, 34, -8, 30, 4, 6, 10]), skin, { seed: 90 + n, size: 6 });
      // Upper beak with a hooked tip
      const beak = smoothShape([18, -17, 40, -13, 62, -5, 72, 3, 72, 13, 64, 7, 42, 5, 20, 5, 12, -4]);
      trace(c, beak);
      const shell = c.createLinearGradient(0, -17, 0, 8);
      shell.addColorStop(0, shade(skin.beak, 0.2));
      shell.addColorStop(1, shade(skin.beak, -0.35));
      c.fillStyle = shell;
      c.fill();
      c.strokeStyle = INK;
      c.lineWidth = 1.6;
      c.stroke();
      line(c, 26, -11, 60, -2, "rgba(255,250,230,0.55)", 2);
      oval(c, 40, -7, 4.5, 1.8, "#22120e", null, 0, 0.25);
      if (n === 2) {
        horn(c, [36, -12, 38, -24, 34, -34], [50, -8, 48, -20], BONE, 2);
        poly(c, [36, -12, 34, -34, 50, -8], null, INK, 1.5);
        crack(c, [56, -6, 52, 0, 58, 4], 1.8);
      }
      [[24, 9], [32, 7], [40, 10], [48, 7], [56, 8]].forEach(([x, l], i) => {
        if (hurt > 1 && i === 2) return;
        poly(c, [x - 3, 4, x + 3.4, 4, x + 1, 4 + l], "#f5ecd4", INK, 1.1);
      });
      if (hurt) scar(c, 10, -4, 18, 1.1);
    }, { shadow: 0.35, outline: 2 }),

    jaw: (n) => part(`reptavian jaw ${n}`, [-20, -16, 90, 36], (c) => {
      const skin = FLOCK[n];
      [[22, 7], [31, 9], [40, 6], [48, 8]].forEach(([x, l]) => poly(c, [x - 3, 2, x + 3, 2, x + 1, 2 - l], "#eadfc4", INK, 1.1));
      fillShape(c, [-10, -4, 10, -2, 38, 1, 62, 2, 54, 7, 28, 11, 4, 11, -10, 5], shade(skin.beak, -0.18));
      line(c, 4, 8, 40, 7, alpha(skin.dark, 0.5), 2);
    }, { shadow: 0.5, outline: 2 }),

    fan: (n) => part(`reptavian tail fan ${n}`, [-52, -24, 62, 48], (c) => {
      const skin = FLOCK[n];
      fillShape(c, [4, 0, -14, -14, -40, -18, -32, -4, -46, 4, -30, 8, -34, 18, -12, 10], skin.wing);
      for (const [x, y] of [[-38, -16], [-42, 4], [-32, 16]]) line(c, 2, 0, x, y, shade(skin.base, -0.3), 2.4);
    }, { shadow: 0.3, outline: 2 }),

    kit(n, far) {
      const skin = FLOCK[n];
      const o = { dark: far ? 0.42 : 0, outline: 2 };
      return {
        upper: 28,
        lower: 28,
        thigh: part(`reptavian thigh ${n} ${far}`, [-26, -22, 52, 64], (c) => hide(c, smoothShape([-11, -8, 2, -14, 13, -6, 11, 12, 6, 29, -7, 29, -11, 12]), skin, { seed: 91, size: 6 }), { ...o, fade: [-15, 0] }),
        shin: part(`reptavian shin ${n} ${far}`, [-22, -14, 44, 56], (c) => hide(c, smoothShape([-6, -5, 6, -5, 6, 12, 4, 29, -5, 29, -7, 12]), skin, { seed: 92, size: 5 }), o),
        foot: part(`reptavian foot ${n} ${far}`, [-26, -14, 60, 34], (c) => {
          for (const [x0, x1, y1] of [[-2, -15, 5], [0, 12, 6], [2, 20, 5]]) {
            line(c, x0, 0, x1, y1 - 2, INK, 9);
            line(c, x0, 0, x1, y1 - 2, skin.base, 6);
            const d = Math.sign(x1);
            poly(c, [x1 - d * 2, y1 - 6, x1 + d * 7, y1 - 3, x1 + d * 9, y1 + 3, x1 - d * 1, y1 + 1], "#e6d6b2", INK, 1.2);
          }
        }, o),
      };
    },
  };

  const flockTail = points(12);
  const flockNeck = points(9);
  const FLOCK_SKIN = FLOCK.map((skin, i) => ({ name: `reptavian ${i}`, base: skin.base, light: skin.light, dark: skin.dark, belly: skin.belly }));

  /*
   * Poses: flying (with flap), diving, standing, and down, which lays it out on the ground.
   * down is 1 for a stunned one and 2 for a defeated one.
   */
  function reptavian(ctx, b) {
    const t = b.time;
    const n = b.variant || 0;
    const hurt = b.hurt || 0;
    const down = b.down || 0;
    const skin = FLOCK_SKIN[n];
    const beat = b.flying ? sin(b.flap) : 0;
    const near = REPTAVIAN.kit(n, false);
    const far = REPTAVIAN.kit(n, true);
    const breath = sin(t * 3) * 1.2;

    const wing = (isFar) => {
      ctx.save();
      ctx.translate((isFar ? 12 : -1) - (b.dive ? 14 : 0), isFar ? -14 : -10);
      if (down) {
        // Sprawled: one wing up against the light, the other flat on the ground.
        ctx.rotate(isFar ? 0.5 : -0.12);
        ctx.scale(1, isFar ? (down > 1 ? 0.4 : 0.62) : -0.3);
        stamp(ctx, REPTAVIAN.wing(n, hurt, isFar));
      } else if (b.dive || !b.flying) {
        ctx.rotate((b.dive ? 0.12 : -0.1) + (isFar ? 0.22 : 0) + sin(t * 3 + (isFar ? 1 : 0)) * 0.02);
        stamp(ctx, REPTAVIAN.folded(n, isFar));
      } else {
        // The tips trail behind the shoulder on every beat.
        const f = isFar ? sin(b.flap + 0.25) : beat;
        const tall = (f < 0 ? -1 : 1) * max(0.26, Math.abs(f)) * (f < 0 ? 0.72 : 0.94);
        const lag = cos(b.flap) * 0.22 + (isFar ? -0.42 * max(0, f) : -0.06);
        ctx.transform(1, 0, lag * (tall < 0 ? -1 : 1), tall, 0, 0);
        stamp(ctx, REPTAVIAN.wing(n, hurt, isFar));
      }
      ctx.restore();
    };

    wing(true);
    const sway = sin(t * 5) * 8;
    curve(flockTail, -26, 6, -52, 12, -78, down ? 34 : 6 + sway * 0.6, -108, down ? 38 : -6 + sway * 1.4, (s) => lerp(16, 3, Math.pow(s, 0.8)));
    tube(ctx, flockTail, skin, { side: -1 });
    const end = flockTail[flockTail.length - 1];
    stamp(ctx, REPTAVIAN.fan(n), end.x + 2, end.y, Math.atan2(-end.ty, -end.tx));

    const swing = sin(t * 4) * 3;
    const step = (kit, x, phase) => {
      if (down) leg(ctx, kit, x, 14, x - 34, 36, 1, 0.5);
      else if (b.dive) leg(ctx, kit, x, 14, x - 40, 34, 1, 1.1);
      else if (b.flying) leg(ctx, kit, x, 14, x - 20 + swing, 50, 1, 0.75);
      else leg(ctx, kit, x, 14, x + 8 + sin((b.gait || 0) + phase) * 10, 62, 1);
    };
    step(far, 6, 0);

    // The neck reaches out to strike and goes slack when it's down.
    const reach = b.dive ? 20 : b.mouth ? 8 : 0;
    const hx = down ? 66 : 48 + reach;
    const hy = down ? (down > 1 ? 34 : 24 + breath) : -30 + reach * 0.9 + breath + beat * 3;
    curve(flockNeck, 20, -4, 34, down ? -2 : -8, hx - 22, hy + (down ? -14 : 8), hx - 2, hy, (s) => lerp(21, 12, s));
    tube(ctx, flockNeck, skin);
    stamp(ctx, REPTAVIAN.body(n, hurt), 0, breath * 0.4);
    step(near, -10, PI);

    ctx.save();
    ctx.translate(hx, hy);
    ctx.rotate(down ? 0.12 : b.head || 0);
    const open = down > 1 ? 0.12 : b.mouth ? 0.5 + sin(t * 20) * 0.04 : 0.05;
    if (open > 0.2) {
      poly(ctx, [2, 2, 66, 6, 58 * cos(open), 8 + 58 * sin(open), 4, 10], "#4a1613", INK, 1.6);
      line(ctx, 10, 9, 42, 10 + open * 22, "#c2564c", 5);
    }
    stamp(ctx, REPTAVIAN.jaw(n), 4, 8, open);
    stamp(ctx, REPTAVIAN.head(n, hurt));
    const bright = b.active || b.dazed;
    eye(ctx, 16, -9, 5, 4, bright ? "#ffe23d" : "#c2a052", { closed: down > 1 ? 1 : b.dazed ? 0.5 : 0, slit: 0.22, lid: shade(FLOCK[n].base, -0.2), brow: 0.45, shine: bright ? 15 : 0.1 });
    if (b.dazed) stars(ctx, 10, -58, t);
    ctx.restore();

    wing(false);
  }

  const HURT = [0, 1, 2];
  poses.mudhorn = ["mudhorn", HURT.map((hurt) => ({ time: 0, hurt }))];
  poses.krayt = ["krayt", HURT.map((hurt) => ({ time: 0, headX: 120, headY: -210, mouth: 1, hurt }))];
  poses.mythosaur = ["mythosaur", HURT.map((hurt) => ({ time: 0, headX: 190, headY: -185, hurt }))];
  poses.reptavians = ["reptavian", [0, 1, 2].flatMap((variant) => [...HURT.map((hurt) => ({ time: 0, flap: 1, flying: true, variant, hurt })), { time: 0, variant }])];

  Object.assign(MQ.BossArt, { mudhorn, krayt, slabs, soil, mythosaur, reptavian });
})(window.MQ);
