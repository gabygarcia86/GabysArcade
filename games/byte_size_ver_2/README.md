# Byte Size Ver. 2.0

An isometric action platformer set inside a computer, and the sequel to Byte Size Ver. 1.0. You are Byte, eight bits of courage with a dusty antivirus gun. Run, jump and shoot through five worlds and 25 levels, beat five bosses and grow from a Byte into a Terabyte.

The game runs straight from its files: no build step and no installation. It's listed as **Coming Soon** in the arcade.

- [How to play](#how-to-play)
- [Controls](#controls)
- [Run it on your computer](#run-it-on-your-computer)
- [Set up the leaderboard](#set-up-the-leaderboard)
- [Add your own music and sounds](#add-your-own-music-and-sounds)
- [Change the game](#change-the-game)
- [Edit the art](#edit-the-art)
- [Test it](#test-it)
- [Publish it](#publish-it)

More detail: [levels](tools/README.md), [art](art_source/README.md), [every sprite and animation](art_source/SPRITES.md), [audio](audio/README.md).

## How to play

- **Goal:** reach the power portal at the end of each level. Four levels open the world's boss, and beating the boss opens the next world.
- **World maps:** walk along the dotted paths. Besides levels, there are upgrade stations, save points, disk vaults, hidden paths and doors to the other worlds.
- **Evolution:** every world boss makes you bigger, with new looks and a new ability:

| Form | After | New ability |
| --- | --- | --- |
| Byte | Start | Run, jump and shoot |
| Kilobyte | The Trojan Horse | Double jump |
| Megabyte | The Email Scam | Dash, also through enemies |
| Gigabyte | Binary Beast | Ground slam (Dash in the air) |
| Gigabyte, overclocked | H.I.V. (Hacker-Invasion Virus) | Shockwave slam, and you start with a shield |
| Terabyte | The Digital Corruption | Triple jump and unlimited weapon energy |

- **Health:** you start with 3 hearts and can have up to 10. A shield plate from the **firewall** takes a hit before your hearts do. The firewall has four upgrades, which add plates and resistances.
- **Lives:** without hearts you go back to the last checkpoint and lose a life. Safe mode protects you there until you move or shoot. Without lives, you get the Blue Screen of Death and Game Over. Falling costs a heart.
- **Weapons:** the AV Blaster never runs out. The Firewall Cannon, Bug Buster, Data Disruptor and Quantum Cleaner are found in levels 1-3, 2-2, 3-2 and 4-2 and use energy, which refills by itself.
- **Floppy disks:** every level hides three, 75 in total. Nine from one world open its disk vault. Some are only within reach of a later form.
- **Secrets:** cracked walls break when shot. Purple floppy portals, hidden in one level of each world, lead to five secret areas. They hold bonus disks and other rewards, and finishing one of the first four opens a warp to the next world.
- **Upgrades:** pay with bytes and silicon chips. Chips come from data fragments, disk vaults and every new rank.
- **Score:** quick hits without a break build a combo that multiplies points up to five times. Only your best run of each level counts, plus one-time rewards, so replaying can't be used to farm points.

Progress saves by itself in your browser, at every checkpoint too. **Settings > Game** can erase it. It asks first.

## Controls

| Action | Keyboard and mouse | Gamepad | Touch |
| --- | --- | --- | --- |
| Move | WASD or arrows | Left stick or D-pad | Joystick |
| Jump (hold to go higher) | Space | A / Cross | JUMP |
| Shoot | Left mouse button or X | X / Square or right trigger | SHOOT |
| Dash, slam in the air | Shift or C | B / Circle | DASH |
| Change weapon | Q and E, right mouse button or wheel | Shoulder buttons | GUN |
| Enter a level, close a message | Enter | A / Cross | Play button, or tap the level |
| Pause | Esc or P | Start | Pause button |

- With the mouse, Byte shoots toward the pointer. With keys, gamepad or touch he shoots where he's facing and helps you aim.
- **Settings > Controls** changes any key. There you can also choose whether the direction keys follow the screen or the tiles.
- **Settings > Touch** sets the size and transparency of the touch buttons. **Edit touch layout** lets you drag every control and resize it with − and +. **Restore default layout** puts everything back.
- **Settings > Graphics** has Auto, Low, Medium, High and Ultra, plus switches for shadows, colored lights, surface detail, glow and particles. When frames stay slow, the game lowers its resolution by itself.
- **Settings > Game** turns off screen shake, flashes and hints.
- Pause, sound and full screen are always at the top right. While Settings or the touch layout editor is open, the pause button is dimmed, so the game can't start by accident.
- The game opens on a splash screen. **Start Game** (or a tap, click or key press anywhere on it) goes full screen, turns a phone or tablet to landscape and starts the music, then the menu opens. iPhones don't allow full screen, so there the game fills the page.
- It's only played in landscape. Where the browser can't turn the screen (iPhones and iPads), a "Turn your device" screen covers the game while it's held upright, and a level pauses.

## Run it on your computer

Double-clicking `index.html` doesn't work, because browsers block parts of the game when it's opened straight from a folder. Start a small web server first. You need [Node.js](https://nodejs.org).

**1. Open a terminal.** In VS Code, choose **Terminal > New Terminal**.

**2. Start the server.** Paste these two lines and press Enter:

```powershell
cd E:\GIT\GabysArcade
npx.cmd http-server -p 8080 -c-1
```

The first time, it may ask `Ok to proceed? (y)`. Type `y` and press Enter. It's ready when it says `Hit CTRL-C to stop the server`.

**3. Open the arcade.** In your browser, go to <http://localhost:8080/>.

**4. Start the game.** Scroll down to **Coming Soon**, choose **Byte Size Ver. 2.0** and enter your PIN.

**5. Stop the server when you're done.** Click in the terminal and press **Ctrl+C**.

For the next 12 hours, that browser doesn't need the PIN and you can go straight to <http://localhost:8080/games/byte_size_ver_2/>. After changing a file, refresh the page.

If something doesn't work, see the table in the [README of Ver. 1.0](../byte_size_ver_1/README.md#if-it-doesnt-work). The steps are the same.

## Set up the leaderboard

Do this once, and again whenever the SQL file changes:

1. Open the arcade's Supabase project and go to **SQL Editor > New query**.
2. Paste all of [`database/supabase-setup.sql`](database/supabase-setup.sql) and choose **Run**. It should say "Success. No rows returned".
3. Open **Leaderboard** in the game. It should say that there are no scores yet.
4. Finish a level, choose **Leaderboard > Submit my score** and check that your name appears, highlighted.

Until then, the game says that the online leaderboard isn't set up yet and keeps scores on the device. Without a connection it does the same, so a problem never stops the game.

- **Settings:** the project address and key are in `js/supabase-config.js`. The publishable key is meant to be public. Never put a `service_role` or secret key in this game.
- **Remove a score:** the queries at the end of the SQL file show how. Paste one into a new query without the dashes.
- **Can scores be trusted?** Not fully. They're counted in the player's browser, so somebody with technical knowledge could send a made-up one. The database refuses impossible scores, rude names and floods (one score per name every 20 seconds, 30 a minute in total). Real protection would need a Supabase Edge Function that checks each game on the server.

## Add your own music and sounds

The game makes all its music and sounds in code, so it needs no audio files. To replace one, put an MP3 or M4A file in `audio/` and add one line to `audio/tracks.js`. [`audio/README.md`](audio/README.md) lists every name, with the recommended quality.

## Change the game

```text
index.html, css/     The page and its look
js/                  The game
js/levels/           Levels 01 to 25, secret areas s1 to s5, and the world maps (maps.js)
assets/              Sprite sheets and the font that the game loads
audio/               Your own music and sounds
database/            SQL for the leaderboard
art_source/          Editable art projects, not published
tools/, tests/       Level checker, preview and tests, not published
```

| What | Where |
| --- | --- |
| Points, hearts, lives, movement, worlds, graphics presets | `js/config.js` |
| Weapons, upgrades and prices, enemy health and speed, level names, jokes | `js/data.js` |
| How enemies behave | `js/enemies.js` |
| Bosses: health, phases and attacks | `js/bosses.js` |
| Traps, crates, gates and other things in levels | `js/objects.js` |
| Levels and maps | `js/levels/`, see the [level guide](tools/README.md) |
| Evolution films after every boss: words, colors, shows, power demos | `js/evolution.js` |
| Other films: opening, ending, credits | `js/cutscenes.js` |
| Menus, display while playing | `js/menus.js`, `js/hud.js`, `css/style.css` |
| Music and sound effects | `js/songs.js`, `js/audio.js` |
| Graphics: light, shadows, glow | `js/gl.js` |

## Edit the art

Every character, enemy, boss, object and floor is a Sprite Stacker Studio model. The projects are in `art_source/sprite_stacker/`. [`art_source/README.md`](art_source/README.md) explains how to change one and export it again.

## Test it

From this folder, with Node 22 or newer:

```text
node tools/check-levels.mjs        every level, disk and secret can be reached
node tests/checkpoints.mjs         nothing hurts a player who has just come back
node tests/guns.mjs                every shot leaves the tip of the gun and hits what it should
node tests/enemies.mjs             every enemy attacks and can be beaten
node tests/bosses.mjs              a simple robot beats all five bosses
node tests/films.mjs               every boss leads to its evolution film, in Chrome
node tests/shell.mjs               menus, saving, pausing, touch, typing, graphics and sound, in Chrome
```

To watch a film without beating a boss, start the web server and open <http://localhost:8080/games/byte_size_ver_2/tools/film.html>.

Add a name to run only a part, for example `node tests/shell.mjs pause touch`. The browser tests can't reach the internet, so they never send anything to Supabase.

## Publish it

GitHub Pages publishes whatever is pushed to `main`, apart from `art_source/`, `tools/`, `tests/`, `.md` and `.sql` files. Before that:

1. Run the SQL, and play the game on a real phone, with sound.
2. Put your icons in `icon/`. A finished set is ready in `art_source/icon/`.
3. Follow "Move a game from Coming Soon to the public library" in the arcade's main README.

Every path is relative and in lowercase, so the game works in any folder of the site.
