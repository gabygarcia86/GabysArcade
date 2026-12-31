// Level 5: The Burning Fields. Sunset over golden rice and grass fields swaying in the wind,
// farms, fences, cherry trees and burning barns on the horizon. Introduces sumo brutes,
// explosive barrels, destructible fences and large open battles.
import { valley, palette, polyline, S, around, patrol } from './common.js';

const MAIN = [[0, -6, 0], [0, 40, 0], [6, 70, 0.5], [20, 108, 1], [24, 136, 1], [10, 170, 0.5], [0, 205, 0], [0, 240, 0]];

export default {
  id: 5,
  key: 'burning_fields',
  name: 'The Burning Fields',
  chapter: 'Chapter Five',
  kanji: '焼野',
  surface: 'grass',
  par: 480,
  music: 'level5',
  ambience: ['wind', 'fire'],
  menuFocus: [6, 0.5, 70],
  atmosphere: {
    sky: { top: 0x4a5a8a, horizon: 0xf0905a, bottom: 0xc87a4a, sunDir: [-0.2, 0.12, 0.98], sunColor: 0xffa860, sunSize: 0.04, clouds: 0.5, cloudColor: 0xffb888 },
    haze: { sun: 0.42, falloff: 0.28, density: 0.006 },
    rays: 0.55,
    fog: { color: 0xc08a72, density: 0.0085 },
    hemi: { sky: 0x96a8dc, ground: 0x6a5030, intensity: 1.0 },
    sun: { color: 0xffa868, intensity: 3.4 },
    ambient: 0.1,
    exposure: 0.92,
    envIntensity: 0.7,
    bloom: { strength: 0.55, threshold: 0.86, radius: 0.6 },
    grade: { tint: [1.03, 0.99, 0.95], saturation: 1.02, contrast: 1.12, vignette: 0.34, shadows: [-0.004, 0.002, 0.028], lights: [0.024, 0.006, -0.02] },
    mountains: { layers: [{ r: 380, h: [40, 90], color: 0x6a4a5a, mix: 0.5 }, { r: 560, h: [70, 150], color: 0x7a5a6a, mix: 0.68 }] },
    weather: { petals: 0.35, embers: 0.4, ash: 0.3, motes: 0.4, wind: [1.4, 0.4], gusts: 0.8 },
    smokeColor: 0x2a2220,
  },
  groundColor: palette({ path: 0x9a7a52, path2: 0x7e6644, edge: 0x8a8a3a, far: 0x9a8a3a, spread: 6 }),
  ground: { path: 'dirt', ground: 'grass', cliffColor: 0x86765c },
  tufts: [{ cell: 'susuki', color: 0x8c7a34, tip: 0xf0d890, h: 1.5, n: 1100 }, { cell: 'flower', color: 0xd86a4a, tip: 0xf0a070, h: 0.6, n: 260 }],
  pebbles: { n: 200, color: 0x8a7a62 },

  build(L) {
    const { world, r } = L;
    L.path(MAIN, 9, { surface: 'dirt' });
    L.area(6, 70, 20, 0.5);
    L.area(25, 136, 14, 1);
    L.area(0, 205, 22, 0);
    L.path([[20, 108, 1], [42, 104, 1]], 3.5, { blend: 5 });
    L.path([[10, 170, 0.5], [-14, 164, 0.5]], 3.5, { blend: 5 });
    L.terrain(valley(world, { rise: 3, start: 10, width: 50, noise: 1.6, freq: 0.02 }));
    L.start(0, -4, 0);

    // Farms.
    L.prop('house', 38, 128, { rot: -Math.PI / 2, w: 7, d: 5.5, roof: 'thatch', seed: 51 });
    L.prop('house', 30, 152, { rot: Math.PI, w: 6, d: 5, roof: 'thatch', seed: 52 });
    L.prop('riceRack', 12, 140, { len: 6, rot: 0.3 });
    L.prop('riceRack', 34, 116, { len: 5, rot: -0.4 });
    L.prop('well', 18, 128);
    for (const [x, z] of [[40, 106], [14, 150], [-16, 166]]) L.prop('haystack', x, z, { size: 1.1 });
    L.prop('cart', 28, 98, { rot: 1.2, broken: true });
    L.prop('cart', -8, 186, { rot: 0.4, load: true });
    // Burning structures in the distance.
    for (const [x, z] of [[-48, 90], [60, 170], [-40, 210], [52, 60], [-30, 140]]) {
      L.prop('house', x, z, { rot: r.range(0, 6), w: 7, d: 5, roof: 'thatch', burning: true, seed: r.int(1, 99) });
      L.smoke(x, z, { height: 40, size: 6, count: 14, alpha: 0.5 });
    }
    // Golden grass fields everywhere off the path.
    L.grass([[-70, 80, -20, 260]], 26000, { base: 0x6a6a24, tip: 0xd8c060, height: 1.0, clear: 0.2 });
    L.grass([[-25, 40, 50, 230]], 4000, { base: 0x5a6a2a, tip: 0xb8c060, height: 0.55, onPath: true });

    // Cherry trees and fences.
    for (const [x, z] of [[-12, 30], [14, 52], [-10, 100], [36, 160], [-14, 196], [16, 216]]) L.prop('blossomTree', x, z, { seed: r.int(1, 99), size: 1.1 });
    const pl = polyline(MAIN.map((p) => [p[0], p[1]]));
    for (let s = 8; s < pl.length - 10; s += 5) {
      for (const side of [-1, 1]) {
        const p = pl.at(s, side * 5.2);
        if (!world.isWalkable(p.x, p.z, 0.5)) continue;
        if (Math.hypot(p.x - 6, p.z - 70) < 21 || Math.hypot(p.x, p.z - 205) < 23 || Math.hypot(p.x - 25, p.z - 136) < 15) continue;
        if (r() < 0.6) L.destructible('fence', p.x, p.z, { rot: p.yaw + Math.PI / 2 });
      }
    }
    for (const [x, z] of [[-6, 62], [18, 78], [-4, 200], [10, 212]]) L.prop('banner', x, z, { color: 0x4a2a5e, mon: 0xe8e2d2 });
    L.prop('weaponsStuck', 2, 76, { seed: 8, banner: 0x4a2a5e });
    L.prop('weaponsStuck', -6, 210, { seed: 9 });
    L.scatter('tallGrassClump', [-40, 50, 0, 240], 60, { clear: 0.5, noCollide: true, color: 0xb0a040 });

    // Explosive barrels at the battlefields.
    L.breakables([
      ['explosive', 12, 64], ['explosive', 13, 66], ['crate', 0, 76], ['barrel', 1, 77.5], ['explosive', -2, 198], ['explosive', 6, 212],
      ['crate', -8, 208], ['barrel', 24, 130], ['pot', 26, 131], ['crate', 32, 140], ['shack', 18, 158, 0.3], ['explosive', -4, 214],
    ]);
    L.chest(42, 104, { treasureId: 1, rot: -Math.PI / 2 });
    L.collectible('scroll', 35, 130, 1);
    L.collectible('scroll', -14, 164, 2);
    L.collectible('scroll', 2, 228, 3);
    L.collectible('emblem', 18, 160, 1);
    L.item('health', 20, 100);
    L.item('defense', 8, 180);

    // Encounters: bigger, open battles.
    L.encounter({
      id: 'field1', x: 6, z: 70, r: 20, lock: true, message: 'The army\'s rearguard blocks the road!',
      waves: [[...around(['samurai', 'samurai', 'sumo'], 6, 74, 6, 3), S('samurai', 10, 66)], [S('sumo', 6, 92, { spawn: 'run' }), S('samurai', 18, 86, { spawn: 'run' }), S('ninja', -6, 60, { spawn: 'run' })]],
    });
    L.encounter({ id: 'farm', x: 25, z: 136, r: 14, lock: false, waves: [[patrol('samurai', [[20, 130], [30, 142]]), S('sumo', 26, 138), S('samurai', 32, 132)]] });
    L.encounter({
      id: 'field2', x: 0, z: 205, r: 22, lock: true, message: 'The sumo brothers hold the field!',
      waves: [[S('sumo', -4, 210), S('sumo', 5, 210), S('samurai', 0, 200), S('samurai', 8, 202)], [S('heavy', 0, 226, { spawn: 'run' }), S('samurai', -12, 214, { spawn: 'run' }), S('ninja', 12, 196, { spawn: 'run' }), S('samurai', 10, 222, { spawn: 'run' })]],
      nextAt: 2,
    });
    L.exit(0, 236, 4);
  },
};
