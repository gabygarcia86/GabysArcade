// Packs CC0 materials from ambientCG into the two texture strips of the world: islands, cliffs,
// trees and props. Usage, in a folder with sharp installed (npm i sharp):
//   node world_textures.mjs <folder with the ambientCG downloads, 1K JPG> <game>/assets/textures/world
// Each layer is a 512 px tile. The colour strip holds the colour divided by its average, so that the
// game can tint one rock into sandstone or basalt. The relief strip holds the normal map in red and
// green (OpenGL, +Y) and the height in blue.
import sharp from 'sharp';
import fs from 'fs';

const S = 512;
// name: [ambientCG id, contrast of the colour, strength of the normals]
const LAYERS = [
  ['sand', 'Ground054', 1.0, 1.0], ['grass', 'Grass004', 0.95, 1.0], ['rock', 'Rock051', 0.9, 1.0],
  ['stone', 'Rock030', 0.85, 1.0], ['bark', 'Bark014', 0.8, 1.0], ['planks', 'Planks023A', 1.1, 1.0],
  ['thatch', 'ThatchedRoof001A', 1.2, 1.2], ['blocks', 'Bricks112B', 0.8, 1.0], ['moss', 'Ground037', 0.7, 1.0],
];
const [, , src, out] = process.argv;
fs.mkdirSync(out, { recursive: true });
const raw = async (id, map) => (await sharp(`${src}/${id}/${id}_1K-JPG_${map}.jpg`).resize(S, S).removeAlpha().toColourspace('srgb').raw().toBuffer({ resolveWithObject: true })).data;
const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
const srgb = (v) => { v = Math.max(0, Math.min(1, v)); return 255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055); };

const n = LAYERS.length;
const color = Buffer.alloc(S * S * 3 * n), relief = Buffer.alloc(S * S * 3 * n);
for (let l = 0; l < n; l++) {
  const [name, id, contrast, bump] = LAYERS[l];
  const c = await raw(id, 'Color'), nm = await raw(id, 'NormalGL'), h = await raw(id, 'Displacement');
  const mean = [0, 0, 0];
  for (let i = 0; i < S * S; i++) for (let k = 0; k < 3; k++) mean[k] += lin(c[i * 3 + k]) / (S * S);
  const lum = mean[0] * 0.3 + mean[1] * 0.6 + mean[2] * 0.1;
  let lo = 255, hi = 0;
  const sorted = Uint8Array.from({ length: S * S }, (_, i) => h[i * 3]).sort();
  lo = sorted[Math.floor(S * S * 0.01)]; hi = sorted[Math.floor(S * S * 0.99)];
  for (let i = 0; i < S * S; i++) {
    const o = (l * S * S + i) * 3;
    for (let k = 0; k < 3; k++) {
      // Hue shifts of the material stay, its average colour goes.
      const v = lin(c[i * 3 + k]) / mean[k];
      color[o + k] = srgb(0.4 * Math.max(0, 1 + (v - 1) * contrast));
    }
    relief[o] = Math.max(0, Math.min(255, 127.5 + (nm[i * 3] - 127.5) * bump));
    relief[o + 1] = Math.max(0, Math.min(255, 127.5 + (nm[i * 3 + 1] - 127.5) * bump));
    relief[o + 2] = Math.max(0, Math.min(255, ((h[i * 3] - lo) / Math.max(1, hi - lo)) * 255));
  }
  console.log(l + 1, name, id, 'average', lum.toFixed(3));
}
const strip = (b) => sharp(b, { raw: { width: S, height: S * n, channels: 3 } });
await strip(color).webp({ quality: 68, effort: 6, smartSubsample: true }).toFile(`${out}/texture_world_color.webp`);
await strip(relief).webp({ quality: 82, effort: 6, smartSubsample: true }).toFile(`${out}/texture_world_relief.webp`);
await sharp(`${src}/Lava004/Lava004_1K-JPG_Emission.jpg`).resize(S, S).webp({ quality: 60, effort: 6 }).toFile(`${out}/texture_lava_emission.webp`);
for (const f of fs.readdirSync(out)) console.log(f, Math.round(fs.statSync(`${out}/${f}`).size / 1024), 'KB');
