// Combat plumbing shared by the player, enemies and bosses: hitstop, slow motion, camera shake
// requests, sword trails, and "hazards" (telegraphed area attacks, shockwaves, slash waves and
// projectiles) that can hurt the player.
import * as THREE from 'three';
import { clamp, rng } from './utils.js';
import { FxUniforms, warningCircle, shockRing, flyingSlash } from './fx.js';

// ------------------------------------------------------------------ sword trail
// A brush stroke in the air. The blade's path is recorded every frame and drawn as a smooth curve,
// with the painted stroke along it and a hot line where the tip passed.
const SMOOTH = 4; // curve points between two frames
export class SwordTrail {
  constructor(scene, color = 0xdfeaff, segments = 14) {
    this.n = segments;
    this.hist = [];
    this.active = false;
    this.fade = 0;
    const rows = this.rows = (segments - 1) * SMOOTH + 1, uv = new Float32Array(rows * 4), idx = [];
    for (let i = 0; i < rows; i++) {
      uv.set([i / (rows - 1), 0, i / (rows - 1), 1], i * 4);
      if (i < rows - 1) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(rows * 6), 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setIndex(idx);
    this.geometry = g;
    this.material = new THREE.ShaderMaterial({
      uniforms: { ...FxUniforms, uColor: { value: new THREE.Color(color) }, uFade: { value: 1 }, uEnd: { value: 1 } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform sampler2D uPaint; uniform vec3 uColor; uniform float uFade, uEnd; varying vec2 vUv;
        void main(){
          float t = clamp(vUv.x / uEnd, 0.0, 1.0), k = 1.0 - t;
          float s = texture2D(uPaint, vec2(0.52 + t * 0.46, 0.55 + (1.0 - vUv.y) * 0.155)).a;
          float body = s * smoothstep(0.1, 0.9, vUv.y) * k * 0.5, edge = smoothstep(0.80, 0.97, vUv.y) * smoothstep(1.0, 0.985, vUv.y) * k * k * 1.6;
          float a = (body + edge) * uFade * smoothstep(0.0, 0.04, t);
          gl_FragColor = vec4(mix(uColor, vec3(1.0), edge * 0.5) * a * 1.5, a);
        }`,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    });
    this.mesh = new THREE.Mesh(g, this.material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 12;
    this.mesh.visible = false;
    scene.add(this.mesh);
  }
  setColor(hex) { this.material.uniforms.uColor.value.set(hex); }
  start() { this.active = true; this.fade = 1; this.hist.length = 0; }
  stop() { this.active = false; }
  update(dt, base, tip) {
    if (this.active) {
      const h = this.hist.length >= this.n ? this.hist.pop() : [new THREE.Vector3(), new THREE.Vector3()];
      base.getWorldPosition(h[0]); tip.getWorldPosition(h[1]);
      this.hist.unshift(h);
    } else if (this.fade > 0) {
      this.fade = Math.max(0, this.fade - dt * 5);
      if (this.hist.length > 1) this.hist.pop();
    }
    const L = this.hist.length, visible = L > 1 && (this.active || this.fade > 0);
    this.mesh.visible = visible;
    if (!visible) return;
    const pos = this.geometry.attributes.position.array, at = (i, k) => this.hist[Math.max(0, Math.min(L - 1, i))][k];
    const last = (L - 1) * SMOOTH;
    for (let i = 0; i < this.rows; i++) {
      const j = Math.min(i, last), s = Math.min(L - 2, Math.floor(j / SMOOTH)), t = (j - s * SMOOTH) / SMOOTH, t2 = t * t, t3 = t2 * t;
      const w0 = -0.5 * t3 + t2 - 0.5 * t, w1 = 1.5 * t3 - 2.5 * t2 + 1, w2 = -1.5 * t3 + 2 * t2 + 0.5 * t, w3 = 0.5 * t3 - 0.5 * t2;
      for (let k = 0; k < 2; k++) {
        const a = at(s - 1, k), b = at(s, k), c = at(s + 1, k), d = at(s + 2, k), o = i * 6 + k * 3;
        pos[o] = a.x * w0 + b.x * w1 + c.x * w2 + d.x * w3; pos[o + 1] = a.y * w0 + b.y * w1 + c.y * w2 + d.y * w3; pos[o + 2] = a.z * w0 + b.z * w1 + c.z * w2 + d.z * w3;
      }
    }
    this.material.uniforms.uEnd.value = Math.max(0.02, last / (this.rows - 1));
    this.material.uniforms.uFade.value = this.active ? 1 : this.fade;
    this.geometry.attributes.position.needsUpdate = true;
  }
  dispose() {
    this.geometry.dispose();
    this.material.dispose();
    this.mesh.removeFromParent();
  }
}

// ------------------------------------------------------------------ hazards
export class Combat {
  constructor(game) {
    this.game = game;
    this.hitstopT = 0;
    this.slowT = 0;
    this.slowScale = 1;
    this.hazards = [];
    this.group = new THREE.Group();
    this.group.name = 'hazards';
    this.r = rng(77);
    this._v = new THREE.Vector3();
  }

  attach(scene) { scene.add(this.group); }

  hitstop(t) { this.hitstopT = Math.max(this.hitstopT, t); }
  slowmo(scale, t) {
    if (this.slowT > 0 && this.slowScale < scale) return;
    this.slowScale = scale;
    this.slowT = t;
  }
  // Global time scale for this frame.
  timeScale(dt) {
    if (this.hitstopT > 0) {
      this.hitstopT -= dt;
      return 0.04;
    }
    if (this.slowT > 0) {
      this.slowT -= dt;
      return this.slowScale;
    }
    return 1;
  }

  clear() {
    for (const h of this.hazards) this._disposeHazard(h);
    this.hazards.length = 0;
    this.hitstopT = 0;
    this.slowT = 0;
  }

  // ---------------------------------------------------------------- hazard spawning
  // Telegraphed circle: warning for `delay` seconds, then damages anyone inside.
  circle(x, z, radius, delay, hit, opts = {}) {
    const y = this.game.world.height(x, z) + 0.07;
    const mesh = warningCircle(radius, opts.color);
    mesh.position.set(x, y, z);
    this.group.add(mesh);
    this.hazards.push({ type: 'circle', x, z, y, radius, delay, t: 0, hit, meshes: [mesh], onFire: opts.onFire });
  }
  // Expanding ground shockwave; jump or dodge through it.
  shockwave(x, z, maxRadius, speed, hit, color = 0xffc070) {
    const y = this.game.world.height(x, z) + 0.05;
    const mesh = shockRing(color);
    mesh.position.set(x, y, z);
    this.group.add(mesh);
    this.hazards.push({ type: 'ring', x, z, y, r: 0.5, maxRadius, speed, hit, meshes: [mesh], hitDone: false, width: 0.7 });
  }
  // Travelling crescent slash.
  wave(x, y, z, dir, speed, range, hit, color = 0xff3a3a, size = 2.2) {
    const mesh = flyingSlash(size, color);
    mesh.position.set(x, y, z);
    mesh.rotation.y = Math.atan2(dir.x, dir.z);
    this.group.add(mesh);
    this.hazards.push({ type: 'wave', p: new THREE.Vector3(x, y, z), dir: dir.clone().setY(0).normalize(), speed, range, travelled: 0, hit, meshes: [mesh], width: size, hitDone: false });
  }
  // Thrown weapon (kunai, shuriken).
  projectile(from, dir, speed, hit, kind = 'kunai') {
    let mesh;
    if (kind === 'shuriken') {
      const g = new THREE.CylinderGeometry(0.16, 0.16, 0.02, 4);
      mesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0xb0b6be, metalness: 0.8, roughness: 0.3 }));
    } else {
      const g = new THREE.ConeGeometry(0.035, 0.32, 4);
      g.rotateX(Math.PI / 2);
      mesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0xc8ced6, metalness: 0.8, roughness: 0.3, emissive: 0x332244 }));
    }
    mesh.position.copy(from);
    mesh.lookAt(from.clone().add(dir));
    this.group.add(mesh);
    this.hazards.push({ type: 'proj', p: from.clone(), v: dir.clone().normalize().multiplyScalar(speed), hit, meshes: [mesh], life: 3, kind });
  }
  // Short-lived damaging cone (fire breath). Calls hit at most once.
  cone(origin, dir, length, angle, duration, hit, onTick) {
    this.hazards.push({ type: 'cone', p: origin.clone(), dir: dir.clone().setY(0).normalize(), length, angle, t: 0, duration, hit, onTick, meshes: [], hitDone: false });
  }

  _disposeHazard(h) {
    for (const m of h.meshes) { m.geometry.dispose(); m.material.dispose(); m.removeFromParent(); }
  }

  update(dt) {
    const player = this.game.player;
    const pp = player ? player.pos : null;
    for (let i = this.hazards.length - 1; i >= 0; i--) {
      const h = this.hazards[i];
      let done = false;
      if (h.type === 'circle') {
        h.t += dt;
        const k = clamp(h.t / h.delay, 0, 1);
        h.meshes[0].material.uniforms.uK.value = k;
        if (h.t >= h.delay) {
          if (h.onFire) h.onFire(h);
          if (pp && player.alive) {
            const dx = pp.x - h.x, dz = pp.z - h.z;
            if (dx * dx + dz * dz < (h.radius + player.radius) * (h.radius + player.radius)) player.receiveHit({ ...h.hit, pos: new THREE.Vector3(h.x, h.y, h.z) });
          }
          done = true;
        }
      } else if (h.type === 'ring') {
        h.r += h.speed * dt;
        const m = h.meshes[0];
        m.scale.set(h.r, 0.55, h.r);
        m.material.uniforms.uA.value = clamp(1.15 - h.r / h.maxRadius, 0, 1);
        if (pp && player.alive && !h.hitDone) {
          const d = Math.hypot(pp.x - h.x, pp.z - h.z);
          const airborne = pp.y - this.game.world.height(pp.x, pp.z) > 0.45;
          if (Math.abs(d - h.r) < h.width && !airborne) {
            h.hitDone = true;
            player.receiveHit({ ...h.hit, pos: new THREE.Vector3(h.x, h.y, h.z) });
          }
        }
        if (h.r >= h.maxRadius) done = true;
      } else if (h.type === 'wave') {
        const step = h.speed * dt;
        h.p.addScaledVector(h.dir, step);
        h.travelled += step;
        const m = h.meshes[0];
        m.position.copy(h.p);
        m.material.uniforms.uA.value = clamp((1 - h.travelled / h.range) * 2, 0, 1);
        if (pp && player.alive && !h.hitDone) {
          const dx = pp.x - h.p.x, dz = pp.z - h.p.z;
          const along = dx * h.dir.x + dz * h.dir.z;
          const side = Math.abs(dx * h.dir.z - dz * h.dir.x);
          if (Math.abs(along) < 0.8 && side < h.width && Math.abs(pp.y + 1 - h.p.y) < 1.6) {
            h.hitDone = true;
            player.receiveHit({ ...h.hit, pos: h.p.clone().addScaledVector(h.dir, -1), dir: h.dir.clone() });
          }
        }
        if (h.travelled >= h.range) done = true;
      } else if (h.type === 'proj') {
        h.life -= dt;
        h.p.addScaledVector(h.v, dt);
        const m = h.meshes[0];
        m.position.copy(h.p);
        if (h.kind === 'shuriken') m.rotation.y += dt * 30;
        if (pp && player.alive) {
          const dx = pp.x - h.p.x, dz = pp.z - h.p.z, dy = pp.y + 1.1 - h.p.y;
          if (dx * dx + dz * dz < 0.5 && Math.abs(dy) < 1.1) {
            player.receiveHit({ ...h.hit, pos: h.p.clone().addScaledVector(h.v, -0.05), dir: h.v.clone().normalize(), kind: 'projectile' });
            done = true;
          }
        }
        if (h.life <= 0 || h.p.y < this.game.world.height(h.p.x, h.p.z)) done = true;
      } else if (h.type === 'cone') {
        h.t += dt;
        if (h.onTick) h.onTick(h, dt);
        if (pp && player.alive && !h.hitDone) {
          const dx = pp.x - h.p.x, dz = pp.z - h.p.z;
          const d = Math.hypot(dx, dz);
          if (d < h.length && d > 0.01) {
            const cos = (dx * h.dir.x + dz * h.dir.z) / d;
            if (cos > Math.cos(h.angle / 2)) { h.hitDone = true; player.receiveHit({ ...h.hit, pos: h.p.clone() }); }
          }
        }
        if (h.t >= h.duration) done = true;
      }
      if (done) {
        this._disposeHazard(h);
        this.hazards.splice(i, 1);
      }
    }
  }
}
