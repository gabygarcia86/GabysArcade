// The rider: a rigged character from Blender with swappable clothes, hair and gear. Everything a
// look needs is merged into one mesh (plus one for the hair) on a 17-bone skeleton. Two-bone IK
// keeps the hands on the handlebars and the feet in the footwells while leaning, tricks,
// landings and celebrations blend on top.
import * as THREE from 'three';
import { models, images, BONES } from './assets.js';
import { gfx } from './gfx.js';
import { kitMaterial, mergeParts, LAYER } from './surface.js';
import { riderTexture, RIDER_ATLAS as ATLAS, VEST_BOX } from './prints.js';

const PARENT = {
  spine: 'hips', chest: 'spine', neck: 'chest', head: 'neck', armL: 'chest', foreL: 'armL', handL: 'foreL', armR: 'chest', foreR: 'armR', handR: 'foreR',
  thighL: 'hips', shinL: 'thighL', footL: 'shinL', thighR: 'hips', shinR: 'thighR', footR: 'shinR',
};
const V = () => new THREE.Vector3();
const Q = () => new THREE.Quaternion();
const _a = V(), _b = V(), _c = V(), _n = V(), _d = V(), _t = V(), _x = V(), _y = V(), _z = V();
const _q = Q(), _q2 = Q(), _e = new THREE.Euler(), _m = new THREE.Matrix4();
const lin = (hex) => new THREE.Color(hex);

// ---------------------------------------------------------------- Building a look
const inBox = ([x, y, w, h]) => (u, v, out) => { out[0] = (x + u * w) / ATLAS.w; out[1] = (y + v * h) / ATLAS.h; };
const FLAT = [ATLAS.flat[0] / ATLAS.w, ATLAS.flat[1] / ATLAS.h];
const UV = { head: inBox(ATLAS.head), body: inBox(ATLAS.body), top: inBox(ATLAS.top), bottom: inBox(ATLAS.bottom), eye: inBox(ATLAS.eye) };
// The vest only uses the middle of the garment layout.
const vestU = VEST_BOX.x / 0.64 / 4;
UV.vest = (u, v, out) => {
  const back = u > 0.5, k = ((back ? u - 0.75 : u - 0.25) / vestU + 1) * 0.25 + (back ? 0.5 : 0);
  const z = 1.64 - v * 0.84;
  const e = back ? [0.502, 0.998] : [0.002, 0.498];
  UV.vestBox(Math.min(e[1], Math.max(e[0], k)), Math.min(0.995, Math.max(0.005, (VEST_BOX.z1 - z) / (VEST_BOX.z1 - VEST_BOX.z0))), out);
};
UV.vestBox = inBox(ATLAS.vest);

const TOP = { wetsuit: 'top_fit', rashguard: 'top_fit', prosuit: 'top_fit', jersey: 'top_jersey', tropical: 'top_shirt' };
const BOTTOM = { boardshorts: 'bottom_shorts', wetsuit: 'bottom_suit', racepants: 'bottom_race' };
const EYES = { sunglasses: 'eye_sunglasses', goggles: 'eye_goggles', aviators: 'eye_aviators' };
const FACE = { smile: { smile: 1 }, freckles: { smile: 0.8 }, focus: { focus: 1 }, cheeky: { cheeky: 1 }, cool: { focus: 0.35, cheeky: 0.3 }, beard: { smile: 0.55 } };
const LENS = { sunglasses: '#0b0d10', goggles: '#ff7a14', aviators: '#24506e' };

// The picture this hair style uses (js/assets.js).
export const hairImage = (L) => ({ short: `hair_short_${L.body === 'female' ? 'female' : 'male'}`, ponytail: 'hair_ponytail', long: 'hair_long', bun: 'hair_ponytail' }[L.hair] || 'hair_strands');

function hairTexture(L) {
  const name = hairImage(L);
  if (!sharedTex[name]) {
    const t = new THREE.Texture(images[name]);
    t.colorSpace = THREE.SRGBColorSpace;
    t.flipY = false;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = gfx().anisotropy;
    t.needsUpdate = !!images[name];
    sharedTex[name] = t;
  }
  return sharedTex[name];
}
const sharedTex = {};

