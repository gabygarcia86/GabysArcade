/* Settings and the saved game, both in localStorage. Anything missing or broken falls back to a safe value. */
import { GAME, UPGRADES, WEAPONS, POINTS } from "../config.js";
const read = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };
const num = (v, d, a, b) => (Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : d);

const DEFAULTS = { music: 0.8, sfx: 0.9, muted: false, quality: "auto", fx: {}, sens: 1, invertY: false, shake: true, flashes: true, btnSize: 1, btnAlpha: 0.75, touch: "auto", layout: {}, aim: true, name: "" };
export const settings = { ...DEFAULTS };
export function loadSettings() {
  const s = read(GAME.settingsKey) || {}; for (const k in DEFAULTS) if (typeof s[k] === typeof DEFAULTS[k]) settings[k] = s[k];
  for (const [k, a, b] of [["music", 0, 1], ["sfx", 0, 1], ["sens", 0.3, 2.5], ["btnSize", 0.7, 1.5], ["btnAlpha", 0.25, 1]]) settings[k] = num(settings[k], DEFAULTS[k], a, b);
  if (!["auto", "low", "medium", "high", "ultra"].includes(settings.quality)) settings.quality = "auto"; if (!settings.fx || Array.isArray(settings.fx)) settings.fx = {}; if (!settings.layout || Array.isArray(settings.layout)) settings.layout = {};
}
export const storeSettings = () => write(GAME.settingsKey, settings);

export const newSave = () => ({ v: 1, started: false, form: 0, bytes: 0, lives: 3, weapon: 0, weapons: [0], up: Object.fromEntries(Object.keys(UPGRADES).map((k) => [k, 0])), levels: {}, bosses: [], bonus: {}, hub: { secrets: [], picked: [] }, seen: {}, stats: { kills: 0, bytes: 0, seconds: 0, deaths: 0, secrets: 0 }, finished: false, done: 0, extra: 0 });
export let save = newSave();
function clean(d) { // keeps what makes sense and drops the rest
  if (!d || typeof d !== "object" || d.v !== 1) return null; const n = newSave(), bool = (v) => v === true;
  n.started = bool(d.started); n.form = Math.floor(num(d.form, 0, 0, 4)); n.bytes = Math.floor(num(d.bytes, 0, 0, 1e6)); n.lives = Math.floor(num(d.lives, 3, 0, 9)); n.extra = Math.floor(num(d.extra, 0, 0, 2e5)); n.finished = bool(d.finished); n.done = num(d.done, 0, 0, 1e7);
  if (Array.isArray(d.weapons)) n.weapons = [...new Set([0, ...d.weapons.filter((w) => Number.isInteger(w) && w > 0 && w < WEAPONS.length)])].sort(); n.weapon = n.weapons.includes(d.weapon) ? d.weapon : 0;
  for (const k in n.up) n.up[k] = Math.floor(num(d.up?.[k], 0, 0, UPGRADES[k].steps.length));
  for (const id in d.levels || {}) { const l = d.levels[id]; if (!/^([1-5]-[1-5]|b[1-5]|s[1-5]|m[1-3])$/.test(id) || !l) continue; n.levels[id] = { done: bool(l.done), disks: [0, 1, 2, 3, 4].map((i) => bool(l.disks?.[i])), best: Math.floor(num(l.best, 0, 0, 2e5)), time: num(l.time, 0, 0, 1e6), secrets: Array.isArray(l.secrets) ? l.secrets.filter(Number.isInteger).slice(0, 9) : [] }; }
  if (Array.isArray(d.bosses)) for (let i = 1; i <= 5; i++) if (d.bosses.includes(i) && (i === 1 || n.bosses.includes(i - 1))) n.bosses.push(i);
  n.form = Math.min(4, n.bosses.length, n.form); for (const k in d.bonus || {}) if (/^s[1-5]$|^m[1-3]$/.test(k)) n.bonus[k] = true; for (const k in d.seen || {}) if (d.seen[k] === true && /^\w{1,20}$/.test(k)) n.seen[k] = true;
  for (const k of ["secrets", "picked"]) if (Array.isArray(d.hub?.[k])) n.hub[k] = d.hub[k].filter((v) => Number.isInteger(v) && v >= 0 && v < 500).slice(0, 200); for (const k in n.stats) n.stats[k] = num(d.stats?.[k], 0, 0, 1e7); return n;
}
export let loadNote = "";
export function loadSave() {
  const d = clean(read(GAME.saveKey)), old = clean(read(`${GAME.saveKey}.old`)); loadNote = "";
  if (d) save = d; else if (old) { save = old; loadNote = "Your save was damaged, so an older copy was loaded."; } else { save = newSave(); try { if (localStorage.getItem(GAME.saveKey)) loadNote = "Your save was damaged and couldn't be read."; } catch { loadNote = "This browser doesn't let the game save."; } }
  return save;
}
let lastCopy = 0;
export function store() { const t = Date.now(); if (t - lastCopy > 60000) { const d = clean(read(GAME.saveKey)); if (d) write(`${GAME.saveKey}.old`, d); lastCopy = t; } return write(GAME.saveKey, save); }
export function resetSave() { const old = read(GAME.saveKey); if (old) write(`${GAME.saveKey}.old`, old); const seen = { ...save.seen }; for (const k in seen) if (/^unlock/.test(k)) delete seen[k]; save = newSave(); save.seen = seen; save.started = true; lastCopy = Date.now(); store(); return save; }

// ---------------------------------------------------------------- Questions about the save
export const levelSave = (id) => (save.levels[id] ??= { done: false, disks: [false, false, false, false, false], best: 0, time: 0, secrets: [] });
const count = (re, fn) => Object.entries(save.levels).reduce((n, [id, l]) => n + (re.test(id) ? fn(l) : 0), 0);
export const diskCount = () => count(/^\d-\d$/, (l) => l.disks.filter(Boolean).length), bonusDisks = () => count(/^m\d$/, (l) => l.disks.filter(Boolean).length), levelsDone = () => count(/^\d-\d$/, (l) => (l.done ? 1 : 0));
export const worldDone = (n) => count(new RegExp(`^${n}-`), (l) => (l.done ? 1 : 0)), diskScore = (l) => { const n = l.disks.filter(Boolean).length; return n * POINTS.disk + (n === 5 ? POINTS.allDisks : 0); }, totalScore = () => count(/./, (l) => l.best + diskScore(l)) + save.extra;
export const worldOpen = (n) => n === 1 || save.bosses.includes(n - 1), matrixOpen = () => diskCount() >= 125;
export const needs = [0, 0, 0, 2, 4];
export const levelOpen = (id) => { const m = /^(\d)-(\d)$/.exec(id); if (m) return worldOpen(+m[1]) && worldDone(+m[1]) >= needs[+m[2] - 1]; if (id[0] === "b") return worldOpen(+id[1]) && !!save.levels[`${id[1]}-5`]?.done; if (id[0] === "m") return matrixOpen() && (id === "m1" || !!save.levels[`m${id[1] - 1}`]?.done); return true; };
export const maxHearts = () => 3 + save.form + save.up.health + ["s1", "s2", "s3", "s4", "s5"].filter((s) => save.bonus[s]).length;
