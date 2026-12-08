/*
 * Combat visual effects: projectiles, impact sparks, slashes, magic, healing,
 * lightning, fire breath, ability rings and defeat smoke. Everything is pooled or
 * short-lived and cleaned up automatically. Particle counts follow the graphics
 * setting.
 */
import * as THREE from "three";
import { loadModel, PROJECTILES_PATH, findNode } from "../core/assets.js";
import { Settings } from "../core/settings.js";

const PROJECTILE_FOR = {
  archer: "arrow", mounted_archer: "arrow", shadow_ranger: "arrow", fire_archer: "arrow", falconer: "arrow",
  crossbowman: "bolt", ballista: "bolt",
  javelin_thrower: "javelin",
  slinger: "boulder", catapult: "boulder", trebuchet: "boulder", war_wagon: "bolt",
  fire_mage: "fireball", phoenix: "fireball", dragon_rider: "fireball",
  ice_mage: "frost_shard",
  necromancer: "magic_orb", battle_mage: "magic_orb", druid: "magic_orb", holy_guardian: "magic_orb", storm_mage: "magic_orb",
};
const PROJECTILE_SCALE = { ballista: 2.4, catapult: 1.3, trebuchet: 1.6, slinger: 0.35, war_wagon: 1.2 };
const ARC = { arrow: 0.22, bolt: 0.06, javelin: 0.28, boulder: 0.55, fireball: 0.12, frost_shard: 0.08, magic_orb: 0.1 };
const SPEED = { arrow: 13, bolt: 16, javelin: 10, boulder: 8, fireball: 9, frost_shard: 11, magic_orb: 9 };
export const IMPACT_COLOR = { weak: "#d8d2c4", medium: "#ffd27a", hard: "#ff9a3c", critical: "#ff3b2f" };
const TRAIL = { fire_archer: "#ff7a1a", fireball: "#ff6a10", frost_shard: "#9fe4ff", magic_orb: "#a98bff", boulder: null };

export function projectileFor(unitType, magic) {
  return PROJECTILE_FOR[unitType] || (magic ? "magic_orb" : "arrow");
}

const _v = new THREE.Vector3();

