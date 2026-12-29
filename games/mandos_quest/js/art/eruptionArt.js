/*
 * The eruptions over Nevarro: the lava swells and marks how far it will reach, then a jet of it
 * bursts out of the crust. The jet is painted once as a short loop, before the stage starts.
 */
(function (MQ) {
  const { glow, oval, poly, clamp, lerp, smooth, makeCanvas } = MQ.U;
  const { noise } = MQ.SpaceRocks.relief;
  const { sin, cos, max, min, floor, PI } = Math;

  const W = 112;
  const H = 336;
  const FRAMES = 8;
  const WIDE = 1.6; // The picture's width, in widths of the strike.
  const HEAT = [[0, 70, 14, 12], [0.12, 190, 44, 16], [0.34, 255, 112, 28], [0.6, 255, 186, 66], [0.85, 255, 240, 170], [1, 255, 255, 236]];

  function heatColor(k, out) {
    let i = 1;
    while (i < HEAT.length - 1 && k > HEAT[i][0]) i++;
    const [a, b] = [HEAT[i - 1], HEAT[i]];
    const f = clamp((k - a[0]) / (b[0] - a[0]), 0, 1);
    for (let c = 0; c < 3; c++) out[c] = lerp(a[c + 1], b[c + 1], f);
  }

  let jet = null;
  let column = null;

  // Frames side by side. Every pattern moves up one full repeat over the loop.
  function paintJet() {
    const canvas = makeCanvas(W * FRAMES, H);
    const ctx = canvas.getContext("2d");
    const color = [0, 0, 0];
    for (let f = 0; f < FRAMES; f++) {
      const image = ctx.createImageData(W, H);
      const { data } = image;
      const move = f / FRAMES;
      for (let py = 0; py < H; py++) {
        const v = 1 - (py + 0.5) / H; // 0 at the ground, 1 at the tip.
        const body = 0.6 * (1 - v ** 2.4) ** 0.75 + 0.22 * Math.exp(-v * 16);
        for (let px = 0; px < W; px++) {
          const u = ((px + 0.5) / W) * 2 - 1;
          const big = noise((v - move) * 6, u * 2.4 + 9, 3, 6);
          const small = noise((v * 2 - move) * 7, u * 6 + 4, 8, 7);
          const fine = noise((v * 4 - move) * 8, u * 13, 12, 8);
          const inside = body - Math.abs(u + big * 0.09 * (0.3 + v)) + (big * 0.13 + small * 0.12 + fine * 0.05) * (0.45 + v * 0.9);
          if (inside <= 0) continue;
          // Cooled crust breaks up the glow, more so toward the tip.
          const crust = clamp(small * 0.8 + fine * 0.5 - 0.22 + v * 0.18, 0, 1);
          const heat = clamp((inside / 0.5) * (1.2 - v * 0.42) - crust * 0.62, 0, 1);
          heatColor(heat, color);
          const i = (py * W + px) * 4;
          data[i] = color[0];
          data[i + 1] = color[1];
          data[i + 2] = color[2];
          data[i + 3] = smooth(inside / 0.05) * 255;
        }
      }
      ctx.putImageData(image, f * W, 0);
    }
    return canvas;
  }

  // The marked column of hot air before it blows. Brightest at the ground and along its edges.
  function paintColumn() {
    const canvas = makeCanvas(64, 256);
    const ctx = canvas.getContext("2d");
    const image = ctx.createImageData(64, 256);
    for (let y = 0; y < 256; y++) {
      for (let x = 0; x < 64; x++) {
        const v = 1 - y / 255;
        const u = Math.abs((x + 0.5) / 32 - 1);
        const tip = y < 3 ? 0.6 : 0;
        const a = clamp(0.4 + (1 - v) * 0.45 + u ** 8 * 0.5 + tip, 0, 1);
        image.data.set([255, 104 + (1 - v) * 50, 52, a * 255], (y * 64 + x) * 4);
      }
    }
    ctx.putImageData(image, 0, 0);
    return canvas;
  }

  function prepare(events = [{ type: "strike", style: "eruption" }]) {
    if (jet || !events.some((e) => e.type === "strike" && e.style === "eruption")) return;
    jet = paintJet();
    column = paintColumn();
  }

  // Both are drawn with the ground at 0 and up as negative y.
  function place(ctx, o, from) {
    ctx.save();
    ctx.translate(o.x, from);
    if (o.fromTop) ctx.scale(1, -1);
    return Math.abs(o.y - from);
  }

  const part = (i, salt) => {
    const v = sin(i * 127.1 + salt * 311.7) * 43758.5453;
    return v - floor(v);
  };

  // k goes from 0 to 1 as it gets ready to blow.
  function warn(ctx, o, from, k, time) {
    prepare();
    const reach = place(ctx, o, from);
    const { w } = o;
    ctx.globalAlpha = 0.14 + k * 0.3;
    ctx.drawImage(column, -w / 2, -reach, w, reach);
    ctx.globalAlpha = 1;
    // Embers rise faster and faster.
    for (let i = 0; i < 12; i++) {
      const life = (part(i, 1) + o.age * (0.5 + part(i, 2) * 0.5 + k * 0.5)) % 1;
      const x = (part(i, 3) - 0.5) * w * 0.85 + sin(time * 5 + i) * 4;
      ctx.globalAlpha = (1 - life) * min(1, k * 3);
      oval(ctx, x, -life * reach * 0.85, 1.4 + part(i, 4) * 1.6, 1.6 + part(i, 4) * 2.4, i % 3 ? "#ff9a3d" : "#ffe08a");
    }
    ctx.globalAlpha = 1;
    // The ground swells and boils.
    glow(ctx, 0, 0, w * (0.55 + k * 0.6), "#ff7a2c", 0.55 + k * 0.4);
    const swell = 7 + k * 15;
    oval(ctx, 0, 2, w * 0.5, swell + 4, "#4a1712");
    oval(ctx, 0, 3, w * 0.44, swell, "#d8481a");
    oval(ctx, 0, 5, w * 0.3, swell * 0.7, "#ffa63e");
    for (let i = 0; i < 5; i++) {
      const life = (part(i, 5) + o.age * (1.1 + part(i, 6))) % 1;
      const size = sin(life * PI) * (3 + k * 6);
      oval(ctx, (i - 2) * w * 0.17, -swell * 0.62 * cos((i - 2) * 0.55), size, size * 0.85, "#ffd670", "#e2571c", 1.5);
    }
    ctx.restore();
  }

  function blast(ctx, o, from, time) {
    prepare();
    const reach = place(ctx, o, from);
    const { w } = o;
    const t = o.age - o.warn;
    const seed = o.seed + floor(o.x);
    const rise = 0.86 + smooth(t / 0.08) * 0.14;
    glow(ctx, 0, -reach * 0.35, w * 1.5, "#ff6a24", 0.55);
    glow(ctx, 0, -reach * 0.8, w * 0.95, "#ff6a24", 0.35);
    // Smoke torn off the tip.
    for (let i = 0; i < 4; i++) glow(ctx, (part(i, 7) - 0.5) * w * 0.9, -reach * (0.82 + t * 0.3 + i * 0.05), w * (0.3 + t * 0.7), "#35191a", 0.5);
    const f = floor(time * 26 + seed) % FRAMES;
    // Smaller jets spray out on both sides, behind the main one.
    for (const [side, tilt, long, late] of [[-1, 0.62, 0.95, 3], [1, 0.55, 1.1, 5], [-1, 0.27, 1.45, 1], [1, 0.3, 1.3, 6]]) {
      ctx.save();
      ctx.translate(side * w * 0.26, 0);
      ctx.rotate(side * tilt);
      const high = w * long * (1 - max(0, t - 0.3) * 1.4);
      ctx.drawImage(jet, ((f + late) % FRAMES) * W, 0, W, H, -w * 0.27, -high, w * 0.54, high + 8);
      ctx.restore();
    }
    ctx.drawImage(jet, f * W, 0, W, H, (-w * WIDE) / 2, -reach * rise, w * WIDE, reach * rise + 4);
    // Molten drops thrown clear, stretched along their path.
    for (let i = 0; i < 16; i++) {
      const start = part(i, seed) * 0.75 + 0.2;
      const vx = (part(i, 8) - 0.5) * w * 3.4;
      const up = 170 + part(i, 9) * 190;
      const x = Math.sign(vx) * w * 0.16 + vx * t;
      const y = -reach * start - up * t + 620 * t * t;
      if (y > 0) continue;
      const size = 1.6 + part(i, 10) * 2.6;
      const a = Math.atan2(1240 * t - up, vx);
      const [dx, dy] = [cos(a) * size, sin(a) * size];
      poly(ctx, [x + dy, y - dx, x - dx * 7, y - dy * 7, x - dy, y + dx], "rgba(226,72,22,0.8)");
      oval(ctx, x, y, size, size, "#ff9c3a");
    }
    glow(ctx, 0, 0, w * 0.95, "#ffb050", 0.75);
    ctx.restore();
  }

  MQ.Eruption = { warn, blast, prepare };
})(window.MQ);
