/*
 * MenuGags: the silly things the droids on the main menu do when tapped. Each droid has
 * ten, picked at random, never the same one twice in a row.
 *
 * A gag is a function of time that fills in a `move` record (offsets, squash, spin), plus
 * optional effects drawn behind or in front of the droid, and sounds scheduled when it
 * starts. Fart clouds, words and sparks are worked out from time alone, so a gag needs no
 * per-frame state. Distances are in droid half-heights, so gags scale with the menu.
 */
(function (D) {
  const { TAU, clamp, lerp, ease } = D;

  const wave = (t, f) => Math.sin(t * f * TAU);
  const span = (t, a, b) => clamp((t - a) / (b - a), 0, 1); // 0 to 1 across [a, b]
  const arc = (t, a, b) => { const k = span(t, a, b); return 4 * k * (1 - k); }; // A hop: 0, 1, 0
  const decay = (t, a, rate) => (t < a ? 0 : Math.exp(-(t - a) * rate));
  const rand = (lo, hi) => lo + Math.random() * (hi - lo);
  const midi = (n) => 440 * Math.pow(2, (n - 69) / 12);

  const FART = "#b9d86a";
  const FART_WORD = "#dcf78a";

  /* ---------- Drawing helpers, in pixels around the droid's resting center ---------- */

  function cloud(c, x, y, r, alpha, color) {
    c.globalAlpha = alpha;
    c.fillStyle = color;
    c.beginPath();
    for (const [ox, oy, k] of [[0, 0, 1], [0.75, 0.2, 0.72], [-0.7, 0.25, 0.68], [0.1, -0.55, 0.62]]) {
      c.moveTo(x + ox * r + k * r, y + oy * r);
      c.arc(x + ox * r, y + oy * r, k * r, 0, TAU);
    }
    c.fill();
  }

  function label(c, text, x, y, px, color, alpha, rot) {
    c.save();
    c.translate(x, y);
    c.rotate(rot || 0);
    c.globalAlpha = alpha;
    c.font = `800 ${Math.max(11, px)}px Oxanium, "Segoe UI", sans-serif`;
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.lineJoin = "round";
    c.lineWidth = Math.max(2.5, px * 0.2);
    c.strokeStyle = "rgba(0,0,0,.85)";
    c.strokeText(text, 0, 0);
    c.fillStyle = color;
    c.fillText(text, 0, 0);
    c.restore();
  }

  function star(c, x, y, r, rot, color) {
    c.fillStyle = color;
    c.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = rot + (i / 10) * TAU - Math.PI / 2;
      const d = i % 2 ? r * 0.45 : r;
      c.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
    }
    c.closePath();
    c.fill();
  }

  function heart(c, x, y, r, color) {
    c.fillStyle = color;
    c.beginPath();
    c.moveTo(x, y + r * 0.9);
    c.bezierCurveTo(x - r * 1.4, y - r * 0.1, x - r * 0.7, y - r * 1.2, x, y - r * 0.45);
    c.bezierCurveTo(x + r * 0.7, y - r * 1.2, x + r * 1.4, y - r * 0.1, x, y + r * 0.9);
    c.fill();
  }

  function note(c, x, y, r, color) {
    c.fillStyle = color;
    c.strokeStyle = color;
    c.lineWidth = Math.max(1.5, r * 0.22);
    c.beginPath();
    c.ellipse(x, y, r * 0.55, r * 0.4, -0.4, 0, TAU);
    c.fill();
    c.beginPath();
    c.moveTo(x + r * 0.48, y);
    c.lineTo(x + r * 0.48, y - r * 1.6);
    c.quadraticCurveTo(x + r * 1.1, y - r * 1.2, x + r * 1.1, y - r * 0.7);
    c.stroke();
  }

  function bolt(c, x1, y1, x2, y2, s) {
    c.beginPath();
    c.moveTo(x1, y1);
    for (let i = 1; i < 5; i++) {
      const k = i / 5;
      c.lineTo(lerp(x1, x2, k) + rand(-0.15, 0.15) * s, lerp(y1, y2, k) + rand(-0.15, 0.15) * s);
    }
    c.lineTo(x2, y2);
    c.stroke();
  }

  function glow(c, r, color, alpha) {
    const g = c.createRadialGradient(0, 0, 0, 0, 0, r);
    g.addColorStop(0, color);
    g.addColorStop(1, "rgba(0,0,0,0)");
    c.globalAlpha = alpha;
    c.fillStyle = g;
    c.fillRect(-r, -r, r * 2, r * 2);
    c.globalAlpha = 1;
  }

  // Floating things (notes, hearts, Zs): `count` of them, one every `every` seconds.
  function floaters(c, t, s, count, every, life, draw) {
    for (let i = 0; i < count; i++) {
      const k = (t - i * every) / life;
      if (k < 0 || k >= 1) continue;
      const side = i % 2 ? 1 : -1;
      const x = (side * (0.55 + (i % 3) * 0.12) + Math.sin(k * 5 + i) * 0.15) * s;
      const y = (-0.8 - k * 1.5) * s;
      c.globalAlpha = k > 0.7 ? (1 - k) / 0.3 : Math.min(1, k * 6);
      draw(x, y, k, i);
    }
    c.globalAlpha = 1;
  }

  /* ---------- Gag building blocks ---------- */

  function addPuff(g, at, x, y, vx, vy, r, life, color, front) {
    g.puffs.push({ at, x, y, vx, vy, r, life, color, front: !!front });
  }

  function addWord(g, at, life, text, x, y, size, color, rot, rise) {
    g.words.push({ at, life, text, x, y, size, color, rot: rot || 0, rise: rise || 0.4 });
  }

  // A cloud bursting out behind the droid, which faces the player, so behind is low and to the side.
  function fartCloud(g, at, count, power) {
    const side = g.dir;
    for (let i = 0; i < count; i++) {
      addPuff(g, at + i * 0.025, side * 0.5, 0.72, side * rand(0.4, 1.3) * power, rand(-0.45, 0.2) * power,
        rand(0.16, 0.3) * power, rand(0.9, 1.5), FART);
    }
  }

  /* ---------- Sounds, all scheduled when a gag starts ---------- */

  function sounds(audio, bus) {
    const tone = (o) => audio.tone(Object.assign({}, o, { bus }));
    const noise = (o) => audio.noise(Object.assign({}, o, { bus }));
    const r = Math.random;
    const kit = {
      // A sputtering, rubbery buzz: short pitch-jittered pulses over muffled noise.
      fart(at, len, pitch = 95, vol = 0.16, drop = 0.35) {
        const n = Math.max(3, Math.round(len / 0.032));
        const step = len / n;
        for (let i = 0; i < n; i++) {
          const k = i / n;
          const f = pitch * (1 + (r() - 0.5) * 0.4) * (1 - k * drop);
          tone({ type: "sawtooth", f, to: f * (0.75 + r() * 0.2), at: at + i * step, dur: step * 1.3, vol: vol * (1 - k * 0.6), attack: 0.003 });
        }
        noise({ at, dur: len, vol: vol * 0.7, filter: "lowpass", f: 420, to: 160, q: 2 });
      },
      // A balloon letting go.
      raspberry(at, len) { kit.fart(at, len, 300, 0.12, 0.65); },
      burp(at, len) {
        kit.fart(at, len, 72, 0.15, 0.25);
        noise({ at, dur: len, vol: 0.1, f: 620, q: 3 });
      },
      boing(at, k = 1) {
        tone({ type: "sine", f: 150, to: 420 + 260 * k, at, dur: 0.16, vol: 0.14 });
        for (let i = 0; i < 5; i++) tone({ type: "sine", f: (i % 2 ? 380 : 470) * k, at: at + 0.16 + i * 0.045, dur: 0.06, vol: 0.08 * (1 - i * 0.17) });
      },
      pop(at) {
        noise({ at, dur: 0.09, vol: 0.45, filter: "highpass", f: 1400 });
        tone({ type: "square", f: 900, to: 140, at, dur: 0.08, vol: 0.12 });
      },
      whoosh(at, dur, up) {
        noise({ at, dur, vol: 0.2, f: up ? 300 : 2600, to: up ? 2600 : 300, q: 1.2 });
      },
      hic(at) {
        tone({ type: "square", f: 420, to: 980, at, dur: 0.06, vol: 0.1 });
        noise({ at, dur: 0.04, vol: 0.12, f: 1800, q: 3 });
      },
      ah(at, f, dur) {
        tone({ type: "sawtooth", f, to: f * 1.3, at, dur, vol: 0.05, attack: 0.05 });
        tone({ type: "sine", f: f * 2, to: f * 2.6, at, dur, vol: 0.04, attack: 0.05 });
      },
      choo(at) {
        noise({ at, dur: 0.4, vol: 0.38, f: 3500, to: 900, q: 0.8 });
        tone({ type: "square", f: 520, to: 200, at, dur: 0.12, vol: 0.08 });
      },
      snore(at) {
        noise({ at, dur: 0.8, vol: 0.16, filter: "lowpass", f: 250, to: 700, q: 6 });
        tone({ type: "sawtooth", f: 62, to: 75, at, dur: 0.8, vol: 0.05, attack: 0.2 });
        tone({ type: "sine", f: 1400, to: 2000, at: at + 0.85, dur: 0.35, vol: 0.03 });
      },
      startle(at) { tone({ type: "square", f: 300, to: 1200, at, dur: 0.12, vol: 0.1 }); },
      thud(at, vol = 1) {
        tone({ type: "sine", f: 130, to: 40, at, dur: 0.22, vol: 0.3 * vol });
        noise({ at, dur: 0.12, vol: 0.2 * vol, filter: "lowpass", f: 400 });
      },
      slide(at, from, to, dur, type = "sine", vol = 0.08) {
        tone({ type, f: from, to, at, dur, vol, curve: "lin", attack: 0.02 });
      },
      sparkle(at) {
        for (let i = 0; i < 5; i++) tone({ type: "triangle", f: 1800 + r() * 1800, at: at + i * 0.05, dur: 0.08, vol: 0.05 });
      },
      melody(at, notes, step, type = "square", vol = 0.07) {
        notes.forEach((n, i) => {
          if (n !== null) tone({ type, f: midi(n), at: at + i * step, dur: step * 0.9, vol });
        });
      },
      squeak(at) { tone({ type: "sine", f: 1700, to: 2600, at, dur: 0.07, vol: 0.07 }); },
      tweet(at) {
        for (let i = 0; i < 4; i++) tone({ type: "sine", f: 2600 + r() * 600, to: 3400, at: at + i * 0.18, dur: 0.06, vol: 0.04 });
      },
      zap(at, dur) {
        for (let i = 0; i < dur / 0.05; i++) tone({ type: "square", f: 55 + r() * 40, at: at + i * 0.05, dur: 0.05, vol: 0.08 });
        noise({ at, dur, vol: 0.12, filter: "highpass", f: 3500 });
      },
      fizzle(at) { noise({ at, dur: 0.5, vol: 0.12, filter: "lowpass", f: 1200, to: 200 }); },
      grumble(at, dur) {
        for (let i = 0; i < dur / 0.06; i++) {
          const f = 85 + (i / (dur / 0.06)) * 90 + r() * 25;
          tone({ type: "sawtooth", f, to: f * 0.85, at: at + i * 0.06, dur: 0.07, vol: 0.05 });
        }
      },
      hiss(at, dur, vol = 0.06) { noise({ at, dur, vol, filter: "highpass", f: 3000 }); },
      kiss(at) {
        noise({ at, dur: 0.04, vol: 0.2, filter: "highpass", f: 2500 });
        tone({ type: "sine", f: 1100, to: 1700, at: at + 0.02, dur: 0.08, vol: 0.06 });
      },
      buzz(at, dur) {
        for (let i = 0; i < dur / 0.08; i++) tone({ type: "sawtooth", f: 210 + r() * 50, at: at + i * 0.08, dur: 0.09, vol: 0.015 });
      },
      wobble(at, dur) {
        for (let i = 0; i < dur / 0.07; i++) tone({ type: "sine", f: i % 2 ? 330 : 220, at: at + i * 0.07, dur: 0.08, vol: 0.1 * (1 - (i * 0.07) / dur) });
      },
      gulp(at) { tone({ type: "sine", f: 500, to: 200, at, dur: 0.1, vol: 0.08 }); },
    };
    return kit;
  }

  /* ---------- The gags ---------- */

  const rocketY = (t) => {
    if (t < 0.5) return 0;
    if (t < 1.6) return -6 * Math.pow(span(t, 0.5, 1.6), 1.6);
    if (t < 2.5) return -6 * (1 - Math.pow(span(t, 1.6, 2.5), 2));
    return 0;
  };
  const TRUMPET = [0.2, 0.55, 0.9, 1.4];
  const BOUNCES = [[0, 0.55, 1.3], [0.55, 1.0, 0.8], [1.0, 1.35, 0.4], [1.35, 1.6, 0.15]];
  const HICS = [0.2, 0.85, 1.45, 2.05];
  const STOMPS = [0.4, 0.8, 1.2, 1.6, 2.0];
  const TINY_HOPS = [0.5, 0.8, 1.1, 1.4, 1.7];

  const GAGS = {
    // A little hop and a little toot.
    toot: {
      dur: 2.1, say: "Excuse me!", sayAt: 0.7,
      setup(g) {
        fartCloud(g, 0.38, 6, 1);
        addWord(g, 0.4, 1.0, "PFFT!", g.dir * 1.0, 0.2, 0.42, FART_WORD, g.dir * 0.2, 0.6);
      },
      move(t, m, g) {
        const crouch = span(t, 0, 0.3) * (1 - span(t, 0.35, 0.45));
        m.sy = 1 - crouch * 0.14 + arc(t, 0.38, 0.75) * 0.12;
        m.sx = 1 + crouch * 0.1;
        m.dy = -arc(t, 0.38, 0.75) * 0.35;
        m.lx = t < 0.35 ? wave(t, 2) * 0.5 : t < 1.3 ? g.dir : 0; // Glances back at it.
        m.rot = wave(t, 3) * 0.07 * decay(t, 0.8, 2);
      },
      sound(a) { a.fart(0.38, 0.45, 95); },
    },

    // Fart-powered launch into the sky, then back down with a spin.
    rocket: {
      dur: 3.3, say: "Wheeeee!", sayAt: 0.6,
      setup(g) {
        for (let at = 0.5; at < 1.5; at += 0.045) {
          addPuff(g, at, rand(-0.25, 0.25), rocketY(at) + 0.9, rand(-0.4, 0.4), rand(0.4, 1), rand(0.2, 0.34), rand(0.8, 1.3), FART);
        }
        fartCloud(g, 0.5, 8, 1.3);
        addWord(g, 0.5, 1.0, "PFFFRRRT!", 0, 1.0, 0.4, FART_WORD, 0, 0.3);
      },
      move(t, m) {
        m.dy = rocketY(t);
        const rumble = t < 0.5 ? span(t, 0.1, 0.5) : 0;
        const flying = t > 0.5 && t < 2.5;
        m.dx = rand(-0.04, 0.04) * rumble;
        // Shrinks into the distance near the top, so it never hits the edge of its canvas.
        const far = clamp((-m.dy - 2.5) / 3.5, 0, 1);
        const land = arc(t, 2.5, 2.8);
        m.sx = (1 - far * 0.6) * (1 + land * 0.2);
        m.sy = (1 - far * 0.6) * (1 - rumble * 0.15 + (t > 0.5 && t < 1.6 ? 0.12 : 0) - land * 0.3);
        m.alpha = 1 - far * 0.8;
        m.rot = t > 1.6 && t < 2.5 ? ease(span(t, 1.6, 2.5)) * TAU : flying ? wave(t, 5) * 0.08 : 0;
        m.limb = flying ? 1 : 0;
      },
      sound(a) {
        a.fart(0.08, 0.38, 60, 0.07);
        a.fart(0.5, 1.0, 85, 0.2, 0.2);
        a.whoosh(1.6, 0.9, false);
        a.boing(2.5);
      },
    },

    // Silent but deadly: shifty eyes, stink lines, flies. It edges away.
    sbd: {
      dur: 3.6, say: "...wasn't me.", sayAt: 1.5,
      move(t, m) {
        m.lx = t < 0.4 ? 0 : wave(t - 0.4, 0.7);
        m.dx = ease(span(t, 1.2, 2.2)) * 0.3;
        m.moving = t > 1.2 && t < 2.2;
        m.walk = (t * 1.5) % 1;
        m.sy = 1 - arc(t, 0.15, 0.4) * 0.06;
      },
      back(c, t, g, s) {
        const k = span(t, 0.5, 1.0) * (1 - span(t, 2.9, 3.5));
        if (k <= 0) return;
        c.strokeStyle = "#a9d45a";
        c.lineWidth = Math.max(1.5, s * 0.08);
        c.lineCap = "round";
        c.globalAlpha = k * 0.85;
        for (let i = 0; i < 3; i++) {
          const x0 = (-0.45 + i * 0.45) * s;
          c.beginPath();
          for (let j = 0; j <= 14; j++) {
            const y = s * (0.9 - j * 0.15);
            c.lineTo(x0 + Math.sin(j * 0.7 - t * 6 + i * 2) * s * 0.12, y - k * s * 0.2);
          }
          c.stroke();
        }
        c.globalAlpha = 1;
      },
      front(c, t, g, s) {
        if (t < 1.0 || t > 3.4) return;
        for (let i = 0; i < 2; i++) {
          const a = t * (5 + i * 2) + i * 2;
          const x = (Math.cos(a) * 0.9 + 0.15) * s;
          const y = (Math.sin(a * 1.7) * 0.45 - 0.4) * s;
          c.fillStyle = "rgba(220,240,255,.8)";
          c.beginPath();
          c.ellipse(x - s * 0.05, y - s * 0.07, s * 0.06, s * 0.035, -0.5 + Math.sin(t * 60) * 0.5, 0, TAU);
          c.fill();
          c.fillStyle = "#111";
          c.beginPath();
          c.arc(x, y, Math.max(1.5, s * 0.05), 0, TAU);
          c.fill();
        }
      },
      sound(a) {
        a.fart(0.2, 0.22, 150, 0.035);
        a.melody(0.6, [79, 76, 79, null, 74, 76], 0.17, "sine", 0.06);
        a.buzz(1.0, 2.3);
      },
    },

    // Four farts in a row, each bigger, the last one a flip. Ta-da.
    trumpet: {
      dur: 3.0, say: "Ta-daaa!", sayAt: 2.0,
      setup(g) {
        TRUMPET.forEach((at, i) => {
          fartCloud(g, at, 3 + i * 2, 0.6 + i * 0.3);
          addWord(g, at, 0.8, ["pft", "pfft", "PFFT", "PFFFFT!"][i], g.dir * (0.9 + i * 0.1), 0.3 - i * 0.35, 0.28 + i * 0.07, FART_WORD, g.dir * (0.2 - i * 0.1), 0.5);
        });
      },
      move(t, m) {
        let dy = 0;
        TRUMPET.forEach((at, i) => { dy -= arc(t, at, at + 0.25 + i * 0.08) * (0.15 + i * 0.15); });
        m.dy = dy;
        m.rot = ease(span(t, 1.4, 1.85)) * TAU;
        m.limb = t > 1.9 ? 1 : 0;
        m.lx = t > 1.9 ? wave(t, 2) : 0;
      },
      sound(a) {
        TRUMPET.forEach((at, i) => a.fart(at, 0.14 + i * 0.08 + (i === 3 ? 0.35 : 0), 110 + i * 35, 0.12 + i * 0.03));
        a.melody(2.0, [72, 76, 79, 84], 0.1, "square", 0.06);
      },
    },

    // Spins faster and faster, then staggers about with stars round its head.
    spin: {
      dur: 2.6, say: "Whoa...", sayAt: 1.6,
      move(t, m) {
        if (t < 1.4) {
          const turn = Math.cos(ease(span(t, 0, 1.4)) * 8 * TAU);
          m.sx = Math.sign(turn || 1) * Math.max(0.15, Math.abs(turn));
          m.dy = -arc(t, 0, 1.4) * 0.25;
          return;
        }
        const d = decay(t, 1.4, 0.9);
        m.rot = wave(t, 1.1) * 0.22 * d;
        m.dx = wave(t, 0.55) * 0.12 * d;
        m.lx = wave(t, 2.5);
      },
      front(c, t, g, s) {
        if (t < 1.3) return;
        c.globalAlpha = 1 - span(t, 2.3, 2.6);
        for (let i = 0; i < 3; i++) {
          const a = t * 5 + (i / 3) * TAU;
          star(c, Math.cos(a) * s * 0.55, -s * 1.2 + Math.sin(a) * s * 0.15, s * 0.13, t * 3, "#ffe14d");
        }
        c.globalAlpha = 1;
      },
      sound(a) {
        a.whoosh(0, 1.4, true);
        a.tweet(1.45);
      },
    },

    backflip: {
      dur: 1.9, say: "Nailed it!", sayAt: 1.25,
      move(t, m) {
        const crouch = arc(t, 0, 0.25);
        const land = arc(t, 1.0, 1.25);
        m.sy = 1 - crouch * 0.18 + arc(t, 0.25, 0.5) * 0.15 - land * 0.2;
        m.sx = 1 + crouch * 0.1 + land * 0.12;
        m.dy = -arc(t, 0.25, 1.0) * 1.8;
        m.rot = -ease(span(t, 0.3, 0.95)) * TAU;
        m.limb = t > 1.25 ? 1 : 0;
      },
      sound(a) {
        a.boing(0.22);
        a.whoosh(0.4, 0.5, true);
        a.thud(1.0, 0.5);
        a.melody(1.25, [79, 84], 0.09, "square", 0.05);
      },
    },

    // Bounces like a rubber ball.
    boing: {
      dur: 2.0, say: null,
      setup(g) { addWord(g, 0.1, 0.7, "BOING!", 0, -1.6, 0.36, "#7df9ff", 0.1, 0.3); },
      move(t, m) {
        let dy = 0;
        let squash = 0;
        for (const [a, b, h] of BOUNCES) {
          dy -= arc(t, a, b) * h;
          squash += arc(t, b - 0.06, b + 0.1);
        }
        const air = dy < -0.2 ? 1 : 0;
        m.dy = dy;
        m.sy = 1 - squash * 0.25 + air * 0.1;
        m.sx = 1 + squash * 0.2 - air * 0.06;
        m.limb = dy < -0.1 ? 1 : 0;
      },
      sound(a) { BOUNCES.forEach(([at, , h]) => a.boing(at, 0.5 + h * 0.4)); },
    },

    // AH... AH... CHOO! Knocked back by its own sneeze.
    sneeze: {
      dur: 2.8, say: "Bless me!", sayAt: 1.7,
      setup(g) {
        addWord(g, 0.05, 0.6, "AH...", -0.2, -1.5, 0.3, "#ffffff", -0.1, 0.2);
        addWord(g, 0.6, 0.6, "AH...", 0.2, -1.6, 0.36, "#ffffff", 0.1, 0.2);
        addWord(g, 1.25, 0.9, "CHOO!", 0, -1.4, 0.5, "#ffe14d", 0, 0.3);
        for (let i = 0; i < 12; i++) {
          addPuff(g, 1.25 + i * 0.01, 0, -0.2, rand(-1.6, 1.6), rand(-0.6, 0.6), rand(0.05, 0.09), rand(0.4, 0.7), "#bfe8ff", true);
        }
      },
      move(t, m) {
        const wind = span(t, 0, 1.2);
        if (t < 1.25) {
          m.rot = -wind * 0.25;
          m.sy = 1 + wind * 0.12;
          m.limb = wind * 0.5;
          return;
        }
        const d = decay(t, 1.25, 2.5);
        m.rot = 0.35 * d;
        m.sy = 1 - arc(t, 1.25, 1.5) * 0.2;
        m.dy = -arc(t, 1.25, 1.6) * 0.3;
        m.limb = -0.6 * d;
      },
      sound(a) {
        a.ah(0.05, 300, 0.45);
        a.ah(0.6, 360, 0.55);
        a.choo(1.25);
      },
    },

    hiccup: {
      dur: 2.7, say: null,
      setup(g) {
        HICS.forEach((at) => addWord(g, at, 0.6, "hic!", rand(-0.7, 0.7), -1.3, 0.3, "#ffffff", rand(-0.3, 0.3), 0.4));
      },
      move(t, m) {
        let h = 0;
        for (const at of HICS) h += arc(t, at, at + 0.18);
        m.dy = -h * 0.3;
        m.sy = 1 + h * 0.12;
        m.sx = 1 - h * 0.06;
        m.lx = h > 0.2 ? 0 : wave(t, 0.5) * 0.4;
      },
      sound(a) { HICS.forEach((at) => a.hic(at)); },
    },

    // Nods off, snores, then wakes with a start.
    snooze: {
      dur: 3.8, say: null,
      setup(g) { addWord(g, 3.0, 0.7, "!", 0.3, -1.5, 0.6, "#ff5a55", 0, 0.2); },
      move(t, m) {
        const sleep = span(t, 0, 0.5) * (1 - span(t, 3.0, 3.1));
        m.rot = sleep * (0.22 + wave(t, 0.4) * 0.05);
        m.sy = 1 - sleep * 0.05 + wave(t, 0.4) * 0.02 * sleep;
        m.dy = -arc(t, 3.0, 3.4) * 0.6;
        m.limb = t > 3.0 ? arc(t, 3.0, 3.4) : -0.4 * sleep;
      },
      front(c, t, g, s) {
        if (t > 3.0) return;
        floaters(c, t - 0.4, s, 6, 0.45, 1.4, (x, y, k, i) => {
          label(c, i % 2 ? "z" : "Z", Math.abs(x) + s * 0.2, y, s * (0.25 + k * 0.2), "#cfe2ff", c.globalAlpha, 0.2);
        });
      },
      sound(a) {
        a.snore(0.4);
        a.snore(1.7);
        a.startle(3.0);
      },
    },

    // Slides one way while walking the other.
    moonwalk: {
      dur: 3.2, say: "Smooth.", sayAt: 2.6,
      move(t, m) {
        m.moving = t < 2.6;
        m.walk = (t * 1.8) % 1;
        m.dx = -0.75 * Math.sin(span(t, 0, 2.6) * TAU);
        m.lx = Math.cos(span(t, 0, 2.6) * TAU) > 0 ? 1 : -1;
        m.rot = -m.lx * 0.06;
        m.limb = t > 2.6 ? 1 : wave(t, 1.8) * 0.3;
        if (t > 2.6) {
          m.lx = 0;
          m.tilt = arc(t, 2.6, 3.2) * 0.15;
        }
      },
      sound(a) {
        a.melody(0, [40, null, 40, 43, null, 45, 43, null, 40, null, 40, 43, null, 47, 45, null], 0.16, "triangle", 0.1);
        a.slide(2.6, 1500, 2300, 0.18, "sine", 0.06);
      },
    },

    // Blows up like a balloon, pops, and zips about letting the air out.
    inflate: {
      dur: 3.2, say: "Oops!", sayAt: 2.5,
      setup(g) { addWord(g, 1.25, 0.7, "POP!", 0, -0.6, 0.6, "#ffe14d", 0.15, 0.3); },
      move(t, m) {
        if (t < 1.25) {
          const k = ease(span(t, 0, 1.2));
          const wob = wave(t, 4) * 0.04 * k;
          m.sx = 1 + k * 0.75 + wob;
          m.sy = 1 + k * 0.75 - wob;
          m.dy = -k * 0.4;
          m.lx = wave(t, 1.5) * k;
          return;
        }
        if (t < 2.3) {
          const k = span(t, 1.25, 2.3);
          const a = k * TAU * 1.6;
          m.dx = Math.sin(a * 1.3) * 1.1 * (1 - k);
          m.dy = -Math.abs(Math.sin(a)) * 1.6 * (1 - k);
          m.rot = k * TAU * 3;
          m.limb = 1;
          return;
        }
        const land = arc(t, 2.3, 2.55);
        m.sy = 1 - land * 0.35;
        m.sx = 1 + land * 0.25;
        m.rot = wave(t, 6) * 0.12 * (1 - span(t, 2.3, 3.2));
      },
      sound(a) {
        a.hiss(0, 1.2, 0.04);
        a.slide(0, 180, 520, 1.2, "sine", 0.04);
        a.pop(1.25);
        a.raspberry(1.27, 1.0);
        a.thud(2.3, 0.6);
      },
    },

    // Melts into a puddle, then springs back.
    melt: {
      dur: 3.2, say: "So... melty...", sayAt: 0.6,
      move(t, m) {
        const k = ease(span(t, 0, 1.0)) * (1 - span(t, 2.1, 2.35));
        const spring = t > 2.35 ? Math.sin((t - 2.35) * 14) * Math.exp(-(t - 2.35) * 4) * 0.35 : 0;
        m.sy = 1 - k * 0.82 + spring;
        m.sx = 1 + k * 0.9 + wave(t, 1.5) * 0.06 * k - spring * 0.6;
        m.dy = -arc(t, 2.2, 2.6) * 0.5;
      },
      back(c, t, g, s) {
        const k = ease(span(t, 0.3, 1.0)) * (1 - span(t, 2.0, 2.3));
        if (k <= 0) return;
        c.globalAlpha = 0.4 * k;
        c.fillStyle = "#8fc8ff";
        c.beginPath();
        c.ellipse(0, s * 0.95, s * (0.6 + k * 1.0), s * 0.16 * k, 0, 0, TAU);
        c.fill();
        c.globalAlpha = 1;
      },
      sound(a) {
        a.slide(0, 900, 180, 1.0, "sine", 0.08);
        a.slide(2.15, 200, 1000, 0.25, "sine", 0.08);
        a.boing(2.35);
      },
    },

    // Short-circuits, then smokes a bit.
    zap: {
      dur: 2.4, say: "I'm fine. Totally fine.", sayAt: 1.4,
      setup(g) {
        addWord(g, 0.1, 0.9, "BZZT!", 0, -1.55, 0.42, "#7df9ff", -0.1, 0.2);
        for (let i = 0; i < 6; i++) addPuff(g, 1.1 + i * 0.15, rand(-0.2, 0.2), -0.95, rand(-0.15, 0.15), -0.7, 0.18, 1.0, "#9aa0a8", true);
      },
      move(t, m) {
        const on = t < 1.1;
        if (on) {
          m.dx = rand(-0.07, 0.07);
          m.dy = rand(-0.05, 0.05);
          m.limb = rand(-1, 1);
          m.lx = rand(-1, 1);
          m.alpha = Math.random() < 0.25 ? 0.45 : 1;
          return;
        }
        m.rot = 0.12 * (1 - span(t, 1.1, 2.4));
        m.limb = -0.4;
      },
      front(c, t, g, s) {
        if (t > 1.1) return;
        c.strokeStyle = "#c8f8ff";
        c.lineWidth = Math.max(1.2, s * 0.06);
        c.lineJoin = "round";
        for (let i = 0; i < 3; i++) {
          const a1 = rand(0, TAU);
          const a2 = a1 + rand(1, 2.5);
          bolt(c, Math.cos(a1) * s * 0.9, Math.sin(a1) * s * 0.9, Math.cos(a2) * s * 0.9, Math.sin(a2) * s * 0.9, s);
        }
      },
      sound(a) {
        a.zap(0, 1.1);
        a.fizzle(1.1);
      },
    },

    // Its own victory dance, on demand.
    boogie: {
      dur: 3.3, say: null, voice: true,
      move(t, m, g) {
        const d = g.dance;
        d.dx = 0; d.dy = 0; d.rot = 0; d.spin = 1; d.squash = 1; d.limb = 0; d.lx = 0; d.moving = false; d.walk = 0;
        D.AnimationManager.DANCES[g.id](t, d);
        const k = 1 - span(t, 2.9, 3.3);
        const spin = Math.sign(d.spin || 1) * Math.max(0.34, Math.abs(d.spin));
        m.dx = d.dx * k;
        m.dy = d.dy * k;
        m.rot = d.rot * k;
        m.sx = lerp(1, spin, k);
        m.sy = lerp(1, d.squash, k);
        m.limb = d.limb * k;
        m.lx = d.lx * k;
        m.moving = d.moving && k > 0.5;
        m.walk = d.walk;
      },
      front(c, t, g, s) {
        floaters(c, t, s, 7, 0.4, 1.3, (x, y, k, i) => note(c, x, y, s * 0.18, ["#ffe14d", "#ff7ab0", "#7df9ff"][i % 3]));
      },
      sound(a) {
        a.melody(0, [60, 64, 67, 72, 70, 67, 64, 67, 60, 64, 67, 72, 74, 72, 67, 64], 0.17, "square", 0.05);
        a.melody(0, [36, null, 36, null, 41, null, 43, null, 36, null, 36, null, 41, null, 43, null], 0.17, "triangle", 0.1);
      },
    },

    // Trips and falls flat, sees stars, gets back up.
    faceplant: {
      dur: 3.0, say: "Ow.", sayAt: 1.2,
      move(t, m, g) {
        const fall = ease(span(t, 0.6, 0.9)) * (1 - ease(span(t, 2.0, 2.5)));
        m.moving = t < 0.6;
        m.walk = (t * 2) % 1;
        m.dx = g.dir * 0.2 * span(t, 0, 0.6) * (1 - span(t, 2.5, 3.0));
        m.tilt = g.dir * fall * 1.3;
        m.sy = 1 - arc(t, 0.86, 1.0) * 0.15;
        m.limb = fall;
      },
      front(c, t, g, s) {
        if (t < 0.95 || t > 2.1) return;
        // The head lies about two half-heights from the feet, off to the side.
        const hx = g.dir * (0.2 + Math.sin(1.3) * 1.6) * s;
        const hy = s - Math.cos(1.3) * 1.6 * s;
        for (let i = 0; i < 3; i++) {
          const a = t * 5 + (i / 3) * TAU;
          star(c, hx + Math.cos(a) * s * 0.4, hy - s * 0.55 + Math.sin(a) * s * 0.12, s * 0.12, t * 3, "#ffe14d");
        }
      },
      sound(a) {
        a.slide(0.6, 400, 900, 0.15, "square", 0.05);
        a.thud(0.88, 1);
        a.tweet(1.0);
      },
    },

    // Hearts everywhere.
    love: {
      dur: 3.0, say: "Aww!", sayAt: 0.8, voice: true,
      move(t, m) {
        const beat = Math.pow(Math.max(0, Math.sin(t * TAU * 1.3)), 8);
        m.rot = wave(t, 0.6) * 0.1;
        m.sx = 1 + beat * 0.08;
        m.sy = 1 + beat * 0.08;
        m.lx = wave(t, 0.6) * 0.3;
        m.limb = 0.6;
      },
      back(c, t, g, s) {
        glow(c, s * 1.5, "rgba(255,110,170,.7)", 0.5 * span(t, 0, 0.3) * (1 - span(t, 2.6, 3.0)));
      },
      front(c, t, g, s) {
        floaters(c, t, s, 7, 0.32, 1.4, (x, y, k) => heart(c, x, y, s * 0.16 * (0.7 + k * 0.5), "#ff5a8a"));
      },
      sound(a) {
        a.melody(0.1, [76, 72, 79], 0.24, "sine", 0.07);
        a.kiss(1.0);
      },
    },

    // Shrinks to pocket size and hops about squeaking.
    tiny: {
      dur: 2.8, say: null, voice: true,
      setup(g) {
        addWord(g, 0.5, 0.6, "eep!", 0.4, -0.5, 0.22, "#ffffff", 0.2, 0.3);
        addWord(g, 1.2, 0.6, "eep!", -0.4, -0.5, 0.22, "#ffffff", -0.2, 0.3);
      },
      move(t, m) {
        const k = ease(span(t, 0, 0.35)) * (1 - span(t, 2.0, 2.3));
        const spring = t > 2.3 ? Math.sin((t - 2.3) * 16) * Math.exp(-(t - 2.3) * 5) * 0.2 : 0;
        let hops = 0;
        for (const at of TINY_HOPS) hops += arc(t, at, at + 0.2);
        m.sx = 1 - k * 0.68 + spring;
        m.sy = m.sx;
        m.dy = -hops * 0.25;
        m.lx = wave(t, 2.2);
      },
      sound(a) {
        a.slide(0, 600, 2400, 0.35, "sine", 0.07);
        TINY_HOPS.forEach((at) => a.squeak(at));
        a.slide(2.0, 2400, 500, 0.3, "sine", 0.07);
      },
    },

    // A tantrum: stomping, shaking and steam.
    rage: {
      dur: 2.8, say: "#@!%&!", sayAt: 0.5, voice: true,
      setup(g) {
        for (let i = 0; i < 9; i++) addPuff(g, 0.3 + i * 0.2, rand(-0.35, 0.35), -1.0, rand(-0.3, 0.3), rand(-1.4, -0.9), rand(0.12, 0.2), 0.8, "#f2f2f2", true);
      },
      move(t, m) {
        const on = span(t, 0, 0.3) * (1 - span(t, 2.2, 2.6));
        let stomp = 0;
        for (const at of STOMPS) stomp += arc(t, at, at + 0.2);
        m.dx = rand(-0.05, 0.05) * on;
        m.rot = rand(-0.04, 0.04) * on;
        m.dy = -stomp * 0.25;
        m.sy = 1 + on * 0.06;
        m.limb = wave(t, 5) * on;
      },
      back(c, t, g, s) {
        glow(c, s * 1.4, "rgba(255,60,40,.8)", 0.55 * span(t, 0, 0.3) * (1 - span(t, 2.2, 2.6)));
      },
      sound(a) {
        a.grumble(0, 2.2);
        STOMPS.forEach((at) => a.thud(at + 0.2, 0.35));
        a.hiss(0.3, 1.8, 0.05);
      },
    },

    // Ducks out of sight, peeks, then pops up: BOO!
    peekaboo: {
      dur: 2.8, say: null, voice: true,
      setup(g) { addWord(g, 1.5, 0.9, "BOO!", 0, -1.7, 0.55, "#ffe14d", 0, 0.2); },
      move(t, m) {
        m.clip = true;
        if (t < 1.4) {
          const peek = arc(t, 0.75, 1.3) * 1.0;
          m.dy = 2.3 * ease(span(t, 0.1, 0.5)) - peek;
          m.lx = t > 0.75 ? wave(t, 1.5) : 0;
          return;
        }
        if (t < 1.6) {
          m.dy = lerp(2.3, -0.7, ease(span(t, 1.4, 1.6)));
        } else {
          m.dy = -0.7 * (1 - ease(span(t, 1.6, 2.0))) + Math.sin((t - 1.6) * 12) * Math.exp(-(t - 1.6) * 5) * 0.1;
        }
        m.sy = 1 + arc(t, 1.4, 1.9) * 0.25;
        m.limb = t < 2.3 ? 1 : 0;
      },
      sound(a) {
        a.slide(0.1, 800, 200, 0.4, "sine", 0.07);
        a.slide(1.4, 300, 1400, 0.2, "square", 0.05);
        a.melody(1.5, [55, 54], 0.2, "sawtooth", 0.08);
      },
    },

    burp: {
      dur: 2.6, say: "Excuse me!", sayAt: 1.4,
      setup(g) { addWord(g, 0.7, 1.1, "BUUURP!", 0.2, -1.6, 0.42, "#ffb347", 0.08, 0.4); },
      move(t, m) {
        const lean = span(t, 0, 0.6) * (1 - span(t, 0.7, 0.85));
        m.rot = -lean * 0.25 + arc(t, 0.7, 1.4) * 0.15;
        m.sx = 1 + lean * 0.15;
        m.sy = 1 + lean * 0.05;
        m.limb = -lean * 0.5;
      },
      front(c, t, g, s) {
        if (t < 0.7 || t > 1.6) return;
        c.strokeStyle = "#ffb347";
        c.lineWidth = Math.max(1.5, s * 0.07);
        for (let i = 0; i < 3; i++) {
          const k = (t - 0.7 - i * 0.12) / 0.7;
          if (k < 0 || k > 1) continue;
          c.globalAlpha = 1 - k;
          c.beginPath();
          c.arc(0, -s * 0.5, s * (0.4 + k * 1.2), -Math.PI * 0.85, -Math.PI * 0.15);
          c.stroke();
        }
        c.globalAlpha = 1;
      },
      sound(a) {
        a.gulp(0.1);
        a.burp(0.7, 0.75);
      },
    },

    sing: {
      dur: 3.4, say: "♪ La la la ♪", sayAt: 0.3,
      move(t, m) {
        m.rot = wave(t, 0.7) * 0.12;
        m.dy = -Math.abs(wave(t, 1.4)) * 0.08;
        m.limb = wave(t, 1.4) * 0.8;
        m.lx = wave(t, 0.7) * 0.5;
        m.sy = 1 + Math.abs(wave(t, 1.4)) * 0.04;
      },
      front(c, t, g, s) {
        floaters(c, t, s, 8, 0.38, 1.3, (x, y, k, i) => note(c, x, y, s * 0.17, i % 2 ? "#ffe14d" : "#ffffff"));
      },
      sound(a) {
        a.melody(0.1, [72, 74, 76, 72, 77, 76, 74, 79, 79], 0.3, "triangle", 0.09);
        a.slide(2.85, 1200, 2600, 0.15, "square", 0.04); // The big finish cracks.
      },
    },

    // Wobbles like jelly.
    jelly: {
      dur: 2.2, say: "Wobble wobble!", sayAt: 0.4,
      move(t, m) {
        const d = Math.exp(-t * 1.6);
        const w = Math.sin(t * 20) * d;
        m.sx = 1 + w * 0.3;
        m.sy = 1 - w * 0.25;
        m.rot = Math.sin(t * 13) * d * 0.12;
        m.dy = -arc(t, 0, 0.25) * 0.4;
      },
      sound(a) { a.wobble(0.15, 1.4); },
    },

    // Beams out, then drops back in from above.
    teleport: {
      dur: 2.4, say: "Did you miss me?", sayAt: 1.9,
      move(t, m) {
        if (t < 0.5) {
          const k = span(t, 0, 0.5);
          m.sx = 1 - k * 0.9;
          m.sy = 1 + k * 0.4;
          m.alpha = 1 - k;
        } else if (t < 1.1) {
          m.alpha = 0;
        } else {
          const k = span(t, 1.1, 1.3);
          const land = arc(t, 1.75, 1.95);
          m.alpha = k;
          m.sx = 0.1 + k * 0.9 + land * 0.2;
          m.sy = 1.4 - k * 0.4 - land * 0.25;
          m.dy = -2.6 * (1 - Math.pow(span(t, 1.3, 1.75), 2));
        }
      },
      front(c, t, g, s) {
        const twinkle = (y0, a, b) => {
          const k = span(t, a, b);
          if (k <= 0 || k >= 1) return;
          c.globalAlpha = Math.sin(k * Math.PI);
          for (let i = 0; i < 8; i++) {
            const ang = i * 2.4 + t * 2;
            const d = s * (0.3 + (i % 3) * 0.3);
            star(c, Math.cos(ang) * d, y0 + Math.sin(ang) * d * 1.2, s * 0.1 * (0.6 + Math.abs(Math.sin(t * 9 + i))), 0, "#ffffff");
          }
          c.globalAlpha = 1;
        };
        twinkle(0, 0, 0.7);
        twinkle(-2.6 * s, 0.9, 1.4);
      },
      sound(a) {
        a.slide(0, 400, 2400, 0.5, "sine", 0.07);
        a.sparkle(0.1);
        a.slide(1.0, 2400, 600, 0.3, "sine", 0.06);
        a.sparkle(1.0);
        a.thud(1.75, 0.4);
      },
    },
  };

  // Ten per droid. Two of each droid's ten are fart jokes (toot, rocket, sbd or trumpet).
  const LISTS = {
    r2d2: ["toot", "rocket", "spin", "boing", "hiccup", "boogie", "faceplant", "rage", "sing", "teleport"],
    c3po: ["sbd", "trumpet", "sneeze", "faceplant", "snooze", "moonwalk", "inflate", "love", "tiny", "jelly"],
    bb8: ["rocket", "toot", "spin", "backflip", "boing", "melt", "peekaboo", "boogie", "love", "hiccup"],
    k2so: ["sbd", "toot", "moonwalk", "backflip", "snooze", "burp", "zap", "rage", "jelly", "sing"],
    chopper: ["trumpet", "rocket", "zap", "rage", "burp", "spin", "faceplant", "sneeze", "peekaboo", "inflate"],
    bd1: ["toot", "sbd", "boing", "hiccup", "tiny", "love", "peekaboo", "sneeze", "snooze", "teleport"],
    ig11: ["sbd", "rocket", "sing", "moonwalk", "backflip", "zap", "melt", "teleport", "burp", "jelly"],
    b1: ["trumpet", "toot", "faceplant", "sneeze", "moonwalk", "boogie", "inflate", "tiny", "rage", "hiccup"],
    probe: ["rocket", "sbd", "spin", "peekaboo", "teleport", "zap", "sneeze", "inflate", "snooze", "love"],
    droideka: ["toot", "trumpet", "melt", "boing", "spin", "burp", "rage", "tiny", "jelly", "faceplant"],
    kx: ["sbd", "rocket", "moonwalk", "backflip", "boogie", "faceplant", "burp", "snooze", "sing", "zap"],
    ig: ["trumpet", "toot", "zap", "hiccup", "teleport", "love", "spin", "peekaboo", "melt", "sneeze"],
  };

  // Each droid's own lines, in place of a gag's default.
  const SAY = {
    r2d2: {
      toot: "*innocent beeping*", rocket: "*joyful screaming*", rage: "*very rude beeps*",
      sing: "♪ Beep boop bee-doo ♪", faceplant: "*sad whistle*", teleport: "*smug beep*",
    },
    c3po: {
      sbd: "Oh dear. Was that me?", trumpet: "How embarrassing!", sneeze: "Oh my! Bless me!", faceplant: "We're doomed!",
      inflate: "I'm terribly sorry!", love: "Oh, how lovely!", tiny: "Oh my!", jelly: "I feel quite unwell.", moonwalk: "Is this dancing?",
    },
    bb8: { rocket: "*happy whirr*", toot: "*embarrassed beep*", love: "*heart beeps*", melt: "*sad warble*", backflip: "*proud chirp*" },
    k2so: {
      sbd: "I have a bad feeling about this smell.", toot: "That was statistically inevitable.", burp: "Excuse me. Not sorry.",
      rage: "I find that deeply annoying.", sing: "I am not programmed to sing.", backflip: "Ten out of ten.", moonwalk: "Smooth. Obviously.",
    },
    chopper: { trumpet: "*evil cackle*", rocket: "*maniacal laughter*", zap: "*laughs in sparks*", rage: "*angry grumbling*", burp: "*proud beep*" },
    bd1: { toot: "*proud boop*", sbd: "*suspicious boop*", love: "*happy chirps*", sneeze: "*tiny sniffle*", teleport: "*boop!*" },
    ig11: {
      sbd: "Venting exhaust. Apologies.", rocket: "Thrusters engaged.", sing: "♪ I am a nurse droid ♪", burp: "Pardon. Coolant.",
      zap: "Systems... nominal.", melt: "This is not optimal.",
    },
    b1: { trumpet: "Roger, roger!", toot: "Uh... roger, roger.", faceplant: "Ow. Roger.", sneeze: "Uh oh.", rage: "Blast it!", moonwalk: "Roger, roger!" },
    probe: { rocket: "*scanning the sky*", sbd: "*scanning for source*", love: "*target acquired: love*", sneeze: "*dust detected*" },
    droideka: { toot: "Shields up! Too late.", trumpet: "Rolling thunder!", melt: "Shields... melting...", rage: "*angry clattering*" },
    kx: { sbd: "Exhaust vented. Do not inhale.", rocket: "Congratulations. I'm airborne.", faceplant: "That was intentional.", burp: "Pardon me.", backflip: "Calculated." },
    ig: { trumpet: "...", toot: "Target eliminated: dignity.", love: "*confused targeting*", zap: "Malfunction. Deny everything." },
  };

  /* ---------- Running a gag ---------- */

  const move = {};
  function resetMove() {
    move.dx = 0;
    move.dy = 0;
    move.rot = 0; // Around the droid's middle.
    move.tilt = 0; // Around its feet, for falling over.
    move.sx = 1;
    move.sy = 1; // Squash and stretch, anchored at the feet.
    move.alpha = 1;
    move.lx = 0;
    move.limb = 0;
    move.moving = false;
    move.walk = 0;
    move.clip = false; // Hides anything below the floor, for ducking out of sight.
  }

  function release(g) {
    if (!g.bus) return;
    const { bus, audio } = g;
    g.bus = null;
    bus.gain.setTargetAtTime(0, audio.ctx.currentTime, 0.03);
    setTimeout(() => bus.disconnect(), 400);
  }

  function setSay(entry, on) {
    if (!entry.say || entry.sayOn === on) return;
    entry.sayOn = on;
    entry.say.classList.toggle("on", on);
  }

  // Ends a gag early, cutting its sounds.
  function stop(entry) {
    if (!entry.gag) return;
    release(entry.gag);
    entry.gag = null;
    setSay(entry, false);
  }

  // `entry` is a menu-cast preview from UIManager: { art, cx, cy, unit, say }.
  function start(entry, now, audio) {
    stop(entry);
    const list = LISTS[entry.art] || Object.keys(GAGS);
    let key = entry.lastGag;
    while (key === entry.lastGag) key = list[Math.floor(Math.random() * list.length)];
    entry.lastGag = key;
    const def = GAGS[key];
    const lines = SAY[entry.art] || {};
    const g = {
      key, def, id: entry.art, t0: now, puffs: [], words: [], audio, bus: null,
      dir: Math.random() < 0.5 ? -1 : 1,
      dance: {},
      say: key in lines ? lines[key] : def.say,
      sayAt: def.sayAt !== undefined ? def.sayAt : 0.5,
    };
    if (def.setup) def.setup(g);
    entry.gag = g;
    if (entry.say) entry.say.textContent = g.say || "";
    if (audio.ctx) {
      g.bus = audio.ctx.createGain();
      g.bus.connect(audio.sfxBus);
      def.sound(sounds(audio, g.bus), g);
      if (def.voice) audio.voice(entry.art);
    }
  }

  function drawPuffs(c, g, t, s, front) {
    for (const p of g.puffs) {
      if (p.front !== front) continue;
      const k = (t - p.at) / p.life;
      if (k < 0 || k >= 1) continue;
      const e = 1 - (1 - k) * (1 - k);
      cloud(c, (p.x + p.vx * e) * s, (p.y + p.vy * e) * s, p.r * s * (0.55 + k * 0.9), (1 - k) * 0.8, p.color);
    }
    c.globalAlpha = 1;
  }

  function drawWords(c, g, t, s) {
    for (const w of g.words) {
      const k = (t - w.at) / w.life;
      if (k < 0 || k >= 1) continue;
      const pop = k < 0.15 ? 0.4 + ease(k / 0.15) * 0.8 : 1.2 - Math.min(0.2, (k - 0.15) * 2);
      label(c, w.text, w.x * s, (w.y - w.rise * k) * s, w.size * s * pop, w.color, k > 0.7 ? (1 - k) / 0.3 : 1, w.rot);
    }
  }

  // Draws the running gag. Returns false once it has finished, so the caller draws the idle.
  function draw(c, entry, now, anim) {
    const g = entry.gag;
    const t = now - g.t0;
    if (t >= g.def.dur) {
      release(g);
      entry.gag = null;
      setSay(entry, false);
      return false;
    }
    const s = entry.unit * 0.44;
    resetMove();
    g.def.move(t, move, g);
    setSay(entry, !!g.say && t >= g.sayAt);

    c.save();
    c.translate(entry.cx, entry.cy);
    if (g.def.back) g.def.back(c, t, g, s);
    drawPuffs(c, g, t, s, false);

    c.save();
    if (move.clip) {
      c.beginPath();
      c.rect(-s * 20, -s * 20, s * 40, s * 21);
      c.clip();
    }
    c.globalAlpha = clamp(move.alpha, 0, 1);
    c.translate(move.dx * s, move.dy * s + s);
    c.rotate(move.tilt);
    c.scale(Math.sign(move.sx || 1) * Math.max(0.05, Math.abs(move.sx)), Math.max(0.05, move.sy));
    c.translate(0, -s);
    c.rotate(move.rot);
    c.scale(s, s);
    const p = anim.pose;
    p.t = move.walk;
    p.moving = move.moving;
    p.lx = move.lx;
    p.ly = 0;
    p.limb = move.limb;
    D.Art.draw(c, entry.art, p);
    c.restore();

    drawPuffs(c, g, t, s, true);
    if (g.def.front) g.def.front(c, t, g, s);
    drawWords(c, g, t, s);
    c.restore();
    c.globalAlpha = 1;
    return true;
  }

  D.MenuGags = { start, stop, draw, GAGS, LISTS };
})(window.DROID);
