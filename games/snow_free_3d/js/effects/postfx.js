// The finishing chain, on one full-screen triangle:
//   scene (with depth) -> ambient occlusion -> god rays -> bloom -> depth of field -> speed blur ->
//   tone mapping, color grade, vignette and grain.
// This is used instead of three.js' EffectComposer because it does the same work in fewer passes.
// Every step has its own switch and costs nothing while it's off. With post-processing off, the
// renderer draws straight to the screen.
import * as THREE from 'three';

const VERT = 'varying vec2 vUv; void main(){ vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const DEPTH = `
  uniform sampler2D tDepth; uniform vec2 uNearFar; uniform vec4 uProj;
  float viewZ(vec2 uv){ float z = texture2D(tDepth, uv).x; return uNearFar.x * uNearFar.y / ((uNearFar.y - uNearFar.x) * z - uNearFar.y); }
  vec3 viewPos(vec2 uv){ float z = viewZ(uv); return vec3((uv * 2.0 - 1.0) * uProj.xy * -z, z); }`;

const AO_FRAG = `varying vec2 vUv; uniform vec2 uTexel; uniform float uScale; ${DEPTH}
  float ign(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
  void main(){
    vec3 P = viewPos(vUv);
    if (P.z < -70.0) { gl_FragColor = vec4(1.0, -P.z / 100.0, 0.0, 1.0); return; }
    vec3 r = viewPos(vUv + vec2(uTexel.x, 0.0)) - P, l = P - viewPos(vUv - vec2(uTexel.x, 0.0));
    vec3 u = viewPos(vUv + vec2(0.0, uTexel.y)) - P, d = P - viewPos(vUv - vec2(0.0, uTexel.y));
    vec3 N = normalize(cross(abs(r.z) < abs(l.z) ? r : l, abs(u.z) < abs(d.z) ? u : d));
    float R = 0.9, rad = min(R * uScale / -P.z, 0.16), phi = ign(gl_FragCoord.xy) * 6.283, occ = 0.0;
    for (int i = 0; i < SAMPLES; i++) {
      float t = (float(i) + 0.5) / float(SAMPLES), a = float(i) * 2.4 + phi;
      vec3 v = viewPos(vUv + vec2(cos(a), sin(a) * uProj.y / uProj.x * (uProj.x / uProj.y) * uTexel.y / uTexel.x) * rad * t) - P;
      float vv = dot(v, v), vn = dot(v, N) - 0.02 + P.z * 0.0009;
      float f = max(R * R - vv, 0.0) / (R * R);
      occ += f * f * max(vn, 0.0) / (sqrt(vv) + 0.03);
    }
    float ao = 1.0 - clamp(occ * 2.1 / float(SAMPLES), 0.0, 1.0);
    ao = mix(ao, 1.0, smoothstep(35.0, 70.0, -P.z));
    gl_FragColor = vec4(ao, -P.z / 100.0, 0.0, 1.0);
  }`;
const AO_BLUR = `varying vec2 vUv; uniform sampler2D tDiffuse; uniform vec2 uDir;
  void main(){ vec2 c = texture2D(tDiffuse, vUv).rg; float s = 0.0, w = 0.0;
    for (int i = -3; i <= 3; i++) { vec2 q = texture2D(tDiffuse, vUv + uDir * float(i)).rg; float k = exp(-float(i * i) * 0.12) * max(0.0, 1.0 - abs(q.g - c.g) * 100.0 / (0.15 + c.g * 4.0)); s += q.r * k; w += k; }
    gl_FragColor = vec4(s / w, c.g, 0.0, 1.0); }`;

// Bright parts only. The average of four samples is weighted so that single hot pixels don't flicker.
const BRIGHT = `varying vec2 vUv; uniform sampler2D tDiffuse; uniform vec2 uTexel; uniform float uThreshold;
  vec3 g(vec2 o){ vec3 c = min(texture2D(tDiffuse, vUv + o * uTexel).rgb, vec3(24.0)); float l = max(c.r, max(c.g, c.b)); float k = max(l - uThreshold, 0.0); k = k * k / (k + 0.5); return c * k / max(l, 1e-4); }
  void main(){ vec3 a = g(vec2(-1.0, -1.0)), b = g(vec2(1.0, -1.0)), c = g(vec2(-1.0, 1.0)), d = g(vec2(1.0, 1.0));
    vec4 w = 1.0 / (1.0 + vec4(dot(a, vec3(0.33)), dot(b, vec3(0.33)), dot(c, vec3(0.33)), dot(d, vec3(0.33))));
    gl_FragColor = vec4((a * w.x + b * w.y + c * w.z + d * w.w) / dot(w, vec4(1.0)), 1.0); }`;
const DOWN = `varying vec2 vUv; uniform sampler2D tDiffuse; uniform vec2 uTexel;
  vec3 t(float x, float y){ return texture2D(tDiffuse, vUv + vec2(x, y) * uTexel).rgb; }
  void main(){ vec3 e = t(0.0, 0.0) * 0.125 + (t(-2.0, 2.0) + t(2.0, 2.0) + t(-2.0, -2.0) + t(2.0, -2.0)) * 0.03125 + (t(0.0, 2.0) + t(-2.0, 0.0) + t(2.0, 0.0) + t(0.0, -2.0)) * 0.0625 + (t(-1.0, 1.0) + t(1.0, 1.0) + t(-1.0, -1.0) + t(1.0, -1.0)) * 0.125;
    gl_FragColor = vec4(e, 1.0); }`;
const UP = `varying vec2 vUv; uniform sampler2D tDiffuse; uniform vec2 uTexel; uniform float uK;
  vec3 t(float x, float y){ return texture2D(tDiffuse, vUv + vec2(x, y) * uTexel).rgb; }
  void main(){ vec3 e = t(0.0, 0.0) * 4.0 + (t(-1.0, 0.0) + t(1.0, 0.0) + t(0.0, -1.0) + t(0.0, 1.0)) * 2.0 + t(-1.0, -1.0) + t(1.0, -1.0) + t(-1.0, 1.0) + t(1.0, 1.0);
    gl_FragColor = vec4(e / 16.0 * uK, 1.0); }`;

// Light streaming past peaks and branches: the bright sky around the sun, smeared away from it.
const RAY_MASK = `varying vec2 vUv; uniform sampler2D tDiffuse; uniform vec2 uSun; uniform float uAspect; ${DEPTH}
  void main(){ float far = smoothstep(-140.0, -420.0, viewZ(vUv)); vec3 c = min(texture2D(tDiffuse, vUv).rgb, vec3(6.0)); float d = length((vUv - uSun) * vec2(uAspect, 1.0));
    gl_FragColor = vec4(c * far * smoothstep(0.75, 0.0, d), 1.0); }`;
const RAY_BLUR = `varying vec2 vUv; uniform sampler2D tDiffuse; uniform vec2 uSun; uniform float uLen;
  void main(){ vec2 d = (uSun - vUv) * uLen / 12.0, p = vUv; vec3 s = vec3(0.0); float w = 1.0, t = 0.0;
    for (int i = 0; i < 12; i++) { s += texture2D(tDiffuse, p).rgb * w; t += w; w *= 0.93; p += d; } gl_FragColor = vec4(s / t, 1.0); }`;

const DOF = `varying vec2 vUv; uniform sampler2D tDiffuse; uniform vec2 uTexel; uniform float uFocus, uAperture; ${DEPTH}
  float coc(float z){ return clamp(abs(-z - uFocus) / max(-z, 0.5) * uAperture, 0.0, 1.0); }
  void main(){ float c0 = coc(viewZ(vUv)); vec3 s = texture2D(tDiffuse, vUv).rgb; float w = 1.0;
    for (int i = 0; i < 20; i++) { float a = float(i) * 2.39996, r = sqrt((float(i) + 0.5) / 20.0) * 9.0; vec2 o = vec2(cos(a), sin(a)) * r * uTexel; float c = coc(viewZ(vUv + o)); float k = smoothstep(0.0, 1.0, max(c, c0 * 0.6) * 9.0 / r); s += min(texture2D(tDiffuse, vUv + o).rgb, vec3(8.0)) * k; w += k; }
    gl_FragColor = vec4(s / w, c0); }`;

const FINAL = `varying vec2 vUv; uniform sampler2D tDiffuse, tBloom, tAO, tRays, tDof;
  uniform vec3 uTint, uShadow, uLight; uniform float uSat, uContrast, uVignette, uFlash, uDesat, uExposure, uBloom, uRays, uGrain, uTime, uSpeed; uniform vec2 uTexel, uFocal;
  // ACES, as fitted by Stephen Hill: the same curve three.js uses, so Low looks alike.
  const mat3 I = mat3(0.59719, 0.07600, 0.02840, 0.35458, 0.90834, 0.13383, 0.04823, 0.01566, 0.83777);
  const mat3 O = mat3(1.60475, -0.10208, -0.00327, -0.53108, 1.10813, -0.07276, -0.07367, -0.00605, 1.07602);
  vec3 aces(vec3 c){ c = I * (c * uExposure / 0.6); vec3 a = c * (c + 0.0245786) - 0.000090537, b = c * (0.983729 * c + 0.4329510) + 0.238081; return clamp(O * (a / b), 0.0, 1.0); }
  vec3 srgb(vec3 c){ return mix(pow(c, vec3(0.41666)) * 1.055 - 0.055, c * 12.92, vec3(lessThanEqual(c, vec3(0.0031308)))); }
  void main(){
    vec2 dv = vUv - 0.5;
    vec3 c = texture2D(tDiffuse, vUv).rgb;
    #ifdef USE_SPEED // the edges of the picture rush past, the rider in the middle stays sharp
    { vec2 v = vUv - uFocal; float k = smoothstep(0.24, 0.85, length(v * vec2(1.0, 1.15))) * uSpeed; if (k > 0.004) { float j = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))); for (int i = 1; i < 8; i++) c += texture2D(tDiffuse, vUv - v * k * (float(i) + j - 0.5) / 8.0).rgb; c /= 8.0; } }
    #endif
    #ifdef USE_DOF
      vec4 bl = texture2D(tDof, vUv); c = mix(c, bl.rgb, smoothstep(0.02, 0.25, bl.a));
    #endif
    #ifdef USE_AO
      float ao = texture2D(tAO, vUv).r; float lum = dot(c, vec3(0.3, 0.6, 0.1));
      c *= mix(ao, 1.0, smoothstep(0.8, 3.0, lum)); // glowing things aren't shaded
    #endif
    #ifdef USE_RAYS
      c += texture2D(tRays, vUv).rgb * uRays;
    #endif
    #ifdef USE_BLOOM
      c += texture2D(tBloom, vUv).rgb * uBloom;
    #endif
    c = srgb(aces(c));
    // Grade: tint, cool or warm shadows against the opposite highlights, contrast around the middle.
    float l = dot(c, vec3(0.299, 0.587, 0.114));
    c *= uTint;
    c += uShadow * (1.0 - smoothstep(0.0, 0.55, l)) + uLight * smoothstep(0.35, 1.0, l);
    l = dot(c, vec3(0.299, 0.587, 0.114));
    c = mix(vec3(l), c, uSat * (1.0 - uDesat));
    c = max(c, 0.0);
    vec3 cc = c * c * (3.0 - 2.0 * min(c, 1.0));
    c = mix(c, cc, (uContrast - 1.0) * 2.2);
    c *= 1.0 - uVignette * smoothstep(0.28, 0.92, length(dv * vec2(1.1, 1.0)) );
    c += vec3(0.85, 0.9, 1.0) * uFlash;
    vec2 gp = gl_FragCoord.xy + fract(uTime * 7.13) * 91.7;
    c += (fract(52.9829189 * fract(dot(gp, vec2(0.06711056, 0.00583715)))) - 0.5) * uGrain;
    gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
  }`;

export class PostFX {
  constructor(renderer, scene, camera) {
    this.renderer = renderer; this.scene = scene; this.camera = camera;
    this.enabled = true;
    this.on = { bloom: true, ao: false, rays: false };
    this.samples = 0;
    this.focus = 0; // metres to what's in focus, 0 for no depth of field
    this.aperture = 0.9;
    this.speed = 0; // 0 to about 0.1: how strongly the edges blur
    this.focal = new THREE.Vector2(0.5, 0.42);
    this.sunDir = new THREE.Vector3(0, 1, 0);
    this.raysK = 1;
    const tri = new THREE.BufferGeometry();
    tri.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    this.quad = new THREE.Mesh(tri, null);
    this.quad.frustumCulled = false;
    this.qs = new THREE.Scene(); this.qs.add(this.quad);
    this.qc = new THREE.Camera();
    this.size = new THREE.Vector2(1, 1);
    this.mats = {};
    this.targets = {};
    this.grade = { uTint: new THREE.Vector3(1, 1, 1), uShadow: new THREE.Vector3(), uLight: new THREE.Vector3(), uSat: 1, uContrast: 1, uVignette: 0.35, uFlash: 0, uDesat: 0 };
    this.bloomCfg = { strength: 0.7, threshold: 0.85 };
    this.time = 0;
    this._sun = new THREE.Vector3();
  }

  _mat(name, frag, uniforms, defines = {}) {
    if (this.mats[name]) return this.mats[name];
    const u = {};
    for (const [k, v] of Object.entries(uniforms)) u[k] = { value: v };
    return (this.mats[name] = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: frag, uniforms: u, defines, depthTest: false, depthWrite: false, toneMapped: false }));
  }
  _target(name, w, h, type = THREE.HalfFloatType) {
    let t = this.targets[name];
    w = Math.max(1, Math.floor(w)); h = Math.max(1, Math.floor(h));
    if (!t) t = this.targets[name] = new THREE.WebGLRenderTarget(w, h, { type, depthBuffer: false });
    else if (t.width !== w || t.height !== h) t.setSize(w, h);
    return t;
  }
  _drop(prefix) { for (const k of Object.keys(this.targets)) if (k.startsWith(prefix)) { this.targets[k].dispose(); delete this.targets[k]; } }
  _pass(mat, values, target, blend = false) {
    for (const k in values) mat.uniforms[k].value = values[k];
    this.quad.material = mat;
    const auto = this.renderer.autoClear;
    this.renderer.autoClear = false;
    this.renderer.setRenderTarget(target);
    if (blend !== (mat.blending === THREE.AdditiveBlending)) { mat.blending = blend ? THREE.AdditiveBlending : THREE.NoBlending; mat.transparent = blend; }
    this.renderer.render(this.qs, this.qc);
    this.renderer.autoClear = auto;
  }

  // o: { post, bloom, ao, rays, samples }
  configure(o) {
    this.enabled = o.post;
    if (o.samples !== this.samples) { this.samples = o.samples; this._drop('scene'); }
    this.on = { bloom: o.bloom, ao: o.ao, rays: o.rays };
    if (!o.bloom || !o.post) this._drop('bloom');
    if (!o.ao || !o.post) this._drop('ao');
    if (!o.rays || !o.post) this._drop('rays');
    if (!o.post) this._drop('');
  }
  setSize() { this.renderer.getDrawingBufferSize(this.size); }
  setGrade(g) {
    const u = this.grade;
    u.uTint.set(...(g.tint || [1, 1, 1]));
    u.uShadow.set(...(g.shadows || [0, 0.004, 0.012]));
    u.uLight.set(...(g.lights || [0.012, 0.006, -0.006]));
    u.uSat = g.saturation ?? 1; u.uContrast = g.contrast ?? 1; u.uVignette = g.vignette ?? 0.35;
  }
  setBloom(b) { this.bloomCfg = { strength: b.strength ?? 0.7, threshold: b.threshold ?? 0.85 }; }
  set flash(v) { this.grade.uFlash = v; }
  set desat(v) { this.grade.uDesat = v; }

  render(dt = 0.016) {
    const r = this.renderer, cam = this.camera;
    if (!this.enabled) { r.setRenderTarget(null); r.render(this.scene, cam); return; }
    this.time += dt;
    const w = this.size.x, h = this.size.y;
    const needDepth = this.on.ao || this.on.rays || this.focus > 0;
    let s = this.targets.scene;
    if (s && (s.width !== w || s.height !== h || (needDepth && !s.depthTexture))) { this._drop('scene'); s = null; }
    if (!s) {
      s = this.targets.scene = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: this.samples });
      if (needDepth) s.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType);
    }
    r.setRenderTarget(s);
    r.clear();
    r.render(this.scene, cam);
    const e = cam.projectionMatrix.elements;
    const depth = { tDepth: s.depthTexture, uNearFar: new THREE.Vector2(cam.near, cam.far), uProj: new THREE.Vector4(1 / e[0], 1 / e[5], 0, 0) };
    const D0 = { tDepth: null, uNearFar: null, uProj: null };

    if (this.on.ao) {
      const aw = w / 2, ah = h / 2, a = this._target('ao1', aw, ah), b = this._target('ao2', aw, ah);
      this._pass(this._mat('ao', AO_FRAG, { ...D0, uTexel: new THREE.Vector2(), uScale: 1 }, { SAMPLES: 10 }), { ...depth, uTexel: new THREE.Vector2(1 / aw, 1 / ah), uScale: e[0] * 0.5 }, a);
      const m = this._mat('aoBlur', AO_BLUR, { tDiffuse: null, uDir: new THREE.Vector2() });
      this._pass(m, { tDiffuse: a.texture, uDir: new THREE.Vector2(1 / aw, 0) }, b);
      this._pass(m, { tDiffuse: b.texture, uDir: new THREE.Vector2(0, 1 / ah) }, a);
    }

    let rays = 0;
    if (this.on.rays) {
      this._sun.copy(cam.position).addScaledVector(this.sunDir, 500).project(cam);
      const facing = this.sunDir.dot(cam.getWorldDirection(new THREE.Vector3()));
      rays = facing > 0.05 ? this.raysK * THREE.MathUtils.smoothstep(facing, 0.05, 0.45) * (1 - THREE.MathUtils.smoothstep(Math.max(Math.abs(this._sun.x), Math.abs(this._sun.y)), 1.1, 2.1)) : 0;
      if (rays > 0.01) {
        const a = this._target('rays1', w / 4, h / 4), b = this._target('rays2', w / 4, h / 4), sun = new THREE.Vector2(this._sun.x * 0.5 + 0.5, this._sun.y * 0.5 + 0.5);
        this._pass(this._mat('rayMask', RAY_MASK, { ...D0, tDiffuse: null, uSun: null, uAspect: 1 }), { ...depth, tDiffuse: s.texture, uSun: sun, uAspect: w / h }, a);
        const m = this._mat('rayBlur', RAY_BLUR, { tDiffuse: null, uSun: null, uLen: 0 });
        this._pass(m, { tDiffuse: a.texture, uSun: sun, uLen: 0.12 }, b);
        this._pass(m, { tDiffuse: b.texture, uSun: sun, uLen: 0.45 }, a);
        this._pass(m, { tDiffuse: a.texture, uSun: sun, uLen: 0.75 }, b);
      } else rays = 0;
    }

    if (this.on.bloom) {
      const n = 5, T = [];
      for (let i = 0; i < n; i++) T.push(this._target(`bloom${i}`, w / 2 ** (i + 1), h / 2 ** (i + 1)));
      const texel = (t) => new THREE.Vector2(1 / t.width, 1 / t.height);
      this._pass(this._mat('bright', BRIGHT, { tDiffuse: null, uTexel: null, uThreshold: 1 }), { tDiffuse: s.texture, uTexel: new THREE.Vector2(1 / w, 1 / h), uThreshold: this.bloomCfg.threshold }, T[0]);
      const d = this._mat('down', DOWN, { tDiffuse: null, uTexel: null }), u = this._mat('up', UP, { tDiffuse: null, uTexel: null, uK: 1 });
      for (let i = 1; i < n; i++) this._pass(d, { tDiffuse: T[i - 1].texture, uTexel: texel(T[i - 1]) }, T[i]);
      for (let i = n - 1; i > 0; i--) this._pass(u, { tDiffuse: T[i].texture, uTexel: texel(T[i]), uK: 0.85 }, T[i - 1], true);
    }

    const dof = this.focus > 0 && !!s.depthTexture;
    if (dof) this._pass(this._mat('dof', DOF, { ...D0, tDiffuse: null, uTexel: null, uFocus: 1, uAperture: 1 }), { ...depth, tDiffuse: s.texture, uTexel: new THREE.Vector2(2 / w, 2 / h), uFocus: this.focus, uAperture: this.aperture }, this._target('dof', w / 2, h / 2));
    else if (this.targets.dof) this._drop('dof');

    const fast = this.speed > 0.004, key = `final${+this.on.bloom}${+this.on.ao}${+(rays > 0)}${+dof}${+fast}`, defs = {}; if (fast) defs.USE_SPEED = '';
    if (this.on.bloom) defs.USE_BLOOM = ''; if (this.on.ao) defs.USE_AO = ''; if (rays > 0) defs.USE_RAYS = ''; if (dof) defs.USE_DOF = '';
    const g = this.grade;
    const f = this._mat(key, FINAL, { tDiffuse: null, tBloom: null, tAO: null, tRays: null, tDof: null, uTint: null, uShadow: null, uLight: null, uSat: 1, uContrast: 1, uVignette: 0, uFlash: 0, uDesat: 0, uExposure: 1, uBloom: 0, uRays: 0, uGrain: 0.014, uTime: 0, uSpeed: 0, uFocal: null, uTexel: null }, defs);
    this._pass(f, {
      tDiffuse: s.texture, tBloom: this.on.bloom ? this.targets.bloom0.texture : null, tAO: this.on.ao ? this.targets.ao1.texture : null, tRays: rays > 0 ? this.targets.rays2.texture : null, tDof: dof ? this.targets.dof.texture : null,
      ...g, uExposure: r.toneMappingExposure, uBloom: this.bloomCfg.strength * 0.55, uRays: rays, uTime: this.time % 100, uSpeed: this.speed, uFocal: this.focal, uTexel: new THREE.Vector2(1 / w, 1 / h),
    }, null);
  }
}
