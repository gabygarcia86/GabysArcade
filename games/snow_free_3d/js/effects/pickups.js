// Tokens: turning gold stars and ice crystals with a soft glow around them.
import * as THREE from 'three';
import { models } from '../core/assets.js';
import { G, shade } from './shading.js';
import { SECTION } from '../generation/course.js';

const MAX = 90, _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3();
export class Pickups {
  constructor(scene) {
    const P = models.props.parts, gold = shade(new THREE.MeshStandardMaterial({ color: 0xffc02e, metalness: 1, roughness: 0.22, emissive: 0xff9a10, emissiveIntensity: 0.55, vertexColors: true }), { still: true, id: 'gold' }), gem = shade(new THREE.MeshPhysicalMaterial({ color: 0x7fe6ff, metalness: 0.1, roughness: 0.05, emissive: 0x1fb8ff, emissiveIntensity: 0.9, clearcoat: 1, vertexColors: true }), { still: true, id: 'gem', thin: 1.2 });
    this.star = new THREE.InstancedMesh(P.token_star.gold, gold, MAX); this.flake = new THREE.InstancedMesh(P.token_flake.gem, gem, MAX);
    const glow = new THREE.ShaderMaterial({ uniforms: { uTime: G.uTime, uPlain: G.uPlain }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, premultipliedAlpha: true, vertexShader: 'varying vec2 vP; varying float vK; void main(){ vP = position.xy * 2.0; vK = instanceMatrix[0].x; vec4 mv = viewMatrix * vec4(instanceMatrix[3].xyz, 1.0); mv.xy += position.xy * 2.3; mv.z += 0.3; gl_Position = projectionMatrix * mv; }', fragmentShader: 'varying vec2 vP; varying float vK; uniform float uTime, uPlain; void main(){ float d = length(vP), a = atan(vP.y, vP.x), r = pow(max(1.0 - d, 0.0), 2.4) * 0.5 + pow(max(1.0 - d, 0.0), 3.0) * pow(abs(cos(a * 2.0 + uTime * 0.7)), 24.0) * 0.7; gl_FragColor = vec4(mix(vec3(0.35, 0.8, 1.0), vec3(1.0, 0.66, 0.18), vK) * r * mix(1.0, 0.16, uPlain), 0.0);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n }' });
    this.glow = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), glow, MAX * 2); this.glow.renderOrder = 5; for (const m of [this.star, this.flake, this.glow]) { m.frustumCulled = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(m); } this.star.castShadow = this.flake.castShadow = true;
  }
  update(course, o, s, time, far = 170) {
    let a = 0, b = 0, g = 0; const i = Math.floor(s / SECTION); if (course) for (let j = Math.max(0, i - 1); j <= i + Math.ceil(far / SECTION); j++) for (const t of course.section(j).tokens) {
      if (t.gone || t.s < s - 14 || t.s > s + far) continue; const star = t.kind === 'star'; if ((star ? a : b) >= MAX) continue; const k = Math.min(1, (s + far - t.s) / 25) * (t.pull ? 0.7 : 1);
      _e.set(0, time * 2.6 + t.s * 0.22, 0); _p.set(t.x, t.y - o.y + Math.sin(time * 2.4 + t.s * 0.4) * 0.09, -(t.s - o.s)); _m.compose(_p, _q.setFromEuler(_e), _s.setScalar(k * 1.35)); if (star) this.star.setMatrixAt(a++, _m); else this.flake.setMatrixAt(b++, _m); _m.identity(); _m.elements[0] = star ? 1 : 0; _m.setPosition(_p); this.glow.setMatrixAt(g++, _m);
    }
    this.star.count = a; this.flake.count = b; this.glow.count = g; for (const m of [this.star, this.flake, this.glow]) { m.visible = m.count > 0; m.instanceMatrix.needsUpdate = true; }
  }
}
