/*
 * Levels: the 20 missions and the builder that assembles each one from a recipe of
 * sections (streets, rooftops, swing gaps, towers, warehouses, subway trains, stealth
 * halls, illusion bridges, rifts, ferris wheels, forests, power grids, vaults, goo labs,
 * gravity corridors and more). Layouts are seeded, so a level is the same every time.
 * Every recipe marks exactly three sections that hide a Spider symbol.
 */
(function (SW) {
  "use strict";
  const U = SW.U;
  const GY = SW.GY;

  // ---------------------------------------------------------------- level list
  const LEVELS = [
    {
      name: "A Friendly Neighborhood",
      location: "Manhattan streets and rooftops",
      theme: "manhattan",
      music: "city",
      buddy: null,
      sub: "rhino",
      boss: null,
      objective: "Stop the robbers and track the stolen tech",
      after: "Follow the stolen tech to the drop-off",
      roster: [["thug", 4], ["robber", 3], ["gunthug", 1]],
      recipe: ["start", "street:tutorial", "rooftops", "swing:sym", "street", "secret:sym", "cp", "rooftops", "subArena", "tower:sym", "swing", "street", "exit"],
    },
    {
      name: "War on the Streets",
      location: "Industrial district and shipping yards",
      theme: "docks",
      music: "industrial",
      buddy: "punisher",
      sub: "shocker",
      boss: null,
      objective: "Shut down the weapons shipments",
      after: "Search the last warehouse",
      roster: [["dock", 3], ["smuggler_gun", 2], ["thug", 1], ["bruiser", 1]],
      recipe: ["start", "containers", "street", "warehouse", "swing", "secret:sym", "cp", "containers:sym", "moving", "subArena", "warehouse", "hidden:sym", "street", "exit"],
    },
    {
      name: "Wings Over Manhattan",
      location: "Skyscrapers and construction sites",
      theme: "skyscraper",
      music: "city",
      buddy: null,
      sub: "scorpion",
      boss: "vulture",
      objective: "Climb the construction site and find the flying thief",
      after: "Reach the rooftop where Vulture nests",
      roster: [["merc", 2], ["thug", 2], ["drone", 2], ["vulture_drone", 2]],
      recipe: ["start", "rooftops", "tower:sym", "elevator", "swing:sym", "moving", "cp", "rooftops", "subArena", "swing", "secret:sym", "tower", "cp", "bossArena"],
    },
    {
      name: "The Underground Connection",
      location: "Subway tunnels and abandoned stations",
      theme: "subway",
      music: "subway",
      buddy: null,
      sub: "tinkerer",
      boss: null,
      objective: "Follow the smugglers through the tunnels",
      after: "Find the smugglers' hidden workshop",
      roster: [["thug", 2], ["ganger", 2], ["merc_gun", 2], ["turret", 1]],
      recipe: ["start", "street", "train", "hazardRun", "secret:sym", "moving", "cp", "train:sym", "subArena", "elevator", "hidden:sym", "hazardRun", "exit"],
    },
    {
      name: "Fire and Webs",
      location: "Oscorp research complex",
      theme: "oscorp_lab",
      music: "lab",
      buddy: "torch",
      sub: "negative",
      boss: null,
      objective: "Rescue the trapped scientists",
      after: "Rescue everyone and reach the exit",
      rescue: true,
      roster: [["oscorp", 2], ["oscorp_gun", 2], ["sinister", 1], ["tech", 1]],
      recipe: ["start", "rescue", "hazardRun", "crumble", "secret:sym", "cp", "rescue", "elevator:sym", "subArena", "hazardRun", "rescue", "hidden:sym", "exit"],
    },
    {
      name: "The Living Sandstorm",
      location: "Construction sites and city tunnels",
      theme: "sand",
      music: "industrial",
      buddy: null,
      sub: "hydro",
      boss: "sandman",
      objective: "Stop the sand creature before it reaches the city",
      after: "Corner Sandman in the tunnel works",
      roster: [["sand", 2], ["thug", 2], ["merc", 2], ["gunthug", 1]],
      recipe: ["start", "street", "crumble", "hazardRun", "tower:sym", "cp", "puzzle", "subArena", "swing:sym", "secret:sym", "moving", "cp", "bossArena"],
    },
    {
      name: "A Cat and a Spider",
      location: "Museum district and Upper East Side",
      theme: "museum",
      music: "museum",
      buddy: "blackcat",
      sub: "morbius",
      boss: null,
      objective: "Investigate the museum robberies",
      after: "Escape the museum with the evidence",
      roster: [["merc", 2], ["maggia", 2], ["merc_gun", 1], ["sinister", 1]],
      recipe: ["start", "street", "stealth", "warehouse", "secret:sym", "cp", "stealth", "hidden:sym", "subArena", "secret:sym", "street", "exit"],
    },
    {
      name: "The World Is a Lie",
      location: "Abandoned theater district",
      theme: "theater",
      music: "theater",
      buddy: null,
      sub: "molten",
      boss: "mysterio",
      objective: "See through the illusions and find their source",
      after: "Find Mysterio's stage",
      roster: [["phantom", 3], ["thug", 2], ["merc", 1], ["sinister", 1]],
      recipe: ["start", "street", "illusion", "rooftops", "illusion:sym", "cp", "subArena", "warehouse", "secret:sym", "illusion", "hidden:sym", "cp", "bossArena"],
    },
    {
      name: "Into the Unknown",
      location: "Experimental technology facility",
      theme: "tech",
      music: "dimension",
      buddy: null,
      sub: "spot",
      boss: null,
      objective: "Find the source of the dimensional experiments",
      after: "Shut down the rift generator",
      roster: [["tech", 2], ["wraith", 2], ["drone", 2], ["turret", 1], ["oscorp", 1]],
      recipe: ["start", "warehouse", "rift", "hazardRun", "moving", "secret:sym", "cp", "rift:sym", "subArena", "elevator", "hidden:sym", "rift", "exit"],
    },
    {
      name: "Maximum Carnage Comedy",
      location: "Abandoned amusement park",
      theme: "carnival",
      music: "carnival",
      buddy: "deadpool",
      sub: "prowler",
      boss: null,
      objective: "Crash the criminal auction",
      after: "Find out who's buying",
      roster: [["clown", 3], ["maggia_gun", 1], ["sinister", 1], ["bruiser", 1]],
      recipe: ["start", "street", "ride:sym", "moving", "cp", "secret:sym", "subArena", "ride", "hidden:sym", "street", "exit"],
    },
    {
      name: "The Hunter's Game",
      location: "Central Park hunting grounds",
      theme: "park",
      music: "park",
      buddy: null,
      sub: "tombstone",
      boss: "kraven",
      objective: "Survive Kraven's traps",
      after: "Find Kraven's lair",
      roster: [["hunter", 3], ["panther", 2], ["sniper", 1], ["maggia", 1]],
      recipe: ["start", "forest", "forest:ambush", "swing:sym", "cp", "hidden:sym", "subArena", "forest", "secret:sym", "cp", "forest", "bossArena"],
    },
    {
      name: "Two Spiders Are Better Than One",
      location: "Brooklyn rooftops and underground labs",
      theme: "brooklyn",
      music: "city",
      buddy: "miles",
      sub: "hammerhead",
      boss: null,
      objective: "Trace the strange energy readings",
      after: "Find the power source beneath the city",
      roster: [["maggia", 2], ["merc", 2], ["merc_gun", 1], ["tech", 1], ["drone", 1]],
      recipe: ["start", "rooftops", "swing", "tower:sym", "cp", "warehouse", "secret:sym", "subArena", "elevator", "hazardRun", "hidden:sym", "rooftops", "exit"],
    },
    {
      name: "Shock to the System",
      location: "Power station and distribution center",
      theme: "power",
      music: "power",
      buddy: null,
      sub: "tarantula",
      boss: "electro",
      objective: "Stop the blackout",
      after: "Reach the main reactor",
      roster: [["lineman", 3], ["conduit", 2], ["merc", 1], ["turret", 1]],
      recipe: ["start", "power", "moving", "tower:sym", "cp", "power", "subArena", "secret:sym", "elevator", "swing:sym", "cp", "bossArena"],
    },
    {
      name: "The Big Score",
      location: "Financial district and underground vaults",
      theme: "bank",
      music: "museum",
      buddy: null,
      sub: "boomerang",
      boss: null,
      objective: "Stop the vault heist",
      after: "Recover the stolen equipment",
      roster: [["vault", 2], ["merc_gun", 2], ["merc", 2], ["sinister", 1], ["turret", 1]],
      recipe: ["start", "street", "rooftops", "vault", "secret:sym", "cp", "vault", "elevator:sym", "subArena", "vault", "hidden:sym", "exit"],
    },
    {
      name: "The Agent in Black",
      location: "Military research facility",
      theme: "military",
      music: "industrial",
      buddy: "venom",
      sub: "beetle",
      boss: null,
      objective: "Retake the symbiote research facility",
      after: "Reach the containment lab",
      roster: [["soldier", 2], ["symb", 2], ["symb_brute", 1], ["merc", 1], ["turret", 1]],
      recipe: ["start", "street", "warehouse", "hazardRun", "containers:sym", "cp", "secret:sym", "subArena", "moving", "warehouse", "hidden:sym", "exit"],
    },
    {
      name: "The Symbiote Threat",
      location: "Symbiote containment facility",
      theme: "symbiote",
      music: "symbiote",
      buddy: null,
      sub: "silvermane",
      boss: "venom",
      objective: "Contain the escaped symbiote",
      after: "Find the source of the outbreak",
      dark: true,
      roster: [["symb", 3], ["symb_brute", 1], ["maggia", 1], ["maggia_gun", 1]],
      recipe: ["start", "goo", "warehouse", "goo:sym", "cp", "secret:sym", "subArena", "webPuzzle", "goo", "hidden:sym", "cp", "bossArena"],
    },
    {
      name: "Ghosts in the City",
      location: "Abandoned district and dimensional lab",
      theme: "dimension",
      music: "dimension",
      buddy: "gwen",
      sub: "deadpool",
      boss: null,
      objective: "Stabilize the dimensional disturbances",
      after: "Close the last rift",
      roster: [["wraith", 3], ["sinister", 2], ["drone", 1]],
      recipe: ["start", "street", "gravity", "rift", "swing:sym", "cp", "gravity:low", "secret:sym", "subArena", "rift", "hidden:sym", "gravity", "exit"],
    },
    {
      name: "Goblin's Revenge",
      location: "Oscorp Tower and the skyline",
      theme: "oscorp_tower",
      music: "finale",
      buddy: null,
      sub: "swarm",
      boss: "goblin",
      objective: "Stop the Goblin's attack on the city",
      after: "Climb to the top of Oscorp Tower",
      roster: [["goblin", 3], ["oscorp", 1], ["oscorp_gun", 2], ["sinister", 1]],
      recipe: ["start", "rooftops", "skyRun", "tower:sym", "cp", "swing", "subArena", "skyRun:sym", "elevator", "secret:sym", "cp", "bossArena"],
    },
    {
      name: "Devil's Deal",
      location: "Hell's Kitchen and Fisk Tower",
      theme: "hellskitchen",
      music: "museum",
      buddy: "daredevil",
      sub: "vermin",
      boss: "kingpin",
      objective: "Infiltrate Fisk Tower",
      after: "Confront the Kingpin",
      roster: [["fisk", 1], ["maggia", 2], ["maggia_gun", 2], ["merc", 1], ["sniper", 1]],
      recipe: ["start", "street", "rooftops", "secret:sym", "warehouse", "cp", "stealth", "subArena", "tower:sym", "elevator", "hidden:sym", "cp", "bossArena"],
    },
    {
      name: "The Final Web",
      location: "Doctor Octopus's hidden headquarters",
      theme: "ock_hq",
      music: "finale",
      buddy: null,
      sub: "symbiotes",
      boss: "docock",
      objective: "Stop the Sinister Six operation",
      after: "Face Doctor Octopus",
      roster: [["octobot", 2], ["sinister", 2], ["merc_gun", 1], ["symb", 1], ["goblin", 1], ["tech", 1], ["bruiser", 1]],
      recipe: ["start", "warehouse", "moving", "power", "swing:sym", "cp", "hazardRun", "subArena", "rift", "secret:sym", "hidden:sym", "cp", "bossArena"],
    },
  ];
  LEVELS.forEach((L, i) => {
    L.index = i;
    L.number = i + 1;
  });

  // ---------------------------------------------------------------- builder
  class Builder {
    constructor(index) {
      this.index = index;
      this.def = LEVELS[index];
      this.rng = U.rng(9001 + index * 7919);
      this.solids = [];
      this.anchors = [];
      this.ladders = [];
      this.hazards = [];
      this.tokens = [];
      this.symbols = [];
      this.pickups = [];
      this.checkpoints = [];
      this.spawns = [];
      this.arenas = [];
      this.props = [];
      this.npcs = [];
      this.zones = [];
      this.hints = [];
      this.decor = [];
      this.movers = [];
      this.special = [];
      this.x = 0;
      this.top = -900;
      this.groupN = 0;
    }

    // ---- primitives ----
    solid(x, y, w, h, o = {}) {
      const s = Object.assign({ x, y, w, h, type: "solid", style: "wall" }, o);
      this.solids.push(s);
      if (s.crumble || s.phasePeriod || s.breakable || s.fake !== undefined) this.special.push(s);
      return s;
    }
    ground(x, w, o = {}) {
      return this.solid(x, GY, w, 700, Object.assign({ style: "ground" }, o));
    }
    building(x, w, top, o = {}) {
      this.top = Math.min(this.top, top - 500);
      return this.solid(x, top, w, GY + 700 - top, Object.assign({ style: "building", climb: true }, o));
    }
    plat(x, y, w, o = {}) {
      return this.solid(x, y, w, 14, Object.assign({ type: "oneway", style: "ledge" }, o));
    }
    block(x, y, w, h, style, o = {}) {
      return this.solid(x, y, w, h, Object.assign({ style }, o));
    }
    mover(x, y, w, o) {
      const m = Object.assign({ x, y, w, h: o.h || 16, type: o.solid ? "solid" : "oneway", style: o.style || "lift", ax: x, ay: y, bx: x, by: y, period: 4, phase: 0, path: "line", moving: true }, o);
      this.movers.push(m);
      return m;
    }
    anchor(x, y, kind) {
      const a = { x, y, kind: kind || this.def.anchorKind };
      this.anchors.push(a);
      if (y < this.top + 400) this.top = y - 400;
      return a;
    }
    ladder(x, y, h) {
      this.ladders.push({ x: x - 14, y, w: 28, h });
    }
    token(x, y) {
      this.tokens.push({ x, y, taken: false, t: this.rng() * 6 });
    }
    tokenLine(x0, y0, x1, y1, n) {
      for (let i = 0; i < n; i++) {
        const k = n === 1 ? 0.5 : i / (n - 1);
        this.token(U.lerp(x0, x1, k), U.lerp(y0, y1, k));
      }
    }
    tokenArc(x0, y0, x1, y1, n, sag = 80) {
      for (let i = 0; i < n; i++) {
        const k = n === 1 ? 0.5 : i / (n - 1);
        this.token(U.lerp(x0, x1, k), U.lerp(y0, y1, k) + Math.sin(k * Math.PI) * sag);
      }
    }
    symbol(x, y, hidden = false) {
      this.symbols.push({ x, y, i: this.symbols.length, hidden });
    }
    crate(x, y, drop) {
      const d = drop || this.rng.pick(["tokens", "tokens", "health", "web", "power"]);
      return this.solid(x, y - 46, 46, 46, { style: "crate", breakable: true, hp: 16, maxHp: 16, drop: d, noCombo: true });
    }
    crack(x, y, w, h) {
      return this.solid(x, y, w, h, { style: "cracked", breakable: true, hp: 30, maxHp: 30, drop: "secret", noCombo: true, secret: true });
    }
    pickup(x, y, kind) {
      this.pickups.push({ x, y, kind, taken: false });
    }
    checkpoint(x, y = GY) {
      this.checkpoints.push({ x, y, on: false });
    }
    hazard(x, y, w, h, kind, o = {}) {
      const hz = Object.assign({ x, y, w, h, kind, dmg: 10 }, o);
      this.hazards.push(hz);
      return hz;
    }
    pit(x, w) {
      this.hazard(x, GY + 30, w, 300, this.def.pitKind || THEME_PIT[this.def.theme] || "void", { pit: true, dmg: 0 });
    }
    prop(kind, x, y, o = {}) {
      const p = Object.assign({ kind, x, y, cd: 0 }, o);
      this.props.push(p);
      return p;
    }
    deco(kind, x, y, o = {}) {
      this.decor.push(Object.assign({ kind, x, y }, o));
    }
    hint(x, text) {
      this.hints.push({ x, text, shown: false });
    }

    // Enemy group from the level roster, placed on surfaces between x0 and x1.
    group(x0, x1, n, y = GY, o = {}) {
      const roster = this.def.roster;
      const total = roster.reduce((s, r) => s + r[1], 0);
      const list = [];
      n += Math.floor(this.index / 6);
      for (let i = 0; i < n; i++) {
        let r = this.rng() * total;
        let type = roster[0][0];
        for (const [t, w] of roster) {
          r -= w;
          if (r <= 0) {
            type = t;
            break;
          }
        }
        if (o.noFly && SW.ENEMY_TYPES[type].arch === "flyer") type = roster.find((r2) => SW.ENEMY_TYPES[r2[0]].arch !== "flyer")[0];
        if (SW.ENEMY_TYPES[type].arch === "turret" || SW.ENEMY_TYPES[type].arch === "sniper") type = o.allowStatic ? type : roster.find((r2) => !["turret", "sniper"].includes(SW.ENEMY_TYPES[r2[0]].arch))[0];
        const flank = o.flank && i === n - 1;
        list.push({ type, x: flank ? x0 - 220 : U.lerp(x0, x1, (i + 0.5) / n) + this.rng.range(-30, 30), y, elite: this.index >= 4 && this.rng() < 0.06 + this.index * 0.012, ambush: !!o.ambush, illusion: o.illusion && this.rng() < 0.5 });
      }
      this.spawns.push({ x: x0 - 420, list, done: false });
      this.groupN++;
    }
    enemy(type, x, y, o = {}) {
      this.spawns.push({ x: x - 520, list: [Object.assign({ type, x, y }, o)], done: false });
    }
  }

  const THEME_PIT = {
    manhattan: "traffic",
    docks: "water",
    skyscraper: "traffic",
    subway: "rail",
    oscorp_lab: "chem",
    sand: "sand",
    museum: "void",
    theater: "void",
    tech: "energy",
    carnival: "void",
    park: "water",
    brooklyn: "traffic",
    power: "energy",
    bank: "void",
    military: "chem",
    symbiote: "goo",
    dimension: "energy",
    oscorp_tower: "traffic",
    hellskitchen: "traffic",
    ock_hq: "water",
  };

  // The street sign at the start of each level.
  const SIGNS = {
    manhattan: "5TH AVE",
    docks: "PIER 9",
    skyscraper: "HUDSON YARDS",
    subway: "TO TRAINS",
    oscorp_lab: "OSCORP R&D",
    sand: "QUEENS BLVD",
    museum: "MUSEUM MILE",
    theater: "BROADWAY",
    tech: "SECTOR 7",
    carnival: "BOARDWALK",
    park: "CENTRAL PARK",
    brooklyn: "BROOKLYN",
    power: "SUBSTATION 3",
    bank: "WALL ST",
    military: "RESTRICTED",
    symbiote: "BIOHAZARD",
    dimension: "??? ST",
    oscorp_tower: "OSCORP PLAZA",
    hellskitchen: "HELL'S KITCHEN",
    ock_hq: "NO ENTRY",
  };

  // Theme-specific details used by several sections.
  const THEME_HAZARD = {
    subway: "rail",
    oscorp_lab: "fire",
    sand: "sand",
    tech: "crusher",
    power: "shock",
    military: "steam",
    brooklyn: "steam",
    symbiote: "goo",
    ock_hq: "fire",
    docks: "steam",
    manhattan: "steam",
  };

  // ---------------------------------------------------------------- sections
  const SECTIONS = {
    start(B) {
      B.solid(-80, -3000, 80, 4000, { style: "none" });
      B.ground(-80, 900);
      B.spawnX = B.x + 140;
      B.checkpoint(B.x + 140);
      B.deco("sign", B.x + 420, GY, { text: SIGNS[B.def.theme] || "NEW YORK" });
      B.tokenLine(B.x + 300, GY - 40, B.x + 620, GY - 40, 4);
      B.x += 800;
    },

    street(B, o) {
      const x = B.x;
      const w = 1500;
      B.ground(x, w);
      // cars and awnings
      const r = B.rng;
      B.block(x + 260, GY - 46, 130, 46, "car", { color: r.pick(["#c8202a", "#2a5ac8", "#e8c82a", "#3a3a40", "#f2f2f2"]) });
      B.plat(x + 560, GY - 130, 170, { style: "awning" });
      B.block(x + 900, GY - 46, 130, 46, "car", { color: r.pick(["#2a8a5a", "#8a2ac8", "#e86a2a"]) });
      B.plat(x + 1150, GY - 150, 150, { style: "awning" });
      for (let i = 0; i < 5; i++) B.anchor(x + 150 + i * 300, GY - 360 - r.range(0, 40), "ledge");
      B.tokenArc(x + 230, GY - 70, x + 420, GY - 70, 4, -60);
      B.tokenLine(x + 580, GY - 170, x + 710, GY - 170, 3);
      B.tokenArc(x + 880, GY - 70, x + 1060, GY - 70, 4, -60);
      B.crate(x + 760, GY);
      B.crate(x + 1350, GY);
      if (o === "tutorial") {
        B.hint(x + 0, "MOVE with [left] / [right] (hold to run). JUMP with [jump], and press it again in the air to double jump!");
        B.hint(x + 480, "Collect WEB TOKENS for points. Break crates with your BASIC ATTACK [attack] for goodies!");
        B.hint(x + 900, "Robbers! Press [attack] for punch combos. The WEB SHOOTER [web] webs enemies up. Attack a webbed foe for a WEB FINISHER! [dodge] dodges.");
        B.group(x + 1000, x + 1400, 3, GY, { noFly: true });
      } else {
        B.group(x + 500, x + 900, 2, GY);
        B.group(x + 1100, x + 1450, 3, GY, { flank: B.index > 2 });
      }
      B.x += w;
    },

    rooftops(B) {
      const x = B.x;
      const r = B.rng;
      B.ground(x, 1600);
      let cx = x + 120;
      const tops = [];
      for (let i = 0; i < 4; i++) {
        const w = r.int(280, 420);
        const top = GY - r.int(190, 300);
        B.building(cx, w, top);
        tops.push([cx, w, top]);
        B.tokenLine(cx + 40, top - 40, cx + w - 40, top - 40, 3);
        if (i === 1) B.crate(cx + w / 2, top);
        if (i === 0 && B.index === 0) B.hint(cx - 120, "Jump at a building and hold toward it to WALL CRAWL. Use [up] / [down] to climb, [jump] to leap off!");
        const gap = r.int(130, 210);
        B.anchor(cx + w + gap / 2, top - 260, "tower");
        cx += w + gap;
      }
      B.group(tops[1][0] + 40, tops[1][0] + tops[1][1] - 40, 2, tops[1][2]);
      B.group(tops[3][0] + 40, tops[3][0] + tops[3][1] - 40, 2, tops[3][2]);
      B.x = Math.max(cx + 40, x + 1600);
      if (B.x > x + 1600) B.ground(x + 1600, B.x - x - 1600);
    },

    swing(B, o) {
      const x = B.x;
      const r = B.rng;
      const W = 1150;
      B.ground(x, 200);
      B.building(x + 60, 140, GY - 160);
      B.pit(x + 200, W - 200);
      B.ground(x + W, 200);
      if (B.index === 0) B.hint(x - 100, "Big gap! In the air, hold WEB SWING [swing] to swing from the glowing anchor. Pump with [left] / [right], let go or press [jump] to launch!");
      let ax = x + 300;
      let prev = null;
      while (ax < x + W) {
        const ay = GY - 360 - r.range(-30, 40);
        B.anchor(ax, ay);
        if (prev) B.tokenArc(prev[0] + 40, prev[1] + 230, ax - 40, ay + 230, 4, 50);
        prev = [ax, ay];
        ax += r.int(250, 300);
      }
      B.plat(x + W / 2 - 50, GY - 110, 100, { style: "beam" });
      if (o === "sym") {
        const sx = x + W / 2 + 40;
        B.plat(sx - 50, GY - 530, 100, { style: "beam" });
        B.anchor(sx - 10, GY - 690);
        B.symbol(sx, GY - 570);
        B.tokenLine(sx - 40, GY - 560, sx + 40, GY - 560, 2);
      }
      if (B.def.roster.some(([t]) => SW.ENEMY_TYPES[t].arch === "flyer")) B.group(x + 400, x + 800, 1, GY - 200);
      B.x += W + 200;
    },

    tower(B, o) {
      const x = B.x;
      B.ground(x, 1000);
      const top = GY - 720;
      B.building(x + 300, 260, top, { tall: true });
      for (let i = 1; i < 5; i++) B.plat(x + 230, GY - i * 140, 70, { style: "fire" });
      B.ladder(x + 250, GY - 560, 560);
      B.tokenLine(x + 270, GY - 80, x + 270, GY - 520, 6);
      B.anchor(x + 180, top - 160);
      B.anchor(x + 680, top - 160);
      B.crate(x + 120, GY);
      if (o === "sym") {
        B.symbol(x + 430, top - 40);
        B.deco("antenna", x + 470, top);
      } else B.tokenLine(x + 340, top - 40, x + 520, top - 40, 4);
      B.group(x + 600, x + 950, 2, GY);
      B.x += 1000;
    },

    warehouse(B) {
      const x = B.x;
      const w = 1600;
      const theme = B.def.theme;
      const ceil = GY - 470;
      B.ground(x, w);
      B.block(x, ceil - 60, w, 60, "ceiling");
      // catwalks and ladders
      B.plat(x + 200, GY - 200, 300, { style: "catwalk" });
      B.plat(x + 650, GY - 320, 340, { style: "catwalk" });
      B.plat(x + 1150, GY - 200, 300, { style: "catwalk" });
      B.ladder(x + 220, GY - 200, 200);
      B.ladder(x + 970, GY - 320, 320);
      for (let i = 0; i < 6; i++) B.anchor(x + 160 + i * 260, ceil + 30, theme === "museum" ? "chandelier" : "pipe");
      // crate stacks
      B.block(x + 560, GY - 60, 60, 60, "crateBig");
      B.block(x + 1020, GY - 60, 60, 60, "crateBig");
      B.block(x + 1020, GY - 120, 60, 60, "crateBig");
      B.crate(x + 120, GY);
      B.crate(x + 1480, GY, "health");
      B.crate(x + 760, GY - 320);
      B.tokenLine(x + 230, GY - 240, x + 470, GY - 240, 4);
      B.tokenLine(x + 680, GY - 360, x + 960, GY - 360, 5);
      B.tokenLine(x + 1180, GY - 240, x + 1420, GY - 240, 4);
      B.group(x + 300, x + 700, 2, GY);
      B.group(x + 700, x + 960, 1, GY - 320, { noFly: true });
      B.group(x + 1100, x + 1500, 3, GY, { flank: true });
      if (B.def.roster.some(([t]) => t === "turret")) B.enemy("turret", x + 1300, GY - 200);
      B.x += w;
    },

    containers(B, o) {
      const x = B.x;
      const r = B.rng;
      B.ground(x, 1500);
      const colors = ["#c8402a", "#2a6ac8", "#e8a82a", "#3a8a4a", "#8a3a8a"];
      const stacks = [[200, 2], [340, 3], [600, 1], [800, 4], [1120, 2], [1260, 1]];
      let hi = null;
      for (const [sx, n] of stacks) {
        for (let k = 0; k < n; k++) B.block(x + sx, GY - 64 * (k + 1), 130, 64, "container", { color: r.pick(colors), climb: true });
        B.tokenLine(x + sx + 30, GY - 64 * n - 40, x + sx + 100, GY - 64 * n - 40, 2);
        if (!hi || n > hi[1]) hi = [sx, n];
      }
      for (let i = 0; i < 4; i++) B.anchor(x + 280 + i * 330, GY - 470, "hook");
      B.mover(x + 950, GY - 300, 120, { bx: x + 1150, by: GY - 300, period: 5, style: "crate" });
      if (o === "sym") {
        B.plat(x + hi[0] + 20, GY - 64 * hi[1] - 200, 90, { style: "beam" });
        B.symbol(x + hi[0] + 65, GY - 64 * hi[1] - 240);
      }
      B.group(x + 420, x + 760, 2, GY);
      B.group(x + 900, x + 1400, 3, GY, { flank: true });
      B.x += 1500;
    },

    moving(B) {
      const x = B.x;
      const r = B.rng;
      const W = 1100;
      B.ground(x, 150);
      B.pit(x + 150, W - 150);
      B.ground(x + W, 150);
      let px = x + 220;
      let i = 0;
      while (px < x + W - 120) {
        const y = GY - r.int(60, 170);
        if (i % 2) B.mover(px, y, 110, { by: y - 160, period: r.range(3.2, 4.5), phase: r.range(0, 3) });
        else B.mover(px, y, 110, { bx: px + 120, period: r.range(3, 4), phase: r.range(0, 3) });
        B.tokenLine(px + 25, y - 40, px + 85, y - 40, 2);
        px += 230;
        i++;
      }
      for (let k = 0; k < 3; k++) B.anchor(x + 260 + k * 330, GY - 420);
      B.x += W + 150;
    },

    elevator(B, o) {
      const x = B.x;
      B.ground(x, 1100);
      const top = GY - 600;
      B.building(x + 160, 200, top);
      B.mover(x + 370, GY - 14, 110, { by: GY - 600, path: "elevator", period: 7, style: "lift" });
      B.ladder(x + 140, top, 600);
      B.block(x + 480, top, 460, 30, "girder");
      B.tokenLine(x + 520, top - 40, x + 900, top - 40, 6);
      B.anchor(x + 700, top - 230);
      B.anchor(x + 1000, top - 120);
      if (o === "sym") B.symbol(x + 900, top - 60);
      else B.crate(x + 860, top, "power");
      B.group(x + 520, x + 900, 2, top, { noFly: true });
      B.x += 1100;
    },

    hazardRun(B) {
      const x = B.x;
      const kind = THEME_HAZARD[B.def.theme] || "steam";
      const W = 1300;
      B.ground(x, W);
      for (let i = 0; i < 5; i++) {
        const hx = x + 180 + i * 220;
        if (kind === "crusher") {
          B.mover(hx, GY - 300, 90, { by: GY - 90, h: 90, period: 2.4, phase: i * 0.5, solid: true, style: "crusher", crush: true });
        } else if (kind === "sand") {
          B.hazard(hx, GY - 8, 120, 10, "sand", { dmg: 4 });
        } else if (kind === "rail") {
          B.hazard(hx, GY - 8, 140, 10, "rail", { dmg: 14, period: 2.8, on: 0.45, phase: i * 0.6 });
        } else {
          B.hazard(hx + 10, GY - 140, 70, 140, kind, { dmg: 12, period: 2.6, on: 0.4, phase: i * 0.55, jet: true });
        }
        B.plat(hx - 50, GY - 190, 80, { style: "catwalk" });
      }
      B.tokenLine(x + 150, GY - 230, x + W - 150, GY - 230, 10);
      for (let i = 0; i < 4; i++) B.anchor(x + 200 + i * 300, GY - 440);
      B.group(x + 700, x + 1200, 2, GY);
      B.x += W;
    },

    crumble(B) {
      const x = B.x;
      const W = 1100;
      B.ground(x, 150);
      B.pit(x + 150, W - 150);
      B.ground(x + W, 150);
      for (let i = 0; i < 6; i++) {
        const px = x + 200 + i * 150;
        const y = GY - 80 - (i % 3) * 60;
        B.solid(px, y, 100, 22, { style: "crumble", crumble: 0.55, debris: B.def.theme === "sand" ? "#d8b878" : "#8c7a64" });
        B.tokenLine(px + 30, y - 36, px + 70, y - 36, 2);
      }
      for (let k = 0; k < 3; k++) B.anchor(x + 300 + k * 300, GY - 420);
      B.x += W + 150;
    },

    secret(B) {
      const x = B.x;
      B.ground(x, 1000);
      // a building with a cracked wall hiding a room
      B.block(x + 320, GY - 320, 330, 150, "building", { climb: true });
      B.building(x + 650, 120, GY - 320);
      B.crack(x + 320, GY - 170, 34, 170);
      B.symbol(x + 520, GY - 60, true);
      B.tokenLine(x + 400, GY - 40, x + 620, GY - 40, 4);
      B.pickup(x + 600, GY - 30, "health");
      B.hint(x + 60, "That wall looks cracked... try smashing it!");
      B.anchor(x + 480, GY - 560);
      B.group(x + 820, x + 980, 2, GY);
      B.x += 1000;
    },

    hidden(B) {
      const x = B.x;
      B.ground(x, 1000);
      // a fake wall: walk right through it
      B.block(x + 360, GY - 360, 300, 190, "building", { climb: true });
      B.solid(x + 360, GY - 170, 40, 170, { type: "deco", style: "fakewall", fake: false, reveal: true });
      B.building(x + 660, 140, GY - 360);
      B.symbol(x + 540, GY - 60, true);
      B.tokenLine(x + 430, GY - 40, x + 640, GY - 40, 4);
      B.pickup(x + 460, GY - 30, "power");
      B.anchor(x + 520, GY - 600);
      B.group(x + 830, x + 990, 2, GY);
      B.x += 1000;
    },

    train(B, o) {
      const x = B.x;
      const W = 1700;
      B.ground(x, W);
      B.block(x, GY - 420, W, 50, "ceiling");
      // station platforms hide the train at each end of the trench
      B.block(x, GY - 90, 420, 90, "platform");
      B.block(x + W - 420, GY - 90, 420, 90, "platform");
      const train = B.mover(x + 20, GY - 86, 400, { h: 80, solid: true, style: "train", path: "train", from: x + 20, span: W - 440, speed: 600, period: 6, phase: B.rng.range(0, 3), dir: 1, hurtSide: true });
      train.ax = x + 20;
      train.ay = GY - 86;
      B.hazard(x + 420, GY - 6, W - 840, 8, "rail", { dmg: 14, period: 3.4, on: 0.3, phase: 1 });
      for (let i = 0; i < 6; i++) B.anchor(x + 180 + i * 270, GY - 340, "pipe");
      B.tokenLine(x + 300, GY - 140, x + W - 300, GY - 140, 10);
      if (o === "sym") {
        B.plat(x + W / 2 - 60, GY - 300, 120, { style: "catwalk" });
        B.symbol(x + W / 2, GY - 340);
      }
      B.prop("trainSign", x + 120, GY - 90);
      B.hint(x + 60, "Trains come through here! Ride on top or get out of the way!");
      B.group(x + W - 400, x + W - 60, 2, GY - 90, { noFly: true });
      B.x += W;
    },

    rescue(B) {
      const x = B.x;
      B.ground(x, 1300);
      B.hazard(x + 300, GY - 30, 90, 30, "fire", { dmg: 8 });
      B.hazard(x + 820, GY - 30, 90, 30, "fire", { dmg: 8 });
      B.plat(x + 260, GY - 170, 180, { style: "catwalk" });
      B.plat(x + 780, GY - 170, 180, { style: "catwalk" });
      B.npcs.push({ x: x + 520, y: GY, kind: "scientist", rescued: false });
      B.npcs.push({ x: x + 1080, y: GY - 0, kind: "scientist", rescued: false });
      for (let i = 0; i < 4; i++) B.anchor(x + 200 + i * 300, GY - 420, "pipe");
      B.tokenLine(x + 270, GY - 210, x + 420, GY - 210, 3);
      B.tokenLine(x + 790, GY - 210, x + 940, GY - 210, 3);
      if (!B.rescueHint) {
        B.rescueHint = true;
        B.hint(x + 200, "Scientists are trapped! Get close and press INTERACT [interact] to carry them to safety.");
      }
      B.group(x + 600, x + 1000, 2, GY);
      B.x += 1300;
    },

    stealth(B) {
      const x = B.x;
      const W = 1500;
      B.ground(x, W);
      B.block(x, GY - 460, W, 50, "ceiling");
      for (let i = 0; i < 4; i++) {
        const lx = x + 260 + i * 300;
        B.hazard(lx, GY - 410, 8, 410, "laser", { dmg: 6, period: 3, on: 0.55, phase: i * 0.7, alarm: true });
      }
      B.prop("camera", x + 600, GY - 400, { range: 300, sweep: 0.8 });
      B.prop("camera", x + 1200, GY - 400, { range: 300, sweep: 0.8 });
      B.plat(x + 380, GY - 220, 150, { style: "display" });
      B.plat(x + 980, GY - 220, 150, { style: "display" });
      for (let i = 0; i < 5; i++) B.anchor(x + 160 + i * 300, GY - 380, B.def.theme === "museum" ? "chandelier" : "pipe");
      B.tokenLine(x + 400, GY - 260, x + 510, GY - 260, 3);
      B.tokenLine(x + 1000, GY - 260, x + 1110, GY - 260, 3);
      B.hint(x + 40, "Security lasers and cameras! Slip past when they're off, or the alarm brings guards.");
      B.x += W;
    },

    illusion(B, o) {
      const x = B.x;
      const r = B.rng;
      const W = 1250;
      B.ground(x, 150);
      B.pit(x + 150, W - 150);
      B.ground(x + W, 150);
      for (let i = 0; i < 6; i++) {
        const px = x + 220 + i * 160;
        const y = GY - 90 - (i % 3) * 70;
        const fake = i === 1 || i === 4;
        B.solid(px, y, 100, 20, { style: "stage", fake, type: "oneway", shimmer: fake });
        if (!fake) B.tokenLine(px + 30, y - 36, px + 70, y - 36, 2);
      }
      for (let k = 0; k < 4; k++) B.anchor(x + 260 + k * 280, GY - 430, "spot");
      if (o === "sym") {
        B.solid(x + W / 2 - 50, GY - 470, 100, 20, { style: "stage", type: "oneway", ghostly: true });
        B.symbol(x + W / 2, GY - 510);
      }
      B.group(x + 300, x + 900, 2, GY - 200, { illusion: true });
      if (!B.illusionHint) {
        B.illusionHint = true;
        B.hint(x, "Not everything here is real. Shimmering platforms are fakes, and some enemies are illusions!");
      }
      B.x += W + 150;
    },

    rift(B, o) {
      const x = B.x;
      const W = 1300;
      B.ground(x, 160);
      B.pit(x + 160, W - 160);
      B.ground(x + W, 160);
      for (let i = 0; i < 6; i++) {
        const px = x + 230 + i * 165;
        const y = GY - 100 - (i % 2) * 90;
        B.solid(px, y, 105, 22, { style: "rift", type: "oneway", phasePeriod: 3.2, phaseOn: 0.62, phaseOffset: i * 0.55 });
        B.tokenLine(px + 30, y - 36, px + 75, y - 36, 2);
      }
      for (let k = 0; k < 3; k++) B.anchor(x + 300 + k * 330, GY - 440, "rift");
      const pa = B.prop("portal", x + 90, GY - 40, { to: null });
      const pb = B.prop("portal", x + W / 2 + 40, GY - 560, { to: null, island: true });
      pa.to = pb;
      pb.to = pa;
      B.solid(x + W / 2 - 40, GY - 520, 160, 22, { style: "rift", type: "oneway" });
      if (o === "sym") B.symbol(x + W / 2 + 90, GY - 560);
      else B.tokenLine(x + W / 2, GY - 560, x + W / 2 + 100, GY - 560, 3);
      B.group(x + W - 100, x + W + 100, 2, GY);
      B.x += W + 160;
    },

    ride(B, o) {
      const x = B.x;
      const W = 1500;
      B.ground(x, W);
      const cx = x + 520;
      const cy = GY - 300;
      B.deco("wheel", cx, cy, { r: 230 });
      for (let i = 0; i < 6; i++) B.mover(cx, cy, 90, { path: "circle", cx, cy, r: 230, period: 14, phase: (i / 6) * Math.PI * 2, style: "gondola" });
      if (o === "sym") {
        B.symbol(cx, cy - 310);
        B.anchor(cx - 200, cy - 360);
      }
      // roller coaster carts
      B.block(x + 900, GY - 260, 40, 260, "girder");
      B.block(x + 1380, GY - 260, 40, 260, "girder");
      B.mover(x + 940, GY - 280, 120, { bx: x + 1260, period: 4.5, style: "cart" });
      B.tokenArc(x + 950, GY - 320, x + 1350, GY - 320, 6, -40);
      for (let k = 0; k < 4; k++) B.anchor(x + 200 + k * 360, GY - 520, "lights");
      B.group(x + 900, x + 1400, 3, GY);
      B.x += W;
    },

    forest(B, o) {
      const x = B.x;
      const r = B.rng;
      const W = 1500;
      B.ground(x, W, { style: "grass" });
      for (let i = 0; i < 4; i++) {
        const tx = x + 150 + i * 360 + r.range(-30, 30);
        const th = r.int(380, 520);
        B.block(tx, GY - th, 50, th, "trunk", { climb: true });
        B.plat(tx - 110, GY - th * 0.45, 110, { style: "branch" });
        B.plat(tx + 50, GY - th * 0.7, 110, { style: "branch" });
        B.anchor(tx + 25 + r.range(-60, 60), GY - th - 40, "branch");
        B.tokenLine(tx - 90, GY - th * 0.45 - 40, tx - 20, GY - th * 0.45 - 40, 2);
        B.tokenLine(tx + 70, GY - th * 0.7 - 40, tx + 140, GY - th * 0.7 - 40, 2);
      }
      B.hazard(x + 330, GY - 12, 60, 12, "spikes", { dmg: 12, trap: true });
      B.hazard(x + 1050, GY - 12, 60, 12, "snare", { dmg: 6, trap: true });
      B.hazard(x + 700, GY - 250, 40, 40, "log", { dmg: 14, pendulum: { ax: x + 720, ay: GY - 420, len: 300, period: 3.2, amp: 0.9 } });
      B.group(x + 400, x + 800, 2, GY, { ambush: o === "ambush" });
      B.group(x + 1000, x + 1450, 2, GY, { ambush: true, flank: true });
      if (B.def.roster.some(([t]) => t === "sniper")) B.enemy("sniper", x + 1240, GY - 330);
      B.x += W;
    },

    power(B) {
      const x = B.x;
      const W = 1400;
      B.ground(x, W);
      for (let i = 0; i < 4; i++) B.hazard(x + 150 + i * 300, GY - 10, 220, 10, "shock", { dmg: 12, period: 3, on: 0.45, phase: i * 0.75 });
      for (let i = 0; i < 4; i++) B.block(x + 370 + i * 300, GY - 70, 80, 70, "metal");
      B.mover(x + 520, GY - 200, 100, { by: GY - 340, period: 4, style: "lift" });
      B.mover(x + 1000, GY - 220, 100, { bx: x + 1150, period: 4, style: "lift" });
      for (let k = 0; k < 4; k++) B.deco("pylon", x + 250 + k * 330, GY);
      for (let k = 0; k < 4; k++) B.anchor(x + 250 + k * 330, GY - 420, "pylon");
      B.tokenLine(x + 380, GY - 110, x + 1300, GY - 110, 10);
      if (!B.powerHint) {
        B.powerHint = true;
        B.hint(x, "The floor is electrified in pulses! Wait on the insulated blocks, then move.");
      }
      B.group(x + 500, x + 1300, 3, GY);
      B.x += W;
    },

    vault(B) {
      const x = B.x;
      const W = 1300;
      B.ground(x, W, { style: "marble" });
      B.block(x, GY - 470, W, 50, "ceiling");
      for (let i = 0; i < 3; i++) B.hazard(x + 300 + i * 260, GY - 420, 10, 420, "laser", { dmg: 10, period: 2.4, on: 0.5, phase: i * 0.8 });
      B.block(x + 200, GY - 60, 90, 60, "gold");
      B.block(x + 620, GY - 120, 90, 120, "gold");
      B.block(x + 880, GY - 60, 90, 60, "gold");
      const gate = B.block(x + W - 160, GY - 420, 40, 420, "vaultdoor", { gate: true });
      B.prop("lever", x + 660, GY - 120, { gate });
      for (let k = 0; k < 4; k++) B.anchor(x + 200 + k * 300, GY - 390, "pipe");
      B.tokenLine(x + 630, GY - 160, x + 700, GY - 160, 2);
      B.tokenLine(x + 200, GY - 100, x + 1000, GY - 100, 8);
      if (!B.vaultHint) {
        B.vaultHint = true;
        B.hint(x, "The vault door is locked. Find the lever and press INTERACT [interact]!");
      }
      B.group(x + 300, x + 1000, 3, GY);
      if (B.def.roster.some(([t]) => t === "turret")) B.enemy("turret", x + 1060, GY);
      B.x += W;
    },

    goo(B, o) {
      const x = B.x;
      const W = 1300;
      B.ground(x, W);
      for (let i = 0; i < 4; i++) B.hazard(x + 150 + i * 300, GY - 10, 160, 10, "goo", { dmg: 4 });
      for (let i = 0; i < 4; i++) B.plat(x + 230 + i * 300, GY - 140 - (i % 2) * 80, 130, { style: "goo", goo: true });
      for (let k = 0; k < 4; k++) B.anchor(x + 200 + k * 300, GY - 420, "pipe");
      if (o === "sym") {
        B.plat(x + 650, GY - 420, 100, { style: "goo" });
        B.symbol(x + 700, GY - 460);
        B.anchor(x + 700, GY - 560, "pipe");
      }
      B.tokenLine(x + 260, GY - 190, x + 1100, GY - 190, 8);
      B.group(x + 300, x + 700, 2, GY, { ambush: true });
      B.group(x + 800, x + 1250, 2, GY);
      B.x += W;
    },

    gravity(B, o) {
      const x = B.x;
      const W = 1400;
      if (o === "low") {
        B.ground(x, 220);
        B.pit(x + 220, W - 440);
        B.ground(x + W - 220, 220);
        B.zones.push({ x: x + 150, y: GY - 900, w: W - 300, h: 1100, kind: "low" });
        for (let i = 0; i < 5; i++) B.plat(x + 320 + i * 180, GY - 160 - (i % 2) * 150, 90, { style: "rift" });
        B.tokenArc(x + 300, GY - 300, x + W - 300, GY - 300, 12, -120);
        B.hint(x, "Low gravity! Jump and float across.");
        B.x += W;
        return;
      }
      const ceilY = GY - 380;
      B.ground(x, 300);
      B.ground(x + W - 300, 300);
      B.pit(x + 300, W - 600);
      B.block(x, ceilY - 60, W, 60, "ceiling");
      B.zones.push({ x: x + 260, y: ceilY - 10, w: W - 520, h: GY - ceilY + 200, kind: "flip" });
      B.block(x + 560, ceilY, 60, 70, "rift");
      B.block(x + 860, ceilY, 60, 70, "rift");
      B.tokenLine(x + 360, ceilY + 40, x + W - 360, ceilY + 40, 10);
      if (!B.gravHint) {
        B.gravHint = true;
        B.hint(x, "Gravity flips ahead! You'll walk on the ceiling. Jump over the blocks up there.");
      }
      B.x += W;
    },

    skyRun(B, o) {
      const x = B.x;
      const r = B.rng;
      B.ground(x, 1800);
      let cx = x + 100;
      for (let i = 0; i < 4; i++) {
        const w = r.int(200, 280);
        const top = GY - r.int(420, 560);
        B.building(cx, w, top, { tall: true });
        B.tokenLine(cx + 40, top - 40, cx + w - 40, top - 40, 3);
        const gap = r.int(240, 320);
        B.anchor(cx + w + gap / 2, top - 220, "tower");
        B.anchor(cx + w + gap / 2 + 80, top - 160, "tower");
        if (i === 2 && o === "sym") {
          B.block(cx + w / 2 - 15, top - 200, 30, 200, "spire", { climb: true });
          B.symbol(cx + w / 2, top - 240);
        }
        if (i % 2) B.group(cx + 40, cx + w - 40, 1, top);
        cx += w + gap;
      }
      B.group(x + 600, x + 1400, 2, GY - 500);
      B.x = cx + 60;
      if (B.x > x + 1800) B.ground(x + 1800, B.x - x - 1800);
    },

    puzzle(B) {
      const x = B.x;
      B.ground(x, 1100);
      B.building(x + 200, 200, GY - 480);
      const gate = B.block(x + 900, GY - 520, 50, 520, "gate", { gate: true });
      B.prop("lever", x + 300, GY - 480, { gate });
      B.anchor(x + 600, GY - 640);
      B.tokenLine(x + 230, GY - 520, x + 370, GY - 520, 3);
      B.hint(x, "The gate's shut tight. There's a lever on top of that building. Climb up and pull it with [interact]!");
      B.group(x + 500, x + 850, 2, GY);
      B.x += 1100;
    },

    webPuzzle(B) {
      const x = B.x;
      B.ground(x, 1000);
      B.block(x, GY - 470, 1000, 50, "ceiling");
      const gate = B.block(x + 700, GY - 420, 50, 420, "gate", { gate: true });
      B.prop("webswitch", x + 725, GY - 395, { gate });
      B.block(x + 500, GY - 160, 120, 160, "metal");
      B.tokenLine(x + 160, GY - 60, x + 440, GY - 60, 5);
      B.tokenLine(x + 520, GY - 200, x + 600, GY - 200, 2);
      B.hint(x, "A switch above the door, out of reach! Hold [up] and shoot it with your WEB SHOOTER [web]!");
      B.group(x + 200, x + 600, 2, GY, { ambush: true });
      B.x += 1000;
    },

    cp(B) {
      B.ground(B.x, 300);
      B.checkpoint(B.x + 150);
      B.pickup(B.x + 220, GY - 30, "health");
      B.x += 300;
    },

    subArena(B) {
      const x = B.x;
      const W = 1200;
      B.ground(x, W + 200);
      B.checkpoint(x + 60);
      B.plat(x + 260, GY - 150, 160, { style: "catwalk" });
      B.plat(x + W - 420, GY - 150, 160, { style: "catwalk" });
      for (let k = 0; k < 3; k++) B.anchor(x + 300 + k * 300, GY - 430);
      B.arenas.push({ x0: x + 140, x1: x + 140 + W - 100, floor: GY, kind: "sub", id: B.def.sub, done: false });
      B.x += W + 200;
    },

    bossArena(B) {
      const x = B.x;
      const W = 1400;
      const id = B.def.boss;
      B.ground(x, W + 200);
      B.checkpoint(x + 60);
      const a = { x0: x + 160, x1: x + 160 + W, floor: GY, kind: "boss", id, done: false };
      B.plat(a.x0 + 240, GY - 160, 170, { style: "catwalk" });
      B.plat(a.x1 - 410, GY - 160, 170, { style: "catwalk" });
      B.plat(a.x0 + W / 2 - 90, GY - 290, 180, { style: "catwalk" });
      for (let k = 0; k < 4; k++) B.anchor(a.x0 + 200 + k * 330, GY - 470);
      if (id === "sandman") {
        B.prop("valve", a.x0 + 120, GY - 10);
        B.prop("valve", a.x1 - 120, GY - 10);
      } else if (id === "electro") {
        B.prop("rod", a.x0 + 140, GY);
        B.prop("rod", a.x1 - 140, GY);
      } else if (id === "venom") {
        B.prop("emitter", a.x0 + 140, GY);
        B.prop("emitter", a.x1 - 140, GY);
      }
      B.arenas.push(a);
      B.x += W + 200;
      B.solid(B.x, -3000, 80, 4000, { style: "none" });
      B.ended = true;
    },

    exit(B) {
      const x = B.x;
      B.ground(x, 900);
      B.checkpoint(x + 80);
      B.prop("exit", x + 520, GY);
      B.tokenArc(x + 200, GY - 60, x + 480, GY - 60, 5, -50);
      B.x += 900;
      B.solid(B.x, -3000, 80, 4000, { style: "none" });
      B.ended = true;
    },
  };

  // ---------------------------------------------------------------- build
  function build(index) {
    const B = new Builder(index);
    const def = B.def;
    for (const step of def.recipe) {
      const [name, opt] = step.split(":");
      const fn = SECTIONS[name];
      if (!fn) throw new Error("Unknown section " + name);
      fn(B, opt);
    }
    if (B.symbols.length !== 3) console.warn(`Level ${index + 1} has ${B.symbols.length} Spider symbols (expected 3).`);
    const solids = B.solids;
    // Tokens buried in solid geometry can't be collected; ones inside crates are a reward for smashing them.
    B.tokens = B.tokens.filter((t) => !solids.some((s) => s.type === "solid" && !s.breakable && !s.fake && s.style !== "none" && t.x > s.x && t.x < s.x + s.w && t.y > s.y && t.y < s.y + s.h));
    const grid = new SW.Collision.Grid();
    solids.forEach((s) => grid.add(s));
    const level = {
      index,
      def,
      width: B.x,
      top: Math.min(-700, B.top),
      bottom: GY + 190,
      solids,
      grid,
      movers: B.movers,
      special: B.special,
      anchors: B.anchors,
      ladders: B.ladders,
      hazards: B.hazards,
      tokens: B.tokens,
      symbols: B.symbols,
      pickups: B.pickups,
      checkpoints: B.checkpoints,
      spawns: B.spawns,
      arenas: B.arenas,
      props: B.props,
      npcs: B.npcs,
      zones: B.zones,
      hints: B.hints,
      decor: B.decor,
      spawnX: B.spawnX || 140,
    };
    // movers' starting positions
    level.movers.forEach((m) => {
      if (m.path !== "train") {
        m.x = m.ax;
        m.y = m.ay;
      }
      m.dx = m.dy = 0;
    });
    return level;
  }

  SW.LEVELS = LEVELS;
  SW.Levels = { build, SECTIONS, THEME_PIT };
})(window.SW);
