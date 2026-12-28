/*
 * One battle: arena, two droids, third-person camera, input, effects, HUD and sound.
 *
 * Who decides the outcome is the driver:
 *   SoloDriver  the browser runs the shared MatchSim against an AI brain.
 *   NetDriver   (src/multiplayer/netBattle.js) the Edge Function runs the MatchSim;
 *               this browser only predicts its own movement and shows the results.
 */
import * as THREE from "three";
import { ArenaScene } from "../scenes/arenaScene.js";
import { DroidRig } from "../droids/assembler.js";
import { Effects } from "../weapons/effects.js";
import { MatchSim, weaponDef, MATCH_MS } from "../rules/sim.js";
import { resolveCircle, segmentBlocked, hasLineOfSight, angleDiff } from "../rules/geometry.js";
import { ARENA_BY_ID, DROID_RADIUS } from "../data/arenas.js";
import { SPECIALS, ITEMS } from "../data/catalog.js";
import { AIBrain } from "../ai/ai.js";
import { Input } from "./input.js";
import { Hud } from "./hud.js";
import { applyTouchLayout } from "./touchLayout.js";
import { audio, WEAPON_SOUND } from "../audio/audio.js";
import { Settings } from "../core/settings.js";
import { $, el, clamp, damp, isTouchDevice } from "../utilities/dom.js";
import { openModal, closeModal } from "../ui/ui.js";

export const INTRO_MS = 4200;

/** HUD/effects view of a sim fighter at time t. Works on server snapshots too. */
export function fighterView(f, t) {
  if (!f) return null;
  // before the fight starts match time is negative, and an effect that never happened
  // ("until 0") would look active: show everything as of time 0 instead
  t = Math.max(0, t);
  const pulse = f.pulse && f.pulse.until > t ? f.pulse.hp : 0;
  return {
    hp: f.hp, mhp: f.mhp, sh: f.sh, msh: f.msh, en: f.en, men: f.men, alive: f.alive,
    burn: f.burn.until > t, slow: f.slow.until > t, stun: f.stun > t, emp: f.emp > t,
    shield: pulse > 0, pulseHp: pulse, bulwark: f.bulwark > t || f.fort > t,
    over: f.over > t, after: f.after > t, repair: f.repair.until > t, invuln: f.invuln > t,
  };
}

/* ================================================================== solo driver */
export class SoloDriver {
  constructor(battle, cfg) {
    this.b = battle;
    this.me = 0;
    const F = cfg.fighters;
    this.sim = MatchSim.create({
      seed: cfg.seed, arenaId: cfg.arenaId,
      fighters: F.map((f, i) => ({ id: i === 0 ? "player" : "ai", name: f.name, stats: f.stats, weapons: f.build.weapons })),
    });
    const ai = F[1].ai || {};
    this.brain = new AIBrain(1, ai.personality, ai.difficulty, ARENA_BY_ID[cfg.arenaId], (cfg.seed % 100000) + 7);
    this.shotKey = 0;
  }

  get state() { return this.sim.s; }
  fighter(i) { return this.sim.s.f[i]; }
  weaponStatus(i, slot, t) { return this.sim.weaponStatus(i, slot, t); }
  speedMult(i, t) { return this.sim.speedMult(i, t); }
  isOver() { return this.sim.s.over; }
  winner() { return this.sim.s.winner; }
  reason() { return this.sim.s.reason; }
  pose(i) { const m = this.b.mv[i]; return { x: m.x, z: m.z, yaw: m.yaw }; }

  trigger(slot, t, aim) {
    const r = this.sim.trigger(0, slot, t, this.pose(0), aim, `p${++this.shotKey}`);
    return r.ok;
  }
  reload(slot, t) { return this.sim.reload(0, slot, t); }
  special(t) { return this.sim.special(0, t).ok; }
  setBoost(on) { this.sim.setBoost(0, on); }

