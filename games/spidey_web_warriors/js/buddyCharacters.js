/*
 * Buddy characters: eight heroes who follow Spidey on buddy missions, fight on their own,
 * use their signature abilities, chat about what's happening, and join Spidey for a
 * unique team-up attack when Team Energy is full. Buddies can be knocked down but never
 * defeated, and need no controls.
 */
(function (SW) {
  "use strict";
  const U = SW.U;
  const FX = () => SW.FX;
  const INK = "#120d1c";

  // ---------- art helpers ----------
  const hornsHair = (ctx, hr) => {
    ctx.fillStyle = "#8e1616";
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.5;
    for (const sx of [-0.25, 0.45]) {
      ctx.beginPath();
      ctx.moveTo(hr * sx - 2.5, -hr * 0.85);
      ctx.lineTo(hr * sx + 1, -hr * 1.55);
      ctx.lineTo(hr * sx + 3, -hr * 0.8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  };
  const holdStick = (color, len = 13) => (ctx, J) => {
    ctx.save();
    ctx.strokeStyle = INK;
    ctx.lineCap = "round";
    ctx.lineWidth = 4.5;
    const a = J.aF1;
    const ex = J.hF.x + Math.sin(a + 0.5) * len;
    const ey = J.hF.y + Math.cos(a + 0.5) * len;
    ctx.beginPath();
    ctx.moveTo(J.hF.x, J.hF.y);
    ctx.lineTo(ex, ey);
    ctx.stroke();
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.restore();
  };
  const blaster = (ctx, J) => {
    ctx.save();
    ctx.translate(J.hF.x, J.hF.y);
    ctx.rotate(-J.aF1 + Math.PI / 2);
    ctx.fillStyle = "#3a3f4a";
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.4;
    ctx.fillRect(-2, -3, 13, 5);
    ctx.strokeRect(-2, -3, 13, 5);
    ctx.fillStyle = "#58d0ff";
    ctx.fillRect(10, -2, 3, 3);
    ctx.restore();
  };
  const longHair = (color) => (ctx, hr, look, t) => {
    ctx.fillStyle = color;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(hr * 0.7, -hr * 0.8);
    ctx.quadraticCurveTo(0, -hr * 1.5, -hr * 1.0, -hr * 0.5);
    ctx.quadraticCurveTo(-hr * 1.6, hr * 0.6 + Math.sin(t * 5) * 2, -hr * 1.4, hr * 2.0);
    ctx.lineTo(-hr * 0.6, hr * 1.0);
    ctx.quadraticCurveTo(-hr * 0.4, -hr * 0.3, hr * 0.7, -hr * 0.8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  };
  const shortHair = (color) => (ctx, hr) => {
    ctx.fillStyle = color;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(-hr * 0.15, -hr * 0.6, hr * 0.95, hr * 0.5, -0.1, Math.PI, 0);
    ctx.lineTo(hr * 0.8, -hr * 0.45);
    ctx.lineTo(-hr * 1.0, -hr * 0.2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  };
  const dominoMask = (color) => (ctx, rx, ry) => {
    ctx.fillStyle = color;
    ctx.fillRect(-rx, -ry * 0.42, rx * 2, ry * 0.42);
  };
  const flames = (ctx, J, look, pose, t) => {
    ctx.save();
    for (let i = 0; i < 7; i++) {
      const k = i / 7;
      const x = U.lerp(J.hip.x, J.head.x, k) - 4 + Math.sin(t * 9 + i * 2) * 3;
      const y = U.lerp(J.hip.y + 10, J.head.y - 4, k);
      const h = 14 + Math.sin(t * 13 + i) * 5;
      ctx.fillStyle = i % 2 ? "rgba(255,200,60,0.8)" : "rgba(255,110,20,0.75)";
      ctx.beginPath();
      ctx.moveTo(x - 7, y);
      ctx.quadraticCurveTo(x - 10, y - h * 0.6, x - 3 - Math.sin(t * 7 + i) * 4, y - h);
      ctx.quadraticCurveTo(x + 4, y - h * 0.5, x + 7, y);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  };
  const katanas = (ctx, J) => {
    ctx.save();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3.5;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(J.sh.x - 6, J.sh.y - 8);
    ctx.lineTo(J.hip.x + 6, J.hip.y + 2);
    ctx.moveTo(J.sh.x + 2, J.sh.y - 10);
    ctx.lineTo(J.hip.x - 8, J.hip.y);
    ctx.stroke();
    ctx.strokeStyle = "#2a2a30";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  };
  const sword = (ctx, J) => {
    ctx.save();
    const a = J.aF1;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3.4;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(J.hF.x, J.hF.y);
    ctx.lineTo(J.hF.x + Math.sin(a + 0.3) * 26, J.hF.y + Math.cos(a + 0.3) * 26);
    ctx.stroke();
    ctx.strokeStyle = "#dfe6f0";
    ctx.lineWidth = 1.8;
    ctx.stroke();
    ctx.restore();
  };
  const dpMask = (ctx, rx, ry) => {
    ctx.fillStyle = "#151515";
    ctx.beginPath();
    ctx.ellipse(rx * 0.82, -ry * 0.2, rx * 0.34, ry * 0.5, 0.2, 0, Math.PI * 2);
    ctx.ellipse(-rx * 0.05, -ry * 0.22, rx * 0.62, ry * 0.5, -0.35, 0, Math.PI * 2);
    ctx.fill();
  };
  const venomTendrils = SW.Outfits.extras.tendrils;

  // ---------- buddy definitions ----------
  const BUDDIES = {
    daredevil: {
      name: "Daredevil",
      color: "#c0161c",
      look: { scale: 0.84, limbW: 0.9, bulk: 0.98, head: "#8e1616", torso: "#8e1616", arms: ["#8e1616", "#8e1616", "#6a0e0e"], legs: ["#8e1616", "#8e1616", "#5a0a0a"], emblem: { type: "dd", color: "#4a0808" }, eyes: { style: "narrow", color: "#3a0505", rimColor: INK }, hair: hornsHair, belt: "#5a0a0a", front: holdStick("#a8121a") },
      range: 60,
      speed: 360,
      lines: {
        start: ["I'll take point. You do the talking, I'll do the listening.", "Ready when you are, webhead."],
        kill: ["Down for the count.", "Heard that one coming a mile away.", "Next!"],
        playerHurt: ["Watch your left!", "Your heartbeat just spiked. Stay sharp."],
        swing: ["I can hear you showing off, you know."],
        combo: ["Nice rhythm. Keep it up."],
        teamReady: ["I've got them mapped. Say the word!"],
        teamup: ["Radar's lit. Let's move!"],
        subBoss: ["Big one. Heavy footsteps, heavier attitude."],
        boss: ["This is it. I can hear the whole building holding its breath."],
        symbol: ["Something's humming behind that wall... ah, you found it."],
        reveal: ["Hold up. I hear something hidden nearby.", "Hollow wall. There's a secret here."],
      },
    },
    torch: {
      name: "Human Torch",
      color: "#ff8a10",
      fly: true,
      look: { scale: 0.84, limbW: 0.9, bulk: 0.96, head: "#ffb030", torso: "#ff8a10", arms: ["#ff9a1f", "#ff8a10", "#ffcf4a"], legs: ["#ff7a00", "#ff8a10", "#ffcf4a"], emblem: { type: "circle", color: "#ffe9a0" }, eyes: { style: "dots", color: "#ffffff", glow: "#ffffff" }, back: flames, shade: true },
      range: 340,
      speed: 380,
      lines: {
        start: ["Flame on! Try to keep up, Spidey.", "Fire and webs. This is gonna look great on the news."],
        kill: ["Toasty!", "Too hot to handle!", "Ha! Well done. Get it?"],
        playerHurt: ["Ooh, that one stung. Need me to warm you up?"],
        swing: ["Show-off! ...Okay, that was pretty cool."],
        combo: ["Look at you go!"],
        teamReady: ["I'm all fired up! Team-up's ready!"],
        teamup: ["Light it up!"],
        subBoss: ["Uh-oh. Bad guy with a bad attitude."],
        boss: ["Big finish! Let's turn up the heat!"],
        symbol: ["Shiny! What is that, a spider sticker?"],
      },
    },
    punisher: {
      name: "The Punisher",
      color: "#e8e8ee",
      look: { scale: 0.86, limbW: 0.95, bulk: 1.08, head: "#e0b08a", face: null, torso: "#1b1c22", arms: ["#1b1c22", "#1b1c22", "#3b3e46"], legs: ["#22242a", "#22242a", "#121316"], emblem: { type: "skull", color: "#f2f2f2" }, eyes: { style: "face", angry: true, color: INK }, hair: shortHair("#1a1410"), belt: "#3b3e46", buckle: "#7c818c", front: blaster },
      range: 380,
      speed: 330,
      lines: {
        start: ["Stay out of my line of fire.", "You do it your way. I'll do it mine. Non-lethal, I know."],
        kill: ["Next.", "Stay down.", "One less."],
        playerHurt: ["Get your head down, kid."],
        swing: ["Flashy. Effective, I'll give you that."],
        combo: ["Not bad."],
        teamReady: ["Pin them. I'll handle the rest."],
        teamup: ["Lockdown. Now."],
        subBoss: ["Here comes the muscle."],
        boss: ["End of the line."],
        symbol: ["Found your little trinket."],
      },
    },
    blackcat: {
      name: "Black Cat",
      color: "#f4f4f8",
      look: { scale: 0.82, limbW: 0.85, bulk: 0.9, head: "#efd2bd", face: null, torso: "#15151a", arms: ["#15151a", "#15151a", "#f4f4f8"], legs: ["#15151a", "#15151a", "#f4f4f8"], eyes: { style: "face", color: "#3fbf6a" }, mask: dominoMask("#101014"), hair: longHair("#f4f4f8"), hipW: 0.95, chestW: 0.92, emblem: null },
      range: 56,
      speed: 380,
      lines: {
        start: ["Try not to fall for me, Spider.", "Partners for tonight. Don't make it weird."],
        kill: ["Bad luck, sweetie.", "Purr-fect.", "Nine lives, and you used all of yours."],
        playerHurt: ["Careful! I like you in one piece."],
        swing: ["Ooh, show-off."],
        combo: ["Now that's what I call style."],
        teamReady: ["Feeling lucky? Let's go!"],
        teamup: ["Luck's on our side!"],
        subBoss: ["Ugh, he's even creepier up close."],
        boss: ["Big score, big trouble."],
        symbol: ["Ooh, shiny. Can I keep it? No? Fine."],
        luck: ["Oops. Did you trip?", "Black cat crossing!"],
      },
    },
    deadpool: {
      name: "Deadpool",
      color: "#c8102e",
      look: { scale: 0.86, limbW: 0.92, bulk: 1.02, head: "#c8102e", torso: "#c8102e", torsoSide: "#151515", arms: ["#c8102e", "#151515", "#151515"], legs: ["#c8102e", "#151515", "#151515"], eyes: { style: "lens", color: "#ffffff", size: 0.8 }, mask: dpMask, belt: "#3a2a20", buckle: "#c8102e", back: katanas, front: sword, emblem: { type: "circle", color: "#151515", inner: null } },
      range: 62,
      speed: 380,
      lines: {
        start: ["Team-up! Do we get a theme song? We should get a theme song.", "Spidey and Deadpool. Best. Buddy. Comedy."],
        kill: ["Ha! Did you see that? Tell me you saw that.", "And he's out! The crowd goes mild!", "Sorry! Not sorry!"],
        playerHurt: ["Ouch! I felt that. Emotionally.", "Walk it off, Webs!"],
        swing: ["Wheee! Okay, my turn next.", "How do you not get dizzy?!"],
        combo: ["Look at that combo! Ten out of ten. No notes."],
        teamReady: ["Maximum effort is fully charged!"],
        teamup: ["MAXIMUM EFFORT!"],
        subBoss: ["Ooh, a mini-boss! Is there a save point?"],
        boss: ["Big bad time! Somebody cue dramatic music!"],
        symbol: ["Collectible acquired! Achievement hunters, rejoice!"],
        random: ["Chimichanga time!", "Has anyone seen my other sword? Oh. It's in my hand.", "I'm in a video game, aren't I?"],
      },
    },
    miles: {
      name: "Miles Morales",
      color: "#e02632",
      look: { scale: 0.82, limbW: 0.88, bulk: 0.92, head: "#141418", headWeb: "#d4202c", torso: "#141418", web: "#d4202c", arms: ["#141418", "#141418", "#d4202c"], legs: ["#141418", "#141418", "#d4202c"], emblem: { type: "big", color: "#e02632" }, eyes: { style: "lens", color: "#ffffff" } },
      range: 64,
      speed: 390,
      lines: {
        start: ["Two spiders, one city. Let's do this!", "I've been practicing. Watch this!"],
        kill: ["Venom strike!", "Boom! Did you see that?", "Gotcha!"],
        playerHurt: ["You okay? I got your back!"],
        swing: ["Race you to the next roof!"],
        combo: ["That's how it's done!"],
        teamReady: ["Team-up's charged! Let's light them up!"],
        teamup: ["Double venom web!"],
        subBoss: ["He's huge! Okay, okay. We got this."],
        boss: ["This is the big one. Together?"],
        symbol: ["A spider symbol! Nice find!"],
        camo: ["Now you see me..."],
      },
    },
    gwen: {
      name: "Ghost-Spider",
      color: "#26d6c4",
      look: { scale: 0.82, limbW: 0.85, bulk: 0.9, head: "#f2f2f6", headWeb: "#c9cdd8", torso: "#f2f2f6", arms: ["#f2f2f6", "#18181e", "#26d6c4"], legs: ["#18181e", "#18181e", "#26d6c4"], emblem: { type: "big", color: "#18181e" }, eyes: { style: "lens", color: "#ffffff", rimColor: "#18181e" }, hoodColor: "#f2f2f6", hairBack: SW.Outfits.extras.hoodBack, hipW: 0.95, chestW: 0.9 },
      range: 70,
      speed: 400,
      lines: {
        start: ["Different dimension, same job. Let's go, partner.", "Try to keep up!"],
        kill: ["Nailed it!", "Too slow!", "That's a wrap!"],
        playerHurt: ["Hey! Eyes up, Spidey!"],
        swing: ["Nice form! Ten points for style."],
        combo: ["In sync! Keep that rhythm!"],
        teamReady: ["Spider sync is ready!"],
        teamup: ["On three! One, two...!"],
        subBoss: ["Oh no. Not him. Not another one of HIM."],
        boss: ["Final act. Let's make it count."],
        symbol: ["Ooh, a spider symbol. Nice!"],
      },
    },
    venom: {
      name: "Agent Venom",
      color: "#eef0f4",
      look: { scale: 0.92, limbW: 1.08, bulk: 1.15, head: "#101014", torso: "#101014", arms: ["#101014", "#101014", "#4a4f5a"], legs: ["#101014", "#101014", "#4a4f5a"], emblem: { type: "big", color: "#eef0f4" }, eyes: { style: "narrow", color: "#ffffff", rim: 2.4 }, belt: "#4a4f5a", buckle: "#9aa2b0", plates: "#2a2d34", back: venomTendrils },
      range: 70,
      speed: 340,
      lines: {
        start: ["Agent Venom, reporting. Let's clean house, Pete... I mean, Spidey.", "Suit's itching for a fight. Let's go."],
        kill: ["Lights out.", "That's a heavy hit!", "Symbiote says hi."],
        playerHurt: ["Hang in there! I'm coming!"],
        swing: ["Show-off. I used to do that, you know."],
        combo: ["That's my guy!"],
        teamReady: ["Suit's surging! Team-up's ready!"],
        teamup: ["Let's show them a real storm!"],
        subBoss: ["That armor won't help him."],
        boss: ["Big target. I like big targets."],
        symbol: ["Got your symbol, buddy."],
      },
    },
  };

  // ---------- buddy class ----------
  class Buddy {
    constructor(world, id, x, y) {
      this.id = id;
      this.def = BUDDIES[id];
      this.name = this.def.name;
      this.w = 26;
      this.h = 58;
      this.x = x - 60;
      this.y = y - this.h;
      this.vx = 0;
      this.vy = 0;
      this.face = 1;
      this.state = "follow";
      this.t = 0;
      this.animT = 0;
      this.cd = 0.5;
      this.cd2 = 3;
      this.cd3 = 5;
      this.stuck = 0;
      this.pose = null;
      this.anim = "idle";
      this.animHold = 0;
      this.speech = null;
      this.sayCD = 0;
      this.alpha = 1;
      this.down = 0;
      this.hitSet = new Set();
      this.gdir = 1;
    }

    get cx() {
      return this.x + this.w / 2;
    }

    say(event, force) {
      const lines = this.def.lines[event];
      if (!lines || (!force && this.sayCD > 0)) return;
      this.speech = { text: U.pick(lines), t: 3.2 };
      this.sayCD = 7;
      SW.Audio.sfx("talk", { gap: 0.2 });
    }

    // Reacts to world events.
    onEvent(name) {
      if (name === "kill" && Math.random() < 0.18) this.say("kill");
      else if (name === "playerHurt" && Math.random() < 0.35) this.say("playerHurt");
      else if (name === "swing" && Math.random() < 0.08) this.say("swing");
      else if (name === "combo") this.say("combo");
      else if (name === "teamReady") this.say("teamReady", true);
      else if (name === "subBoss") this.say("subBoss", true);
      else if (name === "boss") this.say("boss", true);
      else if (name === "symbol") this.say("symbol", true);
      else if (this.id === "deadpool" && Math.random() < 0.05) this.say("random");
    }

    knock(world, dir) {
      if (this.state === "teamup") return;
      this.down = 0.7;
      this.vx = dir * 200;
      this.vy = -260;
      this.anim = "hurt";
    }

    teleportTo(world, x, y) {
      FX().puff(this.cx, this.y + this.h / 2, "rgba(200,200,220,0.6)", 6, 10, 20);
      this.x = x;
      this.y = y - this.h;
      this.vx = this.vy = 0;
      FX().puff(this.cx, this.y + this.h / 2, "rgba(200,200,220,0.6)", 6, 10, 20);
      this.stuck = 0;
    }

    findTarget(world) {
      const p = world.player;
      let best = null;
      let bd = 520;
      const list = world.hittables();
      for (let i = 0; i < list.length; i++) {
        const e = list[i];
        if (e.dead || e.untargetable) continue;
        if (Math.abs(e.x - p.x) > 700) continue;
        const d = Math.hypot(e.x + e.w / 2 - this.cx, e.y + e.h / 2 - (this.y + this.h / 2));
        if (d < bd) {
          bd = d;
          best = e;
        }
      }
      return best;
    }

    update(dt, world) {
      this.t += dt;
      this.animT += dt;
      if (this.sayCD > 0) this.sayCD -= dt;
      if (this.speech && (this.speech.t -= dt) <= 0) this.speech = null;
      if (this.cd > 0) this.cd -= dt;
      if (this.cd2 > 0) this.cd2 -= dt;
      if (this.cd3 > 0) this.cd3 -= dt;
      if (this.animHold > 0) this.animHold -= dt;
      const p = world.player;
      const def = this.def;
      if (this.state === "teamup") return this.updateTeamUp(dt, world);
      if (world.state === "victory") {
        this.anim = "wave";
        this.vx = 0;
        if (!def.fly) SW.Physics.moveBody(this, dt, world);
        return;
      }
      if (this.down > 0) {
        this.down -= dt;
        if (def.fly) {
          this.x += this.vx * dt;
          this.y += this.vy * dt;
          this.vx *= 0.9;
          this.vy *= 0.9;
        } else SW.Physics.moveBody(this, dt, world);
        return;
      }
      // Too far behind, or fell: catch up.
      const far = Math.abs(this.cx - p.cx) > 760 || Math.abs(this.y - p.y) > 520;
      if (far || this.y > world.level.bottom - 40 || this.stuck > 1.8) {
        if (p.onGround || this.stuck > 1.8 || this.y > world.level.bottom - 40) {
          const side = -p.face;
          this.teleportTo(world, p.cx + side * 50 - this.w / 2, p.y + p.h);
        }
      }
      const target = this.findTarget(world);
      this.target = target;
      let goalX = p.cx - p.face * 60;
      let goalY = p.y;
      if (target) {
        const tx = target.x + target.w / 2;
        const side = U.sign(this.cx - tx);
        goalX = tx + side * (def.range > 120 ? Math.min(def.range * 0.7, 240) : 34);
        goalY = target.y;
        if (Math.abs(tx - p.cx) > 650) goalX = p.cx - p.face * 60;
      }
      // per-buddy abilities
      this.abilities(dt, world, target);
      // movement
      if (def.fly) {
        const gx = goalX - this.w / 2;
        const gy = (target ? goalY - 40 : p.y - 50) + Math.sin(this.t * 2) * 10;
        this.vx = U.lerp(this.vx, U.clamp((gx - this.x) * 3, -def.speed * 1.3, def.speed * 1.3), 1 - Math.pow(0.02, dt));
        this.vy = U.lerp(this.vy, U.clamp((gy - this.y) * 3, -400, 400), 1 - Math.pow(0.02, dt));
        this.x += this.vx * dt;
        this.y += this.vy * dt;
        if (Math.random() < 0.4) FX().trail(this.cx + U.rand(-6, 6), this.y + this.h * 0.7, "rgba(255,140,30,0.55)", 6, 0.3);
        if (this.animHold <= 0) this.anim = Math.abs(this.vx) > 160 ? "fly" : "hover";
      } else {
        const dx = goalX - this.cx;
        const want = Math.abs(dx) > 16 ? U.sign(dx) * Math.min(def.speed, Math.abs(dx) * 4 + 60) : 0;
        if (this.animHold <= 0 || this.anim === "run" || this.anim === "walk") this.vx = U.approach(this.vx, want, 2200 * dt);
        else this.vx = U.approach(this.vx, 0, 1200 * dt);
        if (Math.abs(dx) > 16 && this.animHold <= 0) this.face = U.sign(dx);
        const prevX = this.x;
        // jump when blocked or when the goal is above
        if (this.onGround && ((this.hitL || this.hitR) || goalY < this.y - 90 || (Math.abs(dx) > 40 && SW.Physics.groundBelow(world, this.cx + U.sign(dx) * 30, this.y + this.h - 4, 200) === Infinity))) {
          this.vy = -Math.min(980, 640 + Math.max(0, this.y - goalY) * 1.1);
          this.vx = U.sign(dx || this.face) * def.speed;
        }
        SW.Physics.moveBody(this, dt, world);
        if (Math.abs(want) > 0 && Math.abs(this.x - prevX) < 0.5) this.stuck += dt;
        else this.stuck = Math.max(0, this.stuck - dt);
        if (this.animHold <= 0) this.anim = !this.onGround ? (this.vy < 0 ? "jump" : "fall") : Math.abs(this.vx) > 220 ? "run" : Math.abs(this.vx) > 25 ? "walk" : target ? "ready" : "idle";
      }
      if (this.id === "miles" && this.camo > 0) {
        this.camo -= dt;
        this.alpha = 0.35 + Math.sin(this.t * 20) * 0.1;
      } else this.alpha = 1;
    }

    melee(world, dmg, kb, anim, opts = {}) {
      this.anim = anim;
      this.animT = 0;
      this.animHold = opts.hold || 0.28;
      const box = { x: this.face > 0 ? this.x + 6 : this.x - 40, y: this.y + 6, w: this.w + 34, h: this.h - 10 };
      this.hitSet.clear();
      SW.Combat.melee(world, box, { dmg, kb, kbY: opts.kbY, from: "buddy", source: "buddy", heavy: opts.heavy, stunTime: opts.stun, color: opts.color }, this.hitSet);
      SW.Audio.sfx(opts.sfx || "punch", { vol: 0.6 });
    }

    shoot(world, cfg) {
      const t = this.target;
      const sx = this.cx + this.face * 16;
      const sy = this.y + 22;
      let vx = this.face * cfg.speed;
      let vy = 0;
      if (t) {
        const a = Math.atan2(t.y + t.h / 2 - sy, t.x + t.w / 2 - sx);
        vx = Math.cos(a) * cfg.speed;
        vy = Math.sin(a) * cfg.speed;
        this.face = U.sign(vx);
      }
      SW.Combat.spawn(Object.assign({ x: sx, y: sy, vx, vy, team: "player", from: "buddy", source: "buddy", life: 1.2 }, cfg));
    }

    // Character-specific fighting.
    abilities(dt, world, target) {
      const lvl = world.levelIndex;
      const pow = 1 + lvl * 0.06; // buddies grow with the story
      const dist = target ? Math.hypot(target.x + target.w / 2 - this.cx, target.y + target.h / 2 - this.y - this.h / 2) : 9999;
      const p = world.player;
      switch (this.id) {
        case "daredevil":
          if (target && dist < 70 && this.cd <= 0) {
            this.melee(world, 9 * pow, 160, U.pick(["punch1", "punch2", "kick"]), { kbY: -100 });
            this.cd = 0.45;
          } else if (target && dist < 360 && dist > 120 && this.cd2 <= 0) {
            this.anim = "throw";
            this.animT = 0;
            this.animHold = 0.3;
            this.shoot(world, { kind: "boomerang", speed: 520, r: 7, dmg: 10 * pow, color: "#a8121a", returnTo: this, pierce: 3, life: 2.2 });
            this.cd2 = 3;
          }
          if (this.cd3 <= 0) {
            // radar sense: reveals hidden symbols and marks enemies
            this.cd3 = 9;
            world.radar = 4.5;
            FX().ring(this.cx, this.y + 20, 520, "rgba(255,60,60,0.7)", 0.8, 3);
            if (world.hiddenSymbolNear(this.cx, 900)) this.say("reveal", true);
          }
          break;
        case "torch":
          if (target && dist < 420 && this.cd <= 0) {
            this.anim = "cast";
            this.animT = 0;
            this.animHold = 0.25;
            this.shoot(world, { kind: "fireball", speed: 640, r: 8, dmg: 9 * pow, color: "#ff8a10" });
            SW.Audio.sfx("fire", { vol: 0.5 });
            this.cd = 0.8;
          }
          if (target && dist < 150 && this.cd2 <= 0) {
            this.anim = "raise";
            this.animHold = 0.4;
            FX().ring(this.cx, this.y + 30, 130, "#ffb030", 0.4, 6);
            FX().glow(this.cx, this.y + 30, 120, "rgba(255,140,30,0.8)", 0.4);
            SW.Combat.area(world, this.cx, this.y + 30, 130, { dmg: 14 * pow, kb: 240, from: "buddy", source: "buddy", color: "#ff8a10" });
            SW.Audio.sfx("fire");
            this.cd2 = 5;
          }
          break;
        case "punisher":
          if (target && dist < 460 && this.cd <= 0) {
            this.anim = "shoot";
            this.animT = 0;
            this.animHold = 0.5;
            for (let i = 0; i < 3; i++) setTimeout(() => this.state !== "teamup" && world.alive && this.shoot(world, { kind: "pellet", speed: 820, r: 4, dmg: 5 * pow, color: "#58d0ff", kb: 60 }), i * 110);
            SW.Audio.sfx("shoot", { vol: 0.5 });
            this.cd = 1.3;
          }
          if (target && dist < 380 && this.cd2 <= 0) {
            this.anim = "throw";
            this.animT = 0;
            this.animHold = 0.35;
            const tx = target.x + target.w / 2;
            SW.Combat.spawn({ x: this.cx, y: this.y + 10, vx: (tx - this.cx) * 1.2, vy: -480, g: 1300, kind: "bomb", team: "player", from: "buddy", source: "buddy", dmg: 16 * pow, blast: 90, color: "#5a6070", r: 6, life: 2 });
            this.cd2 = 6;
          }
          if (target && dist < 60 && this.cd <= 0.5) {
            this.melee(world, 8 * pow, 200, "punch1");
            this.cd = 0.9;
          }
          break;
        case "blackcat":
          if (target && dist < 66 && this.cd <= 0) {
            this.melee(world, 7 * pow, 120, U.pick(["punch1", "punch2", "kick"]), { sfx: "hit", color: "#f4f4f8" });
            this.cd = 0.3;
          }
          if (this.cd3 <= 0) {
            // bad luck: a random nearby enemy trips
            const list = world.hittables().filter((e) => !e.dead && !e.isBoss && Math.abs(e.x - p.x) < 520);
            if (list.length) {
              const e = U.pick(list);
              e.stunT = Math.max(e.stunT || 0, 1.8);
              FX().word(e.x + e.w / 2, e.y - 10, "BAD LUCK!", 0.8, "#f4f4f8");
              FX().stars(e.x + e.w / 2, e.y);
              if (Math.random() < 0.5) this.say("luck");
            }
            this.cd3 = 6;
          }
          break;
        case "deadpool":
          if (target && dist < 70 && this.cd <= 0) {
            this.melee(world, 10 * pow, 160, U.pick(["punch1", "punch2", "uppercut"]), { sfx: "hit" });
            this.cd = 0.38;
          } else if (target && dist > 200 && dist < 500 && this.cd2 <= 0) {
            // teleport behind them
            this.teleportTo(world, target.x + target.w / 2 - target.face * 40 - this.w / 2, target.y + target.h);
            SW.Audio.sfx("portal", { vol: 0.5 });
            this.cd2 = 4;
          }
          if (target && this.cd3 <= 0) {
            this.cd3 = 8;
            const r = U.randi(0, 2);
            if (r === 0) {
              this.say("random", true);
              this.anim = "throw";
              this.animHold = 0.3;
              SW.Combat.spawn({ x: this.cx, y: this.y + 10, vx: this.face * 380, vy: -420, g: 1200, kind: "bomb", team: "player", from: "buddy", source: "buddy", dmg: 18 * pow, blast: 95, color: "#d9a441", r: 7, life: 2 });
            } else if (r === 1) {
              FX().word(this.cx, this.y - 20, "UNICORN DASH!", 0.9, "#ff9ff0");
              this.anim = "dash";
              this.animHold = 0.5;
              const box = { x: Math.min(this.cx, this.cx + this.face * 340), y: this.y, w: 340, h: this.h };
              this.x += this.face * 300;
              for (let i = 0; i < 10; i++) FX().trail(box.x + i * 34, this.y + 30, ["#ff6b6b", "#ffd93d", "#6bff95", "#6bc5ff", "#c56bff"][i % 5], 9, 0.6);
              this.hitSet.clear();
              SW.Combat.melee(world, box, { dmg: 16 * pow, kb: 260, from: "buddy", source: "buddy", heavy: true }, this.hitSet);
            } else {
              FX().word(this.cx, this.y - 20, "BONK!", 1.1, "#ffd23f");
              this.melee(world, 20 * pow, 120, "slam", { heavy: true, stun: 1.5, hold: 0.4 });
            }
          }
          break;
        case "miles":
          if (target && dist < 70 && this.cd <= 0) {
            const venom = this.cd2 <= 0;
            this.melee(world, (venom ? 14 : 8) * pow, venom ? 200 : 120, venom ? "uppercut" : U.pick(["punch1", "punch2"]), { stun: venom ? 1 : 0, color: "#ffe94a" });
            if (venom) {
              FX().bolt(this.cx, this.y + 20, target.x + target.w / 2, target.y + 20, "#ffe94a");
              SW.Audio.sfx("zap", { vol: 0.6 });
              this.cd2 = 3;
            }
            this.cd = 0.4;
          } else if (target && dist < 380 && this.cd <= 0) {
            this.anim = "shoot";
            this.animHold = 0.2;
            this.shoot(world, { kind: "web", speed: 820, r: 6, dmg: 3 * pow, web: 28, life: 0.6 });
            this.cd = 0.9;
          }
          if (this.cd3 <= 0 && target) {
            this.camo = 3;
            this.cd3 = 10;
            if (Math.random() < 0.5) this.say("camo");
          }
          break;
        case "gwen":
          // synchronized: she attacks whatever Spidey is fighting
          if (target && dist < 80 && this.cd <= 0) {
            if (this.onGround && Math.random() < 0.4) this.vy = -520;
            this.melee(world, 9 * pow, 150, this.onGround ? U.pick(["kick", "punch1"]) : "airkick", { kbY: -150 });
            this.cd = 0.36;
          } else if (target && dist < 400 && this.cd2 <= 0) {
            this.anim = "shoot";
            this.animHold = 0.2;
            this.shoot(world, { kind: "web", speed: 860, r: 6, dmg: 4 * pow, web: 34, life: 0.6 });
            this.cd2 = 1.4;
          }
          break;
        case "venom":
          if (target && dist < 74 && this.cd <= 0) {
            const big = target.isBoss || target.big;
            this.melee(world, 15 * pow * (big ? 1.4 : 1), 300, U.pick(["punch1", "slam", "uppercut"]), { heavy: true, kbY: -160, sfx: "hitHeavy" });
            this.cd = 0.7;
          } else if (target && dist < 240 && dist > 90 && this.cd2 <= 0 && !target.isBoss) {
            // tendril grab pulls the enemy in
            this.anim = "cast";
            this.animHold = 0.3;
            target.vx = U.sign(this.cx - target.x) * 520;
            target.vy = -200;
            this.tendril = { tx: target.x + target.w / 2, ty: target.y + target.h / 2, t: 0.25 };
            SW.Audio.sfx("whiff");
            this.cd2 = 3;
          }
          break;
      }
    }

    // ---------- team-ups ----------
    startTeamUp(world) {
      this.state = "teamup";
      this.tT = 0;
      this.tStep = 0;
      this.say("teamup", true);
      this.teleportTo(world, world.player.cx - world.player.face * 50 - this.w / 2, world.player.y + world.player.h);
      this.targets = world.hittables().filter((e) => !e.dead && world.cam.visible(e.x, e.y, e.w, e.h, 20));
      this.face = world.player.face;
    }

    teamHit(world, e, mult = 1, extra = {}) {
      if (!e || e.dead) return;
      const dmg = 55 * world.player.stats.team * (e.isBoss ? 0.55 : 1) * mult;
      SW.Combat.hit(world, e, Object.assign({ dmg, kb: 260, kbY: -300, heavy: true, from: "team", source: "team", dir: U.sign(e.x - this.x) }, extra));
    }

    updateTeamUp(dt, world) {
      this.tT += dt;
      const t = this.tT;
      const p = world.player;
      const T = this.targets;
      const cx = (this.cx + p.cx) / 2;
      const cy = p.y + 20;
      const once = (k, at) => {
        if (this.tStep < k && t >= at) {
          this.tStep = k;
          return true;
        }
        return false;
      };
      this.vx = 0;
      this.vy = 0;
      this.anim = "raise";
      switch (this.id) {
        case "daredevil":
          if (once(1, 0.1)) FX().ring(cx, cy, 600, "rgba(255,40,40,0.9)", 0.9, 5);
          T.forEach((e, i) => {
            if (once(2 + i, 0.3 + i * 0.12)) {
              this.x = e.x + e.w / 2 - this.w / 2;
              this.y = e.y + e.h - this.h;
              this.anim = "kick";
              this.teamHit(world, e, 1, { stunTime: 1.5 });
              FX().word(e.x + e.w / 2, e.y - 10, "RADAR STRIKE!", 0.8, "#ff6060");
            }
          });
          break;
        case "torch":
          if (once(1, 0.15)) {
            FX().word(cx, cy - 60, "FLAME WEB NOVA!", 1.4, "#ffb030");
            T.forEach((e) => FX().webBits(e.x + e.w / 2, e.y + e.h / 2, 6));
          }
          if (once(2, 0.6)) {
            FX().ring(cx, cy, 460, "#ff8a10", 0.7, 10);
            FX().glow(cx, cy, 300, "rgba(255,140,20,0.9)", 0.6);
            FX().flash("#ff9a30", 0.2);
            T.forEach((e) => this.teamHit(world, e, 1.1, { color: "#ff8a10" }));
            SW.Audio.sfx("fire");
            FX().shake(12, 0.4);
          }
          break;
        case "punisher":
          if (once(1, 0.1)) {
            FX().word(cx, cy - 60, "LOCKDOWN!", 1.4, "#e8e8ee");
            T.forEach((e) => {
              e.webbed = Math.max(e.webbed || 0, 3);
              FX().webBits(e.x + e.w / 2, e.y + e.h / 2, 6);
            });
            SW.Audio.sfx("webbed");
          }
          T.forEach((e, i) => {
            if (once(2 + i, 0.5 + i * 0.1)) {
              this.anim = "shoot";
              FX().bolt(this.cx, this.y + 22, e.x + e.w / 2, e.y + e.h / 2, "#58d0ff");
              this.teamHit(world, e, 1);
            }
          });
          break;
        case "blackcat":
          if (once(1, 0.1)) {
            FX().word(cx, cy - 60, "LUCKY STRIKE!", 1.4, "#f4f4f8");
            T.forEach((e) => {
              e.stunT = Math.max(e.stunT || 0, 2.5);
              FX().stars(e.x + e.w / 2, e.y);
            });
          }
          if (once(2, 0.7)) {
            FX().flash("#ffffff", 0.15);
            T.forEach((e) => this.teamHit(world, e, 1.1));
          }
          break;
        case "deadpool":
          if (once(1, 0.1)) FX().word(cx, cy - 60, "MAXIMUM EFFORT!", 1.5, "#ff3048");
          if (t > 0.2 && t < 1.2) {
            this.anim = "spin";
            const sweep = U.lerp(world.cam.x + 40, world.cam.x + SW.VIEW.w - 40, (t - 0.2) / 1.0);
            this.x = sweep;
            this.y = p.y + p.h - this.h - 30;
            FX().trail(this.cx, this.y + 30, U.pick(["#ff3048", "#ffd23f", "#ffffff"]), 8, 0.4);
            T.forEach((e, i) => {
              if (Math.abs(e.x + e.w / 2 - this.cx) < 40 && once(2 + i, 0)) this.teamHit(world, e, 1.1);
            });
          }
          break;
        case "miles":
          if (once(1, 0.15)) FX().word(cx, cy - 60, "DOUBLE VENOM WEB!", 1.4, "#ffe94a");
          T.forEach((e, i) => {
            if (once(2 + i, 0.4 + i * 0.08)) {
              FX().bolt(this.cx, this.y + 20, e.x + e.w / 2, e.y + e.h / 2, "#ffe94a");
              FX().bolt(p.cx, p.y + 20, e.x + e.w / 2, e.y + e.h / 2, "#ffffff");
              e.webbed = Math.max(e.webbed || 0, 2);
              this.teamHit(world, e, 1, { stunTime: 1.5, color: "#ffe94a" });
              SW.Audio.sfx("zap", { vol: 0.5 });
            }
          });
          break;
        case "gwen":
          if (once(1, 0.1)) FX().word(cx, cy - 60, "SPIDER SYNC!", 1.4, "#26d6c4");
          if (t < 1.2) {
            this.anim = "spin";
            FX().ring(cx, cy, 120 + t * 200, "rgba(38,214,196,0.6)", 0.2, 3);
            T.forEach((e) => {
              if (!e.isBoss && !e.dead) e.x = U.lerp(e.x, cx - e.w / 2, 1 - Math.pow(0.1, dt));
            });
          }
          if (once(2, 1.1)) {
            FX().ring(cx, cy, 400, "#ffffff", 0.5, 8);
            T.forEach((e) => this.teamHit(world, e, 1.15));
          }
          break;
        case "venom":
          if (once(1, 0.1)) FX().word(cx, cy - 60, "SYMBIOTE WEB STORM!", 1.3, "#eef0f4");
          if (t > 0.2 && t < 0.9) {
            T.forEach((e) => {
              if (!e.dead && !e.isBoss) {
                e.y = U.lerp(e.y, e.y - 6, 0.5);
                e.vy = -200;
              }
            });
            this.tendrilsAll = T;
          }
          if (once(2, 0.95)) {
            this.tendrilsAll = null;
            FX().shake(14, 0.4);
            T.forEach((e) => this.teamHit(world, e, 1.25, { kbY: 300 }));
            SW.Audio.sfx("hitHeavy");
          }
          break;
      }
      if (t >= 1.6) {
        this.state = "follow";
        this.tendrilsAll = null;
      }
    }

    // ---------- drawing ----------
    draw(ctx, world) {
      const P = SW.Poses;
      let target;
      const t = this.animT;
      if (this.down > 0) target = P.get("hurt", t, 0, { air: true });
      else if (this.anim === "spin") target = P.get("spin", this.t);
      else if (["run", "walk"].includes(this.anim)) target = P.get(this.anim, this.t);
      else target = P.get(this.anim, t, U.clamp(t / 0.3, 0, 1));
      this.pose = P.blend(this.pose, target, this.anim === "spin" ? 1 : 0.35);
      if (this.tendril && this.tendril.t > 0) {
        this.tendril.t -= 1 / 60;
        ctx.strokeStyle = "#0b0b10";
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(this.cx, this.y + 22);
        ctx.quadraticCurveTo((this.cx + this.tendril.tx) / 2, this.y - 20, this.tendril.tx, this.tendril.ty);
        ctx.stroke();
      }
      if (this.tendrilsAll) {
        ctx.strokeStyle = "#0b0b10";
        ctx.lineWidth = 3;
        this.tendrilsAll.forEach((e) => {
          ctx.beginPath();
          ctx.moveTo(this.cx, this.y + 20);
          ctx.quadraticCurveTo((this.cx + e.x) / 2, this.y - 60, e.x + e.w / 2, e.y + e.h / 2);
          ctx.stroke();
        });
      }
      if (this.def.fly && SW.Rig.glow) {
        ctx.save();
        ctx.shadowColor = "#ff8a10";
        ctx.shadowBlur = 18;
      }
      SW.Rig.draw(ctx, this.cx, this.y + this.h, this.face, this.pose, this.def.look, this.t, { alpha: this.alpha });
      if (this.def.fly && SW.Rig.glow) ctx.restore();
      if (this.speech) {
        SW.Draw.bubble(ctx, this.cx, this.y - 8, this.speech.text, { alpha: Math.min(1, this.speech.t * 2), max: 190, size: 12, minX: world.cam.x + 6, maxX: world.cam.x + SW.VIEW.w - 6 });
      }
    }
  }

  // A small portrait for the HUD and story panels.
  function portrait(ctx, id, x, y, size, t = 0) {
    const def = BUDDIES[id];
    if (!def) return;
    const look = def.look;
    const pose = SW.Poses.get("idle", t);
    SW.Rig.draw(ctx, x, y + size * 1.25, 1, pose, look, t, { scale: (size / 40) / look.scale * 1.4 });
  }

  SW.BUDDIES = BUDDIES;
  SW.Buddy = Buddy;
  SW.buddyPortrait = portrait;
})(window.SW);
