/*
 * The parts of three.js the game uses, bundled into vendor/three/three.min.js. To update three.js:
 *   npm install --no-save three esbuild
 *   npx esbuild tools/three-entry.js --bundle --minify --format=esm --outfile=vendor/three/three.min.js
 * Then run the graphics test: the soft shadows replace a piece of three.js, and the console says so when it no longer fits.
 */
export * from "three";
export { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
export { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
export { clone as cloneSkinned } from "three/addons/utils/SkeletonUtils.js";
export { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
export { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
export { RenderPass } from "three/addons/postprocessing/RenderPass.js";
export { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";
export { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
export { GTAOPass } from "three/addons/postprocessing/GTAOPass.js";
export { FullScreenQuad, Pass } from "three/addons/postprocessing/Pass.js";
export { Reflector } from "three/addons/objects/Reflector.js";
