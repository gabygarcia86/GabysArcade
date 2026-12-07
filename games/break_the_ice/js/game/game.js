/*
 * The game itself: modes, round flow, tilt and buoyancy, breaking ice, scoring,
 * Pebble's fall and the results.
 *
 * Run phases:  intro -> play -> (clear -> transition -> intro ...) | falling -> over
 *
 * Tilt: the player's input (in screen space) plus the floe leaning toward Pebble's
 * weight plus waves make one "downhill" vector in the floe's frame. The floe is drawn
 * tilted by it and gravity in the physics world is turned the opposite way, so Pebble
 * slides down the slope you see.
 */
import * as THREE from "three";
import { Scoring } from "./scoring.js";
import { classicRound, timeAttackWave, challengeLevel, TIME_ATTACK, CHALLENGES, objectiveText } from "./levels.js";
import { ICE_TYPES, TYPE_ORDER } from "./iceTypes.js";
import { checkUnlocks } from "./skins.js";
import { PENGUIN_RADIUS } from "../physics/world.js";
import { WATER_Y } from "../render/stage.js";
import { waveHeight } from "../render/water.js";
import { storeSave } from "../core/storage.js";
import { Pickups, PICKUPS } from "./pickups.js";
import { Hazards, HAZARDS } from "./hazards.js";
import { Antics } from "./antics.js";
import { SkinFx } from "./skinfx.js";

const DEG = Math.PI / 180;
const INPUT_TILT = 13; // degrees of floe tilt at full input
const MAX_TILT = 19;
const UP = new THREE.Vector3(0, 1, 0);
const FULL_FLOE = 49;
const VISUAL_TILT = 0.55; // share of the physics tilt that the floe is drawn with

export class Game {
  constructor(sys) {
    Object.assign(this, sys); // stage, physics, platform, penguin, hammers, fx, audio, input, ui, camRig, env, water, save, settings
    this.state = "boot";
    this.paused = false;
    this.run = null;
    this.timers = [];
    this.time = 0;
    this.tiltVec = new THREE.Vector2(); // degrees, floe frame (x, z)
    this.yaw = 0;
    this.drift = new THREE.Vector2();
    this.raycaster = new THREE.Raycaster();
    this.ndc = new THREE.Vector2();
    this.focus = new THREE.Vector3();
    this.penguinVel = new THREE.Vector2();
    this.standCell = null;
    this.lastBubble = 0;
    this.lastSplashSound = 0;
    this.fps = { frames: 0, t: 0, low: 0 };
    this._v = new THREE.Vector3();
    this._q = new THREE.Quaternion();
    this._qYaw = new THREE.Quaternion();
    this._qShown = new THREE.Quaternion();
    this._qInv = new THREE.Quaternion();
    this._down = new THREE.Vector3();
    this.menuLevel = classicRound(6, 42);

    this.platform.onShatter = (cell, pos, opts) => this.onShatter(cell, pos, opts);
    this.platform.onUnstable = (cell, stage) => this.onUnstable(cell, stage);
    this.fx.debris.onSplash = (pos, scale, speed) => this.onDebrisSplash(pos, scale, speed);
    this.input.on("tap", (x, y) => this.onTap(x, y));
    this.input.on("hover", (x, y) => this.onHover(x, y));
    this.platform.group.add(this.penguin.root);

    // power-ups on the ice and environmental hazards (extras.glb)
    this.rock = new THREE.Vector2(); // extra floe tilt from impacts, a damped spring (degrees)
    this.rockVel = new THREE.Vector2();
    this.pickups = new Pickups(this.platform.group, this.extras);
    this.pickups.onLost = (it) => this.onPickupLost(it);
    this.hazards = new Hazards(this, this.extras);
    // tap Pebble on the main menu for something silly
    this.antics = new Antics(this);
    // sparkles, smoke and embers for the fancier penguins
    this.skinFx = new SkinFx(this.penguin);
  }

  // ================================================================ helpers
  later(delay, fn) {
    this.timers.push({ t: delay, fn });
  }

  vibrate(pattern) {
    // browsers refuse (and log) vibration before the first real tap on the page
    if (this.settings.vibration && navigator.vibrate && navigator.userActivation?.hasBeenActive !== false) {
      try {
        navigator.vibrate(pattern);
      } catch (error) {
        // ignore
      }
    }
  }

  project(world) {
    const v = this._v.copy(world).project(this.stage.camera);
    return { x: (v.x * 0.5 + 0.5) * window.innerWidth, y: (-v.y * 0.5 + 0.5) * window.innerHeight, behind: v.z > 1 };
  }

  penguinWorld(out = new THREE.Vector3(), y = 0.95) {
    out.set(0, y, 0);
    return this.penguin.root.localToWorld(out);
  }

  say(text, force = false) {
    if (!force && this.time - this.lastBubble < 1.3) return;
    this.lastBubble = this.time;
    const p = this.project(this.penguinWorld(undefined, 1.05));
    if (!p.behind) this.ui.bubble(text, p.x, p.y);
  }

  popupAt(world, text, cls = "") {
    const p = this.project(world);
    if (!p.behind) this.ui.popup(text, p.x, p.y, cls);
  }

  // ================================================================ menu scenes
  showMenu() {
    this.state = "menu";
    this.paused = false;
    this.run = null;
    this.timers = [];
    this.hammers.clear();
    this.fx.debris.clear();
    this.pickups.clear();
    this.hazards.end();
    this.rock.set(0, 0);
    this.rockVel.set(0, 0);
    this.physics.removePenguin();
    this.platform.build(this.menuLevel);
    this.tagCells();
    this.penguin.root.position.set(0, 0, 0);
    this.penguin.root.visible = true;
    this.penguin.shiverTime = 0;
    this.penguin.setSkin(this.save.skin);
    this.tiltVec.set(0, 0);
    this.yaw = 0;
    this.input.setEnabled(false);
    this.input.setTiltLocked(false);
    this.camRig.setMode("menu");
    this.ui.showHud(false);
    this.audio.playMusic("menu");
    this.audio.setSlide(0);
  }

  showCollection() {
    if (this.state !== "menu" && this.state !== "collection") this.showMenu();
    this.state = "collection";
    this.camRig.setMode("collection");
  }

  leaveCollection() {
    this.state = "menu";
    this.camRig.setMode("menu");
    this.penguin.setSkin(this.save.skin);
  }

  tagCells() {
    for (const c of this.platform.list) c.mesh.userData.cell = c;
  }

