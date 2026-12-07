/*
 * The seven kinds of ice. `model` is the object name in assets/models/ice.glb.
 * `traction` scales how quickly Pebble slows down while standing on the block.
 */
export const ICE_TYPES = {
  standard: {
    id: "standard",
    name: "Standard Ice",
    model: "Ice_Standard",
    hp: 1,
    points: 100,
    traction: 1,
    color: "#8fd8f7",
    short: "Breaks with one hit.",
  },
  cracked: {
    id: "cracked",
    name: "Cracked Ice",
    model: "Ice_Cracked",
    hp: 1,
    points: 150,
    traction: 1,
    fast: true,
    color: "#cdeefb",
    short: "Already damaged: it shatters instantly and scores more.",
  },
  reinforced: {
    id: "reinforced",
    name: "Reinforced Ice",
    model: "Ice_Reinforced",
    hp: 3,
    points: 250,
    traction: 1.1,
    color: "#3a7fd0",
    short: "Glacier ice. Takes three hits, and every hit uses an action.",
  },
  slippery: {
    id: "slippery",
    name: "Slippery Ice",
    model: "Ice_Slippery",
    hp: 1,
    points: 120,
    traction: 0.18,
    color: "#5fe3f2",
    short: "Wet and slick: Pebble slides much faster and further on it.",
  },
  bonus: {
    id: "bonus",
    name: "Bonus Ice",
    model: "Ice_Bonus",
    hp: 1,
    points: 300,
    traction: 1,
    color: "#ffc53a",
    short: "A golden fish is frozen inside. Worth big points.",
  },
  explosive: {
    id: "explosive",
    name: "Explosive Ice",
    model: "Ice_Explosive",
    hp: 1,
    points: 200,
    traction: 1,
    blast: true,
    color: "#ff5a1f",
    short: "Blows up the 8 blocks around it (not reinforced ice). Tap once to preview, again to detonate.",
  },
  unstable: {
    id: "unstable",
    name: "Unstable Ice",
    model: "Ice_Unstable",
    hp: 1,
    points: 175,
    traction: 0.85,
    unstable: true,
    color: "#a9c9c9",
    short: "Slushy. It tips when nearby ice breaks, and crumbles if Pebble stands on it too long.",
  },
};

export const TYPE_ORDER = ["standard", "cracked", "reinforced", "slippery", "bonus", "explosive", "unstable"];

// Layout letters used by the challenge maps.
export const LETTER_TO_TYPE = {
  S: "standard",
  P: "standard", // penguin start
  T: "standard", // target block
  C: "cracked",
  R: "reinforced",
  L: "slippery",
  B: "bonus",
  X: "explosive",
  U: "unstable",
};

// Blocks an explosion can take out with it.
export function blastable(type) {
  return type !== "reinforced";
}
