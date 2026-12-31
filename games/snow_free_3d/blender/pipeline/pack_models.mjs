// Compresses the raw GLB files from Blender (blender/exports/*_raw.glb) into the ones the game loads.
//   npm install --no-save @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions meshoptimizer
//   node pack_models.mjs
import { statSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';
// The packages can also live in another folder: set PACK_MODULES to it.
const req = createRequire(process.env.PACK_MODULES ? pathToFileURL(path.join(process.env.PACK_MODULES, 'x.js')) : import.meta.url);
const load = (n) => import(pathToFileURL(req.resolve(n)).href);
const { NodeIO } = await load('@gltf-transform/core'), { ALL_EXTENSIONS } = await load('@gltf-transform/extensions'), { dedup, meshopt, prune } = await load('@gltf-transform/functions'), { MeshoptDecoder, MeshoptEncoder } = await load('meshoptimizer');
const game = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const FILES = { character_rider: 'characters/character_rider', snowboard: 'snowboards/snowboard', creature_bigfoot: 'creatures/creature_bigfoot', environment_trees: 'environment/environment_trees', environment_rocks: 'environment/environment_rocks', environment_ramps: 'environment/environment_ramps', environment_props: 'environment/environment_props' };
for (const [from, to] of Object.entries(FILES)) {
  const raw = path.join(game, 'blender/exports', `${from}_raw.glb`), out = path.join(game, 'assets/models', `${to}.glb`);
  const doc = await io.read(raw);
  for (const n of doc.getRoot().listNodes()) n.setName(n.getName().replace(/\.\d{3}$/, ''));
  for (const m of doc.getRoot().listMaterials()) m.setName(m.getName().replace(/\.\d{3}$/, ''));
  await doc.transform(dedup({ keepUniqueNames: true }), prune({ keepAttributes: true }), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
  mkdirSync(path.dirname(out), { recursive: true });
  await io.write(out, doc);
  console.log(to, `${(statSync(raw).size / 1024).toFixed(0)} KB -> ${(statSync(out).size / 1024).toFixed(0)} KB`);
}
