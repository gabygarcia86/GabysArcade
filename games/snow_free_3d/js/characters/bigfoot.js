// Bigfoot's body: a run, a roar, a lunge, a tired puff and a victory dance, all moved by code.
import * as THREE from 'three';
import { clamp, damp, lerp, smooth, TAU } from '../core/utils.js';
import { models, texture } from '../core/assets.js';
import { shade } from '../effects/shading.js';
import { Rig } from './rig.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), _v = V(0, 0, 0), _p = V(0, 0, 0), _q = new THREE.Quaternion(), _e = new THREE.Euler();
const FIELDS = ['lean', 'twist', 'crouch', 'jaw', 'arms', 'spread', 'reach', 'headUp', 'bob', 'puff', 'dance', 'brow'];
const POSES = { run: { lean: 0.42, crouch: 0.22, jaw: 0.25, arms: 1, headUp: 0.34 }, roar: { lean: -0.22, crouch: 0.16, jaw: 1, spread: 1, headUp: 0.30 }, windup: { lean: 0.10, crouch: 0.34, jaw: 0.9, reach: 0.5, spread: 0.5, headUp: 0.2 }, lunge: { lean: 0.72, crouch: 0.30, jaw: 1, reach: 1, headUp: 0.55 }, stumble: { lean: 0.95, crouch: 0.55, jaw: 0.4, arms: 0.4, spread: 0.6, headUp: 0.3 }, tired: { lean: 0.78, crouch: 0.42, jaw: 0.55, puff: 1, headUp: 0.35 }, caught: { lean: -0.05, crouch: 0.15, jaw: 0.6, dance: 1, headUp: 0 } };

