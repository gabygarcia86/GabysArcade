// The surface library: one pair of texture arrays that every prop, building, rock and character shares.
// A vertex says which layer it uses, how rough and metallic it is and what color it's tinted, so a whole
// block of houses, or a full suit of armour, is a single draw call.
//   color array:  tintable color in RGB
//   pack array:   normal X, normal Y, roughness, height
// The files come from blender/pipeline/surfaces.py. A layer that hasn't arrived yet is plain grey.
import * as THREE from 'three';

// name: [metres per tile, roughness multiplier]
const LIST = {
  plain: [1, 1], dirt: [2.6, 1], grass: [2.3, 1], litter: [2.4, 1], rock: [3.2, 1], snow: [3.4, 1], pave: [3.4, 0.95],
  gravel: [1.5, 1], granite: [2.2, 1], ishigaki: [4, 1], planks: [1.9, 0.95], beam: [1.1, 0.95], thatch: [2, 1],
  bark: [1.1, 1], plaster: [3, 1], cloth: [0.7, 1], iron: [1.4, 0.85], ash: [2.6, 1], kawara: [1.2, 0.95],
  kozane: [0.36, 1], lacquer: [0.8, 1], steel: [0.6, 1], skin: [0.3, 1], brocade: [0.5, 1], washi: [0.9, 1],
  rope: [0.22, 1], leather: [0.35, 1],
};
export const SURFACES = Object.keys(LIST);
export const LAYER = Object.fromEntries(SURFACES.map((n, i) => [n, i]));
export const TILE = Object.fromEntries(SURFACES.map((n) => [n, LIST[n][0]]));
export const ROUGH = Object.fromEntries(SURFACES.map((n) => [n, LIST[n][1]]));
export const surfaceUrl = (name, set, part) => `assets/textures/surfaces/${set}/${name}_${part}.webp`;

// Uniform objects shared by every patched material.
export const SurfaceUniforms = {
  uSurfC: { value: null }, uSurfP: { value: null },
  uNormalK: { value: 1 },
  uWet: { value: 0 }, // 0 dry .. 1 pouring rain
  uCover: { value: new THREE.Vector4(1, 1, 1, 0) }, // snow or moss color, and its amount
  uCoverP: { value: new THREE.Vector4(0.5, 5, 0, 0) }, // slope threshold, layer
  uGlowK: { value: 1 },
};

const N = SURFACES.length;
let size = 0;
let colorTex = null, packTex = null;
const have = new Map(); // name -> texture size it was unpacked at

function makeArray(s, srgb) {
  const data = new Uint8Array(s * s * 4 * N);
  const px = srgb ? 0xffaaaaaa : 0x80c88080;
  new Uint32Array(data.buffer).fill(px);
  const t = new THREE.DataArrayTexture(data, s, s, N);
  t.format = THREE.RGBAFormat;
  t.type = THREE.UnsignedByteType;
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true;
  t.onUpdate = () => { t.userData.sent = true; };
  t.needsUpdate = true;
  return t;
}

// (Re)creates the arrays for a preset. Returns true if the layers have to be filled again.
export function setSurfaceSize(s, anisotropy = 1) {
  if (colorTex) {
    for (const t of [colorTex, packTex]) if (t.anisotropy !== anisotropy) { t.anisotropy = anisotropy; t.needsUpdate = true; }
  }
  if (s === size) return false;
  if (colorTex) { colorTex.dispose(); packTex.dispose(); }
  size = s;
  colorTex = makeArray(s, true);
  packTex = makeArray(s, false);
  colorTex.anisotropy = packTex.anisotropy = anisotropy;
  SurfaceUniforms.uSurfC.value = colorTex;
  SurfaceUniforms.uSurfP.value = packTex;
  have.clear();
  return true;
}
export const surfaceSize = () => size;
export const hasSurface = (name) => name === 'plain' || have.has(name);

let canvas = null, ctx = null;
async function pixels(blob, w, h) {
  const bmp = await createImageBitmap(blob, { colorSpaceConversion: 'none' }).catch(() => createImageBitmap(blob));
  if (!canvas) { canvas = document.createElement('canvas'); ctx = canvas.getContext('2d', { willReadFrequently: true }); }
  canvas.width = w; canvas.height = h;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(bmp, 0, 0, w, h);
  if (bmp.close) bmp.close();
  return ctx.getImageData(0, 0, w, h).data;
}

