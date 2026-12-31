// The sea of clouds that fills the valley: a ring around the camera with billows on it, lit by the sun.
// The mountain rides down into it, and the peaks on the horizon stand behind it.
import * as THREE from 'three';
import { G, FOG } from '../effects/shading.js';

const BILLOW = `uniform float uTime, uBase; float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
  float billow(vec2 p, int oct){ p += uTime * vec2(2.2, 0.9); float a = 0.55, s = 0.0; vec2 q = p / 210.0; for (int i = 0; i < oct; i++) { float v = vn(q); s += a * (1.0 - abs(v * 2.0 - 1.0)) * 0.6 + a * v * 0.4; q = mat2(1.7, 1.2, -1.2, 1.7) * q + 5.3; a *= 0.48; } return s; }`;

export class CloudSea {
  constructor(scene, sky) {
    const A = 112, R = 44, pos = [], idx = []; for (let r = 0; r <= R; r++) { const d = 170 * (3400 / 170) ** (r / R); for (let a = 0; a <= A; a++) { const t = a / A * Math.PI * 2; pos.push(Math.sin(t) * d, 0, -Math.cos(t) * d); } }
    for (let r = 0; r < R; r++) for (let a = 0; a < A; a++) { const i = r * (A + 1) + a, j = i + A + 1; idx.push(i, i + 1, j, i + 1, j + 1, j); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
    this.mat = new THREE.ShaderMaterial({ uniforms: { ...G, ...sky }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: `varying vec3 vW; varying float vB; ${BILLOW} void main(){ vec3 w = (modelMatrix * vec4(position, 1.0)).xyz; float b = billow(vec2(w.x, w.z + uBase), 3); w.y += (b - 0.55) * 74.0; vW = w; vB = b; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0); }`,
      fragmentShader: `varying vec3 vW; varying float vB; uniform vec3 uSunC, uSkyC, uMid; uniform float uStorm; ${FOG} ${BILLOW}
        void main(){ vec3 d = vW - cameraPosition; float L = length(d); d /= L; vec2 p = vec2(vW.x, vW.z + uBase); float e = 5.0 + L * 0.006, b = billow(p, 5); vec3 n = normalize(vec3(b - billow(p + vec2(e, 0.0), 5), e / 62.0, b - billow(p + vec2(0.0, e), 5)));
          float sd = max(dot(d, uSunDir), 0.0), lit = clamp(dot(n, uSunDir) * 0.75 + 0.35, 0.0, 1.0), deep = smoothstep(0.25, 0.75, b); vec3 hor = mix(uFogColor, uFogSun, pow(sd, 5.0));
          vec3 c = uSunC * (lit * (0.30 + 0.42 * deep) + pow(sd, 7.0) * 0.35 * (1.0 - lit * 0.5)) + mix(uMid, uFogColor, 0.55) * (0.34 + 0.34 * deep); c = mix(c, hor, clamp(1.0 - exp(-pow(L / 2300.0, 1.5)) + uStorm * 0.7, 0.0, 1.0));
          float a = smoothstep(190.0, 560.0, L) * smoothstep(0.16, 0.50, b + smoothstep(300.0, 1100.0, L) * 0.5) * smoothstep(3400.0, 2700.0, L); gl_FragColor = vec4(c, a);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }` });
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = -5; this.mesh.visible = false; scene.add(this.mesh);
  }
  follow(cam, level) { this.mesh.position.set(cam.position.x, level, cam.position.z); }
}
