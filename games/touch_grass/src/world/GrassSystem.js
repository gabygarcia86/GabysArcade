// The grass: hundreds of thousands of real blades, drawn as copies of a few small patches. Everything about a blade
// (where it stands, how tall, which way it leans, its color) is worked out on the graphics card from the maps of
// the world, so the grass is endless and costs no memory.
// Three layers with fewer, wider and simpler blades farther away. Each fades in and out blade by blade.
import * as THREE from 'three';
import { BEAMS, FIELD, FOG, G, GRASS_COLOR, SHADE } from '../effects/shading.js';
import { rng } from '../core/utils.js';

// size: width of a patch in metres, blades: per square metre at High, parts: pieces along a blade,
// fade: appears between the first two distances and disappears between the last two (shares of the draw distance)
const LAYERS = [
  { size: 2, blades: 400, parts: 6, width: 0.0098, fade: [-2, -1, 0.10, 0.165] },
  { size: 4, blades: 92, parts: 3, width: 0.0185, fade: [0.07, 0.13, 0.30, 0.44] },
  { size: 8, blades: 19, parts: 2, width: 0.046, fade: [0.22, 0.34, 0.78, 1] },
];

const VERT = `
  attribute vec4 aBlade; attribute vec3 aTile; uniform float uSize, uWidth, uTime; uniform vec4 uFade, uWind, uTouch, uGold[4]; uniform vec3 uSunDir; uniform float uSnow, uWet; uniform sampler2D tTouch; uniform vec4 uSee;
  varying vec3 vW, vN, vC, vB; varying vec4 vL; varying float vT, vSide;
  ${FIELD} ${SHADE} ${GRASS_COLOR} ${BEAMS}
  void main(){
    vec2 q = aBlade.xy; float s = aTile.z; if (s > 0.5) q = q.yx; if (fract(s * 4.0) > 0.5) q.x = 1.0 - q.x; if (fract(s * 8.0) > 0.5) q.y = 1.0 - q.y;
    vec2 root = aTile.xy + q * uSize; float d = distance(root, cameraPosition.xz);
    float r1 = fract(aBlade.z + s * 7.31), r2 = fract(aBlade.w + s * 3.17), r3 = fract(r1 * 57.3 + r2 * 13.7), r4 = fract(r1 * 91.7 + r2 * 31.1);
    float in1 = smoothstep(uFade.x, uFade.y, d), out1 = 1.0 - smoothstep(uFade.z, uFade.w, d);
    vec4 f = field(root); float gh = f.z; vec4 patchy = textureLod(tNoise, root / 32.0, 0.0);
    // sparse and dense places
    float dens = smoothstep(0.03, 0.12, gh) * (0.55 + 0.75 * smoothstep(0.30, 0.62, patchy.g));
    float grow = smoothstep(0.0, 0.22, min(in1, out1) * 1.22 - r3) * smoothstep(0.0, 0.12, dens - r4);
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0); vW = vN = vC = vB = vec3(0.0); vL = vec4(0.0); vT = vSide = 0.0;
    if (grow <= 0.0) return;

    // what kind of blade: broad and soft, thin and straight, or a tall one with a seed head
    float kind = fract(r2 * 7.7 + patchy.r), tall = smoothstep(0.30, 0.55, gh), giant = smoothstep(0.66, 1.25, gh), head = step(mix(0.9915, 0.955, giant), r2) * tall * step(uWidth, mix(0.016, 0.06, giant));
    float h = gh * (0.60 + 0.80 * r1 * (0.4 + 0.6 * r3)) * grow * (1.0 + head * (0.55 - 0.35 * giant)), wide = uWidth * mix(0.55, 1.35, kind * kind) * (1.0 + 0.55 * tall + 0.60 * giant) * (0.9 + d * uWidth * 0.55); wide *= 1.0 - 0.62 * head; h *= mix(0.45, 1.0, smoothstep(0.35, mix(1.15, 2.1, giant), distance(vec3(root.x, f.x + gh * 0.6, root.y), cameraPosition))); // seed heads are slim, and nothing stands right in front of the camera
    if (uSee.w > 0.0) { // tall grass stays below the line from the camera to the robot, so that it never hides it
      vec2 e = cameraPosition.xz, v = uSee.xz - e; float s0 = dot(root - e, v) / max(dot(v, v), 0.01), s1 = clamp(s0, 0.0, 1.0), off = distance(root, e + v * s1) - mix(0.15, 0.42, s1) - 0.25 * r4;
      h = mix(h, min(h, max(mix(cameraPosition.y, uSee.y, s1) - f.x, 0.30) * (0.72 + 0.28 * r1)), uSee.w * smoothstep(0.30, 0.0, off) * smoothstep(1.12, 0.98, s0)); }
    float t = position.y, a = r3 * 6.2831853; vec2 face = vec2(cos(a), sin(a));
    vec2 lean = face * mix(0.30, 1.15, r1 * r2 + 0.30 * kind) * (1.0 - head * 0.6) * (1.0 - 0.45 * giant);

    // wind: long waves that travel over the field, and every blade trembles a little by itself
    float g1 = textureLod(tNoise, (root - uGust) / 48.0, 0.0).r, g2 = textureLod(tNoise, (root - uGust * 1.35) / 13.0 + 0.5, 0.0).g, gust = clamp((g1 * 0.72 + g2 * 0.28 - 0.34) * 2.6, 0.0, 1.4);
    float push = uWind.z * (0.16 + gust * (0.35 + 0.85 * uWind.w)), tremble = 0.0;
    #ifdef FULL
      tremble = sin(uTime * (5.0 + 3.0 * r4) + r3 * 40.0 + root.x * 1.7) * (0.05 + 0.16 * gust) * uWind.z;
    #endif
    lean += uWind.xy * push + vec2(-uWind.y, uWind.x) * tremble;

    // what has touched it
    float flat_ = 0.0, glow = 0.0; vec2 tu = (root - uTouch.xy) / uTouch.z; 
    if (uTouch.w > 0.5 && max(abs(tu.x), abs(tu.y)) < 0.49) { vec4 k = textureLod(tTouch, tu + 0.5, 0.0); flat_ = clamp(k.b, 0.0, 1.0); glow = k.a; lean = mix(lean, k.rg * 1.9 + face * 0.25, clamp(length(k.rg) * 1.15 + flat_ * 0.5, 0.0, 1.0)); }
    float golden = 0.0; for (int i = 0; i < 4; i++) if (uGold[i].w > 0.0) golden = max(golden, uGold[i].w * smoothstep(uGold[i].z, uGold[i].z * 0.55, distance(root, uGold[i].xy) + (r1 - 0.5) * 0.7));

    h *= 1.0 - 0.18 * uWet - 0.25 * uSnow; float L = length(lean); lean *= min(1.0, 1.7 / max(L, 0.001)); L = min(L, 1.7);
    float bend = clamp(L * 0.62, 0.0, 1.0), up = mix(1.0, 0.42, bend * bend) * (1.0 - 0.80 * flat_), out2 = sin(min(bend * 1.15, 1.35));
    vec3 P = vec3(root.x, f.x - 0.02, root.y), T; vec2 dir = lean / max(L, 0.001);
    float curve = t * t; P.xz += dir * h * out2 * mix(t, curve, 0.72 - 0.45 * flat_); P.y += h * (t - curve * 0.16 * bend) * up; T = normalize(vec3(dir * out2 * mix(1.0, 2.0 * t, 0.7), up * (1.0 - 0.32 * t * bend) + 0.02).xzy);

    // turned a little toward the camera, so that no blade disappears because it is seen from the side
    vec3 view = normalize(cameraPosition - P), side = normalize(vec3(-face.y, 0.0, face.x) + 0.001); vec3 toCam = normalize(cross(T, view)); side = normalize(mix(side, toCam * sign(dot(side, toCam) + 0.0001), 0.45));
    float shape = head > 0.5 ? (t < 0.75 ? 0.22 : 0.85 * smoothstep(1.04, 0.86, t)) : 1.0 - pow(t, mix(1.7, 2.8, kind)); P += side * position.x * wide * shape;
    vec3 N = normalize(cross(side, T)); if (N.y < 0.0) N = -N;
    vW = P; vT = t; vSide = position.x; vN = normalize(mix(N, vec3(0.0, 1.0, 0.0), 0.42 + 0.35 * smoothstep(8.0, 50.0, d)));

    // color: from the ground's color to a bright tip, no two blades alike
    vec3 c = grassColor(root, f.w); c *= mix(vec3(0.78, 0.86, 0.72), vec3(1.30, 1.16, 1.10), r4); c = mix(c, vec3(0.40, 0.33, 0.11), step(0.972, r1) * 0.6 + head * smoothstep(0.62, 0.8, t) * 0.7); c = mix(c, vec3(0.34, 0.34, 0.10), giant * t * 0.38);
    c = mix(c, vec3(0.95, 0.62, 0.08), golden * (0.35 + 0.65 * t)); float tip = smoothstep(0.05, 1.0, t);
    c *= mix(0.60, 1.40, tip) * mix(vec3(0.92, 0.98, 0.98), vec3(1.10, 1.03, 0.86), tip); c = mix(c, vec3(0.80, 0.87, 0.95), uSnow * smoothstep(0.30, 0.95, t + r3 * 0.35) * 0.88); vC = c;
    float ao = mix(0.50, 1.0, smoothstep(0.0, 0.62, t)); ao = mix(ao, 0.75, flat_ * 0.7);
    vL = vec4(cloudShade(root) * sunShade(P + vec3(0.0, 0.03, 0.0)), ao, glow * t + golden * t * t * 0.35, golden);
    if (uBeamN > 0) vB = c * beamLight(P, vN, 0.45) * (0.30 + 0.70 * t);
    gl_Position = projectionMatrix * viewMatrix * vec4(P, 1.0);
  }`;
