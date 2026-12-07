/*
 * Score power-ups that appear on top of ice blocks. Pebble collects one by walking or
 * sliding over it. They live in the floe's frame (Platform.group), so they tilt along.
 * A power-up whose block breaks falls into the sea, and each one melts away if it
 * isn't collected in time.
 *
 * Models come from extras.glb (PU_*).
 */
import * as THREE from "three";
import { template, forEachMesh } from "../core/assets.js";

export const PICKUPS = {
  fish: {
    id: "fish",
    name: "Golden Fish",
    model: "PU_Fish",
    weight: 48,
    points: 250,
    color: "#ffc53a",
    text: "+250 points.",
  },
  gem: {
    id: "gem",
    name: "Ice Diamond",
    model: "PU_Gem",
    weight: 13,
    points: 750,
    color: "#8af0ff",
    text: "+750 points. Rare, so grab it!",
  },
  star: {
    id: "star",
    name: "Combo Star",
    model: "PU_Star",
    weight: 21,
    combo: 2,
    color: "#ffe14a",
    text: "Adds 2 to your combo and refills the combo timer.",
  },
  double: {
    id: "double",
    name: "Double Points",
    model: "PU_Double",
    weight: 18,
    duration: 10,
    color: "#ff9a3a",
    text: "Everything scores double for 10 seconds.",
  },
};
export const PICKUP_ORDER = ["fish", "gem", "star", "double"];

export const LIFETIME = 10; // seconds before an uncollected power-up melts
const HOVER = 0.16;
const COLLECT_RADIUS = 0.5;

function glowTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d");
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 31);
  grd.addColorStop(0, "rgba(255,255,255,0.95)");
  grd.addColorStop(0.35, "rgba(255,255,255,0.45)");
  grd.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export class Pickups {
  constructor(parent, gltf) {
    this.parent = parent;
    this.templates = {};
    for (const id of PICKUP_ORDER) {
      const t = template(gltf.scene, PICKUPS[id].model);
      forEachMesh(t, (m) => {
        m.castShadow = true;
        if (m.material) m.material.envMapIntensity = 1.6;
      });
      this.templates[id] = t;
    }
    this.glowMap = glowTexture();
    this.glowGeo = new THREE.PlaneGeometry(0.95, 0.95).rotateX(-Math.PI / 2);
    this.items = [];
    this.onLost = null; // (item) a power-up fell into the sea or melted
  }

  get alive() {
    return this.items.filter((i) => i.state === "alive");
  }

  // Weighted random type.
  pickType(rng = Math.random) {
    const total = PICKUP_ORDER.reduce((s, id) => s + PICKUPS[id].weight, 0);
    let r = rng() * total;
    for (const id of PICKUP_ORDER) {
      r -= PICKUPS[id].weight;
      if (r <= 0) return id;
    }
    return "fish";
  }

  spawn(cell, type) {
    const holder = new THREE.Group();
    const mesh = this.templates[type].clone(true);
    forEachMesh(mesh, (m) => (m.material = m.material.clone())); // own copy, so it can fade alone
    holder.add(mesh);
    const glow = new THREE.Mesh(
      this.glowGeo,
      new THREE.MeshBasicMaterial({
        map: this.glowMap,
        color: PICKUPS[type].color,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        opacity: 0,
      }),
    );
    glow.renderOrder = 3;
    holder.position.set(cell.x, 0, cell.z);
    holder.scale.setScalar(0.001);
    this.parent.add(holder, glow);
    glow.position.set(cell.x, 0.015, cell.z);
    const item = { type, def: PICKUPS[type], cell, holder, mesh, glow, t: 0, life: LIFETIME, state: "alive", vy: 0, spin: Math.random() * 6 };
    this.items.push(item);
    return item;
  }

  // The live power-up within reach of a point in floe space, if any.
  near(x, z, radius = COLLECT_RADIUS) {
    let best = null;
    let bd = radius * radius;
    for (const it of this.items) {
      if (it.state !== "alive" || it.t < 0.25) continue;
      const d = (it.holder.position.x - x) ** 2 + (it.holder.position.z - z) ** 2;
      if (d < bd) {
        bd = d;
        best = it;
      }
    }
    return best;
  }

  collect(item) {
    item.state = "collected";
    item.t = 0;
  }

  worldPosition(item, out = new THREE.Vector3()) {
    out.copy(item.holder.position);
    out.y += 0.3;
    return this.parent.localToWorld(out);
  }

  update(dt, time, waterLocalY) {
    for (let i = this.items.length - 1; i >= 0; i--) {
      const it = this.items[i];
      it.t += dt;
      const h = it.holder;
      const c = it.cell;
      if (it.state === "alive") {
        // the block went: the power-up drops into the sea
        if (c.state !== "solid") {
          it.state = "falling";
          it.vy = 0.5;
          it.glow.visible = false;
          continue;
        }
        it.life -= dt;
        if (it.life <= 0) {
          it.state = "melting";
          it.t = 0;
          this.onLost?.(it);
          continue;
        }
        const pop = Math.min(1, it.t / 0.35);
        const s = pop < 1 ? 1.25 * Math.sin((pop * Math.PI) / 2) - 0.25 * pop : 1;
        h.scale.setScalar(Math.max(0.001, s));
        h.position.set(c.x, c.drop + HOVER + Math.sin(time * 3 + it.spin) * 0.05, c.z);
        it.mesh.rotation.y = time * 2.2 + it.spin;
        // blink for the last couple of seconds
        h.visible = it.life > 2.5 || Math.sin(time * (it.life > 1.2 ? 16 : 28)) > -0.2;
        it.glow.position.set(c.x, c.drop + 0.015, c.z);
        it.glow.material.opacity = Math.min(1, it.t * 3) * (0.55 + 0.25 * Math.sin(time * 5 + it.spin));
        it.glow.scale.setScalar(1 + 0.08 * Math.sin(time * 5 + it.spin));
      } else if (it.state === "collected") {
        const k = Math.min(1, it.t / 0.35);
        h.position.y += dt * 2.2;
        h.scale.setScalar(1 + k * 0.6);
        it.mesh.rotation.y += dt * 18;
        it.glow.material.opacity = (1 - k) * 0.9;
        it.glow.scale.setScalar(1 + k * 1.5);
        forEachMesh(it.mesh, (m) => {
          m.material.transparent = true;
          m.material.opacity = 1 - k;
        });
        if (k >= 1) this.remove(i);
      } else if (it.state === "melting") {
        const k = Math.min(1, it.t / 0.5);
        h.scale.setScalar(Math.max(0.001, 1 - k));
        it.glow.material.opacity = (1 - k) * 0.5;
        if (k >= 1) this.remove(i);
      } else if (it.state === "falling") {
        it.vy -= 9.8 * dt;
        h.position.y += it.vy * dt;
        it.mesh.rotation.x += dt * 4;
        if (h.position.y < waterLocalY - 0.6) {
          if (!it.lostReported) {
            it.lostReported = true;
            this.onLost?.(it);
          }
          this.remove(i);
        }
      }
    }
  }

  remove(i) {
    const it = this.items[i];
    this.parent.remove(it.holder, it.glow);
    it.glow.material.dispose();
    forEachMesh(it.mesh, (m) => m.material.dispose());
    this.items.splice(i, 1);
  }

  clear() {
    for (let i = this.items.length - 1; i >= 0; i--) this.remove(i);
  }
}
