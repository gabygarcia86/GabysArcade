# Now Loading...

*50 Games. 50 Ways to Wait.*

A collection of 50 mini-games about loading screens: progress bars, spinners, buffering
rings, installers, pop-ups and the dreaded 99%. Each game has its own rules, controls,
art style and generated music. Everything you see and hear is drawn and synthesized in
code. Two games (Download Dash and Spinning Potato) are 3D, using Three.js.

## Play locally

The game uses ES modules, so it has to be served over http rather than opened as a file.
From the repository root, run any static server, for example:

```bash
npx serve -l 8000 .
# or
python -m http.server 8000
```

Then Ctrl+click a link to open it:

- Arcade: <http://localhost:8000/>
- Now Loading: <http://localhost:8000/games/now_loading/>

The first time, open the arcade and enter through the Coming Soon card. Opening the game's
link directly sends you back to the arcade until you've entered the PIN. To publish the game, remove
`Coming Soon - ` from the `<title>` in `index.html` and from its entry in `data/catalog.js`.

Three.js loads from cdn.jsdelivr.net, so the two 3D games need an internet connection.
The rest of the game works offline once it has loaded.

The game opens on a splash screen. **Start Game** (or a tap, click or key press anywhere on
it) switches to full screen, turns a phone or tablet to landscape and starts the music, then
the menu opens. The button in the menu footer and in Settings toggles full screen afterwards.
The game is only played in landscape: where the browser can't turn the screen (iPhones and
iPads), a "Turn your device" screen covers the game while it's held upright, and a running
game pauses.

## Set up the leaderboard

Do this once:

1. Open the Supabase project's **SQL Editor** and choose **New query**.
2. Paste all of [`leaderboard.sql`](leaderboard.sql) and choose **Run**.
3. Open **Leaderboard** from the game's main menu. It should say there are no scores yet.

Scores are stored in the `now_loading_scores` table. The project URL and publishable key
are in `js/leaderboard.js`. The key is meant to be public, and the SQL limits visitors to
reading the boards and adding scores. Scores are calculated in the browser, so the SQL
rejects impossible values, but a determined cheat could still post a believable fake.
Delete entries with the commented queries at the bottom of the SQL file.

There are 53 boards, each showing the top 10:

| Board | What goes on it |
| --- | --- |
| Endless | Total score of an Endless run, submitted from its Game Over screen |
| Challenge | Total score of a 5-game Challenge run |
| Play All | Total score of a Play All run (finished or ended by Game Over) |
| Game 1 to 50 | A single mini-game's score, submitted from its results screen |

After submitting, the results screen shows the top 10 with your entry highlighted. The
main menu's **Leaderboard** button shows every board.

## Modes

| Mode | How it works |
| --- | --- |
| Play All | All 50 games in order with 5 lives. Failing a game costs a life; every 10 games cleared gives one back. Your progress is saved, so you can continue later. |
| Mini-Game Selection | Pick any game from the grid. Search, filter by category or completion, sort A–Z or by difficulty. |
| Random | One random game, then another, as long as you like. |
| Challenge | 5 random games at higher difficulty. Failing any one ends the run. |
| Endless | Random games forever with 3 lives. Every 3 wins the difficulty goes up. |

Every game goes intro → controls → 3-2-1 countdown → play → results (Replay, Next, Menu).
The pause menu has resume, restart, controls, volume and exit.

## Controls

Each game's intro shows its controls for the device you're using: mouse, keyboard or
touch. On phones and tablets, games that need them get on-screen controls (left/right
buttons, a d-pad, a joystick or action buttons) beside the play area, never on top of it.

Menus work with the keyboard: arrow keys move, Enter selects, Escape goes back.

## Scoring

Each result adds up the game's own score, a completion bonus, partial credit for
progress, a time bonus, an accuracy bonus and a perfect bonus (no mistakes), multiplied
by the game's difficulty and the run's level. Best scores, completions and statistics
are saved in the browser.

## Settings

Master, music and sound volume, mute, screen shake, reduced motion (also follows the
system setting), vibration, graphics quality (lowers the render resolution on slow
devices), on-screen touch controls, and whether to show the controls screen before each
game. Reset Progress clears saved scores and statistics.

## Custom music

All music is generated, and changes with the action (faster and busier as a game gets
harder). To use your own tracks or sound effects, see [`assets/audio/README.md`](assets/audio/README.md).

## Files

