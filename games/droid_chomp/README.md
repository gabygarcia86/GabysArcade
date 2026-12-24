# Droid-Chomp

A maze-chase arcade game. Pick a droid, collect every gear in the maze and dodge four evil droids across ten worlds, from Tatooine to Exegol. Clear a level and everyone stops to dance, enemies included. Clear all ten and it starts again, faster.

Built with HTML5 Canvas 2D, the Web Audio API and vanilla JavaScript. There are no libraries, no build step and no downloaded assets: every droid, planet, effect, sound and tune is generated in code, apart from the site icons in `icon/`. The menus use the arcade's Oxanium font when it's available.

This is a free, non-commercial fan project. Star Wars and its names and characters belong to Lucasfilm Ltd. and The Walt Disney Company, and the maze-chase idea comes from Pac-Man by Bandai Namco. This game isn't affiliated with or endorsed by any of them. All the music and sound is original.

## Contents

- [Run it](#run-it)
- [Controls](#controls)
- [How to play](#how-to-play)
- [The droids](#the-droids)
- [The ten levels](#the-ten-levels)
- [Difficulty](#difficulty)
- [Leaderboard](#leaderboard)
- [Change the game](#change-the-game)
- [Saved data](#saved-data)
- [Publish it](#publish-it)
- [Code map](#code-map)

## Run it

The game uses plain scripts, not ES modules, so it runs from a web server or by opening `index.html` directly.

**If the game is ever moved back to Coming Soon**, `coming-soon-guard.js` sends visitors without a pass back to the arcade, and that includes double-clicking `index.html`. To test it, start a server from the root of the GabysArcade repository:

```bash
python -m http.server 8000
```

Then open <http://localhost:8000/>, select the game in the Coming Soon section, and enter the PIN.

## Controls

| Action             | Keyboard           | Touch                               |
| ------------------ | ------------------ | ----------------------------------- |
| Move               | Arrow keys or WASD | Direction pad, or swipe on the maze |
| EMP                | Space or E         | Lightning button by the pad or HUD  |
| Pause              | Esc                | Pause button                        |
| Start or confirm   | Enter              | Tap the button                      |
| Back out of a menu | Esc                | Back button                         |

Menus also work with the arrow keys. On the main menu, tap or click any droid under the logo and it does one of ten silly tricks, a few of them fart jokes. The pad appears automatically on touch screens, and Options can force it on or off. The game fits portrait and landscape. In landscape, Options can put the pad on the left or the right (the default). The EMP button goes with the pad. In landscape it sits on the opposite side, for the other thumb. In portrait it stands beside the pad, and Options puts it at the pad's top left or top right (the default). On short screens, the score column takes the other side.

On phones and tablets, Play Game and Restart switch to full screen where the browser allows it. iPhone browsers don't, so the game runs in the normal window there.

Movement is grid-based, and a direction press is buffered for half a second. Press early and your droid takes the next turn that way.

## How to play

Collect every gear to clear the level. Enemies hunt you the whole time, and one touch costs a life. Power cells turn the tables for about 8 seconds: enemies turn blue, slow down and can be defeated. Blue enemies flash white just before the effect ends. Tunnels at the maze edges wrap to the other side and slow enemies down, but Exegol has none.

| Item                    | Points               |
| ----------------------- | -------------------- |
| Gear                    | 10                   |
| Power cell              | 50                   |
| Enemies on one cell     | 200, 400, 800, 1,600 |
| Level complete          | 1,000                |
| All ten levels          | 5,000                |

Leftover power cells don't block a level from ending. Only gears count.

The EMP freezes every enemy on the board for 6 seconds. Frozen enemies can't hurt you, and they flicker just before they wake up. A frozen enemy that is also blue can still be defeated. You start each game with one EMP and earn another every 7,500 points. The lightning button's badge shows how many you have.

## The droids

**Playable:** R2-D2, C-3PO, BB-8, K-2SO, Chopper, BD-1 and IG-11. The B1 Battle Droid unlocks when you clear Level 5, and stays unlocked. All eight play exactly the same, and each has its own animations, dance and voice. Until a player picks the B1, two of them appear as backup dancers.

**Enemies:**

| Enemy                | Behavior                                                   |
| -------------------- | ---------------------------------------------------------- |
| Imperial Probe Droid | Hunts you directly                                         |
| Droideka             | Aims four tiles ahead of you                               |
| KX Security Droid    | Patrols the corners, then breaks off for bursts of pursuit |
| IG Assassin Droid    | Mixes random turns with pincers set up off the Probe Droid |

## The ten levels

| #   | World      | Maze idea                                                     |
| --- | ---------- | ------------------------------------------------------------- |
| 1   | Tatooine   | Classic layout with wide side blocks                          |
| 2   | Death Star | Concentric rings                                              |
| 3   | Hoth       | Long ice trenches, two tunnels                                |
| 4   | Endor      | Winding trails, house at the top                              |
| 5   | Cloud City | Stair-step corridors, you start at the bottom                 |
| 6   | Mustafar   | Long factory lines, you start at the top and the house is low |
| 7   | Geonosis   | Corner rooms and two long tunnel rows                         |
| 8   | Coruscant  | City blocks with three tunnels                                |
| 9   | Kamino     | Serpentine lab corridors                                      |
| 10  | Exegol     | A symmetrical rune with no tunnels                            |

After Level 10 comes the galaxy celebration, then Level 1 again on the next cycle.

## Difficulty

Options has three settings, which apply from the next new game.

| Setting     | Lives | Enemy speed  | Power time    |
| ----------- | ----- | ------------ | ------------- |
| Cadet       | 5     | 78% of yours | 10 s          |
| Pilot       | 3     | 82% of yours | 8 s           |
| Jedi Master | 3     | 90% of yours | 6 s           |

Each level and each cycle then adds speed for both sides, makes enemies react faster and chase harder, and shortens power cells. Power cells never drop below 3 seconds, and enemies never go above 97% of your speed, so the game gets very hard but stays beatable at any cycle. All these numbers are at the top of `js/LevelManager.js`.

## Leaderboard

The online leaderboard uses the arcade's Supabase project, with its own `droid_chomp_scores` table.

**Set it up once:** in the Supabase dashboard, open **SQL Editor → New query**, paste in all of `leaderboard.sql`, and click **Run**. Until then, the leaderboard says it's unavailable and submitting a score fails, but the rest of the game works normally.

- Open it with **Leaderboard** on the main menu or the Game Over screen.
- Cadet, Pilot and Jedi Master each have their own top 10. A run goes on the board for the difficulty it was started on.
- After a game over, enter a name and select **Submit Score**. Each run can be submitted once, and a score of 0 can't be submitted. Your name is remembered for next time.
- `leaderboard.sql` also has commented-out examples for removing an entry or wiping the boards.

Scores are checked for a valid format, but they're sent from the player's browser, so a determined cheater could still post a fake one. Delete those by hand.

**Your Best Scores** on the main menu is separate. It's the top five from this browser only.

## Change the game

**Edit or redraw a maze:** open `js/LevelData.js`. The comment at the top explains the symbols. Each maze is the left half of the board, and the game mirrors it. Then run the checker from the repository root:

```bash
node games/droid_chomp/tools/check-mazes.mjs
```

It reports dead ends, open rooms, unreachable tiles, the wrong number of power cells, unfair enemy starts and mazes that are too similar. All ten mazes pass it.

**Adjust difficulty:** `js/LevelManager.js`.

**Change points:** `js/ScoreManager.js`.

**Change a planet's colors, props or weather:** the `THEMES` table in `js/ThemeArt.js`.

**Change a dance:** the `DANCES` table in `js/AnimationManager.js`.

**Change the menu gags:** `js/MenuGags.js`. `GAGS` holds the 24 tricks, `LISTS` gives each droid its ten, and `SAY` holds each droid's own speech-bubble lines.

**Change the music:** the song tables at the top of `js/AudioManager.js`. Melodies are written as scale degrees.

## Saved data

Everything lives in one localStorage record, `droidChomp.save.v1`: the top five scores, the high score, your chosen droid, the B1 unlock, your leaderboard name and your options. Online scores are stored in Supabase. If storage is blocked the game still runs, but it won't remember anything.

## Publish it

The game is released and public. To move it back to Coming Soon, see [Move a game from Coming Soon to the public library](../../README.md#move-a-game-from-coming-soon-to-the-public-library) and reverse it: put `Coming Soon` back in the `<title>` in `index.html` and in `title` in `data/catalog.js`, keep the guard line, and run `node tools/check-catalog.mjs`.

## Code map

```text
games/droid_chomp/
├── index.html              Page and script order
├── css/style.css           Menus, HUD and touch pad
├── leaderboard.sql         Supabase setup for the online leaderboard
├── tools/check-mazes.mjs   Validates all ten mazes
└── js/
    ├── utils.js            Shared namespace, helpers and SaveData
    ├── LevelData.js        ★ The ten mazes and enemy starts
    ├── Maze.js             Maze: walls, items and distance fields
    ├── Actor.js            Grid movement shared by every character
    ├── Player.js           Player and buffered turns
    ├── EnemyAI.js          Scatter and chase waves, the four personalities
    ├── Enemy.js            Enemy state machine
    ├── CollisionManager.js Touches and collecting
    ├── LevelManager.js     ★ Level, cycle and all difficulty numbers
    ├── ScoreManager.js     Score, lives and the high-score table
    ├── Leaderboard.js      Reads and submits online scores
    ├── AudioManager.js     Sound effects, droid voices and the music sequencer
    ├── InputManager.js     Keyboard, touch pad and swipes
    ├── DroidArt.js         All twelve droids, and the baked Sprites cache
    ├── ThemeArt.js         The ten planets
    ├── AnimationManager.js Particles, popups, idles and dances
    ├── MenuGags.js         The silly tricks the menu droids do when tapped
    ├── GameRenderer.js     Draws each frame
    ├── UIManager.js        Screens, HUD and banners
    ├── GameManager.js      Main loop and game flow
    └── main.js             Starts the game
```

## Sound on iPhone and iPad

Sound starts on the first tap and plays even with the silent switch on (iOS 16.4 or later), like a video would. To silence it, use the game's own sound settings. After a call or a locked screen, it comes back on the next tap at the latest.

## TODO
