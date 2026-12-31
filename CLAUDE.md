# Claude rules for Gaby's Arcade

A static HTML5 games-and-apps site served by GitHub Pages from `main`. There's no site framework and no build step: **whatever is pushed to `main` is live**, apart from the source files listed in section 1. `README.md` is the full how-to for the site (catalog, Coming Soon, icons, contact forms). Read the relevant section there before changing site-level behavior, and keep it up to date when that behavior changes.

**How to use this file:** sections 1–4 apply to every change. Section 5 lists what every game must have. Sections 6–7 cover online features. Section 8 covers making art, models and animation. Section 9 covers testing.

---

## 1. Repository layout

- `data/catalog.js`: the single list of every game and app. Cards are generated from it, never written by hand in the HTML.
- `data/site-config.js`: Formspree endpoint and Coming Soon PIN hash.
- `assets/`: the arcade shell's shared CSS/JS (`core.js`, `layout.js`, `arcade.js`, `coming-soon-guard.js`, ...). It's for the site, not for individual games.
- `games/<folder>/` and `apps/<folder>/`: one self-contained project each, with `index.html`, `icon/`, a `README.md`, and usually `leaderboard.sql`.
- `tools/check-catalog.mjs`: validates the catalog against the folders, checks that `sitemap.xml` lists every public game and app, and warns when the site reaches 800 MB (GitHub Pages stops at 1 GB).
- `tools/prepare-site.mjs`: decides which files `.github/workflows/publish.yml` puts on the website. **Not published:** `blender/`, `art_source/`, `supabase/`, `server/`, `tests/` and `tools/` at the top of a project, and every `.md`, `.sql`, `README.txt` and art project file (`.blend`, `.pcs`, `.ams`, `.sss`, `.sssheet`). A game must never load anything from those places: it would work locally and 404 online.

Typical layout of a game folder (create only the folders the game actually uses):

```text
games/<folder>/
├── index.html            <title> sets the name and Coming Soon status
├── README.md             How to play, run, set up Supabase, add music
├── leaderboard.sql       Leaderboard tables, policies and functions
├── icon/                 Supplied by the user. Never write here (see 3)
├── js/ or src/           Game code (ES modules)
├── css/
├── audio/                Music and sound, with its own README.md (see 5.5)
├── assets/               Exported, game-ready files the game loads
│   ├── models/           GLB from Blender or Sprite Stacker Studio
│   ├── sprites/          Sprite sheets plus their JSON metadata
│   ├── textures/         Texture maps
│   └── ui/
├── blender/              Editable .blend files and pipeline scripts. Not published (see 8.2)
├── art_source/           Editable projects from the other art apps. Not published (see 8.2)
└── supabase/             Multiplayer only: schema.sql, seed.sql, functions/
```

---

## 2. Git workflow

- Never commit straight to `main`. Work on a branch named `<game-or-app-slug>/<short-description>` (for example `jedi-story/ui-bigger`, `grinch/polish`) and open a PR into `main`.
- Commit or push only when asked. Never merge a PR; the user merges.
- Keep each branch to one game, app or site change. Don't touch other games' folders as a side effect.
- Commit messages: short, lowercase, plain summary in the style of the history (`mobile menu fixes`, `boss intro updated`).

### Before every commit

1. Run `node tools/check-catalog.mjs` and fix anything it reports. It must end with "Everything looks good."
2. Test the change in a browser through a local server (see 9), not `file://`.
3. Check the case of every path. Windows ignores case but GitHub Pages doesn't, so a wrong capital works locally and 404s online.

---

## 3. Hard rules

- **Never write into a game's `icon/` folder.** The user makes and drops in each icon set (`favicon.ico`, `icon-16/32/114/128/256.png`) themselves, sometimes mid-session. List the folder first; if icons are missing, say so and offer a placeholder rather than creating one. Never overwrite existing icon files.
- **Keep existing levels and content intact.** When adding levels or content, add new, distinctly named files and handle numbering in one central place. Don't rename, move or reuse the path of existing level files (this showed up as "deleting levels" in Mando's Quest).
- **Never overwrite existing game assets** (models, sprites, textures, audio, `.blend` and art-app source files) without the user's permission. Create a new, versioned file instead (`_v2`).
- **Never delete source artwork or project files**, even when an export replaces them in the game or they look unused.
- **Never rename a game or app `folder`.** It's the item's ID: renaming it breaks links and wipes players' favorites.
- **Don't publish a Coming Soon game unless asked.** Moving a game out of Coming Soon (editing its `<title>`) makes it public on the next push. When asked to publish one, follow README "Move a game from Coming Soon to the public library", which includes adding its page to `sitemap.xml`. When a game goes back to Coming Soon, remove it from there. **Never add Touch the Beat to `sitemap.xml`**, even though it's public.
- Don't change `data/site-config.js` (PIN hash, Formspree endpoint) or the root `supabase/` folder unless asked.
- **Never commit secrets.** The Supabase publishable key (`sb_publishable_…`) is public by design. Service-role keys, `sb_secret_…` keys, passwords, `.env` files and personal email addresses are not. Only Edge Functions use the service-role key, and Supabase gives it to them automatically.
- No build step for the site or for any game: every game must run from its files exactly as committed. A game may have a `package.json` for Node tooling and tests only (as Droid Factory does), never for something the browser needs.
- Make original characters, art, models and music. Don't copy assets from other games or commit reference images you don't have the rights to.

---

## 4. Adding or changing a game

Follow README "Add a new game". In short:

- `games/<folder>/index.html` with a `<title>`, plus a catalog entry in `data/catalog.js` whose `title` matches that `<title>` exactly.
- New games start as Coming Soon: `<title>Coming Soon - Name</title>` in both places, and `<script src="../../assets/js/coming-soon-guard.js"></script>` right after the `<title>`.
- Every game and app loads `<script src="../../assets/js/stats.js" defer></script>` in its `<head>`, after the `<title>` (and the guard), so its visits are counted. Never send names, messages or anything a player types or makes to the stats, and keep the privacy text in `about.html` accurate.
- `categories` is always a list. `added` is a real `YYYY-MM-DD` date or `""`.
- All paths are relative. A game's link back to the arcade is `../../index.html`.
- Libraries are plain ES modules. three.js comes from jsDelivr through an import map (`"three": "https://cdn.jsdelivr.net/npm/three/build/three.module.js"`) or from a copy in the game's own folder. Follow the game's existing approach; don't add a new CDN dependency without a reason.
- Keep the game's `README.md` current: how to play, controls, how to run it, Supabase setup, how to add music.

---

## 5. Game consistency rules (every game)

New games must meet all of these. When working on an existing game that's missing one, point out the gap and offer to add it; don't retrofit it unasked.

### 5.1 Mobile and desktop

