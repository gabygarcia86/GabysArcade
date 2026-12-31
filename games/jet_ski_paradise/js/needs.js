// What has to be downloaded before the main menu, a ride or a showroom can show, and what comes
// after that. Keep menuNeeds() short: the player waits for it.
import { SKI_IDS } from './assets.js';
import { gfx } from './gfx.js';
import { hairImage } from './rider.js';

const skin = (gender) => [`skin_${gender}_head`, `skin_${gender}_body`, `face_${gender}_masks`];
const WORLD = ['scenery', 'world_color', 'foliage', 'lava'];
const HAIR = ['hair_short_male', 'hair_short_female', 'hair_ponytail', 'hair_long', 'hair_strands'];
const SURFACES = ['deck_mat_normal', 'deck_mat_roughness', 'seat_vinyl_normal', 'seat_vinyl_roughness', 'neoprene_normal', 'jersey_normal', 'carbon_normal'];

const gender = (look) => (look.body === 'female' ? 'female' : 'male');
const paint = (look) => ['decals', 'eye', ...skin(gender(look)), hairImage(look)];

// Bumps and fabric. Low doesn't draw them, so it doesn't download them either.
export const detailNeeds = () => [...(gfx().relief ? ['world_relief'] : []), ...(gfx().surface ? SURFACES : [])];

// The menu shows one rider from a distance, so their light models are enough.
export const menuNeeds = ({ skiId, look }) => [...WORLD, `ski_${skiId}_light`, `rider_${gender(look)}_light`, ...paint(look)];

// The player's own ski and rider, up close.
export const showroomNeeds = (skiId, look) => [`ski_${skiId}`, `rider_${gender(look)}`, ...paint(look)];

// Includes the menu's models, which show again after the ride. skiIds: the rivals' skis. ghostSki: the ski of a time trial's ghost.
export function rideNeeds(loadout, { skiIds = [], ghostSki = null } = {}) {
  const list = [...menuNeeds(loadout), ...showroomNeeds(loadout.skiId, loadout.look), ...detailNeeds()];
  if (skiIds.length) {
    list.push('rider_male_light', 'rider_female_light', ...skin('male'), ...skin('female'), ...HAIR);
    for (const id of skiIds) list.push(`ski_${id}_light`);
    // Rivals that come close show their full models, except on Low.
    if (gfx().lodSki) list.push('rider_male', 'rider_female', ...skiIds.map((id) => `ski_${id}`));
  }
  if (ghostSki) list.push(`ski_${ghostSki}_light`);
  return [...new Set(list)];
}

// Everything else, most useful first: the player's own models, bumps, then rivals and the garage.
export const restOf = (loadout) => [...new Set([
  ...showroomNeeds(loadout.skiId, loadout.look), ...detailNeeds(), 'rider_male_light', 'rider_female_light',
  ...SKI_IDS.map((id) => `ski_${id}_light`), ...skin('male'), ...skin('female'), ...HAIR,
  'rider_male', 'rider_female', ...SKI_IDS.map((id) => `ski_${id}`),
])];
