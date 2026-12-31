// The look of the world: textured materials for terrain, buildings and plants, the scenery models
// from Blender as ready geometry, and planting them in groups that are only drawn when they are near.
import * as THREE from 'three';
import { gfx, onGfx } from './gfx.js';
import { images, models, onLoaded } from './assets.js';

// ---------------------------------------------------------------- Textures
// Tiles in assets/textures/world, from top to bottom.
const TILE = { none: -1, sand: 0, grass: 1, rock: 2, stone: 3, bark: 4, planks: 5, thatch: 6, blocks: 7, moss: 8 };
const TILES = 9;
const color = { value: null }, relief = { value: null };
let size = 0;

function arrayTexture(img, px, srgb) {
  const data = new Uint8Array(px * px * 4 * TILES);
  if (img) {
    const cv = document.createElement('canvas');
    cv.width = px; cv.height = px * TILES;
    const g = cv.getContext('2d', { willReadFrequently: true });
    g.imageSmoothingQuality = 'high';
    g.drawImage(img, 0, 0, px, px * TILES);
    data.set(g.getImageData(0, 0, px, px * TILES).data);
  } else data.fill(srgb ? 170 : 128);
  const t = new THREE.DataArrayTexture(data, px, px, TILES);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = gfx().anisotropy;
  t.needsUpdate = true;
  return t;
}

function loadTiles() {
  const px = gfx().worldTex;
  if (px === size) return;
  size = px;
  for (const t of [color, relief]) if (t.value) t.value.dispose();
  color.value = arrayTexture(images.world_color, px, true);
  // Flat until the picture is here. It arrives after the main menu has opened.
  relief.value = gfx().relief ? arrayTexture(images.world_relief, images.world_relief ? px : 1, false) : null;
}
onLoaded((name) => {
  if (name !== 'world_relief' || !relief.value) return;
  relief.value.dispose();
  relief.value = arrayTexture(images.world_relief, size, false);
});

const shared = new Set(); // materials that live as long as the page
function keep(m, own) {
  m.userData.shared = !own;
  shared.add(m);
  if (own) m.addEventListener('dispose', () => shared.delete(m));
  configure(m);
  return m;
}
function configure(m) {
  loadTiles();
  m.defines = m.defines || {};
  if (gfx().relief) m.defines.WORLD_RELIEF = ''; else delete m.defines.WORLD_RELIEF;
  m.needsUpdate = true;
}
onGfx(() => { if (size) for (const m of shared) configure(m); });

// ---------------------------------------------------------------- Built things: huts, docks, boats, markers
// Per vertex: aMat = texture tile, roughness, metalness, glow.
const SURFACE = {
  planks: [TILE.planks, 0.86, 0, 0], bark: [TILE.bark, 0.95, 0, 0], palmbark: [TILE.bark, 0.95, 0, 0], thatch: [TILE.thatch, 1, 0, 0],
  blocks: [TILE.blocks, 0.95, 0, 0], stone: [TILE.stone, 0.95, 0, 0], plaster: [TILE.sand, 0.88, 0, 0], cloth: [TILE.thatch, 0.95, 0, 0],
  cloth2: [TILE.none, 0.92, 0, 0], paint: [TILE.none, 0.55, 0, 0], tint: [TILE.none, 0.42, 0, 0], metal: [TILE.none, 0.42, 0.25, 0], rubber: [TILE.none, 0.85, 0, 0],
  reflect: [TILE.none, 0.25, 0.3, 0.12], vinyl: [TILE.none, 0.32, 0, 0], glowtint: [TILE.none, 0.32, 0, 1], glow: [TILE.none, 0.5, 0, 1.6],
  gold: [TILE.none, 0.26, 0.85, 0.32], wood: [TILE.planks, 0.8, 0, 0],
};
const TINTED = 32; // added to the tile number of parts that take the instance colour

