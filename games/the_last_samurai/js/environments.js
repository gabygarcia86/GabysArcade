// Environment art: shared materials, a static batcher that merges props into a few draw calls per
// chunk, the prop library (houses, temples, trees, gates, walls...), terrain, sky, distant
// mountains, water, waterfalls, fire, smoke, grass and light shafts.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { G, xf, bend, taper, jitter } from './models.js';
import { DEG, rng, clamp, lerp, fbm2, smoothstep } from './utils.js';

// Uniforms shared by every animated material.
export const Shared = {
  time: { value: 0 },
  wind: { value: new THREE.Vector2(0.6, 0.2) },
  player: { value: new THREE.Vector3() },
};

// ------------------------------------------------------------------ materials
function injectSway(mat) {
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = Shared.time;
    shader.uniforms.uWind = Shared.wind;
    shader.uniforms.uPlayer = Shared.player;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aSway;\nuniform float uTime;\nuniform vec2 uWind;\nuniform vec3 uPlayer;')
      .replace('#include <project_vertex>', `
        vec4 mvPosition = vec4( transformed, 1.0 );
        #ifdef USE_INSTANCING
          mvPosition = instanceMatrix * mvPosition;
        #endif
        vec4 wPos = modelMatrix * mvPosition;
        float ph = wPos.x * 0.21 + wPos.z * 0.17;
        float wl = length(uWind);
        vec2 sway = uWind * (0.55 + 0.45 * sin(uTime * 1.3 + ph)) + vec2(sin(uTime * 2.3 + ph * 1.7), cos(uTime * 1.9 + ph * 1.3)) * 0.14 * (0.3 + wl);
        vec2 away = wPos.xz - uPlayer.xz;
        float pd = length(away);
        sway += (pd > 0.001 ? away / pd : vec2(0.0)) * smoothstep(1.4, 0.2, pd) * 0.7 * step(abs(wPos.y - uPlayer.y), 2.5);
        wPos.xz += sway * aSway;
        mvPosition = viewMatrix * wPos;
        gl_Position = projectionMatrix * mvPosition;`);
  };
  mat.customProgramCacheKey = () => 'tls-sway';
}

export function makeEnvMaterials(opts = {}) {
  const rough = opts.wet ? 0.32 : 0.9;
  const solid = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: rough, metalness: opts.wet ? 0.08 : 0 });
  const metal = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.4, metalness: 0.7 });
  const foliage = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.85, metalness: 0 });
  injectSway(foliage);
  const cloth = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.9, side: THREE.DoubleSide });
  injectSway(cloth);
  const glow = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  glow.color.setScalar(opts.glowBoost || 1.8);
  const ice = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.15, metalness: 0.1, transparent: true, opacity: 0.9 });
  return { solid, metal, foliage, cloth, glow, ice };
}

// ------------------------------------------------------------------ static batching
export class Batch {
  constructor(materials, chunk = 40, seed = 3) {
    this.materials = materials;
    this.chunk = chunk;
    this.buckets = new Map();
    this.r = rng(seed);
  }
  // geometry must already be in world space. color: hex or fn(nx,ny,nz,cx,cy,cz) -> hex.
  add(g, color, kind = 'solid', swayW = null, center = null, shade = 0.07) {
    const n = g.attributes.position.count;
    const pos = g.attributes.position, nor = g.attributes.normal;
    const col = new Float32Array(n * 3);
    const c = new THREE.Color();
    const fn = typeof color === 'function' ? color : null;
    if (!fn) c.set(color);
    for (let i = 0; i < n; i += 3) {
      if (fn) {
        const cx = (pos.getX(i) + pos.getX(i + 1) + pos.getX(i + 2)) / 3;
        const cy = (pos.getY(i) + pos.getY(i + 1) + pos.getY(i + 2)) / 3;
        const cz = (pos.getZ(i) + pos.getZ(i + 1) + pos.getZ(i + 2)) / 3;
        c.set(fn(nor.getX(i), nor.getY(i), nor.getZ(i), cx, cy, cz));
      }
      const f = 1 + (this.r() - 0.5) * shade * 2;
      for (let k = 0; k < 3; k++) {
        col[(i + k) * 3] = c.r * f; col[(i + k) * 3 + 1] = c.g * f; col[(i + k) * 3 + 2] = c.b * f;
      }
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setAttribute('aSway', new THREE.BufferAttribute(swayW || new Float32Array(n), 1));
    let cx = center ? center.x : pos.getX(0), cz = center ? center.z : pos.getZ(0);
    const key = `${kind}|${Math.floor(cx / this.chunk)},${Math.floor(cz / this.chunk)}`;
    let list = this.buckets.get(key);
    if (!list) this.buckets.set(key, (list = []));
    list.push(g);
  }
  build(shadows = true) {
    const group = new THREE.Group();
    group.name = 'static-batch';
    for (const [key, list] of this.buckets) {
      const kind = key.split('|')[0];
      const geo = mergeGeometries(list, false);
      if (!geo) continue;
      geo.computeBoundingSphere();
      const mesh = new THREE.Mesh(geo, this.materials[kind] || this.materials.solid);
      const castable = kind !== 'glow' && kind !== 'ice';
      mesh.castShadow = shadows && castable;
      mesh.receiveShadow = kind !== 'glow';
      mesh.matrixAutoUpdate = false;
      group.add(mesh);
    }
    for (const list of this.buckets.values()) list.forEach((g) => g.dispose());
    this.buckets.clear();
    return group;
  }
}

// A transform for one prop. Parts are authored in prop space (y up, front = +Z).
export class Prefab {
  constructor(batch, x, y, z, rotY = 0, scale = 1) {
    this.batch = batch;
    this.center = new THREE.Vector3(x, y, z);
    this.m = new THREE.Matrix4().compose(this.center, new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rotY), new THREE.Vector3(scale, scale, scale));
    this.rot = rotY;
    this.scale = scale;
  }
  add(g, color, kind = 'solid', sway = 0, swayH = 1) {
    let w = null;
    if (sway) {
      const p = g.attributes.position;
      w = new Float32Array(p.count);
      for (let i = 0; i < p.count; i++) w[i] = Math.pow(clamp(p.getY(i) / swayH, 0, 1), 1.5) * sway;
    }
    g.applyMatrix4(this.m);
    this.batch.add(g, color, kind, w, this.center);
    return this;
  }
  // World position of a local point.
  world(x, y, z) {
    return new THREE.Vector3(x, y, z).applyMatrix4(this.m);
  }
}

// ------------------------------------------------------------------ colour helpers
export const col = (hex, f = 1) => new THREE.Color(hex).multiplyScalar(f).getHex();
const mix = (a, b, t) => new THREE.Color(a).lerp(new THREE.Color(b), t).getHex();
// Moss or snow on upward faces.
export const capColor = (base, cap, threshold = 0.55) => (nx, ny) => (ny > threshold ? cap : base);

