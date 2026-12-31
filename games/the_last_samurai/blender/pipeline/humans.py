"""Step 1 of the characters: makes the people under the clothes.

Runs in WASD Engine's Blender (blender_run_script), which carries the MPFB / MakeHuman add-on. Only its
CC0 system assets are used. Writes blender/characters/humans/<name>.npz (mesh, weights, joints, eyes)
and <name>_skin.png (a cylinder projection of the head, which face_atlas.py turns into the game's file).
Usage: humans.py -- <absolute path of blender/characters/humans>
"""
import sys, os, math
import numpy as np
import bpy
import wasd_addons
wasd_addons.enable("mpfb")
import wasd_mpfb as m

OUT = sys.argv[sys.argv.index('--') + 1]
PEOPLE = {
    'hiroshi': dict(gender='male', age=28, seed=7, build={'height': .55, 'weight': .42, 'muscle': .72, 'proportions': .7}, face='angular'),
    'warrior': dict(gender='male', age=42, seed=21, build={'height': .55, 'weight': .5, 'muscle': .75, 'proportions': .6}, face='square'),
    'sumo': dict(gender='male', age=33, seed=33, build={'height': .55, 'weight': 1., 'muscle': .85, 'proportions': .4}, face='round'),
    'elder': dict(gender='male', age=66, seed=12, build={'height': .45, 'weight': .4, 'muscle': .4, 'proportions': .5}, face='oval'),
    'woman': dict(gender='female', age=30, seed=5, build={'height': .5, 'weight': .42, 'muscle': .45, 'proportions': .6}, face='heart'),
}

def image_array(img):
    a = np.empty(img.size[0] * img.size[1] * 4, np.float32); img.pixels.foreach_get(a)
    return a.reshape(img.size[1], img.size[0], 4)

def skin_image(ob):
    best = None
    for img in bpy.data.images:
        if 'diffuse' in img.name.lower() and img.size[0] >= 1024: best = img
    return best

def sample(img, uv):
    h, w = img.shape[:2]
    x, y = (uv[:, 0] % 1) * (w - 1), (uv[:, 1] % 1) * (h - 1)
    x0, y0 = x.astype(int), y.astype(int); x1, y1 = np.minimum(x0 + 1, w - 1), np.minimum(y0 + 1, h - 1)
    fx, fy = (x - x0)[:, None], (y - y0)[:, None]
    return (img[y0, x0, :3] * (1 - fx) + img[y0, x1, :3] * fx) * (1 - fy) + (img[y1, x0, :3] * (1 - fx) + img[y1, x1, :3] * fx) * fy

