// Level 6: The Village of Shadows. Night rain, moonlight, red lanterns, narrow wet streets,
// puddles and distant lightning. Stealth-inspired: patrolling enemies can be taken silently from
// behind. Boss: The Crimson Blade in the lantern courtyard.
import { valley, palette, S, patrol } from './common.js';

const MAIN = [[0, -6, 0], [0, 30, 0], [15, 32, 0], [16, 62, 0], [-4, 64, 0], [-5, 96, 0], [4, 116, 0], [5, 140, 0], [-10, 160, 0], [-10, 176, 0], [-10, 214, 0]];

export default {
  id: 6,
  key: 'village_of_shadows',
  name: 'The Village of Shadows',
  chapter: 'Chapter Six',
  kanji: '影村',
  surface: 'puddle',
  par: 480,
  music: 'level6',
  ambience: ['rain', 'night', 'storm'],
  stealth: true,
  bossName: 'The Crimson Blade',
  bossObjective: 'Enter the lantern courtyard',
  menuFocus: [4, 0, 116],
  atmosphere: {
    wet: true,
    glowBoost: 1.6,
    sky: { top: 0x0a1020, horizon: 0x2c3c58, bottom: 0x0e1420, sunDir: [-0.4, 0.5, 0.6], sunColor: 0xb8c8ff, sunSize: 0.015, moon: true, stars: 0.2, clouds: 0.8, cloudColor: 0x3a4660 },
    haze: { sun: 0.18, falloff: 0.35, density: 0.012 },
    rays: 0.3,
    fog: { color: 0x24344c, density: 0.021 },
    hemi: { sky: 0x8aa0d0, ground: 0x2c3440, intensity: 1.9 },
    sun: { color: 0xb4c8ff, intensity: 2.2 },
    ambient: 0.15,
    exposure: 1.6, rim: 1.5,
    envIntensity: 0.9,
    bloom: { strength: 0.75, threshold: 0.8, radius: 0.55 },
    grade: { tint: [0.96, 1.0, 1.05], saturation: 1.05, contrast: 1.08, vignette: 0.4, shadows: [-0.002, 0.01, 0.026], lights: [0.02, 0.008, -0.01] },
    mountains: { tint: 0x0c1018, layers: [{ r: 360, h: [50, 110], color: 0x0a0e14, mix: 0.3 }, { r: 540, h: [80, 170], color: 0x0e121a, mix: 0.45 }] },
    weather: { rain: 1, mist: { color: 0x2a3446, opacity: 0.2, size: 12, count: 70 }, lightning: true, lightningGap: 10, wind: [0.6, 0.2], gusts: 0.5, fogBreath: 0.25 },
  },
  groundColor: palette({ path: 0x2a2a2e, path2: 0x222226, edge: 0x1e2420, far: 0x1a201c, spread: 8, tiles: true }),
  ground: { path: 'pave', ground: 'gravel', cliffColor: 0x33363c, puddles: 0.8 },
  tufts: [{ cell: 'tuft', color: 0x26301f, tip: 0x44543a, h: 0.4, n: 700 }],
  pebbles: { n: 140, color: 0x3c3e44 },

  build(L) {
    const { world, r } = L;
    L.path(MAIN, 4.8, { surface: 'puddle' });
    L.area(4, 116, 12, 0);
    L.area(-10, 190, 17, 0);
    L.path([[0, 14, 0], [-14, 16, 0]], 3, { blend: 3 });
    L.path([[16, 62, 0], [30, 62, 0]], 3, { blend: 3 });
    L.path([[-5, 96, 0], [-22, 100, 0]], 3, { blend: 3 });
    L.path([[5, 140, 0], [20, 144, 0]], 3, { blend: 3 });
    L.terrain(valley(world, { rise: 4, start: 6, width: 30, noise: 1.2 }));
    L.start(0, -4, 0);

    // Dense dark houses lining every alley.
    const segs = [[[0, -6], [0, 30]], [[0, 30], [15, 32]], [[15, 32], [16, 62]], [[16, 62], [-4, 64]], [[-4, 64], [-5, 96]], [[4, 116], [5, 140]], [[5, 140], [-10, 160]], [[-10, 160], [-10, 176]]];
    for (const [a, b] of segs) {
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const dx = (b[0] - a[0]) / len, dz = (b[1] - a[1]) / len;
      for (let s = 4; s < len - 3; s += 7.5) for (const side of [-1, 1]) {
        const off = 7.2;
        const x = a[0] + dx * s - dz * off * side, z = a[1] + dz * s + dx * off * side;
        if (world.isWalkable(x, z, -2.5)) continue;
        L.prop('house', x, z, { rot: Math.atan2(dz * side, -dx * side) + Math.PI, w: 6, d: 4.8, roof: 'tile', roofColor: 0x1e2228, plaster: 0x6a6658, wood: 0x2a1e18, lit: r() < 0.35, seed: r.int(1, 999) });
      }
    }
    // Red lanterns, puddles and rain barrels.
    const lanterns = [[2.2, 10], [-2.2, 22], [8, 33.8], [17.8, 45], [14.2, 56], [6, 65.8], [-6.8, 78], [-3.2, 90], [8, 132], [2.5, 146], [-7.5, 166], [-12, 172]];
    for (const [x, z] of lanterns) L.destructible('lantern', x, z);
    for (const [x, z] of [[-14, 186], [-6, 186], [-14, 196], [-6, 196], [-2, 120], [10, 112]]) L.prop('paperLantern', x, z, { color: 0xd8261e });
    const puddles = [];
    for (let i = 0; i < 40; i++) {
      const p = MAIN[Math.floor(r() * (MAIN.length - 1))], q = MAIN[MAIN.indexOf(p) + 1];
      const t = r();
      puddles.push([p[0] + (q[0] - p[0]) * t + r.range(-1.6, 1.6), p[1] + (q[1] - p[1]) * t + r.range(-1.6, 1.6), r.range(0.6, 1.6)]);
    }
    for (let i = 0; i < 12; i++) puddles.push([-10 + r.range(-12, 12), 190 + r.range(-12, 12), r.range(0.8, 2)]);
    L.puddles(puddles);
    // Courtyard centrepiece: a giant red lantern under a gate.
    L.prop('torii', -10, 176, { w: 5.2, h: 5, color: 0x9a1a1a });
    L.prop('paperLantern', -10, 176, { hang: 3.6, post: false, color: 0xe8301e });
    L.prop('shrine', -10, 204, { rot: Math.PI });
    L.prop('bareTree', -22, 186, { seed: 7, size: 1.3 });
    L.prop('bareTree', 2, 198, { seed: 8, size: 1.2 });

    L.breakables([
      ['barrel', 2.6, 18], ['crate', -2.6, 26], ['pot', 12, 34], ['barrel', 18.6, 52], ['crate', 10, 66], ['pot', -7, 70], ['barrel', -2.4, 84],
      ['crate', 8, 108], ['pot', -2, 112], ['pot', -1.5, 113.4], ['barrel', 9, 124], ['crate', 1, 150], ['cart', -12, 154, 0.4], ['rack', -18, 194, 1.2],
    ]);
    // Hidden collectibles in dead-end alleys.
    L.collectible('scroll', 30, 62, 1);
    L.collectible('scroll', -22, 100, 2);
    L.collectible('scroll', 20, 144, 3);
    L.chest(29, 64, { treasureId: 1, rot: -Math.PI / 2 });
    L.collectible('emblem', -13, 15.9, 1); // not past the boss, whose arena is walled off
    L.item('health', 4, 120);

    // Stealth patrols: they don't see well in the rain. Strike from behind.
    L.encounter({ id: 'alley1', x: 8, z: 32, r: 10, lock: false, message: 'Unaware enemies fall to a single strike from behind', waves: [[patrol('samurai', [[3, 31], [14, 33]]), patrol('ninja', [[15, 40], [16, 55]])]] });
    L.encounter({ id: 'alley2', x: 6, z: 64, r: 10, lock: false, waves: [[patrol('samurai', [[12, 63], [-2, 64]]), S('samurai', -4, 74, { yaw: 0 })]] });
    L.encounter({
      id: 'plaza', x: 4, z: 116, r: 12, lock: true, message: 'The ninja have found you!',
      waves: [[patrol('ninja', [[0, 110], [8, 122]]), S('ninja', 8, 112), S('samurai', 0, 122)], [S('ninja', 4, 128, { spawn: 'drop' }), S('ninja', -2, 112, { spawn: 'drop' }), S('elite', 5, 138, { spawn: 'run' })]],
    });
    L.encounter({ id: 'lanes', x: -4, z: 152, r: 11, lock: false, waves: [[patrol('ninja', [[2, 146], [-9, 158]]), patrol('samurai', [[-10, 162], [-10, 172]])]] });
    L.boss('crimson_blade', { x: -10, z: 190, r: 16, trigger: 10, bossPos: [-10, 200], checkpoint: [-10, 172] });
  },
};
