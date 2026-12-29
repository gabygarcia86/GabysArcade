"""
Model kit of Byte Size Ver. 3.0, run by build.py inside headless Blender.
Meters, Z up, the front of a model looks at -Y (it becomes +Z in three.js), the ground is z = 0.

Every shape has a surface: S(color, rough, metal, glow, tex). Color, roughness, metalness and glow are
stored per corner (vertex color and a second UV set), so a whole character is one material and one draw
call. `tex` picks the tiling texture the game puts on it: plastic (default), pcb, chip, metal, ...
Occlusion is worked out by casting rays from every corner and stored in the vertex color.
"""
import bpy, bmesh, math, random
from mathutils import Vector, Matrix, Euler, noise
from mathutils.bvhtree import BVHTree

D = math.radians
SCALE = {"plastic": 0.8, "metal": 1.0, "weave": 0.35, "chip": 1.0, "pcb": 1.6, "panel": 2.0, "grate": 0.8}


class S:
    def __init__(self, color, rough=0.42, metal=0.0, glow=0.0, tex="plastic", uv=None):
        c = color.lstrip("#")
        self.srgb = [int(c[i:i + 2], 16) / 255 for i in (0, 2, 4)]
        self.color = [v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4 for v in self.srgb]
        self.rough, self.metal, self.glow, self.tex, self.uv = rough, metal, glow, tex, uv


