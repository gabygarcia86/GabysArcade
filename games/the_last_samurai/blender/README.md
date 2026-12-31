# Blender sources

Everything 3D in the game is built by the scripts in `pipeline/`, which save an editable `.blend`
here and export the GLB that the game loads. Nothing in this folder is published.

```text
blender/
├── characters/   hiroshi_kage_v2, the two villagers, and humans/ (the people under the clothes)
├── enemies/      samurai_v2, ninja_v2, heavy_samurai_v2, sumo_warrior_v2, elite_samurai_v2
├── bosses/       shadow_assassin_v2, iron_warlord_v2, crimson_blade_v2, dragon_general_v2, lord_akuma_v2
├── environment/  kit_village, kit_temple, kit_fortress, kit_trees, kit_rocks, kit_props, foliage_atlas
├── effects/      the fire, explosion and smoke simulations
├── exports/      full-size pictures, before they are compressed, and models_v1/ (the first characters' GLBs)
└── pipeline/     the scripts
```

The files without `_v2` are the first generation of characters. Their exported models are kept in
`exports/models_v1/`, which isn't published. The game no longer loads them, except
for the shared animations (`assets/animations/player/samurai_rig_actions.glb`), which came from them.

## Rebuilding

Run these from the game's folder. `blender` stands for Blender 5.3 or newer.

| To rebuild | Command |
| --- | --- |
| Characters (about 10 seconds each) | `blender --background --factory-startup --python blender/pipeline/characters.py -- [names]` |
| Scenery and props | `blender --background --factory-startup --python blender/pipeline/environment_kit.py -- [packs]` |
| Leaves, grass and flowers | `blender --background --factory-startup --python blender/pipeline/foliage_atlas.py`, then `python blender/pipeline/to_webp.py cutout blender/exports/foliage_atlas.png assets/textures/foliage.webp <size> <quality>` |
| Surfaces | `blender --background --factory-startup --python blender/pipeline/surfaces.py -- <folder with the Poly Haven scans> [names]` |
| Faces | `python blender/pipeline/face_atlas.py` |
| Fire, explosion, smoke | `blender --background --python blender/pipeline/fx_sim.py -- <work folder> [flame] [blast] [puff]`, then `fx_sheet.py` (see the game's README) |
| The people themselves | `humans.py`, in a Blender with the MPFB add-on |

**A script overwrites its own `.blend` and GLB.** Change the look in the script, or save hand edits
under a new name.

## Changing a character

- `pipeline/designs.py` says what everybody wears: one short function per character, with its colors.
- `pipeline/characters.py` knows how each piece of clothing and armour is made. Everything is built
  twice, in detail and in a light version for the Low and Medium presets.
- A material's name is `<surface>|<roughness>|<metalness>|<glow>`. The surface is one of the folder
  `assets/textures/surfaces`. Colors, with the soft shading baked in, are in the vertices.
- Space: metres, Y up, facing +Z, feet at the origin. The sword runs along +Z of the `weapon` bone.
- Look at the result with `--preview <folder>`, or in `tools/model-viewer.html`.
- A new character also needs a row in `CAST` in `js/models.js` and a place in `js/needs.js`.

The 22 bones are `hips, spine, chest, neck, head, upperArmL, lowerArmL, handL, offhand, upperArmR,
lowerArmR, handR, weapon, upperLegL, lowerLegL, footL, upperLegR, lowerLegR, footR, cape1, cape2, cape3`.

## Editing an animation

Open a first-generation file, for example `enemies/samurai.blend`, edit the action and export the
library again: select `<type>_rig`, delete the mesh in a copy
of the file, and export with *Animation* on (mode "Actions") to
`assets/animations/player/samurai_rig_actions.glb`. Action names must stay the same; the game
looks clips up by name.

Many clips are made in `js/animations.js` instead, and their copies in the GLB aren't used. `MADE_HERE`
in that file lists them: walking and running (`stride()` keeps the feet matched to the ground speed),
the roll and backflip (`tumble()` keeps a rolling body on the ground), and the attacks, reactions and
sumo moves where an arm reaches out to the side. To use an edited GLB clip, take its name off the list.
