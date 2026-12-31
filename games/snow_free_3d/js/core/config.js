// All the numbers worth tuning: riding, scoring, difficulty, Bigfoot and the graphics presets.
import { isTouchDevice, clamp, lerp } from './utils.js';

export const VERSION = '1.0.0';

// Phones and tablets are turned to landscape where the browser allows it. false shows the
// "Turn your device" screen when that isn't possible, instead of the upright layout.
export const PORTRAIT_OK = true;

export const RIDE = {
  gravity: 16.5, // m/s2 in the air. Heavier than real, so jumps feel snappy.
  pull: 11.5, // how strongly a slope speeds the board up
  startSpeed: 19, topSpeed: 35, // m/s without boost, at the start and after rampUp metres
  rampUp: 7000,
  tuckDrag: 0.80, boostDrag: 0.70, boostPush: 4.6, brake: 9.5,
  turnSlow: 2.7, turnFast: 1.5, maxHeading: 1.12, // rad/s at low and high speed, rad
  grip: 6.2, iceGrip: 1.15,
  jump: 5.4, rampPop: 1.9, // m/s upward
  spinSpeed: 7.4, flipSpeed: 6.1, // rad/s
  airSteer: 6.5,
  boostSeconds: 3.2, boostRefill: 0.05, // a full bar lasts this long; share of the bar that comes back each second
  hearts: 3, tokensPerHeart: 30,
  ghostTime: 2.4, // seconds without collisions after a fall
};

export const SCORE = {
  perMetre: 1, token: 100, flake: 500,
  spins: { 180: 100, 360: 250, 540: 400, 720: 600, 900: 850, 1080: 1200 }, spinExtra: 400, // each further 180
  flips: [0, 400, 800, 1400, 2200], grab: 150, grabPerSecond: 120,
  comboBonus: 0.3, // for each extra kind of trick in the same jump
  bigAir: 60, bigAirFrom: 1.6, // per second in the air, from this long
  sketchy: 0.4, perfect: 1.25, // share of the points for a bad landing and a clean one
  repeat: [1, 0.8, 0.6, 0.45, 0.35], // the same trick again and again earns less
  chainStep: 0.25, chainMax: 4, chainSeconds: 9, // the combo multiplier
  nearMiss: 50, snowman: 75, bigfootEscape: 1500,
  currencyShare: 0.25, // unlock points for each point of the run
};

// 0 at the top of the mountain, 1 after about 9 km.
export const difficulty = (s) => clamp(1 - Math.exp(-Math.max(0, s - 150) / 3400), 0, 1);
export const cruiseSpeed = (s) => lerp(RIDE.startSpeed, RIDE.topSpeed, 1 - Math.exp(-s / (RIDE.rampUp * 0.5)));

export const BIGFOOT = {
  firstAt: [1300, 2100], again: [1500, 3000], // metres
  seconds: [17, 26], // how long he keeps it up
  speed: 1.10, speedHard: 1.20, // his top speed: times the normal speed at this distance, at the start and far down
  hangAt: 5.5, closeIn: 5, // he settles this far behind, and comes closer by at most this much each second
  catchAt: 2.3, closeAt: 13, giveUpAt: 75, lungeAt: 7.5, lungeEvery: [2.6, 4.2],
};

