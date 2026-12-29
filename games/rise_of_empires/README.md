# Rise of Empires

**BUILD YOUR ARMY. COMMAND YOUR KINGDOM. CONQUER THE REALMS.**

A 3D medieval fantasy strategy board game for the browser. Pick one of 10 factions and build an army of up to 12 units from 60 hand-made miniatures, with a 200-point budget. Deploy your army in secret on a 10 × 10 board, then out-think your opponent turn by turn. Every attack rolls a real 3D die.

Play the computer at four difficulty levels, or play other people online through Supabase. In online battles the server checks every move and rolls every die.

## Contents

- [Run it on your computer](#run-it-on-your-computer)
- [How to play](#how-to-play)
- [Set up Supabase (online play)](#set-up-supabase-online-play)
- [How online play stays fair](#how-online-play-stays-fair)
- [Publish on GitHub Pages](#publish-on-github-pages)
- [Updating the game later](#updating-the-game-later)
- [Project structure](#project-structure)
- [3D models (Blender)](#3d-models-blender)
- [Music and sound](#music-and-sound)
- [Tests](#tests)
- [Troubleshooting](#troubleshooting)
- [What's not done yet](#whats-not-done-yet)

## Run it on your computer

The game is a static website: there is no build step for the game itself. It needs a local web server, because browsers block 3D model loading from `file://` pages.

```bash
# from the repository root (GabysArcade)
npx http-server -p 8080 -c-1
# then open http://localhost:8080/games/rise_of_empires/
```

If you start the server **inside** the game folder (`games/rise_of_empires`), the address is just http://localhost:8080/. Opening `/games/rise_of_empires/` on that server shows a blank white page, because that is http-server's empty "not found" page.

Any static server works (`npx serve`, VS Code Live Server, …). three.js and supabase-js load from the jsDelivr CDN, so you need an internet connection.

While the game is listed as **Coming Soon** in the arcade, its page sends visitors back to the arcade. For local testing, open the browser console on the arcade site once and run:

```js
localStorage.setItem("gabysArcade.previewUntil", String(Date.now() + 7 * 864e5));
```

Single player works with no Supabase setup at all. Guest progress is saved in the browser.

## How to play

**Goal:** defeat every enemy unit.

1. **Choose a faction.** Each of the 10 factions has its own leader, look, strengths, weaknesses, faction ability and starter unit.
2. **Build your army.** Spend up to 200 points on up to 12 units. Each rarity limits how many copies you can take. Everyone owns 7 starter units, plus their faction's starter unit. Unlock the rest with gold in the **Unit Collection**: rarer units also need a minimum level.
3. **Deploy.** Place your units anywhere on your two back rows (gold squares). The enemy can't see your deployment, and you can't see theirs. When both armies are placed, they are revealed and a coin flip decides who moves first.
4. **Take turns.** On your turn you may make **one move**, **one attack** and **one ability**, with any of your units, in any order. Then press **END TURN**.
5. **Roll for every attack.** The die decides the hit:

   | Roll | Hit | Multiplier |
   | --- | --- | --- |
   | 1-2 | Weak Hit | × 0.5 |
   | 3-4 | Medium Hit | × 1 |
   | 5 | Hard Hit | × 1.5 |
   | 6 | Critical Hit | × 2 |

   **Damage = Attack × multiplier − Defense** (always at least 1). Before you attack, the **attack preview** shows the damage for each roll, the expected damage and the chance to defeat the target.

Every unit has an ability. Passive abilities are always on, such as Formation, Set Spears or Armor Splitter. Active abilities have a button under the unit card: Shield Wall, Fireball, Heal, Summon and others. Some abilities heal, push, stun, burn, slow, build barricades or summon skeletons.

### Controls

| | Desktop | Touch |
| --- | --- | --- |
| Select a unit | Click it | Tap it |
| Move | Click a blue square (the path shows on hover) | Tap a blue square, then tap it again |
| Attack | Hover a red enemy to preview, click to attack | Tap a red enemy to preview, then **ATTACK!** or tap again |
| Ability | Ability button or **Q**, then a highlighted square | Ability button, then tap a highlighted square twice |
| Rotate camera | Left-drag | One-finger drag |
| Zoom | Mouse wheel | Pinch |
| Pan | Right-drag | Two-finger drag |
| End turn | **END TURN** or **E** | **END TURN** |
| Other | **Tab** next unit · **R** reset camera · **Esc** menu | ☰ menu · ⌖ reset camera |

The game opens on a splash screen. **Start Game** (or a tap, click or key press anywhere on it) enters full screen, turns a phone or tablet to landscape and starts the music, then the menu opens. Turn the full screen part off under **Settings → Full screen on start**. The game is only played in landscape: where the browser can't turn the screen (iPhones and iPads), a "Turn your device" screen covers the game while it's held upright. A battle against the computer waits behind it, an online match keeps going.

### Progression

- **Gold** unlocks units. It is fictional in-game currency: it can't be bought, sold, withdrawn or exchanged, and no real money is ever involved.
- **Online rewards** (paid by the server): win 100 gold, loss 50 gold, draw 50 gold, plus XP and a small bonus per enemy defeated. Matches shorter than 6 turns pay nothing. The same two players can be rewarded at most 5 times a day against each other.
- **Single-player rewards** are smaller: 40 / 60 / 80 / 100 gold for a win on Easy / Normal / Hard / Expert, and half that for a loss. Battles under 90 seconds or 6 turns pay nothing. Gold is limited to 15 rewarded battles a day.
- **Levels** come from XP. Each faction also levels up as you play it.
- **Guests** (no account) keep their progress in this browser and can play single player only. **Signed-in players** keep everything online, can play online, and appear on the leaderboards.

## Set up Supabase (online play)

Project: **rhlwushiprnnivtksvlu**. Project URL: `https://rhlwushiprnnivtksvlu.supabase.co`. Both the URL and the publishable key are already in [src/supabase/client.js](src/supabase/client.js).

> The value sent as the "project API URL" (`sb_publishable_…`) is actually the project's **publishable key**. The project URL is `https://rhlwushiprnnivtksvlu.supabase.co`. Both are set correctly in the code.

The publishable key is meant to be public. It only identifies the project, and everything a browser can do with it is limited by Row Level Security and the database functions. **Never** put the service-role key or a secret key (`sb_secret_…`) in any game file. Only the Edge Function uses it, and Supabase gives it to the function automatically.

Everything is prefixed `rise_of_empires_`, so it sits safely beside the other arcade games in the same project. It takes about fifteen minutes.

### Step 0: If you're starting a brand-new project

Skip this if you use the existing project above.

1. Go to [supabase.com](https://supabase.com), sign in and click **New project**.
2. Choose your organization, give the project a name, and set a strong database password (save it in a password manager).
3. **Region:** pick the one closest to most of your players (for example *East US* for North America, *West EU* for Europe). The region can't be changed later.
4. Click **Create new project** and wait a minute or two.
5. Open **Project Settings → API** (in newer dashboards: **Project Settings → API Keys** and **Data API**):
   - **Project URL**: `https://<project-id>.supabase.co`.
   - **Publishable key**: starts with `sb_publishable_`. Older projects call it the **anon** key.
6. Put both in [src/supabase/client.js](src/supabase/client.js) (`url` and `publishableKey`), and in [.env.example](.env.example) for your own records.

**Environment variables:** the browser game is a static site, so it has no build-time environment variables. The URL and publishable key live in `client.js`. The Edge Function's server-side secrets (`SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`) are provided by Supabase automatically, so you don't need to add any.

**Supabase JavaScript client:** nothing to install. The game loads `@supabase/supabase-js@2` from jsDelivr the first time an online feature is used.

### Step 1: Sign-in settings

1. **Authentication → Sign In / Providers**: make sure **Email** is on.
2. Turn on **Allow anonymous sign-ins** too: that's how **PLAY ONLINE AS GUEST** works. If another arcade game already turned it on, leave it on. Without it, players can still create email accounts.
3. **Authentication → URL Configuration**: add your game's addresses to **Redirect URLs**, for example:
   - `https://www.gabysarcade.com/games/rise_of_empires/`
   - `http://localhost:8080/games/rise_of_empires/`

   Confirmation and password-reset emails send players back to these pages.
4. Optional: **Sign In / Providers → Email → Confirm email** decides whether new players must click a link before signing in. The game handles both.

### Step 2: Create the database

1. Open **SQL Editor → New query**.
2. Copy **all** of [supabase/migrations/20261207000000_rise_of_empires_schema.sql](supabase/migrations/20261207000000_rise_of_empires_schema.sql), paste it in, and click **Run**. You should see "Success. No rows returned".
3. Open another **New query**, paste all of [supabase/migrations/20261207000100_rise_of_empires_seed_units.sql](supabase/migrations/20261207000100_rise_of_empires_seed_units.sql), and click **Run**. This loads the 60 units with their unlock prices and levels.

Both files are safe to run again after an update.

The schema file creates the tables, their relationships, the Row Level Security policies, the database functions and the Realtime settings:

| Table | What it holds | Browsers can |
| --- | --- | --- |
| `rise_of_empires_units` | The 60 units: rarity, unlock price and level, starter flags | Read |
| `rise_of_empires_profiles` | Username (unique), avatar, level, XP, gold, wins, losses, stats | Read their own |
| `rise_of_empires_player_units` | Units each player has unlocked | Read their own |
| `rise_of_empires_player_factions` | Faction levels and records | Read their own |
| `rise_of_empires_player_unit_stats` | How often each unit was used | Read their own |
| `rise_of_empires_matches` | Online matches: code, type, status, players, turn, map, winner | Read the ones they play in |
| `rise_of_empires_match_players` | Each player's faction, army, ready flags, result and reward | Read rows of their matches |
| `rise_of_empires_match_state` | The authoritative battle state | Nothing (server only) |
| `rise_of_empires_matchmaking_queue` | Players waiting for a quick match | Nothing |
| `rise_of_empires_match_events` | Every action of every online match (audit log) | Read their matches' events |
| `rise_of_empires_solo_matches` | Single-player battles, so each pays at most once | Read their own |
| `rise_of_empires_transactions` | Every gold change, with the balance after | Read their own |

**Relationships:** every player table references `auth.users(id)` with `on delete cascade`, so deleting an account removes its data. Match players, state and events reference `rise_of_empires_matches(id)`. Unlocks reference `rise_of_empires_units(id)`.

**Row Level Security** is enabled on every table, and browsers get **select** policies only. Browsers can't insert, update or delete anything. Players change their own data only through these functions, which check every rule:

- `rise_of_empires_get_profile`
- `rise_of_empires_set_username`
- `rise_of_empires_set_avatar`
- `rise_of_empires_my_history`
- `rise_of_empires_leaderboard`

Everything that touches gold, unlocks, matches or rewards can only be called by the Edge Function (service role).

**Realtime:** the script adds `rise_of_empires_matches` to the `supabase_realtime` publication, so lobbies update instantly. It also adds policies on `realtime.messages`: only a match's two players can listen on its private channel `roe-match:<id>`, and only the server can broadcast game events.

To check: **Table Editor** should list the twelve `rise_of_empires_` tables, and `rise_of_empires_units` should have 60 rows.

> Using the Supabase CLI instead? The files are real migrations: from `games/rise_of_empires` run `npx supabase link --project-ref rhlwushiprnnivtksvlu`, then `npx supabase db push`.

### Step 3: Deploy the Edge Function

The Edge Function `rise-of-empires` is the referee. It runs the same rules engine as the game. It validates every deployment, move, attack and ability, rolls the dice, runs the turn timers, finishes matches and pays rewards.

**From the dashboard:**

1. Open **Edge Functions → Deploy a new function → Via Editor**.
2. Name it exactly **`rise-of-empires`**.
3. Delete the example code, then paste all of [supabase/functions/rise-of-empires/index.ts](supabase/functions/rise-of-empires/index.ts).
4. Click **Deploy function**.
5. In the function's **Details** (or **Settings**) tab, turn **off** **Enforce JWT verification** (it may say "Verify JWT with legacy secret") and save.

Why step 5: the function checks each player's sign-in itself with `supabase.auth.getUser()`. That works with both the old and the new kinds of signing keys, but the built-in check only understands the old ones.

**Or with the CLI**, from `games/rise_of_empires/`:

```powershell
cd E:\GIT\GabysArcade\games\rise_of_empires
npx.cmd supabase login
npx.cmd supabase functions deploy rise-of-empires --project-ref rhlwushiprnnivtksvlu --no-verify-jwt --use-api
```

On Windows, if PowerShell says *"npx.ps1 cannot be loaded because running scripts is disabled"*, type `npx.cmd` as above, or use Command Prompt or Git Bash.

**Server-side secrets:** none to add. Supabase gives every Edge Function `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` automatically. (Under **Edge Functions → Secrets** you can see them, but don't copy them anywhere.)

`index.ts` is generated from the game's own rules files by `node tools/build-edge.mjs`, so the server and the browser always use the same rules. Don't edit it by hand. Its readable sources are [server.js](supabase/functions/rise-of-empires/server.js) (game logic) and [entry.js](supabase/functions/rise-of-empires/entry.js) (database access and HTTP).

### Step 4: Check that it works

Use two different browsers, or a normal window and a private window. Each is a different player.

**Accounts:** in each window, choose **PLAY ONLINE**, then **Create account** (or **PLAY ONLINE AS GUEST**), and pick a username. The player card on the main menu now says "Signed in". The starting 300 gold now comes from the server.

**Public matchmaking:** in both windows press **FIND OPPONENT**. Within a few seconds both are matched on a random battlefield and see the deployment screen.

**Private rooms:**

1. In window A choose **CREATE ROOM**. A six-character code appears. **COPY** copies it.
2. In window B type the code and press **JOIN**. Both players appear in the room.
3. The host can change the battlefield. Both press **READY**, then the host presses **START BATTLE**.
4. **LEAVE** closes the room (host) or frees the seat (guest).

**Multiplayer sync:**

1. Deploy in both windows. Neither can see the other's placement until both confirm.
2. Then move and attack in one window. The other shows the same dice roll, damage and positions, because both come from the server.
3. Close one window mid-battle. The other shows "Opponent disconnected" with a countdown, and after 90 seconds a **CLAIM VICTORY** button.
4. Reopen the closed window and choose **PLAY ONLINE → REJOIN BATTLE** to continue.

**Rewards and records:** after the battle, check **PROFILE**, **MATCH HISTORY** and **LEADERBOARDS**.

If anything fails, the message on screen names the missing step. See [Troubleshooting](#troubleshooting).

### Optional: scheduled cleanup

Stale rooms and queue entries are cleaned up whenever someone uses matchmaking. To also do it on a schedule, enable **Database → Extensions → pg_cron**, then run in the SQL Editor:

```sql
select cron.schedule('rise-of-empires-cleanup', '*/10 * * * *', 'select public.rise_of_empires_cleanup()');
```

## How online play stays fair

- **Browsers only ask.** The browser sends requests such as "move unit a3 to E5", "attack b7", "use Fireball on F6" or "end turn". It never sends health, damage, positions, dice results or rewards, and the server ignores such fields if a modified client adds them.
- **The server is the referee.** For every request, the Edge Function loads the match state from the server-only `match_state` table and checks whose turn it is. It runs the same rules engine as the game, which checks movement range, blocking, attack range, cooldowns and the one-move / one-attack / one-ability limits. Then it rolls the die with a cryptographic random number generator. Only then does it save the new state and broadcast the result to both players.
- **Hidden deployment.** While armies are being placed, each player's view of the state contains only their own units, so the opponent's placement never reaches their browser.
- **Saves can't overwrite each other.** Each state save checks a version number. If two requests race, one is retried on the fresh state.
- **Timers and disconnections.** Each turn lasts 90 seconds. Running out ends the turn, and three missed turns in a row lose the match. Deployment lasts 200 seconds, then remaining units are placed automatically. A player silent for 90 seconds can be claimed against.
- **Gold and unlocks.** Unlocking calls the server, which looks up the price and level in its own unit table and checks the balance, inside one transaction with the profile row locked. Every change is written to `rise_of_empires_transactions`.
- **Rewards are paid once, by the server.** Only the service role can complete a match. The amount comes from the database function, never from the browser, and each player's row is marked as rewarded.
- **Single player.** Signed-in players get the battle's dice seed from the server before the battle starts. At the end, the browser sends its deployments and actions. The server replays the whole battle from its own seed and pays only if the replay reaches the same finish. A tampered battle doesn't replay, so it pays nothing. Guests' rewards stay in their own browser and never reach the leaderboards.

## Publish on GitHub Pages

The game is part of the arcade site, so publishing the repository publishes the game:

1. Commit and push the `games/rise_of_empires` folder (and the catalog entry in `data/catalog.js`).
2. In the GitHub repository, **Settings → Pages**: Source **Deploy from a branch**, branch **main**, folder **/(root)**.
3. The game is at `https://www.gabysarcade.com/games/rise_of_empires/`.
4. Add that address to Supabase's **Redirect URLs** (Step 1) so account emails come back to the game.

To take the game out of **Coming Soon**:

1. In [index.html](index.html), change the title to `<title>Rise of Empires</title>` and remove the `coming-soon-guard.js` script line under it.
2. In `data/catalog.js`, remove "Coming Soon - " from its title.

## Updating the game later

The browser and the server must use the same rules. After changing units, factions, maps or anything in [src/rules/](src/rules/):

```bash
cd games/rise_of_empires
npm run build:seed   # rewrites the seed migration (unit prices and unlock levels)
npm run build:edge   # rewrites supabase/functions/rise-of-empires/index.ts
npm test
```

Then:

1. Run the seed SQL again in the SQL Editor, if units changed.
2. Run the schema SQL again, if it changed.
3. Redeploy the Edge Function with the new `index.ts`.

The reward amounts appear in both [src/data/progression.js](src/data/progression.js) and the SQL functions `rise_of_empires_award_match` / `rise_of_empires_award_solo`. Change both together.

## Project structure

```
games/rise_of_empires/
  index.html                 page, import map (three.js from jsDelivr)
  css/styles.css             all interface styles
  audio/                     optional custom music (see audio/README.md)
  icon/                      favicon and app icons
  assets/models/             GLB models exported from Blender
    units/*.glb              the 60 unit miniatures
    units/bases/*.glb        the 10 faction bases
    environment/*.glb        the board and the 8 battlefields
    props/*.glb              die, projectiles, barricades
  src/
    main.js                  start-up, frame loop (splash.js: splash screen, full screen, landscape)
    app.js                   shared renderer / board / dice / effects
    data/                    units, factions, maps, progression numbers
    rules/                   the rules engine (shared with the server)
    ai/ai.js                 computer opponent (Easy, Normal, Hard, Expert)
    board/                   3D board, highlights, camera controls, particles
    units/models.js          miniature loading, faction colors, animations
    combat/                  battle controller, HUD, dice, visual effects, launching battles
    ui/                      menus: main menu, factions, army builder, collection,
                             profile, history, leaderboards, settings, online lobby
    progression/             profile store (guest or online) and saved armies
    multiplayer/net.js       Edge Function calls, Realtime channel, polling fallback
    supabase/client.js       Supabase connection and sign-in (URL + publishable key only)
    audio/audio.js           synthesized sound effects and procedural music
    core/                    renderer, settings, storage, assets, full screen
  supabase/
    migrations/              schema + seed SQL
    functions/rise-of-empires/
      index.ts               deployable Edge Function (generated)
      server.js, entry.js    its readable sources
    config.toml              CLI settings (JWT verification off for the function)
  blender/                   Blender sources and the Python pipeline that builds every model
  tools/                     build-edge, build-seed, AI balance simulation
  tests/                     rules, AI and server tests (Node)
```

## 3D models (Blender)

Every unit, faction base, board, battlefield, die, projectile and barricade is an original model made in Blender. The models are built by the Python pipeline in [blender/pipeline/](blender/pipeline/), and the `.blend` source files are saved next to it. To rebuild them, run Blender with the pipeline (for example `blender -b --factory-startup --python blender/pipeline/run.py -- all`); see the comments in `run.py` for the individual commands (`units`, `bases`, `board`, `env`, `props`, `preview`).

The units are exported with Draco compression. The game recolors their shared materials for each faction and adds the team color ring (blue for the first player, red for the second).

## Music and sound

All sound effects are synthesized live with the Web Audio API, and a procedural medieval score plays by default. To use your own music, see [audio/README.md](audio/README.md). In short: drop the files in `audio/` and list them in `audio/manifest.json`.

## Tests

```bash
cd games/rise_of_empires
npm test                 # rules engine, AI, and the Edge Function logic with an in-memory database
node tools/simulate.mjs 40 hard   # AI vs AI balance report
```

The server tests run a full private match, public matchmaking, turn timeouts, disconnection claims and single-player replay verification against a fake database.

## Troubleshooting

| Message or problem | Fix |
| --- | --- |
| Blank white page when running locally | The server was started in a different folder than the address expects. Started from the repository root: open http://localhost:8080/games/rise_of_empires/. Started inside `games/rise_of_empires`: open http://localhost:8080/. |
| "The online database isn't set up yet" | Run both SQL files (Step 2). |
| "The rise-of-empires Edge Function isn't deployed yet" | Deploy the function (Step 3), named exactly `rise-of-empires`. |
| Every online action says "Sign in to play online" | Turn off **Enforce JWT verification** on the function (Step 3, point 5). |
| "Guest online play isn't switched on" | Turn on **Allow anonymous sign-ins** (Step 1), or create an email account. |
| The lobby doesn't update until a few seconds later | Realtime isn't reaching the browser. The game falls back to polling, so it still works. Check that `rise_of_empires_matches` is in **Database → Publications → supabase_realtime**. |
| Sign-up says to confirm the email | Click the link in the email, or turn off **Confirm email** (Step 1). |
| Black screen / "needs WebGL" | Update the browser or graphics drivers. In **Settings**, choose the **LOW** preset. |
| Slow on a phone | **Settings → LOW**, and turn off Shadows and Glow effects. |

## What's not done yet

- Spectating other players' matches and replays of finished battles are not built yet (the match event log on the server already records every action, so replays can be added later).
- Friends lists and in-game chat are not part of this version.

## Sound on iPhone and iPad

Sound starts on the first tap and plays even with the silent switch on (iOS 16.4 or later), like a video would. To silence it, use the game's own sound settings. After a call or a locked screen, it comes back on the next tap at the latest.

## TODO 

- Consolidate all files, theres currently a lot of individual files
