/*
 * Every room the generator can place. This file is plain data, so the generator and the
 * Node tests can use it without three.js. The code that builds each room is in src/rooms/,
 * registered under the same id.
 *
 *   cat      funny, spooky, ordinary, puzzle or structure
 *   w        rarity weight: 10 common, 5 uncommon, 2 rare, 1 very rare
 *   size     [width x, depth z, height] in meters
 *   slots    where doors may go: [wall, position along it, height]. The first slot is the
 *            entrance. N is -z, S is +z, W is -x, E is +x.
 *   max      the most doors this room can have
 *   child    { slot, template }: a hidden room that always hangs off this slot
 */
const four = (n = 0, s = 0, e = 0, w = 0) => [["S", s], ["N", n], ["E", e], ["W", w]];

export const TEMPLATES = {
  // ---------- structure ----------
  start: { name: "Your Desk", cat: "structure", size: [20, 16, 2.5], slots: [["N", 6], ["E", 4], ["S", -6], ["W", -4]], max: 4 },
  hall_long: { name: "Corridor", cat: "structure", hall: 5, size: [3.2, 20, 2.7], slots: [["S", 0], ["N", 0], ["W", -6.5], ["E", -4], ["W", 0], ["E", 2.5], ["W", 6.5], ["E", 8]], max: 8 },
  hall_short: { name: "Corridor", cat: "structure", hall: 3, size: [3.2, 13, 2.7], slots: [["S", 0], ["N", 0], ["W", -3.5], ["E", -1], ["W", 2.5], ["E", 4.6]], max: 6 },
  hall_L: { name: "Corner Corridor", cat: "structure", hall: 4, size: [13, 13, 2.7], slots: [["S", -5], ["E", -5], ["W", 2.5], ["N", -1], ["W", -2.5], ["N", 3.5]], max: 6 },
  hall_T: { name: "T-Junction", cat: "structure", hall: 4, size: [16, 10, 2.7], slots: [["S", 0], ["W", -3.5], ["E", -3.5], ["N", -5], ["N", 0], ["N", 5]], max: 6 },
  hall_cross: { name: "Crossroads", cat: "structure", hall: 3, size: [13, 13, 2.7], slots: [["S", 0], ["N", 0], ["E", 0], ["W", 0]], max: 4 },
  hall_lobby: { name: "Elevator Lobby", cat: "structure", hall: 3, size: [10, 8, 3], slots: [["S", 0], ["N", -3], ["N", 0], ["N", 3], ["E", 1], ["W", 1]], max: 6 },
  stairs: { name: "Stairwell", cat: "structure", size: [3.4, 9, 6], slots: [["S", 0], ["N", 0, 3]], max: 2 },
  elevator: { name: "Elevator", cat: "structure", size: [2.4, 2.4, 2.5], slots: [["S", 0]], max: 1 },
  arcade: { name: "Gaby's Arcade", cat: "structure", size: [24, 18, 5], slots: [["S", 0]], max: 1 },
  hidden_floor: { name: "Floor 13½", cat: "structure", size: [11, 11, 3.2], slots: [["S", 0]], max: 1 },

  // ---------- category 1: funny and ridiculous ----------
  copy_room: { name: "The Infinite Copy Room", cat: "funny", w: 10, size: [9, 9, 2.8], slots: four(), max: 3 },
  poop_room: { name: "The Poop Emoji Room", cat: "funny", w: 5, size: [9, 9, 3.4], slots: four(), max: 3 },
  underwear_meeting: { name: "The Underwear Meeting", cat: "funny", w: 5, size: [11, 8.5, 2.9], slots: [["S", -3.5], ["E", 2.5], ["W", 2.5]], max: 3 },
  fart_chamber: { name: "The Toxic Fart Chamber", cat: "funny", w: 10, size: [9, 9, 3], slots: four(), max: 3 },
  duck_factory: { name: "The Rubber Duck Factory", cat: "funny", w: 5, size: [13, 12, 4], slots: four(), max: 3 },
  tiny_boss: { name: "The Tiny Boss", cat: "funny", w: 5, size: [9, 10, 3.4], slots: [["S", 0], ["E", 3], ["W", 3]], max: 3 },
  banana_room: { name: "The Banana Peel Disaster", cat: "funny", w: 10, size: [11, 9, 2.8], slots: four(), max: 4 },
  giant_sandwich: { name: "The Giant Sandwich Room", cat: "funny", w: 2, size: [11, 11, 3.8], slots: four(), max: 3 },
  sleeping_employees: { name: "The Sleeping Employees", cat: "funny", w: 10, size: [12, 10, 2.8], slots: four(), max: 3 },
  office_gym: { name: "The Office Gym", cat: "funny", w: 5, size: [14, 10, 3.6], slots: [["S", 0], ["E", 2], ["W", 2]], max: 3 },
  ball_pit: { name: "The Ball Pit Office", cat: "funny", w: 5, size: [10, 10, 3.2], slots: four(), max: 3 },
  bathroom_doom: { name: "The Bathroom of Doom", cat: "funny", w: 10, size: [10, 8.5, 2.8], slots: [["S", 0], ["E", 2.4], ["W", 2.4]], max: 2 },
  plane_war: { name: "The Paper Airplane War", cat: "funny", w: 10, size: [14, 10, 3], slots: four(), max: 4 },
  chair_racing: { name: "The Chair Racing Arena", cat: "funny", w: 5, size: [14, 12, 3.4], slots: four(), max: 3 },
  poster_room: { name: "The Motivational Poster Room", cat: "funny", w: 10, size: [7, 13, 3], slots: [["S", 0], ["N", 0]], max: 2 },
  penguin_meeting: { name: "The Penguin Board Meeting", cat: "funny", w: 5, size: [11, 8.5, 2.9], slots: [["S", -3.5], ["E", 2.5], ["W", 2.5]], max: 3 },
  coffee_flood: { name: "The Coffee Flood", cat: "funny", w: 5, size: [11, 10, 3.6], slots: [["S", 0], ["E", 2], ["W", 2]], max: 3 },
  dino_department: { name: "The Dinosaur Department", cat: "funny", w: 5, size: [13, 11, 3], slots: four(), max: 3 },
  disco_office: { name: "The Disco Office", cat: "funny", w: 5, size: [11, 11, 3.6], slots: four(), max: 4 },
  birthday: { name: "The Surprise Birthday Room", cat: "funny", w: 5, size: [11, 11, 3.4], slots: four(), max: 3 },
  inflatable_room: { name: "The Inflatable Room", cat: "funny", w: 5, size: [11, 11, 5], slots: four(), max: 4 },
  hamster_accountant: { name: "The Hamster Accountant", cat: "funny", w: 2, size: [8, 9, 3], slots: [["S", 0], ["E", 2.5], ["W", 2.5]], max: 2 },
  balloon_room: { name: "The Balloon Explosion Room", cat: "funny", w: 10, size: [9, 9, 3.2], slots: four(), max: 4 },
  chicken_department: { name: "The Chicken Department", cat: "funny", w: 5, size: [12, 10, 2.9], slots: four(), max: 4 },
  paper_tornado: { name: "The Paper Tornado", cat: "funny", w: 5, size: [11, 12, 4.4], slots: [["S", 0], ["E", 1], ["W", 1]], max: 3 },
  talking_computer: { name: "The Talking Computer", cat: "funny", w: 5, size: [7, 8, 2.8], slots: [["S", 0], ["E", 2], ["W", 2]], max: 3 },
  office_cameo: { name: "The Office Cameo", cat: "funny", w: 5, size: [26, 16, 2.8], slots: [["S", -4.5], ["W", -6], ["E", 4], ["N", 3.6]], max: 4 },
  smaller_room: { name: "The Ever-Smaller Room", cat: "funny", w: 5, size: [9, 22, 3.6], slots: [["S", 0], ["E", 7.6], ["W", 7.6]], max: 3 },
  mirror_maze: { name: "The Mirror Maze", cat: "funny", w: 5, size: [11.2, 11.2, 2.8], slots: four(), max: 4 },
  rainbow_room: { name: "The Rainbow Room", cat: "funny", w: 5, size: [12, 12, 4], slots: four(), max: 4 },
  bunny_room: { name: "The Bunny Room", cat: "funny", w: 5, size: [11, 11, 3], slots: four(), max: 4 },
  fire_room: { name: "The Fire Room", cat: "funny", w: 5, size: [11, 10, 3.2], slots: four(), max: 4 },
  cheese_room: { name: "The Cheese Room", cat: "funny", w: 5, size: [13, 13, 4], slots: four(), max: 4 },
  blocky_room: { name: "The Blocky Room", cat: "funny", w: 5, size: [13, 13, 5], slots: four(), max: 4 },
  brick_room: { name: "The Toy Brick Room", cat: "funny", w: 5, size: [12.8, 12.8, 4.8], slots: four(), max: 4 },
  roach_room: { name: "The Roach Room", cat: "funny", w: 5, size: [13, 13, 4], slots: four(), max: 4 },

  // ---------- category 2: spooky ----------
  endless_hallway: { name: "The Endless Hallway", cat: "spooky", w: 10, size: [3.2, 36, 2.6], slots: [["S", 0], ["N", 0]], max: 2 },
  ghost_secretary: { name: "The Ghost Secretary", cat: "spooky", w: 10, size: [10, 9, 2.9], slots: [["S", 0], ["E", 2], ["W", 2]], max: 3 },
  mannequin_office: { name: "The Mannequin Office", cat: "spooky", w: 10, size: [12, 11, 2.8], slots: four(), max: 3 },
  impossible_elevator: { name: "The Elevator That Shouldn't Exist", cat: "spooky", w: 2, size: [8, 8, 2.9], slots: [["S", 0], ["E", 1.5], ["W", 1.5]], max: 3, child: { slot: ["N", 0], template: "hidden_floor" } },
  shadow_room: { name: "The Shadow Room", cat: "spooky", w: 5, size: [11, 11, 3.6], slots: four(), max: 4 },
  clock_room: { name: "The Clock Room", cat: "spooky", w: 5, size: [9, 10, 4.4], slots: [["S", 0], ["E", 2.5], ["W", 2.5]], max: 3 },
  watching_computer: { name: "The Computer That Watches You", cat: "spooky", w: 5, size: [9, 9, 2.8], slots: [["S", 0], ["E", 2.6], ["W", 2.6]], max: 3 },
  moving_boxes: { name: "The Moving Boxes", cat: "spooky", w: 10, size: [12, 12, 3.4], slots: four(), max: 4 },
  spider_department: { name: "The Spider Department", cat: "spooky", w: 5, size: [12, 11, 3.6], slots: four(), max: 3 },
  refrigerator_room: { name: "The Refrigerator Room", cat: "spooky", w: 2, size: [8, 8, 2.8], slots: [["S", 0], ["E", 2], ["W", 2]], max: 3 },
  floating_furniture: { name: "The Floating Furniture Room", cat: "spooky", w: 5, size: [11, 11, 4.4], slots: four(), max: 4 },
  watching_portraits: { name: "The Watching Portraits", cat: "spooky", w: 10, size: [6, 14, 3.3], slots: [["S", 0], ["N", 0]], max: 2 },
  mirror_room: { name: "The Mirror Room", cat: "spooky", w: 5, size: [9, 14, 3], slots: [["S", 0], ["E", 4], ["W", 4]], max: 3 },
  lockdown: { name: "The Emergency Lockdown", cat: "spooky", w: 10, size: [10, 9, 2.8], slots: four(), max: 4 },
  toy_department: { name: "The Toy Department", cat: "spooky", w: 5, size: [11, 10, 2.9], slots: four(), max: 3 },
  fog_room: { name: "The Fog Room", cat: "spooky", w: 10, size: [14, 14, 3.4], slots: four(), max: 4 },
  ringing_phone: { name: "The Ringing Telephone", cat: "spooky", w: 10, size: [7.5, 7.5, 2.8], slots: four(0, 0, 0, 0), max: 2 },
  filing_maze: { name: "The Endless Filing Cabinets", cat: "spooky", w: 5, size: [14, 13, 2.8], slots: four(), max: 3 },
  under_desk_monster: { name: "The Monster Under the Desk", cat: "spooky", w: 10, size: [11, 9, 2.7], slots: four(), max: 3 },
  elevator_ghost: { name: "The Elevator Ghost", cat: "spooky", w: 5, size: [8, 8, 2.9], slots: [["S", 0], ["E", 1.5], ["W", 1.5]], max: 3 },
  ventilation: { name: "The Ventilation Room", cat: "spooky", w: 10, size: [10, 10, 3], slots: four(), max: 4 },
  red_door: { name: "The Red Door", cat: "spooky", w: 2, size: [11, 11, 3.4], slots: four(), max: 3 },
  empty_office: { name: "The Empty Office", cat: "spooky", w: 10, size: [10, 9, 2.8], slots: four(), max: 4 },
  janitor: { name: "The Haunted Janitor", cat: "spooky", w: 5, size: [5, 16, 2.8], slots: [["S", 0], ["N", 0]], max: 2 },
  boss_office: { name: "The Boss's Office", cat: "spooky", w: 1, size: [12, 12, 4.6], slots: [["S", 0], ["E", 3.5], ["W", 3.5]], max: 2 },

  // ---------- ordinary rooms ----------
  lone_chair: { name: "A Chair", cat: "ordinary", w: 10, size: [6, 6.5, 2.7], slots: four(), max: 2 },
  desk_only: { name: "A Desk", cat: "ordinary", w: 8, size: [6.5, 7, 2.7], slots: four(), max: 3 },
  poster_only: { name: "A Poster", cat: "ordinary", w: 8, size: [6, 6, 2.7], slots: [["S", 0], ["E", 0], ["W", 0]], max: 3 },
  nothing: { name: "Nothing", cat: "ordinary", w: 6, size: [5, 5, 2.6], slots: four(), max: 4 },
  sign_room: { name: "A Sign", cat: "ordinary", w: 7, size: [5.5, 6.5, 2.7], slots: four(), max: 3 },
  storage: { name: "Storage", cat: "ordinary", w: 8, size: [7, 8, 2.7], slots: four(), max: 2 },
  utility: { name: "Utility Room", cat: "ordinary", w: 6, size: [8, 8, 3.2], slots: four(), max: 3 },
  break_room: { name: "Break Room", cat: "ordinary", w: 8, size: [9, 8, 2.8], slots: [["S", 0], ["E", 1.5], ["W", 1.5]], max: 3 },

  // ---------- puzzle rooms, placed only when a lock needs them ----------
  puzzle_computers: { name: "Legacy Systems", cat: "puzzle", size: [9, 8, 2.8], slots: [["S", 0], ["E", 2], ["W", 2]], max: 2 },
};

export const idsOf = (cat) => Object.keys(TEMPLATES).filter((id) => TEMPLATES[id].cat === cat);
export const HALLS = Object.keys(TEMPLATES).filter((id) => TEMPLATES[id].hall);
