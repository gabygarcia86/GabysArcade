Postal Inspectors : Mail Call

Created by Gaby Garcia

## Preview locally

From the repository root, start any static server:

```bash
python -m http.server 8000
```

Then open <http://localhost:8000/>. The VS Code **Live Server** extension or `npx serve .` also work.

## Images

The game loads WebP copies from `assets/`. The original PNGs and JPGs are in `art_source/images/`, in the same folders, and aren't published. To add or replace an image:

1. Keep the original in `art_source/images/`.
2. Save a WebP copy at 80% quality and the same size in the matching `assets/` folder.
3. For a new image, add its path to `ASSET_PATHS` in `script.js`.

## TODO

