// One material for everything that is built from many small parts: riders, jet skis and props.
// Colour, roughness, metalness, lacquer, glow and the kind of surface (rubber, vinyl, weave,
// carbon, skin) are stored per vertex, and all pictures sit in one painted texture. A whole
// rider or jet ski is therefore a single draw call.
import * as THREE from 'three';
import { gfx, onGfx } from './gfx.js';
import { images, loaded, onLoaded } from './assets.js';

export const LAYER = { flat: 0, deck: 1, seat: 2, neoprene: 3, jersey: 4, carbon: 5, skin: 6 };
const LAYERS = [null, 'deck_mat', 'seat_vinyl', 'neoprene', 'jersey', 'carbon', 'skin'];
const ROUGHNESS = ['deck_mat', 'seat_vinyl']; // layers that also have a roughness picture
const STRENGTH = [0, 0.8, 0.4, 0.7, 0.8, 0.6, 1]; // how deep the relief of each layer looks

// ---------------------------------------------------------------- Surface detail (texture array)
const detail = { value: null };
let detailSize = 0;

function pixels(img, size) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = size;
  const g = cv.getContext('2d', { willReadFrequently: true });
  g.drawImage(img, 0, 0, size, size);
  return g.getImageData(0, 0, size, size).data;
}

// Skin pores: small dimples made from cells, as a normal map.
function pores(size, out, o) {
  const n = 34;
  const h = new Float32Array(size * size).fill(1);
  const rnd = (i, j, k) => { const s = Math.sin(((i + n) % n) * 127.1 + ((j + n) % n) * 311.7 + k * 74.7) * 43758.5; return s - Math.floor(s); };
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u = x / size * n, v = y / size * n, i = Math.floor(u), j = Math.floor(v);
    let d = 9;
    for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) {
      const du = i + a + rnd(i + a, j + b, 1) - u, dv = j + b + rnd(i + a, j + b, 2) - v;
      d = Math.min(d, du * du + dv * dv);
    }
    h[y * size + x] = Math.min(1, Math.sqrt(d) * 1.6);
  }
  const at = (x, y) => h[((y + size) % size) * size + ((x + size) % size)];
  const k = 0.13 * size / 512;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const p = o + (y * size + x) * 4;
    out[p] = 127.5 - (at(x + 1, y) - at(x - 1, y)) * 127 * k * 3;
    out[p + 1] = 127.5 + (at(x, y + 1) - at(x, y - 1)) * 127 * k * 3;
    out[p + 2] = 255;
    out[p + 3] = 120 + at(x, y) * 12;
  }
}

const pictures = LAYERS.flatMap((n) => (n && n !== 'skin' ? [`${n}_normal`, ...(ROUGHNESS.includes(n) ? [`${n}_roughness`] : [])] : []));

function setDetail(t, size) {
  if (detail.value) detail.value.dispose();
  detail.value = t;
  detailSize = size;
}

function buildDetail(size) {
  if (!size || detailSize === size) return;
  // Smooth surfaces until the pictures are here. They arrive after the main menu has opened.
  if (!loaded(pictures)) {
    if (detail.value) return;
    const blank = new THREE.DataArrayTexture(new Uint8Array(4 * LAYERS.length).map((_, i) => (i % 4 === 2 ? 255 : 128)), 1, 1, LAYERS.length);
    blank.needsUpdate = true;
    setDetail(blank, 0);
    return;
  }
  const data = new Uint8Array(size * size * 4 * LAYERS.length);
  LAYERS.forEach((name, i) => {
    const o = i * size * size * 4;
    if (name === 'skin') { pores(size, data, o); return; }
    const nrm = name && images[`${name}_normal`], rgh = name && images[`${name}_roughness`];
    const a = nrm ? pixels(nrm, size) : null, b = rgh ? pixels(rgh, size) : null;
    let mean = 128;
    if (b) { mean = 0; for (let k = 0; k < b.length; k += 4) mean += b[k]; mean /= b.length / 4; }
    for (let k = 0; k < size * size * 4; k += 4) {
      data[o + k] = a ? 128 + (a[k] - 128) * STRENGTH[i] : 128;
      data[o + k + 1] = a ? 128 + (a[k + 1] - 128) * STRENGTH[i] : 128;
      data[o + k + 2] = 255;
      data[o + k + 3] = b ? Math.min(255, b[k] / mean * 128) : 128;
    }
  });
  const t = new THREE.DataArrayTexture(data, size, size, LAYERS.length);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = gfx().anisotropy;
  t.needsUpdate = true;
  setDetail(t, size);
}
onLoaded((name) => { if (pictures.includes(name) && loaded(pictures) && live.size) buildDetail(gfx().surface); });

