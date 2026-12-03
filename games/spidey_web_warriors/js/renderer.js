/*
 * Renderer: shared canvas drawing helpers, and the skeletal character rig that draws
 * every hero, buddy, enemy and boss from a "look" (colors, costume details, extras) and a
 * "pose" (joint angles). Poses come from SW.Poses and blend smoothly between animations.
 */
(function (SW) {
  "use strict";
  const U = SW.U;
  const INK = "#120d1c";

  // ---------------------------------------------------------------- helpers
  const Draw = {
    INK,
    roundRect(ctx, x, y, w, h, r) {
      r = Math.min(r, w / 2, h / 2);
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.arcTo(x + w, y, x + w, y + h, r);
      ctx.arcTo(x + w, y + h, x, y + h, r);
      ctx.arcTo(x, y + h, x, y, r);
      ctx.arcTo(x, y, x + w, y, r);
      ctx.closePath();
    },

    // Bold comic text with an ink outline.
    text(ctx, str, x, y, o = {}) {
      ctx.font = `${o.weight || 800} ${o.size || 16}px ${o.font || "Bangers, Oxanium, Impact, sans-serif"}`;
      ctx.textAlign = o.align || "left";
      ctx.textBaseline = o.base || "alphabetic";
      if (o.stroke !== false) {
        ctx.lineJoin = "round";
        ctx.lineWidth = o.strokeW || Math.max(3, (o.size || 16) / 5);
        ctx.strokeStyle = o.strokeColor || INK;
        ctx.strokeText(str, x, y);
      }
      ctx.fillStyle = o.color || "#fff";
      ctx.fillText(str, x, y);
    },

    // Spiky comic "burst" shape.
    burst(ctx, x, y, r, points, fill, stroke = INK, inner = 0.62, rot = 0) {
      ctx.beginPath();
      for (let i = 0; i < points * 2; i++) {
        const a = rot + (i / (points * 2)) * Math.PI * 2;
        const rr = i % 2 ? r * inner : r;
        ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
      }
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();
      if (stroke) {
        ctx.lineWidth = 3;
        ctx.strokeStyle = stroke;
        ctx.stroke();
      }
    },

    bubble(ctx, x, y, text, o = {}) {
      ctx.save();
      ctx.font = `700 ${o.size || 13}px Oxanium, "Trebuchet MS", sans-serif`;
      const lines = U.wrap(ctx, text, o.max || 200);
      const lh = (o.size || 13) + 3;
      let w = 0;
      lines.forEach((l) => (w = Math.max(w, ctx.measureText(l).width)));
      w += 16;
      const h = lines.length * lh + 10;
      const bx = U.clamp(x - w / 2, (o.minX || 4), (o.maxX || 99999) - w);
      const by = y - h - 12;
      ctx.globalAlpha = o.alpha === undefined ? 1 : o.alpha;
      ctx.fillStyle = o.fill || "#fff";
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.5;
      Draw.roundRect(ctx, bx, by, w, h, 8);
      ctx.fill();
      ctx.stroke();
      // tail
      ctx.beginPath();
      const tx = U.clamp(x, bx + 10, bx + w - 10);
      ctx.moveTo(tx - 6, by + h - 1);
      ctx.lineTo(tx + (o.tail || 2), by + h + 10);
      ctx.lineTo(tx + 6, by + h - 1);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = o.fill || "#fff";
      ctx.fillRect(tx - 5, by + h - 3, 10, 3);
      ctx.fillStyle = o.color || INK;
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      lines.forEach((l, i) => ctx.fillText(l, bx + 8, by + 6 + i * lh));
      ctx.restore();
    },

    // A spider emblem / collectible icon.
    spider(ctx, x, y, s, color, legs = true) {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(s, s);
      ctx.fillStyle = color;
      ctx.strokeStyle = color;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.ellipse(0, -2.5, 2.2, 3, 0, 0, Math.PI * 2);
      ctx.ellipse(0, 3.5, 2.8, 4, 0, 0, Math.PI * 2);
      ctx.fill();
      if (legs) {
        ctx.lineWidth = 1.2;
        for (const side of [-1, 1]) {
          ctx.beginPath();
          ctx.moveTo(side * 1.5, -2);
          ctx.lineTo(side * 5, -6);
          ctx.lineTo(side * 6.5, -2);
          ctx.moveTo(side * 1.5, -0.5);
          ctx.lineTo(side * 6, -2);
          ctx.lineTo(side * 8, 1);
          ctx.moveTo(side * 1.5, 1);
          ctx.lineTo(side * 6, 3);
          ctx.lineTo(side * 7.5, 7);
          ctx.moveTo(side * 1.5, 2.5);
          ctx.lineTo(side * 4.5, 6);
          ctx.lineTo(side * 5, 10);
          ctx.stroke();
        }
      }
      ctx.restore();
    },

    // A katana. (x, y) is the grip, ang the blade direction (canvas radians), len the blade
    // length. o.sheathed draws it in its scabbard; o.wrap and o.saya set the colors.
    katana(ctx, x, y, ang, len, o = {}) {
      const s = o.scale || 1;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(ang);
      ctx.scale(s, s);
      ctx.lineJoin = "round";
      ctx.lineCap = "round";
      const ink = INK;
      // handle (tsuka) with a diamond wrap pattern
      const h0 = -13;
      const h1 = 2.5;
      ctx.fillStyle = o.wrap || "#1c1c22";
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.2;
      Draw.roundRect(ctx, h0, -2.1, h1 - h0, 4.2, 1.6);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = o.wrapLine || "#9c1a2c";
      ctx.lineWidth = 0.55;
      ctx.beginPath();
      for (let k = h0 + 1.5; k < h1 - 1; k += 3) {
        ctx.moveTo(k, -1.8);
        ctx.lineTo(k + 1.5, 1.8);
        ctx.moveTo(k + 1.5, -1.8);
        ctx.lineTo(k, 1.8);
      }
      ctx.stroke();
      // pommel (kashira)
      ctx.fillStyle = "#b8a058";
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1;
      Draw.roundRect(ctx, h0 - 1.6, -2.3, 2.2, 4.6, 0.8);
      ctx.fill();
      ctx.stroke();
      if (o.sheathed) {
        // scabbard (saya)
        ctx.fillStyle = o.saya || "#2a2a30";
        ctx.beginPath();
        ctx.moveTo(h1 + 1.4, -2.4);
        ctx.quadraticCurveTo(len * 0.55, -3.6, len + h1, -2.6);
        ctx.quadraticCurveTo(len + h1 + 2.2, -0.4, len + h1, 2);
        ctx.quadraticCurveTo(len * 0.55, 0.9, h1 + 1.4, 2.4);
        ctx.closePath();
        ctx.fill();
        ctx.lineWidth = 1.1;
        ctx.stroke();
        ctx.strokeStyle = "rgba(255,255,255,0.18)";
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.moveTo(h1 + 3, -1.4);
        ctx.quadraticCurveTo(len * 0.55, -2.5, len + h1 - 1, -1.6);
        ctx.stroke();
      } else {
        // blade: spine curves gently, edge sweeps up to an angled tip (kissaki)
        const b0 = h1 + 1.6;
        const tip = b0 + len;
        const g = ctx.createLinearGradient(0, -3, 0, 2);
        g.addColorStop(0, "#9aa6b6");
        g.addColorStop(0.45, "#eef3f9");
        g.addColorStop(1, "#c4ced9");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(b0, -1.5);
        ctx.quadraticCurveTo(b0 + len * 0.55, -2.4, tip - 4.5, -3.1);
        ctx.lineTo(tip, -3.4);
        ctx.quadraticCurveTo(tip - 2.5, -0.2, tip - 6, 0.6);
        ctx.quadraticCurveTo(b0 + len * 0.5, 0.9, b0, 1.6);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = ink;
        ctx.lineWidth = 1;
        ctx.stroke();
        // temper line (hamon) and shine
        ctx.strokeStyle = "rgba(255,255,255,0.9)";
        ctx.lineWidth = 0.6;
        ctx.beginPath();
        ctx.moveTo(b0 + 1, 0.6);
        for (let k = 1; k <= 8; k++) {
          const px = b0 + (len - 6) * (k / 8);
          ctx.lineTo(px, 0.1 - (k / 8) * 0.9 + (k % 2 ? -0.35 : 0.35));
        }
        ctx.stroke();
        ctx.strokeStyle = "rgba(90,100,115,0.7)";
        ctx.lineWidth = 0.5;
        ctx.beginPath();
        ctx.moveTo(tip - 5.2, -3.0);
        ctx.lineTo(tip - 6, 0.5);
        ctx.stroke();
        // collar (habaki)
        ctx.fillStyle = "#d9b44a";
        ctx.strokeStyle = ink;
        ctx.lineWidth = 0.8;
        ctx.fillRect(b0 - 0.4, -1.7, 2.2, 3.4);
        ctx.strokeRect(b0 - 0.4, -1.7, 2.2, 3.4);
      }
      // guard (tsuba)
      ctx.fillStyle = "#3a3a42";
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(h1 + 0.6, 0, 1.4, 4.4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#d9b44a";
      ctx.beginPath();
      ctx.ellipse(h1 + 0.6, 0, 0.6, 2.6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    },

    // Radial web pattern (used for menus, webbed enemies and effects).
    web(ctx, x, y, r, color, spokes = 8, rings = 3, lw = 1) {
      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = lw;
      ctx.beginPath();
      for (let i = 0; i < spokes; i++) {
        const a = (i / spokes) * Math.PI * 2;
        ctx.moveTo(x, y);
        ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
      }
      for (let k = 1; k <= rings; k++) {
        const rr = (r * k) / rings;
        for (let i = 0; i <= spokes; i++) {
          const a = (i / spokes) * Math.PI * 2;
          const px = x + Math.cos(a) * rr;
          const py = y + Math.sin(a) * rr;
          if (i === 0) ctx.moveTo(px, py);
          else {
            const am = ((i - 0.5) / spokes) * Math.PI * 2;
            ctx.quadraticCurveTo(x + Math.cos(am) * rr * 0.82, y + Math.sin(am) * rr * 0.82, px, py);
          }
        }
      }
      ctx.stroke();
      ctx.restore();
    },

    bar(ctx, x, y, w, h, frac, fill, back = "rgba(0,0,0,0.55)", skew = 6) {
      frac = U.clamp(frac, 0, 1);
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(x + skew, y);
      ctx.lineTo(x + w, y);
      ctx.lineTo(x + w - skew, y + h);
      ctx.lineTo(x, y + h);
      ctx.closePath();
      ctx.fillStyle = back;
      ctx.fill();
      ctx.save();
      ctx.clip();
      ctx.fillStyle = fill;
      ctx.fillRect(x, y, w * frac, h);
      ctx.fillStyle = "rgba(255,255,255,0.25)";
      ctx.fillRect(x, y, w * frac, h * 0.35);
      ctx.restore();
      ctx.lineWidth = 2;
      ctx.strokeStyle = INK;
      ctx.stroke();
      ctx.restore();
    },

    // Halftone dot overlay for the comic look.
    halftone(ctx, x, y, w, h, color, step = 8, r = 1.4) {
      ctx.fillStyle = color;
      for (let yy = y; yy < y + h; yy += step) {
        const off = ((yy - y) / step) % 2 ? step / 2 : 0;
        for (let xx = x + off; xx < x + w; xx += step) {
          ctx.beginPath();
          ctx.arc(xx, yy, r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    },
  };
  SW.Draw = Draw;

  // ---------------------------------------------------------------- poses
  const P = (o) =>
    Object.assign({ lean: 0, head: 0, aF: [0.2, 0.4], aB: [-0.1, 0.4], lF: [0.1, -0.05], lB: [-0.1, -0.05], y: 0, rot: 0, plant: true, sx: 1 }, o);

  const Poses = {
    // anim: name, t: time in the animation, k: optional 0-1 progress
    get(anim, t, k = 0, opt = {}) {
      const s = Math.sin;
      switch (anim) {
        case "idle": {
          const b = s(t * 2.6);
          return P({ lean: 0.06, head: -0.04 + b * 0.02, aF: [0.25 + b * 0.04, 0.7], aB: [-0.15, 0.6], lF: [0.16, -0.08], lB: [-0.14, -0.06], y: b * 0.6 });
        }
        case "ready": {
          // fighter's stance for enemies
          const b = s(t * 3.2);
          return P({ lean: 0.14, aF: [0.9 + b * 0.05, 1.6], aB: [0.6, 1.7], lF: [0.35, -0.3], lB: [-0.3, -0.1], y: 1 + b });
        }
        case "crouch":
          return P({ lean: 0.5, head: -0.4, aF: [0.9, 0.9], aB: [0.5, 1.1], lF: [1.3, -2.2], lB: [0.9, -2.3] });
        case "walk": {
          const p = t * 8.5;
          return P({ lean: 0.1, aF: [-s(p) * 0.55, 0.5], aB: [s(p) * 0.55, 0.5], lF: [s(p) * 0.55, -Math.max(0, -Math.cos(p)) * 0.9 - 0.1], lB: [-s(p) * 0.55, -Math.max(0, Math.cos(p)) * 0.9 - 0.1] });
        }
        case "run": {
          const p = t * 13;
          return P({ lean: 0.38, head: -0.25, aF: [-s(p) * 1.1, 1.5], aB: [s(p) * 1.1, 1.5], lF: [s(p) * 0.95 + 0.25, -Math.max(0, -Math.cos(p)) * 1.7 - 0.25], lB: [-s(p) * 0.95 + 0.25, -Math.max(0, Math.cos(p)) * 1.7 - 0.25], y: -Math.abs(s(p)) * 2 });
        }
        case "jump":
          return P({ lean: 0.1, aF: [2.7, 0.3], aB: [-0.8, 0.6], lF: [1.1, -1.9], lB: [-0.1, -0.6], plant: false });
        case "fall":
          return P({ lean: 0.05, aF: [1.9 + s(t * 10) * 0.1, 0.3], aB: [-1.7, 0.3], lF: [0.5, -0.9], lB: [-0.35, -0.4], plant: false });
        case "flip":
          return P({ lean: 0.3, aF: [1.2, 1.6], aB: [1.0, 1.8], lF: [1.6, -2.4], lB: [1.4, -2.5], rot: k * Math.PI * 2, plant: false });
        case "land":
          return P({ lean: 0.35, head: -0.3, aF: [0.8, 0.6], aB: [-0.6, 0.5], lF: [1.2, -2.0], lB: [0.6, -1.8] });
        case "swing": {
          return P({ lean: 0, head: 0.25, aF: [Math.PI - 0.1, 0.05], aB: [0.6, 1.2], lF: [0.35, -0.35], lB: [0.15, -0.9], plant: false, rot: opt.rot || 0 });
        }
        case "wall": {
          const p = t * 7 * (opt.moving ? 1 : 0);
          // clinging to a wall on the facing side: chest to the wall, limbs reaching for it
          return P({ lean: 0.32, head: -0.45, aF: [2.35 + s(p) * 0.35, 0.35], aB: [1.75 - s(p) * 0.35, 0.6], lF: [1.25 - s(p) * 0.3, -1.25], lB: [0.95 + s(p) * 0.3, -1.1], plant: false });
        }
        case "climb": {
          const p = t * 8 * (opt.moving ? 1 : 0);
          return P({ lean: 0, aF: [2.8 + s(p) * 0.3, 0.4], aB: [2.4 - s(p) * 0.3, 0.6], lF: [0.6 + s(p) * 0.4, -1.2], lB: [0.4 - s(p) * 0.4, -1.0], plant: false });
        }
        case "punch1":
          return P({ lean: 0.22, aF: [1.62, 0.05], aB: [0.6, 1.8], lF: [0.45, -0.25], lB: [-0.4, -0.05] });
        case "punch2":
          return P({ lean: 0.32, aF: [0.5, 1.7], aB: [1.58, 0.05], lF: [0.3, -0.2], lB: [-0.45, -0.1] });
        case "kick":
          return P({ lean: -0.35, head: 0.2, aF: [-0.6, 0.8], aB: [0.9, 1.4], lF: [1.6, -0.05], lB: [-0.15, -0.2] });
        case "uppercut":
          return P({ lean: 0.1, head: -0.2, aF: [2.7, 0.3], aB: [0.3, 1.5], lF: [0.5, -0.6], lB: [-0.3, -0.2] });
        case "airkick":
          return P({ lean: -0.2, aF: [-0.4, 1.2], aB: [1.4, 1.2], lF: [1.4, 0], lB: [0.5, -1.9], plant: false });
        case "dive":
          return P({ lean: 0.2, aF: [2.6, 0.3], aB: [-1.2, 0.5], lF: [0.5, 0], lB: [0.2, -1.4], rot: 0.6, plant: false });
        case "shoot":
          return P({ lean: 0.12, aF: [1.57 - (opt.aim || 0), 0], aB: [0.4, 1.4], lF: [0.35, -0.2], lB: [-0.3, -0.1], plant: !opt.air });
        case "shootAir":
          return P({ lean: 0.1, aF: [1.57 - (opt.aim || 0), 0], aB: [0.4, 1.4], lF: [0.8, -1.4], lB: [-0.2, -0.6], plant: false });
        case "spin":
          return P({ lean: 0.1, aF: [1.6, 0], aB: [-1.6, 0], lF: [1.5, 0], lB: [-1.3, 0], rot: t * 22, plant: false });
        case "finisher":
          return P({ lean: -0.1, aF: [2.2, 0.2], aB: [-1.4, 0.4], lF: [1.7, 0], lB: [0.6, -1.8], rot: k * Math.PI * 2, plant: false });
        case "roll":
          return P({ lean: 0.5, head: -0.4, aF: [1.0, 1.9], aB: [1.2, 1.8], lF: [1.8, -2.6], lB: [1.6, -2.6], rot: k * Math.PI * 2, plant: false, y: -14 });
        case "dash":
          return P({ lean: 0.7, head: -0.5, aF: [-1.2, 0.4], aB: [-1.0, 0.4], lF: [0.6, -1.0], lB: [-0.3, -0.5], plant: false });
        case "hurt":
          return P({ lean: -0.45, head: 0.35, aF: [-0.7, 0.9], aB: [2.1, 0.5], lF: [0.5, -0.4], lB: [-0.3, -0.2], plant: !opt.air });
        case "stun": {
          const b = s(t * 5);
          return P({ lean: -0.2 + b * 0.15, head: b * 0.3, aF: [0.2 + b * 0.2, 0.3], aB: [-0.2 - b * 0.2, 0.3], lF: [0.25, -0.3], lB: [-0.25, -0.2] });
        }
        case "webbed":
          return P({ lean: -0.05, head: 0.1, aF: [0.1, 0.2], aB: [0.05, 0.2], lF: [0.05, 0], lB: [-0.05, 0] });
        case "ko":
          return P({ lean: 0, head: 0.3, aF: [2.6, 0.2], aB: [2.9, 0.2], lF: [0.15, 0], lB: [-0.1, -0.1], plant: false, rot: -Math.PI / 2, y: 0 });
        case "windup":
          return P({ lean: -0.2, aF: [-1.4, 1.6], aB: [0.3, 1.2], lF: [0.4, -0.3], lB: [-0.4, -0.1] });
        case "slam":
          return P({ lean: 0.55, head: -0.2, aF: [1.2, 0.2], aB: [1.0, 0.3], lF: [0.8, -1.4], lB: [-0.5, -0.4] });
        case "raise":
          return P({ lean: -0.1, head: -0.3, aF: [2.9, 0.1], aB: [2.6, 0.2], lF: [0.25, -0.1], lB: [-0.25, -0.1] });
        case "cast":
          return P({ lean: 0.15, aF: [1.75, 0.1], aB: [1.4, 0.2], lF: [0.4, -0.2], lB: [-0.35, -0.1] });
        case "charge":
          return P({ lean: 0.75, head: -0.5, aF: [0.9, 1.6], aB: [0.6, 1.7], lF: [s(t * 16) * 0.9 + 0.4, -1.0], lB: [-s(t * 16) * 0.9 + 0.4, -1.1] });
        case "fly":
          return P({ lean: 1.15, head: -0.9, aF: [1.2, 0.3], aB: [0.2, 0.4], lF: [0.2, -0.2], lB: [0.05, -0.4], plant: false });
        case "hover": {
          const b = s(t * 3);
          return P({ lean: 0.1, aF: [0.6 + b * 0.1, 0.8], aB: [-0.3, 0.6], lF: [0.25, -0.3 + b * 0.1], lB: [-0.05, -0.6], plant: false, y: b * 2 });
        }
        case "taunt": {
          const b = s(t * 9);
          return P({ lean: -0.1, head: 0.2 + b * 0.1, aF: [2.5 + b * 0.3, 0.6], aB: [-0.4, 1.8], lF: [0.3, -0.1], lB: [-0.3, -0.1] });
        }
        case "throw":
          return P({ lean: 0.35, aF: [2.4 - k * 1.2, 0.2], aB: [-0.5, 0.8], lF: [0.5, -0.3], lB: [-0.4, -0.1] });
        case "sit":
          return P({ lean: -0.1, aF: [0.6, 1.1], aB: [0.5, 1.2], lF: [1.5, -1.5], lB: [1.4, -1.5], y: 12, plant: false });
        case "cower": {
          const b = s(t * 18) * 0.04;
          return P({ lean: 0.6 + b, head: -0.6, aF: [2.2, 2.0], aB: [2.0, 2.1], lF: [1.4, -2.4], lB: [1.1, -2.4] });
        }
        case "wave": {
          const b = s(t * 10);
          return P({ lean: 0, aF: [2.7 + b * 0.25, 0.4], aB: [-0.1, 0.4], lF: [0.1, -0.05], lB: [-0.1, -0.05] });
        }
        // ---- silly poses for the main menu antics ----
        case "floss": {
          const b = s(t * 9);
          return P({ lean: b * 0.12, aF: [b * 1.1, 0.15], aB: [b * 1.1 - 0.2, 0.15], lF: [0.15, -0.05], lB: [-0.15, -0.05], y: Math.abs(b) * -2 });
        }
        case "robot": {
          const st = Math.floor(t * 3) % 4;
          const A = [[1.57, -1.57], [0.2, 1.57], [1.57, 0], [2.6, 1.0]][st];
          const B = [[0.2, 1.57], [1.57, -1.57], [2.6, 1.0], [1.57, 0]][st];
          return P({ lean: 0, head: st % 2 ? 0.2 : -0.2, aF: A, aB: B, lF: [0.1, 0], lB: [-0.1, 0] });
        }
        case "guitar": {
          const b = s(t * 14);
          return P({ lean: -0.25 + b * 0.04, head: 0.3, aF: [0.9 + b * 0.35, 1.5], aB: [1.5, 0.35], lF: [0.5, -0.4], lB: [-0.4, -0.1] });
        }
        case "drums": {
          const b = s(t * 16);
          return P({ lean: 0.15, head: b * 0.1, aF: [1.2 + b * 0.5, 1.2], aB: [1.2 - b * 0.5, 1.2], lF: [0.3, -0.2], lB: [-0.3, -0.1] });
        }
        case "yoga": {
          const b = s(t * 4) * 0.05;
          return P({ lean: b, aF: [3.0, 0.15], aB: [-3.0, -0.15], lF: [0.9, -2.6], lB: [0, 0] });
        }
        case "sniff":
          return P({ lean: -0.15, head: -0.7, aF: [-0.4, 0.5], aB: [2.9, 0.8], lF: [0.15, -0.05], lB: [-0.15, -0.05] });
        case "eat": {
          const b = s(t * 10);
          return P({ lean: 0.05, head: 0.15 + b * 0.05, aF: [2.0 + b * 0.15, 1.9], aB: [0.6, 1.5], lF: [0.15, -0.05], lB: [-0.15, -0.05] });
        }
        case "flex": {
          const b = s(t * 6) * 0.08;
          return P({ lean: -0.05, head: -0.2, aF: [1.9 + b, -2.3], aB: [1.9 - b, -2.3], lF: [0.35, -0.05], lB: [-0.35, -0.05] });
        }
        case "juggle": {
          const b = s(t * 8);
          return P({ lean: 0.05, head: -0.4, aF: [1.4 + b * 0.4, 1.0], aB: [1.4 - b * 0.4, 1.0], lF: [0.2, -0.05], lB: [-0.2, -0.05] });
        }
        case "lie": {
          const b = s(t * 1.5) * 0.04;
          return P({ lean: 0, head: 0.3, aF: [2.6, 1.2 + b], aB: [2.8, 1.4], lF: [0.3, -0.5], lB: [0.1, 0], plant: false, rot: -Math.PI / 2 + 0.1 });
        }
        case "tiptoe": {
          const p = t * 6;
          return P({ lean: 0.3, head: -0.2, aF: [1.6, 1.8], aB: [1.2, 2.0], lF: [s(p) * 0.4 + 0.2, -0.6], lB: [-s(p) * 0.4 + 0.2, -0.6], y: -4 });
        }
        case "point":
          return P({ lean: 0.05, aF: [1.6, 0], aB: [-0.2, 1.8], lF: [0.25, -0.05], lB: [-0.25, -0.05] });
        case "victory":
          return Poses.victory(opt.style || 0, t);
        default:
          return P({});
      }
    },

    // Victory poses; style 0 is the default, 1-10 unlock with Spider symbols.
    victory(style, t) {
      const s = Math.sin;
      switch (style) {
        case 1: // classic crouch, one hand down
          return P({ lean: 0.45, head: -0.35, aF: [0.6, 0.3], aB: [1.9, 0.6], lF: [1.4, -2.3], lB: [0.4, -2.2] });
        case 2: // hands on hips
          return P({ lean: -0.05, head: -0.1, aF: [0.55, -1.9], aB: [-0.55, 1.9], lF: [0.22, -0.02], lB: [-0.22, -0.02] });
        case 3: // backflip loop
          return P({ lean: 0.3, aF: [1.2, 1.6], aB: [1.0, 1.8], lF: [1.6, -2.4], lB: [1.4, -2.5], rot: -((t * 1.6) % 1) * Math.PI * 2 * (t % 2 < 1 ? 1 : 0), plant: false, y: -Math.abs(s(t * Math.PI)) * 30 });
        case 4: // double thwip
          return P({ lean: 0.1, aF: [2.1, 0], aB: [2.3, 0], lF: [0.4, -0.3], lB: [-0.35, -0.1] });
        case 5: // wave to the crowd
          return P({ lean: 0, head: -0.15, aF: [2.7 + s(t * 10) * 0.3, 0.5], aB: [0.2, 0.4], lF: [0.1, 0], lB: [-0.12, 0] });
        case 6: // selfie
          return P({ lean: 0.05, head: 0.3, aF: [2.3, 0.2], aB: [1.4, 2.2], lF: [0.3, -0.2], lB: [-0.2, -0.05] });
        case 7: // dance
          return P({ lean: s(t * 6) * 0.25, head: s(t * 6) * 0.2, aF: [1.6 + s(t * 6) * 0.9, 1.0], aB: [1.6 - s(t * 6) * 0.9, 1.0], lF: [0.3 + s(t * 6) * 0.3, -0.5], lB: [-0.3 + s(t * 6) * 0.3, -0.5] });
        case 8: // power stance
          return P({ lean: 0.05, head: -0.25, aF: [0.25, 1.8], aB: [-0.25, 1.9], lF: [0.45, -0.05], lB: [-0.45, -0.05] });
        case 9: // web salute
          return P({ lean: 0, head: -0.1, aF: [2.6, 1.9], aB: [0.15, 0.3], lF: [0.15, 0], lB: [-0.15, 0] });
        case 10: // legendary hover
          return P({ lean: 0.1, head: -0.3, aF: [2.9, 0.1], aB: [2.4, 0.4], lF: [0.3, -0.5], lB: [-0.1, -0.9], plant: false, y: -10 + s(t * 3) * 4 });
        default: // fist pump
          return P({ lean: 0.05, head: -0.2, aF: [2.95 + s(t * 8) * 0.12, 0.25], aB: [-0.3, 1.6], lF: [0.25, -0.05], lB: [-0.2, -0.05] });
      }
    },

    // Moves the current pose toward a target. Big rotation jumps snap instead of spinning.
    blend(cur, target, k) {
      if (!cur) return Object.assign({}, target, { aF: target.aF.slice(), aB: target.aB.slice(), lF: target.lF.slice(), lB: target.lB.slice() });
      const L = (a, b) => a + (b - a) * k;
      cur.lean = L(cur.lean, target.lean);
      cur.head = L(cur.head, target.head);
      cur.y = L(cur.y, target.y);
      cur.sx = L(cur.sx || 1, target.sx || 1);
      for (const key of ["aF", "aB", "lF", "lB"]) {
        cur[key][0] = L(cur[key][0], target[key][0]);
        cur[key][1] = L(cur[key][1], target[key][1]);
      }
      cur.rot = Math.abs(target.rot - cur.rot) > 0.9 ? target.rot : L(cur.rot, target.rot);
      cur.plant = target.plant;
      return cur;
    },
  };
  SW.Poses = Poses;

  // ---------------------------------------------------------------- rig
  const J = {}; // joints, reused every draw to avoid allocations
  ["hip", "neck", "sh", "head", "eF", "hF", "eB", "hB", "kF", "fF", "kB", "fB"].forEach((k) => (J[k] = { x: 0, y: 0 }));

  function joints(pose, look) {
    const leg = 15 * (look.legLen || 1);
    const torso = 24 * (look.torsoLen || 1);
    const arm = 12.5 * (look.armLen || 1);
    const hr = 8.5 * (look.headSize || 1);
    const tA = pose.lean;
    J.tA = tA;
    J.hr = hr;
    J.hip.x = 0;
    J.hip.y = -2 * leg + pose.y;
    J.neck.x = Math.sin(tA) * torso;
    J.neck.y = J.hip.y - Math.cos(tA) * torso;
    J.sh.x = J.hip.x + (J.neck.x - J.hip.x) * 0.88;
    J.sh.y = J.hip.y + (J.neck.y - J.hip.y) * 0.88;
    const hA = tA + pose.head * 0.5;
    J.head.x = J.neck.x + Math.sin(hA) * (hr + 1);
    J.head.y = J.neck.y - Math.cos(hA) * (hr + 1);
    J.hA = tA + pose.head;
    const limb = (root, a1, a2, len, mid, end) => {
      mid.x = root.x + Math.sin(a1) * len;
      mid.y = root.y + Math.cos(a1) * len;
      end.x = mid.x + Math.sin(a1 + a2) * len;
      end.y = mid.y + Math.cos(a1 + a2) * len;
    };
    limb(J.sh, tA + pose.aF[0], pose.aF[1], arm, J.eF, J.hF);
    limb(J.sh, tA + pose.aB[0], pose.aB[1], arm, J.eB, J.hB);
    limb(J.hip, pose.lF[0], pose.lF[1], leg, J.kF, J.fF);
    limb(J.hip, pose.lB[0], pose.lB[1], leg, J.kB, J.fB);
    J.aF1 = tA + pose.aF[0] + pose.aF[1];
    J.aB1 = tA + pose.aB[0] + pose.aB[1];
    J.lF1 = pose.lF[0] + pose.lF[1];
    J.lB1 = pose.lB[0] + pose.lB[1];
    // Plant the lowest foot on the ground for standing poses.
    if (pose.plant) {
      const low = Math.max(J.fF.y, J.fB.y);
      if (Math.abs(low) > 0.01) for (const k of ["hip", "neck", "sh", "head", "eF", "hF", "eB", "hB", "kF", "fF", "kB", "fB"]) J[k].y -= low;
    }
    return J;
  }

  function seg(ctx, a, b, c, w, cols, outline) {
    // outline pass
    if (outline) {
      ctx.strokeStyle = INK;
      ctx.lineWidth = w + 3.2;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.lineTo(c.x, c.y);
      ctx.stroke();
    }
    ctx.lineWidth = w;
    ctx.strokeStyle = cols[0];
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    ctx.strokeStyle = cols[1];
    ctx.beginPath();
    ctx.moveTo(b.x, b.y);
    ctx.lineTo(c.x, c.y);
    ctx.stroke();
    if (cols[2] && cols[2] !== cols[1]) {
      // gloves / boots on the last third
      ctx.strokeStyle = cols[2];
      ctx.beginPath();
      ctx.moveTo(b.x + (c.x - b.x) * 0.55, b.y + (c.y - b.y) * 0.55);
      ctx.lineTo(c.x, c.y);
      ctx.stroke();
    }
  }

  const darkCache = {};
  const dark = (c) => {
    if (!c || c[0] !== "#") return c;
    return darkCache[c] || (darkCache[c] = U.shade(c, -0.28));
  };

  function armCols(look, back) {
    const a = look.arms;
    return back ? [dark(a[0]), dark(a[1]), dark(a[2])] : a;
  }
  function legCols(look, back) {
    const l = look.legs;
    return back ? [dark(l[0]), dark(l[1]), dark(l[2])] : l;
  }

  function drawHand(ctx, p, r, color, outline) {
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
    if (outline) {
      ctx.lineWidth = 1.8;
      ctx.strokeStyle = INK;
      ctx.stroke();
    }
  }

  function drawFoot(ctx, p, ang, color, size) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(-ang);
    ctx.fillStyle = color;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.8;
    Draw.roundRect(ctx, -2.5 * size, -2.5 * size, 8 * size, 5 * size, 2.2 * size);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  function torsoPath(ctx, look) {
    const bulk = look.bulk || 1;
    const tA = J.tA;
    const px = Math.cos(tA);
    const py = Math.sin(tA);
    const hw = 6.2 * bulk * (look.hipW || 1);
    const sw = 8.6 * bulk * (look.chestW || 1);
    const belly = look.belly || 0;
    ctx.beginPath();
    ctx.moveTo(J.hip.x - px * hw, J.hip.y - py * hw);
    ctx.lineTo(J.hip.x + px * hw, J.hip.y + py * hw);
    // front (chest) edge bulges forward a little
    ctx.quadraticCurveTo(J.hip.x + px * (hw + 3 + belly) + (J.neck.x - J.hip.x) * 0.5, J.hip.y + py * (hw + 3 + belly) + (J.neck.y - J.hip.y) * 0.5, J.neck.x + px * sw, J.neck.y + py * sw);
    ctx.quadraticCurveTo(J.neck.x, J.neck.y - 3, J.neck.x - px * sw, J.neck.y - py * sw);
    ctx.quadraticCurveTo(J.hip.x - px * (hw + 1) + (J.neck.x - J.hip.x) * 0.5, J.hip.y - py * (hw + 1) + (J.neck.y - J.hip.y) * 0.5, J.hip.x - px * hw, J.hip.y - py * hw);
    ctx.closePath();
  }

  // Web-line pattern drawn inside the current clip.
  function webLines(ctx, cx, cy, r, color, spokes, rings, lw) {
    ctx.strokeStyle = color;
    ctx.lineWidth = lw;
    ctx.beginPath();
    for (let i = 0; i < spokes; i++) {
      const a = (i / spokes) * Math.PI * 2;
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
    }
    ctx.stroke();
    ctx.beginPath();
    for (let k = 1; k <= rings; k++) {
      const rr = (r * k) / (rings + 0.3);
      for (let i = 0; i <= spokes; i++) {
        const a = (i / spokes) * Math.PI * 2;
        const x = cx + Math.cos(a) * rr;
        const y = cy + Math.sin(a) * rr;
        if (i === 0) ctx.moveTo(x, y);
        else {
          const am = ((i - 0.5) / spokes) * Math.PI * 2;
          ctx.quadraticCurveTo(cx + Math.cos(am) * rr * 0.8, cy + Math.sin(am) * rr * 0.8, x, y);
        }
      }
    }
    ctx.stroke();
  }

  function drawTorso(ctx, look, t) {
    torsoPath(ctx, look);
    ctx.fillStyle = look.torso;
    ctx.fill();
    ctx.save();
    ctx.clip();
    // side panels (the blue sides of a classic suit)
    if (look.torsoSide) {
      ctx.fillStyle = look.torsoSide;
      const tA = J.tA;
      ctx.save();
      ctx.translate(J.hip.x, J.hip.y);
      ctx.rotate(tA);
      ctx.beginPath();
      ctx.moveTo(-12, 2);
      ctx.lineTo(-3, 2);
      ctx.quadraticCurveTo(-1, -12, -7, -22);
      ctx.lineTo(-14, -22);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    if (look.torsoStripe) {
      ctx.fillStyle = look.torsoStripe;
      ctx.save();
      ctx.translate(J.hip.x, J.hip.y);
      ctx.rotate(J.tA);
      ctx.fillRect(-2, -26, 4, 28);
      ctx.restore();
    }
    if (look.web) {
      const cx = J.sh.x + Math.sin(J.tA) * 1 + Math.cos(J.tA) * 2;
      const cy = J.sh.y + 4;
      webLines(ctx, cx, cy, 28, look.web, 10, 4, 0.7);
    }
    if (look.plates) {
      ctx.strokeStyle = look.plates;
      ctx.lineWidth = 1.2;
      ctx.save();
      ctx.translate(J.hip.x, J.hip.y);
      ctx.rotate(J.tA);
      ctx.beginPath();
      for (let i = 1; i < 4; i++) {
        ctx.moveTo(-10, -i * 6);
        ctx.lineTo(10, -i * 6 + 1);
      }
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -24);
      ctx.stroke();
      ctx.restore();
    }
    if (look.shade !== false) {
      // soft lighting from the front-top
      const g = ctx.createLinearGradient(J.hip.x - 10, 0, J.hip.x + 12, 0);
      g.addColorStop(0, "rgba(0,0,0,0.28)");
      g.addColorStop(0.55, "rgba(0,0,0,0)");
      g.addColorStop(1, "rgba(255,255,255,0.12)");
      ctx.fillStyle = g;
      ctx.fillRect(J.hip.x - 20, J.neck.y - 10, 40, J.hip.y - J.neck.y + 20);
    }
    ctx.restore();
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = INK;
    torsoPath(ctx, look);
    ctx.stroke();
    if (look.belt) {
      ctx.save();
      ctx.translate(J.hip.x, J.hip.y);
      ctx.rotate(J.tA);
      ctx.fillStyle = look.belt;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.5;
      ctx.fillRect(-7 * (look.bulk || 1), -4, 14 * (look.bulk || 1), 3.5);
      ctx.strokeRect(-7 * (look.bulk || 1), -4, 14 * (look.bulk || 1), 3.5);
      if (look.buckle) {
        ctx.fillStyle = look.buckle;
        ctx.fillRect(2, -4.5, 4, 4.5);
      }
      ctx.restore();
    }
    if (look.emblem) drawEmblem(ctx, look, t);
  }

  function drawEmblem(ctx, look, t) {
    const e = look.emblem;
    ctx.save();
    ctx.translate(J.sh.x + Math.cos(J.tA) * 2.5, J.sh.y + 5.5);
    ctx.rotate(J.tA);
    if (e.glow && SW.Rig.glow) {
      ctx.shadowColor = e.glow;
      ctx.shadowBlur = 8;
    }
    if (e.type === "big") {
      ctx.scale(1.25, 1.25);
      Draw.spider(ctx, 0, 0, 0.95, e.color);
    } else if (e.type === "skull") {
      ctx.fillStyle = e.color;
      ctx.beginPath();
      ctx.ellipse(0, 0, 4.5, 4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(-3, 3, 6, 4);
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.arc(-1.8, 0, 1.3, 0, Math.PI * 2);
      ctx.arc(1.8, 0, 1.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(-2, 4.5, 0.8, 2.5);
      ctx.fillRect(1.2, 4.5, 0.8, 2.5);
    } else if (e.type === "circle") {
      ctx.fillStyle = e.color;
      ctx.beginPath();
      ctx.arc(0, 1, 5, 0, Math.PI * 2);
      ctx.fill();
      if (e.inner) Draw.spider(ctx, 0, 1, 0.5, e.inner);
    } else if (e.type === "bolt") {
      ctx.fillStyle = e.color;
      ctx.beginPath();
      ctx.moveTo(1, -6);
      ctx.lineTo(-3, 1);
      ctx.lineTo(0, 1);
      ctx.lineTo(-1, 7);
      ctx.lineTo(3, -1);
      ctx.lineTo(0, -1);
      ctx.closePath();
      ctx.fill();
    } else if (e.type === "diamond") {
      ctx.fillStyle = e.color;
      ctx.beginPath();
      ctx.moveTo(0, -5);
      ctx.lineTo(4, 1);
      ctx.lineTo(0, 7);
      ctx.lineTo(-4, 1);
      ctx.closePath();
      ctx.fill();
    } else if (e.type === "cat") {
      ctx.fillStyle = e.color;
      ctx.beginPath();
      ctx.moveTo(-4, -4);
      ctx.lineTo(-2, 0);
      ctx.lineTo(2, 0);
      ctx.lineTo(4, -4);
      ctx.lineTo(3, 4);
      ctx.lineTo(-3, 4);
      ctx.closePath();
      ctx.fill();
    } else if (e.type === "dd") {
      ctx.strokeStyle = e.color;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-4, -4);
      ctx.lineTo(-4, 5);
      ctx.quadraticCurveTo(2, 5, 2, 0.5);
      ctx.quadraticCurveTo(2, -4, -4, -4);
      ctx.moveTo(0, -4);
      ctx.lineTo(0, 5);
      ctx.quadraticCurveTo(6, 5, 6, 0.5);
      ctx.quadraticCurveTo(6, -4, 0, -4);
      ctx.stroke();
    } else {
      Draw.spider(ctx, 0, 0, 0.8, e.color);
    }
    ctx.restore();
  }

  function drawHead(ctx, look, t) {
    const hr = J.hr;
    ctx.save();
    ctx.translate(J.head.x, J.head.y);
    ctx.rotate(J.hA);
    const rx = hr * (look.headW || 0.92);
    const ry = hr * 1.08;
    if (look.hairBack) look.hairBack(ctx, hr, look, t);
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fillStyle = look.head;
    ctx.fill();
    ctx.save();
    ctx.clip();
    if (look.headWeb) webLines(ctx, rx * 0.5, ry * 0.08, hr * 1.6, look.headWeb, 10, 3, 0.65);
    if (look.face) {
      // a skin-colored face area for unmasked characters
      ctx.fillStyle = look.face;
      ctx.beginPath();
      ctx.ellipse(rx * 0.25, ry * 0.1, rx * 0.85, ry * 0.85, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    if (look.mask) look.mask(ctx, rx, ry, look, t);
    if (look.shade !== false) {
      const g = ctx.createRadialGradient(rx * 0.4, -ry * 0.4, 1, 0, 0, hr * 1.3);
      g.addColorStop(0, "rgba(255,255,255,0.18)");
      g.addColorStop(1, "rgba(0,0,0,0.25)");
      ctx.fillStyle = g;
      ctx.fillRect(-rx - 2, -ry - 2, rx * 2 + 4, ry * 2 + 4);
    }
    ctx.restore();
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = INK;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.stroke();
    drawEyes(ctx, look, rx, ry, t);
    if (look.hair) look.hair(ctx, hr, look, t);
    ctx.restore();
  }

  function drawEyes(ctx, look, rx, ry, t) {
    const e = look.eyes || { style: "lens" };
    const blink = look.blink !== false && Math.sin(t * 0.9 + (look.seed || 0)) > 0.985;
    const fill = e.color || "#ffffff";
    ctx.lineWidth = e.rim || 2;
    ctx.strokeStyle = e.rimColor || INK;
    ctx.fillStyle = fill;
    if (e.glow && SW.Rig.glow) {
      ctx.shadowColor = e.glow;
      ctx.shadowBlur = 6;
    }
    switch (e.style) {
      case "lens": {
        // Three-quarter view, facing +x: the face's center line sits right of the head's
        // middle. Each lens is a teardrop: pointed at the nose, wide and rounded toward
        // the temple. The near eye is big; the far eye is narrow and cut off by the head.
        const sz = e.size || 1;
        const mid = rx * 0.5; // center line of the face
        const lift = blink ? 0.12 : 1; // blinking squashes the lenses
        const eyeY = -ry * 0.08;
        const lensPath = (inner, outer, top, bottom) => {
          // inner: nose tip x; outer: temple x; top/bottom: heights at the temple
          const tipY = eyeY + ry * 0.28 * sz;
          ctx.beginPath();
          ctx.moveTo(inner, tipY);
          ctx.bezierCurveTo(inner + (outer - inner) * 0.35, eyeY + (bottom - eyeY) * lift, outer, eyeY + (bottom - eyeY) * lift, outer, eyeY + ((bottom + top) / 2 - eyeY) * lift);
          ctx.bezierCurveTo(outer, eyeY + (top - eyeY) * lift, inner + (outer - inner) * 0.45, eyeY + (top - eyeY) * 1.05 * lift, inner, tipY);
          ctx.closePath();
        };
        const fillLens = (x0, x1) => {
          const g = ctx.createLinearGradient(0, eyeY - ry * 0.4, 0, eyeY + ry * 0.3);
          g.addColorStop(0, fill);
          g.addColorStop(1, e.color && e.color !== "#ffffff" ? U.shade(fill, -0.18) : "#d6e2f2");
          ctx.fillStyle = g;
          ctx.fill();
          ctx.lineWidth = (e.rim || 2) * 0.7;
          ctx.stroke();
          if (!blink) {
            // a small shine near the top of the lens
            ctx.fillStyle = "rgba(255,255,255,0.85)";
            ctx.beginPath();
            ctx.ellipse(x0 + (x1 - x0) * 0.6, eyeY - ry * 0.3 * sz, Math.abs(x1 - x0) * 0.12, ry * 0.07 * sz, -0.4, 0, Math.PI * 2);
            ctx.fill();
          }
        };
        ctx.save();
        // keep the lenses on the face
        ctx.beginPath();
        ctx.ellipse(0, 0, rx - 0.8, ry - 0.8, 0, 0, Math.PI * 2);
        ctx.clip();
        // far eye (foreshortened), right of the center line
        const farIn = mid + rx * 0.08;
        const farOut = rx * 1.05;
        lensPath(farIn, farOut, eyeY - ry * 0.62 * sz, eyeY + ry * 0.12 * sz);
        fillLens(farIn, farOut);
        // near eye, left of the center line
        const nearIn = mid - rx * 0.08;
        const nearOut = mid - rx * 1.12 * sz;
        lensPath(nearIn, nearOut, eyeY - ry * 0.7 * sz, eyeY + ry * 0.2 * sz);
        fillLens(nearIn, nearOut);
        ctx.restore();
        break;
      }
      case "narrow": {
        ctx.beginPath();
        ctx.moveTo(rx * 0.05, -ry * 0.15);
        ctx.lineTo(rx * 0.95, -ry * 0.32);
        ctx.lineTo(rx * 0.75, ry * 0.08);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(-rx * 0.15, -ry * 0.15);
        ctx.lineTo(-rx * 0.7, -ry * 0.3);
        ctx.lineTo(-rx * 0.55, ry * 0.05);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        break;
      }
      case "goggles": {
        ctx.fillStyle = e.frame || "#333";
        ctx.fillRect(-rx, -ry * 0.38, rx * 2, ry * 0.42);
        ctx.fillStyle = fill;
        ctx.beginPath();
        ctx.arc(rx * 0.45, -ry * 0.17, 3.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(-rx * 0.35, -ry * 0.17, 2.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        break;
      }
      case "visor": {
        ctx.beginPath();
        ctx.moveTo(-rx * 0.6, -ry * 0.35);
        ctx.lineTo(rx * 1.02, -ry * 0.35);
        ctx.lineTo(rx * 0.95, ry * 0.1);
        ctx.lineTo(-rx * 0.5, ry * 0.05);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        break;
      }
      case "face": {
        // simple cartoon eyes for unmasked faces
        const angry = e.angry;
        ctx.shadowBlur = 0;
        ctx.fillStyle = "#fff";
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.ellipse(rx * 0.5, -ry * 0.1, 2.2, blink ? 0.4 : 2.6, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = e.color || INK;
        ctx.beginPath();
        ctx.arc(rx * 0.62, -ry * 0.08, 1.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = look.brow || INK;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(rx * 0.15, -ry * (angry ? 0.42 : 0.5));
        ctx.lineTo(rx * 0.85, -ry * (angry ? 0.28 : 0.48));
        ctx.stroke();
        // mouth
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        if (e.grin) ctx.arc(rx * 0.45, ry * 0.32, 3, 0.1, Math.PI - 0.6);
        else {
          ctx.moveTo(rx * 0.25, ry * 0.45);
          ctx.lineTo(rx * 0.75, ry * (angry ? 0.42 : 0.4));
        }
        ctx.stroke();
        break;
      }
      case "dots": {
        ctx.shadowBlur = e.glow ? 8 : 0;
        ctx.fillStyle = fill;
        ctx.beginPath();
        ctx.arc(rx * 0.5, -ry * 0.1, 2.1, 0, Math.PI * 2);
        ctx.arc(-rx * 0.15, -ry * 0.1, 1.6, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case "none":
        break;
      default:
        break;
    }
    ctx.shadowBlur = 0;
  }

  const flatCache = new WeakMap();
  function flatLook(look, color) {
    let m = flatCache.get(look);
    if (!m) flatCache.set(look, (m = new Map()));
    if (m.has(color)) return m.get(color);
    const f = Object.assign({}, look, {
      head: color,
      headWeb: null,
      torso: color,
      torsoSide: null,
      torsoStripe: null,
      web: null,
      plates: null,
      belt: null,
      face: null,
      mask: null,
      emblem: null,
      arms: [color, color, color],
      legs: [color, color, color],
      eyes: { style: "none" },
      shade: false,
      back: null,
      behindTorso: null,
      overTorso: null,
      front: null,
      hair: null,
      hairBack: null,
    });
    m.set(color, f);
    return f;
  }

  const Rig = {
    glow: true,
    flatLook,
    joints,
    // Draws a character. x, y: the point between the feet. face: 1 right, -1 left.
    draw(ctx, x, y, face, pose, look, t = 0, o = {}) {
      const scale = (look.scale || 1) * (o.scale || 1);
      ctx.save();
      ctx.translate(x, y);
      if (o.flipY) ctx.scale(1, -1);
      ctx.scale(face * scale * (pose.sx || 1), scale);
      if (pose.rot) {
        // rotate around the body's middle
        ctx.translate(0, -30);
        ctx.rotate(pose.rot);
        ctx.translate(0, 30);
      }
      if (o.alpha !== undefined) ctx.globalAlpha *= o.alpha;
      joints(pose, look);
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      const aw = 5.4 * (look.limbW || 1) * (look.armW || 1);
      const lw = 6.2 * (look.limbW || 1) * (look.legW || 1);
      const outline = o.outline !== false;
      if (look.back) look.back(ctx, J, look, pose, t);
      // back limbs
      ctx.save();
      ctx.translate(-1.5, 0);
      seg(ctx, J.sh, J.eB, J.hB, aw, armCols(look, true), outline);
      drawHand(ctx, J.hB, aw * 0.62, dark(look.arms[2]), outline);
      seg(ctx, J.hip, J.kB, J.fB, lw, legCols(look, true), outline);
      if (!look.noFeet) drawFoot(ctx, J.fB, J.lB1, dark(look.legs[2]), (look.limbW || 1) * 0.9);
      ctx.restore();
      if (look.behindTorso) look.behindTorso(ctx, J, look, pose, t);
      drawTorso(ctx, look, t);
      // front leg
      seg(ctx, J.hip, J.kF, J.fF, lw, look.legs, outline);
      if (!look.noFeet) drawFoot(ctx, J.fF, J.lF1, look.legs[2], (look.limbW || 1) * 0.9);
      if (look.overTorso) look.overTorso(ctx, J, look, pose, t);
      drawHead(ctx, look, t);
      // front arm
      seg(ctx, J.sh, J.eF, J.hF, aw, look.arms, outline);
      drawHand(ctx, J.hF, aw * 0.66, look.arms[2], outline);
      if (look.front) look.front(ctx, J, look, pose, t);
      if (o.hand) o.hand(ctx, J);
      ctx.restore();
      if (o.tint) {
        // hit flash / webbed tint: redraw the body flat in one color on top
        ctx.save();
        ctx.globalAlpha *= o.tintAlpha || 0.6;
        Rig.draw(ctx, x, y, face, pose, flatLook(look, o.tint), t, { scale: o.scale, flipY: o.flipY, outline: false });
        ctx.restore();
      }
    },

    // World position of a joint, for attaching effects (web lines to the hand, etc.).
    jointWorld(name, x, y, face, pose, look, scale = 1) {
      joints(pose, look);
      const s = (look.scale || 1) * scale;
      let jx = J[name].x;
      let jy = J[name].y;
      if (pose.rot) {
        const c = Math.cos(pose.rot);
        const sn = Math.sin(pose.rot);
        const ox = J[name].x;
        const oy = J[name].y + 30;
        jx = ox * c - oy * sn;
        jy = ox * sn + oy * c - 30;
      }
      return { x: x + jx * s * face, y: y + jy * s };
    },
  };
  SW.Rig = Rig;
})(window.SW);
