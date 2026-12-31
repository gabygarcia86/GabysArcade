// The snowboarder: one model, dressed in the player's colors, posed by code from what the board does.
// In its own space the nose of the board is +x, up is +y and the rider's toes point to +z.
import * as THREE from 'three';
import { clamp, damp, lerp, smooth, Spring, TAU } from '../core/utils.js';
import { models, texture } from '../core/assets.js';
import { shade } from '../effects/shading.js';
import { Rig } from './rig.js';
import { boardTexture, helmetTexture } from '../customization/paint.js';
import { eyeSheet } from '../effects/doodles.js';
import { makeAddon, dropAddon } from '../customization/addons.js';
import { colorOf } from '../customization/outfit.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), MID = 0.92; // flips turn around this height
const HEAD_MID = V(0, 0.055, 0.005), HEAD_FIT = V(0.70, 0.86, 0.83); // the helmet's middle from the head bone, and its shape against the ball that addons.js builds on
const FOOT = { x: 0.262, y: 0.118, z: 0.008 };
// Where the hands go for each grab: which hand, and the place on the board
const GRABS = [null, { hand: 'R', at: V(-0.03, 0.05, 0.17), c: 0.98, pitch: 0.55, z: 0 }, { hand: 'L', at: V(0.04, 0.05, -0.17), c: 0.96, pitch: 0.15, z: 0.02 }, { hand: 'L', at: V(0.05, 0.06, -0.17), c: 0.80, pitch: -0.55, z: 0.10 }, { hand: 'L', at: V(0.66, 0.10, 0.02), c: 0.92, pitch: 0.45, z: 0, tip: -0.35 }, { hand: 'R', at: V(-0.66, 0.10, 0.02), c: 0.92, pitch: 0.45, z: 0, tip: 0.35 }];

export class Rider {
  constructor(scene) {
    this.root = new THREE.Group(); this.root.matrixAutoUpdate = false; scene.add(this.root); this.flipper = new THREE.Group(); this.spinner = new THREE.Group(); this.inner = new THREE.Group(); this.flipper.position.y = MID; this.inner.position.y = -MID; this.root.add(this.flipper); this.flipper.add(this.spinner); this.spinner.add(this.inner);
    this.board = new THREE.Group(); this.inner.add(this.board); this.body = models.rider.scene; this.inner.add(this.body); this.rig = new Rig(this.body); this.time = 0; this.detail = true;
    this.s = { c: new Spring(0.4, 2.6, 0.5), pitch: new Spring(0.4, 2.4, 0.7), yaw: new Spring(1, 2.2, 0.8), side: new Spring(0, 3, 0.75), nose: new Spring(0, 2.6, 0.7) }; this.hand = { L: { v: V(0, 0, 0), d: V(0, 0, 0) }, R: { v: V(0, 0, 0), d: V(0, 0, 0) } }; for (const h of 'LR') this.hand[h].v.set(h === 'L' ? 0.5 : -0.5, 1.1, 0.2); this.grab = 0; this.eul = new THREE.Euler();
    this.face = { map: { value: BLANK }, cell: { value: 0 }, on: { value: 0 } }; // eyes on the goggles, only for the gags in the main menu
    this._materials(); this._board();
  }

