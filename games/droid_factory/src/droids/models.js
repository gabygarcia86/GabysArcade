/*
 * GLB loading and the component registry.
 *
 * Each category pack (assets/models/...) holds every component of that category as a
 * top-level node named by its catalog id. Sockets are child empties "<id>__S_<name>";
 * moving sub-parts are children "<id>__<role>". See blender/pipeline/df_lib.py.
 */
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/addons/loaders/DRACOLoader.js";

const BASE = new URL("../../assets/models/", import.meta.url).href;
export const PACKS = {
  body: "components/bodies.glb",
  dome: "components/domes.glb",
  mobility: "components/mobility.glb",
  armor: "components/armor.glb",
  accessory: "accessories/accessories.glb",
  weapon: "weapons/weapons.glb",
};

let loader = null;
function getLoader() {
  if (loader) return loader;
  const draco = new DRACOLoader();
  draco.setDecoderPath("https://cdn.jsdelivr.net/npm/three@0.186.1/examples/jsm/libs/draco/gltf/");
  loader = new GLTFLoader();
  loader.setDRACOLoader(draco);
  return loader;
}

export function loadGLB(url, onProgress) {
  return new Promise((resolve, reject) => {
    getLoader().load(url, resolve, (e) => onProgress && e.total && onProgress(e.loaded / e.total), (err) => reject(new Error(`Couldn't load ${url.split("/").pop()}: ${err.message || err}`)));
  });
}

const templates = {};

function prepare(node, category) {
  node.userData.category = category;
  node.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
      o.userData.slot = o.material && o.material.name;
    }
  });
}

/** Loads every component pack. onProgress(0..1). */
export async function loadParts(onProgress) {
  const entries = Object.entries(PACKS);
  const prog = new Array(entries.length).fill(0);
  const report = () => onProgress && onProgress(prog.reduce((a, b) => a + b, 0) / entries.length);
  await Promise.all(entries.map(async ([cat, path], i) => {
    const gltf = await loadGLB(BASE + path, (p) => { prog[i] = p * 0.95; report(); });
    for (const node of [...gltf.scene.children]) {
      prepare(node, cat);
      templates[node.name] = node;
    }
    prog[i] = 1;
    report();
  }));
}

export function hasPart(id) {
  return !!templates[id];
}

/** A fresh copy of a component (geometry shared, materials replaced later). */
export function clonePart(id) {
  const t = templates[id];
  if (!t) return null;
  const c = t.clone(true);
  c.position.set(0, 0, 0);
  c.rotation.set(0, 0, 0);
  c.scale.set(1, 1, 1);
  c.traverse((o) => { if (o.isMesh) o.userData.slot = o.material && o.material.name; });
  return c;
}

/** Map of socket name -> Object3D for one component (direct sockets only). */
export function socketsOf(part) {
  const out = {};
  const id = part.name;
  part.traverse((o) => {
    const k = o.name.indexOf("__S_");
    if (k > 0 && o.name.slice(0, k) === id) out[o.name.slice(k + 4)] = o;
  });
  return out;
}

/**
 * Children whose role starts with prefix, e.g. "spin" or "leg".
 * A glTF node with several materials loads as a Group whose child meshes reuse its name
 * (legs_standard__legL_1, ...): only the outermost match is returned, so a leg isn't moved twice.
 */
export function rolesOf(part, prefix) {
  const out = [];
  const found = new Set();
  const id = part.name;
  part.traverse((o) => {
    if (o === part) return;
    for (let p = o.parent; p && p !== part; p = p.parent) if (found.has(p)) return;
    const k = o.name.indexOf("__");
    if (k > 0 && o.name.slice(0, k) === id && o.name.slice(k + 2).startsWith(prefix)) { out.push(o); found.add(o); }
  });
  return out;
}

const arenaCache = new Map();
export async function loadArenaModel(id) {
  if (!arenaCache.has(id)) arenaCache.set(id, loadGLB(`${BASE}arenas/${id}.glb`).catch((e) => { arenaCache.delete(id); throw e; }));
  const gltf = await arenaCache.get(id);
  return gltf.scene.clone(true);
}

let factoryPromise = null;
export async function loadFactoryModel() {
  if (!factoryPromise) factoryPromise = loadGLB(`${BASE}environments/factory.glb`);
  const gltf = await factoryPromise;
  return gltf.scene;
}

/** Preload an arena in the background (lazy loading). */
export function prefetchArena(id) {
  loadArenaModel(id).catch(() => {});
}

export { THREE };
