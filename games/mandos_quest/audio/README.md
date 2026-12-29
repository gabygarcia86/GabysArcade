# Adding your own audio

The menu, the cinematics, the boss battles and the credits play the music files in this folder. The level music and all sound effects are generated live with the Web Audio API. You can replace any of them, one at a time, and everything you don't replace keeps its generated sound.

| File | Plays |
| --- | --- |
| `Music - Main Menu.mp3` | On the main menu and its pages, and between levels, including Customize |
| `Music - Cinematics.mp3` | During the story scenes before and after each level, including the ending |
| `Music - Boss 1.mp3` to `Music - Boss 5.mp3` | During boss battles, one picked at random for each battle |
| `Music - End Credits.mp3` | During the credits, after the story and from the main menu |

Only use audio you made or have permission to use.

## Quick start

1. Put the file in this folder, for example `audio/music-menu.mp3`.
2. Open `js/audioConfig.js` and replace that sound's `null` (or its current file) with the path:

   ```js
   menu: "audio/music-menu.mp3",
   ```

3. Preview the game through a web server (see [Testing](#testing)), then push.

## Supported formats

| Format | Best for | Notes |
| --- | --- | --- |
| MP3 | Music and effects | Plays in every modern browser. The safest choice |
| M4A (AAC) | Music and effects | Plays in every modern browser, and often smaller than MP3 |
| WAV | Short effects | Plays everywhere and starts instantly. Too large for music |

Don't use OGG, Opus or WebM. Some iPhones and Macs can't play them.

## Recommended file names

Use lowercase letters and hyphens, with no spaces. GitHub Pages treats capitals as different letters, so the path in the config must match exactly.

```text
audio/
├── music-menu.mp3
├── music-level-01.mp3
├── music-level-02.mp3
├── music-boss.mp3
├── music-boss-gideon.mp3
├── music-space-01.mp3
├── sfx-blaster.wav
└── sfx-force-push.wav
```

## Menu music

In the `music` section of `js/audioConfig.js`:

```js
menu: "audio/music-menu.mp3",
```

These work the same way:

| Name | Plays during |
| --- | --- |
| `cinematic` | Story introductions and conclusions, including the ending |
| `ending` | The final completion screen, between the ending and the credits |
| `credits` | The credits, after the story and from the main menu |

## Level music

Each level has its own entry, from `level1` to `level13`, numbered as on the Galaxy Map. `level4`, `level8` and `level12` are the space battles:

```js
level1: "audio/music-level-01.mp3",
level2: "audio/music-level-02.mp3",
level4: "audio/music-space-01.mp3",
```

## Boss music

`boss` covers every boss that doesn't have its own track. With a list, each battle gets a random song. Every song plays once before any comes back, and the game remembers which ones were played between visits:

```js
boss: [
  { file: "audio/Music - Boss 1.mp3", volume: 0.6, blend: 2 },
  { file: "audio/Music - Boss 2.mp3", volume: 0.65, blend: 2 },
],
bossGideon: "audio/music-boss-gideon.mp3", // Overrides "boss" for this fight
```

| Name | Fight |
| --- | --- |
| `bossMudhorn` | Level 2: Mudhorn |
| `bossWarden` | Level 4: Warden Gunship |
| `bossReptavians` | Level 5: Nevarro Reptavians |
| `bossKrayt` | Level 7: Krayt Dragon |
| `bossBastion` | Level 8: Orbital Bastion |
| `bossMythosaur` | Level 9: Mythosaur |
| `bossGuardian` | Level 10: Imperial Guardian |
| `bossCommand` | Level 12: Gideon's Command Ship |
| `bossGideon` | Level 13: Moff Gideon |

## Sound effects

Effects go in the `sfx` section:

```js
blaster: "audio/sfx-blaster.wav",
forcePush: "audio/sfx-force-push.wav",
```

| Group | Names |
| --- | --- |
| Weapons | `blaster`, `pulse`, `heavy`, `disruptor`, `birds`, `rocket`, `flame`, `swing`, `hit`, `weaponSwitch`, `empty` |
| Darksaber | `saberOn`, `saberSwing`, `saberWave` |
| Movement | `jump`, `land`, `dodge`, `jetStart`, `jetpack`, `jetStop` |
| Baby G | `forcePush`, `forceFail`, `babyHappy`, `babyWorry` |
| Enemies | `enemyWarn`, `enemyShot`, `enemyMelee`, `enemyHit`, `enemyDown`, `droidDown`, `creature` |
| World | `hurt`, `explosion`, `crumble`, `door`, `mechanism`, `puck`, `pickup`, `checkpoint`, `transmission` |
| Boss introductions | `bossIntroMudhorn`, `bossIntroReptavians`, `bossIntroKrayt`, `bossIntroMythosaur`, `bossIntroGuardian`, `bossIntroGideon` |
| Boss attacks | `bossAttackMudhorn`, `bossAttackReptavians`, `bossAttackKrayt`, `bossAttackMythosaur`, `bossAttackGuardian`, `bossAttackGideon` |
| Results | `bossDown`, `levelComplete`, `gameOver`, `unlock` |
| Space weapons | `shipBlaster`, `shipLaser`, `shipMissile` |
| Space explosions | `shipPop` (small ships), `shipExplosion` (large ships), `shipBurst` (bombs and lightning) |
| Space ship | `shipHit`, `shipDown`, `shipRespawn`, `shieldUp`, `shieldHit` |
| Space upgrades | `capsule`, `upgrade` |
| Space bosses | `bossIntroWarden`, `bossIntroBastion`, `bossIntroCommand`, `shipBossShot`, `shipBeam` |
| Space results | `spaceComplete` |
| Menus | `hover`, `click` |
| Menu farts | `fart`, `fartSqueak`, `fartBig`, `fartTiny`, `fartNote1` to `fartNote4` (low to high, for the tune), `rumble` |
| Menu antics | `burp`, `gulp`, `ribbit`, `hiccup`, `sneeze`, `sneezeSmall`, `snore`, `pop`, `bubble`, `bonk`, `spin`, `slideUp`, `slideDown`, `flap`, `beep`, `disco` |

Keep effects short, with no silence at the start. `jetpack` repeats about ten times a second and `flame` about eleven, so give those two very short clips. In space, `shipBlaster` repeats about seven times a second while Fire is held, and needs the same.

## Volume

Players control Master, Music, Sound effects and Mute in **Options**.

To balance one file against the others, use the long form of its entry. `1` is normal volume.

```js
menu: { file: "audio/music-menu.mp3", volume: 0.8 },
blaster: { file: "audio/sfx-blaster.wav", volume: 1.4 },
```

Music loops by default. If a song fades in and out, `blend` overlaps its end with its start for that many seconds, so the loop has no gap. Leave it out for a file that already loops perfectly.

```js
menu: { file: "audio/music-menu.mp3", blend: 2 },
```

To play a track once, add `loop: false`:

```js
ending: { file: "audio/music-ending.mp3", loop: false },
```

The default slider positions are in `defaults()` in `js/saveManager.js`. They only affect players without a save.

## How the AudioManager works

`js/audioManager.js` handles all audio:

1. **It waits for the first tap, click or key press**, because browsers block sound until then.
2. **It loads effects at that moment.** Each configured effect is fetched and decoded once, then played from memory.
3. **It loads music when the track is needed** and plays it through Web Audio, so the volume sliders and mute also work on iPhones. A long song can take a moment to start the first time. The latest three songs stay in memory. A decoded song takes about 20 MB per minute of stereo, so keep tracks short enough to loop, about one to three minutes.
4. **It falls back automatically.** A `null` entry, a missing file or an unreadable file uses the generated sound.
5. **It never requests unconfigured files**, so sounds left as `null` cause no 404 errors.
6. **It limits repeats and voices**, so busy fights don't distort or slow down.
7. **It lowers music while paused** and stops audio while the tab is hidden.

Game code plays sounds by name, with `audio.sfx("blaster")` and `audio.music("level3")`.

## Testing

From the repository root:

```bash
python -m http.server 8000
```

Open <http://localhost:8000/>, then enter through the game's Coming Soon card. Your own music and effects can't load when you open `index.html` directly from disk, because browsers block `fetch` there.
