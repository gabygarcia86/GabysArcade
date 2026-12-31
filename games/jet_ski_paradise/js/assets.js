// Loads the 3D models and textures and hands the models out as plain vertex arrays that the game
// merges into as few meshes as possible.
//
// Nothing here loads all at once. need() fetches what a screen or a ride can't do without, and
// later() fetches the rest in the background. Every file is loaded only once. What the main menu
// and each kind of ride need is listed in js/needs.js.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

const MODELS = {
  scenery: 'environment/environment_scenery',
  rider_male: 'characters/character_rider_male', rider_female: 'characters/character_rider_female',
};
export const SKI_IDS = ['paradise100', 'waverunner', 'oceanbeast', 'turbosplash', 'aquaracer', 'stormchaser', 'hydrox', 'ultimatepro'];
for (const id of SKI_IDS) MODELS[`ski_${id}`] = `vehicles/vehicle_jetski_${id}`;
// Riders and skis also have a small file with their light versions: rider_male_light and so on.
for (const name of Object.keys(MODELS)) if (name !== 'scenery') MODELS[`${name}_light`] = `${MODELS[name]}_light`;
const IMAGES = {
  world_color: 'world/texture_world_color', world_relief: 'world/texture_world_relief', foliage: 'world/texture_foliage', lava: 'world/texture_lava_emission',
  skin_male_head: 'rider/skin_male_head', skin_male_body: 'rider/skin_male_body', face_male_masks: 'rider/face_male_masks',
  skin_female_head: 'rider/skin_female_head', skin_female_body: 'rider/skin_female_body', face_female_masks: 'rider/face_female_masks',
  eye: 'rider/eye_brown', hair_short_male: 'rider/hair_short_male', hair_short_female: 'rider/hair_short_female',
  hair_ponytail: 'rider/hair_ponytail', hair_long: 'rider/hair_long', hair_strands: 'rider/hair_strands',
  decals: 'jetski/jetski_decals',
  deck_mat_normal: 'materials/texture_deck_mat_normal', deck_mat_roughness: 'materials/texture_deck_mat_roughness',
  seat_vinyl_normal: 'materials/texture_seat_vinyl_normal', seat_vinyl_roughness: 'materials/texture_seat_vinyl_roughness',
  neoprene_normal: 'materials/texture_neoprene_normal', jersey_normal: 'materials/texture_jersey_normal',
  carbon_normal: 'materials/texture_carbon_normal',
};

export const images = {}; // name -> HTMLImageElement
export const models = {}; // name -> { nodes: { name: { parts: { material: part }, pivot } }, joints }. Light and full versions share a name.

const base = new URL('../assets/', import.meta.url).href;

const _v = new THREE.Vector3();

function floats(attr, size) {
  if (!attr) return null;
  const out = new Float32Array(attr.count * size);
  for (let i = 0; i < attr.count; i++) for (let k = 0; k < size; k++) out[i * size + k] = attr.getComponent(i, k);
  return out;
}

// One mesh of a GLB as float arrays in model space.
function readPart(mesh, matrix, boneOrder) {
  const g = mesh.geometry;
  const at = g.attributes;
  const n = at.position.count;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3);
  const nm = new THREE.Matrix3().getNormalMatrix(matrix);
  for (let i = 0; i < n; i++) {
    _v.fromBufferAttribute(at.position, i).applyMatrix4(matrix).toArray(pos, i * 3);
    _v.fromBufferAttribute(at.normal, i).applyMatrix3(nm).normalize().toArray(nor, i * 3);
  }
  const part = { n, index: g.index.array.slice(), pos, nor, uv: floats(at.uv, 2), uv1: floats(at.uv1, 2), col: floats(at.color, 3) };
  if (boneOrder) {
    part.si = new Uint8Array(n * 4);
    part.sw = new Uint16Array(n * 4);
    for (let i = 0; i < n; i++) {
      let sum = 0;
      for (let k = 0; k < 4; k++) sum += at.skinWeight.getComponent(i, k);
      for (let k = 0; k < 4; k++) {
        part.si[i * 4 + k] = boneOrder[at.skinIndex.getComponent(i, k)];
        part.sw[i * 4 + k] = Math.round(at.skinWeight.getComponent(i, k) / (sum || 1) * 65535);
      }
    }
  }
  const names = mesh.morphTargetDictionary;
  if (names && g.morphAttributes.position) {
    const lin = new THREE.Matrix3().setFromMatrix4(matrix);
    part.morphs = {};
    for (const name in names) {
      const src = g.morphAttributes.position[names[name]], d = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) _v.fromBufferAttribute(src, i).applyMatrix3(lin).toArray(d, i * 3);
      part.morphs[name] = d;
    }
  }
  return part;
}

