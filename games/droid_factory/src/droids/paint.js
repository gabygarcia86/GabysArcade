/*
 * Paint: the materials of one droid. Every Blender part uses the same named slots
 * (DF_Primary, DF_Secondary, ...). Each droid gets one PaintSet, and every part's
 * slot is replaced with the matching material here, so recoloring is instant.
 *
 * Patterns (stripes, hex, camo, ...) are drawn in the shader in object space with
 * triplanar projection, so they wrap cleanly around every part without UV seams.
 */
import * as THREE from "three";
import { ITEMS, DEFAULT_PAINT } from "../data/catalog.js";

const PATTERN_IDS = {
  pattern_none: 0, pattern_stripes: 1, pattern_hazard: 2, pattern_hex: 3, pattern_camo: 4,
  pattern_digital: 5, pattern_carbon: 6, pattern_circuit: 7,
};

const PATTERN_GLSL = /* glsl */ `
uniform int uPattern;
uniform vec3 uPatternColor;
uniform float uWeather;
uniform float uPatternScale;
varying vec3 vObjPos;
varying vec3 vObjNormal;
float dfHash(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
float dfNoise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
  return mix(mix(dfHash(i),dfHash(i+vec2(1,0)),f.x), mix(dfHash(i+vec2(0,1)),dfHash(i+vec2(1,1)),f.x), f.y); }
float dfFbm(vec2 p){ float a=0.5, s=0.0; for(int k=0;k<4;k++){ s+=a*dfNoise(p); p*=2.03; a*=0.5; } return s; }
float dfHex(vec2 p){ p *= 9.0; vec2 r = vec2(1.0, 1.7320508); vec2 h = r*0.5;
  vec2 a = mod(p, r)-h; vec2 b = mod(p-h, r)-h; vec2 g = dot(a,a)<dot(b,b) ? a : b;
  float d = max(abs(g.x)*0.866+abs(g.y)*0.5, abs(g.y)); return smoothstep(0.40, 0.46, d); }
float dfPattern2(vec2 p, int kind){
  if (kind==1) { return 0.0; }
  if (kind==2) { return step(0.5, fract((p.x+p.y)*4.0)); }
  if (kind==3) { return dfHex(p); }
  if (kind==4) { float n = dfFbm(p*3.2); return smoothstep(0.48, 0.52, n); }
  if (kind==5) { vec2 q = floor(p*14.0); float n = dfHash(q) + 0.5*dfHash(floor(p*7.0)); return step(1.05, n); }
  if (kind==6) { vec2 q = p*40.0; float c = mod(floor(q.x)+floor(q.y), 2.0); float w = abs(sin((c>0.5? q.x : q.y)*3.14159)); return 0.55*w; }
  if (kind==7) { vec2 q = p*10.0; vec2 c = floor(q); vec2 f = fract(q); float r = dfHash(c);
    float l = r<0.5 ? smoothstep(0.06,0.0,abs(f.y-0.5)) : smoothstep(0.06,0.0,abs(f.x-0.5));
    float dotm = smoothstep(0.14,0.08,length(f-vec2(0.5))); return max(l*step(0.3, r), dotm*step(0.75,r)); }
  return 0.0;
}
float dfPatternMask(){
  if (uPattern==0) return 0.0;
  vec3 p = vObjPos * uPatternScale;
  if (uPattern==1) { float c = 1.0 - smoothstep(0.035, 0.045, abs(vObjPos.x));
    float s = 1.0 - smoothstep(0.008, 0.014, abs(abs(vObjPos.x)-0.075)); return max(c, s); }
  vec3 w = pow(abs(normalize(vObjNormal)), vec3(4.0)); w /= (w.x+w.y+w.z+1e-5);
  return dfPattern2(p.yz, uPattern)*w.x + dfPattern2(p.xz, uPattern)*w.y + dfPattern2(p.xy, uPattern)*w.z;
}
`;

function patchShader(mat) {
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uPattern = mat.userData.uPattern;
    shader.uniforms.uPatternColor = mat.userData.uPatternColor;
    shader.uniforms.uWeather = mat.userData.uWeather;
    shader.uniforms.uPatternScale = mat.userData.uPatternScale;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vObjPos;\nvarying vec3 vObjNormal;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvObjPos = position;\nvObjNormal = normal;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\n" + PATTERN_GLSL)
      .replace("#include <color_fragment>", `#include <color_fragment>
        float pm = dfPatternMask();
        diffuseColor.rgb = mix(diffuseColor.rgb, uPatternColor, clamp(pm, 0.0, 1.0));
        if (uWeather > 0.0) {
          vec3 w3 = pow(abs(normalize(vObjNormal)), vec3(3.0)); w3 /= (w3.x+w3.y+w3.z+1e-5);
          float g = dfFbm(vObjPos.yz*7.0)*w3.x + dfFbm(vObjPos.xz*7.0)*w3.y + dfFbm(vObjPos.xy*7.0)*w3.z;
          float grime = smoothstep(0.35, 0.75, g);
          diffuseColor.rgb *= mix(1.0, 0.55, grime*uWeather);
          float chips = smoothstep(0.78, 0.82, dfFbm(vObjPos.xy*22.0 + vObjPos.zx*13.0));
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.62,0.64,0.66), chips*uWeather*0.8);
        }`)
      .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>
        if (uWeather > 0.0) { roughnessFactor = clamp(roughnessFactor + 0.25*uWeather*dfFbm(vObjPos.xz*9.0), 0.0, 1.0); }`);
  };
  mat.customProgramCacheKey = () => "dfpaint";
}

function paintMaterial() {
  const m = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.5, metalness: 0.1 });
  m.userData.uPattern = { value: 0 };
  m.userData.uPatternColor = { value: new THREE.Color(0x222222) };
  m.userData.uWeather = { value: 0 };
  m.userData.uPatternScale = { value: 3.0 };
  patchShader(m);
  return m;
}

const PRIMARY_CHANNEL = { body: "body", dome: "dome", mobility: "legs", weapon: "weapon", armor: "armor", accessory: "body" };

export class PaintSet {
  constructor(paint = DEFAULT_PAINT) {
    this.primary = {};
    for (const ch of ["body", "dome", "legs", "weapon", "armor"]) this.primary[ch] = paintMaterial();
    this.secondary = paintMaterial();
    this.accent = new THREE.MeshPhysicalMaterial({ roughness: 0.4, metalness: 0.2 });
    this.panel = new THREE.MeshPhysicalMaterial({ roughness: 0.45, metalness: 0.2 });
    this.metal = new THREE.MeshStandardMaterial({ roughness: 0.3, metalness: 1.0 });
    this.dark = new THREE.MeshStandardMaterial({ color: 0x15181d, roughness: 0.62, metalness: 0.35 });
    this.glow = new THREE.MeshStandardMaterial({ color: 0x0a0a0a, emissive: 0x3ee8ff, emissiveIntensity: 3.2, roughness: 0.4 });
    this.lens = new THREE.MeshPhysicalMaterial({ color: 0x05070b, roughness: 0.05, metalness: 0.3, clearcoat: 1, clearcoatRoughness: 0.05 });
    this.flash = 0;
    this.apply(paint);
  }

  apply(paint) {
    const p = paint || DEFAULT_PAINT;
    const c = { ...DEFAULT_PAINT.colors, ...(p.colors || {}) };
    const fin = ITEMS[p.finish] || ITEMS.finish_matte;
    const pat = PATTERN_IDS[p.pattern] || 0;
    const sec = new THREE.Color(c.secondary);
    for (const [ch, m] of Object.entries(this.primary)) {
      m.color.set(c[ch]);
      m.roughness = fin.rough;
      m.metalness = fin.metal;
      m.clearcoat = fin.clearcoat || 0;
      m.clearcoatRoughness = 0.1;
      m.iridescence = fin.iridescence || 0;
      m.userData.uWeather.value = fin.weathered ? 1 : 0;
      m.userData.uPattern.value = pat;
      const pc = pat === 6 ? new THREE.Color(c[ch]).multiplyScalar(0.35) : pat === 7 ? new THREE.Color(c.light) : sec.clone();
      if (pat === 4 || pat === 5) pc.lerp(new THREE.Color(c[ch]), 0.25);
      m.userData.uPatternColor.value.copy(pc);
    }
    this.secondary.color.set(c.secondary);
    this.secondary.roughness = Math.min(0.85, fin.rough + 0.1);
    this.secondary.metalness = Math.min(1, fin.metal * 0.6 + 0.15);
    this.secondary.userData.uWeather.value = fin.weathered ? 0.7 : 0;
    this.accent.color.set(c.accent);
    this.accent.roughness = fin.rough * 0.9;
    this.accent.metalness = fin.metal * 0.6;
    this.panel.color.set(c.panel);
    this.panel.roughness = fin.rough;
    this.panel.metalness = fin.metal * 0.7;
    this.metal.color.set(c.metal);
    this.glow.emissive.set(c.light);
    this.glowBase = 3.2;
  }

  materialFor(category, slotName) {
    switch (slotName) {
      case "DF_Primary": return this.primary[PRIMARY_CHANNEL[category] || "body"];
      case "DF_Secondary": return this.secondary;
      case "DF_Accent": return this.accent;
      case "DF_Panel": return this.panel;
      case "DF_Metal": return this.metal;
      case "DF_Dark": return this.dark;
      case "DF_Glow": return this.glow;
      case "DF_Lens": return this.lens;
      default: return null;
    }
  }

  /** Brief white-hot flash when hit; and glow pulsing for idle life. */
  update(dt, time) {
    if (this.flash > 0) this.flash = Math.max(0, this.flash - dt * 5);
    const pulse = 0.85 + 0.15 * Math.sin(time * 2.4);
    this.glow.emissiveIntensity = this.glowBase * pulse + this.flash * 6;
    for (const m of Object.values(this.primary)) m.emissive.setScalar(this.flash * 0.6);
  }

  dispose() {
    for (const m of [...Object.values(this.primary), this.secondary, this.accent, this.panel, this.metal, this.dark, this.glow, this.lens]) m.dispose();
  }
}
