"""
Assembles complete droids from the built components using the same socket rules as
src/droids/assembler.js, so the attachment standard can be checked inside Blender.
Instances share mesh data with the originals (nothing is duplicated on export).
"""
import bpy
from mathutils import Vector, Matrix


def _inst(src, col, name=None):
    ob = bpy.data.objects.new(name or (src.name + "_i"), src.data)
    col.objects.link(ob)
    return ob


def _sock(root, sname):
    for c in root.children:
        if c.name.endswith("__S_" + sname):
            return c.matrix_local.translation.copy()
    return None


def _copy_tree(src, col, parent, at):
    """Instance src (a component root) and its mesh children under parent at local 'at'."""
    ob = _inst(src, col)
    ob.parent = parent
    ob.location = at
    for c in src.children:
        if c.type == "MESH":
            k = _inst(c, col)
            k.parent = ob
            k.matrix_parent_inverse = Matrix.Identity(4)
            k.location = c.location.copy()
            k.rotation_euler = c.rotation_euler.copy()
    return ob


def assemble(col, at, body, dome, mob, weapons=(None, None), accs=None, armor=None):
    O = bpy.data.objects
    root = bpy.data.objects.new("droid_preview", None)
    col.objects.link(root)
    root.location = at
    mob_src = O[mob]
    m = _copy_tree(mob_src, col, root, Vector((0, 0, 0)))
    H = _sock(mob_src, "body")
    b_src = O[body]
    b = _copy_tree(b_src, col, root, H)
    # side legs onto the body's shoulder sockets
    for side in ("L", "R"):
        leg = next((c for c in m.children if c.data and c.data.name.endswith("__leg" + side)), None)
        sh = _sock(b_src, "shoulder" + side)
        if leg is not None and sh is not None:
            leg.location = H + sh
    d_src = O[dome]
    d = _copy_tree(d_src, col, b, _sock(b_src, "dome"))
    if armor:
        a = _copy_tree(O[armor], col, b, Vector((0, 0, 0)))
        s = b_src.get("radius", 0.34) / 0.34
        a.scale = (s, s, 1)
    for slot, wid in zip(("R", "L"), weapons):
        if wid and wid in O:
            w = _copy_tree(O[wid], col, b, _sock(b_src, "weapon" + slot))
            if slot == "L":
                w.scale = (-1, 1, 1)
    for slot, aid in (accs or {}).items():
        if not aid:
            continue
        src = O[aid]
        if slot == "dome_top":
            _copy_tree(src, col, d, _sock(d_src, "top"))
        elif slot == "dome_side":
            _copy_tree(src, col, d, _sock(d_src, "side"))
        elif slot == "body_front":
            _copy_tree(src, col, b, _sock(b_src, "front"))
        elif slot == "body_back":
            _copy_tree(src, col, b, _sock(b_src, "back"))
    return root
