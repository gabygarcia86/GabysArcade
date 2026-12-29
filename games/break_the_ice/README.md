# Break The Ice

A 3D arcade game for phones and computers. Pebble the penguin is standing on a floating ice floe, and you smash the floe apart one block at a time while tilting it to keep Pebble out of the water. Built with Three.js and the cannon-es physics engine. Pebble, the ice and the scenery are 3D models made in Blender.

## Play locally

The game loads ES modules and 3D models, so it has to be served over http rather than opened as a file. From the repository root:

```bash
python -m http.server 8000
```

Open <http://localhost:8000/> and enter through the Coming Soon card. Opening the game's URL directly sends you back to the arcade until you've entered the PIN. To publish the game, remove `Coming Soon - ` from the `<title>` in `index.html` and from its entry in `data/catalog.js`.

Three.js and cannon-es load from cdn.jsdelivr.net, so the game needs an internet connection. To test tilt controls on a phone, open the computer's address on the same Wi-Fi network. iPhones only allow motion sensors on https pages, so the tilt controls only work there on the live site.

## Set up the leaderboard

Do this once:

1. Open the Supabase project's **SQL Editor** and choose **New query**.
2. Paste all of [`leaderboard.sql`](leaderboard.sql) and choose **Run**.
3. Open **Leaderboard** in the game. It should say that there are no scores yet.

Scores are stored in the `break_the_ice_scores` table, with one board for Classic and one for Time Attack. The project URL and publishable key are in `js/ui/leaderboard.js`. The key is meant to be public, and the SQL limits visitors to reading the boards and adding scores. Scores are calculated in the browser, so the SQL rejects impossible values, but a determined cheat could still post a believable fake. Delete entries with the commented queries at the bottom of the SQL file.

Players submit a score from the Game Over screen, which then shows the top 10 with their entry highlighted. The main menu's **Leaderboard** button shows the same boards. Challenges aren't on the leaderboard.

## How it plays

- **Tilt** the floe and Pebble slides downhill. The physics are real: Pebble has weight, momentum and a little friction, and different ice grips differently.
- **Tap a block** to swing the ice mallet at it. Each swing costs one action.
- **The floe leans toward Pebble.** The further Pebble stands from the middle of the remaining ice, the more the floe sinks on that side. Smaller floes tip faster, so you tilt against the lean to stay balanced.
- **Edges:** when Pebble slides off a block it teeters and flaps, pulling back toward the ice for a moment. Keep sliding and it falls in.
- **Combos:** breaks within a few seconds of each other build a combo multiplier up to x8. Slipping over an edge drops it.

### Modes

| Mode | How it works |
| --- | --- |
| Classic | Rounds with a set number of swings. Use them all and keep Pebble dry for two seconds to clear the round. Each round adds new ice types, a stronger lean, hazards (round 2+), rougher seas (round 5+), holes (round 7+) and a slowly turning floe (round 9+). |
| Time Attack | 90 seconds and unlimited swings. Break the floe down to 14 blocks for a wave bonus and 8 extra seconds. Breaks less than a second apart score a speed bonus. |
| Challenges | 30 hand-made puzzles that get harder as you go: break counts, leave-N-blocks, flagged targets, survival, no tilting, rough seas, chain reactions and score goals. The later ones add hazards, power-ups, bigger floes and a spinning sea. The first three are open; finishing challenges opens the rest. |

### Ice

| Ice | Points | What it does |
| --- | --- | --- |
| Standard | 100 | One hit |
| Cracked | 150 | Shatters instantly |
| Reinforced | 250 | Takes three hits |
| Slippery | 120 | Almost no grip, so Pebble slides much further |
| Bonus | 300 | A frozen fish inside |
| Explosive | 200 | Tap once to see what it will destroy (glowing orange), tap again to detonate. Chains into other explosives. Reinforced ice survives the blast |
| Unstable | 175 | Tips when a neighbour breaks and crumbles on the third shove. Crumbles if Pebble stands on it for about two seconds |

### Power-ups

In Classic and Time Attack, power-ups pop up on the ice every few seconds (at most two at a time). Move Pebble onto one to collect it. Each lasts 10 seconds, and it falls into the sea if its block breaks.

| Power-up | What it does |
| --- | --- |
| Golden Fish | +250 points (the most common) |
| Ice Diamond | +750 points (rare) |
| Combo Star | +2 combo and a full combo timer |
| Double Points | Everything scores double for 10 seconds (shown on the HUD) |

### Hazards

From Classic round 2 (Time Attack wave 1), the sea joins in. One hazard at a time, each announced with a hint and an arrow on the water, and they come more often in later rounds. The first fifteen challenges have none, so the puzzles stay fair; from challenge 16 on, some bring hazards in on purpose, and a challenge card says so.

