// The insects. Butterflies, bees and ladybugs look for real flowers and land on them, dragonflies hover and dart,
// beetles walk over the stone paths, grasshoppers jump away from the robot, and flies circle in small swarms. At night
// pale moths take over, and in rain and snow all of them hide.
// Only a few dozen live at a time, always around the robot: who is left behind comes back in ahead. Each kind is one
// draw call (two with clear wings). Wings and legs move in the shader, and the flies exist only on the graphics card.
import * as THREE from 'three';
import { model, texture } from '../core/assets.js';
import { clamp, damp, smooth, TAU, wrapAngle } from '../core/utils.js';
import { FIELD, FOG, G, shade, SHADE } from '../effects/shading.js';
import { PERCH } from './Plants.js';

const R = (a = 0, b = 1) => a + Math.random() * (b - a), sign = () => (Math.random() < 0.5 ? -1 : 1);
const P = new THREE.Vector3(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), E = new THREE.Euler(0, 0, 0, 'YXZ'), M = new THREE.Matrix4(), N = new THREE.Matrix4();
// How many at "High" (`life` 1 in config.js) and how far from the robot they live, in metres
const KINDS = {
  butterfly: { most: 22, reach: 16 }, dragonfly: { most: 7, reach: 17 }, bee: { most: 12, reach: 12 }, beetle: { most: 16, reach: 13 }, grasshopper: { most: 10, reach: 10 },
};
const SWARMS = 22, IN_SWARM = 7;
// Where a skin is in texture_insects.svg, counted from the one the model was painted with: wings u and v, body u and v
const W = (k) => [(k % 4) * 0.25, -(k >> 2) * 0.5], B = (x, y) => [(x * 64) / 1024, -(y * 64) / 512];
const SKINS = { butterfly: [0, 1, 2, 3].map((k) => [...W(k), 0, 0]), moth: [[...W(4), ...B(3, 0)]], dragonfly: [[0, 0, 0, 0], [0, 0, 0, 0], [0, 0, ...B(0, 2)]], bee: [[0, 0, 0, 0]], beetle: [[0, 0, 0, 0]], ladybug: [[0, 0, ...B(-1, 0)]], grasshopper: [[0, 0, 0, 0]] };

// aPart: which part a point belongs to, and how far out on it. aAnim: angle of the wings, how much their tips lag behind,
// the step of the legs, how far the long legs of a grasshopper are stretched. aSkin: see above
const POSE = `attribute vec2 aPart; attribute vec4 aAnim, aSkin; vec3 posed; vec2 skinned;
  vec3 pose(inout vec3 n){ vec3 p = position; float part = floor(aPart.x * 16.0 + 0.5), w = aPart.y; skinned = part == 1.0 ? aSkin.xy : part == 0.0 ? aSkin.zw : vec2(0.0);
    if (part == 1.0) { float s = p.x < 0.0 ? -1.0 : 1.0, a = aAnim.x - aAnim.y * (w * 0.45 + max(-p.z, 0.0) * 5.0), c = cos(a), q = sin(a); p = vec3(p.x * c - s * p.y * q, abs(p.x) * q + p.y * c, p.z); n = vec3(n.x * c - s * n.y * q, s * n.x * q + n.y * c, n.z); }
    else if (part == 3.0) p.y += sin(uTime * 2.6 + instanceMatrix[3].x * 9.0 + p.x * 90.0) * w * 0.0022;
    else if (part == 4.0 || part == 5.0) { float t = aAnim.z + (part - 4.0) * 3.14159; p.z += sin(t) * w * 0.0055; p.y += max(cos(t), 0.0) * w * 0.0035; }
    else if (part == 6.0) { vec3 hip = vec3(0.0060, -0.006, 0.002), knee = vec3(0.0120, 0.014, -0.026), foot = vec3(0.0130, -0.016, -0.034), at = w < 0.5 ? mix(hip, knee, w * 2.0) : mix(knee, foot, w * 2.0 - 1.0), far = hip + vec3(0.002, -0.026, -0.070) * w, d = (far - at) * aAnim.w; d.x *= p.x < 0.0 ? -1.0 : 1.0; p += d; }
    return p; }`;

export class Wildlife {
  constructor(scene) {
    this.scene = scene;
    this.kinds = {};
    this.time = 0;
    this.share = 1;
  }
  configure(life, flowers) {
    this.flowerShare = flowers;
    if (life === this.life) return;
    this.life = life;
    if (this.ready) this._fill();
  }
  // A new field: everybody is somewhere else
  reset() { this.fresh = true; for (const k in this.kinds) for (const a of this.kinds[k].list) { a.on = false; a.wait = 0; } }

