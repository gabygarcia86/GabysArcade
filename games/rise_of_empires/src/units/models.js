/*
 * Game pieces: a unit miniature (assets/models/units/<id>.glb) standing on its
 * faction base (assets/models/units/bases/<faction>.glb), recolored for the faction
 * and the team, with procedural animations driven by the rig parts the Blender
 * pipeline exports:
 *   <id>__body, <id>__rig_weapon, <id>__rig_shield, <id>__rig_wingL/R, <id>__rig_arm, <id>__rig_head
 * The root node unit_<id> carries extras.base = "s" | "m" | "l".
 */
import * as THREE from "three";
import { loadModel, unitPath, basePath } from "../core/assets.js";
import { FACTION_BY_ID } from "../data/factions.js";
import { UNIT_BY_ID } from "../data/units.js";

export const BASE_SCALE = { s: 0.85, m: 1.0, l: 1.15 };
export const BASE_H = 0.07;
export const TEAM_COLORS = ["#3d8bff", "#ff4a3d"];

const matCache = new Map();

function tint(m, hex, metal, rough) {
  m.color = new THREE.Color(hex);
  if (metal !== undefined) m.metalness = metal;
  if (rough !== undefined) m.roughness = rough;
}

/** The faction's version of a shared material. */
function factionMaterial(src, factionId) {
  const f = FACTION_BY_ID[factionId];
  if (!f || !src || !src.name) return src;
  const fm = f.material;
  const recolor = {
    ROE_Armor: (m) => tint(m, fm.armor, fm.armorMetal, fm.armorRough),
    ROE_Cloth: (m) => tint(m, fm.cloth),
    ROE_Trim: (m) => tint(m, fm.trim),
    ROE_Leather: (m) => tint(m, fm.leather),
    M_Skin: fm.skin ? (m) => tint(m, fm.skin) : null,
    M_Fur: fm.fur ? (m) => tint(m, fm.fur) : null,
    M_Magic: fm.glow ? (m) => { tint(m, fm.glow); m.emissive = new THREE.Color(fm.glow); } : null,
  }[src.name];
  if (!recolor) return src;
  const k = factionId + "|" + src.name;
  if (!matCache.has(k)) {
    const m = src.clone();
    recolor(m);
    matCache.set(k, m);
  }
  return matCache.get(k);
}

function teamMaterial(src, side) {
  const k = "team|" + side;
  if (!matCache.has(k)) {
    const m = src.clone();
    const c = new THREE.Color(TEAM_COLORS[side] || TEAM_COLORS[0]);
    m.color = c;
    m.emissive = c.clone();
    m.emissiveIntensity = 1.4;
    matCache.set(k, m);
  }
  return matCache.get(k);
}

/** Applies faction materials to every mesh under root (meshes keep shared geometry). */
export function applyFaction(root, factionId, side = null) {
  root.traverse((o) => {
    if (!o.isMesh) return;
    const swap = (m) => (m.name === "ROE_Team" && side !== null ? teamMaterial(m, side) : factionMaterial(m, factionId));
    o.material = Array.isArray(o.material) ? o.material.map(swap) : swap(o.material);
  });
}

function findRig(fig, id) {
  const rig = {};
  fig.traverse((o) => {
    const n = o.name || "";
    const i = n.indexOf("__");
    if (i < 0) return;
    const part = n.slice(i + 2).replace(/\.\d+$/, "");
    rig[part] = o;
  });
  for (const k of Object.keys(rig)) {
    const o = rig[k];
    o.userData.rest = { pos: o.position.clone(), rot: o.rotation.clone(), scale: o.scale.clone() };
  }
  return rig;
}

const ease = {
  out: (t) => 1 - (1 - t) * (1 - t),
  inOut: (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2),
  back: (t) => 1 + 2.2 * Math.pow(t - 1, 3) + 1.2 * Math.pow(t - 1, 2),
};

/**
 * One unit on the board. root sits on the tile; spin holds the facing; lift carries
 * hops and lunges; fig is the miniature (on top of the base).
 */
