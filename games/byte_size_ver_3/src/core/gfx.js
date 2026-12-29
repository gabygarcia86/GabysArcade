/*
 * The picture: renderer, light, materials, sky, sea and screen effects. Every effect reads its strength
 * from one table (QUALITY in config.js) plus the switches in Settings, and an effect that's off is skipped.
 */
import * as T from "../../vendor/three/three.min.js";
import { QUALITY, PRESETS, EFFECTS, AREAS, MOODS } from "../config.js";
import { settings } from "./storage.js";
import { NOISE, PCSS, SKY, SEA, STREAM, BEAM, AO, SHAFTS, FINAL } from "./shaders.js";
export { T };
const TEX = new URL("../../assets/textures/", import.meta.url).href;
export const SURFACES = { plastic: 0.8, metal: 1, weave: 0.35, chip: 1, pcb: 3.4, panel: 2.6, grate: 0.8, memory: 1.8, pixel: 1.5, facet: 1, core: 1.6, sector: 1.6, code: 1.6 }; // meters per repeat
export const gfx = { q: { ...QUALITY.high }, preset: "high", scale: 1, time: 0, dt: 0.016, area: "hub", ready: false, cinema: 0, focus: 8, fps: 60 };
export const uni = { uTime: { value: 0 }, uAccent: { value: new T.Color(0x35e6ff) }, uSecond: { value: new T.Color(0xff9a3d) }, uSunV: { value: new T.Vector3(0, 1, 0) }, uSunC: { value: new T.Color(1, 1, 1) }, uRim: { value: new T.Color(0x8fb4ff) }, uFocusPos: { value: new T.Vector3() } };
export const post = { glitch: 0, hurt: 0, flash: 0, flashColor: new T.Color(1, 1, 1), sat: 1.08, vig: 0.55, scan: 0, chroma: 0, fade: 1, tint: new T.Color(1, 1, 1) };

const coarse = matchMedia("(pointer: coarse)").matches;
export const isTouch = () => coarse || settings.touch === "on";
export function guessPreset() { // Auto: phones and tablets start low or in the middle, computers on High. Never Ultra
  const cores = navigator.hardwareConcurrency || 4, mem = navigator.deviceMemory || 4;
  let gpu = ""; try { const g = document.createElement("canvas").getContext("webgl"), x = g.getExtension("WEBGL_debug_renderer_info"); gpu = x ? String(g.getParameter(x.UNMASKED_RENDERER_WEBGL)) : ""; g.getExtension("WEBGL_lose_context")?.loseContext(); } catch { /* stays unknown */ }
  if (coarse) return cores >= 6 && mem >= 4 && !/Mali-[GT][3-6]\d\b|Adreno \(TM\) [3-5]/.test(gpu) ? "medium" : "low";
  return /SwiftShader|Basic Render|llvmpipe/i.test(gpu) ? "low" : /Intel.*(HD|UHD)/i.test(gpu) || cores < 4 ? "medium" : "high";
}
export function values(preset) { const q = { ...QUALITY[preset] }; for (const e of EFFECTS) { const s = settings.fx?.[e.id]; if (s === false) Object.assign(q, e.off); else if (s === true) for (const k in e.on) if (!q[k] || q[k] < e.on[k] || k === "blob") q[k] = e.on[k]; } return q; }
export const effectOn = (id, q = gfx.q) => ({ shadows: q.shadow > 0, reflect: q.reflect > 0, volume: q.volume > 0, bloom: q.bloom > 0, ao: q.ao > 0, particles: q.particles >= 0.6, scenery: q.scenery >= 0.7 })[id];