const FRAG = `
  varying vec3 vW, vN, vC, vB; varying vec4 vL; varying float vT, vSide; uniform vec3 uSunCol, uSkyCol, uGroundCol; uniform float uWet; ${FOG}
  void main(){
    vec3 V = normalize(cameraPosition - vW), N = normalize(vN); float ndl = dot(N, uSunDir), lit = max(ndl * 0.82 + 0.18, 0.0), back = pow(max(dot(-V, uSunDir), 0.0), 3.0);
    vec3 sun = uSunCol * vL.x, c = vC * (1.0 - 0.10 * (1.0 - abs(vSide)));
    vec3 col = c * (sun * lit * mix(0.58, 1.0, vL.y) + mix(uGroundCol, uSkyCol, N.y * 0.5 + 0.5) * vL.y * 1.45);
    col += c * vec3(1.15, 1.10, 0.42) * sun * (back * 1.35 + max(-ndl, 0.0) * 0.25) * smoothstep(0.1, 0.9, vT); // light shining through
    vec3 H = normalize(V + uSunDir); col += sun * pow(max(dot(N, H), 0.0), mix(22.0, 60.0, uWet)) * mix(0.035, 0.22, uWet) * vT; // a waxy shine
    col += mix(vec3(0.25, 1.0, 0.32), vec3(1.0, 0.72, 0.18), vL.w) * vL.z * 0.95 + vB;
    gl_FragColor = vec4(haze(col, vW), 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

export class GrassSystem {
  constructor(scene) {
    this.group = new THREE.Group();
    scene.add(this.group);
    this.layers = [];
    this.box = new THREE.Box3();
    this.frustum = new THREE.Frustum();
    this.m = new THREE.Matrix4();
  }
  // density: 1 at High, distance: metres, full: with trembling
  configure({ density, distance, anim }) {
    const key = `${density}|${distance}|${anim}`;
    if (key === this.key) return;
    this.key = key;
    this.distance = distance;
    this.layers.forEach((l) => { this.group.remove(l.mesh); l.mesh.geometry.dispose(); l.mesh.material.dispose(); });
    this.layers = LAYERS.map((L, i) => this._layer(L, i, density, distance, anim === 'full'));
  }
  _layer(L, index, density, distance, full) {
    const n = Math.max(8, Math.round(L.blades * L.size * L.size * density)), r = rng(501 + index), per = L.parts * 2 + 1, pos = new Float32Array(n * per * 3), blade = new Float32Array(n * per * 4), idx = [];
    const grid = Math.ceil(Math.sqrt(n));
    for (let b = 0; b < n; b++) {
      // spread evenly, with a random step from the middle of each square
      const cell = Math.floor((b * grid * grid) / n), x = ((cell % grid) + r()) / grid, z = (Math.floor(cell / grid) + r()) / grid, a = r(), c = r();
      for (let v = 0; v < per; v++) {
        const k = b * per + v, t = Math.floor(v / 2) / L.parts;
        pos.set([v === per - 1 ? 0 : v % 2 ? 1 : -1, t, 0], k * 3);
        blade.set([x, z, a, c], k * 4);
      }
    }
    // two triangles for each piece, one for the tip
    for (let b = 0; b < n; b++) for (let p = 0; p < L.parts; p++) { const k = b * per + p * 2; if (p < L.parts - 1) idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); else idx.push(k, k + 1, k + 2); }
    const g = new THREE.InstancedBufferGeometry(), out = L.fade[3] * distance, side = Math.ceil((out * 2) / L.size) + 2, max = side * side;
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aBlade', new THREE.BufferAttribute(blade, 4));
    g.setIndex(n * per > 65535 ? new THREE.Uint32BufferAttribute(idx, 1) : new THREE.Uint16BufferAttribute(idx, 1));
    const tiles = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('aTile', tiles);
    const width = L.width / Math.sqrt(Math.min(1.2, Math.max(density, 0.12)) ** 0.9), F = L.fade.map((v) => v * distance);
    const mat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide, defines: full ? { FULL: '' } : {}, uniforms: { ...G, uSize: { value: L.size }, uWidth: { value: width }, uFade: { value: new THREE.Vector4(...F) } } });
    const mesh = new THREE.Mesh(g, mat);
    mesh.frustumCulled = false;
    mesh.renderOrder = -6 + index; // near blades first, so that they hide the rest from the graphics card
    this.group.add(mesh);
    return { mesh, tiles, size: L.size, from: Math.max(0, F[0]), to: F[3], blades: n, tris: idx.length / 3 };
  }
  // eye: the camera in the scene. chunks: for how high the ground is. origin: of the scene in the world
  update(camera, chunks, origin) {
    this.frustum.setFromProjectionMatrix(this.m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    const ex = camera.position.x, ez = camera.position.z, near = chunks.near;
    this.count = this.triangles = 0;
    for (const l of this.layers) {
      const S = l.size, a = l.tiles.array, x0 = Math.floor((ex - l.to) / S), x1 = Math.floor((ex + l.to) / S), z0 = Math.floor((ez - l.to) / S), z1 = Math.floor((ez + l.to) / S), out = (l.to + S * 0.71) ** 2, inn = Math.max(0, l.from - S * 0.71) ** 2;
      const wrap = 2048 / S - 1; // the pattern repeats with the zero point of the scene, so that nothing jumps when it moves
      let n = 0;
      for (let j = z0; j <= z1; j++) {
        for (let i = x0; i <= x1; i++) {
          const x = i * S, z = j * S, dx = x + S / 2 - ex, dz = z + S / 2 - ez, d = dx * dx + dz * dz;
          if (d > out || d < inn) continue;
          const c = near.chunks.get(`${Math.floor((x + origin.x) / near.page)},${Math.floor((z + origin.z) / near.page)}`), low = c ? c.low : -9, high = c ? c.high : 9;
          this.box.min.set(x - 0.6, low - 0.3, z - 0.6);
          this.box.max.set(x + S + 0.6, high + 3, z + S + 0.6);
          if (!this.frustum.intersectsBox(this.box)) continue;
          a[n * 3] = x;
          a[n * 3 + 1] = z;
          a[n * 3 + 2] = (((Math.imul(i & wrap, 73856093) ^ Math.imul(j & wrap, 19349663)) >>> 0) % 1021) / 1021;
          n++;
        }
      }
      l.tiles.clearUpdateRanges();
      l.tiles.addUpdateRange(0, n * 3);
      l.tiles.needsUpdate = true;
      l.mesh.geometry.instanceCount = n;
      l.mesh.visible = n > 0;
      this.count += n * l.blades;
      this.triangles += n * l.tris;
    }
  }
}
