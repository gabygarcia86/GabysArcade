/* Settings for the whole game. The Supabase key here is the public, publishable one. */
export const VERSION = "1.3.0";

export const SUPABASE = {
  url: "https://rhlwushiprnnivtksvlu.supabase.co",
  key: "sb_publishable_6wecWNZ6eUBc2VDVNv0q9Q__GSboSQe",
  table: "office_escape_leaderboard",
  submitFunction: "submit-office-score",
};

export const PLAYER = { radius: 0.28, eye: 1.6, speed: 3.7, accel: 14, reach: 2.4 };
export const DOOR = { w: 1.0, h: 2.1, wall: 0.2, clearDepth: 1.35, clearWidth: 1.5 };
export const ELEVATOR_DOOR = { w: 1.3, h: 2.15, frame: 1.85 }; // frame: how wide the metal around it is

/** Seconds without progress before the building gives a hint, and how much sooner the next one comes. */
export const HINTS = { first: 200, next: 110 };

/** Graphics presets. `lights` is the size of the light pool: changing it recompiles shaders. */
export const QUALITY = {
  low: { pixelRatio: 1, scale: 0.85, lights: 2, shadow: 0, shadowEvery: 1, bloom: false, ao: false, particles: 350, texel: 4, rooms: 3, crowd: 0.45, aa: false },
  medium: { pixelRatio: 1.5, scale: 1, lights: 3, shadow: 1024, shadowEvery: 2, bloom: false, ao: false, particles: 700, texel: 5, rooms: 4, crowd: 0.7, aa: true },
  high: { pixelRatio: 2, scale: 1, lights: 4, shadow: 2048, shadowEvery: 1, bloom: true, ao: false, particles: 1400, texel: 6, rooms: 6, crowd: 1, aa: true },
  ultra: { pixelRatio: 2, scale: 1, lights: 6, shadow: 4096, shadowEvery: 1, bloom: true, ao: true, particles: 2200, texel: 8, rooms: 7, crowd: 1.25, aa: true },
};
