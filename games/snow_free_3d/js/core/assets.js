// Downloads models, textures and mountain shapes, a few at a time and each file only once.
//   need(names)   waits for these files. They go before everything else.
//   later(names)  fetches the rest in the background.
// Which files belong to which step is listed in needs.js.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

const MODELS = {
  rider: 'characters/character_rider', board: 'snowboards/snowboard', bigfoot: 'creatures/creature_bigfoot',
  trees: 'environment/environment_trees', rocks: 'environment/environment_rocks', ramps: 'environment/environment_ramps', props: 'environment/environment_props',
};
const SHAPES = { mountain_1: 1, mountain_2: 1, mountain_3: 1 };
// kind: color is a picture (sRGB), data is a map with numbers. fill: what stands in until it arrives, or if it's missing.
const IMAGES = {
  snow_fine: ['textures/snow/snow_fine_nh', 'data', [128, 128, 128, 255]], snow_ripple: ['textures/snow/snow_ripple_nh', 'data', [128, 128, 128, 255]],
  rock_color: ['textures/environment/rock_color', 'color', [120, 118, 116, 255]], rock_nr: ['textures/environment/rock_nr', 'data', [128, 128, 200, 255]],
  bark_color: ['textures/wood/bark_color', 'color', [84, 66, 52, 255]], bark_nr: ['textures/wood/bark_nr', 'data', [128, 128, 220, 255]],
  planks_color: ['textures/wood/planks_color', 'color', [130, 96, 64, 255]], planks_nr: ['textures/wood/planks_nr', 'data', [128, 128, 190, 255]],
  ice_color: ['textures/ice/ice_color', 'color', [150, 195, 220, 255]], ice_nr: ['textures/ice/ice_nr', 'data', [128, 128, 40, 255]],
  foliage: ['textures/environment/foliage', 'color', [60, 80, 60, 0]], impostors: ['textures/environment/tree_impostors', 'color', [60, 80, 60, 0]],
  mountains: ['textures/environment/mountains_nr', 'data', [128, 128, 64, 255]],
  rider_color: ['textures/characters/rider_color', 'color', [200, 200, 200, 255]], rider_normal: ['textures/characters/rider_normal', 'data', [128, 128, 255, 255]], rider_arm: ['textures/characters/rider_arm', 'data', [255, 180, 0, 255]],
  bigfoot_color: ['textures/characters/bigfoot_color', 'color', [110, 74, 48, 255]], bigfoot_normal: ['textures/characters/bigfoot_normal', 'data', [128, 128, 255, 255]], bigfoot_arm: ['textures/characters/bigfoot_arm', 'data', [255, 220, 0, 255]],
  bigfoot_fur: ['textures/characters/bigfoot_fur', 'color', [110, 74, 48, 0]],
  puffs: ['effects/powder_puffs', 'data', [128, 128, 200, 0]], burst: ['effects/powder_burst', 'data', [128, 128, 128, 0]],
};

export const models = {}; // name -> { parts: { node: { material: BufferGeometry } }, scene }
export const shapes = {}; // name -> Uint16Array
const textures = {};

const base = new URL('../../assets/', import.meta.url).href;

// The texture can be used at once. The picture appears in it when it has arrived.
export function texture(name) {
  if (textures[name]) return textures[name];
  const [, kind, fill] = IMAGES[name], t = new THREE.DataTexture(new Uint8Array(fill), 1, 1);
  const out = new THREE.Texture(t.image); out.isDataTexture = true;
  out.wrapS = out.wrapT = THREE.RepeatWrapping; out.flipY = false; out.anisotropy = texture.anisotropy; out.generateMipmaps = false; out.minFilter = out.magFilter = THREE.LinearFilter;
  out.colorSpace = kind === 'color' ? THREE.SRGBColorSpace : THREE.NoColorSpace; out.needsUpdate = true; out.name = name;
  return (textures[name] = out);
}
texture.anisotropy = 4;
export function setAnisotropy(n) { texture.anisotropy = n; for (const t of Object.values(textures)) if (t.anisotropy !== n) { t.anisotropy = n; if (!t.isDataTexture) t.needsUpdate = true; } }

// ---------------------------------------------------------------- Downloading
const MAX_AT_ONCE = 4, TRIES = 5, RETRY_AFTER = 500, SILENT = 4000, DEAD = 30000; // ms

