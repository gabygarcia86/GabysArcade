// Turns the raw GLB files from Blender (blender/exports/*_raw.glb) into the small ones the game loads.
//   npm install --no-save @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions meshoptimizer sharp
//   node pack_models.mjs [robot] [props] [toys] [insects] [ufo]
// The packages can also live in another folder: set PACK_MODULES to it.
import { statSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';

const req = createRequire(process.env.PACK_MODULES ? pathToFileURL(path.join(process.env.PACK_MODULES, 'x.js')) : import.meta.url);
const load = (name) => import(pathToFileURL(req.resolve(name)).href);
const { NodeIO } = await load('@gltf-transform/core');
const { ALL_EXTENSIONS } = await load('@gltf-transform/extensions');
const { dedup, meshopt, prune, simplify, textureCompress, weld } = await load('@gltf-transform/functions');
const { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } = await load('meshoptimizer');
const sharp = (await load('sharp')).default;

const game = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready, MeshoptSimplifier.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });

// light: the share of triangles that stays, as long as the shape moves by less than `error` of its size.
// The _light files are for phones and the Low and Medium presets. The _parts files hold everything
// that isn't on the robot a new player starts with.
const JOBS = {
  robot: ['character_robot', 'character_robot_parts'].flatMap((name) => [
    { from: `${name}_raw`, to: `characters/${name}`, light: 0.6, error: 0.0012 },
    { from: `${name}_raw`, to: `characters/${name}_light`, light: 0.3, error: 0.004 },
  ]),
  props: [{ from: 'environment_props_raw', to: 'environment/environment_props', quality: 72 }],
  toys: [{ from: 'prop_gag_toys_raw', to: 'props/prop_gag_toys' }],
  insects: [{ from: 'insects_raw', to: 'creatures/insects' }],
  ufo: [{ from: 'vehicle_ufo_raw', to: 'vehicles/vehicle_ufo' }],
};
const wanted = process.argv.slice(2);
const count = (doc) => doc.getRoot().listMeshes().flatMap((m) => m.listPrimitives()).reduce((n, p) => n + (p.getIndices()?.getCount() ?? 0) / 3, 0);

for (const { from, to, light, error, quality } of (wanted.length ? wanted : Object.keys(JOBS)).flatMap((name) => JOBS[name])) {
  const raw = path.join(game, 'blender/exports', `${from}.glb`), out = path.join(game, 'assets/models', `${to}.glb`);
  const doc = await io.read(raw);
  const steps = [dedup({ keepUniqueNames: true }), prune({ keepAttributes: true, keepLeaves: true }), weld()];
  if (light) steps.push(simplify({ simplifier: MeshoptSimplifier, ratio: light, error, lockBorder: false }));
  if (quality) steps.push(textureCompress({ encoder: sharp, targetFormat: 'webp', quality }));
  steps.push(meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
  await doc.transform(...steps);
  mkdirSync(path.dirname(out), { recursive: true });
  await io.write(out, doc);
  console.log(`${to}: ${Math.round(count(doc))} triangles, ${Math.round(statSync(raw).size / 1024)} KB -> ${Math.round(statSync(out).size / 1024)} KB`);
}
