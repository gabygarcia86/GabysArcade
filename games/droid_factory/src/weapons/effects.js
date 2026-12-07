/*
 * Battle visual effects, driven by the combat simulation's events.
 *
 * The simulation (src/rules/sim.js) decides what happens; this file only shows it:
 * projectiles in flight, beams, lightning, flames, explosions, scorch marks, shields,
 * hit sparks and status auras. Everything is pooled to avoid garbage and shader
 * recompiles (point lights are a fixed pool that is only dimmed, never removed).
 */
import * as THREE from "three";
import { Particles } from "./particles.js";
import { ITEMS } from "../data/catalog.js";
import { Settings } from "../core/settings.js";

const UP = new THREE.Vector3(0, 1, 0);
const tmp = new THREE.Vector3();
const tmp2 = new THREE.Vector3();
const SHOT_Y = 1.0;

let glowTex = null;
function glowTexture() {
  if (glowTex) return glowTex;
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d");
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, "rgba(255,255,255,1)");
  grd.addColorStop(0.25, "rgba(255,255,255,0.8)");
  grd.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 64);
  glowTex = new THREE.CanvasTexture(c);
  glowTex.colorSpace = THREE.SRGBColorSpace;
  return glowTex;
}

let scorchTex = null;
function scorchTexture() {
  if (scorchTex) return scorchTex;
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d");
  const grd = g.createRadialGradient(64, 64, 4, 64, 64, 64);
  grd.addColorStop(0, "rgba(0,0,0,0.85)");
  grd.addColorStop(0.55, "rgba(10,8,6,0.55)");
  grd.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = grd;
  g.fillRect(0, 0, 128, 128);
  for (let k = 0; k < 40; k++) {
    g.fillStyle = `rgba(0,0,0,${Math.random() * 0.4})`;
    const a = Math.random() * Math.PI * 2, r = 20 + Math.random() * 40;
    g.beginPath();
    g.arc(64 + Math.cos(a) * r, 64 + Math.sin(a) * r, 2 + Math.random() * 6, 0, Math.PI * 2);
    g.fill();
  }
  scorchTex = new THREE.CanvasTexture(c);
  return scorchTex;
}

function weaponColor(w) {
  const it = ITEMS[w];
  return new THREE.Color(it && it.color ? it.color : "#ffffff");
}

export class Effects {
  constructor(scene) {
    this.scene = scene;
    this.add = new Particles(scene, 2600);
    this.smoke = new Particles(scene, 900, { additive: false, soft: true });
    this.proj = new Map();
    this.mines = new Map();
    this.flashes = [];
    this.lines = [];
    this.rings = [];
    this.scorches = [];
    this.auras = new Map();
    this.matCache = new Map();
    this.boltGeo = new THREE.CapsuleGeometry(0.05, 0.55, 3, 8);
    this.boltGeo.rotateX(Math.PI / 2);
    this.shellGeo = new THREE.SphereGeometry(0.1, 12, 8);
    this.rocketGeo = new THREE.ConeGeometry(0.07, 0.36, 8);
    this.rocketGeo.rotateX(Math.PI / 2);
    this.waveGeo = new THREE.TorusGeometry(1.0, 0.07, 6, 24, Math.PI * 0.7);
    this.waveGeo.rotateX(Math.PI / 2);
    this.waveGeo.rotateY(-Math.PI * 0.15 + Math.PI / 2);
    this.mineGeo = new THREE.CylinderGeometry(0.22, 0.26, 0.08, 16);
    this.lineGeo = new THREE.CylinderGeometry(1, 1, 1, 8, 1, true);
    this.lineGeo.translate(0, 0.5, 0);
    this.lineGeo.rotateX(Math.PI / 2);
    this.ringGeo = new THREE.RingGeometry(0.85, 1, 48);
    this.ringGeo.rotateX(-Math.PI / 2);
    this.sphereGeo = new THREE.SphereGeometry(1, 24, 16);
    this.scorchGeo = new THREE.PlaneGeometry(1, 1);
    this.scorchGeo.rotateX(-Math.PI / 2);
    this.lights = [];
    const nLights = Settings.quality().particles >= 0.7 ? 4 : 2;
    for (let i = 0; i < nLights; i++) {
      const l = new THREE.PointLight(0xffaa55, 0, 9, 1.8);
      l.userData.t = 0;
      scene.add(l);
      this.lights.push(l);
    }
    this.arcGeo = null;
  }