for name, o in PEOPLE.items():
    for x in list(bpy.data.objects): bpy.data.objects.remove(x)
    for x in list(bpy.data.images): bpy.data.images.remove(x)
    body = m.human(o.pop('gender'), quality='crowd', ethnicity='asian', cc0=True, outfit=[], hair=False, brows=False, lashes=False, **o)
    rig = body.parent
    rig.data.pose_position = 'REST'
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()
    ev = body.evaluated_get(dg)
    me = bpy.data.meshes.new_from_object(ev, preserve_all_data_layers=True, depsgraph=dg)
    # Blender (z up, facing -y) to game space (y up, facing +z).
    conv = lambda p: np.stack([p[:, 0], p[:, 2], -p[:, 1]], 1)
    co = np.empty(len(me.vertices) * 3); me.vertices.foreach_get('co', co)
    V = conv(co.reshape(-1, 3))
    faces = [tuple(p.vertices) for p in me.polygons]
    F = np.array([f if len(f) == 4 else (*f, -1) for f in faces], np.int32)
    uvl = me.uv_layers[0].data
    UV = np.zeros((len(faces), 4, 2), np.float32)
    for i, p in enumerate(me.polygons):
        for k, li in enumerate(p.loop_indices): UV[i, k] = uvl[li].uv
    bones = [b.name for b in rig.data.bones]
    W = np.zeros((len(V), len(bones)), np.float32)
    gn = {g.index: bones.index(g.name) for g in body.vertex_groups if g.name in bones}
    for v in me.vertices:
        for g in v.groups:
            if g.group in gn: W[v.index, gn[g.group]] = g.weight
    W /= np.maximum(W.sum(1, keepdims=True), 1e-6)
    H = conv(np.array([tuple(b.head_local) for b in rig.data.bones])); T = conv(np.array([tuple(b.tail_local) for b in rig.data.bones]))
    # Eyes: the small proxy mesh with 96 or 741 vertices, whichever sits in the head.
    eye = None
    for x in bpy.data.objects:
        if x.type == 'MESH' and x is not body and len(x.data.vertices) < 400:
            c = conv(np.array([tuple(x.matrix_world @ v.co) for v in x.data.vertices]))
            if c[:, 1].min() > H[bones.index('head')][1] - .05: eye = (c, np.array([list(p.vertices) + [-1] * (4 - len(p.vertices)) for p in x.data.polygons]))
    img = image_array(skin_image(body))
    # Skin color of every vertex, for the parts that are colored by vertex.
    vuv = np.zeros((len(V), 2)); 
    for f, u in zip(faces, UV):
        for k, i in enumerate(f): vuv[i] = u[k]
    C = sample(img, vuv)
    np.savez_compressed(os.path.join(OUT, name + '.npz'), V=V.astype(np.float32), F=F, UV=UV, W=W, bones=np.array(bones), H=H, T=T, C=C.astype(np.float32),
                        eyeV=eye[0] if eye else np.zeros((0, 3)), eyeF=eye[1] if eye else np.zeros((0, 4), int))
    # The head, unrolled around its axis: the front gets most of the width.
    hw = W[:, bones.index('head')] + W[:, bones.index('neck_01')]
    hc = V[hw > .5]; lo, hi = H[bones.index('neck_01')][1] - .02, hc[:, 1].max() + .004
    ax = (hc[:, 2].min() + hc[:, 2].max()) / 2 - .01
    S = 512; out = np.zeros((S, S, 4), np.float32)
    def cell(p):
        a = np.arctan2(p[:, 0], p[:, 2] - ax) / math.pi
        u = .5 + .5 * np.sign(a) * np.abs(a) ** .72
        return np.stack([u, (p[:, 1] - lo) / (hi - lo)], 1)
    cu = cell(V)
    for fi, f in enumerate(faces):
        if min(hw[list(f)]) < .3: continue
        for tri in ((0, 1, 2), (0, 2, 3)) if len(f) == 4 else ((0, 1, 2),):
            p = cu[[f[k] for k in tri]] * S; s = UV[fi][list(tri)]
            if np.ptp(p[:, 0]) > S * .5: continue
            x0, y0 = np.floor(p.min(0)).astype(int) - 1; x1, y1 = np.ceil(p.max(0)).astype(int) + 1
            x0, y0, x1, y1 = max(x0, 0), max(y0, 0), min(x1, S - 1), min(y1, S - 1)
            if x1 < x0 or y1 < y0: continue
            gx, gy = np.meshgrid(np.arange(x0, x1 + 1) + .5, np.arange(y0, y1 + 1) + .5)
            d = (p[1, 0] - p[0, 0]) * (p[2, 1] - p[0, 1]) - (p[2, 0] - p[0, 0]) * (p[1, 1] - p[0, 1])
            if abs(d) < 1e-9: continue
            b1 = ((gx - p[0, 0]) * (p[2, 1] - p[0, 1]) - (p[2, 0] - p[0, 0]) * (gy - p[0, 1])) / d
            b2 = ((p[1, 0] - p[0, 0]) * (gy - p[0, 1]) - (gx - p[0, 0]) * (p[1, 1] - p[0, 1])) / d
            b0 = 1 - b1 - b2
            ok = (b0 > -.02) & (b1 > -.02) & (b2 > -.02)
            # Only the outer skin: the inside of the mouth lies behind it.
            if not ok.any(): continue
            r = np.linalg.norm(V[[f[k] for k in tri]][:, [0, 2]] - (0, ax), axis=1).mean()
            uv = b0[ok][:, None] * s[0] + b1[ok][:, None] * s[1] + b2[ok][:, None] * s[2]
            yy, xx = gy[ok].astype(int), gx[ok].astype(int)
            keep = out[yy, xx, 3] < r
            out[yy[keep], xx[keep], :3] = sample(img, uv[keep]); out[yy[keep], xx[keep], 3] = r
    im = bpy.data.images.new(name + '_skin', S, S, alpha=True); a = out.copy(); a[..., 3] = (a[..., 3] > 0)
    im.pixels.foreach_set(a.ravel()); im.filepath_raw = os.path.join(OUT, name + '_skin.png'); im.file_format = 'PNG'; im.save()
    print('HUMAN', name, V.shape, F.shape, 'eye', None if eye is None else eye[0].shape, 'height', V[:, 1].max(), 'lo/hi/ax', lo, hi, ax, 'img', img.shape)