const PROP_VERT = 'attribute vec4 aMat; varying vec4 vMat; varying vec2 vTile;';
const PROP_FRAG = `varying vec4 vMat; varying vec2 vTile; uniform highp sampler2DArray uColor; uniform float uGlow;
#ifdef WORLD_RELIEF
uniform highp sampler2DArray uRelief;
#endif`;

// own: the material belongs to one location and is thrown away with it.
export function propMaterial(params = {}, own = false) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0, side: THREE.DoubleSide, ...params });
  m.userData.glow = { value: 1 };
  m.onBeforeCompile = (s) => {
    s.uniforms.uColor = color; s.uniforms.uRelief = relief; s.uniforms.uGlow = m.userData.glow;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\n${PROP_VERT}`)
      .replace('#include <uv_vertex>', '#include <uv_vertex>\nvMat = aMat; vTile = uv;')
      .replace('#include <color_vertex>', `#include <color_vertex>
        #ifdef USE_INSTANCING_COLOR
          if (aMat.x < 15.0) vColor.rgb = color.rgb;
        #endif
        if (vMat.x > 15.0) vMat.x -= ${TINTED}.0;`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\n${PROP_FRAG}`)
      .replace('#include <map_fragment>', 'float tile = floor(vMat.x + 0.5); if (tile > -0.5) diffuseColor.rgb *= texture(uColor, vec3(vTile, tile)).rgb * 2.5;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vMat.y;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vMat.z;')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * vMat.w * uGlow;')
      .replace('#include <normal_fragment_maps>', `#ifdef WORLD_RELIEF
        if (tile > -0.5) {
          vec3 q0 = dFdx(-vViewPosition), q1 = dFdy(-vViewPosition);
          vec2 s0 = dFdx(vTile), s1 = dFdy(vTile);
          vec3 p1 = cross(q1, normal), p0 = cross(normal, q0);
          vec3 T = p1 * s0.x + p0 * s1.x, B = p1 * s0.y + p0 * s1.y;
          float dt = max(dot(T, T), dot(B, B)), sc = dt == 0.0 ? 0.0 : inversesqrt(dt) * faceDirection;
          vec3 r = texture(uRelief, vec3(vTile, tile)).xyz;
          vec2 n2 = (r.xy * 2.0 - 1.0) * vec2(1.0, -1.0) * 1.2;
          normal = normalize(T * sc * n2.x + B * sc * n2.y + normal);
          roughnessFactor = clamp(roughnessFactor * (1.12 - r.z * 0.24), 0.05, 1.0);
        }
      #endif`);
  };
  m.customProgramCacheKey = () => 'world-prop';
  return keep(m, own);
}

// ---------------------------------------------------------------- Ground and rock
// aSplat = how much sand, grass and rock. Sand and grass lie flat, rock is projected from three
// sides, so cliffs never show stretched pictures. Close to the sea everything is wet.
const GROUND_FRAG = `varying vec3 vGPos; varying vec3 vGNor; varying vec3 vSplat;
uniform highp sampler2DArray uColor; uniform vec3 uTiles; uniform vec3 uScale; uniform vec3 uTintA; uniform vec3 uTintB; uniform vec3 uTintC; uniform float uWet; uniform float uTop;
#ifdef WORLD_RELIEF
uniform highp sampler2DArray uRelief;
#endif
float gWet; vec3 gBump;`;

