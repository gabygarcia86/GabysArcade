// Clouds with real depth. A layer of 3D noise is searched along each line of sight, and from every place
// in it a few steps go toward the sun to find out how much light arrives there. That is far too much work
// for every frame, so the whole sky is drawn as one panorama, one slice per frame, and the finished
// panoramas fade into each other. The clouds are kilometers away, so nobody sees that they are a picture.
// High and Ultra only. The other presets keep the painted clouds in Environment.js.
import * as THREE from 'three';

const N = 64; // points along each side of the noise block
const VERT = 'varying vec2 vUv; void main(){ vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const NOISE = `varying vec2 vUv; uniform float uZ;
  vec3 h33(vec3 p){ p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
  float grad(vec3 p, float n){ vec3 i = floor(p), f = fract(p), u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0); float r = 0.0;
    for (int k = 0; k < 8; k++) { vec3 o = vec3(float(k & 1), float((k >> 1) & 1), float(k >> 2)), g = h33(mod(i + o, n) + 7.0) * 2.0 - 1.0, w = mix(1.0 - u, u, o); r += dot(g, f - o) * w.x * w.y * w.z; } return r; }
  float cell(vec3 p, float n){ vec3 i = floor(p), f = fract(p); float m = 1.0; for (int x = -1; x < 2; x++) for (int y = -1; y < 2; y++) for (int z = -1; z < 2; z++) { vec3 o = vec3(x, y, z), q = o + h33(mod(i + o, n) + 3.0) - f; m = min(m, dot(q, q)); } return 1.0 - sqrt(m); }
  void main(){ vec3 p = vec3(vUv, uZ); float b = 0.0, a = 0.6, f = 4.0; for (int i = 0; i < 4; i++) { b += a * grad(p * f, f); a *= 0.5; f *= 2.0; }
    float w1 = cell(p * 5.0, 5.0), w2 = cell(p * 10.0, 10.0), w3 = cell(p * 20.0, 20.0), w = w1 * 0.6 + w2 * 0.27 + w3 * 0.13, base = clamp((b * 0.9 + 0.5), 0.0, 1.0);
    gl_FragColor = vec4(clamp(mix(base, 1.0, w * 0.5) - (1.0 - w) * 0.32, 0.0, 1.0), w, w2 * 0.6 + w3 * 0.4, base); }`;
// red: sunlight that gets there, green: light from the sky, blue: how far away, alpha: how solid
const MARCH = `precision highp sampler3D; varying vec2 vUv; uniform sampler3D tNoise; uniform vec3 uSun; uniform vec2 uDrift; uniform float uCover, uStorm;
  const float LOW = 1150.0, HIGH = 2750.0, R = 900e3;
  float dens(vec3 p, float h, bool fine){
    vec3 q = vec3(p.xz + uDrift, p.y * 1.5).xzy; float big = texture(tNoise, vec3(q.x, 0.13, q.z) / 21000.0).a, mid = texture(tNoise, vec3(q.x, 0.61, q.z) / 8200.0).a;
    float cov = clamp((big * 0.6 + mid * 0.4 - mix(0.655, 0.34, uCover)) * 6.5, 0.0, 1.0); if (cov < 0.02) return 0.0;
    float top = 0.35 + 0.65 * cov, prof = smoothstep(0.0, 0.10, h) * smoothstep(top, top * 0.45, h);
    float d = clamp((texture(tNoise, q / 3400.0).r - 0.20) * 2.1, 0.0, 1.0) * prof; d = d - (1.0 - cov) * 0.60 - 0.16; if (d <= 0.0) return 0.0;
    if (fine) d -= clamp(1.15 - texture(tNoise, q / 900.0 + 0.3).g * 1.5, 0.0, 1.0) * 0.36 * (1.0 - d); return max(d, 0.0) * 0.9; }
  void main(){
    float a = vUv.x * 6.2831853, y = max(vUv.y * vUv.y, 0.0006), c = sqrt(1.0 - y * y); vec3 d = vec3(sin(a) * c, y, -cos(a) * c);
    float b = R * y, t0 = sqrt(b * b + 2.0 * R * LOW + LOW * LOW) - b, t1 = sqrt(b * b + 2.0 * R * HIGH + HIGH * HIGH) - b; t1 = min(t1, t0 + 14000.0);
    if (t0 > 60000.0) { gl_FragColor = vec4(0.0); return; }
    float dt = (t1 - t0) / float(STEPS), t = t0 + dt * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))), T = 1.0; vec2 L = vec2(0.0); float far = 0.0, sum = 0.0;
    for (int i = 0; i < STEPS; i++) {
      vec3 p = d * t; float alt = p.y + t * t * c * c / (2.0 * R), h = (alt - LOW) / (HIGH - LOW); p.y = alt; float n = dens(p, h, true);
      if (n > 0.002) {
        float od = 0.0; for (int j = 0; j < 5; j++) { float s = 55.0 * exp2(float(j)); vec3 q = p + uSun * s; od += dens(q, (q.y - LOW) / (HIGH - LOW), j < 2) * s * 0.75; }
        float e = n * 0.011, sun = max(exp(-od * 0.011), exp(-od * 0.0022) * 0.42) * (1.0 - 0.55 * exp(-n * 9.0)), k = 1.0 - exp(-e * dt);
        L += T * k * vec2(sun, 0.42 + 0.58 * smoothstep(0.0, 0.9, h)); far += T * k * t; sum += T * k; T *= 1.0 - k; if (T < 0.02) break;
      } t += dt;
    }
    float al = 1.0 - T; gl_FragColor = vec4(L, sum > 0.0 ? far / sum / 40000.0 : 0.0, al * smoothstep(0.004, 0.03, y)); if (al > 0.0) gl_FragColor.rg /= max(al, 1e-3);
  }`;

export class Clouds {
  constructor() {
    this.on = false; this.mix = 1; this.tile = 0; this.maps = null; this.drift = 0;
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)); this.quad = new THREE.Mesh(g, null); this.quad.frustumCulled = false; this.scene = new THREE.Scene(); this.scene.add(this.quad); this.cam = new THREE.Camera();
  }
  // level: off, high or ultra
  configure(level) {
    if (level === this.level) return; this.dispose(); this.level = level; this.on = level !== 'off'; if (!this.on) return;
    const [w, h, steps, tiles] = level === 'ultra' ? [2560, 512, 56, 40] : [1792, 384, 40, 48]; this.w = w; this.h = h; this.tiles = tiles;
    this.maps = [0, 1, 2].map(() => { const t = new THREE.WebGLRenderTarget(w, h, { type: THREE.UnsignedByteType, depthBuffer: false }); t.texture.wrapS = THREE.RepeatWrapping; return t; });
    this.mat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: MARCH, defines: { STEPS: steps }, uniforms: { tNoise: { value: null }, uSun: { value: new THREE.Vector3(0, 1, 0) }, uDrift: { value: new THREE.Vector2() }, uCover: { value: 0.4 }, uStorm: { value: 0 } }, depthTest: false, depthWrite: false, toneMapped: false });
    this.fresh = true;
  }
  dispose() { this.maps?.forEach((t) => t.dispose()); this.noise?.dispose(); this.mat?.dispose(); this.maps = this.noise = this.mat = null; this.on = false; this.level = null; }
  reset() { const l = this.level; this.dispose(); if (l) this.configure(l); }
  _noise(r) { // the block of noise, made once on the graphics card
    const t = (this.noise = new THREE.WebGL3DRenderTarget(N, N, N, { depthBuffer: false })), x = t.texture; x.wrapS = x.wrapT = x.wrapR = THREE.RepeatWrapping; x.minFilter = x.magFilter = THREE.LinearFilter;
    const m = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: NOISE, uniforms: { uZ: { value: 0 } }, depthTest: false, depthWrite: false, toneMapped: false }); this.quad.material = m;
    for (let i = 0; i < N; i++) { m.uniforms.uZ.value = (i + 0.5) / N; r.setRenderTarget(t, i); r.render(this.scene, this.cam); } m.dispose(); this.mat.uniforms.tNoise.value = x;
  }
  _slice(r, target, from, count) { const w = this.w / this.tiles, a = Math.round(from * w), b = Math.round((from + count) * w); this.quad.material = this.mat; target.scissorTest = true; target.scissor.set(a, 0, b - a, this.h); r.setRenderTarget(target); r.render(this.scene, this.cam); }
  // sun: direction, cover: 0 to 1. Draws one slice, or everything the first time.
  update(r, dt, sun, cover, storm, wind) {
    if (!this.on) return; const was = r.getRenderTarget(), auto = r.autoClear; r.autoClear = false; if (!this.noise) this._noise(r); const u = this.mat.uniforms; this.drift += dt;
    const begin = () => { u.uSun.value.copy(sun); u.uDrift.value.set(wind.x * 5 + 9, wind.z * 3 - 14).multiplyScalar(this.drift); u.uCover.value = cover; u.uStorm.value = storm; };
    if (this.fresh) { this.fresh = false; begin(); for (const m of this.maps) this._slice(r, m, 0, this.tiles); this.tile = 0; this.mix = 1; begin(); }
    else { if (this.tile === 0) begin(); this._slice(r, this.maps[2], this.tile, 1); this.tile++; if (this.tile >= this.tiles) { this.tile = 0; this.maps.push(this.maps.shift()); this.mix = 0; } }
    this.mix = Math.min(1, this.mix + 1 / (this.tiles - 1)); r.autoClear = auto; r.setRenderTarget(was);
  }
  redraw() { this.fresh = true; } // the time of day has jumped
  get a() { return this.maps?.[0].texture || null; }
  get b() { return this.maps?.[1].texture || null; }
}
