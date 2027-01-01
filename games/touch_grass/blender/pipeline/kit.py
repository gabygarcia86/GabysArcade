"""Mesh tools for Touch Grass. Every hard-surface part is a grid of quads ("loft", "dome", "lathe"),
so panel seams, raised plates and light strips can be cut along clean loops instead of with booleans.
Blender axes: x is the robot's left, -y is its front, z is up. Units are metres."""
import bpy, bmesh, math, os
import numpy as np
from mathutils import Matrix, Vector

MATS = ['shell', 'trim', 'accent', 'joint', 'glow', 'visor', 'decal', 'rubber']
IDX = {n: i for i, n in enumerate(MATS)}


def pchip(values, sub):
    """Smooth curve through the rows of `values` that never overshoots, `sub` steps between rows."""
    P = np.asarray(values, float)
    n = len(P)
    if sub <= 1 or n < 3:
        return P
    d = np.diff(P, axis=0)
    m = np.zeros_like(P)
    m[0], m[-1] = d[0], d[-1]
    for i in range(1, n - 1):
        a, b = d[i - 1], d[i]
        same = a * b > 0
        m[i] = np.where(same, 2 * a * b / np.where(same, a + b, 1), 0)
    out = []
    for i in range(n - 1):
        for k in range(sub):
            t = k / sub
            out.append((2 * t**3 - 3 * t**2 + 1) * P[i] + (t**3 - 2 * t**2 + t) * m[i] + (-2 * t**3 + 3 * t**2) * P[i + 1] + (t**3 - t**2) * m[i + 1])
    out.append(P[-1])
    return np.array(out)


def rot(axis, deg):
    return Matrix.Rotation(math.radians(deg), 4, axis)


def at(x=0, y=0, z=0):
    return Matrix.Translation((x, y, z))


# Turns something built along z so that it runs along another axis.
ALONG_X = Matrix(((0, 0, 1, 0), (1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 0, 1)))
ALONG_FRONT = Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))  # z -> -y, y -> up


