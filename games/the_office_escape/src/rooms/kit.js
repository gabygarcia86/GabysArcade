/* Reusable machinery for rooms: loose objects with simple physics, and pictures of the player. */
import * as THREE from "three";
import { resolve } from "../world/collision.js";
import { dressGeometry } from "../world/geometry.js";
import { skinned } from "../core/assets.js";
import { PLAYER_LOOK } from "../actors/actor.js";
import { clamp, rand } from "../core/util.js";

/** Let each copy of a plain shape have its own color (see r.swarm). */
export function tint(geo) { geo.attributes.aSlot.array.fill(255); return geo; }
export const ball = (r, surface = "gloss") => tint(dressGeometry(new THREE.IcosahedronGeometry(r, 2), "#ffffff", surface));
/** How many of something this device can handle. */
export const crowd = (r, n) => Math.max(3, Math.round(n * r.quality.crowd));

/**
 * Round loose things that fall, bounce, roll, bump into each other and get kicked.
 *   swarm    from r.swarm      radius   size for collisions
 *   gravity, bounce, drag      kick     how hard the player's feet push
 *   lift     how far the model's origin is below its middle
 *   onKick(i, b), onLand(i, b)
 */
export class Loose {
  constructor(r, swarm, o = {}) {
    this.r = r; this.swarm = swarm;
    this.o = { radius: 0.15, gravity: 9, bounce: 0.45, drag: 0.6, roll: true, kick: 1.1, lift: 0, mates: true, ...o };
    this.list = Array.from({ length: swarm.count }, (_, i) => ({ i, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, rx: 0, ry: rand(0, 6.28), rz: 0, s: 1, on: true, land: 0 }));
    this.grid = new Map();
    r.tick((dt) => this.step(Math.min(dt, 0.033)));
  }
  put(i, x, y, z, s = 1) { const b = this.list[i]; b.x = x; b.y = y; b.z = z; b.s = s; b.vx = b.vy = b.vz = 0; b.on = true; return b; }
  scatter(y0 = 0, y1 = 0.5, s0 = 1, s1 = s0) { for (const b of this.list) { const p = this.r.freePoint(0.25); this.put(b.i, p.x, rand(y0, y1) + this.o.radius, p.z, rand(s0, s1)); } return this; }
  step(dt) {
    const { r, o } = this, R = o.radius, p = r.p, cell = R * 2.4;
    const bodies = r.colliders;
    if (o.mates) {
      this.grid.clear();
      for (const b of this.list) if (b.on) { const k = Math.floor(b.x / cell) * 4096 + Math.floor(b.z / cell); let c = this.grid.get(k); if (!c) this.grid.set(k, (c = [])); c.push(b); }
    }
    for (const b of this.list) {
      if (!b.on) { this.swarm.hide(b.i); continue; }
      const rad = R * b.s, speed = Math.abs(b.vx) + Math.abs(b.vy) + Math.abs(b.vz);
      // the player's legs
      if (r.here) {
        const dx = b.x - p.x, dz = b.z - p.z, d = Math.hypot(dx, dz), reach = rad + 0.3;
        if (d < reach && b.y - rad < p.y + 1.6 && b.y + rad > p.y) {
          const v = r.game.player.vel, n = d || 1, k = (reach - d) * 9 + Math.hypot(v.x, v.z) * 0.55;
          b.vx += (dx / n) * k * o.kick * 0.5; b.vz += (dz / n) * k * o.kick * 0.5; b.vy += k * 0.22 * o.kick;
          b.x += (dx / n) * (reach - d) * 0.5; b.z += (dz / n) * (reach - d) * 0.5;
          b.land = 0;
          if (k > 1.2) o.onKick?.(b.i, b);
        }
      }
      if (o.mates && (speed > 0.03 || b.land < 20)) {
        const cx = Math.floor(b.x / cell), cz = Math.floor(b.z / cell);
        for (let a = cx - 1; a <= cx + 1; a++) for (let c = cz - 1; c <= cz + 1; c++) for (const q of this.grid.get(a * 4096 + c) || []) {
          if (q === b) continue;
          const dx = b.x - q.x, dy = b.y - q.y, dz = b.z - q.z, min = rad + R * q.s, d2 = dx * dx + dy * dy + dz * dz;
          if (d2 >= min * min || d2 < 1e-8) continue;
          const d = Math.sqrt(d2), m = ((min - d) / d) * 0.5;
          b.x += dx * m; b.y += dy * m; b.z += dz * m; q.x -= dx * m; q.y -= dy * m; q.z -= dz * m;
          const rel = ((b.vx - q.vx) * dx + (b.vy - q.vy) * dy + (b.vz - q.vz) * dz) / d2;
          if (rel < 0) { const j = rel * 0.55; b.vx -= dx * j; b.vy -= dy * j; b.vz -= dz * j; q.vx += dx * j; q.vy += dy * j; q.vz += dz * j; if (rel < -2) q.land = 0; }
        }
      }
      if (speed < 0.06 && b.land > 25 && !o.restless) { this.write(b); continue; } // asleep
      b.vy -= o.gravity * dt;
      const k = Math.exp(-o.drag * dt);
      b.vx *= k; b.vz *= k; if (o.float) b.vy *= k;
      o.force?.(b, dt);
      const mx = b.vx * dt, mz = b.vz * dt;
      b.x += mx; b.y += b.vy * dt; b.z += mz;
      const x = b.x, z = b.z;
      if (b.y < 2.4) {
        resolve(bodies, b, rad, Math.max(0.01, b.y - rad * 0.4), b.y + rad * 0.6, 0);
        if (b.x !== x) b.vx = Math.sign(b.x - x) * Math.abs(b.vx) * o.bounce;
        if (b.z !== z) b.vz = Math.sign(b.z - z) * Math.abs(b.vz) * o.bounce;
      }
      b.x = clamp(b.x, -r.hw + rad, r.hw - rad); b.z = clamp(b.z, -r.hd + rad, r.hd - rad);
      if (b.y < rad) {
        b.y = rad;
        if (b.vy < -1) o.onLand?.(b.i, b);
        b.vy = b.vy < -0.5 ? -b.vy * o.bounce : 0;
        const f = Math.exp(-(o.friction ?? 1.8) * dt); b.vx *= f; b.vz *= f; b.land++;
      } else if (b.y > r.H - rad) { b.y = r.H - rad; b.vy = -Math.abs(b.vy) * 0.3; }
      if (o.roll) { b.rx += mz / rad; b.rz -= mx / rad; } else b.ry += (mx + mz) * 1.5;
      this.write(b);
    }
  }
  write(b) { const l = this.o.lift * b.s; this.swarm.set(b.i, b.x, b.y - l, b.z, this.o.roll ? b.rx : b.tilt || 0, b.ry, this.o.roll ? b.rz : b.tiltZ || 0, b.s); }
}