// ------------------------------------------------------------------ props
// Each prop returns collider info: { circle: r } or { box: [hw, hd] } in prop space, plus extras.
export const Props = {
  house(P, o = {}) {
    const w = o.w || 6, d = o.d || 5, h = o.h || 2.6;
    const r = rng(o.seed || 1);
    const char = o.burning || o.collapsed ? 0.55 : 1;
    const wood = col(o.wood || 0x5a3a24, char), dark = col(o.dark || 0x2e1f16, char);
    const plaster = col(o.plaster || 0xd8ccb0, o.burning ? 0.45 : o.collapsed ? 0.6 : 1);
    const stone = o.stone || 0x7a746a;
    const roofCol = col(o.roofColor || (o.roof === 'tile' ? 0x3a4048 : 0x8a7350), char);
    P.add(xf(G.box(w + 0.5, 0.45, d + 0.5), [0, 0.22, 0]), stone);
    P.add(xf(G.box(w + 0.1, 0.12, 1.1), [0, 0.5, d / 2 + 0.55]), wood);
    // Posts.
    const posts = [-w / 2, -w / 6, w / 6, w / 2];
    const postH = o.collapsed ? h * 0.6 : h;
    for (const px of posts) for (const pz of [-d / 2, d / 2]) {
      const tilt = o.collapsed ? r.range(-25, 25) : 0;
      P.add(xf(G.box(0.2, postH, 0.2), [px, 0.45 + postH / 2, pz], [tilt, 0, tilt * 0.5]), dark);
    }
    P.add(xf(G.box(0.16, h * 0.9, 0.16), [-w / 2 - 0.3, 0.45 + h * 0.45, d / 2 + 1.0]), dark);
    P.add(xf(G.box(0.16, h * 0.9, 0.16), [w / 2 + 0.3, 0.45 + h * 0.45, d / 2 + 1.0]), dark);
    if (!o.collapsed) {
      // Walls: wood lower band, plaster upper band, beams.
      for (const [sx, sz, ww, rot] of [[0, d / 2, w, 0], [0, -d / 2, w, 0], [w / 2, 0, d, 90], [-w / 2, 0, d, 90]]) {
        P.add(xf(G.box(ww - 0.15, h * 0.42, 0.1), [sx, 0.45 + h * 0.21, sz], [0, rot, 0]), wood);
        P.add(xf(G.box(ww - 0.15, h * 0.52, 0.08), [sx, 0.45 + h * 0.68, sz], [0, rot, 0]), plaster);
        P.add(xf(G.box(ww + 0.1, 0.14, 0.16), [sx, 0.45 + h * 0.44, sz], [0, rot, 0]), dark);
        P.add(xf(G.box(ww + 0.1, 0.16, 0.18), [sx, 0.45 + h, sz], [0, rot, 0]), dark);
      }
      // Shoji screens on the front, glowing when lit.
      // The screens sit between the mid beam (the sill) and the top beam. They used to overlap the
      // mid beam, whose front face shared their plane: a dark bar and z-fighting across the window.
      const shoji = o.lit ? 0xffc88a : mix(0xe8dcc0, plaster, 0.3);
      const winY0 = 0.45 + h * 0.44 + 0.07, winY1 = 0.45 + h - 0.08;
      const winH = winY1 - winY0, winY = (winY0 + winY1) / 2;
      for (const sx of [-w / 3, 0, w / 3]) {
        if (sx === 0 && o.door !== false) { P.add(xf(G.box(w / 3.6, h * 0.8, 0.12), [0, 0.45 + h * 0.4, d / 2 + 0.035]), o.burning ? 0xff7a2a : 0x14100c, o.burning ? 'glow' : 'solid'); continue; }
        P.add(xf(G.box(w / 4, winH, 0.06), [sx, winY, d / 2 + 0.05]), o.burning ? 0xff8a3a : shoji, o.lit || o.burning ? 'glow' : 'solid');
        for (let k = -1; k <= 1; k++) P.add(xf(G.box(0.03, winH, 0.08), [sx + k * w / 12, winY, d / 2 + 0.07]), dark);
        P.add(xf(G.box(w / 4, 0.03, 0.08), [sx, winY, d / 2 + 0.07]), dark);
      }
    }
    // Gable roof.
    const steep = o.roof === 'tile' ? 30 : 40;
    const thick = o.roof === 'tile' ? 0.16 : 0.42;
    const over = o.roof === 'tile' ? 0.9 : 0.7;
    const half = d / 2 + over;
    const slopeL = half / Math.cos(steep * DEG);
    const ridgeY = 0.45 + h + half * Math.tan(steep * DEG) * 0.95;
    const roofBase = 0.45 + h - over * Math.tan(steep * DEG) * 0.5;
    const drop = o.collapsed ? -1.2 : 0;
    for (const s of [1, -1]) {
      if (o.collapsed && s < 0 && r() < 0.5) continue;
      const tilt = o.collapsed ? r.range(-12, 12) : 0;
      const yy = (ridgeY + roofBase) / 2 + drop;
      P.add(xf(G.box(w + over * 2, thick, slopeL, 4, 1, 3), [0, yy, s * half / 2], [s * steep + tilt, 0, tilt * 0.4]), roofCol);
      if (o.roof === 'tile') {
        for (let k = 0; k < 6; k++) P.add(xf(G.box(0.08, 0.08, slopeL), [-w / 2 - over + (k + 0.5) * (w + over * 2) / 6, yy + 0.08, s * half / 2], [s * steep + tilt, 0, 0]), col(roofCol, 0.8));
      }
    }
    if (!o.collapsed) {
      P.add(xf(G.box(w + over * 2 + 0.2, thick * 1.4, thick * 1.6), [0, ridgeY + thick * 0.2, 0]), col(roofCol, o.roof === 'tile' ? 0.7 : 0.8));
      // Gable triangles.
      const tri = G.extrude([[-d / 2, 0], [d / 2, 0], [0, (ridgeY - 0.45 - h) * 0.98]], 0.1);
      P.add(xf(tri.clone(), [w / 2, 0.45 + h, 0], [0, 90, 0]), wood);
      P.add(xf(tri, [-w / 2, 0.45 + h, 0], [0, 90, 0]), wood);
      if (o.roof === 'tile') {
        for (const s of [1, -1]) P.add(xf(G.box(0.3, 0.4, 0.3), [s * (w / 2 + over), ridgeY + 0.3, 0], [0, 0, s * 20]), 0x2a2e34);
      }
    } else {
      for (let k = 0; k < 6; k++) P.add(xf(G.box(0.18, 0.18, r.range(1.5, 3)), [r.range(-w / 2, w / 2), 0.6, r.range(-d / 2, d / 2 + 1)], [r.range(-10, 10), r.range(0, 180), 0]), col(dark, 0.7));
    }
    const fires = [];
    const fs = o.fireScale || 1;
    if (o.burning && o.collapsed) {
      // The roof is down, so the flames sit on the rubble instead of up at the ridge.
      fires.push([0, 1.0, 0, 1.6 * fs], [w * 0.3, 0.8, d * 0.2, 1.2 * fs], [-w * 0.3, 0.8, -d * 0.2, 1.2 * fs]);
    } else if (o.burning) {
      fires.push([0, ridgeY - 0.2, 0.4, 1.6 * fs], [w * 0.3, ridgeY - 0.8, half * 0.6, 1.2 * fs], [-w * 0.3, 0.45 + h * 0.7, d / 2 + 0.2, 1.0 * fs]);
      if (r() < 0.6) fires.push([-w * 0.25, ridgeY - 0.6, -half * 0.5, 1.3 * fs]);
    }
    else if (o.collapsed && o.smoldering) fires.push([0, 0.9, 0, 1.0]);
    return { box: [w / 2 + 0.3, d / 2 + 0.4], fires, height: ridgeY, lights: o.burning ? [[0, h, d / 2 + 1.5]] : [] };
  },

  temple(P, o = {}) {
    const w = o.w || 14, d = o.d || 10, h = o.h || 4.2;
    const red = o.pillar || 0xa8322a, wood = 0x3a2418, plaster = 0xe6dccb, roof = o.roofColor || 0x343a42, stone = 0x8a857a, gold = 0xb8913a;
    P.add(xf(G.box(w + 2, 1.2, d + 2), [0, 0.6, 0]), stone);
    for (let i = 0; i < 4; i++) P.add(xf(G.box(4, 0.3, 0.6), [0, 0.15 + i * 0.3, d / 2 + 1 + (3 - i) * 0.6]), col(stone, 1.05));
    // Pillars.
    for (let i = 0; i <= 5; i++) for (const pz of [-d / 2, d / 2]) P.add(xf(G.cyl(0.22, 0.25, h, 8), [-w / 2 + (i * w) / 5, 1.2 + h / 2, pz]), red);
    for (let i = 1; i < 3; i++) for (const px of [-w / 2, w / 2]) P.add(xf(G.cyl(0.22, 0.25, h, 8), [px, 1.2 + h / 2, -d / 2 + (i * d) / 3]), red);
    // Walls set back behind the colonnade.
    P.add(xf(G.box(w - 1.6, h * 0.85, d - 1.6), [0, 1.2 + h * 0.43, -0.2]), plaster);
    P.add(xf(G.box(w - 1.5, 0.25, d - 1.5), [0, 1.2 + h * 0.86, -0.2]), wood);
    for (let i = 0; i < 5; i++) P.add(xf(G.box(0.2, h * 0.85, 0.1), [-w / 2 + 0.8 + i * (w - 1.6) / 4, 1.2 + h * 0.43, d / 2 - 1]), wood);
    P.add(xf(G.box(3, h * 0.7, 0.15), [0, 1.2 + h * 0.35, d / 2 - 0.95]), o.lit ? 0xffb86a : 0x1a120c, o.lit ? 'glow' : 'solid');
    P.add(xf(G.box(w + 0.6, 0.4, d + 0.6), [0, 1.2 + h + 0.2, 0]), red);
    // Two-tier hip roof made of stretched pyramids with up-turned corners.
    const tier = (y, sw, sd, hh) => {
      P.add(xf(G.cone(Math.SQRT1_2, 1, 4), [0, y + hh / 2, 0], [0, 45, 0], [sw, hh, sd]), roof);
      P.add(xf(G.box(sw * 0.72, 0.25, sd * 0.72), [0, y - 0.05, 0]), col(roof, 0.8));
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) P.add(xf(G.cone(0.25, 0.9, 4), [sx * sw * 0.36, y + 0.15, sz * sd * 0.36], [sz * 35, 0, -sx * 35]), col(roof, 0.9));
    };
    tier(1.2 + h + 0.4, w + 5, d + 5, 3.2);
    P.add(xf(G.box(w * 0.55, 1.2, d * 0.45), [0, 1.2 + h + 3.4, 0]), red);
    tier(1.2 + h + 4.0, w * 0.75, d * 0.7, 2.4);
    P.add(xf(G.box(w * 0.5, 0.35, 0.35), [0, 1.2 + h + 6.3, 0]), col(roof, 0.7));
    for (const sx of [-1, 1]) P.add(xf(G.cone(0.25, 0.9, 5), [sx * w * 0.25, 1.2 + h + 6.7, 0], [0, 0, sx * -25]), gold, 'metal');
    return { box: [w / 2 + 1, d / 2 + 1], height: h + 8 };
  },

  pagoda(P, o = {}) {
    const tiers = o.tiers || 5, base = o.base || 7;
    const roof = o.roofColor || 0x343a42, body = o.body || 0xa8322a, wall = 0xe6dccb, stone = 0x8a857a;
    P.add(xf(G.box(base + 1.5, 1, base + 1.5), [0, 0.5, 0]), stone);
    let y = 1;
    for (let i = 0; i < tiers; i++) {
      const s = base * (1 - i * 0.12), bh = i === 0 ? 2.6 : 1.6;
      P.add(xf(G.box(s * 0.62, bh, s * 0.62), [0, y + bh / 2, 0]), wall);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) P.add(xf(G.box(0.25, bh, 0.25), [sx * s * 0.31, y + bh / 2, sz * s * 0.31]), body);
      P.add(xf(G.box(s * 0.66, 0.3, s * 0.66), [0, y + bh, 0]), body);
      P.add(xf(G.cone(Math.SQRT1_2, 1, 4), [0, y + bh + 0.55, 0], [0, 45, 0], [s * 1.15, 1.1, s * 1.15]), roof);
      P.add(xf(G.box(s * 0.85, 0.2, s * 0.85), [0, y + bh + 0.05, 0]), col(roof, 0.75));
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) P.add(xf(G.cone(0.18, 0.7, 4), [sx * s * 0.55, y + bh + 0.15, sz * s * 0.55], [sz * 35, 0, -sx * 35]), col(roof, 0.9));
      y += bh + 0.9;
    }
    P.add(xf(G.cyl(0.08, 0.12, 4, 6), [0, y + 2, 0]), 0xb8913a, 'metal');
    for (let i = 0; i < 6; i++) P.add(xf(G.cyl(0.28 - i * 0.02, 0.28 - i * 0.02, 0.08, 8), [0, y + 0.7 + i * 0.45, 0]), 0xb8913a, 'metal');
    return { box: [base * 0.4, base * 0.4], height: y + 4 };
  },

  torii(P, o = {}) {
    const w = o.w || 4.6, h = o.h || 4.4;
    const red = o.color || 0xb3261e, black = 0x16120f;
    for (const sx of [-1, 1]) {
      P.add(xf(G.cyl(0.2, 0.24, h, 10), [sx * w / 2, h / 2, 0], [0, 0, sx * -2]), red);
      P.add(xf(G.cyl(0.3, 0.3, 0.5, 10), [sx * w / 2, 0.25, 0]), black);
    }
    P.add(xf(G.box(w + 0.8, 0.28, 0.3), [0, h * 0.78, 0]), red);
    // Kasagi: the top beam curves up at the ends.
    const pts = [];
    const L = w / 2 + 1.3;
    for (let i = 0; i <= 10; i++) { const x = -L + (2 * L * i) / 10; pts.push([x, 0.16 * Math.pow(Math.abs(x) / L, 2.5)]); }
    for (let i = 10; i >= 0; i--) { const x = -L + (2 * L * i) / 10; pts.push([x * 0.96, -0.42 + 0.22 * Math.pow(Math.abs(x) / L, 2.5)]); }
    P.add(xf(G.extrude(pts, 0.45), [0, h + 0.32, 0]), red);
    pts.length = 0;
    for (let i = 0; i <= 10; i++) { const x = -L - 0.1 + (2 * (L + 0.1) * i) / 10; pts.push([x, 0.2 * Math.pow(Math.abs(x) / L, 2.5) + 0.02]); }
    for (let i = 10; i >= 0; i--) { const x = -L - 0.1 + (2 * (L + 0.1) * i) / 10; pts.push([x, 0.2 * Math.pow(Math.abs(x) / L, 2.5) - 0.16]); }
    P.add(xf(G.extrude(pts, 0.55), [0, h + 0.5, 0]), black);
    P.add(xf(G.box(0.3, h * 0.2, 0.25), [0, h * 0.89, 0]), red);
    if (o.plaque !== false) P.add(xf(G.box(0.6, 0.8, 0.12), [0, h * 0.92, 0.15]), black);
    return { circles: [[-w / 2, 0, 0.35], [w / 2, 0, 0.35]], height: h };
  },

  stoneLantern(P, o = {}) {
    const s = o.size || 1, stone = o.stone || 0x8f8a80;
    P.add(xf(G.cyl(0.38 * s, 0.42 * s, 0.18 * s, 6), [0, 0.09 * s, 0]), stone);
    P.add(xf(G.cyl(0.12 * s, 0.15 * s, 0.75 * s, 8), [0, 0.55 * s, 0]), stone);
    P.add(xf(G.cyl(0.32 * s, 0.24 * s, 0.14 * s, 6), [0, 0.98 * s, 0]), stone);
    P.add(xf(G.box(0.4 * s, 0.36 * s, 0.4 * s), [0, 1.23 * s, 0]), stone);
    P.add(xf(G.box(0.24 * s, 0.22 * s, 0.42 * s), [0, 1.23 * s, 0]), o.lit === false ? 0x1a1612 : 0xffbe6a, o.lit === false ? 'solid' : 'glow');
    P.add(xf(G.box(0.42 * s, 0.22 * s, 0.24 * s), [0, 1.23 * s, 0]), o.lit === false ? 0x1a1612 : 0xffbe6a, o.lit === false ? 'solid' : 'glow');
    P.add(xf(G.cone(0.5 * s, 0.34 * s, 6), [0, 1.58 * s, 0]), stone);
    P.add(xf(G.sph(0.08 * s, 6, 4), [0, 1.8 * s, 0]), stone);
    if (o.moss) P.add(xf(G.cone(0.48 * s, 0.1 * s, 6), [0, 1.67 * s, 0]), o.moss);
    if (o.snow) P.add(xf(G.cone(0.46 * s, 0.14 * s, 6), [0, 1.7 * s, 0]), 0xf2f5fa);
    return { circle: 0.4 * s, light: o.lit === false ? null : [0, 1.23 * s, 0], height: 1.8 * s };
  },

  paperLantern(P, o = {}) {
    const c = o.color || 0xd8361e;
    const y = o.hang ?? 2.4;
    if (o.post !== false) {
      P.add(xf(G.box(0.12, y + 0.4, 0.12), [0, (y + 0.4) / 2, 0]), 0x2e1f16);
      P.add(xf(G.box(0.7, 0.08, 0.08), [0.3, y + 0.35, 0]), 0x2e1f16);
    }
    const lx = o.post !== false ? 0.55 : 0;
    P.add(xf(G.sph(0.24, 8, 6), [lx, y - 0.1, 0], [0, 0, 0], [1, 1.35, 1]), c, 'glow');
    P.add(xf(G.cyl(0.14, 0.14, 0.07, 8), [lx, y + 0.24, 0]), 0x111111);
    P.add(xf(G.cyl(0.14, 0.14, 0.07, 8), [lx, y - 0.44, 0]), 0x111111);
    return { circle: 0.2, light: [lx, y - 0.1, 0] };
  },

  pine(P, o = {}) {
    const r = rng(o.seed || 5);
    const s = o.size || 1;
    const bark = o.bark || 0x4a3a2e, leaf = o.leaf || 0x2f4a2c, snow = o.snow;
    const lean = r.range(-14, 14), lean2 = r.range(-10, 10);
    const th = 3.2 * s;
    P.add(xf(taper(G.cyl(0.2 * s, 0.28 * s, th, 7, 2), 1, 0.7), [0, th / 2, 0], [0, 0, lean]), bark);
    const top = P.world ? null : null;
    const tx = -Math.sin(lean * DEG) * th, ty = Math.cos(lean * DEG) * th;
    P.add(xf(taper(G.cyl(0.13 * s, 0.2 * s, 2.4 * s, 6), 1, 0.6), [tx - Math.sin(lean2 * DEG) * 1.1 * s, ty + 1.1 * s, 0], [0, 0, lean2]), bark);
    const clouds = o.clouds || 5;
    for (let i = 0; i < clouds; i++) {
      const a = r.range(0, Math.PI * 2), d = r.range(0.6, 1.9) * s;
      const cy = ty * 0.62 + i * 0.55 * s + r.range(0, 0.4);
      const cx = tx * (cy / ty) + Math.cos(a) * d, cz = Math.sin(a) * d;
      const sc = [r.range(1.1, 1.7) * s, r.range(0.38, 0.5) * s, r.range(0.9, 1.3) * s];
      if (i > 0) P.add(xf(G.box(0.09 * s, 0.09 * s, d), [cx * 0.5 + tx * 0.25, cy - 0.25 * s, cz * 0.5], [0, -a / DEG + 90, 0]), bark);
      P.add(xf(jitter(G.ico(1, 1), 0.18, r.int(1, 99)), [cx, cy, cz], [0, r.range(0, 180), 0], sc), col(leaf, r.range(0.85, 1.15)), 'foliage', 0.25, 9);
      if (snow) P.add(xf(G.ico(0.95, 1), [cx, cy + sc[1] * 0.45, cz], [0, 0, 0], [sc[0] * 0.92, sc[1] * 0.55, sc[2] * 0.92]), 0xf0f4fa, 'foliage', 0.25, 9);
    }
    return { circle: 0.35 * s, height: th + 2 * s };
  },

  fir(P, o = {}) {
    const r = rng(o.seed || 9);
    const s = o.size || 1;
    const leaf = o.leaf || 0x26402e, snow = o.snow;
    P.add(xf(G.cyl(0.14 * s, 0.22 * s, 2 * s, 6), [0, 1 * s, 0]), 0x3a2c22);
    for (let i = 0; i < 4; i++) {
      const rr = (1.9 - i * 0.4) * s, hh = (2.2 - i * 0.25) * s, y = (1.3 + i * 1.35) * s;
      P.add(xf(jitter(G.cone(rr, hh, 8), 0.12 * s, r.int(1, 99)), [0, y + hh / 2, 0], [0, r.range(0, 60), 0]), col(leaf, r.range(0.9, 1.1)), 'foliage', 0.2, 9 * s);
      if (snow) P.add(xf(G.cone(rr * 0.75, hh * 0.45, 8), [0, y + hh * 0.66, 0], [0, r.range(0, 60), 0]), 0xf2f6fb, 'foliage', 0.2, 9 * s);
    }
    return { circle: 0.4 * s, height: 7 * s };
  },

  blossomTree(P, o = {}) {
    const r = rng(o.seed || 13);
    const s = o.size || 1;
    const bark = o.bark || 0x3a2a26;
    const leaves = o.leaves || [0xf3a6c0, 0xf7bfd2, 0xe98aaa, 0xfad3e0];
    const th = 2.2 * s;
    P.add(xf(taper(G.cyl(0.22 * s, 0.34 * s, th, 7, 2), 1, 0.75), [0, th / 2, 0], [0, 0, r.range(-8, 8)]), bark);
    const branches = o.branches || 5;
    for (let i = 0; i < branches; i++) {
      const a = (i / branches) * Math.PI * 2 + r.range(-0.3, 0.3);
      const len = r.range(1.4, 2.4) * s, up = r.range(25, 55);
      const ex = Math.cos(a) * len * Math.cos(up * DEG), ez = Math.sin(a) * len * Math.cos(up * DEG), ey = th + Math.sin(up * DEG) * len;
      const g = taper(G.cyl(0.07 * s, 0.14 * s, len, 5), 1, 0.5);
      g.translate(0, len / 2, 0);
      const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(ex, ey - th, ez).normalize());
      g.applyQuaternion(q); g.translate(0, th - 0.2, 0);
      P.add(g, bark);
      for (let k = 0; k < 2; k++) {
        const sc = r.range(0.9, 1.4) * s;
        P.add(xf(jitter(G.ico(1, 1), 0.2, r.int(1, 999)), [ex + r.range(-0.5, 0.5) * s, ey + r.range(-0.1, 0.5) * s, ez + r.range(-0.5, 0.5) * s], [0, 0, 0], [sc * 1.2, sc * 0.75, sc * 1.1]), r.pick(leaves), 'foliage', 0.22, 6 * s);
      }
    }
    P.add(xf(jitter(G.ico(1.3 * s, 1), 0.2, r.int(1, 999)), [0, th + 1.6 * s, 0], [0, 0, 0], [1.3, 0.8, 1.3]), r.pick(leaves), 'foliage', 0.22, 6 * s);
    return { circle: 0.4 * s, height: th + 3 * s, canopy: [0, th + 1.4 * s, 0, 2.6 * s] };
  },

  bareTree(P, o = {}) {
    const r = rng(o.seed || 21);
    const s = o.size || 1;
    const bark = o.bark || 0x1f1a17;
    const th = 3 * s;
    P.add(xf(taper(G.cyl(0.18 * s, 0.32 * s, th, 6, 2), 1, 0.6), [0, th / 2, 0], [0, 0, r.range(-10, 10)]), bark);
    for (let i = 0; i < 5; i++) {
      const a = r.range(0, Math.PI * 2), len = r.range(1, 2.2) * s, up = r.range(20, 60);
      const g = taper(G.cyl(0.04 * s, 0.1 * s, len, 4), 1, 0.3);
      g.translate(0, len / 2, 0);
      const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(Math.cos(a) * Math.cos(up * DEG), Math.sin(up * DEG), Math.sin(a) * Math.cos(up * DEG)));
      g.applyQuaternion(q); g.translate(0, th * r.range(0.6, 0.95), 0);
      P.add(g, bark);
    }
    const fires = o.burning ? [[0, th * 0.8, 0, 1.4], [0.6 * s, th * 0.6, 0.3, 0.9]] : [];
    return { circle: 0.35 * s, fires, height: th + 1.5 };
  },

  bush(P, o = {}) {
    const r = rng(o.seed || 31);
    const s = o.size || 1;
    for (let i = 0; i < 3; i++) P.add(xf(jitter(G.ico(0.55 * s, 1), 0.12, r.int(1, 99)), [r.range(-0.4, 0.4) * s, 0.35 * s + i * 0.1, r.range(-0.4, 0.4) * s], [0, 0, 0], [1.2, 0.8, 1.1]), col(o.color || 0x3a5a32, r.range(0.85, 1.15)), 'foliage', 0.25, 1.2 * s);
    if (o.flowers) for (let i = 0; i < 6; i++) P.add(xf(G.box(0.08, 0.08, 0.08), [r.range(-0.6, 0.6) * s, r.range(0.5, 0.9) * s, r.range(-0.6, 0.6) * s]), o.flowers, 'foliage', 0.25, 1.2 * s);
    return { circle: 0.5 * s, low: true };
  },

  rock(P, o = {}) {
    const r = rng(o.seed || 41);
    const s = o.size || 1;
    const base = o.color || 0x7a756c;
    const cap = o.moss ? 0x4a6a34 : o.snow ? 0xf2f5fa : null;
    const g = jitter(G.ico(1, o.detail ?? 0), 0.35, r.int(1, 999));
    xf(g, [0, 0.45 * s * (o.sink ?? 1), 0], [r.range(0, 40), r.range(0, 360), r.range(0, 30)], [s * r.range(0.9, 1.4), s * r.range(0.6, 0.95), s * r.range(0.9, 1.3)]);
    P.add(g, cap ? capColor(base, cap, 0.6) : base);
    return { circle: 0.95 * s, height: s, low: s < 0.6 };
  },

  cliff(P, o = {}) {
    const r = rng(o.seed || 51);
    const L = o.length || 12, H = o.height || 8;
    const base = o.color || 0x6b665e, cap = o.cap || null;
    const n = Math.ceil(L / 3);
    for (let i = 0; i < n; i++) {
      const x = -L / 2 + (i + 0.5) * (L / n);
      const hh = H * r.range(0.7, 1.1);
      const g = jitter(G.box(3.4, hh, 3.2, 2, 3, 2), 0.6, r.int(1, 999));
      xf(g, [x, hh / 2 - 0.5, r.range(-0.6, 0.6)], [r.range(-4, 4), r.range(-15, 15), r.range(-4, 4)]);
      P.add(g, cap ? capColor(base, cap, 0.7) : base);
    }
    return { box: [L / 2, 1.6], height: H };
  },

  bridge(P, o = {}) {
    // Spans local Z from -len/2 to len/2. heights: array of deck heights relative to the prefab origin.
    const len = o.len || 8, w = o.w || 3.2;
    const wood = o.wood || 0x6a4a30, rail = o.rail || 0x5a3a24;
    const n = Math.ceil(len / 0.5);
    const hAt = o.heightAt || (() => 0);
    for (let i = 0; i < n; i++) {
      const z = -len / 2 + (i + 0.5) * (len / n);
      P.add(xf(G.box(w, 0.12, len / n - 0.04), [0, hAt(z) - 0.06, z]), col(wood, 0.9 + (i % 3) * 0.06));
    }
    for (const sx of [-1, 1]) {
      for (let i = 0; i <= 4; i++) {
        const z = -len / 2 + (i * len) / 4;
        P.add(xf(G.box(0.14, 1.0, 0.14), [sx * w / 2, hAt(z) + 0.4, z]), rail);
        if (o.posts !== false) P.add(xf(G.box(0.18, 2.5, 0.18), [sx * w / 2, hAt(z) - 1.3, z]), col(rail, 0.7));
      }
      for (let i = 0; i < n; i++) {
        const z0 = -len / 2 + (i * len) / n, z1 = -len / 2 + ((i + 1) * len) / n;
        const y0 = hAt(z0) + 0.85, y1 = hAt(z1) + 0.85;
        const g = G.box(0.1, 0.1, len / n + 0.05);
        const ang = Math.atan2(y1 - y0, z1 - z0);
        P.add(xf(g, [sx * w / 2, (y0 + y1) / 2, (z0 + z1) / 2], [-ang / DEG, 0, 0]), o.railColor || rail);
        if (o.railCap) P.add(xf(G.box(0.16, 0.06, len / n + 0.05), [sx * w / 2, (y0 + y1) / 2 + 0.08, (z0 + z1) / 2], [-ang / DEG, 0, 0]), o.railCap);
      }
    }
    return {};
  },

  fenceStatic(P, o = {}) {
    const len = o.len || 4, wood = o.wood || 0x6a5038;
    for (let i = 0; i <= Math.round(len / 2); i++) P.add(xf(G.box(0.12, 1.1, 0.12), [-len / 2 + i * 2, 0.55, 0]), wood);
    P.add(xf(G.box(len, 0.08, 0.06), [0, 0.8, 0]), wood);
    P.add(xf(G.box(len, 0.08, 0.06), [0, 0.4, 0]), wood);
    return { box: [len / 2, 0.15], low: true, height: 1.1 };
  },

  cart(P, o = {}) {
    const wood = col(o.wood || 0x6a4a30, o.burnt ? 0.4 : 1);
    const tilt = o.broken ? 18 : 0;
    P.add(xf(G.box(1.4, 0.12, 2.2), [0, 0.7, 0], [0, 0, tilt]), wood);
    for (const sx of [-1, 1]) P.add(xf(G.box(0.08, 0.35, 2.2), [sx * 0.66, 0.9, 0], [0, 0, tilt]), wood);
    P.add(xf(G.box(1.4, 0.35, 0.08), [0, 0.9, -1.06], [0, 0, tilt]), wood);
    for (const sx of [-1, 1]) {
      if (o.broken && sx > 0) { P.add(xf(G.cyl(0.5, 0.5, 0.1, 10), [1.4, 0.06, 0.8], [0, 0, 90]), col(wood, 0.8)); continue; }
      P.add(xf(G.cyl(0.5, 0.5, 0.1, 10), [sx * 0.78, 0.5, 0], [0, 0, 90]), col(wood, 0.8));
      P.add(xf(G.cyl(0.12, 0.12, 0.14, 6), [sx * 0.8, 0.5, 0], [0, 0, 90]), 0x2a2a2a);
    }
    for (const sx of [-1, 1]) P.add(xf(G.box(0.07, 0.07, 1.6), [sx * 0.4, 0.62, 1.8], [8, 0, 0]), wood);
    if (o.load) for (let i = 0; i < 3; i++) P.add(xf(G.box(0.45, 0.35, 0.5), [-0.35 + i * 0.35, 1.0, -0.4 + (i % 2) * 0.5], [0, i * 20, 0]), 0x8a6a44);
    return { box: [0.8, 1.2], low: true, height: 1.1, fires: o.burning ? [[0, 1.1, 0, 1.0]] : [] };
  },

  well(P) {
    P.add(xf(G.cyl(0.75, 0.8, 0.8, 10), [0, 0.4, 0]), 0x7a746a);
    P.add(xf(G.cyl(0.6, 0.6, 0.82, 10), [0, 0.42, 0]), 0x1a1612);
    for (const sx of [-1, 1]) P.add(xf(G.box(0.12, 2, 0.12), [sx * 0.7, 1, 0]), 0x4a3424);
    P.add(xf(G.box(1.8, 0.1, 0.1), [0, 1.9, 0]), 0x4a3424);
    P.add(xf(G.box(1.9, 0.08, 1.2), [0, 2.15, 0.3], [-25, 0, 0]), 0x6a5a40);
    P.add(xf(G.box(1.9, 0.08, 1.2), [0, 2.15, -0.3], [25, 0, 0]), 0x6a5a40);
    P.add(xf(G.cyl(0.15, 0.12, 0.25, 8), [0.2, 1.3, 0]), 0x5a4030);
    return { circle: 0.85 };
  },

  haystack(P, o = {}) {
    const s = o.size || 1;
    P.add(xf(jitter(G.cone(1.1 * s, 2.0 * s, 9), 0.1, 3), [0, 1.0 * s, 0]), col(0xc4a35a, o.burnt ? 0.4 : 1));
    P.add(xf(G.cyl(1.1 * s, 1.15 * s, 0.4 * s, 9), [0, 0.2 * s, 0]), col(0xb08f4a, o.burnt ? 0.4 : 1));
    return { circle: 1.0 * s, fires: o.burning ? [[0, 1.4 * s, 0, 1.5]] : [] };
  },

  riceRack(P, o = {}) {
    const len = o.len || 5;
    for (let i = 0; i <= 2; i++) P.add(xf(G.box(0.1, 2, 0.1), [-len / 2 + (i * len) / 2, 1, 0]), 0x4a3424);
    P.add(xf(G.box(len, 0.08, 0.08), [0, 1.6, 0]), 0x4a3424);
    for (let i = 0; i < len * 3; i++) P.add(xf(G.box(0.25, 0.9, 0.18), [-len / 2 + 0.2 + i * (len / (len * 3)), 1.2, 0], [0, 0, (i % 2 ? 4 : -4)]), col(0xc8a85a, 0.9 + (i % 3) * 0.06), 'foliage', 0.1, 2);
    return { box: [len / 2, 0.25] };
  },

  castleWall(P, o = {}) {
    const L = o.len || 12, H = o.h || 3.2, stoneH = o.stoneH || 3;
    const stone = o.stone || 0x6d685f, plaster = o.plaster || 0xe2d9c6, roof = o.roofColor || 0x2e333a;
    // Ishigaki: battered stone base.
    const base = G.extrude([[-1.6, 0], [1.6, 0], [0.9, stoneH], [-0.9, stoneH]], L);
    P.add(xf(base, [0, 0, 0], [0, 90, 0]), (nx, ny, nz, x, y, z) => mix(stone, 0x4a463f, (Math.floor(x * 1.3) + Math.floor(y * 1.7)) % 2 ? 0.25 : 0));
    P.add(xf(G.box(L, H, 0.6), [0, stoneH + H / 2, 0]), plaster);
    P.add(xf(G.box(L, 0.35, 0.7), [0, stoneH + 0.15, 0]), 0x3a2a20);
    for (let i = 0; i < Math.floor(L / 3); i++) {
      const x = -L / 2 + 1.5 + i * 3;
      P.add(xf(G.box(0.35, 0.35, 0.65), [x, stoneH + H * 0.6, 0]), 0x1a1612);
    }
    P.add(xf(G.box(L + 0.4, 0.15, 1.1), [0, stoneH + H + 0.25, 0.25], [-24, 0, 0]), roof);
    P.add(xf(G.box(L + 0.4, 0.15, 1.1), [0, stoneH + H + 0.25, -0.25], [24, 0, 0]), roof);
    P.add(xf(G.box(L + 0.4, 0.22, 0.25), [0, stoneH + H + 0.5, 0]), col(roof, 0.7));
    return { box: [L / 2, 1.5], height: stoneH + H + 0.6 };
  },

  gatehouse(P, o = {}) {
    const w = o.w || 8, h = o.h || 6;
    const wood = 0x2e2018, iron = 0x3a3a3c, roof = o.roofColor || 0x2e333a, stone = 0x6d685f;
    for (const sx of [-1, 1]) {
      P.add(xf(G.box(2.6, h * 0.5, 4), [sx * (w / 2 + 1.3), h * 0.25, 0]), stone);
      P.add(xf(G.box(0.7, h, 0.7), [sx * w / 2, h / 2, 1.2]), wood);
      P.add(xf(G.box(0.7, h, 0.7), [sx * w / 2, h / 2, -1.2]), wood);
    }
    P.add(xf(G.box(w + 1.6, 0.8, 3.2), [0, h, 0]), wood);
    P.add(xf(G.box(w + 3, 1.8, 4), [0, h + 1.3, 0]), 0xe2d9c6);
    P.add(xf(G.cone(Math.SQRT1_2, 1, 4), [0, h + 3.2, 0], [0, 45, 0], [w + 6, 2.4, 6.5]), roof);
    if (o.doors) {
      for (const sx of [-1, 1]) {
        const ang = o.open ? sx * 70 : 0;
        const g = G.box(w / 2 - 0.1, h - 0.6, 0.3);
        g.translate(-sx * (w / 4 - 0.05), 0, 0);
        P.add(xf(g, [sx * (w / 2 - 0.1), (h - 0.6) / 2, 0.9], [0, ang, 0]), 0x3a2618);
        for (let i = 0; i < 4; i++) for (let k = 0; k < 3; k++) {
          const lx = -sx * (0.6 + k * (w / 2 - 1.2) / 2);
          const p = new THREE.Vector3(lx, 0.8 + i * (h - 1.6) / 3, 0.17).applyAxisAngle(new THREE.Vector3(0, 1, 0), ang * DEG);
          P.add(xf(G.sph(0.07, 5, 4), [sx * (w / 2 - 0.1) + p.x, p.y, 0.9 + p.z]), iron, 'metal');
        }
      }
    }
    return { boxes: [[-(w / 2 + 1.3), 0, 1.4, 2.1], [w / 2 + 1.3, 0, 1.4, 2.1]], height: h + 4 };
  },

  watchtower(P, o = {}) {
    const h = o.h || 6.5, wood = 0x4a3424;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) P.add(xf(G.box(0.25, h, 0.25), [sx * 1.3, h / 2, sz * 1.3], [sz * 3, 0, -sx * 3]), wood);
    for (let y = 1.6; y < h; y += 2) for (const r of [0, 90]) P.add(xf(G.box(3, 0.12, 0.12), [0, y, 0], [0, r, 30]), col(wood, 0.8));
    P.add(xf(G.box(3.4, 0.2, 3.4), [0, h, 0]), wood);
    for (const [x, z, r] of [[0, 1.6, 0], [0, -1.6, 0], [1.6, 0, 90], [-1.6, 0, 90]]) P.add(xf(G.box(3.2, 0.9, 0.1), [x, h + 0.55, z], [0, r, 0]), col(wood, 0.9));
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) P.add(xf(G.box(0.15, 1.8, 0.15), [sx * 1.6, h + 0.9, sz * 1.6]), wood);
    P.add(xf(G.cone(Math.SQRT1_2, 1, 4), [0, h + 2.3, 0], [0, 45, 0], [4.6, 1.4, 4.6]), o.roofColor || 0x5a4a38);
    return { box: [1.5, 1.5], height: h + 3, light: o.torch ? [0, h + 1, 1.6] : null, fires: o.torch ? [[1.6, h + 1.2, 1.6, 0.5]] : [] };
  },

  castleKeep(P, o = {}) {
    const s = o.size || 1;
    const stone = 0x5a564f, plaster = o.plaster || 0xd8d0be, roof = o.roofColor || 0x262a30;
    P.add(xf(G.extrude([[-12, 0], [12, 0], [9, 8], [-9, 8]], 20), [0, 0, 0], [0, 0, 0], s), stone);
    let y = 8 * s;
    for (let i = 0; i < 4; i++) {
      const w = (16 - i * 3.2) * s, d = (12 - i * 2.4) * s, h = (4 - i * 0.3) * s;
      P.add(xf(G.box(w, h, d), [0, y + h / 2, 0]), plaster);
      for (let k = 0; k < 4; k++) P.add(xf(G.box(0.8 * s, 0.9 * s, d + 0.1), [-w / 2 + (k + 0.5) * w / 4, y + h * 0.55, 0]), 0x16120f);
      P.add(xf(G.cone(Math.SQRT1_2, 1, 4), [0, y + h + 1.2 * s, 0], [0, 45, 0], [w * 1.35, 2.6 * s, d * 1.4]), roof);
      P.add(xf(G.extrude([[-2.2, 0], [2.2, 0], [0, 2.4]], 0.5), [0, y + h + 0.6 * s, d * 0.6], [0, 0, 0], s), roof);
      y += h + 2 * s;
    }
    P.add(xf(G.box(4 * s, 0.6 * s, 0.6 * s), [0, y + 0.3 * s, 0]), roof);
    for (const sx of [-1, 1]) P.add(xf(G.cone(0.5 * s, 1.4 * s, 5), [sx * 2 * s, y + 0.9 * s, 0], [0, 0, sx * -30]), 0xc9a44a, 'metal');
    return { box: [12 * s, 10 * s], height: y };
  },

  statue(P, o = {}) {
    const stone = o.stone || 0x8a857a;
    if (o.kind === 'jizo') {
      P.add(xf(G.box(0.5, 0.25, 0.5), [0, 0.12, 0]), col(stone, 0.85));
      P.add(xf(taper(G.cyl(0.18, 0.24, 0.6, 8), 1, 0.8), [0, 0.55, 0]), stone);
      P.add(xf(G.sph(0.17, 8, 6), [0, 0.98, 0]), stone);
      P.add(xf(G.cone(0.24, 0.3, 8), [0, 0.68, 0.03], [180, 0, 0]), 0xb3261e, 'cloth', 0.3, 0.9);
      if (o.moss) P.add(xf(G.sph(0.17, 8, 4, 0, Math.PI * 2, 0, 1), [0, 1.0, 0], [0, 0, 0], [1.05, 0.6, 1.05]), o.moss);
      return { circle: 0.3, low: true };
    }
    if (o.kind === 'buddha') {
      const s = o.size || 2;
      P.add(xf(G.cyl(1.4 * s, 1.5 * s, 0.6 * s, 10), [0, 0.3 * s, 0]), col(stone, 0.85));
      P.add(xf(G.cyl(1.2 * s, 1.3 * s, 0.5 * s, 10), [0, 0.85 * s, 0], [0, 0, 0], [1, 1, 0.8]), stone);
      P.add(xf(taper(G.cyl(0.7 * s, 0.95 * s, 1.6 * s, 10), 1, 0.85), [0, 1.9 * s, 0]), stone);
      P.add(xf(G.sph(0.5 * s, 10, 8), [0, 3.1 * s, 0.05 * s]), stone);
      P.add(xf(G.sph(0.25 * s, 8, 6), [0, 3.6 * s, 0]), col(stone, 0.9));
      P.add(xf(G.sph(0.35 * s, 8, 6), [0, 1.3 * s, 0.6 * s], [0, 0, 0], [1.4, 0.5, 0.8]), stone);
      if (o.moss) P.add(xf(G.sph(0.52 * s, 10, 4, 0, Math.PI * 2, 0, 1.1), [0, 3.15 * s, 0.05 * s]), o.moss);
      return { circle: 1.5 * s };
    }
    // Komainu guardian lion.
    const s = o.size || 1;
    P.add(xf(G.box(1.1 * s, 0.6 * s, 1.4 * s), [0, 0.3 * s, 0]), col(stone, 0.85));
    P.add(xf(G.box(0.7 * s, 0.7 * s, 1.0 * s), [0, 0.95 * s, -0.1 * s]), stone);
    P.add(xf(G.box(0.6 * s, 0.9 * s, 0.5 * s), [0, 1.3 * s, 0.35 * s], [-10, 0, 0]), stone);
    P.add(xf(jitter(G.ico(0.42 * s, 0), 0.08, 3), [0, 1.85 * s, 0.4 * s]), stone);
    P.add(xf(G.box(0.36 * s, 0.2 * s, 0.25 * s), [0, 1.7 * s, 0.75 * s]), col(stone, 0.9));
    if (o.moss) P.add(xf(G.box(0.72 * s, 0.1 * s, 1.02 * s), [0, 1.33 * s, -0.1 * s]), o.moss);
    return { circle: 0.75 * s };
  },

  banner(P, o = {}) {
    const c = o.color || 0x8c1420, mon = o.mon || 0xe8e2d2, h = o.h || 4.5;
    P.add(xf(G.cyl(0.05, 0.06, h, 6), [0, h / 2, 0]), 0x2a1d14);
    P.add(xf(G.box(0.9, 0.05, 0.05), [0.45, h - 0.1, 0]), 0x2a1d14);
    const flag = G.box(0.85, h * 0.62, 0.02, 2, 6, 1);
    P.add(xf(flag, [0.47, h - 0.15 - h * 0.31, 0]), c, 'cloth', 0.45, h);
    P.add(xf(G.cyl(0.22, 0.22, 0.03, 10), [0.47, h - 0.9, 0.02], [90, 0, 0]), mon, 'cloth', 0.45, h);
    return { circle: 0.12 };
  },

  brazier(P, o = {}) {
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      P.add(xf(G.box(0.06, 1.1, 0.06), [Math.cos(a) * 0.25, 0.5, Math.sin(a) * 0.25], [Math.sin(a) * 12, 0, -Math.cos(a) * 12]), 0x2a2828, 'metal');
    }
    P.add(xf(G.lathe([[0.1, 0], [0.42, 0.12], [0.5, 0.36], [0.46, 0.4]], 10), [0, 0.95, 0]), 0x3a3634, 'metal');
    P.add(xf(G.cyl(0.4, 0.4, 0.08, 10), [0, 1.27, 0]), 0xff6a20, 'glow');
    return { circle: 0.45, fires: [[0, 1.45, 0, 1.0]], light: [0, 1.8, 0] };
  },

  weaponsStuck(P, o = {}) {
    const r = rng(o.seed || 61);
    for (let i = 0; i < (o.count || 4); i++) {
      const x = r.range(-1, 1), z = r.range(-1, 1);
      const k = r.int(0, 2);
      if (k === 0) { // katana
        P.add(xf(G.box(0.012, 0.035, 0.85), [x, 0.4, z], [-90 + r.range(-25, 25), r.range(0, 180), 0]), 0x9aa0a6, 'metal');
      } else if (k === 1) { // spear
        P.add(xf(G.cyl(0.02, 0.02, 2.4, 5), [x, 1.1, z], [r.range(-30, 30), 0, r.range(-30, 30)]), 0x3a2a1e);
      } else { // arrow cluster
        for (let a = 0; a < 3; a++) P.add(xf(G.cyl(0.008, 0.008, 0.8, 4), [x + a * 0.08, 0.35, z], [r.range(-30, 30), 0, r.range(-30, 30)]), 0x5a4a38);
      }
    }
    if (o.banner) P.add(xf(G.box(0.8, 0.02, 1.2), [r.range(-1, 1), 0.03, r.range(-1, 1)], [0, r.range(0, 180), 0]), o.banner);
    return {};
  },

  shrine(P, o = {}) {
    const wood = 0x5a3a24, roof = o.roofColor || 0x3a3028;
    P.add(xf(G.box(1.2, 0.6, 1.2), [0, 0.3, 0]), 0x7a746a);
    P.add(xf(G.box(0.9, 0.8, 0.8), [0, 1.0, 0]), wood);
    P.add(xf(G.box(0.5, 0.5, 0.05), [0, 1.0, 0.41]), 0xd8ccb0);
    P.add(xf(G.box(1.3, 0.08, 0.8), [0, 1.6, 0.3], [-28, 0, 0]), roof);
    P.add(xf(G.box(1.3, 0.08, 0.8), [0, 1.6, -0.3], [28, 0, 0]), roof);
    P.add(xf(G.cyl(0.04, 0.04, 1.0, 6), [0, 1.42, 0.48], [0, 0, 90]), 0xd8c890);
    for (let i = 0; i < 3; i++) P.add(xf(G.box(0.08, 0.18, 0.01), [-0.3 + i * 0.3, 1.3, 0.5]), 0xf4f0e6, 'cloth', 0.3, 1.5);
    if (o.offering) P.add(xf(G.cyl(0.08, 0.08, 0.1, 8), [0.3, 0.66, 0.4]), 0xb3261e);
    return { box: [0.6, 0.6], low: false };
  },

  bellTower(P, o = {}) {
    const wood = 0x4a3020, roof = o.roofColor || 0x343a42;
    P.add(xf(G.box(3.6, 0.6, 3.6), [0, 0.3, 0]), 0x7a746a);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) P.add(xf(G.cyl(0.14, 0.16, 3.4, 8), [sx * 1.4, 2.3, sz * 1.4]), o.pillar || 0xa8322a);
    P.add(xf(G.box(3.4, 0.25, 0.25), [0, 3.9, 0]), wood);
    P.add(xf(G.cone(Math.SQRT1_2, 1, 4), [0, 4.9, 0], [0, 45, 0], [5.4, 1.8, 5.4]), roof);
    P.add(xf(G.cyl(0.08, 0.08, 1.6, 6), [1.0, 2.6, 0], [0, 0, 90]), 0x6a4a30);
    return { box: [1.7, 1.7] };
  },

  zenGarden(P, o = {}) {
    const w = o.w || 8, d = o.d || 6;
    P.add(xf(G.box(w + 0.4, 0.18, d + 0.4), [0, 0.06, 0]), 0x5a554c);
    const stripes = Math.floor(d / 0.25);
    for (let i = 0; i < stripes; i++) P.add(xf(G.box(w, 0.04, 0.25), [0, 0.16, -d / 2 + 0.125 + i * 0.25]), i % 2 ? 0xe6e0d2 : 0xcfc8b8);
    const r = rng(o.seed || 71);
    for (let i = 0; i < 3; i++) {
      const g = jitter(G.ico(1, 0), 0.25, r.int(1, 99));
      P.add(xf(g, [r.range(-w / 3, w / 3), 0.3, r.range(-d / 3, d / 3)], [0, r.range(0, 360), 0], [r.range(0.5, 0.9), r.range(0.4, 0.8), r.range(0.5, 0.8)]), capColor(0x6b665e, 0x4a6a34, 0.7));
    }
    return { box: [w / 2, d / 2], low: true };
  },

  icicles(P, o = {}) {
    const r = rng(o.seed || 81), w = o.w || 3;
    for (let i = 0; i < w * 3; i++) P.add(xf(G.cone(0.06, r.range(0.3, 1), 5), [-w / 2 + i / 3, -0.3, r.range(-0.1, 0.1)], [180, 0, 0]), 0xcfe6f5, 'ice');
    return {};
  },

  frozenFall(P, o = {}) {
    const r = rng(o.seed || 83), h = o.h || 12, w = o.w || 5;
    for (let i = 0; i < 9; i++) {
      const g = jitter(taper(G.cyl(0.6, 0.8, h * r.range(0.6, 1), 6, 4), 1, 0.5), 0.2, r.int(1, 99));
      P.add(xf(g, [-w / 2 + (i / 8) * w, h * 0.45, r.range(-0.3, 0.3)]), mix(0xbfe3f2, 0x8cc6e0, r()), 'ice');
    }
    P.add(xf(G.cyl(w * 0.7, w * 0.8, 0.4, 10), [0, 0.1, 1.5]), 0xcde9f6, 'ice');
    return { box: [w / 2, 1] };
  },

  caveMouth(P, o = {}) {
    const r = rng(o.seed || 91);
    const base = o.color || 0x5e5a54, cap = o.snow ? 0xf2f5fa : o.moss ? 0x4a6a34 : null;
    const ring = 9;
    for (let i = 0; i < ring; i++) {
      const a = Math.PI * (i / (ring - 1));
      const g = jitter(G.ico(1.4, 0), 0.4, r.int(1, 999));
      P.add(xf(g, [Math.cos(a) * 3.2, Math.sin(a) * 3.0 + 0.4, 0], [r.range(0, 60), r.range(0, 60), 0], [1.3, 1.2, 1.6]), cap ? capColor(base, cap, 0.6) : base);
    }
    P.add(xf(G.box(5, 3.2, 0.2), [0, 1.6, -1.6]), 0x0c0a09);
    return { circles: [[-3.3, 0, 1.3], [3.3, 0, 1.3]] };
  },

  lilyPads(P, o = {}) {
    const r = rng(o.seed || 101);
    for (let i = 0; i < (o.count || 6); i++) {
      P.add(xf(G.cyl(r.range(0.25, 0.45), r.range(0.25, 0.45), 0.03, 8), [r.range(-2, 2), 0.02, r.range(-2, 2)]), 0x4a7a3a);
      if (r() < 0.3) P.add(xf(G.cone(0.1, 0.14, 6), [r.range(-2, 2), 0.1, r.range(-2, 2)]), 0xf3c0d0);
    }
    return {};
  },

  debris(P, o = {}) {
    const r = rng(o.seed || 111);
    const c = o.color || 0x3a2a1e;
    for (let i = 0; i < (o.count || 6); i++) P.add(xf(G.box(r.range(0.1, 0.3), r.range(0.06, 0.15), r.range(0.6, 2)), [r.range(-1.5, 1.5), 0.06, r.range(-1.5, 1.5)], [r.range(-8, 8), r.range(0, 180), r.range(-8, 8)]), col(c, r.range(0.6, 1.1)));
    return {};
  },

  snowMound(P, o = {}) {
    const s = o.size || 1;
    P.add(xf(G.sph(1, 8, 4), [0, -0.2 * s, 0], [0, 0, 0], [2 * s, 0.6 * s, 1.5 * s]), 0xeef3f8);
    return {};
  },

  flowers(P, o = {}) {
    const r = rng(o.seed || 121);
    const colors = o.colors || [0xf3d04a, 0xe8e2f0, 0xd8506a];
    for (let i = 0; i < (o.count || 12); i++) {
      const x = r.range(-1.5, 1.5), z = r.range(-1.5, 1.5);
      P.add(xf(G.box(0.03, 0.35, 0.03), [x, 0.17, z]), 0x3a6a2e, 'foliage', 0.3, 0.4);
      P.add(xf(G.box(0.1, 0.06, 0.1), [x, 0.36, z], [0, 45, 0]), r.pick(colors), 'foliage', 0.3, 0.4);
    }
    return {};
  },

  tallGrassClump(P, o = {}) {
    const r = rng(o.seed || 131);
    for (let i = 0; i < 7; i++) {
      const h = r.range(0.6, 1.2) * (o.size || 1);
      P.add(xf(taper(G.box(0.08, h, 0.02), 1, 0.1), [r.range(-0.3, 0.3), h / 2, r.range(-0.3, 0.3)], [r.range(-15, 15), r.range(0, 180), r.range(-15, 15)]), col(o.color || 0x6a7a3a, r.range(0.85, 1.15)), 'foliage', 0.5, h);
    }
    return {};
  },
};