| Hazard | From | What it does |
| --- | --- | --- |
| Gust of Wind | Round 2 | Pushes Pebble for a few seconds. The snow blows with it |
| Leaping Fish | Round 2 | A red ring marks where a fish will leap across. Get out of the ring, or it knocks Pebble aside. Dodging it scores +100 |
| Big Wave | Round 3 | Rolls in from one side, rocks the floe and shoves Pebble |
| Drifting Iceberg | Round 4 | Rams the floe, damaging 2 or 3 edge blocks (no points) and giving everything a big jolt |

### Scoring

- Block points multiplied by the combo (x1 to x8).
- Explosions: +100 for every extra block.
- Power-ups: +250 or +750, and Double Points doubles block and explosion points. Dodged fish: +100.
- Classic: a survival bonus each round (500 + 250 × round) and +1,000 for a round without a slip.
- Time Attack: +50 speed bonus, 750 × wave for clearing a wave, +2,000 for still standing at the end.
- Challenges: 2,000 + 250 × challenge number, +1,000 without a slip.

### Sharing

**Share Score** on the results screen copies a screenshot of the screen (the scene and your results) to the clipboard, ready to paste into a chat or post. Where a browser can't put images on the clipboard, it opens the share sheet instead, or saves the picture as a download. Copying needs the game served over HTTPS (or from localhost).

### Penguins

45 penguins to collect: 30 regular ones and 15 legendary ones. Each is a different outfit or body on Pebble, all modelled in Blender: Construction, Explorer, Chef, Pirate, Bumblebee, Cowboy, Viking, Snowboard, Baller, Firefighter, Detective, Pilot, Dino, Super, Royal, Ninja, Rockstar, Knight, Sumo, Astronaut, Robo-Pebble, Zombie, Count Pebbula (vampire), Rainbow, Mad Scientist, Wizard, Mummy, Disco and Dragon. The legendary ones are Golden, Silver, Shadow, Lava, Galaxy, Thunder, Diamond, Samurai, Cyber, Mecha Titan, Phoenix, Grim Reaper, Crystal, Emperor and Alien. Many carry an effect: gold glints, chrome glints, crystal and diamond sparkles, purple smoke, lava embers, flames, lightning sparks, a starfield, cherry blossom, neon pixels, steam, royal confetti, the reaper's smoke and green wisps, wizard stars, rainbow stars, flask bubbles and disco glitter.

They unlock as you play, from easy to hard: games played, rounds reached, blocks broken, combos, best scores, power-ups collected, fish dodged, time on the ice, Time Attack waves, challenges, and lifetime points across all games. The legendary ones need the big goals, such as 500,000 and then 1,000,000 lifetime points, 50,000 in one game, round 12, a x10 combo, 20, 25 and then all 30 challenges, 5,000 blocks, 25 fish dodged, Time Attack wave 7, eight minutes on the ice and 100 games. The Alien comes last: it needs every other penguin.

The **Penguins** screen has a tab for regular and one for legendary penguins, a progress bar for each locked one ("3 / 5"), and NEW badges (also on the menu button) until you look at a new one. The results screen celebrates any penguin you unlocked that game, with a **Wear it!** button. Otherwise it shows the locked penguin you're closest to and what it needs. The list, with each penguin's outfit, colours, expression, effect and unlock rule, is in `js/game/skins.js`.

Tap Pebble on the main menu for one of 24 silly bits: toots (including a thunderous one, a frozen one and a toot tune), belly jiggles and drum solos, a food coma, sneezes, hiccups, a disco, a tantrum and more. They come from a shuffled bag, so you see every one before any repeats. They're in `js/game/antics.js`, and each is a short timeline of poses, sounds, speech bubbles and effects.

## Controls

| | Phone | Computer |
| --- | --- | --- |
| Tilt | Tilt the phone, drag on the screen, or the on-screen joystick | Arrow keys or WASD, or drag with the mouse |
| Break a block | Tap it | Click it |
| Pause | Pause button | P or Esc |

The control scheme is in **Settings**. **Automatic** uses tilt on phones that have a motion sensor and switches to dragging if the sensor doesn't answer. iPhones ask permission for motion sensors on the first tap. **Calibrate tilt** makes the way you're holding the phone count as level, and the ◎ button in the game does the same. Settings also cover tilt and touch sensitivity, maximum phone tilt, inverting either axis, tap-twice-to-break, music and effects volume, graphics quality, camera motion and vibration. The game is played in landscape.

The game opens on a splash screen. Pressing **Start Game** (or tapping, clicking or pressing a key anywhere on it) goes full screen, turns a phone or tablet to landscape and starts the music, then the menu opens. iPhones and iPads don't let a game turn the screen, and iPhones don't allow full screen either, so there a "Turn your device" screen covers the game while it's held upright. Turning the phone upright during a run pauses it. The ⛶ button switches full screen on and off.

