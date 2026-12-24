# Latke Toss

A 60-second 3D Hanukkah arcade game. Toss potato latkes into a pot of hot oil and land as many as you can before the timer runs out.

Built with plain HTML, CSS, JavaScript ES modules and [Three.js](https://threejs.org/) (r186). Every model, texture, particle and sound effect is generated in code, so there are no image or model files. The only asset files are the background music tracks in `assets/music/`.

## How to play

1. Pick a difficulty on the title screen:
   - **Easy**: the pot sits still, at a different random spot each game.
   - **Medium**: the pot slides side to side, at a different random distance each game.
   - **Hard**: the pot floats and drifts left/right, up/down and toward/away from you. A glowing column and ring on the table show its height and position.
2. Press **Start Game**. After a short "Ready? Go!" the 60-second clock starts.
3. Press (or touch) the latke on the plate, **drag upward toward the pot** to aim, and **release** to toss.
   - The drag direction sets where the latke heads. The drag length sets how far it flies.
   - A dotted arc previews the throw. Medium and Hard show only part of the arc.
   - A tiny drag, or a drag pointing back toward you, cancels the throw.
4. A latke scores only if it drops **through the pot opening**. Hitting the rim or the outside wall does not count. Each latke is worth **10 points**, and a clean drop that never touches the rim shows "Mazal!" and earns **+5**.
5. **Streaks:** land latkes in a row to build a streak, shown under your score. From the 3rd in a row your points are worth **1.5x** and from the 6th **2x**. After that the multiplier doubles at the 10th, 15th, 20th, 25th, 30th, 40th and 50th in a row: **4x, 8x, 16x, 32x, 64x, 128x** and **256x**. Any miss resets the streak, including a latke that hits a dreidel or the menorah and then lands on the table.
6. **Golden latke:** now and then a shiny golden latke appears on the plate. It's worth **50 points** (plus the clean bonus and all multipliers) if you land it, and it's gone if you miss.
7. Every latke you land lights one candle on the **menorah**. The shamash (center) lights first, then the candles from right to left. When all nine are lit, your points are doubled for the rest of the round. The candles go out again at the start of each round.
8. Hit any **dreidel** with a latke to knock it spinning and make about 10 gold coins (gelt) rain down onto the table. The five dreidels land in new random spots at the start of every game, always somewhere a throw can reach and the screen shows. Each hit also doubles your points for **10 seconds**.
9. **Final Fry:** in the last **10 seconds** every latke counts **double**, a moving pot speeds up and the music plays faster.
10. All multipliers stack: the menorah, every active dreidel boost, your streak and the Final Fry. For example, with all candles lit, one dreidel boost and a 6+ streak, a regular latke is worth 10 x 2 x 2 x 2 = 80 points. The badge on your score shows the current total multiplier.
11. **Pause** with the ⏸ button, `Esc` or `P`. ↻ restarts the round and 🔊 toggles sound.

When time runs out, the game-over screen shows your **accuracy** (latkes landed out of throws), **best streak** and **clean shots**, each next to your personal best. A stat that beats your best is highlighted. Accuracy only counts toward a best once a round has at least 8 throws.

Best scores and best stats are saved separately for each difficulty in `localStorage`. If storage is blocked, they last for the current session only.

## Online leaderboard

Each difficulty has its own top 10, stored in Supabase, because scores on Easy and Hard can't be compared fairly. Open it from **Leaderboard** on the main menu or **View Leaderboard** on the game-over screen, and use the tabs to switch difficulty.

After a round with a score above zero, the game-over screen lets the player enter a name and submit. Each round can be submitted once.

### How scores are checked

Visitors can read the boards but can't write to them. Scores only arrive through the `latke-toss-score` Edge Function in [`supabase/functions/`](supabase/functions/latke-toss-score/):

1. When a round starts, the game asks the function for a single-use ticket for that difficulty.
2. During the round, the game logs every throw (and whether it's golden), landing, miss, dreidel hit and menorah hit, with the round clock time.
3. On submit, the function replays the log with exact copies of the game's own `config.js` and `scoring.js`. It rejects the round if the replayed score doesn't match, or the log breaks the game's rules. For example, golden latkes more often than the game makes them, a latke reaching the pot faster than the hardest throw could, or more than 25 throws inside 10 seconds.
4. It also rejects the round if the ticket is used, expired, for another difficulty, or younger than a full round, then saves the score.

This stops anyone from posting a number by hand or replaying a request. Someone who studies the code could still script a believable fake round, but they'd have to play by the game's rules and wait out a full round each time. The limits are in `LIMITS` at the top of [`verify.js`](supabase/functions/latke-toss-score/verify.js).

**Changing the scoring rules:** after editing `js/config.js` or `js/scoring.js`, copy them into `supabase/functions/latke-toss-score/game/` and deploy the function again. Otherwise the server scores rounds differently and rejects real ones. The tests fail until the copies match.

### Setup

1. Run `leaderboard.sql` in the Supabase SQL Editor. It creates the `latke_toss_scores` and `latke_toss_rounds` tables and their access rules, and upgrades older versions. It's safe to run again.
2. Deploy the function with JWT verification off, because players aren't signed in. With the [Supabase CLI](https://supabase.com/docs/guides/cli) (`npx` downloads it if needed), from this folder:

   ```bash
   cd games/latke_toss
   npx supabase login
   npx supabase functions deploy latke-toss-score --remote=rhlwushiprnnivtksvlu --no-verify-jwt --use-api
   ```

   In Windows PowerShell, type `npx.cmd` instead of `npx` if you get a "running scripts is disabled" error. If the browser login doesn't work, create an access token under **Account > Access Tokens** in the Supabase dashboard and run `npx supabase login --token <your token>` instead.

   Or in the dashboard: **Edge Functions > Deploy a new function > Via Editor**, name it `latke-toss-score`, add `index.ts`, `verify.js` and the two files in `game/` with the same folder layout, deploy, then turn off **Enforce JWT verification** in the function's settings.

Supabase gives the function its own secret key, so nothing secret is stored in this repository. The project address and publishable key are at the top of `js/leaderboard.js`. `leaderboard.sql` ends with commented examples for reviewing and removing entries.

If Supabase can't be reached, the game still plays and the leaderboard screens show an error. A round that couldn't get a ticket when it started can't be submitted.

## Tests

The scoring rules, the leaderboard's round checks and the dreidel placement run in Node with no browser:

```bash
node --test games/latke_toss/tests/leaderboard-server.test.mjs games/latke_toss/tests/dreidels.test.mjs
```

## Running locally

ES modules and import maps don't load from `file://` URLs. Browsers block module scripts on that origin for security (CORS), so double-clicking `index.html` shows a "scripts could not be loaded" message. Serve the folder over HTTP instead. Any static server works:

```bash
# From the repository root (or from this folder)
python -m http.server 8000
# then open http://localhost:8000/games/latke_toss/
```

```bash
npx serve .
```

You can also use the VS Code **Live Server** extension. Right-click `index.html` and choose *Open with Live Server*.

**Internet access is required.** Three.js loads from a pinned CDN build (`cdn.jsdelivr.net/npm/three@0.186.1`) through the import map in `index.html`. To play offline, download `three.module.js`, `three.core.js` and the `examples/jsm/` files it uses (`utils/BufferGeometryUtils.js`, `environments/RoomEnvironment.js`) into a local folder, and point the import map at them.

## Publishing on GitHub Pages

The game is fully static, so it runs on GitHub Pages as is.

1. Commit and push the project to your repository.
2. On GitHub, open **Settings → Pages**.
3. Under **Build and deployment**, choose **Deploy from a branch**, select `main` and `/ (root)`, then **Save**.
4. After a minute or two, the game is live at `https://<user>.github.io/<repo>/games/latke_toss/`. For this repository that is `https://gabygarcia86.github.io/GarciaKidsPlayground/games/latke_toss/`.

Every path in the project is relative, so it works from any sub-folder.

## Tuning

All gameplay numbers live in [`js/config.js`](js/config.js).

| What | Where | Notes |
| --- | --- | --- |
| Round length | `ROUND.durationSeconds` | Default `60`. |
| Lead-in / respawn / game-over delay | `ROUND.readySeconds`, `respawnDelaySeconds`, `gameOverDelaySeconds` | Seconds. |
| Gravity | `PHYSICS.gravity` | World units/s². The aiming preview uses the same value, so it stays accurate. |
| Physics rate | `PHYSICS.fixedTimestep` | Default 1/120 s. Smaller steps make collisions more precise but cost more CPU. |
| Bounciness | `PHYSICS.tableRestitution`, `tableFriction`, `potRestitution` | Keep them low so misses settle quickly. |
| Launch power | `LAUNCH.minSpeed`, `LAUNCH.maxSpeed` | Speed at the shortest and longest drag. |
| Throw angle | `LAUNCH.elevationDegrees` | Fixed upward angle of every toss. |
| Sideways aim limit | `LAUNCH.maxYawDegrees` | |
| Drag sensitivity | `LAUNCH.fullPowerDragFraction` | Fraction of the screen height that gives full power. |
| Cancel threshold / grab size | `LAUNCH.cancelDragFraction`, `LAUNCH.grabRadiusPx` | |
| Flip speed | `LAUNCH.minFlipSpeed`, `maxFlipSpeed` | Radians/s around the latke's horizontal axis. |
| Pot movement | `DIFFICULTIES.<easy/medium/hard>` | `center` is the resting point, `amplitude` the movement range per axis, `speed` the angular speed (rad/s) per axis, and `phase` offsets the axes so they don't move in lockstep. |
| Arc preview length | `DIFFICULTIES.<…>.previewFraction` | `1` shows the full arc. |
| Opening size / forgiveness | `POT.openingRadius`, `POT.latkeOverhangAllowance` | Raise the allowance to make the rim more forgiving. |
| Splash size | `PARTICLES.splashDroplets`, `splashSparkles` | Droplets and sparkles per hit. |
| Splash duration | `PARTICLES.dropletLifeMin`, `dropletLifeMax`, `rippleSeconds` | Seconds. |
| Particle pools | `PARTICLES.dropletPoolSize`, `sparklePoolSize` | Upper limit on live particles. When a pool is full, the oldest particles are reused. |
| Menorah bonus | `MENORAH.candles`, `MENORAH.multiplier` | Candles needed and the points per latke once they're all lit. The menorah's position and size are `MENORAH_POSITION` and `MENORAH_SCALE` in `js/scene.js`. |
| Gelt shower | `GELT.coinsPerHit`, `spreadSeconds`, `lingerSeconds`, `poolSize` | Coins per dreidel hit, how spread out the shower is, how long coins stay on the table, and the most coins on screen at once. |
| Dreidel hit size | `DREIDEL.radius`, `DREIDEL.height` | Collision cylinder before each dreidel's scale. Dreidel sizes are in `dreidelSpecs` in `js/scene.js`. |
| Where dreidels can land | `DREIDEL_AREA` in `js/dreidels.js` | Each game they land at random within reach of a throw (the aim limit and the shortest and longest throws), fully on screen even on a narrow phone, and clear of the pot's path, the menorah and each other. |
| Dreidel bonus | `DREIDEL.bonusMultiplier`, `DREIDEL.bonusSeconds` | Points multiplier from each dreidel hit and how long it lasts. |

Pot motion is a pure function of round time: `x(t) = center.x + amplitude.x · sin(speed.x · t + phase.x)`, and the same for y and z. That makes it smooth, deterministic and independent of frame rate. Restarting resets `t` to 0.

## Music

Background music lives in `assets/music/` and is set up in `MUSIC` at the top of [`js/audio.js`](js/audio.js):

- The title screen and the game-over screen loop `Music_Menu_01.mp3`.
- Each round loops one track picked at random from `MUSIC.gameplay` (`Music_Gameplay_01.mp3` or `Music_Gameplay_02.mp3`).

Tracks fade into each other over half a second. Music pauses with the game and follows the mute button. Because of browser autoplay rules, the menu music starts on your first click or tap. To add more round music, put the file in `assets/music/` and add its path to `MUSIC.gameplay`. `MUSIC.volume` sets the music level.

## Adding audio files

Sounds are synthesized with the Web Audio API, so no files are needed. To use your own recordings:

1. Create an `audio/` folder next to `index.html` and add your files (`.mp3`, `.ogg` or `.wav`).
2. In [`js/audio.js`](js/audio.js), fill in the paths in `AUDIO_FILES`, for example `splash: './audio/sizzle.mp3'`.

Files load after the first click or tap, because browsers only allow audio after a user gesture. Any sound whose file is missing or fails to decode falls back to its synthesized version. The available hooks are `launch`, `splash`, `miss`, `rim`, `click`, `tick`, `go`, `gameOver`, `newBest`, `dreidel`, `coin`, `candle` and `miracle`.

## Project structure

```
LatkeToss/
├── index.html        Page, HUD, menus, import map
├── leaderboard.sql   Supabase tables and access rules
├── supabase/         Edge Function that checks and saves scores (verify.js has the checks)
├── tests/            Scoring and leaderboard tests
├── css/style.css     Layout, HUD and responsive rules
├── js/
│   ├── main.js       Bootstraps renderer, scene, game; animation loop
│   ├── config.js     Every tunable number
│   ├── scene.js      Renderer, camera framing, lights, table, menorah, dreidels, sparkles
│   ├── latke.js      Procedural latke geometry, shared fried-surface textures, latke pool
│   ├── pot.js        Cast-iron pot, oil shader, bubbles, ripples, motion paths, depth cues
│   ├── physics.js    Latke rigid-body state, integrator, trajectory prediction, collisions
│   ├── particles.js  Pooled point-particle systems for oil splashes and sparkles
│   ├── gelt.js       Gelt coin model and the pooled coin shower from dreidel hits
│   ├── dreidels.js   The dreidels' play area and random placement (also tested in Node)
│   ├── controls.js   Pointer Events drag-to-aim and perspective-correct launch mapping
│   ├── game.js       State machine (MENU/READY/PLAYING/PAUSED/GAME_OVER), round flow
│   ├── scoring.js    Points, streak, menorah, dreidel boosts and Final Fry (also used by the server)
│   ├── ui.js         DOM overlay helpers
│   ├── leaderboard.js Online top 10 per difficulty: reads from Supabase, submits through the Edge Function
│   └── audio.js      Web Audio synth effects, mute, optional sample loading
└── README.md
```

### How scoring works

Each physics step converts the latke's start and end positions into the pot's local frame, using the pot's position at the start and at the end of the step. When that segment crosses the opening plane moving downward, the crossing point is interpolated. The throw scores only if that point lies within `openingRadius − latkeRadius × (1 − latkeOverhangAllowance)`. Because the test uses relative motion between steps, fast throws and moving pots can't skip through the opening.

A slightly wider ring counts as the rim and knocks the latke back out. Below the rim, the pot acts as a solid wall. Each latke can score once: after it resolves, the throw is locked and a new latke appears on the plate. Scoring stops the moment the timer reaches zero. Latkes still in the air finish their flight, but can't score.

## Browser support

Works in current versions of Chrome, Edge, Firefox and Safari on desktop, Android and iOS. If WebGL is unavailable, or the scripts can't load, the page shows a message explaining why instead of a blank screen.

## Sound on iPhone and iPad

Sound starts on the first tap and plays even with the silent switch on (iOS 16.4 or later), like a video would. To silence it, use the game's own sound settings. After a call or a locked screen, it comes back on the next tap at the latest.

## TODO
