# The Last Samurai

A 3D samurai action-adventure for Gaby's Arcade, built with Three.js. Play as Hiroshi Kage
through ten chapters and five boss duels to face Lord Akuma, the warlord who burned his village.

The game is currently listed under **Coming Soon**. To publish it, remove `Coming Soon - ` from
the `<title>` in `index.html` and from `title` in `data/catalog.js`.

## Contents

- [Running it](#running-it)
- [Controls](#controls)
- [Features](#features)
- [Online leaderboard (Supabase)](#online-leaderboard-supabase)
- [Music](#music)
- [Models, textures and effects](#models-textures-and-effects)
- [Loading](#loading)
- [Project structure](#project-structure)
- [Adding or changing a level](#adding-or-changing-a-level)
- [Save data](#save-data)
- [Performance and settings](#performance-and-settings)
- [Known limits](#known-limits)

## Running it

The game uses ES modules and loads Three.js 0.186.1 from jsDelivr, so it needs a web server and
an internet connection. From the repository root:

```bash
npx http-server -p 8000
```

Then open <http://localhost:8000/games/the_last_samurai/>. While the game is Coming Soon, the
arcade's PIN dialog unlocks the direct link.

The game opens on a splash screen. **Start Game** (or a tap, click or key press anywhere on it)
goes full screen (you can turn that off in Settings), turns a phone or tablet to landscape and
starts the music, then the main menu opens. The game is only played in landscape: where the browser
can't turn the screen (iPhones and iPads), a "Turn your device" screen covers the game while it's
held upright, and a fight pauses.

## Controls

| Action | Keyboard and mouse | Touch | Controller |
| --- | --- | --- | --- |
| Move | WASD / arrows | Left stick | Left stick |
| Camera | Mouse (click to capture), wheel to zoom | Drag the right side | Right stick |
| Light attack | Left click (or J) | Attack | X / Square |
| Heavy attack | Right click (or K) | Heavy | Y / Triangle |
| Dodge / sprint | Shift (hold to sprint) | Dodge | B / Circle |
| Jump | Space | Jump | A / Cross |
| Block / parry | F (hold; tap just before a hit to parry) | Block | RB or LT |
| Special | Q | Special | RT |
| Lock on | R or middle click | Lock | LB |
| Interact | E | Use | D-pad up |
| Pause | Tab / Esc / P, or the ❚❚ button in the top-right corner | ❚❚ button | Start |
| Full screen | ⛶ button in the top-right corner, or Full Screen in the pause menu | ⛶ button | |
| Mute | M, the speaker button in the top-right corner, or Settings > Audio | Speaker button | |
| Show FPS | \` | | |

**Mute, full screen and pause** sit in the top-right corner during play. Mute silences music and
effects and is remembered for the next visit. On the pause screen the pause button turns into a play
button; on the pages opened from it (settings, controls, touch layout editor) it's dimmed and can't
resume the game, while mute and full screen keep working.

**Touch controls** appear automatically on phones and tablets (and on any touch screen as soon
as it's touched). The move stick floats: a thumb anywhere on the left half of the screen (or on
the resting stick) brings it up right under the thumb. The camera keeps itself behind the player,
and dragging on the right half still turns it by hand. In **Settings > Touch controls** players can change the button size and
transparency, force the controls to always show, and **Edit touch layout**: drag the joystick
and every button anywhere, tap one to select it and resize it with − / +, then Save (or Cancel,
or Defaults). Positions are stored as a share of the screen, so they survive rotation and
different phones, and they're saved with the rest of the settings. **Restore default layout**
puts everything back.

## Features

- **Hiroshi stays visible**: any part of the HUD he's behind (health, score, mission, boss bar,
  messages, corner buttons) fades until he's clear of it (`_fadePanels()` in `js/ui.js`).
- **Ten chapters** with distinct environments, weather and music: The Fallen Village (night
  fire), Bamboo Forest, Forgotten Temple, Frozen Pass (snowstorm), Burning Fields (sunset grass),
  Village of Shadows (rain and lightning), Cherry Blossom Garden, Fortress of Ashes, Path of
  Vengeance (mountain mist) and The Last Samurai (storm courtyard).
- **Five bosses** with their own moves and phases: the Shadow Assassin (smoke teleports,
  shuriken fans, shadow clones), the Iron Warlord (ground slams, charges, an armoured stance broken
  by heavy attacks), the Crimson Blade (crimson slash waves, a counter stance), the Dragon General
  (wide sweeps, dragon flame, reinforcements) and Lord Akuma (a second-phase transformation to dual
  blades and lightning storms). Each has a cinematic introduction and finishing sequence.
- **Combat**: light combos (3 hits, up to 5 with upgrades) with input buffering, heavy attacks
  that break guards and armour, sprint thrusts, plunging jump attacks, auto-targeting with
  lunges, lock-on, blocking (stops every attack for no damage), perfect parries with counter
  windows, dodge rolls that take no damage, with "perfect
  dodge" slow motion, hitstop, camera shake, sword trails, sparks and weapon clashes. Silent
  strikes defeat unaware enemies from behind.
- **Five enemy types** (samurai, ninja, heavy samurai, sumo, elite) on a state machine: patrol,
  investigate noises, chase, circle, attack, block, dodge, stagger and recover. An attack-token
  director stops them all swinging at once. Wind-ups show a white glint (parry it) or a red
  flash (can't be parried: block or dodge it).
- **Destruction**: crates, barrels, explosive barrels (chain reactions), pots, lanterns,
  fences, dummies, carts, chests, sheds, barricades and weapon racks shatter into pooled debris.
  Bamboo can be cut, and the top topples away from the blade.
- **Power-ups and collectibles**: health, ki, damage, speed, defense, double score and spirit
  orbs; coins and tamahagane steel; three hidden scrolls (with story text), a samurai emblem and a
  secret treasure in every chapter.
- **Progression**: 13 upgrades across Katana, Defense, Agility and Spirit, bought with coins and
  steel between chapters. Hiroshi's armour grows more battle-worn as the campaign goes on.
- **Scoring**: points per enemy type, props and collectibles, a combo multiplier up to x4,
  completion and undefeated bonuses, and an S to D rank per chapter.
- **Puzzles and traps**: temple bells that open the sanctum (Chapter 3), spike traps and a hidden
  treasure room (Chapter 7), barricades and staged gates (Chapter 8).
- **Atmosphere**: shader-animated rain, snow, leaves, petals, embers and ash; ground mist;
  lightning; fire and smoke from fluid simulations; water, waterfalls and koi; wind that moves grass, trees and
  cloth, and grass that parts around the player.
- **Audio**: every effect, ambience and the soundtrack are synthesized live (Web Audio API).
  Music is a procedural Japanese-inspired score (koto, shamisen, shakuhachi, taiko, strings)
  with a combat layer that fades in during fights.

## Online leaderboard (Supabase)

The leaderboard uses your existing Supabase project (`rhlwushiprnnivtksvlu`), the same one the
other arcade games use, with its own table.

**One-time setup:** open the Supabase dashboard, go to **SQL Editor > New query**, paste the
contents of [`leaderboard.sql`](leaderboard.sql) and click **Run**. It creates:

- the `the_last_samurai_scores` table (`id` uuid, `player_name`, `score`, `completion_time`,
  `levels_completed`, `enemies_defeated`, `victory`, `created_at`) with checks that reject
  impossible scores, times and names,
- row level security that lets visitors **read** the board but not insert, edit or delete rows
  directly,
- `submit_the_last_samurai_score(...)`, the only way to add a score. It validates the name (1 to 16
  printable characters), rate-limits submissions (one per name every 30 seconds, 30 a minute
  overall) and returns the new entry's rank,
- `the_last_samurai_rank(id)`, so players can see where their own submitted score stands.

The table is named `the_last_samurai_scores` rather than a generic `leaderboard` so it can't
clash with the other games in the same project.

**Connection details** live in [`config/supabase.js`](config/supabase.js): the project URL and
the publishable (anon) key. The publishable key is designed to be public; the rules in the SQL
decide what it can do. Never put a service-role key there. `config/supabase.example.js` shows
the format. Set `url` to `""` to switch the online board off.

**In the game:** the Leaderboard button on the main menu shows the top 10 and your best
submitted score with its current rank. After a game over in a campaign, or after defeating Lord
Akuma, the player can enter a name and submit; the top 10 then appears with their entry
highlighted. Chapter replays from Level Select aren't ranked. If Supabase can't be reached, the
game keeps working and shows a friendly message; progress is always saved on the device.

As with every browser game, scores are calculated on the player's machine, so the checks stop
impossible or spammy entries but can't prove that a believable score was honestly earned.

## Music

See [`assets/audio/README.md`](assets/audio/README.md). In short: put a file in
`assets/audio/music/` and add its path to `assets/audio/music-config.js`. Any track you leave
empty uses the built-in procedural music.

## Models, textures and effects

Everything the player sees comes from editable sources in `blender/` and `art_source/`. Neither
folder is published. [`blender/README.md`](blender/README.md) covers every step in detail.

| What | Loaded by the game | Made with |
| --- | --- | --- |
| 13 characters, each in a detailed and a light version | `assets/models/{player,enemies,bosses,npc}/*_v2.glb` and `*_v2_low.glb` | Blender: `characters.py` and `designs.py` over people from MakeHuman |
| Faces | `assets/textures/characters/faces.webp` | `face_atlas.py` |
| Skeleton with 53 animations, shared by everyone (about 35 of them, such as walking and most attacks, are made in `js/animations.js`) | `assets/animations/player/samurai_rig_actions.glb` | Blender |
| Buildings, temples, fortress, trees, rocks and props, in six packs | `assets/models/environment/kit_*.glb` and `kit_*_low.glb` | Blender: `environment_kit.py` |
| Leaves, needles, grass and flowers | `assets/textures/foliage.webp` | Blender: `foliage_atlas.py` |
| 26 surfaces (wood, stone, snow, silk, lacquer...), each with color, relief, roughness and depth | `assets/textures/surfaces/{512,1k}/` | `surfaces.py`, from Poly Haven photo scans and patterns made in the script |
| Fire, explosion and smoke | `assets/textures/effects/fx_sim.webp` | Fluid simulations in Blender: `fx_sim.py`, then `fx_sheet.py` |
| Petals, leaves, ink, sword strokes, the ensō ring | `assets/textures/effects/fx_painted.webp` | Art Motion Studio: `art_source/art_motion/effects/effect_painted.artdraw` |

A character is one mesh and one draw call: 11,000-35,000 triangles in detail, 3,400-9,100 in the
light version. Which character looks like what, and where its blade is, stands in `CAST` in
`js/models.js`.

To see every character and animation the way the game draws them, serve the repository and open
`tools/model-viewer.html` (`?lineup` shows the whole cast).

### Making the compressed pictures again

From this folder, in Python with Pillow (and numpy for `fx_sheet.py`):

```bash
python blender/pipeline/to_webp.py cutout art_source/art_motion/exports/effect_painted.png assets/textures/effects/fx_painted.webp 1024 50
python blender/pipeline/fx_sheet.py <folder with the simulated frames> blender/exports/effect_sim.png assets/textures/effects/fx_sim.webp 50
```

## Loading

The game loads in steps, and `js/needs.js` holds the lists.

1. **Before Start Game:** the scene behind the menu and nothing else, about **2.9 MB** of models
   and pictures (3.7 MB with the code).
2. **In the background, once the menu is open:** the rest, the next chapters first. It waits
   during a fight. A phone on Medium downloads about **9 MB** in all, a computer on High about
   **16 MB**. Three.js comes on top of that, from jsDelivr.
3. **Starting a chapter** waits only for its own files, which jump the queue. After a second or so
   the loading screen offers a way back to the menu. If a download keeps failing, it says so and
   shows **Try again**.

A new model or texture goes into the chapter that uses it in `js/needs.js`, not into the menu's
list. `js/assets.js` does the downloading: four files at a time, each one once, with retries.

## Project structure

```text
the_last_samurai/
├── index.html              Page shell, HUD and touch controls markup
├── css/style.css           All styling
├── js/
│   ├── main.js             Boot and first-interaction handling
│   ├── game.js             Renderer, loop, state flow, cinematics, results, settings
│   ├── player.js           Hiroshi's controller and combat
│   ├── enemies.js          Enemy AI, encounters and the attack director
│   ├── bosses.js           The five bosses
│   ├── combat.js           Hitstop, slow motion, sword trails, hazards
│   ├── character.js        Shared character base (movement, knockback, flashes)
│   ├── camera.js           Third-person camera and cinematic shots
│   ├── levels.js           Level loading and the level builder API
│   ├── levels/             One file per chapter, plus common.js helpers
│   ├── environments.js     Props, terrain, plants and how they are merged into few draw calls
│   ├── kit.js              Reads the Blender kit
│   ├── surfaces.js         The shared surface library: relief, wetness, snow and moss, light through cloth
│   ├── atmosphere.js       Sky, mountains, layered fog and light shafts
│   ├── water.js            Flowing water, reflections and waterfalls
│   ├── fire.js             Fire and smoke in the scenery
│   ├── world.js            Walkable space, ground height and colliders
│   ├── fx.js               The two effect sheets, warning circles, shockwaves, the exit gate
│   ├── particles.js        Pooled particle effects and debris
│   ├── weather.js          Rain, snow, leaves, petals, embers, mist, lightning, wind
│   ├── destructibles.js    Breakable props and cuttable bamboo
│   ├── powerups.js         Power-ups, currency and collectibles
│   ├── progression.js      Save data, upgrades and stats
│   ├── scoring.js          Points, combos and ratings
│   ├── leaderboard.js      Supabase REST client
│   ├── audio.js, music.js  Synthesized sound and procedural music
│   ├── ui.js               Menus, HUD and screens
│   ├── controls.js         Keyboard, mouse, touch and gamepad input
│   ├── touchControls.js    On-screen joystick and buttons, and the touch layout editor
│   ├── models.js           Character models and their material
│   ├── assets.js           Downloads: queue, retries, progress
│   ├── needs.js            What the menu and each chapter have to download
│   ├── config.js           The graphics presets
│   ├── animations.js       Skeleton and animation clips
│   ├── postfx.js           Glow, contact shading, light rays, depth of field, colour grading
│   ├── softshadows.js      Shadows that get softer with distance
│   ├── shared.js           Time, wind and player position, shared by all shaders
│   ├── story.js            Chapter text, scrolls and the ending
│   └── utils.js            Maths helpers
├── assets/                 models (GLB), animations (GLB), audio, textures and ui
├── art_source/             Art Motion Studio projects and their exports
├── blender/                Blender sources and the scripts that build them (see blender/README.md)
├── config/                 Supabase connection settings
├── tools/model-viewer.html Character and animation viewer
├── leaderboard.sql         Supabase setup script
└── manifest.json           Web app manifest (full screen, landscape)
```

## Adding or changing a level

Each chapter is one file in `js/levels/`. A level describes its atmosphere (sky, fog, lights,
weather, colour grade), then lays itself out with the builder API in `build(L)`:

- `L.path(points, width)` and `L.area(x, z, r, y)` define where you can walk. Ground height,
  terrain colour and collision follow from them.
- Buildings level the ground under themselves, and walls and cliffs start at the lowest ground along
  their length (`LEVEL_GROUND` and `LOWEST_GROUND` in `levels.js`). Place buildings before the plants
  and scenery around them.
- `L.prop(name, x, z, opts)`, `L.edges(name, opts)` and `L.scatter(name, region, count)` place
  scenery from the prop library in `environments.js`.
- `L.destructible(type, x, z)`, `L.bamboo(list)`, `L.chest(x, z, { treasureId })` and
  `L.collectible(type, x, z, id)` add interactive items. `L.bell(x, z, rot)` hangs a bell in a bell tower.
- `L.encounter({ x, z, r, lock, waves })` places enemies; `L.boss(type, { x, z, r })` sets up a
  boss arena; `L.exit(x, z)` marks the end of the level.

Levels are registered in `js/levels/index.js`.

## Save data

Progress is stored in `localStorage` under `theLastSamurai.save.v1`: unlocked and completed
chapters, best scores and ranks, collectibles found, upgrades, coins and steel, the current
campaign (chapter, score, time) and settings. Continue resumes the campaign at the start of its
current chapter. Settings > Reset progress clears it.

## Performance and settings

**Settings > Graphics** has Auto, Low, Medium, High and Ultra. Auto is the default: it starts phones
and tablets on Low or Medium and computers on High. Below it, each costly effect has a control of its
own: shadows, light shafts, particles, grass and bamboo, draw distance, resolution, reflections, glow,
contact shading and film colours. Changes show at once. The detail of models and textures, and extra
grass, follow in the next chapter.

- Every preset is a row in `js/config.js`, and each effect reads its value from there. Presets
  never change collisions, enemies, items or scores.
- When frames stay slow, the resolution drops step by step. On Auto, the next lower preset follows.
  A preset the player picked stays, and so do switches they changed themselves.
- An effect that is off costs nothing: its render pass is skipped.
- Scenery is merged into a few meshes per area. Bamboo, grass and debris are instanced. Particles
  come from fixed pools.

Measured at the start and first fight of each chapter:

| Preset | Draw calls | Triangles, shadows included |
| --- | --- | --- |
| Low | 120-270 | 115,000-230,000 |
| Medium | 180-330 | 280,000-430,000 |
| High | 180-340 | 690,000-1,310,000 |
| Ultra | 180-345 | 730,000-1,330,000 |

## Known limits

- Heat distortion around fires was left out to keep the game fast on phones.
- Scores are computed in the browser (see the leaderboard note above).

## Credits

- People under the armour: MakeHuman / MPFB system assets (CC0).
- Photo scans behind some surfaces: Poly Haven (CC0). The ids are in `blender/pipeline/surfaces.py`.
- Everything else is original.

## Sound on iPhone and iPad

Sound starts on the first tap and plays even with the silent switch on (iOS 16.4 or later), like a video would. To silence it, use the game's own sound settings. After a call or a locked screen, it comes back on the next tap at the latest.

## TODO
