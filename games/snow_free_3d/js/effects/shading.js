// What every material in the world shares: the haze, the wind, the light through thin things and the
// change between detailed and simple models. Everything reads the same uniforms, so the weather only
// has to change them here.
import * as THREE from 'three';
import { texture } from '../core/assets.js';

export const G = {
  uTime: { value: 0 }, uWind: { value: new THREE.Vector3(1, 0, 0) }, // direction * strength
  uFogColor: { value: new THREE.Color(0.7, 0.8, 0.9) }, uFogSun: { value: new THREE.Color(1, 0.9, 0.7) }, uFog: { value: new THREE.Vector4(0.0016, -200, 0.01, 0) }, // density, level of the cloud sea, how soft its surface is
  uSunDir: { value: new THREE.Vector3(-0.4, 0.5, -0.7).normalize() }, uSunCol: { value: new THREE.Color(1, 1, 1) },
  uShadeFar: { value: new THREE.Vector2(0, 1) }, // where the baked shade takes over from the real shadows
  uBase: { value: 0 }, // where this kilometer starts, so that patterns stay in place when the view moves its zero point
  uPlain: { value: 0 }, // 1 without post-processing, when glowing things are added to finished colors
  uGlint: { value: 1 }, uDetail: { value: 1 }, uSnowTint: { value: new THREE.Color(1, 1, 1) },
};

export const FOG = `
  uniform vec3 uFogColor, uFogSun, uSunDir; uniform vec4 uFog;
  vec3 haze(vec3 c, vec3 wp){
    vec3 d = wp - cameraPosition; float L = length(d);
    vec3 f = 1.0 - exp(-pow(L * uFog.x, 1.6) * vec3(0.80, 0.98, 1.22)); // blue light gets lost first, so distance turns blue before it turns white
    f = max(f, vec3(clamp((uFog.y - wp.y) * uFog.z, 0.0, 1.0) * smoothstep(120.0, 420.0, L)));
    float s = pow(max(dot(d / max(L, 0.01), uSunDir), 0.0), 5.0);
    return mix(c, mix(uFogColor, uFogSun, s), f);
  }`;
// Thin needles fade out in the smaller copies of a texture. This keeps as much of them as there is up close.
export const KEEP = (w, h) => `{ vec2 q = vMapUv * vec2(${w.toFixed(1)}, ${h.toFixed(1)}), qx = dFdx(q), qy = dFdy(q); diffuseColor.a *= 1.0 + max(0.0, 0.5 * log2(max(dot(qx, qx), dot(qy, qy)) + 1e-6)) * 0.30; }`;
const LOD = 'uniform vec4 uLod; '; // appears from x to y, disappears from z to w (metres)
export const DITHER = 'float dith(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }';

// Swaps a chunk or a line in a shader, and complains when three.js has renamed it.
export function swap(src, find, put) { if (!src.includes(find)) { console.warn('Shader text not found:', find.slice(0, 60)); return src; } return src.replace(find, () => put); }

