# Step 5 of the rider build: textures and GLB files for the game.
import bpy, os, math
import numpy as np
from mathutils import Vector
import wasd_addons
from rider_build import *
from rider_clothes import smoothstep

GAME = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
TEX = os.path.join(GAME, 'assets', 'textures', 'rider')
HEAD_CROP = (.635, .15, .985, .83)      # part of the MakeHuman skin layout that holds the head
SKIN = {'male': ('young_caucasian_male', 'young_lightskinned_male_diffuse.png'),
        'female': ('young_caucasian_female2', 'young_lightskinned_female_diffuse2.png')}
HAIR = {'short_male': 'short01', 'short_female': 'bob02', 'ponytail': 'ponytail01', 'long': 'long01'}


def lib(*p): return os.path.join(wasd_addons.assets('mpfb'), *p)


def read(path):
    im = bpy.data.images.load(path, check_existing=False)
    try: im.alpha_mode = 'CHANNEL_PACKED'
    except Exception: pass
    w, h = im.size; a = np.empty(w * h * 4, np.float32); im.pixels.foreach_get(a); bpy.data.images.remove(im)
    return a.reshape(h, w, 4)


def resize(a, w, h):
    H, W = a.shape[:2]
    if W % w == 0 and H % h == 0: return a.reshape(h, H // h, w, W // w, -1).mean((1, 3))
    # Area average by way of cumulative sums.
    def ax(a, n, axis):
        N = a.shape[axis]; c = np.cumsum(np.concatenate([np.zeros_like(np.take(a, [0], axis)), a], axis), axis, dtype=np.float64)
        e = np.linspace(0, N, n + 1); i = np.minimum(e.astype(int), N - 1); t = (e - i).reshape([-1 if k == axis else 1 for k in range(a.ndim)])
        v = np.take(c, i, axis) * (1 - t) + np.take(c, i + 1, axis) * t
        return np.diff(v, axis=axis) * n / N
    return ax(ax(a, h, 0), w, 1).astype(np.float32)


def write(name, a, q=80, folder=None):
    folder = folder or TEX; os.makedirs(folder, exist_ok=True)
    h, w = a.shape[:2]
    if a.shape[2] == 3: a = np.concatenate([a, np.ones((h, w, 1), a.dtype)], 2)
    im = bpy.data.images.new('w', w, h, alpha=True); im.alpha_mode = 'CHANNEL_PACKED'
    im.pixels.foreach_set(np.clip(a, 0, 1).astype(np.float32).ravel())
    p = os.path.join(folder, name + '.webp'); im.filepath_raw = p; im.file_format = 'WEBP'; im.save(quality=q); bpy.data.images.remove(im)
    return p, os.path.getsize(p)


def lin(c): return np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
def srgb(c): c = np.clip(c, 0, 1); return np.where(c <= .0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - .055)


def raster(ob, mat_names, size, crop, data, faces=None):
    """Paints per-vertex data into the UV layout. Returns the image and the covered area."""
    w, h = size; img = np.zeros((h, w, data.shape[1]), np.float32); cov = np.zeros((h, w), bool)
    me = ob.data; me.calc_loop_triangles(); uv = np.empty(len(me.loops) * 2, np.float32); me.uv_layers[0].data.foreach_get('uv', uv); uv = uv.reshape(-1, 2)
    x0, y0, x1, y1 = crop; uv = (uv - [x0, y0]) / [x1 - x0, y1 - y0] * [w, h]
    ok = {i for i, m in enumerate(me.materials) if mat_names and m.name in mat_names}
    for t in me.loop_triangles:
        if faces is not None:
            if not faces[t.polygon_index]: continue
        elif t.material_index not in ok: continue
        p = uv[list(t.loops)]; d = data[list(t.vertices)]
        lo = np.floor(p.min(0) - 1).astype(int); hi = np.ceil(p.max(0) + 1).astype(int); lo = np.maximum(lo, 0); hi = np.minimum(hi, [w, h])
        if (hi <= lo).any(): continue
        X, Y = np.meshgrid(np.arange(lo[0], hi[0]) + .5, np.arange(lo[1], hi[1]) + .5)
        a, b, c = p; det = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1])
        if abs(det) < 1e-9: continue
        l0 = ((b[1] - c[1]) * (X - c[0]) + (c[0] - b[0]) * (Y - c[1])) / det; l1 = ((c[1] - a[1]) * (X - c[0]) + (a[0] - c[0]) * (Y - c[1])) / det; l2 = 1 - l0 - l1
        e = -.12; m = (l0 >= e) & (l1 >= e) & (l2 >= e)
        v = l0[..., None] * d[0] + l1[..., None] * d[1] + l2[..., None] * d[2]
        img[lo[1]:hi[1], lo[0]:hi[0]][m] = v[m]; cov[lo[1]:hi[1], lo[0]:hi[0]] |= m
    return img, cov