// tints: colours of sand, grass and rock. wet: height in metres up to which the sea keeps it wet.
// top: how much of the second tile grows on the flat tops of rocks. roughness: of the dry ground.
const grounds = new Map();
export function groundMaterial(opts = {}) {
  const key = JSON.stringify(opts);
  if (!grounds.has(key)) grounds.set(key, makeGround(opts));
  return grounds.get(key);
}
function makeGround({ tiles = ['sand', 'grass', 'rock'], scale = [4, 3.2, 7], tints = ['#f0dcaa', '#4fa64a', '#7a7266'], wet = 1, top = 0, ...params }) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0, ...params });
  const u = {
    uTiles: { value: new THREE.Vector3(...tiles.map((t) => TILE[t])) }, uScale: { value: new THREE.Vector3(...scale.map((v) => 1 / v)) },
    uTintA: { value: new THREE.Color(tints[0]) }, uTintB: { value: new THREE.Color(tints[1]) }, uTintC: { value: new THREE.Color(tints[2]) }, uWet: { value: wet }, uTop: { value: top },
  };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u, { uColor: color, uRelief: relief });
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 aSplat; varying vec3 vGPos; varying vec3 vGNor; varying vec3 vSplat;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        mat4 gM = modelMatrix;
        #ifdef USE_INSTANCING
          gM = modelMatrix * instanceMatrix;
        #endif
        vSplat = aSplat; vGPos = (gM * vec4(position, 1.0)).xyz;
        mat3 g3 = mat3(gM);
        vGNor = normalize(g3 * (objectNormal / vec3(dot(g3[0], g3[0]), dot(g3[1], g3[1]), dot(g3[2], g3[2]))));`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\n${GROUND_FRAG}`)
      .replace('#include <color_fragment>', `
        vec3 gn = normalize(vGNor), gw = pow(abs(gn), vec3(5.0)); gw /= gw.x + gw.y + gw.z;
        float gFar = smoothstep(25.0, 160.0, length(vViewPosition));
        vec3 gSum = vec3(0.0); float gAll = 0.0; gBump = vec3(0.0);
        vec3 gk = vSplat; float gt = uTop * smoothstep(0.5, 0.85, gn.y) * gk.z; gk.y += gt; gk.z -= gt; vec3 g0 = gk; vec4 r0 = vec4(0.5), r1 = vec4(0.5), rx = vec4(0.5), ry = vec4(0.5), rz = vec4(0.5);
        vec2 pa = vGPos.xz * uScale.x, pb = vGPos.xz * uScale.y; vec3 pc = vGPos * uScale.z;
        #ifdef WORLD_RELIEF
          if (gk.x > 0.02) r0 = texture(uRelief, vec3(pa, uTiles.x));
          if (gk.y > 0.02) r1 = texture(uRelief, vec3(pb, uTiles.y));
          if (gk.z > 0.02) { rx = texture(uRelief, vec3(pc.z, -pc.y, uTiles.z)); ry = texture(uRelief, vec3(pc.xz, uTiles.z)); rz = texture(uRelief, vec3(pc.x, -pc.y, uTiles.z)); }
          // The higher grain wins where two kinds of ground meet.
          vec3 gh = gk + vec3(r0.z, r1.z, rx.z * gw.x + ry.z * gw.y + rz.z * gw.z) * 0.55 * step(0.02, gk);
          float gm = max(gh.x, max(gh.y, gh.z)) - 0.22;
          gk = max(gh - gm, 0.0) * step(0.02, g0);
        #endif
        gk /= max(gk.x + gk.y + gk.z, 0.001);
        if (gk.x > 0.01) gSum += gk.x * uTintA * mix(texture(uColor, vec3(pa, uTiles.x)).rgb, texture(uColor, vec3(pa * 0.13, uTiles.x)).rgb, gFar * 0.7) * 2.5;
        if (gk.y > 0.01) gSum += gk.y * uTintB * mix(texture(uColor, vec3(pb, uTiles.y)).rgb, texture(uColor, vec3(pb.yx * 0.11, uTiles.y)).rgb, 0.25 + gFar * 0.6) * 2.5;
        if (gk.z > 0.01) {
          vec3 cr = texture(uColor, vec3(pc.z, -pc.y, uTiles.z)).rgb * gw.x + texture(uColor, vec3(pc.xz, uTiles.z)).rgb * gw.y + texture(uColor, vec3(pc.x, -pc.y, uTiles.z)).rgb * gw.z;
          vec3 cf = texture(uColor, vec3((pc.x + pc.z) * 0.21, -pc.y * 0.21, uTiles.z)).rgb;
          gSum += gk.z * uTintC * mix(cr, cf, 0.35) * 2.5;
        }
        diffuseColor.rgb *= gSum;
        #ifdef USE_COLOR
          diffuseColor.rgb *= vColor.rgb;
        #endif
        gWet = smoothstep(uWet, uWet * 0.25, vGPos.y + (r0.z - 0.5) * 0.3);
        diffuseColor.rgb *= 1.0 - 0.42 * gWet;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(roughness, 0.42, gWet);')
      .replace('#include <normal_fragment_maps>', `#ifdef WORLD_RELIEF
          vec3 a0 = r0.xyz * 2.0 - 1.0, a1 = r1.xyz * 2.0 - 1.0, bx = rx.xyz * 2.0 - 1.0, by = ry.xyz * 2.0 - 1.0, bz = rz.xyz * 2.0 - 1.0;
          gBump = (vec3(a0.x, 0.0, -a0.y) * gk.x + vec3(a1.x, 0.0, -a1.y) * gk.y) + (vec3(0.0, bx.y, bx.x) * gw.x + vec3(by.x, 0.0, -by.y) * gw.y + vec3(bz.x, bz.y, 0.0) * gw.z) * gk.z * 1.25;
          normal = normalize(normal + (viewMatrix * vec4(gBump * (1.0 - gFar * 0.5), 0.0)).xyz);
        #endif`);
  };
  m.customProgramCacheKey = () => 'world-ground';
    return keep(m);
}

