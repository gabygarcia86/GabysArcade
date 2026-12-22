/*
 * Characters. Every model is one skinned mesh whose bones are its parts, and all motion is
 * worked out here: walking, sitting, typing, sleeping, dancing, talking and looking around.
 */
import * as THREE from "three";
import { skinned, model } from "../core/assets.js";
import { materials } from "../core/materials.js";
import { clamp, damp, dampAngle, wrap, rand } from "../core/util.js";
import { resolve, isFree } from "../world/collision.js";

const HAIR = ["HairQuiff", "HairBob", "HairBald", "HairBun"];
const EXTRAS = ["Glasses", "Moustache", "Cap", "PaperHat", "PartyHat", "BoxerL", "BoxerR", "Tie", "Badge", "Watch"];
const SKINS = ["#f1c19c", "#dca278", "#b87a50", "#8a5636", "#5f3a25", "#f6d3b8"];
const HAIRS = ["#2a1b12", "#4b2e1a", "#7a4a22", "#c18f48", "#8d8d90", "#171516", "#9c4420"];
const SHIRTS = ["#e9eef6", "#a9c4ee", "#f3d9c9", "#c9e2d0", "#d8cdee", "#f2e2a8", "#b7c3cf", "#e6b9b9"];
const PANTS = ["#262c3a", "#3a332d", "#4b4f58", "#1d2430", "#59493a"];
const TIES = ["#c22a36", "#1f5f8f", "#2f7a4d", "#d98a1f", "#6a3d94", "#22262e"];

/** A look for the employee model. `wear` lists extra parts. */
export function look({ hair = "HairQuiff", wear = ["Tie", "Badge"], ...colors } = {}) {
  const c = { Skin: SKINS[0], Hair: HAIRS[0], Shirt: SHIRTS[0], Pants: PANTS[0], Tie: TIES[0], Shoe: "#241c18", Sock: "#e8e8e8", ...colors };
  c.Hips ??= c.Pants;
  return { hide: [...HAIR.filter((h) => h !== hair), ...EXTRAS.filter((e) => !wear.includes(e))], colors: c };
}

/** The player's own character: the runner on the game's icon. */
export const PLAYER_LOOK = look({ hair: "HairQuiff", wear: ["Tie", "Badge", "Glasses", "Watch"], Skin: "#f0bd95", Hair: "#4a2c1a", Shirt: "#a9c4ee", Pants: "#232937", Tie: "#b5202e" });

/** A fixed cast, so meshes can be shared between rooms. */
export const CAST = Array.from({ length: 14 }, (_, i) => look({
  hair: HAIR[(i * 3 + (i >> 2)) % 4],
  wear: ["Badge", ...(i % 3 !== 1 ? ["Tie"] : []), ...(i % 3 === 0 ? ["Glasses"] : []), ...(i % 5 === 2 ? ["Moustache"] : [])],
  Skin: SKINS[(i * 5 + 1) % 6], Hair: HAIRS[(i * 4 + 2) % 7], Shirt: SHIRTS[(i * 3 + 1) % 8], Pants: PANTS[(i * 2) % 5], Tie: TIES[(i * 5 + 1) % 6],
}));

/** The same people in underwear covered in staplers, coffee and spreadsheets. */
export const BOXER_CAST = ["#f4f0ff", "#ffe37a", "#9fe0ff", "#ffb3c7", "#b9f0b0", "#ffc48a"].map((cloth, i) => {
  const base = CAST[(i * 2 + 1) % CAST.length];
  const skin = base.colors.Skin;
  return { hide: [...base.hide.filter((h) => !["BoxerL", "BoxerR", "Tie"].includes(h)), "Badge"].filter((h, k, a) => a.indexOf(h) === k), colors: { ...base.colors, Pants: skin, Hips: cloth, Boxer: cloth, Dots: ["#c22a36", "#1f5f8f", "#2f7a4d"][i % 3], Sock: ["#22262e", "#b5202e", "#1f5f8f"][i % 3] } };
});