export const BONES = ['hips', 'spine', 'chest', 'neck', 'head', 'armL', 'foreL', 'handL', 'armR', 'foreR', 'handR', 'thighL', 'shinL', 'footL', 'thighR', 'shinR', 'footR'];

function digest(gltf) {
  const root = gltf.scene;
  root.updateMatrixWorld(true);
  const out = { nodes: {}, joints: null };
  root.traverse((o) => {
    if (!o.isMesh) return;
    // A node with several materials becomes a group with one mesh per material.
    const link = gltf.parser.associations.get(o);
    const node = link && link.nodes !== undefined ? o : o.parent;
    let matrix = o.matrixWorld, order = null;
    if (o.isSkinnedMesh) {
      const sk = o.skeleton;
      order = sk.bones.map((b) => BONES.indexOf(b.name));
      matrix = new THREE.Matrix4().multiplyMatrices(sk.bones[0].matrixWorld, sk.boneInverses[0]).multiply(o.bindMatrix);
    }
    const entry = out.nodes[node.name] || (out.nodes[node.name] = { parts: {}, pivot: new THREE.Vector3().setFromMatrixPosition(node.matrixWorld) });
    entry.parts[o.material.name] = readPart(o, matrix, order);
  });
  root.traverse((o) => { if (o.isBone) { out.joints = out.joints || {}; out.joints[o.name] = new THREE.Vector3().setFromMatrixPosition(o.matrixWorld); } });
  root.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } });
  return out;
}

// ---------------------------------------------------------------- Downloading
const MAX_AT_ONCE = 4; // Small web servers drop connections when a page asks for everything together.
const TRIES = 5;
const RETRY_AFTER = 500; // ms, longer after each failure
const SILENT = 3000; // ms without any data before the file is asked for a second time
const DEAD = 30000; // ms without any data before a download is given up

async function download(url, stop, onShare, onSilent) {
  let quiet = 0, dead = 0;
  const alive = () => {
    clearTimeout(quiet); clearTimeout(dead);
    // The extra moment is for data that came in while the game was busy.
    quiet = setTimeout(() => { quiet = setTimeout(onSilent, 500); }, SILENT);
    dead = setTimeout(() => stop.abort(), DEAD);
  };
  try {
    alive();
    const res = await fetch(url, { signal: stop.signal });
    if (!res.ok) throw Object.assign(new Error(`${res.status} ${url}`), { missing: res.status === 404 });
    const total = Number(res.headers.get('content-length')) || 0;
    const chunks = [];
    let got = 0;
    for (const reader = res.body.getReader(); ;) {
      const { done, value } = await reader.read();
      if (done) break;
      alive();
      chunks.push(value);
      got += value.length;
      if (total) onShare(Math.min(1, got / total));
    }
    return new Blob(chunks, { type: res.headers.get('content-type') || '' });
  } finally { clearTimeout(quiet); clearTimeout(dead); }
}

