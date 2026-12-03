/*
 * Spidey: the player character. Walking that ramps into running, jumping and double
 * jumping, wall crawling, ladders, web swinging, a three-hit combo with aerial and dive
 * attacks, dodging with perfect-dodge slow motion, taking damage and the victory pose.
 */
(function (SW) {
  "use strict";
  const U = SW.U;
  const FX = () => SW.FX;
  const Phys = () => SW.Physics;

  const WALK = 215;
  const RUN = 370;
  const JUMP = 770;
  const DJUMP = 690;

  // Ground combo steps.
  const COMBO = [
    { anim: "punch1", dur: 0.24, hit: [0.05, 0.13], dmg: 10, kb: 110, lunge: 90, box: [8, 10, 40, 30] },
    { anim: "punch2", dur: 0.26, hit: [0.06, 0.15], dmg: 11, kb: 130, lunge: 110, box: [8, 10, 42, 30] },
    { anim: "kick", dur: 0.36, hit: [0.08, 0.2], dmg: 17, kb: 340, kbY: -240, lunge: 160, box: [6, 18, 50, 32], kick: true, heavy: true },
  ];

  class Spidey {
    constructor(world, x, y) {
      this.world = world;
      this.w = 26;
      this.h = 58;
      this.x = x;
      this.y = y - this.h;
      this.vx = 0;
      this.vy = 0;
      this.face = 1;
      this.state = "move";
      this.t = 0;
      this.animT = 0;
      this.stats = SW.Progression.stats();
      this.hp = this.maxHp = this.stats.maxHp;
      this.web = this.maxWeb = this.stats.maxWeb;
      this.power = 0;
      this.team = 0;
      this.inv = 0;
      this.dodgeCD = 0;
      this.webCD = 0;
      this.shootT = 0;
      this.coyote = 0;
      this.jumpBuf = 0;
      this.airJumps = 1;
      this.flipT = 0;
      this.landT = 0;
      this.runT = 0;
      this.atk = null;
      this.comboStep = 0;
      this.comboWindow = 0;
      this.bufferAtk = false;
      this.swing = null;
      this.wallDir = 0;
      this.lockT = 0;
      this.lockAnim = "idle";
      this.special = null;
      this.dead = false;
      this.gdir = 1;
      this.gScale = 1;
      this.pose = null;
      this.tookDamage = false;
      this.lostAllHealth = false;
      this.dodgeHits = 0;
      this.safe = { x: this.x, y: this.y };
      this.lastSafeT = 0;
      const s = SW.Save.data.spidey;
      this.look = SW.Outfits.look(s.outfit, s.accessory);
      this.trail = s.accessory === 7 ? null : s.accessory === 4;
      this.drone = s.accessory === 7 ? { x: this.x, y: this.y - 40 } : null;
    }

    get cx() {
      return this.x + this.w / 2;
    }
    get cy() {
      return this.y + this.h / 2;
    }

    addPower(n) {
      const was = this.power;
      this.power = Math.min(100, this.power + n);
      if (was < 100 && this.power >= 100) {
        SW.Audio.sfx("powerReady");
        FX().label(this.cx, this.y - 30, "SPIDER POWER READY!", "#ff7ad9", 14);
      }
    }

    addTeam(n) {
      const was = this.team;
      this.team = Math.min(100, this.team + n);
      if (was < 100 && this.team >= 100) {
        SW.Audio.sfx("powerReady");
        FX().label(this.cx, this.y - 44, "TEAM-UP READY!", "#ffd23f", 14);
        this.world.event("teamReady");
      }
    }

    lock(anim, time) {
      this.state = "locked";
      this.lockAnim = anim;
      this.lockT = time;
      this.lockMax = time;
      this.atk = null;
      if (this.swing) this.swing = null;
    }

    heal(n) {
      this.hp = Math.min(this.maxHp, this.hp + n);
    }

    // Returns true when hurt, "dodged" when the hit was dodged, false otherwise.
    hurt(world, dmg, srcX, opts = {}) {
      if (this.dead || this.state === "victory" || world.state !== "play") return false;
      if (this.state === "dodge" && this.inv > 0) {
        if (!this.perfectDone) {
          this.perfectDone = true;
          SW.Save.data.stats.perfectDodges++;
          FX().slowmo(0.45, 0.3);
          FX().word(this.cx, this.y - 20, "PERFECT DODGE!", 0.9, "#d8a8ff");
          SW.Audio.sfx("perfect");
          this.addPower(14);
          world.event("perfectDodge");
        }
        return "dodged";
      }
      if (this.inv > 0) return false;
      dmg = Math.max(1, Math.round(dmg * world.difficulty.dmgTaken));
      this.hp -= dmg;
      this.tookDamage = true;
      this.inv = 1.1;
      world.combo.count = 0;
      const dir = U.sign(this.cx - srcX) || -this.face;
      this.vx = dir * (opts.kb !== undefined ? Math.max(160, opts.kb) : 220);
      this.vy = -280 * (this.gdir || 1);
      if (this.swing) SW.WebSwing.release(world, this, false);
      this.swing = null;
      this.atk = null;
      this.special = null;
      this.state = "hurt";
      this.hurtT = 0.32;
      if (opts.slow) this.slowT = opts.slow;
      FX().spark(this.cx, this.cy - 8, "#ff5a4e", 8, 260);
      FX().number(this.cx, this.y - 6, dmg, "#ff6a6a", 15);
      FX().shake(5, 0.2);
      FX().flash("#ff2030", 0.12);
      SW.Audio.sfx("hurt");
      SW.Input.vibrate(40);
      world.event("playerHurt", { dmg });
      if (this.hp <= 0) this.die(world);
      return true;
    }

    die(world) {
      this.hp = 0;
      this.dead = true;
      this.lostAllHealth = true;
      this.state = "dead";
      this.deadT = 0;
      this.swing = null;
      this.vy = -420;
      SW.Save.data.stats.deaths++;
      world.onPlayerDown();
    }

    respawn(x, y) {
      this.dead = false;
      this.state = "move";
      this.x = x;
      this.y = y - this.h;
      this.vx = this.vy = 0;
      this.hp = this.maxHp;
      this.web = this.maxWeb;
      this.inv = 2;
      this.swing = null;
      this.atk = null;
      this.special = null;
    }

    // ---------------------------------------------------------------- update
    update(dt, world, input) {
      this.t += dt;
      this.animT += dt;
      const st = this.stats;
      if (this.inv > 0) this.inv -= dt;
      if (this.dodgeCD > 0) this.dodgeCD -= dt;
      if (this.webCD > 0) this.webCD -= dt;
      if (this.shootT > 0) this.shootT -= dt;
      if (this.flipT > 0) this.flipT -= dt;
      if (this.landT > 0) this.landT -= dt;
      if (this.comboWindow > 0) this.comboWindow -= dt;
      else this.comboStep = 0;
      if (this.webEmpty > 0) this.webEmpty -= dt;
      if (this.slowT > 0) this.slowT -= dt;
      this.web = Math.min(this.maxWeb, this.web + 13 * st.recharge * dt * (this.swing ? 0.5 : 1));

      // gravity zones
      const z = Phys().gravityAt(world, this.cx, this.cy);
      const newG = z && z.kind === "flip" ? -1 : 1;
      this.gScale = z && z.kind === "low" ? 0.42 : 1;
      if (newG !== this.gdir) {
        this.gdir = newG;
        this.vy *= 0.3;
        if (this.swing) this.swing = null;
        if (this.state === "wall" || this.state === "climb") this.state = "move";
      }

      if (this.drone) {
        this.drone.x = U.lerp(this.drone.x, this.cx - this.face * 30, 1 - Math.pow(0.05, dt));
        this.drone.y = U.lerp(this.drone.y, this.y - 26 + Math.sin(this.t * 3) * 4, 1 - Math.pow(0.05, dt));
      }
      if (this.trail && (Math.abs(this.vx) > 300 || this.swing) && Math.random() < 0.5) FX().trail(this.cx, this.cy, "rgba(170,230,255,0.6)", 4, 0.4);

      switch (this.state) {
        case "dead":
          this.deadT += dt;
          this.vx *= 0.95;
          Phys().moveBody(this, dt, world);
          return;
        case "victory":
          this.vx = U.approach(this.vx, 0, 1500 * dt);
          Phys().moveBody(this, dt, world);
          return;
        case "hurt":
          this.hurtT -= dt;
          this.vx = U.approach(this.vx, 0, 900 * dt);
          Phys().moveBody(this, dt, world);
          if (this.hurtT <= 0) this.state = "move";
          return;
        case "locked":
          this.lockT -= dt;
          if (this.lockAnim === "finisher") SW.Abilities.updateFinisher(world, this);
          SW.Abilities.updateSpecial(world, this, dt);
          if (this.lockAnim !== "spin" && this.lockAnim !== "airkick") this.vx = U.approach(this.vx, 0, 600 * dt);
          Phys().moveBody(this, dt, world);
          if (this.lockT <= 0) {
            this.state = "move";
            this.special = null;
          }
          return;
        case "swing":
          return this.updateSwing(dt, world, input);
        case "wall":
          return this.updateWall(dt, world, input);
        case "climb":
          return this.updateClimb(dt, world, input);
        case "dodge":
          return this.updateDodge(dt, world, input);
        default:
          return this.updateMove(dt, world, input);
      }
    }

    commonActions(world, input) {
      if (input.pressed("special")) {
        if (SW.Abilities.special(world, this, input)) return true;
      }
      if (input.pressed("teamup") && world.buddy) {
        if (SW.Abilities.teamUp(world, this)) return true;
      }
      if (input.pressed("web")) SW.Abilities.shootWeb(world, this, input);
      return false;
    }

    tryDodge(world, input) {
      if (!input.pressed("dodge") || this.dodgeCD > 0) return false;
      this.state = "dodge";
      this.dodgeT = 0;
      this.dodgeDur = this.stats.dodgeTime;
      this.dodgeDir = input.axis ? U.sign(input.axis) : this.face;
      this.face = this.dodgeDir;
      this.inv = this.dodgeDur * 0.9;
      this.perfectDone = false;
      this.atk = null;
      this.dodgeAir = !this.onGround;
      if (this.dodgeAir) this.vy = Math.min(this.vy, 0) * 0.2;
      SW.Audio.sfx("dodge");
      FX().puff(this.cx, this.y + this.h - 6, "rgba(220,220,230,0.5)", 4, 8, 10);
      SW.Save.data.stats.dodges++;
      return true;
    }

    trySwing(world, input) {
      if (!input.pressed("swing")) return false;
      const a = SW.WebSwing.findAnchor(world, this);
      if (!a) {
        // no anchor: a short web line that misses
        this.missT = 0.25;
        SW.Audio.sfx("whiff");
        return false;
      }
      if (this.onGround) this.vy = -320 * this.gdir;
      this.onGround = false;
      this.ground = null;
      SW.WebSwing.attach(world, this, a);
      this.state = "swing";
      this.atk = null;
      return true;
    }

    startAttack(world, input) {
      // A webbed enemy in reach gets the web finisher.
      const reach = { x: this.face > 0 ? this.x : this.x - 46, y: this.y - 6, w: this.w + 46, h: this.h + 12 };
      const list = world.hittables();
      for (let i = 0; i < list.length; i++) {
        const t = list[i];
        if (!t.dead && t.webbed > 0 && !t.isBoss && U.overlap(reach, t)) {
          SW.Abilities.finisher(world, this, t);
          return;
        }
      }
      if (!this.onGround) {
        if (input.held("down")) {
          this.atk = { anim: "dive", t: 0, dur: 0.6, hit: [0, 0.6], dmg: 15, kb: 220, kbY: -200, box: [-6, 30, this.w + 12, 34], dive: true, hitSet: new Set(), kick: true };
          this.vy = 900 * this.gdir;
          this.vx = this.face * 260;
        } else {
          this.atk = { anim: "airkick", t: 0, dur: 0.3, hit: [0.04, 0.2], dmg: 12, kb: 200, kbY: -120, box: [6, 20, 44, 30], hitSet: new Set(), kick: true };
          this.vy = Math.min(this.vy, 80 * this.gdir);
        }
        SW.Audio.sfx("whiff");
        return;
      }
      if (input.held("up")) {
        this.atk = { anim: "uppercut", t: 0, dur: 0.34, hit: [0.06, 0.18], dmg: 13, kb: 60, kbY: -620, box: [4, -12, 38, 50], hitSet: new Set(), heavy: true, launcher: true };
        SW.Audio.sfx("whiff");
        return;
      }
      const step = this.comboWindow > 0 ? this.comboStep % COMBO.length : 0;
      const c = COMBO[step];
      this.atk = Object.assign({ t: 0, hitSet: new Set() }, c);
      this.comboStep = step + 1;
      this.comboWindow = c.dur + 0.32;
      this.vx = this.face * c.lunge;
      SW.Audio.sfx("whiff");
    }

    updateAttack(dt, world, input) {
      const a = this.atk;
      a.t += dt;
      if (input.pressed("attack") && a.t > a.hit[0]) this.bufferAtk = true;
      if (a.t >= a.hit[0] && a.t <= a.hit[1]) {
        const b = a.box;
        const box = { x: this.face > 0 ? this.x + b[0] : this.x + this.w - b[0] - b[2], y: this.gdir > 0 ? this.y + b[1] : this.y + this.h - b[1] - b[3], w: b[2], h: b[3] };
        const st = this.stats;
        const combo = 1 + st.combo * Math.min(15, world.combo.count);
        const n = SW.Combat.melee(world, box, { dmg: a.dmg * st.atk * combo, kb: a.kb, kbY: a.kbY, heavy: a.heavy, kick: a.kick, from: "spidey", source: "melee", launcher: a.launcher }, a.hitSet);
        if (n && a.dive) {
          // bounce off what we dove into
          this.vy = -520 * this.gdir;
          this.airJumps = 1;
          a.t = a.dur;
        }
      }
      if (a.dive && this.onGround) {
        a.t = a.dur;
        FX().ring(this.cx, this.y + this.h, 60, "#fff", 0.25, 4);
        FX().shake(4, 0.15);
        SW.Combat.area(world, this.cx, this.y + this.h - 10, 70, { dmg: 8 * this.stats.atk, kb: 200, kbY: -180, from: "spidey", source: "melee" });
      }
      if (a.t >= a.dur) {
        this.atk = null;
        if (this.bufferAtk) {
          this.bufferAtk = false;
          this.startAttack(world, input);
        }
      }
    }

    updateMove(dt, world, input) {
      const onG = this.onGround;
      const axis = input.axis * (this.slowT > 0 ? 0.5 : 1);
      const gdir = this.gdir;
      if (this.tryDodge(world, input)) return;
      if (this.trySwing(world, input)) return;
      if (this.commonActions(world, input)) return;
      if (input.pressed("attack") && !this.atk) this.startAttack(world, input);
      else if (input.pressed("attack") && this.atk) this.bufferAtk = true;
      if (input.pressed("interact")) world.interact(this);

      // horizontal movement
      const attacking = this.atk && !this.atk.dive && this.atk.anim !== "airkick";
      if (axis && !attacking) {
        this.face = axis > 0 ? 1 : -1;
        if (onG) this.runT += dt;
      } else this.runT = 0;
      const top = (this.runT > 0.28 || Math.abs(axis) > 0.95 && this.runT > 0.15 ? RUN : WALK) * Math.abs(axis);
      if (onG) {
        if (attacking) this.vx = U.approach(this.vx, 0, 900 * dt);
        else if (axis) this.vx = U.approach(this.vx, top * Math.sign(axis), (Math.sign(axis) === Math.sign(this.vx) ? 2000 : 3600) * dt);
        else this.vx = U.approach(this.vx, 0, 2800 * dt);
      } else if (!this.atk || !this.atk.dive) {
        // air control keeps swing momentum
        const maxAir = Math.max(RUN, Math.abs(this.vx));
        if (axis) this.vx = U.clamp(this.vx + axis * 1500 * dt, -maxAir, maxAir);
        else this.vx *= Math.pow(0.6, dt);
        if (Math.abs(this.vx) > RUN) this.vx = U.approach(this.vx, Math.sign(this.vx) * RUN, 180 * dt);
      }

      // jumping
      if (onG) {
        this.coyote = 0.1;
        this.airJumps = 1;
      } else if (this.coyote > 0) this.coyote -= dt;
      if (input.pressed("jump")) this.jumpBuf = 0.13;
      else if (this.jumpBuf > 0) this.jumpBuf -= dt;
      if (this.jumpBuf > 0) {
        if (input.held("down") && onG && this.ground && this.ground.type === "oneway") {
          this.dropTimer = 0.25;
          this.jumpBuf = 0;
          this.y += 2;
        } else if (this.coyote > 0) {
          this.vy = -JUMP * gdir;
          this.coyote = 0;
          this.jumpBuf = 0;
          this.jumpHeld = true;
          SW.Audio.sfx("jump");
          FX().puff(this.cx, gdir > 0 ? this.y + this.h : this.y, "rgba(220,220,230,0.5)", 3, 6, 10);
        } else if (this.airJumps > 0 && !onG) {
          this.vy = -DJUMP * gdir;
          this.airJumps--;
          this.jumpBuf = 0;
          this.flipT = 0.42;
          this.jumpHeld = true;
          SW.Audio.sfx("djump");
          FX().ring(this.cx, this.y + this.h, 24, "rgba(255,255,255,0.8)", 0.25, 2);
        }
      }
      if (this.jumpHeld && !input.held("jump") && this.vy * gdir < -280) {
        this.vy *= 0.5;
        this.jumpHeld = false;
      }
      if (this.vy * gdir >= 0) this.jumpHeld = false;

      if (this.atk) this.updateAttack(dt, world, input);

      Phys().moveBody(this, dt, world);

      if (this.onGround && !onG) {
        this.landT = this.vy === 0 ? 0.12 : 0;
        SW.Audio.sfx("land");
        FX().puff(this.cx, gdir > 0 ? this.y + this.h : this.y, "rgba(220,220,230,0.45)", 3, 6, 5);
        if (this.atk && this.atk.anim === "airkick") this.atk = null;
      }
      if (this.onGround && this.ground && !this.ground.moving && !this.ground.crumble && !this.ground.hazardous && this.ground.type !== "oneway") {
        this.lastSafeT += dt;
        if (this.lastSafeT > 0.4) {
          this.safe.x = U.clamp(this.x, this.ground.x + 4, this.ground.x + this.ground.w - this.w - 4);
          this.safe.y = this.ground.y;
        }
      } else this.lastSafeT = 0;

      // footsteps
      if (this.onGround && Math.abs(this.vx) > 100) {
        this.stepT = (this.stepT || 0) - dt * (Math.abs(this.vx) / 200);
        if (this.stepT <= 0) {
          this.stepT = 0.33;
          SW.Audio.sfx("step", { vol: 0.6 });
        }
      }

      // walls and ladders
      if (!this.atk) {
        const ladder = world.ladderAt(this);
        if (ladder && (input.held("up") || (input.held("down") && !this.onGround))) {
          this.state = "climb";
          this.ladder = ladder;
          this.x = ladder.x + ladder.w / 2 - this.w / 2;
          this.vx = this.vy = 0;
          return;
        }
        if (axis && gdir > 0) {
          const dir = Math.sign(axis);
          const wall = Phys().wallBeside(world, this, dir);
          if (wall && (!this.onGround || input.held("up"))) {
            this.state = "wall";
            this.wallDir = dir;
            this.face = dir;
            this.wall = wall;
            this.vx = 0;
            this.vy = 0;
            this.airJumps = 1;
            world.event("wall");
          }
        }
      }
    }

    updateSwing(dt, world, input) {
      if (this.tryDodge(world, input)) {
        this.swing = null;
        return;
      }
      if (input.pressed("attack")) {
        // let go into an aerial kick
        SW.WebSwing.release(world, this, false);
        this.state = "move";
        this.startAttack(world, input);
        return;
      }
      if (input.pressed("web")) SW.Abilities.shootWeb(world, this, input);
      const jump = input.pressed("jump");
      if (jump || !input.held("swing")) {
        SW.WebSwing.release(world, this, jump);
        this.state = "move";
        if (jump) SW.Audio.sfx("djump");
        return;
      }
      if (!SW.WebSwing.step(world, this, dt, input)) {
        SW.WebSwing.release(world, this, false);
        this.state = "move";
      }
    }

    updateWall(dt, world, input) {
      const dir = this.wallDir;
      const wall = Phys().wallBeside(world, this, dir);
      this.vx = 0;
      const ay = input.axisY;
      if (input.pressed("jump")) {
        this.state = "move";
        this.vx = -dir * 430;
        this.vy = -660;
        this.face = -dir;
        this.flipT = 0.3;
        SW.Audio.sfx("jump");
        return;
      }
      if (this.trySwing(world, input)) return;
      if (input.pressed("web")) {
        this.face = -dir;
        SW.Abilities.shootWeb(world, this, input);
        this.face = dir;
      }
      if (input.pressed("dodge") || (input.axis && Math.sign(input.axis) === -dir && Math.abs(input.axis) > 0.6)) {
        this.state = "move";
        this.vx = -dir * 160;
        return;
      }
      if (!wall) {
        // reached the top: mantle onto the roof
        if (ay < 0 || this.vy < 0) {
          this.y -= 8;
          this.vy = -420;
          this.vx = dir * 160;
        }
        this.state = "move";
        return;
      }
      this.vy = ay * 230;
      this.moving = ay !== 0;
      this.noGravity = true;
      Phys().moveBody(this, dt, world);
      this.noGravity = false;
      // keep touching the wall
      if (dir > 0) this.x = Math.min(this.x, wall.x - this.w);
      else this.x = Math.max(this.x, wall.x + wall.w);
      if (this.onGround && ay > 0) this.state = "move";
      if (this.moving && Math.random() < dt * 6) SW.Audio.sfx("step", { vol: 0.4 });
    }

    updateClimb(dt, world, input) {
      const L = this.ladder;
      if (!L || !U.overlap(this, L)) {
        this.state = "move";
        return;
      }
      if (input.pressed("jump")) {
        this.state = "move";
        this.vy = -560;
        this.vx = input.axis * 260;
        return;
      }
      this.vx = 0;
      this.vy = input.axisY * 200;
      this.moving = input.axisY !== 0;
      this.noGravity = true;
      Phys().moveBody(this, dt, world);
      this.noGravity = false;
      if (this.y + this.h < L.y + 4) {
        // top of the ladder
        this.y = L.y - this.h;
        this.vy = 0;
        this.state = "move";
      }
      if (this.onGround && input.axisY > 0) this.state = "move";
    }

    updateDodge(dt, world, input) {
      this.dodgeT += dt;
      const k = this.dodgeT / this.dodgeDur;
      const speed = this.dodgeAir ? 470 : 560;
      this.vx = this.dodgeDir * speed * (1 - k * 0.5);
      if (this.dodgeAir) this.vy = Math.min(this.vy, 120);
      Phys().moveBody(this, dt, world);
      if (Math.random() < 0.6) FX().trail(this.cx, this.cy, "rgba(200,210,255,0.35)", 9, 0.18);
      if (this.dodgeT >= this.dodgeDur) {
        this.state = "move";
        this.dodgeCD = this.stats.dodgeCD;
        this.vx *= 0.5;
      }
    }

    victory() {
      this.state = "victory";
      this.swing = null;
      this.atk = null;
      this.animT = 0;
    }

    // ---------------------------------------------------------------- drawing
    currentPose() {
      const t = this.animT;
      const P = SW.Poses;
      const vs = SW.Save.data.spidey.victory;
      switch (this.state) {
        case "dead":
          return P.get("ko", t);
        case "victory":
          return P.get("victory", t, 0, { style: vs });
        case "swing":
          return P.get("swing", t, 0, { rot: this.swingRot || 0 });
        case "wall":
          return P.get("wall", t, 0, { moving: this.moving });
        case "climb":
          return P.get("climb", t, 0, { moving: this.moving });
        case "dodge":
          return this.dodgeAir ? P.get("dash", t) : P.get("roll", t, this.dodgeT / this.dodgeDur);
        case "hurt":
          return P.get("hurt", t, 0, { air: !this.onGround });
        case "locked":
          return P.get(this.lockAnim, t, 1 - this.lockT / (this.lockMax || 1));
      }
      if (this.atk) return P.get(this.atk.anim, t);
      if (this.shootT > 0) return P.get(this.onGround ? "shoot" : "shootAir", t, 0, { aim: this.aim || 0, air: !this.onGround });
      if (!this.onGround) {
        if (this.flipT > 0) return P.get("flip", t, 1 - this.flipT / 0.42);
        return this.vy * this.gdir < 0 ? P.get("jump", t) : P.get("fall", t);
      }
      if (this.landT > 0) return P.get("land", t);
      const sp = Math.abs(this.vx);
      if (sp > 260) return P.get("run", this.t);
      if (sp > 25) return P.get("walk", this.t);
      if (SW.Input.held("down")) return P.get("crouch", t);
      return P.get("idle", this.t);
    }

    draw(ctx, world) {
      const target = this.currentPose();
      const snap = this.state === "dodge" || this.state === "locked" || this.flipT > 0 || this.state === "swing";
      this.pose = SW.Poses.blend(this.pose, target, snap ? 1 : 0.35);
      if (this.swing) SW.WebSwing.draw(ctx, this);
      if (this.missT > 0) {
        this.missT -= 1 / 60;
        ctx.strokeStyle = `rgba(240,246,255,${this.missT * 3})`;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(this.cx, this.y + 10);
        ctx.lineTo(this.cx + this.face * 120, this.y - 220 * (1 - this.missT * 2));
        ctx.stroke();
      }
      const flicker = this.inv > 0 && this.state !== "dodge" && this.state !== "locked" && Math.floor(this.t * 20) % 2 === 0;
      const flip = this.gdir < 0;
      const fx = this.cx;
      const fy = flip ? this.y : this.y + this.h;
      if (this.look.glowColor && SW.Rig.glow) {
        ctx.save();
        ctx.shadowColor = this.look.glowColor;
        ctx.shadowBlur = 14;
      }
      SW.Rig.draw(ctx, fx, fy, this.face, this.pose, this.look, this.t, { alpha: flicker ? 0.45 : 1, flipY: flip });
      if (this.look.glowColor && SW.Rig.glow) ctx.restore();
      if (this.drone) {
        const d = this.drone;
        ctx.save();
        ctx.translate(d.x, d.y);
        ctx.fillStyle = "#9aa6b8";
        ctx.strokeStyle = "#120d1c";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.ellipse(0, 0, 7, 4, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#ff3b3b";
        ctx.beginPath();
        ctx.arc(2, 0, 1.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "rgba(255,255,255,0.6)";
        ctx.beginPath();
        ctx.moveTo(-9, -5 + Math.sin(this.t * 40));
        ctx.lineTo(9, -5 - Math.sin(this.t * 40));
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  SW.Spidey = Spidey;
})(window.SW);