// ---------------------------------------------------------------- Material
const live = new Set();

function configure(m) {
  const g = gfx();
  buildDetail(g.surface);
  if (g.surface) m.defines.KIT_DETAIL = ''; else delete m.defines.KIT_DETAIL;
  if (g.skin) m.defines.KIT_SKIN = ''; else delete m.defines.KIT_SKIN;
  m.clearcoat = g.coat && m.userData.coat ? 1 : 0;
  m.needsUpdate = true;
}
onGfx(() => { for (const m of live) configure(m); });

const VERT_HEAD = `
attribute vec4 aSurf; attribute vec3 aDet;
varying vec4 vSurf; varying vec3 vDet;
`;
const FRAG_HEAD = `
varying vec4 vSurf; varying vec3 vDet;
#ifdef KIT_DETAIL
uniform highp sampler2DArray uDetail;
#endif
`;

export function kitMaterial(opts = {}) {
  const { coat = true, ...params } = opts;
  const m = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 1, metalness: 0, clearcoatRoughness: 0.07, ...params });
  m.defines = { ...m.defines };
  m.userData.coat = coat;
  m.onBeforeCompile = (s) => {
    s.uniforms.uDetail = detail;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>${VERT_HEAD}`)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSurf = aSurf; vDet = aDet;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>${FRAG_HEAD}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float kLayer = floor(vSurf.z * 15.0 + 0.5);
        vec4 kDet = vec4(0.5, 0.5, 1.0, 0.5);
        #ifdef KIT_DETAIL
          kDet = texture(uDetail, vec3(vDet.xy, kLayer));
        #endif`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(vSurf.x * kDet.a * 2.0, 0.04, 1.0);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vSurf.y;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        #ifdef KIT_DETAIL
          if (kLayer > 0.5) {
            vec3 q0 = dFdx(-vViewPosition), q1 = dFdy(-vViewPosition);
            vec2 s0 = dFdx(vDet.xy), s1 = dFdy(vDet.xy);
            vec3 p1 = cross(q1, normal), p0 = cross(normal, q0);
            vec3 T = p1 * s0.x + p0 * s1.x, B = p1 * s0.y + p0 * s1.y;
            float dt = max(dot(T, T), dot(B, B));
            float sc = dt == 0.0 ? 0.0 : inversesqrt(dt) * faceDirection;
            vec2 n2 = (kDet.xy * 2.0 - 1.0) * vec2(1.0, -1.0);
            normal = normalize(T * sc * n2.x + B * sc * n2.y + normal * sqrt(max(0.05, 1.0 - dot(n2, n2))));
          }
        #endif`)
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * vDet.z;')
      .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
        #ifdef USE_CLEARCOAT
          material.clearcoat *= vSurf.w;
        #endif`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        #if defined(KIT_SKIN) && NUM_DIR_LIGHTS > 0
          if (kLayer == 6.0) {
            // Light that enters the skin comes out a little further on: warm edges in the shade.
            float nl = dot(normal, directionalLights[0].direction);
            float glow = smoothstep(-0.45, 0.1, nl) * (1.0 - smoothstep(0.0, 0.55, nl));
            float rim = pow(1.0 - saturate(dot(normal, normalize(vViewPosition))), 3.0) * saturate(0.4 - nl);
            reflectedLight.directDiffuse += directionalLights[0].color * diffuseColor.rgb * vec3(0.16, 0.045, 0.02) * (glow + rim);
          }
        #endif`);
  };
  m.customProgramCacheKey = () => 'kit';
  configure(m);
  live.add(m);
  m.addEventListener('dispose', () => live.delete(m));
  return m;
}