## Music and sounds

All music and sound effects are generated in code by the Web Audio API, and start after the first tap. To use your own files instead, see [`assets/audio/README.md`](assets/audio/README.md).

## 3D models

Everything in the scene is from four Blender-made files in `assets/models/`:

| File | Contents |
| --- | --- |
| `penguin_v2.glb` | Pebble: a rigged, skinned model with 11 animations (Idle, Walk, Slide, Slip, Fall, Wobble, Celebrate, LookAround, Shiver, Hop, Nervous), the outfits for every penguin, and their alternate body materials (gold, silver, crystal, diamond, lava, galaxy, robot and more) |
| `ice.glb` | The seven ice blocks, crack overlays, shards and the ice mallet |
| `environment.glb` | Icebergs, a glacier wall, drifting floes and an igloo camp |
| `extras.glb` | The power-ups (golden fish, ice diamond, combo star, x2 coin) and the hazards (leaping fish, wave, iceberg) |

The editable source is `blender/break_the_ice.blend`, which has one scene per file. The models are built by the Python scripts in `blender/pipeline/`. To rebuild and re-export them all, from `games/break_the_ice`:

```bash
blender -b blender/break_the_ice.blend --python blender/pipeline/run.py
```

Add `-- penguin`, `-- ice`, `-- environment`, `-- extras` or `-- logo` at the end to rebuild only one. Opening the .blend first keeps the scenes you don't rebuild. The scripts overwrite the files in `assets/models/`, `blender/exports/`, `blender/textures/` and `blender/break_the_ice.blend`, so commit or copy any hand edits first. In Blender itself, open `run.py` in the Scripting tab and choose **Run Script**.

The game loads the penguin from `penguin_v2.glb`, a compressed copy of `blender/exports/penguin.glb` with the same triangles and look. **After rebuilding the penguin, compress it again**, or the game keeps showing the old one:

```bash
npm install --no-save @gltf-transform/core@4 @gltf-transform/extensions@4 @gltf-transform/functions@4 meshoptimizer sharp
node blender/pipeline/compress_penguin.mjs blender/exports/penguin.glb assets/models/penguin_v2.glb
```

The script explains why the ready-made `gltf-transform meshopt` command damages some outfits.

The penguin outfits are built by `build_skins.py` (the first set) and `build_skins_more.py` (Viking to Grim Reaper), which run as part of the penguin build. Clothes that hug the body (coats, robes, armour, bandages) bend with Pebble the way the body does; held things (the spoon, staff, shield, guitar) follow the flippers, and shoes follow the feet. Each penguin that changes Pebble's whole body has its own texture, generated in the script and saved in `blender/textures/`. The models already contain them, so the game never loads those files.

The title logo is also built in Blender (`build_logo.py`, scene BTI_Logo). It's 3D text in Oxanium ExtraBold, the game's display font (a static copy is in `blender/fonts`). BREAK has snow drifts on top; ICE has real cracks cut through it, shifted chunks and flying shards. Cycles renders it to `assets/ui/logo.webp`, trimmed to the logo; a GPU makes that take under a minute.

The ocean, sky, snow, splashes and ripples are drawn by shaders in `js/render/`.

## Files

```
index.html               Page, screens and HUD
css/style.css            All styling
js/main.js               Start-up, settings, full screen, menus and leaderboard glue
js/game/                 Rules: game.js (modes, rounds, tilt, scoring flow), levels.js
                         (round generator and challenges 1 to 14), moreChallenges.js
                         (challenges 15 to 30), iceTypes.js, scoring.js,
                         skins.js (the penguins and their unlocks), skinfx.js
                         (their particle effects), platform.js (the floe),
                         penguin.js, antics.js (menu gags), hammer.js,
                         pickups.js (power-ups), hazards.js
js/physics/world.js      cannon-es world, Pebble's body and traction
js/controls/             input.js (touch, mouse, keyboard, joystick), gyro.js (tilt)
js/render/               Renderer, camera, water, effects, scenery, menu thumbnails
js/audio/                Generated sound and music; audio-config.js for your own files
js/ui/                   ui.js (screens and HUD), leaderboard.js (Supabase),
                         snapshot.js (Share Score screenshot)
assets/                  Models, the logo (ui/) and the audio folder
blender/                 .blend source, build scripts, textures and full-size exports
                         (not published)
leaderboard.sql          Supabase table and access rules
```

Progress and settings are saved in the browser's localStorage under `breakTheIce.save` and `breakTheIce.settings`. **Settings > Reset progress** clears progress but keeps settings.

## Sound on iPhone and iPad

Sound starts on the first tap and plays even with the silent switch on (iOS 16.4 or later), like a video would. To silence it, use the game's own sound settings. After a call or a locked screen, it comes back on the next tap at the latest.

## TODO
