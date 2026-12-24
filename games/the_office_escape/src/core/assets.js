/*
 * Loads the Blender model packs and hands out geometry.
 *
 * A pack holds many models. Each is a node called model__<name> whose parts are called
 * <name>__<Part>, with pivots where the parts move. Materials are called <surface> or
 * <surface>|<Slot>|<default color>; slots can be recolored.
 */
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { SURFACES, materials } from "./materials.js";

/** All the main menu and the office behind it need. The menu waits for these, so keep the list short. */
export const MENU_PACKS = ["architecture_v2", "furniture", "props"];
/** Everything else. Downloads while the menu shows, and a game only starts once it's here. */
export const GAME_PACKS = ["characters", "specials", "extras_v2", "themed", "robots", "roaches"];
const base = new URL("../../assets/models/", import.meta.url);
export const models = new Map();

const loader = new GLTFLoader();
loader.setMeshoptDecoder(MeshoptDecoder);
const packs = new Map(); // pack name -> promise, so nothing downloads twice

function loadPack(pack) {
  if (!packs.has(pack)) {
    const loading = loader.loadAsync(new URL(`${pack}.glb`, base).href).then((gltf) => {
      gltf.scene.updateMatrixWorld(true);
      gltf.scene.traverse((o) => { if (o.name.startsWith("model__")) readModel(o); });
    });
    packs.set(pack, loading);
    loading.catch(() => packs.delete(pack)); // the next call tries again
  }
  return packs.get(pack);
}

/** Resolves when all these packs are ready. Packs that are already here or on their way aren't loaded again. */
export async function loadModels(names, onProgress = () => {}) {
  let done = 0;
  await Promise.all(names.map((pack) => loadPack(pack).then(() => onProgress(++done / names.length))));
}

function floats(attr, size) {
  const out = new Float32Array(attr.count * size);
  for (let i = 0; i < attr.count; i++) for (let k = 0; k < size; k++) out[i * size + k] = attr.getComponent(i, k);
  return out;
}

function readModel(root) {
  const name = root.name.slice(7);
  const prefix = `${name}__`;
  const inv = root.matrixWorld.clone().invert();
  const parts = new Map();
  const slots = {};
  const partOf = (o) => { while (o !== root && !o.name.startsWith(prefix)) o = o.parent; return o; };
  const ensure = (node) => {
    if (parts.has(node)) return parts.get(node);
    const pivot = new THREE.Vector3().setFromMatrixPosition(inv.clone().multiply(node.matrixWorld));
    if (node === root) pivot.set(0, 0, 0);
    else if (node.userData.joint) pivot.fromArray(node.userData.joint); // see blender/pipeline/add_pivots.py
    const part = { name: node === root ? "" : node.name.slice(prefix.length), pivot, parent: null, pieces: [] };
    parts.set(node, part);
    if (node !== root) part.parent = ensure(partOf(node.parent));
    return part;
  };
  root.traverse((o) => {
    if (o !== root && o.name.startsWith(prefix)) ensure(o);
    if (!o.isMesh) return;
    const part = ensure(partOf(o));
    const [surface, slot, color] = o.material.name.split("|");
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(floats(o.geometry.attributes.position, 3), 3));
    g.setAttribute("normal", new THREE.BufferAttribute(floats(o.geometry.attributes.normal, 3), 3));
    g.applyMatrix4(inv.clone().multiply(o.matrixWorld)); // into model space
    const n = g.attributes.position.count;
    g.setAttribute("uv", new THREE.BufferAttribute(o.geometry.attributes.uv ? floats(o.geometry.attributes.uv, 2) : new Float32Array(n * 2), 2));
    g.setAttribute("color", new THREE.BufferAttribute(o.geometry.attributes.color ? floats(o.geometry.attributes.color, 3) : new Float32Array(n * 3).fill(1), 3));
    g.setIndex(o.geometry.index ? Array.from(o.geometry.index.array) : Array.from({ length: n }, (_, i) => i));
    if (slot) slots[slot] = `#${color}`;
    part.pieces.push({ surface, slot: slot || null, color: color ? `#${color}` : null, geometry: g });
  });
  const depth = (p) => (p.parent ? 1 + depth(p.parent) : 0);
  const list = [...parts.values()].sort((a, b) => depth(a) - depth(b)); // parents first
  list.forEach((p, i) => (p.index = i));
  const box = new THREE.Box3();
  for (const p of list) for (const q of p.pieces) { q.geometry.computeBoundingBox(); box.union(q.geometry.boundingBox); }
  models.set(name, { name, parts: list, slots, box, cache: new Map() });
}

export function model(name) {
  const m = models.get(name);
  if (!m) throw new Error(`No model called ${name}`);
  return m;
}

const tint = new THREE.Color();
/** One piece with its color, surface and slot attributes filled in. */
function dress(piece, colors, instanceSlot) {
  const g = piece.geometry.clone();
  const n = g.attributes.position.count;
  const s = SURFACES[piece.surface] || SURFACES.plastic;
  const surf = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) surf[i * 4 + k] = Math.round(s[k] * 255);
  const live = piece.slot && piece.slot === instanceSlot;
  const col = g.attributes.color.array;
  if (piece.slot && !live) {
    tint.set(colors?.[piece.slot] ?? piece.color);
    for (let i = 0; i < n; i++) { col[i * 3] *= tint.r; col[i * 3 + 1] *= tint.g; col[i * 3 + 2] *= tint.b; }
  }
  const packed = new Uint16Array(n * 4);
  for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) packed[i * 4 + k] = Math.min(65535, Math.round(col[i * 3 + k] * 65535)); packed[i * 4 + 3] = 65535; }
  g.setAttribute("color", new THREE.BufferAttribute(packed, 4, true));
  g.setAttribute("aSurf", new THREE.BufferAttribute(surf, 4, true));
  g.setAttribute("aSlot", new THREE.BufferAttribute(new Uint8Array(n).fill(live ? 255 : 0), 1, true));
  return g;
}

