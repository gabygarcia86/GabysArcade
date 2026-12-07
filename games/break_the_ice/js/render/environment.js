/*
 * The scenery from environment.glb. Floes and chunks bob on the waves and drift a
 * little; icebergs rock very slowly.
 */
import { waveHeight } from "./water.js";

export class Environment {
  constructor(scene, gltf) {
    this.root = gltf.scene;
    this.floaters = [];
    this.root.traverse((o) => {
      if (o.isMesh) {
        o.receiveShadow = false;
        o.castShadow = false;
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        mats.forEach((m) => {
          if (m) m.envMapIntensity = 0.7;
        });
      }
    });
    for (const o of this.root.children) {
      const kind = o.name.startsWith("FLOE_") || o.name.startsWith("CHUNK_") ? "floe" : o.name.startsWith("BERG_") ? "berg" : null;
      if (!kind) continue;
      this.floaters.push({
        o,
        kind,
        base: o.position.clone(),
        yaw: o.rotation.y,
        phase: Math.random() * 10,
      });
    }
    scene.add(this.root);
  }

  update(time, amp = 1) {
    for (const f of this.floaters) {
      const { o, base } = f;
      if (f.kind === "floe") {
        const x = base.x + Math.sin(time * 0.05 + f.phase) * 0.6;
        const z = base.z + Math.cos(time * 0.04 + f.phase) * 0.6;
        o.position.set(x, base.y + waveHeight(x, z, time, amp) * 0.9 - 0.02, z);
        o.rotation.x = Math.sin(time * 0.9 + f.phase) * 0.035 * amp;
        o.rotation.z = Math.cos(time * 0.7 + f.phase) * 0.035 * amp;
        o.rotation.y = f.yaw + time * 0.01;
      } else {
        o.position.y = base.y + Math.sin(time * 0.3 + f.phase) * 0.12;
        o.rotation.z = Math.sin(time * 0.2 + f.phase) * 0.008;
      }
    }
  }
}
