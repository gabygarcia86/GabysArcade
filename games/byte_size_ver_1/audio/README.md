# Byte Size audio

The game makes its music and sound effects in code (`js/songs.js` and `js/audio.js`), so these folders are empty and nothing is missing. Follow this page to replace a sound with your own file. Only use music and sounds you have the rights to.

## Replace a sound

1. Save the file as **MP3** or **M4A**. Don't use OGG, Opus or WebM, because they don't all play on iPhones.
2. Put it in one of the folders below. Use lowercase names without spaces. The website is strict about capitals.
3. Add a line to [`tracks.js`](tracks.js):

```js
export const FILES = {
  music: { world1: "music/motherboard.mp3", boss: "bosses/boss_theme.mp3" },
  sfx: { jump: "player/jump.mp3", ui_ok: "ui/click.mp3" },
};
```

The name on the left decides when it plays. The folders only keep files tidy:

| Folder | For |
| --- | --- |
| `music/` | Music for the menu, map, levels and cutscenes |
| `bosses/` | Boss music and boss sounds |
| `player/` | Jumping, shooting, damage |
| `sfx/` | Enemies, pickups, traps |
| `ui/` | Menus |

If a file is missing or broken, the browser console shows a warning and the built-in sound plays instead.

## Music names

Music repeats, so use files that loop cleanly. Around 1 to 2 minutes and under 2 MB each keeps the game quick to load, because every listed file loads at the start.

| Name | Plays |
| --- | --- |
| `menu` | Main menu |
| `intro` | Opening story |
| `map` | World maps |
| `evolve` | Evolution film: while Byte changes, about 15 seconds |
| `evolved` | Evolution film: from the big flash to the end |
| `world1` to `world5` | The levels of each world |
| `bonus` | Bonus rooms and the warp room |
| `boss` | Bosses 1 to 4 |
| `final` | The Master Virus |
| `bsod` | Blue Screen of Death |
| `ending` | Ending and final score |

Your own files always play at normal speed. The built-in music speeds up when a system purge or memory flood starts and in the last boss's later phases.

## Sound effect names

| Group | Names |
| --- | --- |
| Moving | `jump` `double` `land` `spring` `slam` `slamLand` `fall` `splash` `door` |
| Weapons | `shoot_av` `shoot_spread` `shoot_beam` `shoot_charge` `shoot_big` (full charge) `shoot_binary` `chargeStart` `charged` `empty` `swap` |
| Hits | `hit` `clink` (shot bounces off) `kill` `boom` `bigBlast` `break` |
| Damage | `hurt` `armorHit` `armorBreak` `armorUp` (putting on firewall armor) `patch` `death` |
| Pickups | `byte` `gem` `pickup` `floppy` `weapon` `secret` `checkpoint` |
| Levels | `switch` `gate` `zap` `flame` `stomp` `crusher` `fuse` `ambush` `siren` `glitch` |
| Enemies | `aim` (charging a shot) `enemyShoot` `mail` `alert` `ding` |
| Bosses | `bossWarn` `bossLaugh` `bossIntro` `bossHit` `phase` `bossDefeat` |
| Menus and map | `ui_move` `ui_ok` `ui_back` `ui_no` `buy` `points` `type` `type_low` `step` `unlock` `warp` |
| Big moments | `levelComplete` `evolve` (ending) `gameOver` |
| Evolution film | `evoFind` `evoCharge` `evoTick` `evoGather` `evoCrack` `evoEyes` `evoCrown` `evoBurst` `evoLetter` |

Keep effects under a second or so, apart from the big moments, and start the sound right at the beginning of the file.

## Volume

- Players set music and sound volume under **Options > Sound**. The mute button at the top right silences everything.
- The overall balance is in `volumes()` in `js/audio.js`: `settings.music * 0.5` for music and `settings.sfx * 0.8` for effects.
- One loud file is best fixed in the file itself.

## Add a new sound

Add a function to `SFX` in `js/audio.js` under a new name, and play it with `sfx("name")`. New music goes in `SONGS` in `js/songs.js` and plays with `playMusic("name")`. Both can then be replaced through `tracks.js` too.
