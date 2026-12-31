# Jet Ski Paradise

**Ride the waves. Own the ocean.**

A 3D jet ski racing and freestyle stunt game built with Three.js and plain JavaScript modules. It covers championship racing against AI rivals, time trials with ghost replays, a freestyle stunt arena with combos, free-roam exploration, and full rider and jet ski customization. It plays with a keyboard or a touch screen.

There's no build step. The riders, jet skis and scenery are Blender models (`assets/models/`), the water, sky, land, music and sound effects are made in code, and the only external dependency is Three.js, loaded from a pinned CDN build. The main menu needs about 2 MB of models and textures. The other 8 MB follow in the background (see [Loading](#loading)).

## Play locally

The game needs a small web server on your computer. Opening `index.html` by double-clicking doesn't work. You also need an internet connection, because Three.js loads from `cdn.jsdelivr.net`.

**You need:** [Node.js](https://nodejs.org/) (the LTS version).

1. Open a terminal in the **`GabysArcade`** folder, not in the game's folder. In VS Code, open that folder and choose **Terminal → New Terminal**.
2. Start the server:

   ```bash
   npx.cmd serve .
   ```

   The first time, it asks to install `serve`. Type `y` and press Enter. On a Mac or Linux, type `npx serve .` instead.
3. Open the arcade at <http://localhost:3000/>. If the terminal prints another address, use that one.
4. On the Home page, open the **Jet Ski Paradise** card under Coming Soon and enter the PIN.
5. After that you can also go straight to <http://localhost:3000/games/jet_ski_paradise/>. Without the PIN, that address sends you back to the arcade.

Leave the terminal open while you play. Press **Ctrl + C** in it to stop the server. After changing a file, reload the page with **Ctrl + F5**.

The VS Code extension **Live Server** works too: right-click the arcade's `index.html` and choose **Open with Live Server**.

### If it doesn't start

| What you see | What to do |
| --- | --- |
| Plain text and buttons without any design, or "The game scripts could not be loaded" | Check that the server was started in the `GabysArcade` folder and that you're online, then press **Ctrl + F5** |
| You land on the arcade's Home page | Enter the PIN on the Coming Soon card first |
| "This site can't be reached" | The server isn't running. Start it again with step 2 |
| Loading takes very long | You may be using `python -m http.server`, which sometimes stops in the middle of a larger file. Use `npx.cmd serve .` |

To publish the game, remove `Coming Soon - ` from the `<title>` in `index.html`.

## Publish on GitHub Pages

The game is a folder of static files, so it publishes along with the rest of the arcade:

1. Commit and push to `main`.
2. In the repository on GitHub, **Settings → Pages** should show **Deploy from a branch** with `main` and `/ (root)`.
3. After a minute or two the game is live at `https://<user>.github.io/GabysArcade/games/jet_ski_paradise/`.

To host it on its own, copy this folder into any repository that has Pages turned on. The only paths outside the folder are the shared fonts (`../../assets/fonts/`) and the Coming Soon guard script. If those are missing, the game falls back to system fonts and skips the guard.

## Set up the leaderboard

Do this once:

1. Open the Supabase project's **SQL Editor** and choose **New query**.
2. Paste all of [`leaderboard.sql`](leaderboard.sql) and choose **Run**.
3. Open **Leaderboard** from the game's main menu. It should say that there are no scores yet.

Scores are stored in the `jet_ski_paradise_scores` table. The project URL and publishable key are in `js/leaderboard.js`. The key is meant to be public, and the SQL limits visitors to reading the board and adding scores. Scores are calculated in the browser, so the SQL rejects impossible scores, but a determined cheat could still post a believable fake. To delete entries, use the commented queries at the bottom of the SQL file.

The leaderboard ranks **Stunt Showdown** scores (2 minutes of freestyle in the Stunt Arena). When a Showdown ends, the results screen asks for a name, submits the score and shows the top 10 with your entry highlighted. The main menu's **Leaderboard** button shows the same top 10.

## Game modes

| Mode | What it is |
| --- | --- |
| Championship (Play) | Three cups of 3-lap races against 5 AI rivals. Points per race are 10, 8, 6, 4, 2 and 1. A podium finish earns a trophy and unlocks the next cup. Each cup ends with a boss race (Captain Riptide, then Kai "Tsunami" Makoa). Progress is saved between races. |
| Quick Race | Any unlocked course, 1 to 5 laps, any weather, Easy, Medium or Hard. |
| Time Trial | 3 laps alone against the clock and your best run's ghost. Gold, silver and bronze medals. |
| Freestyle | **Stunt Showdown** (2 minutes, online leaderboard), **Endless Practice** and six **Stunt Challenges**. |
| Free Ride | Explore any unlocked location with no timer. Find golden shells and hidden places. |

## Controls

| Action | Keyboard | Touch |
| --- | --- | --- |
| Accelerate | W / ↑ | GAS |
| Brake / reverse | S / ↓ | BRAKE |
| Steer | A D / ← → | ◀ ▶ (or tilt steering) |
| Boost | Shift | BOOST (also accelerates, no need to hold GAS) |
| Jump / Pro trick modifier | Space | JUMP (hold in the air) |
| Backflip / Frontflip | Q / E | BACK FLIP / FRONT FLIP |
| Barrel roll left / right | Z / X | ROLL buttons |
| 360 Spin / Superman | R / F | 360 SPIN / SUPERMAN |
| No-Hander / One-Hander | C / V | NO HAND / ONE HAND |
| Camera | T | |
| Pause | Esc / P | Pause button |
| Mute, full screen | Click the corner buttons | Corner buttons |

The **pause**, **mute** and **full screen** buttons are always in the top-right corner during a ride, also above the pause menu. Mute silences everything, is remembered, and can also be changed in **Settings → Volume**. Only the pause screen itself resumes the ride. While one of its pages is open (Settings, How to play, the touch layout editor), the pause button is dimmed.

On a touch screen you can slide your thumb from one button to another, such as GAS to BOOST, without lifting it. **Settings → Touch controls** has the size and transparency of all buttons, **Edit touch layout** and **Restore default layout**. In the editor, drag any button where you want it, or tap one and use **−** and **+** to resize just that one (60–180%). **Defaults** puts everything back, **Cancel** drops your changes and **Save** keeps them on this device. Buttons can't be placed under the corner buttons and never get smaller than 44 pixels.

Keys can be remapped in **Settings**. In the air, accelerate tilts the nose down and brake tilts it up. Holding Space (or JUMP) while starting a backflip, barrel roll or Superman turns it into a Double Backflip, Double Barrel Roll or Superman Backflip.

The game opens on a splash screen. **Start Game** (or a tap, click or key press anywhere on it) goes full screen, turns a phone or tablet to landscape and starts the music, then the main menu opens. Starting a race goes back to full screen too (turn this off in **Settings**). iPhones don't let web pages go full screen. There, **Share → Add to Home Screen** opens the game without the browser bar using `manifest.json`. The game is only played in landscape: held upright, it pauses behind a "Turn your device" screen.

## Tricks and scoring

| Trick | Points |
| --- | --- |
| One-Hander | 300 |
| No-Hander | 400 |
| 360 Spin | 450 |
| Backflip / Frontflip | 500 |
| Barrel Roll | 600 |
| Superman | 700 |
| Double Backflip | 1,200 |
| Double Barrel Roll | 1,400 |
| Superman Backflip | 1,500 |

Points are banked when you land. Tricks in the same jump, or in jumps chained within 2.6 seconds of landing, build a combo: 2 tricks is x2, up to x5 for 5 or more. A level landing adds a 250-point Perfect Landing bonus. Flying through a pink ring doubles the next landing. Landing mid-trick, or badly tilted, is a wipeout and loses the combo. Landing tricks also refills boost.

## Locations

| Location | Water | Highlights |
| --- | --- | --- |
| Paradise Bay | Tropical lagoon | Resort island, huts, dock, shipwreck cove |
| Coral Island | Tropical lagoon | Coloured reefs, tiny islands, Pirate's Passage |
| Sunset Coast | Open ocean | Cliffs, sea stacks, lighthouse, sea cave |
| Volcano Island | Open ocean | Smoking volcano, lava streams, narrow rock passages, Lava Falls |
| Jungle River | River with current | Narrow banks, bridges, waterfalls, floating logs, temple ruins |
| Stormbreaker Ocean | Storm coast | Huge waves, rain, lightning, mega waves |
| Stunt Arena | Freestyle venue | Ramps, the giant Skyline Ramp, multiplier rings, grandstands |

Paradise Bay, Coral Island and Sunset Coast start unlocked. The other three unlock with a Paradise Cup podium, or for 2,000 coins each in **Courses**. Each location hides 5 golden shells and 2 secret places.

## Progression

- **Paradise Coins** come from races (more on Hard), tricks, stunt scores, challenges, records, medals, trophies, shells, discoveries and achievements.
- Spend them on **8 jet skis**, **5 upgrades per ski** (engine, steering, acceleration, stability, boost tank), paint finishes, graphics, decals, exhausts, and rider clothing and gear.
- 24 achievements and a player statistics page.
- Everything saves to `localStorage` on this device. **Settings → Reset all progress** clears it.

## How the water works

`js/water.js` sums eight Gerstner waves (two long swells, three medium chop waves, three short ripples), set per location and scaled by the weather. The same wave data drives the GPU water shader and the CPU height lookup that the physics uses. On top of those waves, the shader adds wind ripples from a wave-spectrum texture (`js/waterTextures.js`), Fresnel reflections of the sky, sun glitter, light through the crests, a seabed that fades with depth and carries moving light patterns, lacy foam on crests, shores and around the hull, and raindrop rings. On High, islands, boats and riders are mirrored too. None of this changes the waves that the physics feels. Mega wave events add a travelling ridge to both.

`js/physics.js` samples the water under four hull points (front-left, front-right, rear-left, rear-right) at a fixed 120 Hz timestep. Each point adds a buoyancy spring and damping force and a torque, so the hull pitches, rolls and bounces on the waves. Hydrodynamic drag, thrust (only while the jet is in the water), speed-dependent steering, banking, a softer arcade gravity in the air, and landing stabilization give the ride its feel. Rendering interpolates between physics steps.

## Graphics settings

**Auto** picks Low on phones, Medium on tablets and High on desktops. **Low** uses simpler water, small textures without relief, no shadows, fewer plants and particles, and a lower resolution. **Medium** adds per-pixel water, surface relief, shadows, more plants and more particles. **High** adds mirrored scenery in the water, lacquered paint, larger textures and shadow maps, and the full amount of plants. **Settings** can also show the frame rate. What each preset draws is in one table in `js/gfx.js`. A change applies during a ride, but the number of plants and the detail of the land follow the next time a location loads.

## Loading

The game never downloads everything before it opens. `js/needs.js` lists what each step has to wait for:

| Step | What it needs |
| --- | --- |
| Main menu (`menuNeeds`) | The scenery, the land and plant textures, and the light models of the player's rider and jet ski: about 2 MB |
| A ride (`rideNeeds`) | The player's full models, the surface relief, and the rivals of that race. Solo rides need no rivals |
| Garage and Character (`showroomNeeds`) | The full models of the rider and jet ski on show |
| In the background (`restOf`) | Everything else, most useful first, while the menus show. It waits during a ride |

If a ride starts before its files are here, a loading bar with a Back button shows, and those files go first. Low doesn't need the relief textures or the rivals' full models. `js/assets.js` downloads at most four files at once, tries again when a download fails or goes silent, and offers **Try again** when that doesn't help. Keep `menuNeeds` short, and add new models and textures to the step that uses them.

## Files

| File | What it does |
| --- | --- |
| `index.html` | Page shell, HUD and touch controls, import map for Three.js |
| `css/main.css` | Base styles, loading screen, HUD |
| `css/menus.css` | Menus, panels, cards, garage and character screens |
| `css/mobile.css` | Touch controls and small-screen layouts |
| `js/main.js` | Renderer, lighting and weather, frame loop, full screen, switching screens |
| `js/game.js` | Game sessions for every mode, jet ski entities, chase camera, scoring, results |
| `js/physics.js` | Rigid body with four-point buoyancy, handling, collisions |
| `js/water.js` | Gerstner wave model, water shader, sky shader, procedural textures |
| `js/waterTextures.js` | Ripple, foam and spray textures, made at load |
| `js/gfx.js` | What each graphics preset draws |
| `js/assets.js` | Downloads the models and textures, with a queue and retries |
| `js/needs.js` | What the menu, a ride and the garage wait for, and what loads in the background |
| `js/surface.js` | Materials of skis and riders: paint, vinyl, rubber, fabric, skin |
| `js/prints.js` | Liveries, clothing patterns and lettering |
| `js/jetSki.js` | Puts a jet ski together from its model, colours, decals and upgrades |
| `js/rider.js` | Puts a rider together, and moves them: IK arms and legs, poses, tricks |
| `js/tricks.js` | Trick execution and combo scoring |
| `js/racing.js` | Spline tracks, checkpoints, laps, standings, ghost recording |
| `js/ai.js` | AI racers |
| `js/environments.js` | The seven locations, lighting presets, land, scenery and collectibles |
| `js/scenery.js` | Materials of land, buildings and plants, and planting them in groups |
| `js/structures.js` | Ramps, the start arch, rings, waterfalls, the lighthouse beam and the horizon |
| `js/customization.js` | 3D showroom, Character and Garage screens |
| `js/effects.js` | Pooled particles, wake trails, blob shadows, rain and lightning |
| `js/audio.js` | Synthesized engine, sound effects and music (Web Audio API) |
| `js/input.js` | Rebindable keyboard, touch button presses and tilt steering |
| `js/touchControls.js` | Place and size of the touch buttons, and the touch layout editor |
| `js/ui.js` | Menus, setup screens, HUD updates, results, settings |
| `js/saveData.js` | Saved progress in `localStorage` |
| `js/leaderboard.js` | Supabase REST client for the online top 10 |
| `js/data.js` | Jet skis, items, tricks, cups, rivals, achievements and challenges |
| `leaderboard.sql` | One-time Supabase setup for the leaderboard |
| `manifest.json` | Home-screen install for full-screen play on phones |
| `icon/` | Favicon and thumbnails |
| `assets/` | Models and textures that the game loads |
| `blender/`, `art_source/` | Editable Blender and Art Motion Studio files and build scripts. Not published |

## Rebuild the models and textures

The scripts are in `blender/pipeline/`. Each Python script runs inside Blender (5.x) and saves the editable file in `blender/`. The Node scripts need `npm install --no-save sharp @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions meshoptimizer` in a folder outside the repository.

| To change | Do this |
| --- | --- |
| Scenery | `world_build.py`: `export('scenery_raw.glb')`, then `node pack_models.mjs scenery_raw.glb assets/models/environment/environment_scenery.glb` |
| Jet skis | `jetski_build.py` and `jetski_export.py`, then `pack_models.mjs` for each into `assets/models/vehicles/`. It also writes the small `_light.glb` files |
| Riders | `rider_body.py` (needs the free MPFB add-on), `rider_build.py`, `rider_clothes.py`, `rider_head.py`, `rider_export.py`, then `pack_models.mjs` into `assets/models/characters/`, with their `_light.glb` files |
| Ground, rock, wood and lava textures | `node world_textures.mjs <ambientCG downloads> assets/textures/world` |
| Leaves, ferns, grass and flowers | `node foliage_atlas.mjs art_source/foliage assets/textures/world` |
| Seat vinyl, deck mat, neoprene, jersey and carbon relief | Art Motion Studio projects in `art_source/art_motion/materials/`. The normal and roughness maps are generated from the height maps there |

A model's material names (`planks`, `bark`, `tint`, `leaf`, `rock`, ...) decide which texture and shine it gets in `js/scenery.js`. Parts called `tint` or `glowtint` take the colour that the game gives each copy.

## Credits

- Rider bodies, faces and hair start from [MakeHuman](https://static.makehumancommunity.org/) assets through the MPFB add-on (CC0), reworked for the game.
- Ground, rock, wood, thatch, brick and lava textures are from [ambientCG](https://ambientcg.com/) (CC0): Ground054, Grass004, Rock051, Rock030, Bark014, Planks023A, ThatchedRoof001A, Bricks112B, Ground037 and Lava004.
- The jet skis, clothing, scenery models, plants, liveries and logos are original.

## Sound on iPhone and iPad

Sound starts on the first tap and plays even with the silent switch on (iOS 16.4 or later), like a video would. To silence it, use the game's own sound settings. After a call or a locked screen, it comes back on the next tap at the latest.
