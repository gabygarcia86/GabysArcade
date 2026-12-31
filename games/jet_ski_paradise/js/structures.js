// Things built in code because their size depends on the course: ramps, the inflatable arch,
// rings, waterfalls and the islands on the horizon.
import * as THREE from 'three';
import { propMaterial, propMat, setSurface } from './scenery.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const UP = V(0, 1, 0);

// Collects boxes and tubes with a colour and a surface from scenery.js into one mesh.
export class Builder {
  constructor() { this.pos = []; this.nor = []; this.uv = []; this.col = []; this.idx = []; this.runs = []; }

  vert(p, n, u, v, c) {
    this.pos.push(p.x, p.y, p.z); this.nor.push(n.x, n.y, n.z); this.uv.push(u, v); this.col.push(c.r, c.g, c.b);
    return this.pos.length / 3 - 1;
  }

  run(surface, fn) {
    const from = this.pos.length / 3;
    fn();
    this.runs.push([from, this.pos.length / 3 - from, surface]);
  }

  // Four corners, counter-clockwise from outside.
  quad(a, b, c, d, surface, color, tile = 1) {
    const col = new THREE.Color(color), n = b.clone().sub(a).cross(d.clone().sub(a)).normalize();
    const w = a.distanceTo(b) * tile, h = a.distanceTo(d) * tile;
    this.run(surface, () => {
      const i = [this.vert(a, n, 0, 0, col), this.vert(b, n, w, 0, col), this.vert(c, n, w, h, col), this.vert(d, n, 0, h, col)];
      this.idx.push(i[0], i[1], i[2], i[0], i[2], i[3]);
    });
  }

  // A round bar along points. rad(t) and color(t) may be functions of the way from 0 to 1.
  tube(points, rad, sides, surface, color, { caps = true, flat = 1, up = UP } = {}) {
    const R = typeof rad === 'function' ? rad : () => rad, C = typeof color === 'function' ? color : () => color;
    const n = points.length, c = new THREE.Color(), t = V(), x = V(), y = V(), d = V(), p = V();
    let len = 0, rings = 0;
    this.run(surface, () => {
      const first = this.pos.length / 3;
      for (let i = 0; i < n; i++) {
        t.subVectors(points[Math.min(n - 1, i + 1)], points[Math.max(0, i - 1)]).normalize();
        x.crossVectors(Math.abs(t.dot(up)) > 0.95 ? V(1, 0, 0) : up, t).normalize();
        y.crossVectors(t, x);
        if (i) len += points[i].distanceTo(points[i - 1]);
        const k = i / (n - 1), r = R(k, i);
        // Two rings where the colour changes, for a clean edge.
        const now = C(k, i), was = i ? C((i - 1) / (n - 1), i - 1) : now;
        for (const shade of was === now || i === n - 1 ? [was] : [was, now]) {
          c.set(shade);
          rings++;
          for (let s = 0; s <= sides; s++) {
            const a = s / sides * Math.PI * 2;
            d.copy(x).multiplyScalar(Math.cos(a)).addScaledVector(y, Math.sin(a) * flat);
            p.copy(points[i]).addScaledVector(d, r);
            this.vert(p, d.normalize(), s / sides, len * 0.5, c);
          }
        }
      }
      for (let i = 0; i < rings - 1; i++) for (let s = 0; s < sides; s++) {
        const a = first + i * (sides + 1) + s, b = a + sides + 1;
        this.idx.push(a, a + 1, b, b, a + 1, b + 1);
      }
      if (caps) for (const e of [0, n - 1]) {
        t.subVectors(points[Math.min(n - 1, e + 1)], points[Math.max(0, e - 1)]).normalize().multiplyScalar(e ? 1 : -1);
        c.set(C(e ? 1 : 0, e));
        const m = this.vert(points[e], t, 0, 0, c), ring = [];
        for (let s = 0; s <= sides; s++) { const q = (first + (e ? rings - 1 : 0) * (sides + 1) + s) * 3; ring.push(this.vert(V(this.pos[q], this.pos[q + 1], this.pos[q + 2]), t, 0, 0, c)); }
        for (let s = 0; s < sides; s++) this.idx.push(m, ring[s + (e ? 0 : 1)], ring[s + (e ? 1 : 0)]);
      }
    });
    return this;
  }

  bar(a, b, r, surface, color, sides = 6) { return this.tube([a, b], r, sides, surface, color); }

  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setIndex(this.idx);
    for (const [from, n, surface] of this.runs) setSurface(g, from, n, surface);
    return g;
  }
}

