// What the rider does when he's tapped in the main menu: twelve silly gags, picked from a shuffled bag so
// that none comes back before all of them have been seen. Each gag is a function of its own time t. It
// writes a pose into A, and X.at() starts sounds, puffs and drawings at the right moment.
//
// Angles in A are radians, places are meters. Facing (ry): 0 is the camera's side, 1.1 is the right of the
// screen, so that his behind points at the empty middle of the menu.
import * as THREE from 'three';
import { clamp, damp, lerp, smooth, wrapAngle, TAU } from '../core/utils.js';
import { Doodles, D, EYES } from '../effects/doodles.js';
import { makeEgg, makeSnowball, makeSplat } from './props.js';

const sin = Math.sin, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), rnd = (a, b) => a + (b - a) * Math.random();
const between = (t, a, b, fade = 0.15) => smooth(a, a + fade, t) * (1 - smooth(b - fade, b, t)); // 1 from a to b, with soft ends
const arc = (t, a, b) => { const k = clamp((t - a) / (b - a), 0, 1); return 4 * k * (1 - k); }; // a jump
const thump = (t, a, d = 0.25) => (t < a ? 0 : Math.exp(-(t - a) / d) * Math.cos((t - a) * 22)); // a wobble after a bump

// Where a hand goes: place from the chest, then the direction of the elbow. Mirrored for the right hand.
const ARM = {
  rest: [0.335, -0.345, 0.13, 0.55, -0.75, -0.55], hips: [0.25, -0.17, 0.05, 1, 0, -0.5], up: [0.34, 0.74, 0.08, 1, -0.2, -0.2], out: [0.72, 0.20, 0.08, 0.2, -1, -0.2], wing: [0.15, 0.13, 0.17, 1, 0.1, -0.4], behind: [0.10, -0.32, -0.27, 1, 0.1, -0.5],
  nose: [0.03, 0.31, 0.26, 0.7, -0.8, 0.1], fan: [0.10, 0.33, 0.38, 0.8, -0.7, 0], flex: [0.42, 0.60, 0.03, 1, -0.3, 0], crab: [0.16, -0.10, 0.33, 1, 0.35, 0], fists: [0.24, 0.02, 0.30, 0.8, -0.8, -0.2], point: [0.10, 0.22, 0.60, 0.5, -1, 0], robot: [0.24, 0.02, 0.36, 0.5, -1, -0.3], wave: [0.42, 0.62, 0.12, 1, -0.6, 0], floor: [0.34, 0.66, 0.16, 1, 0, 0.3], cheeks: [0.13, 0.25, 0.22, 0.9, -0.7, 0.1], dangle: [0.24, -0.33, 0.25, 0.6, -0.4, -0.8], cough: [0.02, 0.27, 0.24, 0.8, -0.7, 0.1],
};
const PARTS = ['x', 'y', 'z', 'px', 'py', 'pz'], SOFT = ['c', 'pitch', 'yaw', 'hx', 'hz', 'hy', 'hr', 'tilt', 'bend', 'nx', 'ny', 'nr', 'shrug', 'tip', 'knee'], FREE = ['lift', 'x', 'z', 'ry', 'rx', 'rz'];
const arm = (A, side, name, x = 0, y = 0, z = 0, much = 1) => { for (const h of side) { const a = A[h], n = ARM[name], o = [x, y, z, 0, 0, 0]; PARTS.forEach((p, i) => { a[p] = lerp(a[p], n[i] + o[i], much); }); } };
const elbow = (A, side, px, py, pz) => { for (const h of side) Object.assign(A[h], { px, py, pz }); };

