"""What everybody wears. Used by characters.py."""
import random
from people import BI

BIG = {'upperArmL': (.29, .26, 0), 'upperArmR': (-.29, .26, 0), 'upperLegL': (.12, -.06, 0), 'upperLegR': (-.12, -.06, 0)}
GOLD, STEEL, HAIR = 0xb08d3a, 0x7a7e86, 0x15110f


def armoured(c): c.collar_to = 1.40; return c  # The collar ends above the breastplate.


def hiroshi(Char, low):
    """The hero: a ronin in black lacquer and red cord. Stages of wear 0 to 3 are parts of one model."""
    c = Char('hiroshi', low, 3); red, plate = 0xa3182a, 0x26262c; armoured(c)
    c.head(2100); c.ponytail(HAIR, 0x9a1b26); c.bangs(HAIR); c.wear = '0-1'; c.headband(red, .34, plate=0x9aa0a8); c.wear = '2-3'; c.headband(0x7c1620, .20); c.wear = None
    c.kimono(0x2a2320, collar=0x8e1824); c.sleeves(0x26201d, off=.016); c.hakama(0x24232a, puff=.055)
    c.lames(plate, red, trim=GOLD, gradient=0x34343c); c.sode(plate, red, plate=0x1c1c22, gradient=0x6a1420, broken=True); c.kusazuri(plate, red, gradient=0x3a1218, trim=GOLD)
    c.haidate(plate, GOLD); c.suneate(0x2a2a30, red); c.kote(0x2a2a30, 0x26201d, red); c.hands(0x2a211b); c.feet(0x2c2826, 0x8a6a40, 0x5a1a20)
    c.obi(0x9a1b26, y=1.0, h=.05, off=.056, knot='side', tails=.34); c.agemaki(0xb01c2c)
    c.wear = '0-2'; c.scarf(0x9a1b26); c.wear = '3-3'; c.scarf(0x86202a, (.52, .30)); c.wear = None
    c.saya(0x141216, 0x8e1b24); c.sword(guard=GOLD, wrap=0x8a1a24)
    # Battle wear: a bandaged forearm, then cuts across the plates and a cloth over the brow.
    c.wear = '1-3'; c.bandage('lowerArmL', 1.02, 1.17); c.wear = '2-3'; c.bandage('upperArmL', 1.24, 1.33, left=False); c.scars(((.35, 1.30, .11, 30), (-.45, 1.22, .09, -25), (2.75, 1.27, .13, 40))); c.wear = '3-3'; c.scars(((.05, 1.14, .10, -35), (-2.7, 1.18, .12, 20), (.9, 1.12, .08, 60))); c.wear = None
    return c


def samurai(Char, low):
    c = Char('warrior', low, 5); plate, lace = 0x5c3220, 0x4a2a5e; armoured(c)
    c.head(1300); c.scalp(c=HAIR); c.mask(0x1c1a1c, 'half', rough=.8); c.jingasa(0x2e1f17)
    c.kimono(0x3d2547, collar=0x2a1a32); c.sleeves(0x3d2547); c.hakama(0x37302e, puff=.05)
    c.lames(plate, lace, rows=5, trim=0x4a3a2a); c.sode(plate, lace, w=.17, rows=4, trim=0x6a5a40, plate=0x4a2818); c.kusazuri(plate, lace, rows=3, trim=0x6a5a40)
    c.suneate(0x4a2a1c, lace); c.kote(0x4a2a1c, 0x3d2547, lace); c.hands(); c.feet(0x3a302a)
    c.obi(0x2a1f2e, y=1.0, h=.045, off=.054, knot=None, surf='cloth'); c.sashimono(0x4a2a5e, 0xe8e2d2); c.saya(0x2a1a14, 0x4a2a5e, trim=0x5a5046); c.sword(guard=0x4a4640, wrap=0x3d2547)
    return c


def ninja(Char, low):
    c = Char('warrior', low, 7, bulk=.94); dark, wrap = 0x1d2030, 0x3c3f52
    c.head(1100); c.hood(0x1a1c2a); c.headband(0x4a2a5e, .30, plate=0x6a7078)
    c.kimono(dark, collar=0x15161f, inner=0x15161f, off=.011); c.sleeves(dark, off=.010); c.leggings(dark, wrap=wrap); c.skirt(dark, .17)
    c.obi(0x4a2a5e, h=.085, off=.020, knot='side', surf='cloth', tails=.30); c.straps(0x2c2e3c); c.kote(0x2c2e3c, dark, 0x15161f, metal=.5, surf='iron'); c.hands(0x15161f); c.feet(0x15161f, 0x1a1a20, 0x15161f)
    c.scarf(0x4a2a5e, (.62, .50), .075); c.pouches(0x2c2e3c); c.backsword(0x15151a, 0x2c2e3c); c.kunai(); c.sword(L=.60, w=.030, curve=.006, guard=0x2b2b2e, wrap=0x2c2e3c, round_=False)
    return c


