// Comic drawings around the robot during its gags in the main menu: stars, notes, hearts, clouds and words such as
// "POOT!". They are painted on one canvas the first time they are needed, and all of them are drawn in one go.
import * as THREE from 'three';

const INK = '#14202a', MAX = 64, CELL = 128, WIDE = 8, HIGH = 8;
const shape = (g, fill, draw, edge = 6) => { g.beginPath(); draw(); g.lineJoin = g.lineCap = 'round'; g.strokeStyle = INK; g.lineWidth = edge * 2; g.stroke(); g.fillStyle = fill; g.fill(); };
const line = (g, color, w, draw) => { for (const [c, k] of [[INK, w + 11], [color, w]]) { g.beginPath(); draw(); g.lineJoin = g.lineCap = 'round'; g.strokeStyle = c; g.lineWidth = k; g.stroke(); } };
const shine = (g, x, y, a = 9, b = 6) => { g.fillStyle = 'rgba(255,255,255,0.85)'; g.beginPath(); g.ellipse(x, y, a, b, -0.7, 0, 7); g.fill(); };
const star = (g, n, a, b) => { for (let i = 0; i < n * 2; i++) { const r = i % 2 ? b : a, q = -Math.PI / 2 + (i * Math.PI) / n; g.lineTo(Math.cos(q) * r, Math.sin(q) * r); } g.closePath(); };
const spiral = (g, r, turns) => { for (let i = 0; i <= 60; i++) { const k = i / 60, a = k * turns * Math.PI * 2; g.lineTo(Math.cos(a) * r * k, Math.sin(a) * r * k); } };
const puffs = (g, list, fill, dark) => {
  const all = (grow) => { g.beginPath(); for (const [x, y, r] of list) { g.moveTo(x + r + grow, y); g.arc(x, y, r + grow, 0, 7); } };
  all(6); g.fillStyle = INK; g.fill(); all(0); g.fillStyle = dark; g.fill();
  g.beginPath(); for (const [x, y, r] of list) { g.moveTo(x - 3 + r * 0.8, y - 5); g.arc(x - 3, y - 5, r * 0.8, 0, 7); } g.fillStyle = fill; g.fill();
  shine(g, list[0][0] - 9, list[0][1] - list[0][2] * 0.55, 8, 5);
};
// Each drawing has a square of 128 with its middle at 0, 0
const SMALL = {
  star: (g) => { shape(g, '#ffd21f', () => star(g, 5, 50, 23)); shine(g, -9, -14); },
  note: (g) => { line(g, '#ff8fc7', 10, () => { g.moveTo(12, 28); g.lineTo(12, -40); g.quadraticCurveTo(20, -20, 36, -12); }); shape(g, '#ff8fc7', () => g.ellipse(-3, 30, 18, 13, -0.35, 0, 7)); },
  notes: (g) => { line(g, '#8fe3ff', 10, () => { g.moveTo(-16, 28); g.lineTo(-16, -30); g.lineTo(34, -40); g.lineTo(34, 18); }); shape(g, '#8fe3ff', () => g.ellipse(-28, 30, 15, 11, -0.35, 0, 7)); shape(g, '#8fe3ff', () => g.ellipse(22, 20, 15, 11, -0.35, 0, 7)); },
  heart: (g) => { shape(g, '#ff4d6d', () => { g.moveTo(0, 44); g.bezierCurveTo(-64, 0, -40, -48, 0, -18); g.bezierCurveTo(40, -48, 64, 0, 0, 44); }); shine(g, -22, -14, 10, 7); },
  drop: (g) => { shape(g, '#7fd4ff', () => { g.moveTo(0, -46); g.bezierCurveTo(10, -18, 30, 0, 30, 18); g.arc(0, 18, 30, 0, Math.PI); g.bezierCurveTo(-30, 0, -10, -18, 0, -46); }); shine(g, -11, 16, 7, 10); },
  zzz: (g) => line(g, '#9fd0ff', 15, () => { g.moveTo(-28, -32); g.lineTo(28, -32); g.lineTo(-28, 32); g.lineTo(28, 32); }),
  stink: (g) => line(g, '#a8d93c', 12, () => { g.moveTo(-6, 48); g.bezierCurveTo(-44, 24, 34, 14, 2, -8); g.bezierCurveTo(-28, -26, 22, -34, 8, -50); }),
  sparkle: (g) => { shape(g, '#fff27a', () => star(g, 4, 52, 13)); g.beginPath(); star(g, 4, 30, 7); g.fillStyle = '#ffffff'; g.fill(); },
  wow: (g) => { shape(g, '#ffcf2e', () => { g.moveTo(-15, -48); g.lineTo(15, -48); g.lineTo(9, 12); g.lineTo(-9, 12); g.closePath(); }); shape(g, '#ffcf2e', () => g.arc(0, 38, 12, 0, 7)); },
  huh: (g) => { line(g, '#ff9a2e', 16, () => { g.moveTo(-24, -20); g.bezierCurveTo(-24, -54, 28, -52, 24, -20); g.bezierCurveTo(22, -4, 0, -4, 0, 14); }); shape(g, '#ff9a2e', () => g.arc(0, 42, 9, 0, 7)); },
  swirl: (g) => line(g, '#d9bcff', 11, () => spiral(g, 46, 2.4)),
  gas: (g) => puffs(g, [[-4, -14, 30], [-30, 8, 21], [26, 6, 24], [0, 20, 25]], '#c3ec62', '#8fc231'),
  gas2: (g) => puffs(g, [[8, -10, 27], [-22, -4, 24], [28, 16, 18], [-4, 20, 24]], '#b4e255', '#82b62c'),
  dust: (g) => puffs(g, [[-4, -10, 28], [-30, 10, 20], [26, 8, 24], [0, 20, 22]], '#ffffff', '#cfd8dc'),
  gear: (g) => { shape(g, '#b9c6d2', () => star(g, 8, 48, 35)); shape(g, '#37424d', () => g.arc(0, 0, 14, 0, 7), 4); },
  line: (g) => { g.beginPath(); g.roundRect(-46, -7, 92, 14, 7); g.fillStyle = '#ffffff'; g.fill(); },
};
// Words take two or three squares side by side
const WORDS = { poot: ['POOT!', '#c8f05a', 2], toot: ['TOOT!', '#c8f05a', 2], prrt: ['PRRRT!', '#a8dd3a', 3], kaboom: ['FWOOOSH!', '#ffb52e', 3], boing: ['BOING!', '#ff8fc7', 3], achoo: ['ACHOO!', '#8fe3ff', 3], burp: ['BUUURP!', '#ffcf2e', 3], quack: ['QUACK!', '#ffe04d', 3], splat: ['SPLAT!', '#ff9a7a', 3], pfff: ['pfff...', '#c8f05a', 3], hic: ['HIC!', '#ffcf2e', 2], pop: ['POP!', '#ffffff', 2], bonk: ['BONK!', '#ff9a2e', 2], haha: ['HA HA!', '#fff27a', 3], oops: ['oops', '#ffffff', 2], tada: ['TA-DA!', '#fff27a', 3] };