// ---------------------------------------------------------------- Graphics
// Everything a preset sets. The player can change the ones in SWITCHES one by one.
export const PRESETS = {
  low: { shadows: 'off', ao: false, bloom: false, particles: 0.4, snowfall: 0.35, view: 0.55, terrain: 0.6, foliage: 0.5, textures: 'low', aa: 'off', post: false, rays: false, blur: false, mirror: false, clouds: 'painted', effects: 'low' },
  medium: { shadows: 'low', ao: false, bloom: true, particles: 0.7, snowfall: 0.6, view: 0.75, terrain: 0.8, foliage: 0.75, textures: 'medium', aa: 'off', post: true, rays: false, blur: false, mirror: false, clouds: 'painted', effects: 'medium' },
  high: { shadows: 'high', ao: true, bloom: true, particles: 1, snowfall: 1, view: 1, terrain: 1, foliage: 1, textures: 'high', aa: 'msaa', post: true, rays: true, blur: true, mirror: true, clouds: 'high', effects: 'high' },
  ultra: { shadows: 'ultra', ao: true, bloom: true, particles: 1.5, snowfall: 1.6, view: 1.35, terrain: 1.25, foliage: 1.5, textures: 'high', aa: 'msaa', post: true, rays: true, blur: true, mirror: true, clouds: 'ultra', effects: 'ultra' },
};
// Motion blur starts switched off for players whose device asks for less movement.
if (globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches) for (const p of Object.values(PRESETS)) p.blur = false;
export const PRESET_ORDER = ['low', 'medium', 'high', 'ultra'];
export const SWITCHES = [
  ['shadows', 'Shadows', [['off', 'Off'], ['low', 'Low'], ['high', 'High'], ['ultra', 'Ultra']]],
  ['ao', 'Ambient occlusion', 'bool'], ['bloom', 'Bloom', 'bool'], ['rays', 'God rays', 'bool'], ['mirror', 'Ice reflections', 'bool'], ['blur', 'Motion blur', 'bool'], ['post', 'Post-processing', 'bool'],
  ['particles', 'Powder particles', [[0.4, 'Low'], [0.7, 'Medium'], [1, 'High'], [1.5, 'Ultra']]],
  ['snowfall', 'Snowfall density', [[0.35, 'Low'], [0.6, 'Medium'], [1, 'High'], [1.6, 'Ultra']]],
  ['clouds', 'Clouds', [['painted', 'Painted'], ['high', 'Volumetric'], ['ultra', 'Volumetric, fine']]],
  ['view', 'View distance', [[0.55, 'Near'], [0.75, 'Medium'], [1, 'Far'], [1.35, 'Very far']]],
  ['terrain', 'Terrain detail', [[0.6, 'Low'], [0.8, 'Medium'], [1, 'High'], [1.25, 'Ultra']]],
  ['foliage', 'Grass and bushes', [[0, 'Off'], [0.5, 'Low'], [0.75, 'Medium'], [1, 'High'], [1.5, 'Ultra']]],
  ['textures', 'Texture quality', [['low', 'Low'], ['medium', 'Medium'], ['high', 'High']]],
  ['aa', 'Anti-aliasing', [['off', 'Off'], ['msaa', 'On']]],
  ['effects', 'Effects quality', [['low', 'Low'], ['medium', 'Medium'], ['high', 'High'], ['ultra', 'Ultra']]],
];
export const SHADOWS = { off: { size: 0 }, low: { size: 1024, half: 34 }, high: { size: 2048, half: 46, soft: true }, ultra: { size: 4096, half: 58, soft: true } };
export const TEXTURES = { low: { detail: false, anisotropy: 1 }, medium: { detail: true, anisotropy: 4 }, high: { detail: true, anisotropy: 12 } };
// Focus blur in the menus and slow motion scenes, sparkling snow, extra fur
export const EFFECTS = { low: { dof: false, glints: false, drift: 0 }, medium: { dof: false, glints: true, drift: 0.5 }, high: { dof: true, glints: true, drift: 1 }, ultra: { dof: true, glints: true, drift: 1.5 } };
export const VIEW_METRES = 760; // times the view setting
export const PIXEL_RATIO = { low: 1, medium: 1.35, high: 1.75, ultra: 2 };

// The preset Auto starts with. It never picks Ultra.
export function guessQuality() {
  const mem = navigator.deviceMemory || 8, cores = navigator.hardwareConcurrency || 8;
  if (isTouchDevice()) return mem >= 6 && cores >= 8 ? 'medium' : 'low';
  return mem <= 4 || cores <= 4 ? 'medium' : 'high';
}
