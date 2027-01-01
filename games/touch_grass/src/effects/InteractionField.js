// Grass remembers what touched it. A small map around the player holds, for every place, which way the blades
// are pushed (red, green), how flat they lie (blue) and how much they glow (alpha). Feet, hands and the rolling
// body press into it, and everything in it slowly recovers. It moves with the player in whole pixels.
import * as THREE from 'three';
import { G } from './shading.js';

const MAX = 10;
const FRAG = `precision highp float; uniform sampler2D tOld; uniform vec4 uMid; uniform ivec2 uMove; uniform vec4 uA[${MAX}], uB[${MAX}]; uniform int uCount; uniform float uDt; uniform int uSize;
  void main(){
    ivec2 at = ivec2(gl_FragCoord.xy), old = at + uMove; vec4 v = vec4(0.0);
    if (all(greaterThanEqual(old, ivec2(0))) && all(lessThan(old, ivec2(uSize)))) v = texelFetch(tOld, old, 0);
    // upright again after a few seconds: quickly at first, then slower, and never all at the same time
    float r = fract(sin(dot(floor((vec2(at) + uMid.zw) / 3.0), vec2(12.98, 78.23))) * 43758.5), back = uDt * (0.10 + 0.22 * r);
    v.b = max(0.0, v.b - back * (0.35 + v.b)); v.rg *= exp(-uDt * (0.45 + r * 0.5) * (1.15 - 0.8 * v.b)); v.a *= exp(-uDt * 1.1);
    vec2 p = uMid.xy + (gl_FragCoord.xy / float(uSize) - 0.5) * WIDTH;
    for (int i = 0; i < uCount; i++) { // x, z, radius, how hard. Then: the way it moves, flatness, glow
      vec2 d = p - uA[i].xy; float L = length(d), k = smoothstep(uA[i].z, uA[i].z * 0.45, L); if (k <= 0.0) continue; k *= uA[i].w;
      vec2 push = d / max(L, 0.01) * 0.85 + uB[i].xy; float n = length(push); push = push / max(n, 1.0);
      v.rg = mix(v.rg, push, k * clamp(uDt * 22.0, 0.0, 1.0)); v.b = max(v.b, k * uB[i].z); v.a = max(v.a, k * uB[i].w);
    }
    gl_FragColor = v;
  }`;

export class InteractionField {
  constructor(renderer) {
    this.renderer = renderer;
    this.width = 24;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    this.scene = new THREE.Scene();
    this.cam = new THREE.Camera();
    this.a = Array.from({ length: MAX }, () => new THREE.Vector4());
    this.b = Array.from({ length: MAX }, () => new THREE.Vector4());
    this.count = 0;
    this.mat = new THREE.ShaderMaterial({ vertexShader: 'void main(){ gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: FRAG, defines: { WIDTH: this.width.toFixed(1) }, depthTest: false, depthWrite: false, blending: THREE.NoBlending, toneMapped: false,
      uniforms: { tOld: { value: null }, uMid: { value: new THREE.Vector4() }, uMove: { value: new THREE.Vector2() }, uA: { value: this.a }, uB: { value: this.b }, uCount: { value: 0 }, uDt: { value: 0 }, uSize: { value: 512 } } });
    this.quad = new THREE.Mesh(g, this.mat);
    this.quad.frustumCulled = false;
    this.scene.add(this.quad);
    this.mid = new THREE.Vector2(1e9, 0);
  }
  configure(size) {
    if (size === this.size) return;
    this.size = size;
    this.maps?.forEach((m) => m.dispose());
    this.maps = [0, 1].map(() => new THREE.WebGLRenderTarget(size, size, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }));
    this.mat.uniforms.uSize.value = size;
    this.clear();
  }
  clear() { this.mid.x = 1e9; }
  // Presses into the grass for this frame. dx, dz: the way it moves, flat: 0 to 1, glow: 0 to 1
  press(x, z, radius, force, dx = 0, dz = 0, flat = 0.8, glow = 0) {
    if (this.count >= MAX) return;
    this.a[this.count].set(x, z, radius, force);
    this.b[this.count++].set(dx, dz, flat, glow);
  }
  // x, z: the player in the scene
  update(dt, x, z) {
    const u = this.mat.uniforms, texel = this.width / this.size, r = this.renderer, was = r.getRenderTarget(), nx = Math.round(x / texel), nz = Math.round(z / texel);
    u.uMove.value.set(THREE.MathUtils.clamp(nx - this.mid.x, -9999, 9999), THREE.MathUtils.clamp(nz - this.mid.y, -9999, 9999));
    this.mid.set(nx, nz);
    u.uMid.value.set(nx * texel, nz * texel, nx, nz);
    u.uDt.value = Math.min(dt, 0.05);
    u.uCount.value = this.count;
    u.tOld.value = this.maps[0].texture;
    r.setRenderTarget(this.maps[1]);
    r.render(this.scene, this.cam);
    r.setRenderTarget(was);
    this.maps.reverse();
    this.count = 0;
    G.tTouch.value = this.maps[0].texture;
    G.uTouch.value.set(nx * texel, nz * texel, this.width, 1);
  }
  shift(dx, dz) { const t = this.width / this.size; if (this.mid.x < 1e8) { this.mid.x += Math.round(dx / t); this.mid.y += Math.round(dz / t); } }
}