  glowMat(color, opacity = 1) {
    const key = color.getHexString() + opacity;
    if (!this.matCache.has(key)) {
      this.matCache.set(key, new THREE.MeshBasicMaterial({ color: color.clone().multiplyScalar(2.2), transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
    }
    return this.matCache.get(key);
  }

  sprite(color, size, life, pos) {
    const m = new THREE.SpriteMaterial({ map: glowTexture(), color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    const s = new THREE.Sprite(m);
    s.position.copy(pos);
    s.scale.setScalar(size);
    this.scene.add(s);
    this.flashes.push({ obj: s, life, max: life, size, grow: 1.6 });
    return s;
  }

  light(pos, color, intensity, life) {
    let best = this.lights[0];
    for (const l of this.lights) if (l.userData.t < best.userData.t) best = l;
    best.position.copy(pos);
    best.color.set(color);
    best.userData.t = life;
    best.userData.max = life;
    best.userData.i = intensity;
    best.intensity = intensity;
  }

  // ------------------------------------------------------------------ events
  /**
   * ctx: { rigs: [DroidRig, DroidRig], posOf(i) -> Vector3, now (ms), shake(a), me }
   */
  onEvent(e, ctx) {
    switch (e.type) {
      case "shot": return this.shot(e, ctx);
      case "impact": return this.impact(e, ctx);
      case "land": return this.removeProj(e.id);
      case "explode": return this.explode(e, ctx);
      case "hit": return this.hit(e, ctx);
      case "beam": case "rail": case "arc": case "cone": return this.instant(e, ctx);
      case "mine": return this.mine(e);
      case "mineGone": return this.removeMine(e.id);
      case "special": return this.special(e, ctx);
      case "ko": return this.ko(e, ctx);
      default: return null;
    }
  }

  muzzleStart(e, ctx, out) {
    const rig = ctx.rigs[e.i];
    if (rig) return rig.muzzleWorld(e.slot, out);
    return out.set(e.x, SHOT_Y, e.z);
  }

  shot(e, ctx) {
    const color = weaponColor(e.w);
    const start = this.muzzleStart(e, ctx, new THREE.Vector3());
    if (e.b === 0 || e.b === undefined) {
      // muzzle flash (only once per trigger)
      this.sprite(color, e.k === "lob" ? 0.7 : 0.55, 0.07, start);
      this.add.emit(start, 5, { speed: 4, dir: tmp.set(Math.sin(e.h), 0, Math.cos(e.h)), spread: 0.5, life: 0.18, color, size: 0.06 });
      if (ctx.rigs[e.i]) ctx.rigs[e.i].fired(e.slot);
    }
    if (e.k === "beam" || e.k === "rail" || e.k === "arc" || e.k === "cone" || e.k === "nova") return;
    let mesh;
    if (e.k === "homing") {
      mesh = new THREE.Mesh(this.rocketGeo, new THREE.MeshStandardMaterial({ color: 0xd8dde3, metalness: 0.6, roughness: 0.4, emissive: color, emissiveIntensity: 0.6 }));
    } else if (e.k === "lob") {
      mesh = new THREE.Mesh(this.shellGeo, this.glowMat(color));
    } else if (e.k === "wave") {
      mesh = new THREE.Mesh(this.waveGeo, this.glowMat(color, 0.7));
    } else {
      mesh = new THREE.Mesh(this.boltGeo, this.glowMat(color));
      const it = ITEMS[e.w];
      const s = it && it.splash ? 1.8 : it && it.damage > 50 ? 1.5 : 1;
      mesh.scale.set(s, s, it && it.speed > 100 ? 2.2 : 1);
    }
    mesh.position.copy(start);
    mesh.rotation.y = e.h;
    this.scene.add(mesh);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, opacity: 0.8 }));
    halo.scale.setScalar(e.k === "lob" ? 0.7 : 0.45);
    mesh.add(halo);
    const dx = start.x - e.x, dz = start.z - e.z;
    this.proj.set(e.id, {
      mesh, k: e.k, w: e.w, color, x: e.x, z: e.z, y0: start.y, ox: dx, oz: dz, h: e.h, sp: e.sp, s: e.t, rg: e.rg,
      lx: e.lx, lz: e.lz, lt: e.lt, owner: e.i, smokeT: 0, d: 0, last: e.t,
    });
  }

  removeProj(id) {
    const p = this.proj.get(id);
    if (!p) return;
    this.scene.remove(p.mesh);
    if (p.k === "homing") p.mesh.material.dispose();
    p.mesh.children.forEach((c) => c.material && c.material.dispose());
    this.proj.delete(id);
  }

  impact(e, ctx) {
    const p = this.proj.get(e.id);
    const y = p ? p.mesh.position.y : SHOT_Y;
    const color = p ? p.color : new THREE.Color(0xffffff);
    const pos = new THREE.Vector3(e.x, y, e.z);
    if (!e.fade) {
      this.add.emit(pos, e.hit ? 14 : 8, { speed: e.hit ? 6 : 4, life: 0.35, color, color2: 0xffffff, size: 0.07, gravity: 6, up: 1 });
      this.sprite(color, 0.6, 0.1, pos);
      if (!e.hit) this.smoke.emit(pos, 3, { speed: 0.6, up: 0.6, life: 0.8, color: 0x555555, size: 0.3, size1: 0.8, alpha: 0.35 });
    }
    this.removeProj(e.id);
    if (ctx.onImpactSound) ctx.onImpactSound(e, pos);
  }

  explode(e, ctx) {
    const r = e.r || 2;
    const pos = new THREE.Vector3(e.x, 0.4, e.z);
    const big = r > 3.5 || e.w === "slam";
    const col = e.w === "slam" ? new THREE.Color(0xbfe9ff) : weaponColor(e.w);
    const fire = e.w === "w_emp" || e.w === "w_egrenade" ? col : new THREE.Color(0xff8a2a);
    this.sprite(new THREE.Color(0xfff1c8), r * 1.3, 0.16, pos.clone().setY(0.8));
    this.add.emit(pos, big ? 70 : 40, { speed: r * 3.2, up: r * 1.2, life: 0.55, color: fire, color2: 0xffe08a, size: 0.32, size1: 0.05, drag: 3.5, jitter: 0.4 });
    this.add.emit(pos, big ? 40 : 22, { speed: r * 4, up: 4, life: 0.9, color: 0xffd38a, size: 0.05, gravity: 12, drag: 0.6 });
    this.smoke.emit(pos, big ? 26 : 14, { speed: r * 0.9, up: 1.6, life: 2.2, color: 0x2b2622, color2: 0x4a423a, size: 0.8, size1: r * 1.1, drag: 1.2, alpha: 0.55, jitter: r * 0.4 });
    // ground shockwave ring
    const ring = new THREE.Mesh(this.ringGeo, new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
    ring.position.set(e.x, 0.05, e.z);
    ring.scale.setScalar(0.2);
    this.scene.add(ring);
    this.rings.push({ obj: ring, life: 0.45, max: 0.45, r });
    this.light(pos.clone().setY(1.4), fire, big ? 60 : 35, 0.35);
    this.scorch(e.x, e.z, r * 0.9);
    if (ctx.shake) {
      const d = ctx.posOf ? ctx.posOf(ctx.me).distanceTo(pos) : 10;
      ctx.shake(Math.max(0, (big ? 0.9 : 0.55) * (1 - d / 22)));
    }
  }

  scorch(x, z, size) {
    let s;
    if (this.scorches.length >= 24) s = this.scorches.shift();
    else {
      s = { obj: new THREE.Mesh(this.scorchGeo, new THREE.MeshBasicMaterial({ map: scorchTexture(), transparent: true, depthWrite: false, opacity: 0.9, polygonOffset: true, polygonOffsetFactor: -2 })) };
      s.obj.renderOrder = 1;
      this.scene.add(s.obj);
    }
    s.obj.position.set(x, 0.03, z);
    s.obj.rotation.y = Math.random() * 6;
    s.obj.scale.setScalar(size * 2);
    s.life = 12;
    s.obj.material.opacity = 0.9;
    this.scorches.push(s);
  }

  hit(e, ctx) {
    const rig = ctx.rigs[e.i];
    if (rig) rig.hitFlash(Math.min(1, 0.4 + (e.dmg || 0) / 60));
    const pos = ctx.posOf ? ctx.posOf(e.i).clone().setY(0.9) : new THREE.Vector3(e.x, 0.9, e.z);
    const col = weaponColor(e.w);
    this.add.emit(pos, 10, { speed: 5, life: 0.4, color: 0xffffff, color2: col, size: 0.06, gravity: 8, up: 2, jitter: 0.5 });
    if (ctx.shielded && ctx.shielded(e.i)) this.shieldFlash(e.i, ctx);
  }

  shieldFlash(i, ctx) {
    const a = this.aura(i, "shieldHit", () => {
      const m = new THREE.Mesh(this.sphereGeo, new THREE.MeshBasicMaterial({ color: 0x3ee8ff, transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
      m.scale.set(0.95, 1.1, 0.95);
      return m;
    });
    a.flash = 0.35;
    a.obj.visible = true;
    a.ctxPos = ctx.posOf;
  }

  instant(e, ctx) {
    const color = weaponColor(e.w);
    const rig = ctx.rigs[e.i];
    const start = rig ? rig.muzzleWorld(e.slot, new THREE.Vector3()) : new THREE.Vector3(e.x0, SHOT_Y, e.z0);
    const end = new THREE.Vector3(e.x1, e.hit ? 0.9 : start.y * 0.9, e.z1);
    if (e.k === "cone") {
      const dir = tmp.copy(end).sub(start);
      const L = dir.length();
      dir.normalize();
      this.add.emit(start, 9, { speed: L * 2.4, dir, spread: 0.28, life: 0.42, color: 0xff7b1c, color2: 0xffd36b, size: 0.12, size1: 0.55, drag: 1.2, up: 0.6 });
      this.smoke.emit(tmp2.copy(start).addScaledVector(dir, L * 0.7), 1, { speed: 1, up: 1.2, life: 1.2, color: 0x2a2622, size: 0.4, size1: 1.4, alpha: 0.35 });
      if (rig) rig.fired(e.slot);
      return;
    }
    if (rig) rig.fired(e.slot);
    if (e.k === "arc") {
      this.lightning(start, end, color);
      if (e.hit) this.add.emit(end, 8, { speed: 4, life: 0.25, color, size: 0.06 });
      return;
    }
    const thick = e.k === "rail" ? 0.07 : 0.035;
    const life = e.k === "rail" ? 0.45 : 0.11;
    this.beamLine(start, end, color, thick, life);
    if (e.k === "rail") {
      const n = Math.ceil(start.distanceTo(end) * 2);
      for (let k = 0; k < n; k++) {
        tmp.lerpVectors(start, end, k / n);
        this.add.emit(tmp, 1, { speed: 0.6, life: 0.8, color, size: 0.09, drag: 2 });
      }
      this.sprite(color, 1.2, 0.12, start);
    }
    this.add.emit(end, e.hit ? 6 : 3, { speed: 3, life: 0.25, color, color2: 0xffffff, size: 0.05 });
  }

  beamLine(a, b, color, thick, life) {
    const m = new THREE.Mesh(this.lineGeo, this.glowMat(color, 0.95).clone());
    const L = a.distanceTo(b);
    m.position.copy(a);
    m.lookAt(b);
    m.scale.set(thick, thick, L);
    this.scene.add(m);
    const core = new THREE.Mesh(this.lineGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false, toneMapped: false }));
    core.scale.set(0.4, 0.4, 1);
    m.add(core);
    this.lines.push({ obj: m, life, max: life, thick });
  }

  lightning(a, b, color) {
    const pts = [];
    const n = 10;
    const dir = tmp.copy(b).sub(a);
    const side = tmp2.crossVectors(dir, UP).normalize();
    for (let k = 0; k <= n; k++) {
      const p = new THREE.Vector3().lerpVectors(a, b, k / n);
      if (k > 0 && k < n) {
        p.addScaledVector(side, (Math.random() - 0.5) * 0.7);
        p.y += (Math.random() - 0.5) * 0.5;
      }
      pts.push(p);
    }
    const geo = new THREE.BufferGeometry().setFromPoints(pts);
    const line = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: color.clone().multiplyScalar(2.5), transparent: true, blending: THREE.AdditiveBlending, toneMapped: false }));
    this.scene.add(line);
    this.lines.push({ obj: line, life: 0.09, max: 0.09, geo: true });
    this.sprite(color, 0.5, 0.08, a);
  }

  mine(e) {
    const mesh = new THREE.Mesh(this.mineGeo, new THREE.MeshStandardMaterial({ color: 0x2a2e35, metalness: 0.7, roughness: 0.4 }));
    mesh.position.set(e.x, 0.05, e.z);
    const led = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: 0xff2a55, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
    led.scale.setScalar(0.35);
    led.position.y = 0.1;
    mesh.add(led);
    this.scene.add(mesh);
    this.mines.set(e.id, { mesh, led, t: 0 });
  }

  removeMine(id) {
    const m = this.mines.get(id);
    if (!m) return;
    this.scene.remove(m.mesh);
    m.mesh.material.dispose();
    m.led.material.dispose();
    this.mines.delete(id);
  }

  special(e, ctx) {
    const pos = ctx.posOf ? ctx.posOf(e.i).clone() : new THREE.Vector3();
    const id = e.id;
    if (id === "groundSlam") {
      this.explode({ x: pos.x, z: pos.z, r: 5.5, w: "slam" }, ctx);
    } else if (id === "phaseDash") {
      this.add.emit(pos.clone().setY(0.8), 30, { speed: 3, life: 0.5, color: 0x9f7bff, size: 0.12, jitter: 0.8 });
    } else {
      const color = { shieldPulse: 0x3ee8ff, bulwark: 0xffcf5a, overcharge: 0xff4d3d, afterburner: 0xff8a2a, repairNanites: 0x4dff9a, fortress: 0xffcf5a }[id] || 0xffffff;
      this.add.emit(pos.clone().setY(0.4), 40, { speed: 4, up: 3, life: 0.7, color, size: 0.1, jitter: 0.6 });
      const ring = new THREE.Mesh(this.ringGeo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
      ring.position.set(pos.x, 0.06, pos.z);
      this.scene.add(ring);
      this.rings.push({ obj: ring, life: 0.5, max: 0.5, r: 2.2 });
    }
  }

  ko(e, ctx) {
    const pos = ctx.posOf ? ctx.posOf(e.i).clone() : new THREE.Vector3();
    this.explode({ x: pos.x, z: pos.z, r: 4, w: "w_mortar" }, ctx);
    this.add.emit(pos.clone().setY(1), 60, { speed: 9, up: 6, life: 1.4, color: 0xffd38a, color2: 0xff6a00, size: 0.08, gravity: 14, drag: 0.4 });
    this.smoke.emit(pos.clone().setY(1), 30, { speed: 1.5, up: 2.5, life: 4, color: 0x151311, size: 1, size1: 3.2, alpha: 0.6, jitter: 1 });
  }

  aura(i, kind, make) {
    const key = i + ":" + kind;
    if (!this.auras.has(key)) {
      const obj = make();
      obj.visible = false;
      this.scene.add(obj);
      this.auras.set(key, { obj, i, kind, flash: 0 });
    }
    return this.auras.get(key);
  }

  // ------------------------------------------------------------------ per frame
  /**
   * now: match ms (for projectile flight). ctx: { posOf(i), status(i) -> flags, rigs }
   */
  update(dt, now, ctx) {
    // projectiles
    for (const [id, p] of this.proj) {
      const age = Math.max(0, (now - p.s) / 1000);
      const m = p.mesh;
      if (p.k === "lob") {
        const u = Math.min(1, (now - p.s) / Math.max(1, p.lt - p.s));
        const sx = p.x + p.ox * (1 - u), sz = p.z + p.oz * (1 - u);
        const x = sx + (p.lx - p.x) * u, z = sz + (p.lz - p.z) * u;
        const dist = Math.hypot(p.lx - p.x, p.lz - p.z);
        const y = p.y0 * (1 - u) + 4 * Math.max(1.5, dist * 0.22) * u * (1 - u);
        m.position.set(x, Math.max(0.1, y), z);
        if (Math.random() < 0.5) this.smoke.emit(m.position, 1, { speed: 0.2, life: 0.6, color: 0x77706a, size: 0.15, size1: 0.4, alpha: 0.35 });
        if (u >= 1 && now - p.lt > 400) this.removeProj(id);
        continue;
      }
      if (p.k === "homing") {
        const j = p.owner === 0 ? 1 : 0;
        if (ctx.posOf) {
          const tp = ctx.posOf(j);
          const pos = m.position;
          const want = Math.atan2(tp.x - pos.x, tp.z - pos.z);
          let d = want - p.h;
          while (d > Math.PI) d -= Math.PI * 2;
          while (d < -Math.PI) d += Math.PI * 2;
          const it = ITEMS[p.w];
          const maxT = (((it && it.turn) || 90) * Math.PI) / 180 * dt;
          p.h += Math.max(-maxT, Math.min(maxT, d));
        }
        const step = p.sp * dt;
        m.position.x += Math.sin(p.h) * step;
        m.position.z += Math.cos(p.h) * step;
        m.position.y += (0.95 - m.position.y) * Math.min(1, dt * 3);
        m.rotation.y = p.h;
        p.d += step;
        this.smoke.emit(m.position, 1, { speed: 0.3, life: 0.7, color: 0xb0aaa3, size: 0.12, size1: 0.45, alpha: 0.4 });
        this.add.emit(m.position, 1, { speed: 0.5, life: 0.12, color: 0xffb05a, size: 0.12 });
        if (p.d > p.rg + 2) this.removeProj(id);
        continue;
      }
      const d = p.sp * age;
      const f = Math.min(1, age * 8);
      m.position.set(p.x + Math.sin(p.h) * d + p.ox * (1 - f), p.y0 + (0.95 - p.y0) * Math.min(1, age * 2), p.z + Math.cos(p.h) * d + p.oz * (1 - f));
      if (p.k === "wave") m.scale.setScalar(1 + age * 1.2);
      if (d > p.rg + 1 || age > 6) this.removeProj(id);
    }
    // mines blink
    for (const m of this.mines.values()) {
      m.t += dt;
      m.led.material.opacity = 0.35 + 0.65 * (Math.sin(m.t * 8) > 0 ? 1 : 0);
    }
    // flashes
    this.flashes = this.flashes.filter((f) => {
      f.life -= dt;
      if (f.life <= 0) { this.scene.remove(f.obj); f.obj.material.dispose(); return false; }
      const k = f.life / f.max;
      f.obj.material.opacity = k;
      f.obj.scale.setScalar(f.size * (1 + (1 - k) * f.grow));
      return true;
    });
    this.lines = this.lines.filter((l) => {
      l.life -= dt;
      if (l.life <= 0) {
        this.scene.remove(l.obj);
        if (l.geo) { l.obj.geometry.dispose(); l.obj.material.dispose(); }
        else { l.obj.material.dispose(); l.obj.children.forEach((c) => c.material.dispose()); }
        return false;
      }
      const k = l.life / l.max;
      l.obj.material.opacity = k;
      if (l.thick) { l.obj.scale.x = l.thick * (0.4 + k * 0.6); l.obj.scale.y = l.thick * (0.4 + k * 0.6); }
      return true;
    });
    this.rings = this.rings.filter((r) => {
      r.life -= dt;
      if (r.life <= 0) { this.scene.remove(r.obj); r.obj.material.dispose(); return false; }
      const k = 1 - r.life / r.max;
      r.obj.scale.setScalar(0.2 + k * r.r);
      r.obj.material.opacity = (1 - k) * 0.8;
      return true;
    });
    for (const s of this.scorches) {
      s.life -= dt;
      if (s.life < 3) s.obj.material.opacity = Math.max(0, s.life / 3) * 0.9;
    }
    for (const l of this.lights) {
      if (l.userData.t > 0) {
        l.userData.t -= dt;
        l.intensity = Math.max(0, l.userData.i * (l.userData.t / l.userData.max));
      } else l.intensity = 0;
    }
    // status auras
    if (ctx.status && ctx.posOf) {
      for (let i = 0; i < 2; i++) this.statusAura(i, ctx, dt);
    }
    for (const a of this.auras.values()) {
      if (a.kind === "shieldHit") {
        a.flash -= dt;
        if (a.flash <= 0) a.obj.visible = false;
        else {
          a.obj.visible = true;
          a.obj.material.opacity = a.flash;
          if (ctx.posOf) a.obj.position.copy(ctx.posOf(a.i)).setY(0.85);
        }
      }
    }
    this.add.update(dt);
    this.smoke.update(dt);
  }

  statusAura(i, ctx, dt) {
    const st = ctx.status(i);
    if (!st) return;
    const pos = tmp.copy(ctx.posOf(i));
    const r = Math.random;
    if (st.burn && r() < dt * 30) this.add.emit(pos.clone().setY(0.6 + r() * 0.8), 1, { speed: 0.6, up: 1.8, life: 0.5, color: 0xff6a1a, color2: 0xffd36b, size: 0.25, size1: 0.05, jitter: 0.6 });
    if (st.burn && r() < dt * 6) this.smoke.emit(pos.clone().setY(1.2), 1, { speed: 0.3, up: 1, life: 1.4, color: 0x221d1a, size: 0.3, size1: 1, alpha: 0.4 });
    if (st.slow && r() < dt * 14) this.add.emit(pos.clone().setY(0.3 + r() * 1.2), 1, { speed: 0.3, life: 0.8, color: 0xbff0ff, size: 0.07, jitter: 0.9, gravity: 1 });
    if ((st.stun || st.emp) && r() < dt * 20) this.add.emit(pos.clone().setY(0.5 + r()), 2, { speed: 3, life: 0.15, color: st.emp ? 0x4de1ff : 0xffe066, size: 0.05, jitter: 0.9 });
    if (st.repair && r() < dt * 16) this.add.emit(pos.clone().setY(0.2), 1, { speed: 0.2, up: 1.6, life: 1, color: 0x4dff9a, size: 0.08, jitter: 1 });
    if (st.over && r() < dt * 14) this.add.emit(pos.clone().setY(1), 1, { speed: 1, life: 0.4, color: 0xff4d3d, size: 0.1, jitter: 0.8 });
    if (st.after && r() < dt * 40) this.add.emit(pos.clone().setY(0.3), 1, { speed: 1, up: 0.3, life: 0.35, color: 0xff8a2a, color2: 0xffe08a, size: 0.2, size1: 0.02, jitter: 0.3 });
    // shield bubble while a shield pulse / fortress is up
    const bub = this.aura(i, "bubble", () => new THREE.Mesh(this.sphereGeo, new THREE.MeshBasicMaterial({ color: 0x3ee8ff, transparent: true, opacity: 0.18, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false })));
    bub.obj.visible = !!st.shield;
    if (st.shield) {
      bub.obj.position.copy(pos).setY(0.85);
      const h = ctx.rigs[i] ? ctx.rigs[i].height : 1.5;
      bub.obj.scale.set(1.0, h * 0.62, 1.0);
      bub.obj.material.opacity = 0.14 + 0.06 * Math.sin(performance.now() / 120);
      bub.obj.material.color.set(st.bulwark ? 0xffcf5a : 0x3ee8ff);
    }
    const bw = this.aura(i, "bulwark", () => new THREE.Mesh(this.ringGeo, new THREE.MeshBasicMaterial({ color: 0xffcf5a, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })));
    bw.obj.visible = !!st.bulwark;
    if (st.bulwark) {
      bw.obj.position.copy(pos).setY(0.05);
      bw.obj.scale.setScalar(1.1 + 0.05 * Math.sin(performance.now() / 90));
    }
    if (ctx.rigs[i]) ctx.rigs[i].root.visible = !(st.invuln && Math.floor(performance.now() / 50) % 2 === 0);
  }

  clear() {
    for (const id of [...this.proj.keys()]) this.removeProj(id);
    for (const id of [...this.mines.keys()]) this.removeMine(id);
  }

  dispose() {
    this.clear();
    this.add.dispose();
    this.smoke.dispose();
    for (const f of this.flashes) { this.scene.remove(f.obj); f.obj.material.dispose(); }
    for (const l of this.lines) this.scene.remove(l.obj);
    for (const r of this.rings) this.scene.remove(r.obj);
    for (const s of this.scorches) { this.scene.remove(s.obj); s.obj.material.dispose(); }
    for (const a of this.auras.values()) { this.scene.remove(a.obj); a.obj.material.dispose(); }
    for (const l of this.lights) this.scene.remove(l);
    for (const m of this.matCache.values()) m.dispose();
    for (const g of [this.boltGeo, this.shellGeo, this.rocketGeo, this.waveGeo, this.mineGeo, this.lineGeo, this.ringGeo, this.sphereGeo, this.scorchGeo]) g.dispose();
  }
}