// ------------------------------------------------------------------ terrain
export function buildTerrain(world, bounds, opts) {
  const { minX, maxX, minZ, maxZ } = bounds;
  const res = opts.res || 2;
  const nx = Math.ceil((maxX - minX) / res), nz = Math.ceil((maxZ - minZ) / res);
  const geo = new THREE.PlaneGeometry(nx * res, nz * res, nx, nz);
  geo.rotateX(-Math.PI / 2);
  geo.translate(minX + (nx * res) / 2, 0, minZ + (nz * res) / 2);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const c = new THREE.Color();
  const f = {};
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const y = world.height(x, z);
    pos.setY(i, y);
    world.feature(x, z, f);
    c.set(opts.color(x, z, y, f));
    const n = fbm2(x * 0.08, z * 0.08, 2) * 0.08;
    colors[i * 3] = c.r * (1 + n); colors[i * 3 + 1] = c.g * (1 + n); colors[i * 3 + 2] = c.b * (1 + n);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: opts.wet ? 0.3 : 0.95, metalness: opts.wet ? 0.1 : 0 });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  mesh.name = 'terrain';
  return mesh;
}

// ------------------------------------------------------------------ sky
export function buildSky(a) {
  const geo = new THREE.SphereGeometry(900, 32, 16);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: {
      uTop: { value: new THREE.Color(a.top) }, uHorizon: { value: new THREE.Color(a.horizon) }, uBottom: { value: new THREE.Color(a.bottom || a.horizon) },
      uSunDir: { value: new THREE.Vector3(...a.sunDir).normalize() }, uSunColor: { value: new THREE.Color(a.sunColor || 0xffffff) },
      uSunSize: { value: a.sunSize ?? 0.02 }, uStars: { value: a.stars || 0 }, uClouds: { value: a.clouds ?? 0.4 },
      uCloudColor: { value: new THREE.Color(a.cloudColor || 0xffffff) }, uTime: Shared.time, uFlash: { value: 0 },
      uMoon: { value: a.moon ? 1 : 0 },
    },
    vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); gl_Position.z = gl_Position.w; }`,
    fragmentShader: `
      uniform vec3 uTop, uHorizon, uBottom, uSunDir, uSunColor, uCloudColor;
      uniform float uSunSize, uStars, uClouds, uTime, uFlash, uMoon;
      varying vec3 vDir;
      float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
      float n2(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
        return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x), f.y); }
      float fbm(vec2 p){ float s=0.0, a=0.5; for(int i=0;i<5;i++){ s+=n2(p)*a; p*=2.03; a*=0.5; } return s; }
      void main(){
        vec3 d = normalize(vDir);
        float h = d.y;
        vec3 col = h > 0.0 ? mix(uHorizon, uTop, pow(clamp(h,0.0,1.0), 0.55)) : mix(uHorizon, uBottom, clamp(-h*4.0,0.0,1.0));
        float sd = max(dot(d, normalize(uSunDir)), 0.0);
        col += uSunColor * (pow(sd, 8.0) * 0.35 + pow(sd, 64.0) * 0.6);
        if (uMoon > 0.5) col += uSunColor * smoothstep(1.0 - uSunSize, 1.0 - uSunSize * 0.7, sd) * 1.4;
        else col += uSunColor * smoothstep(1.0 - uSunSize, 1.0 - uSunSize * 0.6, sd) * 2.0;
        if (uStars > 0.0 && h > 0.0) {
          vec2 sp = d.xz / (h + 0.3) * 180.0;
          float s = step(0.996, h21(floor(sp))) * (0.5 + 0.5 * sin(uTime * 2.0 + h21(floor(sp) + 3.0) * 30.0));
          col += vec3(s) * uStars * smoothstep(0.0, 0.3, h);
        }
        if (uClouds > 0.0 && h > -0.05) {
          vec2 cp = d.xz / (h + 0.18) * 1.6 + vec2(uTime * 0.008, uTime * 0.003);
          float c = smoothstep(0.45, 0.85, fbm(cp)) * uClouds * smoothstep(-0.05, 0.25, h);
          col = mix(col, uCloudColor * (0.75 + 0.35 * fbm(cp * 2.0 + 4.0)), c);
        }
        col += vec3(0.75, 0.8, 1.0) * uFlash;
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = -10;
  mesh.name = 'sky';
  return mesh;
}

