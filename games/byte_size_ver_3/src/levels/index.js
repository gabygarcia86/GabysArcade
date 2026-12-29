/* Every place in the game by its id. Levels are built the first time they're asked for. */
import * as w1 from "./w1.js";
import * as w2 from "./w2.js";
import * as w3 from "./w3.js";
import * as w4 from "./w4.js";
import * as w5 from "./w5.js";
import * as bonus from "./bonus.js";
import * as arenas from "./arenas.js";
import { computerCore } from "./hub.js";
export const LEVELS = {
  hub: computerCore,
  "1-1": w1.circuitCity, "1-2": w1.capacitorCanyon, "1-3": w1.dataBridges, "1-4": w1.chipsetCaverns, "1-5": w1.corruptedCore, b1: arenas.trojan,
  "2-1": w2.memoryLane, "2-2": w2.ramRapids, "2-3": w2.cacheCrash, "2-4": w2.memoryMaze, "2-5": w2.lostVault, b2: arenas.scam,
  "3-1": w3.pixelPlanet, "3-2": w3.polygonPeaks, "3-3": w3.shaderSpeedway, "3-4": w3.textureTunnels, "3-5": w3.renderReactor, b3: arenas.beast,
  "4-1": w4.coreControl, "4-2": w4.coolingCrisis, "4-3": w4.clockworkCircuit, "4-4": w4.threadedLabyrinth, "4-5": w4.overclockedFortress, b4: arenas.hiv,
  "5-1": w5.hardDriveHighway, "5-2": w5.sectorSeven, "5-3": w5.fileSystemFalls, "5-4": w5.corruptedArchive, "5-5": w5.finalBackup, b5: arenas.corruptor,
  s1: bonus.s1, s2: bonus.s2, s3: bonus.s3, s4: bonus.s4, s5: bonus.s5, m1: bonus.m1, m2: bonus.m2, m3: bonus.m3,
};
export const MAIN = Object.keys(LEVELS).filter((id) => /^\d-\d$/.test(id)), MATRIX = ["m1", "m2", "m3"];
const made = {};
export const levelData = (id) => (made[id] ??= LEVELS[id]());
