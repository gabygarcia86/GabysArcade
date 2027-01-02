// Draws texture_insects.svg: the wings and the bodies of the insects, 1024 x 512 in cells of 256.
//   node texture_insects.mjs     Then save the picture as texture_insects.png with a see-through background
// (any browser or drawing program), and as WebP: see "Models and pictures" in the README.
// A wing starts at the left edge, where the body is, and its front is at the top. The cells:
//   monarch, blue morpho, swallowtail, cabbage white / luna moth, dragonfly, bee and fly, bodies (16 fields of 64)
import { writeFileSync } from 'node:fs';
let seed = 7;
const R = (a = 0, b = 1) => { seed = (seed * 16807) % 2147483647; return a + ((seed - 1) / 2147483646) * (b - a); };
const defs = [], out = [];
const grad = (id, stops, more = '') => defs.push(`<radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="0" cy="125" r="250" ${more}>${stops.map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join('')}</radialGradient>`);
const cell = (n, body) => out.push(`<g transform="translate(${(n % 4) * 256} ${(n >> 2) * 256})">${body}</g>`);
const dots = (list, c) => list.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`).join('');
// Lines from the hinge to the edge, a little bent, as veins are
const veins = (list, c, w) => list.map(([x, y, b = 10]) => `<path d="M6 124Q${x * 0.45 + b * 0.3} ${124 + (y - 124) * 0.4 - b} ${x} ${y}" stroke="${c}" stroke-width="${w}" fill="none"/>`).join('');
const FRONT = [[250, 20], [246, 48], [238, 76], [226, 104], [206, 130, 4]], BACK = [[196, 152, -4], [192, 182, -6], [170, 212, -8], [132, 234, -8], [88, 236, -6], [44, 214, -4]];

function butterfly(n, o) {
  const fore = o.fore || 'M4 118C50 70 150 14 232 10C252 10 254 24 248 44C240 78 232 112 204 138C150 146 60 136 4 128Z', hind = o.hind || 'M4 122C60 122 150 128 196 138C208 168 196 206 160 228C126 246 84 250 54 230C30 208 12 160 4 130Z';
  defs.push(`<clipPath id="f${n}"><path d="${fore}"/></clipPath><clipPath id="h${n}"><path d="${hind}"/></clipPath>`);
  grad(`gf${n}`, o.front); grad(`gh${n}`, o.back || o.front);
  cell(n, `<g clip-path="url(#h${n})"><path d="${hind}" fill="url(#gh${n})"/>${o.hindArt || ''}${veins(BACK, o.vein, o.veinW)}<path d="${hind}" fill="none" stroke="${o.edge}" stroke-width="${o.edgeW}"/>${o.hindTop || ''}</g>
    <g clip-path="url(#f${n})"><path d="${fore}" fill="url(#gf${n})"/>${o.foreArt || ''}${veins(FRONT, o.vein, o.veinW)}<path d="${fore}" fill="none" stroke="${o.edge}" stroke-width="${o.edgeW}"/>${o.foreTop || ''}</g>`);
}
const rim = [[236, 36, 4.5], [233, 56, 4], [229, 76, 4.5], [222, 96, 4], [212, 116, 4.5]], rim2 = [[193, 160, 4], [189, 180, 4], [177, 200, 4], [157, 218, 4], [131, 232, 4], [103, 238, 4], [77, 234, 4]];
butterfly(0, { front: [[0, '#b8480c'], [0.45, '#ee7d17'], [1, '#ffa235']], back: [[0, '#c65a10'], [0.6, '#f58d22'], [1, '#ffb04a']], vein: '#140d0a', veinW: 5, edge: '#140d0a', edgeW: 30,
  foreArt: '<path d="M150 20C190 40 220 70 250 90L256 0H150Z" fill="#140d0a"/>', foreTop: dots(rim, '#fff6e6') + dots([[196, 34, 7], [212, 52, 6], [178, 26, 5], [220, 24, 5]], '#ffd9a0'), hindTop: dots(rim2, '#fff6e6') });
butterfly(1, { front: [[0, '#0a2a66'], [0.25, '#1976e8'], [0.62, '#58c8ff'], [0.85, '#2387ee'], [1, '#0b2f78']], vein: '#0c3f92', veinW: 2, edge: '#070c1c', edgeW: 34,
  foreTop: dots([[228, 30, 5], [232, 52, 4], [226, 74, 4], [218, 94, 3.5]], '#dff4ff'), hindTop: dots([[188, 168, 3.5], [180, 190, 3.5], [160, 212, 3.5], [130, 228, 3.5]], '#9fdcff') });
butterfly(2, { hind: 'M4 122C60 122 150 128 190 138C202 160 196 184 176 202C176 220 190 236 186 250C176 256 164 242 156 222C126 240 84 244 54 226C30 208 12 160 4 130Z', front: [[0, '#f0c030'], [0.6, '#ffe06a'], [1, '#ffeb9a']], vein: '#191308', veinW: 3.5, edge: '#15110a', edgeW: 28,
  foreArt: ['M60 60L96 150L82 150L44 72Z', 'M104 34L140 150L122 150L86 44Z', 'M150 14L178 100L164 104L132 20Z'].map((d) => `<path d="${d}" fill="#15110a"/>`).join(''), hindArt: '<path d="M70 120L96 200L84 204L54 120Z" fill="#15110a"/>',
  foreTop: dots(rim.map(([x, y, r]) => [x, y, r + 1]), '#ffe27a'), hindTop: dots([[168, 190, 9], [146, 208, 9], [120, 222, 8]], '#3f8cf0') + dots([[178, 168, 7]], '#f0542a') + dots([[80, 226, 6]], '#ffe27a') });
butterfly(3, { front: [[0, '#dfe3cf'], [0.5, '#fbfaf0'], [1, '#ffffff']], back: [[0, '#e8e6b8'], [0.6, '#f8f6de'], [1, '#fffef2']], vein: '#b9bba6', veinW: 1.5, edge: '#c9cab8', edgeW: 5,
  foreArt: '<path d="M196 0C204 34 226 62 256 70V0Z" fill="#33322f"/>', foreTop: dots([[168, 76, 10], [150, 118, 8]], '#3b3a36'), hindTop: dots([[140, 150, 7]], '#55534c') });
butterfly(4, { fore: 'M4 112C50 66 150 28 226 18C246 18 250 30 240 46C230 84 216 110 186 132C140 138 60 134 4 128Z', hind: 'M4 122C60 122 130 124 160 138C166 160 150 180 142 200C140 222 158 236 154 252C136 258 118 236 112 210C84 206 50 200 30 176C16 158 8 142 4 130Z',
  front: [[0, '#eaf6dc'], [0.5, '#c4ecc0'], [1, '#aee0b6']], vein: '#9ccfa4', veinW: 2, edge: '#dff5cf', edgeW: 5,
  foreArt: '<path d="M4 112C50 66 150 28 226 18L228 28C150 40 60 78 4 122Z" fill="#8a4a60"/>', foreTop: dots([[150, 78, 11]], '#f6e29a') + dots([[150, 78, 6]], '#4a2f4c') + dots([[152, 76, 2.5]], '#ffffff'), hindTop: dots([[104, 160, 11]], '#f6e29a') + dots([[104, 160, 6]], '#4a2f4c') });

// Dragonfly: two slim wings, clear as glass between the veins
function glass(n, wings, o) {
  let s = '';
  wings.forEach((d, k) => {
    defs.push(`<clipPath id="g${n}${k}"><path d="${d.path}"/></clipPath>`);
    let net = '';
    for (let i = 0; i < d.cross; i++) { const t = (i + R(0.1, 0.9)) / d.cross, x = d.x0 + (d.x1 - d.x0) * t, lean = R(-7, 7); net += `<path d="M${x} ${d.y0}L${x + lean} ${d.y1}" stroke="${o.vein}" stroke-width="1.3"/>`; }
    for (let i = 1; i < d.along; i++) { const y = i / d.along; net += `<path d="M2 ${d.hinge}Q${d.x1 * 0.4} ${d.y0 + (d.y1 - d.y0) * y + 2} ${d.x1} ${d.tip + (y - 0.5) * (d.y1 - d.y0) * 0.55}" stroke="${o.vein}" stroke-width="${i === 1 ? 2.6 : 1.6}" fill="none"/>`; }
    s += `<g clip-path="url(#g${n}${k})"><path d="${d.path}" fill="${o.skin}" fill-opacity="${o.clear}"/>${net}${d.more || ''}<path d="${d.path}" fill="none" stroke="${o.vein}" stroke-width="5"/></g>`;
  });
  cell(n, s);
}
glass(5, [{ path: 'M2 108C60 78 170 62 236 64C254 68 252 84 236 92C170 112 70 118 2 116Z', cross: 34, along: 5, x0: 8, x1: 246, y0: 56, y1: 122, hinge: 112, tip: 76, more: '<path d="M206 60H228V72H206Z" fill="#2a1a10"/>' }, { path: 'M2 128C60 118 170 120 226 138C242 146 236 160 218 166C150 184 60 176 2 140Z', cross: 34, along: 6, x0: 8, x1: 234, y0: 112, y1: 184, hinge: 134, tip: 152, more: '<path d="M196 126H216V140H196Z" fill="#2a1a10"/>' }], { skin: '#d6efff', clear: 0.26, vein: '#26313a' });
glass(6, [{ path: 'M2 116C50 70 160 52 230 72C252 84 248 108 220 124C150 146 60 140 2 126Z', cross: 7, along: 4, x0: 30, x1: 240, y0: 56, y1: 146, hinge: 120, tip: 94 }, { path: 'M2 130C50 136 120 142 164 160C176 176 160 192 130 194C74 192 24 166 2 138Z', cross: 4, along: 3, x0: 30, x1: 168, y0: 128, y1: 196, hinge: 134, tip: 176 }], { skin: '#f2efe2', clear: 0.34, vein: '#5a4a34' });

// Bodies. The top of a field is the head end, the middle is the back
const fur = (c, n, len = 7) => Array.from({ length: n }, () => { const x = R(0, 64), y = R(0, 64); return `<path d="M${x} ${y}l${R(-2, 2)} ${len}" stroke="${c[Math.floor(R(0, c.length))]}" stroke-width="1.2"/>`; }).join('');
const fields = [
  `<rect width="64" height="64" fill="#1a1512"/>${fur(['#3a2f28', '#0c0908', '#54453a'], 200)}`,
  `<rect width="64" height="64" fill="#17110c"/><rect width="64" height="17" fill="#e9a51c"/><rect y="28" width="64" height="9" fill="#eba71f"/><rect y="46" width="64" height="7" fill="#e7a322"/><rect y="57" width="64" height="7" fill="#f4ead0"/>${fur(['#ffcf58', '#0e0a07', '#6b4a14'], 260, 5)}`,
  `<linearGradient id="df" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#0c5f74"/><stop offset=".5" stop-color="#31d0c4"/><stop offset="1" stop-color="#0c5f74"/></linearGradient><rect width="64" height="64" fill="url(#df)"/>${Array.from({ length: 9 }, (_, i) => `<rect y="${i * 7.2}" width="64" height="1.8" fill="#06222c"/><path d="M29 ${i * 7.2}h6v5h-6z" fill="#0a3b48"/>`).join('')}`,
  `<rect width="64" height="64" fill="#efe9d6"/>${fur(['#ffffff', '#cfc4a6', '#f7f2e2'], 240)}`,
  `<radialGradient id="lb"><stop offset="0" stop-color="#ff4a2a"/><stop offset="1" stop-color="#b3150c"/></radialGradient><rect width="64" height="64" fill="url(#lb)"/><rect x="31" width="2" height="64" fill="#2a0604"/>${dots([[17, 16, 6.5], [47, 16, 6.5], [13, 35, 6.5], [51, 35, 6.5], [22, 51, 5.5], [42, 51, 5.5], [32, 7, 6]], '#120a08')}`,
  `<linearGradient id="gb" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1f8a3a"/><stop offset=".45" stop-color="#7fd84a"/><stop offset="1" stop-color="#1a6e50"/></linearGradient><rect width="64" height="64" fill="url(#gb)"/><rect x="31" width="2" height="64" fill="#0d3a1c"/>${Array.from({ length: 7 }, (_, i) => `<path d="M${6 + i * 8.6} 4V60" stroke="#135c2c" stroke-width="1"/>`).join('')}`,
  `<linearGradient id="gh" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#6fa52e"/><stop offset=".5" stop-color="#a8cf52"/><stop offset="1" stop-color="#6fa52e"/></linearGradient><rect width="64" height="64" fill="url(#gh)"/><rect x="26" width="12" height="64" fill="#8a7a3a"/>${Array.from({ length: 8 }, (_, i) => `<rect y="${i * 8}" width="64" height="1.3" fill="#4d7a1e"/>`).join('')}`,
  '<rect width="64" height="64" fill="#1b1512"/>',
  `<linearGradient id="fl" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#101a1c"/><stop offset=".5" stop-color="#3f6e66"/><stop offset="1" stop-color="#101a1c"/></linearGradient><rect width="64" height="64" fill="url(#fl)"/>${fur(['#0a0f10', '#2a4a48'], 90, 4)}`,
  '<radialGradient id="ey" cx=".4" cy=".35"><stop offset="0" stop-color="#b04a34"/><stop offset=".5" stop-color="#5a1810"/><stop offset="1" stop-color="#240805"/></radialGradient><rect width="64" height="64" fill="url(#ey)"/>',
  `<linearGradient id="dr" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#7a1410"/><stop offset=".5" stop-color="#ff5a34"/><stop offset="1" stop-color="#7a1410"/></linearGradient><rect width="64" height="64" fill="url(#dr)"/>${Array.from({ length: 9 }, (_, i) => `<rect y="${i * 7.2}" width="64" height="1.6" fill="#3a0806"/>`).join('')}`,
  '<rect width="64" height="64" fill="#7fae38"/>',
];
cell(7, fields.map((f, i) => `<svg x="${(i % 4) * 64}" y="${(i >> 2) * 64}" width="64" height="64">${f}</svg>`).join(''));
writeFileSync(new URL('./texture_insects.svg', import.meta.url), `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="512" viewBox="0 0 1024 512"><defs>${defs.join('')}</defs>${out.join('')}</svg>\n`);