// Asks again when a download fails, and also when it goes silent. A silent one keeps its chance:
// whichever finishes first is used, and the others are stopped.
function fetchFile(url, onShare) {
  const open = new Set();
  let tries = 0, share = 0, finished = false;
  return new Promise((resolve, reject) => {
    const start = () => {
      if (finished) return;
      const stop = new AbortController();
      open.add(stop);
      tries++;
      let asked = false;
      const again = () => { if (!asked && tries < TRIES) { asked = true; start(); } };
      download(url, stop, (v) => { if (v > share) onShare(share = v); }, again).then(resolve, (error) => {
        open.delete(stop);
        if (finished || (open.size && !error.missing)) return;
        if (error.missing || tries >= TRIES) reject(error); else setTimeout(start, RETRY_AFTER * 2 ** (tries - 1));
      });
    };
    start();
  }).finally(() => { finished = true; for (const stop of open) stop.abort(); });
}

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);

async function loadModel(name, onShare) {
  const file = await fetchFile(`${base}models/${MODELS[name]}.glb`, onShare);
  const out = digest(await loader.parseAsync(await file.arrayBuffer(), ''));
  const target = name.replace(/_light$/, '');
  const into = models[target] || (models[target] = { nodes: {}, joints: null });
  Object.assign(into.nodes, out.nodes);
  into.joints = into.joints || out.joints;
}

async function loadImage(name, onShare) {
  const link = URL.createObjectURL(await fetchFile(`${base}textures/${IMAGES[name]}.webp`, onShare));
  const img = new Image();
  img.src = link;
  try { await img.decode(); images[name] = img; } finally { URL.revokeObjectURL(link); }
}

// ---------------------------------------------------------------- The queue
const jobs = new Map(); // name -> { name, share, state, urgent, promise, resolve, reject }
const listeners = new Set();
let running = 0, held = false;

export const loaded = (names) => names.every((n) => jobs.get(n)?.state === 'done');

// Calls fn(name) for every file that arrives, such as to swap in a texture that was still missing.
export const onLoaded = (fn) => { listeners.add(fn); };

// While held, only files that something is waiting for are fetched. Unpacking a model takes a moment,
// which would show as a hiccup during a ride.
export function holdBackground(on) {
  if (on === held) return;
  held = on;
  pump();
}

function add(name, urgent) {
  let job = jobs.get(name);
  if (!job) {
    job = { name, share: 0, state: 'queued', urgent };
    job.promise = new Promise((resolve, reject) => { job.resolve = resolve; job.reject = reject; });
    job.promise.catch(() => {}); // whoever waits for it handles it
    jobs.set(name, job);
  }
  job.urgent = job.urgent || urgent;
  return job;
}

function pump() {
  while (running < MAX_AT_ONCE) {
    const queued = [...jobs.values()].filter((j) => j.state === 'queued');
    const job = queued.find((j) => j.urgent) || (held ? null : queued[0]);
    if (!job) return;
    run(job);
  }
}

async function run(job) {
  running++;
  job.state = 'loading';
  const onShare = (v) => { job.share = v; };
  try {
    if (MODELS[job.name]) await loadModel(job.name, onShare);
    // The game still works without a picture, so a missing one only leaves a warning.
    else await loadImage(job.name, onShare).catch((error) => console.warn(`Missing texture: ${IMAGES[job.name]}`, error));
    job.share = 1;
    job.state = 'done';
    for (const fn of listeners) fn(job.name);
    job.resolve();
  } catch (error) {
    console.warn(`Couldn't load ${job.name}`, error);
    jobs.delete(job.name); // the next need() tries again
    job.reject(Object.assign(new Error(`Couldn't download ${job.name}`), { download: true }));
  } finally {
    running--;
    pump();
  }
}

// Resolves when all these files are ready. They go before everything in the background.
export async function need(names, onProgress = null) {
  const list = names.map((n) => add(n, true));
  pump();
  const size = (j) => (MODELS[j.name] ? 4 : 1);
  const total = list.reduce((s, j) => s + size(j), 0) || 1;
  const show = () => onProgress(list.reduce((s, j) => s + size(j) * j.share, 0) / total);
  const timer = onProgress && setInterval(show, 80);
  try { await Promise.all(list.map((j) => j.promise)); } finally { clearInterval(timer); }
  if (onProgress) onProgress(1);
}

// Fetches files in the background, in this order. A file that fails is fetched again when something needs it.
export function later(names) {
  for (const n of names) add(n, false);
  pump();
}
