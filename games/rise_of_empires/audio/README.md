# Rise of Empires: custom music

Rise of Empires makes every sound effect in code, so this folder starts with no audio
files. Until you add tracks, a small built-in medieval score plays: lute and drones in
the menus, war drums and horns in battle, and short fanfares when a match ends.

## Adding your own music

1. Put your audio files in this folder (`games/rise_of_empires/audio/`).
   Use `.mp3` for the widest browser support. `.ogg`, `.m4a`, `.webm` and `.wav` also work.
   Keep file names simple: lowercase letters, numbers, dashes and underscores. No spaces.
2. List each file in `manifest.json` under the mood where it should play:

   ```json
   {
     "version": 1,
     "tracks": {
       "menu": ["kingdom-theme.mp3"],
       "faction": ["banners-of-war.mp3"],
       "battle": ["battle-1.mp3", "battle-2.mp3"],
       "victory": ["victory-fanfare.mp3"],
       "defeat": ["lament.mp3"]
     }
   }
   ```

   | Mood      | When it plays                                                                  |
   |-----------|--------------------------------------------------------------------------------|
   | `menu`    | Main menu, Unit Collection, Profile, Leaderboards, History, Settings, Credits   |
   | `faction` | Faction selection and the Army Builder (uses `menu` if empty)                  |
   | `battle`  | Deployment and every match, single player and online                           |
   | `victory` | The results screen after you win (plays once)                                  |
   | `defeat`  | The results screen after you lose or draw (plays once)                         |

3. Reload the game. Several files in one mood play one after another; a single file
   loops on its own (`victory` and `defeat` play once). A mood with no files uses the
   built-in score.

## Tips

- The Music slider in SETTINGS controls these tracks. Master volume and Mute apply too.
- Battlefield ambience (wind, birds, fire, forges) is separate from the music and
  follows the Sound Effects slider.
- Make loops seamless (no silence at the start or end) so they repeat cleanly.
- Around 128–192 kbps MP3 keeps downloads small. Tracks stream, so they don't slow loading.
- Only use music you have the rights to publish. The arcade is a public website.
- If a file is missing or can't play, the game quietly falls back to the built-in score.