export class Bigfoot {
  constructor(scene, detail) {
    this.root = new THREE.Group(); scene.add(this.root); this.body = models.bigfoot.scene; this.root.add(this.body); this.rig = new Rig(this.body); this.phase = 0; this.time = 0; this.v = Object.fromEntries(FIELDS.map((k) => [k, 0])); this.step = 0; this.feet = { L: 0, R: 0 }; this.root.visible = false; this.holdAt = V(0, 0, 0);
    const base = { map: texture('bigfoot_color'), roughnessMap: texture('bigfoot_arm'), aoMap: texture('bigfoot_arm'), normalMap: detail ? texture('bigfoot_normal') : null }, rim = { light: '{ float rim = pow(1.0 - max(dot(normalize(vViewPosition), normal), 0.0), 2.6); outgoingLight += (diffuseColor.rgb * 1.6 + 0.02) * uFogColor * rim * 0.8; }' }, S = (o) => new THREE.MeshStandardMaterial(o);
    this.seen = new THREE.Vector4(-1000, -999, 1e6, 1e6 + 1); const lod = this.seen, M = { fur: shade(S({ ...base, roughness: 1, color: 0xffe2c8 }), { lod, still: true, id: 'fur', thin: 0.3, ...rim }), tuft: shade(S({ map: texture('bigfoot_fur'), vertexColors: true, alphaTest: 0.34, side: THREE.DoubleSide, roughness: 0.95, color: 0xffe0c4 }), { lod, still: true, id: 'tuft', thin: 0.75, noFlip: true, ...rim }), eye: shade(S({ color: 0xffc23a, emissive: 0xff9a10, emissiveIntensity: 0.55, roughness: 0.12 }), { lod, still: true, id: 'eye' }), pupil: shade(S({ color: 0x080504, roughness: 0.08 }), { lod, still: true, id: 'pup' }), tooth: shade(S({ color: 0xf4ead0, roughness: 0.32 }), { lod, still: true, id: 'too' }), mouth: shade(S({ color: 0x6d1420, roughness: 0.4 }), { lod, still: true, id: 'mou' }) };
    this.body.traverse((o) => { if (o.isMesh && M[o.material.name]) o.material = M[o.material.name]; });
  }
  // at: place in the world, normal: of the snow, c: the Chaser
  // ground(x, z): height of the snow in the scene. His feet are placed on it one by one, whatever its shape (inverse kinematics).
  update(dt, c, at, ground, slope) {
    this.time += dt; const t = this.time, st = c.state === 'chase' ? 'run' : c.state, T = POSES[st] || POSES.run, v = this.v, R = this.rig, moving = clamp(c.v / 9, 0, 1); for (const k of FIELDS) v[k] = damp(v[k], T[k] || 0, k === 'jaw' ? 10 : 7, dt); if (st === 'run') v.jaw = 0.25 + 0.2 * Math.sin(t * 5); if (st === 'roar') v.jaw = 0.75 + 0.25 * Math.sin(t * 24);
    const rate = clamp(0.8 + c.v * 0.055, 0.8, 2.5), was = this.phase; this.phase += dt * rate * moving; const p = this.phase * TAU, run = moving * (1 - v.dance), stride = lerp(0.35, 1.05, clamp(c.v / 28, 0, 1)); this.step = 0; if (moving > 0.3 && Math.floor(was * 2) !== Math.floor(this.phase * 2)) this.step = 1; // a foot comes down
    const dance = v.dance, beat = t * 8.2, hop = Math.abs(Math.sin(beat / 2)) * 0.16 * dance, bob = run * (0.12 * Math.sin(p * 2 + 0.6)) + hop + v.puff * Math.sin(t * 6) * 0.03;
    R.move.set(dance * Math.sin(beat / 2) * 0.14, -v.crouch * 0.62 + bob + Math.min(0, this.feet.L, this.feet.R) * 0.85, -v.lean * 0.16); const sw = Math.sin(p) * run;
    R.turn('hips', v.lean * 0.42, sw * 0.22 + dance * Math.sin(beat / 2) * 0.35, sw * 0.06); R.turn('spine', v.lean * 0.34 + v.puff * Math.sin(t * 6) * 0.05, -sw * 0.20, -sw * 0.05); R.turn('chest', v.lean * 0.28 - v.spread * 0.14, -sw * 0.32 - dance * Math.sin(beat / 2) * 0.3, dance * Math.cos(beat / 2) * 0.12); R.turn('neck', -v.headUp * 0.8, sw * 0.2, 0); R.turn('head', -v.headUp * 0.7 - (st === 'roar' ? 0.12 : 0) + v.puff * 0.1, sw * 0.2 + (c.look || 0), dance * Math.sin(beat / 2) * 0.22 + (st === 'roar' ? Math.sin(t * 21) * 0.03 : 0)); R.turn('jaw', v.jaw * 0.52, 0, 0); R.turn('clavL', 0, 0, v.spread * 0.22 + dance * 0.2); R.turn('clavR', 0, 0, -v.spread * 0.22 - dance * 0.2); R.turn('handL', 0.2 + v.reach * -0.5, 0, 0); R.turn('handR', 0.2 + v.reach * -0.5, 0, 0); R.solve();
    const ch = R.bones.chest; for (const h of 'LR') { const k = h === 'L' ? 1 : -1, a = Math.sin(p + (k > 0 ? Math.PI : 0)) * v.arms * run; _v.set(k * 0.72, -0.62 + a * 0.10, 0.30 + a * 0.78); _v.lerp(_p.set(k * 1.22, 0.86 + Math.sin(t * 20 + k) * 0.03, 0.22), v.spread * (1 - v.reach)); _v.lerp(_p.set(k * 0.36, 0.45, 1.25), v.reach); _v.lerp(_p.set(k * 0.36, -1.02, 0.42), v.puff); _v.lerp(_p.set(k * (0.62 + 0.1 * Math.sin(beat)), 0.98 + 0.16 * Math.sin(beat / 2 + (k > 0 ? 0 : Math.PI)), 0.28), dance); _v.applyQuaternion(ch.W).add(ch.at); if (v.puff > 0.5) _v.y = Math.max(_v.y, 0.75); R.reach(`arm${h}`, `fore${h}`, `hand${h}`, _v, _p.set(k * 0.9, -0.35, -0.8).applyQuaternion(ch.W)); }
    this.root.position.copy(at); this.root.rotation.set(st !== 'roar' && st !== 'caught' ? slope * 0.75 : 0, st === 'roar' ? c.face : Math.PI - c.face, 0, 'YXZ'); this.root.scale.setScalar(1.12); this.root.updateMatrix();
    for (const h of 'LR') { const k = h === 'L' ? 1 : -1, q = (this.phase + (k > 0 ? 0 : 0.5)) % 1, on = 0.42; let z, y; if (q < on) { z = lerp(stride, -stride * 1.05, q / on); y = 0; } else { const w = (q - on) / (1 - on); z = lerp(-stride * 1.05, stride, smooth(0, 1, w)); y = Math.sin(w * Math.PI) * lerp(0.35, 0.72, clamp(c.v / 25, 0, 1)); } const kick = dance * Math.max(0, Math.sin(beat / 2 + (k > 0 ? 0 : Math.PI))) * 0.34; _v.set(k * lerp(0.36, 0.24, run), 0.17 + y * run + kick, z * run - 0.03 + kick * 0.7 + (1 - run) * (k * 0.05)); if (ground) { _p.set(_v.x, 0, _v.z).applyMatrix4(this.root.matrix); this.feet[h] = damp(this.feet[h], clamp((ground(_p.x, _p.z) - _p.y) / 1.12, -0.55, 0.55), 16, dt); _v.y += this.feet[h]; } _q.setFromEuler(_e.set(q >= on ? 0.75 * Math.sin((q - on) / (1 - on) * Math.PI) * run : 0, k * 0.12, 0)); R.reach(`thigh${h}`, `shin${h}`, `foot${h}`, _v, _p.set(k * 0.18, 0, 1), _q); }
    R.apply();
  }
  // Thins him out while he stands between the camera and the rider, so the way ahead stays visible. how: 0 to 1
  clear(how) { this.seen.y = 1000 / lerp(1.001, 0.55, how) - 1000 + how * 20; }
  // Between his raised hands, where the caught rider dangles
  between(out) { const a = this.rig.bones.handL.at, b = this.rig.bones.handR.at; return out.copy(a).add(b).multiplyScalar(0.5).applyMatrix4(this.root.matrixWorld); }
}
