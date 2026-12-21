/*
 * Custom audio. Now Loading... generates all of its music and sound effects in code, so
 * everything here starts as null. To use your own file instead, put it in assets/audio/
 * and replace null with its path. See assets/audio/README.md for the full instructions.
 *
 * A track can also be { file: "assets/audio/song.mp3", volume: 1.3 } to make a quiet file louder.
 */
export const AUDIO_CONFIG = {
  music: {
    menu: null, //       Main menu, game list, settings, statistics, leaderboard
    gameplay: null, //   Every mini-game without its own track (below)
    boss: null, //       Boss games 46 to 49. Falls back to gameplay if null
    endless: null, //    Endless Mode and game 50. Falls back to gameplay if null
    results: null, //    Victory, failure and Game Over screens
  },

  // Give one mini-game its own track, using the id from js/registry.js, e.g.
  //   "spinning-potato": "assets/audio/potato-polka.mp3",
  // Loading Rhythm (game 37) always uses its generated song so the notes stay in time.
  games: {},

  sfx: {
    click: null, //     Menu buttons
    win: null, //       A mini-game is completed
    lose: null, //      A mini-game is failed
    coin: null, //      Collecting something
    hit: null, //       Taking a hit
    explode: null, //   Explosions
    jump: null, //      Jumping
    countdown: null, // 3, 2, 1
    go: null, //        "GO!"
    error: null, //     Mistakes
    fart: null, //      The secret one: tap the NOW LOADING logo on the main menu
  },
};
