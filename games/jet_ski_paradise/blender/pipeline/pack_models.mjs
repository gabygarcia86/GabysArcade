// Compresses the raw GLB files from Blender into the ones the game loads.
//   npm install --no-save @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions meshoptimizer
//   node pack_models.mjs <raw.glb> <packed.glb> [<raw.glb> <packed.glb> ...]
// Models with light versions of their parts (names ending in _lod or _far) become two files:
// <packed>_light.glb is small, so the main menu can open with it, and <packed>.glb has the rest.
import { statSync } from 'fs';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, meshopt, prune } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';

await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const LIGHT = /_(lod|far)$/;
// Parts whose face shapes the game uses. The rest only carry them along from the head they were made on.
const SHAPES = /^(skin|brows|lashes|top_)/;

async function open(file) {
  const doc = await io.read(file);
  // Blender adds .001 when a name is taken.
  for (const n of doc.getRoot().listNodes()) n.setName(n.getName().replace(/\.\d{3}$/, ''));
  return doc;
}

// Light models are only seen from a distance, so they can do with rounder numbers.
const ROUGH = { level: 'high', quantizePosition: 12, quantizeNormal: 8, quantizeTexcoord: 11 };

async function pack(raw, out, keep, light = false) {
  const doc = await open(raw);
  for (const n of doc.getRoot().listNodes()) {
    if (!n.getMesh()) continue;
    if (!keep(n.getName())) { n.setMesh(null); n.setSkin(null); continue; }
    for (const p of n.getMesh().listPrimitives()) {
      for (const t of p.listTargets()) {
        if (SHAPES.test(n.getName())) t.setAttribute('NORMAL', null);
        else p.removeTarget(t);
      }
    }
  }
  await doc.transform(dedup({ keepUniqueNames: true }), prune({ keepAttributes: true }), meshopt({ encoder: MeshoptEncoder, level: 'medium', ...(light ? ROUGH : {}) }));
  await io.write(out, doc);
  console.log(out, `${(statSync(raw).size / 1024).toFixed(0)} KB -> ${(statSync(out).size / 1024).toFixed(0)} KB`);
}

const args = process.argv.slice(2);
for (let i = 0; i < args.length; i += 2) {
  const [raw, out] = [args[i], args[i + 1]];
  const meshes = (await open(raw)).getRoot().listNodes().filter((n) => n.getMesh());
  if (raw.includes('scenery') || !meshes.some((n) => LIGHT.test(n.getName()))) { await pack(raw, out, () => true); continue; }
  await pack(raw, out, (name) => !LIGHT.test(name));
  await pack(raw, out.replace(/\.glb$/, '_light.glb'), (name) => LIGHT.test(name), true);
}