// Distant mountain silhouettes in rings, pre-tinted toward the horizon colour (fog:false).
export function buildMountains(center, a) {
  const group = new THREE.Group();
  const layers = a.layers || [{ r: 420, h: [60, 140], color: a.color || 0x4a5560, mix: 0.55 }, { r: 600, h: [90, 220], color: a.color || 0x4a5560, mix: 0.75 }];
  const r = rng(a.seed || 7);
  for (const L of layers) {
    const geos = [];
    const n = L.count || 34;
    for (let i = 0; i < n; i++) {
      const ang = (i / n) * Math.PI * 2 + r.range(-0.05, 0.05);
      const h = r.range(L.h[0], L.h[1]);
      const g = jitter(G.cone(h * r.range(0.9, 1.4), h, 7, 3), h * 0.12, r.int(1, 9999));
      xf(g, [center.x + Math.cos(ang) * L.r, h / 2 - 20 + (L.y || 0), center.z + Math.sin(ang) * L.r], [0, r.range(0, 360), 0]);
      const cc = new THREE.Color(L.color).lerp(new THREE.Color(a.tint ?? a.horizon), L.mix);
      const snow = L.snow ? new THREE.Color(L.snow).lerp(new THREE.Color(a.horizon), L.mix * 0.7) : null;
      const n2 = g.attributes.position.count;
      const colArr = new Float32Array(n2 * 3);
      const top = h / 2 - 20 + (L.y || 0);
      for (let k = 0; k < n2; k++) {
        const y = g.attributes.position.getY(k);
        const t = (y - (top - h / 2)) / h;
        const cz = snow && t > 0.68 ? snow : cc;
        const shade = 0.85 + 0.15 * t;
        colArr[k * 3] = cz.r * shade; colArr[k * 3 + 1] = cz.g * shade; colArr[k * 3 + 2] = cz.b * shade;
      }
      g.setAttribute('color', new THREE.BufferAttribute(colArr, 3));
      geos.push(g);
    }
    const mesh = new THREE.Mesh(mergeGeometries(geos), new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }));
    mesh.renderOrder = -5;
    group.add(mesh);
  }
  group.name = 'mountains';
  return group;
}

