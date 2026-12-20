#!/bin/sh
# build_pack.sh <pack> <raw folder>: postprocess one pack and compress it with meshopt.
# GLTF_TRANSFORM can point to a local copy of the glTF Transform command line tool.
set -e
here="$(cd "$(dirname "$0")" && pwd -W 2>/dev/null || pwd)"
BLENDER="${BLENDER:-C:/Program Files/Blender Foundation/Blender 5.3/blender.exe}"
tmp="$2/$1.pack.glb"
"$BLENDER" --background --factory-startup --python "$here/postprocess.py" -- "$1" "$2" "$tmp" 2>&1 | grep -E "^\[pack\]|Error|Traceback|File \"" || true
${GLTF_TRANSFORM:-npx --yes @gltf-transform/cli} meshopt "$tmp" "$here/../../assets/models/$1.glb" --level medium > /dev/null
python "$here/add_pivots.py" "$here/../../assets/models/$1.glb" "$2"
ls -l "$tmp" "$here/../../assets/models/$1.glb" | awk '{print $5, $NF}'