- Works on phones, tablets and desktop: a viewport meta tag, touch or pointer controls alongside keyboard, and UI that fits small screens. Phones and tablets play in landscape (see 5.2).
- Touch targets are at least 44 × 44 CSS pixels. Check the mobile layout whenever UI changes.

### 5.2 Splash screen, full screen and landscape

- **Every game opens on a splash screen:** the game's logo over its own art, one large **Start Game** button and a link back to the arcade. If the game has to load first, the splash shows the progress, and the button appears when it's ready. It waits only for what the main menu needs (see 5.9).
- **The first tap, click or key press on it does three things at once**, because browsers only allow them during a gesture, not on page load: it goes full screen, turns the screen to landscape and starts the menu music. Then the main menu opens.
  - Start the sound directly in the handler, before waiting for full screen (see 5.5). The menu song's file can download while the splash shows.
  - Keep the splash up until full screen and the turn are done, or for about 1.5 seconds at most, so the menu never flashes upright. If the browser refuses either one, the menu still opens.
  - The same tap or key press must not also choose something in the menu behind the splash.
- **Games are played in landscape only** on phones and tablets, unless the user asks for a portrait game. Don't offer a way to keep playing upright.
  - Where the browser allows it (Android), lock it with `screen.orientation.lock("landscape")`, which only works in full screen.
  - iPhones and iPads don't allow it. There, and whenever the device is upright, a "Turn your device" screen covers the game and pauses it. Turning back never resumes a paused game (see 5.3).
  - Detect upright with `(orientation: portrait) and (pointer: coarse)`, so a narrow window on a computer isn't blocked.
- `games/mandos_quest/` is a working example: `js/splash.js`, `js/screenMode.js` and `#splash` and `#rotate` in `index.html`.
- The game supports full screen mode, also from its corner button (5.3).
- Where the Fullscreen API isn't available (iPhone Safari), fill the viewport with CSS instead and don't show an error. `games/droid_factory/src/core/fullscreen.js` is a working example.

### 5.3 Gameplay controls

- During gameplay, the **top-right corner** always shows three buttons: **pause**, **sound mute** and **full screen**.
- They must not overlap other HUD elements or touch controls, and their state must be visible (muted icon, exit-fullscreen icon).
- Pausing stops the game loop, timers and physics. Mute stops all music and sound effects and is remembered in `localStorage`.
- **The game can't be unpaused by accident.** The corner buttons stay above the menus, so this breaks easily. Check it in every new game, and whenever you work on an existing game's pause menu, settings or touch controls. If it's missing there, fix it as part of that work, without waiting to be asked:
  - Only the main pause screen can resume the game. While a page opened from it (settings, upgrades, touch layout editor) is showing, the pause button is dimmed and disabled, but keeps its size and place. Mute and full screen keep working.
  - In those pages, Esc, Back and a gamepad's Start go back one page at a time, never straight into the game. Coming back to the pause screen selects the button of the page the player left, not Resume, so a second press can't resume.
  - The resume function itself refuses to run while the touch layout editor is open. Leaving full screen, switching tabs or turning the phone never resumes.
  - Touch controls stay hidden until the game resumes, and afterwards pausing works again.
  - `games/byte_size_ver_1/` is a working example: `pauseButton()` and `pause()` in `js/menus.js`, `resume()` and `app.editTouch` in `js/main.js`.

### 5.4 Leaderboard

Every game has an online leaderboard on Supabase.

- **Main menu:** a Leaderboard button opens it.
- **Game over:** the player can submit their score, then sees the leaderboard with their entry highlighted.
- **Name entry:** the name field and Submit button follow 5.6.
- **Size:** it shows the top 10 scores.
- **SQL:** provide every script needed to set it up (tables, row-level security policies, functions) in `games/<folder>/leaderboard.sql`. Visitors may only read the board and insert scores. Reject impossible scores in SQL, and include commented-out queries for deleting entries. It must be safe to run again.
- **Naming:** prefix every table, function and policy with the game's slug (for example `grinch_smash_scores`), because all games share one Supabase project.
- **README:** a "Set up the leaderboard" section with the exact steps (SQL Editor → New query → paste → Run → check). The user runs the SQL themselves, so tell them whenever it has changed and needs to be run again.
- `games/grinchs_christmas_smash/` (`leaderboard.sql`, `js/leaderboard.js`, README) is a complete example.

**Supabase project (shared by every game):**

| Setting         | Value                                            |
| --------------- | ------------------------------------------------ |
| Project ID      | `rhlwushiprnnivtksvlu`                           |
| Project URL     | `https://rhlwushiprnnivtksvlu.supabase.co`       |
| Publishable key | `sb_publishable_6wecWNZ6eUBc2VDVNv0q9Q__GSboSQe` |

### 5.5 Audio

- Create a `games/<folder>/audio/` folder with a `README.md` that explains how to add or replace custom music and sound effects later: the expected file names, formats, where each file is used, and where in the code to change volume or add a track.
- Games keep working when an audio file is missing: log a warning and stay silent, don't crash.

**Sound must work in Safari on iPhone, iPad and Mac.** This breaks often, so check it in every new game, and whenever you work on an existing game or app that plays sound. If its sound code misses any of these, fix it as part of that work, without waiting to be asked:

- **Silent switch:** iPhones mute Web Audio when the switch is on. Before creating the `AudioContext`, set `navigator.audioSession.type = "playback"`, inside a check that it exists and a `try`. The game's own mute button must still silence everything.
- **Starting sound:** create or resume the context during a player's gesture. iOS doesn't count `pointerdown` from a finger, so listen for `pointerdown`, `touchend`, `click` and `keydown` on `window`, in the capture phase. Call `resume()` directly in the handler, not after an `await`, a timer or a download, and play a one-sample silent buffer there too.
- **Keep those listeners.** Don't use `{ once: true }` or remove them after the first tap: Safari can stop the sound again at any time.
- **Interrupted sound:** after a call, Siri or a locked screen, Safari's context state is `"interrupted"`, not `"suspended"`. Resume whenever `state !== "running"`, on the next gesture and when the page becomes visible again. Suspend when it's hidden. If a pause screen silences the sound on purpose, taps on it must not bring the sound back, only Resume.
- **`<audio>` elements:** each one needs its first `play()` during a gesture, and iOS ignores `audio.volume`. Play music and effects through Web Audio with gain nodes instead. Always handle a rejected `play()`, and try again on the next tap. When an element does play directly, mute it with `audio.muted`, not only `volume = 0`.
- **Microphone:** `"playback"` shuts it off. Switch to `"play-and-record"` while recording and back afterwards, as `apps/gabys_beat_lab/js/recorder.js` does.
- **Formats:** use MP3 or M4A (AAC). Don't ship a sound only as OGG, Opus or WebM.
- `games/grinchs_christmas_smash/js/audio.js` (`init()`, `wake()`, `ensure()`) is a working example.

