// Draws the flying saucers of Zen Mode: the silver hulls, their lights, the beams in the air and the light of the
// beams on the field. Where they are is decided in gameplay/UfoVisit.js. While nobody visits, nothing is drawn.
// A whole visit takes up to five draw calls: hulls near and far, the shadow of the near ones, beams and glows.
import * as THREE from 'three';
import { model } from '../core/assets.js';
import { clamp, lerp, smooth, TAU } from '../core/utils.js';
import { FOG, G, shade } from '../effects/shading.js';

const MOST = 7, LAMP = 1.55; // the lamp is so far below the middle of a saucer, in metres
const P = new THREE.Vector3(), Q = new THREE.Quaternion(), T = new THREE.Quaternion(), S = new THREE.Vector3(1, 1, 1), M = new THREE.Matrix4(), UP = new THREE.Vector3(0, 1, 0), A = new THREE.Vector3(), B = new THREE.Vector3();

// The hull. vO: the point on the saucer, vPart: the part and the number of a lamp, vI: beam, lock, its own number, drawn simply
const HULL = {
  vpars: 'attribute vec4 aInfo; attribute vec2 aPart; varying vec3 vO; varying vec2 vPart; varying vec4 vI;',
  vmain: 'vO = position; vPart = vec2(floor(aPart.x * 16.0 + 0.5), aPart.y); vI = aInfo;',
  pars: `varying vec3 vO; varying vec2 vPart; varying vec4 vI; uniform vec3 uSkyCol; vec3 ufoGlow;
    vec3 cool(float k){ return mix(mix(vec3(0.10, 0.75, 1.0), vec3(0.45, 0.25, 1.0), smoothstep(0.15, 0.55, k)), vec3(0.15, 1.0, 0.62), smoothstep(0.62, 0.95, k)); }
    float groove(float x, float w){ float f = fwidth(x), d = abs(fract(x - 0.5) - 0.5); return (1.0 - smoothstep(w, w + f * 1.5, d)) * clamp(w * 3.0 / max(f, 0.0001), 0.0, 1.0); }
    vec3 lampColor(float k, float seed){ float run = pow(0.5 + 0.5 * cos(6.2831853 * (k * 3.0 - uTime * 0.55)), 3.0); return cool(fract(seed + 0.5 * sin(uTime * 0.21 + seed * 6.0) + k * 0.25)) * (0.9 + 9.0 * run); }`,
  normal: `ufoGlow = vec3(0.0); metalnessFactor = 1.0; roughnessFactor = 0.2; float ang = atan(vO.z, vO.x) / 6.2831853 + 0.5, rad = length(vO.xz), cut = 0.0, tilt = 0.0; vec3 beamCol = mix(vec3(0.62, 0.90, 1.0), vec3(0.62, 1.0, 0.80), vI.y);
    if (vPart.x < 0.5) { // silver plates: seams between them, no two polished quite alike, brushed in circles
      float ring = vO.y > 0.0 ? (rad - 2.94) / 1.14 : (rad - 1.84) / 1.487, row = floor(ring), n = vO.y > 0.0 ? 12.0 : 18.0, u = ang * n + row * 0.5;
      if (rad > 2.9 || vO.y < 0.0) { cut = max(groove(u, 0.008 * 7.0 / max(rad, 1.0)), groove(ring, 0.020)); float id = fract(sin(floor(u) * 12.9 + row * 78.2) * 43758.5); diffuseColor.rgb = vec3(0.90, 0.915, 0.94) * mix(0.84, 1.0, id); roughnessFactor = mix(0.14, 0.27, fract(id * 7.0)); tilt = (id - 0.5) * 0.035; }
      float fine = texture2D(tNoise, vec2(rad * 2.1, ang * 0.5)).b - 0.5; roughnessFactor += fine * 0.22 * (1.0 - smoothstep(0.02, 0.3, fwidth(rad)));
      diffuseColor.rgb *= 1.0 - 0.75 * cut; roughnessFactor = mix(roughnessFactor, 0.7, cut);
      if (vO.y < -0.2) { ufoGlow += beamCol * vI.x * 0.9 * pow(clamp(1.0 - (rad - 1.5) / 3.4, 0.0, 1.0), 2.0); // its own lamp shines on the belly
        float k = ang * 12.0, c = (fract(k) - 0.5) * rad * 0.5236, e = length(vec2(c, rad - 5.45)); vec3 L = lampColor((floor(k) + 0.5) / 12.0, vI.z); ufoGlow += L * (vI.w > 0.5 ? 1.0 - smoothstep(0.25, 0.42, e) : 0.16 * exp(-e * 2.6)); }
    } else if (vPart.x < 1.5) { // the rim, with a thin line of light that runs around it
      diffuseColor.rgb = vec3(0.62, 0.64, 0.68); roughnessFactor = 0.24; float line = rad > 6.0 ? 1.0 - smoothstep(0.045, 0.045 + max(fwidth(vO.y), 0.02), abs(vO.y - 0.03)) : 0.0;
      float run = pow(0.5 + 0.5 * cos(6.2831853 * (ang * 2.0 + uTime * 0.35)), 4.0); ufoGlow += cool(fract(vI.z + 0.4)) * line * (0.8 + 5.0 * run); diffuseColor.rgb *= 1.0 - 0.8 * line;
    } else if (vPart.x < 2.5) { // warm light behind round windows
      vec2 w = vec2((fract(ang * 14.0) - 0.5) * rad * 0.4488, vO.y - 1.84); float e = length(w), f = fwidth(vO.y) + 0.004, glass = 1.0 - smoothstep(0.19, 0.19 + f, e), frame = (1.0 - smoothstep(0.25, 0.25 + f, e)) - glass;
      diffuseColor.rgb = mix(vec3(0.72, 0.735, 0.76), vec3(0.03), glass); diffuseColor.rgb *= 1.0 - 0.5 * frame; roughnessFactor = 0.25; metalnessFactor = 1.0 - glass; ufoGlow += vec3(1.0, 0.66, 0.26) * glass * (1.9 + 0.7 * sin(uTime * 1.7 + floor(ang * 14.0) * 2.4));
    } else if (vPart.x < 3.5) { // the dome: dark glass with a soft light inside
      diffuseColor.rgb = vec3(0.012, 0.05, 0.06); metalnessFactor = 0.0; roughnessFactor = 0.05; float h = clamp((vO.y - 2.2) / 1.8, 0.0, 1.0); ufoGlow += vec3(0.10, 0.85, 0.78) * (0.62 * (1.0 - h) * (1.0 - h) + 0.05) * (1.0 + 0.25 * sin(uTime * 2.3 + vI.z * 9.0));
      cut = groove(ang * 8.0, 0.014); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.7), cut); metalnessFactor = cut; ufoGlow *= 1.0 - cut;
    } else if (vPart.x < 4.5) { diffuseColor.rgb = vec3(0.04); metalnessFactor = 0.0; ufoGlow = beamCol * (0.5 + 15.0 * vI.x) * (0.75 + 0.25 * smoothstep(1.3, 0.2, rad)); }
    else if (vPart.x < 5.5) { diffuseColor.rgb = vec3(0.05); metalnessFactor = 0.0; ufoGlow = lampColor(vPart.y, vI.z); }
    else { diffuseColor.rgb = vec3(0.05); metalnessFactor = 0.0; ufoGlow = vec3(1.0, 0.10, 0.06) * (0.4 + 9.0 * smoothstep(0.80, 0.95, fract(uTime * 0.8 + vI.z))); }
    normal = normalize(normal + vec3(tilt, tilt * 0.7, 0.0));`,
  // Silver, not a colored mirror: it takes only part of the sky's color, and has a sheen of its own, or it would be black at night
  light: `if (vPart.x < 2.5) { float grey = dot(outgoingLight, vec3(0.30, 0.50, 0.20)), sky = dot(uSkyCol, vec3(0.333)), edge = 1.0 - abs(dot(normal, normalize(vViewPosition))); vec3 up = inverseTransformDirection(normal, viewMatrix);
      outgoingLight = mix(outgoingLight, vec3(0.96, 0.99, 1.04) * grey, 0.68) + diffuseColor.rgb * mix(vec3(sky), uSkyCol, 0.35) * (0.17 + 0.20 * max(up.y, 0.0) + 0.30 * edge * edge * edge); }
    outgoingLight += ufoGlow;`,
};
// A beam in the air. Each pixel asks how near its line of sight comes to the middle of the beam and how long it is inside
const BEAM_V = `attribute vec4 aO, aT, aK; varying vec3 vW; varying vec4 vO, vT, vK;
  void main(){ vec3 a = aT.xyz - aO.xyz; float L = length(a); a /= L; vec3 u = normalize(cross(a, vec3(0.0, 0.0, 1.0))), v = cross(a, u); float s = position.y * 1.3;
    vW = aO.xyz + a * s * L + (u * position.x + v * position.z) * mix(aO.w, aT.w, s) * 1.03; vO = aO; vT = aT; vK = aK; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0); }`;
