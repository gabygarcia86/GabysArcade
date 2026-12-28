/* The game's own pixel font inside the 3D world. The menus use the same letters from assets/fonts/bytesize.ttf. */
import { GLYPHS } from "./fontdata.js";
import { makeCanvas } from "./assets.js";
const order = Object.keys(GLYPHS), index = {}; order.forEach((c, i) => (index[c] = i));
// Every letter has a dark edge in its own cell, so text stays readable over anything
export const font = { sheet: "font", cell: 8, h: 11, index: (c) => index[c] ?? index["?"], width: (c) => (GLYPHS[c] || GLYPHS["?"]).w };
export function fontSheet() {
  const c = makeCanvas(order.length * 8, 11), g = c.getContext("2d");
  order.forEach((ch, k) => { const on = (x, y) => y >= 0 && y < 9 && x >= 0 && x < 5 && (GLYPHS[ch].rows[y] >> x) & 1; for (let y = -1; y < 10; y++) for (let x = -1; x < 6; x++) { if (on(x, y)) g.fillStyle = "#fff"; else { let edge = false; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) if (on(x + a, y + b)) edge = true; if (!edge) continue; g.fillStyle = "#07060f"; } g.fillRect(k * 8 + x + 1, y + 1, 1, 1); } });
  return c;
}