// ---------------------------------------------------------------- Plants
const wind = { value: 0 };
export function tickScenery(time) { wind.value = time; }

let leafMat = null;
export function leafMaterial() {
  if (leafMat) return leafMat;
  const t = new THREE.Texture(images.foliage);
  t.colorSpace = THREE.SRGBColorSpace;
  t.flipY = false;
  t.anisotropy = 4;
  t.needsUpdate = !!images.foliage;
  const m = new THREE.MeshStandardMaterial({ map: t, vertexColors: true, roughness: 0.68, metalness: 0, alphaTest: 0.36, side: THREE.DoubleSide });
  m.alphaToCoverage = true;
  m.onBeforeCompile = (s) => {
    s.uniforms.uWind = wind;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aSway; uniform float uWind;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vec2 wp = position.xz;
        #ifdef USE_INSTANCING
          wp += instanceMatrix[3].xz;
        #endif
        float gust = 0.6 + 0.4 * sin(uWind * 0.6 + wp.x * 0.03 + wp.y * 0.02);
        transformed.x += aSway * gust * (sin(uWind * 1.7 + wp.x * 0.7 + position.y * 0.5) * 0.7 + 0.3 * sin(uWind * 4.1 + wp.y * 2.3));
        transformed.y += aSway * gust * 0.55 * sin(uWind * 2.3 + wp.y * 0.9 + wp.x * 1.7);
        transformed.z += aSway * gust * 0.6 * cos(uWind * 1.4 + wp.y * 0.8);`);
    s.fragmentShader = s.fragmentShader
      // The normals point away from the middle of the crown; both sides of a leaf share them.
      .replace('#include <normal_fragment_begin>', 'float faceDirection = 1.0; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;')
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        #if NUM_DIR_LIGHTS > 0
          // Sunlight shining through the leaves.
          vec3 sunV = directionalLights[0].direction;
          float through = max(dot(-normal, sunV) * 0.5 + 0.35, 0.0) * 0.35 + pow(max(dot(-geometryViewDir, sunV), 0.0), 4.0) * 0.55;
          reflectedLight.directDiffuse += diffuseColor.rgb * vec3(1.15, 1.1, 0.5) * directionalLights[0].color * through * 0.32;
        #endif`);
  };
  leafMat = keep(m);
  return m;
}

