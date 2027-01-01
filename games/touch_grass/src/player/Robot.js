// The robot's body. The model file holds every part as a separate skinned mesh. Whatever the player wears is
// joined into one mesh with one material, so the whole robot is a single draw call.
// Materials are told apart by a number on every vertex (REGIONS). The face is drawn by the shader.
import * as THREE from 'three';
import { model, texture } from '../core/assets.js';
import { G, shade, swap } from '../effects/shading.js';
import { DEFAULT_LOOK, itemOf, PART_SLOTS, partName } from './RobotCustomization.js';

const REGIONS = ['shell', 'trim', 'accent', 'joint', 'glow', 'visor', 'decal', 'rubber'];
const FACES = { scout: [59, 25], bubble: [84, 50], knight: [66, 15], cub: [60, 25] }; // degrees the visor covers, sideways and up
const EYES = { scout: 0, pill: 1, round: 2, ring: 3, bar: 4, pixel: 5, star: 6 };
const EYE_AT = { scout: [23, -3, 1], bubble: [25, -4, 1.25], knight: [24, -1, 0.72], cub: [25, 0, 1.05] }; // sideways, up, size
const LIGHTS = { steady: 0, breathe: 1, chase: 2, beat: 3, rainbow: 4 };
const FINISH = { standard: 0, matte: 1, gloss: 2, brushed: 3, chrome: 4, aurora: 5, nano: 6 };
// roughness, metalness and clear coat of the painted parts
const SURFACE = { standard: [0.36, 0.30, 0.55], matte: [0.78, 0.05, 0], gloss: [0.22, 0.05, 1], brushed: [0.34, 0.95, 0.15], chrome: [0.09, 1, 0.6], aurora: [0.22, 0.75, 1], nano: [0.42, 0.55, 0.3] };
const VISOR = { black: ['#05070b', 0.06, 0.2], mirror: ['#b8c4d0', 0.05, 1], gold: ['#d89a38', 0.10, 1], smoke: ['#12304e', 0.08, 0.35], hud: ['#04100c', 0.10, 0.2] };