// ------------------------------------------------------------------ water
let _waterNormal = null;
function waterNormalMap() {
  if (_waterNormal) return _waterNormal;
  const s = 128;
  const cv = document.createElement('canvas');
  cv.width = cv.height = s;
  const ctx = cv.getContext('2d');
  const img = ctx.createImageData(s, s);
  const hgt = (x, y) => fbm2((x / s) * 6, (y / s) * 6, 3) + fbm2(((x + 40) / s) * 12, (y / s) * 12, 2) * 0.4;
  // Make it tile by sampling a torus-wrapped grid.
  const H = new Float32Array(s * s);
  for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
    const a = hgt(x, y), b = hgt(x - s, y), c2 = hgt(x, y - s), d = hgt(x - s, y - s);
    const u = x / s, v = y / s;
    H[y * s + x] = lerp(lerp(a, b, u), lerp(c2, d, u), v);
  }
  for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
    const dx = H[y * s + ((x + 1) % s)] - H[y * s + ((x - 1 + s) % s)];
    const dy = H[((y + 1) % s) * s + x] - H[((y - 1 + s) % s) * s + x];
    const v = new THREE.Vector3(-dx * 3, -dy * 3, 1).normalize();
    const i = (y * s + x) * 4;
    img.data[i] = (v.x * 0.5 + 0.5) * 255; img.data[i + 1] = (v.y * 0.5 + 0.5) * 255; img.data[i + 2] = (v.z * 0.5 + 0.5) * 255; img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  _waterNormal = new THREE.CanvasTexture(cv);
  _waterNormal.wrapS = _waterNormal.wrapT = THREE.RepeatWrapping;
  return _waterNormal;
}

