// Level 7: The Ancient Cherry Blossom Garden. Bright spring in the regent's palace garden:
// cherry trees shedding petals, koi ponds, an arched red bridge, wooden walkways, a raked
// stone garden and small waterfalls. Introduces elite guards, spike traps and a hidden
// treasure room behind a breakable wall.
import { valley, palette, channel, S, patrol, around } from './common.js';

// The path rises over the arched bridge on a cosine curve.
const arch = (z) => (Math.abs(z - 40) <= 11 ? 1.5 * Math.cos(((z - 40) / 11) * (Math.PI / 2)) : 0);
const ARCH = [29, 32, 35, 38, 40, 42, 45, 48, 51].map((z) => [0, z, arch(z)]);
const MAIN = [[0, -6, 0], [0, 26, 0], ...ARCH, [0, 54, 0], [12, 76, 0], [12, 106, 0], [-8, 128, 0.4], [-8, 162, 0.4], [0, 186, 0.8], [0, 214, 0.8]];

export default {
  id: 7,
  key: 'blossom_garden',
  name: 'The Ancient Cherry Blossom Garden',
  chapter: 'Chapter Seven',
  kanji: '桜庭',
  surface: 'stone',
  par: 480,
  music: 'level7',
  ambience: ['birds', 'water', 'wind'],
  menuFocus: [12, 0, 96],
  atmosphere: {
    sky: { top: 0x6aa0d8, horizon: 0xf4dce0, bottom: 0xe8c8d0, sunDir: [0.4, 0.7, 0.4], sunColor: 0xfff4e0, sunSize: 0.022, clouds: 0.3, cloudColor: 0xffffff },
    haze: { sun: 0.3, falloff: 0.3, density: 0.005 },
    rays: 0.45,
    fog: { color: 0xe6cfda, density: 0.008 },
    hemi: { sky: 0xc8d4f4, ground: 0x7a6a58, intensity: 0.95 },
    sun: { color: 0xfff0dc, intensity: 3.0 },
    ambient: 0.12,
    exposure: 0.8,
    envIntensity: 0.8,
    bloom: { strength: 0.45, threshold: 0.9, radius: 0.55 },
    grade: { tint: [1.02, 1.0, 1.01], saturation: 1.1, contrast: 1.12, vignette: 0.3, shadows: [0.0, 0.0, 0.02], lights: [0.014, 0.006, -0.004] },
    mountains: { layers: [{ r: 360, h: [60, 130], color: 0x8aa0b8, mix: 0.6, snow: 0xffffff }, { r: 540, h: [100, 220], color: 0x9ab0c8, mix: 0.72, snow: 0xffffff }] },
    weather: { petals: 1.3, motes: 0.4, wind: [0.6, 0.25], gusts: 0.6 },
  },
  groundColor: palette({ path: 0xc8bca8, path2: 0xb0a890, edge: 0x6a8a3a, far: 0x5a7a32, spread: 8 }),
  ground: { path: 'gravel', ground: 'grass', cliffColor: 0x77716a },
  cover: { color: 0x5a7a3a, amount: 0.35, from: 0.8, layer: 'grass' },
  tufts: [{ cell: 'tuft', color: 0x86ac4e, tip: 0xc8e07c, h: 0.42, n: 2400 }, { cell: 'flower', color: 0xf0c4d8, tip: 0xffe4f0, h: 0.5, n: 420 }, { cell: 'fern', color: 0x74a04a, tip: 0xb0d470, h: 0.6, n: 300 }],
  pebbles: { n: 120, color: 0x9a948a },

  build(L) {
    const { world, r } = L;
    L.path(MAIN, 5.5, { surface: 'stone' });
    L.area(12, 92, 12, 0);
    L.area(0, 190, 18, 0.8);
    L.path([[12, 106, 0], [32, 112, 0]], 3.2, { blend: 3, surface: 'wood' });
    L.area(35, 113, 4.5, 0);
    L.path([[-8, 145, 0.4], [-26, 148, 0.4]], 3, { blend: 3 });
    const ponds = [channel(-40, 40, 40, 40, 7, 2.2), channel(-8, 118, 30, 140, 6, 2), channel(-40, 134, -14, 140, 5, 1.8)];
    L.terrain(valley(world, { rise: 4, start: 5, width: 30, noise: 1.4, carve: ponds }));
    L.start(0, -4, 0);
    L.surfaceZone(0, 40, 9, 'wood');
    L.surfaceZone(-8, 128, 8, 'wood');

    // Koi ponds with lily pads and the arched red bridge.
    L.water(0, 40, 80, 14, -1.0, 0x3a7a7a, { flow: [0.008, 0.004], repeat: 0.2 });
    L.water(10, 130, 44, 18, -0.9, 0x3a7a7a, { flow: [0.008, 0.004], repeat: 0.2, rot: -0.5 });
    L.prop('bridge', 0, 40, { len: 22, w: 3.4, heightAt: (z) => arch(40 + z) - 1.5 + 0.05, wood: 0x8a5a3a, rail: 0xb3261e, railColor: 0xb3261e, railCap: 0x1a1210, posts: false });
    L.prop('lilyPads', -12, 40, { count: 10, y: -0.95 });
    L.prop('lilyPads', 14, 38, { count: 8, y: -0.95 });
    L.prop('lilyPads', 4, 132, { count: 10, y: -0.85 });
    // Wooden walkway over the second pond.
    L.prop('bridge', 2, 117, { rot: Math.atan2(-20, 22), len: 30, w: 3.2, heightAt: () => 0.05, wood: 0x7a5236, rail: 0x5a3a24 });
    L.koi([{ x: -8, z: 40, r: 5, y: -1.15, n: 5 }, { x: 10, z: 40, r: 4, y: -1.15, n: 3 }, { x: 14, z: 134, r: 6, y: -1.05, n: 6 }]);

    // Small waterfalls feeding the ponds.
    L.prop('cliff', -26, 48, { length: 8, height: 4, rot: 0.3, cap: 0x5a7a3a, color: 0x6a665e });
    L.waterfall(-25.5, -0.8, 46.4, 2.2, 4.2, 0.3);
    L.prop('cliff', 34, 140, { length: 8, height: 4, rot: -2.2, cap: 0x5a7a3a });
    L.waterfall(32.6, -0.7, 138.4, 2.2, 4.0, -2.2 + Math.PI);

    // Cherry trees everywhere.
    L.edges('blossomTree', { spacing: 9, offset: [3, 10], chance: 0.75, opts: { size: 1.1 } });
    L.scatter('blossomTree', [-50, 50, -5, 230], 24, { clear: 3 });
    L.scatter('bush', [-40, 40, -5, 230], 40, { clear: 1, color: 0x4a7a3a, flowers: 0xf6b8cc });
    L.scatter('flowers', [-40, 40, -5, 230], 40, { clear: 0.5, noCollide: true });
    for (const [x, z] of [[-3, 14], [3, 14], [-3, 62], [9, 62], [16, 80], [8, 104], [-12, 156], [-4, 168]]) L.prop('stoneLantern', x, z, { moss: 0x5a7a3a });

    // Raked stone garden.
    L.prop('zenGarden', 12, 92, { w: 9, d: 7, seed: 3 });
    L.prop('rock', 22, 86, { size: 1.4, moss: true });
    L.prop('rock', 2, 98, { size: 1.0, moss: true });

    // The palace.
    L.prop('temple', 0, 214, { w: 20, d: 11, h: 4.6, pillar: 0xb3261e, roofColor: 0x2e3a48, lit: true });
    for (const s of [-1, 1]) L.prop('castleWall', s * 22, 206, { len: 20, h: 2.4, stoneH: 1.2, rot: Math.PI / 2 });
    for (const [x, z] of [[-10, 182], [10, 182], [-10, 198], [10, 198]]) L.prop('banner', x, z, { color: 0x6a1f52, mon: 0xc9a44a });

    // Hidden treasure room: a tea house sealed behind a breakable storehouse wall.
    L.prop('house', 39, 118, { rot: -Math.PI / 2, w: 5, d: 4, roof: 'tile', lit: true, seed: 71 });
    L.destructible('shack', 32.6, 112.4, { rot: Math.PI / 2 + 0.25 });
    L.chest(37, 113, { treasureId: 1, rot: -Math.PI / 2 });
    L.collectible('scroll', 36, 116, 2);

    // Traps along the walkway approach.
    for (let i = 0; i < 4; i++) L.spikeTrap(-8 + (i % 2 ? 1.2 : -1.2), 140 + i * 5, { period: 3, phase: i * 0.7 });
    for (let i = 0; i < 3; i++) L.spikeTrap(-1.5 + i * 1.5 * (i % 2 ? 1 : -1), 170 + i * 4.5, { period: 2.6, phase: i * 0.9 });

    L.breakables([['pot', 4, 20], ['pot', 4.8, 21], ['crate', -3, 68], ['barrel', 18, 100], ['pot', 4, 88], ['pot', -12, 150], ['rack', 6, 196, 0], ['pot', -6, 202], ['pot', 6, 202]]);
    L.collectible('scroll', -26, 148, 1);
    L.collectible('scroll', 12, 89.1, 3, { y: 0.4 }); // at the edge of the raked garden, which can't be walked on
    L.collectible('emblem', 0, 40, 1, { y: 1.6 });
    L.item('health', 12, 72);
    L.item('damage', -8, 136);

    // Elite palace guards.
    L.encounter({ id: 'gate', x: 0, z: 18, r: 11, lock: false, waves: [[patrol('elite', [[0, 10], [0, 24]]), S('samurai', 2, 22)]] });
    L.encounter({
      id: 'garden', x: 12, z: 92, r: 12, lock: true, message: 'The regent\'s elite guard!',
      waves: [[S('elite', 12, 98), S('samurai', 6, 90), S('samurai', 18, 90)], [S('elite', 12, 104, { spawn: 'run' }), S('ninja', 6, 84, { spawn: 'drop' }), S('ninja', 18, 96, { spawn: 'drop' })]],
    });
    L.encounter({ id: 'walk', x: -8, z: 156, r: 10, lock: false, waves: [[S('elite', -8, 160, { yaw: Math.PI }), patrol('samurai', [[-8, 150], [-8, 164]])]] });
    L.encounter({
      id: 'palace', x: 0, z: 190, r: 18, lock: true, message: 'Defend yourself before the palace!',
      waves: [[S('elite', -4, 196), S('elite', 4, 196), S('heavy', 0, 200)], [S('elite', 0, 206, { spawn: 'run' }), S('samurai', -10, 186, { spawn: 'run' }), S('samurai', 10, 186, { spawn: 'run' }), S('ninja', 0, 180, { spawn: 'drop' })]],
    });
    L.exit(0, 206, 3.5);
  },
};