// ---------------------------------------------------------------- Start
let renderer, scene, camera, sun, hemi, sky, sea, rt = null, rtAO = null, rtShaft = null, bloom = null, fsq, mAO, mShaft, mFinal, pmrem;
export function initGfx(canvas) {
  T.ShaderChunk.shadowmap_pars_fragment = T.ShaderChunk.shadowmap_pars_fragment.replace(/float getShadow\( sampler2D shadowMap[^{]*\{(?:(?!float getShadow)[\s\S])*?return mix\( 1\.0, shadow, shadowIntensity \);\s*\}(?=\s*#endif\s*#if NUM_SUN)/, PCSS);
  if (!T.ShaderChunk.shadowmap_pars_fragment.includes("PCSS_SEARCH")) console.warn("Byte Size 3: soft shadows need another look after the three.js update.");
  renderer = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance", stencil: false });
  renderer.info.autoReset = false; renderer.shadowMap.autoUpdate = true; renderer.outputColorSpace = T.SRGBColorSpace;
  scene = new T.Scene(); camera = new T.PerspectiveCamera(58, 1, 0.1, 400); scene.add(camera);
  sun = new T.DirectionalLight(0xffffff, 2.6); hemi = new T.HemisphereLight(0xffffff, 0x445566, 0.9); scene.add(sun, sun.target, hemi);
  sky = new T.Mesh(new T.SphereGeometry(1, 32, 20), new T.ShaderMaterial({ ...SKY, side: T.BackSide, depthWrite: false, depthTest: false, uniforms: { uTop: { value: new T.Color() }, uMid: { value: new T.Color() }, uLow: { value: new T.Color() }, uSun: { value: new T.Color() }, uSunDir: { value: new T.Vector3(0, 1, 0) }, uStars: { value: 0 }, uCode: { value: 0 }, uTime: uni.uTime, uLinear: { value: 0 } } }));
  sky.frustumCulled = false; sky.renderOrder = -10; scene.add(sky);
  sea = new T.Mesh(new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new T.ShaderMaterial({ ...SEA, uniforms: { uA: uni.uAccent, uB: uni.uSecond, uFog: { value: new T.Color() }, uLow: { value: new T.Color() }, uDeep: { value: new T.Color() }, uTime: uni.uTime, uFar: { value: 200 }, uKind: { value: 6 } } }));
  sea.frustumCulled = false; sea.renderOrder = -5; scene.add(sea);
  pmrem = new T.PMREMGenerator(renderer); fsq = new T.FullScreenQuad();
  mAO = new T.ShaderMaterial({ ...AO, defines: { AO_TAPS: 10 }, uniforms: { tDepth: { value: null }, uProj: { value: new T.Matrix4() }, uInv: { value: new T.Matrix4() }, uPx: { value: new T.Vector2() }, uRadius: { value: 0.55 } }, depthTest: false, depthWrite: false });
  mShaft = new T.ShaderMaterial({ ...SHAFTS, uniforms: { tDepth: { value: null }, tColor: { value: null }, uSun: { value: new T.Vector2() } }, depthTest: false, depthWrite: false });
  mFinal = new T.ShaderMaterial({ ...FINAL, defines: {}, uniforms: { tColor: { value: null }, tAO: { value: null }, tShafts: { value: null }, tDepth: { value: null }, uPx: { value: new T.Vector2() }, uTint: { value: post.tint }, uFlash: { value: new T.Color(0, 0, 0) }, uTime: uni.uTime, uGlitch: { value: 0 }, uVig: { value: 0.5 }, uSat: { value: 1 }, uHurt: { value: 0 }, uAO: { value: 0.75 }, uShaft: { value: 0 }, uFocus: { value: 8 }, uBlur: { value: 0 }, uNear: { value: 0.1 }, uFar: { value: 400 }, uScan: { value: 0 }, uFade: { value: 1 }, uChroma: { value: 0 } }, depthTest: false, depthWrite: false });
  Object.assign(gfx, { renderer, scene, camera, sun, hemi, sky, sea });
  applyQuality(); addEventListener("resize", resize); resize();
  canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); gfx.lost = true; }); canvas.addEventListener("webglcontextrestored", () => { gfx.lost = false; gfx.onRestore?.(); });
}
// Reads the settings again. Called at the start and whenever a graphics setting changes
export function applyQuality(auto) {
  const wish = settings.quality || "auto"; if (wish === "auto") gfx.auto = auto || gfx.auto || guessPreset(); gfx.preset = wish === "auto" ? gfx.auto : wish; if (!PRESETS.includes(gfx.preset)) gfx.preset = "medium";
  const q = (gfx.q = values(gfx.preset)); gfx.scale = 1;
  renderer.shadowMap.enabled = true; sun.castShadow = q.shadow > 0; renderer.shadowMap.type = q.soft ? T.BasicShadowMap : T.PCFShadowMap; // switching the light off is enough to skip the shadow pass
  if (q.shadow) { sun.shadow.mapSize.set(q.shadow, q.shadow); sun.shadow.map?.dispose(); sun.shadow.map = null; const R = q.soft ? 30 : 24, c = sun.shadow.camera; c.left = c.bottom = -R; c.right = c.top = R; c.near = 1; c.far = 110; c.updateProjectionMatrix(); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.035; sun.shadow.radius = q.soft ? 0.32 : 2.2; sun.shadow.intensity = 0.92; }
  renderer.toneMapping = usePost() ? T.NoToneMapping : T.NeutralToneMapping; renderer.toneMappingExposure = 1.06;
  mAO.defines.AO_TAPS = q.ao > 1 ? 18 : 10; mAO.needsUpdate = true; mFinal.defines = { ...(q.ao ? { HAS_AO: 1 } : {}), ...(q.volume > 1 ? { HAS_SHAFTS: 1 } : {}), ...(q.dof ? { HAS_DOF: 1 } : {}) }; mFinal.needsUpdate = true;
  camera.far = q.far * 1.5; sea.material.uniforms.uFar.value = q.far;
  for (const m of made) dress(m); resize(); gfx.onQuality?.(q); if (gfx.sky) setArea(gfx.area, gfx.mood, gfx.dark);
}
const usePost = () => gfx.q.samples > 0 || gfx.q.bloom || gfx.q.ao || gfx.q.volume > 1;
function drop() { for (const r of [rt, rtAO, rtShaft]) { r?.depthTexture?.dispose(); r?.dispose(); } rt = rtAO = rtShaft = null; bloom?.dispose(); bloom = null; }
export function resize() {
  const w = innerWidth, h = innerHeight, q = gfx.q, ratio = Math.min(devicePixelRatio || 1, q.pixel) * gfx.scale;
  renderer.setPixelRatio(ratio); renderer.setSize(w, h, false); camera.aspect = w / h; camera.fov = gfx.fov || 58; camera.updateProjectionMatrix(); drop(); gfx.w = w; gfx.h = h;
  if (!usePost()) return;
  const W = Math.max(2, Math.round(w * ratio)), H = Math.max(2, Math.round(h * ratio)), needDepth = q.ao || q.volume > 1 || q.dof;
  rt = new T.WebGLRenderTarget(W, H, { type: T.HalfFloatType, samples: q.samples, depthTexture: needDepth ? new T.DepthTexture(W, H, T.UnsignedIntType) : null });
  if (q.ao) rtAO = new T.WebGLRenderTarget(W >> 1, H >> 1, { depthBuffer: false }); if (q.volume > 1) rtShaft = new T.WebGLRenderTarget(W >> 2, H >> 2, { type: T.HalfFloatType, depthBuffer: false });
  if (q.bloom) { bloom = new T.UnrealBloomPass(new T.Vector2(W >> 1, H >> 1), 0.42, 0.55, 1.35); bloom.setSize(W, H); }
}
// ---------------------------------------------------------------- Materials
/*
 * One material per surface. Models carry their color, glow (vertex alpha), roughness and metalness (second
 * UV set) in the vertices, and share these textures: color, normal and a mask (red shade, green roughness,
 * blue glow lines). Variants: char (rim light, flash, dissolve), leaf (light shines through, wind).
 */
const made = new Set(), textures = new Map(), coming = new Map(), white = new T.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); white.needsUpdate = true;
function shrink(img, size) { if (!img || img.width <= size) return img; const c = document.createElement("canvas"); c.width = c.height = size; c.getContext("2d").drawImage(img, 0, 0, size, size); return c; }
/* Loads the textures of these surfaces, each only once. Until a surface has its own, it's plain. One that failed is tried again the next time. */
export async function loadTextures(names, onStep) {
  const one = (s, k) => { const n = `${s}_${k}`; if (!coming.has(n)) coming.set(n, (async () => { try { const img = new Image(); img.src = `${TEX}${s}/texture_${n}.webp`; await img.decode(); if (!textures.has(s)) textures.set(s, { img: {}, tex: {} }); textures.get(s).img[k] = img; return true; } catch { console.warn(`Byte Size 3: the texture ${s} ${k} couldn't be loaded.`); coming.delete(n); return false; } })()); return coming.get(n); };
  await Promise.all(names.map(async (s) => { const had = Object.keys(textures.get(s)?.img || {}).length; await Promise.all(["color", "normal", "mask"].map(async (k) => { await one(s, k); onStep?.(); })); if (Object.keys(textures.get(s)?.img || {}).length > had) for (const m of made) if (m.userData.surface === s) dress(m); }));
}
function texture(s, k) {
  const e = textures.get(s), size = gfx.q.tex; if (!e?.img[k]) return null; const key = `${k}${size}`;
  if (!e.tex[key]) { const t = new T.Texture(shrink(e.img[k], k === "mask" ? Math.min(512, size) : size)); t.wrapS = t.wrapT = T.RepeatWrapping; t.colorSpace = k === "color" ? T.SRGBColorSpace : T.NoColorSpace; t.anisotropy = gfx.q.aniso; t.needsUpdate = true; e.tex[key] = t; }
  return e.tex[key];
}
function dress(m) { // puts the textures and effects of the current quality on a material
  const u = m.userData, q = gfx.q; if (u.kind !== "surface") return;
  m.map = texture(u.surface, "color") || white; m.normalMap = q.normal && !u.flat ? texture(u.surface, "normal") : null; m.normalScale.setScalar(u.bump ?? 0.8); u.uni.uMask.value = texture(u.surface, "mask") || white;
  m.defines = { ...m.defines, STANDARD: "", PCSS_SEARCH: q.soft > 1 ? 14 : 9, PCSS_FILTER: q.soft > 1 ? 26 : 14 }; if (q.normal) m.defines.DETAIL = 1; else delete m.defines.DETAIL; if (q.sss && u.sss) m.defines.SSS = 1; else delete m.defines.SSS;
  m.envMapIntensity = 0.9; m.needsUpdate = true;
}
export function surface(name, o = {}) {
  const s = SURFACES[name] ? name : "plastic", m = new T.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 1, metalness: 1, side: o.double ? T.DoubleSide : T.FrontSide, transparent: !!o.transparent });
  const u = { uMask: { value: null }, uGlow: { value: o.glow ?? 2.4 }, uFlash: { value: new T.Vector4(1, 1, 1, 0) }, uCut: { value: 0 }, uCutC: { value: new T.Color(0x35e6ff) }, uTintC: { value: new T.Color(o.tint ?? 0xffffff) }, uLines: { value: o.lines ?? 1 }, uAlpha: { value: 1 }, uGhost: { value: 0 }, uHeat: { value: new T.Vector4(0, 0, 0, 0) }, uHeatC: { value: new T.Color(0xff5a20) }, uHeatR: { value: 1 } };
  m.userData = { kind: "surface", surface: s, uni: u, sss: o.sss ?? (o.char ? 0.35 : 0), bump: o.bump, flat: o.flat }; m.defines = { STANDARD: "" }; if (o.char) m.defines.CHAR = 1; if (o.leaf) m.defines.LEAF = 1; if (o.wind) m.defines.WIND = 1; u.uSss = { value: m.userData.sss };
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u, uni);
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\n#ifndef USE_UV1\nattribute vec2 uv1;\n#endif\nvarying vec2 vPbr; varying vec3 vWp; uniform float uTime;")
      .replace("#include <project_vertex>", "vPbr = uv1;\n#ifdef WIND\n{ float k = max(0., transformed.y) * .035; transformed.x += sin(uTime * 1.7 + transformed.z + position.x) * k; transformed.z += cos(uTime * 1.3 + transformed.x) * k * .7; }\n#endif\nvec4 wpos = vec4(transformed, 1.);\n#ifdef USE_INSTANCING\nwpos = instanceMatrix * wpos;\n#endif\nvWp = (modelMatrix * wpos).xyz;\n#include <project_vertex>");
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", `#include <common>\nvarying vec2 vPbr; varying vec3 vWp; uniform sampler2D uMask; uniform float uGlow, uCut, uLines, uTime, uSss, uAlpha, uGhost; uniform vec4 uFlash, uHeat; uniform float uHeatR; uniform vec3 uHeatC, uCutC, uAccent, uSunV, uSunC, uRim, uTintC;\n${NOISE}`)
      .replace("#include <color_fragment>", `float vGlowK = 1. - vColor.a; diffuseColor.rgb *= vColor.rgb * uTintC; vec3 maskK = texture2D(uMask, vMapUv).rgb; diffuseColor.rgb *= mix(1., maskK.r, .8);
#if defined(DETAIL) && !defined(CHAR)
{ float big = vn3(vWp * .21), mid = vn3(vWp * 1.7); diffuseColor.rgb *= .9 + big * .2 + (mid - .5) * .1; diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.gbr, (big - .5) * .06); }
#endif
float cutEdge = 0.; if (uCut > 0.) { float n = vn3(vWp * 5.) * .75 + vn3(vWp * 17.) * .25; if (n < uCut) discard; cutEdge = smoothstep(uCut + .1, uCut, n); }
if (uGhost > 0.) { if (mod(floor(gl_FragCoord.x * .5) + floor(gl_FragCoord.y * .5), 2.) < uGhost) discard; }`)
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = clamp(vPbr.x * (.62 + maskK.g * .76), .04, 1.);").replace("#include <metalnessmap_fragment>", "float metalnessFactor = vPbr.y;")
      .replace("#include <emissivemap_fragment>", `totalEmissiveRadiance += vColor.rgb * uTintC * vGlowK * uGlow; totalEmissiveRadiance += uAccent * maskK.b * uLines * (1. - vGlowK) * (.5 + .25 * sin(uTime * 1.6 + vWp.x * .35 + vWp.z * .28));
#ifdef CHAR
{ float f = pow(1. - saturate(dot(normal, normalize(vViewPosition))), 3.); totalEmissiveRadiance += diffuseColor.rgb * .13 + uRim * f * .75 * (.35 + .65 * saturate(normal.y * .5 + .5));
  if (uHeat.w > 0.) { vec3 d = uHeat.xyz - vWp; float q = dot(d, d) * uHeatR; totalEmissiveRadiance += (diffuseColor.rgb + .03) * uHeatC * uHeat.w * (.12 + .88 * saturate(dot(normal, normalize((viewMatrix * vec4(d, 0.)).xyz)))) / (1. + q * q * 6. + q * 3.); } }
#endif
#ifdef SSS
{ vec3 V = normalize(vViewPosition); float b = pow(saturate(dot(V, -normalize(uSunV + normal * .35))), 3.) + .18 * saturate(dot(-normal, uSunV)); totalEmissiveRadiance += diffuseColor.rgb * uSunC * b * uSss; }
#endif
totalEmissiveRadiance += uCutC * cutEdge * 4.;`)
      .replace("#include <opaque_fragment>", "outgoingLight = mix(outgoingLight, uFlash.rgb * 1.3, uFlash.a);\n#include <opaque_fragment>\ngl_FragColor.a *= uAlpha;");
  };
  m.customProgramCacheKey = () => `s${Object.keys(m.defines).join()}${m.defines.PCSS_FILTER}`; made.add(m); dress(m); return m;
}
const shared = new Map();
export function sharedSurface(name, o = {}) { const k = name + JSON.stringify(o); let m = shared.get(k); if (!m) shared.set(k, (m = surface(name, o))); return m; }
export function forget(m) { made.delete(m); m.dispose(); }
export function streamMaterial(road, speed, area) { const a = AREAS[area] || AREAS.w2; return new T.ShaderMaterial({ ...STREAM, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, uniforms: { uA: { value: new T.Color(road ? a.accent : a.second) }, uB: { value: new T.Color(road ? a.second : 0xffffff) }, uFog: { value: scene.fog?.color || new T.Color() }, uTime: uni.uTime, uSpeed: { value: speed }, uRoad: { value: road ? 1 : 0 }, uNear: { value: 40 }, uFar: { value: gfx.q.far } } }); }
export function beamMaterial(color, power = 0.5) { return new T.ShaderMaterial({ ...BEAM, transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, fog: false, uniforms: { uColor: { value: new T.Color(color) }, uPower: { value: power }, uTime: uni.uTime } }); }