const PARS = `
  varying float vRegion; varying vec2 vPUv; varying vec3 vRest; varying vec4 vWear;
  uniform vec3 uPaint[8]; uniform vec4 uSurf[8]; uniform vec3 uGlowCol, uEyeCol; uniform float uFinish, uLights, uGlowK, uEyeStyle, uHud; uniform vec4 uFace, uEyeA, uEyeB, uMouth; uniform vec4 uEyeAt; uniform sampler2D tDecal;
  float box(vec2 p, vec2 b, float r){ vec2 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
  mat2 turn(float a){ float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
  vec3 hue(float h){ return clamp(abs(fract(h + vec3(0.0, 0.667, 0.333)) * 6.0 - 3.0) - 1.0, 0.0, 1.0); }
  // One eye, in degrees around its middle. s: -1 for the robot's right eye, 1 for the left. Returns how much light, 0 to 1
  // uEyeA: open, smile, tilt, size. uEyeB: look sideways, look up, cross-eyed, wink (-1 or 1)
  // Styles from 7 on are faces for the gags in the main menu (src/player/Gags.js)
  float eye(vec2 p, float s){
    float open = uEyeA.x * (abs(uEyeB.w - s) < 0.5 ? 0.12 : 1.0), size = uEyeA.w * uEyeAt.z, d; p = (p - uEyeB.xy * vec2(1.0, 0.8) + vec2(s * uEyeB.z, 0.0)) / size; vec2 q = vec2(p.x * s, p.y); q = turn(uEyeA.z) * q;
    float cut = 0.0;
    if (uEyeStyle < 0.5) { d = box(vec2(q.x, q.y - q.x * 0.30), vec2(11.5, 5.4 - q.x * 0.13), 2.6); }
    else if (uEyeStyle < 1.5) d = box(q, vec2(5.4, 9.0), 5.2);
    else if (uEyeStyle < 2.5) d = length(q) - 8.2;
    else if (uEyeStyle < 3.5) { d = abs(length(q) - 7.2) - 2.2; d = min(d, length(q) - 1.9); }
    else if (uEyeStyle < 4.5) { vec2 b = p; b.x -= s * -uEyeAt.x / size; d = box(b, vec2(33.0, 3.2), 3.0); d = max(d, abs(b.x - sin(uTime * 1.6) * 20.0) - 14.0 - 12.0 * uEyeA.y); }
    else if (uEyeStyle < 5.5) { vec2 c = (floor(q / 3.0) + 0.5) * 3.0; d = max(box(c, vec2(7.4, 8.4), 0.1), 0.0) + max(abs(q.x - c.x), abs(q.y - c.y)) - 1.25; if (max(abs(c.x), abs(c.y)) > 9.0) d = 3.0; q = c; }
    else if (uEyeStyle > 6.5) {
      if (uEyeStyle < 7.5) { vec2 h = vec2(abs(p.x), p.y) / 17.0 + vec2(0.0, 0.55); d = h.x + h.y > 1.0 ? length(h - vec2(0.25, 0.75)) - 0.3535 : min(length(h - vec2(0.0, 1.0)), length(h - 0.5 * max(h.x + h.y, 0.0))) * sign(h.x - h.y); d *= 17.0; } // hearts
      else if (uEyeStyle < 8.5) { vec2 r = turn(0.785) * p; d = min(box(r, vec2(10.5, 2.1), 1.2), box(r, vec2(2.1, 10.5), 1.2)); } // x x
      else if (uEyeStyle < 9.5) { float l = length(p); d = max(abs(fract(l / 5.2 - atan(p.y, p.x * s) / 6.2831853 + uTime * 1.3) - 0.5) * 5.2 - 1.15, l - 11.0); } // dizzy
      else d = max(abs(q.x + 6.5 - abs(q.y) * 1.25) * 0.62 - 1.7, abs(q.y) - 8.6); // > <
      return smoothstep(0.9, -0.5, d * size) + 0.30 * exp(-max(d * size, 0.0) * 0.32);
    }
    else { float a = atan(q.x, q.y), k = abs(fract(a / 6.2831853 * 5.0 + 0.5) - 0.5) * 2.0; d = length(q) - mix(10.5, 4.6, smoothstep(0.0, 1.0, k)); d *= 0.7; }
    // the lid comes from above, a happy cheek from below
    d = max(d, q.y - mix(-9.5, 11.0, open)); d = max(d, -mix(-12.0, 11.0, open) - q.y + (1.0 - open) * -1.0);
    if (uEyeA.y > 0.01) { float r = 15.0, c = -mix(27.0, 16.6, uEyeA.y); d = max(d, r - length(q - vec2(0.0, c))); }
    if (open < 0.10) d = min(d, box(q - vec2(0.0, -1.0), vec2(8.5, 0.9), 0.8)); // closed: a thin line
    return smoothstep(0.9, -0.5, d * size) + 0.30 * exp(-max(d * size, 0.0) * 0.32);
  }
  // uMouth: half its width, how far open, smile, how much of it shows
  float mouth(vec2 a){ float z = uFace.y / 25.0; vec2 p = (a + vec2(0.0, (15.5 - uMouth.y * 0.7) * z)) / min(z, 1.25); p.y -= uMouth.z * (p.x * p.x / (uMouth.x * uMouth.x) - 0.4) * 3.0; float d = box(p, vec2(uMouth.x, 0.9 + uMouth.y), 0.9 + min(uMouth.y, uMouth.x - 1.0)); return smoothstep(0.7, -0.4, d) + 0.22 * exp(-max(d, 0.0) * 0.4); }
  float gBody, gMetal, gRoughR, gCoat; vec3 gLight;`;

