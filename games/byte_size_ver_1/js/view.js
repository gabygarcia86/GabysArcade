/*
 * Canvas size. The game draws on a small canvas and shows it enlarged by a whole number, so every
 * game pixel is the same square on screen. The height is about 230 to 280 pixels in landscape; in
 * portrait the picture fills the width and the touch controls sit underneath.
 */
export const view = { W: 480, H: 270, scale: 3, dpr: 1, css: 3, portrait: false, canvas: null, g: null, top: 0 };
const listeners = [];
export const onResize = (f) => listeners.push(f);
export const isTouch = () => matchMedia("(pointer: coarse)").matches || navigator.maxTouchPoints > 1 && !matchMedia("(hover: hover)").matches;

export function initView(canvas) {
  view.canvas = canvas;
  view.g = canvas.getContext("2d", { alpha: false });
  window.addEventListener("resize", fit);
  document.addEventListener("fullscreenchange", () => setTimeout(fit, 60));
  document.addEventListener("webkitfullscreenchange", () => setTimeout(fit, 60));
  fit();
}
let base = null;
export function fit() {
  let w = window.innerWidth, h = window.innerHeight;
  // An on-screen keyboard shrinks some browsers' windows. The game keeps its size until it's gone
  const typing = document.activeElement?.matches?.("input, textarea");
  if (typing && base && base.w === w && h < base.h) h = base.h; else base = { w, h };
  const dpr = Math.min(4, window.devicePixelRatio || 1), portrait = h > w * 1.05;
  const pw = w * dpr, ph = (portrait ? Math.min(h, w * 1.3) : h) * dpr;
  let s = portrait ? Math.round(pw / 286) : Math.round(ph / 250);
  if (!portrait) while (s > 1 && pw / s < 330) s--;
  s = Math.max(1, s);
  // Cut to whole pixels; the last partial one is hidden behind the edge
  view.W = Math.ceil(pw / s); view.H = Math.ceil(ph / s);
  Object.assign(view, { scale: s, dpr, css: s / dpr, portrait });
  const c = view.canvas;
  if (c.width !== view.W || c.height !== view.H) { c.width = view.W; c.height = view.H; }
  c.style.width = `${(view.W * s) / dpr}px`; c.style.height = `${(view.H * s) / dpr}px`;
  view.g.imageSmoothingEnabled = false;
  const root = document.documentElement, big = w >= 1000 && h >= 640, huge = w >= 1800 && h >= 1000;
  root.style.setProperty("--u", `${huge ? 4 : big ? 3 : 2}px`);
  root.style.setProperty("--stage-h", `${(view.H * s) / dpr}px`);
  document.body.classList.toggle("portrait", portrait);
  for (const f of listeners) f(view);
}
