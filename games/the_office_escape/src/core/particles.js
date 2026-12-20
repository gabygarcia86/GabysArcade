/*
 * One pool of sprites for every effect, drawn in a single call. Sprites face the camera;
 * paper, confetti and feathers also tumble. Each belongs to a room and dies with it.
 */
import * as THREE from "three";
import { TAU, rand } from "./util.js";

const CELLS = ["puff", "paper", "confetti", "star", "drop", "spark", "snow", "bubble", "note", "feather", "ring", "scrap", "heart", "flake", "dust", "smile"];

function atlas() {
  const S = 128, c = document.createElement("canvas");
  c.width = c.height = S * 4;
  const g = c.getContext("2d");
  const cell = (name, fn) => { const i = CELLS.indexOf(name); g.save(); g.translate((i % 4) * S + S / 2, Math.floor(i / 4) * S + S / 2); g.fillStyle = g.strokeStyle = "#fff"; fn(); g.restore(); };
  const soft = (r, stops) => { const gr = g.createRadialGradient(0, 0, 0, 0, 0, r); stops.forEach(([o, a]) => gr.addColorStop(o, `rgba(255,255,255,${a})`)); g.fillStyle = gr; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); };
  // a cartoon cloud: round lumps with a darker underside
  cell("puff", () => { const lumps = [[0, 6, 36], [-26, 10, 24], [26, 10, 25], [-14, -16, 26], [16, -18, 24]]; g.fillStyle = "rgb(185,185,185)"; lumps.forEach(([x, y, r]) => { g.beginPath(); g.arc(x, y + 5, r, 0, 7); g.fill(); }); g.fillStyle = "#fff"; lumps.forEach(([x, y, r]) => { g.beginPath(); g.arc(x - 2, y - 2, r - 3, 0, 7); g.fill(); }); });
  cell("paper", () => { g.fillRect(-34, -46, 68, 92); g.fillStyle = "rgb(150,155,170)"; for (let i = 0; i < 7; i++) g.fillRect(-25, -34 + i * 11, i % 3 === 2 ? 30 : 50, 3); });
  cell("confetti", () => g.fillRect(-22, -36, 44, 72));
  cell("star", () => { g.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 20 : 52, a = (i / 10) * TAU - Math.PI / 2; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.fill(); });
  cell("drop", () => { g.beginPath(); g.moveTo(0, -46); g.bezierCurveTo(34, 0, 30, 40, 0, 40); g.bezierCurveTo(-30, 40, -34, 0, 0, -46); g.fill(); });
  cell("spark", () => soft(58, [[0, 1], [0.2, 0.7], [1, 0]]));
  cell("snow", () => soft(40, [[0, 1], [0.5, 0.9], [1, 0]]));
  cell("bubble", () => { soft(52, [[0, 0.08], [0.8, 0.16], [0.92, 0.75], [1, 0]]); g.fillStyle = "#fff"; g.beginPath(); g.ellipse(-18, -20, 11, 7, -0.7, 0, 7); g.fill(); });
  cell("note", () => { g.beginPath(); g.ellipse(-16, 34, 19, 14, -0.4, 0, 7); g.fill(); g.fillRect(-2, -44, 7, 76); g.beginPath(); g.moveTo(5, -44); g.quadraticCurveTo(38, -24, 24, 8); g.quadraticCurveTo(26, -16, 5, -22); g.fill(); });
  cell("feather", () => { g.rotate(0.5); g.beginPath(); g.ellipse(0, 0, 14, 52, 0, 0, 7); g.fill(); g.fillStyle = "rgb(190,190,190)"; g.fillRect(-1.5, -40, 3, 96); });
  cell("ring", () => { g.lineWidth = 9; g.beginPath(); g.arc(0, 0, 48, 0, 7); g.stroke(); });
  cell("scrap", () => { g.beginPath(); g.moveTo(-26, -14); g.lineTo(8, -32); g.lineTo(30, 6); g.lineTo(2, 30); g.lineTo(-22, 18); g.fill(); });
  cell("heart", () => { g.beginPath(); g.moveTo(0, 42); g.bezierCurveTo(-70, -6, -34, -52, 0, -20); g.bezierCurveTo(34, -52, 70, -6, 0, 42); g.fill(); });
  cell("flake", () => { g.lineWidth = 6; for (let i = 0; i < 3; i++) { g.rotate(Math.PI / 3); g.beginPath(); g.moveTo(0, -44); g.lineTo(0, 44); g.moveTo(-12, -34); g.lineTo(0, -22); g.lineTo(12, -34); g.moveTo(-12, 34); g.lineTo(0, 22); g.lineTo(12, 34); g.stroke(); } });
  cell("dust", () => soft(44, [[0, 0.8], [1, 0]]));
  cell("smile", () => { g.beginPath(); g.arc(0, 0, 50, 0, 7); g.fill(); g.fillStyle = "rgb(60,40,30)"; g.beginPath(); g.arc(-17, -10, 8, 0, 7); g.arc(17, -10, 8, 0, 7); g.fill(); g.lineWidth = 8; g.strokeStyle = "rgb(60,40,30)"; g.beginPath(); g.arc(0, 4, 26, 0.3, Math.PI - 0.3); g.stroke(); });
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** What each effect looks like and how it moves. */
const KINDS = {
  fart: { cell: "puff", colors: ["#8be04a", "#a8ea55", "#6fc93c", "#c2f06a"], size: [0.25, 0.6], grow: 2.2, life: [1.2, 2.4], speed: [0.3, 1.2], up: 0.5, drag: 1.6, alpha: 0.8, spin: 0.6 },
  smoke: { cell: "puff", colors: ["#e9ecf0", "#d5dae0"], size: [0.2, 0.5], grow: 2.4, life: [0.8, 1.8], speed: [0.2, 0.9], up: 0.7, drag: 1.5, alpha: 0.7, spin: 0.5 },
  darksmoke: { cell: "puff", colors: ["#33303c", "#4b4658"], size: [0.2, 0.5], grow: 2.2, life: [0.8, 1.6], speed: [0.2, 1], up: 0.6, drag: 1.5, alpha: 0.8, spin: 0.5 },
  mist: { cell: "dust", colors: ["#dfe9f2"], size: [1.6, 3], grow: 1.2, life: [4, 8], speed: [0.05, 0.25], up: 0.02, drag: 0, alpha: 0.12, fadeIn: 0.3 },
  confetti: { cell: "confetti", colors: ["#ff4d6d", "#ffd23f", "#3ddc97", "#4d8dff", "#a283ff", "#ff8ad8"], size: [0.04, 0.08], life: [2.2, 4], speed: [1.5, 5], up: 3, drag: 1.6, gravity: 3.2, tumble: 9, settle: true },
  paper: { cell: "paper", colors: ["#ffffff", "#f4f1e6"], size: [0.16, 0.26], life: [2.5, 5], speed: [0.6, 2.4], up: 1.6, drag: 1.4, gravity: 1.8, tumble: 4, settle: true },
  feather: { cell: "feather", colors: ["#ffffff", "#f3ead8"], size: [0.1, 0.2], life: [2, 4], speed: [0.4, 1.8], up: 1.2, drag: 2.2, gravity: 1, tumble: 3, settle: true },
  star: { cell: "star", colors: ["#ffe27a", "#fff3c0", "#ffc24a"], size: [0.06, 0.15], life: [0.5, 1.1], speed: [0.8, 2.4], drag: 2, gravity: 1, glow: 1, spin: 4 },
  spark: { cell: "spark", colors: ["#ffd27a", "#ff9a3c", "#fff1c8"], size: [0.03, 0.08], life: [0.3, 0.9], speed: [1.5, 4.5], gravity: 6, glow: 1 },
  magic: { cell: "spark", colors: ["#7ef0ff", "#a283ff", "#ffffff"], size: [0.05, 0.14], life: [0.8, 1.8], speed: [0.1, 0.7], up: 0.4, glow: 1, fadeIn: 0.2 },
  ghost: { cell: "dust", colors: ["#bfe8ff", "#8fd0ff"], size: [0.2, 0.5], grow: 1.8, life: [0.8, 1.8], speed: [0.2, 0.9], up: 0.5, drag: 1, alpha: 0.6, glow: 0.8 },
  coffee: { cell: "drop", colors: ["#5b3216", "#7a4822", "#3d2110"], size: [0.05, 0.12], life: [0.4, 0.9], speed: [0.8, 2.6], up: 1.4, gravity: 7 },
  water: { cell: "drop", colors: ["#9fdcff", "#d7f2ff"], size: [0.04, 0.1], life: [0.4, 0.9], speed: [0.8, 2.8], up: 2, gravity: 8 },
  snow: { cell: "snow", colors: ["#ffffff"], size: [0.02, 0.05], life: [4, 8], speed: [0.05, 0.3], gravity: 0.12, fadeIn: 0.1 },
  dust: { cell: "dust", colors: ["#fff4da"], size: [0.012, 0.03], life: [5, 10], speed: [0.02, 0.09], alpha: 0.55, fadeIn: 0.3, glow: 0.4 },
  note: { cell: "note", colors: ["#ffe27a", "#8be9ff", "#ff9ad5", "#b9ff9a"], size: [0.14, 0.24], life: [1.2, 2], speed: [0.1, 0.5], up: 0.7, glow: 0.3, fadeIn: 0.15, sway: 1 },
  zzz: { cell: "note", colors: ["#dfe8ff"], size: [0.12, 0.2], life: [1.5, 2.4], speed: [0.05, 0.2], up: 0.5, fadeIn: 0.2, sway: 1 },
  scrap: { cell: "scrap", colors: ["#ff4d6d", "#ffd23f", "#4d8dff"], size: [0.05, 0.12], life: [0.6, 1.2], speed: [2, 5], gravity: 6, tumble: 12 },
  heart: { cell: "heart", colors: ["#ff6f91", "#ff9ab0"], size: [0.1, 0.2], life: [1, 1.8], speed: [0.2, 0.7], up: 0.7, fadeIn: 0.15 },
  bubble: { cell: "bubble", colors: ["#ffffff", "#d6f2ff"], size: [0.06, 0.2], life: [2, 4], speed: [0.1, 0.5], up: 0.35, fadeIn: 0.1 },
  flake: { cell: "flake", colors: ["#e8f7ff"], size: [0.04, 0.09], life: [4, 7], speed: [0.05, 0.3], gravity: 0.15, fadeIn: 0.1 },
};

