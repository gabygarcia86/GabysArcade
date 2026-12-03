/*
 * Sub-bosses: the 20 mid-level encounters, one per level. Each has its own look, intro
 * line, three or more attack patterns, a counter (crash Rhino into walls, web the swarm,
 * catch Hydro-Man out of his puddle form...) and a reward when beaten.
 */
(function (SW) {
  "use strict";
  const U = SW.U;
  const FX = () => SW.FX;
  const K = SW.BossKit;
  const { wait, walkTo, leapTo, flyTo, telegraph, Decoy } = K;
  const INK = "#120d1c";

  // ---------- art pieces ----------
  const horn = (ctx, hr) => {
    ctx.fillStyle = "#c8c0b0";
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(hr * 0.5, -hr * 0.1);
    ctx.quadraticCurveTo(hr * 1.6, -hr * 0.5, hr * 1.5, -hr * 1.6);
    ctx.quadraticCurveTo(hr * 1.1, -hr * 0.7, hr * 0.3, -hr * 0.6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#6a707a";
    ctx.beginPath();
    ctx.moveTo(-hr * 0.3, -hr * 0.9);
    ctx.lineTo(-hr * 0.1, -hr * 1.4);
    ctx.lineTo(hr * 0.1, -hr * 0.9);
    ctx.fill();
  };
  const tail = (color) => (ctx, J, look, pose, t) => {
    ctx.save();
    ctx.lineCap = "round";
    const pts = [];
    for (let i = 0; i <= 8; i++) {
      const k = i / 8;
      pts.push([J.hip.x - 6 - Math.sin(k * Math.PI) * 26 + k * 18 + Math.sin(t * 3 + k * 4) * 3, J.hip.y - k * 62]);
    }
    ctx.strokeStyle = INK;
    ctx.lineWidth = 9;
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.stroke();
    ctx.strokeStyle = color;
    ctx.lineWidth = 6;
    ctx.stroke();
    const [ex, ey] = pts[8];
    ctx.fillStyle = "#d8e0c0";
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(ex - 4, ey);
    ctx.lineTo(ex + 12, ey + 4);
    ctx.lineTo(ex, ey + 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  };
  const ratTail = (ctx, J, look, pose, t) => {
    ctx.save();
    ctx.strokeStyle = "#c8a0a0";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(J.hip.x - 4, J.hip.y);
    ctx.quadraticCurveTo(J.hip.x - 30, J.hip.y + 10 + Math.sin(t * 4) * 6, J.hip.x - 40, J.hip.y - 10);
    ctx.stroke();
    ctx.restore();
  };
  const ratHead = (ctx, hr) => {
    ctx.fillStyle = "#6a5a4a";
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(hr * 0.4, -hr * 0.2);
    ctx.lineTo(hr * 1.9, hr * 0.35);
    ctx.lineTo(hr * 0.4, hr * 0.7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#e89aa0";
    ctx.beginPath();
    ctx.arc(hr * 1.9, hr * 0.35, 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#8a6a5a";
    for (const sx of [-0.5, 0.1]) {
      ctx.beginPath();
      ctx.ellipse(hr * sx, -hr * 1.0, hr * 0.35, hr * 0.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  };
  const goggleHair = (hairColor) => (ctx, hr) => {
    ctx.fillStyle = hairColor;
    ctx.beginPath();
    ctx.ellipse(-hr * 0.3, -hr * 0.5, hr * 0.9, hr * 0.55, -0.2, Math.PI * 0.9, Math.PI * 2.1);
    ctx.fill();
  };
  const flatHead = (ctx, hr) => {
    ctx.fillStyle = "#1a1a1e";
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.5;
    ctx.fillRect(-hr * 1.4, -hr * 1.15, hr * 2.9, hr * 0.55);
    ctx.strokeRect(-hr * 1.4, -hr * 1.15, hr * 2.9, hr * 0.55);
  };
  const spots = (ctx, rx, ry, look, t) => {
    ctx.fillStyle = "#101014";
    [[0.3, -0.3, 0.32], [-0.4, 0.2, 0.28], [0.5, 0.45, 0.2], [-0.1, -0.7, 0.2]].forEach(([x, y, r]) => {
      ctx.beginPath();
      ctx.arc(rx * x, ry * y, rx * r, 0, Math.PI * 2);
      ctx.fill();
    });
  };
  const bodySpots = (ctx, J) => {
    ctx.save();
    ctx.fillStyle = "#101014";
    [[0.3, 0.3, 4], [0.7, -0.3, 3], [0.55, 0.4, 3.5], [0.15, -0.2, 2.5]].forEach(([k, off, r]) => {
      ctx.beginPath();
      ctx.arc(J.hip.x + (J.neck.x - J.hip.x) * k + off * 8, J.hip.y + (J.neck.y - J.hip.y) * k, r, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.restore();
  };
  const mandibles = (ctx, hr) => {
    ctx.fillStyle = "#3a7a5a";
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(0, -hr * 0.3, hr * 1.1, hr * 1.0, 0, Math.PI * 0.9, Math.PI * 0.1);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-hr * 0.4, -hr * 1.1);
    ctx.lineTo(-hr * 0.2, -hr * 1.7);
    ctx.moveTo(hr * 0.3, -hr * 1.1);
    ctx.lineTo(hr * 0.6, -hr * 1.7);
    ctx.stroke();
  };
  const buzz = (ctx, J, look, pose, t) => {
    ctx.save();
    for (let i = 0; i < 18; i++) {
      const a = i * 2.39 + t * (2 + (i % 3));
      const r = 14 + (i % 5) * 5;
      ctx.fillStyle = i % 2 ? "#ffd23f" : "#2a2010";
      ctx.fillRect(J.hip.x + Math.cos(a) * r - 1.5, (J.hip.y + J.neck.y) / 2 + Math.sin(a) * r * 1.4 - 1, 3, 2);
    }
    ctx.restore();
  };
  const hoodCape = (hood, capeC) => (ctx, J, look, pose, t) => SW.Outfits.extras.cape(ctx, J, { capeColor: capeC }, pose, t);
  const fangs = (ctx, rx, ry) => {
    ctx.fillStyle = "#fff";
    ctx.beginPath();
    ctx.moveTo(rx * 0.35, ry * 0.4);
    ctx.lineTo(rx * 0.42, ry * 0.7);
    ctx.lineTo(rx * 0.5, ry * 0.4);
    ctx.moveTo(rx * 0.6, ry * 0.4);
    ctx.lineTo(rx * 0.67, ry * 0.7);
    ctx.lineTo(rx * 0.75, ry * 0.4);
    ctx.fill();
  };
  const jetpack = (ctx, J, look, pose, t) => {
    ctx.save();
    ctx.fillStyle = "#7a6a5a";
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.5;
    ctx.fillRect(J.sh.x - 14, J.sh.y - 2, 8, 20);
    ctx.strokeRect(J.sh.x - 14, J.sh.y - 2, 8, 20);
    ctx.fillStyle = "#ffb030";
    ctx.beginPath();
    ctx.arc(J.sh.x - 10, J.sh.y + 22, 3 + Math.random() * 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };
  const gauntletsBig = (color) => (ctx, J) => {
    ctx.save();
    ctx.fillStyle = color;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(J.hF.x, J.hF.y, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  };
  const beetleWings = SW.BossKit.wings("#5a3a8a", "#2a1a4a");

  // A humanoid look helper.
  const L = (o) =>
    Object.assign(
      { scale: 0.95, bulk: 1, limbW: 1, eyes: { style: "narrow", color: "#ffffff" }, shade: true },
      o,
      { arms: o.arms || [o.torso, o.torso, o.glove || o.torso], legs: o.legs || [o.pants || o.torso, o.pants || o.torso, o.boot || o.pants || o.torso] }
    );

  // ---------- shared attack building blocks ----------
  function* melee(b, w, reach, dmg, kb, windup = 0.45, anim = "punch1") {
    yield* telegraph(b, windup, "windup");
    b.anim = anim;
    b.newHit();
    let t = 0;
    while (t < 0.16) {
      b.vx = b.face * 160;
      b.strike(w, b.front(reach), dmg, kb);
      t += yield;
    }
    b.vx = 0;
    yield* wait(0.35);
  }
  function* chargeAttack(b, w, speed, dmg, crashStun) {
    yield* telegraph(b, 0.7, "charge");
    const dir = U.sign(w.player.cx - b.cx) || b.face;
    b.anim = "charge";
    let t = 0;
    while (t < 1.6) {
      b.vx = dir * speed;
      b.face = dir;
      b.strike(w, b.front(36), dmg, 420);
      if (Math.random() < 0.3) FX().puff(b.cx - dir * 20, b.y + b.h, "rgba(180,170,150,0.5)", 1, 8, 10);
      if (b.hitL || b.hitR) {
        b.vx = 0;
        FX().shake(10, 0.3);
        SW.Audio.sfx("hitHeavy");
        if (crashStun) b.stagger(w, crashStun, "CRASHED!");
        return;
      }
      t += yield;
    }
    b.vx = 0;
    yield* wait(0.5);
  }
  function* volley(b, w, n, cfg, gap = 0.25, spread = 0) {
    yield* telegraph(b, 0.45, "cast");
    b.anim = "cast";
    for (let i = 0; i < n; i++) {
      const sx = b.cx + b.face * 20;
      const sy = b.y + b.h * 0.35;
      const v = b.aimAt(w, sx, sy, cfg.speed || 420);
      const a = Math.atan2(v.vy, v.vx) + (spread ? (i - (n - 1) / 2) * spread : 0);
      const sp = cfg.speed || 420;
      b.shoot(w, Object.assign({ x: sx, y: sy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp }, cfg));
      SW.Audio.sfx(cfg.sfx || "shoot", { vol: 0.6 });
      if (!spread) yield* wait(gap);
    }
    yield* wait(0.5);
  }
  function* slamWaves(b, w, dmg, color = "#e8d8b8") {
    yield* telegraph(b, 0.6, "raise");
    b.anim = "slam";
    FX().shake(8, 0.25);
    SW.Audio.sfx("hitHeavy");
    b.newHit();
    b.strike(w, { x: b.x - 30, y: b.y + b.h - 40, w: b.w + 60, h: 40 }, dmg, 340);
    b.waves(w, dmg * 0.8, 360, color);
    yield* wait(0.7);
  }
  function* pounce(b, w, dmg) {
    yield* telegraph(b, 0.5, "crouch");
    const p = w.player;
    b.vy = -640;
    b.vx = U.clamp((p.cx - b.cx) * 1.5, -700, 700);
    b.face = U.sign(b.vx) || b.face;
    b.anim = "dive";
    b.newHit();
    let t = 0;
    yield 0;
    while (!b.onGround && t < 2) {
      b.strike(w, b, dmg, 340);
      t += yield;
    }
    yield* wait(0.5);
  }
  function* teleport(b, w, behind = true) {
    FX().puff(b.cx, b.cy, "rgba(200,200,220,0.6)", 10, 14, 10);
    SW.Audio.sfx("portal", { vol: 0.6 });
    b.hidden = true;
    yield* wait(0.45);
    const p = w.player;
    const side = behind ? -p.face : U.pick([-1, 1]);
    b.x = U.clamp(p.cx + side * 90, b.arena.x0 + 30, b.arena.x1 - 30) - b.w / 2;
    if (!b.fly) b.y = b.arena.floor - b.h;
    b.face = U.sign(p.cx - b.cx) || 1;
    b.hidden = false;
    FX().puff(b.cx, b.cy, "rgba(200,200,220,0.6)", 10, 14, 10);
  }

  // ---------- the 20 sub-bosses ----------
  const S = {
    rhino: {
      name: "RHINO",
      title: "Unstoppable Force",
      hp: 420,
      w: 54,
      h: 84,
      armor: 0.45,
      stunRes: 0.6,
      look: L({ scale: 1.25, bulk: 1.85, limbW: 1.5, chestW: 1.1, head: "#7a7f88", torso: "#7a7f88", plates: "#5a5f68", eyes: { style: "face", angry: true }, face: "#d9b090", hair: horn, glove: "#6a6f78", boot: "#5a5f68" }),
      intro: "Outta my way, bug! Nobody stops the Rhino!",
      tip: "Rhino's armor is tough. Dodge his charge so he slams into a wall!",
      attacks: {
        *charge(b, w) {
          yield* chargeAttack(b, w, 600, 15, 3);
        },
        *stomp(b, w) {
          yield* slamWaves(b, w, 11);
        },
        *gore(b, w) {
          yield* melee(b, w, 70, 13, 420, 0.6, "uppercut");
        },
      },
    },
    shocker: {
      name: "SHOCKER",
      title: "Vibration Villain",
      hp: 460,
      w: 32,
      h: 64,
      armor: 0.8,
      look: L({ scale: 0.95, head: "#c8a040", torso: "#c8a040", plates: "#7a5a20", eyes: { style: "goggles", color: "#ffd23f", frame: "#5a4010" }, glove: "#7a5a20", pants: "#c8a040", boot: "#7a5a20", front: gauntletsBig("#9aa2b0") }),
      intro: "Let's see you swing when everything's shaking apart!",
      tip: "Shocker's dome blast hits all around him. Dodge out, then strike!",
      attacks: {
        *blast(b, w) {
          yield* volley(b, w, 3, { kind: "ring", r: 14, dmg: 10, color: "#ffe27a", speed: 420, ghost: true, life: 2, sfx: "zap" }, 0.35);
        },
        *dome(b, w) {
          yield* telegraph(b, 0.8, "raise");
          FX().ring(b.cx, b.cy, 160, "#ffe27a", 0.4, 10);
          FX().shake(6, 0.2);
          SW.Audio.sfx("boom");
          b.newHit();
          b.strike(w, { x: b.cx - 150, y: b.cy - 150, w: 300, h: 300 }, 14, 420);
          b.open(w, 1.2);
          yield* wait(1.2);
        },
        *quake(b, w) {
          yield* slamWaves(b, w, 11, "#ffe27a");
        },
      },
    },
    scorpion: {
      name: "SCORPION",
      title: "The Deadly Sting",
      hp: 520,
      w: 34,
      h: 66,
      armor: 0.8,
      look: L({ scale: 0.98, bulk: 1.1, head: "#4a7a3a", torso: "#4a7a3a", plates: "#2a5a2a", eyes: { style: "visor", color: "#9aff6a", glow: "#9aff6a" }, glove: "#2a5a2a", boot: "#2a5a2a", back: tail("#4a7a3a") }),
      intro: "I've been waiting a long time to sting you, Spider!",
      tip: "Watch the tail! Jump over his stab, then hit back.",
      attacks: {
        *stab(b, w) {
          yield* telegraph(b, 0.6, "windup");
          b.anim = "punch1";
          b.stabT = 0.3;
          b.newHit();
          let t = 0;
          while (t < 0.3) {
            b.strike(w, b.front(160, b.h * 0.15, 26), 16, 380);
            t += yield;
          }
          b.open(w, 0.8);
          yield* wait(0.8);
        },
        *acid(b, w) {
          yield* telegraph(b, 0.4, "cast");
          for (let i = 0; i < 3; i++) {
            const dx = w.player.cx - b.cx + (i - 1) * 70;
            b.shoot(w, { x: b.cx, y: b.y - 20, vx: dx * 1.1, vy: -480, g: 1200, kind: "glob", r: 8, dmg: 9, color: "#9aff3a", puddle: "acid", life: 3 });
          }
          yield* wait(0.8);
        },
        *pounce(b, w) {
          yield* pounce(b, w, 15);
        },
      },
      drawExtra(ctx, b) {
        if (b.stabT > 0) {
          b.stabT -= 1 / 60;
          ctx.strokeStyle = "#4a7a3a";
          ctx.lineWidth = 6;
          ctx.beginPath();
          ctx.moveTo(b.cx, b.y + 10);
          ctx.lineTo(b.cx + b.face * 160, b.y + b.h * 0.25);
          ctx.stroke();
        }
      },
    },
    tinkerer: {
      name: "TINKERER",
      title: "Gadget Genius",
      hp: 380,
      w: 28,
      h: 56,
      armor: 1,
      fly: true,
      hoverH: 130,
      look: L({ scale: 0.82, bulk: 0.9, head: "#e0c0a0", face: null, eyes: { style: "goggles", color: "#9adfff", frame: "#5a4a3a" }, hair: goggleHair("#e8e8e8"), torso: "#7a5a3a", glove: "#5a4a3a", pants: "#4a3a2a", back: jetpack }),
      intro: "Ah, a field test! My new toys could use a moving target!",
      tip: "Tinkerer hides behind a shield while his turrets are up. Wreck the turrets!",
      armorFn(b, w, hit, m) {
        const guards = w.enemies.filter((e) => !e.dead && !e.dying && e.type === "turret").length;
        return guards ? 0.1 : m;
      },
      onUpdate(b, w) {
        b.shielded = w.enemies.some((e) => !e.dead && !e.dying && e.type === "turret");
      },
      attacks: {
        *turrets(b, w) {
          yield* telegraph(b, 0.5, "throw");
          if (w.enemies.filter((e) => !e.dead && e.type === "turret").length < 2) b.summon(w, "turret", 2);
          yield* wait(1);
        },
        *wrench(b, w) {
          yield* telegraph(b, 0.4, "throw");
          for (let i = 0; i < 3; i++) {
            const dx = w.player.cx - b.cx + U.rand(-60, 60);
            b.shoot(w, { x: b.cx, y: b.cy, vx: dx * 1.0, vy: -300, g: 1100, kind: "bomb", r: 7, dmg: 11, blast: 55, color: "#9aa2b0", life: 3 });
            yield* wait(0.25);
          }
          yield* wait(0.5);
        },
        *laser(b, w) {
          yield* telegraph(b, 0.7, "cast");
          let ang = Math.atan2(w.player.cy - b.cy, w.player.cx - b.cx) - 0.5;
          let t = 0;
          while (t < 1) {
            ang += 1 / 60;
            w.addBeam({ x1: b.cx, y1: b.cy, x2: b.cx + Math.cos(ang) * 700, y2: b.cy + Math.sin(ang) * 700, life: 1 / 30, dmg: 10 * b.dmgMul, color: "#9adfff", quiet: true });
            t += yield;
          }
          yield* wait(0.4);
        },
      },
      drawExtra(ctx, b) {
        if (b.shielded && b.state === "fight") {
          ctx.strokeStyle = `rgba(154,223,255,${0.5 + Math.sin(b.t * 6) * 0.2})`;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(b.cx, b.cy, 48, 0, Math.PI * 2);
          ctx.stroke();
        }
      },
    },
    negative: {
      name: "MISTER NEGATIVE",
      title: "Lord of Darkforce",
      hp: 560,
      w: 30,
      h: 64,
      armor: 0.8,
      look: L({ scale: 0.95, head: "#f2f2f2", eyes: { style: "dots", color: "#101010" }, torso: "#101014", plates: "#e8e8f0", glove: "#f2f2f2", pants: "#101014", boot: "#f2f2f2", emblem: { type: "circle", color: "#f2f2f2" } }),
      intro: "Light and dark, Spider. Let me show you the negative side.",
      tip: "Two of these are shadows. Hit the real Negative after his dash!",
      decoyUpdate(b, w, d, dt) {
        d.t += dt;
        d.cd -= dt;
        d.face = U.sign(w.player.cx - d.cx);
        d.x += Math.sin(d.t * 2) * 50 * dt;
        if (d.cd <= 0) {
          d.cd = 2.5;
          const v = b.aimAt(w, d.cx, d.y + 20, 300);
          b.shoot(w, { x: d.cx, y: d.y + 20, vx: v.vx, vy: v.vy, kind: "orb", r: 7, dmg: 5, color: "#f2f2f2", life: 2.2 });
        }
      },
      attacks: {
        *dash(b, w) {
          yield* telegraph(b, 0.5, "windup");
          const dir = U.sign(w.player.cx - b.cx) || 1;
          b.anim = "dash";
          b.newHit();
          let t = 0;
          while (t < 0.4) {
            b.vx = dir * 820;
            b.face = dir;
            b.strike(w, b, 15, 340);
            if (Math.random() < 0.6) FX().trail(b.cx, b.cy, "rgba(240,240,255,0.5)", 10, 0.3);
            t += yield;
          }
          b.vx = 0;
          b.open(w, 1);
          yield* wait(1);
        },
        *orbs(b, w) {
          yield* volley(b, w, 3, { kind: "orb", r: 9, dmg: 10, color: "#101014", homing: 1.8, speed: 260, life: 4 }, 0.3);
        },
        *shadows(b, w) {
          yield* telegraph(b, 0.4, "raise");
          b.decoys = b.decoys.filter((d) => !d.dead);
          for (const s of [-1, 1]) if (b.decoys.length < 2) b.decoys.push(new Decoy(b, U.clamp(b.cx + s * 200, b.arena.x0 + 40, b.arena.x1 - 40), b.arena.floor, { color: "rgba(20,20,30,0.7)" }));
          yield* wait(0.8);
        },
      },
    },
    hydro: {
      name: "HYDRO-MAN",
      title: "The Human Flood",
      hp: 600,
      w: 34,
      h: 68,
      armor: 0.9,
      look: L({ scale: 1, bulk: 1.15, head: "#4ab0ff", eyes: { style: "dots", color: "#ffffff" }, torso: "#3a9aee", plates: "#8ad0ff", glove: "#6ac0ff", pants: "#2a8ae0", boot: "#2a7ad0" }),
      intro: "Hope you can swim, wall-crawler!",
      tip: "Hydro-Man can't be hurt as a puddle. Hit him when he reforms!",
      attacks: {
        *jet(b, w) {
          yield* telegraph(b, 0.6, "cast");
          const v = b.aimAt(w, b.cx, b.y + 24, 1);
          let ang = Math.atan2(v.vy, v.vx);
          let t = 0;
          while (t < 0.9) {
            ang += (Math.atan2(w.player.cy - b.y - 24, w.player.cx - b.cx) - ang) * 0.03;
            w.addBeam({ x1: b.cx, y1: b.y + 24, x2: b.cx + Math.cos(ang) * 600, y2: b.y + 24 + Math.sin(ang) * 600, life: 1 / 30, dmg: 9 * b.dmgMul, color: "#6ac8ff", quiet: true, push: 300 });
            t += yield;
          }
          yield* wait(0.4);
        },
        *wave(b, w) {
          yield* telegraph(b, 0.7, "raise");
          SW.Audio.sfx("splash");
          for (const d of [-1, 1]) b.shoot(w, { x: b.cx + d * 30, y: b.arena.floor, vx: d * 320, kind: "wave", dmg: 13, r: 24, h: 44, color: "#6ac8ff", ground: true, ghost: true, life: 3 });
          yield* wait(1);
        },
        *puddle(b, w) {
          yield* telegraph(b, 0.3, "crouch");
          b.hidden = true;
          SW.Audio.sfx("splash");
          FX().puff(b.cx, b.y + b.h, "rgba(100,190,255,0.7)", 10, 12, 10);
          let t = 0;
          while (t < 1.6) {
            b.x = U.approach(b.x, w.player.cx - b.w / 2, 260 * (1 / 60));
            t += yield;
          }
          b.hidden = false;
          b.anim = "uppercut";
          b.newHit();
          FX().puff(b.cx, b.y + b.h, "rgba(100,190,255,0.9)", 16, 16, 120);
          b.strike(w, { x: b.x - 10, y: b.y - 20, w: b.w + 20, h: b.h + 20 }, 16, 200);
          b.open(w, 1.4, "REFORMED!");
          yield* wait(1.4);
        },
      },
      drawHidden(ctx, b) {
        ctx.fillStyle = "rgba(90,180,255,0.6)";
        ctx.beginPath();
        ctx.ellipse(b.cx, b.arena.floor - 3, 34, 7, 0, 0, Math.PI * 2);
        ctx.fill();
      },
    },
    morbius: {
      name: "MORBIUS",
      title: "The Living Vampire",
      hp: 620,
      w: 30,
      h: 64,
      fly: true,
      armor: 0.75,
      webWeak: true,
      hoverH: 150,
      look: L({ scale: 0.95, head: "#e8e0e8", face: null, eyes: { style: "narrow", color: "#ff3a3a", glow: "#ff3a3a" }, mask: fangs, hair: (ctx, hr) => { ctx.fillStyle = "#1a1a1a"; ctx.beginPath(); ctx.ellipse(-hr * 0.2, -hr * 0.5, hr, hr * 0.6, -0.2, Math.PI, 0); ctx.fill(); }, torso: "#1a1a22", plates: "#8a1a2a", glove: "#e8e0e8", pants: "#1a1a22", back: K.cape("#8a1a2a") }),
      intro: "Your blood has a most unusual scent, Spider...",
      tip: "Web Morbius to ground him, then strike!",
      attacks: {
        *swoop(b, w) {
          yield* telegraph(b, 0.5, "raise");
          const p = w.player;
          b.newHit();
          yield* flyTo(b, p.cx, p.y + 10, 700, 1);
          b.strike(w, b, 14, 300);
          yield* flyTo(b, b.cx + b.face * 200, b.arena.floor - b.h - 170, 500, 1);
          yield* wait(0.4);
        },
        *bats(b, w) {
          yield* telegraph(b, 0.5, "cast");
          b.summon(w, "bat", 3, { y: 150 });
          yield* wait(0.8);
        },
        *screech(b, w) {
          yield* telegraph(b, 0.6, "taunt");
          SW.Audio.sfx("roar");
          b.shoot(w, { x: b.cx, y: b.cy, vx: U.sign(w.player.cx - b.cx) * 360, vy: 0, kind: "ring", r: 22, dmg: 11, color: "#ff6a8a", ghost: true, life: 2.5 });
          yield* wait(0.6);
        },
      },
    },
    molten: {
      name: "MOLTEN MAN",
      title: "Walking Inferno",
      hp: 650,
      w: 38,
      h: 72,
      armor: 0.7,
      look: L({ scale: 1.05, bulk: 1.3, limbW: 1.2, head: "#ff9a2a", eyes: { style: "dots", color: "#fff6a0", glow: "#ffd23f" }, torso: "#ff8a1a", plates: "#c84a0a", glove: "#ffb040", pants: "#e8701a", boot: "#c8500a" }),
      intro: "Feel that heat, Spider? That's just me warming up.",
      tip: "Stay out of his heat aura and use webs to cool him down!",
      onUpdate(b, w, dt) {
        b.heat = (b.heat || 0) + dt * 12;
        if (b.heat > 100 && b.state === "fight") {
          const p = w.player;
          if (Math.hypot(p.cx - b.cx, p.cy - b.cy) < 90 && Math.random() < dt * 3) p.hurt(w, 6 * b.dmgMul, b.cx, { kb: 200 });
          if (Math.random() < dt * 20) FX().add("dot", b.cx + U.rand(-30, 30), b.y + U.rand(0, b.h), 0, -80, 0.5, 3, "#ffb030", {});
        }
      },
      onHurt(b, w, hit) {
        if (hit.web) {
          b.heat = Math.max(0, (b.heat || 0) - 40);
          if (b.heat <= 0 && b.vulnerable <= 0) b.open(w, 1.5, "COOLED!");
        }
      },
      attacks: {
        *punch(b, w) {
          yield* melee(b, w, 64, 15, 360, 0.5);
          w.addHazard({ x: b.cx + b.face * 40 - 30, y: b.arena.floor - 12, w: 60, h: 12, kind: "fire", life: 3, dmg: 8 });
        },
        *magma(b, w) {
          yield* telegraph(b, 0.5, "throw");
          const dx = w.player.cx - b.cx;
          b.shoot(w, { x: b.cx, y: b.y, vx: dx * 1.1, vy: -520, g: 1200, kind: "glob", r: 11, dmg: 12, color: "#ff7a1a", puddle: "fire", life: 3 });
          yield* wait(0.7);
        },
        *flare(b, w) {
          yield* telegraph(b, 0.7, "raise");
          b.heat = 160;
          FX().ring(b.cx, b.cy, 120, "#ffb030", 0.5, 8);
          FX().glow(b.cx, b.cy, 120, "rgba(255,150,40,0.8)", 0.5);
          b.newHit();
          b.strike(w, { x: b.cx - 110, y: b.cy - 110, w: 220, h: 220 }, 14, 380);
          yield* wait(1);
        },
      },
    },
    spot: {
      name: "THE SPOT",
      title: "Man of a Thousand Holes",
      hp: 640,
      w: 30,
      h: 64,
      armor: 0.85,
      look: L({ scale: 0.95, head: "#f4f4f4", eyes: { style: "none" }, mask: spots, torso: "#f4f4f4", glove: "#f4f4f4", pants: "#f4f4f4", boot: "#f4f4f4", overTorso: bodySpots }),
      intro: "Every spot is a door, and every door leads to you!",
      tip: "Portal punches come from the dark circles. Dodge when one opens near you!",
      attacks: {
        *portal(b, w) {
          b.anim = "punch1";
          for (let i = 0; i < 3; i++) {
            const p = w.player;
            const px = p.cx + U.rand(-30, 30);
            const py = p.cy + U.rand(-20, 20);
            b.portal = { x: px, y: py, t: 0.55 };
            SW.Audio.sfx("portal", { vol: 0.5 });
            yield* wait(0.55);
            b.newHit();
            FX().spark(px, py, "#ffffff", 8, 260);
            b.strike(w, { x: px - 28, y: py - 28, w: 56, h: 56 }, 12, 300);
            b.portal = null;
            yield* wait(0.25);
          }
          b.open(w, 1);
          yield* wait(1);
        },
        *discs(b, w) {
          yield* volley(b, w, 3, { kind: "disc", r: 10, dmg: 10, color: "#101014", speed: 400, life: 2.5 }, 0.3);
        },
        *blink(b, w) {
          yield* teleport(b, w, true);
          yield* melee(b, w, 60, 13, 300, 0.4);
        },
      },
      drawExtra(ctx, b) {
        if (b.portal) {
          ctx.fillStyle = "#050508";
          ctx.strokeStyle = "#ffffff";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.ellipse(b.portal.x, b.portal.y, 26, 26 * (1 - (b.portal.t - 0.55) * 0), 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
      },
    },
    prowler: {
      name: "PROWLER",
      title: "Shadow of the Rooftops",
      hp: 660,
      w: 30,
      h: 64,
      armor: 0.85,
      look: L({ scale: 0.95, head: "#4a2a7a", eyes: { style: "narrow", color: "#ffe94a" }, torso: "#4a2a7a", plates: "#3a1a6a", glove: "#c8a2ff", pants: "#4a2a7a", boot: "#2a1a4a", back: K.cape("#2a7a4a"), belt: "#2a7a4a" }),
      intro: "You won't see me coming, Spider. Nobody ever does.",
      tip: "When Prowler cloaks, watch for the shimmer and dodge his strike!",
      attacks: {
        *darts(b, w) {
          yield* volley(b, w, 3, { kind: "blade", r: 6, dmg: 9, color: "#c8a2ff", speed: 520, life: 2 }, 0, 0.18);
        },
        *claw(b, w) {
          yield* telegraph(b, 0.45, "windup");
          const dir = U.sign(w.player.cx - b.cx) || 1;
          b.anim = "dash";
          b.newHit();
          let t = 0;
          while (t < 0.35) {
            b.vx = dir * 700;
            b.face = dir;
            b.strike(w, b.front(40), 14, 320);
            t += yield;
          }
          b.vx = 0;
          b.open(w, 0.8);
          yield* wait(0.8);
        },
        *cloak(b, w) {
          yield* telegraph(b, 0.3, "crouch");
          b.cloak = true;
          yield* wait(1.4);
          const p = w.player;
          b.x = U.clamp(p.cx - p.face * 80, b.arena.x0 + 30, b.arena.x1 - 30) - b.w / 2;
          b.face = U.sign(p.cx - b.cx) || 1;
          yield* wait(0.45);
          b.cloak = false;
          yield* melee(b, w, 60, 16, 360, 0.15, "kick");
        },
      },
      draw(ctx, b, w, tint) {
        const P = SW.Poses;
        b.pose = P.blend(b.pose, P.get(b.anim, b.animT), 0.3);
        SW.Rig.draw(ctx, b.cx, b.y + b.h, b.face, b.pose, b.look, b.t, { tint, alpha: b.cloak ? 0.12 + Math.sin(b.t * 30) * 0.06 : 1 });
      },
    },
    tombstone: {
      name: "TOMBSTONE",
      title: "Stone-Cold Crime Boss",
      hp: 760,
      w: 40,
      h: 74,
      armor: 0.4,
      look: L({ scale: 1.12, bulk: 1.4, limbW: 1.25, head: "#f0eee8", face: null, eyes: { style: "face", angry: true, color: "#c83030" }, hair: K.baldHead("#f0eee8"), torso: "#1a1a1e", plates: null, glove: "#f0eee8", pants: "#1a1a1e", boot: "#0a0a0c", emblem: { type: "diamond", color: "#8a1a1a" } }),
      intro: "Nothing hurts me, kid. Nothing.",
      tip: "Tombstone's skin is tough. Web him up to soften his guard!",
      onHurt(b, w, hit) {
        if (hit.web) b.softT = 3;
      },
      armorFn(b, w, hit, m) {
        return b.softT > 0 ? 1 : m;
      },
      onUpdate(b, w, dt) {
        if (b.softT > 0) b.softT -= dt;
      },
      attacks: {
        *combo(b, w) {
          yield* melee(b, w, 62, 14, 240, 0.45, "punch1");
          yield* melee(b, w, 66, 18, 420, 0.25, "punch2");
        },
        *throw(b, w) {
          yield* telegraph(b, 0.6, "raise");
          const dx = w.player.cx - b.cx;
          b.shoot(w, { x: b.cx, y: b.y, vx: dx * 1.05, vy: -560, g: 1300, kind: "rock", r: 16, dmg: 15, color: "#6a6e78", life: 3 });
          yield* wait(0.8);
        },
        *pound(b, w) {
          yield* slamWaves(b, w, 13);
        },
      },
    },
    hammerhead: {
      name: "HAMMERHEAD",
      title: "Iron-Skulled Enforcer",
      hp: 780,
      w: 38,
      h: 70,
      armor: 0.5,
      look: L({ scale: 1.05, bulk: 1.25, head: "#d9b090", face: null, eyes: { style: "face", angry: true }, hair: flatHead, torso: "#3a3a42", torsoStripe: "#5a5a62", glove: "#d9b090", pants: "#3a3a42", boot: "#1a1a1e" }),
      intro: "Headbutts, kid. Old school. Never fails.",
      tip: "Make Hammerhead charge into the wall, then let him have it!",
      attacks: {
        *ram(b, w) {
          yield* chargeAttack(b, w, 600, 17, 2.6);
        },
        *rivets(b, w) {
          yield* volley(b, w, 5, { kind: "pellet", r: 5, dmg: 7, color: "#c8c8d0", speed: 480, life: 2 }, 0, 0.14);
        },
        *pound(b, w) {
          yield* slamWaves(b, w, 12);
        },
      },
    },
    tarantula: {
      name: "TARANTULA",
      title: "Spiked Striker",
      hp: 800,
      w: 32,
      h: 66,
      armor: 0.85,
      look: L({ scale: 0.98, head: "#7a1a2a", eyes: { style: "narrow", color: "#ffffff" }, torso: "#7a1a2a", torsoSide: "#2a3a8a", glove: "#2a3a8a", pants: "#2a3a8a", boot: "#c8c8d0", emblem: { color: "#2a3a8a" } }),
      intro: "Only one spider walks away from this, and it's me!",
      tip: "Tarantula's spike kicks are fast. Dodge, then counter!",
      attacks: {
        *kicks(b, w) {
          for (let i = 0; i < 2; i++) yield* pounce(b, w, 14);
          b.open(w, 0.8);
          yield* wait(0.8);
        },
        *wallLeap(b, w) {
          const a = b.arena;
          const side = b.cx < (a.x0 + a.x1) / 2 ? a.x0 + 30 : a.x1 - 30;
          yield* leapTo(b, side, 160);
          yield* telegraph(b, 0.4, "crouch");
          b.vy = -400;
          b.vx = U.sign(w.player.cx - b.cx) * 720;
          b.anim = "dive";
          b.newHit();
          let t = 0;
          yield 0;
          while (!b.onGround && t < 2) {
            b.strike(w, b, 16, 360);
            t += yield;
          }
          yield* wait(0.5);
        },
        *sweep(b, w) {
          yield* melee(b, w, 80, 14, 300, 0.4, "kick");
        },
      },
    },
    boomerang: {
      name: "BOOMERANG",
      title: "The Comeback Kid",
      hp: 820,
      w: 30,
      h: 64,
      armor: 0.85,
      look: L({ scale: 0.95, head: "#2a3a6a", eyes: { style: "narrow", color: "#ffffff" }, torso: "#2a3a6a", plates: "#e8e8f0", glove: "#e8e8f0", pants: "#2a3a6a", boot: "#e8e8f0", emblem: { type: "diamond", color: "#e8e8f0" }, belt: "#e8e8f0" }),
      intro: "Whatever goes around comes around, mate. Especially my boomerangs!",
      tip: "Boomerangs come back! Keep moving after you dodge.",
      attacks: {
        *throw(b, w) {
          yield* telegraph(b, 0.4, "throw");
          const v = b.aimAt(w, b.cx, b.y + 20, 520);
          b.shoot(w, { x: b.cx, y: b.y + 20, vx: v.vx, vy: v.vy, kind: "boomerang", r: 12, dmg: 12, color: "#e8e8f0", returnTo: b, pierce: 2, ghost: true, life: 3 });
          yield* wait(1.3);
        },
        *split(b, w) {
          yield* telegraph(b, 0.5, "throw");
          for (let i = -1; i <= 1; i++) {
            const v = b.aimAt(w, b.cx, b.y + 20, 480);
            const a = Math.atan2(v.vy, v.vx) + i * 0.35;
            b.shoot(w, { x: b.cx, y: b.y + 20, vx: Math.cos(a) * 480, vy: Math.sin(a) * 480, kind: "boomerang", r: 10, dmg: 10, color: "#ffd23f", returnTo: b, ghost: true, life: 3 });
          }
          yield* wait(1.4);
        },
        *gas(b, w) {
          yield* telegraph(b, 0.4, "throw");
          const dx = w.player.cx - b.cx;
          b.shoot(w, { x: b.cx, y: b.y, vx: dx * 1.0, vy: -400, g: 1100, kind: "glob", r: 9, dmg: 6, color: "#9adf6a", puddle: "gas", life: 3 });
          yield* melee(b, w, 60, 12, 300, 0.4, "kick");
        },
      },
    },
    beetle: {
      name: "BEETLE",
      title: "Armored Aerial Assault",
      hp: 900,
      w: 36,
      h: 68,
      fly: true,
      armor: 0.35,
      webWeak: true,
      hoverH: 170,
      look: L({ scale: 1.02, bulk: 1.2, head: "#3a7a5a", eyes: { style: "visor", color: "#ff5a5a", glow: "#ff3030" }, hair: mandibles, torso: "#3a7a5a", plates: "#5a3a8a", glove: "#5a3a8a", pants: "#3a7a5a", boot: "#5a3a8a", back: beetleWings }),
      intro: "Target acquired. Spider-Man. Commencing aerial assault.",
      tip: "Beetle's armor shrugs off punches. Web him out of the sky!",
      attacks: {
        *missiles(b, w) {
          yield* telegraph(b, 0.5, "cast");
          for (let i = 0; i < 4; i++) {
            b.shoot(w, { x: b.cx, y: b.cy, vx: U.rand(-200, 200), vy: -300, kind: "missile", r: 7, dmg: 11, color: "#ffb030", homing: 1.6, blast: 45, life: 3.5 });
            yield* wait(0.2);
          }
          yield* wait(0.6);
        },
        *dive(b, w) {
          yield* telegraph(b, 0.5, "raise");
          b.newHit();
          yield* flyTo(b, w.player.cx, w.player.y, 760, 0.9);
          b.strike(w, b, 16, 360);
          b.open(w, 0.8);
          yield* flyTo(b, b.cx, b.arena.floor - b.h - 170, 400, 1);
        },
        *pulse(b, w) {
          yield* volley(b, w, 4, { kind: "bolt", r: 5, dmg: 9, color: "#ff5a5a", speed: 600, life: 2, sfx: "laser" }, 0.22);
        },
      },
    },
    silvermane: {
      name: "SILVERMANE",
      title: "The Chrome Don",
      hp: 960,
      w: 36,
      h: 70,
      armor: 0.7,
      look: L({ scale: 1.02, bulk: 1.15, head: "#b8c0cc", face: "#e0c8b0", eyes: { style: "face", angry: true }, hair: (ctx, hr) => { ctx.fillStyle = "#f4f4f8"; ctx.beginPath(); ctx.ellipse(-hr * 0.2, -hr * 0.6, hr, hr * 0.55, -0.2, Math.PI, 0); ctx.fill(); }, torso: "#b8c0cc", plates: "#7a828e", glove: "#9aa2b0", pants: "#9aa2b0", boot: "#5a6270" }),
      intro: "This body is chrome and this city is mine. Boys! Take care of him!",
      tip: "Silvermane calls in goons. Clear them out, then go for the Don.",
      attacks: {
        *rocket(b, w) {
          yield* volley(b, w, 1, { kind: "missile", r: 10, dmg: 15, color: "#9aa2b0", speed: 520, blast: 55, life: 2.5 }, 0.2);
        },
        *claw(b, w) {
          yield* melee(b, w, 90, 15, 360, 0.5, "punch2");
        },
        *goons(b, w) {
          yield* telegraph(b, 0.5, "taunt");
          b.summon(w, U.pick(["maggia", "maggia_gun"]), 2);
          yield* wait(0.6);
        },
      },
    },
    deadpool: {
      name: "DEADPOOL",
      title: "The Merc from Another Dimension",
      hp: 1000,
      w: 30,
      h: 64,
      armor: 0.85,
      look: L({ scale: 0.95, head: "#7a2a8a", eyes: { style: "lens", color: "#ffffff", size: 0.8 }, mask: (ctx, rx, ry) => { ctx.fillStyle = "#151515"; ctx.beginPath(); ctx.ellipse(rx * 0.82, -ry * 0.2, rx * 0.34, ry * 0.5, 0.2, 0, Math.PI * 2); ctx.ellipse(-rx * 0.05, -ry * 0.22, rx * 0.62, ry * 0.5, -0.35, 0, Math.PI * 2); ctx.fill(); }, torso: "#7a2a8a", torsoSide: "#151515", glove: "#151515", pants: "#151515", boot: "#151515", belt: "#3a2a20", back: SW.BuddyArt.katanas, front: SW.BuddyArt.sword }),
      intro: "Whoa, a Spider-Man! In MY dimension they're way taller. Nothing personal, I got paid!",
      tip: "This Deadpool loves to show off. Hit him when he stops to goof around!",
      attacks: {
        *katana(b, w) {
          yield* telegraph(b, 0.4, "windup");
          const dir = U.sign(w.player.cx - b.cx) || 1;
          b.anim = "dash";
          b.newHit();
          let t = 0;
          while (t < 0.35) {
            b.vx = dir * 760;
            b.face = dir;
            b.strike(w, b.front(50), 15, 320);
            t += yield;
          }
          b.vx = 0;
          yield* wait(0.5);
        },
        *port(b, w) {
          yield* teleport(b, w, true);
          yield* melee(b, w, 64, 14, 320, 0.3, "uppercut");
        },
        *gag(b, w) {
          const r = U.randi(0, 2);
          if (r === 0) {
            b.anim = "wave";
            b.say = "Hi, Mom! I'm in a video game!";
            b.open(w, 2, "DISTRACTED!");
            yield* wait(2);
          } else if (r === 1) {
            yield* telegraph(b, 0.4, "throw");
            const dx = w.player.cx - b.cx;
            b.say = "Chimichanga, incoming!";
            b.shoot(w, { x: b.cx, y: b.y, vx: dx * 1.1, vy: -450, g: 1200, kind: "bomb", r: 8, dmg: 12, blast: 70, color: "#d9a441", life: 3 });
            yield* wait(0.8);
          } else {
            b.anim = "victory";
            b.say = "Dance break!";
            b.open(w, 1.6, "DANCING!?");
            yield* wait(1.6);
          }
          b.say = null;
        },
      },
      drawExtra(ctx, b, w) {
        if (b.say) SW.Draw.bubble(ctx, b.cx, b.y - 10, b.say, { size: 12, max: 180 });
      },
    },
    swarm: {
      name: "SWARM",
      title: "The Hive Mind",
      hp: 1000,
      w: 34,
      h: 66,
      fly: true,
      armor: 0.5,
      webWeak: true,
      hoverH: 140,
      look: L({ scale: 1, head: "#4a3a14", eyes: { style: "dots", color: "#ffd23f", glow: "#ffd23f" }, torso: "#3a2e10", plates: "#ffd23f", glove: "#3a2e10", pants: "#3a2e10", front: buzz }),
      intro: "Bzzzz... You cannot swat... a thousand of us...",
      tip: "Web the swarm to hold it together, then strike!",
      attacks: {
        *cloud(b, w) {
          yield* telegraph(b, 0.5, "raise");
          for (let i = 0; i < 6; i++) b.shoot(w, { x: b.cx + U.rand(-20, 20), y: b.cy + U.rand(-20, 20), vx: U.rand(-150, 150), vy: U.rand(-150, 150), kind: "pellet", r: 4, dmg: 5, color: "#ffd23f", homing: 3, life: 3.5, ghost: true });
          SW.Audio.sfx("fire", { vol: 0.4 });
          yield* wait(1);
        },
        *sting(b, w) {
          yield* volley(b, w, 5, { kind: "blade", r: 5, dmg: 7, color: "#ffd23f", speed: 560, life: 2 }, 0, 0.12);
        },
        *engulf(b, w) {
          yield* telegraph(b, 0.6, "fly");
          b.newHit();
          yield* flyTo(b, w.player.cx, w.player.y, 520, 1.2);
          let t = 0;
          while (t < 0.6) {
            b.strike(w, { x: b.cx - 50, y: b.cy - 50, w: 100, h: 100 }, 12, 200);
            t += yield;
          }
          b.open(w, 0.8);
          yield* wait(0.8);
        },
      },
    },
    vermin: {
      name: "VERMIN",
      title: "King of the Sewers",
      hp: 1050,
      w: 34,
      h: 60,
      armor: 0.85,
      look: L({ scale: 0.95, bulk: 1.1, head: "#6a5a4a", eyes: { style: "dots", color: "#ff4040", glow: "#ff4040" }, hair: ratHead, torso: "#5a4a3a", plates: "#4a3a2a", glove: "#8a7a6a", pants: "#4a3a2a", boot: "#8a7a6a", back: ratTail }),
      intro: "Skreee! The tunnels are mine! The rats are mine!",
      tip: "Watch for the rumbling ground when Vermin burrows!",
      attacks: {
        *burrow(b, w) {
          yield* telegraph(b, 0.3, "crouch");
          b.hidden = true;
          FX().debris(b.cx, b.y + b.h, "#5a4a3a", 8);
          yield* wait(0.6);
          b.mem.mark = w.player.cx;
          yield* wait(0.7);
          b.x = b.mem.mark - b.w / 2;
          b.mem.mark = null;
          b.hidden = false;
          b.anim = "uppercut";
          b.newHit();
          FX().debris(b.cx, b.y + b.h, "#5a4a3a", 12);
          b.strike(w, { x: b.x - 10, y: b.y - 10, w: b.w + 20, h: b.h + 10 }, 15, 240);
          b.open(w, 1);
          yield* wait(1);
        },
        *rats(b, w) {
          yield* telegraph(b, 0.5, "taunt");
          b.summon(w, "rat", 3);
          yield* wait(0.7);
        },
        *claws(b, w) {
          yield* melee(b, w, 58, 11, 200, 0.35, "punch1");
          yield* melee(b, w, 58, 13, 300, 0.2, "punch2");
        },
      },
      drawHidden(ctx, b) {
        if (b.mem.mark) {
          ctx.fillStyle = `rgba(90,74,58,${0.5 + Math.sin(b.t * 20) * 0.3})`;
          ctx.beginPath();
          ctx.ellipse(b.mem.mark, b.arena.floor - 3, 36, 7, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      },
    },
    symbiotes: {
      name: "SYMBIOTES",
      title: "The Living Swarm",
      hp: 1200,
      w: 40,
      h: 40,
      armor: 1,
      noStun: true,
      intro: "WE ARE MANY. WE ARE HUNGRY. WE WILL HAVE YOU.",
      tip: "Three symbiotes share one life. Web any of them to slow them down!",
      init(b) {
        const colors = ["#c8102e", "#7a2a9a", "#1a8a8a"];
        b.parts = colors.map((c, i) => new Blob(b, i, c));
      },
      onUpdate(b, w, dt) {
        b.parts.forEach((p) => p.update(dt, w));
        const alive = b.parts.filter((p) => !p.dead);
        if (alive.length) {
          b.x = alive.reduce((s, p) => s + p.x, 0) / alive.length;
          b.y = alive.reduce((s, p) => s + p.y, 0) / alive.length;
        }
      },
      attacks: {
        *leap(b, w) {
          for (const p of b.parts) {
            if (p.dead) continue;
            p.leap(w);
            yield* wait(0.35);
          }
          yield* wait(0.6);
        },
        *lash(b, w) {
          yield* wait(0.2);
          const p = U.pick(b.parts.filter((q) => !q.dead));
          if (p) p.lash(w);
          yield* wait(1.2);
        },
        *merge(b, w) {
          const alive = b.parts.filter((q) => !q.dead);
          const mx = w.player.cx;
          alive.forEach((q) => (q.mergeTo = mx));
          yield* wait(0.9);
          FX().shake(10, 0.3);
          SW.Audio.sfx("roar");
          b.newHit();
          b.strike(w, { x: mx - 70, y: b.arena.floor - 90, w: 140, h: 90 }, 18, 400);
          b.waves(w, 10, 340, "#3a1a3a");
          alive.forEach((q) => {
            q.mergeTo = null;
            q.vx = U.rand(-400, 400);
            q.vy = -500;
          });
          b.open(w, 1.2, "SPLIT APART!");
          yield* wait(1.2);
        },
      },
      draw(ctx, b) {
        b.parts.forEach((p) => p.draw(ctx));
      },
    },
  };

  // One of the three symbiote bodies. Damage goes to the shared health bar.
  class Blob {
    constructor(boss, i, color) {
      this.boss = boss;
      this.color = color;
      this.w = 60;
      this.h = 48;
      this.x = boss.arena.x1 - 220 - i * 130;
      this.y = boss.arena.floor - this.h;
      this.vx = 0;
      this.vy = 0;
      this.dead = false;
      this.isBoss = true;
      this.hp = 1;
      this.maxHp = 1;
      this.t = i;
      this.face = -1;
      this.flash = 0;
      this.webbed = 0;
      this.gdir = 1;
    }
    get cx() {
      return this.x + this.w / 2;
    }
    hurt(world, hit) {
      if (hit.web) {
        this.webbed = 1.2;
        this.boss.vulnerable = Math.max(this.boss.vulnerable, 0.8);
      }
      this.flash = 0.1;
      const d = this.boss.hurt(world, hit);
      this.vx = (hit.dir || 1) * 150;
      return d;
    }
    leap(w) {
      const p = w.player;
      this.vy = -U.rand(520, 680);
      this.vx = U.clamp((p.cx - this.cx) * 1.6, -640, 640);
      this.pounce = true;
    }
    lash(w) {
      this.lashT = 0.9;
    }
    update(dt, w) {
      this.t += dt;
      if (this.flash > 0) this.flash -= dt;
      const b = this.boss;
      if (b.state !== "fight") {
        this.vx *= 0.9;
        SW.Physics.moveBody(this, dt, w);
        return;
      }
      if (this.webbed > 0) {
        this.webbed -= dt;
        this.vx = 0;
      } else if (this.mergeTo !== null && this.mergeTo !== undefined) {
        this.vx = U.clamp((this.mergeTo - this.cx) * 4, -500, 500);
      } else if (this.onGround && !this.pounce) {
        this.vx = U.approach(this.vx, U.sign(w.player.cx - this.cx) * 90, 400 * dt);
      }
      this.face = U.sign(w.player.cx - this.cx) || this.face;
      if (this.pounce) {
        if (U.overlap(this, w.player)) {
          w.player.hurt(w, 13 * b.dmgMul, this.cx, { kb: 260 });
          this.pounce = false;
        }
        if (this.onGround && this.vy >= 0) this.pounce = false;
      }
      if (this.lashT > 0) {
        this.lashT -= dt;
        if (this.lashT < 0.5) {
          const box = { x: this.face > 0 ? this.cx : this.cx - 200, y: this.y, w: 200, h: 24 };
          if (U.overlap(box, w.player)) w.player.hurt(w, 12 * b.dmgMul, this.cx, { kb: 300 });
        }
      }
      SW.Physics.moveBody(this, dt, w);
      this.x = U.clamp(this.x, b.arena.x0 + 10, b.arena.x1 - 10 - this.w);
    }
    draw(ctx) {
      const x = this.cx;
      const y = this.y + this.h;
      const t = this.t;
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(this.face, 1);
      ctx.fillStyle = this.flash > 0 ? "#ffffff" : this.color;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(-this.w / 2, 0);
      for (let i = 0; i <= 10; i++) {
        const a = Math.PI + (i / 10) * Math.PI;
        ctx.lineTo(Math.cos(a) * this.w / 2 * (1 + Math.sin(t * 7 + i) * 0.1), Math.sin(a) * this.h * (1 + Math.cos(t * 5 + i) * 0.08));
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#fff";
      ctx.beginPath();
      ctx.moveTo(this.w * 0.05, -this.h * 0.7);
      ctx.lineTo(this.w * 0.38, -this.h * 0.85);
      ctx.lineTo(this.w * 0.32, -this.h * 0.55);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(0, -this.h * 0.3);
      for (let i = 0; i < 7; i++) ctx.lineTo(this.w * (0.02 + i * 0.06), -this.h * (i % 2 ? 0.18 : 0.32));
      ctx.lineTo(this.w * 0.42, -this.h * 0.3);
      ctx.fill();
      if (this.lashT > 0 && this.lashT < 0.5) {
        ctx.strokeStyle = this.color;
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.moveTo(this.w * 0.3, -this.h * 0.5);
        ctx.quadraticCurveTo(100, -this.h - 20, 200, -this.h * 0.5);
        ctx.stroke();
      }
      ctx.restore();
      if (this.webbed > 0) SW.Draw.web(ctx, x, y - this.h / 2, 26, "rgba(255,255,255,0.9)", 8, 2, 1.2);
    }
  }

  // Register sub-bosses with ids, flags and default intros.
  for (const id of Object.keys(S)) {
    const d = S[id];
    d.id = id;
    d.sub = true;
    d.defeat = d.defeat || "Ugh... this isn't over...";
    if (!d.phases) d.phases = [{ at: 1, attacks: Object.keys(d.attacks) }, { at: 0.45, attacks: Object.keys(d.attacks) }];
    SW.BOSSES[id] = d;
  }
  SW.SUB_BOSSES = S;
})(window.SW);
