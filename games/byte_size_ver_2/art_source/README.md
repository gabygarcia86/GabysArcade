# Art guide

All art in the game is original and made for it. Characters, enemies, bosses, objects, items and floors are sprite-stacked models from **Sprite Stacker Studio**, drawn from eight directions.

Nothing in this folder is published. The game only loads the finished files in `assets/`.

| Folder | Holds |
| --- | --- |
| `sprite_stacker/characters`, `enemies`, `bosses`, `environment`, `objects`, `items`, `effects`, `tilesets` | Editable projects (`.sss`) with every layer, pivot and animation |
| `sprite_stacker/exports/` | Full PNG sheets with transparent background, and JSON metadata |
| `sprite_stacker/pipeline/` | Scripts that build the models, export them and make the game's files |
| `icon/` | Finished icon set, 16 to 512 pixels, and the script that draws it |

[`SPRITES.md`](SPRITES.md) lists every sheet with its animations, frame rates, frame counts and sizes.

## PNG and WebP

Sprite Stacker Studio exports PNG with JSON. The pipeline then packs those sheets as **lossless WebP**: the same pixels in smaller files, with only the data the game needs. After changing a PNG, run the pipeline again, or the game keeps showing the old picture.

## Change a model

The models are written as scripts, so they can be rebuilt at any time.

1. Open **Sprite Stacker Studio** and leave it open. It needs permission to write in this repo.
2. Change the model in `sprite_stacker/pipeline/`:

| File | Models |
| --- | --- |
| `heroes.mjs` | Byte in all forms, PIP |
| `enemies.mjs`, `bosses.mjs` | Enemies and bosses |
| `evolution.mjs` | Evolution films: turning heroes, close-ups of their eyes, the hardware that bosses drop |
| `props.mjs` | Scenery, objects, items, effects |
| `tiles.mjs` | Floors and walls |

3. Build only that project. The `.sss` file, the PNG and the game's sheet are updated in place:

```text
cd art_source/sprite_stacker/pipeline
node build.mjs enemies_w1             one project (names: the .sss files)
node build_tiles.mjs tileset_gpu      one set of floors
```

4. Refresh the game and look at it. Then run `node tools/list-sprites.mjs` from the game folder to update the list.

`--look` after the name also saves preview pictures in `pipeline/look/`. Delete them when you're done.

If you change a project by hand in the app instead, export its sheet as PNG with the `html5` preset over the file in `exports/` first. Keep in mind that the next `build.mjs` for that project replaces your changes with the scripted model. Copy the project under a new name if you want to keep both.

## Rules that keep it consistent

- One cell of the level is 32 model pixels wide and 64 screen pixels. Don't resize a finished model. Build it at the right size.
- The front of a model is on the pixels with the largest y.
- Pure magenta marks the parts of a character that take on the color of the current weapon.
- If the hero's gun moves, update `AHEAD`, `SIDE` and `HIGH` in `js/shots.js`, or shots no longer start at its tip. `node tests/guns.mjs` compares them with the models.
- Every moving part is a layer with its pivot at the joint. The feet move backward while they're on the ground.
- Floors have a color, a glow and a normal map. The normal maps are computed from the models, not painted.
- `assets/fonts/bytesize.ttf` is the game's own pixel font.
