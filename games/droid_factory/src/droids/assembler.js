/*
 * DroidRig: one assembled droid built from modular Blender parts.
 *
 *   root (ground, yaw)
 *    └ lean (tilt while moving)
 *       ├ mobility              wheels/rollers spin, side legs re-seated on the body's shoulders
 *       └ body (at mobility S_body)
 *          ├ domePivot (S_dome) -> dome -> dome_top / dome_side accessories
 *          ├ armor (S_armor, scaled to the body's radius)
 *          ├ weapon slot 0 (S_weaponR), weapon slot 1 (S_weaponL, mirrored)
 *          └ body_front / body_back accessories
 *
 * Every part's material slots are swapped for this droid's PaintSet.
 */
import * as THREE from "three";
import { clonePart, socketsOf, rolesOf, hasPart } from "./models.js";
import { PaintSet } from "./paint.js";
import { ITEMS } from "../data/catalog.js";

const AXIS = { X: "x", Z: "y", Y: "z" }; // Blender axis -> three axis
const tmpV = new THREE.Vector3();

export class DroidRig {
  constructor(build, opts = {}) {
    this.root = new THREE.Group();
    this.root.name = "droid";
    this.lean = new THREE.Group();
    this.root.add(this.lean);
    this.paint = new PaintSet(build.paint);
    this.opts = { shadows: true, ...opts };
    this.time = Math.random() * 10;
    this.spinners = [];
    this.legs = [];
    this.weapons = [null, null];
    this.recoil = [0, 0];
    this.firing = [false, false];
    this.domeYaw = 0;
    this.domeTarget = 0;
    this.idleScan = opts.idleScan !== false;
    this.highlights = [];
    this.setBuild(build);
  }

  setBuild(build) {
    this.build = JSON.parse(JSON.stringify(build));
    for (const c of [...this.lean.children]) this.lean.remove(c);
    this.spinners = [];
    this.legs = [];
    this.weapons = [null, null];
    this.parts = {};
    const b = this.build;
    const mob = this.part("mobility", hasPart(b.mobility) ? b.mobility : "legs_standard");
    this.lean.add(mob);
    const ms = socketsOf(mob);
    const H = ms.body ? ms.body.position.y : 0.32;
    this.bodyHeight = H;
    const body = this.part("body", hasPart(b.body) ? b.body : "body_standard");
    body.position.set(0, H, 0);
    this.lean.add(body);
    const bs = socketsOf(body);
    this.bodySockets = bs;
    // seat the side legs on the body's shoulders
    for (const leg of rolesOf(mob, "leg")) {
      const side = leg.name.endsWith("legL") ? "shoulderL" : "shoulderR";
      if (bs[side]) leg.position.set(bs[side].position.x, H + bs[side].position.y, bs[side].position.z);
      this.legs.push({ obj: leg, side: side === "shoulderL" ? 1 : -1, rest: leg.rotation.x });
    }
    // dome
    this.domePivot = new THREE.Group();
    if (bs.dome) this.domePivot.position.copy(bs.dome.position);
    body.add(this.domePivot);
    const dome = this.part("dome", hasPart(b.dome) ? b.dome : "dome_standard");
    this.domePivot.add(dome);
    const ds = socketsOf(dome);
    // armor
    if (b.armor && hasPart(b.armor)) {
      const a = this.part("armor", b.armor);
      const s = (body.userData.radius || 0.34) / 0.34;
      a.scale.set(s, 1, s);
      body.add(a);
    }
    // weapons
    (b.weapons || []).forEach((wid, slot) => {
      if (!wid || !hasPart(wid)) return;
      const w = this.part("weapon", wid);
      const sock = bs[slot === 0 ? "weaponR" : "weaponL"];
      const holder = new THREE.Group();
      if (sock) holder.position.copy(sock.position);
      if (slot === 1) holder.scale.x = -1;
      holder.add(w);
      body.add(holder);
      const wsock = socketsOf(w);
      this.weapons[slot] = { holder, obj: w, muzzles: [wsock.muzzle, wsock.muzzle2].filter(Boolean), alt: 0 };
    });
    // accessories
    const acc = b.accessories || {};
    const mount = (id, parent, sock) => {
      if (!id || !hasPart(id) || !sock) return;
      const p = this.part("accessory", id);
      p.position.copy(sock.position);
      parent.add(p);
    };
    mount(acc.dome_top, dome, ds.top);
    mount(acc.dome_side, dome, ds.side);
    mount(acc.body_front, body, bs.front);
    mount(acc.body_back, body, bs.back);
    this.body = body;
    this.dome = dome;
    this.mobility = mob;
    this.mobilityKind = (ITEMS[b.mobility] && ITEMS[b.mobility].kind) || "legs";
    // bounding height for camera framing / health bars
    const box = new THREE.Box3().setFromObject(this.lean);
    this.height = box.max.y;
  }

  part(category, id) {
    const p = clonePart(id);
    p.traverse((o) => {
      if (o.isMesh) {
        const m = this.paint.materialFor(category, o.userData.slot);
        if (m) o.material = m;
        o.castShadow = this.opts.shadows;
        o.receiveShadow = this.opts.shadows;
      }
    });
    for (const s of rolesOf(p, "spin")) {
      const role = s.name.split("__")[1];
      const ax = AXIS[role[4]] || "y";
      this.spinners.push({ obj: s, axis: ax, kind: role.slice(6), category });
    }
    this.parts[category] = p;
    return p;
  }