class B:
    """One piece under construction. Faces remember where they are: u is the angle from the front in
    degrees (-180 to 180, positive toward the robot's left), v counts the rows that were given."""

    def __init__(self):
        self.bm = bmesh.new()
        f = self.bm.faces.layers.float
        self.u, self.v = f.new('u'), f.new('v')
        self.base = self.bm.faces.layers.int.new('base')
        p = self.bm.verts.layers.float
        self.pu, self.pv = p.new('pu'), p.new('pv')
        self.uv = self.bm.loops.layers.uv.new('UVMap')

    # ---- shapes
    def grid(self, rows, params, mat='shell', close=True, us=None, flip=False):
        """rows: list of rings (n x 3). params: v of each ring."""
        n = len(rows[0])
        us = us if us is not None else [360 * j / n for j in range(n + 1)]
        V = []
        for r, v in zip(rows, params):
            ring = [self.bm.verts.new(p) for p in r]
            for j, w in enumerate(ring):
                w[self.pu], w[self.pv] = us[j], v
            V.append(ring)
        out = []
        for i in range(len(rows) - 1):
            for j in range(n if close else n - 1):
                k = (j + 1) % n
                q = (V[i][j], V[i][k], V[i + 1][k], V[i + 1][j])
                f = self.bm.faces.new(q[::-1] if flip else q)
                a = (us[j] + us[j + 1]) / 2
                f[self.u] = a if a <= 180 else a - 360
                f[self.v] = (params[i] + params[i + 1]) / 2
                f[self.base] = 1
                f.material_index = IDX[mat]
                f.smooth = True
                out.append(f)
        self.rings = V
        return out

    def loft(self, secs, n=24, sub=3, mat='shell', cap=(True, True), turn=0):
        """secs: (z, cx, cy, a, b, e): superellipse rings from bottom to top or top to bottom."""
        sub = sub - 1 if sub > 2 else sub
        S = pchip([(*s, 2.4)[:6] if len(s) < 6 else s for s in secs], sub)
        ang = np.radians(-90 + turn + 360 * np.arange(n) / n)
        rows = []
        for z, cx, cy, a, b, e in S:
            a, b = max(a, 1e-4), max(b, 1e-4)
            r = (np.abs(np.cos(ang) / a) ** e + np.abs(np.sin(ang) / b) ** e) ** (-1 / e)
            rows.append(np.stack([cx + r * np.cos(ang), cy + r * np.sin(ang), np.full(n, z)], 1))
        up = S[-1][0] > S[0][0]
        f = self.grid(rows, [i / max(sub, 1) for i in range(len(S))], mat, flip=not up)
        for end, ring in zip(cap, (self.rings[0], self.rings[-1])):
            if end:
                c = self.bm.faces.new(ring if (ring is self.rings[-1]) == up else ring[::-1])
                c.material_index = IDX[mat]
                c.smooth = True
        return f

    def lathe(self, prof, n=20, mat='joint', mats=None):
        """prof: (radius, z). mats: a material for each step of the profile."""
        ang = np.radians(-90 + 360 * np.arange(n) / n)
        rows = [np.stack([max(r, 1e-4) * np.cos(ang), max(r, 1e-4) * np.sin(ang), np.full(n, z)], 1) for r, z in prof]
        up = prof[-1][1] >= prof[0][1]
        f = self.grid(rows, list(range(len(prof))), mat, flip=not up)
        if mats:
            for q in f:
                q.material_index = IDX[mats[min(int(q[self.v]), len(mats) - 1)]]
        return f

    def dome(self, r, spread=80, n=24, rings=6, mat='shell', e=2.0, lip=.010, scale=(1, 1, 1), squash=None):
        """A cap around +z that reaches `spread` degrees down, with a rim that turns inward."""
        ang = np.radians(-90 + 360 * np.arange(n) / n)
        rows, params = [], []
        for i in range(rings + 1):
            t = math.radians(spread * max(i / rings, .02))
            k = (np.abs(np.cos(ang)) ** e + np.abs(np.sin(ang)) ** e) ** (-1 / e)
            rows.append(np.stack([r * math.sin(t) * k * np.cos(ang) * scale[0], r * math.sin(t) * k * np.sin(ang) * scale[1], np.full(n, r * math.cos(t) * scale[2])], 1))
            params.append(i)
        q = rows[-1]
        inner = q * np.array([1 - lip / r, 1 - lip / r, 1]) + np.array([0, 0, lip * .25])
        rows += [inner, inner * np.array([.92, .92, 1]) + np.array([0, 0, r * .16])]
        params += [rings + 1, rings + 2]
        f = self.grid(rows, params, mat, flip=True)
        top = self.bm.faces.new(self.rings[0])
        top.material_index, top.smooth = IDX[mat], True
        return f

    def ball(self, r, mat='joint', n=16, scale=(1, 1, 1)):
        k = n // 2
        return self.lathe_scaled([(r * math.sin(math.pi * i / k), -r * math.cos(math.pi * i / k)) for i in range(k + 1)], n, mat, scale)

    def lathe_scaled(self, prof, n, mat, scale):
        f = self.lathe(prof, n, mat)
        for ring in self.rings:
            for v in ring:
                v.co = Vector((v.co.x * scale[0], v.co.y * scale[1], v.co.z * scale[2]))
        return f

    def box(self, size, c=(0, 0, 0), mat='trim', bevel=.004, seg=2):
        r = bmesh.ops.create_cube(self.bm, size=1, matrix=Matrix.Translation(c) @ Matrix.Diagonal((*size, 1)))
        faces = {f for v in r['verts'] for f in v.link_faces}
        for f in faces:
            f.material_index, f.smooth = IDX[mat], True
        if bevel:
            b = bmesh.ops.bevel(self.bm, geom=list({e for f in faces for e in f.edges}), offset=bevel, segments=seg, profile=.6, affect='EDGES')
            for f in b['faces']:
                f.material_index, f.smooth = IDX[mat], True
        return faces

    def tube(self, pts, radii, n=10, mat='joint', sub=4, squash=1):
        P = pchip(pts, sub)
        R = pchip([[r] for r in (radii if hasattr(radii, '__len__') else [radii] * len(pts))], sub)[:, 0]
        rows, side = [], None
        for i, p in enumerate(P):
            d = P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]
            d = d / (np.linalg.norm(d) + 1e-9)
            side = np.array([1., 0, 0]) if side is None else side
            side = side - d * side.dot(d)
            if np.linalg.norm(side) < .1:
                side = np.cross(d, [0, 1., 0])
            side /= np.linalg.norm(side)
            o = np.cross(d, side)
            a = np.radians(360 * np.arange(n) / n)
            rows.append(p + max(R[i], 2e-4) * (np.outer(np.cos(a), side) + np.outer(np.sin(a), o) * squash))
        f = self.grid(rows, [i / sub for i in range(len(P))], mat)
        for ring, rev in ((self.rings[0], True), (self.rings[-1], False)):
            c = self.bm.faces.new(ring[::-1] if rev else ring)
            c.material_index, c.smooth = IDX[mat], True
        return f

    # ---- detail
    def pick(self, u=None, v=None, where=None):
        """Faces of the original grid. u: (from, to) in degrees and may cross 180. v: (from, to) rows."""
        out = []
        for f in self.bm.faces:
            if f[self.base] != 1:
                continue
            if u and not (u[0] <= f[self.u] <= u[1] or u[0] <= f[self.u] + 360 <= u[1] or u[0] <= f[self.u] - 360 <= u[1]):
                continue
            if v and not v[0] <= f[self.v] <= v[1]:
                continue
            if where and not where(f.calc_center_median()):
                continue
            out.append(f)
        return out

    def _inset(self, faces, w, d):
        if not faces:
            return
        r = bmesh.ops.inset_region(self.bm, faces=faces, thickness=w, depth=d, use_boundary=True, use_even_offset=len(faces) > 1, use_relative_offset=False)
        for f in r['faces']:
            f[self.base] = 0
            f.smooth = True

    def paint(self, faces, mat):
        for f in faces:
            f.material_index = IDX[mat]
        return faces

    def seam(self, faces, w=.0022, d=.0032):
        """A groove around the faces."""
        self._inset(faces, w * .4, 0)
        self._inset(faces, w * .6, -d)
        self._inset(faces, w * .8, 0)
        self._inset(faces, w * .6, d)
        return faces

    def plate(self, faces, h=.0045, w=.0035, mat=None):
        """Raised armor with a groove at its foot."""
        self._inset(faces, .0012, -.0022)
        self._inset(faces, .0012, 0)
        self._inset(faces, .0008, h * .75)
        self._inset(faces, w, h * .25 + .0022)
        return self.paint(faces, mat) if mat else faces

    def sink(self, faces, d=.005, w=.003, mat=None):
        """A recess, for lights and vents."""
        self._inset(faces, w * .5, .0012)
        self._inset(faces, w * .5, 0)
        self._inset(faces, .0012, -d)
        return self.paint(faces, mat) if mat else faces

    def decal(self, faces, cell, lift=.0009, turn=0):
        """A marking on top of the surface. cell: (column, row) in the 4 x 4 decal sheet."""
        if not faces:
            return
        vs = {v for f in faces for v in f.verts}
        us = [v[self.pu] for v in vs]
        wrap = max(us) - min(us) > 180
        U = {v: (v[self.pu] - 360 if wrap and v[self.pu] > 180 else v[self.pu]) for v in vs}
        u0, u1 = min(U.values()), max(U.values())
        v0, v1 = min(v[self.pv] for v in vs), max(v[self.pv] for v in vs)
        new = {v: self.bm.verts.new(v.co + v.normal * lift) for v in vs}
        for f in faces:
            g = self.bm.faces.new([new[v] for v in f.verts])
            g.material_index, g.smooth = IDX['decal'], True
            for l, v in zip(g.loops, f.verts):
                a, b = (U[v] - u0) / (u1 - u0), 1 - (v[self.pv] - v0) / (v1 - v0)
                for _ in range(turn):
                    a, b = b, 1 - a
                l[self.uv].uv = ((cell[0] + .06 + a * .88) / 4, 1 - (cell[1] + .06 + (1 - b) * .88) / 4)

    def move(self, m):
        bmesh.ops.transform(self.bm, matrix=m, verts=self.bm.verts)
        return self


