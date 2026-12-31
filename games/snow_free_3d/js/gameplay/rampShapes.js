// The shapes of the ramps. The Blender models (blender/pipeline/env_build.py reads this file) and the
// physics use the same numbers, so the board always rides exactly on what the player sees.
// length, height and width in metres; curve: the deck rises as height * (t ^ curve).
export const RAMP_SHAPES = {
  snow_small: { length: 6, height: 1.0, width: 6, curve: 1.7 },
  snow_large: { length: 11, height: 2.5, width: 8.5, curve: 1.8 },
  steep: { length: 8, height: 3.0, width: 7, curve: 2.2 },
  wood: { length: 8, height: 1.9, width: 5, curve: 1.5 },
  ice: { length: 9, height: 2.1, width: 6, curve: 1.65 },
  mega: { length: 20, height: 5.2, width: 12, curve: 1.9 },
};
