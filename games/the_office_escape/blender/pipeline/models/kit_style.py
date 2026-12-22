"""Shared look for every model: one material function and a few shape helpers.

A material's name carries everything the later steps need: "surface|rrggbb|slot|shade".
  surface  wood, plastic, gloss, metal, fabric, paper, rubber, skin, fur, glass or glow.
           The game has one shared material for each surface (src/core/materials.js).
  rrggbb   the color, which postprocess.py bakes into vertex colors together with AO.
  slot     optional: the game can recolor that slot per character (Shirt, Skin, Hair...).
  shade    optional, in percent: how bright that slot's color is here, for markings in a recolored coat.
"""
import math
import sys
from wasd_model import *  # noqa: F401,F403

ROUGH = dict(wood=.5, plastic=.45, gloss=.15, metal=.35, fabric=.9, paper=.85,
             rubber=.7, skin=.55, fur=.92, glass=.05, glow=.5)
_cache = {}


def m(surface, color, slot=None, shade=100):
    color = color.lstrip('#')
    name = f"{surface}|{color}" + (f"|{slot}" if slot else "") + (f"|{shade}" if slot and shade != 100 else "")
    if name not in _cache:
        look = ''.join(f'{round(int(color[i:i + 2], 16) * (shade / 100) ** .45):02x}' for i in (0, 2, 4))
        _cache[name] = flat('#' + look, rough=ROUGH[surface], metal=1 if surface == 'metal' else 0,
                            alpha=.35 if surface == 'glass' else 1, name=name)
    return _cache[name]


def rbox(name, size, at=(0, 0, 0), rot=(0, 0, 0), r=.01, mat=None, seg=2):
    """A box with soft rounded edges."""
    return box(name, size, at, rot, bevel=r, segments=seg, mat=mat)


def ring(name, R, r, at=(0, 0, 0), rot=(0, 0, 0), sides=20, tube_sides=8, mat=None):
    """A torus around Z."""
    prof = [(R + r * math.cos(a), r * math.sin(a)) for a in
            [i * 2 * math.pi / tube_sides for i in range(tube_sides + 1)]]
    return lathe(name, prof, at, rot, sides=sides, mat=mat)


def arc(cx, cz, r, a0, a1, n):
    return [(cx + r * math.cos(math.radians(a0 + (a1 - a0) * i / n)),
             cz + r * math.sin(math.radians(a0 + (a1 - a0) * i / n))) for i in range(n + 1)]


def run(models):
    """Build the model whose name follows "--" on the command line."""
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
    models[argv[0]]()