// o: { lod: Vector4, wind, thin (light passing through), capped (snow on top), packed (normal map with
//      roughness in blue), noFlip (both sides of a leaf use the same normal), still (left out of the motion blur), pars, color, normal, light, id }
export function shade(mat, o = {}) {
  const lod = { value: o.lod || new THREE.Vector4(-2, -1, 1e6, 1e6 + 1) };
  mat.userData.lod = lod;
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, G, { uLod: lod }, o.uniforms || {});
    if (o.capped) Object.assign(s.uniforms, { uSnowMap: { value: texture('snow_fine') } });
    let v = s.vertexShader, f = s.fragmentShader;
    v = swap(v, '#include <common>', `#include <common>\nvarying vec3 vW; varying float vTint; uniform float uTime; uniform vec3 uWind; ${o.vpars || ''}`);
    if (o.wind) v = swap(v, '#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
      { mat3 m = mat3(instanceMatrix); float k2 = dot(m[0], m[0]), ph = instanceMatrix[3].x * 1.7 + m[0].x * 9.0, hh = max(transformed.y, 0.0); vec3 wl = uWind * m / k2;
        float sway = 0.45 + 0.55 * sin(uTime * 1.3 + ph) + 0.25 * sin(uTime * 3.1 + ph * 2.0 + transformed.x);
        transformed += wl * sway * hh * hh * 0.0011;
        transformed.y += sin(uTime * 4.3 + ph + transformed.x * 2.0 + transformed.z * 1.6) * 0.008 * length(uWind) * length(transformed.xz); }
      #endif`);
    v = swap(v, '#include <project_vertex>', `${o.vmain || ''}\n#include <project_vertex>
      { vec4 wP = vec4(transformed, 1.0); vTint = 0.5;
      #ifdef USE_INSTANCING
        wP = instanceMatrix * wP; vTint = fract(instanceMatrix[3].x * 7.31 + instanceMatrix[0].x * 3.7);
      #endif
      vW = (modelMatrix * wP).xyz; }`);
    f = swap(f, '#include <common>', `#include <common>\nvarying vec3 vW; varying float vTint; uniform float uTime, uDetail, uGlint; uniform vec3 uSunCol, uSnowTint; uniform vec2 uShadeFar; ${LOD}${FOG}${DITHER}
      ${o.capped ? 'uniform sampler2D uSnowMap;' : ''} ${o.pars || ''}`);
    f = swap(f, '#include <clipping_planes_fragment>', `${o.lod ? `{ float dd = distance(vW, cameraPosition), h = dith(gl_FragCoord.xy); if (smoothstep(uLod.x, uLod.y, dd) <= h || smoothstep(uLod.z, uLod.w, dd) > h) discard; }` : ''}
      #include <clipping_planes_fragment>`);
    if (o.noFlip) f = swap(f, '#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0'));
    if (o.packed && mat.normalMap) f = swap(f, '#include <normal_fragment_maps>', `
      { vec3 q = texture2D(normalMap, vNormalMapUv).xyz; vec2 xy = (q.xy * 2.0 - 1.0) * normalScale; normal = normalize(tbn * vec3(xy, sqrt(max(1.0 - dot(xy, xy), 0.05)))); roughnessFactor = clamp(roughness * q.z, 0.04, 1.0); }`);
    if (o.capped) f = swap(f, '#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      { vec3 wn = inverseTransformDirection(normal, viewMatrix); vec3 q = texture2D(uSnowMap, vW.xz * 0.35).xyz; float k = smoothstep(${(o.capFrom ?? 0.42).toFixed(2)}, ${((o.capFrom ?? 0.42) + 0.22).toFixed(2)}, wn.y + (q.z - 0.5) * 0.7);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.83, 0.88, 0.95) * uSnowTint, k); roughnessFactor = mix(roughnessFactor, 0.72, k); metalnessFactor *= 1.0 - k; normal = normalize(mix(normal, nonPerturbedNormal, k * 0.8)); }`);
    if (o.color) f = swap(f, '#include <color_fragment>', `#include <color_fragment>\n${o.color}`);
    if (o.normal) f = swap(f, '#include <emissivemap_fragment>', `${o.normal}\n#include <emissivemap_fragment>`);
    if (o.occl) f = swap(f, '#include <aomap_fragment>', o.occl);
    // Light from behind shining through needles, cloth and fur
    f = swap(f, '#include <opaque_fragment>', `
      ${o.thin ? `{ float bk = pow(max(dot(normalize(vW - cameraPosition), uSunDir), 0.0), 3.0), sd = max(-dot(normal, (viewMatrix * vec4(uSunDir, 0.0)).xyz), 0.0); outgoingLight += diffuseColor.rgb * uSunCol * (bk * 0.55 + sd * 0.22) * ${o.thin.toFixed(2)}; }` : ''}
      ${o.light || ''}
      outgoingLight = haze(outgoingLight, vW);
      #include <opaque_fragment>
      ${o.still ? 'gl_FragColor.a = 0.0;' : ''}`);
    s.vertexShader = v; s.fragmentShader = f; mat.userData.shader = s;
  };
  mat.customProgramCacheKey = () => `sf|${o.id || ''}|${!!o.lod}${!!o.wind}${o.thin || 0}${!!o.capped}${o.capFrom || 0}${!!o.packed && !!mat.normalMap}${!!o.noFlip}${!!o.still}`;
  return mat;
}

