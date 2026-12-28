/* Loads the sprite sheets and draws from them. The JSON files come from the art pipeline. */
const BASE = new URL("../assets/", import.meta.url);
const SHEETS = [
  ...["byte", "kilobyte", "megabyte", "gigabyte", "terabyte"].map((n) => `sprites/characters/character_${n}`),
  "sprites/enemies/enemy_bugs", "sprites/enemies/enemy_viruses", "sprites/enemies/enemy_mail_glitches", "sprites/enemies/enemy_software",
  "sprites/characters/character_evolution", "sprites/effects/effects_evolution",
  "sprites/props/props_level_objects", "sprites/items/items_pickups", "sprites/effects/effects_shots", "ui/ui_icons",
];
export const BOSS_SHEETS = ["trojan_horse", "email_scam", "binary_code", "hacker_virus", "master_virus"].map((n) => `sprites/bosses/boss_${n}`);
const WORLDS = ["motherboard", "ram", "gpu", "cpu", "storage"];
const IMAGES = [
  ...WORLDS.flatMap((w) => [`sprites/tilesets/tileset_${w}`, ...["far", "mid", "near"].map((l) => `sprites/backgrounds/background_${w}_${l}`), `sprites/backgrounds/map_${w}`]),
];
export const sprites = {}, images = {};

const loadImage = (url) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error(`Can't load ${url}`)); i.src = url; });
const retry = async (f, n = 2) => { for (;;) try { return await f(); } catch (e) { if (n-- <= 0) throw e; await new Promise((r) => setTimeout(r, 500)); } };

export async function loadAssets(progress) {
  const list = [...SHEETS, ...BOSS_SHEETS].map((p) => ({ p, sheet: true })).concat(IMAGES.map((p) => ({ p })));
  let n = 0;
  await Promise.all(list.map(async ({ p, sheet }) => {
    await retry(async () => {
      const img = await loadImage(new URL(`${p}.webp`, BASE).href);
      if (sheet) {
        const r = await fetch(new URL(`${p}.json`, BASE));
        if (!r.ok) throw new Error(`Can't load ${p}.json`);
        for (const [name, s] of Object.entries((await r.json()).sprites)) sprites[name] = { ...s, name, img, white: null };
      } else images[p.split("/").pop()] = img;
    });
    progress?.(++n / list.length);
  }));
}
const canvas = (w, h) => Object.assign(document.createElement("canvas"), { width: w, height: h });
// One-colour copies of a sheet, for flashes and shadows. Made once and kept
const tints = new Map();
function tinted(img, color) {
  const key = img.src + color;
  if (!tints.has(key)) { const c = canvas(img.width, img.height), g = c.getContext("2d"); g.drawImage(img, 0, 0); g.globalCompositeOperation = "source-in"; g.fillStyle = color; g.fillRect(0, 0, c.width, c.height); tints.set(key, c); }
  return tints.get(key);
}
export const makeCanvas = canvas;
// Phones and graphics drivers can wipe every canvas. Kept pictures would stay empty, so they are made again
const kept = [tints];
export const keep = (map) => { kept.push(map); return map; };
export const forget = () => kept.forEach((m) => m.clear());

// Which frame of an animation shows after `ticks` sixtieths of a second
export function frameAt(name, anim, ticks) {
  const s = sprites[name], a = s?.anims[anim] || Object.values(s?.anims || {})[0];
  if (!a) return 0;
  const k = Math.floor((ticks / 60) * a.fps);
  return a.from + (a.loop ? k % a.n : Math.min(k, a.n - 1));
}
export function animLength(name, anim) { const a = sprites[name]?.anims[anim]; return a ? (a.n / a.fps) * 60 : 30; }

// Draws with the sprite's pivot at x, y. o: { flip, color, alpha, sx, sy }
export function drawSprite(g, name, anim, ticks, x, y, o = {}) {
  const s = sprites[name];
  if (!s) return;
  const f = s.frames[frameAt(name, anim, ticks)];
  if (!f || !f[2]) return;
  const [sx, sy, w, h, ox, oy] = f, img = o.color ? tinted(s.img, o.color) : s.img, kx = o.sx ?? 1, ky = o.sy ?? 1;
  if (o.alpha !== undefined && o.alpha < 1) g.globalAlpha = Math.max(0, o.alpha);
  const px = o.flip ? s.pivot[0] - ox - w : ox - s.pivot[0], py = oy - s.pivot[1];
  if (o.flip || kx !== 1 || ky !== 1) {
    g.save();
    g.translate(Math.round(x), Math.round(y));
    g.scale((o.flip ? -1 : 1) * kx, ky);
    g.drawImage(img, sx, sy, w, h, ox - s.pivot[0], py, w, h);
    g.restore();
  } else g.drawImage(img, sx, sy, w, h, Math.round(x + px), Math.round(y + py), w, h);
  g.globalAlpha = 1;
}
// A sprite as a data URL, for <img> tags in the menus
const urls = new Map();
export function spriteURL(name, frame = 0) {
  const key = name + frame;
  if (!urls.has(key)) { const s = sprites[name]; if (!s) return ""; const [x, y, w, h, ox, oy] = s.frames[frame], c = canvas(...s.size.map(Math.round)); c.getContext("2d").drawImage(s.img, x, y, w, h, ox, oy, w, h); urls.set(key, c.toDataURL()); }
  return urls.get(key);
}