| Path | What it does |
| --- | --- |
| `index.html` | All the screens (splash, menu, game list, settings, statistics, credits, leaderboard, intro, play, pause, results) |
| `css/` | Styles: `main.css` (shared), `menu.css`, `gameplay.css` (HUD and touch controls), `responsive.css` |
| `js/main.js` | Boot, menu actions, full screen, settings, the animated menu background |
| `js/registry.js` | The list of 50 games: names, categories, difficulty, controls, colors, music style |
| `js/gameManager.js` | Modes, the game lifecycle, the main loop, results and runs |
| `js/uiManager.js` | Screen switching, the game grid, HUD, intro and results screens, leaderboard views |
| `js/miniGame.js` | The base class every mini-game extends |
| `js/minigames/*.js` | The 50 games, 5 per file by category, loaded only when needed. `secretGames.js` holds the secret game 51 |
| `js/inputManager.js` | Mouse, touch, keyboard and on-screen controls, all turned into the same events |
| `js/audioManager.js`, `js/audioConfig.js` | Synthesized sound effects, the generated music, custom audio |
| `js/saveManager.js`, `js/scoreManager.js` | Saves, statistics and score calculation |
| `js/keyboardView.js` | Keeps the text field visible while a phone's on-screen keyboard is open |
| `js/leaderboard.js`, `leaderboard.sql` | Online leaderboard |
| `js/transitionManager.js`, `js/particleSystem.js`, `js/draw.js`, `js/icons.js`, `js/messages.js` | Transitions, particles, drawing helpers, game icons and the jokes |

## Saved data

Everything is stored in the browser's localStorage:

| Key | Contents |
| --- | --- |
| `nowLoading.save` | Best scores, completions, statistics and a Play All run in progress |
| `nowLoading.settings` | Settings |
| `nowLoading.playerName` | The last name entered for the leaderboard |

## The 50 games

| # | Game | Category |
| --- | --- | --- |
| 1–5 | 99% Forever, Bar Balancer, Progress Panic, Loading Bar Jumper, Fake Progress | Progress Bar |
| 6–10 | Spinner Survivor, Spin Cycle, Spinner Smash, Spinning Circus, Spin the Download | Spinner |
| 11–15 | Dot Catcher, Dot Domino, Dot Escape, Dot Detective, Dot Storm | Animated Dots |
| 16–20 | Download Dash (3D), Installation Disaster, Disk Space Panic, Download Defender, Update or Else | Download & Install |
| 21–25 | Buffering Bounce, Glitch Hunter, Pixel Repair, Connection Lost, Glitch World | Glitch & Buffering |
| 26–30 | WiFi Warrior, Ping Pong, Server Overload, Packet Racer, Router Reset | Network |
| 31–35 | Please Wait, Loading Forever, Spinning Potato (3D), Download a Bear, The Loading Screen Escaped | Silly Loading |
| 36–40 | Perfect Timing, Loading Rhythm, Click the Spinner, Buffer Blitz, Quick Connect | Reaction |
| 41–45 | Loading Logic, Data Sorter, Memory Buffer, File Transfer, Repair the Bar | Puzzle |
| 46–50 | The 100% Boss, The Spinner King, Final Download, Loading Screen Simulator, The Endless Loading Screen | Boss |

### Secret game 51: Loading

When all 50 games are marked done, a 51st card, **#51 Loading**, appears at the end of
**Mini-Games**. The player gets a hint the moment they finish their 50th game. It's a plain,
generic loading screen: a spinner, "Loading...", a bar and a percentage. Nothing happens and
there's nothing to do. It takes exactly 5 minutes on the real clock (pausing or switching tabs
stops it), and then a screen says **"Thanks for playing?"**.

Its **🎁 Your prize** button opens the prize screen:

- **Golden loading bars.** The arcade's own bars turn shiny gold: the bar in the top bar
  during every game, the boot bar, the run and statistics bars, and game 51's own bar. A small
  gold spinner appears next to the menu logo. Bars drawn inside the mini-games keep their colors,
  because many of them use color as a warning. Players can switch it off in **Settings →
  Golden loading bars**, which only appears once it's unlocked. Reset progress takes it away.
- **A thank-you note from the creator**, which can be read again at the bottom of **Credits**.
  Edit its text in `CREATOR_NOTE` in `js/messages.js`.

### Logo easter egg

Click or tap the **NOW LOADING** logo on the main menu: the letters bounce and dance, it
farts, and little green stink clouds puff out from under it. The code is in `js/easterEgg.js`,
the animations are under "logo easter egg" in `css/menu.css`, and the sound is generated by
`fart()` in `js/audioManager.js`. To use your own recording, set `fart` in the `sfx` section
of `js/audioConfig.js`.

### More about game 51

Game 51 doesn't count toward the 50 completed, has no score or leaderboard, and is never picked by
Play All, Random, Challenge or Endless. Its code is in `js/minigames/secretGames.js`. The length
is `LOADING_SECONDS` at the top of that file, and its entry is `SECRET_GAME` in `js/registry.js`.

## Sound on iPhone and iPad

Sound starts on the first tap and plays even with the silent switch on (iOS 16.4 or later), like a video would. To silence it, use the game's own sound settings. After a call or a locked screen, it comes back on the next tap at the latest.

## TODO
