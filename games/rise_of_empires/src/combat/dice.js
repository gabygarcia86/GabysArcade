/*
 * The 3D battle die. It only shows a result the rules engine (or the server) already
 * rolled: the animation tumbles across the dice tray and settles on that face.
 *
 * Face layout of assets/models/props/dice.glb (three.js axes):
 *   +Y = 1, -Y = 6, +X = 2, -X = 5, +Z = 3, -Z = 4
 */
import * as THREE from "three";
import { loadModel, DICE_PATH, findNode } from "../core/assets.js";
import { FACTION_BY_ID } from "../data/factions.js";

const FACE = { 1: [0, 1, 0], 6: [0, -1, 0], 2: [1, 0, 0], 5: [-1, 0, 0], 3: [0, 0, 1], 4: [0, 0, -1] };
const SIZE = 0.42;

export class Dice {
  constructor(board) {
    this.board = board;
    this.group = new THREE.Group();
    board.fxGroup.add(this.group);
    this.die = null;
    this.mats = new Map();
    this.anim = null;
    this.idleSpin = 0;
  }

  async init() {
    const root = await loadModel(DICE_PATH);
    const src = findNode(root, "die") || root;
    this.die = src.clone(true);
    this.die.position.set(0, 0, 0);
    this.die.scale.setScalar(SIZE);
    this.die.traverse((o) => {
      if (!o.isMesh) return;
      o.castShadow = true;
      const conv = (m) => { const c = m.clone(); this.mats.set(m.name, c); return c; };
      o.material = Array.isArray(o.material) ? o.material.map(conv) : conv(o.material);
    });
    this.group.add(this.die);
    this.restAt(1);
  }

  /** Colours the die for the rolling side's faction (ivory body, faction pips). */
  setFaction(factionId) {
    const f = FACTION_BY_ID[factionId];
    if (!f || !this.die) return;
    const body = this.mats.get("ROE_DieBody"), pip = this.mats.get("ROE_DiePip"), one = this.mats.get("ROE_DieOne");
    if (body) body.color.set(factionId === "shadow" || factionId === "dragoncrest" || factionId === "undying" ? "#2a2427" : "#f1e9d2");
    if (pip) pip.color.set(factionId === "shadow" || factionId === "dragoncrest" || factionId === "undying" ? f.colors.secondary === "#141416" ? "#e8e0cc" : f.colors.secondary : f.colors.primary);
    if (one) { one.color.set(f.colors.secondary && f.colors.secondary !== "#141416" ? f.colors.secondary : "#b0141b"); }
  }

  _trayCenter() {
    const b = this.board;
    const p = (b.trayPos || new THREE.Vector3(7.55, -0.12, 2.6)).clone();
    p.y = (b.trayFeltY !== undefined ? b.trayFeltY : 0.01) + SIZE / 2;
    return p;
  }

  restAt(value) {
    if (!this.die) return;
    const p = this._trayCenter();
    this.group.position.copy(p);
    this.group.quaternion.copy(this._faceUp(value, 0.4));
  }

  _faceUp(value, yaw) {
    const f = new THREE.Vector3(...FACE[value]);
    const q = new THREE.Quaternion().setFromUnitVectors(f, new THREE.Vector3(0, 1, 0));
    const qy = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
    return qy.multiply(q);
  }

  /** Tumbles across the tray and lands showing `value`. Resolves when it settles. */
  roll(value, factionId, duration = 1.25) {
    if (!this.die) return Promise.resolve();
    if (factionId) this.setFaction(factionId);
    const c = this._trayCenter();
    const start = c.clone().add(new THREE.Vector3(-0.75 + Math.random() * 0.2, 1.1, 0.55 - Math.random() * 1.1));
    const end = c.clone().add(new THREE.Vector3(0.25 - Math.random() * 0.5, 0, 0.25 - Math.random() * 0.5));
    const axis = new THREE.Vector3(Math.random() - 0.5, Math.random() * 0.3, Math.random() - 0.5).normalize();
    const spins = 3 + Math.random() * 2;
    const final = this._faceUp(value, Math.random() * Math.PI * 2);
    const qSpin = new THREE.Quaternion();
    return new Promise((resolve) => {
      this.anim = { t: 0, d: duration, start, end, axis, spins, final, qSpin, resolve, bounced: 0 };
    });
  }

  update(dt) {
    const a = this.anim;
    if (!a) return;
    a.t += dt;
    const k = Math.min(1, a.t / a.d);
    // position: falls in, bounces twice, slides to rest
    const pos = new THREE.Vector3().lerpVectors(a.start, a.end, 1 - Math.pow(1 - k, 2.2));
    const b = [[0, 0.32, 1.1], [0.32, 0.62, 0.32], [0.62, 0.84, 0.1]];
    let h = 0;
    for (const [s, e, amp] of b) if (k >= s && k < e) { const u = (k - s) / (e - s); h = s === 0 ? (1 - u * u) * amp : Math.sin(u * Math.PI) * amp; }
    pos.y = a.end.y + Math.max(0, h);
    this.group.position.copy(pos);
    // rotation: spin slows down and blends into the final face
    const spinK = 1 - Math.pow(1 - k, 2.5);
    a.qSpin.setFromAxisAngle(a.axis, spinK * a.spins * Math.PI * 2);
    const blend = THREE.MathUtils.smoothstep(k, 0.55, 0.97);
    const q = a.qSpin.clone().multiply(a.final);
    q.slerp(a.final, blend);
    this.group.quaternion.copy(q);
    const bounce = Math.floor(k / 0.31);
    if (bounce > a.bounced && bounce <= 3) { a.bounced = bounce; if (this.onBounce) this.onBounce(bounce); }
    if (k >= 1) {
      this.anim = null;
      this.group.quaternion.copy(a.final);
      a.resolve();
    }
  }
}
