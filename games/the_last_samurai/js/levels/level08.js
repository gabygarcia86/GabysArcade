// Level 8: The Fortress of Ashes. A burning castle under storm clouds at dusk: stone walls,
// watchtowers with torches, giant gates and spiked barricades. A multi-stage infiltration:
// smash the outer barricade, clear the bailey to open the inner gate, break through to the keep.
// Boss: The Dragon General.
import { valley, palette, S, patrol, around } from './common.js';

const MAIN = [[0, -6, 0], [0, 26, 0], [0, 40, 0], [0, 72, 0], [-16, 84, 0], [-16, 100, 0], [-16, 118, 0], [-4, 136, 0], [0, 150, 0], [0, 158, 0], [0, 174, 4], [0, 182, 4], [0, 220, 4]];

export default {
  id: 8,
  key: 'fortress_of_ashes',
  name: 'The Fortress of Ashes',
  chapter: 'Chapter Eight',
  kanji: '灰城',
  surface: 'stone',
  par: 540,
  music: 'level8',
  ambience: ['fire', 'wind', 'storm'],
  bossName: 'The Dragon General',
  bossObjective: 'Climb to the keep',
  menuFocus: [0, 0, 56],
  atmosphere: {
    glowBoost: 1.4,
    sky: { top: 0x1e1e2e, horizon: 0xb4522c, bottom: 0x2a1814, sunDir: [0.6, 0.16, 0.7], sunColor: 0xff9a58, sunSize: 0.03, clouds: 0.85, cloudColor: 0x5a464a },
    haze: { sun: 0.35, falloff: 0.28, density: 0.007 },
    rays: 0.5,
    fog: { color: 0x5a3a34, density: 0.0125 },
    hemi: { sky: 0x7c84ac, ground: 0x4c3026, intensity: 1.9 },
    sun: { color: 0xffa876, intensity: 2.3 },
    ambient: 0.14,
    exposure: 1.3, rim: 1.4,
    envIntensity: 0.6,
    bloom: { strength: 0.65, threshold: 0.85, radius: 0.55 },
    grade: { tint: [1.03, 0.98, 0.95], saturation: 1.0, contrast: 1.1, vignette: 0.38, shadows: [-0.002, 0.004, 0.024], lights: [0.022, 0.006, -0.016] },
    mountains: { tint: 0x2a1a18, layers: [{ r: 380, h: [60, 130], color: 0x1a1214, mix: 0.4 }, { r: 560, h: [90, 190], color: 0x22181a, mix: 0.55 }] },
    weather: { embers: 1, ash: 0.9, mist: { color: 0x4a3a32, opacity: 0.14, size: 14, count: 50 }, lightning: true, lightningGap: 14, wind: [0.9, 0.4], gusts: 0.7 },
    smokeColor: 0x1a1614,
  },
  groundColor: palette({ path: 0x6a645a, path2: 0x5a554c, edge: 0x3a342c, far: 0x2e2a24, spread: 8, tiles: true }),
  ground: { path: 'pave', ground: 'ash', cliffColor: 0x4a443c },
  tufts: [{ cell: 'twig', color: 0x241c18, tip: 0x3a2c24, h: 0.6, n: 200 }, { cell: 'tuft', color: 0x3a3426, tip: 0x5c5038, h: 0.4, n: 500 }],
  pebbles: { n: 320, color: 0x4c463e },

  build(L) {
    const { world, r } = L;
    L.path(MAIN, 6.5, { surface: 'stone' });
    L.area(0, 56, 18, 0);
    L.area(-16, 118, 14, 0);
    L.area(0, 196, 18, 4);
    L.path([[0, 56, 0], [24, 50, 0]], 3.4, { blend: 3 });
    L.path([[-16, 118, 0], [-36, 124, 0]], 3.4, { blend: 3 });
    L.path([[0, 151, 0], [14, 147, 0]], 3.4, { blend: 3 }); // the last scroll, before the keep
    L.terrain(valley(world, { rise: 6, start: 6, width: 26, noise: 1.8 }));
    L.start(0, -4, 0);

    // Outer wall and gate with a spiked barricade in the opening.
    L.prop('gatehouse', 0, 30, { w: 8, h: 6, doors: true, open: true });
    for (const s of [-1, 1]) L.prop('castleWall', s * 18, 30, { len: 22, h: 3.4, stoneH: 3.4 });
    L.destructible('barricade', -2.1, 31.4, { hpMult: 1.2 });
    L.destructible('barricade', 2.1, 31.4, { hpMult: 1.2 });
    for (const [x, z] of [[-7, 24], [7, 24]]) L.prop('brazier', x, z);

    // Outer bailey walls and watchtowers.
    L.prop('castleWall', -21, 56, { len: 36, h: 3, stoneH: 3, rot: Math.PI / 2 });
    // The east wall has a breach (z 48.5 to 53.5) where the side path runs out to the hidden chest.
    L.prop('castleWall', 21, 43.25, { len: 10.5, h: 3, stoneH: 3, rot: Math.PI / 2 });
    L.prop('castleWall', 21, 63.75, { len: 20.5, h: 3, stoneH: 3, rot: Math.PI / 2 });
    L.prop('debris', 21.6, 48.2, { seed: 8, color: 0x6d685f, noCollide: true });
    L.prop('watchtower', -15, 44, { torch: true });
    L.prop('watchtower', 15, 68, { torch: true });
    L.prop('house', 10, 46, { rot: -Math.PI / 2, w: 6, d: 5, roof: 'tile', burning: true, seed: 81 });
    L.smoke(10, 46, { height: 28, size: 5 });
    L.prop('house', -10, 66, { rot: Math.PI / 2, w: 6, d: 5, roof: 'tile', burning: true, seed: 82 });
    L.smoke(-10, 66, { height: 28, size: 5 });
    for (const [x, z] of [[-6, 48], [6, 62], [0, 70]]) L.prop('banner', x, z, { color: 0x8c1420, mon: 0x111111 });

    // Inner gate opens once the bailey is cleared.
    L.prop('castleWall', -30, 92, { len: 22, h: 3.2, stoneH: 2.6 });
    L.prop('castleWall', -2, 92, { len: 22, h: 3.2, stoneH: 2.6 });
    L.prop('watchtower', -27, 86, { torch: true });
    L.gate('inner', -16, 92, 7, 0, { h: 5, color: 0x2a1a10, glow: 0xff5020 });

    // Inner bailey.
    L.prop('watchtower', -4, 112, { torch: true });
    L.prop('house', -30, 112, { rot: Math.PI / 2, w: 7, d: 5, roof: 'tile', burning: true, seed: 83 });
    L.smoke(-30, 112, { height: 30, size: 5 });
    L.prop('house', -24, 132, { rot: Math.PI, w: 6, d: 5, roof: 'tile', seed: 84, lit: true });
    for (const [x, z] of [[-22, 112], [-10, 124]]) L.prop('brazier', x, z);
    L.destructible('barricade', -0.84, 139.4, { rot: 0.28 });
    L.destructible('barricade', -4.88, 140.6, { rot: 0.28 });

    // Keep stairs and the arena before the keep.
    L.stairs(0, 158, 174, 0, 4, 6.6, { color: 0x6a645a });
    for (const s of [-1, 1]) L.prop('castleWall', s * 20, 196, { len: 36, h: 2.6, stoneH: 4.6, rot: Math.PI / 2 });
    L.prop('castleKeep', 0, 250, { size: 1.2 });
    for (const [x, z] of [[-10, 184], [10, 184], [-12, 206], [12, 206]]) L.prop('brazier', x, z, { dy: 0 });
    for (const [x, z] of [[-14, 196], [14, 196]]) L.prop('banner', x, z, { color: 0x2f6b4f, mon: 0xc9a447, h: 6 });

    L.scatter('rock', [-50, 50, -10, 240], 30, { clear: 3 });
    L.scatter('bareTree', [-60, 60, -10, 240], 14, { clear: 6 });
    L.scatter('debris', [-30, 30, 30, 160], 14, { clear: -1, onPath: true, noCollide: true, color: 0x2a1e16 });

    L.breakables([
      ['crate', 8, 52], ['crate', 9, 53.6], ['barrel', -8, 58], ['explosive', -4, 74], ['explosive', 6, 72], ['rack', 14, 58, 1.57], ['crate', -12, 104],
      ['barrel', -20, 106], ['explosive', -14, 128], ['crate', -24, 120], ['rack', -10, 114, 0], ['barrel', 4, 152], ['crate', -6, 186], ['crate', 6, 186],
    ]);
    L.chest(24, 50, { treasureId: 1, rot: -Math.PI / 2 });
    L.collectible('scroll', 22, 52, 1);
    L.collectible('scroll', -36, 124, 2);
    L.collectible('scroll', 13, 147.3, 3);
    L.collectible('emblem', -26, 128, 1);
    L.item('health', -16, 100);
    L.item('health', 0, 154);
    L.item('special', -34, 122);

    // Encounters.
    L.encounter({ id: 'outer', x: 0, z: 14, r: 12, lock: false, message: 'Smash the barricade to breach the gate', waves: [[S('samurai', -3, 20), S('samurai', 3, 22), patrol('ninja', [[-5, 10], [5, 10]])]] });
    L.encounter({
      id: 'bailey', x: 0, z: 56, r: 18, lock: true, message: 'The outer bailey', opens: 'inner',
      waves: [[S('heavy', 0, 62), S('elite', -6, 56), S('samurai', 6, 52), S('samurai', 4, 64)], [S('ninja', -10, 50, { spawn: 'drop' }), S('ninja', 10, 60, { spawn: 'drop' }), S('heavy', 0, 76, { spawn: 'run' })]],
      clearMessage: 'The inner gate opens',
    });
    L.encounter({
      id: 'inner', x: -16, z: 118, r: 14, lock: true, message: 'The inner bailey',
      waves: [[S('elite', -16, 124), S('sumo', -20, 114), S('samurai', -10, 112), S('ninja', -22, 126)], [S('heavy', -4, 134, { spawn: 'run' }), S('elite', -28, 120, { spawn: 'run' }), S('ninja', -16, 108, { spawn: 'drop' })]],
    });
    L.boss('dragon_general', { x: 0, z: 196, r: 17, trigger: 12, bossPos: [0, 206], checkpoint: [0, 176] });
  },
};
