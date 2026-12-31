// Level 9: The Path of Vengeance. An overcast mountain road through heavy mist, past abandoned
// shrines and an old battlefield littered with broken weapons, climbing toward Akuma's fortress
// on the horizon. The hardest mixed encounters before the finale.
import { valley, palette, S, patrol, around } from './common.js';

const MAIN = [[0, -6, 0], [10, 40, 4], [-5, 80, 8], [-10, 100, 8], [5, 130, 12], [5, 160, 12], [-5, 195, 14], [0, 214, 14], [0, 232, 14]];

export default {
  id: 9,
  key: 'path_of_vengeance',
  name: 'The Path of Vengeance',
  chapter: 'Chapter Nine',
  kanji: '復讐',
  surface: 'dirt',
  par: 540,
  music: 'level9',
  ambience: ['wind'],
  menuFocus: [5, 12, 160],
  atmosphere: {
    sky: { top: 0x5a6470, horizon: 0xb8bcbe, bottom: 0x9aa0a4, sunDir: [-0.3, 0.5, 0.7], sunColor: 0xe8e4dc, sunSize: 0.035, clouds: 0.9, cloudColor: 0xc8c8c8 },
    haze: { sun: 0.4, falloff: 0.25, density: 0.008 },
    rays: 0.5,
    fog: { color: 0x8b949c, density: 0.0155 },
    hemi: { sky: 0xb8c6da, ground: 0x54524a, intensity: 0.95 },
    sun: { color: 0xffe6c4, intensity: 2.4 },
    ambient: 0.16,
    exposure: 0.95,
    envIntensity: 0.6,
    bloom: { strength: 0.4, threshold: 0.9, radius: 0.5 },
    grade: { tint: [1.0, 1.0, 1.02], saturation: 0.86, contrast: 1.15, vignette: 0.4, shadows: [-0.006, 0.002, 0.02], lights: [0.018, 0.01, -0.008] },
    mountains: { layers: [{ r: 300, h: [90, 180], color: 0x5a5e66, mix: 0.45 }, { r: 480, h: [140, 260], color: 0x6a6e76, mix: 0.6 }] },
    weather: { autumn: 0.9, mist: { color: 0xd0d4d8, opacity: 0.15, size: 16, count: 70 }, wind: [1.6, 0.8], gusts: 1.1, fogBreath: 0.4 },
  },
  groundColor: palette({ path: 0x7a705e, path2: 0x6a6252, edge: 0x5a5a40, far: 0x4a4c3a, spread: 10, high: 0x7a7a74, highAt: 6, highBlend: 8 }),
  ground: { path: 'dirt', ground: 'litter', cliffColor: 0x7c766c },
  tufts: [{ cell: 'tuft', color: 0x5a5836, tip: 0x92885a, h: 0.45, n: 1500 }, { cell: 'twig', color: 0x5c5044, tip: 0x7a6c5c, h: 0.6, n: 220 }],
  pebbles: { n: 420, color: 0x77716a },

  build(L) {
    const { world, r } = L;
    L.path(MAIN, 6.5, { surface: 'dirt' });
    L.area(-10, 100, 10, 8);
    L.area(5, 160, 18, 12);
    L.area(0, 214, 10, 14);
    L.area(22, 170, 3, 12);
    L.path([[-10, 100, 8], [-30, 108, 8]], 3.2, { blend: 3 });
    L.path([[5, 130, 12], [24, 128, 12]], 3.2, { blend: 3 });
    L.terrain(valley(world, { rise: 18, start: 3, width: 20, noise: 5, cliff: [8, 20, 16] }));
    L.start(0, -4, 0);

    // Cliffs flanking the road.
    L.edges('cliff', { spacing: 14, offset: [6, 10], chance: 0.7, face: true, opts: { length: 12, height: 10, color: 0x5e5c56, cap: 0x6a6a4a } });
    L.scatter('rock', [-40, 40, -10, 240], 60, { clear: 1.5, color: 0x6a6660 });
    L.scatter('bareTree', [-40, 40, -10, 240], 26, { clear: 3, bark: 0x2a2420 });
    L.scatter('pine', [-50, 50, -10, 240], 20, { clear: 4, leaf: 0x3a4a34 });
    L.scatter('tallGrassClump', [-30, 30, -10, 240], 70, { clear: 0.5, noCollide: true, color: 0x8a8050 });

    // Abandoned shrines.
    L.prop('shrine', -10, 107, { rot: Math.PI });
    L.prop('torii', -10, 92, { w: 5, h: 4.4, color: 0x7a3a2a, rot: 0.2 });
    for (let i = 0; i < 5; i++) L.prop('statue', -16 + i * 1.3, 104, { kind: 'jizo', rot: Math.PI / 2, moss: 0x5a6a3a });
    L.prop('statue', 24, 132, { kind: 'buddha', size: 1.4, rot: -Math.PI / 2, moss: 0x5a6a3a });
    L.prop('shrine', 26, 126, { rot: -Math.PI / 2, offering: true });
    for (const [x, z] of [[4, 22], [-2, 60], [8, 120], [-3, 180]]) L.prop('stoneLantern', x, z, { lit: false, moss: 0x5a6a3a });

    // The old battlefield: broken weapons, torn banners, wrecked carts.
    for (let i = 0; i < 14; i++) L.prop('weaponsStuck', 5 + r.range(-15, 15), 160 + r.range(-15, 15), { seed: r.int(1, 999), count: 3 + r.int(0, 3), banner: r() < 0.3 ? 0x4a2a5e : null, noCollide: true });
    L.prop('cart', -8, 152, { rot: 1.1, broken: true, burnt: true });
    L.prop('cart', 16, 168, { rot: -0.5, broken: true });
    for (const [x, z] of [[-6, 166], [14, 150], [10, 176]]) L.prop('banner', x, z, { color: 0x4a2a5e, mon: 0xe8e2d2 });
    L.prop('debris', 0, 158, { seed: 21 });
    L.prop('debris', 10, 162, { seed: 22 });

    // Akuma's fortress on the horizon.
    L.prop('castleKeep', -20, 520, { size: 2.4, noCollide: true });
    L.prop('castleWall', -20, 470, { len: 80, h: 8, stoneH: 10, noCollide: true });

    L.breakables([['crate', 9, 32], ['barrel', 10, 33.5], ['pot', -4, 70], ['crate', -14, 96], ['explosive', 2, 156], ['explosive', 10, 166], ['rack', -4, 162, 0.5], ['crate', -6, 188], ['barrel', 4, 206]]);
    L.chest(-30, 108, { treasureId: 1, rot: Math.PI / 2 });
    L.collectible('scroll', 24, 128, 1);
    L.collectible('scroll', -12, 108, 2);
    L.collectible('scroll', 6, 222, 3);
    L.collectible('emblem', 22, 170, 1);
    L.item('health', -10, 96);
    L.item('health', 5, 140);
    L.item('ki', -4, 196);

    // Encounters: dense, mixed and deadly.
    L.encounter({ id: 'road', x: 8, z: 36, r: 12, lock: true, waves: [[S('elite', 8, 40), S('ninja', 4, 30, { spawn: 'drop' }), S('samurai', 12, 44)], [S('heavy', 0, 56, { spawn: 'run' })]] });
    L.encounter({ id: 'pass', x: -4, z: 78, r: 10, lock: false, waves: [[patrol('ninja', [[-2, 70], [-6, 86]]), patrol('ninja', [[-6, 86], [-2, 70]]), S('samurai', -4, 84)]] });
    L.encounter({
      id: 'shrine', x: -10, z: 100, r: 10, lock: true, message: 'Ambush at the shrine!',
      waves: [[S('elite', -10, 104), S('sumo', -6, 96), S('ninja', -14, 98, { spawn: 'drop' })], [S('ninja', -10, 108, { spawn: 'smoke' }), S('ninja', -4, 100, { spawn: 'smoke' }), S('heavy', -10, 88, { spawn: 'run' })]],
    });
    L.encounter({
      id: 'battlefield', x: 5, z: 160, r: 18, lock: true, message: 'Akuma\'s vanguard!',
      waves: [[S('elite', 5, 166), S('heavy', -2, 162), S('sumo', 12, 160), S('samurai', 0, 154)], [S('elite', 5, 178, { spawn: 'run' }), S('ninja', -6, 158, { spawn: 'drop' }), S('ninja', 14, 152, { spawn: 'drop' }), S('heavy', 14, 172, { spawn: 'run' })]],
      nextAt: 2,
    });
    L.encounter({ id: 'summit', x: 0, z: 212, r: 10, lock: true, waves: [[S('elite', -3, 216), S('elite', 3, 216), S('ninja', 0, 206, { spawn: 'drop' })]], trigger: 7 });
    L.exit(0, 230, 3.5);
  },
};