export function makeWaterMaterial(color = 0x2a5a6a, opts = {}) {
  const tex = waterNormalMap().clone();
  tex.needsUpdate = true;
  tex.repeat.set(opts.repeat || 0.15, opts.repeat || 0.15);
  const m = new THREE.MeshStandardMaterial({
    color, roughness: opts.rough ?? 0.06, metalness: 0.1, transparent: true, opacity: opts.opacity ?? 0.86,
    normalMap: tex, normalScale: new THREE.Vector2(0.6, 0.6), envMapIntensity: 1.4,
  });
  m.userData.flow = opts.flow || [0.01, 0.006];
  m.userData.isWater = true;
  return m;
}

export function waterPlane(w, d, material, y) {
  const g = new THREE.PlaneGeometry(w, d, 1, 1);
  g.rotateX(-Math.PI / 2);
  // World-space UVs so the normal map tiles consistently.
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w, uv.getY(i) * d);
  const m = new THREE.Mesh(g, material);
  m.position.y = y;
  m.receiveShadow = true;
  return m;
}

export function waterfallMesh(w, h, color = 0xcfe8f2) {
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: true, side: THREE.DoubleSide,
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uColor: { value: new THREE.Color(color) } }]),
    vertexShader: `
      #include <fog_pars_vertex>
      varying vec2 vUv;
      void main(){ vUv = uv; vec4 mvPosition = modelViewMatrix * vec4(position,1.0); gl_Position = projectionMatrix * mvPosition;
      #include <fog_vertex>
      }`,
    fragmentShader: `
      #include <fog_pars_fragment>
      uniform vec3 uColor; uniform float uTime;
      varying vec2 vUv;
      float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
      float n2(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
        return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x), f.y); }
      void main(){
        float t = uTime;
        float streak = n2(vec2(vUv.x * 18.0, vUv.y * 3.0 + t * 2.6)) * 0.6 + n2(vec2(vUv.x * 40.0, vUv.y * 6.0 + t * 4.0)) * 0.4;
        float edge = smoothstep(0.0, 0.08, vUv.x) * smoothstep(1.0, 0.92, vUv.x);
        float foam = smoothstep(0.15, 0.0, vUv.y);
        vec3 c = mix(uColor * 0.7, vec3(1.0), smoothstep(0.45, 0.9, streak) + foam);
        gl_FragColor = vec4(c, (0.55 + streak * 0.4) * edge);
        #include <fog_fragment>
      }`,
  });
  mat.uniforms.uTime = Shared.time;
  const g = new THREE.PlaneGeometry(w, h, 1, 1);
  const m = new THREE.Mesh(g, mat);
  m.renderOrder = 2;
  return m;
}

