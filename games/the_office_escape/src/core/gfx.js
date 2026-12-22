/* The renderer, the scene's shared lights, quality presets and post-processing. */
import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { GTAOPass } from "three/addons/postprocessing/GTAOPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { QUALITY } from "../config.js";
import { LightPool } from "./lights.js";
import { Particles } from "./particles.js";

export class Gfx {
  constructor(canvas, level) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: level !== "low", powerPreference: "high-performance", stencil: false });
    const r = this.renderer;
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.shadowMap.type = THREE.PCFShadowMap;
    r.shadowMap.autoUpdate = false;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color("#20242c");
    this.fog = this.scene.fog = new THREE.FogExp2("#20242c", 0.004);
    this.tmp = new THREE.Color();
    const pm = new THREE.PMREMGenerator(r);
    this.envMap = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    pm.dispose();
    this.scene.environment = this.envMap;
    this.camera = new THREE.PerspectiveCamera(70, 1, 0.05, 90);
    this.scene.add(this.camera);
    this.frame = 0;
    this.dynamic = 1; // drops when frames take too long
    this.setLevel(level);
  }
  setLevel(level) {
    this.level = level;
    const q = this.quality = QUALITY[level];
    this.composer?.dispose(); this.composer = null;
    if (this.key) { this.scene.remove(this.key, this.key.target); this.key.dispose(); }
    this.pool?.dispose(this.scene);
    if (this.particles) { this.scene.remove(this.particles.mesh); this.particles.dispose(); }
    this.renderer.shadowMap.enabled = q.shadow > 0;
    // one soft light from above gives everything a shadow
    const key = this.key = new THREE.DirectionalLight("#fff6e8", 1);
    key.castShadow = q.shadow > 0;
    if (q.shadow) {
      key.shadow.mapSize.set(q.shadow, q.shadow);
      const c = key.shadow.camera, R = 11;
      c.left = c.bottom = -R; c.right = c.top = R; c.near = 1; c.far = 26;
      key.shadow.bias = -0.0006; key.shadow.normalBias = 0.025; key.shadow.radius = 3; key.shadow.intensity = 0.75;
    }
    this.scene.add(key, key.target);
    this.pool = new LightPool(this.scene, q.lights);
    this.particles = new Particles(q.particles);
    this.scene.add(this.particles.mesh);
    if (q.bloom || q.ao) this.buildPost(q);
    this.resize();
  }
  buildPost(q) {
    const target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
    this.composer = new EffectComposer(this.renderer, target);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    if (q.ao) {
      const ao = new GTAOPass(this.scene, this.camera, 4, 4);
      ao.updateGtaoMaterial({ radius: 0.35, distanceExponent: 1.4, thickness: 1, scale: 1.1, samples: 12 });
      ao.blendIntensity = 0.8;
      // see-through things (glows, particles, light beams, glass) must not count as solid, or their
      // invisible squares cast shadows. The pass itself only leaves out points and lines.
      const hide = ao._overrideVisibility.bind(ao);
      ao._overrideVisibility = () => {
        hide();
        this.scene.traverseVisible((o) => { if (o.isSprite || (o.isMesh && (Array.isArray(o.material) ? o.material[0] : o.material)?.transparent)) ao._visibilityCache.push(o); });
        for (const o of ao._visibilityCache) o.visible = false; // the pass shows them again itself
      };
      this.composer.addPass(ao);
    }
    if (q.bloom) {
      const bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.2, 0.5, 1.25);
      // Caps how bright one pixel can be before it is spread around. A shiny floor (the banana
      // room's tiles) can reflect a nearby light hundreds of times over on some graphics cards, and
      // without the cap the bloom turns that into a white blob. Neon and lamps stay below it.
      const hp = bloom.materialHighPassFilter;
      hp.fragmentShader = hp.fragmentShader.replace("vec4 texel = texture2D( tDiffuse, vUv );", "vec4 texel = min( texture2D( tDiffuse, vUv ), vec4( 3.0 ) );");
      hp.needsUpdate = true;
      this.composer.addPass(bloom);
    }
    this.composer.addPass(new OutputPass());
  }
  resize() {
    const w = Math.max(1, innerWidth), h = Math.max(1, innerHeight), q = this.quality;
    const ratio = Math.min(devicePixelRatio || 1, q.pixelRatio) * q.scale * this.dynamic;
    this.renderer.setPixelRatio(ratio);
    this.renderer.setSize(w, h, false);
    this.composer?.setPixelRatio(ratio);
    this.composer?.setSize(w, h);
    this.camera.aspect = w / h;
    // keep a wide enough view on tall screens
    this.camera.fov = w > h ? 70 : Math.min(88, 2 * Math.atan(Math.tan((52 * Math.PI) / 360) / Math.max(0.5, w / h)) * (180 / Math.PI));
    this.camera.updateProjectionMatrix();
  }
  render(target) {
    const k = this.key;
    // the shadow area moves in steps, so edges don't shimmer
    const x = Math.round(target.x), z = Math.round(target.z);
    k.target.position.set(x, target.y, z);
    k.position.set(x + 3.2, target.y + 14, z + 4.4);
    if (this.quality.shadow && this.frame++ % this.quality.shadowEvery === 0) this.renderer.shadowMap.needsUpdate = true;
    if (this.composer) this.composer.render(); else this.renderer.render(this.scene, this.camera);
  }
}

export function webglAvailable() {
  try { return !!document.createElement("canvas").getContext("webgl2"); } catch { return false; }
}