### 5.6 Text fields and the on-screen keyboard

Applies to every field a player types in: leaderboard name, profile, sign-in, match PIN, search. On a phone **the player must always see the field and what they're typing while the keyboard is open**, in portrait, in landscape and in full screen.

- **Don't rely on the browser to do it.** Games use a fixed, non-scrolling page and full screen, where the browser may not scroll the field into view or even report that the keyboard opened.
- When a field gets focus on a touch device, move it into the **top part of the screen** (its bottom edge within the top 25–30%), whether or not a keyboard is detected. Use `visualViewport` (`height`, `offsetTop`, `resize`) to fine-tune the position, never as the only signal.
- The field must sit inside a container that can scroll, with extra space added at the bottom while typing so that even the last field can reach the top. A fixed or centered dialog must move up or scroll too.
- Repeat the positioning while the keyboard slides in, and when the player taps a field that already has focus. Restore the layout shortly after the field loses focus, not immediately, or a tap on Submit can miss.
- Blur the field on submit, so the keyboard closes and the result is visible. Don't focus a text field automatically on a touch device.
- Opening the keyboard must not restart, resize or break the game, and typing must not trigger game controls.
- **Forms must fit their box** at 320 px wide. Give inputs in a flex or grid row `min-width: 0`, because they otherwise refuse to shrink and overflow. Use a field font size of at least 16 px, or iPhones zoom in.
- `games/now_loading/js/keyboardView.js` is a working example. Copy it into the game's own folder and adapt it.
- When you change any screen with a text field in an existing game that doesn't do this, fix it as part of that work.

### 5.7 Customizable touch controls

Every game with on-screen touch controls lets the player move each control and change its size from the settings menu.

- **Settings → Touch** has: a **button size** slider for all controls, a **button transparency** slider, an **Edit touch layout** button and a **Restore default layout** button.
- **Layout editor:** shows every control (joystick and each button, including ones normally hidden) over the game screen. The player drags any control anywhere, and tapping one selects it. A small bar shows the selected control with **−** and **+** to resize just that one (about 60–180%), plus **Defaults**, **Cancel** and **Save**.
- While editing, the controls don't send input to the game, and the game stays paused: nothing can resume it until the editor is closed (see 5.3). Save, Cancel and Esc lead back to the settings, still paused.
- Store positions as a share of the screen (`x` and `y` from 0 to 1), not pixels, so the layout survives rotation and different phones. Reapply it on `resize`.
- Keep controls on screen and clear of the top-right pause, mute and full screen buttons (5.3): clamp where a control can be dropped. Even at the smallest size, every button stays at least 44 × 44 CSS pixels (5.1).
- **Cancel** discards the changes, **Save** writes positions and sizes to `localStorage` with the game's other settings, and **Restore default layout** puts everything back. When loading, fall back to the default for any missing or invalid position and clamp sizes to the allowed range.
- `games/spidey_web_warriors/` is a working example: `js/mobileControls.js` (dragging, per-button resize, storage as screen fractions), `js/controlCustomization.js` (save, cancel, reset) and `js/menus.js` (the Touch tab and the editor bar).
- Mention the editor in the game's README under controls.

### 5.8 Graphics quality settings (3D games)

Every 3D game lets the player lower the graphics quality, so it runs well on phones.

- **Settings → Graphics** has **Auto**, **Low**, **Medium**, **High** and **Ultra**. Auto is the default: it starts phones and tablets on Low or Medium and desktops on High, and never picks Ultra.
- **Separate switches** below it for the costly effects the game uses: shadows, reflections, volumetric light, bloom, ambient occlusion, and particle and foliage amount. Choosing a preset sets them all.
- Keep every preset in one table in the game's config, and have each effect read its value from there. Don't scatter "is this a phone" checks through the code.
- **When frames stay slow**, lower the render resolution step by step. In Auto, then drop to the next preset. Never change a preset the player chose.
- A change applies without losing progress, and is saved in `localStorage` with the game's other settings.
- **Low must still look good and play the same.** Quality never changes collisions, visibility of enemies or items, difficulty or scores.
- An effect that is off must cost nothing: skip its render pass and don't load its textures.
- Aim for 60 fps on desktop at High, and at least 30 fps on a mid-range phone at the preset Auto picks.
- `games/the_office_escape/` is a working example of the presets and the automatic resolution: `QUALITY` in `src/config.js`, `src/core/gfx.js`, and `guessQuality()` and `setQuality()` in `src/game.js`. It doesn't have the separate switches or an Auto choice in the menu.

### 5.9 Loading in steps (games over 3 MB)

A game whose models, textures and sounds add up to more than 3 MB never downloads them all before it opens.

- **First, only what the main menu shows.** The Start Game button waits for this and nothing else. Aim for under 3 MB: use light versions of models that are seen from a distance, and split large packs so that the menu doesn't pull in models it doesn't show.
- **Then the rest, in the background**, starting as soon as the menu is ready, with the most useful files first. Hold it back during play when unpacking a file would cause a stutter.
- **Starting a level or opening a screen waits only for its own files**, which jump ahead of the rest. If they aren't here yet, show a loading bar and a way back to the menu, not a frozen or half-empty scene. If they are, it starts at once.
- **Keep the lists in one place in the code**, by step. A new model or sound goes in the step that uses it, not in the menu's list by default.
- Don't download files for effects that the chosen graphics preset turns off (5.8). Fetch them if the player turns the effect on.
- **Downloads are reliable:** a few files at a time (about four), each one fetched only once. Try again a few times when a download fails or stops sending data. If it still fails, say so in plain words with a **Try again** button. Never leave the player on a stuck loading bar.
- Write the size of the menu step and of the whole game in the README, and report both when they change.
- Working examples: `games/jet_ski_paradise/` (`js/assets.js` for the queue and retries, `js/needs.js` for the lists) and `games/the_office_escape/` (`MENU_PACKS` and `GAME_PACKS` in `src/core/assets.js`, `leaveMenu()` in `src/game.js`).

### 5.10 The player stays visible behind the UI

In every game where the main character can move behind the UI, the UI dims so the player can still see themself.

- **Dim only the part the character is behind:** health, score or mission panels, boss bars, messages, and the pause, mute and full screen buttons. The rest stays solid. It applies wherever that part sits on the screen, not only along the top.
- **Fade it to about 20%** (about 40% for buttons), so the character is clear and health is still readable. Bring it back as soon as the character is out of the area.
- **No flicker:** fade over about 0.2 seconds, and let the character get slightly clear of the panel before it returns.
- Compare positions on the screen, not in the world, so that it stays right with camera zoom, screen shake and every screen size. Count the whole character, with some room for a cape or weapon.
- Dimmed buttons still work at their full size. They are solid again while the game is paused, so they don't look disabled (see 5.3).
- Leave it out when the character can't get behind the UI, for example in first person or when the UI has its own band outside the playfield.
- `games/mandos_quest/` is a working example: `solid()`, `isBehind()` and `dimCorner()` in `js/hud.js`, and `#corner.is-behind` in `style.css`.

