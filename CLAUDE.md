# Claude rules for Gaby's Arcade

A static HTML5 games-and-apps site served by GitHub Pages from `main` (root). There's no site framework and no build step: **whatever is pushed to `main` is live.** `README.md` is the full how-to for the site (catalog, Coming Soon, icons, contact forms). Read the relevant section there before changing site-level behavior, and keep it up to date when that behavior changes.

**How to use this file:** sections 1–4 apply to every change. Section 5 lists what every game must have. Sections 6–7 cover online features. Section 8 covers making art, models and animation. Section 9 covers testing.

---

## 1. Repository layout

- `data/catalog.js`: the single list of every game and app. Cards are generated from it, never written by hand in the HTML.
- `data/site-config.js`: Formspree endpoint and Coming Soon PIN hash.
- `assets/`: the arcade shell's shared CSS/JS (`core.js`, `layout.js`, `arcade.js`, `coming-soon-guard.js`, ...). It's for the site, not for individual games.
- `games/<folder>/` and `apps/<folder>/`: one self-contained project each, with `index.html`, `icon/`, a `README.md`, and usually `leaderboard.sql`.
- `tools/check-catalog.mjs`: validates the catalog against the folders.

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
├── blender/              Editable .blend files and Blender pipeline scripts
├── art_source/           Editable 2D projects from the art apps (see 8.2)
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
- **Don't publish a Coming Soon game unless asked.** Moving a game out of Coming Soon (editing its `<title>`) makes it public on the next push.
- Don't change `data/site-config.js` (PIN hash, Formspree endpoint) or the root `supabase/` folder unless asked.
- **Never commit secrets.** The Supabase publishable key (`sb_publishable_…`) is public by design. Service-role keys, `sb_secret_…` keys, passwords, `.env` files and personal email addresses are not. Only Edge Functions use the service-role key, and Supabase gives it to them automatically.
- No build step for the site or for any game: every game must run from its files exactly as committed. A game may have a `package.json` for Node tooling and tests only (as Droid Factory does), never for something the browser needs.
- Make original characters, art, models and music. Don't copy assets from other games or commit reference images you don't have the rights to.

---

## 4. Adding or changing a game

Follow README "Add a new game". In short:

- `games/<folder>/index.html` with a `<title>`, plus a catalog entry in `data/catalog.js` whose `title` matches that `<title>` exactly.
- New games start as Coming Soon: `<title>Coming Soon - Name</title>` in both places, and `<script src="../../assets/js/coming-soon-guard.js"></script>` right after the `<title>`.
- `categories` is always a list. `added` is a real `YYYY-MM-DD` date or `""`.
- All paths are relative. A game's link back to the arcade is `../../index.html`.
- Libraries are plain ES modules. three.js comes from jsDelivr through an import map (`"three": "https://cdn.jsdelivr.net/npm/three/build/three.module.js"`) or from a copy in the game's own folder. Follow the game's existing approach; don't add a new CDN dependency without a reason.
- Keep the game's `README.md` current: how to play, controls, how to run it, Supabase setup, how to add music.

---

## 5. Game consistency rules (every game)

New games must meet all of these. When working on an existing game that's missing one, point out the gap and offer to add it; don't retrofit it unasked.

### 5.1 Mobile and desktop

- Works on phones, tablets and desktop: a viewport meta tag, touch or pointer controls alongside keyboard, and UI that fits small screens in portrait and landscape.
- Touch targets are at least 44 × 44 CSS pixels. Check the mobile layout whenever UI changes.

### 5.2 Full screen

