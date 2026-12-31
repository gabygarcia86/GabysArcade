# Music and sound effects

Snow Free 3D makes all its music and sounds in code, so this folder holds no sound files. You can
add your own files here, and the game plays them instead of the built-in ones.

## Add your own music

1. Put the file in this folder, for example `assets/audio/ride.mp3`. Use **MP3 or M4A (AAC)**.
   OGG, Opus and WebM don't play everywhere on iPhones and iPads.
2. Write its name in `music-config.js`:

   ```js
   export const TRACKS = {
     menu: 'menu.mp3',
     ride: 'ride.mp3',
     bigfoot: '',
   };
   ```

3. Reload the game. A name that's left empty keeps the built-in song.

| Name | Plays |
| --- | --- |
| `menu` | In the main menu and shops |
| `ride` | During a run |
| `bigfoot` | While Bigfoot is chasing the player |

Songs repeat, so use a file that starts again without a gap. Keep each one under about 2 MB
(128 kbps is fine), because phones download it when it first plays.

Only add music that you made or have the rights to.

## Add your own sound effects

Put the file in this folder and add its name to `SOUNDS` in `music-config.js`:

```js
export const SOUNDS = {
  token: 'token.mp3',
  crash: 'crash.mp3',
};
```

| Where | Names |
| --- | --- |
| Menus | `click`, `back`, `no`, `start`, `buy`, `over`, `record`, `count` |
| Riding | `jump`, `pop` (perfect jump off a ramp), `launch`, `spin`, `land`, `rough` (bad landing), `whoosh` (close call) |
| Hits | `crash`, `wood`, `rock`, `smash` (snowmen and gates) |
| Points | `token`, `crystal`, `trick`, `combo`, `heart` |
| Gags in the main menu | `fart`, `poke` (the tap itself), `hush`, `strain`, `whistle`, `slidedown`, `dizzy`, `sniff`, `gasp`, `ah`, `choo`, `giggle`, `cluck`, `crack`, `peep`, `beep`, `powerdown`, `boot`, `hello`, `shake`, `mutter`, `drum`, `tada`, `ding`, `yawn`, `snore` |
| Bigfoot | `warn`, `roar`, `grunt`, `lunge`, `step`, `pant`, `caught`, `escape` |

One file for `fart` replaces every fart, also the ones that play a tune.

Short files work best. The game raises the pitch of some of them, such as `token` when the player
picks up several in a row. The wind and the sound of the board follow the rider's speed, so they're
always made in code.

If a file is missing, the game writes a warning in the browser's console and plays the built-in
sound.

## Change volumes and the built-in sounds

| What | Where |
| --- | --- |
| Starting volume of music and sound effects | `settings` in `js/storage/save.js` (`music`, `sfx`) |
| How loud music is against everything else | `volumes()` in `js/audio/audio.js` |
| One built-in sound | `play()` in `js/audio/audio.js` |
| Wind, board and ice | `ride()` in `js/audio/audio.js` |
| The built-in songs: speed, chords, melody, drums | `SONGS` in `js/audio/music.js` |

Players set music and sound effects separately in **Settings > Sound**.