// ------------------------------------------------------------------ fire and smoke fields (one draw call each)
const FLAME_VERT = `
  #include <fog_pars_vertex>
  attribute vec4 aFire; // xyz centre, w size
  attribute float aPhase;
  varying vec2 vUv; varying float vPhase;
  void main(){
    vUv = uv; vPhase = aPhase;
    vec4 mvPosition = modelViewMatrix * vec4(aFire.xyz, 1.0);
    float s = aFire.w * (0.9 + 0.12 * sin(uTime * 7.0 + aPhase * 10.0));
    mvPosition.xy += (position.xy * vec2(0.7, 1.25)) * s;
    mvPosition.y += 0.45 * s;
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }`;
const FLAME_FRAG = `
  #include <fog_pars_fragment>
  uniform float uTime;
  varying vec2 vUv; varying float vPhase;
  float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
  float n2(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
    return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x), f.y); }
  void main(){
    vec2 p = vUv - vec2(0.5, 0.0);
    float t = uTime * 2.2 + vPhase * 7.0;
    float n = n2(vec2(p.x * 5.0 + vPhase * 3.0, vUv.y * 4.0 - t)) * 0.6 + n2(vec2(p.x * 11.0, vUv.y * 9.0 - t * 1.7)) * 0.4;
    float width = (1.0 - vUv.y) * 0.42 + 0.04;
    float shape = smoothstep(width, width * 0.3, abs(p.x + (n - 0.5) * 0.25 * vUv.y)) * smoothstep(1.0, 0.25, vUv.y + (n - 0.5) * 0.35) * smoothstep(0.0, 0.12, vUv.y);
    vec3 c = mix(vec3(1.0, 0.25, 0.03), vec3(1.0, 0.75, 0.25), smoothstep(0.2, 0.75, shape));
    c = mix(c, vec3(1.0, 0.97, 0.8), smoothstep(0.75, 1.0, shape));
    gl_FragColor = vec4(c * 2.2 * shape, shape);
    #include <fog_fragment>
  }`;

export class FireField {
  constructor(fires) {
    // fires: [[x, y, z, size], ...]
    const n = Math.max(1, fires.length * 3);
    const g = new THREE.InstancedBufferGeometry();
    const quad = new THREE.PlaneGeometry(1, 1);
    g.index = quad.index;
    g.setAttribute('position', quad.attributes.position);
    g.setAttribute('uv', quad.attributes.uv);
    const fa = new Float32Array(n * 4), ph = new Float32Array(n);
    let k = 0;
    const r = rng(17);
    for (const [x, y, z, s] of fires) {
      for (let j = 0; j < 3; j++) {
        fa[k * 4] = x + r.range(-0.25, 0.25) * s; fa[k * 4 + 1] = y - 0.2 * s; fa[k * 4 + 2] = z + r.range(-0.25, 0.25) * s;
        fa[k * 4 + 3] = s * (j === 0 ? 1.3 : r.range(0.7, 1.0));
        ph[k] = r();
        k++;
      }
    }
    g.setAttribute('aFire', new THREE.InstancedBufferAttribute(fa, 4));
    g.setAttribute('aPhase', new THREE.InstancedBufferAttribute(ph, 1));
    g.instanceCount = fires.length * 3;
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
    const mat = new THREE.ShaderMaterial({
      uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uTime: { value: 0 } }]),
      vertexShader: 'uniform float uTime;\n' + FLAME_VERT, fragmentShader: FLAME_FRAG,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: true,
    });
    mat.uniforms.uTime = Shared.time;
    this.mesh = new THREE.Mesh(g, mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 5;
    this.fires = fires;
  }
}

