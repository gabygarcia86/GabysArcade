# Step 1 of the rider build: a CC0 MakeHuman body (made with the MPFB add-on), posed on a jet ski.
# The riding pose becomes the rest pose, so clothes and joints are modelled the way they are seen in the game.
# Blender axes: x = rider's left, -y = forward, z = up. The game uses (x, z, -y).
import bpy, math
from mathutils import Vector, Matrix, Quaternion

# Where hands and feet go, measured from the top of the seat (Blender axes).
GRIP = Vector((0.33, -0.55, 0.27))
ANKLE = Vector((0.265, -0.27, -0.29))
LEAN = 0.35
LOOK = {
    'male': dict(age=26, build={"height": .52, "weight": .42, "muscle": .7, "proportions": .65}, face='angular'),
    'female': dict(age=25, build={"height": .48, "weight": .4, "muscle": .58, "proportions": .7, "cupsize": .22, "firmness": .7}, face='heart'),
}


def upd():
    bpy.context.view_layer.update()


def aim(rig, name, target_dir, hinge=None, rest_hinge=None):
    """Turn a pose bone around its head so that it points along target_dir."""
    upd()
    pb = rig.pose.bones[name]
    m = pb.matrix.copy()
    head = m.translation.copy()
    cur = (pb.tail - pb.head).normalized()
    q = cur.rotation_difference(target_dir.normalized())
    pb.matrix = Matrix.Translation(head) @ q.to_matrix().to_4x4() @ Matrix.Translation(-head) @ m
    upd()


def twist(rig, name, axis, angle):
    upd()
    pb = rig.pose.bones[name]
    m = pb.matrix.copy()
    head = m.translation.copy()
    pb.matrix = Matrix.Translation(head) @ Matrix.Rotation(angle, 4, axis) @ Matrix.Translation(-head) @ m
    upd()


def two_bone(rig, a, b, target, pole):
    upd()
    A, B = rig.pose.bones[a], rig.pose.bones[b]
    la, lb = (B.head - A.head).length, (rig.pose.bones[b].children[0].head - B.head).length
    root = A.head.copy()
    d = target - root
    L = min(d.length, (la + lb) * .998)
    d.normalize()
    n = d.cross(pole).normalized()
    al = math.acos(max(-1, min(1, (la * la + L * L - lb * lb) / (2 * la * L))))
    up = Quaternion(n, al) @ d
    aim(rig, a, up)
    elbow = root + up * la
    aim(rig, b, target - elbow)
    return la, lb, elbow


def make(gender, m):
    opt = LOOK[gender]
    body = m.human(gender, quality='game', cc0=True, hair=False, outfit=[], **opt)
    rig = body.parent
    return body, rig


def ride_pose(rig):
    P = rig.pose.bones
    upd()
    # Lean from the hips, a little more in each part of the back; the head keeps looking ahead.
    twist(rig, 'pelvis', 'X', -0.02)
    for n, a in (('spine_01', .10), ('spine_02', .13), ('spine_03', .12)):
        twist(rig, n, 'X', a)
    twist(rig, 'neck_01', 'X', -0.05)
    twist(rig, 'head', 'X', -0.12)
    # Move so that the hip joints are over the origin.
    hip = (P['thigh_l'].head + P['thigh_r'].head) / 2
    root = P['pelvis']
    mm = root.matrix.copy()
    root.matrix = Matrix.Translation(Vector((0, 0, .095)) - hip) @ mm
    upd()
    info = {}
    for s, k in ((1, 'l'), (-1, 'r')):
        grip = Vector((GRIP.x * s, GRIP.y, GRIP.z))
        twist(rig, 'clavicle_' + k, 'Z', -.16 * s)
        # The wrist sits a little behind and above the grip.
        wrist = grip + Vector((-.012 * s, .088, .035))
        info['arm_' + k] = two_bone(rig, 'upperarm_' + k, 'lowerarm_' + k, wrist, Vector((s * .75, .35, -.45)))
        ankle = Vector((ANKLE.x * s, ANKLE.y, ANKLE.z))
        info['leg_' + k] = two_bone(rig, 'thigh_' + k, 'calf_' + k, ankle, Vector((s * .38, -1, .3)))
        aim(rig, 'foot_' + k, Vector((s * .12, -.8, -.42)))
        aim(rig, 'ball_' + k, Vector((s * .12, -1, -.02)))
    return info


def basis_turn(rig, name, d_now, u_now, d_to, u_to):
    """Turn a bone so that direction d_now (and roughly u_now) become d_to and u_to."""
    def frame(d, u):
        d = d.normalized()
        w = d.cross(u).normalized()
        return Matrix((d, w.cross(d).normalized() * 1.0, w)).transposed()
    R = frame(d_to, u_to) @ frame(d_now, u_now).inverted()
    upd()
    pb = rig.pose.bones[name]
    m = pb.matrix.copy()
    h = m.translation.copy()
    pb.matrix = Matrix.Translation(h) @ R.to_4x4() @ Matrix.Translation(-h) @ m
    upd()


def grip_hands(rig):
    P = rig.pose.bones
    for s, k in ((1, 'l'), (-1, 'r')):
        grip = Vector((GRIP.x * s, GRIP.y, GRIP.z))
        wrist = grip + Vector((-.012 * s, .088, .035))
        for _ in range(4):
            two_bone(rig, 'upperarm_' + k, 'lowerarm_' + k, wrist, Vector((s * .75, .35, -.45)))
            h = P['hand_' + k].head.copy()
            mid = P['middle_01_' + k].head.copy()
            across = P['index_01_' + k].head - P['pinky_01_' + k].head
            basis_turn(rig, 'hand_' + k, mid - h, across, Vector((s * .1, -1, .06)), Vector((-s, -.1, .1)))
            K = (P['index_01_' + k].head + P['pinky_01_' + k].head) / 2
            wrist += grip + Vector((0, -.012, .034)) - K
        for f, spread in (('index', 0), ('middle', 0), ('ring', 0), ('pinky', 0)):
            for j, a in ((1, 62), (2, 82), (3, 52)):
                twist(rig, '%s_0%d_%s' % (f, j, k), 'X', math.radians(a))
        # The thumb closes under the bar.
        t = P['thumb_01_' + k]
        aim(rig, 'thumb_01_' + k, Vector((-s * .55, -.55, -.62)))
        aim(rig, 'thumb_02_' + k, Vector((-s * .05, -.75, -.65)))
        aim(rig, 'thumb_03_' + k, Vector((s * .5, -.8, -.2)))