---

## 6. Online multiplayer games

These rules apply only to games with online multiplayer.

### 6.1 Game modes

- **Single player:** the player plays against the computer.
- **Online multiplayer:** the player chooses **Host** or **Join**.
  - **Host:** the game creates a 4-digit PIN for the match and shows it to the host.
  - **Join:** the player enters the host's 4-digit PIN.

### 6.2 Matchmaking and profiles

Build matchmaking and profiles the same way as **Droid Factory**, on Supabase:

- `src/supabase/client.js`: the Supabase client and `rpc()` helper.
- `src/multiplayer/net.js`: lobby and match connection. Rooms are created and joined through Postgres functions (`create_private_match` and `join_private_match` take the 4-digit code), the lobby is watched with Realtime `postgres_changes` with polling as a fallback, and matches run on a private Realtime broadcast channel that only the match's players can join.
- `src/economy/profileStore.js` and `src/ui/profile.js`: online player profiles, so progress is saved and follows the player to other devices. Without an account, progress stays in the browser. "Play as online guest" uses Supabase anonymous sign-in.
- `supabase/schema.sql`, `supabase/seed.sql`, `supabase/functions/`: the database and the Edge Function referee.

Rules that come with it:

- Prefix every table, function, channel and Edge Function with the game's slug.
- Browsers never insert, update or delete tables directly. Every change goes through a database function that checks the rules, behind row-level security.
- Where cheating matters, the server (an Edge Function) decides the outcome, not the browser.

### 6.3 Setup instructions

The game's README must include detailed step-by-step Supabase setup, modelled on Droid Factory's "Set up Supabase" section: sign-in settings (email, anonymous sign-ins, redirect URLs), running each SQL file, deploying any Edge Function, and how to check that it works.

---

## 7. Code quality for games

- Keep games self-contained in their folder. Don't make one game depend on another's files.
- Preserve existing game features when adding new ones or integrating new assets. Retest what you touched.
- Consider mobile performance in every decision: draw calls, polygon counts, texture sizes, number of audio files loaded at start. 3D games also need the graphics settings in 5.8.

---

## 8. Art, models and animation

Claude has desktop art apps available through MCP: **Blender**, **Pixel Craft Studio**, **Art Motion Studio** and **Sprite Stacker Studio**. Use them to make real, polished, original assets for HTML5 games. Every asset has an editable source file kept in the repo and an optimized export that the game loads.

### 8.1 Rules for every asset

- **Workflow:** Create → Preview → Inspect → Refine → Optimize → Export → Integrate → Test. Look at your work (`look`, `pcs_view_canvas`, `view_canvas`, `preview_animation`, `render_model_preview`, `render_animation_preview`) and fix what you see before moving on. Don't rush; prioritize polished silhouettes, clean materials and a consistent art direction across the game.
- **Non-destructive:** keep source projects fully editable (layers, groups, frames, timelines, slices, materials). Never flatten or merge the source because you're exporting.
- **Keep source and exports apart:** every project and working file goes in `blender/` or `art_source/`, which are committed to Git but never published to the website. Only finished files that the game loads go in `assets/`, because everything there is published. Never export over a source file.
- **Never overwrite or delete** existing assets or sources without permission (see 3). Resolve filename clashes with a new name, never by replacing.
- **Preserve** transparency, original dimensions (unless resizing was asked for) and animation timing.
- **Optimize every export the game loads.** Sprite sheets, textures and models should be as small as possible while still looking good: pack sprite sheets tightly with trimmed frames, save images as WebP (see the next rule), size textures to how large they appear on screen (power-of-two where the engine needs it), and reuse materials and atlases. Report the file sizes.
- **Use WebP for new game images**, and don't ship a PNG copy beside them:
  - **Sprite sheets:** WebP at 50% quality.
  - **Pixel art** (Pixel Craft Studio, and pixel-style sheets from Sprite Stacker Studio): **lossless** WebP, sheets included. Lossy WebP smears hard edges and adds colors that weren't in the palette.
  - **Other images** (logos, UI, backgrounds, textures): WebP at the lowest quality that still looks clean.
  - Look at every lossy export at the size the game shows it. If it looks bad, show the user and ask before using another setting.
  - PNG is only for `icon/` sets and for tools or formats that need it, such as the sprite stack export (see 8.7). Don't convert an existing game's images unless asked.
- **Validate exports:** confirm each file exists, opens, has the expected dimensions and frame count, and loads in the game. Tell the user if any export failed.
- **Be honest about what a file is.** Say when a texture map was generated or estimated rather than painted. Never present a flat image as a 3D model. Don't claim an export works in an engine unless you've checked that it does.
- **Pass on warnings** the tools return, including exports marked experimental.
- Don't commit app caches, temporary files or the apps' automatic backups. Commit only the editable source and the final exports.

### 8.2 Where files go

The same folders apply to apps: use `apps/<folder>/` instead of `games/<folder>/`.

**Working files: committed to Git, not published**

| What | Where |
| --- | --- |
| Blender files and pipeline scripts | `games/<folder>/blender/<category>/` |
| Pixel Craft Studio projects (`.pcs`) | `games/<folder>/art_source/pixel_craft/<category>/` |
| Art Motion Studio projects (`.ams`) | `games/<folder>/art_source/art_motion/<category>/` |
| Sprite Stacker Studio projects (`.sss`, sheet-only `.sssheet`) | `games/<folder>/art_source/sprite_stacker/<category>/` |
| Full-size exports, when the game loads a compressed copy | `games/<folder>/blender/exports/` or `games/<folder>/art_source/<app>/exports/` |
| Reference renders, tests and other working images | Beside the project they belong to |

**Finished files: committed to Git and published**

| What | Where |
| --- | --- |
| GLB models | `games/<folder>/assets/models/<category>/` |
| Sprite sheets with JSON, frames, slices, sprite stacks (`.stack.json` + PNG) | `games/<folder>/assets/sprites/<category>/` |
| Texture maps | `games/<folder>/assets/textures/<asset_name>/` |
| UI art | `games/<folder>/assets/ui/` |

- Categories: `characters`, `enemies`, `bosses`, `weapons`, `items`, `props`, `vehicles`, `environment`, `tilesets`, `backgrounds`, `effects`, `ui`. Create only the folders the game uses.
- Before finishing, check that every file you added to `assets/` is one the game loads, and move the rest to the folders above. If an existing game has working files in `assets/`, point it out and ask before moving them.
- When a game loads a compressed copy, write the steps for making it again in the game's README. `games/break_the_ice/` is an example.
- Exports are for HTML5 and three.js only. Don't create Unity, Unreal or Godot export folders.
- The art apps can only write to folders the user has allowed. If the game folder isn't allowed, export to the app's export folder and copy the files in, or ask the user to allow it.

