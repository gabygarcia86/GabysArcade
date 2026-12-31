// The seven locations: lighting/weather presets, race courses, scenery, obstacles, ramps,
// collectibles and hidden places. The land is made from code and the Blender models are set on it,
// both with seeded randomness, so a location is the same on every visit.
import * as THREE from 'three';
import { gfx } from './gfx.js';
import { Planting, geometryOf, groundMaterial, lavaMaterial, model, propMat, propMaterial, tickScenery } from './scenery.js';
import { archObject, bannerObject, beamObject, horizonObject, rampObject, ringObject, waterfallObject } from './structures.js';
import { Track } from './racing.js';
import { createDepthTexture } from './water.js';
import { P_SMOKE, P_SPRAY, P_SPARK } from './effects.js';

// ---------------------------------------------------------------- Helpers
export function rng(seed) {
  let s = (seed >>> 0) || 1;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
function vnoise(x, z, seed = 0) {
  const h = (i, j) => { const s = Math.sin(i * 127.1 + j * 311.7 + seed * 74.7) * 43758.5453; return s - Math.floor(s); };
  const i = Math.floor(x), j = Math.floor(z);
  const fx = x - i, fz = z - j;
  const u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz);
  return (h(i, j) * (1 - u) + h(i + 1, j) * u) * (1 - v) + (h(i, j + 1) * (1 - u) + h(i + 1, j + 1) * u) * v;
}
const fbm = (x, z, seed) => vnoise(x, z, seed) * 0.55 + vnoise(x * 2.1, z * 2.1, seed + 3) * 0.3 + vnoise(x * 4.3, z * 4.3, seed + 7) * 0.15;

