// The 15 helmets. One model with different paint, and some with something on top (see addons.js).
const H = (id, name, cost, style, colors, seed = 1, o = {}) => ({ id, name, cost, style, colors, seed, rough: 0.32, metal: 0, trim: '#16181c', lens: '#ff8a2a', ...o });
export const HELMETS = [
  H('snow_white', 'Snow White', 0, 'plain', ['#f0f3f7', '#c9d2dd', '#23354f', '#d8232a'], 1, { lens: '#3aa0ff' }),
  H('stealth', 'Stealth', 0, 'plain', ['#1b1d21', '#33373e', '#5b636e', '#d8232a'], 2, { rough: 0.6, lens: '#ff6a1f' }),
  H('fire_line', 'Fire Line', 0, 'racer', ['#b3121b', '#e63a2e', '#ffffff', '#1a1a1d'], 3),
  H('glacier_cap', 'Glacier Cap', 3000, 'peaks', ['#0d4f8f', '#3fa7e0', '#dff3ff', '#ffffff'], 4, { lens: '#8ee6ff' }),
  H('checkmate', 'Checkmate', 5000, 'checker', ['#f3f3f0', '#15161a', '#e8c21c', '#d8232a'], 5, { lens: '#ffd21f' }),
  H('mohawk', 'Mohawk', 7500, 'racer', ['#17181d', '#2b2e36', '#8ef02c', '#8ef02c'], 6, { addon: 'mohawk', addonColor: '#8ef02c', lens: '#8ef02c' }),
  H('polar_bear', 'Polar Bear', 10000, 'bear', ['#f2f0ea', '#d9d4c8', '#1b1b1e', '#e78fa3'], 7, { addon: 'ears', addonColor: '#f2f0ea', addonInner: '#e78fa3', rough: 0.85 }),
  H('flame_top', 'Flame Top', 13000, 'flames', ['#141416', '#d63a08', '#ffa41c', '#fff0a8'], 8),
  H('kitty', 'Snow Leopard', 16000, 'spots', ['#dcdcdf', '#a8a8b0', '#26262b', '#f0b7c0'], 9, { addon: 'cat', addonColor: '#dcdcdf', addonInner: '#f0b7c0', rough: 0.8, lens: '#ffd23f' }),
  H('viking', 'Viking', 20000, 'plates', ['#7c838c', '#a9b1bb', '#8a5a2a', '#d8b25a'], 10, { addon: 'horns', addonColor: '#efe3c6', rough: 0.36, metal: 0.8 }),
  H('mirrorball', 'Mirror Ball', 25000, 'mirror', ['#c9d3de', '#ffffff', '#8fa3b8', '#6ad0ff'], 11, { rough: 0.10, metal: 1, lens: '#c06bff' }),
  H('carbon_x', 'Carbon X', 30000, 'carbon', ['#101114', '#272a30', '#ff3b2e', '#dfe8f3'], 12, { rough: 0.25 }),
  H('northern_lights', 'Northern Lights', 36000, 'aurora', ['#050a1c', '#19e08c', '#6a5cff', '#c9ffe9'], 13, { lens: '#5cffc4' }),
  H('unicorn', 'Unicorn', 42000, 'rainbow', ['#fff4fb', '#ff8ac6', '#8fd8ff', '#ffe27a'], 14, { addon: 'unicorn', addonColor: '#f7d774', lens: '#ff7fd0' }),
  H('king_of_snow', 'King of the Snow', 55000, 'plates', ['#d8a21b', '#ffe08a', '#7a1020', '#fff6d6'], 15, { addon: 'crown', addonColor: '#ffcf4a', rough: 0.22, metal: 1, lens: '#ff3b4e' }),
];
export const helmetOf = (id) => HELMETS.find((h) => h.id === id) || HELMETS[0];
