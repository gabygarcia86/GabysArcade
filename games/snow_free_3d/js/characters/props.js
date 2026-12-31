// Small things for the rider's gags in the main menu: an egg that hatches, a chick, a snowball and the snow
// that sticks to the goggles. Built in code when a gag first needs them, so the menu downloads nothing extra.
import * as THREE from 'three';
import { shade } from '../effects/shading.js';
import { rng, TAU } from '../core/utils.js';

const mat = (color, { thin = 0, ...o } = {}) => shade(new THREE.MeshStandardMaterial({ color, roughness: 0.6, ...o }), { still: true, id: 'prop', thin });
const add = (g, geo, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const q = new THREE.Mesh(geo, m); q.position.set(x, y, z); q.rotation.set(rx, ry, rz); q.castShadow = q.receiveShadow = true; g.add(q); return q; };
// A ball with bumps in it, for snow and down
function lumpy(r, bumps, seed, detail = 28) {
  const g = new THREE.SphereGeometry(r, detail, Math.round(detail * 0.7)), p = g.attributes.position, q = rng(seed, 5), w = Array.from({ length: 7 }, () => [q.range(-1, 1), q.range(-1, 1), q.range(-1, 1), q.range(3, 9), q() * 7]), v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).normalize(); let k = 0; for (const a of w) k += Math.sin((v.x * a[0] + v.y * a[1] + v.z * a[2]) * a[3] + a[4]); v.multiplyScalar(r * (1 + k / 7 * bumps)); p.setXYZ(i, v.x, v.y, v.z); } g.computeVertexNormals(); return g;
}

// The egg stands on its round end, 0.27 m tall. The zigzag crack runs around it a little above the middle.
const TALL = 0.27, eggR = (y) => { const k = y / TALL; return 0.104 * Math.sqrt(Math.max(0, 1 - (2 * k - 1) ** 2)) * (1.10 - 0.30 * k); }, TEETH = 9;
function shell(top) {
  const n = TEETH * 8, m = 22, pos = [], idx = []; for (const inside of [0, 1]) for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) { const a = i / n * TAU, tooth = Math.abs((i / 8 * 2) % 2 - 1), cut = TALL * (0.52 + 0.11 * (tooth - 0.5)), u = Math.sin(j / m * Math.PI / 2), y = top ? TALL - (TALL - cut) * u : cut * u, r = Math.max(0, eggR(y) - inside * 0.005); pos.push(Math.cos(a) * r, y + (inside ? (top ? -0.004 : 0.004) : 0), Math.sin(a) * r); }
  const q = n + 1, half = q * (m + 1); for (const s of [0, 1]) for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = s * half + j * q + i, b = a + q, f = !!s === top; if (f) idx.push(a, b, a + 1, a + 1, b, b + 1); else idx.push(a, a + 1, b, a + 1, b + 1, b); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
export function makeEgg() {
  const g = new THREE.Group(), m = mat('#fff1da', { roughness: 0.42, side: THREE.DoubleSide, thin: 0.3 }); add(g, shell(false), m); g.top = add(g, shell(true), m); g.chick = makeChick(); g.add(g.chick); g.visible = false; return g;
}
function makeChick() {
  const g = new THREE.Group(), down = mat('#ffd53d', { roughness: 0.95, thin: 0.5 }), beak = mat('#ff8a1f', { roughness: 0.45 }), eye = mat('#0d0f14', { roughness: 0.12 }), white = mat('#ffffff', { roughness: 0.3 }), blush = mat('#ff9a6b', { roughness: 1 });
  add(g, lumpy(0.072, 0.07, 3).scale(1, 0.95, 1.05), down, 0, 0.068, 0); const h = (g.head = new THREE.Group()); h.position.set(0, 0.150, 0.012); g.add(h); add(h, lumpy(0.060, 0.05, 4), down);
  add(h, new THREE.ConeGeometry(0.018, 0.034, 14).rotateX(Math.PI / 2).scale(1.2, 0.62, 1), beak, 0, -0.006, 0.068); add(h, new THREE.ConeGeometry(0.014, 0.022, 14).rotateX(Math.PI / 2).scale(1.1, 0.5, 1), beak, 0, -0.018, 0.061);
  for (const s of [-1, 1]) { add(h, new THREE.SphereGeometry(0.0145, 18, 14).scale(1, 1.25, 0.7), eye, s * 0.027, 0.012, 0.050); add(h, new THREE.SphereGeometry(0.0045, 10, 8), white, s * 0.027 + 0.004, 0.020, 0.0605); add(h, new THREE.SphereGeometry(0.010, 12, 8).scale(1.2, 0.8, 0.4), blush, s * 0.043, -0.012, 0.042, 0, s * 0.8); add(g, new THREE.ConeGeometry(0.004, 0.02, 6), beak, s * 0.022, 0.004, 0.012); }
  for (let i = -1; i <= 1; i++) add(h, new THREE.ConeGeometry(0.0085, 0.045, 8), down, i * 0.009, 0.070, -0.004, -0.35, 0, -i * 0.5);
  g.wings = [-1, 1].map((s) => { const w = new THREE.Group(); w.position.set(s * 0.066, 0.085, 0); add(w, new THREE.SphereGeometry(0.036, 18, 12).scale(0.35, 1, 0.75), down, s * 0.006, -0.022, 0); g.add(w); return w; }); return g;
}
const snow = () => mat('#eef4fb', { roughness: 0.85, thin: 0.35 });
export function makeSnowball() { const g = new THREE.Group(); add(g, lumpy(0.10, 0.16, 8, 30), snow()); g.visible = false; return g; }
// Snow that covers the goggles, in the head's own space
export function makeSplat() {
  const g = new THREE.Group(), m = snow(), q = rng(12, 2); add(g, lumpy(0.088, 0.22, 21, 34).scale(1.12, 0.86, 0.50), m, 0, 0.045, 0.128); for (let i = 0; i < 11; i++) { const a = i / 11 * TAU, r = q.range(0.075, 0.105); add(g, lumpy(q.range(0.016, 0.034), 0.25, 30 + i, 14), m, Math.cos(a) * r, 0.045 + Math.sin(a) * r * 0.85, 0.112 - Math.abs(Math.cos(a)) * 0.030); } g.visible = false; return g;
}
