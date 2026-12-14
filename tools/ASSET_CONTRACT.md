# HARROW — asset contract

The game is a three.js (WebGL2) third-person extraction-survival game for iPhone 15 Pro.
Everything here is consumed by code in `game/src`. Stick to it exactly; the engine maps
names, it does not guess.

## Look

Grounded, near-photoreal, post-invasion Earth ~7 weeks after alien tripod machines arrived.
Ash, fog, wet asphalt, abandoned and damaged (not cartoon) structures. Human things: worn,
real-world proportions, real dimensions. Alien things: dark smooth alloy, long elegant
insect-like limbs, cold cyan-white light. No stylised/low-poly look: bevel edges, add
secondary detail (frames, gutters, pipes, trim, panel seams), break silhouettes with damage.

## Global conventions

- glTF binary (`.glb`), metres, **Y up**, model "front" faces **+Z**, origin at ground centre
  of the footprint unless stated.
- Apply all transforms. No cameras/lights in files. No embedded textures at all.
- **Materials are referenced by NAME only.** The engine replaces every material with its own
  PBR material chosen by the material's name (list below). Give materials exactly these
  names; base colour in the file is only a preview.
- **UVs**: every mesh needs UV0. For tiling materials use box/cube projection at
  **1 UV unit = 1 metre** (world scale, no stretching). For "solid" materials UVs just need to exist.
- **Vertex colours**: every mesh has a `COLOR_0` attribute holding baked ambient occlusion
  as greyscale RGB (white = open, ~0.25 = deeply occluded) — bake AO (Cycles, to vertex
  colours) or approximate it; subdivide large flat faces enough that the AO gradient reads.
  If baking fails for a mesh fill white. Exported as glTF COLOR_0 (active colour attribute,
  `export_vertex_color='ACTIVE'` + `export_all_vertex_colors` as appropriate for Blender 5.3).
- Smooth shading with sharp edges where appropriate (export normals). No n-gon artefacts.
- Triangle budgets are hard limits (mobile GPU, many instances).
- Join meshes so each model exports as **few primitives as possible** (one mesh per
  material is ideal), unless separate nodes are explicitly requested.
- Python generator scripts live in `tools/blender/` and must be re-runnable headless with
  `python3 script.py` (bpy 5.3 is pip-installed as a module; there is no `blender` binary).
  Use the scratchpad dir for downloads/temp/renders, never the repo.

## Material names

Tiling (UV 1 unit = 1 m):
`concrete`, `concrete_dirty`, `asphalt`, `brick`, `plaster`, `roof_shingle`, `corrugated`,
`wood_planks`, `metal_rust`, `metal_plate`, `tiles_floor`, `dirt`, `rubble`, `alien_hull`

Solid:
`car_paint` (engine tints per instance), `metal_dark`, `metal_bare`, `chrome`, `rubber`,
`plastic_dark`, `glass` (dark, semi-transparent), `fabric` (engine tints), `paint_yellow`,
`paint_red`, `paint_white`, `paint_green_mil`, `wood_dark`, `cardboard`, `alien_joint`,
`bloom_crystal` (translucent teal alien growth)

Emissive:
`emit_warm`, `emit_red`, `emit_cyan`, `emit_white`

Characters / weapons:
`char_cloth_a` (jacket; engine tints per faction), `char_cloth_b` (trousers), `char_gear`
(webbing, pack, boots), `char_skin`, `char_mask_glass`, `char_rubber`, `gun_metal`,
`gun_polymer`, `gun_wood`

## Output locations

- `game/public/models/env/<name>.glb` + `game/public/models/env/manifest.json`
- `game/public/models/actors/<name>.glb` + `game/public/models/actors/manifest.json`
- `game/public/audio/music/*.mp3`, `game/public/audio/sfx/*.mp3`, `game/public/audio/manifest.json`
- Licences/attribution of anything downloaded: append to `CREDITS.md` at the repo root
  (source URL, author, licence). Only CC0 / public-domain / permissive licences that allow
  redistribution inside a game. Never anything that needs a login or payment.
