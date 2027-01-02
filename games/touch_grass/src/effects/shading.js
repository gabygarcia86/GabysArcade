// What everything in the world shares: haze, wind, weather on surfaces, cloud shadows and light through thin
// things. Every shader reads the same uniforms, so the sky and the weather only have to change them here.
import * as THREE from 'three';
import { shadowKey } from './softshadows.js';

const white = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
white.needsUpdate = true;
const V4 = (x = 0, y = 0, z = 0, w = 0) => new THREE.Vector4(x, y, z, w);

export const G = {
  uTime: { value: 0 },
  uWind: { value: V4(1, 0, 0.5, 0.5) }, // direction x and z, strength 0 to 1.6, gustiness
  uGust: { value: new THREE.Vector2() }, // how far the wind has traveled, metres
  uFogColor: { value: new THREE.Color(0.7, 0.8, 0.9) }, uFogSun: { value: new THREE.Color(1, 0.9, 0.7) },
  uFog: { value: V4(0.0016, -30, 0.03, 0) }, // density, height of ground mist, how soft its surface is, how thick
  uSunDir: { value: new THREE.Vector3(-0.4, 0.5, -0.7).normalize() }, uSunCol: { value: new THREE.Color(1, 1, 1) },
  uSkyCol: { value: new THREE.Color(0.5, 0.6, 0.8) }, uGroundCol: { value: new THREE.Color(0.2, 0.25, 0.12) },
  uWet: { value: 0 }, uSnow: { value: 0 }, uShadeK: { value: 0.5 }, // how dark the shadows of clouds are
  uEye: { value: new THREE.Vector2() }, // the middle of the detailed map
  tNear: { value: null }, tFar: { value: null }, tNoise: { value: null }, tSoil: { value: null },
  tShadow: { value: white }, uShadowM: { value: new THREE.Matrix4() }, uShadowOn: { value: 0 },
  tTouch: { value: white }, uTouch: { value: V4(0, 0, 24, 0) }, // the grass that has been touched: middle, width in metres
  uGrassFar: { value: new THREE.Vector2(60, 90) }, // where the ground takes over from the blades
  uSee: { value: V4(0, 0, 0, 0) }, // what tall grass must not hide: the robot's hips, and 1 while it applies
  uGold: { value: [V4(), V4(), V4(), V4()] }, // golden tufts: x, z, radius, how much is left
  // Spotlights from above (the saucers): how many, where they start and how wide they are there, where they hit the ground and how wide, color
  uBeamN: { value: 0 }, uBeamO: { value: Array.from({ length: 7 }, () => V4()) }, uBeamT: { value: Array.from({ length: 7 }, () => V4()) }, uBeamC: { value: Array.from({ length: 7 }, () => new THREE.Vector3()) },
};

export const FOG = `
  uniform vec3 uFogColor, uFogSun, uSunDir; uniform vec4 uFog;
  vec3 haze(vec3 c, vec3 wp){
    vec3 d = wp - cameraPosition; float L = length(d);
    vec3 f = 1.0 - exp(-pow(L * uFog.x, 1.45) * vec3(0.80, 0.98, 1.22)); // blue light gets lost first, so distance turns blue before it turns white
    float mist = uFog.w * clamp((uFog.y - wp.y) * uFog.z, 0.0, 1.0) * (1.0 - exp(-L * 0.018));
    f = max(f, vec3(mist));
    float s = pow(max(dot(d / max(L, 0.01), uSunDir), 0.0), 7.0);
    return mix(c, mix(uFogColor, uFogSun, s), f);
  }`;
// The ground: height, metres to the nearest path, height of the grass, dryness. Needs FIELD in the vertex or fragment part.
export const FIELD = `
  uniform highp sampler2D tNear, tFar; uniform vec2 uEye;
  vec4 field(vec2 p){
    vec2 q = abs(p - uEye); float k = smoothstep(82.0, 98.0, max(q.x, q.y));
    if (k <= 0.0) return textureLod(tNear, p / 256.0, 0.0);
    vec4 b = textureLod(tFar, p / 2048.0, 0.0); return k >= 1.0 ? b : mix(textureLod(tNear, p / 256.0, 0.0), b, k);
  }`;