// ---------------------------------------------------------------- Geometry of the models
const cache = {};
function bufferGeometry(list) {
  let n = 0, k = 0;
  for (const [p] of list) { n += p.n; k += p.index.length; }
  const g = new THREE.BufferGeometry();
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2), col = new Float32Array(n * 3);
  const idx = n > 65535 ? new Uint32Array(k) : new Uint16Array(k);
  let v = 0, i = 0;
  for (const [p] of list) {
    pos.set(p.pos, v * 3); nor.set(p.nor, v * 3);
    if (p.uv) uv.set(p.uv, v * 2);
    if (p.col) col.set(p.col, v * 3); else col.fill(1, v * 3, (v + p.n) * 3);
    for (let q = 0; q < p.index.length; q++) idx[i++] = p.index[q] + v;
    v += p.n;
  }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  g.userData.shared = true;
  return g;
}

export function setSurface(g, from, count, name) {
  const [tile, rough, metal, glow] = SURFACE[name];
  let a = g.getAttribute('aMat');
  if (!a) { a = new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 4), 4); g.setAttribute('aMat', a); }
  for (let i = from; i < from + count; i++) a.setXYZW(i, tile + (name === 'tint' || name === 'glowtint' ? TINTED : 0), rough, metal, glow);
}

// { solid, leaf, rock }: up to three geometries of a scenery model, one for each kind of material.
export function geometryOf(name) {
  if (cache[name]) return cache[name];
  const node = models.scenery && models.scenery.nodes[name];
  const out = {};
  if (!node) return out;
  const solid = [];
  for (const [mat, part] of Object.entries(node.parts)) {
    if (mat === 'leaf') {
      const g = out.leaf = bufferGeometry([[part]]);
      // Tips of tall plants move most.
      g.computeBoundingBox();
      const top = g.boundingBox.max.y, sway = new Float32Array(part.n), tall = top > 3;
      for (let i = 0; i < part.n; i++) {
        const x = part.pos[i * 3], y = part.pos[i * 3 + 1], z = part.pos[i * 3 + 2];
        sway[i] = tall ? 0.02 + 0.035 * Math.min(4, Math.hypot(x, z)) : 0.11 * Math.max(0, y) ** 1.4;
      }
      g.setAttribute('aSway', new THREE.BufferAttribute(sway, 1));
    } else if (mat === 'rock') {
      const g = out.rock = bufferGeometry([[part]]);
      const s = new Float32Array(part.n * 3);
      for (let i = 0; i < part.n; i++) s[i * 3 + 2] = 1;
      g.setAttribute('aSplat', new THREE.BufferAttribute(s, 3));
    } else solid.push([part, mat]);
  }
  if (solid.length) {
    const g = out.solid = bufferGeometry(solid);
    let v = 0;
    for (const [p, mat] of solid) {
      setSurface(g, v, p.n, mat);
      if (mat === 'palmbark') { // the grain runs around the trunk, as leaf scars
        const uv = g.attributes.uv;
        for (let i = v; i < v + p.n; i++) uv.setXY(i, uv.getY(i) * 1.3, uv.getX(i) * 0.8);
      }
      v += p.n;
    }
  }
  return (cache[name] = out);
}

let prop = null;
export const propMat = () => prop || (prop = propMaterial());

// A single copy of a model, as a group.
export function model(name, { rock = null, cast = true, material = null } = {}) {
  const g = geometryOf(name), group = new THREE.Group();
  const add = (geo, mat) => { if (!geo || !mat) return; const m = new THREE.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = true; group.add(m); };
  add(g.solid, material || propMat());
  add(g.leaf, leafMaterial());
  add(g.rock, rock);
  return group;
}

// ---------------------------------------------------------------- Planting
const _o = new THREE.Object3D(), _c = new THREE.Color();