const COLOR = `
  int reg = int(vRegion + 0.5); float painted = reg < 3 || reg == 6 ? 1.0 : 0.0; vec3 base = uPaint[reg]; vec4 surf = uSurf[reg]; gRoughR = surf.x; gMetal = surf.y; gCoat = surf.z; gLight = vec3(0.0); gBody = painted;
  vec4 grain = texture2D(tNoise, vRest.xy * 2.3 + vRest.z * 1.7), fineN = texture2D(tNoise, vRest.yz * 9.0 + vRest.x * 5.0);
  if (reg == 6) { float d = texture2D(tDecal, vPUv).a; base = mix(uPaint[0], uPaint[1], d); }
  // use: worn edges, dust and fingerprints
  float edge = smoothstep(0.35, 0.95, vWear.g + (grain.b - 0.5) * 0.9) * painted; base = mix(base, mix(base, vec3(0.62, 0.64, 0.66), 0.75), edge * 0.55); gRoughR = mix(gRoughR, 0.34, edge * 0.5); gMetal = mix(gMetal, 0.9, edge * 0.6);
  gRoughR = clamp(gRoughR * (0.84 + 0.42 * grain.r + 0.18 * (fineN.b - 0.5)), 0.03, 1.0); base *= 0.94 + 0.12 * grain.g; base *= mix(1.0, 0.80 + 0.3 * grain.r, 0.35);
  if (painted > 0.5) {
    if (uFinish > 2.5 && uFinish < 3.5) { float line = texture2D(tNoise, vec2(vRest.y * 0.7, (vRest.x + vRest.z) * 14.0)).b; gRoughR += (line - 0.5) * 0.34; base *= 0.82 + 0.36 * line; }
    if (uFinish > 4.5 && uFinish < 5.5) { float f = 1.0 - max(dot(normalize(vViewPosition), normalize(vNormal)), 0.0); vec3 h = hue(f * 0.9 + vRest.y * 0.55 + grain.r * 0.15); base = mix(base, base * 0.35 + h * 0.75, 0.62); }
    if (uFinish > 5.5) { vec2 g = vec2(atan(vRest.x, vRest.z) * 6.0, vRest.y * 22.0); g.x += mod(floor(g.y), 2.0) * 0.5; vec2 c = abs(fract(g) - 0.5); float l = smoothstep(0.42, 0.49, max(c.x, c.y)); base *= 1.0 - 0.35 * l; gLight += uGlowCol * l * (0.10 + 1.6 * pow(max(sin(vRest.y * 5.0 - uTime * 2.2), 0.0), 12.0)); }
  }
  if (reg == 4) {
    float k = 1.0; vec3 c = uGlowCol; if (uLights > 0.5 && uLights < 1.5) k = 0.45 + 0.75 * (0.5 + 0.5 * sin(uTime * 1.7)); else if (uLights > 1.5 && uLights < 2.5) k = 0.30 + 1.3 * pow(0.5 + 0.5 * sin(vRest.y * 9.0 - uTime * 5.0), 4.0); else if (uLights > 2.5 && uLights < 3.5) { float b = fract(uTime * 1.1); k = 0.40 + exp(-b * 9.0) + 0.7 * exp(-abs(b - 0.24) * 16.0); } else if (uLights > 3.5) c = hue(vRest.y * 0.7 - uTime * 0.18) * 0.9 + 0.1;
    gLight = c * k * uGlowK; base = c * 0.4;
  }
  if (reg == 5) {
    vec2 a = (vPUv - 0.5) * vec2(2.1, -2.1) * uFace.xy; float l = eye(a - vec2(-uEyeAt.x, uEyeAt.y), -1.0), r = eye(a - vec2(uEyeAt.x, uEyeAt.y), 1.0), e = max(l, r); if (uEyeStyle > 3.5 && uEyeStyle < 4.5) e = eye(a - vec2(uEyeAt.x, uEyeAt.y), 1.0);
    if (uMouth.w > 0.01) e = max(e, mouth(a) * uMouth.w);
    float scan = 0.88 + 0.12 * sin(a.y * 9.0); gLight = uEyeCol * e * scan * uGlowK * 1.25 + vec3(1.0) * smoothstep(0.85, 1.0, e) * 0.35 * uGlowK;
    if (uHud > 0.5) { vec2 g = abs(fract(a / 6.0) - 0.5); float ln = smoothstep(0.47, 0.5, max(g.x, g.y)); float sweep = exp(-abs(a.y - 30.0 + mod(uTime * 14.0, 60.0)) * 0.5); gLight += uEyeCol * (ln * 0.07 + sweep * 0.12) * (1.0 - e); }
  }
  diffuseColor.rgb = base; float aoR = mix(1.0, vWear.r, 0.85); diffuseColor.rgb *= mix(1.0, aoR, 0.5);`;

export class Robot {
  constructor(scene) {
    this.group = new THREE.Group(); // stands on the ground, turned to where the robot faces
    scene.add(this.group);
    const v3 = () => new THREE.Color(1, 1, 1), v4 = () => new THREE.Vector4();
    this.u = { uPaint: { value: REGIONS.map(v3) }, uSurf: { value: REGIONS.map(v4) }, uGlowCol: { value: v3() }, uEyeCol: { value: v3() }, uFinish: { value: 0 }, uLights: { value: 0 }, uGlowK: { value: 2.4 }, uEyeStyle: { value: 0 }, uHud: { value: 0 }, uFace: { value: new THREE.Vector4(59, 25, 0, 0) }, uEyeAt: { value: new THREE.Vector4(23, -3, 1, 0) }, uEyeA: { value: new THREE.Vector4(1, 0, 0, 1) }, uEyeB: { value: new THREE.Vector4(0, 0, 0, 0) }, uMouth: { value: new THREE.Vector4(5, 0, 0, 0) }, tDecal: { value: null } };
    this.look = { ...DEFAULT_LOOK };
    this.cache = {};
  }

