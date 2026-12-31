// Level 2: Whispers of the Bamboo Forest. Dappled daylight, ground fog and drifting leaves.
// Introduces ninja ambushes that drop from the canopy, cuttable bamboo and hidden containers.
// Boss: The Shadow Assassin.
import { valley, palette, polyline, channel, S, patrol } from './common.js';

const MAIN = [[0, -4, 0], [6, 28, 0.5], [2, 56, 0], [-2, 75, -0.2], [-10, 98, 0.5], [-12, 124, 1], [0, 152, 1], [12, 178, 1.2], [16, 200, 1.2], [16, 236, 1.2]];

export default {
  id: 2,
  key: 'bamboo_forest',
  name: 'Whispers of the Bamboo Forest',
  chapter: 'Chapter Two',
  kanji: '竹林',
  surface: 'grass',
  par: 420,
  music: 'level2',
  ambience: ['wind', 'forest', 'water'],
  bossName: 'The Shadow Assassin',
  bossObjective: 'Find the assassin in the shrine clearing',
  menuFocus: [-12, 1, 124],
  atmosphere: {
    sky: { top: 0x6a9ab8, horizon: 0xcfe0c8, bottom: 0x8aa58a, sunDir: [0.3, 0.75, 0.35], sunColor: 0xfff2d0, sunSize: 0.02, clouds: 0.35, cloudColor: 0xf4f4ea },
    haze: { sun: 0.4, falloff: 0.35, density: 0.008 },
    rays: 0.6,
    fog: { color: 0xa2b8a0, density: 0.015 },
    hemi: { sky: 0xc4dce4, ground: 0x4a5630, intensity: 1.0 },
    sun: { color: 0xfff0c8, intensity: 3.1 },
    ambient: 0.12,
    exposure: 0.95,
    envIntensity: 0.7,
    bloom: { strength: 0.45, threshold: 0.9, radius: 0.5 },
    grade: { tint: [1.0, 1.02, 0.96], saturation: 1.0, contrast: 1.12, vignette: 0.34, shadows: [-0.006, 0.006, 0.012], lights: [0.02, 0.014, -0.014] },
    mountains: { layers: [{ r: 360, h: [50, 120], color: 0x5a7a5a, mix: 0.55 }, { r: 540, h: [90, 200], color: 0x6a8a7a, mix: 0.7 }] },
    weather: { leaves: 1, motes: 0.6, mist: { color: 0xdfeedd, opacity: 0.2, size: 12, count: 70 }, wind: [0.5, 0.2], gusts: 0.5 },
  },
  groundColor: palette({ path: 0x8a7a5a, path2: 0x6e6450, edge: 0x4a6a32, far: 0x3a5a2a, spread: 10 }),
  ground: { path: 'dirt', ground: 'litter', cliffColor: 0x5e6350 },
  cover: { color: 0x4d6a30, amount: 0.55, from: 0.72, layer: 'grass' },
  tufts: [{ cell: 'fern', color: 0x3e5e2a, tip: 0x7aa048, h: 0.7, n: 1300 }, { cell: 'tuft', color: 0x465f2c, tip: 0x86a24c, h: 0.45, n: 1500 }],
  pebbles: { n: 200, color: 0x7a766a },

  build(L) {
    const { world, r } = L;
    L.path(MAIN, 6.5, { surface: 'stone' });
    L.area(-12, 124, 10, 1);
    L.area(16, 212, 16, 1.2);
    L.path([[6, 28, 0.5], [24, 34, 0.5]], 3, { blend: 4 });
    L.path([[-10, 98, 0.5], [-28, 92, 0.5]], 3, { blend: 4 });
    L.path([[0, 152, 1], [-18, 160, 1]], 3, { blend: 4 });
    L.path([[0, 62, 0], [-17, 59, 0.2]], 3, { blend: 4 });
    const stream = channel(-60, 75, 60, 75, 3, 2.6);
    L.terrain(valley(world, { rise: 5, start: 5, width: 30, noise: 1.6, carve: [stream] }));
    L.start(0, -2, 0);
    L.surfaceZone(-2, 75, 4, 'wood');

    // Stream, bridge and stepping stones.
    L.water(0, 75, 120, 6, -1.4, 0x3a6a5a, { flow: [0.03, 0], repeat: 0.25 });
    L.prop('bridge', -2, 75, { rot: Math.atan2(-4, 38), len: 9, w: 3.2, heightAt: () => 0.05, wood: 0x7a5a3a });
    for (let i = 0; i < 6; i++) L.prop('rock', -12 + i * 5 + r.range(-1, 1), 75 + r.range(-1.5, 1.5), { size: 0.5, y: -1.3, moss: true, noCollide: true });
    // Stone path tiles.
    const pl = polyline(MAIN.map((p) => [p[0], p[1]]));
    for (let s = 0; s < pl.length; s += 1.6) {
      const p = pl.at(s, r.range(-0.6, 0.6));
      if (Math.abs(p.z - 75) < 5) continue;
      L.prop('rock', p.x, p.z, { size: 0.32, sink: 0.12, detail: 0, color: 0xa39c8c, noCollide: true });
    }

    // Bamboo: dense groves beyond the path, cuttable stalks at its edges.
    L.bambooGrove([-60, 70, -10, 250], Math.round(1500 * Math.max(0.5, L.game.save.settings.foliage ?? 1)), { clear: 0.6 });
    const cut = [];
    for (let s = 6; s < pl.length - 20; s += 2.2) {
      for (const side of [-1, 1]) {
        if (r() < 0.45) continue;
        const p = pl.at(s, side * r.range(2.6, 3.6));
        if (Math.abs(p.z - 75) < 7) continue;
        cut.push([p.x, p.z]);
      }
    }
    for (let i = 0; i < 14; i++) cut.push([-12 + Math.cos(i / 14 * 6.28) * 8.4, 124 + Math.sin(i / 14 * 6.28) * 8.4]);
    L.bamboo(cut);
    L.shafts([
      { x: 4, y: 0, z: 20, h: 20, r0: 0.5, r1: 2.6, tilt: 16, yaw: 30 }, { x: -6, y: 0, z: 62, h: 22, r0: 0.6, r1: 3, tilt: 18, yaw: 40 },
      { x: -14, y: 0, z: 118, h: 20, r0: 0.8, r1: 3.6, tilt: 12, yaw: 20 }, { x: 4, y: 0, z: 160, h: 22, r0: 0.6, r1: 3, tilt: 20, yaw: 50 },
      { x: 14, y: 0, z: 206, h: 24, r0: 1.2, r1: 5, tilt: 10, yaw: 35 },
    ], 0xfff4c8);
    L.scatter('bush', [-40, 50, -5, 240], 40, { clear: 1.5, color: 0x4a6a32 });
    L.scatter('tallGrassClump', [-40, 50, -5, 240], 90, { clear: 0.6, noCollide: true, color: 0x6a8a3a });
    L.scatter('rock', [-40, 50, -5, 240], 25, { clear: 2, moss: true });

    // Shrines and statues.
    L.prop('shrine', -12, 131, { rot: Math.PI, offering: true });
    L.prop('stoneLantern', -16, 129, { moss: 0x4a6a34, lit: false });
    L.prop('stoneLantern', -8, 129, { moss: 0x4a6a34, lit: false });
    for (let i = 0; i < 4; i++) L.prop('statue', 9 + i * 1.1, 36 - i * 0.6, { kind: 'jizo', rot: -Math.PI / 2, moss: 0x4a6a34 });
    L.prop('torii', 2, 54, { rot: Math.atan2(-4, 28), w: 5, h: 4.4 });
    L.prop('torii', 14, 192, { rot: Math.atan2(4, 22), w: 6, h: 5 });
    L.prop('shrine', 16, 224, { rot: Math.PI, offering: true });
    for (const [x, z] of [[8, 207], [24, 207], [8, 219], [24, 219]]) L.prop('stoneLantern', x, z, { moss: 0x4a6a34, lit: true });

    // Containers and secrets.
    L.breakables([
      ['pot', 8, 14], ['pot', 8.6, 15.2], ['crate', -3, 40], ['pot', -6.5, 92], ['pot', -7, 93.5], ['barrel', 3.5, 146],
      ['pot', -9, 120], ['pot', -15, 120], ['crate', 9.5, 170], ['pot', 10, 182],
    ]);
    L.chest(24, 34, { treasureId: 1, rot: -Math.PI / 2 });
    L.collectible('scroll', -28, 92, 1);
    L.collectible('scroll', -18, 160, 2);
    // Tucked behind the cuttable bamboo ring around the shrine clearing.
    L.collectible('scroll', -2.5, 121, 3);
    // Off the path before the stream. Never past the boss: his arena is walled off, and the level
    // ends when he falls.
    L.collectible('emblem', -16, 59.2, 1);
    L.item('health', -12, 118);
    L.item('ki', 12, 172);

    // Encounters: ninjas dropping from the canopy.
    L.encounter({
      id: 'ambush1', x: 4, z: 40, r: 12, lock: true, message: 'Ninja! They strike from above',
      waves: [[S('ninja', 2, 46, { spawn: 'drop' }), S('ninja', 7, 36, { spawn: 'drop' })], [S('samurai', 4, 60, { spawn: 'run' }), S('ninja', 0, 30, { spawn: 'drop' })]],
      trigger: 7,
    });
    L.encounter({
      id: 'stream', x: -6, z: 92, r: 12, lock: false,
      waves: [[patrol('samurai', [[-8, 86], [-11, 100]]), S('ninja', -12, 104, { yaw: Math.PI })]],
    });
    L.encounter({
      id: 'shrine', x: -12, z: 124, r: 10, lock: true, message: 'An ambush at the shrine!',
      waves: [[S('ninja', -12, 129, { spawn: 'drop' }), S('ninja', -16, 122, { spawn: 'drop' }), S('ninja', -8, 122, { spawn: 'drop' })], [S('samurai', 0, 150, { spawn: 'run' }), S('ninja', -12, 118, { spawn: 'smoke' })]],
      trigger: 6,
    });
    L.encounter({
      id: 'grove', x: 8, z: 168, r: 12, lock: true,
      waves: [[S('ninja', 6, 172, { spawn: 'drop' }), S('ninja', 11, 165, { spawn: 'drop' }), S('samurai', 12, 180)]],
      trigger: 7,
    });
    L.boss('shadow_assassin', { x: 16, z: 212, r: 15, trigger: 9, bossPos: [16, 220], checkpoint: [15, 198] });
  },
};
