// Post-processing chain: render -> bloom -> tone mapping/output -> colour grade + vignette.
// When post-processing is switched off the renderer draws straight to the screen.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

const GradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTint: { value: new THREE.Vector3(1, 1, 1) },
    uSat: { value: 1 },
    uContrast: { value: 1 },
    uVignette: { value: 0.35 },
    uFlash: { value: 0 },
    uDesat: { value: 0 },
  },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform vec3 uTint; uniform float uSat, uContrast, uVignette, uFlash, uDesat;
    varying vec2 vUv;
    void main(){
      vec4 c = texture2D(tDiffuse, vUv);
      vec3 col = c.rgb * uTint;
      float l = dot(col, vec3(0.299, 0.587, 0.114));
      col = mix(vec3(l), col, uSat * (1.0 - uDesat));
      col = (col - 0.5) * uContrast + 0.5;
      vec2 d = vUv - 0.5;
      col *= 1.0 - uVignette * smoothstep(0.25, 0.85, length(d * vec2(1.15, 1.0)));
      col += vec3(0.85, 0.9, 1.0) * uFlash;
      gl_FragColor = vec4(clamp(col, 0.0, 1.0), c.a);
    }`,
};

export class PostFX {
  constructor(renderer, scene, camera) {
    this.renderer = renderer;
    this.scene = scene;
    this.camera = camera;
    this.enabled = true;
    this.samples = 0;
    this._build();
  }

  _build() {
    const size = this.renderer.getDrawingBufferSize(new THREE.Vector2());
    const rt = new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType, samples: this.samples });
    this.composer = new EffectComposer(this.renderer, rt);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(size.x / 2, size.y / 2), 0.8, 0.5, 0.85);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());
    this.grade = new ShaderPass(GradeShader);
    this.composer.addPass(this.grade);
  }

  setQuality(q) {
    const samples = q === 'high' ? 4 : 0;
    if (samples !== this.samples) {
      this.samples = samples;
      this.composer.dispose();
      this._build();
      this.setGrade(this.gradeCfg || {});
      this.setBloom(this.bloomCfg || {});
    }
    this.bloom.enabled = q !== 'low';
  }

  setEnabled(on) { this.enabled = on; }
  setSize(w, h) {
    this.composer.setPixelRatio(this.renderer.getPixelRatio());
    this.composer.setSize(w, h);
  }
  setGrade(g) {
    this.gradeCfg = g;
    const u = this.grade.uniforms;
    u.uTint.value.set(...(g.tint || [1, 1, 1]));
    u.uSat.value = g.saturation ?? 1;
    u.uContrast.value = g.contrast ?? 1;
    u.uVignette.value = g.vignette ?? 0.35;
  }
  setBloom(b) {
    this.bloomCfg = b;
    this.bloom.strength = b.strength ?? 0.7;
    this.bloom.threshold = b.threshold ?? 0.85;
    this.bloom.radius = b.radius ?? 0.5;
  }
  set flash(v) { this.grade.uniforms.uFlash.value = v; }
  set desat(v) { this.grade.uniforms.uDesat.value = v; }

  render() {
    if (this.enabled) this.composer.render();
    else this.renderer.render(this.scene, this.camera);
  }
}