function mesh(g, m, cast = true) {
  const o = new THREE.Mesh(g, m);
  o.castShadow = cast; o.receiveShadow = true;
  return o;
}

// ---------------------------------------------------------------- Ramps
// The painted non-slip deck: chevrons that point up the ramp, scuffed where hulls slide.
const decks = new Map();
function deckMaterial(color, len, width) {
  const key = `${color},${len},${width}`;
  if (decks.has(key)) return decks.get(key);
  const W = 256, H = 512, cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const g = cv.getContext('2d');
  g.fillStyle = '#1d222b'; g.fillRect(0, 0, W, H);
  const px = W / width, step = 2.7 * H / len, arm = 1.7 * H / len, thick = 1.15 * H / len;
  g.fillStyle = color;
  for (let y = -step; y < H + step; y += step) {
    g.beginPath();
    g.moveTo(0, y + arm); g.lineTo(W / 2, y); g.lineTo(W, y + arm); g.lineTo(W, y + arm + thick); g.lineTo(W / 2, y + thick); g.lineTo(0, y + arm + thick);
    g.fill();
  }
  g.fillStyle = '#f2f4f6'; // borders and the lip
  g.fillRect(0, 0, px * 0.38, H); g.fillRect(W - px * 0.38, 0, px * 0.38, H); g.fillRect(0, 0, W, H / len * 0.4);
  // Panel seams.
  g.fillStyle = 'rgba(0,0,0,0.5)';
  for (let y = 0; y < H; y += H / len * 2) g.fillRect(0, y, W, 1.5);
  g.fillRect(W / 2 - 1, 0, 2, H);
  let s = 7;
  const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  for (let i = 0; i < 9000; i++) { g.fillStyle = r() < 0.5 ? 'rgba(255,255,255,0.09)' : 'rgba(0,0,0,0.13)'; g.fillRect(r() * W, r() * H, 1.6, 1.6); }
  g.lineCap = 'round';
  for (let i = 0; i < 70; i++) { // scuffs
    const x = W * (0.2 + 0.6 * r()), y = r() * H, l = 20 + r() * 110;
    g.strokeStyle = r() < 0.6 ? `rgba(220,226,232,${0.05 + r() * 0.12})` : `rgba(10,12,16,${0.08 + r() * 0.14})`;
    g.lineWidth = 1 + r() * 4;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 14, y + l); g.stroke();
  }
  const wet = g.createLinearGradient(0, H * 0.72, 0, H); // darker where the sea washes over
  wet.addColorStop(0, 'rgba(14,30,34,0)'); wet.addColorStop(1, 'rgba(14,30,34,0.55)');
  g.fillStyle = wet; g.fillRect(0, 0, W, H);
  const map = new THREE.CanvasTexture(cv);
  map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  const m = new THREE.MeshStandardMaterial({ map, roughness: 0.62, side: THREE.DoubleSide });
  m.userData.shared = true;
  decks.set(key, m);
  return m;
}

