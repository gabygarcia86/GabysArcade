/* An animated model: plays its clips with soft changes, flashes when hit, and appears or dissolves. */
import { T, forget, surface } from "../core/gfx.js";
import { make, get, parts } from "../core/assets.js";
import { FORMS, WEAPONS } from "../config.js";
export class Actor {
  constructor(name, o = {}) {
    this.name = name; this.root = make(name, { char: 1, ...o }); this.mats = this.root.userData.mats; this.mixer = new T.AnimationMixer(this.root); this.acts = {}; for (const c of o.clips || this.root.userData.clips) this.acts[c.name] = this.mixer.clipAction(c); this.now = null; this.flashT = 0; this.cut = 0; this.cutTo = 0; this.cutV = 2; this.bones = {}; this.root.traverse((b) => { if (b.isBone || !b.isMesh) this.bones[b.name] = b; });
  }
  has(n) { return !!this.acts[n]; }
  play(n, { fade = 0.16, once = false, speed = 1, hold = true, again = false } = {}) {
    const a = this.acts[n]; if (!a) return 0; if (this.now === n && !again) { a.timeScale = speed; return a.getClip().duration / speed; } const old = this.acts[this.now]; a.reset(); a.setLoop(once ? T.LoopOnce : T.LoopRepeat, Infinity); a.clampWhenFinished = hold; a.timeScale = speed; a.setEffectiveWeight(1); a.play(); if (old && old !== a) old.crossFadeTo(a, fade, false); this.now = n; return a.getClip().duration / speed;
  }
  flash(r = 1, g = 1, b = 1, t = 0.12) { this.flashC = [r, g, b]; this.flashT = this.flashL = t; }
  dissolve(to, v = 2) { this.cutTo = to; this.cutV = v; }
  uniform(k, v) { for (const m of this.mats) m.userData.uni[k].value = v; }
  update(dt) {
    this.mixer.update(dt); if (this.flashT > 0 || this.flashed) { this.flashT -= dt; const a = Math.max(0, this.flashT / this.flashL); for (const m of this.mats) m.userData.uni.uFlash.value.set(...this.flashC, a * 0.85); this.flashed = this.flashT > 0; }
    if (this.cut !== this.cutTo) { const d = this.cutTo - this.cut; this.cut += Math.sign(d) * Math.min(Math.abs(d), dt * this.cutV); this.uniform("uCut", this.cut); this.root.visible = this.cut < 1; }
  }
  dispose() { this.mixer.stopAllAction(); this.mixer.uncacheRoot(this.root); this.root.removeFromParent(); this.root.traverse((m) => m.isSkinnedMesh && m.skeleton?.dispose()); for (const m of this.mats) forget(m); }
}

