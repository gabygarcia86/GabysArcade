// Skeletal animation library for the shared humanoid rig.
// Poses are authored as Euler angles in degrees (order YXZ: X swings a limb forward/back,
// Y yaws it around the parent's vertical axis, Z raises it sideways) and baked into
// THREE.AnimationClip quaternion tracks, so they play through AnimationMixer with cross-fades.
// Any GLB exported with the same bone names can be driven by these clips.
import * as THREE from 'three';
import { DEG, TAU, clamp } from './utils.js';

export const BONES = [
  ['hips', null, [0, 0.95, 0]],
  ['spine', 'hips', [0, 0.1, 0]],
  ['chest', 'spine', [0, 0.18, 0]],
  ['neck', 'chest', [0, 0.3, 0]],
  ['head', 'neck', [0, 0.08, 0]],
  ['upperArmL', 'chest', [0.23, 0.26, 0]],
  ['lowerArmL', 'upperArmL', [0, -0.28, 0]],
  ['handL', 'lowerArmL', [0, -0.25, 0]],
  ['offhand', 'handL', [0, -0.06, 0]],
  ['upperArmR', 'chest', [-0.23, 0.26, 0]],
  ['lowerArmR', 'upperArmR', [0, -0.28, 0]],
  ['handR', 'lowerArmR', [0, -0.25, 0]],
  ['weapon', 'handR', [0, -0.06, 0]],
  ['upperLegL', 'hips', [0.1, -0.06, 0]],
  ['lowerLegL', 'upperLegL', [0, -0.42, 0]],
  ['footL', 'lowerLegL', [0, -0.41, 0]],
  ['upperLegR', 'hips', [-0.1, -0.06, 0]],
  ['lowerLegR', 'upperLegR', [0, -0.42, 0]],
  ['footR', 'lowerLegR', [0, -0.41, 0]],
  ['cape1', 'chest', [0, 0.27, -0.16]],
  ['cape2', 'cape1', [0, -0.3, 0]],
  ['cape3', 'cape2', [0, -0.3, 0]],
];
export const HIP_HEIGHT = 0.95;
// Bones driven by clips. Cape and offhand are left to procedural code.
const ANIM_BONES = BONES.map((b) => b[0]).filter((n) => !n.startsWith('cape') && n !== 'offhand');

// ---------------------------------------------------------------- poses
const STANCE = {
  hips: [0, -14, 0], spine: [6, 0, 0], chest: [4, 12, 0], neck: [0, -4, 0], head: [-4, -6, 0],
  upperArmR: [-34, 22, 8], lowerArmR: [-62, 0, 0], handR: [0, 0, 0], weapon: [58, -8, 0],
  upperArmL: [-40, -34, 0], lowerArmL: [-58, 0, 0], handL: [0, 0, 0],
  upperLegL: [-20, 8, 6], lowerLegL: [26, 0, 0], footL: [-6, 0, 0],
  upperLegR: [12, -6, -6], lowerLegR: [18, 0, 0], footR: [-26, 0, 0],
  hipsY: -0.05,
};
const RELAXED = {
  spine: [3, 0, 0], chest: [0, 0, 0], head: [2, 0, 0],
  upperArmR: [-8, 0, 10], lowerArmR: [-22, 0, 0], weapon: [18, 0, 0],
  upperArmL: [2, 0, -8], lowerArmL: [-12, 0, 0],
  upperLegL: [-3, 0, 3], lowerLegL: [4, 0, 0], footL: [-1, 0, 0],
  upperLegR: [3, 0, -3], lowerLegR: [4, 0, 0], footR: [-7, 0, 0],
};
const GUARD_HIGH = { // enemy guard: blade raised to the right shoulder (hasso)
  hips: [0, -10, 0], spine: [5, 0, 0], chest: [0, 10, 0], head: [0, -8, 0],
  upperArmR: [-70, -20, 18], lowerArmR: [-80, 0, 0], weapon: [20, 0, 0],
  upperArmL: [-55, -40, 0], lowerArmL: [-80, 0, 0],
  upperLegL: [-18, 8, 6], lowerLegL: [24, 0, 0], footL: [-6, 0, 0],
  upperLegR: [12, -6, -6], lowerLegR: [18, 0, 0], footR: [-28, 0, 0],
  hipsY: -0.05,
};
const BLOCK = {
  hips: [0, -8, 0], spine: [8, 0, 0], chest: [2, 6, 0], head: [-8, -4, 0],
  upperArmR: [-84, 18, 0], lowerArmR: [-46, 0, 0], weapon: [0, 96, 0],
  upperArmL: [-96, -40, 0], lowerArmL: [-50, 0, 0],
  upperLegL: [-24, 8, 8], lowerLegL: [34, 0, 0], footL: [-10, 0, 0],
  upperLegR: [16, -6, -8], lowerLegR: [26, 0, 0], footR: [-36, 0, 0],
  hipsY: -0.09,
};

const merge = (...poses) => Object.assign({}, ...poses);
const with_ = (base, over) => {
  const out = { ...base };
  for (const k in over) out[k] = over[k];
  return out;
};

// ---------------------------------------------------------------- clip baking
const ease = {
  linear: (t) => t,
  smooth: (t) => t * t * (3 - 2 * t),
  in: (t) => t * t,
  out: (t) => 1 - (1 - t) * (1 - t),
};
function poseValue(pose, bone) {
  return pose[bone] || [0, 0, 0];
}
const _e = new THREE.Euler(0, 0, 0, 'YXZ');
const _q = new THREE.Quaternion();

/**
 * keys: [[time, pose, easeIntoThisKey?], ...]
 */
export function bakeClip(name, duration, keys, sub = 4) {
  // Expand keys with eased in-between samples.
  const samples = [];
  for (let i = 0; i < keys.length; i++) {
    const [t, pose] = keys[i];
    if (i > 0) {
      const [t0, p0] = keys[i - 1];
      const fn = ease[keys[i][2] || 'smooth'];
      for (let s = 1; s < sub; s++) {
        const u = s / sub;
        samples.push({ t: t0 + (t - t0) * u, a: p0, b: pose, w: fn(u) });
      }
    }
    samples.push({ t, a: pose, b: pose, w: 0 });
  }
  const times = samples.map((s) => s.t);
  const tracks = [];
  for (const bone of ANIM_BONES) {
    const values = [];
    let prev = null;
    for (const s of samples) {
      const a = poseValue(s.a, bone), b = poseValue(s.b, bone);
      _e.set((a[0] + (b[0] - a[0]) * s.w) * DEG, (a[1] + (b[1] - a[1]) * s.w) * DEG, (a[2] + (b[2] - a[2]) * s.w) * DEG, 'YXZ');
      _q.setFromEuler(_e);
      if (prev && prev.dot(_q) < 0) _q.set(-_q.x, -_q.y, -_q.z, -_q.w); // keep hemisphere for clean slerp
      values.push(_q.x, _q.y, _q.z, _q.w);
      prev = (prev || new THREE.Quaternion()).copy(_q);
    }
    tracks.push(new THREE.QuaternionKeyframeTrack(`${bone}.quaternion`, times, values));
  }
  const pos = [];
  for (const s of samples) {
    const ya = s.a.hipsY || 0, yb = s.b.hipsY || 0;
    const za = s.a.hipsZ || 0, zb = s.b.hipsZ || 0;
    pos.push(s.a.hipsX || 0, HIP_HEIGHT + ya + (yb - ya) * s.w, za + (zb - za) * s.w);
  }
  tracks.push(new THREE.VectorKeyframeTrack('hips.position', times, pos));
  return new THREE.AnimationClip(name, duration, tracks);
}

// ---------------------------------------------------------------- walking and running
// Ground speed in m/s at which each cycle was made, for a character of scale 1. character.js plays a
// cycle at (real speed / this speed), so that the feet never slide.
export const GAITS = { walk: 2.4, walkGuard: 2, run: 6.2, sprint: 9.4, runVillager: 5.6 };

// Clips that are made here even though the Blender file has older versions of them.
export const MADE_HERE = new Set([
  ...Object.keys(GAITS), 'dodge', 'backflip',
  // An arm that reaches out to the side turns away from the body: + for the left, - for the right.
  'dashSlash', 'defeat', 'e_combo', 'e_quick', 'e_slash', 'e_spin', 'e_sweep', 'e_thrust', 'fall',
  'heavy', 'hit', 'jump', 'knockdown', 'parry', 'roar', 'slash1', 'slash2', 'slash4',
  'slash5', 'special', 'sprintAttack', 'stagger', 'sumoCharge', 'sumoIdle', 'sumoPalm', 'sumoStomp', 'sumoWalk',
  'throw',
]);

const THIGH = 0.42, SHIN = 0.41, REACH = 0.826;
const ANKLE = 0.06, HEEL = 0.075, BALL = 0.17; // ankle above the sole, heel behind it, ball of the foot ahead of it
const curve = (pts, u) => { // smooth curve through [u, value] points
  let i = 0;
  while (i < pts.length - 2 && u > pts[i + 1][0]) i++;
  const slope = (j) => { const a = pts[Math.max(0, j - 1)], b = pts[Math.min(pts.length - 1, j + 1)]; return (b[1] - a[1]) / (b[0] - a[0]); };
  const [u0, a] = pts[i], [u1, b] = pts[i + 1], w = u1 - u0, t = (u - u0) / w, t2 = t * t, t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * a + (t3 - 2 * t2 + t) * w * slope(i) + (3 * t2 - 2 * t3) * b + (t3 - t2) * w * slope(i + 1);
};