class Part:
    """A finished body part: pieces, each one fixed to a bone."""

    def __init__(self, name, joints):
        self.name, self.J = name, joints
        self.bm = bmesh.new()
        self.bone = self.bm.verts.layers.int.new('bone')
        self.names = []

    def add(self, piece, bone, m=None, mirror=False):
        """m places the piece in the bone's own space. mirror also makes the right side."""
        for side in ((1, -1) if mirror else (1,)):
            b = bone if side == 1 else bone.replace('_L', '_R')
            if b not in self.names:
                self.names.append(b)
            t = piece.bm.copy()
            j = self.J[bone][0]
            w = Matrix.Translation(j) @ (m or Matrix())
            if side == -1:
                w = Matrix.Diagonal((-1, 1, 1, 1)) @ w
            bmesh.ops.transform(t, matrix=w, verts=t.verts)
            if side == -1:
                bmesh.ops.reverse_faces(t, faces=t.faces)
                uv = t.loops.layers.uv.active
                for f in t.faces:  # writing must not be mirrored
                    if f.material_index == IDX['decal']:
                        us = [l[uv].uv.x for l in f.loops]
                        c = math.floor(sum(us) / len(us) * 4) / 4 + .125
                        for l in f.loops:
                            l[uv].uv.x = 2 * c - l[uv].uv.x
            me = bpy.data.meshes.new('tmp')
            t.to_mesh(me)
            t.free()
            n = len(self.bm.verts)
            self.bm.from_mesh(me)
            self.bm.verts.ensure_lookup_table()
            for v in self.bm.verts[n:]:
                v[self.bone] = self.names.index(b)
            bpy.data.meshes.remove(me)
        return self

    def finish(self, rig=None, angle=62):
        me = bpy.data.meshes.new(self.name)
        bones = [v[self.bone] for v in self.bm.verts]
        if self.name.startswith(('head_', 'hat_phones')):  # their shells are built from top to bottom, which turns them inside out
            bmesh.ops.recalc_face_normals(self.bm, faces=self.bm.faces[:])
            # a visor is an open bowl, so Blender has to guess which side is out. It must face away from the middle of the head
            glass = [f for f in self.bm.faces if f.material_index == IDX['visor']]
            mid = sum((v.co for v in self.bm.verts), Vector()) / len(self.bm.verts)
            if glass and sum(f.normal.dot(f.calc_center_median() - mid) * f.calc_area() for f in glass) < 0:
                bmesh.ops.reverse_faces(self.bm, faces=glass)
        self.bm.to_mesh(me)
        for m in MATS:
            me.materials.append(material(m))
        o = bpy.data.objects.new(self.name, me)
        bpy.context.scene.collection.objects.link(o)
        for i, n in enumerate(self.names):
            g = o.vertex_groups.new(name=n)
            g.add([k for k, b in enumerate(bones) if b == i], 1.0, 'REPLACE')
        active(o)
        bpy.ops.object.shade_smooth_by_angle(angle=math.radians(angle))
        w = o.modifiers.new('Weighted', 'WEIGHTED_NORMAL')
        w.keep_sharp, w.weight = True, 60
        bpy.ops.object.modifier_apply(modifier=w.name)
        wear(o)
        if rig:
            o.parent = rig
            o.modifiers.new('Rig', 'ARMATURE').object = rig
        return o