  _materials() {
    const map = texture('rider_color'), arm = texture('rider_arm'), nor = this.detail ? texture('rider_normal') : null, base = { map, roughnessMap: arm, aoMap: arm, normalMap: nor }, S = (o) => new THREE.MeshStandardMaterial({ ...base, ...o });
    const cloth = (key, rough) => { const u = { uAccent: { value: new THREE.Color(0.02, 0.02, 0.03) } }, m = shade(S({ roughness: rough }), { still: true, id: 'cloth', thin: 0.12, uniforms: u, pars: 'uniform vec3 uAccent;', color: 'diffuseColor.rgb = mix(diffuseColor.rgb, uAccent * sampledDiffuseColor.rgb, texture2D(roughnessMap, vMapUv).b);', light: '{ float rim = pow(1.0 - max(dot(normalize(vViewPosition), normal), 0.0), 3.0); outgoingLight += (diffuseColor.rgb * 0.6 + 0.12) * uFogColor * rim * 0.42; }' }); m.userData.accent = u.uAccent.value; return m; };
    const M = (this.mats = {
      jacket: cloth('jacket', 1.0), pants: cloth('pants', 1.05), gloves: cloth('gloves', 0.9), boots: shade(S({ color: 0x3a3d44, roughness: 0.85 }), { still: true, id: 'rb' }), skin: shade(S({ roughness: 0.62 }), { still: true, id: 'rs', thin: 0.5 }), trim: shade(S({ roughness: 0.75 }), { still: true, id: 'rt' }),
      helmet: shade(new THREE.MeshPhysicalMaterial({ roughness: 0.35, clearcoat: 0.6, clearcoatRoughness: 0.12 }), { still: true, id: 'rh' }), helmet_trim: shade(new THREE.MeshStandardMaterial({ color: 0x16181c, roughness: 0.6 }), { still: true, id: 'ht' }), goggles: shade(new THREE.MeshStandardMaterial({ color: 0x121317, roughness: 0.55 }), { still: true, id: 'gg' }),
      lens: shade(new THREE.MeshPhysicalMaterial({ color: 0xff8a2a, roughness: 0.05, metalness: 0.92, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 2.2 }), { still: true, id: 'ln', uniforms: { uEyes: this.face.map, uFace: this.face.cell, uFaceOn: this.face.on },
        vpars: 'varying vec3 vE;', vmain: 'vE = position;', pars: 'varying vec3 vE; uniform sampler2D uEyes; uniform float uFace, uFaceOn;', // the lens is about twice as wide as it's high
        normal: `vec4 eye = vec4(0.0); if (uFaceOn > 0.01) { vec2 e = vec2(vE.x / 1.10, (vE.y + 0.035) / (0.56 * uFaceOn)) + 0.5; if (e.x > 0.0 && e.x < 1.0 && e.y > 0.0 && e.y < 1.0) eye = texture2D(uEyes, vec2(mod(uFace, 4.0) + e.x, 2.0 - floor(uFace / 4.0) + e.y) / vec2(4.0, 3.0)); diffuseColor.rgb = mix(diffuseColor.rgb, eye.rgb, eye.a); metalnessFactor *= 1.0 - eye.a; roughnessFactor = mix(roughnessFactor, 0.6, eye.a); }`, light: 'outgoingLight = mix(outgoingLight, outgoingLight * 0.55 + eye.rgb * 0.42, eye.a);' }),
    });
    this.body.traverse((o) => { if (o.isMesh) { const n = o.userData.part || o.material.name; o.userData.part = n; if (M[n]) o.material = M[n]; } });
  }
  _board() {
    const P = models.board.parts, m = (this.boardMats = { board: shade(new THREE.MeshPhysicalMaterial({ roughness: 0.32, clearcoat: 0.8, clearcoatRoughness: 0.08 }), { still: true, id: 'bd' }), board_edge: shade(new THREE.MeshStandardMaterial({ color: 0xc4ccd6, metalness: 1, roughness: 0.28 }), { still: true, id: 'be' }), board_wall: shade(new THREE.MeshStandardMaterial({ color: 0x0c0d10, roughness: 0.5 }), { still: true, id: 'bw' }), binding: shade(new THREE.MeshStandardMaterial({ color: 0x17181c, roughness: 0.55 }), { still: true, id: 'bi' }), binding_accent: shade(new THREE.MeshStandardMaterial({ color: 0xb01820, roughness: 0.45 }), { still: true, id: 'ba' }), binding_metal: shade(new THREE.MeshStandardMaterial({ color: 0xa8b0ba, metalness: 1, roughness: 0.32 }), { still: true, id: 'bm' }) });
    for (const node in P) for (const k in P[node]) { const q = new THREE.Mesh(P[node][k], m[k]); q.castShadow = true; q.receiveShadow = true; this.board.add(q); if (node === 'bindings') (this.bindings ??= []).push(q); }
  }
  setDetail(on) { if (on === this.detail) return; this.detail = on; const look = this.look; for (const k in this.mats) this.mats[k].dispose(); this._materials(); this.look = null; if (look) this.dress(look); }

