/*
 * Loads the three Blender-made GLB files and prepares their materials.
 *   penguin_v2.glb   Pebble: skinned mesh, rig, 11 clips, skin accessories (compressed)
 *   ice.glb          Ice_<Type> blocks, Shard_0..4, Crack_1..3, IceHammer
 *   environment.glb  icebergs, floes, glacier wall, igloo camp
 *   extras.glb       score power-ups (PU_*) and hazards (HZ_*)
 */
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";

const FILES = {
  penguin: "assets/models/penguin_v2.glb",
  ice: "assets/models/ice.glb",
  environment: "assets/models/environment.glb",
  extras: "assets/models/extras.glb",
};

export async function loadAssets(onProgress) {
  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder); // the penguin is compressed
  const progress = { penguin: 0, ice: 0, environment: 0, extras: 0 };
  const report = () => {
    const vals = Object.values(progress);
    onProgress?.(vals.reduce((a, b) => a + b, 0) / vals.length);
  };
  const load = (name) =>
    new Promise((resolve, reject) => {
      loader.load(
        FILES[name],
        (gltf) => {
          progress[name] = 1;
          report();
          resolve(gltf);
        },
        (e) => {
          if (e.lengthComputable) {
            progress[name] = e.loaded / e.total;
            report();
          }
        },
        (err) => reject(new Error(`Couldn't load ${FILES[name]}: ${err?.message || err}`)),
      );
    });
  const [penguin, ice, environment, extras] = await Promise.all([load("penguin"), load("ice"), load("environment"), load("extras")]);
  return { penguin, ice, environment, extras };
}

// Ice gets a clear-coat for crisp reflections of the sky when quality allows.
export function upgradeIceMaterial(mat, physical) {
  if (!mat || !mat.isMeshStandardMaterial) return mat;
  const name = mat.name || "";
  let out = mat;
  const isIce = /^BI_(Ice|IceCracked|IceDeep|IceSlick|IceClear|Slush|Water)/.test(name);
  if (physical && isIce) {
    out = new THREE.MeshPhysicalMaterial();
    THREE.MeshStandardMaterial.prototype.copy.call(out, mat);
    out.defines = { STANDARD: "", PHYSICAL: "" }; // copy() above resets these
    out.clearcoat = 1;
    out.clearcoatRoughness = name === "BI_Slush" ? 0.35 : 0.06;
    out.name = name;
  }
  if (isIce) {
    out.envMapIntensity = 1.35;
    out.roughness = Math.max(0.04, out.roughness);
  }
  if (name === "BI_IceClear") {
    out.transparent = true;
    out.opacity = 0.5;
    out.depthWrite = true;
  }
  if (name === "BI_Water") out.envMapIntensity = 1.6;
  return out;
}

/*
 * Feather tinting for skins: the body texture is navy with a cream belly, so the shader
 * splits it by brightness and multiplies each part by its own tint.
 */
export function makeTintable(mat) {
  mat.userData.tintBack = { value: new THREE.Color(1, 1, 1) };
  mat.userData.tintBelly = { value: new THREE.Color(1, 1, 1) };
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTintBack = mat.userData.tintBack;
    shader.uniforms.uTintBelly = mat.userData.tintBelly;
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform vec3 uTintBack;\nuniform vec3 uTintBelly;")
      .replace(
        "#include <map_fragment>",
        `#include <map_fragment>
        float bellyMask = smoothstep(0.12, 0.45, dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114)));
        diffuseColor.rgb *= mix(uTintBack, uTintBelly, bellyMask);`,
      );
  };
  mat.customProgramCacheKey = () => "pg-tint";
  return mat;
}

export function findNode(root, name) {
  let found = null;
  root.traverse((o) => {
    if (!found && o.name === name) found = o;
  });
  return found;
}

// A clean copy of a node from a GLB, moved to the origin.
export function template(root, name) {
  const node = findNode(root, name);
  if (!node) throw new Error(`Model piece "${name}" is missing from the GLB`);
  const t = node.clone(true);
  t.position.set(0, 0, 0);
  t.rotation.set(0, 0, 0);
  t.scale.set(1, 1, 1);
  return t;
}

export function forEachMesh(root, fn) {
  root.traverse((o) => {
    if (o.isMesh) fn(o);
  });
}