const SMOKE_VERT = `
  #include <fog_pars_vertex>
  uniform float uTime; uniform vec2 uWind;
  attribute vec4 aOrigin; // xyz, w = height
  attribute vec4 aParams; // phase, speed, size, alpha
  varying vec2 vUv; varying float vAlpha; varying float vSeed;
  void main(){
    float t = fract(uTime * aParams.y + aParams.x);
    vec3 p = aOrigin.xyz + vec3(uWind.x * t * aOrigin.w * 0.6, t * aOrigin.w, uWind.y * t * aOrigin.w * 0.6);
    p.x += sin(t * 6.0 + aParams.x * 20.0) * 0.6 * t;
    vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
    float s = aParams.z * (0.4 + t * 1.6);
    float c = cos(aParams.x * 6.28 + t), sn = sin(aParams.x * 6.28 + t);
    mvPosition.xy += mat2(c, -sn, sn, c) * position.xy * s;
    vUv = uv; vSeed = aParams.x;
    vAlpha = aParams.w * smoothstep(0.0, 0.15, t) * (1.0 - t);
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }`;
const SMOKE_FRAG = `
  #include <fog_pars_fragment>
  uniform vec3 uColor;
  varying vec2 vUv; varying float vAlpha; varying float vSeed;
  float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
  float n2(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
    return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x), f.y); }
  void main(){
    vec2 p = vUv - 0.5;
    float d = length(p);
    float n = n2(vUv * 4.0 + vSeed * 10.0) * 0.5 + n2(vUv * 9.0 - vSeed * 7.0) * 0.5;
    float a = smoothstep(0.5, 0.1, d + (n - 0.5) * 0.3) * vAlpha;
    gl_FragColor = vec4(uColor * (0.8 + n * 0.4), a);
    #include <fog_fragment>
  }`;

export class SmokeField {
  // columns: [{x, y, z, height, size, count, alpha}]
  constructor(columns, color = 0x2a2624) {
    let total = 0;
    for (const c of columns) total += c.count || 10;
    const g = new THREE.InstancedBufferGeometry();
    const quad = new THREE.PlaneGeometry(1, 1);
    g.index = quad.index;
    g.setAttribute('position', quad.attributes.position);
    g.setAttribute('uv', quad.attributes.uv);
    const o = new Float32Array(total * 4), p = new Float32Array(total * 4);
    const r = rng(29);
    let k = 0;
    for (const c of columns) {
      const n = c.count || 10;
      for (let i = 0; i < n; i++) {
        o[k * 4] = c.x + r.range(-0.5, 0.5); o[k * 4 + 1] = c.y; o[k * 4 + 2] = c.z + r.range(-0.5, 0.5); o[k * 4 + 3] = c.height || 14;
        p[k * 4] = i / n + r.range(0, 0.05); p[k * 4 + 1] = c.speed || r.range(0.05, 0.08); p[k * 4 + 2] = c.size || 3; p[k * 4 + 3] = c.alpha ?? 0.5;
        k++;
      }
    }
    g.setAttribute('aOrigin', new THREE.InstancedBufferAttribute(o, 4));
    g.setAttribute('aParams', new THREE.InstancedBufferAttribute(p, 4));
    g.instanceCount = total;
    const mat = new THREE.ShaderMaterial({
      uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uColor: { value: new THREE.Color(color) } }]),
      vertexShader: SMOKE_VERT, fragmentShader: SMOKE_FRAG, transparent: true, depthWrite: false, fog: true,
    });
    mat.uniforms.uTime = Shared.time;
    mat.uniforms.uWind = Shared.wind;
    this.mesh = new THREE.Mesh(g, mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 6;
  }
}

// ------------------------------------------------------------------ instanced vegetation
export function bambooGeometry(height = 8, seed = 1, lod = 0) {
  // lod 0: segmented stalk with node rings (cuttable stalks near the path).
  // lod 1: a single tapered tube with a few leaves (dense backdrop groves).
  const r = rng(seed);
  const parts = [];
  if (lod === 0) {
    const segs = Math.round(height / 0.45);
    for (let i = 0; i < segs; i++) {
      const g = prep(new THREE.CylinderGeometry(0.07, 0.075, 0.45, 7, 1, true));
      g.translate(0, 0.225 + i * 0.45, 0);
      parts.push([g, i % 2 ? 0x6f8f3c : 0x7a9a44, 0]);
      const ring = prep(new THREE.CylinderGeometry(0.085, 0.085, 0.04, 7, 1, true));
      ring.translate(0, (i + 1) * 0.45, 0);
      parts.push([ring, 0x5a7330, 0]);
    }
  } else {
    const g = prep(new THREE.CylinderGeometry(0.06, 0.08, height, 5, 3, true));
    g.translate(0, height / 2, 0);
    parts.push([g, r.pick([0x6f8f3c, 0x7a9a44, 0x66863a]), 0]);
  }
  const leaves = lod === 0 ? 9 : 4;
  for (let i = 0; i < leaves; i++) {
    const y = height * r.range(0.55, 1.0), a = r.range(0, Math.PI * 2);
    const leaf = taper(G.box(0.12, 0.02, 0.9), 1, 1);
    const p = leaf.attributes.position;
    for (let k = 0; k < p.count; k++) { const z = p.getZ(k); p.setX(k, p.getX(k) * (1 - Math.abs(z) / 0.5)); p.setY(k, p.getY(k) - z * z * 0.6); }
    leaf.computeVertexNormals();
    xf(leaf, [Math.cos(a) * 0.45, y, Math.sin(a) * 0.45], [r.range(-20, 10), -a / DEG + 90, r.range(-10, 10)], lod ? [2, 1, 1.6] : [1, 1, 1]);
    parts.push([leaf, r.pick([0x6f9a3a, 0x8aae4a, 0x5e8a30]), 1]);
  }
  const geos = parts.map(([g, c, leafy]) => {
    const n = g.attributes.position.count;
    const ca = new Float32Array(n * 3), sw = new Float32Array(n);
    const cc = new THREE.Color(c);
    for (let k = 0; k < n; k++) {
      ca[k * 3] = cc.r; ca[k * 3 + 1] = cc.g; ca[k * 3 + 2] = cc.b;
      sw[k] = Math.pow(clamp(g.attributes.position.getY(k) / height, 0, 1), 2) * (leafy ? 0.9 : 0.6);
    }
    g.setAttribute('color', new THREE.BufferAttribute(ca, 3));
    g.setAttribute('aSway', new THREE.BufferAttribute(sw, 1));
    return g;
  });
  const merged = mergeGeometries(geos);
  merged.computeBoundingSphere();
  return merged;
}

const prep = (g) => { const n = g.index ? g.toNonIndexed() : g; if (n.attributes.uv) n.deleteAttribute('uv'); n.computeVertexNormals(); return n; };

// Instanced field split into chunks so frustum culling still works.
export function instancedChunks(geometry, material, transforms, chunk = 40, color = null) {
  const group = new THREE.Group();
  const buckets = new Map();
  for (const t of transforms) {
    const key = `${Math.floor(t.x / chunk)},${Math.floor(t.z / chunk)}`;
    let b = buckets.get(key);
    if (!b) buckets.set(key, (b = []));
    b.push(t);
  }
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), e = new THREE.Euler();
  const c = new THREE.Color();
  for (const list of buckets.values()) {
    const mesh = new THREE.InstancedMesh(geometry, material, list.length);
    list.forEach((t, i) => {
      e.set(t.rx || 0, t.ry || 0, t.rz || 0);
      q.setFromEuler(e);
      s.set(t.sx ?? t.s ?? 1, t.sy ?? t.s ?? 1, t.sz ?? t.s ?? 1);
      p.set(t.x, t.y, t.z);
      m.compose(p, q, s);
      mesh.setMatrixAt(i, m);
      if (color) mesh.setColorAt(i, c.set(t.color ?? 0xffffff));
    });
    mesh.computeBoundingSphere();
    mesh.castShadow = !!material.userData.castShadow;
    mesh.receiveShadow = true;
    mesh.userData.transforms = list;
    group.add(mesh);
  }
  return group;
}

export function grassGeometry(colorBase = 0x4a6a2a, colorTip = 0x9ab04a, h = 0.8) {
  const geos = [];
  for (let i = 0; i < 3; i++) {
    const g = new THREE.BufferGeometry();
    const w = 0.07;
    const v = new Float32Array([-w, 0, 0, w, 0, 0, 0, h, 0, -w * 0.6, 0, 0.0, 0, h, 0, -w * 0.2, h * 0.45, 0]);
    g.setAttribute('position', new THREE.BufferAttribute(v.slice(0, 9), 3));
    xf(g, [Math.cos(i * 2.1) * 0.12, 0, Math.sin(i * 2.1) * 0.12], [i * 8 - 8, i * 60, i * 5 - 5], [1, 0.8 + i * 0.15, 1]);
    g.computeVertexNormals();
    geos.push(g);
  }
  const merged = mergeGeometries(geos);
  const n = merged.attributes.position.count;
  const ca = new Float32Array(n * 3), sw = new Float32Array(n);
  const a = new THREE.Color(colorBase), b = new THREE.Color(colorTip), c = new THREE.Color();
  for (let k = 0; k < n; k++) {
    const t = clamp(merged.attributes.position.getY(k) / h, 0, 1);
    c.copy(a).lerp(b, t);
    ca[k * 3] = c.r; ca[k * 3 + 1] = c.g; ca[k * 3 + 2] = c.b;
    sw[k] = t * t * 0.9;
  }
  merged.setAttribute('color', new THREE.BufferAttribute(ca, 3));
  merged.setAttribute('aSway', new THREE.BufferAttribute(sw, 1));
  // Normals point up so blades are lit like the ground beneath them.
  const nor = merged.attributes.normal;
  for (let k = 0; k < n; k++) nor.setXYZ(k, 0, 1, 0);
  return merged;
}

// ------------------------------------------------------------------ light shafts
export function lightShafts(spots, color = 0xfff2c0) {
  const geos = [];
  for (const s of spots) {
    const g = new THREE.CylinderGeometry(s.r0 || 0.6, s.r1 || 2.2, s.h || 16, 8, 1, true);
    xf(g, [s.x, s.y + (s.h || 16) / 2, s.z], [s.tilt || 18, s.yaw || 30, 0]);
    geos.push(g);
  }
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
    uniforms: { uColor: { value: new THREE.Color(color) }, uTime: Shared.time },
    vertexShader: `varying float vY; varying vec3 vN; varying vec3 vV;
      void main(){ vY = uv.y; vec4 mv = modelViewMatrix * vec4(position,1.0); vV = normalize(-mv.xyz); vN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform vec3 uColor; uniform float uTime; varying float vY; varying vec3 vN; varying vec3 vV;
      void main(){ float edge = pow(abs(dot(vN, vV)), 1.5); float a = edge * smoothstep(0.0, 0.5, vY) * smoothstep(1.0, 0.75, vY) * (0.09 + 0.03 * sin(uTime * 0.7 + vY * 3.0));
      gl_FragColor = vec4(uColor * a, a); }`,
  });
  const mesh = new THREE.Mesh(mergeGeometries(geos), mat);
  mesh.renderOrder = 7;
  return mesh;
}

export { mix as mixColor };
