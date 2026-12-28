/* Progress and settings in localStorage, and everything that's worked out from them. */
import { GAME, SCORE, FORMS } from "../config.js";
import { UPGRADES, MAPS, levelId } from "./data.js";

const fresh = () => ({
  v: 1, levels: {}, disks: {}, found: {}, secrets: {}, bonus: {}, warps: {}, warpUsed: {}, bosses: [false, false, false, false, false], worlds: { 1: true },
  pos: { world: 1, node: "s" }, bp: 0, chips: 0, upgrades: {}, weapons: [0], weapon: 0, containers: 0, pieces: 0, form: 0,
  stats: { kills: 0, time: 0, deaths: 0, bytes: 0 }, intro: false, ended: false, submitted: 0, started: false,
});
export const DEFAULT_SETTINGS = {
  music: 0.7, sfx: 0.9, muted: false, shake: true, flashes: true, hints: true,
  keys: { left: ["ArrowLeft", "KeyA"], right: ["ArrowRight", "KeyD"], up: ["ArrowUp", "KeyW"], down: ["ArrowDown", "KeyS"], jump: ["Space"], fire: ["KeyZ"], swap: ["KeyX"], pause: ["Escape", "KeyP"] },
  touch: { size: 1, alpha: 0.75, layout: {} }, name: "",
};
const SETTINGS_KEY = "byteSize.settings.v1";

const read = (key) => { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } };
const write = (key, v) => { try { localStorage.setItem(key, JSON.stringify(v)); return true; } catch { return false; } };

// Fills gaps and drops anything of the wrong type, so a damaged or older save can't break the game
function mend(base, got) {
  if (got === undefined || got === null || typeof got !== typeof base || Array.isArray(got) !== Array.isArray(base)) return base;
  if (typeof base === "number") return Number.isFinite(got) ? got : base;
  if (Array.isArray(base) || typeof base !== "object") return got;
  const out = { ...got };
  for (const k in base) out[k] = mend(base[k], got[k]);
  return out;
}
export const save = fresh();
export const settings = structuredClone(DEFAULT_SETTINGS);
export function loadAll() {
  Object.assign(save, mend(fresh(), read(GAME.saveKey)));
  Object.assign(settings, mend(structuredClone(DEFAULT_SETTINGS), read(SETTINGS_KEY)));
  for (const k in DEFAULT_SETTINGS.keys) if (!Array.isArray(settings.keys[k]) || !settings.keys[k].length) settings.keys[k] = [...DEFAULT_SETTINGS.keys[k]];
}
export const store = () => write(GAME.saveKey, save);
export const storeSettings = () => write(SETTINGS_KEY, settings);
export function resetSave() { for (const k in save) delete save[k]; Object.assign(save, fresh()); store(); }

// ---------------------------------------------------------------- What the save adds up to
export const formOf = () => Math.min(4, save.bosses.slice(0, 4).filter(Boolean).length);
export const up = (id) => save.upgrades[id] || 0;
export const disksOf = (id) => save.disks[id] || [false, false, false];
export const diskCount = () => Object.values(save.disks).reduce((a, d) => a + d.filter(Boolean).length, 0);
export const levelsDone = () => Object.entries(save.levels).filter(([id, l]) => /^\d/.test(id) && l.done).length;
export const worldsDone = () => save.bosses.filter(Boolean).length;
export const furthestWorld = () => Math.max(...Object.keys(save.worlds).map(Number));
export const done = (id) => !!save.levels[id]?.done;
export const secretCount = () => Object.values(save.secrets || {}).reduce((a, l) => a + l.length, 0);

/*
 * The total score. Each level counts its best run once; disks, secrets, warps and worlds count once.
 * That keeps it bounded, so replaying a level can't farm points (the SQL script checks the same limit).
 */
