"""Builds the flying saucer that visits in Zen Mode: one detailed version and a simple one for far away.
Saves ../vehicles/vehicle_ufo.blend and exports the raw GLB.
  blender -b --factory-startup -P ufo_build.py -- [folder for a check picture]
Then run: node pack_models.mjs ufo
Several of them fly at once, so each version is one small mesh. The brushed silver, the seams between the plates, the
portholes and the lights are all made by the game's shader (world/Ufos.js), from where a point is on the saucer. For
that, the UV map says which part a point belongs to (u: number / 16) and, for lamps, which one it is (v: 0 to 1
around the saucer). 14 m across. The origin is in the middle of the rim, up is z."""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
from mathutils import Vector

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
GAME = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
TAU = math.tau
HULL, TRIM, PORTS, GLASS, LAMP, BULB, BEACON = range(7)  # the parts
LOOK = {HULL: ('ufo_silver', (.78, .80, .83), .22, 1, 0), TRIM: ('ufo_trim', (.20, .21, .24), .38, 1, 0), PORTS: ('ufo_ports', (1, .78, .36), .4, 0, 3), GLASS: ('ufo_glass', (.20, .75, .80), .06, 0, .5),
        LAMP: ('ufo_lamp', (.75, .95, 1), .3, 0, 8), BULB: ('ufo_bulb', (.25, .85, 1), .3, 0, 6), BEACON: ('ufo_beacon', (1, .18, .12), .3, 0, 6)}


class Mesh:
    def __init__(self):
        self.v, self.f, self.part, self.uv = [], [], [], []

    def face(self, ids, part, k):
        self.f.append(ids)
        self.part.append(part)
        self.uv.append(k)

    # A ring of faces around an axis. rows: (distance from the axis, height), from the bottom to the top. Every call makes
    # its own points, so the edge between two calls stays sharp and everything inside one is smooth.
    def lathe(self, rows, n, part, k=.5, m=None, turn=0):
        rings = []
        for r, z in rows:
            ring = []
            for s in range(1 if r == 0 else n):
                a = (s + turn) / n * TAU
                p = Vector((math.cos(a) * r, math.sin(a) * r, z))
                self.v.append(m @ p if m else p)
                ring.append(len(self.v) - 1)
            rings.append(ring)
        for a, b in zip(rings, rings[1:]):
            for s in range(n):
                t = (s + 1) % n
                if len(a) == 1:
                    self.face((a[0], b[t], b[s]), part, k)
                elif len(b) == 1:
                    self.face((a[s], a[t], b[0]), part, k)
                else:
                    self.face((a[s], a[t], b[t], b[s]), part, k)

    def make(self, name):
        me = bpy.data.meshes.new(name)
        me.from_pydata([tuple(v) for v in self.v], [], self.f)
        for part in range(len(LOOK)):
            me.materials.append(look(part))
        uv = me.uv_layers.new(name='part')
        for p, part, k in zip(me.polygons, self.part, self.uv):
            p.material_index, p.use_smooth = part, True
            for i in p.loop_indices:
                uv.data[i].uv = (part / 16, k)
        me.update()
        o = bpy.data.objects.new(name, me)
        bpy.context.scene.collection.objects.link(o)
        return o


def look(part):
    name, color, rough, metal, glow = LOOK[part]
    m = bpy.data.materials.get(name)
    if not m:
        m = bpy.data.materials.new(name)
        m.use_nodes = True
        b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
        b.inputs['Base Color'].default_value = (*color, 1)
        b.inputs['Roughness'].default_value, b.inputs['Metallic'].default_value = rough, metal
        b.inputs['Emission Color'].default_value, b.inputs['Emission Strength'].default_value = (*color, 1), glow
    return m


# Turns z to a direction, at a point
def stand(p, d):
    return Matrix.Translation(p) @ Vector(d).to_track_quat('Z', 'Y').to_matrix().to_4x4()


reset()
# ---------------------------------------------------------------- Up close
near = Mesh()
near.lathe([(0, -1.66), (.72, -1.58), (1.22, -1.36)], 16, LAMP)
near.lathe([(1.22, -1.30), (1.50, -1.48), (1.84, -1.20)], 24, TRIM)
near.lathe([(1.84, -1.20), (3.9, -.90), (6.30, -.30)], 32, HULL)
near.lathe([(6.30, -.30), (6.88, -.13), (7.0, .06), (6.36, .32)], 32, TRIM)
near.lathe([(6.36, .32), (4.9, .62), (3.7, 1.02), (2.94, 1.56)], 32, HULL)
near.lathe([(2.94, 1.56), (2.86, 2.12)], 24, PORTS)
near.lathe([(2.86, 2.12), (2.40, 2.28)], 24, HULL)
near.lathe([(2.40, 2.22), (2.16, 3.02), (1.34, 3.70), (0, 3.98)], 16, GLASS)
near.lathe([(.05, 3.96), (.03, 4.42)], 3, TRIM)
near.lathe([(0, 4.38), (.13, 4.50), (0, 4.64)], 5, BEACON)
slope = Vector((-.24, 0, -1)).normalized()
for i in range(12):  # lamps in a ring under the rim
    turn = Matrix.Rotation((i + .5) / 12 * TAU, 4, 'Z')
    near.lathe([(.36, -.03), (.26, .16), (0, .24)], 6, BULB, (i + .5) / 12, turn @ stand((5.45, 0, -.50), (.24, 0, -1)))
for i in range(3):  # three round feet, as on every proper saucer
    near.lathe([(.62, -.10), (.46, .34), (0, .52)], 8, HULL, .5, Matrix.Rotation((i + .25) / 3 * TAU, 4, 'Z') @ stand((3.45, 0, -.96), (.10, 0, -1)))
near = near.make('ufo')

# ---------------------------------------------------------------- Far away: the same outline
far = Mesh()
far.lathe([(0, -1.60), (1.5, -1.36)], 8, LAMP)
far.lathe([(1.5, -1.36), (6.30, -.30)], 16, HULL)
far.lathe([(6.30, -.30), (7.0, .05), (6.36, .32)], 16, TRIM)
far.lathe([(6.36, .32), (2.94, 1.50)], 16, HULL)
far.lathe([(2.94, 1.50), (2.80, 2.20)], 10, PORTS)
far.lathe([(2.80, 2.20), (1.9, 3.30), (0, 3.98)], 10, GLASS)
far = far.make('ufo_far')

ALL = [near, far]
for o in ALL:
    print('UFO', o.name, tris(o), 'triangles', [round(v, 2) for v in o.dimensions])
save(os.path.join(GAME, 'blender', 'vehicles', 'vehicle_ufo.blend'))
if ARGS:
    far.location.x = 17
    shots(os.path.join(ARGS[0], 'ufo.jpg'), [((8.5, 0, .5), (.2, -1, -.35), 42), ((0, 0, 1), (.3, -1, .35), 26)], size=(900, 460), lens=70, samples=32)
    far.location.x = 0
for o in ALL:  # one material for the game, so that each version is one draw call
    o.data.materials.clear()
    o.data.materials.append(look(HULL))
    for p in o.data.polygons:
        p.material_index = 0
export(os.path.join(GAME, 'blender', 'exports', 'vehicle_ufo_raw.glb'), ALL)
print('DONE')
