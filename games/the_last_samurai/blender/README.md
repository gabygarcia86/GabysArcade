# Blender sources

Every character in the game has an editable Blender project here, and the game plays the GLB
exported from it.

```text
blender/
├── characters/   hiroshi_kage.blend, plus hiroshi_kage_worn1-3.blend (battle-worn armour stages)
├── enemies/      samurai, ninja, heavy_samurai, sumo_warrior, elite_samurai
├── bosses/       shadow_assassin, iron_warlord, crimson_blade, dragon_general, lord_akuma
├── pipeline/     refine_character.py, the script that builds all of the above
├── environments/ (empty: scenery is still built in code, see js/environments.js)
└── props/        (empty: breakables are still built in code, see js/destructibles.js)
```

Each `.blend` contains:

- `<type>_rig`: the shared 22-bone skeleton (`hips, spine, chest, neck, head, upperArmL,
  lowerArmL, handL, offhand, upperArmR, lowerArmR, handR, weapon, upperLegL, lowerLegL, footL,
  upperLegR, lowerLegR, footR, cape1, cape2, cape3`).
- `<type>_mesh`: the skinned mesh, with three materials: `matte` (cloth and skin), `metal`
  (lacquered armour and blades) and, on bosses, `glow` (emissive eyes and blade edges). Colours
  live in the `Color` attribute with ambient occlusion baked in, and an `EdgeBevel` modifier
  chamfers hard edges.
- All 53 actions (`idle`, `run`, `slash1`, `heavy`, `block`, `dodge`, `e_combo`, `roar` and so
  on), kept with a fake user so they're never lost.

## What the game loads

| File | Contents | Size |
| --- | --- | --- |
| `assets/models/player/hiroshi_kage*.glb` | Hiroshi and his three worn stages | ~130 KB each |
| `assets/models/enemies/*.glb` | The five enemy types | 70-140 KB each |
| `assets/models/bosses/*.glb` | The five bosses | 80-170 KB each |
| `assets/animations/player/samurai_rig_actions.glb` | The rig and all 53 actions, shared by everyone | ~480 KB |

Character GLBs hold mesh, skin and vertex colours only, compressed with Draco (decoded in the
game with `THREE.DRACOLoader`). Animations live once in the shared library, because every
character uses the same skeleton. The game plays only the rotations (and the hips height) from
it, so bigger rigs like the Iron Warlord keep their broader shoulders. Models are downloaded
per level, only for the characters that level uses.

`assets/models/manifest.json` switches each model on. Clear a path there and the game falls
back to the built-in code model for that character; if the animation library is missing, the
built-in clips in `js/animations.js` are used. Both fallbacks are automatic.

## Editing a model

1. Open the `.blend`, for example `blender/enemies/samurai.blend`.
2. Model, sculpt, repaint the `Color` attribute or add textures. Keep the bone names, and keep
   the sword parented to the `weapon` bone with the blade along its forward axis (sword trails
   are drawn from it). 1 unit = 1 metre, feet at the origin, facing forward.
3. File > Export > glTF 2.0 (.glb) to the matching file in `assets/models/`, with: *Format* glTF
   Binary, *Include* Visible Objects, *Data* Mesh with Apply Modifiers, Vertex Color "Material",
   Skinning on, *Animation* off, *Compression* on. Reload the game.

Budget: about 8,000-10,000 triangles per character and one to three materials. Textures up to
1024 × 1024 are fine, and the exporter writes them into the GLB.

## Editing an animation

Edit the action in any character's `.blend` (they all share the same rig), then export the
library again: either re-run the pipeline below, or select `<type>_rig`, delete the mesh in a copy
of the file, and export with *Animation* on (mode "Actions") to
`assets/animations/player/samurai_rig_actions.glb`. Action names must stay the same; the game
looks clips up by name.

## Rebuilding everything with the pipeline

`pipeline/refine_character.py` rebuilds every `.blend` and GLB from fresh exports of the code
models, in about 20 seconds:

1. Serve the site and open `tools/model-viewer.html`. Export each character as a GLB with the
   **Export selected as GLB** button into one folder, named `<type>.glb` (`hiroshi`, `samurai`,
   `ninja`, `heavy`, `sumo`, `elite`, `shadow_assassin`, `iron_warlord`, `crimson_blade`,
   `dragon_general`, `lord_akuma`). For the worn stages, export Hiroshi with `?wear=1` (2, 3) in
   the URL and save them as `hiroshi_w1.glb` and so on.
2. In Blender's Python console or Text Editor:

   ```python
   RAW_DIR = r"C:/path/to/that/folder"
   REFINE_TYPES = None          # or a list such as ["samurai", "ninja"]
   exec(open(r"E:/GIT/GabysArcade/games/the_last_samurai/blender/pipeline/refine_character.py").read())
   ```

The script imports each export, welds and smooths it (sharp above 40°), builds the PBR
materials, bakes Cycles ambient occlusion into the vertex colours with a lighter wear highlight
on convex metal edges, adds the edge bevel, saves the `.blend`, exports the Draco GLB, and
finally exports the shared animation library. Running it overwrites hand edits in those files,
so use it for a fresh start, not after you've refined a model by hand.
