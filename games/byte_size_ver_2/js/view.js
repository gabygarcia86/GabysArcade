/*
 * Screen size. The game draws a small picture and enlarges it by a whole number, so every game pixel is
 * the same square on screen: about 360 to 540 pixels high in landscape, about 390 wide in portrait.
 */
export const view = { W: 640, H: 360, scale: 2, dpr: 1, css: 2, portrait: false, canvas: null, sharp: true, cw: 1280, ch: 720 };
const listeners = [];
export const onResize = (f) => listeners.push(f);
export const isTouch = () => matchMedia("(pointer: coarse)").matches || (navigator.maxTouchPoints > 1 && !matchMedia("(hover: hover)").matches);
export function initView(canvas) {
  view.canvas = canvas;
  window.addEventListener("resize", fit);
  for (const e of ["fullscreenchange", "webkitfullscreenchange"]) document.addEventListener(e, () => setTimeout(fit, 60));
  fit();
}
let base = null;
export function fit() {
  let w = window.innerWidth, h = window.innerHeight;
  // An on-screen keyboard shrinks some browsers' windows. The game keeps its size until it's gone
  if (document.activeElement?.matches?.("input, textarea") && base && base.w === w && h < base.h) h = base.h; else base = { w, h };
  const dpr = Math.min(4, window.devicePixelRatio || 1), portrait = h > w * 1.05, pw = w * dpr, ph = h * dpr;
  const s = Math.max(1, Math.round(portrait ? pw / 370 : ph / 440));
  // Rounded up to whole pixels; the last partial one is hidden behind the edge
  view.W = Math.ceil(pw / s); view.H = Math.ceil(ph / s);
  Object.assign(view, { scale: s, dpr, css: s / dpr, portrait, w, h });
  sizeCanvas();
  const root = document.documentElement, big = w >= 1000 && h >= 640, huge = w >= 1800 && h >= 1000;
  root.style.setProperty("--u", `${huge ? 4 : big ? 3 : 2}px`);
  document.body.classList.toggle("portrait", portrait); document.body.classList.toggle("touch", isTouch());
  for (const f of listeners) f(view);
}
export function sizeCanvas() {
  const c = view.canvas, k = view.sharp ? view.scale : 1, W = view.W * k, H = view.H * k;
  if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
  c.style.width = `${(view.W * view.scale) / view.dpr}px`; c.style.height = `${(view.H * view.scale) / view.dpr}px`;
}
