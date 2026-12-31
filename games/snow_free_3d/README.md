# Snow Free 3D

An endless downhill snowboarding game for Gaby's Arcade, built with three.js. Ride a mountain that
is different every time, dodge trees and rocks, fly off ramps, land tricks, collect tokens and get
away from Bigfoot.

The game is listed under **Coming Soon**. To publish it, follow "Move a game from Coming Soon to the
public library" in the arcade's README.

## Contents

- [Run it](#run-it)
- [How to play](#how-to-play)
- [Controls](#controls)
- [Points and unlocks](#points-and-unlocks)
- [Set up the leaderboard](#set-up-the-leaderboard)
- [Add music and sounds](#add-music-and-sounds)
- [Graphics settings](#graphics-settings)
- [Loading and download size](#loading-and-download-size)
- [Project structure](#project-structure)
- [Change the game](#change-the-game)
- [Models and textures](#models-and-textures)
- [Testing help](#testing-help)
- [Known limits](#known-limits)

## Run it

There is nothing to build or install. The game needs a web server and an internet connection,
because three.js and the Supabase client come from jsDelivr. From the repository's main folder:

```bash
npx http-server -p 8000
```

Then open <http://localhost:8000/games/snow_free_3d/>. While the game is Coming Soon, enter the PIN
on the arcade's Home page first.

It needs a browser with WebGL 2: Chrome, Edge, Firefox or Safari 15 and newer.

The game opens on a splash screen. **Start Game** (or a tap, click or key press anywhere on it) goes
full screen, turns an Android phone or tablet to landscape and starts the music. iPhones and iPads
don't let a page turn the screen, so there the game can also be played upright, with its own button
layout.

## How to play

- **Ride.** Speed builds up by itself. Steer around trees, rocks, logs and ice.
- **Three hearts.** A hard fall costs one, and hitting something big costs two. Brushing past only
  makes the rider stumble. Every 30 tokens give a heart back.
- **Fly.** Ramps throw the rider into the air. Jump right at the edge for a perfect pop.
- **Land straight.** Points for a trick come when the board lands. A slightly crooked landing pays
  less, and a bad one pays nothing and costs a heart.
- **Bigfoot** turns up after a while. Keep your speed, and steer or jump away when he lifts his arms.
  If he grabs the rider, the run is over. After about 20 seconds he gives up.

**In the main menu, click or tap the snowboarder.** He does one of twelve silly gags, such as a chicken
dance, a headspin or a fart that sends him into the sky. They come from a shuffled bag, so none
repeats before all of them have been seen. A tap while he's busy lines up one more.

The mountain changes as you go: groomed runs, forests, passes, rock fields, frozen lakes, bowls and
more. Snowfall changes between light, medium and heavy, and the time of day moves on.

## Controls

| Action | Keyboard | Touch | Gamepad |
| --- | --- | --- | --- |
| Steer | A D or ← → | Stick | Left stick or D-pad |
| Lean forward, go faster | W or ↑ | Stick up | Left stick up |
| Lean back, brake | S or ↓ | Stick down | Left stick down |
| Jump | Space | Jump | A |
| Spin left, spin right | Q, E | Spin | LB, RB |
| Backflip, frontflip | Z, X | Back, Front | X, Y |
| Grab | C | Grab | B |
| Boost | Shift | Boost | RT |
| Pause | Esc or P | ❚❚ button | Start |
| Sound, full screen | M, F | Corner buttons | |

Hold a spin or flip to keep turning. Spins, flips and grabs can be combined in one jump.

**Touch controls** appear on phones and tablets. The stick comes up under your thumb anywhere on the
left half of the screen. In **Settings > Touch**, players can change the size and transparency of the
buttons, and **Edit touch layout** lets them drag every control and resize it with − and +.
Landscape and upright each keep their own layout. **Restore default layout** puts everything back.

**Pausing.** Only the pause screen itself can resume a run. In its settings, in the touch editor and
in the "Leave this run?" question, the pause button is dimmed, and Esc goes back one page. Switching
tabs, leaving full screen or turning the phone pauses the game and never resumes it.

## Points and unlocks

| What | Points |
| --- | --- |
| Distance | 1 for each metre |
| Token | 100 |
| Ice crystal | 500 |
| 180, 360, 540, 720 spin | 100, 250, 400, 600 |
| Flip, double flip | 400, 800 |
| Grab | 150, and more for holding it |
| Different tricks in one jump | 30% extra for each extra kind |
| Long jump | 60 a second, from 1.6 seconds |
| Perfect pop with a clean landing | 25% extra |
| Rough landing | 60% less |
| Close call | 50 |
| Outrunning Bigfoot | 1,500 |

Landing tricks one after the other raises the multiplier, up to ×4. Doing the same trick again and
again pays less each time.

**The score** belongs to one run and goes on the leaderboard. **Unlock points** are kept between
runs: each run adds a quarter of its score. They pay for snowboards (30, of which 5 are free) and
helmets (15, of which 3 are free). Jacket, pants and glove colors are free.

Progress and settings are saved in this browser (`localStorage`, under `snowFree3D.save`). A damaged
save is repaired where possible, and the old text is kept under `snowFree3D.save.old`.

## Set up the leaderboard

The leaderboard uses the arcade's shared Supabase project. Do this once, and again whenever
`database/snow_free_3d_leaderboard.sql` has changed:

1. Open the [Supabase dashboard](https://supabase.com/dashboard) and choose the project
   `rhlwushiprnnivtksvlu`.
2. In the menu on the left, open **SQL Editor** and press **New query**.
3. Copy everything from `database/snow_free_3d_leaderboard.sql`, paste it in and press **Run**.
4. **Check it:** the result below the editor should be a table with the columns `player_name`,
   `score`, `distance`, `tricks`, `tokens` and `created_at`. It's empty at first.
5. Open the game, choose **Leaderboard** and look for "No scores yet. Be the first one!". Then finish
   a run and send a score.

The script is safe to run again and keeps all scores. Queries for removing entries are at the bottom
of the file, commented out.

**What the database allows.** Visitors can read the board and add a score, but never change or delete
one. The database checks every nickname (3 to 16 letters, numbers, spaces, `_` or `-`, and no rude
words), refuses scores that aren't possible, and accepts at most 5 scores a minute for one nickname and 60 a
minute in total.

**What it can't do.** The score is worked out in the player's browser, so someone with technical
skills could send a made-up score that looks believable. Stopping that takes a server-side check,
such as a Supabase Edge Function that plays the run again. That isn't part of the game yet.

The address and the public key are in `js/leaderboard/supabase-config.js`. That key is meant to be
public. Never put a `service_role` or secret key in the game.

If Supabase can't be reached, the game says so in plain words and still shows the best runs on this
device.

## Add music and sounds

All music and sounds are made in code. To play your own files instead, see
[assets/audio/README.md](assets/audio/README.md).

## Graphics settings

**Settings > Graphics** has Auto, Low, Medium, High and Ultra, and a separate setting for each costly
effect: shadows, ambient occlusion, bloom, god rays, ice reflections, motion blur, post-processing,
powder particles, snowfall density, clouds, view distance, terrain detail, grass and bushes, texture
quality, anti-aliasing and effects quality.

- Auto starts phones and tablets on Low or Medium and computers on High. It never picks Ultra.
- When frames stay slow, the picture gets less sharp step by step. In Auto, the game then moves to
  the next lower preset. It never changes a preset the player chose.
- Quality never changes the mountain, the obstacles or the points.
- Motion blur starts switched off on devices that ask for less movement. The rider, Bigfoot and the
  tokens always stay sharp.

All presets are in one table, `PRESETS` in `js/core/config.js`.

The heaviest places found, and the time for one frame at 1920 × 1080 on a GeForce RTX 3060 (60 frames
per second leave 16.7 ms):

| Preset | Draw calls | Triangles | Slowest frame time |
| --- | --- | --- | --- |
| Low | 75 | 344,000 | 3.4 ms |
| Medium | 131 | 672,000 | 6.4 ms |
| High | 197 | 854,000 | 7.7 ms |
| Ultra | 272 | 1,512,000 | 10.9 ms |

How the look is made, and what the lower presets use instead:

| Technique | Where | Low and Medium |
| --- | --- | --- |
| Light scattering in the air: sky color, blue distance | `weather/atmosphere.js` | Medium the same, Low a color gradient |
| Clouds with real depth, lit by the sun | `weather/clouds.js` | Painted clouds |
| Sea of clouds in the valley | `weather/cloudsea.js` | Low: fog only |
| Fractal hills, cliffs with ledges, frozen waterfalls | `generation/course.js`, `terrain.js` | The same shapes with a coarser mesh |
| Trees that branch again and again, bushes, grass | `generation/plants.js` | Fewer bushes and less grass |
| Soft shadows (PCSS) | `effects/softshadows.js` | Medium: a small, plain shadow map. Low: baked shade |
| Ambient occlusion (GTAO), light between the trees, god rays, motion blur, bloom, color grading | `effects/postfx.js` | Medium: bloom and grading. Low: none |
| The world mirrored in the ice | `effects/mirror.js` | A plain sky reflection |
| Powder clouds from a smoke simulation | `effects/powder.js` | Low: soft puffs |
| Bigfoot's feet follow the ground (inverse kinematics) | `characters/bigfoot.js` | The same |
| Things hidden behind a hill aren't drawn | `generation/scatter.js` | The same |

## Loading and download size

| Step | Size | When |
| --- | --- | --- |
| Main menu: rider, board, trees, rocks, mountains | 2.5 MB (2.2 MB on Low) | Before the Start Game button |
| A run: ramps, props, Bigfoot and their textures | 1.5 MB (1.2 MB on Low) | In the background once the menu is ready |
| The game's own code, fonts and logo | 0.5 MB | With the page |

The whole game is about 4.6 MB, plus three.js from jsDelivr.

A failed download is tried up to five times. If it still fails, the player gets a **Try again** button
and a way back to the menu. The lists of files for each step are in `js/core/needs.js`. Put a new
model in the step that uses it.

## Project structure

```text
snow_free_3d/
├── index.html              Page, splash screen, display during a run
├── css/                    style.css and splash.css
├── js/
│   ├── main.js             Connects everything
│   ├── splash.js           Splash screen, full screen, landscape
│   ├── core/               Game loop, view, cameras, input, downloads, presets (config.js)
│   ├── generation/         The endless mountain: zones, course, terrain, trees, rocks and plants
│   ├── physics/            How the board rides, flies, lands and crashes
│   ├── gameplay/           Ramp shapes
│   ├── tricks/             Trick names, points, combo multiplier
│   ├── characters/         Rider, his gags in the main menu (antics.js, props.js), Bigfoot, his behavior,
│   │                       and the skeleton code that moves both
│   ├── effects/            Materials, soft shadows, post-processing, ice reflections, powder, trail, tokens
│   ├── weather/            Sky, clouds, time of day, snowfall
│   ├── customization/      Boards, helmets, colors and the painter that draws the designs
│   ├── audio/              Sounds and music
│   ├── leaderboard/        Supabase address and requests
│   ├── storage/            Saves
│   └── ui/                 Menus, display during a run, touch controls
├── assets/                 Files the game loads
├── database/               Leaderboard SQL
├── blender/                Models, build scripts and full-size exports. Not published
└── icon/
```

## Change the game

| To change | Edit |
| --- | --- |
| Speed, hearts, jump strength | `RIDE` in `js/core/config.js` |
| Points | `SCORE` in `js/core/config.js`. If points go up a lot, raise the limit in the SQL file too |
| When Bigfoot comes, how fast he is, how long he stays | `BIGFOOT` in `js/core/config.js` |
| Kinds of terrain, and what grows and stands there | `js/generation/zones.js` |
| The gags in the main menu | `GAGS` in `js/characters/antics.js`. A new one joins the bag by itself. Comic drawings and goggle eyes are in `js/effects/doodles.js` |
| Snowboards, helmets, colors and prices | `js/customization/` |
| Weather and time of day | `js/weather/` |

## Models and textures

The models were built with the scripts in `blender/pipeline/` (Blender 5.3, without its window). Each
script saves an editable `.blend` file and a raw export:

```bash
cd games/snow_free_3d/blender/pipeline
blender -b --factory-startup --python env_build.py -- trees <folder for check pictures>
```

| Script | Makes |
| --- | --- |
| `rider_human.py`, `rider_cloth.py`, `rider_build.py` | The rider, in this order. The first one needs WASD Engine's Blender (MakeHuman, CC0 parts only) |
| `bigfoot_build.py` | Bigfoot |
| `board_build.py` | The snowboard and bindings |
| `env_build.py` | `trees`, `rocks`, `ramps` or `props` |
| `logo_build.py` | The logo |
| `powder_sim.py` | The simulated powder cloud, as `blender/exports/powder_burst.png` |
| `textures.py` | Textures and smaller copies of the baked maps |
| `pack_models.mjs` | The compressed models in `assets/models/` |

After a model has changed, make the compressed copies again:

```bash
npm install --no-save @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions meshoptimizer
node pack_models.mjs
```

For pictures: `textures.py maps . .` for the rider and Bigfoot, `textures.py impostors . .` for distant
trees and `textures.py logo . .` for the logo. `textures.py surfaces` also needs the ambientCG
materials listed at the top of the script.

The powder cloud: `blender -b --factory-startup --python powder_sim.py -- ../exports <folder for the
simulation>` (about a minute), then save the PNG as `assets/effects/powder_burst.webp` at 50% quality.

The surface textures (snow, rock, bark, ice, planks) come from [ambientCG](https://ambientcg.com),
CC0. Everything else was made for this game. The font is Barlow Condensed (SIL Open Font License).

## Testing help

Add these to the address to get the same ride every time:

| Address | Does |
| --- | --- |
| `?seed=123` | Always the same mountain |
| `?mood=morning` | `morning`, `midday`, `golden`, `dusk` or `moonlit` |
| `?weather=heavy` | `light`, `medium` or `heavy` |
| `?from=3000` | Starts 3,000 metres down the mountain |

Scores from such rides count like any others.

## Known limits

- iPhones and iPads don't allow a page to turn the screen, and iPhones don't allow full screen. There
  the game fills the page instead.
- The leaderboard can't tell a believable made-up score from a real one (see above).
