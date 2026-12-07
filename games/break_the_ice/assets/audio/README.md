# Custom music and sounds

Break The Ice makes all of its music and sound effects in code while it runs, so this
folder starts out empty. You can replace any of them with your own audio files.

## Add a music track

1. Put the file in this folder, for example `assets/audio/arctic-theme.mp3`.
2. Open `js/audio/audio-config.js`.
3. Replace `null` next to the track with the file's path:

   ```js
   music: {
     menu: "assets/audio/menu-theme.mp3",
     game: "assets/audio/arctic-theme.mp3",
     timeAttack: null,
   },
   ```

4. Reload the game.

| Track | When it plays |
| --- | --- |
| `menu` | Main menu, penguin collection, leaderboard, results |
| `game` | Classic and Challenge mode |
| `timeAttack` | Time Attack. If you leave it `null`, Time Attack uses your `game` track |

Music loops. If a track is quieter than the rest, give it a volume boost:

```js
game: { file: "assets/audio/arctic-theme.mp3", volume: 1.4 },
```

## Replace a sound effect

Sound effects work the same way, in the `sfx` section of the same file:

```js
sfx: {
  splash: "assets/audio/splash.wav",
  // ...
},
```

The comment next to each name in `audio-config.js` says when it plays.

## Good to know

- Anything you leave as `null` keeps its generated sound.
- If a file is missing or won't play, the game quietly uses the generated sound instead.
- MP3 and M4A (AAC) play in every browser. OGG doesn't play on older iPhones.
- Keep music files under about 3 MB so the game still loads quickly on phones.
- Use music you made yourself or have a license for.
- Players set music and sound effect volume separately in Settings, and your files follow
  those sliders.
