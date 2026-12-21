/*
 * Progress, statistics and settings, kept in localStorage so they survive a refresh.
 *   nowLoading.save      per-game results, statistics, the Play All run in progress
 *   nowLoading.settings  volume, motion, shake, quality and control options
 */
import { GAMES, SECRET_GAME } from "./registry.js";

const SAVE_KEY = "nowLoading.save";
const SETTINGS_KEY = "nowLoading.settings";

const reduceDefault = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

export const DEFAULT_SETTINGS = {
  master: 0.8,
  music: 0.6,
  sfx: 0.8,
  muted: false,
  shake: 0.7,
  reducedMotion: reduceDefault,
  quality: "auto", // auto | low | high
  touchControls: "auto", // auto | always | never
  showGuide: true,
  haptics: true,
  goldBars: true, // golden loading bars, only once the prize is unlocked (secret game 51)
};

function freshSave() {
  return {
    v: 1,
    games: {}, // id -> { best, plays, wins, perfect, bestTime }
    stats: {
      played: 0,
      completed: 0,
      perfect: 0,
      streak: 0,
      longestStreak: 0,
      playtime: 0,
      endlessBestStreak: 0,
      endlessBestScore: 0,
      endlessBestGames: 0,
      challengeBest: 0,
      challengeBestTime: 0,
      challengesWon: 0,
      playAllBest: 0,
      playAllFinished: 0,
      totalScore: 0,
    },
    playAll: null, // run in progress
  };
}

function read(key) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch (e) {
    return null;
  }
}
function write(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (e) {
    return false;
  }
}

export class SaveManager {
  constructor() {
    const base = freshSave();
    const s = read(SAVE_KEY);
    this.data = s && s.v === 1 ? { ...base, ...s, stats: { ...base.stats, ...s.stats }, games: s.games || {} } : base;
    this.settings = { ...DEFAULT_SETTINGS, ...(read(SETTINGS_KEY) || {}) };
  }

  save() {
    write(SAVE_KEY, this.data);
  }
  saveSettings() {
    write(SETTINGS_KEY, this.settings);
  }

  game(id) {
    return this.data.games[id] || { best: 0, plays: 0, wins: 0, perfect: 0, bestTime: 0 };
  }

  /** Records one finished mini-game. Returns { newBest } */
  recordGame(id, { won, score, perfect, seconds }) {
    const g = { ...this.game(id) };
    const st = this.data.stats;
    g.plays++;
    st.played++;
    st.playtime += Math.max(0, seconds || 0);
    const newBest = score > g.best;
    if (newBest) g.best = score;
    if (won) {
      g.wins++;
      st.completed++;
      st.streak++;
      st.longestStreak = Math.max(st.longestStreak, st.streak);
      if (!g.bestTime || seconds < g.bestTime) g.bestTime = Math.round(seconds * 10) / 10;
      if (perfect) {
        g.perfect++;
        st.perfect++;
      }
    } else st.streak = 0;
    st.totalScore += score;
    this.data.games[id] = g;
    this.save();
    return { newBest };
  }

  addPlaytime(seconds) {
    this.data.stats.playtime += seconds;
  }

  /** How many of the 50 main games are completed. The secret game 51 doesn't count. */
  completedCount() {
    return GAMES.filter((g) => this.data.games[g.id]?.wins > 0).length;
  }
  /** Games with at least one perfect run, out of the 50 main games. */
  perfectCount() {
    return GAMES.filter((g) => this.data.games[g.id]?.perfect > 0).length;
  }
  /** The secret game 51 appears once every main game is completed. */
  secretUnlocked() {
    return this.completedCount() >= GAMES.length;
  }
  /** Beating the secret game 51 unlocks the prize: golden loading bars and the creator's note. */
  prizeUnlocked() {
    return this.game(SECRET_GAME.id).wins > 0;
  }

  reset() {
    const keep = this.settings;
    this.data = freshSave();
    this.save();
    this.settings = keep;
  }
}