async function download(url, stop, onShare, onSilent) {
  let quiet = 0, dead = 0;
  const alive = () => { clearTimeout(quiet); clearTimeout(dead); quiet = setTimeout(onSilent, SILENT); dead = setTimeout(() => stop.abort(), DEAD); };
  try {
    alive();
    const res = await fetch(url, { signal: stop.signal });
    if (!res.ok) throw Object.assign(new Error(`${res.status} ${url}`), { missing: res.status === 404 });
    const total = Number(res.headers.get('content-length')) || 0, chunks = []; let got = 0;
    for (const reader = res.body.getReader(); ;) {
      const { done, value } = await reader.read(); if (done) break;
      alive(); chunks.push(value); got += value.length; if (total) onShare(Math.min(1, got / total));
    }
    return new Blob(chunks, { type: res.headers.get('content-type') || '' });
  } finally { clearTimeout(quiet); clearTimeout(dead); }
}
// Asks again when a download fails or goes silent. Whichever attempt finishes first is used.
function fetchFile(url, onShare) {
  const open = new Set(); let tries = 0, share = 0, finished = false;
  return new Promise((resolve, reject) => {
    const start = () => {
      if (finished) return;
      const stop = new AbortController(); open.add(stop); tries++; let asked = false;
      const again = () => { if (!asked && tries < TRIES) { asked = true; start(); } };
      download(url, stop, (v) => { if (v > share) onShare(share = v); }, again).then(resolve, (error) => {
        open.delete(stop); if (finished || (open.size && !error.missing)) return;
        if (error.missing || tries >= TRIES) reject(error); else setTimeout(start, RETRY_AFTER * 2 ** (tries - 1));
      });
    };
    start();
  }).finally(() => { finished = true; for (const stop of open) stop.abort(); });
}

// ---------------------------------------------------------------- Unpacking
const gltf = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
function toFloats(attr) { const n = attr.itemSize, out = new Float32Array(attr.count * n); for (let i = 0; i < attr.count; i++) for (let k = 0; k < n; k++) out[i * n + k] = attr.getComponent(i, k); return new THREE.BufferAttribute(out, n); }
async function loadModel(name, onShare) {
  const file = await fetchFile(`${base}models/${MODELS[name]}.glb`, onShare), { scene } = await gltf.parseAsync(await file.arrayBuffer(), ''), parts = {};
  scene.updateMatrixWorld(true);
  scene.traverse((o) => {
    if (!o.isMesh || o.isSkinnedMesh) return;
    const g = o.geometry.clone(), node = o.parent && o.parent !== scene ? o.parent.name : o.name;
    g.setAttribute('position', toFloats(g.attributes.position)); g.setAttribute('normal', toFloats(g.attributes.normal)); g.applyMatrix4(o.matrixWorld);
    (parts[node] ??= {})[o.material.name] = g;
  });
  models[name] = { parts, scene };
}
async function loadImage(name, onShare) {
  const link = URL.createObjectURL(await fetchFile(`${base}${IMAGES[name][0]}.webp`, onShare)), img = new Image();
  img.src = link;
  try { await img.decode(); } finally { URL.revokeObjectURL(link); }
  const t = texture(name); t.dispose(); t.isDataTexture = false; t.image = img; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.needsUpdate = true;
}

// ---------------------------------------------------------------- The queue
const jobs = new Map(); let running = 0, held = false;
export const loaded = (names) => names.every((n) => jobs.get(n)?.state === 'done');
// While held, only files that something is waiting for are fetched, so unpacking never causes a hiccup in a run.
export function holdBackground(on) { if (on !== held) { held = on; pump(); } }
function add(name, urgent) {
  let job = jobs.get(name);
  if (!job) {
    job = { name, share: 0, state: 'queued', urgent }; job.promise = new Promise((resolve, reject) => { job.resolve = resolve; job.reject = reject; });
    job.promise.catch(() => {}); jobs.set(name, job);
  }
  job.urgent = job.urgent || urgent; return job;
}
function pump() {
  while (running < MAX_AT_ONCE) {
    const queued = [...jobs.values()].filter((j) => j.state === 'queued'), job = queued.find((j) => j.urgent) || (held ? null : queued[0]);
    if (!job) return; run(job);
  }
}
async function run(job) {
  running++; job.state = 'loading'; const onShare = (v) => { job.share = v; }, n = job.name;
  try {
    if (MODELS[n]) await loadModel(n, onShare);
    else if (SHAPES[n]) shapes[n] = new Uint16Array(await (await fetchFile(`${base}models/environment/${n}.bin`, onShare)).arrayBuffer());
    else await loadImage(n, onShare).catch((error) => console.warn(`Missing picture: ${IMAGES[n][0]}`, error)); // the game still works without it
    job.share = 1; job.state = 'done'; job.resolve();
  } catch (error) {
    console.warn(`Couldn't load ${n}`, error); jobs.delete(n); // the next need() tries again
    job.reject(Object.assign(new Error(`Couldn't download ${n}`), { download: true }));
  } finally { running--; pump(); }
}
export async function need(names, onProgress = null) {
  const list = names.map((n) => add(n, true)); pump();
  const size = (j) => (MODELS[j.name] ? 3 : 1), total = list.reduce((s, j) => s + size(j), 0) || 1;
  const timer = onProgress && setInterval(() => onProgress(list.reduce((s, j) => s + size(j) * j.share, 0) / total), 80);
  try { await Promise.all(list.map((j) => j.promise)); } finally { clearInterval(timer); }
  onProgress?.(1);
}
export function later(names) { for (const n of names) add(n, false); pump(); }
