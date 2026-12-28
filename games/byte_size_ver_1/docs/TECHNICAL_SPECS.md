# Byte Size Ver. 1.0: technical specs

Plain JavaScript modules, one canvas for the game and HTML for the menus. No framework, no build step. The Supabase client is the only outside code, and it loads from jsDelivr when the leaderboard is first opened.

## Files

| File | Does |
| --- | --- |
| `config.js` | Supabase settings, points, forms, worlds |
| `js/main.js` | Main loop, moving between screens, turning game events into sounds and effects |
| `js/stage.js` | A running level: rules, objects, pickups, weapons, damage, points |
| `js/physics.js` | Movement and collision for the player and walking enemies |
| `js/motion.js` | Platforms, crushers and blasts that move by the clock |
| `js/enemies.js`, `js/bosses.js` | Behavior of enemies and bosses |
| `js/data.js` | Tables: enemies, weapons, upgrades, world maps |
| `js/save.js` | Save file, settings, points, results of a level |
| `js/render.js`, `js/fx.js`, `js/hud.js`, `js/font.js`, `js/fontdata.js` | Drawing |
| `js/overworld.js`, `js/cinema.js` | World maps, the cutscene player, intro and ending |
| `js/evolution.js` | The film after bosses 1 to 4. `LOOK` has the colors and lines, `SHOWS` the part that differs, `SKILLS` the new ability |
| `js/menus.js`, `css/style.css` | Menus |
| `js/input.js`, `js/touch.js`, `js/keyboardView.js`, `js/fullscreen.js` | Keys, mouse, gamepad, touch controls and their editor, on-screen keyboard |
| `js/audio.js`, `js/songs.js` | Sound effects and music |
| `js/leaderboard.js` | Online and on-device scores |
| `js/assets.js`, `js/view.js` | Loading sheets, canvas size |
| `js/logo.js` | The title logo in portrait, as large as the space above the menu allows |
| `maps/` | Finished levels, made by `tools/build-maps.mjs`. Don't edit them by hand |

`tools/`, `tests/`, `art_source/` and all `.md` and `.sql` files stay in Git but aren't published, so the game never loads from them.

## Main loop

The game always steps 60 times a second, whatever the screen's refresh rate. `Stage.step(input)` changes the level and doesn't draw anything. It reports what happened as events (`emit`), and `main.js` turns those into sounds, particles and messages. That split lets the tests run whole levels in Node without a browser.

## Picture

The canvas is small, about 250 pixels high in landscape, and is enlarged by a whole number so that every game pixel is the same size. In portrait the picture fills the width, with the touch controls underneath. Smoothing is always off.

## Levels

A map is JSON: `rows` with one character per 16-pixel tile, and `objects` with tile positions.

| Tile | Meaning | Tile | Meaning |
| --- | --- | --- | --- |
| `#` `%` | Solid ground, second material | `L` `T` | Ladder, ladder top |
| `=` | Platform you can jump through | `^` `v` | Spikes on the floor, on the ceiling |
| `B` `D` `C` | Breakable blocks | `~` `w` | Surface and body of a pool |

Other tiles, such as conveyor belts and blocks that come and go, are explained in `js/physics.js`.

Levels are written with the small language in `tools/level_kit.mjs`. `tools/build-maps.mjs` then searches each one with `tools/solver.mjs`, which moves the player using the game's own `physics.js` and `motion.js`. It fails when the goal, a disk, a secret or a checkpoint can't be reached with the basic abilities. It also fails when an electric trap is buried in a wall or the floor, or when a level has no armor.

**Add things to a finished level at the end of its objects,** as `tools/levels/armor.mjs` does. Saves remember found chips, hearts and secrets by their place in that list, so anything put in between breaks them.

**Add a level:** give it a new ID and a new file. Never rename or reuse an existing one, because saves refer to levels by ID.

## Saved data

| `localStorage` key | Holds |
| --- | --- |
| `byteSize.save.v1` | Progress, upgrades, stats |
| `byteSize.settings.v1` | Sound, keys, touch layout, name |
| `byteSize.localScores.v1` | Scores kept on this device |

Damaged or older saves are repaired when loading: missing or wrong values fall back to the default. When storage is blocked, the game still runs but forgets everything on reload.

## Leaderboard

Reads the top 10 and adds rows with the publishable key, and has a 9-second limit. Each score carries its own ID, so a retry can't add it twice. If sending fails, the score stays on the device. See [`database/README.md`](../database/README.md).

## Sound

Everything goes through one `AudioContext`, with gain nodes for music and effects. For Safari, the audio session is set to `playback`, sound starts inside a tap, and the listeners stay on so that sound comes back after a call or a locked screen.

## Requirements

A current Chrome, Edge, Firefox or Safari with JavaScript modules. The whole game is about 1.3 MB before compression.

## Tests

The commands are in the game's [README](../README.md#test-it). The browser tests need Google Chrome. Set `CHROME` if it's in an unusual place, and `BYTE_TMP` to choose where the temporary browser profile goes. In the browser console, `window.byteSize` gives access to the running game.
