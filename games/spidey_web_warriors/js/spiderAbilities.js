/*
 * Spidey's abilities: web shooter, web finisher on webbed enemies, the four Spider Power
 * specials (Web Nova, Spinning Web Storm, Web Trap, Aerial Web Combo) and the hand-off to
 * the buddy's team-up attack.
 */
(function (SW) {
  "use strict";
  const U = SW.U;
  const FX = () => SW.FX;

  const WEB_COST = 9;

  const Abilities = {
    WEB_COST,

    shootWeb(world, p, input) {
      if (p.webCD > 0) return false;
      if (p.web < WEB_COST) {
        SW.Audio.sfx("denied", { gap: 0.3 });
        p.webEmpty = 0.4;
        return false;
      }
      p.web -= WEB_COST;
      p.webCD = 0.2;
      p.shootT = 0.22;
      let aim = 0;
      if (input.held("up")) aim = 0.75;
      else if (input.held("down") && !p.onGround) aim = -0.6;
      const sp = 920;
      const gdir = p.gdir || 1;
      const hand = { x: p.x + p.w / 2 + p.face * 18, y: p.y + (gdir > 0 ? 20 : p.h - 20) };
      // Aim assist: lock onto the closest target roughly in front of Spidey.
      let vx = Math.cos(aim) * sp * p.face;
      let vy = -Math.sin(aim) * sp * gdir;
      const base = Math.atan2(vy, vx);
      let best = null;
      let bestD = 560;
      for (const t of world.hittables()) {
        if (t.dead || t.untargetable && !t.prop) continue;
        const tx = t.x + t.w / 2;
        const ty = t.y + t.h / 2;
        const d = Math.hypot(tx - hand.x, ty - hand.y);
        if (d > bestD) continue;
        let da = Math.atan2(ty - hand.y, tx - hand.x) - base;
        while (da > Math.PI) da -= Math.PI * 2;
        while (da < -Math.PI) da += Math.PI * 2;
        if (Math.abs(da) > 0.7) continue;
        bestD = d;
        best = t;
      }
      if (best) {
        const a = Math.atan2(best.y + best.h / 2 - hand.y, best.x + best.w / 2 - hand.x);
        vx = Math.cos(a) * sp;
        vy = Math.sin(a) * sp;
        aim = Math.atan2(-vy * gdir, Math.abs(vx));
      }
      p.aim = aim;
      SW.Combat.spawn({
        x: hand.x,
        y: hand.y,
        vx,
        vy,
        kind: "web",
        team: "player",
        dmg: 4 * p.stats.webDmg,
        web: 36 * p.stats.webStick,
        r: 7,
        life: 0.55,
        kb: 40,
        source: "web",
        from: "spidey",
      });
      SW.Audio.sfx("thwip");
      SW.Save.data.stats.webs++;
      world.event("web");
      return true;
    },

    // A spin-kick that yanks a webbed enemy and breaks the web for big damage.
    finisher(world, p, target) {
      p.lock("finisher", 0.5);
      p.vx = p.face * 120;
      p.vy = p.onGround ? -260 : -120;
      p.inv = Math.max(p.inv, 0.5);
      p.finisherTarget = target;
      p.finisherHit = false;
      SW.Audio.sfx("finisher");
      SW.Save.data.stats.finishers++;
      world.event("finisher");
    },

    updateFinisher(world, p) {
      if (p.finisherHit || p.lockT < 0.22) return;
      p.finisherHit = true;
      const t = p.finisherTarget;
      if (t && !t.dead) {
        t.webbed = 0;
        SW.Combat.hit(world, t, { dmg: 30 * p.stats.atk * (1 + p.stats.combo * 5), dir: p.face, kb: 520, kbY: -380, heavy: true, from: "spidey", source: "finisher", stunTime: 1 });
        FX().webBits(t.x + t.w / 2, t.y + t.h / 2, 10);
        FX().word(t.x + t.w / 2, t.y - 20, "WEB SMASH!", 1.2, "#ffffff");
      }
    },

    // Spider Power specials. Which one depends on ground/air and holding Down.
    special(world, p, input) {
      if (p.power < 100) {
        SW.Audio.sfx("denied", { gap: 0.3 });
        return false;
      }
      p.power = 0;
      SW.Save.data.stats.specials++;
      const dmg = p.stats.special;
      const down = input.held("down");
      SW.Audio.sfx("special");
      FX().flash("#ffffff", 0.2);
      world.event("special");
      if (p.onGround && down) {
        // Web Trap: a web dome that snares everything that walks into it
        p.lock("raise", 0.5);
        world.addTrap({ x: p.x + p.w / 2, y: p.y + p.h, r: 130, life: 9, dmg: 8 * dmg });
        FX().word(p.x + p.w / 2, p.y - 30, "WEB TRAP!", 1.3, "#e8f4ff");
      } else if (p.onGround) {
        // Web Nova: webs and blasts every enemy nearby
        p.lock("raise", 0.9);
        p.special = { kind: "nova", t: 0, done: false, dmg };
        FX().word(p.x + p.w / 2, p.y - 30, "WEB NOVA!", 1.4, "#e8f4ff");
      } else if (down) {
        // Aerial Web Combo: zip from enemy to enemy
        const targets = world
          .hittables()
          .filter((t) => !t.dead && Math.abs(t.x - p.x) < 520 && Math.abs(t.y - p.y) < 340)
          .sort((a, b) => Math.abs(a.x - p.x) - Math.abs(b.x - p.x))
          .slice(0, 6);
        p.lock("airkick", 0.25 + targets.length * 0.18);
        p.special = { kind: "combo", t: 0, targets, i: 0, dmg, next: 0 };
        p.inv = Math.max(p.inv, 0.4 + targets.length * 0.18);
        FX().word(p.x + p.w / 2, p.y - 30, "AERIAL WEB COMBO!", 1.2, "#e8f4ff");
      } else {
        // Spinning Web Storm
        p.lock("spin", 1.1);
        p.special = { kind: "spin", t: 0, tick: 0, dmg };
        p.inv = Math.max(p.inv, 1.1);
        FX().word(p.x + p.w / 2, p.y - 30, "SPINNING WEB STORM!", 1.2, "#e8f4ff");
      }
      return true;
    },

    updateSpecial(world, p, dt) {
      const s = p.special;
      if (!s) return;
      s.t += dt;
      const cx = p.x + p.w / 2;
      const cy = p.y + p.h / 2;
      if (s.kind === "nova") {
        p.vx = 0;
        if (!s.done && s.t > 0.35) {
          s.done = true;
          FX().ring(cx, cy, 380, "#ffffff", 0.5, 8);
          FX().ring(cx, cy, 260, "#bfe6ff", 0.4, 5);
          for (let i = 0; i < 16; i++) {
            const a = (i / 16) * Math.PI * 2;
            FX().add("strand", cx, cy, Math.cos(a) * 700, Math.sin(a) * 700, 0.5, 14, "#f4f6ff", { drag: 0.88 });
          }
          FX().shake(12, 0.4);
          SW.Combat.area(world, cx, cy, 380, { dmg: 42 * s.dmg, web: 120, kb: 320, kbY: -200, heavy: true, from: "special", source: "special" });
        }
      } else if (s.kind === "spin") {
        p.vy = Math.min(p.vy, 30);
        p.vx *= 0.9;
        s.tick -= dt;
        if (s.tick <= 0) {
          s.tick = 0.14;
          FX().ring(cx, cy, 150, "#e8f4ff", 0.2, 3);
          FX().webBits(cx, cy, 3);
          SW.Combat.area(world, cx, cy, 150, { dmg: 9 * s.dmg, web: 30, kb: 160, from: "special", source: "special", quiet: false });
        }
      } else if (s.kind === "combo") {
        s.next -= dt;
        if (s.next <= 0) {
          const t = s.targets[s.i++];
          if (t && !t.dead) {
            const fromX = cx;
            const fromY = cy;
            p.x = t.x + t.w / 2 - p.w / 2 - p.face * 30;
            p.y = Math.min(p.y, t.y - 10);
            p.face = U.sign(t.x + t.w / 2 - p.x - p.w / 2);
            FX().add("strand", fromX, fromY, 0, 0, 0.25, 30, "#f4f6ff", { drag: 1 });
            SW.Combat.hit(world, t, { dmg: 22 * s.dmg, web: 40, dir: p.face, kb: 220, kbY: -260, heavy: true, from: "special", source: "special" });
            SW.Audio.sfx("zip");
          }
          s.next = 0.18;
          p.vx = 0;
          p.vy = -60;
        }
        if (s.i > s.targets.length) p.vy = Math.min(p.vy, 0);
      }
      if (p.lockT <= 0) p.special = null;
    },

    teamUp(world, p) {
      const b = world.buddy;
      if (!b || p.team < 100) {
        SW.Audio.sfx("denied", { gap: 0.3 });
        return false;
      }
      p.team = 0;
      SW.Save.data.stats.teamups++;
      p.lock("raise", 1.6);
      p.inv = Math.max(p.inv, 1.8);
      SW.Audio.sfx("teamup");
      FX().flash("#ffd23f", 0.25);
      FX().slowmo(0.5, 0.5);
      b.startTeamUp(world);
      world.event("teamup");
      return true;
    },
  };

  SW.Abilities = Abilities;
})(window.SW);
