/*
 * Visual effects, all pooled so nothing is created during play:
 *   Snow     falling flakes animated entirely on the GPU
 *   Sparks   ice chips, water droplets and explosion embers (one Points cloud)
 *   Ripples  expanding rings on the water
 *   Debris   ice shards from ice.glb that tumble into the sea, splash and sink
 *   Flash    one point light for explosions
 */
import * as THREE from "three";
import { WATER_Y } from "./stage.js";
import { waveHeight } from "./water.js";

const SPARK_VERT = /* glsl */ `
attribute float aSize;
attribute float aAlpha;
attribute vec3 aColor;
uniform float uScale;
varying float vAlpha;
varying vec3 vColor;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_PointSize = aSize * uScale / max(0.1, -mv.z);
  gl_Position = projectionMatrix * mv;
  vAlpha = aAlpha;
  vColor = aColor;
}`;
const SPARK_FRAG = /* glsl */ `
varying float vAlpha;
varying vec3 vColor;
void main() {
  vec2 c = gl_PointCoord - 0.5;
  float d = length(c);
  if (d > 0.5) discard;
  float a = smoothstep(0.5, 0.15, d) * vAlpha;
  gl_FragColor = vec4(vColor, a);
  #include <colorspace_fragment>
}`;

export class Sparks {
  constructor(scene, max = 700) {
    this.max = max;
    this.pos = new Float32Array(max * 3);
    this.col = new Float32Array(max * 3);
    this.size = new Float32Array(max);
    this.alpha = new Float32Array(max);
    this.vel = new Float32Array(max * 3);
    this.life = new Float32Array(max);
    this.maxLife = new Float32Array(max);
    this.grav = new Float32Array(max);
    this.drag = new Float32Array(max);
    this.water = new Uint8Array(max); // dies when it reaches the sea
    this.cursor = 0;
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute("aColor", new THREE.BufferAttribute(this.col, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute("aSize", new THREE.BufferAttribute(this.size, 1).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute("aAlpha", new THREE.BufferAttribute(this.alpha, 1).setUsage(THREE.DynamicDrawUsage));
    this.geometry = g;
    this.material = new THREE.ShaderMaterial({
      vertexShader: SPARK_VERT,
      fragmentShader: SPARK_FRAG,
      uniforms: { uScale: { value: 12 } },
      transparent: true,
      depthWrite: false,
    });
    this.points = new THREE.Points(g, this.material);
    this.points.frustumCulled = false;
    this.points.renderOrder = 5;
    scene.add(this.points);
    this._c = new THREE.Color();
    this.active = 0;
  }

  emit(origin, { count = 12, speed = 2, up = 2, spread = 1, color = "#e8f8ff", color2 = null, size = 10, life = 0.8, gravity = 9, drag = 0.6, dieInWater = true } = {}) {
    const c1 = new THREE.Color(color);
    const c2 = color2 ? new THREE.Color(color2) : c1;
    for (let n = 0; n < count; n++) {
      const i = this.cursor;
      this.cursor = (this.cursor + 1) % this.max;
      const a = Math.random() * Math.PI * 2;
      const s = speed * (0.35 + Math.random() * 0.65);
      this.pos[i * 3] = origin.x + (Math.random() - 0.5) * spread * 0.4;
      this.pos[i * 3 + 1] = origin.y + Math.random() * 0.05;
      this.pos[i * 3 + 2] = origin.z + (Math.random() - 0.5) * spread * 0.4;
      this.vel[i * 3] = Math.cos(a) * s;
      this.vel[i * 3 + 1] = up * (0.5 + Math.random() * 0.7);
      this.vel[i * 3 + 2] = Math.sin(a) * s;
      this._c.copy(c1).lerp(c2, Math.random());
      this.col[i * 3] = this._c.r;
      this.col[i * 3 + 1] = this._c.g;
      this.col[i * 3 + 2] = this._c.b;
      this.size[i] = size * (0.5 + Math.random() * 0.8);
      this.life[i] = this.maxLife[i] = life * (0.6 + Math.random() * 0.6);
      this.grav[i] = gravity;
      this.drag[i] = drag;
      this.water[i] = dieInWater ? 1 : 0;
      this.alpha[i] = 1;
    }
    this.active = this.max;
  }

  update(dt) {
    if (!this.active) return;
    let alive = 0;
    for (let i = 0; i < this.max; i++) {
      if (this.life[i] <= 0) {
        this.alpha[i] = 0;
        continue;
      }
      alive++;
      this.life[i] -= dt;
      const k = Math.exp(-this.drag[i] * dt);
      this.vel[i * 3] *= k;
      this.vel[i * 3 + 2] *= k;
      this.vel[i * 3 + 1] -= this.grav[i] * dt;
      this.pos[i * 3] += this.vel[i * 3] * dt;
      this.pos[i * 3 + 1] += this.vel[i * 3 + 1] * dt;
      this.pos[i * 3 + 2] += this.vel[i * 3 + 2] * dt;
      if (this.water[i] && this.pos[i * 3 + 1] < WATER_Y && this.vel[i * 3 + 1] < 0) this.life[i] = 0;
      const t = Math.max(0, this.life[i] / this.maxLife[i]);
      this.alpha[i] = Math.min(1, t * 2.2);
    }
    if (!alive) this.active = 0;
    const g = this.geometry;
    g.attributes.position.needsUpdate = true;
    g.attributes.aAlpha.needsUpdate = true;
    g.attributes.aColor.needsUpdate = true;
    g.attributes.aSize.needsUpdate = true;
  }

  setPixelScale(height, pixelRatio) {
    // `size` is roughly pixels at the game camera's distance on an 800 px tall screen
    this.material.uniforms.uScale.value = height * pixelRatio * 0.016;
  }
}

export class Ripples {
  constructor(scene, count = 14) {
    this.items = [];
    const geo = new THREE.RingGeometry(0.72, 1, 40);
    geo.rotateX(-Math.PI / 2);
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(
        geo,
        new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0, depthWrite: false, fog: true }),
      );
      m.visible = false;
      m.renderOrder = 1;
      scene.add(m);
      this.items.push({ mesh: m, t: 0, dur: 1, size: 1 });
    }
    this.cursor = 0;
  }