### 8.3 File naming

Use lowercase `snake_case`: `<category>_<name>_<variant>`, numbered with three digits where order matters.

```text
character_knight.blend           character_knight.glb
character_knight_idle.webp       character_knight_idle.json
enemy_slime_attack.webp          effect_explosion_001.webp
tileset_forest.webp              ui_healthbar.webp
texture_metal_albedo.webp        texture_metal_normal.webp
character_knight_slice_001.webp  character_knight_v2.glb
character_knight.sss             character_knight.stack.json
```

Never use generic names such as `untitled`, `new_sprite_12`, `final_final` or `image3`.

### 8.4 Blender: 3D models

1. Make real 3D models: proper geometry, materials, textures, lighting and UV mapping, never flat images pretending to be 3D. Follow 8.9 for the techniques and the quality bar.
2. Make them detailed, polished, original and game-ready.
3. Optimize for real-time HTML5 on mobile: no needless polygons, reused materials, texture atlases where they help, efficient animations.
4. Use separate objects and materials where the game needs to move, recolor or hide parts.
5. Create rigs and animations when the game needs them.
6. Keep origins, scale (1 unit = 1 meter), rotation and naming consistent across all of a game's models, and apply transforms before exporting.
7. Save the editable `.blend` in the game's `blender/` folder. Put repeatable build scripts in `blender/pipeline/`, as Droid Factory does.
8. Export finished models as GLB into `assets/models/`.
9. Check that every exported model loads correctly in three.js (`GLTFLoader`) in the game, at the right size, orientation and with working animations.
10. Look shader nodes up by type, never by name, and set colors on shader node inputs, not `material.diffuse_color`.
11. Ask before any paid generation or render (`generate_3d`, `generate_image`, `generate_video`, `render_cloud`).

### 8.5 Pixel Craft Studio: pixel art, sprites and tilesets

- Draw with `pcs_draw_pixels`. Put body, head and accessories on separate layers so they can be animated, and name the animations (`idle`, `walk`, `run`, `jump`, `attack`, `hurt`, `death`).
- **Pixel art must stay crisp.** No anti-aliasing, smoothing, blurring, bilinear filtering or resampling nobody asked for. Scale only by whole numbers with nearest-neighbor, and keep the original colors and transparency. In the game, draw with `imageSmoothingEnabled = false` (canvas) or `NearestFilter` (three.js).
- Export sprite sheets (`pcs_create_sprite_sheet`, `pcs_set_packing_options`, `pcs_export_sprite_sheet`) with JSON metadata: frame names, positions, sizes, order, durations, animation names, and pivots or hitboxes where the game uses them. Use padding, or extrusion for tilesets, to stop bleeding between frames.
- Save images and sheets as lossless WebP: `format: "webp"` with `webp_lossless: true` for sprite sheets, or `pcs_export_webp`, which is lossless by default. Set it explicitly on sheets, and don't pass a lower `quality` instead.
- Before exporting, check for empty, duplicate or missing frames, wrong frame order, sprite sheet misalignment, unexpected background colors and accidental scaling.
- Save the project (`pcs_save_project`) into `art_source/pixel_craft/` when the work is worth keeping.

### 8.6 Art Motion Studio: illustration, texture maps and skeletal animation

- Draw large flat shapes first and details after, on separate, named layers. Check with `view_canvas`.
- **Characters for animation:** one layer per body part, hidden areas painted in full (an upper arm continues under the sleeve), joints set as pivots, then build bones and animations. Check with `preview_animation`.
- **Texture maps:** related maps (albedo, normal, height, roughness, metallic, emission, AO) share the same dimensions and are exported together into one folder per asset. Don't treat ordinary artwork as physically accurate material data, and say when a map was generated or estimated.
- **Animation exports:** sprite sheets (WebP at 50% quality, see 8.1) or WebP frame sequences for the game. GIF, animated WebP or video only for previews. Exporting must never change the source timeline.
- Check `get_supported_runtimes` before exporting skeletal data, and tell the user about exports marked experimental. Spine data needs a Spine license to be used with the Spine Runtimes.
- Warn before any export that flattens, converts or compresses something the format can't keep, and explain what will be lost. Never lower quality silently.

### 8.7 Sprite Stacker Studio: 2.5D stacked models

Use it for voxel-style or sprite-stacked models: flat pixel slices piled up so they look 3D from any angle. Use Blender for smooth or detailed 3D, and Pixel Craft Studio for flat pixel art.

**Start**

- Call `get_application_status` first (permissions, folders, open projects). The resource `spritestacker://guide` has worked examples.
- The user may have their own projects open. Pass `project_id` instead of relying on the active project, and never close a project with `discard_changes` unless you created it and it's disposable.
- The built-in templates (`knight`, `tree`, `car`, ...) are for blocking out or testing. Don't ship one unchanged as a game's art.

**Build**

- Axes: x is right, y is toward the viewer, z is up. Slice 0 is on the ground. The front of the model, such as a face, is on the pixels with the **largest y**.
- Block out with `add_solid` or `build_from_views`, then draw details with `draw_slices` (`.` keeps a pixel, `-` erases it). Group long sequences with `run_batch`.
- Give every part that moves its own named layer, with its pivot at the joint (`set_model_pivot` with `layer`, or `pivot` in `create_layer`). Set the model's `anchor` to the point that stands on the ground: it becomes the pivot of rendered sprites.
- Turn `set_symmetry` off before drawing one-sided parts.
- Keep one pixel scale across a game's models. `set_model_resolution` resamples the pixels, so choose the size at the start.
- Check with `render_model_preview` from `front`, `right`, `back` and `isometric`, not just one view.
- `merge_slices` and `merge_layers` are destructive. Never run them on the source just to export.

**Animate**

- `create_animation`, then `create_keyframe` with `keys`. Limbs swing with `rx` around their pivots and the body bobs with `z`. Use the same animation names as in 8.5.
- A loop must not show the same pose twice: leave out the last frame when it equals the first. Check with `render_animation_preview`.

**Choose the export**

| The game needs | Export | Keep in mind |
| --- | --- | --- |
| A model in a three.js scene | `export_model` `glb` | Layers become nodes, animations become clips |
| Sprites from fixed directions (2D canvas) | `create_spritesheet` with `render` (4 or 8 directions, elevation 30), then `export_spritesheet` preset `html5` | Best for animated 2D characters. Frames are named `Walk_S_00`, `Walk_SE_00`, ... |
| A model that turns freely on a 2D canvas | `export_model` `stack` | Very small, but has no animations or separate layers |
| Separate slice images | `export_model` `slices` | PNGs only, with no metadata |

**Export rules**

