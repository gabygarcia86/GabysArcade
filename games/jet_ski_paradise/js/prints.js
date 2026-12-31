// Painted pictures for the models: skin, clothes and vests in one texture per rider, and the
// livery of a jet ski (deck, hull sides, number, name and decals) in one texture per ski.
import * as THREE from 'three';
import { images } from './assets.js';
import { gfx } from './gfx.js';

const FONT = 'Oxanium, "Arial Narrow", Arial, sans-serif';

function canvas(w, h) {
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  return cv;
}

function texture(cv) {
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.flipY = false; // The models use the glTF convention: v runs down.
  t.anisotropy = gfx().anisotropy;
  return t;
}

const _c = new THREE.Color();
export function luminance(hex) {
  _c.set(hex);
  return 0.3 * _c.r + 0.59 * _c.g + 0.11 * _c.b;
}
// Lighter (k > 1) or darker (k < 1) version of a colour.
export function shade(hex, k) {
  _c.set(hex);
  if (k <= 1) _c.multiplyScalar(k);
  else _c.lerp(new THREE.Color(1, 1, 1), 1 - 1 / k);
  return `#${_c.getHexString()}`;
}

// ---------------------------------------------------------------- Decals
const DECAL_CELL = { hibiscus: [0, 0], star: [1, 0], wave: [2, 0], sun: [3, 0], shark: [0, 1], lightning: [1, 1], turtle: [2, 1], crown: [3, 1] };
let decalCv = null;
function drawDecal(g, id, x, y, size, color, flip = 1) {
  const cell = DECAL_CELL[id], img = images.decals;
  if (!cell || !img) return;
  decalCv = decalCv || canvas(256, 256);
  const d = decalCv.getContext('2d');
  d.globalCompositeOperation = 'source-over';
  d.clearRect(0, 0, 256, 256);
  d.drawImage(img, cell[0] * 256, cell[1] * 256, 256, 256, 0, 0, 256, 256);
  d.globalCompositeOperation = 'multiply';
  d.fillStyle = color;
  d.fillRect(0, 0, 256, 256);
  d.globalCompositeOperation = 'destination-in';
  d.drawImage(img, cell[0] * 256, cell[1] * 256, 256, 256, 0, 0, 256, 256);
  g.save();
  g.translate(x, y);
  g.scale(flip, 1);
  g.drawImage(decalCv, -size / 2, -size / 2, size, size);
  g.restore();
}

function poly(g, pts, close = true) {
  g.beginPath();
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  if (close) g.closePath();
}

// ---------------------------------------------------------------- Rider
// Layout of the rider texture, in units of 1/2048 of its width (the height is 1024).
export const RIDER_ATLAS = {
  w: 2048, h: 1024,
  head: [0, 0, 512, 1024], body: [512, 0, 512, 512], vest: [512, 512, 512, 512],
  top: [1024, 0, 1024, 512], bottom: [1024, 512, 512, 512], eye: [1536, 512, 192, 192], flat: [1984, 960],
};
// Which part of the "clothes laid flat" layout the vest uses: half width and height range in metres.
export const VEST_BOX = { x: 0.27, z0: 0.96, z1: 1.56 };
const TOP_BOX = { x: 0.64, z0: 0.80, z1: 1.64 };
const BOTTOM_BOX = { x: 0.32, z0: -0.02, z1: 1.14 };

const maskCache = {};
// Beard, shaved scalp and freckles as separate see-through pictures.
function faceMasks(gender) {
  if (maskCache[gender]) return maskCache[gender];
  const img = images[`face_${gender}_masks`];
  if (!img) return null;
  const src = canvas(img.width, img.height).getContext('2d', { willReadFrequently: true });
  src.drawImage(img, 0, 0);
  const d = src.getImageData(0, 0, img.width, img.height);
  maskCache[gender] = [0, 1, 2].map((k) => {
    const cv = canvas(img.width, img.height), g = cv.getContext('2d'), o = g.createImageData(img.width, img.height);
    for (let i = 0; i < d.data.length; i += 4) { o.data[i] = o.data[i + 1] = o.data[i + 2] = 255; o.data[i + 3] = d.data[i + k]; }
    g.putImageData(o, 0, 0);
    return cv;
  });
  return maskCache[gender];
}

function tinted(mask, color) {
  const cv = canvas(mask.width, mask.height), g = cv.getContext('2d');
  g.drawImage(mask, 0, 0);
  g.globalCompositeOperation = 'source-in';
  g.fillStyle = color;
  g.fillRect(0, 0, cv.width, cv.height);
  return cv;
}

// Skin pictures are stored at 1/1.5 of their brightness, so paint on top must match.
const onSkin = (hex, k = 1) => { _c.set(hex).multiplyScalar(k / 1.5); return `#${_c.getHexString()}`; };

