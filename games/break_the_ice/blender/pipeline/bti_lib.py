"""
Shared helpers for the Break The Ice asset pipeline (run through run.py).

Conventions
  * 1 Blender unit = 1 game unit. One ice block is 1 x 1 on the grid.
  * Characters face -Y in Blender, which the glTF exporter turns into +Z in three.js.
  * Materials are named <PREFIX>_<Name>; the game finds them by name (PG_ penguin,
    PS_ penguin skins, BI_ ice, EN_ environment, TL_ tools).
"""
import bpy, bmesh, math, os, random
from mathutils import Vector, Matrix, Euler, Quaternion

TAU = math.tau


# ------------------------------------------------------------------ colours
def srgb_to_linear(c):
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def hexcol(h, a=1.0):
    h = h.lstrip("#")
    r, g, b = (int(h[i:i + 2], 16) / 255 for i in (0, 2, 4))
    return (srgb_to_linear(r), srgb_to_linear(g), srgb_to_linear(b), a)


# ------------------------------------------------------------------ scenes / collections
def use_scene(name):
    sc = bpy.data.scenes.get(name) or bpy.data.scenes.new(name)
    if bpy.context.window:
        bpy.context.window.scene = sc
    sc.render.fps = 30
    return sc


def clear_scene(sc):
    for o in list(sc.collection.all_objects):
        bpy.data.objects.remove(o, do_unlink=True)
    for c in list(sc.collection.children_recursive):
        bpy.data.collections.remove(c)
    purge_orphans()


def collection(sc, name, parent=None):
    col = bpy.data.collections.get(name)
    if col is None:
        col = bpy.data.collections.new(name)
    par = parent or sc.collection
    if col.name not in [c.name for c in par.children]:
        par.children.link(col)
    return col


def purge_orphans():
    for _ in range(4):
        for coll in (bpy.data.meshes, bpy.data.materials, bpy.data.images, bpy.data.armatures, bpy.data.actions,
                     bpy.data.node_groups, bpy.data.curves):
            for d in list(coll):
                if d.users == 0:
                    coll.remove(d)