// Unpacks one downloaded surface into its layer.
export async function putSurface(name, colorBlob, packBlob) {
  const s = size, layer = LAYER[name];
  if (layer == null || have.has(name)) return;
  const c = await pixels(colorBlob, s, s);
  if (s !== size) return; // The preset changed meanwhile.
  const off = layer * s * s * 4;
  colorTex.image.data.set(c, off);
  const p = await pixels(packBlob, s * 2, s * 2);
  if (s !== size) return;
  const out = packTex.image.data;
  for (let y = 0; y < s; y++) {
    let a = y * s * 2 * 4, b = a + s * 4, d = (y + s) * s * 2 * 4, e = d + s * 4, o = off + y * s * 4;
    for (let x = 0; x < s; x++, a += 4, b += 4, d += 4, e += 4, o += 4) { out[o] = p[a]; out[o + 1] = p[b]; out[o + 2] = p[d]; out[o + 3] = p[e]; }
  }
  have.set(name, s);
  // Until the whole array has been sent once, sending single layers would leave the others empty.
  for (const t of [colorTex, packTex]) { if (t.userData.sent) t.addLayerUpdate(layer); t.needsUpdate = true; }
}

// ------------------------------------------------------------------ shader
export const SURF_VERT_PARS = `
attribute vec4 aTint; // square root of the color, and how strongly it glows
attribute vec4 aSurf; // layer, roughness, metalness, sway
varying vec2 vSuv; varying vec4 vTint; flat varying vec4 vSurf; varying vec3 vWPos;`;
export const SURF_VERT = `
vSuv = uv; vTint = vec4(aTint.rgb * aTint.rgb, aTint.a * 4.0); vSurf = vec4(floor(aSurf.x * 255.0 + 0.5), aSurf.y * 2.0, aSurf.z, aSurf.w);`;
export const SURF_FRAG_PARS = `
uniform highp sampler2DArray uSurfC; uniform highp sampler2DArray uSurfP;
uniform float uNormalK, uWet, uGlowK; uniform vec4 uCover, uCoverP;
varying vec2 vSuv; varying vec4 vTint; flat varying vec4 vSurf; varying vec3 vWPos;
float sfH(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float sfN(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(sfH(i), sfH(i + vec2(1, 0)), f.x), mix(sfH(i + vec2(0, 1)), sfH(i + vec2(1, 1)), f.x), f.y); }
// Tilts a normal by a tangent-space slope, using the screen-space direction of the texture axes.
vec3 sfBump(vec3 n, vec3 vp, vec2 uv, vec2 slope){
  vec3 q0 = dFdx(vp), q1 = dFdy(vp); vec2 s0 = dFdx(uv), s1 = dFdy(uv);
  vec3 q1p = cross(q1, n), q0p = cross(n, q0);
  vec3 T = q1p * s0.x + q0p * s1.x, B = q1p * s0.y + q0p * s1.y;
  float d = max(dot(T, T), dot(B, B));
  float k = d == 0.0 ? 0.0 : inversesqrt(d);
  return normalize(n + (T * slope.x - B * slope.y) * k);
}`;

