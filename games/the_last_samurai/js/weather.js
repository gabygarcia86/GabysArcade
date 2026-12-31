// Weather and atmosphere. Precipitation and floating debris are shader-animated instanced fields
// that wrap around the camera, so thousands of particles cost almost nothing on the CPU.
// Lightning, wind gusts, fog breathing and rain splashes are driven from here as well.
import * as THREE from 'three';
import { Shared } from './shared.js';
import { rng, lerp, clamp } from './utils.js';
import { FX_PARS, FxUniforms } from './fx.js';

const FIELD_VERT = `
  #include <fog_pars_vertex>
  uniform float uTime; uniform vec2 uWind; uniform vec3 uCam; uniform vec3 uBox; uniform float uFall; uniform float uKind; uniform float uSize; uniform float uGust;
  attribute vec4 aSeed; // xyz offset 0..1, w random
  attribute vec3 aColor;
  varying vec2 vUv; varying vec3 vColor; varying float vAlpha; varying float vCell; uniform vec2 uCells;
  mat3 rotXYZ(vec3 a){ vec3 c=cos(a), s=sin(a);
    return mat3(c.y*c.z, c.y*s.z, -s.y, s.x*s.y*c.z-c.x*s.z, s.x*s.y*s.z+c.x*c.z, s.x*c.y, c.x*s.y*c.z+s.x*s.z, c.x*s.y*s.z-s.x*c.z, c.x*c.y); }
  void main(){
    vUv = uv; vColor = aColor; vCell = aSeed.w > 0.5 ? uCells.x : uCells.y;
    float r = aSeed.w;
    float speed = uFall * (0.7 + r * 0.6);
    vec3 drift = vec3(uWind.x, 0.0, uWind.y) * (1.0 + uGust) * uTime * (uKind > 0.5 && uKind < 1.5 ? 1.6 : 2.4);
    vec3 p = aSeed.xyz * uBox + drift + vec3(0.0, -speed * uTime, 0.0);
    // Flutter for leaves, petals and snow.
    if (uKind > 0.5) p += vec3(sin(uTime * (1.0 + r) + r * 40.0), 0.0, cos(uTime * (0.8 + r) + r * 20.0)) * (uKind > 1.5 ? 0.8 : 0.35);
    // Embers rise.
    if (uKind > 2.5 && uKind < 3.5) p.y = aSeed.y * uBox.y + speed * uTime * 2.0;
    vec3 base = uCam - uBox * 0.5;
    p = mod(p - base, uBox) + base;
    vec4 mvPosition;
    if (uKind < 0.5) {
      // Rain: a streak stretched along the fall direction, facing the camera horizontally.
      vec3 fall = normalize(vec3(uWind.x * 0.25 * (1.0 + uGust), -1.0, uWind.y * 0.25));
      vec4 a = modelViewMatrix * vec4(p, 1.0);
      vec4 b = modelViewMatrix * vec4(p + fall * 0.9 * uSize, 1.0);
      vec2 dir = normalize(b.xy - a.xy + 1e-5);
      vec2 nrm = vec2(-dir.y, dir.x);
      mvPosition = mix(a, b, position.y + 0.5);
      mvPosition.xy += nrm * position.x * 0.018;
    } else if (uKind > 1.5 && uKind < 2.5) {
      // Leaves and petals: tumbling quads in world space.
      vec3 ang = vec3(uTime * (1.2 + r * 2.0) + r * 10.0, uTime * (0.7 + r) + r * 5.0, r * 6.28);
      vec3 q = rotXYZ(ang) * vec3(position.xy, 0.0) * uSize * 1.7;
      mvPosition = modelViewMatrix * vec4(p + q, 1.0);
    } else {
      mvPosition = modelViewMatrix * vec4(p, 1.0);
      float s = uSize * (0.5 + r);
      if (uKind > 2.5 && uKind < 3.5) s *= 0.6 + 0.4 * sin(uTime * 6.0 + r * 30.0);
      mvPosition.xy += position.xy * s;
    }
    // Fade near the edges of the wrap box and very close to the camera.
    vec3 rel = (p - uCam) / (uBox * 0.5);
    vAlpha = clamp(1.0 - max(abs(rel.x), abs(rel.z)), 0.0, 1.0) * (uKind < 0.5 ? smoothstep(2.5, 7.0, -mvPosition.z) : smoothstep(0.6, 2.0, -mvPosition.z));
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }`;
const FIELD_FRAG = `
  #include <fog_pars_fragment>
  ${FX_PARS}
  uniform float uKind; uniform float uOpacity; uniform vec3 uLight;
  varying vec2 vUv; varying vec3 vColor; varying float vAlpha; varying float vCell;
  void main(){
    vec2 p = vUv - 0.5;
    float a; vec3 c = vColor;
    if (uKind < 0.5) a = (1.0 - abs(p.x) * 2.0) * smoothstep(0.5, 0.2, abs(p.y));
    else if (uKind > 1.5 && uKind < 2.5) { vec4 t = fxPaint(vCell, vUv); a = smoothstep(0.25, 0.6, t.a); c *= t.rgb * uLight; }
    else a = smoothstep(0.5, 0.0, length(p));
    a *= vAlpha * uOpacity;
    if (a < 0.01) discard;
    gl_FragColor = vec4(c, a);
    #include <fog_fragment>
  }`;

