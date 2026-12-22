/*
 * Custom audio files. See audio/README.md.
 *
 * The game makes all of its sounds itself, so every list may stay empty. Name a file here
 * and the game plays it instead of its own sound. Only files named here are ever loaded; if one
 * is missing, the game logs a warning and goes back to its own sound.
 *
 * Paths start in this folder. A value is either a path or { src, volume, loop }.
 */
export default {
  // Background music: menu, arcade, credits, disco, rainbow
  music: {
    // menu: "music/menu.mp3",
  },
  // Room tone under everything: office, spooky, machine
  ambient: {
    // office: { src: "ambient/air_conditioning.mp3", volume: 0.5 },
  },
  // Doors, items, objects. The names are listed in audio/README.md
  sfx: {
    // door: "sfx/door_open.mp3",
    // collect: "sfx/collect.mp3",
  },
  // Voices, used instead of the mumbling: person, robot, phone, ghost, tiny, giant, pa
  characters: {
    // tiny: "characters/tiny_boss.mp3",
  },
  // Music or ambience for one room, by the room's id (src/data/templates.js)
  rooms: {
    // clock_room: { src: "rooms/clock_room.mp3", volume: 0.6 },
  },
  // Menu clicks: click, hover, open, close
  ui: {
    // click: "ui/click.mp3",
  },
};
