/*
 * Rendering: the main full-screen 3D view (battlefield or menu backdrop) plus an
 * overlay canvas for the small 3D previews (unit cards, collection, army builder).
 * The overlay sits above the UI panels, so each preview is drawn exactly over its
 * placeholder element and clipped to the scrolling list that contains it.
 */
import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { Settings } from "./settings.js";

export class Renderer {
  constructor(canvas) {
    const q = Settings.quality();
    this.canvas = canvas;
    this.r = new THREE.WebGLRenderer({ canvas, antialias: q.antialias, powerPreference: "high-performance", alpha: false });
    this.r.outputColorSpace = THREE.SRGBColorSpace;
    this.r.toneMapping = THREE.ACESFilmicToneMapping;
    this.r.toneMappingExposure = 1.0;
    this.r.shadowMap.type = THREE.PCFSoftShadowMap;
    this.scene = null;
    this.camera = null;
    this.composer = null;
    this.bloom = null;
    this.views = new Set();
    this.viewCanvas = null;
    this.vr = null;
    this.frame = 0;
    const pm = new THREE.PMREMGenerator(this.r);
    this.envMap = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    pm.dispose();
    this.applyQuality();
    this.resize();
    window.addEventListener("resize", () => this.resize());
    window.addEventListener("orientationchange", () => setTimeout(() => this.resize(), 200));
  }

  applyQuality() {
    const q = Settings.quality();
    this.q = q;
    const dpr = Math.min(window.devicePixelRatio || 1, q.pixelRatio);
    this.r.setPixelRatio(dpr);
    this.r.shadowMap.enabled = q.shadows && Settings.get().shadows !== false;
    this.r.shadowMap.needsUpdate = true;
    if (this.vr) this.vr.setPixelRatio(Math.min(window.devicePixelRatio || 1, Math.max(1, q.pixelRatio)));
    this.buildComposer();
    if (this.scene) this.scene.traverse((o) => { if (o.material) o.material.needsUpdate = true; });
    this.resize();
  }

  buildComposer() {
    if (this.composer) { this.composer.dispose(); this.composer = null; }
    if (!this.q.bloom || !this.scene || !this.camera || Settings.get().effects === false) return;
    const size = this.r.getSize(new THREE.Vector2());
    this.composer = new EffectComposer(this.r);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    // a scene can tune its own glow: scene.userData.bloom = { strength, radius, threshold }
    const b = { strength: 0.55, radius: 0.45, threshold: 0.82, ...(this.scene.userData.bloom || {}) };
    this.bloom = new UnrealBloomPass(new THREE.Vector2(size.x, size.y), b.strength, b.radius, b.threshold);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());
  }

  setScene(scene, camera) {
    this.scene = scene;
    this.camera = camera;
    if (scene && !scene.environment && this.q.envMap) scene.environment = this.envMap;
    // a scene can dim the reflection environment (scene.userData.envIntensity) and set its exposure
    if (scene && scene.userData.envIntensity !== undefined) scene.environmentIntensity = scene.userData.envIntensity;
    this.r.toneMappingExposure = (scene && scene.userData.exposure) || 1.05;
    this.buildComposer();
    this.resize();
  }

  resize() {
    const w = window.innerWidth, h = window.innerHeight;
    this.r.setSize(w, h, false);
    if (this.camera) {
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
    }
    if (this.composer) this.composer.setSize(w, h);
    if (this.vr) this.vr.setSize(w, h, false);
  }

  // ------------------------------------------------------------------ preview views
  ensureViewCanvas() {
    if (this.vr) return;
    const c = document.createElement("canvas");
    c.id = "view-canvas";
    Object.assign(c.style, { position: "fixed", inset: "0", width: "100%", height: "100%", pointerEvents: "none", zIndex: "45" });
    document.body.appendChild(c);
    this.viewCanvas = c;
    this.vr = new THREE.WebGLRenderer({ canvas: c, antialias: true, alpha: true, powerPreference: "high-performance" });
    this.vr.outputColorSpace = THREE.SRGBColorSpace;
    this.vr.toneMapping = THREE.ACESFilmicToneMapping;
    this.vr.toneMappingExposure = 1.1;
    this.vr.setClearColor(0x000000, 0);
    this.vr.setPixelRatio(Math.min(window.devicePixelRatio || 1, Math.max(1, this.q.pixelRatio)));
    this.vr.setSize(window.innerWidth, window.innerHeight, false);
    this.vr.setScissorTest(true);
  }

  /** Environment map for preview scenes (textures can't be shared between WebGL contexts). */
  previewEnv() {
    this.ensureViewCanvas();
    if (!this.viewEnv) {
      const pm = new THREE.PMREMGenerator(this.vr);
      this.viewEnv = pm.fromScene(new RoomEnvironment(), 0.04).texture;
      pm.dispose();
    }
    return this.viewEnv;
  }

  /** view: { el, scene, camera, clipEl?, update?(dt) } */
  addView(view) {
    this.ensureViewCanvas();
    this.views.add(view);
    return () => this.views.delete(view);
  }

  removeView(view) {
    this.views.delete(view);
  }

  clearViews(filter = null) {
    for (const v of [...this.views]) if (!filter || filter(v)) this.views.delete(v);
  }

  renderViews(dt) {
    if (!this.vr) return;
    const W = window.innerWidth, H = window.innerHeight;
    this.vr.setScissor(0, 0, W, H);
    this.vr.setViewport(0, 0, W, H);
    this.vr.clear();
    if (!this.views.size) return;
    const modal = document.getElementById("modal");
    const modalOpen = modal && !modal.hidden;
    for (const v of this.views) {
      if (!v.el.isConnected) { this.views.delete(v); continue; }
      if (modalOpen && !v.el.closest("#modal")) continue;
      let r = v.el.getBoundingClientRect();
      if (r.width < 4 || r.height < 4 || r.bottom < 0 || r.top > H || r.right < 0 || r.left > W) continue;
      if (v.el.offsetParent === null) continue;
      let x0 = r.left, y0 = r.top, x1 = r.right, y1 = r.bottom;
      const clip = v.clipEl || v.el.closest(".preview-clip");
      if (clip && clip !== v.el) {
        const c = clip.getBoundingClientRect();
        x0 = Math.max(x0, c.left); y0 = Math.max(y0, c.top); x1 = Math.min(x1, c.right); y1 = Math.min(y1, c.bottom);
        if (x1 - x0 < 2 || y1 - y0 < 2) continue;
      }
      if (v.update) v.update(dt);
      v.camera.aspect = r.width / r.height;
      v.camera.updateProjectionMatrix();
      this.vr.setViewport(r.left, H - r.bottom, r.width, r.height);
      this.vr.setScissor(x0, H - y1, x1 - x0, y1 - y0);
      this.vr.render(v.scene, v.camera);
    }
  }

  render(dt) {
    this.frame++;
    if (this.scene && this.camera) {
      if (this.composer) this.composer.render(dt);
      else this.r.render(this.scene, this.camera);
    }
    // previews: every frame on desktop, every other frame on low quality
    if (this.q.particles >= 0.7 || this.frame % 2 === 0) this.renderViews(dt);
  }
}
