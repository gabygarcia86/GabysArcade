"""Models for the extras pack: the bunny room, the rainbow room and the mirror maze.

  blender --background --python extras.py -- <model>   (or WASD Engine's build_models)

Same rules as the other packs: meters, +Z up, -Y is the front, the ground is z=0, and every
material comes from m() in kit_style.py so postprocess.py can bake it into vertex colors.
"""
from kit_style import *  # noqa: F401,F403


def eyes(x, y, z, r, parent, iris='2a1a12'):
    """Two shiny eyes, each with a white glint, looking forward."""
    out = []
    for s in (1, -1):
        out += [sphere(f'e{s}', r, (s * x, y, z), sides=16, mat=m('gloss', iris)),
                sphere(f'g{s}', r * .32, (s * x + s * r * .25, y - r * .78, z + r * .35), sides=8, mat=m('gloss', 'ffffff'))]
    return out


def bunny():
    """A round little bunny, about 40 cm to the ear tips. One part; the fur is a slot the game recolors."""
    options(tris=2500)
    fu, pk, wh = m('fabric', 'f4efe6', 'Fur'), m('skin', 'f2a0b0'), m('fabric', 'ffffff')
    b = blob('b', [ball((0, .02, .1), (.11, .13, .1)), ball((0, -.06, .19), (.085, .08, .08)),
                   ball((.05, -.12, .03), (.03, .045, .025)), ball((-.05, -.12, .03), (.03, .045, .025)),
                   ball((.07, .07, .05), (.045, .07, .05)), ball((-.07, .07, .05), (.045, .07, .05)),
                   *limb([(.03, -.05, .25), (.045, -.03, .33), (.05, .0, .4)], [.022, .026, .018]),
                   *limb([(-.03, -.05, .25), (-.045, -.03, .33), (-.05, .0, .4)], [.022, .026, .018])], res=.01, mat=fu)
    inner = [blob(f'i{s}', [*limb([(s * .047, -.062, .27), (s * .05, -.045, .33), (s * .052, -.02, .38)], [.009, .012, .007])], res=.006, mat=pk) for s in (1, -1)]
    nose = sphere('n', (.012, .009, .009), (0, -.138, .2), sides=10, mat=m('skin', 'e07a92'))
    tail = sphere('t', .04, (0, .14, .1), sides=14, mat=wh)
    part(join('Bunny', [b, *inner, nose, tail, *eyes(.038, -.115, .215, .014, None)]), (0, 0, 0))


