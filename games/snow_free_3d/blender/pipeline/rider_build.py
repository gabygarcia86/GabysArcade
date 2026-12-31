"""Step 3 of the rider: details, gloves, boots, face, helmet, goggles, rig, weights and baked maps.
Usage: rider_build.py -- <folder for check pictures> [bake]
Writes blender/characters/character_rider.blend, blender/exports/character_rider_raw.glb and the raw maps."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
OUT = args()[0]; BAKE = 'bake' in args()
CH = os.path.join(BL, 'characters')
D = np.load(os.path.join(CH, 'rider_human.npz')); V, F, W, UVB = D['V'], D['F'], D['W'], D['UV']; B = list(D['bones']); H = {b: h for b, h in zip(B, D['H'])}; T = {b: t for b, t in zip(B, D['T'])}
clear()
polys = [tuple(int(i) for i in f if i >= 0) for f in F]
def lerp(a, b, t): return np.asarray(a) * (1 - t) + np.asarray(b) * t

# ---- bones: MakeHuman's skeleton folded into the game's 19
GROUP = {'hips': ('Root', 'pelvis'), 'spine': ('spine_01', 'spine_02'), 'chest': ('spine_03',), 'neck': ('neck_01',), 'head': ('head',)}
for s, l in (('L', 'l'), ('R', 'r')):
    GROUP |= {'clav' + s: ('clavicle_' + l,), 'arm' + s: ('upperarm_' + l,), 'fore' + s: ('lowerarm_' + l,), 'hand' + s: tuple(f'{n}_{l}' for n in ('hand', 'index_01', 'index_02', 'index_03', 'middle_01', 'middle_02', 'middle_03', 'ring_01', 'ring_02', 'ring_03', 'pinky_01', 'pinky_02', 'pinky_03', 'thumb_01', 'thumb_02', 'thumb_03')), 'thigh' + s: ('thigh_' + l,), 'shin' + s: ('calf_' + l,), 'foot' + s: ('foot_' + l, 'ball_' + l)}
NAMES = list(GROUP); WB = np.stack([sum(W[:, B.index(b)] for b in bs) for bs in GROUP.values()], 1)
J = {n: H[bs[0]] for n, bs in GROUP.items()}; J['hips'] = H['pelvis']
def tip(n, bs):
    nxt = {'hips': 'spine', 'spine': 'chest', 'chest': 'neck', 'neck': 'head'}.get(n)
    if nxt: return J[nxt]
    for a, b in (('clav', 'arm'), ('arm', 'fore'), ('fore', 'hand'), ('thigh', 'shin'), ('shin', 'foot')):
        if n[:-1] == a: return J[b + n[-1]]
    return T[bs[0]] if n == 'head' else (J[n] + np.array([.02 * (1 if n[-1] == 'L' else -1), -.12, -.05]))
PAR = {'hips': None, 'spine': 'hips', 'chest': 'spine', 'neck': 'chest', 'head': 'neck'}
for s in 'LR': PAR |= {'clav' + s: 'chest', 'arm' + s: 'clav' + s, 'fore' + s: 'arm' + s, 'hand' + s: 'fore' + s, 'thigh' + s: 'hips', 'shin' + s: 'thigh' + s, 'foot' + s: 'shin' + s}
rig = armature('rider_rig', {n: (J[n], tip(n, GROUP[n]), PAR[n]) for n in NAMES})

M = {'jacket': mat('jacket', (.55, .02, .02), .62), 'pants': mat('pants', (.035, .037, .045), .7), 'gloves': mat('gloves', (.03, .03, .035), .6), 'boots': mat('boots', (.05, .052, .06), .5), 'skin': mat('skin', (.6, .38, .28), .55), 'trim': mat('trim', (.03, .03, .035), .75),
     'helmet': mat('helmet', (.05, .05, .055), .28), 'helmet_trim': mat('helmet_trim', (.018, .018, .02), .8), 'goggles': mat('goggles', (.03, .03, .035), .4), 'lens': mat('lens', (.05, .16, .4), .06, .9)}
low, high = [], []      # the pieces that share the outfit's maps
def piece(name, hi, m, budget, w=None, col=None, msk=None, self_bake=False):
    """hi becomes a light mesh with weights. col is its color map, msk (accent, roughness)."""
    P = co(hi); n = len(P)
    vcol(hi, 'col', np.ones((n, 3)) if col is None else col); vcol(hi, 'msk', np.stack([np.zeros(n), np.full(n, .65), np.zeros(n)], 1) if msk is None else msk)
    lo = dup(hi, name); lo.data.materials.clear(); lo.data.materials.append(M[m]); 
    for a in list(lo.data.color_attributes): lo.data.color_attributes.remove(a)
    decimate(lo, budget); hi.name = name + '_high'; lo.name = name
    if w is None: X = smooth_field(lo, near_weights(co(lo), V, F, WB), 6)
    else: low_now[0] = lo; X = w(co(lo))
    lo['w'] = 1; low.append(lo); high.append(hi); WT[name] = X; return lo
WT = {}; low_now = [None]
def rigid(bone):
    def f(P): X = np.zeros((len(P), len(NAMES))); X[:, NAMES.index(bone)] = 1; return X
    return f
def ring(P, c, axis, k=40, half=.013, pad=0.):
    """The outline of a garment where a plane cuts it, as k points."""
    a, b, d = frame(axis, (0, -1, 0) if abs(axis[2]) > .8 else (0, 0, 1)); Q = P - c; near = np.abs(Q @ d) < half; x, y = Q[near] @ a, Q[near] @ b
    keep = np.hypot(x, y) < .32; x, y = x[keep], y[keep]; th = np.arctan2(y, x); r = np.hypot(x, y); out = []
    for i in range(k):
        t = -math.pi + 2 * math.pi * i / k; dd = np.abs((th - t + math.pi) % (2 * math.pi) - math.pi); s = dd < .16
        out.append(np.percentile(r[s], 85) if s.any() else np.nan)
    out = np.array(out); out = np.where(np.isnan(out), np.nanmean(out), out)
    for _ in range(3): out = (np.roll(out, 1) + out * 2 + np.roll(out, -1)) / 4
    t = -math.pi + 2 * math.pi * np.arange(k) / k
    return c + np.outer(np.cos(t) * (out + pad), a) + np.outer(np.sin(t) * (out + pad), b), a, b, d
def band(name, P, c, axis, h, thick, pad=.002, ribs=0, m=None):
    """A sewn band around a garment."""
    R, a, b, d = ring(P, np.asarray(c), axis); k = len(R); C = R.mean(0); v, f = [], []; prof = [(-.5, -1), (-.5, .2), (-.38, .8), (0, 1), (.38, .8), (.5, .2), (.5, -1)]
    for (u, o) in prof:
        for i in range(k):
            q = R[i] - C; q /= np.linalg.norm(q); v.append(R[i] + d * u * h + q * (pad + o * thick + (ribs * (i % 2) if abs(u) < .45 else 0)))
    for j in range(len(prof) - 1):
        for i in range(k): f.append((j * k + i, j * k + (i + 1) % k, (j + 1) * k + (i + 1) % k, (j + 1) * k + i))
    o = new(name, v, f); bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(o.data); bm.free(); return o
def groove(P, a, b, width=.0035): # distance-based groove along a line from a to b, 1 on the line
    a, b = np.asarray(a), np.asarray(b); t = np.clip((P - a) @ (b - a) / ((b - a) @ (b - a)), 0, 1); d = np.linalg.norm(P - a - np.outer(t, b - a), axis=1); return np.exp(-(d / width) ** 2), d
def cut(ob, gone):
    bm = bmesh.new(); bm.from_mesh(ob.data); bm.verts.ensure_lookup_table(); bmesh.ops.delete(bm, geom=[bm.verts[i] for i in np.nonzero(gone)[0]], context='VERTS'); bm.to_mesh(ob.data); bm.free()

# ---- jacket
d = np.load(os.path.join(CH, '_jacket.npz')); jk = new('jacket', d['V'], [tuple(int(i) for i in f if i >= 0) for f in d['F']])
mod(jk, 'SUBSURF', levels=1); apply(jk)
P = co(jk)
def along(L): a, b = J['fore' + L], J['hand' + L]; t = (P - a) @ (b - a) / ((b - a) @ (b - a)); return np.where(np.linalg.norm(P - a - np.outer(t, b - a), axis=1) < .14, t, -1) * (P[:, 0] * (1 if L == 'L' else -1) > .3)
arm = np.maximum(along('L'), along('R'))
cut(jk, (P[:, 2] < .818) | (P[:, 2] > 1.552) | (arm > .80))
P = co(jk); N = normals(jk); x, y, z = P.T; ax = np.abs(x)
def surf(px, pz, front=True): # the point on the garment at x, z
    s = (np.abs(x - px) < .02) & (np.abs(z - pz) < .02) & ((N[:, 1] < -.2) if front else (N[:, 1] > .2)); return P[s].mean(0) if s.any() else np.array([px, -.13, pz])
disp = np.zeros(len(P)); dark = np.zeros(len(P)); acc = np.zeros(len(P))
front = (N[:, 1] < -.1) & (y < .0); body = ax < .185
zipk = front * np.exp(-(x / .011) ** 4) * (z < 1.55); disp += zipk * .0035; flap = front * np.exp(-((ax - .017) / .0022) ** 2); disp -= flap * .0025; dark = np.maximum(dark, front * (ax < .0055))
yoke = 1.335 + .05 * ss(0, .2, ax) - .03 * (y > .02); g = np.exp(-((z - yoke) / .0035) ** 2); disp -= g * .0028
shoulder = (P - J['armL'] * [1, 1, 1]) ; acc = np.maximum(acc, ss(yoke - .002, yoke + .002, z) * (z < 1.60))
for s, L in ((1, 'L'), (-1, 'R')):  # the sleeve below the elbow is accent colored too
    a, b = J['fore' + L], J['hand' + L]; t = (P - a) @ (b - a) / ((b - a) @ (b - a)); near = np.linalg.norm(P - a - np.outer(np.clip(t, 0, 1), b - a), axis=1) < .13
    m = near & (x * s > .27); g = np.exp(-((t - .28) / .022) ** 2) * m; disp -= g * .0025; acc = np.maximum(acc, m * ss(.27, .29, t))
    g = np.exp(-((t + .02) / .025) ** 2) * m; disp -= g * .002
    pa, pb = surf(.105 * s, 1.045), surf(.150 * s, .925); g, dd = groove(P, pa, pb); disp += np.exp(-(dd / .012) ** 2) * .003 - g * .005; dark = np.maximum(dark, dd < .004)
pa, pb = surf(.065, 1.30), surf(.115, 1.215); g, dd = groove(P, pa, pb); disp += np.exp(-(dd / .011) ** 2) * .003 - g * .005; dark = np.maximum(dark, dd < .004)
side = np.exp(-((y - .012) / .0035) ** 2) * body * (z < 1.20) * (np.abs(N[:, 0]) > .5); disp -= side * .0025
disp += fbm(P, 38, 3, 2) * .0008
co(jk, P + N * disp[:, None])
c = np.ones((len(P), 3)) * (1 + .06 * fbm(P, 9, 3, 1))[:, None]; c = np.clip(c * (1 - .9 * ss(.2, .6, dark))[:, None], 0, 1)
def skirt(P0):
    X = smooth_field(low_now[0], near_weights(P0, V, F, WB), 8); z = P0[:, 2]; k = ss(1.0, .84, z) * (np.abs(P0[:, 0]) < .24); s = ss(-.10, .10, P0[:, 0]); Y = np.zeros_like(X); i = NAMES.index
    Y[:, i('hips')] = 1 - .52 * k; Y[:, i('thighL')] = .52 * k * s; Y[:, i('thighR')] = .52 * k * (1 - s); t = (ss(1.02, .94, z) * (np.abs(P0[:, 0]) < .24))[:, None]; return X * (1 - t) + Y * t
def with_low(fn):
    return fn
cur = ['']
def P_piece(name, *a, **k): cur[0] = name; return piece(name, *a, **k)
P_piece('jacket_body', jk, 'jacket', 4600, w=with_low(skirt), col=c, msk=np.stack([acc, .60 + .1 * fbm(P, 14, 2, 4), acc * 0], 1))
PJ = co(jk)
bands = [band('hem', PJ, (0, .008, .826), (0, 0, 1), .038, .006, .007, .0012)]
P_piece('hem', bands[0], 'trim', 700, w=with_low(skirt), msk=np.tile([0, .8, 0], (len(co(bands[0])), 1)))
for L in 'LR':
    a, b = J['fore' + L], J['hand' + L]; o = band('cuff', PJ, lerp(a, b, .775), b - a, .036, .005, .003, .0012); P_piece('cuff' + L, o, 'trim', 420)
col = band('collar', PJ, (0, -.02, 1.548), (0, -.12, 1), .03, .005, .0); P_piece('collar', col, 'trim', 420, w=rigid('neck'))

# ---- pants
d = np.load(os.path.join(CH, '_pants.npz')); pt = new('pants', d['V'], [tuple(int(i) for i in f if i >= 0) for f in d['F']]); mod(pt, 'SUBSURF', levels=1); apply(pt)
P = co(pt); cut(pt, (P[:, 2] > .905) | (P[:, 2] < .072)); P = co(pt); k = ss(.76, .85, P[:, 2]); P[:, 0] *= 1 - .20 * k; P[:, 1] = -.004 + (P[:, 1] - .01) * (1 - .30 * k); co(pt, P); N = normals(pt); x, y, z = P.T; ax = np.abs(x)
disp = np.zeros(len(P)); acc = np.zeros(len(P)); dark = np.zeros(len(P)); out = N[:, 0] * np.sign(x)
for s, L in ((1, 'L'), (-1, 'R')):
    m = x * s > 0; cx = np.interp(z, [.07, .52, .97], [.200, .153, .112]) * s
    seam = np.exp(-((y - .0) / .0035) ** 2) * (out > .5) * m; disp -= seam * .003
    kp = m & (N[:, 1] < -.05); g = np.exp(-((z - .64) / .004) ** 2) + np.exp(-((z - .40) / .004) ** 2); disp -= g * kp * .0028  # knee panel
    acc = np.maximum(acc, kp * ss(.398, .402, z) * ss(.642, .638, z))
    q = m * (out > .55) * (z > .60) * (z < .80) * (np.abs(y - .005) < .075); e = np.minimum.reduce([z - .60, .80 - z, .075 - np.abs(y - .005)]); disp += q * ss(0, .006, e) * .004; disp -= q * np.exp(-((z - .765) / .003) ** 2) * .0045  # cargo pocket
    # Fabric gathers behind the knee and over the boot
    r = np.sin((z + .02 * np.sin(x * 40 + y * 30)) * 2 * math.pi / .036); disp += m * r * (np.exp(-((z - .15) / .055) ** 2) * .006 + np.exp(-((z - .53) / .05) ** 2) * .004 * (N[:, 1] > -.2))
disp += fbm(P, 34, 3, 5) * .0008; co(pt, P + N * disp[:, None])
c = np.ones((len(P), 3)) * (1 + .08 * fbm(P, 8, 3, 3))[:, None]
P_piece('pants_body', pt, 'pants', 3000, col=np.clip(c, 0, 1), msk=np.stack([acc, .68 + .1 * fbm(P, 12, 2, 6), acc * 0], 1)); PP = co(pt)
for s, L in ((1, 'L'), (-1, 'R')): o = band('ankle', PP[PP[:, 0] * s > 0], (.198 * s, -.012, .080), (0, 0, 1), .022, .004, .002); P_piece('ankle' + L, o, 'trim', 360, w=rigid('shin' + L))

# ---- gloves
hw = {L: WB[:, NAMES.index('hand' + L)] for L in 'LR'}
nb = new('tmp', V, polys); NB = normals(nb); bpy.data.objects.remove(nb)
for s, L in ((1, 'L'), (-1, 'R')):
    a, b = J['fore' + L], J['hand' + L]; ax_ = (b - a) / np.linalg.norm(b - a); keep = hw[L] > .5; idx = np.nonzero(keep)[0]; m = -np.ones(len(V), int); m[idx] = range(len(idx))
    hd = new('hand', V[idx] + NB[idx] * .0075, [tuple(m[list(f)]) for f in polys if all(m[i] >= 0 for i in f)])
    bm = bmesh.new(); bm.from_mesh(hd.data); bmesh.ops.holes_fill(bm, edges=[e for e in bm.edges if e.is_boundary]); bm.to_mesh(hd.data); bm.free()
    cuff = tube('g', [b - ax_ * .085, b - ax_ * .08, b - ax_ * .05, b - ax_ * .02, b + ax_ * .02], [.055, .060, .056, .046, .040], 28)
    g = remesh(join('glove', [hd, cuff]), .0036, 3); P = co(g); N = normals(g); t = (P - b) @ ax_
    disp = -np.exp(-((t + .018) / .004) ** 2) * .003 + np.exp(-((t + .035) / .010) ** 2) * .003 + fbm(P, 60, 3, 7) * .0012; co(g, P + N * disp[:, None])
    acc = ((t > -.045) & (t < -.025)).astype(float); P_piece('glove' + L, g, 'gloves', 950, w=rigid('hand' + L), col=np.clip(np.ones((len(P), 3)) * (.95 + .1 * fbm(P, 20, 2, 1))[:, None], 0, 1), msk=np.stack([acc, .5 + .15 * (N @ ax_ < .2), acc * 0], 1))

# ---- boots
for s, L in ((1, 'L'), (-1, 'R')):
    X = .2015 * s; obs = []
    def chain(p, r):
        for (a, ra), (b, rb) in zip(zip(p, r), zip(p[1:], r[1:])):
            n = max(2, int(np.linalg.norm(np.subtract(b, a)) / (min(np.min(ra), np.min(rb)) * .3)))
            for i in range(n + 1): obs.append(ball('b', lerp(a, b, i / n), lerp(np.broadcast_to(ra, 3), np.broadcast_to(rb, 3), i / n), seg=16))
    chain([(X, .012, .09), (X - .005 * s, .002, .14), (X - .012 * s, -.006, .19)], [.060, .055, .050]); chain([(X, .020, .052), (X, -.09, .055), (X, -.17, .040), (X, -.205, .034)], [(.050, .056, .056), (.052, .06, .062), (.055, .055, .046), (.052, .052, .038)])
    up = remesh(join('up', obs), .0055, 4)
    ol = [(X + .056 * c * (1 + .10 * math.exp(-((y0 + .16) / .06) ** 2)) * (1 - .16 * math.exp(-((y0 + .07) / .05) ** 2)), y0) for c, y0 in [(math.copysign(abs(math.cos(t)) ** .55, math.cos(t)), -.098 + .172 * math.copysign(abs(math.sin(t)) ** .8, math.sin(t))) for t in np.linspace(0, 2 * math.pi, 48, endpoint=False)]]
    sv = [(x0, y0, z0) for z0 in (-.020, -.014, .012, .018) for x0, y0 in (ol if z0 in (-.014, .012) else [(X + (a - X) * .965, -.098 + (b + .098) * .985) for a, b in ol])]
    k = 48; sf = [(j * k + i, j * k + (i + 1) % k, (j + 1) * k + (i + 1) % k, (j + 1) * k + i) for j in range(3) for i in range(k)] + [tuple(range(k))[::-1], tuple(3 * k + i for i in range(k))]
    sole = new('sole', sv, sf); 
    cap = remesh(join('toecap', [ball('t', (X, -.200, .026), (.058, .062, .036))]), .006, 2)
    bt = join('boot', [up, sole, cap]); P = co(bt); N = normals(bt); z = P[:, 2]
    solez = z < .0175; cols = np.where(solez[:, None], .55, .16) * np.ones((1, 3)); toe = (P[:, 1] < -.165) & ~solez; cols[toe] = .10
    strap = np.exp(-((z - .175 - .12 * (P[:, 1] + .05)) / .014) ** 4) * ~solez; cols = cols * (1 - .5 * strap[:, None]); co(bt, P + N * (strap * .0035 + fbm(P, 40, 2, 3) * .0008)[:, None])
    P_piece('boot' + L, bt, 'boots', 1100, w=rigid('foot' + L), col=cols, msk=np.stack([strap, np.where(solez, .85, .5), strap * 0], 1))

# ---- face: only what the helmet and goggles leave open, with the body's own skin picture
hz = WB[:, NAMES.index('head')] + WB[:, NAMES.index('neck')]
idx = np.nonzero((hz > .45) & (V[:, 2] > 1.50) & (V[:, 2] < 1.765))[0]; m = -np.ones(len(V), int); m[idx] = range(len(idx)); fk = [i for i, f in enumerate(polys) if all(m[j] >= 0 for j in f)]
face = new('face', V[idx], [tuple(m[list(polys[i])]) for i in fk]); face.data.uv_layers.new(name='SkinUV'); l = face.data.uv_layers['SkinUV'].data; n = 0
for i in fk:
    for k in range(len(polys[i])): l[n].uv = UVB[i, k]; n += 1
hv = V[(WB[:, NAMES.index('head')] > .9)]; print('HEAD', hv.min(0), hv.max(0))
sk = bpy.data.materials.new('emit_skin'); sk.use_nodes = True; nt = sk.node_tree; e = nt.nodes.new('ShaderNodeEmission'); t = nt.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(os.path.join(CH, 'rider_skin.png')); u = nt.nodes.new('ShaderNodeUVMap'); u.uv_map = 'SkinUV'
nt.links.new(u.outputs[0], t.inputs[0]); nt.links.new(t.outputs[0], e.inputs[0]); nt.links.new(e.outputs[0], next(x for x in nt.nodes if x.type == 'OUTPUT_MATERIAL').inputs[0])
fl = P_piece('face_front', face, 'skin', 1500, msk=np.tile([0, .5, 0], (len(idx), 1))); fl.data.uv_layers.remove(fl.data.uv_layers['SkinUV'])
gt = []
for i, (zz, rx, ry, cy) in enumerate([(1.522, .070, .072, -.022), (1.528, .073, .076, -.024), (1.538, .073, .077, -.026), (1.560, .072, .079, -.040), (1.580, .071, .082, -.052), (1.592, .067, .080, -.056)]):
    for k in range(40): t = 2 * math.pi * k / 40; w = .003 * math.sin(k * 1.7 + i * 2.4) + .0015 * math.sin(k * .9 - i); gt.append(((rx + w) * math.cos(t), cy + (ry + w) * math.sin(t), zz + .012 * math.sin(t * 2 + i) * .4))
gf = [(j * 40 + i, j * 40 + (i + 1) % 40, (j + 1) * 40 + (i + 1) % 40, (j + 1) * 40 + i) for j in range(5) for i in range(40)]
ga = new('gaiter', gt, gf); mod(ga, 'SUBSURF', levels=2); apply(ga); P_piece('gaiter', ga, 'trim', 700, w=lambda P: (lambda t: np.stack([(1 - t) if n == 'neck' else t if n == 'head' else t * 0 for n in NAMES], 1))(ss(1.53, 1.575, P[:, 2])))

# ---- helmet: rows from the crown down to an edge that is high over the goggles and low at the ears
eye = 1.672; hc = np.array([0, -.060, 1.688]); hr = np.array([.098, .121, .134]); extras = []
def edge(a): # height of the shell's lower edge, a = 0 in front
    a = abs((a + math.pi) % (2 * math.pi) - math.pi); return float(np.interp(a, [0, .75, 1.05, 1.35, 1.75, 2.2, 3.15], [eye + .052, eye + .050, eye + .020, eye - .040, eye - .052, eye - .030, eye - .034]))
K, R_ = 72, 26; v, uv = [], []
def shell(a, el): 
    d = np.array([math.sin(a) * math.cos(el), -math.cos(a) * math.cos(el), math.sin(el)]); e = 2.25; k = (np.abs(d) ** e).sum() ** (-1 / e); r = hr.copy(); r[1] *= 1.03 if d[1] > 0 else 1
    ridge = .0035 * math.exp(-((abs(d[0]) - .33) / .05) ** 2) * ss(-.1, .4, d[2]) ; return hc + d * k * (r + ridge)
ELMIN = -.62
def el_at(a, zz): # the elevation where the shell reaches height zz
    lo, hi = -1.2, 1.2
    for _ in range(24):
        m_ = (lo + hi) / 2
        if shell(a, m_)[2] < zz: lo = m_
        else: hi = m_
    return lo
for j in range(R_ + 3):
    for i in range(K + 1):
        a = 2 * math.pi * i / K - math.pi; e0 = el_at(a, edge(a)); t = min(j / R_, 1); el = math.pi / 2 + (e0 - math.pi / 2) * t ** .9; p = shell(a, el); q = p - hc; q /= np.linalg.norm(q)
        brim = max(0, math.cos(a)) ** 3 * ss(.80, 1, t) * .016; p = p + np.array([0, -brim, -brim * .15]) + q * (.004 * ss(.93, .97, t))
        if j == R_ + 1: p = p - q * .010 + [0, 0, -.004]
        if j == R_ + 2: p = p - q * .022 + [0, 0, .012]
        v.append(p); uv.append((i / K, max(0, (el - ELMIN) / (math.pi / 2 - ELMIN))))
f = [(j * (K + 1) + i, j * (K + 1) + i + 1, (j + 1) * (K + 1) + i + 1, (j + 1) * (K + 1) + i) for j in range(R_ + 2) for i in range(K)]
hel = new('helmet', v, [q[::-1] for q in f], M['helmet'], uv); hel.data.materials.append(M['helmet_trim'])
for p in hel.data.polygons:
    if p.index >= R_ * K: p.material_index = 1
def flipped(o): 
    bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(o.data); bm.free(); return o
if normals(hel)[K * 8][2] < 0 and False: hel.data.flip_normals()
for a, el, ln in [(x * s, e_, .30) for s in (1, -1) for x, e_ in ((.20, .80), (.52, .62), (.30, 1.12))]: # vents
    pts = [shell(a * (1 + .1 * q), el + q * ln / 2) + (shell(a, el) - hc) * .006 for q in np.linspace(-1, 1, 7)]; extras.append(tube('vent', pts, [.0025, .0055, .007, .0075, .007, .0055, .0025], 8, M['helmet_trim'], squash=(1, .5)))
for s in (1, -1): # ear pads
    e_ = remesh(join('ear', [ball('e', (s * .086, -.040, eye - .035), (.017, .036, .040), seg=16), ball('e', (s * .080, -.052, eye - .070), (.012, .024, .026), seg=16)]), .006, 3); e_.data.materials.clear(); e_.data.materials.append(M['helmet_trim']); extras.append(decimate(e_, 360))
    extras.append(tube('strap', [(s * .080, -.058, eye - .075), (s * .062, -.085, eye - .108), (s * .028, -.108, eye - .124), (0, -.114, eye - .127)], .0055, 6, M['helmet_trim'], squash=(1.3, .5)))

# ---- goggles
def gog(a, zz, out): r = np.array([.094, .1235]) + out; return np.array([math.sin(a) * r[0], hc[1] + .004 - math.cos(a) * r[1], zz])
def outline(t):
    c, s = math.cos(t), math.sin(t); a = 1.02 * math.copysign(abs(c) ** .62, c); z = .041 * math.copysign(abs(s) ** .72, s)
    if s < 0: z += .017 * math.exp(-(a / .17) ** 2)
    return a, z
gz = eye + .006; n = 56; v, f = [], []; rr = [0, .3, .55, .75, .9, 1.]
for r in rr:
    for i in range(n): a, z = outline(2 * math.pi * i / n); v.append(gog(a * r, gz + z * r + (.006 if r < .01 else 0) * 0, .013 - .010 * r ** 5))
for j in range(len(rr) - 1):
    for i in range(n): f.append((j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i))
lens = new('lens', v, f, M['lens'], [(math.atan2(p[0], -(p[1] - hc[1])) / 2.2 + .5, (p[2] - gz) / .09 + .5) for p in v]); bm = bmesh.new(); bm.from_mesh(lens.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(lens.data); bm.free()
if normals(lens)[len(lens.data.vertices) // 2][1] > 0: lens.data.flip_normals()
extras.append(tube('frame', [gog(outline(2 * math.pi * i / n)[0] * 1.03, gz + outline(2 * math.pi * i / n)[1] * 1.06, .002) for i in range(n)], .0075, 8, M['goggles'], closed=True, squash=(1, 1)))
v = []; 
for o_, k in ((0, 1.04), (-.022, .97)): v += [gog(outline(2 * math.pi * i / n)[0] * k, gz + outline(2 * math.pi * i / n)[1] * k, o_) for i in range(n)]
extras.append(flipped(new('foam', v, [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)], M['helmet_trim'])))
v, uvs = [], []; ns = 44
for q in (-1, 1):
    for i in range(ns + 1):
        a = 1.02 + (2 * math.pi - 2.04) * i / ns; w_ = .012 + .006 * math.sin(math.pi * i / ns); zz = gz + .004 + .010 * math.sin(math.pi * i / ns) + q * w_
        p = shell(a, el_at(a, zz)); e = p - hc; e /= np.linalg.norm(e); g_ = gog(a if a < math.pi else a - 2 * math.pi, zz, .004); k = ss(0, .08, min(i, ns - i) / ns); v.append(g_ * (1 - k) + (p + e * .0045) * k)
strap = flipped(new('strap', v, [(i, i + 1, ns + 2 + i, ns + 1 + i) for i in range(ns)], M['goggles'])); mod(strap, 'SOLIDIFY', thickness=.003, offset=0); apply(strap); extras.append(strap)
if normals(hel).__matmul__(np.array([0, 0, 1])).max() < .5: hel.data.flip_normals()
headgear = [hel, lens] + extras
for o in headgear:
    o['w'] = 2
print('LOW', {o.name: tris(o) for o in low}, 'head', {o.name: tris(o) for o in headgear})

# ---- maps
unwrap(low, 72, .0025); pack(low, .0025)
if BAKE:
    E_ = EXP; os.makedirs(E_, exist_ok=True)
    def with_mat(attr):
        for h in high:
            h.data.materials.clear(); h.data.materials.append(sk if attr == 'col' and h.name.startswith('face_front') else emit_attr(h, attr))
    for h in high:
        h.data.materials.clear(); h.data.materials.append(mat('plain'))
    bake(low, [[h] for h in high], 'NORMAL', 2048, os.path.join(E_, 'rider_normal.png'), .016, .035, 1, color=False)
    bake(low, [[h] for h in high], 'AO', 2048, os.path.join(E_, 'rider_ao.png'), .016, .035, 24, color=False)
    with_mat('col'); bake(low, [[h] for h in high], 'EMIT', 2048, os.path.join(E_, 'rider_color.png'), .016, .035, 1)
    with_mat('msk'); bake(low, [[h] for h in high], 'EMIT', 2048, os.path.join(E_, 'rider_mask.png'), .016, .035, 1, color=False)
for h in high: h.hide_render = True
for o in low: skin(o, rig, NAMES, WT[o.name])
for o in headgear: X = rigid('head')(co(o)); skin(o, rig, NAMES, X)
if BAKE:
    # For the pictures only: the baked maps on the light model.
    for n_ in ('jacket', 'pants', 'gloves', 'boots', 'skin', 'trim'):
        nt = M[n_].node_tree; i = nt.nodes.new('ShaderNodeTexImage'); i.image = bpy.data.images['rider_normal.png']; nm = nt.nodes.new('ShaderNodeNormalMap'); nt.links.new(i.outputs[0], nm.inputs['Color']); nt.links.new(nm.outputs[0], bsdf(M[n_]).inputs['Normal'])
        if n_ in ('skin', 'boots'): i = nt.nodes.new('ShaderNodeTexImage'); i.image = bpy.data.images['rider_color.png']; nt.links.new(i.outputs[0], bsdf(M[n_]).inputs['Base Color'])
    shot(os.path.join(OUT, 'rider.jpg'), (0, -.03, .92), ((0, -1, .08), (.8, -.7, .15), (.4, 1, .2)), 5.4, (440, 760))
    shot(os.path.join(OUT, 'rider_head.jpg'), (0, -.05, 1.62), ((0, -1, .05), (.9, -.6, .1), (.3, 1, .3)), 1.5, (440, 440))
else: shot(os.path.join(OUT, 'rider.jpg'), (0, -.03, .92), ((0, -1, .08), (.8, -.7, .15), (.4, 1, .2)), 5.4, (440, 760), samples=12)
A = join('rider_outfit', low); A.data.validate(); C = join('rider_head', headgear)
export(os.path.join(EXP, 'character_rider_raw.glb'), [rig, A, C], export_skins=True, export_vertex_color='NONE')
for h in high: bpy.data.objects.remove(h) if not BAKE else None
save(os.path.join(CH, 'character_rider.blend'))
