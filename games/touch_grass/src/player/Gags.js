// The robot's gags in the main menu: a tap on it plays one of the numbers in gagList.js. They come out of a
// shuffled bag, so none comes back before all of them have been seen.
//
// A gag is a function that runs every frame and says how everything should be at that moment: pose, feet, hands,
// where the body is, the face, the camera. Poses flow toward that, so a gag only has to name the key moments.
// The body's place and turns are taken as they are, and have to be back at 0 (or a full turn) at the end.
import * as THREE from 'three';
import { loaded, model } from '../core/assets.js';
import { clamp, damp, lerp, smooth, TAU, wrapAngle } from '../core/utils.js';
import { Doodles } from '../effects/Doodles.js';
import { PIC } from '../effects/Particles.js';
import { shade } from '../effects/shading.js';
import { FIELDS, zero } from './RobotAnimator.js';
import { GAGS } from './gagList.js';

export const GAG_NAMES = Object.keys(GAGS);
const SIDE = { L: 0, R: 1 }, IN = 0.22, OUT = 0.45; // seconds to flow into a gag and out of it
const FACES = { heart: 7, cross: 8, swirl: 9, squeeze: 10, round: 2, pill: 1, bar: 4, star: 6 };
const R = (a, b) => a + Math.random() * (b - a), pick = (l) => l[Math.floor(Math.random() * l.length)];
const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), q1 = new THREE.Quaternion(), e1 = new THREE.Euler(0, 0, 0, 'YXZ');
const HINGES = { wing_L: [0, 0, 0], wing_R: [0, 0, 0], daisy_2: null, daisy_3: [0, 0.25, 0] }; // null: the part turns around the right place already
const FOOT = ['x', 'y', 'z', 'pitch', 'toe', 'yaw', 'out'], HAND = ['x', 'y', 'z', 'w', 'elbow'], FREE = ['x', 'y', 'z', 'rx', 'ry', 'rz', 'py', 'sx', 'sy'];
const foot = () => ({ x: 0, y: 0, z: 0, pitch: 0, toe: 0, yaw: 0, out: 0 }), hand = () => ({ x: 0, y: 0, z: 0, w: 0, elbow: -0.2 }), part = () => ({ w: 0, x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, spin: 0, up: 0, side: 0 });
const state = () => ({ P: zero(), legs: 0, feet: [foot(), foot()], hands: [hand(), hand()], head: part(), fist: part(), w: 0, x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, py: 0, sx: 1, sy: 1, snap: 14 });

export class Gags {
  constructor(game) {
    this.game = game;
    this.doodles = new Doodles(game.view.scene);
    this.left = [];
    this.now = state();
    this.want = state();
    this.turn = 0; // how far the robot has turned toward the camera
    this.name = null;
    this.toys = {};
    this.cam = { up: 0, dist: 1, pitch: 0 };
  }
  get busy() { return !!this.name; }
  // The next one out of the bag. Gags with toys wait until the toys have been downloaded.
  draw() {
    const ready = (n) => !GAGS[n].toys || loaded(['toys']);
    for (let tries = 0; tries < 2; tries++) {
      for (let i = this.left.length - 1; i >= 0; i--) if (ready(this.left[i])) return this.left.splice(i, 1)[0];
      const all = GAG_NAMES.filter((n) => !this.left.includes(n));
      for (let i = all.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [all[i], all[j]] = [all[j], all[i]]; }
      if (all.length > 1 && all.at(-1) === this.last) all.unshift(all.pop()); // not the same one twice in a row
      this.left = [...this.left, ...all];
    }
    return 'toot';
  }
  // A tap on the robot. While it's busy, a tap asks for one more afterwards.
  poke() { if (!this.name) this.start(this.draw()); else if (this.t > 0.5) this.again = true; }
  start(name) {
    const P = this.game.view.particles;
    if (loaded(['particles']) && !P.mat.uniforms.tPic.value) P.configure(this.game.save.gfx.particles);
    Object.assign(this, { name, last: name, t: 0, was: -1, tail: -1, again: false, mem: {}, style: null });
    this.now = state();
    this.game.animator.gag = this.now;
    this._room(GAGS[name].wide);
  }
  _room(wide) { const v = this.game.view; if (v.off.menu) v.offsetMenu(wide); }
  stop() {
    this.game.view.rig.gag.up = this.game.view.rig.gag.pitch = 0; this.game.view.rig.gag.dist = 1;
    this.cam.up = this.cam.pitch = 0; this.cam.dist = 1;
    this.turn = 0;
    this.doodles.clear();
    for (const list of Object.values(this.toys)) for (const o of list) o.visible = false;
    if (!this.name) return;
    this.name = null;
    this.game.animator.gag = null;
    this._room(false);
    this._face(null);
    const g = this.game.robot.group; g.scale.set(1, 1, 1); g.rotation.set(0, g.rotation.y, 0);
  }

