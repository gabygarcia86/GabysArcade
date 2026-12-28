# Byte Size Ver. 2.0 audio

The game makes all its music and sound effects in code (`js/songs.js` and `js/audio.js`). All of it is original, so these folders are empty and nothing is missing. Follow this page to replace a sound with your own file. Only use music and sounds you have the rights to.

## Replace a sound

1. Save the file as **MP3** or **M4A (AAC)**. Don't use OGG, Opus or WebM, because they don't all play on iPhones.
2. Put it in one of the folders below. Use lowercase names without spaces. The website is strict about capitals.
3. Add a line to [`tracks.js`](tracks.js):

```js
export const FILES = {
  music: { world1: "music/galaxy.mp3", boss: "bosses/boss_theme.mp3" },
  sfx: { jump: "player/jump.mp3", shot_blaster: "player/shot.m4a" },
};
```

The name on the left decides when the sound plays. The folders only keep the files tidy:

| Folder | For |
| --- | --- |
| `music/` | Music for the menu, maps, worlds and secret areas |
| `player/` | Jumping, weapons, damage |
| `enemies/` | Enemy sounds |
| `bosses/` | Boss music and boss sounds |
| `collectibles/` | Bytes, disks, hearts, crates |
| `environment/` | Springs, gates, traps, checkpoints |
| `ui/` | Menus |
| `cinematics/` | Film music, evolutions, talking, big moments |

A file that's missing or broken never stops the game. The browser console shows a warning and the built-in sound plays instead.

## Recommended quality

| | Music | Sound effects |
| --- | --- | --- |
| Format | MP3 or M4A, stereo | MP3 or M4A, mono is fine |
| Quality | 128 to 192 kbit/s, 44.1 kHz | 96 to 128 kbit/s, 44.1 kHz |
| Length | 1 to 3 minutes, cut so that it repeats cleanly | Under a second, apart from big moments |
| Size | Under 3 MB | Under 50 KB |
| Loudness | About -16 LUFS, no clipping | Peaks around -3 dB, no silence at the start |

A song is downloaded when it's first needed. Sound effects are downloaded at the start, so keep them small.

## Music names

| Name | Plays |
| --- | --- |
| `menu` | Main menu |
| `map` | World maps |
| `world1` | Graphics Card Galaxy |
| `world2` | RAM City |
| `world3` | CPU Core |
| `world4` | Motherboard Madness |
| `world5` | Hard Drive Hell |
| `secret` | The five secret areas |
| `boss` | Bosses of worlds 1 to 4 |
| `final` | The Digital Corruption |
| `intro` | Opening film |
| `danger` | Opening film, when the alarm goes off |
| `evolve` | Evolution films, until the transformation |
| `evolved` | Evolution films, when the new form appears |
| `ending` | Ending and final statistics |
| `bsod` | Blue Screen of Death and Game Over |

Your own files always play at normal speed. The built-in music speeds up in later boss phases and when the danger rises in a level.

## Sound effect names

| Folder | Names |
| --- | --- |
| `player/` | `step` `jump` `double` `land` `bump` `dash` `slamStart` `slam` `counter` `hurt` `shield` `resist` `shieldUp` `death` `fall` `splash` `shot_blaster` `shot_cannon` `shot_buster` `shot_disruptor` `shot_quantum` `empty` `swap` `locked_gun` |
| `enemies/` | `hit` `clank` `kill` `stompFoe` `spot` `warn` `spit` `throw` `beam` `popup` `charge` `whoosh` `dig` `blink` `neigh` `roar` `spawn` `thud` |
| `bosses/` | `bossIntro` `bossRoar` `bossWarn` `bossBeam` `bossHit` `bossStun` `bossPhase` `bossDying` `bossDead` `shieldHit` `stomp` `mail` `notify` `overload` `glitch` |
| `collectibles/` | `byte` `pickup` `heart` `floppy` `weapon` `life` `secret` `combo` `points` `crate` `crateHit` `chest` |
| `environment/` | `fuse` `boom` `bigBoom` `wall` `spring` `updraft` `click` `button` `gate` `door` `locked` `tick` `vent` `zap` `crush` `crumble` `checkpoint` `warp` `rise` `ambush` `cleared` |
| `ui/` | `ui_move` `ui_ok` `ui_back` `ui_no` `ui_open` `buy` `unlock` `walk` `levelUp` `stamp` `type` `type_pip` `type_low` |
| `cinematics/` | `levelComplete` `gameOver` `crackle` `evoFind` `evoCharge` `evoTick` `evoGather` `evoCrack` `evoEyes` `evoBurst` `evoCrown` `evoLetter` `boot` |

## Volume

- Players set music and sound volume under **Settings > Sound**. The mute button at the top right silences everything.
- The overall balance is in `volumes()` in `js/audio.js`: `settings.music * 0.5` for music and `settings.sfx * 0.8` for effects.
- Each built-in song has its own `vol` in `js/songs.js`. One loud file of your own is best fixed in the file itself.

## Add a new sound

Add a function to `SFX` in `js/audio.js` under a new name and play it with `sfx("name")`. New music goes in `SONGS` in `js/songs.js` and plays with `playMusic("name")`. Both can then be replaced through `tracks.js` too.
