// Everything the player can change about the robot, what it costs, and the rules for buying and wearing it.
// No drawing here: Robot.js builds what `look` describes. Points are the only currency.

const part = (id, name, price, note = '') => ({ id, name, price, note });
const paint = (id, name, color, price) => ({ id, name, color, price });

// Colors for the body. The first one of every list is what the robot wears at the start.
const BODY = [
  paint('white', 'Cloud white', '#e9ebee', 0), paint('graphite', 'Graphite', '#2a2f38', 0), paint('silver', 'Silver', '#aeb6bf', 100), paint('sand', 'Sand', '#d8c4a0', 150),
  paint('meadow', 'Meadow', '#5fae3a', 200), paint('mint', 'Mint', '#93dcbc', 200), paint('sky', 'Sky', '#68aee6', 200), paint('navy', 'Navy', '#1f3c78', 200),
  paint('coral', 'Coral', '#ee6f57', 250), paint('red', 'Racing red', '#c3202c', 250), paint('sun', 'Sunflower', '#f4b928', 250), paint('orange', 'Tangerine', '#ec7a1c', 250),
  paint('lilac', 'Lilac', '#ab92e0', 300), paint('violet', 'Violet', '#6334b0', 300), paint('pink', 'Blossom', '#f09abc', 300), paint('teal', 'Lagoon', '#128a8c', 300),
  paint('moss', 'Moss', '#46562a', 350), paint('copper', 'Copper', '#b2683c', 500), paint('gold', 'Gold', '#d8a338', 900), paint('black', 'Midnight', '#0d0f14', 400),
];
const LIGHT = [
  paint('blue', 'Ion blue', '#35b4ff', 0), paint('green', 'Grass green', '#5cff5a', 0), paint('white', 'Starlight', '#eaf4ff', 100), paint('mint', 'Mint', '#4dffc4', 150),
  paint('amber', 'Amber', '#ffae2e', 200), paint('red', 'Ember', '#ff4536', 200), paint('pink', 'Neon pink', '#ff58c4', 250), paint('violet', 'Ultraviolet', '#9a5cff', 250), paint('lime', 'Lime', '#c8ff36', 250), paint('gold', 'Sunbeam', '#ffdc5e', 400),
];
const first = (list, id) => [list.find((c) => c.id === id), ...list.filter((c) => c.id !== id)].map((c, i) => (i ? c : { ...c, price: 0 }));

