/* Player preferences, saved in localStorage. */
const KEY = "superMarioShuffle.settings";

export const DEFAULT_SETTINGS = Object.freeze({
  musicVolume: 0.6,
  sfxVolume: 0.8,
  muted: false,
  synthSfx: true,
  animSpeed: "normal", // slow | normal | fast
  aiDifficulty: "medium",
  aiDelay: "normal", // fast | normal | slow
  showBadges: true,
  backgroundMotion: true,
  particles: true,
  autoFullscreen: true,
  playerName: "",
});

const listeners = new Set();
let current = load();

function load() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || "{}");
    return { ...DEFAULT_SETTINGS, ...(raw && typeof raw === "object" ? raw : {}) };
  } catch (e) {
    return { ...DEFAULT_SETTINGS };
  }
}

export const Settings = {
  get() {
    return current;
  },
  set(patch) {
    current = { ...current, ...patch };
    try {
      localStorage.setItem(KEY, JSON.stringify(current));
    } catch (e) {
      // Storage blocked (private mode): settings still work for this visit.
    }
    for (const fn of listeners) fn(current);
  },
  reset() {
    this.set({ ...DEFAULT_SETTINGS, playerName: current.playerName });
  },
  subscribe(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  },
  /** Multiplier for animation durations: slow 1.5, normal 1, fast 0.55. */
  animFactor() {
    return { slow: 1.5, normal: 1, fast: 0.55 }[current.animSpeed] || 1;
  },
  aiDelayMs() {
    return { fast: 450, normal: 950, slow: 1700 }[current.aiDelay] || 950;
  },
};
