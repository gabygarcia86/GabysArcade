/* Loads the models. Their materials are replaced by the game's own (see gfx.js), found by name. */
import { T, surface, sharedSurface, SURFACES } from "./gfx.js";
const BASE = new URL("../../assets/models/", import.meta.url).href, loader = new T.GLTFLoader().setMeshoptDecoder(T.MeshoptDecoder), cache = new Map();
// Which folder a model lives in, by the start of its name
const FOLDER = { block: "environment", slab: "environment", disc: "environment", prop: "environment", item: "items", object: "items", character: "characters", enemy: "enemies", boss: "bosses", weapon: "weapons", armor: "weapons", logo: "logo" };
const path = (n) => `${FOLDER[n.split("_")[0]]}/${n}`;
export function load(name) {
  if (!cache.has(name)) cache.set(name, loader.loadAsync(`${BASE}${path(name)}.glb`).then((g) => { const e = { scene: g.scene, clips: g.animations, name }; g.scene.updateMatrixWorld(true); entries.set(name, e); return e; }).catch((e) => { console.warn(`Byte Size 3: the model ${name} couldn't be loaded (${e.message}).`); cache.delete(name); return null; }));
  return cache.get(name);
}
const entries = new Map(); export const get = (name) => entries.get(name);
export const missing = (names) => [...new Set(names)].filter((n) => !entries.has(n));
let urgent = 0; export async function loadAll(names, onStep) { const q = missing(names); let i = 0, done = 0; onStep?.(0, q.length); urgent++; try { await Promise.all(Array.from({ length: 8 }, async () => { while (i < q.length) { await load(q[i++]); onStep?.(++done, q.length); } })); } finally { urgent--; } }
// In the background: a few at a time, with a breath in between so the picture doesn't stutter, and never in the way of loadAll
const calm = () => new Promise((ok) => (globalThis.requestIdleCallback ? requestIdleCallback(ok, { timeout: 400 }) : setTimeout(ok, 40)));
export async function loadQuietly(names) { const q = missing(names); let i = 0; await Promise.all(Array.from({ length: 3 }, async () => { while (i < q.length) { while (urgent) await new Promise((ok) => setTimeout(ok, 150)); await calm(); if (i < q.length) await load(q[i++]); } })); }
const nameOf = (m) => String(m?.name || "plastic").replace(/\.\d+$/, "");

/* A copy of a model that can move on its own. Characters get their own materials, so they can flash and fade. */
export function make(name, o = {}) {
  const e = entries.get(name); if (!e) return stand(); const skinned = !!e.clips.length || o.char, root = skinned ? T.cloneSkinned(e.scene) : e.scene.clone(true), mats = new Map();
  root.traverse((m) => { if (!m.isMesh) return; const n = nameOf(m.material); if (n === "face" && o.face) m.material = o.face; else if (n === "core" && o.core) m.material = o.core; else if (o.char) { if (!mats.has(n)) mats.set(n, surface(n, { char: 1, ...o.mat })); m.material = mats.get(n); } else m.material = sharedSurface(n, o.mat || {}); m.castShadow = o.shadow !== false; m.receiveShadow = !o.noReceive; m.frustumCulled = !m.isSkinnedMesh; });
  root.userData.mats = [...mats.values()]; root.userData.clips = e.clips; return root;
}
function stand() { const m = new T.Mesh(new T.BoxGeometry(0.6, 0.6, 0.6), new T.MeshBasicMaterial({ color: 0xff5de8 })); m.position.y = 0.3; const g = new T.Group(); g.add(m); g.userData = { mats: [], clips: [] }; return g; }

/* The parts of a model as plain geometry in model space: [{ mat, geo }], for merging and instancing */
const plain = new Map();
export function parts(name) {
  if (plain.has(name)) return plain.get(name); const e = entries.get(name), out = []; if (!e) return out;
  e.scene.traverse((m) => { if (!m.isMesh) return; const g = m.geometry, n = g.attributes.position.count, geo = new T.BufferGeometry(), p = new Float32Array(n * 3), no = new Float32Array(n * 3), uv = new Float32Array(n * 2), u1 = new Float32Array(n * 2), c = new Uint8Array(n * 4), v = new T.Vector3(), nm = new T.Matrix3().getNormalMatrix(m.matrixWorld), A = g.attributes;
    for (let i = 0; i < n; i++) { v.fromBufferAttribute(A.position, i).applyMatrix4(m.matrixWorld).toArray(p, i * 3); v.fromBufferAttribute(A.normal, i).applyMatrix3(nm).normalize().toArray(no, i * 3); if (A.uv) { uv[i * 2] = A.uv.getX(i); uv[i * 2 + 1] = A.uv.getY(i); } if (A.uv1) { u1[i * 2] = A.uv1.getX(i); u1[i * 2 + 1] = A.uv1.getY(i); } else { u1[i * 2] = 0.6; } if (A.color) { c[i * 4] = Math.round(A.color.getX(i) * 255); c[i * 4 + 1] = Math.round(A.color.getY(i) * 255); c[i * 4 + 2] = Math.round(A.color.getZ(i) * 255); c[i * 4 + 3] = A.color.itemSize > 3 ? Math.round(A.color.getW(i) * 255) : 255; } else c.fill(255, i * 4, i * 4 + 4); }
    geo.setAttribute("position", new T.BufferAttribute(p, 3)); geo.setAttribute("normal", new T.BufferAttribute(no, 3)); geo.setAttribute("uv", new T.BufferAttribute(uv, 2)); geo.setAttribute("uv1", new T.BufferAttribute(u1, 2)); geo.setAttribute("color", new T.BufferAttribute(c, 4, true)); geo.setIndex(g.index ? [...g.index.array] : [...Array(n).keys()]); out.push({ mat: nameOf(m.material), geo }); });
  const by = new Map(); for (const q of out) by.has(q.mat) ? by.get(q.mat).push(q.geo) : by.set(q.mat, [q.geo]); const res = [...by].map(([mat, l]) => ({ mat, geo: l.length > 1 ? T.mergeGeometries(l) : l[0] })); plain.set(name, res); return res;
}
export { SURFACES };
