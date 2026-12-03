/*
 * Bosses: the shared boss framework (phases, attack scripts written as generators,
 * stagger and vulnerability windows, decoys, arena props) and the major end-of-level
 * bosses: Vulture, Sandman, Mysterio, Kraven, Electro, Venom, Green Goblin, Kingpin and
 * Doctor Octopus, whose final stage is the giant Octo-Mech.
 */
(function (SW) {
  "use strict";
  const U = SW.U;
  const FX = () => SW.FX;
  const INK = "#120d1c";

  // ---------------------------------------------------------------- script helpers
  function* wait(s) {
    let t = 0;
    while (t < s) t += yield;
  }
  function* walkTo(b, x, speed, maxT = 2.5) {
    let t = 0;
    while (Math.abs(b.cx - x) > 14 && t < maxT) {
      b.vx = U.sign(x - b.cx) * speed;
      b.face = U.sign(b.vx);
      b.anim = speed > 220 ? "run" : "walk";
      t += yield;
      if (b.hitL || b.hitR) break;
    }
    b.vx = 0;
    b.anim = "idle";
  }
  function* leapTo(b, x, height = 220) {
    const G = SW.Physics.GRAVITY;
    const vy = Math.sqrt(2 * G * height);
    const air = (2 * vy) / G;
    b.vy = -vy;
    b.vx = (x - b.cx) / air;
    b.face = U.sign(b.vx) || b.face;
    b.anim = "jump";
    let t = 0;
    yield 0;
    while (!b.onGround && t < 3) t += yield;
    b.vx = 0;
  }
  function* flyTo(b, x, y, speed, maxT = 2.5) {
    let t = 0;
    while (Math.hypot(b.cx - x, b.y - y) > 16 && t < maxT) {
      const a = Math.atan2(y - b.y, x - b.cx);
      b.vx = Math.cos(a) * speed;
      b.vy = Math.sin(a) * speed;
      if (Math.abs(b.vx) > 20) b.face = U.sign(b.vx);
      t += yield;
    }
    b.vx = b.vy = 0;
  }
  function* telegraph(b, s, anim = "windup") {
    b.tele = s;
    b.anim = anim;
    b.vx = 0;
    if (b.fly) b.vy = 0;
    yield* wait(s);
    b.tele = 0;
  }

  // A fake copy of a boss (Mysterio clones, shadow decoys). Hitting it pops it.
  class Decoy {
    constructor(boss, x, y, opts = {}) {
      this.boss = boss;
      this.w = boss.w;
      this.h = boss.h;
      this.x = x - this.w / 2;
      this.y = y - this.h;
      this.vx = 0;
      this.vy = 0;
      this.face = boss.face;
      this.dead = false;
      this.hp = 1;
      this.maxHp = 1;
      this.isBoss = true;
      this.decoy = true;
      this.t = U.rand(0, 5);
      this.cd = U.rand(1.5, 3);
      this.fly = !!opts.fly;
      this.color = opts.color || "rgba(140,255,200,0.6)";
      this.pose = null;
    }
    get cx() {
      return this.x + this.w / 2;
    }
    hurt(world) {
      if (this.dead) return 0;
      this.dead = true;
      FX().puff(this.cx, this.y + this.h / 2, this.color, 12, 16, 30);
      FX().word(this.cx, this.y, "A FAKE!", 1, "#9affd0");
      SW.Audio.sfx("portal", { vol: 0.5 });
      if (this.boss.def.onDecoyPop) this.boss.def.onDecoyPop(this.boss, world, this);
      return 0;
    }
  }

  // ---------------------------------------------------------------- boss class
  class Boss {
    constructor(world, def, arena) {
      this.def = def;
      this.id = def.id;
      this.name = def.name;
      this.title = def.title || "";
      this.sub = !!def.sub;
      this.isBoss = true;
      this.w = def.w || 40;
      this.h = def.h || 70;
      this.arena = arena;
      this.x = (def.startX ? def.startX(arena) : arena.x1 - 200) - this.w / 2;
      this.y = arena.floor - this.h - (def.fly ? 160 : 0);
      this.vx = 0;
      this.vy = 0;
      this.face = -1;
      this.fly = !!def.fly;
      const lv = world.levelIndex;
      this.hp = this.maxHp = Math.round(def.hp * (1 + lv * 0.06) * world.difficulty.bossHp);
      this.dmgMul = (1 + lv * 0.035) * world.difficulty.bossDmg;
      this.phase = 0;
      this.phases = def.phases || [{ at: 1, attacks: Object.keys(def.attacks) }];
      this.state = "intro";
      this.t = 0;
      this.animT = 0;
      this.introT = 0;
      this.stunT = 0;
      this.stun = 0;
      this.vulnerable = 0;
      this.flash = 0;
      this.tele = 0;
      this.script = null;
      this.gap = 0.8;
      this.last = null;
      this.anim = "taunt";
      this.pose = null;
      this.look = def.look;
      this.hitSet = new Set();
      this.decoys = [];
      this.parts = null;
      this.gdir = 1;
      this.dead = false;
      this.scale = 1;
      this.mem = {};
      if (def.init) def.init(this, world);
    }

    get cx() {
      return this.x + this.w / 2;
    }
    get cy() {
      return this.y + this.h / 2;
    }

    hittables() {
      if (this.state !== "fight") return [];
      const list = this.parts ? this.parts.filter((p) => !p.dead) : this.hidden ? [] : [this];
      for (const d of this.decoys) if (!d.dead) list.push(d);
      return list;
    }

    newHit() {
      this.hitSet.clear();
    }

    // Damages Spidey if he's inside rect (once per attack).
    strike(world, rect, dmg, kb = 260, opts = {}) {
      const p = world.player;
      if (!this.hitSet.has(p) && U.overlap(rect, p)) {
        this.hitSet.add(p);
        const r = p.hurt(world, dmg * this.dmgMul, rect.x + rect.w / 2, Object.assign({ kb }, opts));
        if (r === "dodged" && this.def.onDodged) this.def.onDodged(this, world);
        return r;
      }
      const bd = world.buddy;
      if (bd && !this.hitSet.has(bd) && U.overlap(rect, bd)) {
        this.hitSet.add(bd);
        bd.knock(world, U.sign(bd.cx - (rect.x + rect.w / 2)));
      }
      return false;
    }

    // A box in front of the boss.
    front(reach, top = 0, h = null) {
      return { x: this.face > 0 ? this.x + this.w * 0.5 : this.x + this.w * 0.5 - reach, y: this.y + top, w: reach, h: h || this.h - top };
    }

    shoot(world, cfg) {
      return SW.Combat.spawn(Object.assign({ team: "enemy", dmg: 10 }, cfg, { dmg: (cfg.dmg || 10) * this.dmgMul }));
    }

    aimAt(world, sx, sy, speed) {
      const p = world.player;
      const a = Math.atan2(p.cy - sy, p.cx - sx);
      return { vx: Math.cos(a) * speed, vy: Math.sin(a) * speed };
    }

    waves(world, dmg, speed = 360, color = "#e8d8b8", h = 18) {
      for (const d of [-1, 1]) this.shoot(world, { x: this.cx + d * this.w * 0.6, y: this.arena.floor, vx: d * speed, kind: "wave", dmg, r: 14, h, color, ground: true, ghost: true, life: 2.2 });
    }

    summon(world, type, n, opts = {}) {
      for (let i = 0; i < n; i++) {
        const x = U.clamp(this.cx + U.rand(-260, 260), this.arena.x0 + 60, this.arena.x1 - 60);
        const e = world.spawnEnemy(type, x, this.arena.floor - (opts.y || 0), Object.assign({ minion: true }, opts));
        if (e) {
          e.forceAggro = true;
          FX().puff(x, this.arena.floor - 20, "rgba(200,200,220,0.6)", 6, 10, 20);
        }
      }
    }

    // Stunned and open to big damage.
    stagger(world, time, label = "STUNNED!") {
      this.stunT = time;
      this.vulnerable = time;
      this.stun = 0;
      this.script = null;
      this.tele = 0;
      this.vx = 0;
      this.anim = "stun";
      FX().word(this.cx, this.y - 20, label, 1.2, "#ffd23f");
      FX().stars(this.cx, this.y);
      SW.Audio.sfx("hitHeavy");
      if (this.fly && !this.def.stayAirborne) this.falling = true;
      world.event("bossStagger");
    }

    open(world, time, label = "OPEN!") {
      this.vulnerable = Math.max(this.vulnerable, time);
      FX().word(this.cx, this.y - 24, label, 1, "#9dff6a");
    }

    hurt(world, hit) {
      if (this.state !== "fight" || this.invuln > 0) return 0;
      const def = this.def;
      let mult = this.vulnerable > 0 ? 1.6 : def.armor === undefined ? 1 : def.armor;
      if (def.armorFn) mult = def.armorFn(this, world, hit, mult);
      if (hit.from === "team") mult = Math.max(mult, 0.5);
      if (hit.source === "special") mult = Math.max(mult, 0.6);
      let dmg = hit.dmg * mult;
      if (mult < 0.4 && !hit.quiet && Math.random() < 0.3) FX().word(this.cx, this.y - 10, "TOO TOUGH!", 0.7, "#cfd6e6");
      // stun builds from webs and big hits
      const webBoost = def.webWeak ? 2 : 1;
      const add = hit.web ? hit.web * 0.45 * webBoost : hit.heavy ? 9 : 3;
      if (this.stunT <= 0 && !def.noStun) {
        this.stun += add * (def.stunRes || 1);
        if (this.stun >= 100) {
          if (def.onStunFull) def.onStunFull(this, world);
          else this.stagger(world, def.staggerTime || 2.6);
        }
      }
      dmg = Math.max(hit.source === "web" ? 0.5 : 1, dmg);
      this.hp -= dmg;
      this.flash = 0.1;
      if (def.onHurt) def.onHurt(this, world, hit, dmg);
      // phase change
      while (this.phases[this.phase + 1] && this.hp > 0 && this.hp / this.maxHp <= this.phases[this.phase + 1].at) {
        this.phase++;
        this.script = null;
        this.invuln = 1.2;
        this.stunT = 0;
        FX().word(this.cx, this.y - 30, `PHASE ${this.phase + 1}!`, 1.4, "#ff5a4e");
        FX().flash("#ffffff", 0.2);
        SW.Audio.sfx("roar");
        if (def.onPhase) def.onPhase(this, world, this.phase);
        world.event("bossPhase", { phase: this.phase });
      }
      if (this.hp <= 0) this.defeat(world);
      return dmg;
    }

    defeat(world) {
      this.hp = 0;
      this.state = "defeated";
      this.deathT = 0;
      this.script = null;
      this.decoys.forEach((d) => (d.dead = true));
      this.vx = 0;
      if (this.fly) this.falling = true;
      FX().slowmo(0.8, 0.3);
      FX().flash("#ffffff", 0.3);
      FX().shake(10, 0.5);
      SW.Audio.sfx("bossDie");
      world.clearEnemyShots();
      world.onBossDown(this);
    }

    update(dt, world) {
      this.t += dt;
      this.animT += dt;
      if (this.flash > 0) this.flash -= dt;
      if (this.invuln > 0) this.invuln -= dt;
      if (this.sayT > 0) this.sayT -= dt;
      if (this.vulnerable > 0) this.vulnerable -= dt;
      this.stun = Math.max(0, this.stun - dt * 4);
      const def = this.def;
      for (const d of this.decoys) if (!d.dead && def.decoyUpdate) def.decoyUpdate(this, world, d, dt);
      if (this.state === "intro") {
        this.introT += dt;
        this.anim = "taunt";
        if (this.fly) this.y = U.lerp(this.y, this.arena.floor - this.h - 160, 0.05);
        else SW.Physics.moveBody(this, dt, world);
        if (this.introT > 2.4) {
          this.state = "fight";
          this.gap = 0.6;
        }
        return;
      }
      if (this.state === "defeated") {
        this.deathT += dt;
        this.anim = this.deathT > 1.2 ? "ko" : "hurt";
        if (def.defeatUpdate) def.defeatUpdate(this, world, dt);
        if (this.fly || this.falling) {
          this.vy += 1500 * dt;
          this.y = Math.min(this.y + this.vy * dt, this.arena.floor - this.h);
        } else SW.Physics.moveBody(this, dt, world);
        return;
      }
      if (def.onUpdate) def.onUpdate(this, world, dt);
      if (this.stunT > 0) {
        this.stunT -= dt;
        this.anim = "stun";
        this.vx = U.approach(this.vx, 0, 900 * dt);
        if (this.falling) {
          this.vy += 1600 * dt;
          this.y = Math.min(this.y + this.vy * dt, this.arena.floor - this.h);
        } else if (!this.fly) SW.Physics.moveBody(this, dt, world);
        if (Math.random() < dt * 1.5) FX().stars(this.cx, this.y);
        if (this.stunT <= 0 && this.falling) {
          this.falling = false;
          this.vy = 0;
        }
        return;
      }
      if (!this.script) {
        this.gap -= dt;
        this.anim = this.fly ? "hover" : "ready";
        if (this.fly) {
          // drift above the arena between attacks
          const p = world.player;
          const tx = U.clamp(p.cx + (this.cx < p.cx ? -220 : 220), this.arena.x0 + 80, this.arena.x1 - 80);
          const ty = this.arena.floor - this.h - (def.hoverH || 170) + Math.sin(this.t * 1.7) * 20;
          this.vx = U.lerp(this.vx, (tx - this.cx) * 1.2, 1 - Math.pow(0.1, dt));
          this.vy = U.lerp(this.vy, (ty - this.y) * 1.5, 1 - Math.pow(0.1, dt));
          this.face = U.sign(p.cx - this.cx) || this.face;
        } else {
          this.vx = U.approach(this.vx, 0, 1200 * dt);
          this.face = U.sign(world.player.cx - this.cx) || this.face;
        }
        if (this.gap <= 0) this.nextAttack(world);
      } else {
        const r = this.script.next(dt);
        if (r.done) {
          this.script = null;
          this.tele = 0;
          this.gap = (def.gap || 0.9) * (1 - this.phase * 0.18);
        }
      }
      if (def.contact && !this.hitSet.has(world.player) && U.overlap(this, world.player)) {
        world.player.hurt(world, def.contact * this.dmgMul, this.cx, { kb: 260 });
      }
      if (this.fly) {
        this.x += this.vx * dt;
        this.y += this.vy * dt;
        this.y = Math.min(this.y, this.arena.floor - this.h);
      } else SW.Physics.moveBody(this, dt, world);
      // stay in the arena
      const a = this.arena;
      if (this.x < a.x0 + 10) {
        this.x = a.x0 + 10;
        this.hitL = this.hitL || { arena: true };
      }
      if (this.x + this.w > a.x1 - 10) {
        this.x = a.x1 - 10 - this.w;
        this.hitR = this.hitR || { arena: true };
      }
    }

    nextAttack(world) {
      const list = this.phases[this.phase].attacks;
      let name = U.pick(list);
      if (name === this.last && list.length > 1) name = U.pick(list.filter((n) => n !== this.last));
      this.last = name;
      this.newHit();
      this.animT = 0;
      this.script = this.def.attacks[name](this, world);
    }

    draw(ctx, world) {
      const def = this.def;
      if (this.hidden && this.state === "fight") {
        if (def.drawHidden) def.drawHidden(ctx, this, world);
        return;
      }
      const tint = this.flash > 0 ? "#ffffff" : this.tele > 0 && Math.floor(this.t * 14) % 2 === 0 ? "#ff4030" : null;
      ctx.save();
      if (this.vulnerable > 0 && this.state === "fight" && SW.Rig.glow) {
        ctx.shadowColor = "#9dff6a";
        ctx.shadowBlur = 14;
      } else if (world.def.dark && SW.Rig.glow) {
        // rim light so dark villains read against a dark lab
        ctx.shadowColor = "rgba(210,190,255,0.95)";
        ctx.shadowBlur = 12;
      }
      if (def.draw) def.draw(ctx, this, world, tint);
      else {
        const P = SW.Poses;
        const anim = this.anim;
        const target = anim === "walk" || anim === "run" || anim === "charge" ? P.get(anim, this.t) : P.get(anim, this.animT, U.clamp(this.animT / 0.5, 0, 1));
        this.pose = P.blend(this.pose, target, 0.3);
        SW.Rig.draw(ctx, this.cx, this.y + this.h, this.face, this.pose, this.look, this.t, { scale: this.scale, tint, tintAlpha: 0.45 });
      }
      ctx.restore();
      if (def.drawExtra) def.drawExtra(ctx, this, world);
      for (const d of this.decoys) if (!d.dead) drawDecoy(ctx, this, d);
      if (this.tele > 0) {
        SW.Draw.text(ctx, "!", this.cx, this.y - 14 + Math.sin(this.t * 20) * 2, { size: 30, color: "#ff3a2a", align: "center" });
      }
      if (this.state === "defeated" && this.deathT > 1.6) {
        // wrapped up in webs for the police
        ctx.save();
        ctx.globalAlpha = Math.min(1, (this.deathT - 1.6) * 2);
        ctx.fillStyle = "rgba(240,246,255,0.55)";
        SW.Draw.roundRect(ctx, this.x - 8, this.y + this.h * 0.45, this.w + 16, this.h * 0.55, 14);
        ctx.fill();
        SW.Draw.web(ctx, this.cx, this.y + this.h * 0.75, Math.max(this.w, this.h) * 0.45, "rgba(255,255,255,0.95)", 10, 3, 1.4);
        ctx.restore();
      }
    }
  }

  function drawDecoy(ctx, b, d) {
    const P = SW.Poses;
    const anim = d.anim || (d.fly ? "hover" : "ready");
    d.pose = P.blend(d.pose, P.get(anim, d.t), 0.3);
    ctx.save();
    ctx.globalAlpha = 0.92;
    if (b.def.draw && b.def.drawDecoy) b.def.drawDecoy(ctx, b, d);
    else SW.Rig.draw(ctx, d.cx, d.y + d.h, d.face, d.pose, b.look, d.t, { scale: b.scale });
    ctx.restore();
  }

  // ---------------------------------------------------------------- art pieces
  const wings = (color, edge) => (ctx, J, look, pose, t) => {
    const flap = Math.sin(t * (look.flapSpeed || 6)) * 0.5;
    ctx.save();
    ctx.translate(J.sh.x - 3, J.sh.y + 2);
    for (const side of [1, 0.75]) {
      ctx.save();
      ctx.rotate(-0.4 - flap * side);
      ctx.fillStyle = side === 1 ? color : U.shade(color, -0.25);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(-52 * side, -18);
      for (let i = 0; i < 6; i++) ctx.lineTo(-52 * side + i * 8, -18 + (i % 2 ? 14 : 6) + i * 4);
      ctx.lineTo(-6, 10);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = edge;
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let i = 1; i < 5; i++) {
        ctx.moveTo(-4, 2);
        ctx.lineTo(-48 * side + i * 9, -12 + i * 6);
      }
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  };
  const baldHead = (skin) => (ctx, hr) => {
    ctx.fillStyle = U.shade(skin, -0.15);
    ctx.beginPath();
    ctx.ellipse(hr * 0.95, hr * 0.15, 3, 4, 0.3, 0, Math.PI * 2);
    ctx.fill();
  };
  const fishbowl = (ctx, hr, look, t) => {
    ctx.save();
    ctx.fillStyle = "rgba(170,240,255,0.25)";
    ctx.strokeStyle = "rgba(220,250,255,0.9)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, -hr * 0.3, hr * 1.7, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = `rgba(150,255,190,${0.25 + 0.1 * Math.sin(t * 3 + i)})`;
      ctx.beginPath();
      ctx.arc(Math.sin(t * 1.3 + i * 2) * hr * 0.7, -hr * 0.3 + Math.cos(t * 1.7 + i) * hr * 0.7, hr * 0.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = "rgba(255,255,255,0.6)";
    ctx.beginPath();
    ctx.ellipse(hr * 0.7, -hr * 1.2, hr * 0.35, hr * 0.18, -0.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };
  const cape = (color) => (ctx, J, look, pose, t) => SW.Outfits.extras.cape(ctx, J, { capeColor: color }, pose, t);
  const mane = (ctx, J, look, pose, t) => {
    ctx.save();
    ctx.fillStyle = "#c8902a";
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let i = 0; i < 9; i++) {
      const a = Math.PI * 0.6 + (i / 8) * Math.PI * 1.2;
      const r = i % 2 ? 9 : 13;
      ctx.lineTo(J.neck.x + Math.cos(a) * r, J.neck.y + 4 + Math.sin(a) * r * 0.7);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  };
  const beard = (c) => (ctx, hr) => {
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.moveTo(hr * 0.1, hr * 0.2);
    ctx.quadraticCurveTo(hr * 0.6, hr * 1.4, hr * 1.0, hr * 0.3);
    ctx.lineTo(hr * 0.9, hr * 0.15);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(-hr * 0.15, -hr * 0.6, hr * 0.95, hr * 0.5, -0.1, Math.PI, 0);
    ctx.fill();
  };
  const starMask = (ctx, hr) => {
    ctx.fillStyle = "#ffd400";
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    const pts = [
      [0.9, -0.2],
      [1.9, -1.6],
      [0.4, -0.9],
      [0.1, -2.1],
      [-0.4, -0.9],
      [-1.5, -1.7],
      [-0.9, -0.2],
    ];
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(x * hr, y * hr) : ctx.moveTo(x * hr, y * hr)));
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  };
  const venomFace = (ctx, rx, ry, look, t) => {
    ctx.fillStyle = "#f4f4f8";
    ctx.beginPath();
    ctx.moveTo(-rx * 0.2, ry * 0.25);
    ctx.quadraticCurveTo(rx * 0.4, ry * 0.9, rx * 1.05, ry * 0.15);
    ctx.lineTo(rx * 1.05, ry * 0.4);
    ctx.quadraticCurveTo(rx * 0.4, ry * 1.2, -rx * 0.2, ry * 0.45);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "#0c0c12";
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 0; i < 7; i++) {
      const x = -rx * 0.1 + i * rx * 0.17;
      ctx.moveTo(x, ry * 0.2);
      ctx.lineTo(x + 1, ry * 0.85);
    }
    ctx.stroke();
  };
  const goblinHead = (ctx, hr, look, t) => {
    ctx.fillStyle = "#5a2a7a";
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(hr * 0.9, -hr * 0.5);
    ctx.quadraticCurveTo(0, -hr * 1.3, -hr * 1.0, -hr * 0.6);
    ctx.quadraticCurveTo(-hr * 2.2, -hr * 1.0 + Math.sin(t * 6) * 2, -hr * 2.8, -hr * 0.2);
    ctx.quadraticCurveTo(-hr * 1.6, -hr * 0.4, -hr * 0.9, hr * 0.1);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // ears
    ctx.fillStyle = "#4f9a35";
    ctx.beginPath();
    ctx.moveTo(-hr * 0.4, -hr * 0.1);
    ctx.lineTo(-hr * 1.3, -hr * 0.9);
    ctx.lineTo(-hr * 0.6, hr * 0.3);
    ctx.fill();
    ctx.stroke();
  };
  const goblinGrin = (ctx, rx, ry) => {
    ctx.fillStyle = "#f8f0c0";
    ctx.beginPath();
    ctx.moveTo(-rx * 0.1, ry * 0.3);
    ctx.quadraticCurveTo(rx * 0.5, ry * 0.85, rx * 1.0, ry * 0.2);
    ctx.lineTo(rx * 0.9, ry * 0.45);
    ctx.quadraticCurveTo(rx * 0.4, ry * 1.0, -rx * 0.1, ry * 0.45);
    ctx.closePath();
    ctx.fill();
  };
  const bigGlider = (ctx, J, look, pose, t) => {
    ctx.save();
    ctx.fillStyle = "#3a6a2a";
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-34, 2);
    ctx.quadraticCurveTo(-20, -6, -8, 2);
    ctx.lineTo(14, 2);
    ctx.quadraticCurveTo(26, -6, 38, 2);
    ctx.lineTo(28, 12);
    ctx.lineTo(-24, 12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#ffb030";
    ctx.beginPath();
    ctx.arc(-28, 10, 4 + Math.sin(t * 40) * 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ffe94a";
    ctx.fillRect(16, 5, 6, 3);
    ctx.restore();
  };
  const cane = (ctx, J) => {
    ctx.save();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(J.hF.x, J.hF.y);
    ctx.lineTo(J.hF.x + 4, J.hF.y + 26);
    ctx.stroke();
    ctx.strokeStyle = "#e8e8f0";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = "#c8a2ff";
    ctx.beginPath();
    ctx.arc(J.hF.x, J.hF.y - 2, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };
  const bowlHair = (ctx, hr) => {
    ctx.fillStyle = "#2a1a10";
    ctx.beginPath();
    ctx.ellipse(-hr * 0.1, -hr * 0.45, hr * 1.05, hr * 0.7, 0, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
  };

  // ---------------------------------------------------------------- Doc Ock arms
  // Arms are hittable parts: web a tip while it's stuck in the floor to pin it.
  class Arm {
    constructor(boss, i) {
      this.boss = boss;
      this.i = i;
      this.w = 26;
      this.h = 26;
      this.x = boss.cx;
      this.y = boss.y;
      this.tx = this.x;
      this.ty = this.y;
      this.hp = 1;
      this.maxHp = 1;
      this.dead = false;
      this.isBoss = true;
      this.state = "rest";
      this.pinned = 0;
      this.stuck = 0;
      this.webBuild = 0;
    }
    get cx() {
      return this.x + this.w / 2;
    }
    hurt(world, hit) {
      const b = this.boss;
      if (this.stuck > 0 && hit.web) {
        this.webBuild += hit.web;
        if (this.webBuild >= 60 && !this.pinned) {
          this.pinned = 5;
          this.webBuild = 0;
          FX().word(this.cx, this.y - 10, "PINNED!", 0.9, "#e8f4ff");
          SW.Audio.sfx("webbed");
          const pinned = b.arms.filter((a) => a.pinned > 0).length;
          if (pinned >= 2) {
            b.arms.forEach((a) => (a.pinned = Math.max(a.pinned, 3.5)));
            b.stagger(world, 3.5, "ARMS PINNED!");
          }
        }
        return 0.5;
      }
      // hitting an arm still hurts Ock a little
      return b.hurt(world, Object.assign({}, hit, { dmg: hit.dmg * 0.35 }));
    }
  }

  // ---------------------------------------------------------------- major bosses
  const BOSSES = {
    vulture: {
      id: "vulture",
      name: "VULTURE",
      title: "Terror of the Skyline",
      hp: 600,
      w: 34,
      h: 62,
      fly: true,
      armor: 0.55,
      webWeak: true,
      hoverH: 150,
      look: { scale: 0.92, bulk: 0.95, head: "#e2cbb0", face: null, eyes: { style: "face", angry: true }, hair: baldHead("#e2cbb0"), torso: "#3f7a3a", arms: ["#3f7a3a", "#3f7a3a", "#2a5a2a"], legs: ["#3f7a3a", "#3f7a3a", "#2a5a2a"], back: wings("#4a8a42", "#2a5a2a"), plates: "#2f6a2a", belt: "#6a5a3a" },
      intro: "This sky belongs to me, bug. Time you learned what falling feels like!",
      defeat: "My wings... clipped by a spider...",
      tip: "Web the Vulture to bring him down, then hit him while he's grounded!",
      phases: [
        { at: 1, attacks: ["swoop", "darts", "swoop"] },
        { at: 0.55, attacks: ["swoop", "darts", "drones", "gust"] },
      ],
      attacks: {
        *swoop(b, w) {
          yield* telegraph(b, 0.6, "raise");
          const p = w.player;
          const sx = b.cx;
          const sy = b.y;
          const tx = p.cx;
          const low = b.arena.floor - b.h - 6;
          const ex = U.clamp(tx + (tx - sx) * 0.6, b.arena.x0 + 60, b.arena.x1 - 60);
          b.anim = "fly";
          let t = 0;
          const dur = 1.0;
          while (t < dur) {
            // dive down through Spidey's position and skid out low
            const k = t / dur;
            b.vx = 0;
            b.vy = 0;
            b.x = U.lerp(sx, ex, k) - b.w / 2;
            b.y = U.lerp(sy, low, Math.min(1, k * 1.6));
            b.face = U.sign(ex - sx) || b.face;
            b.strike(w, b, 11, 300);
            t += yield;
          }
          // tired after a swoop: hovering low enough to punch
          b.anim = "hover";
          b.open(w, 1.6, "WINDED!");
          let r = 0;
          while (r < 1.6) {
            b.vx = 0;
            b.vy = (low - b.y) * 3;
            r += yield;
          }
        },
        *darts(b, w) {
          yield* telegraph(b, 0.45, "cast");
          for (let v = 0; v < (b.phase ? 2 : 1); v++) {
            for (let i = -2; i <= 2; i++) {
              const a = Math.atan2(w.player.cy - b.cy, w.player.cx - b.cx) + i * 0.16;
              b.shoot(w, { x: b.cx, y: b.cy, vx: Math.cos(a) * 480, vy: Math.sin(a) * 480, kind: "blade", r: 7, dmg: 7, color: "#7ab06a", life: 2.5 });
            }
            SW.Audio.sfx("shoot");
            yield* wait(0.45);
          }
          yield* wait(0.4);
        },
        *drones(b, w) {
          yield* telegraph(b, 0.4, "raise");
          b.summon(w, "vulture_drone", 2, { y: 200 });
          yield* wait(0.8);
        },
        *gust(b, w) {
          yield* telegraph(b, 0.6, "raise");
          FX().word(b.cx, b.y - 20, "WHOOSH!", 1, "#cfe6ff");
          let t = 0;
          while (t < 1.6) {
            const p = w.player;
            if (!p.swing) p.vx += U.sign(p.cx - b.cx) * 900 * (1 / 60);
            if (Math.random() < 0.5) FX().add("strand", b.cx, b.cy + U.rand(-40, 40), U.sign(p.cx - b.cx) * 600, 0, 0.5, 20, "rgba(220,235,255,0.6)", { drag: 1 });
            t += yield;
          }
        },
      },
    },

    sandman: {
      id: "sandman",
      name: "SANDMAN",
      title: "The Living Sandstorm",
      hp: 780,
      w: 44,
      h: 80,
      armor: 0.35,
      noStun: true,
      look: { scale: 1.1, bulk: 1.3, limbW: 1.2, head: "#d9a882", face: null, eyes: { style: "face", angry: true }, hair: (ctx, hr) => { ctx.fillStyle = "#3a2a1a"; ctx.fillRect(-hr, -hr * 0.95, hr * 1.8, hr * 0.45); }, torso: "#3f8a3a", torsoStripe: "#1a2a1a", arms: ["#3f8a3a", "#d9a882", "#d9a882"], legs: ["#6a5236", "#6a5236", "#4a3a26"], belt: "#3a2a1a" },
      intro: "You can't punch the beach, kid. I'm everywhere.",
      defeat: "Water... why'd it have to be water...",
      tip: "Sandman shrugs off hits. Lure him near a water valve and press [interact] to soak him!",
      phases: [
        { at: 1, attacks: ["fist", "wave", "fist", "burrow"] },
        { at: 0.5, attacks: ["fist", "wave", "storm", "burrow"] },
      ],
      onPhase(b) {
        b.scale = 1.35;
        b.w = 56;
        b.h = 100;
        b.y -= 20;
      },
      onProp(b, w, prop) {
        if (Math.abs(b.cx - prop.x) < 320) {
          b.mud = 5;
          b.stagger(w, 5, "SOAKED!");
        } else FX().word(prop.x, prop.y - 60, "TOO FAR!", 0.8, "#9adfff");
      },
      armorFn(b, w, hit, m) {
        return b.mud > 0 ? 1.7 : m;
      },
      onUpdate(b, w, dt) {
        if (b.mud > 0) b.mud -= dt;
        if (Math.random() < dt * 8) FX().add("dot", b.cx + U.rand(-b.w / 2, b.w / 2), b.y + b.h, U.rand(-20, 20), U.rand(-30, 0), 0.6, 2, "#d8b878", { g: 300 });
      },
      attacks: {
        *fist(b, w) {
          yield* telegraph(b, 0.7, "windup");
          b.anim = "punch1";
          b.reach = 0;
          let t = 0;
          while (t < 0.5) {
            b.reach = Math.min(220 * b.scale, b.reach + 1400 * (1 / 60));
            b.strike(w, b.front(b.reach + b.w / 2, b.h * 0.2, b.h * 0.35), 16, 340);
            t += yield;
          }
          b.reach = 0;
          yield* wait(0.5);
        },
        *wave(b, w) {
          yield* telegraph(b, 0.6, "raise");
          b.anim = "slam";
          FX().shake(8, 0.3);
          SW.Audio.sfx("sand");
          for (const d of [-1, 1]) b.shoot(w, { x: b.cx + d * 30, y: b.arena.floor, vx: d * 300, kind: "wave", dmg: 14, r: 22, h: 40, color: "#d8b878", ground: true, ghost: true, life: 3 });
          yield* wait(1);
        },
        *burrow(b, w) {
          yield* telegraph(b, 0.4, "crouch");
          b.hidden = true;
          FX().puff(b.cx, b.y + b.h, "rgba(216,184,120,0.8)", 14, 16, 10);
          SW.Audio.sfx("sand");
          yield* wait(0.8);
          const px = w.player.cx;
          b.mem.mark = px;
          yield* wait(0.7);
          b.x = px - b.w / 2;
          b.hidden = false;
          b.mem.mark = null;
          b.anim = "uppercut";
          FX().puff(b.cx, b.y + b.h, "rgba(216,184,120,0.9)", 16, 18, 60);
          b.strike(w, { x: b.x - 10, y: b.y, w: b.w + 20, h: b.h }, 18, 200, { kb: 200 });
          w.player.vy = Math.min(w.player.vy, -500);
          yield* wait(0.8);
        },
        *storm(b, w) {
          yield* telegraph(b, 0.6, "raise");
          w.storm = 4.5;
          FX().word(b.cx, b.y - 20, "SANDSTORM!", 1.2, "#e8c888");
          let t = 0;
          let tick = 0;
          while (t < 4.5) {
            tick += 1 / 60;
            if (tick > 0.6) {
              tick = 0;
              const p = w.player;
              b.shoot(w, { x: b.arena.x0 + U.rand(0, b.arena.x1 - b.arena.x0), y: b.arena.floor - 420, vx: U.rand(-80, 80), vy: 300, kind: "glob", r: 9, dmg: 7, color: "#d8b878", life: 3 });
              if (Math.abs(p.cx - b.cx) < 400) b.shoot(w, { x: p.cx + U.rand(-60, 60), y: b.arena.floor - 420, vy: 340, kind: "glob", r: 8, dmg: 7, color: "#c8a868", life: 3 });
            }
            t += yield;
          }
        },
      },
      drawExtra(ctx, b) {
        if (b.reach > 0) {
          // sand fist stretching out
          const y = b.y + b.h * 0.35;
          const x0 = b.cx;
          const x1 = b.cx + b.face * (b.reach + b.w / 2);
          ctx.fillStyle = "#d8b878";
          ctx.strokeStyle = INK;
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.moveTo(x0, y - 8);
          ctx.lineTo(x1, y - 16);
          ctx.lineTo(x1 + b.face * 14, y);
          ctx.lineTo(x1, y + 16);
          ctx.lineTo(x0, y + 8);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
        if (b.mud > 0) {
          ctx.fillStyle = "rgba(90,70,40,0.45)";
          SW.Draw.roundRect(ctx, b.x - 4, b.y, b.w + 8, b.h, 12);
          ctx.fill();
        }
      },
      drawHidden(ctx, b) {
        if (b.mem.mark !== null && b.mem.mark !== undefined) {
          ctx.fillStyle = `rgba(216,184,120,${0.5 + Math.sin(b.t * 20) * 0.3})`;
          ctx.beginPath();
          ctx.ellipse(b.mem.mark, b.arena.floor - 3, 40, 8, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      },
    },

    mysterio: {
      id: "mysterio",
      name: "MYSTERIO",
      title: "Master of Illusion",
      hp: 820,
      w: 30,
      h: 64,
      armor: 0.6,
      webWeak: true,
      look: { scale: 0.9, bulk: 0.95, head: "#3a8a5a", eyes: { style: "none" }, hair: fishbowl, torso: "#2e6b3a", web: null, plates: "#4a9a5a", arms: ["#2e6b3a", "#2e6b3a", "#6a2a8a"], legs: ["#2e6b3a", "#2e6b3a", "#6a2a8a"], belt: "#d4a637", back: cape("#6a2a8a"), emblem: { type: "circle", color: "#d4a637" } },
      intro: "Welcome to my theater, Spider! Tonight's show: your grand finale!",
      defeat: "Impossible... the show... must... go... on...",
      tip: "Some Mysterios are fakes. Web the real one to stun him!",
      phases: [
        { at: 1, attacks: ["clones", "beam", "smoke"] },
        { at: 0.5, attacks: ["clones", "beam", "floor", "clones"] },
      ],
      decoyUpdate(b, w, d, dt) {
        d.t += dt;
        d.cd -= dt;
        d.x += Math.sin(d.t * 1.4) * 60 * dt;
        d.face = U.sign(w.player.cx - d.cx);
        if (d.cd <= 0) {
          d.cd = U.rand(2, 3.4);
          d.anim = "cast";
          // illusion bolts look real but only deal a little damage
          const v = b.aimAt(w, d.cx, d.y + 20, 360);
          b.shoot(w, { x: d.cx, y: d.y + 20, vx: v.vx, vy: v.vy, kind: "orb", r: 7, dmg: 4, color: "#7affc8", life: 2.5 });
        }
        if (d.cd > 1.2) d.anim = "ready";
      },
      attacks: {
        *clones(b, w) {
          yield* telegraph(b, 0.5, "raise");
          FX().puff(b.cx, b.cy, "rgba(140,255,200,0.6)", 16, 18, 10);
          SW.Audio.sfx("portal");
          const a = b.arena;
          const spots = [a.x0 + 180, (a.x0 + a.x1) / 2, a.x1 - 180, a.x0 + 360, a.x1 - 360].sort(() => Math.random() - 0.5);
          b.x = spots[0] - b.w / 2;
          b.decoys = b.decoys.filter((d) => !d.dead);
          for (let i = 1; i < (b.phase ? 5 : 4); i++) b.decoys.push(new Decoy(b, spots[i], a.floor));
          yield* wait(3.5);
        },
        *beam(b, w) {
          yield* telegraph(b, 0.7, "cast");
          const p = w.player;
          let ang = Math.atan2(p.cy - (b.y + 8), p.cx - b.cx) - 0.4 * b.face;
          let t = 0;
          while (t < 1.2) {
            ang += 0.7 * b.face * (1 / 60);
            w.addBeam({ x1: b.cx, y1: b.y + 6, x2: b.cx + Math.cos(ang) * 900, y2: b.y + 6 + Math.sin(ang) * 900, life: 1 / 30, dmg: 12 * b.dmgMul, color: "#7affc8", quiet: true });
            t += yield;
          }
          yield* wait(0.5);
        },
        *smoke(b, w) {
          yield* telegraph(b, 0.4, "raise");
          w.fog = 4;
          FX().puff(b.cx, b.cy, "rgba(120,220,170,0.6)", 20, 26, 20);
          b.hidden = true;
          yield* wait(1.2);
          const p = w.player;
          b.x = U.clamp(p.cx + U.pick([-1, 1]) * 160, b.arena.x0 + 40, b.arena.x1 - 40) - b.w / 2;
          b.hidden = false;
          b.face = U.sign(p.cx - b.cx);
          yield* telegraph(b, 0.4, "windup");
          b.anim = "punch1";
          b.strike(w, b.front(70), 14, 300);
          yield* wait(0.6);
        },
        *floor(b, w) {
          yield* telegraph(b, 0.6, "raise");
          FX().word(b.cx, b.y - 20, "THE FLOOR IS A LIE!", 1, "#7affc8");
          const a = b.arena;
          const gap = U.randi(0, 2);
          for (let i = 0; i < 3; i++) {
            if (i === gap) continue;
            const x = a.x0 + ((a.x1 - a.x0) / 3) * i;
            w.addHazard({ x: x + 20, y: a.floor - 14, w: (a.x1 - a.x0) / 3 - 40, h: 14, kind: "mist", life: 3.5, dmg: 10, warn: 0.9 });
          }
          yield* wait(2);
        },
      },
    },

    kraven: {
      id: "kraven",
      name: "KRAVEN",
      title: "The Hunter",
      hp: 1050,
      w: 32,
      h: 66,
      armor: 0.55,
      look: { scale: 0.95, bulk: 1.15, limbW: 1.05, head: "#c89068", face: null, eyes: { style: "face", angry: true }, hair: beard("#2a1a10"), torso: "#c89068", arms: ["#c89068", "#c89068", "#c89068"], legs: ["#b8862a", "#b8862a", "#4a3a2a"], belt: "#4a3a2a", behindTorso: mane, overTorso: mane },
      intro: "At last, the spider. Show me the instincts of a true predator!",
      defeat: "A worthy hunt... you have earned my respect, spider.",
      tip: "Kraven punishes mistakes. Dodge his pounce at the last second to make him stumble!",
      phases: [
        { at: 1, attacks: ["pounce", "spear", "net"] },
        { at: 0.5, attacks: ["pounce", "spear", "beasts", "traps", "pounce"] },
      ],
      onDodged(b, w) {
        if (b.mem.pouncing) {
          b.mem.pouncing = false;
          b.stagger(w, 2.6, "STUMBLED!");
        }
      },
      attacks: {
        *pounce(b, w) {
          yield* telegraph(b, 0.55, "crouch");
          b.mem.pouncing = true;
          const p = w.player;
          const tx = p.cx;
          b.vy = -620;
          b.vx = U.clamp((tx - b.cx) * 1.6, -760, 760);
          b.face = U.sign(b.vx) || b.face;
          b.anim = "dive";
          let t = 0;
          yield 0;
          while (!b.onGround && t < 2) {
            b.strike(w, b, 20, 360);
            t += yield;
          }
          b.mem.pouncing = false;
          FX().puff(b.cx, b.y + b.h, "rgba(140,120,90,0.6)", 6, 10, 10);
          yield* wait(0.5);
        },
        *spear(b, w) {
          yield* telegraph(b, 0.6, "windup");
          b.anim = "punch1";
          let t = 0;
          while (t < 0.35) {
            b.vx = b.face * 780;
            b.strike(w, b.front(90, 10, 30), 16, 340);
            t += yield;
          }
          b.vx = 0;
          b.open(w, 0.9);
          yield* wait(0.9);
        },
        *net(b, w) {
          yield* telegraph(b, 0.5, "throw");
          const v = b.aimAt(w, b.cx, b.y + 20, 520);
          b.shoot(w, { x: b.cx, y: b.y + 20, vx: v.vx, vy: v.vy - 80, g: 300, kind: "disc", r: 10, dmg: 6, color: "#a89060", slow: 2.5, life: 2 });
          yield* wait(0.7);
        },
        *beasts(b, w) {
          yield* telegraph(b, 0.6, "taunt");
          SW.Audio.sfx("roar");
          b.summon(w, "panther", 2);
          yield* wait(1);
        },
        *traps(b, w) {
          yield* telegraph(b, 0.4, "throw");
          for (let i = 0; i < 3; i++) {
            const x = U.clamp(w.player.cx + (i - 1) * 140 + U.rand(-30, 30), b.arena.x0 + 40, b.arena.x1 - 40);
            w.addHazard({ x: x - 20, y: b.arena.floor - 10, w: 40, h: 10, kind: "snare", life: 7, dmg: 8, warn: 0.6 });
          }
          yield* wait(0.8);
        },
      },
    },

    electro: {
      id: "electro",
      name: "ELECTRO",
      title: "The Living Blackout",
      hp: 920,
      w: 30,
      h: 64,
      fly: true,
      stayAirborne: false,
      armor: 0.5,
      webWeak: true,
      hoverH: 120,
      look: { scale: 0.9, head: "#2a8a3a", eyes: { style: "dots", color: "#fffbe0", glow: "#ffe94a" }, hair: starMask, torso: "#2a8a3a", arms: ["#2a8a3a", "#2a8a3a", "#ffd400"], legs: ["#2a8a3a", "#2a8a3a", "#ffd400"], emblem: { type: "bolt", color: "#ffd400", glow: "#ffd400" }, torsoStripe: "#ffd400" },
      intro: "The whole city's power, flowing through me! Let's see your webs handle a million volts!",
      defeat: "No... no! My power... it's all... draining...",
      tip: "Webs insulate Electro. Charge a lightning rod with [interact] when he's close to drain him!",
      phases: [
        { at: 1, attacks: ["bolts", "floor", "balls"] },
        { at: 0.5, attacks: ["bolts", "floor", "balls", "chain"] },
      ],
      onProp(b, w, prop) {
        if (Math.abs(b.cx - prop.x) < 400) {
          FX().bolt(prop.x, prop.y - 80, b.cx, b.cy, "#ffffff");
          FX().bolt(prop.x, prop.y - 80, b.cx, b.cy, "#9ff3ff");
          b.stagger(w, 4, "DRAINED!");
        } else FX().word(prop.x, prop.y - 90, "TOO FAR!", 0.8, "#ffe94a");
      },
      onUpdate(b, w, dt) {
        if (Math.random() < dt * 10) FX().bolt(b.cx, b.cy, b.cx + U.rand(-40, 40), b.cy + U.rand(-40, 40), "#ffe94a", 0.08);
      },
      attacks: {
        *bolts(b, w) {
          for (let i = 0; i < (b.phase ? 5 : 3); i++) {
            yield* telegraph(b, 0.32, "cast");
            const v = b.aimAt(w, b.cx, b.cy, 700);
            b.shoot(w, { x: b.cx, y: b.cy, vx: v.vx, vy: v.vy, kind: "bolt", r: 6, dmg: 10, color: "#ffe94a", life: 2 });
            SW.Audio.sfx("zap");
          }
          yield* wait(0.5);
        },
        *floor(b, w) {
          yield* telegraph(b, 0.4, "raise");
          FX().word(b.cx, b.y - 20, "GET OFF THE FLOOR!", 1.1, "#ffe94a");
          w.addHazard({ x: b.arena.x0, y: b.arena.floor - 12, w: b.arena.x1 - b.arena.x0, h: 12, kind: "shock", life: 2.6, dmg: 12, warn: 1.1 });
          yield* wait(2.8);
        },
        *balls(b, w) {
          yield* telegraph(b, 0.5, "cast");
          for (let i = 0; i < (b.phase ? 3 : 2); i++) b.shoot(w, { x: b.cx, y: b.cy, vx: U.rand(-200, 200), vy: -200, kind: "orb", r: 10, dmg: 12, color: "#9ff3ff", homing: 2.2, life: 4.5 });
          SW.Audio.sfx("zap");
          yield* wait(1.2);
        },
        *chain(b, w) {
          yield* telegraph(b, 0.7, "raise");
          let t = 0;
          while (t < 1.4) {
            for (const prop of w.level.props) if (prop.kind === "rod" && Math.abs(prop.x - b.cx) < 700) w.addBeam({ x1: b.cx, y1: b.cy, x2: prop.x, y2: prop.y - 80, life: 1 / 30, dmg: 10 * b.dmgMul, color: "#ffe94a", quiet: true, bolt: true });
            t += yield;
          }
        },
      },
    },

    venom: {
      id: "venom",
      name: "VENOM",
      title: "Lethal Protector",
      hp: 1100,
      w: 48,
      h: 90,
      armor: 0.5,
      look: { scale: 1.3, bulk: 1.5, limbW: 1.4, head: "#0c0c12", eyes: { style: "narrow", color: "#ffffff", rim: 2.6 }, mask: venomFace, torso: "#0c0c12", arms: ["#0c0c12", "#0c0c12", "#0c0c12"], legs: ["#0c0c12", "#0c0c12", "#0c0c12"], emblem: { type: "big", color: "#f4f4f8" }, back: SW.Outfits.extras.tendrils, shade: true },
      intro: "WE have been waiting for you, Spider. WE are going to enjoy this.",
      defeat: "That noise... WE... can't... stand... it...",
      tip: "Venom hates loud noise. Activate a sonic emitter with [interact] while he's close!",
      phases: [
        { at: 1, attacks: ["lash", "leap", "pull"] },
        { at: 0.55, attacks: ["lash", "leap", "spikes", "roar", "pull"] },
      ],
      onProp(b, w, prop) {
        FX().ring(prop.x, prop.y - 40, 380, "#c8e8ff", 0.6, 6);
        SW.Audio.sfx("alarm");
        if (Math.abs(b.cx - prop.x) < 430) b.stagger(w, 4.5, "SONIC SHOCK!");
        else FX().word(prop.x, prop.y - 80, "TOO FAR!", 0.8, "#c8e8ff");
      },
      attacks: {
        *lash(b, w) {
          yield* telegraph(b, 0.55, "windup");
          b.anim = "punch1";
          b.lash = 0;
          let t = 0;
          while (t < 0.45) {
            b.lash = Math.min(260, b.lash + 1600 * (1 / 60));
            b.strike(w, b.front(b.lash + 20, b.h * 0.3, 26), 18, 360);
            t += yield;
          }
          b.lash = 0;
          yield* wait(0.5);
        },
        *leap(b, w) {
          yield* telegraph(b, 0.5, "crouch");
          yield* leapTo(b, w.player.cx, 260);
          FX().shake(10, 0.3);
          SW.Audio.sfx("hitHeavy");
          b.strike(w, { x: b.x - 30, y: b.y + b.h - 40, w: b.w + 60, h: 40 }, 20, 400);
          b.waves(w, 12, 380, "#2a2a3a");
          b.open(w, 0.8);
          yield* wait(0.8);
        },
        *pull(b, w) {
          yield* telegraph(b, 0.5, "cast");
          const p = w.player;
          b.tether = { t: 0.6 };
          let t = 0;
          while (t < 0.6) {
            if (p.state !== "dodge" && !p.swing) p.vx = U.approach(p.vx, U.sign(b.cx - p.cx) * 520, 3000 * (1 / 60));
            t += yield;
          }
          b.tether = null;
          b.anim = "slam";
          b.strike(w, b.front(80), 18, 380);
          yield* wait(0.5);
        },
        *spikes(b, w) {
          yield* telegraph(b, 0.4, "slam");
          for (let i = 0; i < 4; i++) {
            const x = w.player.cx;
            w.addHazard({ x: x - 30, y: b.arena.floor - 40, w: 60, h: 40, kind: "spikes", life: 0.5, dmg: 16, warn: 0.55 });
            yield* wait(0.45);
          }
        },
        *roar(b, w) {
          yield* telegraph(b, 0.6, "taunt");
          SW.Audio.sfx("roar");
          FX().ring(b.cx, b.cy, 260, "#5a5a7a", 0.5, 8);
          FX().shake(8, 0.4);
          const p = w.player;
          if (Math.hypot(p.cx - b.cx, p.cy - b.cy) < 220) p.hurt(w, 14 * b.dmgMul, b.cx, { kb: 500 });
          yield* wait(0.6);
        },
      },
      drawExtra(ctx, b, w) {
        if (b.lash > 0) {
          const y = b.y + b.h * 0.38;
          ctx.strokeStyle = "#0c0c12";
          ctx.lineWidth = 7;
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(b.cx, y);
          ctx.quadraticCurveTo(b.cx + b.face * b.lash * 0.5, y - 30, b.cx + b.face * (b.lash + 20), y);
          ctx.stroke();
        }
        if (b.tether) {
          const p = w.player;
          ctx.strokeStyle = "#0c0c12";
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.moveTo(b.cx, b.y + b.h * 0.4);
          ctx.quadraticCurveTo((b.cx + p.cx) / 2, b.y, p.cx, p.cy);
          ctx.stroke();
        }
      },
    },

    goblin: {
      id: "goblin",
      name: "GREEN GOBLIN",
      title: "Terror of Oscorp Tower",
      hp: 1150,
      w: 32,
      h: 66,
      fly: true,
      armor: 0.55,
      webWeak: true,
      staggerTime: 3.4,
      hoverH: 140,
      look: { scale: 0.92, head: "#4f9a35", eyes: { style: "narrow", color: "#ffe94a", glow: "#ffe94a" }, mask: goblinGrin, hair: goblinHead, torso: "#5a2a7a", plates: "#4a1a6a", arms: ["#4f9a35", "#4f9a35", "#5a2a7a"], legs: ["#4f9a35", "#4f9a35", "#5a2a7a"], belt: "#3a1a4a", back: bigGlider },
      intro: "Ha-ha-HA! Look who swung by! Let's see you dodge THIS, Spider!",
      defeat: "My glider! No, no, NOOOO!",
      tip: "Web the Goblin's glider to send him crashing down!",
      phases: [
        { at: 1, attacks: ["pass", "bombs", "bats"] },
        { at: 0.5, attacks: ["pass", "bombs", "bats", "gas", "pass"] },
      ],
      onUpdate(b) {
        if (Math.random() < 0.02) SW.Audio.sfx("laugh", { gap: 4 });
      },
      attacks: {
        *pass(b, w) {
          const a = b.arena;
          const fromLeft = b.cx > (a.x0 + a.x1) / 2;
          yield* flyTo(b, fromLeft ? a.x0 + 60 : a.x1 - 60, a.floor - b.h - 200, 700);
          yield* telegraph(b, 0.5, "fly");
          const dir = fromLeft ? 1 : -1;
          let t = 0;
          b.anim = "fly";
          while (t < 1.4 && (dir > 0 ? b.cx < a.x1 - 60 : b.cx > a.x0 + 60)) {
            b.vx = dir * 720;
            b.face = dir;
            b.vy = (a.floor - b.h - 30 - b.y) * 3;
            b.strike(w, b, 16, 340);
            t += yield;
          }
          b.vx = 0;
          b.vy = -300;
          yield* wait(0.5);
        },
        *bombs(b, w) {
          for (let i = 0; i < (b.phase ? 4 : 3); i++) {
            yield* telegraph(b, 0.3, "throw");
            const p = w.player;
            const dx = p.cx - b.cx + U.rand(-60, 60);
            b.shoot(w, { x: b.cx, y: b.cy, vx: dx * 0.9, vy: -260, g: 1100, kind: "bomb", r: 8, dmg: 13, blast: 75, color: "#ff7a1a", life: 3 });
            SW.Audio.sfx("laugh", { gap: 1 });
          }
          yield* wait(0.6);
        },
        *bats(b, w) {
          yield* telegraph(b, 0.45, "cast");
          for (let i = -3; i <= 3; i++) {
            const a = Math.atan2(w.player.cy - b.cy, w.player.cx - b.cx) + i * 0.13;
            b.shoot(w, { x: b.cx, y: b.cy, vx: Math.cos(a) * 520, vy: Math.sin(a) * 520, kind: "blade", r: 8, dmg: 9, color: "#2a2a30", life: 2.2 });
          }
          SW.Audio.sfx("shoot");
          yield* wait(0.7);
        },
        *gas(b, w) {
          yield* telegraph(b, 0.4, "throw");
          for (let i = 0; i < 2; i++) b.shoot(w, { x: b.cx, y: b.cy, vx: U.rand(-260, 260), vy: -200, g: 900, kind: "glob", r: 10, dmg: 6, color: "#9adf6a", puddle: "gas", life: 3 });
          yield* wait(0.8);
        },
      },
    },

    kingpin: {
      id: "kingpin",
      name: "KINGPIN",
      title: "Lord of the Underworld",
      hp: 1700,
      w: 58,
      h: 92,
      armor: 1,
      stunRes: 0.8,
      look: { scale: 1.32, bulk: 1.9, limbW: 1.45, belly: 6, chestW: 1.15, hipW: 1.35, head: "#e8c8a8", face: null, eyes: { style: "face", angry: true }, hair: baldHead("#e8c8a8"), torso: "#f2f2f2", plates: null, arms: ["#f2f2f2", "#f2f2f2", "#e8c8a8"], legs: ["#ececec", "#ececec", "#2a2a2a"], emblem: { type: "diamond", color: "#7a3aaa" }, front: cane },
      intro: "You've cost me a great deal of money, Spider. Now I'm going to break you myself.",
      defeat: "This city... is still... mine...",
      tip: "Kingpin blocks from the front. Web his feet to trip him, or dodge behind him!",
      phases: [
        { at: 1, attacks: ["rush", "throw", "cane"] },
        { at: 0.5, attacks: ["rush", "throw", "pound", "cane", "rush"] },
      ],
      armorFn(b, w, hit, m) {
        if (b.vulnerable > 0) return m;
        const behind = U.sign(w.player.cx - b.cx) !== b.face;
        if (hit.source === "web") return 0.4;
        return behind ? 1 : 0.15;
      },
      onStunFull(b, w) {
        b.stagger(w, 3, "SLIPPED!");
      },
      attacks: {
        *rush(b, w) {
          yield* telegraph(b, 0.7, "charge");
          const dir = U.sign(w.player.cx - b.cx) || b.face;
          let t = 0;
          b.anim = "charge";
          while (t < 1.4) {
            b.vx = dir * 560;
            b.face = dir;
            b.strike(w, b.front(40), 22, 460);
            if (b.hitL || b.hitR) {
              FX().shake(10, 0.3);
              SW.Audio.sfx("hitHeavy");
              b.open(w, 1.2, "DAZED!");
              break;
            }
            t += yield;
          }
          b.vx = 0;
          yield* wait(1.0);
        },
        *throw(b, w) {
          yield* telegraph(b, 0.6, "raise");
          b.anim = "throw";
          const dx = w.player.cx - b.cx;
          b.shoot(w, { x: b.cx, y: b.y, vx: dx * 1.05, vy: -560, g: 1300, kind: "rock", r: 18, dmg: 18, color: "#7a5a3a", blast: 50, life: 3 });
          yield* wait(0.8);
        },
        *cane(b, w) {
          yield* telegraph(b, 0.45, "cast");
          b.anim = "cast";
          for (let i = 0; i < 3; i++) b.shoot(w, { x: b.cx + b.face * 40, y: b.y + 40, vx: b.face * U.rand(180, 300), vy: U.rand(-60, 40), kind: "glob", r: 12, dmg: 6, color: "#c8a2ff", slow: 2, ghost: true, life: 1.4 });
          yield* wait(0.7);
        },
        *pound(b, w) {
          yield* telegraph(b, 0.6, "raise");
          yield* leapTo(b, w.player.cx, 180);
          b.anim = "slam";
          FX().shake(12, 0.3);
          b.strike(w, { x: b.x - 20, y: b.y + b.h - 30, w: b.w + 40, h: 30 }, 20, 420);
          b.waves(w, 14, 420, "#c8c0b0");
          yield* wait(0.9);
        },
      },
    },

    docock: {
      id: "docock",
      name: "DOCTOR OCTOPUS",
      title: "Mastermind of the Sinister Six",
      hp: 2400,
      w: 34,
      h: 66,
      armor: 0.3,
      look: { scale: 0.95, bulk: 1.15, belly: 3, head: "#e0b898", face: null, eyes: { style: "goggles", color: "#1a1a1a", frame: "#3a3a3a" }, hair: bowlHair, torso: "#2f5a3a", arms: ["#2f5a3a", "#2f5a3a", "#5a3a2a"], legs: ["#2f5a3a", "#2f5a3a", "#3a2a1a"], belt: "#d4a637", buckle: "#9aa2b0" },
      intro: "Six minds, one plan, and you stumbled into all of it. Brilliant, really. Pity it ends here.",
      defeat: "My plan was... perfect... You... insufferable... insect...",
      tip: "Web Ock's arm tips while they're stuck in the floor. Pin two to leave him open!",
      phases: [
        { at: 1, attacks: ["slam", "sweep", "debris"] },
        { at: 0.62, attacks: ["slam", "sweep", "bots", "debris", "slam"] },
        { at: 0.3, attacks: ["laser", "missiles", "stomp"] },
      ],
      init(b) {
        b.arms = [0, 1, 2, 3].map((i) => new Arm(b, i));
        b.parts = null;
      },
      onPhase(b, w, phase) {
        if (phase === 2) {
          // into the Octo-Mech
          b.mech = true;
          b.w = 120;
          b.h = 150;
          b.x = U.clamp(b.x - 40, b.arena.x0 + 20, b.arena.x1 - 140);
          b.y = b.arena.floor - b.h;
          b.armorMech = true;
          FX().blast(b.cx, b.cy, 90, "#9aa2b0");
          FX().word(b.cx, b.y - 40, "OCTO-MECH ONLINE!", 1.5, "#ff5a4e");
          if (w.bossCard) w.bossCard({ name: "OCTO-MECH", title: "Doctor Octopus's Final Weapon" });
          w.event("mech");
        }
      },
      armorFn(b, w, hit, m) {
        if (b.mech) return b.vulnerable > 0 ? 1.5 : 0.12;
        return m;
      },
      onUpdate(b, w, dt) {
        // arms follow their targets
        if (!b.mech) {
          b.arms.forEach((a, i) => {
            if (a.pinned > 0) a.pinned -= dt;
            if (a.stuck > 0) a.stuck -= dt;
            if (a.state === "rest" && a.pinned <= 0) {
              const side = i < 2 ? -1 : 1;
              a.tx = b.cx + side * (40 + (i % 2) * 30) - a.w / 2;
              a.ty = b.y - 20 + (i % 2) * 30 + Math.sin(b.t * 2 + i) * 8;
            }
            if (a.pinned <= 0) {
              a.x = U.lerp(a.x, a.tx, 1 - Math.pow(a.state === "strike" ? 0.0001 : 0.02, dt));
              a.y = U.lerp(a.y, a.ty, 1 - Math.pow(a.state === "strike" ? 0.0001 : 0.02, dt));
            }
          });
        }
      },
      hittablesExtra: true,
      attacks: {
        *slam(b, w) {
          const free = b.arms.filter((a) => a.pinned <= 0);
          const arm = U.pick(free.length ? free : b.arms);
          const p = w.player;
          b.anim = "cast";
          arm.state = "aim";
          arm.tx = p.cx - arm.w / 2;
          arm.ty = p.y - 160;
          b.tele = 0.6;
          yield* wait(0.6);
          b.tele = 0;
          arm.state = "strike";
          arm.ty = b.arena.floor - arm.h;
          yield* wait(0.12);
          FX().shake(8, 0.2);
          SW.Audio.sfx("hitHeavy");
          b.newHit();
          b.strike(w, { x: arm.x - 16, y: arm.y - 40, w: arm.w + 32, h: arm.h + 40 }, 18, 360);
          arm.stuck = 1.8;
          arm.state = "stuck";
          yield* wait(1.8);
          arm.state = "rest";
        },
        *sweep(b, w) {
          b.anim = "windup";
          b.tele = 0.6;
          yield* wait(0.6);
          b.tele = 0;
          const dir = U.sign(w.player.cx - b.cx) || 1;
          const arm = b.arms[dir < 0 ? 0 : 3];
          arm.state = "strike";
          let t = 0;
          while (t < 0.7) {
            const k = t / 0.7;
            arm.tx = b.cx + dir * U.lerp(20, 380, k) - arm.w / 2;
            arm.ty = b.arena.floor - 50;
            b.strike(w, { x: arm.x - 10, y: arm.y - 10, w: arm.w + 20, h: arm.h + 30 }, 16, 340);
            t += yield;
          }
          arm.state = "rest";
          yield* wait(0.4);
        },
        *debris(b, w) {
          b.anim = "raise";
          b.tele = 0.5;
          yield* wait(0.5);
          b.tele = 0;
          for (let i = 0; i < 3; i++) {
            const dx = w.player.cx - b.cx + (i - 1) * 90;
            b.shoot(w, { x: b.cx, y: b.y - 30, vx: dx * 1.0, vy: -600, g: 1300, kind: "rock", r: 14, dmg: 14, color: "#6a6e78", life: 3 });
          }
          yield* wait(0.9);
        },
        *bots(b, w) {
          b.anim = "taunt";
          yield* wait(0.5);
          b.summon(w, "octobot", 3);
          yield* wait(0.8);
        },
        *laser(b, w) {
          b.tele = 0.8;
          yield* wait(0.8);
          b.tele = 0;
          const dir = U.sign(w.player.cx - b.cx) || 1;
          let ang = dir > 0 ? -0.3 : Math.PI + 0.3;
          let t = 0;
          while (t < 1.5) {
            ang += dir * 0.55 * (1 / 60);
            w.addBeam({ x1: b.cx, y1: b.y + 40, x2: b.cx + Math.cos(ang) * 900, y2: b.y + 40 + Math.sin(ang) * 900, life: 1 / 30, dmg: 15 * b.dmgMul, color: "#ff4040", quiet: true });
            t += yield;
          }
          b.open(w, 2, "CORE EXPOSED!");
          yield* wait(2);
        },
        *missiles(b, w) {
          b.tele = 0.5;
          yield* wait(0.5);
          b.tele = 0;
          for (let i = 0; i < 6; i++) {
            b.shoot(w, { x: b.cx + U.rand(-40, 40), y: b.y, vx: U.rand(-200, 200), vy: -380, kind: "missile", r: 8, dmg: 12, color: "#ffb030", homing: 1.8, blast: 50, life: 3.5 });
            SW.Audio.sfx("shoot");
            yield* wait(0.18);
          }
          b.open(w, 1.6, "CORE EXPOSED!");
          yield* wait(1.6);
        },
        *stomp(b, w) {
          b.tele = 0.6;
          yield* wait(0.6);
          b.tele = 0;
          FX().shake(14, 0.4);
          SW.Audio.sfx("boom");
          b.waves(w, 16, 420, "#9aa2b0", 26);
          yield* wait(0.5);
          b.waves(w, 16, 300, "#9aa2b0", 26);
          yield* wait(1);
        },
      },
      draw(ctx, b, w, tint) {
        if (b.mech) return drawMech(ctx, b, tint);
        // arms behind the body
        b.arms.forEach((a) => {
          const ax = a.x + a.w / 2;
          const ay = a.y + a.h / 2;
          const sx = b.cx;
          const sy = b.y + b.h * 0.55;
          ctx.strokeStyle = INK;
          ctx.lineWidth = 9;
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.quadraticCurveTo((sx + ax) / 2, Math.min(sy, ay) - 40, ax, ay);
          ctx.stroke();
          ctx.strokeStyle = "#8a929e";
          ctx.lineWidth = 6;
          ctx.stroke();
          ctx.strokeStyle = "#5a6270";
          ctx.lineWidth = 1;
          ctx.setLineDash([3, 4]);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.fillStyle = a.pinned > 0 ? "#e8f4ff" : a.stuck > 0 ? "#ffd23f" : "#6a727e";
          ctx.strokeStyle = INK;
          ctx.lineWidth = 2;
          ctx.beginPath();
          for (let k = 0; k < 3; k++) {
            const ang = -Math.PI / 2 + (k - 1) * 0.7;
            ctx.moveTo(ax, ay);
            ctx.lineTo(ax + Math.cos(ang) * 14, ay + Math.sin(ang) * 14 + 6);
          }
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(ax, ay, 8, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          if (a.pinned > 0) SW.Draw.web(ctx, ax, ay + 6, 16, "rgba(255,255,255,0.9)", 6, 2, 1);
        });
        const P = SW.Poses;
        const target = P.get(b.anim, b.animT, 0.5);
        b.pose = P.blend(b.pose, target, 0.3);
        SW.Rig.draw(ctx, b.cx, b.y + b.h, b.face, b.pose, b.look, b.t, { tint, tintAlpha: 0.45 });
      },
    },
  };

  // Doc Ock arms join the hittable list.
  const baseHittables = Boss.prototype.hittables;
  Boss.prototype.hittables = function () {
    const list = baseHittables.call(this);
    if (this.arms && !this.mech && this.state === "fight") for (const a of this.arms) list.push(a);
    return list;
  };

  function drawMech(ctx, b, tint) {
    const x = b.cx;
    const y = b.y + b.h;
    const t = b.t;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(b.face, 1);
    ctx.lineWidth = 3;
    ctx.strokeStyle = INK;
    // legs
    for (let i = 0; i < 4; i++) {
      const lx = -50 + i * 33;
      const lift = Math.sin(t * 3 + i) * 4;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 12;
      ctx.beginPath();
      ctx.moveTo(lx * 0.6, -70);
      ctx.lineTo(lx, -35 + lift);
      ctx.lineTo(lx * 1.15, 0);
      ctx.stroke();
      ctx.strokeStyle = "#7a828e";
      ctx.lineWidth = 8;
      ctx.stroke();
    }
    // body
    const g = ctx.createLinearGradient(0, -150, 0, -60);
    g.addColorStop(0, "#9aa2b0");
    g.addColorStop(1, "#4a525e");
    ctx.fillStyle = tint || g;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-60, -70);
    ctx.lineTo(-48, -140);
    ctx.lineTo(48, -140);
    ctx.lineTo(62, -70);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // cockpit with Ock inside
    ctx.fillStyle = "rgba(160,220,255,0.55)";
    ctx.beginPath();
    ctx.ellipse(6, -120, 26, 18, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#e0b898";
    ctx.beginPath();
    ctx.arc(8, -122, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#1a1a1a";
    ctx.fillRect(4, -125, 10, 3);
    // core
    const open = b.vulnerable > 0;
    ctx.fillStyle = open ? `rgba(157,255,106,${0.7 + Math.sin(t * 20) * 0.3})` : "#ff4040";
    ctx.beginPath();
    ctx.arc(0, -90, open ? 14 : 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // big arms
    for (const s of [-1, 1]) {
      ctx.strokeStyle = INK;
      ctx.lineWidth = 14;
      ctx.beginPath();
      ctx.moveTo(s * 50, -120);
      ctx.quadraticCurveTo(s * 100, -170 + Math.sin(t * 2 + s) * 10, s * 90, -60);
      ctx.stroke();
      ctx.strokeStyle = "#8a929e";
      ctx.lineWidth = 10;
      ctx.stroke();
    }
    ctx.restore();
  }

  SW.Boss = Boss;
  SW.Decoy = Decoy;
  SW.BossKit = { wait, walkTo, leapTo, flyTo, telegraph, Decoy, wings, cape, baldHead, beard, INK };
  SW.BOSSES = BOSSES;
})(window.SW);