/** A picture of the player's character, taken in a little photo studio. Returns a texture. */
export function selfie(r, { yaw = 0, w = 256, h = 320, full = true, pose, bg = null, height = 1.0, zoom = 1, look = PLAYER_LOOK } = {}) {
  const { renderer, envMap } = r.game.gfx;
  const scene = new THREE.Scene();
  if (bg) scene.background = new THREE.Color(bg);
  scene.environment = envMap; scene.environmentIntensity = 0.8;
  const sun = new THREE.DirectionalLight("#ffffff", 1.6); sun.position.set(1.5, 3, 3); scene.add(sun);
  const obj = skinned("employee", { colors: look.colors, hide: look.hide });
  obj.rotation.y = yaw;
  const p = obj.userData.parts;
  if (p.LidL) { p.LidL.scale.setScalar(0.001); p.LidR.scale.setScalar(0.001); }
  p.ArmL.rotation.z = 0.12; p.ArmR.rotation.z = -0.12;
  pose?.(p);
  scene.add(obj);
  const cam = new THREE.PerspectiveCamera(24, w / h, 0.1, 20);
  const dist = full ? 4.9 / zoom : 2.1 / zoom, y = full ? 0.92 : 1.45;
  cam.position.set(0, y * height + 0.1, dist); cam.lookAt(0, y * height, 0);
  const rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  const old = renderer.getRenderTarget(), alpha = renderer.getClearAlpha(), shadow = renderer.shadowMap.needsUpdate;
  renderer.shadowMap.needsUpdate = false;
  renderer.setClearAlpha(0); renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, cam);
  renderer.setRenderTarget(old); renderer.setClearAlpha(alpha);
  renderer.shadowMap.needsUpdate = shadow;
  obj.traverse((o) => { if (o.isSkinnedMesh) o.skeleton.dispose(); });
  sun.dispose();
  r.own(rt);
  return rt.texture;
}

/** Play something once over `secs`. fn gets 0 to 1. */
export function over(r, secs, fn, end) {
  let t = 0;
  const f = (dt) => { t = Math.min(1, t + dt / secs); fn(t); if (t >= 1) { r.untick(f); end?.(); } };
  r.tick(f);
}
