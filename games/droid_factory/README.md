# Droid Factory

Build your own battle droid, then fight it in 3D arenas. Pick a body, dome, legs or wheels, armor, accessories and two weapons from 24, paint it, upgrade it, and take it into Quick Matches, five tournament tiers, or online matches against friends.

Runs in the browser with [three.js](https://threejs.org). There's no build step: open `index.html` from any static web server. Single player works offline with no account. Online play and cloud saves use Supabase.

## Contents

- [Run it on your computer](#run-it-on-your-computer)
- [How to play](#how-to-play)
- [Set up Supabase](#set-up-supabase)
- [How online play stays fair](#how-online-play-stays-fair)
- [Updating the game later](#updating-the-game-later)
- [Project structure](#project-structure)
- [3D models](#3d-models)
- [Music and sound](#music-and-sound)
- [Tests](#tests)
- [Troubleshooting](#troubleshooting)

## Run it on your computer

Browsers block 3D models opened straight from disk, so use a local web server. Start it from the **repository root** (`GabysArcade`), not the game folder, because the game loads shared arcade files from `../../assets/`:

```powershell
cd E:\GIT\GabysArcade
npx.cmd http-server -p 8080 -c-1
```

(`npx.cmd` works in Windows PowerShell even when running scripts is disabled. In Command Prompt, Git Bash or on a Mac, plain `npx` works too.) Then open `http://localhost:8080/games/droid_factory/` and keep the terminal open while you play (Ctrl+C stops the server).

The game is **Coming Soon**: its `<title>` starts with "Coming Soon", so the arcade hides it behind the preview PIN. To publish it, change the title in [index.html](index.html) to `Droid Factory` and remove the `coming-soon-guard.js` script line under it.

## How to play

### Main menu

| | |
| --- | --- |
| **Build Your Droid** | The workshop. Swap parts, compare stats, paint, and save. Tap a part on the droid to jump to it. |
| **Armory** | The shop. Every item has a 3D preview, stats and a price. Expensive purchases ask you to confirm. |
| **Quick Match** | One fight against the computer. Easy, Normal, Hard or Expert, with different AI personalities. |
| **Tournament** | Five tiers with 8, 8, 16, 16 and 32 droids. Win a tier to unlock the next and its parts. |
| **Multiplayer** | Online 1-v-1 against real players (needs Supabase, see below). |
| **My Droid Collection** | Up to 12 saved droids. Pick which one you take into battle. |
| **Player Profile** | Account, level, statistics and match history. |
| **Settings** | Graphics quality (Low, Medium, High, Ultra or Auto), volume, controls, touch layout, full screen. |

### Controls

| Action | Keyboard and mouse | Touch |
| --- | --- | --- |
| Move | W A S D | Left stick |
| Aim | Mouse (click the arena to lock the pointer) | Right stick or drag |
| Fire weapon 1 / 2 | Left / right mouse button (or J / K) | Fire buttons |
| Auto fire (both weapons nonstop) | — | AUTO button (tap to switch on or off) |
| Boost | Shift | Boost button |
| Special ability | Space | Special button |
| Reload | R | Reload button |
| Pause | Esc or P | Pause button |
| Full screen | F | Full-screen button (top right, next to pause) |

The game opens on a splash screen. **Start Game** (or a tap, click or key press anywhere on it) goes full screen, turns a phone or tablet to landscape and starts the music, then the main menu opens. You can turn the full screen part off in Settings. The game is only played in landscape: where the browser can't turn the screen (iPhones and iPads), a "Turn your device" screen covers the game while it's held upright, and a battle pauses.

On touch screens, aim assist locks on over a wider angle than with a mouse, and **Camera follows target** (Settings, on by default) turns the camera toward an enemy that's roughly ahead while you move, and makes your shots lead a moving target. It backs off while you use the aim stick or drag to look. With **AUTO** on, you can steer with one thumb and let the droid keep shooting. Auto fire uses energy like normal shots, so it leaves less for boost and specials.

**Settings > Touch controls > Edit layout** opens the layout editor: drag any button or stick to a new place, tap one and use − / + to resize it, then press **SAVE** (or **CANCEL**, or **DEFAULTS** to start over). **Button size** and **Button opacity** change every control at once.

### Credits

You start with **5,000 credits**. A win pays the full reward, a loss pays exactly half.

| Match | Full reward |
| --- | --- |
| Quick Match | Easy 300, Normal 600, Hard 1,000, Expert 1,600 |
| Tournament match | Tier reward (500, 1,000, 2,000, 4,000, 8,000), +25% each round |
| Tournament champion | Bonus of 3 times the tier reward |
| Online match | 1,200 |

Wins also give XP. Levels and tournament wins unlock better parts.

### Guests and accounts

Without an account, progress is saved in this browser only. Signing in (Player Profile) saves progress online, so it follows you to other devices, and is needed for online matches. **Play as online guest** (on the Multiplayer screen) creates an anonymous account with no email. Guest progress in the browser doesn't move to an account.

## Set up Supabase

Project: **rhlwushiprnnivtksvlu** (`https://rhlwushiprnnivtksvlu.supabase.co`). The project URL and publishable key are already in [src/supabase/client.js](src/supabase/client.js). The publishable key is designed to be public, so it's safe in the browser. **Never** put the service-role key or a secret key (`sb_secret_…`) in any game file. Only the Edge Function uses it, and Supabase gives it to the function automatically.

> The value sent as the "project API URL" (`sb_publishable_…`) is the project's **publishable key**. The project URL is `https://rhlwushiprnnivtksvlu.supabase.co`. Both are set correctly in the code.

Everything is prefixed `droid_factory_`, so it sits safely beside the other arcade games in the same project. Do these steps in the [Supabase dashboard](https://supabase.com/dashboard/project/rhlwushiprnnivtksvlu). It takes about fifteen minutes.

### Step 1: Sign-in settings

1. **Authentication → Sign In / Providers**: make sure **Email** is on. Also turn on **Allow anonymous sign-ins**: that's how **Play as online guest** works. If another arcade game already turned it on, leave it on.
2. **Authentication → URL Configuration**: add your game's address to **Redirect URLs**, for example `https://www.gabysarcade.com/games/droid_factory/` and `http://localhost:8080/games/droid_factory/`. Password-reset emails send players back to that page.
3. Optional: under **Sign In / Providers → Email**, **Confirm email** decides whether new players must click a link before they can sign in. The game handles both.

### Step 2: Create the database

1. Open **SQL Editor → New query**.
2. Copy **all** of [supabase/schema.sql](supabase/schema.sql), paste it in, and click **Run**. You should see "Success. No rows returned".
3. Open another **New query**, paste all of [supabase/seed.sql](supabase/seed.sql), and click **Run**. This loads the shop's price list.

Both files are safe to run again after an update.

What `schema.sql` creates:

| Table | What it holds | Browsers can |
| --- | --- | --- |
| `droid_factory_items` | The shop catalog: prices, unlock levels and tiers, upgrade costs | Read |
| `droid_factory_profiles` | Credits, XP, best tournament tier, upgrade levels, active droid | Read their own |
| `droid_factory_player_inventory` | Items each player owns | Read their own |
| `droid_factory_droid_builds` | Saved droids (up to 12 each) | Read their own |
| `droid_factory_player_statistics` | Wins, losses, damage, accuracy, streaks, favorite weapons | Read their own |
| `droid_factory_game_transactions` | Every purchase, upgrade and reward, with the balance after | Read their own |
| `droid_factory_solo_matches` | Single-player matches, so each is rewarded only once | Read their own |
| `droid_factory_tournament_progress` | The tournament in progress | Read their own |
| `droid_factory_matches` | Online lobbies and matches: players, ready state, arena, status, winner | Read the ones they play in |
| `droid_factory_match_state` | The live fight state (health, ammo, projectiles) | Nothing (server only) |
| `droid_factory_matchmaking_queue` | Players waiting for a Public Match | Nothing |
| `droid_factory_match_results` | Each player's result and reward for each online match | Read their own |

Browsers can't insert, update or delete any of these tables. Every change goes through a database function that checks the rules. It also adds the Row Level Security policies, the Realtime settings for lobbies, and the policies that let only a match's two players use its live channel.

To check: in **Table Editor** you should see the twelve `droid_factory_` tables, and `droid_factory_items` should have 93 rows.

### Step 3: Deploy the Edge Function

The Edge Function `droid-factory` is the referee for online matches. It runs the same combat simulation as the game and decides every hit.

**From the dashboard:**

1. Open **Edge Functions → Deploy a new function → Via Editor**.
2. Name it exactly **`droid-factory`**.
3. Delete the example code, then paste all of [supabase/functions/droid-factory/index.ts](supabase/functions/droid-factory/index.ts).
4. Click **Deploy function**.
5. In the function's **Details** (or **Settings**) tab, turn **off** **Enforce JWT verification** (it may say "Verify JWT with legacy secret"), and save.

Why step 5: the function checks each player's sign-in itself with `supabase.auth.getUser()`, which works with both the old and the new kinds of signing keys. The built-in check only understands the old keys.

**Or with the CLI**, from `games/droid_factory/`:

```powershell
cd E:\GIT\GabysArcade\games\droid_factory
npx.cmd supabase login
npx.cmd supabase functions deploy droid-factory --remote=rhlwushiprnnivtksvlu --no-verify-jwt --use-api
```

Run the deploy from the `games\droid_factory` folder: the CLI looks for `supabase\functions\droid-factory\index.ts` relative to where you run it.

On Windows, if PowerShell says *"npx.ps1 cannot be loaded because running scripts is disabled on this system"*, type `npx.cmd` instead of `npx` (for example `npx.cmd supabase login`), or run the commands in Command Prompt or Git Bash.

`index.ts` is generated from the game's own rules files by `node tools/build-edge.mjs`. Don't edit it by hand.

### Step 4: Check that it works

1. Open the game in two different browsers, or a normal window and a private window. Each is a different player.
2. In each, open **Player Profile** and sign up (or choose **Multiplayer → Play as online guest**). Your credits now come from the server.
3. In the first, choose **Multiplayer → Host Private Match**. A 4-digit code appears.
4. In the second, choose **Multiplayer → Join Private Match** and type the code.
5. Both press **READY**. After a short countdown, both are in the same arena.

Also try **Host Public Match** in one window and **Find Public Match** in the other, and **Public Match** (matchmaking) in both.

If anything fails, the message on screen names the missing step. See [Troubleshooting](#troubleshooting).

### Optional: automatic cleanup

Abandoned lobbies are cleaned up whenever someone opens the multiplayer screens. To also do it on a schedule, enable **Database → Extensions → pg_cron**, then run in the SQL Editor:

```sql
select cron.schedule('droid-factory-cleanup', '*/10 * * * *', 'select public.droid_factory_cleanup()');
```

## How online play stays fair

- **Prices and balances live on the server.** Buying calls `droid_factory_purchase_item('w_rocket')`: the database looks up the price in its own catalog, checks your level, tier and balance, and charges you, all in one transaction with your profile row locked. The browser never sends a price or a balance.
- **Credits can't be edited.** Browsers have read-only access to their own rows. Only the database functions change credits, and each change is written to `droid_factory_game_transactions`.
- **Builds are checked.** Saving a droid, readying up and starting a match all check that every part exists, fits its slot and is owned by that player.
- **Online fights are refereed by the server.** Browsers send only their movement (position samples) and trigger pulls with an aim direction. The Edge Function:
  - computes each droid's stats from the server catalog and the player's own upgrades;
  - rejects impossible movement (faster than the droid's top speed, or through walls) and snaps the droid back;
  - checks ammo, cooldown, energy and jamming before a shot fires;
  - runs the simulation to decide hits, damage, effects, KOs and the winner.

  Health, damage and results sent by a browser are ignored.
- **Rewards are paid once, by the server.** Only the service role can finish a match and pay rewards (`droid_factory_complete_match`). The reward amount comes from `droid_factory_calculate_match_reward`. `droid_factory_match_results` allows one row per player per match, so a match can't pay twice.
- **Leaving counts.** Quitting, or going silent for 15 seconds, loses the match. The other player wins and gets the full reward.
- **Single player** runs in your browser, so the server can't watch it. For signed-in players it still decides the reward amount itself, pays each match only once, ignores matches that end in under 15 seconds, and limits how many matches can start per hour.

## Updating the game later

The browser and the server must use the same rules. After changing prices, parts or weapons in [src/data/catalog.js](src/data/catalog.js), arenas in [src/data/arenas.js](src/data/arenas.js), or anything in [src/rules/](src/rules/):

```bash
cd games/droid_factory
npm run build:seed   # rewrites supabase/seed.sql (prices and unlocks)
npm run build:edge   # rewrites supabase/functions/droid-factory/index.ts
npm test
```

Then run `seed.sql` again in the SQL Editor (only if the catalog changed), and redeploy the Edge Function with the new `index.ts`. If `schema.sql` changed, run it before deploying the function.

The quick-match, tournament and online reward amounts appear in both `catalog.js` and the SQL function `droid_factory_calculate_match_reward`. Change both together.

## Project structure

```
games/droid_factory/
├── index.html            Page shell, import map (three.js from jsDelivr), screens
├── css/styles.css        All styles (responsive, touch layout)
├── manifest.json         Installable web app manifest
├── icon/                 Game icons (supplied by Gaby; don't regenerate)
├── assets/models/        GLB models made in Blender (parts, arenas, factory)
├── audio/                Optional custom music (see audio/README.md)
├── blender/              Blender scripts that build and export the models
├── src/
│   ├── main.js           Boot, screen routing, render loop
│   ├── data/             catalog.js (every item, price, unlock, reward), arenas.js
│   ├── rules/            Shared by browser and server: stats, sim, geometry, rng
│   ├── core/             Renderer, settings, storage, full screen, events
│   ├── droids/           GLB loading, droid assembly, paint materials
│   ├── scenes/           Factory menu background, arenas, 3D previews
│   ├── combat/           Battle controller, input, HUD
│   ├── weapons/          Projectiles, beams, explosions and particles
│   ├── ai/               AI personalities and difficulty
│   ├── tournament/       Brackets
│   ├── economy/          Profile store (local for guests, Supabase for accounts)
│   ├── multiplayer/      Lobby, match channel, online battle driver
│   ├── supabase/         Supabase client and auth
│   ├── audio/            Sound effects and music engine
│   └── ui/               Workshop, armory, menus, profile, settings
├── supabase/
│   ├── schema.sql        Tables, security, database functions, Realtime
│   ├── seed.sql          Shop catalog (generated)
│   ├── config.toml       For CLI deploys
│   └── functions/droid-factory/
│       ├── server.js     Match referee (plain JavaScript, tested in Node)
│       ├── entry.js      Deno entry: database access and broadcasts
│       └── index.ts      Generated bundle to deploy
├── tools/                build-edge.mjs, build-seed.mjs, export-arenas.mjs (arenas → Blender)
└── tests/                Node tests (npm test)
```

## 3D models

Every model is original and was built in Blender with the scripts in [blender/](blender/), then exported as Draco-compressed GLB to [assets/models/](assets/models/). Each part has named sockets (`__S_…`) where other parts attach, and named material slots (body, panel, accent and others) that the paint system recolors. Arena collision shapes are defined in `src/data/arenas.js`. `tools/export-arenas.mjs` writes them to `blender/pipeline/arenas.json`, and the Blender arena builder places every cover piece exactly on its collider, so what you see is what you bump into.

## Music and sound

Sound effects are synthesized in the browser. Music plays from procedural tracks until you add your own: see [audio/README.md](audio/README.md). Volumes are in Settings.

## Tests

```bash
cd games/droid_factory
npm test
```

The tests cover the catalog and rewards, build validation, the combat simulation (including AI-vs-AI fights in every arena), the guest economy, and the multiplayer server: who can use a match, re-checked builds, movement checks, server-side hits, forfeits, disconnects and one-time rewards.

## Troubleshooting

| What you see | What to do |
| --- | --- |
| "The online database isn't set up yet" | Run `schema.sql`, then `seed.sql` (Step 2). |
| "The droid-factory Edge Function isn't deployed yet" | Deploy it (Step 3) with the exact name `droid-factory`. |
| Every online action fails with 401 | Turn off **Enforce JWT verification** on the function (Step 3, item 5). |
| "Play as online guest" fails | Turn on anonymous sign-ins (Step 1), or check **Authentication → Rate Limits**. |
| Password-reset link opens the wrong page | Add the game's address to **Redirect URLs** (Step 1). |
| Lobby says "Connection: polling" | Realtime couldn't connect. The lobby still works by checking every 2 seconds. Run `schema.sql` again to make sure `droid_factory_matches` is in the Realtime publication. |
| Opponent jumps around in a match | A slow connection. The server still decides every hit fairly. |
| "Save your droid first" when joining | Online matches use saved droids. Save it in the workshop. |
| "A droid in this match uses parts its owner doesn't have" | That player's saved droid has an unowned part. Re-save it in the workshop. |
| PowerShell: "npx.ps1 cannot be loaded because running scripts is disabled" | Use `npx.cmd` instead of `npx`, or run the command in Command Prompt or Git Bash. |
| A 3D model doesn't appear | Serve the folder from a web server (not `file://`), and check the browser console. |

## Sound on iPhone and iPad

Sound starts on the first tap and plays even with the silent switch on (iOS 16.4 or later), like a video would. To silence it, use the game's own sound settings. After a call or a locked screen, it comes back on the next tap at the latest.

## TODO

- Auto fire toggle on mobile UI
