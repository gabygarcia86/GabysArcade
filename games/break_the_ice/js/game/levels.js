/*
 * Level data: Classic rounds and Time Attack waves are generated from a seed, so a run
 * is fair and repeatable; challenges are hand-made maps.
 *
 * A level is { cells: [{ gx, gz, type, target }], spawn: { gx, gz }, actions, tuning, ... }.
 * Grid x runs left to right on screen, z runs from the far side (negative) to the near side.
 *
 * tuning
 *   lean      how far the floe tips toward Pebble (degrees per block of offset, on a full 7x7)
 *   traction  how quickly Pebble slows down (1 = normal, lower = slipperier everywhere)
 *   response  how fast the floe follows the tilt input
 *   grip      how hard Pebble fights to stay on an edge before going over
 *   waves     rocking from the sea, in degrees
 *   spin      the floe slowly turning, radians per second
 */
import { LETTER_TO_TYPE } from "./iceTypes.js";
import { MORE_CHALLENGES } from "./moreChallenges.js";

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle(list, rng) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

const key = (x, z) => `${x},${z}`;

function gridCells(half, keep) {
  const out = [];
  for (let z = -half; z <= half; z++) for (let x = -half; x <= half; x++) if (keep(x, z)) out.push({ gx: x, gz: z });
  return out;
}

const SHAPES = {
  full: () => gridCells(3, () => true),
  noCorners: () => gridCells(3, (x, z) => !(Math.abs(x) === 3 && Math.abs(z) === 3)),
  diamond: () => gridCells(3, (x, z) => Math.abs(x) + Math.abs(z) <= 4),
  octagon: () => gridCells(3, (x, z) => Math.abs(x) + Math.abs(z) <= 5),
  wide: () => gridCells(3, (x, z) => Math.abs(z) <= 2),
  tall: () => gridCells(3, (x, z) => Math.abs(x) <= 2),
};

function shapeFor(round, rng) {
  if (round <= 3) return SHAPES.full();
  if (round <= 5) return SHAPES.noCorners();
  if (round === 6) return SHAPES.octagon();
  const pool = ["noCorners", "diamond", "octagon", "wide", "tall", "full"];
  return SHAPES[pool[Math.floor(rng() * pool.length)]]();
}

// How many of each special block a generated level gets.
function specialCounts(level) {
  const r = level;
  return {
    cracked: 3 + Math.floor(r / 2),
    bonus: 2 + Math.floor(r / 4),
    reinforced: r >= 2 ? 2 + Math.floor(r / 3) : 0,
    slippery: r >= 3 ? 3 + Math.floor(r / 2) : 0,
    explosive: r >= 4 ? 1 + Math.floor(r / 5) : 0,
    unstable: r >= 5 ? 2 + Math.floor(r / 3) : 0,
  };
}

function generate(level, rng, { holes = 0, shape = null } = {}) {
  let cells = (shape || shapeFor(level, rng)).map((c) => ({ ...c, type: "standard", target: false }));
  // Knock a few holes in the outer ring on later levels.
  if (holes > 0) {
    const ring = shuffle(cells.filter((c) => Math.max(Math.abs(c.gx), Math.abs(c.gz)) >= 2), rng);
    const drop = new Set(ring.slice(0, holes).map((c) => key(c.gx, c.gz)));
    cells = cells.filter((c) => !drop.has(key(c.gx, c.gz)));
  }
  const spawn = { gx: 0, gz: 0 };
  const safe = new Set([key(0, 0), key(1, 0), key(-1, 0), key(0, 1), key(0, -1)]);
  const free = shuffle(cells.filter((c) => !safe.has(key(c.gx, c.gz))), rng);
  const counts = specialCounts(level);
  const cap = Math.floor(cells.length * 0.6);
  let used = 0;
  // Slippery ice comes in small patches; everything else is scattered.
  for (const [type, n] of Object.entries(counts)) {
    for (let i = 0; i < n && used < cap && free.length; i++) {
      const c = free.pop();
      c.type = type;
      used++;
      if (type === "slippery" && rng() < 0.5) {
        const nb = cells.find((o) => o.type === "standard" && !safe.has(key(o.gx, o.gz)) && Math.abs(o.gx - c.gx) + Math.abs(o.gz - c.gz) === 1);
        if (nb && used < cap) {
          nb.type = "slippery";
          used++;
          const idx = free.indexOf(nb);
          if (idx >= 0) free.splice(idx, 1);
        }
      }
    }
  }
  return { cells, spawn };
}

export function classicRound(round, seed = 1) {
  const rng = mulberry32(seed * 7919 + round * 977);
  const holes = round >= 7 ? Math.min(8, round - 6) : 0;
  const { cells, spawn } = generate(round, rng, { holes });
  const actions = Math.min(18, 9 + round, cells.length - 8);
  return {
    kind: "classic",
    round,
    cells,
    spawn,
    actions,
    tuning: {
      lean: Math.min(3.2, 0.9 + 0.2 * (round - 1)),
      traction: Math.max(0.5, 1 - 0.045 * (round - 1)),
      response: Math.min(9, 4 + 0.45 * round),
      grip: Math.max(0.25, 1 - 0.07 * (round - 1)),
      waves: round >= 5 ? Math.min(3.2, 0.7 + 0.35 * (round - 5)) : 0,
      spin: round >= 9 ? Math.min(0.12, 0.03 * (round - 8)) : 0,
    },
  };
}

