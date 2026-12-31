// The snow the player sees: the course's heights as strips of mesh, one for each section, finer close by.
// Strips are built a few rows per frame ahead of the rider, and their buffers are used again and again.
import * as THREE from 'three';
import { clamp } from '../core/utils.js';
import { SECTION, EDGE } from './course.js';
import { VIEW_METRES } from '../core/config.js';
import { G, shade } from '../effects/shading.js';
import { texture } from '../core/assets.js';

const LEVELS = [{ step: 1, until: 36 }, { step: 2, until: 40 }, { step: 4, until: 48 }]; // metres between points near the middle
const NEAR = [2, 5]; // sections ahead that use the first and the second level
const SKIRT = 2.2; // the edges hang down this far, which hides the seams between levels

// Distances from the middle line: even near the course, wider and wider beyond it.
function columns(step, until) { const out = [0]; let x = 0, d = step; while (x < EDGE) { if (x >= until) d *= 1.28; x = Math.min(EDGE, x + d); out.push(x); } return [...out.slice(1).reverse().map((v) => -v), ...out]; }

function snowMaterial(detail) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.75 });
  const u = { uFine: { value: texture('snow_fine') }, uRipple: { value: texture(detail ? 'snow_ripple' : 'snow_fine') }, uRockC: { value: texture('rock_color') }, uIceC: { value: texture('ice_color') } };
  return shade(m, {
    id: `snow${detail}`, uniforms: u,
    vpars: 'attribute vec4 aA; attribute vec4 aB; varying vec4 vA; varying vec4 vB; varying vec3 vN2;', vmain: 'vA = aA; vB = aB; vN2 = normal;',
    pars: `uniform sampler2D uFine, uRipple, uRockC, uIceC; varying vec4 vA, vB; varying vec3 vN2; float gRock, gIce, gDist; vec3 gN;
      vec3 hash3(vec2 p){ vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yxz + 33.33); return fract((q.xxy + q.yzz) * q.zyx); }`,
    color: `gDist = distance(vW, cameraPosition); vec2 P = vW.xz; vec3 wn = normalize(vN2);
      vec3 q3 = texture2D(uRipple, P * 0.015625 + 0.37).xyz, q1 = texture2D(uFine, P * 0.5).xyz, q2 = texture2D(uRipple, P * 0.125).xyz;
      ${detail ? 'vec2 P2 = mat2(0.8, -0.6, 0.6, 0.8) * P; float mx = smoothstep(0.38, 0.62, q3.z); q1 = mix(q1, texture2D(uFine, P2 * 0.37).xyz, mx); q2 = mix(q2, texture2D(uRipple, P2 * 0.083).xyz, mx);' : ''} // turned copies hide the repeats
      float near = smoothstep(30.0, 4.0, gDist), mid = smoothstep(190.0, 30.0, gDist), ice = vA.x, groom = vA.y * (1.0 - ice);
      vec2 rel = (q1.xy * 2.0 - 1.0) * 0.55 * near + (q2.xy * 2.0 - 1.0) * 0.75 * mid * (1.0 - groom * 0.7) + (q3.xy * 2.0 - 1.0) * 0.32;
      rel.x += cos(P.x * 25.13) * 0.42 * groom * smoothstep(17.0, 5.0, gDist); // the ribs a snow groomer leaves
      float pass = abs(fract(P.x / 5.0) - 0.5); rel.x += (smoothstep(0.47, 0.49, pass) - smoothstep(0.485, 0.5, pass)) * 0.5 * groom * mid;
      rel *= 1.0 - ice * 0.85;
      float steep = smoothstep(0.86, 0.62, wn.y); vec2 side = abs(wn.x) > abs(wn.z) ? vW.zy : vW.xy; if (steep > 0.01) { q2 = mix(q2, texture2D(uRipple, side * 0.11).xyz, steep); rel = mix(rel, q2.xy * 1.2 - 0.6, steep * 0.6 * mid); } // cliffs and banks are textured from the side
      vec3 snow = mix(vec3(0.80, 0.86, 0.95), vec3(0.93, 0.945, 0.96), clamp(q3.z * 0.75 + q2.z * 0.45 - 0.1, 0.0, 1.0)); // blue hollows, white crests
      snow *= 0.94 + 0.12 * q1.z * near; snow = mix(snow, vec3(0.70, 0.84, 0.95), vB.x * 0.35 * (1.0 - q2.z)) * uSnowTint;
      vec3 iceC = texture2D(uIceC, P * 0.09).rgb; iceC = mix(iceC, vec3(0.42, 0.66, 0.80), 0.35); gIce = clamp(ice * 1.35 - q2.z * 0.45 * (1.0 - ice), 0.0, 1.0);
      gRock = smoothstep(0.70, 0.52, wn.y + (q2.z - 0.5) * 0.30 + (q3.z - 0.5) * 0.2);
      vec3 col = mix(snow, iceC, gIce);
      if (gRock > 0.01) { vec3 w = abs(wn); vec2 uvr = w.x > w.z ? vW.zy : vW.xy; vec3 r = texture2D(uRockC, uvr * 0.16).rgb * (0.6 + 0.8 * texture2D(uRockC, uvr * 0.035).g); col = mix(col, r * mix(vec3(1.0), vec3(0.75, 0.95, 1.12), vB.x), gRock); rel *= 1.0 + gRock; }
      diffuseColor.rgb = col; gN = normalize(wn + vec3(rel.x, 0.0, rel.y) * uDetail * 0.62);`,
    normal: `normal = normalize((viewMatrix * vec4(gN, 0.0)).xyz); roughnessFactor = mix(mix(0.72 - 0.10 * vA.y, 0.13, gIce), 0.92, gRock);`,
    occl: `{ float base = mix(vA.w, 1.0, 0.0), far = smoothstep(uShadeFar.x, uShadeFar.y, gDist), sun = 1.0 - base * far, ao = vA.z;
      reflectedLight.directDiffuse *= sun; reflectedLight.directSpecular *= sun; reflectedLight.indirectDiffuse *= ao; reflectedLight.indirectSpecular *= ao; }`,
    light: `{ float ndl = dot(gN, uSunDir), sun = 1.0 - vA.w * 0.8;
      outgoingLight += diffuseColor.rgb * uSunCol * vec3(0.24, 0.42, 0.62) * max(smoothstep(-0.45, 0.6, ndl) * 0.55 - max(ndl, 0.0), 0.0) * (1.0 - gRock) * sun; // light that travels through the snow
      if (uGlint > 0.0 && gDist < 90.0) { // single crystals catching the sun
        float cell = exp2(floor(log2(max(gDist, 1.5) * 0.0052))); vec2 q = vW.xz / cell, id = floor(q); vec3 r = hash3(id), gn = normalize(gN + (r - 0.5) * 1.25);
        vec3 V = normalize(cameraPosition - vW); float s = pow(max(dot(reflect(-uSunDir, gn), V), 0.0), 160.0) * smoothstep(0.5, 0.12, length(fract(q) - 0.5)) * step(0.55, r.z);
        outgoingLight += uSunCol * s * 7.0 * uGlint * sun * (1.0 - gRock) * (1.0 - gIce) * smoothstep(90.0, 30.0, gDist); } }`,
  });
}

