/*
 * Progression: XP and character levels (max 30), the 10 upgradeable stats, and the
 * rewards for clearing levels. Each level-up gives 2 upgrade points and a small boost to
 * health and web energy; every first clear of a level guarantees at least one level-up.
 */
(function (SW) {
  "use strict";
  const U = SW.U;
  const MAX_LEVEL = 30;
  const MAX_RANK = 5;

  const UPGRADES = [
    { id: "health", name: "Maximum Health", desc: "+15 max health per rank.", icon: "heart", color: "#ff5a6e" },
    { id: "web", name: "Web Energy Capacity", desc: "+15 web energy per rank.", icon: "web", color: "#7fd9ff" },
    { id: "webDmg", name: "Web Shooter Damage", desc: "+12% web damage and faster webbing per rank.", icon: "shot", color: "#c2f1ff" },
    { id: "attack", name: "Basic Attack Damage", desc: "+10% punch and kick damage per rank.", icon: "fist", color: "#ffb347" },
    { id: "combo", name: "Combo Damage", desc: "+3% damage per combo hit, per rank (up to 15 hits).", icon: "combo", color: "#ffd23f" },
    { id: "swing", name: "Swing Speed", desc: "+7% swing power and top speed per rank.", icon: "swing", color: "#9dff6a" },
    { id: "recharge", name: "Web Recharge Speed", desc: "+18% web energy recharge per rank.", icon: "recharge", color: "#5ad1ff" },
    { id: "dodge", name: "Dodge Recovery", desc: "-12% dodge cooldown and longer dodge per rank.", icon: "dodge", color: "#d8a8ff" },
    { id: "special", name: "Special Attack Damage", desc: "+15% Spider Power special damage per rank.", icon: "special", color: "#ff7ad9" },
    { id: "team", name: "Team-Up Energy Efficiency", desc: "+15% Team Energy gain and team-up damage per rank.", icon: "team", color: "#ffe27a" },
  ];

  const Progression = {
    MAX_LEVEL,
    MAX_RANK,
    UPGRADES,

    // XP needed to go from level n to n+1.
    xpFor(n) {
      return 300 + 110 * n;
    },

    // Upgrade cost for the next rank.
    cost(rank) {
      return rank + 1;
    },

    // Spidey's stats with level and upgrades applied.
    stats() {
      const s = SW.Save.data.spidey;
      const up = s.upgrades;
      const lv = s.level - 1;
      return {
        maxHp: Math.round(100 + lv * 3 + up.health * 15),
        maxWeb: Math.round(100 + lv * 2 + up.web * 15),
        webDmg: 1 + up.webDmg * 0.12,
        webStick: 1 + up.webDmg * 0.08,
        atk: (1 + up.attack * 0.1) * (1 + lv * 0.012),
        combo: up.combo * 0.03,
        swing: 1 + up.swing * 0.07,
        recharge: 1 + up.recharge * 0.18,
        dodgeCD: 0.7 * (1 - up.dodge * 0.12),
        dodgeTime: 0.32 + up.dodge * 0.02,
        special: 1 + up.special * 0.15,
        team: 1 + up.team * 0.15,
      };
    },

    // Adds XP; returns the number of levels gained.
    addXP(amount) {
      const s = SW.Save.data.spidey;
      if (s.level >= MAX_LEVEL) return 0;
      s.xp += Math.max(0, Math.floor(amount));
      let gained = 0;
      while (s.level < MAX_LEVEL && s.xp >= this.xpFor(s.level)) {
        s.xp -= this.xpFor(s.level);
        s.level++;
        s.points += 2;
        gained++;
      }
      if (s.level >= MAX_LEVEL) s.xp = 0;
      return gained;
    },

    // Enough XP to reach the next level (used to guarantee a level-up per first clear).
    toNext() {
      const s = SW.Save.data.spidey;
      if (s.level >= MAX_LEVEL) return 0;
      return this.xpFor(s.level) - s.xp;
    },

    canUpgrade(id) {
      const s = SW.Save.data.spidey;
      const r = s.upgrades[id];
      return r < MAX_RANK && s.points >= this.cost(r);
    },

    upgrade(id) {
      if (!this.canUpgrade(id)) return false;
      const s = SW.Save.data.spidey;
      s.points -= this.cost(s.upgrades[id]);
      s.upgrades[id]++;
      SW.Save.write();
      return true;
    },

    // Refunds every point (from the upgrades screen).
    respec() {
      const s = SW.Save.data.spidey;
      for (const u of UPGRADES) {
        for (let r = s.upgrades[u.id] - 1; r >= 0; r--) s.points += this.cost(r);
        s.upgrades[u.id] = 0;
      }
      SW.Save.write();
    },

    // Records a finished level and hands out everything it earned.
    // r: {levelIndex, score, time, tokens, tokensTotal, symbols:[bool,bool,bool], perfect, xp}
    completeLevel(r) {
      const d = SW.Save.data;
      const L = d.levels[r.levelIndex];
      const first = !L.cleared;
      const out = { first, levelsGained: 0, xp: 0, outfit: -1, prize: null, newSymbols: 0, stars: 0 };
      L.cleared = true;
      L.plays++;
      L.best = Math.max(L.best, Math.floor(r.score));
      L.tokens = Math.max(L.tokens, r.tokens);
      L.tokensTotal = r.tokensTotal;
      if (!L.bestTime || r.time < L.bestTime) L.bestTime = Math.round(r.time);
      if (r.perfect) L.perfect = true;
      r.symbols.forEach((got, i) => {
        if (got && !L.symbols[i]) {
          L.symbols[i] = true;
          out.newSymbols++;
        }
      });
      // Stars: 1 for clearing, +1 for most tokens, +1 for a perfect run or all symbols.
      let stars = 1;
      if (r.tokensTotal && r.tokens / r.tokensTotal >= 0.7) stars++;
      if (r.perfect || r.symbols.every(Boolean)) stars++;
      out.stars = stars;
      L.stars = Math.max(L.stars, stars);
      d.campaign.unlocked = Math.max(d.campaign.unlocked, Math.min(20, r.levelIndex + 2));
      let xp = r.xp + 400 + r.levelIndex * 60;
      if (first) xp = Math.max(xp, this.toNext() + 1);
      out.xp = xp;
      out.levelsGained += this.addXP(xp);
      out.outfit = SW.Outfits.unlockForLevel(r.levelIndex);
      const prize = this.checkPrize(r.levelIndex);
      if (prize) {
        out.prize = prize;
        out.levelsGained += prize.levelsGained;
        out.xp += prize.xp;
      }
      if (r.levelIndex === 19) d.campaign.finished = true;
      SW.Save.write();
      return out;
    },

    // All three symbols in a level: hand out its prize once. Returns the prize or null.
    checkPrize(levelIndex) {
      const d = SW.Save.data;
      const L = d.levels[levelIndex];
      if (!L.symbols.every(Boolean) || L.prize) return null;
      L.prize = true;
      const prize = SW.Outfits.prizeFor(levelIndex);
      prize.levelsGained = this.addXP(prize.xp);
      const s = d.spidey;
      if (prize.accessory >= 0 && !s.accessories.includes(prize.accessory)) s.accessories.push(prize.accessory);
      if (prize.victory >= 0 && !s.victories.includes(prize.victory)) s.victories.push(prize.victory);
      if (!d.seen.art.includes(prize.art)) d.seen.art.push(prize.art);
      SW.Save.write();
      return prize;
    },

    // Symbols are saved the moment they're picked up, so quitting doesn't lose them.
    // Returns {fresh, prize}.
    saveSymbol(levelIndex, i) {
      const L = SW.Save.data.levels[levelIndex];
      if (L.symbols[i]) return { fresh: false, prize: null };
      L.symbols[i] = true;
      SW.Save.write();
      return { fresh: true, prize: this.checkPrize(levelIndex) };
    },

    totals() {
      const d = SW.Save.data;
      let symbols = 0;
      let cleared = 0;
      let stars = 0;
      let tokens = 0;
      let prizes = 0;
      d.levels.forEach((l) => {
        symbols += l.symbols.filter(Boolean).length;
        if (l.cleared) cleared++;
        stars += l.stars;
        tokens += l.tokens;
        if (l.prize) prizes++;
      });
      return { symbols, cleared, stars, tokens, prizes };
    },

    xpFrac() {
      const s = SW.Save.data.spidey;
      if (s.level >= MAX_LEVEL) return 1;
      return U.clamp(s.xp / this.xpFor(s.level), 0, 1);
    },
  };

  SW.Progression = Progression;
})(window.SW);