const KIND = { rain: 0, snow: 1, leaves: 2, petals: 2, embers: 3, ash: 1, motes: 4, fireflies: 3 };

function makeField(type, count, o) {
  const g = new THREE.InstancedBufferGeometry();
  const quad = new THREE.PlaneGeometry(1, 1);
  g.index = quad.index;
  g.setAttribute('position', quad.attributes.position);
  g.setAttribute('uv', quad.attributes.uv);
  const seed = new Float32Array(count * 4), colr = new Float32Array(count * 3);
  const r = rng(o.seed || 5);
  const palette = (o.colors || [0xffffff]).map((c) => new THREE.Color(c));
  for (let i = 0; i < count; i++) {
    seed[i * 4] = r(); seed[i * 4 + 1] = r(); seed[i * 4 + 2] = r(); seed[i * 4 + 3] = r();
    const c = palette[Math.floor(r() * palette.length)].clone().multiplyScalar(lerp(0.8, 1.15, r()));
    colr[i * 3] = c.r; colr[i * 3 + 1] = c.g; colr[i * 3 + 2] = c.b;
  }
  g.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seed, 4));
  g.setAttribute('aColor', new THREE.InstancedBufferAttribute(colr, 3));
  g.instanceCount = count;
  const additive = type === 'embers' || type === 'fireflies' || type === 'motes';
  const mat = new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
      uCam: { value: new THREE.Vector3() }, uBox: { value: new THREE.Vector3(...(o.box || [40, 22, 40])) },
      uFall: { value: o.fall ?? 1 }, uKind: { value: KIND[type] }, uSize: { value: o.size ?? 0.1 }, uOpacity: { value: o.opacity ?? 1 }, uGust: { value: 0 }, uCells: { value: new THREE.Vector2(...(o.cells || [0, 1])) },
    }]),
    vertexShader: FIELD_VERT, fragmentShader: FIELD_FRAG,
    transparent: true, depthWrite: false, fog: true, side: THREE.DoubleSide,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
  });
  Object.assign(mat.uniforms, FxUniforms, { uTime: Shared.time, uWind: Shared.wind });
  const mesh = new THREE.Mesh(g, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 11;
  mesh.name = `weather-${type}`;
  return mesh;
}