- **GLB:** 16 model pixels are 1 unit, the model stands on y = 0 and its front faces +z. Scale it in the game to match the other models. Every layer is at least one draw call: the 48-pixel template knight came to 10 draw calls, about 9,500 triangles and 740 KB. Check those numbers for each model, and use fewer layers, a smaller model or sprites when a game shows many at once. Textures must stay on nearest filtering.
- **Sprite sheets:** sprites are trimmed, so draw them using `spriteSourceSize`, `sourceSize` and `pivot`, not just `frame`, or the animation jitters. Timing is in `duration` and `meta.animations`. Render at a whole-number `zoom`, with padding between sprites. More directions and frames make the sheet grow quickly.
- **Stack:** writes `<name>.stack.json` (size, spacing, anchor, offsets, bottom-first order) and `<name>.png`, plus a small reader, `sprite-stack.js`, and an `example.html`. Keep the JSON and PNG together, because the JSON names the PNG. Put the reader in the game's code folder and don't commit `example.html`. The reader redraws every slice for every object each frame, so cache angles to an offscreen canvas when there are many objects.
- **Slices:** the app numbers files from `_00`, bottom first. Rename them in the same order to match 8.3, and write a `SliceManifest.json` (filename, index, dimensions, x/y/z position, spacing, model). Prefer `stack`, which already contains everything needed to rebuild the model.
- **Texture maps** from `generate_maps` are computed from the model, so describe them as generated.
- Only the `html5`, `three`, `phaser` and `pixi` presets are marked verified. Verified means tested by the app's maker, so still load the file in the game.
- Give every export a `name`. Export to the app's own export folder, check the result, then copy only the needed files into `assets/`. `sprite-stack.js` and `example.html` have the same name on every stack export.

**Save**

- `save_project_as` with a full path into `art_source/sprite_stacker/<category>/`, then `save_project` as you go. Without a path, the first save lands in the app's own OneDrive folder, outside the repo.
- Keep every layer, slice, pivot, animation and sprite sheet in the `.sss`. If the app asks before replacing or deleting a file, that's the user's decision: stop if they decline.

### 8.8 Asset check before integrating

- [ ] Projects, working files and full-size exports saved in `blender/` or `art_source/`
- [ ] Only files the game loads saved in `assets/`
- [ ] Descriptive `snake_case` names, no overwritten files
- [ ] Dimensions, frame counts, slice order and pivots correct
- [ ] Transparency kept, no unwanted smoothing on pixel art
- [ ] Related texture maps all the same size
- [ ] File sizes optimized and reported
- [ ] Loads and looks right in the game, on mobile too, and nothing that worked before is broken

### 8.9 High-quality 3D models and worlds

Build 3D models and worlds with the techniques below. Use each one wherever the scene has something it suits (no water means no flow map), and tell the user which ones you left out and why. All of them follow the player's graphics settings (5.8).

| # | Technique | Use it for | Low and Medium (phones) |
| --- | --- | --- | --- |
| 1 | **Displacement mapping** | Real depth in cliffs, rock, bark and ground: carved cracks, ledges, ruts | Normal map on a simpler mesh |
| 2 | **Fractal trees** | Trunks whose branches split into smaller and smaller branches, each tree from its own seed | Fewer branch levels, simpler distant trees |
| 3 | **Alpha masking** | Leaves, ferns, grass and vines cut out of flat cards | Fewer, larger cards |
| 4 | **Procedural textures and noise** | Turning a flat color into a real material: orange into sand, brown into wood grain or bark, gray into stone, plus moss, dirt, rust and snow, made in code | Same textures at a smaller size |
| 5 | **Normal mapping** | Fine detail that catches the light without extra polygons: cracks, sand ripples, wood grain, brick joints, scratches, fabric weave, panel seams and rivets | Keep it at a smaller size. Low: only on large or close surfaces |
| 6 | **Roughness and metalness maps** | Deciding what shines and what doesn't: dull sand, cloth and stone, polished chrome, worn edges, wet patches, fingerprints | Keep them, at a smaller size |
| 7 | **Subsurface scattering** | Light passing through thin or soft things: flags, sails, curtains, leaves, paper lanterns, ears and skin, wax, ice, snow, slime | Medium: a simple backlight glow with no thickness map. Low: a warmer, brighter color on the lit side |
| 8 | **Soft shadows (PCSS)** | Shadows that are sharp at the contact point and softer farther away, such as a railing shading a deck | Medium: a small, plain soft shadow map. Low: blob or baked shadows |
| 9 | **Ambient occlusion (GTAO)** | Subtle darkening where things meet | Baked into the models only |
| 10 | **Planar reflection** | Still water, polished floors and mirrors that reflect the real scene | Environment map |
| 11 | **Flow map** | Ripples and foam that follow the current around rocks and banks | Keep it, with fewer texture layers |
| 12 | **Particle systems** | Mist and spray under waterfalls, dust, sparks, embers, falling leaves | Fewer, larger particles |
| 13 | **Volumetric lighting (god rays)** | Light catching haze: sun shafts, lamp cones, fog | Medium: simple see-through light cones. Low: fog only |
| 14 | **Bloom** | Lanterns, neon, fire and magic that really glow | Off. Use glow sprites |

**Cinematic techniques, when the user asks for high quality**

When the user asks for high-quality, cinematic or realistic 3D, also use the techniques below, under the same rules. These from the first table become a must wherever the scene has something they suit:

- **PBR materials** (4 to 6): every material gets a full texture set.
- **God rays** (13), to add depth and lead the eye.
- **Displacement mapping** (1), **fractal trees** (2), **alpha masking** (3) and **procedural textures** (4).
- **Soft shadows (PCSS)** (8) and **ambient occlusion (GTAO)** (9).

