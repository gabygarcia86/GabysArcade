// Comic drawings around the rider in the main menu: stars, notes, hearts, sweat, stink. They are painted
// on a canvas the first time they're needed, and all of them are drawn in one go.
// The faces that show on the goggles are painted here too.
import * as THREE from 'three';
import { clamp } from '../core/utils.js';

export const D = { star: 0, note: 1, notes: 2, heart: 3, drop: 4, z: 5, stink: 6, sparkle: 7, wow: 8, huh: 9, bubble: 10, angry: 11, swirl: 12, feather: 13, line: 14, tear: 15 };
export const EYES = { wide: 0, happy: 1, squint: 2, closed: 3, dizzy: 4, sly: 5, shock: 6, hearts: 7, sad: 8, robot: 9, left: 10, right: 11 };
const INK = '#14202f', MAX = 72;

const shape = (g, fill, draw, edge = 7) => { g.beginPath(); draw(); g.lineJoin = g.lineCap = 'round'; g.strokeStyle = INK; g.lineWidth = edge * 2; g.stroke(); g.fillStyle = fill; g.fill(); };
const stroke = (g, color, w, draw) => { for (const [c, k] of [[INK, w + 13], [color, w]]) { g.beginPath(); draw(); g.lineJoin = g.lineCap = 'round'; g.strokeStyle = c; g.lineWidth = k; g.stroke(); } };
const heart = (g, x, y, s) => { g.moveTo(x, y + s * 0.85); g.bezierCurveTo(x - s * 1.5, y - s * 0.2, x - s * 0.75, y - s * 1.15, x, y - s * 0.35); g.bezierCurveTo(x + s * 0.75, y - s * 1.15, x + s * 1.5, y - s * 0.2, x, y + s * 0.85); g.closePath(); };
const star = (g, x, y, n, a, b, turn = -Math.PI / 2) => { for (let i = 0; i < n * 2; i++) { const r = i % 2 ? b : a, q = turn + i * Math.PI / n; g.lineTo(x + Math.cos(q) * r, y + Math.sin(q) * r); } g.closePath(); };
const spiral = (g, x, y, r, turns = 2.4, dir = 1) => { for (let i = 0; i <= 60; i++) { const k = i / 60, a = k * turns * Math.PI * 2 * dir; g.lineTo(x + Math.cos(a) * r * k, y + Math.sin(a) * r * k); } };