const HEADS = ["Screen", "Toaster", "Dome", "File"];
const GEAR = ["Tie", "Badge", "Key", "Antenna", "RabbitEars", "Headset", "Toupee", "Moustache"];
/** A look for the robot model: one head, plus extras from GEAR. */
export function robotLook({ head = "Screen", wear = ["Badge"], ...colors } = {}) {
  return { head, hide: [...HEADS.filter((h) => h !== head).map((h) => `Head${h}`), ...GEAR.filter((e) => !wear.includes(e))], colors: { Shell: "#6fb3c9", Trim: "#f3efe4", Eye: "#59d8ff", Tie: "#c22a36", ...colors } };
}
/** The robots of The Office Cameo. */
export const ROBOTS = [
  ["Screen", "#5fa9c4", "#59d8ff", ["Badge", "Tie", "RabbitEars"], "#c22a36"], ["Toaster", "#d9574a", "#ffd257", ["Badge"]], ["File", "#8fa36a", "#2f6fd0", ["Badge", "Antenna"]],
  ["Dome", "#e0a63a", "#59d8ff", ["Tie", "Antenna"], "#22262e"], ["Screen", "#c9cdd3", "#8dff9a", ["Badge"]], ["File", "#7d86a8", "#d0482d", ["Tie"], "#d98a1f"],
  ["Toaster", "#4f9a80", "#8dff9a", ["Badge", "Tie"], "#6a3d94"], ["Dome", "#b46a9c", "#ffe27a", ["Badge", "Antenna"]], ["Screen", "#e58a4a", "#ffe27a", ["Tie", "RabbitEars"], "#1f5f8f"],
  ["File", "#c9a27a", "#22262e", ["Badge"]], ["Toaster", "#5a6f9e", "#59d8ff", ["Badge", "Tie"], "#2f7a4d"], ["Dome", "#6fae5c", "#ff8a5a", ["Badge"]],
].map(([head, Shell, Eye, wear, Tie = "#c22a36"]) => robotLook({ head, wear, Shell, Eye, Tie }));

const ease = (p, name, rx, ry, rz, k) => { const b = p[name]; if (!b) return; b.rotation.x += (rx - b.rotation.x) * k; b.rotation.y += (ry - b.rotation.y) * k; b.rotation.z += (rz - b.rotation.z) * k; };

export class Actor {
  constructor(room, kind, o = {}) {
    this.room = room; this.kind = kind;
    const m = model(kind);
    const opts = { hide: o.look?.hide, colors: { ...o.look?.colors, ...o.colors } };
    if (kind === "ghost" || o.ghost) opts.material = materials.ghost;
    this.obj = skinned(kind, opts);
    this.parts = this.obj.userData.parts;
    this.mesh = this.obj.userData.mesh;
    this.scale = o.scale || 1;
    this.obj.scale.setScalar(this.scale);
    this.x = o.x || 0; this.y = o.y || 0; this.z = o.z || 0; this.ry = o.ry || 0;
    this.pose = o.pose || "stand";
    this.mood = o.mood || "";
    this.phase = Math.random() * 10;
    this.speed = 0;
    this.radius = (o.radius ?? Math.min(0.6, Math.max(m.box.max.x - m.box.min.x, 0.3) / 2)) * this.scale;
    this.height = m.box.max.y * this.scale;
    this.hip = (m.parts.find((p) => p.name === "LegL")?.pivot.y || 0);
    this.seat = o.seat ?? 0.5;
    this.talk = 0; this.blink = rand(1, 5); this.lean = 0;
    this.headKind = kind === "office_robot" ? o.look?.head || "Screen" : null; // which of its heads a robot wears
    if (this.headKind || kind === "coffee_bot") { this.voice = "robot"; this.pitch = rand(0.8, 1.35); }
    if (this.headKind) this.neck = Math.PI; // its head can turn all the way round
    this.roll = 0;
    this.lookAt = null; // null, "player" or {x, y, z}
    this.headYaw = 0; this.headPitch = 0;
    if (o.solid !== false) { this.body = { x: this.x, z: this.z, r: this.radius, y0: this.y, y1: this.y + this.height, noStand: true, actor: this }; room.colliders.push(this.body); }
    room.group.add(this.obj);
    this.place();
    this.animate(1, 0);
  }
  place() {
    this.obj.position.set(this.x, this.y, this.z);
    this.obj.rotation.y = this.ry;
    if (this.body) { this.body.x = this.x; this.body.z = this.z; this.body.y0 = this.y; this.body.y1 = this.y + this.height; }
  }
  set visible(v) { this.obj.visible = v; if (this.body) this.body.off = !v; }
  get visible() { return this.obj.visible; }
  /** Distance to the player on the floor. */
  get range() { const p = this.room.p; return Math.hypot(p.x - this.x, p.z - this.z); }
  face(x, z, dt = 1, rate = 6) { this.ry = dampAngle(this.ry, Math.atan2(x - this.x, z - this.z), dt === 1 ? 1e3 : rate, dt); }
  /** One step towards a point. Returns true when there, or when stuck. */
  step(x, z, speed, dt, stop = 0.15) {
    const dx = x - this.x, dz = z - this.z, d = Math.hypot(dx, dz);
    if (d < stop) { this.speed = damp(this.speed, 0, 12, dt); return true; }
    const m = Math.min(d, speed * dt);
    const p = { x: this.x + (dx / d) * m, z: this.z + (dz / d) * m };
    if (this.body) this.body.off = true;
    resolve(this.room.colliders, p, this.radius, this.y, this.y + Math.min(this.height, 1.6), 0.12);
    if (this.body) this.body.off = false;
    const moved = Math.hypot(p.x - this.x, p.z - this.z);
    this.stuck = moved < m * 0.3 ? (this.stuck || 0) + dt : 0;
    this.x = p.x; this.z = p.z;
    this.face(x, z, dt, 8);
    this.speed = speed;
    return this.stuck > 0.5;
  }
  /** Walk to random free places, with pauses. */
  wander(speed, dt, pause = 1.5) {
    if (this.rest > 0) { this.rest -= dt; this.speed = damp(this.speed, 0, 10, dt); return; }
    if (!this.goal) this.goal = this.room.freePoint(this.radius + 0.1);
    if (this.step(this.goal.x, this.goal.z, speed, dt)) { this.goal = null; this.stuck = 0; this.rest = Math.random() * pause; }
  }
  say(text, opts = {}) { this.room.say(this, text, opts); }

