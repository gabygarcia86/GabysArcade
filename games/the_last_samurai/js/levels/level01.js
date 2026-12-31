// Level 1: The Fallen Village. Night, fire and smoke. The tutorial: basic cuts, blocking,
// dodging, targeting, breakable crates and barrels, health pickups. Ends at the village gate.
import { valley, palette, polyline, S, patrol } from './common.js';

// Every house in the village burns; this scales the flames on them.
const HOUSE_FIRE = 1.6;
const MAIN = [[0, -6, 4], [0, 18, 3.5], [4, 42, 0.5], [5, 66, 0], [-4, 92, 0], [-6, 118, 0], [2, 146, 0], [9, 170, 0], [10, 190, 0], [11, 210, 0]];

export default {
  id: 1,
  key: 'fallen_village',
  name: 'The Fallen Village',
  chapter: 'Chapter One',
  kanji: '落村',
  surface: 'dirt',
  par: 360,
  music: 'level1',
  ambience: ['fire', 'wind'],
  menuFocus: [-6, 0, 118],
  atmosphere: {
    glowBoost: 1.3,
    sky: { top: 0x0a1226, horizon: 0x7a3418, bottom: 0x1c100c, sunDir: [-0.5, 0.42, -0.6], sunColor: 0xe8d8c8, sunSize: 0.012, moon: true, stars: 0.8, clouds: 0.5, cloudColor: 0x4a3a3e },
    haze: { sun: 0.12, falloff: 0.3, density: 0.006 },
    rays: 0.3,
    fog: { color: 0x3e2622, density: 0.013 },
    hemi: { sky: 0x7088bc, ground: 0x6a3c24, intensity: 1.75 },
    sun: { color: 0xa8c0f0, intensity: 1.7 },
    ambient: 0.2,
    exposure: 1.45, rim: 1.4,
    envIntensity: 0.45,
    bloom: { strength: 0.55, threshold: 0.9, radius: 0.45 },
    grade: { tint: [1.03, 0.98, 0.96], saturation: 1.05, contrast: 1.06, vignette: 0.36, shadows: [0.0, 0.008, 0.026], lights: [0.02, 0.006, -0.014] },
    mountains: { tint: 0x1a0c0a, layers: [{ r: 380, h: [40, 90], color: 0x0c0809, mix: 0.25 }, { r: 560, h: [70, 150], color: 0x100a0c, mix: 0.45 }] },
    weather: { embers: 1, ash: 0.6, mist: { color: 0x3a2620, opacity: 0.14, size: 14, count: 50 }, wind: [0.8, 0.3], gusts: 0.6 },
    smokeColor: 0x1c1816,
  },
  groundColor: palette({ path: 0x6a5440, path2: 0x56463a, edge: 0x3a3022, far: 0x2a2a1c, spread: 14 }),
  ground: { path: 'dirt', ground: 'litter', cliffColor: 0x4a423a },
  tufts: [{ cell: 'tuft', color: 0x3c3a22, tip: 0x5e5632, h: 0.5, n: 1400 }, { cell: 'grass', color: 0x34331e, tip: 0x5a5030, h: 0.8, n: 600 }],
  pebbles: { n: 260, color: 0x5a5048 },
  scrolls: 3,

  build(L) {
    const { world, r } = L;
    // ---- walkable layout
    L.path(MAIN, 7.5);
    L.area(2, 0, 9, 4);
    L.area(-6, 118, 14, 0);
    L.area(10, 182, 11, 0);
    L.path([[5, 66, 0], [-15, 75, 0]], 3.4, { blend: 4 });
    L.path([[2, 146, 0], [22, 152, 0]], 3.6, { blend: 4 });
    L.path([[-6, 118, 0], [-26, 130, 0]], 3.2, { blend: 4 });
    L.terrain(valley(world, { rise: 7, start: 6, width: 30, noise: 2.2 }));
    L.start(0, -2, 0);

    // ---- Hiroshi's house on the hill, still standing but alight
    L.prop('house', 12, 2, { rot: -Math.PI / 2, w: 7, d: 5.5, roof: 'thatch', burning: true, fireScale: HOUSE_FIRE, seed: 2 });
    L.smoke(12, 2, { height: 26, size: 5, count: 10, alpha: 0.55 });
    L.prop('stoneLantern', 6, 8, { lit: true });
    L.prop('pine', -9, -2, { seed: 3, size: 1.2 });
    L.prop('pine', 18, 12, { seed: 4 });
    // Training yard dummies to practise on.
    L.destructible('dummy', -3, 10);
    L.destructible('dummy', 3, 15);
    L.destructible('dummy', -2.5, 22);
    L.collectible('emblem', 8.5, -4, 1);

    // ---- Burning village street
    const pl = polyline(MAIN.map((p) => [p[0], p[1]]));
    const kinds = ['burning', 'intact', 'burning', 'collapsed', 'burning', 'intact', 'collapsed', 'burning'];
    let k = 0;
    for (let s = 46; s < pl.length - 34; s += 13) {
      for (const side of [-1, 1]) {
        const off = side * r.range(10, 12);
        const p = pl.at(s + r.range(-2, 2), off);
        if (!world.isWalkable(p.x, p.z, -3.5) && !world.isWalkable(p.x, p.z, -1)) {
          const kind = kinds[k++ % kinds.length];
          // `kind` now only picks standing or collapsed: every house burns. The lit roll stays so
          // the random sequence, and with it the rest of the layout, is unchanged.
          L.prop('house', p.x, p.z, { rot: p.face, w: r.range(5.5, 7), d: r.range(4.5, 5.5), roof: r() < 0.25 ? 'tile' : 'thatch', burning: true, fireScale: HOUSE_FIRE, collapsed: kind === 'collapsed', lit: kind === 'intact' && r() < 0.6, seed: r.int(1, 999) });
          L.smoke(p.x, p.z, { height: 26, size: 5, count: 10, alpha: 0.55 });
        }
      }
    }
    // Second row of rooftops for depth.
    for (let s = 50; s < pl.length - 30; s += 17) for (const side of [-1, 1]) {
      const p = pl.at(s, side * r.range(22, 28));
      const rot = p.face + r.range(-0.3, 0.3);
      r(); // was the roll for whether it burns; kept so the rest of the layout is unchanged
      L.prop('house', p.x, p.z, { rot, w: 6, d: 5, roof: 'thatch', burning: true, fireScale: HOUSE_FIRE, collapsed: r() < 0.2, seed: r.int(1, 999) });
    }
    // Burning trees and smoke on the hillsides.
    for (const [x, z] of [[-16, 40], [20, 58], [-20, 100], [24, 120], [-18, 160], [26, 176]]) {
      L.prop('bareTree', x, z, { burning: true, seed: r.int(1, 99), size: 1.2 });
      L.smoke(x, z, { y: world.height(x, z) + 3, height: 18, size: 3, count: 8 });
    }
    L.edges('pine', { spacing: 16, offset: [16, 30], chance: 0.5, opts: { leaf: 0x2a3a22 } });
    L.scatter('rock', [-40, 50, -10, 220], 30, { clear: 3 });
    L.scatter('tallGrassClump', [-30, 40, -10, 220], 60, { clear: 1, noCollide: true, color: 0x4a4a2a });

    // ---- Street props
    const lanterns = [[3.5, 30], [-3, 36], [8.5, 50], [1.5, 56], [9, 78], [-0.5, 84], [-10, 100], [0, 104], [-1, 132], [7, 140], [13.5, 160], [5, 165]];
    for (const [x, z] of lanterns) L.destructible('lantern', x, z);
    L.breakables([
      ['crate', 7, 46], ['barrel', 8, 47.5], ['crate', -1, 52], ['pot', -1.8, 53.5], ['pot', -0.5, 54.5],
      ['cart', -2, 70, 0.4], ['crate', 9, 74], ['barrel', 9.5, 72.5], ['pot', -6, 88], ['pot', -7, 89],
      ['crate', -13, 110], ['crate', -14.5, 111], ['barrel', -13, 126], ['pot', 4, 112], ['pot', 5, 113], ['barrel', 3, 124],
      ['crate', -4, 136], ['barrel', 6.5, 155], ['crate', 13, 158], ['cart', 4, 176, -0.5], ['barrel', 16, 186], ['crate', 3, 186],
    ]);
    L.prop('cart', 9, 96, { rot: 0.8, broken: true, burnt: true });
    L.prop('cart', -10, 132, { rot: -0.4, burning: true });
    L.prop('well', -6, 118);
    L.prop('debris', 3, 100, { seed: 5 });
    L.prop('debris', -12, 140, { seed: 6 });
    L.prop('haystack', 14, 104, { burning: true });
    L.prop('weaponsStuck', -1, 120, { seed: 3, count: 3 });

    // ---- Side alleys and secrets
    L.collectible('scroll', -15, 75, 1);
    L.breakables([['pot', -13, 73], ['crate', -12, 77]]);
    L.chest(22, 152, { treasureId: 1, rot: -Math.PI / 2 });
    L.prop('house', 25, 160, { rot: Math.PI, w: 5, d: 4, roof: 'thatch', burning: true, fireScale: HOUSE_FIRE, seed: 77 });
    L.smoke(25, 160, { height: 26, size: 5, count: 10, alpha: 0.55 });
    L.collectible('scroll', 19, 150.4, 2);
    L.collectible('scroll', -26, 130, 3);
    L.destructible('crate', -24, 132);

    // ---- The village gate
    L.prop('gatehouse', 10.5, 194, { w: 8, h: 5.5, doors: true, open: true });
    L.prop('castleWall', -6.5, 194, { len: 16, h: 2.2, stoneH: 1.2, plaster: 0xc8bca6 });
    L.prop('castleWall', 27.5, 194, { len: 16, h: 2.2, stoneH: 1.2, plaster: 0xc8bca6 });
    L.fire(4, 1.4, 196.5, 1.2);
    L.fire(17, 1.4, 196.5, 1.2);
    L.smoke(10, 196, { height: 20, size: 4 });
    L.exit(11, 208, 3.5, { cinematic: 'escape' });

    // Health to find while learning.
    L.item('health', 4, 98);
    L.item('health', 14, 172);

    // Villagers fleeing in the distance.
    L.villagers([
      { x: -22, z: 120, to: [-70, 200], seed: 1 }, { x: -24, z: 118, to: [-75, 205], seed: 2 }, { x: -21, z: 124, to: [-72, 210], seed: 3 },
      { x: 28, z: 90, to: [80, 150], seed: 4 }, { x: 30, z: 92, to: [85, 160], seed: 5 },
    ]);

    // ---- Encounters
    L.encounter({
      id: 'street', x: 5, z: 62, r: 14, lock: false, message: (g) => `Akuma clan samurai! ${g.controls.usingTouch ? 'Tap Attack' : g.controls.lastInput === 'gamepad' ? 'Press X' : 'Left Click'} to strike`,
      waves: [[patrol('samurai', [[3, 56], [7, 70]]), S('samurai', 2, 64, { yaw: Math.PI })]],
    });
    L.encounter({
      id: 'square', x: -6, z: 118, r: 13, lock: true, message: 'They have taken the village square!',
      waves: [
        [S('samurai', -10, 114), S('samurai', -2, 122), patrol('samurai', [[-8, 126], [-2, 112]])],
        [S('samurai', 2, 140, { spawn: 'run' }), S('samurai', -14, 104, { spawn: 'run' })],
      ],
    });
    L.encounter({
      id: 'gate', x: 10, z: 180, r: 11, lock: true, message: 'Fight your way to the gate!', clearMessage: 'The gate is clear. Escape!',
      waves: [
        [S('samurai', 6, 184), S('samurai', 14, 178), S('samurai', 10, 188)],
        [S('samurai', 9, 202, { spawn: 'run' }), S('samurai', 13, 203, { spawn: 'run' }), S('samurai', 0, 170, { spawn: 'run' })],
      ],
    });
  },

  // Opening flyover of the burning village.
  introShots: (level) => [
    { from: { pos: [-40, 40, 230], look: [0, 0, 120] }, to: { pos: [30, 30, 150], look: [0, 2, 100] }, dur: 6 },
    { from: { pos: [24, 12, 70], look: [-4, 2, 92] }, to: { pos: [-14, 8, 40], look: [4, 1, 60] }, dur: 5 },
    { from: { pos: [6, 7, -12], look: [0, 2, 20] }, to: { pos: [2, 3.2, -8], look: [0, 2, 10] }, dur: 4 },
  ],
};