# ------------------------------------------------------------------ materials
def _bsdf(mat):
    return next(n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED")


def _set(bsdf, names, value):
    for n in names:
        if n in bsdf.inputs:
            bsdf.inputs[n].default_value = value
            return


def material(name, color, metal=0.0, rough=0.5, emit=None, strength=1.0, alpha=None,
             normal_img=None, normal_scale=1.0, base_img=None, rough_img=None, normal_repeat=None):
    """Principled material, rebuilt every run so the pipeline stays the source of truth."""
    mat = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    for n in list(nt.nodes):
        if n.type not in ("BSDF_PRINCIPLED", "OUTPUT_MATERIAL"):
            nt.nodes.remove(n)
    bsdf = _bsdf(mat)
    col = hexcol(color) if isinstance(color, str) else color
    _set(bsdf, ["Base Color"], col)
    _set(bsdf, ["Metallic"], metal)
    _set(bsdf, ["Roughness"], rough)
    if emit:
        _set(bsdf, ["Emission Color", "Emission"], hexcol(emit))
        _set(bsdf, ["Emission Strength"], strength)
    else:
        _set(bsdf, ["Emission Strength"], 0.0)
    if alpha is not None:
        _set(bsdf, ["Alpha"], alpha)
        try:
            mat.surface_render_method = "BLENDED"
        except Exception:
            pass
    if base_img is not None:
        tex = nt.nodes.new("ShaderNodeTexImage")
        tex.image = base_img
        tex.location = (-600, 300)
        mix = nt.nodes.new("ShaderNodeMix")
        mix.data_type = "RGBA"
        mix.blend_type = "MULTIPLY"
        mix.inputs["Factor"].default_value = 1.0
        mix.inputs[6].default_value = col
        nt.links.new(tex.outputs["Color"], mix.inputs[7])
        nt.links.new(mix.outputs[2], bsdf.inputs["Base Color"])
    if rough_img is not None:
        tex = nt.nodes.new("ShaderNodeTexImage")
        tex.image = rough_img
        tex.image.colorspace_settings.name = "Non-Color"
        tex.location = (-600, 0)
        sep = nt.nodes.new("ShaderNodeSeparateColor")
        nt.links.new(tex.outputs["Color"], sep.inputs[0])
        nt.links.new(sep.outputs[1], bsdf.inputs["Roughness"])  # glTF reads roughness from G
    if normal_img is not None:
        tex = nt.nodes.new("ShaderNodeTexImage")
        tex.image = normal_img
        tex.image.colorspace_settings.name = "Non-Color"
        tex.location = (-600, -300)
        if normal_repeat:
            tc = nt.nodes.new("ShaderNodeTexCoord")
            mp = nt.nodes.new("ShaderNodeMapping")
            mp.vector_type = "POINT"
            mp.inputs["Scale"].default_value = (normal_repeat[0], normal_repeat[1], 1.0)
            nt.links.new(tc.outputs["UV"], mp.inputs["Vector"])
            nt.links.new(mp.outputs["Vector"], tex.inputs["Vector"])
        nm = nt.nodes.new("ShaderNodeNormalMap")
        nm.inputs["Strength"].default_value = normal_scale
        nt.links.new(tex.outputs["Color"], nm.inputs["Color"])
        nt.links.new(nm.outputs["Normal"], bsdf.inputs["Normal"])
    mat.diffuse_color = col
    return mat


# ------------------------------------------------------------------ images (procedural textures)
def save_image(name, pixels, size, path):
    """pixels: numpy float array (size, size, 4) in 0..1. Saved as PNG and packed."""
    img = bpy.data.images.get(name)
    if img is not None:
        bpy.data.images.remove(img)
    img = bpy.data.images.new(name, size, size, alpha=True)
    img.pixels.foreach_set(pixels.astype("float32").ravel())
    os.makedirs(os.path.dirname(path), exist_ok=True)
    img.filepath_raw = path
    img.file_format = "PNG"
    img.save()
    img.pack()
    return img


# ------------------------------------------------------------------ mesh building
def new_bm():
    bm = bmesh.new()
    bm.loops.layers.uv.new("UVMap")
    return bm


def bm_to_object(bm, name, col, mats=(), smooth=True, matrix=None):
    me = bpy.data.meshes.new(name)
    bm.normal_update()
    bm.to_mesh(me)
    bm.free()
    for m in mats:
        me.materials.append(m)
    ob = bpy.data.objects.new(name, me)
    col.objects.link(ob)
    if matrix is not None:
        ob.matrix_world = matrix
    for p in me.polygons:
        p.use_smooth = smooth
    return ob


def lathe(bm, profile, segs=32, sx=1.0, sy=1.0, offset=None, mat_fn=None, urep=1.0, vrep=1.0, close=True):
    """
    Surface of revolution around Z. profile: [(z, r), ...] bottom to top.
    offset(z, theta) -> (dx, dy) shifts each ring point; theta 0 = front (-Y).
    mat_fn(z, theta, normal) -> material index for each face.
    Returns the rings of vertices.
    """
    uvl = bm.loops.layers.uv.active
    rings = []
    for (z, r) in profile:
        ring = []
        for i in range(segs):
            th = TAU * i / segs
            x = r * sx * math.sin(th)
            y = -r * sy * math.cos(th)
            if offset:
                dx, dy = offset(z, th)
                x += dx
                y += dy
            ring.append(bm.verts.new((x, y, z)))
        rings.append(ring)
    zs = [p[0] for p in profile]
    zmin, zmax = min(zs), max(zs)
    for j in range(len(rings) - 1):
        for i in range(segs):
            a, b = rings[j][i], rings[j][(i + 1) % segs]
            c, d = rings[j + 1][(i + 1) % segs], rings[j + 1][i]
            f = bm.faces.new((a, b, c, d))
            u0, u1 = i / segs * urep, (i + 1) / segs * urep
            v0 = (profile[j][0] - zmin) / max(1e-6, zmax - zmin) * vrep
            v1 = (profile[j + 1][0] - zmin) / max(1e-6, zmax - zmin) * vrep
            for lp, uv in zip(f.loops, ((u0, v0), (u1, v0), (u1, v1), (u0, v1))):
                lp[uvl].uv = uv
            if mat_fn:
                f.normal_update()
                cz = sum(v.co.z for v in f.verts) / 4
                f.material_index = mat_fn(cz, TAU * (i + 0.5) / segs, f.normal)
    if close:
        for ring, top in ((rings[0], False), (rings[-1], True)):
            if profile[0 if not top else -1][1] < 1e-4:
                continue
            c = sum((v.co for v in ring), Vector()) / len(ring)
            cv = bm.verts.new(c)
            for i in range(segs):
                a, b = ring[i], ring[(i + 1) % segs]
                f = bm.faces.new((a, b, cv) if top else (b, a, cv))
                for lp in f.loops:
                    lp[uvl].uv = (0.5, 1.0 if top else 0.0)
                if mat_fn:
                    f.normal_update()
                    f.material_index = mat_fn(c.z, TAU * (i + 0.5) / segs, f.normal)
    return rings


def ellipsoid(bm, center, radii, segs=16, rings=10, matrix=None, mat_index=0):
    """UV sphere scaled to radii, optional extra matrix (rotation) about its centre."""
    geom = bmesh.ops.create_uvsphere(bm, u_segments=segs, v_segments=rings, radius=1.0)
    verts = geom["verts"]
    m = Matrix.Translation(Vector(center)) @ (matrix or Matrix.Identity(4)) @ Matrix.Diagonal((*radii, 1.0))
    bmesh.ops.transform(bm, matrix=m, verts=verts)
    faces = {f for v in verts for f in v.link_faces}
    for f in faces:
        f.material_index = mat_index
    return verts, faces


def box(bm, center, size, mat_index=0, matrix=None):
    geom = bmesh.ops.create_cube(bm, size=1.0)
    verts = geom["verts"]
    m = Matrix.Translation(Vector(center)) @ (matrix or Matrix.Identity(4)) @ Matrix.Diagonal((*size, 1.0))
    bmesh.ops.transform(bm, matrix=m, verts=verts)
    faces = {f for v in verts for f in v.link_faces}
    for f in faces:
        f.material_index = mat_index
    return verts, faces


def cylinder(bm, center, r1, r2, depth, segs=16, mat_index=0, matrix=None):
    geom = bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=segs, radius1=r1, radius2=r2, depth=depth)
    verts = geom["verts"]
    m = Matrix.Translation(Vector(center)) @ (matrix or Matrix.Identity(4))
    bmesh.ops.transform(bm, matrix=m, verts=verts)
    faces = {f for v in verts for f in v.link_faces}
    for f in faces:
        f.material_index = mat_index
    return verts, faces


