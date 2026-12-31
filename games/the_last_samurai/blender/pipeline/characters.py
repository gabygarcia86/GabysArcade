"""Step 3 of the characters: clothes, armour, hair and weapons over the people, one GLB per character.

  blender --background --factory-startup --python characters.py -- [type ...] [--preview folder]

Writes blender/<folder>/<name>_v2.blend and assets/models/<folder>/<name>_v2.glb, plus <name>_v2_low.glb
for the lighter presets. Model space is the game's: metres, Y up, facing +Z, the character's left is +X.

A material is named "<surface>|<roughness>|<metalness>|<glow>", with an optional "|<from>-<to>" for the
stages of wear it belongs to (Hiroshi's armour breaks as the story goes on). "face" uses the face picture.
Colors, with occlusion baked in, are in the vertices. js/models.js turns all of it into one draw call.
"""
import sys, os, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import bpy
from mathutils import Vector
import kitlib as K, people as P
from kitlib import sheet, tube, box, ball, lathe, extrude, cyl, vnoise
from people import BI, BONES, unit

HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
D = math.pi / 180


def hexc(h, k=1.):
    c = [((h >> s) & 255) / 255 for s in (16, 8, 0)]
    return tuple(min(1, k * (x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4)) for x in c)
def mixc(a, b, t): return tuple(x + (y - x) * t for x, y in zip(a, b))
def M(surface, rough=1., metal=0., glow=0., wear=None): return f'{surface}|{rough:g}|{metal:g}|{glow:g}' + (f'|{wear}' if wear else '')
def ss(a, b, x): t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t)
def lerp(a, b, t): return a + (b - a) * t


# ------------------------------------------------------------------ weights
def w_torso(p):
    a, b = ss(.95, 1.09, p[1]), ss(1.13, 1.29, p[1])
    return {'hips': 1 - a, 'spine': a * (1 - b), 'chest': a * b}
def w_leg(p, s=None):
    s = s or ('L' if p[0] > 0 else 'R'); o = 'R' if s == 'L' else 'L'
    h, k, f = ss(.80, .98, p[1]), ss(.53, .42, p[1]), ss(.10, .05, p[1])
    c = ss(-.05, .05, p[0] if s == 'L' else -p[0]) if p[1] > .6 else 1
    return {'hips': h, 'upperLeg' + s: (1 - h) * (1 - k) * c, 'upperLeg' + o: (1 - h) * (1 - k) * (1 - c), 'lowerLeg' + s: k * (1 - f), 'foot' + s: k * f}
def w_skirt(share):
    def f(p):
        s = 'L' if p[0] > 0 else 'R'; o = 'R' if s == 'L' else 'L'
        k = share * ss(.97, .72, p[1]) * ss(-.16, .02, p[2]); c = ss(-.07, .07, abs(p[0]))
        return {'hips': 1 - k, 'upperLeg' + s: k * c, 'upperLeg' + o: k * (1 - c)}
    return f
def w_arm(p):
    s = 'L' if p[0] > 0 else 'R'
    t, e, h = ss(1.43, 1.55, p[1]) * .75, ss(1.27, 1.15, p[1]), ss(.985, .945, p[1])
    return {'chest': t, 'upperArm' + s: (1 - t) * (1 - e), 'lowerArm' + s: e * (1 - h), 'hand' + s: e * h}
def w_sode(p):
    s = 'L' if p[0] > 0 else 'R'; t = .28 + .35 * ss(1.38, 1.56, p[1])
    return {'chest': t, 'upperArm' + s: 1 - t}
def w_neck(p): t = ss(1.50, 1.60, p[1]); return {'chest': 1 - t, 'neck': t}
def w_cape(p):
    a, b, c = ss(1.60, 1.42, p[1]), ss(1.32, 1.10, p[1]), ss(1.02, .80, p[1])
    return {'chest': 1 - a, 'cape1': a * (1 - b), 'cape2': a * b * (1 - c), 'cape3': a * b * c}
def one(b): return {b: 1.}


