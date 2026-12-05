// Combat plumbing shared by the player, enemies and bosses: hitstop, slow motion, camera shake
// requests, sword trails, and "hazards" (telegraphed area attacks, shockwaves, slash waves and
// projectiles) that can hurt the player.
import * as THREE from 'three';
import { clamp, rng } from './utils.js';

// ------------------------------------------------------------------ sword trail ribbon
export class SwordTrail {
  constructor(scene, color = 0xdfeaff, segments = 14) {
    this.n = segments;
    this.hist = [];
    this.active = false;
    this.fade = 0;
    const pos = new Float32Array(segments * 2 * 3);
    const alpha = new Float32Array(segments * 2);
    const idx = [];
    for (let i = 0; i < segments - 1; i++) {
      const a = i * 2, b = a + 1, c = a + 2, d = a + 3;
      idx.push(a, b, c, b, d, c);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aAlpha', new THREE.BufferAttribute(alpha, 1).setUsage(THREE.DynamicDrawUsage));
    g.setIndex(idx);
    this.geometry = g;
    this.material = new THREE.ShaderMaterial({
      uniforms: { uColor: { value: new THREE.Color(color) }, uFade: { value: 1 } },
      vertexShader: 'attribute float aAlpha; varying float vA; void main(){ vA = aAlpha; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: 'uniform vec3 uColor; uniform float uFade; varying float vA; void main(){ float a = vA * uFade; gl_FragColor = vec4(uColor * (0.55 + a * 0.6), a * 0.7); }',
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    });
    this.mesh = new THREE.Mesh(g, this.material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 12;
    this.mesh.visible = false;
    scene.add(this.mesh);
    this._a = new THREE.Vector3();
    this._b = new THREE.Vector3();
  }
  setColor(hex) { this.material.uniforms.uColor.value.set(hex); }
  start() { this.active = true; this.fade = 1; this.hist.length = 0; }
  stop() { this.active = false; }
  update(dt, base, tip) {
    if (this.active) {
      base.getWorldPosition(this._a);
      tip.getWorldPosition(this._b);
      this.hist.unshift([this._a.clone(), this._b.clone()]);
      if (this.hist.length > this.n) this.hist.length = this.n;
    } else if (this.fade > 0) {
      this.fade = Math.max(0, this.fade - dt * 6);
      if (this.hist.length > 1) this.hist.pop();
    }
    const visible = this.hist.length > 1 && (this.active || this.fade > 0);
    this.mesh.visible = visible;
    if (!visible) return;
    const pos = this.geometry.attributes.position.array;
    const al = this.geometry.attributes.aAlpha.array;
    const L = this.hist.length;
    for (let i = 0; i < this.n; i++) {
      const h = this.hist[Math.min(i, L - 1)];
      pos.set([h[0].x, h[0].y, h[0].z], i * 6);
      pos.set([h[1].x, h[1].y, h[1].z], i * 6 + 3);
      const t = 1 - i / (L - 1 || 1);
      al[i * 2] = i < L ? t * t * 0.08 : 0;
      al[i * 2 + 1] = i < L ? t * t * 0.6 : 0;
    }
    this.material.uniforms.uFade.value = this.active ? 1 : this.fade;
    this.geometry.attributes.position.needsUpdate = true;
    this.geometry.attributes.aAlpha.needsUpdate = true;
  }
  dispose() {
    this.geometry.dispose();
    this.material.dispose();
    this.mesh.removeFromParent();
  }
}

// ------------------------------------------------------------------ hazards
const TELEGRAPH_MAT = () => new THREE.MeshBasicMaterial({ color: 0xff2a1a, transparent: true, opacity: 0.6, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });

function crescentGeometry(radius, width, arc = 2.2) {
  const shape = new THREE.Shape();
  const n = 16;
  for (let i = 0; i <= n; i++) {
    const a = -arc / 2 + (arc * i) / n;
    const x = Math.sin(a) * radius, y = Math.cos(a) * radius;
    if (i === 0) shape.moveTo(x, y); else shape.lineTo(x, y);
  }
  for (let i = n; i >= 0; i--) {
    const a = -arc / 2 + (arc * i) / n;
    const r = radius - width * Math.cos(a * 1.2);
    shape.lineTo(Math.sin(a) * r, Math.cos(a) * r);
  }
  const g = new THREE.ShapeGeometry(shape);
  g.rotateX(-Math.PI / 2);
  g.translate(0, 0, -radius + width * 0.5);
  return g;
}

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
    const y = this.game.world.height(x, z) + 0.06;
    const ring = new THREE.Mesh(new THREE.RingGeometry(radius * 0.92, radius, 40), TELEGRAPH_MAT());
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(x, y, z);
    const fill = new THREE.Mesh(new THREE.CircleGeometry(radius, 40), TELEGRAPH_MAT());
    fill.material.opacity = 0.22;
    fill.rotation.x = -Math.PI / 2;
    fill.position.set(x, y + 0.01, z);
    fill.scale.setScalar(0.01);
    if (opts.color) { ring.material.color.set(opts.color); fill.material.color.set(opts.color); }
    this.group.add(ring, fill);
    this.hazards.push({ type: 'circle', x, z, y, radius, delay, t: 0, hit, meshes: [ring, fill], fill, onFire: opts.onFire });
  }
  // Expanding ground shockwave; jump or dodge through it.
  shockwave(x, z, maxRadius, speed, hit, color = 0xffc070) {
    const y = this.game.world.height(x, z) + 0.15;
    const mesh = new THREE.Mesh(new THREE.TorusGeometry(1, 0.08, 4, 48), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, toneMapped: false, depthWrite: false }));
    mesh.material.color.multiplyScalar(2);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, y, z);
    this.group.add(mesh);
    this.hazards.push({ type: 'ring', x, z, y, r: 0.5, maxRadius, speed, hit, meshes: [mesh], hitDone: false, width: 0.7 });
  }
  // Travelling crescent slash.
  wave(x, y, z, dir, speed, range, hit, color = 0xff3a3a, size = 2.2) {
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85, toneMapped: false, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
    mat.color.multiplyScalar(2.2);
    const mesh = new THREE.Mesh(crescentGeometry(size, size * 0.35), mat);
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
        h.fill.scale.setScalar(Math.max(0.01, k));
        h.meshes[0].material.opacity = 0.4 + 0.4 * Math.sin(h.t * 20);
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
        m.scale.setScalar(h.r);
        m.material.opacity = clamp(1 - h.r / h.maxRadius, 0, 1);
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
        m.material.opacity = clamp(1 - h.travelled / h.range, 0, 1) * 0.9;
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
