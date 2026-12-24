/*
 * Compresses the penguin for the web: same triangles, bones, clips, names and look, but a much
 * smaller download. Run it after build_penguin.py, from games/break_the_ice:
 *
 *   npm install --no-save @gltf-transform/core@4 @gltf-transform/extensions@4 @gltf-transform/functions@4 meshoptimizer sharp
 *   node blender/pipeline/compress_penguin.mjs blender/exports/penguin.glb assets/models/penguin_v2.glb
 *
 * Don't use the "gltf-transform meshopt" command instead:
 *   - It re-sorts triangles. Some outfits (bandages, armour, bandana) have two layers in exactly
 *     the same place, where the last one drawn wins, so a new order shows up as jagged shards.
 *   - By default it gives every outfit its own copy of the skeleton: 110 instead of 1.
 */
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS, EXTMeshoptCompression, EXTTextureWebP } from "@gltf-transform/extensions";
import { listTextureSlots, quantize } from "@gltf-transform/functions";
import { MeshoptDecoder, MeshoptEncoder } from "meshoptimizer";
import sharp from "sharp";

const [input, output] = process.argv.slice(2);
if (!input || !output || input === output) {
  console.error("Usage: node compress_penguin.mjs <input.glb> <another name.glb>");
  process.exit(1);
}

await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready]);
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ "meshopt.decoder": MeshoptDecoder, "meshopt.encoder": MeshoptEncoder });
const doc = await io.read(input);

// Textures: PNG to WebP. The feather normal map is data, not a picture, so it stays lossless.
// So does any picture that isn't much bigger that way, or that lossy WebP would visibly smear
// (lava cracks, dragon scales, neon lines).
const MIN_PSNR = 40; // dB, higher is closer to the original
const pixels = (image) => sharp(image).removeAlpha().raw().toBuffer();
async function psnr(a, b) {
  const [x, y] = await Promise.all([pixels(a), pixels(b)]);
  let sum = 0;
  for (let i = 0; i < x.length; i++) sum += (x[i] - y[i]) ** 2;
  return sum ? 10 * Math.log10((255 * 255 * x.length) / sum) : Infinity;
}
doc.createExtension(EXTTextureWebP).setRequired(true);
for (const texture of doc.getRoot().listTextures()) {
  const png = texture.getImage();
  const lossless = await sharp(png).webp({ lossless: true, effort: 6 }).toBuffer();
  const lossy = await sharp(png).webp({ quality: 92, smartSubsample: true, effort: 6 }).toBuffer();
  const isData = listTextureSlots(texture).includes("normalTexture");
  const keep = isData || lossless.length < lossy.length * 1.25 || (await psnr(png, lossy)) < MIN_PSNR;
  const best = keep ? lossless : lossy;
  texture.setImage(new Uint8Array(best)).setMimeType("image/webp");
}

// Geometry: "scene" keeps one shared skeleton. 16 bits is far finer than a hair on Pebble.
await doc.transform(
  quantize({ quantizationVolume: "scene", quantizePosition: 16, quantizeNormal: 10, quantizeTexcoord: 14 }),
);
doc
  .createExtension(EXTMeshoptCompression)
  .setRequired(true)
  .setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
await io.write(output, doc);
