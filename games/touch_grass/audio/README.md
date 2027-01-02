# Music and sounds for Touch Grass

The game makes all its music and sounds in code, so it is never silent and nothing here is required. When you
want your own music or sounds, put the files in these folders and write their names in
[audio-config.js](audio-config.js). No other code has to change.

```text
audio/
├── audio-config.js     Which file plays when
├── music/              Songs
├── ambience/           Sounds that go on and on: wind, rain, snow, grass, flying saucers
└── sfx/                Short sounds: steps, landing, buttons
```

Create a folder when you add its first file.

## Add music

1. Put the song in `audio/music/`, for example `audio/music/zen_morning.mp3`.
2. Open `audio-config.js` and write its name at `TRACKS`:

   ```js
   export const TRACKS = {
     menu: '',
     zen: 'zen_morning.mp3',
     timed: '',
   };
   ```

3. Reload the page and start Zen Mode.

| Entry | Plays in |
| --- | --- |
| `menu` | Main menu, workshop, leaderboards |
| `zen` | Zen Mode |
| `timed` | Timed Mode |

**One song** repeats without end. **Several songs** play one after the other, and then start again:

```js
zen: ['zen_morning.mp3', 'zen_evening.mp3', 'zen_night.mp3'],
```

An empty entry (`''`) plays the game's own music.

## Add sounds

Put short sounds in `audio/sfx/` and write their names at `SOUNDS`:

| Entry | Plays when |
| --- | --- |
| `step`, `stone` | A foot lands in the grass, or on a stone path |
| `servo` | The robot's joints move |
| `jump`, `land`, `roll` | The robot jumps, lands or rolls |
| `touch` | The hands reach into the grass |
| `point` | A floating number appears |
| `golden`, `goldenDone` | A golden tuft is found, and used up |
| `thunder` | Lightning strikes |
| `ufoArrive`, `ufoFound`, `ufoLeave` | The flying saucers of Zen Mode come in, one of them shines on the robot, and they shoot away |
| `tick` | Each of the last ten seconds |
| `finish`, `record` | The time is up, or there is a new best score |
| `start`, `click`, `back`, `buy`, `deny` | Menu buttons |
| `toot`, `squeak`, `fart`, `blast`, `balloon`, `wind` | The robot's fart jokes in the main menu, from a small one to lift-off |
| `burp`, `hic`, `ah`, `sneeze`, `giggle`, `kiss`, `whistle`, `snore` | His other noises there |
| `sleep`, `wake`, `dizzy`, `boing`, `pop`, `bonk`, `squish`, `quack`, `strum`, `tada`, `up`, `down` | Everything else that happens in his gags |

Give a sound several files and the game picks one at random each time. That works well for steps:

```js
step: ['step_grass_001.mp3', 'step_grass_002.mp3', 'step_grass_003.mp3'],
```

Put sounds that go on and on in `audio/ambience/` and write their names at `LOOPS`: `wind`, `rain`, `snow`,
`grass` and `ufo` (the hum of the flying saucers). The game makes them louder and softer with the weather, the robot's
speed and how near a saucer is.

## Files

- **Formats:** MP3 or M4A (AAC). Don't use OGG, Opus or WebM: iPhones and Macs may not play them.
- **Names:** lowercase, with `_` instead of spaces, such as `step_grass_001.mp3`. Write the name in
  `audio-config.js` exactly like the file, capitals included. A wrong capital works on Windows, but not online.
- **Loops:** a file in `ambience/`, or a song that plays alone, has to end the way it begins. MP3 adds a very
  short silence at both ends, so use M4A where you hear a gap.
- **Length and size:** songs at 128 to 160 kbps, about 1 MB a minute. Keep short sounds under two seconds and
  without silence at the start, or they play late.
- **When they load:** short sounds are fetched after the first tap, and a song when it is needed. A long song may
  start a few seconds late on a slow connection.
- Use only music and sounds that you made or have a license for.

## Volume

Players set the volume for everything, music, effects and nature in **Settings > Audio**. If one file is too loud
or too quiet next to the others, correct it at `LEVELS` in `audio-config.js`, under the name of its entry:

```js
export const LEVELS = { zen: 0.8, step: 0.5, rain: 1.4 }; // 1 = as it is
```

The balance between music, effects and nature is in `volumes()` in `src/core/AudioManager.js`.

## Add a new kind of sound

1. Add an entry to `SOUNDS`, for example `splash: 'splash.mp3'`.
2. Play it in the code with `audio.play('splash')`. `src/core/Game.js` has examples.

## When something is missing

If a file can't be found or opened, the game keeps running, plays its own sound instead and writes a line that
starts with "Sound file missing" in the browser's console (F12), with the full path it looked for.
