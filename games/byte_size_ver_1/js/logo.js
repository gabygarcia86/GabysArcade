/*
 * The big logo on the title screen in portrait. The game picture is a small enlarged canvas, so the
 * logo there could only be one fixed size. This one has a canvas of its own: as large as the space
 * between the top of the screen and the menu allows, whatever the shape of the phone or window.
 */
import { drawSprite } from "./assets.js";
import { view } from "./view.js";

const W = 204, H = 98, X = 95, Y = 48; // the drawn part of the logo sprite, and where its pivot is in it
const EDGE = 8;
let el, big, drawn = "";

export function hideLogo() { if (el && !el.hidden) { el.hidden = true; drawn = ""; } }

// Everything in CSS pixels. top and bottom: the free space. ground: where the characters run, avoided if that costs no size
export function showLogo({ t, top, bottom, ground, mask }) {
  el ||= document.querySelector("#logo"); big ||= document.createElement("canvas");
  const wide = view.W * view.css, width = Math.min(wide, innerWidth), dpr = view.dpr;
  let k = Math.max(0.5, Math.min((width * 0.95) / W, (bottom - top - EDGE * 2) / H)) * dpr;
  // Whole numbers keep every pixel square. In between, the logo is enlarged first and then reduced, so pixels stay even
  if (Math.floor(k) / k >= 0.92) k = Math.floor(k);
  const w = Math.round(W * k), h = Math.round(H * k), key = `${w} ${Math.floor(t / 6) % 12}`;
  if (key !== drawn || mask) {
    const n = Math.ceil(k), g = el.getContext("2d"), whole = n === k, to = whole ? el : big;
    if (el.width !== w || el.height !== h) { el.width = w; el.height = h; el.style.width = `${w / dpr}px`; el.style.height = `${h / dpr}px`; }
    if (!whole) { big.width = W * n; big.height = H * n; }
    const b = to.getContext("2d");
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, w, h);
    b.setTransform(n, 0, 0, n, 0, 0); b.imageSmoothingEnabled = false;
    drawSprite(b, "ui_logo", "idle", t, X, Y);
    if (!whole) { g.imageSmoothingEnabled = true; g.imageSmoothingQuality = "high"; g.drawImage(big, 0, 0, w, h); }
    drawn = mask ? "" : key;
  }
  const low = ground - top - EDGE * 2 >= h / dpr ? ground : bottom;
  const snap = (v) => Math.round(v * dpr) / dpr, x = snap((width - w / dpr) / 2), y = snap((top + low - h / dpr) / 2 + Math.sin(t * 0.04) * 4);
  el.style.transform = `translate(${x}px, ${y}px)`;
  el.hidden = false;
  // The circle that closes and opens between screens covers the logo too
  if (mask) { const g = el.getContext("2d"), s = view.scale; g.save(); g.setTransform(s, 0, 0, s, -x * dpr, -y * dpr); g.globalCompositeOperation = "destination-out"; mask(g); g.restore(); }
}
