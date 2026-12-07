/*
 * A battle arena: the Blender-built level (assets/models/arenas/<id>.glb) plus its
 * lighting, sky, fog and weather (snow, embers, dust, stars).
 */
import * as THREE from "three";
import { loadArenaModel } from "../droids/models.js";
import { ARENA_BY_ID } from "../data/arenas.js";
import { Particles } from "../weapons/particles.js";
import { Settings } from "../core/settings.js";

function skyDome(top, bottom, stars) {
  const geo = new THREE.SphereGeometry(160, 32, 16);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color(top) }, bottom: { value: new THREE.Color(bottom) }, stars: { value: stars ? 1 : 0 } },
    vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }",
    fragmentShader: `uniform vec3 top; uniform vec3 bottom; uniform float stars; varying vec3 vP;
      float h(vec3 p){ return fract(sin(dot(p, vec3(12.9898,78.233,45.164)))*43758.5453); }
      void main(){ float t = smoothstep(-0.15, 0.6, vP.y); vec3 c = mix(bottom, top, t);
        if (stars > 0.5) { vec3 q = floor(vP*260.0); float s = step(0.9965, h(q)); c += vec3(s)*(0.6+0.4*h(q+1.0)); }
        gl_FragColor = vec4(c, 1.0); }`,
  });
  const m = new THREE.Mesh(geo, mat);
  m.renderOrder = -10;
  return m;
}

/*
 * The floor is one Blender object whose parts (ground, deck plates, grid lines, hazard
 * bands, glow strips) lie a few millimetres apart or, in places, at exactly the same
 * height. Without help the depth buffer can't tell which is on top and they flicker.
 * Each material part gets its own small depth offset: lower and larger parts first,
 * thinner overlays drawn on top.
 */
function layerFloor(floor) {
  if (!floor) return;
  const parts = [];
  floor.traverse((o) => {
    if (!o.isMesh) return;
    o.geometry.computeBoundingBox();
    const b = o.geometry.boundingBox;
    parts.push({ o, top: Math.round(b.max.y * 1000), area: (b.max.x - b.min.x) * (b.max.z - b.min.z) });
  });
  parts.sort((a, b) => a.top - b.top || b.area - a.area);
  parts.forEach(({ o }, rank) => {
    if (rank === 0) return;
    // a private copy: walls and cover can share these materials
    o.material = o.material.clone();
    o.material.polygonOffset = true;
    o.material.polygonOffsetFactor = -rank;
    o.material.polygonOffsetUnits = -4 * rank;
  });
}

export class ArenaScene {
  constructor(arenaId) {
    this.def = ARENA_BY_ID[arenaId];
    this.scene = new THREE.Scene();
    this.time = 0;
    this.weather = null;
  }

  async load() {
    const L = this.def.look;
    const s = this.scene;
    const sky = new THREE.Color(L.sky);
    s.background = sky;
    s.fog = new THREE.Fog(L.fog, L.fogNear, L.fogFar);
    // HIGH/ULTRA quality adds a reflection environment and glow (bloom). Sunlit sand, snow
    // and deck plates are bright enough to glow on their own and wash the arena out, so
    // keep reflections low and only let real light sources (emissive parts) glow.
    s.userData.envIntensity = L.envIntensity ?? 0.3;
    s.userData.bloom = { strength: 0.35, radius: 0.35, threshold: 1.25 };
    const top = sky.clone().multiplyScalar(L.space ? 0.4 : 0.75);
    s.add(skyDome(top, new THREE.Color(L.fog), !!L.space));
    const model = await loadArenaModel(this.def.id);
    this.model = model;
    s.add(model);
    layerFloor(model.getObjectByName(`${this.def.id}__floor`));
    model.traverse((o) => {
      if (!o.isMesh) return;
      const n = o.name;
      o.receiveShadow = true;
      o.castShadow = /__cover|__walls/.test(n);
      if (/__backdrop/.test(n)) { o.castShadow = false; o.receiveShadow = false; }
      const m = o.material;
      if (m && /Glow|Lava|Light/.test(m.name)) m.emissiveIntensity = L.glow ?? Math.max(2.2, m.emissiveIntensity || 1); // look.glow: arenas full of lights use less
    });
    s.add(new THREE.HemisphereLight(L.ambient, new THREE.Color(L.fog).multiplyScalar(0.4), L.space ? 0.5 : 0.85));
    const sun = new THREE.DirectionalLight(L.sun, L.sunIntensity);
    sun.position.set(18, 30, 12);
    sun.target.position.set(0, 0, 0);
    const h = this.def.half + 4;
    Object.assign(sun.shadow.camera, { left: -h, right: h, top: h, bottom: -h, near: 1, far: 90 });
    sun.shadow.bias = -0.0005;
    sun.shadow.normalBias = 0.03;
    this.sun = sun;
    s.add(sun, sun.target);
    // accent lights at the corners give each arena its color
    const acc = new THREE.Color(L.accent);
    for (const [x, z] of [[-1, -1], [1, 1], [-1, 1], [1, -1]]) {
      const p = new THREE.PointLight(acc, L.lava ? 40 : 18, this.def.half * 1.3, 1.6);
      p.position.set(x * this.def.half * 0.7, 4, z * this.def.half * 0.7);
      s.add(p);
    }
    this.applyQuality();
    // weather
    const q = Settings.quality().particles;
    if (L.snow) this.weather = { kind: "snow", p: new Particles(s, Math.round(1400 * q), { additive: false, soft: true }) };
    else if (L.lava) this.weather = { kind: "embers", p: new Particles(s, Math.round(700 * q)) };
    else if (L.space) this.weather = { kind: "motes", p: new Particles(s, Math.round(300 * q)) };
    else if (this.def.id === "desert" || this.def.id === "scrapyard") this.weather = { kind: "dust", p: new Particles(s, Math.round(500 * q), { additive: false, soft: true }) };
    this.exposure = L.exposure || 1;
    this.spawns = this.def.spawns;
  }

