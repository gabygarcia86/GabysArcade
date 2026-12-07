# Droid Factory: custom music

Droid Factory makes every sound effect in code, so this folder starts empty. Until you
add tracks, a small built-in synth score plays: moody pads in the menus and a driving
beat in battle.

## Adding your own music

1. Put your audio files in this folder (`games/droid_factory/audio/`).
   Use `.mp3` for the widest browser support. `.ogg`, `.m4a`, `.webm` and `.wav` also work.
   Keep file names simple: lowercase letters, numbers, dashes and underscores. No spaces.
2. List each file in `manifest.json` under the mood where it should play:

   ```json
   {
     "version": 1,
     "tracks": {
       "menu": ["factory-theme.mp3"],
       "workshop": ["assembly-line.mp3"],
       "battle": ["battle-1.mp3", "battle-2.mp3"],
       "victory": ["fanfare.mp3"]
     }
   }
   ```

   | Mood       | When it plays                                                          |
   |------------|------------------------------------------------------------------------|
   | `menu`     | Main menu, Quick Match, Tournament, Multiplayer, Profile, Settings     |
   | `workshop` | Build Your Droid, Armory, Collection (falls back to `menu` if empty)   |
   | `battle`   | During every match                                                     |
   | `victory`  | The results screen after a match                                       |

3. Reload the game. Several files in one mood play one after another in a loop; a
   single file loops on its own. A mood with no files uses the built-in synth music
   (`victory` stays quiet).

## Tips

- The Music slider in SETTINGS controls these tracks. Master and Mute apply as well.
- Make loops seamless (no silence at the start or end) so they repeat cleanly.
- Around 128–192 kbps MP3 keeps downloads small; tracks stream, so they don't slow loading.
- Only use music you have the rights to publish. The arcade is a public website.
- If a file is missing or can't play, the game quietly falls back to the synth score.