def heavy(Char, low):
    c = Char('warrior', low, 9, offsets=BIG, bulk=1.2); plate, lace = 0x3a3d42, 0x5a2a6e; armoured(c)
    c.head(1100); c.kabuto(0x34373c, lace, STEEL); c.crest('crescent', GOLD); c.mask(0x5a2a24, 'half', beard=0xd8d0c0)
    c.kimono(0x2c2430, collar=0x3a2a48); c.sleeves(0x2c2430, off=.02); c.hakama(0x2e2a2a, r0=.088, puff=.055)
    c.lames(plate, lace, trim=STEEL, off=.044, gradient=0x44302f); c.sode(plate, lace, w=.25, rows=6, h=.050, trim=STEEL, out=.02); c.kusazuri(plate, lace, rows=5, off=.058, width=47, trim=STEEL); c.haidate(plate, STEEL)
    c.suneate(plate, lace, surf='iron', metal=.6); c.kote(plate, 0x2c2430, lace, surf='iron', metal=.6); c.hands(0x2a2420); c.feet(0x2a2624)
    c.obi(0x1a1a1e, y=1.0, h=.055, off=.064, knot=None); c.kanabo()
    return c


def sumo(Char, low):
    big = {'upperArmL': (.36, .24, 0), 'upperArmR': (-.36, .24, 0), 'upperLegL': (.15, -.06, 0), 'upperLegR': (-.15, -.06, 0)}
    c = Char('sumo', low, 11, offsets=big, bulk=1.30, belly=1., head=1.10, curl=(20, 38, 50))
    c.head(1600, lo=.22); c.skin([b for b in BI if b not in ('head', 'neck')], 5200, .92, lo=.42); c.topknot(HAIR, 0x5a2a6e, 1.05); c.mawashi(0x35203f, 0x8a5aa0); c.rope(0xd8cfb8)
    return c


def elite(Char, low):
    c = Char('warrior', low, 13, bulk=1.05); plate, lace = 0x18171c, 0x7a1f58; armoured(c)
    c.head(1100); c.kabuto(plate, lace, GOLD, brow=lace); c.crest('kuwagata', 0xc9a44a, 0x7a1f58); c.mask(0x7a1620, 'half', beard=HAIR)
    c.kimono(0x1e1622, collar=lace, surf='brocade'); c.sleeves(0x2a1e2e, off=.017, surf='brocade'); c.hakama(0x241c28, puff=.055)
    c.lames(plate, lace, trim=GOLD, gradient=lace); c.sode(plate, lace, w=.21, rows=6, gradient=lace); c.kusazuri(plate, lace, trim=GOLD, gradient=lace); c.haidate(plate, GOLD)
    c.suneate(0x1d1c22, 0xc9a44a); c.kote(0x1d1c22, 0x2a1e2e, 0xc9a44a); c.hands(0x1a1618); c.feet(0x221c26)
    c.obi(lace, y=1.0, h=.055, off=.056, knot=None); c.agemaki(0xc9a44a); c.cape(0x3a1840, .34, .52, .86, trim=0xc9a44a, inner=0x7a1f58, collar=False)
    c.saya(0x16151a, 0xc9a44a, trim=0xc9a44a); c.sword(guard=0xc9a44a, wrap=lace)
    return c


def shadow_assassin(Char, low):
    c = Char('warrior', low, 17, bulk=.96); dark, violet = 0x141420, 0x4a3068
    c.head(700); c.hood(0x101016); c.mask(0xe6ddd0, 'porcelain', surf='plain', metal=.05, rough=.35, eye=0xb06cff); c.facepaint(0x8a1a3a)
    c.kimono(dark, collar=violet, inner=0x0c0c12, off=.012); c.sleeves(dark, off=.011); c.leggings(dark, wrap=0x3a2a4e); c.skirt(0x16161e, .30, torn=.05)
    c.lames(0x1c1a26, violet, rows=4, y0=1.06, y1=1.34, off=.024, trim=0x5a5668); c.sode(0x1c1a26, violet, w=.15, rows=3, trim=0x5a5668)
    c.obi(violet, h=.085, off=.030, knot='side', tails=.36); c.straps(0x2a2036); c.kote(0x23232c, dark, violet, metal=.6, surf='iron'); c.hands(0x0c0c10); c.feet(0x0c0c10, 0x141418, 0x0c0c10)
    c.scarf(0x2a1a3e, (.95, .82), .10); c.cape(0x12121a, .20, .44, .98, folds=4, torn=.12, inner=0x2a1a3e, collar=False)
    c.sword(L=.40, w=.028, curve=.01, bone='offhand', guard=0x2a2a30, wrap=0x15151a, round_=False, grip=.18); c.sword(L=.60, w=.031, curve=.006, guard=0x2a2a30, wrap=violet, glow=0x9a5cff, round_=False)
    return c


