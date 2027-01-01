// The robot's gags. Each has a length in seconds and play(t, A, X), which runs every frame.
// wide: it moves far to the right, so on a phone the picture makes room for it.
// t: seconds since it began. X: what a gag can use (sounds, drawings, toys), see Gags.js. A: how it should be now:
//   A.P        the pose, with the names from RobotAnimator.js. Legs, feet and hands also have:
//   A.feet[i]  0 left, 1 right: how far from standing (x, y, z), pitch (toes down), toe, yaw, out (knee to the side)
//   A.hands[i] a place to reach for, and w: 0 to 1, how much. Without it the arm follows the pose
//   A.x y z    where the body is, A.rx ry rz how it is turned (ry 0 looks at the camera), A.py the height it turns around
//   A.sx A.sy  squash and stretch, A.head and A.fist: parts that come off, A.face, A.cam, A.snap (how snappy)
// The robot looks at the camera, so its left hand is on the right of the picture, where x is positive.
import { clamp, lerp, smooth, TAU } from '../core/utils.js';

const PI = Math.PI, S = Math.sin, C = Math.cos, L = 0, R = 1, SIDES = ['L', 'R'];
const on = (t, a, b, e = 0.15) => smooth(a, a + e, t) * smooth(b, b - e, t); // 1 between a and b
const arc = (t, a, b) => { const u = clamp((t - a) / (b - a), 0, 1); return 4 * u * (1 - u); }; // a jump, 0 to 1 to 0
const ring = (t, a, speed = 18, calm = 5) => (t > a ? Math.exp(-(t - a) * calm) * S((t - a) * speed) : 0); // wobbles and comes to rest
const rnd = (a, b) => a + Math.random() * (b - a);
const pose = (A, o, k = 1) => { for (const f in o) A.P[f] = lerp(A.P[f], o[f], k); };
const arms = (A, o, k = 1) => { for (const f in o) for (const s of SIDES) A.P[f + s] = lerp(A.P[f + s], o[f], k); }; // both the same
const arm = (A, i, o, k = 1) => { for (const f in o) A.P[f + SIDES[i]] = lerp(A.P[f + SIDES[i]], o[f], k); };
const fingers = (A, i, v, spread = 0) => { const s = SIDES[i]; for (const n of [1, 2, 3, 4]) A.P[`c${n}${s}`] = v; A.P[`th${s}`] = v * 0.7; A.P[`sp${s}`] = spread; };
const point = (A, i) => { fingers(A, i, 1.35); A.P[`c1${SIDES[i]}`] = 0; };
const reach = (A, i, x, y, z, w = 1, elbow = -0.2) => Object.assign(A.hands[i], { x, y, z, w, elbow });
const squash = (A, v) => { A.sy = 1 + v; A.sx = 1 - v * 0.55; }; // v below 0: flat and wide
const crouch = (A, d) => { A.P.hy = -d; A.P.hz = -d * 0.28; A.P.hrx = d * 0.9; A.P.sx = d * 0.6; A.P.dx = -d * 0.9; };
const walk = (A, p, stride = 0.24, lift = 0.14) => { // steps on the spot. p: counts steps in pairs
  for (const i of [L, R]) { const q = (((p + i * 0.5) % 1) + 1) % 1, a = q * TAU; A.feet[i].z = C(a) * stride; A.feet[i].y = Math.max(0, -S(a)) * lift; A.feet[i].pitch = S(a) * -0.35 * (q > 0.5 ? 1 : 0.3); }
  A.P.hy = -0.05 + 0.025 * C(p * TAU * 2); A.P.axL = -C(p * TAU) * 0.6; A.P.axR = C(p * TAU) * 0.6; arms(A, { eb: 0.9, az: 0.2 }); A.P.cy = C(p * TAU) * 0.2; A.P.hry = -C(p * TAU) * 0.12;
};
const MOUTH = { smile: [7, 0, 1], grin: [8, 2.4, 0.9], oh: [3, 3, 0], shout: [5, 5, 0], small: [2.6, 0.2, 0], sad: [6, 0, -1], kiss: [1.9, 1.6, 0], flat: [6, 0, 0] };
const laugh = (A, t, X, k = 1) => { const h = Math.abs(S(t * 12.5)); A.P.hy -= 0.03 * h * k; A.P.cx += 0.10 * h * k; A.P.dx += 0.16 * (h - 0.5) * k; both(A, 'sh', 0.16 * h * k); A.face.style = 'squeeze'; A.face.mouth = MOUTH.grin; if (X.every(0.95, 0, 99)) X.sound('giggle', 0.5); };
const both = (A, k, v) => { A.P[`${k}L`] += v; A.P[`${k}R`] += v; };
const innocent = (A, t, X, from) => { // whistles as if nothing had happened
  A.face.mouth = MOUTH.kiss; A.face.y = 4; A.face.x = 7 * S((t - from) * 2.3); A.P.dx = -0.20; A.P.dy += 0.35 * S((t - from) * 2.3); A.P.dz = 0.10 * S((t - from) * 4.6);
  for (const i of [L, R]) { reach(A, i, (i ? -1 : 1) * 0.10, 0.82, -0.22, 1, 0.1); A.feet[i].pitch = 0.22 * Math.max(0, S((t - from) * 4.6)); } A.P.hy = 0.02 * Math.max(0, S((t - from) * 4.6));
  if (X.every(0.36, from)) { X.sound('whistle', Math.random()); X.float(Math.random() < 0.5 ? 'note' : 'notes'); }
};