class Char:
    def __init__(self, body, low=False, seed=3, **kw):
        self.b = P.Body(body, **kw); self.low = low; self.pc = K.Piece('body', seed); self.r = random.Random(seed)
        self.J = self.b.J; self.wear = None; self.collar_to = 1.06
        b = self.b
        ys = np.arange(.84, 1.56, .02); f = lambda a: np.array([b.radius(y, a) for y in ys])
        side = np.maximum(f(math.pi / 2), f(-math.pi / 2)); cap = .165 * (self.J['upperArmL'][0] / .23)
        sm = lambda v: np.convolve(np.pad(v, 3, 'edge'), np.ones(7) / 7, 'valid')
        self.ty, self.tx, self.tf, self.tb = ys, sm(np.minimum(side, cap)), sm(f(0)), sm(f(math.pi))

    def n(self, k, lo=3): return max(lo, int(round(k * (.5 if self.low else 1))))
    def add(self, part, mat, c, bone, vary=.05, occ=True):
        if self.wear: mat = mat + '|' + self.wear if mat.count('|') == 3 else mat
        f = sys._getframe(1)
        while f.f_code.co_name in ('add', 'both', 'rim', 'lock', 'band', 'put', 'cloth_sheet', 'strip'): f = f.f_back
        self.cost = getattr(self, 'cost', {}); self.cost[f.f_code.co_name] = self.cost.get(f.f_code.co_name, 0) + sum(len(x) - 2 for x in part.f)
        self.pc.add(part, mat, hexc(c) if isinstance(c, int) else c, vary, bone, occ); return part
    def both(self, part, mat, c, bone, vary=.05):
        """The left part and its mirror image. A bone name ending in L turns into R."""
        self.add(part, mat, c, bone, vary)
        self.add(part.mirror(), mat, c, bone[:-1] + 'R' if isinstance(bone, str) and bone.endswith('L') else 'weapon' if bone == 'offhand' else bone, vary)
    def ell(self, y, a, off=0.):
        """Point on the smooth outline of the torso. a: 0 is the front, positive to the left."""
        q = min(max(y, self.ty[0]), self.ty[-1])
        rx, rf, rb = (np.interp(q, self.ty, t) + off for t in (self.tx, self.tf, self.tb))
        rz = rf if math.cos(a) > 0 else rb
        k = 2.35; s, c = abs(math.sin(a)), abs(math.cos(a))
        r = ((s / rx) ** k + (c / rz) ** k) ** (-1 / k)
        return np.array([math.sin(a) * r, y, math.cos(a) * r])
    def rim(self, pts, r, mat, c, bone, seg=4): return self.add(tube(pts, r, max(3, min(seg, 4) if r < .012 else self.n(seg)), smooth=95), mat, c, bone)

    # -------------------------------------------------------------- body
    def head(self, tris=1900, eyes=True, lo=.5):
        b = self.b; fs = b.region(['head', 'neck'], lo)
        self.add(b.piece(fs, 0, tris if not self.low else 520, uv='skin'), 'face', (1, 1, 1), lambda p: dict(zip([x[0] for x in BONES], b.weights_at(p))), 0)
        if eyes and len(b.eyeV):
            for s in (-1, 1):
                fs = [f for f in b.eyeF if np.mean([b.eyeV[i][0] for i in f]) * s > 0]; ids = sorted({i for f in fs for i in f})
                v = b.eyeV[ids]; c = v.mean(0); R = np.ptp(v[:, 0]) / 2
                uv = [[P.cell('eyes', (.5 + (b.eyeV[i][0] - c[0]) / R * .49, .5 + (b.eyeV[i][1] - c[1]) / R * .49)) for i in f] for f in fs]
                self.add(K.Part(v, [tuple(ids.index(i) for i in f) for f in fs], uv, 80), 'face', (1, 1, 1), 'head', 0, False)
    def skin(self, bones, tris, tint=1., lo=.5, where=None, mat=None):
        b = self.b; q = b.piece(b.region(bones, lo, where), 0, tris if not self.low else int(tris * .3))
        col = b.C[[b.kd.find(Vector(p))[1] for p in q.v]]
        cc = np.where(col < .04045, col / 12.92, ((col + .055) / 1.055) ** 2.4) * tint
        self.pc.add(q, mat or M('skin', .95), (1, 1, 1), 0, lambda p: dict(zip([x[0] for x in BONES], b.weights_at(p))), True)
        self.pc.vcol = getattr(self.pc, 'vcol', []); self.pc.vcol.append((len(self.pc.parts) - 1, cc))
    def hands(self, c=None, tris=520):
        if c is None: return self.skin(['handL', 'handR'], tris * 2, .8)
        b = self.b
        self.add(b.piece(b.region(['handL', 'handR'], .5), .0025, tris * 2 if not self.low else 300), M('leather', .9), c, lambda p: dict(zip([x[0] for x in BONES], b.weights_at(p))))
    def feet(self, tabi=0xd8d0c0, sole=0x9a7a4a, cord=0x6a5030):
        b = self.b; fs = b.region(['footL'], .5); w = lambda p: w_leg(p, 'L')
        q = b.piece(b.region(['footL', 'lowerLegL'], .5, lambda c: c[1] < .15), .005, 260 if not self.low else 80)
        q.v[:, 1] += .016; self.both(q, M('cloth', .95), tabi, 'footL' if False else w_leg)
        if sole is None: return
        v = b.V[sorted({i for k in fs for i in b.F[k]})]; v = v[v[:, 1] < .05]
        cx, z0, z1 = v[:, 0].mean(), v[:, 2].min() - .008, v[:, 2].max() + .010; hw = np.ptp(v[:, 0]) * .5
        o = []
        for i in range(self.n(16, 8)):
            a = i / self.n(16, 8) * 2 * math.pi; s, c = math.sin(a), math.cos(a)
            o.append((cx + s * hw * (1.0 if c > 0 else .82) + (c * .012), -((z0 + z1) / 2 + math.copysign(abs(c) ** .8, c) * (z1 - z0) / 2)))
        q = extrude(o, .016, .004); q.r(-90); q.t(0, .009, 0); self.both(q, M('rope', 1), sole, 'footL')
        if self.low: return
        for z in (.35, .52):
            zz = lerp(z0, z1, z + .28)
            self.both(tube([(cx + math.sin(a) * hw * .98, .016 + math.cos(a) * (.075 - z * .06), zz - .03 * math.cos(a)) for a in np.linspace(-1.5, 1.5, 9)], .0055, 5), M('rope', 1), cord, 'footL')

    # -------------------------------------------------------------- cloth
    def folds(self, p, amt, f=9., seed=0): return amt * (vnoise((p[0] * f, p[1] * f * .45, p[2] * f), seed) + .5 * vnoise((p[0] * f * 2.3, p[1] * f, p[2] * f * 2.3), seed + 4))
    def kimono(self, c, surf='cloth', y0=.90, y1=1.50, off=.014, collar=None, inner=0xd8d0c0, tail=False):
        nu, nv = self.n(28, 14), self.n(9, 5)
        def f(u, v):
            y = lerp(y0, y1, v); a = (u - .5) * 2 * math.pi
            q = self.ell(y, a, off + .012 * ss(1.02, .9, y) * tail); q = q * (1, 1, 1)
            if y > 1.40:  # Up over the shoulders toward the neck.
                t = (y - 1.40) / max(y1 - 1.40, .01); w = .5 + .5 * abs(math.sin(a)); q[0] *= 1 + .12 * t * w - .05 * t * t; q[2] *= 1 - .32 * t * t; q[1] = 1.40 + (y - 1.40) * (1 - .15 * abs(math.sin(a)))
            return q + unit(q * (1, 0, 1)) * self.folds(q, .012)
        self.add(sheet(f, nu, nv, smooth=70), M(surf, .95), c, w_torso)
        b = self.b  # The shoulders themselves follow the body.
        fs = b.region(['chest', 'upperArmL', 'upperArmR', 'neck'], .55, lambda p: p[1] > 1.24 and math.hypot(p[0], p[2]) > .056 and p[1] < 1.56)
        self.add(b.piece(fs, lambda p, n: lerp(-.030, off, ss(1.27, 1.39, p[1])), 620 if not self.low else 170), M(surf, .95), c, lambda p: dict(zip([x[0] for x in BONES], b.weights_at(p))))
        if collar is None: return
        for s, lift, cc in ((-1, 0, collar), (1, .007, collar)):  # Left side over right.
            pts = []
            for t in np.linspace(0, 1, self.n(16, 8)):
                if t < .45:
                    k = t / .45; a = math.pi * (1 - k * .56); r = .066 + .018 * k; q = np.array([s * math.sin(a) * r, 1.578 - .035 * k * k, math.cos(a) * r - .012 + .02 * k])
                else:
                    k = (t - .45) / .55; y = lerp(1.543, self.collar_to, k); a = s * lerp(.62, -.42, (k * (1.543 - self.collar_to) / .483) ** .9); q = self.ell(min(y, 1.44), a, off + .010 + lift + .024 * ss(1.24, 1.36, y)); q[1] = y
                    j = ss(0, .22, k); q0 = np.array([s * .083, y, .036]); q = lerp(q0, q, j)
                pts.append(q)
            self.band(pts, .038, .010, M(surf, .9), cc, w_neck_torso)
            self.band([p * (.93, 1, .93) + (0, .010, 0) for p in pts[:-2]], .03, .006, M('cloth', .95), inner, w_neck_torso)
    def band(self, pts, w, th, mat, c, bone, up=None):
        """A flat ribbon along points; its flat side faces away from the body axis."""
        Q = [np.array(p, float) for p in pts]; n = len(Q)
        def f(u, v):
            i = min(int(u * (n - 1)), n - 2); t = u * (n - 1) - i; p = Q[i] * (1 - t) + Q[i + 1] * t
            d = unit(Q[min(i + 1, n - 1)] - Q[max(i - 1, 0)] if t < .5 else Q[min(i + 2, n - 1)] - Q[i])
            o = unit((p - (0, p[1] - .02, -.0)) if up is None else np.array(up, float)); sd = unit(np.cross(o, d))
            return p + sd * (v - .5) * w + o * th * math.sin(math.pi * v)
        g = sheet(f, n - 1, 2, smooth=70)
        return self.add(g, mat, c, bone)
    def sleeves(self, c, surf='cloth', off=.013, flare=0., y0=.948, wide=0.):
        b = self.b; nu, nv = self.n(14, 8), self.n(13, 7)
        def f(u, v):
            y = lerp(y0, 1.50, v); a = (u - .5) * 2 * math.pi; e = ss(1.17, 1.25, y)
            ru = max(b.limb('upperArmL', min(max(y, 1.23), 1.42), a, .05), .035); rl = b.limb('lowerArmL', min(max(y, 1.0), 1.19), a, .042)
            r = lerp(rl, ru, e) + off - (0 if flare or wide else .010 * ss(1.0, y0, y)) + flare * ss(1.22, y0, y) + .006 * math.sin(v * 46) * (1 - v)
            j = b.J['upperArmL']; q = np.array([j[0] + math.sin(a) * r, y, math.cos(a) * r])
            if wide: q[2] += -wide * ss(1.35, y0, y) * max(0, -math.cos(a)); q[1] -= wide * .55 * ss(1.35, y0, y) * max(0, -math.cos(a))
            return q + np.array([math.sin(a), 0, math.cos(a)]) * self.folds(q, .010, 14)
        self.both(sheet(f, nu, nv, smooth=75), M(surf, .95), c, w_arm)
        if flare or wide:
            self.both(sheet(lambda u, v: f(1 - u, v * .18) * (1, 1, 1) + (0, .002, 0), nu, 2, smooth=75), M(surf, 1), mixc(hexc(c), (0, 0, 0), .55), w_arm)
    def hakama(self, c, y0=.415, r0=.074, puff=.05, surf='cloth', pleats=5, hip=.016, depth=.011):
        nu, nv = self.n(34, 14), self.n(13, 7); J = self.J['upperLegL'][0]; tx = np.interp(.92, self.ty, self.tx)
        def f(u, v):
            y = lerp(y0, 1.0, v); a = (u - .5) * 2 * math.pi; t = ss(y0, .92, y)
            out = tx + hip + .014 * (1 - t); cx = lerp(J * 1.06, out * .5 + .004, t); rx = lerp(r0, out * .5 + .004, t ** .95) + puff * math.sin(math.pi * min(1, (1 - v) * 1.15)) ** 1.5 * .75
            rz = lerp(r0 * 1.05, np.interp(.95, self.ty, (self.tf + self.tb) / 2) + hip + .008, t ** 1.0) + puff * math.sin(math.pi * min(1, (1 - v) * 1.15)) ** 1.5
            s, k = math.sin(a), math.cos(a); q = np.array([cx + rx * math.copysign(abs(s) ** .85, s), y, rz * math.copysign(abs(k) ** .85, k)])
            front = max(0, k); w = abs(((a / (.55 * math.pi) * pleats) % 1) - .5) * 2
            q += np.array([s, 0, k]) * (depth * (w - .5) * front * ss(1.0, .9, y) * (.35 + .65 * v) + self.folds(q, .016, 7, 3))
            return q
        g = sheet(f, nu, nv, smooth=60); self.both(g, M(surf, .97), c, w_leg)
    def leggings(self, c, off=.012, wrap=None):
        b = self.b
        fs = b.region(['upperLegL', 'lowerLegL', 'hips'], .5, lambda p: p[0] > -.004 and .10 < p[1] < 1.0)
        fn = lambda p, n: off + .010 * ss(.45, .62, p[1]) + self.folds(p, .012, 9)
        self.both(b.piece(fs, fn, 900 if not self.low else 240), M('cloth', .97), c, w_leg)
        if wrap is not None:
            n = 9 if not self.low else 5
            for i in range(n):
                y = lerp(.12, .43, i / (n - 1))
                self.both(sheet(lambda u, v: self.around('lowerLegL', y + (v - .5) * .046 + .008 * math.sin((u + i * .3) * 6.283), (u - .5) * 6.283, .017 + .004 * (1 - v)), self.n(14, 7), 1, smooth=70), M('cloth', .95), wrap, w_leg, .16)
    def around(self, bone, y, a, off):
        c = self.J[bone]; ys = y if bone not in ('lowerLegL',) else min(max(y, .11), .46)
        if bone == 'lowerArmL': ys = min(max(y, .99), 1.19)
        if bone == 'upperArmL': ys = min(max(y, 1.23), 1.40)
        r = self.b.limb(bone, ys, a) + off
        return np.array([c[0] + math.sin(a) * r, y, c[2] + math.cos(a) * r])
    def obi(self, c, y=.985, h=.075, off=.030, knot='back', surf='brocade', tails=None):
        nu = self.n(28, 16)
        self.add(sheet(lambda u, v: self.ell(y + (v - .5) * h, (u - .5) * 6.283, off + .006 * math.sin(math.pi * v) + .002 * math.sin(v * 19)), nu, self.n(5, 2), smooth=70), M(surf, .85), c, w_torso)
        for s in (-1, 1): self.rim([self.ell(y + s * h * .5, a, off - .002) for a in np.linspace(-math.pi, math.pi, nu)], .006, M(surf, .9), mixc(hexc(c), (0, 0, 0), .35), w_torso, 5)
        if knot is None: return
        a0 = {'back': math.pi, 'front': 0, 'side': 1.25}[knot]; p = self.ell(y, a0, off + .018); o = unit(p * (1, 0, 1)); sd = np.cross((0, 1, 0), o)
        self.add(ball(1, self.n(10, 6), self.n(6, 4)).s(.030, .027, .022).to(p, p + (0, 1, 0), o).t(0, 0, 0), M(surf, .85), c, w_torso)
        for s in (-1, 1):
            if tails is None:
                lp = [p + sd * s * .055 * math.sin(t * math.pi) * 1.25 + np.array([0, .040 * math.sin(t * 2 * math.pi) + .012, 0]) + o * .016 * math.sin(t * math.pi) for t in np.linspace(0, 1, self.n(9, 5))]
                self.band(lp, .040, .004, M(surf, .85), c, 'hips', o)
            L = (tails or .24) * (1 + .12 * s); pts = [p + sd * s * (.012 + .05 * t) + np.array([0, -L * t, 0]) + o * (.012 + .035 * math.sin(t * 2.4)) for t in np.linspace(0, 1, self.n(9, 5))]
            w = self.band(pts, .042, .003, M(surf, .85), c, w_skirt(.35), o); self.add(back(w), M(surf, .9), mixc(hexc(c), (0, 0, 0), .4), w_skirt(.35))

    # -------------------------------------------------------------- armour
    def lames(self, c, lace, rows=6, y0=1.0, y1=1.35, off=.036, trim=0x3d3c40, plate=None, rim_m=.6, surf='kozane', gradient=None):
        """The cuirass: overlapping rows of lacquered scales laced with cord, open for the arms above."""
        nu, h = self.n(32, 16), (y1 - y0) / rows
        for i in range(rows):
            yb = y0 + i * h; arm = yb + h * .5 > 1.27; col = hexc(c) if gradient is None else mixc(hexc(c), hexc(gradient), i / (rows - 1))
            spans = [(-math.pi, math.pi)] if not arm else [(-1.02 + .12 * (yb > 1.33), 1.02 - .12 * (yb > 1.33)), (math.pi - 1.05, math.pi + 1.05)]
            for a0, a1 in spans:
                f = lambda u, v: self.ell(yb + v * h * 1.18, lerp(a0, a1, u), off + .013 * (1 - v) - .003)
                self.add(sheet(f, nu if not arm else nu // 2, 1, 0, smooth=45), M(surf, .8, .25), col, w_torso)
                if not self.low: self.rim([self.ell(yb + .003, lerp(a0, a1, u), off + .0125) for u in np.linspace(0, 1, nu if not arm else nu // 2)], .0042, M('leather', .6), mixc(hexc(lace), (0, 0, 0), .25), w_torso, 5)
        # Smooth chest and back plates on top, with a metal edge.
        pl = plate if plate is not None else c
        for a0, da in ((0, .80), (math.pi, .86)):
            top = lambda u: y1 + (.112 if a0 == 0 else .135) - .034 * (1 - (2 * u - 1) ** 2) * (1 if a0 == 0 else .3) - .012 * abs(2 * u - 1) ** 3
            f = lambda u, v: self.ell(lerp(y1 - .012, top(u), v), a0 + (u - .5) * 2 * da * (1 - .16 * v), off + .012 + .004 * math.sin(math.pi * v))
            self.add(sheet(f, self.n(18, 8), self.n(5, 2), 0, smooth=60), M('lacquer', .8, .3), pl, w_torso)
            self.rim([f(u, 1) for u in np.linspace(0, 1, self.n(20, 8))], .0055, M('steel', .7, rim_m), trim, w_torso)
            self.rim([f(u, 0) + (0, -.004, 0) for u in np.linspace(0, 1, self.n(20, 8))], .005, M('steel', .7, rim_m), trim, w_torso)
        for s in (-1, 1):  # Shoulder straps, with toggles in front.
            a, e = self.ell(y1 + .075, s * .56, off + .016), self.ell(y1 + .100, math.pi - s * .56, off + .012)
            m = np.array([s * .122, 1.556, -.012])
            pts = [a, lerp(a, m, .55) + (0, .026, .014), m + (0, .012, .0), lerp(e, m, .55) + (0, .022, -.012), e]
            q = smooth_path(pts, self.n(12, 6)); self.band(q, .058, .012, M('lacquer', .85, .25), pl, w_torso, None) if False else self.strap(q, .058, M('lacquer', .85, .25), pl)
            if not self.low: self.add(cyl(.008, .008, .05, 8).r(0, 0, 90).t(a[0] + .025, a[1] + .004, a[2] + .010), M('steel', .6, .8), 0xb08d3a, w_torso)
    def strap(self, q, w, mat, c):
        n = len(q)
        def f(u, v):
            i = min(int(v * (n - 1)), n - 2); t = v * (n - 1) - i; p = q[i] * (1 - t) + q[i + 1] * t; return p + np.array([(u - .5) * w, .006 * math.sin(math.pi * u), 0])
        g = sheet(lambda u, v: f(u, 1 - v) if q[0][2] > 0 else f(u, v), 3, n - 1, 0 if self.low else .008, smooth=70)
        self.add(g, mat, c, w_torso)
    def sode(self, c, lace, w=.20, rows=6, h=.047, trim=0xb08d3a, tilt=.042, top=1.556, plate=None, gradient=None, surf='kozane', out=.0, broken=False):
        """Shoulder guards that hang from the straps."""
        x0 = self.J['upperArmL'][0] + .046 + out; nu = self.n(7, 4)
        def pt(u, y, k): t = (top - y); return np.array([x0 + .030 * (1 - (2 * u - 1) ** 2) + tilt * (t / (rows * h)) + k, y, (.5 - u) * (w + .02 * t / (rows * h)) - .004])
        def put(part, mat, col, late=False):
            self.add(part, mat, col, w_sode)
            if broken and late: self.wear, keep = '0-2', self.wear; self.add(part.mirror(), mat, col, w_sode); self.wear = keep
            else: self.add(part.mirror(), mat, col, w_sode)
        for i in range(rows):
            yt = top - .030 - i * h; col = hexc(c) if gradient is None else mixc(hexc(gradient), hexc(c), i / (rows - 1))
            put(sheet(lambda u, v: pt(u, yt - h * 1.15 * (1 - v), .010 * (1 - v)), nu, 1, 0 if self.low else .006, smooth=50), M(surf, .8, .25), col, i > 1)
            if not self.low: put(tube([pt(u, yt - h * 1.13, .0095) for u in np.linspace(0, 1, nu + 1)], .004, 5), M('leather', .6), mixc(hexc(lace), (0, 0, 0), .25), i > 1)
        pl = plate if plate is not None else c
        put(sheet(lambda u, v: pt(u, top - .036 + .046 * v, .008 - .070 * v ** 1.6), nu, 4 if not self.low else 2, 0 if self.low else .007, smooth=60), M('lacquer', .75, .3), pl)
        put(tube([pt(u, top + .010, -.062) for u in np.linspace(0, 1, nu + 1)], .005, self.n(6, 4)), M('steel', .6, .8), trim)
        if not self.low:
            for z in (.22, .78): q = pt(z, top - .020, -.002); put(ball(.0085, 8, 5).t(*q), M('steel', .5, .9), trim)
        self.sode_pt = pt
    def kusazuri(self, c, lace, rows=4, h=.056, off=.050, n=7, width=46, gradient=None, surf='kozane', trim=None):
        """Skirt of hanging plates."""
        y1 = .985; nu = self.n(5, 3)
        for k in range(n):
            a = (k - (n - 1) / 2) * 360 / n * D
            for i in range(rows):
                yt = y1 - .028 - i * h; col = hexc(c) if gradient is None else mixc(hexc(gradient), hexc(c), i / (rows - 1))
                def f(u, v, e=0.):
                    y = yt - h * 1.14 * (1 - v); t = (y1 - y) / (rows * h); q = self.ell(max(y, .93), a + (u - .5) * width * D * (1 + .10 * t), off + .058 * t + .008 * (1 - v) + .010 * (1 - (2 * u - 1) ** 2) + e); q[1] = y; return q
                self.add(sheet(f, nu, 1, 0, smooth=50), M(surf, .8, .25), col, w_skirt(.62))
                last = i == rows - 1
                if not self.low or last: self.rim([f(u, 0, .001) for u in np.linspace(0, 1, nu + 1)], .0065 if last else .004, M('steel', .7, .7) if last and trim else M('leather', .6), trim if last and trim else mixc(hexc(lace), (0, 0, 0), .25), w_skirt(.62), 5)
            if not self.low:
                for s in (-.28, .28):
                    q = [self.ell(1.0 - .05 * t, a + s * width * D, off - .006 + .02 * t) for t in (0, .5, 1)]; self.rim(q, .005, M('rope', 1), lace, w_skirt(.2), 5)
    def suneate(self, c, trim, knee=True, surf='lacquer', metal=.35, y0=.105, y1=.455, under=0x1d1a1e):
        """Shin guards of upright splints over a cloth wrap, with a knee plate."""
        b, n = self.b, 5
        fs = b.region(['upperLegL', 'lowerLegL'], .5, lambda p: p[0] > -.004 and .09 < p[1] < .60)
        self.both(b.piece(fs, .009, 260 if not self.low else 70), M('cloth', .97), under, w_leg)
        for i in range(n):
            a = (i - (n - 1) / 2) * .56
            f = lambda u, v: self.around('lowerLegL', lerp(y0 + .012 * abs(i - 2), y1 - .018 * abs(i - 2), v), a + (u - .5) * .50, .018 + .010 * math.sin(math.pi * u))
            self.both(sheet(f, self.n(4, 2), self.n(4, 2), 0 if self.low else .005, smooth=60), M(surf, .75, metal), c, w_leg)
        for y in (.17, .37):
            self.both(tube([self.around('lowerLegL', y, a, .024 if abs(a) < 1.45 else .014) for a in np.linspace(-math.pi, math.pi, self.n(14, 9))], .0065, 4), M('leather', .9), trim, w_leg)
        if knee:
            f = lambda u, v: self.around('lowerLegL', lerp(.425, .535, v), (u - .5) * 2.3 * (1 - .25 * abs(2 * v - 1)), .040 + .024 * math.sin(math.pi * u) * math.sin(math.pi * min(1, v * 1.1)))
            self.both(sheet(f, self.n(8, 4), self.n(6, 3), 0 if self.low else .006, smooth=70), M(surf, .75, metal), c, w_leg)
            if not self.low: self.both(tube([f(u, 1) for u in np.linspace(0, 1, 9)], .0045, 5), M('steel', .7, .7), trim, w_leg)
    def haidate(self, c, trim, surf='kozane'):
        """Thigh guards under the skirt plates."""
        J = self.J['upperLegL'][0]
        for i in range(3 if not self.low else 2):
            y = .66 - i * .055
            f = lambda u, v: np.array([J + .010 + math.sin((u - .5) * 2.5) * (.124 + .006 * i), y + v * .062, math.cos((u - .5) * 2.5) * (.150 + .004 * i + .006 * (1 - v)) - .004])
            self.both(sheet(f, self.n(10, 4), 1, 0 if self.low else .005, smooth=55), M(surf, .8, .3), c, w_leg)
            if i == 2: self.both(tube([f(u, 0) for u in np.linspace(0, 1, 9)], .005, 5), M('steel', .7, .6), trim, w_leg)
    def kote(self, c, cloth, trim, metal=.4, surf='lacquer', hand=True, mail=None):
        """Armoured sleeves: splints on the forearm, a disc on the elbow, a plate over the hand."""
        for i in range(4):
            a = 1.571 + (i - 1.5) * .56
            f = lambda u, v: self.around('lowerArmL', lerp(1.0, 1.165 - .010 * abs(i - 1.5), v), a + (u - .5) * .50, .017 + .007 * math.sin(math.pi * u))
            self.both(sheet(f, self.n(4, 2), self.n(3, 2), 0 if self.low else .005, smooth=60), M(surf, .75, metal), c, w_arm)
        for y in (1.022, 1.135): self.both(tube([self.around('lowerArmL', y, a, .024 if math.sin(a) > -.35 else .015) for a in np.linspace(-math.pi, math.pi, self.n(13, 8))], .0055, 4), M('leather', .9), trim, w_arm)
        q = self.around('upperArmL', 1.225, 1.571, .012); x = q[0]
        self.both(ball(1, self.n(12, 6), self.n(6, 3), lo=.5).s(.036, .017, .036).r(0, 0, -90).t(x, 1.208, q[2]), M(surf, .75, metal), c, 'lowerArmL')
        if not self.low:
            for y in (1.30, 1.38):
                f = lambda u, v: self.around('upperArmL', y + (v - .5) * .05, 1.571 + (u - .5) * 1.7, .023 + .006 * math.sin(math.pi * u))
                self.both(sheet(f, 6, 1, .005, smooth=60), M(surf, .75, metal), c, w_arm)
        if hand:
            b = self.b; fs = b.region(['handL'], .6, lambda p: p[0] > self.J['handL'][0] + .018 and p[1] > .868)
            if fs: self.both(b.piece(fs, .008, 90 if not self.low else 30), M(surf, .75, metal), c, 'handL')
    def agemaki(self, c, y=1.36):
        """The big tasselled bow that hangs on the back of the armour."""
        p = self.ell(y, math.pi, .060); m = M('rope', .95)
        for s in (-1, 1):
            q = [p + np.array([s * (.052 * math.sin(t * math.pi) + .008), .030 * math.sin(t * 2 * math.pi) + .004, -.010 * math.sin(t * math.pi)]) for t in np.linspace(0, 1, self.n(11, 6))]; self.add(tube(q, .0085, self.n(7, 4)), m, c, 'chest')
            L = [p + np.array([s * (.010 + .020 * t), -.20 * t, -.008 - .02 * math.sin(t * 3)]) for t in np.linspace(0, 1, self.n(7, 4))]; self.add(tube(L, .0075, self.n(7, 4)), m, c, w_torso)
            e = L[-1]; self.add(lathe([(.004, .0), (.015, -.012), (.017, -.03), (.022, -.092), (0, -.094)][::-1], self.n(9, 5)).t(*e), M('thatch', .9), c, w_torso)
        self.add(ball(.017, self.n(9, 5), self.n(6, 4)).t(p[0], p[1], p[2] - .006), m, c, 'chest')

    # -------------------------------------------------------------- heads
    @property
    def h(self): return self.b.head
    def hairedge(self, a, hairline=.68):
        """Lowest height of the hair at an angle: forehead, temple, around the ear, nape."""
        a = abs(a); h = self.h; y = lerp(hairline, hairline - .05, ss(.30, .55, a)); y = lerp(y, .30, ss(.80, 1.02, a)); y = lerp(y, .385, ss(1.18, 1.34, a)); return h['y'] + (h['top'] - h['y']) * lerp(y, -.06, ss(1.74, 2.1, a))
    def scalp(self, off=.011, hairline=.68, c=0x15110f):
        """A cap of hair on the skull with a clean edge. hairline: height of the forehead's edge, 1 is the crown."""
        b, h = self.b, self.h; H = h['top'] - h['y']; o = np.array([0, h['y'] + H * .52, h['cz'] - .004]); up = H * .48
        if not hasattr(self, 'skull'):
            from mathutils.bvhtree import BVHTree
            self.skull = BVHTree.FromPolygons([tuple(p) for p in b.V], [b.F[i] for i in b.region(['head', 'neck'], .4, lambda p: not (abs(p[0]) > h['w'] * .985 and p[1] < h['y'] + H * .62))])
        edge = lambda a: self.hairedge(a, hairline)
        def f(u, v):
            a = (u - .5) * 6.283; y = lerp(edge(a), h['top'], v); t = (y - o[1]) / (up + .001)
            d = np.array([math.sin(a), 0, math.cos(a)]); el = math.asin(min(1, max(-1, t))) if t > 0 else t * .9
            r = np.array([d[0] * math.cos(el), math.sin(el), d[2] * math.cos(el)]); r = unit(r) if v < 1 else np.array([0, 1., 0])
            q = self.skull.ray_cast(Vector(o + r * .4), Vector(-r), .4); p = np.array(q[0]) if q[0] is not None else o + r * .1
            return p + r * (-.002 + off * ss(0, .18, v) + .0035 * abs(math.sin(a * 13 + 3 * v)) * ss(0, .3, v))
        q = sheet(f, self.n(44, 20), self.n(9, 5), smooth=80); q.uv = [[(u * .5, v) for u, v in x] for x in q.uv]
        self.add(q, M('thatch', .6), c, 'head')
    def lock(self, pts, r, c, bone='head', seg=5, flat=.55, rough=.6):
        self.add(tube(pts, r, self.n(min(seg, 5), 3), smooth=80, flat=flat), M('thatch', rough), c, bone, .22)
    def swept(self, c, target, n=15, r=.017, start=.68):
        """Locks combed back from the hairline to a knot."""
        h = self.h; H = h['top'] - h['y']; R = self.r
        for i in range(n if not self.low else n // 2):
            a = lerp(-1.75, 1.75, (i + .5) / (n if not self.low else n // 2)); y = self.hairedge(a, start) + .008
            s = np.array([math.sin(a) * (h['w'] + .004), y, h['cz'] + math.cos(a) * ((h['front'] - h['back']) / 2 - .012)]); e = np.array(target)
            mid = lerp(s, e, .5) + np.array([math.sin(a) * .020, .052 * math.cos(a * .7) + .012, 0]); q = smooth_path([s, lerp(s, mid, .5) + (0, .012, 0), mid, e], self.n(7, 5))
            self.lock(q, [r * (.35 + .9 * math.sin(math.pi * min(1, .15 + .8 * k / (len(q) - 1)))) for k in range(len(q))], c, flat=.38)
    def topknot(self, c, tie=0x8e1b24, size=1.):
        h = self.h; p = np.array([0, h['top'] + .012, h['cz'] - .052]); self.scalp(c=c); self.swept(c, p)
        self.add(cyl(.016 * size, .014 * size, .03, self.n(9, 6)).r(-30).t(*(p + (0, -.004, 0))), M('rope', .9), tie, 'head')
        q = smooth_path([p + (0, .02, -.008), p + (0, .055 * size, -.012), p + (0, .058 * size, .022), p + (0, .034 * size, .050 * size)], self.n(9, 5))
        self.lock(q, [(.017 + .009 * math.sin(math.pi * k / (len(q) - 1))) * size for k in range(len(q))], c, seg=8, flat=.75)
    def ponytail(self, c, tie=0x9a1b26, L=.36, n=11, hairline=.67):
        h = self.h; p = np.array([0, h['top'] - .012, h['back'] + .012]); self.scalp(c=c, hairline=hairline); self.swept(c, p, start=hairline)
        self.add(cyl(.020, .017, .032, self.n(10, 6)).r(-62).t(*(p + (0, -.004, .006))), M('rope', .9), tie, 'head'); R = self.r
        for i in range(n if not self.low else 5):
            a = i * 2.4; s = .012 * math.sqrt(i / n); o = np.array([math.cos(a) * s, 0, math.sin(a) * s]); sp = R.uniform(-.075, .075); l = L * R.uniform(.72, 1.08); bk = R.uniform(.05, .10)
            q = smooth_path([p + o + (0, .006, -.01), p + o + (sp * .15, .036, -.05), p + o * 2 + (sp * .5, -l * .30, -.05 - bk * .7), p + (sp, -l * .7, -.04 - bk), p + (sp * 1.3, -l, -.035 - bk * .8)], self.n(8, 5))
            self.lock(q, [.0155 * math.sin(math.pi * (.16 + .84 * k / (len(q) - 1))) + .001 for k in range(len(q))], c, lambda v: {'head': 1 - .55 * ss(1.72, 1.40, v[1]), 'chest': .55 * ss(1.72, 1.40, v[1])})
    def bangs(self, c, n=7, L=.10, spread=1.1):
        h = self.h; R = self.r; H = h['top'] - h['y']
        for i in range(n):
            a = lerp(-spread, spread, i / (n - 1)) + R.uniform(-.1, .1); s = np.array([math.sin(a) * h['w'] * .9, h['y'] + H * .74, h['cz'] + math.cos(a) * (h['front'] - h['cz'] - .020)]); l = L * R.uniform(.6, 1.15) * (1 + .5 * abs(math.sin(a)))
            o = np.array([math.sin(a), 0, math.cos(a)]); q = smooth_path([s, s + o * .024 + (0, .012, 0), s + o * .034 + (R.uniform(-.01, .01), -l * .5, 0), s + o * .022 + (R.uniform(-.02, .02), -l, 0)], self.n(7, 4))
            self.lock(q, [.0085 * math.sin(math.pi * (.2 + .8 * k / (len(q) - 1))) + .0006 for k in range(len(q))], c, flat=.4)
    def longhair(self, c, L=.55, n=22):
        h = self.h; self.scalp(c=c, hairline=.66); R = self.r; H = h['top'] - h['y']
        for i in range(n if not self.low else 11):
            a = math.pi + lerp(-1.75, 1.75, i / ((n if not self.low else 11) - 1)); s = np.array([math.sin(a) * h['w'] * .72, h['top'] - .022, h['cz'] + math.cos(a) * .06]); o = np.array([math.sin(a), 0, math.cos(a)]); l = L * R.uniform(.7, 1.1)
            y = lambda k: h['top'] - .02 - k; rr = (h['w'] + .014) if abs(math.sin(a)) > .6 else (h['cz'] - h['back'] + .014)
            q = smooth_path([s, np.array([o[0] * rr, y(.07), h['cz'] + o[2] * rr]), np.array([o[0] * (rr + .012), y(.20), h['cz'] + o[2] * (rr + .02)]), np.array([o[0] * (rr + .05), y(.20 + l * .5), h['cz'] - .04 + o[2] * (rr + .05)]), np.array([o[0] * (rr + .05) + R.uniform(-.03, .03), y(.2 + l), h['cz'] - .05 + o[2] * (rr + .06)])], self.n(12, 6))
            self.lock(q, [.019 * math.sin(math.pi * (.2 + .8 * k / (len(q) - 1))) + .001 for k in range(len(q))], c, lambda v: {'head': 1 - .75 * ss(1.62, 1.35, v[1]), 'chest': .4 * ss(1.62, 1.35, v[1]), 'cape1': .35 * ss(1.62, 1.35, v[1])}, flat=.45, rough=.6)
        self.bangs(c, 6, .15, 1.25)
    def headband(self, c, tails=.30, y=None, w=.034, plate=None):
        h = self.h; H = h['top'] - h['y']; y = y or h['y'] + H * .66; rx, rz = h['w'] + .016, (h['front'] - h['back']) / 2 + .006; cz = (h['front'] + h['back']) / 2 - .004
        f = lambda u, v: np.array([math.sin((u - .5) * 6.283) * rx, y + (v - .5) * w + .012 * math.cos((u - .5) * 6.283), cz + math.cos((u - .5) * 6.283) * rz + .003 * math.sin(math.pi * v)])
        self.add(sheet(f, self.n(30, 14), 2, smooth=75), M('cloth', .85), c, 'head')
        if plate: self.add(sheet(lambda u, v: f(.5 + (u - .5) * .30, v) + (0, 0, .005 + .004 * math.sin(math.pi * u)), self.n(8, 4), 2, .004 if not self.low else 0, smooth=70), M('steel', .7, .85), plate, 'head')
        p = f(0, .5); self.add(ball(1, self.n(8, 5), self.n(5, 4)).s(.015, .013, .011).t(*(p + (0, 0, -.006))), M('cloth', .85), c, 'head')
        for s in (-1, 1):
            pts = [p + np.array([s * (.008 + .05 * t), -tails * t * (1 + .12 * s) + .012 * math.sin(t * 6), -.012 - .055 * math.sin(t * 2.2)]) for t in np.linspace(0, 1, self.n(10, 5))]
            bw = lambda v: {'head': 1 - .6 * ss(p[1], p[1] - .25, v[1]), 'chest': .6 * ss(p[1], p[1] - .25, v[1])}
            g = self.band(pts, w * .85, .002, M('cloth', .85), c, bw, (0, 0, -1)); self.add(back(g), M('cloth', .9), mixc(hexc(c), (0, 0, 0), .35), bw)
    def kabuto(self, c, lace, trim=0xb08d3a, rows=4, ridges=16, flare=1., gradient=None, brow=None, metal=.4):
        h = self.h; H = h['top'] - h['y']; y0 = h['y'] + H * .66; rx, rz = h['w'] + .030, (h['front'] - h['back']) / 2 + .030; cz = (h['front'] + h['back']) / 2; ht = h['top'] - y0 + .034; self.kb = (y0, rx, rz, cz, ht)
        nu = self.n(ridges * 4, 24)
        def f(u, v, e=0.):
            a = (u - .5) * 6.283; t = v * math.pi / 2; k = math.cos(t) ** .82; rd = 1 + (.030 * (abs(math.cos(a * ridges / 2)) ** 6) if not self.low else 0) * math.sin(math.pi * min(1, v * 1.15) * .9 + .15); return np.array([math.sin(a) * rx * k * rd * (1 + e), y0 + math.sin(t) * ht * (1 + e), cz + math.cos(a) * rz * k * rd * (1 + e)])
        self.add(sheet(f, nu, self.n(9, 4), smooth=48), M('lacquer', .7, metal), c, 'head')
        self.add(sheet(lambda u, v: f(1 - u, v * .3, -.04), self.n(24, 12), 1, smooth=60), M('leather', 1), 0x1a1412, 'head')
        self.add(lathe([(.030, 0), (.026, .008), (.016, .013), (.012, .020), (0, .021)], self.n(14, 8)).t(0, y0 + ht - .004, cz), M('steel', .5, .9), trim, 'head')
        self.rim([f(u, .02, .012) for u in np.linspace(0, 1, self.n(40, 20))], .0065, M('steel', .6, .8), trim, 'head')
        # Visor.
        vz = lambda u, v: np.array([math.sin((u - .5) * 2.5) * (rx + .004 + .022 * v), y0 + .012 - .030 * v - .016 * v * abs(2 * u - 1) ** 2, cz + math.cos((u - .5) * 2.5) * (rz + .004 + .050 * v)])
        self.add(sheet(lambda u, v: vz(u, 1 - v), self.n(16, 8), self.n(3, 1), 0 if self.low else .005, smooth=70), M('lacquer', .7, metal), brow or c, 'head')
        self.rim([vz(u, 1) for u in np.linspace(0, 1, self.n(16, 8))], .0045, M('steel', .6, .8), trim, 'head')
        # Neck guard and turned-back wings.
        for i in range(rows):
            col = hexc(c) if gradient is None else mixc(hexc(gradient), hexc(c), i / max(1, rows - 1))
            def g(u, v, e=0.): t = (i + 1 - v) / rows; a = math.pi + (u - .5) * (3.75 - .10 * i); k = .010 + .080 * flare * t ** 1.1 + .006 * (1 - v) + e; return np.array([math.sin(a) * (rx + k * 1.15), y0 + .006 - (i + 1 - v * 1.12) * .036, cz + math.cos(a) * (rz + k)])
            self.add(sheet(g, self.n(24, 10), 1, 0 if self.low else .005, smooth=50), M('kozane', .8, .3), col, 'head')
            if not self.low: self.rim([g(u, 0, .001) for u in np.linspace(0, 1, 24)], .004, M('leather', .6), mixc(hexc(lace), (0, 0, 0), .2), 'head', 5)
        w = lambda u, v: np.array([rx + .012 + .040 * v + .012 * math.sin(u * 3.14), y0 - .036 + .066 * u + .006 * v, cz + rz * .42 + .012 - .040 * v ** 1.4 + .016 * v * u])
        q = sheet(w, self.n(4, 2), self.n(5, 3), .005, smooth=60)
        self.add(q, M('lacquer', .6, .3), brow or lace, 'head'); self.add(q.mirror(), M('lacquer', .6, .3), brow or lace, 'head')
    def crest(self, kind, c, c2=0x8a1a20):
        y0, rx, rz, cz, ht = self.kb; z = cz + rz + .024; y = y0 + .022; g = M('steel', .45, .95)
        def blade2(outline, dep, m=g, col=c, at=(0, 0, 0), tilt=-12): q = extrude(outline, dep, dep * .3); q.r(tilt).t(at[0], y + at[1], z + at[2]); self.add(q, m, col, 'head'); return q
        if kind in ('kuwagata', 'dragon'):
            for s in (-1, 1):
                L = 1.25 if kind == 'kuwagata' else 1.45; cl = [(.012, 0), (.050, .030), (.088, .085), (.098, .150), (.086, .205), (.098, .245)]; wd = [.017, .021, .026, .030, .034, .001]
                pts = [np.array(p) * L for p in cl]; l, r = [], []
                for i, p in enumerate(pts): t = unit(pts[min(i + 1, 5)] - pts[max(i - 1, 0)]); n = np.array([-t[1], t[0]]); l.append(p + n * wd[i] * .5 * L); r.append(p - n * wd[i] * .5 * L)
                o = [(s * p[0], p[1]) for p in l + r[::-1]]; blade2(o, .005)
            self.add(lathe([(0, 0), (.026, 0), (.024, .008), (.010, .012), (0, .012)], self.n(14, 8)).r(78).t(0, y + .004, z), g, c2, 'head')
        if kind == 'dragon':
            hd = [(0, .02, .012), (0, .05, .030), (0, .082, .040), (0, .100, .070), (0, .092, .100)]; q = smooth_path([np.array([p[0], y + p[1], z + p[2] - .010]) for p in hd], self.n(9, 5)); self.add(tube(q, [lerp(.024, .012, k / (len(q) - 1)) for k in range(len(q))], self.n(8, 5)), g, c, 'head')
            for s in (-1, 1): self.add(tube(smooth_path([np.array([s * .010, y + .100, z + .050]), np.array([s * .026, y + .135, z + .030]), np.array([s * .020, y + .165, z + .000])], 6), [.006, .005, .004, .003, .002, .001], 5), g, c, 'head'); self.add(ball(.0045, 6, 4).t(s * .012, y + .101, z + .070), M('plain', 1, 0, 2.5), 0x50ffb0, 'head')
        if kind == 'crescent':
            o = [(math.cos(a) * .098, math.sin(a) * .098 + .095) for a in np.linspace(-1.571 - 1.9, -1.571 + 1.9, 24)] + [(math.cos(a) * .080, math.sin(a) * .080 + .112) for a in np.linspace(-1.571 + 1.85, -1.571 - 1.85, 24)]; blade2(o, .006)
        if kind == 'disc': self.add(lathe([(0, 0), (.044, 0), (.047, .003), (.044, .007), (0, .009)], self.n(22, 12)).r(80).t(0, y + .045, z + .002), g, c, 'head')
        if kind == 'horns':
            for s in (-1, 1):
                a = np.array([s * rx * .72, y0 + ht * .42, cz + rz * .42]); q = smooth_path([a, a + (s * .070, .012, .012), a + (s * .125, .070, .030), a + (s * .125, .160, .052)], self.n(12, 6))
                self.add(tube(q, [lerp(.034, .002, (k / (len(q) - 1)) ** .85) for k in range(len(q))], self.n(11, 6)), M('rock', .55), c, 'head')
                if not self.low:
                    for k in (1, 3, 5): self.add(tube([q[k] + (np.array([math.cos(t), math.sin(t) * .5, math.sin(t)]) * .0) for t in (0, 1)], .001, 3), M('rock'), c, 'head') if False else None
                self.add(cyl(.040, .037, .020, self.n(12, 7)).to(a - (s * .008, 0, 0), a + (s * .05, .01, .008)), M('steel', .6, .8), 0x55504a, 'head')
        if kind == 'oni':
            for s in (-1, 1):
                a = np.array([s * rx * .50, y0 + ht * .50, cz + rz * .62]); q = smooth_path([a, a + (s * .018, .055, .040), a + (s * .046, .130, .040), a + (s * .040, .215, .000)], self.n(12, 6)); self.add(tube(q, [lerp(.022, .0015, (k / (len(q) - 1)) ** .8) for k in range(len(q))], self.n(10, 6)), M('steel', .5, .6), 0x1c1518, 'head')
            blade2([(0, .150), (.020, .070), (.058, .092), (.038, .036), (.046, .0), (0, -.010), (-.046, 0), (-.038, .036), (-.058, .092), (-.020, .070)], .007)
            self.add(ball(1, 10, 6).s(.011, .015, .006).t(0, y + .040, z + .006), M('plain', 1, 0, 2.6), 0xff2414, 'head')
    def mask(self, c, style='half', surf='lacquer', metal=.35, rough=.6, beard=None, teeth=0xd8c8a0, eye=None):
        """Face armour shaped from the wearer's own face."""
        b, h = self.b, self.h; ey = b.eyeV[:, 1].mean(); ez = h['front']; full = style in ('oni', 'porcelain', 'tusks')
        chin = h['y'] - .012; top = ey - .016 if not full else ey + .070
        ex = abs(b.eyeV[:, 0]).mean()
        def inside(p):
            a = abs(math.atan2(p[0], p[2] - h['cz'] + .02))
            if a > 1.15 or p[1] < chin or p[1] > top: return False
            return not (full and ((abs(p[0]) - ex) / .024) ** 2 + ((p[1] - ey) / .0125) ** 2 < 1)
        fs = b.region(['head', 'neck'], .4, inside)
        q = b.piece(fs, lambda p, n: .010, 700 if not self.low else 200, smooth=60)
        if style == 'porcelain':  # Calm and featureless.
            def smoothf(x, y, z): r = h['front'] - h['cz'] + .012; t = (y - (ey - .01)) / .105; e = math.sqrt(max(.02, 1 - (x / (h['w'] + .012)) ** 2)) * math.sqrt(max(.05, 1 - t * t * .75)); return (x, y, lerp(z, h['cz'] + r * e, .8))
            q.warp(smoothf)
        self.add(q, M(surf, rough, metal), c, 'head')
        my, mz = h['y'] + (ey - h['y']) * .36, ez
        if style in ('half', 'oni', 'tusks'):
            nz = [(0, ey - .012, ez - .006), (0, ey - .036, ez + .020), (0, ey - .052, ez + .012)]
            if style != 'half' or True: self.add(tube(smooth_path([np.array(p) for p in nz], 6), [.007, .010, .014, .017, .015, .008], self.n(8, 5)), M(surf, rough, metal), c, 'head')
            for s in (-1, 1): self.add(tube(smooth_path([np.array([s * .012, ey - .050, ez + .008]), np.array([s * .036, ey - .066, ez - .010]), np.array([s * .046, ey - .096, ez - .024])], 6), [.004, .006, .0065, .006, .005, .002], self.n(6, 4)), M(surf, rough, metal), c, 'head')
            mo = [np.array([x * .032, ey - .080 - .010 * (1 - x * x), ez + .000 - .020 * x * x]) for x in np.linspace(-1, 1, 9)]; self.add(tube(mo, .0055, 5), M('lacquer', .5), 0x3a0a0c, 'head')
            if teeth is not None and not self.low:
                for i in range(6): x = (i - 2.5) / 3.2; self.add(box(.0065, .010, .004, .001).t(x * .034, ey - .074 - .008 * (1 - x * x), ez + .004 - .020 * x * x), M('steel', .5, .5), teeth, 'head')
            for s in (-1, 1):
                if style in ('oni', 'tusks'):
                    k = 1.0 if style == 'tusks' else .8; self.add(tube(smooth_path([np.array([s * .030, ey - .090, ez + .000]), np.array([s * .036, ey - .078, ez + .020 * k]), np.array([s * .038, ey - .048 * 1.0, ez + .018 * k])], 6), [.0065 * k, .0065 * k, .0055 * k, .004 * k, .0025, .0008], self.n(7, 5)), M('rock', .4), 0xd8cdb0, 'head')
        if style in ('oni', 'tusks'):
            for s in (-1, 1): self.add(tube(smooth_path([np.array([s * .008, ey + .012, ez + .004]), np.array([s * .030, ey + .026, ez + .000]), np.array([s * .058, ey + .044, ez - .030])], 7), [.007, .010, .0115, .011, .009, .006, .002], self.n(7, 5)), M(surf, rough, metal), c, 'head')
        if eye is not None:
            for s in (-1, 1): self.add(ball(1, self.n(10, 6), self.n(6, 4)).s(.0165, .0072, .007).r(0, s * 18, s * 10).t(s * ex, ey, ez - .024 if style != 'porcelain' else ez - .010), M('plain', 1, 0, 3.2), eye, 'head')
        if beard is not None:
            for s in (-1, 1):
                for i in range(4 if not self.low else 2):
                    q = smooth_path([np.array([s * .006, ey - .062, ez + .014]), np.array([s * (.030 + .006 * i), ey - .066 - .006 * i, ez + .012]), np.array([s * (.056 + .004 * i), ey - .100 - .016 * i, ez - .012])], self.n(7, 4)); self.lock(q, [.0062 * math.sin(math.pi * (.2 + .8 * k / (len(q) - 1))) + .0006 for k in range(len(q))], beard)
            for i in range(5 if not self.low else 2): x = (i - 2) * .010; self.lock(smooth_path([np.array([x, chin + .012, ez - .012]), np.array([x * 1.2, chin - .02, ez - .004]), np.array([x * .8, chin - .065, ez - .014])], 6), [.006, .0075, .007, .005, .003, .0008], beard)
    def hood(self, c, slit=True, tail=0x4a2a5e):
        b, h = self.b, self.h; ey = b.eyeV[:, 1].mean()
        fs = b.region(['head', 'neck'], .5, lambda p: not (slit and p[2] > h['cz'] + .005 and ey - .024 < p[1] < ey + .026 and abs(p[0]) < h['w'] * .90) and p[1] > 1.52 and not (abs(p[0]) > h['w'] * 1.02))
        def off(p, n): return .011 + .006 * vnoise(p * 17, 3) + .010 * ss(1.62, 1.54, p[1])
        self.add(b.piece(fs, off, 1000 if not self.low else 260), M('cloth', .97), c, lambda p: dict(zip([x[0] for x in BONES], b.weights_at(p))))
        n = self.n(26, 12)
        for y, w in ((ey - .034, .010), (ey + .034, .010)):
            self.rim([np.array([math.sin(a) * (h['w'] + .012), y + .006 * math.cos(a) * (1 if y > ey else -1), (h['front'] + h['back']) / 2 + math.cos(a) * ((h['front'] - h['back']) / 2 + .006)]) for a in np.linspace(-math.pi, math.pi, n)], w * .7, M('cloth', .97), c, 'head', 6)
        # Cowl around the neck.
        for i, (y, r) in enumerate(((1.545, .098), (1.565, .086))): self.rim([np.array([math.sin(a) * r * 1.08, y + .008 * math.sin(a * 3 + i), math.cos(a) * r - .005]) for a in np.linspace(-math.pi, math.pi, n)], .024, M('cloth', .97), c, w_neck, 8)
    def jingasa(self, c, mon=0xd8cfc0, trim=0xb08d3a):
        h = self.h; y = h['y'] + (h['top'] - h['y']) * .70; cz = (h['front'] + h['back']) / 2
        self.add(lathe([(.245, 0), (.238, .010), (.170, .046), (.095, .096), (.035, .126), (0, .131)], self.n(36, 14), 60).t(0, y, cz), M('lacquer', .65, .15), c, 'head')
        self.add(lathe([(0, .110), (.090, .080), (.232, .003), (.245, 0)][::-1], self.n(24, 10), 60).s(1, 1, 1).t(0, y - .002, cz) if False else flipp(lathe([(.245, 0), (.10, .072), (0, .105)], self.n(24, 10), 60)).t(0, y, cz), M('leather', 1), 0x4a1a14, 'head')
        self.rim([np.array([math.sin(a) * .245, y + .002, cz + math.cos(a) * .245]) for a in np.linspace(-math.pi, math.pi, self.n(36, 14))], .005, M('steel', .6, .7), trim, 'head')
        self.add(lathe([(.016, 0), (.012, .010), (0, .016)], self.n(10, 6)).t(0, y + .128, cz), M('steel', .5, .9), trim, 'head')
        for k in range(3): a = k * 2.094; q = lathe([(0, 0), (.017, 0), (.015, .003), (0, .004)], self.n(12, 7)); q.r(62).t(math.sin(0) * .13, y + .074, 0); q.v[:, 2] += .125; q.v[:, 0] += (k - 1) * .0; self.add(q.t((k - 1) * .034 * 0, 0, cz), M('plain', .6), mon, 'head') if k == 0 else None
        for s in (-1, 1): self.rim(smooth_path([np.array([s * .088, y + .02, cz + .01]), np.array([s * .080, h['y'] + .04, cz + .02]), np.array([0, h['y'] - .022, h['front'] - .030])], 8), .004, M('rope', 1), 0x8e1b24, 'head', 5)
    def scarf(self, c, tails=(.80, .66), w=.085):
        n = self.n(28, 14)
        for i, (y, r, t) in enumerate(((1.530, .108, .027), (1.557, .092, .025))): self.rim([np.array([math.sin(a) * r * 1.12, y + .012 * math.cos(a) * (-1 if i == 0 else .4) + .006 * math.sin(a * 4 + i), math.cos(a) * r - .004]) for a in np.linspace(-math.pi, math.pi, n)], t, M('cloth', .97), c, w_neck, 9)
        for s, L in zip((1, -1), tails):
            def f(u, v): t = 1 - v; x = s * (.045 + .045 * t) + (u - .5) * w * (1 + .35 * t); return np.array([x, 1.535 - L * t, -.125 - .045 * math.sin(t * 2.2) - .010 * math.sin(u * 9 + t * 5 + s) - .02 * t])
            self.cloth_sheet(f, 5, 14, c, w_cape)
    def cloth_sheet(self, f, nu, nv, c, w, surf='cloth', inner=None, torn=0., trim=None):
        nu, nv = self.n(nu), self.n(nv, 5)
        def g(u, v):
            q = np.array(f(u, v))
            if torn and v < .5 / nv: q[1] += torn * max(0, .35 + vnoise((u * 9, 3, 1), 7) * 1.4)
            return q
        a = sheet(lambda u, v: g(1 - u, v), nu, nv, smooth=75)  # Outside faces backward.
        self.add(a, M(surf, .95), c, w)
        self.add(back(a, .003), M(surf, 1), inner if inner is not None else mixc(hexc(c), (0, 0, 0), .4), w)
        if trim is not None: self.rim([g(u, 0) for u in np.linspace(0, 1, nu + 1)], .006, M('brocade', .8, .3), trim, w, 5)
    def cape(self, c, w0=.30, w1=.60, L=1.05, folds=5, depth=.030, torn=0., trim=None, inner=None, y0=1.515, collar=True, surf='cloth'):
        def f(u, v):
            t = 1 - v; a = (u - .5) * 2; wd = lerp(w0, w1, t ** .8) * .5; x = a * wd
            return np.array([x, y0 - L * t + .02 * (1 - a * a) * v, -.155 + .06 * a * a * (1 - .55 * t) - .05 * t - depth * (.25 + t) * math.sin(u * folds * 6.283 + .6)])
        self.cloth_sheet(f, folds * 5, 14, c, w_cape, surf, inner, torn, trim)
        if collar: self.rim([f(u, 1) + (0, .004, .004) for u in np.linspace(0, 1, self.n(14, 7))], .015, M(surf, .9), c, w_cape, 7)
    def fur(self, c, n=46, r=.165):
        """A thick fur collar."""
        R = self.r
        for i in range(n if not self.low else n // 3):
            a = math.pi + lerp(-2.2, 2.2, R.random()); k = R.random(); p = np.array([math.sin(a) * r * (1.05 + .25 * k), 1.545 - .035 * k + R.uniform(-.012, .012), math.cos(a) * r * (.72 + .28 * k) - .010]); o = unit(p * (1, 0, 1)); l = R.uniform(.055, .095)
            self.lock([p, p + o * l * .5 + (0, .012, 0), p + o * l + (R.uniform(-.02, .02), -.035, 0)], [.020 if not self.low else .034, .015, .001], c, 'chest', 5, .7, .9)
    def bodyfur(self): pass

    # -------------------------------------------------------------- details that single characters use
    def bandage(self, bone, y0, y1, left=True):
        n = 5 if not self.low else 3
        for i in range(n):
            y = lerp(y0, y1, i / (n - 1)); f = lambda u, v: self.around(bone, y + (v - .5) * .036 + .010 * math.sin((u + i * .37) * 6.283), (u - .5) * 6.283, .031 + .003 * (i % 2))
            q = sheet(f, self.n(14, 7), 1, smooth=70); self.add(q if left else q.mirror(), M('cloth', 1), 0xcabfa4, w_arm, .12)
    def scars(self, cuts):
        """Bright gashes in the lacquer. (angle on the torso, height, length, tilt)"""
        for a, y, l, t in cuts:
            p = [self.ell(y + math.sin(t * D) * l * k, a + math.cos(t * D) * l * k / .17, .056) for k in (-.5, -.2, .1, .5)]; self.add(tube(p, [.0008, .0042, .0036, .0006], 5), M('steel', .8, .7), 0x9a948c, w_torso)
    def skirt(self, c, L, torn=0.):
        f = lambda u, v: (lambda y, a: (lambda q: np.array([q[0], y, q[2]]))(self.ell(.95, a, .020 + .10 * (1 - v) * L / .3 + .010 * math.sin(a * 8) * (1 - v))))(.985 - L * (1 - v) + torn * (1 - v) * vnoise((u * 14, 0, 0), 5), (u - .5) * 5.9 + math.pi)
        g = sheet(f, self.n(40, 16), self.n(6, 3), smooth=70); self.add(g, M('cloth', .97), c, w_skirt(.75)); self.add(back(g), M('cloth', 1), mixc(hexc(c), (0, 0, 0), .5), w_skirt(.75))
    def gown(self, c):
        """A woman's kimono down to the ankles."""
        def f(u, v):
            y = lerp(.09, 1.0, v); a = (u - .5) * 6.283; q = self.ell(max(y, .93), a, .018); k = lerp(1.08, 1.0, ss(.1, .9, y)) * (1 - .10 * math.sin(math.pi * min(1, v * 1.1))); r = np.array([q[0] * k, y, q[2] * k]); return r + unit(q * (1, 0, 1)) * (self.folds(r, .02, 6) + .006 * math.sin(a * 9) * (1 - v))
        self.add(sheet(f, self.n(40, 16), self.n(16, 8), smooth=70), M('brocade', .97), c, w_leg); self.add(flipp(sheet(lambda u, v: f(u, v * .2) * (.98, 1, .98), self.n(24, 12), 1)), M('cloth', 1), 0x4a2a30, w_leg)
        self.band([f(.5 + .06 * k, 1 - k) * (1, 1, 1) + (0, 0, .006) for k in np.linspace(.02, 1, self.n(12, 6))], .03, .004, M('cloth', .95), 0xd8cfc0, w_leg, (0, 0, 1))
    def straps(self, c):
        for s in (-1, 1):
            q = [self.ell(lerp(1.02, 1.42, t), s * lerp(-.62, .55, t), .030 + .003 * s) for t in np.linspace(0, 1, self.n(12, 6))]; self.band(q, .036, .008, M('leather', .95), c, w_torso)
            q = [self.ell(lerp(1.02, 1.42, t), math.pi + s * lerp(-.62, .55, t), .030 + .003 * s) for t in np.linspace(0, 1, self.n(12, 6))]; self.band(q, .036, .008, M('leather', .95), c, w_torso)
    def pouches(self, c):
        for a in (-.75, .55, 2.4):
            p = self.ell(.955, a, .052); q = box(.062, .070, .036, .010).r(0, a / D, 0).t(*p); self.add(q, M('leather', .9), c, 'hips'); q = box(.066, .026, .040, .008).r(0, a / D, 0).t(*(p + (0, .026, 0) + unit(p * (1, 0, 1)) * .002)); self.add(q, M('leather', .8), mixc(hexc(c), (0, 0, 0), .3), 'hips')
    def backsword(self, c, cord):
        a, b = np.array([-.17, 1.50, -.155]), np.array([.15, 1.02, -.165]); self.add(tube([a, b], .017, self.n(8, 5)), M('lacquer', .6), c, 'chest')
        self.add(tube([lerp(a, b, .08), lerp(a, b, .13)], .020, self.n(8, 5)), M('rope', .9), cord, 'chest')
    def mawashi(self, c, c2):
        """The wrestler's belt, wound in thick folds, with strands in front."""
        for i in range(4): self.rim([self.ell(.885 + i * .036, a, .020 - .004 * abs(i - 1.5)) for a in np.linspace(-math.pi, math.pi, self.n(40, 18))], .024, M('brocade', .9), c, w_torso if i > 1 else 'hips', 8)
        y0 = .99
        q = sheet(lambda u, v: self.ell(max(.86, .70 + .29 * v), (u - .5) * .62, .052) * (1, 0, 1) + (0, .70 + .29 * v, .010 * math.sin(u * 9)), self.n(8, 4), self.n(6, 3), .012, smooth=60); self.add(q, M('brocade', .9), c2, w_skirt(.4))
        for i in range(11 if not self.low else 6):
            a = lerp(-.95, .95, i / ((11 if not self.low else 6) - 1)); p = self.ell(.88, a, .050); self.add(tube([p, p + (0, -.10, .012), p + (0, -.20, .006)], [.0055, .0055, .0075], 5), M('rope', .9), 0xb98ad0 if i % 2 else 0x5a2a6e, w_skirt(.5))
        p = self.ell(.93, math.pi, .040); self.add(ball(1, self.n(12, 7), self.n(8, 5)).s(.055, .060, .040).t(*p), M('brocade', .9), c, 'hips')
    def rope(self, c):
        """The champion's rope with paper streamers."""
        n = self.n(46, 20)
        for k in range(3 if not self.low else 1):
            q = []
            for a in np.linspace(-math.pi, math.pi, n): p = self.ell(1.035, a, .040); o = unit(p * (1, 0, 1)); th = a * 11 + k * 2.094; q.append(p + (o * math.cos(th) + np.array([0, math.sin(th), 0])) * (.013 if not self.low else 0))
            self.add(tube(q, .0165 if not self.low else .028, self.n(7, 5)), M('rope', 1), c, w_torso)
        for a in (-.75, -.25, .25, .75):
            p = self.ell(1.02, a, .066); o = unit(p * (1, 0, 1)); sd = np.cross((0, 1, 0), o); v = []
            for i in range(5): v += [p + sd * (-.020 + .022 * (i % 2)) + (0, -.046 * i, 0), p + sd * (.018 + .022 * (i % 2)) + (0, -.046 * i, 0)]
            f = [(2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1) for i in range(4)]; g = K.Part([x + o * .002 for x in v], f, [[(0, 0), (0, .05), (.05, .05), (.05, 0)]] * 4, 20); self.add(g, M('washi', 1), 0xf0ece0, w_skirt(.4)); self.add(back(g), M('washi', 1), 0xf0ece0, w_skirt(.4))
    def facepaint(self, c):
        ey, ex = self.b.eyeV[:, 1].mean(), abs(self.b.eyeV[:, 0]).mean(); z = self.h['front'] + .012
        for s in (-1, 1): self.add(tube(smooth_path([np.array([s * ex, ey - .012, z - .008]), np.array([s * ex * 1.02, ey - .040, z - .010]), np.array([s * ex * .95, ey - .072, z - .014])], 7), [.0045, .0042, .0036, .003, .0024, .0016, .0005], 5), M('plain', .5), c, 'head')
        self.add(ball(1, 8, 5).s(.010, .005, .004).t(0, ey - .066, z - .002), M('plain', .4), c, 'head')
        self.add(ball(1, 8, 5).s(.006, .006, .003).t(0, ey + .036, z - .002), M('plain', .4), c, 'head')
    def glare(self, c):
        for s in (-1, 1):
            e = self.b.eyeV[np.sign(self.b.eyeV[:, 0]) == s]; m = e.mean(0); self.add(ball(1, self.n(9, 6), self.n(6, 4)).s(.0125, .0115, .0115).t(*m), M('plain', 1, 0, 2.8), c, 'head')
    def rivets(self, c):
        if self.low: return
        for y in (1.10, 1.24):
            for a in np.linspace(-1.2, 1.2, 9): self.add(ball(.009, 7, 4, lo=.0).t(*self.ell(y, a, .068)), M('steel', .7, .9), c, w_torso)
    def scales(self, c, gold):
        """A dragon in relief across the breastplate."""
        q = smooth_path([self.ell(1.06, -.75, .064), self.ell(1.13, -.25, .070), self.ell(1.12, .35, .070), self.ell(1.22, .55, .068), self.ell(1.29, .05, .068), self.ell(1.36, -.30, .062), self.ell(1.41, -.05, .062)], self.n(34, 14)); m = len(q) - 1
        self.add(tube(q, [.004 + .013 * math.sin(math.pi * min(1, .12 + .88 * k / m)) ** .7 for k in range(m + 1)], self.n(8, 5)), M('steel', .55, .95), gold, w_torso)
        if self.low: return
        for k in range(2, m - 2, 2): o = unit(q[k] * (1, 0, 1)); self.add(lathe([(.009, 0), (.005, .010), (0, .024)], 5, 25).to(q[k] + o * .010, q[k] + o * .1 + (0, .05, 0)), M('steel', .55, .95), gold, w_torso)
        h = q[-1]; o = unit(h * (1, 0, 1)); self.add(ball(1, 9, 6).s(.020, .015, .024).t(*(h + o * .008)), M('steel', .55, .95), gold, w_torso)
        for s in (-1, 1): self.add(tube(smooth_path([h + (s * .010, .008, .004), h + (s * .030, .026, .004), h + (s * .034, .050, -.004)], 6), [.005, .005, .004, .003, .002, .0008], 5), M('steel', .55, .95), gold, w_torso); self.add(ball(.0045, 6, 4).t(*(h + (s * .010, .006, .026))), M('plain', 1, 0, 2.6), 0x50ffb0, w_torso)
    def claws(self, c):
        for i, (u, l) in enumerate(((.5, .16), (.24, .125), (.76, .125))):
            p = self.sode_pt(u, 1.542, .006); q = smooth_path([p - (.03, .01, 0), p + (l * .45, .055, (.5 - u) * .08), p + (l * .95, .15, (.5 - u) * .16)], self.n(8, 5)); m = len(q) - 1; self.both(tube(q, [lerp(.024, .0012, (k / m) ** .8) for k in range(m + 1)], self.n(9, 5)), M('steel', .5, .9), c, w_sode)
    def seams(self, c):
        """Embers under the lacquer, brighter in the second phase of the fight."""
        for pts in (((0, 1.03), (.03, 1.12), (-.04, 1.20), (.02, 1.30), (0, 1.40)), ((.0, 1.30), (.28, 1.345), (.55, 1.375), (.80, 1.36)), ((0, 1.30), (-.28, 1.345), (-.55, 1.375), (-.80, 1.36)), ((.02, 1.13), (.35, 1.10), (.62, 1.15)), ((-.02, 1.18), (-.38, 1.15), (-.66, 1.20)), ((3.14, 1.06), (3.05, 1.18), (3.22, 1.30), (3.14, 1.42))):
            q = smooth_path([self.ell(y, a, .062) for a, y in pts], self.n(12, 6)); m = len(q) - 1; self.add(tube(q, [.0052 * (1 - .65 * k / m) for k in range(m + 1)], 5), M('plain', 1, 0, 2.0), c, w_torso)
    def strawhat(self):
        h = self.h; self.add(lathe([(.25, 0), (.16, .050), (.07, .098), (0, .120)], self.n(30, 14), 60).t(0, h['y'] + (h['top'] - h['y']) * .66, h['cz']), M('thatch', 1), 0xb59a5e, 'head'); self.add(flipp(lathe([(.25, 0), (.10, .070), (0, .105)], self.n(24, 12), 60)).t(0, h['y'] + (h['top'] - h['y']) * .66, h['cz']), M('thatch', 1), 0x7a6540, 'head')

    # -------------------------------------------------------------- weapons and gear
    def sword(self, L=.78, w=.034, curve=.05, bone='weapon', guard=0xb08d3a, wrap=0x8a1a24, blade=0xd4dae0, grip=.27, glow=None, round_=True, dark=None):
        J = self.J[bone]; at = lambda q: q.t(J[0], J[1], J[2]); z0 = .19; g = lambda t: curve * t * t
        a, b = .02 - grip / 2, .02 + grip / 2
        self.add(at(tube([(0, 0, lerp(a, b, t)) for t in np.linspace(0, 1, self.n(9, 4))], [.0165 + .0025 * abs(2 * t - 1) for t in np.linspace(0, 1, self.n(9, 4))], self.n(10, 6), flat=1.0).s(.82, 1.12, 1)), M('leather', 1), mixc(hexc(wrap), (.7, .65, .55), .35), bone)
        if not self.low:
            N = 28; turns = grip / .27 * 5
            for s in (-1, 1):
                pts = [(math.cos(t * turns * 6.283 * s + s) * .0158, math.sin(t * turns * 6.283 * s + s) * .0212, lerp(a + .012, b - .004, t)) for t in np.linspace(0, 1, N)]; self.add(at(tube(pts, .0048, 3, flat=.7)), M('cloth', .9), wrap, bone)
        self.add(at(tube([(0, 0, a - .012), (0, 0, a - .004), (0, 0, a + .014)], [.013, .0195, .0185], self.n(10, 6)).s(.85, 1.12, 1)), M('steel', .5, .9), guard, bone)
        t_ = lathe([(0, 0), (.040, 0), (.0425, .0025), (.0425, .0055), (.040, .008), (0, .008)], self.n(24, 8), 50); t_.r(90).t(0, 0, .160)
        if not round_: t_.s(1.0, 1.0, 1); t_.v[:, :2] = np.sign(t_.v[:, :2]) * np.minimum(abs(t_.v[:, :2]), .031)
        self.add(at(t_), M('steel', .7, .9), dark or guard, bone); self.add(at(box(.017, .032, .026, .003).t(0, .001, .181)), M('steel', .4, .95), guard, bone)
        n = self.n(16, 7); secs = []; th = .0036 + w * .035
        for i in range(n + 1):
            t = i / n; tp = ss(.90, 1, t); W = w * (1 - .16 * t); e = -W * .55 + tp * W * .98; secs.append((z0 + L * (t if t < 1 else 1), W * .45 + g(t), W * .10 + g(t) + tp * W * .18, lerp(-W * .22, W * .20, tp) + g(t), e + g(t), th * (1 - .35 * t) * (1 - .8 * ss(.94, 1, t))))
        def strip(ya, xa, yb, xb, mat, col, s):
            v, f, uv = [], [], []
            for i, q in enumerate(secs): v += [(s * xa * q[5], q[ya], q[0]), (s * xb * q[5], q[yb], q[0])]
            for i in range(n): k = i * 2; f.append((k, k + 1, k + 3, k + 2) if s < 0 else (k, k + 2, k + 3, k + 1)); uv.append([(v[j][2], v[j][1]) for j in f[-1]])
            self.add(at(K.Part(v, f, uv, 25)), mat, col, bone, 0)
        for s in (-1, 1):
            strip(1, .55, 2, 1., M('steel', .55, 1), mixc(hexc(blade), (0, 0, 0), .35), s); strip(2, 1., 3, .8, M('steel', .42, 1), blade, s); strip(3, .8, 4, 0., M('steel', .75, .8), mixc(hexc(blade), (1, 1, 1), .5), s)
        v = [p for q in secs for p in ((-.55 * q[5], q[1], q[0]), (.55 * q[5], q[1], q[0]))]; f = [(i * 2, i * 2 + 2, i * 2 + 3, i * 2 + 1) for i in range(n)]; self.add(at(K.Part(v, f, [[(v[j][0], v[j][2]) for j in x] for x in f], 25)), M('steel', .55, 1), mixc(hexc(blade), (0, 0, 0), .4), bone, 0)
        if glow is not None:
            for s in (-1, 1): secs2 = secs; strip(3, .86, 4, .15, M('plain', 1, 0, 1.7), glow, s)
    def saya(self, c=0x111013, cord=0x8e1b24, L=.80, trim=0xb08d3a, y=.985):
        a = np.array([self.ell(.97, 1.35, .058)[0], y + .030, .175]); b = a + unit(np.array([.10, -.36, -.93])) * L; m = lerp(a, b, .5) + (0, -.030, 0); q = smooth_path([a, m, b], self.n(14, 6)); w = lambda p: {'hips': 1.}
        self.add(tube(q, .0165, self.n(9, 6)).s(1, 1, 1), M('lacquer', .45), c, w)
        self.add(tube([a + unit(a - b) * .004, lerp(a, b, .03)], .0185, self.n(9, 6)), M('steel', .5, .9), trim, w); self.add(tube([lerp(q[-2], q[-1], .4), q[-1], q[-1] + unit(q[-1] - q[-2]) * .008], [.0180, .0180, .010], self.n(9, 6)), M('steel', .5, .9), trim, w)
        for t in (.17, .20, .23): self.add(tube([lerp(a, b, t) + (0, -.012 - .006, 0), lerp(a, b, t + .010) + (0, -.012 - .006, 0)], .0205, self.n(9, 6)), M('rope', .9), cord, w)
        p = lerp(a, b, .2) + (.018, -.02, 0); self.rim(smooth_path([p, p + (.022, -.09, -.02), p + (.012, -.06, -.10), p + (.0, -.005, -.13)], self.n(10, 5)), .006, M('rope', .9), cord, w)
    def kanabo(self, c=0x3a3632):
        J = self.J['weapon']; at = lambda q: q.t(J[0], J[1], J[2])
        self.add(at(tube([(0, 0, -.17), (0, 0, .17)], .019, self.n(10, 6))), M('leather', 1), 0x3a2418, 'weapon'); self.add(at(ball(.034, self.n(12, 7), self.n(8, 4)).t(0, 0, -.185)), M('iron', .8, .8), 0x55504a, 'weapon')
        for i in range(7 if not self.low else 0): self.add(at(tube([(math.cos(k) * .0205, math.sin(k) * .0205, -.14 + i * .045 + k * .003) for k in np.linspace(0, 6.283, 10)], .005, 4)), M('rope', .9), 0x5a2a24, 'weapon')
        z = [.17, .185, .21, .55, 1.0, 1.035, 1.045]; r = [.026, .038, .040, .060, .080, .074, .0]; self.add(at(tube([(0, 0, q) for q in z], r, 8, cap=False, smooth=30)), M('iron', .85, .75), c, 'weapon')
        for q in (.24, .98): self.add(at(tube([(0, 0, q - .014), (0, 0, q + .014)], np.interp(q, z, r) + .006, 8, smooth=30)), M('steel', .8, .85), 0x6a655e, 'weapon')
        for i in range(5 if not self.low else 4):
            for k in range(8 if not self.low else 5):
                a = (k + .5 * (i % 2)) / (8 if not self.low else 5) * 6.283; q = .33 + i * .135; R = np.interp(q, z, r) - .003; o = np.array([math.cos(a), math.sin(a), 0]); self.add(at(lathe([(.017, 0), (.014, .010), (0, .034)], self.n(6, 4), 25).to(o * R + (0, 0, q), o * (R + .1) + (0, 0, q))), M('steel', .7, .9), 0x9a958c, 'weapon')
    def zanbato(self, c=0x8a8f96):
        J = self.J['weapon']; at = lambda q: q.t(J[0], J[1], J[2])
        self.add(at(tube([(0, 0, -.29), (0, 0, .21)], .025, self.n(10, 6)).s(.85, 1.1, 1)), M('leather', 1), 0x2a1c14, 'weapon')
        for i in range(11 if not self.low else 0): self.add(at(tube([(math.cos(k) * .0225, math.sin(k) * .0290, -.27 + i * .042 + k * .0035) for k in np.linspace(0, 6.283, 10)], .006, 4)), M('rope', .9), 0x6b4a2c, 'weapon')
        self.add(at(ball(.038, self.n(12, 7), self.n(8, 4)).s(.8, 1, 1).t(0, 0, -.31)), M('iron', .8, .8), 0x55504a, 'weapon'); self.add(at(box(.060, .215, .040, .010).t(0, 0, .23)), M('iron', .8, .8), 0x3e3a36, 'weapon')
        for s in (-1, 1): self.add(at(ball(.026, 8, 6).t(0, s * .112, .23)), M('iron', .8, .8), 0x3e3a36, 'weapon')
        o = [(.25, .055), (.33, .080), (1.62, .085), (1.76, .030), (1.70, -.060), (1.45, -.150), (.60, -.150), (.45, -.120), (.33, -.095), (.25, -.055)]
        q = extrude(o, .020, .005, 25); q.v = np.stack([q.v[:, 2], q.v[:, 1], q.v[:, 0]], 1); q.f = [f[::-1] for f in q.f]; q.uv = [u[::-1] for u in q.uv]; self.add(at(q), M('iron', .6, .95), c, 'weapon')
        e = [(1.76, .030), (1.70, -.060), (1.45, -.150), (.60, -.150), (.60, -.112), (1.43, -.112), (1.66, -.040), (1.735, .030)]; q = extrude(e, .0235, .009, 25); q.v = np.stack([q.v[:, 2], q.v[:, 1], q.v[:, 0]], 1); q.f = [f[::-1] for f in q.f]; q.uv = [u[::-1] for u in q.uv]; self.add(at(q), M('steel', .55, 1), 0xd8d8d4, 'weapon')
        for z in (.42, .56, .70): self.add(at(cyl(.013, .013, .030, self.n(8, 5)).r(0, 0, 90).t(.015, .035, z)), M('steel', .6, .9), 0x9a7a48, 'weapon')
        if not self.low:
            for z in np.linspace(.85, 1.5, 6): self.add(at(cyl(.007, .007, .026, 7).r(0, 0, 90).t(.013, .058, z)), M('steel', .6, .9), 0x5a5650, 'weapon')
    def naginata(self, pole=0x2c1a12, trim=0xc9a447, blade=0xd4dae0, glow=None):
        J = self.J['weapon']; at = lambda q: q.t(J[0], J[1], J[2])
        self.add(at(tube([(0, 0, z) for z in np.linspace(-.70, 1.14, self.n(6, 3))], .0175, self.n(10, 6))), M('lacquer', .5), pole, 'weapon')
        for i in range(7): self.add(at(tube([(0, 0, -.52 + i * .25), (0, 0, -.50 + i * .25)], .0205, self.n(10, 6))), M('steel', .5, .95), trim, 'weapon')
        self.add(at(tube([(0, 0, -.78), (0, 0, -.72), (0, 0, -.69)], [.003, .020, .022], self.n(9, 6))), M('steel', .5, .95), trim, 'weapon')
        hd = [(0, 0, 1.08), (0, .012, 1.13), (0, .018, 1.19), (0, .006, 1.25)]; self.add(at(tube([np.array(p) for p in hd], [.026, .036, .033, .018], self.n(10, 6)).s(.9, 1, 1)), M('steel', .55, .95), trim, 'weapon')
        for s in (-1, 1): self.add(at(tube(smooth_path([np.array([s * .020, .036, 1.16]), np.array([s * .038, .066, 1.10]), np.array([s * .034, .100, 1.02])], 6), [.008, .0075, .006, .005, .003, .001], 5)), M('steel', .55, .95), trim, 'weapon'); self.add(at(ball(.006, 6, 4).t(s * .024, .030, 1.205)), M('plain', 1, 0, 2.6), glow or 0x50ffb0, 'weapon')
        o = []; n = self.n(12, 6)
        for t in np.linspace(0, 1, n): o.append((1.20 + .62 * t, .030 * (1 + .5 * t) + .125 * t * t * (1 - .1 * t)))
        for t in np.linspace(.97, 0, n): o.append((1.20 + .60 * t, -.030 - .016 * math.sin(math.pi * t) + .150 * t ** 2.2))
        q = extrude(o, .012, .0045, 25); q.v = np.stack([q.v[:, 2], q.v[:, 1], q.v[:, 0]], 1); q.f = [f[::-1] for f in q.f]; q.uv = [u[::-1] for u in q.uv]; self.add(at(q), M('steel', .5, 1), blade, 'weapon')
        if glow is not None: self.add(at(tube([(0, -.030 - .016 * math.sin(math.pi * t) + .150 * t ** 2.2, 1.20 + .60 * t) for t in np.linspace(.04, .96, n)], .0042, 5)), M('plain', 1, 0, 1.8), glow, 'weapon')
    def kunai(self, bone='offhand'):
        J = self.J[bone]; self.add(extrude([(0, .17), (.013, .10), (.007, .06), (-.007, .06), (-.013, .10)], .007, .003, 20).r(90).t(J[0], J[1], J[2]), M('steel', .7, .95), 0x8a9098, bone); self.add(tube([(J[0], J[1], J[2] - .05), (J[0], J[1], J[2] + .07)], .007, 6), M('rope', .9), 0x2c2e3c, bone)
    def sashimono(self, flag, mon, pole=0x3a2a1e):
        self.add(tube([(0, 1.08, -.165), (0, 2.16, -.200)], .011, self.n(7, 5)), M('stalk' if False else 'lacquer', .8), pole, 'chest'); self.add(tube([(-.012, 2.145, -.200), (.205, 2.145, -.200)], .0075, self.n(6, 4)), M('lacquer', .8), pole, 'chest'); self.add(box(.05, .10, .03, .008).t(0, 1.24, -.165), M('leather', 1), 0x2a2018, 'chest')
        f = lambda u, v: np.array([.010 + .19 * u, 1.72 + .425 * v, -.200 - .012 * math.sin(u * 5 + v * 3) * (1 - v * .4)])
        a = sheet(lambda u, v: f(1 - u, v), self.n(6, 3), self.n(8, 4), smooth=75); self.add(a, M('cloth', .95), flag, 'chest'); self.add(back(a, .003), M('cloth', .95), flag, 'chest')
        for s in (-1, 1):
            q = lathe([(0, 0), (.052, 0)], self.n(20, 10), 80); q.r(90 * s).t(.105, 1.955, -.206 - .010 + (s < 0) * -.004 + (s > 0) * .022); self.add(flipp(q) if False else q, M('cloth', .95), mon, 'chest'); self.add(flipp(q), M('cloth', .95), mon, 'chest')


def w_neck_torso(p):
    t = ss(1.50, 1.58, p[1]) * .6; w = w_torso(p); w = {k: v * (1 - t) for k, v in w.items()}; w['neck'] = t; return w
def flipp(p): p = p.copy(); p.f = [f[::-1] for f in p.f]; p.uv = [u[::-1] for u in p.uv]; return p
def back(p, gap=.0025):
    q = flipp(p); q.v = q.v + K.vert_normals(q) * gap; return q
def smooth_path(pts, n):
    """Catmull-Rom curve through the points."""
    Q = [np.array(p, float) for p in pts]; Q = [2 * Q[0] - Q[1]] + Q + [2 * Q[-1] - Q[-2]]; m = len(Q) - 3; out = []
    for k in range(n):
        x = k / (n - 1) * m; i = min(int(x), m - 1); t = x - i; a, b, c, d = Q[i:i + 4]
        out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return out


from designs import DESIGNS  # noqa: E402


# ------------------------------------------------------------------ build and export
def rig(J):
    ar = bpy.data.armatures.new('skeleton'); ob = bpy.data.objects.new('rig', ar); bpy.context.scene.collection.objects.link(ob); bpy.context.view_layer.objects.active = ob; bpy.ops.object.mode_set(mode='EDIT')
    for n, p, _ in BONES:
        e = ar.edit_bones.new(n); q = J[n]; e.head = (q[0], -q[2], q[1]); e.tail = (q[0], -q[2], q[1] + .06); e.roll = 0
        if p: e.parent = ar.edit_bones[p]
    bpy.ops.object.mode_set(mode='OBJECT'); return ob


def build(name, low):
    K.reset(); d = DESIGNS[name]; ch = d['make'](Char, low); pc = ch.pc
    vc = dict(getattr(pc, 'vcol', [])); starts = np.cumsum([0] + [len(p[0].v) for p in pc.parts])
    def tint(V, col):
        for k, c in vc.items(): col[starts[k]:starts[k + 1]] *= c
        return col
    ob = pc.build(ao_dist=.34, ao_rays=26 if not low else 16, ground=False, ao_min=.22, color_fn=tint); ob.name = name + '_mesh'
    ar = rig(ch.J); ob.parent = ar; md = ob.modifiers.new('rig', 'ARMATURE'); md.object = ar
    G = [ob.vertex_groups.new(name=b[0]) for b in BONES]
    for i, (p, b) in enumerate(zip(pc.V, pc.B)):
        w = {b: 1.} if isinstance(b, str) else b(p); w = sorted(((v, k) for k, v in w.items() if v > .01), reverse=True)[:4]; s = sum(x[0] for x in w)
        for v, k in w: G[BI[k]].add([i], v / s, 'REPLACE')
    return ch, ob, ar


if __name__ == '__main__':
    args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    prev = None
    if '--preview' in args: i = args.index('--preview'); prev = args[i + 1]; args = args[:i] + args[i + 2:]
    for name in args or list(DESIGNS):
        d = DESIGNS[name]; mod = os.path.join(ROOT, 'assets', 'models', d['assets']); src = os.path.join(ROOT, 'blender', d['folder'])
        for low in (False, True):
            ch, ob, ar = build(name, low); f = os.path.join(mod, d['file'] + ('_v2_low.glb' if low else '_v2.glb')); os.makedirs(mod, exist_ok=True)
            if not low: bpy.context.preferences.filepaths.save_version = 0; bpy.ops.wm.save_as_mainfile(filepath=os.path.join(src, d['file'] + '_v2.blend'), compress=True)
            K.export(f, [ob, ar], export_draco_color_quantization=12, export_draco_position_quantization=14, export_draco_generic_quantization=12, export_draco_normal_quantization=10, export_skins=True)
            if not low: print('COST', name, sorted(((v, k) for k, v in ch.cost.items()), reverse=True)[:16])
            print(f"CHAR {name} {'low' if low else 'high'} tris {ch.pc.tris} materials {len(ob.data.materials)} {os.path.getsize(f) // 1024} KB")
            if prev and not low:
                import preview; preview.shoot(ob, os.path.join(prev, name + '.png'))