// ---------------------------------------------------------------- Byte's screen: a face drawn on a small canvas
export class Face {
  constructor(color = 0x35e6ff) { const c = (this.c = document.createElement("canvas")); c.width = 256; c.height = 192; this.g = c.getContext("2d"); this.tex = new T.CanvasTexture(c); this.tex.colorSpace = T.SRGBColorSpace; this.tex.flipY = false; this.tex.anisotropy = 4; this.mat = new T.MeshBasicMaterial({ map: this.tex, color: new T.Color(1.35, 1.35, 1.35) }); this.color = new T.Color(color).getStyle(); this.mood = "happy"; this.blink = 2; this.look = 0; this.talk = 0; this.drawn = ""; }
  set(m, t = 0) { this.mood = m; this.moodT = t; }
  update(dt) { this.blink -= dt; if (this.moodT > 0 && (this.moodT -= dt) <= 0) this.mood = "happy"; if (this.blink < -0.12) this.blink = 1.6 + Math.random() * 3.4; if (this.talk > 0) this.talk -= dt; const k = `${this.mood}${this.blink < 0}${Math.round(this.look * 6)}${this.talk > 0 ? Math.floor(this.talk * 9) % 3 : ""}${this.mood === "load" ? Math.round((this.done || 0) * 25) : ""}`; if (k !== this.drawn) { this.drawn = k; this.draw(); } }
  draw() {
    const g = this.g; if (this.mood === "bsod" || this.mood === "load") return this.system(); const m = this.blink < 0 && !["hurt", "dead", "love", "strain", "dizzy", "sly", "tongue"].includes(this.mood) ? "blink" : this.mood, lx = this.look * 12, eye = (x, fn) => { g.save(); g.translate(x + lx, 82); fn(x < 128 ? -1 : 1); g.restore(); }; g.fillStyle = "#050b1c"; g.fillRect(0, 0, 256, 192); g.fillStyle = "rgba(255,255,255,.05)"; for (let y = 0; y < 192; y += 6) g.fillRect(0, y, 256, 2);
    g.fillStyle = g.strokeStyle = this.color; g.lineWidth = 13; g.lineCap = g.lineJoin = "round"; g.shadowColor = this.color; g.shadowBlur = 14; const oval = (w, h, y = 0) => { g.beginPath(); g.ellipse(0, y, w, h, 0, 0, 7); g.fill(); }, line = (...p) => { g.beginPath(); p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); }, arc = (r, a, b, y = 0) => { g.beginPath(); g.arc(0, y, r, a, b); g.stroke(); }, shine = () => { g.shadowBlur = 0; g.fillStyle = "#fff"; g.beginPath(); g.arc(-7, -13, 7, 0, 7); g.fill(); g.fillStyle = this.color; g.shadowBlur = 14; };
    const E = { happy: () => { oval(20, 30); shine(); }, blink: () => line([-18, 4], [18, 4]), wow: () => { oval(27, 36); shine(); }, angry: (s) => { oval(20, 24, 6); g.shadowBlur = 0; g.fillStyle = "#050b1c"; g.beginPath(); g.moveTo(-34, -34); g.lineTo(34, -34); g.lineTo(s < 0 ? 34 : -34, 2); g.lineTo(s < 0 ? -34 : 34, -16); g.fill(); }, hurt: (s) => line([-s * 16, -18], [s * 14, 2], [-s * 16, 22]), dead: () => { line([-16, -16], [16, 16]); line([16, -16], [-16, 16]); }, love: () => { g.beginPath(); g.moveTo(0, 26); g.bezierCurveTo(-44, -4, -20, -34, 0, -12); g.bezierCurveTo(20, -34, 44, -4, 0, 26); g.fill(); }, joy: () => arc(20, Math.PI * 1.1, Math.PI * 1.9, 14), sleepy: () => arc(18, 0.15 * Math.PI, 0.85 * Math.PI, -8), cool: () => { g.fillRect(-26, -14, 52, 24); }, sad: () => { oval(17, 24, 6); }, strain: (s) => line([-s * 16, -16], [s * 14, 2], [-s * 16, 20]), dizzy: (s) => { g.lineWidth = 8; g.beginPath(); for (let i = 0; i < 40; i++) { const r = 3 + i * 0.75, a = s * i * 0.42; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.stroke(); g.lineWidth = 13; }, tongue: (s) => (s < 0 ? oval(20, 28) : line([-18, 4], [18, -2])), sly: () => { oval(20, 24, 6); g.shadowBlur = 0; g.fillStyle = "#050b1c"; g.fillRect(-34, -34, 68, 34); g.fillStyle = this.color; g.fillRect(-26, -4, 52, 8); }, star: () => { g.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 13 : 32, a = (i * Math.PI) / 5 - Math.PI / 2; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.fill(); } }[m] || (() => oval(20, 30));
    eye(78, E); eye(178, E); g.save(); g.translate(128 + lx * 0.6, 140); if (this.talk > 0) oval(16, 6 + (Math.floor(this.talk * 9) % 3) * 6); else if (["happy", "joy", "love", "star", "blink", "cool"].includes(m)) { g.beginPath(); g.arc(0, -10, m === "joy" || m === "star" || m === "love" ? 26 : 19, 0.15 * Math.PI, 0.85 * Math.PI); g.stroke(); } else if (m === "wow") oval(10, 14); else if (m === "tongue") { g.beginPath(); g.arc(0, -10, 24, 0.1 * Math.PI, 0.9 * Math.PI); g.stroke(); g.shadowBlur = 0; g.fillStyle = "#ff6d9a"; g.beginPath(); g.roundRect(-2, 8, 24, 30, 12); g.fill(); } else if (m === "sly") { g.beginPath(); g.moveTo(-18, 6); g.quadraticCurveTo(8, 14, 24, -8); g.stroke(); } else if (m === "dizzy") line([-26, 4], [-13, -6], [0, 6], [13, -6], [26, 4]); else if (m === "sad" || m === "dead") { g.beginPath(); g.arc(0, 22, 19, 1.15 * Math.PI, 1.85 * Math.PI); g.stroke(); } else if (m === "hurt" || m === "strain") line([-22, 4], [-10, -6], [2, 6], [14, -6], [24, 4]); else line([-14, 2], [14, 2]); g.restore(); this.tex.needsUpdate = true;
  }
  // A crash, and starting up again. `done` goes from 0 to 1
  system() {
    const g = this.g; g.shadowBlur = 0; if (this.mood === "bsod") { g.fillStyle = "#1467d8"; g.fillRect(0, 0, 256, 192); g.fillStyle = "#fff"; g.font = "700 84px Arial"; g.textAlign = "left"; g.textBaseline = "middle"; g.fillText(":(", 26, 66); for (const [y, w] of [[118, 200], [138, 168], [158, 110]]) g.fillRect(28, y, w, 8); }
    else { g.fillStyle = "#050b1c"; g.fillRect(0, 0, 256, 192); g.strokeStyle = g.fillStyle = this.color; g.lineWidth = 8; g.beginPath(); g.roundRect(34, 112, 188, 34, 12); g.stroke(); g.fillRect(44, 122, 168 * (this.done || 0), 14); g.font = "700 46px Arial"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(`${Math.round((this.done || 0) * 100)}%`, 128, 70); } this.tex.needsUpdate = true;
  }
  dispose() { this.tex.dispose(); this.mat.dispose(); }
}
// ---------------------------------------------------------------- The hero
// The bones have z up and look along -y, other than the models. So a model that hangs on one is turned to match.
// GRIP is the middle of the right fist, seen from the wrist (hands() in make_characters.py)
const GRIP = [-0.005, -0.005, -0.06];
const QF = new T.Quaternion(), QA = new T.Quaternion(), QB = new T.Quaternion(), QH = new T.Quaternion(), X = new T.Vector3(1, 0, 0), Y = new T.Vector3(0, 1, 0), ID = new T.Quaternion(), ARM = new T.Quaternion().setFromEuler(new T.Euler(-0.5, 0.42, 0)), LEVEL = new Set(["idle", "idle2", "walk", "run", "jump", "fall", "land", "hurt", "dash", "hover", "wave", "scared", "shoot"]);
export class Hero {
  constructor(form = 0) { this.group = new T.Group(); this.aim = 0; this.kick = 0; this.idle = 0; this.lock = 0; this.spin = 0; this.lean = 0; this.squash = 0; this.pitch = 0; this.face = new Face(); this.setForm(form); this.setWeapon(0); }
  setForm(n) {
    const F = FORMS[n], w = this.weaponId ?? 0, old = this.actor; this.form = n; this.face.color = new T.Color(F.glow).getStyle(); this.face.drawn = ""; this.actor = new Actor(`character_${F.model}`, { face: this.face.mat, clips: get("character_byte")?.clips || [] }); this.actor.root.scale.setScalar(F.scale); this.group.add(this.actor.root); this.lock = 0; if (old) { this.actor.play("idle"); old.dispose(); this.setWeapon(w, true); this.setArmor(this.armor || 0); }
  }
  setWeapon(i, force) { if (i === this.weaponId && !force) return; this.weaponId = i; this.gun?.removeFromParent(); const g = (this.gun = make(`weapon_${WEAPONS[i].model}`)); g.rotation.x = Math.PI; g.position.set(...GRIP); g.scale.setScalar(1.25); this.actor.bones.handR?.add(g); this.muzzle = g.getObjectByName("muzzle") || g; }
  setArmor(n) { this.armor = n; for (const a of this.plates || []) a.removeFromParent(); this.plates = []; const c = this.actor.bones.chest; if (!c) return; for (let i = 1; i <= Math.min(3, n); i++) { const a = make(`armor_${i}`, { mat: { glow: 2.4 + (n > 3 ? 1.6 : 0) } }), p = new T.Group(); p.rotation.x = Math.PI / 2; p.add(a); c.add(p); this.plates.push(p); } }
  tip(out) { this.actor.root.updateWorldMatrix(true, true); return this.muzzle.getWorldPosition(out); }
  once(name, o = {}) { const d = this.actor.play(name, { once: true, again: true, fade: 0.08, ...o }); this.lock = o.lock ?? d * 0.8; return d; }
  // What to play follows from how the body moves
  move(dt, b, o = {}) {
    const a = this.actor, v = Math.hypot(b.vx, b.vz); this.lock = Math.max(0, this.lock - dt);
    if (this.lock <= 0) {
      if (b.dash > 0) a.play("dash", { fade: 0.05 }); else if (b.hovering || b.wind) a.play("hover"); else if (!b.ground && b.air > 0.07) { if (b.vy > 0.5) a.play(b.jumps >= 2 ? "double" : "jump", { once: true, fade: 0.08 }); else a.play("fall", { fade: 0.22 }); }
      else if (v > 4.6) a.play("run", { speed: Math.max(0.7, v / 7.6) * (o.back ? -1 : 1), fade: 0.12 }); else if (v > 0.35) a.play("walk", { speed: Math.max(0.6, v / 2.6) * (o.back ? -1 : 1), fade: 0.14 }); else { this.idle += dt; if (this.idle > 7) { this.idle = -2; this.once("idle2", { lock: 2.4, fade: 0.25 }); } else a.play("idle", { fade: 0.2 }); } if (v > 0.35 || !b.ground) this.idle = Math.min(this.idle, 0);
    }
    let turn = b.yaw - (this.yaw ?? b.yaw); turn = Math.atan2(Math.sin(turn), Math.cos(turn)); this.yaw = b.yaw; this.lean += ((dt ? turn / dt : 0) * -0.035 * Math.min(1, v / 6) - this.lean) * Math.min(1, dt * 9); this.squash += (0 - this.squash) * Math.min(1, dt * 11);
    this.group.position.set(b.x, b.y, b.z); this.group.rotation.set(0, b.yaw, Math.max(-0.35, Math.min(0.35, this.lean))); const q = 1 - this.squash, s = FORMS[this.form].scale; a.root.scale.set(s * (1 + this.squash * 0.5), s * q, s * (1 + this.squash * 0.5));
  }
  // After move: the arm with the gun, on top of whatever the body does. While he aims, the barrel points exactly there.
  // In every other clip where he holds it (LEVEL) it stays level, because the forearm makes up for how the body leans
  update(dt) {
    const a = this.actor, B = a.bones, arm = B.armR, f = B.foreR, h = B.handR, S = this.clipArm; if (S && S.of === a) { arm.quaternion.copy(S.arm); f.quaternion.copy(S.f); h.quaternion.copy(S.h); }
    a.update(dt); this.face.update(dt); this.kick = Math.max(0, this.kick - dt * 6); this.aimW = (this.aimW || 0) + ((this.aim > 0 ? 1 : 0) - (this.aimW || 0)) * Math.min(1, dt * 18); this.aim = Math.max(0, this.aim - dt);
    if (arm && f && h) {
      this.clipArm = { of: a, arm: arm.quaternion.clone(), f: f.quaternion.clone(), h: h.quaternion.clone() }; const held = !!this.gun?.parent, n = a.now, go = Math.min(1, dt * 16), to = (k, on) => (this[k] = (this[k] || 0) + ((held && on ? 1 : 0) - (this[k] || 0)) * go), level = to("level", LEVEL.has(n)), cheer = to("cheer", n === "victory"), w = Math.max(this.aimW, level), aim = this.aimW;
      if (cheer > 0.01) arm.quaternion.premultiply(QA.setFromAxisAngle(Y, -0.5 * cheer)); // beside his head, not into it
      if (w > 0.01) {
        const up = this.pitch * aim - 0.1 * (1 - aim) + this.kick * 0.5 + (n === "shoot" ? Math.max(0, -1.6 * f.quaternion.x - 0.06) : 0), firm = aim + (1 - aim) * (n === "scared" || n === "shoot" ? 1 : 0.6);
        QH.copy(B.hips.quaternion).multiply(B.chest.quaternion); QA.setFromAxisAngle(X, -up * 0.5).multiply(ARM); QB.copy(QH).multiply(arm.quaternion).slerp(QA, firm); arm.quaternion.slerp(QA.copy(QH).invert().multiply(QB), w);
        QF.setFromAxisAngle(X, -Math.PI / 2 - up); QB.copy(QH).multiply(arm.quaternion).invert().multiply(QF); f.quaternion.slerp(QB, w); h.quaternion.slerp(ID, w);
      }
    }
    const r = this.plates?.[2]?.children[0]; if (r) r.rotation.y += dt * 1.6;
  }
  dispose() { this.actor.dispose(); this.face.dispose(); this.group.removeFromParent(); }
}
export { surface, parts };
