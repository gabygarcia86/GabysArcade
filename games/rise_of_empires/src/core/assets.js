/*
 * GLB loading with a cache. Every model is loaded once and cloned for each use
 * (clones share geometry, so twelve swordsmen cost one swordsman's memory).
 */
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/addons/loaders/DRACOLoader.js";

const BASE = new URL("../../assets/models/", import.meta.url).href;
const draco = new DRACOLoader();
draco.setDecoderPath("https://cdn.jsdelivr.net/npm/three@0.186.1/examples/jsm/libs/draco/gltf/");
const loader = new GLTFLoader();
loader.setDRACOLoader(draco);

const cache = new Map();

/** Loads assets/models/<path> once; resolves to the glTF scene (don't modify it: clone it). */
export function loadModel(path) {
  if (!cache.has(path)) {
    const p = new Promise((resolve, reject) => {
      loader.load(BASE + path, (g) => {
        g.scene.traverse((o) => {
          if (o.isMesh) {
            o.castShadow = true;
            o.receiveShadow = true;
          }
        });
        resolve(g.scene);
      }, undefined, (e) => reject(new Error(`Couldn't load ${path}: ${e && e.message ? e.message : e}`)));
    });
    p.catch(() => cache.delete(path));
    cache.set(path, p);
  }
  return cache.get(path);
}

export function isLoaded(path) {
  return cache.has(path);
}

/** Loads many models, reporting progress (0..1). Failures are collected, not thrown. */
export async function preload(paths, onProgress) {
  let done = 0;
  const failed = [];
  await Promise.all(paths.map((p) => loadModel(p).catch(() => failed.push(p)).finally(() => {
    done++;
    if (onProgress) onProgress(done / paths.length);
  })));
  return failed;
}

/** Clone that keeps geometry shared but gives the copy its own transforms. */
export function cloneModel(scene) {
  return scene.clone(true);
}

export const unitPath = (id) => `units/${id}.glb`;
export const basePath = (faction) => `units/bases/${faction}.glb`;
export const envPath = (map) => `environment/${map}.glb`;
export const BOARD_PATH = "environment/board.glb";
export const DICE_PATH = "props/dice.glb";
export const PROJECTILES_PATH = "props/projectiles.glb";
export const STRUCTURES_PATH = "props/structures.glb";

/** Finds a named node in a loaded scene. */
export function findNode(root, name) {
  let out = null;
  root.traverse((o) => { if (!out && o.name === name) out = o; });
  return out;
}

export function disposeTree(root) {
  root.traverse((o) => {
    if (o.userData && o.userData.ownMaterial && o.material) {
      (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => m.dispose());
    }
  });
}

export { THREE };