const cells = {}; // name -> [x, y, width, height] of the sheet, 0 to 1
function paint() {
  const c = document.createElement('canvas'), g = c.getContext('2d');
  c.width = WIDE * CELL; c.height = HIGH * CELL;
  let n = 0;
  const at = (name, w, draw) => { if ((n % WIDE) + w > WIDE) n += WIDE - (n % WIDE); const x = n % WIDE, y = Math.floor(n / WIDE); n += w; cells[name] = [x / WIDE, y / HIGH, w / WIDE, 1 / HIGH]; g.save(); g.translate((x + w / 2) * CELL, (y + 0.5) * CELL); draw(); g.restore(); };
  for (const [name, draw] of Object.entries(SMALL)) at(name, 1, () => draw(g));
  const long = Object.entries(WORDS).filter((e) => e[1][2] === 3), short = Object.entries(WORDS).filter((e) => e[1][2] === 2), rows = [];
  while (long.length || short.length) rows.push(...long.splice(0, 2), ...short.splice(0, long.length ? 1 : 2)); // two long words and a short one fill a row
  for (const [name, [text, color, w]] of rows) at(name, w, () => {
    g.rotate(-0.05); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    let size = 76; do { g.font = `800 ${size -= 2}px Oxanium, "Arial Black", sans-serif`; } while (g.measureText(text).width > w * CELL - 34);
    g.strokeStyle = INK; g.lineWidth = 19; g.strokeText(text, 0, 5); g.fillStyle = color; g.fillText(text, 0, 2);
  });
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.anisotropy = 4;
  return t;
}