  spawn(x, z, size = 1, dur = 1.1, time = 0) {
    const it = this.items[this.cursor];
    this.cursor = (this.cursor + 1) % this.items.length;
    it.t = 0;
    it.dur = dur;
    it.size = size;
    it.mesh.position.set(x, WATER_Y + waveHeight(x, z, time) + 0.02, z);
    it.mesh.visible = true;
  }

  update(dt) {
    for (const it of this.items) {
      if (!it.mesh.visible) continue;
      it.t += dt;
      const k = it.t / it.dur;
      if (k >= 1) {
        it.mesh.visible = false;
        continue;
      }
      const s = it.size * (0.25 + k * 1.4);
      it.mesh.scale.set(s, 1, s);
      it.mesh.material.opacity = (1 - k) * 0.75;
    }
  }
}

export class Debris {
  constructor(scene, templates, count = 48) {
    this.items = [];
    this.onSplash = null;
    for (let i = 0; i < count; i++) {
      const t = templates[i % templates.length];
      const m = t.clone();
      m.visible = false;
      m.castShadow = true;
      scene.add(m);
      this.items.push({ mesh: m, v: new THREE.Vector3(), w: new THREE.Vector3(), state: "off", t: 0, scale: 1 });
    }
    this.cursor = 0;
  }

  spawn(pos, vel, scale = 1) {
    const it = this.items[this.cursor];
    this.cursor = (this.cursor + 1) % this.items.length;
    it.mesh.position.copy(pos);
    it.mesh.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
    it.v.copy(vel);
    it.w.set((Math.random() - 0.5) * 8, (Math.random() - 0.5) * 8, (Math.random() - 0.5) * 8);
    it.scale = scale;
    it.mesh.scale.setScalar(scale);
    it.mesh.visible = true;
    it.state = "air";
    it.t = 0;
  }

  update(dt, time) {
    for (const it of this.items) {
      if (it.state === "off") continue;
      const m = it.mesh;
      it.t += dt;
      if (it.state === "air") {
        it.v.y -= 9.8 * dt;
        m.position.addScaledVector(it.v, dt);
        m.rotation.x += it.w.x * dt;
        m.rotation.y += it.w.y * dt;
        m.rotation.z += it.w.z * dt;
        const sea = WATER_Y + waveHeight(m.position.x, m.position.z, time);
        if (m.position.y < sea && it.v.y < 0) {
          it.state = "sink";
          it.t = 0;
          if (this.onSplash) this.onSplash(m.position, it.scale, -it.v.y);
          it.v.multiplyScalar(0.15);
        }
      } else {
        // bob once, then slip under
        m.position.addScaledVector(it.v, dt);
        m.position.y -= dt * 0.25;
        it.w.multiplyScalar(Math.exp(-dt * 2));
        m.rotation.x += it.w.x * dt;
        m.rotation.z += it.w.z * dt;
        const k = Math.max(0, 1 - it.t / 1.4);
        m.scale.setScalar(it.scale * k);
        if (k <= 0) {
          it.state = "off";
          m.visible = false;
        }
      }
    }
  }