def grow(a, cov, n=6):
    """Extends the painted area past its edges, so that nothing bleeds in at smaller sizes."""
    a = a.copy(); cov = cov.copy()
    for _ in range(n):
        s = np.zeros_like(a); k = np.zeros(cov.shape, np.float32)
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            r = np.roll(cov, (dy, dx), (0, 1)); s += np.roll(a, (dy, dx), (0, 1)) * r[..., None]; k += r
        m = ~cov & (k > 0); a[m] = s[m] / k[m][:, None]; cov |= m
    return a, cov


def vnoise(shape, cell, seed):
    rng = np.random.default_rng(seed); h, w = shape; g = rng.random((h // cell + 3, w // cell + 3)).astype(np.float32)
    y = np.arange(h) / cell; x = np.arange(w) / cell; iy = y.astype(int); ix = x.astype(int); fy = (y - iy)[:, None]; fx = (x - ix)[None]
    fy = fy * fy * (3 - 2 * fy); fx = fx * fx * (3 - 2 * fx)
    return (g[iy][:, ix] * (1 - fy) + g[iy + 1][:, ix] * fy) * (1 - fx) + (g[iy][:, ix + 1] * (1 - fy) + g[iy + 1][:, ix + 1] * fy) * fx


def skin_textures(C, out):
    g = C['gender']; skin = out['skin']; src = lin(read(lib('skins', *SKIN[g]))[..., :3]); H, W = src.shape[:2]
    A = get_vec(skin.data, 'A'); sizes = {}
    x0, y0, x1, y1 = HEAD_CROP; head = src[int(y0 * H):int(y1 * H), int(x0 * W):int(x1 * W)]
    base = C['src']['body']; BA = get_vec(base.data, 'A'); BW = weights(base)
    pos, cov = raster(base, None, (512, 1024), HEAD_CROP, BA, face_mean(base, BW[:, BONES.index('head')] + BW[:, BONES.index('neck')]) > .4)
    head = resize(head, 512, 1024)
    nk = C['restJ']['neck']; eyeA = get_vec(C['src']['eyes'].data, 'A'); ez = eyeA[:, 2].mean(); ef = eyeA[:, 1].min()
    # The average colour of the cheeks and forehead becomes 1.
    face = cov & (pos[..., 1] < ef + .05) & (np.abs(pos[..., 2] - ez) < .07)
    ref = np.median(head[face], 0)
    def norm(a):
        r = a / ref; l = r.mean(-1, keepdims=True); return l + (r - l) * .75
    h2, c2 = grow(norm(head) * cov[..., None], cov, 10); h2[~c2] = 1
    sizes['head'] = write('skin_%s_head' % g, srgb(h2 / 1.5), 82)
    body = resize(src, 512, 512); 
    # Only skin that can show: arms, hands, legs below the shorts, feet, and the neck down to the collar.
    cen = face_mean(base, BA)
    arm = face_mean(base, group_w(BW, ['armL', 'foreL', 'handL', 'armR', 'foreR', 'handR'])) > .3
    show = arm | (cen[:, 2] < C['restJ']['shinL'].z + .2) | (cen[:, 2] > C['restJ']['neck'].z - .095)
    _, cb = raster(base, None, (512, 512), (0, 0, 1, 1), BA, show)
    bn = norm(body); m = cb & (bn.mean(-1) > .3); bn = bn / np.median(bn[m], 0) * np.array([.97, .95, .94])
    b2, c3 = grow(bn * cb[..., None], cb, 6); b2[~c3] = 1
    # Everything the clothes hide is a plain colour.
    sizes['body'] = write('skin_%s_body' % g, srgb(b2 / 1.5), 78)

    # Masks: red = beard, green = shaved scalp, blue = freckles.
    x, y, z = np.abs(pos[..., 0]), pos[..., 1], pos[..., 2]
    P = A[weights(skin)[:, BONES.index('head')] > .8]; front = P[np.abs(P[:, 0]) < .012]
    nose = front[np.argmin(front[:, 1])]; chin = front[front[:, 1] < nose[1] + .05][:, 2].min()
    mouth = chin + (nose[2] - chin) * .56
    top = mouth + .0135 + .020 * smoothstep(.034, .058, x) + (ez - mouth - .012) * smoothstep(.062, .070, x)
    beard = smoothstep(top + .003, top - .004, z) * smoothstep(chin - .035, chin - .004, z + np.maximum(0, y - nose[1] - .05) * .55)
    beard *= smoothstep(nose[1] + .135, nose[1] + .118, y)
    lips = np.sqrt((x / .0265) ** 2 + ((z - mouth + .001) / .0095) ** 2); beard *= smoothstep(.95, 1.2, lips)
    beard *= 1 - .75 * np.exp(-(x / .006) ** 2 - ((z - mouth - .014) / .004) ** 2)
    n1 = vnoise(beard.shape, 2, 1); n2 = vnoise(beard.shape, 9, 2)
    beard = np.clip(beard * (.75 + .5 * n2) - (1 - beard) * n1 * .6, 0, 1) * (.72 + .42 * n1)
    c = np.array([0, (P[:, 1].min() + P[:, 1].max()) / 2, P[:, 2].max() - .105]); d = pos - c
    line = .036 + .035 * smoothstep(.02, -.07, d[..., 1]) - .085 * smoothstep(.015, .06, d[..., 1]) - .03 * smoothstep(.058, .068, x) * smoothstep(-.035, -.02, d[..., 1])
    scalp = smoothstep(line - .006, line + .009, d[..., 2]) * (.78 + .3 * vnoise(beard.shape, 2, 5))
    fr = np.zeros(beard.shape, np.float32); rng = np.random.default_rng(8)
    cheek = cov & (x < .058) & (z < ez - .008) & (z > mouth + .012) & (y < nose[1] + .06)
    ys, xs = np.nonzero(cheek); yy, xx = np.mgrid[-4:5, -4:5]
    for i in rng.choice(len(ys), 120):
        r = 1.0 + rng.random() * 1.1; s = np.exp(-(xx ** 2 + yy ** 2) / (r * r)) * (.45 + .5 * rng.random())
        a, b = ys[i], xs[i]
        if 4 <= a < 1020 and 4 <= b < 508: fr[a - 4:a + 5, b - 4:b + 5] = np.maximum(fr[a - 4:a + 5, b - 4:b + 5], s)
    M = np.stack([beard, scalp, fr], -1) * cov[..., None]; M, _ = grow(M, cov, 4)
    sizes['masks'] = write('face_%s_masks' % g, M, 80)
    return sizes


def shared_textures():
    out = {}
    for k, asset in HAIR.items():
        d = lib('hair', asset); f = next(x for x in os.listdir(d) if x.endswith('.png') and 'diffuse' in x)
        a = read(os.path.join(d, f)); al = a[..., 3:]; l = lin(a[..., :3]) @ np.array([.3, .5, .2]); m = al[..., 0] > .6
        l = l / np.median(l[m]); l = np.clip(l, 0, 3) ** .62
        if asset == 'long01': l *= .75 + .25 * smoothstep(0, .5, np.linspace(0, 1, len(l)))[:, None]
        rgb = np.repeat(np.clip(l * .5, .03, 1)[..., None], 3, 2)
        # The watermark strip of the source image is not part of any strand.
        fill = np.where(al > .02, rgb, .4); q = np.concatenate([fill, al], 2); s = 512
        r = resize(np.concatenate([q[..., :3] * np.maximum(al, .003), al], 2), s, s); r[..., :3] /= np.maximum(r[..., 3:], .003)
        out[k] = write('hair_' + k, np.concatenate([srgb(r[..., :3]), r[..., 3:]], 2), 72)
    a = read(lib('eyes', 'materials', 'brown_eye.png')); out['eye'] = write('eye_brown', resize(a[..., :3], 256, 256), 80)
    # Strands for the modelled styles.
    n = np.random.default_rng(1); w = np.repeat(n.random((1, 128)), 256, 0); w = (w + np.roll(w, 1, 1)) / 2
    v = np.linspace(.62, 1.05, 256)[:, None]; st = np.clip((.55 + .6 * (w - .5)) * v, 0, 1); out['strand'] = write('hair_strands', np.repeat(st[..., None], 3, 2), 75)
    return out


# ---------------------------------------------------------------- GLB
LOD = dict(skin=2600, eyes=100, top=1100, bottom=900, vest=1300, gloves=420, shoes=360, hair=900, gear=750, eye_=420)


def armature(C):
    ad = bpy.data.armatures.new('rig'); ob = bpy.data.objects.new('rig', ad); bpy.context.scene.collection.objects.link(ob)
    with bpy.context.temp_override(active_object=ob, object=ob, selected_objects=[ob]):
        bpy.context.view_layer.objects.active = ob; bpy.ops.object.mode_set(mode='EDIT')
        eb = {}
        for b in BONES:
            e = ad.edit_bones.new(b); e.head = C['joints'][b]; e.tail = Vector(C['joints'][b]) + Vector((0, .04, 0)); e.roll = 0; eb[b] = e
            if b in PARENT: e.parent = eb[PARENT[b]]
        bpy.ops.object.mode_set(mode='OBJECT')
    return ob


def keys(ob, sets):
    me = ob.data; co = coords(me); ob.shape_key_add(name='Basis')
    for k, d in sets.items():
        kb = ob.shape_key_add(name=k); kb.data.foreach_set('co', (co + d).astype(np.float32).ravel())


def export(C, out, path):
    rig = armature(C); sel = [rig]
    order = list(out)
    # The meshes in the GLB take over the plain names.
    for name in order: out[name].name = name + '_src'
    for name in order:
        ob = out[name]
        if 'REST' in ob.data.attributes: set_co(ob.data, get_vec(ob.data, 'REST'))
        for lod in (0, 1):
            pre = next((p for p in LOD if name.startswith(p)), None)
            if lod and not pre: continue
            o = dup(ob, name + ('_lod' if lod else ''))
            if lod:
                b = boundary(o) * .85
                decimate(o, LOD[pre], np.maximum(b, .35) if name == 'skin' else np.maximum(b * .6, .2))
            o.data.validate()
            at = o.data.attributes; g = lambda k: get_vec(o.data, k)
            sets = {}
            if 'VEST' in at: sets['vest'] = g('VEST')
            if 'E_smile' in at and not lod and name != 'eyes':
                A = g('A'); side = smoothstep(-.012, .012, A[:, 0:1]); up = smoothstep(.0, .02, A[:, 0:1])
                sets['smile'] = g('E_smile') * .75 + g('E_mouth_wide') * .35 + g('E_squint') * .25
                sets['focus'] = g('E_brows_down') * .9 + g('E_squint') * .7
                sets['cheeky'] = g('E_smile') * (.25 + .95 * side) + g('E_brows_up') * up * .9
            if sets: keys(o, sets)
            for a in [a.name for a in at if a.name in ('A', 'P', 'VEST', 'REST', 'G', 'PAD') or a.name.startswith('E_') or a.name.startswith('WASD')]: at.remove(at[a])
            if not (name.startswith('top') or name.startswith('bottom') or name.startswith('vest')):
                while len(o.data.uv_layers) > 1: o.data.uv_layers.remove(o.data.uv_layers[1])
            md = o.modifiers.new('rig', 'ARMATURE'); md.object = rig; o.parent = rig; sel.append(o)
    # The head uses its own crop of the skin texture.
    x0, y0, x1, y1 = HEAD_CROP
    for o in sel[1:]:
        if o.name.startswith('skin'):
            me = o.data; uv = np.empty(len(me.loops) * 2, np.float32); me.uv_layers[0].data.foreach_get('uv', uv); uv = uv.reshape(-1, 2)
            hi = next(i for i, mm in enumerate(me.materials) if mm.name == 'skin_head')
            for p in me.polygons:
                if p.material_index == hi:
                    r = slice(p.loop_start, p.loop_start + p.loop_total); uv[r] = (uv[r] - [x0, y0]) / [x1 - x0, y1 - y0]
            me.uv_layers[0].data.foreach_set('uv', uv.ravel())
    for o in bpy.data.objects: o.select_set(False) if o.name in bpy.context.view_layer.objects else None
    for o in sel: o.hide_viewport = False; o.select_set(True)
    kw = dict(filepath=path, export_format='GLB', use_selection=True, export_yup=True, export_skins=True, export_morph=True, export_morph_normal=False,
              export_materials='EXPORT', export_animations=False, export_attributes=False, export_all_influences=False, export_influence_nb=4,
              export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_rest_position_armature=True, export_def_bones=False, export_extras=False)
    import logging; logging.disable(logging.INFO)
    ok = {p.identifier for p in bpy.ops.export_scene.gltf.get_rna_type().properties}
    bpy.ops.export_scene.gltf(**{k: v for k, v in kw.items() if k in ok})
    return os.path.getsize(path)