// Where the ankle is at phase p of its step (0 = the foot lands), and how far the toes point down.
function footPath(g, p) {
  const T = g.period, D = g.duty;
  const planted = (u) => { // u: 0..1 from landing to leaving the ground
    const z = g.land - g.speed * D * T * u;
    const pitch = curve([[0, g.strike], [0.18, 0], [g.heelOff, 0], [1, g.push]], u);
    const a = pitch * DEG, s = Math.sin(a), c = Math.cos(a);
    // Toes up: the foot turns over its heel. Toes down: over the ball of the foot.
    return pitch < 0 ? { z: z - HEEL + ANKLE * s + HEEL * c, y: ANKLE * c - HEEL * s, pitch } : { z: z + BALL + ANKLE * s - BALL * c, y: ANKLE * c + BALL * s, pitch };
  };
  if (p <= D) return planted(p / D);
  const u = (p - D) / (1 - D), a = planted(1), b = planted(0), u2 = u * u, u3 = u2 * u;
  const back = -g.speed * (1 - D) * T;
  return {
    z: (2 * u3 - 3 * u2 + 1) * a.z + (u3 - 2 * u2 + u) * back * g.follow + (3 * u2 - 2 * u3) * b.z + (u3 - u2) * back * g.reach,
    y: a.y + (b.y - a.y) * ease.smooth(u) + g.lift * Math.sin(Math.PI * Math.pow(u, g.liftAt)),
    pitch: curve([[0, g.push], ...g.swing, [1, g.strike]], u),
  };
}

const _m = new THREE.Matrix4(), _x = new THREE.Vector3(), _y = new THREE.Vector3(), _z = new THREE.Vector3(), _d = new THREE.Vector3();
const X = new THREE.Vector3(1, 0, 0);
const toEuler = (q) => { _e.setFromQuaternion(q, 'YXZ'); return [_e.x / DEG, _e.y / DEG, _e.z / DEG]; };

/**
 * A walk or run made from where the feet go: they stay where they land, roll from heel to toe and
 * push off, and the legs are bent to follow them (inverse kinematics). Angles in degrees, metres.
 *   duty: part of the cycle that a foot is on the ground    land: how far ahead of the hips it lands
 *   strike, push: toe angle when landing and leaving        heelOff: when the heel comes up (0..1)
 *   swing: toe angle while the foot is in the air           lift, liftAt: how high it goes, and when
 *   follow, reach: how much it trails and pulls back        bob: rise (+) or dip (-) over the planted foot
 */
function stride(name, g) {
  g = { speed: GAITS[name], heelOff: 0.55, follow: 0.3, reach: 0.3, width: 0.08, toeOut: 5, roll: 3, sway: 0.012, liftAt: 0.7, elbow: 14, swordArm: 0.4, base: {}, ...g };
  const n = 24, keys = [], arm = g.arms;
  for (let i = 0; i <= n; i++) {
    const p = i / n, fwd = Math.cos(TAU * p), over = Math.cos(TAU * (p - g.duty / 2)), twice = Math.cos(2 * TAU * (p - g.duty / 2));
    const pose = { ...g.base }, base = (k) => g.base[k] || [0, 0, 0];
    // Hips turn with the leading leg and tip over the planted one; the chest turns against them.
    pose.hips = [g.lean * 0.3, -g.twist * fwd, g.roll * over];
    pose.hipsX = g.sway * over;
    pose.hipsY = -g.crouch + g.bob * twice;
    pose.spine = [g.lean * 0.7 + g.lean * 0.08 * twice, g.twist * 0.9 * fwd, -g.roll * 0.7 * over];
    const c = base('chest'), h = base('head'), turn = g.chest ?? g.twist;
    pose.chest = [c[0], c[1] + turn * fwd, c[2] - g.roll * 0.4 * over];
    pose.head = [h[0], h[1] - turn * 0.9 * fwd, h[2]];
    // Arms swing against the legs, and the elbow closes as the arm comes forward.
    const s = Math.cos(TAU * (p - 0.03)) * g.arm;
    pose.upperArmL = [arm.upperArmL[0] + s, arm.upperArmL[1], arm.upperArmL[2]];
    pose.lowerArmL = [arm.lowerArmL[0] + (s / (g.arm || 1)) * g.elbow, 0, 0];
    pose.upperArmR = [arm.upperArmR[0] - s * g.swordArm, arm.upperArmR[1], arm.upperArmR[2]];
    pose.lowerArmR = [arm.lowerArmR[0] - (s / (g.arm || 1)) * g.elbow * g.swordArm, 0, 0];
    pose.weapon = arm.weapon;
    const hips = new THREE.Quaternion().setFromEuler(_e.set(pose.hips[0] * DEG, pose.hips[1] * DEG, pose.hips[2] * DEG, 'YXZ'));
    for (const [side, sx, ph] of [['L', 1, p % 1], ['R', -1, (p + 0.5) % 1]]) {
      const f = footPath(g, ph);
      const foot = new THREE.Quaternion().setFromEuler(_e.set(f.pitch * DEG, sx * g.toeOut * DEG, 0, 'YXZ'));
      // From the hip joint to the ankle.
      _y.set(sx * 0.1, -0.06, 0).applyQuaternion(hips).add(_x.set(pose.hipsX, HIP_HEIGHT + pose.hipsY, 0));
      _d.set(sx * g.width, f.y, f.z).sub(_y);
      const len = clamp(_d.length(), 0.2, REACH);
      _d.normalize();
      const thighIn = Math.acos(clamp((THIGH * THIGH + len * len - SHIN * SHIN) / (2 * THIGH * len), -1, 1));
      const knee = Math.PI - Math.acos(clamp((THIGH * THIGH + SHIN * SHIN - len * len) / (2 * THIGH * SHIN), -1, 1));
      _z.set(Math.sin(sx * g.toeOut * DEG), 0, Math.cos(sx * g.toeOut * DEG));
      // A leg stretched far forward or back still needs a clear "sideways" axis for its knee.
      _x.crossVectors(_z, _d).normalize();
      _y.copy(_d).negate();
      _z.crossVectors(_x, _y);
      const thigh = new THREE.Quaternion().setFromRotationMatrix(_m.makeBasis(_x, _y, _z)).multiply(_q.setFromAxisAngle(X, -thighIn));
      pose[`upperLeg${side}`] = toEuler(hips.clone().invert().multiply(thigh));
      pose[`lowerLeg${side}`] = [knee / DEG, 0, 0];
      pose[`foot${side}`] = toEuler(thigh.multiply(_q.setFromAxisAngle(X, knee)).invert().multiply(foot));
    }
    keys.push([p * g.period, pose, 'linear']);
  }
  return bakeClip(name, g.period, keys, 1);
}

// Body parts that can touch the ground in a roll: bone, offset, radius.
const TOUCH = [
  ['head', [0, 0.1, 0], 0.14], ['chest', [0, 0.16, -0.02], 0.19], ['spine', [0, 0.04, -0.02], 0.17], ['hips', [0, -0.02, -0.03], 0.16],
  ['lowerLegL', [0, 0, 0], 0.07], ['lowerLegR', [0, 0, 0], 0.07], ['lowerArmL', [0, 0, 0], 0.06], ['lowerArmR', [0, 0, 0], 0.06], ['handL', [0, -0.04, 0], 0.05], ['handR', [0, -0.04, 0], 0.05],
  ...['footL', 'footR'].flatMap((f) => [[f, [0, -0.06, -0.075], 0], [f, [0, -0.06, 0.19], 0]]),
];
const SIDEWAYS = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -Math.PI / 2);

/**
 * A roll or flip that runs smoothly through all keys, without stopping at each one. Its height isn't
 * keyed: the lowest body part rests on the ground. Curves over time ([[time, value], ...]):
 *   ground: 1 = resting on the ground, 0 = the height in the keys    lift: metres above the ground
 *   flat: 1 = the sword is held straight out to the side, so that it never cuts through the ground
 */
function tumble(name, duration, keys, { ground, lift = [[0, 0], [duration, 0]], flat }) {
  const rig = {};
  for (const [bone, parent, pos] of BONES) {
    const o = rig[bone] = new THREE.Object3D();
    o.position.fromArray(pos);
    o.rotation.order = 'YXZ';
    if (parent) rig[parent].add(o);
  }
  const at = (t, get) => curve(keys.map(([k, pose]) => [k, get(pose)]), t);
  const n = Math.round(duration * 48), out = [], v = new THREE.Vector3(), q = new THREE.Quaternion();
  for (let i = 0; i <= n; i++) {
    const t = (i / n) * duration, pose = {};
    for (const bone of ANIM_BONES) {
      pose[bone] = [0, 1, 2].map((axis) => at(t, (p) => poseValue(p, bone)[axis]));
      rig[bone].rotation.set(pose[bone][0] * DEG, pose[bone][1] * DEG, pose[bone][2] * DEG);
    }
    rig.hips.position.y = 0;
    rig.hips.updateMatrixWorld(true);
    let low = Infinity;
    for (const [bone, off, r] of TOUCH) low = Math.min(low, rig[bone].localToWorld(v.fromArray(off)).y - r);
    const rest = clamp(curve(ground, t), 0, 1), own = at(t, (p) => p.hipsY || 0);
    pose.hipsY = own + (-low - HIP_HEIGHT + curve(lift, t) - own) * rest;
    rig.handR.getWorldQuaternion(q).invert().multiply(SIDEWAYS);
    pose.weapon = toEuler(rig.weapon.quaternion.clone().slerp(q, clamp(curve(flat, t), 0, 1)));
    out.push([t, pose, 'linear']);
  }
  return bakeClip(name, duration, out, 1);
}

