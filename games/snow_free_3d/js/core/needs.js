// Which files each step waits for. A new model or picture goes into the step that uses it, not into the
// menu by default: the Start Game button waits for the menu's list.
const DETAIL = ['snow_ripple', 'rock_nr', 'bark_nr', 'rider_normal']; // surface relief, left out with Texture quality on Low
const RIDE_DETAIL = ['planks_nr', 'ice_nr', 'bigfoot_normal'];

export const menuNeeds = (gfx) => [
  'rider', 'board', 'trees', 'rocks', 'mountain_1', 'mountain_2', 'mountain_3',
  'snow_fine', 'foliage', 'impostors', 'mountains', 'rock_color', 'bark_color', 'rider_color', 'rider_arm',
  ...(gfx.textures === 'low' ? [] : DETAIL),
];
export const rideNeeds = (gfx) => [
  'ramps', 'props', 'puffs', 'planks_color', 'ice_color', 'bigfoot', 'bigfoot_color', 'bigfoot_arm', 'bigfoot_fur',
  ...(gfx.textures === 'low' ? [] : RIDE_DETAIL), ...(gfx.effects === 'low' ? [] : ['burst']),
];