// ---------------------------------------------------------------- Sky, light and reflections for a world
const envs = new Map(), KIND = { board: 0, stream: 1, clouds: 2, lava: 3, disk: 4, code: 5, grid: 6 };
export function setArea(area, mood, dark = 0, seaY) {
  const A = AREAS[area] || AREAS.hub, s = { ...A.sky, ...(MOODS[mood] || {}) }, q = gfx.q, k = 1 - dark * 0.72; Object.assign(gfx, { area, mood, dark });
  const u = sky.material.uniforms; u.uTop.value.set(s.top).multiplyScalar(k); u.uMid.value.set(s.mid).multiplyScalar(k); u.uLow.value.set(s.low).multiplyScalar(k); u.uSun.value.set(s.sun).multiplyScalar(k); u.uSunDir.value.set(...s.dir).normalize(); u.uStars.value = s.stars; u.uCode.value = s.code || 0;
  const fog = new T.Color(s.fog).multiplyScalar(k); scene.fog = new T.Fog(fog, s.fogNear * (dark ? 0.35 : 1), q.far * (dark ? 0.5 : 1)); scene.background = null; renderer.setClearColor(fog);
  sun.color.set(s.sun); sun.intensity = s.sunPower * (1 - dark * 0.8); hemi.color.set(s.amb); hemi.groundColor.set(s.fog).multiplyScalar(0.55); hemi.intensity = s.ambPower * (1 - dark * 0.5); gfx.sunDir = new T.Vector3(...s.dir).normalize();
  uni.uAccent.value.set(A.accent); uni.uSecond.value.set(A.second); uni.uSunC.value.set(s.sun).multiplyScalar(s.sunPower * 0.32 * (1 - dark)); uni.uRim.value.set(s.amb).multiplyScalar(0.8);
  const w = sea.material.uniforms; w.uFog.value.copy(fog); w.uLow.value.set(s.low).multiplyScalar(k); w.uDeep.value.set(s.fog).multiplyScalar(0.26 * k); w.uKind.value = KIND[A.sea]; if (A.sea === "clouds") w.uDeep.value.set(s.mid); if (seaY !== undefined) sea.position.y = seaY; sea.scale.set(q.far * 2.4, 1, q.far * 2.4);
  post.sat = dark ? 1 : 1.1; post.scan = area === "w6" ? 0.07 : 0; const key = `${area}${mood}${dark}`;
  if (!envs.has(key)) envs.set(key, makeEnv(s, A, k)); scene.environment = envs.get(key).texture; scene.environmentIntensity = 0.55 * (1 - dark * 0.55); for (const m of gfx.tints || []) m(A);
}
// Metal looks like what it reflects, so this little room has the sky, the sun, bright panels and a dark floor
function makeEnv(s, A, k) {
  const r = new T.Scene(), c = (x) => new T.Color(x), ball = new T.Mesh(new T.SphereGeometry(20, 24, 16), new T.ShaderMaterial({ side: T.BackSide, uniforms: { a: { value: c(s.top).multiplyScalar(1.1 * k) }, b: { value: c(s.mid).multiplyScalar(1.1 * k) }, d: { value: c(s.low).multiplyScalar(1.2 * k) }, g: { value: c(s.fog).multiplyScalar(0.28 * k) } }, vertexShader: "varying vec3 p; void main(){ p = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }", fragmentShader: "varying vec3 p; uniform vec3 a, b, d, g; void main(){ float y = normalize(p).y; vec3 c = mix(d, b, smoothstep(0., .3, y)); c = mix(c, a, smoothstep(.3, .9, y)); c = mix(g, c, smoothstep(-.08, .03, y)); gl_FragColor = vec4(c, 1.); }" })); r.add(ball);
  const panel = (col, pow, x, y, z, w, h) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: c(col).multiplyScalar(pow), side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); r.add(m); };
  panel(s.sun, 9 * k, s.dir[0] * 14, s.dir[1] * 14, s.dir[2] * 14, 5, 5); panel(0xffffff, 2.4 * k, -10, 7, 8, 3, 9); panel(A.accent, 2.2, 11, 2.5, 7, 2.5, 6); panel(A.second, 1.8, -9, 2, -10, 2.5, 6); panel(0xffffff, 1.6 * k, 2, 13, -3, 8, 3);
  const e = pmrem.fromScene(r, 0.03); r.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); }); return e;
}