export const SLOTS = {
  head: { group: 'Parts', name: 'Head', items: [part('scout', 'Scout', 0, 'Helmet with a V-shaped brow'), part('bubble', 'Bubble', 900, 'A wide view of everything'), part('cub', 'Cub', 1200, 'Round ears, big cheeks'), part('knight', 'Knight', 1600, 'A crest and a narrow visor')] },
  torso: { group: 'Parts', name: 'Torso', items: [part('scout', 'Scout', 0), part('barrel', 'Barrel', 800), part('core', 'Open core', 1300, 'Shows the reactor'), part('vanguard', 'Vanguard', 1700)] },
  arms: { group: 'Parts', name: 'Arms', items: [part('scout', 'Scout', 0), part('tubes', 'Flex tubes', 700), part('guard', 'Guards', 1100), part('fins', 'Fins', 1400)] },
  hands: { group: 'Parts', name: 'Hands', items: [part('scout', 'Scout', 0), part('mitts', 'Soft mitts', 600, 'Padded for gentle touching'), part('fine', 'Precision', 1000, 'Slim, glowing fingertips')] },
  legs: { group: 'Parts', name: 'Legs', items: [part('scout', 'Scout', 0), part('strider', 'Strider', 1100), part('titan', 'Titan', 1500)] },
  feet: { group: 'Parts', name: 'Feet', items: [part('scout', 'Scout', 0), part('round', 'Rounders', 600), part('hover', 'Hover soles', 1800)] },

  shell: { group: 'Colors', name: 'Main color', paint: true, items: first(BODY, 'white') },
  trim: { group: 'Colors', name: 'Second color', paint: true, items: first(BODY, 'graphite') },
  accent: { group: 'Colors', name: 'Accent', paint: true, items: first(BODY, 'silver') },
  eyeColor: { group: 'Colors', name: 'Eye color', paint: true, light: true, items: first(LIGHT, 'blue') },
  glow: { group: 'Colors', name: 'Lights', paint: true, light: true, items: first(LIGHT, 'blue') },

  finish: { group: 'Finish', name: 'Material', items: [part('standard', 'Standard metal', 0, 'Satin paint on metal'), part('matte', 'Matte', 500, 'Soft and dull'), part('gloss', 'Glossy', 700, 'Fresh from the car wash'), part('brushed', 'Brushed metal', 1200, 'Fine lines that catch the light'), part('chrome', 'Dark chrome', 2500, 'A mirror for the sky'), part('aurora', 'Aurora', 4000, 'Changes color as you walk around it'), part('nano', 'Nano weave', 5000, 'Glowing lines run over the armor')] },

  eyes: { group: 'Face', name: 'Eyes', items: [part('scout', 'Scout', 0, 'Bright and determined'), part('pill', 'Friendly', 300), part('round', 'Round', 400), part('ring', 'Rings', 600), part('bar', 'Scanner', 800), part('pixel', 'Pixel', 900), part('star', 'Starry', 1500)] },
  visor: { group: 'Face', name: 'Visor', items: [part('black', 'Black glass', 0), part('mirror', 'Mirror', 700), part('gold', 'Gold film', 1100), part('smoke', 'Blue smoke', 500), part('hud', 'Data grid', 1400)] },
  lights: { group: 'Face', name: 'Light show', items: [part('steady', 'Steady', 0), part('breathe', 'Breathing', 300), part('chase', 'Runner', 700), part('beat', 'Heartbeat', 700), part('rainbow', 'Rainbow', 2000)] },

  antenna: { group: 'Extras', name: 'Antennas', items: [part('scout', 'Scout', 0), part('none', 'None', 0), part('ball', 'Bobbles', 300), part('bunny', 'Bunny ears', 900), part('dish', 'Dishes', 700)] },
  back: { group: 'Extras', name: 'On the back', items: [part('pack', 'Power pack', 0), part('none', 'None', 0), part('jets', 'Jets', 1300), part('leaf', 'Leaf cape', 1000), part('wings', 'Wings', 2200)] },
  hat: { group: 'Extras', name: 'On the head', items: [part('none', 'Nothing', 0), part('sprout', 'Sprout', 500, 'It just grew there'), part('flowers', 'Flower crown', 1200), part('phones', 'Headphones', 800), part('propeller', 'Propeller', 1500, 'Spins when you run'), part('halo', 'Halo', 3000)] },
};
export const GROUPS = ['Parts', 'Colors', 'Finish', 'Face', 'Extras'];
export const DEFAULT_LOOK = Object.fromEntries(Object.entries(SLOTS).map(([slot, s]) => [slot, s.items[0].id]));
export const itemOf = (slot, id) => SLOTS[slot]?.items.find((i) => i.id === id) || null;
// The models a look needs from the second file, which is only fetched when something in it is worn or tried on
export const PART_SLOTS = ['head', 'torso', 'arms', 'hands', 'legs', 'feet', 'antenna', 'back', 'hat'];
export const partName = (slot, id) => (id === 'none' ? null : `${slot}_${id}`);

export class Wardrobe {
  constructor(save) { this.save = save; }
  get look() { return this.save.data.robot.look; }
  owns(slot, id) { return itemOf(slot, id)?.price === 0 || this.save.data.robot.owned.includes(`${slot}:${id}`); }
  // Returns '' when it worked, or what is wrong
  buy(slot, id) {
    const item = itemOf(slot, id);
    if (!item) return 'This item does not exist.';
    if (this.owns(slot, id)) return '';
    if (this.save.data.points < item.price) return `You need ${(item.price - this.save.data.points).toLocaleString('en-US')} more points.`;
    this.save.data.points -= item.price;
    this.save.data.robot.owned.push(`${slot}:${id}`);
    this.save.data.robot.look[slot] = id;
    this.save.write();
    return '';
  }
  equip(slot, id) {
    if (!this.owns(slot, id)) return false;
    this.look[slot] = id;
    this.save.write();
    return true;
  }
}