const DEFAULTS = {
  rain: { count: 3600, fall: 20, size: 1.0, colors: [0x9fb4c8], opacity: 0.5, box: [36, 22, 36] },
  snow: { count: 2600, fall: 1.6, size: 0.07, colors: [0xffffff, 0xeef4ff], opacity: 0.95, box: [40, 22, 40] },
  leaves: { count: 260, fall: 0.9, size: 0.16, colors: [0x7a9a3a, 0x9aae4a, 0x6a8a30, 0xb0a040], cells: [3, 3], opacity: 1, box: [44, 18, 44] },
  autumn: { count: 260, fall: 0.9, size: 0.16, colors: [0xd8602a, 0xc0392b, 0xe0a030, 0x9a3a20], cells: [2, 2], opacity: 1, box: [44, 18, 44] },
  petals: { count: 500, fall: 0.7, size: 0.1, colors: [0xf6b8cc, 0xf9cfdc, 0xee98b4, 0xffffff], opacity: 1, box: [44, 18, 44] },
  embers: { count: 420, fall: 0.8, size: 0.06, colors: [0xff8a2a, 0xffb040, 0xff5a1a], opacity: 1, box: [40, 18, 40] },
  ash: { count: 700, fall: 0.5, size: 0.05, colors: [0x8a8580, 0x5a5652, 0xb0aaa0], opacity: 0.8, box: [40, 20, 40] },
  motes: { count: 300, fall: 0.05, size: 0.04, colors: [0xfff0c0], opacity: 0.6, box: [36, 10, 36] },
  fireflies: { count: 140, fall: -0.05, size: 0.07, colors: [0xd8ff8a, 0xfff08a], opacity: 1, box: [40, 6, 40] },
};

// Ground mist: wide, upright veils that stand on the ground around the camera. They fade out toward
// their foot and against the camera, so they never cut a line into the terrain.
const MIST_BOX = 70;
const MIST_VERT = `
  #include <fog_pars_vertex>
  uniform vec3 uCam; uniform float uSize;
  attribute vec4 aSeed; attribute vec3 aPos;
  varying vec2 vUv; varying float vA; varying float vSeed;
  void main(){
    vUv = uv; vSeed = aSeed.w;
    vec4 mvPosition = modelViewMatrix * vec4(aPos, 1.0);
    float s = uSize * (0.7 + aSeed.w * 0.8);
    mvPosition.x += position.x * s * 1.7;
    mvPosition.xyz += (viewMatrix * vec4(0.0, (position.y + 0.5) * s * 0.34, 0.0, 0.0)).xyz;
    vec3 rel = (aPos - uCam) / ${(MIST_BOX / 2).toFixed(1)};
    vA = clamp((1.0 - max(abs(rel.x), abs(rel.z))) * 2.0, 0.0, 1.0) * smoothstep(5.0, 16.0, -mvPosition.z);
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }`;
const MIST_FRAG = `
  #include <fog_pars_fragment>
  uniform vec3 uColor; uniform float uOpacity; uniform float uTime;
  varying vec2 vUv; varying float vA; varying float vSeed;
  float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float n2(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x), f.y); }
  void main(){
    float x = (vUv.x - 0.5) * 2.0, y = vUv.y;
    vec2 q = vec2(vUv.x * 5.0 + vSeed * 31.0 + uTime * 0.05, y * 2.0 - uTime * 0.03);
    float n = n2(q) * 0.65 + n2(q * 2.3 + 5.0) * 0.35;
    float a = (1.0 - x * x) * (1.0 - x * x) * smoothstep(0.0, 0.5, y) * smoothstep(1.0, 0.35, y + (n - 0.5) * 0.5);
    a *= smoothstep(0.2, 0.75, n) * vA * uOpacity * 1.7;
    if (a < 0.004) discard;
    gl_FragColor = vec4(uColor, a);
    #include <fog_fragment>
  }`;

export class Weather {
  constructor(game) {
    this.game = game;
    this.group = new THREE.Group();
    this.group.name = 'weather';
    this.fields = [];
    this.mist = null;
    this.cfg = {};
    this.time = 0;
    this.lightning = { next: 999, flash: 0, bolt: null, boltLife: 0, thunderAt: -1 };
    this.gust = 0;
    this.gustTarget = 0;
    this.gustTimer = 3;
    this.baseWind = new THREE.Vector2(0.6, 0.2);
    this.r = rng(7);
    this.splashTimer = 0;
  }