// Shadows of the clouds drifting over the field, and the sun's shadow map for things with their own shaders.
export const SHADE = `
  uniform sampler2D tNoise, tShadow; uniform mat4 uShadowM; uniform float uShadeK, uShadowOn; uniform vec2 uGust, uGrassFar;
  float cloudShade(vec2 p){ float n = textureLod(tNoise, (p - uGust * 0.5) / 512.0, 0.0).r; return 1.0 - uShadeK * smoothstep(0.42, 0.68, n); }
  float sunShade(vec3 wp){
    if (uShadowOn < 0.5) return 1.0; vec3 q = (uShadowM * vec4(wp, 1.0)).xyz; vec2 e = abs(q.xy - 0.5); float edge = smoothstep(0.42, 0.49, max(e.x, e.y)); if (edge >= 1.0) return 1.0;
    float t = 0.0008, z = q.z - 0.0012, s = step(z, textureLod(tShadow, q.xy + vec2(t, t), 0.0).r) + step(z, textureLod(tShadow, q.xy + vec2(-t, t), 0.0).r) + step(z, textureLod(tShadow, q.xy + vec2(t, -t), 0.0).r) + step(z, textureLod(tShadow, q.xy - vec2(t, t), 0.0).r);
    return mix(s * 0.25, 1.0, edge);
  }`;
// The color of the grass at a place, the same for the blades and for the ground they stand on.
export const GRASS_COLOR = `
  vec3 grassColor(vec2 p, float dry){
    vec4 a = textureLod(tNoise, p / 64.0, 0.0), b = textureLod(tNoise, p.yx / 256.0 + 0.3, 0.0);
    vec3 c = mix(vec3(0.058, 0.165, 0.026), vec3(0.125, 0.290, 0.040), smoothstep(0.30, 0.70, a.r));
    c = mix(c, vec3(0.245, 0.350, 0.050), smoothstep(0.45, 0.75, b.g) * 0.75);
    c = mix(c, vec3(0.045, 0.160, 0.062), smoothstep(0.50, 0.75, b.r) * 0.55);
    return mix(c, vec3(0.420, 0.330, 0.110), dry * (0.45 + 0.45 * a.g));
  }`;
// The light of the spotlights at a place. n: its normal, soft: how much of the light doesn't care about the normal
export const BEAMS = `
  uniform int uBeamN; uniform vec4 uBeamO[7], uBeamT[7]; uniform vec3 uBeamC[7];
  vec3 beamLight(vec3 p, vec3 n, float soft){
    vec3 sum = vec3(0.0);
    for (int i = 0; i < 7; i++) {
      if (i >= uBeamN) break;
      vec3 q = p - uBeamO[i].xyz, a = uBeamT[i].xyz - uBeamO[i].xyz; float s = dot(q, a) / dot(a, a); if (s <= 0.02 || s > 1.6) continue;
      float d = length(q - a * s) / mix(uBeamO[i].w, uBeamT[i].w, s); if (d >= 1.0) continue;
      sum += uBeamC[i] * (1.0 - smoothstep(0.74, 1.0, d)) * (0.70 + 0.30 * smoothstep(0.35, 0.85, d)) * (soft + (1.0 - soft) * max(-dot(n, normalize(q)), 0.0));
    }
    return sum;
  }`;
export const DITHER = 'float dith(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }';

// Swaps a chunk or a line in a shader, and complains when three.js has renamed it.
export function swap(src, find, put) {
  if (!src.includes(find)) { console.warn('Shader text not found:', find.slice(0, 60)); return src; }
  return src.replace(find, () => put);
}

