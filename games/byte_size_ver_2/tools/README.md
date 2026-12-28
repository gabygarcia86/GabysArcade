# Level guide

Levels are small programs in `js/levels/world1.js` to `world5.js`. Each one builds itself with the calls of the level kit (`js/kit.js`), so no level editor is needed.

## See a level while you change it

Start the web server from the [main README](../README.md#run-it-on-your-computer) and open:

```text
http://localhost:8080/games/byte_size_ver_2/tools/preview.html?level=01
```

| Add to the address | For |
| --- | --- |
| `&q=low` | A graphics preset |
| `&x=30&y=20` | Look at this place |
| `&zoom=0.4` | See more at once |
| `&still` | Stop time |
| `&form=2` | Byte's evolution, 0 to 5 |

Then let the checker prove that the level can still be finished. It works out a route and plays its jumps with the real physics:

```text
node tools/check-levels.mjs 01
node tools/max-score.mjs           after changing enemies or points
```

If the highest possible score goes above 1,000,000, raise the limit in `database/supabase-setup.sql` and run that file again.

## How a level is written

```js
"01": {
  par: 95,                                   // seconds for the "Under 1:35" challenge
  make(k) {
    k.size(78, 50, 13).use("gpu_board", "gpu_core", "gpu_fins");   // size, then main floor, second floor, walls
    k.floor(2, 28, 13, 13, 3).at(5, 37);     // floor from (2, 28), 13 x 13 cells, 3 high. Byte starts at (5, 37)
    k.foe("byte_bug", 10, 30).disk(1, 12, 40).exit(74, 8);
  },
},
```

- **x** grows toward the lower right of the screen, **y** toward the lower left. Heights go in steps of 0.5.
- Leave out `z` and a thing stands on whatever is on top there.
- **Jumps with form 0:** up to 1 higher is easy and 1.5 is possible. Gaps of 2 cells work at the same height, 1 cell when jumping up and 3 when landing lower. The main path must work with these, because warps let players arrive early.
- Every level needs exactly three disks: `disk(1, …)`, `disk(2, …)` and `disk(3, …)`.
- Keep walls in front of the player (large x or y) low, so they don't hide anything.
- Don't stack two phase blocks of the same color within one jump, and don't put a trap where the player has to stand and wait.

## Ground

| Call | Makes |
| --- | --- |
| `floor(x, y, w, d, z, material, thick)` | A piece of floor with its surface at z |
| `island(…)`, `disc(cx, cy, r, z, material)` | The same with a chewed edge, or round |
| `block(x, y, w, d, z0, z1, material)`, `cut(…)` | Fill a space, or empty it |
| `ramp(x, y, w, len, z, dir)`, `stairs(…)` | A way up toward `"N"`, `"E"`, `"S"` or `"W"` |
| `wall(x, y, w, d, z, h)`, `legs(list, z)` | A wall, pillars |
| `liquid(x, y, w, d, z, kind, [flowX, flowY])` | 0 data stream and 1 coolant are safe, 2 and up burn |
| `prop(name, x, y)`, `dress(name, list)` | Scenery. Names are in [SPRITES.md](../art_source/SPRITES.md) |
| `light(x, y, z, [r, g, b], radius)` | A colored light |

Materials start with the name of their world: `gpu_`, `ram_`, `cpu_`, `mb_`, `hd_`. `steel` and `hazard` work everywhere.

## Things

| Call | Makes |
| --- | --- |
| `at`, `exit`, `check`, `boss(type, x, y, r)` | Start, goal, checkpoint, boss |
| `bits(x0, y0, x1, y1, n, z, arc)`, `ring(…)` | Bytes in a line or a circle |
| `item(what, x, y)` | `heart` `armor` `energy` `life` `star` `fragment` `heart_max` `usb_key` |
| `gun(n, x, y)`, `disk(n, x, y)`, `chest(x, y, loot)` | Weapon 1 to 4, floppy disk, ZIP chest |
| `crate(x, y, { type })` | `file` `bits` `steel` `bomb`, with `loot` for something inside |
| `foe(type, x, y, { path, stay, range })` | An enemy. Types are the names in `FOES` in `js/data.js` |
| `arena(id, x, y, w, d, waves)` | Enemies that appear when Byte walks in, and open the gates with this id |
| `plat`, `drop`, `phase`, `spin`, `belt` | Moving, falling, blinking, turning platforms, conveyor belts |
| `spring(x, y, power)`, `fan(x, y, high)`, `port(id, x, y)` | Spring, air stream, pair of teleporters |
| `button(id, x, y)`, `gate(id, …)`, `door(id, …)` | A button or key and what it opens |
| `laser`, `vent`, `tesla`, `crusher`, `glitch`, `rain`, `hole`, `rise` | Traps. `on`, `off` and `phase` set their rhythm in seconds |
| `sign(x, y, text)`, `pip(x, y, lines)` | A hint, PIP with something to say |
| `crack(…)`, `secret(x, y, w, d, name)`, `portal(x, y, "s1")` | Breakable wall, secret room, way to a secret area |

`js/kit.js` shows all options of each call. `js/objects.js` holds what the things do.

## World maps

`js/levels/maps.js` uses the same kit. `nodes` are the places on the map, and `paths` connect them: `[from, to, needs, corner, corner, …]`. `needs` is the level that opens the path, `"s"` for the secret area, or `""` for always open.

## Add a level or world

Level numbers, names and disks are part of saves and the leaderboard, so don't rename or reorder the existing 25. New secret areas are the simplest addition: add the level (`s6`), its name in `SECRETS` in `js/data.js`, and a `portal` to it somewhere.