def unicorn():
    """A unicorn about 1.75 m to the tip of its horn, rainbow mane and tail. Parts move at joints:
    Head (with the neck, mane and horn) nods at the shoulders, the legs swing at the hips, the tail
    wags at the rump."""
    options(tris=7000)
    wh, hoof, gold, pk = m('gloss', 'fbf8ff'), m('gloss', 'c9a3e8'), m('metal', 'f2c94c'), m('skin', 'f7b6c8')
    rainbow = ['ff4d6d', 'ff9f40', 'ffe14d', '5ee07a', '4db8ff', '8a6dff']
    b = blob('b', [ball((0, 0, .86), (.26, .44, .26)), ball((0, -.3, .9), (.25, .22, .26)), ball((0, .3, .9), (.25, .2, .25))], res=.025, mat=wh)
    part(b, (0, 0, .86)); b.name = 'Body'
    # head and a strong neck leaning forward, with a snout, ears, the horn and a mane down the neck
    nk = blob('nk', [*limb([(0, -.32, 1.0), (0, -.46, 1.28), (0, -.54, 1.44)], [.17, .14, .12]),
                     ball((0, -.62, 1.5), (.12, .15, .13)), ball((0, -.78, 1.42), (.09, .12, .085))], res=.018, mat=wh)
    nos = [sphere(f'ns{s}', .014, (s * .035, -.885, 1.42), sides=8, mat=pk) for s in (1, -1)]
    ears = [cylinder(f'ear{s}', .035, .11, (s * .065, -.56, 1.66), (-15, s * 12, 0), r2=.004, sides=10, mat=wh) for s in (1, -1)]
    # the horn leans forward 28 degrees; a gold thread spirals up around it
    hc, hl, tilt = (0, -.68, 1.74), .28, math.radians(28)
    ax, side = (0, -math.sin(tilt), math.cos(tilt)), (0, math.cos(tilt), math.sin(tilt))
    def on_horn(t, a):
        r = .031 * (1 - t) + .003
        return tuple(hc[k] + ax[k] * (t - .5) * hl + r * (math.cos(a) * (1, 0, 0)[k] + math.sin(a) * side[k]) for k in range(3))
    horn = [cylinder('hn', .03, hl, hc, (28, 0, 0), r2=.002, sides=14, mat=gold),
            tube('sp', [on_horn(i / 30, i * .9) for i in range(29)], .005, sides=6, mat=gold)]
    # the mane: rainbow locks lying down the back of the neck, and a forelock between the ears
    mane = []
    for i, c in enumerate(rainbow):
        t = i / (len(rainbow) - 1)
        top = (.035 * (-1) ** i, -.52 + .24 * t, 1.6 - .46 * t)
        mane.append(blob(f'mn{i}', [*limb([top, (top[0] * 2.2, top[1] + .1, top[2] - .12), (top[0] * 3, top[1] + .16, top[2] - .26)], [.055, .05, .018])], res=.014, mat=m('fabric', c)))
    mane.append(blob('fl', [*limb([(0, -.6, 1.63), (0, -.7, 1.6), (.02, -.76, 1.52)], [.04, .035, .012])], res=.012, mat=m('fabric', rainbow[5])))
    head = join('Head', [nk, *nos, *ears, *horn, *mane, *eyes(.085, -.72, 1.54, .024, None, iris='3a2a6a')])
    part(head, (0, -.32, 1.0), 'Body')
    # four sturdy legs with hooves, each swinging at its hip
    for name, x, y in (('LegFL', .13, -.3), ('LegFR', -.13, -.3), ('LegBL', .13, .3), ('LegBR', -.13, .3)):
        lg = blob(f'l{name}', [*limb([(x, y, .78), (x, y + .02, .42), (x, y, .1)], [.085, .06, .05])], res=.018, mat=wh)
        hv = cylinder(f'h{name}', .06, .09, (x, y, .045), sides=14, r2=.052, mat=hoof)
        part(join(name, [lg, hv]), (x, y, .8), 'Body')
    # a rainbow tail, locks flowing from the rump
    tl = [blob(f't{i}', [*limb([(0, .46, .98), (.035 * (i - 2.5), .64, .78), (.06 * (i - 2.5), .7, .45)], [.045, .06, .022])], res=.014, mat=m('fabric', c))
          for i, c in enumerate(rainbow)]
    part(join('Tail', tl), (0, .46, .98), 'Body')


def rainbow_arch():
    """A glowing arch of seven bands, 5.8 m across and 2.7 m high, standing on a cloud at each foot."""
    bands = ['ff3b5c', 'ff8c2e', 'ffd93b', '4fdc6a', '3fb2ff', '5a6bff', 'b25cff']
    options(tris=3500)
    P = []
    for i, c in enumerate(bands):
        R = 2.5 - i * .12
        prof = [(math.cos(a) * R, math.sin(a) * R) for a in [math.pi * k / 40 for k in range(41)]]
        P.append(tube(f'band{i}', [(x, 0, z + .12) for x, z in prof], .062, sides=8, mat=m('glow', c)))
    clouds = []
    for s in (1, -1):
        clouds.append(blob(f'cl{s}', [ball((s * 2.15, 0, .3), (.5, .35, .28)), ball((s * 1.8, -.1, .38), (.34, .28, .26)), ball((s * 2.55, .05, .34), (.32, .26, .24)),
                                      ball((s * 2.2, .1, .56), (.32, .26, .24))], res=.04, mat=m('rubber', 'ffffff')))
    part(join('Arch', P + clouds), (0, 0, 0))


def mirror_post():
    """A chrome post where the mirror maze's panels meet: 2.4 m high, a round base and a cap."""
    ch, br = m('metal', 'e8ecf2'), m('metal', 'd4af6a')
    P = [cylinder('p', .05, 2.3, (0, 0, 1.2), sides=20, mat=ch), cylinder('b', .11, .06, (0, 0, .03), sides=24, r2=.09, mat=br),
         cylinder('c', .09, .05, (0, 0, 2.37), sides=24, r2=.07, mat=br), sphere('k', .06, (0, 0, 2.43), sides=18, mat=br)]
    part(join('Post', P), (0, 0, 0))


MODELS = {k: v for k, v in list(globals().items()) if k in 'bunny unicorn rainbow_arch mirror_post'.split()}
if __name__ == '__main__':
    run(MODELS)