def iron_warlord(Char, low):
    off = {'upperArmL': (.31, .26, 0), 'upperArmR': (-.31, .26, 0), 'upperLegL': (.13, -.06, 0), 'upperLegR': (-.13, -.06, 0)}
    c = Char('warrior', low, 19, offsets=off, bulk=1.28); iron, rust = 0x54585e, 0x7a4a2a; armoured(c)
    c.head(700); c.kabuto(0x43474d, rust, 0x6a655e, metal=.75, flare=1.15); c.crest('horns', 0x4a4038); c.mask(0x3a3d42, 'tusks', surf='iron', metal=.8, rough=.8, eye=0xff8a20)
    c.kimono(0x2a2420, collar=0x3a2418); c.sleeves(0x2a2420, off=.022); c.hakama(0x2a2624, r0=.092, puff=.06)
    c.lames(iron, rust, trim=0x8a8680, off=.050, plate=0x4b4f55, surf='iron'); c.rivets(0x9a958c); c.sode(iron, rust, w=.29, rows=6, h=.052, trim=0x8a8680, out=.025, surf='iron', tilt=.075); c.kusazuri(iron, rust, rows=5, off=.066, width=48, surf='iron', trim=0x8a8680); c.haidate(iron, 0x8a8680, 'iron')
    c.suneate(iron, rust, surf='iron', metal=.75); c.kote(iron, 0x2a2420, rust, surf='iron', metal=.75); c.hands(0x2a2018); c.feet(0x2a2420)
    c.obi(rust, y=1.0, h=.06, off=.070, knot='front', surf='rope', tails=.26); c.fur(0x4a3424); c.cape(0x3a2418, .46, .72, 1.02, folds=5, torn=.10, inner=0x2a1810); c.zanbato()
    return c


def crimson_blade(Char, low):
    c = Char('hiroshi', low, 23, bulk=1.02); red, black, gold = 0x9c1c24, 0x16121a, 0xc9a44a; armoured(c)
    c.head(2000, eyes=False); c.longhair(0xe8e2d8, .52); c.mask(0x16121a, 'half', rough=.5); c.glare(0xff3030)
    c.kimono(black, collar=0xe8e2d8, surf='brocade'); c.sleeves(black, off=.018, surf='brocade'); c.hakama(black, puff=.05)
    c.lames(red, black, trim=gold, gradient=0xb82a30, plate=0x7c141c); c.sode(red, black, w=.20, rows=6, trim=gold, plate=0x7c141c); c.kusazuri(red, black, trim=gold); c.haidate(red, gold)
    c.suneate(0x7c141c, gold); c.kote(0x7c141c, black, gold); c.hands(0x15110f); c.feet(black, 0x6a1a20, 0x15110f)
    c.obi(0xe0d8c8, y=1.0, h=.055, off=.056, knot='side', tails=.36); c.cape(0xa3182a, .34, .60, 1.06, folds=5, torn=.09, inner=black)
    c.saya(0x7c141c, gold, trim=gold); c.sword(guard=0x15110f, wrap=0xa3182a, blade=0xd8c8c8, glow=0xff2a2a, L=.80)
    return c


def dragon_general(Char, low):
    off = {'upperArmL': (.28, .26, 0), 'upperArmR': (-.28, .26, 0), 'upperLegL': (.12, -.06, 0), 'upperLegR': (-.12, -.06, 0)}
    c = Char('warrior', low, 29, offsets=off, bulk=1.16); jade, gold, dark = 0x2f6b4f, 0xc9a447, 0x14281f; armoured(c)
    c.head(1000); c.kabuto(0x2a5c44, gold, gold, brow=gold, flare=1.1); c.crest('dragon', gold, 0x2f6b4f); c.mask(gold, 'half', surf='steel', metal=.95, rough=.7, beard=0xe8e2d2, teeth=None)
    c.kimono(dark, collar=gold, surf='brocade'); c.sleeves(dark, off=.02, surf='brocade'); c.hakama(0x1b2a22, r0=.084, puff=.055, surf='brocade')
    c.lames(jade, gold, trim=gold, off=.044, gradient=0x3c8a64, plate=0x2a5c44); c.scales(0x3c8a64, gold); c.sode(jade, gold, w=.25, rows=6, h=.050, trim=gold, out=.018, gradient=0x4a9a72); c.claws(gold); c.kusazuri(jade, gold, rows=5, off=.058, trim=gold, gradient=0x3c8a64); c.haidate(jade, gold)
    c.suneate(jade, gold); c.kote(jade, dark, gold); c.hands(dark); c.feet(dark)
    c.obi(gold, y=1.0, h=.06, off=.064, knot='front', tails=.30); c.cape(0x1b3a2c, .42, .68, 1.06, trim=gold, inner=gold, surf='brocade'); c.naginata(glow=0x7cf0c4)
    return c


