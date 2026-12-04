/*
 * Procedural art, part 2: the fifteen robot types. Each robot is drawn around its feet at
 * (0, 0) and takes its paint job from the stage (R = stage.robot), so the same model looks
 * different in the snow, the desert or the neon district.
 */
(function (M) {
  "use strict";
  const A = M.Art;
  const { c, plate, ell, ball, limb, joint, glow, eye, rivets, poly, vgrad, line } = A;
  const TAU = M.TAU;

  // Biped legs with a walk cycle.
  function legs(g, e, d, hipW, hipY, len, w, col, jointCol, stride = 7) {
    const m = M.screenDir(e.moveAng || e.face);
    for (let i = 0; i < 2; i++) {
      const ph = e.walk + i * Math.PI;
      const sw = Math.sin(ph) * stride * e.moving;
      const lift = Math.max(0, Math.cos(ph)) * 3 * e.moving;
      const hx = (i ? hipW : -hipW) * (0.6 + 0.4 * Math.abs(d.y));
      const fx = hx * 1.15 + m.x * sw, fy = m.y * sw * 0.5 - lift;
      joint(g, hx, hipY, fx, fy - 2, len, d.x >= 0 ? 0.7 : -0.7, w, w * 0.85, col, jointCol);
      ell(g, fx, fy - 1, w * 0.85, w * 0.45, c(M.shade(col, -0.3)));
    }
  }
  // A gun barrel pointing along the screen aim direction, from (x, y).
  function barrel(g, x, y, d, len, w, col, tipCol) {
    const L = len * (0.55 + 0.45 * d.fore);
    limb(g, x, y, x + d.x * L, y + d.y * L, w, col, "butt");
    if (tipCol) ell(g, x + d.x * L, y + d.y * L, w * 0.45, w * 0.45, c(tipCol));
    return [x + d.x * L, y + d.y * L];
  }
  function head(g, x, y, r, base, eyeCol, d, kind = "visor") {
    ball(g, x, y, r, base);
    if (d.y < -0.25) return; // facing away
    const ex = x + d.x * r * 0.45, ey = y + Math.max(0, d.y) * r * 0.25;
    if (kind === "visor") {
      ell(g, ex, ey, r * 0.75, r * 0.28, "#0b0b0e");
      glow(g, ex + d.x * 2, ey, r * 2.2, eyeCol, 0.7);
      ell(g, ex + d.x * 2, ey, r * 0.35, r * 0.18, eyeCol);
    } else if (kind === "two") {
      eye(g, ex - r * 0.32, ey, r * 0.17, eyeCol);
      eye(g, ex + r * 0.32, ey, r * 0.17, eyeCol);
    } else {
      eye(g, ex, ey, r * 0.3, eyeCol);
    }
  }

  const R_DRAW = {
    /* 1. Scout Drone: a hovering disc with four rotors and a camera eye */
    scout(g, e, t, R, d) {
      const tilt = d.x * 0.15;
      g.rotate(tilt);
      for (const [x, y] of [[-14, -4], [14, -4], [-9, 4], [9, 4]]) {
        limb(g, 0, 0, x, y, 2.2, R.dark);
        ell(g, x, y - 1, 6.5, 2, "rgba(220,230,240," + (0.25 + Math.abs(Math.sin(t * 50 + x)) * 0.2) + ")");
        ell(g, x, y - 1, 1.4, 1.4, c(R.dark));
      }
      ell(g, 0, 2, 11, 6, vgrad(g, -4, 8, c(M.shade(R.metal, 0.4)), c(M.shade(R.metal, -0.35))), "rgba(0,0,0,0.6)");
      ell(g, 0, -1, 8, 4, c(M.shade(R.metal, 0.2)));
      line(g, [[0, -4], [-3, -12]], c(R.dark), 1);
      eye(g, -3, -12, 1.2, R.accent);
      const ex = d.x * 5, ey = 3 + Math.max(0, d.y) * 2;
      ell(g, ex, ey, 3.6, 3, "#0a0a0c");
      eye(g, ex, ey, 2, R.eye);
    },
    /* 2. Security Bot: stocky patrol robot with dome head, siren and stun baton */
    security(g, e, t, R, d) {
      legs(g, e, d, 4.5, -14, 15, 5.4, R.dark, R.metal, 6);
      const ty = Math.abs(Math.sin(e.walk)) * 1.5 * e.moving;
      const swing = e.attackT > 0 ? Math.sin((1 - e.attackT / 0.35) * Math.PI) * 1.4 : 0;
      const armSide = d.x >= 0 ? 1 : -1;
      const drawBaton = () => {
        const a = d.ang - armSide * (0.9 - swing * 1.6);
        const sx = armSide * 9, sy = -30 + ty;
        const hx = sx + Math.cos(a) * 9, hy = sy + Math.sin(a) * 9;
        limb(g, sx, sy, hx, hy, 4.5, R.metal);
        limb(g, hx, hy, hx + Math.cos(a) * 14, hy + Math.sin(a) * 14, 2.6, "#222");
        glow(g, hx + Math.cos(a) * 14, hy + Math.sin(a) * 14, 8 + swing * 8, "#7ad8ff", 0.8);
      };
      if (d.y < 0) drawBaton();
      plate(g, [[-9, -34 + ty], [9, -34 + ty], [8, -16 + ty], [-8, -16 + ty]], R.metal);
      g.fillStyle = c(R.accent);
      g.fillRect(-8, -25 + ty, 16, 2.5);
      rivets(g, [[-6, -31 + ty], [6, -31 + ty], [-6, -19 + ty], [6, -19 + ty]]);
      limb(g, -armSide * 9, -30 + ty, -armSide * 11, -19 + ty, 4.5, R.metal);
      head(g, 0, -40 + ty, 7, R.metal, R.eye, d, "visor");
      const blink = Math.floor(t * 6) % 2;
      glow(g, -2, -48 + ty, 6, blink ? "#ff2a2a" : "#2a6aff", 0.9);
      ell(g, -2, -47.5 + ty, 2.4, 1.6, blink ? "#ff4a4a" : "#4a8aff");
      if (d.y >= 0) drawBaton();
    },
    /* 3. Assault Bot: tall soldier robot with an integrated rifle arm */
    assault(g, e, t, R, d) {
      legs(g, e, d, 5, -18, 19, 5.4, R.dark, R.metal, 8);
      const ty = Math.abs(Math.sin(e.walk)) * 1.5 * e.moving;
      const gunSide = d.x >= 0 ? 1 : -1;
      const drawGun = () => {
        const sx = gunSide * 10, sy = -35 + ty;
        const back = e.recoil * 3;
        limb(g, sx, sy, sx + d.x * (8 - back), sy + d.y * (8 - back), 5, R.metal);
        barrel(g, sx + d.x * (8 - back), sy + d.y * (8 - back), d, 18, 4.2, "#22262c", R.eye);
        if (e.muzzle > 0) glow(g, sx + d.x * 22, sy + d.y * 22, 14, R.eye, e.muzzle);
      };
      if (d.y < 0) drawGun();
      if (d.y < -0.2) plate(g, [[-7, -40 + ty], [7, -40 + ty], [6, -26 + ty], [-6, -26 + ty]], R.dark);
      plate(g, [[-11, -40 + ty], [11, -40 + ty], [9, -28 + ty], [6, -20 + ty], [-6, -20 + ty], [-9, -28 + ty]], R.metal);
      plate(g, [[-6 + d.x * 2, -38 + ty], [6 + d.x * 2, -38 + ty], [4 + d.x * 2, -29 + ty], [-4 + d.x * 2, -29 + ty]], M.shade(R.metal, 0.12));
      glow(g, d.x * 2, -33 + ty, 6, R.eye, 0.6);
      limb(g, -gunSide * 11, -37 + ty, -gunSide * 13, -24 + ty, 4.6, R.metal);
      ell(g, -gunSide * 11, -38 + ty, 4.5, 3.6, c(M.shade(R.metal, 0.1)), "rgba(0,0,0,0.5)");
      head(g, d.x * 1.5, -46 + ty, 6, R.metal, R.eye, d, "two");
      limb(g, 3, -51 + ty, 5, -56 + ty, 1.2, R.dark);
      if (d.y >= 0) drawGun();
    },
    /* 4. Heavy Bot: hulking armored brute with a scatter cannon */
    heavy(g, e, t, R, d) {
      legs(g, e, d, 8, -18, 18, 8.5, R.dark, R.metal, 5);
      const ty = Math.abs(Math.sin(e.walk)) * 2 * e.moving;
      const gunSide = d.x >= 0 ? 1 : -1;
      const drawCannon = () => {
        const sx = gunSide * 17, sy = -36 + ty;
        ball(g, sx, sy, 6, R.metal);
        const tip = barrel(g, sx + d.x * 3, sy + d.y * 3, d, 20, 9, R.dark, "#111");
        if (e.muzzle > 0) glow(g, tip[0], tip[1], 20, R.accent, e.muzzle);
      };
      if (d.y < 0) drawCannon();
      plate(g, [[-16, -50 + ty], [16, -50 + ty], [14, -30 + ty], [10, -18 + ty], [-10, -18 + ty], [-14, -30 + ty]], R.metal);
      plate(g, [[-10, -46 + ty], [10, -46 + ty], [8, -32 + ty], [-8, -32 + ty]], M.shade(R.metal, -0.1));
      for (let i = 0; i < 3; i++) limb(g, -7, -42 + i * 4 + ty, 7, -42 + i * 4 + ty, 1.2, "rgba(0,0,0,0.4)");
      glow(g, 0, -26 + ty, 10, R.eye, 0.6);
      ell(g, 0, -26 + ty, 4, 2.5, c(R.eye));
      for (const sx of [-17, 17]) ell(g, sx, -47 + ty, 8, 6, vgrad(g, -53 + ty, -41 + ty, c(M.shade(R.metal, 0.35)), c(M.shade(R.metal, -0.3))), "rgba(0,0,0,0.5)");
      limb(g, -gunSide * 17, -42 + ty, -gunSide * 19, -24 + ty, 7, R.metal);
      ball(g, -gunSide * 19, -22 + ty, 6, R.dark);
      ball(g, 0, -53 + ty, 6.5, R.metal);
      if (d.y > -0.25) {
        ell(g, d.x * 3, -53 + ty, 5, 2, "#0a0a0a");
        glow(g, d.x * 3, -53 + ty, 9, R.eye, 0.8);
        ell(g, d.x * 3, -53 + ty, 2.5, 1.2, c(R.eye));
      }
      rivets(g, [[-12, -48 + ty], [12, -48 + ty], [-12, -34 + ty], [12, -34 + ty]], 1.2);
    },
    /* 5. Sniper Bot: spindly tripod with a long rail rifle and a single huge lens */
    sniper(g, e, t, R, d) {
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * TAU + 0.5;
        const fx = Math.cos(a) * 11 + Math.sin(e.walk + i * 2) * 3 * e.moving, fy = Math.sin(a) * 5;
        joint(g, 0, -26, fx, fy, 30, i === 1 ? -0.5 : 0.5, 2.8, 2.4, R.dark, R.metal);
      }
      ball(g, 0, -28, 8, R.metal);
      const gx = 0, gy = -34;
      const L = 38 * (0.55 + 0.45 * d.fore);
      limb(g, gx - d.x * 8, gy - d.y * 8, gx + d.x * L, gy + d.y * L, 3, R.dark, "butt");
      limb(g, gx, gy - 3, gx + d.x * L * 0.4, gy + d.y * L * 0.4 - 3, 4, "#1a1a1a", "butt");
      if (e.state === "aim") {
        glow(g, gx + d.x * L, gy + d.y * L, 10 + e.charge * 10, R.eye, 0.5 + e.charge * 0.5);
      }
      ell(g, d.x * 3, -38, 6.5, 6, c(M.shade(R.metal, -0.2)), "rgba(0,0,0,0.6)");
      if (d.y > -0.3) eye(g, d.x * 4.5, -38 + d.y, 3.4, R.eye);
    },
    /* 6. Rocket Bot: squat walker with twin shoulder rocket pods */
    rocket(g, e, t, R, d) {
      legs(g, e, d, 6, -14, 15, 6.5, R.dark, R.metal, 6);
      const ty = Math.abs(Math.sin(e.walk)) * 1.5 * e.moving;
      plate(g, [[-11, -32 + ty], [11, -32 + ty], [9, -14 + ty], [-9, -14 + ty]], R.metal);
      ell(g, d.x * 2, -24 + ty, 6, 2.2, "#0a0a0a");
      glow(g, d.x * 2, -24 + ty, 8, R.eye, 0.8);
      ell(g, d.x * 2, -24 + ty, 3.5, 1.2, c(R.eye));
      for (const s of [-1, 1]) {
        const px = s * 13, py = -36 + ty;
        plate(g, [[px - 6, py - 7], [px + 6, py - 7], [px + 6, py + 5], [px - 6, py + 5]], M.shade(R.metal, -0.15));
        for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
          const loaded = e.ammo === undefined || (i * 2 + j) < e.ammo + 2;
          ell(g, px - 2.5 + i * 5, py - 3 + j * 5, 2, 2, loaded ? c(R.accent) : "#111");
        }
      }
      if (e.state === "aim") glow(g, 0, -36 + ty, 18 * e.charge, R.accent, 0.8);
    },
    /* 7. Swarm Drone: insect-like micro drone with buzzing wings */
    swarm(g, e, t, R, d) {
      const flap = Math.sin(t * 70 + e.seed) * 0.5 + 0.5;
      for (const s of [-1, 1]) {
        g.save();
        g.translate(s * 3, -2);
        g.rotate(s * (0.4 + flap * 0.5));
        ell(g, s * 6, 0, 7, 2.6, "rgba(200,230,255,0.35)", "rgba(255,255,255,0.25)");
        g.restore();
      }
      ell(g, 0, 0, 5.5, 4, vgrad(g, -4, 4, c(M.shade(R.metal, 0.3)), c(R.dark)), "rgba(0,0,0,0.5)");
      poly(g, [[-d.x * 4, -d.y * 2 - 1], [-d.x * 10, -d.y * 5 + 1], [-d.x * 4, -d.y * 2 + 2]], c(R.dark));
      eye(g, d.x * 3, d.y * 1.5 - 1, 1.6, R.eye);
    },
    /* 8. Shield Bot: carries a frontal energy shield that blocks shots */
    shield(g, e, t, R, d) {
      legs(g, e, d, 5.5, -15, 16, 6, R.dark, R.metal, 6);
      const ty = Math.abs(Math.sin(e.walk)) * 1.5 * e.moving;
      const drawShield = () => {
        if (e.shieldDown > 0) return;
        const a = d.ang;
        const cx = d.x * 16, cy = -24 + ty + d.y * 10;
        const pulse = 0.75 + Math.sin(t * 8) * 0.1 + (e.shieldHit || 0) * 0.6;
        g.save();
        g.translate(cx, cy);
        g.rotate(a);
        g.scale(0.4 + 0.6 * Math.abs(d.y) * 0.4 + 0.25, 1);
        g.globalCompositeOperation = "lighter";
        const gr = g.createLinearGradient(-6, 0, 6, 0);
        gr.addColorStop(0, M.rgba(R.accent, 0.05));
        gr.addColorStop(1, M.rgba(R.accent, 0.55 * pulse));
        g.beginPath();
        g.ellipse(0, 0, 8, 24, 0, -Math.PI / 2, Math.PI / 2);
        g.fillStyle = gr;
        g.fill();
        g.strokeStyle = M.rgba("#ffffff", 0.6 * pulse);
        g.lineWidth = 1.5;
        g.stroke();
        for (let i = -2; i <= 2; i++) line(g, [[0, i * 8], [6, i * 8]], M.rgba(R.accent, 0.5 * pulse), 1);
        g.globalCompositeOperation = "source-over";
        g.restore();
      };
      if (d.y < 0) drawShield();
      plate(g, [[-11, -36 + ty], [11, -36 + ty], [9, -16 + ty], [-9, -16 + ty]], R.metal);
      ell(g, 0, -27 + ty, 5, 5, c(R.dark));
      glow(g, 0, -27 + ty, 10, R.accent, 0.7);
      ell(g, 0, -27 + ty, 2.5, 2.5, c(R.accent));
      for (const s of [-1, 1]) limb(g, s * 11, -33 + ty, s * 13 + d.x * 4, -22 + ty, 4.5, R.metal);
      head(g, 0, -41 + ty, 6, R.metal, R.eye, d, "visor");
      if (d.y >= 0) drawShield();
    },
    /* 9. Hunter Bot: forward-leaning raptor robot with blade arms and a tail */
    hunter(g, e, t, R, d) {
      const lean = d.x * 6;
      const run = e.moving;
      const tailX = -d.x * 18, tailY = -18 - d.y * 6;
      limb(g, lean * 0.3, -20, tailX, tailY + Math.sin(t * 8) * 2, 4, R.dark);
      limb(g, tailX, tailY + Math.sin(t * 8) * 2, tailX * 1.4, tailY + 4, 2.5, R.dark);
      legs(g, e, d, 4, -17, 19, 5, R.dark, R.metal, 11);
      plate(g, [[lean - 9, -32], [lean + 9, -32], [lean * 0.5 + 7, -17], [lean * 0.5 - 7, -17]], R.metal);
      for (const s of [-1, 1]) {
        const sx = lean + s * 8, sy = -29;
        const slash = e.attackT > 0 ? 1 : 0;
        const a = d.ang + s * (0.5 - slash * 0.4);
        const ex = sx + Math.cos(a) * 8, ey = sy + Math.sin(a) * 6;
        limb(g, sx, sy, ex, ey, 3.5, R.metal);
        poly(g, [[ex, ey - 1.5], [ex + Math.cos(a) * 14, ey + Math.sin(a) * 10], [ex, ey + 1.5]], c("#d8e0e8"), "rgba(0,0,0,0.4)");
        if (slash) glow(g, ex + Math.cos(a) * 8, ey + Math.sin(a) * 6, 12, R.eye, 0.8);
      }
      const hx = lean * 1.6 + d.x * 4, hy = -36 + d.y * 3;
      poly(g, [[hx - 6, hy - 3], [hx + 6 + d.x * 6, hy - 1], [hx + 4, hy + 4], [hx - 5, hy + 3]], c(M.shade(R.metal, 0.15)), "rgba(0,0,0,0.5)");
      if (d.y > -0.3) {
        glow(g, hx + d.x * 4, hy, 9, R.eye, 0.9);
        line(g, [[hx - 2 + d.x * 2, hy], [hx + 3 + d.x * 4, hy]], c(R.eye), 1.8);
      }
      if (e.state === "windup") glow(g, 0, -24, 26, R.eye, 0.4 + Math.sin(t * 40) * 0.2);
    },
    /* 10. Exploder Bot: a walking bomb that flashes faster as it primes */
    exploder(g, e, t, R, d) {
      legs(g, e, d, 5, -10, 12, 3.4, R.dark, R.metal, 9);
      const primed = e.state === "prime";
      const blink = primed ? Math.sin(t * 40) > 0 : Math.sin(t * 6) > 0.6;
      const sw = primed ? 1 + Math.sin(t * 40) * 0.06 : 1;
      g.save();
      g.translate(0, -19);
      g.scale(sw, sw);
      ball(g, 0, 0, 11, primed ? "#a8321a" : R.metal);
      g.save();
      g.beginPath();
      g.arc(0, 0, 10.5, 0, TAU);
      g.clip();
      for (let i = -3; i <= 3; i++) poly(g, [[i * 6 - 3, 4], [i * 6, 4], [i * 6 + 4, 9], [i * 6 + 1, 9]], c("#1a1a1a"));
      g.fillStyle = c("#e0b420");
      g.globalCompositeOperation = "destination-over";
      g.fillRect(-12, 4, 24, 5);
      g.restore();
      ell(g, 0, -1, 4.5, 4.5, "#111");
      glow(g, 0, -1, primed ? 26 : 12, blink ? "#ff3a1a" : R.eye, blink ? 1 : 0.4);
      ell(g, 0, -1, 2.6, 2.6, blink ? "#ffd0a0" : c(R.eye));
      line(g, [[3, -10], [6, -16]], c(R.dark), 1.5);
      if (blink) glow(g, 6, -16, 8, "#ff3a1a", 1);
      g.restore();
    },
    /* 11. Turret Bot: stationary tripod turret with twin barrels, unfolds on arrival */
    turret(g, e, t, R, d) {
      const dep = Math.min(1, e.deploy || 0);
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * TAU + 0.3;
        const fx = Math.cos(a) * (6 + 12 * dep), fy = Math.sin(a) * (3 + 6 * dep);
        joint(g, 0, -12, fx, fy, 18, 0.6, 3.4, 3, R.dark, R.metal);
      }
      A.cyl(g, 0, 0, 10, 10, 6, R.dark);
      const hy = -14 - 8 * dep;
      ell(g, 0, hy + 4, 12, 6, c(M.shade(R.metal, -0.2)), "rgba(0,0,0,0.5)");
      const recoil = e.recoil * 3;
      if (d.y < 0) for (const s of [-1, 1]) barrel(g, -d.y * s * 4 - d.x * recoil, hy + d.x * s * 2 - d.y * recoil, d, 20 * dep + 4, 3.2, "#222", "#000");
      ball(g, 0, hy, 9, R.metal);
      if (d.y > -0.3) eye(g, d.x * 5, hy + d.y * 2, 2.4, R.eye);
      if (d.y >= 0) for (const s of [-1, 1]) barrel(g, -d.y * s * 4 - d.x * recoil, hy + d.x * s * 2 - d.y * recoil, d, 20 * dep + 4, 3.2, "#222", "#000");
      if (e.muzzle > 0) glow(g, d.x * 24, hy + d.y * 20, 16, R.eye, e.muzzle);
    },
    /* 12. Laser Bot: walker carrying a heavy lens cannon with cooling fins */
    laser(g, e, t, R, d) {
      legs(g, e, d, 6, -15, 16, 6, R.dark, R.metal, 6);
      const ty = Math.abs(Math.sin(e.walk)) * 1.5 * e.moving;
      const drawLens = () => {
        const cx = d.x * 12, cy = -30 + ty + d.y * 6;
        ell(g, cx, cy, 9, 9, c(R.dark), "rgba(0,0,0,0.6)");
        ell(g, cx + d.x * 2, cy + d.y * 1.5, 6.5, 6.5, "#0a0a0c");
        const ch = e.state === "charge" ? e.charge : e.state === "fire" ? 1 : 0.2;
        glow(g, cx + d.x * 3, cy + d.y * 2, 10 + ch * 26, R.eye, 0.5 + ch * 0.5);
        ell(g, cx + d.x * 3, cy + d.y * 2, 2 + ch * 3, 2 + ch * 3, ch > 0.5 ? "#ffffff" : c(R.eye));
      };
      if (d.y < 0) drawLens();
      plate(g, [[-11, -38 + ty], [11, -38 + ty], [9, -16 + ty], [-9, -16 + ty]], R.metal);
      for (let i = 0; i < 4; i++) {
        const y = -36 + i * 4 + ty;
        poly(g, [[-15, y], [-11, y], [-11, y + 2], [-15, y + 2.5]], c(R.accent));
        poly(g, [[15, y], [11, y], [11, y + 2], [15, y + 2.5]], c(R.accent));
      }
      head(g, -d.x * 2, -42 + ty, 5, R.metal, R.eye, d, "single");
      if (d.y >= 0) drawLens();
    },
    /* 13. Spider Bot: six-legged skittering machine with a cluster of eyes */
    spider(g, e, t, R, d) {
      const air = e.leapZ || 0;
      g.translate(0, -air);
      const body = () => {
        ell(g, 0, -14, 14, 9, vgrad(g, -23, -5, c(M.shade(R.metal, 0.35)), c(M.shade(R.metal, -0.4))), "rgba(0,0,0,0.6)");
        ell(g, -d.x * 8, -16 - d.y * 4, 9, 7, vgrad(g, -23, -9, c(M.shade(R.dark, 0.3)), c(R.dark)), "rgba(0,0,0,0.5)");
        const hx = d.x * 10, hy = -14 + d.y * 4;
        ell(g, hx, hy, 6, 4.5, c(M.shade(R.metal, -0.1)), "rgba(0,0,0,0.5)");
        if (d.y > -0.4) for (let i = 0; i < 4; i++) eye(g, hx - 3 + (i % 2) * 6 + d.x, hy - 1 + Math.floor(i / 2) * 2.5, i < 2 ? 1.2 : 0.8, R.eye);
      };
      for (let i = 0; i < 6; i++) {
        const s = i < 3 ? -1 : 1;
        const k = i % 3;
        const ph = e.walk * 1.4 + (i % 2) * Math.PI;
        const reach = Math.sin(ph) * 4 * e.moving;
        const fx = s * (16 + k * 2), fy = -6 + k * 6 + reach;
        const lift = Math.max(0, Math.cos(ph)) * 4 * e.moving;
        const kx = s * (12 + k), ky = -26 + k * 3;
        limb(g, s * 5, -14 + (k - 1) * 3, kx, ky - lift, 2.6, R.dark);
        limb(g, kx, ky - lift, fx, fy + air - lift * 0.5, 2, R.metal);
      }
      body();
    },
    /* 14. Tank Bot: tracked tank with a rotating cannon turret */
    tank(g, e, t, R, d) {
      const fa = e.moveAng || e.face;
      const ca = Math.cos(fa), sa = Math.sin(fa);
      // hull drawn as a rotated box in world space, projected
      const P = (x, y, z) => { const wx = x * ca - y * sa, wy = x * sa + y * ca; return [wx - wy, (wx + wy) / 2 - z]; };
      const hl = 24, hw = 17;
      const face = (pts, col) => poly(g, pts, c(col), "rgba(0,0,0,0.5)");
      // tracks
      for (const s of [-1, 1]) {
        const y0 = s * hw, y1 = s * (hw - 6);
        const q = [P(-hl, y0, 0), P(hl, y0, 0), P(hl, y0, 9), P(-hl, y0, 9)];
        face(q, "#1c1c1c");
        const q2 = [P(-hl, y0, 9), P(hl, y0, 9), P(hl, y1, 9), P(-hl, y1, 9)];
        face(q2, "#2c2c2c");
        const off = ((e.walk * 3) % 6 + 6) % 6;
        for (let x = -hl + off; x < hl; x += 6) line(g, [P(x, y0, 0.5), P(x, y0, 8.5)], "rgba(90,90,90,0.8)", 1);
      }
      // hull
      const top = [P(-hl + 2, -hw + 5, 16), P(hl, -hw + 5, 14), P(hl, hw - 5, 14), P(-hl + 2, hw - 5, 16)];
      const sides = [
        [P(-hl + 2, hw - 5, 6), P(hl, hw - 5, 6), P(hl, hw - 5, 14), P(-hl + 2, hw - 5, 16)],
        [P(hl, -hw + 5, 6), P(hl, hw - 5, 6), P(hl, hw - 5, 14), P(hl, -hw + 5, 14)],
        [P(-hl + 2, -hw + 5, 6), P(-hl + 2, hw - 5, 6), P(-hl + 2, hw - 5, 16), P(-hl + 2, -hw + 5, 16)],
        [P(-hl + 2, -hw + 5, 6), P(hl, -hw + 5, 6), P(hl, -hw + 5, 14), P(-hl + 2, -hw + 5, 16)],
      ];
      sides.sort((a, b) => (a[0][1] + a[2][1]) - (b[0][1] + b[2][1]));
      for (const s of sides) face(s, M.shade(R.metal, -0.25));
      face(top, M.shade(R.metal, 0.1));
      // turret
      const tz = -22;
      ell(g, 0, tz + 3, 13, 7, c(M.shade(R.metal, -0.3)), "rgba(0,0,0,0.5)");
      const back = e.recoil * 4;
      const drawBarrel = () => {
        const tip = barrel(g, d.x * (6 - back), tz + d.y * (4 - back), d, 30, 5.5, R.dark, "#111");
        if (e.muzzle > 0) glow(g, tip[0], tip[1], 24, R.accent, e.muzzle);
      };
      if (d.y < 0) drawBarrel();
      ball(g, 0, tz, 10.5, R.metal);
      ell(g, -2, tz - 4, 4, 2, c(M.shade(R.metal, 0.4)));
      if (d.y > -0.3) eye(g, d.x * 6, tz + 1 + d.y * 2, 1.8, R.eye);
      if (d.y >= 0) drawBarrel();
      line(g, [[-6, tz - 8], [-8, tz - 22]], c(R.dark), 1.2);
      eye(g, -8, tz - 22, 1.2, R.accent);
    },
    /* 15. Elite Combat Bot: tall armored knight-robot with energy core, wings and plasma blade */
    elite(g, e, t, R, d) {
      // wing fins behind
      for (const s of [-1, 1]) {
        const fl = Math.sin(t * 3) * 2;
        poly(g, [[s * 8, -44], [s * 26, -58 + fl], [s * 22, -40 + fl], [s * 28, -34 + fl], [s * 10, -32]], c(M.shade(R.dark, 0.15)), M.rgba(R.accent, 0.8), 1.2);
        glow(g, s * 24, -48 + fl, 10, R.accent, 0.5);
      }
      legs(g, e, d, 6, -20, 22, 6, R.dark, R.accent, 8);
      const ty = Math.abs(Math.sin(e.walk)) * 1.5 * e.moving;
      const armSide = d.x >= 0 ? 1 : -1;
      const weapon = () => {
        const sx = armSide * 12, sy = -40 + ty;
        const hx = sx + d.x * 8, hy = sy + d.y * 6 + 4;
        limb(g, sx, sy, hx, hy, 5, R.metal);
        const tip = barrel(g, hx, hy, d, 22, 4, "#1a1a20", R.accent);
        glow(g, tip[0], tip[1], 10 + (e.muzzle || 0) * 14, R.accent, 0.6 + (e.muzzle || 0) * 0.4);
      };
      if (d.y < 0) weapon();
      plate(g, [[-12, -46 + ty], [12, -46 + ty], [10, -32 + ty], [6, -22 + ty], [-6, -22 + ty], [-10, -32 + ty]], R.metal);
      plate(g, [[-7, -44 + ty], [7, -44 + ty], [5, -34 + ty], [-5, -34 + ty]], M.shade(R.metal, 0.15));
      const core = 0.7 + Math.sin(t * 6) * 0.3;
      glow(g, 0, -38 + ty, 16 * core, R.eye, 0.9);
      ell(g, 0, -38 + ty, 3.5, 3.5, "#ffffff");
      for (const sx of [-13, 13]) {
        poly(g, [[sx - 6, -46 + ty], [sx + 6, -46 + ty], [sx + 5 * Math.sign(sx), -40 + ty], [sx, -38 + ty]], c(M.shade(R.metal, 0.2)), M.rgba(R.accent, 0.9), 1);
      }
      limb(g, -armSide * 12, -42 + ty, -armSide * 14, -28 + ty, 4.6, R.metal);
      // helmet with crest
      const hy = -53 + ty;
      poly(g, [[-6, hy + 4], [-6, hy - 4], [0, hy - 9], [6, hy - 4], [6, hy + 4], [0, hy + 6]], vgrad(g, hy - 9, hy + 6, c(M.shade(R.metal, 0.35)), c(M.shade(R.metal, -0.3))), "rgba(0,0,0,0.6)");
      line(g, [[0, hy - 9], [0, hy - 16]], c(R.accent), 2);
      if (d.y > -0.3) {
        glow(g, d.x * 2, hy, 10, R.eye, 0.8);
        line(g, [[-4 + d.x * 2, hy], [4 + d.x * 2, hy]], c(R.eye), 2);
      }
      if (d.y >= 0) weapon();
    },
  };

  // Entry point used by the renderer. e.face is the world angle the robot is facing.
  A.robot = function (g, e, t, R) {
    const d = M.screenDir(e.face);
    A.setFlash(e.flash);
    g.save();
    if (e.frozen > 0) g.globalAlpha = 0.95;
    const s = e.scale || 1;
    if (s !== 1) g.scale(s, s);
    if (e.elite) {
      const p = 0.6 + Math.sin(t * 4 + e.seed) * 0.25;
      glow(g, 0, -20, 40, "#ffc23a", 0.35 * p);
    }
    if (e.dying > 0) g.globalAlpha = Math.max(0, 1 - e.dying * 3);
    R_DRAW[e.type](g, e, t, R, d);
    if (e.frozen > 0) {
      g.globalAlpha = 0.45;
      ell(g, 0, -e.def.r * 1.2, e.def.r * 1.3, e.def.r * 1.6, "rgba(180,235,255,0.8)", "#ffffff", 1);
      g.globalAlpha = 1;
    }
    g.restore();
    A.setFlash(0);
  };
})(window.MVM);
