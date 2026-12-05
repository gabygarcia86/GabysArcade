# Adding your own music

The Last Samurai ships with no audio files. Every sound effect is synthesized live with the Web
Audio API, and every chapter has its own built-in procedural Japanese-inspired soundtrack, so the
game works with this folder empty.

You can replace any music track with your own file, one track at a time. Tracks you don't replace
keep their built-in music. You never need to touch the game's code: you only edit one small
settings file.

Only use music you made yourself or have permission to use.

## Quick start

1. Put your file in the `music` folder next to this README, for example:

   ```text
   assets/audio/music/fallen-village.mp3
   ```

2. Open `assets/audio/music-config.js` and put the file's path next to the track name:

   ```js
   window.TLS_MUSIC = {
     menu: "",
     level1: "assets/audio/music/fallen-village.mp3",
     ...
   };
   ```

   Paths are relative to the game's `index.html`, so they start with `assets/audio/`.

3. Reload the game. If a file is missing or can't be played, the game writes a note in the
   browser console and plays the built-in track instead.

## Track names

| Track        | When it plays |
| ------------ | ------------- |
| `menu`       | Main menu, settings and other menu screens |
| `level1`     | Chapter 1: The Fallen Village |
| `level2`     | Chapter 2: Whispers of the Bamboo Forest |
| `level3`     | Chapter 3: The Forgotten Temple |
| `level4`     | Chapter 4: The Frozen Pass |
| `level5`     | Chapter 5: The Burning Fields |
| `level6`     | Chapter 6: The Village of Shadows |
| `level7`     | Chapter 7: The Ancient Cherry Blossom Garden |
| `level8`     | Chapter 8: The Fortress of Ashes |
| `level9`     | Chapter 9: The Path of Vengeance |
| `level10`    | Chapter 10: The Last Samurai |
| `boss`       | Every boss duel |
| `finalPhase` | Lord Akuma's second phase |
| `victory`    | After a chapter is completed or a boss falls |
| `ending`     | The escape from the village and the final epilogue |

Tracks loop, so pick music that loops cleanly.

## Supported formats

- **MP3** plays in every modern browser. The safest choice.
- **OGG** loops cleanly, but older Safari and iOS versions can't play it.
- **M4A** gives good quality on Apple devices and most modern browsers.

Use lowercase file names with hyphens and no spaces. GitHub Pages treats capital letters as
different, so the path you type must match the file name exactly.

## Volume

Music and effects have separate volume sliders in **Settings**. Press **M** during play to mute
or unmute everything.

## Sound effects

Sound effects are generated in `js/audio.js` (the `sfx()` switch). They aren't loaded from
files. The `sfx` folder is there if you later want to add recorded effects.