  /** Runs the AI and the simulation up to time t; returns new events. */
  step(dt, t) {
    const b = this.b;
    if (t >= 0 && !this.sim.s.over) {
      const me = b.mv[1], foe = b.mv[0];
      const out = this.brain.update(dt, me, foe, this.sim, t);
      const sm = this.sim.speedMult(1, t);
      this.sim.setBoost(1, out.boost && (out.move[0] || out.move[1]));
      b.moveFighter(1, out.move[0], out.move[1], this.sim.s.f[1].boost, sm, dt);
      b.turnBody(1, out.aimYaw, dt);
      out.fire.forEach((fire, slot) => {
        if (!fire) return;
        const st = this.sim.weaponStatus(1, slot, t);
        if (st && st.ready) this.sim.trigger(1, slot, t, this.pose(1), { yaw: out.aimYaw, dist: out.aimDist }, `a${++this.shotKey}`);
      });
      out.reload.forEach((r, slot) => { if (r) this.sim.reload(1, slot, t); });
      if (out.special) this.sim.special(1, t);
      this.b.aiFiring = out.fire;
      this.sim.advance(t, (i) => this.pose(i));
    }
    return this.sim.drain();
  }

  forfeit() {
    this.sim.forfeit(0, "forfeit");
  }
}

/* ================================================================== battle */
export class Battle {
  /**
   * cfg: { mode, arenaId, seed, fighters: [{ name, build, stats, ai? }], driver?, me?, onEnd(outcome), title }
   */
  constructor(renderer, cfg) {
    this.R = renderer;
    this.cfg = cfg;
    this.arena = ARENA_BY_ID[cfg.arenaId];
    // near plane 0.15 m (not smaller): depth precision for the thin floor markings, so they don't flicker
    this.camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.15, 260);
    this.t = -INTRO_MS;
    this.timeScale = 1;
    this.phase = "loading";
    this.paused = false;
    this.mv = [];
    this.rigs = [];
    this.camYaw = 0;
    this.camPitch = 0;
    this.shake = 0;
    this.aimYaw = 0;
    this.aimDist = 20;
    this.lock = false;
    this.firingLoop = { beam: false, flame: false };
    this.lastCount = null;
    this.dmgTaken = 0;
    this.aiFiring = [false, false];
    this.raycaster = new THREE.Raycaster();
    this.touch = isTouchDevice();
  }

  async load() {
    this.stage = new ArenaScene(this.cfg.arenaId);
    await this.stage.load();
    const scene = this.stage.scene;
    this.scene = scene;
    this.effects = new Effects(scene);
    const spawns = this.arena.spawns;
    this.cfg.fighters.forEach((f, i) => {
      const rig = new DroidRig(f.build, { idleScan: false });
      scene.add(rig.root);
      this.rigs.push(rig);
      const sp = spawns[i % spawns.length];
      this.mv.push({ x: sp[0], z: sp[1], yaw: sp[2], vx: 0, vz: 0, kx: 0, kz: 0, speed: 0, turn: 0, st: f.stats });
      rig.root.position.set(sp[0], 0, sp[1]);
      rig.root.rotation.y = sp[2];
      // name tag ring under each droid
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.7, 40), new THREE.MeshBasicMaterial({ color: i === (this.cfg.me || 0) ? 0x3ee8ff : 0xff4d5e, transparent: true, opacity: 0.7, depthWrite: false }));
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.03;
      rig.root.add(ring);
    });
    this.me = this.cfg.me || 0;
    this.foe = this.me === 0 ? 1 : 0;
    this.driver = this.cfg.driver || new SoloDriver(this, this.cfg);
    if (this.driver.attach) this.driver.attach(this);
    this.camYaw = this.mv[this.me].yaw;
    this.aimYaw = this.camYaw;
    this.hud = new Hud($("#battle"));
    const myF = this.cfg.fighters[this.me];
    this.hud.setup([myF.name, this.cfg.fighters[this.foe].name], myF.build.weapons, myF.stats.specialId, this.touch);
    this.input = new Input(this.R.canvas, $("#touch"));
    applyTouchLayout($("#touch"));
    this.input.onPauseRequest = () => { if (this.phase === "fight" || this.phase === "countdown") this.openPause(); };
    this.fxCtx = {
      rigs: this.rigs,
      posOf: (i) => this.rigs[i].root.position,
      me: this.me,
      shake: (a) => { if (Settings.get().cameraShake) this.shake = Math.min(1.2, this.shake + a); },
      status: (i) => this.statusOf(i),
      shielded: (i) => { const v = this.statusOf(i); return v && (v.shield || v.sh > 0); },
    };
  }

  start() {
    this.R.setScene(this.scene, this.camera);
    this.R.r.toneMappingExposure = this.stage.exposure;
    document.body.classList.add("in-battle");
    this.input.attach(this.touch);
    this.phase = "intro";
    audio.setMood("battle");
    audio.play("servo", { vol: 0.5 });
    const A = this.cfg.fighters[this.me].name, B = this.cfg.fighters[this.foe].name;
    this.hud.message(`${A}  VS  ${B}`, this.cfg.title || this.arena.name, 2200);
    this.checkRotate();
    this.onResize = () => this.checkRotate();
    window.addEventListener("resize", this.onResize);
  }

  checkRotate() {
    const hint = $("#rotate-hint");
    const portrait = window.innerHeight > window.innerWidth * 1.05;
    hint.hidden = !(this.touch && portrait && !this.rotateDismissed && this.phase !== "done");
    $("#rotate-dismiss").onclick = () => { this.rotateDismissed = true; hint.hidden = true; };
  }

  statusOf(i) {
    const f = this.driver.fighter(i);
    if (!f) return null;
    return { ...fighterView(f, this.t), sh: f.sh };
  }

  // ------------------------------------------------------------------ movement
  moveFighter(i, mx, mz, boosting, speedMult, dt) {
    const m = this.mv[i];
    const st = m.st;
    const maxSp = st.speed * speedMult * (boosting ? st.boost : 1);
    const tvx = mx * maxSp, tvz = mz * maxSp;
    const acc = st.accel * (boosting ? 1.4 : 1) * dt * (speedMult > 0 ? 1 : 3);
    let dvx = tvx - m.vx, dvz = tvz - m.vz;
    const L = Math.hypot(dvx, dvz);
    if (L > acc) { dvx *= acc / L; dvz *= acc / L; }
    m.vx += dvx;
    m.vz += dvz;
    const k = Math.exp(-5 * dt);
    m.kx *= k;
    m.kz *= k;
    const ox = m.x, oz = m.z;
    const [nx, nz] = resolveCircle(this.arena, m.x + (m.vx + m.kx) * dt, m.z + (m.vz + m.kz) * dt, DROID_RADIUS);
    m.x = nx;
    m.z = nz;
    m.speed = Math.hypot(nx - ox, nz - oz) / Math.max(dt, 1e-4);
    if (m.speed < Math.hypot(m.vx, m.vz) * 0.5) { m.vx *= 0.8; m.vz *= 0.8; }
  }

  turnBody(i, targetYaw, dt) {
    const m = this.mv[i];
    const rate = ((m.st.maneuver * (i === this.me ? 1.8 : 1.4)) * Math.PI) / 180;
    const d = angleDiff(targetYaw, m.yaw);
    const step = clamp(d, -rate * dt, rate * dt);
    m.yaw += step;
    m.turn = step / Math.max(dt, 1e-4);
  }

  // ------------------------------------------------------------------ camera & aim
  updateCamera(dt) {
    const m = this.mv[this.me];
    const e = 0.3 + this.camPitch;
    const dist = 5.4;
    const fx = Math.sin(this.camYaw), fz = Math.cos(this.camYaw);
    const rx = -Math.cos(this.camYaw), rz = Math.sin(this.camYaw);
    const tx = m.x + rx * 0.55, tz = m.z + rz * 0.55, ty = 1.45;
    let cx = tx - fx * Math.cos(e) * dist, cz = tz - fz * Math.cos(e) * dist;
    const cy = ty + Math.sin(e) * dist;
    const tb = segmentBlocked(this.arena, tx, tz, cx, cz);
    if (tb !== null) {
      const k = Math.max(0.25, tb * 0.9);
      cx = tx + (cx - tx) * k;
      cz = tz + (cz - tz) * k;
    }
    const cam = this.camera;
    if (this.phase === "intro") {
      const k = clamp((this.t + INTRO_MS) / 2600, 0, 1);
      const ease = 1 - Math.pow(1 - k, 3);
      const ang = this.camYaw + Math.PI * (1 - ease) * 0.9;
      const R2 = dist + 9 * (1 - ease);
      cam.position.set(m.x - Math.sin(ang) * R2, cy + 5 * (1 - ease), m.z - Math.cos(ang) * R2);
      cam.lookAt(m.x, 1.1, m.z);
      return;
    }
    cam.position.set(cx, cy, cz);
    const lp = e - 0.16;
    const look = new THREE.Vector3(cx + fx * Math.cos(lp), cy - Math.sin(lp), cz + fz * Math.cos(lp));
    cam.lookAt(look);
    if (this.shake > 0) {
      const s = this.shake * 0.12;
      cam.position.x += (Math.random() - 0.5) * s;
      cam.position.y += (Math.random() - 0.5) * s;
      cam.rotation.z += (Math.random() - 0.5) * s * 0.2;
      this.shake = Math.max(0, this.shake - dt * 3);
    }
  }

  /** Where the crosshair points on the ground plane, and whether aim assist locks on. */
  updateAim() {
    const m = this.mv[this.me];
    const cam = this.camera;
    this.raycaster.setFromCamera(new THREE.Vector2(0, 0.08), cam);
    const o = this.raycaster.ray.origin, d = this.raycaster.ray.direction;
    let px, pz;
    const fo = this.mv[this.foe];
    const foePos = new THREE.Vector3(fo.x, 0.9, fo.z);
    const tHit = this.raycaster.ray.distanceSqToPoint(foePos) < 0.8 * 0.8 ? this.raycaster.ray.origin.distanceTo(foePos) : null;
    if (tHit !== null && this.driver.fighter(this.foe).alive) {
      px = fo.x; pz = fo.z;
    } else {
      let t = d.y < -0.01 ? -o.y / d.y : 70;
      t = Math.min(t, 70);
      px = o.x + d.x * t;
      pz = o.z + d.z * t;
      const tb = segmentBlocked(this.arena, o.x, o.z, px, pz);
      if (tb !== null) { px = o.x + (px - o.x) * tb; pz = o.z + (pz - o.z) * tb; }
    }
    let dist = Math.hypot(px - m.x, pz - m.z);
    let yaw = dist > 2.5 ? Math.atan2(px - m.x, pz - m.z) : this.camYaw;
    if (dist < 3) dist = 3;
    const wasLocked = this.lock;
    this.lock = false;
    const st = this.cfg.fighters[this.me].stats;
    if (Settings.get().aimAssist && this.driver.fighter(this.foe).alive) {
      const fy = Math.atan2(fo.x - m.x, fo.z - m.z);
      const fd = Math.hypot(fo.x - m.x, fo.z - m.z);
      // thumbs are less precise than a mouse: touch gets a wider cone, and once locked
      // the lock holds through a wider one so it doesn't flicker while both droids strafe
      let cone = (this.touch ? 0.26 : 0.07) * (st.lockOn || 1) + Math.min(0.25, 0.9 / Math.max(1, fd));
      if (this.touch && wasLocked) cone *= 1.6;
      if (Math.abs(angleDiff(fy, yaw)) < cone && fd < 60 && hasLineOfSight(this.arena, m.x, m.z, fo.x, fo.z)) {
        yaw = fy;
        dist = fd;
        this.lock = true;
      }
    }
    this.aimYaw = yaw;
    this.aimDist = dist;
  }

  /**
   * Aim for one weapon. On touch with a lock, shots lead a moving target by the time the
   * projectile needs to get there (instant weapons and mines don't need it).
   */
  aimFor(slot) {
    const aim = { yaw: this.aimYaw, dist: this.aimDist };
    if (!this.touch || !this.lock || !Settings.get().touchTrack) return aim;
    const def = ITEMS[this.cfg.fighters[this.me].build.weapons[slot]];
    if (!def || !(def.speed > 0) || def.kind === "mine") return aim;
    const k = def.kind === "homing" ? 0.35 : def.kind === "lob" ? 0.85 : 0.95;
    const m = this.mv[this.me], fo = this.mv[this.foe];
    const vx = fo.vx || 0, vz = fo.vz || 0;
    if (Math.hypot(vx, vz) < 0.3) return aim;
    let tx = fo.x, tz = fo.z;
    for (let n = 0; n < 2; n++) {
      const tt = Math.min(1.5, Math.hypot(tx - m.x, tz - m.z) / def.speed);
      tx = fo.x + vx * tt * k;
      tz = fo.z + vz * tt * k;
    }
    if (!hasLineOfSight(this.arena, m.x, m.z, tx, tz)) return aim;
    return { yaw: Math.atan2(tx - m.x, tz - m.z), dist: Math.max(3, Math.hypot(tx - m.x, tz - m.z)) };
  }

  /**
   * Touch aim assist: turns the camera toward an enemy that is roughly ahead, so you can
   * move with one thumb and keep the target on screen. Backs off while you aim yourself.
   */
  trackTarget(inp, dt) {
    const s = Settings.get();
    if (!this.touch || !s.aimAssist || !s.touchTrack || this.phase !== "fight") return;
    const foeF = this.driver.fighter(this.foe), meF = this.driver.fighter(this.me);
    if (!foeF || !foeF.alive || !meF || !meF.alive) return;
    const m = this.mv[this.me], fo = this.mv[this.foe];
    const fd = Math.hypot(fo.x - m.x, fo.z - m.z);
    if (fd < 1.5 || fd > 60) return;
    const off = angleDiff(Math.atan2(fo.x - m.x, fo.z - m.z), this.camYaw);
    const win = 0.75 + (this.lock ? 0.25 : 0); // about 43 degrees, 57 once locked
    if (Math.abs(off) > win || !hasLineOfSight(this.arena, m.x, m.z, fo.x, fo.z)) return;
    let rate = this.lock ? 5 : 2.6;
    if (inp.aiming) rate *= 0.2;
    rate *= 1 - (Math.abs(off) / win) * 0.6; // weaker toward the edge of the window
    this.camYaw += off * Math.min(1, rate * dt);
  }

  // ------------------------------------------------------------------ frame
  update(dtRaw) {
    if (this.phase === "loading" || this.phase === "done") return;
    const dt = Math.min(0.05, dtRaw) * this.timeScale;
    const inp = this.input.read(dtRaw);
    if (inp.pause && !this.paused) this.openPause();
    const solo = !this.cfg.driver;
    if (this.paused && solo) {
      this.R.render(dtRaw);
      return;
    }
    // match clock
    if (solo) this.t += dt * 1000;
    else this.t = this.driver.now();
    const t = this.t;
    if (this.phase === "intro" && t >= -INTRO_MS + 2600) this.phase = "countdown";
    if (this.phase === "countdown") {
      const n = Math.ceil(-t / 1000);
      if (n !== this.lastCount && n >= 1 && n <= 3) {
        this.lastCount = n;
        this.hud.message(String(n), "", 900);
        audio.play("countdown");
      }
      if (t >= 0) {
        this.phase = "fight";
        this.hud.message("FIGHT!", "", 900);
        audio.play("go");
        if (!this.touch) this.input.requestLock();
      }
    }
    const fighting = this.phase === "fight" && !this.driver.isOver();
    const me = this.mv[this.me];
    const myF = this.driver.fighter(this.me);
    const st = this.cfg.fighters[this.me].stats;

    // ---- look
    if (this.phase !== "intro" && !this.paused) {
      const maxYaw = ((st.maneuver * 2.6) * Math.PI) / 180 * dtRaw + 0.002;
      this.camYaw -= clamp(inp.yawD, -maxYaw * 3, maxYaw * 3);
      this.camPitch = clamp(this.camPitch + inp.pitchD, -0.42, 0.55);
      if (!this.paused) this.trackTarget(inp, dtRaw);
    }
    this.updateCamera(dtRaw);
    this.updateAim();

    // ---- my movement (predicted locally in multiplayer as well)
    if (myF && myF.alive) {
      const sm = fighting ? this.driver.speedMult(this.me, t) : 0;
      const fx = Math.sin(this.camYaw), fz = Math.cos(this.camYaw);
      const rx = -Math.cos(this.camYaw), rz = Math.sin(this.camYaw);
      const mx = fx * inp.move[1] + rx * inp.move[0], mz = fz * inp.move[1] + rz * inp.move[0];
      const moving = Math.hypot(mx, mz) > 0.1;
      const boosting = fighting && inp.boost && moving && myF.en > 2;
      this.driver.setBoost(boosting);
      this.moveFighter(this.me, mx, mz, boosting && this.driver.fighter(this.me).boost !== false, sm, dt);
      this.turnBody(this.me, this.aimYaw, dt);
      audio.loop("boost", boosting, { vol: 0.18 });
    }

    // ---- actions
    let firingAny = [false, false];
    if (fighting && myF && myF.alive && !this.paused) {
      const weapons = this.cfg.fighters[this.me].build.weapons;
      weapons.forEach((wid, slot) => {
        if (!wid || !inp.fire[slot]) return;
        const ws = this.driver.weaponStatus(this.me, slot, t);
        if (!ws) return;
        firingAny[slot] = true;
        if (ws.ready) {
          const ok = this.driver.trigger(slot, t, this.aimFor(slot));
          if (ok && this.driver.predictShot) this.driver.predictShot(slot, wid);
        } else if (ws.ammo <= 0 && !ws.reloading) {
          this.driver.reload(slot, t);
        } else if (ws.reloading && inp.fire[slot] && !inp.autoFire) {
          audio.play("empty", { gap: 0.4, vol: 0.5 });
        }
      });
      if (inp.reload) {
        weapons.forEach((wid, slot) => { if (wid && this.driver.reload(slot, t)) audio.play("reload"); });
      }
      if (inp.special) {
        const sp = SPECIALS[st.specialId];
        if (!this.driver.special(t)) {
          audio.play("error", { vol: 0.4 });
          this.hud.message(myF.spReady > t ? "SPECIAL RECHARGING" : "NOT ENOUGH ENERGY", "", 700);
        } else if (this.driver.predictSpecial) this.driver.predictSpecial(sp);
      }
    }
    // continuous weapon sounds
    const myW = this.cfg.fighters[this.me].build.weapons;
    const beamOn = fighting && myW.some((w, s) => w === "w_beam" && firingAny[s] && (this.driver.weaponStatus(this.me, s, t) || {}).ammo > 0);
    const flameOn = fighting && myW.some((w, s) => w === "w_flame" && firingAny[s] && (this.driver.weaponStatus(this.me, s, t) || {}).ammo > 0);
    audio.loop("beam", beamOn, { vol: 0.2 });
    audio.loop("flame", flameOn, { vol: 0.3 });
    this.rigs[this.me].firing = firingAny;

    // ---- simulation / network
    const events = this.driver.step(dt, t);
    for (const e of events) this.handleEvent(e);

    // ---- visuals
    this.rigs.forEach((rig, i) => {
      const m = this.mv[i];
      rig.root.position.set(m.x, 0, m.z);
      rig.root.rotation.y = m.yaw;
      const fwd = Math.sin(m.yaw) * m.vx + Math.cos(m.yaw) * m.vz;
      const aimRel = i === this.me ? angleDiff(this.aimYaw, m.yaw) : 0;
      rig.update(dt, { speed: m.speed, turn: m.turn, forward: fwd >= 0 ? 1 : -1, reverse: fwd < 0, aimYawRel: aimRel });
    });
    const camFocus = new THREE.Vector3(me.x, 0, me.z);
    this.stage.update(dt, camFocus);
    this.effects.update(dt, t, this.fxCtx);

    // ---- HUD
    if (myF) {
      const foeF = this.driver.fighter(this.foe);
      const spDef = SPECIALS[st.specialId];
      const spFrac = spDef ? clamp(1 - (myF.spReady - t) / (spDef.cooldown * 1000), 0, 1) : 0;
      this.hud.update(dtRaw, {
        me: fighterView(myF, t), foe: fighterView(foeF, t),
        timeLeft: Math.max(0, (this.driver.state.duration || MATCH_MS) - Math.max(0, t)),
        weapons: [0, 1].map((s) => this.driver.weaponStatus(this.me, s, Math.max(0, t))),
        special: { frac: spFrac, ready: spFrac >= 1 && myF.en >= (spDef ? spDef.cost : 0) },
        lock: this.lock,
      });
    }

    // ---- end
    if (this.phase === "fight" && this.driver.isOver()) this.beginEnd();
    if (this.phase === "ending") {
      this.endT -= dtRaw;
      this.timeScale = damp(this.timeScale, 1, 1.2, dtRaw);
      if (this.endT <= 0) this.finish();
    }
    this.R.render(dtRaw);
  }

  // ------------------------------------------------------------------ events
  soundAt(name, x, z, vol = 1, opts = {}) {
    const cam = this.camera.position;
    const dx = x - cam.x, dz = z - cam.z;
    const d = Math.hypot(dx, dz);
    const rx = -Math.cos(this.camYaw), rz = Math.sin(this.camYaw);
    const pan = clamp((dx * rx + dz * rz) / 12, -0.9, 0.9);
    const v = vol * clamp(1.15 - d / 45, 0.12, 1);
    audio.play(name, { pan, vol: v, ...opts });
  }

  handleEvent(e) {
    this.effects.onEvent(e, this.fxCtx);
    const me = this.me;
    switch (e.type) {
      case "shot": {
        if (e.b && e.b > 0 && e.k !== "homing") break;
        if (e.i === me && this.driver.predictShot) break;
        const snd = WEAPON_SOUND[e.w];
        if (snd) this.soundAt(snd, e.x, e.z, e.i === me ? 0.8 : 0.9, { gap: 0.025 });
        break;
      }
      case "arc": this.soundAt("zap", e.x0, e.z0, 0.7, { gap: 0.06 }); break;
      case "rail": if (!(e.i === me && this.driver.predictShot)) this.soundAt("rail", e.x0, e.z0, 1); break;
      case "mine": this.soundAt("mine", e.x, e.z, 0.8); break;
      case "hit": {
        const pos = this.rigs[e.i].root.position;
        if (e.i === me) {
          this.dmgTaken += e.dmg || 0;
          const by = this.mv[e.by === undefined || e.by === null ? this.foe : e.by] || this.mv[this.foe];
          const ang = Math.atan2(by.x - pos.x, by.z - pos.z);
          this.hud.damageFrom(-angleDiff(ang, this.camYaw));
          audio.play(this.statusOf(me).shield ? "shieldHit" : "hitme", { gap: 0.06 });
          if (Settings.get().cameraShake) this.shake = Math.min(1, this.shake + Math.min(0.5, (e.dmg || 5) / 60));
          if (e.dmg > 0) this.number(pos, e.dmg, "me");
        } else {
          if (e.by === me) {
            this.hud.hit();
            if (e.dmg > 0) this.number(pos, e.dmg, e.dmg >= 50 ? "big" : "");
          }
          this.soundAt(this.statusOf(e.i).shield ? "shieldHit" : "hit", pos.x, pos.z, 0.8, { gap: 0.05, pitch: 0.9 + Math.random() * 0.2 });
        }
        break;
      }
      case "impact": if (!e.hit && !e.fade) this.soundAt("ricochet", e.x, e.z, 0.5, { gap: 0.05 }); break;
      case "explode": this.soundAt(e.w === "slam" ? "slam" : (e.r || 0) > 3.5 ? "big" : "explosion", e.x, e.z, 1, { gap: 0.04, pitch: 0.85 + Math.random() * 0.3 }); break;
      case "reload": if (e.i === me) audio.play("reload"); break;
      case "reloaded": if (e.i === me) audio.play("reloaded"); break;
      case "special": {
        const snd = { shieldPulse: "shieldUp", phaseDash: "dash", bulwark: "shieldUp", groundSlam: null, overcharge: "special", afterburner: "dash", repairNanites: "repair", fortress: "shieldUp" }[e.id];
        if (snd && !(e.i === me && this.driver.predictSpecial)) this.soundAt(snd, this.mv[e.i].x, this.mv[e.i].z, 1);
        if (e.i !== me && SPECIALS[e.id]) this.hud.message(SPECIALS[e.id].name.toUpperCase(), "ENEMY ABILITY", 900);
        if (e.id === "phaseDash" && (!this.cfg.driver || e.i === me)) {
          // the dash itself is movement, so it is applied by whoever moves this droid
          const m = this.mv[e.i];
          const sp = Math.hypot(m.vx, m.vz);
          const dx = sp > 0.5 ? m.vx / sp : Math.sin(m.yaw), dz = sp > 0.5 ? m.vz / sp : Math.cos(m.yaw);
          m.kx += dx * 13;
          m.kz += dz * 13;
        }
        break;
      }
      case "status": if (e.i === me) audio.play("status", { gap: 0.3 }); break;
      case "knock": {
        if (!this.cfg.driver || e.i === me) {
          const m = this.mv[e.i];
          m.kx += e.vx;
          m.kz += e.vz;
        }
        break;
      }
      case "ko": {
        audio.play("ko");
        this.timeScale = 0.25;
        this.hud.message("K.O.", e.i === me ? "YOUR DROID IS DOWN" : `${this.cfg.fighters[e.i].name} DESTROYED`, 2400);
        const rig = this.rigs[e.i];
        rig.lean.rotation.z = 0.5;
        break;
      }
      case "end": break;
      default: break;
    }
  }

  number(pos, value, cls) {
    const v = new THREE.Vector3(pos.x, (this.rigs[0].height || 1.5) + 0.3, pos.z).project(this.camera);
    if (v.z > 1) return;
    const x = (v.x * 0.5 + 0.5) * window.innerWidth + (Math.random() - 0.5) * 30;
    const y = (-v.y * 0.5 + 0.5) * window.innerHeight;
    this.hud.number(x, y, value, cls);
  }

  beginEnd() {
    this.phase = "ending";
    this.endT = 2.8;
    audio.stopLoops();
    const w = this.driver.winner();
    const reason = this.driver.reason();
    if (reason === "time") this.hud.message("TIME!", w === -1 ? "DRAW" : w === this.me ? "YOU WIN ON DAMAGE" : "OPPONENT WINS ON DAMAGE", 2400);
    if (reason === "forfeit" || reason === "disconnect") this.hud.message(w === this.me ? "OPPONENT LEFT" : "MATCH FORFEITED", "", 2400);
  }

  finish() {
    if (this.phase === "done") return;
    this.phase = "done";
    const w = this.driver.winner();
    const result = w === -1 ? "draw" : w === this.me ? "win" : "loss";
    const meF = this.driver.fighter(this.me), foeF = this.driver.fighter(this.foe);
    const summary = {
      ko: this.driver.reason() === "ko" && result === "win",
      damageDealt: meF ? meF.dmgDealt : 0,
      damageTaken: foeF ? foeF.dmgDealt : this.dmgTaken,
      shots: meF ? meF.shots : 0,
      hits: meF ? meF.hits : 0,
      durationMs: Math.max(0, this.t),
      weapons: this.cfg.fighters[this.me].build.weapons.filter(Boolean),
      opponent: this.cfg.fighters[this.foe].name,
      arena: this.cfg.arenaId,
      reason: this.driver.reason(),
      hpLeft: meF ? meF.hp / meF.mhp : 0,
    };
    this.input.detach();
    audio.stopLoops();
    $("#rotate-hint").hidden = true;
    if (this.cfg.onEnd) this.cfg.onEnd({ result, summary, driver: this.driver });
  }

  // ------------------------------------------------------------------ pause
  openPause() {
    if (this.paused || this.phase === "done" || this.phase === "ending") return;
    this.paused = true;
    this.input.releaseLock();
    audio.stopLoops();
    const solo = !this.cfg.driver;
    openModal([
      el("h2", { text: "PAUSED" }),
      el("p.sub", { text: solo ? "The match is frozen." : "Online matches keep running while this menu is open." }),
      el("div.acts", { style: { justifyContent: "center" } },
        el("button.btn.danger", { text: solo ? "QUIT (COUNTS AS A LOSS)" : "FORFEIT", onclick: () => closeModal("quit") }),
        el("button.btn.primary", { text: "RESUME", onclick: () => closeModal("resume") })),
      // Only RESUME continues the match: a stray tap beside the box must not.
    ], { dismissable: false, onClose: (v) => {
      this.paused = false;
      if (v === "quit") this.quit();
      else if (!this.touch && this.phase === "fight") setTimeout(() => this.input.requestLock(), 50);
    } });
  }

  quit() {
    this.driver.forfeit();
    if (this.phase === "fight" || this.phase === "countdown" || this.phase === "intro") {
      this.phase = "fight";
      this.beginEnd();
      this.endT = 0.6;
    }
  }

  dispose() {
    this.phase = "done";
    this.input.detach();
    audio.stopLoops();
    window.removeEventListener("resize", this.onResize);
    document.body.classList.remove("in-battle");
    if (this.driver.dispose) this.driver.dispose();
    this.effects.dispose();
    for (const r of this.rigs) r.dispose();
    this.stage.dispose();
    $("#rotate-hint").hidden = true;
    $("#touch").hidden = true;
  }
}
