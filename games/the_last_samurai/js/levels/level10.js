// Level 10: The Last Samurai. Lord Akuma's fortress courtyard under a red storm: braziers,
// red banners, lightning and floating embers. Fight through the final defenders up the terraces,
// then face Lord Akuma. The storm clears in the ending.
import { valley, palette, S, around } from './common.js';

const MAIN = [[0, -6, 0], [0, 30, 0], [0, 48, 0], [0, 82, 0], [0, 88, 0], [0, 104, 5], [0, 112, 5], [0, 140, 5], [0, 146, 5], [0, 162, 9], [0, 170, 9], [0, 220, 9]];

export default {
  id: 10,
  key: 'last_samurai',
  name: 'The Last Samurai',
  chapter: 'Chapter Ten',
  kanji: '最後',
  surface: 'stone',
  par: 540,
  music: 'level10',
  ambience: ['storm', 'fire', 'wind'],
  bossName: 'Lord Akuma',
  bossObjective: 'Face Lord Akuma',
  menuFocus: [0, 9, 196],
  atmosphere: {
    glowBoost: 1.5,
    sky: { top: 0x120e1c, horizon: 0x70201e, bottom: 0x1a0a0c, sunDir: [0.2, 0.3, 0.9], sunColor: 0xff6a50, sunSize: 0.03, moon: true, clouds: 0.9, cloudColor: 0x40222a },
    haze: { sun: 0.14, falloff: 0.3, density: 0.007 },
    rays: 0.18,
    fog: { color: 0x38202a, density: 0.0135 },
    hemi: { sky: 0x7c86b8, ground: 0x442628, intensity: 2.1 },
    sun: { color: 0xffa48c, intensity: 1.6 },
    ambient: 0.15,
    exposure: 1.5, rim: 1.4,
    envIntensity: 0.6,
    bloom: { strength: 0.7, threshold: 0.84, radius: 0.55 },
    grade: { tint: [1.04, 0.97, 0.97], saturation: 1.05, contrast: 1.1, vignette: 0.42, shadows: [0.0, 0.002, 0.024], lights: [0.022, 0.0, -0.008] },
    mountains: { tint: 0x200c0e, layers: [{ r: 380, h: [60, 140], color: 0x140a0c, mix: 0.35 }, { r: 560, h: [100, 200], color: 0x1a0c10, mix: 0.5 }] },
    weather: { embers: 1.2, ash: 0.5, rain: 0.35, rainOpts: { opacity: 0.35 }, lightning: true, lightningGap: 7, mist: { color: 0x3a1a1c, opacity: 0.14, size: 14, count: 50 }, wind: [1.1, 0.5], gusts: 0.9 },
    smokeColor: 0x1a1214,
  },
  groundColor: palette({ path: 0x5a5250, path2: 0x4a4442, edge: 0x2a2222, far: 0x221c1c, spread: 8, tiles: true }),
  ground: { path: 'pave', ground: 'ash', cliffColor: 0x3a3234, puddles: 0.25 },
  tufts: [{ cell: 'twig', color: 0x201818, tip: 0x382828, h: 0.7, n: 260 }],
  pebbles: { n: 300, color: 0x403a3a },

  build(L) {
    const { world, r } = L;
    L.path(MAIN, 7, { surface: 'stone' });
    L.area(0, 64, 18, 0);
    L.area(0, 126, 16, 5);
    L.area(0, 194, 22, 9);
    L.path([[0, 64, 0], [-26, 70, 0]], 3.2, { blend: 3 });
    L.path([[0, 126, 5], [24, 122, 5]], 3.2, { blend: 3 });
    L.terrain(valley(world, { rise: 8, start: 4, width: 24, noise: 1.6, cliff: [10, 22, 10] }));
    L.start(0, -4, 0);

    // Approach and gate.
    L.prop('gatehouse', 0, 32, { w: 9, h: 7, doors: true, open: true, roofColor: 0x1a1a20 });
    for (const s of [-1, 1]) L.prop('castleWall', s * 19, 32, { len: 22, h: 4, stoneH: 4, roofColor: 0x1a1a20 });
    for (const z of [8, 18]) for (const s of [-1, 1]) L.prop('banner', s * 4.8, z, { color: 0x8c1420, mon: 0x111111, h: 6 });

    // Terraces with stairs.
    L.stairs(0, 88, 104, 0, 5, 7.4, { color: 0x5a5250 });
    L.stairs(0, 146, 162, 5, 9, 7.4, { color: 0x5a5250 });
    for (const [z, y] of [[86, 0], [144, 5]]) for (const s of [-1, 1]) L.prop('castleWall', s * 14, z + 9, { len: 20, h: 1.6, stoneH: y ? 4 : 5, rot: 0, roofColor: 0x1a1a20 });
    for (const s of [-1, 1]) for (const z of [52, 76, 118, 134]) L.prop('brazier', s * 9, z);
    for (const s of [-1, 1]) for (const z of [180, 194, 208]) L.prop('brazier', s * 17, z);
    for (const s of [-1, 1]) for (const z of [58, 70, 120, 132, 186, 202]) L.prop('banner', s * 13, z, { color: 0x8c1420, mon: 0x111111, h: 7 });
    for (const s of [-1, 1]) L.prop('castleWall', s * 24, 194, { len: 46, h: 4, stoneH: 6, rot: Math.PI / 2, roofColor: 0x1a1a20 });
    L.prop('castleKeep', 0, 240, { size: 1.5, plaster: 0x2a2428, roofColor: 0x120e12 });
    for (const s of [-1, 1]) L.prop('watchtower', s * 20, 110, { torch: true, roofColor: 0x2a2020 });
    L.prop('house', -22, 54, { rot: Math.PI / 2, w: 7, d: 5, roof: 'tile', roofColor: 0x1e1e24, burning: true, seed: 91 });
    L.smoke(-22, 54, { height: 34, size: 5 });
    L.prop('house', 22, 140, { rot: -Math.PI / 2, w: 7, d: 5, roof: 'tile', roofColor: 0x1e1e24, burning: true, seed: 92 });
    L.smoke(22, 140, { height: 34, size: 5 });

    L.breakables([['crate', 6, 44], ['barrel', 7, 45.5], ['explosive', -6, 70], ['explosive', 6, 58], ['rack', 10, 64, 1.57], ['crate', -8, 120], ['explosive', 8, 130], ['rack', -10, 132, 1.57], ['barrel', 4, 168]]);
    L.chest(-26, 70, { treasureId: 1, rot: Math.PI / 2 });
    L.collectible('scroll', 24, 122, 1);
    L.collectible('scroll', -24, 68, 2);
    L.collectible('scroll', 0, 176, 3, { y: 9 });
    L.collectible('emblem', 0, 98, 1, { y: 3 });
    L.item('health', 0, 86);
    L.item('health', 0, 144);
    L.item('special', 0, 168);

    // The last defenders.
    L.encounter({
      id: 'court1', x: 0, z: 64, r: 18, lock: true, message: 'Akuma\'s honour guard!',
      waves: [[S('elite', -4, 68), S('elite', 4, 68), S('heavy', 0, 74), S('samurai', -8, 60)], [S('sumo', 0, 82, { spawn: 'run' }), S('ninja', -10, 66, { spawn: 'drop' }), S('ninja', 10, 66, { spawn: 'drop' }), S('elite', 0, 50, { spawn: 'run' })]],
      nextAt: 2,
    });
    L.encounter({
      id: 'court2', x: 0, z: 126, r: 16, lock: true, message: 'They will not let you pass!',
      waves: [[S('heavy', -4, 130), S('heavy', 4, 130), S('elite', 0, 122)], [S('elite', -8, 136, { spawn: 'run' }), S('elite', 8, 136, { spawn: 'run' }), S('ninja', 0, 116, { spawn: 'smoke' }), S('sumo', 0, 140, { spawn: 'run' })]],
      nextAt: 2,
    });
    L.boss('lord_akuma', { x: 0, z: 194, r: 21, trigger: 14, bossPos: [0, 206], checkpoint: [0, 172] });
  },
};
