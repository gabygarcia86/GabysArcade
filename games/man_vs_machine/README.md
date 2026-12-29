# Man VS Machines

An isometric twin-stick roguelike shooter for Gaby's Arcade. You are the last soldier standing against an AI's robot armies. Fight through 100 levels and 10 giant bosses in Arcade mode, or see how long you last in Endless mode. After every level you pick one of three random upgrades from a pool of more than 200.

Everything is made in the browser. Every character, robot, building, explosion and sound is drawn or synthesized live with HTML5 Canvas and the Web Audio API. There are no image or sound files, no libraries and no build step.

## Contents

- [Play](#play)
- [Controls](#controls)
- [Game modes](#game-modes)
- [Upgrades, weapons and abilities](#upgrades-weapons-and-abilities)
- [Leaderboard setup (Supabase)](#leaderboard-setup-supabase)
- [Custom music](#custom-music)
- [Publishing the game](#publishing-the-game)
- [Saving](#saving)
- [Files](#files)
- [Adding content](#adding-content)

## Play

Open `index.html` through any static server, for example from the repository root:

```bash
python -m http.server 8000
```

Then go to <http://localhost:8000/games/man_vs_machine/>. The game uses plain scripts rather than ES modules, so double-clicking `index.html` works too.

While the game is listed as Coming Soon, opening it directly sends you back to the arcade unless you've entered the Coming Soon PIN on the home page.

The game opens on a splash screen. **Start Game** (or a click, tap or key press anywhere on it) starts the music, switches to fullscreen and turns a phone or tablet to landscape, then the main menu opens. Browsers only allow these after a gesture. You can turn auto-fullscreen off in Settings. The game is only played in landscape: where the browser can't turn the screen (iPhones and iPads), a "Turn your device" screen covers the game while it's held upright, and a run pauses.

## Controls

| Action        | Keyboard and mouse      | Gamepad           | Touch                               |
| ------------- | ----------------------- | ----------------- | ----------------------------------- |
| Move          | W A S D or arrow keys   | Left stick        | Left joystick                       |
| Aim           | Mouse                   | Right stick       | Right joystick                      |
| Fire          | Left mouse button       | Right trigger     | Right joystick (fires while aiming) |
| Medium Pulse  | Right mouse button or F | Left bumper       | PULSE button                        |
| Super Nova    | Space                   | Right bumper      | NOVA button                         |
| Dodge roll    | Shift                   | Left trigger or A | ROLL button                         |
| Switch weapon | Q / E, mouse wheel, 1-9 | X / Y             | SWAP button                         |
| Reload        | R                       | B                 | Automatic                           |
| Pause         | Esc or P                | Start             | Pause button, top right             |
| Fullscreen    | F11 or the button       |                   | Fullscreen button, top right        |
| Stats         | Hold Tab                | Hold Back / View  | Pause menu                          |
| Audio on/off  | M                       |                   | Settings                            |

Gamepad players can move through menus with the D-pad or left stick, select with A and go back with B. On phones the game asks you to turn the device sideways.

On touch screens, Settings has a **Touch: button size** slider for the PULSE, NOVA, ROLL and SWAP buttons, and a **Move & resize** editor: drag each button where you want it, tap one to select it and make it bigger or smaller with − / +, then Save. **Defaults** puts them back in the top right.

## Game modes

**Arcade mode** is the campaign: 10 stages of 10 levels each. Every tenth level is a boss fight, and beating a boss unlocks the next stage. Your campaign saves at the start of every level, so you can quit and continue later from the main menu. A full run gives exactly 100 upgrade choices, including one after the final boss.

| Stage | Levels | Theme                      | Boss                 |
| ----- | ------ | -------------------------- | -------------------- |
| 1     | 1-10   | The Fallen City            | Titan Enforcer       |
| 2     | 11-20  | The Industrial Complex     | Iron Colossus        |
| 3     | 21-30  | The Desert Wasteland       | Sandstorm Devastator |
| 4     | 31-40  | The Frozen Frontier        | Cryo Titan           |
| 5     | 41-50  | The Underground Laboratory | Project Omega        |
| 6     | 51-60  | The Cyberpunk District     | Neon Overlord        |
| 7     | 61-70  | The Machine Graveyard      | Scrap Reaper         |
| 8     | 71-80  | The Military Fortress      | War Machine          |
| 9     | 81-90  | The AI Core                | Neural Destroyer     |
| 10    | 91-100 | The Final Frontier         | The Architect        |

Each stage has its own floor, scenery, weather, lighting, robot paint job, enemy roster, hazards and music. Every level builds its arena from one of eight layouts (open arenas, corridors, multi-room battlefields, central arenas, obstacle fields, yards, crossroads and ring defenses), so no two levels play alike.

**Stage Select** lets you jump to any stage you've unlocked. These practice runs start with a random set of upgrades to match the stage and can't be submitted to the leaderboard.

**Endless mode** never ends. Enemies keep getting tougher and more numerous, robots from every stage mix together, hazards are random, and a random boss appears every 10 levels. Your best level, score, kills, time, bosses and damage are saved.

## Upgrades, weapons and abilities

- **Upgrades:** 200 numbered upgrades in 13 categories (survival, firepower, weapon handling, mobility, Medium Pulse, Super Nova, projectile mods, drones, combat effects, resources, weapon mods, legendary and experimental), plus a New Weapon card for each of the 19 weapons you can unlock and an evolution card for each of the 20 weapons. Cards come in five rarities. You're only offered upgrades that can affect your current equipment.
- **Weapons:** 20 weapons, from the starting Assault Rifle to the Experimental Particle Cannon. Switch between the weapons you've unlocked at any time.
- **Medium Pulse and Super Nova:** blue energy pickups charge the Medium Pulse, a blast around you. Purple energy charges the Super Nova, which hits most of the screen and hurts bosses badly.
- **Rank:** destroying robots earns experience. Each rank adds 2% damage and 3 max health.

## Leaderboard setup (Supabase)

The game has two online top-10 boards, one for Arcade and one for Endless. Players can view them from the main menu and submit a score after a game over or after beating the campaign. They use the same Supabase project as the arcade's other games.

To set them up, once:

1. Open the Supabase dashboard for the project.
2. Go to **SQL Editor**, click **New query**, paste all of `leaderboard.sql` and click **Run**.

That creates the `man_vs_machine_scores` table and the `submit_man_vs_machine_score` function. The script is safe to run again. Until it has been run, the leaderboard screens say "The leaderboard isn't set up yet."

The project URL and publishable key are in `js/leaderboard.js`. The publishable key is meant to be public: the rules in `leaderboard.sql` only let visitors read the boards and add scores through a function that rejects impossible values and slows down floods of submissions. Nobody can edit or delete scores from the website. `leaderboard.sql` ends with commented-out maintenance queries for removing entries or wiping a board.

## Custom music

The game has built-in procedural music for the menu, every stage, boss fights, Endless mode and the victory screen. To use your own music, drop files into `audio/` and list them in `audio/music-config.js`. You don't need to change any game code. See `audio/README.txt`.

## Publishing the game

The game is currently in the arcade's Coming Soon section. To publish it:

1. In `index.html`, change `<title>Coming Soon - Man VS Machines</title>` to `<title>Man VS Machines</title>`.
2. In `data/catalog.js`, change the entry's `title` to `"Man VS Machines"` and fill in `added` with the release date.
3. Run `node tools/check-catalog.mjs` from the repository root.

## Saving

Everything is saved in the browser's localStorage under `manVsMachines.save.v1`: settings, control preferences, campaign progress (highest stage and level), the in-progress campaign, Endless records and lifetime totals. Settings has a **Reset all progress** button. Your leaderboard name is remembered separately.

## Files

```text
games/man_vs_machine/
├── index.html              Page, overlays and script order
├── style.css               Menus, cards, HUD overlays, touch controls
├── manifest.json           Home-screen install settings
├── leaderboard.sql         Supabase setup for both boards
├── icon/                   Game icons
├── audio/
│   ├── README.txt          How to add your own music
│   └── music-config.js     Custom music file list (empty = built-in music)
├── data/
│   ├── weapons.js          The 20 weapons and their evolutions
│   ├── enemies.js          The 15 robot types
│   ├── stages.js           The 10 stages and the arena layout list
│   └── upgrades.js         Every upgrade card
└── js/
    ├── utilities.js        Math, seeded random numbers, pools, colors, projection
    ├── save.js             localStorage save data
    ├── audio.js            Sound effects, procedural music, custom music
    ├── input.js            Keyboard, mouse, gamepad and touch sticks
    ├── touch-layout.js     Touch button positions, sizes and the layout editor
    ├── collision.js        Spatial grid and tile collision
    ├── procedural-art.js   Floors, scenery, the soldier, guns, pickups, icons
    ├── art-robots.js       The 15 robot designs
    ├── art-bosses.js       The 10 boss designs
    ├── particles.js        Pooled particles
    ├── effects.js          Shake, flashes, shockwaves, lightning, telegraphs, weather
    ├── upgrades.js         Player stats, upgrade rolls, weapon stats
    ├── projectiles.js      Player and robot projectiles
    ├── weapons.js          Firing, reloads, bursts, beams, shot patterns
    ├── player.js           Movement, dodge, buffs, rank, abilities, drones
    ├── enemies.js          Robot AI state machines
    ├── bosses.js           Boss attacks and phases
    ├── levels.js           Arena generation, hazards, pathfinding, wave director
    ├── leaderboard.js      Supabase leaderboard client
    ├── ui.js               HUD, menus, upgrade cards, leaderboard screens
    ├── game.js             World update, damage, pickups, hazards, rendering
    └── main.js             Start-up, screen flow and the frame loop
```

## Adding content

- **A weapon:** add an entry to `data/weapons.js` with a `gun.style` drawn in `Art.gun` (js/procedural-art.js). Its New Weapon and evolution cards are created automatically.
- **An upgrade:** add a `U(...)` line to `data/upgrades.js`. Its effect changes the stats object, so add any new stat to `M.baseStats` in `js/upgrades.js` and use it where it matters.
- **A robot:** add stats to `data/enemies.js`, an AI function to `AI` in `js/enemies.js`, a drawing to `R_DRAW` in `js/art-robots.js`, then list it in a stage's `roster`.
- **A stage:** add an entry to `data/stages.js` with a palette, floor style, scenery kinds, hazards, roster and boss.

## Sound on iPhone and iPad

Sound starts on the first tap and plays even with the silent switch on (iOS 16.4 or later), like a video would. To silence it, use the game's own sound settings. After a call or a locked screen, it comes back on the next tap at the latest.

## TODO

- First boss, Titan inforcer, needs to attack more, make him able to shoot at me, not get stuck in the corners, and improve the art quality of him, he's boring being all white.
- Pulse attack can slowly regenerate over time.
- Update game credits
