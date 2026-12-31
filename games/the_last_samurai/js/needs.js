// What has to be downloaded before the main menu or a chapter can show, and what comes after that.
// Keep the menu's list short: the player waits for it. Names are explained in js/assets.js.
import { detail } from './config.js';

// The surfaces that each pack of the environment kit is dressed in.
const PACKS = {
  village: ['planks', 'beam', 'plaster', 'thatch', 'ishigaki', 'granite', 'washi', 'cloth', 'kawara', 'rope', 'iron', 'bark', 'lacquer', 'ash'],
  temple: ['ishigaki', 'granite', 'lacquer', 'plaster', 'beam', 'washi', 'planks', 'kawara', 'steel', 'rope', 'cloth', 'rock'],
  fortress: ['ishigaki', 'granite', 'plaster', 'planks', 'beam', 'iron', 'kawara', 'steel', 'cloth', 'lacquer', 'rope'],
  rocks: ['rock', 'steel', 'snow'],
  trees: ['bark'],
  props: ['planks', 'rope', 'iron', 'washi', 'bark', 'steel', 'beam', 'thatch', 'granite', 'cloth', 'lacquer', 'leather'],
};

// The surfaces that the characters are dressed in.
const DRESS = ['kozane', 'lacquer', 'steel', 'skin', 'brocade', 'cloth', 'washi', 'rope', 'leather', 'thatch', 'iron'];

// cast: who appears besides Hiroshi. packs: what stands in the chapter. ground: the terrain. first: the surfaces that cover most of the
// picture behind the main menu; the others arrive a moment later and are plain until then.
const LEVELS = [
  { cast: ['samurai', 'villager_elder', 'villager_woman'], packs: ['village', 'trees', 'rocks', 'props', 'temple', 'fortress'], ground: ['dirt', 'litter', 'rock'], first: ['dirt', 'litter', 'thatch', 'planks', 'plaster', 'beam'] },
  { cast: ['samurai', 'ninja', 'shadow_assassin'], packs: ['village', 'trees', 'rocks', 'props', 'temple'], ground: ['dirt', 'litter', 'grass', 'rock'], first: ['dirt', 'litter', 'grass', 'rock'] },
  { cast: ['samurai', 'ninja', 'heavy'], packs: ['temple', 'trees', 'rocks', 'props', 'village', 'fortress'], ground: ['pave', 'grass', 'rock'], first: ['pave', 'grass', 'kawara', 'lacquer', 'granite'] },
  { cast: ['samurai', 'ninja', 'heavy', 'iron_warlord'], packs: ['rocks', 'trees', 'props', 'temple', 'village', 'fortress'], ground: ['snow', 'rock'], first: ['snow', 'rock', 'bark'] },
  { cast: ['samurai', 'ninja', 'heavy', 'sumo'], packs: ['village', 'trees', 'rocks', 'props', 'fortress'], ground: ['dirt', 'grass', 'rock'], first: ['dirt', 'grass', 'thatch', 'planks'] },
  { cast: ['samurai', 'ninja', 'elite', 'crimson_blade'], packs: ['village', 'trees', 'rocks', 'props', 'temple', 'fortress'], ground: ['pave', 'gravel', 'rock'], first: ['pave', 'gravel', 'kawara', 'planks', 'plaster'] },
  { cast: ['samurai', 'ninja', 'heavy', 'elite'], packs: ['temple', 'trees', 'rocks', 'props', 'village', 'fortress'], ground: ['gravel', 'grass', 'rock'], first: ['gravel', 'grass', 'bark', 'lacquer', 'planks'] },
  { cast: ['samurai', 'ninja', 'heavy', 'sumo', 'elite', 'dragon_general'], packs: ['fortress', 'village', 'trees', 'rocks', 'props', 'temple'], ground: ['pave', 'ash', 'rock'], first: ['pave', 'ash', 'ishigaki', 'plaster', 'kawara'] },
  { cast: ['samurai', 'ninja', 'heavy', 'sumo', 'elite'], packs: ['rocks', 'trees', 'props', 'temple', 'village', 'fortress'], ground: ['dirt', 'litter', 'rock'], first: ['dirt', 'litter', 'rock'] },
  { cast: ['samurai', 'ninja', 'heavy', 'sumo', 'elite', 'lord_akuma'], packs: ['fortress', 'village', 'trees', 'rocks', 'props', 'temple'], ground: ['pave', 'ash', 'rock'], first: ['pave', 'ash', 'ishigaki', 'plaster', 'kawara'] },
];
const at = (index) => LEVELS[index - 1] || LEVELS[0];
const uniq = (list) => [...new Set(list)];
const surf = (names) => names.map((n) => `surf:${n}`);
const allSurfaces = (index) => uniq([...at(index).ground, ...at(index).packs.flatMap((p) => PACKS[p])]);

// The scene behind the main menu, seen from a distance: the light models are enough.
export const menuNeeds = (index) => ['img:foliage', 'img:fx_sim', 'img:fx_painted', ...at(index).packs.map((p) => `kit:${p}_low`), ...surf(at(index).first)];

// Everyone who appears in a chapter, and what they wear.
function castNeeds(index, settings) {
  const D = detail(settings), light = (high) => (high === 'high' ? '' : '_low');
  return ['anim:library', 'img:faces', `char:hiroshi${light(D.hero)}`, ...at(index).cast.map((c) => `char:${c}${light(D.models)}`), ...surf(DRESS)];
}

// The given characters with all they need, for tools/model-viewer.html.
export const castOf = (types, light) => ['anim:library', 'img:faces', ...types.flatMap((t) => (t === 'villager' ? ['villager_elder', 'villager_woman'] : [t])).map((t) => `char:${t}${light ? '_low' : ''}`), ...surf(DRESS)];

// Everything a chapter can't start without. Things out of the player's reach always use the light models.
export function levelNeeds(index, settings) {
  const packs = at(index).packs;
  return uniq([...menuNeeds(index), ...castNeeds(index, settings), ...surf(allSurfaces(index)), ...(detail(settings).models === 'high' ? packs.map((p) => `kit:${p}`) : [])]);
}

// Everything else, most useful first: what the menu's scene still misses, then the next chapters.
export function restOf(index, settings) {
  const order = [index, index + 1, ...LEVELS.map((_, i) => i + 1)].filter((i) => i <= LEVELS.length);
  return uniq([...surf(allSurfaces(index)), ...order.flatMap((i) => levelNeeds(i, settings))]);
}
