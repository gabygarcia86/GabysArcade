// Environment art: shared materials, a static batcher that merges props into a few draw calls per
// area, the prop library (houses, temples, trees, gates, walls...) built from the Blender kit, and the
// terrain. Sky and mountains are in atmosphere.js, water in water.js, fire and smoke in fire.js.
import * as THREE from 'three';
import { G, xf } from './models.js';
import { DEG, rng, clamp, lerp, fbm2, noise2, smoothstep } from './utils.js';
import { Shared, SWAY_PARS, swayUniforms, swayProject } from './shared.js';
import { useSurfaces, backlight, SurfaceUniforms, LAYER, TILE } from './surfaces.js';
import { kitPiece, cellUv } from './kit.js';
import { images } from './assets.js';

export { Shared };

// ------------------------------------------------------------------ materials
let foliageTex = null;
export function foliageTexture(anisotropy = 4) {
  if (!foliageTex) {
    foliageTex = new THREE.Texture(images.foliage || document.createElement('canvas'));
    foliageTex.colorSpace = THREE.SRGBColorSpace;
    foliageTex.anisotropy = anisotropy;
    foliageTex.needsUpdate = true;
  }
  return foliageTex;
}

// How far away grass has shrunk to nothing.
export const Fade = { value: new THREE.Vector2(45, 62) };

const LEAF_PARS = `attribute vec4 aTint; attribute vec4 aSurf; varying vec3 vLeaf; ${SWAY_PARS} uniform vec2 uFade;`;
// Grass (aSurf.z = 1) sinks into the ground with distance, so far tufts cost no pixels.
const LEAF_VERT = `#include <begin_vertex>
  vLeaf = aTint.rgb * aTint.rgb;
  #ifdef USE_INSTANCING
    if (aSurf.z > 0.5) { vec3 ip = (modelMatrix * vec4(instanceMatrix[3].xyz, 1.0)).xyz; transformed *= 1.0 - smoothstep(uFade.x, uFade.y, distance(ip, cameraPosition)); }
  #endif`;

