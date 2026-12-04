/*
 * Robot database. Stats here are level-1 values; levels.js scales health, damage and speed.
 *
 *   hp, speed, r (collision radius), armor (fraction of damage blocked, 0-0.6)
 *   dmg      Damage of the robot's main attack.   contact  Damage when it touches you.
 *   score    Points for a kill.                    xp       Rank experience for a kill.
 *   ai       State machine in js/enemies.js.       flying   Hovers (z height in world units).
 *   group    Spawns this many at once.             drop     Chance to drop a pickup.
 */
window.MVM = window.MVM || {};
MVM.ENEMIES = {
  scout:    { name: "Scout Drone",     hp: 22,  speed: 155, r: 11, armor: 0,    dmg: 7,  contact: 6,  score: 20,  xp: 3,  ai: "scout",    flying: 26, drop: 0.12 },
  security: { name: "Security Bot",    hp: 42,  speed: 88,  r: 13, armor: 0,    dmg: 8,  contact: 12, score: 25,  xp: 4,  ai: "security", drop: 0.14 },
  assault:  { name: "Assault Bot",     hp: 58,  speed: 96,  r: 13, armor: 0.05, dmg: 8,  contact: 10, score: 40,  xp: 6,  ai: "assault",  drop: 0.16 },
  heavy:    { name: "Heavy Bot",       hp: 170, speed: 54,  r: 19, armor: 0.3,  dmg: 9,  contact: 18, score: 90,  xp: 12, ai: "heavy",    drop: 0.3 },
  sniper:   { name: "Sniper Bot",      hp: 46,  speed: 82,  r: 12, armor: 0,    dmg: 24, contact: 8,  score: 60,  xp: 8,  ai: "sniper",   drop: 0.2 },
  rocket:   { name: "Rocket Bot",      hp: 74,  speed: 70,  r: 15, armor: 0.1,  dmg: 18, contact: 10, score: 65,  xp: 9,  ai: "rocket",   drop: 0.22 },
  swarm:    { name: "Swarm Drone",     hp: 10,  speed: 175, r: 8,  armor: 0,    dmg: 5,  contact: 5,  score: 8,   xp: 1,  ai: "swarm",    flying: 16, group: 6, drop: 0.05 },
  shield:   { name: "Shield Bot",      hp: 95,  speed: 72,  r: 15, armor: 0.1,  dmg: 9,  contact: 12, score: 70,  xp: 9,  ai: "shield",   drop: 0.22 },
  hunter:   { name: "Hunter Bot",      hp: 62,  speed: 170, r: 13, armor: 0,    dmg: 16, contact: 16, score: 55,  xp: 7,  ai: "hunter",   drop: 0.18 },
  exploder: { name: "Exploder Bot",    hp: 30,  speed: 145, r: 12, armor: 0,    dmg: 30, contact: 0,  score: 30,  xp: 4,  ai: "exploder", drop: 0.1 },
  turret:   { name: "Turret Bot",      hp: 125, speed: 0,   r: 16, armor: 0.25, dmg: 8,  contact: 10, score: 75,  xp: 9,  ai: "turret",   drop: 0.25 },
  laser:    { name: "Laser Bot",       hp: 82,  speed: 70,  r: 14, armor: 0.1,  dmg: 34, contact: 10, score: 70,  xp: 9,  ai: "laser",    drop: 0.22 },
  spider:   { name: "Spider Bot",      hp: 72,  speed: 128, r: 15, armor: 0.1,  dmg: 16, contact: 14, score: 60,  xp: 8,  ai: "spider",   drop: 0.2 },
  tank:     { name: "Tank Bot",        hp: 400, speed: 42,  r: 25, armor: 0.45, dmg: 22, contact: 22, score: 180, xp: 22, ai: "tank",     drop: 0.45 },
  elite:    { name: "Elite Combat Bot", hp: 270, speed: 108, r: 17, armor: 0.2, dmg: 11, contact: 16, score: 200, xp: 25, ai: "elite",    drop: 0.6 },
};
MVM.ENEMY_ORDER = Object.keys(MVM.ENEMIES);
