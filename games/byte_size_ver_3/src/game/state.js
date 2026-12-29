/* What's going on right now, shared by the parts of the game. */
export const G = {
  mode: "splash", // splash, menu, play, pause, film, station, summary, over
  world: null, stage: null, level: null, body: null, hero: null, foes: [], objs: null, boss: null, time: 0,
  hp: 6, maxHp: 6, armor: 0, maxArmor: 0, armorT: 0, armorFrom: 0, energy: 100, maxEnergy: 100, energyT: 0, hurtT: 0, hits: 0,
  run: null, // this visit of a level: points, bytes, disks, kills, time, checkpoint
  god: false, slow: 1, stop: 0, // stop: seconds of hit stop
  ui: new Proxy({}, { get: () => () => {} }), // the screens (ui/hud.js) take over from this silent stand-in, so tests can play without them
};
export const newRun = (id) => ({ id, points: 0, bytes: 0, disks: [false, false, false, false, false], fresh: 0, kills: 0, foes: 0, secrets: [], time: 0, deaths: 0, check: null, checks: [], crates: 0, done: false });