  applyQuality() {
    const q = Settings.quality();
    this.sun.castShadow = q.shadows;
    const sz = Math.max(512, q.shadowSize || 1024);
    this.sun.shadow.mapSize.set(sz, sz);
    if (this.sun.shadow.map) { this.sun.shadow.map.dispose(); this.sun.shadow.map = null; }
  }

  update(dt, focus) {
    this.time += dt;
    if (!this.weather) return;
    const w = this.weather;
    const c = focus || new THREE.Vector3();
    const v = new THREE.Vector3();
    const rate = dt * 60;
    if (w.kind === "snow") {
      for (let k = 0; k < rate * 1.6; k++) {
        v.set(c.x + (Math.random() - 0.5) * 40, 10 + Math.random() * 4, c.z + (Math.random() - 0.5) * 40);
        w.p.emit(v, 1, { speed: 0.6, up: -1.2, life: 7, color: 0xffffff, size: 0.09, size1: 0.09, drag: 0.2, alpha: 0.85 });
      }
    } else if (w.kind === "embers") {
      for (let k = 0; k < rate * 0.5; k++) {
        v.set((Math.random() - 0.5) * this.def.half * 2, 0.2, (Math.random() - 0.5) * this.def.half * 2);
        w.p.emit(v, 1, { speed: 0.5, up: 1.6, life: 4, color: 0xff7a1a, color2: 0xffd27a, size: 0.07, size1: 0.02, drag: 0.1 });
      }
    } else if (w.kind === "dust") {
      for (let k = 0; k < rate * 0.25; k++) {
        v.set(c.x + (Math.random() - 0.5) * 36, 0.3 + Math.random() * 2, c.z + (Math.random() - 0.5) * 36);
        w.p.emit(v, 1, { speed: 1.2, dir: new THREE.Vector3(1, 0.05, 0.3), spread: 0.2, life: 5, color: this.def.id === "desert" ? 0xe9c38f : 0xa07a5a, size: 0.5, size1: 0.9, drag: 0.05, alpha: 0.12 });
      }
    } else if (w.kind === "motes") {
      for (let k = 0; k < rate * 0.15; k++) {
        v.set((Math.random() - 0.5) * 40, Math.random() * 6, (Math.random() - 0.5) * 40);
        w.p.emit(v, 1, { speed: 0.2, life: 5, color: 0x5cf2ff, size: 0.05, size1: 0.05, drag: 0.1, alpha: 0.7 });
      }
    }
    w.p.update(dt);
  }

  dispose() {
    if (this.weather) this.weather.p.dispose();
    this.scene.traverse((o) => {
      if (o.isMesh && o.parent !== this.model && !o.geometry.userData.shared) {
        /* arena geometry is cached by the loader; only dispose our own meshes */
      }
    });
  }
}
