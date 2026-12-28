/* The logo: letters built from stacked slices, like everything else in the game. */
import { makeCanvas } from "./assets.js";
const L = {
  B: ["11111.", "111111", "11..11", "11111.", "11..11", "111111", "11111."], Y: ["11..11", "11..11", "11..11", ".1111.", "..11..", "..11..", "..11.."], T: ["111111", "111111", "..11..", "..11..", "..11..", "..11..", "..11.."],
  E: ["111111", "111111", "11....", "11111.", "11....", "111111", "111111"], S: [".11111", "111111", "11....", "111111", "....11", "111111", "11111."], I: ["1111", "1111", ".11.", ".11.", ".11.", "1111", "1111"], Z: ["111111", "111111", "...111", "..111.", ".111..", "111111", "111111"],
  2: [".1111.", "111111", "11..11", "...111", ".1111.", "111111", "111111"], 0: [".1111.", "111111", "11..11", "11..11", "11..11", "111111", ".1111."], ".": ["..", "..", "..", "..", "..", "11", "11"], " ": ["...", "...", "...", "...", "...", "...", "..."],
};
const mix = (a, b, t) => `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * t)).join()})`;
const LOOK = { main: { top: [[196, 246, 255], [53, 190, 255], [106, 92, 255]], side: [[24, 60, 176], [16, 18, 74]] }, hot: { top: [[255, 246, 184], [255, 178, 60], [255, 78, 160]], side: [[150, 26, 110], [58, 8, 62]] } };
function word(g, text, x, y, s, deep, look, tilt) {
  const cells = []; let cx = 0; for (const c of text) { const a = L[c]; a.forEach((r, j) => [...r].forEach((p, i) => p === "1" && cells.push([cx + i, j]))); cx += a[0].length + 1; }
  const at = (i, j, k) => [x + i * s + k * tilt, y + j * s - k]; const C = LOOK[look], on = new Set(cells.map((c) => c.join()));
  g.fillStyle = "#05040f"; for (const k of [0, deep]) for (const [i, j] of cells) { const [X, Y] = at(i, j, k); g.fillRect(X - 2, Y - 2, s + 4, s + 4); } for (let k = 1; k < deep; k++) for (const [i, j] of cells) { const [X, Y] = at(i, j, k); g.fillRect(X - 1, Y - 1, s + 2, s + 2); }
  for (let k = 0; k < deep; k++) { g.fillStyle = mix(C.side[1], C.side[0], k / deep); for (const [i, j] of cells) g.fillRect(...at(i, j, k), s, s); }
  for (const [i, j] of cells) { const [X, Y] = at(i, j, deep); for (let q = 0; q < s; q++) { const t = (j + q / s) / 7; g.fillStyle = t < 0.45 ? mix(C.top[0], C.top[1], t / 0.45) : mix(C.top[1], C.top[2], (t - 0.45) / 0.55); g.fillRect(X, Y + q, s, 1); } if (!on.has(`${i},${j - 1}`)) { g.fillStyle = "#ffffff"; g.fillRect(X, Y, s, 1); } if (!on.has(`${i},${j + 1}`)) { g.fillStyle = "rgba(10,6,50,.45)"; g.fillRect(X, Y + s - 1, s, 1); } }
}
const wide = (t, s) => [...t].reduce((a, c) => a + L[c][0].length + 1, -1) * s;
// one line (landscape) or two (portrait)
export function drawLogo(two = false) {
  const s = 6, deep = 9, lines = two ? ["BYTE", "SIZE"] : ["BYTE SIZE"], w = Math.max(...lines.map((l) => wide(l, s))) + 24, lh = 7 * s + deep + 10, c = makeCanvas(w + 6, lh * lines.length + 44), g = c.getContext("2d");
  lines.forEach((l, i) => word(g, l, Math.round((w - wide(l, s)) / 2) + 2, 14 + i * lh, s, deep, "main", -0.4));
  word(g, "2.0", Math.round(w * (two ? 0.5 : 0.62)), 14 + lines.length * lh - 4, 4, 6, "hot", -0.4); return c;
}
let done = {};
export const logoURL = (two) => (done[two] ??= drawLogo(two).toDataURL());