// Sidestepping: a simple swing of the legs.
function gait(name, { period, stride, knee, lean, bob, armSwing, base, armBase = {}, hipsTwist = 6, crouch = 0 }) {
  const keys = [];
  const n = 8;
  for (let i = 0; i <= n; i++) {
    const p = i / n;
    const pose = { ...base };
    const leg = (ph) => {
      const a = Math.sin(TAU * ph);
      const thigh = -stride * a;
      const k = knee * Math.max(0, Math.cos(TAU * ph - 0.6)) + 6;
      return [thigh, k, -(thigh + k) * 0.55];
    };
    const [tl, kl, fl] = leg(p);
    const [tr, kr, fr] = leg(p + 0.5);
    pose.upperLegL = [tl, 0, 3]; pose.lowerLegL = [kl, 0, 0]; pose.footL = [fl, 0, 0];
    pose.upperLegR = [tr, 0, -3]; pose.lowerLegR = [kr, 0, 0]; pose.footR = [fr, 0, 0];
    pose.spine = [lean, Math.sin(TAU * p) * hipsTwist * 0.5, 0];
    pose.hips = [0, -Math.sin(TAU * p) * hipsTwist, 0];
    pose.hipsY = -crouch - bob * Math.abs(Math.cos(TAU * p));
    const s = Math.sin(TAU * p) * armSwing;
    pose.upperArmL = [(armBase.upperArmL?.[0] ?? 0) + s, armBase.upperArmL?.[1] ?? 0, armBase.upperArmL?.[2] ?? -8];
    pose.lowerArmL = armBase.lowerArmL || [-25, 0, 0];
    if (armBase.upperArmR) pose.upperArmR = [armBase.upperArmR[0] - s * 0.35, armBase.upperArmR[1], armBase.upperArmR[2]];
    if (armBase.lowerArmR) pose.lowerArmR = armBase.lowerArmR;
    if (armBase.weapon) pose.weapon = armBase.weapon;
    keys.push([p * period, pose, 'linear']);
  }
  return bakeClip(name, period, keys, 2);
}