function paintSkin(g, L, box, img) {
  const [x, y, w, h] = box;
  g.save();
  g.beginPath(); g.rect(x, y, w, h); g.clip();
  if (img) g.drawImage(img, x, y, w, h);
  else { g.fillStyle = '#d2d2d2'; g.fillRect(x, y, w, h); }
  g.globalCompositeOperation = 'multiply';
  g.fillStyle = L.skin;
  g.fillRect(x, y, w, h);
  g.restore();
}

// Opens one half (front or back) of a garment, in metres: x to the wearer's left on the front, z up.
function cloth(g, box, B, back, fn) {
  const [x, y, w, h] = box;
  const hw = w / 2;
  g.save();
  g.beginPath(); g.rect(x + (back ? hw : 0), y, hw, h); g.clip();
  g.translate(x + hw * (back ? 1.5 : 0.5), y + h * (B.z1 / (B.z1 - B.z0)));
  g.scale(hw / (B.x * 2), -h / (B.z1 - B.z0));
  fn(g, back);
  g.restore();
}
function label(g, text, x, z, size, color, weight = 800, extra = {}) {
  g.save();
  g.translate(x, z);
  g.scale(0.001, -0.001);
  if (extra.skew) g.transform(1, 0, -extra.skew, 1, 0, 0);
  g.font = `${weight} ${size * 1000}px ${FONT}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  if (extra.stroke) { g.strokeStyle = extra.stroke; g.lineWidth = size * 140; g.lineJoin = 'round'; g.strokeText(text, 0, 0); }
  g.fillStyle = color;
  g.fillText(text, 0, 0);
  g.restore();
}
const both = (fn) => { fn(1); fn(-1); };
const FEMALE = { shoulder: 1.31, neck: 1.37, chest: 1.16, waist: 0.99, hip: 0.86, sx: 0.155, knee: 0.44, ankle: 0.09 };
const MALE = { shoulder: 1.42, neck: 1.48, chest: 1.26, waist: 1.06, hip: 0.93, sx: 0.185, knee: 0.48, ankle: 0.09 };

function seam(g, pts, color = 'rgba(0,0,0,0.38)', w = 0.004) {
  g.strokeStyle = color; g.lineWidth = w; g.lineJoin = 'round';
  poly(g, pts, false); g.stroke();
}

// The wave mark on wetsuits and vests.
function mark(g, x, z, s, color) {
  g.save();
  g.translate(x, z); g.scale(s, s);
  g.fillStyle = color;
  g.beginPath();
  g.moveTo(-0.5, -0.12); g.bezierCurveTo(-0.3, 0.42, 0.25, 0.5, 0.42, 0.08); g.bezierCurveTo(0.24, 0.24, 0.02, 0.18, 0.02, -0.02);
  g.bezierCurveTo(0.02, -0.16, 0.2, -0.22, 0.5, -0.16); g.lineTo(0.5, -0.26); g.lineTo(-0.5, -0.26); g.closePath(); g.fill();
  g.restore();
}

function paintTop(g, L) {
  const M = L.body === 'female' ? FEMALE : MALE;
  const box = RIDER_ATLAS.top, [bx, by, bw, bh] = box;
  const T = L.topColor, A = L.accentColor;
  const ink = luminance(T) > 0.35 ? '#14181d' : '#f4f6f8';
  g.fillStyle = T;
  g.fillRect(bx, by, bw, bh);
  for (const back of [false, true]) {
    cloth(g, box, TOP_BOX, back, () => {
      // Along the sleeve: from the shoulder down and out.
      const arm = (s, t, o = 0) => [s * (M.sx + t * 0.46 - o * 0.55), M.shoulder - 0.02 - t * 0.40 - o * 0.8];
      if (L.top === 'wetsuit' || L.top === 'prosuit') {
        const pro = L.top === 'prosuit';
        const dark = pro ? '#14171c' : shade(T, 0.32);
        // Side and underarm panels.
        both((s) => {
          g.fillStyle = dark;
          poly(g, [[s * 0.30, M.chest + 0.06], [s * 0.135, M.chest + 0.02], [s * 0.095, M.waist + 0.04], [s * 0.125, M.hip - 0.2], [s * 0.4, M.hip - 0.2]]);
          g.fill();
          seam(g, [[s * 0.16, M.chest + 0.045], [s * 0.135, M.chest + 0.02], [s * 0.095, M.waist + 0.04], [s * 0.125, M.hip - 0.2]]);
          // Shoulder yoke in the accent colour.
          g.fillStyle = A;
          poly(g, [[s * 0.045, M.neck + 0.1], [s * 0.075, M.shoulder - 0.02], [s * 0.15, M.shoulder - 0.075], [s * 0.3, M.shoulder - 0.16], [s * 0.36, M.shoulder - 0.06], [s * 0.2, M.shoulder + 0.16]]);
          g.fill();
          seam(g, [[s * 0.045, M.neck + 0.1], [s * 0.075, M.shoulder - 0.02], [s * 0.15, M.shoulder - 0.075], [s * 0.3, M.shoulder - 0.16]]);
          // Sleeve: accent bands near the wrist.
          for (const [t, w] of [[0.62, 0.03], [0.70, 0.014]]) {
            g.fillStyle = A;
            poly(g, [arm(s, t, 0.12), arm(s, t + w, 0.12), arm(s, t + w, -0.12), arm(s, t, -0.12)]); g.fill();
          }
          if (pro) { g.fillStyle = shade(A, 1.6); poly(g, [arm(s, 0.1, 0.012), arm(s, 0.58, 0.012), arm(s, 0.58, -0.012), arm(s, 0.1, -0.012)]); g.fill(); }
        });
        if (pro) {
          g.fillStyle = A;
          poly(g, [[-0.095, M.waist + 0.06], [0.095, M.waist + 0.06], [0.13, M.waist - 0.02], [-0.13, M.waist - 0.02]]); g.fill();
        }
        if (back) {
          // Zip with its tape and pull cord.
          g.fillStyle = '#15181c'; g.fillRect(-0.011, M.waist, 0.022, M.neck - M.waist + 0.04);
          g.fillStyle = '#8a9099'; for (let z = M.waist; z < M.neck; z += 0.009) g.fillRect(-0.004, z, 0.008, 0.005);
          label(g, 'PARADISE', 0, M.shoulder - 0.075, 0.045, ink, 800, { skew: 0.18 });
        } else {
          mark(g, 0, M.chest + 0.05, 0.085, ink);
          label(g, 'PARADISE', 0, M.chest - 0.005, 0.03, ink, 800, { skew: 0.18 });
        }
      } else if (L.top === 'rashguard') {
        // Raglan sleeves and a fading set of waves around the waist.
        both((s) => {
          g.fillStyle = A;
          poly(g, [[s * 0.05, M.neck + 0.1], [s * 0.085, M.shoulder - 0.03], [s * 0.165, M.chest - 0.01], [s * 0.7, M.chest - 0.5], [s * 0.7, M.neck + 0.1]]); g.fill();
          seam(g, [[s * 0.05, M.neck + 0.1], [s * 0.085, M.shoulder - 0.03], [s * 0.165, M.chest - 0.01]]);
          g.fillStyle = T;
          for (const [t, w] of [[0.36, 0.035], [0.43, 0.018], [0.48, 0.009]]) { poly(g, [arm(s, t, 0.13), arm(s, t + w, 0.13), arm(s, t + w, -0.13), arm(s, t, -0.13)]); g.fill(); }
        });
        for (let k = 0; k < 4; k++) {
          g.strokeStyle = A; g.lineWidth = 0.02 - k * 0.004; g.beginPath();
          for (let x = -0.3; x <= 0.3; x += 0.01) { const z = M.waist + 0.0 + k * 0.034 + Math.sin(x * 26 + k * 0.9 + (back ? 2 : 0)) * 0.012; if (x === -0.3) g.moveTo(x, z); else g.lineTo(x, z); }
          g.stroke();
        }
        if (back) { drawInk(g, 'sun', 0, M.chest + 0.03, 0.17, A); }
        else mark(g, -0.085, M.chest + 0.06, 0.055, A);
      } else if (L.top === 'jersey') {
        // Racing jersey: angled side blocks, thin lines, name and number.
        both((s) => {
          g.fillStyle = A;
          poly(g, [[s * 0.32, M.shoulder - 0.06], [s * 0.15, M.chest - 0.02], [s * 0.05, M.hip - 0.1], [s * 0.4, M.hip - 0.1]]); g.fill();
          g.strokeStyle = shade(T, 0.45); g.lineWidth = 0.012;
          poly(g, [[s * 0.30, M.shoulder - 0.02], [s * 0.125, M.chest - 0.02], [s * 0.028, M.hip - 0.1]], false); g.stroke();
          g.strokeStyle = ink; g.lineWidth = 0.005;
          poly(g, [[s * 0.30, M.shoulder - 0.0], [s * 0.112, M.chest - 0.02], [s * 0.014, M.hip - 0.1]], false); g.stroke();
          g.fillStyle = shade(T, 0.45); poly(g, [arm(s, 0.3, 0.14), arm(s, 1.1, 0.14), arm(s, 1.1, -0.14), arm(s, 0.38, -0.14)]); g.fill();
          g.fillStyle = A; poly(g, [arm(s, 0.3, 0.14), arm(s, 0.34, 0.14), arm(s, 0.42, -0.14), arm(s, 0.38, -0.14)]); g.fill();
        });
        if (back) {
          label(g, 'PARADISE', 0, M.shoulder - 0.05, 0.042, ink);
          label(g, '7', 0, M.chest - 0.055, 0.21, ink, 800, { stroke: A });
        } else {
          label(g, 'PARADISE', 0, M.chest + 0.055, 0.044, ink, 800, { skew: 0.18 });
          label(g, 'RACING TEAM', 0, M.chest + 0.02, 0.017, ink, 700);
        }
      } else if (L.top === 'tropical') {
        // Big hibiscus and palm leaves, buttons down the front.
        const leaf = luminance(T) > 0.3 ? '#1c7a4a' : '#5fd08a';
        const rnd = (i, k) => { const v = Math.sin(i * 91.7 + k * 47.3 + (back ? 9 : 0)) * 43758.5; return v - Math.floor(v); };
        const spots = [];
        for (let i = 0; i < 260 && spots.length < 34; i++) {
          const x = (rnd(i, 1) - 0.5) * 1.2, z = 0.84 + rnd(i, 2) * 0.74, r = 0.036 + rnd(i, 3) * 0.022;
          if (spots.every((s) => Math.hypot(s[0] - x, s[1] - z) > (s[2] + r) * 1.45)) spots.push([x, z, r, rnd(i, 4) * 6.3, i]);
        }
        for (const [x, z, r, a] of spots) {
          g.save(); g.translate(x, z); g.rotate(a);
          for (const da of [-0.55, 0.15, 2.6]) {
            g.save(); g.rotate(da); g.strokeStyle = leaf; g.lineCap = 'round';
            g.lineWidth = 0.004; g.beginPath(); g.moveTo(0, 0); g.lineTo(r * 2.3, 0); g.stroke();
            for (let k = 2; k < 9; k++) { const d = r * 2.3 * k / 9, l = r * 0.95 * Math.sin(k / 9 * 3); g.lineWidth = 0.006; both((s) => { g.beginPath(); g.moveTo(d, 0); g.lineTo(d + l * 0.75, s * l); g.stroke(); }); }
            g.restore();
          }
          g.restore();
        }
        for (const [x, z, r, a, i] of spots) {
          const c = i % 3 === 0 ? '#ffffff' : A;
          g.save(); g.translate(x, z); g.rotate(a);
          for (let p = 0; p < 5; p++) {
            g.rotate(Math.PI * 2 / 5);
            const gr = g.createRadialGradient(0, 0, r * 0.1, 0, 0, r * 1.15);
            gr.addColorStop(0, shade(c, 0.45)); gr.addColorStop(0.45, c); gr.addColorStop(1, shade(c, 1.35));
            g.fillStyle = gr;
            g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(-r * 0.85, r * 0.45, -r * 0.6, r * 1.2, 0, r * 1.08); g.bezierCurveTo(r * 0.6, r * 1.2, r * 0.85, r * 0.45, 0, 0); g.fill();
          }
          g.strokeStyle = '#ffe27a'; g.lineWidth = 0.005; g.beginPath(); g.moveTo(0, 0); g.lineTo(r * 0.5, r * 0.6); g.stroke();
          g.restore();
        }
        if (!back) {
          seam(g, [[0.012, 0.8], [0.012, M.neck]], 'rgba(0,0,0,0.45)', 0.004);
          g.fillStyle = '#f4ead2'; for (let z = M.waist - 0.08; z < M.neck - 0.05; z += 0.085) { g.beginPath(); g.arc(-0.004, z, 0.006, 0, 7); g.fill(); }
        }
      }
    });
  }
}

function drawInk(g, id, x, z, size, color) {
  g.save(); g.translate(x, z); g.scale(1, -1); drawDecal(g, id, 0, 0, size, color); g.restore();
}

function paintBottom(g, L) {
  const M = L.body === 'female' ? FEMALE : MALE;
  const box = RIDER_ATLAS.bottom;
  const C = L.bottomColor, A = L.accentColor;
  g.fillStyle = C; g.fillRect(...box);
  for (const back of [false, true]) {
    cloth(g, box, BOTTOM_BOX, back, () => {
      if (L.bottom === 'boardshorts') {
        // Side stripe, hem band and tie cord.
        both((s) => {
          g.fillStyle = shade(C, 0.5); poly(g, [[s * 0.32, 1.1], [s * 0.15, M.hip + 0.05], [s * 0.185, M.knee + 0.05], [s * 0.32, M.knee]]); g.fill();
          g.strokeStyle = A; g.lineWidth = 0.013; poly(g, [[s * 0.148, 1.1], [s * 0.142, M.hip + 0.05], [s * 0.175, M.knee + 0.03]], false); g.stroke();
          g.strokeStyle = '#ffffff'; g.lineWidth = 0.005; poly(g, [[s * 0.134, 1.1], [s * 0.128, M.hip + 0.05], [s * 0.161, M.knee + 0.03]], false); g.stroke();
        });
        g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(-0.32, M.waist - 0.055, 0.64, 0.004);
        if (!back) {
          g.strokeStyle = '#f5f2ea'; g.lineWidth = 0.006; g.lineCap = 'round';
          both((s) => { g.beginPath(); g.moveTo(0, M.waist - 0.065); g.bezierCurveTo(s * 0.03, M.waist - 0.05, s * 0.03, M.waist - 0.1, s * 0.012, M.waist - 0.14); g.stroke(); });
          drawInk(g, 'hibiscus', 0.105, M.knee + 0.17, 0.12, A);
          drawInk(g, 'hibiscus', -0.095, M.knee + 0.22, 0.09, '#ffffff');
        }
      } else if (L.bottom === 'wetsuit') {
        both((s) => {
          g.fillStyle = shade(C, 0.42); poly(g, [[s * 0.02, M.hip], [s * 0.075, M.knee + 0.04], [s * 0.06, 0], [0, 0], [0, M.hip]]); g.fill();
          g.fillStyle = '#15181c'; g.beginPath(); g.ellipse(s * 0.125, M.knee, 0.06, 0.085, 0, 0, 7); g.fill();
          g.strokeStyle = A; g.lineWidth = 0.007; poly(g, [[s * 0.18, 1.1], [s * 0.165, M.hip - 0.1], [s * 0.18, M.knee], [s * 0.17, 0]], false); g.stroke();
          seam(g, [[s * 0.02, M.hip], [s * 0.075, M.knee + 0.04], [s * 0.06, 0]]);
        });
      } else {
        // Race pants: knee armour, stretch panels and a bold side block.
        both((s) => {
          g.fillStyle = A; poly(g, [[s * 0.32, M.hip + 0.12], [s * 0.13, M.hip - 0.02], [s * 0.17, M.knee + 0.17], [s * 0.32, M.knee + 0.1]]); g.fill();
          g.fillStyle = shade(C, 0.35); poly(g, [[s * 0.055, M.knee + 0.14], [s * 0.2, M.knee + 0.16], [s * 0.21, M.knee - 0.12], [s * 0.06, M.knee - 0.1]]); g.fill();
          g.strokeStyle = 'rgba(255,255,255,0.16)'; g.lineWidth = 0.004; for (let k = -3; k < 5; k++) { g.beginPath(); g.moveTo(s * 0.06, M.knee + k * 0.028); g.lineTo(s * 0.2, M.knee + k * 0.028 + 0.012); g.stroke(); }
          g.fillStyle = A; g.fillRect(s > 0 ? 0.03 : -0.32, 0.13, 0.29, 0.018);
        });
        if (!back) { g.save(); g.translate(0.135, M.hip - 0.17); g.rotate(-1.45); label(g, 'PARADISE', 0, 0, 0.042, luminance(C) > 0.35 ? '#14181d' : '#ffffff'); g.restore(); }
      }
    });
  }
}

function paintVest(g, L) {
  if (L.vest === 'none') return;
  const M = L.body === 'female' ? FEMALE : MALE;
  const box = RIDER_ATLAS.vest, B = VEST_BOX;
  const C = L.vestColor, A = L.accentColor === C ? shade(C, 0.5) : L.accentColor;
  const ink = luminance(C) > 0.35 ? '#14181d' : '#ffffff';
  g.fillStyle = C; g.fillRect(...box);
  for (const back of [false, true]) {
    cloth(g, box, B, back, () => {
      const fade = g.createLinearGradient(0, B.z0, 0, B.z1); fade.addColorStop(0, 'rgba(0,0,0,0.14)'); fade.addColorStop(0.5, 'rgba(0,0,0,0)');
      g.fillStyle = fade; g.fillRect(-0.4, 0.8, 0.8, 1);
      if (L.vest === 'classic') {
        both((s) => { g.fillStyle = shade(C, 0.4); poly(g, [[s * 0.4, M.chest - 0.02], [s * 0.15, M.chest - 0.04], [s * 0.135, M.waist - 0.1], [s * 0.4, M.waist - 0.1]]); g.fill(); });
        g.fillStyle = '#e9edf0'; g.fillRect(-0.3, M.chest + 0.052, 0.6, 0.02);
        g.fillStyle = 'rgba(120,130,140,0.5)'; for (let x = -0.3; x < 0.3; x += 0.012) g.fillRect(x, M.chest + 0.052, 0.002, 0.02);
      } else if (L.vest === 'race') {
        both((s) => {
          g.fillStyle = A; poly(g, [[s * 0.03, 0.9], [s * 0.095, M.chest - 0.05], [s * 0.4, M.shoulder - 0.01], [s * 0.4, M.chest - 0.02], [s * 0.15, M.waist - 0.02], [s * 0.1, 0.9]]); g.fill();
          g.strokeStyle = '#15181c'; g.lineWidth = 0.009; poly(g, [[s * 0.03, 0.9], [s * 0.095, M.chest - 0.05], [s * 0.4, M.shoulder - 0.01]], false); g.stroke();
        });
      } else {
        // Pro impact vest: dark, with bright armour blocks.
        g.fillStyle = '#17191e'; g.fillRect(-0.4, 0.8, 0.8, 1);
        both((s) => {
          g.fillStyle = C;
          poly(g, [[s * 0.022, M.chest - 0.03], [s * 0.022, M.chest + 0.07], [s * 0.12, M.chest + 0.1], [s * 0.15, M.chest], [s * 0.1, M.chest - 0.05]]); g.fill();
          poly(g, [[s * 0.022, M.chest - 0.05], [s * 0.1, M.chest - 0.07], [s * 0.125, M.waist + 0.02], [s * 0.022, M.waist]]); g.fill();
          g.strokeStyle = A; g.lineWidth = 0.006; poly(g, [[s * 0.17, M.chest + 0.12], [s * 0.165, M.chest], [s * 0.14, M.waist]], false); g.stroke();
        });
      }
      if (back) {
        const col = L.vest === 'pro' ? '#ffffff' : ink;
        label(g, 'PARADISE', 0, M.chest + (L.vest === 'classic' ? 0.0 : 0.1), L.body === 'female' ? 0.042 : 0.05, col, 800, { skew: 0.18 });
        if (L.vest !== 'classic') label(g, '7', 0, M.chest - 0.02, 0.15, col);
        else mark(g, 0, M.waist + 0.09, 0.09, col);
      } else mark(g, 0.085, M.chest + (L.vest === 'classic' ? 0.105 : 0.03), 0.05, L.vest === 'pro' ? '#ffffff' : ink);
    });
  }
}

export function riderTexture(L, scale) {
  const gender = L.body === 'female' ? 'female' : 'male';
  const R = RIDER_ATLAS;
  const cv = canvas(Math.round(R.w * scale), Math.round(R.h * scale));
  const g = cv.getContext('2d');
  g.imageSmoothingQuality = 'high';
  g.scale(scale, scale);
  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, R.w, R.h);
  paintSkin(g, L, R.head, images[`skin_${gender}_head`]);
  paintSkin(g, L, R.body, images[`skin_${gender}_body`]);
  const masks = faceMasks(gender);
  if (masks) {
    const put = (i, color, a) => { g.globalAlpha = a; g.drawImage(tinted(masks[i], color), ...R.head); g.globalAlpha = 1; };
    // The scalp under the hair, so that no bare skin shows between the strands.
    const shaved = L.hair === 'buzz' ? 0.86 : L.hair === 'mohawk' ? 0.55 : 0.9;
    put(1, onSkin(L.hairColor, L.hair === 'buzz' ? 0.85 : 0.6), shaved);
    if (L.face === 'beard') put(0, onSkin(L.hairColor, 0.7), 0.95);
    else if (gender === 'male') put(0, onSkin(shade(L.skin, 0.45)), 0.16);
    if (L.face === 'freckles') { _c.set(L.skin); put(2, onSkin(`#${_c.multiply(new THREE.Color(0.55, 0.32, 0.22)).getHexString()}`), 0.8); }
  }
  if (images.eye) g.drawImage(images.eye, ...R.eye);
  paintTop(g, L);
  paintBottom(g, L);
  paintVest(g, L);
  g.fillStyle = '#ffffff';
  g.fillRect(R.flat[0] - 40, R.flat[1] - 40, 104, 104);
  return texture(cv);
}

