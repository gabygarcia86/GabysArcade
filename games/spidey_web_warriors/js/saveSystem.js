/*
 * Progress and settings in localStorage. Missing or damaged data falls back to defaults
 * field by field, so a bad value can never stop the game from loading.
 */
(function (SW) {
  "use strict";
  const KEY = "spideyWebWarriors.save.v1";
  const LEVEL_COUNT = 20;
  const UPGRADE_KEYS = ["health", "web", "webDmg", "attack", "combo", "swing", "recharge", "dodge", "special", "team"];

  function defaultKeys() {
    return {
      left: ["KeyA", "ArrowLeft"],
      right: ["KeyD", "ArrowRight"],
      up: ["KeyW", "ArrowUp"],
      down: ["KeyS", "ArrowDown"],
      jump: ["Space", ""],
      attack: ["KeyJ", ""],
      web: ["KeyK", ""],
      swing: ["KeyL", ""],
      dodge: ["ShiftLeft", "ShiftRight"],
      interact: ["KeyE", ""],
      special: ["KeyQ", ""],
      teamup: ["KeyR", ""],
      pause: ["Escape", "KeyP"],
      info: ["Tab", ""],
    };
  }

  function defaultLevel() {
    return { cleared: false, best: 0, stars: 0, symbols: [false, false, false], tokens: 0, tokensTotal: 0, bestTime: 0, perfect: false, prize: false, plays: 0 };
  }

  function defaults() {
    const upgrades = {};
    UPGRADE_KEYS.forEach((k) => (upgrades[k] = 0));
    const levels = [];
    for (let i = 0; i < LEVEL_COUNT; i++) levels.push(defaultLevel());
    return {
      v: 1,
      campaign: { unlocked: 1, started: false, finished: false, introSeen: false, endingSeen: false },
      levels,
      spidey: {
        level: 1,
        xp: 0,
        points: 0,
        upgrades,
        outfit: 0,
        outfits: [0],
        accessory: -1,
        accessories: [],
        victory: 0,
        victories: [0],
        newOutfits: [],
      },
      stats: {
        kills: 0,
        swings: 0,
        longestSwing: 0,
        maxCombo: 0,
        tokens: 0,
        deaths: 0,
        dodges: 0,
        perfectDodges: 0,
        webs: 0,
        webbed: 0,
        finishers: 0,
        specials: 0,
        teamups: 0,
        secrets: 0,
        secretIds: [],
        rescues: 0,
        bosses: [],
        subBosses: [],
        buddyClears: [],
        playTime: 0,
      },
      achievements: {},
      seen: { stories: [], art: [] },
      pendingScore: null,
      settings: {
        master: 0.8,
        music: 0.55,
        sfx: 0.8,
        shake: true,
        quality: "high",
        camera: 1,
        vibration: true,
        pauseOnBlur: true,
        showFps: false,
        hints: true,
        keys: defaultKeys(),
        touch: { size: 1, opacity: 0.6, layout: {}, scales: {}, forceShow: false },
      },
    };
  }

  // Copies values from saved into a fresh default, keeping only fields of the right type.
  function merge(base, saved) {
    if (saved === null || saved === undefined) return base;
    if (Array.isArray(base)) {
      if (!Array.isArray(saved)) return base;
      if (base.length && typeof base[0] === "object" && base[0] !== null && !Array.isArray(base[0])) {
        return base.map((item, i) => merge(item, saved[i]));
      }
      if (base.length && typeof base[0] === "boolean") return base.map((item, i) => (typeof saved[i] === "boolean" ? saved[i] : item));
      if (base.length && typeof base[0] === "string" && typeof saved[0] === "string" && base.length === 2) {
        return base.map((item, i) => (typeof saved[i] === "string" ? saved[i] : item));
      }
      return saved.filter((v) => typeof v !== "object" || v === null);
    }
    if (typeof base === "object" && base !== null) {
      if (typeof saved !== "object" || Array.isArray(saved)) return base;
      const out = {};
      for (const key of Object.keys(base)) out[key] = merge(base[key], saved[key]);
      // Open-ended maps (achievements, touch layout) keep the extra keys.
      if (Object.keys(base).length === 0) for (const key of Object.keys(saved)) out[key] = saved[key];
      return out;
    }
    if (base === null) return saved;
    if (typeof base === typeof saved && !(typeof saved === "number" && !Number.isFinite(saved))) return saved;
    return base;
  }

  const Save = {
    KEY,
    LEVEL_COUNT,
    UPGRADE_KEYS,
    data: null,
    defaultKeys,
    defaults,
    corrupt: false,

    load() {
      let parsed = null;
      try {
        const raw = localStorage.getItem(KEY);
        if (raw) parsed = JSON.parse(raw);
      } catch (error) {
        this.corrupt = true;
        console.warn("Save data could not be read, starting fresh.", error);
      }
      this.data = merge(defaults(), parsed);
      this.sanitize();
      return this.data;
    },

    // Repairs values that have the right type but an impossible meaning.
    sanitize() {
      const d = this.data;
      const U = SW.U;
      d.campaign.unlocked = U.clamp(Math.floor(d.campaign.unlocked) || 1, 1, LEVEL_COUNT);
      // A cleared level always unlocks the next one, even if the counter was damaged.
      d.levels.forEach((l, i) => {
        if (l.cleared) d.campaign.unlocked = Math.max(d.campaign.unlocked, Math.min(LEVEL_COUNT, i + 2));
        l.best = Math.max(0, Math.floor(l.best) || 0);
        l.stars = U.clamp(Math.floor(l.stars) || 0, 0, 3);
      });
      const s = d.spidey;
      s.level = U.clamp(Math.floor(s.level) || 1, 1, 30);
      s.xp = Math.max(0, Math.floor(s.xp) || 0);
      s.points = Math.max(0, Math.floor(s.points) || 0);
      UPGRADE_KEYS.forEach((k) => (s.upgrades[k] = U.clamp(Math.floor(s.upgrades[k]) || 0, 0, 5)));
      s.outfits = [...new Set(s.outfits.filter((n) => Number.isInteger(n) && n >= 0 && n < 20).concat([0]))].sort((a, b) => a - b);
      // Outfits always match the levels cleared: level N unlocks outfit N+1.
      d.levels.forEach((l, i) => {
        if (l.cleared && i + 1 < 20 && !s.outfits.includes(i + 1)) s.outfits.push(i + 1);
      });
      if (!s.outfits.includes(s.outfit)) s.outfit = 0;
      s.accessories = s.accessories.filter((n) => Number.isInteger(n) && n >= 0 && n < 10);
      if (s.accessory !== -1 && !s.accessories.includes(s.accessory)) s.accessory = -1;
      s.victories = [...new Set(s.victories.filter((n) => Number.isInteger(n) && n >= 0 && n < 11).concat([0]))];
      if (!s.victories.includes(s.victory)) s.victory = 0;
      const st = d.settings;
      ["master", "music", "sfx", "camera"].forEach((k) => (st[k] = U.clamp(Number(st[k]), 0, k === "camera" ? 2 : 1)));
      if (!["high", "medium", "low"].includes(st.quality)) st.quality = "high";
      st.touch.size = U.clamp(Number(st.touch.size) || 1, 0.6, 1.6);
      st.touch.opacity = U.clamp(Number(st.touch.opacity) || 0.6, 0.2, 1);
      const keys = defaultKeys();
      for (const a of Object.keys(keys)) if (!Array.isArray(st.keys[a])) st.keys[a] = keys[a];
      if (d.pendingScore && !(Number(d.pendingScore.score) > 0)) d.pendingScore = null;
    },

    write() {
      try {
        localStorage.setItem(KEY, JSON.stringify(this.data));
        return true;
      } catch (error) {
        if (!this.warned) {
          this.warned = true;
          console.warn("Progress could not be saved (storage is full or blocked).", error);
          if (SW.toast) SW.toast("Progress can't be saved in this browser.", "warn");
        }
        return false;
      }
    },

    // Wipes progress but keeps settings and control layouts.
    resetProgress() {
      const settings = this.data.settings;
      this.data = defaults();
      this.data.settings = settings;
      this.write();
    },

    resetAll() {
      try {
        localStorage.removeItem(KEY);
      } catch (error) {
        /* storage blocked */
      }
      this.data = defaults();
      this.write();
    },
  };

  SW.Save = Save;
})(window.SW);