  // look: { board, helmet, jacket, pants, gloves }: designs and color ids
  dress(look) {
    const old = this.look || {}, M = this.mats; this.look = { ...look };
    for (const k of ['jacket', 'pants', 'gloves']) { const c = colorOf(look[k]); M[k].color.set(c.hex); M[k].userData.accent.set(c.accent); }
    if (old.board !== look.board) { this.boardMats.board.map?.dispose(); this.boardMats.board.map = boardTexture(look.board); this.boardMats.board.needsUpdate = true; this.boardMats.binding_accent.color.set(look.board.colors[look.board.colors[3] === '#ffffff' ? 1 : 3]); }
    if (old.helmet !== look.helmet || !M.helmet.map) {
      const h = look.helmet; M.helmet.map?.dispose(); M.helmet.map = helmetTexture(h); M.helmet.roughness = h.rough; M.helmet.metalness = h.metal; M.helmet.clearcoat = h.rough > 0.7 ? 0 : 0.7; M.helmet.needsUpdate = true; M.helmet_trim.color.set(h.trim); M.lens.color.set(h.lens);
      if (this.addon) dropAddon(this.addon); this.addon = makeAddon(h); if (this.addon) { this.addon.position.copy(HEAD_MID); this.addon.scale.copy(HEAD_FIT); this.rig.bones.head.bone.add(this.addon); }
    }
  }

  // Places the rider. p: { x, y, z } of the board, n: normal of the snow, heading: right is positive.
  place(p, n, heading, roll) {
    const f = this._f ??= V(0, 0, 0), u = this._u ??= V(0, 0, 0), r = this._r ??= V(0, 0, 0), q = this._q ??= new THREE.Quaternion();
    u.copy(n).normalize(); f.set(Math.sin(heading), 0, -Math.cos(heading)); f.addScaledVector(u, -f.dot(u)).normalize(); r.crossVectors(f, u); q.setFromAxisAngle(f, roll); u.applyQuaternion(q); r.applyQuaternion(q);
    this.root.matrix.makeBasis(f, u, r).setPosition(p.x, p.y, p.z); this.root.matrixWorldNeedsUpdate = true;
  }

