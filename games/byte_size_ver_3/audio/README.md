# Byte Size Ver. 3.0: music and sound

The game makes all of its music and sound effects in code (`src/core/audio.js` and `src/core/songs.js`), so this folder can stay empty and nothing has to download. Any of them can be replaced with a file.

This is for the developer. Players can't add music, and the game doesn't mention it.

## Replace a song or a sound

1. Save the file as **MP3** or **M4A (AAC)**. Don't use OGG, Opus or WebM: Safari can't play them all.
2. Put it in a folder here, for example `audio/music/` or `audio/player/`. The folder is only for tidiness.
3. Open `audio/tracks.js` and add one line with the name from the lists below:

```js
export const FILES = {
  music: { world1: "music/motherboard.mp3" },
  sfx: { jump: "player/jump.mp3" },
};
```

That's all: no other code changes. Names and paths are case-sensitive online. If a file is missing or broken, the browser console shows a warning and the built-in sound plays.

- **Music** loops from end to start, so trim silence at both ends. 128 kbps is plenty.
- **Effects** should start right away and be short, about 0.05 to 1.5 seconds. Every effect file downloads when the game starts, so keep them small.
- Only use music and sounds you made or have the rights to.

## Songs

| Name | Plays in |
| --- | --- |
| `menu` | Splash screen and main menu |
| `hub` | The Computer Core (overworld) |
| `world1` to `world5` | The levels of each world |
| `matrix` | The Matrix, the bonus world |
| `secret` | Timed secret levels |
| `boss` | The bosses of worlds 1 to 4 |
| `final` | The Master Corruptor |
| `intro` | Opening film |
| `danger` | The boss entrances and the infection scene |
| `evolve` | Byte's evolutions |
| `victory` | After a boss is beaten |
| `ending` | The ending |
| `bsod` | The blue Game Over screen |

## Sound effects

| Folder | Names |
| --- | --- |
| `player/` | `step` `jump` `double` `land` `bump` `dash` `hover` `slam` `spring` `hurt` `shield` `shieldUp` `resist` `fall` `splash` `death` |
| `player/` (AV Gun) | `shot_blaster` `shot_rapid` `shot_spread` `shot_pulse` `shot_firewall` `charge_up` `charge_full` `empty` `swap` `locked_gun` `wallHit` |
| `enemies/` | `spot` `warn` `hit` `clank` `kill` `stompFoe` `spit` `throw` `beam` `popup` `charge` `whoosh` `dig` `blink` `roar` `spawn` `steal` `ambush` `cleared` |
| `bosses/` | `bossIntro` `bossRoar` `neigh` `bossWarn` `bossBeam` `bossHit` `shieldHit` `bossStun` `bossPhase` `bossDying` `bossDead` `stomp` `mail` `notify` `overload` `glitch` |
| `collectibles/` | `byte` `pickup` `heart` `floppy` `weapon` `life` `secret` `combo` |
| `environment/` | `crate` `crateHit` `wall` `fuse` `boom` `bigBoom` `click` `button` `flip` `gate` `locked` `tick` `vent` `zap` `laserOn` `crush` `crumble` `checkpoint` `portal` `warp` `rise` `countdown` |
| `ui/` | `ui_move` `ui_ok` `ui_back` `ui_no` `ui_open` `buy` `unlock` `walk` `levelUp` `stamp` |
| `cinematics/` | `boot` `powerOn` `powerOff` `crowd` `sneeze` `type` `type_pip` `type_low` `levelComplete` `gameOver` `evoFind` `evoTick` `evoEyes` `evoCrown` `evoCharge` `evoGather` `evoCrack` `evoBurst` `evoLetter` |
| `gags/` (poking Byte in the main menu) | `toot` `toot_squeak` `toot_long` `toot_tiny` `toot_note` `hiss` `strain` `jet` `inflate` `deflate` `hic` `gasp` `giggle` `squeak` `boing` `slip` `splat` `plop` `flush` `snore` `bubble` `cluck` `whistle` `ratchet` `tada` `musicbox` `groove` `heehee` |

`node tests/check_sounds.mjs` checks that every name the game uses exists.

## Change the volume, or add something new

- **Overall balance:** `volumes()` in `src/core/audio.js`. `0.5` is the music, `0.8` the effects, and both are multiplied by the player's sliders.
- **One built-in song:** its `vol` in `src/core/songs.js`. Notes, tempo and instruments are there too.
- **One built-in effect:** the `vol` values in its line under `const SFX` in `src/core/audio.js`.
- **One of your files:** make the file itself louder or quieter.
- **A new effect:** add a line under `const SFX`, then call `sfx("name")`, or `sound("name", place)` to make it quieter with distance.
- **A different song for one level:** add `music: "name"` to the level in `src/levels/`.
- **A new song:** add it to `src/core/songs.js`.

## Safari

iPhones, iPads and Macs need special care, and `src/core/audio.js` already handles it: the silent switch doesn't mute the game, sound starts inside a tap, and it comes back after a call, Siri or a locked screen. Keep the listeners in `initAudio()` when changing that file.