export function totalScore() {
  let n = Object.values(save.levels).reduce((a, l) => a + (l.best || 0), 0);
  for (const d of Object.values(save.disks)) { const k = d.filter(Boolean).length; n += k * SCORE.disk + (k === 3 ? SCORE.allDisks : 0); }
  n += secretCount() * SCORE.secret + worldsDone() * SCORE.world;
  n += Object.keys(save.warpUsed).length * SCORE.warp + Object.keys(save.bonus).filter((w) => save.bonus[w] === 2).length * SCORE.bonus;
  return n;
}

// The player's strength when a level starts
export function loadout(id) {
  const form = formOf(), weapons = [...save.weapons].sort((a, b) => a - b);
  return {
    form, maxHearts: Math.min(GAME.maxHearts, GAME.startHearts + save.containers + up("heart")), hearts: Math.min(GAME.maxHearts, GAME.startHearts + save.containers + up("heart")),
    armorMax: 2 + save.pieces + up("armor"), weapons, weapon: weapons.includes(save.weapon) ? save.weapon : 0,
    disks: [...disksOf(id)], found: [...(save.found[id] || []), ...(save.secrets?.[id] || [])],
    weaponLevel: 1 + up("damage"),
    stats: {
      damage: 1 + up("damage") * 0.25, rate: 1 + up("rate") * 0.14, size: 1 + up("size") * 0.2, multi: up("multi"),
      energyMax: GAME.energyMax + up("battery") * 25, energyRegen: GAME.energyRegen * (1 + up("battery") * 0.25) * (form >= 3 ? 2 : 1),
      speed: 1 + up("speed") * 0.05, doubleJump: up("double") > 0, glide: up("glide") > 0, slam: form >= 1,
      magnet: 14 + up("magnet") * 40 + (form >= 2 ? 34 : 0), luck: 0.06 + up("luck") * 0.05,
      patch: up("patch") ? (up("patch") > 1 ? 660 : 1200) : form >= 4 ? 1500 : 0, reactive: up("reactive") > 0, quarantine: up("quarantine") > 0,
    },
  };
}

// Points of a run that count towards the level's best: everything except things that count once
export const runPoints = (s) => s.points - s.newDisks.filter(Boolean).length * SCORE.disk - s.newSecrets.length * SCORE.secret;

// Things the player keeps even if the level isn't finished: chips, hearts, weapons, disks, bytes
export function bank(id, s) {
  const list = (box, more) => { if (more.length) box[id] = [...new Set([...(box[id] || []), ...more])]; };
  save.secrets ??= {};
  list(save.found, s.taken); list(save.secrets, s.newSecrets);
  if (s.newDisks.some(Boolean)) save.disks[id] = disksOf(id).map((d, k) => d || s.newDisks[k]);
  save.bp += s.bp; save.chips += s.chips;
  if (s.heartFound) save.containers++;
  if (s.armorFound) save.pieces++;
  save.weapons = [...new Set([...save.weapons, ...s.newWeapons])].sort((a, b) => a - b);
  save.weapon = s.p.weapon;
  save.stats.kills += s.kills; save.stats.bytes += s.bytes; save.stats.time += s.t / 60;
  s.taken = []; s.newSecrets = []; s.newDisks = [false, false, false]; s.bp = s.chips = s.kills = s.bytes = 0; s.heartFound = s.armorFound = false; s.newWeapons = [];
}

