"""Step 2 of the characters: fits a person from humans.py to the game's skeleton.

The game's rig stands with its arms straight down, holding a sword that points forward. Every body part
is moved, turned and stretched onto the game's joints, and the fingers close around a grip along +Z.
"""
import os
import numpy as np
from mathutils import Vector, kdtree
from mathutils.bvhtree import BVHTree
import kitlib as K

HERE = os.path.dirname(os.path.abspath(__file__))
HUMANS = os.path.join(HERE, '..', 'characters', 'humans')

BONES = [('hips', None, (0, .95, 0)), ('spine', 'hips', (0, .1, 0)), ('chest', 'spine', (0, .18, 0)), ('neck', 'chest', (0, .3, 0)), ('head', 'neck', (0, .08, 0)),
         ('upperArmL', 'chest', (.23, .26, 0)), ('lowerArmL', 'upperArmL', (0, -.28, 0)), ('handL', 'lowerArmL', (0, -.25, 0)), ('offhand', 'handL', (0, -.06, 0)),
         ('upperArmR', 'chest', (-.23, .26, 0)), ('lowerArmR', 'upperArmR', (0, -.28, 0)), ('handR', 'lowerArmR', (0, -.25, 0)), ('weapon', 'handR', (0, -.06, 0)),
         ('upperLegL', 'hips', (.1, -.06, 0)), ('lowerLegL', 'upperLegL', (0, -.42, 0)), ('footL', 'lowerLegL', (0, -.41, 0)),
         ('upperLegR', 'hips', (-.1, -.06, 0)), ('lowerLegR', 'upperLegR', (0, -.42, 0)), ('footR', 'lowerLegR', (0, -.41, 0)),
         ('cape1', 'chest', (0, .27, -.16)), ('cape2', 'cape1', (0, -.3, 0)), ('cape3', 'cape2', (0, -.3, 0))]
BI = {b[0]: i for i, b in enumerate(BONES)}


# Where each face sits in assets/textures/characters/faces.webp (3 columns, 2 rows), see face_atlas.py.
CELLS = {'hiroshi': (0, 1), 'warrior': (1, 1), 'sumo': (2, 1), 'elder': (0, 0), 'woman': (1, 0), 'eyes': (2, 0)}
def cell(name, uv): c = CELLS[name]; return ((c[0] + uv[0]) / 3, (c[1] + uv[1]) / 2)


def joints(offsets=None):
    out = {}
    for n, p, o in BONES:
        o = np.array((offsets or {}).get(n, o), float)
        out[n] = o + (out[p] if p else 0)
    return out


def unit(v): return v / max(np.linalg.norm(v), 1e-9)


def frame(axis, side):
    y = unit(np.array(axis, float)); x = unit(np.array(side, float) - y * np.dot(side, y))
    return np.stack([x, y, np.cross(x, y)], 1)


