/*
 * The floe: a grid of ice blocks, each with its own mesh (from ice.glb) and its own
 * static physics box. `group` is the floe's frame; the game tilts and bobs it, and
 * Pebble and the mallets live inside it so they tilt along.
 */
import * as THREE from "three";
import { ICE_TYPES, TYPE_ORDER, blastable } from "./iceTypes.js";
import { WATER_Y } from "../render/stage.js";
import { template, forEachMesh, upgradeIceMaterial } from "../core/assets.js";
import { BLOCK_HEIGHT } from "../physics/world.js";

export const PITCH = 1.0;
const HALF_H = BLOCK_HEIGHT / 2;
const MAX_CELLS = 81;
const UP = new THREE.Vector3(0, 1, 0);

const HIGHLIGHT = {
  hover: { color: new THREE.Color("#7fd8ff"), level: 0.22 },
  select: { color: new THREE.Color("#b5f4ff"), level: 0.75 },
  blast: { color: new THREE.Color("#ff4a12"), level: 0.85 },
  warn: { color: new THREE.Color("#ffb020"), level: 0.45 },
};

function foamTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d");
  const img = g.createImageData(128, 128);
  for (let y = 0; y < 128; y++) {
    for (let x = 0; x < 128; x++) {
      // distance outside a rounded square the size of a block
      const u = Math.abs(x - 63.5) / 63.5;
      const v = Math.abs(y - 63.5) / 63.5;
      const inner = 0.64;
      const dx = Math.max(0, u - inner);
      const dy = Math.max(0, v - inner);
      const d = Math.hypot(dx, dy) / (1 - inner);
      const edge = Math.max(u, v) < inner ? 0.0 : 1;
      const noise = 0.75 + 0.25 * Math.sin(x * 0.9) * Math.cos(y * 0.7);
      const a = edge * Math.max(0, 1 - d) ** 1.6 * noise;
      const i = (y * 128 + x) * 4;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = 255;
      img.data[i + 3] = Math.round(a * 255);
    }
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makeFlag() {
  const g = new THREE.Group();
  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.014, 0.018, 0.55, 6),
    new THREE.MeshStandardMaterial({ color: "#7a4a2a", roughness: 0.7 }),
  );
  pole.position.y = 0.275;
  const shape = new THREE.BufferGeometry();
  shape.setAttribute("position", new THREE.Float32BufferAttribute([0, 0.55, 0, 0.26, 0.47, 0, 0, 0.38, 0], 3));
  shape.computeVertexNormals();
  const flag = new THREE.Mesh(
    shape,
    new THREE.MeshStandardMaterial({ color: "#ff3d5a", emissive: "#ff1d3a", emissiveIntensity: 0.35, side: THREE.DoubleSide }),
  );
  flag.name = "cloth";
  g.add(pole, flag);
  g.traverse((o) => (o.castShadow = true));
  return g;
}

