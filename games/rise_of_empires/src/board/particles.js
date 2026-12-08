/*
 * Ambient particles for each battlefield (snow, embers, fireflies...). One Points
 * object animated on the GPU: each particle loops through a box above the board.
 */
import * as THREE from "three";

const TYPES = {
  dust: { n: 160, color: "#fff4d8", size: 0.06, box: [26, 6, 26], vel: [0.12, 0.05, 0.04], sway: 0.4, blink: 0, alpha: 0.35 },
  snow: { n: 700, color: "#ffffff", size: 0.09, box: [34, 14, 34], vel: [0.25, -0.9, 0.1], sway: 0.6, blink: 0, alpha: 0.9 },
  fireflies: { n: 160, color: "#d8ff7a", size: 0.11, box: [28, 4, 28], vel: [0, 0.05, 0], sway: 1.2, blink: 1, alpha: 1, additive: true },
  embers: { n: 380, color: "#ff8a2a", size: 0.08, box: [30, 12, 30], vel: [0.15, 0.9, 0.05], sway: 0.7, blink: 0.6, alpha: 1, additive: true },
  sand: { n: 420, color: "#e8cf9a", size: 0.05, box: [34, 4, 34], vel: [1.8, 0.05, 0.4], sway: 0.3, blink: 0, alpha: 0.55 },
  wisps: { n: 120, color: "#8fffc0", size: 0.13, box: [28, 4, 28], vel: [0.1, 0.12, 0.05], sway: 1.5, blink: 0.8, alpha: 0.9, additive: true },
  sparks: { n: 220, color: "#ffb347", size: 0.06, box: [26, 8, 26], vel: [0.05, 1.3, 0.05], sway: 0.5, blink: 0.7, alpha: 1, additive: true },
  sparkles: { n: 260, color: "#fff2b8", size: 0.08, box: [30, 8, 30], vel: [0.02, 0.25, 0.02], sway: 0.6, blink: 1, alpha: 1, additive: true },
};

export class Particles {
  constructor(parent, type) {
    this.parent = parent;
    this.cfg = TYPES[type] || TYPES.dust;
    this.scale = 1;
    this.build(1);
  }

  build(scale) {
    if (this.points) { this.parent.remove(this.points); this.points.geometry.dispose(); this.points.material.dispose(); }
    const c = this.cfg;
    const n = Math.round(c.n * scale);
    this.points = null;
    if (n <= 0) return;
    const pos = new Float32Array(n * 3);
    const seed = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      pos[i * 3] = (Math.random() - 0.5) * c.box[0];
      pos[i * 3 + 1] = Math.random() * c.box[1];
      pos[i * 3 + 2] = (Math.random() - 0.5) * c.box[2];
      seed[i] = Math.random() * 100;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("seed", new THREE.BufferAttribute(seed, 1));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 60);
    const m = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: c.additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      uniforms: {
        uTime: { value: 0 },
        uColor: { value: new THREE.Color(c.color) },
        uSize: { value: c.size * 340 },
        uBox: { value: new THREE.Vector3(...c.box) },
        uVel: { value: new THREE.Vector3(...c.vel) },
        uSway: { value: c.sway },
        uBlink: { value: c.blink },
        uAlpha: { value: c.alpha },
      },
      vertexShader: `uniform float uTime; uniform float uSize; uniform vec3 uBox; uniform vec3 uVel; uniform float uSway; uniform float uBlink;
        attribute float seed; varying float vFade;
        void main(){
          vec3 p = position + uVel * uTime;
          p.x += sin(uTime * 0.7 + seed) * uSway; p.z += cos(uTime * 0.6 + seed * 1.3) * uSway;
          p.y += sin(uTime * 0.9 + seed * 2.1) * uSway * 0.3;
          p.x = mod(p.x + uBox.x * 0.5, uBox.x) - uBox.x * 0.5;
          p.z = mod(p.z + uBox.z * 0.5, uBox.z) - uBox.z * 0.5;
          p.y = mod(p.y, uBox.y);
          float edge = min(p.y / 1.0, (uBox.y - p.y) / 1.0);
          vFade = clamp(edge, 0.0, 1.0) * mix(1.0, 0.5 + 0.5 * sin(uTime * 3.0 + seed * 7.0), uBlink);
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_PointSize = uSize / -mv.z;
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `uniform vec3 uColor; uniform float uAlpha; varying float vFade;
        void main(){ vec2 d = gl_PointCoord - 0.5; float r = length(d); if (r > 0.5) discard;
          float a = smoothstep(0.5, 0.0, r) * uAlpha * vFade; gl_FragColor = vec4(uColor, a);
          #include <colorspace_fragment>
        }`,
    });
    this.points = new THREE.Points(g, m);
    this.points.frustumCulled = false;
    this.points.renderOrder = 5;
    this.points.position.y = -0.6;
    this.parent.add(this.points);
  }

  setScale(s) {
    if (Math.abs(s - this.scale) < 1e-3 && this.points) return;
    this.scale = s;
    this.build(s);
  }

  update(dt, t) {
    if (this.points) this.points.material.uniforms.uTime.value = t;
  }

  dispose() {
    if (this.points) { this.parent.remove(this.points); this.points.geometry.dispose(); this.points.material.dispose(); }
    this.points = null;
  }
}
