// How sunlight turns into sky color: light bouncing off air (blue) and haze (white around the sun),
// added up along each line of sight. The result is a small picture of the sky, drawn again only when the
// sun moves. sky.js puts it on the dome and blends it with the painted colors of each mood.
import * as THREE from 'three';

const FRAG = `varying vec2 vUv; uniform float uEl, uHaze;
  const float R0 = 6360e3, R1 = 6420e3, PI = 3.14159265; const vec3 BR = vec3(5.8, 13.5, 33.1) * 1e-6, BO = vec3(0.65, 1.88, 0.085) * 1e-6;
  float hit(vec3 p, vec3 d, float r){ float b = dot(p, d), c = dot(p, p) - r * r, h = b * b - c; return h < 0.0 ? -1.0 : -b + sqrt(h); }
  void main(){
    float az = vUv.x * PI, y = vUv.y * vUv.y * 0.999 + 0.001; float c = sqrt(1.0 - y * y); vec3 d = vec3(sin(az) * c, y, cos(az) * c), S = vec3(0.0, sin(uEl), cos(uEl)), o = vec3(0.0, R0 + 2600.0, 0.0);
    float bm = 21e-6 * uHaze, mu = dot(d, S), len = hit(o, d, R1), st = len / 20.0; vec2 dep = vec2(0.0); vec3 sr = vec3(0.0), sm = vec3(0.0); float od = 0.0, t0 = 0.0;
    for (int i = 0; i < 20; i++) {
      float f = (float(i) + 1.0) / 20.0, t1 = len * f * f, dt = t1 - t0; vec3 p = o + d * (t0 + t1) * 0.5; t0 = t1; float h = length(p) - R0; vec2 q = exp(-h / vec2(8000.0, 1200.0)) * dt; dep += q; od += max(0.0, 1.0 - abs(h - 25000.0) / 15000.0) * dt;
      float l2 = hit(p, S, R1) / 8.0; vec2 dl = vec2(0.0); float ol = 0.0; for (int j = 0; j < 8; j++) { float g = max(length(p + S * (float(j) + 0.5) * l2) - R0, -200.0); dl += exp(-g / vec2(8000.0, 1200.0)) * l2; ol += max(0.0, 1.0 - abs(g - 25000.0) / 15000.0) * l2; }
      vec3 a = exp(-(BR * (dep.x + dl.x) + bm * 1.1 * (dep.y + dl.y) + BO * (od + ol))); sr += a * q.x; sm += a * q.y;
    }
    float g = 0.76, pr = 3.0 / (16.0 * PI) * (1.0 + mu * mu), pm = 3.0 / (8.0 * PI) * (1.0 - g * g) * (1.0 + mu * mu) / ((2.0 + g * g) * pow(1.0 + g * g - 2.0 * g * min(mu, 0.985), 1.5));
    vec3 more = sr * BR * 0.055; // a little for light that bounces more than once
    gl_FragColor = vec4((sr * BR * pr + sm * bm * pm + more) * 20.0, 1.0);
  }`;

export class Atmosphere {
  constructor() {
    this.target = new THREE.WebGLRenderTarget(96, 64, { type: THREE.HalfFloatType, depthBuffer: false }); this.target.texture.wrapS = THREE.MirroredRepeatWrapping; this.key = '';
    this.mat = new THREE.ShaderMaterial({ vertexShader: 'varying vec2 vUv; void main(){ vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: FRAG, uniforms: { uEl: { value: 0.4 }, uHaze: { value: 1 } }, depthTest: false, depthWrite: false, toneMapped: false });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)); const m = new THREE.Mesh(g, this.mat); m.frustumCulled = false; this.scene = new THREE.Scene(); this.scene.add(m); this.cam = new THREE.Camera();
  }
  get texture() { return this.target.texture; }
  reset() { this.key = ''; } // after the graphics card lost everything
  // el: height of the sun in radians, haze: 1 is clear mountain air
  update(renderer, el, haze) {
    const key = `${el.toFixed(3)}|${haze.toFixed(1)}`; if (key === this.key) return; this.key = key; this.mat.uniforms.uEl.value = el; this.mat.uniforms.uHaze.value = haze;
    const was = renderer.getRenderTarget(); renderer.setRenderTarget(this.target); renderer.render(this.scene, this.cam); renderer.setRenderTarget(was);
  }
}
// Reads the picture for a direction d. uSunDir is the direction to the sun.
export const SCATTER = `uniform sampler2D tAir;
  vec3 air(vec3 d){ vec2 a = normalize(d.xz + 1e-5), s = normalize(uSunDir.xz); return texture2D(tAir, vec2(acos(clamp(dot(a, s), -1.0, 1.0)) / 3.14159265, sqrt(clamp(d.y, 0.0, 1.0)))).rgb; }`;