// A finished level. Returns what to show on the results screen
export function complete(id, s) {
  const r = s.results(), how = s.over, bonusRoom = !!s.level.bonus, boss = !!s.level.boss, world = s.level.world;
  const old = save.levels[id]?.best || 0, before = totalScore();
  const lines = [["Bugs, bytes and mayhem", runPoints(s)]];
  let run = runPoints(s);
  if (!bonusRoom && !boss) { lines.push(["Level cleared", SCORE.level], ["Time bonus", r.time]); run += SCORE.level + r.time; }
  if (r.noDamage && !bonusRoom) { lines.push(["No damage!", SCORE.noDamage]); run += SCORE.noDamage; }
  const disks = s.disksHeld, fresh = s.newDisks.filter(Boolean).length, all = disks.every(Boolean) && !disksOf(id).every(Boolean);
  // Rewards that count once are listed below the run's own total
  const once = [];
  if (fresh) once.push([`Floppy disks x${fresh}`, fresh * SCORE.disk]);
  if (all) once.push(["All three disks!", SCORE.allDisks]);
  if (s.newSecrets.length) once.push([`Secrets x${s.newSecrets.length}`, s.newSecrets.length * SCORE.secret]);
  const out = { id, how, lines, once, disks, secs: r.secs, noDamage: r.noDamage, kills: s.kills, bytes: s.bytes, bp: s.bp, chips: s.chips, first: !done(id), run, best: Math.max(old, run) };
  if (bonusRoom && how !== "time" && save.bonus[world] !== 2) { save.bonus[world] = 2; once.push(["Bonus room cleared", SCORE.bonus]); }
  bank(id, s);
  save.levels[id] = { done: true, best: out.best, time: Math.min(save.levels[id]?.time || Infinity, r.secs), clean: r.noDamage || !!save.levels[id]?.clean };
  if (bonusRoom && how === "time") save.levels[id].done = true;
  if (how === "bonus" && !save.bonus[world]) { save.bonus[world] = 1; out.opened = "bonus"; }
  if (how === "warp" && !save.warps[world]) { save.warps[world] = true; out.opened = "warp"; }
  if (boss) {
    if (!save.bosses[world - 1]) { save.bosses[world - 1] = true; once.push(["WORLD RESTORED", SCORE.world]); out.worldDone = true; }
    if (world < 5) save.worlds[world + 1] = true;
  }
  // The weapon of a level is never lost: finishing the level unlocks it too
  for (const [lvl, w] of [["03", 1], ["08", 2], ["13", 3], ["18", 4]]) if (id === lvl && !save.weapons.includes(w)) { save.weapons = [...save.weapons, w].sort((a, b) => a - b); out.weapon = w; }
  out.gained = totalScore() - before;
  out.total = totalScore();
  store();
  return out;
}

// ---------------------------------------------------------------- The overworld
// "locked", "open", "done" or "gold" (all three disks), "hidden" for secret nodes not found yet
export function nodeState(world, node) {
  const m = MAPS[world];
  if (node === "s") return "start";
  if (node === "+") return !save.bonus[world] ? "hidden" : save.bonus[world] === 2 ? "done" : "open";
  if (node === "w") return save.warps[world] ? "open" : "hidden";
  if (!save.worlds[world] || !m) return "locked";
  if (node === "b") return save.bosses[world - 1] ? "done" : done(levelId(world, 5)) && (world < 5 || formOf() === 4) ? "open" : "locked";
  const id = levelId(world, node);
  if (done(id)) return disksOf(id).every(Boolean) ? "gold" : "done";
  return node === "1" || done(levelId(world, +node - 1)) ? "open" : "locked";
}
// Can the player walk between two neighbouring nodes?
export function linked(world, a, b) {
  const m = MAPS[world], order = ["s", "1", "2", "3", "4", "5", "b"], i = order.indexOf(a), j = order.indexOf(b);
  if (i >= 0 && j >= 0) return Math.abs(i - j) === 1 && nodeState(world, order[Math.max(i, j)]) !== "locked";
  const [x, y] = "+w".includes(a) ? [a, b] : [b, a];
  return (x === "+" ? m.bonus : m.warp) === y && nodeState(world, x) !== "hidden";
}

export function canBuy(u) { const n = up(u.id), c = u.costs[n]; return !!c && save.bp >= c[0] && save.chips >= c[1]; }
export function buy(u) { if (!canBuy(u)) return false; const c = u.costs[up(u.id)]; save.bp -= c[0]; save.chips -= c[1]; save.upgrades[u.id] = up(u.id) + 1; store(); return true; }
export const evolution = () => FORMS[formOf()];
export { UPGRADES };