  // o: what the board does. state: ride, air, crash, stand (menus), held (in Bigfoot's hand), cheer
  pose(dt, o) {
    if (o.state === 'act') { this.time += dt; this._act(o); return; } if (this.acted) this._calm();
    this.time += dt; const t = this.time, S = this.s, R = this.rig, st = o.state, face = (o.spin || 0) + (o.switched ? Math.PI : 0), ly = Math.cos(face), le = (o.edge || 0) * ly, speed = o.speed || 0, G = st === 'air' ? GRABS[o.grabKind || 0] : null; this.grab = damp(this.grab, G ? o.grab : 0, 16, dt); if (G) this.lastGrab = G; const g = this.grab, gr = this.lastGrab;
    let c = 0.40, pitch = 0.42, yaw = 1, side = le * 0.09, nose = 0.06, flail = 0; const rough = clamp(speed / 40, 0, 1) * (1 - (o.ice || 0) * 0.7), shake = st === 'ride' ? Math.sin(t * 31) * 0.010 * rough + Math.sin(t * 17.3) * 0.008 * rough : 0;
    if (st === 'ride') { const ln = o.lean || 0; c = 0.40 + Math.max(0, ln) * 0.34 + Math.max(0, -ln) * 0.14 + Math.abs(le) * 0.18 + (o.compress || 0) * 0.55 + shake + (o.boosting ? 0.10 : 0); pitch = 0.42 + Math.max(0, ln) * 0.52 + le * 0.16 + (o.boosting ? 0.12 : 0); nose = 0.06 + ln * 0.17; flail = o.stumble ? 0.75 : 0; }
    else if (st === 'air') { const rot = clamp(Math.abs(o.flipV || 0) / 6 + Math.abs(o.spinV || 0) / 9, 0, 1), down = smooth(0.35, 0, o.toLand ?? 1); c = lerp(0.44, 0.86, rot * (o.flipV ? 1 : 0.5)); c = lerp(c, 0.26, down * (1 - rot)); pitch = 0.40 + rot * 0.35; nose = -clamp((o.vy || 0) * 0.012, -0.12, 0.12); flail = (1 - rot) * 0.18 + (o.air > 1.4 ? 0.10 : 0); yaw = 1 + clamp((o.spinV || 0) * -0.05 * ly, -0.4, 0.4); }
    else if (st === 'crash') { c = 0.74; pitch = 0.55; flail = 1; yaw = 0.2; } else if (st === 'stand') { c = 0.09 + Math.sin(t * 1.6) * 0.008; pitch = 0.03; yaw = o.lookYaw ?? 0; nose = Math.sin(t * 0.5) * 0.02; } else if (st === 'held') { c = 0.25 + Math.sin(t * 9) * 0.18; pitch = -0.1; yaw = Math.sin(t * 3); flail = 1; } else if (st === 'cheer') { c = 0.3 + Math.sin(t * 7) * 0.12; pitch = 0.05; yaw = 0.6; }
    if (gr) { c = lerp(c, gr.c, g); pitch = lerp(pitch, gr.pitch, g); side = lerp(side, gr.z, g); nose = lerp(nose, 0, g); }
    c = S.c.step(clamp(c, 0, 1.05), dt); pitch = S.pitch.step(pitch, dt); yaw = S.yaw.step(yaw * (st === 'stand' ? 1 : ly), dt); side = S.side.step(side, dt); nose = S.nose.step(nose, dt);
    const stand = st === 'stand', cc = clamp(c, 0, 1), hipY = lerp(0.985, 0.55, cc), hipZ = -0.02 - cc * 0.15 - pitch * 0.05 + side * 0.9;
    // Body
    R.move.set(nose * 0.75 + (stand ? Math.sin(t * 0.5) * 0.012 : 0), hipY - R.root.P.y, hipZ - R.root.P.z); const look = stand ? yaw : yaw * 1.28, fw = pitch * (0.75 + cc * 0.55);
    R.turn('hips', fw * 0.34 - le * 0.10, look * 0.16, -nose * 0.5); R.turn('spine', fw * 0.36 - le * 0.06, look * 0.15, -nose * 0.35); R.turn('chest', fw * 0.30 - le * 0.05 + (stand ? Math.sin(t * 1.6) * 0.012 : 0), look * 0.20, nose * 0.25); R.turn('neck', -fw * 0.38, look * 0.32, 0); R.turn('head', -fw * 0.50 + (o.lookDown || 0) + (stand ? Math.sin(t * 0.7) * 0.03 : 0), look * 0.45, 0); R.turn('clavL', 0, 0, 0); R.turn('clavR', 0, 0, 0); R.turn('handL', 0, 0, 0.1); R.turn('handR', 0, 0, -0.1); R.solve();
    // Hands
    const chest = R.bones.chest, n = (k) => Math.sin(t * 11 + k) * 0.6 + Math.sin(t * 6.3 + k * 2.1) * 0.4;
    for (const h of 'LR') {
      const k = h === 'L' ? 1 : -1, H = this.hand[h], T = (this._t ??= V(0, 0, 0)); if (stand) T.set(k * 0.335, -0.345 + Math.sin(t * 1.6 + 0.5) * 0.004, 0.13); else T.set(k * (0.44 + Math.abs(le) * 0.05), -0.13 + (k * le) * -0.10 + (st === 'air' ? 0.14 : 0), 0.24 - le * 0.10); if (st === 'ride' && o.lean > 0) T.lerp(_v.set(k * 0.27, -0.26, 0.20), o.lean * 0.8); if (st === 'ride' && o.lean < 0) T.lerp(_v.set(k * 0.56, 0.05, 0.15), -o.lean * 0.7);
      if (st === 'cheer' || o.fist) T.lerp(_v.set(k * 0.36, 0.52 + Math.sin(t * 7) * 0.06, 0.10), o.fist ?? 1); if (flail) T.add(_v.set(k * 0.10 + n(k) * 0.13, 0.20 + n(k + 2) * 0.20, n(k + 4) * 0.18).multiplyScalar(flail));
      T.applyQuaternion(chest.W).add(chest.at); if (gr && gr.hand === h) T.lerp(_v.copy(gr.at).applyQuaternion(this.board.quaternion).add(this.board.position), smooth(0, 1, g)); else if (gr && g > 0.01) T.add(_v.set(k * 0.10, 0.42, -0.05).multiplyScalar(g));
      const w = 95, z = 14, hh = Math.min(dt, 0.033); H.d.addScaledVector(_v.copy(T).sub(H.v), w * hh * 1.5).multiplyScalar(Math.exp(-z * hh)); H.v.addScaledVector(H.d, hh); if (H.v.distanceTo(T) > 0.35 || g > 0.6) H.v.lerp(T, 0.4); if (!Number.isFinite(H.v.x)) { H.v.copy(T); H.d.set(0, 0, 0); }
      R.reach(`arm${h}`, `fore${h}`, `hand${h}`, H.v, _p.set(k * 0.55, -0.75, -0.55).applyQuaternion(chest.W));
    }
    // Board and feet. The nose can lift while grabbing or pressing.
    const tip = (gr?.tip || 0) * g - (st === 'ride' ? Math.max(0, -(o.lean || 0)) * 0.05 : 0), up = this.grab > 0.01 && gr ? lerp(0, 0.10, g) : 0; this.board.rotation.set(gr && gr.hand ? (gr.z > 0.05 ? -0.25 * g : 0) : 0, 0, tip); this.board.position.set(0, up, 0);
    for (const h of 'LR') {
      const k = h === 'L' ? 1 : -1; _v.set(k * FOOT.x, FOOT.y, FOOT.z).applyQuaternion(this.board.quaternion).add(this.board.position); _foot.setFromEuler(this.eul.set(0, h === 'L' ? 0.08 : 0.03, 0)).premultiply(this.board.quaternion);
      R.reach(`thigh${h}`, `shin${h}`, `foot${h}`, _v, _p.set(k * (0.42 + cc * 0.12), 0.05, 1), _foot);
    }
    R.apply();
    // Turns of the whole body
    this.spinner.rotation.y = -face; let tum = 0, drop = 0;
    if (st === 'crash') { const T = o.crashTime, q = o.crash, roll = T * 0.62, a = smooth(0, roll, q), big = o.crashKind === 'big', turns = big ? 1 : o.crashSpeed > 20 && !o.dead ? 1 : 0, lie = o.crashKind === 'big' || o.dead ? -1.45 : 1.38; tum = lerp(o.crashFlip || 0, TAU * turns * Math.sign(lie) * -1 * -1 + lie, a); if (!o.dead) tum = lerp(tum, TAU * turns * Math.sign(lie), smooth(roll + 0.12, T - 0.02, q)); drop = Math.abs(Math.sin(tum)) * (MID - 0.30) * smooth(0, 0.3, q); this.flipper.rotation.set((o.crashSide || 1) * 0.5 * Math.sin(a * Math.PI), 0, -tum); } else { this.flipper.rotation.set(0, 0, -(o.flip || 0)); }
    this.flipper.position.y = MID - drop;
  }
  // A gag from the main menu (antics.js), which says where everything goes. L and R: where the hands are, from the chest.
  _act(A) {
    this.acted = true; const R = this.rig, cc = clamp(A.c, 0, 1.05), fw = A.pitch * (0.75 + cc * 0.55), hipY = lerp(0.985, 0.55, cc), F = this.flipper;
    R.move.set(A.hx, hipY - R.root.P.y, -0.02 - cc * 0.15 - A.pitch * 0.05 + A.hz - R.root.P.z); R.turn('hips', fw * 0.34 + A.tilt, A.yaw * 0.16 + A.hy, A.hr); R.turn('spine', fw * 0.36, A.yaw * 0.36 - A.hy * 0.5, A.bend * 0.5 - A.hr * 0.6); R.turn('chest', fw * 0.30, A.yaw * 0.48 - A.hy * 0.5, A.bend * 0.5 - A.hr * 0.4); R.turn('neck', -fw * 0.38 + A.nx * 0.4, A.ny * 0.4, A.nr * 0.5); R.turn('head', -fw * 0.50 + A.nx * 0.6, A.ny * 0.6, A.nr * 0.5);
    R.turn('clavL', 0, 0, A.shrug); R.turn('clavR', 0, 0, -A.shrug); R.turn('handL', 0, 0, 0.1); R.turn('handR', 0, 0, -0.1); R.solve(); const chest = R.bones.chest;
    for (const h of 'LR') { const H = this.hand[h], k = h === 'L' ? 1 : -1, a = A[h]; H.v.set(k * a.x, a.y, a.z).applyQuaternion(chest.W).add(chest.at); H.d.set(0, 0, 0); R.reach(`arm${h}`, `fore${h}`, `hand${h}`, H.v, _p.set(k * a.px, a.py, a.pz).applyQuaternion(chest.W)); }
    this.board.rotation.set(0, 0, A.tip + A.slope); this.board.position.set(0, 0, 0); for (const h of 'LR') { const k = h === 'L' ? 1 : -1; _v.set(k * FOOT.x, FOOT.y, FOOT.z).applyQuaternion(this.board.quaternion); _foot.setFromEuler(this.eul.set(0, h === 'L' ? 0.08 : 0.03, 0)).premultiply(this.board.quaternion); R.reach(`thigh${h}`, `shin${h}`, `foot${h}`, _v, _p.set(k * (0.42 + cc * 0.12) + A.knee, 0.05, 1), _foot); } R.apply();
    this.spinner.rotation.y = 0; F.rotation.set(A.rx, A.ry, A.rz, 'YXZ'); F.position.set(A.x, A.pivot + A.lift, A.z); const w = 1 / Math.sqrt(A.sq); this.inner.position.y = -A.pivot; this.inner.scale.set(w, A.sq, w); this.face.cell.value = A.eye; this.face.on.value = A.eyes;
  }
  _calm() { this.acted = false; this.flipper.rotation.order = 'XYZ'; this.flipper.position.set(0, MID, 0); this.inner.position.y = -MID; this.inner.scale.set(1, 1, 1); this.face.on.value = 0; }
  eyesReady() { if (this.face.map.value === BLANK) this.face.map.value = eyeSheet(); }
  // A place on the body in the scene: x to the rider's left, y up and z to the front, from a bone
  spot(bone, x, y, z, out) { const b = this.rig.bones[bone]; out.set(x, y, z).applyQuaternion(b.W).add(b.at); this.inner.updateWorldMatrix(true, false); return out.applyMatrix4(this.inner.matrixWorld); }
  get visible() { return this.root.visible; } set visible(v) { this.root.visible = v; }
  headAt(out) { return this.rig.bones.head.bone.getWorldPosition(out); }
}
const BLANK = new THREE.DataTexture(new Uint8Array(4), 1, 1); BLANK.needsUpdate = true;
const _v = V(0, 0, 0), _p = V(0, 0, 0), _foot = new THREE.Quaternion();