// Lists the parts of a look. Returns [body parts, hair parts] for mergeParts().
function dress(L, src, far) {
  const node = (n) => (src.nodes[far ? `${n}_lod` : n] || src.nodes[n] || { parts: {} }).parts;
  const list = [], hair = [];
  const face = far ? null : FACE[L.face] || {};
  const skinColor = [1.36, 1.22, 1.12]; // 1.5 undoes the storage scale; a little warmer against the bright sky
  const covered = L.helmet === 'open' || L.helmet === 'full' || L.helmet === 'visor';

  // Skin that shows.
  const skin = node('skin');
  const put = (name, box, det) => skin[name] && list.push([skin[name], { color: skinColor, rough: 0.52, layer: LAYER.skin, uv: UV[box], det, morphs: face }]);
  put('skin_head', 'head', 5);
  put('skin_neck', 'body', 14);
  if (L.top === 'tropical') put('skin_arm', 'body', 14);
  if (L.gloves === 'none') put('skin_hand', 'body', 14);
  if (L.bottom === 'boardshorts') put('skin_leg', 'body', 14);
  if (L.shoes === 'none') put('skin_foot', 'body', 14);
  const eyes = node('eyes');
  if (eyes.eyes) list.push([eyes.eyes, { rough: 0.12, coat: 1, uv: UV.eye }]);
  if (!far) {
    const brow = lin(L.hairColor).multiplyScalar(0.6);
    const b = node('brows'), l = node('lashes');
    if (b.brows) list.push([b.brows, { color: brow, rough: 0.8, morphs: face, flip: true }]);
    if (l.lashes) list.push([l.lashes, { color: [0.012, 0.009, 0.007], rough: 0.8, morphs: face, double: true }]);
  }

  // Clothes.
  const vest = L.vest !== 'none';
  const top = node(TOP[L.top] || 'top_fit');
  const weave = L.top === 'jersey' ? LAYER.jersey : L.top === 'tropical' ? LAYER.neoprene : LAYER.neoprene;
  if (top.cloth_top) list.push([top.cloth_top, { rough: L.top === 'jersey' ? 0.72 : L.top === 'tropical' ? 0.85 : 0.58, layer: weave, det1: 9, uv: UV.top, morphs: { vest: vest ? 1 : 0 } }]);
  const bottom = node(BOTTOM[L.bottom] || 'bottom_shorts');
  if (bottom.cloth_bottom) list.push([bottom.cloth_bottom, { rough: L.bottom === 'boardshorts' ? 0.82 : 0.6, layer: L.bottom === 'racepants' ? LAYER.jersey : LAYER.neoprene, det1: 9, uv: UV.bottom }]);
  if (vest) {
    const v = node(`vest_${L.vest}`);
    if (v.cloth_vest) list.push([v.cloth_vest, { rough: 0.66, layer: LAYER.neoprene, det1: 7, uv: UV.vest }]);
    if (v.strap) list.push([v.strap, { color: [0.012, 0.013, 0.016], rough: 0.7, layer: LAYER.jersey, det1: 16 }]);
    if (v.buckle) list.push([v.buckle, { color: [0.02, 0.021, 0.024], rough: 0.32 }]);
  }
  if (L.gloves !== 'none') { const g = node('gloves').glove; if (g) list.push([g, { color: lin(L.gloveColor), rough: 0.62, layer: LAYER.neoprene, det: 9 }]); }
  if (L.shoes !== 'none') { const s = node('shoes').shoe; if (s) list.push([s, { color: lin(L.shoeColor), rough: 0.6, layer: LAYER.neoprene, det: 7 }]); }

  // Head gear.
  if (L.helmet !== 'none') {
    const g = node(`gear_${L.helmet}`);
    const cap = L.helmet === 'cap';
    if (g.gear) list.push([g.gear, { color: lin(L.helmetColor), rough: cap ? 0.8 : 0.28, coat: cap ? 0 : 1, layer: cap ? LAYER.jersey : 0, det: cap ? 6 : 0 }]);
    if (g.visor) list.push([g.visor, { color: [0.02, 0.026, 0.034], rough: 0.06, metal: 0.55, coat: 1 }]);
    if (g.strap) list.push([g.strap, { color: [0.012, 0.012, 0.014], rough: 0.7 }]);
  }
  if (L.eyewear !== 'none' && L.helmet !== 'full' && L.helmet !== 'visor') {
    const g = node(EYES[L.eyewear]);
    if (g.lens) list.push([g.lens, { color: lin(LENS[L.eyewear]), rough: 0.06, metal: 0.65, coat: 1 }]);
    if (g.frame) list.push([g.frame, L.eyewear === 'aviators' ? { color: lin('#d9a521'), rough: 0.2, metal: 1 } : { color: [0.012, 0.012, 0.014], rough: 0.3, coat: 0.6 }]);
    if (g.gstrap) list.push([g.gstrap, { color: lin('#20242b'), rough: 0.75 }]);
  }

  // Hair. Helmets hide all but the lengths that hang out below them.
  if (L.hair !== 'buzz' && (!covered || L.hair === 'ponytail' || L.hair === 'long')) {
    const h = node(`hair_${L.hair}`).hair;
    const J = src.joints.head;
    let keep = null;
    if (covered) keep = (x, y, z) => y < J.y + 0.0 || z < J.z - 0.16;
    else if (L.helmet === 'cap') keep = (x, y, z) => y - (J.y + 0.105) < (z - J.z) * 0.12;
    if (h) hair.push([h, { color: lin(L.hairColor).multiplyScalar(2), rough: 0.5, uv: (u, v, o) => { o[0] = u; o[1] = v; }, keep }]);
  }
  return [list, hair];
}

