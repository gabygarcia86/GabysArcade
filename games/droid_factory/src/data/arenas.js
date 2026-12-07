/*
 * Arena layouts: the one shared description of every battlefield.
 *
 * - blender/pipeline/build_arenas.py reads blender/pipeline/arenas.json (written from
 *   this file by `node tools/export-arenas.mjs`) and builds each arena's geometry so
 *   that every cover piece sits exactly on its collider.
 * - The browser uses the colliders for movement and projectile blocking.
 * - The multiplayer server uses them to validate positions and shots.
 *
 * Units are metres. The play area is a square from -half to +half on x and z.
 * Obstacles: { t:"box", x, z, w, d, h, style } (axis aligned, w along x, d along z)
 *            { t:"cyl", x, z, r, h, style }
 * Obstacles taller than 1.2 m block projectiles; lower ones only block movement
 * (lobbed shells always fly over cover).
 */

const box = (x, z, w, d, h, style) => ({ t: "box", x, z, w, d, h, style });
const cyl = (x, z, r, h, style) => ({ t: "cyl", x, z, r, h, style });

export const ARENAS = [
  {
    id: "factory",
    name: "Droid Factory",
    desc: "Assembly floor between the stamping presses.",
    half: 22,
    spawns: [[0, -16, 0], [0, 16, Math.PI]],
    look: { sky: "#0d1118", fog: "#141a24", fogNear: 30, fogFar: 90, ambient: "#8aa0c0", sun: "#ffe2b8", sunIntensity: 2.2, accent: "#ffae3d", exposure: 1.1 },
    obstacles: [
      box(-9, 0, 3, 7, 2.6, "press"), box(9, 0, 3, 7, 2.6, "press"),
      box(0, -6, 6, 1.2, 1.0, "conveyor"), box(0, 6, 6, 1.2, 1.0, "conveyor"),
      cyl(-14, -12, 1.4, 3.2, "tank"), cyl(14, 12, 1.4, 3.2, "tank"),
      box(14, -11, 2.4, 2.4, 1.6, "crate"), box(-14, 11, 2.4, 2.4, 1.6, "crate"),
      box(-4, -13, 2, 2, 1.4, "crate"), box(4, 13, 2, 2, 1.4, "crate"),
      cyl(0, 0, 1.2, 4.0, "pillar"),
    ],
  },
  {
    id: "scrapyard",
    name: "Scrap Yard",
    desc: "Junk piles and crushed haulers under a rust-colored sky.",
    half: 24,
    spawns: [[-17, -17, Math.PI / 4], [17, 17, -3 * Math.PI / 4]],
    look: { sky: "#6b4a34", fog: "#8a6248", fogNear: 25, fogFar: 85, ambient: "#c99b78", sun: "#ffd1a0", sunIntensity: 2.6, accent: "#ff9f4a", exposure: 1.0 },
    obstacles: [
      box(-6, -8, 5, 2.4, 2.2, "wreck"), box(7, 7, 5, 2.4, 2.2, "wreck"),
      cyl(-12, 4, 2.2, 2.0, "junkpile"), cyl(12, -5, 2.2, 2.0, "junkpile"),
      cyl(0, 0, 2.6, 2.4, "junkpile"),
      box(-16, 12, 2, 6, 1.4, "barrier"), box(16, -12, 2, 6, 1.4, "barrier"),
      box(6, -15, 3, 3, 3.0, "crusher"), box(-6, 15, 3, 3, 3.0, "crusher"),
      cyl(-4, 5, 0.9, 1.1, "tire"), cyl(4, -5, 0.9, 1.1, "tire"),
    ],
  },
  {
    id: "desert",
    name: "Desert Outpost",
    desc: "A sun-baked relay station on the dune flats.",
    half: 24,
    spawns: [[-18, 0, Math.PI / 2], [18, 0, -Math.PI / 2]],
    look: { sky: "#e7b97a", fog: "#e9c38f", fogNear: 35, fogFar: 110, ambient: "#ffd9a8", sun: "#fff0d0", sunIntensity: 3.2, accent: "#ffcf5a", exposure: 1.0 },
    obstacles: [
      cyl(-8, -8, 1.8, 2.6, "rock"), cyl(8, 8, 1.8, 2.6, "rock"),
      box(0, 0, 4, 4, 3.2, "bunker"),
      box(-9, 9, 6, 1.2, 1.1, "sandbag"), box(9, -9, 6, 1.2, 1.1, "sandbag"),
      cyl(-15, -15, 1.1, 5.5, "tower"), cyl(15, 15, 1.1, 5.5, "tower"),
      box(0, -14, 2.4, 2.4, 1.8, "container"), box(0, 14, 2.4, 2.4, 1.8, "container"),
      cyl(13, -6, 1.3, 1.8, "rock"), cyl(-13, 6, 1.3, 1.8, "rock"),
    ],
  },
  {
    id: "frozen",
    name: "Frozen Research Station",
    desc: "Iced-over labs and frozen machinery at the edge of the world.",
    half: 22,
    spawns: [[0, -16, 0], [0, 16, Math.PI]],
    look: { sky: "#b9d6ea", fog: "#d4e6f2", fogNear: 20, fogFar: 75, ambient: "#cfe6ff", sun: "#ffffff", sunIntensity: 2.4, accent: "#7ad7ff", exposure: 1.0, snow: true },
    obstacles: [
      box(-10, -4, 4, 4, 2.8, "lab"), box(10, 4, 4, 4, 2.8, "lab"),
      cyl(-4, 6, 1.6, 3.6, "crystal"), cyl(4, -6, 1.6, 3.6, "crystal"),
      box(0, 0, 7, 1.2, 1.1, "snowbank"),
      cyl(-14, 13, 1.5, 2.2, "frozenmachine"), cyl(14, -13, 1.5, 2.2, "frozenmachine"),
      box(14, 10, 2, 5, 1.2, "snowbank"), box(-14, -10, 2, 5, 1.2, "snowbank"),
      cyl(0, -11, 0.9, 2.8, "crystal"), cyl(0, 11, 0.9, 2.8, "crystal"),
    ],
  },
  {
    id: "volcanic",
    name: "Volcanic Foundry",
    desc: "A smelting yard over open channels of molten metal.",
    half: 23,
    spawns: [[-16, -16, Math.PI / 4], [16, 16, -3 * Math.PI / 4]],
    look: { sky: "#1a0c0a", fog: "#2a120c", fogNear: 22, fogFar: 80, ambient: "#ff8a5c", sun: "#ffb27a", sunIntensity: 1.6, accent: "#ff5a1a", exposure: 1.15, lava: true },
    obstacles: [
      cyl(0, 0, 2.4, 4.5, "crucible"),
      box(-8, 8, 5, 1.6, 1.3, "slagwall"), box(8, -8, 5, 1.6, 1.3, "slagwall"),
      box(-12, -6, 3, 3, 3.4, "furnace"), box(12, 6, 3, 3, 3.4, "furnace"),
      cyl(-6, -14, 1.2, 2.4, "basalt"), cyl(6, 14, 1.2, 2.4, "basalt"),
      cyl(15, -14, 1.5, 2.0, "basalt"), cyl(-15, 14, 1.5, 2.0, "basalt"),
      box(0, -9, 2, 2, 1.5, "ingots"), box(0, 9, 2, 2, 1.5, "ingots"),
    ],
  },
  {
    id: "orbital",
    name: "Orbital Platform",
    desc: "A hangar deck open to space above a glowing planet.",
    half: 21,
    spawns: [[0, -15, 0], [0, 15, Math.PI]],
    look: { sky: "#03040a", fog: "#060914", fogNear: 40, fogFar: 140, ambient: "#7f8cff", sun: "#dfe6ff", sunIntensity: 2.4, accent: "#5cf2ff", exposure: 0.9, glow: 1.1, space: true },
    obstacles: [
      box(-7, 0, 2, 6, 2.4, "bulkhead"), box(7, 0, 2, 6, 2.4, "bulkhead"),
      cyl(0, -7, 1.3, 3.0, "reactor"), cyl(0, 7, 1.3, 3.0, "reactor"),
      box(-13, -11, 3, 3, 1.4, "cargo"), box(13, 11, 3, 3, 1.4, "cargo"),
      box(13, -11, 3, 1.2, 1.2, "railing"), box(-13, 11, 3, 1.2, 1.2, "railing"),
      cyl(-14, 2, 1.0, 4.2, "pylon"), cyl(14, -2, 1.0, 4.2, "pylon"),
    ],
  },
];

export const ARENA_BY_ID = Object.fromEntries(ARENAS.map((a) => [a.id, a]));

export const BLOCK_HEIGHT = 1.2;
export const DROID_RADIUS = 0.6;