// ---------------------------------------------------------------- library
let LIB = null;
export function clipLibrary() {
  if (LIB) return LIB;
  const C = {};
  const add = (clip) => (C[clip.name] = clip);

  // Idle and stances
  add(bakeClip('idle', 2.4, [
    [0, STANCE],
    [1.2, with_(STANCE, { chest: [7, 12, 0], hipsY: -0.065, upperArmR: [-32, 22, 8], weapon: [60, -8, 0] })],
    [2.4, STANCE],
  ]));
  add(bakeClip('idleRelaxed', 3, [
    [0, RELAXED], [1.5, with_(RELAXED, { chest: [3, 0, 0], hipsY: -0.012 })], [3, RELAXED],
  ]));
  add(bakeClip('guard', 2, [
    [0, GUARD_HIGH], [1, with_(GUARD_HIGH, { chest: [3, 12, 0], hipsY: -0.07 })], [2, GUARD_HIGH],
  ]));

  // Locomotion
  // Walking and running are made here and not in the Blender file: they need exact foot placement.
  const guardArms = { upperArmR: [-70, -20, 18], lowerArmR: [-80, 0, 0], weapon: [20, 0, 0], upperArmL: [-55, -40, 0], lowerArmL: [-80, 0, 0] };
  const runArms = { upperArmR: [-30, 20, 10], lowerArmR: [-60, 0, 0], weapon: [50, 0, 0], upperArmL: [0, 0, -10], lowerArmL: [-40, 0, 0] };
  add(stride('walk', {
    period: 0.72, duty: 0.52, land: 0.37, strike: -20, push: 46, swing: [[0.3, 32], [0.7, -10]], lift: 0.08, crouch: 0.03, bob: 0.014,
    lean: 4, twist: 7, arm: 22, base: { chest: [2, 6, 0], head: [-4, -4, 0] }, arms: runArms,
  }));
  add(stride('run', {
    period: 0.6, duty: 0.23, land: 0.29, strike: -7, push: 58, swing: [[0.3, 74], [0.7, 16]], lift: 0.36, liftAt: 0.62, crouch: 0.055, bob: -0.028, heelOff: 0.4,
    lean: 15, twist: 11, arm: 40, elbow: 22, width: 0.06, base: { chest: [4, 4, 0], head: [-13, -2, 0] }, arms: { ...runArms, lowerArmL: [-68, 0, 0] },
  }));
  add(stride('sprint', {
    period: 0.5, duty: 0.17, land: 0.27, strike: 4, push: 64, swing: [[0.3, 84], [0.7, 24]], lift: 0.47, liftAt: 0.62, crouch: 0.09, bob: -0.03, heelOff: 0.3,
    lean: 27, twist: 13, arm: 54, elbow: 20, swordArm: 0.22, width: 0.045, base: { chest: [6, 0, 0], head: [-24, 0, 0] },
    arms: { upperArmR: [38, 0, -16], lowerArmR: [-30, 0, 0], weapon: [120, 0, 0], upperArmL: [0, 0, -10], lowerArmL: [-82, 0, 0] },
  }));
  add(stride('walkGuard', {
    period: 0.78, duty: 0.55, land: 0.38, strike: -14, push: 38, swing: [[0.3, 24], [0.7, -8]], lift: 0.08, crouch: 0.055, bob: 0.01,
    lean: 7, twist: 5, chest: 3, arm: 4, elbow: 3, base: { chest: [2, 10, 0], head: [-3, -8, 0] }, arms: guardArms,
  }));
  add(gait('strafe', { period: 0.9, stride: 14, knee: 26, lean: 4, bob: 0.02, armSwing: 4, base: { chest: [2, 10, 0], hips: [0, 40, 0], head: [0, -40, 0] }, armBase: guardArms, crouch: 0.06 }));
  add(stride('runVillager', {
    period: 0.58, duty: 0.25, land: 0.29, strike: -6, push: 56, swing: [[0.3, 68], [0.7, 14]], lift: 0.3, liftAt: 0.62, crouch: 0.065, bob: -0.026, heelOff: 0.4,
    lean: 12, twist: 11, arm: 44, elbow: 16, swordArm: 1, width: 0.06, base: { head: [-9, 0, 0] },
    arms: { upperArmR: [0, 0, 10], lowerArmR: [-62, 0, 0], weapon: [0, 0, 0], upperArmL: [0, 0, -8], lowerArmL: [-62, 0, 0] },
  }));

  // Airborne
  add(bakeClip('jump', 0.45, [
    [0, with_(STANCE, { hipsY: -0.14, upperLegL: [-30, 0, 4], lowerLegL: [50, 0, 0], upperLegR: [10, 0, -4], lowerLegR: [40, 0, 0] })],
    [0.18, with_(STANCE, { upperLegL: [-60, 0, 4], lowerLegL: [80, 0, 0], footL: [-10, 0, 0], upperLegR: [-10, 0, -4], lowerLegR: [60, 0, 0], footR: [10, 0, 0], upperArmL: [-60, -20, 30], chest: [-4, 10, 0] }), 'out'],
    [0.45, with_(STANCE, { upperLegL: [-45, 0, 4], lowerLegL: [60, 0, 0], upperLegR: [-5, 0, -4], lowerLegR: [40, 0, 0], upperArmL: [-40, -20, 40] })],
  ]));
  add(bakeClip('fall', 0.8, [
    [0, with_(STANCE, { upperLegL: [-35, 0, 6], lowerLegL: [40, 0, 0], upperLegR: [-5, 0, -6], lowerLegR: [30, 0, 0], upperArmL: [-30, -20, 50], chest: [-6, 10, 0] })],
    [0.4, with_(STANCE, { upperLegL: [-28, 0, 6], lowerLegL: [30, 0, 0], upperLegR: [-12, 0, -6], lowerLegR: [40, 0, 0], upperArmL: [-36, -20, 56], chest: [-6, 10, 0] })],
    [0.8, with_(STANCE, { upperLegL: [-35, 0, 6], lowerLegL: [40, 0, 0], upperLegR: [-5, 0, -6], lowerLegR: [30, 0, 0], upperArmL: [-30, -20, 50], chest: [-6, 10, 0] })],
  ]));
  add(bakeClip('land', 0.3, [
    [0, with_(STANCE, { hipsY: -0.22, upperLegL: [-50, 8, 8], lowerLegL: [80, 0, 0], footL: [-30, 0, 0], upperLegR: [-10, -6, -8], lowerLegR: [70, 0, 0], footR: [-60, 0, 0], spine: [20, 0, 0] })],
    [0.3, STANCE],
  ]));

  // ---- Player sword work. Comments give the hit window used by combat.js.
  const R = (o) => with_(STANCE, o);
  // slash1: diagonal cut from upper right to lower left. Hit 0.12-0.24.
  add(bakeClip('slash1', 0.52, [
    [0, STANCE],
    [0.08, R({ chest: [-4, -42, 0], spine: [0, -10, 0], upperArmR: [-150, -40, -10], lowerArmR: [-30, 0, 0], weapon: [40, 0, 0], upperArmL: [-70, -50, 0], lowerArmL: [-70, 0, 0] }), 'out'],
    [0.17, R({ chest: [10, 8, 0], upperArmR: [-85, 15, 0], lowerArmR: [-8, 0, 0], weapon: [86, 0, 0], upperArmL: [-40, -20, 30], lowerArmL: [-40, 0, 0], upperLegL: [-34, 8, 6], lowerLegL: [40, 0, 0], hipsY: -0.1, hipsZ: 0.08 }), 'in'],
    [0.26, R({ chest: [16, 44, 0], spine: [8, 10, 0], upperArmR: [-30, 70, 0], lowerArmR: [-14, 0, 0], weapon: [84, 0, 0], upperArmL: [-20, -10, 40], lowerArmL: [-30, 0, 0], upperLegL: [-38, 8, 6], lowerLegL: [46, 0, 0], hipsY: -0.13, hipsZ: 0.1 })],
    [0.52, STANCE],
  ]));
  // slash2: rising backhand from lower left to upper right. Hit 0.12-0.24.
  add(bakeClip('slash2', 0.52, [
    [0, R({ chest: [12, 40, 0], upperArmR: [-30, 70, 0], lowerArmR: [-14, 0, 0], weapon: [84, 0, 0] })],
    [0.08, R({ chest: [14, 50, 0], spine: [6, 10, 0], upperArmR: [-20, 80, 0], lowerArmR: [-20, 0, 0], weapon: [80, 20, 0], upperArmL: [-30, -10, 40] }), 'out'],
    [0.17, R({ chest: [4, 0, 0], upperArmR: [-95, -5, 0], lowerArmR: [-4, 0, 0], weapon: [90, 0, 0], upperArmL: [-30, 0, 50], upperLegR: [-24, -6, -6], lowerLegR: [36, 0, 0], footR: [-12, 0, 0], hipsY: -0.08, hipsZ: 0.08 }), 'in'],
    [0.26, R({ chest: [-6, -46, 0], spine: [-4, -10, 0], upperArmR: [-150, -60, 0], lowerArmR: [-10, 0, 0], weapon: [80, 0, 0], upperArmL: [-30, 0, 60], upperLegR: [-24, -6, -6], lowerLegR: [36, 0, 0], footR: [-12, 0, 0], hipsY: -0.08, hipsZ: 0.1 })],
    [0.52, STANCE],
  ]));
  // slash3: overhead cleave. Hit 0.24-0.34.
  add(bakeClip('slash3', 0.72, [
    [0, STANCE],
    [0.16, R({ chest: [-14, 4, 0], spine: [-6, 0, 0], upperArmR: [-176, 10, 0], lowerArmR: [-30, 0, 0], weapon: [50, 0, 0], upperArmL: [-170, -20, 0], lowerArmL: [-40, 0, 0], head: [-10, 0, 0], hipsY: 0.02 }), 'out'],
    [0.27, R({ chest: [26, 0, 0], spine: [14, 0, 0], upperArmR: [-70, 6, 0], lowerArmR: [-6, 0, 0], weapon: [96, 0, 0], upperArmL: [-74, -14, 0], lowerArmL: [-10, 0, 0], upperLegL: [-46, 8, 6], lowerLegL: [54, 0, 0], footL: [-8, 0, 0], upperLegR: [26, -6, -6], lowerLegR: [30, 0, 0], hipsY: -0.2, hipsZ: 0.16 }), 'in'],
    [0.4, R({ chest: [30, 0, 0], spine: [16, 0, 0], upperArmR: [-40, 6, 0], lowerArmR: [-4, 0, 0], weapon: [100, 0, 0], upperArmL: [-46, -14, 0], lowerArmL: [-10, 0, 0], upperLegL: [-46, 8, 6], lowerLegL: [54, 0, 0], footL: [-8, 0, 0], upperLegR: [26, -6, -6], lowerLegR: [30, 0, 0], hipsY: -0.22, hipsZ: 0.16 })],
    [0.72, STANCE],
  ]));
  // slash4: spinning horizontal cut (combo upgrade). Hit 0.1-0.42.
  const spinArm = { upperArmR: [-88, -70, 0], lowerArmR: [-6, 0, 0], weapon: [88, 0, 0], upperArmL: [-60, 30, 40], lowerArmL: [-30, 0, 0], hipsY: -0.12, upperLegL: [-26, 0, 8], lowerLegL: [36, 0, 0], upperLegR: [10, 0, -8], lowerLegR: [30, 0, 0] };
  add(bakeClip('slash4', 0.62, [
    [0, STANCE],
    [0.08, R({ ...spinArm, hips: [0, -40, 0], chest: [6, -30, 0] }), 'out'],
    [0.2, R({ ...spinArm, hips: [0, 80, 0], chest: [6, 0, 0] }), 'linear'],
    [0.31, R({ ...spinArm, hips: [0, 200, 0], chest: [6, 0, 0] }), 'linear'],
    [0.42, R({ ...spinArm, hips: [0, 320, 0], chest: [6, 10, 0] }), 'linear'],
    [0.62, R({ hips: [0, 346, 0] })],
  ]));
  // slash5: lunging thrust finisher. Hit 0.18-0.3.
  add(bakeClip('slash5', 0.66, [
    [0, STANCE],
    [0.14, R({ chest: [-4, 30, 0], upperArmR: [-40, 50, 0], lowerArmR: [-80, 0, 0], weapon: [20, 0, 0], upperArmL: [-70, -10, 0], lowerArmL: [-50, 0, 0], hipsY: -0.08, hipsZ: -0.06 }), 'out'],
    [0.24, R({ chest: [18, -6, 0], spine: [12, 0, 0], upperArmR: [-88, 0, 0], lowerArmR: [0, 0, 0], weapon: [92, 0, 0], upperArmL: [-20, 0, 40], lowerArmL: [-20, 0, 0], upperLegL: [-56, 8, 6], lowerLegL: [60, 0, 0], footL: [-6, 0, 0], upperLegR: [36, -6, -6], lowerLegR: [14, 0, 0], footR: [-30, 0, 0], hipsY: -0.22, hipsZ: 0.24 }), 'in'],
    [0.38, R({ chest: [18, -6, 0], spine: [12, 0, 0], upperArmR: [-90, 0, 0], lowerArmR: [0, 0, 0], weapon: [92, 0, 0], upperArmL: [-20, 0, 40], upperLegL: [-56, 8, 6], lowerLegL: [60, 0, 0], upperLegR: [36, -6, -6], lowerLegR: [14, 0, 0], hipsY: -0.22, hipsZ: 0.24 })],
    [0.66, STANCE],
  ]));
  // heavy: charged two-handed horizontal sweep. Hit 0.42-0.58.
  add(bakeClip('heavy', 0.98, [
    [0, STANCE],
    [0.3, R({ hips: [0, -40, 0], chest: [0, -70, 0], spine: [4, -20, 0], upperArmR: [-80, -90, 0], lowerArmR: [-20, 0, 0], weapon: [70, 0, 0], upperArmL: [-90, -110, 0], lowerArmL: [-40, 0, 0], upperLegL: [-26, 8, 10], lowerLegL: [44, 0, 0], upperLegR: [20, -6, -10], lowerLegR: [40, 0, 0], footR: [-50, 0, 0], hipsY: -0.16 }), 'out'],
    [0.4, R({ hips: [0, -46, 0], chest: [0, -76, 0], spine: [4, -22, 0], upperArmR: [-84, -96, 0], lowerArmR: [-16, 0, 0], weapon: [74, 0, 0], upperArmL: [-90, -116, 0], lowerArmL: [-40, 0, 0], upperLegL: [-28, 8, 10], lowerLegL: [48, 0, 0], upperLegR: [20, -6, -10], lowerLegR: [42, 0, 0], footR: [-50, 0, 0], hipsY: -0.18 })],
    [0.5, R({ hips: [0, 10, 0], chest: [10, 10, 0], upperArmR: [-88, 0, 0], lowerArmR: [-2, 0, 0], weapon: [90, 0, 0], upperArmL: [-80, -40, 0], lowerArmL: [-20, 0, 0], upperLegL: [-44, 8, 8], lowerLegL: [50, 0, 0], upperLegR: [30, -6, -8], lowerLegR: [24, 0, 0], footR: [-40, 0, 0], hipsY: -0.2, hipsZ: 0.18 }), 'in'],
    [0.6, R({ hips: [0, 50, 0], chest: [14, 60, 0], upperArmR: [-70, 90, 0], lowerArmR: [-6, 0, 0], weapon: [88, 0, 0], upperArmL: [-40, 20, 40], lowerArmL: [-20, 0, 0], upperLegL: [-46, 8, 8], lowerLegL: [52, 0, 0], upperLegR: [30, -6, -8], lowerLegR: [24, 0, 0], footR: [-40, 0, 0], hipsY: -0.22, hipsZ: 0.2 })],
    [0.98, STANCE],
  ]));
  // sprintAttack: dashing thrust. Hit 0.06-0.32.
  add(bakeClip('sprintAttack', 0.6, [
    [0, R({ chest: [20, 0, 0], upperArmR: [30, 0, -16], weapon: [120, 0, 0], hipsY: -0.1 })],
    [0.1, R({ chest: [24, -8, 0], spine: [14, 0, 0], upperArmR: [-90, 0, 0], lowerArmR: [0, 0, 0], weapon: [92, 0, 0], upperArmL: [10, 0, 50], lowerArmL: [-20, 0, 0], upperLegL: [-60, 8, 6], lowerLegL: [64, 0, 0], upperLegR: [40, -6, -6], lowerLegR: [20, 0, 0], footR: [-30, 0, 0], hipsY: -0.24, hipsZ: 0.24 }), 'in'],
    [0.34, R({ chest: [24, -8, 0], spine: [14, 0, 0], upperArmR: [-92, 0, 0], lowerArmR: [0, 0, 0], weapon: [92, 0, 0], upperArmL: [10, 0, 50], upperLegL: [-60, 8, 6], lowerLegL: [64, 0, 0], upperLegR: [40, -6, -6], lowerLegR: [20, 0, 0], hipsY: -0.24, hipsZ: 0.24 })],
    [0.6, STANCE],
  ]));
  // jumpAttack: plunging downward strike. Hit 0.16-0.34.
  add(bakeClip('jumpAttack', 0.5, [
    [0, R({ upperArmR: [-178, 0, 0], lowerArmR: [-20, 0, 0], weapon: [40, 0, 0], upperArmL: [-170, -10, 0], chest: [-14, 0, 0], upperLegL: [-60, 0, 6], lowerLegL: [90, 0, 0], upperLegR: [-30, 0, -6], lowerLegR: [90, 0, 0] })],
    [0.2, R({ upperArmR: [-40, 0, 0], lowerArmR: [0, 0, 0], weapon: [110, 0, 0], upperArmL: [-40, -10, 0], chest: [34, 0, 0], spine: [16, 0, 0], upperLegL: [-70, 8, 8], lowerLegL: [100, 0, 0], footL: [-30, 0, 0], upperLegR: [10, -6, -8], lowerLegR: [100, 0, 0], hipsY: -0.32 }), 'in'],
    [0.36, R({ upperArmR: [-30, 0, 0], weapon: [112, 0, 0], upperArmL: [-30, -10, 0], chest: [36, 0, 0], spine: [16, 0, 0], upperLegL: [-70, 8, 8], lowerLegL: [100, 0, 0], upperLegR: [10, -6, -8], lowerLegR: [100, 0, 0], hipsY: -0.34 })],
    [0.5, STANCE],
  ]));

  // Defence
  add(bakeClip('block', 1.2, [[0, BLOCK], [0.6, with_(BLOCK, { hipsY: -0.1, chest: [4, 6, 0] })], [1.2, BLOCK]]));
  add(bakeClip('blockHit', 0.32, [
    [0, BLOCK],
    [0.06, with_(BLOCK, { chest: [-14, 10, 0], spine: [-6, 0, 0], head: [-16, 0, 0], hipsZ: -0.1, hipsY: -0.12 }), 'out'],
    [0.32, BLOCK],
  ]));
  add(bakeClip('parry', 0.42, [
    [0, BLOCK],
    [0.06, with_(BLOCK, { upperArmR: [-120, 60, 0], weapon: [80, 40, 0], chest: [-6, 30, 0] }), 'out'],
    [0.2, R({ upperArmR: [-60, -50, 0], weapon: [86, 0, 0], chest: [6, -30, 0], upperArmL: [-30, 0, 40] })],
    [0.42, STANCE],
  ]));
  // dodge: forward roll. Invulnerable roughly 0.05-0.36.
  // Hips turn 360 degrees in all, so the last key says 360 and not 0: going back to 0 would spin him back up.
  const tuck = { spine: [38, 0, 0], chest: [26, 0, 0], head: [34, 0, 0], upperLegL: [-112, 4, 6], lowerLegL: [128, 0, 0], footL: [20, 0, 0], upperLegR: [-98, -4, -6], lowerLegR: [122, 0, 0], footR: [20, 0, 0], upperArmR: [-58, -10, 16], lowerArmR: [-78, 0, 0], upperArmL: [-66, -24, -6], lowerArmL: [-88, 0, 0] };
  add(tumble('dodge', 0.5, [
    [0, R({ spine: [22, 0, 0], hipsY: -0.14 })],
    [0.08, { ...tuck, hips: [52, -6, 0], upperLegL: [-62, 4, 6], lowerLegL: [92, 0, 0], upperLegR: [-14, -4, -6], lowerLegR: [48, 0, 0], footR: [36, 0, 0], upperArmR: [-104, -8, 18], lowerArmR: [-34, 0, 0], upperArmL: [-118, -16, -6], lowerArmL: [-30, 0, 0] }],
    [0.17, { ...tuck, hips: [146, -4, 0] }],
    [0.26, { ...tuck, hips: [232, 0, 0] }],
    [0.34, { ...tuck, hips: [304, 0, 0], spine: [30, 0, 0], chest: [16, 0, 0], head: [16, 0, 0], upperLegL: [-104, 4, 6], lowerLegL: [116, 0, 0], footL: [0, 0, 0] }],
    [0.42, R({ hips: [350, -8, 0], spine: [20, 0, 0], chest: [10, 6, 0], head: [-10, 0, 0], upperLegL: [-68, 8, 6], lowerLegL: [92, 0, 0], footL: [-14, 0, 0], upperLegR: [-26, -6, -6], lowerLegR: [84, 0, 0], footR: [-30, 0, 0], hipsY: -0.2 })],
    [0.5, with_(STANCE, { hips: [360, -14, 0] })],
  ], { ground: [[0, 0], [0.05, 1], [0.44, 1], [0.5, 0]], flat: [[0, 0], [0.07, 1], [0.34, 1], [0.44, 0], [0.5, 0]] }));
  // backstep for enemies: hop backward
  add(bakeClip('backstep', 0.45, [
    [0, GUARD_HIGH],
    [0.15, with_(GUARD_HIGH, { hipsY: 0.05, upperLegL: [10, 0, 6], lowerLegL: [50, 0, 0], upperLegR: [30, 0, -6], lowerLegR: [60, 0, 0], chest: [-8, 10, 0] }), 'out'],
    [0.3, with_(GUARD_HIGH, { hipsY: -0.12 })],
    [0.45, GUARD_HIGH],
  ]));
  add(tumble('backflip', 0.6, [
    [0, with_(GUARD_HIGH, { hipsY: -0.15 })],
    [0.1, with_(GUARD_HIGH, { hips: [-46, -8, 0], chest: [-10, 6, 0], head: [-14, 0, 0], upperLegL: [-30, 4, 6], lowerLegL: [50, 0, 0], upperLegR: [-4, -4, -6], lowerLegR: [30, 0, 0] })],
    [0.21, { ...tuck, hips: [-146, -4, 0] }],
    [0.32, { ...tuck, hips: [-236, 0, 0] }],
    [0.43, with_(GUARD_HIGH, { hips: [-322, -6, 0], spine: [18, 0, 0], upperLegL: [-52, 6, 6], lowerLegL: [60, 0, 0], upperLegR: [-18, -6, -6], lowerLegR: [48, 0, 0], hipsY: -0.05 })],
    [0.52, with_(GUARD_HIGH, { hips: [-356, -10, 0], spine: [14, 0, 0], upperLegL: [-46, 8, 6], lowerLegL: [66, 0, 0], footL: [-14, 0, 0], upperLegR: [-14, -6, -6], lowerLegR: [62, 0, 0], footR: [-34, 0, 0], hipsY: -0.16 })],
    [0.6, with_(GUARD_HIGH, { hips: [-360, -10, 0] })],
  ], { ground: [[0, 0], [0.05, 1], [0.54, 1], [0.6, 0]], lift: [[0, 0], [0.1, 0.3], [0.21, 0.62], [0.32, 0.56], [0.43, 0.22], [0.52, 0], [0.6, 0]], flat: [[0, 0], [0.16, 1], [0.32, 1], [0.45, 0], [0.6, 0]] }));

  // Reactions
  add(bakeClip('hit', 0.36, [
    [0, STANCE],
    [0.06, R({ chest: [-22, -10, 0], spine: [-8, 0, 0], head: [-20, 10, 0], upperArmL: [-20, 0, 40], upperArmR: [-10, 20, -20], weapon: [30, 0, 0], hipsZ: -0.08 }), 'out'],
    [0.36, STANCE],
  ]));
  add(bakeClip('stagger', 0.9, [
    [0, STANCE],
    [0.1, R({ chest: [-30, -20, 0], spine: [-12, 0, 0], head: [-26, 20, 0], upperArmL: [-40, 0, 70], upperArmR: [-20, 10, -40], weapon: [10, 0, 0], upperLegR: [30, 0, -6], lowerLegR: [30, 0, 0], hipsZ: -0.15, hipsY: -0.04 }), 'out'],
    [0.45, R({ chest: [10, -10, 0], spine: [10, 0, 0], head: [20, 0, 0], upperArmL: [-10, 0, 30], upperArmR: [-10, 10, -20], weapon: [20, 0, 0], upperLegL: [-30, 0, 6], lowerLegL: [50, 0, 0], hipsY: -0.14 })],
    [0.9, STANCE],
  ]));
  const down = { hips: [-84, 0, 0], hipsY: -0.78, spine: [-6, 0, 0], chest: [-4, 0, 0], head: [10, 20, 0], upperArmL: [-10, 0, 60], lowerArmL: [-20, 0, 0], upperArmR: [-10, 0, -60], lowerArmR: [-20, 0, 0], weapon: [0, 0, 0], upperLegL: [-10, 0, 10], lowerLegL: [20, 0, 0], upperLegR: [-30, 0, -10], lowerLegR: [50, 0, 0] };
  add(bakeClip('knockdown', 1.4, [
    [0, STANCE],
    [0.12, R({ chest: [-34, 0, 0], spine: [-20, 0, 0], head: [-20, 0, 0], upperArmL: [-60, 0, 70], upperArmR: [-60, 0, -70], hipsZ: -0.2, hipsY: 0.05 }), 'out'],
    [0.4, down, 'in'],
    [0.5, with_(down, { hipsY: -0.74, head: [0, 20, 0] }), 'out'],
    [0.95, down],
    [1.15, R({ hips: [20, 0, 0], hipsY: -0.5, upperLegL: [-90, 0, 6], lowerLegL: [130, 0, 0], upperLegR: [-20, 0, -6], lowerLegR: [100, 0, 0], spine: [30, 0, 0], upperArmL: [-20, 0, 20] })],
    [1.4, STANCE],
  ]));
  const kneel = { hips: [0, 0, 0], hipsY: -0.46, upperLegL: [-90, 0, 6], lowerLegL: [90, 0, 0], footL: [0, 0, 0], upperLegR: [0, 0, -6], lowerLegR: [100, 0, 0], footR: [40, 0, 0], spine: [20, 0, 0], chest: [14, 0, 0], head: [20, 0, 0], upperArmR: [-30, 0, 10], lowerArmR: [-10, 0, 0], weapon: [50, 0, 0], upperArmL: [-10, 0, -10] };
  add(bakeClip('defeat', 1.8, [
    [0, STANCE],
    [0.12, R({ chest: [-26, 0, 0], head: [-26, 0, 0], upperArmL: [-30, 0, 40], hipsZ: -0.08 }), 'out'],
    [0.6, kneel, 'in'],
    [1.0, with_(kneel, { spine: [30, 0, 0], chest: [20, 0, 0] })],
    [1.5, { ...kneel, hips: [70, 0, 0], hipsY: -0.78, hipsZ: 0.3, upperLegL: [-20, 0, 6], lowerLegL: [40, 0, 0], upperLegR: [10, 0, -6], lowerLegR: [20, 0, 0], upperArmL: [-150, 0, 20], upperArmR: [-150, 0, -20], spine: [0, 0, 0], chest: [0, 0, 0], head: [-20, 30, 0] }, 'in'],
    [1.8, { ...kneel, hips: [82, 0, 0], hipsY: -0.82, hipsZ: 0.32, upperLegL: [-12, 0, 6], lowerLegL: [20, 0, 0], upperLegR: [4, 0, -6], lowerLegR: [10, 0, 0], upperArmL: [-160, 0, 20], upperArmR: [-160, 0, -20], spine: [0, 0, 0], chest: [0, 0, 0], head: [-24, 40, 0] }],
  ]));
  add(bakeClip('kneel', 2, [[0, kneel], [1, with_(kneel, { hipsY: -0.47, chest: [16, 0, 0] })], [2, kneel]]));
  add(bakeClip('victory', 2.2, [
    [0, STANCE],
    [0.5, R({ upperArmR: [-176, 0, -6], lowerArmR: [-6, 0, 0], weapon: [70, 0, 0], chest: [-6, 0, 0], head: [-14, 0, 0], upperArmL: [0, 0, -14], lowerArmL: [-10, 0, 0], upperLegL: [-4, 0, 4], lowerLegL: [6, 0, 0], upperLegR: [4, 0, -4], lowerLegR: [6, 0, 0], footR: [-10, 0, 0], hipsY: 0, hips: [0, 0, 0] }), 'out'],
    [1.4, R({ upperArmR: [-176, 0, -6], lowerArmR: [-6, 0, 0], weapon: [70, 0, 0], chest: [-8, 0, 0], head: [-16, 0, 0], upperArmL: [0, 0, -14], lowerArmL: [-10, 0, 0], upperLegL: [-4, 0, 4], lowerLegL: [6, 0, 0], upperLegR: [4, 0, -4], lowerLegR: [6, 0, 0], footR: [-10, 0, 0], hipsY: 0, hips: [0, 0, 0] })],
    [2.2, RELAXED],
  ]));
  // special: crouched draw, then an explosive spinning release. Burst at 0.55.
  add(bakeClip('special', 1.2, [
    [0, STANCE],
    [0.35, R({ hips: [0, -30, 0], chest: [20, -40, 0], spine: [12, 0, 0], upperArmR: [20, -30, -20], lowerArmR: [-60, 0, 0], weapon: [110, 0, 0], upperArmL: [-40, -60, 0], lowerArmL: [-90, 0, 0], upperLegL: [-60, 8, 10], lowerLegL: [100, 0, 0], footL: [-30, 0, 0], upperLegR: [20, -6, -12], lowerLegR: [90, 0, 0], footR: [-60, 0, 0], hipsY: -0.36 }), 'out'],
    [0.45, R({ hips: [0, -34, 0], chest: [22, -44, 0], spine: [12, 0, 0], upperArmR: [24, -30, -20], lowerArmR: [-60, 0, 0], weapon: [110, 0, 0], upperArmL: [-40, -60, 0], lowerArmL: [-90, 0, 0], upperLegL: [-60, 8, 10], lowerLegL: [100, 0, 0], upperLegR: [20, -6, -12], lowerLegR: [90, 0, 0], footR: [-60, 0, 0], hipsY: -0.38 })],
    [0.55, R({ ...spinArm, hips: [0, 100, 0], chest: [0, 0, 0], hipsY: -0.1 }), 'in'],
    [0.68, R({ ...spinArm, hips: [0, 220, 0], chest: [0, 0, 0], hipsY: -0.06 }), 'linear'],
    [0.8, R({ ...spinArm, hips: [0, 340, 0], chest: [0, 0, 0], hipsY: -0.1 }), 'linear'],
    [1.2, R({ hips: [0, 346, 0] })],
  ]));

  // ---- Enemy attacks (longer, readable wind-ups). Hit windows in comments.
  const G = (o) => with_(GUARD_HIGH, o);
  // e_slash: diagonal cut. Wind-up 0-0.5, hit 0.56-0.68.
  add(bakeClip('e_slash', 1.15, [
    [0, GUARD_HIGH],
    [0.45, G({ chest: [-8, -40, 0], upperArmR: [-160, -30, 0], lowerArmR: [-30, 0, 0], weapon: [40, 0, 0], upperArmL: [-90, -40, 0] }), 'out'],
    [0.55, G({ chest: [-10, -44, 0], upperArmR: [-166, -34, 0], lowerArmR: [-30, 0, 0], weapon: [40, 0, 0], upperArmL: [-90, -40, 0] })],
    [0.64, G({ chest: [14, 20, 0], upperArmR: [-80, 20, 0], lowerArmR: [-6, 0, 0], weapon: [88, 0, 0], upperArmL: [-30, 0, 30], upperLegL: [-36, 8, 6], lowerLegL: [44, 0, 0], hipsY: -0.12, hipsZ: 0.1 }), 'in'],
    [0.72, G({ chest: [18, 44, 0], upperArmR: [-30, 70, 0], lowerArmR: [-10, 0, 0], weapon: [86, 0, 0], upperArmL: [-20, 0, 40], upperLegL: [-38, 8, 6], lowerLegL: [46, 0, 0], hipsY: -0.13, hipsZ: 0.12 })],
    [1.15, GUARD_HIGH],
  ]));
  // e_overhead: big vertical cut. Wind-up 0-0.7, hit 0.76-0.88.
  add(bakeClip('e_overhead', 1.4, [
    [0, GUARD_HIGH],
    [0.6, G({ chest: [-16, 0, 0], upperArmR: [-180, 0, 0], lowerArmR: [-40, 0, 0], weapon: [40, 0, 0], upperArmL: [-176, -10, 0], lowerArmL: [-40, 0, 0], head: [-14, 0, 0], hipsY: 0.02 }), 'out'],
    [0.74, G({ chest: [-18, 0, 0], upperArmR: [-186, 0, 0], lowerArmR: [-44, 0, 0], weapon: [36, 0, 0], upperArmL: [-180, -10, 0], lowerArmL: [-44, 0, 0], head: [-14, 0, 0], hipsY: 0.02 })],
    [0.84, G({ chest: [28, 0, 0], spine: [14, 0, 0], upperArmR: [-62, 0, 0], lowerArmR: [-4, 0, 0], weapon: [96, 0, 0], upperArmL: [-66, -10, 0], lowerArmL: [-6, 0, 0], upperLegL: [-46, 8, 6], lowerLegL: [54, 0, 0], upperLegR: [26, -6, -6], lowerLegR: [30, 0, 0], hipsY: -0.2, hipsZ: 0.14 }), 'in'],
    [0.96, G({ chest: [32, 0, 0], spine: [16, 0, 0], upperArmR: [-36, 0, 0], weapon: [100, 0, 0], upperArmL: [-40, -10, 0], upperLegL: [-46, 8, 6], lowerLegL: [54, 0, 0], upperLegR: [26, -6, -6], lowerLegR: [30, 0, 0], hipsY: -0.22, hipsZ: 0.16 })],
    [1.4, GUARD_HIGH],
  ]));
  // e_thrust: wind-up 0-0.45, hit 0.5-0.62.
  add(bakeClip('e_thrust', 1.05, [
    [0, GUARD_HIGH],
    [0.42, G({ chest: [-4, 34, 0], upperArmR: [-40, 50, 0], lowerArmR: [-90, 0, 0], weapon: [10, 0, 0], upperArmL: [-70, -10, 0], hipsY: -0.08, hipsZ: -0.08 }), 'out'],
    [0.54, G({ chest: [20, -6, 0], spine: [12, 0, 0], upperArmR: [-90, 0, 0], lowerArmR: [0, 0, 0], weapon: [92, 0, 0], upperArmL: [-20, 0, 40], upperLegL: [-56, 8, 6], lowerLegL: [60, 0, 0], upperLegR: [36, -6, -6], lowerLegR: [14, 0, 0], footR: [-30, 0, 0], hipsY: -0.22, hipsZ: 0.24 }), 'in'],
    [0.66, G({ chest: [20, -6, 0], spine: [12, 0, 0], upperArmR: [-92, 0, 0], weapon: [92, 0, 0], upperArmL: [-20, 0, 40], upperLegL: [-56, 8, 6], lowerLegL: [60, 0, 0], upperLegR: [36, -6, -6], lowerLegR: [14, 0, 0], hipsY: -0.22, hipsZ: 0.24 })],
    [1.05, GUARD_HIGH],
  ]));
  // e_quick: ninja fast slash. Wind-up 0-0.24, hit 0.26-0.36.
  add(bakeClip('e_quick', 0.62, [
    [0, GUARD_HIGH],
    [0.22, G({ chest: [0, 50, 0], upperArmR: [-30, 80, 0], lowerArmR: [-20, 0, 0], weapon: [80, 20, 0], hipsY: -0.14 }), 'out'],
    [0.3, G({ chest: [6, -10, 0], upperArmR: [-95, -10, 0], weapon: [90, 0, 0], upperArmL: [-30, 0, 50], upperLegR: [-30, -6, -6], lowerLegR: [40, 0, 0], hipsY: -0.12, hipsZ: 0.14 }), 'in'],
    [0.38, G({ chest: [-6, -46, 0], upperArmR: [-150, -60, 0], weapon: [80, 0, 0], upperArmL: [-30, 0, 60], upperLegR: [-30, -6, -6], lowerLegR: [40, 0, 0], hipsY: -0.1, hipsZ: 0.16 })],
    [0.62, GUARD_HIGH],
  ]));
  // e_combo: three-cut chain. Hits 0.46-0.56, 0.86-0.96, 1.32-1.44.
  add(bakeClip('e_combo', 1.9, [
    [0, GUARD_HIGH],
    [0.4, G({ chest: [-8, -40, 0], upperArmR: [-160, -30, 0], lowerArmR: [-30, 0, 0], weapon: [40, 0, 0] }), 'out'],
    [0.52, G({ chest: [16, 30, 0], upperArmR: [-60, 50, 0], lowerArmR: [-8, 0, 0], weapon: [88, 0, 0], upperLegL: [-30, 8, 6], lowerLegL: [40, 0, 0], hipsY: -0.1, hipsZ: 0.08 }), 'in'],
    [0.8, G({ chest: [12, 44, 0], upperArmR: [-30, 76, 0], lowerArmR: [-20, 0, 0], weapon: [80, 20, 0], upperLegL: [-30, 8, 6], lowerLegL: [40, 0, 0], hipsY: -0.1, hipsZ: 0.08 })],
    [0.92, G({ chest: [-6, -44, 0], upperArmR: [-140, -60, 0], weapon: [84, 0, 0], upperArmL: [-30, 0, 50], upperLegR: [-30, -6, -6], lowerLegR: [40, 0, 0], hipsY: -0.1, hipsZ: 0.14 }), 'in'],
    [1.22, G({ chest: [-16, 0, 0], upperArmR: [-180, 0, 0], lowerArmR: [-40, 0, 0], weapon: [40, 0, 0], upperArmL: [-176, -10, 0], hipsY: 0 })],
    [1.38, G({ chest: [30, 0, 0], spine: [14, 0, 0], upperArmR: [-50, 0, 0], lowerArmR: [-4, 0, 0], weapon: [98, 0, 0], upperArmL: [-56, -10, 0], upperLegL: [-46, 8, 6], lowerLegL: [54, 0, 0], upperLegR: [26, -6, -6], lowerLegR: [30, 0, 0], hipsY: -0.22, hipsZ: 0.18 }), 'in'],
    [1.9, GUARD_HIGH],
  ]));
  // e_smash: heavy two-handed slam (kanabo / zanbato). Wind-up 0-0.85, hit 0.92-1.04.
  add(bakeClip('e_smash', 1.75, [
    [0, GUARD_HIGH],
    [0.8, G({ chest: [-22, 0, 0], spine: [-8, 0, 0], upperArmR: [-190, 0, 0], lowerArmR: [-50, 0, 0], weapon: [30, 0, 0], upperArmL: [-186, -14, 0], lowerArmL: [-50, 0, 0], head: [-10, 0, 0], hipsY: 0.03 }), 'out'],
    [0.9, G({ chest: [-24, 0, 0], spine: [-8, 0, 0], upperArmR: [-194, 0, 0], lowerArmR: [-52, 0, 0], weapon: [28, 0, 0], upperArmL: [-190, -14, 0], lowerArmL: [-52, 0, 0], hipsY: 0.03 })],
    [1.0, G({ chest: [34, 0, 0], spine: [18, 0, 0], upperArmR: [-40, 0, 0], lowerArmR: [0, 0, 0], weapon: [104, 0, 0], upperArmL: [-46, -10, 0], lowerArmL: [-4, 0, 0], upperLegL: [-50, 8, 10], lowerLegL: [60, 0, 0], upperLegR: [30, -6, -10], lowerLegR: [36, 0, 0], hipsY: -0.26, hipsZ: 0.14 }), 'in'],
    [1.3, G({ chest: [36, 0, 0], spine: [18, 0, 0], upperArmR: [-36, 0, 0], weapon: [106, 0, 0], upperArmL: [-42, -10, 0], upperLegL: [-50, 8, 10], lowerLegL: [60, 0, 0], upperLegR: [30, -6, -10], lowerLegR: [36, 0, 0], hipsY: -0.27, hipsZ: 0.14 })],
    [1.75, GUARD_HIGH],
  ]));
  // e_sweep: wide horizontal sweep. Wind-up 0-0.6, hit 0.66-0.82.
  add(bakeClip('e_sweep', 1.4, [
    [0, GUARD_HIGH],
    [0.55, G({ hips: [0, -40, 0], chest: [0, -70, 0], upperArmR: [-80, -90, 0], lowerArmR: [-20, 0, 0], weapon: [70, 0, 0], upperArmL: [-90, -110, 0], upperLegL: [-26, 8, 10], lowerLegL: [44, 0, 0], upperLegR: [20, -6, -10], lowerLegR: [40, 0, 0], hipsY: -0.16 }), 'out'],
    [0.62, G({ hips: [0, -44, 0], chest: [0, -74, 0], upperArmR: [-82, -94, 0], lowerArmR: [-18, 0, 0], weapon: [72, 0, 0], upperArmL: [-90, -112, 0], upperLegL: [-26, 8, 10], lowerLegL: [44, 0, 0], upperLegR: [20, -6, -10], lowerLegR: [40, 0, 0], hipsY: -0.17 })],
    [0.72, G({ hips: [0, 10, 0], chest: [10, 10, 0], upperArmR: [-88, 0, 0], lowerArmR: [-2, 0, 0], weapon: [90, 0, 0], upperArmL: [-80, -40, 0], upperLegL: [-44, 8, 8], lowerLegL: [50, 0, 0], upperLegR: [30, -6, -8], lowerLegR: [24, 0, 0], hipsY: -0.2, hipsZ: 0.16 }), 'in'],
    [0.84, G({ hips: [0, 50, 0], chest: [14, 64, 0], upperArmR: [-70, 96, 0], lowerArmR: [-6, 0, 0], weapon: [88, 0, 0], upperArmL: [-40, 20, 40], upperLegL: [-46, 8, 8], lowerLegL: [52, 0, 0], upperLegR: [30, -6, -8], lowerLegR: [24, 0, 0], hipsY: -0.22, hipsZ: 0.18 })],
    [1.4, GUARD_HIGH],
  ]));
  // e_spin: spinning sweep (bosses). Hit 0.4-0.85.
  add(bakeClip('e_spin', 1.3, [
    [0, GUARD_HIGH],
    [0.35, G({ ...spinArm, hips: [0, -50, 0], chest: [6, -40, 0], hipsY: -0.16 }), 'out'],
    [0.5, G({ ...spinArm, hips: [0, 70, 0] }), 'linear'],
    [0.62, G({ ...spinArm, hips: [0, 190, 0] }), 'linear'],
    [0.74, G({ ...spinArm, hips: [0, 310, 0] }), 'linear'],
    [0.86, G({ ...spinArm, hips: [0, 430, 0] }), 'linear'],
    [0.98, G({ ...spinArm, hips: [0, 550, 0] }), 'linear'],
    [1.3, G({ hips: [0, 710, 0] })],
  ]));
  add(bakeClip('throw', 0.62, [
    [0, GUARD_HIGH],
    [0.24, G({ upperArmL: [-150, -20, 20], lowerArmL: [-60, 0, 0], chest: [-6, 30, 0] }), 'out'],
    [0.34, G({ upperArmL: [-70, -20, 0], lowerArmL: [0, 0, 0], chest: [8, -16, 0], hipsZ: 0.06 }), 'in'],
    [0.62, GUARD_HIGH],
  ]));
  // Sumo moves (no weapon).
  const SUMO = { hips: [0, 0, 0], spine: [14, 0, 0], chest: [6, 0, 0], head: [-14, 0, 0], upperArmR: [-34, 8, -44], lowerArmR: [-64, 0, 0], upperArmL: [-34, -8, 44], lowerArmL: [-64, 0, 0], upperLegL: [-30, 0, 24], lowerLegL: [40, 0, 0], footL: [-10, 0, -20], upperLegR: [-30, 0, -24], lowerLegR: [40, 0, 0], footR: [-10, 0, 20], hipsY: -0.14 };
  add(bakeClip('sumoIdle', 1.6, [[0, SUMO], [0.8, with_(SUMO, { hipsY: -0.17, spine: [16, 0, 0] })], [1.6, SUMO]]));
  // sumoPalm: wind-up 0-0.4, hit 0.44-0.56
  add(bakeClip('sumoPalm', 1.0, [
    [0, SUMO],
    [0.38, with_(SUMO, { chest: [0, -30, 0], upperArmR: [-14, -20, -50], lowerArmR: [-104, 0, 0], hipsY: -0.18 }), 'out'],
    [0.48, with_(SUMO, { chest: [16, 30, 0], spine: [20, 0, 0], upperArmR: [-90, 10, 0], lowerArmR: [0, 0, 0], upperLegL: [-50, 0, 20], lowerLegL: [50, 0, 0], hipsZ: 0.2 }), 'in'],
    [0.6, with_(SUMO, { chest: [16, 34, 0], spine: [20, 0, 0], upperArmR: [-92, 10, 0], lowerArmR: [0, 0, 0], upperLegL: [-50, 0, 20], lowerLegL: [50, 0, 0], hipsZ: 0.2 })],
    [1.0, SUMO],
  ]));
  // sumoStomp: raise a leg then slam. Shockwave at 0.95.
  add(bakeClip('sumoStomp', 1.5, [
    [0, SUMO],
    [0.7, with_(SUMO, { hips: [0, 0, 18], upperLegL: [-30, 0, 70], lowerLegL: [50, 0, 0], footL: [0, 0, -40], upperLegR: [-10, 0, -10], lowerLegR: [10, 0, 0], upperArmL: [-60, 0, 70], upperArmR: [-60, 0, -70], hipsY: -0.02 }), 'out'],
    [0.82, with_(SUMO, { hips: [0, 0, 20], upperLegL: [-30, 0, 76], lowerLegL: [50, 0, 0], footL: [0, 0, -40], upperLegR: [-10, 0, -10], lowerLegR: [10, 0, 0], upperArmL: [-70, 0, 76], upperArmR: [-70, 0, -76], hipsY: -0.01 })],
    [0.95, with_(SUMO, { hipsY: -0.24, upperLegL: [-40, 0, 30], lowerLegL: [60, 0, 0], upperLegR: [-40, 0, -30], lowerLegR: [60, 0, 0], spine: [24, 0, 0] }), 'in'],
    [1.5, SUMO],
  ]));
  add(gait('sumoCharge', { period: 0.56, stride: 36, knee: 60, lean: 34, bob: 0.07, armSwing: 20, base: { head: [-30, 0, 0], chest: [10, 0, 0] }, armBase: { upperArmR: [-56, 12, -36], lowerArmR: [-60, 0, 0], weapon: [0, 0, 0], upperArmL: [-56, -12, 36], lowerArmL: [-60, 0, 0] }, crouch: 0.12 }));
  add(gait('sumoWalk', { period: 1.2, stride: 18, knee: 30, lean: 12, bob: 0.06, armSwing: 8, base: { head: [-12, 0, 0] }, armBase: { upperArmR: [-26, 8, -40], lowerArmR: [-56, 0, 0], weapon: [0, 0, 0], upperArmL: [-26, -8, 40], lowerArmL: [-56, 0, 0] }, crouch: 0.12, hipsTwist: 14 }));

  // Boss extras
  add(bakeClip('roar', 1.6, [
    [0, GUARD_HIGH],
    [0.4, G({ chest: [-26, 0, 0], spine: [-10, 0, 0], head: [-30, 0, 0], upperArmR: [-60, 0, -60], upperArmL: [-60, 0, 60], lowerArmR: [-30, 0, 0], lowerArmL: [-30, 0, 0], weapon: [60, 0, 0], hipsY: -0.06 }), 'out'],
    [1.2, G({ chest: [-28, 0, 0], spine: [-12, 0, 0], head: [-34, 0, 0], upperArmR: [-64, 0, -66], upperArmL: [-64, 0, 66], lowerArmR: [-30, 0, 0], lowerArmL: [-30, 0, 0], weapon: [60, 0, 0], hipsY: -0.07 })],
    [1.6, GUARD_HIGH],
  ]));
  // iai: crouched counter stance with the blade low (loop).
  const IAI = { hips: [0, -40, 0], spine: [16, 0, 0], chest: [6, 30, 0], head: [-10, 10, 0], upperArmR: [20, 30, -10], lowerArmR: [-40, 0, 0], weapon: [130, 0, 0], upperArmL: [-50, -40, 0], lowerArmL: [-70, 0, 0], upperLegL: [-50, 20, 10], lowerLegL: [80, 0, 0], footL: [-30, 0, 0], upperLegR: [10, 0, -14], lowerLegR: [70, 0, 0], footR: [-60, 0, 0], hipsY: -0.3 };
  add(bakeClip('iai', 1.4, [[0, IAI], [0.7, with_(IAI, { hipsY: -0.32, chest: [8, 30, 0] })], [1.4, IAI]]));
  add(bakeClip('crouch', 0.5, [[0, GUARD_HIGH], [0.25, with_(IAI, { hipsY: -0.45 }), 'out'], [0.5, with_(IAI, { hipsY: -0.45 })]]));
  // dashSlash: lunge across. Hit 0.18-0.4.
  add(bakeClip('dashSlash', 0.8, [
    [0, IAI],
    [0.16, G({ chest: [14, -20, 0], spine: [14, 0, 0], upperArmR: [-80, -40, 0], lowerArmR: [-4, 0, 0], weapon: [90, 0, 0], upperArmL: [10, 0, 50], upperLegL: [-60, 8, 6], lowerLegL: [64, 0, 0], upperLegR: [40, -6, -6], lowerLegR: [20, 0, 0], hipsY: -0.24, hipsZ: 0.2 }), 'in'],
    [0.4, G({ chest: [14, 50, 0], spine: [14, 10, 0], upperArmR: [-60, 90, 0], lowerArmR: [-4, 0, 0], weapon: [88, 0, 0], upperArmL: [10, 0, 50], upperLegL: [-60, 8, 6], lowerLegL: [64, 0, 0], upperLegR: [40, -6, -6], lowerLegR: [20, 0, 0], hipsY: -0.24, hipsZ: 0.22 })],
    [0.8, GUARD_HIGH],
  ]));
  add(bakeClip('cheer', 1.2, [
    [0, RELAXED],
    [0.3, with_(RELAXED, { upperArmR: [-170, 0, -10], upperArmL: [-170, 0, 10], head: [-20, 0, 0] }), 'out'],
    [0.6, with_(RELAXED, { upperArmR: [-150, 0, -20], upperArmL: [-150, 0, 20], head: [-14, 0, 0] })],
    [1.2, RELAXED],
  ]));
  add(bakeClip('cower', 1.2, [
    [0, with_(RELAXED, { spine: [30, 0, 0], head: [20, 0, 0], upperArmR: [-120, 0, 30], lowerArmR: [-110, 0, 0], upperArmL: [-120, 0, -30], lowerArmL: [-110, 0, 0], hipsY: -0.2, upperLegL: [-30, 0, 4], lowerLegL: [50, 0, 0], upperLegR: [-30, 0, -4], lowerLegR: [50, 0, 0] })],
    [0.6, with_(RELAXED, { spine: [34, 0, 0], head: [24, 0, 0], upperArmR: [-120, 0, 30], lowerArmR: [-114, 0, 0], upperArmL: [-120, 0, -30], lowerArmL: [-114, 0, 0], hipsY: -0.22, upperLegL: [-30, 0, 4], lowerLegL: [52, 0, 0], upperLegR: [-30, 0, -4], lowerLegR: [52, 0, 0] })],
    [1.2, with_(RELAXED, { spine: [30, 0, 0], head: [20, 0, 0], upperArmR: [-120, 0, 30], lowerArmR: [-110, 0, 0], upperArmL: [-120, 0, -30], lowerArmL: [-110, 0, 0], hipsY: -0.2, upperLegL: [-30, 0, 4], lowerLegL: [50, 0, 0], upperLegR: [-30, 0, -4], lowerLegR: [50, 0, 0] })],
  ]));

  LIB = C;
  return C;
}

// Which clips loop. Everything else plays once and holds its last frame.
export const LOOPING = new Set(['idle', 'idleRelaxed', 'guard', 'walk', 'run', 'sprint', 'walkGuard', 'strafe', 'runVillager', 'fall', 'block', 'kneel', 'sumoIdle', 'sumoCharge', 'sumoWalk', 'iai', 'cower']);
export { clamp };