// Each drawing has a square of 128, with its middle at 0, 0
const DRAW = [
  (g) => { shape(g, '#ffd21f', () => star(g, 0, 3, 5, 48, 22)); g.fillStyle = '#fff3a8'; g.beginPath(); g.ellipse(-10, -10, 9, 6, -0.7, 0, 7); g.fill(); },
  (g) => { stroke(g, '#ff8fc7', 9, () => { g.moveTo(10, 28); g.lineTo(10, -40); g.quadraticCurveTo(18, -20, 34, -12); }); shape(g, '#ff8fc7', () => g.ellipse(-4, 30, 17, 13, -0.35, 0, 7), 6); },
  (g) => { stroke(g, '#8fe3ff', 9, () => { g.moveTo(-16, 28); g.lineTo(-16, -30); g.lineTo(32, -40); g.lineTo(32, 18); }); stroke(g, '#8fe3ff', 7, () => { g.moveTo(-14, -16); g.lineTo(30, -26); }); for (const [x, y] of [[-28, 30], [20, 20]]) shape(g, '#8fe3ff', () => g.ellipse(x, y, 15, 11, -0.35, 0, 7), 6); },
  (g) => { shape(g, '#ff4d6d', () => heart(g, 0, 4, 40)); g.fillStyle = '#ffc2cd'; g.beginPath(); g.ellipse(-20, -14, 10, 7, -0.6, 0, 7); g.fill(); },
  (g) => { shape(g, '#7fd4ff', () => { g.moveTo(0, -46); g.bezierCurveTo(10, -18, 30, 0, 30, 18); g.arc(0, 18, 30, 0, Math.PI); g.bezierCurveTo(-30, 0, -10, -18, 0, -46); }); g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(-11, 18, 6, 12, 0.3, 0, 7); g.fill(); },
  (g) => stroke(g, '#8ec5ff', 14, () => { g.moveTo(-30, -34); g.lineTo(30, -34); g.lineTo(-30, 34); g.lineTo(30, 34); }),
  (g) => stroke(g, '#a5d63f', 11, () => { g.moveTo(-6, 48); g.bezierCurveTo(-44, 24, 34, 14, 2, -8); g.bezierCurveTo(-28, -26, 22, -34, 8, -50); }),
  (g) => { shape(g, '#fff27a', () => star(g, 0, 0, 4, 52, 13)); g.beginPath(); star(g, 0, 0, 4, 34, 8); g.fillStyle = '#ffffff'; g.fill(); },
  (g) => { shape(g, '#ffcf2e', () => { g.moveTo(-15, -48); g.lineTo(15, -48); g.lineTo(9, 12); g.lineTo(-9, 12); g.closePath(); }); shape(g, '#ffcf2e', () => g.arc(0, 36, 12, 0, 7)); },
  (g) => { stroke(g, '#ff9a2e', 16, () => { g.moveTo(-24, -20); g.bezierCurveTo(-24, -54, 28, -52, 24, -20); g.bezierCurveTo(22, -4, 0, -4, 0, 14); }); shape(g, '#ff9a2e', () => g.arc(0, 42, 9, 0, 7)); },
  (g) => { g.beginPath(); g.arc(0, 0, 50, 0, 7); g.fillStyle = 'rgba(170,220,255,0.55)'; g.fill(); g.strokeStyle = '#ffffff'; g.lineWidth = 7; g.stroke(); g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(-19, -20, 14, 8, -0.75, 0, 7); g.fill(); },
  (g) => stroke(g, '#ff3b30', 12, () => { for (const [a, b] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) { g.moveTo(a * 12, b * 44); g.quadraticCurveTo(a * 12, b * 12, a * 44, b * 12); } }),
  (g) => stroke(g, '#d9bcff', 11, () => spiral(g, 0, 0, 46)),
  (g) => { shape(g, '#ffffff', () => { g.moveTo(-40, 34); g.bezierCurveTo(-34, -10, 0, -46, 42, -40); g.bezierCurveTo(44, 0, 6, 32, -40, 34); }, 6); stroke(g, '#c8d3df', 3, () => { g.moveTo(-34, 30); g.quadraticCurveTo(-4, 8, 28, -28); }); },
  (g) => { g.beginPath(); g.roundRect(-46, -7, 92, 14, 7); g.fillStyle = '#ffffff'; g.fill(); },
  (g) => { g.beginPath(); g.arc(0, 0, 26, 0, 7); g.fillStyle = '#eef6ff'; g.fill(); },
];
// Each face has 256 by 128: two eyes, 74 to each side of the middle
const both = (g, f) => { for (const k of [-1, 1]) { g.save(); g.translate(k * 62, 0); f(k); g.restore(); } };
const ball = (g, px, py, pr, r = 40) => { shape(g, '#ffffff', () => g.ellipse(0, 0, r, r * 1.12, 0, 0, 7), 6); g.fillStyle = INK; g.beginPath(); g.arc(px, py, pr, 0, 7); g.fill(); g.fillStyle = '#ffffff'; g.beginPath(); g.arc(px - pr * 0.32, py - pr * 0.36, pr * 0.3, 0, 7); g.fill(); };
const FACE = [
  (g) => both(g, (k) => ball(g, -k * 6, 2, 19)),
  (g) => both(g, () => stroke(g, '#ffffff', 13, () => { g.moveTo(-32, 16); g.quadraticCurveTo(0, -46, 32, 16); })),
  (g) => both(g, (k) => stroke(g, '#ffffff', 13, () => { g.moveTo(k * 28, -28); g.lineTo(-k * 20, 0); g.lineTo(k * 28, 28); })),
  (g) => both(g, () => stroke(g, '#ffffff', 12, () => { g.moveTo(-32, -4); g.quadraticCurveTo(0, 30, 32, -4); })),
  (g) => both(g, (k) => { shape(g, '#ffffff', () => g.arc(0, 0, 42, 0, 7), 6); g.beginPath(); spiral(g, 0, 0, 36, 2.6, k); g.strokeStyle = INK; g.lineWidth = 7; g.stroke(); }),
  (g) => both(g, () => { ball(g, 17, 10, 17); g.save(); g.beginPath(); g.ellipse(0, 0, 47, 52, 0, 0, 7); g.clip(); g.fillStyle = '#31506f'; g.fillRect(-60, -64, 120, 58); g.restore(); stroke(g, '#ffffff', 3, () => { g.moveTo(-42, -5); g.lineTo(42, -5); }); }),
  (g) => both(g, () => ball(g, 0, 0, 7, 46)),
  (g) => both(g, () => shape(g, '#ff4d6d', () => heart(g, 0, 2, 36), 6)),
  (g) => both(g, (k) => { ball(g, 0, 8, 20); g.fillStyle = '#7fd4ff'; g.beginPath(); g.ellipse(0, 32, 30, 11, 0, 0, 7); g.fill(); stroke(g, '#ffffff', 7, () => { g.moveTo(-k * 34, -50); g.lineTo(k * 30, -36); }); }),
  (g) => both(g, () => { g.shadowColor = '#ff2a2a'; g.shadowBlur = 18; g.fillStyle = '#ff5a4a'; g.beginPath(); g.roundRect(-30, -22, 60, 44, 8); g.fill(); g.shadowBlur = 0; g.fillStyle = '#ffd9c9'; g.fillRect(-20, -4, 40, 8); }),
  (g) => both(g, () => ball(g, -19, 2, 18)),
  (g) => both(g, () => ball(g, 19, 2, 18)),
];
const sheet = (list, cols, rows, w, h) => { const c = document.createElement('canvas'); c.width = cols * w; c.height = rows * h; const g = c.getContext('2d'); list.forEach((f, i) => { g.save(); g.beginPath(); g.rect((i % cols) * w, Math.floor(i / cols) * h, w, h); g.clip(); g.translate((i % cols + 0.5) * w, (Math.floor(i / cols) + 0.5) * h); f(g); g.restore(); }); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
export const eyeSheet = () => sheet(FACE, 4, 3, 256, 128);

export class Doodles {
  constructor(scene) {
    this.list = []; this.pins = []; const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1); g.index = q.index; g.setAttribute('position', q.attributes.position); this.a = [0, 1].map((i) => { const b = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4); b.setUsage(THREE.DynamicDrawUsage); g.setAttribute(`a${i}`, b); return b; }); g.instanceCount = 0;
    // They write depth, so the blurred background of the menu doesn't blur them as well
    this.mat = new THREE.ShaderMaterial({ uniforms: { uMap: { value: sheet(DRAW, 4, 4, 128, 128) }, uLight: { value: 1 } }, transparent: true,
      vertexShader: `attribute vec4 a0, a1; varying vec2 vP; varying vec2 vK; void main(){ vP = position.xy + 0.5; vK = a1.xz; float c = cos(a1.y), s = sin(a1.y); vec4 mv = viewMatrix * vec4(a0.xyz, 1.0); mv.xy += mat2(c, s, -s, c) * position.xy * a0.w; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `varying vec2 vP; varying vec2 vK; uniform sampler2D uMap; uniform float uLight; void main(){ float c = floor(vK.x + 0.5); vec4 t = texture2D(uMap, (vec2(mod(c, 4.0), 3.0 - floor(c / 4.0)) + clamp(vP, 0.01, 0.99)) / 4.0); t.a *= vK.y; if (t.a < 0.12) discard; gl_FragColor = vec4(t.rgb * uLight, t.a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 8; this.mesh.visible = false; scene.add(this.mesh);
  }
  // One that moves by itself. o: { v: [x, y, z] speed, life, size, rot, spin, fall, drag, sway, grow }
  add(cell, p, o = {}) { if (this.list.length >= MAX - 16) this.list.shift(); this.list.push({ cell, x: p.x, y: p.y, z: p.z, v: o.v ? [...o.v] : [0, 0, 0], age: 0, life: o.life ?? 1, size: o.size ?? 0.2, rot: o.rot ?? 0, spin: o.spin ?? 0, fall: o.fall ?? 0, drag: o.drag ?? 0, sway: o.sway ?? 0, grow: o.grow ?? 1, seed: Math.random() * 7 }); }
  // One for this frame only, at a place that the animation decides
  pin(cell, p, size, rot = 0, alpha = 1) { if (this.pins.length < 16) this.pins.push([cell, p.x, p.y, p.z, size, rot, alpha]); }
  clear() { this.list.length = this.pins.length = 0; this.mesh.visible = false; }
  update(dt, light) {
    let n = 0; const [p, k] = this.a, put = (cell, x, y, z, size, rot, alpha) => { const i = n++ * 4; p.array[i] = x; p.array[i + 1] = y; p.array[i + 2] = z; p.array[i + 3] = size; k.array[i] = cell; k.array[i + 1] = rot; k.array[i + 2] = alpha; };
    for (const d of this.list) { d.age += dt; if (d.age >= d.life) continue; const q = Math.exp(-d.drag * dt); d.v[0] *= q; d.v[1] = d.v[1] * q - d.fall * dt; d.v[2] *= q; d.x += d.v[0] * dt; d.y += d.v[1] * dt; d.z += d.v[2] * dt; d.rot += d.spin * dt; const u = d.age / d.life, pop = clamp(d.age / 0.12, 0, 1); put(d.cell, d.x + Math.sin(d.age * 5 + d.seed) * d.sway, d.y, d.z, d.size * (0.4 + pop * 0.75 - clamp((d.age - 0.12) / 0.1, 0, 1) * 0.15) * (1 + (d.grow - 1) * u), d.rot + Math.sin(d.age * 6 + d.seed) * d.sway * 3, clamp((1 - u) * 4, 0, 1)); }
    this.list = this.list.filter((d) => d.age < d.life); for (const q of this.pins) put(...q); this.pins.length = 0; this.mesh.geometry.instanceCount = n; this.mesh.visible = n > 0; p.needsUpdate = k.needsUpdate = n > 0; this.mat.uniforms.uLight.value = light;
  }
}
