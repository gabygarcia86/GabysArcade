3D Wonder Studio

## Shape and template pictures

The 27 pictures of shapes, fun parts and templates are on one sprite sheet: `assets/sprites/wonder_thumbs.webp`, with `wonder_thumbs.json` listing where each one is. `js/thumbs.js` cuts them out.

The original PNGs and the Art Motion Studio project (`wonder_thumbs.artatlas`) are kept in a backup outside this repo. They are also in the Git history, in `art_source/` at commit `7376c69`.

To add or replace a picture:

1. Make the original 176 × 176. Its name is `shape-`, `part-` or `template-` followed by the item's id in the code.
2. Open the `.artatlas` project from the backup in Art Motion Studio, and add the image or swap the old one for it.
3. Export over the two files in `assets/sprites/`, keeping their names. Use WebP at 50% quality with `JSON (hash)` data, and leave rotation off.

## Todo