  // ================================================================ starting runs
  start(mode, opts = {}) {
    this.timers = [];
    this.hammers.clear();
    this.fx.debris.clear();
    this.paused = false;
    const seed = (Math.random() * 1e9) | 0;
    const run = {
      mode,
      seed,
      round: 1,
      level: null,
      actions: 0,
      scoring: new Scoring({ comboWindow: mode === "time_attack" ? TIME_ATTACK.comboWindow : 3 }),
      blocks: 0,
      survival: 0,
      timeLeft: mode === "time_attack" ? TIME_ATTACK.duration : 0,
      phase: "intro",
      phaseT: 0,
      slips: 0,
      settle: 0,
      challengeIndex: opts.index ?? 0,
      armed: null,
      armedT: 0,
      pending: 0,
      roundsCleared: 0,
      teeter: 0,
      teeterHold: 0,
      fall: null,
      objectiveMet: false,
      metT: 0,
      outT: 0,
      roundElapsed: 0,
      pickupT: 0,
      pickupCount: 0,
      dodges: 0,
      unlockedSkins: [],
    };
    this.run = run;
    this.state = "run";
    this.input.usedTouchTilt = false;
    this.penguin.setSkin(this.save.skin);
    this.penguin.root.visible = true;
    this.penguin.shiverTime = 0;
    this.ui.showHud(true);
    this.camRig.setMode("game");
    this.audio.playMusic(mode === "time_attack" ? "timeAttack" : "game");
    this.loadLevel(this.levelFor(run), { rise: true });
    this.ui.updateHud(this.hudState());
    this.queueIntroCards();
  }

  levelFor(run) {
    if (run.mode === "classic") return classicRound(run.round, run.seed);
    if (run.mode === "time_attack") return timeAttackWave(run.round, run.seed);
    return challengeLevel(run.challengeIndex);
  }

  loadLevel(level, { rise = true } = {}) {
    const run = this.run;
    run.level = level;
    run.actions = level.actions;
    run.slips = 0;
    run.settle = 0;
    run.roundElapsed = 0;
    run.armed = null;
    this.resetExtras();
    run.objectiveMet = false;
    run.metT = 0;
    run.outT = 0;
    this.platform.build(level, { rise });
    this.tagCells();
    this.physics.createPenguin(level.spawn.gx, level.spawn.gz);
    this.penguin.root.position.set(level.spawn.gx, 0, level.spawn.gz);
    this.input.setTiltLocked(!!level.noTilt);
    this.setPhase("intro");
    this.audio.play("freeze");
  }

  setPhase(phase) {
    const run = this.run;
    run.phase = phase;
    run.phaseT = 0;
    if (phase === "intro") {
      this.input.setEnabled(false);
      const lv = run.level;
      if (run.mode === "classic") this.ui.banner(`ROUND ${run.round}`, `${lv.actions} swings`);
      else if (run.mode === "time_attack") this.ui.banner(run.round === 1 ? "TIME ATTACK" : `WAVE ${run.round}`, run.round === 1 ? "Smash fast!" : "");
      else this.ui.banner(lv.def.name, objectiveText(lv.objective));
    }
    if (phase === "play") {
      this.input.setEnabled(true);
      this.input.calibrate();
      this.audio.play("go");
      this.checkGyroAlive();
    }
  }

  // New kinds of ice get a card the first time they appear; the first Classic game gets the tutorial.
  queueIntroCards() {
    const run = this.run;
    if (run.mode === "classic" && !this.save.tutorialSeen) {
      this.paused = true;
      this.ui.showTutorial(this.controlScheme(), () => {
        this.save.tutorialSeen = true;
        storeSave(this.save);
        this.paused = false;
        this.queueIntroCards();
      });
      return;
    }
    const present = new Set(run.level.cells.map((c) => c.type));
    const fresh = TYPE_ORDER.filter((t) => present.has(t) && !this.save.seenTypes.includes(t));
    if (!fresh.length) return;
    this.paused = true;
    const next = () => {
      const t = fresh.shift();
      if (!t) {
        this.paused = false;
        storeSave(this.save);
        return;
      }
      this.save.seenTypes.push(t);
      this.ui.showNewIce(ICE_TYPES[t], next);
    };
    next();
  }

  controlScheme() {
    return this.input.scheme;
  }

  checkGyroAlive() {
    if (this.input.scheme !== "gyro") return;
    this.later(1.6, () => {
      if (this.input.scheme === "gyro" && !this.input.gyro.alive) {
        this.onGyroUnavailable?.();
      }
    });
  }

  restart() {
    if (!this.run) return;
    const { mode, challengeIndex } = this.run;
    this.start(mode, { index: challengeIndex });
  }

  pause(on = true) {
    if (this.state !== "run" || !this.run || this.run.phase === "over") return false;
    this.paused = on;
    this.input.setEnabled(!on && this.run.phase === "play");
    this.audio.setSlide(0);
    return true;
  }

  quit() {
    this.paused = false;
    this.showMenu();
  }

  // ================================================================ input
  pick(x, y) {
    this.ndc.set((x / window.innerWidth) * 2 - 1, -(y / window.innerHeight) * 2 + 1);
    this.raycaster.setFromCamera(this.ndc, this.stage.camera);
    const hits = this.raycaster.intersectObjects(this.platform.blocks.children, true);
    for (const h of hits) {
      let o = h.object;
      while (o && !o.userData.cell) o = o.parent;
      const cell = o?.userData.cell;
      if (cell && cell.state === "solid" && cell.mesh.visible) return cell;
    }
    // forgiving fallback: the nearest block to where the ray meets the floe top
    const plane = new THREE.Plane();
    const n = UP.clone().applyQuaternion(this.platform.group.quaternion);
    const p0 = new THREE.Vector3().setFromMatrixPosition(this.platform.group.matrixWorld);
    plane.setFromNormalAndCoplanarPoint(n, p0);
    const hit = this.raycaster.ray.intersectPlane(plane, new THREE.Vector3());
    if (!hit) return null;
    const local = this.platform.group.worldToLocal(hit);
    const c = this.platform.solidAt(local.x, local.z);
    if (c && Math.hypot(local.x - c.x, local.z - c.z) < 0.62) return c;
    return null;
  }

  onHover(x, y) {
    if (this.state !== "run" || this.paused || x < 0) {
      this.platform.setHover(null);
      return;
    }
    this.platform.setHover(this.run.phase === "play" ? this.pick(x, y) : null);
  }

  onTap(x, y) {
    const run = this.run;
    if (this.state !== "run" || this.paused || !run || run.phase !== "play") return;
    const cell = this.pick(x, y);
    if (!cell) {
      this.disarm();
      return;
    }
    if (cell.busy || this.hammers.items.every((h) => h.active)) return;
    if (run.actions <= 0) {
      this.ui.flashChip("actions");
      this.ui.hint("No swings left: hold on!", 1.6);
      return;
    }
    const needsConfirm = cell.type === "explosive" || this.settings.confirmBreak;
    if (needsConfirm && run.armed !== cell) {
      this.arm(cell);
      return;
    }
    this.disarm(false);
    this.strike(cell);
  }