export const TIME_ATTACK = {
  duration: 90,
  waveBonusTime: 8,
  clearAt: 14, // the wave is cleared when this many blocks or fewer remain
  comboWindow: 2.2,
};

export function timeAttackWave(wave, seed = 1) {
  const rng = mulberry32(seed * 104729 + wave * 131);
  const level = wave + 1;
  const { cells, spawn } = generate(level, rng, { shape: wave >= 3 ? SHAPES.noCorners() : SHAPES.full() });
  return {
    kind: "time_attack",
    round: wave,
    cells,
    spawn,
    actions: Infinity,
    tuning: {
      lean: Math.min(3, 1.0 + 0.25 * (wave - 1)),
      traction: Math.max(0.55, 1 - 0.05 * (wave - 1)),
      response: Math.min(9, 5 + 0.5 * wave),
      grip: Math.max(0.3, 0.95 - 0.08 * (wave - 1)),
      waves: wave >= 3 ? Math.min(3, 0.8 + 0.4 * (wave - 3)) : 0,
      spin: wave >= 5 ? 0.04 : 0,
    },
  };
}

/*
 * Challenges. Maps are rows from the far side to the near side.
 * Letters: S standard, C cracked, R reinforced, L slippery, B bonus, X explosive,
 * U unstable, T target (standard ice to break), P Pebble's start, . water.
 * objective: break N | remain N | targets | survive T seconds (+ breaks N) | score N
 * The first fourteen are here; challenges 15 to 30 live in moreChallenges.js.
 */
