/*
 * Touch control layout: where each on-screen control sits and how big it is.
 *
 * Every control carries data-ctl="<key>". A control with no saved position keeps its
 * place from the stylesheet (which already adapts to small screens). A moved control is
 * stored as the centre of the button in fractions of the screen, so it keeps its spot
 * when the screen size changes. Sizes are per control, times the overall button size.
 */
import { Settings } from "../core/settings.js";

export const TOUCH_CONTROLS = [
  { key: "move", label: "Move stick" },
  { key: "aim", label: "Aim stick" },
  { key: "fire1", label: "Weapon 1" },
  { key: "fire2", label: "Weapon 2" },
  { key: "auto", label: "Auto fire" },
  { key: "reload", label: "Reload" },
  { key: "boost", label: "Boost" },
  { key: "special", label: "Special" },
];

export const SCALE_MIN = 0.6;
export const SCALE_MAX = 1.8;

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const validPos = (p) => p && Number.isFinite(p.x) && Number.isFinite(p.y);

/** The saved layout: { layout: { key: {x, y} }, scales: { key: number } }. */
export function savedTouchLayout() {
  const s = Settings.get();
  return { layout: { ...(s.touchLayout || {}) }, scales: { ...(s.touchScales || {}) } };
}

export function scaleOf(work, key) {
  return clamp(Number(work.scales[key]) || 1, SCALE_MIN, SCALE_MAX);
}

/**
 * Positions and sizes the controls inside root. work defaults to the saved layout;
 * the layout editor passes its unsaved copy.
 */
export function applyTouchLayout(root, work = savedTouchLayout()) {
  if (!root) return;
  const s = Settings.get();
  const size = clamp(Number(s.touchSize) || 1, 0.5, 1.6);
  root.style.setProperty("--t-opacity", String(clamp(Number(s.touchOpacity) || 1, 0.2, 1)));
  root.querySelectorAll("[data-ctl]").forEach((el) => {
    const k = el.dataset.ctl;
    const p = work.layout[k];
    const sc = scaleOf(work, k) * size;
    const st = el.style;
    if (validPos(p)) {
      st.left = clamp(p.x, 0, 1) * 100 + "%";
      st.top = clamp(p.y, 0, 1) * 100 + "%";
      st.right = "auto";
      st.bottom = "auto";
      st.transform = `translate(-50%, -50%) scale(${sc})`;
    } else {
      st.left = st.top = st.right = st.bottom = "";
      st.transform = sc !== 1 ? `scale(${sc})` : "";
    }
  });
}
