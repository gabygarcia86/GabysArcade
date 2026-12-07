/*
 * Settings and progress, kept in localStorage. Both survive a refresh; if storage is
 * blocked (private mode on some browsers) the game still runs and just forgets.
 */
const SETTINGS_KEY = "breakTheIce.settings";
const SAVE_KEY = "breakTheIce.save";

export const DEFAULT_SETTINGS = Object.freeze({
  control: "auto", // auto | gyro | drag | stick
  gyroSensitivity: 1, // 0.4 .. 2
  maxTilt: 22, // degrees of phone tilt that count as full tilt
  touchSensitivity: 1, // 0.4 .. 2
  invertX: false,
  invertY: false,
  music: 0.55,
  sfx: 0.8,
  quality: "auto", // auto | low | medium | high
  cameraSensitivity: 1, // 0 .. 2
  vibration: true,
  confirmBreak: false, // tap twice to break
});

export const DEFAULT_SAVE = Object.freeze({
  version: 1,
  best: { classic: 0, time_attack: 0 },
  bestRound: 0,
  longestSurvival: 0,
  bestCombo: 0,
  totalBlocks: 0,
  gamesPlayed: 0,
  totalPickups: 0, // power-ups collected, all games
  totalDodges: 0, // hazards ridden out, all games
  totalScore: 0, // points scored, all games
  bestWave: 0, // Time Attack waves cleared in one game
  newSkins: [], // unlocked penguins not looked at yet (NEW badge)
  challenges: {}, // id -> { done: true, best: score }
  skin: "classic",
  unlocked: ["classic"],
  seenTypes: ["standard"],
  seenExtras: [], // power-ups and hazards already introduced
  tutorialSeen: false,
  gyroHelpSeen: false,
});

function read(key) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch (error) {
    return null;
  }
}

function write(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (error) {
    return false;
  }
}

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

// Keep only known keys with the right types, so an old or edited save can't break the game.
function merge(defaults, stored) {
  const out = clone(defaults);
  if (!stored || typeof stored !== "object") return out;
  for (const key of Object.keys(defaults)) {
    if (!(key in stored)) continue;
    const d = defaults[key];
    const s = stored[key];
    if (Array.isArray(d)) {
      if (Array.isArray(s)) out[key] = s.filter((v) => typeof v === "string");
    } else if (d && typeof d === "object") {
      if (s && typeof s === "object" && !Array.isArray(s)) {
        out[key] = key === "challenges" ? s : { ...d, ...pickNumbers(d, s) };
      }
    } else if (typeof s === typeof d) {
      out[key] = s;
    }
  }
  return out;
}

function pickNumbers(d, s) {
  const out = {};
  for (const k of Object.keys(d)) if (typeof s[k] === typeof d[k]) out[k] = s[k];
  return out;
}

export function loadSettings() {
  return merge(DEFAULT_SETTINGS, read(SETTINGS_KEY));
}

export function saveSettings(settings) {
  write(SETTINGS_KEY, settings);
}

export function loadSave() {
  const save = merge(DEFAULT_SAVE, read(SAVE_KEY));
  if (!save.unlocked.includes("classic")) save.unlocked.unshift("classic");
  return save;
}

export function storeSave(save) {
  write(SAVE_KEY, save);
}

export function resetSave() {
  const fresh = clone(DEFAULT_SAVE);
  write(SAVE_KEY, fresh);
  return fresh;
}