  update(dt, t) {
    const p = this.parts, k = 1 - Math.exp(-10 * dt);
    // look towards something
    let hy = 0, hp = 0;
    const target = this.lookAt === "player" ? { x: this.room.p.x, y: this.room.p.y + 1.55, z: this.room.p.z } : this.lookAt;
    if (target) {
      const dx = target.x - this.x, dz = target.z - this.z, d = Math.hypot(dx, dz);
      hy = wrap(Math.atan2(dx, dz) - this.ry);
      hy = Math.abs(hy) > (this.neck || 1.7) ? 0 : clamp(hy, -(this.neck || 1.25), this.neck || 1.25);
      hp = clamp(-Math.atan2(target.y - (this.y + this.height * 0.88), Math.max(d, 0.3)), -0.6, 0.6);
    }
    this.headYaw = damp(this.headYaw, hy, this.headRate || 6, dt);
    this.headPitch = damp(this.headPitch, hp, this.headRate || 6, dt);
    this.talk = Math.max(0, this.talk - dt);
    this.blink -= dt;
    if (this.blink < -0.12) this.blink = rand(1.5, 5);
    this.animate(k, t + this.phase, dt);
    this.place();
  }

  animate(k, t, dt = 0) {
    const p = this.parts;
    const pose = this.speed > 0.15 && this.pose === "stand" ? (this.speed > 2.3 ? "run" : "walk") : this.pose;
    const stride = Math.max(0.5, this.speed) * (this.kind === "chicken" ? 8 : this.kind === "penguin" ? 6 : 3.1) / Math.sqrt(this.scale);
    const w = t * stride;
    const body = p.Body;
    let by = 0, bx = 0, bz = 0, lift = 0, headX = this.headPitch, headZ = 0;
    const biped = !!p.ShinL || this.kind === "mannequin";
    if (biped) {
      const A = (l, r, fl, fr, oL = 0.07, oR = 0.07) => { ease(p, "ArmL", l, 0, oL, k); ease(p, "ArmR", r, 0, -oR, k); ease(p, "ForeL", fl, 0, 0, k); ease(p, "ForeR", fr, 0, 0, k); };
      const L = (l, r, sl, sr) => { ease(p, "LegL", l, 0, 0, k); ease(p, "LegR", r, 0, 0, k); ease(p, "ShinL", sl, 0, 0, k); ease(p, "ShinR", sr, 0, 0, k); };
      const sit = () => { L(-1.5, -1.5, 1.5, 1.5); lift = this.seat / this.scale - this.hip + 0.06; };
      switch (pose) {
        case "walk": { const s = Math.sin(w), c = Math.cos(w); A(-s * 0.55, s * 0.55, -0.25, -0.25); L(s * 0.6, -s * 0.6, Math.max(0, c) * 0.7, Math.max(0, -c) * 0.7); lift = Math.abs(s) * -0.025; by = s * 0.06; break; }
        case "run": { const s = Math.sin(w * 0.9), c = Math.cos(w * 0.9); A(-s * 1.1, s * 1.1, -1.5, -1.5, 0.15, 0.15); L(s * 1.05, -s * 1.05, Math.max(0, c) * 1.5 + 0.2, Math.max(0, -c) * 1.5 + 0.2); lift = Math.abs(c) * 0.06; bx = 0.18; by = s * 0.14; break; }
        case "sit": sit(); A(-0.5, -0.5, -0.9, -0.9); bx = Math.sin(t * 1.1) * 0.015; break;
        case "type": sit(); A(-0.75 + Math.sin(t * 14) * 0.05, -0.75 + Math.sin(t * 14 + 2) * 0.05, -0.75 + Math.sin(t * 11) * 0.1, -0.75 + Math.sin(t * 13) * 0.1, 0.02, 0.02); bx = 0.06; break;
        case "sleep": sit(); A(-1.25, -1.3, -0.5, -0.45, 0.4, 0.35); bx = 0.62 + Math.sin(t * 1.3) * 0.03; headX = 0.35; headZ = 0.3; break;
        case "dance": { const s = Math.sin(t * 6.3), c = Math.cos(t * 6.3); A(-2.2 - s * 0.7, -2.2 + s * 0.7, -0.6, -0.6, 0.35, 0.35); L(-Math.max(0, s) * 0.8, -Math.max(0, -s) * 0.8, Math.max(0, s) * 1.1, Math.max(0, -s) * 1.1); bz = s * 0.12; by = c * 0.25; lift = Math.abs(s) * 0.06; headZ = -s * 0.15; break; }
        case "cheer": { const s = Math.sin(t * 9); A(-2.8 + s * 0.2, -2.8 - s * 0.2, -0.2, -0.2, 0.35, 0.35); L(0, 0, 0, 0); lift = Math.max(0, Math.sin(t * 9)) * 0.16; break; }
        case "scream": { const s = Math.sin(t * 26) * 0.12; A(-2.3 + s, -2.3 - s, -0.9, -0.9, 0.5, 0.5); L(0, 0, 0, 0); bx = 0.12 + Math.sin(t * 22) * 0.03; lift = Math.abs(Math.sin(t * 11)) * 0.05; break; }
        case "point": A(0.05, -1.45, -0.1, -0.05, 0.07, 0.05); L(0, 0, 0, 0); break;
        case "wave": A(0.05, -2.7, -0.15, -0.3 + Math.sin(t * 9) * 0.5, 0.07, 0.35); L(0, 0, 0, 0); break;
        case "carry": A(-1.15, -1.15, -0.5, -0.5, -0.05, -0.05); L(0, 0, 0, 0); if (this.speed > 0.15) { const s = Math.sin(w); L(s * 0.6, -s * 0.6, Math.max(0, Math.cos(w)) * 0.8, Math.max(0, -Math.cos(w)) * 0.8); } break;
        case "wheel": { const s = Math.sin(t * 9), c = Math.cos(t * 9); A(-s * 1.0, s * 1.0, -1.4, -1.4, 0.12, 0.12); L(s * 0.9, -s * 0.9, Math.max(0, c) * 1.3 + 0.2, Math.max(0, -c) * 1.3 + 0.2); bx = 0.2; lift = Math.abs(c) * 0.04; break; }
        case "throw": { const u = this.throwT || 0; A(-0.2, -2.6 + u * 2.2, -0.4, -1.3 + u, 0.1, 0.15); L(0, 0, 0, 0); by = -0.3 + u * 0.5; break; }
        case "shrug": A(-0.5, -0.5, -1.2, -1.2, 0.45, 0.45); L(0, 0, 0, 0); break;
        case "free": break; // a room animates this one itself
        default: { const s = Math.sin(t * 1.4); A(0.02 + s * 0.02, 0.02 - s * 0.02, -0.12, -0.12); L(0, 0, 0, 0); bx = s * 0.008; }
      }
      if (this.mood === "angry") { ease(p, "BrowL", 0, 0, 0.45, 1); ease(p, "BrowR", 0, 0, -0.45, 1); }
      else if (this.mood === "worried") { ease(p, "BrowL", 0, 0, -0.35, 1); ease(p, "BrowR", 0, 0, 0.35, 1); }
      if (p.Mouth) { const open = this.talk > 0 ? 0.6 + Math.abs(Math.sin(t * 17) * Math.sin(t * 7.3)) * 2.2 : pose === "scream" ? 2.6 : 1; p.Mouth.scale.y += (open - p.Mouth.scale.y) * Math.min(1, k * 3); }
    } else {
      // animals and everything else
      const moving = this.speed > 0.1, s = Math.sin(w), c = Math.cos(w);
      const talkBob = this.talk > 0 ? Math.sin(t * 19) * 0.07 : 0;
      switch (this.kind) {
        case "chicken": ease(p, "LegL", moving ? s * 0.9 : 0, 0, 0, 1); ease(p, "LegR", moving ? -s * 0.9 : 0, 0, 0, 1); { const f = this.flap ? Math.abs(Math.sin(t * 24)) * 1.3 : 0.05; ease(p, "ArmL", 0, 0, f, 1); ease(p, "ArmR", 0, 0, -f, 1); } headX += moving ? c * 0.15 : this.peck ? Math.max(0, Math.sin(t * 5)) * 0.9 : 0; bz = moving ? s * 0.1 : 0; lift = moving ? Math.abs(s) * 0.02 : 0; break;
        case "penguin": ease(p, "LegL", moving ? s * 0.5 : 0, 0, 0, 1); ease(p, "LegR", moving ? -s * 0.5 : 0, 0, 0, 1); bz = moving ? s * 0.14 : 0; { const f = this.flap ? 0.5 + Math.sin(t * 14) * 0.4 : 0.08; ease(p, "ArmL", 0, 0, f, k); ease(p, "ArmR", 0, 0, -f, k); } break;
        case "dino": ease(p, "LegL", moving ? s * 0.55 : 0, 0, 0, 1); ease(p, "LegR", moving ? -s * 0.55 : 0, 0, 0, 1); bz = moving ? s * 0.09 : Math.sin(t * 1.8) * 0.02; ease(p, "ArmL", -0.4 + Math.sin(t * 5) * 0.2, 0, 0.1, k); ease(p, "ArmR", -0.4 - Math.sin(t * 5) * 0.2, 0, -0.1, k); if (p.Jaw) p.Jaw.rotation.x = this.talk > 0 ? 0.15 + Math.abs(Math.sin(t * 12)) * 0.35 : 0.02; headX += Math.sin(t * 2.2) * 0.04; lift = moving ? Math.abs(s) * 0.04 : 0; break;
        case "hamster": ease(p, "ArmL", -1 + Math.sin(t * 9) * 0.2, 0, 0.1, k); ease(p, "ArmR", -1 - Math.sin(t * 9) * 0.2, 0, -0.1, k); headX += Math.sin(t * 2) * 0.05 + talkBob; bx = 0.04; break;
        case "ghost": lift = 0.12 + Math.sin(t * 1.7) * 0.07; ease(p, "ArmL", -0.7 + Math.sin(t * 2) * 0.2, 0, 0.3, k); ease(p, "ArmR", -0.7 - Math.sin(t * 2) * 0.2, 0, -0.3, k); bz = Math.sin(t * 1.1) * 0.05; bx = -0.05 + talkBob; by = this.headYaw * 0.8; break;
        case "spider": { for (let i = 0; i < 4; i++) { const o = i * 1.7, sw = moving ? Math.sin(w * 1.4 + o) * 0.35 : Math.sin(t * 1.2 + o) * 0.04, up = moving ? Math.max(0, Math.cos(w * 1.4 + o)) * 0.25 : 0; const curl = this.curl || 0; if (p[`LegL${i}`]) p[`LegL${i}`].rotation.set(0, sw, up + curl); if (p[`LegR${i}`]) p[`LegR${i}`].rotation.set(0, -sw, -up - curl); } lift = Math.sin(t * 2) * 0.02; break; }
        case "duck": bz = moving ? Math.sin(w * 1.5) * 0.13 : 0; headX += talkBob * 2; lift = moving ? Math.abs(Math.cos(w * 1.5)) * 0.04 : 0; break;
        case "coffee_bot": { // two driven wheels, so it leans a little when it sets off
          this.roll = (this.roll + (this.speed * dt) / 0.165) % (Math.PI * 2);
          if (p.WheelL) { p.WheelL.rotation.x = this.roll; p.WheelR.rotation.x = this.roll; }
          bx = moving ? 0.035 : 0; headX += moving ? 0.08 + Math.sin(t * 5) * 0.03 : Math.sin(t * 1.3) * 0.08; headZ = this.talk > 0 ? Math.sin(t * 11) * 0.12 : Math.sin(t * 0.9) * 0.06;
          if (p.Eye) p.Eye.scale.y = this.blink < 0 ? 0.1 : 1;
          break;
        }
        case "bear": headZ = Math.sin(t * 0.7) * 0.05; break;
        case "creature": lift = Math.sin(t * 0.9) * 0.04; ease(p, "ArmL", -0.5 + Math.sin(t * 0.8) * 0.1, 0, 0.1, k); ease(p, "ArmR", -0.5 - Math.sin(t * 0.8) * 0.1, 0, -0.1, k); if (p.Mouth) p.Mouth.scale.y = this.talk > 0 ? 1 + Math.abs(Math.sin(t * 9)) * 1.4 : 1; break;
      }
    }
    if (body) {
      const r = body.userData.rest.p;
      body.position.y += (r.y + lift - body.position.y) * (pose === "run" || pose === "wheel" ? 1 : k);
      body.rotation.x += (bx + this.lean - body.rotation.x) * k; body.rotation.y += (by - body.rotation.y) * k; body.rotation.z += (bz - body.rotation.z) * k;
    }
    const head = p.Head;
    if (head && this.pose !== "free") head.rotation.set(head.rotation.x + (headX - head.rotation.x) * k, this.headYaw, head.rotation.z + (headZ - head.rotation.z) * k, "YXZ");
    const shut = this.blink < 0 || pose === "sleep" || this.shut;
    for (const n of ["LidL", "LidR", "Lid"]) if (p[n]) { p[n].scale.setScalar(shut ? 1 : 0.001); }
    if (this.headKind) this.robotFace(k, t, shut);
    if (this.wink !== undefined && p.LidL) p.LidL.scale.setScalar(this.wink || shut ? 1 : 0.001);
  }
  /** Each head has its own eyes and mouth: glowing bars, toast that pops up, an eye on a rail, a drawer. */
  robotFace(k, t, shut) {
    const p = this.parts, eyes = p[`Eyes${this.headKind}`], mouth = p[`Mouth${this.headKind}`], q = Math.min(1, k * 3);
    const said = this.talk > 0 ? Math.abs(Math.sin(t * 17) * Math.sin(t * 7.3)) : 0;
    if (eyes) eyes.scale.y += ((shut ? 0.1 : this.mood === "worried" ? 1.3 : this.mood === "angry" ? 0.55 : 1) - eyes.scale.y) * q;
    if (this.headKind === "Dome" && eyes) eyes.rotation.y += ((this.lookAt || shut ? 0 : Math.sin(t * 0.9) * 0.55) - eyes.rotation.y) * k;
    if (mouth && this.headKind === "File") mouth.position.z += (mouth.userData.rest.p.z + said * 0.075 - mouth.position.z) * q;
    else if (mouth) mouth.scale.y += (1 + said * (this.headKind === "Screen" ? 3 : 0.7) - mouth.scale.y) * q;
    if (p.Toast) p.Toast.position.y += (p.Toast.userData.rest.p.y - 0.045 + (this.talk > 0 ? 0.045 + said * 0.05 : 0) - p.Toast.position.y) * q;
    if (p.Key && this.pose !== "sleep") p.Key.rotation.z = t * (this.wound > 0 ? 14 : 1.4);
  }
  free(r = this.radius) { return isFree(this.room.colliders.filter((c) => c !== this.body), this.x, this.z, r); }
}