// ---------------------------------------------------------------- Jet ski
// The deck fills the top of the picture (x = stern to bow, y = across the deck) and the two hull
// sides the strip below it. The last rows hold the display and plain white.
export const SKI_ATLAS = { w: 2048, h: 1024, deck: [0, 0, 2048, 592], side: [0, 592, 2048, 384], screen: [0, 980, 96, 40], flat: [1024, 1000] };

// c: colours and choices. Draws one half of the deck: y = 0 at the centre line, y = h at the rail.
function deckGraphic(g, id, W, h, main, second) {
  const hi = shade(second, 1.5), lo = shade(main, 0.55);
  const pin = luminance(main) > 0.4 ? '#15181d' : '#ffffff';
  g.fillStyle = second; g.strokeStyle = second; g.lineJoin = 'miter';
  switch (id) {
    case 'stripes':
      g.fillRect(0, h * 0.10, W, h * 0.13);
      g.fillRect(0, h * 0.265, W, h * 0.03);
      g.fillRect(0, h * 0.80, W, h * 0.055);
      break;
    case 'split':
      g.beginPath(); g.moveTo(0, h * 0.62); g.bezierCurveTo(W * 0.35, h * 0.62, W * 0.55, h * 0.30, W * 0.72, h * 0.22); g.lineTo(W, h * 0.0); g.lineTo(W, h); g.lineTo(0, h); g.closePath(); g.fill();
      g.strokeStyle = pin; g.lineWidth = h * 0.022;
      g.beginPath(); g.moveTo(0, h * 0.565); g.bezierCurveTo(W * 0.35, h * 0.565, W * 0.55, h * 0.245, W * 0.72, h * 0.165); g.lineTo(W, -h * 0.055); g.stroke();
      break;
    case 'waves':
      for (const [k, col] of [[0, shade(second, 1.9)], [1, hi], [2, second]]) {
        g.fillStyle = col; g.beginPath(); g.moveTo(0, h);
        for (let x = 0; x <= W; x += 8) {
          const t = x / W * 6.2 + k * 0.55, p = t - Math.floor(t);
          const crest = p < 0.72 ? Math.pow(p / 0.72, 2.2) : Math.pow(1 - (p - 0.72) / 0.28, 0.6);
          g.lineTo(x, h * (0.66 + k * 0.085 - crest * 0.24 - x / W * 0.12));
        }
        g.lineTo(W, h); g.closePath(); g.fill();
      }
      break;
    case 'flames':
      for (const [grow, col] of [[1, shade(second, 0.9)], [0.72, '#ffb02e'], [0.42, '#ffe88a']]) {
        g.fillStyle = col;
        for (let i = 0; i < 6; i++) {
          const y = h * (0.06 + i * 0.185), len = W * (0.62 - Math.abs(i - 2.4) * 0.055 + (i % 2) * 0.1) * (0.35 + 0.65 * grow), w = h * 0.115 * grow, x0 = W * 1.0, bend = (i % 2 ? 1 : -1) * h * 0.05;
          g.beginPath(); g.moveTo(x0, y - w);
          g.bezierCurveTo(x0 - len * 0.3, y - w * 1.6, x0 - len * 0.55, y + bend * 1.4 - w * 0.2, x0 - len, y + bend);
          g.bezierCurveTo(x0 - len * 0.62, y + bend * 1.9 + w * 0.3, x0 - len * 0.4, y + w * 0.7, x0 - len * 0.46, y + w * 1.6);
          g.bezierCurveTo(x0 - len * 0.3, y + w * 1.2, x0 - len * 0.2, y + w, x0, y + w);
          g.closePath(); g.fill();
        }
      }
      break;
    case 'tribal':
      for (let i = 0; i < 5; i++) {
        const x = W * (0.02 + i * 0.185), l = W * 0.27, y = h * 0.62;
        g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x + l * 0.3, y - h * 0.44, x + l * 0.7, y - h * 0.34, x + l, y - h * 0.02);
        g.bezierCurveTo(x + l * 0.7, y - h * 0.22, x + l * 0.4, y - h * 0.24, x + l * 0.24, y - h * 0.02); g.closePath(); g.fill();
        g.beginPath(); g.moveTo(x + l * 0.2, y + h * 0.07); g.bezierCurveTo(x + l * 0.45, y + h * 0.34, x + l * 0.75, y + h * 0.24, x + l * 1.05, y + h * 0.05);
        g.bezierCurveTo(x + l * 0.8, y + h * 0.14, x + l * 0.5, y + h * 0.2, x + l * 0.42, y + h * 0.02); g.closePath(); g.fill();
      }
      break;
    case 'lightning': {
      const bolt = (y, a, w) => {
        const p = []; const n = 9;
        for (let i = 0; i <= n; i++) p.push([W * i / n, y + (i % 2 ? -a : a) * (1 - i / n * 0.35)]);
        poly(g, [...p.map(([x, v]) => [x, v - w]), ...p.reverse().map(([x, v]) => [x - W * 0.012, v + w])]);
      };
      g.save(); g.shadowColor = hi; g.shadowBlur = 26; bolt(h * 0.56, h * 0.17, h * 0.05); g.fill(); g.restore();
      g.fillStyle = '#ffffff'; bolt(h * 0.56, h * 0.17, h * 0.012); g.fill();
      g.fillStyle = second; g.fillRect(0, h * 0.9, W, h * 0.03);
      break;
    }
    case 'checker': {
      const s = h * 0.12;
      g.save(); g.transform(1, 0, -0.35, 1, 0, 0);
      for (let r = 0; r < 4; r++) for (let x = 0; x < W * 1.1; x += s * 2) {
        g.globalAlpha = Math.min(1, Math.max(0, 1.25 - Math.abs(x / W - 0.45) * 2.0));
        g.fillRect(x + (r % 2 ? s : 0), h * 0.46 + r * s, s, s);
      }
      g.restore();
      g.fillRect(0, h * 0.42, W, h * 0.018); g.fillRect(0, h * 0.955, W, h * 0.018);
      break;
    }
    default:
      g.fillStyle = lo; g.fillRect(0, h * 0.9, W, h * 0.02);
      break;
  }
}

