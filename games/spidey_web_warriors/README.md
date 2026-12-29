# Spidey : Web Warriors

A 2D side-scrolling superhero action platformer. Spidey swings, crawls and fights across 20 levels of New York City to uncover a conspiracy of stolen technology and stop the Sinister Six. Eight buddy heroes join him along the way.

Everything is drawn in code with HTML5 Canvas (Spidey and his 20 suits, buddies, enemies, bosses, backgrounds, effects and menus), and all music and sound effects are synthesized with the Web Audio API. There's no build step and no external library.

> A non-commercial fan game. Spider-Man, his allies and his villains are trademarks of Marvel. The story, dialogue, level designs and artwork are original.

## Features

- **20 story levels** with their own environments, parallax backgrounds, hazards, enemy rosters, comic-book intros and endings.
- **Web swinging** with rope physics: build momentum, reel the line in and out, launch, and chain swings without touching the ground.
- **Combat**: three-hit combos, launchers, aerial and dive kicks, web shooter (with aim assist), web finishers on webbed enemies, dodges with perfect-dodge slow motion, and four Spider Power specials.
- **8 buddies** who fight on their own with unique abilities and team-up attacks: Daredevil, Human Torch, The Punisher, Black Cat, Deadpool, Miles Morales, Ghost-Spider and Agent Venom.
- **29 boss fights**: 20 mid-level sub-bosses and 9 major bosses, each with phases, telegraphed attacks and its own counter. The final fight against Doctor Octopus ends with his giant Octo-Mech.
- **20 suits**, one unlocked by each level, plus 10 accessories and 10 victory poses won with Spider symbols. All cosmetic.
- **RPG progression**: XP and levels up to 30, and 10 upgradeable stats.
- **Collectibles**: web tokens, 3 hidden Spider symbols per level (in secret rooms, hidden passages and high swing routes), prizes, an art gallery and a collection tracker.
- **22 achievements**, star ratings, best scores and an online top-10 leaderboard.
- Keyboard (rebindable), gamepad and touch controls. The touch layout editor lets you drag every button and resize them one by one.
- Autosave, full screen, volume, graphics quality, camera sensitivity, screen shake and vibration settings.
- **Main menu easter eggs**: click (or tap) Spidey and he drops to the street for one of 20 silly antics, some of them fart jokes. A random buddy hangs out on the sidewalk with their own bag of antics. It's a different buddy each time the game loads.

## Play locally

From the repository root:

```bash
python -m http.server 8000
```

Open <http://localhost:8000/> and enter through the Coming Soon card. While the game is Coming Soon, opening its URL directly sends you back to the arcade until you've entered the PIN.

The game uses plain scripts rather than ES modules, so opening `index.html` straight from disk also works once the Coming Soon guard has let you through. The leaderboard and custom audio need http(s).

The game opens on a splash screen. **Start Game** (or a tap, click or key press anywhere on it) goes full screen, turns a phone or tablet to landscape and starts the music, then the main menu opens. The game is only played in landscape: where the browser can't turn the screen (iPhones and iPads), a "Turn your device" screen covers the game while it's held upright, and a level pauses. You can leave and re-enter full screen in **Options → Display**.

## Publish on GitHub Pages

The game is a folder of static files with relative paths, so it publishes with the rest of the arcade:

1. Commit and push to `main`.
2. In the repository on GitHub, **Settings → Pages** should show **Deploy from a branch** with `main` and `/ (root)`.
3. After a minute or two the game is live at `https://<user>.github.io/GabysArcade/games/spidey_web_warriors/`.

To make it public, remove `Coming Soon - ` from the `<title>` in `index.html` and from the catalog `title` in `data/catalog.js`.

To host it on its own, copy this folder into any repository with Pages turned on. The only paths outside the folder are the shared font (`../../assets/fonts/`) and the Coming Soon guard script. If they're missing, the game falls back to system fonts and skips the guard.

## Set up the leaderboard

Do this once:

1. Open your Supabase project's **SQL Editor** and choose **New query**.
2. Paste all of [`leaderboard.sql`](leaderboard.sql) and choose **Run**.
3. Open **Leaderboard** from the game's main menu. It should say there are no scores yet.

Scores go in the `spidey_web_warriors_scores` table. The project URL and publishable key are in `js/leaderboard.js`. The key is meant to be public: the SQL only lets visitors read the board, and new scores can only arrive through the `submit_spidey_web_warriors_score` database function, which checks every value and rate-limits submissions.