const GAGS = {
  // A tiny squeaker. He looks around and whistles as if it wasn't him.
  toot: [5.0, (t, A, X) => {
    const lift = between(t, 0.65, 1.35, 0.2), sly = smooth(2.5, 2.8, t); A.ry = 1.15 * smooth(0, 0.45, t); A.yaw = -0.5; A.ny = -0.75; A.c = 0.12 + lift * 0.24; A.hr = lift * 0.20; A.hz = -lift * 0.07; A.pitch = lift * 0.22; A.eye = t < 0.7 ? EYES.wide : t < 1.35 ? EYES.squint : t < 1.75 ? EYES.shock : t < 2.1 ? EYES.left : t < 2.5 ? EYES.right : t < 4.4 ? EYES.sly : EYES.happy;
    X.at(0.85, () => X.fart({ len: 0.42, f0: 250, f1: 470, power: 0.5, vol: 0.8 })); if (t > 1.35 && t < 2.5) { A.ny = t < 1.75 ? -0.75 : t < 2.1 ? -1.25 : 0.3; A.nx = 0; A.shrug = 0.12; A.snap = 22; }
    if (sly) { arm(A, 'LR', 'behind', 0, 0, 0, sly); A.nx = -0.22; A.nr = 0.10 * sin(t * 4); A.hx = 0.045 * sin(t * 4); A.bend = 0.07 * sin(t * 4); } X.at(2.7, () => X.say('whistle')); for (let i = 0; i < 6; i++) X.at(2.75 + i * 0.27, () => X.mark(i % 2 ? D.notes : D.note, X.on('head', -0.20, 0.02, 0.10), { v: [-0.62, 0.40, 0], life: 1.3, size: 0.20, sway: 0.05 }));
  }],
  // Pressure builds until it launches him out of the picture. He comes back head first.
  rocket: [8.9, (t, A, X) => {
    const press = smooth(0.4, 1.9, t), go = Math.max(0, t - 1.95), away = 3.55, land = 4.35, pop = 5.75, down = 6.55; A.ry = 1.15 * smooth(0, 0.4, t); A.yaw = -0.45; A.ny = -0.6;
    if (t < 1.95) { A.c = 0.2 + press * 0.62; A.pitch = 0.15 + press * 0.40; A.hz = -0.10 * press; arm(A, 'LR', 'fists', 0, 0, 0, smooth(0.2, 0.5, t)); A.shrug = press * 0.2; A.x = sin(t * 58) * 0.014 * press; A.sq = 1 - press * 0.10; A.eye = t < 0.35 ? EYES.wide : EYES.squint; }
    X.at(0.45, () => X.say('strain', { len: 1.4 })); for (let i = 0; i < 4; i++) X.at(0.7 + i * 0.3, () => X.sweat());
    X.at(1.95, () => { X.fart({ len: 1.7, f0: 62, f1: 150, power: 2.4, vol: 1.25, wet: 0.5 }); X.boom(2.2); X.powder(20, 3); X.say('launch'); X.shake(0.55); });
    if (go && t < land) { const fall = clamp((t - away) / (land - away), 0, 1); A.lift = t < away ? Math.min(9, 0.4 * go + 4.3 * go * go) : lerp(6.4, -0.62, fall * fall); A.ry = 1.15 + (t < away ? go * go * 3.4 : 0); A.rx = t < away ? 0 : Math.PI; A.sq = 1 + 0.16 * Math.exp(-go * 3); A.c = t < away ? 0.10 : 0.05; arm(A, 'LR', 'up', 0.1 * sin(t * 23), 0.06 * sin(t * 19)); A.eye = EYES.shock; A.snap = 20; }
    X.cam = between(t, 2.0, 3.5, 0.6) * 1.25; X.near = 0.3; X.at(away - 0.35, () => X.say('slidedown', { len: 1.1 })); X.at(land, () => { X.say('land', { hard: 1.2 }); X.powder(26, 4.4); X.shake(0.7); });
    if (t >= land && t < pop) { const w = between(t, land + 0.25, pop + 0.2, 0.2); A.ry = 1.15 - 0.7; A.rx = Math.PI; A.lift = -0.62; A.sq = 1 - 0.16 * thump(t, land, 0.14); A.rz = 0.13 * w * sin(t * 13); A.c = 0.30 + 0.28 * w * sin(t * 15); A.hy = 0.35 * w * sin(t * 12); arm(A, 'LR', 'out'); A.eye = EYES.dizzy; }
    X.at(pop - 0.55, () => X.say('strain', { len: 0.4, pitch: 1.4 })); X.at(pop, () => { X.fart({ len: 0.45, f0: 120, f1: 210, power: 1.3, vol: 1.1 }); X.say('pop'); X.powder(10, 3); });
    if (t >= pop) { const k = clamp((t - pop) / (down - pop), 0, 1), diz = smooth(down, down + 0.3, t); A.ry = lerp(0.45, -0.3, k); A.rx = Math.PI * (1 + smooth(0, 1, k)); A.lift = lerp(-0.62, 0, k) + arc(t, pop, down) * 0.95; A.yaw = A.ny = 0; A.sq = 1 - 0.22 * thump(t, down, 0.16); A.eye = EYES.dizzy; arm(A, 'LR', 'out', 0, 0.08 * sin(t * 9), 0, 1 - diz * 0.5); A.bend = diz * 0.16 * sin(t * 4.4); A.hx = diz * 0.07 * sin(t * 4.4 + 0.8); A.nr = diz * 0.30 * sin(t * 4.4 - 0.6); if (diz) X.halo(D.star, 4, diz * (1 - smooth(8.4, 8.8, t))); }
    X.at(down, () => { X.say('land', { hard: 0.8 }); X.powder(12, 3); }); X.at(down + 0.25, () => X.say('dizzy'));
  }],
  // Silent but deadly. Even he can't stand it.
  stink: [8.2, (t, A, X) => {
    const fan = between(t, 2.6, 4.0, 0.2), tip = 4.15, hit = 4.75, up = 6.35, feet = 7.0; X.near = t > 3.9 && t < 6.6 ? 0.2 : 1; A.ry = 1.1 * smooth(0, 0.45, t); A.yaw = -0.4; A.ny = -0.6; A.eye = t < 1.5 ? EYES.sly : t < 2.15 ? EYES.wide : t < 2.6 ? EYES.shock : EYES.sad;
    X.at(0.75, () => { X.say('hush'); X.gas(1.5, 0.7); }); if (t < 1.4) { A.hz = -0.07 * between(t, 0.5, 1.4, 0.2); A.pitch = 0.18 * between(t, 0.5, 1.4, 0.2); } for (let i = 0; i < 16; i++) X.at(1.1 + i * 0.2, () => X.mark(D.stink, X.butt(rnd(-0.25, 0.15), rnd(-0.3, 0.3)), { v: [rnd(-0.12, 0.05), 0.55, 0], life: 1.6, size: 0.30, sway: 0.04, grow: 1.3 }));
    X.at(1.6, () => X.say('sniff')); if (t > 1.5 && t < 2.6) { A.nx = -0.18 * between(t, 1.5, 2.2, 0.15); A.nr = 0.12; }
    if (fan) { arm(A, 'L', 'nose', 0, 0, 0, fan); arm(A, 'R', 'fan', 0.10 * sin(t * 26), 0.05 * sin(t * 26), 0, fan); A.pitch = -0.10 * fan; A.nx = -0.1; A.bend = 0.05 * sin(t * 9); } for (let i = 0; i < 5; i++) X.at(2.75 + i * 0.25, () => X.say('whoosh', { vol: 0.45, pitch: 1.4 })); X.at(2.3, () => X.say('gasp'));
    if (t > 3.9 && t < up) { const k = smooth(tip, hit, t) ** 2; A.pivot = 0.08; A.rx = -0.06 * between(t, 3.9, tip + 0.1, 0.15) - 1.50 * k; A.yaw *= 1 - k; A.ny *= 1 - k; A.pitch = 0; A.c = 0.02; arm(A, 'LR', 'rest', -0.05, 0.02, -0.1); A.eye = t < tip ? EYES.shock : EYES.dizzy; A.lift = 0.05 * Math.abs(thump(t, hit, 0.12)) + 0.03 * k; A.snap = 24; if (t > 5.35 && t < 5.8) A.c = 0.18 * Math.abs(sin(t * 20)); }
    X.at(tip - 0.1, () => X.say('slidedown', { len: 0.7, vol: 0.6 })); X.at(hit, () => { X.say('land', { hard: 1 }); X.powder(24, 3.4, -0.75); X.shake(0.4); }); if (t > hit + 0.15 && t < up) X.halo(D.star, 3, 1); X.at(5.4, () => X.fart({ len: 0.55, f0: 95, f1: 60, power: 0.7, vol: 0.9 }));
    if (t >= up) { const k = clamp((t - up) / (feet - up), 0, 1); A.pivot = 0.08; A.rx = -1.5 * (1 - smooth(0, 1, k)); A.lift = arc(t, up, feet) * 0.5; A.sq = 1 - 0.2 * thump(t, feet, 0.14); A.eye = EYES.happy; A.ry = lerp(1.1, -0.3, smooth(feet, 7.5, t)); arm(A, 'LR', 'up', 0, 0, 0, between(t, up, 7.7, 0.25)); A.yaw = A.ny = 0; } X.at(up, () => X.say('jump')); X.at(feet, () => { X.say('land', { hard: 0.5 }); X.powder(8, 2.2); });
  }],
  // Shave and a haircut, played with his behind
  melody: [6.6, (t, A, X) => {
    const beat = 0.44, first = 0.85, tune = [[0, 131], [1, 98], [1.5, 98], [2, 110], [3, 98], [5, 123.5], [6, 131]]; A.ry = 2.25 * smooth(0, 0.6, t); A.yaw = -0.75; A.ny = -1.0; A.eye = EYES.happy; arm(A, 'LR', 'hips', 0, 0, 0, smooth(0.2, 0.6, t)); A.c = 0.30; A.pitch = 0.42; A.snap = 20;
    tune.forEach(([b, f], i) => { const at = first + b * beat, big = i > 4, k = Math.exp(-Math.max(0, t - at) * 7) * (t > at - 0.07 ? 1 : 0), side = i % 2 ? 1 : -1; A.hz -= 0.17 * k; A.hr += 0.24 * k * side; A.hx += 0.07 * k * side; A.c += 0.14 * k; A.nr += 0.14 * k * side; X.at(at, () => { X.fart({ len: big ? 0.42 : i === 1 || i === 2 ? 0.19 : 0.33, f0: f, f1: f, power: big ? 1.5 : 0.7, vol: big ? 1.2 : 0.95, tuned: true }); X.mark(i % 2 ? D.notes : D.note, X.butt(-0.1, 0.1), { v: [-1.0, 0.75, 0.3], drag: 1.2, life: 1.5, size: 0.24, sway: 0.05 }); if (big) X.shake(0.25); }); });
    const wait = between(t, first + 3.7 * beat, first + 4.95 * beat, 0.1); A.eye = wait ? EYES.sly : t > first + 6 * beat + 0.3 ? EYES.happy : A.eye; A.c -= wait * 0.12; const end = smooth(4.1, 4.6, t); if (end) { A.ry = lerp(2.25, -0.3, end) - 0; A.yaw *= 1 - end; A.ny *= 1 - end; A.c = lerp(A.c, 0.10, end); const bow = between(t, 4.75, 5.9, 0.3); A.pitch = lerp(0.42, 0.05 + bow * 1.15, end); A.nx = bow * 0.2; arm(A, 'L', 'crab', 0, 0, 0, bow); arm(A, 'R', 'out', 0, 0, -0.1, bow); } X.at(4.8, () => X.say('tada'));
  }],
  // Ah... aah... AAAH... Two winds at once
  sneeze: [6.0, (t, A, X) => {
    const a = between(t, 0.55, 1.15, 0.18), b = between(t, 1.2, 1.9, 0.2), c = between(t, 1.95, 2.95, 0.3), back = a * 0.35 + b * 0.65 + c, blow = 2.95; A.ry = 1.15 * smooth(0, 0.4, t); A.yaw = -0.35; A.ny = -0.35; A.pitch = -0.42 * back; A.nx = -0.45 * back; A.shrug = 0.25 * back; A.c = 0.09 + 0.1 * back; A.eye = back > 0.25 ? EYES.squint : EYES.wide; arm(A, 'R', 'cough', 0.03, -0.02, 0.05, back); arm(A, 'L', 'out', -0.1, -0.1, 0, back * 0.6);
    X.at(0.6, () => X.say('ah', { pitch: 1 })); X.at(1.25, () => X.say('ah', { pitch: 1.15 })); X.at(2.0, () => X.say('ah', { pitch: 1.35, len: 0.8 }));
    X.at(blow, () => { X.say('choo'); X.spray(); X.fart({ len: 0.75, f0: 150, f1: 58, power: 2.3, vol: 1.1 }); X.shake(0.5); }); if (t >= blow) { const k = Math.exp(-(t - blow) * 2.6); A.snap = 30; A.pitch = 1.25 * k; A.nx = 0.5 * k; A.yaw = -0.35 * (1 - k); A.c = 0.10 + 0.45 * k; A.hz = -0.16 * k; A.lift = arc(t, blow, blow + 0.35) * 0.22; A.tip = 0; arm(A, 'LR', 'behind', 0.25, 0.1, -0.1, k); A.eye = t < 3.35 ? EYES.squint : t < 4.3 ? EYES.shock : EYES.happy; const oops = between(t, 3.7, 5.7, 0.25); arm(A, 'LR', 'cheeks', 0.03, -0.02, 0, oops); A.ry = lerp(1.15, -0.3, smooth(3.5, 4.1, t)); A.ny *= 1 - smooth(3.5, 4.1, t); A.yaw *= 1 - smooth(3.5, 4.1, t); A.nr = oops * 0.16; A.shrug = oops * (0.10 + (t > 4.3 ? 0.10 * Math.abs(sin(t * 15)) : 0)); } X.at(3.4, () => X.say('land', { hard: 0.4 })); X.at(4.35, () => X.say('giggle'));
  }],
  // The chicken dance, with everything a chicken does
  chicken: [9.6, (t, A, X) => {
    const beat = 0.40, dance = between(t, 0.3, 3.4, 0.25), push = between(t, 3.6, 4.75, 0.2), lay = 4.55, look = between(t, 4.95, 9.3, 0.3), ph = (t - 0.4) / beat, flap = Math.abs(sin(ph * Math.PI)); A.ry = -0.3 * smooth(0, 0.3, t) + 1.45 * smooth(3.2, 3.65, t); A.snap = 20; A.eye = EYES.wide;
    if (dance) { arm(A, 'LR', 'wing', 0, 0, 0, dance); elbow(A, 'LR', 1, lerp(-0.9, 0.9, flap), -0.3); const n = Math.floor(ph) % 4; A.c = 0.16 + 0.24 * flap; A.nx = (n === 3 ? 0.5 : 0.12) * flap; A.hr = 0.20 * sin(ph * Math.PI); A.hy = 0.22 * sin(ph * Math.PI); A.nr = -0.12 * sin(ph * Math.PI); A.pitch = 0.2 + (n === 3 ? 0.5 * flap : 0); A.hz = -0.05; } for (let i = 0; i < 7; i++) X.at(0.45 + i * beat, () => { X.say('cluck', { pitch: i % 4 === 3 ? 1.35 : 1, len: i % 4 === 3 ? 0.3 : 0.12 }); X.mark(D.feather, X.on('chest', rnd(-0.35, 0.35), 0.1, 0.1), { v: [rnd(-0.7, 0.7), 0.9, 0.2], fall: 0.9, drag: 1.6, life: 1.7, size: 0.15, spin: rnd(-3, 3), sway: 0.08 }); });
    if (push) { arm(A, 'LR', 'wing', 0, 0, 0, push); elbow(A, 'LR', 1, 0.4 * sin(t * 40) * push, -0.3); A.c = 0.72 * push; A.pitch = 0.35; A.hz = -0.12 * push; A.x = 0.010 * sin(t * 55) * push; A.eye = EYES.squint; A.yaw = -0.4; A.ny = -0.5; } X.at(3.7, () => X.say('strain', { len: 0.8, pitch: 1.35 })); X.at(4.05, () => X.sweat());
    X.at(lay, () => { X.fart({ len: 0.3, f0: 170, f1: 300, power: 0.8, vol: 1 }); X.say('pop'); X.egg(); }); X.at(lay + 0.42, () => X.say('land', { hard: 0.3 })); if (look) { const love = smooth(7.2, 7.4, t); arm(A, 'LR', 'cheeks', 0, 0, 0, love); A.yaw = -0.9; A.ny = -1.1; A.nx = 0.30; A.c = 0.16; A.pitch = 0.12; A.eye = t < 5.6 ? EYES.shock : t < 7.2 ? EYES.wide : EYES.hearts; A.bend = love * 0.06 * sin(t * 7); A.nr = love * 0.15 * sin(t * 7); }
    X.at(5.15, () => X.mark(D.huh, X.on('head', 0, 0.42, 0), { v: [0, 0.12, 0], life: 1.1, size: 0.26 })); for (const [i, at] of [5.8, 6.2, 6.55].entries()) X.at(at, () => X.say('crack', { pitch: 1 + i * 0.15 })); X.at(6.95, () => { X.say('crack', { vol: 1.3 }); X.say('peep', { delay: 0.15 }); X.shells(); }); X.at(7.7, () => X.say('peep')); X.at(8.5, () => X.say('peep', { pitch: 1.1 })); for (let i = 0; i < 6; i++) X.at(7.25 + i * 0.28, () => X.mark(D.heart, X.on('head', rnd(-0.2, 0.2), 0.30, 0), { v: [rnd(-0.15, 0.15), 0.5, 0], life: 1.2, size: rnd(0.13, 0.22), sway: 0.05 }));
    X.eggTime = t - lay;
  }],
  // Robot dance until the battery is empty. There's one way to start him again.
  robot: [7.6, (t, A, X) => {
    const beat = 0.42, n = Math.floor((t - 0.4) / beat), off = 3.8, kick = 5.35, on = 5.75, run = t < off ? 1 : 0; A.ry = -0.3 * smooth(0, 0.3, t); A.snap = 34; A.eye = EYES.robot;
    if (run && n >= 0) { const P = [[0.0, 0, 0, 0.5, 0], [0.5, 0.42, 0, -0.5, 0.2], [0.5, 0.42, 0.42, 0.5, -0.2], [-0.5, 0, 0.42, -0.5, 0], [-0.5, -0.3, 0.42, 0, 0.2], [0.4, 0.42, -0.3, 0.6, -0.2], [0, -0.3, -0.3, 0, 0], [0, 0.42, 0.42, 0, 0]][n % 8]; arm(A, 'L', 'robot', 0.05, P[1], P[1] < 0 ? -0.18 : 0); arm(A, 'R', 'robot', 0.05, P[2], P[2] < 0 ? -0.18 : 0); A.hy = P[0] * 0.5; A.yaw = P[0]; A.ny = P[3]; A.bend = P[4]; A.nr = -P[4]; A.c = n % 2 ? 0.26 : 0.06; } for (let i = 0; i < 8; i++) X.at(0.4 + i * beat, () => X.say('beep', { n: i }));
    X.at(off, () => X.say('powerdown')); if (t >= off && t < kick) { const k = smooth(off, off + 1.0, t); A.snap = 9; arm(A, 'LR', 'dangle', 0, 0, 0.1 * k); A.pitch = 1.15 * k; A.nx = 0.5 * k; A.c = 0.34 * k; A.hr = 0.05 * sin(t * 2) * k; A.eye = t < off + 0.25 ? EYES.robot : t < off + 0.35 ? EYES.closed : t < off + 0.45 ? EYES.robot : EYES.closed; A.ry = lerp(-0.3, 0.9, k); } for (let i = 0; i < 2; i++) X.at(4.65 + i * 0.3, () => X.mark(D.huh, X.on('head', 0, 0.35, 0), { v: [0.1, 0.3, 0], life: 0.8, size: 0.2 }));
    X.at(kick, () => { X.fart({ len: 0.45, f0: 80, f1: 190, power: 1.4, vol: 1.15 }); X.shake(0.25); }); if (t >= kick) { const k = smooth(on - 0.1, on + 0.1, t); A.ry = lerp(0.9, -0.3, smooth(kick, on, t)); A.pitch = 1.15 * (1 - k) - 0.1 * k * (1 - smooth(on, on + 0.4, t)); A.c = 0.3 * (1 - k); A.lift = arc(t, on, on + 0.4) * 0.35; A.sq = 1 - 0.16 * thump(t, on + 0.4, 0.14); arm(A, 'LR', k ? 'flex' : 'dangle', 0, k ? 0.05 * sin(t * 16) : 0, 0); A.eye = t < on ? EYES.closed : EYES.robot; A.nr = k * 0.14 * Math.sign(sin(t * 12)); } X.at(on, () => { X.say('boot'); for (let i = 0; i < 6; i++) X.mark(D.sparkle, X.on('chest', rnd(-0.5, 0.5), rnd(-0.2, 0.7), 0.2), { v: [0, 0.3, 0], life: rnd(0.4, 0.8), size: rnd(0.12, 0.24), spin: 2 }); }); X.at(on + 0.4, () => X.say('land', { hard: 0.4 }));
  }],
  // He waves at the player, who seems to have a good arm
  snowball: [7.2, (t, A, X) => {
    const hit = 1.75, wipe = 3.15, clean = 4.25, hi = between(t, 0.3, 1.7, 0.2), dog = between(t, wipe, clean, 0.15), mad = between(t, 4.6, 6.9, 0.25); A.ry = -0.3 * smooth(0, 0.3, t); A.eye = t < 1.3 ? EYES.happy : EYES.shock; if (hi) { arm(A, 'R', 'wave', 0.12 * sin(t * 14), 0, 0, hi); A.nr = 0.08 * sin(t * 7); A.hx = 0.02 * sin(t * 7); } X.at(0.4, () => X.say('hello'));
    X.throwBall(clamp((t - 1.25) / (hit - 1.25), 0, 1), t > 1.25 && t < hit); X.at(1.25, () => X.say('whoosh')); X.at(hit, () => { X.say('smash'); X.say('poke', { pitch: 0.6 }); X.splat(true); X.shake(0.35); }); if (t >= hit && t < wipe) { const k = Math.exp(-(t - hit) * 4); A.snap = 30; A.nx = -0.75 * k; A.pitch = -0.38 * k; A.c = 0.12 + 0.12 * k; arm(A, 'LR', 'out', 0, 0, 0, Math.min(1, k * 1.5)); A.nr = 0.05 * sin(t * 3); } X.at(2.55, () => X.mark(D.drop, X.on('head', 0.14, 0.15, 0.1), { v: [0.1, 0.25, 0], fall: 0.9, life: 0.9, size: 0.15 }));
    if (dog) { A.snap = 40; A.ny = 0.85 * sin(t * 34) * dog; A.nr = 0.3 * sin(t * 34 + 1) * dog; A.hy = -0.16 * sin(t * 34) * dog; A.c = 0.26; A.pitch = 0.32; arm(A, 'LR', 'out', -0.12, -0.25, 0, dog); } X.at(wipe, () => X.say('shake')); for (let i = 0; i < 9; i++) X.at(wipe + 0.08 + i * 0.1, () => { X.flick(5); if (i === 4) X.splat(false); });
    if (t > clean) A.eye = t < 4.6 ? EYES.dizzy : EYES.squint; if (mad) { arm(A, 'R', 'wave', -0.04, -0.05 + 0.07 * sin(t * 24), 0.22, mad); arm(A, 'L', 'hips', 0, 0, 0, mad); A.pitch = 0.18; A.nx = 0.05 * sin(t * 24); A.c = 0.10 + 0.05 * Math.abs(sin(t * 12)); } const side = smooth(4.4, 4.9, t) * (1 - smooth(6.2, 6.6, t)); A.ry += 1.3 * side; A.yaw -= 0.5 * side; A.ny -= 0.6 * side; X.at(4.7, () => { X.say('mutter'); X.mark(D.angry, X.on('head', -0.20, 0.24, 0.05), { life: 1.9, size: 0.22, grow: 1.2 }); }); X.at(5.7, () => X.fart({ len: 0.4, f0: 130, f1: 90, power: 0.7, vol: 0.9 })); if (t > 5.7) { A.eye = EYES.shock; A.snap = 26; arm(A, 'LR', 'rest', 0, 0, 0, 1); A.pitch = 0; } if (t > 6.2) { A.eye = EYES.sly; A.shrug = 0.24 * between(t, 6.2, 7.1, 0.2); arm(A, 'LR', 'out', -0.22, -0.22, 0.1, between(t, 6.2, 7.1, 0.2)); }
  }],
  // Flossing
  floss: [6.9, (t, A, X) => {
    const beat = 0.46, d = between(t, 0.4, 4.8, 0.25), q = clamp((t - 0.5) / beat, 0, 9.4), n = Math.floor(q), f = q - n, s = (n % 2 ? -1 : 1) * Math.cos(smooth(0, 1, f) * Math.PI), fwd = Math.floor(q / 2) % 2 ? -1 : 1; A.ry = -0.3 * smooth(0, 0.3, t); A.snap = 26; A.eye = EYES.happy;
    if (d) { A.hx = -0.10 * s * d; A.hr = 0.16 * s * d; A.c = 0.16 + 0.10 * (1 - Math.abs(s)); A.nr = 0.10 * s; for (const h of 'LR') { const k = h === 'L' ? 1 : -1, a = A[h], swing = 0.48 * s; a.x = lerp(a.x, 0.09 + k * swing, d); a.y = lerp(a.y, -0.24 + 0.10 * Math.abs(s), d); a.z = lerp(a.z, (h === 'L') === (fwd > 0) ? 0.30 : -0.24, d); Object.assign(a, { px: 0.9, py: -0.2, pz: -0.5 }); } }
    for (let i = 0; i < 10; i++) X.at(0.5 + i * beat, () => { X.say('drum', { n: i }); if (i % 2) X.mark(i % 4 === 1 ? D.note : D.notes, X.on('chest', (i % 4 === 1 ? 1 : -1) * 0.55, 0.35, 0), { v: [(i % 4 === 1 ? 0.2 : -0.2), 0.5, 0], life: 1.3, size: 0.22, sway: 0.06 }); });
    const j = 5.05, l = 5.65; if (t > 4.8) { A.c = t < j ? 0.5 : 0.10; A.ry = -0.3 + TAU * smooth(j, l, t); A.lift = arc(t, j, l) * 0.6; A.sq = 1 - 0.2 * thump(t, l, 0.14); const pose = smooth(j, l, t); arm(A, 'R', 'up', 0.1, 0, 0, pose); arm(A, 'L', 'hips', 0, 0, 0, pose); A.bend = 0.14 * pose; A.hr = -0.1 * pose; } X.at(j, () => X.say('jump')); X.at(l, () => { X.say('land', { hard: 0.5 }); X.say('tada'); X.powder(10, 2.6); for (let i = 0; i < 7; i++) X.mark(i % 2 ? D.star : D.sparkle, X.on('chest', rnd(-0.7, 0.7), rnd(0, 1), -0.1), { v: [rnd(-0.4, 0.4), 0.6, 0], fall: 0.8, life: rnd(0.7, 1.2), size: rnd(0.14, 0.26), spin: rnd(-3, 3) }); });
  }],
  // A headstand, with his own engine for the headspin
  headspin: [9.0, (t, A, X) => {
    X.near = 0.45;
    const a = 0.55, b = 1.2, up = smooth(a, b, t), s0 = 3.0, s1 = 5.6, end = 6.3, feet = 6.95, turn = (() => { const k = clamp((t - s0) / (s1 - s0), 0, 1); return TAU * 5 * (k < 0.5 ? 2 * k * k : 1 - 2 * (1 - k) * (1 - k)); })(); A.ry = -0.3 * smooth(0, 0.3, t); A.eye = t < a ? EYES.wide : EYES.happy; A.snap = 20;
    if (t < a) { A.c = 0.7 * smooth(0.1, 0.5, t); A.pitch = 0.4 * smooth(0.1, 0.5, t); arm(A, 'LR', 'up', 0, 0, 0, smooth(0.2, 0.5, t)); } X.at(a, () => X.say('jump'));
    if (t >= a && t < end) { const w = 1 - smooth(s0, s0 + 0.4, t); A.rz = Math.PI * up + 0.07 * w * up * sin(t * 6); A.lift = arc(t, a, b) * 0.35 + 0.02; arm(A, 'LR', 'floor', 0, 0.04, 0, smooth(a, a + 0.3, t)); A.nx = -0.1; A.c = 0.10 + 0.30 * w * up * (0.5 + 0.5 * sin(t * 9)); A.hr = 0.10 * w * sin(t * 6 + 1); A.ry = -0.3 + turn; if (t > s0) { arm(A, 'LR', 'wing', 0, 0, 0, smooth(s0, s0 + 0.5, t)); A.eye = t < 4.2 ? EYES.happy : EYES.dizzy; A.c = 0.05; } } X.at(b, () => { X.say('land', { hard: 0.35 }); X.powder(8, 2); });
    for (const [i, at] of [1.75, 2.15, 2.55].entries()) X.at(at, () => { X.fart({ len: 0.16, f0: 180 + i * 45, f1: 220 + i * 50, power: 0.7, vol: 0.9 }); }); X.at(s0, () => X.fart({ len: 2.5, f0: 70, f1: 170, power: 1.1, vol: 1.05, wet: 0.35, bend: true })); for (let i = 0; i < 9; i++) X.at(3.3 + i * 0.26, () => { X.say('whoosh', { vol: 0.35, pitch: 1.2 }); X.ground(2); });
    if (t >= end) { const k = smooth(end, feet, t), diz = smooth(feet, feet + 0.3, t); A.rz = Math.PI * (1 + k); A.lift = arc(t, end, feet) * 0.7; A.sq = 1 - 0.2 * thump(t, feet, 0.15); A.eye = EYES.dizzy; arm(A, 'LR', 'out', 0, 0.1 * sin(t * 7), 0, 1 - diz * 0.4); A.bend = 0.20 * diz * sin(t * 4); A.hx = 0.08 * diz * sin(t * 4 + 0.7); A.nr = 0.35 * diz * sin(t * 4 - 0.7); A.c = 0.15; if (diz) X.halo(D.swirl, 3, diz * (1 - smooth(8.5, 8.9, t))); } X.at(end, () => X.say('pop')); X.at(feet, () => { X.say('land', { hard: 0.7 }); X.powder(12, 2.8); X.say('dizzy'); });
  }],
  // Showing off his muscles, one pose too many
  flex: [7.8, (t, A, X) => {
    const p1 = between(t, 0.3, 1.65, 0.2), p2 = between(t, 1.6, 2.85, 0.2), p3 = between(t, 2.8, 4.75, 0.25), rip = 4.0, oh = smooth(4.75, 4.95, t); A.snap = 18; A.ry = -0.3 * smooth(0, 0.3, t) + 0.95 * p2 + 0.75 * smooth(2.9, 3.3, t) * (1 - smooth(5.2, 5.7, t)); A.eye = t < 1.6 ? EYES.happy : t < 2.8 ? EYES.sly : EYES.squint;
    if (p1) { arm(A, 'LR', 'flex', 0, 0.05 * sin(t * 13), 0, p1); A.nr = 0.12 * sin(t * 6.5); A.c = 0.14; } if (p2) { arm(A, 'L', 'crab', 0.05, 0.05, 0, p2); arm(A, 'R', 'crab', 0.0, 0.0, 0.03, p2); A.yaw = -0.5 * p2; A.ny = -0.5 * p2; A.pitch = -0.12; A.shrug = 0.12; A.c = 0.2; }
    if (p3) { const k = smooth(2.9, rip, t); arm(A, 'LR', 'crab', 0.10, -0.12, 0.02, p3); A.pitch = 0.45 * p3; A.c = 0.30 + 0.12 * k; A.shrug = 0.3 * p3; A.x = 0.012 * k * sin(t * 60); A.nx = 0.1; A.hz = -0.06; A.yaw = -0.35; A.ny = -0.4; } for (const [at, x] of [[0.6, 0.45], [1.0, -0.45], [2.05, 0.2]]) X.at(at, () => { X.say('ding'); X.mark(D.sparkle, X.on('chest', x, 0.55, 0.15), { life: 0.6, size: 0.42, spin: 2.5 }); }); X.at(3.0, () => X.say('strain', { len: 1.0 })); X.at(3.3, () => X.sweat()); X.at(3.6, () => X.sweat());
    X.at(rip, () => { X.fart({ len: 1.15, f0: 92, f1: 52, power: 1.7, vol: 1.2, wet: 0.8 }); X.shake(0.3); }); if (t > rip + 0.5) A.eye = t < 5.7 ? EYES.shock : EYES.sad; if (oh) { arm(A, 'LR', 'behind', 0.02, 0.0, 0, oh); A.c = 0.24; A.hz = 0.07 * oh; A.pitch = 0.12; A.yaw = -0.3 * (1 - smooth(5.2, 5.7, t)); A.ny = t < 5.3 ? -0.6 : 0.35 * sin(t * 5); A.shrug = 0.2; const w = smooth(5.7, 5.9, t); A.rz = 0.07 * w * sin(t * 15); A.lift = 0.05 * w * Math.abs(sin(t * 15)); A.tip = 0; } X.at(4.8, () => X.say('gasp')); X.at(5.2, () => X.sweat()); for (let i = 0; i < 7; i++) X.at(5.85 + i * 0.21, () => X.say('step', { vol: 0.35 }));
  }],
  // Asleep on the board, until he wakes himself up
  nap: [8.8, (t, A, X) => {
    const sleep = between(t, 0.5, 5.0, 0.7), boom = 4.95, l = 5.6, br = sin((t - 1.2) * TAU / 1.8); X.near = t > 4.6 && t < 6 ? 0.2 : 1; A.ry = 0.75 * smooth(0, 0.5, t); A.yaw = -0.3; A.eye = t < 0.35 ? EYES.sly : t < 0.6 ? EYES.closed : t < 0.85 ? EYES.sly : EYES.closed; A.snap = t < boom ? 6 : 26;
    A.pitch = 0.62 * sleep + 0.05 * br * sleep; A.nx = (0.60 + 0.07 * br) * sleep; A.nr = 0.18 * sleep; A.c = 0.16 * sleep; A.rz = 0.10 * sleep * sin(t * 1.5); A.bend = -0.14 * sleep * sin(t * 1.5); arm(A, 'LR', 'dangle', 0, 0, 0, sleep); A.shrug = 0.08 * sleep * (0.5 + 0.5 * br); X.at(0.35, () => X.say('yawn'));
    if (t > 1.2 && t < boom) X.pin(D.bubble, X.on('head', 0.03, 0.00, 0.17), 0.09 + 0.10 * (0.5 + 0.5 * br)); for (const at of [1.2, 3.0]) X.at(at, () => X.say('snore')); for (let i = 0; i < 9; i++) X.at(1.3 + i * 0.4, () => X.mark(D.z, X.on('head', 0, 0.22, 0.05), { v: [0.22, 0.42, 0], life: 1.8, size: 0.11 + (i % 3) * 0.045, sway: 0.04, grow: 1.5 }));
    X.at(boom, () => { X.fart({ len: 0.9, f0: 105, f1: 66, power: 1.9, vol: 1.25 }); X.boom(1.5); X.shake(0.45); X.say('pop', { vol: 0.6 }); X.mark(D.wow, X.on('head', 0, 0.45, 0), { v: [0, 0.25, 0], life: 1.0, size: 0.38 }); });
    if (t >= boom) { const jump = between(t, boom, l + 0.25, 0.1); A.lift = arc(t, boom + 0.05, l) * 0.55; A.sq = 1 - 0.18 * thump(t, l, 0.14); arm(A, 'LR', 'up', 0.08 * sin(t * 40), 0, 0, jump); A.eye = t < 6.0 ? EYES.shock : t < 6.4 ? EYES.left : t < 6.8 ? EYES.right : EYES.squint; A.ny = t < 6.0 ? 0 : t < 6.4 ? -1.0 : t < 6.8 ? 1.0 : 0; A.yaw = 0; A.ry = lerp(0.75, -0.3, smooth(6.6, 6.9, t)); const you = between(t, 6.9, 8.6, 0.2); arm(A, 'R', 'point', 0, 0.03 * sin(t * 18), 0, you); arm(A, 'L', 'hips', 0, 0, 0, you); A.pitch = 0.10 * you; if (t > 7.9) A.eye = EYES.sly; A.nr = 0.10 * you; } X.at(l, () => { X.say('land', { hard: 0.6 }); X.powder(12, 2.6); }); X.at(6.95, () => X.say('mutter')); X.at(7.0, () => X.mark(D.huh, X.on('head', -0.05, 0.42, 0), { v: [0, 0.1, 0], life: 1.3, size: 0.28 }));
  }],
};
export const GAG_NAMES = Object.keys(GAGS);

