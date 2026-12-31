# Builds and exports all eight jet skis. Run in Blender; see the game's README.
import bpy, json, os
import jetski_build as JB
GAME = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))


def run(out):
    info = {}
    for sid in JB.SKIS:
        bpy.ops.wm.read_factory_settings(use_empty=True)
        info[sid] = JB.export(sid, os.path.join(out, 'jetski_%s_raw.glb' % sid))
        bpy.ops.wm.save_as_mainfile(filepath=os.path.join(GAME, 'blender', 'vehicles', 'vehicle_jetski_%s.blend' % sid), compress=True)
    return info