  arm(cell) {
    const run = this.run;
    run.armed = cell;
    run.armedT = 4;
    if (cell.type === "explosive") {
      this.platform.setBlastPreview(this.platform.blastSet(cell));
      this.platform.setSelected(cell, "#ff8a4a");
      this.ui.hint(`💥 Takes out ${this.platform.blastSet(cell).length} blocks. Tap again to detonate!`, 4);
    } else {
      this.platform.setBlastPreview([]);
      this.platform.setSelected(cell);
      this.ui.hint("Tap again to break", 3);
    }
    this.audio.play("select");
  }

  disarm(clearRing = true) {
    const run = this.run;
    if (!run || !run.armed) return;
    run.armed = null;
    this.platform.setBlastPreview([]);
    if (clearRing) this.platform.setSelected(null);
    this.ui.hint(null);
  }

  strike(cell) {
    const run = this.run;
    if (run.actions !== Infinity) run.actions -= 1;
    cell.busy = true;
    run.pending += 1;
    this.platform.setSelected(cell, cell.type === "explosive" ? "#ff8a4a" : "#c9f7ff");
    this.audio.play("select");
    this.audio.play("whoosh");
    const fast = ICE_TYPES[cell.type].fast;
    this.hammers.strike(cell, () => this.onImpact(cell), { speed: fast ? 1.5 : 1.15 });
    this.ui.updateHud(this.hudState());
  }

  // ================================================================ breaking
  onImpact(cell) {
    const run = this.run;
    if (!run || cell.state !== "solid") {
      if (run) run.pending = Math.max(0, run.pending - 1);
      return;
    }
    const pos = this.platform.worldPosition(cell, new THREE.Vector3(), 0.05);
    const destroyed = this.platform.hit(cell);
    this.fx.sparks.emit(pos, { count: 14, speed: 2.4, up: 2.6, color: "#ffffff", color2: "#9fe4ff", size: 9, life: 0.7 });
    this.audio.play("crack", { heavy: cell.type === "reinforced" });
    this.camRig.shake(0.12);
    this.vibrate(12);
    if (!destroyed) {
      cell.busy = false;
      run.pending = Math.max(0, run.pending - 1);
      this.platform.setSelected(null);
      this.audio.play("clunk");
      this.popupAt(pos, cell.hp === 1 ? "1 more hit!" : `${cell.hp} more hits`, "small");
      return;
    }
    this.later(ICE_TYPES[cell.type].fast ? 0.02 : 0.09, () => this.breakAction(cell));
  }

  breakAction(cell) {
    const run = this.run;
    run.pending = Math.max(0, run.pending - 1);
    if (cell.state !== "solid") return;
    let set = [cell];
    if (cell.type === "explosive") {
      set = this.platform.blastSet(cell);
      const center = this.platform.worldPosition(cell, new THREE.Vector3(), 0.2);
      this.fx.flash.fire(center, 45);
      this.fx.sparks.emit(center, { count: 60, speed: 5, up: 4, color: "#ffcf5a", color2: "#ff4a1a", size: 13, life: 0.9, gravity: 6, dieInWater: false });
      this.audio.play("explosion");
      this.camRig.shake(0.65);
      this.vibrate([40, 30, 80]);
      this.ui.banner("KABOOM!", `${set.length} blocks`, "warm");
    }
    const types = set.map((c) => c.type);
    const result = run.scoring.registerBreak(types, { speedBonus: run.mode === "time_attack" });
    run.blocks += set.length;
    // shatter, rippling outward from the centre for explosions
    set.forEach((c) => {
      const d = Math.max(Math.abs(c.gx - cell.gx), Math.abs(c.gz - cell.gz));
      if (d === 0) this.platform.shatter(c);
      else this.later(d * 0.06, () => this.platform.shatter(c, { blast: true }));
    });
    const pos = this.platform.worldPosition(cell, new THREE.Vector3(), 0.3);
    this.popupAt(pos, `+${result.total.toLocaleString()}`, result.mult >= 3 || set.length > 3 ? "big" : "");
    if (result.fast) this.later(0.15, () => this.popupAt(pos.clone().add(new THREE.Vector3(0, 0.5, 0)), "SPEED!", "small"));
    if (result.combo >= 2) this.audio.play("combo", { level: result.combo });
    if (result.combo >= 3 && cell.type !== "explosive") {
      const words = ["", "", "", "NICE!", "GREAT!", "AWESOME!", "ICE COLD!", "UNSTOPPABLE!", "LEGENDARY!"];
      this.ui.banner(`COMBO x${result.mult}`, words[Math.min(words.length - 1, result.combo)], "warm");
    }
    this.ui.bumpScore();
    // ripple effects on the neighbours: unstable ice gets shoved
    this.later(0.12, () => {
      for (const c of set) {
        for (const n of this.platform.neighbors(c)) {
          if (n.type === "unstable" && !set.includes(n)) {
            if (this.platform.shove(n, c)) this.crumble(n);
          }
        }
      }
    });
    // Pebble reacts to nearby breaks
    const pb = this.physics.penguin;
    if (pb) {
      const d = Math.hypot(pb.position.x - cell.x, pb.position.z - cell.z);
      if (d < 1.8 && this.physics.grounded) {
        this.penguin.react("Hop");
        this.say(["!", "Eek!", "Whoa!", "Hey!"][Math.floor(Math.random() * 4)]);
        this.audio.play("squeak");
      }
    }
    if (cell.target && run.mode === "challenge") this.popupAt(pos, "🎯", "big");
    this.ui.updateHud(this.hudState());
  }

  crumble(cell) {
    if (cell.state !== "solid") return;
    const pos = this.platform.worldPosition(cell, new THREE.Vector3(), 0.1);
    this.platform.shatter(cell, { crumble: true });
    if (this.run) this.run.blocks += 1;
    this.fx.sparks.emit(pos, { count: 20, speed: 1.6, up: 1.4, color: "#d8eeee", color2: "#9fc4c6", size: 10, life: 0.8 });
    this.popupAt(pos, "Crumbled!", "small bad");
    this.ui.updateHud(this.hudState());
  }

