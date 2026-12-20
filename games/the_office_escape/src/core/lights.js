/*
 * A fixed number of real lights that follow the player from lamp to lamp. The count never
 * changes while playing, so shaders never have to be rebuilt.
 */
import * as THREE from "three";

export class LightPool {
  constructor(scene, count) {
    this.lights = Array.from({ length: count }, () => {
      const l = new THREE.PointLight("#ffffff", 0, 10, 1.7);
      scene.add(l);
      return { l, lamp: null, room: null, fade: 0 };
    });
    this.wait = 0;
  }
  update(dt, rooms, player) {
    this.wait -= dt;
    if (this.wait <= 0) { this.wait = 0.15; this.choose(rooms, player); }
    for (const s of this.lights) {
      const on = s.lamp && s.want && s.room.awake;
      s.fade += ((on ? 1 : 0) - s.fade) * Math.min(1, dt * 9);
      if (!on && s.fade < 0.04) { s.lamp = null; s.fade = 0; if (s.next) { s.lamp = s.next.lamp; s.room = s.next.room; s.next = null; s.want = true; } }
      if (!s.lamp) { s.l.intensity = 0; continue; }
      const { lamp, room } = s;
      room.toWorld(lamp.x, lamp.y, lamp.z, s.l.position);
      s.l.color.set(lamp.color);
      s.l.distance = lamp.reach * 1.15;
      s.l.intensity = lamp.power * 3.4 * lamp.on * s.fade * room.level;
    }
  }
  choose(rooms, player) {
    const all = [];
    for (const room of rooms) for (const lamp of room.lamps) {
      if (!lamp.live || lamp.on <= 0.01) continue;
      const w = room.toWorld(lamp.x, lamp.y, lamp.z);
      const dx = w.x - player.pos.x, dz = w.z - player.pos.z;
      // lamps in front of the player matter more
      const d = Math.hypot(dx, dz), ahead = (dx * player.dir.x + dz * player.dir.z) / (d || 1);
      all.push({ lamp, room, score: (lamp.power + (lamp.boost || 0)) / (1 + (d * (1.25 - 0.35 * ahead)) ** 2 * 0.12) });
    }
    const best = all.sort((a, b) => b.score - a.score).slice(0, this.lights.length);
    for (const s of this.lights) { s.want = !!s.lamp && best.some((b) => b.lamp === s.lamp); s.next = null; }
    const missing = best.filter((b) => !this.lights.some((s) => s.want && s.lamp === b.lamp));
    for (const s of this.lights) if (!s.want && missing.length) { const m = missing.shift(); if (!s.lamp) { s.lamp = m.lamp; s.room = m.room; s.want = true; s.fade = 0; } else s.next = m; }
  }
  reset() { for (const s of this.lights) { s.lamp = s.next = null; s.fade = 0; s.l.intensity = 0; } this.wait = 0; }
  dispose(scene) { for (const s of this.lights) { scene.remove(s.l); s.l.dispose(); } }
}