const VERT = /* glsl */ `
attribute vec4 aPos; attribute vec4 aCol; attribute vec4 aRot; attribute float aCell;
varying vec2 vUv; varying vec4 vCol; varying float vGlow;
void main() {
  vec2 cell = vec2( mod( aCell, 4.0 ), floor( aCell / 4.0 ) );
  vUv = vec2( ( cell.x + position.x + 0.5 ) / 4.0, 1.0 - ( cell.y + 0.5 - position.y ) / 4.0 );
  vCol = aCol; vGlow = aRot.w;
  float c = cos( aRot.z ), s = sin( aRot.z );
  vec3 p = vec3( mat2( c, s, -s, c ) * position.xy, 0.0 ) * aPos.w;
  vec4 mv;
  if ( aRot.x + aRot.y != 0.0 ) {
    float cx = cos( aRot.x ), sx = sin( aRot.x ), cy = cos( aRot.y ), sy = sin( aRot.y );
    p = vec3( p.x, p.y * cx, p.y * sx );
    p = vec3( p.x * cy + p.z * sy, p.y, -p.x * sy + p.z * cy );
    mv = viewMatrix * vec4( aPos.xyz + p, 1.0 );
  } else { mv = viewMatrix * vec4( aPos.xyz, 1.0 ); mv.xyz += p; }
  gl_Position = projectionMatrix * mv;
}`;
const FRAG = /* glsl */ `
uniform sampler2D map; uniform float light;
varying vec2 vUv; varying vec4 vCol; varying float vGlow;
void main() {
  vec4 t = texture2D( map, vUv );
  float a = t.a * vCol.a;
  if ( a < 0.01 ) discard;
  vec3 c = t.rgb * vCol.rgb * mix( light, 1.6, vGlow );
  gl_FragColor = vec4( c * a, a * ( 1.0 - vGlow * 0.85 ) );
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export class Particles {
  constructor(max) {
    this.max = max;
    this.list = [];
    const quad = new THREE.PlaneGeometry(1, 1);
    const g = new THREE.InstancedBufferGeometry();
    g.index = quad.index; g.setAttribute("position", quad.attributes.position);
    const mk = (n, size) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(max * size), size); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a; };
    this.pos = mk("aPos", 4); this.col = mk("aCol", 4); this.rot = mk("aRot", 4); this.cell = mk("aCell", 1);
    this.mat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: { map: { value: atlas() }, light: { value: 0.9 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
    this.mesh = new THREE.Mesh(g, this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 5;
    this.color = new THREE.Color();
  }
  /**
   * at     world position          n      how many
   * opts   spread, dir {x,y,z}, speed, colors, size, life, room, floor (height it lands on)
   */
  burst(kind, at, n = 10, opts = {}) {
    const k = { ...KINDS[kind], ...opts };
    const spread = opts.spread ?? 0.1;
    for (let i = 0; i < n; i++) {
      if (this.list.length >= this.max) this.list.shift();
      const a = rand(0, TAU), b = Math.acos(rand(-1, 1)), v = rand(...k.speed);
      this.color.set(k.colors[Math.floor(Math.random() * k.colors.length)]);
      const s = Array.isArray(spread) ? spread : [spread, spread, spread];
      this.list.push({
        x: at.x + rand(-s[0], s[0]), y: at.y + rand(-s[1], s[1]), z: at.z + rand(-s[2], s[2]),
        vx: Math.cos(a) * Math.sin(b) * v + (k.dir?.x || 0), vy: Math.cos(b) * v + (k.up || 0) + (k.dir?.y || 0), vz: Math.sin(a) * Math.sin(b) * v + (k.dir?.z || 0),
        r: this.color.r, g: this.color.g, b: this.color.b, a: k.alpha ?? 1, size: rand(...k.size), grow: k.grow || 1,
        t: 0, life: rand(...k.life), cell: CELLS.indexOf(k.cell), k, rx: k.tumble ? rand(0.1, 6) : 0, ry: k.tumble ? rand(0.1, 6) : 0, rz: rand(0, TAU),
        sp: rand(-1, 1) * (k.spin || k.tumble || 0), room: opts.room || null, floor: opts.floor ?? -1e9, seed: Math.random() * 6,
      });
      if (k.cell === "note" || k.cell === "heart") this.list.at(-1).rz = rand(-0.3, 0.3);
    }
  }
  dispose() { this.mesh.geometry.dispose(); this.mat.uniforms.map.value.dispose(); this.mat.dispose(); }
  drop(room) { this.list = this.list.filter((p) => p.room !== room); }
  update(dt, light) {
    this.mat.uniforms.light.value = light;
    let n = 0;
    const keep = [];
    for (const p of this.list) {
      p.t += dt;
      if (p.t >= p.life) continue;
      const k = p.k;
      if (!p.landed) {
        const drag = Math.exp(-(k.drag || 0) * dt);
        p.vx *= drag; p.vz *= drag; p.vy = p.vy * drag - (k.gravity || 0) * dt;
        p.x += p.vx * dt + (k.sway ? Math.sin(p.t * 5 + p.seed) * 0.4 * dt : 0); p.y += p.vy * dt; p.z += p.vz * dt;
        if (k.tumble) { p.rx += p.sp * dt; p.ry += p.sp * 0.7 * dt; } else p.rz += p.sp * dt;
        if (p.y < p.floor + 0.015) { if (k.settle) { p.landed = true; p.y = p.floor + 0.015 + Math.random() * 0.01; p.rx = Math.PI / 2; p.ry = 0.0001; } else if (k.gravity) continue; }
      }
      const f = p.t / p.life;
      const fade = Math.min(1, k.fadeIn ? f / k.fadeIn : 1, (1 - f) * 3);
      keep.push(p);
      if (n >= this.max) continue;
      const size = p.size * (1 + (p.grow - 1) * Math.sqrt(f));
      this.pos.array.set([p.x, p.y, p.z, size], n * 4);
      this.col.array.set([p.r, p.g, p.b, p.a * fade], n * 4);
      this.rot.array.set([p.rx, p.ry, p.rz, k.glow || 0], n * 4);
      this.cell.array[n++] = p.cell;
    }
    this.list = keep;
    this.mesh.geometry.instanceCount = n;
    this.mesh.visible = n > 0;
    for (const a of [this.pos, this.col, this.rot, this.cell]) { a.clearUpdateRanges(); a.addUpdateRange(0, n * a.itemSize); a.needsUpdate = true; }
  }
}