  // ---------------------------------------------------------------- Every frame, before the robot is posed
  update(dt) {
    const C = this.cam, rig = this.game.view.rig.gag, k4 = (v, to) => damp(v, to, 4.5, dt);
    for (const list of Object.values(this.toys)) for (const o of list) o.visible = false;
    let want = 0;
    if (this.name) {
      const G = GAGS[this.name], A = this.want, N = this.now, g = this.game, cam = g.view.camera.position;
      want = wrapAngle(Math.atan2(cam.x - g.at.x, cam.z - g.at.z) - g.body.yaw);
      this.was = this.t; this.t += dt; this.dt = dt;
      const out = this.t >= G.time;
      if (out && this.tail < 0) { this.tail = 0; for (const k of ['rx', 'ry', 'rz']) N[k] = wrapAngle(N[k]); this.left0 = Object.fromEntries(FREE.map((k) => [k, N[k]])); }
      this._rest(A);
      if (!out) G.play(this.t, A, this); else { this.tail += dt; A.legs = 0; want = 0; }
      const k = 1 - Math.exp(-(out ? 10 : A.snap) * dt), ease = (to, from, list) => { for (const f of list) to[f] += (from[f] - to[f]) * k; };
      ease(N.P, A.P, FIELDS); ease(N, A, ['legs']);
      for (const i of [0, 1]) { ease(N.feet[i], A.feet[i], FOOT); const a = A.hands[i], n = N.hands[i]; if (n.w < 0.02) Object.assign(n, a, { w: n.w }); if (a.w > 0) ease(n, a, HAND); else n.w += (0 - n.w) * k; }
      for (const p of ['head', 'fist']) { const a = A[p], n = N[p]; if (out) { n.w *= 1 - k; n.up *= 1 - k; n.spin = wrapAngle(n.spin) * (1 - k); } else Object.assign(n, a); }
      if (out) { const q = smooth(0.3, 0, this.tail); for (const f of FREE) { const r = f === 'sx' || f === 'sy' ? 1 : 0; N[f] = lerp(r, this.left0[f], q); } } else for (const f of FREE) N[f] = A[f];
      N.w = out ? smooth(OUT, 0, this.tail) : smooth(0, IN, this.t);
      C.up = k4(C.up, out ? 0 : A.cam.up); C.dist = k4(C.dist, out ? 1 : A.cam.dist); C.pitch = k4(C.pitch, out ? 0 : A.cam.pitch);
      this._face(out ? null : A.face);
      if (out && this.tail >= OUT) { const again = this.again; this.name = null; g.animator.gag = null; this._room(false); if (again) this.start(this.draw()); }
    } else { C.up = k4(C.up, 0); C.dist = k4(C.dist, 1); C.pitch = k4(C.pitch, 0); }
    this.turn = Math.abs(want - this.turn) < 0.001 ? want : this.turn + wrapAngle(want - this.turn) * (1 - Math.exp(-(this.name ? 7 : 2.5) * dt));
    Object.assign(rig, C);
    this.doodles.update(dt);
  }
  _rest(A) {
    this.game.animator._stand(A.P, this.game.animator.time);
    for (const f of A.feet) Object.assign(f, foot());
    for (const h of A.hands) Object.assign(h, hand());
    Object.assign(A.head, part()); Object.assign(A.fist, part());
    Object.assign(A, { legs: 1, x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, py: 0, sx: 1, sy: 1, snap: 14 });
    A.face = { style: null, open: null, smile: 0, tilt: 0, size: 1, x: 0, y: 0, cross: 0, wink: 0, mouth: null, color: null, dim: 1 };
    A.cam = { up: 0, dist: 1, pitch: 0 };
  }
  // Puts the robot's body where the gag wants it. py: the height it turns around
  place(group, at, yaw) {
    const N = this.now;
    if (!this.name) return;
    const c = Math.cos(yaw), s = Math.sin(yaw);
    group.scale.set(N.sx, N.sy, N.sx);
    group.quaternion.setFromEuler(e1.set(N.rx, yaw + N.ry, N.rz));
    v1.set(0, N.py * N.sy, 0).applyQuaternion(group.quaternion);
    group.position.set(at.x + N.x * c + N.z * s - v1.x, at.y + N.y + N.py - v1.y, at.z - N.x * s + N.z * c - v1.z);
  }
  _face(f) {
    const r = this.game.robot, u = r.u;
    if (!f) { if (this.styled) { this.styled = false; r.paint(r.look); u.uMouth.value.w = 0; u.uGlowK.value = this.glow; } return; }
    if (!this.styled) { this.styled = true; this.glow = u.uGlowK.value; this.eyes = u.uEyeStyle.value; this.color = u.uEyeCol.value.clone(); }
    u.uEyeStyle.value = f.style ? FACES[f.style] : this.eyes;
    if (f.color) u.uEyeCol.value.set(f.color); else u.uEyeCol.value.copy(this.color);
    u.uGlowK.value = this.glow * f.dim;
    const m = f.mouth;
    if (m) u.uMouth.value.set(lerp(u.uMouth.value.x, m[0], 0.35), lerp(u.uMouth.value.y, m[1], 0.35), lerp(u.uMouth.value.z, m[2] || 0, 0.35), 1); else u.uMouth.value.w = 0;
    this.look = f;
  }
  // After the robot was posed: its own blinking and looking around is replaced
  after() {
    if (!this.name || !this.styled || this.tail >= 0) return;
    const f = this.look, u = this.game.robot.u, lid = f.open === null ? u.uEyeA.value.x : f.open;
    u.uEyeA.value.set(Math.max(0.03, lid), f.smile, f.tilt, f.size);
    u.uEyeB.value.set(f.x, f.y, f.cross, f.wink);
  }

