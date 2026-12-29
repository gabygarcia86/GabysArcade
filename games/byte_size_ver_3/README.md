# Byte Size Ver. 3.0

A 3D platforming adventure inside a computer, and the last part of the Byte Size trilogy. You are Byte, eight bits of courage with an antivirus gun. Run, jump and shoot through 25 levels in five worlds, beat five bosses, and grow from a Byte into a Terabyte.

The game runs straight from its files: no build step and no installation. It's listed as **Coming Soon** in the arcade.

- [How to play](#how-to-play)
- [Controls](#controls)
- [Run it on your computer](#run-it-on-your-computer)
- [Set up the leaderboard](#set-up-the-leaderboard)
- [Add your own music and sounds](#add-your-own-music-and-sounds)
- [Change the game](#change-the-game)
- [Edit the art](#edit-the-art)
- [Test it](#test-it)

## How to play

- **Goal:** reach the portal at the end of each level. Finishing level 5 opens the world's boss, and beating the boss opens the next world.
- **The Computer Core** is the overworld: a plaza with an upgrade station, five world gates and the level gates behind them. Every boss you beat switches on an **express pad** to the next world. The tower in the middle can be climbed.
- **Evolution:** the first four bosses make Byte bigger. Every form shoots harder and has one more heart:

| World | Boss | You become |
| --- | --- | --- |
| 1. The Motherboard | The Trojan Horse | Kilobyte |
| 2. The Memory Matrix | The Email Scam | Megabyte |
| 3. The Graphics Galaxy | The Binary Beast | Gigabyte |
| 4. The Processor Kingdom | H.I.V. (Hacker-Invaded Virus) | Terabyte |
| 5. The Storage Dimension | The Master Corruptor | The hero of the computer |

- **Boss fights:** every boss has a weak point of its own, and can only be hurt by hitting it while it's open. The boss bar lights up then. Each boss repeats its attacks in a fixed order that ends with an opening, so learn the pattern. One opening never takes a whole phase, and a new phase changes the pattern and puts the arena's pickups back:

| Boss | What to watch for | Weak point | How it opens |
| --- | --- | --- | --- |
| The Trojan Horse | Laser eyes that follow you (capacitors block them), fans of floor lasers, charges, stomps | The molten heart in his chest | The hatch opens at the end of his pattern, and for longer when he runs into a capacitor |
| The Email Scam | Mail, falling stamps, spam, copies of himself | His wax seal | Shoot his big letters to send them back until the seal cracks, or find the real one among the copies |
| The Binary Beast | A new shape with its own attacks each time | Three code cubes on its spine, one after another | Stand on its pad for a second once it lights up |
| H.I.V. | Sneezes, sweeping beams, a toxic trail that closes in a ring around you | The infected sac on his back | Clear out his helpers or survive his beams. When he slumps down, get behind him |
| The Master Corruptor | Five phases: slams, spirals, dashes, walls of cables with a moving gap, a pull into the middle, a floor that turns into blue screens | The eye behind his screen | When his hands get stuck in the floor, break the glowing cell on both of them |

- **Health:** you start with 3 hearts. More come from evolving, the upgrade station and the secret levels. The **firewall** (the green bars under the hearts) takes hits first. Each hit empties a bar, and a lost bar doesn't come back by itself: only a **shield pickup** fills the firewall again. Most parts of a level between two checkpoints have one, and so does every boss arena. A new level, a new backup or a firewall upgrade also starts with full bars. A red shield means there is no firewall left, so the next hit costs hearts.
- **Checkpoints** give back one heart, but no firewall. Without hearts you restart at the last one and use a backup. When all three backups are gone, the Blue Screen of Death ends the run. Your saved progress stays.
- **AV Gun:** the AV Blaster never runs out. The Rapid Blaster, Spread Shot, Pulse Cannon (hold to charge) and Firewall Launcher are sold at the upgrade station and use energy, which refills by itself.
- **Upgrades** cost Bytes: health, firewall, gun power, gun speed, gun energy and movement. Movement adds an Air Dash and a hover.
- **Floppy disks:** every main level hides five. All 125 open **The Matrix**, a bonus world of three levels at the top of the tower.
- **Secrets:** cracked walls break when shot. Each world hides a purple pad that leads to a timed secret level with a permanent extra heart. Each pad works once per visit: after the secret level is finished, it stays dark until the whole level is restarted.
- **Score:** each level counts with your best run, plus its floppy disks. Finishing quickly and without restarting gives bonus points.

- **Just for fun:** click or tap Byte in the main menu. He has 22 silly acts, and none comes back before you've seen the others.

Progress saves by itself in your browser, at every checkpoint too. **New Game** replaces it, and asks first.

## Controls

| Action | Keyboard and mouse | Gamepad | Touch |
| --- | --- | --- | --- |
| Walk and run | WASD or arrows | Left stick | Left joystick |
| Look around | Mouse | Right stick | Drag the screen |
| Jump, and again in the air | Space | A | Jump button |
| Shoot | Left mouse button, F or J | X or right trigger | Fire button. Drag it to aim |
| Change weapon | Q, mouse wheel or 1 to 5 | Y or right shoulder | Swap button |
| Air Dash (upgrade) | Shift or right mouse button | B or left shoulder | Dash button |
| Use a station or pad | E or Enter | D-pad up | The button that appears |
| Pause | Esc or P | Start | Pause button |

- The game is played in landscape. On phones and tablets it goes full screen when you tap **Start Game**, and asks you to turn the device when it's upright.
- **Settings > Touch** sets the size and visibility of the buttons. **Edit touch layout** lets you drag every control and resize it with − and +. **Restore default layout** puts everything back.
- **Settings > Graphics** has Auto, Low, Medium, High and Ultra, plus switches for shadows, reflections, light beams, bloom, contact shading, particles, scenery, camera shake and strong flashes. When frames stay slow, the game lowers its resolution by itself.
- **Settings > Controls** has camera speed, inverted look and aim assist.

## Run it on your computer

The game needs a local web server, because browsers don't load modules from `file://`. From the arcade's main folder:

```sh
npx http-server -c-1
```

Open `http://localhost:8080/games/byte_size_ver_3/`. While the game is Coming Soon, open it through its card on the Home page and enter the PIN.

## Set up the leaderboard

The leaderboard uses the arcade's shared Supabase project. Until this is done, the game says that the online board isn't set up yet and keeps scores on the device.

1. Open the project in the [Supabase dashboard](https://supabase.com/dashboard/project/rhlwushiprnnivtksvlu).
2. Choose **SQL Editor > New query**.
3. Paste everything from [`database/supabase_leaderboard.sql`](database/supabase_leaderboard.sql) and choose **Run**. "Success. No rows returned" is what you want to see.
4. Check it: run `select * from public.byte_size_v3_top10();` in a new query. An empty result without an error is right.
5. In the game, finish a level and choose **Leaderboard** in the main menu. Submit a score from the Game Over or final screen, and it appears highlighted.

Good to know:

- Running the file again is safe. It keeps the scores and updates the rules. Do that whenever the file changes.
- Visitors can read the board. They can only add a score through `byte_size_v3_submit_score()`, which checks the name, refuses impossible numbers and slows down rapid repeats. They can't change or delete anything.
- Scores come from the player's browser, so a believable fake can't be ruled out. The end of the SQL file has ready-made queries to find and delete entries.
- The address and the public key are in `src/config.js`. The publishable key is meant to be public. Never put a `service_role` or `sb_secret_` key in the game.
- The list of blocked names is in the SQL file and in `src/ui/leaderboard.js`. Change both.

## Add your own music and sounds

The game makes its music and effects in code. Any of them can be replaced by an MP3 or M4A file with one line in `audio/tracks.js`. [audio/README.md](audio/README.md) lists every name.

## Change the game

| What | Where |
| --- | --- |
| Graphics presets, colors of the worlds, forms, weapons, upgrades and prices, points, enemies, bosses | `src/config.js` |
| Levels, secret levels, the Matrix, boss arenas, the overworld | `src/levels/` |
| Movement and jumps | `src/game/body.js`, `src/game/player.js` |
| Enemies, bosses and hazards | `src/game/enemies.js`, `src/game/bosses.js`, `src/game/danger.js` |
| Films: intro, boss entrances, evolutions, ending | `src/films/` |
| Menus and the display during play | `src/ui/`, `css/style.css` |
| Byte's silly acts in the main menu | `src/ui/gag-list.js` |
| What is downloaded first, and what later | `src/game/preload.js` |
| Light, materials and effects | `src/core/gfx.js`, `src/core/shaders.js` |
| Music and sound | `src/core/songs.js`, `src/core/audio.js` |

A level is written as a walk: each platform is placed after the one before it. The top of `src/levels/builder.js` explains the commands. Add new levels as new functions, and keep the existing ones. Run `node tests/play_levels.mjs` afterwards.

**A new silly act** is one entry in `src/ui/gag-list.js`: his poses, faces, words, sounds and props over time. The top of the file explains them. Nothing else has to change, and the test part `gags` plays every act in the list.

### What loads when

The game downloads in two steps, so the menu is there quickly (`src/game/preload.js`):

1. **Before the Start button:** the code, the menu's picture, Byte, Pip and the textures they need. That's about a sixth of the game.
2. **While the player looks at the menu:** everything else, a few files at a time. Byte's props come first, then the opening film or the overworld, then the levels in order.

Starting a level before step 2 is done shows the loading screen, which waits only for what that level needs. If a file can't be downloaded, the game goes back to the menu and offers **Try again**.

- Models of new levels, enemies and films are found by themselves. Something new **in the menu's picture** has to be added to `MENU_AREAS`, `MENU_PROPS` or `MENU_SURFACES`.
- A new `.js` file also needs a `modulepreload` line in `index.html`. The test part `loading` names the missing ones.

## Edit the art

Nothing in `blender/`, `art_source/`, `tools/` and `tests/` is published. The game loads only what's in `assets/`.

- **3D models:** the editable files are in `blender/<category>/`, and `blender/pipeline/` holds the scripts that build them. To make models again:

  ```sh
  sh blender/pipeline/build.sh characters enemies/enemy_bug_flyer   # writes .blend files and full-size models to blender/exports/
  npm install --no-save gltfpack
  node tools/pack-models.mjs                                        # makes the small files in assets/models/
  ```

  Building replaces the `.blend` files of those models, so save changes made by hand under another name first. After a change by hand, export that model to `blender/exports/` and run the last line.
- **Textures:** the projects are in `art_source/art_motion/` (Art Motion Studio). `textures.mjs` in its `pipeline/` folder draws and exports them, and `pack.py` makes the WebP files in `assets/textures/`. The normal and occlusion maps are generated from the painted height maps.
- **Logo and splash picture:** full-size versions are in `art_source/ui/`. Its `pipeline/` folder photographs them in the running game and makes the WebP files.
- **Font:** Fredoka, reduced to the characters the game uses (`assets/fonts/`, SIL Open Font License).
- **three.js:** release 186, reduced to what the game uses. `tools/three-entry.js` explains how to update it.

## Test it

```sh
node tests/play_levels.mjs     # a robot checks that every platform, disk and portal can be reached
node tests/check_sounds.mjs    # every sound and song the game asks for exists
node tests/test_game.mjs       # plays the game in headless Chrome. Name parts to run only those
```

The parts of `test_game.mjs` are `loading gags pause play armor death goal secret shop saves board splash audio graphics hub touch bosses scenery levels`. Set `BYTE_GPU=1` to use the graphics card, which is much faster. The tests can't reach the internet, so they never send a score.

They can't replace a real phone. After bigger changes, check full screen and turning, the on-screen keyboard, sound with the silent switch on, and the speed.
