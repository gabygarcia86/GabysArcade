# Super Mario Shuffle

A strategic card battle for one or two players. Each round both players secretly play 2 cards face down at three locations, then reveal them one at a time. On Reveal abilities steal, blast, stack coins and power up characters. After 6 rounds, whoever wins 2 of the 3 locations wins the match.

- **Play vs Computer** with Easy, Medium or Hard opponents. Runs entirely in the browser, offline.
- **Multiplayer** online with a 4-digit room code. The server runs on Supabase.
- Works on desktop, tablets and phones, in portrait or landscape. Goes full screen on the first tap.

It's a static site like the rest of the arcade. **GitHub Pages hosts the game files. Supabase only runs the multiplayer server** (database, sign-in and one Edge Function). Single player needs no Supabase at all.

## Contents

- [Run it on your computer](#run-it-on-your-computer)
- [Set up Supabase for multiplayer](#set-up-supabase-for-multiplayer)
- [Publish](#publish)
- [How multiplayer works](#how-multiplayer-works)
- [Project structure](#project-structure)
- [Cards and artwork](#cards-and-artwork)
- [Rules as implemented](#rules-as-implemented)
- [Tests](#tests)
- [Audio](#audio)
- [Troubleshooting](#troubleshooting)

## Run it on your computer

The game uses ES modules and loads its card data with `fetch`, so it needs a web server. Double-clicking `index.html` won't work. From the **repository root**:

```bash
python -m http.server 8000
```

Then open <http://localhost:8000/>.

The game is in Coming Soon, so its page sends direct visitors back to the arcade. To open it, click its card in the **Coming Soon** section of the arcade home page and enter the PIN. That browser can then open `games/super_mario_shuffle/` directly for 12 hours.

## Set up Supabase for multiplayer

Your project: **rhlwushiprnnivtksvlu** (`https://rhlwushiprnnivtksvlu.supabase.co`). The project URL and publishable key are already in [js/supabase.js](js/supabase.js). The publishable key is meant to be public, so it's safe in the browser. **Never** put the service-role key or any secret key in the game files.

> Note: the value you sent as the "project API URL" (`sb_publishable_…`) is the project's **publishable key**. The project URL is `https://rhlwushiprnnivtksvlu.supabase.co`. Both are set correctly in the code.

You need to do four things in the [Supabase dashboard](https://supabase.com/dashboard/project/rhlwushiprnnivtksvlu). It takes about ten minutes.

### Step 1: Turn on anonymous sign-ins

Players don't make accounts. Each browser signs in anonymously, and that session is how the server knows who's who, including when someone reconnects.

1. Open **Authentication** in the left sidebar.
2. Go to **Sign In / Providers** (on some dashboards it's **Providers** or **Settings**).
3. Turn on **Allow anonymous sign-ins**.
4. Click **Save**.

Supabase limits anonymous sign-ins to 30 per hour per IP address by default (**Authentication → Rate Limits**). That's plenty for friends playing. Raise it if a whole classroom on one network will play at once.

### Step 2: Create the database tables

1. Open **SQL Editor** in the left sidebar.
2. Click **New query**.
3. Open [supabase/schema.sql](supabase/schema.sql), copy **all** of it, and paste it into the editor.
4. Click **Run**. You should see "Success. No rows returned".

This creates:

| Table | What it holds | Can browsers read it? |
| --- | --- | --- |
| `game_rooms` | One row per room: hashed code, players, status, round, and the full secret match state | No |
| `game_players` | Each seat in a room, with connection heartbeat | Only your own row |
| `game_actions` | Every action taken, for validation and history | No |
| `game_views` | Each player's redacted copy of the match (no opponent hand, no face-down identities, no deck order) | Only your own row |
| `game_join_attempts` | Join attempts, for rate limiting code guessing | No |

It also adds constraints and triggers so the database itself refuses bad data, plus Row Level Security on every table, the `sms_commit` function the server uses to save moves in one transaction, the `sms_heartbeat` function browsers use to say they're still connected, and Realtime settings. It's safe to run again later. It skips anything that already exists and updates the functions.

To check: open **Table Editor**. You should see the five `game_` tables.

### Step 3: Deploy the Edge Function

The Edge Function is the game server. It creates and joins rooms and validates every move with the same rules engine the browser uses.

**Deploy from the dashboard (easiest):**

1. Open **Edge Functions** in the left sidebar.
2. Click **Deploy a new function** and choose **Via Editor**.
3. Name it exactly **`super-mario-shuffle`**. The game calls it by this name.
4. Delete the example code in the editor.
5. Open [supabase/functions/super-mario-shuffle/index.ts](supabase/functions/super-mario-shuffle/index.ts), copy all of it, and paste it in.
6. Click **Deploy function**.
7. Open the function's **Details** (or **Settings**) tab and turn **off** **Enforce JWT verification** (it may say "Verify JWT with legacy secret"). Save.

Why step 7: the function checks each player's sign-in itself with `supabase.auth.getUser()`, which works whichever kind of JWT keys your project uses. The built-in check only understands the older keys, and on projects using the new signing keys it rejects every player.

`index.ts` is generated. It bundles the rules engine, the server code and the card data into one file so it can be pasted. If you change any rule or card, see [Changing rules or cards](#changing-rules-or-cards).

**Or deploy with the CLI:** from `games/super_mario_shuffle/`:

```bash
npx supabase login
npx supabase functions deploy super-mario-shuffle --project-ref rhlwushiprnnivtksvlu --no-verify-jwt
```

### Step 4 (optional): Set a room-code secret

Room codes are stored only as HMAC-SHA-256 hashes. By default the function uses the project's service-role key as the hashing key, so this step is optional. To use a dedicated key:

1. Open **Edge Functions → Secrets** (or **Project Settings → Edge Functions**).
2. Add a secret named `SMS_ROOM_CODE_SECRET` with a long random value (any 40 or more random characters).

Changing it later only affects rooms that are open at that moment.

### Check that it works

1. Open the game in two separate browsers, or one normal window and one private window. Each window is a different player.
2. In the first, choose **Multiplayer**, type a name and choose **Host Game**. A 4-digit code appears.
3. In the second, choose **Multiplayer → Join Game** and enter the code. The host sees **PLAYER 2 CONNECTED**.
4. The host clicks **Start Game**. Both see a 3-2-1 countdown and the same three locations.

If something doesn't work, the message on screen says which step to look at. See [Troubleshooting](#troubleshooting).

### Optional: automatic cleanup

Finished rooms stay in the database. To delete rooms older than 7 days automatically:

1. Open **Database → Extensions** and enable **pg_cron**.
2. In **SQL Editor**, run:

   ```sql
   select cron.schedule('sms-cleanup', '0 4 * * *', 'select public.sms_cleanup()');
   ```

You can also run `select public.sms_cleanup();` by hand any time.

### Changing rules or cards

The browser and the server must run the same rules. After editing anything in `js/cardManager.js`, `js/deckManager.js`, `js/locationManager.js`, `js/gameRules.js`, `data/cards.json` or `data/locations.json`:

```bash
cd games/super_mario_shuffle
node tools/build-edge.mjs
node --test tests/*.test.mjs
```

Then redeploy the function (Step 3) with the new `index.ts`. Until you do, online matches keep the old rules.

## Publish

Same as every arcade game: commit and push. GitHub Pages serves the files. The Supabase setup above is the only extra step, and only multiplayer needs it.

To move the game out of Coming Soon, remove `Coming Soon - ` from the `<title>` in [index.html](index.html) and from `title` in `data/catalog.js`, then run `node tools/check-catalog.mjs`. See the repository README for details.

## How multiplayer works

```text
 Browser (player 1)                       Supabase                           Browser (player 2)
 ──────────────────                       ────────                           ──────────────────
 anonymous sign-in ───────────────────▶  Auth                    ◀────────── anonymous sign-in
 "reveal card X" ──── Edge Function ──▶  rules.apply(full state)
                                          │  invalid → error, nothing saved
                                          ▼  valid →
                                          sms_commit(): one transaction
                                            • version check (no lost updates)
                                            • log action (dedupe by id)
                                            • save full state (secret)
                                            • write each player's redacted view
 own view row  ◀── Realtime / polling ──  game_views (RLS: own row only) ──▶ own view row
 opponent online? ◀── private presence channel "sms-room:<id>" ──▶
```

- **Server-authoritative.** Browsers send intentions ("play this card here"). The server runs the rules on the full secret state and rejects anything illegal: wrong phase, wrong player, too many cards, cards not in your hand, duplicate reveals. Coin Power is always computed on the server and never trusted from a browser.
- **Hidden information stays hidden.** The opponent's hand, face-down cards and deck order never leave the server. Each player's view row is redacted, and Row Level Security means you can only read your own.
- **Simultaneous actions are safe.** Every save checks the version it read. If both players act at the same instant, one save retries on top of the other, so nothing is lost or overwritten.
- **Retries are safe.** Each action carries an id. If a response is lost and the browser retries, the server recognizes it and doesn't apply it twice.
- **Reconnecting.** The anonymous session is saved in the browser. If the connection drops, the game keeps polling and catches up when it's back. If the tab is closed, **Rejoin Online Match** appears on the menu and brings you back to the same seat with your hand intact. If Realtime is unavailable, the game polls every 2.5 seconds instead.
- **Leaving.** Leaving an active match forfeits it. If the opponent disconnects, a **Claim Win** button appears after 75 seconds.
- **Rate limiting.** 10 wrong codes in 10 minutes, from one player or one network, blocks joining for a while. Hosting is limited to 8 rooms per 10 minutes.

Room errors shown to players: invalid code, no room uses that code, room full, room expired (waiting rooms close after 30 minutes), match already started, host closed the room, player disconnected, and reconnection failed.

## Project structure

```text
super_mario_shuffle/
├── index.html                 Page shell, SVG icon set, screen containers
├── manifest.json              Install-as-app metadata (full screen)
├── css/
│   ├── styles.css             Layout, components, board, responsive rules
│   └── animations.css         Keyframes (flip, stack, burst, banners…)
├── js/
│   ├── main.js                Boot: data, preload, tap to start, full screen
│   ├── cardManager.js         Card database helpers            ┐
│   ├── deckManager.js         Decks, shuffling, drawing        │ shared with the
│   ├── locationManager.js     Location effects                 │ Edge Function
│   ├── gameRules.js           State machine, abilities, Coin   │
│   │                          Power, combos, scoring, views    ┘
│   ├── aiManager.js           Computer opponent (Easy/Medium/Hard)
│   ├── game.js                Single-player match controller
│   ├── multiplayer.js         Lobby calls, live room connection, online controller
│   ├── supabase.js            Supabase settings and Edge Function calls
│   ├── boardUI.js             The match screen and all card interactions
│   ├── uiManager.js           Menus, lobby, collection, settings, modals
│   ├── howToPlay.js           Interactive tutorial
│   ├── animationManager.js    Generated background, particles, banners
│   ├── audioManager.js        Music, sound effects, built-in beeps
│   └── settings.js            Saved preferences
├── data/
│   ├── cards.json             Every card (from the spreadsheet) with ability specs
│   └── locations.json         The 9 locations
├── assets/                    Your card artwork (unchanged)
├── audio/                     Empty: add your own audio (see audio/README.txt)
├── icon/                      Your game icons
├── supabase/
│   ├── schema.sql             Tables, constraints, RLS, functions, Realtime
│   ├── config.toml            Only for CLI deploys
│   └── functions/super-mario-shuffle/
│       ├── server.js          Multiplayer server logic (source)
│       ├── entry.js           Supabase wiring (source)
│       └── index.ts           GENERATED bundle to deploy
├── tools/build-edge.mjs       Builds index.ts
├── tests/                     Automated tests (node --test)
└── package.json               Lets Node run the tests; not used by the browser
```

## Cards and artwork

[data/cards.json](data/cards.json) is built from the spreadsheet. Every card has its id, name, type, subcategory, Coin Power, quantity, description (the spreadsheet text), On Reveal and Ongoing ability specs, and its artwork file. Abilities are data: [js/gameRules.js](js/gameRules.js) has one handler per ability kind (`drawCoin`, `steal`, `discard`, `attack`, `playFromHand`, `explode`, `powerUpDrawPlay`, `drawPowerUp`) rather than code for each card.

Decks: **65 Character, 25 Power-Up, 18 Coin** cards and **9 Locations**. Card backs are the `__Front_*` images in each art folder.

Every spreadsheet card maps to an existing image. Where the printed art differs from the spreadsheet, the game follows the spreadsheet:

| Card | Printed on art | Used in game (spreadsheet) |
| --- | --- | --- |
| Frog Suit | 3 | 4 |
| Coin x5 | "+10 Coin" | 5 |
| Wiggler | On Reveal: WIGGLE! discard | Ongoing: can't have Coin Power reduced |
| Question Block | Draw 1 Power Up | Draw and/or Play 1 Power Up |
| Brick Block | Draw 1 Coin | Draw 1 Coin and stack on top |

Other data notes:

- **Star Power** has quantity **2** (your decision), so Super Star Showdown can happen.
- **Poison Mushroom** is spelled as on the card art. The spreadsheet's "Posion Mushroom" is kept as `spreadsheetName`.
- `Location_EndLevelFlag.jpg` isn't in the spreadsheet, so it isn't in the location deck.
- **Warp Pipe Whirlwind** was removed (your decision): no card in the spreadsheet is a Pipe card.

## Rules as implemented

These are the rules from your spec. Where the spreadsheet left a choice open, the decision is listed so you can change it.

**Match flow**

1. 3 different random locations. 6 rounds. Separate shared Character, Power-Up and Coin decks. An empty deck is rebuilt from its discard pile.
2. Each player starts with 4 Characters and draws 2 at the start of **every** round, including round 1.
3. Each player plays **exactly 2 cards** face down per round, or fewer only if no other card can legally be played. Both lock in before anything is placed on the board.
4. The first player is random in round 1 and alternates each round. They choose which card to reveal first, then players alternate one card at a time.
5. From round 2, the round starts with a move step if anyone has something movable (see 15).

**Placing cards**

6. Characters take one of 4 slots on your side of a location. Power-Ups stack on one of your characters, including one you play face down in the same round. Coin cards are never in hand.
7. Goombas (Goomba, Goomba Stack, ParaGoomba) can be played on top of your Goomba-family character without using a slot.
8. **Weapons** (shells, Hammer) take a slot face down. When revealed they jump onto an enemy character at that location, chosen by you. With no enemy there they're discarded. Hammer also lets you play another Hammer.
9. **Blue and Poison Mushroom** go face down on your own character. When revealed they jump onto an enemy character at the same location, or are discarded if there's none.

**Abilities**

10. **Draw and/or Play 1 Power Up:** you always draw 1 (it never hurts), then may play 1 Power-Up from your hand onto any of your characters. It's revealed immediately.
11. **Draw 1 Coin and stack on top:** 1 coin, or 2 at Star Road.
12. **Steal:** Wario, Waluigi and Shy Guy steal from **any** location (their text doesn't say "at this location"). Boo, King Boo, Piranha Plant and Yoshi steal at their location. Nabbit steals Power-Ups only. Steals and discards can't take negative cards or stacked characters.
13. **Play from hand** (Koopa Troopa, Dry Bones, ParaKoopa Troopa, Hammer Bro, Hammer: optional. Spikey, Goomba, ParaGoomba: required if possible): the card goes to any legal spot, is revealed at once, its own ability runs, and it doesn't count toward your 2 cards.
14. **King Bomb-omb:** discards 1 face-up card from the opponent's side and 1 from your own side at that location. It can be himself. Discarding a character discards everything stacked on it.
15. **Moving:** Bee Mushroom, Propeller Mushroom, Tanooki Leaf, Cat Suit and Feather can each move once per round to another of your characters. Characters can move once per round to or from Warp Zone or Rainbow Road, if there's a free slot.
16. **Wiggler and Nabbit:** negative cards on them count as 0, their stacked cards can't be stolen or discarded, and face-up they can't be hit by weapons or King Bomb-omb.

**Coin Power** (always recomputed from scratch; base values never change)

17. Character Coin Power = (base + face-up stacked cards) × multipliers + location bonus. Face-down cards count 0.
18. Double Cherry doubles its character. Mario Cap and Luigi Cap double your Mario or Luigi anywhere on your side. Goomba Shoe doubles all your Goombas. Multipliers combine, and they're not applied when the total is 0 or below, so x2 never makes a negative worse.
19. Location bonuses apply at that location only. "Enemy cards" means Bad characters, and "good character" means Good characters. Each stacked Goomba gets its own bonus.

**Combos**

20. **Super Mario Brothers** (Mario + Luigi) and **Bowser's Card Conquest** (Bowser + Bowser Jr): both face up on the same player's side of one location give that player +3 at each other location. Recomputed after every change, so the bonus disappears if one is discarded or moved away.
21. **Super Star Showdown:** both players have a face-up Star Power at the same location. The other two locations are destroyed (their cards discarded), Sudden Death begins, and only that location counts for the rest of the match.

**Winning**

22. More locations won wins. If location wins are equal (for example one each and a tie), higher combined Coin Power wins. If that's equal too, it's a draw. In Sudden Death only the surviving location counts.

## Tests

From `games/super_mario_shuffle/` (needs [Node.js](https://nodejs.org) 20 or newer):

```bash
node --test tests/*.test.mjs
```

54 tests:

- **Engine:** deck quantities, drawing and reshuffling, placement and 4-slot capacity, stacking, every Coin Power rule, every ability type, both combos, Super Star Showdown, round progression, alternating reveals, victory and tiebreak rules, hidden information in views, and a fuzz test of 400 random full matches that checks no card is ever lost or duplicated.
- **Computer opponent:** every level only plays legal moves. Medium and Hard beat a random player in at least 70% of matches, and Hard beats Easy.
- **Multiplayer server:** room codes stored only as hashes, every join error, rate limiting, host-only start, rejection of out-of-turn, illegal and tampered actions, duplicate-action protection, simultaneous actions from both players, a full match played by two clients with identical results, rematch, forfeit, claiming a win, and reconnecting.

## Audio

The `audio/` folder is empty on purpose. The game plays short built-in sound effects until you add your own files, and has no music until you add some. See [audio/README.txt](audio/README.txt) for formats, file names and how to turn audio on or off.

## Troubleshooting

| What you see | What to do |
| --- | --- |
| "Online play isn't switched on yet: anonymous sign-ins are disabled" | Do [Step 1](#step-1-turn-on-anonymous-sign-ins). |
| "The multiplayer server isn't set up yet" | Do [Step 3](#step-3-deploy-the-edge-function). The function name must be exactly `super-mario-shuffle`. |
| "Something went wrong on the server" | Open **Edge Functions → super-mario-shuffle → Logs**. "relation game_rooms does not exist" means [Step 2](#step-2-create-the-database-tables) wasn't run. |
| "Sign-in required" or every request fails with 401 | Turn off **Enforce JWT verification** on the function (Step 3, item 7). |
| Moves take 2–3 seconds to appear for the other player | Realtime isn't delivering changes, so the game is polling. In **Database → Publications → supabase_realtime**, make sure `game_views` is listed, or re-run `schema.sql`. |
| Opponent always shows as disconnected | The presence channel needs the policies on `realtime.messages` from `schema.sql`. Re-run it. The game still works without presence. |
| "Can't start the game" | The page was opened as a file. Use a web server (see [Run it on your computer](#run-it-on-your-computer)). |
| The page jumps back to the arcade | That's the Coming Soon guard. Open the game from its card on the home page with the PIN. |
| Not full screen | Browsers only allow full screen after a tap, so it starts on the first tap of the title screen. iPhone Safari doesn't support full screen for web pages; use **Share → Add to Home Screen** for a full-screen app. Toggle it any time with the button in the top corner or in **Settings**. |

## TODO

- Fix toggle button art
- fix main menu background art animations
- Update multiplier, with thirst option to join a public game. In host you get 2 choices public or private, private will be via the code and then a public can be joined by anyone.