function foliageMaterial(d) {
  const map = foliageTexture(d.anisotropy);
  const m = new THREE.MeshStandardMaterial({ map, alphaTest: 0.42, side: THREE.DoubleSide, roughness: 0.78, metalness: 0, envMapIntensity: 0.7 });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, swayUniforms, { uFade: Fade, uCover: SurfaceUniforms.uCover, uWet: SurfaceUniforms.uWet, uLeafCover: m.userData.cover });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\n${LEAF_PARS} varying vec3 vWPos; varying float vUpN, vTuft; attribute vec3 aGround;`)
      // Grass takes its light from the ground it stands on, so a dark slope has dark grass.
      .replace('#include <defaultnormal_vertex>', `#include <defaultnormal_vertex>
        vTuft = step(0.1, dot(aGround, aGround)); if (vTuft > 0.5) transformedNormal = normalize(normalMatrix * aGround);`)
      .replace('#include <begin_vertex>', LEAF_VERT)
      .replace('#include <project_vertex>', swayProject('aSurf.w') + '\n vUpN = normal.y;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vLeaf; varying vec3 vWPos; varying float vUpN, vTuft; uniform vec4 uCover; uniform float uWet, uLeafCover;`)
      // Small mipmaps lose coverage and trees would thin out with distance, so the cutoff follows them.
      .replace('#include <map_fragment>', `
        vec4 leafC = texture2D(map, vMapUv);
        vec2 lt = vMapUv * vec2(textureSize(map, 0)); vec2 ldx = dFdx(lt), ldy = dFdy(lt);
        float lod = max(0.0, 0.5 * log2(max(dot(ldx, ldx), dot(ldy, ldy))));
        leafC.a *= 1.0 + lod * 0.30;
        diffuseColor *= vec4(leafC.rgb * vLeaf, leafC.a);
        float snowy = uLeafCover * smoothstep(0.25, 0.75, vUpN + leafC.g * 0.25 - 0.1);
        diffuseColor.rgb = mix(diffuseColor.rgb, uCover.rgb * (0.75 + 0.3 * leafC.g), snowy);`)
      .replace('float faceDirection = gl_FrontFacing ? 1.0 : - 1.0;', 'float faceDirection = 1.0;')
      .replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
        normal = normalize(vNormal);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(roughness, 0.35, uWet * 0.7);')
      .replace('#include <lights_fragment_end>', backlight('(0.85 * mix(1.0, smoothstep(-0.1, 0.35, dot(geometryNormal, sL)), vTuft))'));
  };
  m.userData.cover = { value: 0 };
  m.customProgramCacheKey = () => 'tls-leaf';
  // Leaf-shaped, moving shadows.
  const depth = new THREE.MeshDepthMaterial({ map, alphaTest: 0.42, side: THREE.DoubleSide });
  depth.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, swayUniforms, { uFade: Fade });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\n${LEAF_PARS}`).replace('#include <begin_vertex>', LEAF_VERT)
      .replace('#include <project_vertex>', swayProject('aSurf.w', ''));
  };
  depth.customProgramCacheKey = () => 'tls-leaf-depth';
  m.userData.depth = depth;
  return m;
}

// d: the detail row of config.js. cover: { color, amount, from, layer } puts snow or moss on what faces up.
export function makeEnvMaterials({ wet = 0, glowBoost = 1, cover = null, detail: d } = {}) {
  SurfaceUniforms.uWet.value = wet;
  SurfaceUniforms.uGlowK.value = glowBoost;
  const c = cover ? new THREE.Color(cover.color) : new THREE.Color(1, 1, 1);
  SurfaceUniforms.uCover.value.set(c.r, c.g, c.b, cover ? cover.amount ?? 1 : 0);
  SurfaceUniforms.uCoverP.value.set(cover ? cover.from ?? 0.5 : 0.5, LAYER[(cover && cover.layer) || 'snow'], 0, 0);
  const normals = d.normals, on = { cover: !!cover, wet: !!wet, normals };
  const solid = useSurfaces(new THREE.MeshStandardMaterial({ roughness: 1, metalness: 1 }), { name: 'solid', ...on });
  const cloth = useSurfaces(new THREE.MeshStandardMaterial({ roughness: 1, metalness: 1, side: THREE.DoubleSide }), {
    name: 'cloth', normals, wet: !!wet, back: 0.9, sway: true, vertPars: SWAY_PARS, uniforms: swayUniforms, project: swayProject('aSurf.w * 1.6'),
  });
  const ice = useSurfaces(new THREE.MeshStandardMaterial({ roughness: 1, metalness: 1, transparent: true, opacity: 0.86, envMapIntensity: 1.6 }), {
    name: 'ice', normals, back: 1.4,
    emissive: 'totalEmissiveRadiance += vec3(0.05, 0.12, 0.17) * pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 2.0);',
  });
  const foliage = foliageMaterial(d);
  if (cover && cover.leaves) foliage.userData.cover.value = cover.leaves;
  return { solid, cloth, foliage, ice };
}

// ------------------------------------------------------------------ static batching
// Which merged mesh a surface belongs to, and how it looks when nothing else is asked for.
const CLOTH_SLOTS = new Set(['flag', 'mon', 'noren', 'bib', 'paper', 'fin', 'petal', 'stamen', 'fletch']);
const kindOf = (surface, slot) => (surface === 'leaf' ? 'foliage' : slot === 'ice' ? 'ice' : CLOTH_SLOTS.has(slot) ? 'cloth' : 'solid');
const METAL = { iron: 0.75, steel: 1 };
const SLOT = {
  wood: { color: 0x7a5a3e }, dark: { color: 0x3d2b1f }, plaster: { color: 0xd9ceb6 }, stone: { color: 0x8c877d }, roof: { color: 0x474d55 },
  shoji: { color: 0xe9dfc6 }, door: { color: 0x54402e }, noren: { color: 0x2c3c5c }, bamboo: { color: 0xa79a5c }, clay: { color: 0x9c6547 },
  firewood: { color: 0x7a624a }, rope: { color: 0xb8a070 }, char: { color: 0x1b1715 }, roofchar: { color: 0x2c2622 }, straw: { color: 0xc6a661 },
  coal: { color: 0xff6a20, glow: 3 }, gold: { color: 0xd0a548, rough: 0.8 }, bronze: { color: 0x7d6a45, rough: 1 }, iron: { color: 0x4a4a4f }, hoop: { color: 0x8a7448 },
  steel: { color: 0xb9bec6 }, red: { color: 0xa8322a }, hole: { color: 0x0b0908 }, paper: { color: 0xf2eee2 }, light: { color: 0xffb764, glow: 3 },
  lantern: { color: 0xe0512c, glow: 1.6 }, offering: { color: 0xb3261e }, water: { color: 0x0f1a1c, rough: 0.25 }, bib: { color: 0xb3261e }, flag: { color: 0x8c1420 },
  mon: { color: 0xe8e2d2 }, ice: { color: 0xc4e4f2, rough: 0.5, metal: 0.05 }, snow: { color: 0xeef3f8 }, bark: { color: 0x54453a }, mark: { color: 0xffc040, glow: 2 },
  lacquer: { color: 0x7a2f20 }, wrap: { color: 0x26262c }, pad: { color: 0x4c7a3c }, petal: { color: 0xf3c0d0 }, stamen: { color: 0xe8c850 },
  fish: { color: 0xff7a2a }, fin: { color: 0xffe0c0 }, fletch: { color: 0xe8e2d2 },
};
const FACE_UP = { needle: 0x3c5a34, fir: 0x2c4a34, leaf: 0xf3b0c8, maple: 0xb8482a, bush: 0x4a6a38, bamboo: 0x7c9a44 };

// Turns a piece's slot into color, shine and glow. o.tints: { slot: hex or { color, glow, rough, metal } or null }.
export function dress(part, o = {}) {
  const t = o.tints && part.slot in o.tints ? o.tints[part.slot] : undefined;
  if (t === null) return null;
  const base = part.surface === 'leaf' ? { color: FACE_UP[part.slot] } : SLOT[part.slot] || { color: 0x888888 };
  const over = t === undefined ? {} : typeof t === 'object' ? t : { color: t };
  const d = { rough: 1, metal: METAL[part.surface] || 0, ...base, ...over };
  if (o.dim) d.color = col(d.color, d.glow ? 1 : o.dim);
  return d;
}

const _p = new THREE.Vector3(), _n = new THREE.Vector3(), _c = new THREE.Color(), _cap = new THREE.Color(), _nm = new THREE.Matrix3();
const u8 = (v) => (v <= 0 ? 0 : v >= 1 ? 255 : Math.round(v * 255));

export class Batch {
  constructor(materials, chunk = 40, seed = 3) {
    this.materials = materials;
    this.chunk = chunk;
    this.buckets = new Map();
    this.r = rng(seed);
    this.full = true; // use the full-detail kit near the path
  }
  // part: kit vertex data. m: world matrix. d: { color, glow, rough, metal, sway(x, y, z), cap }
  add(part, m, d, kind, center) {
    const key = `${kind}|${Math.floor(center.x / this.chunk)},${Math.floor(center.z / this.chunk)}`;
    let list = this.buckets.get(key);
    if (!list) this.buckets.set(key, (list = []));
    list.push({ part, m: m.clone(), d });
  }
  build(shadows = true) {
    const group = new THREE.Group();
    group.name = 'static-batch';
    for (const [key, list] of this.buckets) {
      const kind = key.split('|')[0];
      let n = 0, ni = 0;
      for (const e of list) { n += e.part.n; ni += e.part.index.length; }
      const pos = new Float32Array(n * 3), nor = new Int8Array(n * 4), uv = new Float32Array(n * 2), tint = new Uint8Array(n * 4), surf = new Uint8Array(n * 4), index = n > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
      let o = 0, oi = 0;
      for (const { part: p, m, d } of list) {
        _nm.getNormalMatrix(m);
        const e = m.elements, flip = m.determinant() < 0;
        const us = kind === 'foliage' ? 1 : Math.cbrt(Math.abs(m.determinant())); // keeps the grain the same size on scaled pieces
        _c.set(d.color);
        const cap = d.cap ? _cap.set(d.cap.color) : null, capAt = d.cap ? d.cap.from ?? 0.55 : 0;
        const glow = u8((d.glow || 0) / 4), rough = u8((d.rough ?? 1) / 2), metal = u8(d.metal || 0);
        for (let i = 0; i < p.n; i++) {
          const x = p.pos[i * 3], y = p.pos[i * 3 + 1], z = p.pos[i * 3 + 2], k = o + i;
          const wx = e[0] * x + e[4] * y + e[8] * z + e[12], wy = e[1] * x + e[5] * y + e[9] * z + e[13], wz = e[2] * x + e[6] * y + e[10] * z + e[14];
          pos[k * 3] = wx; pos[k * 3 + 1] = wy; pos[k * 3 + 2] = wz;
          _n.set(p.nor[i * 3], p.nor[i * 3 + 1], p.nor[i * 3 + 2]).applyMatrix3(_nm).normalize();
          nor[k * 4] = _n.x * 127; nor[k * 4 + 1] = _n.y * 127; nor[k * 4 + 2] = _n.z * 127;
          uv[k * 2] = p.uv[i * 2] * us; uv[k * 2 + 1] = p.uv[i * 2 + 1] * us;
          let r = _c.r, g = _c.g, b = _c.b;
          if (cap) { const t = smoothstep(capAt, capAt + 0.3, _n.y + noise2(wx * 2.1, wz * 2.1) * 0.3); r += (cap.r - r) * t; g += (cap.g - g) * t; b += (cap.b - b) * t; }
          tint[k * 4] = u8(Math.sqrt(r * p.shade[i * 3])); tint[k * 4 + 1] = u8(Math.sqrt(g * p.shade[i * 3 + 1])); tint[k * 4 + 2] = u8(Math.sqrt(b * p.shade[i * 3 + 2])); tint[k * 4 + 3] = glow;
          surf[k * 4] = p.layer; surf[k * 4 + 1] = rough; surf[k * 4 + 2] = metal; surf[k * 4 + 3] = d.sway ? u8(d.sway(x, y, z)) : 0;
        }
        const ix = p.index;
        for (let i = 0; i < ix.length; i += 3) { index[oi + i] = ix[i] + o; index[oi + i + 1] = ix[i + (flip ? 2 : 1)] + o; index[oi + i + 2] = ix[i + (flip ? 1 : 2)] + o; }
        o += p.n; oi += ix.length;
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      geo.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true));
      geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      geo.setAttribute('aTint', new THREE.BufferAttribute(tint, 4, true));
      geo.setAttribute('aSurf', new THREE.BufferAttribute(surf, 4, true));
      geo.setIndex(new THREE.BufferAttribute(index, 1));
      geo.computeBoundingSphere();
      const mat = this.materials[kind];
      const mesh = new THREE.Mesh(geo, mat);
      mesh.castShadow = shadows && kind !== 'ice';
      mesh.receiveShadow = true;
      if (mat.userData.depth) mesh.customDepthMaterial = mat.userData.depth;
      mesh.matrixAutoUpdate = false;
      group.add(mesh);
    }
    this.buckets.clear();
    return group;
  }
}

// ------------------------------------------------------------------ shapes made in code
// Turns a geometry into a kit part: texture coordinates in metres, projected from the main side.
// grain: the axis (0 x, 1 y, 2 z) that wood runs along.
export function partOf(g, surface, grain = null, off = 0) {
  const p = g.attributes.position, q = g.attributes.normal, n = p.count, t = TILE[surface] || 1;
  const uv = new Float32Array(n * 2), pos = new Float32Array(n * 3), nor = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), nx = q.getX(i), ny = q.getY(i), nz = q.getZ(i);
    const ax = Math.abs(nx), ay = Math.abs(ny), az = Math.abs(nz);
    let u, v, ua;
    if (ay >= ax && ay >= az) { u = x; v = -z; ua = 0; } else if (ax >= az) { u = nx < 0 ? z : -z; v = y; ua = 2; } else { u = nz > 0 ? x : -x; v = y; ua = 0; }
    if (grain !== null && ua === grain) [u, v] = [v, u];
    uv[i * 2] = u / t + off; uv[i * 2 + 1] = v / t + off * 0.7;
    pos.set([x, y, z], i * 3); nor.set([nx, ny, nz], i * 3);
  }
  let index = g.index ? g.index.array : null;
  if (!index) { index = new Uint32Array(n); for (let i = 0; i < n; i++) index[i] = i; }
  return { surface, slot: '', layer: LAYER[surface] ?? 0, n, index, pos, nor, uv, shade: new Float32Array(n * 3).fill(1) };
}

// A box with worn, rounded edges: 44 triangles, and the edges catch the light.
export function beamBox(w, h, d, b = 0.02) {
  b = Math.min(b, w * 0.3, h * 0.3, d * 0.3);
  const H = [w / 2, h / 2, d / 2], pos = [], nor = [], idx = [], id = {};
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) for (let a = 0; a < 3; a++) {
    const s = [sx, sy, sz], n = [0, 0, 0]; n[a] = s[a];
    id[`${sx},${sy},${sz},${a}`] = pos.length / 3;
    for (let k = 0; k < 3; k++) pos.push(s[k] * (H[k] - (k === a ? 0 : b)));
    nor.push(...n);
  }
  const tri = (a, b2, c, out) => {
    const P = (i) => [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]], A = P(a), B = P(b2), C = P(c);
    const u = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], v = [C[0] - A[0], C[1] - A[1], C[2] - A[2]];
    const d2 = (u[1] * v[2] - u[2] * v[1]) * out[0] + (u[2] * v[0] - u[0] * v[2]) * out[1] + (u[0] * v[1] - u[1] * v[0]) * out[2];
    if (d2 > 0) idx.push(a, b2, c); else idx.push(a, c, b2);
  };
  const I = (s, a) => id[`${s[0]},${s[1]},${s[2]},${a}`];
  for (let a = 0; a < 3; a++) for (const s of [-1, 1]) {
    const o = [1, 2].map((k) => (a + k) % 3), v = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([p, q]) => { const t = [0, 0, 0]; t[a] = s; t[o[0]] = p; t[o[1]] = q; return I(t, a); });
    const out = [0, 0, 0]; out[a] = s;
    tri(v[0], v[1], v[2], out); tri(v[0], v[2], v[3], out);
  }
  for (let e = 0; e < 3; e++) for (const p of [-1, 1]) for (const q of [-1, 1]) {
    const a = (e + 1) % 3, c = (e + 2) % 3, s0 = [0, 0, 0], s1 = [0, 0, 0];
    s0[e] = -1; s1[e] = 1; s0[a] = s1[a] = p; s0[c] = s1[c] = q;
    const out = [0, 0, 0]; out[a] = p; out[c] = q;
    tri(I(s0, a), I(s1, a), I(s1, c), out); tri(I(s0, a), I(s1, c), I(s0, c), out);
  }
  for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) { const s = [x, y, z]; tri(I(s, 0), I(s, 1), I(s, 2), s); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setIndex(idx);
  return g;
}

// Crossed cards with one cell of the leaf atlas, for grass, ferns and flowers. Returns a kit part.
export function tuftPart(cell, w, h, cards = 2, lean = 0.12, shadeLow = 0.55) {
  const n = cards * 6, pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2), shade = new Float32Array(n * 3), index = [];
  for (let c = 0; c < cards; c++) {
    const a = (c / cards) * Math.PI + 0.3, cx = Math.cos(a), cz = Math.sin(a), k0 = c * 6;
    for (let j = 0; j < 2; j++) for (let i = 0; i < 3; i++) {
      const k = k0 + j * 3 + i, u = i / 2, s = (u - 0.5) * w, bow = (i === 1 ? 0.1 : 0) * w * (c % 2 ? 1 : -1), out = lean * j * h * (c % 2 ? 1 : -1);
      pos.set([cx * s - cz * (bow + out), j * h, cz * s + cx * (bow + out)], k * 3);
      nor.set([0, 1, 0], k * 3); // lit like the ground it stands on
      cellUv(cell, u, j, uv, k * 2);
      shade.fill(j ? 1 : shadeLow, k * 3, k * 3 + 3);
    }
    for (let i = 0; i < 2; i++) index.push(k0 + i, k0 + i + 1, k0 + i + 4, k0 + i, k0 + i + 4, k0 + i + 3);
  }
  return { surface: 'leaf', slot: cell, layer: 0, n, index: new Uint16Array(index), pos, nor, uv, shade };
}

// A part as its own geometry for instancing. sway(x, y, z) in metres, grass: fades with distance.
export function partGeometry(parts, grass = false) {
  let n = 0, ni = 0;
  for (const { p } of parts) { n += p.n; ni += p.index.length; }
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2), tint = new Uint8Array(n * 4), surf = new Uint8Array(n * 4), index = new Uint16Array(ni);
  let o = 0, oi = 0;
  const a = new THREE.Color(), b = new THREE.Color();
  for (const { p, color, tip, h = 1, sway, m } of parts) {
    a.set(color); b.set(tip ?? color);
    if (m) _nm.getNormalMatrix(m);
    for (let i = 0; i < p.n; i++) {
      const k = o + i;
      _p.set(p.pos[i * 3], p.pos[i * 3 + 1], p.pos[i * 3 + 2]); _n.set(p.nor[i * 3], p.nor[i * 3 + 1], p.nor[i * 3 + 2]);
      if (m) { _p.applyMatrix4(m); _n.applyMatrix3(_nm).normalize(); }
      _p.toArray(pos, k * 3); _n.toArray(nor, k * 3);
      uv[k * 2] = p.uv[i * 2]; uv[k * 2 + 1] = p.uv[i * 2 + 1];
      const t = clamp(_p.y / h, 0, 1);
      tint[k * 4] = u8(Math.sqrt(lerp(a.r, b.r, t) * p.shade[i * 3])); tint[k * 4 + 1] = u8(Math.sqrt(lerp(a.g, b.g, t) * p.shade[i * 3 + 1])); tint[k * 4 + 2] = u8(Math.sqrt(lerp(a.b, b.b, t) * p.shade[i * 3 + 2]));
      surf[k * 4 + 1] = 128; surf[k * 4 + 2] = grass ? 255 : 0; surf[k * 4 + 3] = sway ? u8(sway(_p.x, _p.y, _p.z)) : 0;
    }
    for (let i = 0; i < p.index.length; i++) index[oi + i] = p.index[i] + o;
    o += p.n; oi += p.index.length;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setAttribute('aTint', new THREE.BufferAttribute(tint, 4, true)); g.setAttribute('aSurf', new THREE.BufferAttribute(surf, 4, true));
  g.setIndex(new THREE.BufferAttribute(index, 1));
  g.computeBoundingSphere();
  return g;
}

// ------------------------------------------------------------------ prefabs
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3(), _t = new THREE.Vector3();
function local(pos = [0, 0, 0], rot = [0, 0, 0], scl = [1, 1, 1]) {
  _q.setFromEuler(_e.set(rot[0] * DEG, rot[1] * DEG, rot[2] * DEG, 'YXZ'));
  return new THREE.Matrix4().compose(_t.set(...pos), _q, _s.set(...(typeof scl === 'number' ? [scl, scl, scl] : scl)));
}

// A transform for one prop. Parts are authored in prop space (y up, front = +Z).
export class Prefab {
  constructor(batch, x, y, z, rotY = 0, scale = 1, far = false) {
    this.batch = batch;
    this.center = new THREE.Vector3(x, y, z);
    this.m = new THREE.Matrix4().compose(this.center, new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rotY), new THREE.Vector3(scale, scale, scale));
    this.rot = rotY;
    this.scale = scale;
    this.far = far; // out of reach of the player, so the light version of the kit will do
  }
  // A shape made in code. o: { pos, rot, scl, grain, rough, metal, glow, kind, sway, cap }
  add(g, surface, color, o = {}) {
    const part = partOf(g, surface, o.grain ?? null, o.off ?? this.batch.r() * 3);
    _m.multiplyMatrices(this.m, local(o.pos, o.rot, o.scl));
    this.batch.add(part, _m, { rough: 1, metal: METAL[surface] || 0, ...o, color }, o.kind || 'solid', this.center);
    return this;
  }
  beam(w, h, d, surface, color, pos, rot, o = {}) {
    const grain = w >= h && w >= d ? 0 : h >= d ? 1 : 2;
    return this.add(beamBox(w, h, d, o.bevel ?? 0.018), surface, color, { grain, pos, rot, ...o });
  }
  // A piece of the Blender kit. o: { pos, rot, scl, tints, dim, sway: { slot: fn }, cap }
  kit(name, o = {}) {
    _m.multiplyMatrices(this.m, local(o.pos, o.rot, o.scl));
    for (const part of kitPiece(name, this.batch.full && !this.far)) {
      const d = dress(part, o);
      if (!d) continue;
      const kind = kindOf(part.surface, part.slot);
      if (o.sway && o.sway[part.slot]) d.sway = o.sway[part.slot];
      if (o.cap && part.surface !== 'leaf' && part.surface !== 'washi') d.cap = o.cap;
      this.batch.add(part, _m, d, kind, this.center);
    }
    return this;
  }
  cards(part, color, o = {}) {
    _m.multiplyMatrices(this.m, local(o.pos, o.rot, o.scl));
    this.batch.add(part, _m, { color, sway: o.sway }, 'foliage', this.center);
    return this;
  }
  // World position of a local point.
  world(x, y, z) {
    return new THREE.Vector3(x, y, z).applyMatrix4(this.m);
  }
}

// ------------------------------------------------------------------ colour helpers
export const col = (hex, f = 1) => new THREE.Color(hex).multiplyScalar(f).getHex();
const mix = (a, b, t) => new THREE.Color(a).lerp(new THREE.Color(b), t).getHex();
export { mix as mixColor };
const capOf = (o, from = 0.5) => (o.moss ? { color: o.moss === true ? 0x4f6a34 : o.moss, from } : o.snow ? { color: 0xf2f5fa, from: 0.35 } : o.cap ? { color: o.cap, from } : null);
const hang = (top, k) => (x, y) => clamp((top - y) * k, 0, 1); // moves more the further it hangs down
const crown = (h, k) => (x, y) => Math.pow(clamp(y / h, 0, 1), 1.5) * k;

// ------------------------------------------------------------------ props
// Each prop returns collider info: { circle: r } or { box: [hw, hd] } in prop space, plus extras.
export const Props = {
  house(P, o = {}) {
    const w = o.w || 6, d = o.d || 5, h = o.h || 2.6;
    const r = rng(o.seed || 1);
    const tile = o.roof === 'tile', scl = [w / 6, h / 2.6, d / 5];
    const steep = tile ? 30 : 40, over = tile ? 0.9 : 0.7;
    const half = d / 2 + over;
    const ridgeY = 0.45 + h + half * Math.tan(steep * DEG) * 0.95;
    const look = rng((o.seed || 1) * 7 + 3), vary = look.range(0.86, 1.12);
    if (o.collapsed) {
      P.kit('house_ruin', { scl, tints: { plaster: col(o.plaster || 0xd8ccb0, 0.45), stone: o.stone || 0x6f6a61, ...(o.wood ? { wood: col(o.wood, 0.5) } : { wood: 0x3d2c20 }), roofchar: tile ? 0x2c3036 : 0x4a3a2a } });
    } else {
      const burn = !!o.burning, lit = o.lit || burn;
      const f = burn ? 0.62 : 1;
      P.kit(tile ? 'house_tile' : 'house_thatch', {
        scl: [scl[0] * (look() < 0.5 ? -1 : 1), scl[1], scl[2]],
        sway: { noren: hang(2.3, 0.5) },
        tints: {
          wood: col(o.wood || 0x6e5038, f * vary), dark: col(o.dark || 0x3a291e, f), plaster: col(o.plaster || 0xd8ccb0, burn ? 0.5 : vary), stone: o.stone || 0x7f7a70,
          roof: col(o.roofColor || (tile ? 0x474e57 : 0x8f774f), burn ? 0.6 : look.range(0.85, 1.1)),
          shoji: burn ? { color: 0xff7a2c, glow: 2.6 } : o.lit ? { color: 0xffbe78, glow: 1.5 } : 0xe2d8c0,
          door: burn ? { color: 0xff6420, glow: 1.8 } : lit ? { color: 0x6a4a30 } : 0x4a3728,
          noren: [0x2c3c5c, 0x6a2a24, 0x3a4a34, 0x5a4a3a][Math.floor(look() * 4)],
          clay: look() < 0.7 ? 0x9c6547 : null, firewood: look() < 0.7 ? col(0x7a624a, f) : null,
        },
      });
    }
    const fires = [];
    const fs = o.fireScale || 1;
    if (o.burning && o.collapsed) {
      // The roof is down, so the flames sit on the rubble instead of up at the ridge.
      fires.push([0, 1.0, 0, 1.6 * fs], [w * 0.3, 0.8, d * 0.2, 1.2 * fs], [-w * 0.3, 0.8, -d * 0.2, 1.2 * fs]);
    } else if (o.burning) {
      fires.push([0, ridgeY - 0.2, 0.4, 1.6 * fs], [w * 0.3, ridgeY - 0.8, half * 0.6, 1.2 * fs], [-w * 0.3, 0.45 + h * 0.7, d / 2 + 0.2, 1.0 * fs]);
      if (r() < 0.6) fires.push([-w * 0.25, ridgeY - 0.6, -half * 0.5, 1.3 * fs]);
    } else if (o.collapsed && o.smoldering) fires.push([0, 0.9, 0, 1.0]);
    return { box: [w / 2 + 0.3, d / 2 + 0.4], fires, height: ridgeY, lights: o.burning ? [[0, h, d / 2 + 1.5]] : [] };
  },

  temple(P, o = {}) {
    const w = o.w || 14, d = o.d || 10, h = o.h || 4.2;
    P.kit('temple', { scl: [w / 16, h / 4.2, d / 10], cap: capOf(o, 0.75), tints: {
      red: o.pillar || 0xa8322a, dark: 0x3a2418, plaster: 0xe2d8c6, roof: o.roofColor || 0x40474f, stone: 0x8f8a80, wood: 0x6a4a34,
      shoji: o.lit ? { color: 0xffb468, glow: 1.6 } : 0xe2d8c0,
    } });
    return { box: [w / 2 + 1, d / 2 + 1], height: h + 8 };
  },

  pagoda(P, o = {}) {
    const base = o.base || 7;
    P.kit('pagoda', { scl: base / 7, tints: { red: o.body || 0xa8322a, plaster: 0xe2d8c6, roof: o.roofColor || 0x40474f, stone: 0x8f8a80, dark: 0x4a3020 } });
    return { box: [base * 0.4, base * 0.4], height: 1 + 2.6 + 1.6 * 4 + 0.9 * 5 + 4 };
  },

  torii(P, o = {}) {
    const w = o.w || 4.6, h = o.h || 4.4;
    P.kit('torii', { scl: [w / 5, h / 4.6, (w / 5 + h / 4.6) / 2], cap: capOf(o, 0.8), tints: { red: o.color || 0xb3261e, dark: 0x1c1714, ...(o.plaque === false ? { gold: null } : {}) }, sway: { paper: hang(h * 0.74, 0.35) } });
    return { circles: [[-w / 2, 0, 0.35], [w / 2, 0, 0.35]], height: h };
  },

  stoneLantern(P, o = {}) {
    const s = o.size || 1;
    P.kit('stone_lantern', { scl: s * 0.92, cap: capOf(o), tints: { stone: o.stone || 0x938e84, light: o.lit === false ? 0x1a1612 : { color: 0xffb35c, glow: 3 } } });
    return { circle: 0.4 * s, light: o.lit === false ? null : [0, 1.23 * s, 0], height: 1.8 * s };
  },

  paperLantern(P, o = {}) {
    const y = o.hang ?? 2.4, post = o.post !== false;
    const lx = post ? 0.55 : 0;
    if (post) P.kit('lantern_post', { scl: [1, (y + 0.4) / 2.8, 1] });
    P.kit('paper_lantern', { pos: [lx, y + 0.3, 0], tints: { lantern: { color: o.color || 0xd8461e, glow: 1.6 }, dark: 0x161210 } });
    return { circle: 0.2, light: [lx, y - 0.1, 0] };
  },

  pine(P, o = {}) {
    const s = o.size || 1, r = rng((o.seed || 5) * 3 + 1);
    const f = r.range(0.85, 1.15), k = r.int(0, 2);
    P.kit(`pine_${k}`, { scl: [s * f, s * r.range(0.9, 1.1), s * f], rot: [0, r.range(0, 360), 0], cap: o.snow ? { color: 0xf2f5fa, from: 0.4 } : null, tints: { bark: o.bark || 0x5a463a, needle: col(o.leaf || 0x3c5a34, r.range(0.85, 1.15)) }, sway: { needle: crown(6, 0.16) } });
    return { circle: 0.35 * s, height: 5.2 * s };
  },

  fir(P, o = {}) {
    const s = o.size || 1, r = rng((o.seed || 9) * 3 + 1);
    const f = r.range(0.9, 1.15);
    P.kit(`fir_${r.int(0, 1)}`, { scl: [s * f, s, s * f], rot: [0, r.range(0, 360), 0], tints: { bark: 0x4a392e, fir: col(o.leaf || 0x2e4c36, r.range(0.85, 1.12)) }, sway: { fir: crown(7, 0.14) } });
    return { circle: 0.4 * s, height: 7 * s };
  },

  blossomTree(P, o = {}) {
    const s = o.size || 1, r = rng((o.seed || 13) * 3 + 1);
    const leaves = o.leaves || [0xf3a6c0, 0xf7bfd2, 0xe98aaa, 0xfad3e0];
    P.kit(`broadleaf_${r.int(0, 2)}`, { scl: [s * r.range(0.92, 1.1), s * r.range(0.92, 1.06), s * r.range(0.92, 1.1)], rot: [0, r.range(0, 360), 0], tints: { bark: o.bark || 0x4a3730, leaf: r.pick(leaves) }, sway: { leaf: crown(5.5, 0.15) } });
    return { circle: 0.4 * s, height: 5.2 * s, canopy: [0, 3.6 * s, 0, 2.6 * s] };
  },

  bareTree(P, o = {}) {
    const s = o.size || 1, r = rng((o.seed || 21) * 3 + 1), th = 3 * s;
    P.kit(`bare_${r.int(0, 1)}`, { scl: s, rot: [0, r.range(0, 360), 0], cap: capOf(o), tints: { bark: o.burning ? 0x201814 : o.bark || 0x2e2722 } });
    return { circle: 0.35 * s, fires: o.burning ? [[0, th * 0.8, 0, 1.4], [0.6 * s, th * 0.6, 0.3, 0.9]] : [], height: th + 1.5 };
  },

  bush(P, o = {}) {
    const s = o.size || 1, r = rng((o.seed || 31) * 3 + 1);
    P.kit(`bush_${r.int(0, 1)}`, { scl: [s * 0.95, s * r.range(0.75, 1), s * 0.95], rot: [0, r.range(0, 360), 0], tints: { bush: col(o.color || 0x4a6a38, r.range(0.85, 1.15)) }, sway: { bush: crown(1.1, 0.06) } });
    if (o.flowers) for (let i = 0; i < 3; i++) P.cards(TUFT.flower, o.flowers, { pos: [r.range(-0.6, 0.6) * s, 0, r.range(-0.6, 0.6) * s], rot: [0, r.range(0, 360), 0], scl: s * r.range(0.8, 1.1), sway: crown(0.8, 0.08) });
    return { circle: 0.5 * s, low: true };
  },

  rock(P, o = {}) {
    const s = o.size || 1, r = rng((o.seed || Math.round((P.center.x * 7 + P.center.z * 13) * 10) || 41) * 3 + 1);
    const sink = o.sink ?? 1, base = col(o.color || 0x827d73, r.range(0.88, 1.12));
    const scl = sink < 0.2 ? [s * r.range(1.3, 1.9), s * 0.4, s * r.range(1.1, 1.6)] // a stepping stone
      : [s * r.range(1.0, 1.45), s * r.range(0.75, 1.1), s * r.range(1.0, 1.35)];
    P.kit(`rock_${r.int(0, 4)}`, { pos: [0, 0.4 * s * sink - (sink < 0.2 ? 0.2 * s : 0), 0], rot: [sink < 0.2 ? 0 : r.range(-14, 14), r.range(0, 360), sink < 0.2 ? 0 : r.range(-12, 12)], scl, cap: capOf(o, 0.45), tints: { stone: base }, sway: sink < 0.2 ? { stone: () => 1 } : null });
    return { circle: 0.95 * s, height: s, low: s < 0.6 };
  },

  cliff(P, o = {}) {
    const r = rng((o.seed || Math.round(P.center.x * 3 + P.center.z * 5) || 51) * 3 + 1);
    const L = o.length || 12, H = o.height || 8, n = Math.max(1, Math.round(L / 11)), step = L / n;
    for (let i = 0; i < n; i++) {
      P.kit(`cliff_${(i + r.int(0, 2)) % 3}`, { pos: [-L / 2 + (i + 0.5) * step, -0.4, r.range(-0.4, 0.2)], rot: [0, r.range(-4, 4) + (r() < 0.5 ? 0 : 0), 0], scl: [step / 11.4, (H / 8) * r.range(0.95, 1.08), 1 + Math.max(0, H / 8 - 1) * 0.3], cap: capOf(o, 0.55), tints: { stone: o.color || 0x746e65 } });
    }
    return { box: [L / 2, 1.6], height: H };
  },

  bridge(P, o = {}) {
    // Spans local Z from -len/2 to len/2. heights: array of deck heights relative to the prefab origin.
    const len = o.len || 8, w = o.w || 3.2;
    const wood = o.wood || 0x7a5a3e, rail = o.rail || 0x5a3f2a, painted = !!o.railCap;
    const n = Math.ceil(len / 0.42), hAt = o.heightAt || (() => 0), r = rng(7);
    const surf = painted ? 'lacquer' : 'beam';
    for (let i = 0; i < n; i++) {
      const z = -len / 2 + (i + 0.5) * (len / n), dz = 0.3;
      const pitch = -Math.atan2(hAt(z + dz) - hAt(z - dz), 2 * dz) / DEG;
      P.beam(w + r.range(-0.05, 0.05), 0.1, len / n - 0.025, 'planks', col(wood, r.range(0.82, 1.12)), [r.range(-0.02, 0.02), hAt(z) - 0.05, z], [pitch, r.range(-0.5, 0.5), 0]);
    }
    const along = (x, y, sx, sy, surface, color, m, bev) => {
      for (let i = 0; i < m; i++) {
        const z0 = -len / 2 + (i * len) / m, z1 = -len / 2 + ((i + 1) * len) / m, y0 = hAt(z0), y1 = hAt(z1);
        P.beam(sx, sy, Math.hypot(z1 - z0, y1 - y0) + 0.04, surface, color, [x, (y0 + y1) / 2 + y, (z0 + z1) / 2], [-Math.atan2(y1 - y0, z1 - z0) / DEG, 0, 0], { bevel: bev });
      }
    };
    const m = Math.max(4, Math.ceil(len / 1.6)), posts = Math.max(2, Math.round(len / 2.2));
    for (const sx of [-1, 1]) {
      along(sx * (w / 2 - 0.12), -0.22, 0.2, 0.26, 'beam', col(wood, 0.6), m, 0.02);
      along(sx * w / 2, 0.86, 0.13, 0.13, surf, o.railColor || rail, m, 0.04);
      along(sx * w / 2, 0.46, 0.07, 0.1, surf, o.railColor || rail, m, 0.02);
      if (o.railCap) along(sx * w / 2, 0.95, 0.19, 0.06, 'lacquer', o.railCap, m, 0.02);
      for (let i = 0; i <= posts; i++) {
        const z = -len / 2 + (i * len) / posts, end = i === 0 || i === posts, y = hAt(z);
        P.beam(end ? 0.2 : 0.13, end ? 1.35 : 0.95, end ? 0.2 : 0.13, surf, rail, [sx * w / 2, y + (end ? 0.52 : 0.38), z], [0, 0, 0], { bevel: 0.025 });
        if (end) { // giboshi: the bronze onion caps
          const g = new THREE.LatheGeometry([[0.02, 0], [0.11, 0.0], [0.115, 0.1], [0.07, 0.13], [0.12, 0.2], [0.11, 0.27], [0.05, 0.33], [0, 0.4]].map((q) => new THREE.Vector2(...q)), 12);
          P.add(g, 'steel', o.railCap ? 0xb8913a : 0x5a5a5c, { pos: [sx * w / 2, y + 1.19, z], rough: 1.3 });
        }
        if (o.posts !== false) P.add(new THREE.CylinderGeometry(0.11, 0.13, 2.6, 8), 'bark', col(rail, 0.8), { pos: [sx * (w / 2 - 0.1), y - 1.45, z] });
      }
    }
    if (o.posts !== false) for (let i = 0; i <= posts; i++) { const z = -len / 2 + (i * len) / posts; P.beam(w + 0.3, 0.18, 0.18, 'beam', col(rail, 0.7), [0, hAt(z) - 0.42, z]); }
    return {};
  },

  fenceStatic(P, o = {}) {
    const len = o.len || 4, wood = o.wood || 0x7a5e44, n = Math.max(1, Math.round(len / 2));
    for (let i = 0; i < n; i++) P.kit('fence_rail', { pos: [-len / 2 + (i + 0.5) * (len / n), 0, 0], scl: [len / n / 2, 1, 1], tints: { wood } });
    for (let i = 0; i <= n; i++) P.kit('fence_post', { pos: [-len / 2 + (i * len) / n, 0, 0], tints: { wood: col(wood, 0.8) } });
    return { box: [len / 2, 0.15], low: true, height: 1.1 };
  },

  cart(P, o = {}) {
    const f = o.burnt || o.burning ? 0.4 : 1, tilt = o.broken ? 18 : 0;
    P.kit('cart', { rot: [0, 0, tilt], dim: f, tints: o.wood ? { wood: o.wood } : null });
    for (const sx of [-1, 1]) {
      if (o.broken && sx > 0) { P.kit('wheel', { pos: [1.4, 0.08, 0.8], rot: [0, 0, 84], dim: f }); continue; }
      P.kit('wheel', { pos: [sx * 0.78, 0.5, 0], rot: [sx * 20, 0, 0], dim: f });
    }
    if (o.load) P.kit('sacks', {});
    return { box: [0.8, 1.2], low: true, height: 1.1, fires: o.burning ? [[0, 1.1, 0, 1.0]] : [] };
  },

  well(P, o = {}) {
    P.kit('well', { cap: capOf(o) });
    return { circle: 0.85 };
  },

  haystack(P, o = {}) {
    const s = o.size || 1;
    P.kit('haystack', { scl: [s * 0.85, s * 0.88, s * 0.85], rot: [0, (P.center.x * 37) % 360, 0], dim: o.burnt || o.burning ? 0.45 : 1 });
    return { circle: 1.0 * s, fires: o.burning ? [[0, 1.4 * s, 0, 1.5]] : [] };
  },

  riceRack(P, o = {}) {
    const len = o.len || 5, n = Math.max(1, Math.round(len / 2.5));
    for (let i = 0; i < n; i++) P.kit('rice_rack', { pos: [-len / 2 + (i + 0.5) * (len / n), 0, 0], scl: [len / n / 2.5, 1.05, 1] });
    return { box: [len / 2, 0.25] };
  },

  castleWall(P, o = {}) {
    const L = o.len || 12, H = o.h || 3.2, stoneH = o.stoneH || 3, n = Math.max(1, Math.round(L / 4)), k = L / n / 4;
    const tints = { stone: o.stone || 0x7c776d, plaster: o.plaster || 0xe2d9c6, roof: o.roofColor || 0x3a4048, dark: 0x3a2a20 };
    for (let i = 0; i < n; i++) {
      const x = -L / 2 + (i + 0.5) * (L / n), s = i % 2 ? -k : k;
      P.kit('wall_base', { pos: [x, 0, 0], scl: [s, stoneH / 3, 1], tints, cap: capOf(o, 0.7) });
      P.kit('wall_top', { pos: [x, stoneH, 0], scl: [k, H / 3, 1], tints });
      P.kit('wall_roof', { pos: [x, stoneH + H, 0], scl: [k, 1, 1], tints });
    }
    return { box: [L / 2, 1.5], height: stoneH + H + 0.6 };
  },

  gatehouse(P, o = {}) {
    const w = o.w || 8, h = o.h || 6;
    const tints = { dark: 0x34251b, plaster: 0xe2d9c6, roof: o.roofColor || 0x3a4048, stone: 0x7c776d, wood: 0x46301f };
    P.kit('gatehouse', { scl: [w / 8, h / 6, 1], tints });
    if (o.doors) for (const sx of [-1, 1]) P.kit('gate_door', { pos: [sx * (w / 2 - 0.1), 0.02, 0.9], rot: [0, o.open ? sx * 70 : 0, 0], scl: [-sx * (w / 2 - 0.1) / 3.9, (h - 0.6) / 5.4, 1], tints });
    return { boxes: [[-(w / 2 + 1.3), 0, 1.4, 2.1], [w / 2 + 1.3, 0, 1.4, 2.1]], height: h + 4 };
  },

  watchtower(P, o = {}) {
    const h = o.h || 6.5;
    P.kit('watchtower', { scl: [1, h / 6.5, 1], tints: { wood: 0x614730, roof: o.roofColor || 0x7a6646 } });
    return { box: [1.5, 1.5], height: h + 3, light: o.torch ? [0, h + 1, 1.6] : null, fires: o.torch ? [[1.6, h + 1.2, 1.6, 0.5]] : [] };
  },

  castleKeep(P, o = {}) {
    const s = o.size || 1;
    P.kit('castle_keep', { scl: s, tints: { stone: 0x6c675e, plaster: o.plaster || 0xd8d0be, roof: o.roofColor || 0x363c44 } });
    return { box: [12 * s, 10 * s], height: 32 * s };
  },

  statue(P, o = {}) {
    const stone = o.stone || 0x908b81, cap = capOf(o);
    if (o.kind === 'jizo') {
      P.kit('jizo', { cap, tints: { stone } });
      return { circle: 0.3, low: true };
    }
    if (o.kind === 'buddha') {
      const s = o.size || 2;
      P.kit('buddha', { scl: s, cap, tints: { stone } });
      return { circle: 1.5 * s };
    }
    // Komainu guardian lion.
    const s = o.size || 1;
    P.kit('komainu', { scl: [(P.center.x > 0 ? -1 : 1) * s, s, s], cap, tints: { stone } });
    return { circle: 0.75 * s };
  },

  banner(P, o = {}) {
    const h = o.h || 4.5;
    P.kit('banner', { scl: [Math.sqrt(h / 4.5), h / 4.5, 1], tints: { flag: o.color || 0x8c1420, mon: o.mon || 0xe8e2d2 }, sway: { flag: (x, y) => clamp(x * 0.22 + (4.4 - y) * 0.05 * x, 0, 1), mon: (x, y) => clamp(x * 0.22 + (4.4 - y) * 0.05 * x, 0, 1) } });
    return { circle: 0.12 };
  },

  brazier(P) {
    P.kit('brazier');
    return { circle: 0.45, fires: [[0, 1.45, 0, 1.0]], light: [0, 1.8, 0] };
  },

  weaponsStuck(P, o = {}) {
    const r = rng(o.seed || 61);
    for (let i = 0; i < (o.count || 4); i++) {
      const x = r.range(-1, 1), z = r.range(-1, 1);
      const k = r.int(0, 2);
      if (k === 0) P.kit('weapon_katana', { pos: [x, -0.05, z], rot: [r.range(-25, 25), r.range(0, 360), 0] });
      else if (k === 1) P.kit('weapon_spear', { pos: [x, -0.05, z], rot: [r.range(-25, 25), 0, r.range(-25, 25)] });
      else P.kit('weapon_arrows', { pos: [x, -0.02, z], rot: [r.range(-15, 15), r.range(0, 360), 0] });
    }
    if (o.banner) { // a trampled flag
      const g = new THREE.PlaneGeometry(0.9, 1.5, 6, 9); g.rotateX(-Math.PI / 2);
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) p.setY(i, 0.04 + 0.05 * Math.abs(noise2(p.getX(i) * 3.1, p.getZ(i) * 2.7)));
      g.computeVertexNormals();
      P.add(g, 'cloth', o.banner, { kind: 'cloth', pos: [r.range(-1, 1), 0, r.range(-1, 1)], rot: [0, r.range(0, 180), 0] });
    }
    return {};
  },

  shrine(P, o = {}) {
    P.kit('shrine', { cap: capOf(o, 0.7), tints: { wood: 0x6e5038, roof: o.roofColor || 0x474440, offering: o.offering ? 0xb3261e : null }, sway: { paper: hang(1.34, 0.6) } });
    return { box: [0.6, 0.6], low: false };
  },

  bellTower(P, o = {}) {
    P.kit('bell_tower', { cap: capOf(o, 0.75), tints: { red: o.pillar || 0xa8322a, dark: 0x4a3020, roof: o.roofColor || 0x40474f } });
    return { box: [1.7, 1.7] };
  },

  zenGarden(P, o = {}) {
    const w = o.w || 8, d = o.d || 6, r = rng(o.seed || 71);
    const stones = [[-w * 0.24, -d * 0.12, 1.0], [w * 0.2, d * 0.16, 0.8], [w * 0.3, -d * 0.24, 0.55]].map(([x, z, s]) => [x + r.range(-0.3, 0.3), z + r.range(-0.2, 0.2), s]);
    // Gravel raked in lines, and in rings around the stones.
    const far = P.far, cell = far ? 0.3 : 0.085, nx = Math.ceil(w / cell), nz = Math.ceil(d / cell);
    const g = new THREE.PlaneGeometry(w, d, nx, nz); g.rotateX(-Math.PI / 2);
    const H = (x, z) => {
      let ring = 9, wob = z + 0.12 * Math.sin(x * 0.9);
      for (const [sx, sz, s] of stones) ring = Math.min(ring, Math.hypot(x - sx, (z - sz) * 1.15) - s * 0.8);
      const t = smoothstep(0.75, 0.95, ring);
      return 0.16 + 0.026 * lerp(Math.cos(ring * 22), Math.cos(wob * 22), t) * smoothstep(0, 0.25, Math.min(w / 2 - Math.abs(x), d / 2 - Math.abs(z)));
    };
    const p = g.attributes.position, q = g.attributes.normal;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), e = 0.03; p.setY(i, H(x, z)); _n.set(H(x - e, z) - H(x + e, z), 2 * e, H(x, z - e) - H(x, z + e)).normalize(); q.setXYZ(i, _n.x, _n.y, _n.z); }
    P.add(g, 'gravel', 0xa8a194);
    for (const s of [-1, 1]) { P.beam(w + 0.5, 0.3, 0.22, 'granite', 0x7d786f, [0, 0.1, s * (d / 2 + 0.11)], [0, 0, 0], { bevel: 0.03 }); P.beam(0.22, 0.3, d, 'granite', 0x7d786f, [s * (w / 2 + 0.11), 0.1, 0], [0, 0, 0], { bevel: 0.03 }); }
    stones.forEach(([x, z, s], i) => { if (i === 0) P.kit('zen_rocks', { pos: [x, 0.14, z], rot: [0, r.range(0, 360), 0], scl: s * 0.62, cap: { color: 0x54703a, from: 0.55 } }); else P.kit(`rock_${i}`, { pos: [x, 0.2, z], rot: [0, r.range(0, 360), 0], scl: [s * 0.55, s * 0.6, s * 0.5], cap: { color: 0x54703a, from: 0.55 }, tints: { stone: 0x77726a } }); });
    return { box: [w / 2, d / 2], low: true };
  },

  icicles(P, o = {}) {
    const w = o.w || 3;
    P.kit('icicles', { scl: [w / 3, 1, 1] });
    return {};
  },

  frozenFall(P, o = {}) {
    const h = o.h || 12, w = o.w || 5;
    P.kit('frozen_fall', { scl: [w / 5, h / 12, 1] });
    return { box: [w / 2, 1] };
  },

  caveMouth(P, o = {}) {
    P.kit('cave_mouth', { cap: capOf(o, 0.45), tints: { stone: o.color || 0x6a655e } });
    return { circles: [[-3.3, 0, 1.3], [3.3, 0, 1.3]] };
  },

  lilyPads(P, o = {}) {
    const r = rng(o.seed || 101), n = Math.max(1, Math.round((o.count || 6) / 5));
    for (let i = 0; i < n; i++) P.kit('lily', { pos: [i ? r.range(-1.6, 1.6) : 0, 0, i ? r.range(-1.6, 1.6) : 0.4], rot: [0, r.range(0, 360), 0], scl: r.range(0.85, 1.2) });
    return {};
  },

  debris(P, o = {}) {
    const r = rng(o.seed || 111);
    P.kit('debris', { rot: [0, r.range(0, 360), 0], tints: { wood: col(o.color || 0x4a3626, r.range(0.8, 1.1)) } });
    return {};
  },

  snowMound(P, o = {}) {
    const s = o.size || 1;
    P.kit('snow_mound', { scl: s, rot: [0, (P.center.x * 53) % 360, 0] });
    return {};
  },

  flowers(P, o = {}) {
    const r = rng(o.seed || 121);
    const colors = o.colors || [0xf3d04a, 0xe8e2f0, 0xd8506a];
    for (let i = 0; i < Math.round((o.count || 12) * 0.6); i++) {
      P.cards(TUFT.flower, r.pick(colors), { pos: [r.range(-1.5, 1.5), 0, r.range(-1.5, 1.5)], rot: [0, r.range(0, 360), 0], scl: r.range(0.7, 1.05), sway: crown(0.8, 0.1) });
    }
    return {};
  },

  tallGrassClump(P, o = {}) {
    const r = rng(o.seed || 131), s = o.size || 1;
    for (let i = 0; i < 3; i++) {
      P.cards(i === 0 ? TUFT.grass : TUFT.tuft, col(o.color || 0x6f7f3e, r.range(1, 1.35)), { pos: [r.range(-0.4, 0.4), -0.03, r.range(-0.4, 0.4)], rot: [0, r.range(0, 360), 0], scl: [s * r.range(0.8, 1.15), s * r.range(0.8, 1.2), s], sway: crown(1, 0.16) });
    }
    return {};
  },
};

export const TUFT = {};
for (const [name, w, h] of [['grass', 1.0, 1.0], ['tuft', 1.1, 0.75], ['fern', 1.25, 0.95], ['susuki', 1.3, 1.5], ['flower', 0.85, 0.8], ['twig', 0.8, 0.7]]) TUFT[name] = tuftPart(name, w, h);

// ------------------------------------------------------------------ terrain
// Three materials meet here: the path, the ground beside it and rock on steep slopes. They're blended by
// the height of their own textures, so gravel gathers in the ruts instead of fading out. Near the path
// the mesh is fine; far hills are coarse, with skirts that hide the joins.
export function terrainMaterial(ground, d, opts = {}) {
  const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 });
  const L = { path: 'dirt', ground: 'grass', cliff: 'rock', ...ground };
  const u = {
    uLayers: { value: new THREE.Vector3(LAYER[L.path], LAYER[L.ground], LAYER[L.cliff]) },
    uTiles: { value: new THREE.Vector3(1 / TILE[L.path], 1 / TILE[L.ground], 1 / TILE[L.cliff]) },
    uCliff: { value: new THREE.Color(L.cliffColor || 0x6f6a61) }, uPuddle: { value: opts.wet ? L.puddles ?? 0.5 : 0 },
  };
  m.defines = { ...(d.normals ? { SF_NORMALS: '' } : {}), ...(opts.wet ? { SF_WET: '' } : {}), ...(opts.cover ? { SF_COVER: '' } : {}) };
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, SurfaceUniforms, u, { uTime: Shared.time });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
      attribute vec4 aA; attribute vec4 aB; varying vec4 vA; varying vec4 vB; varying vec3 vWPos; varying vec3 vWN;`)
      .replace('#include <project_vertex>', `#include <project_vertex>
      vA = vec4(aA.rgb * aA.rgb, aA.a * 18.0 - 6.0); vB = vec4(aB.rgb * aB.rgb, aB.a); vWPos = (modelMatrix * vec4(transformed, 1.0)).xyz; vWN = normal;`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      uniform highp sampler2DArray uSurfC; uniform highp sampler2DArray uSurfP; uniform vec3 uLayers, uTiles, uCliff; uniform float uNormalK, uWet, uPuddle, uTime; uniform vec4 uCover, uCoverP;
      varying vec4 vA; varying vec4 vB; varying vec3 vWPos; varying vec3 vWN;
      float sfH(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float sfN(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(sfH(i), sfH(i + vec2(1, 0)), f.x), mix(sfH(i + vec2(0, 1)), sfH(i + vec2(1, 1)), f.x), f.y); }
      const mat2 TR = mat2(0.829, 0.559, -0.559, 0.829);`)
      .replace('#include <map_fragment>', `
        vec2 wp = vec2(vWPos.x, -vWPos.z);
        float big = sfN(wp * 0.11) , mid = sfN(wp * 0.55 + 7.0);
        vec3 wn = normalize(vWN);
        vec2 up = wp * uTiles.x, ug = wp * uTiles.y;
        vec4 pP = texture(uSurfP, vec3(up, uLayers.x)), pG = texture(uSurfP, vec3(ug, uLayers.y));
        vec3 cP = texture(uSurfC, vec3(up, uLayers.x)).rgb, cG = texture(uSurfC, vec3(ug, uLayers.y)).rgb;
        // The same texture again, turned and larger, hides the repeats.
        vec3 cG2 = texture(uSurfC, vec3(TR * ug * 0.37, uLayers.y)).rgb;
        cG = mix(cG, cG2, 0.30 + 0.35 * mid);
        float w = vA.a / 1.1 + (mid - 0.5) * 1.5 + (pG.a - pP.a) * 1.5;
        float toGround = smoothstep(-0.55, 0.35, w);
        vec3 tc = mix(vA.rgb * cP, vB.rgb * cG, toGround) * 2.5;
        vec4 tp = mix(pP, pG, toGround);
        // Trodden middle of the path: a little paler and smoother.
        tc *= 1.0 + (1.0 - toGround) * (smoothstep(-0.8, -3.0, vA.a + mid) * 0.10 - 0.02);
        float steep = smoothstep(0.80, 0.62, wn.y + (tp.a - 0.5) * 0.22 + (mid - 0.5) * 0.14);
        vec2 uc = vec2(0.0);
        if (steep > 0.0) {
          vec3 an = abs(wn);
          uc = (an.x > an.z ? vec2(-vWPos.z * sign(wn.x), vWPos.y) : vec2(vWPos.x * sign(wn.z), vWPos.y)) * uTiles.z;
          vec3 cC = texture(uSurfC, vec3(uc, uLayers.z)).rgb * uCliff * 2.5;
          vec4 pC = texture(uSurfP, vec3(uc, uLayers.z));
          tc = mix(tc, cC, steep); tp = mix(tp, pC, steep);
        }
        tc *= 0.80 + 0.40 * big + (mid - 0.5) * 0.16;
        float cov = 0.0;
        #ifdef SF_COVER
          cov = smoothstep(uCoverP.x, uCoverP.x + 0.25, wn.y + (mid - 0.5) * 0.4) * uCover.a * steep;
          tc = mix(tc, uCover.rgb * texture(uSurfC, vec3(ug, uCoverP.y)).rgb * 2.5, cov);
        #endif
        // Damp banks beside water.
        float damp = vB.a;
        tc *= 1.0 - 0.45 * damp;
        float rgh = tp.b * mix(1.0, 0.55, damp), pud = 0.0;
        #ifdef SF_WET
          float wt = uWet * (0.7 + 0.3 * mid);
          tc *= 1.0 - 0.42 * wt; rgh = mix(rgh, 0.22 + 0.4 * tp.b, wt * 0.85);
          pud = smoothstep(0.60, 0.72, sfN(wp * 0.33 + 3.0) * 0.75 + mid * 0.25 + (0.5 - tp.a) * 0.30 + uPuddle * 0.12 - 0.06) * smoothstep(0.97, 0.995, wn.y) * step(0.01, uPuddle);
          tc *= 1.0 - 0.55 * pud; rgh = mix(rgh, 0.04, pud);
        #endif
        diffuseColor.rgb = tc;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(rgh, 0.04, 1.0);')
      .replace('#include <normal_fragment_maps>', `
        #ifdef SF_NORMALS
        {
          vec2 sl = (tp.rg * 2.0 - 1.0) * uNormalK * (1.0 - 0.6 * cov) * (1.0 - pud);
          vec3 T = vec3(1.0, 0.0, 0.0), B = vec3(0.0, 0.0, -1.0);
          if (steep > 0.5) { vec3 an = abs(wn); T = an.x > an.z ? vec3(0.0, 0.0, -sign(wn.x)) : vec3(sign(wn.z), 0.0, 0.0); B = vec3(0.0, 1.0, 0.0); }
          vec3 bn = normalize(wn + T * sl.x + B * sl.y);
          #ifdef SF_WET
            vec2 rq = wp * 2.2; vec2 id = floor(rq), rf = fract(rq) - 0.5; float rr = sfH(id), rt = fract(uTime * (0.8 + rr * 0.6) + rr * 9.0); float rd = length(rf);
            bn = normalize(bn + pud * uWet * vec3(rf.x, 0.0, -rf.y) * sin((rd - rt * 0.5) * 60.0) * smoothstep(0.08, 0.0, abs(rd - rt * 0.5)) * (1.0 - rt) * 1.6);
          #endif
          normal = normalize((viewMatrix * vec4(bn, 0.0)).xyz);
        }
        #endif`);
  };
  m.customProgramCacheKey = () => 'tls-terrain';
  return m;
}

