/*
 * Outfits: the 20 Spidey suits (cosmetic only), the 10 accessories and 10 victory
 * animations won with Spider symbols, and the look builder the rig draws from.
 * Suit N+1 unlocks when level N is cleared (levels 1-19 unlock suits 2-20).
 */
(function (SW) {
  "use strict";
  const U = SW.U;
  const INK = "#120d1c";

  // ---------- costume extras ----------
  const extras = {
    ironLegs(ctx, J, look, pose, t) {
      ctx.save();
      ctx.lineCap = "round";
      const bx = J.sh.x - 4;
      const by = J.sh.y + 5;
      for (let i = 0; i < 3; i++) {
        const a = -2.2 + i * 0.45 + Math.sin(t * 2 + i) * 0.05;
        const x1 = bx + Math.cos(a) * 14;
        const y1 = by + Math.sin(a) * 14;
        const x2 = x1 + Math.cos(a + 0.9) * 12;
        const y2 = y1 + Math.sin(a + 0.9) * 12;
        ctx.strokeStyle = INK;
        ctx.lineWidth = 4.5;
        ctx.beginPath();
        ctx.moveTo(bx, by);
        ctx.lineTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
        ctx.strokeStyle = look.metal || "#e8b030";
        ctx.lineWidth = 2.4;
        ctx.stroke();
      }
      ctx.restore();
    },
    cape(ctx, J, look, pose, t) {
      const sway = Math.sin(t * 4) * 3 - (pose.lean || 0) * 6;
      ctx.save();
      ctx.fillStyle = look.capeColor || "#c8202c";
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(J.sh.x - 5, J.sh.y - 1);
      ctx.lineTo(J.sh.x + 3, J.sh.y - 2);
      ctx.quadraticCurveTo(J.hip.x - 6 + sway, J.hip.y + 4, J.hip.x - 16 + sway * 2, J.hip.y + 18);
      ctx.lineTo(J.hip.x - 24 + sway * 2, J.hip.y + 12);
      ctx.quadraticCurveTo(J.hip.x - 16 + sway, J.hip.y - 6, J.sh.x - 5, J.sh.y - 1);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = U.rgba("#000000", 0.35);
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(J.sh.x - 2, J.sh.y);
      ctx.lineTo(J.hip.x - 20 + sway * 2, J.hip.y + 15);
      ctx.stroke();
      ctx.restore();
    },
    tendrils(ctx, J, look, pose, t) {
      ctx.save();
      ctx.strokeStyle = "#0b0b10";
      ctx.lineCap = "round";
      for (let i = 0; i < 3; i++) {
        ctx.lineWidth = 3 - i * 0.6;
        ctx.beginPath();
        ctx.moveTo(J.sh.x - 3, J.sh.y + 6 + i * 4);
        ctx.bezierCurveTo(J.sh.x - 14, J.sh.y + Math.sin(t * 5 + i) * 8, J.sh.x - 18, J.sh.y + 10 + Math.cos(t * 4 + i) * 10, J.sh.x - 26 - i * 3, J.sh.y + 4 + Math.sin(t * 6 + i * 2) * 10);
        ctx.stroke();
      }
      ctx.restore();
    },
    hood(ctx, J, look) {
      // sleeveless hoodie over the torso
      ctx.save();
      ctx.translate(J.hip.x, J.hip.y);
      ctx.rotate(J.tA);
      ctx.fillStyle = look.hoodColor;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-8, -1);
      ctx.lineTo(-9.5, -23);
      ctx.lineTo(-3, -25);
      ctx.lineTo(1.5, -13);
      ctx.lineTo(5.5, -25);
      ctx.lineTo(10, -22);
      ctx.lineTo(8.5, -1);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    },
    hoodBack(ctx, hr, look) {
      ctx.fillStyle = look.hoodColor;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(-2.5, 0.5, hr * 1.12, hr * 1.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    },
    noirHat(ctx, hr) {
      ctx.fillStyle = "#1c1c20";
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(0, -hr * 0.55, hr * 1.55, hr * 0.28, -0.05, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-hr * 0.85, -hr * 0.6);
      ctx.lineTo(-hr * 0.7, -hr * 1.45);
      ctx.quadraticCurveTo(0, -hr * 1.75, hr * 0.75, -hr * 1.4);
      ctx.lineTo(hr * 0.9, -hr * 0.6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#3a3a40";
      ctx.fillRect(-hr * 0.8, -hr * 0.95, hr * 1.65, hr * 0.22);
    },
    stars(ctx, J, look, pose, t) {
      ctx.save();
      for (let i = 0; i < 6; i++) {
        const a = i * 1.7 + t * 0.6;
        const x = J.hip.x + Math.cos(a) * 5 + (J.neck.x - J.hip.x) * ((i % 3) / 3 + 0.15);
        const y = J.hip.y + (J.neck.y - J.hip.y) * ((i * 0.37) % 1) + Math.sin(a) * 2;
        ctx.globalAlpha = 0.5 + 0.5 * Math.sin(t * 4 + i * 2);
        ctx.fillStyle = i % 2 ? "#bfe8ff" : "#ffffff";
        ctx.fillRect(x - 0.8, y - 0.8, 1.6, 1.6);
      }
      ctx.restore();
    },
    sparks(ctx, J, look, pose, t) {
      if (Math.sin(t * 13) < 0.6) return;
      ctx.save();
      ctx.strokeStyle = "#fff36a";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      const h = J.hF;
      ctx.moveTo(h.x, h.y);
      ctx.lineTo(h.x + 4, h.y - 5);
      ctx.lineTo(h.x + 1, h.y - 7);
      ctx.lineTo(h.x + 6, h.y - 12);
      ctx.stroke();
      ctx.restore();
    },
  };

  // ---------- accessories (Spider symbol prizes) ----------
  const ACCESSORIES = [
    { id: "cape", name: "Web Cape", desc: "A flowing cape with a web lining." },
    { id: "belt", name: "Utility Belt", desc: "Pouches for spare web cartridges." },
    { id: "pack", name: "Spider Backpack", desc: "Three mechanical spider arms." },
    { id: "scarf", name: "Hero Scarf", desc: "A scarf that streams in the wind." },
    { id: "trail", name: "Web Trail", desc: "Leaves a glowing trail of webs." },
    { id: "pads", name: "Shoulder Pads", desc: "Armored shoulder plates." },
    { id: "gauntlets", name: "Gold Web Gauntlets", desc: "Shiny web-shooter gauntlets." },
    { id: "drone", name: "Spider Drone", desc: "A tiny drone follows Spidey around." },
    { id: "phones", name: "Headphones", desc: "Swinging to his own soundtrack." },
    { id: "halo", name: "Web Halo", desc: "A spinning ring of web energy." },
  ];

  const VICTORIES = [
    { name: "Fist Pump" },
    { name: "Classic Crouch" },
    { name: "Hands on Hips" },
    { name: "Backflip" },
    { name: "Double Thwip" },
    { name: "Crowd Wave" },
    { name: "Selfie" },
    { name: "Victory Dance" },
    { name: "Power Stance" },
    { name: "Web Salute" },
    { name: "Legendary Hover" },
  ];

  // ---------- the 20 suits ----------
  const S = (o) => o;
  const OUTFITS = [
    S({ name: "Classic Red and Blue Suit", desc: "The original. Bright, bold and friendly.", main: "#d4202c", side: "#1f4fb5", limbs: "#1f4fb5", web: "#3a0d12", emblem: { color: INK } }),
    S({ name: "Classic Black Suit", desc: "Sleek black with a bold white spider.", main: "#17171f", side: "#17171f", limbs: "#17171f", web: "#30303c", emblem: { type: "big", color: "#f4f4f8" }, gloves: "#17171f" }),
    S({ name: "Scarlet Suit", desc: "Deep crimson with an oversized black emblem.", main: "#b3122a", side: "#5e0915", limbs: "#5e0915", web: "#1c0306", emblem: { type: "big", color: INK }, belt: "#3a050c" }),
    S({ name: "Advanced Technology Suit", desc: "High-tech weave with a white spider and white gloves.", main: "#d8232e", side: "#1b2f78", limbs: "#1b2f78", web: "#4a0d14", emblem: { type: "big", color: "#f4f6ff" }, gloves: "#f4f6ff", boots: "#f4f6ff", eyes: { style: "lens", rimColor: INK, rim: 2.6 } }),
    S({ name: "Iron Spider-Inspired Suit", desc: "Red and gold armor with three mechanical arms.", main: "#c41c24", side: "#e2a92b", limbs: "#c41c24", web: "#6b0f13", emblem: { color: "#e2a92b" }, plates: "#e8bd50", gloves: "#e2a92b", boots: "#e2a92b", extra: "ironLegs", metal: "#e8b030" }),
    S({ name: "Stealth Suit", desc: "Charcoal fabric with soft green circuitry.", main: "#24272f", side: "#1a1c22", limbs: "#1f2127", web: "#55ff9a", emblem: { color: "#55ff9a", glow: "#55ff9a" }, eyes: { style: "lens", color: "#a4ffcb", glow: "#55ff9a" } }),
    S({ name: "Armored Spider Suit", desc: "Steel plating over red fabric.", main: "#8a96a6", side: "#b51f28", limbs: "#b51f28", web: null, plates: "#4c5563", emblem: { color: "#b51f28" }, bulk: 1.08, eyes: { style: "narrow", color: "#ff5a5a", glow: "#ff3030" }, gloves: "#6c7787", boots: "#6c7787" }),
    S({ name: "White Spider Suit", desc: "Snow white with black web lines.", main: "#eef1f6", side: "#1b1d24", limbs: "#1b1d24", web: "#2a2c34", emblem: { type: "big", color: INK }, eyes: { style: "lens", color: "#7fe3ff", glow: "#7fe3ff" }, gloves: "#eef1f6", boots: "#eef1f6" }),
    S({ name: "Red and Black Suit", desc: "Classic lines, darker attitude.", main: "#d01b26", side: "#121216", limbs: "#121216", web: "#2a0508", emblem: { color: INK } }),
    S({ name: "Blue Future Suit", desc: "A sleek suit from a neon tomorrow.", main: "#1b2a6b", side: "#141d4a", limbs: "#141d4a", web: null, emblem: { type: "big", color: "#e0342d" }, eyes: { style: "narrow", color: "#ff5c4d", glow: "#ff2a1a" }, gloves: "#e0342d", boots: "#e0342d", torsoStripe: null, cape: "#e0342d" }),
    S({ name: "Noir Suit", desc: "Black and white, like an old detective film.", main: "#2c2c31", side: "#232327", limbs: "#232327", web: "#3a3a40", emblem: { color: "#101012" }, eyes: { style: "goggles", color: "#c9cbd3", frame: "#3b3530" }, belt: "#4a3a2a", hat: true, scarf: "#9a9aa2" }),
    S({ name: "Spider Armor", desc: "Heavy dark armor with gold trim.", main: "#7a141a", side: "#1c1c22", limbs: "#1c1c22", web: null, plates: "#d4a637", emblem: { color: "#d4a637" }, bulk: 1.1, eyes: { style: "narrow", color: "#ffffff" }, gloves: "#7a141a", boots: "#7a141a", belt: "#d4a637" }),
    S({ name: "Symbiote Suit", desc: "Glossy living black with restless tendrils.", main: "#0c0c12", side: "#0c0c12", limbs: "#0c0c12", web: null, emblem: { type: "big", color: "#f6f6fa" }, eyes: { style: "narrow", color: "#ffffff", rim: 2.4 }, extra: "tendrils" }),
    S({ name: "Tactical Spider Suit", desc: "Field gear: straps, pouches and a visor.", main: "#4a5240", side: "#1d1f1a", limbs: "#2f3329", web: null, emblem: { color: "#8e1d1d" }, eyes: { style: "visor", color: "#ffcf5a", glow: "#ffb020" }, belt: "#1d1f1a", buckle: "#8e8e7a", plates: "#2c3026" }),
    S({ name: "Scarlet Spider-Inspired Suit", desc: "Red suit with a sleeveless blue hoodie.", main: "#c2202a", side: "#c2202a", limbs: "#c2202a", web: "#5e0d12", emblem: { type: "big", color: INK }, hood: "#2d5bd0" }),
    S({ name: "Cosmic Spider Suit", desc: "A starfield in suit form.", main: "#2b1450", side: "#1a0b33", limbs: "#1a0b33", web: "#7a5cff", emblem: { type: "big", color: "#bff4ff", glow: "#7fe8ff" }, eyes: { style: "lens", color: "#e8fbff", glow: "#7fe8ff" }, extra: "stars" }),
    S({ name: "Electric Spider Suit", desc: "Crackling yellow circuits on black.", main: "#16181e", side: "#16181e", limbs: "#16181e", web: "#ffd400", emblem: { type: "bolt", color: "#ffd400", glow: "#ffd400" }, eyes: { style: "lens", color: "#fff59a", glow: "#ffd400" }, extra: "sparks" }),
    S({ name: "Ultimate Spider Suit", desc: "Bigger eyes, bolder webs, brighter colors.", main: "#e02632", side: "#2149b8", limbs: "#2149b8", web: "#14060a", emblem: { type: "big", color: INK }, eyes: { style: "lens", size: 1.25, rim: 2.8 } }),
    S({ name: "Golden Spider Suit", desc: "Polished gold with dark web lines.", main: "#e8b923", side: "#b88a12", limbs: "#b88a12", web: "#3a2a05", emblem: { color: "#3a2a05" }, eyes: { style: "lens", color: "#ffffff", glow: "#ffe58a" }, glow: "#ffd64a" }),
    S({ name: "Legendary Web Warrior Suit", desc: "Earned by the city's greatest hero.", main: "#e0262f", side: "#14205a", limbs: "#14205a", web: "#5a0a10", emblem: { type: "big", color: "#ffcc33", glow: "#ffcc33" }, eyes: { style: "lens", color: "#ffffff", glow: "#ffe9a0" }, belt: "#ffcc33", plates: null, gloves: "#ffcc33", boots: "#ffcc33", cape: "#14205a" }),
  ];

  const cache = new Map();

  function chain(a, b) {
    if (!a) return b;
    if (!b) return a;
    return (ctx, J, look, pose, t) => {
      a(ctx, J, look, pose, t);
      b(ctx, J, look, pose, t);
    };
  }

  const accessoryDraw = {
    cape: { back: (ctx, J, look, pose, t) => extras.cape(ctx, J, Object.assign({}, look, { capeColor: "#2c3a8c" }), pose, t) },
    belt: {
      overTorso(ctx, J) {
        ctx.save();
        ctx.translate(J.hip.x, J.hip.y);
        ctx.rotate(J.tA);
        ctx.fillStyle = "#3a2f26";
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.3;
        ctx.fillRect(-8, -5, 16, 4);
        ctx.strokeRect(-8, -5, 16, 4);
        ctx.fillStyle = "#c9b27a";
        for (let i = -6; i <= 4; i += 5) ctx.fillRect(i, -6, 3.5, 5);
        ctx.restore();
      },
    },
    pack: { back: (ctx, J, look, pose, t) => extras.ironLegs(ctx, J, { metal: "#9aa6b8" }, pose, t) },
    scarf: {
      back(ctx, J, look, pose, t) {
        ctx.save();
        ctx.strokeStyle = INK;
        ctx.lineWidth = 5;
        ctx.lineCap = "round";
        const w = Math.sin(t * 9);
        ctx.beginPath();
        ctx.moveTo(J.neck.x, J.neck.y + 2);
        ctx.quadraticCurveTo(J.neck.x - 10, J.neck.y + w * 3, J.neck.x - 20, J.neck.y + 4 + w * 5);
        ctx.stroke();
        ctx.strokeStyle = look.scarfColor || "#f2d64b";
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.restore();
      },
    },
    trail: {},
    pads: {
      front(ctx, J) {
        ctx.save();
        ctx.fillStyle = "#7d8796";
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.ellipse(J.sh.x + 1, J.sh.y + 1, 6, 4, J.tA, Math.PI, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      },
    },
    gauntlets: {
      front(ctx, J) {
        ctx.save();
        ctx.fillStyle = "#ffcc33";
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.3;
        const x = J.eF.x + (J.hF.x - J.eF.x) * 0.7;
        const y = J.eF.y + (J.hF.y - J.eF.y) * 0.7;
        ctx.beginPath();
        ctx.arc(x, y, 3.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      },
    },
    drone: {},
    phones: {
      hair(ctx, hr) {
        ctx.strokeStyle = "#20202a";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, hr * 1.05, -Math.PI * 0.95, -Math.PI * 0.05);
        ctx.stroke();
        ctx.fillStyle = "#e8344a";
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.ellipse(-hr * 0.15, hr * 0.1, 3.2, 4.2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      },
    },
    halo: {
      front(ctx, J, look, pose, t) {
        ctx.save();
        ctx.strokeStyle = "rgba(140,230,255,0.85)";
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.ellipse(J.head.x, J.head.y - J.hr - 5, 9, 2.6, 0, 0, Math.PI * 2);
        ctx.stroke();
        for (let i = 0; i < 4; i++) {
          const a = t * 3 + (i * Math.PI) / 2;
          ctx.fillStyle = "#e6fbff";
          ctx.fillRect(J.head.x + Math.cos(a) * 9 - 1, J.head.y - J.hr - 5 + Math.sin(a) * 2.6 - 1, 2, 2);
        }
        ctx.restore();
      },
    },
  };

  const Outfits = {
    OUTFITS,
    ACCESSORIES,
    VICTORIES,
    extras,

    // Builds (and caches) the rig look for a suit with an optional accessory.
    look(index, accessory = -1) {
      const key = index + ":" + accessory;
      if (cache.has(key)) return cache.get(key);
      const o = OUTFITS[U.clamp(index | 0, 0, OUTFITS.length - 1)];
      const look = {
        scale: 0.84,
        limbW: 0.9,
        bulk: o.bulk || 0.96,
        legLen: 1.02,
        head: o.main,
        headWeb: o.web,
        torso: o.main,
        torsoSide: o.side !== o.main ? o.side : null,
        torsoStripe: o.torsoStripe || null,
        web: o.web,
        plates: o.plates || null,
        belt: o.belt || null,
        buckle: o.buckle || null,
        arms: [o.main, o.main, o.gloves || o.main],
        legs: [o.limbs, o.limbs, o.boots || o.main],
        emblem: o.emblem,
        eyes: Object.assign({ style: "lens", color: "#ffffff" }, o.eyes || {}),
        metal: o.metal,
        hoodColor: o.hood,
        scarfColor: o.scarf,
        glowColor: o.glow,
        seed: index * 1.7,
      };
      if (o.limbs !== o.main && o.side !== o.main) {
        // classic two-tone arms: color on the upper arm, main color forearms
        look.arms = [o.main, o.main, o.gloves || o.main];
      }
      let back = null;
      let behind = null;
      let over = null;
      let front = null;
      let hair = null;
      if (o.extra === "ironLegs") back = chain(back, extras.ironLegs);
      if (o.extra === "tendrils") back = chain(back, extras.tendrils);
      if (o.extra === "stars") over = chain(over, extras.stars);
      if (o.extra === "sparks") front = chain(front, extras.sparks);
      if (o.cape) back = chain(back, (ctx, J, l, p, t) => extras.cape(ctx, J, Object.assign({}, l, { capeColor: o.cape }), p, t));
      if (o.hood) {
        over = chain(over, extras.hood);
        look.hairBack = extras.hoodBack;
      }
      if (o.hat) hair = extras.noirHat;
      if (o.scarf) back = chain(back, accessoryDraw.scarf.back);
      const acc = ACCESSORIES[accessory];
      if (acc) {
        const a = accessoryDraw[acc.id];
        if (a.back) back = chain(back, a.back);
        if (a.overTorso) over = chain(over, a.overTorso);
        if (a.front) front = chain(front, a.front);
        if (a.hair) {
          const h0 = hair;
          hair = (ctx, hr, l, t) => {
            if (h0) h0(ctx, hr, l, t);
            a.hair(ctx, hr, l, t);
          };
        }
        look.accessory = acc.id;
      }
      look.back = back;
      look.behindTorso = behind;
      look.overTorso = over;
      look.front = front;
      look.hair = hair;
      cache.set(key, look);
      return look;
    },

    unlocked(index) {
      return SW.Save.data.spidey.outfits.includes(index);
    },

    // Which level unlocks a suit (0 = available from the start).
    unlockLevel(index) {
      return index;
    },

    select(index) {
      if (!this.unlocked(index)) return false;
      const s = SW.Save.data.spidey;
      s.outfit = index;
      s.newOutfits = s.newOutfits.filter((n) => n !== index);
      SW.Save.write();
      return true;
    },

    selectAccessory(index) {
      const s = SW.Save.data.spidey;
      if (index !== -1 && !s.accessories.includes(index)) return false;
      s.accessory = index;
      SW.Save.write();
      return true;
    },

    selectVictory(index) {
      const s = SW.Save.data.spidey;
      if (!s.victories.includes(index)) return false;
      s.victory = index;
      SW.Save.write();
      return true;
    },

    // Called when a level is cleared. Returns the new suit index or -1.
    unlockForLevel(levelIndex) {
      const next = levelIndex + 1;
      if (next >= OUTFITS.length) return -1;
      const s = SW.Save.data.spidey;
      if (s.outfits.includes(next)) return -1;
      s.outfits.push(next);
      s.outfits.sort((a, b) => a - b);
      s.newOutfits.push(next);
      SW.Save.write();
      return next;
    },

    // The prize for finding all three Spider symbols in a level.
    prizeFor(levelIndex) {
      const even = levelIndex % 2 === 0;
      return {
        xp: 500 + levelIndex * 50,
        art: levelIndex,
        accessory: even ? levelIndex / 2 : -1,
        victory: even ? -1 : (levelIndex + 1) / 2,
      };
    },

    // A small preview canvas of a suit (used by menus).
    preview(canvas, index, accessory = -1, anim = "idle", t = 0, opts = {}) {
      const ctx = canvas.getContext("2d");
      const w = canvas.width;
      const h = canvas.height;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, w, h);
      const look = this.look(index, accessory);
      const pose = anim === "victory" ? SW.Poses.victory(opts.victory || 0, t) : SW.Poses.get(anim, t);
      const sc = (h / 80) * (opts.zoom || 1);
      SW.Rig.draw(ctx, w / 2, h * 0.9, 1, pose, look, t, { scale: (sc / look.scale) * 0.9 });
      if (look.accessory === "drone") {
        ctx.fillStyle = "#9aa6b8";
        ctx.beginPath();
        ctx.arc(w * 0.75, h * 0.25 + Math.sin(t * 3) * 3, 4 * (h / 80), 0, Math.PI * 2);
        ctx.fill();
      }
      if (opts.locked) {
        // silhouette only
        ctx.globalCompositeOperation = "source-atop";
        ctx.fillStyle = "#15111f";
        ctx.fillRect(0, 0, w, h);
      }
      if (opts.bg !== false) {
        ctx.globalCompositeOperation = "destination-over";
        const g = ctx.createRadialGradient(w / 2, h * 0.55, 4, w / 2, h * 0.55, w * 0.7);
        g.addColorStop(0, "rgba(255,210,63,0.35)");
        g.addColorStop(1, "rgba(255,210,63,0)");
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);
      }
      ctx.globalCompositeOperation = "source-over";
    },
  };

  SW.Outfits = Outfits;
})(window.SW);