- The game supports full screen mode.
- It goes full screen at the first opportunity after it loads. Browsers only allow `requestFullscreen()` during a user gesture, so request it on the first tap, click or key press (for example, the start screen's Play or "tap to start"), not on page load.
- Where the Fullscreen API isn't available (iPhone Safari), fill the viewport with CSS instead and don't show an error. `games/droid_factory/src/core/fullscreen.js` is a working example.

### 5.3 Gameplay controls

- During gameplay, the **top-right corner** always shows three buttons: **pause**, **sound mute** and **full screen**.
- They must not overlap other HUD elements or touch controls, and their state must be visible (muted icon, exit-fullscreen icon).
- Pausing stops the game loop, timers and physics. Mute stops all music and sound effects and is remembered in `localStorage`.

### 5.4 Leaderboard

Every game has an online leaderboard on Supabase.

- **Main menu:** a Leaderboard button opens it.
- **Game over:** the player can submit their score, then sees the leaderboard with their entry highlighted.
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
- Consider mobile performance in every decision: draw calls, polygon counts, texture sizes, number of audio files loaded at start.

---

## 8. Art, models and animation

Claude has desktop art apps available through MCP: **Blender**, **Pixel Craft Studio** and **Art Motion Studio** (Sprite Stacker Studio when it's connected). Use them to make real, polished, original assets for HTML5 games. Every asset has an editable source file kept in the repo and an optimized export that the game loads.

### 8.1 Rules for every asset

- **Workflow:** Create → Preview → Inspect → Refine → Optimize → Export → Integrate → Test. Look at your work (`look`, `pcs_view_canvas`, `view_canvas`, `preview_animation`) and fix what you see before moving on. Don't rush; prioritize polished silhouettes, clean materials and a consistent art direction across the game.
- **Non-destructive:** keep source projects fully editable (layers, groups, frames, timelines, slices, materials). Never flatten or merge the source because you're exporting.
- **Keep source and exports apart:** sources go in `blender/` or `art_source/`, exports in `assets/`. Never export over a source file.
- **Never overwrite or delete** existing assets or sources without permission (see 3). Resolve filename clashes with a new name, never by replacing.
- **Preserve** transparency, original dimensions (unless resizing was asked for) and animation timing.
- **Optimize every export the game loads.** Sprite sheets, textures and models should be as small as possible while still looking good: pack sprite sheets tightly with trimmed frames, use palette PNG for pixel art and WebP or compressed PNG for painted art, size textures to how large they appear on screen (power-of-two where the engine needs it), and reuse materials and atlases. Report the file sizes.
- **Validate exports:** confirm each file exists, opens, has the expected dimensions and frame count, and loads in the game. Tell the user if any export failed.
- **Be honest about what a file is.** Say when a texture map was generated or estimated rather than painted. Never present a flat image as a 3D model. Don't claim an export works in an engine unless you've checked that it does.
- **Pass on warnings** the tools return, including exports marked experimental.
- Don't commit app caches, temporary files or the apps' automatic backups. Commit only the editable source and the final exports.

### 8.2 Where files go

| What | Where |
| --- | --- |
| Blender files and pipeline scripts | `games/<folder>/blender/<category>/` |
| Pixel Craft Studio projects | `games/<folder>/art_source/pixel_craft/<category>/` |
| Art Motion Studio projects (`.ams`) | `games/<folder>/art_source/art_motion/<category>/` |
| Sprite Stacker Studio projects (`.sss`) | `games/<folder>/art_source/sprite_stacker/<category>/` |
| GLB models | `games/<folder>/assets/models/<category>/` |
| Sprite sheets with JSON, frames, slices | `games/<folder>/assets/sprites/<category>/` |
| Texture maps | `games/<folder>/assets/textures/<asset_name>/` |
| UI art | `games/<folder>/assets/ui/` |

- Categories: `characters`, `enemies`, `bosses`, `weapons`, `items`, `props`, `vehicles`, `environment`, `tilesets`, `backgrounds`, `effects`, `ui`. Create only the folders the game uses.
- Exports are for HTML5 and three.js only. Don't create Unity, Unreal or Godot export folders.
- The art apps can only write to folders the user has allowed. If the game folder isn't allowed, export to the app's export folder and copy the files in, or ask the user to allow it.

### 8.3 File naming

Use lowercase `snake_case`: `<category>_<name>_<variant>`, numbered with three digits where order matters.

```text
character_knight.blend           character_knight.glb
character_knight_idle.png        character_knight_idle.json
enemy_slime_attack.png           effect_explosion_001.png
tileset_forest.png               ui_healthbar.png
texture_metal_albedo.png         texture_metal_normal.png
character_knight_slice_001.png   character_knight_v2.glb
```

Never use generic names such as `untitled`, `new_sprite_12`, `final_final` or `image3`.

### 8.4 Blender: 3D models

1. Make real 3D models: proper geometry, materials, textures, lighting and UV mapping, never flat images pretending to be 3D.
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
- Before exporting, check for empty, duplicate or missing frames, wrong frame order, sprite sheet misalignment, unexpected background colors and accidental scaling.
- Save the project (`pcs_save_project`) into `art_source/pixel_craft/` when the work is worth keeping.

### 8.6 Art Motion Studio: illustration, texture maps and skeletal animation

- Draw large flat shapes first and details after, on separate, named layers. Check with `view_canvas`.
- **Characters for animation:** one layer per body part, hidden areas painted in full (an upper arm continues under the sleeve), joints set as pivots, then build bones and animations. Check with `preview_animation`.
- **Texture maps:** related maps (albedo, normal, height, roughness, metallic, emission, AO) share the same dimensions and are exported together into one folder per asset. Don't treat ordinary artwork as physically accurate material data, and say when a map was generated or estimated.
- **Animation exports:** sprite sheets or PNG sequences for the game. GIF, WebP or video only for previews. Exporting must never change the source timeline.
- Check `get_supported_runtimes` before exporting skeletal data, and tell the user about exports marked experimental. Spine data needs a Spine license to be used with the Spine Runtimes.
- Warn before any export that flattens, converts or compresses something the format can't keep, and explain what will be lost. Never lower quality silently.

### 8.7 Sprite Stacker Studio: 2.5D stacked models

There's no MCP connection for it yet. When the user provides its files, or a connection is added:

- Keep the editable `.sss` project, with every slice, its order, depth and spacing, the pivots and the orientation.
- Number slices in stacking order (`<asset>_slice_001.png`) and export them as transparent PNGs with a `SliceManifest.json` (filename, index, dimensions, x/y/z position, spacing, model).
- A GLB export must be the actual stacked model with correct depth and positions, never a flat image labelled 3D. Check that it loads in three.js.
- For a custom sprite-stacking renderer, export enough metadata to rebuild the model exactly. The game shouldn't have to guess anything that wasn't exported.

### 8.8 Asset check before integrating

- [ ] Editable source saved in `blender/` or `art_source/`, export saved in `assets/`
- [ ] Descriptive `snake_case` names, no overwritten files
- [ ] Dimensions, frame counts, slice order and pivots correct
- [ ] Transparency kept, no unwanted smoothing on pixel art
- [ ] Related texture maps all the same size
- [ ] File sizes optimized and reported
- [ ] Loads and looks right in the game, on mobile too, and nothing that worked before is broken

---

## 9. Testing

- Serve with a small Node static server from the repo root. `python -m http.server` on this machine resets parallel requests, so GLB/model loads fail with `ERR_CONNECTION_RESET`.
- Headless Chrome is at `C:/Program Files/Google/Chrome/Application/chrome.exe`. No puppeteer is installed; drive it with Node's built-in WebSocket over the DevTools protocol (`--remote-debugging-port`, `--use-angle=swiftshader` for WebGL).
- Coming Soon games redirect unless `localStorage["gabysArcade.previewUntil"]` is a future timestamp. Inject it with `Page.addScriptToEvaluateOnNewDocument` (or enter the PIN through the Home page card).
- Headless WebGL runs slower than real time, so wait on game state (for example, `phase === "play"`) instead of fixed delays.
- Test at a phone-sized viewport as well as desktop.
- Report test results honestly. If something couldn't be tested (real touch devices, audio, fullscreen, the live Supabase database), say so.

---

## 10. Environment

- Windows. The Bash tool is Git Bash and the PowerShell tool is Windows PowerShell 5.1; use each one's own syntax.
- `.mcp.json` configures the Blender MCP server. Pixel Craft Studio and Art Motion Studio connect through the user's own MCP settings.
