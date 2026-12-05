/*
 * localStorage save: settings, control preferences, campaign progress, the saved arcade
 * run, endless records and lifetime totals. Everything is in one key.
 */
(function (M) {
  "use strict";
  const KEY = "manVsMachines.save.v1";

  const defaults = () => ({
    v: 1,
    settings: {
      quality: "high", music: 0.55, sfx: 0.8, muted: false, shake: 1, dmgNumbers: true,
      autoFullscreen: true, aimAssist: true, touchAutoFire: true, stickSize: 1, leftHanded: false,
      touchBtnSize: 1, touchLayout: null,
      padDeadzone: 0.18, padAutoFire: false,
    },
    progress: { highestStage: 1, highestLevel: 1, campaignWins: 0 },
    arcadeRun: null,
    arcadeBest: { score: 0, level: 0 },
    endless: { score: 0, level: 0, kills: 0, time: 0, bosses: 0, damage: 0 },
    totals: { kills: 0, bosses: 0, runs: 0, damage: 0, time: 0 },
  });

  function merge(base, saved) {
    if (!saved || typeof saved !== "object") return base;
    for (const k of Object.keys(base)) {
      if (!(k in saved)) continue;
      const b = base[k], v = saved[k];
      if (b && typeof b === "object" && !Array.isArray(b)) base[k] = merge(b, v);
      else if (b === null || typeof b === typeof v) base[k] = v;
    }
    return base;
  }

  M.Save = {
    data: defaults(),
    load() {
      try {
        const raw = localStorage.getItem(KEY);
        if (raw) this.data = merge(defaults(), JSON.parse(raw));
      } catch (e) {
        this.data = defaults();
      }
      return this.data;
    },
    write() {
      try {
        localStorage.setItem(KEY, JSON.stringify(this.data));
      } catch (e) {
        /* storage full or blocked: the game keeps running without saving */
      }
    },
    get settings() {
      return this.data.settings;
    },
    unlockLevel(level) {
      const p = this.data.progress;
      p.highestLevel = Math.max(p.highestLevel, Math.min(100, level));
      p.highestStage = Math.max(p.highestStage, Math.min(10, Math.ceil(Math.min(100, level) / 10)));
      this.write();
    },
    addTotals(kills, bosses, damage, time) {
      const t = this.data.totals;
      t.kills += kills;
      t.bosses += bosses;
      t.damage += damage;
      t.time += time;
      this.write();
    },
    resetAll() {
      this.data = defaults();
      this.write();
    },
  };
})(window.MVM);