const TAIL = 0.55; // seconds in which he straightens up again
export class Antics {
  // ground(x, z): how high the snow is there in the scene
  constructor({ view, rider, audio, ground }) { this.view = view; this.rider = rider; this.audio = audio; this.ground = ground; this.bag = []; this.last = ''; this.name = ''; this.next = false; this.cam = 0; this.near = 1; this.jolt = 0; this.gases = []; this.a = V(); this.b = V(); this.eggTime = -1; this.A = this._rest({ state: 'act', L: {}, R: {} }); this.now = this._rest({ state: 'act', L: {}, R: {} }); }
  get busy() { return !!this.name; }
  _rest(A) { A.slope = 0; const t = this.view?.time || 0; for (const k of SOFT) A[k] = 0; for (const k of FREE) A[k] = 0; A.c = 0.09 + sin(t * 1.6) * 0.008; A.pitch = 0.03; A.sq = 1; A.pivot = 0.92; A.eye = 0; A.eyes = 1; A.snap = 14; for (const h of 'LR') PARTS.forEach((p, i) => { A[h][p] = ARM.rest[i]; }); return A; }
  // One tap. While he's busy, one more gag can wait in line, and he flinches so that the tap is felt.
  tap() { this.jolt = 1; if (this.name) { this.next = true; this.audio.play('poke'); return ''; } this.start(this.draw()); return this.name; }
  draw() { if (!this.bag.length) { this.bag = [...GAG_NAMES]; for (let i = this.bag.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [this.bag[i], this.bag[j]] = [this.bag[j], this.bag[i]]; } const n = this.bag.length - 1; if (this.bag[n] === this.last) [this.bag[0], this.bag[n]] = [this.bag[n], this.bag[0]]; } return (this.last = this.bag.pop()); }
  start(name) {
    this.name = name; this.t = 0; this.tail = -1; this.next = false; this.done = new Set(); this.rider.eyesReady(); this.doodles ??= new Doodles(this.view.scene); if (name === 'chicken' && !this.eggs) { this.eggs = makeEgg(); this.view.scene.add(this.eggs); } if (name === 'snowball' && !this.ball) { this.ball = makeSnowball(); this.view.scene.add(this.ball); this.snow = makeSplat(); this.rider.rig.bones.head.bone.add(this.snow); }
    this._rest(this.now); this.now.eyes = 0; this.audio.play('poke'); this.audio.duck(0.35);
  }
  stop() { if (!this.name) return; this.name = ''; this.next = false; this.cam = 0; this.gases.length = 0; this.doodles.clear(); this._tidy(); this.audio.duck(1); }
  _tidy() { if (this.eggs) this.eggs.visible = false; if (this.ball) { this.ball.visible = false; this.snow.visible = false; } this.eggTime = -1; }

