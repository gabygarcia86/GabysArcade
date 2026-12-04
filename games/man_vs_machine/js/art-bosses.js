/*
 * Procedural art, part 3: the ten stage bosses. Each is drawn around its base at (0, 0).
 * b.phase (1-3) changes damage states, and attack state fields drive the animation.
 */
(function (M) {
  "use strict";
  const A = M.Art;
  const { c, plate, ell, ball, limb, joint, glow, eye, rivets, poly, vgrad, line } = A;
  const TAU = M.TAU;

  function bigLegs(g, b, d, hipW, hipY, len, w, col, jcol, stride) {
    const m = M.screenDir(b.moveAng || b.face);
    for (let i = 0; i < 2; i++) {
      const ph = b.walk + i * Math.PI;
      const sw = Math.sin(ph) * stride * b.moving;
      const lift = Math.max(0, Math.cos(ph)) * 6 * b.moving;
      const hx = i ? hipW : -hipW;
      const fx = hx * 1.2 + m.x * sw, fy = m.y * sw * 0.5 - lift;
      joint(g, hx, hipY, fx, fy - 6, len, i ? 0.6 : -0.6, w, w * 0.8, col, jcol);
      plate(g, [[fx - w, fy - 4], [fx + w, fy - 4], [fx + w * 1.2, fy + 3], [fx - w * 1.2, fy + 3]], M.shade(col, -0.2));
    }
  }
  function damage(g, b, pts, t) {
    if (b.phase < 2) return;
    for (let i = 0; i < pts.length; i++) {
      const [x, y] = pts[i];
      if (b.phase < 3 && i % 2) continue;
      glow(g, x, y, 10 + Math.sin(t * 9 + i) * 4, "#ff6a1a", 0.7);
      line(g, [[x - 5, y - 3], [x, y], [x + 4, y - 4]], "#1a0a00", 1.5);
    }
  }
  function gatling(g, x, y, d, len, spin, col) {
    const L = len * (0.55 + 0.45 * d.fore);
    const px = -d.y, py = d.x * 0.6;
    for (let i = 0; i < 4; i++) {
      const o = Math.sin(spin + (i * TAU) / 4) * 5;
      limb(g, x + px * o, y + py * o, x + d.x * L + px * o, y + d.y * L + py * o, 3.2, i % 2 ? "#3a3a3a" : "#5a5a5a", "butt");
    }
    ell(g, x + d.x * L * 0.3, y + d.y * L * 0.3, 8, 7, c(col), "rgba(0,0,0,0.5)");
    ell(g, x + d.x * L * 0.8, y + d.y * L * 0.8, 7, 6, null, "#222", 2);
    return [x + d.x * L, y + d.y * L];
  }

  const B = {
    /* ---------- 1. TITAN ENFORCER ---------- */
    titan(g, b, t, R, d) {
      bigLegs(g, b, d, 20, -62, 64, 15, R.dark, R.metal, 18);
      const ty = Math.abs(Math.sin(b.walk)) * 3 * b.moving;
      const gunSide = d.x >= 0 ? 1 : -1;
      const gun = () => {
        const sx = gunSide * 44, sy = -112 + ty;
        ball(g, sx, sy, 13, R.metal);
        limb(g, sx, sy, sx + d.x * 14, sy + d.y * 10 + 18, 14, R.dark);
        const tip = gatling(g, sx + d.x * 14, sy + d.y * 10 + 18, d, 56, b.spin || 0, R.metal);
        if (b.muzzle > 0) glow(g, tip[0], tip[1], 40, "#ffd23a", b.muzzle);
      };
      const shield = () => {
        const sx = -gunSide * 40 + d.x * 16, sy = -92 + ty + d.y * 12;
        const up = b.shieldUp ? 1 : 0;
        poly(g, [[sx - 20, sy - 38], [sx + 20, sy - 38], [sx + 22, sy + 30], [sx, sy + 40], [sx - 22, sy + 30]], vgrad(g, sy - 38, sy + 40, c("#4a5a6e"), c("#1a222c")), up ? "#7ad8ff" : "rgba(0,0,0,0.6)", up ? 3 : 1.5);
        g.fillStyle = c("#d9d9d9");
        g.fillRect(sx - 16, sy - 20, 32, 6);
        g.fillStyle = c(R.accent);
        g.fillRect(sx - 16, sy - 12, 32, 3);
        poly(g, [[sx - 8, sy - 30], [sx + 8, sy - 30], [sx + 8, sy - 24], [sx - 8, sy - 24]], "rgba(150,220,255,0.6)");
        if (up) glow(g, sx, sy, 60, "#7ad8ff", 0.5);
      };
      if (d.y < 0) { gun(); shield(); }
      plate(g, [[-24, -66 + ty], [24, -66 + ty], [20, -52 + ty], [-20, -52 + ty]], R.dark);
      plate(g, [[-40, -128 + ty], [40, -128 + ty], [34, -88 + ty], [24, -62 + ty], [-24, -62 + ty], [-34, -88 + ty]], R.metal);
      plate(g, [[-24, -122 + ty], [24, -122 + ty], [20, -92 + ty], [-20, -92 + ty]], M.shade(R.metal, 0.12));
      for (let i = 0; i < 4; i++) line(g, [[-18, -114 + i * 6 + ty], [18, -114 + i * 6 + ty]], "rgba(0,0,0,0.35)", 1.5);
      const blink = Math.floor(t * 5) % 2;
      for (let i = 0; i < 4; i++) {
        const col = (i + blink) % 2 ? "#ff2a2a" : "#2a6aff";
        g.fillStyle = col;
        g.fillRect(-26 + i * 13, -134 + ty, 11, 5);
        glow(g, -20 + i * 13, -132 + ty, 14, col, 0.7);
      }
      for (const sx of [-42, 42]) ell(g, sx, -122 + ty, 16, 12, vgrad(g, -134 + ty, -110 + ty, c(M.shade(R.metal, 0.35)), c(M.shade(R.metal, -0.3))), "rgba(0,0,0,0.6)");
      glow(g, 0, -80 + ty, 18, R.eye, 0.6);
      ell(g, 0, -80 + ty, 6, 4, c(R.eye));
      const hy = -140 + ty;
      ball(g, d.x * 3, hy, 12, R.metal);
      if (d.y > -0.3) {
        ell(g, d.x * 7, hy + 1, 9, 3.4, "#0a0a0a");
        glow(g, d.x * 7, hy + 1, 18, R.eye, 0.9);
        ell(g, d.x * 7, hy + 1, 6, 1.8, c(R.eye));
      }
      rivets(g, [[-30, -120 + ty], [30, -120 + ty], [-26, -96 + ty], [26, -96 + ty]], 2);
      damage(g, b, [[-20, -110 + ty], [16, -96 + ty], [28, -118 + ty], [-8, -76 + ty]], t);
      if (d.y >= 0) { shield(); gun(); }
    },

    /* ---------- 2. IRON COLOSSUS ---------- */
    colossus(g, b, t, R, d) {
      const legs = [[-46, -24], [46, -24], [-40, 20], [40, 20]];
      const body = -96;
      const drawLeg = (i) => {
        const [lx, ly] = legs[i];
        const ph = b.walk + (i % 2 ? Math.PI : 0) + (i > 1 ? Math.PI / 2 : 0);
        const lift = Math.max(0, Math.sin(ph)) * 10 * b.moving;
        const fx = lx * 1.3 + Math.cos(ph) * 8 * b.moving, fy = ly * 0.8 - lift;
        const kx = lx * 1.1, ky = body + 20 - 30;
        limb(g, lx * 0.5, body + 20, kx, ky, 14, R.dark);
        limb(g, kx, ky, fx, fy, 11, R.metal);
        ball(g, kx, ky, 9, R.metal);
        plate(g, [[fx - 12, fy - 5], [fx + 12, fy - 5], [fx + 15, fy + 4], [fx - 15, fy + 4]], R.dark);
      };
      drawLeg(0); drawLeg(1);
      // smokestacks
      for (const s of [-1, 1]) {
        const sx = s * 22 - d.x * 10, sy = body - 30 - d.y * 6;
        poly(g, [[sx - 8, sy], [sx - 7, sy - 46], [sx + 7, sy - 46], [sx + 8, sy]], vgrad(g, sy - 46, sy, c(M.shade(R.metal, -0.1)), c(R.dark)), "rgba(0,0,0,0.5)");
        ell(g, sx, sy - 46, 7, 3, "#1a1208");
        glow(g, sx, sy - 48, 14, "#ff6a1a", 0.6 + Math.sin(t * 8 + s) * 0.2);
      }
      plate(g, [[-56, body - 34], [56, body - 34], [60, body + 10], [40, body + 30], [-40, body + 30], [-60, body + 10]], R.metal);
      plate(g, [[-44, body - 28], [44, body - 28], [46, body - 6], [-46, body - 6]], M.shade(R.metal, 0.12));
      // furnace grille
      const heat = 0.7 + Math.sin(t * 6) * 0.2 + (b.state === "slag" ? 0.4 : 0);
      poly(g, [[-30, body], [30, body], [26, body + 22], [-26, body + 22]], "#1a0e06");
      glow(g, 0, body + 11, 50 * heat, "#ff7a1a", 0.9);
      for (let i = 0; i < 7; i++) line(g, [[-24 + i * 8, body + 2], [-22 + i * 7.3, body + 20]], "#2a1a0e", 3);
      for (let i = 0; i < 3; i++) line(g, [[-28, body + 6 + i * 6], [28, body + 6 + i * 6]], "#2a1a0e", 2);
      // hazard stripes along the top
      for (let i = 0; i < 10; i++) poly(g, [[-50 + i * 10, body - 34], [-45 + i * 10, body - 34], [-49 + i * 10, body - 28], [-54 + i * 10, body - 28]], i % 2 ? c("#e0a81a") : c("#1a1a1a"));
      // crane hammer arm
      const armBase = [d.x * 20, body - 34];
      const swing = b.state === "stomp" ? Math.sin(Math.min(1, b.stateT / 0.8) * Math.PI) : 0;
      const ax = armBase[0] + d.x * 50, ay = armBase[1] - 40 + swing * 30 + d.y * 20;
      limb(g, armBase[0], armBase[1], ax, ay, 9, R.dark);
      ball(g, ax, ay, 8, R.metal);
      plate(g, [[ax - 14, ay + 4], [ax + 14, ay + 4], [ax + 12, ay + 26], [ax - 12, ay + 26]], M.shade(R.metal, -0.15));
      // sensor eye
      if (d.y > -0.4) eye(g, d.x * 30, body - 18, 5, R.eye);
      drawLeg(2); drawLeg(3);
      damage(g, b, [[-36, body - 20], [30, body - 10], [10, body - 30], [-20, body + 18]], t);
    },

    /* ---------- 3. SANDSTORM DEVASTATOR ---------- */
    sandstorm(g, b, t, R, d) {
      const burrow = b.burrow || 0;
      if (burrow > 0) {
        g.save();
        g.beginPath();
        g.rect(-200, -400, 400, 400 - burrow * 10);
        g.clip();
        g.translate(0, burrow * 90);
      }
      const fa = b.face;
      const P = (x, y, z) => { const ca = Math.cos(fa), sa = Math.sin(fa); const wx = x * ca - y * sa, wy = x * sa + y * ca; return [wx - wy, (wx + wy) / 2 - z]; };
      // legs
      for (let i = 0; i < 6; i++) {
        const s = i < 3 ? -1 : 1;
        const k = i % 3;
        const ph = b.walk * 1.5 + i * 1.3;
        const bx = -20 + k * 22;
        const root = P(bx, s * 18, 26), knee = P(bx + 6, s * 52, 46 + Math.max(0, Math.sin(ph)) * 8 * b.moving), foot = P(bx + 10 + Math.cos(ph) * 8 * b.moving, s * 66, 0);
        limb(g, root[0], root[1], knee[0], knee[1], 6, R.dark);
        limb(g, knee[0], knee[1], foot[0], foot[1], 4, R.metal);
      }
      // tail (drawn behind if facing camera)
      const tail = () => {
        const segs = 6;
        let prev = P(-40, 0, 26);
        const strike = b.state === "tail" ? Math.min(1, b.stateT / 0.6) : 0;
        for (let i = 1; i <= segs; i++) {
          const k = i / segs;
          const p = P(-40 - Math.sin(k * 2.2) * 50 + strike * k * 30, 0, 26 + Math.sin(k * 2.6) * 110);
          limb(g, prev[0], prev[1], p[0], p[1], 14 - i * 1.2, i % 2 ? R.metal : M.shade(R.metal, -0.15));
          prev = p;
        }
        ball(g, prev[0], prev[1], 10, R.dark);
        glow(g, prev[0], prev[1] + 4, 20 + (b.charge || 0) * 30, R.eye, 0.9);
        eye(g, prev[0], prev[1] + 4, 3.5, R.eye);
        b.tailTip = prev;
      };
      const front = Math.sin(fa + Math.PI / 4) > 0; // facing toward the camera
      if (front) tail();
      // body segments
      for (let i = 0; i < 3; i++) {
        const p = P(-24 + i * 26, 0, 30);
        ell(g, p[0], p[1], 30 - i * 2, 20 - i * 2, vgrad(g, p[1] - 20, p[1] + 20, c(M.shade(R.metal, 0.3)), c(M.shade(R.metal, -0.35))), "rgba(0,0,0,0.55)");
        line(g, [[p[0] - 20, p[1] - 6], [p[0] + 20, p[1] - 6]], "rgba(0,0,0,0.3)", 1.5);
      }
      // pincers
      for (const s of [-1, 1]) {
        const snap = b.state === "pincer" ? Math.abs(Math.sin(t * 14)) : 0.3;
        const a0 = P(36, s * 14, 30), a1 = P(62, s * 32, 34), tip1 = P(92, s * (24 - snap * 10), 34), tip2 = P(88, s * (44 + snap * 6), 34);
        limb(g, a0[0], a0[1], a1[0], a1[1], 10, R.metal);
        poly(g, [a1, tip1, P(70, s * 30, 34)], c(M.shade(R.metal, 0.1)), "rgba(0,0,0,0.5)");
        poly(g, [a1, tip2, P(70, s * 36, 34)], c(M.shade(R.metal, -0.1)), "rgba(0,0,0,0.5)");
      }
      const hp = P(50, 0, 32);
      if (Math.cos(fa - Math.PI / 4) > -0.6) { eye(g, hp[0] - 6, hp[1] - 4, 3, R.eye); eye(g, hp[0] + 6, hp[1] - 4, 3, R.eye); }
      if (!front) tail();
      damage(g, b, [P(-20, 0, 40), P(10, 10, 40), P(30, -10, 40), P(-30, 8, 34)], t);
      if (burrow > 0) g.restore();
    },

    /* ---------- 4. CRYO TITAN ---------- */
    cryo(g, b, t, R, d) {
      bigLegs(g, b, d, 22, -64, 66, 16, "#4a6a8a", "#cfe8f8", 16);
      const ty = Math.abs(Math.sin(b.walk)) * 3 * b.moving;
      const arms = (front) => {
        for (const s of [-1, 1]) {
          if ((s === (d.x >= 0 ? 1 : -1)) !== front) continue;
          const sx = s * 46, sy = -118 + ty;
          const hx = sx + d.x * 22 + s * 6, hy = sy + 30 + d.y * 16;
          limb(g, sx, sy, hx, hy, 14, "#8aaac8");
          const L = 34 * (0.55 + 0.45 * d.fore);
          limb(g, hx, hy, hx + d.x * L, hy + d.y * L, 13, "#d8ecf8", "butt");
          const tip = [hx + d.x * L, hy + d.y * L];
          glow(g, tip[0], tip[1], 20 + (b.charge || 0) * 30, "#7ae8ff", 0.9);
          ell(g, tip[0], tip[1], 5, 5, "#ffffff");
        }
      };
      arms(false);
      plate(g, [[-42, -130 + ty], [42, -130 + ty], [34, -84 + ty], [24, -62 + ty], [-24, -62 + ty], [-34, -84 + ty]], "#b8d4e8");
      plate(g, [[-30, -124 + ty], [30, -124 + ty], [24, -90 + ty], [-24, -90 + ty]], "#e0f0fa");
      const core = 0.75 + Math.sin(t * 4) * 0.25;
      glow(g, 0, -104 + ty, 40 * core, "#3ad8ff", 0.9);
      ball(g, 0, -104 + ty, 11, "#9ae8ff");
      ell(g, -3, -108 + ty, 4, 3, "#ffffff");
      // crystal spikes on shoulders
      for (const s of [-1, 1]) {
        for (let i = 0; i < 3; i++) {
          const bx = s * (36 + i * 8), by = -130 + ty + i * 4;
          poly(g, [[bx - 5, by], [bx + s * 4 - 1, by - 30 + i * 6], [bx + 5, by]], "rgba(200,240,255,0.95)", "rgba(80,160,210,0.8)", 1);
        }
        ell(g, s * 42, -126 + ty, 16, 11, vgrad(g, -137 + ty, -115 + ty, "#e8f6ff", "#6a8aa8"), "rgba(0,0,0,0.5)");
      }
      const hy = -142 + ty;
      poly(g, [[-12, hy + 8], [-13, hy - 6], [0, hy - 14], [13, hy - 6], [12, hy + 8], [0, hy + 12]], vgrad(g, hy - 14, hy + 12, "#f0f8ff", "#7a9ab8"), "rgba(0,0,0,0.5)");
      for (let i = -2; i <= 2; i++) poly(g, [[i * 5 - 2, hy - 10 + Math.abs(i) * 2], [i * 5, hy - 26 + Math.abs(i) * 5], [i * 5 + 2, hy - 10 + Math.abs(i) * 2]], "rgba(210,245,255,0.95)");
      if (d.y > -0.3) { eye(g, d.x * 4 - 4, hy, 2.4, "#3ae8ff"); eye(g, d.x * 4 + 4, hy, 2.4, "#3ae8ff"); }
      arms(true);
      damage(g, b, [[-20, -114 + ty], [22, -96 + ty], [10, -76 + ty], [-26, -86 + ty]], t);
    },

    /* ---------- 5. PROJECT OMEGA ---------- */
    omega(g, b, t, R, d) {
      const hover = -70 + Math.sin(t * 1.6) * 6;
      const pulse = 1 + Math.sin(t * 5) * 0.05 * (b.phase + 1);
      // tentacles
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * TAU + t * 0.2;
        let x = Math.cos(a) * 20, y = hover + 18 + Math.sin(a) * 6;
        g.strokeStyle = c(i % 2 ? R.dark : "#3a4a44");
        g.lineWidth = 5;
        g.lineCap = "round";
        g.beginPath();
        g.moveTo(x, y);
        for (let k = 1; k <= 6; k++) {
          x += Math.cos(a) * 8 + Math.sin(t * 3 + i + k) * 6;
          y += 10;
          g.lineTo(x, y);
        }
        g.stroke();
        glow(g, x, y, 8, R.accent, 0.6);
        ell(g, x, y, 3, 3, c(R.accent));
      }
      const ring = (front) => {
        for (let k = 0; k < 2; k++) {
          if (b.phase >= 3 && k === 1) continue;
          const rot = t * (k ? -0.8 : 0.6);
          const rx = 52 + k * 8, ry = 18 + k * 6;
          g.save();
          g.translate(0, hover);
          g.rotate(k ? 0.35 : -0.3);
          g.strokeStyle = c(k ? "#c8d0cc" : "#9aa49e");
          g.lineWidth = 6;
          g.beginPath();
          g.ellipse(0, 0, rx, ry, 0, front ? 0 : Math.PI, front ? Math.PI : TAU);
          g.stroke();
          for (let j = 0; j < 6; j++) {
            const aa = rot + (j / 6) * TAU;
            const s = Math.sin(aa);
            if ((s > 0) !== front) continue;
            ell(g, Math.cos(aa) * rx, s * ry, 4, 4, c(R.accent));
            glow(g, Math.cos(aa) * rx, s * ry, 8, R.accent, 0.7);
          }
          g.restore();
        }
      };
      ring(false);
      // core
      const r = 34 * pulse;
      const gr = g.createRadialGradient(-10, hover - 12, 4, 0, hover, r);
      gr.addColorStop(0, c("#d8ffb0"));
      gr.addColorStop(0.45, c("#5aff7a"));
      gr.addColorStop(1, c("#0e4a22"));
      glow(g, 0, hover, r * 2.2, R.eye, 0.6);
      ell(g, 0, hover, r, r * 0.95, gr, "rgba(0,0,0,0.6)", 2);
      g.strokeStyle = "rgba(10,60,30,0.6)";
      g.lineWidth = 1.5;
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * TAU + 0.3;
        g.beginPath();
        g.moveTo(Math.cos(a) * 8, hover + Math.sin(a) * 8);
        g.quadraticCurveTo(Math.cos(a + 0.4) * 22, hover + Math.sin(a + 0.4) * 22, Math.cos(a) * r * 0.9, hover + Math.sin(a) * r * 0.9);
        g.stroke();
      }
      // eyes
      const eyes = [[0, 0, 7], [-14, -10, 4], [14, -10, 4], [-10, 12, 3], [12, 12, 3]];
      for (const [ex, ey, er] of eyes) {
        ell(g, ex + d.x * 4, hover + ey + d.y * 3, er + 2, er + 2, "#0a1a10");
        eye(g, ex + d.x * 5, hover + ey + d.y * 4, er, b.phase >= 3 ? "#ff3a2a" : "#ffffff");
      }
      ring(true);
      damage(g, b, [[-20, hover - 10], [18, hover + 14], [0, hover - 26]], t);
    },

    /* ---------- 6. NEON OVERLORD ---------- */
    neon(g, b, t, R, d) {
      const hover = -60 + Math.sin(t * 2) * 5;
      // engines
      for (const s of [-1, 1]) {
        glow(g, s * 30, hover + 26, 28, R.accent2 || "#2af0ff", 0.8);
        ell(g, s * 30, hover + 24, 10, 4, "#0a0a12");
      }
      const body = [[-70, hover], [0, hover - 26], [70, hover], [40, hover + 22], [0, hover + 30], [-40, hover + 22]];
      poly(g, body, vgrad(g, hover - 26, hover + 30, c("#2a2a3a"), c("#08080c")), "#ff2ad4", 2.5);
      glow(g, -70, hover, 16, "#ff2ad4", 0.7);
      glow(g, 70, hover, 16, "#ff2ad4", 0.7);
      poly(g, [[-46, hover + 2], [0, hover - 16], [46, hover + 2], [0, hover + 18]], c("#14141e"), "#2af0ff", 1.5);
      for (let i = 0; i < 5; i++) {
        const x = -30 + i * 15;
        g.fillStyle = (Math.floor(t * 4) + i) % 3 ? "#2af0ff" : "#ff2ad4";
        g.fillRect(x - 3, hover + 4, 6, 3);
      }
      // side turrets
      for (const s of [-1, 1]) {
        const tx = s * 48, ty = hover - 6;
        ball(g, tx, ty, 7, R.metal);
        const L = 18 * (0.55 + 0.45 * d.fore);
        limb(g, tx, ty, tx + d.x * L, ty + d.y * L, 3.5, "#111", "butt");
      }
      // hologram face
      const flick = Math.random() < 0.04 ? 0.3 : 1;
      const hy = hover - 74;
      g.save();
      g.globalAlpha = 0.75 * flick;
      g.globalCompositeOperation = "lighter";
      const mask = [[-28, hy - 30], [28, hy - 30], [34, hy], [22, hy + 30], [0, hy + 40], [-22, hy + 30], [-34, hy]];
      poly(g, mask, M.rgba("#2af0ff", b.phase >= 2 ? 0.25 : 0.18), "#2af0ff", 1.5);
      for (let i = 0; i < 14; i++) line(g, [[-30, hy - 28 + i * 5], [30, hy - 28 + i * 5]], M.rgba("#2af0ff", 0.12), 1);
      const ex = d.x * 4;
      poly(g, [[-20 + ex, hy - 4], [-6 + ex, hy - 8], [-6 + ex, hy + 2]], "#ff2ad4");
      poly(g, [[20 + ex, hy - 4], [6 + ex, hy - 8], [6 + ex, hy + 2]], "#ff2ad4");
      glow(g, -12 + ex, hy - 3, 16, "#ff2ad4", 0.9);
      glow(g, 12 + ex, hy - 3, 16, "#ff2ad4", 0.9);
      line(g, [[-12, hy + 20], [0, hy + 16 + (b.state === "laugh" ? Math.sin(t * 30) * 4 : 0)], [12, hy + 20]], "#2af0ff", 2);
      g.restore();
      line(g, [[0, hover - 26], [0, hy + 40]], M.rgba("#2af0ff", 0.3), 6);
      damage(g, b, [[-30, hover], [26, hover + 10], [0, hover - 10]], t);
    },

    /* ---------- 7. SCRAP REAPER ---------- */
    reaper(g, b, t, R, d) {
      bigLegs(g, b, d, 14, -60, 66, 8, R.dark, R.metal, 16);
      const ty = Math.abs(Math.sin(b.walk)) * 3 * b.moving;
      // tattered scrap cloak
      for (let i = 0; i < 9; i++) {
        const x = -40 + i * 10, sway = Math.sin(t * 2 + i) * 4;
        poly(g, [[x, -130 + ty], [x + 10, -130 + ty], [x + 8 + sway, -60 + ty + (i % 3) * 8], [x + 2 + sway, -54 + ty + (i % 2) * 10]], c(i % 2 ? "#4a3226" : "#3a2a20"), "rgba(0,0,0,0.5)");
      }
      const scythes = (front) => {
        for (const s of [-1, 1]) {
          if ((s === (d.x >= 0 ? 1 : -1)) !== front) continue;
          const sx = s * 34, sy = -124 + ty;
          const swing = b.state === "sweep" ? Math.sin(Math.min(1, b.stateT / 0.5) * Math.PI) * 1.8 : 0;
          const a = d.ang + s * (1.1 - swing);
          const ex = sx + Math.cos(a) * 34, ey = sy + Math.sin(a) * 26 + 20;
          limb(g, sx, sy, ex, ey, 7, R.metal);
          const bx = ex + Math.cos(a) * 30, by = ey + Math.sin(a) * 22;
          limb(g, ex, ey, bx, by, 5, R.dark);
          // curved blade
          g.save();
          g.translate(bx, by);
          g.rotate(a + s * 1.6);
          g.beginPath();
          g.moveTo(0, 0);
          g.quadraticCurveTo(30, -10, 58, 14);
          g.quadraticCurveTo(28, 4, 0, 8);
          g.closePath();
          g.fillStyle = vgrad(g, -10, 14, c("#e8e0d0"), c("#6a5a48"));
          g.fill();
          g.strokeStyle = "rgba(0,0,0,0.6)";
          g.stroke();
          if (swing > 0.2) glow(g, 30, 6, 30, R.eye, 0.6);
          g.restore();
        }
      };
      scythes(false);
      // ribcage torso
      plate(g, [[-28, -134 + ty], [28, -134 + ty], [20, -84 + ty], [-20, -84 + ty]], "#2a1e16");
      glow(g, 0, -108 + ty, 24, R.eye, 0.8);
      ball(g, 0, -108 + ty, 7, R.eye);
      for (let i = 0; i < 5; i++) {
        const y = -128 + i * 9 + ty;
        g.strokeStyle = c(M.shade(R.metal, 0.2));
        g.lineWidth = 3.5;
        g.beginPath();
        g.moveTo(-3, y);
        g.quadraticCurveTo(-26 + i, y + 2, -18 + i * 2, y + 8);
        g.moveTo(3, y);
        g.quadraticCurveTo(26 - i, y + 2, 18 - i * 2, y + 8);
        g.stroke();
      }
      limb(g, 0, -134 + ty, 0, -84 + ty, 5, R.metal);
      // hooded skull
      const hy = -146 + ty;
      poly(g, [[-20, hy + 14], [-18, hy - 12], [0, hy - 24], [18, hy - 12], [20, hy + 14]], c("#2a1c14"), "rgba(0,0,0,0.6)");
      ball(g, d.x * 3, hy, 11, "#cfc6b4");
      if (d.y > -0.3) {
        ell(g, d.x * 4 - 5, hy - 1, 3.6, 3, "#0a0806");
        ell(g, d.x * 4 + 5, hy - 1, 3.6, 3, "#0a0806");
        eye(g, d.x * 4 - 5, hy - 1, 1.8, R.eye);
        eye(g, d.x * 4 + 5, hy - 1, 1.8, R.eye);
        for (let i = -2; i <= 2; i++) line(g, [[d.x * 4 + i * 2.5, hy + 6], [d.x * 4 + i * 2.5, hy + 10]], "#3a2e22", 1.2);
      }
      scythes(true);
      damage(g, b, [[-16, -120 + ty], [14, -98 + ty], [-6, -90 + ty]], t);
    },

    /* ---------- 8. WAR MACHINE ---------- */
    warmachine(g, b, t, R, d) {
      const fa = b.moveAng || b.face;
      const ca = Math.cos(fa), sa = Math.sin(fa);
      const P = (x, y, z) => { const wx = x * ca - y * sa, wy = x * sa + y * ca; return [wx - wy, (wx + wy) / 2 - z]; };
      const hl = 64, hw = 44;
      const face = (pts, col) => poly(g, pts, c(col), "rgba(0,0,0,0.5)");
      const box = (x0, x1, y0, y1, z0, z1, col) => {
        const fs = [
          [[x0, y1], [x1, y1]], [[x1, y0], [x1, y1]], [[x0, y0], [x0, y1]], [[x0, y0], [x1, y0]],
        ].map(([a, bb]) => [P(a[0], a[1], z0), P(bb[0], bb[1], z0), P(bb[0], bb[1], z1), P(a[0], a[1], z1)]);
        fs.sort((p, q) => (p[0][1] + p[2][1]) - (q[0][1] + q[2][1]));
        for (const f of fs) face(f, M.shade(col, -0.25));
        face([P(x0, y0, z1), P(x1, y0, z1), P(x1, y1, z1), P(x0, y1, z1)], M.shade(col, 0.12));
      };
      for (const s of [-1, 1]) {
        box(-hl, hl, s > 0 ? hw - 14 : -hw, s > 0 ? hw : -hw + 14, 0, 20, "#2a2a2a");
        const off = ((b.walk * 5) % 10 + 10) % 10;
        for (let x = -hl + off; x < hl; x += 10) line(g, [P(x, s * hw, 1), P(x, s * hw, 19)], "rgba(100,100,100,0.7)", 1.5);
      }
      box(-hl + 6, hl - 4, -hw + 12, hw - 12, 12, 40, R.metal);
      // missile pods
      for (const s of [-1, 1]) {
        box(-30, 10, s > 0 ? hw - 26 : -hw + 12, s > 0 ? hw - 12 : -hw + 26, 40, 56, R.dark);
        for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) {
          const p = P(-24 + i * 12, s * (hw - 19 + (j ? 3 : -3) * s * 0), 57);
          const loaded = (b.pods === undefined) || b.pods > i + j * 3;
          ell(g, p[0] + j * 6 - 3, p[1], 3, 2, loaded ? c("#ff3a2a") : "#111");
        }
      }
      // main turret
      const tz = -62;
      ell(g, 0, tz + 10, 34, 17, c(M.shade(R.metal, -0.25)), "rgba(0,0,0,0.5)");
      const back = b.recoil * 6;
      const barrels = () => {
        for (const s of [-1, 1]) {
          const ox = -d.y * s * 8, oy = d.x * s * 4;
          const L = 70 * (0.55 + 0.45 * d.fore);
          limb(g, ox + d.x * (10 - back), tz + oy + d.y * (8 - back), ox + d.x * (L - back), tz + oy + d.y * (L - back) * 0.9, 8, R.dark, "butt");
          ell(g, ox + d.x * (L - back), tz + oy + d.y * (L - back) * 0.9, 5, 5, "#111");
        }
        if (b.muzzle > 0) glow(g, d.x * 70, tz + d.y * 60, 50, "#ffb03a", b.muzzle);
      };
      if (d.y < 0) barrels();
      poly(g, [[-30, tz + 6], [-24, tz - 16], [24, tz - 16], [30, tz + 6], [20, tz + 18], [-20, tz + 18]], vgrad(g, tz - 16, tz + 18, c(M.shade(R.metal, 0.3)), c(M.shade(R.metal, -0.3))), "rgba(0,0,0,0.6)");
      for (let i = 0; i < 3; i++) line(g, [[-18, tz - 8 + i * 6], [18, tz - 8 + i * 6]], "rgba(0,0,0,0.3)", 1.2);
      if (d.y > -0.3) eye(g, d.x * 14, tz - 4, 3, R.eye);
      if (d.y >= 0) barrels();
      line(g, [[-20, tz - 16], [-26, tz - 56]], c(R.dark), 2);
      g.fillStyle = c("#c0392b");
      g.fillRect(-26, tz - 56, 14, 9);
      glow(g, 18, tz - 18, 10, "#ff2a1a", Math.floor(t * 3) % 2 ? 1 : 0.2);
      damage(g, b, [P(-30, 0, 44), P(20, 10, 44), P(40, -20, 30), [0, tz]], t);
    },

    /* ---------- 9. NEURAL DESTROYER ---------- */
    neural(g, b, t, R, d) {
      const hover = -84 + Math.sin(t * 1.3) * 6;
      const nodes = b.nodes || 5;
      const orbit = (front) => {
        for (let i = 0; i < nodes; i++) {
          const a = t * 0.9 + (i / nodes) * TAU;
          const s = Math.sin(a);
          if ((s > 0) !== front) continue;
          const x = Math.cos(a) * 90, y = hover + s * 36;
          line(g, [[0, hover], [x, y]], M.rgba(R.eye, 0.25), 2);
          ball(g, x, y, 10, R.metal);
          glow(g, x, y, 18, R.eye, 0.7);
          ell(g, x, y, 4, 4, c(R.eye));
        }
      };
      orbit(false);
      // data tendrils
      for (let i = 0; i < 8; i++) {
        const x0 = -36 + i * 10;
        for (let k = 0; k < 6; k++) {
          const y = hover + 40 + k * 10 + ((t * 40 + i * 13) % 10);
          ell(g, x0 + Math.sin(t + k + i) * 4, y, 1.6, 1.6, M.rgba(R.eye, 0.8 - k * 0.12));
        }
      }
      // brain dome
      const r = 52;
      glow(g, 0, hover, r * 2, R.eye, 0.4);
      const gr = g.createRadialGradient(-16, hover - 20, 6, 0, hover, r);
      gr.addColorStop(0, c("#5a7aa8"));
      gr.addColorStop(0.6, c("#1a2a48"));
      gr.addColorStop(1, c("#060a14"));
      ell(g, 0, hover, r, r * 0.86, gr, M.rgba(R.eye, 0.8), 2);
      g.save();
      g.beginPath();
      g.ellipse(0, hover, r - 2, r * 0.86 - 2, 0, 0, TAU);
      g.clip();
      g.strokeStyle = M.rgba(R.eye, 0.45 + Math.sin(t * 4) * 0.2);
      g.lineWidth = 1.6;
      for (let i = 0; i < 9; i++) {
        g.beginPath();
        let x = -r, y = hover - r + i * 12;
        g.moveTo(x, y);
        for (let k = 0; k < 8; k++) {
          x += 14;
          y += Math.sin(k * 1.7 + i) * 8;
          g.lineTo(x, y);
        }
        g.stroke();
      }
      g.restore();
      // central eye
      const ex = d.x * 14, ey = hover + 10 + d.y * 8;
      ell(g, ex, ey, 18, 12, "#e8eef8", "rgba(0,0,0,0.6)", 2);
      const iris = b.phase >= 3 ? "#ff3a3a" : R.eye;
      ell(g, ex + d.x * 4, ey + d.y * 2, 8, 8, c(iris));
      ell(g, ex + d.x * 5, ey + d.y * 2.5, 3.5, 3.5, "#000");
      glow(g, ex, ey, 24 + (b.charge || 0) * 30, iris, 0.6);
      orbit(true);
      damage(g, b, [[-30, hover - 10], [24, hover - 24], [10, hover + 20]], t);
    },

    /* ---------- 10. THE ARCHITECT ---------- */
    architect(g, b, t, R, d) {
      const ph = b.phase;
      const hover = -100 + Math.sin(t * 1.1) * 6;
      const unstable = ph >= 3 ? 1 : 0;
      const coreCol = ph >= 3 ? "#ff3af0" : ph >= 2 ? "#ffd23a" : "#ffffff";
      // pedestal of light
      g.save();
      g.globalCompositeOperation = "lighter";
      const pg = g.createLinearGradient(0, hover, 0, 0);
      pg.addColorStop(0, M.rgba(R.accent, 0.0));
      pg.addColorStop(1, M.rgba(R.accent, 0.35));
      poly(g, [[-20, hover + 30], [20, hover + 30], [46, 0], [-46, 0]], pg);
      g.restore();
      // blade wings
      const blades = ph >= 2 ? 6 : 4;
      for (let i = 0; i < blades; i++) {
        const a = t * (ph >= 2 ? 0.7 : 0.35) + (i / blades) * TAU;
        const r0 = 50, r1 = 120 + (ph >= 2 ? 20 : 0);
        const x0 = Math.cos(a) * r0, y0 = hover + Math.sin(a) * r0 * 0.5;
        const x1 = Math.cos(a) * r1, y1 = hover + Math.sin(a) * r1 * 0.5 - 10;
        const nx = -Math.sin(a) * 10, ny = Math.cos(a) * 5;
        poly(g, [[x0 + nx, y0 + ny], [x1, y1], [x0 - nx, y0 - ny]], vgrad(g, Math.min(y0, y1) - 10, Math.max(y0, y1) + 10, c("#3a2a4a"), c("#0e0814")), R.accent, 1.5);
        glow(g, x1, y1, 12, R.accent2 || "#ffd23a", 0.7);
      }
      // rings
      const rings = ph >= 2 ? 2 : 3;
      for (let k = 0; k < rings; k++) {
        g.save();
        g.translate(0, hover);
        g.rotate(t * (0.4 + k * 0.25) * (k % 2 ? -1 : 1));
        g.scale(1, 0.45 + k * 0.15);
        g.strokeStyle = c(k % 2 ? "#ffd23a" : "#b84aff");
        g.lineWidth = 4;
        g.beginPath();
        if (ph >= 2) {
          for (let s = 0; s < 3; s++) { g.moveTo(Math.cos(s * 2.1) * (60 + k * 14), Math.sin(s * 2.1) * (60 + k * 14)); g.arc(0, 0, 60 + k * 14, s * 2.1, s * 2.1 + 1.4); }
        } else g.arc(0, 0, 60 + k * 14, 0, TAU);
        g.stroke();
        g.restore();
      }
      // humanoid crown form appears from phase 2
      if (ph >= 2) {
        plate(g, [[-22, hover - 10], [22, hover - 10], [14, hover + 40], [-14, hover + 40]], "#2a1e36");
        for (let i = -3; i <= 3; i++) {
          poly(g, [[i * 7 - 3, hover - 52], [i * 7, hover - 80 + Math.abs(i) * 7], [i * 7 + 3, hover - 52]], c("#ffd23a"), "rgba(0,0,0,0.5)");
        }
        ball(g, 0, hover - 42, 12, "#3a2a4a");
        if (d.y > -0.3) { eye(g, d.x * 4 - 4, hover - 42, 2.4, coreCol); eye(g, d.x * 4 + 4, hover - 42, 2.4, coreCol); }
      }
      // core
      const cr = 22 + Math.sin(t * 6) * 3 + unstable * Math.random() * 6;
      glow(g, 0, hover, cr * 4, coreCol, 0.9);
      glow(g, 0, hover, cr * 2, "#ffffff", 0.8);
      ell(g, 0, hover, cr * 0.6, cr * 0.6, "#ffffff");
      if (unstable) {
        for (let i = 0; i < 4; i++) {
          const a = Math.random() * TAU;
          line(g, [[0, hover], [Math.cos(a) * 60, hover + Math.sin(a) * 40]], M.rgba(coreCol, 0.7), 1.5);
        }
      }
    },
  };

  A.boss = function (g, b, t, R) {
    const d = M.screenDir(b.face);
    A.setFlash(b.flash);
    g.save();
    if (b.dying > 0) {
      g.translate((Math.random() - 0.5) * 6, (Math.random() - 0.5) * 4);
    }
    if (b.scale && b.scale !== 1) g.scale(b.scale, b.scale);
    if (b.teleport > 0) g.globalAlpha = Math.max(0.05, 1 - b.teleport);
    B[b.kind](g, b, t, R, d);
    g.restore();
    A.setFlash(0);
  };
})(window.MVM);
