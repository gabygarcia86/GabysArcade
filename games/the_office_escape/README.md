# The Office Escape

A first-person maze comedy. You're trapped in an office building where every door leads to something unexpected, and the only way out is an arcade machine on the top floor. The building is different in every new game.

Runs in the browser with [three.js](https://threejs.org). There's no build step and no account. Everything works offline except the global leaderboard.

- [How to play](#how-to-play)
- [Run it on your computer](#run-it-on-your-computer)
- [Set up the leaderboard](#set-up-the-leaderboard)
- [Publish the game](#publish-the-game)
- [Change and add things](#change-and-add-things)
- [Tests and developer tools](#tests-and-developer-tools)
- [How it works](#how-it-works)
- [Credits and licenses](#credits-and-licenses)

## How to play

You start at your desk, in a room with four doors. Find your way up through three to five floors, find the arcade behind its keypad door, and play the machine called **THE OFFICE ESCAPE**. The clock stops when you use it.

- Doors have numbers, and a door always leads to the same place. Once you've been through, a sticky note on it says where it goes.
- Read notes, whiteboards, terminals and phones. They tell you where keycards are, the order to start the old computers in, and the three numbers of the arcade's code. The three code clues glow pink under a neon ARCADE CODE sign until you've read them. Keycards and Form 27-B, which open locked doors and elevators, shine a column of light in their own color with a glowing ring and sparks; one hidden in a filing cabinet shines from the cabinet's top, so open its drawers. The pause menu keeps everything you've read.
- Badges, paper clips, coffee cups and strange documents are collectibles. You don't need them to escape, but they count on the leaderboard.
- If you're stuck for a few minutes, the building starts giving hints.
- In The Mannequin Office, the mannequins crowd round you while you look away. Use one to blow it up. It stays gone for the rest of the run.
- Don't tap the logo on the main menu. Each tap plays one of three gags: the EXIT sign catches fire, the logo farts out green clouds, or poop emojis rain down. They're in [src/ui/logoGags.js](src/ui/logoGags.js); add another by writing a function and adding it to `GAGS`. Sounds: `fire`, `fart`, `whoosh` and `plop` in [src/audio/synth.js](src/audio/synth.js).

| Action | Keyboard and mouse | Phone or tablet |
| --- | --- | --- |
| Move | W A S D or arrow keys | Left stick |
| Look | Mouse | Right stick, or swipe the view |
| Use | E | USE button |
| Pause | Esc | Pause button |
| Full screen | F | Full screen button |

The game opens on a splash screen. **Start Game** (or a tap, click or key press anywhere on it) goes full screen, turns a phone or tablet to landscape and starts the music, then the main menu opens. The game is only played in landscape: where the browser can't turn the screen (iPhones and iPads), a "Turn your device" screen covers the game while it's held upright, and the clock stops.

The game saves as you go. **CONTINUE** on the main menu brings you back to the same building and the same room. Only finished runs can be submitted to the leaderboard. If you leave the ending without submitting, **SUBMIT TIME** stays on the main menu until you submit it or finish another escape. On a phone, the keyboard's own done key only closes the keyboard: your time is sent when you tap SUBMIT.

## Run it on your computer

The game needs a local web server. Opening `index.html` by double-clicking doesn't work, because browsers block ES modules from `file://`.

From the root of the `GabysArcade` repository:

```bash
npx.cmd serve .
```

Then open the address it prints, followed by `/games/the_office_escape/`. The VS Code extension Live Server works too. Avoid `python -m http.server`: it drops some of the model downloads.

While the game is marked Coming Soon, opening it directly sends you to the home page. Click its card there and enter the Coming Soon PIN.

## Set up the leaderboard

Project: **rhlwushiprnnivtksvlu** (`https://rhlwushiprnnivtksvlu.supabase.co`). The address and the publishable key are already in [src/config.js](src/config.js). That key is meant to be public. **Never put a secret key (`sb_secret_…`) or the service-role key in any game file.** Only the Edge Function uses one, and Supabase gives it to the function by itself.

You do this once, in about five minutes. Nothing here touches the other games' tables.

### 1. Create the tables

1. Open the [SQL Editor](https://supabase.com/dashboard/project/rhlwushiprnnivtksvlu/sql/new) and click **New query**.
2. Copy all of [leaderboard.sql](leaderboard.sql), paste it in, and click **Run**. You should see "Success. No rows returned".
3. Check it: in **Table Editor** there are now two tables, `office_escape_leaderboard` and `office_escape_submissions`.

It's safe to run again, and you need to after any change to the file.

### 2. Deploy the Edge Function

Browsers can only read the board. The function `submit-office-score` checks each score and saves it.

**In the dashboard:**

1. Go to [Edge Functions](https://supabase.com/dashboard/project/rhlwushiprnnivtksvlu/functions) and choose **Deploy a new function**, then **Via Editor**.
2. Name it exactly `submit-office-score`.
3. Delete the example code, paste all of [supabase/functions/submit-office-score/index.ts](supabase/functions/submit-office-score/index.ts), and click **Deploy function**.
4. Open the function's **Details** and turn **off** the setting that requires a JWT ("Verify JWT"), then save. Players don't sign in, so with it on every score is refused.

**Or with the Supabase CLI**, from the `games\the_office_escape` folder:

```bash
npx.cmd supabase login
npx.cmd supabase functions deploy submit-office-score --project-ref rhlwushiprnnivtksvlu --no-verify-jwt --use-api
```

**Secrets:** there's normally nothing to set. Supabase provides `SUPABASE_URL` and the secret key to every function. Names that start with `SUPABASE_` are reserved, so you can't add `SUPABASE_SECRET_KEY` yourself. If the function's logs say the key is missing, create a secret key under **Project Settings > API Keys** and save it under **Edge Functions > Secrets** as `OFFICE_ESCAPE_SECRET_KEY`.

### 3. Check that it works

1. Open **LEADERBOARD** on the game's main menu. An empty board says "Nobody has escaped yet". If it says "The leaderboard isn't set up yet", step 1 is missing.
2. Finish a run and submit a nickname. Your entry appears highlighted.
3. If submitting fails, look at **Edge Functions > submit-office-score > Logs**.

The bottom of [leaderboard.sql](leaderboard.sql) has commented-out queries for finding and deleting entries.

### What the leaderboard can and can't prevent

Entries are ranked by escape time, then collectibles, then date. The function refuses malformed requests, bad nicknames, times under 30 seconds, impossible collectible counts and the same run twice, and it allows each address 6 scores in ten minutes and 40 a day. But the clock runs in the player's browser, so somebody determined can still submit a believable fake time. Preventing that would mean playing the whole game on a server. Treat the board as a friendly competition, and delete entries that look wrong.

## Publish the game

GitHub Pages serves whatever is on `main`, so merging a pull request publishes the files.

1. Run `node tools/check-catalog.mjs` from the repository root. It must end with "Everything looks good."
2. Run the tests (see below).
3. To take the game out of Coming Soon, change the `<title>` in [index.html](index.html) to `The Office Escape`, and change `title` in `data/catalog.js` to match. Then run `node games/the_office_escape/tools/sync_arcade.mjs`.

Don't publish the pictures in `references/`. They came from other sources and the game doesn't use them.

## Change and add things

| I want to... | Where |
| --- | --- |
| Add a sign, poster, announcement or joke | [src/data/messages.js](src/data/messages.js). New lines are used by themselves |
| Add or replace music and sounds | [audio/README.md](audio/README.md) |
| Show a new arcade game in the last room | Run `node games/the_office_escape/tools/sync_arcade.mjs` from the repository root (needs [ffmpeg](https://ffmpeg.org)) |
| Add places for more arcade machines | `PLACES` in [src/data/arcade_places.js](src/data/arcade_places.js). The tests say when there are more games than places |
| Change the credits | [src/data/credits.js](src/data/credits.js) |
| Change walking speed, hints or graphics presets | [src/config.js](src/config.js) |
| Change how many floors, rooms or collectibles there are | `DEFAULT_CONFIG` at the top of [src/world/generator.js](src/world/generator.js) |
| Make a room more or less common | `w` in [src/data/templates.js](src/data/templates.js) |
| Add a kind of lock or puzzle | `GATES` in [src/world/puzzles.js](src/world/puzzles.js) |

After changing the building rules, raise `VERSION` in [src/config.js](src/config.js). Saved games from older versions are then dropped instead of loading a building that no longer exists.

### Add a room

1. Describe it in [src/data/templates.js](src/data/templates.js): name, category, size, rarity, and where doors may go.
2. Add the same id to one of the files in [src/rooms/](src/rooms/) with a `build(r)` function:

   ```js
   const gnome_room = { build(r) {
     r.look({ floor: { tex: "carpet", color: "#4a6a4a" }, wall: { tex: "plaster", color: "#e8e2d0" } });
     r.panels(2, 2);                                             // ceiling lights
     r.prop("plant", -2, -3);                                    // furniture
     const boss = r.person(3, { x: 0, z: -2 });                  // an employee
     r.use({ actor: boss, label: "TALK", on: () => r.say(boss, "We don't talk about the gnomes.") });
     r.every(5, 9, () => r.sfx("squeak", 2, 0.5, 2));            // a sound now and then
   } };
   ```

3. Look at it: open the game with `?debug` and type `__office.showRoom("gnome_room")` in the browser console.

Everything a room can use is listed at the top of [src/world/room.js](src/world/room.js). Furniture that would block a door is left out automatically.

### Change a 3D model

The game loads its models in two steps, listed at the top of [src/core/assets.js](src/core/assets.js). `MENU_PACKS` holds what the main menu and the office behind it need, so the menu opens quickly. `GAME_PACKS` downloads while the menu shows. If the player starts a game before it's done, a loading bar shows until it is. A new pack goes in `GAME_PACKS`, and a model used in the `start` room has to be in one of the `MENU_PACKS`.

The editable Blender files are in `blender/<category>/`, and the Python scripts that build them are in `blender/pipeline/models/`. `blender/pipeline/build_pack.sh` packs them into the GLB files in `assets/models/`. The game loads `extras_v2.glb` for the newer rooms: the small bunnies (`bunny_v2`), the giant bunny (`bunny_boss`) and the unicorn (`unicorn_v2`), built by `blender/pipeline/models/animals.py`, and the rainbow arch and the mirror maze's posts, built by `extras.py` in the same folder. Their `.blend` files are in `blender/extras/`. The first bunny and unicorn are kept there too, and in `blender/exports/extras.glb`, which the game no longer loads. `themed.glb` holds the models of the Cheese Room (the Big Cheese, the cheeses, the fondue fountain, the mice), the Blocky Room (Blocky Bob and the ducks) and the Toy Brick Room (the bricks), built by `themed.py` with its `.blend` files in `blender/themed/`. `robots.glb` holds the staff of The Office Cameo: the office robot, the coffee robot, the charging station and the oil can, built by `robots.py` with its `.blend` files in `blender/robots/`. The office robot has the same joints as the employee, so it takes the same poses. It carries four heads (a monitor, a toaster, a dome and a filing cabinet) and extras such as a tie, a headset or a toupee; `robotLook()` in [src/actors/actor.js](src/actors/actor.js) picks which ones show and in what colors, and `r.robot(number, {...})` puts one in a room. `roaches.glb` holds the models of the Roach Room: the roach, the champion with his boxing gloves (`roach_boxer`), the fans at the ring, the boxing ring, the bell, the pizza box and the bug spray, built by `roaches.py` with its `.blend` files in `blender/roaches/`. The Blocky Room's pixel textures are drawn by [tools/build_blocks.py](tools/build_blocks.py): change it and run `python tools/build_blocks.py` (it needs Pillow) to make a new `assets/textures/blocky_world/blocks_albedo.png`. The game loads `architecture_v2.glb`, which has the corrected elevator, door and window frames (`elevator_v2.blend`, `door_v2.blend` and `window_v2.blend` in `blender/architecture/`); the script writes `architecture.glb`, so after rebuilding that pack, change its name in `MENU_PACKS` in [src/core/assets.js](src/core/assets.js) and move the old file to `blender/exports/`, which isn't published. Models stand on the floor at the origin, face +Z, and use 1 unit for 1 meter. Colors and materials are stored per vertex, so a room full of furniture needs very few draw calls.

## Tests and developer tools

Node 22.13 or newer, from `games/the_office_escape`:

```bash
npm test
```

This checks hundreds of generated buildings, runs the Edge Function against a stand-in database, and compares the SQL copies, the catalog and the file names. Nothing needs installing.

Add `?debug` to the address for these, in the browser console:

| Command | What it does |
| --- | --- |
| `__office.showRoom("boss_office")` | Puts you in one room |
| `__office.newRun("K7QX-M2PD")` | Starts the building with that seed |
| `await __office.solve("K7QX-M2PD")` | Plays that building to the end on its own and lists anything that went wrong |

## How it works

```text
index.html               The page, the import map and the HUD
css/style.css            Menus and HUD
src/main.js              Starts the game, or explains that WebGL is missing
src/game.js              Menus, clock, saving, hints, winning
src/player.js            Walking and looking
src/config.js            Settings, including the public Supabase key
src/core/                Rendering, lights, materials, particles, input, signs
src/world/generator.js   Builds the floor plan from a seed (no three.js, so Node can test it)
src/world/puzzles.js     Locks, keys and clues
src/world/world.js       Loads rooms as you walk and forgets old ones
src/world/room.js        Everything a room can do
src/rooms/               The rooms themselves
src/actors/              Characters and their animation
src/audio/               Built-in sounds and music
src/ui/                  HUD, menus, leaderboard
src/data/                Room list, messages, credits, arcade games
supabase/                Edge Function and migration
tools/                   Arcade icon copier and texture builder
```

- **The building is a graph, not a map.** A seed decides the rooms and which door leads where. Each room is placed against the door you open, so the building can be larger and stranger than a real one while every door still leads to the same place.
- **It can always be finished.** Every lock is placed with its key and clue on the player's side of it, and the generator checks the result.
- **Only what you can see is running.** That's the current room and, while a door is open, the room behind it. A few recent rooms are kept ready and the rest are removed from memory.
- **Graphics** start at Low or Medium on phones and High on computers, and the resolution drops by itself if frames take too long.

## Sound on iPhone and iPad

Sound starts on the first tap and plays even with the silent switch on (iOS 16.4 or later), like a video would. To silence it, use the game's own sound settings. After a call or a locked screen, it comes back on the next tap at the latest.

## Credits and licenses

- 3D models, characters, sounds and music were made for this game.
- Surface textures are from [ambientCG](https://ambientcg.com) (CC0), reduced and converted by [tools/build_textures.py](tools/build_textures.py).
- Sora and Oxanium are the arcade's own fonts (SIL Open Font License).
- The pictures on the arcade machines are the icons of the games in Gaby's Arcade.

## TODO