COLORS = {  # color, roughness, metalness, light
    'shell': ((.80, .82, .85), .30, .15, 0), 'trim': ((.030, .034, .042), .42, .6, 0), 'accent': ((.23, .28, .34), .35, .7, 0), 'joint': ((.055, .06, .07), .38, .95, 0),
    'glow': ((.05, .55, 1.0), .4, 0, 6), 'visor': ((.004, .005, .008), .06, .3, 0), 'decal': ((.05, .06, .07), .5, 0, 0), 'rubber': ((.02, .02, .022), .8, 0, 0)}


def material(name):
    m = bpy.data.materials.get(name)
    if m:
        return m
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    c, r, k, g = COLORS.get(name, ((.5, .5, .5), .6, 0, 0))
    b.inputs['Base Color'].default_value = (*c, 1)
    b.inputs['Roughness'].default_value, b.inputs['Metallic'].default_value = r, k
    if g:
        b.inputs['Emission Color'].default_value, b.inputs['Emission Strength'].default_value = (*c, 1), g
    if name == 'decal':
        b.inputs['Alpha'].default_value = 0.0
    return m


def active(*obs):
    bpy.ops.object.select_all(action='DESELECT')
    for o in obs:
        o.hide_set(False)
        o.select_set(True)
    bpy.context.view_layer.objects.active = obs[0]


