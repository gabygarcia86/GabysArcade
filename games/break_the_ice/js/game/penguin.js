/*
 * Pebble the penguin: the Blender model, its animation clips and its personality.
 *
 * Movement comes from physics; this class only decides how Pebble looks while it
 * happens: which clip plays, which way Pebble faces, how it leans, when it blinks.
 *
 * Clips in penguin_v2.glb: Idle, Walk, Slide, Slip, Fall, Wobble, Celebrate, LookAround,
 * Shiver, Hop, Nervous.
 */
import * as THREE from "three";
import { clone as cloneSkinned } from "three/addons/utils/SkeletonUtils.js";
import { makeTintable } from "../core/assets.js";
import { SKINS, ALL_ACCESSORIES } from "./skins.js";

const _e = new THREE.Euler();
const _q = new THREE.Quaternion();

const ONE_SHOTS = new Set(["LookAround", "Hop"]);
const NAVY = new THREE.Color("#1f2b48");

function shadowTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d");
  const grd = g.createRadialGradient(32, 32, 2, 32, 32, 31);
  grd.addColorStop(0, "rgba(10,40,70,0.55)");
  grd.addColorStop(1, "rgba(10,40,70,0)");
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export class Penguin {
  constructor(gltf) {
    this.root = new THREE.Group();
    this.root.name = "Pebble";
    this.pivot = new THREE.Group();
    this.root.add(this.pivot);
    this.model = cloneSkinned(gltf.scene);
    this.pivot.add(this.model);

    this.accessories = {};
    this.materials = {};
    this.bodyMeshes = [];
    const libs = [];
    this.model.traverse((o) => {
      // PG_MatLib only carries the alternate body materials (PV_*) for skins to swap in
      if (o.name.startsWith("PG_MatLib")) libs.push(o);
      if (o.isMesh && !Array.isArray(o.material) && o.material?.name?.startsWith("PG_")) {
        o.userData.baseMat = o.material; // swapped per Pebble, so a portrait never re-skins the real one
        this.bodyMeshes.push(o);
      }
      if (o.isMesh) {
        o.castShadow = true;
        o.receiveShadow = true;
        o.frustumCulled = false;
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        mats.forEach((m) => {
          if (m && m.name && !this.materials[m.name]) this.materials[m.name] = m;
        });
      }
      if (o.name.startsWith("ACC_")) {
        // the exporter may wrap a multi-material mesh in a group; keep the top node
        const name = o.name.replace(/_\d+$/, "");
        if (!this.accessories[name]) this.accessories[name] = o;
      }
    });
    for (const o of libs) o.visible = false;
    if (this.materials.PG_Body) makeTintable(this.materials.PG_Body);
    // see-through glacier ice: keep it writing depth so Pebble's insides don't show through
    const clear = ["PV_CrystalBody", "PV_CrystalDark", "PV_CrystalBelly", "PV_CrystalBright", "PS_Crystal",
      "PV_DiamondBody", "PV_DiamondDark", "PV_DiamondBelly", "PV_DiamondBright", "PS_Diamond"];
    for (const n of clear) {
      const m = this.materials[n];
      if (!m) continue;
      m.transparent = true;
      m.depthWrite = true;
      m.opacity = n.startsWith("PS_") ? 0.85 : n.startsWith("PV_Diamond") ? 0.8 : 0.84;
      if (n === "PV_CrystalBody") m.color.set("#b4e2ff"); // a deeper glacier blue
      m.envMapIntensity = 2.2;
      if (n.includes("Diamond")) {
        // less sky reflection, or the diamond washes out to white against the ice
        m.envMapIntensity = 1.1;
        m.opacity = n.startsWith("PS_") ? 0.9 : 0.88;
        if (n === "PV_DiamondBody") m.color.set("#d2ecff");
      }
    }
    for (const n of ["PS_Gold", "PS_Steel", "PS_Silver", "PV_RobotBody", "PS_Gunmetal", "PS_Blade", "PV_MechaBody", "PV_MechaBelly"]) {
      if (this.materials[n]) this.materials[n].envMapIntensity = 1.6;
    }
    // the sky is blue, and blue light on pure gold metal reads olive: give it a warm glow
    for (const n of ["PV_GoldBody", "PV_GoldDark", "PV_GoldBelly", "PV_GoldBright"]) {
      const m = this.materials[n];
      if (!m) continue;
      m.metalness = 0.82;
      m.roughness = Math.max(m.roughness, 0.26);
      m.envMapIntensity = 1.5;
      m.emissive.set("#7a4500");
      m.emissiveIntensity = 0.55;
    }
    // chrome: keep it bright under a blue sky instead of going dark grey
    for (const n of ["PV_SilverBody", "PV_SilverDark", "PV_SilverBelly", "PV_SilverBright"]) {
      const m = this.materials[n];
      if (!m) continue;
      m.metalness = 0.85;
      m.roughness = Math.max(m.roughness, 0.22);
      m.envMapIntensity = 1.8;
      m.emissive.set("#3c4656");
      m.emissiveIntensity = 0.45;
    }
    if (this.materials.PS_GoldCloth) {
      this.materials.PS_GoldCloth.emissive.set("#6a4200");
      this.materials.PS_GoldCloth.emissiveIntensity = 0.35;
    }
    if (this.materials.PS_BeeWing) this.materials.PS_BeeWing.depthWrite = false;
    if (this.materials.PS_Glass) {
      this.materials.PS_Glass.transparent = true;
      this.materials.PS_Glass.opacity = 0.22;
      this.materials.PS_Glass.depthWrite = false;
      this.materials.PS_Glass.envMapIntensity = 2;
    }
    if (this.materials.PG_EyeWhite) this.materials.PG_EyeWhite.envMapIntensity = 1.4;
    if (this.materials.PG_Pupil) this.materials.PG_Pupil.envMapIntensity = 2.2;

    this.bones = {};
    this.model.traverse((o) => {
      if (o.isBone) this.bones[o.name] = o;
    });
    // rest pose, restored every frame so procedural poses (menu antics) never pile up
    this.rest = Object.values(this.bones).map((b) => [b, b.position.clone(), b.quaternion.clone(), b.scale.clone()]);
    this.modelRest = [this.model.position.clone(), this.model.quaternion.clone(), this.model.scale.clone()];

    // blob shadow for low quality (and to ground Pebble softly everywhere)
    this.blob = new THREE.Mesh(
      new THREE.PlaneGeometry(0.85, 0.85).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ map: shadowTexture(), transparent: true, depthWrite: false }),
    );
    this.blob.position.y = 0.012;
    this.blob.renderOrder = 3;
    this.root.add(this.blob);

    this.mixer = new THREE.AnimationMixer(this.model);
    this.actions = {};
    for (const clip of gltf.animations) {
      const a = this.mixer.clipAction(clip);
      if (ONE_SHOTS.has(clip.name)) {
        a.setLoop(THREE.LoopOnce, 1);
        a.clampWhenFinished = false;
      }
      this.actions[clip.name] = a;
    }
    this.closedLid = this.findClosedLid(gltf.animations);
    this.current = null;
    this.state = "Idle";
    this.oneShot = null;
    this.yaw = 0;
    this.targetYaw = 0;
    this.idleTime = 0;
    this.nextIdleTrick = 5 + Math.random() * 4;
    this.shiverTime = 0;
    this.blinkT = -1;
    this.nextBlink = 2 + Math.random() * 3;
    this.lean = new THREE.Vector2();
    this.prevVel = new THREE.Vector2();
    this.hat = false;
    this.play("Idle", 0);
  }

  findClosedLid(clips) {
    const idle = clips.find((c) => c.name === "Idle");
    const out = {};
    if (!idle) return out;
    for (const tr of idle.tracks) {
      const m = tr.name.match(/^(lid[LR])\.quaternion$/);
      if (!m) continue;
      let best = null;
      let bestW = 2;
      for (let i = 0; i < tr.values.length; i += 4) {
        const w = Math.abs(tr.values[i + 3]);
        if (w < bestW) {
          bestW = w;
          best = new THREE.Quaternion(tr.values[i], tr.values[i + 1], tr.values[i + 2], tr.values[i + 3]);
        }
      }
      if (best) out[m[1]] = best;
    }
    return out;
  }

  setSkin(id) {
    const skin = SKINS.find((s) => s.id === id) || SKINS[0];
    for (const name of ALL_ACCESSORIES) {
      const node = this.accessories[name];
      if (node) node.visible = skin.accessories.includes(name);
    }
    const body = this.materials.PG_Body;
    const back = skin.tint?.back || [1, 1, 1];
    const belly = skin.tint?.belly || [1, 1, 1];
    if (body?.userData.tintBack) {
      body.userData.tintBack.value.setRGB(...back);
      body.userData.tintBelly.value.setRGB(...belly);
    }
    if (this.materials.PG_Dark) this.materials.PG_Dark.color.copy(NAVY).multiply(new THREE.Color(...back));
    for (const o of this.bodyMeshes) {
      const base = o.userData.baseMat;
      const want = skin.swap?.[base.name];
      o.material = (want && this.materials[want]) || base;
    }
    this.hat = !!skin.hat;
    this.skinPose = skin.pose || null;
    this.skin = skin.id;
    this.skinDef = skin;
  }

  play(name, fade = 0.22, timeScale = 1) {
    const next = this.actions[name];
    if (!next) return;
    next.timeScale = timeScale;
    if (this.current === next) return;
    next.reset();
    next.enabled = true;
    next.setEffectiveWeight(1);
    next.play();
    if (this.current && fade > 0) this.current.crossFadeTo(next, fade, false);
    else if (this.current) this.current.stop();
    this.current = next;
  }

  // One-shot reactions that interrupt the loop for a moment.
  react(name) {
    if (!this.actions[name]) return;
    this.oneShot = { name, t: this.actions[name].getClip().duration };
    this.play(name, 0.08);
    this.actions[name].reset().play();
  }

  /*
   * ctx: { vel: Vector2 (floe x/z), grounded, teeter, edge (distance to the nearest drop),
   *        slippery, falling, celebrate, menu, faceYaw (yaw that faces the camera),
   *        override (a clip to hold), spin (extra yaw, applied directly),
   *        after (called with the penguin once the frame's animation is applied) }
   */
  update(dt, ctx) {
    const speed = ctx.vel ? ctx.vel.length() : 0;
    let want = "Idle";
    let ts = 1;
    if (ctx.override) want = ctx.override;
    else if (ctx.falling) want = "Fall";
    else if (ctx.celebrate) want = "Celebrate";
    else if (ctx.teeter) want = "Wobble";
    else if (ctx.slippery && speed > 0.9) want = "Slip";
    else if (speed > 1.9) want = "Slide";
    else if (speed > 0.2) {
      want = "Walk";
      ts = THREE.MathUtils.clamp(speed / 0.6, 0.7, 2.3);
    } else if (ctx.edge !== undefined && ctx.edge < 0.22) want = "Nervous";

    // sudden change of direction makes Pebble slip for a moment
    if (ctx.vel && !ctx.falling) {
      const dv = this.prevVel.distanceTo(ctx.vel) / Math.max(dt, 1e-3);
      if (dv > 9 && speed > 0.8 && want !== "Slide") want = "Slip";
      this.prevVel.copy(ctx.vel);
    }

    // idle personality: glance around now and then, shiver if left alone a long time
    if (ctx.override) {
      this.idleTime = 0;
      this.shiverTime = 0;
    } else if (want === "Idle") {
      this.idleTime += dt;
      if (this.shiverTime > 0) {
        this.shiverTime -= dt;
        want = "Shiver";
      } else if (!this.oneShot && this.idleTime > this.nextIdleTrick) {
        if (this.idleTime > 16 && Math.random() < 0.5) {
          this.shiverTime = 2.4;
          want = "Shiver";
        } else {
          this.react("LookAround");
        }
        this.idleTime = Math.min(this.idleTime, 18);
        this.nextIdleTrick = this.idleTime + 5 + Math.random() * 5;
      }
    } else {
      this.idleTime = 0;
      this.nextIdleTrick = 5 + Math.random() * 4;
      this.shiverTime = 0;
    }

    if (this.oneShot) {
      this.oneShot.t -= dt;
      const keep = this.oneShot.t > 0 && (want === "Idle" || want === "Nervous" || this.oneShot.name === "Hop") && !ctx.falling;
      if (!keep) this.oneShot = null;
    }
    if (!this.oneShot) this.play(want, want === "Fall" ? 0.1 : 0.22, ts);
    else if (this.current) this.current.timeScale = 1;
    this.state = this.oneShot ? this.oneShot.name : want;

    // facing: into the direction of travel, otherwise turn back toward the camera
    if (speed > 0.25 && !ctx.falling) this.targetYaw = Math.atan2(ctx.vel.x, ctx.vel.y);
    else if (!ctx.falling && (want === "Idle" || ctx.menu)) this.targetYaw = ctx.faceYaw ?? 0;
    let d = this.targetYaw - this.yaw;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    this.yaw += d * Math.min(1, dt * (speed > 0.25 ? 9 : 3));
    this.pivot.rotation.y = this.yaw + (ctx.spin || 0);

    // lean against acceleration, a little top-heavy wobble
    const leanTarget = ctx.lean || 0;
    this.lean.x += (leanTarget - this.lean.x) * Math.min(1, dt * 6);
    this.pivot.rotation.x = this.lean.x;

    this.restorePose();
    this.mixer.update(dt);

    // procedural blink on top of whatever is playing
    this.nextBlink -= dt;
    if (this.nextBlink <= 0 && this.blinkT < 0 && want !== "Fall") {
      this.blinkT = 0;
      this.nextBlink = 2 + Math.random() * 3.5;
    }
    if (this.blinkT >= 0) {
      this.blinkT += dt;
      const k = this.blinkT / 0.16;
      const v = k < 0.5 ? k * 2 : 2 - k * 2;
      for (const n of ["lidL", "lidR"]) {
        const b = this.bones[n];
        if (b && this.closedLid[n]) b.quaternion.slerp(this.closedLid[n], Math.max(0, Math.min(1, v)));
      }
      if (k >= 1) this.blinkT = -1;
    }
    // hats would poke through Pebble's head tuft, so tuck it away
    if (this.bones.tuft) this.bones.tuft.scale.setScalar(this.hat ? 0.001 : 1);
    if (this.skinPose) this.applySkinPose(this.skinPose);
    ctx.after?.(this);
  }

  // A skin's held expression (zombie droop, alien eyes...), on top of the animation.
  applySkinPose({ eyes, lids, jaw, brows, head, fat }) {
    const b = this.bones;
    // a rounder belly (sumo); the head keeps its size
    if (fat && b.chest) {
      const sx = 1 + fat;
      const sy = 1 + fat * 0.25;
      b.chest.scale.x *= sx;
      b.chest.scale.y *= sy;
      b.chest.scale.z *= sx;
      if (b.head) b.head.scale.set(b.head.scale.x / sx, b.head.scale.y / sy, b.head.scale.z / sx);
      if (b.hips) {
        b.hips.scale.x *= 1 + fat * 0.5;
        b.hips.scale.z *= 1 + fat * 0.5;
      }
    }
    if (eyes) {
      const [l, r] = Array.isArray(eyes) ? eyes : [eyes, eyes];
      if (b.eyeL) b.eyeL.scale.multiplyScalar(l);
      if (b.eyeR) b.eyeR.scale.multiplyScalar(r);
    }
    if (lids) this.setLids(lids);
    if (jaw && b.jaw) b.jaw.quaternion.premultiply(_q.setFromEuler(_e.set(jaw * 1.6, 0, 0)));
    if (brows) {
      for (const [n, s] of [["browL", 1], ["browR", -1]]) {
        if (!b[n]) continue;
        b[n].position.y += brows[0];
        b[n].quaternion.premultiply(_q.setFromEuler(_e.set(0, 0, brows[1] * s)));
      }
    }
    if (head && b.head) b.head.quaternion.premultiply(_q.setFromEuler(_e.set(0, 0, head)));
  }

  restorePose() {
    for (const [b, p, q, s] of this.rest) {
      b.position.copy(p);
      b.quaternion.copy(q);
      b.scale.copy(s);
    }
    const [p, q, s] = this.modelRest;
    this.model.position.copy(p);
    this.model.quaternion.copy(q);
    this.model.scale.copy(s);
  }

  // Slerps the eyelids toward closed: 0 open, 1 shut.
  setLids(l, r = l) {
    for (const [n, v] of [["lidL", l], ["lidR", r]]) {
      const b = this.bones[n];
      if (b && this.closedLid[n] && v > 0) b.quaternion.slerp(this.closedLid[n], Math.min(1, v));
    }
  }

  setShadow(visible, opacity = 1) {
    this.blob.visible = visible;
    this.blob.material.opacity = opacity;
  }
}
