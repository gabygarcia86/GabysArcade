/*
 * Game world: one playable level. Owns Spidey, the buddy, enemies, bosses, hazards,
 * props and collectibles; runs triggers (enemy spawns, boss arenas, checkpoints, hints);
 * handles damage zones, falling, lives and respawns; and reports the result when the
 * level is won or lost.
 */
(function (SW) {
  "use strict";
  const U = SW.U;
  const FX = () => SW.FX;
  const GY = SW.GY;

  const MAX_ACTIVE = 14;

  class World {
    constructor(app, levelIndex) {
      this.app = app;
      this.levelIndex = levelIndex;
      this.def = SW.LEVELS[levelIndex];
      this.level = SW.Levels.build(levelIndex);
      this.bg = new SW.LevelArt.Background(this.def.theme, SW.Save.data.settings.quality);
      this.difficulty = { dmgTaken: 1 + levelIndex * 0.012, enemyHp: 1, bossHp: 1, bossDmg: 1 };
      this.cam = new SW.Camera({ x0: 0, x1: this.level.width, y0: this.level.top, y1: GY + 120 });
      this.time = 0;
      this.t = 0;
      this.state = "play";
      this.alive = true;
      this.score = 0;
      this.tokens = 0;
      this.xp = 0;
      this.kills = 0;
      this.lives = 3;
      this.secretsFound = 0;
      this.rescued = 0;
      this.combo = { count: 0, timer: 0, best: 0 };
      this.enemies = [];
      this.boss = null;
      this.arena = null;
      this.hazards = this.level.hazards.slice();
      this.beams = [];
      this.traps = [];
      this.attackTokens = 0;
      this.maxAttackers = 2 + (levelIndex >= 8 ? 1 : 0);
      this.alarm = 0;
      this.radar = 0;
      this.fog = 0;
      this.storm = 0;
      this.hint = null;
      this.banner = null;
      this.card = null;
      this.checkpoint = this.level.checkpoints[0];
      SW.Combat.init();
      FX().clear();
      SW.Collectibles.prepare(this);
      this.player = new SW.Spidey(this, this.level.spawnX, GY);
      this.buddy = this.def.buddy ? new SW.Buddy(this, this.def.buddy, this.level.spawnX - 40, GY) : null;
      this.cam.snap(this.player.cx, this.player.cy);
      this.objective = this.def.objective;
      this.rescueTotal = this.level.npcs.length;
      this.webSwitches = this.level.props.filter((p) => p.kind === "webswitch").map((p) => this.makeSwitch(p));
      this.hittableList = [];
      SW.Touch.setAvailable("teamup", !!this.buddy);
      if (this.buddy) setTimeout(() => this.alive && this.buddy && this.buddy.say("start", true), 1200);
    }

    // ---------------------------------------------------------------- helpers
    event(name, data) {
      if (this.buddy) this.buddy.onEvent(name, data);
      if (name === "combo" && this.combo.count > SW.Save.data.stats.maxCombo) SW.Save.data.stats.maxCombo = this.combo.count;
    }

    addScore(n) {
      this.score += Math.max(0, Math.round(n));
    }

    hittables() {
      const list = this.hittableList;
      list.length = 0;
      for (const e of this.enemies) if (!e.dead && !e.dying) list.push(e);
      if (this.boss) for (const h of this.boss.hittables()) list.push(h);
      const x0 = this.cam.x - 200;
      const x1 = this.cam.x + SW.VIEW.w + 200;
      for (const b of this.breakables) if (!b.off && b.x < x1 && b.x + b.w > x0) list.push(b);
      for (const s of this.webSwitches) if (!s.prop.used && s.x < x1 && s.x + s.w > x0) list.push(s);
      return list;
    }

    makeSwitch(p) {
      return {
        prop: p,
        x: p.x - 18,
        y: p.y - 18,
        w: 36,
        h: 36,
        dead: false,
        untargetable: true,
        noCombo: true,
        hurt: (world, hit) => {
          if (p.used) return 0;
          if (hit.source !== "web") {
            FX().word(p.x, p.y - 20, "WEB IT!", 0.8, "#ffd23f");
            return 0;
          }
          p.used = true;
          if (p.gate) this.openGate(p.gate);
          SW.Audio.sfx("unlock");
          FX().word(p.x, p.y - 30, "SWITCH HIT!", 1, "#9dff6a");
          return 1;
        },
      };
    }

    openGate(g) {
      g.off = true;
      FX().debris(g.x + g.w / 2, g.y + g.h / 2, "#5a6270", 10);
      FX().shake(6, 0.3);
      SW.Audio.sfx("break");
    }

    spawnEnemy(type, x, y, opts = {}) {
      if (!SW.ENEMY_TYPES[type]) return null;
      const e = new SW.Enemy(this, type, x, y, opts);
      this.enemies.push(e);
      return e;
    }

    addHazard(h) {
      const hz = Object.assign({ dmg: 8, temp: true }, h);
      hz.warnLeft = hz.warn || 0;
      hz.lifeLeft = hz.life || 3;
      this.hazards.push(hz);
      return hz;
    }

    addBeam(b) {
      this.beams.push(Object.assign({ life: 0.2 }, b));
    }

    addTrap(t) {
      this.traps.push(Object.assign({ tick: 0 }, t));
    }

    clearEnemyShots() {
      SW.Combat.shots.each((s) => {
        if (s.team === "enemy") s.active = false;
      });
      this.beams.length = 0;
      this.hazards = this.hazards.filter((h) => !h.temp);
    }

    hiddenSymbolNear(x, r) {
      return this.level.symbols.some((s) => s.hidden && !this.symbolsFound[s.i] && Math.abs(s.x - x) < r);
    }

    ladderAt(p) {
      for (const L of this.level.ladders) if (U.overlap(p, L)) return L;
      return null;
    }

    prizeToast(prize) {
      const parts = [`+${prize.xp} XP`, "New collection artwork"];
      if (prize.accessory >= 0) parts.push(`Accessory: ${SW.Outfits.ACCESSORIES[prize.accessory].name}`);
      if (prize.victory >= 0) parts.push(`Victory pose: ${SW.Outfits.VICTORIES[prize.victory].name}`);
      SW.toast && SW.toast(`🕷 All 3 Spider symbols! Prize: ${parts.join(" · ")}`, "gold", 6000);
      SW.Audio.sfx("unlock");
    }

    bossCard(info) {
      this.card = { name: info.name, title: info.title, t: 0 };
    }

    showBanner(text, color = "#ffd23f", time = 2.5) {
      this.banner = { text, color, t: 0, time };
    }

    // ---------------------------------------------------------------- interaction
    interact(p) {
      // rescue civilians
      for (const n of this.level.npcs) {
        if (!n.rescued && Math.abs(n.x - p.cx) < 70 && Math.abs(n.y - (p.y + p.h)) < 80) {
          n.rescued = true;
          n.fade = 0;
          this.rescued++;
          SW.Save.data.stats.rescues++;
          this.addScore(1500);
          this.xp += 60;
          SW.Audio.sfx("heal");
          FX().word(n.x, n.y - 80, "RESCUED!", 1.1, "#9dff6a");
          FX().webBits(n.x, n.y - 30, 8);
          this.event("rescue");
          this.updateObjective();
          return true;
        }
      }
      for (const pr of this.level.props) {
        if (Math.abs(pr.x - p.cx) > 70 || Math.abs(pr.y - (p.y + p.h)) > 130) continue;
        if (pr.kind === "lever" && !pr.used) {
          pr.used = true;
          if (pr.gate) this.openGate(pr.gate);
          SW.Audio.sfx("unlock");
          FX().word(pr.x, pr.y - 50, "GATE OPEN!", 1, "#9dff6a");
          return true;
        }
        if ((pr.kind === "valve" || pr.kind === "rod" || pr.kind === "emitter") && pr.cd <= 0) {
          pr.cd = pr.kind === "valve" ? 6 : 8;
          if (pr.kind === "valve") {
            pr.spray = 1.5;
            SW.Audio.sfx("splash");
          } else SW.Audio.sfx(pr.kind === "rod" ? "zap" : "alarm");
          if (this.boss && this.boss.state === "fight" && this.boss.def.onProp) this.boss.def.onProp(this.boss, this, pr);
          return true;
        }
      }
      return false;
    }

    nearInteractable() {
      const p = this.player;
      for (const n of this.level.npcs) if (!n.rescued && Math.abs(n.x - p.cx) < 70 && Math.abs(n.y - (p.y + p.h)) < 80) return true;
      for (const pr of this.level.props) {
        if (Math.abs(pr.x - p.cx) > 70 || Math.abs(pr.y - (p.y + p.h)) > 130) continue;
        if ((pr.kind === "lever" && !pr.used) || (["valve", "rod", "emitter"].includes(pr.kind) && pr.cd <= 0)) return true;
      }
      return false;
    }

    updateObjective() {
      const def = this.def;
      if (this.arena && this.boss && this.boss.state !== "defeated") {
        this.objective = `Defeat ${this.boss.def.name.toLowerCase().replace(/(^|[\s-])\w/g, (m) => m.toUpperCase())}`;
        return;
      }
      const subDone = this.level.arenas.some((a) => a.kind === "sub" && a.done);
      let text = subDone ? def.after : def.objective;
      if (def.rescue) text += ` (${this.rescued}/${this.rescueTotal} rescued)`;
      this.objective = text;
    }

    // ---------------------------------------------------------------- kills, death, victory
    onKill(e, hit, silent) {
      if (silent || e.minion && e.illusion) return;
      this.kills++;
      SW.Save.data.stats.kills++;
      this.addScore(e.score || 150);
      this.xp += e.xp || 20;
      this.player.addPower(e.big ? 8 : 4);
      if (this.combo.count >= 10 && this.combo.count % 10 === 0) this.event("combo");
      SW.Collectibles.drop(this, e.cx, e.y + e.h / 2, e.type === "robber" ? "tokens" : "enemy");
      this.event("kill");
    }

    onBossDown(b) {
      this.bossDownT = 3.4;
      this.downBoss = b;
      const st = SW.Save.data.stats;
      const list = b.sub ? st.subBosses : st.bosses;
      if (!list.includes(b.id)) list.push(b.id);
      this.addScore(b.sub ? 6000 : 12000);
      this.xp += b.sub ? 350 : 900;
      this.player.inv = 3;
      // minions flee
      this.enemies.forEach((e) => {
        if (e.minion && !e.dying) e.die(this, { dir: 1 });
      });
      SW.Audio.music(this.def.music);
      if (b.def.defeat) {
        b.say = b.def.defeat;
        b.sayT = 3;
      }
    }

    finishBoss() {
      const b = this.downBoss;
      this.downBoss = null;
      const a = this.arena;
      SW.Collectibles.drop(this, b.cx, b.y, "boss");
      if (a) {
        a.done = true;
        a.walls.forEach((w) => (w.off = true));
        this.cam.unlock();
        this.arena = null;
      }
      this.boss = null;
      SW.Save.write();
      SW.Achievements.check(this);
      if (b.sub) {
        this.showBanner(`${b.def.name} DEFEATED!`, "#9dff6a");
        this.updateObjective();
      } else this.completeLevel();
    }

    onPlayerDown() {
      this.lives--;
      this.state = "down";
      this.downT = 0;
      SW.Audio.music("defeat");
      FX().slowmo(0.6, 0.4);
    }

    fellOff() {
      const p = this.player;
      const dmg = Math.round(p.maxHp * 0.15);
      p.hp -= dmg;
      FX().number(p.cx, p.y, dmg, "#ff6a6a", 15);
      SW.Audio.sfx("hurt");
      p.tookDamage = true;
      if (p.hp <= 0) {
        p.die(this);
        return;
      }
      let sx = p.safe.x;
      let sy = p.safe.y;
      if (this.arena) {
        sx = this.arena.x0 + 80;
        sy = this.arena.floor;
      }
      p.respawn(sx + p.w / 2, sy);
      p.hp = Math.max(1, p.hp);
      p.inv = 1.5;
      this.cam.snap(p.cx, p.cy);
      FX().word(p.cx, p.y - 20, "WHOA!", 1, "#ffffff");
    }

    respawnAtCheckpoint() {
      const p = this.player;
      let c = this.checkpoint || this.level.checkpoints[0];
      let x = c.x;
      let y = c.y;
      if (this.arena) {
        x = this.arena.x0 + 80;
        y = this.arena.floor;
        if (this.boss) this.boss.hp = Math.min(this.boss.maxHp, this.boss.hp + this.boss.maxHp * 0.15);
      }
      p.respawn(x, y);
      if (this.buddy) this.buddy.teleportTo(this, x - 60, y);
      this.cam.snap(p.cx, p.cy);
      this.state = "play";
      this.clearEnemyShots();
      SW.Audio.music(this.arena ? (this.arena.kind === "boss" ? (this.levelIndex >= 18 ? "finalboss" : "boss") : "boss") : this.def.music);
      this.showBanner(`${this.lives} ${this.lives === 1 ? "LIFE" : "LIVES"} LEFT`, "#ff7a6a", 2);
    }

    completeLevel() {
      if (this.state === "victory") return;
      this.state = "victory";
      this.victoryT = 0;
      this.player.victory();
      SW.Audio.music("victory");
      FX().flash("#ffffff", 0.3);
      for (let i = 0; i < 6; i++) setTimeout(() => this.alive && FX().spark(this.player.cx + U.rand(-200, 200), this.player.y - U.rand(40, 200), U.pick(["#ffd23f", "#ff5a4e", "#5ad1ff", "#9dff6a"]), 16, 340), i * 250);
      this.showBanner("MISSION COMPLETE!", "#ffd23f", 3);
    }

    results() {
      const time = this.time;
      const p = this.player;
      const perfect = !p.lostAllHealth;
      const timeBonus = Math.round(U.clamp((600 - time) * 10, 0, 5000));
      const perfectBonus = perfect ? 5000 : 0;
      const tokenBonus = this.tokensTotal ? Math.round((this.tokens / this.tokensTotal) * 3000) : 0;
      const completion = 5000;
      const total = this.score + timeBonus + perfectBonus + tokenBonus + completion;
      return {
        levelIndex: this.levelIndex,
        score: total,
        base: this.score,
        timeBonus,
        perfectBonus,
        tokenBonus,
        completion,
        time,
        tokens: this.tokens,
        tokensTotal: this.tokensTotal,
        symbols: this.symbolsFound.slice(),
        perfect,
        xp: this.xp,
        kills: this.kills,
        bestCombo: this.combo.best,
        secrets: this.secretsFound,
      };
    }

    // ---------------------------------------------------------------- update
    update(dt) {
      const input = SW.Input;
      const p = this.player;
      this.t += dt;
      const scale = FX().timeScale(dt);
      dt *= scale;
      this.time += dt;
      FX().update(dt);
      if (this.banner && (this.banner.t += dt) > this.banner.time) this.banner = null;
      if (this.card && (this.card.t += dt) > 3) this.card = null;
      if (this.hint && (this.hint.t += dt) > 7) this.hint = null;
      if (this.alarm > 0) this.alarm -= dt;
      if (this.radar > 0) this.radar -= dt;
      if (this.fog > 0) this.fog -= dt;
      if (this.storm > 0) this.storm -= dt;
      if (this.combo.timer > 0) {
        this.combo.timer -= dt;
        if (this.combo.timer <= 0) this.combo.count = 0;
      }
      SW.Physics.updateSolids(this, dt);

      // player
      if (this.state === "play" || this.state === "victory") p.update(dt, this, input);
      else if (this.state === "down") {
        p.update(dt, this, input);
        this.downT += dt;
        if (this.downT > 2) {
          if (this.lives > 0) this.respawnAtCheckpoint();
          else {
            this.state = "over";
            this.app.gameOver(this);
            return;
          }
        }
      }
      if (p.y > this.level.bottom && !p.dead && this.state === "play") this.fellOff();
      if (this.buddy) this.buddy.update(dt, this);

      if (this.state === "victory") {
        this.victoryT += dt;
        this.cam.follow(p, dt);
        if (this.victoryT > 3.2 && !this.reported) {
          this.reported = true;
          this.app.levelComplete(this);
        }
        return;
      }

      // triggers
      this.updateSpawns();
      this.updateArenas(dt);
      this.updateHints();

      // enemies
      const ax0 = this.cam.x - 700;
      const ax1 = this.cam.x + SW.VIEW.w + 700;
      for (const e of this.enemies) {
        if (e.x < ax0 || e.x > ax1) continue;
        e.update(dt, this);
      }
      if (this.enemies.length) {
        for (let i = this.enemies.length - 1; i >= 0; i--) {
          const e = this.enemies[i];
          if (e.dead) {
            if (e.attack) e.endAttack(this);
            this.enemies.splice(i, 1);
          }
        }
      }
      if (this.boss) this.boss.update(dt, this);
      if (this.bossDownT > 0) {
        this.bossDownT -= dt;
        if (this.bossDownT <= 0) this.finishBoss();
      }

      SW.Combat.update(this, dt);
      this.updateHazards(dt);
      this.updateBeams(dt);
      this.updateTraps(dt);
      this.updateProps(dt);
      SW.Collectibles.update(this, dt);
      this.cam.follow(p, dt);

      // touch buttons
      SW.Touch.setAvailable("interact", this.nearInteractable());
      SW.Touch.setReady("special", p.power >= 100);
      SW.Touch.setReady("teamup", p.team >= 100);
      SW.Save.data.stats.playTime += dt;
    }

    updateSpawns() {
      const p = this.player;
      const active = this.enemies.length;
      for (const s of this.level.spawns) {
        if (s.done || p.x < s.x) continue;
        if (active >= MAX_ACTIVE) break;
        if (this.arena) continue;
        s.done = true;
        for (const e of s.list) this.spawnEnemy(e.type, e.x, e.y, e);
      }
    }

    updateArenas(dt) {
      const p = this.player;
      for (const a of this.level.arenas) {
        if (a.started || a.done) continue;
        if (p.x > a.x0 + 140 && p.x < a.x1) {
          a.started = true;
          this.arena = a;
          a.walls = [
            { x: a.x0 - 30, y: GY - 1400, w: 30, h: 1500, type: "solid", style: "barrier" },
            { x: a.x1, y: GY - 1400, w: 30, h: 1500, type: "solid", style: "barrier" },
          ];
          a.walls.forEach((w) => {
            this.level.solids.push(w);
            this.level.grid.add(w);
          });
          this.cam.lock(a.x0 - 30, a.x1 + 30);
          const def = SW.BOSSES[a.id];
          this.boss = new SW.Boss(this, def, a);
          this.bossCard({ name: def.name, title: def.title });
          this.boss.say = def.intro;
          this.boss.sayT = 3.4;
          if (def.tip) setTimeout(() => this.alive && (this.hint = { text: def.tip, t: 0 }), 2600);
          SW.Audio.music(a.kind === "boss" ? (this.levelIndex >= 18 ? "finalboss" : "boss") : "boss");
          SW.Audio.sfx("roar");
          this.event(a.kind === "boss" ? "boss" : "subBoss");
          this.updateObjective();
          // clear stragglers outside the arena
          this.enemies.forEach((e) => {
            if (e.x < a.x0 - 40 || e.x > a.x1) e.dead = true;
          });
        }
      }
    }

    updateHints() {
      if (!SW.Save.data.settings.hints) return;
      const p = this.player;
      for (const h of this.level.hints) {
        if (!h.shown && p.x > h.x) {
          h.shown = true;
          this.hint = { text: h.text, t: 0 };
        }
      }
    }

    updateHazards(dt) {
      const p = this.player;
      const t = this.time;
      for (let i = this.hazards.length - 1; i >= 0; i--) {
        const hz = this.hazards[i];
        if (hz.temp) {
          if (hz.warnLeft > 0) {
            hz.warnLeft -= dt;
            hz.active = false;
            hz.warning = true;
          } else {
            hz.active = true;
            hz.warning = false;
            hz.lifeLeft -= dt;
            if (hz.lifeLeft <= 0) {
              this.hazards.splice(i, 1);
              continue;
            }
          }
        } else if (hz.period) {
          const cyc = ((t + (hz.phase || 0)) % hz.period) / hz.period;
          hz.active = cyc < hz.on;
          hz.warning = !hz.active && cyc > 1 - 0.6 / hz.period;
        } else if (hz.trap) {
          hz.active = !!hz.sprung;
        } else hz.active = true;
        if (hz.pendulum) {
          const pd = hz.pendulum;
          const a = Math.sin((t / pd.period) * Math.PI * 2) * pd.amp;
          hz.x = pd.ax + Math.sin(a) * pd.len - hz.w / 2;
          hz.y = pd.ay + Math.cos(a) * pd.len - hz.h / 2;
        }
        if (hz.pit || p.dead) continue;
        if (!U.overlap(p, hz)) continue;
        if (hz.trap && !hz.sprung) {
          hz.sprung = true;
          hz.active = true;
          SW.Audio.sfx("hit");
          FX().word(hz.x + hz.w / 2, hz.y - 20, "TRAP!", 0.9, "#ff5a4e");
        }
        if (!hz.active) continue;
        switch (hz.kind) {
          case "sand":
          case "goo":
          case "gas":
            p.slowT = Math.max(p.slowT || 0, 0.5);
            if (hz.kind !== "gas" && p.onGround) p.vy = Math.max(p.vy, 0);
            if (Math.random() < dt * 1.5) p.hurt(this, hz.dmg, hz.x + hz.w / 2, { kb: 100 });
            break;
          case "snare":
            if (!p.snared) {
              p.snared = true;
              p.slowT = 1.6;
              p.hurt(this, hz.dmg, hz.x + hz.w / 2, { kb: 0 });
              setTimeout(() => (p.snared = false), 1600);
            }
            break;
          case "laser":
            if (hz.alarm && this.alarm <= 0) this.raiseAlarm();
            p.hurt(this, hz.dmg, hz.x + hz.w / 2, { kb: 180 });
            break;
          default:
            if (hz.dmg > 0) p.hurt(this, hz.dmg, hz.x + hz.w / 2, { kb: 220 });
        }
      }
      // crushers and trains
      for (const m of this.level.movers) {
        if (m.crush && m.dy > 0 && U.overlap(p, m)) {
          p.hurt(this, 16, m.x + m.w / 2, { kb: 300 });
          p.x = p.cx < m.x + m.w / 2 ? m.x - p.w - 2 : m.x + m.w + 2;
        }
        if (m.hurtSide && m.moving) {
          if (m.started && this.cam.visible(m.x, m.y, m.w + 400, m.h, 300)) SW.Audio.sfx("train", { gap: 1 });
          if (U.overlap(p, m) && p.y + p.h > m.y + 8) {
            p.hurt(this, 18, m.x, { kb: 420 });
            p.y = m.y - p.h - 1;
            p.vy = -360;
          }
          for (const e of this.enemies) if (!e.dying && U.overlap(e, m) && e.y + e.h > m.y + 8) e.hurt(this, { dmg: 999, dir: 1, kb: 500, kbY: -400, heavy: true });
        }
      }
    }

    raiseAlarm() {
      this.alarm = 8;
      SW.Audio.sfx("alarm");
      this.showBanner("ALARM! GUARDS INCOMING!", "#ff5a4e", 2);
      const p = this.player;
      for (let i = 0; i < 3; i++) {
        const types = this.def.roster.filter(([t]) => !["flyer", "turret", "sniper"].includes(SW.ENEMY_TYPES[t].arch));
        const type = U.pick(types)[0];
        const e = this.spawnEnemy(type, p.cx + (i % 2 ? 1 : -1) * U.rand(280, 400), GY, { minion: true });
        if (e) e.forceAggro = true;
      }
    }

    updateBeams(dt) {
      const p = this.player;
      for (let i = this.beams.length - 1; i >= 0; i--) {
        const b = this.beams[i];
        b.life -= dt;
        if (b.life <= 0) {
          this.beams.splice(i, 1);
          continue;
        }
        if (!p.dead && SW.Collision.segRect(b.x1, b.y1, b.x2, b.y2, p) >= 0) {
          const r = p.hurt(this, b.dmg, b.x1, { kb: b.push || 220 });
          if (r === true && b.push) p.vx += U.sign(p.cx - b.x1) * b.push;
        }
      }
    }

    updateTraps(dt) {
      for (let i = this.traps.length - 1; i >= 0; i--) {
        const tr = this.traps[i];
        tr.life -= dt;
        tr.tick -= dt;
        if (tr.tick <= 0) {
          tr.tick = 0.35;
          SW.Combat.area(this, tr.x, tr.y - 40, tr.r, { dmg: tr.dmg, web: 45, kb: 0, from: "special", source: "web", quiet: true });
        }
        if (tr.life <= 0) {
          FX().webBits(tr.x, tr.y - 30, 10);
          this.traps.splice(i, 1);
        }
      }
    }

    updateProps(dt) {
      const p = this.player;
      for (const pr of this.level.props) {
        if (pr.cd > 0) pr.cd -= dt;
        if (pr.kind === "camera" && pr.ang !== undefined && !p.dead) {
          const dx = p.cx - pr.x;
          const dy = p.cy - pr.y;
          const d = Math.hypot(dx, dy);
          const a = Math.atan2(dy, dx);
          if (d < pr.range && Math.abs(a - pr.ang) < 0.28 && this.alarm <= 0) {
            pr.alarmed = true;
            this.raiseAlarm();
          } else if (this.alarm <= 0) pr.alarmed = false;
        } else if (pr.kind === "portal" && pr.to && pr.cd <= 0) {
          if (Math.abs(p.cx - pr.x) < 22 && Math.abs(p.cy - pr.y) < 40) {
            pr.cd = pr.to.cd = 1.2;
            SW.Audio.sfx("portal");
            FX().ring(pr.x, pr.y, 60, "#c87aff", 0.4, 4);
            p.x = pr.to.x - p.w / 2 + (pr.to.island ? -30 : 40);
            p.y = pr.to.y - p.h / 2 - 4;
            p.vx = p.vy = 0;
            p.swing = null;
            if (p.state === "swing") p.state = "move";
            FX().ring(pr.to.x, pr.to.y, 60, "#7ae8ff", 0.4, 4);
          }
        } else if (pr.kind === "exit" && !p.dead && Math.abs(p.cx - pr.x) < 80 && p.y + p.h > pr.y - 120) {
          if (this.def.rescue && this.rescued < this.rescueTotal) {
            if (!this.exitWarned || this.t - this.exitWarned > 4) {
              this.exitWarned = this.t;
              this.showBanner(`RESCUE EVERYONE FIRST! (${this.rescued}/${this.rescueTotal})`, "#ff7a6a", 2.5);
            }
          } else this.completeLevel();
        }
      }
      // reveal fake walls when Spidey walks through them
      for (const s of this.level.solids) {
        if (s.reveal && !s.revealed && U.overlap(p, s)) {
          s.revealed = true;
          SW.Audio.sfx("secret");
          FX().word(s.x + s.w / 2, s.y - 10, "HIDDEN PASSAGE!", 1, "#ffd23f");
          SW.Collectibles.markSecret(this, `${this.levelIndex}:h${Math.round(s.x)}`);
        }
      }
      for (const n of this.level.npcs) {
        if (n.rescued && !n.gone) {
          n.fade = (n.fade || 0) + dt * 0.6;
          if (n.fade > 1) n.gone = true;
        }
      }
    }

    // ---------------------------------------------------------------- drawing
    draw(ctx) {
      const cam = this.cam;
      const t = this.time;
      const W = SW.VIEW.w;
      const H = SW.VIEW.h;
      const Art = SW.LevelArt;
      this.bg.drawSky(ctx, cam, this.t);
      ctx.save();
      cam.apply(ctx);
      const x0 = cam.x - 80;
      const x1 = cam.x + W + 80;
      const lvl = this.level;
      // decor and pits behind everything
      for (const d of lvl.decor) if (d.x > x0 - 300 && d.x < x1 + 300) Art.drawDecor(ctx, d, t);
      for (const hz of this.hazards) if (hz.pit && hz.x < x1 && hz.x + hz.w > x0) Art.drawHazard(ctx, hz, t, cam);
      // movers (trains go behind station platforms)
      for (const m of lvl.movers) if (m.x < x1 && m.x + m.w > x0) Art.drawMover(ctx, m, this.bg, t);
      // ladders
      for (const L of lvl.ladders) {
        if (L.x > x1 || L.x + L.w < x0) continue;
        ctx.strokeStyle = "#5a5a64";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(L.x + 4, L.y);
        ctx.lineTo(L.x + 4, L.y + L.h);
        ctx.moveTo(L.x + L.w - 4, L.y);
        ctx.lineTo(L.x + L.w - 4, L.y + L.h);
        for (let y = L.y + 10; y < L.y + L.h; y += 18) {
          ctx.moveTo(L.x + 4, y);
          ctx.lineTo(L.x + L.w - 4, y);
        }
        ctx.stroke();
      }
      // level geometry
      const solids = lvl.grid.query(x0, x1);
      for (let i = 0; i < solids.length; i++) {
        const s = solids[i];
        if (s.y > cam.y + H + 20 || s.y + Math.min(s.h, 1400) < cam.y - 20) continue;
        if (s.style === "barrier") {
          if (!s.off) {
            ctx.fillStyle = `rgba(255,80,60,${0.25 + Math.sin(this.t * 6) * 0.1})`;
            ctx.fillRect(s.x, cam.y, s.w, H);
          }
          continue;
        }
        if (s.reveal) continue;
        Art.drawSolid(ctx, s, this.bg, t);
      }
      if (this.arena && this.arena.walls) {
        for (const s of this.arena.walls) {
          if (s.off) continue;
          ctx.fillStyle = `rgba(255,80,60,${0.25 + Math.sin(this.t * 6) * 0.1})`;
          ctx.fillRect(s.x, cam.y, s.w, H);
          ctx.strokeStyle = "rgba(255,200,150,0.6)";
          ctx.strokeRect(s.x, cam.y, s.w, H);
        }
      }
      // non-pit hazards
      for (const hz of this.hazards) if (!hz.pit && hz.x < x1 && hz.x + hz.w > x0) Art.drawHazard(ctx, hz, t, cam);
      // anchors
      for (const a of lvl.anchors) if (a.x > x0 && a.x < x1 && a.y > cam.y - 40 && a.y < cam.y + H) Art.drawAnchor(ctx, a, t, cam.y);
      SW.WebSwing.drawHint(ctx, this, this.player, this.t);
      for (const pr of lvl.props) if (pr.x > x0 - 300 && pr.x < x1 + 300) Art.drawProp(ctx, pr, t, this);
      SW.Collectibles.draw(ctx, this, this.t);
      // web traps
      for (const tr of this.traps) {
        ctx.save();
        ctx.globalAlpha = Math.min(1, tr.life);
        SW.Draw.web(ctx, tr.x, tr.y, tr.r * 0.9, "rgba(240,246,255,0.5)", 12, 4, 1.2);
        ctx.restore();
      }
      // characters
      for (const e of this.enemies) if (e.x + e.w > x0 && e.x < x1) e.draw(ctx, this);
      if (this.boss) {
        this.boss.draw(ctx, this);
        if (this.boss.say && (this.boss.sayT === undefined || this.boss.sayT > 0)) SW.Draw.bubble(ctx, this.boss.cx, this.boss.y - 14, this.boss.say, { size: 13, max: 230, minX: cam.x + 6, maxX: cam.x + W - 6 });
      }
      if (this.buddy) this.buddy.draw(ctx, this);
      this.player.draw(ctx, this);
      SW.Combat.draw(ctx, cam);
      // beams
      for (const b of this.beams) {
        ctx.save();
        ctx.strokeStyle = b.color || "#ff3a3a";
        ctx.lineWidth = 7;
        ctx.globalAlpha = 0.35;
        ctx.beginPath();
        ctx.moveTo(b.x1, b.y1);
        ctx.lineTo(b.x2, b.y2);
        ctx.stroke();
        ctx.globalAlpha = 1;
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.restore();
      }
      // Daredevil's radar shows hidden symbols
      if (this.radar > 0) {
        for (const s of lvl.symbols) {
          if (!s.hidden || this.symbolsFound[s.i]) continue;
          ctx.strokeStyle = `rgba(255,60,60,${Math.min(1, this.radar) * (0.5 + Math.sin(this.t * 8) * 0.3)})`;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(s.x, s.y, 30 + Math.sin(this.t * 6) * 4, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
      FX().draw(ctx, cam);
      ctx.restore();

      // atmosphere
      this.bg.drawParticles(ctx, cam, this.t, 1 / 60);
      if (this.def.dark || this.bg.theme.dark) this.drawDarkness(ctx, W, H);
      if (this.fog > 0) {
        ctx.fillStyle = `rgba(120,220,170,${Math.min(0.38, this.fog * 0.22)})`;
        ctx.fillRect(0, 0, W, H);
      }
      if (this.storm > 0) {
        ctx.fillStyle = `rgba(216,184,120,${Math.min(0.5, this.storm * 0.25)})`;
        ctx.fillRect(0, 0, W, H);
      }
      if (this.alarm > 0) {
        ctx.fillStyle = `rgba(255,0,0,${0.08 + Math.sin(this.t * 10) * 0.06})`;
        ctx.fillRect(0, 0, W, H);
      }
      FX().drawScreen(ctx);
    }
  }

  // Darkness for the symbiote lab: light pools around Spidey, the buddy and the boss.
  World.prototype.drawDarkness = function (ctx, W, H) {
    const cam = this.cam;
    if (!this.darkCanvas) this.darkCanvas = document.createElement("canvas");
    const c = this.darkCanvas;
    const scale = 0.5;
    const cw = Math.ceil(W * scale);
    const ch = Math.ceil(H * scale);
    if (c.width !== cw || c.height !== ch) {
      c.width = cw;
      c.height = ch;
    }
    const d = c.getContext("2d");
    d.globalCompositeOperation = "source-over";
    d.clearRect(0, 0, cw, ch);
    d.fillStyle = "rgba(2,0,6,0.88)";
    d.fillRect(0, 0, cw, ch);
    d.globalCompositeOperation = "destination-out";
    const hole = (x, y, r) => {
      const sx = (x - cam.x) * scale;
      const sy = (y - cam.y) * scale;
      const g = d.createRadialGradient(sx, sy, r * 0.25 * scale, sx, sy, r * scale);
      g.addColorStop(0, "rgba(0,0,0,1)");
      g.addColorStop(1, "rgba(0,0,0,0)");
      d.fillStyle = g;
      d.fillRect(sx - r * scale, sy - r * scale, r * 2 * scale, r * 2 * scale);
    };
    const p = this.player;
    hole(p.cx, p.cy, 360);
    if (this.buddy) hole(this.buddy.cx, this.buddy.y + 30, 200);
    if (this.boss) hole(this.boss.cx, this.boss.y + this.boss.h / 2, 260);
    for (const e of this.enemies) if (e.attack && !e.dying) hole(e.cx, e.y + e.h / 2, 110);
    ctx.drawImage(c, 0, 0, W, H);
  };

  SW.World = World;
})(window.SW);