| # | Technique | Use it for | Low and Medium (phones) |
| --- | --- | --- | --- |
| 15 | **High-poly modeling** | A detailed source model in Blender: rounded edges, sculpted folds, real panel gaps, bolts and wear | A lighter mesh with the same baked detail |
| 16 | **Three-point lighting** | Key, fill and rim light on characters, bosses, vehicles, splash art, menus and cutscenes | Key light plus environment light. Fake the rim in the material |
| 17 | **Image-based lighting** | Light and reflections from an environment image that matches the scene's sky or room | Keep it, with a smaller image |
| 18 | **Procedural scattering** | Rocks, grass, flowers, debris and trees spread naturally by rules | Fewer items, shorter draw distance |
| 19 | **Digital set extension** | Making the world seem to go on past the playable area: distant mountains, skyline, sky, far rooms | Fewer layers, smaller images |
| 20 | **FX simulation** | Smoke, fire, explosions, water, cloth and breaking objects that move believably | Shorter, smaller or fewer baked effects |
| 21 | **Day-for-night relighting** | A night, dusk or dawn version of a scene without building it twice | Keep it. It costs almost nothing |
| 22 | **Cinematic color grading** | One consistent mood per level: contrast, tint, warm and cool balance | Medium: keep it if the frame rate allows. Low: tone mapping, light and fog colors only |
| 23 | **Occlusion culling** | Better performance: not drawing what is hidden behind hills, walls and buildings | Keep it. Phones gain the most from it |
| 24 | **Atmospheric scattering** | A sky colored by the sun's height, and distant hills that fade into its haze | Medium: a sky image made once per time of day. Low: gradient sky and matching fog |
| 25 | **Volumetric clouds** | Clouds with real depth that the sun lights from the side and behind | Painted cloud layers that drift slowly |
| 26 | **Procedural foliage** | Bushes, ferns, grass and flowers grown from rules and a seed, so they don't all look alike | Fewer variants, simpler shapes |
| 27 | **Fractal terrain** | Mountains, valleys, dunes and coastlines with believable shapes from large to small | Same terrain with a coarser mesh in the distance |
| 28 | **Inverse kinematics** | Feet that stand on slopes and stairs, hands that hold weapons and ledges, heads that look at things | Medium: player and bosses only. Low: player's feet only, or off |
| 29 | **Motion blur** | A feeling of speed in races, dashes, falls and cutscenes | Off. Use speed lines or a wider camera angle |

**How to build them: shape and placement**

- **High-poly models** are the source, not what the game loads. Keep them in `blender/`, build a lighter game mesh with the same outline, and bake the detail into its normal and occlusion maps. Spend the game mesh's polygons on the outline and on what the player sees up close.
- **Displacement** needs enough geometry to move. Bake it into the model in Blender, or displace a finely divided mesh once at load, not every frame. Collisions must match the shape the player sees.
- **Fractal terrain** adds layers of noise, each one smaller and weaker than the last. Use ridged noise for sharp peaks, and bend the noise (domain warping) or add simple erosion so it doesn't look like even bumps. Build it from a fixed seed, in chunks with a coarser mesh farther away and no gaps between them. Collisions use the same height function at every quality setting. Flatten it where the player has to walk, drive or land.
- **Trees, foliage and scattering:** draw repeated objects with `InstancedMesh`, use level of detail for distant ones, and add gentle wind to plants in the vertex shader. Use a fixed seed, so a world looks the same on every visit. Place things by rules for slope, height, spacing and clusters, with varied size, rotation and color. Keep paths, spawn points, items and doors clear, and give anything solid a matching collision.
- **Procedural foliage:** make a handful of variants per plant from its own growth rules (stems, leaf angles, size, droop), at load or in Blender, then scatter those. Don't generate every plant separately.
- **Occlusion culling:** three.js skips what is outside the camera's view, but still draws what is hidden behind something else. Divide the world into chunks or rooms, and hide the ones that a hill, wall or closed door covers, using simple shapes for the test. Split large `InstancedMesh` groups by chunk, because each group is drawn as a whole. Leave a margin so nothing pops in when the camera turns, keep hidden objects that still cast a visible shadow, and never stop the game logic of a hidden enemy. Compare draw calls with it on and off, and leave it out of open scenes where it saves nothing.
- **Alpha cards** use `alphaTest`, not ordinary transparency, so they sort correctly and cast leaf-shaped shadows. Cross or bend the cards so they don't look flat. Only these cards and the far layers of a set extension are exceptions to the "no flat images" rule in 8.4.
- **Set extension** goes from real models nearby, to simple ones farther away, to painted or rendered layers at the horizon. Match the fog, light direction and color where they meet. The player must never reach the flat layers, get close to them or see behind the edge.

**How to build them: surfaces**

- **PBR texture sets** hold color, normal, roughness, metalness and occlusion, plus emission where the material glows. Make them all from the same height pattern, so a crack is dark, recessed and rough in the same place. Don't paint shadows or highlights into the color map, because the lights add those. Pack occlusion, roughness and metalness into one texture (red, green, blue), which is what GLB and three.js expect.
- **Procedural textures** are made once at load and reused, or baked to files when that takes too long. Tile them without seams, and hide the repeats with variation in color, scale or rotation.
- **Noise** is layered at several scales: large, soft patches of color, medium forms such as dunes or stains, then fine grain. Vary hue and brightness a little, not only brightness. Shape the noise to the material: stretched for wood grain and wind ripples, cell-like for cracked mud and pebbles, ridged for rock.
- **Normal maps** only change how light falls. The outline stays flat, so use displacement or real geometry for anything seen from the side or deep enough to notice. Bake them from a high-poly model, or make them from a height pattern. Use the OpenGL (+Y) kind and load them as data (`NoColorSpace`), not as color. If dents look like bumps, flip the green channel. Compression damage shows up as blotchy highlights, so save them at a higher WebP quality or lossless.
- **Roughness** is what stops a model from looking like plastic. Never leave a whole model at one default value: give each material its own range, and vary it inside that range with a map. Starting points: sand, soil and cloth 0.85–1, dry wood and stone 0.6–0.9, painted metal 0.3–0.5, chrome 0.05–0.15.
- **Metalness** is 1 for bare metal and 0 for nearly everything else, including painted or rusty areas. Chrome gets its look from what it reflects, so it needs an environment image with bright and dark areas in it, or it renders almost black.
- **Subsurface scattering** only shows with a light behind or beside the object, so place the sun or a lamp to suit it. three.js has no built-in setting for it on `MeshStandardMaterial`: add a small backlight term to the material's shader, tinted with the object's own color and controlled by a thickness map (thin parts glow, seams, folds and the flagpole stay dark). Don't use `transmission` for this. It's made for glass and draws the scene again.
- **Blender materials don't all survive the GLB export.** Noise nodes and subsurface settings are lost, so bake noise into the PBR set, and rebuild the light-through effect in the game.

**How to build them: light**

- **Three-point lighting:** the key light sets the direction and is the only one that casts shadows, the fill is softer and dimmer, and the rim separates the subject from the background. In a playable world, the sun or main lamp is the key, the environment light is the fill, and a subtle rim helps the player and enemies stand out.
- **Image-based lighting** goes through `PMREMGenerator` into `scene.environment`. Render the image from the scene in Blender or make it in code, and use a downloaded one only if its license allows it. Its sun must match the key light in direction and color. Keep it small, because it's seen only as light and blurry reflections.
- **Shadows and occlusion** stay subtle: no black corners, no dark halos around objects and no shimmering edges. three.js has no built-in PCSS setting, so it needs a custom shadow shader. For ambient occlusion use GTAO (`GTAOPass` in the three.js add-ons), at half resolution when it is slow.
- **Planar reflections** draw the scene a second time. Use at most one at a time, at reduced resolution, only while it's in view, and leave out small details.
- **Volumetric light** is rendered at reduced resolution and only for the few lights that matter.
- **God rays** start at the sun or lamp and are blocked by whatever stands in front of it. Fade them out when the light leaves the screen, and keep them faint enough to see the path through.
- **Atmospheric scattering:** the `Sky` add-on in three.js is a good start. Take the fog color, sun color and environment image from the same sky, so the horizon has no visible seam. Redraw the sky only when the sun moves.
- **Volumetric clouds** are among the most expensive effects here. Render them at a quarter of the resolution or less with a limited number of steps, spread the work over several frames, and make their noise once at load. Only High and Ultra use them, and only when the sky is a real part of the view.
- **Day-for-night** changes the light, not just the brightness: a cool, dim moon as the key, a darker sky and environment image, denser fog, and warm lamps and windows switched on.