  // Returns the pose for this moment, or null when nothing is going on.
  update(dt) {
    if (!this.name) return null; const [length, gag] = GAGS[this.name], A = this._rest(this.A), N = this.now; this.t += dt; this.jolt = damp(this.jolt, 0, 7, dt); this.step = dt;
    if (this.tail < 0) { this.cue = 0; this.cam = 0; this.near = 1; gag(this.t, A, this); if (this.t >= length) { this.tail = 0; for (const k of ['rx', 'ry', 'rz']) N[k] = wrapAngle(N[k]); this.cam = 0; } } else this.tail += dt;
    const out = this.tail >= 0, k = 1 - Math.exp(-(out ? 11 : A.snap) * dt); if (out && this.tail > TAIL) { const again = this.next; this.stop(); if (again) this.start(this.draw()); else return null; return this.now; }
    for (const p of SOFT) N[p] += (A[p] - N[p]) * k; for (const h of 'LR') for (const p of PARTS) N[h][p] += (A[h][p] - N[h][p]) * k; for (const p of FREE) N[p] = out ? N[p] * Math.exp(-11 * dt) : A[p]; N.pivot = out ? N.pivot : A.pivot; N.sq = (out ? lerp(N.sq, 1, k) : clamp(A.sq, 0.6, 1.3)) * (1 - this.jolt * 0.07 * Math.cos(this.jolt * 14)); N.eye = A.eye; N.eyes = damp(N.eyes, out && this.tail > 0.2 ? 0 : 1, 16, dt); N.slope = this._slope(N); return N;
  }
  // The board lies on the snow whichever way he turns: how much its nose has to come up or down
  _slope(N) { const p = this.p, up = Math.cos(N.rx) * Math.cos(N.rz) * clamp(1 - N.lift * 4, 0, 1); if (!p || up < 0.05) return 0; const c = Math.cos(N.ry), s = sin(N.ry), m = this.rider.root.matrix.elements, r = 0.6, x = (m[0] * c - m[8] * s) * r, z = (m[2] * c - m[10] * s) * r; return clamp(Math.atan((this.ground(p.x + x, p.z + z) - this.ground(p.x - x, p.z - z)) / (2 * r)) - Math.atan(m[1] * c - m[9] * s), -0.5, 0.5) * up; }
  // After the rider has been placed: puffs from the right spot, props, drawings
  after(dt, p) {
    if (!this.name) return; this.p = p; const P = this.view.powder; for (const g of this.gases) { g.left -= dt; const s = this.butt(0, 0, this.a), d = this.back(this.b); g.owe = (g.owe || 0) + g.rate * dt; for (; g.owe > 1; g.owe--) { const v = g.power * rnd(0.7, 1.5); P.add(s.x + rnd(-0.04, 0.04), s.y + rnd(-0.04, 0.04), s.z + rnd(-0.04, 0.04), d.x * v + rnd(-0.4, 0.4), d.y * v + rnd(-0.25, 0.35), d.z * v + rnd(-0.4, 0.4), rnd(0.9, 1.7) * g.last, 0.10, rnd(0.45, 0.8) * g.size, 0.62, 8 + ((Math.random() * 4) | 0), -0.35, 2.6); } this.now.hz += sin(this.t * 90) * 0.008; } this.gases = this.gases.filter((g) => g.left > 0);
    if (this.eggs) this._egg(dt); const H = this.view.hemi; this.doodles.update(dt, clamp(0.75 + H.intensity * 0.25, 0.8, 1.35));
  }

