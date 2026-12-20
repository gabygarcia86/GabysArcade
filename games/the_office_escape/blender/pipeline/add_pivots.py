"""add_pivots.py <pack.glb> <raw folder>: store each moving part's pivot in its node.

Mesh compression moves the origin of every mesh to its center, which loses the joints
(a door's hinge, an arm's shoulder). This writes the original pivot of every part, read
from the uncompressed models, into the node's extras as "joint" (three.js gives "pivot" its own meaning). The game reads it from there.
"""
import json
import struct
import sys
from pathlib import Path


def read(path):
    data = Path(path).read_bytes()
    size = struct.unpack('<I', data[12:16])[0]
    return json.loads(data[20:20 + size]), data[20 + size:]


def pivots(path):
    doc, _ = read(path)
    nodes, out = doc['nodes'], {}

    def walk(i, at):
        n = nodes[i]
        assert 'rotation' not in n and 'scale' not in n and 'matrix' not in n, f'{path}: apply transforms first'
        pos = [a + b for a, b in zip(at, n.get('translation', [0, 0, 0]))]
        out[n['name']] = [round(v, 5) for v in pos]
        for c in n.get('children', []):
            walk(c, pos)
    for i in doc['scenes'][doc.get('scene', 0)]['nodes']:
        walk(i, [0, 0, 0])
    return out


pack, raw = sys.argv[1], Path(sys.argv[2])
doc, rest = read(pack)
cache, count = {}, 0
for node in doc['nodes']:
    model, _, part = node.get('name', '').partition('__')
    if not part or model == 'model':
        continue
    cache.setdefault(model, None)
    if cache[model] is None:
        cache[model] = pivots(raw / f'{model}.glb')
    if part in cache[model]:
        node['extras'] = {'joint': cache[model][part]}
        count += 1
    else:
        print(f'no pivot for {node["name"]}')
text = json.dumps(doc, separators=(',', ':')).encode()
text += b' ' * (-len(text) % 4)
Path(pack).write_bytes(struct.pack('<4sII', b'glTF', 2, 20 + len(text) + len(rest)) + struct.pack('<I4s', len(text), b'JSON') + text + rest)
print(f'{Path(pack).name}: {count} pivots')