export function rampObject(len, width, height, color) {
  const base = -0.7, hw = width / 2, group = new THREE.Group();
  const top = (u) => base + (height - base) * Math.pow(Math.max(0, u) / len, 1.35);
  // Deck
  const seg = 16, pos = [], uv = [], idx = [];
  for (let i = 0; i <= seg; i++) {
    const u = i / seg * len;
    pos.push(-hw, top(u), u, hw, top(u), u); uv.push(1, i / seg, 0, i / seg);
    if (i < seg) idx.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  group.add(mesh(g, deckMaterial(color, len, width)));

  // Frame: pontoons, rails along the curve, posts, braces, and a skirt in the ramp's colour.
  const b = new Builder(), steel = '#c9d0d6', white = '#f1f4f6', dark = '#232a33';
  for (const s of [-1, 1]) {
    const x = s * hw, edge = [];
    for (let i = 0; i <= 12; i++) { const u = i / 12 * len; edge.push(V(x + s * 0.06, top(u) - 0.02, u)); }
    b.tube(edge, 0.13, 8, 'vinyl', white);
    const bays = Math.max(3, Math.round(len / 2.6)), low = -0.05;
    for (let i = 1; i <= bays; i++) {
      const u = len * i / bays - 0.12, u0 = len * (i - 1) / bays;
      if (top(u) < 0.35) continue;
      b.bar(V(x, low, u), V(x, top(u) - 0.05, u), 0.075, 'metal', steel);
      if (top(u) > 0.9) b.bar(V(x, low, u), V(x, top(u0) - 0.1, u0), 0.05, 'metal', steel, 5);
      if (top(u) > 3.2) b.bar(V(x, top(u) * 0.5, u), V(x, Math.max(0, top(u0) * 0.5), u0), 0.05, 'metal', steel, 5);
    }
    // Skirt just below the deck
    for (let i = 0; i < 12; i++) {
      const u0 = i / 12 * len, u1 = (i + 1) / 12 * len, d = (u) => Math.max(-0.5, top(u) - 0.16 - Math.min(0.75, height * 0.22));
      if (top(u1) < -0.2) continue;
      const q = [V(x, d(u0), u0), V(x, d(u1), u1), V(x, top(u1) - 0.04, u1), V(x, top(u0) - 0.04, u0)];
      if (s < 0) q.reverse();
      b.quad(...q, 'vinyl', i % 2 ? color : white);
    }
    // Pontoon in air chambers with straps
    const n = Math.round(len / 1.5), pts = [], rad = [], col = [];
    const put = (z, r, c) => { pts.push(V(s * (hw + 0.34), -0.2, z)); rad.push(r); col.push(c); };
    put(-0.75, 0.12, dark); put(-0.6, 0.36, color); put(-0.3, 0.5, color);
    for (let i = 0; i < n; i++) { const z = i / n * len, L = len / n, c = i % 3 === 2 ? white : color; put(z + 0.02, 0.5, c); put(z + L * 0.2, 0.565, c); put(z + L * 0.8, 0.565, c); put(z + L - 0.02, 0.5, c); }
    put(len + 0.25, 0.42, color); put(len + 0.45, 0.15, dark);
    b.tube(pts, (t, i) => rad[i], 12, 'vinyl', (t, i) => col[i]);
  }
  // Cross beams under the deck and a braced back
  for (let i = 3; i <= 8; i++) { const u = i / 8 * len - 0.12; if (top(u) > 0.3) b.bar(V(-hw, top(u) - 0.12, u), V(hw, top(u) - 0.12, u), 0.06, 'metal', steel, 5); }
  const z = len - 0.12, half = height / 2;
  for (const x of [-hw / 3, hw / 3]) b.bar(V(x, -0.1, z), V(x, height - 0.1, z), 0.065, 'metal', steel);
  for (const [x0, x1] of [[-hw, -hw / 3], [hw / 3, hw]]) { b.bar(V(x0, 0, z), V(x1, height - 0.2, z), 0.05, 'metal', steel, 5); b.bar(V(x1, 0, z), V(x0, height - 0.2, z), 0.05, 'metal', steel, 5); }
  b.bar(V(-hw, half, z), V(hw, half, z), 0.05, 'metal', steel, 5);
  b.bar(V(-hw - 0.3, -0.15, z), V(hw + 0.3, -0.15, z), 0.11, 'metal', steel);
  b.quad(V(-hw, height - 0.7, len), V(hw, height - 0.7, len), V(hw, height - 0.03, len), V(-hw, height - 0.03, len), 'vinyl', color);
  // Reflectors on the corners of the lip
  for (const s of [-1, 1]) b.tube([V(s * hw, height + 0.02, len - 0.1), V(s * hw, height + 0.45, len - 0.1)], 0.09, 8, 'glow', '#ffd98a');
  group.add(mesh(b.geometry(), propMat()));
  return group;
}

// ---------------------------------------------------------------- Inflatable start arch
export function archObject(R, H, r = 1.15) {
  const b = new Builder(), n = 88, pts = [], red = '#f0332e', white = '#f6f7f8', dark = '#1d232c';
  for (let i = 0; i <= n; i++) {
    const a = Math.PI * i / n, c = Math.cos(a), s = Math.sin(a);
    pts.push(V(R * Math.sign(c) * Math.pow(Math.abs(c), 0.62), H * Math.pow(Math.max(0, s), 0.62), 0));
  }
  pts[0].y = pts[n].y = -0.6;
  // Even steps along the arch, so that every air chamber is as long as the next.
  const even = new THREE.CatmullRomCurve3(pts, false, 'centripetal').getSpacedPoints(n);
  const cell = (i) => Math.floor(i / 4); // each chamber's colour ends at the seam between two
  b.tube(even, (t, i) => r * [0.93, 1.03, 1.05, 1.03][i % 4], 16, 'vinyl', (t, i) => (cell(i) % 3 === 1 ? white : red), { up: V(0, 0, 1) });
  for (const s of [-1, 1]) {
    b.tube([V(s * R, -0.75, 0), V(s * R, -0.6, 0), V(s * R, -0.1, 0), V(s * R, 0.05, 0)], (t, i) => [r + 0.3, r + 0.6, r + 0.6, r + 0.2][i], 18, 'vinyl', dark, { up: V(0, 0, 1) });
    for (const z of [-1, 1]) b.bar(V(s * (R - 0.4), H * 0.55, z * 0.9), V(s * (R + 2.2), -0.2, z * 4.2), 0.035, 'metal', '#d5dade', 4); // guy ropes
  }
  const a = mesh(b.geometry(), propMat());
  return a;
}

export function bannerObject(w, h, draw) {
  const cv = document.createElement('canvas');
  cv.width = 1024; cv.height = Math.round(1024 * h / w);
  draw(cv.getContext('2d'), cv.width, cv.height);
  const map = new THREE.CanvasTexture(cv);
  map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  // A slightly bulging cushion with the picture on both sides
  const g = new THREE.Group(), m = new THREE.MeshStandardMaterial({ map, roughness: 0.45 });
  for (const s of [1, -1]) {
    const p = new THREE.PlaneGeometry(w, h, 24, 6), a = p.attributes.position;
    for (let i = 0; i < a.count; i++) a.setZ(i, 0.05 + 0.3 * Math.pow(Math.max(0, 1 - (a.getY(i) / h * 2) ** 2), 0.5) * Math.pow(Math.max(0, 1 - Math.abs(a.getX(i) / w * 2) ** 8), 0.5));
    p.computeVertexNormals();
    const o = mesh(p, m);
    if (s < 0) o.rotation.y = Math.PI;
    g.add(o);
  }
  return g;
}

// ---------------------------------------------------------------- Rings
export function ringObject(r) {
  const b = new Builder(), n = 72, pts = [];
  for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2; pts.push(V(Math.cos(a) * r, Math.sin(a) * r, 0)); }
  const tail = pts[0].clone(); pts[n] = tail;
  b.tube(pts, (t, i) => 0.36 * [0.9, 1.04, 1.04][i % 3], 12, 'glowtint', (t, i) => (Math.floor(i / 6) % 2 ? '#fff0f8' : '#ff3fa4'), { caps: false, up: V(0, 0, 1) });
  const mat = propMaterial({}, true);
  mat.userData.glow.value = 0.9;
  return mesh(b.geometry(), mat);
}

