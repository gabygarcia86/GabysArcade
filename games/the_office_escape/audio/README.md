# The Office Escape: custom audio

The game makes all of its sounds in code (`src/audio/synth.js`), so it's complete with no audio files at all. Any sound, voice or piece of music can be replaced by a file of yours. If a file is missing or broken, the game logs a warning in the browser console and plays its own sound instead.

## Add or replace a sound

1. Put the file in the matching folder below.
2. Name it in [manifest.js](manifest.js), under the same heading.
3. Reload the game. There's nothing to build.

```js
export default {
  music:   { arcade: { src: "music/arcade.mp3", volume: 0.8 } },
  ambient: { office: { src: "ambient/air_conditioning.mp3", volume: 0.5 } },
  sfx:     { door: "sfx/door_open.mp3", collect: "sfx/collect.mp3" },
  characters: { ghost: "characters/ghost.mp3" },
  rooms:   { clock_room: { src: "rooms/clock_room.mp3", volume: 0.6 } },
  ui:      { click: "ui/click.mp3" },
};
```

A value is a path, or `{ src, volume, loop }`. `volume` is 0 to 1 (you can go a little higher for a quiet file). Music, ambience and room files loop unless you write `loop: false`. Only files named in `manifest.js` are ever downloaded.

## What goes where

| Folder | Heading | For | Names you can use |
| --- | --- | --- | --- |
| `music/` | `music` | Background music | `menu`, `arcade` (last room), `credits`, `disco` (Disco Office), `rainbow` (Rainbow Room), `elevator` |
| `ambient/` | `ambient` | Room tone under everything | `office` (most rooms), `spooky` (spooky rooms) |
| `sfx/` | `sfx` | Doors, objects, collectibles, events | See the lists below |
| `characters/` | `characters` | Voices, used instead of the mumbling | `person`, `tiny`, `giant`, `robot`, `phone`, `pa` (announcements), `ghost`, `duck` |
| `rooms/` | `rooms` | Music or ambience for one room | Any room id from [templates.js](../src/data/templates.js), such as `clock_room`, `banana_room`, `boss_office` |
| `ui/` | `ui` | Menu sounds | `click`, `hover`, `open`, `close` |

### Names for `sfx`

- **Doors:** `door`, `doorshut`, `locked`, `unlock`, `bookcase` (secret door), `ding`, `liftdoor`, `lift`, `shutter`
- **Collectibles and clues:** `collect`, `key`, `clue`, `coin`, `tada`, `victory`, `insert` (the last arcade machine)
- **Using things:** `drawer`, `print`, `jam`, `shred`, `staple`, `type`, `beep`, `digit`, `error`, `buzz`, `pickup`, `ring`, `ringsoft`, `modem`, `glug`, `flush`, `spray`, `rustle`, `zap`
- **Movement:** `step`, `farstep`, `slip`, `thud`, `bump`, `punch` (the Roach Room), `scrape`, `boing`, `dig` (mining in the Blocky Room), `brickclick` (toy bricks), `whoosh`, `squeak`, `creak`
- **Characters and animals:** `fart`, `snore`, `quack`, `ducksqueak`, `cluck`, `squawk`, `noot`, `hamster`, `roar`, `robot`, `ow`, `cheer`, `ringbell` (the boxing bell), `bleat`, `munch` (the Big Cheese eating), `neigh` (the Rainbow Room's unicorn)
- **Spooky:** `ghost`, `whisper`, `vanish`, `sting`, `scuttle`, `vent`, `musicbox`, `alarm`
- **Everything else:** `pop`, `splash`, `spark`, `horn`, `tick`, `chime`, `tuba`, `race`, `fire` (the main menu logo catching fire, about 3 seconds), `plop` (poops landing in the menu logo's poop rain)

One recorded voice plays for every line that kind of character says, so short mumbles work better than real sentences.

## Formats

- **MP3** works everywhere: 44.1 kHz, 128 to 192 kbps for music, 96 to 128 kbps mono for effects.
- `.m4a` and `.wav` also work. Avoid `.ogg`: older iPhones can't play it.
- Keep effects under 100 KB and music under about 3 MB. Phones download them over mobile data.
- For loops, trim the silence at both ends so the repeat can't be heard.
- Use lowercase names with underscores. The website treats `Door.mp3` and `door.mp3` as different files, even though Windows doesn't.
- Only add audio you made or have a license for.

## Change the volume in code

| What | Where |
| --- | --- |
| One file | `volume` in [manifest.js](manifest.js) |
| Starting levels for master, effects and music | `settings` at the top of `constructor` in [src/game.js](../src/game.js) (`master`, `sfx`, `music`) |
| How far sounds carry | `refDistance` and `rolloffFactor` in `route()` in [src/audio/audio.js](../src/audio/audio.js) |
| One use of a sound in a room | The `vol` option: `r.sfx("door", x, y, z, { vol: 0.5 })` |

## Add a completely new sound

1. Add the file and name it under `sfx`, for example `kazoo: "sfx/kazoo.mp3"`.
2. Add a built-in version with the same name to `SFX` in [src/audio/synth.js](../src/audio/synth.js), so the game still has a sound if the file can't load. One line is enough: `kazoo: (k) => k.tone(440, 0.3, { type: "sawtooth" }),`
3. Play it in a room: `r.sfx("kazoo", x, y, z)`.

For a new piece of music, add it under `music`, add a loop of the same name to `LOOPS` in `synth.js`, and set `r.music = "name"` in the room's `build(r)`.

Music and sound only start after the player's first click, tap or key press, because browsers don't allow anything earlier.
