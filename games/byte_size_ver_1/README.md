# Byte Size Ver. 1.0

A pixel-art platformer set inside a computer. You are Byte, eight bits of courage with a gun made of antivirus software. Run, jump and shoot through 25 levels, beat five bosses and grow from a Byte into a Terabyte.

The game runs straight from its files: no build step and no installation. It's listed as **Coming Soon** in the arcade.

- [How to play](#how-to-play)
- [Controls](#controls)
- [Run it on your computer](#run-it-on-your-computer)
- [Set up the leaderboard](#set-up-the-leaderboard)
- [Add your own music and sounds](#add-your-own-music-and-sounds)
- [Change the game](#change-the-game)
- [Test it](#test-it)
- [Publish it](#publish-it)

More detail: [game design](docs/GAME_DESIGN.md), [technical specs](docs/TECHNICAL_SPECS.md), [art guide](docs/ASSET_GUIDE.md), [leaderboard database](database/README.md), [audio](audio/README.md).

## How to play

- **Goal:** reach the portal at the end of each level. Five levels open the world's boss, and beating the boss opens the next world.
- **Evolution:** each of the first four bosses makes you one size bigger, with a new ability. The Master Virus stays locked in until you've beaten all four.
- **Armor:** you start every level, and every restored checkpoint, without armor. Look for it: a **firewall patch** (orange brick shield) blocks one hit, and **firewall armor** (the glowing breastplate) fills all your armor slots. Every level and every boss arena has a suit.
- **Enemies shoot back:** they stop and charge up a glowing shot first, so watch for the glow. You can shoot down bombs, mines and the little viruses that follow you.
- **Health:** armor takes hits first, then your hearts. When the hearts run out you get the Blue Screen of Death, where you can restore the last checkpoint, restart, go to the map or send in your score.
- **Floppy disks:** every level hides three. Finding all three gives extra points and turns the level gold on the map.
- **Secrets:** weak blocks, hidden rooms, a bonus room in every world and warp doors that skip ahead.
- **Upgrades:** bytes give Byte Points (BP), and silicon chips are hidden in levels and won from bosses. Spend both under **Upgrades**, from the main menu or the map.
- **Score:** only your best run of each level counts, plus one-time rewards for disks, secrets, bosses and warps. Replaying a level can raise your best but can't be used to farm points.

Progress saves by itself in your browser. **Options > Game** can erase it. It asks first.

## Controls

| Action | Keyboard and mouse | Gamepad | Touch |
| --- | --- | --- | --- |
| Move | Arrows or A / D | Stick or D-pad | Direction pad |
| Jump (hold to go higher) | Space | A / Cross | JUMP |
| Shoot (hold to charge the Malware Buster) | Z or left mouse button | X / Square or right trigger | SHOOT |
| Change weapon | X or right mouse button | Y / Triangle or right shoulder | GUN |
| Climb up, open a door | Up or W | Up | Up on the pad |
| Climb down, Data Slam in the air | Down or S | Down | Down on the pad |
| Drop through a thin platform | Down + jump | Down + jump | Down + JUMP |
| Pause | Esc or P | Start | Pause button |

- Change any key under **Options > Controls**.
- **Options > Touch** sets the size and transparency of the touch buttons. **Edit touch layout** lets you drag every control and resize it with − and +. **Restore default layout** puts everything back.
- Pause, sound and full screen are always at the top right. While Options or the touch layout editor is open, the pause button is dimmed, so the game can't start by accident. Go back to the Paused screen to resume.
- The game opens on a splash screen. **Start Game** (or a tap, click or key press anywhere on it) goes full screen, turns a phone or tablet to landscape and starts the music, then the menu opens. iPhones don't allow full screen, so there the game fills the page.
- It's only played in landscape. Where the browser can't turn the screen (iPhones and iPads), a "Turn your device" screen covers the game while it's held upright, and a level pauses.
- **Options > Game** can turn off screen shake and flashing.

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

**4. Start the game.** Scroll down to **Coming Soon**, choose **Byte Size Ver. 1.0** and enter your PIN.

**5. Stop the server when you're done.** Click in the terminal and press **Ctrl+C**.

Keep the terminal open while you play. After changing a file, refresh the page to see the change.

For the next 12 hours, that browser doesn't need the PIN and you can go straight to <http://localhost:8080/games/byte_size_ver_1/>.

### If it doesn't work

| Problem | Fix |
| --- | --- |
| The browser says it can't connect | The server isn't running. Do step 2 again and leave the terminal open |
| "Address already in use" | Another server is using 8080. Use `-p 8081` in step 2 and `localhost:8081` in the address |
| "npx.cmd is not recognized" | Install Node.js, then close and reopen VS Code |
| "npx.cmd: command not found" on a Mac or in Git Bash | Type `npx` instead of `npx.cmd`, and use your own folder in the `cd` line |
| The game's address sends you to the Home page | Enter the PIN there first (step 4) |
| The page is a list of files, or a 404 | The server started in the wrong folder. Press Ctrl+C and paste both lines from step 2 |

Don't use `python -m http.server` for this game. In testing it sometimes dropped files, and then the game didn't load properly.

## Set up the leaderboard

Do this once, and again whenever the SQL file changes:

1. Open the Supabase project and go to **SQL Editor > New query**.
2. Paste all of [`database/supabase_leaderboard.sql`](database/supabase_leaderboard.sql) and choose **Run**.
3. Open **Leaderboard** in the game. It should say that there are no scores yet.

Until then the game says that the online leaderboard isn't set up yet and keeps scores on the device. [`database/README.md`](database/README.md) explains the settings, how to test, how to remove a score, and why scores can't be fully trusted.

## Add your own music and sounds

The game makes all its music and sounds in code, so it needs no audio files. To replace one, put an MP3 or M4A file in `audio/` and add one line to `audio/tracks.js`. [`audio/README.md`](audio/README.md) lists every name.

## Change the game

| What | Where |
| --- | --- |
| Points, hearts, Supabase settings, world and boss names | `config.js` |
| Enemies, weapons, upgrade prices, map positions | `js/data.js` |
| How often and from how far enemies shoot | `CASTS` in `js/data.js` |
| What each enemy shoots | `FIRE` in `js/enemies.js` |
| Where armor lies | `tools/levels/armor.mjs`, then `node tools/build-maps.mjs` |
| Boss health, phases, attacks and jokes | `js/bosses.js` |
| Levels | `tools/levels/world1.mjs` to `world5.mjs`, then run `build-maps.mjs` |
| Cutscenes | `js/cinema.js` |
| Evolution films after each boss: lines, colors, shows | `js/evolution.js` |
| Music and sound effects | `js/songs.js` and `js/audio.js` |
| Art | `art_source/pixel_craft/`, see the [art guide](docs/ASSET_GUIDE.md) |

After changing a level, run this from the game folder:

```text
node tools/build-maps.mjs          builds maps/ and proves that every level can be finished
node tools/build-maps.mjs 7        the same for level 7 only
node tools/max-score.mjs           the highest possible score
```

If the highest possible score goes above 550,000, raise the limit in the SQL file and run that file again.

## Test it

From the game folder, with Node 22 or newer:

```text
node tools/build-maps.mjs --traps   every level, disk and secret can be reached, and nothing traps you
node tests/routes.mjs               the real game follows those routes to every goal
node tests/combat.mjs               every enemy and boss, all levels with enemies, armor
node tests/browser.mjs              saving, touch, typing, leaderboard, sound, menu scrolling and layout, in Chrome
```

The browser tests use a pretend leaderboard, so they never send anything to Supabase.

## Publish it

Run the SQL and play it on a real phone first. Then follow "Move a game from Coming Soon to the public library" in the arcade's main README.

## TODO