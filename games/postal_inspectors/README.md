Postal Inspectors : Mail Call

Created by Gaby Garcia

## Preview locally

From the repository root, start any static server:

```bash
python -m http.server 8000
```

Then open <http://localhost:8000/>. The VS Code **Live Server** extension or `npx serve .` also work.

## Images

The small images are on sprite sheets, so the game loads a few files instead of a hundred:

| Files in `assets/` | What's in them |
| --- | --- |
| `sprites/postal_sprites` (`.webp` + `.json`) | Characters, speech bubbles, effects, buttons and the score display (97 sprites) |
| `sprites/postal_loading_icons` (`.webp` + `.json`) | The three loading icons, which show while everything else loads |
| `background/`, `start_screen/`, `game_over/` and `loading/` | Full-screen pictures and the "rotate your phone" picture, one file each |

The original images and the Art Motion Studio sheet projects (`.artatlas`) are kept in a backup outside this repo. They are also in the Git history, in `art_source/` at commit `1a7967f`.

To add or replace a sprite:

1. Name the original image. The file name, without its ending, is the sprite's name in the game.
2. Open the sheet's `.artatlas` project from the backup in Art Motion Studio, and add the image or swap the old one for it.
3. Export over the two sheet files in `assets/sprites/`, keeping their names. Use WebP at 50% quality with `JSON (hash)` data, and leave rotation off, because the game doesn't turn sprites back.
4. For a new sprite, add its name to `ASSET_PATHS` in `script.js`.

To replace a full-screen picture, save a WebP copy at 80% quality and the same size over the old one.

## Sound on iPhone and iPad

Sound starts on the first tap and plays even with the silent switch on (iOS 16.4 or later), like a video would. To silence it, use the game's own sound settings. After a call or a locked screen, it comes back on the next tap at the latest.

## TODO