class Strip {
  constructor(level, cols, rows) {
    const n = cols.length, R = rows + 3, V = n * R, idx = []; this.level = level; this.cols = cols; this.rows = rows; // one hanging row at each end
    for (let r = 0; r < R - 1; r++) for (let c = 0; c < n - 1; c++) { const a = r * n + c, b = a + 1, d = a + n, e = d + 1; if ((r + c) % 2) idx.push(a, b, d, b, e, d); else idx.push(a, b, e, a, e, d); }
    const g = (this.geo = new THREE.BufferGeometry()); g.setIndex(new THREE.BufferAttribute(new Uint16Array(idx), 1));
    this.pos = new Float32Array(V * 3); this.nor = new Int8Array(V * 4); this.a = new Uint8Array(V * 4); this.b = new Uint8Array(V * 4);
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(this.nor, 4, true)); g.setAttribute('aA', new THREE.BufferAttribute(this.a, 4, true)); g.setAttribute('aB', new THREE.BufferAttribute(this.b, 4, true));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 260); this.shadeBuf = new Float32Array(V * 2);
    this.H = new Float64Array(n * (rows + 3)); this.X = new Float64Array(n * (rows + 3)); // heights and places with a border row
  }
}

export class Terrain {
  constructor(scene) {
    this.group = new THREE.Group(); scene.add(this.group); this.live = new Map(); this.free = [[], [], []]; this.job = null; this.shadow = { x: 0, s: 0 }; this.budget = 2;
    this.configure({ terrain: 1, view: 1, textures: 'high' });
  }
  configure(gfx) {
    const key = `${gfx.terrain}`; this.ahead = Math.ceil(VIEW_METRES * gfx.view / SECTION); this.material?.dispose(); this.material = snowMaterial(gfx.textures !== 'low');
    for (const s of this.live.values()) s.mesh.material = this.material;
    if (key === this.key) return; this.key = key; this.clear(); for (const list of this.free) { for (const s of list) { s.geo.dispose(); this.group.remove(s.mesh); } list.length = 0; }
    this.shape = LEVELS.map((l) => { const rows = Math.max(8, Math.round(SECTION / l.step * gfx.terrain)); return { rows, cols: columns(SECTION / rows, l.until) }; });
  }
  setCourse(course, sunDir) { this.clear(); this.course = course; const e = Math.max(0.25, sunDir.y); this.shadow = { x: -sunDir.x / e, s: sunDir.z / e }; } // where a shadow falls, for each metre of height
  clear() { for (const s of this.live.values()) this._free(s); this.live.clear(); this.gen = null; if (this.job) { this._free(this.job.strip); this.job = null; } }
  _free(s) { s.mesh.visible = false; this.free[s.level].push(s); }
  _take(level) {
    let s = this.free[level].pop();
    if (!s) { const q = this.shape[level]; s = new Strip(level, q.cols, q.rows); s.mesh = new THREE.Mesh(s.geo, this.material); s.mesh.receiveShadow = true; s.mesh.frustumCulled = true; this.group.add(s.mesh); }
    s.mesh.material = this.material; s.mesh.visible = false; return s;
  }
  _levelFor(d) { return d <= NEAR[0] ? 0 : d <= NEAR[1] ? 1 : 2; }