// Makes a MeshStandardMaterial draw with the library. opts:
//   back: strength of light shining through, sway: moves in the wind, cover: takes snow or moss,
//   vertPars, vert, fragPars, color, emissive, uniforms: GLSL hooks for characters.
export function useSurfaces(mat, opts = {}) {
  mat.userData.surfaces = opts;
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, SurfaceUniforms, opts.uniforms || {});
    let vs = shader.vertexShader.replace('#include <common>', `#include <common>\n${SURF_VERT_PARS}\n${opts.vertPars || ''}`)
      .replace('#include <uv_vertex>', `#include <uv_vertex>\n${SURF_VERT}\n${opts.vert || ''}`);
    vs = opts.project ? vs.replace('#include <project_vertex>', opts.project) : vs.replace('#include <project_vertex>', `#include <project_vertex>
      { vec4 wq = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
        wq = instanceMatrix * wq;
      #endif
      vWPos = (modelMatrix * wq).xyz; }`);
    shader.vertexShader = vs;
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${SURF_FRAG_PARS}\n${opts.fragPars || ''}`)
      .replace('#include <map_fragment>', `
        vec4 sfC = texture(uSurfC, vec3(vSuv, vSurf.x));
        vec4 sfP = texture(uSurfP, vec3(vSuv, vSurf.x));
        diffuseColor.rgb = vTint.rgb * sfC.rgb * 2.5;
        ${opts.color || ''}
        float sfCov = 0.0;
        #ifdef SF_COVER
        if (uCover.a > 0.0) {
          vec3 wn = inverseTransformDirection(normalize(vNormal), viewMatrix);
          float nn = sfN(vWPos.xz * 1.7 + vWPos.y) * 0.6 + sfN(vWPos.xz * 6.1) * 0.4;
          sfCov = smoothstep(uCoverP.x, uCoverP.x + 0.22, wn.y + (nn - 0.5) * 0.7 + (sfP.a - 0.5) * 0.35) * uCover.a * (1.0 - clamp(vTint.a, 0.0, 1.0)) * (1.0 - vSurf.w); // things that are walked on stay bare
          vec3 cc = uCover.rgb * texture(uSurfC, vec3(vWPos.xz * 0.35, uCoverP.y)).rgb * 2.5;
          diffuseColor.rgb = mix(diffuseColor.rgb, cc, sfCov);
        }
        #endif
        float sfWet = 0.0;
        #ifdef SF_WET
        if (uWet > 0.0) {
          vec3 wn2 = inverseTransformDirection(normalize(vNormal), viewMatrix);
          sfWet = uWet * (0.55 + 0.45 * clamp(wn2.y, 0.0, 1.0)) * (0.75 + 0.5 * sfN(vWPos.xz * 0.8 + vWPos.y * 2.0));
          diffuseColor.rgb *= 1.0 - 0.45 * min(sfWet, 1.0);
        }
        #endif`)
      .replace('#include <color_fragment>', '')
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor = clamp(sfP.b * vSurf.y, 0.05, 1.0);
        roughnessFactor = mix(roughnessFactor, 0.92, sfCov);
        roughnessFactor = mix(roughnessFactor, 0.16 + 0.25 * sfP.b, min(sfWet, 1.0) * 0.8);`)
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vSurf.z * (1.0 - sfCov);')
      .replace('#include <normal_fragment_maps>', `
        #ifdef SF_NORMALS
          normal = sfBump(normal, -vViewPosition, vSuv, (sfP.rg * 2.0 - 1.0) * uNormalK * (1.0 - 0.7 * sfCov) * faceDirection);
        #endif`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += vTint.rgb * sfC.rgb * 2.5 * vTint.a * uGlowK;
        ${opts.emissive || ''}`);
    if (opts.back) shader.fragmentShader = shader.fragmentShader.replace('#include <lights_fragment_end>', backlight(opts.back));
  };
  const key = `tls-surf-${opts.name || ''}-${opts.back || 0}-${opts.sway ? 1 : 0}`;
  mat.customProgramCacheKey = () => key;
  mat.defines = { ...(mat.defines || {}), ...(opts.cover ? { SF_COVER: '' } : {}), ...(opts.wet ? { SF_WET: '' } : {}), ...(opts.normals !== false ? { SF_NORMALS: '' } : {}) };
  return mat;
}

// Light that comes through leaves, cloth and paper when the sun is behind them.
export const backlight = (k) => `#include <lights_fragment_end>
  #if NUM_DIR_LIGHTS > 0
  {
    vec3 sL = directionalLights[0].direction;
    float thr = clamp(dot(-geometryNormal, sL), 0.0, 1.0) * 0.45 + pow(clamp(dot(geometryViewDir, -sL), 0.0, 1.0), 5.0) * 1.1;
    vec3 dc = diffuseColor.rgb;
    reflectedLight.directDiffuse += directionalLights[0].color * (dc * dc * 1.6 + dc * 0.35) * thr * ${typeof k === 'number' ? k.toFixed(2) : k} * RECIPROCAL_PI;
  }
  #endif`;
