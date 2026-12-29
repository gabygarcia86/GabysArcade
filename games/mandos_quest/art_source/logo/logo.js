/*
 * Paints the game's logo: forged letters with chiselled edges, steel over gold. The Q holds the
 * last star map, and its tail is a blade that underlines the rest of the word. The game doesn't
 * load this file. It loads the picture that make_logo.html saves: assets/ui/ui_logo.webp.
 */
(function (MQ) {
  const { clamp, lerp, smooth, rng, makeCanvas } = MQ.U;
  const { noise } = MQ.SpaceRocks.relief;
  const { sin, cos, min, max, sqrt, PI } = Math;
  const TAU = MQ.TAU;

  const W = 1080;
  const H = 460;
  const STEEL = [[0, 20, 25, 36], [0.24, 62, 74, 94], [0.45, 124, 141, 163], [0.62, 184, 199, 216], [0.8, 236, 243, 250], [1, 255, 255, 255]];
  const GOLD = [[0, 58, 26, 8], [0.22, 128, 68, 16], [0.42, 200, 126, 34], [0.58, 246, 186, 66], [0.74, 255, 220, 116], [0.88, 255, 244, 194], [1, 255, 255, 244]];
  // wide is how far the letters are stretched. The top line is spaced to nearly fill the word below.
  const TOP_LINE = { size: 128, base: 126, wide: 1.2, fill: 0.95 };
  const BIG = { size: 258, base: 339, gap: 10, wide: 1 };
  const Q_WIDE = 1.16; // Makes room for the map.

  // How far every pixel is from the edge of the letters, by the exact distance transform.
  function depths(alpha, w, h) {
    const FAR = 1e9;
    const field = new Float64Array(w * h);
    for (let i = 0; i < field.length; i++) field[i] = alpha[i * 4 + 3] > 127 ? FAR : 0;
    const longest = max(w, h);
    const line = new Float64Array(longest);
    const at = new Int32Array(longest);
    const border = new Float64Array(longest + 1);
    const pass = (count, length, step, next) => {
      for (let row = 0; row < count; row++) {
        const start = row * next;
        for (let i = 0; i < length; i++) line[i] = field[start + i * step];
        let k = 0;
        at[0] = 0;
        border[0] = -FAR;
        border[1] = FAR;
        for (let q = 1; q < length; q++) {
          let cross;
          do {
            const p = at[k];
            cross = (line[q] + q * q - line[p] - p * p) / (2 * q - 2 * p);
          } while (cross <= border[k] && --k >= 0);
          k++;
          at[k] = q;
          border[k] = cross;
          border[k + 1] = FAR;
        }
        k = 0;
        for (let q = 0; q < length; q++) {
          while (border[k + 1] < q) k++;
          field[start + q * step] = (q - at[k]) ** 2 + line[at[k]];
        }
      }
    };
    pass(w, h, w, 1);
    pass(h, w, 1, w);
    for (let i = 0; i < field.length; i++) field[i] = sqrt(field[i]);
    return field;
  }

  function ramp(stops, k, out) {
    let i = 1;
    while (i < stops.length - 1 && k > stops[i][0]) i++;
    const [a, b] = [stops[i - 1], stops[i]];
    const f = clamp((k - a[0]) / (b[0] - a[0]), 0, 1);
    for (let c = 0; c < 3; c++) out[c] = lerp(a[c + 1], b[c + 1], f);
  }

  const font = (size) => `800 ${size}px Oxanium, ${MQ.FONT}`;

  // Where each letter goes, centered on x.
  function lay(c, word, { size, gap = 0, wide = 1 }, center) {
    c.font = font(size);
    const widths = [...word].map((letter) => c.measureText(letter).width * (letter === "Q" ? Q_WIDE : wide));
    const whole = widths.reduce((sum, w) => sum + w + gap, -gap);
    let x = center - whole / 2;
    const letters = [...word].map((letter, i) => {
      const spot = { letter, x, w: widths[i], wide: letter === "Q" ? Q_WIDE : wide };
      x += widths[i] + gap;
      return spot;
    });
    return { letters, left: center - whole / 2, right: center + whole / 2 };
  }

  function shape(c, points) {
    c.beginPath();
    for (let i = 0; i < points.length; i += 2) c.lineTo(points[i], points[i + 1]);
    c.closePath();
    c.fill();
  }

  // Everything forged from metal, as one flat shape.
  function metalwork(c, top, big) {
    c.fillStyle = "#fff";
    for (const [line, { size, base }] of [[top, TOP_LINE], [big, BIG]]) {
      c.font = font(size);
      for (const { letter, x, wide } of line.letters) {
        c.save();
        c.translate(x, base);
        c.scale(wide, 1);
        c.fillText(letter === "Q" ? "O" : letter, 0, 0);
        c.restore();
      }
    }
    // The tail of the Q cuts through its corner and sweeps under the word.
    const q = big.letters[0];
    const [x, y] = [q.x + q.w, BIG.base];
    shape(c, [x - 66, y - 30, x - 34, y - 46, x + 14, y + 19, big.right + 30, y + 19, big.right - 44, y + 39, x - 14, y + 39]);
  }

  // The hologram inside the Q.
  function starMap(c, q) {
    const x = q.x + q.w / 2;
    const y = BIG.base - BIG.size * 0.35;
    const [rx, ry] = [q.w * 0.36, BIG.size * 0.3];
    c.save();
    c.beginPath();
    c.rect(x - rx, y - ry, rx * 2, ry * 2);
    c.clip();
    const deep = c.createRadialGradient(x, y, 4, x, y, ry * 1.1);
    deep.addColorStop(0, "#1b6f96");
    deep.addColorStop(0.45, "#0b2f52");
    deep.addColorStop(1, "#050b1c");
    c.fillStyle = deep;
    c.fillRect(x - rx, y - ry, rx * 2, ry * 2);
    c.strokeStyle = "rgba(126,226,255,0.6)";
    c.lineWidth = 2;
    for (const [w, h, turn] of [[46, 15, -0.5], [46, 15, 0.62], [31, 31, 0], [58, 58, 0]]) {
      c.beginPath();
      c.ellipse(x, y, w, h, turn, 0, TAU);
      c.stroke();
    }
    const random = rng(12);
    const stars = Array.from({ length: 9 }, (_, i) => {
      const a = (i / 9) * TAU + random.range(-0.2, 0.2);
      const d = random.range(22, 56);
      return [x + cos(a) * d * 0.86, y + sin(a) * d];
    });
    c.strokeStyle = "rgba(170,240,255,0.5)";
    c.lineWidth = 1.6;
    c.beginPath();
    for (const i of [0, 2, 3, 5, 6, 8, 0]) c.lineTo(...stars[i]);
    c.stroke();
    c.shadowColor = "#7ee2ff";
    c.shadowBlur = 12;
    c.fillStyle = "#e6fbff";
    for (const [sx, sy] of stars) {
      c.beginPath();
      c.arc(sx, sy, random.range(1.8, 3.8), 0, TAU);
      c.fill();
    }
    spark(c, x, y, 31, "#ffffff");
    c.restore();
  }

  // A star with four points.
  function spark(c, x, y, r, color) {
    c.save();
    c.shadowColor = "#9fe8ff";
    c.shadowBlur = 20;
    c.fillStyle = color;
    c.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU - PI / 2;
      const d = i % 2 ? r * 0.16 : r;
      c.lineTo(x + cos(a) * d, y + sin(a) * d);
    }
    c.fill();
    c.fill();
    c.restore();
  }

  function subtitle(c, y) {
    const words = lay(c, "THE LAST STAR MAP", { size: 35, gap: 13 }, W / 2);
    c.save();
    c.font = font(35);
    c.lineJoin = "round";
    c.strokeStyle = "#060a18";
    c.lineWidth = 9;
    for (const { letter, x } of words.letters) c.strokeText(letter, x, y);
    c.shadowColor = "rgba(90,200,255,0.9)";
    c.shadowBlur = 14;
    c.fillStyle = "#a9e8ff";
    for (const { letter, x } of words.letters) c.fillText(letter, x, y);
    for (const side of [-1, 1]) {
      // A route between two stars on each side.
      const from = side < 0 ? words.left - 26 : words.right + 26;
      const to = from + side * 120;
      const fade = c.createLinearGradient(from, 0, to, 0);
      fade.addColorStop(0, "#8fdcff");
      fade.addColorStop(1, "rgba(143,220,255,0)");
      c.strokeStyle = fade;
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(from, y - 12);
      c.lineTo(to, y - 12);
      c.stroke();
      spark(c, from, y - 12, 12, "#e6fbff");
    }
    c.restore();
  }

  function paint() {
    const flat = makeCanvas(W, H);
    const f = flat.getContext("2d", { willReadFrequently: true });
    const big = lay(f, "QUEST", BIG, W / 2 - 6);
    const name = "MANDO\u2019S";
    const snug = lay(f, name, TOP_LINE, 0);
    const gap = ((big.right - big.left) * TOP_LINE.fill - (snug.right - snug.left)) / (name.length - 1);
    const top = lay(f, name, { ...TOP_LINE, gap }, W / 2 - 6);
    metalwork(f, top, big);
    const mask = f.getImageData(0, 0, W, H);
    const depth = depths(mask.data, W, H);

    // Edges slope up at an angle to a flat face, with a line engraved inside it.
    const heights = new Float32Array(W * H);
    for (let y = 0; y < H; y++) {
      const steel = y < TOP_LINE.base + 8;
      const [slope, line] = steel ? [6, 99] : [13, 18.5];
      for (let x = 0; x < W; x++) {
        const i = y * W + x;
        const d = depth[i];
        if (!d) continue;
        heights[i] = min(d, slope) + smooth((d - slope) / 8) * 1.2 - Math.exp(-(((d - line) / 1.5) ** 2)) * 2.4;
      }
    }

    const metal = f.createImageData(W, H);
    const { data } = metal;
    const color = [0, 0, 0];
    for (let y = 1; y < H - 1; y++) {
      const steel = y < TOP_LINE.base + 8;
      const [from, tall] = steel ? [TOP_LINE.base - TOP_LINE.size * 0.7, TOP_LINE.size * 0.7] : [BIG.base - BIG.size * 0.7, BIG.size * 0.7 + 39];
      const down = clamp((y - from) / tall, 0, 1);
      for (let x = 1; x < W - 1; x++) {
        const i = y * W + x;
        const a = mask.data[i * 4 + 3];
        if (!a) continue;
        // Slopes over a wide area, so the edges don't show steps.
        const gx = (heights[i + 1] - heights[i - 1]) * 0.25 + (heights[i + 1 - W] - heights[i - 1 - W] + heights[i + 1 + W] - heights[i - 1 + W]) * 0.125;
        const gy = (heights[i + W] - heights[i - W]) * 0.25 + (heights[i + W - 1] - heights[i - W - 1] + heights[i + W + 1] - heights[i - W + 1]) * 0.125;
        const l = 1 / sqrt(gx * gx + gy * gy + 1);
        const face = clamp((l - 0.78) / 0.2, 0, 1);
        const light = (gx * 0.42 + gy * 0.8) * l;
        // The faces mirror a bright sky, a dark horizon and the ground's glow.
        const wave = down + sin(x * 0.006 + 1) * 0.03;
        const mirror = wave < 0.52 ? lerp(0.86, 0.6, wave / 0.52) : lerp(0.34, 0.66, (wave - 0.52) / 0.48);
        const brushed = noise(x / 34, y / 1.7, 3) * 0.05 + noise(x / 7, y / 7, 8) * 0.035;
        // Scratches and dents from the road.
        const worn = clamp(noise((x + y * 0.7) / 46, (y - x * 0.35) / 2.2, 17) * 2.6 - 1.55, 0, 1) * 0.3 * smooth(noise(x / 60, y / 60, 5) * 1.6 + 0.4);
        const k = lerp(0.52 + light * 0.62 - down * 0.08, mirror + brushed - worn, face);
        ramp(steel ? STEEL : GOLD, clamp(k, 0, 1), color);
        data[i * 4] = color[0];
        data[i * 4 + 1] = color[1];
        data[i * 4 + 2] = color[2];
        data[i * 4 + 3] = a;
      }
    }

    const out = makeCanvas(W, H);
    const c = out.getContext("2d");
    const q = big.letters[0];
    const stamp = (tint, spread, drop, steel) => {
      const one = makeCanvas(W, H);
      const o = one.getContext("2d");
      o.drawImage(flat, 0, 0);
      o.globalCompositeOperation = "source-in";
      o.fillStyle = tint;
      o.fillRect(0, 0, W, H);
      if (steel) {
        o.fillStyle = steel;
        o.fillRect(0, 0, W, TOP_LINE.base + 8);
      }
      for (let i = 0; i < 28; i++) c.drawImage(one, cos((i / 28) * TAU) * spread, sin((i / 28) * TAU) * spread + drop);
      return one;
    };
    // A warm glow, a dark outline like the characters', then the thickness of the letters.
    c.save();
    c.shadowColor = "rgba(255,176,64,0.5)";
    c.shadowBlur = 28;
    c.drawImage(flat, 0, 0);
    c.restore();
    stamp("#070a16", 9, 3);
    starMap(c, q);
    const side = stamp("#4a240c", 0, 0, "#28313f");
    for (let i = 9; i > 0; i--) c.drawImage(side, 0, i * 0.9);
    f.putImageData(metal, 0, 0);
    c.drawImage(flat, 0, 0);
    // Light catching a few corners.
    spark(c, big.right - 3, BIG.base - BIG.size * 0.69, 30, "#fffdf0");
    spark(c, big.right + 27, BIG.base + 20, 20, "#fffdf0");
    spark(c, top.left + 4, TOP_LINE.base - TOP_LINE.size * 0.68, 18, "#ffffff");
    subtitle(c, H - 22);
    return out;
  }

  // The finished logo, as a canvas. See make_logo.html.
  MQ.paintLogo = async () => {
    await document.fonts.load(font(40), "MANDO\u2019S QUEST");
    return paint();
  };
})(window.MQ);
