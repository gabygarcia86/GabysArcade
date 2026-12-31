// Level 3: The Forgotten Temple. Golden afternoon mist on a mountainside temple: stone stairs,
// red gates, a pagoda and guardian statues. Introduces heavy samurai and a puzzle:
// ring the three temple bells to open the inner sanctum.
import { valley, palette, S, patrol } from './common.js';

const MAIN = [[0, -6, 0], [0, 28, 0], [0, 40, 0], [0, 60, 6], [0, 70, 6], [0, 96, 6], [0, 104, 6], [0, 124, 12], [0, 140, 12], [0, 152, 12], [6, 172, 12.5], [14, 192, 13], [14, 214, 13]];

export default {
  id: 3,
  key: 'forgotten_temple',
  name: 'The Forgotten Temple',
  chapter: 'Chapter Three',
  kanji: '古寺',
  surface: 'stone',
  par: 480,
  music: 'level3',
  ambience: ['wind', 'birds'],
  menuFocus: [0, 12, 140],
  objective: (L) => `Ring the temple bells (${L.flags.bells || 0}/3)`,
  exitFlag: 'sanctum',
  objectiveTarget: (L) => {
    const b = (L.bells || []).find((x) => !x.rung);
    return b ? { x: b.x, z: b.z } : null;
  },
  exitText: 'Enter the inner sanctum',
  atmosphere: {
    sky: { top: 0x7a8ab0, horizon: 0xf0c898, bottom: 0xc8a888, sunDir: [-0.6, 0.32, 0.55], sunColor: 0xffd8a0, sunSize: 0.025, clouds: 0.45, cloudColor: 0xffe8d0 },
    haze: { sun: 0.5, falloff: 0.3, density: 0.006 },
    rays: 0.6,
    fog: { color: 0xcdb49e, density: 0.0105 },
    hemi: { sky: 0xb8c6ea, ground: 0x6a5238, intensity: 0.95 },
    sun: { color: 0xffc67c, intensity: 3.4 },
    ambient: 0.12,
    exposure: 0.92,
    envIntensity: 0.7,
    bloom: { strength: 0.5, threshold: 0.88, radius: 0.55 },
    grade: { tint: [1.03, 1.0, 0.95], saturation: 1.05, contrast: 1.12, vignette: 0.34, shadows: [-0.004, 0.002, 0.02], lights: [0.024, 0.01, -0.02] },
    mountains: { layers: [{ r: 340, h: [80, 160], color: 0x6a6478, mix: 0.5, snow: 0xf0e8e0 }, { r: 520, h: [120, 260], color: 0x7a7488, mix: 0.68, snow: 0xf6eee8 }] },
    weather: { autumn: 0.8, motes: 0.5, mist: { color: 0xffe8d0, opacity: 0.16, size: 14, count: 60 }, wind: [0.4, 0.2], gusts: 0.4 },
  },
  groundColor: palette({ path: 0x9a9284, path2: 0x86806f, edge: 0x5a6a3a, far: 0x4a5a32, spread: 10, tiles: true }),
  ground: { path: 'pave', ground: 'grass', cliffColor: 0x7d786c },
  cover: { color: 0x56703a, amount: 0.4, from: 0.78, layer: 'grass' },
  tufts: [{ cell: 'tuft', color: 0x4c6030, tip: 0x8a9c50, h: 0.45, n: 1900 }, { cell: 'fern', color: 0x44602e, tip: 0x7c9a4a, h: 0.6, n: 500 }, { cell: 'flower', color: 0xe8e2f0, tip: 0xf4f0ff, h: 0.55, n: 220 }],
  pebbles: { n: 160, color: 0x8a857a },

  build(L) {
    const { world, r } = L;
    L.path(MAIN, 6, { surface: 'stone' });
    L.area(0, 82, 14, 6);
    L.area(0, 138, 18, 12);
    L.area(14, 200, 12, 13);
    L.path([[0, 82, 6], [-22, 84, 6]], 4, { blend: 4 });
    L.area(-24, 84, 6, 6);
    L.path([[0, 138, 12], [26, 132, 12]], 4, { blend: 4 });
    L.area(28, 131, 5, 12);
    // The chest's corner behind the pagoda.
    L.area(-22, 146, 4, 12);
    L.path([[-14, 143, 12], [-22, 146, 12]], 3.4, { blend: 4 });
    L.terrain(valley(world, { rise: 10, start: 4, width: 26, noise: 3, cliff: [14, 30, 14] }));
    L.start(0, -4, 0);

    // Stone staircases.
    L.stairs(0, 40, 60, 0, 6, 6.4);
    L.stairs(0, 104, 124, 6, 12, 6.4);
    for (const z of [38, 62, 102, 126]) for (const s of [-1, 1]) L.prop('statue', s * 4.4, z, { kind: 'guardian', rot: s > 0 ? -Math.PI / 2 : Math.PI / 2, moss: 0x5a6a3a, size: 1.1 });

    // Red gates along the approach.
    for (const z of [8, 20, 32]) L.prop('torii', 0, z, { w: 5.2, h: 4.6 });
    L.prop('torii', 0, 72, { w: 6, h: 5.4 });
    L.prop('torii', 0, 128, { w: 6.2, h: 5.8 });

    // Lower courtyard.
    L.prop('bellTower', 13, 80, { rot: -Math.PI / 2 });
    L.prop('stoneLantern', -6, 76, { moss: 0x5a6a3a }); L.prop('stoneLantern', 6, 76, { moss: 0x5a6a3a });
    L.prop('stoneLantern', -6, 90, { moss: 0x5a6a3a }); L.prop('stoneLantern', 6, 90, { moss: 0x5a6a3a });
    L.prop('statue', -24, 88, { kind: 'buddha', size: 1.8, moss: 0x5a6a3a, rot: Math.PI / 2 });
    for (let i = 0; i < 6; i++) L.prop('statue', -12 + i * 1.2, 92, { kind: 'jizo', moss: 0x5a6a3a, rot: Math.PI });
    L.prop('blossomTree', -10, 70, { leaves: [0xd8602a, 0xc0392b, 0xe08a30, 0xb02a20], seed: 4 });
    L.prop('blossomTree', 10, 94, { leaves: [0xd8602a, 0xc0392b, 0xe08a30, 0xb02a20], seed: 5 });

    // Upper courtyard: main hall, pagoda, bell towers.
    // West of the path, so the way up to the sanctum gate runs past the hall instead of into it.
    L.prop('temple', -11, 166, { w: 16, d: 10, lit: true, y: 12.2 });
    L.prop('pagoda', -24, 140, { tiers: 5, base: 7 });
    L.prop('bellTower', 28, 131, { rot: -Math.PI / 2 });
    L.prop('bellTower', -24, 84, { rot: Math.PI / 2 });
    for (const [x, z] of [[-10, 130], [10, 130], [-10, 148], [10, 148]]) L.prop('stoneLantern', x, z, { moss: 0x5a6a3a, size: 1.2 });
    L.prop('blossomTree', 16, 146, { leaves: [0xd8602a, 0xc0392b, 0xe08a30], seed: 9 });
    L.prop('blossomTree', -16, 152, { leaves: [0xd8602a, 0xe0a030, 0xc0392b], seed: 10 });
    L.prop('zenGarden', 10, 156, { w: 7, d: 4, rot: 0 });

    // The bell puzzle: three bells open the sanctum gate.
    const bells = [L.bell(13, 80, -Math.PI / 2), L.bell(-24, 84, Math.PI / 2), L.bell(28, 131, -Math.PI / 2)];
    bells.forEach((b) => {
      L.interact({ x: b.x, z: b.z, r: 3.2, label: 'Ring the temple bell', enabled: () => !b.rung, use: (g) => {
        L.game.level.ringBell(b);
        L.game.level.flags.bells = (L.game.level.flags.bells || 0) + 1;
        g.audio.sfx('bell');
        g.cam.shake(0.1);
        g.particles.ring({ x: b.x, y: b.y, z: b.z }, 3, undefined, 30);
        const n = L.game.level.flags.bells;
        g.ui.message(n < 3 ? `The bell echoes across the mountain (${n}/3)` : 'The sanctum gate opens!', n < 3 ? 'small' : 'big');
        if (n >= 3) { L.game.level.flags.sanctum = true; L.game.level.openGate('sanctum'); }
      } });
    });
    L.gate('sanctum', 4.2, 168, 6.5, Math.atan2(8, 20), { h: 4.6, glow: 0xffb040 });

    L.scatter('pine', [-50, 50, 0, 230], 34, { clear: 4, leaf: 0x3a5030 });
    L.scatter('rock', [-50, 50, 0, 230], 40, { clear: 2, moss: true });
    L.scatter('bush', [-40, 40, 0, 230], 30, { clear: 1.2, color: 0x5a6a32 });

    // Breakables and secrets.
    L.breakables([['pot', 5, 86], ['pot', 5.8, 87], ['crate', -5, 80], ['barrel', -18, 82], ['pot', -9, 136], ['pot', -9.8, 137], ['crate', 10, 140], ['rack', -6, 146, 0], ['pot', 18, 186]]);
    L.collectible('scroll', -26, 82, 1);
    L.collectible('scroll', 29, 129, 2);
    L.collectible('scroll', 6.5, 206.5, 3); // clear of the exit, which ends the level
    L.chest(-24, 146, { treasureId: 1, rot: Math.PI / 2 });
    // Behind the temple's back corner, past the sanctum gate.
    L.collectible('emblem', 3.8, 174, 1);
    L.item('health', 0, 98);

    // Encounters.
    L.encounter({ id: 'approach', x: 0, z: 22, r: 12, lock: false, waves: [[patrol('samurai', [[-1.5, 14], [1.5, 30]]), S('samurai', 1, 28)]] });
    L.encounter({
      id: 'lower', x: 0, z: 82, r: 14, lock: true, message: 'Armoured guards hold the temple!',
      waves: [[S('heavy', 0, 88, { yaw: Math.PI }), S('samurai', -6, 84), S('samurai', 6, 80)], [S('samurai', 0, 100, { spawn: 'run' }), S('ninja', -8, 76, { spawn: 'drop' })]],
    });
    L.encounter({
      id: 'upper', x: 0, z: 138, r: 17, lock: true, message: 'The temple guard',
      waves: [[S('heavy', -4, 144), S('heavy', 5, 142), S('samurai', 0, 134)], [S('samurai', -12, 140, { spawn: 'run' }), S('samurai', 12, 136, { spawn: 'run' }), S('ninja', 0, 150, { spawn: 'drop' })]],
    });
    L.encounter({ id: 'sanctum', x: 12, z: 196, r: 11, lock: true, afterFlag: 'sanctum', waves: [[S('heavy', 14, 204), S('ninja', 9, 196, { spawn: 'drop' }), S('ninja', 17, 192, { spawn: 'drop' })]], trigger: 7 });
    L.exit(14, 212, 3.5);
  },
};
