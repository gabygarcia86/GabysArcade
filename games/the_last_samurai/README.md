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
- [Models and Blender](#models-and-blender)
- [Project structure](#project-structure)
- [Adding or changing a level](#adding-or-changing-a-level)
- [Save data](#save-data)
- [Performance and settings](#performance-and-settings)
- [Known limits](#known-limits)

## Running it

The game uses ES modules and loads Three.js 0.186.1 from jsDelivr, so it needs a web server and
an internet connection. From the repository root:

```bash
python -m http.server 8000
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
| Pause | Tab / Esc / P, or the ❚❚ button by the score | Pause button | Start |
| Full screen | ⛶ button by the score, or Full Screen in the pause menu | ⛶ button | |
| Mute, FPS | M, \` | | |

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
  lightning; fire and smoke fields; water, waterfalls and koi; wind that moves grass, trees and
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

## Models and Blender

Every character (Hiroshi and his three battle-worn stages, the five enemy types and the five
bosses) has a Blender source in `blender/` and plays from a GLB exported from it:

- `assets/models/{player,enemies,bosses}/*.glb`: Draco-compressed meshes with skin and baked
  vertex colours (70-170 KB each), loaded per level for the characters that level uses.
- `assets/animations/player/samurai_rig_actions.glb`: the shared 22-bone rig with all 53
  actions, played on every character.
- `assets/models/manifest.json` switches each model on. Anything missing falls back to the
  built-in code models (`js/models.js`) and clips (`js/animations.js`), which use the same bone
  and clip names.

The Blender pass on each character: welded geometry with angle-based smoothing, PBR materials
(cloth, lacquered metal, emissive eyes and blade edges), Cycles ambient occlusion baked into the
vertex colours with worn highlights on metal edges, and a narrow bevel on hard edges.
[`blender/README.md`](blender/README.md) covers editing a model or an animation, export
settings, and the pipeline script that rebuilds them all.

`tools/model-viewer.html` previews the built-in code models and animations and exports them as
GLB.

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
│   ├── environments.js     Props, terrain, sky, mountains, water, fire, smoke, grass
│   ├── world.js            Walkable space, ground height and colliders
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
│   ├── models.js           Character models and GLB loading
│   ├── animations.js       Skeleton and animation clips
│   ├── postfx.js           Bloom, colour grading and vignette
│   ├── story.js            Chapter text, scrolls and the ending
│   └── utils.js            Maths helpers
├── assets/                 models (GLB), animations (GLB), audio, textures and ui
├── blender/                Blender sources and the character pipeline (see blender/README.md)
├── config/                 Supabase connection settings
├── tools/model-viewer.html Character and animation viewer with GLB export
├── leaderboard.sql         Supabase setup script
└── manifest.json           Web app manifest (full screen, landscape)
```

## Adding or changing a level

Each chapter is one file in `js/levels/`. A level describes its atmosphere (sky, fog, lights,
weather, colour grade), then lays itself out with the builder API in `build(L)`:

- `L.path(points, width)` and `L.area(x, z, r, y)` define where you can walk. Ground height,
  terrain colour and collision follow from them.
- `L.prop(name, x, z, opts)`, `L.edges(name, opts)` and `L.scatter(name, region, count)` place
  scenery from the prop library in `environments.js`.
- `L.destructible(type, x, z)`, `L.bamboo(list)`, `L.chest(x, z, { treasureId })` and
  `L.collectible(type, x, z, id)` add interactive items.
- `L.encounter({ x, z, r, lock, waves })` places enemies; `L.boss(type, { x, z, r })` sets up a
  boss arena; `L.exit(x, z)` marks the end of the level.

Levels are registered in `js/levels/index.js`.

## Save data

Progress is stored in `localStorage` under `theLastSamurai.save.v1`: unlocked and completed
chapters, best scores and ranks, collectibles found, upgrades, coins and steel, the current
campaign (chapter, score, time) and settings. Continue resumes the campaign at the start of its
current chapter. Settings > Reset progress clears it.

## Performance and settings

- Static props are merged into a few meshes per 40 m area. Bamboo, grass and debris are
  instanced. Weather is shader-animated around the camera. Particles and debris are pooled.
  Point lights are limited to the four nearest fires.
- Each character is a single skinned mesh. Distant enemies stop animating.
- Settings offer Low, Medium and High presets, plus shadow quality, particle density, draw
  distance, resolution scale and post-processing. On **Auto**, the resolution drops when the
  frame rate stays low.
- Shaders are compiled while each level loads, and everything is disposed when a level unloads.

## Known limits

- Scenery and breakable props are still built in code (`js/environments.js`,
  `js/destructibles.js`); only the characters come from Blender so far.
- Heat distortion around fires was left out to keep the game fast on phones.
- Scores are computed in the browser (see the leaderboard note above).

## Sound on iPhone and iPad

Sound starts on the first tap and plays even with the silent switch on (iOS 16.4 or later), like a video would. To silence it, use the game's own sound settings. After a call or a locked screen, it comes back on the next tap at the latest.

## TODO
