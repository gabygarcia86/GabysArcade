// The ground. Square rings of triangles around the camera, each twice as coarse as the one inside it, lifted by
// the maps from ChunkManager. The rings move in whole steps and melt into the next one at their edges, so there
// are no gaps between chunks and nothing pops.
import * as THREE from 'three';
import { FIELD, G, GRASS_COLOR, shade } from '../effects/shading.js';

const FINEST = 0.5; // metres between points in the middle

export class Terrain {
  constructor(scene) {
    this.group = new THREE.Group();
    scene.add(this.group);
    this.rings = [];
  }
  configure(cells, texture) {
    const simple = texture === 'low';
    if (this.cells === cells && this.simple === simple) return;
    this.cells = cells;
    this.simple = simple;
    this.rings.forEach((r) => { this.group.remove(r.mesh); r.mesh.material.dispose(); });
    this.geometry?.dispose();
    const pos = [], idx = [], n = cells + 1;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) pos.push(i - cells / 2, 0, j - cells / 2);
    for (let j = 0; j < cells; j++) {
      for (let i = 0; i < cells; i++) {
        const a = j * n + i, b = a + 1, c = a + n, d = c + 1;
        if ((i + j) & 1) idx.push(a, c, b, b, c, d); else idx.push(a, c, d, a, d, b);
      }
    }
    const g = (this.geometry = new THREE.BufferGeometry());
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((v, i) => (i % 3 === 1 ? 1 : 0)), 3));
    g.setIndex(idx);
    this.rings = [];
    for (let step = FINEST, k = 0; k < 9; step *= 2, k++) {
      const u = { uRing: { value: new THREE.Vector4(0, 0, step, cells / 2) }, uHole: { value: new THREE.Vector4(0, 0, k ? (step / 2) * (cells / 2 - 1) : 0, 0) } };
      const mesh = new THREE.Mesh(g, this._material(u, simple));
      mesh.frustumCulled = false;
      mesh.receiveShadow = true;
      mesh.renderOrder = -4 + k * 0.1;
      this.group.add(mesh);
      this.rings.push({ mesh, u, step });
      if (step * cells * 0.5 > 1000) break;
    }
  }
  _material(uniforms, simple) {
    const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, metalness: 0 });
    return shade(m, {
      uniforms, dry: true, id: `ground${simple ? 'S' : ''}`,
      vpars: `${FIELD} uniform vec4 uRing; varying vec4 vF; varying vec3 vGN;`,
      vnormal: `
        vec2 gp = position.xz; vec2 wp = gp * uRing.z + uRing.xy;
        float morph = smoothstep(0.62, 0.92, max(abs(gp.x), abs(gp.y)) / uRing.w); wp -= fract(gp * 0.5) * 2.0 * uRing.z * morph;
        vF = field(wp); float he = max(uRing.z, 0.75); vec2 o = vec2(he, 0.0);
        vec3 objectNormal = normalize(vec3(field(wp - o).x - field(wp + o).x, 2.0 * he, field(wp - o.yx).x - field(wp + o.yx).x)); vGN = objectNormal;`,
      vmain: 'transformed = vec3(wp.x, vF.x, wp.y);',
      pars: `${FIELD} varying vec4 vF; varying vec3 vGN; uniform sampler2D tSoil; uniform vec4 uHole; uniform sampler2D tTouch; uniform vec4 uTouch; ${GRASS_COLOR} float gRough;`,
      color: `
        { vec2 h = abs(vW.xz - uHole.xy); if (uHole.z > 0.0 && max(h.x, h.y) < uHole.z) discard; } // one row of overlap, or edges of pixels would show the sky
        float dist = distance(vW, cameraPosition), near = 1.0 - smoothstep(14.0, 60.0, dist);
        vec4 soil = texture2D(tSoil, vW.xz * 0.5), soil2 = texture2D(tSoil, vW.zx * 0.125 + 0.37), n1 = texture2D(tNoise, vW.xz / 16.0), n2 = texture2D(tNoise, vW.zx / 128.0);
        float path = 1.0 - smoothstep(-0.25, 0.35 + dist * 0.006, field(vW.xz).y + (soil.b - 0.5) * 0.7 + (n1.b - 0.5) * 0.5);
        vec3 green = grassColor(vW.xz, vF.w); vec3 earth = mix(vec3(0.050, 0.034, 0.020), vec3(0.135, 0.098, 0.062), soil.b) * (0.75 + 0.5 * n1.r);
        // between the blades it is dark; far away the ground stands in for grass that is not drawn anymore
        float cover = smoothstep(0.02, 0.12, vF.z); vec3 under = mix(earth * 0.75, green * 0.38, 0.62 * cover);
        float fuzz = 0.72 + 0.62 * (texture2D(tNoise, vW.xz / 4.0).b - 0.3) * near + 0.34 * (n1.g - 0.5); vec3 meadow = green * (0.86 + 0.30 * (n2.g - 0.5)) * fuzz * 1.18;
        vec3 fcol = mix(meadow, under, 1.0 - smoothstep(uGrassFar.x, uGrassFar.y, dist)); fcol = mix(fcol, earth, 1.0 - cover);
        vec4 peb = texture2D(tSoil, mat2(1.25, 0.5, -0.5, 1.25) * vW.xz + (n1.rg - 0.5) * 0.35); vec3 gravel = mix(vec3(0.150, 0.118, 0.084), vec3(0.36, 0.315, 0.250), clamp(peb.b * 0.75 + soil.b * 0.35 - 0.05, 0.0, 1.0)) * (0.80 + 0.4 * n1.g); gravel *= mix(1.0, 0.55 + 0.9 * peb.b, near); gravel = mix(gravel, vec3(0.42, 0.40, 0.37) * (0.7 + 0.5 * n1.b), peb.a * near * 0.8); gravel = mix(gravel, green * 0.55, smoothstep(0.54, 0.70, n1.b * 0.55 + n1.r * 0.5 - peb.a * 0.2) * 0.72);
        vec3 gcol = mix(fcol, gravel, path); float snowK = smoothstep(0.0, 0.35, uSnow * 1.35 - n1.b * 0.55 - soil.b * 0.25 + 0.08 - path * 0.10) * step(0.001, uSnow);
        gRough = mix(0.96, 0.88, path); float pud = path * uWet * smoothstep(0.52, 0.36, soil2.b * 0.6 + n1.r * 0.4) * (1.0 - smoothstep(20.0, 70.0, dist)); gcol *= 1.0 - 0.45 * uWet; gRough = mix(gRough, 0.42, uWet * 0.7); gRough = mix(gRough, 0.05, pud); gcol *= 1.0 - 0.4 * pud;
        gcol = mix(gcol, vec3(0.80, 0.86, 0.94), snowK); gRough = mix(gRough, 0.82, snowK); diffuseColor.rgb = gcol; float relief = (0.35 + 0.9 * path) * near * (1.0 - pud) * (1.0 - 0.7 * snowK);`,
      normal: `roughnessFactor = gRough; { vec3 wn = normalize(vGN); vec2 d = (soil.rg - 0.5) * 2.0 * relief + (soil2.rg - 0.5) * relief + (peb.rg - 0.5) * 1.7 * path * near * (1.0 - pud) * (1.0 - 0.8 * snowK); wn = normalize(wn + vec3(d.x, 0.0, d.y)); normal = normalize((viewMatrix * vec4(wn, 0.0)).xyz); }`,
      light: 'outgoingLight *= 1.0 - 0.28 * (1.0 - path) * (1.0 - smoothstep(uGrassFar.x, uGrassFar.y, dist));',
    });
  }
  // The color, normal and light parts share variables, so they stand in one function: see shade()
  update(eye, grassFar) {
    G.uGrassFar.value.set(grassFar * 0.72, grassFar * 0.98);
    let hole = null;
    for (const { u, step } of this.rings) {
      const s = step * 2, x = Math.round(eye.x / s) * s, z = Math.round(eye.z / s) * s;
      u.uRing.value.x = x;
      u.uRing.value.y = z;
      if (hole) { u.uHole.value.x = hole.x; u.uHole.value.y = hole.y; }
      hole = { x, y: z };
    }
  }
}