export const GAGS = {
  // ---------------------------------------------------------------- Farts
  // A tiny squeaker, and then it wasn't him
  toot: { time: 5.2, play(t, A, X) {
    const lift = on(t, 0.7, 1.45, 0.22);
    A.ry = (1.75 - 0.95 * smooth(2.3, 2.7, t)) * smooth(0, 0.4, t) * smooth(5.1, 4.6, t);
    A.P.hz = -0.07 * lift; A.P.hrx = 0.30 * lift; A.P.sx = 0.25 * lift; A.P.hrz = -0.16 * lift; A.feet[R].y = 0.14 * lift; A.feet[R].out = lift;
    if (t < 1.5) { A.face.open = 0.45; A.face.tilt = 0.14; A.P.dy = -0.9 * smooth(0.1, 0.5, t); reach(A, R, -0.16, 1.05, 0.22); }
    else if (t < 2.5) { A.face.size = 1.25; A.face.style = 'round'; A.face.mouth = MOUTH.small; A.P.dy = -1.0; A.snap = 24; A.P.shL = A.P.shR = 0.3; A.P.hy = 0.0; }
    else { innocent(A, t, X, 2.5); A.P.dy -= 0.25; }
    if (X.at(1.05)) { X.sound('squeak'); X.gas(0.9, 3); X.word('pfff', X.on('hips', 0, 0.28, -0.42), { size: 0.24 }); }
    if (t > 1 && X.every(0.5, 1, 3.4)) X.doodle('stink', X.on('hips', rnd(-0.1, 0.1), -0.05, -0.34), { vy: 0.35, size: 0.18, life: 1.5, sway: 0.08 });
  } },
  // Too many beans. Up he goes, and comes back under an umbrella
  rocket: { time: 8.6, toys: true, play(t, A, X) {
    const up = clamp(t - 1.6, 0, 9), fly = t > 1.6 && t < 3.0, down = smooth(3.9, 7.2, t);
    if (t < 1.6) {
      const k = smooth(0.1, 0.6, t), v = S(t * 70) * 0.012 * k * (1 + t);
      crouch(A, 0.30 * k + 0.05 * S(t * 9)); A.x = v; squash(A, -0.05 * k * (1 + 0.5 * S(t * 30))); for (const i of [L, R]) { reach(A, i, (i ? -1 : 1) * 0.17, 0.98, 0.16); fingers(A, i, 1.4); A.feet[i].out = 0.8; A.feet[i].x = (i ? -1 : 1) * 0.06; }
      A.face.style = 'squeeze'; A.face.mouth = MOUTH.flat; A.ry = 0.5 * k;
      if (X.every(0.28, 0.4, 1.5)) X.doodle('drop', X.on('head', rnd(-0.2, 0.2), 0.2, 0.05), { vx: rnd(-0.7, 0.7), vy: 0.8, gravity: 3, size: 0.10, life: 0.6 });
      if (X.at(0.5)) X.fart({ len: 0.16, from: 140, to: 130, loud: 0.3 }); if (X.at(0.95)) X.fart({ len: 0.25, from: 120, to: 150, loud: 0.34 }); if (X.at(0.52) || X.at(0.97)) X.gas(0.6, 1);
    } else if (fly) {
      A.y = 9.5 * up * up; A.ry = 0.5 + up * 9; squash(A, 0.16 * smooth(0.4, 0, up)); A.py = 0.8; A.rx = 0.12 * S(up * 30);
      arms(A, { az: 2.7, eb: 0.1 }); for (const i of [L, R]) { A.feet[i].y = -0.04; A.feet[i].pitch = 0.9; fingers(A, i, 0, 0.16); } A.face.style = 'round'; A.face.size = 1.3; A.face.mouth = MOUTH.shout; A.P.dx = -0.4;
      if (t < 2.5 && X.every(0.035, 1.6)) X.doodle(Math.random() < 0.5 ? 'gas' : 'gas2', X.spot(rnd(-0.06, 0.06), Math.min(A.y, 2.6) * Math.random() + 0.25, 0), { size: rnd(0.2, 0.36), life: rnd(0.9, 1.7), grow: 0.7, vx: rnd(-0.35, 0.35), vy: rnd(-0.5, 0.1), vz: rnd(-0.3, 0.3), spin: rnd(-1, 1) });
    } else {
      const sway = S((t - 3.9) * 2.6) * (1 - down * down); A.y = t < 3.9 ? 30 : 3.4 * (1 - down) ** 1.15; A.x = 0.22 * sway; A.rz = -0.14 * sway; A.py = 1.9; A.ry = TAU;
      const land = smooth(7.05, 7.25, t), shut = smooth(7.5, 7.75, t);
      if (land < 1) { reach(A, R, -0.13, 1.90, 0.14, 1, -0.6); fingers(A, R, 1.35); A.feet[L].y = 0.12 + 0.07 * sway; A.feet[R].y = 0.05 - 0.07 * sway; for (const i of [L, R]) A.feet[i].pitch = 0.6; A.P.hrx = 0.1; arm(A, L, { az: 0.9 + 0.2 * sway, eb: 0.4 }); }
      else { A.P.hy = -0.05; reach(A, R, -0.30, 1.48, 0.24, 1 - shut, -0.6); arm(A, L, { az: 1.7, eb: 1.9, tw: -0.6 }, shut); }
      if (t > 3.9 && shut < 1) { const h = X.on('hand_R', 0, -0.07, 0); X.toy('umbrella', { at: h, rz: -0.14 * sway - 0.2 * land, s: 1 - shut, ry: t * 0.5 }); }
      A.face.smile = 1; A.face.mouth = MOUTH.smile;
      if (X.at(7.1)) { X.sound('land', 0.5); X.blades(0, 0, 0.5); } if (X.at(7.55)) X.sound('pop'); if (X.at(7.7)) { X.sound('tada'); X.word('tada', X.spot(0, 1.95, 0.1)); X.spray('sparkle', X.spot(0, 1.6, 0), 6, 0.9); } if (X.at(3.9)) X.sound('down');
      if (X.at(5.5)) { X.sound('squeak'); X.gas(0.7, 2); } // one last little one
    }
    if (X.at(1.6)) { X.sound('blast'); X.shake(1); X.word('kaboom', X.spot(-0.1, 0.95, 0.45), { size: 0.44, life: 1.5, vy: 0.1 }); X.dust(0, 0, 7); X.blades(0, 0, 1.4); X.gas(1.4, 3); }
    A.cam.up = t < 1.6 ? 0 : t < 3.0 ? 0.9 : t < 7.2 ? 0.75 : 0; A.cam.dist = t > 1.4 && t < 7.4 ? 1.35 : 1;
  } },
  // Who put that there?
  whoopee: { time: 6.4, toys: true, play(t, A, X) {
    const sit = smooth(0.9, 1.25, t) * smooth(3.15, 2.95, t), press = smooth(1.15, 1.3, t) * (1 - smooth(2.9, 3.0, t)), buzz = on(t, 1.25, 2.75, 0.1), lol = smooth(3.5, 3.8, t);
    X.flat(-0.30, 0.05, 0.42); X.flat(-0.2, 0.55, 0.5, 0.55); A.cam.pitch = 0.20; A.cam.up = -0.2;
    X.toy('cushion', { x: -0.33 * smooth(0.2, 0.9, t), z: -0.02, y: 0.03, ry: -PI * 0.5, s: 1.35 * smooth(0, 0.3, t) * smooth(6.3, 5.9, t), sy: 1 - 0.74 * press + 0.10 * S(t * 60) * buzz });
    A.ry = 1.25 * smooth(0.1, 0.6, t) * smooth(6.2, 5.8, t);
    if (t < 3.15) {
      A.P.hy = -0.50 * sit; A.P.hz = -0.30 * sit; A.P.hrx = -0.10 * sit; A.P.sx = 0.15 * sit; for (const i of [L, R]) { A.feet[i].z = 0.16 * sit; A.feet[i].out = 0.3 * sit; reach(A, i, (i ? -1 : 1) * 0.18, 0.62, 0.22, sit); }
      if (t < 1.1) { A.face.smile = 1; A.P.dy = -0.5; } else { A.face.style = 'round'; A.face.size = 1.25 + 0.1 * S(t * 40) * buzz; A.face.mouth = MOUTH.oh; A.P.dy = -1.1; A.y = 0.012 * S(t * 75) * buzz; A.P.shL = A.P.shR = 0.22 * buzz; }
    } else if (t < 3.6) { A.y = 0.5 * arc(t, 3.15, 3.6); arms(A, { az: 2.3, eb: 0.3 }); A.face.style = 'round'; A.face.mouth = MOUTH.shout; for (const i of [L, R]) A.feet[i].y = 0.1 * arc(t, 3.15, 3.6); }
    else { laugh(A, t, X, lol); A.P.hrx = 0.12; A.P.sx = 0.25; A.ry = lerp(A.ry, -0.6, lol * smooth(6.2, 5.8, t)); reach(A, R, -0.42, 0.85, 0.16); point(A, R); reach(A, L, 0.06, 0.98, 0.18); A.P.dz = -0.12; if (X.every(0.4, 3.7, 5.6)) X.doodle('drop', X.on('head', rnd(-0.12, 0.12), 0.05, 0.2), { vx: rnd(-0.8, 0.8), vy: 0.7, gravity: 3, size: 0.08, life: 0.6 }); }
    if (X.at(1.25)) { X.fart({ len: 1.5, from: 128, to: 64, rough: 0.9, wet: 0.7, loud: 0.66 }); X.word('prrt', X.spot(-0.55, 0.75, 0.25), { size: 0.34, life: 1.5 }); }
    if (X.every(0.16, 1.25, 2.7)) X.doodle(Math.random() < 0.5 ? 'gas' : 'gas2', X.spot(-0.62, 0.16, 0.1), { vx: rnd(-1.3, -0.6), vy: rnd(0, 0.5), vz: rnd(-0.3, 0.3), size: rnd(0.12, 0.2), grow: 0.9, drag: 1.6, life: 1.2 });
    if (X.at(3.15)) X.sound('boing'); if (X.at(3.6)) { X.sound('land', 0.4); X.word('haha', X.spot(0.35, 1.75, 0.1)); }
  } },
  // Silent but deadly. The flower has to suffer first
  stinker: { time: 7.4, toys: true, play(t, A, X) {
    const wilt = smooth(1.8, 3.0, t), fall = smooth(4.1, 4.55, t) ** 2, up = smooth(6.3, 6.7, t), lie = fall * (1 - up);
    const d = X.toy('daisy_1', { x: 0.62, z: 0.28, s: 1.15 * smooth(0, 0.35, t) * smooth(7.3, 6.9, t), rz: -0.12 * wilt + 0.03 * S(t * 3) });
    if (d) { d.hinges.daisy_2.rotation.z = -0.75 * wilt - ring(t, 3.0, 12, 4) * 0.1; d.hinges.daisy_3.rotation.z = -1.7 * smooth(2.1, 3.3, t) - ring(t, 3.3, 14, 3) * 0.3; }
    if (t > 4.3 && t < 6.6) for (const x of [0.2, -0.3, -0.8]) { X.flat(x, 0, 0.36); X.flat(x, 0.5, 0.4, 0.6); } A.cam.pitch = 0.16 * lie; A.cam.up = -0.45 * lie; A.snap = 11;
    if (t < 2.2) innocent(A, t, X, 0.3);
    else if (t < 3.3) { A.P.dy = 0.6 * on(t, 2.3, 3.2); A.P.dx = -0.12 - 0.10 * Math.abs(S(t * 9)); A.face.open = 0.6; A.face.mouth = MOUTH.small; }
    else if (fall < 0.02) { const k = smooth(3.3, 3.6, t); A.face.style = 'cross'; A.face.color = '#b6f04a'; A.face.mouth = MOUTH.sad; A.P.dz = 0.25 * S(t * 9) * k; A.rz = 0.07 * S(t * 7) * k; reach(A, R, -0.07, 1.29, 0.23); A.snap = 18; }
    else { arms(A, { ax: 0.05, az: 0.08, eb: 0.02, tw: 0 }); pose(A, { sx: 0, cx: 0, nx: 0, dx: 0, hrx: 0 }); A.face.style = 'cross'; A.face.color = '#b6f04a'; A.face.mouth = MOUTH.flat; }
    if (fall > 0.02) A.rz = PI * 0.5 * lie - 0.12 * Math.max(0, ring(t, 4.55, 16, 6)); A.y = 0.27 * lie + 0.25 * Math.sin(PI * up); A.x = 0.42 * lie;
    if (lie > 0.9) if (t > 5.1 && t < 5.9) { A.feet[L].x = 0.10 + 0.16 * Math.abs(S((t - 5.1) * 20)) * smooth(5.9, 5.2, t); A.snap = 26; }
    if (up > 0) { A.face.style = null; A.face.color = null; A.face.mouth = MOUTH.smile; }
    if (X.every(0.13, 0.7, 2.9)) { const a = t * 2.2 + rnd(0, 1); X.doodle(Math.random() < 0.35 ? 'stink' : Math.random() < 0.5 ? 'gas' : 'gas2', X.spot(0.35 * S(a), rnd(0.35, 0.8), -0.2 + 0.25 * C(a)), { vx: rnd(0, 0.3), vy: rnd(0.15, 0.45), size: rnd(0.13, 0.22), grow: 0.8, life: rnd(1.4, 2.2), sway: 0.06 }); }
    if (X.at(0.7)) X.sound('wind'); if (X.at(2.1)) X.sound('down'); if (X.at(3.35)) X.sound('dizzy'); if (X.at(4.5)) { X.sound('land', 1); X.shake(0.7); X.dust(-0.4, 0.1, 7); X.blades(-0.6, 0, 1); X.blades(0.1, 0, 0.7); } if (X.at(5.15)) X.sound('squeak'); if (X.at(5.2)) X.doodle('gas', X.spot(-0.25, 0.55, 0.05), { vy: 0.5, size: 0.16, grow: 1 }); if (X.at(6.3)) X.sound('boing');
  } },
  // Shave and a haircut... two bits
  melody: { time: 5.0, play(t, A, X) {
    const B = 0.33, notes = [[0, 262], [1, 196], [1.5, 196], [2, 220], [3, 196], [5, 247], [6, 262]], from = 0.75, end = from + 6 * B;
    let side = 0, kick = 0;
    for (const [i, [b, f]] of notes.entries()) { const w = from + b * B; if (t >= w) { side = i % 2 ? -1 : 1; kick = Math.exp(-(t - w) * 7); } if (X.at(w)) { X.fart({ len: i === 6 ? 0.55 : b % 1 || b === 1 ? 0.14 : 0.24, from: f, to: f, rough: 0.10, wet: 0.35, loud: 0.5 }); X.gas(i > 4 ? 1.3 : 0.9, i > 4 ? 3 : 1); X.doodle(i % 2 ? 'note' : 'notes', X.on('hips', side * 0.2, 0.1, -0.3), { vx: rnd(-0.5, 0.5), vy: 0.75, size: 0.17, life: 1.3, sway: 0.08 }); } }
    const turn = smooth(0.05, 0.5, t), spin = smooth(end + 0.3, end + 0.75, t);
    A.ry = (PI - 0.45) * turn + (PI + 0.45) * spin; A.snap = 22;
    if (spin < 0.3) { A.P.hx = side * (0.05 + 0.06 * kick); A.P.hrz = -side * (0.10 + 0.20 * kick); A.P.hrx = 0.22 + 0.15 * kick; A.P.hz = -0.06 * kick; A.P.hy = -0.06 - 0.05 * kick; A.P.sx = 0.12; A.P.sz = side * 0.16; A.P.dy = 1.15 * turn; A.P.sy = 0.35 * turn; A.face.smile = 1; A.face.wink = kick > 0.5 ? 1 : 0; for (const i of [L, R]) reach(A, i, (i ? -1 : 1) * 0.30, 0.90, 0.06, 1, 0.1); A.feet[side > 0 ? R : L].pitch = 0.5; }
    else { arms(A, { az: 1.95, ax: 0.2, eb: 0.35 }); for (const i of [L, R]) fingers(A, i, 0, 0.18); A.P.hrz = 0.08; A.feet[L].x = 0.18; A.P.hy = -0.03; A.face.smile = 1; A.face.mouth = MOUTH.grin; if (X.at(end + 0.75)) { X.sound('tada'); X.word('tada', X.spot(0, 1.98, 0)); X.spray('star', X.spot(0, 1.5, 0.1), 7, 1); } }
  } },
  // Filled with air, and then somebody lets go
  balloon: { time: 8.0, wide: true, play(t, A, X) {
    const puffs = [0.4, 0.85, 1.3], full = puffs.reduce((v, p) => v + smooth(p, p + 0.25, t) * 0.34, 0), go = clamp((t - 2.5) / 2.7, 0, 1), flying = t > 2.5 && t < 5.2, flat = t >= 5.2 ? smooth(6.5, 6.7, t) : 0;
    for (const [i, p] of puffs.entries()) if (X.at(p)) { X.sound('ah', i * 0.4); if (i === 2) X.sound('up'); }
    if (t < 2.5) { const k = full * (1 + 0.03 * S(t * 11)); A.sx = 1 + 0.50 * k; A.sy = 1 + 0.04 * k; A.y = 0.28 * smooth(1.5, 2.4, t) + 0.04 * S(t * 4) * smooth(1.6, 2, t); arms(A, { az: 0.3 + 0.95 * full, eb: 0.25, ax: 0 }); for (const i of [L, R]) { fingers(A, i, 0, 0.15); A.feet[i].x = (i ? -1 : 1) * 0.05 * full; A.feet[i].pitch = 0.5 * smooth(1.5, 2, t); } A.P.dx = -0.15; A.face.style = full > 0.9 ? 'round' : null; A.face.size = 1 + 0.2 * full; A.face.mouth = [3 + 3 * full, 0.3, 0]; A.rz = 0.07 * S(t * 2.6) * smooth(1.6, 2, t); A.py = 0.8; }
    else if (flying) {
      const a = go * 17, r = smooth(0, 0.15, go) * smooth(1, 0.82, go); A.x = 1.05 * S(a) * r; A.z = -0.55 + 0.55 * C(a * 0.73) * r; A.z *= r; A.y = 0.28 + r * (0.62 + 0.45 * S(a * 1.37 + 0.5)); A.py = 0.85; A.rx = go * TAU * 3; A.rz = S(a * 1.9) * 0.9 * r; A.ry = go * TAU * 2;
      const s = lerp(0.50, -0.06, go); A.sx = 1 + s + 0.05 * S(t * 55); A.sy = 1 + 0.06 * S(t * 47); arms(A, { az: 1.5 + 0.7 * S(t * 23), eb: 0.3, ax: 0.6 * S(t * 19) }); for (const i of [L, R]) { A.feet[i].z = 0.3 * S(t * 21 + i * 2); A.feet[i].y = 0.1; } A.face.style = go > 0.5 ? 'swirl' : 'round'; A.face.mouth = MOUTH.shout; A.snap = 30;
      if (X.every(0.06, 2.5, 5.0)) X.gas(1.1, 1, { size: rnd(0.13, 0.22) });
    } else { const s = t < 6.5 ? 1 : 0; X.flat(0, 0, 0.7); A.P.hy = 0; A.sy = lerp(0.20 + 0.05 * Math.max(0, ring(t, 5.2, 20, 5)), 1, flat) + (1 - s) * ring(t, 6.6, 20, 5) * 0.25; A.sx = lerp(1.42, 1, flat) - (1 - s) * ring(t, 6.6, 20, 5) * 0.12; A.y = 0.18 * (1 - flat); A.face.style = flat < 0.5 ? 'swirl' : null; A.face.mouth = flat < 0.5 ? MOUTH.sad : MOUTH.smile; arms(A, { az: 1.2 * (1 - flat), eb: 0.2 }); A.cam.pitch = 0.16 * (1 - flat); }
    if (X.at(2.5)) { X.sound('pop'); X.sound('balloon'); X.word('prrt', X.spot(-0.5, 1.7, 0.1), { size: 0.4 }); }
    if (X.at(5.2)) { X.sound('squish'); X.word('splat', X.spot(0, 0.95, 0.2)); X.blades(0, 0, 1); } if (X.at(5.9)) X.fart({ len: 0.3, from: 90, to: 50, loud: 0.3, rough: 1 }); if (X.at(5.95)) X.gas(0.5, 1); if (X.at(6.5)) X.sound('boing');
    A.cam.dist = t > 2.2 && t < 5.6 ? 1.3 : 1; A.cam.up = t > 2.2 && t < 5.2 ? 0.25 : t < 6.5 && t >= 5.2 ? -0.3 : 0;
  } },
  // ---------------------------------------------------------------- Parts that come loose
  // His head is on a thread, it turns out
  unscrew: { time: 6.2, play(t, A, X) {
    const off = smooth(0.9, 2.5, t), pop = on(t, 2.55, 3.5, 0.08), back = smooth(3.6, 4.5, t);
    A.head.spin = off * off * TAU * 4 - (t > 3.6 ? back * TAU * 2 - (1 - smooth(5.25, 5.4, t)) * PI * back : 0); // ends up the wrong way around first
    A.head.up = 0.14 * off * (1 - back) + pop * (0.26 + 0.20 * ring(t, 2.55, 17, 2.2));
    for (const i of [L, R]) { const s = i ? -1 : 1, busy = t < 0.9 ? smooth(0.3, 0.7, t) : 0; if (t < 0.9 || (t > 3.5 && t < 4.6)) reach(A, i, s * 0.21, 1.52 + 0.08 * (1 - back) * (t > 3 ? 1 : 0) + 0.02 * S(t * 14), 0.04, t < 0.9 ? busy : 1, 0.1); else arm(A, i, { az: 0.5 + 0.2 * S(t * 9 + i * 2), eb: 0.6, ax: 0.2 }); fingers(A, i, 0.25, 0.12); }
    if (t > 1 && t < 3.5) { A.face.style = off > 0.6 ? 'swirl' : 'round'; A.face.mouth = MOUTH.oh; }
    if (t > 4.6 && t < 5.25) { A.face.open = 0.9; arm(A, L, { az: 1.1, eb: 1.5, tw: -0.9 }); arm(A, R, { az: 1.1, eb: 1.5, tw: -0.9 }); both(A, 'sh', 0.25); }
    if (t > 5.2) { reach(A, L, 0.24, 1.5, 0.1, smooth(5.5, 5.3, t), 0.1); A.face.smile = 1; A.face.mouth = MOUTH.smile; A.P.dz = 0.14; }
    if (A.head.up > 0.05) X.toy('spring', { from: X.on('neck', 0, 0.02, 0), to: X.on('head', 0, -0.12, 0) });
    if (X.every(Math.max(0.09, 0.26 - off * 0.2), 0.95, 2.45)) X.sound('servo', 1.5); if (X.at(0.9)) X.sound('up'); if (X.at(2.55)) { X.sound('boing', 1); X.word('boing', X.spot(0.35, 2.05, 0.1)); X.spray('gear', X.spot(0, 1.35, 0), 4, 0.8); } if (X.every(0.13, 3.65, 4.4)) X.sound('servo', 1.5);
    if (X.at(4.7)) { X.sound('deny'); X.doodle('huh', X.spot(0.05, 2.05, 0), { size: 0.24, life: 0.9, vy: 0.1 }); } if (X.at(5.25)) { X.sound('bonk'); X.word('bonk', X.spot(0.38, 1.75, 0.1), { size: 0.3 }); } A.cam.up = 0.12 * off;
  } },
  // Good hands. Bad idea
  headball: { time: 7.4, play(t, A, X) {
    const take = smooth(0.35, 0.7, t), B = 0.44, from = 1.15, n = (t - from) / B, drib = n > 0 && n < 5, H = A.head;
    if (t < from) { const k = smooth(0.7, 1.1, t); H.w = take; H.x = 0.30 * -k; H.y = lerp(1.44 + 0.22 * on(t, 0.5, 0.95, 0.2), 0.95, k); H.z = 0.30 * k; H.rx = 0; for (const i of [L, R]) reach(A, i, H.x + (i ? -0.17 : 0.17) * lerp(1, 0.9, k), H.y + 0.08, H.z, smooth(0.05, 0.3, t), 0.1); A.face.style = k > 0.1 ? 'round' : null; A.face.mouth = MOUTH.small; }
    else if (drib) { const u = n % 1, h = Math.abs(1 - 2 * u); H.w = 1; H.x = -0.32; H.z = 0.32; H.y = 0.16 + 0.78 * (1 - (1 - h) ** 1.8); H.rx = n * 2.6; squashHead(A, u); reach(A, R, -0.32, H.y > 0.7 ? H.y + 0.24 : 0.98, 0.30, 1, 0.1); arm(A, L, { az: 0.7, eb: 0.9, ax: 0.3 }); crouch(A, 0.16 + 0.03 * h); A.P.dx = 0; A.face.style = 'swirl'; A.face.mouth = MOUTH.shout; for (let i = 0; i < 5; i++) { if (X.at(from + (i + 0.5) * B)) { X.sound('bonk', 0.5); X.blades(-0.32, 0.32, 0.35); } } X.flat(-0.32, 0.34, 0.4); }
    else if (t < 4.75) { const k = smooth(3.35, 3.6, t); H.w = 1; H.x = lerp(-0.32, -0.34, k); H.z = lerp(0.32, 0.16, k); H.y = lerp(0.94, 1.66, k); H.ry = (t - 3.35) * 15; reach(A, R, -0.34, H.y - 0.21, 0.16, 1, 0.1); point(A, R); arm(A, L, { az: 1.1, eb: 1.9, tw: 1.1 }); A.P.hrz = 0.1; A.face.style = 'swirl'; A.face.mouth = MOUTH.oh; if (X.at(3.5)) X.sound('dizzy'); if (X.every(0.3, 3.5)) X.doodle('star', X.spot(-0.34, 2.0, 0.16), { vx: rnd(-0.8, 0.8), vy: 0.7, gravity: 1.5, size: 0.13, life: 0.8, spin: 3 }); }
    else if (t < 6.0) { const u = (t - 4.75) / 1.25; H.w = 1; H.x = lerp(-0.34, 0, smooth(0, 0.9, u)); H.z = lerp(0.16, 0, u); H.y = lerp(1.66, 1.42, u) + 4 * u * (1 - u) * 1.0; H.rx = u * TAU * 2; H.ry = (1 - u) * 21 % TAU * (1 - u); walk(A, t * 2.6, 0.05, 0.16); for (const i of [L, R]) arm(A, i, { az: 2.3 + 0.3 * S(t * 17 + i), eb: 0.5, ax: 0.3 }); A.P.hx = 0.05 * S(t * 15); A.face.style = 'round'; A.face.mouth = MOUTH.shout; if (X.at(4.76)) X.sound('up'); if (X.at(5.4)) X.sound('down'); }
    else { H.w = 1 - smooth(6.0, 6.04, t); H.x = 0; H.y = 1.42; H.z = 0; squash(A, -0.14 * ring(t, 6.0, 20, 6)); A.face.smile = 1; A.face.mouth = MOUTH.grin; arms(A, { az: 2.3, eb: 0.35 }, smooth(6.15, 6.35, t)); if (X.at(6.0)) { X.sound('pop'); X.word('pop', X.spot(0.35, 1.75, 0.1), { size: 0.32 }); } if (X.at(6.25)) { X.sound('tada'); X.spray('star', X.spot(0, 1.6, 0), 7, 1); } }
    A.cam.up = t > 4.4 && t < 6.1 ? 0.45 : 0; A.cam.dist = t > 4.4 && t < 6.1 ? 1.18 : 1.05;
  } },
  // The flying fist works perfectly. Almost
  fist: { time: 6.0, wide: true, play(t, A, X) {
    const wind = on(t, 0.3, 1.15, 0.3), u = clamp((t - 1.2) / 1.9, 0, 1), F = A.fist, hit = 3.1;
    F.side = R; A.ry = 0.95 * smooth(0, 0.4, t) * smooth(5.8, 5.3, t);
    if (t < 1.2) { A.P.hy = -0.12 * wind; A.P.cy = -0.55 * wind; A.P.hry = -0.25 * wind; arm(A, R, { ax: -0.6, eb: 2.0, az: 0.4 }, wind); arm(A, L, { ax: 1.3, eb: 0.3, az: 0.1 }, wind); fingers(A, R, 1.4); A.feet[R].z = -0.20 * wind; A.feet[L].z = 0.14 * wind; A.face.open = 0.6; A.face.tilt = -0.25; A.face.mouth = MOUTH.flat; }
    else if (t < hit) {
      arm(A, R, { ax: 1.5, eb: 0.05, az: 0.05 }); arm(A, L, { ax: 0.2, eb: 1.6, az: 0.5 }); A.P.cy = 0.35; fingers(A, R, 1.4); A.feet[R].z = -0.18; A.feet[L].z = 0.14; A.P.hy = -0.06; A.snap = 26;
      const a = u * PI * 1.04 - 0.1, k = smooth(0.80, 1, u), c = C(0.95), s = S(0.95); // around the picture: right, over the top, and into the back of his head
      const px = lerp(C(a) * 1.15, -0.24, k), pz = lerp(0.25, 0, k); F.w = 1; F.x = px * c - pz * s; F.z = px * s + pz * c; F.y = lerp(1.25 + S(a) * 0.95, 1.52, k); F.rx = -PI / 2 + u * 0.4; F.ry = 0; F.rz = t * 9;
      A.P.dy = u < 0.5 ? -0.2 - u * 1.6 : 0.9 * (u - 0.5) * 2; A.face.smile = u < 0.35 ? 1 : 0; A.face.style = u > 0.35 ? 'round' : null; A.face.mouth = u > 0.35 ? MOUTH.small : MOUTH.grin;
      if (X.every(0.05, 1.2, 3.05)) { const p = X.on('hand_R'); X.doodle(Math.random() < 0.4 ? 'star' : 'dust', p, { size: rnd(0.07, 0.13), life: 0.55, grow: 0.6 }); }
    } else {
      const k = smooth(hit, hit + 0.12, t) * smooth(4.0, 3.7, t); F.w = t < 4.3 ? 1 : 1 - smooth(4.3, 4.7, t); F.x = -0.1 * smooth(3.1, 3.5, t) - 0.18 * smooth(3.5, 4.2, t); F.z = -0.24 + 0.42 * smooth(3.5, 4.2, t); F.y = 1.5 + 0.35 * arc(t, 3.1, 4.3); F.rx = -PI / 2; F.rz = (t - 3.1) * 10 * smooth(4.3, 3.6, t);
      A.P.dx = 0.75 * k; A.P.nx = 0.4 * k; A.P.sx = 0.3 * k; A.z = 0.10 * k; A.P.hy = -0.08 * k; arm(A, R, { ax: 1.0, eb: 0.9, az: 0.2 }, smooth(5.0, 4.4, t)); fingers(A, R, t > 4.2 ? 0.05 : 1.4, 0.14); arm(A, L, { az: 0.9 * k, eb: 0.5 });
      if (t < 4.5) { A.face.style = 'swirl'; A.face.mouth = MOUTH.sad; } else { A.face.smile = 1; A.face.mouth = MOUTH.smile; if (t > 4.8) { reach(A, L, 0.05, 1.62, -0.10, smooth(5.8, 5.4, t), 0.3); A.P.dz = -0.1; } }
      if (t < 4.5 && X.every(0.17, 3.2)) X.doodle('star', X.on('head', 0.26 * S(t * 7), 0.30, 0.26 * C(t * 7)), { size: 0.12, life: 0.45, spin: 4 });
    }
    if (X.at(1.2)) { X.sound('pop'); X.sound('up'); X.shake(0.5); } if (X.at(hit)) { X.sound('bonk', 1); X.shake(0.6); X.word('bonk', X.spot(0.1, 1.95, 0.1)); } if (X.at(4.6)) X.sound('pop');
    A.cam.dist = t > 1 && t < 3.4 ? 1.15 : 1;
  } },
  // ---------------------------------------------------------------- Visitors
  sneeze: { time: 7.6, toys: true, play(t, A, X) {
    const near = smooth(0.1, 1.5, t), sit = t > 1.5 && t < 4.3, blow = clamp((t - 4.3) / 0.75, 0, 1), home = smooth(5.6, 6.9, t), flap = S(t * (sit ? 9 : 34)) * (sit ? 0.5 : 0.85) - 0.55, nose = X.on('head', 0, 0.045, 0.25), p = X.spot(1.3, 1.9, 0.9);
    if (t < 4.3) p.lerp(nose, near); else if (t < 5.6) { p.copy(nose); X.spot(lerp(0, 0.9, blow), 1.5 + 0.8 * smooth(0, 1.2, (t - 4.3)), lerp(0.3, 1.1, blow), p); } else { X.spot(0.9, 2.3, 1.1, p); p.lerp(X.on('head', 0.02, 0.27, 0.05), home); }
    if (!sit) p.y += 0.06 * S(t * 7) * (1 - home);
    const b = X.toy('butterfly', { at: p, s: (sit ? 0.8 : 1.1) * smooth(0, 0.3, t) * smooth(7.6, 7.3, t), rx: sit ? 1.25 : t > 4.3 && t < 5.5 ? t * 14 : 0.45 + 0.35 * home, ry: sit ? 0 : t < 1.5 ? -2 : 0.5 }); if (b) { b.hinges.wing_L.rotation.z = -flap; b.hinges.wing_R.rotation.z = flap; }
    const ah = [2.3, 2.95, 3.6].reduce((v, w, i) => v + smooth(w, w + 0.12, t) * smooth(w + 0.5, w + 0.3, t) * (0.5 + 0.25 * i), 0);
    if (t < 1.5) { A.P.dy = 0.45 * (1 - near); A.P.dx = -0.15; A.face.smile = 1; }
    else if (t < 4.3) { A.face.cross = 9 * smooth(1.5, 1.8, t); A.face.style = 'round'; A.face.mouth = ah > 0.1 ? [3 + 2 * ah, 1 + 4 * ah, 0] : MOUTH.small; A.P.dx = -0.45 * ah; A.P.cx = -0.35 * ah; A.P.sx = -0.15 * ah; A.P.hy = 0.01 * ah; for (const i of [L, R]) { arm(A, i, { az: 0.25 + 0.7 * ah, eb: 0.6 + ah, ax: 0.1 }); fingers(A, i, 0.1, 0.15); } if (ah > 0.1) A.face.open = 0.3; }
    else if (t < 5.3) { const u = clamp((t - 4.36) / 0.75, 0, 1); A.rx = -TAU * u; A.py = 0.75; A.y = 0.75 * 4 * u * (1 - u); A.z = -0.9 * u; pose(A, { sx: 0.7, cx: 0.5, dx: 0.5 }, on(t, 4.3, 5.1, 0.1)); for (const i of [L, R]) { A.feet[i].y = 0.38 * on(t, 4.4, 5.05, 0.1); A.feet[i].z = 0.2 * on(t, 4.4, 5.05, 0.1); } arms(A, { ax: 1.2, eb: 1.3 }, on(t, 4.3, 5.1, 0.1)); A.face.style = 'squeeze'; A.face.mouth = MOUTH.shout; A.snap = 34; }
    else { const k = smooth(5.3, 6.4, t); A.z = -0.9 * (1 - k); walk(A, k * 2.0, 0.14 * S(PI * k), 0.10 * S(PI * k)); arms(A, { ax: 0.1, eb: 0.4, az: 0.2 }); A.face.smile = 1; A.face.y = 6 * home; A.P.dx = -0.25 * home; if (t < 5.9) { A.face.style = 'swirl'; } else A.face.mouth = MOUTH.smile; }
    for (const [i, w] of [2.3, 2.95, 3.6].entries()) if (X.at(w)) X.sound('ah', i * 0.45);
    if (X.at(4.3)) { X.sound('sneeze'); X.shake(1); X.word('achoo', X.spot(-0.45, 1.85, 0.3), { size: 0.44 }); const m = X.on('head', 0, -0.05, 0.25); for (let i = 0; i < 9; i++) X.doodle(i % 3 ? 'drop' : 'dust', m, { vx: rnd(-1.4, 1.4), vy: rnd(-0.4, 1), vz: rnd(0.6, 2), gravity: 2, size: rnd(0.07, 0.14), life: 0.8 }); } if (X.at(5.1)) { X.sound('land', 0.7); X.blades(0, -0.9, 0.8); } if (X.at(7.0)) { X.sound('kiss'); X.float('heart'); }
    A.cam.dist = t > 4.1 && t < 6 ? 1.15 : 1;
  } },
  // It is raining ducks
  ducks: { time: 7.4, toys: true, play(t, A, X) {
    const hits = [0.9, 2.75, 3.3, 3.8], stack = []; let bump = 0;
    for (const [i, h] of hits.entries()) { const fall = clamp((t - (h - 0.55)) / 0.55, 0, 1); if (t > h - 0.55) { const tilt = ring(t, h, 15, 3), rest = X.on('head', 0.012 * i * S(t * 3 + i), 0.21 + 0.245 * i, 0); rest.y += 3.0 * (1 - fall * fall); stack.push([rest, tilt]); } bump += t > h ? Math.exp(-(t - h) * 8) : 0; if (X.at(h)) { X.sound('quack', i ? 0.5 : 1); X.sound('bonk', 0.5); if (!i) X.word('quack', X.spot(0.5, 2.0, 0.1)); X.spray('star', X.on('head', 0, 0.28, 0), 3, 0.7); } }
    const gone = smooth(6.6, 7.0, t), toss = gone > 0 ? gone : 0;
    for (const [i, [p, tilt]] of stack.entries()) { if (toss) { p.x += (i - 1.5) * 0.9 * toss; p.y += 1.3 * S(PI * toss) - 1.0 * toss; } X.toy('duck', { at: p, s: 0.86 * (1 - toss), rz: 0.3 * tilt + 0.05 * S(t * 3 + i * 0.5) * i + toss * 5, ry: 0.25 * S(i * 2.1), sy: 1 - 0.3 * Math.max(0, tilt) }, i); }
    for (let i = 0; i < 7; i++) { const w = 4.5 + i * 0.19, x = [-0.75, 0.62, -0.42, 0.9, -1.0, 0.36, -0.15][i], z = [0.3, 0.35, -0.5, -0.3, -0.2, 0.75, 0.9][i]; if (t < w || t > 7.3) continue; const u = t - w, k = u / 0.45, y = k < 1 ? 3.2 * (1 - k * k) : 0.28 * arc(u, 0.45, 0.85) + 0.10 * arc(u, 0.85, 1.05), s = 0.9 * smooth(7.3, 6.9, t); X.flat(x, z, 0.22); X.toy('duck', { x, z, y: y + 0.10, s, ry: i * 1.3, rz: k < 1 ? k * 3 - 3 : 0.1 * S(t * 9 + i), sy: 1 - 0.35 * Math.max(0, ring(t, w + 0.45, 18, 6)) }, 4 + i); if (X.at(w + 0.45)) { X.sound('quack', 0.3); X.blades(x, z, 0.25); } }
    squash(A, -0.13 * Math.min(1, bump)); A.P.hy = -0.05 * bump;
    if (t < 0.85) { A.face.smile = 1; innocentLook(A, t); } else if (t < 1.7) { A.face.style = 'squeeze'; A.face.mouth = MOUTH.small; } else if (t < 2.6) { A.face.y = 9; A.face.style = 'round'; A.face.mouth = MOUTH.oh; A.P.dx = -0.12; } else if (t < 4.3) { A.face.style = bump > 0.3 ? 'squeeze' : 'round'; A.face.mouth = MOUTH.small; } else { A.face.smile = 1; A.face.mouth = MOUTH.grin; }
    if (t > 2.6) { const w = S(t * 3); arms(A, { az: 1.45, eb: 0.15, ax: 0.1 }); A.P.azL += 0.25 * w; A.P.azR -= 0.25 * w; A.P.hrz = 0.05 * w; A.P.sz = -0.06 * w; A.feet[L].y = 0.10 * Math.max(0, w); for (const i of [L, R]) fingers(A, i, 0.05, 0.12); }
    if (gone > 0) { arms(A, { az: 2.5, eb: 0.2 }); A.y = 0.16 * arc(t, 6.6, 6.95); } if (X.at(6.6)) { X.sound('boing'); X.word('haha', X.spot(0, 1.95, 0.2)); }
    A.cam.up = t > 2.3 && t < 6.9 ? 0.42 : 0.05; A.cam.dist = t > 2.3 && t < 7 ? 1.25 : 1;
  } },
  // ---------------------------------------------------------------- Dancing
  floss: { time: 5.4, play(t, A, X) {
    const b = t * 2.35, a = S(b * PI), fast = on(t, 0.1, 5.2, 0.3), f = S(b * PI * 0.5) > 0 ? 1 : -1;
    A.snap = 30; A.P.hx = a * 0.085 * fast; A.P.hrz = a * 0.16 * fast; A.P.hy = -0.05 - 0.02 * Math.abs(a); A.P.sz = -a * 0.20 * fast; A.P.dz = a * 0.10; for (const i of [L, R]) { const s = i ? -1 : 1; reach(A, i, s * 0.15 - a * 0.36, 0.80 + 0.10 * a * a, (i ? -1 : 1) * f * 0.25 * (0.4 + 0.6 * Math.abs(a)), fast, 0.2); fingers(A, i, 1.35); A.feet[i].x = s * 0.05; }
    A.face.smile = 1; A.face.mouth = Math.floor(t) % 2 ? MOUTH.grin : MOUTH.smile; A.face.wink = t > 3.1 && t < 3.6 ? 1 : 0;
    if (X.every(0.4255, 0.2, 5)) { X.sound('strum', 0.05); X.float(Math.random() < 0.5 ? 'note' : 'notes', { size: 0.15 }); } if (X.at(5.0)) { X.sound('toot', 0.2); X.gas(0.6, 2); } if (t > 5.0) { A.face.style = 'round'; A.face.mouth = MOUTH.small; }
  } },
  // A robot doing the robot
  therobot: { time: 6.2, play(t, A, X) {
    const B = 0.40, n = Math.floor(t / B), q = n % 8; A.snap = 42; A.face.style = 'bar'; A.face.mouth = MOUTH.flat;
    const E = PI / 2, M = [[1, 1, 0, 0], [1, -1, 0.5, 0], [-1, 1, -0.5, 0], [-1, -1, 0, 0.3], [1, 1, 0.6, 0.3], [1, -1, 0.6, -0.3], [-1, 1, -0.6, -0.3], [1, 1, 0, 0]][q];
    for (const i of [L, R]) { const v = M[i]; arm(A, i, v > 0 ? { ax: 0.1, az: 0.15, tw: 0, eb: E } : { ax: 0.02, az: E, tw: E, eb: E }); fingers(A, i, 0); A.P[`c2${SIDES[i]}`] = 0; }
    A.P.dy = M[2]; A.P.cy = M[2] * 0.5; A.P.sz = M[3] * 0.4; A.P.hrz = -M[3] * 0.3; A.P.dz = M[3] * -0.5; A.P.hy = -0.03 - (q % 2) * 0.05; A.ry = M[2] * 0.3;
    if (t > 4.6) { arm(A, L, { ax: 0.02, az: E, tw: E, eb: E + 0.55 * S((t - 4.6) * 8) * smooth(6.1, 4.7, t) }); arm(A, R, { ax: 0.1, az: 0.1, eb: 0.1 }); A.P.dy = 0.7; A.P.cy = 0; A.P.dz = 0; A.ry = 0; A.snap = 20; }
    if (X.every(B, 0, 6)) { X.sound('servo', 3); X.sound('tick', 0.4); } if (X.every(B * 4, 0.2, 5)) X.spray('gear', X.spot(0, 1.3, 0.1), 2, 0.8);
  } },
  // Out of the way, everybody
  worm: { time: 7.0, wide: true, play(t, A, X) {
    const down = smooth(0.55, 0.95, t), up = smooth(5.7, 6.15, t), lie = down * (1 - up), w = (t - 1) * 8.2, go = on(t, 1.0, 5.5, 0.3);
    const slide = lerp(0.0, 1, clamp((t - 1) / 4.4, 0, 1)); A.ry = 1.35 * smooth(0, 0.35, t) * (1 - smooth(6.3, 6.9, t)); A.rx = PI * 0.5 * lie; A.x = (-0.95 + 1.15 * slide) * lie; A.y = 0.32 * lie + 0.5 * arc(t, 0.45, 0.95) + 0.3 * arc(t, 5.65, 6.2); A.z = -0.1 * lie; A.snap = 24;
    if (t > 0.7 && t < 6) for (let i = 0; i < 4; i++) { X.flat(A.x + i * 0.45 - 0.1, -0.05, 0.36); X.flat(A.x + i * 0.45 - 0.1, 0.40, 0.4, 0.6); } A.cam.pitch = 0.16 * lie; A.cam.up = -0.45 * lie; A.cam.dist = 1 + 0.15 * lie;
    if (t < 0.5) { crouch(A, 0.25 * smooth(0.1, 0.4, t)); arms(A, { ax: -0.5, eb: 0.3 }); A.face.smile = 1; }
    else if (lie > 0.3) { const k = go; A.P.hz = -0.15 * S(w) * k; A.P.hrx = 0.42 * C(w) * k; A.P.sx = (-0.45 * S(w - 0.9) - 0.15) * k; A.P.cx = (-0.42 * S(w - 1.3) - 0.2) * k; A.P.nx = -0.35; A.P.dx = -0.60 - 0.20 * S(w - 1.9) * k; for (const i of [L, R]) { A.feet[i].z = -0.17 * S(w + 1.0) * k; A.feet[i].pitch = 0.9; arm(A, i, { ax: 0.5 + 0.25 * S(w - 1) * k, az: 0.75, eb: 1.9, tw: 0.2 }); fingers(A, i, 0.1, 0.1); } A.face.style = 'squeeze'; A.face.mouth = MOUTH.grin; }
    else { A.face.smile = 1; A.face.mouth = MOUTH.grin; arms(A, { az: 2.4, eb: 0.3 }, smooth(6.0, 6.3, t)); }
    if (X.at(0.5)) X.sound('boing'); if (X.at(0.95)) { X.sound('land', 0.6); X.blades(0, 0, 0.8); X.dust(-0.2, 0, 4); } if (X.every(0.766, 1.1, 5.5)) { X.sound('strum', 0.2); X.blades(A.x + 0.4, 0, 0.3); X.float('notes', { size: 0.15 }); } if (X.at(5.65)) X.sound('boing'); if (X.at(6.2)) X.sound('tada');
  } },
  headspin: { time: 7.0, play(t, A, X) {
    const over = smooth(0.5, 1.1, t), end = smooth(4.3, 4.75, t), inv = over * (1 - end), sp = clamp((t - 0.9) / 3.5, 0, 1), k = on(t, 1.0, 4.35, 0.3), drunk = on(t, 4.9, 6.9, 0.3);
    A.rx = PI * over + PI * end; A.py = 0.85; A.y = -0.10 * inv + 0.35 * (arc(t, 0.5, 1.1) + arc(t, 4.3, 4.8)); A.ry = TAU * 5 * (sp * sp * (3 - 2 * sp)); A.snap = 20; X.flat(0, 0, 0.5);
    if (t < 0.5) { crouch(A, 0.3); A.face.tilt = 0.1; }
    if (k > 0) { const o = 0.5 + 0.5 * S(t * 3.2); pose(A, { hrx: 0, sx: 0, cx: 0, dx: 0, nx: 0 }); for (const i of [L, R]) { const s = i ? -1 : 1; A.feet[i].x = s * (0.16 + 0.42 * o) * k; A.feet[i].y = (0.02 + 0.22 * o) * k; A.feet[i].z = (i ? -0.25 : 0.25) * (1 - o) * k; A.feet[i].pitch = 0.9; arm(A, i, { az: 1.9, eb: 0.9, ax: 0.25, tw: 0 }, k); fingers(A, i, 0.05, 0.14); } A.face.smile = 1; A.face.mouth = MOUTH.grin; }
    if (t > 4.7) { A.P.hrz = 0.16 * S(t * 5) * drunk; A.P.sz = 0.18 * S(t * 5 - 0.6) * drunk; A.P.dz = 0.35 * S(t * 5 - 1.2) * drunk; A.P.dx = 0.2; A.P.hx = 0.08 * S(t * 5) * drunk; A.x = 0.10 * S(t * 2.5) * drunk; walk(A, t * 1.1, 0.06 * drunk, 0.10 * drunk); arms(A, { az: 0.8, eb: 0.5, ax: 0.2 }); A.face.style = 'swirl'; A.face.mouth = MOUTH.sad; if (X.every(0.16)) X.doodle(Math.random() < 0.7 ? 'star' : 'swirl', X.on('head', 0.30 * S(t * 6), 0.34, 0.30 * C(t * 6)), { size: 0.13, life: 0.55, spin: 4 }); }
    if (X.at(0.5)) X.sound('boing'); if (X.every(0.55, 1.1, 4.2)) X.sound('roll'); if (X.every(0.2, 1.1, 4.2)) X.blades(0, 0, 0.35); if (X.at(4.75)) { X.sound('land', 0.7); X.blades(0, 0, 0.7); } if (X.at(4.95)) X.sound('dizzy');
  } },
  // So graceful. Until the bow
  ballet: { time: 7.2, play(t, A, X) {
    const rise = smooth(0.3, 0.8, t) * smooth(4.0, 3.7, t), spin = clamp((t - 0.95) / 2.7, 0, 1), bow = on(t, 4.5, 6.3, 0.45), caught = t > 5.3;
    A.ry = TAU * 4 * (spin * spin * (3 - 2 * spin)); A.P.hy = 0.05 * rise; A.feet[L].pitch = 0.95 * rise; A.feet[L].toe = 0.5 * rise; A.feet[L].y = 0.055 * rise; A.feet[L].x = -0.07 * rise; A.feet[R].y = 0.42 * rise; A.feet[R].x = 0.10 * rise; A.feet[R].z = 0.06 * rise; A.feet[R].out = 1.6 * rise; A.feet[R].pitch = 1.0 * rise;
    for (const i of [L, R]) { const s = i ? -1 : 1; reach(A, i, s * 0.10, 1.86, 0.10, rise, 0.4); fingers(A, i, 0.18); } A.face.open = rise > 0.5 ? 0.05 : null; A.face.smile = 1; A.face.mouth = MOUTH.smile;
    if (t > 4 && t < 4.5) { A.P.hrz = 0.12 * S(t * 16); arms(A, { az: 1.5, eb: 0.2 }); }
    if (bow > 0) { A.P.hrx = 0.35 * bow; A.P.sx = 0.45 * bow; A.P.cx = 0.3 * bow; A.P.dx = 0.1 * bow; A.P.hy = -0.10 * bow; A.P.hz = -0.10 * bow; A.feet[R].z = -0.34 * bow; A.feet[R].pitch = 0.6 * bow; A.ry += -0.95 * bow; arm(A, L, { az: 1.5, eb: 0.3, ax: 0.2 }, bow); reach(A, R, 0.02, 0.92, 0.28, bow); }
    if (caught) { const k = smooth(5.3, 5.4, t); A.face.open = null; A.face.style = 'round'; A.face.size = 1.25; A.face.mouth = MOUTH.small; A.P.dx = -0.55 * k; A.P.dy = 0.75 * k * on(t, 5.3, 6.4); A.face.color = t > 5.6 ? '#ff7fa8' : null; if (t > 6.1) { reach(A, L, 0.06, 1.47, 0.24, 1, 0); reach(A, R, -0.06, 1.47, 0.24, 1, 0); } }
    if (X.every(0.22, 1, 3.6)) X.doodle('sparkle', X.spot(rnd(-0.5, 0.5), rnd(0.6, 1.9), rnd(-0.3, 0.3)), { size: rnd(0.08, 0.15), life: 0.8, vy: 0.2 }); if (X.every(0.3, 0.6, 3.8)) X.sound('point', 0.6); if (X.at(5.25)) { X.fart({ len: 0.62, from: 235, to: 175, rough: 0.5, loud: 0.5 }); X.gas(1.1, 3); X.word('poot', X.on('hips', 0, 0.35, -0.4), { size: 0.30 }); } if (X.at(5.9)) X.word('oops', X.spot(0.35, 1.95, 0.1), { size: 0.22, vy: 0.15 });
  } },
  moonwalk: { time: 6.4, play(t, A, X) {
    const go = clamp((t - 0.5) / 3.0, 0, 1), m = t > 0.5 && t < 3.5, p = (t - 0.5) * 1.9, spin = smooth(3.6, 4.2, t), pz = smooth(4.2, 4.35, t) * smooth(6.3, 6.0, t); A.ry = (PI / 2) * smooth(0, 0.35, t) * (1 - spin) + TAU * spin; A.x = m || t >= 3.5 ? 0.55 * smooth(0, 0.5, t) - 1.1 * go + 0.55 * smooth(4.2, 6.2, t) : 0.55 * smooth(0, 0.5, t); A.snap = 24;
    if (t < 3.5) { A.P.sx = 0.12; A.P.hy = -0.05; for (const i of [L, R]) { const q = ((p + i * 0.5) % 1 + 1) % 1, flat = q < 0.5; A.feet[i].z = (flat ? lerp(0.20, -0.20, q * 2) : lerp(-0.20, 0.20, q * 2 - 1)) * smooth(0.4, 0.6, t); A.feet[i].pitch = flat ? 0 : 0.95 * S((q * 2 - 1) * PI) ** 0.5 || 0; A.feet[i].toe = flat ? 0 : 0.7; } arm(A, L, { ax: 0.5 * S(p * TAU), eb: 0.6 }); reach(A, R, -0.05, 1.66, 0.20, 1, 0.5); fingers(A, R, 0.5); A.P.dx = 0.25; A.P.nx = 0.1; A.face.open = 0.55; A.face.mouth = MOUTH.smile; A.P.hz = 0.02 * S(p * TAU * 2); }
    else if (pz < 0.5 && t < 5) { arms(A, { ax: 0.5, eb: 1.8, az: 0.05 }); }
    else { for (const i of [L, R]) { A.feet[i].pitch = 0.95 * pz; A.feet[i].toe = 0.5 * pz; A.feet[i].y = 0.05 * pz; } A.feet[L].x = 0.12; A.P.hy = 0.045 * pz; A.P.hrz = 0.10 * pz; A.P.sz = -0.2 * pz; arm(A, L, { az: 2.45, eb: 0.02, ax: 0.1 }, pz); point(A, L); reach(A, R, -0.16, 0.90, 0.14, pz, 0.1); A.P.dz = -0.12; A.P.dy = 0.5; A.face.open = 0.5; A.face.mouth = MOUTH.smile; }
    if (X.every(0.263, 0.5, 3.5)) X.sound('strum', 0.04); if (X.every(0.526, 0.6, 3.4)) X.float('note', { size: 0.15 }); if (X.at(3.6)) X.sound('up'); if (X.at(4.25)) { X.sound('hic'); X.sound('golden'); X.spray('star', X.on('chest', 0, 0.1, 0.2), 7, 1); } if (X.at(4.65)) X.doodle('sparkle', X.on('hand_L', 0, -0.16, 0), { size: 0.36, life: 0.9, spin: 2 });
  } },
  guitar: { time: 6.4, play(t, A, X) {
    const B = 0.24, n = Math.floor(t / B), solo = on(t, 2.1, 4.3, 0.25), mill = on(t, 4.3, 5.3, 0.1), jump = arc(t, 5.3, 5.85), st = S(t * TAU / (B * 2)); A.snap = 26; A.ry = -0.45 * smooth(0, 0.4, t) * smooth(6.3, 5.9, t); X.flat(0, 0.1, 0.5 * solo + 0.1);
    A.P.hy = -0.10 - 0.26 * solo; A.P.hz = 0.04 * solo; A.P.hrx = -0.10 - 0.25 * solo; A.P.sx = -0.15 * solo; A.P.cx = -0.2 * solo; A.feet[L].x = 0.16; A.feet[R].x = -0.16; A.feet[R].z = -0.14 - 0.2 * solo; A.feet[R].pitch = 0.9 * solo; A.feet[R].toe = 0.7 * solo; A.feet[L].z = 0.16;
    A.P.dx = (0.30 * (S(t * TAU / (B * 2)) > 0 ? 1 : -0.3)) * (1 - solo) - 0.35 * solo; A.P.dz = 0.12 * S(t * 7);
    reach(A, L, 0.40, 1.12 + (0.06 * S(n * 2.4) - 0.24) * solo, 0.26 + 0.06 * solo - 0.03 * S(n * 1.7), 1, -0.1); fingers(A, L, 0.9 + 0.35 * S(t * 26)); if (mill > 0.1) { const a = (t - 4.3) * 13; arm(A, R, { ax: a % TAU, eb: 0.05, az: 0.3 }); A.snap = 60; A.hands[R].w = 0; A.P.axR = Math.PI * 0.5 + 2.4 * S(a); } else reach(A, R, -0.08, 0.94 + 0.10 * st - 0.22 * solo, 0.28 + 0.06 * solo, 1, 0.1); fingers(A, R, 0.9);
    A.y = 0.42 * jump; if (jump > 0) { A.feet[L].x = 0.36 * jump + 0.1; A.feet[R].x = -0.36 * jump - 0.1; A.feet[L].y = A.feet[R].y = 0.25 * jump; A.P.hy = 0; } if (t > 5.85) { arm(A, L, { az: 2.5, eb: 0.1 }); A.hands[L].w = 0; fingers(A, L, 1.3); A.P[`c1L`] = A.P.c4L = 0; A.P.hy = -0.04; }
    A.face.style = solo > 0.3 ? 'squeeze' : null; A.face.open = solo > 0.3 ? null : 0.7; A.face.tilt = -0.2; A.face.mouth = solo > 0.3 ? MOUTH.shout : MOUTH.grin;
    if (X.every(B, 0.3, 5.2) && (n % 4 !== 3 || solo > 0.3)) X.sound('strum', 0.15 + 0.15 * (n % 2)); if (X.at(5.85)) { X.sound('strum', 1); X.sound('land', 0.8); X.shake(0.8); X.blades(0, 0, 1); X.spray('star', X.spot(0, 1.2, 0.1), 8, 1.3); } if (X.every(0.3, 0.3, 5.6)) X.doodle(Math.random() < 0.5 ? 'note' : 'notes', X.spot(-0.25, 0.95, 0.4), { vx: rnd(-1.2, -0.3), vy: rnd(0.5, 1), size: 0.17, life: 1.2, spin: rnd(-1, 1) });
  } },
  // ---------------------------------------------------------------- Everyday life of a robot
  // 1% battery
  battery: { time: 7.8, play(t, A, X) {
    const low = smooth(1.1, 2.2, t), up = smooth(5.0, 5.2, t), k = low * (1 - up), br = S(t * 2.4);
    if (t < 2.2) { const sp = 11 * (1 - low * 0.85); const ph = (X.mem.ph = (X.mem.ph || 0) + X.dt * sp); arm(A, R, { az: 2.3 - 1.9 * low, eb: 0.8 + 0.3 * S(ph), tw: -1.1 * (1 - low), ax: 0.3 }); A.face.smile = 1 - low; A.face.mouth = low < 0.5 ? MOUTH.grin : null; }
    A.ry = 0.95 * smooth(1.6, 2.4, t) * smooth(5.3, 5.0, t); A.P.sx += 0.45 * k; A.P.cx += 0.40 * k; A.P.nx += 0.25 * k; A.P.dx += 0.22 * k + 0.04 * br * k; A.P.hy -= (0.10 + 0.01 * br) * k; A.P.hrx += 0.15 * k; if (t > 2.0 && t < 5) { arms(A, { ax: 0.95, az: 0.08, eb: 0.15 }); A.P.axL += 0.06 * S(t * 1.7); A.P.axR -= 0.06 * S(t * 1.7 + 1); }
    A.face.open = t < 1.1 ? null : lerp(lerp(1, 0.03, low), 1, up); A.face.dim = lerp(1, 0.14, k) * (k > 0.02 && k < 0.9 && S(t * 40) > 0.3 ? 0.4 : 1); A.snap = t < 5 ? 7 : 26;
    if (X.at(1.1)) X.sound('sleep'); if (X.every(1.25, 2.4, 4.6)) X.sound('snore'); if (X.every(0.55, 2.5, 4.7)) X.doodle('zzz', X.on('head', 0.18, 0.20, 0), { vx: 0.22, vy: 0.38, size: 0.10, grow: 1.2, life: 1.7, sway: 0.06, turn: 0.1 });
    if (X.at(4.55)) { X.fart({ len: 0.45, from: 92, to: 70, rough: 0.7, loud: 0.5 }); X.gas(0.9, 3); X.word('toot', X.on('hips', 0, 0.3, -0.4), { size: 0.28 }); }
    if (t > 5) { const j = arc(t, 5.0, 5.4); A.y = 0.28 * j; A.face.style = t < 5.9 ? 'round' : null; A.face.size = t < 5.9 ? 1.3 : 1; A.face.mouth = t < 5.9 ? MOUTH.shout : MOUTH.smile; if (t < 5.6) arms(A, { az: 2.1, eb: 0.4 }); else { A.P.dy = t < 6.2 ? 0.8 * S((t - 5.6) * 10) : 0; } if (t > 6.3) { reach(A, R, -0.20, 1.50, 0.16, smooth(7.7, 7.4, t), 0.1); fingers(A, R, 0); A.P.cx = -0.12; A.P.hy = 0; A.feet[L].x = -0.05; A.feet[R].x = 0.05; } }
    if (X.at(5.0)) { X.sound('wake'); X.doodle('wow', X.spot(0, 2.1, 0), { size: 0.26, life: 0.8 }); } if (X.at(6.4)) X.sound('servo', 3);
  } },
  // That one came from deep down
  burp: { time: 6.8, play(t, A, X) {
    const hics = [0.7, 1.45, 2.05, 2.5], big = on(t, 3.5, 5.0, 0.12), load = on(t, 2.7, 3.5, 0.3), shy = smooth(5.2, 5.5, t); let j = 0;
    for (const [i, h] of hics.entries()) { j = Math.max(j, arc(t, h, h + 0.26)); if (X.at(h)) { X.sound('hic'); X.word('hic', X.spot(i % 2 ? -0.42 : 0.42, 1.7 + 0.08 * i, 0.1), { size: 0.20 + 0.03 * i, life: 0.7 }); } }
    A.y = 0.13 * j; A.snap = 24; both(A, 'sh', 0.3 * j); A.P.dx -= 0.25 * j; A.face.size = 1 + 0.25 * j;
    if (t < 3.5) { reach(A, L, 0.07 + 0.05 * S(t * 7), 0.98 + 0.05 * C(t * 7), 0.20); A.face.mouth = j > 0.1 ? MOUTH.oh : MOUTH.small; }
    A.P.sx -= 0.20 * load; A.P.cx -= 0.25 * load; A.P.dx -= 0.25 * load; A.sx = 1 + 0.10 * load; if (load > 0.2) { A.face.style = 'squeeze'; A.face.mouth = [6, 0.2, 0]; }
    if (big > 0) { const s = S(t * 55) * big; A.P.hrx = 0.22 * big; A.P.sx = 0.30 * big; A.P.cx = 0.12 * big; A.P.dx = -0.45 * big + 0.03 * s; A.P.dz = 0.05 * s; A.P.hz = -0.06 * big; A.x = 0.008 * s; arms(A, { ax: -0.5, az: 0.5, eb: 0.3 }, big); for (const i of [L, R]) fingers(A, i, 0.1, 0.18); A.face.style = 'squeeze'; A.face.y = 7; A.face.size = 0.8; A.face.mouth = [13 + 0.8 * s, 7.5, 0]; X.shake(0.4 * big); if (X.every(0.11)) X.doodle(Math.random() < 0.5 ? 'dust' : 'gas', X.on('head', rnd(-0.05, 0.05), -0.02, 0.25), { vx: rnd(0.5, 1.3) * (Math.random() < 0.5 ? -1 : 1), vy: rnd(-0.3, 0.3), vz: rnd(0.5, 1.1), size: 0.11, grow: 0.9, life: 0.6 }); }
    if (shy > 0) { A.face.style = null; A.face.open = 0.9; A.face.color = '#ff8fb0'; A.face.y = -2; reach(A, R, -0.06, 1.28, 0.24, smooth(6.7, 6.4, t), -0.5); A.P.dz = 0.18; A.P.dy = 0.25; A.feet[L].yaw = -0.5; A.feet[L].pitch = 0.3 + 0.1 * S(t * 8); A.P.hrz = 0.08; }
    if (X.at(3.5)) { X.sound('burp', 1); X.word('burp', X.spot(0.35, 1.98, 0.3), { size: 0.46, life: 1.6 }); } if (X.at(5.3)) X.word('oops', X.spot(-0.4, 1.85, 0.1), { size: 0.20, vy: 0.12 });
  } },
  // Grass can touch back
  tickle: { time: 7.0, play(t, A, X) {
    const hop = t < 2.6, fall = smooth(2.6, 3.0, t), up = smooth(6.0, 6.45, t), lie = fall * (1 - up); A.snap = 20;
    if (hop) { const b = t * 3.2, i = Math.floor(b) % 2, h = Math.abs(S(b * PI)); if (t > 0.5) { A.feet[i].y = 0.24 * h; A.feet[i].z = 0.10 * h; A.feet[i].out = 0.6; A.P.hx = (i ? 0.06 : -0.06) * h; A.P.hrz = (i ? 0.08 : -0.08) * h; A.y = 0.05 * h; arms(A, { az: 1.0 + 0.5 * h, eb: 1.0 }); laugh(A, t, X, 0.6); A.P.dx = 0.25; if (X.every(0.3125, 0.5, 2.6)) { X.sound('step', 0.6); X.blades(i ? -0.1 : 0.1, 0.05, 0.3); } } else { A.P.dx = 0.55; A.P.sx = 0.2; A.face.style = 'round'; A.face.mouth = MOUTH.small; } }
    else { A.rx = -PI * 0.5 * lie; A.y = 0.17 * lie + 0.25 * arc(t, 2.6, 3.0) + 0.3 * arc(t, 6.0, 6.45); A.z = 0.45 * lie; A.x = 0.5 * lie; A.rz = 0.20 * S(t * 6) * lie * smooth(3.0, 3.3, t); A.ry = 0.9 * lie; if (t < 6.2) { X.flat(0.4, 0.4, 0.38); X.flat(0, 0.05, 0.45); X.flat(-0.45, -0.3, 0.42); X.flat(0, 0.6, 0.5, 0.55); } A.cam.pitch = 0.24 * lie; A.cam.up = -0.45 * lie;
      if (up < 0.5) { laugh(A, t, X, 1); for (const i of [L, R]) { const a = t * 17 + i * PI; A.feet[i].y = 0.30 + 0.12 * S(a); A.feet[i].z = 0.28 + 0.14 * C(a); } reach(A, L, 0.10, 0.98, 0.19, 1, 0); reach(A, R, -0.08, 1.02, 0.19, 1, 0); A.P.hy = 0; if (X.every(0.22, 3.1, 5.8)) X.doodle('drop', X.on('head', rnd(-0.1, 0.1), 0.05, 0.2), { vx: rnd(-0.9, 0.9), vy: 1, gravity: 3.5, size: 0.09, life: 0.6 }); } else { A.face.smile = 1; A.face.mouth = MOUTH.smile; } }
    if (X.at(0.25)) X.doodle('huh', X.spot(0.25, 1.95, 0), { size: 0.22, life: 0.6 }); if (X.at(0.7)) X.word('haha', X.spot(0.4, 1.9, 0.1)); if (X.at(3.0)) { X.sound('land', 0.7); X.blades(-0.1, 0, 1); X.dust(-0.1, 0.1, 5); } if (X.at(3.6)) X.word('haha', X.spot(-0.4, 1.0, 0.3), { size: 0.42 }); if (X.at(4.9)) { X.sound('toot', 0.3); X.doodle('gas', X.spot(0.2, 0.40, 0.35), { vx: 0.5, vy: 0.4, size: 0.18, grow: 1 }); } if (X.at(6.0)) X.sound('boing');
  } },
  // It's a bird! It's a plane! It's... oh
  hero: { time: 7.6, play(t, A, X) {
    const po = on(t, 0.2, 1.3, 0.25), cr = on(t, 1.3, 1.75, 0.15), up = smooth(1.75, 2.15, t), drop = smooth(3.9, 4.25, t) ** 2, rise = smooth(6.2, 6.65, t), air = up * (1 - drop), flat = drop * (1 - rise); A.snap = 20; A.ry = 1.15 * smooth(1.2, 1.7, t) * smooth(7.4, 6.8, t);
    if (po > 0) { for (const i of [L, R]) reach(A, i, (i ? -1 : 1) * 0.24, 0.92, 0.05, po, 0.2); A.P.cx = -0.22 * po; A.P.dx = -0.15 * po; A.feet[L].x = 0.10; A.feet[R].x = -0.10; A.face.open = 0.7; A.face.tilt = -0.12; A.face.mouth = MOUTH.smile; }
    if (cr > 0) { crouch(A, 0.34 * cr); arms(A, { ax: -0.7, eb: 0.2 }, cr); }
    if (up > 0) { const lying = up * (1 - rise); A.py = 0.85; A.rx = 1.45 * lying - 0.1 * air * S(t * 4); A.y = 0.55 * air - 0.62 * flat + 0.07 * S(t * 5) * air + 0.3 * arc(t, 6.2, 6.7); A.x = -0.25 * lying; A.z = 0;
      if (flat < 0.5 && rise < 0.1) { arm(A, R, { ax: 3.05, az: 0.1, eb: 0.02, tw: 0 }); fingers(A, R, 1.4); arm(A, L, { ax: 0.1, az: 0.25, eb: 1.6 }); for (const i of [L, R]) { A.feet[i].pitch = 1.1; } A.feet[L].z = -0.06; A.P.dx = -0.75; A.P.nx = -0.35; A.P.sx = -0.15; A.P.cx = -0.15; A.P.hy = 0;
        if (t < 3.1) { A.face.open = 0.7; A.face.tilt = -0.14; A.face.mouth = MOUTH.grin; if (X.every(0.1)) X.doodle('line', X.spot(rnd(0.9, 1.3), rnd(0.9, 1.9), rnd(-0.3, 0.3)), { vx: -5, size: rnd(0.10, 0.2), life: 0.45, turn: 0, drag: 0 }); } else { A.face.style = 'round'; A.face.size = 1.25; A.face.mouth = MOUTH.small; A.P.dy = 0.9; A.P.dx = -0.25; } }
      else if (rise < 0.1) { X.flat(0, 0, 0.6); X.flat(0.5, 0, 0.5); X.flat(-0.6, 0, 0.5); arms(A, { az: 1.9, ax: 0.2, eb: 0.1 }); A.P.hy = 0; A.P.dx = -0.1; A.P.nx = 0; A.feet[L].x = 0.25; A.feet[R].x = -0.25; for (const i of [L, R]) { A.feet[i].pitch = 1.2; fingers(A, i, 0, 0.18); } A.face.style = 'swirl'; A.face.mouth = MOUTH.sad; if (t > 5.1) { arm(A, L, { ax: -0.3, az: 1.5, eb: 1.7, tw: 1.5 }); fingers(A, L, 1.4); A.P.thL = -0.3; } A.sx = 1 + 0.1 * Math.max(0, ring(t, 4.25, 20, 6)); }
      else { A.face.smile = 1; A.face.mouth = MOUTH.smile; A.P.dz = 0.1; } }
    A.cam.pitch = 0.14 * flat; A.cam.up = -0.35 * flat + 0.2 * air; A.cam.dist = 1 + 0.25 * up * (1 - rise);
    if (X.at(0.25)) X.sound('tada'); if (X.at(1.75)) { X.sound('up'); X.blades(0, 0, 1); X.dust(0, 0, 5); } if (X.at(3.15)) { X.sound('deny'); X.doodle('huh', X.spot(0.55, 2.0, 0.1), { size: 0.22, life: 0.8 }); } if (X.at(3.85)) X.sound('down'); if (X.at(4.25)) { X.sound('squish'); X.sound('land', 1); X.shake(0.9); X.word('splat', X.spot(0, 1.0, 0.3), { size: 0.42 }); X.blades(0, 0, 1.4); X.blades(0.6, 0, 1); X.dust(0, 0, 8); } if (X.at(5.2)) { X.sound('toot', 0.1); X.doodle('gas2', X.spot(-0.15, 0.5, 0), { vy: 0.5, size: 0.17, grow: 1 }); } if (X.at(6.2)) X.sound('boing');
  } },
  // For you!
  kisses: { time: 5.8, play(t, A, X) {
    const sway = S(t * 3.2), K = [0.9, 2.2], shy = smooth(3.5, 3.9, t); A.P.hrz = 0.06 * sway; A.P.sz = -0.07 * sway; A.P.dz = 0.14 * sway; A.face.style = 'heart'; A.face.color = '#ff4d7a'; A.face.size = 1 + 0.10 * Math.abs(S(t * 7)); A.face.mouth = MOUTH.smile; A.snap = 18;
    for (const [n, w] of K.entries()) { const i = n ? L : R, s = i ? -1 : 1, hold = on(t, w - 0.6, w + 0.8, 0.2), far = smooth(w, w + 0.15, t); if (hold > 0) { reach(A, i, s * lerp(0.03, 0.24, far), lerp(1.28, 1.25, far), lerp(0.25, 0.44, far), hold, -0.5); A.face.mouth = MOUTH.kiss; A.P.dx = 0.05; } if (far * hold > 0.01) { fingers(A, i, 0, 0.16); A.P.dx = -0.12; A.face.mouth = MOUTH.kiss; A.face.wink = n ? -1 : 1; } if (X.at(w)) { X.sound('kiss'); for (let h = 0; h < 5; h++) X.doodle('heart', X.on('head', 0, -0.06, 0.26), { vx: s * (0.45 + 0.16 * h), vy: 0.25 + 0.14 * (h % 3), vz: 0.5, size: 0.11 + 0.025 * h, grow: 0.5, life: 1.7, drag: 0.8, sway: 0.08, wait: h * 0.09 }); } }
    if (shy > 0) { const k = shy * smooth(5.7, 5.4, t); for (const i of [L, R]) { reach(A, i, (i ? -1 : 1) * 0.13, 1.42, 0.22, k, -0.4); fingers(A, i, 0.4); } A.ry = 0.4 * S((t - 3.5) * 5) * k; A.P.hy = -0.03; A.feet[R].z = -0.10; A.feet[R].pitch = 0.8; A.feet[R].yaw = 0.4; A.P.dz = 0.22; A.face.style = 'squeeze'; A.face.color = '#ff6f9c'; if (X.every(0.35)) X.float('heart', { size: 0.13 }); if (X.every(0.9, 3.5, 5)) X.sound('giggle', 0.1); } if (X.at(0.15)) X.sound('touch');
  } },
  // The oldest one in the book
  banana: { time: 7.0, wide: true, toys: true, play(t, A, X) {
    const slip = 2.05, u = clamp((t - slip) / 0.95, 0, 1), down = smooth(3.0, 3.05, t), up = smooth(5.9, 6.3, t), sit = down * (1 - up), x = lerp(-0.85, 0.15, clamp(t / slip, 0, 1)); A.ry = 1.3 * smooth(0, 0.3, t) * smooth(6.9, 6.4, t); A.snap = 20; A.x = (t < 3 ? x * smooth(0, 0.4, t) + 0.25 * u : 0.40) * smooth(6.9, 5.9, t);
    const P = { x: 0.34, y: 0.10, z: 0.12, s: 1.5 * smooth(0, 0.3, t) };
    if (t > slip) { const v = clamp((t - slip) / 1.75, 0, 1); Object.assign(P, { x: lerp(0.34, A.x, v), z: lerp(0.12, 0, v), y: lerp(0.10, 1.10, v) + 4 * v * (1 - v) * 1.35, rx: v * 12 }); P.z += 0.55 * S(PI * v); if (v >= 1) { P.at = X.on('head', 0, 0.245, 0); P.s *= 1.15; P.rx = 0.1; P.ry = 0.5; } P.s *= smooth(6.9, 6.5, t); } X.toy('banana', P); X.flat(0.34, 0.12, 0.35);
    if (t < slip) { walk(A, t * 1.35, 0.26, 0.16); A.P.cx -= 0.15; A.P.dx -= 0.12; A.face.smile = 1; A.face.mouth = MOUTH.smile; A.P.dy = -0.5; if (X.every(0.37)) { X.sound('step', 0.7); } if (X.every(0.3, 0.2)) X.sound('whistle', Math.random()); }
    else if (t < 3.0) { const h = on(t, slip, 3.0, 0.12); A.py = 0.9; A.rx = -1.25 * S(Math.min(1, u * 1.35) * PI / 2) * (1 - 0.75 * smooth(0.75, 1, u)); A.y = 0.75 * 4 * u * (1 - u) + 0.1 * u; for (const i of [L, R]) { A.feet[i].z = 0.42 + 0.12 * S(t * 24 + i * 2); A.feet[i].y = 0.28; } arms(A, { az: 1.9 + 0.5 * S(t * 26), eb: 0.3 }); A.face.style = 'round'; A.face.size = 1.3; A.face.mouth = MOUTH.shout; A.P.dx = 0.3 * h; }
    else if (up < 0.5) { const q = Math.max(0, ring(t, 3.0, 20, 6)); X.flat(0.4, 0, 0.6); X.flat(0.8, 0.1, 0.5); A.P.hy = -0.60 + 0.06 * q; A.P.hrx = -0.12; for (const i of [L, R]) { A.feet[i].z = 0.56; A.feet[i].x = (i ? -1 : 1) * 0.12; A.feet[i].pitch = -0.9; reach(A, i, (i ? -1 : 1) * 0.30, 0.22, -0.16, 1, 0.1); } A.sy = 1 - 0.12 * q; A.cam.pitch = 0.16; A.cam.up = -0.45; A.P.dy = -1.0; if (t < 3.8) { A.face.style = 'swirl'; A.face.mouth = MOUTH.sad; } else if (t < 4.5) { A.face.style = 'squeeze'; A.face.mouth = MOUTH.flat; } else { A.face.open = 0.45; A.face.tilt = 0.1; A.face.mouth = MOUTH.flat; A.P.dx = 0.05; } }
    else { A.y = 0.22 * arc(t, 5.9, 6.35); A.face.smile = 1; A.face.mouth = MOUTH.grin; }
    if (X.at(slip)) { X.sound('up'); X.word('oops', X.spot(0.5, 1.9, 0.1), { size: 0.26 }); } if (X.at(3.0)) { X.sound('land', 1); X.shake(0.8); X.blades(0.4, 0, 1.2); X.dust(0.4, 0, 6); X.fart({ len: 0.55, from: 130, to: 75, rough: 0.8, loud: 0.62 }); X.gas(1.2, 4); X.word('prrt', X.spot(-0.25, 0.95, 0.3), { size: 0.34 }); } if (X.at(slip + 1.75)) { X.sound('squish'); X.spray('star', X.on('head', 0, 0.25, 0), 4, 0.6); } if (X.at(5.9)) X.sound('boing');
  } },
};
function squashHead(A, u) { const k = Math.max(0, 1 - Math.abs(u - 0.5) * 14); A.head.y -= 0.03 * k; }
function innocentLook(A, t) { A.P.dy = 0.4 * S(t * 5); A.face.x = 6 * S(t * 5); }