  clear() {
    for (const it of this.items) {
      it.state = "off";
      it.mesh.visible = false;
    }
  }
}

const SNOW_VERT = /* glsl */ `
attribute vec3 aSeed;
uniform float uTime;
uniform vec3 uCenter;
uniform float uScale;
uniform float uHeight;
uniform vec2 uDrift;
varying float vAlpha;
void main() {
  vec3 p = position;
  float fall = uTime * (0.55 + aSeed.x * 0.55);
  p.y = mod(p.y - fall, uHeight) - 1.0;
  p.x += sin(uTime * 0.6 + aSeed.y * 6.2831) * 0.45 + uDrift.x * (0.7 + aSeed.y * 0.6);
  p.z += cos(uTime * 0.45 + aSeed.z * 6.2831) * 0.45 + uDrift.y * (0.7 + aSeed.y * 0.6);
  p.x = mod(p.x + 22.0, 44.0) - 22.0;
  p.z = mod(p.z + 22.0, 44.0) - 22.0;
  p += uCenter;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_PointSize = uScale * (0.5 + aSeed.x * 0.9) / max(0.5, -mv.z);
  gl_Position = projectionMatrix * mv;
  vAlpha = smoothstep(uHeight - 1.0, uHeight - 3.0, p.y - uCenter.y) * smoothstep(-1.0, 0.5, p.y - uCenter.y);
}`;
const SNOW_FRAG = /* glsl */ `
varying float vAlpha;
void main() {
  float d = length(gl_PointCoord - 0.5);
  if (d > 0.5) discard;
  gl_FragColor = vec4(1.0, 1.0, 1.0, smoothstep(0.5, 0.1, d) * 0.85 * vAlpha);
  #include <colorspace_fragment>
}`;

export class Snow {
  constructor(scene, count) {
    this.scene = scene;
    this.material = new THREE.ShaderMaterial({
      vertexShader: SNOW_VERT,
      fragmentShader: SNOW_FRAG,
      uniforms: {
        uTime: { value: 0 },
        uCenter: { value: new THREE.Vector3() },
        uScale: { value: 60 },
        uHeight: { value: 16 },
        uDrift: { value: new THREE.Vector2() },
      },
      transparent: true,
      depthWrite: false,
    });
    this.points = null;
    // wind in metres per second (world x, z); hazards blow it harder
    this.baseWind = new THREE.Vector2(0.08, 0);
    this.wind = this.baseWind.clone();
    this.lastTime = null;
    this.setCount(count);
  }

  setCount(count) {
    if (this.points) {
      this.scene.remove(this.points);
      this.points.geometry.dispose();
    }
    const pos = new Float32Array(count * 3);
    const seed = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 44;
      pos[i * 3 + 1] = Math.random() * 16;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 44;
      seed[i * 3] = Math.random();
      seed[i * 3 + 1] = Math.random();
      seed[i * 3 + 2] = Math.random();
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("aSeed", new THREE.BufferAttribute(seed, 3));
    this.points = new THREE.Points(g, this.material);
    this.points.frustumCulled = false;
    this.points.renderOrder = 6;
    this.scene.add(this.points);
  }

  update(time, center) {
    const dt = this.lastTime === null ? 0 : Math.min(0.1, Math.max(0, time - this.lastTime));
    this.lastTime = time;
    const drift = this.material.uniforms.uDrift.value;
    drift.addScaledVector(this.wind, dt);
    drift.set(drift.x % 44, drift.y % 44);
    this.material.uniforms.uTime.value = time;
    this.material.uniforms.uCenter.value.set(center.x, -0.5, center.z);
  }

  setPixelScale(height, pixelRatio) {
    this.material.uniforms.uScale.value = height * pixelRatio * 0.045;
  }
}

export class Flash {
  constructor(scene) {
    this.light = new THREE.PointLight("#ff7a2a", 0, 9, 1.6);
    scene.add(this.light);
    this.t = 0;
  }

  fire(pos, strength = 30) {
    this.light.position.copy(pos);
    this.light.position.y += 0.8;
    this.light.intensity = strength;
    this.t = 0;
  }

  update(dt) {
    if (this.light.intensity > 0) this.light.intensity *= Math.exp(-dt * 9);
    if (this.light.intensity < 0.05) this.light.intensity = 0;
  }
}