// Adds the shared effects to one of three.js' own materials.
// o: { wind (bends with height), leaf (rustles), thin (light passing through), capped (snow on top), press (bends where the robot walks), noFlip (both
//      sides use the same normal), still (left out of the motion blur), fade: Vector2 (disappears between these
//      distances), vpars, vnormal, vmain, pars, color, normal, light, uniforms, id }
export function shade(mat, o = {}) {
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, G, o.uniforms || {});
    if (o.fade) s.uniforms.uFade = { value: o.fade };
    let v = s.vertexShader, f = s.fragmentShader;
    v = swap(v, '#include <common>', `#include <common>\nvarying vec3 vW; varying float vTint; uniform float uTime; uniform vec4 uWind; ${o.wind ? 'uniform sampler2D tNoise; uniform vec2 uGust;' : ''} ${o.press ? 'uniform sampler2D tTouch; uniform vec4 uTouch;' : ''} ${o.vpars || ''}`);
    if (o.vnormal) v = swap(v, '#include <beginnormal_vertex>', o.vnormal);
    if (o.wind) v = swap(v, '#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
      { mat3 m = mat3(instanceMatrix); float k2 = dot(m[0], m[0]), ph = dot(instanceMatrix[3].xz, vec2(1.7, 2.3)), hh = max(transformed.y, 0.0); ${o.press ? 'hh = min(hh, 0.27 + hh * 0.35);' : ''} vec3 wl = vec3(uWind.x, 0.0, uWind.y) * m / k2;
        float gust = textureLod(tNoise, (instanceMatrix[3].xz - uGust) / 128.0, 0.0).r;
        float sway = uWind.z * (0.25 + 1.6 * gust * uWind.w + 0.35 * sin(uTime * 1.4 + ph) + 0.15 * sin(uTime * 3.3 + ph * 2.0));
        transformed += wl * sway * hh * hh * ${(o.wind === true ? 0.004 : o.wind).toFixed(4)};
        ${o.leaf ? `transformed += (vec3(sin(uTime * 3.7 + ph + position.x * 3.0 + position.z * 2.0), sin(uTime * 4.9 + ph + position.x * 2.0 + position.y * 3.0), cos(uTime * 3.1 + position.y * 3.0))) * ${o.leaf.toFixed(4)} * (0.3 + uWind.z);` : ''}
        ${o.press ? 'vec2 tu = (instanceMatrix[3].xz - uTouch.xy) / uTouch.z; if (uTouch.w > 0.5 && max(abs(tu.x), abs(tu.y)) < 0.49) { vec4 kt = textureLod(tTouch, tu + 0.5, 0.0); float low = clamp(kt.b * 0.9 + length(kt.rg) * 0.35, 0.0, 1.0), ht = transformed.y; transformed.y *= 1.0 - 0.78 * low; transformed += (vec3(kt.r, 0.0, kt.g) * m / k2) * ht * sqrt(k2) * 0.8; }' : ''} }
      #endif`);
    v = swap(v, '#include <project_vertex>', `${o.vmain || ''}\n#include <project_vertex>
      { vec4 wP = vec4(transformed, 1.0); vTint = 0.5;
      #ifdef USE_INSTANCING
        wP = instanceMatrix * wP; vTint = fract(instanceMatrix[3].x * 7.31 + instanceMatrix[0].x * 3.7);
      #endif
      vW = (modelMatrix * wP).xyz; }`);
    f = swap(f, '#include <common>', `#include <common>\nvarying vec3 vW; varying float vTint; uniform float uTime, uWet, uSnow; uniform vec3 uSunCol; uniform vec4 uWind; ${o.fade ? 'uniform vec2 uFade;' : ''}${FOG}${SHADE}${BEAMS}${DITHER}\n${o.pars || ''}`);
    if (o.fade) f = swap(f, '#include <clipping_planes_fragment>', 'if (smoothstep(uFade.x, uFade.y, distance(vW, cameraPosition)) > dith(gl_FragCoord.xy)) discard;\n#include <clipping_planes_fragment>');
    if (o.noFlip) f = swap(f, '#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0'));
    if (o.color) f = swap(f, '#include <color_fragment>', `#include <color_fragment>\n${o.color}`);
    f = swap(f, '#include <emissivemap_fragment>', `${o.normal || ''}
      ${o.dry ? '' : `{ vec3 wn = inverseTransformDirection(normal, viewMatrix);
        float wetK = uWet * 0.9; diffuseColor.rgb *= 1.0 - 0.38 * wetK; roughnessFactor = mix(roughnessFactor, 0.28, wetK * smoothstep(-0.2, 0.7, wn.y));
        ${o.capped ? `float cap = smoothstep(0.35, 0.60, wn.y + (texture2D(tNoise, vW.xz * 0.21 + vW.y * 0.17).b - 0.5) * 0.7 + (uSnow - 1.0) * 1.1) * smoothstep(0.0, 0.25, uSnow) * ${o.leaf ? '0.62 * smoothstep(0.35, 0.75, texture2D(tNoise, vW.xz * 0.9 + vW.y * 0.8).b)' : '1.0'};
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.80, 0.86, 0.94), cap); roughnessFactor = mix(roughnessFactor, 0.8, cap); metalnessFactor *= 1.0 - cap;` : ''} }`}
      #include <emissivemap_fragment>`);
    f = swap(f, '#include <lights_fragment_end>', `#include <lights_fragment_end>
      { float cs = cloudShade(vW.xz); reflectedLight.directDiffuse *= cs; reflectedLight.directSpecular *= cs; }`);
    f = swap(f, '#include <opaque_fragment>', `
      ${o.thin ? `{ float bk = pow(max(dot(normalize(vW - cameraPosition), uSunDir), 0.0), 3.0), sd = max(-dot(normal, (viewMatrix * vec4(uSunDir, 0.0)).xyz), 0.0); outgoingLight += diffuseColor.rgb * uSunCol * (bk * 0.7 + sd * 0.30) * ${o.thin.toFixed(2)} * cloudShade(vW.xz); }` : ''}
      if (uBeamN > 0) outgoingLight += diffuseColor.rgb * beamLight(vW, inverseTransformDirection(normal, viewMatrix), 0.22);
      ${o.light || ''}
      outgoingLight = haze(outgoingLight, vW);
      #include <opaque_fragment>
      ${o.still ? 'gl_FragColor.a = 0.0;' : ''}`);
    s.vertexShader = v;
    s.fragmentShader = f;
    mat.userData.shader = s;
  };
  mat.customProgramCacheKey = () => `tg|${shadowKey}|${o.id || ''}|${o.wind || 0}|${o.leaf || 0}|${o.thin || 0}|${!!o.capped}${!!o.noFlip}${!!o.still}${!!o.fade}${!!o.dry}${!!o.press}`;
  mat.shadowSide = THREE.DoubleSide;
  return mat;
}

