// Moves a skinned model by code. Turns are given in the model's own upright axes (x to its left, y up,
// z to the front) and relative to how it was built, so a pose reads the same for every bone.
import * as THREE from 'three';

const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _e = new THREE.Euler(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3(), _k = new THREE.Vector3(), _m = new THREE.Matrix4(), _m2 = new THREE.Matrix4();

export class Rig {
  constructor(scene) {
    this.scene = scene; this.bones = {}; this.order = []; scene.updateMatrixWorld(true); const inv = new THREE.Matrix4().copy(scene.matrixWorld).invert();
    scene.traverse((o) => { if (o.isMesh) { o.frustumCulled = false; o.castShadow = true; o.receiveShadow = true; } if (!o.isBone) return; const m = new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld), P = new THREE.Vector3(), Q = new THREE.Quaternion(); m.decompose(P, Q, new THREE.Vector3()); const b = { name: o.name, bone: o, P, Q, W: new THREE.Quaternion(), at: P.clone(), D: new THREE.Quaternion(), parent: null, set: false }; b.parent = this.bones[o.parent?.name] || null; this.bones[o.name] = b; this.order.push(b); });
    this.root = this.bones.hips; this.move = new THREE.Vector3(); // where the hips are, relative to how the model was built
    for (const b of this.order) if (!b.bone.parent.isBone) b.Pp = b.bone.parent.getWorldQuaternion(new THREE.Quaternion()).premultiply(_q.copy(scene.getWorldQuaternion(new THREE.Quaternion())).invert());
  }
  // Turn of a bone against its parent: first z, then x, then y.
  turn(name, x = 0, y = 0, z = 0) { this.bones[name].D.setFromEuler(_e.set(x, y, z, 'YXZ')); }
  // Works out where every bone is. Limbs placed by reach() afterwards overwrite theirs.
  solve() {
    for (const b of this.order) {
      const p = b.parent; if (p) { b.W.copy(p.W).multiply(b.D); b.at.copy(b.P).sub(p.P).applyQuaternion(p.W).add(p.at); } else { b.W.copy(b.D); b.at.copy(b.P); if (b === this.root) b.at.add(this.move); }
    }
  }
  _basis(m, dir, pole) { _a.copy(dir).normalize(); _b.copy(pole).addScaledVector(_a, -pole.dot(_a)).normalize(); _c.crossVectors(_a, _b); return m.makeBasis(_a, _b, _c); }
  // Bends a limb so that its end is at target. pole: the direction the knee or elbow points to.
  // end: how the hand or foot is turned in the world, or null to follow the limb.
  reach(up, low, tip, target, pole, end = null, stretch = 0.995) {
    const A = this.bones[up], B = this.bones[low], C = this.bones[tip], l1 = A.P.distanceTo(B.P), l2 = B.P.distanceTo(C.P);
    A.at.copy(A.P).sub(A.parent.P).applyQuaternion(A.parent.W).add(A.parent.at); const S = A.at; _d.copy(target).sub(S); const d = Math.max(Math.abs(l1 - l2) + 0.02, Math.min(_d.length(), (l1 + l2) * stretch)); _d.normalize();
    const ca = (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), h = l1 * Math.sqrt(Math.max(0, 1 - ca * ca)); _k.copy(pole).addScaledVector(_d, -pole.dot(_d)).normalize();
    const knee = B.at.copy(S).addScaledVector(_d, l1 * ca).addScaledVector(_k, h), hand = C.at.copy(S).addScaledVector(_d, d);
    const rest = (this._rest ??= {})[up] ??= (() => { const r = B.P.clone().sub(A.P), l = C.P.clone().sub(B.P), all = C.P.clone().sub(A.P), bend = r.clone().addScaledVector(all, -r.dot(all) / all.lengthSq()).normalize(); return { r, l, bend }; })();
    const face = _k.clone(); A.W.setFromRotationMatrix(this._basis(_m, _d.copy(knee).sub(S), face).multiply(this._basis(_m2, rest.r, rest.bend).transpose())); B.W.setFromRotationMatrix(this._basis(_m, _d.copy(hand).sub(knee), face).multiply(this._basis(_m2, rest.l, rest.bend).transpose()));
    if (end) C.W.copy(end); else C.W.copy(B.W).multiply(C.D);
  }
  apply() { for (const b of this.order) { const p = b.parent; if (p) _q.copy(p.W).multiply(p.Q).invert(); else _q.copy(b.Pp).invert(); b.bone.quaternion.copy(_q.multiply(_q2.copy(b.W).multiply(b.Q))); if (b === this.root) b.bone.position.copy(_d.copy(b.at)).applyQuaternion(_q2.copy(b.Pp).invert()); } }
}
