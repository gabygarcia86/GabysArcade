// The environment kit: buildings, temple pieces, rocks, trees and props modelled in Blender
// (blender/pipeline/environment_kit.py). A pack holds many pieces, and every piece is a list of parts.
// A part is plain vertex data for one surface, which environments.js copies into the level's merged meshes.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { handle, fetchFile } from './assets.js';
import { LAYER, TILE } from './surfaces.js';

// Leaf cards sit in a 4 x 4 atlas, listed row by row from the top left.
export const CELLS = ['needle', 'fir', 'leaf', 'maple', 'bush', 'bamboo', 'fern', 'grass', 'susuki', 'flower', 'tuft', 'twig', 'stalk'];
const PAD = 0.006;
export function cellUv(cell, u, v, out, k) {
  const i = Math.max(0, CELLS.indexOf(cell)), cx = i % 4, cy = Math.floor(i / 4);
  out[k] = (cx + PAD + u * (1 - 2 * PAD)) / 4;
  out[k + 1] = (3 - cy + PAD + v * (1 - 2 * PAD)) / 4;
}

let _loader = null;
export function gltfLoader() {
  if (!_loader) {
    const draco = new DRACOLoader();
    draco.setDecoderPath('https://cdn.jsdelivr.net/npm/three@0.186.1/examples/jsm/libs/draco/gltf/');
    draco.setWorkerLimit(2);
    _loader = new GLTFLoader().setDRACOLoader(draco);
  }
  return _loader;
}

const high = new Map(), low = new Map(); // piece name -> [part]

// One material's share of a piece. uv is ready for the surface array or the leaf atlas.
function readPart(mesh) {
  const at = mesh.geometry.attributes, n = at.position.count;
  const [surface, slot = ''] = mesh.material.name.split('.');
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2), shade = new Float32Array(n * 3);
  const leaf = surface === 'leaf', tile = leaf ? 1 : TILE[surface] || 1;
  for (let i = 0; i < n; i++) {
    for (let k = 0; k < 3; k++) { pos[i * 3 + k] = at.position.getComponent(i, k); nor[i * 3 + k] = at.normal.getComponent(i, k); shade[i * 3 + k] = at.color ? at.color.getComponent(i, k) : 1; }
    const u = at.uv.getX(i), v = 1 - at.uv.getY(i); // GLB counts from the top
    if (leaf) cellUv(slot, u, v, uv, i * 2);
    else { uv[i * 2] = u / tile; uv[i * 2 + 1] = v / tile; }
  }
  mesh.geometry.computeBoundingBox();
  const { min, max } = mesh.geometry.boundingBox;
  const part = { surface, slot, layer: LAYER[surface] ?? 0, n, index: mesh.geometry.index.array.slice(), pos, nor, uv, shade, min: min.toArray(), max: max.toArray() };
  mesh.geometry.dispose(); mesh.material.dispose();
  return part;
}

handle('kit', 6, async (name, onShare) => {
  const blob = await fetchFile(`assets/models/environment/kit_${name}.glb`, onShare);
  const gltf = await gltfLoader().parseAsync(await blob.arrayBuffer(), '');
  const into = name.endsWith('_low') ? low : high;
  gltf.scene.updateMatrixWorld(true);
  gltf.scene.traverse((o) => {
    if (!o.isMesh) return;
    // A piece with several materials becomes a group with one mesh per material.
    const link = gltf.parser.associations.get(o);
    const node = link && link.nodes !== undefined ? o : o.parent;
    if (!into.has(node.name)) into.set(node.name, []);
    into.get(node.name).push(readPart(o));
  });
});

// The parts of a piece: full detail when it's wanted and here, otherwise the light version.
export function kitPiece(name, full = true) {
  const p = (full && high.get(name)) || low.get(name) || high.get(name);
  if (!p) console.warn(`[kit] ${name} isn't loaded`);
  return p || [];
}

// A piece as its own geometry, for things that move by themselves (doors, breakables, fish).
// dress(part) -> { color, glow, rough, metal } or null to leave the part out. at: where it goes in the geometry.
export const kitParts = (name, full, dress, at = null) => kitPiece(name, full).map((p) => ({ p, d: dress(p), m: at })).filter((x) => x.d);
export const kitGeometry = (name, full, dress) => mergeParts(kitParts(name, full, dress));

const _c = new THREE.Color(), _v = new THREE.Vector3(), _nm = new THREE.Matrix3();
const u8 = (v) => Math.max(0, Math.min(255, Math.round(v * 255)));
export function mergeParts(list) {
  let n = 0, ni = 0;
  for (const { p } of list) { n += p.n; ni += p.index.length; }
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2), tint = new Uint8Array(n * 4), surf = new Uint8Array(n * 4);
  const index = new Uint32Array(ni);
  let o = 0, oi = 0;
  for (const { p, d, m } of list) {
    pos.set(p.pos, o * 3); nor.set(p.nor, o * 3); uv.set(p.uv, o * 2);
    if (m) {
      _nm.getNormalMatrix(m);
      for (let i = o; i < o + p.n; i++) { _v.fromArray(pos, i * 3).applyMatrix4(m).toArray(pos, i * 3); _v.fromArray(nor, i * 3).applyMatrix3(_nm).normalize().toArray(nor, i * 3); }
    }
    _c.set(d.color ?? 0xffffff);
    for (let i = 0; i < p.n; i++) {
      const k = (o + i) * 4;
      tint[k] = u8(Math.sqrt(_c.r * p.shade[i * 3])); tint[k + 1] = u8(Math.sqrt(_c.g * p.shade[i * 3 + 1])); tint[k + 2] = u8(Math.sqrt(_c.b * p.shade[i * 3 + 2]));
      tint[k + 3] = u8((d.glow || 0) / 4);
      surf[k] = p.layer; surf[k + 1] = u8((d.rough ?? 1) / 2); surf[k + 2] = u8(d.metal || 0); surf[k + 3] = d.sway ? u8(d.sway(p.pos[i * 3], p.pos[i * 3 + 1], p.pos[i * 3 + 2])) : 0;
    }
    const flip = m && m.determinant() < 0;
    for (let i = 0; i < p.index.length; i += 3) { index[oi + i] = p.index[i] + o; index[oi + i + 1] = p.index[i + (flip ? 2 : 1)] + o; index[oi + i + 2] = p.index[i + (flip ? 1 : 2)] + o; }
    o += p.n; oi += p.index.length;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setAttribute('aTint', new THREE.BufferAttribute(tint, 4, true));
  g.setAttribute('aSurf', new THREE.BufferAttribute(surf, 4, true));
  g.setIndex(new THREE.BufferAttribute(index, 1));
  g.computeBoundingSphere();
  return g;
}