// Draws many copies of a model, or of several models in turn. items: { x, y, z, rot, rx, rz, s, sx, sy, sz, c }.
// They are split into squares of `cell` metres. `far` names a lighter model for distant squares, and
// `reach` the setting in gfx.js with the distance where a square switches to it, or disappears.
export class Planting {
  constructor(add) { this.add = add; this.cells = []; }

  plant(name, items, { cell = 140, far = null, reach = null, cast = true, rock = null } = {}) {
    const names = [].concat(name), cells = new Map();
    items.forEach((it, i) => {
      const k = `${Math.floor(it.x / cell)},${Math.floor(it.z / cell)}`;
      if (!cells.has(k)) cells.set(k, { all: [], by: names.map(() => []) });
      cells.get(k).all.push(it);
      cells.get(k).by[i % names.length].push(it);
    });
    for (const { all: list, by } of cells.values()) {
      const near = by.flatMap((l, i) => (l.length ? this.meshes(names[i], l, cast, rock) : []));
      if (!reach) continue;
      const away = far ? this.meshes(far, list, false, rock) : [];
      let x = 0, z = 0, r = 0;
      for (const it of list) { x += it.x / list.length; z += it.z / list.length; }
      for (const it of list) r = Math.max(r, Math.hypot(it.x - x, it.z - z));
      for (const m of away) m.visible = false;
      this.cells.push({ near, away, x, z, r, reach, on: true });
    }
  }

  meshes(name, list, cast, rock) {
    const g = geometryOf(name), out = [];
    for (const [geo, mat] of [[g.solid, propMat()], [g.leaf, leafMaterial()], [g.rock, rock]]) {
      if (!geo || !mat) continue;
      const m = new THREE.InstancedMesh(geo, mat, list.length);
      list.forEach((it, i) => {
        const s = it.s ?? 1;
        _o.position.set(it.x, it.y ?? 0, it.z);
        _o.rotation.set(it.rx || 0, it.rot || 0, it.rz || 0);
        _o.scale.set(s * (it.sx || 1), s * (it.sy || 1), s * (it.sz || 1));
        _o.updateMatrix();
        m.setMatrixAt(i, _o.matrix);
        if (it.c) m.setColorAt(i, _c.set(it.c));
        else if (geo === g.leaf) { // every plant is a little drier, darker or fresher than the next
          const h = Math.abs(Math.sin(it.x * 12.9 + it.z * 78.2)) * 43.7 % 1, k = Math.abs(Math.sin(it.x * 39.3 + it.z * 11.1)) * 91.3 % 1;
          m.setColorAt(i, _c.setRGB(0.8 + 0.45 * h, 0.82 + 0.26 * k, 0.75 + 0.3 * (1 - h)));
        }
      });
      m.castShadow = cast;
      m.receiveShadow = true;
      m.computeBoundingSphere();
      this.add(m);
      out.push(m);
    }
    return out;
  }

  update(cam) {
    const g = gfx();
    for (const c of this.cells) {
      const d = Math.hypot(c.x - cam.x, c.z - cam.z) - c.r, lim = g[c.reach];
      const on = d < lim * (c.on ? 1.06 : 1); // a little slack, so that nothing flickers at the border
      if (on === c.on) continue;
      c.on = on;
      for (const m of c.near) m.visible = on;
      for (const m of c.away) m.visible = !on;
    }
  }
}

// ---------------------------------------------------------------- Lava
export function lavaMaterial() {
  const t = new THREE.Texture(images.lava);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.needsUpdate = !!images.lava;
  const m = new THREE.MeshStandardMaterial({ color: '#2a1c16', vertexColors: true, emissive: images.lava ? '#ffffff' : '#ff4a10', emissiveMap: t, emissiveIntensity: 2.4, roughness: 0.75, side: THREE.DoubleSide });
  // The red of the vertex colour is the heat: the crust at the edges has gone cold.
  m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= vColor.r * vColor.r;').replace('#include <color_fragment>', ''); };
  return m;
}