const R = (a, b) => a + Math.random() * (b - a);
export class Doodles {
  constructor(scene) { this.scene = scene; this.list = []; }
  _make() {
    const g = (this.geometry = new THREE.InstancedBufferGeometry()), q = new THREE.PlaneGeometry(1, 1), attr = (n) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4).setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a; };
    g.index = q.index; g.setAttribute('position', q.attributes.position);
    this.a = attr('aAt'); this.b = attr('aCell'); this.c = attr('aTurn');
    // Cut out with hard edges and written into the depth, so that the depth of field in the menu doesn't wash them out
    this.mat = new THREE.ShaderMaterial({ uniforms: { tPic: { value: paint() } }, side: THREE.DoubleSide, alphaToCoverage: true,
      vertexShader: `attribute vec4 aAt, aCell, aTurn; varying vec2 vU; void main(){ float s = sin(aTurn.x), c = cos(aTurn.x); vec2 p = mat2(c, s, -s, c) * (position.xy * vec2(aCell.z / aCell.w * ${(WIDE / HIGH).toFixed(4)}, 1.0) * aTurn.yz);
        vU = aCell.xy + vec2(position.x + 0.5, 0.5 - position.y) * aCell.zw; vec4 mv = viewMatrix * vec4(aAt.xyz, 1.0); mv.xy += p * aAt.w; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `uniform sampler2D tPic; varying vec2 vU; void main(){ vec4 t = texture2D(tPic, vU); float a = clamp((t.a - 0.5) / max(fwidth(t.a), 0.001) + 0.5, 0.0, 1.0); if (a < 0.02) discard; vec3 c = t.rgb / max(t.a, 0.4); gl_FragColor = vec4(c * (0.9 + 0.5 * c), a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.scene.add(this.mesh);
  }
  // at: where (Vector3). o: { size, life, vx, vy, vz, gravity, drag, turn, spin, grow, sway, wait }
  add(name, at, o = {}) {
    if (!this.mesh) this._make();
    if (!cells[name]) return;
    if (this.list.length >= MAX) this.list.shift();
    this.list.push({ cell: cells[name], x: at.x, y: at.y, z: at.z, vx: 0, vy: 0, vz: 0, size: 0.2, life: 1.2, gravity: 0, drag: 1, turn: R(-0.2, 0.2), spin: 0, grow: 0, sway: 0, seed: R(0, 9), ...o, age: -(o.wait || 0) });
  }
  update(dt) {
    if (!this.mesh) return;
    this.list = this.list.filter((d) => (d.age += dt) < d.life);
    let n = 0;
    for (const d of this.list) {
      if (d.age < 0) continue;
      const k = Math.exp(-d.drag * dt), t = d.age / d.life;
      d.vx *= k; d.vz *= k; d.vy = (d.vy - d.gravity * dt) * k; d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt; d.turn += d.spin * dt;
      // pops in a little too large and shrinks away at the end: no fading, like ink on paper
      const a = Math.min(1, d.age / 0.16), s = d.size * (1 + d.grow * t) * (a < 1 ? 1.25 * a * (2 - a) - 0.25 * a ** 4 : 1) * Math.min(1, (1 - t) * 5), w = d.sway ? Math.sin(d.age * 4 + d.seed) * d.sway : 0;
      this.a.array.set([d.x + w, d.y, d.z, s], n * 4); this.b.array.set(d.cell, n * 4); this.c.array.set([d.turn + w, 1, 1, 0], n * 4); n++;
    }
    this.geometry.instanceCount = n;
    this.mesh.visible = n > 0;
    if (n) for (const a of [this.a, this.b, this.c]) a.needsUpdate = true;
  }
  clear() { this.list.length = 0; }
  shift(dx, dz) { for (const d of this.list) { d.x += dx; d.z += dz; } }
}
