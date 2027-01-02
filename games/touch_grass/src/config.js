// Every number worth tuning is in this file: scoring, movement, the world and the graphics presets.
import { isTouchDevice } from './core/utils.js';

export const VERSION = '1.0.0';

// ---------------------------------------------------------------- Scoring
export const SCORE = {
  walk: 1, // points per second while walking through grass
  roll: 5, // rolling through grass
  touch: 10, // holding Touch Grass
  jump: 0,
  minHeight: 0.07, // grass shorter than this (metres) doesn't count, such as at the edge of a path
  // Golden tufts: small golden patches that pay extra until they have been touched enough.
  golden: { enabled: true, multiplier: 2, seconds: 6, radius: 1.7 },
  popEvery: 1, // a floating number appears for every so many seconds of points
};
// The most a run can earn each second. The Edge Function has the same limits.
export const MAX_POINTS_PER_SECOND = SCORE.touch * (SCORE.golden.enabled ? SCORE.golden.multiplier : 1);
export const DURATIONS = [1, 2, 3, 4, 5]; // minutes

// ---------------------------------------------------------------- The robot
export const MOVE = {
  walk: 2.1, run: 5.2, touch: 0.85, roll: 6.4, // m/s
  accelerate: 9, turn: 11, airControl: 2.4,
  gravity: 17, jump: 6.3, coyote: 0.1, buffer: 0.14, // m/s2, m/s, seconds
  rollSeconds: 0.82, recoverSeconds: 0.34,
  radius: 0.34, height: 1.65,
};
export const CAMERA = { distance: 4.6, near: 2.2, far: 9, height: 1.25, fov: 52, runFov: 58, minPitch: -0.32, maxPitch: 1.25, stick: 2.6 };

// ---------------------------------------------------------------- The world
export const WORLD = {
  menuSeed: 20261, // the field behind the main menu
  nearSpan: 256, nearSize: 512, // metres and pixels of the detailed map around the player
  farSpan: 2048, farSize: 512, // the coarse map for hills and distant grass
  page: 32, farPage: 256, // the maps are filled in pages (chunks) of so many metres
  rebase: 2048, // the zero point moves with the player, so that numbers stay small
};
export const WEATHER = {
  first: [45, 80], every: [55, 120], change: 14, // seconds: until the first change, between changes, and how long one takes
  chances: { clear: 5, rain: 2.4, storm: 1.5, snow: 1.6 },
  dayMinutes: 17, // one full day in Zen Mode
  timedDayMinutes: 60, // much slower against the clock, so that a round keeps the light it began with
  // The time of day a new game begins at, and how often. The names are in DAY in world/Environment.js
  begin: { day: 1, sunrise: 1, sunset: 1, night: 1 },
  times: { day: ['morning', 'midday', 'golden'], sunrise: ['sunrise'], sunset: ['sunset'], night: ['moonlit'] },
};
// The flying saucers that visit in Zen Mode (gameplay/UfoVisit.js)
export const UFO = {
  every: [5 * 60, 8 * 60], lasts: [45, 60], // seconds between two visits, and how long one takes
  count: { low: 4, medium: 5, high: 6, ultra: 7 }, // by Environment detail
  distance: [60, 175], height: [19, 30], // metres from the robot and above the ground while they search
  follow: { chance: 0.5, after: [9, 17], lasts: [15, 24], height: 21, radius: 3 }, // one finds the robot: how often, from when, how long
};