// One hull side: y = 0 at the rail, y = h at the chine; the bow is on the right.
function sideGraphic(g, W, h, c, contrast) {
  const { main, secondary: second } = c;
  g.fillStyle = main; g.fillRect(0, 0, W, h);
  // Darker toward the waterline, a sweep of the second colour and a thin line along it.
  const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0.3, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,0.30)'); g.fillStyle = gr; g.fillRect(0, 0, W, h);
  if (c.graphic !== 'solid') {
    g.fillStyle = second;
    g.beginPath(); g.moveTo(0, h * 0.55); g.bezierCurveTo(W * 0.3, h * 0.72, W * 0.5, h * 0.95, W * 0.74, h * 0.62); g.bezierCurveTo(W * 0.84, h * 0.48, W * 0.92, h * 0.3, W, h * 0.2); g.lineTo(W, h * 0.46); g.bezierCurveTo(W * 0.9, h * 0.62, W * 0.8, h * 0.98, W * 0.7, h); g.lineTo(0, h); g.closePath(); g.fill();
    g.strokeStyle = contrast; g.lineWidth = h * 0.02;
    g.beginPath(); g.moveTo(0, h * 0.50); g.bezierCurveTo(W * 0.3, h * 0.67, W * 0.5, h * 0.90, W * 0.735, h * 0.57); g.bezierCurveTo(W * 0.835, h * 0.43, W * 0.92, h * 0.25, W, h * 0.15); g.stroke();
  }
}