  // cfg from a level's atmosphere: { rain, snow, leaves, petals, embers, ash, motes, fireflies, mist, lightning, wind:[x,z], gusts, fogBreath }
  setup(cfg, density = 1) {
    this.clear();
    this.cfg = cfg || {};
    this.baseWind.set(...(cfg.wind || [0.5, 0.15]));
    Shared.wind.value.copy(this.baseWind);
    for (const type of Object.keys(DEFAULTS)) {
      const amount = cfg[type];
      if (!amount) continue;
      const d = DEFAULTS[type];
      const count = Math.max(20, Math.round(d.count * amount * density));
      const field = makeField(type === 'autumn' ? 'leaves' : type, count, { ...d, ...(cfg[`${type}Opts`] || {}) });
      field.userData.type = type;
      this.fields.push(field);
      this.group.add(field);
    }
    if (cfg.mist) {
      const m = cfg.mist;
      const count = Math.round((m.count || 60) * Math.max(0.4, density));
      const g = new THREE.InstancedBufferGeometry();
      const quad = new THREE.PlaneGeometry(1, 1);
      g.index = quad.index;
      g.setAttribute('position', quad.attributes.position);
      g.setAttribute('uv', quad.attributes.uv);
      const seed = new Float32Array(count * 4);
      const r = rng(13);
      for (let i = 0; i < count * 4; i++) seed[i] = r();
      g.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seed, 4));
      g.setAttribute('aPos', new THREE.InstancedBufferAttribute(new Float32Array(count * 3), 3));
      g.instanceCount = count;
      this.mistAt = 0;
      const mat = new THREE.ShaderMaterial({
        uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
          uCam: { value: new THREE.Vector3() }, uSize: { value: m.size || 12 }, uColor: { value: new THREE.Color(m.color || 0xcfd6dc) },
          uOpacity: { value: m.opacity ?? 0.18 },
        }]),
        vertexShader: MIST_VERT, fragmentShader: MIST_FRAG, transparent: true, depthWrite: false, fog: true,
      });
      mat.uniforms.uTime = Shared.time;
      this.mist = new THREE.Mesh(g, mat);
      this.mist.frustumCulled = false;
      this.mist.renderOrder = 4;
      this.group.add(this.mist);
    }
    if (cfg.lightning) this.lightning.next = 4 + this.r() * 6;
    this.game.scene.add(this.group);
  }

  clear() {
    for (const f of this.fields) { f.geometry.dispose(); f.material.dispose(); }
    this.fields.length = 0;
    if (this.mist) { this.mist.geometry.dispose(); this.mist.material.dispose(); this.mist = null; }
    if (this.lightning.bolt) { this.lightning.bolt.geometry.dispose(); this.lightning.bolt.removeFromParent(); this.lightning.bolt = null; }
    this.group.clear();
    this.group.removeFromParent();
    this.lightning.flash = 0;
    this.lightning.next = 999;
  }

  strike(near = false) {
    // A jagged bolt somewhere on the horizon plus a sky/scene flash. Thunder follows with a delay.
    const L = this.lightning;
    const cam = this.game.camera.position;
    const a = this.r() * Math.PI * 2, d = near ? 60 : 140 + this.r() * 120;
    const x = cam.x + Math.cos(a) * d, z = cam.z + Math.sin(a) * d;
    const pts = [];
    let px = x, py = 120, pz = z;
    while (py > this.game.world.height(x, z)) {
      pts.push(new THREE.Vector3(px, py, pz));
      px += (this.r() - 0.5) * 10; pz += (this.r() - 0.5) * 10; py -= 6 + this.r() * 10;
    }
    pts.push(new THREE.Vector3(px, this.game.world.height(x, z), pz));
    if (L.bolt) { L.bolt.geometry.dispose(); L.bolt.removeFromParent(); }
    const geo = new THREE.BufferGeometry().setFromPoints(pts);
    L.bolt = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: new THREE.Color(3, 3, 3.6), toneMapped: false, fog: false }));
    this.game.scene.add(L.bolt);
    L.boltLife = 0.22;
    L.flash = 1;
    L.thunderAt = this.time + 0.4 + (d / 340) * 2;
    L.thunderNear = near;
  }

  // The veils drift with the wind and wrap around the camera. Only a few look up the ground again per
  // frame, except for the ones that just wrapped.
  _moveMist(cam) {
    const g = this.mist.geometry, P = g.attributes.aPos, S = g.attributes.aSeed.array, n = g.instanceCount, w = this.game.world;
    const ox = Shared.wind.value.x * this.time * 0.35, oz = Shared.wind.value.y * this.time * 0.35;
    this.mistAt = (this.mistAt + 6) % n;
    for (let i = 0; i < n; i++) {
      const bx = cam.x - MIST_BOX / 2, bz = cam.z - MIST_BOX / 2;
      const x = bx + (((S[i * 4] * MIST_BOX + ox - bx) % MIST_BOX) + MIST_BOX) % MIST_BOX, z = bz + (((S[i * 4 + 2] * MIST_BOX + oz - bz) % MIST_BOX) + MIST_BOX) % MIST_BOX;
      const jump = Math.abs(x - P.array[i * 3]) + Math.abs(z - P.array[i * 3 + 2]) > 2;
      P.array[i * 3] = x; P.array[i * 3 + 2] = z;
      if (jump || (i >= this.mistAt && i < this.mistAt + 6)) P.array[i * 3 + 1] = w.height(x, z) - 0.15 + S[i * 4 + 1] * 0.4;
    }
    P.needsUpdate = true;
  }

  update(dt, camPos) {
    this.time += dt;
    // Wind gusts.
    this.gustTimer -= dt;
    if (this.gustTimer <= 0) {
      this.gustTarget = this.cfg.gusts ? this.r() * this.cfg.gusts : this.r() * 0.3;
      this.gustTimer = 2 + this.r() * 5;
    }
    this.gust = lerp(this.gust, this.gustTarget, 1 - Math.exp(-dt * 0.8));
    Shared.wind.value.copy(this.baseWind).multiplyScalar(1 + this.gust);
    for (const f of this.fields) {
      f.material.uniforms.uCam.value.copy(camPos);
      f.material.uniforms.uGust.value = this.gust;
    }
    if (this.mist) {
      this.mist.material.uniforms.uCam.value.copy(camPos);
      this._moveMist(camPos);
    }
    // Fog that slowly breathes.
    const fog = this.game.scene.fog;
    if (fog && this.cfg.fogBreath && this.game.baseFogDensity) {
      fog.density = this.game.baseFogDensity * (1 + Math.sin(this.time * 0.15) * this.cfg.fogBreath + this.gust * 0.2);
    }
    // Lightning.
    const L = this.lightning;
    if (this.cfg.lightning) {
      L.next -= dt;
      if (L.next <= 0) {
        this.strike(this.r() < 0.15);
        L.next = (this.cfg.lightningGap || 9) * (0.5 + this.r());
      }
    }
    if (L.flash > 0) L.flash = Math.max(0, L.flash - dt * 3.5);
    if (L.boltLife > 0) {
      L.boltLife -= dt;
      if (L.bolt) L.bolt.visible = L.boltLife > 0 && Math.sin(this.time * 90) > -0.3;
      if (L.boltLife <= 0 && L.bolt) { L.bolt.visible = false; }
    }
    if (L.thunderAt > 0 && this.time >= L.thunderAt) {
      L.thunderAt = -1;
      this.game.audio.sfx('thunder', { near: L.thunderNear });
    }
    // Rain splashes on the ground near the player.
    if (this.cfg.rain) {
      this.splashTimer += dt * 60 * this.cfg.rain * this.game.particles.density;
      const p = this.game.player ? this.game.player.pos : camPos;
      while (this.splashTimer > 1) {
        this.splashTimer -= 1;
        const x = p.x + (this.r() - 0.5) * 18, z = p.z + (this.r() - 0.5) * 18;
        const y = this.game.world.height(x, z) + 0.03;
        this.game.particles.soft.spawn(x, y, z, 0, 0.8, 0, { life: 0.25, size: 14, endSize: 30, color: new THREE.Color(0xb8cad8), alpha: 0.5, gravity: 4 });
      }
    }
  }

  get flash() { return this.lightning.flash; }
}
