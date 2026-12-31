// What each graphics preset draws. The models, textures and water read their values from here.
//   surface   size of the tiled surface detail (weave, rubber, vinyl, carbon) in pixels, 0 = off
//   coat      clear lacquer on the paint, which reflects the sky a second time
//   skin      warm light in the shaded side of skin
//   atlas     size of the player's painted textures: 1 = 2048 x 1024
//   atlasFar  the same for the other riders
//   lodSki    distance in metres after which other riders switch to their light models (0 = always)
//   waterGrid   cells across the sea's mesh
//   waterTex    size of the ripple and foam textures in pixels
//   waterDetail per-pixel waves, fine ripples, light on the seabed and raindrop rings
//   reflect     islands, boats and riders mirrored in the water: resolution as a share of the screen
//   worldTex    size of the ground, rock and wood textures in pixels
//   relief      their bumps: grain, cracks, boards
//   lodTree     distance in metres after which trees switch to light models
//   plantReach  distance in metres after which grass and bushes are not drawn
//   plants      share of the grass and bushes that is planted
export const GFX = {
  low: { surface: 0, coat: 0, skin: 0, atlas: 0.5, atlasFar: 0.25, lodSki: 0, anisotropy: 2, waterGrid: 120, waterTex: 256, waterDetail: 0, reflect: 0, worldTex: 128, relief: 0, lodTree: 25, plantReach: 60, plants: 0.3 },
  medium: { surface: 256, coat: 0, skin: 1, atlas: 1, atlasFar: 0.5, lodSki: 14, anisotropy: 4, waterGrid: 180, waterTex: 256, waterDetail: 1, reflect: 0, worldTex: 256, relief: 1, lodTree: 55, plantReach: 110, plants: 0.6 },
  high: { surface: 512, coat: 1, skin: 1, atlas: 1, atlasFar: 0.5, lodSki: 28, anisotropy: 8, waterGrid: 250, waterTex: 512, waterDetail: 1, reflect: 0.5, worldTex: 512, relief: 1, lodTree: 110, plantReach: 190, plants: 1 },
};

let current = 'high';
const listeners = new Set();
export const gfx = () => GFX[current];
export function setGfx(q) {
  if (!GFX[q] || q === current) return;
  current = q;
  for (const fn of listeners) fn(GFX[q]);
}
export const onGfx = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };
