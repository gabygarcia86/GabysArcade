/*
 * One shared material draws almost everything. Color comes from the vertices, and a second
 * vertex attribute says what each vertex is made of, so a whole room of props needs very
 * few draw calls.
 *
 *   color   vertex color with baked ambient occlusion
 *   aSurf   roughness, metalness, glow, texture (0 none, .5 wood, 1 fabric)
 *   aSlot   1 where the instance color applies (a chair's seat, a balloon's skin)
 */
import * as THREE from "three";

const loader = new THREE.TextureLoader();
const base = new URL("../../assets/textures/", import.meta.url);

export function texture(name, srgb = false) {
  const t = loader.load(new URL(`${name}.webp`, base).href);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Surface -> [roughness, metalness, glow, texture] */
export const SURFACES = {
  wood: [0.5, 0, 0, 0.5], plastic: [0.42, 0, 0, 0], gloss: [0.14, 0, 0, 0], metal: [0.34, 0.9, 0, 0],
  fabric: [0.92, 0, 0, 1], paper: [0.85, 0, 0, 0], rubber: [0.7, 0, 0, 0], skin: [0.55, 0, 0, 0], fur: [0.92, 0, 0, 0],
  glass: [0.06, 0, 0, 0], glow: [0.5, 0, 1, 0], cloth: [0.95, 0, 0, 0],
};

const shared = { woodTex: { value: null }, fabricTex: { value: null } };

function patch(material, extra) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.woodTex = shared.woodTex;
    shader.uniforms.fabricTex = shared.fabricTex;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute vec4 aSurf;\nattribute float aSlot;\nvarying vec4 vSurf;\nvarying vec2 vTexUv;")
      .replace("#include <color_vertex>", /* glsl */ `
        vColor = vec4( color.rgb, 1.0 );
        #ifdef USE_INSTANCING_COLOR
          vColor.rgb *= mix( vec3( 1.0 ), instanceColor.rgb, aSlot );
        #endif
        vSurf = aSurf;
        vTexUv = uv;`);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec4 vSurf;\nvarying vec2 vTexUv;\nuniform sampler2D woodTex;\nuniform sampler2D fabricTex;")
      .replace("#include <color_fragment>", /* glsl */ `
        diffuseColor.rgb *= vColor.rgb;
        float woodW = 1.0 - smoothstep( 0.0, 0.3, abs( vSurf.w - 0.5 ) );
        float fabricW = smoothstep( 0.7, 1.0, vSurf.w );
        diffuseColor.rgb *= mix( 1.0, texture2D( woodTex, vTexUv ).g * 1.75, woodW );
        diffuseColor.rgb *= mix( 1.0, texture2D( fabricTex, vTexUv * 4.0 ).g * 1.55, fabricW );`)
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = vSurf.x;")
      .replace("#include <metalnessmap_fragment>", "float metalnessFactor = vSurf.y;")
      .replace("#include <emissivemap_fragment>", "totalEmissiveRadiance += diffuseColor.rgb * vSurf.z * 2.2;");
    extra?.(shader);
  };
  material.customProgramCacheKey = () => `office-${material.name}`;
  return material;
}

export const materials = {};

export function initMaterials() {
  shared.woodTex.value = texture("wood_albedo");
  shared.fabricTex.value = texture("corduroy_albedo");
  materials.solid = patch(new THREE.MeshStandardMaterial({ name: "solid", vertexColors: true }));
  materials.glass = new THREE.MeshStandardMaterial({ name: "glass", color: 0xcfe4ea, transparent: true, opacity: 0.2, roughness: 0.05, metalness: 0, depthWrite: false, envMapIntensity: 2 });
  // ghosts: bright at the edges, see-through in the middle. Clamped: a dot product a hair over 1
  // would make pow() return NaN, and the bloom pass spreads a NaN pixel over the whole screen.
  materials.ghost = patch(new THREE.MeshStandardMaterial({ name: "ghost", vertexColors: true, transparent: true, opacity: 0.8, depthWrite: true }), (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace("#include <opaque_fragment>", /* glsl */ `
      float rim = pow( clamp( 1.0 - abs( dot( normal, normalize( vViewPosition ) ) ), 0.0, 1.0 ), 1.6 );
      outgoingLight = diffuseColor.rgb * ( 0.42 + 1.5 * rim );
      diffuseColor.a *= 0.35 + 0.65 * rim;
      #include <opaque_fragment>`);
  });
  return materials;
}

const basics = new Map();
/** An unlit, glowing color. `power` above 1 makes it bloom. */
export function glow(hex, power = 1) {
  const key = `${hex}/${power}`;
  if (!basics.has(key)) basics.set(key, new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(power) }));
  return basics.get(key);
}