// ---------------------------------------------------------------- The materials of the world
const cache = {};
export function dropMaterials() { for (const k in cache) { cache[k].dispose(); delete cache[k]; } } // after a change of the texture setting
export function worldMaterial(name, lod = null, detail = true) {
  const key = `${name}|${lod ? lod.toArray().join() : ''}|${detail}`; if (cache[key]) return cache[key];
  const S = (o) => new THREE.MeshStandardMaterial(o), nr = (n) => (detail ? texture(n) : null), one = new THREE.Vector2(1, 1);
  const make = {
    foliage: () => shade(S({ map: texture('foliage'), vertexColors: true, alphaTest: 0.42, side: THREE.DoubleSide, roughness: 0.86 }), { lod, wind: true, thin: 0.8, noFlip: true, id: 'fol', color: 'diffuseColor.rgb *= mix(vec3(0.82, 0.9, 0.84), vec3(1.12, 1.06, 0.98), vTint);' + KEEP(1024, 1024) }),
    bark: () => shade(S({ map: texture('bark_color'), normalMap: nr('bark_nr'), normalScale: one, vertexColors: true, roughness: 1 }), { lod, packed: true, wind: true, capped: true, capFrom: 0.5, id: 'bark' }),
    twig: () => shade(S({ vertexColors: true, roughness: 0.9 }), { lod, wind: true, capped: true, capFrom: 0.62, id: 'twig' }),
    grass: () => shade(S({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.85 }), { lod, wind: true, thin: 0.9, noFlip: true, id: 'grass' }),
    rock: () => shade(S({ map: texture('rock_color'), normalMap: nr('rock_nr'), normalScale: one, vertexColors: true, roughness: 1.05 }), { lod, packed: true, capped: true, id: 'rock' }),
    wood_cut: () => shade(S({ color: 0xc79a63, vertexColors: true, roughness: 0.85 }), { lod, id: 'cut' }),
    planks: () => shade(S({ map: texture('planks_color'), normalMap: nr('planks_nr'), normalScale: one, vertexColors: true, roughness: 1 }), { packed: true, capped: true, capFrom: 0.86, id: 'pl' }),
    ice: () => shade(S({ map: texture('ice_color'), normalMap: nr('ice_nr'), normalScale: one, vertexColors: true, roughness: 1, color: 0xd6f0ff }), { packed: true, thin: 1.2, capped: true, capFrom: 0.72, id: 'ice', light: `{ float rim = pow(1.0 - max(dot(normalize(vViewPosition), normal), 0.0), 2.5); outgoingLight += vec3(0.10, 0.32, 0.45) * rim * (0.35 + dot(uSunCol, vec3(0.2))); }` }),
    prop: () => shade(S({ vertexColors: true, roughness: 0.72 }), { id: 'prop' }),
    metal: () => shade(S({ vertexColors: true, color: 0x9aa4ae, roughness: 0.42, metalness: 0.85 }), { capped: true, capFrom: 0.75, id: 'met' }),
    snow: () => shade(S({ vertexColors: true, color: 0xe6eef8, roughness: 0.7 }), { id: 'snow' }),
    window: () => shade(S({ color: 0x2a1c10, emissive: 0xffa040, emissiveIntensity: 1.6, roughness: 0.3 }), { id: 'win' }),
  };
  const m = make[name](); m.name = name; m.shadowSide = THREE.DoubleSide; return (cache[key] = m);
}