const BEAM_F = `varying vec3 vW; varying vec4 vO, vT, vK; uniform float uTime; uniform sampler2D tNoise; uniform vec4 uFog;
  void main(){
    vec3 C = cameraPosition, D = normalize(vW - C), a = vT.xyz - vO.xyz; float L = length(a); a /= L; vec3 q = C - vO.xyz; float qa = dot(q, a), da = dot(D, a); vec3 Q = q - a * qa, E = D - a * da; float ee = max(dot(E, E), 0.0004);
    float lo = 0.0, hi = D.y < -0.0005 ? (vT.y + 0.1 - C.y) / D.y : 4000.0; if (abs(da) > 0.0005) { float x = -qa / da, y = (L * 1.3 - qa) / da; lo = max(lo, min(x, y)); hi = min(hi, max(x, y)); }
    if (hi <= lo) discard; float t = clamp(-dot(Q, E) / ee, lo, hi), s = (qa + da * t) / L, r = mix(vO.w, vT.w, s), k = 1.0 - min(length(Q + E * t) / r, 1.0); k = k * (2.0 - k); if (k <= 0.0) discard;
    vec3 W = C + D * t; float inside = min(2.0 * r * sqrt(k) / sqrt(ee), hi - lo) / (2.0 * r), dust = texture2D(tNoise, vec2(W.x + W.z * 0.7, W.y - uTime * 0.9) * 0.021).r * 0.6 + texture2D(tNoise, vec2(W.x - W.z, W.y * 0.6 + uTime * 0.6) * 0.06 + 0.4).b * 0.4;
    float core = k * k * 0.75 + k * 0.45, air = vK.x * core * min(inside, 1.6) * mix(1.0, 0.30, smoothstep(0.0, 1.0, s)) * (0.62 + 0.76 * dust); air *= exp(-pow(t * uFog.x, 1.45)) * smoothstep(0.0, 0.03, s);
    gl_FragColor = vec4(mix(vec3(0.55, 0.86, 1.0), vec3(0.55, 1.0, 0.76), vK.y) * air, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;
// Soft glows, which face the camera. aG: the place and the size, aC: the color
const GLOW_V = 'attribute vec4 aG; attribute vec3 aC; varying vec2 vP; varying vec3 vC; uniform vec4 uFog; void main(){ vP = position.xy * 2.0; vC = aC; vec4 m = viewMatrix * vec4(aG.xyz, 1.0); vC *= exp(-pow(length(m.xyz) * uFog.x * 0.8, 1.45)); m.xyz *= 1.0 - min(4.0 / length(m.xyz), 0.5); m.xy += position.xy * aG.w; gl_Position = projectionMatrix * m; }';
const GLOW_F = `varying vec2 vP; varying vec3 vC; void main(){ float r = length(vP), a = max(1.0 - r, 0.0); gl_FragColor = vec4(vC * (a * a * a * 0.55 + 0.9 * pow(a, 12.0)), 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;
const ADD = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor };

export class Ufos {
  constructor(scene) { this.scene = scene; this.warm = 0; }
  configure(gfx) { this.glowK = gfx.post && gfx.bloom ? 0.45 : gfx.post ? 1 : 0.5; this.airK = gfx.post ? 1 : 0.36; // without post-processing, light adds up after the tone mapping
    this.simple = gfx.detail === 'low' ? 130 : 230; this.warm = 4; }

  _load() {
    const file = model('ufo');
    if (!file) return false;
    file.updateMatrixWorld(true);
    this.root = new THREE.Group();
    const mat = shade(new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 1, roughness: 0.2 }), { ...HULL, id: 'ufo', dry: true });
    const hull = (name) => {
      const o = file.getObjectByName(name), from = o.geometry.attributes, g = new THREE.BufferGeometry();
      for (const [to, a, size] of [['position', from.position, 3], ['normal', from.normal, 3], ['aPart', from.uv, 2]]) { const out = new Float32Array(a.count * size); for (let q = 0; q < a.count; q++) for (let c = 0; c < size; c++) out[q * size + c] = a.getComponent(q, c); g.setAttribute(to, new THREE.BufferAttribute(out, size)); }
      g.setIndex(o.geometry.index);
      g.applyMatrix4(o.matrixWorld);
      g.setAttribute('aInfo', new THREE.InstancedBufferAttribute(new Float32Array(MOST * 4), 4).setUsage(THREE.DynamicDrawUsage));
      const m = new THREE.InstancedMesh(g, mat, MOST);
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      m.count = 0;
      m.frustumCulled = false;
      this.root.add(m);
      return m;
    };
    this.near = hull('ufo');
    this.near.castShadow = true;
    this.far = hull('ufo_far');

    const many = (shape, names) => { const g = new THREE.InstancedBufferGeometry(); g.index = shape.index; g.setAttribute('position', shape.attributes.position); for (const [n, size] of names) g.setAttribute(n, new THREE.InstancedBufferAttribute(new Float32Array(MOST * 2 * size), size).setUsage(THREE.DynamicDrawUsage)); g.instanceCount = 0; return g; };
    const add = (g, vertexShader, fragmentShader, more) => { const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: G, vertexShader, fragmentShader, ...ADD, ...more })); m.frustumCulled = false; m.renderOrder = 33; this.root.add(m); return m; };
    const cone = new THREE.CylinderGeometry(1, 1, 1, 20, 1, true).translate(0, 0.5, 0), names = [['aO', 4], ['aT', 4], ['aK', 4]];
    this.beams = add(many(cone, names), BEAM_V, BEAM_F, { side: THREE.BackSide }); // seen from outside. The axis points down, which turns the cone inside out
    this.inside = add(many(cone, names), BEAM_V, BEAM_F, { side: THREE.FrontSide, depthTest: false }); // while the camera stands in the light
    this.glows = add(many(new THREE.PlaneGeometry(1, 1), [['aG', 4], ['aC', 3]]), GLOW_V, GLOW_F, {});
    this.scene.add(this.root);
    this.warm = 4;
    return true;
  }

  // ships: from UfoVisit, in the world. o: { origin, camera, night (0 to 1), gloom }
  update(ships, o) {
    if (!this.root && !this._load()) return;
    // Drawn empty for a few pictures, so that the graphics card has the shaders ready before the first visit
    const on = ships.length > 0;
    this.root.visible = on || this.warm > 0;
    if (!on) { this.warm = Math.max(0, this.warm - 1); G.uBeamN.value = 0; this.near.count = this.far.count = 0; for (const m of [this.beams, this.inside, this.glows]) m.geometry.instanceCount = 0; return; }
    const cam = o.camera.position, dark = clamp(o.night + o.gloom * 0.4, 0, 1), count = { near: 0, far: 0 }, n = { beams: 0, inside: 0 };
    let lights = 0, glow = 0;
    for (const s of ships) {
      if (s.state === 'in' && s.late > 0) continue;
      const x = s.x - o.origin.x, z = s.z - o.origin.z, y = s.y + Math.sin(s.clock * 1.7) * 0.35;
      P.set(x, y, z);
      const d = P.distanceTo(cam), leaving = s.state === 'out' && s.late < 0, gone = leaving ? smooth(3.0, 1.6, s.age) : 1, simple = d > this.simple, kind = simple ? 'far' : 'near', mesh = this[kind], i = count[kind]++;
      Q.setFromAxisAngle(A.set(s.leanZ, 0, -s.leanX).normalize(), Math.min(0.6, Math.hypot(s.leanX, s.leanZ))).multiply(T.setFromAxisAngle(UP, s.turn));
      S.setScalar(Math.max(0.02, gone));
      mesh.setMatrixAt(i, M.compose(P, Q, S));
      mesh.geometry.attributes.aInfo.setXYZW(i, s.beam, s.lock, s.seed, simple ? 1 : 0);

      // ---- the beam, and its light on the field
      const fade = s.beam * (0.94 + 0.06 * Math.sin(s.clock * 23)); // the lamp flickers a little
      A.set(0, -LAMP, 0).applyQuaternion(Q).add(P);
      B.set(s.tx - o.origin.x, s.ty, s.tz - o.origin.z);
      if (s.beam > 0.01) {
        const k = lights++, power = fade * lerp(lerp(3.0, 1.15, dark), lerp(2.3, 1.0, dark), s.lock);
        G.uBeamO.value[k].set(A.x, A.y, A.z, 1.1);
        G.uBeamT.value[k].set(B.x, B.y, B.z, s.radius);
        G.uBeamC.value[k].set(lerp(0.80, 0.78, s.lock), lerp(0.97, 1.0, s.lock), lerp(1.0, 0.86, s.lock)).multiplyScalar(power);
        // does the camera stand in it?
        const ax = B.x - A.x, ay = B.y - A.y, az = B.z - A.z, cx = cam.x - A.x, cy = cam.y - A.y, cz = cam.z - A.z, t = (cx * ax + cy * ay + cz * az) / (ax * ax + ay * ay + az * az), into = t > 0 && t < 1.3 && Math.hypot(cx - ax * t, cy - ay * t, cz - az * t) < lerp(1.1, s.radius, t) * 1.05 + 0.25;
        const g = (into ? this.inside : this.beams).geometry, j = n[into ? 'inside' : 'beams']++, a = g.attributes;
        a.aO.setXYZW(j, A.x, A.y, A.z, 1.1);
        a.aT.setXYZW(j, B.x, B.y, B.z, s.radius);
        a.aK.setXYZW(j, fade * (into ? 0.4 : 1) * this.airK * lerp(lerp(0.62, 0.34, dark), lerp(0.42, 0.24, dark), s.lock), s.lock, s.seed, 0);
      }
      // ---- glows: the lamp, and all its small lights together
      const put = (px, py, pz, size, r, gr, b) => { const a = this.glows.geometry.attributes; a.aG.setXYZW(glow, px, py, pz, size); a.aC.setXYZ(glow++, r, gr, b); }, K = this.glowK * gone;
      put(A.x, A.y - 0.3, A.z, 7 + d * 0.02, 0.60 * fade * K, 0.90 * fade * K, 1.0 * fade * K);
      const far = clamp(d / 500, 0, 1), w = (0.16 + 0.9 * far + (leaving ? 0.8 : 0)) * K; // from far away it's a point of light
      put(P.x, P.y, P.z, 21 + d * 0.03, 0.25 * w, 0.72 * w, 1.0 * w);
    }
    G.uBeamN.value = lights;
    for (const k of ['near', 'far']) { const m = this[k]; m.count = count[k]; m.instanceMatrix.needsUpdate = m.geometry.attributes.aInfo.needsUpdate = true; }
    for (const [m, c] of [[this.beams, n.beams], [this.inside, n.inside], [this.glows, glow]]) { m.geometry.instanceCount = c; for (const a of Object.values(m.geometry.attributes)) if (a.isInstancedBufferAttribute) a.needsUpdate = true; }
  }
}
