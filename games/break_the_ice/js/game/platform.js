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

// Each block type's own body material: cracks are laid on that, so they run under snow
// and decorations rather than climbing over them.
const BODY_MAT = {
  standard: "BI_Ice",
  cracked: "BI_IceCracked",
  reinforced: "BI_IceDeep",
  slippery: "BI_IceSlick",
  bonus: "BI_IceClear",
  explosive: "BI_IceClear",
  unstable: "BI_Slush",
};
const CRACK_LIFT = { BI_Crack: 0.007, BI_CrackGlow: 0.004 }; // dark line above its pale band
const TOP_N = 49; // height samples per side
const TOP_R = 0.5; // they cover -0.5..0.5 in x and z

// Cracks sit a few millimetres off the ice; this keeps them from flickering into it.
function crackMaterial(m) {
  if (!m || !/^BI_Crack/.test(m.name)) return;
  m.polygonOffset = true;
  m.polygonOffsetFactor = -1;
  m.polygonOffsetUnits = -4;
}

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
        crackMaterial(m.material);
      });
      this.templates[type] = t;
    }
    this.crackTemplates = [1, 2, 3].map((i) => template(assets.ice.scene, `Crack_${i}`));
    for (const t of this.crackTemplates) forEachMesh(t, (m) => crackMaterial(m.material));
    this.tops = {}; // type -> height grid of the block's top
    this.crackCache = new Map(); // "type|stage|turn" -> crack fitted to that block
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
    // quarter turns and a mirror for variety: any other angle would push cracks off the block
    const turn = (((cell.gx * 5 + cell.gz * 3) % 8) + 8) % 8;
    cell.crack = this.crackFor(cell.type, Math.min(3, Math.max(1, stage)), turn).clone();
    cell.mesh.add(cell.crack);
  }

  // A damage crack laid onto this block type's top: every vertex is dropped onto the
  // surface, so it follows the bumps and rolls over the bevelled edges. Built once per
  // type, stage and turn.
  crackFor(type, stage, turn) {
    const key = `${type}|${stage}|${turn}`;
    let crack = this.crackCache.get(key);
    if (crack) return crack;
    const top = this.topOf(type);
    crack = this.crackTemplates[stage - 1].clone();
    const rot = (turn & 3) * (Math.PI / 2);
    const cos = Math.round(Math.cos(rot));
    const sin = Math.round(Math.sin(rot));
    const mirror = turn >= 4;
    forEachMesh(crack, (m) => {
      const g = m.geometry.clone();
      const pos = g.attributes.position;
      const lift = CRACK_LIFT[m.material.name] ?? 0.005;
      for (let i = 0; i < pos.count; i++) {
        let x = pos.getX(i);
        const z = pos.getZ(i);
        if (mirror) x = -x;
        const rx = x * cos - z * sin;
        const rz = x * sin + z * cos;
        const h = this.heightAt(top, rx, rz);
        pos.setXYZ(i, rx, h === null ? -0.03 : h + lift, rz); // off the block: tuck it inside
      }
      if (mirror && g.index) {
        // mirroring turns the triangles inside out: flip them back
        const idx = g.index;
        for (let i = 0; i < idx.count; i += 3) {
          const b = idx.getX(i + 1);
          idx.setX(i + 1, idx.getX(i + 2));
          idx.setX(i + 2, b);
        }
      }
      g.computeVertexNormals();
      g.computeBoundingSphere();
      m.geometry = g;
      m.castShadow = false;
      m.receiveShadow = true;
    });
    this.crackCache.set(key, crack);
    return crack;
  }

  // Heights of a block type's top on a grid (NaN off the block), from its body triangles.
  topOf(type) {
    if (this.tops[type]) return this.tops[type];
    const grid = new Float32Array(TOP_N * TOP_N).fill(NaN);
    const tris = [];
    const t = this.templates[type];
    t.updateMatrixWorld(true);
    const body = BODY_MAT[type];
    const a = new THREE.Vector3();
    const b = new THREE.Vector3();
    const c = new THREE.Vector3();
    forEachMesh(t, (m) => {
      if (body && m.material.name !== body) return;
      const pos = m.geometry.attributes.position;
      const idx = m.geometry.index;
      const n = idx ? idx.count : pos.count;
      for (let i = 0; i < n; i += 3) {
        const at = (k, v) => v.fromBufferAttribute(pos, idx ? idx.getX(i + k) : i + k).applyMatrix4(m.matrixWorld);
        at(0, a);
        at(1, b);
        at(2, c);
        // facing up only (the top and the bevels, not the sides or the bottom)
        const ny = (b.z - a.z) * (c.x - a.x) - (b.x - a.x) * (c.z - a.z);
        if (ny <= 1e-7) continue;
        tris.push([a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z]);
      }
    });
    for (let iz = 0; iz < TOP_N; iz++) {
      for (let ix = 0; ix < TOP_N; ix++) {
        const x = -TOP_R + (2 * TOP_R * ix) / (TOP_N - 1);
        const z = -TOP_R + (2 * TOP_R * iz) / (TOP_N - 1);
        let best = NaN;
        for (const [ax, ay, az, bx, by, bz, cx, cy, cz] of tris) {
          if (x < Math.min(ax, bx, cx) || x > Math.max(ax, bx, cx) || z < Math.min(az, bz, cz) || z > Math.max(az, bz, cz)) continue;
          const d = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
          if (Math.abs(d) < 1e-12) continue;
          const u = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / d;
          const v = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / d;
          if (u < -1e-6 || v < -1e-6 || u + v > 1 + 1e-6) continue;
          const y = u * ay + v * by + (1 - u - v) * cy;
          // the top is near y = 0; anything else (a raised emblem) is ignored
          if (Number.isNaN(best) || Math.abs(y) < Math.abs(best)) best = y;
        }
        grid[iz * TOP_N + ix] = best;
      }
    }
    this.tops[type] = grid;
    return grid;
  }

  heightAt(grid, x, z) {
    const f = (v) => ((v + TOP_R) / (2 * TOP_R)) * (TOP_N - 1);
    const fx = Math.max(0, Math.min(TOP_N - 1.001, f(x)));
    const fz = Math.max(0, Math.min(TOP_N - 1.001, f(z)));
    const ix = Math.floor(fx);
    const iz = Math.floor(fz);
    const tx = fx - ix;
    const tz = fz - iz;
    let sum = 0;
    let wsum = 0;
    for (const [dx, dz, w] of [[0, 0, (1 - tx) * (1 - tz)], [1, 0, tx * (1 - tz)], [0, 1, (1 - tx) * tz], [1, 1, tx * tz]]) {
      const h = grid[(iz + dz) * TOP_N + ix + dx];
      if (Number.isNaN(h)) continue;
      sum += h * w;
      wsum += w;
    }
    return wsum > 0.25 ? sum / wsum : null;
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
