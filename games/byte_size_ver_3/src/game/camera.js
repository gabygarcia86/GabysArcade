/* The camera behind Byte: turns with the mouse or a finger, never goes through walls and shakes on impact. */
import { T, gfx } from "../core/gfx.js";
import { settings } from "../core/storage.js";
import { input } from "../core/input.js";
import { clamp } from "./world.js";
export const cam = { yaw: 0, pitch: 0.3, dist: 6.6, want: 6.6, now: 6.6, x: 0, y: 0, z: 0, shake: 0, idle: 0, fov: 58, kick: 0, free: false, look: new T.Vector3() };
const p = new T.Vector3();
export function resetCam(b, yaw) { cam.yaw = yaw; cam.pitch = 0.3; cam.x = b.x; cam.y = b.y + 1.25; cam.z = b.z; cam.now = cam.dist; cam.shake = 0; cam.free = false; }
export const shake = (n) => { if (settings.shake) cam.shake = Math.min(1, Math.max(cam.shake, n)); };
export function updateCam(dt, w, b, o = {}) {
  if (cam.free) return; const lx = input.lookX, ly = input.lookY * (settings.invertY ? -1 : 1); input.lookX = input.lookY = 0; cam.yaw -= lx; cam.pitch = clamp(cam.pitch + ly, -0.5, 1.25);
  if (Math.abs(lx) + Math.abs(ly) > 0.0005) cam.idle = 0; else cam.idle += dt;
  // On touch and gamepads the camera drifts behind Byte while running, so one thumb is enough
  const v = Math.hypot(b.vx, b.vz); if (input.last !== "keys" && cam.idle > 0.7 && v > 3) { let d = Math.atan2(b.vx, b.vz) - cam.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); if (Math.abs(d) < 2.5) cam.yaw += d * Math.min(1, dt * 1.1); }
  const k = 1 - Math.exp(-dt * 16), ground = b.ground || b.vy < -9; cam.x += (b.x - cam.x) * k; cam.z += (b.z - cam.z) * k; const ty = b.y + 1.25, dy = ty - cam.y; cam.y += dy * (1 - Math.exp(-dt * (ground || Math.abs(dy) > 1.7 ? 9 : 3.2)));
  const cp = Math.cos(cam.pitch), dx = -Math.sin(cam.yaw) * cp, dz = -Math.cos(cam.yaw) * cp, ey = Math.sin(cam.pitch), want = o.dist || cam.dist; let far = want;
  for (const [ox, oy] of [[0, 0], [0.24, 0], [-0.24, 0], [0, 0.2]]) far = Math.min(far, w.ray(cam.x + Math.cos(cam.yaw) * ox, cam.y + oy + 0.42, cam.z - Math.sin(cam.yaw) * ox, dx, ey, dz, want + 0.35) - 0.35); far = clamp(far, 0.7, want); cam.now += (far - cam.now) * (far < cam.now ? 1 - Math.exp(-dt * 26) : 1 - Math.exp(-dt * 4)); if (far < cam.now - 1.5) cam.now = far + 1.5;
  cam.shake = Math.max(0, cam.shake - dt * 1.7); const s = cam.shake ** 2 * 0.42, t = gfx.time * 34, c = gfx.camera; c.position.set(cam.x + dx * cam.now + Math.sin(t * 1.1) * s, cam.y + 0.42 + ey * cam.now + Math.sin(t * 1.7 + 2) * s, cam.z + dz * cam.now + Math.cos(t * 1.3) * s);
  p.set(cam.x - dx * 4, cam.y + 0.42 - ey * 4, cam.z - dz * 4); c.lookAt(p); c.rotation.z += Math.sin(t) * s * 0.06; cam.look.copy(p);
  cam.kick *= Math.exp(-dt * 9); const run = clamp((Math.hypot(b.vx + b.cx, b.vz + b.cz) - 7) / 12, 0, 1); cam.fov += (58 + run * 12 - cam.fov) * Math.min(1, dt * 4); gfx.fov = cam.fov - cam.kick; if (gfx.w < gfx.h) gfx.fov += 14;
  cam.near = cam.now < 1.5;
}