class Kit:
    def __init__(self, name):
        self.name, self.parts, self.bones, self.clips, self.empties = name, [], {}, [], []
        self.fps = 15

    # ---------------------------------------------------------------- shapes
    def _add(self, bm, s, bone, at, rot, scale=(1, 1, 1), smooth=True, blend=None, angle=38):
        m = Matrix.LocRotScale(Vector(at), Euler([D(a) for a in rot]), Vector(scale))
        bmesh.ops.transform(bm, matrix=m, verts=bm.verts)
        if m.determinant() < 0:
            bmesh.ops.reverse_faces(bm, faces=bm.faces)
        me = bpy.data.meshes.new("part")
        bm.to_mesh(me)
        bm.free()
        me.shade_smooth() if smooth else me.shade_flat()
        if smooth:
            me.set_sharp_from_angle(angle=D(angle))
        o = bpy.data.objects.new("part", me)
        bpy.context.collection.objects.link(o)
        self.parts.append([o, s, bone, blend])
        return o

    def box(self, s, size, at=(0, 0, 0), rot=(0, 0, 0), r=0.03, seg=2, bone=None, taper=None, **k):
        """A box with rounded edges. taper=(x, y): size of the top compared with the bottom."""
        bm = bmesh.new()
        bmesh.ops.create_cube(bm, size=1)
        for v in bm.verts:
            v.co = Vector((v.co.x * size[0], v.co.y * size[1], v.co.z * size[2]))
            if taper and v.co.z > 0:
                v.co.x *= taper[0]
                v.co.y *= taper[1]
        r = min(r, min(size) * 0.49)
        if r > 0:
            bmesh.ops.bevel(bm, geom=list(bm.edges), offset=r, segments=seg, profile=0.5, affect="EDGES", clamp_overlap=True)
        return self._add(bm, s, bone, at, rot, **k)

    def ball(self, s, r, at=(0, 0, 0), rot=(0, 0, 0), sub=3, bone=None, **k):
        """A sphere, or an ellipsoid when r is (x, y, z)."""
        bm = bmesh.new()
        n = {1: 8, 2: 12, 3: 18, 4: 28}[sub]
        bmesh.ops.create_uvsphere(bm, u_segments=n, v_segments=max(6, n * 2 // 3), radius=1)
        return self._add(bm, s, bone, at, rot, r if isinstance(r, tuple) else (r, r, r), angle=80, **k)

    def cyl(self, s, r, h, at=(0, 0, 0), rot=(0, 0, 0), r2=None, n=16, bev=0.015, bone=None, **k):
        bm = bmesh.new()
        r2 = r if r2 is None else r2
        bmesh.ops.create_cone(bm, cap_ends=True, segments=n, radius1=r, radius2=max(r2, 0.0005), depth=h)
        if bev:
            rim = [e for e in bm.edges if abs(e.verts[0].co.z - e.verts[1].co.z) < 1e-6]
            bmesh.ops.bevel(bm, geom=rim, offset=min(bev, h * 0.45, max(r2, 0.004) * 0.6), segments=2, profile=0.5, affect="EDGES", clamp_overlap=True)
        return self._add(bm, s, bone, at, rot, **k)

    def ring(self, s, r, t, at=(0, 0, 0), rot=(0, 0, 0), n=24, m=8, bone=None, arc=360, scale=(1, 1, 1), **k):
        """A torus, or part of one."""
        bm = bmesh.new()
        full = arc >= 360
        rows = []
        for i in range(n if full else n + 1):
            a = D(arc) * i / n
            rows.append([bm.verts.new(((r + t * math.cos(b)) * math.cos(a), (r + t * math.cos(b)) * math.sin(a), t * math.sin(b))) for b in [2 * math.pi * j / m for j in range(m)]])
        for i in range(n):
            for j in range(m):
                a, b = rows[i], rows[(i + 1) % len(rows)]
                bm.faces.new((a[j], b[j], b[(j + 1) % m], a[(j + 1) % m]))
        if not full:
            bm.faces.new(rows[0])
            bm.faces.new(list(reversed(rows[-1])))
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        return self._add(bm, s, bone, at, rot, scale, angle=60, **k)

    def tube(self, s, pts, r, n=8, bone=None, blend=None, sub=3, **k):
        """A round tube through points. r: one radius or one per point."""
        P = [Vector(p) for p in pts]
        R = list(r) if isinstance(r, (list, tuple)) else [r] * len(P)
        if sub > 1 and len(P) > 2:
            Q, W = [], []
            for i in range(len(P) - 1):
                a, b, c, d = P[max(0, i - 1)], P[i], P[i + 1], P[min(len(P) - 1, i + 2)]
                for j in range(sub):
                    t = j / sub
                    Q.append(0.5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
                    W.append(R[i] + (R[i + 1] - R[i]) * t)
            P, R = Q + [P[-1]], W + [R[-1]]
        bm = bmesh.new()
        up, rows = None, []
        for i, p in enumerate(P):
            d = (P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]).normalized()
            if up is None:
                up = d.orthogonal().normalized()
            up = (up - d * up.dot(d)).normalized()
            side = d.cross(up)
            rows.append([bm.verts.new(p + (up * math.cos(a) + side * math.sin(a)) * max(R[i], 0.0004)) for a in [2 * math.pi * j / n for j in range(n)]])
        for i in range(len(rows) - 1):
            for j in range(n):
                bm.faces.new((rows[i][j], rows[i][(j + 1) % n], rows[i + 1][(j + 1) % n], rows[i + 1][j]))
        bm.faces.new(list(reversed(rows[0])))
        bm.faces.new(rows[-1])
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        return self._add(bm, s, bone, (0, 0, 0), (0, 0, 0), blend=blend, angle=60, **k)

    def plate(self, s, outline, depth, at=(0, 0, 0), rot=(0, 0, 0), r=0.01, bone=None, seg=2, **k):
        """A flat outline [(x, z)] made `depth` thick along Y."""
        bm = bmesh.new()
        f = bm.faces.new([bm.verts.new((x, -depth / 2, z)) for x, z in outline])
        e = bmesh.ops.extrude_face_region(bm, geom=[f])
        bmesh.ops.translate(bm, vec=(0, depth, 0), verts=[v for v in e["geom"] if isinstance(v, bmesh.types.BMVert)])
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        if r:
            bmesh.ops.bevel(bm, geom=[e for e in bm.edges if len(e.link_faces) == 2 and e.calc_face_angle(0) > D(25)], offset=r, segments=seg, profile=0.5, affect="EDGES", clamp_overlap=True)
        bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4])
        return self._add(bm, s, bone, at, rot, **k)

    def lathe(self, s, prof, at=(0, 0, 0), rot=(0, 0, 0), n=24, bone=None, **k):
        """A profile [(radius, z)] turned around Z."""
        bm = bmesh.new()
        rows = [[bm.verts.new((max(r, 0.0003) * math.cos(2 * math.pi * j / n), max(r, 0.0003) * math.sin(2 * math.pi * j / n), z)) for j in range(n)] for r, z in prof]
        for i in range(len(rows) - 1):
            for j in range(n):
                bm.faces.new((rows[i][j], rows[i][(j + 1) % n], rows[i + 1][(j + 1) % n], rows[i + 1][j]))
        bm.faces.new(list(reversed(rows[0])))
        bm.faces.new(rows[-1])
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        return self._add(bm, s, bone, at, rot, **k)

    def rock(self, s, size, at=(0, 0, 0), rot=(0, 0, 0), seed=0, rough=0.25, sub=2, bone=None, flat=True, **k):
        """A faceted lump."""
        bm = bmesh.new()
        bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=1)
        for v in bm.verts:
            v.co *= 1 + rough * (noise.noise(v.co * 1.7 + Vector((seed * 7.1, seed * 3.3, 0))) * 1.6)
        return self._add(bm, s, bone, at, rot, size if isinstance(size, tuple) else (size,) * 3, smooth=not flat, **k)

    def mirror(self, start, bone=None):
        """Copies every part added since `start` to the other side (x). bone: maps bone names."""
        for o, s, b, bl in self.parts[start:]:
            c = o.copy()
            c.data = o.data.copy()
            c.data.transform(Matrix.Scale(-1, 4, (1, 0, 0)))
            c.data.flip_normals()
            bpy.context.collection.objects.link(c)
            nb = bone(b) if callable(bone) else ((b[:-1] + "R") if b and b.endswith("L") else b)
            nbl = None if not bl else (((bl[0][:-1] + "R") if bl[0].endswith("L") else bl[0]), *bl[1:])
            self.parts.append([c, s, nb, nbl])

    def mark(self):
        return len(self.parts)

    def displace(self, o, amount, scale=1.0, seed=0):
        for v in o.data.vertices:
            v.co += v.normal * amount * noise.noise(v.co * scale + Vector((seed, seed * 2.3, 0)))

    def empty(self, name, at, bone=None):
        self.empties.append((name, at, bone))

    # ---------------------------------------------------------------- bones and clips
    def bone(self, name, at, parent=None):
        """All bones point the same way, so a pose rotates around the model's own x, y and z axes."""
        self.bones[name] = (Vector(at), parent)

    def clip(self, name, length, keys, loop=True):
        """
        keys: {bone: {"r": [(t, x, y, z)], "l": [...], "s": [...]}} in seconds, degrees and meters.
        A value may also be a function of the phase 0..1 that returns (x, y, z).
        """
        self.clips.append((name, length, keys, loop))

    # ---------------------------------------------------------------- finishing
    def _bake(self, o, ao, rays, reach):
        """Writes color, occlusion, roughness, metalness and glow into the mesh."""
        s, me = o["_s"], o.data
        col = me.color_attributes.new("Color", "FLOAT_COLOR", "CORNER")
        uv = me.uv_layers.new(name="UVMap")
        pbr = me.uv_layers.new(name="PBR")
        k = 1 / (s.uv or SCALE.get(s.tex, 1.0))
        occ = {}
        if ao and s.glow <= 0:
            for v in me.vertices:
                n = v.normal
                p, hit = v.co + n * 0.012, 0.0
                q = n.to_track_quat("Z", "Y")
                for d in rays:
                    h = ao.ray_cast(p, q @ d, reach)
                    if h[0] is not None:
                        hit += 1 - (h[3] / reach) * 0.7
                    elif self.ground and (q @ d).z < 0 and p.z < reach and -p.z / (q @ d).z < reach:
                        hit += 0.45
                occ[v.index] = max(0.32, 1 - 0.95 * hit / len(rays))
        vary = getattr(s, "vary", 0)
        flat = s.tex == "face" or (s.tex == "core" and not s.uv)
        if flat:  # one picture over the whole part, seen from the front
            X, Z = [v.co.x for v in me.vertices], [v.co.z for v in me.vertices]
            fx, fz, fw, fh = min(X), min(Z), max(X) - min(X), max(Z) - min(Z)
        for f in me.polygons:
            ax = max(range(3), key=lambda i: abs(f.normal[i]))
            for li in f.loop_indices:
                vi = me.loops[li].vertex_index
                c, a = me.vertices[vi].co, occ.get(vi, 1.0)
                tint = 1 + vary * noise.noise(c * 2.2)
                col.data[li].color = (s.color[0] * a * tint, s.color[1] * a * tint, s.color[2] * a * tint, 1 - min(s.glow, 1.0))
                uv.data[li].uv = ((c.y, c.z) if ax == 0 else (c.x, c.z) if ax == 1 else (c.x, c.y))
                uv.data[li].uv = ((c.x - fx) / fw, (c.z - fz) / fh) if flat else (uv.data[li].uv[0] * k, uv.data[li].uv[1] * k)
                pbr.data[li].uv = (s.rough, 1 - s.metal)  # glTF flips v

    def finish(self, glb, blend, ao=True, reach=0.55, ground=True, rays=28):
        self.ground = ground
        # One tree of all parts for the occlusion rays
        V, F = [], []
        for o, *_ in self.parts:
            n = len(V)
            V += [v.co.copy() for v in o.data.vertices]
            F += [[n + i for i in p.vertices] for p in o.data.polygons]
        tree = BVHTree.FromPolygons(V, F) if ao else None
        random.seed(4)
        R = []
        for i in range(rays):
            u, w = (i + 0.5) / rays, i * 2.399963
            r = math.sqrt(u)
            R.append(Vector((r * math.cos(w), r * math.sin(w), math.sqrt(1 - u))))
        mats = {}
        for o, s, b, bl in self.parts:
            if s.tex not in mats:
                m = bpy.data.materials.new(s.tex)
                m.use_nodes = True
                bs = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
                vc = m.node_tree.nodes.new("ShaderNodeVertexColor")
                vc.layer_name = "Color"
                m.node_tree.links.new(vc.outputs["Color"], bs.inputs["Base Color"])
                bs.inputs["Roughness"].default_value = 0.45
                mats[s.tex] = m
            me = o.data
            me.materials.clear()
            me.materials.append(mats[s.tex])
            self._bake(_Wrap(o, s), tree, R, reach)
            vg = o.vertex_groups
            if self.bones:
                b = b or next(iter(self.bones))
                g = vg.new(name=b)
                if bl:  # (other bone, axis, from, to): bends smoothly into the other bone
                    g2, ax, a0, a1 = vg.new(name=bl[0]), "xyz".index(bl[1]), bl[2], bl[3]
                    for v in me.vertices:
                        t = min(1, max(0, (v.co[ax] - a0) / (a1 - a0)))
                        t = t * t * (3 - 2 * t)
                        g.add([v.index], 1 - t, "REPLACE")
                        g2.add([v.index], t, "REPLACE")
                else:
                    g.add(range(len(me.vertices)), 1.0, "REPLACE")
        bpy.ops.object.select_all(action="DESELECT")
        for o, *_ in self.parts:
            o.select_set(True)
        body = self.parts[0][0]
        bpy.context.view_layer.objects.active = body
        if len(self.parts) > 1:
            bpy.ops.object.join()
        body.name = body.data.name = self.name
        body.data.color_attributes.active_color = body.data.color_attributes["Color"]
        tris = sum(len(p.vertices) - 2 for p in body.data.polygons)
        root = None
        if self.bones:
            arm = bpy.data.armatures.new(self.name + "_rig")
            root = bpy.data.objects.new(self.name + "_rig", arm)
            bpy.context.collection.objects.link(root)
            bpy.context.view_layer.objects.active = root
            bpy.ops.object.mode_set(mode="EDIT")
            for n, (at, par) in self.bones.items():
                e = arm.edit_bones.new(n)
                e.head, e.tail, e.roll = at, at + Vector((0, 0.12, 0)), 0
                if par:
                    e.parent = arm.edit_bones[par]
            bpy.ops.object.mode_set(mode="OBJECT")
            body.parent = root
            body.modifiers.new("rig", "ARMATURE").object = root
            for pb in root.pose.bones:
                pb.rotation_mode = "XYZ"
            if self.clips:
                self._animate(root)
        for n, at, b in self.empties:
            e = bpy.data.objects.new(n, None)
            bpy.context.collection.objects.link(e)
            if b:
                e.parent, e.parent_type, e.parent_bone = root, "BONE", b
                e.location = Vector(at) - self.bones[b][0] - Vector((0, 0.12, 0))
            else:
                e.location = at
        bpy.context.scene.render.fps = self.fps
        bpy.ops.wm.save_as_mainfile(filepath=blend, compress=True)
        bpy.ops.export_scene.gltf(filepath=glb, export_format="GLB", export_yup=True, export_apply=False, export_animations=bool(self.clips), export_animation_mode="ACTIONS", export_force_sampling=True, export_frame_step=1, export_optimize_animation_size=True, export_materials="EXPORT", export_image_format="NONE", export_vertex_color="ACTIVE", export_all_vertex_colors=False, export_normals=True, export_tangents=False, export_skins=True, export_influence_nb=4, export_morph=False, export_def_bones=False, export_rest_position_armature=True)
        return tris

    def _animate(self, root):
        root.animation_data_create()
        fps = self.fps
        bpy.context.scene.render.fps = fps
        for name, length, keys, loop in self.clips:
            act = bpy.data.actions.new(name)
            act.use_fake_user = True
            root.animation_data.action = act
            for pb in root.pose.bones:
                pb.location, pb.rotation_euler, pb.scale = (0, 0, 0), (0, 0, 0), (1, 1, 1)
            n = max(1, round(length * fps))
            for bone, ch in keys.items():
                pb = root.pose.bones[bone]
                for kind, v in ch.items():
                    path = {"r": "rotation_euler", "l": "location", "s": "scale"}[kind]
                    if callable(v):
                        pts = [(i / fps, *v(i / n)) for i in range(n + 1)]
                    else:
                        pts = v
                    for p in pts:
                        val = p[1:] if len(p) == 4 else (p[1],) * 3
                        setattr(pb, path, tuple(D(a) for a in val) if kind == "r" else tuple(val))
                        pb.keyframe_insert(path, frame=round(p[0] * fps * 100) / 100)
            # Bones a clip doesn't mention stay in the rest pose, and the clip has its full length
            first = root.pose.bones[0]
            if first.name not in keys or "l" not in keys[first.name]:
                first.location = (0, 0, 0)
                first.keyframe_insert("location", frame=0)
                first.keyframe_insert("location", frame=n)
        root.animation_data.action = bpy.data.actions[self.clips[0][0]]
        for pb in root.pose.bones:
            pb.location, pb.rotation_euler, pb.scale = (0, 0, 0), (0, 0, 0), (1, 1, 1)


class _Wrap:
    def __init__(self, o, s):
        self.data, self.s = o.data, s

    def __getitem__(self, k):
        return self.s


# Handy motions for clips: wave(amplitude, axis, phase, offset, times per loop)
def wave(amp, axis="x", ph=0.0, off=0.0, n=1):
    i = "xyz".index(axis)

    def f(t):
        v = [0, 0, 0]
        v[i] = off + amp * math.sin(2 * math.pi * (t * n + ph))
        return v
    return f


def bounce(amp, n=2, ph=0.0, off=0.0):
    return lambda t: (0, 0, off + amp * abs(math.sin(math.pi * (t * n + ph))))


def squash(amp, n=1, ph=0.0):
    def f(t):
        v = amp * math.sin(2 * math.pi * (t * n + ph))
        return (1 - v * 0.6, 1 - v * 0.6, 1 + v)
    return f


def spin(axis="z", turns=1):
    i = "xyz".index(axis)

    def f(t):
        v = [0, 0, 0]
        v[i] = 360 * turns * t
        return v
    return f
