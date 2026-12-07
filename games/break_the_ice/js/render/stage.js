/*
 * Renderer, scene, lights, sky and the quality presets.
 */
import * as THREE from "three";

export const WATER_Y = -0.32;

export const QUALITY = {
  low: { pixelRatio: 1, shadows: 0, snow: 350, water: 80, physical: false, antialias: false },
  medium: { pixelRatio: 1.5, shadows: 1024, snow: 900, water: 128, physical: true, antialias: true },
  high: { pixelRatio: 2, shadows: 2048, snow: 1600, water: 180, physical: true, antialias: true },
};

export function resolveQuality(name) {
  if (QUALITY[name]) return name;
  const coarse = typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches;
  const cores = navigator.hardwareConcurrency || 4;
  if (coarse) return cores >= 6 ? "medium" : "low";
  return "high";
}

const SKY_VERT = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = normalize(position);
  vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  gl_Position = p.xyww;
}`;

const SKY_FRAG = /* glsl */ `
uniform vec3 uTop;
uniform vec3 uHorizon;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform float uTime;
varying vec3 vDir;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
}
float fbm(vec2 p) {
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 4; i++) { v += a * noise(p); p *= 2.03; a *= 0.5; }
  return v;
}
void main() {
  vec3 d = normalize(vDir);
  float h = d.y;
  vec3 col = mix(uHorizon, uTop, pow(clamp(h, 0.0, 1.0), 0.5));
  float sd = max(dot(d, uSunDir), 0.0);
  col += uSunColor * (pow(sd, 1200.0) * 4.0 + pow(sd, 16.0) * 0.22 + pow(sd, 3.0) * 0.08);
  // soft drifting clouds
  vec2 cp = d.xz / (h + 0.22) * 1.6 + vec2(uTime * 0.004, 0.0);
  float c = fbm(cp);
  float cloud = smoothstep(0.52, 0.78, c) * smoothstep(0.02, 0.3, h);
  col = mix(col, vec3(1.0, 1.0, 1.02), cloud * 0.55);
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}`;

export class Stage {
  constructor(canvas, qualityName) {
    this.qualityName = resolveQuality(qualityName);
    this.quality = QUALITY[this.qualityName];
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: this.quality.antialias,
      powerPreference: "high-performance",
    });
    const r = this.renderer;
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.08;
    r.shadowMap.type = THREE.PCFShadowMap;

    this.scene = new THREE.Scene();
    this.fogColor = new THREE.Color("#cfe7f6");
    this.scene.fog = new THREE.Fog(this.fogColor, 34, 150);
    this.camera = new THREE.PerspectiveCamera(42, 1, 0.1, 900);

    this.sunDir = new THREE.Vector3(0.45, 0.62, -0.64).normalize();
    this.hemi = new THREE.HemisphereLight("#e2f4ff", "#2b6f9c", 1.15);
    this.scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight("#fff3df", 2.4);
    this.sun.position.copy(this.sunDir).multiplyScalar(16);
    this.sun.target.position.set(0, 0, 0);
    this.scene.add(this.sun, this.sun.target);
    const sc = this.sun.shadow.camera;
    sc.left = -6;
    sc.right = 6;
    sc.top = 6;
    sc.bottom = -6;
    sc.near = 2;
    sc.far = 40;
    this.sun.shadow.bias = -0.0008;
    this.sun.shadow.normalBias = 0.025;
    // a soft cool fill from the camera side so faces never go muddy
    this.fill = new THREE.DirectionalLight("#bfe2ff", 0.55);
    this.fill.position.set(-4, 6, 10);
    this.scene.add(this.fill);

    this.sky = this.makeSky();
    this.scene.add(this.sky);
    this.makeEnvironmentMap();
    this.applyQuality();
  }

  makeSky() {
    const mat = new THREE.ShaderMaterial({
      vertexShader: SKY_VERT,
      fragmentShader: SKY_FRAG,
      uniforms: {
        uTop: { value: new THREE.Color("#2f86d6") },
        uHorizon: { value: this.fogColor.clone() },
        uSunDir: { value: this.sunDir },
        uSunColor: { value: new THREE.Color("#fff1d0") },
        uTime: { value: 0 },
      },
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
    });
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(500, 48, 24), mat);
    mesh.frustumCulled = false;
    mesh.renderOrder = -10;
    return mesh;
  }

  // Reflections for the ice and the penguin come from the same sky.
  makeEnvironmentMap() {
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const envScene = new THREE.Scene();
    const sky = this.makeSky();
    sky.material.uniforms.uSunColor.value.multiplyScalar(0.6);
    envScene.add(sky);
    // a bright snowfield below the horizon gives the ice a lovely white bounce
    const ground = new THREE.Mesh(
      new THREE.SphereGeometry(400, 32, 16, 0, Math.PI * 2, Math.PI / 2 + 0.02, Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: "#7fb7d8", side: THREE.BackSide }),
    );
    envScene.add(ground);
    const rt = pmrem.fromScene(envScene, 0.02, 0.1, 1000);
    this.scene.environment = rt.texture;
    this.scene.environmentIntensity = 0.9;
    pmrem.dispose();
    sky.material.dispose();
    ground.material.dispose();
  }

  setQuality(name) {
    this.qualityName = resolveQuality(name);
    this.quality = QUALITY[this.qualityName];
    this.applyQuality();
  }

  applyQuality() {
    const q = this.quality;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, q.pixelRatio));
    const on = q.shadows > 0;
    this.renderer.shadowMap.enabled = on;
    this.sun.castShadow = on;
    if (on) {
      this.sun.shadow.mapSize.set(q.shadows, q.shadows);
      if (this.sun.shadow.map) {
        this.sun.shadow.map.dispose();
        this.sun.shadow.map = null;
      }
    }
    this.scene.traverse((o) => {
      if (o.material) {
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        for (const m of mats) m.needsUpdate = true;
      }
    });
    this.resize();
  }

  resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / Math.max(1, h);
    this.camera.updateProjectionMatrix();
  }

  render(time) {
    this.sky.position.copy(this.camera.position);
    this.sky.material.uniforms.uTime.value = time;
    this.renderer.render(this.scene, this.camera);
  }
}