**How to build them: effects and finish**

- **Flow maps** point downstream and around obstacles. Blend two offset phases, so the water never visibly jumps or resets.
- **Particles** come from a fixed pool with a maximum count. Fade them where they meet surfaces.
- **FX simulations** run in Blender, never live in the browser. Bake smoke, fire and explosions to sprite sheets, and cloth or breaking objects to animations in the GLB. Match the effect's timing to the moment it hits or does damage in the game.
- **Bloom** applies only to things that give off light. White walls, bright sky and shiny floors must not glow.
- **Color grading** is one pass at the end, after tone mapping. Fix the lighting and materials first, because grading can't rescue them. Keep detail in the darkest and brightest areas, and keep the colors that mean something in the game (health, danger, teams) easy to tell apart.
- **Inverse kinematics** runs after the animation and only corrects it: cast a ray down from each foot, move the foot to the ground, lower the hips and bend the knee the right way. Blend it in and out, limit how far joints turn, and switch it off in the air. Two-bone math is enough for arms and legs. It never moves the character's collision or changes where an attack hits.
- **Motion blur** stays short and follows real movement, so a still camera gives a sharp picture. Keep the player, enemies ahead and the path readable, and never blur the HUD, menus or text. It always has its own switch in Settings → Graphics, and is off by default when the device asks for reduced motion.

**Combining them on one surface**

A convincing material is usually several techniques together. Work in this order: shape, color, small relief, shine, then light passing through. Adapt these examples to whatever the game needs:

| Surface | Color (noise) | Relief (normal map) | Shine (roughness, metalness) | Light through it |
| --- | --- | --- | --- | --- |
| Desert sand | Orange broken up with paler and redder patches and fine grain | Wind ripples, and cracks where it's dry | Very rough, not metal | None |
| Chrome bumper | Almost none, with a little dust in the corners | Faint scratches and dents | Very smooth and fully metal, rougher where it's dirty | None |
| Cloth flag | Faded patches and stains | Weave and stitching. Real geometry for the folds | Very rough, not metal | Strong. Glows with the sun behind it |
| Wet cave rock | Gray and brown, with moss in the hollows | Cracks and pits, over displaced large shapes | Rough when dry, smooth where it's wet | None |
| Leaves | Greens that vary from leaf to leaf | Veins | Medium rough, slightly waxy | Strong. Veins stay darker |
| Ice or slime | Subtle tint, cloudy patches | Soft bumps and cracks | Smooth, with frosted areas | Soft, brightest at thin edges |

**Quality bar**

- Every material is recognizable by its surface alone. Nothing looks like plastic unless it's meant to be plastic. Check under a bright and a dim light, and by moving a light or the camera around it: highlights should break up differently on each material.
- Give each scene a clear focal point, one main light direction, a consistent palette, and detail at three sizes: large shapes, medium forms and small surface detail.
- No plain gray boxes, stretched textures, visible texture repeats, floating objects or empty horizons in finished work.
- Effects support the game: the player can always read the path, enemies, items and controls, at night too. Bloom, motion blur and color grading never touch the HUD, menus or text.
- Compare screenshots at Low, Medium, High and Ultra, on desktop and at phone size, and fix what looks wrong before showing the user.
- Report draw calls, triangles and download size for the heaviest scene.

---

## 9. Testing

- Serve with a small Node static server from the repo root. `python -m http.server` on this machine resets parallel requests, so GLB/model loads fail with `ERR_CONNECTION_RESET`.
- Headless Chrome is at `C:/Program Files/Google/Chrome/Application/chrome.exe`. No puppeteer is installed; drive it with Node's built-in WebSocket over the DevTools protocol (`--remote-debugging-port`, `--use-angle=swiftshader` for WebGL).
- Coming Soon games redirect unless `localStorage["gabysArcade.previewUntil"]` is a future timestamp. Inject it with `Page.addScriptToEvaluateOnNewDocument` (or enter the PIN through the Home page card).
- Headless WebGL runs slower than real time, so wait on game state (for example, `phase === "play"`) instead of fixed delays.
- Test at a phone-sized viewport as well as desktop.
- For 3D games, test every graphics preset and switch (5.8): it applies during play, survives a reload and shows no console or shader errors. Headless Chrome renders in software, so its frame rate says nothing about a real phone. Ask the user to check the speed on one.
- For the splash screen (5.2), check that one tap requests full screen, then landscape, and starts the music, that a refused request still opens the menu, and that an upright phone can't reach the game. Headless Chrome can't really turn or go full screen, so stand in for `requestFullscreen` and `orientation.lock`, and ask the user to confirm on a real Android phone and iPhone.
- For every text field, test at 320 and 360 px wide and in phone landscape: focus the field and check that it's in the top part of the screen and that nothing overflows its box. Headless Chrome has no on-screen keyboard, so check the position both with no keyboard reported and with a simulated smaller `visualViewport`, and ask the user to confirm on a real phone.
- For the touch layout editor (5.7), drag and resize a control, save, reload the page and rotate the screen: the layout must come back the same, and Cancel and Restore default layout must work.
- For pausing (5.3), tap the pause button and press Esc in the settings and in the touch layout editor: the game clock must not move. Then resume, and check that the game runs and can be paused again.
- For the UI dimming (5.10), move the character behind each part of the UI and out again, on desktop and at phone size: only that part dims, it returns to normal without flickering, and the buttons are solid while paused.
- For loading in steps (5.9), check which files arrive before the Start Game button, start a level at once with slowed downloads, and make downloads fail: the menu must stay usable, and Try again must work once they succeed.
- For sound (5.5), headless Chrome can't show that Safari works. Check the code against the Safari list, simulate an `"interrupted"` context and a `navigator.audioSession`, and ask the user to confirm on a real iPhone: with the silent switch on, and after locking and unlocking the phone.
- Report test results honestly. If something couldn't be tested (real touch devices, audio, fullscreen, the live Supabase database), say so.

---

## 10. Environment

- Windows. The Bash tool is Git Bash and the PowerShell tool is Windows PowerShell 5.1; use each one's own syntax.
- `.mcp.json` configures the Blender MCP server. Pixel Craft Studio, Art Motion Studio and Sprite Stacker Studio connect through the user's own MCP settings.