  // ---------------------------------------------------------------- What a gag can use
  at(t) { return this.was < t && this.t >= t; } // true once, when this moment passes
  every(seconds, from = 0, to = 1e9) { return this.t > from && this.t < to && Math.floor((this.t - from) / seconds) !== Math.floor((this.was - from) / seconds); }
  sound(name, k = 1) { this.game.audio.play(name, k); }
  fart(o) { this.game.audio.play('fart', o.loud, o); }
  shake(v) { this.game.view.rig.shake = Math.max(this.game.view.rig.shake, v); }
  // A place beside the robot. It looks at the camera: x is to the right of the picture, z toward the camera
  spot(x, y, z, out = new THREE.Vector3()) { const g = this.game, a = g.body.yaw + this.turn, c = Math.cos(a), s = Math.sin(a); return out.set(g.at.x + x * c + z * s, g.at.y + y, g.at.z - x * s + z * c); }
  // A place on a part of the robot
  on(bone, x = 0, y = 0, z = 0, out = new THREE.Vector3()) { const b = this.game.robot.bones[bone]; return out.set(x, y, z).applyMatrix4(b.matrixWorld); }
  // Drawings fly in the same directions as spot() counts: vx to the right of the picture, vz toward the camera
  doodle(name, at, o = {}) { const a = this.game.body.yaw + this.turn, c = Math.cos(a), s = Math.sin(a), x = o.vx || 0, z = o.vz || 0; this.doodles.add(name, at, { ...o, vx: x * c + z * s, vz: z * c - x * s }); }
  word(name, at, o = {}) { this.doodle(name, at, { size: 0.36, life: 1.1, vy: 0.35, drag: 1.5, turn: R(-0.16, 0.16), ...o }); }
  // Small things that fly off in all directions
  spray(name, at, n, speed = 1, o = {}) { for (let i = 0; i < n; i++) { const a = (i / n) * TAU + R(-0.3, 0.3); this.doodles.add(name, at, { vx: Math.cos(a) * speed, vy: R(0.4, 1.3) * speed, vz: Math.sin(a) * speed, gravity: 2.2, size: R(0.10, 0.17), life: R(0.7, 1.2), spin: R(-4, 4), ...o }); } }
  // Notes, hearts and the like that rise from the head
  float(name, o = {}) { this.doodles.add(name, this.on('head', R(-0.25, 0.25), 0.28, 0.1), { vx: R(-0.25, 0.25), vy: R(0.35, 0.6), size: 0.20, life: 1.6, drag: 0.4, sway: 0.10, ...o }); }
  // What comes out behind. n: drawn clouds, power: how far they fly
  gas(power = 1, n = 2, o = {}) {
    const from = this.on('hips', 0, -0.04, -0.17), back = v2.set(0, 0.10, -1).applyQuaternion(this.game.robot.bones.hips.getWorldQuaternion(q1)), P = this.game.view.particles;
    for (let i = 0; i < n; i++) { const s = power * R(0.6, 1.3); this.doodles.add(pick(['gas', 'gas2']), from, { vx: back.x * s + R(-0.2, 0.2), vy: back.y * s + R(0.05, 0.35), vz: back.z * s + R(-0.2, 0.2), size: R(0.13, 0.20) * (0.7 + 0.3 * power), life: R(0.9, 1.5), grow: 0.9, drag: 1.7, spin: R(-0.8, 0.8), turn: R(-0.5, 0.5), wait: i * 0.04, ...o }); }
    if (P.mat.uniforms.tPic.value) for (let i = P.some(n); i > 0; i--) { const s = power * R(0.3, 1.2); P.add(from.x, from.y, from.z, back.x * s + R(-0.3, 0.3), back.y * s + R(0, 0.3), back.z * s + R(-0.3, 0.3), { pic: pick([PIC.puff, PIC.puff2]), size: R(0.14, 0.22), life: R(0.8, 1.5), color: [0.66, 0.90, 0.22], grow: 1.6, drag: 1.5, wind: 0.5, spin: R(-1, 1) }); }
  }
  blades(x, z, power = 0.6) { const p = this.spot(x, 0, z, v1), g = this.game; if (g.view.particles.mat.uniforms.tPic.value) g.touching.burst(p.x, p.y, p.z, power, g.body.here.grass); }
  dust(x, z, n = 4, o = {}) { const p = this.spot(x, 0.35, z); for (let i = 0; i < n; i++) { const a = (i / n) * TAU + R(-0.4, 0.4); this.doodles.add('dust', p, { vx: Math.cos(a) * 1.1, vy: R(0.1, 0.5), vz: Math.sin(a) * 1.1, drag: 2.6, size: R(0.13, 0.2), grow: 0.6, life: R(0.5, 0.9), ...o }); } }
  // Flattens the grass around a place, so that something low can be seen
  flat(x, z, r, k = 1) { const p = this.spot(x, 0, z, v1); this.game.view.field.press(p.x, p.z, r, k, 0, 0, 1); }
  // Shows a toy for this frame. o: { x, y, z, rx, ry, rz, s (size), sy }, i: which one, when there are several
  toy(name, o, i = 0) {
    if (name === 'spring') return this._spring(o);
    const list = (this.toys[name] ??= []);
    if (!list[i]) {
      const src = model('toys')?.getObjectByName(name);
      if (!src) return null;
      this.skin ??= shade(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.36, side: THREE.DoubleSide }), { id: 'toy', still: true });
      const t = src.clone(true);
      t.traverse((m) => { if (m.isMesh) { m.material = this.skin; m.castShadow = m.receiveShadow = true; m.frustumCulled = false; } });
      // The file's own numbers stay inside, so that the toy is moved from outside. Parts with a hinge get one of their own.
      const outer = new THREE.Group(); outer.add(t); this.game.view.scene.add(outer); list[i] = outer; outer.hinges = {};
      for (const [part, h] of Object.entries(HINGES)) { const p = t.getObjectByName(part); if (!p) continue; if (!h) { outer.hinges[part] = p; continue; } const j = (outer.hinges[part] = new THREE.Group()); p.parent.add(j); j.position.fromArray(h); p.position.sub(j.position); j.add(p); }
    }
    const t = list[i], a = this.game.body.yaw + this.turn;
    t.visible = true;
    if (o.at) t.position.copy(o.at); else this.spot(o.x || 0, o.y || 0, o.z || 0, t.position);
    t.rotation.set(o.rx || 0, a + (o.ry || 0), o.rz || 0, 'YXZ');
    t.scale.set(o.s ?? 1, (o.s ?? 1) * (o.sy ?? 1), o.s ?? 1);
    return t;
  }
  // The spring his head sits on, between two places on the robot
  _spring({ from, to }) {
    const list = (this.toys.spring ??= []);
    if (!list[0]) {
      const turns = 6, line = Array.from({ length: 97 }, (_, i) => { const a = (i / 96) * turns * TAU; return new THREE.Vector3(Math.cos(a) * 0.07, i / 96, Math.sin(a) * 0.07); });
      const m = (list[0] = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(line), 144, 0.017, 6), shade(new THREE.MeshStandardMaterial({ color: '#ffb84a', roughness: 0.35, metalness: 0.3 }), { id: 'spring', still: true })));
      m.castShadow = true; m.frustumCulled = false; this.game.view.scene.add(m);
    }
    const m = list[0]; m.visible = true;
    v1.subVectors(to, from); m.position.copy(from); m.scale.set(1, Math.max(0.02, v1.length()), 1); m.quaternion.setFromUnitVectors(v2.set(0, 1, 0), v1.normalize());
    return m;
  }
}