const keyOf = (opts) => JSON.stringify([opts.colors || 0, opts.hide || 0, opts.slot || 0, opts.only || 0]);

/** A hidden part hides everything attached to it. */
function shown(part, hide) {
  for (let p = part; p; p = p.parent) if (hide?.includes(p.name)) return false;
  return true;
}

/**
 * Every visible part of a model merged into { solid, glass, glow }.
 *   colors  { Slot: "#rrggbb" }   hide  part names to leave out
 *   slot    the slot that takes the instance color
 *   split   true keeps glowing surfaces apart so they can be switched
 */
export function merged(name, opts = {}) {
  const m = model(name);
  const key = `m${opts.split ? 1 : 0}${keyOf(opts)}`;
  if (m.cache.has(key)) return m.cache.get(key);
  const groups = { solid: [], glass: [], glow: [] };
  for (const part of m.parts) {
    if (!shown(part, opts.hide) || (opts.only && !opts.only.includes(part.name))) continue;
    for (const piece of part.pieces) {
      const kind = piece.surface === "glass" ? "glass" : piece.surface === "glow" && opts.split ? "glow" : "solid";
      groups[kind].push(dress(piece, opts.colors, opts.slot));
    }
  }
  const out = {};
  for (const k of Object.keys(groups)) if (groups[k].length) { out[k] = groups[k].length > 1 ? mergeGeometries(groups[k]) : groups[k][0]; out[k].userData.shared = true; }
  m.cache.set(key, out);
  return out;
}

/** A model as an object with movable parts: object.userData.parts.Lid.rotation.x = 1 */
export function instantiate(name, opts = {}) {
  const m = model(name);
  const key = `p${keyOf(opts)}`;
  if (!m.cache.has(key)) {
    m.cache.set(key, m.parts.map((part) => {
      if (!shown(part, opts.hide)) return null;
      const groups = { solid: [], glass: [] };
      for (const piece of part.pieces) groups[piece.surface === "glass" ? "glass" : "solid"].push(dress(piece, opts.colors, null).translate(-part.pivot.x, -part.pivot.y, -part.pivot.z));
      const out = {};
      for (const k of Object.keys(groups)) if (groups[k].length) { out[k] = mergeGeometries(groups[k]); out[k].userData.shared = true; }
      return out;
    }));
  }
  const geos = m.cache.get(key);
  const root = new THREE.Group();
  root.name = name;
  const parts = {};
  const nodes = [];
  m.parts.forEach((part, i) => {
    if (!geos[i]) return;
    const node = part.parent || part.name ? new THREE.Group() : root;
    if (node !== root) {
      node.position.copy(part.pivot).sub(part.parent ? part.parent.pivot : new THREE.Vector3());
      (part.parent ? nodes[part.parent.index] : root).add(node);
      parts[part.name] = node;
    }
    nodes[i] = node;
    for (const [k, g] of Object.entries(geos[i])) {
      const mesh = new THREE.Mesh(g, opts.material || materials[k]);
      mesh.castShadow = k === "solid" && !opts.material;
      mesh.receiveShadow = k === "solid";
      node.add(mesh);
    }
  });
  root.userData.parts = parts;
  return root;
}

/** A model as one skinned mesh: every part is a bone. One draw call per character. */
export function skinned(name, opts = {}) {
  const m = model(name);
  const key = `s${keyOf(opts)}`;
  if (!m.cache.has(key)) {
    const bones = m.parts.filter((p) => shown(p, opts.hide));
    const list = [];
    bones.forEach((part, b) => {
      for (const piece of part.pieces) {
        const g = dress(piece, opts.colors, null);
        const n = g.attributes.position.count;
        const index = new Uint8Array(n * 4), weight = new Uint8Array(n * 4);
        for (let i = 0; i < n; i++) { index[i * 4] = b; weight[i * 4] = 255; }
        g.setAttribute("skinIndex", new THREE.BufferAttribute(index, 4));
        g.setAttribute("skinWeight", new THREE.BufferAttribute(weight, 4, true));
        list.push(g);
      }
    });
    const geometry = mergeGeometries(list);
    geometry.userData.shared = true;
    geometry.computeBoundingSphere();
    m.cache.set(key, { geometry, bones });
  }
  const { geometry, bones } = m.cache.get(key);
  const parts = {};
  const nodes = bones.map((p) => { const bone = new THREE.Bone(); bone.name = p.name; if (p.name) parts[p.name] = bone; return bone; });
  const root = new THREE.Group();
  bones.forEach((p, i) => {
    const parent = p.parent ? bones.indexOf(p.parent) : -1;
    nodes[i].position.copy(p.pivot).sub(parent >= 0 ? p.parent.pivot : new THREE.Vector3());
    (parent >= 0 ? nodes[parent] : root).add(nodes[i]);
  });
  const mesh = new THREE.SkinnedMesh(geometry, opts.material || materials.solid);
  root.add(mesh);
  root.updateMatrixWorld(true);
  mesh.bind(new THREE.Skeleton(nodes), new THREE.Matrix4());
  mesh.boundingSphere = new THREE.Sphere(geometry.boundingSphere.center.clone(), geometry.boundingSphere.radius * 1.6);
  mesh.castShadow = !opts.material;
  mesh.receiveShadow = !opts.material;
  for (const n of nodes) n.userData.rest = { p: n.position.clone() };
  root.userData = { parts, mesh };
  return root;
}