export function buildTerrain(world, bounds, { res = 1, layers, material, waters = [] }) {
  const group = new THREE.Group();
  group.name = 'terrain';
  const size = 24, { minX, maxX, minZ, maxZ } = bounds, f = {}, out = { path: new THREE.Color(), ground: new THREE.Color() };
  const N = new THREE.Vector3();
  for (let cx = minX; cx < maxX; cx += size) for (let cz = minZ; cz < maxZ; cz += size) {
    world.feature(cx + size / 2, cz + size / 2, f);
    const near = f.e - size * 0.72;
    const step = near < 6 ? res : near < 26 ? res * 2 : 6;
    const n = Math.max(2, Math.round(size / step)), s = size / n, row = n + 3;
    // Heights with a border, so that normals match across chunks.
    const H = new Float32Array(row * row);
    for (let j = 0; j < row; j++) for (let i = 0; i < row; i++) H[j * row + i] = world.height(cx + (i - 1) * s, cz + (j - 1) * s);
    const verts = (n + 1) * (n + 1), edge = 4 * n, total = verts + edge;
    const pos = new Float32Array(total * 3), nor = new Int8Array(total * 4), A = new Uint8Array(total * 4), B = new Uint8Array(total * 4);
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
      const k = j * (n + 1) + i, x = cx + i * s, z = cz + j * s, y = H[(j + 1) * row + i + 1];
      pos[k * 3] = x; pos[k * 3 + 1] = y; pos[k * 3 + 2] = z;
      N.set(H[(j + 1) * row + i] - H[(j + 1) * row + i + 2], 2 * s, H[j * row + i + 1] - H[(j + 2) * row + i + 1]).normalize();
      nor[k * 4] = N.x * 127; nor[k * 4 + 1] = N.y * 127; nor[k * 4 + 2] = N.z * 127;
      world.feature(x, z, f);
      layers(x, z, y, f, out);
      let damp = 0;
      for (const w of waters) { const dx = x - w.x, dz = z - w.z; if (Math.abs(dx * w.c - dz * w.s) < w.hw + 1.5 && Math.abs(dx * w.s + dz * w.c) < w.hd + 1.5) damp = Math.max(damp, smoothstep(w.y + 0.55, w.y + 0.05, y)); }
      A[k * 4] = u8(Math.sqrt(out.path.r)); A[k * 4 + 1] = u8(Math.sqrt(out.path.g)); A[k * 4 + 2] = u8(Math.sqrt(out.path.b)); A[k * 4 + 3] = u8((f.e + 6) / 18);
      B[k * 4] = u8(Math.sqrt(out.ground.r)); B[k * 4 + 1] = u8(Math.sqrt(out.ground.g)); B[k * 4 + 2] = u8(Math.sqrt(out.ground.b)); B[k * 4 + 3] = u8(damp);
    }
    const index = new Uint16Array((n * n + edge) * 6);
    let q = 0;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const o = j * (n + 1) + i; index.set([o, o + n + 1, o + 1, o + 1, o + n + 1, o + n + 2], q); q += 6; }
    const rim = [];
    for (let i = 0; i < n; i++) rim.push(i);
    for (let j = 0; j < n; j++) rim.push(j * (n + 1) + n);
    for (let i = n; i > 0; i--) rim.push(n * (n + 1) + i);
    for (let j = n; j > 0; j--) rim.push(j * (n + 1));
    rim.forEach((a, i) => {
      const k = verts + i, b = rim[(i + 1) % edge], kb = verts + ((i + 1) % edge);
      pos[k * 3] = pos[a * 3]; pos[k * 3 + 1] = pos[a * 3 + 1] - 0.4 - step * 0.35; pos[k * 3 + 2] = pos[a * 3 + 2];
      nor.copyWithin(k * 4, a * 4, a * 4 + 4); A.copyWithin(k * 4, a * 4, a * 4 + 4); B.copyWithin(k * 4, a * 4, a * 4 + 4);
      index.set([a, b, k, b, kb, k], q); q += 6;
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true));
    g.setAttribute('aA', new THREE.BufferAttribute(A, 4, true)); g.setAttribute('aB', new THREE.BufferAttribute(B, 4, true));
    g.setIndex(new THREE.BufferAttribute(index, 1));
    g.computeBoundingSphere();
    const mesh = new THREE.Mesh(g, material);
    mesh.receiveShadow = true;
    mesh.matrixAutoUpdate = false;
    group.add(mesh);
  }
  return group;
}