const FIRST_CHALLENGES = [
  {
    id: "first_cracks",
    name: "First Cracks",
    brief: "Break 6 blocks without Pebble taking a dip.",
    objective: { type: "break", count: 6 },
    actions: 8,
    tuning: { lean: 0.6, traction: 1.1, grip: 1 },
    map: ["SSSSSSS", "SCSSSCS", "SSSSSSS", "SSSPSSS", "SSSSSSS", "SCSSSCS", "SSSSSSS"],
  },
  {
    id: "ten_left",
    name: "Ten Left",
    brief: "Whittle the floe down to 10 blocks or fewer. Explosives help!",
    objective: { type: "remain", count: 10 },
    actions: 12,
    tuning: { lean: 1.1, grip: 0.9 },
    map: ["CSSSC", "SSXSS", "SSPSS", "SSXSS", "CSSSC"],
  },
  {
    id: "target_practice",
    name: "Target Practice",
    brief: "Break every flagged block. Mind the balance as the floe changes shape.",
    objective: { type: "targets" },
    actions: 8,
    tuning: { lean: 1.4, grip: 0.85 },
    map: ["SSTSSSS", "SSSSSTS", "TSSSSSS", "SSSPSSS", "SSSSSST", "STSSSSS", "SSSSTSS"],
  },
  {
    id: "tiny_floe",
    name: "Tiny Floe",
    brief: "Survive 30 seconds on a small, rocking floe and break 5 blocks.",
    objective: { type: "survive", time: 30, breaks: 5 },
    actions: 8,
    tuning: { lean: 1.5, waves: 2.2, grip: 0.8 },
    map: [".SSS.", "SSSSS", "SSPSS", "SSSSS", ".SSS."],
  },
  {
    id: "hands_off",
    name: "Hands Off",
    brief: "No tilting allowed! Break 10 blocks and keep the floe balanced with smart choices.",
    objective: { type: "break", count: 10 },
    actions: 10,
    noTilt: true,
    tuning: { lean: 1.8, traction: 1.2, grip: 1 },
    map: ["SSSSSSS", "SSSSSSS", "SSCSCSS", "SSSPSSS", "SSCSCSS", "SSSSSSS", "SSSSSSS"],
  },
  {
    id: "rolling_waves",
    name: "Rolling Waves",
    brief: "A swell is rolling in and the floe is drifting round. Break 10 blocks.",
    objective: { type: "break", count: 10 },
    actions: 12,
    tuning: { lean: 1.1, waves: 4, spin: 0.14, grip: 0.9 },
    map: ["SSSSSSS", "SCSSSCS", "SSSSSSS", "SSSPSSS", "SSSSSSS", "SCSSSCS", "SSSSSSS"],
  },
  {
    id: "butter_ice",
    name: "Butter Ice",
    brief: "Almost everything is slippery. Break 10 blocks without sliding off.",
    objective: { type: "break", count: 10 },
    actions: 12,
    tuning: { lean: 1.0, traction: 0.9, grip: 0.8 },
    map: ["LLLLLLL", "LLSLSLL", "LLLLLLL", "LSLPLSL", "LLLLLLL", "LLSLSLL", "LLLLLLL"],
  },
  {
    id: "shaky_ground",
    name: "Shaky Ground",
    brief: "Slushy unstable ice everywhere. Keep Pebble off it and break 10 blocks.",
    objective: { type: "break", count: 10 },
    actions: 12,
    tuning: { lean: 1.2, grip: 0.9 },
    map: ["SUSSSUS", "USSUSSU", "SSUSUSS", "SUSPSUS", "SSUSUSS", "USSUSSU", "SUSSSUS"],
  },
  {
    id: "kaboom",
    name: "Kaboom",
    brief: "Destroy 30 blocks using only 6 actions.",
    objective: { type: "break", count: 30 },
    actions: 6,
    tuning: { lean: 1.2, grip: 0.9 },
    map: ["SSSSSSS", "SXSSSXS", "SSSSSSS", "SSSPSSS", "SSSSSSS", "SXSSSXS", "SSSSSSS"],
  },
  {
    id: "fortress",
    name: "Fortress",
    brief: "Glacier ice takes three hits each. Break 8 blocks with 20 actions.",
    objective: { type: "break", count: 8 },
    actions: 20,
    tuning: { lean: 1.3, grip: 0.9 },
    map: ["RRRRRRR", "RSRRRSR", "RRRRRRR", "RRRPRRR", "RRRRRRR", "RSRRRSR", "RRRRRRR"],
  },
  {
    id: "golden_haul",
    name: "Golden Haul",
    brief: "Score 5,000 points in 10 actions. Chain your breaks for big combos!",
    objective: { type: "score", count: 5000 },
    actions: 10,
    tuning: { lean: 1.2, grip: 0.9 },
    map: ["BSSSSSB", "SSCSCSS", "SCSSSCS", "SSSPSSS", "SCSSSCS", "SSCSCSS", "BSSSSSB"],
  },
  {
    id: "last_stand",
    name: "Last Stand",
    brief: "Only 10 blocks left and the sea is rough. Survive 40 seconds and break 2.",
    objective: { type: "survive", time: 40, breaks: 2 },
    actions: 4,
    tuning: { lean: 1.3, waves: 2.6, grip: 0.85 },
    map: [".......", "..SS...", "..SSS..", "..SPS..", "..S.S..", ".......", "......."],
  },
  {
    id: "ice_gauntlet",
    name: "Ice Gauntlet",
    brief: "Every kind of ice at once. Break 15 blocks.",
    objective: { type: "break", count: 15 },
    actions: 18,
    tuning: { lean: 1.5, waves: 1.5, grip: 0.8, traction: 0.9 },
    map: ["CSLSUSC", "SRSXSRS", "LSBSBSL", "USSPSSU", "LSBSBSL", "SRSXSRS", "CSLSUSC"],
  },
  {
    id: "grand_finale",
    name: "Grand Finale",
    brief: "The ultimate floe: survive 60 seconds and break 20 blocks.",
    objective: { type: "survive", time: 60, breaks: 20 },
    actions: 26,
    tuning: { lean: 1.7, waves: 2.4, spin: 0.08, grip: 0.75, traction: 0.85 },
    map: ["SLCSCLS", "USRXRSU", "CSBSBSC", "SXSPSXS", "CSBSBSC", "USRXRSU", "SLCSCLS"],
  },
];

export const CHALLENGES = [...FIRST_CHALLENGES, ...MORE_CHALLENGES];

const DEFAULT_TUNING = { lean: 1.2, traction: 1, response: 6, grip: 0.9, waves: 0, spin: 0 };

export function challengeLevel(index) {
  const def = CHALLENGES[index];
  const rows = def.map.length;
  const cols = def.map[0].length;
  const cells = [];
  let spawn = { gx: 0, gz: 0 };
  def.map.forEach((row, r) => {
    [...row].forEach((ch, c) => {
      if (ch === ".") return;
      const gx = c - Math.floor(cols / 2);
      const gz = r - Math.floor(rows / 2);
      cells.push({ gx, gz, type: LETTER_TO_TYPE[ch] || "standard", target: ch === "T" });
      if (ch === "P") spawn = { gx, gz };
    });
  });
  return {
    kind: "challenge",
    index,
    def,
    cells,
    spawn,
    actions: def.actions,
    noTilt: !!def.noTilt,
    objective: def.objective,
    tuning: { ...DEFAULT_TUNING, ...def.tuning },
  };
}

export function objectiveText(objective) {
  switch (objective.type) {
    case "break":
      return `Break ${objective.count} blocks`;
    case "remain":
      return `Leave ${objective.count} blocks or fewer`;
    case "targets":
      return "Break every flagged block";
    case "survive":
      return `Survive ${objective.time}s · break ${objective.breaks}`;
    case "score":
      return `Score ${objective.count.toLocaleString()}`;
    default:
      return "";
  }
}