// ---------------------------------------------------------------- Rider
const GRIP = new THREE.Vector3(0.33, 0.27, 0.55); // where the modelled left hand holds the bar
const zero = () => ({
  hipX: 0, hipY: 0, hipZ: 0, hipRX: 0, spineX: 0, spineY: 0, spineZ: 0, headX: 0, headY: 0, headZ: 0,
  gripL: 1, gripR: 1, plantL: 1, plantR: 1, lHand: V(), rHand: V(), lFoot: V(), rFoot: V(),
});
const NUMS = Object.keys(zero()).filter((k) => !/Hand|Foot/.test(k));
const POINTS = ['lHand', 'rHand', 'lFoot', 'rFoot'];

export class Rider {
  // opts.far: 'never' (player), 'always' (light model only) or 'both' (setFar switches).
  constructor(look, opts = {}) {
    this.look = { ...look };
    this.far = opts.far || 'never';
    this.root = new THREE.Group();
    this.pose = zero();
    this.target = zero();
    this.time = Math.random() * 10;
    this.landing = 0;
    this.barAngle = 0;
    this.src = models[look.body === 'female' ? 'rider_female' : 'rider_male'];
    this.build();
    this.anchors = { gripL: this.J.handL.clone(), gripR: this.J.handR.clone(), pivot: new THREE.Vector3(0, 0.1, 0.47), footL: this.J.footL.clone(), footR: this.J.footR.clone() };
    this.snap();
  }