// ---------------------------------------------------------------- Noise
// Two repeating pictures of noise, made once on the graphics card: soft clouds of numbers for wind, color and
// shadows (red and green: large, blue: fine, alpha: cells), and the relief of soil (a normal map, height, pebbles).
const VERT = 'varying vec2 vUv; void main(){ vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const NOISE = `varying vec2 vUv;
  vec2 h22(vec2 p){ vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }
  float gn(vec2 p, float n, float s){ vec2 i = floor(p), f = fract(p), u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0); float r = 0.0;
    for (int k = 0; k < 4; k++) { vec2 o = vec2(float(k & 1), float(k >> 1)), g = h22(mod(i + o, n) + s) * 2.0 - 1.0; vec2 w = mix(1.0 - u, u, o); r += dot(g, f - o) * w.x * w.y; } return r * 1.3; }
  float fbm(vec2 p, float f, float s, int n){ float a = 0.5, r = 0.0; for (int i = 0; i < n; i++) { r += a * gn(p * f, f, s + float(i) * 17.0); a *= 0.52; f *= 2.0; } return r; }
  vec3 cells(vec2 p, float n, float s){ vec2 i = floor(p), f = fract(p); float a = 9.0, b = 9.0, id = 0.0; for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++) { vec2 o = vec2(x, y), h = h22(mod(i + o, n) + s), q = o + 0.04 + h * 0.92 - f; float d = dot(q, q); if (d < a) { b = a; a = d; id = h.x; } else if (d < b) b = d; } return vec3(sqrt(a), sqrt(b), id); }`;
const FIELDS = `${NOISE} void main(){ gl_FragColor = vec4(0.5 + fbm(vUv, 4.0, 3.0, 5) * 1.15, 0.5 + fbm(vUv, 5.0, 71.0, 5) * 1.15, 0.5 + fbm(vUv, 24.0, 133.0, 4) * 1.2, cells(vUv * 24.0, 24.0, 9.0).x); }`;
const SOIL = `${NOISE}
  float hgt(vec2 p){ p = fract(p); vec3 a = cells(p * 18.0 + fbm(p, 6.0, 5.0, 3) * 0.0, 18.0, 4.0), b = cells(p * 44.0, 44.0, 8.0); float s = 0.42 + fbm(p, 6.0, 40.0, 6) * 0.62;
    float big = step(0.62, a.z) * smoothstep(0.20 + 0.32 * fract(a.z * 13.7), 0.06, a.x) * 0.36, small = step(0.4, b.z) * smoothstep(0.44, 0.15, b.x) * 0.15; return s + max(big, small); }
  void main(){ float e = 1.0 / 512.0, h = hgt(vUv), x = hgt(vUv + vec2(e, 0.0)) - hgt(vUv - vec2(e, 0.0)), y = hgt(vUv + vec2(0.0, e)) - hgt(vUv - vec2(0.0, e)); vec3 n = normalize(vec3(-x * 5.0, -y * 5.0, 1.0));
    vec3 a = cells(fract(vUv) * 18.0, 18.0, 4.0); gl_FragColor = vec4(n.xy * 0.5 + 0.5, clamp(h, 0.0, 1.0), step(0.62, a.z) * smoothstep(0.20 + 0.32 * fract(a.z * 13.7), 0.10, a.x)); }`;

export function makeNoiseMaps(renderer) {
  const g = new THREE.BufferGeometry(), scene = new THREE.Scene(), cam = new THREE.Camera();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  const quad = new THREE.Mesh(g, null), was = renderer.getRenderTarget();
  quad.frustumCulled = false;
  scene.add(quad);
  for (const [name, frag] of [['tNoise', FIELDS], ['tSoil', SOIL]]) {
    G[name].value?.userData.target?.dispose();
    const t = new THREE.WebGLRenderTarget(512, 512, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: 8 });
    quad.material = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: frag, depthTest: false, depthWrite: false, toneMapped: false });
    renderer.setRenderTarget(t);
    renderer.render(scene, cam);
    quad.material.dispose();
    t.texture.userData.target = t;
    G[name].value = t.texture;
  }
  renderer.setRenderTarget(was);
  g.dispose();
}
