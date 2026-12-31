# Simulates a burst of powder snow with Blender's smoke solver and packs it into one animated sheet:
#   blender -b --factory-startup --python powder_sim.py -- <folder for the sheet> <folder for the cache>
# Red and green: which way the cloud's surface faces, blue: how thick it is, alpha: how much it covers.
# The game lights it with its own sun (see js/effects/powder.js), so no light is baked in.
import bpy, sys, os, math
import numpy as np
from mathutils import Vector

OUT, CACHE = sys.argv[sys.argv.index('--') + 1:][:2]
RES, COLS, ROWS, CELL, HIGH = 120, 6, 5, 168, 112
FRAMES, LAST = COLS * ROWS, 50

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene; sc.frame_start = 1; sc.frame_end = LAST + 2; sc.render.fps = 30
sc.gravity = (0, 0, -9.81)

def cube(name, size, at):
    bpy.ops.mesh.primitive_cube_add(size=1, location=at); o = bpy.context.object; o.name = name; o.scale = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True); return o

dom = cube('domain', (4, 4, 8 / 3), (0, 0, 4 / 3))
m = dom.modifiers.new('fluid', 'FLUID'); m.fluid_type = 'DOMAIN'; d = m.domain_settings
d.domain_type = 'GAS'; d.resolution_max = RES; d.cache_directory = CACHE; d.cache_type = 'ALL'; d.cache_frame_start = 1; d.cache_frame_end = LAST + 2
d.alpha = 0.35; d.beta = 0.0; d.vorticity = 0.6; d.use_dissolve_smoke = True; d.dissolve_speed = 60; d.use_noise = False
d.use_collision_border_bottom = True
for side in ('front', 'back', 'left', 'right', 'top'): setattr(d, f'use_collision_border_{side}', False)

# Lumps of snow thrown up and outward, each a little different
rng = np.random.default_rng(5)
for i in range(22):
    a = i * 2.4 + rng.uniform(-.25, .25); q = rng.uniform(0, 1); up = 4 + 9 * q; out = 8.5 - 6 * q + rng.uniform(-1, 1)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=8, radius=rng.uniform(.09, .17), location=(math.cos(a) * (.1 + i * .02), math.sin(a) * (.1 + i * .02), .17)); o = bpy.context.object
    f = o.modifiers.new('fluid', 'FLUID'); f.fluid_type = 'FLOW'; s = f.flow_settings; s.flow_type = 'SMOKE'; s.flow_behavior = 'INFLOW'; s.density = 1.8; s.temperature = -0.3
    s.use_initial_velocity = True; s.velocity_coord = (math.cos(a) * out, math.sin(a) * out, up); s.velocity_normal = 0
    end = int(rng.integers(3, 7)); s.use_inflow = True; s.keyframe_insert('use_inflow', frame=1); s.use_inflow = False; s.keyframe_insert('use_inflow', frame=end)

bpy.context.view_layer.objects.active = dom; dom.select_set(True)
bpy.ops.fluid.bake_all()

def shape_of(evaluated):
    ds = evaluated.modifiers['fluid'].domain_settings; n = tuple(ds.domain_resolution); g = np.array(ds.density_grid, np.float32)
    return g.reshape(n[2], n[1], n[0]) if g.size else np.zeros((n[2], n[1], n[0]), np.float32)

def grow(a, n0, n1): # smooth resampling
    for axis, n in ((0, n0), (1, n1)):
        m_ = a.shape[axis]; t = np.clip((np.arange(n) + .5) / n * m_ - .5, 0, m_ - 1); i = np.floor(t).astype(int); j = np.minimum(i + 1, m_ - 1); w = (t - i); w = w * w * (3 - 2 * w); w = w.reshape((-1, 1) if axis == 0 else (1, -1))
        a = np.take(a, i, axis) * (1 - w) + np.take(a, j, axis) * w
    return a

sheet = np.zeros((ROWS * HIGH, COLS * CELL, 4), np.float32); sheet[..., 0:2] = .5
for f in range(FRAMES):
    sc.frame_set(round(2 + f * (LAST - 2) / (FRAMES - 1))); g = shape_of(dom.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    # Look at it from the side: how much each cell in depth adds to what is seen, front to back
    dens = g * (4 / RES) * 7.0; before = np.cumsum(dens, axis=1) - dens; seen = np.exp(-before) * (1 - np.exp(-dens)); alpha = seen.sum(1); thick = 1 - np.exp(-dens.sum(1) * .45)
    s = g.copy()
    for _ in range(2):
        for ax in range(3): s = (np.roll(s, 1, ax) + 2 * s + np.roll(s, -1, ax)) / 4
    gz, gy, gx = np.gradient(s); L = np.sqrt(gx ** 2 + gy ** 2 + gz ** 2) + 1e-5; w = seen / (alpha[:, None, :] + 1e-5)
    nx = (-gx / L * w).sum(1); nz = (-gz / L * w).sum(1)
    h, wd = alpha.shape; pic = np.stack([nx * .5 + .5, nz * .5 + .5, thick, alpha], -1)
    cell = np.stack([grow(pic[..., k], HIGH, CELL) for k in range(4)], -1) # the ground is at the bottom edge
    # Nothing may touch the edges of its own picture
    e = np.minimum(np.arange(CELL), np.arange(CELL)[::-1]) / 14; v = np.arange(HIGH); cell[..., 3] *= np.clip(e, 0, 1)[None, :] * np.clip((HIGH - 1 - v) / 14, 0, 1)[:, None] * np.clip(v / 6, 0, 1)[:, None]
    r, c = ROWS - 1 - f // COLS, f % COLS; sheet[r * HIGH:(r + 1) * HIGH, c * CELL:(c + 1) * CELL] = np.clip(cell, 0, 1)
    print('frame', f, 'max', round(float(g.max()), 2), 'cover', round(float(alpha.mean()), 3))

img = bpy.data.images.new('powder_burst', COLS * CELL, ROWS * HIGH, alpha=True, float_buffer=False); img.colorspace_settings.name = 'Non-Color'; img.alpha_mode = 'CHANNEL_PACKED'
img.pixels.foreach_set(sheet.ravel()); img.filepath_raw = os.path.join(OUT, 'powder_burst.png'); img.file_format = 'PNG'; img.save(); print('done', img.filepath_raw)