def wear(o):
    """Vertex color: red is ambient occlusion (baked afterwards), green how exposed an edge is, blue a
    tone that differs a little from plate to plate."""
    me = o.data
    n = len(me.vertices)
    P, N = np.empty(n * 3), np.empty(n * 3)
    me.vertices.foreach_get('co', P)
    me.vertices.foreach_get('normal', N)
    P, N = P.reshape(-1, 3), N.reshape(-1, 3)
    E = np.empty(len(me.edges) * 2, int)
    me.edges.foreach_get('vertices', E)
    E = E.reshape(-1, 2)
    d = P[E[:, 1]] - P[E[:, 0]]
    d /= np.linalg.norm(d, axis=1, keepdims=True) + 1e-9
    c, k = np.zeros(n), np.zeros(n)
    np.add.at(c, E[:, 0], -(d * N[E[:, 0]]).sum(1))
    np.add.at(c, E[:, 1], (d * N[E[:, 1]]).sum(1))
    np.add.at(k, E[:, 0], 1)
    np.add.at(k, E[:, 1], 1)
    o['edge'] = np.clip(c / np.maximum(k, 1) * 2.2, 0, 1).tolist()


def bake_ao(obs, samples=48, distance=.12):
    """Occlusion of every object on its own, straight into the vertex colors."""
    s = bpy.context.scene
    s.render.engine = 'CYCLES'
    gpu()
    s.cycles.samples = samples
    s.world = s.world or bpy.data.worlds.new('World')
    s.world.light_settings.distance = distance
    for o in obs:
        me = o.data
        a = me.color_attributes.get('Color') or me.color_attributes.new('Color', 'FLOAT_COLOR', 'POINT')
        me.color_attributes.active_color = a
        me.color_attributes.render_color_index = me.color_attributes.find('Color')
        others = [x for x in s.objects if x.type == 'MESH' and x != o]
        for x in others:
            x.hide_render = True
        active(o)
        bpy.ops.object.bake(type='AO', target='VERTEX_COLORS')
        for x in others:
            x.hide_render = False
        n = len(me.vertices)
        c = np.empty(n * 4)
        a.data.foreach_get('color', c)
        c = c.reshape(-1, 4)
        c[:, 1] = np.array(o.get('edge', np.zeros(n)))
        c[:, 2] = 1
        c[:, 3] = 1
        a.data.foreach_set('color', c.ravel())
        if 'edge' in o:
            del o['edge']


def gpu():
    s = bpy.context.scene
    try:
        p = bpy.context.preferences.addons['cycles'].preferences
        for kind in ('OPTIX', 'CUDA'):
            p.compute_device_type = kind
            p.get_devices()
            if any(d.type == kind for d in p.devices):
                for d in p.devices:
                    d.use = d.type == kind
                s.cycles.device = 'GPU'
                return
    except Exception as e:
        print('GPU not used:', e)


def armature(name, joints):
    """joints: {bone: (head, tail, parent)}"""
    ad = bpy.data.armatures.new(name)
    ob = bpy.data.objects.new(name, ad)
    bpy.context.scene.collection.objects.link(ob)
    active(ob)
    bpy.ops.object.mode_set(mode='EDIT')
    for n, (h, t, p) in joints.items():
        b = ad.edit_bones.new(n)
        b.head, b.tail, b.roll = h, t, 0
        if p:
            b.parent = ad.edit_bones[p]
    bpy.ops.object.mode_set(mode='OBJECT')
    return ob


