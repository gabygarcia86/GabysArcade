/*
 * ★ Your own music and sounds go here.
 *
 * Put the file in assets/audio/, then replace null with its path, for example:
 *     game: "assets/audio/arctic-theme.mp3",
 *
 * Anything left as null keeps its generated version, and a file that fails to load
 * falls back to the generated one too. See assets/audio/README.md.
 */
export const AUDIO_FILES = {
  // Music loops. Add volume to make a quiet track louder: { file: "assets/audio/x.mp3", volume: 1.4 }
  music: {
    menu: null, // main menu, penguin collection, leaderboard
    game: null, // Classic and Challenge mode
    timeAttack: null, // Time Attack (falls back to the game track)
  },

  // Sound effects, played once each time they happen.
  sfx: {
    crack: null, // a mallet hit cracks the ice
    break: null, // a block shatters
    splash: null, // ice or penguin hits the water
    explosion: null, // explosive ice goes off
    select: null, // a block is targeted
    step: null, // penguin footstep on snow
    squeak: null, // penguin "wah!"
    happy: null, // penguin cheers
    scream: null, // penguin falls in
    combo: null, // combo goes up
    score: null, // points tick
    gameOver: null,
    victory: null, // round or challenge cleared
    click: null, // menu buttons
    freeze: null, // new ice forms
    warn: null, // unstable ice creaks, a hazard is coming
    appear: null, // a power-up appears on the ice
    pickup: null, // Pebble collects a power-up
    powerup: null, // Double Points starts
    wind: null, // a gust of wind
    wave: null, // a big wave crashes into the floe
    bump: null, // an iceberg rams the floe
    // Pebble's antics when you tap it on the main menu
    fart: null, // every kind of toot (tiny, squeaky, long, thunder and the toot tune)
    burp: null,
    raspberry: null, // "pbbbt!"
    boing: null,
    gulp: null,
    chomp: null,
    snore: null,
    kiss: null,
    drum: null, // belly drum
    cymbal: null,
    slide: null, // slide whistle
    whistle: null, // innocent whistling
    giggle: null,
    strain: null,
    yawn: null,
    ah: null, // "ah... ah..." before a sneeze
    achoo: null,
    hic: null,
    pop: null,
    sparkle: null,
    beat: null, // disco groove
  },
};