class Burst {
  constructor(parent, max = 900) {
    this.max = max;
    this.n = 0;
    this.pos = new Float32Array(max * 3);
    this.vel = new Float32Array(max * 3);
    this.col = new Float32Array(max * 3);
    this.life = new Float32Array(max);
    this.age = new Float32Array(max);
    this.size = new Float32Array(max);
    this.grav = new Float32Array(max);
    this.alpha = new Float32Array(max);
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute("color", new THREE.BufferAttribute(this.col, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute("size", new THREE.BufferAttribute(this.size, 1).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute("alpha", new THREE.BufferAttribute(this.alpha, 1).setUsage(THREE.DynamicDrawUsage));
    g.setDrawRange(0, 0);
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 100);
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexColors: true,
      vertexShader: `attribute float size; attribute float alpha; varying vec3 vC; varying float vA;
        void main(){ vC = color; vA = alpha; vec4 mv = modelViewMatrix * vec4(position,1.0); gl_PointSize = size * 300.0 / -mv.z; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `varying vec3 vC; varying float vA; void main(){ float r = length(gl_PointCoord - 0.5); if (r > 0.5) discard;
        gl_FragColor = vec4(vC, vA * smoothstep(0.5, 0.0, r));
        #include <colorspace_fragment>
      }`,
    });
    this.points = new THREE.Points(g, m);
    this.points.frustumCulled = false;
    this.points.renderOrder = 8;
    parent.add(this.points);
  }

  emit(p, { count = 20, color = "#ffd27a", speed = 2, up = 1, life = 0.6, size = 0.12, gravity = -4, spread = 1, dir = null } = {}) {
    const c = new THREE.Color(color);
    const scale = Settings.particleScale();
    const n = Math.max(scale > 0 ? 2 : 0, Math.round(count * scale));
    for (let i = 0; i < n; i++) {
      let j = this.n < this.max ? this.n++ : Math.floor(Math.random() * this.max);
      const a = Math.random() * Math.PI * 2, e = Math.random() * spread;
      let vx = Math.cos(a) * e, vz = Math.sin(a) * e, vy = up * (0.4 + Math.random() * 0.8);
      if (dir) { vx += dir.x; vy += dir.y; vz += dir.z; }
      const s = speed * (0.5 + Math.random() * 0.7);
      this.pos.set([p.x, p.y, p.z], j * 3);
      this.vel.set([vx * s, vy * s, vz * s], j * 3);
      const tint = 0.8 + Math.random() * 0.3;
      this.col.set([c.r * tint, c.g * tint, c.b * tint], j * 3);
      this.life[j] = life * (0.6 + Math.random() * 0.6);
      this.age[j] = 0;
      this.size[j] = size * (0.6 + Math.random() * 0.8);
      this.grav[j] = gravity;
      this.alpha[j] = 1;
    }
  }

  update(dt) {
    let live = 0;
    for (let i = 0; i < this.n; i++) {
      this.age[i] += dt;
      if (this.age[i] >= this.life[i]) { this.alpha[i] = 0; continue; }
      live++;
      this.vel[i * 3 + 1] += this.grav[i] * dt;
      const drag = Math.exp(-dt * 1.6);
      this.vel[i * 3] *= drag; this.vel[i * 3 + 2] *= drag;
      this.pos[i * 3] += this.vel[i * 3] * dt;
      this.pos[i * 3 + 1] = Math.max(0.02, this.pos[i * 3 + 1] + this.vel[i * 3 + 1] * dt);
      this.pos[i * 3 + 2] += this.vel[i * 3 + 2] * dt;
      this.alpha[i] = 1 - this.age[i] / this.life[i];
    }
    if (!live) this.n = 0;
    const g = this.points.geometry;
    g.setDrawRange(0, this.n);
    for (const k of ["position", "color", "size", "alpha"]) g.attributes[k].needsUpdate = true;
  }
}

export class Effects {
  constructor(board) {
    this.board = board;
    this.parent = board.fxGroup;
    this.burst = new Burst(this.parent);
    this.smoke = new Burst(this.parent, 300);
    this.smoke.points.material.blending = THREE.NormalBlending;
    this.items = [];
    this.proto = null;
  }

  async init() {
    try {
      this.proto = await loadModel(PROJECTILES_PATH);
    } catch (e) {
      this.proto = null;
    }
  }

  _add(obj, d, fn, done) {
    this.parent.add(obj);
    this.items.push({ obj, t: 0, d, fn, done });
  }

  update(dt) {
    this.burst.update(dt);
    this.smoke.update(dt);
    for (let i = this.items.length - 1; i >= 0; i--) {
      const it = this.items[i];
      it.t += dt;
      const k = Math.min(1, it.t / it.d);
      it.fn(k, dt);
      if (k >= 1) {
        this.parent.remove(it.obj);
        it.obj.traverse((o) => { if (o.geometry && o.userData.own) o.geometry.dispose(); if (o.material && o.userData.own) o.material.dispose(); });
        this.items.splice(i, 1);
        if (it.done) it.done();
      }
    }
  }

  // ------------------------------------------------------------------ projectiles
  /** Flies a projectile from a to b (world points); resolves on impact. */
  projectile(kind, a, b, unitType = null) {
    return new Promise((resolve) => {
      let obj;
      const src = this.proto && findNode(this.proto, kind);
      if (src) {
        obj = src.clone(true);
        obj.position.set(0, 0, 0);
      } else {
        obj = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 6), new THREE.MeshBasicMaterial({ color: "#ffd27a" }));
        obj.userData.own = true;
      }
      const holder = new THREE.Group();
      holder.add(obj);
      const sc = PROJECTILE_SCALE[unitType] || 1;
      obj.scale.setScalar(sc);
      const from = a.clone(), to = b.clone();
      const dist = from.distanceTo(to);
      const arc = (ARC[kind] || 0.2) * dist;
      const d = Math.max(0.18, dist / (SPEED[kind] || 10));
      const trail = TRAIL[unitType] || TRAIL[kind];
      const prev = from.clone();
      let tick = 0;
      this._add(holder, d, (k, dt) => {
        holder.position.lerpVectors(from, to, k);
        holder.position.y += Math.sin(k * Math.PI) * arc;
        _v.copy(holder.position).sub(prev);
        if (_v.lengthSq() > 1e-8) {
          // projectiles point along +Z
          holder.lookAt(holder.position.clone().add(_v));
        }
        if (kind === "boulder") obj.rotation.x += dt * 9;
        prev.copy(holder.position);
        tick += dt;
        if (trail && tick > 0.016) {
          tick = 0;
          this.burst.emit(holder.position, { count: 3, color: trail, speed: 0.3, up: 0.2, life: 0.35, size: 0.16, gravity: 0.5, spread: 0.4 });
        }
      }, resolve);
    });
  }

  // ------------------------------------------------------------------ impacts
  impact(p, kind = "medium", { magic = null } = {}) {
    const col = magic || IMPACT_COLOR[kind] || "#ffd27a";
    const big = kind === "critical" ? 2.2 : kind === "hard" ? 1.5 : kind === "weak" ? 0.6 : 1;
    const at = p.clone();
    at.y += 0.45;
    this.burst.emit(at, { count: 22 * big, color: col, speed: 2.2 * big, up: 1, life: 0.55, size: 0.11, gravity: -6 });
    if (kind === "critical") {
      this.burst.emit(at, { count: 40, color: "#fff2b0", speed: 4.5, up: 0.6, life: 0.7, size: 0.14, gravity: -3, spread: 1.4 });
      this.flashRing(p, "#ff4a2a", 1.6, 0.5);
      this.starburst(at, "#ffd257");
    }
    this.slash(at, col, big);
  }

  slash(p, color = "#ffffff", s = 1) {
    const g = new THREE.TorusGeometry(0.32 * s, 0.025 * s, 4, 20, Math.PI * 0.9);
    const m = new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
    const mesh = new THREE.Mesh(g, m);
    mesh.userData.own = true;
    mesh.position.copy(p);
    mesh.quaternion.copy(this.board.camera.quaternion);
    mesh.rotateZ(Math.random() * Math.PI);
    this._add(mesh, 0.28, (k) => {
      mesh.scale.setScalar(0.7 + k * 0.6);
      m.opacity = 1 - k;
    });
  }

  starburst(p, color) {
    const g = new THREE.PlaneGeometry(1.6, 1.6);
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const x = c.getContext("2d");
    const gr = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, "rgba(255,255,255,1)");
    gr.addColorStop(0.25, "rgba(255,220,120,0.8)");
    gr.addColorStop(1, "rgba(255,120,40,0)");
    x.fillStyle = gr;
    x.translate(64, 64);
    for (let i = 0; i < 12; i++) {
      x.rotate(Math.PI / 6);
      x.beginPath();
      x.moveTo(-5, 0); x.lineTo(0, -64); x.lineTo(5, 0);
      x.fill();
    }
    const tex = new THREE.CanvasTexture(c);
    const m = new THREE.MeshBasicMaterial({ map: tex, color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
    const mesh = new THREE.Mesh(g, m);
    mesh.userData.own = true;
    mesh.position.copy(p);
    mesh.quaternion.copy(this.board.camera.quaternion);
    this._add(mesh, 0.5, (k) => {
      mesh.scale.setScalar(0.4 + k * 1.4);
      mesh.rotation.z += 0.05;
      m.opacity = 1 - k * k;
    }, () => tex.dispose());
  }

  /** Expanding ring on the ground. */
  flashRing(p, color = "#ffd257", size = 1, d = 0.6) {
    const g = new THREE.RingGeometry(0.3, 0.42, 40);
    g.rotateX(-Math.PI / 2);
    const m = new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(g, m);
    mesh.userData.own = true;
    mesh.position.copy(p).setY(0.04);
    this._add(mesh, d, (k) => {
      mesh.scale.setScalar(0.5 + k * 2 * size);
      m.opacity = 1 - k;
    });
  }

  /** A column of light rising from a square (abilities, buffs). */
  pillar(p, color = "#c77dff", h = 1.6, d = 0.9) {
    const g = new THREE.CylinderGeometry(0.38, 0.42, h, 24, 1, true);
    g.translate(0, h / 2, 0);
    const m = new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false });
    const mesh = new THREE.Mesh(g, m);
    mesh.userData.own = true;
    mesh.position.copy(p).setY(0.02);
    this._add(mesh, d, (k) => {
      mesh.scale.set(1 - k * 0.3, 0.3 + k * 0.9, 1 - k * 0.3);
      m.opacity = Math.sin(k * Math.PI) * 0.5;
    });
    this.burst.emit(p.clone().setY(0.2), { count: 18, color, speed: 0.6, up: 2.4, life: 0.9, size: 0.12, gravity: 0.6, spread: 0.6 });
  }

  heal(p, amount = 10) {
    const at = p.clone().setY(0.25);
    this.burst.emit(at, { count: 14 + Math.min(20, amount / 2), color: "#6dff8f", speed: 0.5, up: 2.2, life: 1.0, size: 0.13, gravity: 0.3, spread: 0.7 });
    this.flashRing(p, "#58e07a", 0.6, 0.6);
  }

  buff(p, color = "#ffd257") {
    this.flashRing(p, color, 0.7, 0.7);
    this.burst.emit(p.clone().setY(0.3), { count: 10, color, speed: 0.4, up: 1.8, life: 0.8, size: 0.1, gravity: 0.2, spread: 0.5 });
  }

  status(p, kind) {
    const col = { burn: "#ff6a10", slow: "#9fe4ff", stun: "#ffe066", mark: "#ff4a6a", sunder: "#c9a27a", regen: "#6dff8f", aim: "#ffffff" }[kind] || "#ffffff";
    this.burst.emit(p.clone().setY(0.6), { count: 12, color: col, speed: 0.8, up: 1.2, life: 0.7, size: 0.1, gravity: kind === "burn" ? 1 : -1, spread: 0.6 });
  }

  defeat(p) {
    this.smoke.emit(p.clone().setY(0.2), { count: 26, color: "#6b6560", speed: 0.6, up: 1.4, life: 1.4, size: 0.42, gravity: 0.4, spread: 1 });
    this.burst.emit(p.clone().setY(0.3), { count: 16, color: "#ffb347", speed: 1.4, up: 1, life: 0.6, size: 0.08, gravity: -5 });
  }

  explosion(p, color = "#ff7a1a", size = 1) {
    this.burst.emit(p.clone().setY(0.3), { count: 46 * size, color, speed: 3 * size, up: 1.2, life: 0.75, size: 0.17, gravity: -2, spread: 1.2 });
    this.smoke.emit(p.clone().setY(0.3), { count: 14 * size, color: "#3a3330", speed: 0.8, up: 1.4, life: 1.3, size: 0.5, gravity: 0.5 });
    this.flashRing(p, color, 1.4 * size, 0.5);
  }

  frost(p) {
    this.burst.emit(p.clone().setY(0.4), { count: 30, color: "#bfeaff", speed: 1.6, up: 0.6, life: 0.8, size: 0.12, gravity: -1.5 });
    this.flashRing(p, "#9fe4ff", 0.9, 0.6);
  }

  /** Jagged lightning through world points; lasts a moment. */
  lightning(points, color = "#9fd4ff") {
    const segs = [];
    for (let i = 0; i < points.length - 1; i++) {
      const a = points[i].clone().setY(0.6), b = points[i + 1].clone().setY(0.6);
      let prev = a;
      for (let k = 1; k <= 8; k++) {
        const p = a.clone().lerp(b, k / 8);
        if (k < 8) p.add(new THREE.Vector3((Math.random() - 0.5) * 0.35, (Math.random() - 0.5) * 0.35, (Math.random() - 0.5) * 0.35));
        segs.push(prev.x, prev.y, prev.z, p.x, p.y, p.z);
        prev = p;
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(segs, 3));
    const m = new THREE.LineBasicMaterial({ color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    const line = new THREE.LineSegments(g, m);
    line.userData.own = true;
    this._add(line, 0.5, (k) => { m.opacity = (1 - k) * (0.6 + Math.random() * 0.4); });
    for (const p of points.slice(1)) this.burst.emit(p.clone().setY(0.5), { count: 18, color, speed: 2, up: 0.8, life: 0.4, size: 0.1, gravity: -2 });
  }

  /** Fire breath along a line of squares. */
  breath(from, to) {
    const n = 12;
    for (let i = 0; i < n; i++) {
      setTimeout(() => {
        const p = from.clone().lerp(to, i / (n - 1));
        this.burst.emit(p.setY(0.5), { count: 14, color: i % 2 ? "#ff7a1a" : "#ffd257", speed: 1.2, up: 0.8, life: 0.6, size: 0.2, gravity: 1, spread: 0.6 });
      }, i * 28);
    }
  }

  push(p) {
    this.smoke.emit(p.clone().setY(0.1), { count: 10, color: "#8b7d6b", speed: 0.8, up: 0.4, life: 0.8, size: 0.3, gravity: 0.2 });
  }

  summon(p) {
    this.smoke.emit(p.clone().setY(0.1), { count: 18, color: "#3f4a38", speed: 0.7, up: 1, life: 1.2, size: 0.4, gravity: 0.3 });
    this.burst.emit(p.clone().setY(0.2), { count: 26, color: "#8fe05a", speed: 0.8, up: 1.8, life: 1, size: 0.12, gravity: 0.5 });
    this.flashRing(p, "#6fd13a", 0.9, 0.8);
  }

  dust(p) {
    this.smoke.emit(p.clone().setY(0.05), { count: 6, color: "#9a8f7e", speed: 0.4, up: 0.3, life: 0.6, size: 0.22, gravity: 0.1 });
  }
}