def box_uv(bm, faces, scale=1.0):
    """World-ish box projection UVs for the given faces."""
    uvl = bm.loops.layers.uv.active
    for f in faces:
        n = f.normal
        ax = max(range(3), key=lambda k: abs(n[k]))
        for lp in f.loops:
            co = lp.vert.co
            if ax == 0:
                lp[uvl].uv = (co.y * scale, co.z * scale)
            elif ax == 1:
                lp[uvl].uv = (co.x * scale, co.z * scale)
            else:
                lp[uvl].uv = (co.x * scale, co.y * scale)


def jitter(verts, amount, seed=0, axes=(1, 1, 1)):
    rnd = random.Random(seed)
    for v in verts:
        v.co.x += rnd.uniform(-amount, amount) * axes[0]
        v.co.y += rnd.uniform(-amount, amount) * axes[1]
        v.co.z += rnd.uniform(-amount, amount) * axes[2]


def rot(x=0.0, y=0.0, z=0.0):
    return Euler((math.radians(x), math.radians(y), math.radians(z)), "XYZ").to_matrix().to_4x4()


def add_modifier_bevel(ob, width, segs=2, angle=40):
    m = ob.modifiers.new("Bevel", "BEVEL")
    m.width = width
    m.segments = segs
    m.limit_method = "ANGLE"
    m.angle_limit = math.radians(angle)
    return m


def apply_modifiers(ob):
    dg = bpy.context.evaluated_depsgraph_get()
    ev = ob.evaluated_get(dg)
    me = bpy.data.meshes.new_from_object(ev)
    old = ob.data
    ob.modifiers.clear()
    ob.data = me
    me.name = old.name
    if old.users == 0:
        bpy.data.meshes.remove(old)


def tri_count(ob):
    return sum(len(p.vertices) - 2 for p in ob.data.polygons)


# ------------------------------------------------------------------ export
def export_glb(sc, path, objects, animations=False):
    """Export just `objects` from scene `sc` as GLB."""
    os.makedirs(os.path.dirname(path), exist_ok=True)
    if bpy.context.window:
        bpy.context.window.scene = sc
    for o in sc.objects:
        o.select_set(False)
    for o in objects:
        o.hide_set(False)
        o.select_set(True)
    kw = dict(filepath=path, export_format="GLB", use_selection=True, use_active_scene=True,
              export_apply=True, export_yup=True, export_texcoords=True, export_normals=True,
              export_materials="EXPORT", export_cameras=False, export_lights=False, export_extras=True)
    if animations:
        kw.update(export_animations=True, export_animation_mode="NLA_TRACKS", export_force_sampling=True,
                  export_frame_step=1, export_optimize_animation_size=True, export_skins=True,
                  export_morph=False, export_def_bones=False, export_anim_single_armature=True,
                  export_reset_pose_bones=True)
    else:
        kw.update(export_animations=False, export_skins=False)
    bpy.ops.export_scene.gltf(**kw)
    for o in objects:
        o.select_set(False)
    return os.path.getsize(path)


def save_blend(path, scenes):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    bpy.data.libraries.write(path, set(scenes), fake_user=True, compress=True)
