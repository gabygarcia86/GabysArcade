/* Player settings, saved on this device. */
import { storage } from "./storage.js";
import { bus } from "./events.js";

export const QUALITY = {
  low: { label: "LOW", pixelRatio: 0.8, shadows: false, shadowSize: 0, bloom: false, particles: 0.4, antialias: false, envMap: false, lights: 2 },
  medium: { label: "MEDIUM", pixelRatio: 1.0, shadows: true, shadowSize: 1024, bloom: false, particles: 0.7, antialias: true, envMap: true, lights: 4 },
  high: { label: "HIGH", pixelRatio: 1.5, shadows: true, shadowSize: 2048, bloom: true, particles: 1.0, antialias: true, envMap: true, lights: 6 },
  ultra: { label: "ULTRA", pixelRatio: 2.0, shadows: true, shadowSize: 4096, bloom: true, particles: 1.3, antialias: true, envMap: true, lights: 10 },
};

/** Picks a sensible default quality from the device. */
export function detectQuality() {
  const touch = (navigator.maxTouchPoints || 0) > 0;
  const mem = navigator.deviceMemory || 4;
  const cores = navigator.hardwareConcurrency || 4;
  const small = Math.min(screen.width, screen.height) < 700;
  let gpu = "";
  try {
    const c = document.createElement("canvas");
    const gl = c.getContext("webgl2") || c.getContext("webgl");
    const ext = gl && gl.getExtension("WEBGL_debug_renderer_info");
    gpu = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : "";
  } catch (e) {
    gpu = "";
  }
  if (/swiftshader|llvmpipe|software/i.test(gpu)) return "low";
  if (touch && (small || mem <= 3)) return "low";
  if (touch) return "medium";
  if (/intel.*(hd|uhd)/i.test(gpu) || cores <= 4 || mem <= 4) return "medium";
  if (/rtx|radeon rx|apple m[2-9]/i.test(gpu)) return "ultra";
  return "high";
}

export const RECOMMENDED_QUALITY = detectQuality();

const DEFAULTS = {
  master: 0.8,
  music: 0.5,
  sfx: 0.85,
  muted: false,
  quality: null,
  shadows: true,
  particles: true,
  effects: true,
  autoFullscreen: true,
  camSensitivity: 1.0,
  uiScale: 1.0,
  showCoords: true,
  showDamage: true,
  cameraShake: true,
  fastAi: false,
  confirmMoves: false,
  playerName: "",
};

let current = { ...DEFAULTS, ...storage.get("settings", {}) };
if (!current.quality || !QUALITY[current.quality]) current.quality = RECOMMENDED_QUALITY;

export const Settings = {
  get: () => current,
  set(patch) {
    current = { ...current, ...patch };
    storage.set("settings", current);
    bus.emit("settings", current);
  },
  quality: () => QUALITY[current.quality] || QUALITY.medium,
  particleScale: () => (current.particles === false ? 0 : (QUALITY[current.quality] || QUALITY.medium).particles),
  reset() {
    current = { ...DEFAULTS, quality: RECOMMENDED_QUALITY };
    storage.set("settings", current);
    bus.emit("settings", current);
  },
};