  // ---------------------------------------------------------------- Models
  _load() {
    const file = model('insects');
    if (!file) return false;
    file.updateMatrixWorld(true);
    const parts = {}, plain = (a, size) => { const out = new Float32Array(a.count * size); for (let q = 0; q < a.count; q++) for (let c = 0; c < size; c++) out[q * size + c] = a.getComponent(q, c); return new THREE.BufferAttribute(out, size); };
    file.traverse((o) => {
      if (!o.isMesh) return;
      const A = o.geometry.attributes, g = new THREE.BufferGeometry();
      for (const [to, from, size] of [['position', 'position', 3], ['normal', 'normal', 3], ['uv', 'uv', 2], ['aPart', 'uv1', 2]]) g.setAttribute(to, plain(A[from], size));
      g.setIndex(o.geometry.index);
      g.applyMatrix4(o.matrixWorld);
      parts[o.name] = g;
    });
    this.parts = parts;
    const map = texture('insect_skin'), hooks = { vpars: POSE, vnormal: 'vec3 objectNormal = normal; posed = pose(objectNormal);', vmain: 'transformed = posed; vMapUv += skinned;' };
    this.solid = shade(new THREE.MeshStandardMaterial({ map, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.46 }), { ...hooks, id: 'insect', thin: 0.55, color: 'diffuseColor.a = clamp((diffuseColor.a - 0.5) / max(fwidth(diffuseColor.a), 0.02) + 0.5, 0.0, 1.0);' });
    this.glass = shade(new THREE.MeshStandardMaterial({ map, transparent: true, depthWrite: false, side: THREE.DoubleSide, roughness: 0.16, color: new THREE.Color(1.7, 1.75, 1.8) }), { ...hooks, id: 'insectGlass', thin: 0.4 });
    this._fill();
    this._flies();
    return (this.ready = true);
  }
  _fill() {
    for (const k in KINDS) {
      const was = this.kinds[k], max = Math.max(2, Math.round(KINDS[k].most * this.life));
      if (was) for (const m of was.meshes) { this.scene.remove(m); m.geometry.dispose(); m.dispose(); }
      const anim = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4).setUsage(THREE.DynamicDrawUsage), skin = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4).setUsage(THREE.DynamicDrawUsage), meshes = [];
      for (const [name, mat] of [[k, this.solid], [`${k}_glass`, this.glass]]) {
        if (!this.parts[name]) continue;
        const g = this.parts[name].clone();
        g.setAttribute('aAnim', anim);
        g.setAttribute('aSkin', skin);
        const m = new THREE.InstancedMesh(g, mat, max);
        if (meshes[0]) m.instanceMatrix = meshes[0].instanceMatrix; else m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        m.frustumCulled = false;
        m.receiveShadow = true;
        m.renderOrder = mat === this.glass ? 31 : 0;
        m.visible = false;
        this.scene.add(m);
        meshes.push(m);
      }
      const list = Array.from({ length: max }, (_, i) => was?.list[i] || { on: false, wait: 0, seed: R(0, 100), i });
      this.kinds[k] = { ...KINDS[k], name: k, max, list, meshes, anim, skin };
    }
  }
  // Each fly goes in straight lines between places it picks at random, with sharp turns, close to the middle of its
  // swarm. The swarms stand still in the world and wrap around the camera in squares of 32 m.
  _flies() {
    const merged = new THREE.InstancedBufferGeometry(), A = this.parts.fly, C = this.parts.fly_glass, n = A.attributes.position.count, most = SWARMS * IN_SWARM * 2;
    for (const [k, size] of [['position', 3], ['normal', 3], ['uv', 2]]) { const a = new Float32Array((n + C.attributes.position.count) * size); a.set(A.attributes[k].array); a.set(C.attributes[k].array, n * size); merged.setAttribute(k, new THREE.BufferAttribute(a, size)); }
    merged.setIndex([...A.index.array, ...[...C.index.array].map((v) => v + n)]);
    const s = new Float32Array(most * 4);
    for (let i = 0; i < most; i++) { const q = Math.floor(i / IN_SWARM); s.set([q, R(), R(), R()], i * 4); }
    merged.setAttribute('aS', new THREE.InstancedBufferAttribute(s, 4));
    const mat = new THREE.ShaderMaterial({
      uniforms: { ...G, tSkin: { value: texture('insect_skin') }, uAmount: { value: 0 } }, transparent: true, side: THREE.DoubleSide,
      vertexShader: `attribute vec4 aS; varying vec2 vU; varying vec3 vW, vN; varying float vA; uniform float uTime, uAmount; ${FIELD}
        vec3 h3(float a, float b){ return fract(sin(vec3(a * 12.989 + b * 78.233, a * 39.346 + b * 11.135, a * 73.156 + b * 52.235)) * 43758.5453); }
        void main(){ vec2 eye = cameraPosition.xz, b = h3(aS.x, 1.0).xy * 32.0, sq = floor((eye - b) / 32.0 + 0.5), mid = b + sq * 32.0; vec3 more = h3(aS.x + mod(sq.x, 64.0) * 7.0, mod(sq.y, 64.0)); mid += (more.xy - 0.5) * 6.0;
          float d = distance(mid, eye), there = (1.0 - smoothstep(9.0, 12.8, d)) * step(more.z, 0.78) * uAmount; vec4 f = field(mid); gl_Position = vec4(2.0, 2.0, 2.0, 1.0); vU = vec2(0.0); vW = vN = vec3(0.0); vA = 0.0; if (there < 0.02) return;
          float t = uTime * mix(1.1, 2.3, aS.y) + aS.z * 90.0, i = mod(floor(t), 997.0), k = fract(t); float id = aS.x * 9.0 + aS.w * 50.0; vec3 p0 = h3(id, i) - 0.5, p1 = h3(id, mod(i + 1.0, 997.0)) - 0.5, step_ = p1 - p0; k = mix(k, smoothstep(0.0, 1.0, k), 0.75);
          vec3 size = vec3(1.15, 0.75, 1.15) * mix(0.55, 1.2, more.x), at = mix(p0, p1, k) * size * (0.5 + aS.w) + vec3(sin(uTime * 31.0 + id), sin(uTime * 27.0 + id * 2.0), cos(uTime * 29.0 + id)) * 0.006;
          at += vec3(mid.x, f.x + min(f.z, 0.9) + 0.42 + more.y * 0.5, mid.y); float yaw = atan(step_.x, step_.z), c = cos(yaw), s = sin(yaw); vec3 q = position; if (abs(q.x) > 0.0045) q.y += abs(q.x) * sin(uTime * 190.0 + id * 9.0) * 0.9; q *= there * mix(1.0, 1.6, aS.w);
          vW = at + vec3(q.x * c + q.z * s, q.y, q.z * c - q.x * s); vN = vec3(normal.x * c + normal.z * s, normal.y, normal.z * c - normal.x * s); vU = uv; vA = smoothstep(0.25, 0.7, distance(vW, cameraPosition)); gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0); }`,
      fragmentShader: `varying vec2 vU; varying vec3 vW, vN; varying float vA; uniform sampler2D tSkin; uniform vec3 uSunCol, uSkyCol, uGroundCol; ${FOG} ${SHADE}
        void main(){ vec4 t = texture2D(tSkin, vU); float a = t.a * vA; if (a < 0.03) discard; vec3 n = normalize(vN), v = normalize(cameraPosition - vW); float sun = max(dot(n, uSunDir), 0.0), gloss = pow(max(dot(n, normalize(v + uSunDir)), 0.0), 30.0);
          vec3 c = t.rgb * (uSunCol * sun * cloudShade(vW.xz) + mix(uGroundCol, uSkyCol, n.y * 0.5 + 0.5)) + uSunCol * gloss * 0.35; gl_FragColor = vec4(haze(c, vW), a);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    this.flies = new THREE.Mesh(merged, mat);
    this.flies.frustumCulled = false;
    this.flies.renderOrder = 31;
    this.scene.add(this.flies);
  }

  // ---------------------------------------------------------------- Flowers
  // A flower somewhere around a place, or null. Only ones that are drawn
  _flower(x, z, reach, flat = false, open = false) {
    for (let n = 0; n < 7; n++) {
      const px = x + R(-reach, reach), pz = z + R(-reach, reach), c = this.chunks.near.chunks.get(`${Math.floor(px / 32)},${Math.floor(pz / 32)}`), l = c?.lists.flowers;
      if (!l?.length) continue;
      let best = null, near = reach * reach * 0.4;
      for (let k = 0; k < 14; k++) {
        const i = Math.floor(Math.random() * (l.length / 8)) * 8, d = (c.x + l[i] - px) ** 2 + (c.z + l[i + 2] - pz) ** 2;
        if (d < near && l[i + 7] <= this.flowerShare && !(flat && [5, 7].includes(l[i + 6])) && !(open && ![0, 1, 2, 4, 8].includes(l[i + 6]))) { near = d; best = i; }
      }
      if (best === null) continue;
      if (this._taken(c.x + l[best], c.z + l[best + 2])) continue;
      const i = best, [ox, oy, oz, wide] = PERCH[l[i + 6]], s = l[i + 3];
      P.set(ox, oy, oz).multiplyScalar(s).applyEuler(E.set(l[i + 5], l[i + 4], l[i + 5] * 0.6));
      return { x: c.x + l[i] + P.x, y: l[i + 1] + P.y, z: c.z + l[i + 2] + P.z, bx: c.x + l[i], bz: c.z + l[i + 2], high: oy, wide: wide * s, key: c.key };
    }
    return null;
  }
  // One insect on a flower at a time
  _taken(x, z) { for (const k in this.kinds) for (const a of this.kinds[k].list) { const f = a.on && (a.seat || a.goal?.seat); if (f && Math.abs(f.bx - x) + Math.abs(f.bz - z) < 0.02) return true; } return false; }
  // How far the wind has pushed a flower: the same sum as in shade() in shading.js, with an average gust
  _sway(f) {
    const w = G.uWind.value, t = G.uTime.value, ph = (f.bx - this.origin.x) * 1.7 + (f.bz - this.origin.z) * 2.3, h = Math.min(f.high, 0.27 + f.high * 0.35);
    const k = w.z * (0.25 + 0.8 * w.w + 0.35 * Math.sin(t * 1.4 + ph) + 0.15 * Math.sin(t * 3.3 + ph * 2)) * h * h * 0.62;
    this.sx = w.x * k;
    this.sz = w.y * k;
  }

  // ---------------------------------------------------------------- Every frame
  // o: { robot: the controller, origin, chunks, camera, weather, night, hide }
  update(dt, o) {
    if (!this.ready && !this._load()) return;
    const b = o.robot, w = o.weather, calm = clamp(1 - Math.max(w.raining, w.snowing) * 2.2, 0, 1) * (1 - 0.5 * clamp(w.wind, 0, 1)), night = o.night;
    this.time += dt;
    this.chunks = o.chunks; this.world = o.chunks.world; this.origin = o.origin; this.stones = o.stones; this.robot = b;
    this.ahead = Math.atan2(-o.camera.matrixWorld.elements[8], -o.camera.matrixWorld.elements[10]);
    const wanted = { butterfly: night > 0.5 ? 0.4 : 1, dragonfly: night > 0.35 ? 0 : 1, bee: night > 0.3 ? 0 : 1, beetle: 1, grasshopper: 1 };
    for (const k in this.kinds) {
      const K = this.kinds[k], n = o.hide ? 0 : Math.round(K.max * wanted[k] * calm);
      let seen = 0;
      for (const a of K.list) {
        const may = a.i < n && !(k === 'butterfly' && a.on && a.moth !== night > 0.5);
        if (!a.on) { if (may && dt > 0 && (a.wait -= dt) <= 0) { a.wait = R(0.2, 0.6); if (this._enter(K, a, night)) { a.on = true; a.grow = this.fresh ? 1 : 0; } } if (!a.on) continue; }
        if (dt > 0) {
          a.grow = clamp(a.grow + (may ? dt * 2 : -dt * 0.7), 0, 1);
          a.d = Math.hypot(a.x - b.x, a.z - b.z);
          if (a.grow <= 0 || a.d > K.reach + 5) { a.on = false; a.wait = R(0, 0.5); continue; }
          if ((a.look = (a.look ?? 0) - dt) < 0) { a.look = R(0.15, 0.3); const h = this.world.at(a.x, a.z); a.ground = h.height; a.grass = h.grass; }
          this[`_${k}`](a, dt, b);
          if (!may && a.fly) a.y += dt * 1.3;
        }
        seen = this._put(K, a, seen, o.camera);
      }
      for (const m of K.meshes) { m.count = seen; m.visible = seen > 0; }
      if (seen) for (const at of [K.meshes[0].instanceMatrix, K.anim, K.skin]) { at.clearUpdateRanges(); at.addUpdateRange(0, seen * at.itemSize); at.needsUpdate = true; }
    }
    this.fresh = false;
    this.share = damp(this.share, o.hide ? 0 : calm * (1 - night * 0.8), 1.5, dt);
    this.flies.material.uniforms.uAmount.value = clamp(this.share * 1.4, 0, 1);
    this.flies.geometry.instanceCount = Math.min(SWARMS * 2, Math.round(SWARMS * this.life)) * IN_SWARM;
    this.flies.visible = this.share > 0.03;
  }
  _put(K, a, n, camera) {
    const x = a.x - this.origin.x, z = a.z - this.origin.z, c = camera.position, e = camera.matrixWorld.elements, dx = x - c.x, dy = a.y - c.y, dz = z - c.z, d = Math.hypot(dx, dy, dz);
    if (-(dx * e[8] + dy * e[9] + dz * e[10]) < -0.3) return n; // behind the camera
    const s = a.size * smooth(0, 1, a.grow) * smooth(0.45, 1.1, d); // never a giant right in front of the camera
    if (s < 0.02) return n;
    M.compose(P.set(x, a.y, z), Q.setFromEuler(E.set(a.pitch || 0, a.yaw, a.roll || 0)), S.set(s, s, s * (a.long || 1)));
    M.toArray(K.meshes[0].instanceMatrix.array, n * 16);
    K.anim.array.set([a.flap || 0, a.lag || 0, a.legs || 0, a.kick || 0], n * 4);
    K.skin.array.set(a.skin, n * 4);
    return n + 1;
  }
  // Puts an animal into the field: everywhere at the beginning, later on far away, mostly where the player is heading
  _enter(K, a, night) {
    const k = K.name, b = this.robot, ang = this.fresh ? R(0, TAU) : this.ahead + R(-1, 1) ** 3 * 2.6, r = this.fresh ? R(2, K.reach) : R(K.reach * 0.7, K.reach + 1), x = b.x + Math.sin(ang) * r, z = b.z + Math.cos(ang) * r, h = this.world.at(x, z);
    Object.assign(a, { x, z, vx: 0, vy: 0, vz: 0, yaw: R(0, TAU), pitch: 0, roll: 0, ground: h.height, grass: h.grass, y: h.height + h.grass + R(0.4, 1.2), t: R(0, 9), phase: R(0, TAU), goal: null, seat: null, state: 'fly', fly: true, long: 1, flap: 0, kick: 0, lag: 0, legs: 0, rest: 0 });
    const skin = (list) => { a.skin = list[Math.floor(Math.random() * list.length)]; };
    if (k === 'butterfly') { a.moth = night > 0.5; skin(SKINS[a.moth ? 'moth' : k]); a.size = a.moth ? R(0.95, 1.2) : a.skin === SKINS.butterfly[3] ? R(0.72, 0.9) : R(0.9, 1.3); a.beat = lerpSize(a.size); }
    else if (k === 'dragonfly') { skin(SKINS.dragonfly); a.size = R(1.25, 1.65); a.state = 'hover'; a.stay = R(0.3, 2); a.ax = a.x; a.ay = a.y; a.az = a.z; }
    else if (k === 'bee') { skin(SKINS.bee); a.size = R(0.85, 1.15); }
    else if (k === 'beetle') {
      a.fly = false;
      a.lady = a.i % 2 === 1;
      if (a.lady) { a.seat = this._flower(x, z, 5, true, true); if (!a.seat) return false; skin(SKINS.ladybug); a.size = R(0.42, 0.55); a.long = 0.86; a.x = a.seat.x; a.z = a.seat.z; a.y = a.seat.y; a.turn = R(0, TAU); } else {
        if (h.path > -0.15) { // only on a path, where it can be seen
          const q = this.world.paths; let found = false;
          for (let n = 0; n < 6 && !found; n++) { a.x = b.x + R(-1, 1) * K.reach; a.z = b.z + R(-1, 1) * K.reach; found = q.distance(a.x, a.z) < -0.2; }
          if (!found) return false;
        }
        skin(SKINS.beetle); a.size = R(0.85, 1.2); a.y = a.level = this._floor(a.x, a.z); a.slope = 0; a.feel = 0; a.state = 'walk'; a.stay = R(1, 4);
      }
    } else { if (h.grass < 0.12) return false; a.fly = false; skin(SKINS.grasshopper); a.size = R(0.95, 1.35); a.state = 'sit'; a.stay = R(3, 14); a.y = this._blades(a); }
    return true;
  }
  _blades(a) { return a.ground + Math.min(a.grass * 0.62, 0.55); } // where something light sits between the blades

  // The last centimetres onto a flower, without a jump
  _ease(a, dt, x, y, z) { a.x = damp(a.x, x, 11, dt); a.y = damp(a.y, y, 11, dt); a.z = damp(a.z, z, 11, dt); }
  // How high a stone is at every place, seen from above: a grid over each of the six models, made when it is first needed
  _relief(k) {
    const maps = (this.reliefs ||= {});
    if (maps[k]) return maps[k];
    const g = this.stones[`flag${k}`], p = g.attributes.position, q = g.index, n = 28;
    g.computeBoundingBox();
    const b = g.boundingBox, w = (b.max.x - b.min.x) / n, d = (b.max.z - b.min.z) / n, top = new Float32Array(n * n).fill(-1);
    for (let t = 0; t < q.count; t += 3) {
      const [i, j, m] = [q.getX(t), q.getX(t + 1), q.getX(t + 2)], ax = p.getX(i), az = p.getZ(i), bx = p.getX(j) - ax, bz = p.getZ(j) - az, cx = p.getX(m) - ax, cz = p.getZ(m) - az, det = bx * cz - bz * cx;
      if (Math.abs(det) < 1e-9) continue;
      const x0 = Math.min(0, bx, cx) + ax, x1 = Math.max(0, bx, cx) + ax, z0 = Math.min(0, bz, cz) + az, z1 = Math.max(0, bz, cz) + az;
      for (let u = Math.max(0, Math.floor((x0 - b.min.x) / w)); u < n && b.min.x + u * w <= x1; u++) for (let v = Math.max(0, Math.floor((z0 - b.min.z) / d)); v < n && b.min.z + v * d <= z1; v++) {
        const x = b.min.x + (u + 0.5) * w - ax, z = b.min.z + (v + 0.5) * d - az, e = (x * cz - z * cx) / det, f = (bx * z - bz * x) / det;
        if (e >= -0.01 && f >= -0.01 && e + f <= 1.01) top[v * n + u] = Math.max(top[v * n + u], p.getY(i) + e * (p.getY(j) - p.getY(i)) + f * (p.getY(m) - p.getY(i)));
      }
    }
    return (maps[k] = { top, n, w, d, x: b.min.x, z: b.min.z });
  }
  // The height a beetle walks at: on top of the stone that is there, or on the gravel between them
  _floor(x, z) {
    let y = this.world.height(x, z) + 0.003;
    if (!this.stones) return y;
    for (let u = Math.floor((x - 1) / 32); u <= Math.floor((x + 1) / 32); u++) for (let v = Math.floor((z - 1) / 32); v <= Math.floor((z + 1) / 32); v++) {
      const c = this.chunks.near.chunks.get(`${u},${v}`), l = c?.lists.stones;
      if (!l) continue;
      for (let i = 0; i < l.length; i += 8) {
        const s = l[i + 3], dx = x - c.x - l[i], dz = z - c.z - l[i + 2];
        if (dx * dx + dz * dz > s * s) continue;
        const r = this._relief(l[i + 6]); // placed as in Scatter.js
        M.compose(P.set(l[i], l[i + 1] - 0.046 * s, l[i + 2]), Q.setFromEuler(E.set(l[i + 5], l[i + 4], l[i + 5] * 0.6)), S.setScalar(s));
        P.set(x - c.x, l[i + 1], z - c.z).applyMatrix4(N.copy(M).invert());
        const gx = Math.floor((P.x - r.x) / r.w), gz = Math.floor((P.z - r.z) / r.d), h = gx >= 0 && gz >= 0 && gx < r.n && gz < r.n ? r.top[gz * r.n + gx] : -1;
        if (h > -0.9) y = Math.max(y, P.setY(h).applyMatrix4(M).y);
      }
    }
    return y;
  }
  // Turns toward the goal and flies there, never straight
  _steer(a, dt, speed, turn, wobble) {
    const g = a.goal, dx = g.x - a.x, dz = g.z - a.z, d = Math.hypot(dx, dz), t = this.time + a.seed, far = clamp(d / 1.6, 0.12, 1);
    const want = Math.atan2(dx, dz) + (Math.sin(t * 2.1) * 0.9 + Math.sin(t * 5.3 + 2) * 0.55) * wobble * far, was = a.yaw;
    a.yaw = wrapAngle(a.yaw + clamp(wrapAngle(want - a.yaw), -1, 1) * Math.min(1, turn * (d < 0.5 ? 2 : 1) * dt));
    a.roll = damp(a.roll, clamp(-wrapAngle(a.yaw - was) / Math.max(dt, 0.004) * 0.12, -0.6, 0.6), 7, dt);
    const s = speed * clamp(d / 0.7, 0.16, 1) * (d < 0.5 ? 1 : 0.5 + 0.5 * Math.max(0, Math.cos(wrapAngle(want - a.yaw))));
    a.vx = damp(a.vx, d < 0.35 ? (dx / (d || 1)) * s : Math.sin(a.yaw) * s, 7, dt);
    a.vz = damp(a.vz, d < 0.35 ? (dz / (d || 1)) * s : Math.cos(a.yaw) * s, 7, dt);
    a.x += a.vx * dt;
    a.z += a.vz * dt;
    return d;
  }
  // To a flower, or just somewhere
  _goal(a, reach, shy) {
    const f = this._flower(a.x, a.z, reach, true), b = this.robot;
    a.goal = f && !(shy && Math.hypot(f.x - b.x, f.z - b.z) < 1.8) ? { ...f, seat: f } : { x: b.x + R(-1, 1) * reach * 1.6, z: b.z + R(-1, 1) * reach * 1.6, seat: null };
    a.until = this.time + 14;
  }
  _butterfly(a, dt, b) {
    a.t += dt;
    const near = a.d < 1.3 && (b.speed > 0.4 || b.rolling);
    if (a.state === 'sit') {
      this._sway(a.seat);
      this._ease(a, dt, a.seat.x + this.sx, a.seat.y + 0.012 * a.size, a.seat.z + this.sz);
      const open = 0.5 + 0.5 * Math.sin(a.t * (a.moth ? 0.7 : 1.5)); // the wings open and close slowly
      a.flap = damp(a.flap, a.moth ? 0.12 + 0.15 * open : 1.48 - 1.15 * open * open, 6, dt);
      a.lag = 0;
      a.pitch = damp(a.pitch, 0, 5, dt);
      a.roll = damp(a.roll, 0, 5, dt);
      if ((a.stay -= dt) > 0 && !near) return;
      a.state = 'fly'; a.goal = null; a.vy = 1.5; a.rest = 0;
    }
    if (!a.goal || this.time > a.until) this._goal(a, 7, true);
    const d = this._steer(a, dt, a.moth ? 1.15 : near ? 2.6 : 1.7, 4.2, 1), g = a.goal, t = this.time + a.seed;
    if (d < 0.3 && !g.seat) a.goal = null;
    // a few quick beats, then a short glide
    if ((a.rest -= dt) < -a.beat * 0.25) a.rest = Math.random() < 0.35 && d > 1.5 ? R(0.25, 0.6) : 0.001;
    const glide = a.rest > 0.01, low = a.ground + a.grass + 0.35;
    if (glide) { a.flap = damp(a.flap, 0.38, 12, dt); a.lag = damp(a.lag, 0, 9, dt); } else { a.phase += dt * a.beat * TAU; a.flap = 0.32 + 0.95 * Math.sin(a.phase); a.lag = 0.42 * Math.cos(a.phase); }
    const want = g.seat && d < 1.6 ? g.y + 0.012 * a.size + Math.max(0, d - 0.05) * 0.55 : low + 0.35 + 0.45 * Math.sin(t * 0.7) + (a.moth ? 0.3 : 0);
    a.vy = damp(a.vy, clamp((want - a.y) * 2.6, -1.1, 1.3) + (d > 0.4 ? Math.sin(t * 4.1) * 0.35 + (glide ? -0.3 : Math.cos(a.phase) * 0.5) : 0), 9, dt);
    a.y = Math.max(a.y + a.vy * dt, a.ground + 0.08);
    a.pitch = damp(a.pitch, -0.22 - clamp(a.vy, -1, 1) * 0.35, 6, dt);
    if (g.seat && d < 0.035 && Math.abs(a.y - g.y) < 0.05) { a.state = 'sit'; a.seat = g.seat; a.stay = R(3, 11); a.t = -1; a.vx = a.vz = 0; }
  }
  _bee(a, dt, b) {
    a.t += dt;
    a.phase += dt * 260;
    if (a.state === 'sit') { // walks around on the blossom
      this._sway(a.seat);
      a.turn += dt * a.way;
      const r = a.seat.wide * 0.45;
      this._ease(a, dt, a.seat.x + this.sx + Math.sin(a.turn) * r, a.seat.y + 0.018 * a.size, a.seat.z + this.sz + Math.cos(a.turn) * r);
      a.yaw = a.turn + (a.way > 0 ? Math.PI / 2 : -Math.PI / 2);
      a.pitch = 0.18; a.roll = 0; a.flap = 0.12 + 0.05 * Math.sin(a.phase); a.legs += dt * 14; a.lag = 0;
      if ((a.stay -= dt) > 0 && !(a.d < 0.9 && b.speed > 0.5)) return;
      a.state = 'fly'; a.goal = null; a.vy = 0.8;
    }
    if (!a.goal || this.time > a.until) this._goal(a, 3.5, false);
    const d = this._steer(a, dt, 2.3, 6, 0.35), g = a.goal, t = this.time * 1.7 + a.seed;
    if (d < 0.3 && !g.seat) a.goal = null;
    const want = g.seat && d < 1.2 ? g.y + 0.018 + Math.max(0, d - 0.04) * 0.5 : a.ground + a.grass + 0.28 + 0.12 * Math.sin(t);
    a.vy = damp(a.vy, clamp((want - a.y) * 4, -1, 1), 8, dt);
    a.y = Math.max(a.y + a.vy * dt, a.ground + 0.06);
    a.flap = 0.35 + 0.75 * Math.sin(a.phase); a.lag = 0.2;
    a.pitch = damp(a.pitch, 0.1 + Math.hypot(a.vx, a.vz) * 0.08, 6, dt);
    if (g.seat && d < 0.035 && Math.abs(a.y - g.y) < 0.05) { a.state = 'sit'; a.seat = g.seat; a.stay = R(1.5, 5); a.turn = R(0, TAU); a.way = sign() * R(0.5, 1.3); }
  }
  // Stands in the air, then is somewhere else in a moment
  _dragonfly(a, dt, b) {
    a.phase += dt * 150;
    const t = this.time + a.seed, near = a.d < 1.5 && b.speed > 0.5;
    if (a.state === 'sit') {
      this._sway(a.seat);
      this._ease(a, dt, a.seat.x + this.sx, a.seat.y + 0.018, a.seat.z + this.sz); a.flap = damp(a.flap, -0.12, 8, dt); a.pitch = damp(a.pitch, -0.12, 5, dt); a.roll = damp(a.roll, 0, 5, dt);
      if ((a.stay -= dt) > 0 && !near) return;
      a.state = 'hover'; a.stay = 0; a.ax = a.x; a.ay = a.y; a.az = a.z;
    }
    a.flap = 0.10 + 0.42 * Math.sin(a.phase); a.lag = 0.5 * Math.sin(a.phase * 0.5);
    a.stay -= dt;
    if (a.stay < 0 || (near && a.state === 'hover')) {
      const f = Math.random() < 0.22 ? this._flower(a.x, a.z, 6) : null;
      if (f && f.high > 0.4 && !near) { a.ax = f.x; a.ay = f.y + 0.018; a.az = f.z; a.seat = f; } else {
        const ang = near ? Math.atan2(a.x - b.x, a.z - b.z) + R(-0.7, 0.7) : a.d > 13 ? Math.atan2(b.x - a.x, b.z - a.z) + R(-0.6, 0.6) : R(0, TAU), r = R(1.5, 6.5), h = this.world.at(a.ax + Math.sin(ang) * r, a.az + Math.cos(ang) * r);
        a.ax += Math.sin(ang) * r; a.az += Math.cos(ang) * r; a.ay = h.height + h.grass + R(0.35, 1.5); a.seat = null;
      }
      a.state = 'dart'; a.stay = R(0.9, 2.8);
    }
    const dx = a.ax - a.x, dy = a.ay - a.y, dz = a.az - a.z, d = Math.hypot(dx, dy, dz), v = Math.min(7.5, d * 4.5) / (d || 1), k = a.state === 'dart' ? 7 : 4;
    a.vx = damp(a.vx, dx * v + Math.sin(t * 2.3) * 0.10, k, dt); a.vy = damp(a.vy, dy * v + Math.sin(t * 3.1) * 0.08, k, dt); a.vz = damp(a.vz, dz * v + Math.cos(t * 1.9) * 0.10, k, dt);
    a.x += a.vx * dt; a.z += a.vz * dt; a.y = Math.max(a.y + a.vy * dt, a.ground + Math.min(a.grass, 0.5) * 0.8);
    const s = Math.hypot(a.vx, a.vz), turn = s > 0.5 ? wrapAngle(Math.atan2(a.vx, a.vz) - a.yaw) : 0;
    a.yaw = wrapAngle(a.yaw + turn * (1 - Math.exp(-13 * dt)) + (s < 0.5 ? Math.sin(t * 0.9) * 0.5 * dt : 0));
    a.pitch = damp(a.pitch, clamp(s * 0.05, 0, 0.3), 7, dt);
    a.roll = damp(a.roll, clamp(-turn * 0.5, -0.7, 0.7), 8, dt);
    if (d < 0.12 && a.state === 'dart') { if (a.seat) { a.state = 'sit'; a.stay = R(3, 8); } else a.state = 'hover'; }
  }
  _beetle(a, dt, b) {
    if (a.lady) { // in small circles over a blossom
      this._sway(a.seat);
      const rest = Math.sin(this.time * 0.6 + a.seed) > 0.35 ? 0 : 1, r = a.seat.wide * 0.5;
      a.turn += dt * 0.55 * rest; a.legs += dt * 15 * rest;
      a.x = a.seat.x + this.sx + Math.sin(a.turn) * r; a.z = a.seat.z + this.sz + Math.cos(a.turn) * r; a.y = a.seat.y; a.yaw = a.turn + Math.PI / 2;
      return;
    }
    const near = a.d < 1.1 && b.speed > 0.3, q = this.world.paths;
    a.stay -= dt;
    if (near) { a.state = 'walk'; a.stay = Math.max(a.stay, 0.8); a.yaw = wrapAngle(a.yaw + wrapAngle(Math.atan2(a.x - b.x, a.z - b.z) - a.yaw) * Math.min(1, 5 * dt)); } else if (a.stay < 0) { a.state = a.state === 'walk' && Math.random() < 0.6 ? 'stop' : 'walk'; a.stay = a.state === 'walk' ? R(2, 6) : R(0.6, 2); }
    const s = a.state === 'stop' ? 0 : near ? 0.42 : 0.11, px = a.x + Math.sin(a.yaw) * 0.12, pz = a.z + Math.cos(a.yaw) * 0.12;
    if (!near && s && (a.check = (a.check ?? 0) - dt) < 0) { a.check = 0.12; const d = q.distance(px, pz); a.bend = d > -0.12 ? a.bend || sign() * 2.4 : 0; } // stays on the stones
    if (s) a.yaw = wrapAngle(a.yaw + ((a.bend || 0) + Math.sin(this.time * 0.8 + a.seed) * 0.5) * dt);
    a.x += Math.sin(a.yaw) * s * dt; a.z += Math.cos(a.yaw) * s * dt; a.legs += (s * dt * 190) / a.size;
    if (s && (a.feel -= dt) < 0) { a.feel = 0.08; a.level = this._floor(a.x, a.z); a.slope = clamp(Math.atan2(this._floor(a.x + Math.sin(a.yaw) * 0.04, a.z + Math.cos(a.yaw) * 0.04) - a.level, 0.04), -0.9, 0.9); }
    a.y = damp(a.y, a.level, 14, dt);
    a.pitch = damp(a.pitch, -a.slope, 8, dt);
  }
  _grasshopper(a, dt, b) {
    if (a.state === 'sit') {
      a.kick = damp(a.kick, 0, 14, dt);
      a.pitch = damp(a.pitch, -0.15, 8, dt);
      a.y = damp(a.y, this._blades(a), 5, dt);
      const near = a.d < 1.6 && (b.speed > 0.4 || b.touching);
      if ((a.stay -= dt) > 0 && !near) return;
      a.yaw = near ? Math.atan2(a.x - b.x, a.z - b.z) + R(-0.8, 0.8) : a.yaw + R(-1.2, 1.2);
      const s = near ? R(2.4, 3.6) : R(1, 1.9);
      a.vx = Math.sin(a.yaw) * s; a.vz = Math.cos(a.yaw) * s; a.vy = near ? R(2.9, 3.7) : R(2, 2.7);
      a.state = 'jump'; a.kick = 1;
      return;
    }
    a.vy -= 9.5 * dt; a.x += a.vx * dt; a.y += a.vy * dt; a.z += a.vz * dt;
    a.kick = damp(a.kick, 0.35, 4, dt);
    a.pitch = -Math.atan2(a.vy, Math.hypot(a.vx, a.vz)) * 0.8;
    if (a.vy < 0) { const h = this.world.at(a.x, a.z); a.ground = h.height; a.grass = h.grass; if (a.y < this._blades(a)) { a.y = this._blades(a); a.state = 'sit'; a.stay = R(4, 15); } }
  }
}
const lerpSize = (s) => 11.5 - s * 3.6; // wing beats a second: the larger, the slower