// ------------------------------------------------------------------ instanced vegetation
// Bamboo: a cane of one atlas cell per joint, and a leafy crown from the kit. sides: how round the cane is.
export const BAMBOO_CUT = 1.15;
function canePart(height, sides, joint, r0 = 0.075, r1 = 0.04, from = 0) {
  const n = Math.max(1, Math.round((height - from) / joint)), v = [], nor = [], uv = [], index = [], t = [0, 0];
  for (let j = 0; j < n; j++) for (let e = 0; e < 2; e++) for (let i = 0; i <= sides; i++) {
    const y = from + ((height - from) * (j + e)) / n, a = (i / sides) * Math.PI * 2, r = lerp(r0, r1, y / height);
    v.push(Math.cos(a) * r, y, Math.sin(a) * r); nor.push(Math.cos(a), 0, Math.sin(a));
    cellUv('stalk', i / sides, e, t, 0); uv.push(t[0], t[1]);
    if (!e && i < sides) { const o = v.length / 3 - 1, w = sides + 1; index.push(o, o + w, o + 1, o + 1, o + w, o + w + 1); }
  }
  return { surface: 'leaf', slot: 'stalk', layer: 0, n: v.length / 3, index: new Uint16Array(index), pos: new Float32Array(v), nor: new Float32Array(nor), uv: new Float32Array(uv), shade: new Float32Array(v.length).fill(1) };
}
// part: 'all', 'stump' (below the cut) or 'top' (above it, moved down so that the cut is at y = 0).
export function bambooGeometry(height = 8, seed = 1, { full = true, near = true, part = 'all' } = {}) {
  const r = rng(seed), sides = near ? 8 : 5, joint = near ? 0.5 : 1.0;
  const cane = r.pick([0x7f9a48, 0x8aa050, 0x72903f]), leaf = r.pick([0x86a648, 0x7a9c40, 0x94ae54]);
  const parts = [], down = part === 'top' ? new THREE.Matrix4().makeTranslation(0, -BAMBOO_CUT, 0) : null;
  const sway = (x, y) => { const yy = y + (down ? BAMBOO_CUT : 0); return part === 'top' ? 0.05 : Math.pow(clamp(yy / height, 0, 1), 2) * 0.7; };
  if (part === 'stump') return partGeometry([{ p: canePart(BAMBOO_CUT, 10, BAMBOO_CUT / 2, 0.075, 0.07), color: cane, h: 1 }]);
  parts.push({ p: canePart(height, sides, joint, 0.075, 0.03, part === 'top' ? BAMBOO_CUT : 0), color: col(cane, 0.8), tip: cane, h: height, sway, m: down });
  const m = new THREE.Matrix4().compose(new THREE.Vector3(0, down ? -BAMBOO_CUT : 0, 0), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), r.range(0, 6.28)), new THREE.Vector3(1, height, 1));
  for (const p of kitPiece('bamboo_leaves', full && near)) parts.push({ p, color: col(leaf, 0.85), tip: leaf, h: height, sway, m });
  return partGeometry(parts);
}

