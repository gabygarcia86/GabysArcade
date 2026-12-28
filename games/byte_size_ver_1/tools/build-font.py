"""Turns the drawing in js/fontdata.js into assets/fonts/bytesize.ttf.

Needs Node and fontTools (pip install fonttools). Run from the game folder:
    python tools/build-font.py
"""
import json, os, subprocess
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
code = "import('./js/fontdata.js').then(m=>console.log(JSON.stringify(m.GLYPHS)))"
glyphs = json.loads(subprocess.run(["node", "-e", code], cwd=ROOT, capture_output=True, check=True, encoding="utf8").stdout)
U = 100  # font units per pixel: 8 pixels to the em, so a size of 8, 16, 24 ... pixels is crisp
order, cmap, outlines, widths = [".notdef"], {}, {}, {".notdef": (5 * U, 0)}
pen = TTGlyphPen(None); outlines[".notdef"] = pen.glyph()
for ch, g in glyphs.items():
    name = "u%04X" % ord(ch); order.append(name); cmap[ord(ch)] = name
    pen = TTGlyphPen(None)
    for y, bits in enumerate(g["rows"]):
        x = 0
        while x < 5:
            if bits >> x & 1:
                x2 = x
                while x2 < 5 and bits >> x2 & 1: x2 += 1
                t, b = (7 - y) * U, (6 - y) * U
                pen.moveTo((x * U, b)); pen.lineTo((x * U, t)); pen.lineTo((x2 * U, t)); pen.lineTo((x2 * U, b)); pen.closePath()
                x = x2
            else: x += 1
    outlines[name] = pen.glyph(); widths[name] = ((g["w"] + 1) * U, 0)
fb = FontBuilder(8 * U, isTTF=True)
fb.setupGlyphOrder(order); fb.setupCharacterMap(cmap); fb.setupGlyf(outlines); fb.setupHorizontalMetrics(widths)
fb.setupHorizontalHeader(ascent=8 * U, descent=-2 * U)
fb.setupNameTable({"familyName": "Byte Size", "styleName": "Regular"})
fb.setupOS2(sTypoAscender=8 * U, sTypoDescender=-2 * U, usWinAscent=8 * U, usWinDescent=2 * U, sxHeight=5 * U, sCapHeight=7 * U)
fb.setupPost()
out = os.path.join(ROOT, "assets/fonts"); os.makedirs(out, exist_ok=True)
fb.save(os.path.join(out, "bytesize.ttf")); print(len(order), "glyphs", os.path.getsize(os.path.join(out, "bytesize.ttf")), "bytes")