  // The skeleton: all bones without rotation at rest, taken from the first model file
  _bones(skinned) {
    if (this.bones) return;
    const src = skinned.skeleton.bones, at = {}, v = new THREE.Vector3();
    this.bones = {};
    this.rest = {};
    this.order = src.map((b) => b.name);
    for (const b of src) { at[b.name] = b.getWorldPosition(new THREE.Vector3()); const n = (this.bones[b.name] = new THREE.Bone()); n.name = b.name; n.rotation.order = 'YXZ'; }
    for (const b of src) {
      const n = this.bones[b.name], up = b.parent?.isBone ? b.parent.name : null;
      if (up) { this.bones[up].add(n); n.position.copy(v.copy(at[b.name]).sub(at[up])); } else { n.position.copy(at[b.name]); this.hips = n; }
      this.rest[b.name] = n.position.clone();
    }
    this.at = at;
    this.group.add(this.hips);
    this.group.updateMatrixWorld(true);
    const inverse = this.order.map((n) => new THREE.Matrix4().makeTranslation(-at[n].x, -at[n].y, -at[n].z));
    this.skeleton = new THREE.Skeleton(this.order.map((n) => this.bones[n]), inverse);
  }
  // A part's corners as plain numbers, with bones counted the way this skeleton does
  _part(name, light) {
    const key = `${name}${light ? '_l' : ''}`;
    if (this.cache[key]) return this.cache[key];
    const file = [light ? 'robot_light' : 'robot', light ? 'parts_light' : 'parts', 'robot_light', 'robot', 'parts_light', 'parts'].map(model).find((m) => m?.getObjectByName(name));
    if (!file) return null;
    file.updateMatrixWorld(true);
    const node = file.getObjectByName(name), out = [], v = new THREE.Vector3();
    node.traverse((o) => {
      if (!o.isSkinnedMesh) return;
      this._bones(o);
      const g = o.geometry, A = g.attributes, n = A.position.count, map = o.skeleton.bones.map((b) => this.order.indexOf(b.name)), region = REGIONS.indexOf(o.material.name.replace(/\.\d+$/, ''));
      const p = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2), wear = new Float32Array(n * 2), si = new Uint8Array(n * 4), sw = new Float32Array(n * 4);
      for (let i = 0; i < n; i++) {
        o.getVertexPosition(i, v).toArray(p, i * 3);
        v.set(A.normal.getX(i), A.normal.getY(i), A.normal.getZ(i)).normalize().toArray(nor, i * 3);
        if (A.uv) { uv[i * 2] = A.uv.getX(i); uv[i * 2 + 1] = A.uv.getY(i); }
        wear[i * 2] = A.color ? A.color.getX(i) : 1;
        wear[i * 2 + 1] = A.color ? A.color.getY(i) : 0;
        for (let k = 0; k < 4; k++) { si[i * 4 + k] = map[A.skinIndex.getComponent(i, k)] ?? 0; sw[i * 4 + k] = A.skinWeight.getComponent(i, k); }
      }
      out.push({ region: Math.max(0, region), n, p, nor, uv, wear, si, sw, index: g.index.array });
    });
    return (this.cache[key] = out);
  }
  // look: item ids by slot. detail: 'full' or 'light'. Returns false when a part's file hasn't arrived yet.
  build(look, detail = this.detail || 'full') {
    const names = PART_SLOTS.map((s) => partName(s, look[s])).filter(Boolean), key = `${detail}|${names.join()}`;
    this.paint(look);
    if (key === this.key) return true;
    const parts = names.map((n) => this._part(n, detail === 'light'));
    if (parts.some((p) => !p)) return false;
    this.key = key;
    this.detail = detail;
    const all = parts.flat(), n = all.reduce((s, a) => s + a.n, 0), m = all.reduce((s, a) => s + a.index.length, 0), g = new THREE.BufferGeometry();
    const put = (Type, size, get) => { const out = new Type(n * size); let at = 0; for (const a of all) { const src = get(a); if (typeof src === 'number') out.fill(src, at, at + a.n * size); else out.set(src, at); at += a.n * size; } return new THREE.BufferAttribute(out, size); };
    g.setAttribute('position', put(Float32Array, 3, (a) => a.p));
    g.setAttribute('normal', put(Float32Array, 3, (a) => a.nor));
    g.setAttribute('aUv', put(Float32Array, 2, (a) => a.uv));
    g.setAttribute('aWear', put(Float32Array, 2, (a) => a.wear));
    g.setAttribute('aRegion', put(Float32Array, 1, (a) => a.region));
    g.setAttribute('skinIndex', put(Uint8Array, 4, (a) => a.si));
    g.setAttribute('skinWeight', put(Float32Array, 4, (a) => a.sw));
    const idx = new Uint32Array(m);
    let at = 0, first = 0;
    for (const a of all) { for (let i = 0; i < a.index.length; i++) idx[at + i] = a.index[i] + first; at += a.index.length; first += a.n; }
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    this.triangles = m / 3;
    if (this.mesh) { this.mesh.geometry.dispose(); this.mesh.geometry = g; } else {
      this.mesh = new THREE.SkinnedMesh(g, this._material());
      this.mesh.castShadow = this.mesh.receiveShadow = true;
      this.mesh.frustumCulled = false;
      this.group.add(this.mesh);
      this.mesh.bind(this.skeleton, new THREE.Matrix4());
    }
    return true;
  }
  _material() {
    this.u.tDecal.value = texture('decals');
    const m = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.4, metalness: 0.3, clearcoat: 1, clearcoatRoughness: 0.12 });
    shade(m, {
      uniforms: this.u, id: 'robot', still: true, capped: false, dry: false,
      vpars: 'attribute vec2 aUv, aWear; attribute float aRegion; varying float vRegion; varying vec2 vPUv; varying vec3 vRest; varying vec4 vWear;',
      vmain: 'vRegion = aRegion; vPUv = aUv; vRest = position; vWear = vec4(aWear, 0.0, 0.0);',
      pars: PARS, color: COLOR,
      normal: 'roughnessFactor = gRoughR; metalnessFactor = gMetal;',
      light: '{ float ao = mix(1.0, vWear.r, 0.75); outgoingLight *= ao; outgoingLight += gLight; float rim = pow(1.0 - max(dot(normalize(vViewPosition), normal), 0.0), 3.5); outgoingLight += rim * gBody * uSkyRim * 0.35 * ao; }',
    });
    m.shadowSide = THREE.BackSide;
    const before = m.onBeforeCompile;
    m.onBeforeCompile = (s) => {
      before(s);
      s.uniforms.uSkyRim = G.uSkyCol;
      s.fragmentShader = swap(swap(s.fragmentShader, '#include <lights_physical_fragment>', THREE.ShaderChunk.lights_physical_fragment.replace('material.clearcoat = clearcoat;', 'material.clearcoat = clearcoat * gCoat;')), 'uniform sampler2D tDecal;', 'uniform sampler2D tDecal; uniform vec3 uSkyRim;');
    };
    return m;
  }
  // Colors, finish and face. Cheap: only numbers for the shader.
  paint(look) {
    this.look = { ...look };
    const u = this.u, color = (slot) => itemOf(slot, look[slot])?.color || '#ffffff', P = u.uPaint.value, S = u.uSurf.value, [r, m, c] = SURFACE[look.finish] || SURFACE.standard, visor = VISOR[look.visor] || VISOR.black;
    P[0].set(color('shell')); P[1].set(color('trim')); P[2].set(color('accent')); P[3].set('#23272d'); P[4].set('#ffffff'); P[5].set(visor[0]); P[6].copy(P[0]); P[7].set('#14161a');
    if (look.finish === 'chrome') for (const i of [0, 1, 2, 6]) P[i].lerp(new THREE.Color('#3a4048'), 0.55);
    S[0].set(r, m, c, 0); S[1].set(r * 0.95, Math.max(m, 0.35), c, 0); S[2].set(Math.min(r, 0.34), Math.max(m, 0.55), c, 0); S[3].set(0.36, 0.85, 0, 0); S[4].set(0.4, 0, 0, 0); S[5].set(visor[1], visor[2], 1, 0); S[6].set(r, m, c, 0); S[7].set(0.72, 0, 0, 0);
    u.uGlowCol.value.set(color('glow')); u.uEyeCol.value.set(color('eyeColor'));
    u.uFinish.value = FINISH[look.finish] || 0; u.uLights.value = LIGHTS[look.lights] || 0; u.uEyeStyle.value = EYES[look.eyes] || 0; u.uHud.value = look.visor === 'hud' ? 1 : 0;
    const f = FACES[look.head] || FACES.scout, e = EYE_AT[look.head] || EYE_AT.scout;
    u.uFace.value.set(f[0], f[1], 0, 0);
    u.uEyeAt.value.set(e[0], e[1], e[2], 0);
  }
  setSimple(simple) { if (this.mesh) { this.mesh.material.clearcoat = simple ? 0 : 1; this.mesh.material.needsUpdate = true; } }
}
