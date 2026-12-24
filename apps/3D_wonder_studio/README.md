3D Wonder Studio

## Shape and template pictures

The 27 pictures of shapes, fun parts and templates are on one sprite sheet: `assets/sprites/wonder_thumbs.webp`, with `wonder_thumbs.json` listing where each one is. `js/thumbs.js` cuts them out.

The original PNGs are in `art_source/images/thumbs/` and the Art Motion Studio project is `art_source/art_motion/sprites/wonder_thumbs.artatlas`. Neither is published.

To add or replace a picture:

1. Put the original in `art_source/images/thumbs/` (176 × 176). Its name is `shape-`, `part-` or `template-` followed by the item's id in the code.
2. Open the `.artatlas` project in Art Motion Studio, and add the image or swap the old one for it.
3. Export over the two files in `assets/sprites/`, keeping their names. Use WebP at 50% quality with `JSON (hash)` data, and leave rotation off.

## Todo