  // Builds one strip, a row at a time.
  * _build(i, level) {
    const c = this.course, st = this._take(level), { cols, rows, H, X, pos, nor, a, b, shadeBuf } = st, n = cols.length, s0 = i * SECTION, ds = SECTION / rows, y0 = c.base(s0);
    this.job = { i, level, strip: st, run: null };
    for (let r = -1; r <= rows + 1; r++) { const s = s0 + r * ds, cx = c.center(s); for (let k = 0; k < n; k++) { const x = cx + cols[k], q = (r + 1) * n + k; X[q] = x; H[q] = c.height(x, s) - y0; } yield; }
    // Shade from trees and rocks: soft and dark at the foot, and a long shadow away from the sun
    shadeBuf.fill(0);
    for (let j = i - 1; j <= i + 1; j++) for (const t of c.section(j).things) {
      const R = c.constructor.shadowOf(t); if (!R) continue;
      const h = t.h * 0.8, ex = this.shadow.x * h, es = this.shadow.s * h, L2 = ex * ex + es * es || 1, lo = Math.min(t.s, t.s + es) - R, hi = Math.max(t.s, t.s + es) + R;
      const r0 = Math.max(0, Math.floor((lo - s0) / ds)), r1 = Math.min(rows, Math.ceil((hi - s0) / ds)); if (r0 > r1) continue;
      const xl = Math.min(t.x, t.x + ex) - R, xh = Math.max(t.x, t.x + ex) + R;
      for (let r = r0; r <= r1; r++) {
        const row = (r + 1) * n, s = s0 + r * ds; let k0 = 0, k1 = n - 1; while (k0 < k1) { const m = (k0 + k1) >> 1; if (X[row + m] < xl) k0 = m + 1; else k1 = m; }
        for (let k = k0; k < n && X[row + k] <= xh; k++) {
          const dx = X[row + k] - t.x, dd = s - t.s, q = (row + k) * 2, near = 1 - Math.sqrt(dx * dx + dd * dd) / R; if (near > 0) shadeBuf[q] = Math.max(shadeBuf[q], near * near * (3 - 2 * near));
          const u = clamp((dx * ex + dd * es) / L2, 0, 1), w = R * 0.62 * (1 - u * 0.8), e = 1 - Math.hypot(dx - ex * u, dd - es * u) / w; if (e > 0) shadeBuf[q + 1] = Math.max(shadeBuf[q + 1], Math.min(1, e * 1.8) * (1 - u * u * 0.55));
        }
      }
    }
    yield;
    for (let r = -1; r <= rows + 1; r++) { // the first and the last row are the hanging edges
      const q = clamp(r, 0, rows), s = s0 + q * ds, row = (q + 1) * n, out = (r + 1) * n, drop = r < 0 || r > rows ? SKIRT * (1 + level) : 0, p = c.params(s), tint = p.tint * 255;
      for (let k = 0; k < n; k++) {
        const o = out + k, v = row + k, l = k ? v - 1 : v, e = k < n - 1 ? v + 1 : v, x = X[v];
        pos[o * 3] = x; pos[o * 3 + 1] = H[v] - drop; pos[o * 3 + 2] = -(s - s0);
        const ax = X[e] - X[l], ay = H[e] - H[l], bx = X[v + n] - X[v - n], by = H[v + n] - H[v - n], bz = -2 * ds; // across and down the hill
        let nx = -ay * bz, ny = ax * bz, nz = ax * by - ay * bx; nx = -nx; ny = -ny; nz = -nz; if (ny < 0) { nx = -nx; ny = -ny; nz = -nz; } const len = 127 / Math.hypot(nx, ny, nz);
        nor[o * 4] = nx * len; nor[o * 4 + 1] = ny * len; nor[o * 4 + 2] = nz * len;
        a[o * 4] = c.iceAt(x, s) * 255; a[o * 4 + 1] = p.groomed > 0.02 ? c.groomAt(x, s) * 255 : 0; a[o * 4 + 2] = 255 * (1 - shadeBuf[v * 2] * 0.42); a[o * 4 + 3] = 255 * shadeBuf[v * 2 + 1] * 0.86; b[o * 4] = tint;
      }
      yield;
    }
    for (const k of ['position', 'normal', 'aA', 'aB']) st.geo.attributes[k].needsUpdate = true;
    st.geo.boundingSphere.center.set(c.center(s0 + 32), -SECTION * 0.2, -SECTION / 2);
    const old = this.live.get(i); if (old) this._free(old);
    st.i = i; st.y0 = y0; st.mesh.visible = true; this.live.set(i, st); this._place(st); this.job = null;
  }
  _place(st) { const o = this.origin; st.mesh.position.set(0, st.y0 - o.y, -(st.i * SECTION - o.s)); st.mesh.updateMatrixWorld(); }
  setOrigin(o) { this.origin = o; for (const s of this.live.values()) this._place(s); }

  _next(here) { // the strip that is needed most
    for (let d = -1; d <= this.ahead; d++) { const i = here + d, want = this._levelFor(Math.max(0, d)), s = this.live.get(i); if (!s || s.level > want) return { i, level: want }; }
    return null;
  }
  // ms: time to spend. Returns the share of the view that is ready.
  update(s, ms = this.budget) {
    const here = Math.floor(s / SECTION), end = performance.now() + ms;
    for (const [i, st] of this.live) if (i < here - 2 || i > here + this.ahead + 2) { this._free(st); this.live.delete(i); }
    do { if (!this.gen) { const n = this._next(here); if (!n) return 1; this.gen = this._build(n.i, n.level); this.genFor = this.course; } if (this.genFor !== this.course) { this.gen = null; continue; } if (this.gen.next().done) this.gen = null; } while (performance.now() < end);
    let ready = 0; for (let d = -1; d <= this.ahead; d++) if (this.live.has(here + d)) ready++; return ready / (this.ahead + 2);
  }
}
