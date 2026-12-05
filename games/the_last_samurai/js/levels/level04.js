// Level 4: The Frozen Pass. A snowstorm in a narrow mountain pass: snow-laden firs, an ice
// bridge over a chasm, a frozen waterfall and a hidden cave. Heavier armoured enemies.
// Boss: The Iron Warlord on the frozen lake.
import { valley, palette, channel, S, patrol } from './common.js';

const MAIN = [[0, -6, 0], [6, 30, 2], [4, 50, 3], [2, 70, 3], [-4, 92, 4.5], [2, 118, 6], [8, 140, 7], [4, 160, 8], [0, 176, 8], [0, 214, 8]];

export default {
  id: 4,
  key: 'frozen_pass',
  name: 'The Frozen Pass',
  chapter: 'Chapter Four',
  kanji: '氷峠',
  surface: 'snow',
  par: 480,
  music: 'level4',
  ambience: ['snowstorm'],
  bossName: 'The Iron Warlord',
  bossObjective: 'Cross the frozen lake',
  menuFocus: [2, 6, 118],
  atmosphere: {
    sky: { top: 0x8a98ac, horizon: 0xd8e0e8, bottom: 0xc8d0d8, sunDir: [0.2, 0.45, 0.6], sunColor: 0xf0f4ff, sunSize: 0.03, clouds: 0.8, cloudColor: 0xe8ecf2 },
    fog: { color: 0xc8d2de, density: 0.03 },
    hemi: { sky: 0xe8f0ff, ground: 0x8a96a8, intensity: 1.25 },
    sun: { color: 0xe8f0ff, intensity: 1.5 },
    ambient: 0.18,
    exposure: 0.95,
    envIntensity: 0.9,
    bloom: { strength: 0.4, threshold: 0.92, radius: 0.5 },
    grade: { tint: [0.95, 0.99, 1.06], saturation: 0.85, contrast: 1.05, vignette: 0.36 },
    mountains: { layers: [{ r: 320, h: [90, 180], color: 0x7a8494, mix: 0.45, snow: 0xf4f8ff }, { r: 500, h: [140, 280], color: 0x8a94a4, mix: 0.62, snow: 0xf8fbff }] },
    weather: { snow: 1.2, snowOpts: { fall: 2.4 }, mist: { color: 0xf0f4fa, opacity: 0.22, size: 14, count: 70 }, wind: [2.2, 0.6], gusts: 1.4, fogBreath: 0.35 },
  },
  groundColor: palette({ path: 0xdfe6ee, path2: 0xc8d2de, edge: 0xeef3f8, far: 0xf4f7fb, spread: 10 }),

  build(L) {
    const { world, r } = L;
    L.path(MAIN, 6.2, { surface: 'snow' });
    L.area(2, 118, 9, 6);
    L.area(0, 186, 17, 8, { surface: 'ice' });
    L.path([[-4, 92, 4.5], [-22, 100, 4.5]], 3.4, { blend: 4 });
    L.area(-26, 102, 5, 4.5);
    L.path([[8, 140, 7], [22, 136, 7]], 3, { blend: 4 });
    const chasm = channel(-60, 60, 60, 60, 4, 16);
    L.terrain(valley(world, { rise: 14, start: 3, width: 22, noise: 4, cliff: [10, 24, 18], carve: [chasm] }));
    L.surfaceZone(3, 60, 5, 'wood');
    L.surfaceZone(0, 186, 17, 'stone');
    L.start(0, -4, 0);

    // Ice bridge over the chasm.
    L.prop('bridge', 3, 60, { rot: Math.atan2(-2, 20), len: 12, w: 3.4, heightAt: () => 0.05, wood: 0xa8c8d8, rail: 0x8ab0c4, railColor: 0xbfe0f0, posts: false });
    L.prop('icicles', 3, 60, { w: 3, dy: -0.2, rot: Math.atan2(-2, 20) + Math.PI / 2 });

    // Frozen lake arena.
    L.water(0, 186, 34, 34, 8.03, 0xb8d8e8, { rough: 0.15, opacity: 0.75, repeat: 0.06, flow: [0.002, 0.001] });
    for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; L.prop('rock', Math.cos(a) * 19, 186 + Math.sin(a) * 19, { snow: true, size: r.range(1.2, 2.2) }); }

    // Frozen waterfall and the hidden cave.
    L.prop('cliff', 16, 120, { length: 16, height: 18, rot: -Math.PI / 2, cap: 0xf2f5fa, color: 0x5e6670 });
    L.prop('frozenFall', 12.6, 120, { h: 13, w: 5, rot: -Math.PI / 2 });
    L.prop('caveMouth', -27, 105, { rot: Math.PI / 2 + 0.3, snow: true });
    L.light(-27, 6, 104, 0xffa050, 1.4);

    // Snowy vegetation and rocks.
    L.edges('fir', { spacing: 7, offset: [3, 12], chance: 0.8, opts: { snow: true, leaf: 0x2a4034 } });
    L.scatter('fir', [-60, 60, -10, 230], 50, { clear: 3, snow: true, leaf: 0x2a4034 });
    L.scatter('rock', [-50, 50, -10, 230], 50, { clear: 1.6, snow: true });
    L.scatter('snowMound', [-40, 40, -10, 230], 40, { clear: 0.5, noCollide: true });
    L.scatter('pine', [-50, 50, -10, 230], 14, { clear: 3, snow: true, leaf: 0x2a4034 });
    for (const [x, z] of [[-3, 24], [9, 36], [5, 82], [-7, 100]]) L.prop('stoneLantern', x, z, { snow: true, lit: true });
    L.prop('torii', 0, 168, { w: 6, h: 5, color: 0x8a2a22 });
    L.prop('weaponsStuck', 6, 96, { seed: 4, banner: 0x4a2a5e });

    // Supplies and secrets.
    L.breakables([['crate', 7, 20], ['barrel', 8, 21.5], ['crate', -2, 44], ['barrel', -1, 76], ['crate', -6, 86], ['explosive', 7, 112], ['crate', 6, 125], ['barrel', 11, 146], ['rack', -2, 150, 0.4]]);
    L.chest(-27, 103, { treasureId: 1, rot: Math.PI / 2 });
    L.collectible('scroll', -24, 100, 3);
    L.collectible('scroll', 22, 136, 1);
    L.collectible('scroll', 9, 118, 2);
    L.collectible('emblem', -20, 98, 1);
    L.item('health', 2, 104);
    L.item('health', 4, 160);

    // Encounters.
    L.encounter({ id: 'trail', x: 5, z: 32, r: 12, lock: false, waves: [[patrol('samurai', [[4, 26], [6, 40]]), S('samurai', 7, 38)]] });
    L.encounter({
      id: 'bridge', x: 1, z: 76, r: 12, lock: true, message: 'The bridge guards turn to face you',
      waves: [[S('heavy', 1, 80, { yaw: Math.PI }), S('samurai', -2, 74), S('samurai', 4, 72)], [S('ninja', 0, 88, { spawn: 'run' }), S('samurai', 2, 92, { spawn: 'run' })]],
    });
    L.encounter({
      id: 'falls', x: 2, z: 118, r: 10, lock: true, message: 'Ambush at the frozen falls!',
      waves: [[S('heavy', 4, 122), S('ninja', -1, 114, { spawn: 'drop' }), S('ninja', 6, 112, { spawn: 'drop' })], [S('heavy', 2, 130, { spawn: 'run' }), S('samurai', -2, 106, { spawn: 'run' })]],
      trigger: 7,
    });
    L.encounter({ id: 'ridge', x: 6, z: 150, r: 11, lock: false, waves: [[S('heavy', 5, 154), patrol('samurai', [[7, 144], [3, 160]])]] });
    L.boss('iron_warlord', { x: 0, z: 186, r: 17, trigger: 11, bossPos: [0, 196], checkpoint: [1, 168] });
  },
};
