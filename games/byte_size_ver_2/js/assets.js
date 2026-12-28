/* Loads sprite sheets and tiles. The files come from the pipeline in art_source/sprite_stacker/. */
const BASE = new URL("../assets/sprites/", import.meta.url);
export const models = {}; // name -> { sheet, frames, box, anims }
const files = new Map(), images = new Map(), tiles = new Map();
let R = null;
export const useRenderer = (r) => { R = r; for (const [key, img] of images) R.sheet(key, img); };

const loadImage = (url) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error(`Can't load ${url}`)); i.src = url; });
const retry = async (f, n = 2) => { for (;;) try { return await f(); } catch (e) { if (n-- <= 0) throw e; await new Promise((r) => setTimeout(r, 500)); } };
const loadJson = async (p) => { const r = await fetch(new URL(p, BASE)); if (!r.ok) throw new Error(`Can't load ${p}`); return r.json(); };
export const register = (key, d) => { for (const [n, m] of Object.entries(d.models)) models[n] = { name: n, sheet: key, frames: d.frames, box: m.box || null, anims: m.anims }; };

// A sprite sheet such as "enemies/enemies_w1". Asked for twice, it's loaded once
export function sheet(key) {
  if (!files.has(key)) files.set(key, retry(async () => { const [d, img] = await Promise.all([loadJson(`${key}.json`), loadImage(new URL(`${key}.webp`, BASE).href)]); images.set(key, img); R?.sheet(key, img); register(key, d); }).catch((e) => { files.delete(key); throw e; }));
  return files.get(key);
}
export const drop = (key) => { files.delete(key); images.delete(key); R?.dropSheet(key); };
export const imageOf = (key) => images.get(key);
export const loaded = () => [...images.keys()];
export function tileset(name) {
  if (!tiles.has(name)) tiles.set(name, retry(async () => {
    const [d, img] = await Promise.all([loadJson(`tilesets/tileset_${name}.json`), loadImage(new URL(`tilesets/tileset_${name}.webp`, BASE).href)]), c = makeCanvas(img.width, img.height), g = c.getContext("2d", { willReadFrequently: true }); g.drawImage(img, 0, 0);
    const px = g.getImageData(0, 0, c.width, c.height).data, out = {};
    d.materials.forEach((m, row) => {
      const color = new Uint8Array(32 * 32 * 4 * 8), normal = new Uint8Array(32 * 32 * 4 * 8);
      for (let t = 0; t < 8; t++) for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
        const at = (col) => ((row * 32 + y) * c.width + (t + col) * 32 + x) * 4, a = at(0), b = at(8), n = at(16), o = ((t * 32 + y) * 32 + x) * 4, hi = Math.max(px[a], px[a + 1], px[a + 2], 1);
        color[o] = px[a]; color[o + 1] = px[a + 1]; color[o + 2] = px[a + 2]; color[o + 3] = Math.min(255, (Math.max(px[b], px[b + 1], px[b + 2]) / hi) * 255);
        normal[o] = px[n]; normal[o + 1] = px[n + 1]; normal[o + 2] = px[n + 2]; normal[o + 3] = 255;
      }
      out[m] = { color, normal };
    });
    return out;
  }).catch((e) => { tiles.delete(name); throw e; }));
  return tiles.get(name);
}
// Puts the materials a level uses into one texture array: 8 layers each, in the order of the palette
export async function useTiles(sets, palette) {
  const all = Object.assign({}, ...(await Promise.all(sets.map(tileset)))), size = 32 * 32 * 4 * 8, color = new Uint8Array(size * palette.length), normal = new Uint8Array(size * palette.length);
  palette.forEach((m, i) => { if (!all[m]) { console.warn(`No material ${m}`); return; } color.set(all[m].color, i * size); normal.set(all[m].normal, i * size); });
  R.setTiles(color, normal, palette.length * 8);
}
export const layersOf = (palette, m) => { const b = palette.indexOf(m) * 8; return { top: [b, b + 1, b + 2, b + 3], body: [b + 4, b + 5], cap: [b + 6, b + 7] }; };

export const makeCanvas = (w, h) => Object.assign(document.createElement("canvas"), { width: w, height: h });
// The frame of a model at a time in seconds
export function frameOf(m, anim, t, dir = 0) {
  const a = m.anims[anim] || Object.values(m.anims)[0]; const k = Math.floor(t * a.fps), n = a.n, i = a.loop ? ((k % n) + n) % n : Math.min(k, n - 1), d = a.dirs.length;
  return m.frames[a.dirs[d === 1 ? 0 : d === 4 ? Math.floor(((dir + 1) % 8) / 2) : dir][i]];
}
export const lengthOf = (m, anim) => { const a = m?.anims[anim]; return a ? a.n / a.fps : 0; };
// A sprite as a picture for the menus, enlarged by a whole number. key: the weapon color
const urls = new Map();
export function spriteURL(name, anim = "idle", frame = 0, key = null) {
  const m = models[name]; if (!m || !images.has(m.sheet)) return "";
  const id = `${name}/${anim}/${frame}/${key}`;
  if (!urls.has(id)) { const a = m.anims[anim] || Object.values(m.anims)[0], [x, y, w, h] = m.frames[a.dirs[0][frame % a.n]], c = makeCanvas(w, h), g = c.getContext("2d"); g.drawImage(images.get(m.sheet), x, y, w, h, 0, 0, w, h); if (key) recolor(g, w, h, key); urls.set(id, c.toDataURL()); }
  return urls.get(id);
}
function recolor(g, w, h, key) { const d = g.getImageData(0, 0, w, h), p = d.data; for (let i = 0; i < p.length; i += 4) if (p[i] > 50 && p[i + 1] < 0.13 * p[i] && Math.abs(p[i] - p[i + 2]) < 0.3 * p[i]) { const k = p[i] / 255; p[i] = key[0] * 255 * k; p[i + 1] = key[1] * 255 * k; p[i + 2] = key[2] * 255 * k; } g.putImageData(d, 0, 0); }