  setPaint(paint) {
    this.build.paint = JSON.parse(JSON.stringify(paint));
    this.paint.apply(paint);
  }

  /** World position of a weapon's muzzle (alternates for twin-barrel weapons). */
  muzzleWorld(slot, out = new THREE.Vector3(), advance = false) {
    const w = this.weapons[slot];
    if (!w || !w.muzzles.length) return this.body.getWorldPosition(out).setY(this.bodyHeight + 0.5);
    const m = w.muzzles[w.alt % w.muzzles.length];
    if (advance) w.alt++;
    return m.getWorldPosition(out);
  }

  fired(slot) {
    this.recoil[slot] = 1;
    const w = this.weapons[slot];
    if (w && w.muzzles.length > 1) w.alt++;
  }

  /** Briefly glow a part category (workshop inspection). */
  highlight(category) {
    const part = this.parts[category];
    if (!part) return;
    const ghost = part.clone(true);
    const mat = new THREE.MeshBasicMaterial({ color: 0xffb547, transparent: true, opacity: 0.45, depthWrite: false, blending: THREE.AdditiveBlending });
    ghost.traverse((o) => { if (o.isMesh) { o.material = mat; o.castShadow = false; } });
    ghost.scale.multiplyScalar(1.015);
    part.parent.add(ghost);
    ghost.position.copy(part.position);
    ghost.rotation.copy(part.rotation);
    if (category === "armor") ghost.scale.copy(part.scale).multiplyScalar(1.015);
    this.highlights.push({ ghost, mat, t: 0 });
  }

  hitFlash(amount = 1) {
    this.paint.flash = Math.max(this.paint.flash, amount);
  }

  /**
   * motion: { speed (m/s), turn (rad/s), boost, moving, aimYawRel (dome), firing: [bool,bool] }
   */
  update(dt, motion = {}) {
    this.time += dt;
    const t = this.time;
    const speed = motion.speed || 0;
    this.paint.update(dt, t);
    // idle bob & lean
    const bob = Math.sin(t * 2.1) * 0.006 + (this.mobilityKind === "legs" ? Math.abs(Math.sin(t * 9)) * 0.012 * Math.min(1, speed / 3) : 0);
    this.lean.position.y = bob;
    const leanFwd = -Math.min(0.12, speed * 0.018) * (motion.forward ?? 1);
    const leanSide = Math.max(-0.12, Math.min(0.12, -(motion.turn || 0) * 0.04 * Math.min(1, speed / 2)));
    this.lean.rotation.x += (leanFwd - this.lean.rotation.x) * Math.min(1, dt * 6);
    this.lean.rotation.z += (leanSide - this.lean.rotation.z) * Math.min(1, dt * 6);
    // dome: scan when idle in menus, otherwise follow aim
    if (motion.aimYawRel !== undefined) this.domeTarget = motion.aimYawRel;
    else if (this.idleScan) this.domeTarget = Math.sin(t * 0.45) * 0.55 + Math.sin(t * 1.3) * 0.12;
    this.domeYaw += (this.domeTarget - this.domeYaw) * Math.min(1, dt * 4);
    this.domePivot.rotation.y = this.domeYaw;
    // spinners
    for (const s of this.spinners) {
      let rate;
      if (s.category === "mobility") rate = (s.kind.startsWith("ball") ? speed / 0.17 : speed / 0.12) * (motion.reverse ? -1 : 1);
      else if (s.category === "weapon") rate = this.firing.some(Boolean) ? 30 : 1.5;
      else if (s.kind === "beacon") rate = 6;
      else if (s.kind === "crown") rate = 1.2;
      else if (s.kind === "halo") rate = 0.8;
      else if (s.kind === "prism") rate = 0.9;
      else rate = 2.2;
      s.obj.rotation[s.axis] += rate * dt;
      if (s.kind === "prism" || s.kind === "halo") s.obj.position.y += Math.sin(t * 2) * 0.0004;
    }
    // legs step
    for (const L of this.legs) {
      const amp = Math.min(0.28, speed * 0.05);
      L.obj.rotation.x = L.rest + Math.sin(t * 9 + (L.side > 0 ? 0 : Math.PI)) * amp;
    }
    // weapon recoil
    for (let k = 0; k < 2; k++) {
      const w = this.weapons[k];
      if (!w) continue;
      this.recoil[k] = Math.max(0, this.recoil[k] - dt * 8);
      w.obj.position.z = -this.recoil[k] * 0.06;
    }
    // highlights fade
    for (const h of this.highlights) {
      h.t += dt;
      h.mat.opacity = 0.45 * Math.max(0, 1 - h.t / 1.2) * (0.6 + 0.4 * Math.sin(h.t * 18));
    }
    this.highlights = this.highlights.filter((h) => {
      if (h.t < 1.2) return true;
      h.ghost.parent && h.ghost.parent.remove(h.ghost);
      h.mat.dispose();
      return false;
    });
  }

  worldTop(out = new THREE.Vector3()) {
    return this.root.getWorldPosition(out).add(tmpV.set(0, this.height + 0.25, 0));
  }

  dispose() {
    this.root.parent && this.root.parent.remove(this.root);
    this.paint.dispose();
  }
}
