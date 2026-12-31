// The kinds of terrain the mountain is made of. The course moves from one to the next and blends them.
//   width: metres between the forest edges. slope: metres down per metre. roll: height of the rolling hills.
//   bumps: height of small bumps. bank: how steep the sides rise. cliff: height of the rock walls beside the course.
//   trees, rocks, logs, ice, blades: how many of each per 1000 m2 on the course. forest: trees beside it.
//   groomed: how much of it is a prepared piste. icy: share of glassy ice. ramps: which ones, and how often.
export const ZONES = {
  forest: { name: 'Whispering Pines', width: 62, slope: 0.36, roll: 0.75, bumps: 0.55, bank: 0.32, cliff: 0, trees: 2.6, rocks: 0.5, logs: 0.35, blades: 0, forest: 13, groomed: 0.35, icy: 0, ramps: { snow_small: 3, snow_large: 1, wood: 1 }, tint: 0 },
  piste: { name: 'Main Run', width: 54, slope: 0.40, roll: 0.55, bumps: 0.22, bank: 0.24, cliff: 0, trees: 1.1, rocks: 0.2, logs: 0.1, blades: 0, forest: 9, groomed: 1, icy: 0, ramps: { snow_small: 2, snow_large: 3, wood: 3, steep: 1 }, lift: true, tint: 0 },
  bowl: { name: 'Powder Bowl', width: 92, slope: 0.41, roll: 1.35, bumps: 0.75, bank: 0.42, cliff: 0, trees: 0.7, rocks: 0.7, logs: 0.1, blades: 0, forest: 2.4, groomed: 0, icy: 0, ramps: { snow_large: 3, mega: 2, steep: 1 }, tint: 0.2 },
  park: { name: 'Avalanche Park', width: 58, slope: 0.38, roll: 0.35, bumps: 0.15, bank: 0.26, cliff: 0, trees: 0.7, rocks: 0.1, logs: 0.25, blades: 0, forest: 7, groomed: 0.9, icy: 0, ramps: { snow_large: 3, wood: 3, steep: 3, mega: 2, snow_small: 1 }, rampRate: 2.4, lift: true, tint: 0 },
  rocks: { name: 'Boulder Ridge', width: 60, slope: 0.45, roll: 1.1, bumps: 0.7, bank: 0.5, cliff: 17, trees: 0.6, rocks: 3.0, logs: 0.1, blades: 0, forest: 2.2, groomed: 0, icy: 0.04, ramps: { snow_large: 2, steep: 2, snow_small: 1 }, tint: 0.3 },
  canyon: { name: 'Frozen Canyon', width: 44, slope: 0.43, roll: 0.8, bumps: 0.35, bank: 0.62, cliff: 30, trees: 0.2, rocks: 0.9, logs: 0, blades: 1.6, forest: 0.4, groomed: 0, icy: 0.34, ramps: { ice: 4, snow_large: 1 }, tint: 1 },
  lake: { name: 'Mirror Lake', width: 104, slope: 0.16, roll: 0.05, bumps: 0.03, bank: 0.16, cliff: 0, trees: 0.12, rocks: 0.35, logs: 0.12, blades: 0.35, forest: 9, groomed: 0, icy: 0.95, ramps: { ice: 2 }, rampRate: 0.7, short: true, tint: 0.6 },
  woods: { name: 'Deep Woods', width: 66, slope: 0.39, roll: 1.0, bumps: 0.6, bank: 0.34, cliff: 0, trees: 5.0, rocks: 0.6, logs: 0.9, blades: 0, forest: 16, groomed: 0, icy: 0, ramps: { snow_small: 3, snow_large: 1 }, tint: 0.1 },
  pass: { name: 'Eagle Pass', width: 50, slope: 0.48, roll: 1.15, bumps: 0.5, bank: 0.55, cliff: 22, trees: 0.9, rocks: 1.5, logs: 0.15, blades: 0.2, forest: 2.6, groomed: 0.1, icy: 0.08, ramps: { snow_large: 3, mega: 2, steep: 2 }, tint: 0.3 },
};
export const NUMBERS = ['width', 'slope', 'roll', 'bumps', 'bank', 'cliff', 'trees', 'rocks', 'logs', 'blades', 'forest', 'groomed', 'icy', 'tint'];
