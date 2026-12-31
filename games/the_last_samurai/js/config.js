// Graphics presets. Every effect reads its value from here (through the saved settings), so there are
// no "is this a phone" checks anywhere else. Auto is a choice of preset, not a preset of its own.
import { isTouchDevice } from './utils.js';

// The settings that a preset sets, and the player can then change one by one.
// volumetric: simple is see-through light cones in the scene, full adds rays drawn over the picture.
export const PRESETS = {
  low: { shadows: 'off', reflections: false, volumetric: 'off', bloom: false, ao: false, particles: 0.45, foliage: 0.4, drawDistance: 0.6, resolution: 0.75, post: false },
  medium: { shadows: 'low', reflections: false, volumetric: 'simple', bloom: true, ao: false, particles: 0.75, foliage: 0.7, drawDistance: 0.85, resolution: 0.85, post: true },
  high: { shadows: 'high', reflections: true, volumetric: 'full', bloom: true, ao: true, particles: 1.05, foliage: 1, drawDistance: 1.1, resolution: 1, post: true },
  ultra: { shadows: 'ultra', reflections: true, volumetric: 'full', bloom: true, ao: true, particles: 1.4, foliage: 1.4, drawDistance: 1.4, resolution: 1, post: true },
};
export const PRESET_ORDER = ['low', 'medium', 'high', 'ultra'];

// What comes with the preset itself. Changing these means building the level again, so a new choice
// takes full effect in the next chapter.
export const DETAIL = {
  low: { models: 'low', hero: 'low', texture: 256, normals: false, anisotropy: 1, terrain: 2.4, lights: 2, samples: 0, sky: 3, softShadows: false, cover: 0.35 },
  medium: { models: 'low', hero: 'high', texture: 512, normals: true, anisotropy: 2, terrain: 1.6, lights: 3, samples: 0, sky: 4, softShadows: false, cover: 0.6 },
  high: { models: 'high', hero: 'high', texture: 512, normals: true, anisotropy: 8, terrain: 1, lights: 4, samples: 4, sky: 5, softShadows: true, cover: 1 },
  ultra: { models: 'high', hero: 'high', texture: 1024, normals: true, anisotropy: 16, terrain: 0.8, lights: 6, samples: 4, sky: 6, softShadows: true, cover: 1.4 },
};
export const SHADOW_SIZE = { off: 0, low: 1024, medium: 1536, high: 2048, ultra: 4096 };

// The preset Auto starts with. It never picks Ultra.
export function guessQuality() {
  const mem = navigator.deviceMemory || 8, cores = navigator.hardwareConcurrency || 8;
  if (isTouchDevice()) return mem >= 6 && cores >= 8 ? 'medium' : 'low';
  return mem <= 4 || cores <= 4 ? 'medium' : 'high';
}
// The preset in use: the player's own choice, or what Auto settled on.
export const activePreset = (settings) => (settings.quality === 'auto' ? settings.auto || guessQuality() : settings.quality in DETAIL ? settings.quality : 'medium');
export const detail = (settings) => DETAIL[activePreset(settings)];
