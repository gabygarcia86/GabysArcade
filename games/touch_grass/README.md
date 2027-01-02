# Touch Grass

A relaxing 3D game for Gaby's Arcade, built with three.js. A futuristic robot walks, rolls and reaches down
through an endless field of grass. There are no enemies: play against the clock in Timed Mode, or wander for as
long as you like in Zen Mode.

The game is listed under **Coming Soon**. To publish it, follow "Move a game from Coming Soon to the public
library" in the arcade's [README](../../README.md).

## Contents

- [Run it](#run-it)
- [How to play](#how-to-play)
- [Controls](#controls)
- [Points and the workshop](#points-and-the-workshop)
- [Set up the leaderboard](#set-up-the-leaderboard)
- [Add music and sounds](#add-music-and-sounds)
- [Graphics settings](#graphics-settings)
- [Loading and download size](#loading-and-download-size)
- [Project structure](#project-structure)
- [Change the game](#change-the-game)
- [Models and pictures](#models-and-pictures)
- [Tests](#tests)
- [Put it online](#put-it-online)
- [Known limits](#known-limits)

## Run it

There is nothing to install and no build step: the files in this folder are the game. It needs a web server and
an internet connection, because three.js comes from jsDelivr. From the repository's main folder:

```bash
npx http-server -p 8000
```

Then open <http://localhost:8000/games/touch_grass/>. While the game is Coming Soon, enter the PIN on the arcade's
Home page first. After a change, reload the page. Opening `index.html` directly (`file://`) doesn't work.

It needs a browser with WebGL 2: Chrome, Edge, Firefox or Safari 16.4 and newer.

The game opens on a splash screen. **Start Game** goes full screen, turns an Android phone or tablet to landscape
and starts the music. iPhones and iPads don't let a page turn the screen, so an upright device shows "Turn your
device" instead.

## How to play

- **Timed Mode:** choose 1, 2, 3, 4 or 5 minutes and collect as many points as you can. The clock starts
  about a second after the field appears. At the end you see your points, distance, rolls and touches, and can submit
  your score. Each length has its own leaderboard.
- **Zen Mode:** no clock, no end and no leaderboard. A whole day, with its sunrise, sunset and night, takes 17 minutes,
  and your points are yours to spend.
  Every 5 to 8 minutes, **flying saucers** come over the horizon and search the field with their spotlights. About every
  second time, one of them finds the robot, hovers above it and keeps its light on it for 15 to 24 seconds. After 45 to
  60 seconds they all shoot off again. They are only for looking at and never change the points.

**Every game starts at a random time of day:** by day, at sunrise, at sunset or on a moonlit night, each
one equally often. In Timed Mode the time of day hardly moves during a round.

Rain, thunderstorms and snow come and go in both modes. They change the look and the wind, never the points.

**Click or tap the robot in the main menu** and he does something silly: 24 gags, from a headspin and rubber ducks to
a lot of fart jokes. They come in a random order, and none comes back before you have seen them all. A tap while he is
busy asks for one more.

The field is made up as you walk and is different every time: hills, stone paths, bushes, trees, boulders and
mushrooms. Nine kinds of flowers grow alone, in drifts and in small, dense patches. Here and there the grass is taller,
and in a few places taller than the robot.

**Insects live in it.** Butterflies and bees visit the flowers, dragonflies hover and dart, ladybugs and beetles crawl,
grasshoppers jump away from the robot, and flies circle in small swarms. At night, moths and fireflies come out. In rain
and snow they all hide. They are only for looking at and never change the points.

## Controls

| Action | Keyboard and mouse | Touch | Gamepad |
| --- | --- | --- | --- |
| Walk | W A S D or arrow keys | Joystick | Left stick |
| Sprint | Hold Shift | Push the joystick all the way | LT, RT or press the left stick |
| Jump | Space | Jump | A |
| Roll | E (hold to keep rolling) | Roll | B |
| Touch grass | Hold F | Hold Touch | X |
| Look around | Mouse | Drag on the picture | Right stick |
| Zoom | Mouse wheel | Two fingers | D-pad up and down |
| Pause | Esc or P | ❚❚ button | Start |
| Sound | M | 🔊 button | |
| Full screen | ⛶ button | ⛶ button | |

The game lists all of these in **Settings > Controls**, from the main menu and the pause screen. The ones for the device
in use come first.

**Touch controls** appear on phones and tablets. In **Settings > Controls**, players can change the size and
visibility of the buttons. **Edit touch layout** lets them drag every control and resize it with − and +, and
**Restore default layout** puts everything back.

**Pausing.** Only the pause screen itself can resume a game. In its settings and in the touch layout editor, the
pause button is dimmed, and Esc goes back one page. Switching tabs, leaving full screen or turning the phone pauses
the game and never resumes it.

## Points and the workshop

| What | Points a second |
| --- | --- |
| Walking or running through grass | 1 |
| Rolling through grass | 5 |
| Touching grass | 10 |
| Jumping, standing still, stone paths, bare ground | 0 |

Only the best one counts at a time, and nothing counts in the air.

**Golden grass.** Small golden patches grow here and there. Touching one pays double, for up to 6 seconds each.
They are the reason to keep moving in Timed Mode: without them, standing still and touching the same spot would
always be the best plan, and everyone would end with the same score. To switch them off, set `enabled: false` at
`SCORE.golden` in `src/config.js`.

Every point also goes into the player's balance. In the **Workshop** it pays for heads, bodies, arms, hands, legs,
feet, colors, materials, eyes, visors, light shows, antennas, capes, wings and hats. Everything can be tried on
before buying. Nothing costs real money.

Points, the robot, best scores and settings are saved in this browser (`localStorage`, under `touchGrass.save`).
The save has a version number, so later versions of the game can update it. If it is ever damaged, the last good
copy is used and the broken text is kept under `touchGrass.save.broken`.

## Set up the leaderboard

The leaderboard uses the arcade's shared Supabase project. It takes two steps: a database script and an Edge
Function. Until both are done, the game says "The leaderboard isn't set up yet." and everything else works.

Do step 1 again whenever `leaderboard.sql` changes, and step 2 whenever
`supabase/functions/touch-grass-score/index.ts` changes.

### Step 1: Create the tables

1. Open the [Supabase dashboard](https://supabase.com/dashboard) and choose the project `rhlwushiprnnivtksvlu`.
2. Open **SQL Editor** and press **New query**.
3. Copy everything from [leaderboard.sql](leaderboard.sql), paste it in and press **Run**.
4. **Check it:** the result shows two rows:

   | table_name | row_security | policies |
   | --- | --- | --- |
   | touch_grass_leaderboard | true | 1 |
   | touch_grass_submissions | true | 0 |

The script is safe to run again and keeps all scores.

### Step 2: Deploy the Edge Function

Browsers can only read the leaderboard. Scores go through the function `touch-grass-score`, which checks and
stores them.

**From the dashboard:**

1. Open **Edge Functions → Deploy a new function → Via Editor**.
2. Name it exactly **`touch-grass-score`**.
3. Delete the example code and paste all of
   [supabase/functions/touch-grass-score/index.ts](supabase/functions/touch-grass-score/index.ts).
4. Click **Deploy function**.
5. In the function's **Details** (or **Settings**) tab, turn **off** **Enforce JWT verification** (it may say
   "Verify JWT with legacy secret"), and save. Players don't sign in, so with this on, every score is refused.

**Or with the CLI**, from `games/touch_grass/`:

```powershell
npx.cmd supabase login
npx.cmd supabase functions deploy touch-grass-score --project-ref rhlwushiprnnivtksvlu --no-verify-jwt --use-api
```

There is no key to copy: Supabase gives its functions the secret key by itself. Never put a `service_role` or
`sb_secret_` key in the game's files. The key in `src/services/SupabaseClient.js` is the publishable one, which is
meant to be public.

### Step 3: Check that it works

1. Open the game, choose **Leaderboard** and look for "No scores here yet" on all five boards.
2. Play a 1 minute round, enter a name and submit the score.
3. Your entry appears on the 1 minute board, highlighted, and not on the others.
4. In the dashboard, **Table Editor → touch_grass_leaderboard** shows the same row.

If the board opens but submitting fails, look at **Edge Functions → touch-grass-score → Logs**. The usual cause is
step 2.5.

### What is checked

- **The database** lets visitors read the board and nothing else. It refuses impossible scores (more than 20 points
  a second) and names with invisible characters or HTML.
- **The function** checks the name (up to 16 characters, no rude words), the length of the round and the score. It
  accepts each round once, and at most 10 scores in 10 minutes and 80 a day from one sender. It stores a scrambled
  form of the sender's address for two days, never the address itself.
- **The rank** is counted by the server. The game never sends one.

Scores are counted in the player's browser, so someone with technical skills could still send a made-up score that
looks believable. Queries for deleting entries are at the bottom of `leaderboard.sql`, commented out.

## Add music and sounds

The game makes all its music and sounds in code. To play your own files instead, see
[audio/README.md](audio/README.md).

## Graphics settings

**Settings > Graphics** has Auto, Low, Medium, High and Ultra, and a separate setting for each costly effect:
render resolution, shadows, grass density, distance and animation, environment detail, textures, particles, weather
effects, clouds, anti-aliasing, post-processing, bloom, ambient occlusion, depth of field, volumetric light, motion
blur, film grain and a frame rate limit.

- Auto starts phones and tablets on Low or Medium and computers on High. It never picks Ultra.
- When frames stay slow, the picture gets less sharp step by step. In Auto, the game then moves to the next lower
  preset. It never changes a preset the player chose.
- Quality never changes where grass, paths and golden patches are, or how many points they give.
- Motion blur starts switched off on devices that ask for less movement.

All presets are in one table, `PRESETS` in `src/config.js`. The most that was drawn in one frame while looking all
the way around at 1920 × 1080:

| Preset | Draw calls | Triangles |
| --- | --- | --- |
| Low | 63 | 0.7 million |
| Medium | 93 | 1.3 million |
| High | 94 | 3.3 million |
| Ultra | 91 | 7.5 million |

A visit of the flying saucers adds up to 5 draw calls and 17,000 triangles. Each preset held a steady 60 frames per
second on a GeForce RTX 3060, also during a visit.

How the look is made, and what the lower presets use instead:

| Technique | Where | Low and Medium |
| --- | --- | --- |
| Real blades of grass that bend in the wind and remember footsteps | `world/GrassSystem.js`, `effects/InteractionField.js` | Fewer blades, shorter distance |
| Endless hills and paths from layered noise, made in the background | `world/WorldGenerator.js`, `worldWorker.js` | The same shapes with a coarser mesh |
| Trees, bushes and flowers grown from rules and a seed | `world/Plants.js` | Simpler shapes nearby, fewer flowers |
| Sunlight scattered by the air: sky color and blue distance | `world/atmosphere.js` | The same |
| Clouds with real depth, lit by the sun | `world/clouds.js` | Painted clouds |
| Stars, and a moon with craters that lights the night | `world/Environment.js`, `world/moon.js` | The same, without the Milky Way |
| Insects with wings and legs moved by the graphics card: 12 to 86 triangles each, and one draw call for each kind (two with clear wings) | `world/Wildlife.js` | Fewer of them |
| Flying saucers: 1,136 triangles each, 186 from far away. Seams, brushed silver, windows and running lights are made in the shader | `world/Ufos.js`, `gameplay/UfoVisit.js` | 4 or 5 of them instead of 6 or 7, and Low has soft glows instead of bloom |
| Spotlights that light the grass, trees and robot, with beams worked out for every pixel | `BEAMS` in `effects/shading.js`, `world/Ufos.js` | The same |
| Soft shadows (PCSS) | `effects/softshadows.js` | Medium: a small, plain shadow map. Low: none |
| Ambient occlusion, god rays, depth of field, motion blur, bloom, color grading | `effects/postfx.js` | Medium: bloom and grading. Low: none |
| Feet that stand on slopes, hands that reach the ground (inverse kinematics) | `player/RobotAnimator.js` | The same |

## Loading and download size

| Step | Size | When |
| --- | --- | --- |
| Main menu: code, logo, font, robot | 1.4 MB | Before the Start Game button |
| A game and the workshop: stones, particles, insects, the flying saucer (Zen Mode only), all robot parts | 2.6 MB | In the background once the menu is ready |
| Toys for the robot's gags | 0.1 MB | After that. Until they are here, he only does gags without toys |

The whole game is about 4.1 MB on High and less on Low and Medium, plus three.js from jsDelivr.

A failed download is tried again a few times. If it still fails, the player gets a **Try again** button and a way
back to the menu. The lists of files for each step are in `src/core/needs.js`. Put a new model in the step that uses
it.

## Project structure

```text
touch_grass/
├── index.html              Page, splash screen, display during a game
├── css/                    style.css and splash.css
├── src/
│   ├── main.js             Connects everything
│   ├── config.js           Every number worth changing
│   ├── core/               Game states, renderer, camera, input, downloads, saves, sound, music
│   ├── world/              Ground, grass, paths, plants, sky, clouds, weather, wind
│   ├── player/             The robot: movement, animation, parts and prices, gags in the main menu
│   ├── gameplay/           Points, touching grass, Timed Mode, Zen Mode, the visits of the flying saucers
│   ├── effects/            Shared shading, soft shadows, post-processing, particles, rain and snow, comic drawings
│   ├── services/           Leaderboard, Supabase address, name rules
│   └── ui/                 Splash screen, menus, display during a game, touch controls
├── assets/                 Finished files the game loads
├── audio/                  Your own music and sounds, and which file plays when
├── leaderboard.sql         Leaderboard tables and rules
├── supabase/               The Edge Function. Not published
├── tests/                  Tests for points, saves, names, the field and the saucers. Not published
├── blender/                Models, build scripts and full-size exports. Not published
├── art_source/             Art Motion Studio projects, and the insects' drawing as SVG. Not published
└── icon/
```

## Change the game

| To change | Edit |
| --- | --- |
| Points and golden grass | `SCORE` in `src/config.js`. If more than 20 points a second become possible, raise the limit in `leaderboard.sql` and in the Edge Function too. The tests check that they match |
| Speed, jump, roll | `MOVE` in `src/config.js` |
| Camera | `CAMERA` in `src/config.js` |
| How often the weather changes, how long a day lasts | `WEATHER` in `src/config.js` |
| How often a game starts by day, at sunrise, at sunset or at night | `WEATHER.begin` in `src/config.js`. The numbers are shares: 1 each, so all four are equally likely |
| Robot parts, colors and prices | `src/player/RobotCustomization.js`. A new part also needs a model called `<slot>_<name>` |
| The robot's gags | `src/player/gagList.js`. Copy one, give it a new name, and it joins the others. `src/player/Gags.js` explains what a gag can use, and `src/effects/Doodles.js` has the drawings and words |
| What grows where | `src/world/WorldGenerator.js`. `TALL` has the tall grass, `MIXES` the flowers that grow together |
| How many insects there are | `KINDS`, `SWARMS` and `IN_SWARM` in `src/world/Wildlife.js`, and `life` for each preset in `DETAIL` in `src/config.js` |
| The flying saucers: how often they come, how long they stay, how many, and how often one follows the robot | `UFO` in `src/config.js` |
| Sky and light of each time of day | `src/world/Environment.js` |
| Names that are refused | `src/services/names.js` and the same list in the Edge Function. The tests check that they match |

Add `?debug` to the address to see shader errors in the console. It is off otherwise, because the check makes
loading slower.

## Models and pictures

Everything was made for this game. The font is Oxanium (SIL Open Font License).

| Finished file in `assets/` | Editable source | Size |
| --- | --- | --- |
| `models/characters/character_robot.glb`, `_light` | `blender/characters/character_robot.blend` | 549 KB, 380 KB |
| `models/characters/character_robot_parts.glb`, `_light` | the same file | 1,470 KB, 1,025 KB |
| `models/environment/environment_props.glb` | `blender/environment/environment_props.blend` | 890 KB |
| `models/props/prop_gag_toys.glb` | `blender/props/prop_gag_toys.blend` | 115 KB |
| `models/creatures/insects.glb` | `blender/creatures/insects.blend` | 22 KB |
| `models/vehicles/vehicle_ufo.glb` | `blender/vehicles/vehicle_ufo.blend` | 15 KB |
| `textures/creatures/texture_insects.webp` | `art_source/vector/texture_insects.mjs` | 65 KB |
| `textures/characters/texture_robot_decals.webp` | `art_source/art_motion/characters/texture_robot_decals.artdraw` | 17 KB |
| `textures/effects/effect_particles.webp` | `art_source/art_motion/effects/effect_particles.artdraw` | 37 KB |
| `ui/ui_logo.webp` | `blender/ui/ui_logo.blend` | 93 KB |

The `_light` versions are for Low and Medium. Grass, trees, bushes, flowers, the ground, the sky and
the moon are made in code.

**The robot.** The script builds the skeleton and every part with Blender 5.3, without its window, and saves the
`.blend` file and a raw export. The second script makes the small files for the game:

```bash
cd games/touch_grass/blender/pipeline
blender -b --factory-startup -P robot_build.py
npm install --no-save @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions meshoptimizer sharp
node pack_models.mjs robot
```

The script builds the `.blend` file from nothing. If you change the robot by hand in Blender, export it to
`blender/exports/` yourself and don't run `robot_build.py` afterwards. Delete `node_modules` when you are done.

**Stones, mushrooms and the log.** `props_build.py` runs in WASD Engine's `blender_build_models` tool, which adds the
baked textures. Save its result as `blender/exports/environment_props_raw.glb`, then run `node pack_models.mjs props`.

**Toys for the gags.** `toys_build.py` builds the rubber duck, whoopee cushion, butterfly, umbrella, daisy and banana
peel the same way as the robot. Then run `node pack_models.mjs toys`:

```bash
blender -b --factory-startup -P toys_build.py -- <folder for a test picture>
```

**Insects.** `insects_build.py` builds all six models the same way as the robot. Then run
`node pack_models.mjs insects`:

```bash
blender -b --factory-startup -P insects_build.py -- <folder for a test picture>
```

Their wings and bodies share one picture. `texture_insects.mjs` in `art_source/vector/` draws it as an SVG. Save that as a
PNG of 1024 × 512 with a transparent background, then as WebP (see Pictures).

**The flying saucer.** `ufo_build.py` builds it the same way, up close and simple for far away. Then run
`node pack_models.mjs ufo`:

```bash
blender -b --factory-startup -P ufo_build.py -- <folder for a test picture>
```

To see a visit at once, start Zen Mode and type `touchGrass.visit.wait = 0` in the browser's console.

**The logo.** `logo_build.py` needs the Oxanium font (weight 800) as a `.ttf` file:

```bash
blender -b --factory-startup -P logo_build.py -- <font file> <output folder>
```

**Pictures.** Export the Art Motion Studio project as PNG to `art_source/art_motion/exports/`, then save it as WebP.
From `games/touch_grass/`:

```bash
ffmpeg -i art_source/art_motion/exports/effect_particles.png -vf scale=512:-1:flags=lanczos -c:v libwebp -quality 82 assets/textures/effects/effect_particles.webp
ffmpeg -i art_source/vector/texture_insects.png -c:v libwebp -quality 80 assets/textures/creatures/texture_insects.webp
ffmpeg -i blender/exports/ui_logo.png -vf scale=960:-1:flags=lanczos -c:v libwebp -quality 82 assets/ui/ui_logo.webp
```

## Tests

From `games/touch_grass/`, with Node 22 or newer:

```bash
node --test "tests/*.test.mjs"
```

They check points, both modes, saves, names and the field (how much tall grass there is, and where a game starts), and that the limits in the game, the SQL file and the Edge Function
agree. There is nothing to install.

## Put it online

Whatever is merged into `main` goes online by itself (see the arcade's README). Before that:

1. Run `node tools/check-catalog.mjs` in the repository's main folder. It has to end with "Everything looks good."
2. Set up the leaderboard, both steps.
3. Play a round on a computer and on a phone.

To take the game out of Coming Soon, change the title in `index.html` and in `data/catalog.js` to `Touch Grass`, and
add its page to `sitemap.xml`.

## Known limits

- iPhones and iPads don't allow a page to turn the screen, and iPhones don't allow full screen. There the game fills
  the page instead.
- Points and parts stay in one browser. There are no accounts, so they don't follow the player to another device.
- The leaderboard can't tell a believable made-up score from a real one (see above).
