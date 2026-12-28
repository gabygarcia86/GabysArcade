/* Bitmap text on the game canvas. Coloured glyph strips are made once per colour. */
import { GLYPHS } from "./fontdata.js";
import { makeCanvas, keep } from "./assets.js";

const index = {}, order = Object.keys(GLYPHS);
order.forEach((c, k) => (index[c] = k));
const strips = keep(new Map());
function strip(color) {
  if (!strips.has(color)) {
    const c = makeCanvas(order.length * 6, 9), g = c.getContext("2d");
    g.fillStyle = color;
    order.forEach((ch, k) => GLYPHS[ch].rows.forEach((bits, y) => { for (let x = 0; x < 5; x++) if ((bits >> x) & 1) g.fillRect(k * 6 + x, y, 1, 1); }));
    strips.set(color, c);
  }
  return strips.get(color);
}
export const textWidth = (t) => { let w = 0; for (const c of String(t)) w += (GLYPHS[c] || GLYPHS["?"]).w + 1; return Math.max(0, w - 1); };
// o: { color, shadow (false or a colour), align: 0 left, 0.5 centre, 1 right, scale }
export function drawText(g, text, x, y, o = {}) {
  text = String(text);
  const k = o.scale || 1, w = textWidth(text) * k;
  x = Math.round(x - w * (o.align || 0)); y = Math.round(y);
  const put = (img, dx, dy) => { let q = x + dx; for (const c of text) { const gl = GLYPHS[c] ? c : "?", d = GLYPHS[gl]; if (c !== " ") g.drawImage(img, index[gl] * 6, 0, 5, 9, q, y + dy, 5 * k, 9 * k); q += (d.w + 1) * k; } };
  if (o.outline) for (const [a, b] of [[-1, 0], [1, 0], [0, -1], [0, 1], [1, 1], [-1, 1]]) put(strip(o.outline), a * k, b * k);
  else if (o.shadow !== false) put(strip(o.shadow || "#0b0b1a"), k, k);
  put(strip(o.color || "#ffffff"), 0, 0);
  return w;
}
// Splits text into lines no wider than `max`
export function wrap(text, max) {
  const out = [];
  let line = "";
  for (const word of String(text).split(" ")) { const next = line ? `${line} ${word}` : word; if (textWidth(next) > max && line) { out.push(line); line = word; } else line = next; }
  if (line) out.push(line);
  return out;
}