class Body:
    """V, F, UV, C (skin color), W (weights on the game's bones) in the game's space."""

    def __init__(self, name, offsets=None, bulk=1., head=1.12, curl=(58, 128, 190), lift=0., belly=0.):
        d = np.load(os.path.join(HUMANS, name + '.npz'))
        S, W, B = d['V'].astype(float), d['W'].astype(float), [str(x) for x in d['bones']]
        self.name, self.C = name, d['C']
        self.F = [tuple(int(i) for i in f if i >= 0) for f in d['F']]
        H = {b: d['H'][i].astype(float) for i, b in enumerate(B)}; T = {b: d['T'][i].astype(float) for i, b in enumerate(B)}
        J = joints(offsets); self.J = J
        g = 1.1  # The game's people are a little taller than the source.
        # ---- torso, neck and head: heights are remapped, widths scaled
        top = S[:, 1].max()
        kx = [0, H['pelvis'][1] - .02, H['spine_01'][1], H['spine_03'][1], H['upperarm_l'][1], H['neck_01'][1], H['head'][1], top]
        hy = J['head'][1] + .02 + lift
        ky = [H['pelvis'][1] - .02 - (J['hips'][1] - .06), 1.02, 1.17, J['upperArmL'][1] - .012, 1.553 + lift * .5, hy, hy + (top - H['head'][1]) * head]
        ky = [ky[0] + 0] + ky; ky[0] = 0; ky[1] = J['hips'][1] - .06
        shoulder = J['upperArmL'][0] / H['upperarm_l'][0]
        lx = np.interp(S[:, 1], kx, [g * bulk, g * bulk, g * bulk, g * 1.03 * bulk, shoulder * .97, g * 1.02, head, head])
        lz = np.interp(S[:, 1], kx, [g * bulk, g * bulk, g * bulk, g * 1.03 * bulk, g * bulk, g * 1.02, head, head])
        zoff = np.interp(S[:, 1], kx, [.012, .012, .014, .016, .012, 0, -.016, -.016])
        P0 = np.stack([S[:, 0] * lx, np.interp(S[:, 1], kx, ky), S[:, 2] * lz + zoff], 1)
        self.headmap = lambda p: np.stack([p[:, 0] * head, hy + (p[:, 1] - H['head'][1]) * head, p[:, 2] * head - .016], 1)
        out = np.zeros_like(S)
        def put(b, P): out[:] += W[:, B.index(b)][:, None] * P
        for b in B:
            if b.split('_')[0] in ('Root', 'pelvis', 'spine', 'clavicle', 'neck', 'head'): put(b, P0)
        def seg(a, b, sa, A_, B_, sb, lat):
            """Moves the source bone a..b (side axis sa) onto A_..B_ (side axis sb)."""
            Fs, Fd = frame(b - a, sa), frame(B_ - A_, sb); L = np.linalg.norm(B_ - A_) / np.linalg.norm(b - a)
            M = Fd @ np.diag([lat, L, lat]) @ Fs.T
            return (lambda P: (P - a) @ M.T + A_), M
        up = np.array([0, 1., 0]); fw = np.array([0, 0, 1.])
        for s, X, sx in (('_l', 'L', 1), ('_r', 'R', -1)):
            sh, el, wr = H['upperarm' + s], H['lowerarm' + s], H['hand' + s]
            hinge = np.cross(el - sh, wr - el)  # Elbow axis.
            hd = np.cross(-up, fw)
            f1, _ = seg(sh, el, hinge, J['upperArm' + X], J['lowerArm' + X], hd, g * (1 + (bulk - 1) * .8)); put('upperarm' + s, f1(S))
            f2, _ = seg(el, wr, hinge, J['lowerArm' + X], J['hand' + X], hd, g * (1 + (bulk - 1) * .5)); put('lowerarm' + s, f2(S))
            # Hand: fingers down, palm toward the body, thumb side forward.
            kn = np.mean([H[f + '_01' + s] for f in ('index', 'middle', 'ring', 'pinky')], 0)
            across = H['index_01' + s] - H['pinky_01' + s]
            w2 = J['hand' + X] + np.array([sx * .014, .03, .0])
            k2 = w2 + np.array([sx * .016, -np.linalg.norm(kn - wr) * 1.02, .006])
            f3, M3 = seg(wr, kn, across, w2, k2, fw, 1.08); put('hand' + s, f3(S))
            for fi, f in enumerate(('index', 'middle', 'ring', 'pinky')):
                base = f3(H[f + '_01' + s][None])[0]; a = base
                for j, ang in enumerate(curl):
                    n = f'{f}_0{j + 1}{s}'; r = np.radians(ang)
                    dr = np.array([-sx * np.sin(r), -np.cos(r), 0]); L = np.linalg.norm(T[n] - H[n]) * 1.1
                    src_side = across - unit(T[n] - H[n]) * np.dot(across, unit(T[n] - H[n]))
                    fn, _ = seg(H[n], T[n], src_side, a, a + dr * L, fw, 1.08); put(n, fn(S)); a = a + dr * L
            a = f3(H['thumb_01' + s][None])[0]
            for j, dr in enumerate(((-.62, -.70, .36), (-.72, -.70, -.10), (.25, -.95, -.2))):
                n = f'thumb_0{j + 1}{s}'; dr = unit(np.array(dr) * (sx, 1, 1)); L = np.linalg.norm(T[n] - H[n]) * 1.1
                fn, _ = seg(H[n], T[n], np.cross(T[n] - H[n], across), a, a + dr * L, np.cross(dr, fw), 1.08); put(n, fn(S)); a = a + dr * L
            hp, kne, an = H['thigh' + s], H['calf' + s], H['foot' + s]
            side = np.array([1., 0, 0])
            f1, _ = seg(hp, kne, side, J['upperLeg' + X], J['lowerLeg' + X], side, g * (1 + (bulk - 1) * .8)); put('thigh' + s, f1(S))
            f2, _ = seg(kne, an, side, J['lowerLeg' + X], J['foot' + X] + (0, .012, 0), side, g * (1 + (bulk - 1) * .5)); put('calf' + s, f2(S))
            tip = T['ball' + s]; fd = tip - an; flat = np.array([fd[0], 0, fd[2]])
            Fs, Fd = frame(up, unit(flat)), frame(up, fw + np.array([sx * .12, 0, 0]))
            M = Fd @ Fs.T * g
            pf = lambda P: (P - an) @ M.T + J['foot' + X] + (0, .012, 0)
            q = pf(S); lo = q[(W[:, B.index('foot' + s)] + W[:, B.index('ball' + s)]) > .8][:, 1].min()
            for b in ('foot' + s, 'ball' + s): put(b, q - (0, lo - .012, 0))
        if belly:  # Weight that hangs over the belt, on the chest and on the sides.
            tw0 = sum(W[:, B.index(b)] for b in ('pelvis', 'spine_01', 'spine_02', 'spine_03', 'clavicle_l', 'clavicle_r'))
            y, z = out[:, 1], out[:, 2]
            g1 = np.exp(-((y - 1.10) / .115) ** 2); g2 = np.exp(-((y - 1.335) / .075) ** 2) * np.exp(-((np.abs(out[:, 0]) - .1) / .09) ** 2)
            fr = np.clip(z / .12 + .35, 0, 1.4)
            out[:, 2] += tw0 * belly * (.15 * g1 * fr + .05 * g2 * fr - .035 * g1 * np.clip(-z / .1, 0, 1)); out[:, 0] *= 1 + tw0 * belly * (.22 * g1)
        self.V = out
        hw = W[:, B.index('head')] + W[:, B.index('neck_01')]; hc = S[hw > .5]
        lo, hi, ax = H['neck_01'][1] - .02, hc[:, 1].max() + .004, (hc[:, 2].min() + hc[:, 2].max()) / 2 - .01
        a = np.arctan2(S[:, 0], S[:, 2] - ax) / np.pi
        self.cu = np.stack([.5 + .5 * np.sign(a) * np.abs(a) ** .72, (S[:, 1] - lo) / (hi - lo)], 1)
        G = np.zeros((len(S), len(BONES)))
        for i, b in enumerate(B):
            k = b.split('_')[0]; X = 'L' if b.endswith('_l') else 'R'
            t = {'Root': 'hips', 'pelvis': 'hips', 'neck': 'neck', 'head': 'head', 'clavicle': 'chest', 'upperarm': 'upperArm' + X, 'lowerarm': 'lowerArm' + X, 'thigh': 'upperLeg' + X,
                 'calf': 'lowerLeg' + X, 'foot': 'foot' + X, 'ball': 'foot' + X}.get(k)
            if k == 'spine': t = 'chest' if b == 'spine_03' else 'spine'
            if t is None: t = 'hand' + X
            G[:, BI[t]] += W[:, i]
        self.W = G
        p = K.Part(self.V, self.F, None); self.N = K.vert_normals(p)
        self.eyeV = self.headmap(d['eyeV']) if len(d['eyeV']) else d['eyeV']
        self.eyeF = [tuple(int(i) for i in f if i >= 0) for f in d['eyeF']]
        self.kd = kdtree.KDTree(len(self.V))
        for i, p in enumerate(self.V): self.kd.insert(Vector(p), i)
        self.kd.balance()
        hv = self.V[G[:, BI['head']] > .6]
        self.head = dict(top=hv[:, 1].max(), front=hv[:, 2].max(), back=hv[:, 2].min(), w=hv[hv[:, 1] > hy + .1][:, 0].max(), y=hy, cz=(hv[:, 2].max() + hv[:, 2].min()) / 2 - .01)
        self.limbs = {b: BVHTree.FromPolygons([tuple(p) for p in self.V], [f for f in self.F if G[list(f)][:, BI[b]].min() > .3]) for b in ('upperArmL', 'lowerArmL', 'handL', 'upperLegL', 'lowerLegL')}
        tw = G[:, [BI[b] for b in ('hips', 'spine', 'chest', 'neck')]].sum(1)
        self.torso = BVHTree.FromPolygons([tuple(p) for p in self.V], [f for f in self.F if min(tw[list(f)]) > .45])

    def weights_at(self, p):
        i = self.kd.find(Vector(p))[1]; return self.W[i]

    @staticmethod
    def own_weights(part):
        """Bone weights that a piece() brought along. Better than weights_at() where two parts of the body
        touch, such as an arm resting against the side: the nearest skin can belong to the other one."""
        kd = kdtree.KDTree(len(part.v)); W = part.w
        for i, p in enumerate(part.v): kd.insert(Vector(p), i)
        kd.balance(); names = [b[0] for b in BONES]
        return lambda p: dict(zip(names, W[kd.find(Vector(p))[1]]))

    def radius(self, y, a, default=.12):
        """How far the torso reaches from the axis at height y, in the direction a (0 = front, + = left)."""
        dr = np.array([np.sin(a), 0, np.cos(a)])
        q = self.torso.ray_cast(Vector(dr * .8 + (0, y, 0)), Vector(-dr), .8)
        return .8 - q[3] if q[0] is not None else default

    def limb(self, b, y, a, default=.05):
        """Reach of the left arm or leg from its bone's axis at height y, in direction a."""
        c = self.J[b]; dr = np.array([np.sin(a), 0, np.cos(a)])
        q = self.limbs[b].ray_cast(Vector(dr * .4 + (c[0], y, c[2])), Vector(-dr), .4)
        return .4 - q[3] if q[0] is not None else default

    def region(self, bones, lo=.5, where=None):
        """Faces that belong to the given bones, optionally only where a test on the face centre passes."""
        w = self.W[:, [BI[b] for b in bones]].sum(1)
        fs = [i for i, f in enumerate(self.F) if min(w[list(f)]) > lo]
        if where: fs = [i for i in fs if where(self.V[list(self.F[i])].mean(0))]
        return fs

    def piece(self, faces, offset=0., tris=None, smooth=80, uv='box', flip=False):
        """A copy of some faces, pushed outward and simplified to a triangle count."""
        import bpy, bmesh
        ids = sorted({i for k in faces for i in self.F[k]}); m = {i: k for k, i in enumerate(ids)}
        V = self.V[ids].copy(); N = self.N[ids]
        off = np.array([offset(p, n) if callable(offset) else offset for p, n in zip(V, N)])
        V = V + N * off[:, None]
        F = [tuple(m[i] for i in self.F[k]) for k in faces]
        have = sum(len(f) - 2 for f in F)
        me = bpy.data.meshes.new('t'); me.from_pydata([tuple(p) for p in V], [], F)
        ul = me.uv_layers.new(name='u')
        if uv == 'skin':
            for p, k in zip(me.polygons, faces):
                q = self.cu[list(self.F[k])].copy()
                if np.ptp(q[:, 0]) > .5: q[q[:, 0] < .5, 0] = 1
                for li, u in zip(p.loop_indices, q): ul.data[li].uv = cell(self.name, np.clip(u, .004, .996))
        ob = bpy.data.objects.new('t', me); bpy.context.scene.collection.objects.link(ob)
        for b in range(len(BONES)):  # Vertex groups, so that simplifying keeps every point on its own bone.
            g = ob.vertex_groups.new(name=str(b))
            for k, i in enumerate(ids):
                if self.W[i, b] > 0: g.add([k], self.W[i, b], 'REPLACE')
        if tris and have > tris:
            md = ob.modifiers.new('d', 'DECIMATE'); md.ratio = tris / have; md.use_collapse_triangulate = True
        dg = bpy.context.evaluated_depsgraph_get(); e = ob.evaluated_get(dg).to_mesh()
        V2 = np.array([tuple(v.co) for v in e.vertices]); F2 = [tuple(p.vertices) for p in e.polygons]
        W2 = np.zeros((len(V2), len(BONES)))
        for v in e.vertices:
            for q in v.groups: W2[v.index, q.group] = q.weight
        W2 /= np.maximum(W2.sum(1, keepdims=True), 1e-6)
        UV2 = [[tuple(e.uv_layers[0].data[li].uv) for li in p.loop_indices] for p in e.polygons]
        bpy.data.objects.remove(ob); bpy.data.meshes.remove(me)
        if uv != 'skin': UV2 = K.box_uv(V2, F2)
        if flip: F2 = [f[::-1] for f in F2]; UV2 = [u[::-1] for u in UV2]
        part = K.Part(V2, F2, UV2, smooth); part.w = W2; return part
