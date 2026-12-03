/*
 * Collectibles: web tokens, the three hidden Spider symbols per level (saved the moment
 * they're found), health / web / Spider Power pickups, item drops, breakable crates and
 * cracked walls, checkpoints and rescuable civilians.
 */
(function (SW) {
  "use strict";
  const U = SW.U;
  const FX = () => SW.FX;
  const INK = "#120d1c";

  const TOKEN_SCORE = 50;
  const SYMBOL_SCORE = 2500;

  const Collectibles = {
    TOKEN_SCORE,
    SYMBOL_SCORE,

    // Gives breakable solids the same hurt() interface as enemies.
    prepare(world) {
      const lvl = world.level;
      world.breakables = lvl.solids.filter((s) => s.breakable);
      world.breakables.forEach((s) => {
        s.dead = false;
        s.untargetable = true;
        s.hurt = (w, hit) => {
          if (s.off) return 0;
          s.hp -= hit.dmg;
          FX().debris(s.x + s.w / 2, s.y + s.h / 2, s.secret ? "#8a7a6a" : "#b8823a", 4);
          SW.Audio.sfx("hit", { vol: 0.5 });
          if (s.hp <= 0) this.breakSolid(w, s);
          return hit.dmg;
        };
      });
      world.drops = [];
      // symbols already found on an earlier run show as faded "collected" outlines
      const saved = SW.Save.data.levels[lvl.index].symbols;
      world.symbolsFound = [false, false, false];
      lvl.symbols.forEach((s) => (s.prev = !!saved[s.i]));
      world.tokensTotal = lvl.tokens.length;
    },

    breakSolid(world, s) {
      s.off = true;
      s.dead = true;
      FX().debris(s.x + s.w / 2, s.y + s.h / 2, s.secret ? "#8a7a6a" : "#b8823a", 12);
      FX().puff(s.x + s.w / 2, s.y + s.h / 2, "rgba(200,190,170,0.6)", 6, 12, 20);
      SW.Audio.sfx("break");
      if (s.secret) {
        SW.Audio.sfx("secret");
        FX().word(s.x + s.w / 2, s.y - 10, "SECRET ROOM!", 1.1, "#ffd23f");
        this.markSecret(world, `${world.levelIndex}:${Math.round(s.x)}`);
      } else this.drop(world, s.x + s.w / 2, s.y + s.h / 2, s.drop);
      world.event("break");
    },

    markSecret(world, id) {
      const st = SW.Save.data.stats;
      if (!st.secretIds.includes(id)) {
        st.secretIds.push(id);
        st.secrets = st.secretIds.length;
        SW.Save.write();
      }
      world.secretsFound++;
    },

    drop(world, x, y, kind) {
      const spawn = (k) => world.drops.push({ x, y, vx: U.rand(-160, 160), vy: U.rand(-420, -220), kind: k, life: 12, t: 0, w: 16, h: 16 });
      switch (kind) {
        case "tokens":
          for (let i = 0; i < 4; i++) spawn("token");
          break;
        case "health":
        case "web":
        case "power":
          spawn(kind);
          spawn("token");
          break;
        case "enemy":
          if (Math.random() < 0.45) spawn("token");
          if (Math.random() < 0.1) spawn("health");
          else if (Math.random() < 0.06) spawn("web");
          break;
        case "boss":
          for (let i = 0; i < 10; i++) spawn("token");
          spawn("health");
          spawn("power");
          break;
        default:
          spawn("token");
      }
    },

    collect(world, kind, x, y) {
      const p = world.player;
      switch (kind) {
        case "token":
          world.tokens++;
          world.addScore(TOKEN_SCORE);
          SW.Save.data.stats.tokens++;
          SW.Audio.sfx("token");
          FX().spark(x, y, "#9adfff", 4, 120);
          break;
        case "health":
          p.heal(Math.round(p.maxHp * 0.3));
          SW.Audio.sfx("heal");
          FX().label(x, y - 10, "+HEALTH", "#7aff9a", 13, 0.8);
          break;
        case "web":
          p.web = p.maxWeb;
          SW.Audio.sfx("pickup");
          FX().label(x, y - 10, "WEB REFILL", "#9adfff", 13, 0.8);
          break;
        case "power":
          p.addPower(40);
          SW.Audio.sfx("pickup");
          FX().label(x, y - 10, "+SPIDER POWER", "#ff7ad9", 13, 0.8);
          break;
      }
    },

    update(world, dt) {
      const p = world.player;
      const lvl = world.level;
      const px = p.cx;
      const py = p.cy;
      if (p.dead) return;
      // tokens
      for (const tk of lvl.tokens) {
        if (tk.taken) continue;
        if (Math.abs(tk.x - px) < 26 && Math.abs(tk.y - py) < 40) {
          tk.taken = true;
          this.collect(world, "token", tk.x, tk.y);
        }
      }
      // Spider symbols
      for (const s of lvl.symbols) {
        if (world.symbolsFound[s.i]) continue;
        if (Math.abs(s.x - px) < 30 && Math.abs(s.y - py) < 44) {
          world.symbolsFound[s.i] = true;
          const n = world.symbolsFound.filter(Boolean).length;
          const res = SW.Progression.saveSymbol(lvl.index, s.i);
          world.addScore(SYMBOL_SCORE);
          SW.Audio.sfx("symbol");
          FX().ring(s.x, s.y, 120, "#ffd23f", 0.6, 6);
          FX().spark(s.x, s.y, "#ffd23f", 20, 300);
          FX().word(s.x, s.y - 30, `SPIDER SYMBOL ${n}/3!`, 1.2, "#ffd23f");
          world.event("symbol", { n });
          if (res.prize) world.prizeToast(res.prize);
          SW.Achievements.check(world);
        }
      }
      // pickups
      for (const k of lvl.pickups) {
        if (k.taken) continue;
        if (Math.abs(k.x - px) < 26 && Math.abs(k.y - py) < 40) {
          k.taken = true;
          this.collect(world, k.kind, k.x, k.y);
        }
      }
      // drops: bounce, then fly to Spidey when close
      for (let i = world.drops.length - 1; i >= 0; i--) {
        const d = world.drops[i];
        d.t += dt;
        d.life -= dt;
        const dx = px - d.x;
        const dy = py - d.y;
        const dist = Math.hypot(dx, dy);
        if (dist < 120 && d.t > 0.35) {
          d.x += (dx / dist) * 520 * dt;
          d.y += (dy / dist) * 520 * dt;
        } else {
          d.vy += 1400 * dt;
          d.vx *= 0.98;
          d.x += d.vx * dt;
          d.y += d.vy * dt;
          const gb = SW.Physics.groundBelow(world, d.x, d.y - 10, 30);
          if (gb !== Infinity && d.vy > 0 && d.y >= d.y - 10 + gb - 6) {
            d.y = d.y - 10 + gb - 6;
            d.vy *= -0.35;
            d.vx *= 0.7;
          }
        }
        if (dist < 26 && d.t > 0.2) {
          this.collect(world, d.kind, d.x, d.y);
          world.drops.splice(i, 1);
        } else if (d.life <= 0 || d.y > lvl.bottom + 200) world.drops.splice(i, 1);
      }
      // checkpoints
      for (const c of lvl.checkpoints) {
        if (!c.on && px > c.x - 10 && Math.abs(p.y + p.h - c.y) < 200) {
          lvl.checkpoints.forEach((o) => (o.current = false));
          c.on = true;
          c.current = true;
          world.checkpoint = c;
          if (c.x > 300) {
            SW.Audio.sfx("checkpoint");
            FX().word(c.x, c.y - 90, "CHECKPOINT!", 0.9, "#9dff6a");
            p.heal(Math.round(p.maxHp * 0.25));
          }
        }
      }
    },

    // ---------- drawing ----------
    drawToken(ctx, x, y, t, scale = 1) {
      const spin = Math.cos(t * 3);
      ctx.save();
      ctx.translate(x, y + Math.sin(t * 2.5) * 3);
      ctx.scale(Math.max(0.15, Math.abs(spin)) * scale, scale);
      ctx.fillStyle = "#e8f6ff";
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      SW.Draw.web(ctx, 0, 0, 8, "#5a8ac8", 6, 2, 1);
      ctx.restore();
    },

    drawSymbol(ctx, x, y, t, faded) {
      ctx.save();
      ctx.translate(x, y + Math.sin(t * 2) * 4);
      if (!faded && SW.Rig.glow) {
        ctx.shadowColor = "#ffd23f";
        ctx.shadowBlur = 20;
      }
      ctx.globalAlpha = faded ? 0.35 : 1;
      ctx.fillStyle = "#c8202a";
      ctx.strokeStyle = "#ffd23f";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.shadowBlur = 0;
      SW.Draw.spider(ctx, 0, -1, 1.35, "#120d1c");
      ctx.restore();
    },

    drawPickup(ctx, kind, x, y, t) {
      ctx.save();
      ctx.translate(x, y + Math.sin(t * 3) * 3);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      if (kind === "health") {
        ctx.fillStyle = "#ff4a5e";
        ctx.beginPath();
        ctx.moveTo(0, 8);
        ctx.bezierCurveTo(-14, -2, -8, -14, 0, -6);
        ctx.bezierCurveTo(8, -14, 14, -2, 0, 8);
        ctx.fill();
        ctx.stroke();
      } else if (kind === "web") {
        ctx.fillStyle = "#9adfff";
        SW.Draw.roundRect(ctx, -7, -10, 14, 20, 4);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(-3, -6, 6, 3);
      } else if (kind === "power") {
        ctx.fillStyle = "#ff7ad9";
        ctx.beginPath();
        ctx.arc(0, 0, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        SW.Draw.spider(ctx, 0, 0, 0.6, "#ffffff");
      } else this.drawToken(ctx, 0, 0, t);
      ctx.restore();
    },

    draw(ctx, world, t) {
      const cam = world.cam;
      const lvl = world.level;
      const vis = (x, y) => x > cam.x - 40 && x < cam.x + SW.VIEW.w + 40 && y > cam.y - 60 && y < cam.y + SW.VIEW.h + 60;
      for (const tk of lvl.tokens) if (!tk.taken && vis(tk.x, tk.y)) this.drawToken(ctx, tk.x, tk.y, t + tk.t);
      for (const s of lvl.symbols) {
        if (world.symbolsFound[s.i] || !vis(s.x, s.y)) continue;
        this.drawSymbol(ctx, s.x, s.y, t + s.i, s.prev);
      }
      for (const k of lvl.pickups) if (!k.taken && vis(k.x, k.y)) this.drawPickup(ctx, k.kind, k.x, k.y, t);
      for (const d of world.drops) if (vis(d.x, d.y)) this.drawPickup(ctx, d.kind, d.x, d.y, d.t * 3);
      // checkpoints: spider flags
      for (const c of lvl.checkpoints) {
        if (c.x < 300 || !vis(c.x, c.y - 40)) continue;
        ctx.save();
        ctx.strokeStyle = "#3a3a44";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(c.x, c.y);
        ctx.lineTo(c.x, c.y - 80);
        ctx.stroke();
        ctx.fillStyle = c.on ? "#c8202a" : "#5a5a64";
        ctx.beginPath();
        ctx.moveTo(c.x, c.y - 80);
        ctx.lineTo(c.x + 36 + Math.sin(t * 5) * 3, c.y - 70);
        ctx.lineTo(c.x, c.y - 58);
        ctx.fill();
        ctx.strokeStyle = "#120d1c";
        ctx.lineWidth = 1.5;
        ctx.stroke();
        if (c.on) SW.Draw.spider(ctx, c.x + 13, c.y - 70, 0.6, "#120d1c");
        ctx.restore();
      }
      // civilians waiting to be rescued
      for (const n of lvl.npcs) {
        if (n.gone || !vis(n.x, n.y - 30)) continue;
        if (!n.look) n.look = NPC_LOOKS[(Math.round(n.x / 7) % NPC_LOOKS.length + NPC_LOOKS.length) % NPC_LOOKS.length];
        const anim = n.rescued ? "wave" : "cower";
        n.pose = SW.Poses.blend(n.pose, SW.Poses.get(anim, t), 0.3);
        ctx.save();
        if (n.rescued) ctx.globalAlpha = Math.max(0, 1 - (n.fade || 0));
        SW.Rig.draw(ctx, n.x, n.y, -1, n.pose, n.look, t);
        ctx.restore();
        if (!n.rescued) {
          SW.Draw.text(ctx, "HELP!", n.x, n.y - 74 + Math.sin(t * 6) * 2, { size: 14, color: "#ffffff", align: "center" });
          if (Math.abs(world.player.cx - n.x) < 70) SW.Draw.text(ctx, "E", n.x, n.y - 92, { size: 18, color: "#ffd23f", align: "center" });
        }
      }
    },
  };

  const NPC_LOOKS = [
    { scale: 0.8, head: "#e0b898", face: null, eyes: { style: "face" }, torso: "#f4f4f8", arms: ["#f4f4f8", "#f4f4f8", "#e0b898"], legs: ["#3a4a6a", "#3a4a6a", "#2a2a2a"], hair: (ctx, hr) => { ctx.fillStyle = "#4a2a1a"; ctx.beginPath(); ctx.ellipse(-hr * 0.15, -hr * 0.55, hr, hr * 0.55, -0.1, Math.PI, 0); ctx.fill(); } },
    { scale: 0.8, head: "#a8724e", face: null, eyes: { style: "face" }, torso: "#f4f4f8", arms: ["#f4f4f8", "#f4f4f8", "#a8724e"], legs: ["#2a2a3a", "#2a2a3a", "#2a2a2a"], hair: (ctx, hr) => { ctx.fillStyle = "#1a1a1a"; ctx.beginPath(); ctx.ellipse(-hr * 0.2, -hr * 0.5, hr * 1.05, hr * 0.7, -0.1, Math.PI, 0); ctx.fill(); } },
    { scale: 0.8, head: "#f0d0b0", face: null, eyes: { style: "goggles", color: "#9adfff", frame: "#3a3a44" }, torso: "#f4f4f8", arms: ["#f4f4f8", "#f4f4f8", "#f0d0b0"], legs: ["#5a4a3a", "#5a4a3a", "#2a2a2a"], hair: (ctx, hr) => { ctx.fillStyle = "#e8c860"; ctx.beginPath(); ctx.ellipse(-hr * 0.2, -hr * 0.5, hr, hr * 0.6, -0.1, Math.PI, 0); ctx.fill(); } },
  ];

  SW.Collectibles = Collectibles;
})(window.SW);