// ---------------------------------------------------------------- Waterfall
// A curved sheet that rolls over the edge and falls: two layers of torn streaks at different speeds.
export function waterfallObject(width, height) {
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: true,
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uTime: { value: 0 }, uSize: { value: new THREE.Vector2(width, height) }, uLight: { value: new THREE.Color(1, 1, 1) } }]),
    vertexShader: `varying vec2 vP; varying float vFacing;
      #include <fog_pars_vertex>
      void main() { vP = uv; vec4 mvPosition = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mvPosition; vFacing = normal.y;
      #include <fog_vertex>
      }`,
    fragmentShader: `uniform float uTime; uniform vec2 uSize; uniform vec3 uLight; varying vec2 vP; varying float vFacing;
      #include <fog_pars_fragment>
      float h(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
      void main() {
        float down = 1.0 - vP.y, x = vP.x * uSize.x, y = down * uSize.y;
        // Falling water speeds up, so the streaks stretch on the way down.
        float fall = sqrt(y + 1.0) * 3.2;
        float a = n(vec2(x * 2.6, fall * 1.5 - uTime * 4.4)), b = n(vec2(x * 7.0 + 3.0, fall * 2.4 - uTime * 6.3)), c = n(vec2(x * 0.8 + 9.0, fall * 0.7 - uTime * 2.6));
        float s = a * 0.45 + b * 0.35 + c * 0.35;
        float edge = min(vP.x, 1.0 - vP.x) * uSize.x;
        float torn = smoothstep(0.0, 1.0 + down * 1.2, edge - n(vec2(y * 0.6 - uTime * 3.0, vP.x > 0.5 ? 4.0 : 8.0)) * (0.5 + down * 0.8));
        float foam = smoothstep(0.42, 0.85, s + down * 0.16);
        float foot = smoothstep(0.82, 1.0, down);
        vec3 col = mix(vec3(0.24, 0.52, 0.56), vec3(0.93, 0.98, 1.0), clamp(foam + foot * 0.7, 0.0, 1.0));
        float alpha = torn * clamp(0.42 + foam * 0.6 + foot * 0.3, 0.0, 0.96) * mix(1.0, smoothstep(0.2, 0.5, s), smoothstep(0.35, 0.9, down) * 0.6) * smoothstep(0.0, 0.05, vP.y);
        gl_FragColor = vec4(col * uLight, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
  const g = new THREE.PlaneGeometry(width, 1, 10, 16), p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const v = uv.getY(i), d = 1 - v, x = p.getX(i);
    // The first tenth flows over the top, the rest falls and spreads a little.
    const over = Math.max(0, 1 - d / 0.12), bulge = Math.sin(uv.getX(i) * Math.PI);
    p.setXYZ(i, x * (1 + d * 0.12), height - Math.pow(Math.max(0, d - 0.06) / 0.94, 1.15) * height - (1 - over) * 0.1, -over * 2.4 + Math.sqrt(d) * 1.1 + bulge * 0.5);
  }
  g.computeVertexNormals();
  return new THREE.Mesh(g, mat);
}

// ---------------------------------------------------------------- Lighthouse beam
export function beamObject(length = 70, r0 = 0.9, r1 = 5) {
  const g = new THREE.CylinderGeometry(r1, r0, length, 20, 6, true);
  g.translate(0, length / 2, 0); g.rotateZ(-Math.PI / 2);
  const p = g.attributes.position, c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { const k = Math.pow(1 - Math.min(1, p.getX(i) / length), 2.2) * 0.11; c.set([k, k * 0.9, k * 0.62], i * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  g.computeVertexNormals();
  // Brightest through the middle, nothing at the edges.
  return new THREE.Mesh(g, new THREE.ShaderMaterial({
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: 'attribute vec3 color; varying vec3 vC, vN, vE; void main() { vec4 p = modelViewMatrix * vec4(position, 1.0); vC = color; vN = normalMatrix * normal; vE = p.xyz; gl_Position = projectionMatrix * p; }',
    fragmentShader: 'varying vec3 vC, vN, vE; void main() { float k = abs(dot(normalize(vN), normalize(vE))); gl_FragColor = vec4(vC * k * k * 1.3, 1.0); }',
  }));
}

// ---------------------------------------------------------------- Horizon
// Hazy islands far beyond the course, so that the sea does not end in an empty line.
export function horizonObject(cx, cz, dist, rand, { colors = ['#5f8a5a', '#7a7a6a'], height = 1, count = 7, skip = () => false, light = null } = {}) {
  // Distance turns them blue: most of their colour is the sky's.
  const L = light || { horizon: '#bfe8ff', skyTop: '#2a78d6', night: 0 }, haze = new THREE.Color(L.horizon).lerp(new THREE.Color(L.skyTop), 0.42), bright = L.night ? 0.06 : 0.62;
  const pos = [], col = [], idx = [], a0 = rand() * 6.28;
  const low = new THREE.Color(colors[0]), high = new THREE.Color(colors[1]), c = new THREE.Color();
  for (let k = 0; k < count; k++) {
    const a = a0 + (k + (rand() - 0.5) * 0.7) / count * Math.PI * 2, D = dist * (0.9 + rand() * 0.7);
    const L = dist * (0.12 + rand() * 0.24), H = (22 + rand() * 60) * height, depth = L * 0.32;
    const seed = rand() * 100, peaks = [0, 1, 2].map(() => [rand() * 1.4 - 0.7, 0.35 + rand() * 0.65, 0.18 + rand() * 0.3]);
    if (skip(cx + Math.cos(a) * D, cz + Math.sin(a) * D)) continue;
    const NX = 40, NZ = 8, first = pos.length / 3;
    for (let j = 0; j <= NZ; j++) for (let i = 0; i <= NX; i++) {
      const u = i / NX * 2 - 1, v = j / NZ * 2 - 1;
      let h = 0;
      for (const [p, q, w] of peaks) h = Math.max(h, q * Math.exp(-(((u - p) / w) ** 2)));
      h *= Math.max(0, 1 - v * v) * Math.max(0, 1 - u ** 4);
      h *= 0.86 + 0.2 * Math.sin(u * 17 + seed + v * 5) * Math.sin(u * 9 - seed + v * 7);
      const x = u * L, z = v * depth * (1 - 0.4 * u * u);
      pos.push(cx + Math.cos(a) * D - Math.sin(a) * x + Math.cos(a) * z, h * H - 1.5, cz + Math.sin(a) * D + Math.cos(a) * x + Math.sin(a) * z);
      c.copy(low).lerp(high, Math.min(1, h * 1.2)).multiplyScalar(bright * (0.8 + 0.4 * Math.sin(i * 0.9 + seed) * Math.sin(j * 1.7 + i * 0.4))).lerp(haze, 0.55 + 0.2 * (D / dist - 0.9) - 0.12 * h);
      col.push(c.r, c.g, c.b);
    }
    for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const q = first + j * (NX + 1) + i; idx.push(q, q + 1, q + NX + 1, q + 1, q + NX + 2, q + NX + 1); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, fog: false }));
}