// Which way the ground faces.
export function groundNormal(world, x, z, d = 0.5) {
  const nx = world.height(x - d, z) - world.height(x + d, z), nz = world.height(x, z - d) - world.height(x, z + d), l = Math.hypot(nx, 2 * d, nz);
  return [nx / l, (2 * d) / l, nz / l];
}

// Instanced field split into chunks so frustum culling still works.
export function instancedChunks(geometry, material, transforms, chunk = 40, { color = false, shadow = false, reach = 0 } = {}) {
  const group = new THREE.Group();
  const buckets = new Map();
  for (const t of transforms) {
    const key = `${Math.floor(t.x / chunk)},${Math.floor(t.z / chunk)}`;
    let b = buckets.get(key);
    if (!b) buckets.set(key, (b = []));
    b.push(t);
  }
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), e = new THREE.Euler();
  const c = new THREE.Color(), up = new THREE.Vector3(0, 1, 0), n = new THREE.Vector3(), lean = new THREE.Quaternion();
  for (const list of buckets.values()) {
    const onGround = !!list[0].n, ground = onGround && new Float32Array(list.length * 3);
    const mesh = new THREE.InstancedMesh(onGround ? geometry.clone() : geometry, material, list.length);
    if (onGround) mesh.geometry.setAttribute('aGround', new THREE.InstancedBufferAttribute(ground, 3));
    list.forEach((t, i) => {
      e.set(t.rx || 0, t.ry || 0, t.rz || 0);
      q.setFromEuler(e);
      if (onGround) { ground.set(t.n, i * 3); q.premultiply(lean.setFromUnitVectors(up, n.fromArray(t.n).lerp(up, 0.35).normalize())); }
      s.set(t.sx ?? t.s ?? 1, t.sy ?? t.s ?? 1, t.sz ?? t.s ?? 1);
      p.set(t.x, t.y, t.z);
      m.compose(p, q, s);
      mesh.setMatrixAt(i, m);
      if (color) mesh.setColorAt(i, c.setScalar(t.f ?? 1));
    });
    mesh.computeBoundingSphere();
    mesh.castShadow = shadow;
    mesh.receiveShadow = true;
    if (material.userData.depth) mesh.customDepthMaterial = material.userData.depth;
    mesh.userData.reach = reach; // hidden beyond this distance
    if (reach) mesh.layers.set(1); // too small for the water's mirror
    group.add(mesh);
  }
  return group;
}

export const grassGeometry = (cell, base, tip, h, w = 1.1) => partGeometry([{ p: tuftPart(cell, w, h), color: base, tip, h, sway: (x, y) => Math.pow(clamp(y / h, 0, 1), 2) * 0.3 * Math.min(1, h) }], true);