export class Platform {
  constructor(scene, assets, physics, physical) {
    this.scene = scene;
    this.physics = physics;
    this.group = new THREE.Group();
    this.group.name = "Floe";
    scene.add(this.group);
    this.blocks = new THREE.Group();
    this.group.add(this.blocks);

    this.templates = {};
    for (const type of TYPE_ORDER) {
      const t = template(assets.ice.scene, ICE_TYPES[type].model);
      forEachMesh(t, (m) => {
        m.material = upgradeIceMaterial(m.material, physical);
        m.castShadow = true;
        m.receiveShadow = true;
      });
      this.templates[type] = t;
    }
    this.crackTemplates = [1, 2, 3].map((i) => template(assets.ice.scene, `Crack_${i}`));
    this.flagTemplate = makeFlag();

    this.cells = new Map();
    this.list = [];
    this.sinking = [];
    this.onShatter = null; // (cell, worldPos, opts)
    this.onUnstable = null; // (cell, stage) stage 1 = warning, 2 = crumble

    // foam where each block meets the water
    const foamGeo = new THREE.PlaneGeometry(1.7, 1.7);
    foamGeo.rotateX(-Math.PI / 2);
    this.foamMaterial = new THREE.MeshBasicMaterial({ map: foamTexture(), transparent: true, depthWrite: false, opacity: 0.75 });
    this.foam = new THREE.InstancedMesh(foamGeo, this.foamMaterial, MAX_CELLS);
    this.foam.count = 0;
    this.foam.renderOrder = 2;
    this.foam.frustumCulled = false;
    this.group.add(this.foam);

    // target ring for the selected block
    const ringMat = new THREE.MeshBasicMaterial({ color: "#c9f7ff", transparent: true, opacity: 0.9, depthWrite: false });
    this.ring = new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.03, 8, 48), ringMat);
    this.ring.rotation.x = -Math.PI / 2;
    this.ring.visible = false;
    this.ring.renderOrder = 4;
    const tick = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.16, 4), ringMat);
    this.ringArrows = new THREE.Group();
    for (let i = 0; i < 4; i++) {
      const a = tick.clone();
      const ang = (i * Math.PI) / 2;
      a.position.set(Math.cos(ang) * 0.6, Math.sin(ang) * 0.6, 0);
      a.rotation.z = ang + Math.PI / 2;
      this.ringArrows.add(a);
    }
    this.ring.add(this.ringArrows);
    this.group.add(this.ring);
    this.ringCell = null;
    this.ringColor = new THREE.Color("#c9f7ff");

    this.hoverCell = null;
    this.selectCell = null;
    this.blastCells = new Set();
    this._m = new THREE.Matrix4();
    this._v = new THREE.Vector3();
    this._q = new THREE.Quaternion();
  }

  key(gx, gz) {
    return `${gx},${gz}`;
  }

  clear({ sink = false } = {}) {
    for (const c of this.list) {
      this.physics.removeBody(c.body);
      c.body = null;
      if (c.state !== "gone" && sink) {
        this.sinking.push({ mesh: c.mesh, t: 0 });
      } else {
        this.blocks.remove(c.mesh);
      }
    }
    this.cells.clear();
    this.list = [];
    this.foam.count = 0;
    this.setSelected(null);
    this.setHover(null);
    this.setBlastPreview([]);
  }

  build(level, { rise = false } = {}) {
    this.clear({ sink: rise });
    const spawn = level.spawn;
    level.cells.forEach((def, i) => {
      const x = def.gx * PITCH;
      const z = def.gz * PITCH;
      const mesh = this.templates[def.type].clone(true);
      const mats = [];
      forEachMesh(mesh, (m) => {
        m.material = m.material.clone();
        m.material.userData.baseEmissive = m.material.emissive ? m.material.emissive.clone() : null;
        m.material.userData.baseIntensity = m.material.emissiveIntensity ?? 1;
        mats.push(m.material);
      });
      mesh.position.set(x, 0, z);
      this.blocks.add(mesh);
      const info = ICE_TYPES[def.type];
      const cell = {
        gx: def.gx,
        gz: def.gz,
        x,
        z,
        type: def.type,
        hp: info.hp,
        maxHp: info.hp,
        target: !!def.target,
        mesh,
        mats,
        body: this.physics.addBlock(x, z),
        state: "solid",
        crack: null,
        shift: 0,
        tip: new THREE.Quaternion(),
        // a random quarter turn so the snow patches and markings don't line up
        spin: new THREE.Quaternion().setFromAxisAngle(UP, (((def.gx * 7 + def.gz * 13 + i * 5) % 4 + 4) % 4) * (Math.PI / 2)),
        drop: 0,
        stand: 0,
        warned: false,
        hl: 0,
        hlKind: null,
        rise: rise ? 0 : 1,
        riseDelay: rise ? 0.1 + Math.hypot(def.gx - spawn.gx, def.gz - spawn.gz) * 0.07 : 0,
        flag: null,
        busy: false,
        index: i,
      };
      if (cell.target) {
        cell.flag = this.flagTemplate.clone(true);
        cell.flag.position.set(0.28, 0, -0.28);
        mesh.add(cell.flag);
      }
      if (rise) mesh.position.y = -0.9;
      this.cells.set(this.key(def.gx, def.gz), cell);
      this.list.push(cell);
    });
    this.foam.count = this.list.length;
    this.list.forEach((c, i) => this.setFoam(c, i, true));
    this.foam.instanceMatrix.needsUpdate = true;
  }

  setFoam(cell, i, on) {
    this._m.makeTranslation(cell.x, WATER_Y + 0.012, cell.z);
    if (!on) this._m.makeScale(0, 0, 0);
    this.foam.setMatrixAt(i, this._m);
  }

  // ---------------------------------------------------------------- queries
  cellAtGrid(gx, gz) {
    return this.cells.get(this.key(gx, gz)) || null;
  }

  // The solid block under a point in floe space (x, z), or null.
  solidAt(x, z) {
    const c = this.cellAtGrid(Math.round(x / PITCH), Math.round(z / PITCH));
    return c && c.state === "solid" ? c : null;
  }

  get solid() {
    return this.list.filter((c) => c.state === "solid");
  }

  get solidCount() {
    let n = 0;
    for (const c of this.list) if (c.state === "solid") n++;
    return n;
  }

  centroid(out = new THREE.Vector2()) {
    let x = 0;
    let z = 0;
    let n = 0;
    for (const c of this.list) {
      if (c.state !== "solid") continue;
      x += c.x;
      z += c.z;
      n++;
    }
    return n ? out.set(x / n, z / n) : out.set(0, 0);
  }

  neighbors(cell, diagonal = true) {
    const out = [];
    for (let dz = -1; dz <= 1; dz++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dz) continue;
        if (!diagonal && dx && dz) continue;
        const n = this.cellAtGrid(cell.gx + dx, cell.gz + dz);
        if (n && n.state === "solid") out.push(n);
      }
    }
    return out;
  }

  // Everything an explosive block would take out, including chain reactions.
  blastSet(cell) {
    const hit = new Set([cell]);
    const queue = [cell];
    while (queue.length) {
      const c = queue.shift();
      for (const n of this.neighbors(c)) {
        if (hit.has(n) || !blastable(n.type)) continue;
        hit.add(n);
        if (n.type === "explosive") queue.push(n);
      }
    }
    return [...hit];
  }

  // Nearest distance (in floe units) from a point to the floe's edge or a hole.
  edgeDistance(x, z) {
    const c = this.solidAt(x, z);
    if (!c) return 0;
    let best = Infinity;
    for (let dz = -1; dz <= 1; dz++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dz) continue;
        const n = this.cellAtGrid(c.gx + dx, c.gz + dz);
        if (n && n.state === "solid") continue;
        // distance to the shared edge or corner of the missing neighbour
        const ex = dx ? Math.abs(c.x + dx * 0.5 - x) : 0;
        const ez = dz ? Math.abs(c.z + dz * 0.5 - z) : 0;
        best = Math.min(best, dx && dz ? Math.hypot(ex, ez) : dx ? ex : ez);
      }
    }
    return best;
  }

  worldPosition(cell, out = new THREE.Vector3(), y = 0) {
    out.set(cell.x, y + cell.drop, cell.z);
    return this.group.localToWorld(out);
  }

  // ---------------------------------------------------------------- highlights
  setHover(cell) {
    this.hoverCell = cell && cell.state === "solid" ? cell : null;
  }

  setSelected(cell, color = "#c9f7ff") {
    this.selectCell = cell;
    this.ringCell = cell;
    this.ringColor.set(color);
    this.ring.material.color.copy(this.ringColor);
    this.ring.visible = !!cell;
    if (cell) {
      this.ring.scale.setScalar(1.6);
      this.ring.material.opacity = 0;
    }
  }

  setBlastPreview(cells) {
    this.blastCells = new Set(cells);
  }

  // ---------------------------------------------------------------- damage
  showCrack(cell, stage) {
    if (cell.crack) cell.mesh.remove(cell.crack);
    cell.crack = this.crackTemplates[Math.min(2, Math.max(0, stage - 1))].clone();
    cell.crack.rotation.y = (cell.gx * 3 + cell.gz) * 1.3;
    cell.mesh.add(cell.crack);
  }

  // One mallet strike. Returns true when the block should shatter.
  hit(cell) {
    if (cell.state !== "solid") return false;
    cell.hp -= 1;
    const done = cell.hp <= 0;
    const stage = done ? 3 : cell.maxHp - cell.hp;
    this.showCrack(cell, stage);
    cell.shake = 0.25;
    return done;
  }

  shatter(cell, opts = {}) {
    if (cell.state !== "solid") return null;
    cell.state = "gone";
    this.physics.removeBody(cell.body);
    cell.body = null;
    cell.mesh.visible = false;
    this.setFoam(cell, cell.index, false);
    this.foam.instanceMatrix.needsUpdate = true;
    if (this.selectCell === cell) this.setSelected(null);
    if (this.hoverCell === cell) this.hoverCell = null;
    this.blastCells.delete(cell);
    const pos = this.worldPosition(cell, new THREE.Vector3(), -0.1);
    this.onShatter?.(cell, pos, opts);
    return pos;
  }

  // Unstable ice tips toward a hole that opened next to it; the third shove crumbles it.
  shove(cell, from) {
    if (cell.state !== "solid" || cell.type !== "unstable") return false;
    cell.shift += 1;
    if (cell.shift >= 3) {
      this.onUnstable?.(cell, 2);
      return true;
    }
    const d = new THREE.Vector3(from.x - cell.x, 0, from.z - cell.z).normalize();
    const axis = new THREE.Vector3().crossVectors(UP, d).normalize();
    cell.tip.setFromAxisAngle(axis, THREE.MathUtils.degToRad(cell.shift * 7));
    cell.drop = -0.07 * cell.shift;
    this.applyPose(cell);
    cell.shake = 0.35;
    this.onUnstable?.(cell, 1);
    return false;
  }

  applyPose(cell) {
    if (!cell.body) return;
    const off = this._v.set(0, -HALF_H, 0).applyQuaternion(cell.tip);
    this.physics.setBlockPose(cell.body, cell.x + off.x, cell.drop + off.y, cell.z + off.z, cell.tip);
  }

  // ---------------------------------------------------------------- frame
  update(dt, time, standCell) {
    // sinking leftovers from the previous floe
    for (let i = this.sinking.length - 1; i >= 0; i--) {
      const s = this.sinking[i];
      s.t += dt;
      s.mesh.position.y -= dt * (0.6 + s.t * 2);
      s.mesh.rotation.x += dt * 0.3;
      if (s.t > 0.9) {
        this.blocks.remove(s.mesh);
        this.sinking.splice(i, 1);
      }
    }

    const pulse = 0.65 + 0.35 * Math.sin(time * 10);
    for (const c of this.list) {
      if (c.state !== "solid") continue;
      // rising from the sea
      if (c.rise < 1) {
        if (c.riseDelay > 0) c.riseDelay -= dt;
        else c.rise = Math.min(1, c.rise + dt * 2.4);
        const e = 1 - Math.pow(1 - c.rise, 3);
        const over = Math.sin(c.rise * Math.PI) * 0.08;
        c.mesh.position.y = -0.9 + 0.9 * e + over;
      } else {
        c.mesh.position.y = c.drop;
      }

      // unstable ice under Pebble's feet
      if (c.type === "unstable") {
        if (standCell === c) {
          c.stand += dt;
          if (c.stand > 0.9 && !c.warned) {
            c.warned = true;
            this.onUnstable?.(c, 1);
          }
          if (c.stand > 2.1) {
            this.onUnstable?.(c, 2);
            continue;
          }
        } else {
          c.stand = Math.max(0, c.stand - dt * 0.6);
          if (c.stand < 0.4) c.warned = false;
        }
      }

      // shake from hits, wobble from standing on slush
      let jx = 0;
      let jz = 0;
      if (c.shake > 0) {
        c.shake -= dt;
        jx = (Math.random() - 0.5) * c.shake * 0.25;
        jz = (Math.random() - 0.5) * c.shake * 0.25;
      }
      if (c.type === "unstable") {
        const w = 0.01 + c.stand * 0.05 + c.shift * 0.01;
        jx += Math.sin(time * 9 + c.index) * w;
        jz += Math.cos(time * 7.3 + c.index * 2) * w;
      }
      c.mesh.quaternion.copy(c.tip).multiply(c.spin);
      if (jx || jz) {
        this._q.setFromEuler(new THREE.Euler(jz, 0, jx));
        c.mesh.quaternion.multiply(this._q);
      }

      // highlight glow
      let kind = null;
      if (this.blastCells.has(c)) kind = "blast";
      else if (this.selectCell === c) kind = "select";
      else if (c.type === "unstable" && c.warned) kind = "warn";
      else if (this.hoverCell === c) kind = "hover";
      const targetLevel = kind ? HIGHLIGHT[kind].level * (kind === "hover" ? 1 : pulse) : 0;
      c.hl += (targetLevel - c.hl) * Math.min(1, dt * 14);
      if (kind) c.hlKind = kind;
      if (c.hl > 0.003 || c.hlKind) {
        const col = c.hlKind ? HIGHLIGHT[c.hlKind].color : null;
        for (const m of c.mats) {
          if (!m.emissive) continue;
          const base = m.userData.baseEmissive;
          m.emissive.copy(base).multiplyScalar(m.userData.baseIntensity);
          if (col) m.emissive.lerp(col, Math.min(1, c.hl));
          // the blast preview and selection need to read clearly through the bright ice
          const boost = c.hlKind === "blast" ? 1.6 : c.hlKind === "select" ? 0.6 : 0;
          m.emissiveIntensity = 1 + boost * c.hl;
        }
        if (c.hl <= 0.003) c.hlKind = null;
      }
      if (c.flag) {
        const cloth = c.flag.getObjectByName("cloth");
        if (cloth) cloth.rotation.y = Math.sin(time * 4 + c.index) * 0.35;
      }
    }

    // ring indicator
    if (this.ring.visible && this.ringCell) {
      const c = this.ringCell;
      this.ring.position.set(c.x, 0.1 + c.drop, c.z);
      const s = this.ring.scale.x + (1 - this.ring.scale.x) * Math.min(1, dt * 12);
      this.ring.scale.setScalar(s);
      this.ring.material.opacity = Math.min(0.95, this.ring.material.opacity + dt * 6);
      this.ring.rotation.z += dt * 2.5;
      this.ringArrows.position.z = Math.sin(time * 8) * 0.03;
    }
    this.foamMaterial.opacity = 0.6 + 0.15 * Math.sin(time * 1.7);
  }
}