def tris(o):
    return sum(len(p.vertices) - 2 for p in o.data.polygons)


def save(path):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=path, compress=True)


def export(path, obs, **k):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    active(*obs)
    o = dict(use_selection=True, export_format='GLB', export_yup=True, export_apply=False, export_animations=False, export_image_format='NONE', export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_def_bones=False)
    o.update(k)
    bpy.ops.export_scene.gltf(filepath=path, **o)


def shots(path, views, size=(640, 820), lens=70, samples=40, hide=()):
    """Renders a strip of views on a soft studio light, to check the work. views: (target, direction, distance)"""
    s = bpy.context.scene
    s.render.engine = 'CYCLES'
    gpu()
    s.cycles.samples, s.cycles.use_denoising = samples, True
    s.render.resolution_x, s.render.resolution_y = size
    s.world = s.world or bpy.data.worlds.new('World')
    s.world.use_nodes = True
    nt = s.world.node_tree
    bg = next(n for n in nt.nodes if n.type == 'BACKGROUND')
    if not bg.inputs[0].is_linked:  # bright above, green below: roughly what the field reflects
        g, r, t = nt.nodes.new('ShaderNodeTexGradient'), nt.nodes.new('ShaderNodeValToRGB'), nt.nodes.new('ShaderNodeTexCoord')
        m = nt.nodes.new('ShaderNodeMapping')
        m.inputs['Rotation'].default_value = (0, math.radians(90), 0)
        m.inputs['Location'].default_value = (.5, 0, 0)
        m.inputs['Scale'].default_value = (.5, 1, 1)
        nt.links.new(t.outputs['Generated'], m.inputs[0])
        nt.links.new(m.outputs[0], g.inputs[0])
        nt.links.new(g.outputs[0], r.inputs[0])
        r.color_ramp.elements[0].color, r.color_ramp.elements[1].color = (.62, .78, 1, 1), (.10, .16, .05, 1)
        nt.links.new(r.outputs[0], bg.inputs[0])
        bg.inputs[1].default_value = .8
    s.view_settings.view_transform = 'AgX'
    lights = []
    for e, a, power, col in ((55, 35, 3.4, (1, .93, .82)), (35, -140, 1.6, (.6, .8, 1))):
        L = bpy.data.objects.new('_sun', bpy.data.lights.new('_sun', 'SUN'))
        L.data.energy, L.data.angle, L.data.color = power, .08, col
        L.rotation_euler = (math.radians(e), 0, math.radians(a))
        s.collection.objects.link(L)
        lights.append(L)
    c = bpy.data.objects.new('_cam', bpy.data.cameras.new('_cam'))
    c.data.lens, c.data.sensor_fit = lens, 'VERTICAL'
    s.collection.objects.link(c)
    s.camera = c
    for o in hide:
        o.hide_render = True
    ims = []
    for target, d, dist in views:
        t = Vector(target)
        c.location = t + Vector(d).normalized() * dist
        c.rotation_euler = (t - c.location).to_track_quat('-Z', 'Y').to_euler()
        s.render.filepath = os.path.join(bpy.app.tempdir, '_v.png')
        bpy.ops.render.render(write_still=True)
        i = bpy.data.images.load(s.render.filepath, check_existing=False)
        a = np.empty(size[0] * size[1] * 4, np.float32)
        i.pixels.foreach_get(a)
        ims.append(a.reshape(size[1], size[0], 4))
        bpy.data.images.remove(i)
    A = np.concatenate(ims, 1)
    o = bpy.data.images.new('_strip', A.shape[1], A.shape[0])
    o.pixels.foreach_set(A.astype(np.float32).ravel())
    o.filepath_raw, o.file_format = path, 'JPEG' if path.endswith('jpg') else 'PNG'
    o.save()
    for x in (*lights, c):
        bpy.data.objects.remove(x)
    for o in hide:
        o.hide_render = False


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
