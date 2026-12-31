"""Step 1 of the rider: the person under the clothes.

Runs in WASD Engine's Blender (blender_run_script), which carries the MPFB / MakeHuman add-on. Only its
CC0 system assets are used. Writes rider_human.npz (mesh, weights, joints) and rider_skin.png.
Usage: rider_human.py -- <output folder>
"""
import sys, os
import numpy as np
import bpy
import wasd_addons
wasd_addons.enable("mpfb")
import wasd_mpfb as m

OUT = sys.argv[sys.argv.index('--') + 1]
for x in list(bpy.data.objects): bpy.data.objects.remove(x)
body = m.human('male', quality='crowd', ethnicity='caucasian', cc0=True, outfit=[], hair=False, brows=False, lashes=False,
               age=26, seed=11, build={'height': .55, 'weight': .42, 'muscle': .62, 'proportions': .7}, face='angular')
rig = body.parent
rig.data.pose_position = 'REST'
bpy.context.view_layer.update()
dg = bpy.context.evaluated_depsgraph_get()
me = bpy.data.meshes.new_from_object(body.evaluated_get(dg), preserve_all_data_layers=True, depsgraph=dg)
co = np.empty(len(me.vertices) * 3); me.vertices.foreach_get('co', co)
V = co.reshape(-1, 3)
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
H = np.array([tuple(b.head_local) for b in rig.data.bones]); T = np.array([tuple(b.tail_local) for b in rig.data.bones])
parents = [b.parent.name if b.parent else '' for b in rig.data.bones]
best = None
for img in bpy.data.images:
    if 'diffuse' in img.name.lower() and img.size[0] >= 1024: best = img
if best:
    best.filepath_raw = os.path.join(OUT, 'rider_skin.png'); best.file_format = 'PNG'; best.save()
np.savez_compressed(os.path.join(OUT, 'rider_human.npz'), V=V, F=F, UV=UV, W=W, bones=np.array(bones), parents=np.array(parents), H=H, T=T)
print('BOUNDS', V.min(0), V.max(0), len(V), len(F), best and tuple(best.size))
for b, h, t, p in zip(bones, H, T, parents): print(b, np.round(h, 3), np.round(t, 3), p)