  onShatter(cell, pos, opts) {
    const n = opts.blast ? 4 : 6;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = opts.blast ? 2.4 + Math.random() * 2 : 0.8 + Math.random() * 1.4;
      const v = new THREE.Vector3(Math.cos(a) * s, (opts.blast ? 3.5 : 2.2) + Math.random() * 1.6, Math.sin(a) * s);
      const p = pos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.5, Math.random() * 0.2, (Math.random() - 0.5) * 0.5));
      this.fx.debris.spawn(p, v, 0.7 + Math.random() * 0.6);
    }
    this.fx.sparks.emit(pos, { count: 22, speed: 2.8, up: 3.2, color: "#ffffff", color2: "#8fdcff", size: 11, life: 0.9 });
    if (!opts.blast) {
      this.audio.play("break");
      this.camRig.shake(0.2);
      this.vibrate(25);
    }
  }

  onDebrisSplash(pos, scale, speed) {
    this.fx.ripples.spawn(pos.x, pos.z, 0.5 + scale * 0.5, 1.0, this.time);
    this.fx.sparks.emit(pos, { count: 6, speed: 1, up: 1.8 + speed * 0.15, color: "#ffffff", color2: "#7fd3fb", size: 7, life: 0.5 });
    if (this.time - this.lastSplashSound > 0.12) {
      this.lastSplashSound = this.time;
      this.audio.play("splash", { size: 0.5 });
    }
  }

  onUnstable(cell, stage) {
    if (stage === 1) {
      this.audio.play("warn");
      if (this.standCell === cell) this.say(["Uh-oh…", "Wobbly!", "Eep!"][Math.floor(Math.random() * 3)]);
    } else {
      this.crumble(cell);
    }
  }

  // ================================================================ frame
  update(dt, time) {
    this.time = time;
    this.fpsMonitor(dt);
    if (!this.paused) {
      for (let i = this.timers.length - 1; i >= 0; i--) {
        const t = this.timers[i];
        t.t -= dt;
        if (t.t <= 0) {
          this.timers.splice(i, 1);
          t.fn();
        }
      }
    }
    const step = this.paused ? 0 : dt;
    this.antics.update(step);
    if (this.state === "run" && this.run) this.updateRun(step);
    else this.updateMenu(step);
    this.skinFx.update(step);
    this.hammers.update(step);
    this.platform.update(step, time, this.state === "run" ? this.standCell : null);
    this.fx.debris.update(step, time);
    this.fx.sparks.update(step);
    this.fx.ripples.update(step);
    this.fx.flash.update(step);
    this.pickups.update(step, time, WATER_Y - this.platform.group.position.y);
    this.hazards.update(step, time, this.state === "run" && this.run?.phase === "play" && !this.paused);

    // water centred on the floe; snow around the camera's focus
    const floePos = this.platform.group.position;
    this.water.material.uniforms.uTime.value = time;
    this.water.material.uniforms.uAmp.value = this.waveAmp();
    this.water.material.uniforms.uCenter.value.set(floePos.x, floePos.z);
    this.fx.snow.update(time, this.camRig.look);
    this.env.update(time, this.waveAmp());

    // camera
    const tension = this.run && this.run.phase === "play" ? this.tension() : 0;
    this.camRig.tension += (tension - this.camRig.tension) * Math.min(1, dt * 3);
    this.penguinWorld(this.focus, 0);
    if (this.camRig.mode === "game") this.focus.multiplyScalar(0.22).add(this._v.copy(floePos).multiplyScalar(0.78));
    this.camRig.update(dt, { focus: this.focus, tilt: this.input.tilt });
  }

  waveAmp() {
    const w = this.run?.level?.tuning?.waves || 0;
    return 1 + w * 0.35;
  }

  updateMenu(dt) {
    // the floe bobs gently on the swell; Pebble idles about
    this.tiltVec.multiplyScalar(Math.exp(-dt * 3));
    this.applyFloe(dt, true);
    const faceYaw = this.state === "collection" ? Math.sin(this.time * 0.5) * 0.8 : -this.yaw;
    const a = this.state === "menu" && this.antics.active ? this.antics : null;
    this.penguin.update(dt, {
      vel: new THREE.Vector2(),
      menu: true,
      faceYaw: a ? a.cameraYaw() + a.yaw : faceYaw,
      override: a?.clip,
      spin: a ? a.spin : 0,
      after: this.antics.applyPose,
    });
    this.penguin.setShadow(true, 0.8);
  }

  /*
   * Floe pose from tiltVec (degrees) and yaw, plus a gentle bob.
   * Pebble feels the full tilt, but the floe is drawn tipping only VISUAL_TILT of it and
   * rising a little as it tips. Drawn at full tilt, the low edge would dip under the
   * waterline and hide Pebble before it could fall off.
   */
  applyFloe(dt, bobOnly = false) {
    const g = this.platform.group;
    const t = this.time;
    const amp = this.waveAmp();
    const bobX = Math.sin(t * 0.8) * 0.6 * amp;
    const bobZ = Math.cos(t * 0.67) * 0.5 * amp;
    const tx = this.tiltVec.x + (bobOnly ? bobX : 0);
    const tz = this.tiltVec.y + (bobOnly ? bobZ : 0);
    const mag = Math.hypot(tx, tz);
    const shown = bobOnly ? mag : mag * VISUAL_TILT;
    if (mag > 1e-4) {
      const axis = this._v.set(tx / mag, 0, tz / mag);
      axis.crossVectors(UP, axis).normalize();
      this._q.setFromAxisAngle(axis, mag * DEG);
      this._qShown.setFromAxisAngle(axis, shown * DEG);
    } else {
      this._q.identity();
      this._qShown.identity();
    }
    this._qYaw.setFromAxisAngle(UP, this.yaw);
    g.quaternion.copy(this._qYaw).multiply(this._qShown);
    g.position.y = waveHeight(0, 0, t, amp) * 0.55 + Math.sin(shown * DEG) * 2.2;
    // gravity in the floe frame (the tilt only; yaw doesn't change "down")
    this._down.set(0, -1, 0).applyQuaternion(this._qInv.copy(this._q).invert());
    this.physics.setDown(this._down);
  }

  tension() {
    const run = this.run;
    if (!run || !this.physics.penguin) return 0;
    const p = this.physics.penguin.position;
    const edge = this.platform.edgeDistance(p.x, p.z);
    let t = run.teeter > 0 ? 1 : THREE.MathUtils.clamp(1 - edge / 0.5, 0, 1) * 0.6;
    if (run.actions !== Infinity && run.actions === 0) t = Math.max(t, 0.3);
    return t;
  }

  updateRun(dt) {
    const run = this.run;
    const lv = run.level;
    const tu = lv.tuning;
    run.phaseT += dt;
    const playing = run.phase === "play";
    const pb = this.physics.penguin;

    // ---------------------------------------------------------- tilt + buoyancy
    const input = this.input.update(dt);
    if (lv.tuning.spin) this.yaw += tu.spin * dt;
    const target = new THREE.Vector2();
    if (playing || run.phase === "falling") {
      // player input: screen right = +x, screen forward = -z, turned into the floe frame
      const ix = input.x * INPUT_TILT;
      const iz = -input.y * INPUT_TILT;
      const c = Math.cos(-this.yaw);
      const s = Math.sin(-this.yaw);
      target.set(ix * c + iz * s, -ix * s + iz * c);
      if (pb && playing) {
        // the floe sinks toward Pebble's side; smaller floes tip further
        const cen = this.platform.centroid();
        const n = Math.max(4, this.platform.solidCount);
        const k = tu.lean * Math.sqrt(FULL_FLOE / n);
        target.x += (pb.position.x - cen.x) * k;
        target.y += (pb.position.z - cen.y) * k;
      }
      if (tu.waves) {
        target.x += Math.sin(this.time * 0.9) * tu.waves;
        target.y += Math.cos(this.time * 0.71 + 1) * tu.waves * 0.8;
      }
      if (target.length() > MAX_TILT) target.setLength(MAX_TILT);
    }
    // impacts (waves, icebergs) rock the floe on a damped spring
    this.rockVel.x += (-this.rock.x * 18 - this.rockVel.x * 3.2) * dt;
    this.rockVel.y += (-this.rock.y * 18 - this.rockVel.y * 3.2) * dt;
    this.rock.addScaledVector(this.rockVel, dt);
    target.add(this.rock);
    const resp = playing ? tu.response || 6 : 3;
    this.tiltVec.lerp(target, 1 - Math.exp(-resp * dt));
    this.applyFloe(dt, !playing && run.phase !== "falling");

    // ---------------------------------------------------------- physics
    if (pb && playing) {
      // Pebble's grip: when it teeters it flaps and leans back toward the ice for a moment
      const gust = this.hazards.force;
      let extra = gust.lengthSq() > 0 ? { x: gust.x, y: 0, z: gust.z } : null;
      if (run.teeter > 0 && run.teeterHold < 0.9) {
        const nearest = this.nearestSupport(pb.position.x, pb.position.z);
        if (nearest) {
          const dx = nearest.x - pb.position.x;
          const dz = nearest.z - pb.position.z;
          const d = Math.hypot(dx, dz) || 1;
          const f = 7.5 * tu.grip * (1 - run.teeterHold / 0.9);
          extra = { x: (dx / d) * f + (extra?.x || 0) * 0.5, y: 0, z: (dz / d) * f + (extra?.z || 0) * 0.5 };
        }
      }
      this.physics.step(dt, {
        traction: () => {
          const c = this.platform.solidAt(pb.position.x, pb.position.z);
          const base = 1.7 * (tu.traction ?? 1);
          return base * (c ? ICE_TYPES[c.type].traction : 1);
        },
        extraForce: extra,
      });
    }

    // ---------------------------------------------------------- Pebble state
    let teeter = false;
    let slippery = false;
    this.standCell = null;
    if (pb && !run.fall) {
      const p = pb.position;
      this.penguin.root.position.set(p.x, p.y - PENGUIN_RADIUS, p.z);
      this.penguinVel.set(pb.velocity.x, pb.velocity.z);
      if (!playing) this.penguinVel.set(0, 0);
      const cell = this.platform.solidAt(p.x, p.z);
      this.standCell = cell && p.y > PENGUIN_RADIUS * 0.6 ? cell : null;
      slippery = cell?.type === "slippery";
      teeter = playing && !this.standCell && p.y > -0.08;
      if (teeter) {
        if (run.teeter === 0) {
          run.slips += 1;
          const lost = run.scoring.dropCombo();
          this.audio.play("uhoh");
          this.say(lost >= 2 ? "Combo lost!" : ["Whoa!", "Nooo!", "Help!"][Math.floor(Math.random() * 3)], true);
          this.vibrate(30);
        }
        run.teeter += dt;
        run.teeterHold += dt;
      } else {
        run.teeter = 0;
        run.teeterHold = Math.max(0, run.teeterHold - dt * 0.5);
      }
      if (playing && p.y < -0.3) this.startFall();
      // footsteps and slide hiss
      const sp = this.penguinVel.length();
      if (playing && this.physics.grounded) {
        if (this.penguin.state === "Walk" && Math.floor(this.time * Math.max(3, sp * 6)) !== this._stepTick) {
          this._stepTick = Math.floor(this.time * Math.max(3, sp * 6));
          this.audio.play("step");
        }
        this.audio.setSlide(sp > 0.6 ? sp * (slippery ? 1.4 : 0.8) : 0);
      } else this.audio.setSlide(0);
    }

    const edge = pb ? this.platform.edgeDistance(pb.position.x, pb.position.z) : 1;
    this.penguin.update(dt, {
      vel: this.penguinVel,
      teeter,
      slippery,
      falling: !!run.fall && run.fall.t < (run.fall.splashT ?? 99) + 0.4,
      celebrate: run.phase === "clear" && run.clearKind !== "silent",
      edge: playing ? edge : 1,
      faceYaw: -this.yaw,
      lean: teeter ? -0.25 : 0,
    });
    this.penguin.setShadow(!run.fall && !!this.standCell, 1);
    if (run.fall) this.updateFall(dt);

    // ---------------------------------------------------------- phases
    if (run.armed) {
      run.armedT -= dt;
      if (run.armedT <= 0 || run.armed.state !== "solid") this.disarm();
    }
    if (run.phase === "intro") {
      if (run.phaseT > 1.5 && !this.paused) this.setPhase("play");
    } else if (playing) {
      run.survival += dt;
      run.roundElapsed += dt;
      run.scoring.update(dt);
      this.updatePickups(dt);
      if (run.mode === "time_attack") {
        run.timeLeft -= dt;
        if (run.timeLeft <= 0) {
          run.timeLeft = 0;
          this.finishTimeAttack();
        } else if (this.platform.solidCount <= TIME_ATTACK.clearAt && run.pending === 0 && this.isSafe()) {
          this.waveClear();
        }
      } else if (run.mode === "classic") {
        if (run.actions <= 0 && run.pending === 0 && !this.hammers.busy) {
          if (this.isSafe()) run.settle += dt;
          else run.settle = Math.max(0, run.settle - dt * 2);
          const left = Math.ceil(2 - run.settle);
          this.ui.hint(left > 0 ? `Out of swings: stay on the ice! ${left}` : "Safe!", 0.3);
          if (run.settle >= 2) this.roundClear();
        }
      } else {
        this.updateChallenge(dt);
      }
    } else if (run.phase === "clear") {
      if (run.phaseT > 2.3) this.afterClear();
    } else if (run.phase === "transition") {
      this.updateTransition(dt);
    }
    this.ui.updateHud(this.hudState());
  }

  isSafe() {
    return !!this.standCell && this.physics.grounded && this.run.teeter === 0;
  }

  nearestSupport(x, z) {
    let best = null;
    let bd = Infinity;
    for (const c of this.platform.list) {
      if (c.state !== "solid") continue;
      const d = (c.x - x) ** 2 + (c.z - z) ** 2;
      if (d < bd) {
        bd = d;
        best = c;
      }
    }
    return best;
  }

  // ================================================================ challenge logic
  objectiveProgress() {
    const run = this.run;
    const o = run.level.objective;
    switch (o.type) {
      case "break":
        return { met: run.blocks >= o.count, text: `${Math.min(run.blocks, o.count)}/${o.count} broken` };
      case "remain": {
        const n = this.platform.solidCount;
        return { met: n <= o.count, text: `${n} left · goal ${o.count}` };
      }
      case "targets": {
        const all = this.platform.list.filter((c) => c.target);
        const gone = all.filter((c) => c.state !== "solid").length;
        return { met: gone === all.length, text: `🎯 ${gone}/${all.length} flags` };
      }
      case "survive": {
        const t = Math.min(o.time, Math.floor(run.roundElapsed));
        return { met: run.roundElapsed >= o.time && run.blocks >= o.breaks, text: `${t}/${o.time}s · ${Math.min(run.blocks, o.breaks)}/${o.breaks} broken` };
      }
      case "score":
        return { met: run.scoring.score >= o.count, text: `${run.scoring.score.toLocaleString()}/${o.count.toLocaleString()}` };
      default:
        return { met: false, text: "" };
    }
  }

  updateChallenge(dt) {
    const run = this.run;
    const prog = this.objectiveProgress();
    run.objectiveMet = prog.met;
    if (prog.met) {
      if (this.isSafe()) run.metT += dt;
      if (run.metT > 1.0 && run.pending === 0) {
        run.clearKind = "challenge";
        this.challengeWin();
      }
      return;
    }
    // can't win any more: out of swings and nothing left to wait for
    const o = run.level.objective;
    const waiting = o.type === "survive" && run.blocks >= o.breaks;
    if (run.actions <= 0 && run.pending === 0 && !this.hammers.busy && !waiting) {
      run.outT += dt;
      if (run.outT > 1.6) this.endRun("failed");
    }
  }

  challengeWin() {
    const run = this.run;
    const bonus = run.scoring.addBonus(Scoring.challengeBonus(run.challengeIndex));
    if (run.slips === 0) run.scoring.addBonus(1000);
    this.ui.banner("CHALLENGE COMPLETE!", `+${bonus.toLocaleString()}`, "warm");
    this.audio.play("victory");
    this.audio.play("happy");
    this.say("Yay!", true);
    this.setPhase("clear");
    this.input.setEnabled(false);
  }

  // ================================================================ round flow
  roundClear() {
    const run = this.run;
    run.roundsCleared += 1;
    run.clearKind = "round";
    run.scoring.dropCombo(); // the clock stops between rounds, so a combo would carry over
    const bonus = run.scoring.addBonus(Scoring.roundBonus(run.round));
    let sub = `Survival bonus +${bonus.toLocaleString()}`;
    if (run.slips === 0) {
      run.scoring.addBonus(1000);
      sub += " · PERFECT +1,000";
    }
    this.ui.banner(`ROUND ${run.round} CLEAR!`, sub, "warm");
    this.ui.hint(null);
    this.audio.play("victory");
    this.audio.play("happy");
    this.say(["Yay!", "Phew!", "Woohoo!"][Math.floor(Math.random() * 3)], true);
    this.vibrate([20, 40, 20]);
    this.setPhase("clear");
    this.input.setEnabled(false);
    this.ui.bumpScore();
    if (run.round > this.save.bestRound) {
      this.save.bestRound = run.round;
      this.checkUnlocks();
    }
  }

  waveClear() {
    const run = this.run;
    run.roundsCleared += 1;
    run.clearKind = "silent";
    const bonus = run.scoring.addBonus(750 * run.round);
    run.timeLeft += TIME_ATTACK.waveBonusTime;
    this.ui.banner(`WAVE ${run.round} CLEAR!`, `+${bonus.toLocaleString()} · +${TIME_ATTACK.waveBonusTime}s`, "warm");
    this.audio.play("victory");
    this.say("Yay!", true);
    if (run.roundsCleared > this.save.bestWave) {
      this.save.bestWave = run.roundsCleared;
      this.checkUnlocks();
    }
    run.round += 1;
    this.startTransition(this.levelFor(run));
  }

  afterClear() {
    const run = this.run;
    if (run.mode === "challenge") {
      this.endRun("won");
      return;
    }
    run.round += 1;
    this.startTransition(this.levelFor(run));
  }

  startTransition(level) {
    const run = this.run;
    const from = this.penguin.root.position.clone();
    this.physics.removePenguin();
    run.level = level;
    run.actions = level.actions;
    run.slips = 0;
    run.settle = 0;
    run.roundElapsed = 0;
    run.teeter = 0;
    this.resetExtras();
    this.platform.build(level, { rise: true });
    this.tagCells();
    this.input.setTiltLocked(!!level.noTilt);
    this.audio.play("freeze");
    this.penguin.react("Hop");
    run.jump = { from, to: new THREE.Vector3(level.spawn.gx, 0, level.spawn.gz), t: 0, dur: run.mode === "time_attack" ? 0.8 : 1.1 };
    run.phase = "transition";
    run.phaseT = 0;
    this.input.setEnabled(false);
    this.queueIntroCardsForLevel(level);
  }

  queueIntroCardsForLevel(level) {
    const present = new Set(level.cells.map((c) => c.type));
    const fresh = TYPE_ORDER.filter((t) => present.has(t) && !this.save.seenTypes.includes(t));
    if (!fresh.length) return;
    this.later(0.9, () => this.queueIntroCards());
  }

  updateTransition(dt) {
    const run = this.run;
    const j = run.jump;
    j.t += dt;
    const k = Math.min(1, j.t / j.dur);
    const e = k * k * (3 - 2 * k);
    this.penguin.root.position.lerpVectors(j.from, j.to, e);
    this.penguin.root.position.y += Math.sin(k * Math.PI) * 1.4;
    if (k >= 1) {
      this.physics.createPenguin(j.to.x, j.to.z);
      run.jump = null;
      if (run.mode === "time_attack") {
        run.phase = "play";
        run.phaseT = 0;
        this.input.setEnabled(true);
      } else this.setPhase("intro");
    }
  }

  // ================================================================ falling + ending
  startFall() {
    const run = this.run;
    const pb = this.physics.penguin;
    run.fall = {
      pos: new THREE.Vector3(pb.position.x, pb.position.y - PENGUIN_RADIUS, pb.position.z),
      vel: new THREE.Vector3(pb.velocity.x * 0.8, Math.min(pb.velocity.y, 0), pb.velocity.z * 0.8),
      t: 0,
      splashT: null,
    };
    this.physics.removePenguin();
    run.phase = "falling";
    run.phaseT = 0;
    this.input.setEnabled(false);
    this.disarm();
    this.ui.hint(null);
    this.audio.play("scream");
    this.audio.setSlide(0);
    this.say("AAAH!", true);
    this.camRig.setMode("falling");
    run.scoring.dropCombo();
  }

  updateFall(dt) {
    const f = this.run.fall;
    f.t += dt;
    const sea = WATER_Y - this.platform.group.position.y;
    if (f.splashT === null) {
      f.vel.y -= 9.8 * dt;
      f.pos.addScaledVector(f.vel, dt);
      if (f.pos.y < sea - 0.25) {
        f.splashT = f.t;
        const w = this.penguinWorld(new THREE.Vector3(), 0);
        w.y = WATER_Y;
        this.fx.ripples.spawn(w.x, w.z, 2.2, 1.6, this.time);
        this.later(0.25, () => this.fx.ripples.spawn(w.x, w.z, 1.4, 1.3, this.time));
        this.fx.sparks.emit(w, { count: 70, speed: 2.6, up: 5.5, color: "#ffffff", color2: "#5fc8f5", size: 12, life: 1.1 });
        this.audio.play("splash", { size: 2 });
        this.camRig.shake(0.5);
        this.vibrate([60, 40, 120]);
      }
    } else {
      // under, then bob back up looking very sorry for itself
      const since = f.t - f.splashT;
      const sink = since < 0.45 ? -0.9 * Math.sin((since / 0.45) * Math.PI * 0.5) : -0.9 + Math.min(1, (since - 0.45) / 0.5) * 0.45;
      f.pos.y = sea - 0.1 + sink + Math.sin(this.time * 3) * 0.03 * Math.min(1, since);
      f.vel.multiplyScalar(Math.exp(-dt * 3));
      f.pos.x += f.vel.x * dt;
      f.pos.z += f.vel.z * dt;
      if (since > 0.6) this.penguin.shiverTime = 5;
      if (since > 1.7 && this.run.phase === "falling") {
        this.run.phase = "over";
        this.endRun(this.run.mode === "challenge" ? "failed" : "fall");
      }
    }
    this.penguin.root.position.copy(f.pos);
  }

  finishTimeAttack() {
    const run = this.run;
    const bonus = run.scoring.addBonus(2000);
    this.ui.banner("TIME'S UP!", `Still dry! +${bonus.toLocaleString()}`, "warm");
    this.audio.play("victory");
    this.say("Made it!", true);
    run.clearKind = "timeup";
    run.phase = "clear";
    run.phaseT = 0;
    this.input.setEnabled(false);
    this.later(2.2, () => this.endRun("time"));
  }

  endRun(reason) {
    const run = this.run;
    if (!run || run.ended) return;
    run.ended = true;
    run.phase = "over";
    this.input.setEnabled(false);
    this.audio.setSlide(0);
    this.ui.hint(null);
    const sc = run.scoring;
    const save = this.save;
    save.gamesPlayed += 1;
    save.totalBlocks += run.blocks;
    save.totalPickups += run.pickupCount;
    save.totalDodges += run.dodges;
    save.totalScore += sc.score;
    save.bestCombo = Math.max(save.bestCombo, sc.bestCombo);
    const prevLongest = save.longestSurvival;
    save.longestSurvival = Math.max(save.longestSurvival, run.survival);
    const results = {
      mode: run.mode,
      reason,
      score: sc.score,
      blocks: run.blocks,
      survival: run.survival,
      longest: save.longestSurvival,
      newLongest: run.survival > prevLongest && run.survival > 5,
      bestCombo: sc.bestCombo,
      bonus: sc.bonusPoints,
      pickups: run.pickupCount,
      rounds: run.roundsCleared,
      round: run.round,
    };
    if (run.mode === "challenge") {
      const def = CHALLENGES[run.challengeIndex];
      const won = reason === "won";
      const rec = save.challenges[def.id] || { done: false, best: 0 };
      results.newChallengeBest = won && rec.done && sc.score > (rec.best || 0);
      if (won) {
        rec.done = true;
        rec.best = Math.max(rec.best || 0, sc.score);
      }
      save.challenges[def.id] = rec;
      results.won = won;
      results.challenge = def;
      results.index = run.challengeIndex;
      results.hasNext = run.challengeIndex + 1 < CHALLENGES.length;
      results.failText = reason === "failed" && !run.fall ? "Out of swings before the goal was met." : "Pebble fell in!";
      if (!won) this.audio.play("gameOver");
    } else {
      const key = run.mode;
      results.prevBest = save.best[key] || 0;
      results.newBest = sc.score > results.prevBest;
      if (results.newBest) save.best[key] = sc.score;
      results.best = save.best[key];
      if (reason === "fall") this.audio.play("gameOver");
    }
    this.checkUnlocks(true); // the results screen celebrates these, no toasts needed
    const unlocked = run.unlockedSkins;
    results.unlocked = unlocked;
    storeSave(save);
    this.camRig.setMode("results");
    this.audio.playMusic("menu");
    this.later(0.2, () => this.onRunEnd?.(results, unlocked));
  }

  checkUnlocks(quiet = false) {
    const fresh = checkUnlocks(this.save);
    if (this.run) this.run.unlockedSkins.push(...fresh); // celebrated again on the results screen
    if (fresh.length) this.ui.renderNewSkins(this.save);
    for (const skin of quiet ? [] : fresh) {
      this.ui.toast(`🐧 New penguin unlocked: ${skin.name}!`);
      this.audio.play("unlock");
    }
    if (fresh.length) storeSave(this.save);
    return fresh;
  }

  // ================================================================ power-ups
  resetExtras() {
    const run = this.run;
    this.pickups.clear();
    this.hazards.reset();
    this.rock.set(0, 0);
    this.rockVel.set(0, 0);
    if (run) run.pickupT = 2.5 + Math.random() * 2;
  }

  extrasAllowed() {
    // power-ups drop in Classic and Time Attack, and in challenges that ask for them
    return !!this.run && (this.run.mode !== "challenge" || !!this.run.level?.def?.pickups);
  }

  updatePickups(dt) {
    const run = this.run;
    if (!this.extrasAllowed()) return;
    run.pickupT -= dt;
    if (run.pickupT <= 0) {
      if (this.pickups.alive.length < 2) this.spawnPickup();
      run.pickupT = run.mode === "time_attack" ? 3.5 + Math.random() * 3 : 4.5 + Math.random() * 4;
    }
    const pb = this.physics.penguin;
    if (pb && pb.position.y > 0.1) {
      const item = this.pickups.near(pb.position.x, pb.position.z);
      if (item) this.collectPickup(item);
    }
  }

  // Somewhere Pebble can reach: not underfoot, not too far, never on crumbly ice.
  spawnPickup() {
    const pb = this.physics.penguin;
    if (!pb) return;
    const taken = new Set(this.pickups.alive.map((i) => i.cell));
    const options = this.platform.list.filter((c) => {
      if (c.state !== "solid" || c.busy || taken.has(c) || c.type === "unstable") return false;
      const d = Math.hypot(c.x - pb.position.x, c.z - pb.position.z);
      return d >= 1.4 && d <= 3.8;
    });
    if (!options.length) return;
    const cell = options[Math.floor(Math.random() * options.length)];
    const type = this.pickups.pickType();
    this.pickups.spawn(cell, type);
    this.audio.play("appear");
    this.firstSight(type, PICKUPS[type], "Walk Pebble onto it to collect it");
  }

  collectPickup(item) {
    const run = this.run;
    const def = item.def;
    const sc = run.scoring;
    this.pickups.collect(item);
    run.pickupCount += 1;
    const pos = this.pickups.worldPosition(item);
    this.fx.sparks.emit(pos, { count: 30, speed: 2.2, up: 2.6, color: def.color, color2: "#ffffff", size: 11, life: 0.9, gravity: 4 });
    this.penguin.react("Hop");
    this.audio.play("pickup");
    this.vibrate(20);
    if (def.points) {
      const pts = sc.addPickup(def.points);
      this.popupAt(pos, `+${pts.toLocaleString()}`, "big");
      this.say(item.type === "gem" ? "Shiny!" : "Yum!", true);
    } else if (def.combo) {
      const combo = sc.bumpCombo(def.combo);
      this.popupAt(pos, `COMBO x${sc.multiplier}`, "big");
      this.audio.play("combo", { level: combo });
      this.say("Combo!", true);
    } else if (def.duration) {
      sc.startBoost(2, def.duration);
      this.ui.banner("DOUBLE POINTS!", `${def.duration} seconds`, "warm");
      this.audio.play("powerup");
      this.say("Woohoo!", true);
    }
    this.ui.bumpScore();
  }

  onPickupLost(item) {
    if (item.state === "falling") {
      const p = this.pickups.worldPosition(item);
      p.y = WATER_Y;
      this.fx.ripples.spawn(p.x, p.z, 0.6, 0.9, this.time);
      this.fx.sparks.emit(p, { count: 8, speed: 0.8, up: 1.6, color: "#ffffff", color2: item.def.color, size: 8, life: 0.6 });
      this.audio.play("splash", { size: 0.4 });
    }
  }

  // The first time a power-up or hazard shows up, say what it is.
  firstSight(id, def, extra = "") {
    const seen = this.save.seenExtras;
    if (seen.includes(id)) return;
    seen.push(id);
    storeSave(this.save);
    this.ui.toast(`New! ${def.icon ? def.icon + " " : ""}${def.name}: ${extra ? extra + ". " : ""}${def.text}`);
  }

  // ================================================================ hazards
  onHazard(id) {
    this.firstSight(id, HAZARDS[id]);
  }

  // A floe-frame shove from a wave or an iceberg: the floe rocks that way.
  rockFloe(dirLocal, degrees) {
    this.rockVel.x += dirLocal.x * degrees * 6;
    this.rockVel.y += dirLocal.z * degrees * 6;
  }

  onHazardHit(id) {
    if (!this.run || this.run.phase !== "play") return;
    const lines = { fish: ["Oof!", "Fishy!", "Hey!"], wave: ["Whoa!", "Splash!", "Brrr!"], berg: ["Yikes!", "Whoa!", "Hold on!"] }[id] || ["Whoa!"];
    this.say(lines[Math.floor(Math.random() * lines.length)], true);
    this.audio.play(id === "fish" ? "squeak" : "uhoh");
    this.penguin.react("Hop");
    if (id === "fish") {
      this.audio.play("clunk");
      this.camRig.shake(0.3);
      this.vibrate(40);
    }
  }

  onHazardDodged(id) {
    const run = this.run;
    if (!run || run.phase !== "play" || id !== "fish") return;
    run.dodges += 1;
    const pts = run.scoring.addPickup(100);
    this.popupAt(this.penguinWorld(undefined, 1.1), `DODGED! +${pts}`, "small");
  }

  // An iceberg hit: one mallet's worth of damage, no points.
  hazardHitCell(cell) {
    if (cell.state !== "solid") return;
    const pos = this.platform.worldPosition(cell, new THREE.Vector3(), 0.05);
    this.fx.sparks.emit(pos, { count: 14, speed: 2.4, up: 2.6, color: "#ffffff", color2: "#9fe4ff", size: 9, life: 0.7 });
    if (cell.type === "unstable" || this.platform.hit(cell)) this.crumble(cell);
    else this.audio.play("crack", { heavy: true });
  }

  // ================================================================ HUD
  hudState() {
    const run = this.run;
    if (!run) return null;
    const sc = run.scoring;
    let mode;
    if (run.mode === "classic") mode = `ROUND ${run.round}`;
    else if (run.mode === "time_attack") mode = `WAVE ${run.round}`;
    else mode = `${run.challengeIndex + 1}. ${run.level.def.name.toUpperCase()}`;
    const time = run.mode === "time_attack" ? run.timeLeft : run.survival;
    return {
      mode,
      score: sc.score,
      combo: sc.combo,
      mult: sc.multiplier,
      comboFrac: sc.combo > 0 ? sc.comboTimer / sc.comboWindow : 0,
      actions: run.actions,
      blocks: this.platform.solidCount,
      time,
      countdown: run.mode === "time_attack",
      objective: run.mode === "challenge" ? this.objectiveProgress() : null,
      showCalibrate: this.input.scheme === "gyro",
      boost: sc.boost > 1 ? sc.boostTime : 0,
      boostFrac: sc.boostDuration ? sc.boostTime / sc.boostDuration : 0,
    };
  }

  // ================================================================ performance
  fpsMonitor(dt) {
    const f = this.fps;
    f.frames++;
    f.t += dt;
    if (f.t < 3) return;
    const fps = f.frames / f.t;
    f.frames = 0;
    f.t = 0;
    if (this.settings.quality !== "auto" || this.state !== "run") return;
    if (fps < 38) f.low++;
    else f.low = 0;
    if (f.low >= 2 && this.stage.qualityName !== "low") {
      f.low = 0;
      this.onAutoDowngrade?.();
    }
  }
}
