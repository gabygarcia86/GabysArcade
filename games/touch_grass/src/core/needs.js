// Which files belong to which step. A new file goes into the step that uses it, not into the menu by default.
import { DETAIL } from '../config.js';
import { PART_SLOTS } from '../player/RobotCustomization.js';

const robot = (gfx) => (DETAIL[gfx.detail].robot === 'light' ? 'robot_light' : 'robot');
const parts = (gfx) => (DETAIL[gfx.detail].robot === 'light' ? 'parts_light' : 'parts');
const inFirstFile = (slot, id) => id === 'none' || id === (slot === 'back' ? 'pack' : 'scout');
const wearsExtras = (look) => PART_SLOTS.some((s) => !inFirstFile(s, look[s]));

// The main menu shows the robot in the grass. The other parts are only needed when the player wears one.
export const menuNeeds = (gfx, look) => [robot(gfx), 'decals', ...(wearsExtras(look) ? [parts(gfx)] : [])];
export const playNeeds = (gfx, look) => [...menuNeeds(gfx, look), 'props', 'particles', 'insects', 'insect_skin'];
export const zenNeeds = (gfx, look) => [...playNeeds(gfx, look), 'ufo'];
// The robot's gags in the main menu. Nothing waits for these: gags that need a toy join in when it has arrived.
export const gagNeeds = ['toys', 'particles'];
export const customizeNeeds = (gfx, look) => [...menuNeeds(gfx, look), parts(gfx)];