// ---------------------------------------------------------------- Graphics
// Everything a preset sets. SWITCHES lists what the player can change one by one.
export const PRESETS = {
  low: { scale: 0.85, shadows: 'off', density: 0.3, distance: 42, anim: 'simple', detail: 'low', textures: 'low', particles: 0.4, weather: 0.4, clouds: 'painted', bloom: false, ao: false, dof: false, rays: false, blur: false, grain: false, aa: 'off', post: false, fps: 0 },
  medium: { scale: 1, shadows: 'low', density: 0.55, distance: 62, anim: 'full', detail: 'medium', textures: 'medium', particles: 0.7, weather: 0.7, clouds: 'painted', bloom: true, ao: false, dof: false, rays: false, blur: false, grain: false, aa: 'fxaa', post: true, fps: 0 },
  high: { scale: 1, shadows: 'high', density: 1, distance: 92, anim: 'full', detail: 'high', textures: 'high', particles: 1, weather: 1, clouds: 'high', bloom: true, ao: true, dof: true, rays: true, blur: true, grain: true, aa: 'msaa', post: true, fps: 0 },
  ultra: { scale: 1, shadows: 'ultra', density: 1.5, distance: 130, anim: 'full', detail: 'ultra', textures: 'high', particles: 1.5, weather: 1.5, clouds: 'ultra', bloom: true, ao: true, dof: true, rays: true, blur: true, grain: true, aa: 'msaa', post: true, fps: 0 },
};
if (globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches) for (const p of Object.values(PRESETS)) p.blur = false;
export const PRESET_ORDER = ['low', 'medium', 'high', 'ultra'];
const LEVELS = [['low', 'Low'], ['medium', 'Medium'], ['high', 'High'], ['ultra', 'Ultra']];
export const SWITCHES = [
  ['scale', 'Render resolution', [[0.5, '50%'], [0.7, '70%'], [0.85, '85%'], [1, '100%'], [1.25, '125%']]],
  ['shadows', 'Shadow quality', [['off', 'Off'], ['low', 'Low'], ['high', 'High'], ['ultra', 'Ultra']]],
  ['density', 'Grass density', [[0.15, 'Very low'], [0.3, 'Low'], [0.55, 'Medium'], [1, 'High'], [1.5, 'Ultra']]],
  ['distance', 'Grass draw distance', [[42, 'Near'], [62, 'Medium'], [92, 'Far'], [130, 'Very far']]],
  ['anim', 'Grass animation', [['simple', 'Simple'], ['full', 'Full']]],
  ['detail', 'Environment detail', LEVELS],
  ['textures', 'Texture quality', [['low', 'Low'], ['medium', 'Medium'], ['high', 'High']]],
  ['particles', 'Particle quality', [[0.4, 'Low'], [0.7, 'Medium'], [1, 'High'], [1.5, 'Ultra']]],
  ['weather', 'Weather effects', [[0, 'Off'], [0.4, 'Low'], [0.7, 'Medium'], [1, 'High'], [1.5, 'Ultra']]],
  ['clouds', 'Clouds', [['painted', 'Painted'], ['high', 'Volumetric'], ['ultra', 'Volumetric, fine']]],
  ['aa', 'Anti-aliasing', [['off', 'Off'], ['fxaa', 'FXAA'], ['msaa', 'MSAA']]],
  ['post', 'Post-processing', 'bool'], ['bloom', 'Bloom', 'bool'], ['ao', 'Ambient occlusion', 'bool'], ['dof', 'Depth of field', 'bool'],
  ['rays', 'Volumetric light', 'bool'], ['blur', 'Motion blur', 'bool'], ['grain', 'Film grain', 'bool'],
  ['fps', 'Frame rate limit', [[0, 'None'], [30, '30'], [60, '60'], [120, '120']]],
];
export const NEEDS_POST = ['bloom', 'ao', 'dof', 'rays', 'blur', 'grain'];
export const SHADOWS = { off: { size: 0 }, low: { size: 1024, half: 17 }, high: { size: 2048, half: 26, soft: true }, ultra: { size: 4096, half: 34, soft: true } };
export const DETAIL = { // ground: cells along one side of the terrain grid. trees and flowers: how far they are drawn, in metres
  low: { ground: 64, trees: 260, flowers: 26, stones: 34, scatter: 0.5, robot: 'light', life: 0.4 },
  medium: { ground: 80, trees: 380, flowers: 38, stones: 48, scatter: 0.75, robot: 'light', life: 0.7 },
  high: { ground: 112, trees: 560, flowers: 56, stones: 72, scatter: 1, robot: 'full', life: 1 },
  ultra: { ground: 144, trees: 760, flowers: 74, stones: 90, scatter: 1, robot: 'full', life: 1.4 },
};
export const PIXEL_RATIO = { low: 1, medium: 1.35, high: 1.6, ultra: 2 };

// The preset Auto starts with. It never picks Ultra.
export function guessQuality() {
  const memory = navigator.deviceMemory || 8, cores = navigator.hardwareConcurrency || 8;
  if (isTouchDevice()) return memory >= 6 && cores >= 8 ? 'medium' : 'low';
  return memory <= 4 || cores <= 4 ? 'medium' : 'high';
}
