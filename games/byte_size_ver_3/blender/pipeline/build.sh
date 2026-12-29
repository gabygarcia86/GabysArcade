#!/bin/sh
# Builds models with Blender. Example: sh build.sh characters enemies/enemy_byte_bug --look sheet.png
cd "$(dirname "$0")" || exit 1
"${BLENDER:-/c/Program Files/Blender Foundation/Blender 5.3/blender.exe}" --background --factory-startup --python-exit-code 1 --python build.py -- "$@" 2>&1 | grep -E "^MODEL|Error|error|File \"|^    [a-z]|Traceback" 