// ---------------------------------------------------------------- Merging parts
// part:  { n, index, pos, nor, uv, uv1, col, si, sw, morphs } from assets.js
// style: { color: THREE.Color | [r, g, b], rough, metal, layer, coat, glow, det, det1, uv: (u, v, out) => {}, morphs: { name: weight }, keep: (x, y, z) => bool }
const uvTmp = [0, 0];
export function mergeParts(list, flatUV = [0, 0]) {
  let nv = 0, ni = 0, skinned = false;
  const idx = list.map(([p, s]) => {
    let ix = p.index;
    if (s.flip) { ix = ix.slice(); for (let i = 0; i < ix.length; i += 3) { const a = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = a; } }
    if (s.double) { const o = []; for (let i = 0; i < ix.length; i += 3) o.push(ix[i], ix[i + 1], ix[i + 2], ix[i], ix[i + 2], ix[i + 1]); ix = o; }
    if (s.keep) {
      const ok = new Uint8Array(p.n);
      for (let i = 0; i < p.n; i++) ok[i] = s.keep(p.pos[i * 3], p.pos[i * 3 + 1], p.pos[i * 3 + 2]) ? 1 : 0;
      const out = [];
      for (let i = 0; i < ix.length; i += 3) if (ok[ix[i]] && ok[ix[i + 1]] && ok[ix[i + 2]]) out.push(ix[i], ix[i + 1], ix[i + 2]);
      ix = out;
    }
    nv += p.n; ni += ix.length; skinned = skinned || !!p.si;
    return ix;
  });
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), uv = new Float32Array(nv * 2);
  const col = new Float32Array(nv * 3), surf = new Uint8Array(nv * 4), det = new Float32Array(nv * 3);
  const si = skinned ? new Uint8Array(nv * 4) : null, sw = skinned ? new Uint16Array(nv * 4) : null;
  const index = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
  let v = 0, f = 0;
  list.forEach(([p, s], k) => {
    pos.set(p.pos, v * 3);
    nor.set(p.nor, v * 3);
    if (s.flip) for (let i = v * 3; i < (v + p.n) * 3; i++) nor[i] = -nor[i];
    if (s.morphs && p.morphs) {
      for (const name in s.morphs) {
        const d = p.morphs[name], w = s.morphs[name];
        if (d && w) for (let i = 0; i < d.length; i++) pos[v * 3 + i] += d[i] * w;
      }
    }
    const c = s.color ? (s.color.isColor ? [s.color.r, s.color.g, s.color.b] : s.color) : [1, 1, 1];
    const sf = [s.rough ?? 0.6, s.metal ?? 0, (s.layer ?? 0) / 15, s.coat ?? 0].map((x) => Math.round(Math.min(1, Math.max(0, x)) * 255));
    for (let i = 0; i < p.n; i++) {
      const a = v + i;
      const ao = p.col;
      col[a * 3] = c[0] * (ao ? ao[i * 3] : 1); col[a * 3 + 1] = c[1] * (ao ? ao[i * 3 + 1] : 1); col[a * 3 + 2] = c[2] * (ao ? ao[i * 3 + 2] : 1);
      surf.set(sf, a * 4);
      if (s.uv && p.uv) { s.uv(p.uv[i * 2], p.uv[i * 2 + 1], uvTmp); uv[a * 2] = uvTmp[0]; uv[a * 2 + 1] = uvTmp[1]; }
      else { uv[a * 2] = flatUV[0]; uv[a * 2 + 1] = flatUV[1]; }
      const du = s.det1 && p.uv1 ? p.uv1 : p.uv, ds = s.det1 || s.det || 0;
      if (du && ds) { det[a * 3] = du[i * 2] * ds; det[a * 3 + 1] = du[i * 2 + 1] * ds; }
      det[a * 3 + 2] = s.glow || 0;
    }
    if (skinned && p.si) { si.set(p.si, v * 4); sw.set(p.sw, v * 4); }
    const ix = idx[k];
    for (let i = 0; i < ix.length; i++) index[f + i] = ix[i] + v;
    v += p.n; f += ix.length;
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('aSurf', new THREE.BufferAttribute(surf, 4, true));
  g.setAttribute('aDet', new THREE.BufferAttribute(det, 3));
  if (skinned) {
    g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4));
    g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4, true));
  }
  g.setIndex(new THREE.BufferAttribute(index, 1));
  return g;
}