export class Piece {
  constructor(unitType, factionId, side, figScene, baseScene) {
    this.type = unitType;
    this.def = UNIT_BY_ID[unitType];
    this.faction = factionId;
    this.side = side;
    this.root = new THREE.Group();
    this.root.name = "piece_" + unitType;
    this.spin = new THREE.Group();
    this.lift = new THREE.Group();
    this.root.add(this.spin);
    this.spin.add(this.lift);
    const fig = figScene.clone(true);
    let size = "s";
    fig.traverse((o) => { if (o.userData && o.userData.base) size = o.userData.base; });
    this.size = size;
    const bs = BASE_SCALE[size] || 1;
    this.baseScale = bs;
    const base = baseScene.clone(true);
    base.scale.setScalar(bs);
    applyFaction(base, factionId, side);
    applyFaction(fig, factionId, null);
    fig.position.y = BASE_H * bs;
    this.fig = fig;
    this.base = base;
    this.lift.add(base);
    this.lift.add(fig);
    this.rig = findRig(fig, unitType);
    this.flying = this.def && this.def.tags.includes("flying");
    this.phase = Math.random() * Math.PI * 2;
    this.anims = [];
    this.hitFlash = 0;
    this.dead = false;
    this.height = new THREE.Box3().setFromObject(fig).getSize(new THREE.Vector3()).y + BASE_H * bs;
    this._flashMats = null;
    this.root.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.userData.piece = this; } });
    this.setFacing(side === 0 ? Math.PI : 0, true);
  }

  /** yaw in radians: 0 faces +Z (toward side 0's rows), PI faces -Z. */
  setFacing(yaw, instant = false) {
    this.targetYaw = yaw;
    if (instant) this.spin.rotation.y = yaw;
  }

  faceToward(wx, wz) {
    const dx = wx - this.root.position.x, dz = wz - this.root.position.z;
    if (Math.abs(dx) + Math.abs(dz) < 1e-4) return;
    this.setFacing(Math.atan2(dx, dz));
  }

  restFacing() {
    this.setFacing(this.side === 0 ? Math.PI : 0);
  }

  /** Queue a timed animation: fn(t 0..1) called each frame; resolves when done. */
  play(duration, fn) {
    return new Promise((resolve) => this.anims.push({ t: 0, d: Math.max(0.01, duration), fn, resolve }));
  }

  update(dt, time) {
    // facing
    let dy = this.targetYaw - this.spin.rotation.y;
    while (dy > Math.PI) dy -= Math.PI * 2;
    while (dy < -Math.PI) dy += Math.PI * 2;
    this.spin.rotation.y += dy * Math.min(1, dt * 10);
    // idle life
    const t = time + this.phase;
    const r = this.rig;
    if (!this.dead) {
      const bob = this.flying ? 0.05 + Math.sin(t * 2.2) * 0.035 : Math.sin(t * 1.6) * 0.006;
      this.fig.position.y = BASE_H * this.baseScale + Math.max(0, bob);
      this.fig.rotation.z = Math.sin(t * 0.9) * 0.012;
      if (r.rig_wingL && !this._wingLock) {
        const fl = Math.sin(t * (this.flying ? 6 : 1.5)) * (this.flying ? 0.35 : 0.06);
        r.rig_wingL.rotation.y = r.rig_wingL.userData.rest.rot.y + fl;
        if (r.rig_wingR) r.rig_wingR.rotation.y = r.rig_wingR.userData.rest.rot.y - fl;
      }
      if (r.rig_head && !this._headLock) r.rig_head.rotation.x = r.rig_head.userData.rest.rot.x + Math.sin(t * 1.3) * 0.05;
      if (r.rig_weapon && !this._weaponLock) r.rig_weapon.rotation.x = r.rig_weapon.userData.rest.rot.x + Math.sin(t * 1.1) * 0.03;
    }
    // timed animations
    for (let i = this.anims.length - 1; i >= 0; i--) {
      const a = this.anims[i];
      a.t += dt;
      const k = Math.min(1, a.t / a.d);
      a.fn(k);
      if (k >= 1) {
        this.anims.splice(i, 1);
        a.resolve();
      }
    }
    if (this.hitFlash > 0) {
      this.hitFlash = Math.max(0, this.hitFlash - dt * 3);
      this._setFlash(this.hitFlash);
    }
  }

  _setFlash(v) {
    if (!this._flashMats) {
      // per-piece material copies, made on first hit only
      this._flashMats = [];
      this.fig.traverse((o) => {
        if (!o.isMesh) return;
        const conv = (m) => {
          const c = m.clone();
          c.userData.baseEmissive = c.emissive ? c.emissive.clone() : new THREE.Color(0);
          c.userData.baseEmissiveI = c.emissiveIntensity || 1;
          this._flashMats.push(c);
          return c;
        };
        o.material = Array.isArray(o.material) ? o.material.map(conv) : conv(o.material);
        o.userData.ownMaterial = true;
      });
    }
    for (const m of this._flashMats) {
      if (!m.emissive) continue;
      if (v <= 0) {
        m.emissive.copy(m.userData.baseEmissive);
        m.emissiveIntensity = m.userData.baseEmissiveI;
      } else {
        m.emissive.setRGB(1, 0.15, 0.1).lerp(m.userData.baseEmissive, 1 - v);
        m.emissiveIntensity = 0.6 + v;
      }
    }
  }

  // ------------------------------------------------------------------ actions
  /** Hop along a path of world positions. */
  async moveAlong(points, speed = 4.5) {
    for (const p of points) {
      const from = this.root.position.clone();
      const to = new THREE.Vector3(p.x, p.y, p.z);
      this.faceToward(to.x, to.z);
      const d = from.distanceTo(to);
      const dur = Math.max(0.12, d / speed);
      const hop = this.flying ? 0.25 : this.size === "l" ? 0.04 : 0.1;
      this._headLock = true;
      await this.play(dur, (k) => {
        const e = ease.inOut(k);
        this.root.position.lerpVectors(from, to, e);
        this.lift.position.y = Math.sin(k * Math.PI) * hop;
        this.lift.rotation.x = Math.sin(k * Math.PI * 2) * 0.05;
        if (this.rig.rig_head) this.rig.rig_head.rotation.x = this.rig.rig_head.userData.rest.rot.x + Math.sin(k * Math.PI * 2) * 0.18;
      });
      this._headLock = false;
    }
    this.lift.position.y = 0;
    this.lift.rotation.x = 0;
  }

  /** Melee lunge or ranged draw toward a world point; resolves at the moment of impact. */
  async attack(target, ranged = false, crit = false) {
    this.faceToward(target.x, target.z);
    await this.play(0.12, () => {});
    const w = this.rig.rig_weapon || this.rig.rig_arm;
    const rest = w ? w.userData.rest.rot.x : 0;
    this._weaponLock = true;
    if (ranged) {
      await this.play(0.28, (k) => {
        if (w) w.rotation.x = rest + (this.rig.rig_arm ? 0.9 : -0.5) * ease.out(k);
        this.lift.position.z = -0.04 * ease.out(k);
      });
      const impact = this.play(0.14, (k) => {
        if (w) w.rotation.x = rest + (this.rig.rig_arm ? 0.9 - 2.2 * k : -0.5 + 0.5 * k);
        this.lift.position.z = -0.04 + 0.04 * k;
      });
      impact.then(() => this.play(0.35, (k) => { if (w) w.rotation.x = (this.rig.rig_arm ? -1.3 : 0) * (1 - k) + rest; }).then(() => { this._weaponLock = false; }));
      return impact;
    }
    const dir = new THREE.Vector3(target.x - this.root.position.x, 0, target.z - this.root.position.z).normalize();
    const reach = Math.min(0.42, 0.25 + (crit ? 0.12 : 0));
    await this.play(0.18, (k) => {
      if (w) w.rotation.x = rest + 0.75 * ease.out(k);
      this.lift.position.y = (this.flying ? 0.1 : 0.03) * k;
    });
    await this.play(0.13, (k) => {
      if (w) w.rotation.x = rest + 0.75 - 2.05 * ease.out(k);
      this.root.userData.lunge = dir.clone().multiplyScalar(reach * ease.out(k));
      this.lift.position.z = reach * ease.out(k);
    });
    const back = this.play(0.3, (k) => {
      if (w) w.rotation.x = rest - 1.3 * (1 - ease.out(k));
      this.lift.position.z = reach * (1 - ease.out(k));
      this.lift.position.y = (this.flying ? 0.1 : 0.03) * (1 - k);
    });
    back.then(() => { this._weaponLock = false; });
    return undefined;
  }

  /** Recoil + red flash; a strong hit shakes harder. */
  hurt(strength = 1) {
    this.hitFlash = 1;
    const s = this.rig.rig_shield;
    if (s) {
      const r0 = s.userData.rest.rot.x;
      this.play(0.35, (k) => { s.rotation.x = r0 - Math.sin(k * Math.PI) * 0.6; });
    }
    return this.play(0.32, (k) => {
      const a = Math.sin(k * Math.PI * 5) * (1 - k) * 0.06 * strength;
      this.lift.rotation.z = a;
      this.lift.position.z = -Math.sin(k * Math.PI) * 0.06 * strength;
    }).then(() => { this.lift.rotation.z = 0; this.lift.position.z = 0; });
  }

  /** Shield up and a quick sidestep for a blocked or evaded attack. */
  block() {
    const s = this.rig.rig_shield;
    const r0 = s ? s.userData.rest.rot.x : 0;
    return this.play(0.45, (k) => {
      const e = Math.sin(k * Math.PI);
      if (s) s.rotation.x = r0 - e * 0.9;
      else this.lift.position.x = e * 0.12;
    }).then(() => { this.lift.position.x = 0; });
  }

  /** Raise, glow and settle: an ability being used. */
  cast() {
    const w = this.rig.rig_weapon;
    const r0 = w ? w.userData.rest.rot.x : 0;
    this._weaponLock = true;
    return this.play(0.6, (k) => {
      const e = Math.sin(k * Math.PI);
      if (w) w.rotation.x = r0 - e * 1.4;
      this.lift.position.y = e * 0.12;
    }).then(() => { this._weaponLock = false; this.lift.position.y = 0; });
  }

  /** Topple and sink into the board. */
  die() {
    this.dead = true;
    const dir = Math.random() < 0.5 ? 1 : -1;
    return this.play(0.9, (k) => {
      const e = ease.inOut(Math.min(1, k * 1.4));
      this.fig.rotation.z = dir * e * 1.35;
      this.fig.position.y = BASE_H * this.baseScale + Math.sin(Math.min(1, k * 1.4) * Math.PI) * 0.08;
      const sink = Math.max(0, (k - 0.55) / 0.45);
      this.lift.position.y = -sink * 0.5;
      this.root.scale.setScalar(1 - sink * 0.6);
    });
  }

  /** Rise out of the board (deploy, summon). */
  appear(delay = 0) {
    this.root.scale.setScalar(0.001);
    return this.play(0.45 + delay, (k) => {
      const kk = Math.max(0, (k * (0.45 + delay) - delay) / 0.45);
      this.root.scale.setScalar(Math.max(0.001, ease.back(kk)));
    });
  }
}

/** Builds a piece; models load (and cache) on first use. */
export async function makePiece(unitType, factionId, side) {
  const [fig, base] = await Promise.all([loadModel(unitPath(unitType)), loadModel(basePath(FACTION_BY_ID[factionId] ? FACTION_BY_ID[factionId].base : "valor"))]);
  return new Piece(unitType, factionId, side, fig, base);
}

/** A standalone recolored miniature (collection and builder previews). */
export async function makePreviewModel(unitType, factionId, side = 0) {
  const p = await makePiece(unitType, factionId, side);
  p.setFacing(0, true);
  return p;
}
