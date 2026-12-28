/* Progress and settings in localStorage, and everything that's worked out from them. */
import { GAME, SCORE, FORMS } from "./config.js";
import { UPGRADES, LEVELS, SECRETS, GUN_AT, worldOf } from "./data.js";
const fresh = () => ({
  v: 1, started: false, intro: false, ended: false, levels: {}, disks: {}, found: {}, secrets: {}, bosses: [false, false, false, false, false], worlds: { 1: true }, evolved: 0,
  portals: {}, pos: { world: 1, node: "in" }, bytes: 0, chips: 0, xp: 0, upgrades: {}, weapons: [0], weapon: 0, containers: 0, lives: GAME.lives, stats: { kills: 0, time: 0, deaths: 0, bytes: 0 }, submitted: 0,
});
export const DEFAULT_SETTINGS = {
  music: 0.7, sfx: 0.9, muted: false, shake: true, flashes: true, tips: true, move: "screen",
  keys: { up: ["KeyW", "ArrowUp"], left: ["KeyA", "ArrowLeft"], down: ["KeyS", "ArrowDown"], right: ["KeyD", "ArrowRight"], jump: ["Space"], fire: ["KeyX"], dash: ["ShiftLeft", "KeyC"], prev: ["KeyQ"], next: ["KeyE"], act: ["Enter"], pause: ["Escape", "KeyP"] },
  touch: { size: 1, alpha: 0.75, layout: {} }, quality: "auto", switches: {}, name: "",
};
const read = (key) => { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } };
const write = (key, v) => { try { localStorage.setItem(key, JSON.stringify(v)); return true; } catch { return false; } };
// Fills gaps and drops anything of the wrong type, so a damaged or older save can't break the game
function mend(base, got) {
  if (got === undefined || got === null || typeof got !== typeof base || Array.isArray(got) !== Array.isArray(base)) return base;
  if (typeof base === "number") return Number.isFinite(got) ? got : base;
  if (Array.isArray(base) || typeof base !== "object") return got;
  const out = { ...got }; for (const k in base) out[k] = mend(base[k], got[k]); return out;
}
export const save = fresh();
export const settings = structuredClone(DEFAULT_SETTINGS);
export function loadAll() {
  Object.assign(save, mend(fresh(), read(GAME.saveKey))); Object.assign(settings, mend(structuredClone(DEFAULT_SETTINGS), read(GAME.settingsKey)));
  for (const k in DEFAULT_SETTINGS.keys) if (!Array.isArray(settings.keys[k]) || !settings.keys[k].length) settings.keys[k] = [...DEFAULT_SETTINGS.keys[k]];
  save.weapons = [...new Set([0, ...save.weapons.filter((n) => n >= 0 && n < 5)])].sort((a, b) => a - b); save.bosses = [0, 1, 2, 3, 4].map((i) => !!save.bosses[i]);
}
export const store = () => write(GAME.saveKey, save);
export const storeSettings = () => write(GAME.settingsKey, settings);
export function resetSave() { for (const k in save) delete save[k]; Object.assign(save, fresh()); store(); }
// ---------------------------------------------------------------- What the save adds up to
export const bossCount = () => save.bosses.filter(Boolean).length;
export const formOf = () => (save.bosses[4] ? 5 : save.bosses.slice(0, 4).filter(Boolean).length);
export const up = (id) => save.upgrades[id] || 0;
export const done = (id) => !!save.levels[id]?.done;
export const disksOf = (id) => save.disks[id] || [false, false, false];
export const diskCount = (world) => Object.entries(save.disks).reduce((a, [id, d]) => a + (id[0] !== "s" && (!world || worldOf(id) === world) ? d.filter(Boolean).length : 0), 0);
export const levelsDone = (world) => LEVELS.filter((l) => done(l.id) && (!world || l.world === world)).length;
export const secretCount = () => Object.values(save.secrets).reduce((a, l) => a + l.length, 0);
export const furthestWorld = () => Math.max(...Object.keys(save.worlds).map(Number));
export const rankOf = (xp = save.xp) => Math.floor((Math.sqrt(1 + (8 * xp) / 400) - 1) / 2);
export const rankNeeds = (n) => (400 * n * (n + 1)) / 2;
export const maxHearts = () => Math.min(GAME.maxHearts, GAME.startHearts + save.containers + up("heart"));
/* The total score. Each level counts its best run once; disks, secrets and worlds count once, so replaying can't farm points. */
export function totalScore() {
  let n = Object.values(save.levels).reduce((a, l) => a + (l.best || 0) + (l.medals || []).filter(Boolean).length * SCORE.challenge, 0);
  n += Object.values(save.disks).reduce((a, d) => a + d.filter(Boolean).length, 0) * SCORE.disk + secretCount() * SCORE.secret + bossCount() * SCORE.world;
  n += SECRETS.filter((s) => done(s.id)).length * SCORE.warp + (save.bosses[4] ? SCORE.final : 0); return n;
}
const build = (o) => ({ ...o, name: FORMS[o.form].id });
const statsFrom = (u) => ({ damage: 1 + u("damage") * 0.25, rate: 1 + u("rate") * 0.15, size: 1 + u("size") * 0.22, energyMax: GAME.energy + u("battery") * 25, energyRegen: GAME.energyRegen * (1 + u("battery") * 0.3), magnet: [1.1, 2.4, 3.8][u("magnet")], mastery: [0, 1, 2, 3, 4].map((n) => u(`m${n}`) > 0) });
export function loadout(id) {
  const form = formOf(), tier = up("firewall"), stats = statsFrom(up);
  return build({ form, tier, hearts: maxHearts(), maxHearts: maxHearts(), maxShield: 1 + tier, shield: tier >= 3 || form >= 4 ? 1 : 0, weapons: save.weapons, weapon: save.weapons.includes(save.weapon) ? save.weapon : 0, energyMax: stats.energyMax, stats, disks: disksOf(id), found: [...(save.found[id] || []), ...(save.secrets[id] || [])], hard: worldOf(id) >= 4 });
}
export const testLoad = (form = 0, o = {}) => { const stats = statsFrom((k) => o.up?.[k] || 0); return build({ form, tier: o.tier || 0, hearts: 5, maxHearts: 5, maxShield: 2, shield: 1, weapons: [0, 1, 2, 3, 4], weapon: 0, energyMax: stats.energyMax, stats, disks: [false, false, false], found: [], ...o }); };
// ---------------------------------------------------------------- Keeping what was found
const merge = (box, id, more) => { if (more.length) box[id] = [...new Set([...(box[id] || []), ...more])]; };
export function addXp(points) { const was = rankOf(); save.xp += Math.floor(points / 10); const now = rankOf(); save.chips += now - was; return now - was; }
// Kept even if the level isn't finished: disks, secrets, fragments, weapons and bytes. Safe to call again and again
export function bank(id, s) {
  const chips = s.found.filter((k) => k.startsWith("item") && s.level.ents[+k.slice(4)]?.what === "fragment").length, hearts = s.found.filter((k) => k.startsWith("item") && s.level.ents[+k.slice(4)]?.what === "heart_max").length;
  merge(save.found, id, s.found.filter((k) => !k.startsWith("s"))); merge(save.secrets, id, s.found.filter((k) => k.startsWith("s")));
  if (s.newDisks.some(Boolean)) save.disks[id] = disksOf(id).map((d, k) => d || s.newDisks[k]);
  const n = s.newDisks.filter(Boolean).length; save.bytes += s.bytes + n * 50; save.chips += chips; save.containers += hearts;
  save.weapons = [...new Set([...save.weapons, ...s.gunsNew])].sort((a, b) => a - b); save.weapon = s.p.weapon;
  save.stats.kills += s.kills; save.stats.bytes += s.bytes; save.stats.time += s.time - (s.timeSaved || 0); s.timeSaved = s.time; const ranks = addXp(s.points - (s.pointsSaved || 0)); s.pointsSaved = s.points;
  s.tally ||= { kills: 0, bytes: 0, disks: 0, secrets: 0, chips: 0, ranks: 0 }; const t = s.tally; t.kills += s.kills; t.bytes += s.bytes; t.disks += n; t.secrets += s.found.filter((k) => k.startsWith("s")).length; t.chips += chips; t.ranks += ranks;
  s.found = []; s.newDisks = [false, false, false]; s.gunsNew = []; s.kills = s.bytes = 0; store();
}
// Points of a run without the things that count once
const runPoints = (s, t) => Math.max(0, s.points - t.disks * SCORE.disk - t.secrets * SCORE.secret);
export function complete(id, s) {
  const before = totalScore(), first = !done(id), boss = !!s.level.boss, secret = id[0] === "s", old = save.levels[id] || {}, secs = Math.floor(s.time); bank(id, s);
  const t = s.tally, par = s.level.par || 120, medals = boss || secret ? [s.damage === 0] : [s.damage === 0, t.kills >= s.foeTotal && s.foeTotal > 0, secs <= par], quick = Math.max(0, Math.round(SCORE.timeMax * Math.min(1, (par * 2 - secs) / par))), base = runPoints(s, t);
  const lines = [["Enemies, bytes and mayhem", base], [boss ? "Boss defeated" : "Level cleared", boss ? SCORE.boss : SCORE.level], ["Time bonus", quick]], run = lines.reduce((a, l) => a + l[1], 0), had = old.medals || [];
  save.levels[id] = { done: true, best: Math.max(old.best || 0, run), time: Math.min(old.time || Infinity, secs), medals: medals.map((m, i) => m || !!had[i]) };
  const once = []; if (t.disks) once.push([`Floppy disks x${t.disks}`, t.disks * SCORE.disk]); if (t.secrets) once.push([`Secrets x${t.secrets}`, t.secrets * SCORE.secret]); const won = medals.filter((m, i) => m && !had[i]).length; if (won) once.push([`Challenges x${won}`, won * SCORE.challenge]);
  save.bytes += first ? 100 : 25; const out = { id, first, boss, secret, lines, once, medals, held: [...s.disks], secs, par, foes: [t.kills, s.foeTotal], bytes: t.bytes, chips: t.chips + t.ranks, ranks: t.ranks, best: s.best, run, damage: s.damage };
  if (GUN_AT[id] && !save.weapons.includes(GUN_AT[id])) { save.weapons = [...save.weapons, GUN_AT[id]].sort((a, b) => a - b); out.gun = GUN_AT[id]; }
  if (boss) { const w = s.level.world; if (!save.bosses[w - 1]) { save.bosses[w - 1] = true; once.push(["World restored", SCORE.world]); if (w === 5) once.push(["The computer is saved", SCORE.final]); out.worldDone = w; } if (w < 5) save.worlds[w + 1] = true; }
  if (secret) { const to = SECRETS.find((q) => q.id === id).to; if (first) once.push(["Secret area", SCORE.warp]); if (to) save.worlds[to] = true; out.warp = to; }
  const grade = (medals[0] ? 2 : s.damage < 3 ? 1 : 0) + (s.disks.filter(Boolean).length >= 3 || boss || secret ? 2 : s.disks.filter(Boolean).length > 1 ? 1 : 0) + (secs <= par ? 2 : secs <= par * 1.6 ? 1 : 0) + (boss || secret || t.kills >= s.foeTotal ? 2 : t.kills >= s.foeTotal * 0.6 ? 1 : 0);
  out.rating = ["D", "C", "C", "B", "B", "A", "A", "A", "S"][grade]; out.gained = totalScore() - before; out.total = totalScore(); store(); return out;
}
// Is a level open on the map? The final boss waits until the other four are gone
export const isOpen = (id) => { if (id[0] === "s") return !!save.portals[id] || done(id); const l = LEVELS[+id - 1]; if (!save.worlds[l.world]) return false; if (done(id)) return true; if (l.n === 25 && !save.bosses.slice(0, 4).every(Boolean)) return false; return l.n % 5 === 1 || done(String(l.n - 1).padStart(2, "0")); };
export const canBuy = (u) => { const c = u.costs[up(u.id)]; return !!c && save.bytes >= c[0] && save.chips >= c[1] && (u.gun === undefined || save.weapons.includes(u.gun)); };
export function buy(u) { if (!canBuy(u)) return false; const c = u.costs[up(u.id)]; save.bytes -= c[0]; save.chips -= c[1]; save.upgrades[u.id] = up(u.id) + 1; store(); return true; }
export { UPGRADES };