  build() {
    const L = this.look;
    const g = gfx();
    const J = this.J = this.src.joints;
    this.bone = {};
    const bones = BONES.map((name) => {
      const b = new THREE.Bone();
      b.name = name;
      const p = PARENT[name];
      b.position.copy(J[name]);
      if (p) { b.position.sub(J[p]); this.bone[p].add(b); } else this.root.add(b);
      this.bone[name] = b;
      return b;
    });
    this.skeleton = new THREE.Skeleton(bones, BONES.map((n) => new THREE.Matrix4().makeTranslation(-J[n].x, -J[n].y, -J[n].z)));
    this.map = riderTexture(L, this.far === 'never' ? g.atlas : g.atlasFar);
    this.mat = kitMaterial({ map: this.map });
    this.hairMat = new THREE.MeshStandardMaterial({ map: hairTexture(L), vertexColors: true, roughness: 0.52, alphaTest: 0.28, side: THREE.DoubleSide });
    this.hairMat.alphaToCoverage = true;
    const make = (far) => {
      const grp = new THREE.Group();
      const [list, hair] = dress(L, this.src, far);
      for (const [items, mat] of [[list, this.mat], [hair, this.hairMat]]) {
        if (!items.length) continue;
        const m = new THREE.SkinnedMesh(mergeParts(items, FLAT), mat);
        m.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.45, 0), 1.7);
        m.castShadow = true;
        m.receiveShadow = !far;
        m.bind(this.skeleton, new THREE.Matrix4());
        grp.add(m);
      }
      this.root.add(grp);
      return grp;
    };
    if (this.far !== 'always') this.near = make(false);
    if (this.far !== 'never') { this.distant = make(true); if (this.near) this.distant.visible = false; }
    // Limbs: lengths, rest directions and the way elbows and knees point.
    this.limbs = [['armL', 'foreL', 'handL', 'chest'], ['armR', 'foreR', 'handR', 'chest'], ['thighL', 'shinL', 'footL', 'hips'], ['thighR', 'shinR', 'footR', 'hips']].map(([a, b, c, p]) => {
      const u = J[b].clone().sub(J[a]), f = J[c].clone().sub(J[b]), whole = J[c].clone().sub(J[a]).normalize();
      const la = u.length(), lb = f.length();
      u.normalize(); f.normalize();
      const hinge = V().crossVectors(u, f).normalize();
      const pole = u.clone().addScaledVector(whole, -u.dot(whole)).normalize();
      return { a, b, c, p, la, lb, pole, off: J[a].clone().sub(J[p]), ua: basis(u, hinge, Q()).invert(), fb: basis(f, hinge, Q()).invert(), qa: Q(), qb: Q() };
    });
    this.qh = Q(); this.qs = Q(); this.qc = Q();
    this.ph = V(); this.pc = V();
  }

  setFar(on) {
    if (!this.near || !this.distant || this.distant.visible === on) return;
    this.distant.visible = on;
    this.near.visible = !on;
  }

  // Grips and footwells in rider space (the rider's origin sits on the seat).
  fitToSki(ski) {
    const seat = ski.seatTop, A = this.anchors;
    this.ski = ski;
    this.root.position.copy(seat);
    // The hand bones are the wrists: they keep their distance to the grips.
    A.gripL.copy(ski.gripL).sub(seat).sub(GRIP).add(this.J.handL);
    A.gripR.copy(ski.gripR).sub(seat).sub(_a.set(-GRIP.x, GRIP.y, GRIP.z)).add(this.J.handR);
    A.pivot.copy(ski.bars.position).sub(seat);
    this.snap();
  }

  // ---------------------------------------------------------------- Animation
  // st: { steer, throttle, brake, airborne, trickPose, celebrate, speed }
  update(dt, st) {
    this.time += dt;
    const T = this.target, A = this.anchors, t = this.time;
    this.landing = Math.max(0, this.landing - dt * 2.6);
    const pace = Math.min(1, (st.speed || 0) / 12);
    // Riding: weight shifts into the turn, the head stays level and looks where the ski goes.
    T.hipX = -st.steer * 0.045;
    T.hipY = 0.005 + Math.sin(t * 9) * 0.005 * pace - this.landing * 0.05;
    T.hipZ = -st.throttle * 0.015;
    T.hipRX = 0;
    T.spineX = 0.30 + st.throttle * 0.09 - st.brake * 0.16 + this.landing * 0.32 + Math.sin(t * 9 + 0.8) * 0.008 * pace;
    T.spineZ = -st.steer * 0.13;
    T.spineY = -st.steer * 0.07;
    T.headX = -0.21; T.headY = -st.steer * 0.32; T.headZ = st.steer * 0.05;
    T.gripL = T.gripR = T.plantL = T.plantR = 1;
    T.lHand.copy(A.gripL); T.rHand.copy(A.gripR);
    T.lFoot.copy(A.footL); T.rFoot.copy(A.footR);
    if (st.airborne) { T.hipY = 0.11; T.hipZ = -0.05; T.spineX = 0.12; }
    const pose = st.trickPose;
    if (pose === 'tuck') {
      T.hipY = 0.05; T.hipZ = -0.06; T.spineX = 0.42; T.headX = 0.1;
    } else if (pose === 'superman') {
      T.hipRX = 1.12; T.hipY = 0.40; T.hipZ = -0.33; T.spineX = -0.05; T.headX = -0.75;
      T.plantL = T.plantR = 0;
      T.lFoot.set(0.17, 0.60, -1.10); T.rFoot.set(-0.17, 0.66, -1.13);
    } else if (pose === 'noHander') {
      T.hipY = 0.13; T.spineX = -0.42; T.headX = -0.1;
      T.gripL = T.gripR = 0;
      T.lHand.set(0.50, 0.98, 0.06); T.rHand.set(-0.50, 0.98, 0.06);
    } else if (pose === 'oneHander') {
      T.hipY = 0.10; T.spineX = -0.18; T.spineZ = 0.12; T.spineY = -0.2; T.headY = -0.25;
      T.gripR = 0;
      T.rHand.set(-0.50, 0.95, 0.0);
    } else if (pose === 'crash') {
      // Thrown off: arms and legs flail, then float.
      const w = st.calm ? 0.35 : 1, a = t * (st.calm ? 2.2 : 11);
      T.hipRX = -0.15; T.spineX = -0.25; T.headX = 0.1 * Math.sin(a); T.hipY = 0; T.hipZ = 0;
      T.gripL = T.gripR = T.plantL = T.plantR = 0;
      T.lHand.set(0.56, 0.42 + Math.sin(a) * 0.25 * w, 0.20 + Math.cos(a) * 0.15 * w);
      T.rHand.set(-0.56, 0.42 + Math.sin(a + 2) * 0.25 * w, 0.20 + Math.cos(a + 2) * 0.15 * w);
      T.lFoot.set(0.20, -0.62 + Math.sin(a * 0.8) * 0.08, 0.18 + Math.cos(a * 0.8) * 0.22 * w);
      T.rFoot.set(-0.20, -0.62 + Math.sin(a * 0.8 + 3) * 0.08, 0.18 + Math.cos(a * 0.8 + 3) * 0.22 * w);
    }
    if (st.celebrate) {
      const pump = Math.sin(t * 7);
      T.hipY = 0.21; T.hipZ = -0.02; T.spineX = -0.30; T.spineZ = 0.04; T.spineY = Math.sin(t * 1.6) * 0.12;
      T.headX = -0.16; T.headY = Math.sin(t * 1.6) * 0.45;
      T.gripL = 0;
      T.lHand.set(0.34, 1.10 + pump * 0.09, 0.12);
    }
    // Blend toward the target pose.
    const P = this.pose;
    const k = 1 - Math.exp(-dt * (pose ? 13 : 9));
    for (const key of NUMS) P[key] += (T[key] - P[key]) * k;
    for (const key of POINTS) P[key].lerp(T[key], k);
    if (this.ski) this.barAngle = this.ski.bars.rotation.y;
    this.apply();
  }

  snap() {
    const A = this.anchors;
    this.pose = zero();
    this.pose.spineX = 0.30;
    this.pose.lHand.copy(A.gripL); this.pose.rHand.copy(A.gripR);
    this.pose.lFoot.copy(A.footL); this.pose.rFoot.copy(A.footR);
    this.apply();
  }

  land(strength) {
    this.landing = Math.min(1, Math.max(this.landing, strength));
  }

  // Works in rider space. All bones have no rotation in the rest pose, which is the riding pose.
  apply() {
    const P = this.pose, J = this.J, B = this.bone, A = this.anchors;
    const { qh, qs, qc, ph, pc } = this;
    qh.setFromEuler(_e.set(P.hipRX, 0, P.spineZ * 0.25));
    B.hips.position.set(J.hips.x + P.hipX, J.hips.y + P.hipY, J.hips.z + P.hipZ);
    B.hips.quaternion.copy(qh);
    ph.copy(B.hips.position);
    B.spine.quaternion.setFromEuler(_e.set(P.spineX * 0.5, P.spineY * 0.4, P.spineZ * 0.35));
    B.chest.quaternion.setFromEuler(_e.set(P.spineX * 0.5, P.spineY * 0.6, P.spineZ * 0.4));
    qs.copy(qh).multiply(B.spine.quaternion);
    qc.copy(qs).multiply(B.chest.quaternion);
    pc.copy(B.spine.position).applyQuaternion(qh).add(ph);
    pc.add(_a.copy(B.chest.position).applyQuaternion(qs));
    // The head undoes most of the body's lean.
    const lean = -(P.spineX + P.hipRX * 0.35) * 0.62 + P.headX;
    B.neck.quaternion.setFromEuler(_e.set(lean * 0.45, P.headY * 0.4 - P.spineY * 0.4, -P.spineZ * 0.35 + P.headZ * 0.5));
    B.head.quaternion.setFromEuler(_e.set(lean * 0.55, P.headY * 0.6 - P.spineY * 0.4, -P.spineZ * 0.35 + P.headZ * 0.5));

    _q2.setFromAxisAngle(_y.set(0, 1, 0), this.barAngle);
    const smooth = (x) => x * x * (3 - 2 * x);
    this.limbs.forEach((l, i) => {
      const arm = i < 2, left = i % 2 === 0;
      const w = smooth(Math.min(1, Math.max(0, arm ? (left ? P.gripL : P.gripR) : (left ? P.plantL : P.plantR))));
      _t.copy(arm ? (left ? P.lHand : P.rHand) : (left ? P.lFoot : P.rFoot));
      if (arm) {
        // Hands follow the turning handlebars.
        _d.copy(left ? A.gripL : A.gripR).sub(A.pivot).applyQuaternion(_q2).add(A.pivot);
        _t.lerp(_d, w);
      }
      this.solve(l, arm ? qc : qh, arm ? pc : ph, _t);
      // Hands take the angle of the grips, feet stay flat on the deck. Otherwise they follow the limb.
      if (arm) _q.copy(_q2); else _q.identity();
      const end = B[l.c].quaternion.copy(l.qb).invert().multiply(_q);
      if (w < 0.999) { _q.identity(); if (!arm) _q.setFromEuler(_e.set(0.55, 0, 0)); end.slerp(_q, 1 - w); }
    });
  }

  // Turns bones a and b so that the chain ends at target.
  solve(l, qp, pp, target) {
    const { la, lb } = l;
    _a.copy(l.off).applyQuaternion(qp).add(pp); // shoulder or hip joint
    _b.copy(target).sub(_a);
    let d = _b.length();
    _b.divideScalar(d || 1);
    d = Math.min(Math.max(d, Math.abs(la - lb) + 0.02), (la + lb) * 0.998);
    _c.copy(l.pole).applyQuaternion(qp);
    _n.crossVectors(_b, _c);
    if (_n.lengthSq() < 1e-5) _n.crossVectors(_b, _c.set(0, 1, 0.3));
    _n.normalize();
    const alpha = Math.acos(Math.max(-1, Math.min(1, (la * la + d * d - lb * lb) / (2 * la * d))));
    const up = _c.copy(_b).applyAxisAngle(_n, alpha);
    const low = _d.copy(_b).multiplyScalar(d).addScaledVector(up, -la).normalize();
    _n.negate(); // up x low points against the bend axis
    basis(up, _n, l.qa).multiply(l.ua);
    basis(low, _n, l.qb).multiply(l.fb);
    this.bone[l.a].quaternion.copy(qp).invert().multiply(l.qa);
    this.bone[l.b].quaternion.copy(l.qa).invert().multiply(l.qb);
  }

  dispose() {
    this.root.traverse((o) => { if (o.isMesh) o.geometry.dispose(); });
    this.skeleton.dispose();
    this.mat.dispose();
    this.hairMat.dispose();
    this.map.dispose();
    this.root.removeFromParent();
  }
}

// The rotation that takes the x axis to dir and the z axis to hinge (made square to dir).
function basis(dir, hinge, out) {
  _x.copy(dir);
  _y.crossVectors(hinge, _x).normalize();
  _z.crossVectors(_x, _y);
  return out.setFromRotationMatrix(_m.makeBasis(_x, _y, _z));
}