def lord_akuma(Char, low):
    off = {'upperArmL': (.28, .26, 0), 'upperArmR': (-.28, .26, 0), 'upperLegL': (.12, -.06, 0), 'upperLegR': (-.12, -.06, 0)}
    c = Char('warrior', low, 31, offsets=off, bulk=1.14); black, blood, gold = 0x141216, 0x7a1018, 0xc9a44a; armoured(c)
    c.head(700); c.kabuto(0x100f13, blood, gold, brow=blood, flare=1.25); c.crest('oni', gold); c.mask(0x6e0c12, 'oni', metal=.25, rough=.6, eye=0xff2a1a, beard=0xd8d0c4)
    c.kimono(0x120f12, collar=blood, surf='brocade'); c.sleeves(0x1e1418, off=.02, surf='brocade'); c.hakama(0x161214, r0=.084, puff=.06, surf='brocade')
    c.lames(black, blood, trim=gold, off=.044, gradient=0x3a0c12); c.seams(0xff2a1a); c.sode(black, blood, w=.27, rows=7, h=.050, trim=gold, out=.02, gradient=blood, tilt=.075); c.claws(0x2a2228); c.kusazuri(black, blood, rows=5, off=.058, trim=gold, gradient=blood); c.haidate(black, gold)
    c.suneate(black, blood); c.kote(black, 0x1e1418, blood); c.hands(0x15110f); c.feet(0x161214)
    c.obi(blood, y=1.0, h=.06, off=.064, knot='front', tails=.32); c.cape(0x4a0a10, .50, .84, 1.16, folds=6, torn=.12, inner=0x1a0a0c, trim=None); c.fur(0x1a1416, 60, .172)
    c.sword(L=.70, w=.036, curve=.04, bone='offhand', guard=0x8c1420, wrap=0x15110f, blade=0x4a424a, glow=0xff2a1a, grip=.22); c.sword(L=1.25, w=.046, curve=.08, guard=0x8c1420, wrap=blood, blade=0x4a424a, glow=0xff2a1a, grip=.36)
    return c


def _villager(body, seed, kimono, pants, hat=False, hair='topknot'):
    def make(Char, low):
        c = Char(body, low, seed, curl=(18, 34, 46)); c.head(1700)
        if hair == 'topknot': c.topknot(0x8a8278 if body == 'elder' else 0x1a1512, 0x3a2a20)
        else: c.ponytail(0x1a1512, 0x8a3a30, .42, 12); c.bangs(0x1a1512, 6, .09)
        c.kimono(kimono, collar=0xd8cfc0, y0=.86); c.sleeves(kimono, off=.018, wide=.10, y0=1.03, flare=.03)
        if pants is None: c.gown(kimono)
        else: c.hakama(pants, y0=.14, r0=.10, puff=.02)
        c.obi(0x2a2420 if pants is not None else 0xa8483a, h=.075 if pants is not None else .13, y=.99 if pants is not None else 1.04, off=.026, knot='back'); c.hands(tris=420); c.feet()
        if hat: c.strawhat()
        return c
    return make


DESIGNS = {
    'hiroshi': dict(make=hiroshi, folder='characters', assets='player', file='hiroshi_kage'),
    'samurai': dict(make=samurai, folder='enemies', assets='enemies', file='samurai'),
    'ninja': dict(make=ninja, folder='enemies', assets='enemies', file='ninja'),
    'heavy': dict(make=heavy, folder='enemies', assets='enemies', file='heavy_samurai'),
    'sumo': dict(make=sumo, folder='enemies', assets='enemies', file='sumo_warrior'),
    'elite': dict(make=elite, folder='enemies', assets='enemies', file='elite_samurai'),
    'shadow_assassin': dict(make=shadow_assassin, folder='bosses', assets='bosses', file='shadow_assassin'),
    'iron_warlord': dict(make=iron_warlord, folder='bosses', assets='bosses', file='iron_warlord'),
    'crimson_blade': dict(make=crimson_blade, folder='bosses', assets='bosses', file='crimson_blade'),
    'dragon_general': dict(make=dragon_general, folder='bosses', assets='bosses', file='dragon_general'),
    'lord_akuma': dict(make=lord_akuma, folder='bosses', assets='bosses', file='lord_akuma'),
    'villager_elder': dict(make=_villager('elder', 41, 0x6e5a44, 0x3a342e, hat=True), folder='characters', assets='npc', file='villager_elder'),
    'villager_woman': dict(make=_villager('woman', 43, 0x7a4e5e, None, hair='tail'), folder='characters', assets='npc', file='villager_woman'),
}