// ---------------------------------------------------------------- Drawing a frame
const v3 = new T.Vector3(), last = { t: 0, slow: 0, fast: 0, n: 0, sum: 0 };
export function render(dt, focus) {
  gfx.time += dt; uni.uTime.value = gfx.time % 3600; if (gfx.lost) return; const q = gfx.q; renderer.info.reset();
  if (camera.fov !== (gfx.fov || 58)) { camera.fov = gfx.fov || 58; camera.updateProjectionMatrix(); }
  sky.position.copy(camera.position); sea.position.x = camera.position.x; sea.position.z = camera.position.z; camera.updateMatrixWorld(); uni.uSunV.value.copy(gfx.sunDir).transformDirection(camera.matrixWorldInverse);
  if (focus) { uni.uFocusPos.value.copy(focus); if (q.shadow) { const cell = (sun.shadow.camera.right * 2) / q.shadow, m = sun.shadow.camera; // follow in whole shadow pixels, so edges don't crawl
    v3.copy(focus).addScaledVector(v3.clone().set(0, 0, -1).applyQuaternion(camera.quaternion).setY(0).normalize(), 9); sun.position.copy(v3).addScaledVector(gfx.sunDir, 52); sun.target.position.copy(v3); sun.updateMatrixWorld(); sun.target.updateMatrixWorld(); m.position.setFromMatrixPosition(sun.matrixWorld); m.lookAt(v3); m.updateMatrixWorld(); const p = v3.clone().applyMatrix4(m.matrixWorldInverse.copy(m.matrixWorld).invert()), dx = Math.round(p.x / cell) * cell - p.x, dy = Math.round(p.y / cell) * cell - p.y, o = new T.Vector3(dx, dy, 0).applyQuaternion(m.quaternion); sun.position.add(o); sun.target.position.add(o); sun.target.updateMatrixWorld(); } }
  if (!rt) { renderer.setRenderTarget(null); renderer.render(scene, camera); return; }
  renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, camera); const u = mFinal.uniforms;
  if (rtAO) { const a = mAO.uniforms; a.tDepth.value = rt.depthTexture; a.uProj.value.copy(camera.projectionMatrix); a.uInv.value.copy(camera.projectionMatrixInverse); a.uPx.value.set(1 / rt.width, 1 / rt.height); draw(mAO, rtAO); u.tAO.value = rtAO.texture; }
  u.uShaft.value = 0; if (rtShaft && !gfx.dark && gfx.area !== "w6") { v3.copy(camera.position).addScaledVector(gfx.sunDir, 100).project(camera); if (v3.z < 1 && Math.abs(v3.x) < 1.5 && Math.abs(v3.y) < 1.5) { const s = mShaft.uniforms; s.tDepth.value = rt.depthTexture; s.tColor.value = rt.texture; s.uSun.value.set(v3.x * 0.5 + 0.5, v3.y * 0.5 + 0.5); draw(mShaft, rtShaft); u.tShafts.value = rtShaft.texture; u.uShaft.value = 0.55 * T.MathUtils.smoothstep(1.5 - Math.max(Math.abs(v3.x), Math.abs(v3.y)), 0, 0.6); } else u.tShafts.value = rtShaft.texture; }
  if (bloom) bloom.render(renderer, null, rt, dt, false);
  u.tColor.value = rt.texture; u.tDepth.value = rt.depthTexture; u.uPx.value.set(1 / rt.width, 1 / rt.height); u.uGlitch.value = settings.flashes === false ? post.glitch * 0.3 : post.glitch; u.uHurt.value = post.hurt; u.uSat.value = post.sat; u.uVig.value = post.vig + gfx.cinema * 0.3; u.uScan.value = post.scan; u.uFade.value = post.fade; u.uChroma.value = post.chroma + gfx.cinema * 0.002; u.uFocus.value = gfx.focus; u.uBlur.value = gfx.cinema; u.uNear.value = camera.near; u.uFar.value = camera.far; const f = post.flash * (settings.flashes === false ? 0.25 : 1); u.uFlash.value.copy(post.flashColor).multiplyScalar(f); draw(mFinal, null);
}
function draw(m, target) { fsq.material = m; renderer.setRenderTarget(target); fsq.render(renderer); }
// When frames stay slow: lower the resolution step by step, then (only in Auto) use the next preset
export function pace(ms, playing) {
  if (!playing || document.hidden || ms > 400) { last.n = last.sum = 0; return; } last.sum += ms; last.n++; if (last.n < 90) return;
  const avg = last.sum / last.n; gfx.fps = 1000 / avg; last.n = last.sum = 0; const goal = isTouch() ? 34 : 21;
  if (avg > goal) { last.fast = 0; if (++last.slow >= 2) { last.slow = 0; if (gfx.scale > gfx.q.minScale + 0.01) { gfx.scale = Math.max(gfx.q.minScale, gfx.scale - 0.12); resize(); } else if ((settings.quality || "auto") === "auto" && gfx.preset !== "low") applyQuality(PRESETS[PRESETS.indexOf(gfx.preset) - 1]); } }
  else { last.slow = 0; if (avg < goal * 0.8 && gfx.scale < 1 && ++last.fast >= 6) { last.fast = 0; gfx.scale = Math.min(1, gfx.scale + 0.12); resize(); } }
}
