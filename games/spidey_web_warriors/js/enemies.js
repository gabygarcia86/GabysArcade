/*
 * Enemies: 11 behavior archetypes (brawler, runner, gunner, brute, flyer, shield, merc,
 * tech, crawler, sniper, turret) dressed as ~30 enemy types across the story. Enemies
 * share attack "tokens" so only a few swing at Spidey at once, telegraph their attacks,
 * react to hits, can be webbed up, and get tougher as the campaign goes on.
 */
(function (SW) {
  "use strict";
  const U = SW.U;
  const FX = () => SW.FX;
  const INK = "#120d1c";

  // ---------- costume pieces ----------
  const hat = {
    beanie: (c) => (ctx, hr) => {
      ctx.fillStyle = c;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(0, -hr * 0.45, hr * 1.0, hr * 0.75, 0, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillRect(-hr, -hr * 0.55, hr * 2, hr * 0.25);
    },
    cap: (c) => (ctx, hr) => {
      ctx.fillStyle = c;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(-hr * 0.1, -hr * 0.5, hr * 0.95, hr * 0.6, 0, Math.PI, 0);
      ctx.lineTo(hr * 1.5, -hr * 0.45);
      ctx.lineTo(hr * 0.8, -hr * 0.35);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    },
    helmet: (c, visor) => (ctx, hr) => {
      ctx.fillStyle = c;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(0, -hr * 0.2, hr * 1.1, hr * 1.0, 0, Math.PI * 0.95, Math.PI * 0.05);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      if (visor) {
        ctx.fillStyle = visor;
        ctx.fillRect(-hr * 0.2, -hr * 0.4, hr * 1.2, hr * 0.38);
      }
    },
    bandana: (c) => (ctx, hr) => {
      ctx.fillStyle = c;
      ctx.beginPath();
      ctx.ellipse(0, -hr * 0.55, hr * 0.98, hr * 0.55, 0, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-hr * 0.9, -hr * 0.5);
      ctx.lineTo(-hr * 1.6, -hr * 0.2);
      ctx.lineTo(-hr * 1.3, -hr * 0.6);
      ctx.fill();
    },
    hood: (c) => (ctx, hr) => {
      ctx.fillStyle = c;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(hr * 0.75, -hr * 0.75);
      ctx.quadraticCurveTo(0, -hr * 1.45, -hr * 1.05, -hr * 0.5);
      ctx.quadraticCurveTo(-hr * 1.25, hr * 0.5, -hr * 0.6, hr * 1.0);
      ctx.lineTo(-hr * 0.4, hr * 0.2);
      ctx.quadraticCurveTo(-hr * 0.3, -hr * 0.6, hr * 0.75, -hr * 0.75);
      ctx.fill();
      ctx.stroke();
    },
    hair: (c) => (ctx, hr) => {
      ctx.fillStyle = c;
      ctx.beginPath();
      ctx.ellipse(-hr * 0.15, -hr * 0.6, hr * 0.95, hr * 0.5, -0.1, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
    },
    fedora: (c) => (ctx, hr) => {
      ctx.fillStyle = c;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(0, -hr * 0.6, hr * 1.4, hr * 0.25, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillRect(-hr * 0.75, -hr * 1.35, hr * 1.5, hr * 0.8);
      ctx.strokeRect(-hr * 0.75, -hr * 1.35, hr * 1.5, hr * 0.8);
    },
  };
  const masks = {
    balaclava: (c) => (ctx, rx, ry) => {
      ctx.fillStyle = c;
      ctx.fillRect(-rx, -ry, rx * 2, ry * 2);
      ctx.fillStyle = "#d9a882";
      ctx.fillRect(-rx * 0.2, -ry * 0.35, rx * 1.3, ry * 0.38);
    },
    domino: (c) => (ctx, rx, ry) => {
      ctx.fillStyle = c;
      ctx.fillRect(-rx, -ry * 0.4, rx * 2, ry * 0.4);
    },
    symbiote: (ctx, rx, ry) => {
      ctx.fillStyle = "#f4f4f8";
      ctx.beginPath();
      ctx.moveTo(-rx * 0.1, ry * 0.35);
      for (let i = 0; i <= 6; i++) ctx.lineTo(-rx * 0.1 + i * rx * 0.17, ry * (i % 2 ? 0.55 : 0.35));
      ctx.lineTo(rx * 0.9, ry * 0.7);
      ctx.lineTo(-rx * 0.1, ry * 0.7);
      ctx.fill();
    },
  };
  const gunHand = (ctx, J) => {
    ctx.save();
    ctx.translate(J.hF.x, J.hF.y);
    ctx.rotate(-J.aF1 + Math.PI / 2);
    ctx.fillStyle = "#2a2d35";
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.2;
    ctx.fillRect(-2, -2.5, 12, 4.5);
    ctx.strokeRect(-2, -2.5, 12, 4.5);
    ctx.fillStyle = "#ff6a4a";
    ctx.fillRect(10, -1.5, 2, 2.5);
    ctx.restore();
  };
  const shieldFront = (color) => (ctx, J, look) => {
    if (look.shieldBroken) return;
    ctx.save();
    ctx.translate(J.hF.x + 4, J.hF.y - 4);
    ctx.fillStyle = color;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    SW.Draw.roundRect(ctx, -3, -26, 9, 44, 3);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "rgba(255,255,255,0.35)";
    ctx.fillRect(0, -22, 2, 30);
    ctx.restore();
  };
  const bag = (ctx, J) => {
    ctx.save();
    ctx.fillStyle = "#c9b27a";
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(J.sh.x - 9, J.sh.y + 4, 7, 9, 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = INK;
    ctx.font = "bold 8px sans-serif";
    ctx.fillText("$", J.sh.x - 11, J.sh.y + 7);
    ctx.restore();
  };
  const glider = (ctx, J) => {
    ctx.save();
    ctx.fillStyle = "#3f6a2a";
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-20, 4);
    ctx.lineTo(22, 4);
    ctx.lineTo(12, 10);
    ctx.lineTo(-14, 10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#ffb030";
    ctx.beginPath();
    ctx.arc(-16, 8, 3 + Math.random() * 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  // A humanoid look helper.
  function H(o) {
    return Object.assign(
      {
        scale: 0.86,
        limbW: 0.95,
        bulk: 1,
        head: o.skin || "#d9a882",
        face: null,
        eyes: { style: "face", angry: true },
        torso: o.shirt,
        arms: [o.shirt, o.sleeve || o.skin || "#d9a882", o.glove || o.skin || "#d9a882"],
        legs: [o.pants, o.pants, o.shoes || "#2a2220"],
        shade: true,
      },
      o
    );
  }

  // ---------- enemy types ----------
  const TYPES = {
    thug: { name: "Street Thug", arch: "brawler", hp: 34, dmg: 8, speed: 150, look: H({ shirt: "#5d6470", pants: "#2e3548", hair: hat.beanie("#2b2b30") }) },
    robber: { name: "Robber", arch: "runner", hp: 26, dmg: 5, speed: 250, xp: 20, look: H({ shirt: "#e8e8ea", torsoStripe: "#202024", pants: "#22252e", mask: masks.domino("#111"), hair: hat.beanie("#111"), front: null, back: bag }) },
    gunthug: { name: "Armed Thug", arch: "gunner", hp: 30, dmg: 7, speed: 130, look: H({ shirt: "#4a2e22", pants: "#2b2b30", hair: hat.cap("#1e3d7a"), front: gunHand }) },
    ganger: { name: "Gang Member", arch: "brawler", hp: 40, dmg: 9, speed: 165, look: H({ shirt: "#9c1e28", sleeve: "#9c1e28", pants: "#303340", hair: hat.bandana("#c8202a"), skin: "#a8724e" }) },
    bruiser: { name: "Bruiser", arch: "brute", hp: 120, dmg: 16, speed: 110, big: true, look: H({ shirt: "#e0e0e0", pants: "#3a3f55", bulk: 1.45, limbW: 1.35, scale: 1.18, hair: hat.hair("#2a1a10"), skin: "#c79068" }) },
    dock: { name: "Dock Smuggler", arch: "brawler", hp: 42, dmg: 9, speed: 160, look: H({ shirt: "#3f5f78", pants: "#2c2c30", hair: hat.beanie("#8c2b20"), skin: "#b07a58" }) },
    smuggler_gun: { name: "Weapons Smuggler", arch: "gunner", hp: 36, dmg: 8, speed: 140, look: H({ shirt: "#556b2f", pants: "#2c2c30", hair: hat.cap("#222"), front: gunHand }) },
    merc: { name: "Mercenary", arch: "merc", hp: 52, dmg: 10, speed: 200, look: H({ shirt: "#4c5260", pants: "#33373f", glove: "#22252b", shoes: "#1a1c20", hair: hat.helmet("#3a3e46", "#9cf2ff"), sleeve: "#4c5260" }) },
    merc_gun: { name: "Merc Gunner", arch: "gunner", hp: 46, dmg: 10, speed: 150, look: H({ shirt: "#4c5260", pants: "#33373f", glove: "#22252b", hair: hat.helmet("#3a3e46", "#ffcf5a"), sleeve: "#4c5260", front: gunHand }) },
    oscorp: { name: "Oscorp Security", arch: "shield", hp: 60, dmg: 10, speed: 140, look: H({ shirt: "#e8eef2", sleeve: "#2d8a5a", pants: "#2d8a5a", glove: "#1c2a24", hair: hat.helmet("#e8eef2", "#36d0a0"), front: shieldFront("#9fe8d0") }) },
    oscorp_gun: { name: "Oscorp Trooper", arch: "gunner", hp: 48, dmg: 10, speed: 140, look: H({ shirt: "#e8eef2", sleeve: "#2d8a5a", pants: "#2d8a5a", glove: "#1c2a24", hair: hat.helmet("#e8eef2", "#36d0a0"), front: gunHand }) },
    tech: { name: "Tech Agent", arch: "tech", hp: 50, dmg: 12, speed: 160, look: H({ shirt: "#1d2030", sleeve: "#1d2030", pants: "#14161f", glove: "#3dd6ff", shoes: "#3dd6ff", hair: hat.helmet("#1d2030", "#3dd6ff"), plates: "#3dd6ff" }) },
    drone: { name: "Hunter Drone", arch: "flyer", hp: 28, dmg: 8, speed: 170, draw: "drone", color: "#a7b4c8", w: 30, h: 22 },
    vulture_drone: { name: "Talon Drone", arch: "flyer", hp: 30, dmg: 9, speed: 190, draw: "drone", color: "#6f8a5a", w: 30, h: 22 },
    goblin: { name: "Goblin Trooper", arch: "flyer", hp: 44, dmg: 11, speed: 210, glider: true, look: H({ shirt: "#3f7a2a", sleeve: "#3f7a2a", pants: "#5a2a7a", glove: "#5a2a7a", head: "#4f9a35", skin: "#4f9a35", eyes: { style: "narrow", color: "#ffe94a" }, hair: hat.hood("#5a2a7a"), back: glider }) },
    sinister: { name: "Sinister Agent", arch: "merc", hp: 64, dmg: 12, speed: 210, look: H({ shirt: "#3a1f5a", sleeve: "#3a1f5a", pants: "#24123a", glove: "#c8a2ff", mask: masks.balaclava("#24123a"), eyes: { style: "narrow", color: "#c8a2ff", glow: "#c8a2ff" }, emblem: { type: "diamond", color: "#c8a2ff" } }) },
    symb: { name: "Symbiote Spawn", arch: "crawler", hp: 34, dmg: 9, speed: 230, draw: "blob", color: "#101018", w: 34, h: 26, split: true },
    symb_brute: { name: "Symbiote Brute", arch: "brute", hp: 150, dmg: 18, speed: 130, big: true, look: H({ head: "#0c0c12", skin: "#0c0c12", shirt: "#0c0c12", sleeve: "#0c0c12", glove: "#0c0c12", pants: "#0c0c12", shoes: "#0c0c12", bulk: 1.5, limbW: 1.4, scale: 1.25, eyes: { style: "narrow", color: "#ffffff" }, mask: masks.symbiote, back: SW.Outfits.extras.tendrils }) },
    maggia: { name: "Maggia Enforcer", arch: "brawler", hp: 50, dmg: 10, speed: 160, look: H({ shirt: "#2a2a30", sleeve: "#2a2a30", pants: "#2a2a30", glove: "#d9a882", hair: hat.fedora("#1a1a1e"), belt: "#8a1a1a" }) },
    maggia_gun: { name: "Maggia Gunman", arch: "gunner", hp: 44, dmg: 10, speed: 140, look: H({ shirt: "#3a2a24", sleeve: "#3a2a24", pants: "#2a2a30", hair: hat.fedora("#3a2a24"), front: gunHand }) },
    hunter: { name: "Hunter Tracker", arch: "merc", hp: 54, dmg: 11, speed: 220, look: H({ shirt: "#5a6b3a", sleeve: "#5a6b3a", pants: "#4a3a2a", hair: hat.bandana("#3a4a2a"), skin: "#c08a60", plates: "#3a4a2a" }) },
    panther: { name: "Hunting Panther", arch: "crawler", hp: 40, dmg: 11, speed: 280, draw: "cat", color: "#1a1a22", w: 44, h: 26 },
    sniper: { name: "Sniper", arch: "sniper", hp: 30, dmg: 14, speed: 0, look: H({ shirt: "#3a3e30", pants: "#2a2c24", hair: hat.cap("#2a2c24"), front: gunHand }) },
    turret: { name: "Security Turret", arch: "turret", hp: 40, dmg: 7, speed: 0, draw: "turret", color: "#8a96a6", w: 30, h: 28 },
    sand: { name: "Sand Construct", arch: "brute", hp: 110, dmg: 15, speed: 120, big: true, look: H({ head: "#c9a56a", skin: "#c9a56a", shirt: "#b8925a", sleeve: "#c9a56a", glove: "#a8824a", pants: "#a8824a", shoes: "#8c6a3a", bulk: 1.4, limbW: 1.35, scale: 1.15, eyes: { style: "dots", color: "#3a2a10" }, shade: true }) },
    phantom: { name: "Illusion Phantom", arch: "brawler", hp: 30, dmg: 9, speed: 170, look: H({ shirt: "#5ad1a0", sleeve: "#5ad1a0", pants: "#2a6a5a", head: "#a8ffe0", skin: "#a8ffe0", eyes: { style: "dots", color: "#fff", glow: "#5affc0" } }) },
    wraith: { name: "Rift Wraith", arch: "tech", hp: 46, dmg: 12, speed: 170, look: H({ shirt: "#4a2a8a", sleeve: "#4a2a8a", pants: "#2a1a5a", head: "#1a1030", skin: "#1a1030", glove: "#b07aff", shoes: "#b07aff", eyes: { style: "dots", color: "#e0c0ff", glow: "#b07aff" } }) },
    clown: { name: "Funhouse Goon", arch: "brawler", hp: 44, dmg: 9, speed: 170, look: H({ shirt: "#ffd23f", sleeve: "#e8344a", pants: "#2a4fc4", head: "#f4f0f0", skin: "#f4f0f0", eyes: { style: "face", angry: true, grin: true }, hair: hat.hair("#ff6a2a") }) },
    conduit: { name: "Conduit Drone", arch: "flyer", hp: 34, dmg: 10, speed: 200, draw: "drone", color: "#ffd400", w: 30, h: 22, shock: true },
    lineman: { name: "Charged Lineman", arch: "brawler", hp: 52, dmg: 11, speed: 160, shockproof: true, look: H({ shirt: "#f2a12a", sleeve: "#f2a12a", pants: "#2a3a5a", hair: hat.helmet("#f2d12a"), glove: "#3a3a3a" }) },
    vault: { name: "Vault Guard", arch: "shield", hp: 66, dmg: 11, speed: 140, look: H({ shirt: "#2a3a5a", sleeve: "#2a3a5a", pants: "#1a2440", hair: hat.cap("#1a2440"), front: shieldFront("#c8d4e8") }) },
    soldier: { name: "Facility Soldier", arch: "gunner", hp: 54, dmg: 11, speed: 150, look: H({ shirt: "#4a5a3a", sleeve: "#4a5a3a", pants: "#3a4a2a", hair: hat.helmet("#3a4a2a", "#222"), front: gunHand }) },
    rat: { name: "Sewer Rat Swarm", arch: "crawler", hp: 18, dmg: 6, speed: 300, draw: "rat", color: "#6a5a4a", w: 26, h: 16 },
    fisk: { name: "Fisk Bodyguard", arch: "brute", hp: 130, dmg: 16, speed: 120, big: true, look: H({ shirt: "#1a1a1e", sleeve: "#1a1a1e", pants: "#1a1a1e", glove: "#d9a882", bulk: 1.45, limbW: 1.3, scale: 1.15, hair: hat.hair("#111"), eyes: { style: "goggles", color: "#111", frame: "#111" } }) },
    octobot: { name: "Octobot", arch: "crawler", hp: 40, dmg: 10, speed: 240, draw: "octobot", color: "#8a96a6", w: 30, h: 24 },
    bat: { name: "Bat Swarm", arch: "flyer", hp: 14, dmg: 6, speed: 230, draw: "bat", color: "#2a1a2a", w: 22, h: 14 },
  };

  // ---------- enemy class ----------
  class Enemy {
    constructor(world, type, x, y, opts = {}) {
      const def = TYPES[type] || TYPES.thug;
      this.type = type;
      this.def = def;
      this.name = def.name;
      this.arch = def.arch;
      const scale = def.look ? (def.look.scale || 0.86) / 0.86 : 1;
      this.w = def.w || Math.round(26 * (def.big ? 1.45 : 1));
      this.h = def.h || Math.round(58 * scale);
      this.x = x - this.w / 2;
      this.y = y - this.h;
      this.vx = 0;
      this.vy = 0;
      this.face = -1;
      const lv = world.levelIndex;
      const diff = world.difficulty;
      this.elite = !!opts.elite;
      const hpScale = (1 + lv * 0.085) * (this.elite ? 1.8 : 1) * diff.enemyHp;
      this.hp = this.maxHp = Math.round(def.hp * hpScale);
      this.dmg = def.dmg * (1 + lv * 0.05) * (this.elite ? 1.3 : 1);
      this.speed = def.speed * (1 + lv * 0.012) * (opts.speedMul || 1);
      this.state = opts.ambush ? "ambush" : "idle";
      this.t = U.rand(0, 3);
      this.animT = 0;
      this.cd = U.rand(0.6, 1.6);
      this.cd2 = U.rand(2, 4);
      this.stunT = 0;
      this.webbed = 0;
      this.webBuild = 0;
      this.slowT = 0;
      this.flash = 0;
      this.pose = null;
      this.dead = false;
      this.dying = false;
      this.big = !!def.big;
      this.illusion = !!opts.illusion;
      this.look = def.look ? (opts.illusion ? Object.assign({}, def.look) : def.look) : null;
      this.shieldBroken = false;
      this.fly = def.arch === "flyer";
      this.homeY = this.y;
      this.anchorX = x;
      this.hitSet = new Set();
      this.xp = Math.round((def.xp || (def.big ? 45 : 22)) * (1 + lv * 0.05) * (this.elite ? 2 : 1));
      this.score = Math.round((def.big ? 400 : 150) * (this.elite ? 2 : 1));
      this.gdir = 1;
      this.anim = "idle";
      this.minion = !!opts.minion;
      this.noSplit = !!opts.noSplit;
      if (this.fly) {
        this.homeY = y - this.h - U.rand(120, 190);
        this.y = this.homeY;
      }
      if (def.glider) this.h = 50;
    }

    get cx() {
      return this.x + this.w / 2;
    }

    // ---------- taking hits ----------
    hurt(world, hit) {
      if (this.dead || this.dying) return 0;
      if (this.illusion) {
        // illusions burst into harmless smoke
        FX().puff(this.cx, this.y + this.h / 2, "rgba(120,255,200,0.6)", 10, 12, 20);
        FX().word(this.cx, this.y - 10, "ILLUSION!", 0.9, "#7affc8");
        SW.Audio.sfx("portal", { vol: 0.5 });
        this.dead = true;
        world.event("illusion");
        return 0;
      }
      const dir = hit.dir || 1;
      // shields block frontal attacks until they're webbed or broken
      if (this.arch === "shield" && !this.shieldBroken && this.webbed <= 0 && this.stunT <= 0 && dir === -this.face && hit.source !== "web" && hit.source !== "special" && hit.from !== "team" && hit.source !== "finisher") {
        if (hit.heavy && Math.random() < 0.35) {
          this.breakShield();
        } else {
          FX().word(this.cx, this.y - 6, "BLOCK", 0.7, "#cfd6e6");
          this.vx = dir * 90;
          return 0;
        }
      }
      let dmg = hit.dmg;
      if (world.radar > 0) dmg *= 1.2;
      if (this.webbed > 0) dmg *= 1.25;
      if (this.def.shockproof && hit.color === "#ffe94a") dmg *= 0.5;
      dmg = Math.max(1, dmg);
      this.hp -= dmg;
      this.flash = 0.12;
      if (hit.web) {
        this.slowT = 1.6;
        this.webBuild += hit.web * (this.big ? 0.6 : 1) * (this.arch === "shield" ? 1.6 : 1);
        if (this.webBuild >= 100 && this.webbed <= 0) {
          this.webbed = this.big ? 2.2 : 3.4;
          this.webBuild = 0;
          if (this.arch === "shield") this.breakShield();
          if (this.attack) this.endAttack(world);
          SW.Audio.sfx("webbed");
          FX().word(this.cx, this.y - 14, "WEBBED!", 0.8, "#e8f4ff");
          SW.Save.data.stats.webbed++;
          world.event("webbed");
        }
      }
      const superArmor = this.big && !hit.heavy && this.webbed <= 0;
      if (!superArmor) {
        this.vx = dir * (hit.kb || 120) * (this.big ? 0.4 : 1);
        if (hit.kbY) this.vy = hit.kbY * (this.big ? 0.4 : 1);
        else if (hit.heavy && !this.fly) this.vy = -180;
        if (this.attack && hit.source !== "web") this.endAttack(world);
        if (this.webbed <= 0) {
          this.hurtT = hit.heavy ? 0.4 : 0.22;
          this.state = "hurt";
        }
      }
      if (hit.stunTime) this.stunT = Math.max(this.stunT, hit.stunTime);
      if (this.fly && this.webbed > 0) this.fly = false; // webbed flyers drop
      if (this.hp <= 0) this.die(world, hit);
      else SW.Audio.sfx("enemyHurt");
      return dmg;
    }

    breakShield() {
      if (this.shieldBroken) return;
      this.shieldBroken = true;
      this.look = Object.assign({}, this.look, { shieldBroken: true });
      FX().debris(this.cx + this.face * 10, this.y + 20, "#9fe8d0", 6);
      FX().word(this.cx, this.y - 20, "SHIELD BROKEN!", 0.8, "#9fe8d0");
    }

    die(world, hit) {
      this.dying = true;
      this.deathT = 0;
      this.hp = 0;
      this.fly = false;
      this.vx = (hit.dir || 1) * 260;
      this.vy = -320;
      this.webbed = 0;
      if (this.attack) this.endAttack(world);
      SW.Audio.sfx("enemyDie");
      world.onKill(this, hit);
      // symbiote spawn splits once
      if (this.def.split && !this.noSplit && !this.minion) {
        for (const s of [-1, 1]) {
          const e = world.spawnEnemy(this.type, this.cx + s * 20, this.y + this.h, { minion: true, noSplit: true });
          if (e) {
            e.w = 24;
            e.h = 18;
            e.hp = e.maxHp = Math.round(this.maxHp * 0.35);
            e.vx = s * 200;
            e.vy = -300;
            e.small = true;
          }
        }
      }
    }

    endAttack(world) {
      if (this.attack && this.attack.token) world.attackTokens = Math.max(0, world.attackTokens - 1);
      this.attack = null;
    }

    // ---------- behavior ----------
    update(dt, world) {
      this.t += dt;
      this.animT += dt;
      if (this.flash > 0) this.flash -= dt;
      if (this.cd > 0) this.cd -= dt;
      if (this.cd2 > 0) this.cd2 -= dt;
      if (this.dying) {
        this.deathT += dt;
        this.vx *= 0.96;
        SW.Physics.moveBody(this, dt, world);
        if (this.deathT > 1.1) this.dead = true;
        return;
      }
      const p = world.player;
      const dx = p.cx - this.cx;
      const dist = Math.abs(dx);
      const ady = Math.abs(p.y + p.h - (this.y + this.h));
      if (this.webbed > 0) {
        this.webbed -= dt;
        this.vx = U.approach(this.vx, 0, 800 * dt);
        if (!this.fly) SW.Physics.moveBody(this, dt, world);
        if (this.webbed <= 0) {
          FX().webBits(this.cx, this.y + this.h / 2, 6);
          this.webBuild = 0;
          if (this.arch === "flyer") this.fly = true;
        }
        this.anim = "webbed";
        return;
      }
      if (this.stunT > 0) {
        this.stunT -= dt;
        this.vx = U.approach(this.vx, 0, 800 * dt);
        if (this.fly) {
          this.vy = 120;
          this.y += this.vy * dt;
          this.x += this.vx * dt;
        } else SW.Physics.moveBody(this, dt, world);
        this.anim = "stun";
        if (Math.random() < dt * 2) FX().stars(this.cx, this.y);
        return;
      }
      if (this.state === "hurt") {
        this.hurtT -= dt;
        this.vx = U.approach(this.vx, 0, 700 * dt);
        if (this.fly) {
          this.x += this.vx * dt;
          this.y += this.vy * dt;
          this.vy *= 0.9;
        } else SW.Physics.moveBody(this, dt, world);
        this.anim = "hurt";
        if (this.hurtT <= 0) this.state = "chase";
        return;
      }
      if (this.slowT > 0) this.slowT -= dt;
      const slow = this.slowT > 0 ? 0.5 : 1;
      if (this.state === "idle" || this.state === "ambush") {
        const wake = this.state === "ambush" ? 260 : 620;
        if ((dist < wake && ady < 300) || world.alarm > 0 || this.forceAggro) {
          if (this.state === "ambush") {
            SW.Audio.sfx("roar", { vol: 0.4 });
            FX().word(this.cx, this.y - 10, "AMBUSH!", 0.9, "#ff5a4e");
          }
          this.state = "chase";
        }
        if (this.state === "ambush") {
          this.anim = "crouch";
          this.alpha = 0.55;
          if (!this.fly) SW.Physics.moveBody(this, dt, world);
          return;
        }
      }
      this.alpha = 1;
      if (this.attack) {
        this.runAttack(dt, world, p);
      } else {
        const fn = ARCH[this.arch] || ARCH.brawler;
        fn(this, dt, world, p, dx, dist, slow);
      }
      if (this.fly) {
        this.x += this.vx * dt;
        this.y += this.vy * dt;
        // keep out of walls
        if (SW.Physics.solidAt(world, this.cx, this.y + this.h / 2)) {
          this.y -= 120 * dt;
          this.vx *= -0.5;
        }
      } else {
        SW.Physics.moveBody(this, dt, world);
      }
      if (this.y > world.level.bottom + 100) {
        this.dead = true;
        world.onKill(this, { dir: 1 }, true);
      }
    }

    // A telegraphed attack: windup (flash), active window, recovery.
    startAttack(world, kind, o = {}) {
      const token = !o.free;
      if (token) {
        if (world.attackTokens >= world.maxAttackers) return false;
        world.attackTokens++;
      }
      this.attack = Object.assign({ kind, t: 0, windup: 0.4, active: 0.14, recover: 0.4, token, done: false }, o);
      this.hitSet.clear();
      return true;
    }

    runAttack(dt, world, p) {
      const a = this.attack;
      a.t += dt;
      const inWind = a.t < a.windup;
      const inAct = a.t >= a.windup && a.t < a.windup + a.active;
      const spec = ATTACKS[a.kind];
      spec(this, dt, world, p, a, inWind, inAct);
      if (a.t >= a.windup + a.active + a.recover) {
        this.endAttack(world);
        this.cd = a.cool || U.rand(1.0, 1.8);
      }
    }

    // Melee hit box in front of the enemy.
    strike(world, p, reach, dmg, kb, opts = {}) {
      if (this.illusion) return;
      const box = { x: this.face > 0 ? this.x + this.w * 0.3 : this.x - reach + this.w * 0.7, y: this.y + 6, w: reach, h: this.h - 8 };
      if (!this.hitSet.has(p) && U.overlap(box, p)) {
        this.hitSet.add(p);
        p.hurt(world, dmg, this.cx, Object.assign({ kb }, opts));
      }
      const b = world.buddy;
      if (b && !this.hitSet.has(b) && U.overlap(box, b) && Math.random() < 0.6) {
        this.hitSet.add(b);
        b.knock(world, this.face);
      }
    }

    // ---------- drawing ----------
    draw(ctx, world) {
      const a = this.attack;
      let anim = this.anim;
      if (this.dying) anim = "ko";
      else if (a) anim = a.anim || "punch1";
      const alpha = this.dying ? Math.max(0, 1 - Math.max(0, this.deathT - 0.6) * 2.5) : this.alpha || 1;
      const flash = this.flash > 0 ? "#ffffff" : a && a.t < a.windup && Math.floor(a.t * 16) % 2 === 0 ? "#ff3a2a" : null;
      ctx.save();
      ctx.globalAlpha = alpha * (this.illusion && world.radar > 0 ? 0.4 : 1);
      if (this.elite && !this.dying) {
        ctx.shadowColor = "#ffd23f";
        ctx.shadowBlur = SW.Rig.glow ? 10 : 0;
      } else if (world.def.dark && SW.Rig.glow) {
        ctx.shadowColor = "rgba(210,190,255,0.9)";
        ctx.shadowBlur = 8;
      }
      if (this.def.draw) drawCreature(ctx, this, world, anim, flash);
      else {
        const P = SW.Poses;
        const target = anim === "walk" || anim === "run" ? P.get(anim, this.t * (this.slowT > 0 ? 0.5 : 1)) : P.get(anim, this.animT, a ? U.clamp(a.t / (a.windup + a.active), 0, 1) : 0, { air: !this.onGround });
        this.pose = P.blend(this.pose, target, anim === "ko" ? 0.2 : 0.4);
        const look = this.look;
        SW.Rig.draw(ctx, this.cx, this.y + this.h, this.face, this.pose, look, this.t, { tint: flash, tintAlpha: 0.5 });
      }
      ctx.restore();
      if (this.webbed > 0) {
        ctx.save();
        ctx.globalAlpha = Math.min(1, this.webbed * 2);
        ctx.fillStyle = "rgba(240,246,255,0.45)";
        SW.Draw.roundRect(ctx, this.x - 4, this.y - 2, this.w + 8, this.h + 4, 10);
        ctx.fill();
        SW.Draw.web(ctx, this.cx, this.y + this.h / 2, Math.max(this.w, this.h) * 0.65, "rgba(255,255,255,0.9)", 8, 3, 1.2);
        ctx.restore();
      }
      // health bar once damaged
      if (!this.dying && this.hp < this.maxHp) {
        const w = Math.max(30, this.w);
        SW.Draw.bar(ctx, this.cx - w / 2, this.y - 12, w, 5, this.hp / this.maxHp, this.elite ? "#ffd23f" : "#ff5a4e", "rgba(0,0,0,0.6)", 2);
        if (this.webBuild > 0) {
          ctx.fillStyle = "#e8f4ff";
          ctx.fillRect(this.cx - w / 2, this.y - 6, (w * this.webBuild) / 100, 2);
        }
      }
      // sniper / tech aim line
      if (a && (a.kind === "snipe" || a.kind === "laser") && a.t < a.windup) {
        ctx.save();
        ctx.strokeStyle = `rgba(255,40,40,${0.3 + (a.t / a.windup) * 0.6})`;
        ctx.lineWidth = a.kind === "laser" ? 2 : 1;
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        ctx.moveTo(this.cx, this.y + 20);
        ctx.lineTo(a.tx, a.ty);
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  // ---------- archetype brains ----------
  function approach(e, dt, target, speed, accel = 1400) {
    e.vx = U.approach(e.vx, target === 0 ? 0 : U.sign(target) * speed, accel * dt);
  }
  function walkAnim(e) {
    e.anim = !e.onGround ? "fall" : Math.abs(e.vx) > 200 ? "run" : Math.abs(e.vx) > 20 ? "walk" : "ready";
  }
  // Don't walk off ledges unless chasing downward.
  function ledgeSafe(e, world, dir) {
    const gb = SW.Physics.groundBelow(world, e.cx + dir * (e.w / 2 + 8), e.y + e.h - 4, 140);
    return gb !== Infinity;
  }

  const ARCH = {
    brawler(e, dt, world, p, dx, dist, slow) {
      e.face = U.sign(dx) || e.face;
      // crowd control: wait your turn at a distance
      const waiting = world.attackTokens >= world.maxAttackers;
      const want = waiting ? 120 + (e.t % 3) * 30 : 36;
      if (dist > want + 10 && (ledgeSafe(e, world, U.sign(dx)) || p.y > e.y)) approach(e, dt, dx, e.speed * slow);
      else if (dist < want - 30) approach(e, dt, -dx, e.speed * 0.5 * slow);
      else approach(e, dt, 0, 0);
      if (dist < 60 && Math.abs(p.cy - (e.y + e.h / 2)) < 50 && e.cd <= 0) {
        e.startAttack(world, "punch", { windup: 0.38 - Math.min(0.15, world.levelIndex * 0.008), anim: U.pick(["punch1", "punch2"]) });
      }
      walkAnim(e);
    },
    runner(e, dt, world, p, dx, dist, slow) {
      // flees with the loot; fights only when cornered
      const away = -U.sign(dx);
      e.face = away;
      if (dist < 420) approach(e, dt, away, e.speed * slow);
      else approach(e, dt, 0, 0);
      if ((e.hitL || e.hitR) && e.onGround) e.vy = -560;
      if (dist < 50 && e.cd <= 0) {
        e.face = U.sign(dx);
        e.startAttack(world, "punch", { windup: 0.3, anim: "punch1", free: true });
      }
      if (dist > 1200 && !world.cam.visible(e.x, e.y, e.w, e.h, 200)) {
        e.dead = true; // got away
        world.event("escaped");
      }
      walkAnim(e);
    },
    gunner(e, dt, world, p, dx, dist, slow) {
      e.face = U.sign(dx) || e.face;
      if (dist < 200 && ledgeSafe(e, world, -U.sign(dx))) approach(e, dt, -dx, e.speed * slow);
      else if (dist > 420) approach(e, dt, dx, e.speed * slow);
      else approach(e, dt, 0, 0);
      if (dist < 520 && e.cd <= 0 && Math.abs(p.y - e.y) < 260) {
        e.startAttack(world, "shoot", { windup: 0.55, active: 0.05, recover: 0.5, anim: "shoot", free: true, cool: U.rand(1.6, 2.4) });
      }
      walkAnim(e);
    },
    brute(e, dt, world, p, dx, dist, slow) {
      e.face = U.sign(dx) || e.face;
      if (e.cd2 <= 0 && dist > 140 && dist < 520 && Math.abs(p.y - e.y) < 120) {
        e.cd2 = U.rand(4, 6);
        e.startAttack(world, "charge", { windup: 0.7, active: 1.1, recover: 0.6, anim: "charge", free: true });
        return;
      }
      if (dist > 60) approach(e, dt, dx, e.speed * slow, 800);
      else approach(e, dt, 0, 0);
      if (dist < 90 && e.cd <= 0) e.startAttack(world, "slam", { windup: 0.6, active: 0.15, recover: 0.6, anim: "slam", free: true });
      walkAnim(e);
    },
    flyer(e, dt, world, p, dx, dist, slow) {
      e.face = U.sign(dx) || e.face;
      const tx = p.cx + Math.sin(e.t * 0.8) * 160;
      const ty = p.y - 150 + Math.sin(e.t * 2.3) * 30;
      e.vx = U.lerp(e.vx, U.clamp((tx - e.cx) * 1.8, -e.speed, e.speed) * slow, 1 - Math.pow(0.1, dt));
      e.vy = U.lerp(e.vy, U.clamp((ty - e.y) * 1.8, -e.speed, e.speed) * slow, 1 - Math.pow(0.1, dt));
      if (e.cd <= 0 && dist < 380) {
        if (e.def.glider || Math.random() < 0.5) e.startAttack(world, "dive", { windup: 0.5, active: 0.7, recover: 0.5, free: true, anim: "fly" });
        else e.startAttack(world, "drop", { windup: 0.3, active: 0.05, recover: 0.3, free: true, cool: 2 });
      }
      e.anim = "hover";
    },
    shield(e, dt, world, p, dx, dist, slow) {
      ARCH.brawler(e, dt, world, p, dx, dist, slow * 0.85);
    },
    merc(e, dt, world, p, dx, dist, slow) {
      e.face = U.sign(dx) || e.face;
      // hops back when Spidey attacks up close
      if (p.atk && dist < 90 && e.onGround && e.cd2 <= 0 && Math.random() < 0.08) {
        e.vx = -U.sign(dx) * 360;
        e.vy = -480;
        e.cd2 = 1.5;
        return;
      }
      if (e.cd2 <= 0 && dist > 160 && dist < 420) {
        e.cd2 = U.rand(3.5, 5);
        e.startAttack(world, "grenade", { windup: 0.45, active: 0.05, recover: 0.4, anim: "throw", free: true });
        return;
      }
      ARCH.brawler(e, dt, world, p, dx, dist, slow * 1.1);
      if (e.attack && e.attack.kind === "punch") e.attack.anim = "kick";
    },
    tech(e, dt, world, p, dx, dist, slow) {
      e.face = U.sign(dx) || e.face;
      if (e.cd2 <= 0 && dist > 260) {
        // blink closer
        e.cd2 = U.rand(4, 6);
        FX().puff(e.cx, e.y + e.h / 2, "rgba(61,214,255,0.6)", 6, 10, 0);
        const nx = p.cx - U.sign(dx) * U.rand(180, 260);
        if (SW.Physics.groundBelow(world, nx, p.y - 40, 400) !== Infinity) {
          e.x = nx - e.w / 2;
          e.y = p.y + p.h - e.h - 40;
          SW.Audio.sfx("portal", { vol: 0.4 });
        }
        return;
      }
      if (dist < 140) approach(e, dt, -dx, e.speed * slow);
      else if (dist > 360) approach(e, dt, dx, e.speed * slow);
      else approach(e, dt, 0, 0);
      if (dist < 480 && e.cd <= 0) e.startAttack(world, "laser", { windup: 0.8, active: 0.2, recover: 0.5, anim: "cast", free: true, cool: 2.2, tx: p.cx, ty: p.cy });
      walkAnim(e);
    },
    crawler(e, dt, world, p, dx, dist, slow) {
      e.face = U.sign(dx) || e.face;
      if (e.onGround) {
        approach(e, dt, dx, e.speed * slow * 0.6, 900);
        if (dist < 320 && e.cd <= 0) {
          e.vy = -U.rand(480, 620);
          e.vx = U.sign(dx) * Math.min(e.speed * 1.4, dist * 2.2);
          e.cd = U.rand(1.2, 2);
          e.pounce = true;
          SW.Audio.sfx("whiff", { vol: 0.4 });
        }
      }
      if (e.pounce && !e.illusion) {
        if (U.overlap(e, p)) {
          p.hurt(world, e.dmg, e.cx, { kb: 200 });
          e.pounce = false;
        }
        if (e.onGround && e.vy >= 0) e.pounce = false;
      }
      e.anim = e.onGround ? "walk" : "jump";
    },
    sniper(e, dt, world, p, dx, dist, slow) {
      e.face = U.sign(dx) || e.face;
      e.vx = 0;
      if (dist < 700 && e.cd <= 0 && world.cam.visible(e.x, e.y, e.w, e.h)) e.startAttack(world, "snipe", { windup: 1.2, active: 0.05, recover: 0.8, anim: "shoot", free: true, cool: 2.6, tx: p.cx, ty: p.cy });
      e.anim = "ready";
    },
    turret(e, dt, world, p, dx, dist, slow) {
      e.face = U.sign(dx) || e.face;
      e.vx = 0;
      if (dist < 520 && e.cd <= 0) e.startAttack(world, "burst", { windup: 0.5, active: 0.5, recover: 0.6, free: true, cool: 2 });
    },
  };

  // ---------- attack behaviors ----------
  const ATTACKS = {
    punch(e, dt, world, p, a, wind, act) {
      e.vx = U.approach(e.vx, wind ? 0 : e.face * 60, 900 * dt);
      if (act) e.strike(world, p, 46, e.dmg, 200);
    },
    shoot(e, dt, world, p, a, wind, act) {
      e.vx = U.approach(e.vx, 0, 900 * dt);
      if (act && !a.done) {
        a.done = true;
        if (e.illusion) return;
        const sx = e.cx + e.face * 18;
        const sy = e.y + 22;
        const ang = Math.atan2(p.cy - sy, p.cx - sx);
        SW.Combat.spawn({ x: sx, y: sy, vx: Math.cos(ang) * 430, vy: Math.sin(ang) * 430, kind: "pellet", team: "enemy", dmg: e.dmg, r: 5, color: "#ff6a4a", life: 2 });
        SW.Audio.sfx("shoot", { vol: 0.5 });
      }
    },
    charge(e, dt, world, p, a, wind, act) {
      if (wind) {
        e.vx = U.approach(e.vx, 0, 900 * dt);
        a.dir = e.face;
        if (Math.random() < 0.3) FX().puff(e.cx - e.face * 10, e.y + e.h, "rgba(200,190,170,0.5)", 1, 6, 10);
        return;
      }
      if (act) {
        e.face = a.dir;
        e.vx = a.dir * e.speed * 3.6;
        e.strike(world, p, 34, e.dmg * 1.2, 380);
        if (e.hitL || e.hitR) {
          // crashed into a wall: stunned
          e.stunT = 1.8;
          FX().shake(6, 0.2);
          FX().stars(e.cx, e.y);
          SW.Audio.sfx("hitHeavy");
          e.endAttack(world);
        }
      } else e.vx = U.approach(e.vx, 0, 1200 * dt);
    },
    slam(e, dt, world, p, a, wind, act) {
      e.vx = 0;
      if (act && !a.done) {
        a.done = true;
        FX().shake(7, 0.25);
        FX().ring(e.cx, e.y + e.h, 70, "#e8d8b8", 0.3, 5);
        SW.Audio.sfx("hitHeavy");
        e.strike(world, p, 70, e.dmg, 300);
        if (!e.illusion) for (const d of [-1, 1]) SW.Combat.spawn({ x: e.cx + d * 30, y: e.y + e.h, vx: d * 330, kind: "wave", team: "enemy", dmg: e.dmg * 0.7, r: 12, h: 16, color: "#e8d8b8", ground: true, ghost: true, life: 1.2 });
      }
    },
    dive(e, dt, world, p, a, wind, act) {
      if (wind) {
        e.vx *= 0.9;
        e.vy = -40;
        a.tx = p.cx;
        a.ty = p.cy;
        return;
      }
      if (act) {
        const ang = Math.atan2(a.ty - (e.y + e.h / 2), a.tx - e.cx);
        e.vx = Math.cos(ang) * 520;
        e.vy = Math.sin(ang) * 520;
        e.face = U.sign(e.vx);
        if (!e.illusion && !e.hitSet.has(p) && U.overlap(e, p)) {
          e.hitSet.add(p);
          p.hurt(world, e.dmg, e.cx, { kb: 220 });
        }
        if (e.def.shock && Math.random() < 0.3) FX().spark(e.cx, e.y + e.h / 2, "#ffe94a", 2, 100);
      } else {
        e.vy = U.approach(e.vy, -260, 1400 * dt);
        e.vx *= 0.95;
      }
    },
    drop(e, dt, world, p, a, wind, act) {
      if (act && !a.done) {
        a.done = true;
        SW.Combat.spawn({ x: e.cx, y: e.y + e.h, vx: e.vx * 0.5, vy: 50, g: 1100, kind: "bomb", team: "enemy", dmg: e.dmg, r: 6, blast: 55, color: e.def.color || "#ff6a3a", life: 3 });
      }
    },
    grenade(e, dt, world, p, a, wind, act) {
      e.vx = 0;
      if (act && !a.done) {
        a.done = true;
        if (e.illusion) return;
        const dx = p.cx - e.cx;
        SW.Combat.spawn({ x: e.cx, y: e.y + 10, vx: dx * 1.1, vy: -520, g: 1300, kind: "bomb", team: "enemy", dmg: e.dmg, r: 6, blast: 70, color: "#5a6070", life: 2.5 });
      }
    },
    laser(e, dt, world, p, a, wind, act) {
      e.vx = 0;
      if (wind) {
        a.tx = U.lerp(a.tx, p.cx, 1 - Math.pow(0.15, dt));
        a.ty = U.lerp(a.ty, p.cy, 1 - Math.pow(0.15, dt));
      }
      if (act && !a.done) {
        a.done = true;
        if (e.illusion) return;
        world.addBeam({ x1: e.cx, y1: e.y + 20, x2: e.cx + (a.tx - e.cx) * 2, y2: e.y + 20 + (a.ty - e.y - 20) * 2, life: 0.22, dmg: e.dmg, color: e.def.look && e.def.look.glove ? e.def.look.glove : "#ff3a3a" });
        SW.Audio.sfx("laser");
      }
    },
    snipe(e, dt, world, p, a, wind, act) {
      if (wind) {
        a.tx = U.lerp(a.tx, p.cx, 1 - Math.pow(0.05, dt));
        a.ty = U.lerp(a.ty, p.cy, 1 - Math.pow(0.05, dt));
      }
      if (act && !a.done) {
        a.done = true;
        const ang = Math.atan2(a.ty - (e.y + 20), a.tx - e.cx);
        SW.Combat.spawn({ x: e.cx, y: e.y + 20, vx: Math.cos(ang) * 900, vy: Math.sin(ang) * 900, kind: "bolt", team: "enemy", dmg: e.dmg, r: 4, color: "#ff3a3a", life: 1.5 });
        SW.Audio.sfx("laser");
      }
    },
    burst(e, dt, world, p, a, wind, act) {
      if (act) {
        a.n = (a.n || 0) + dt;
        if (a.n > 0.14) {
          a.n = 0;
          const ang = Math.atan2(p.cy - (e.y + 8), p.cx - e.cx);
          SW.Combat.spawn({ x: e.cx, y: e.y + 8, vx: Math.cos(ang) * 400, vy: Math.sin(ang) * 400, kind: "pellet", team: "enemy", dmg: e.dmg, r: 4, color: "#ffb030", life: 2 });
          SW.Audio.sfx("shoot", { vol: 0.35 });
        }
      }
    },
  };

  // ---------- non-humanoid enemy art ----------
  function drawCreature(ctx, e, world, anim, flash) {
    const d = e.def;
    const x = e.cx;
    const y = e.y + e.h;
    const t = e.t;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(e.face, 1);
    if (anim === "ko") ctx.rotate(Math.min(1.6, e.deathT * 4));
    ctx.lineWidth = 2;
    ctx.strokeStyle = INK;
    const col = flash || d.color;
    switch (d.draw) {
      case "drone": {
        const bob = Math.sin(t * 6) * 2;
        ctx.translate(0, -e.h / 2 + bob);
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.ellipse(0, 0, e.w / 2, e.h / 2.6, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#1c2230";
        ctx.beginPath();
        ctx.arc(e.w * 0.2, 0, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = e.attack ? "#ff3030" : d.shock ? "#ffe94a" : "#5ad1ff";
        ctx.beginPath();
        ctx.arc(e.w * 0.22, 0, 2.5, 0, Math.PI * 2);
        ctx.fill();
        // rotors
        ctx.strokeStyle = "rgba(255,255,255,0.6)";
        ctx.lineWidth = 1.5;
        const r = Math.sin(t * 50) * 10;
        ctx.beginPath();
        ctx.moveTo(-e.w / 2 - r, -e.h / 2.4);
        ctx.lineTo(-e.w / 2 + r, -e.h / 2.4);
        ctx.moveTo(e.w / 2 - r, -e.h / 2.4);
        ctx.lineTo(e.w / 2 + r, -e.h / 2.4);
        ctx.stroke();
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-e.w / 2 + 2, -2);
        ctx.lineTo(-e.w / 2, -e.h / 2.4);
        ctx.moveTo(e.w / 2 - 2, -2);
        ctx.lineTo(e.w / 2, -e.h / 2.4);
        ctx.stroke();
        break;
      }
      case "blob": {
        const sq = e.onGround ? 1 + Math.sin(t * 10) * 0.08 : 0.85;
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.moveTo(-e.w / 2, 0);
        for (let i = 0; i <= 8; i++) {
          const a = Math.PI + (i / 8) * Math.PI;
          ctx.lineTo(Math.cos(a) * e.w / 2 * (1 + Math.sin(t * 8 + i) * 0.08), Math.sin(a) * e.h * sq);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#fff";
        ctx.beginPath();
        ctx.moveTo(e.w * 0.05, -e.h * 0.6);
        ctx.lineTo(e.w * 0.35, -e.h * 0.75);
        ctx.lineTo(e.w * 0.3, -e.h * 0.45);
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(e.w * 0.0, -e.h * 0.25);
        for (let i = 0; i < 5; i++) ctx.lineTo(e.w * (0.05 + i * 0.07), -e.h * (i % 2 ? 0.15 : 0.28));
        ctx.lineTo(e.w * 0.4, -e.h * 0.25);
        ctx.fill();
        // tendrils
        ctx.strokeStyle = col;
        ctx.lineWidth = 2;
        for (let i = 0; i < 3; i++) {
          ctx.beginPath();
          ctx.moveTo(-e.w * 0.3, -e.h * 0.4);
          ctx.quadraticCurveTo(-e.w * 0.6, -e.h * (0.6 + i * 0.2) + Math.sin(t * 6 + i) * 5, -e.w * 0.8, -e.h * (0.3 + i * 0.25));
          ctx.stroke();
        }
        break;
      }
      case "cat":
      case "rat": {
        const run = Math.sin(t * 18);
        const cat = d.draw === "cat";
        ctx.fillStyle = col;
        // legs
        ctx.strokeStyle = INK;
        ctx.lineWidth = cat ? 4 : 2.5;
        ctx.beginPath();
        ctx.moveTo(e.w * 0.3, -e.h * 0.4);
        ctx.lineTo(e.w * 0.3 + run * 6, 0);
        ctx.moveTo(-e.w * 0.3, -e.h * 0.4);
        ctx.lineTo(-e.w * 0.3 - run * 6, 0);
        ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(0, -e.h * 0.55, e.w * 0.45, e.h * 0.32, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.stroke();
        // head
        ctx.beginPath();
        ctx.ellipse(e.w * 0.45, -e.h * 0.7, e.w * 0.17, e.h * 0.24, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(e.w * 0.38, -e.h * 0.85);
        ctx.lineTo(e.w * 0.42, -e.h * 1.05);
        ctx.lineTo(e.w * 0.5, -e.h * 0.88);
        ctx.fill();
        ctx.fillStyle = cat ? "#ffe94a" : "#ff4040";
        ctx.beginPath();
        ctx.arc(e.w * 0.52, -e.h * 0.74, 1.8, 0, Math.PI * 2);
        ctx.fill();
        // tail
        ctx.strokeStyle = cat ? col : "#c8a0a0";
        ctx.lineWidth = cat ? 3 : 1.5;
        ctx.beginPath();
        ctx.moveTo(-e.w * 0.42, -e.h * 0.6);
        ctx.quadraticCurveTo(-e.w * 0.8, -e.h * (cat ? 1.1 : 0.3) + Math.sin(t * 5) * 4, -e.w * 0.9, -e.h * (cat ? 0.9 : 0.1));
        ctx.stroke();
        break;
      }
      case "turret": {
        ctx.fillStyle = "#4a5260";
        ctx.fillRect(-e.w / 2, -10, e.w, 10);
        ctx.strokeRect(-e.w / 2, -10, e.w, 10);
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(0, -14, 11, Math.PI, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        const p = world.player;
        const ang = Math.atan2(p.cy - (e.y + 10), (p.cx - e.cx) * e.face);
        ctx.save();
        ctx.translate(0, -16);
        ctx.rotate(U.clamp(ang, -1.2, 0.6));
        ctx.fillStyle = "#2a2e36";
        ctx.fillRect(0, -3, 18, 6);
        ctx.strokeRect(0, -3, 18, 6);
        ctx.restore();
        ctx.fillStyle = e.attack ? "#ff3030" : "#5aff8a";
        ctx.beginPath();
        ctx.arc(-4, -18, 2.5, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case "bat": {
        const fl = Math.sin(t * 22);
        ctx.translate(0, -e.h / 2);
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(-e.w * 0.6, -fl * 8);
        ctx.lineTo(-e.w * 0.3, 3);
        ctx.lineTo(0, 2);
        ctx.lineTo(e.w * 0.3, 3);
        ctx.lineTo(e.w * 0.6, -fl * 8);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#ff3a3a";
        ctx.fillRect(2, -2, 2, 2);
        break;
      }
      case "octobot": {
        const run = Math.sin(t * 16);
        ctx.strokeStyle = "#5a6270";
        ctx.lineWidth = 2.5;
        for (let i = 0; i < 4; i++) {
          const lx = -e.w * 0.35 + i * e.w * 0.23;
          ctx.beginPath();
          ctx.moveTo(lx, -e.h * 0.5);
          ctx.quadraticCurveTo(lx + (i % 2 ? run : -run) * 8, -e.h * 0.2, lx + (i - 1.5) * 4, 0);
          ctx.stroke();
        }
        ctx.fillStyle = col;
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(0, -e.h * 0.6, e.w * 0.42, e.h * 0.35, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#ff3a3a";
        ctx.beginPath();
        ctx.arc(e.w * 0.18, -e.h * 0.62, 3.5, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
    }
    ctx.restore();
  }

  SW.ENEMY_TYPES = TYPES;
  SW.Enemy = Enemy;
})(window.SW);
