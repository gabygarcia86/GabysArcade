# Byte Size Ver. 1.0: art guide

All art was made for this game as Pixel Craft Studio projects. The drawing itself was done by the scripts in `art_source/pixel_craft/pipeline/`, which use the app's own tools, so the projects keep their layers, frames and named animations and can be edited by hand.

## Where things are

| Art | Editable project in `art_source/pixel_craft/` | Loaded by the game |
| --- | --- | --- |
| Five forms of Byte | `characters/` | `assets/sprites/characters/` |
| 34 enemies on 4 sheets | `enemies/` | `assets/sprites/enemies/` |
| Five bosses | `bosses/` | `assets/sprites/bosses/` |
| Tiles, one set per world | `tilesets/` | `assets/sprites/tilesets/` |
| Backgrounds, three layers per world | `backgrounds/` | `assets/sprites/backgrounds/` |
| World maps | `maps/` | `assets/sprites/backgrounds/map_*.webp` |
| Level objects and scenery | `props/` | `assets/sprites/props/` |
| Pickups | `items/` | `assets/sprites/items/` |
| Shots and explosions | `effects/` | `assets/sprites/effects/` |
| Evolution films: poses, hardware, eyes, effects | `characters/character_evolution.pcs`, `effects/effects_evolution.pcs` | `assets/sprites/characters/`, `assets/sprites/effects/` |
| Icons and logo | `ui/` | `assets/ui/` |

The arcade icons in `icon/` are supplied separately. Nothing here writes to that folder.

## Style

- One art pixel is one game pixel. No smoothing, no half pixels and no scaling except by whole numbers.
- Tiles are 16 × 16. Byte's body is 12 × 22 pixels for collisions, whatever the form.
- Light comes from the top left. Characters have a dark outline, and backgrounds stay dimmer than anything that matters for play.
- Each world has its own colors: green circuits, blue memory, pink graphics, orange heat, red storage.
- Dangerous things are red, orange or spiky. Useful things are cyan, green or gold.

- Enemies that shoot have a `cast` animation: four frames of a growing glow, the shot, and a breath. The glow sits at `at` in `CASTS` in `js/data.js`, which the art scripts and the game both read, so build the sheet again after moving it.

## Files

Sheets are lossless WebP, trimmed and packed with 1 pixel between frames. Beside each is a JSON file with, for every sprite, its `size`, `pivot`, `frames` (`x, y, width, height, offset x, offset y`) and `anims` (`from`, `n`, `fps`, `loop`). Backgrounds, maps and tilesets are plain images without JSON.

If the hero's gun moves in the art, update where shots start: `GUN` and `GUN_UP` in `js/stage.js` (the tip for each form), and `GUN_UP` in `js/render.js` (its height in each shooting frame).

All images together are about 0.5 MB. The largest is the Master Virus at 71 KB.

## Change a sprite

**By script.** This is the safest way for bigger changes, because it updates the project and the sheet together:

1. Edit the drawing in `pipeline/`: `hero.mjs`, `enemies.mjs`, `bosses.mjs`, `objects.mjs`, `evolution.mjs`, `scenery.mjs` or `tiles.mjs`.
2. Open Pixel Craft Studio and allow its MCP connection.
3. Run from the game folder:

   ```text
   node art_source/pixel_craft/pipeline/build.mjs boss_trojan_horse --replace
   ```

   Use a group (`heroes`, `enemies`, `bosses`, `objects`, `items`, `effects`, `evolution`, `ui`, `backgrounds`, `maps`, `tiles`) or a single sheet name. Without `--replace`, existing files are left alone.

The script opens the existing project and redraws only the drawings that changed. A canvas is made again only when its size, layers, animations or number of frames changed. `--fresh` makes the whole project again. The working copy in the app's folder is deleted at the end.

**By hand.** Open the `.pcs` project and edit it. Keep the canvas size, the animation names and the number of frames. Export the sheet as lossless WebP to a separate folder. The game's JSON is a shortened version made by `compact()` in `build.mjs`, so the app's own JSON can't be used directly. The next `--replace` build of that sheet puts back the drawings that were changed by hand, so save hand-edited work under a new name.

### Walking

`walk`, `run` and `runshoot` have 8 frames each and start with the near foot landing in front. The foot positions are in `WALK` and `RUN` in `pipeline/hero.mjs` and are shared by all five forms. While a foot is on the ground it must move **back** under the body by the same distance every frame, and it only moves forward while it's lifted. The other way round, Byte looks like he's walking backwards. Enemies follow the same rule, through `lifted()` in `pipeline/enemies.mjs`.

`GAIT` in `js/stage.js` holds each animation's frame rate and the ground speed it was drawn for, and plays it faster or slower so that the feet don't slide. If you change the step length or the frame rate, change `GAIT` too.

## Font

The pixel font is drawn as text in `js/fontdata.js`. The canvas reads it directly. After a change, rebuild the version used by the menus:

```text
pip install fonttools
python tools/build-font.py
```
