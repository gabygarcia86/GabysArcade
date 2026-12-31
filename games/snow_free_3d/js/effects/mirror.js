// Reflections on ice. The world is drawn a second time as seen from below the ice, at half the size, and
// the snow's shader mixes it in where there's ice (see terrain.js). It only runs while ice is near.
import * as THREE from 'three';
import { G } from './shading.js';

// state: 0 without a reflection, 1 with one, 2 while the reflection itself is being drawn. Second number: how much of it shows
export const MIRROR = { tMirror: { value: null }, uMirror: { value: new THREE.Vector2(0, 0) }, uMirrorM: { value: new THREE.Matrix4() }, uPlane: { value: new THREE.Vector4(0, 1, 0, 0) } };
const BIAS = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1), AHEAD = [-6, 10, 28, 50, 75, 105, 140];
const _n = new THREE.Vector3(), _p = new THREE.Vector3(), _v = new THREE.Vector3(), _l = new THREE.Vector3(), _pl = new THREE.Plane(), _c = new THREE.Vector4(), _q = new THREE.Vector4(), _m = new THREE.Matrix4();

export class Mirror {
  constructor(renderer, scene) { this.renderer = renderer; this.scene = scene; this.cam = new THREE.PerspectiveCamera(); this.on = false; this.show = 0; this.target = null; this.grade = 0.2; }
  configure(on) { this.on = on; if (!on) { this.target?.dispose(); this.target = null; this.show = 0; MIRROR.tMirror.value = null; MIRROR.uMirror.value.set(0, 0); } }

  // hidden: what doesn't need a reflection. y0: height of the view's zero point
  render(dt, camera, course, s, origin, sun, hidden) {
    if (!this.on) return; const near = s > -900 && AHEAD.some((d) => course.iceAt(course.center(s + d), s + d) > 0.15); this.show = THREE.MathUtils.clamp(this.show + (near ? dt * 1.6 : -dt * 1.6), 0, 1); const state = MIRROR.uMirror.value; if (!this.show) { state.set(0, 0); return; } if (sun.castShadow && !sun.shadow.map) return;
    const r = this.renderer, size = r.getDrawingBufferSize(_size), w = Math.ceil(size.x / 2), h = Math.ceil(size.y / 2);
    if (!this.target) this.target = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); else if (this.target.width !== w || this.target.height !== h) this.target.setSize(w, h);
    // The ice as one flat plane that follows the slope
    const h0 = course.height(course.center(s - 8), s - 8), h1 = course.height(course.center(s + 45), s + 45), grade = (h0 - h1) / 53; this.grade += (grade - this.grade) * Math.min(1, dt * 3); _n.set(0, 1, -this.grade).normalize(); const y = (course.height(course.center(s + 6), s + 6) + course.height(course.center(s + 18), s + 18)) / 2 - origin.y; _p.set(0, y, -(s + 12 - origin.s)); _pl.setFromNormalAndCoplanarPoint(_n, _p); MIRROR.uPlane.value.set(_n.x, _n.y, _n.z, _pl.constant);
    // The camera on the other side of the plane
    const c = this.cam, up = camera.up, d = _pl.distanceToPoint(camera.position); if (d < 0.05) { state.set(0, 0); return; }
    c.position.copy(camera.position).addScaledVector(_n, -2 * d); camera.getWorldDirection(_v); _l.copy(camera.position).add(_v); _l.addScaledVector(_n, -2 * _pl.distanceToPoint(_l)); c.up.copy(up).reflect(_n); c.lookAt(_l); c.near = camera.near; c.far = camera.far; c.updateMatrixWorld(); c.projectionMatrix.copy(camera.projectionMatrix);
    MIRROR.uMirrorM.value.copy(BIAS).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
    // Cut off everything below the ice: the near side of the view is tilted until it lies in the plane
    _pl.applyMatrix4(c.matrixWorldInverse); _c.set(_pl.normal.x, _pl.normal.y, _pl.normal.z, _pl.constant + 0.05); const e = c.projectionMatrix.elements; _q.set((Math.sign(_c.x) + e[8]) / e[0], (Math.sign(_c.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); _c.multiplyScalar(2 / _c.dot(_q)); e[2] = _c.x; e[6] = _c.y; e[10] = _c.z + 1; e[14] = _c.w; c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
    hidden = hidden.filter(Boolean); const was = hidden.map((o) => o.visible), auto = r.shadowMap.autoUpdate; hidden.forEach((o) => { o.visible = false; }); MIRROR.tMirror.value = null; state.set(2, 0); r.shadowMap.autoUpdate = false; r.getClearColor(_was); r.setClearColor(G.uFogColor.value); /* beyond the edge of the ice there is only haze */ r.setRenderTarget(this.target); r.clear(); r.render(this.scene, c); r.setRenderTarget(null); r.setClearColor(_was); r.shadowMap.autoUpdate = auto; hidden.forEach((o, i) => { o.visible = was[i]; });
    MIRROR.tMirror.value = this.target.texture; state.set(1, this.show * this.show * (3 - 2 * this.show));
  }
}
const _size = new THREE.Vector2(), _was = new THREE.Color();
