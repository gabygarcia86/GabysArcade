/*
 * The ice mallet from ice.glb. A small pool so quick taps can overlap.
 * Each strike: pop in, wind up, swing down onto the block (impact callback), bounce, vanish.
 */
import * as THREE from "three";
import { forEachMesh } from "../core/assets.js";

const REACH = 0.86; // grip to head centre
const IMPACT = 0.22;
const TOTAL = 0.5;
const SCALE = 1.15;

export class Hammers {
  constructor(parent, mallet) {
    this.items = [];
    for (let i = 0; i < 4; i++) {
      const holder = new THREE.Group();
      const m = mallet.clone(true);
      m.rotation.y = Math.PI / 2; // barrel across, so the face lands flat at the bottom of the swing
      forEachMesh(m, (o) => (o.castShadow = true));
      holder.add(m);
      holder.visible = false;
      parent.add(holder);
      this.items.push({ holder, t: 0, active: false, cell: null, impact: null, hit: false, speed: 1, side: 1 });
    }
  }

  get busy() {
    return this.items.some((i) => i.active);
  }

  strike(cell, onImpact, { speed = 1 } = {}) {
    const it = this.items.find((i) => !i.active) || this.items[0];
    it.active = true;
    it.t = 0;
    it.cell = cell;
    it.impact = onImpact;
    it.hit = false;
    it.speed = speed;
    // swing from whichever side is closer to the middle of the floe, so it stays on screen
    it.side = cell.x > 0.4 ? -1 : 1;
    it.holder.visible = true;
    return it;
  }

  update(dt) {
    for (const it of this.items) {
      if (!it.active) continue;
      it.t += dt * it.speed;
      const t = it.t;
      const c = it.cell;
      const h = it.holder;
      h.position.set(c.x + it.side * REACH * SCALE, 0.22 + c.drop, c.z);
      let angle;
      let scale = 1;
      if (t < 0.12) {
        const k = t / 0.12;
        scale = k < 0.5 ? k * 2 : 1;
        angle = -0.65 * easeOut(k);
      } else if (t < IMPACT) {
        const k = (t - 0.12) / (IMPACT - 0.12);
        angle = -0.65 + (Math.PI / 2 + 0.65) * k * k * k;
      } else if (t < 0.34) {
        const k = (t - IMPACT) / 0.12;
        angle = Math.PI / 2 - 0.42 * Math.sin(k * Math.PI);
      } else {
        const k = Math.min(1, (t - 0.34) / (TOTAL - 0.34));
        angle = Math.PI / 2 - 0.2 * k;
        scale = 1 - k;
      }
      if (!it.hit && t >= IMPACT) {
        it.hit = true;
        it.impact?.(c);
      }
      h.rotation.set(0, 0, angle * it.side);
      h.scale.setScalar(Math.max(0.001, scale) * SCALE);
      if (t >= TOTAL) {
        it.active = false;
        h.visible = false;
      }
    }
  }

  clear() {
    for (const it of this.items) {
      it.active = false;
      it.holder.visible = false;
    }
  }
}

function easeOut(k) {
  return 1 - (1 - k) * (1 - k);
}