// A sheet of ground of nu x nv cells. shape(u, v, out) sets out.x, y, z; paint(x, y, z, up, out, u, v)
// sets out.sand, grass, rock (how much of each) and out.shade. wrap: the last column meets the first.
function ground(nu, nv, wrap, shape, paint) {
  const n = (nu + 1) * (nv + 1), pos = new Float32Array(n * 3), splat = new Float32Array(n * 3), col = new Float32Array(n * 3);
  const o = {}, idx = [];
  for (let j = 0, i = 0; j <= nv; j++) for (let k = 0; k <= nu; k++, i++) {
    shape(wrap && k === nu ? 0 : k / nu, j / nv, o);
    pos[i * 3] = o.x; pos[i * 3 + 1] = o.y; pos[i * 3 + 2] = o.z;
    if (j < nv && k < nu) { const a = i, b = i + 1, c = i + nu + 1, d = c + 1; if ((j + k) % 2) idx.push(a, c, b, b, c, d); else idx.push(a, c, d, a, d, b); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  let nor = g.attributes.normal;
  let up = 0;
  for (let i = 0; i < n; i++) up += nor.getY(i);
  if (up < 0) { for (let i = 0; i < idx.length; i += 3) [idx[i], idx[i + 1]] = [idx[i + 1], idx[i]]; g.setIndex(idx); g.computeVertexNormals(); nor = g.attributes.normal; }
  if (wrap) for (let j = 0; j <= nv; j++) {
    const a = j * (nu + 1), b = a + nu, v = new THREE.Vector3(nor.getX(a) + nor.getX(b), nor.getY(a) + nor.getY(b), nor.getZ(a) + nor.getZ(b)).normalize();
    nor.setXYZ(a, v.x, v.y, v.z); nor.setXYZ(b, v.x, v.y, v.z);
  }
  for (let j = 0, i = 0; j <= nv; j++) for (let k = 0; k <= nu; k++, i++) {
    o.sand = o.grass = o.rock = 0; o.shade = 1; o.tint = null;
    paint(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2], nor.getY(i), o, k / nu, j / nv);
    splat[i * 3] = o.sand; splat[i * 3 + 1] = o.grass; splat[i * 3 + 2] = o.rock;
    for (let q = 0; q < 3; q++) col[i * 3 + q] = o.shade * (o.tint ? o.tint[q] : 1);
  }
  g.setAttribute('aSplat', new THREE.BufferAttribute(splat, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}
const byQuality = (q, low, medium, high) => (q === 'high' ? high : q === 'medium' ? medium : low);

// ---------------------------------------------------------------- Lighting presets
export const LIGHTING = {
  day: { skyTop: '#2a78d6', horizon: '#bfe8ff', ground: '#1b6a8c', sunElev: 52, sunAz: 35, sunColor: '#fff3dc', sunI: 2.7, hemiSky: '#cfe9ff', hemiGround: '#2a6a7a', hemiI: 1.05, fog: '#c2e6fa', fogD: 0.0013, sky: 1.35, clouds: 0.46, cloudColor: '#ffffff', cloudShade: '#b4c6d8', night: 0, waveMul: 1, rain: 0, lightning: false, exposure: 0.85, spec: 1, sunSize: 0.0009 },
  sunset: { skyTop: '#33468e', horizon: '#ff9a5a', ground: '#4a3a5a', sunElev: 7, sunAz: -65, sunColor: '#ffb070', sunI: 2.3, hemiSky: '#ffb38a', hemiGround: '#3a3050', hemiI: 0.8, fog: '#eea27a', fogD: 0.0016, sky: 1.15, clouds: 0.46, cloudColor: '#ffc49a', cloudShade: '#8a5a7a', night: 0, waveMul: 1.05, rain: 0, lightning: false, exposure: 0.9, spec: 1.4, sunSize: 0.0014 },
  night: { skyTop: '#040817', horizon: '#18284a', ground: '#0a1426', sunElev: 38, sunAz: 120, sunColor: '#a8bce8', sunI: 0.8, hemiSky: '#3d4f80', hemiGround: '#0a1020', hemiI: 0.85, fog: '#0e1930', fogD: 0.0021, clouds: 0.2, cloudColor: '#2a3550', cloudShade: '#121a2c', night: 1, waveMul: 1, rain: 0, lightning: false, exposure: 1.55, spec: 0.8, sunSize: 0.0012 },
  rain: { skyTop: '#5b6b7a', horizon: '#9aa8b4', ground: '#3a4a56', sunElev: 40, sunAz: 40, sunColor: '#c8d0d8', sunI: 0.9, hemiSky: '#a8b6c4', hemiGround: '#3a4a50', hemiI: 0.95, fog: '#8a98a6', fogD: 0.0033, clouds: 0.85, cloudColor: '#8d99a6', cloudShade: '#55606c', night: 0, waveMul: 1.25, rain: 0.6, lightning: false, exposure: 0.95, spec: 0.3, sunSize: 0 },
  storm: { skyTop: '#262c34', horizon: '#56616c', ground: '#1e262e', sunElev: 30, sunAz: 40, sunColor: '#b4c0cc', sunI: 0.95, hemiSky: '#6a7684', hemiGround: '#1a2228', hemiI: 1.45, fog: '#47525d', fogD: 0.004, clouds: 0.95, cloudColor: '#5a636e', cloudShade: '#252b33', night: 0, waveMul: 1.6, rain: 1, lightning: true, exposure: 1.0, spec: 0.25, sunSize: 0 },
};

// ---------------------------------------------------------------- Environment definitions
export const ENVIRONMENTS = {
  paradise: {
    id: 'paradise', name: 'Paradise Bay', water: 'Tropical Lagoon', weather: 'day', seed: 11,
    desc: 'Turquoise water, palm-lined beaches and gentle waves around a sleepy island resort.',
    waves: { swellH: 0.4, swellL: 58, chopH: 0.3, chopL: 13, windDeg: 25 },
    colors: { deep: '#0b5f88', shallow: '#2fe0d2', foam: '#ffffff', reefA: '#3fb8a8', reefB: '#f0d9a0' },
    course: { pts: [[0, -250], [170, -235], [290, -140], [300, 10], [220, 120], [230, 230], [110, 300], [-60, 270], [-150, 170], [-280, 150], [-320, 10], [-250, -130], [-130, -200]], length: 1350, hw: 26 },
    ramps: [{ s: 0.3, lat: 0.35 }, { s: 0.72, lat: -0.35 }],
    mega: null,
    places: [{ id: 'paradise-lagoon', name: 'Secret Lagoon' }, { id: 'paradise-wreck', name: 'Shipwreck Cove' }],
  },
  volcano: {
    id: 'volcano', name: 'Volcano Island', water: 'Open Ocean', weather: 'day', seed: 23,
    desc: 'Black rock, lava glow and powerful swells. Thread narrow passages under a smoking volcano.',
    waves: { swellH: 1.1, swellL: 70, chopH: 0.4, chopL: 15, windDeg: 200 },
    colors: { deep: '#0b3b5a', shallow: '#2a8f8f', foam: '#f4f4f4', sand: '#4a4440', reefA: '#3a3a3a', reefB: '#5a4a40' },
    tint: { horizon: '#ffbf8a', fog: '#e6b59a' },
    course: { pts: [[0, -300], [210, -230], [310, -60], [250, 90], [320, 220], [160, 320], [0, 250], [-170, 330], [-320, 200], [-260, 40], [-330, -120], [-200, -250]], length: 1500, hw: 22 },
    ramps: [{ s: 0.55, lat: 0.3 }],
    mega: { every: [26, 40], amp: 3.8 },
    places: [{ id: 'volcano-falls', name: 'Lava Falls' }, { id: 'volcano-arch', name: 'Obsidian Arch' }],
  },
  sunset: {
    id: 'sunset', name: 'Sunset Coast', water: 'Open Ocean', weather: 'sunset', seed: 37,
    desc: 'Golden light, rolling waves and towering coastal cliffs with a lighthouse on the point.',
    waves: { swellH: 0.85, swellL: 66, chopH: 0.35, chopL: 14, windDeg: 100 },
    colors: { deep: '#0d3f66', shallow: '#3fb7b5', foam: '#fff4e8', sand: '#d9b27c', reefA: '#c07a50', reefB: '#e0b080' },
    course: { pts: [[-400, 0], [-250, -120], [0, -160], [250, -110], [420, 0], [380, 150], [200, 210], [0, 180], [-200, 230], [-380, 150]], length: 1450, hw: 28 },
    ramps: [{ s: 0.18, lat: -0.3 }, { s: 0.62, lat: 0.3 }],
    mega: { every: [30, 45], amp: 3.4 },
    places: [{ id: 'sunset-light', name: 'Lighthouse Point' }, { id: 'sunset-cave', name: 'Sea Cave' }],
  },
  jungle: {
    id: 'jungle', name: 'Jungle River', water: 'Jungle River', weather: 'day', seed: 41,
    desc: 'A narrow, flowing river through dense jungle. Duck under bridges and dodge floating logs.',
    waves: { swellH: 0.12, swellL: 40, chopH: 0.16, chopL: 9, windDeg: 0 },
    colors: { deep: '#1f4f45', shallow: '#6f8a48', foam: '#eef2e0', sand: '#7a6236', reefA: '#4a6a3a', reefB: '#7a6a4a' },
    tint: { horizon: '#d8f0d0', fog: '#bcd8b8' },
    course: { pts: [[0, -300], [150, -280], [200, -170], [120, -90], [200, 0], [330, 40], [330, 170], [200, 220], [100, 320], [-60, 300], [-120, 190], [-260, 200], [-330, 90], [-250, -20], [-300, -150], [-180, -250]], length: 1400, hw: 15 },
    ramps: [{ s: 0.4, lat: 0 }],
    mega: null,
    river: true, murk: 3, // muddy: the bottom only shows close to the banks
    places: [{ id: 'jungle-temple', name: 'Temple Ruins' }, { id: 'jungle-falls', name: 'Hidden Falls' }],
  },
  storm: {
    id: 'storm', name: 'Stormbreaker Ocean', water: 'Storm Coast', weather: 'storm', seed: 53,
    desc: 'Dark skies, lightning and huge rough waves. Only the brave race out here.',
    waves: { swellH: 1.3, swellL: 62, chopH: 0.6, chopL: 14, windDeg: 300 },
    colors: { deep: '#123241', shallow: '#3d7a7a', foam: '#e8eef2', sand: '#8c8a78', reefA: '#3a4a4a', reefB: '#5a6a6a' },
    course: { pts: [[0, -350], [300, -280], [400, -50], [300, 200], [80, 330], [-200, 300], [-380, 120], [-380, -150], [-220, -320]], length: 1600, hw: 32 },
    ramps: [],
    mega: { every: [18, 28], amp: 4.4 },
    places: [{ id: 'storm-eye', name: 'Eye of the Storm' }, { id: 'storm-light', name: 'Lost Lighthouse' }],
  },
  coral: {
    id: 'coral', name: 'Coral Island', water: 'Tropical Lagoon', weather: 'day', seed: 67,
    desc: 'Bright blue water over colourful reefs, with tiny islands and hidden passages.',
    waves: { swellH: 0.3, swellL: 52, chopH: 0.26, chopL: 12, windDeg: 60 },
    colors: { deep: '#0a6fa0', shallow: '#3ff0e0', foam: '#ffffff', reefA: '#ff6f91', reefB: '#ffc94a' },
    course: { pts: [[0, -280], [200, -260], [300, -120], [220, -20], [300, 100], [250, 250], [80, 280], [-20, 170], [-140, 280], [-290, 220], [-300, 40], [-200, -60], [-260, -200], [-130, -270]], length: 1300, hw: 24 },
    ramps: [{ s: 0.45, lat: 0.3 }],
    mega: null,
    reef: true,
    places: [{ id: 'coral-turtle', name: 'Turtle Reef' }, { id: 'coral-pirate', name: "Pirate's Passage" }],
  },
  arena: {
    id: 'arena', name: 'Stunt Arena', water: 'Stunt Arena', weather: 'day', seed: 79, arena: true,
    desc: 'A floating freestyle park with ramps, multiplier rings and giant wave launches.',
    waves: { swellH: 0.55, swellL: 46, chopH: 0.3, chopL: 12, windDeg: 140 },
    colors: { deep: '#0a5c8a', shallow: '#33d6d0', foam: '#ffffff', reefA: '#3fb8a8', reefB: '#f0d9a0' },
    mega: { every: [16, 24], amp: 4.6 },
    places: [{ id: 'arena-sky', name: 'Skyline Ramp' }, { id: 'arena-vip', name: 'VIP Barge' }],
  },
};
export const RACE_ENVS = ['paradise', 'coral', 'sunset', 'volcano', 'jungle', 'storm'];
export const ALL_ENVS = [...RACE_ENVS, 'arena'];

// ---------------------------------------------------------------- Builder
export class Environment {
  constructor(id, ctx) {
    this.def = ENVIRONMENTS[id];
    this.ctx = ctx; // { waves, physics, particles, quality }
    this.group = new THREE.Group();
    this.floating = []; // { obj, x, z, off, phase, collider }
    this.updaters = [];
    this.shells = [];
    this.places = [];
    this.rings = [];
    this.gates = [];
    this.disposables = [];
    this.islands = [];
    this.reefSeed = this.def.seed;
    this.rand = rng(this.def.seed);
    this.deco = rng(this.def.seed + 1000); // plants and trimmings, so that they never move the course
    this.planting = new Planting((m) => this.add(m));
    this.clear = []; // { x, z, r }: places where nothing grows
    this.time = 0;
    this.q = ctx.quality;
    this.density = this.q === 'high' ? 1 : this.q === 'medium' ? 0.7 : 0.4;
    this.build();
  }

  add(obj) {
    this.group.add(obj);
    obj.traverse((o) => {
      if (o.isInstancedMesh) this.disposables.push(o);
      if (o.isMesh || o.isPoints || o.isLine || o.isSprite) {
        const m = o.material, own = (d) => d && !d.userData.shared;
        if (!o.isSprite && own(o.geometry)) this.disposables.push(o.geometry);
        if (own(m)) this.disposables.push(...[m, m.map, m.emissiveMap].filter(Boolean));
      }
    });
    return obj;
  }

  build() {
    const d = this.def;
    const phys = this.ctx.physics;
    phys.clear();
    if (d.course) {
      this.track = new Track(d.course.pts, d.course.hw, d.course.length);
      const t = this.track;
      let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity, cx = 0, cz = 0;
      for (let i = 0; i < t.n; i++) {
        minX = Math.min(minX, t.x[i]); maxX = Math.max(maxX, t.x[i]);
        minZ = Math.min(minZ, t.z[i]); maxZ = Math.max(maxZ, t.z[i]);
        cx += t.x[i]; cz += t.z[i];
      }
      this.bbox = { minX, maxX, minZ, maxZ };
      this.center = { x: cx / t.n, z: cz / t.n };
      this.radius = Math.max(maxX - minX, maxZ - minZ) * 0.5 + 230;
      this.spawn = { x: t.x[0], z: t.z[0], yaw: Math.atan2(t.tx[0], t.tz[0]) };
    } else {
      this.bbox = { minX: -240, maxX: 240, minZ: -240, maxZ: 240 };
      this.center = { x: 0, z: 0 };
      this.radius = 235;
      this.spawn = { x: 0, z: -150, yaw: 0 };
    }

    // Course ramps first so the scenery builders can hide shells above them.
    if (this.track) {
      for (const r of d.ramps || []) {
        const i = this.track.indexAt(r.s * this.track.length);
        const p = this.track.offsetPoint(i, r.lat * this.track.halfWidth, { x: 0, z: 0 });
        this.addRamp(p.x, p.z, Math.atan2(this.track.tx[i], this.track.tz[i]), 12, 7, 2.6);
      }
    }
    const builders = { paradise: 'buildParadise', volcano: 'buildVolcano', sunset: 'buildSunset', jungle: 'buildJungle', storm: 'buildStorm', coral: 'buildCoral', arena: 'buildArena' };
    this[builders[d.id]]();
    if (this.track) {
      this.buildCourseMarkers();
      this.buildObstacles();
    }
    this.buildShells();
    this.plantIslands();
    this.buildHorizon();

    // Physical boundary.
    if (!d.river && !this.boundaryFn) {
      const cx = this.center.x, cz = this.center.z, R = this.radius;
      phys.boundary = (b) => {
        const dx = b.pos.x - cx, dz = b.pos.z - cz;
        const dist = Math.hypot(dx, dz);
        if (dist > R) {
          const nx = dx / dist, nz = dz / dist;
          b.pos.x = cx + nx * R; b.pos.z = cz + nz * R;
          const vn = b.vel.x * nx + b.vel.z * nz;
          if (vn > 0) { b.vel.x -= 1.5 * vn * nx; b.vel.z -= 1.5 * vn * nz; }
        }
      };
    } else if (this.boundaryFn) {
      phys.boundary = this.boundaryFn;
    }

    // Seabed / shallows map for the water shader.
    const size = this.q === 'high' ? 512 : this.q === 'medium' ? 384 : 256;
    const span = Math.max(this.bbox.maxX - this.bbox.minX, this.bbox.maxZ - this.bbox.minZ) + 700;
    this.depthRect = { x0: this.center.x - span / 2, z0: this.center.z - span / 2, size: span };
    this.depthTex = createDepthTexture(this.depthRect, (x, z) => this.seabed(x, z), size);
  }

  // [shallowness, reef]
  seabed(x, z) {
    let s = 0;
    for (const isl of this.islands) {
      const dx = x - isl.x, dz = z - isl.z;
      const d = Math.sqrt(dx * dx + dz * dz) - isl.r;
      const reach = isl.shelf ?? isl.r * 0.45 + 22;
      if (d < reach) s = Math.max(s, 1 - Math.max(0, d) / reach);
    }
    if (this.seabedExtra) s = Math.max(s, this.seabedExtra(x, z));
    let reef = 0;
    if (this.def.reef) {
      const n = fbm(x * 0.012, z * 0.012, this.reefSeed);
      reef = smooth(0.48, 0.62, n) * 0.95;
      s = Math.max(s, reef * 0.55);
    } else if (s > 0.3) {
      reef = smooth(0.55, 0.7, fbm(x * 0.03, z * 0.03, this.reefSeed)) * s * 0.6;
    }
    return [s, reef];
  }

  // ---------------------------------------------------------------- Common pieces
  island(x, z, r, h, opts = {}) {
    const ph = this.rand() * 10;
    // Radius (as a share of the shore's) and height above the sea.
    const line = [[0, h + 1.6], [0.28, h * 0.92 + 1.6], [0.55, h * 0.55 + 1.6], [0.74, 1.6], [0.86, 0.8], [1, 0.25], [1.08, -0.6], [1.35, -3], [9, -3]];
    const shore = (a) => r * (1 + 0.1 * Math.sin(a * 3 + ph) + 0.05 * Math.sin(a * 7 + ph * 2));
    const height = (dx, dz) => {
      const p = Math.hypot(dx, dz) / shore(Math.atan2(dz, dx));
      let i = 0;
      while (line[i + 1][0] < p) i++;
      const [p0, y0] = line[i], [p1, y1] = line[i + 1];
      const hills = smooth(0.8, 0.5, p), beach = smooth(0.7, 0.82, p) * smooth(1.05, 0.95, p);
      let y = y0 + (y1 - y0) * (p - p0) / (p1 - p0);
      y += hills * (fbm(dx * 0.07 + ph, dz * 0.07, 2) - 0.45) * h * 0.55 + beach * (fbm(dx * 0.16, dz * 0.16 + ph, 6) - 0.5) * 0.5;
      if (opts.rocky) y += hills * Math.abs(fbm(dx * 0.16 + ph, dz * 0.16, 8) - 0.5) * h * 1.1;
      return y;
    };
    const nu = byQuality(this.q, 28, 48, 80), nv = Math.round(byQuality(this.q, 9, 15, 24) * Math.min(1.5, 0.8 + r / 120));
    const g = ground(nu, nv, true, (u, v, o) => {
      const a = u * Math.PI * 2, d = 1.35 * Math.pow(v, 0.75) * shore(a);
      o.x = Math.cos(a) * d; o.z = Math.sin(a) * d; o.y = height(o.x, o.z);
    }, (vx, vy, vz, up, o) => {
      const p = Math.hypot(vx, vz) / shore(Math.atan2(vz, vx)), n = fbm(vx * 0.13 + ph, vz * 0.13, 5);
      o.sand = smooth(0.66, 0.76, p + (n - 0.5) * 0.22);
      o.grass = 1 - o.sand;
      const rock = Math.max(smooth(0.86, 0.7, up), opts.rocky ? smooth(0.35, 0.6, vy / (h + 1.6) + (n - 0.5) * 0.5) : 0) * (1 - o.sand * 0.7);
      o.rock = rock; o.sand *= 1 - rock; o.grass *= 1 - rock;
      const k = fbm(vx * 0.05, vz * 0.05 + ph, 9);
      o.shade = 0.78 + 0.44 * n;
      if (o.grass > 0.3) o.tint = [0.85 + 0.55 * k, 0.95 + 0.12 * k, 0.8 + 0.2 * k]; // drier and greener patches
    });
    const mat = groundMaterial({ tints: [opts.sand || '#f0dcaa', opts.grass || '#5b8f42', opts.rock || '#7a7266'], wet: 0.75 });
    const mesh = new THREE.Mesh(g, mat);
    mesh.position.set(x, 0, z);
    mesh.receiveShadow = true;
    mesh.castShadow = this.q === 'high';
    this.add(mesh);
    this.ctx.physics.addCircle(x, z, r * 0.96, { kind: 'island' });
    const isl = { x, z, r, h, shelf: opts.shelf, land: true, bare: opts.rocky, rock: opts.rock || '#7a7266', height: (wx, wz) => height(wx - x, wz - z), shore };
    this.islands.push(isl);
    return isl;
  }

  // Grass, ferns, bushes and flowers on the islands, and boulders along the shore.
  plantIslands() {
    const r = this.deco, share = gfx().plants, sets = { grass: [], fern: [], bush_leaf: [], bush_hibiscus: [] }, stones = new Map(), trees = [];
    const free = (x, z, d) => !this.clear.some((c) => (c.x - x) ** 2 + (c.z - z) ** 2 < (c.r + d) ** 2);
    const wild = this.def.id === 'storm' ? 0.25 : 1;
    for (const isl of this.islands) {
      if (!isl.land) continue;
      const area = Math.min(9000, Math.PI * isl.r * isl.r), big = 1 + smooth(25, 70, isl.r) * 0.7;
      if (!isl.bare && this.def.id !== 'arena') for (let k = 0; k < area * 0.0062 * (0.4 + 0.6 * share); k++) { // a small wood in the middle
        const a = r() * 6.28, d = isl.shore(a) * 0.56 * Math.sqrt(r()), x = isl.x + Math.cos(a) * d, z = isl.z + Math.sin(a) * d, it = { x, y: isl.height(x, z) - 0.3, z, rot: r() * 6.28, s: (0.42 + r() * 0.3) * big };
        if (isl.r > 14 && free(x, z, 3)) trees.push(it);
      }
      for (const [name, per, p0, p1, size, low] of [['grass', 0.16, 0.2, 0.8, 1.15, 0.32], ['fern', 0.022, 0.15, 0.66, 1.25, 0.4], ['bush_leaf', 0.02, 0.1, 0.7, 1.15, 0.38], ['bush_hibiscus', 0.011, 0.3, 0.72, 1.1, 0.45]]) {
        if (isl.bare && name === 'bush_hibiscus') continue;
        const n = area * per * share * wild * (isl.bare ? 0.45 : 1);
        for (let k = 0; k < n; k++) {
          const a = r() * Math.PI * 2, p = p0 + (p1 - p0) * Math.pow(r(), 0.6), d = p * isl.shore(a);
          const x = isl.x + Math.cos(a) * d, z = isl.z + Math.sin(a) * d, s = size * (0.7 + r() * 0.65) * (name === 'grass' ? 1 : big), rot = r() * 6.28;
          if (vnoise(x * 0.11, z * 0.11, name.length) < low || !free(x, z, 0.8)) continue; // in patches
          sets[name].push({ x, y: isl.height(x, z) - 0.05, z, s, rot, sy: 0.85 + r() * 0.35 });
        }
      }
      const list = stones.get(isl.rock) || stones.set(isl.rock, []).get(isl.rock);
      for (let k = 0; k < 2 + isl.r * 0.14; k++) {
        const a = r() * Math.PI * 2, d = (0.8 + r() * 0.17) * isl.shore(a), x = isl.x + Math.cos(a) * d, z = isl.z + Math.sin(a) * d, s = 0.3 + r() * r() * 1.3;
        const it = { x, y: isl.height(x, z) + s * 0.1, z, s, rot: r() * 6.28, rx: r() * 0.6, rz: r() * 0.6, sy: 0.75 };
        if (d < 0.95 * isl.r && free(x, z, s)) list.push(it);
      }
    }
    for (const name in sets) this.planting.plant(name, sets[name], { cell: 90, reach: 'plantReach', cast: this.q === 'high' && name !== 'grass' });
    this.planting.plant(['tree_b', 'tree_a'], trees, { cell: 170, far: 'tree_far', reach: 'lodTree', cast: this.q !== 'low' });
    for (const [tint, list] of stones) this.boulders(list, this.rockMat(tint));
  }

  rockMat(tint, opts = {}) { return groundMaterial({ tints: ['#d9c79a', opts.moss || '#6d7f45', tint], wet: opts.wet ?? 0.9, top: opts.moss ? 1 : 0, scale: [4, 3.2, opts.scale || 5], ...(opts.roughness ? { roughness: opts.roughness } : {}) }); }

  boulders(list, rock, cast = true) {
    ['rock_a', 'rock_b', 'rock_c'].forEach((name, k) => this.planting.plant(name, list.filter((_, i) => i % 3 === k), { rock, cell: 260, cast }));
  }

  // Broken stone behind a waterfall. rot: the direction in which it faces.
  cliff(x, z, rot, width, height, rock) {
    const fx = Math.sin(rot), fz = Math.cos(rot), r = this.deco, list = [];
    for (const [side, back, w, h] of [[0, 5.4, 0.62, 1.0], [-0.62, 3.6, 0.42, 1.12], [0.64, 3.9, 0.45, 1.05], [-1.12, 5.8, 0.42, 0.72], [1.15, 5.4, 0.4, 0.8], [-0.35, 10, 0.7, 1.12], [0.55, 10.5, 0.7, 0.98]]) {
      const s = width * w, y = -2;
      list.push({ x: x - fx * back * s / 5.5 + fz * side * width, y: y + (height * h - y) * 0.52, z: z - fz * back * s / 5.5 - fx * side * width, s, sy: (height * h - y) * 0.58 / s, rot: rot + (r() - 0.5) * 0.7 + (side > 0 ? 3.14 : 0) });
    }
    this.planting.plant('rock_stack', list, { rock, cell: 1e4 });
  }

  buildHorizon() {
    const d = this.def, look = {
      paradise: { colors: ['#4f8f58', '#7f9a6a'] }, coral: { colors: ['#5fa066', '#a0a878'], height: 0.7 }, arena: { colors: ['#4f8f58', '#7f9a6a'], height: 0.8 },
      volcano: { colors: ['#3d3a38', '#6a5a50'], height: 1.5 }, sunset: { colors: ['#8a5a4a', '#b07a5a'], height: 1.1, skip: (x, z) => z > this.center.z + 60 },
    }[d.id];
    if (look) this.add(horizonObject(this.center.x, this.center.z, this.radius + 420, this.deco, { ...look, light: this.ctx.lighting }));
  }

  palms(list) {
    if (!list.length) return;
    this.planting.plant(['palm_a', 'palm_b', 'palm_c'], list, { cell: 170, far: 'palm_far', reach: 'lodTree' });
  }

  palmsOnIsland(isl, count) {
    const list = [];
    for (let i = 0; i < count; i++) {
      const a = this.rand() * Math.PI * 2;
      const rr = isl.r * (0.45 + this.rand() * 0.4);
      list.push({ x: isl.x + Math.cos(a) * rr, y: isl.height(isl.x + Math.cos(a) * rr, isl.z + Math.sin(a) * rr) - 0.1, z: isl.z + Math.sin(a) * rr, rot: this.rand() * 6.28, s: 0.8 + this.rand() * 0.5 });
    }
    return list;
  }

  // Rocks that the riders can hit. Tall ones are upright columns.
  rocks(list, color = '#6f6a63', opts = {}) {
    if (!list.length) return;
    const rock = this.rockMat(color, opts), tall = [], low = [];
    for (const r of list) {
      const rx = this.rand(), rot = this.rand() * 6, rz = this.rand(), up = (r.sy || 1) >= 1.2;
      (up ? tall : low).push({ ...r, y: r.y ?? 0, rx: up ? (rx - 0.5) * 0.16 : rx, rz: up ? (rz - 0.5) * 0.16 : rz, rot });
      if (r.s > 1.2) this.ctx.physics.addCircle(r.x, r.z, r.s * (r.sx || 1) * 0.85, { kind: 'rock', top: (r.y ?? 0) + r.s * (r.sy || 1) * 0.8 });
    }
    this.boulders(low, rock);
    this.planting.plant('rock_stack', tall, { rock, cell: 260 });
    // Broken pieces at the foot of the columns.
    const r = this.deco, bits = [];
    for (const t of tall) for (let k = 0; k < 3; k++) {
      const a = r() * 6.28, s = t.s * (0.16 + r() * 0.2), d = t.s * 0.72;
      bits.push({ x: t.x + Math.cos(a) * d, y: s * 0.15, z: t.z + Math.sin(a) * d, s, rot: r() * 6, rx: r(), rz: r() });
    }
    this.boulders(bits, rock);
  }

  // Scatter islands away from the course.
  scatterIslands(count, rMin, rMax, opts = {}) {
    const t = this.track;
    const out = [];
    let tries = 0;
    while (out.length < count && tries++ < count * 60) {
      const x = this.center.x + (this.rand() - 0.5) * (this.radius * 2 - 60);
      const z = this.center.z + (this.rand() - 0.5) * (this.radius * 2 - 60);
      const r = rMin + this.rand() * (rMax - rMin);
      if (Math.hypot(x - this.center.x, z - this.center.z) > this.radius - r - 20) continue;
      if (t && t.distanceTo(x, z) < r * 1.15 + t.halfWidth + (opts.margin ?? 16)) continue;
      if (this.islands.some((i) => Math.hypot(i.x - x, i.z - z) < i.r + r + 18)) continue;
      out.push(this.island(x, z, r, opts.h ? opts.h * (0.6 + this.rand() * 0.8) : r * 0.25, opts));
    }
    return out;
  }

  // Largest island that fits inside the loop.
  innerIsland(scale = 0.75, opts = {}) {
    const t = this.track;
    let cx = this.center.x, cz = this.center.z;
    let min = Infinity;
    for (let i = 0; i < t.n; i += 3) min = Math.min(min, Math.hypot(t.x[i] - cx, t.z[i] - cz));
    const r = Math.max(20, (min - t.halfWidth - 20) * scale);
    return this.island(cx, cz, r, opts.h ?? r * 0.25, opts);
  }

  hut(x, z, rot, y = 1.2) {
    const g = model('hut');
    g.position.set(x, y, z);
    g.rotation.y = rot;
    this.add(g);
    this.clear.push({ x, z, r: 3.4 });
  }

  dock(x, z, rot, len = 30) {
    const n = Math.round(len / 5), list = [];
    for (let i = 0; i < n; i++) list.push({ x: x + Math.sin(rot) * i * len / n, z: z + Math.cos(rot) * i * len / n, rot, sz: len / n / 5 });
    this.planting.plant('dock', list, { cell: 1e4 });
    this.clear.push({ x, z, r: 3 });
    for (let i = 0; i <= len; i += 3) {
      this.ctx.physics.addCircle(x + Math.sin(rot) * i, z + Math.cos(rot) * i, 1.8, { kind: 'dock', top: 1.6 });
    }
  }

  lighthouse(x, z, y, scale = 1) {
    const g = model('lighthouse'), pivot = new THREE.Group();
    pivot.position.y = 23.9;
    for (const s of [0, Math.PI]) { const beam = beamObject(); beam.rotation.y = s; pivot.add(beam); }
    g.add(pivot);
    g.position.set(x, y, z);
    g.scale.setScalar(scale);
    this.add(g);
    this.clear.push({ x, z, r: 6 * scale });
    this.updaters.push((dt) => { pivot.rotation.y += dt * 0.8; pivot.visible = this.ctx.lighting?.night > 0 || this.ctx.lighting?.sunI < 1; });
    return g;
  }

  waterfall(x, y, z, rot, height, width) {
    const fall = waterfallObject(width, height + 0.5), u = fall.material.uniforms, L = this.ctx.lighting;
    if (L) u.uLight.value.set(L.sunColor).lerp(new THREE.Color(L.hemiSky), 0.5).multiplyScalar(Math.min(1.05, L.hemiI * 0.5 + L.sunI * 0.22));
    fall.position.set(x, y - 0.5, z);
    fall.rotation.y = rot;
    this.add(fall);
    const px = x, pz = z;
    const fx = Math.sin(rot), fz = Math.cos(rot);
    let acc = 0;
    this.updaters.push((dt, cam) => {
      u.uTime.value = this.time;
      if ((cam.x - x) ** 2 + (cam.z - z) ** 2 > 260 * 260) return;
      acc += dt * width * 3.4 * this.density;
      while (acc > 1) {
        acc -= 1;
        const o = (Math.random() - 0.5) * width;
        this.ctx.particles.emit(px + fz * o + fx * 1.8, y + 0.5, pz - fx * o + fz * 1.8,
          fx * 2 + (Math.random() - 0.5) * 2, 2 + Math.random() * 3, fz * 2 + (Math.random() - 0.5) * 2,
          1.4, 1.5, 4.5, 0.55, 1, 1, 1, 4, 0.8, P_SPRAY);
      }
    });
  }

  addRamp(x, z, yaw, len, width, height, color = '#ffd23f') {
    this.ctx.physics.addRamp(x, z, yaw, len, width, height);
    const grp = rampObject(len, width, height, color);
    grp.position.set(x, 0, z);
    grp.rotation.y = yaw;
    this.add(grp);
    return { x, z, yaw, len, height, top: { x: x + Math.sin(yaw) * len, z: z + Math.cos(yaw) * len } };
  }

  ring(x, y, z, yaw, r = 4) {
    const m = ringObject(r);
    m.position.set(x, y, z);
    m.rotation.y = yaw;
    this.add(m);
    const ring = { x, y, z, r, mesh: m, glow: m.material.userData.glow, nx: Math.sin(yaw), nz: Math.cos(yaw), cool: 0 };
    this.rings.push(ring);
    return ring;
  }

  place(id, x, z, r = 40) {
    const def = this.def.places.find((p) => p.id === id);
    this.places.push({ id, name: def ? def.name : id, x, z, r });
  }

  floatObj(obj, x, z, off, collider) {
    obj.position.set(x, 0, z);
    this.add(obj);
    this.floating.push({ obj, x, z, off, phase: this.rand() * 6.28, collider, rx: obj.rotation.x, rz: obj.rotation.z });
  }

  // ---------------------------------------------------------------- Course markers
  addBuoys(items) {
    const im = new THREE.InstancedMesh(geometryOf('buoy').solid, propMat(), items.length), col = new THREE.Color();
    items.forEach((it, k) => im.setColorAt(k, col.set(it.c)));
    im.castShadow = im.receiveShadow = true;
    im.frustumCulled = false; // they move with the waves
    this.add(im);
    this.buoys = { im, items, dummy: new THREE.Object3D() };
  }

  buildCourseMarkers() {
    const t = this.track;
    const hw = t.halfWidth;
    const spacing = this.q === 'low' ? 40 : 28;
    const items = [];
    for (let s = 0; s < t.length; s += spacing) {
      const i = t.indexAt(s);
      for (const side of [1, -1]) {
        const p = t.offsetPoint(i, side * (hw + 3), { x: 0, z: 0 });
        items.push({ x: p.x, z: p.z, c: (Math.round(s / spacing) + (side > 0 ? 0 : 1)) % 2 ? '#ff4d2e' : '#ffd23f' });
      }
    }
    this.addBuoys(items);
    for (const it of items) this.ctx.physics.addCircle(it.x, it.z, 0.55, { kind: 'buoy', top: 1.4, float: true, bounce: 0.6 });

    // Checkpoint gates (pylons) and the start/finish arch.
    const count = Math.max(6, Math.min(12, Math.round(t.length / 150)));
    for (let k = 0; k < count; k++) {
      const i = t.indexAt((k / count) * t.length);
      const g = new THREE.Group(), mat = propMaterial({}, true), tint = new THREE.Color(k === 0 ? '#ff3b2e' : '#08a4e0');
      const yaw = Math.atan2(t.tx[i], t.tz[i]);
      const pylons = new THREE.InstancedMesh(geometryOf('pylon').solid, mat, 2), at = new THREE.Matrix4();
      pylons.castShadow = pylons.receiveShadow = true;
      [1, -1].forEach((side, n) => {
        const p = t.offsetPoint(i, side * (hw + 1), { x: 0, z: 0 });
        pylons.setMatrixAt(n, at.makeRotationY(yaw).setPosition(p.x, 0.15, p.z));
        pylons.setColorAt(n, tint);
        this.ctx.physics.addCircle(p.x, p.z, 1.1, { kind: 'pylon', top: 6, bounce: 0.5 });
      });
      g.add(pylons);
      if (k === 0) {
        // Inflatable start/finish arch with a checkered banner.
        const c = t.offsetPoint(i, 0, { x: 0, z: 0 }), H = (hw + 1) * 0.45;
        const arch = archObject(hw + 2.4, H);
        arch.position.set(c.x, 0, c.z);
        arch.rotation.y = yaw;
        const banner = bannerObject(hw * 1.2, 2.6, (cg, w, h) => {
          const q = h / 5;
          for (let x = 0; x * q < w; x++) for (let y = 0; y < 5; y++) { cg.fillStyle = (x + y) % 2 ? '#14171c' : '#f6f7f8'; cg.fillRect(x * q, y * q, q + 1, q + 1); }
          cg.fillStyle = '#ffd23f'; cg.beginPath(); cg.moveTo(w * 0.27, 0); cg.lineTo(w * 0.77, 0); cg.lineTo(w * 0.73, h); cg.lineTo(w * 0.23, h); cg.fill();
          cg.fillStyle = '#14171c'; cg.font = `800 ${Math.round(h * 0.78)}px Oxanium, Arial`; cg.textAlign = 'center'; cg.textBaseline = 'middle'; cg.fillText('FINISH', w / 2, h * 0.55);
        });
        banner.position.set(c.x, H - 2.5, c.z);
        banner.rotation.y = yaw + Math.PI;
        g.add(arch, banner);
      }
      this.add(g);
      this.gates.push({ group: g, glow: mat.userData.glow, i });
    }
  }

  buildObstacles() {
    const t = this.track;
    const r = this.rand;
    const n = this.def.river ? 16 : 12;
    const rampS = (this.def.ramps || []).map((rp) => rp.s * t.length);
    for (let k = 0; k < n; k++) {
      const s = 160 + (k / n) * (t.length - 220) + (r() - 0.5) * 40;
      if (rampS.some((rs) => Math.abs(rs - s) < 50)) continue;
      const i = t.indexAt(s);
      const lat = (r() - 0.5) * 1.5 * t.halfWidth;
      const p = t.offsetPoint(i, lat, { x: 0, z: 0 });
      const kind = this.def.river ? (r() < 0.65 ? 'log' : 'crate') : ['log', 'barrel', 'crate', 'barrel'][k % 4];
      let obj, col;
      if (kind === 'log') {
        obj = model('log');
        obj.children[0].rotation.y = r() * Math.PI;
        col = this.ctx.physics.addCircle(p.x, p.z, 1.7, { kind: 'log', top: 0.5, float: true, bounce: 0.4 });
      } else if (kind === 'barrel') {
        obj = model('barrel');
        col = this.ctx.physics.addCircle(p.x, p.z, 0.7, { kind: 'barrel', top: 0.8, float: true, bounce: 0.6 });
      } else {
        obj = model('crate');
        col = this.ctx.physics.addCircle(p.x, p.z, 0.9, { kind: 'crate', top: 0.7, float: true, bounce: 0.5 });
      }
      this.floatObj(obj, p.x, p.z, 0.05, col);
    }
  }

  buildShells() {
    // A soft golden shine around each shell.
    const cv = document.createElement('canvas');
    cv.width = cv.height = 64;
    const cg = cv.getContext('2d'), shine = cg.createRadialGradient(32, 32, 0, 32, 32, 32);
    for (const [at, a] of [[0, 0.55], [0.35, 0.24], [0.7, 0.06], [1, 0]]) shine.addColorStop(at, `rgba(255,214,110,${a})`);
    cg.fillStyle = shine; cg.fillRect(0, 0, 64, 64);
    const glow = new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(cv), blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
    // Exactly five shells per location: top up with spots just off the racing line if needed.
    const spots = (this.shellSpots || []).filter(Boolean).slice(0, 5);
    const t = this.track;
    for (let k = 0; spots.length < 5; k++) {
      if (t) {
        const i = t.indexAt(((k * 0.23 + 0.1) % 1) * t.length);
        const p = t.offsetPoint(i, (k % 2 ? 1 : -1) * (t.halfWidth + 6), { x: 0, z: 0 });
        spots.push({ x: p.x, y: 1.5, z: p.z });
      } else {
        spots.push({ x: Math.cos(k) * 160, y: 1.5, z: Math.sin(k) * 160 });
      }
    }
    spots.forEach((sp, k) => {
      const g = model('shell');
      const halo = new THREE.Sprite(glow);
      halo.scale.setScalar(6);
      g.add(halo);
      g.position.set(sp.x, sp.y ?? 1.5, sp.z);
      this.add(g);
      this.shells.push({ id: `${this.def.id}-${k}`, x: sp.x, y: sp.y ?? 1.5, z: sp.z, obj: g, air: (sp.y ?? 1.5) > 3 });
    });
  }

  // Shell next to an island, on the side facing away from the course centre.
  shellBehind(isl, extra = 7, y = 1.5) {
    const dx = isl.x - this.center.x, dz = isl.z - this.center.z;
    const d = Math.hypot(dx, dz) || 1;
    return { x: isl.x + (dx / d) * (isl.r + extra), y, z: isl.z + (dz / d) * (isl.r + extra) };
  }

  // ---------------------------------------------------------------- Locations
  buildParadise() {
    const main = this.innerIsland(0.72, { h: 14 });
    const palms = this.palmsOnIsland(main, Math.round(46 * this.density));
    const extra = this.scatterIslands(9, 12, 30, { h: 6 });
    for (const i of extra) palms.push(...this.palmsOnIsland(i, Math.round(i.r * 0.35 * this.density) + 1));
    this.palms(palms);
    for (let k = 0; k < 5; k++) {
      const a = k * 0.5 + 0.4;
      const hx = main.x + Math.cos(a) * main.r * 0.7, hz = main.z + Math.sin(a) * main.r * 0.7;
      this.hut(hx, hz, -a - Math.PI / 2, main.height(hx, hz) + 0.25);
    }
    this.dock(main.x + main.r * 0.95, main.z, Math.PI / 2, 28);
    const rocks = [];
    for (const i of extra) for (let k = 0; k < 3; k++) { const a = this.rand() * 6.28; rocks.push({ x: i.x + Math.cos(a) * i.r, z: i.z + Math.sin(a) * i.r, s: 1 + this.rand() * 2 }); }
    this.rocks(rocks, '#8a8378');
    // Shipwreck in a cove behind the far islands.
    const far = extra.slice().sort((a, b) => Math.hypot(b.x - this.center.x, b.z - this.center.z) - Math.hypot(a.x - this.center.x, a.z - this.center.z))[0] || main;
    const wreckP = this.shellBehind(far, 16, 0);
    this.shipwreck(wreckP.x, wreckP.z);
    this.place('paradise-wreck', wreckP.x, wreckP.z);
    const lagoon = this.shellBehind(main, -main.r * 0.2, 0);
    this.place('paradise-lagoon', main.x, main.z, main.r + 30);
    void lagoon;
    this.shellSpots = [
      this.shellBehind(main, 8), wreckP && { x: wreckP.x + 8, y: 1.5, z: wreckP.z + 8 },
      ...extra.slice(0, 2).map((i) => this.shellBehind(i)),
      this.rampShellSpot(0),
    ].filter(Boolean);
  }

  rampShellSpot(k) {
    const r = this.ctx.physics.ramps[k];
    if (!r) return null;
    return { x: r.x + r.fx * (r.len + 14), y: r.height + 4.5, z: r.z + r.fz * (r.len + 14) };
  }

  shipwreck(x, z) {
    const g = model('shipwreck');
    g.position.set(x, 0, z);
    g.rotation.y = this.rand() * 6;
    this.add(g);
    this.ctx.physics.addCircle(x, z, 5, { kind: 'rock', top: 4 });
  }

  buildCoral() {
    const isles = this.scatterIslands(16, 8, 22, { h: 5, margin: 10 });
    const inner = this.innerIsland(0.5, { h: 8 });
    const palms = this.palmsOnIsland(inner, Math.round(20 * this.density));
    for (const i of isles) palms.push(...this.palmsOnIsland(i, Math.round(i.r * 0.3 * this.density) + 1));
    this.palms(palms);
    // Reef rocks poking out of the shallows.
    const rocks = [];
    for (let k = 0; k < 40 * this.density; k++) {
      const x = this.center.x + (this.rand() - 0.5) * this.radius * 1.8;
      const z = this.center.z + (this.rand() - 0.5) * this.radius * 1.8;
      if (this.track.distanceTo(x, z) < this.track.halfWidth + 8) continue;
      rocks.push({ x, z, y: -0.5, s: 0.8 + this.rand() * 1.6, sy: 0.6 });
    }
    this.rocks(rocks, '#e2a08e');
    // Pirate's passage: a narrow channel between two islands, with treasure shells.
    const [a, b] = isles;
    if (a && b) {
      this.place('coral-pirate', (a.x + b.x) / 2, (a.z + b.z) / 2);
      this.place('coral-turtle', isles[2] ? isles[2].x : inner.x, isles[2] ? isles[2].z : inner.z, 45);
    } else {
      this.place('coral-pirate', inner.x + 60, inner.z);
      this.place('coral-turtle', inner.x - 60, inner.z);
    }
    this.shellSpots = [
      this.shellBehind(inner, 6), ...isles.slice(0, 3).map((i) => this.shellBehind(i)), this.rampShellSpot(0),
    ].filter(Boolean);
  }

  buildSunset() {
    const t = this.track;
    const coastZ = this.bbox.maxZ + t.halfWidth + 45;
    const coast = (x) => coastZ + 26 * Math.sin(x / 90) + 12 * Math.sin(x / 37 + 1);
    this.coastLine = coast;
    const W = this.radius * 2 + 700, caveX = this.center.x - this.radius * 0.4;
    // Height of the cliff top, and of the land behind it.
    const crest = (x) => 34 + 16 * fbm(x * 0.012, 4.2, 3);
    const top = (x, dz) => crest(x) + fbm(x * 0.03, dz * 0.03, 9) * 6 - 3 + smooth(16, 200, dz) * 14;
    // Columns: closer together around the sea cave.
    const xs = [], step = W / byQuality(this.q, 120, 220, 400);
    for (let x = this.center.x - W / 2; x < this.center.x + W / 2; x += Math.abs(x - caveX) < 17 ? Math.min(step, byQuality(this.q, 2.4, 1.4, 0.9)) : step) xs.push(x);
    const face = byQuality(this.q, 9, 16, 24), back = [19, 24, 32, 46, 70, 110, 170, 250], rows = 2 + face + back.length;
    const lean = (x) => 9 * vnoise(x * 0.028, 2.2, 14) * smooth(8, 26, Math.abs(x - caveX)); // buttresses and bays
    const cave = (x, y) => { const m = 1 - ((x - caveX) / 11.5) ** 2; return m > 0 ? smooth(0, 2.5, 10.5 * Math.sqrt(m) - y + (vnoise(x * 0.6, y * 0.6, 4) - 0.5) * 2) : 0; };
    const ledgeAt = (x, y) => { // thick and thin layers, some hard, some soft, broken along the coast
      const layer = (y + 7 * vnoise(y * 0.13, 0.5, 15)) / 5.2 + fbm(x * 0.02, 1.5, 6) * 2, i = Math.floor(layer);
      return Math.pow(layer - i, 3) * (0.2 + 1.5 * vnoise(i * 3.7, x * 0.045, 16));
    };
    const crackAt = (x, y) => Math.pow(1 - Math.abs(2 * vnoise(x * 0.17 + y * 0.012, y * 0.02, 17) - 1), 7);
    const cleftAt = (x, y) => Math.pow(1 - Math.abs(2 * vnoise(x * 0.075, y * 0.012, 11) - 1), 4);
    const g = ground(xs.length - 1, rows, false, (u, v, o) => {
      const x = xs[Math.round(u * (xs.length - 1))], j = Math.round(v * rows);
      let dz, y;
      if (j < 2) { dz = [-34, -8][j]; y = [-7, -4][j]; } else if (j <= 2 + face) {
        // The face: hard and soft layers make ledges, water has cut clefts from top to bottom.
        const k = (j - 2) / face, H = top(x, 16);
        y = -2.5 + (H + 2.5) * k;
        const ledge = ledgeAt(x, y), cleft = cleftAt(x, y) + crackAt(x, y) * 0.45, rest = 1 - Math.pow(k, 4);
        dz = 16 * Math.pow(k, 1.6) + lean(x) + rest * (ledge * 4.6 + cleft * 9 * Math.min(1, k * 4) + (fbm(x * 0.16, y * 0.2, 13) - 0.4) * 4.5);
        dz = Math.max(k < 0.03 ? -1.5 : -0.4, dz) + cave(x, y) * 17;
      } else { dz = back[j - 3 - face]; y = top(x, dz); dz += lean(x) * smooth(60, 19, dz); }
      o.x = x; o.y = y; o.z = coast(x) + dz;
    }, (x, y, z, up, o, u, v) => {
      const dz = z - coast(x), n = fbm(x * 0.09, z * 0.09, 5), H = top(x, 16);
      const on = smooth(H - 3, H - 0.5, y + (n - 0.5) * 3) * smooth(0.45, 0.75, up);
      o.grass = on; o.rock = 1 - on;
      const band = vnoise(y * 0.42 + fbm(x * 0.02, 1.5, 6) * 4, 3.7, 21), warm = vnoise(y * 0.13 + x * 0.004, 8.1, 22);
      o.shade = (0.75 + 0.45 * n) * (on > 0.5 ? 1 : 0.7 + 0.55 * band);
      o.tint = on > 0.5 ? [0.9 + 0.5 * n, 1, 0.8] : [1.02, 0.84 + 0.3 * warm, 0.7 + 0.55 * warm];
      if (on < 0.5) o.shade *= (1 - 0.6 * cleftAt(x, y)) * (1 - 0.45 * crackAt(x, y)) * (1.08 - 0.5 * ledgeAt(x, y)); // shade in the clefts and under the ledges
      if (dz > 0 && v > 0.05 && Math.abs(x - caveX) < 13 && y < 12) o.shade *= 1 - 0.9 * smooth(0, 12, dz) * cave(x, y);
    });
    const coastRock = '#c4926c', cliffs = new THREE.Mesh(g, groundMaterial({ tiles: ['sand', 'grass', 'stone'], tints: ['#e8c58e', '#8a9a46', coastRock], wet: 2.4, scale: [4, 3.2, 12] }));
    cliffs.castShadow = cliffs.receiveShadow = true;
    this.add(cliffs);
    // Fallen blocks at the foot, bushes and trees along the edge.
    const dr = this.deco, fallen = [], bushes = [], tufts = [], trees = [];
    for (let k = 0; k < 150 * this.density; k++) {
      const x = this.center.x + (dr() - 0.5) * this.radius * 2.1, s = 0.6 + dr() * dr() * 3, it = { x, z: coast(x) + lean(x) * 0.6 + s * 0.5 + dr() * 1.5, y: 0, s, rot: dr() * 6, rx: dr(), rz: dr() };
      if (Math.abs(x - caveX) > 12) fallen.push(it);
    }
    const pillars = []; // buttresses that have come loose from the wall
    for (let x = this.center.x - this.radius; x < this.center.x + this.radius; x += dr() < 0.35 ? 9 : 45 + dr() * 110) {
      const s = 4 + dr() * 5.5, h = 9 + dr() * 20;
      if (Math.abs(x - caveX) > 24 && Math.abs(x - this.center.x - this.radius * 0.35) > 14) pillars.push({ x, y: h * 0.42, z: coast(x) + lean(x) * 0.5 + s * 0.95, s, sy: h * 0.62 / s, rot: dr() * 6, rz: (dr() - 0.5) * 0.12 });
    }
    this.planting.plant('rock_stack', pillars, { rock: this.rockMat('#a87c5a', { wet: 2.4, moss: '#8a9a46', scale: 9 }), cell: 260 });
    this.boulders(fallen, this.rockMat(coastRock, { wet: 1.6 }));
    for (let k = 0; k < 900 * gfx().plants; k++) {
      const x = this.center.x + (dr() - 0.5) * this.radius * 2.1, dz = 18.5 + Math.pow(dr(), 2) * 40, it = { x, z: coast(x) + dz + lean(x) * smooth(60, 19, dz), y: top(x, dz) - 0.25, rot: dr() * 6, s: 1.2 + dr() }, kind = dr();
      if (Math.hypot(x - this.center.x - this.radius * 0.35, dz - 22) < 9) continue;
      (kind < 0.6 ? tufts : kind < 0.9 ? bushes : trees).push(it);
    }
    this.planting.plant('grass', tufts, { cell: 90, reach: 'plantReach', cast: false });
    this.planting.plant('bush_leaf', bushes, { cell: 90, reach: 'plantReach' });
    this.planting.plant(['tree_b', 'tree_a'], trees.map((t) => ({ ...t, s: t.s * 0.5 })), { cell: 200, far: 'tree_far', reach: 'lodTree' });
    this.seabedExtra = (x, z) => Math.max(0, 1 - (coast(x) - z) / 45);
    const R = this.radius, cx = this.center.x, cz = this.center.z;
    this.boundaryFn = (b) => {
      const lim = coast(b.pos.x) - 3;
      if (b.pos.z > lim) { b.pos.z = lim; if (b.vel.z > 0) b.vel.z *= -0.5; }
      const dx = b.pos.x - cx, dz = b.pos.z - cz, dist = Math.hypot(dx, dz);
      if (dist > R) { b.pos.x = cx + dx / dist * R; b.pos.z = cz + dz / dist * R; const vn = (b.vel.x * dx + b.vel.z * dz) / dist; if (vn > 0) { b.vel.x -= 1.5 * vn * dx / dist; b.vel.z -= 1.5 * vn * dz / dist; } }
    };
    // Sea stacks.
    const stacks = [];
    for (let k = 0; k < 26; k++) {
      const x = cx + (this.rand() - 0.5) * R * 1.8;
      const z = cz + (this.rand() - 0.5) * R * 1.8;
      if (z > coast(x) - 10 || t.distanceTo(x, z) < t.halfWidth + 14) continue;
      stacks.push({ x, z, y: 2, s: 3 + this.rand() * 4, sy: 2.5 + this.rand() * 2 });
    }
    this.rocks(stacks, coastRock, { moss: '#8a9a46', wet: 2 });
    for (const s of stacks) this.islands.push({ x: s.x, z: s.z, r: s.s, shelf: 14 });
    const lx = cx + R * 0.35;
    this.lighthouse(lx, coast(lx) + 23 + lean(lx), top(lx, 23) + 0.4);
    this.place('sunset-light', lx, coast(lx) - 20);
    this.place('sunset-cave', caveX, coast(caveX) - 12, 30);
    const isles = this.scatterIslands(4, 10, 20, { h: 5, rocky: true, grass: '#8a9a46', rock: '#a07c60', sand: '#e8c58e' });
    this.palms(isles.flatMap((i) => this.palmsOnIsland(i, Math.round(4 * this.density) + 1)));
    this.shellSpots = [
      { x: caveX, y: 1.5, z: coast(caveX) - 4 }, { x: lx + 8, y: 1.5, z: coast(lx) - 8 },
      ...stacks.slice(0, 2).map((s) => ({ x: s.x + s.s + 4, y: 1.5, z: s.z })), this.rampShellSpot(1),
    ].filter(Boolean);
  }

  buildVolcano() {
    const t = this.track;
    let min = Infinity;
    for (let i = 0; i < t.n; i += 3) min = Math.min(min, Math.hypot(t.x[i] - this.center.x, t.z[i] - this.center.z));
    const R = Math.max(40, min - t.halfWidth - 18);
    const H = R * 1.15;
    // Height of the slope, cut by gullies that run down from the crater.
    const rim = R * 0.14, height = (x, z) => {
      const a = Math.atan2(z, x), d = Math.hypot(x, z) / (1 + 0.08 * Math.sin(a * 5) + 0.06 * (vnoise(x * 0.05, z * 0.05) - 0.5) * 2);
      if (d < rim) return H - 9 + (9 + 16 * (vnoise(Math.cos(a) * 2 + 5, Math.sin(a) * 2, 34) - 0.6)) * Math.pow(d / rim, 3);
      const u = Math.min(1, Math.max(0, (R * 1.25 - d) / (R * 1.11)));
      const gully = Math.abs(2 * vnoise(Math.cos(a) * 5 + 9, Math.sin(a) * 5 + d * 0.004, 31) - 1), fine = Math.abs(2 * vnoise(Math.cos(a) * 13, Math.sin(a) * 13 + d * 0.012, 32) - 1);
      const mid = Math.sin(Math.PI * Math.pow(u, 0.8));
      return -3 + Math.pow(u, 1.4) * (H + 3) + (d < R * 1.12 ? 1 : 0) * ((Math.pow(gully, 0.7) - 0.62) * R * 0.2 + (fine - 0.5) * R * 0.055 + (Math.abs(2 * vnoise(x * 0.05, z * 0.05, 33) - 1) - 0.4) * R * 0.05) * mid + (fbm(x * 0.08, z * 0.08, 2) - 0.5) * 3.5 * smooth(0.1, 0.2, u);
    };
    const g = ground(byQuality(this.q, 48, 90, 150), byQuality(this.q, 22, 38, 60), true, (u, v, o) => {
      const a = u * Math.PI * 2, d = 1.3 * R * Math.pow(v, 0.9);
      o.x = Math.cos(a) * d; o.z = Math.sin(a) * d; o.y = height(o.x, o.z);
    }, (x, y, z, up, o) => {
      const n = fbm(x * 0.06, z * 0.06, 5), d = Math.hypot(x, z);
      o.sand = smooth(0.9, 0.97, up) * smooth(9, 3, y) * 0.8; // black sand at the shore
      o.grass = smooth(0.8, 0.92, up) * smooth(4, 12, y) * smooth(H * 0.5, H * 0.3, y) * smooth(0.45, 0.6, n); // the first plants on the old flows
      o.rock = Math.max(0, 1 - o.sand - o.grass);
      const ash = smooth(H * 0.6, H * 0.95, y), a = Math.atan2(z, x), low = 1 - Math.abs(2 * vnoise(Math.cos(a) * 5 + 9, Math.sin(a) * 5 + d * 0.004, 31) - 1);
      o.shade = (0.7 + 0.75 * n) * (1 + ash * 0.5) * (1 - 0.45 * Math.pow(low, 3)); // darker in the gullies
      // Old grey flows and young black ones side by side, reddish cinders at the crater.
      const flow = smooth(0.35, 0.7, vnoise(Math.cos(a) * 4 + 3, Math.sin(a) * 4 + d * 0.012, 35)), red = Math.max(ash, 0.7 * smooth(0.5, 0.8, vnoise(x * 0.03, z * 0.03, 36)));
      o.shade *= 0.62 + 0.75 * flow;
      o.tint = [1 + red * 0.5, 1 + red * 0.06, 1 - red * 0.1];
      if (d < rim) o.shade *= 0.5;
    });
    const basalt = '#5a524d', volcano = new THREE.Mesh(g, groundMaterial({ tiles: ['sand', 'moss', 'rock'], tints: ['#3f3a38', '#5f7038', basalt], wet: 2, scale: [4, 5, 12] }));
    volcano.position.set(this.center.x, 0, this.center.z);
    volcano.receiveShadow = true;
    volcano.castShadow = this.q === 'high';
    this.add(volcano);
    this.ctx.physics.addCircle(this.center.x, this.center.z, R * 1.08, { kind: 'island' });
    this.islands.push({ x: this.center.x, z: this.center.z, r: R * 1.16, shelf: 30 });
    // Lava streams.
    // Crags on the ridges break the outline.
    const dr = this.deco, crags = [];
    for (let k = 0; k < 420 && crags.length < 80 * (0.5 + 0.5 * this.density); k++) {
      const a = dr() * 6.28, d = R * (0.16 + 0.85 * Math.sqrt(dr())), x = Math.cos(a) * d, z = Math.sin(a) * d, st = 5 / d, y = height(x, z);
      if (y < height(Math.cos(a - st) * d, Math.sin(a - st) * d) || y < height(Math.cos(a + st) * d, Math.sin(a + st) * d) || Math.abs(((a - 0.7 + 9.42) % 6.28) - 3.14) < 0.16) continue;
      const s = 2 + dr() * dr() * 6;
      crags.push({ x: this.center.x + x, y: y - s * 0.42, z: this.center.z + z, s, sx: 1.5 + dr(), sy: 0.9 + dr() * 0.5, rot: -a, rz: -0.75, rx: (dr() - 0.5) * 0.5 });
    }
    this.boulders(crags, this.rockMat('#6e635c', { wet: 2, scale: 9 }), this.q === 'high');
    const lavaMat = lavaMaterial(), feet = [];
    this.lavaMat = lavaMat;
    const streams = [];
    for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2 + this.rand(); streams.push([a, 0, 1], [a + 0.16, 0.34, 0.6], [a - 0.2, 0.55, 0.5]); } // each splits twice on the way
    streams.forEach(([a, from, size], k) => {
      const n = Math.round(byQuality(this.q, 32, 54, 84) * (1 - from)), pos = [], uv = [], idx = [], heat = [];
      let b = a;
      for (let s = 0; s <= n; s++) {
        // Lava seeks the lowest way down, so it runs in the gullies and gets wider towards the sea.
        const u = from + (1 - from) * s / n, rr = R * (0.1 + u * 1.05), step = 1.6 / rr;
        if (rr > rim) for (let i = 0; i < 6; i++) {
          const y = height(Math.cos(b) * rr, Math.sin(b) * rr), l = height(Math.cos(b - step) * rr, Math.sin(b - step) * rr), m = height(Math.cos(b + step) * rr, Math.sin(b + step) * rr);
          if (Math.min(l, m) < y - 0.05) b += (l < m ? -1 : 1) * step * (0.35 + 0.65 * (s < 6)); else break;
        }
        const w = size * smooth(from - 0.02, from + 0.08, u + 0.001) * (0.8 + 2.4 * u + 1.6 * Math.sqrt(u) * vnoise(u * 14, k * 7.1, 42)) * (1 + smooth(0.86, 1, u) * 0.9), cx = Math.cos(b), sz = Math.sin(b);
        for (let q = -2; q <= 2; q++) {
          const x = cx * rr - sz * w * q / 2, z = sz * rr + cx * w * q / 2;
          pos.push(this.center.x + x, height(x, z) + [-1.2, 0.8, 1.2, 0.8, -1.2][q + 2], this.center.z + z); uv.push(q / 4 * w / 5, -u * R * 1.1 / 7);
          const hot = [0, 0.75, 1, 0.75, 0][q + 2]; heat.push(hot, hot, hot);
          if (s < n && q < 2) { const i = s * 5 + q + 2; idx.push(i, i + 1, i + 5, i + 1, i + 6, i + 5); }
        }
        if (s === n && size === 1) feet.push({ x: this.center.x + cx * rr, z: this.center.z + sz * rr });
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      g.setAttribute('color', new THREE.Float32BufferAttribute(heat, 3));
      g.setIndex(idx); g.computeVertexNormals();
      this.add(new THREE.Mesh(g, lavaMat));
    });
    const pool = new THREE.CircleGeometry(rim * 0.8, 24);
    pool.setAttribute('color', new THREE.BufferAttribute(new Float32Array(pool.attributes.position.count * 3).fill(1), 3));
    const lake = new THREE.Mesh(pool, lavaMat);
    lake.rotation.x = -Math.PI / 2;
    lake.position.set(this.center.x, H - 5, this.center.z);
    this.add(lake);
    const glow = new THREE.PointLight('#ff6a2a', 3, R * 2.5, 1.2);
    glow.position.set(this.center.x, H + 6, this.center.z);
    this.group.add(glow);
    let acc = 0;
    this.updaters.push((dt, cam) => {
      lavaMat.emissiveIntensity = 1.5 + Math.sin(this.time * 2) * 0.3;
      if (lavaMat.emissiveMap) lavaMat.emissiveMap.offset.y = this.time * 0.035;
      // Steam where the lava runs into the sea.
      for (const f of feet) if (Math.random() < dt * 5 * this.density && (cam.x - f.x) ** 2 + (cam.z - f.z) ** 2 < 300 * 300) {
        this.ctx.particles.emit(f.x + (Math.random() - 0.5) * 6, 1, f.z + (Math.random() - 0.5) * 6, 1.5 + (Math.random() - 0.5) * 2, 3 + Math.random() * 3, (Math.random() - 0.5) * 2, 4, 3, 13, 0.3, 0.95, 0.93, 0.92, -0.4, 0.3, P_SMOKE);
      }
      acc += dt * 14 * this.density;
      while (acc > 1) {
        acc -= 1;
        this.ctx.particles.emit(this.center.x + (Math.random() - 0.5) * R * 0.2, H - 2, this.center.z + (Math.random() - 0.5) * R * 0.2,
          (Math.random() - 0.5) * 2 + 2, 6 + Math.random() * 4, (Math.random() - 0.5) * 2, 9, 12, 40, 0.5, 0.22, 0.2, 0.2, -0.3, 0.15, P_SMOKE);
        if (Math.random() < 0.15) this.ctx.particles.emit(this.center.x, H - 3, this.center.z, (Math.random() - 0.5) * 16, 18 + Math.random() * 10, (Math.random() - 0.5) * 16, 2.5, 1.5, 0.8, 1, 1, 0.45, 0.1, 9.8, 0.1, P_SPARK);
      }
    });
    // Narrow passages: rock pillars squeezing the course.
    const pillars = [];
    for (const s of [0.12, 0.38, 0.62, 0.86]) {
      const i = t.indexAt(s * t.length);
      for (const side of [1, -1]) {
        const pt = t.offsetPoint(i, side * (t.halfWidth * 0.62 + 6), { x: 0, z: 0 });
        pillars.push({ x: pt.x, z: pt.z, y: 3, s: 5, sy: 2.4 });
      }
    }
    const outer = [];
    for (let k = 0; k < 30; k++) {
      const x = this.center.x + (this.rand() - 0.5) * this.radius * 1.9;
      const z = this.center.z + (this.rand() - 0.5) * this.radius * 1.9;
      if (t.distanceTo(x, z) < t.halfWidth + 16 || Math.hypot(x - this.center.x, z - this.center.z) < R * 1.3) continue;
      outer.push({ x, z, y: 1, s: 3 + this.rand() * 6, sy: 1.2 + this.rand() * 1.5 });
    }
    this.rocks([...pillars, ...outer], basalt, { wet: 2.6 });
    for (const o of outer) this.islands.push({ x: o.x, z: o.z, r: o.s, shelf: 10 });
    // Waterfalls from the volcano flank (Lava Falls) and an arch.
    const wa = 0.7;
    const wx = this.center.x + Math.cos(wa) * R * 1.0, wz = this.center.z + Math.sin(wa) * R * 1.0;
    this.waterfall(wx, 0, wz, -wa + Math.PI / 2, 24, 10);
    this.cliff(wx, wz, -wa + Math.PI / 2, 10, 24, this.rockMat(basalt, { wet: 5, moss: '#5f7038' }));
    this.place('volcano-falls', wx + Math.cos(wa) * 20, wz + Math.sin(wa) * 20);
    const archA = outer[0] || { x: this.center.x + this.radius * 0.7, z: this.center.z };
    const arch = model('rock_arch', { rock: this.rockMat('#2c2a30', { wet: 2, roughness: 0.5 }) }); // obsidian shines
    arch.position.set(archA.x + 20, 0, archA.z);
    this.add(arch);
    this.ctx.physics.addCircle(archA.x + 10, archA.z, 2.6, { kind: 'rock' });
    this.ctx.physics.addCircle(archA.x + 30, archA.z, 2.6, { kind: 'rock' });
    this.place('volcano-arch', archA.x + 20, archA.z);
    this.shellSpots = [
      { x: archA.x + 20, y: 2, z: archA.z }, { x: wx + Math.cos(wa) * 6, y: 1.5, z: wz + Math.sin(wa) * 6 },
      ...outer.slice(1, 3).map((o) => ({ x: o.x + o.s + 4, y: 1.5, z: o.z })), this.rampShellSpot(0),
    ].filter(Boolean);
  }

  buildJungle() {
    const t = this.track;
    const hw = t.halfWidth;
    const span = this.radius * 2 + 200;
    const seg = this.q === 'low' ? 110 : this.q === 'medium' ? 150 : 200;
    const land = [], cell = span / seg, water = hw + 5.6;
    const bank = (x, z, d) => (d < hw + 1 ? -4 : d < hw + 9 ? -4 + smooth(hw + 1, hw + 9, d) * 6.5 : 2.5 + fbm(x * 0.02, z * 0.02, 4) * 6 * smooth(hw + 9, hw + 16, d) + smooth(hw + 9, hw + 40, d) * 3);
    let hint = -1;
    const dist = (x, z) => { hint = t.nearest(x, z, hint); return Math.hypot(t.x[hint] - x, t.z[hint] - z); };
    const g = ground(seg, seg, false, (u, v, o) => {
      let x = this.center.x + (u - 0.5) * span, z = this.center.z + (v - 0.5) * span;
      const d = dist(x, z), i = Math.round(v * seg) * (seg + 1) + Math.round(u * seg);
      const h = d < hw + 9 ? bank(x, z, d) : 2.5 + fbm(x * 0.02, z * 0.02, 4) * 6 + smooth(hw + 9, hw + 40, d) * 3;
      if (d > hw + 14 && (i % 7) === 0) land.push([x, h, z, d]);
      // Corners of the grid near the waterline move onto it, so the shore is a smooth line.
      let e = d;
      if (Math.abs(d - water) < cell * 0.5 && d > 1) { const k = water / d, cx = t.x[hint], cz = t.z[hint]; x = cx + (x - cx) * k; z = cz + (z - cz) * k; e = water; }
      o.x = x; o.y = bank(x, z, e); o.z = z;
    }, (x, y, z, up, o) => {
      const n = fbm(x * 0.09, z * 0.09, 1), wide = fbm(x * 0.03, z * 0.03, 8);
      o.sand = smooth(2.3, 1.0, y + (n - 0.5) * 1.6);
      o.rock = (1 - o.sand) * smooth(0.8, 0.62, up);
      o.grass = 1 - o.sand - o.rock;
      o.shade = 0.62 + 0.6 * n;
      if (o.grass > 0.4) o.tint = [0.75 + 0.8 * wide, 0.95 + 0.15 * wide, 0.8];
    });
    const soil = groundMaterial({ tiles: ['sand', 'moss', 'rock'], tints: ['#8a6a48', '#4f8038', '#6e6656'], wet: 0.9, scale: [5, 4, 7] });
    const river = new THREE.Mesh(g, soil);
    river.receiveShadow = true;
    this.add(river);
    const far = (x, z) => t.distanceTo(x, z), heightAt = (x, z) => bank(x, z, far(x, z));
    const ti = t.indexAt(0.08 * t.length);
    const tp = t.offsetPoint(ti, -(hw + 20), { x: 0, z: 0 });
    this.clear.push({ x: tp.x, z: tp.z, r: 15 });
    // Trees.
    const treeCount = Math.round(520 * this.density);
    const near = [], deep = [], palms = [];
    for (let k = 0; k < Math.min(treeCount, land.length); k++) {
      const [x, h, z, d] = land[Math.floor(this.rand() * land.length)];
      const tree = { x: x + (this.rand() - 0.5) * 6, y: h - 0.5, z: z + (this.rand() - 0.5) * 6, rot: this.rand() * 6.28, s: 0.7 + this.rand() * 0.7 + (d > hw + 50 ? 0.4 : 0) };
      if (Math.hypot(tree.x - tp.x, tree.z - tp.z) > 17) (d < hw + 45 ? near : deep).push(tree);
      if (d < hw + 30 && this.rand() < 0.2) palms.push({ x: x + 3, y: h - 0.3, z: z + 3, rot: this.rand() * 6, s: 0.9 });
    }
    // The jungle itself: a wall of trees and tall bushes behind the banks, and the canopy beyond.
    const wood = this.deco, thicket = [], many = 0.45 + 0.55 * gfx().plants;
    for (let k = 0; k < 2300 * many; k++) {
      const wall = k % 5 < 2, i = Math.floor(wood() * t.n), p = t.offsetPoint(i, (wood() < 0.5 ? 1 : -1) * (hw + (wall ? 15 + wood() * 26 : 42 + wood() * 95)), { x: 0, z: 0 });
      const x = p.x + (wood() - 0.5) * 6, z = p.z + (wood() - 0.5) * 6, d = far(x, z);
      if (d < hw + 14 || Math.hypot(x - tp.x, z - tp.z) < 19) continue;
      (d < hw + 45 ? near : deep).push({ x, y: bank(x, z, d) - 0.5, z, rot: wood() * 6.28, s: (d < hw + 45 ? 0.75 : 1.15) + wood() * 0.6 });
    }
    for (let k = 0; k < 1500 * many; k++) {
      const i = Math.floor(wood() * t.n), p = t.offsetPoint(i, (wood() < 0.5 ? 1 : -1) * (hw + 13 + wood() * 26), { x: 0, z: 0 }), d = far(p.x, p.z);
      if (d > hw + 12 && Math.hypot(p.x - tp.x, p.z - tp.z) > 17) thicket.push({ x: p.x, y: bank(p.x, p.z, d) - 0.3, z: p.z, rot: wood() * 6.28, s: 2.2 + wood() * 1.8, sy: 0.9 + wood() * 0.5 });
    }
    this.planting.plant('bush_leaf', thicket, { cell: 160, cast: false });
    this.planting.plant(['tree_a', 'tree_b', 'tree_c'], near, { cell: 100, far: 'tree_far', reach: 'lodTree', cast: this.q !== 'low' });
    this.planting.plant('tree_far', deep, { cell: 220, cast: false });
    this.palms(palms);
    // Undergrowth along both banks.
    const dr = this.deco, sets = { grass: [], fern: [], bush_leaf: [], bush_hibiscus: [], banana: [] }, stones = [];
    const kinds = [['grass', 0.42, 6.6, 9, 1.5], ['fern', 0.66, 7.5, 14, 1.7], ['bush_leaf', 0.86, 8.5, 20, 1.7], ['bush_hibiscus', 0.92, 8, 12, 1.4], ['banana', 1, 9.5, 18, 1.35]];
    for (let k = 0; k < 4600 * gfx().plants; k++) {
      const [name, , l0, l1, size] = kinds.find((q) => dr() < q[1]) || kinds[1];
      const i = Math.floor(dr() * t.n), side = dr() < 0.5 ? 1 : -1, lat = side * (hw + l0 + (l1 - l0) * dr()), p = t.offsetPoint(i, lat, { x: 0, z: 0 });
      const it = { x: p.x + (dr() - 0.5) * 3, z: p.z + (dr() - 0.5) * 3, rot: dr() * 6.28, s: size * (0.65 + dr() * 0.7) }, d = far(it.x, it.z);
      if (d < hw + l0 || Math.hypot(it.x - tp.x, it.z - tp.z) < 15) continue;
      it.y = bank(it.x, it.z, d) - 0.12;
      sets[name].push(it);
    }
    for (const name in sets) this.planting.plant(name, sets[name], { cell: 80, reach: 'plantReach', cast: this.q === 'high' && name !== 'grass' });
    for (let k = 0; k < 190 * this.density; k++) {
      const i = Math.floor(dr() * t.n), p = t.offsetPoint(i, (dr() < 0.5 ? 1 : -1) * (hw + 4.4 + dr() * 3), { x: 0, z: 0 }), s = 0.35 + dr() * dr() * 1.9, d = far(p.x, p.z);
      if (d > hw + 3.4 + s) stones.push({ x: p.x, y: Math.max(-0.4, bank(p.x, p.z, d)) + s * 0.1, z: p.z, s, sy: 0.75, rot: dr() * 6, rx: dr() * 0.5, rz: dr() * 0.5 });
    }
    const stone = this.rockMat('#7a7362', { moss: '#5f8a3c' });
    this.boulders(stones, stone);
    // River banks are solid; the current flows along the course.
    this.boundaryFn = (b) => {
      const i = t.nearest(b.pos.x, b.pos.z, b._ri ?? -1);
      b._ri = i;
      const lat = t.lateral(b.pos.x, b.pos.z, i);
      const lim = hw + 2.5;
      if (Math.abs(lat) > lim) {
        const s = Math.sign(lat);
        const nx = t.tz[i] * s, nz = -t.tx[i] * s;
        const pen = Math.abs(lat) - lim;
        b.pos.x -= nx * pen; b.pos.z -= nz * pen;
        const vn = b.vel.x * nx + b.vel.z * nz;
        if (vn > 0) {
          b.vel.x -= 1.4 * vn * nx; b.vel.z -= 1.4 * vn * nz;
          if (vn > 4 && (!b.events.hit || vn > b.events.hit.speed)) b.events.hit = { speed: vn, kind: 'bank' };
        }
      }
    };
    let ch = -1;
    this.ctx.physics.currentFn = (x, z, out) => {
      ch = t.nearest(x, z, ch);
      out.x = t.tx[ch] * 2.2; out.z = t.tz[ch] * 2.2;
      return out;
    };
    this.seabedExtra = (x, z) => {
      const d = t.distanceTo(x, z);
      return 0.35 + smooth(hw - 6, hw + 2, d) * 0.45;
    };
    // Bridges.
    for (const s of [0.22, 0.58, 0.83]) {
      const i = t.indexAt(s * t.length), br = model('bridge');
      br.position.set(t.x[i], 0, t.z[i]);
      br.rotation.y = Math.atan2(t.tx[i], t.tz[i]); // from bank to bank
      br.scale.x = (hw * 2 + 14) / 44;
      this.add(br);
    }
    // Waterfalls into the river.
    const falls = [];
    for (const s of [0.33, 0.7]) {
      const i = t.indexAt(s * t.length);
      const side = s < 0.5 ? 1 : -1;
      const pt = t.offsetPoint(i, side * (hw + 3), { x: 0, z: 0 });
      const at = t.offsetPoint(i, side * (hw + 5), { x: 0, z: 0 }), rot = Math.atan2(t.x[i] - at.x, t.z[i] - at.z); // faces the river
      this.waterfall(at.x, -0.5, at.z, rot, 14.5, 9);
      this.cliff(at.x, at.z, rot, 9, 14.5, stone);
      falls.push(pt);
    }
    this.place('jungle-falls', falls[1].x, falls[1].z, 30);
    // Temple ruins on a bank.
    for (let k = 0; k < 6; k++) this.rand();
    const temple = model('temple');
    temple.position.set(tp.x, heightAt(tp.x, tp.z) - 1.2, tp.z);
    temple.rotation.y = Math.atan2(t.x[ti] - tp.x, t.z[ti] - tp.z); // the stairs face the river
    this.add(temple);
    this.place('jungle-temple', tp.x, tp.z, 45);
    const sp = (s, lat, y = 1.5) => { const i = t.indexAt(s * t.length); const q = t.offsetPoint(i, lat, { x: 0, z: 0 }); return { x: q.x, y, z: q.z }; };
    this.shellSpots = [
      { x: falls[0].x, y: 1.5, z: falls[0].z }, sp(0.22, 0, 2), sp(0.5, hw * 0.8), sp(0.92, -hw * 0.8), this.rampShellSpot(0),
    ].filter(Boolean);
  }

  buildStorm() {
    const t = this.track;
    const rocks = [];
    for (let k = 0; k < 24; k++) {
      const x = this.center.x + (this.rand() - 0.5) * this.radius * 1.9;
      const z = this.center.z + (this.rand() - 0.5) * this.radius * 1.9;
      if (t.distanceTo(x, z) < t.halfWidth + 18) continue;
      rocks.push({ x, z, y: 1, s: 4 + this.rand() * 7, sy: 1.6 + this.rand() * 1.5 });
    }
    this.rocks(rocks, '#838c90', { moss: '#566548', wet: 4 });
    for (const r of rocks) this.islands.push({ x: r.x, z: r.z, r: r.s, shelf: 12 });
    const li = rocks[0] || { x: this.center.x + 200, z: this.center.z };
    const isl = this.island(li.x + 40, li.z + 40, 16, 6, { rocky: true, grass: '#5c6f50', sand: '#a09e8c', rock: '#838c90' });
    this.lighthouse(isl.x, isl.z, isl.height(isl.x, isl.z) - 0.2);
    this.place('storm-light', isl.x, isl.z, isl.r + 35);
    this.place('storm-eye', this.center.x, this.center.z, 50);
    // Big floating markers in the middle of the loop.
    const inner = this.innerIsland(0.35, { h: 4, rocky: true, grass: '#5c6f50', sand: '#a09e8c', rock: '#838c90' });
    this.shellSpots = [
      { x: this.center.x + inner.r + 10, y: 1.5, z: this.center.z }, this.shellBehind(isl, 8),
      ...rocks.slice(1, 3).map((r) => ({ x: r.x + r.s + 5, y: 1.5, z: r.z })),
      { x: this.center.x - inner.r - 10, y: 1.5, z: this.center.z },
    ];
  }

  buildArena() {
    const R = this.radius - 10;
    // Ring of buoys marking the arena.
    const n = 72;
    const col = new THREE.Color();
    const items = [];
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2;
      items.push({ x: Math.cos(a) * R, z: Math.sin(a) * R, c: k % 2 ? '#ff3fa4' : '#18d6ff' });
    }
    this.addBuoys(items);
    // Ramps: an outer ring of kickers and two big launchers.
    const ramps = [];
    // The giant Skyline Ramp launches across the middle of the arena (5-second airtime territory).
    ramps.push(this.addRamp(0, -100, 0, 26, 10, 9, '#ff3fa4'));
    ramps.push(this.addRamp(60, 40, Math.PI, 18, 9, 4.6, '#ff3fa4'));
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2;
      const x = Math.cos(a) * 130, z = Math.sin(a) * 130;
      ramps.push(this.addRamp(x, z, a + Math.PI, 12, 7, 2.6 + (k % 2) * 0.8, k % 2 ? '#18d6ff' : '#ffd23f'));
    }
    // Multiplier rings floating beyond ramp lips.
    for (const r of ramps) {
      const dx = Math.sin(r.yaw), dz = Math.cos(r.yaw);
      this.ring(r.top.x + dx * 12, r.height + 5.5, r.top.z + dz * 12, r.yaw, 4.5);
    }
    // Grandstand barges.
    const crowdCols = ['#ff4d2e', '#ffd23f', '#18d6ff', '#9dd31f', '#ff3fa4', '#ffffff'];
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
      const g = model('barge'), d = new THREE.Object3D();
      // The crowd: some sit, some cheer.
      const fans = [0, 1].map((v) => { const m = new THREE.InstancedMesh(geometryOf(v ? 'fan_b' : 'fan_a').solid, propMat(), 30); m.frustumCulled = false; g.add(m); return m; }), used = [0, 0];
      for (let i = 0; i < 60; i++) {
        const row = i % 4, v = i >= 56 ? 1 : (i >> 2) % 2, m = fans[v];
        d.position.set(-18 + (i * 0.6) % 36 + this.rand() * 0.5, 2.95 + row * 1.2, -3 + row * 2.2);
        d.rotation.y = (this.deco() - 0.5) * 0.7;
        d.scale.setScalar(0.92 + this.deco() * 0.16);
        d.updateMatrix();
        m.setMatrixAt(used[v], d.matrix);
        m.setColorAt(used[v]++, col.set(crowdCols[(i * 7) % crowdCols.length]));
      }
      g.position.set(Math.cos(a) * (R + 30), 0, Math.sin(a) * (R + 30));
      g.rotation.y = -a + Math.PI / 2; // the rows look at the arena
      this.add(g);
      this.updaters.push(() => { g.position.y = this.ctx.waves.heightAt(g.position.x, g.position.z) * 0.4; });
      if (k === 0) this.place('arena-vip', g.position.x * 0.85, g.position.z * 0.85, 30);
    }
    this.place('arena-sky', 0, -60, 24);
    const isl = [];
    for (let k = 0; k < 3; k++) {
      const a = k * 2.1 + 0.5;
      isl.push(this.island(Math.cos(a) * 330, Math.sin(a) * 330, 26, 7));
    }
    this.palms(isl.flatMap((i) => this.palmsOnIsland(i, Math.round(10 * this.density) + 2)));
    this.shellSpots = [
      { x: 0, y: 24, z: 0 }, { x: 60, y: 9, z: 10 }, this.rampShellSpot(2), this.rampShellSpot(5),
      { x: Math.cos(Math.PI / 4) * (R - 12), y: 1.5, z: Math.sin(Math.PI / 4) * (R - 12) },
    ].filter(Boolean);
  }

  // ---------------------------------------------------------------- Per-frame
  update(dt, cam) {
    this.time += dt;
    const waves = this.ctx.waves;
    for (const f of this.floating) {
      const h = waves.heightAt(f.x, f.z);
      f.obj.position.y = h + f.off;
      f.obj.rotation.x = f.rx + Math.sin(this.time * 1.3 + f.phase) * 0.12;
      f.obj.rotation.z = f.rz + Math.cos(this.time * 1.1 + f.phase) * 0.12;
      if (f.collider) f.collider.y = h;
    }
    if (this.buoys) {
      const { im, items, dummy } = this.buoys;
      const cx = cam.x, cz = cam.z;
      for (let k = 0; k < items.length; k++) {
        const it = items[k];
        const near = (it.x - cx) * (it.x - cx) + (it.z - cz) * (it.z - cz) < 260 * 260;
        const h = near ? waves.heightAt(it.x, it.z) : 0;
        dummy.position.set(it.x, h - 0.2, it.z);
        dummy.rotation.set(Math.sin(this.time * 1.7 + k) * 0.12, 0, Math.cos(this.time * 1.3 + k) * 0.12);
        dummy.updateMatrix();
        im.setMatrixAt(k, dummy.matrix);
      }
      im.instanceMatrix.needsUpdate = true;
    }
    for (const s of this.shells) {
      if (s.taken) continue;
      s.obj.rotation.y += dt * 2;
      s.obj.position.y = s.y + Math.sin(this.time * 2 + s.x) * 0.25 + (s.air ? 0 : Math.max(0, waves.heightAt(s.x, s.z)));
    }
    for (const r of this.rings) {
      r.cool = Math.max(0, r.cool - dt);
      r.glow.value = r.cool > 0 ? 2.5 : 0.7 + Math.sin(this.time * 4) * 0.3;
    }
    for (const u of this.updaters) u(dt, cam);
    this.planting.update(cam);
    tickScenery(this.time);
  }

  highlightGate(k) {
    this.gates.forEach((g, i) => { g.glow.value = i === k ? 1.1 + Math.sin(this.time * 6) * 0.4 : 0.1; });
  }

  dispose() {
    for (const d of this.disposables) d.dispose && d.dispose();
    if (this.depthTex) this.depthTex = null; // the water owns and disposes it
    this.group.removeFromParent();
  }
}