A **campaign score** is the best score from each level (capped at 150,000 per level). Players submit it from the **Game Over** screen, where the points from the run that just ended are added, or after beating the final level. A game-over score that wasn't submitted is kept and can be sent later from the Leaderboard screen. To delete entries, use the commented queries at the bottom of the SQL file.

## Controls

| Action | Keyboard | Touch | Gamepad |
| --- | --- | --- | --- |
| Move | A / D or ← → (hold to run) | Joystick | Left stick / D-pad |
| Up, climb, aim web up | W or ↑ | Joystick up | Up |
| Down, drop through ledges, climb down | S or ↓ | Joystick down | Down |
| Jump (press again in the air to double jump) | Space | JUMP | A |
| Basic attack | J | ATK | X |
| Web shooter | K | WEB | Y |
| Web swing (hold) | L | SWING | RB / RT |
| Dodge | Shift | DODGE | B |
| Interact | E | USE (appears when something's near) | Right stick click |
| Spider Power special | Q | SPC | LB |
| Team-up attack | R | TEAM (buddy levels) | LT |
| Pause | Esc or P | ❚❚ button | Start |
| Character information | Tab | Pause → Character Info | Back |

Keys can be rebound in **Options → Controls**. Touch buttons can be resized, made more transparent, and dragged anywhere in **Options → Touch → Edit touch layout**.

## How to play

- **Web swinging:** jump, then hold **Swing** near the glowing anchor ring. Hold left/right to pump, Up/Down to reel the line in and out, and let go (or press Jump) to launch. Grab the next anchor before you land to keep going.
- **Wall crawling:** jump at a building and hold toward it. Climb with Up/Down, and press Jump to leap off.
- **Combat:** Attack for a three-hit combo. Hold Up + Attack for a launcher, Attack in the air for a flying kick, or Down + Attack in the air for a dive kick. Webs slow enemies and eventually wrap them up. Attack a webbed enemy for a big **Web Finisher**. Shields block from the front, so web them or hit them from behind.
- **Dodge** at the last moment for a **Perfect Dodge**: time slows and Spider Power fills.
- **Web energy** (blue bar) recharges over time. Each web shot uses some.
- **Spider Power** (pink bar) fills from hits, defeats, finishers and perfect dodges. When it's full, press **Special**: on the ground it's a Web Nova, ground + Down sets a Web Trap, in the air it's a Spinning Web Storm, and air + Down is an Aerial Web Combo.
- **Team Energy** (gold bar, buddy levels) fills as you and your buddy fight. When it's full, press **Team-Up** for your buddy's unique team attack.
- **Bosses** each have a weakness. Read the tip that appears when the fight starts: make Rhino crash into walls, web Vulture and Green Goblin out of the sky, soak Sandman with water valves, drain Electro with lightning rods, shock Venom with sonic emitters, pin Doctor Octopus's arms with webs, and so on.
- Each level hides **3 Spider symbols**: high above swing routes, behind cracked walls (smash them), inside hidden passages (walk into the wall), and on rooftops. Finding all three wins a prize.
- You have 3 lives per level. Losing all your health sends you back to the last checkpoint flag.

## Progression

- Clearing a level unlocks the next level and a new suit (levels 1-19 unlock suits 2-20), awards XP, and always gives at least one level-up the first time.
- Each level-up gives 2 upgrade points. Upgrades cost 1-5 points per rank (5 ranks per stat). You can refund all points from the Upgrades screen.
- Stars: 1 for clearing, +1 for 70% of the web tokens, +1 for a perfect run (never losing all your health) or finding all three Spider symbols.

## Project structure

```text
spidey_web_warriors/
├── index.html               Page, touch controls, script order
├── manifest.json            Full-screen, landscape install settings
├── leaderboard.sql          Supabase setup for the top 10
├── README.md
├── audio/README.txt         How to add your own music and sound effects
├── icon/                    Favicons and the arcade card image
├── css/style.css            Comic-book UI, menus, touch controls
└── js/
    ├── engine.js            Namespace, helpers, object pools, fixed-step loop
    ├── saveSystem.js        LocalStorage save with safe defaults
    ├── audio.js             Synthesized music and sound, custom file support
    ├── input.js             Keyboard and gamepad actions
    ├── mobileControls.js    Joystick, buttons and the drag/resize layout editor
    ├── controlCustomization.js  Key rebinding rules, touch layout save/reset
    ├── renderer.js          Drawing helpers, the character rig and poses
    ├── effects.js           Particles, comic words, shake, slow motion
    ├── camera.js            Follow camera, arena lock
    ├── collision.js         Rectangle tests and a spatial grid
    ├── physics.js           Gravity, platforms, moving/crumbling/phasing solids
    ├── outfitCustomization.js  20 suits, accessories, victory poses
    ├── progression.js       XP, levels, upgrades, level rewards
    ├── combat.js            Damage, combos, meters, projectiles
    ├── webSwinging.js       Anchor choice and rope physics
    ├── spiderAbilities.js   Web shooter, finishers, specials, team-up trigger
    ├── spiderMan.js         Spidey's movement, attacks and animation
    ├── buddyCharacters.js   The 8 buddies, their AI, abilities and team-ups
    ├── enemies.js           Enemy archetypes and types
    ├── bosses.js            Boss framework and the major bosses
    ├── subBosses.js         The 20 sub-bosses
    ├── backgrounds.js       Themes, parallax layers, level art
    ├── levels.js            The 20 levels and the section builder
    ├── collectibles.js      Tokens, Spider symbols, pickups, checkpoints
    ├── story.js             Story script and the comic panel player
    ├── achievements.js      Achievement list and checks
    ├── leaderboard.js       Supabase REST client
    ├── game.js              The level world: triggers, hazards, scoring
    ├── ui.js                HUD and toasts
    ├── menus.js             Every menu screen
    └── main.js              App flow, full screen, menu art
```

## Save data

Progress saves automatically in the browser (localStorage key `spideyWebWarriors.save.v1`) after each level, outfit unlock, Spider symbol, upgrade and settings change. It includes story progress, unlocked and cleared levels, suits, accessories, XP and upgrades, tokens, symbols, best scores and stars, achievements, settings and custom control layouts.

If the save is missing or damaged, the game starts fresh, keeping any valid values it can read. **Options → Data** deletes everything, after a confirmation. Starting a **New Game** over an existing campaign also asks first, and keeps achievements and settings.

## Add your own music and sound effects

See [`audio/README.txt`](audio/README.txt). In short: put MP3, OGG or WAV files in the `audio` folder and list them in `SW.AUDIO_FILES` at the top of `js/audio.js`. Anything you don't replace keeps its built-in sound, and the game runs fine with an empty audio folder.

## Troubleshooting

| Problem | Fix |
| --- | --- |
| Opening the game URL sends you back to the arcade | It's Coming Soon. Enter through the arcade's Coming Soon card and the PIN, or publish it |
| No sound | Click or tap once (browsers block audio until you interact), and check the volumes in Options |
| Custom audio doesn't play | Serve the game over http(s), check the file path and capital letters, and look in the browser console for a note |
| Leaderboard says it isn't set up | Run `leaderboard.sql` in the Supabase SQL Editor |
| Leaderboard says a score wasn't accepted | Names must be 1-16 characters, and the same name can only submit once every 30 seconds |
| Not full screen | Browsers need a tap or key press first. Use Options → Display → Enter full screen. iPhone Safari doesn't support full screen for web pages; use Add to Home Screen instead |
| Touch controls missing on a tablet with a keyboard | Turn on Options → Touch → Always show touch controls |
| Slow on an older device | Set Options → Display → Graphics quality to Medium or Low |
| Progress lost | Saves live in this browser only. Private windows and clearing site data erase them |

## Sound on iPhone and iPad

Sound starts on the first tap and plays even with the silent switch on (iOS 16.4 or later), like a video would. To silence it, use the game's own sound settings. After a call or a locked screen, it comes back on the next tap at the latest.

## TODO

- Fix walk cycle, looks like he's walking backwards
- Fix the spider logo design on all the character except the default, it looks like the spider is falling off and not masked to his chest
- Punisher fix art for his gun
- Increase hit distance for basic attack
- Improve animation of special attack, have him shoot webs in all directions
- Make sure the camera follows the character. Also dont lock the camera during boss fights cause then the player can get behind the controls. Also when boss fight start, theres like a jump and the player and camera moves, get rid of that
- Ask where its used first, then Remove Use button, and where ever use is used for, just have the basic attack button work.
- For the boss Vulture, his nose looks wierd
- For the boss Tombstone, his nose looks wierd
- Its to easy at first to spam the web shoot ability, when they shoot have it drain more when you use it.
- For vicotry poses, the Hands on Hips doesn't quiet look correct
- For vicotry poses, the back flip animation looks wierd
- For hydro man, improve the art for his water wave attack that shot on the floor
- For tombstone, improve the art for his rock push wave attack that shot on the floor