function paintLivery(g, c, name) {
  const A = SKI_ATLAS;
  const [, , W, H] = A.deck;
  const h = H / 2;
  const contrast = c.decalColor || (luminance(c.main) > 0.5 ? (luminance(c.secondary) > 0.55 ? '#15181d' : c.secondary) : '#ffffff');
  g.fillStyle = c.main;
  g.fillRect(0, 0, A.w, A.h);
  for (const s of [1, -1]) {
    g.save();
    g.beginPath(); g.rect(0, s > 0 ? h : 0, W, h); g.clip();
    g.translate(0, h); g.scale(1, s);
    deckGraphic(g, c.graphic, W, h, c.main, c.secondary);
    g.restore();
  }
  const [, sy, , sh] = A.side;
  const hh = sh / 2;
  const f = String(c.number ?? 7);
  // Upper strip: the left side, seen from outside with the bow on the left. Lower strip: the right side.
  for (const left of [true, false]) {
    g.save();
    g.beginPath(); g.rect(0, sy + (left ? 0 : hh), W, hh); g.clip();
    g.translate(0, sy + (left ? 0 : hh));
    sideGraphic(g, W, hh, c, contrast);
    // Text and decals: turned so that they read correctly from outside.
    const at = (x, y, fn) => { g.save(); g.translate(x, y); if (left) g.scale(-1, 1); fn(); g.restore(); };
    g.textAlign = 'center'; g.textBaseline = 'middle';
    at(W * 0.36, hh * 0.35, () => {
      g.transform(1, 0, -0.22, 1, 0, 0);
      g.font = `800 ${hh * 0.42}px ${FONT}`;
      g.fillStyle = contrast;
      g.fillText(name.toUpperCase(), 0, 0);
    });
    at(W * 0.655, hh * 0.40, () => {
      g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(0, 0, hh * 0.33, hh * 0.33, 0, 0, 7); g.fill();
      g.strokeStyle = '#15181d'; g.lineWidth = hh * 0.025; g.beginPath(); g.ellipse(0, 0, hh * 0.29, hh * 0.29, 0, 0, 7); g.stroke();
      g.fillStyle = '#111418'; g.font = `800 ${hh * (f.length > 1 ? 0.36 : 0.44)}px ${FONT}`; g.fillText(f, 0, hh * 0.02);
    });
    if (c.decal && c.decal !== 'none') at(W * 0.80, hh * 0.38, () => drawDecal(g, c.decal, 0, 0, hh * 0.62, contrast));
    g.restore();
  }
  // A big decal on the rear deck, which the player sees all the time.
  if (c.decal && c.decal !== 'none') { g.save(); g.translate(W * 0.125, h); g.rotate(Math.PI / 2); g.scale(0.6, 1); drawDecal(g, c.decal, 0, 0, h * 0.7, contrast); g.restore(); }
  // Display.
  const [qx, qy, qw, qh] = A.screen;
  g.fillStyle = '#06121c'; g.fillRect(qx, qy, qw, qh);
  g.strokeStyle = '#39e0ff'; g.lineWidth = 3; g.beginPath(); g.arc(qx + 22, qy + 22, 14, 2.4, 6.6); g.stroke();
  g.fillStyle = '#eafcff'; g.font = `700 20px ${FONT}`; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText('62', qx + 42, qy + 16);
  g.fillStyle = '#39e0ff'; for (let i = 0; i < 6; i++) g.fillRect(qx + 42 + i * 8, qy + 29, 6, 5);
  g.fillStyle = '#ffffff'; g.fillRect(A.flat[0] - 200, A.flat[1] - 20, 400, 44);
}

const liveries = new Map();
export function skiTexture(c, name, scale) {
  const key = [c.main, c.secondary, c.graphic, c.decal, c.number, name, scale, c.decalColor].join('|');
  let t = liveries.get(key);
  if (t) { liveries.delete(key); liveries.set(key, t); return t; }
  const A = SKI_ATLAS;
  const cv = canvas(Math.round(A.w * scale), Math.round(A.h * scale));
  const g = cv.getContext('2d');
  g.imageSmoothingQuality = 'high';
  g.scale(scale, scale);
  paintLivery(g, c, name);
  t = texture(cv);
  liveries.set(key, t);
  // Old ones are thrown away. Three uploads a texture again if one is still in use.
  if (liveries.size > 14) { const first = liveries.keys().next().value; liveries.get(first).dispose(); liveries.delete(first); }
  return t;
}