  // ---------------------------------------------------------------- What a gag can use
  at(time, fn) { const id = this.cue++; if (this.t >= time && !this.done.has(id)) { this.done.add(id); fn(); } }
  say(name, o) { this.audio.play(name, o); }
  on(bone, x, y, z) { return this.rider.spot(bone, x, y, z, V()); }
  mouth(z = 0) { return this.on('head', 0, -0.02, 0.14 + z); }
  butt(dx = 0, dy = 0, out = V()) { this.rider.spot('hips', 0, -0.10, -0.15, out); out.x += dx; out.y += dy; return out; }
  back(out) { const a = this.rider.spot('hips', 0, 0, 0, out), b = this.rider.spot('hips', 0, -0.25, -1, V()); return a.subVectors(b, a).normalize(); }
  mark(cell, p, o) { this.doodles.add(cell, p, o); }
  pin(cell, p, size) { this.doodles.pin(cell, p, size); }
  shake(v) { this.view.cams.bump(v); }
  powder(n, power, dx = 0) { const p = this.p; if (p) this.view.powder.burst(p.x + dx, p.y + 0.05, p.z, n, power * 0.8, 0.85, 0, 0, true); }
  ground(n) { const p = this.p; for (let i = 0; i < n; i++) { const a = Math.random() * TAU; this.view.powder.add(p.x + Math.cos(a) * 0.3, p.y + 0.05, p.z + Math.sin(a) * 0.3, Math.cos(a) * 2, 0.6, Math.sin(a) * 2, 0.8, 0.15, 0.7, 0.4); } }
  gas(len, power, rate = 26) { this.gases.push({ left: len, power, rate: rate * (0.6 + power * 0.7), size: 0.55 + power * 0.42, last: 1 }); }
  fart(o) { this.say('fart', o); this.gas(Math.max(0.12, o.len * 0.85), o.power * 1.5); const s = this.butt(); for (let i = 0; i < 2 + o.power * 2; i++) this.mark(D.line, s, { v: [this.back(this.b).x * rnd(2, 3.6), rnd(-1.0, 1.4), this.b.z * 2 + rnd(-0.4, 0.4)], drag: 5, life: 0.30, size: 0.16, rot: rnd(-0.6, 0.6) }); }
  boom(size) { const s = this.butt(), d = this.back(this.b); this.view.powder.clouds?.add(s.x + d.x * 0.45 * size, this.ground(s.x + d.x * 0.45 * size, s.z) - 0.02, s.z + d.z * 0.35 - 0.15, d.x * 1.6, d.z * 1.6, size, 2.9); }
  spray() { const m = this.mouth(), f = this.rider.spot('head', 0, -0.35, 1, V()).sub(this.rider.spot('head', 0, 0, 0, V())).normalize(); for (let i = 0; i < 46; i++) { const v = rnd(2.5, 8); this.view.powder.add(m.x, m.y, m.z, f.x * v + rnd(-0.9, 0.9), f.y * v + rnd(-0.6, 1.2), f.z * v + rnd(-0.9, 0.9), rnd(0.4, 1.0), 0.06, rnd(0.25, 0.7), 0.5); if (i < 26) this.view.powder.add(m.x, m.y, m.z, f.x * v + rnd(-1, 1), f.y * v + rnd(0, 1.6), f.z * v + rnd(-1, 1), rnd(0.5, 0.9), 0.05, 0.025, 1, 4, 8, 0.9); } for (let i = 0; i < 5; i++) this.mark(D.drop, m, { v: [f.x * rnd(2, 4), rnd(0.6, 1.8), f.z * 2 + rnd(-0.5, 0.5)], fall: 5, life: 0.7, size: rnd(0.07, 0.12), rot: -1.2 }); }
  sweat() { for (const s of [-1, 1]) this.mark(D.drop, this.on('head', s * 0.15, 0.16, 0.02), { v: [s * 0.6, 0.75, 0], fall: 2.4, life: 0.65, size: 0.12, rot: -s * 0.6 }); }
  halo(cell, n, alpha) { const c = this.on('head', 0, 0.08, 0); for (let i = 0; i < n; i++) { const a = this.t * 5 + i / n * TAU; this.doodles.pin(cell, this.a.set(c.x + Math.cos(a) * 0.30, c.y + 0.16 + sin(a * 2) * 0.03, c.z + sin(a) * 0.30), 0.15, sin(a) * 0.4, alpha); } }
  flick(n) { const h = this.on('head', 0, 0.06, 0.05); for (let i = 0; i < n; i++) { const a = Math.random() * TAU; this.view.powder.add(h.x, h.y, h.z, Math.cos(a) * 2.6, rnd(0.5, 2.2), sin(a) * 2, rnd(0.4, 0.8), 0.05, 0.03, 1, 4, 9, 0.8); this.view.powder.add(h.x, h.y, h.z, Math.cos(a) * 1.8, rnd(0.2, 1.2), sin(a) * 1.4, 0.7, 0.08, 0.35, 0.4); } }
  splat(on) { this.snow.visible = on; const h = this.on('head', 0, 0.05, 0.18); if (on) { this.view.powder.burst(h.x, h.y - 0.1, h.z, 14, 2.2, 0.45); this.flick(8); } }
  throwBall(k, on) { const b = this.ball; b.visible = on; if (!on) return; const h = this.on('head', 0, 0.05, 0.12), c = this.view.cams.at, q = this.a.set(c.x + 0.9, c.y - 0.5, c.z - 0.9); b.position.lerpVectors(q, h, k); b.position.y += sin(k * Math.PI) * 0.35; b.rotation.set(k * 9, k * 5, 0); }
  egg() { const s = this.butt(), e = this.eggs; e.visible = true; e.from = s.clone(); e.chick.visible = false; e.top.visible = true; e.top.position.set(0, 0, 0); e.top.rotation.set(0, 0, 0); e.scale.setScalar(1.35); e.to = V(s.x - 0.32, 0, s.z + 0.12); e.to.y = this.ground(e.to.x, e.to.z) - 0.02; }
  shells() { const e = this.eggs; e.chick.visible = true; for (let i = 0; i < 5; i++) this.mark(D.sparkle, V(e.position.x + rnd(-0.2, 0.2), e.position.y + rnd(0.15, 0.4), e.position.z + 0.1), { v: [0, 0.4, 0], life: rnd(0.4, 0.8), size: rnd(0.08, 0.15), spin: 2 }); }
  // The egg drops, rocks, cracks open and a chick looks out. At the end it dives into the snow.
  _egg() {
    const e = this.eggs, t = this.eggTime; if (!e.visible || t < 0) return; const f = clamp(t / 0.42, 0, 1), hop = arc(t, 0.42, 0.72) * 0.07; e.position.lerpVectors(e.from, e.to, f); e.position.y = lerp(e.from.y, e.to.y, f * f) + hop; const rock = t < 2.4 ? [1.25, 1.65, 2.0].reduce((q, a) => q + (t > a ? Math.exp(-(t - a) * 6) * sin((t - a) * 34) * 0.32 : 0), 0) : 0; e.rotation.set(0, -0.2, f < 1 ? (1 - f) * 1.4 : rock + 0.12 * thump(t, 0.42, 0.2)); const born = 2.4, u = t - born;
    if (u > 0) { const c = e.chick, out = smooth(0, 0.25, u), bye = smooth(1.9, 2.25, u); e.top.position.set(0, 0.142 * out + arc(u, 0, 0.3) * 0.12 + Math.abs(sin(u * 8)) * 0.018, 0); e.top.rotation.z = 0.18 * sin(u * 7) * out; c.position.set(0, lerp(-0.02, 0.092, out) + Math.abs(sin(u * 8)) * 0.018, 0); c.rotation.y = -0.2 + 0.5 * sin(u * 2.6); c.head.rotation.z = 0.2 * sin(u * 6); c.wings.forEach((w, i) => { w.rotation.z = (i ? 1 : -1) * (0.5 + 0.5 * sin(u * 26)) * 0.9; }); e.position.y -= bye * 0.40; if (bye && !e.gone) { e.gone = true; this.view.powder.burst(e.to.x, e.to.y + 0.05, e.to.z, 8, 1.4, 0.4); } if (!bye) e.gone = false; }
  }
}
