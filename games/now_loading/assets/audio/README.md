# Custom music and sounds

Now Loading... makes all of its music and sound effects in code while it runs, so this
folder starts out empty. You can replace any of them with your own audio files.

## Add a music track

1. Put the file in this folder, for example `assets/audio/menu-theme.mp3`.
2. Open `js/audioConfig.js`.
3. Replace `null` next to the track with the file's path:

   ```js
   music: {
     menu: "assets/audio/menu-theme.mp3",
     gameplay: "assets/audio/gameplay.mp3",
     boss: null,
     endless: null,
     results: null,
   },
   ```

4. Reload the game.

| Track | When it plays |
| --- | --- |
| `menu` | Main menu, game list, settings, statistics, leaderboard |
| `gameplay` | Every mini-game that doesn't have its own track |
| `boss` | Boss games 46 to 49. If you leave it `null`, they use your `gameplay` track |
| `endless` | Endless Mode and game 50. If you leave it `null`, they use your `gameplay` track |
| `results` | Victory, failure and Game Over screens |

Music loops. If a track is quieter than the rest, give it a volume boost:

```js
gameplay: { file: "assets/audio/gameplay.mp3", volume: 1.4 },
```

## Give one mini-game its own track

Add the game's id to the `games` section. The ids are in `js/registry.js`
(for example `spinning-potato` or `boss-100`):

```js
games: {
  "spinning-potato": "assets/audio/potato-polka.mp3",
  "boss-100": { file: "assets/audio/final-boss.mp3", volume: 1.2 },
},
```

Loading Rhythm (game 37) always uses its generated song, because the notes are timed to it.

## Replace a sound effect

Sound effects work the same way, in the `sfx` section of the same file:

```js
sfx: {
  win: "assets/audio/fanfare.wav",
  coin: "assets/audio/coin.wav",
  // ...
},
```

The comment next to each name in `audioConfig.js` says when it plays. The file lists the
most common ones; you can add any other name the games use (`jump`, `laser`, `zap`,
`powerup`, `glitch`, `boing` and more, see the `sfx()` function in `js/audioManager.js`).

## Good to know

- Anything you leave as `null` keeps its generated sound.
- If a file is missing or won't play, the game quietly uses the generated sound instead.
- Paths start from the game's folder (`games/now_loading/`), so they begin with `assets/audio/`.
- MP3 and M4A (AAC) play in every browser. OGG doesn't play on older iPhones.
- Keep music files under about 3 MB so the game still loads quickly on phones.
- Use music you made yourself or have a license for.
- Players set master, music and sound effect volume separately in Settings, and your files
  follow those sliders.
