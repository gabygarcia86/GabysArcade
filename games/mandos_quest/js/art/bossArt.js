/* The Reptavians and the Imperial Guardian. The great beasts are in beastArt.js. */
(function (MQ) {
  const { box, poly, oval, line, glow, metal, shade, lerp } = MQ.U;
  const INK = MQ.INK;
  const { sin, cos, max, PI } = Math;

  function fillPath(ctx, fill, width = 2.5) {
    ctx.fillStyle = fill;
    ctx.fill();
    if (width) {
      ctx.strokeStyle = INK;
      ctx.lineWidth = width;
      ctx.lineJoin = "round";
      ctx.stroke();
    }
  }

  function leg(ctx, hx, hy, fx, fy, first, second, bend, color, width, claws = 3) {
    const j = MQ.Anim.ik(hx, hy, fx, fy, first, second, bend);
    const { ex, ey } = j;
    MQ.Anim.limb(ctx, hx, hy, j.x, j.y, ex, ey, width, color);
    poly(ctx, [ex - width * 0.6, ey - width * 0.3, ex + width * 0.7, ey - width * 0.3, ex + width * 0.95, ey + width * 0.45, ex - width * 0.7, ey + width * 0.45], shade(color, -0.2), INK, 2);
    for (let i = 0; i < claws; i++) {
      const x = ex + width * (i * 0.42 - 0.1);
      poly(ctx, [x, ey + width * 0.2, x + width * 0.28, ey + width * 0.2, x + width * 0.3, ey + width * 0.5], "#d8cbb0", INK, 1);
    }
  }

  function stars(ctx, x, y, time) {
    for (let i = 0; i < 4; i++) {
      const a = time * 4 + (i * PI) / 2;
      glow(ctx, x + cos(a) * 34, y + sin(a) * 9, 13, "#ffe27a", 0.9);
      oval(ctx, x + cos(a) * 34, y + sin(a) * 9, 3, 3, "#fff6c9");
    }
  }

  /* ---------- Nevarro Reptavian, drawn from the center of its body ---------- */

  function reptavian(ctx, r) {
    const t = r.time;
    const flap = r.flying ? sin(r.flap) : 0.15;

    const wing = (color, depth) => {
      const wx = r.flying ? -14 - depth * 12 : -30;
      const wy = r.flying ? -14 - flap * 78 : -44;
      const tx = r.flying ? -104 + depth * 20 : -82;
      const ty = r.flying ? -10 - flap * 62 : 14;
      ctx.beginPath();
      ctx.moveTo(14, -14);
      ctx.quadraticCurveTo(8, wy, wx, wy);
      ctx.lineTo(tx, ty);
      ctx.quadraticCurveTo(-70, ty + 8, -64, 16 - flap * 14);
      ctx.quadraticCurveTo(-44, 4, -38, 24);
      ctx.quadraticCurveTo(-20, 8, -2, 18);
      ctx.closePath();
      fillPath(ctx, metal(ctx, color, -80, 30, 0.3));
      for (const [ex, ey] of [[tx, ty], [-64, 16 - flap * 14], [-38, 24]]) line(ctx, wx, wy, ex, ey, shade(color, -0.45), 3);
      line(ctx, 14, -14, wx, wy, shade(color, -0.3), 7);
      poly(ctx, [wx - 4, wy, wx + 4, wy + 2, wx + 4, wy - 12], "#d8cbb0", INK, 1);
    };

    wing("#57282c", 1);

    ctx.beginPath();
    ctx.moveTo(-28, 0);
    ctx.quadraticCurveTo(-70, 10 + sin(t * 5) * 8, -98, -8 + sin(t * 5) * 12);
    ctx.lineTo(-62, 18);
    ctx.quadraticCurveTo(-40, 22, -20, 16);
    ctx.closePath();
    fillPath(ctx, r.color || "#8c4038", 2);

    const swing = r.flying ? sin(t * 4) * 3 : 0;
    for (const [x, c] of [[-14, "#57282c"], [6, "#7a3832"]]) {
      if (r.flying) leg(ctx, x, 14, x - 16, 46 + swing, 22, 22, 1, c, 9);
      else leg(ctx, x, 14, x + 12 + sin(r.gait + x) * 10, 60, 26, 26, 1, c, 10);
    }

    ctx.beginPath();
    ctx.ellipse(0, 4, 40, 24, -0.2, 0, MQ.TAU);
    fillPath(ctx, metal(ctx, r.color || "#8c4038", -24, 30, 0.35));
    for (let i = 0; i < 5; i++) line(ctx, 4 + i * 6, 12 - i * 3, 2 + i * 6, 22 - i * 3, "#d79a66", 4);

    ctx.save();
    ctx.translate(36, -18);
    ctx.rotate(r.head || 0);
    poly(ctx, [-16, 2, 2, -22, 20, -14, 4, 20], metal(ctx, r.color || "#8c4038", -22, 20), INK, 2);
    poly(ctx, [6, -30, -40, -50, -6, -16], "#d8893c", INK, 2);
    poly(ctx, [-2, -18, -32, -26, -10, -8], "#b5623a", INK, 2);
    const open = r.mouth ? 14 : 3;
    poly(ctx, [22, -10, 66, -2, 24, 2 + open], "#4a1d1a", INK, 2);
    poly(ctx, [4, -28, 30, -26, 78, -4 - open * 0.3, 26, -6, 6, -6], metal(ctx, "#c9854f", -28, -4), INK, 2);
    poly(ctx, [8, -4, 24, 0, 70, 4 + open, 22, 10 + open * 0.6, 4, 6], metal(ctx, "#a3603d", -4, 18), INK, 2);
    for (let i = 0; i < 4; i++) poly(ctx, [34 + i * 9, -6, 39 + i * 9, -5, 36 + i * 9, 1], "#f1e6cc");
    const eyeColor = r.active ? "#ffe23d" : "#8d7a4a";
    oval(ctx, 22, -18, 4.5, 3.5, eyeColor, INK, 1.2);
    oval(ctx, 23.5, -18, 1.4, 3, INK);
    if (r.active) glow(ctx, 22, -18, 15, eyeColor, 0.6);
    if (r.dazed) stars(ctx, 14, -56, t);
    ctx.restore();

    wing(r.wing || "#a84b3c", 0);
  }

  /* ---------- Imperial Guardian ---------- */

  function guardian(ctx, b) {
    const t = b.time;
    const g = b.gait;
    const slam = b.slam || 0;
    const open = b.open || 0;
    const hull = "#5b6570";

    for (const [x, o, color] of [[-52, 0, "#2e343b"], [46, PI, "#434b55"]]) {
      const fx = x + (b.moving ? cos(g + o) * 24 : 0);
      const fy = -14 - (b.moving ? max(0, sin(g + o)) * 18 : 0);
      const j = MQ.Anim.ik(x * 0.6, -118, fx, fy, 64, 64, -1);
      const { x: kx, y: ky } = j;
      MQ.Anim.limb(ctx, x * 0.6, -118, kx, ky, fx, fy, 22, color);
      oval(ctx, kx, ky, 15, 15, metal(ctx, "#6b7581", ky - 15, ky + 15), INK, 2);
      poly(ctx, [fx - 30, 0, fx - 18, -22, fx + 22, -22, fx + 36, 0], metal(ctx, color, -22, 0), INK, 2);
    }

    const ram = (color, offset) => {
      const sx = 30 + offset;
      const ex = lerp(96, 118, slam) + offset;
      const ey = slam < 0.5 ? lerp(-150, -250, slam * 2) : lerp(-250, -12, (slam - 0.5) * 2);
      const j = MQ.Anim.ik(sx, -186, ex, ey, 92, 92, -1);
      MQ.Anim.limb(ctx, sx, -186, j.x, j.y, j.ex, j.ey, 18, color);
      box(ctx, j.ex - 22, j.ey - 20, 44, 34, 5, metal(ctx, "#7b8591", j.ey - 20, j.ey + 14), INK, 2);
      line(ctx, j.ex - 14, j.ey - 3, j.ex + 14, j.ey - 3, "#e0a43a", 4);
    };
    ram("#39414a", -26);

    box(ctx, -46, -134, 92, 30, 6, "#2b3037", INK, 2);
    poly(ctx, [-78, -150, -66, -222, -10, -246, 64, -234, 84, -186, 62, -128, -56, -124], metal(ctx, hull, -246, -124, 0.34), INK, 3);
    for (let i = 0; i < 4; i++) line(ctx, -62, -204 + i * 14, -30, -208 + i * 14, "#2b3037", 4);
    poly(ctx, [-12, -240, 48, -232, 60, -210, -6, -214], metal(ctx, "#49525c", -240, -210), INK, 2);
    line(ctx, 6, -222, 50, -220, "#ff3a30", 4);
    glow(ctx, 32, -221, 30, "#ff3a30", 0.6);

    // The armor doors slide apart to show the reactor.
    box(ctx, -8, -200, 62, 58, 8, "#15181d", INK, 2);
    if (open > 0.05) {
      oval(ctx, 23, -171, 20 * open, 20 * open, "#ffd45c");
      oval(ctx, 23, -171, 10 * open, 10 * open, "#ffffff");
      glow(ctx, 23, -171, 80 * open, "#ff9a30", 0.8 + sin(t * 12) * 0.2);
    }
    const door = metal(ctx, "#6b7581", -200, -142);
    poly(ctx, [-8, -200, 54, -200, 54, -172 - open * 26, -8, -172 - open * 26], door, INK, 2);
    poly(ctx, [-8, -170 + open * 24, 54, -170 + open * 24, 54, -142, -8, -142], door, INK, 2);

    // Cannon
    ctx.save();
    ctx.translate(-30, -246);
    ctx.rotate(b.aim || 0);
    box(ctx, 8, -9, 74, 7, 2, "#30363e", INK, 2);
    box(ctx, 8, 2, 74, 7, 2, "#30363e", INK, 2);
    box(ctx, -22, -18, 44, 30, 8, metal(ctx, "#69737f", -18, 12), INK, 2);
    if (b.charge) glow(ctx, 84, 0, 22 + b.charge * 34, "#ff4a3d", 0.9);
    ctx.restore();

    box(ctx, -70, -188, 30, 22, 3, "#39414a", INK, 2);
    line(ctx, -62, -177, -48, -177, "#c9d0d8", 3);
    ram("#59636e", 14);
    if (b.dazed) stars(ctx, 10, -280, t);
  }

  MQ.BossArt = { reptavian, guardian };
})(window.MQ);
