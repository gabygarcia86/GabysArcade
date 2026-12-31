// The game orchestrator: renderer, lights, main loop, state flow (menu, levels, cinematics,
// results, game over, victory), boss intros and finishers, settings and save integration.
import * as THREE from 'three';
import { World } from './world.js';
import { Particles } from './particles.js';
import { Combat } from './combat.js';
import { Weather } from './weather.js';
import { EnemyManager } from './enemies.js';
import { Destructibles } from './destructibles.js';
import { Powerups } from './powerups.js';
import { Scoring, POINTS } from './scoring.js';
import { Progression, LEVEL_COUNT } from './progression.js';
import { AudioEngine } from './audio.js';
import { Controls } from './controls.js';
import { CameraRig } from './camera.js';
import { UI } from './ui.js';
import { LevelManager } from './levels.js';
import { PostFX } from './postfx.js';
import { Player } from './player.js';
import { Shared } from './shared.js';
import { SHADOW_BOX } from './softshadows.js';
import { WaterMirror } from './water.js';
import { later, holdBackground } from './assets.js';
import { restOf } from './needs.js';
import { PRESETS, PRESET_ORDER, SHADOW_SIZE, activePreset, detail, guessQuality } from './config.js';
import { CHAPTERS, ENDING } from './story.js';
import { clamp, lerp, isTouchDevice } from './utils.js';

export class Game {
  constructor() {
    this.state = 'boot';
    this.cinematic = false;
    this.levelIndex = 1;
    this.levelDef = null;
    this.player = null;
    this.run = null;
    this.dynRes = 1;
    this.fpsLow = 0;
  }

  async init(onProgress = () => {}) {
    this.save = new Progression();
    const s = this.save.settings;
    // Auto measures nothing up front: it starts from a safe guess and steps down when frames stay slow.
    // Saves from before the separate switches get the switches of their preset.
    if (s.quality === 'auto' && !s.auto) this.applyPreset('auto', true);
    else if (typeof s.volumetric !== 'string') this.applyPreset(s.quality, true);
    onProgress(0.04, 'Forging the blade...');

    // Renderer.
    const host = document.getElementById('canvas-host');
    this.renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance', stencil: false });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.info.autoReset = false;
    host.appendChild(this.renderer.domElement);
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.1, 1000);
    this.camera.layers.enable(1); // small things that the water's mirror leaves out
    this.scene.add(this.camera);

    // Lights.
    const hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 1);
    const sun = new THREE.DirectionalLight(0xffffff, 2);
    sun.castShadow = true;
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.03;
    const sc = sun.shadow.camera;
    const B = SHADOW_BOX;
    sc.left = -B.half; sc.right = B.half; sc.top = B.half; sc.bottom = -B.half; sc.near = B.near; sc.far = B.far;
    const ambient = new THREE.AmbientLight(0xffffff, 0.15);
    this.scene.add(hemi, sun, sun.target, ambient);
    const points = [];
    this.lights = { hemi, sun, ambient, points, sunDir: new THREE.Vector3(0.4, 0.8, 0.3) };

    // Systems.
    this.world = new World();
    this.particles = new Particles(this.scene, (x, z) => this.world.height(x, z));
    this.combat = new Combat(this);
    this.combat.attach(this.scene);
    this.weather = new Weather(this);
    this.enemies = new EnemyManager(this);
    this.destructibles = new Destructibles(this);
    this.powerups = new Powerups(this);
    this.scoring = new Scoring(this);
    this.audio = new AudioEngine(this);
    this.controls = new Controls(this, this.renderer.domElement);
    this.cam = new CameraRig(this, this.camera);
    this.ui = new UI(this);
    this.level = new LevelManager(this);
    this.post = new PostFX(this.renderer, this.scene, this.camera);
    this.mirror = new WaterMirror(this.renderer, this.scene);
    if (this.controls.isTouch) document.body.classList.add('touch');
    onProgress(0.1, 'Raising the banners...');

    this.applySettings();
    addEventListener('resize', () => this.resize());
    document.addEventListener('fullscreenchange', () => this.resize());
    document.addEventListener('webkitfullscreenchange', () => this.resize());
    document.addEventListener('visibilitychange', () => { if (document.hidden && this.state === 'playing' && !this.cinematic) this.pause(); });
    this.resize();

  }

  // The scene behind the main menu. Rejects when a download fails; it can simply be called again.
  get menuLevel() { return Math.min(this.save.data.unlocked, this.level.count); }
  async openMenu(onProgress = () => {}) {
    await this.level.fetch(this.menuLevel, { menu: true }, (v) => onProgress(0.1 + v * 0.85));
    onProgress(0.96, 'Lighting the lanterns...');
    await this.level.load(this.menuLevel, { menu: true });
    this.state = 'menu';
    this._menuCamera();
    this.last = performance.now();
    this.renderer.setAnimationLoop(() => this.frame());
  }

  // Everything the menu didn't need, most useful first.
  fetchRest() { later(restOf(this.state === 'menu' ? this.menuLevel : this.levelIndex, this.save.settings)); }

  // Downloads what a chapter needs behind the loading screen. Most of it is usually here already.
  // Resolves to false when the player chose to go back to the menu instead.
  async fetchFor(index, opts, title, canLeave = true) {
    for (;;) {
      this.ui.loading(title);
      let waiting = true;
      const left = new Promise((r) => setTimeout(() => { if (waiting) this.ui.loadingAsk({ canLeave }).then(() => r('leave')); }, 1200));
      try {
        const how = await Promise.race([this.level.fetch(index, opts, (v) => { if (waiting) this.ui.loadingShare(v * 0.95); }), left]);
        waiting = false;
        if (how === 'leave') return false;
        await new Promise((r) => setTimeout(r, 30)); // lets the full bar show before the level is built
        return true;
      } catch (e) {
        waiting = false;
        if (!e.download) throw e;
        const how = await this.ui.loadingAsk({ text: "This chapter couldn't be downloaded. Check your internet connection.", canLeave });
        if (how === 'leave') return false;
      }
    }
  }

  // ---------------------------------------------------------------- settings
  // q: a preset, or 'auto' for the one that suits this device.
  applyPreset(q, silent) {
    const s = this.save.settings;
    if (q !== 'auto' && !PRESETS[q]) return;
    if (q === 'auto') s.auto = guessQuality();
    s.quality = q;
    s.own = {}; // switches the player changed since: they outlast a step down in Auto
    Object.assign(s, PRESETS[activePreset(s)]);
    this.dynRes = 1;
    this.slow = this.fast = 0;
    if (!silent) this.applySettings();
  }
  applySettings(key) {
    const s = this.save.settings;
    if (!this.renderer) return;
    const D = detail(s);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.renderer.setPixelRatio(dpr * s.resolution * this.dynRes);
    // Shadows: a small plain map on Low and Medium, soft edges that widen with distance above that.
    const on = s.shadows !== 'off', size = SHADOW_SIZE[s.shadows] || 1024, sun = this.lights.sun;
    const type = s.shadows === 'high' || s.shadows === 'ultra' ? THREE.BasicShadowMap : THREE.PCFShadowMap;
    const sm = this.renderer.shadowMap;
    const dirty = sm.enabled !== on || sm.type !== type;
    if (sun.shadow.mapSize.x !== size || sm.type !== type) {
      sun.shadow.mapSize.set(size, size);
      if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
    }
    sm.enabled = on; sm.type = type;
    sun.castShadow = on;
    if (this.levelGroup) this.levelGroup.traverse((o) => { if (o.isMesh && o.userData.shadow !== undefined) o.castShadow = on && o.userData.shadow; });
    if (dirty) this.scene.traverse((o) => { if (o.material) for (const m of [].concat(o.material)) m.needsUpdate = true; });
    // Lamps and fires that really light the scene.
    const pts = this.lights.points;
    while (pts.length < D.lights) { const p = new THREE.PointLight(0xff8a3a, 0, 18, 1.6); this.scene.add(p); pts.push(p); }
    while (pts.length > D.lights) { const p = pts.pop(); p.removeFromParent(); p.dispose(); }
    this.particles.density = s.particles;
    this.post.configure({ post: !!s.post, bloom: !!s.bloom, ao: !!s.ao, rays: s.volumetric === 'full', samples: D.samples });
    this.mirror.setEnabled(!!s.reflections);
    if (this.level && this.level.shafts) this.level.shafts.visible = s.volumetric !== 'off';
    if (this.level) this.level.applyFoliage();
    if (this.audio) this.audio.applyVolumes();
    if (key === 'drawDistance' && this.levelDef) this.level.applyDrawDistance();
    this.resize();
  }
  resize() {
    const w = innerWidth, h = innerHeight;
    this.renderer.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.post.setSize();
    this.particles.setScale(h * this.renderer.getPixelRatio());
  }
  // Slow frames: first the picture gets a little coarser, step by step. If that isn't enough and the
  // player left the choice to the game, the next preset down takes over. A preset the player picked stays.
  reportFps(fps) {
    if (this.state !== 'playing' || document.hidden) return;
    const s = this.save.settings, goal = isTouchDevice() ? 28 : 45;
    this.slow = fps < goal ? (this.slow || 0) + 1 : Math.max(0, (this.slow || 0) - 1);
    this.fast = fps > 57 ? (this.fast || 0) + 1 : 0;
    if (this.slow >= 5) {
      this.slow = 0;
      if (this.dynRes > 0.65) { this.dynRes = Math.max(0.6, this.dynRes - 0.1); this.applySettings(); return; }
      const i = PRESET_ORDER.indexOf(activePreset(s));
      if (s.quality === 'auto' && i > 0) { s.auto = PRESET_ORDER[i - 1]; Object.assign(s, PRESETS[s.auto], s.own); this.dynRes = 0.8; this.save.save(); this.applySettings(); }
    } else if (this.fast >= 14 && this.dynRes < 1) { this.fast = 0; this.dynRes = Math.min(1, this.dynRes + 0.1); this.applySettings(); }
  }

  isFullscreen() { return !!(document.fullscreenElement || document.webkitFullscreenElement); }
  async requestFullscreen() {
    if (!this.save.settings.fullscreen || this.isFullscreen()) return;
    const el = document.documentElement;
    const req = el.requestFullscreen || el.webkitRequestFullscreen;
    if (!req) return;
    try {
      await req.call(el, { navigationUI: 'hide' });
      if (screen.orientation && screen.orientation.lock && isTouchDevice()) screen.orientation.lock('landscape').catch(() => {});
    } catch (e) { /* the browser refused; keep playing windowed */ }
  }
  async toggleFullscreen() {
    if (this.isFullscreen()) {
      const exit = document.exitFullscreen || document.webkitExitFullscreen;
      if (exit) await exit.call(document);
    } else {
      const el = document.documentElement;
      const req = el.requestFullscreen || el.webkitRequestFullscreen;
      if (req) try { await req.call(el); } catch (e) { /* refused */ }
    }
  }

  // ---------------------------------------------------------------- menu flow
  _menuCamera() {
    const f = this.level.menuFocus || new THREE.Vector3();
    this.cam.orbit(f, 26, 9, 0.04);
  }
  async toMenu() {
    this.audio.resume();
    if (this.save.campaign && this.save.campaign.finished) this.save.endCampaign();
    this.state = 'loading';
    this.cinematic = false;
    this.ui.letterbox(false);
    this.ui.caption(null);
    this.ui.setHud(false);
    this.ui.clearHud();
    this.controls.exitLock();
    this.ui.fade(true, 0.3);
    await new Promise((r) => setTimeout(r, 320));
    await this.fetchFor(this.menuLevel, { menu: true }, 'Returning home...', false);
    await this.level.load(this.menuLevel, { menu: true });
    this.ui.loadingDone();
    this.state = 'menu';
    this.fetchRest();
    this._menuCamera();
    this.audio.setMusic('menu');
    this.audio.setAmbience([]);
    this.ui.fade(false, 0.6);
    this.ui.mainMenu();
  }

  newCampaign() {
    this.save.newCampaign();
    this.startLevel(1, { campaign: true });
  }
  continueCampaign() {
    const c = this.save.campaign;
    if (!c) return this.newCampaign();
    this.startLevel(Math.min(c.level, this.level.count), { campaign: true });
  }

  async startLevel(index, opts = {}) {
    this.requestFullscreen();
    this.audio.unlock();
    this.state = 'loading';
    this.cinematic = false;
    this.cine = null;
    this.cam.shots = null;
    this.exiting = false;
    this.clearing = false;
    this.ui.letterbox(false);
    this.ui.caption(null);
    this.ui.hide();
    this.ui.clearHud();
    this.ui.setHud(false);
    this.ui.fade(true, 0.35);
    this.cam.stopOrbit();
    this.runOpts = opts;
    await new Promise((r) => setTimeout(r, 380));
    if (!(await this.fetchFor(index, {}, `Chapter ${index}: ${this.level.getDef(index).name}`))) return this.toMenu();
    await this.level.load(index);
    this.ui.loadingDone();
    this.fetchRest();
    const camp = this.save.campaign;
    this.scoring.reset(opts.campaign && camp ? camp.score : 0);
    this.levelDefeats = opts.retryDefeats || 0;
    this.checkpoint = null;
    this.ui.setLevelName(this.levelDef);
    this.ui.fade(false, 0.8);
    this.state = 'playing';
    this.playIntro();
  }
  restartLevel() {
    this.levelDefeats++;
    this.startLevel(this.levelIndex, { ...this.runOpts, retryDefeats: this.levelDefeats });
  }

  toggleMute() {
    this.ui.toast(this.audio.toggleMute() ? 'Sound off' : 'Sound on');
  }

  pause() {
    if (this.state !== 'playing' || this.cinematic) return;
    this.state = 'paused';
    this.controls.releaseAll();
    this.controls.exitLock();
    this.ui.setHud(false);
    this.ui.pauseMenu();
    this.audio.suspend();
  }
  resume() {
    // Only the pause screen itself resumes, never a page opened from it or the touch layout editor.
    if (this.state !== 'paused' || this.ui.current !== 'pause' || this.controls.touchUI.editing) return;
    this.audio.resume();
    this.ui.hide();
    this.ui.setHud(true);
    this.state = 'playing';
    this.last = performance.now();
    this.controls.requestLock();
  }

  createPlayer(index) {
    const wear = index >= 9 ? 3 : index >= 6 ? 2 : index >= 3 ? 1 : 0;
    this.player = new Player(this, wear);
    this.levelGroup.add(this.player.root);
  }

  // ---------------------------------------------------------------- cinematics
  // A small timeline of captions and callbacks, skippable with attack/jump/pause.
  sequence(events, onEnd, opts = {}) {
    this.cinematic = true;
    this.cine = { t: 0, events: events.slice().sort((a, b) => a.at - b.at), i: 0, onEnd, skippable: opts.skippable !== false, end: opts.end ?? (events.length ? events[events.length - 1].at : 0) };
    this.controls.releaseAll();
    this.ui.letterbox(true);
    this.ui.setHud(false);
  }
  _tickSequence(dt) {
    const c = this.cine;
    if (!c) return;
    c.t += dt;
    while (c.i < c.events.length && c.t >= c.events[c.i].at) c.events[c.i++].fn();
    const skip = c.skippable && c.t > 0.6 && (this.controls.pressed('pause') || this.controls.pressed('jump') || this.controls.pressed('light') || this.controls.pressed('interact') || this.controls.pressed('skip'));
    if (c.t >= c.end || skip) {
      if (skip) for (; c.i < c.events.length; c.i++) if (c.events[c.i].essential) c.events[c.i].fn();
      this.cine = null;
      // The key that skipped the scene shouldn't also swing or jump.
      this.controls.pressedSet.clear();
      this.cam.skipCinematic();
      this.ui.caption(null);
      this.ui.letterbox(false);
      this.cinematic = false;
      if (c.onEnd) c.onEnd();
    }
  }
  _captions(lines, start = 0.6, gap = 3.4) {
    const ev = lines.map((l, i) => ({ at: start + i * gap, fn: () => this.ui.caption(l) }));
    ev.push({ at: start + lines.length * gap, fn: () => this.ui.caption(null) });
    return ev;
  }

  playIntro() {
    const def = this.levelDef, p = this.player;
    const lines = (CHAPTERS[def.id] && CHAPTERS[def.id].intro) || [];
    const total = 0.8 + lines.length * 3.4 + 0.4;
    const f = p.forward;
    const shots = def.introShots ? def.introShots(this.level) : [
      { from: { pos: [p.pos.x - f.x * 14 + 8, p.pos.y + 9, p.pos.z - f.z * 14], look: [p.pos.x + f.x * 20, p.pos.y + 2, p.pos.z + f.z * 20] },
        to: { pos: [p.pos.x - f.x * 5.5, p.pos.y + 3, p.pos.z - f.z * 5.5], look: [p.pos.x + f.x * 6, p.pos.y + 1.6, p.pos.z + f.z * 6] }, dur: total },
    ];
    const shotTotal = shots.reduce((a, s) => a + s.dur, 0);
    this.cam.cinematic(shots, null);
    this.ui.titleCard(def.chapter, def.name, def.kanji);
    this.audio.sfx('gong', { vol: 0.5 });
    p.play('idleRelaxed', { fade: 0 });
    this.sequence(this._captions(lines, 1.2), () => {
      this.cam.snapBehind(p.yaw);
      this.ui.setHud(true);
      this.controls.requestLock();
      this.ui.message(def.objectiveStart || 'Fight onward', 'small');
      if (def.id === 1) setTimeout(() => this.tutorialHints(), 1200);
    }, { end: Math.max(total, shotTotal) });
  }

  tutorialHints() {
    if (this.levelIndex !== 1 || this.save.data.seenIntro) return;
    const touch = this.controls.usingTouch;
    const hints = touch
      // Name the buttons exactly as they're labelled on screen.
      ? ['Touch anywhere on the left side and drag to move. The camera follows behind you.', 'Tap Attack to strike the training dummies. Heavy is a stronger blow.', 'Tap Dodge to dodge (hold to sprint). Hold Block to block, and tap it just before a hit to parry.', 'Lock targets an enemy. Break crates and barrels for coins and health.']
      : ['Move with WASD. Click the screen to control the camera with the mouse.', 'Left Click to attack the training dummies. Right Click for a heavy strike.', 'Shift to dodge (hold to sprint). Hold F to block, and tap it just before a hit to parry.', 'R locks on to an enemy. Break crates and barrels for coins and health.'];
    hints.forEach((h, i) => setTimeout(() => { if (this.state === 'playing') this.ui.toast(h); }, i * 4200));
    this.save.data.seenIntro = true;
    this.save.save();
  }

  bossIntro(boss, cfg) {
    const p = this.player;
    const info = boss.info;
    p.vel.set(0, 0, 0);
    p.setState('move');
    this.audio.setMusic(null);
    this.audio.combat(false);
    const bp = boss.pos, pp = p.pos;
    const mid = new THREE.Vector3().lerpVectors(pp, bp, 0.5);
    const dir = new THREE.Vector3(bp.x - pp.x, 0, bp.z - pp.z).normalize();
    const side = new THREE.Vector3(-dir.z, 0, dir.x);
    const h = boss.height;
    const shots = [
      { from: { pos: [pp.x - dir.x * 4 + side.x * 1.5, pp.y + 2.4, pp.z - dir.z * 4 + side.z * 1.5], look: [bp.x, bp.y + h * 0.6, bp.z] },
        to: { pos: [pp.x - dir.x * 2 + side.x * 1.2, pp.y + 2.0, pp.z - dir.z * 2 + side.z * 1.2], look: [bp.x, bp.y + h * 0.7, bp.z] }, dur: 2.2 },
      { from: { pos: [bp.x - dir.x * 4.5 + side.x * 2, bp.y + h * 0.5, bp.z - dir.z * 4.5 + side.z * 2], look: [bp.x, bp.y + h * 0.75, bp.z] },
        to: { pos: [bp.x - dir.x * 3.2 - side.x * 1.2, bp.y + h * 0.65, bp.z - dir.z * 3.2 - side.z * 1.2], look: [bp.x, bp.y + h * 0.85, bp.z] }, dur: 3.0 },
      { from: { pos: [mid.x + side.x * 9, mid.y + 4, mid.z + side.z * 9], look: [mid.x, mid.y + 1.5, mid.z] },
        to: { pos: [pp.x - dir.x * 5, pp.y + 2.8, pp.z - dir.z * 5], look: [bp.x, bp.y + 1.5, bp.z] }, dur: 1.6 },
    ];
    this.cam.cinematic(shots, null);
    p.faceTo(bp.x, bp.z, 999);
    this.sequence([
      { at: 0.2, fn: () => this.audio.sfx('gong') },
      { at: 2.3, fn: () => { boss.play('roar', { fade: 0.1 }); this.audio.sfx('bossRoar'); this.cam.shake(0.3); } },
      { at: 2.6, fn: () => this.ui.titleCard(info.title, info.name, info.kanji) },
      { at: 2.6, essential: true, fn: () => this.audio.setMusic('boss') },
    ], () => {
      boss.setState('defend');
      boss.cooldown = 1.2;
      this.ui.bossBar(boss);
      this.ui.setHud(true);
      this.cam.snapBehind(p.yaw);
      this.audio.combat(true);
      this.checkpoint = { score: this.scoring.snapshot(), pos: cfg.checkpoint || [pp.x - dir.x * 2, pp.z - dir.z * 2], yaw: Math.atan2(dir.x, dir.z) };
      this.controls.requestLock();
    }, { end: 6.8 });
  }

  // ---------------------------------------------------------------- combat events
  onEnemyDefeated(e, info) {
    if (e.def.harmless) return;
    const s = this.scoring;
    if (!e.clone) {
      s.kills++;
      const pts = s.add(POINTS[e.type] || 100);
      this.ui.floatText(e.chestPos, `+${pts}`, 'points');
      this.powerups.dropFromEnemy(e);
    }
    if (this.player) this.player.ki = Math.min(this.player.maxKi, this.player.ki + 6);
    this.particles.dissolve(e.chestPos, new THREE.Color(0x2a2226), 12);
    this.audio.sfx('hit', { heavy: true, vol: 0.6 });
    // Last enemy of a locked fight gets a brief slow-motion beat.
    if (e.encounter && e.encounter.alive === 0 && e.encounter.waveIndex >= e.encounter.waves.length - 1) {
      this.combat.slowmo(0.3, 0.7);
      this.cam.kickFov(6);
    }
  }

  onBossDefeated(boss) {
    const s = this.scoring;
    s.kills++;
    const pts = s.add(POINTS.boss, { noCombo: true });
    this.level.onBossDefeated();
    this.audio.setMusic(null);
    this.audio.combat(false);
    this.combat.clear();
    for (const e of this.enemies.list) if (e.alive && !e.boss && !e.def.harmless) e.die(null);
    const p = this.player;
    p.lockTarget = null;
    p.invuln = 99;
    this.combat.slowmo(0.2, 1.0);
    this.ui.inkSlash();
    this.ui.flash('rgba(255,255,255,0.8)');
    this.audio.sfx('parry');
    this.audio.sfx('gong');
    const bp = boss.pos;
    const dir = new THREE.Vector3(bp.x - p.pos.x, 0, bp.z - p.pos.z).normalize();
    const side = new THREE.Vector3(-dir.z, 0, dir.x);
    this.cam.cinematic([
      { from: { pos: [bp.x + side.x * 5, bp.y + 2.2, bp.z + side.z * 5], look: [bp.x, bp.y + 1.2, bp.z] }, to: { pos: [bp.x + side.x * 3 - dir.x * 3, bp.y + 1.6, bp.z + side.z * 3 - dir.z * 3], look: [bp.x, bp.y + 0.9, bp.z] }, dur: 3.2 },
      { from: { pos: [p.pos.x + dir.x * 3.5 + side.x * 1.5, p.pos.y + 1.7, p.pos.z + dir.z * 3.5 + side.z * 1.5], look: [p.pos.x, p.pos.y + 1.3, p.pos.z] }, to: { pos: [p.pos.x + dir.x * 2.6 - side.x * 1.2, p.pos.y + 1.5, p.pos.z + dir.z * 2.6 - side.z * 1.2], look: [p.pos.x, p.pos.y + 1.5, p.pos.z] }, dur: 3.2 },
    ], null);
    const outro = (CHAPTERS[this.levelIndex] && CHAPTERS[this.levelIndex].outro) || [];
    const final = this.levelIndex === LEVEL_COUNT;
    this.sequence([
      { at: 0.4, fn: () => { this.ui.message(`${boss.info.name} defeated`, 'big'); this.ui.floatText(boss.chestPos, `+${pts}`, 'points'); } },
      { at: 2.6, essential: true, fn: () => { this.particles.dissolve(boss.pos, new THREE.Color(boss.info.rim), 70); this.particles.petals(boss.chestPos, 40); boss.root.visible = false; } },
      { at: 3.3, fn: () => { p.faceTo(bp.x, bp.z, 999); p.play('victory', { fade: 0.2 }); this.audio.setMusic('victory'); } },
      ...(final ? [] : this._captions(outro, 4.0, 3.2)),
    ], () => {
      boss.root.visible = false;
      if (final) this.playEnding();
      else this.completeLevel();
    }, { end: final ? 6.4 : 4.2 + outro.length * 3.2 });
  }

  onPlayerDefeated() {
    this.levelDefeats = (this.levelDefeats || 0) + 1;
    const camp = this.save.campaign;
    if (this.runOpts && this.runOpts.campaign && camp) { camp.defeats = (camp.defeats || 0) + 1; this.save.save(); }
    setTimeout(() => {
      if (this.state !== 'playing') return;
      this.state = 'gameover';
      this.controls.exitLock();
      this.ui.setHud(false);
      this.audio.setMusic(null);
      this.audio.combat(false);
      // Keep half the coins found on a failed attempt.
      this.save.data.coins += Math.floor(this.scoring.coins / 2);
      this.save.save();
      this.ui.gameOver(this._runSummary(false), { checkpoint: !!this.checkpoint });
    }, 2600);
  }

  retryCheckpoint() {
    const cp = this.checkpoint;
    if (!cp) return this.restartLevel();
    this.ui.hide();
    this.combat.clear();
    this.scoring.restore(cp.score);
    const L = this.level;
    if (L.boss) { L.boss.dispose(); this.enemies.list = this.enemies.list.filter((e) => e !== L.boss); }
    for (const e of this.enemies.list) if (e.alive && !e.def.harmless) { e.active = false; e.root.visible = false; e.alive = false; }
    if (L.bossLock) { L.bossLock.active = false; for (const [enc] of L.lockMeshes) if (enc.lock === L.bossLock) L.showLock(enc, false); }
    L.boss = null; L.bossStarted = false; L.bossLock = null;
    const p = this.player;
    p.revive(1);
    p.place(cp.pos[0], cp.pos[1], cp.yaw);
    this.cam.snapBehind(cp.yaw);
    this.ui.clearHud();
    this.ui.setHud(true);
    this.state = 'playing';
    this.audio.setMusic(this.levelDef.music || `level${this.levelIndex}`);
    this.controls.requestLock();
  }

  _runSummary(victory) {
    const camp = this.save.campaign;
    const campaign = !!(this.runOpts && this.runOpts.campaign && camp);
    const s = this.scoring;
    const score = campaign ? (victory ? camp.score : camp.score + s.level) : s.level;
    return {
      score, practice: !campaign,
      time: campaign ? camp.time + (victory ? 0 : s.time) : s.time,
      levels: campaign ? (victory ? 10 : camp.level - 1) : 0,
      kills: campaign ? camp.kills + (victory ? 0 : s.kills) : s.kills,
      defeats: campaign ? camp.defeats || 0 : this.levelDefeats,
      victory, canSubmit: campaign && score > 0,
      alreadySubmitted: campaign && camp.submitted && camp.submitted >= score,
    };
  }

  // ---------------------------------------------------------------- exits and completion
  reachExit() {
    if (this.exiting) return;
    this.exiting = true;
    const def = this.levelDef, p = this.player;
    const ex = this.level.exit;
    p.lockTarget = null;
    p.invuln = 99;
    if (ex.cinematic === 'escape') {
      // Level 1: Hiroshi flees through the gate as the village burns behind him.
      p.walkTo(ex.x + 1, ex.z + 18, 6.2);
      const gy = this.world.height(ex.x, ex.z);
      this.cam.cinematic([
        { from: { pos: [ex.x - 6, gy + 3, ex.z + 16], look: [ex.x, gy + 2, ex.z - 10] }, to: { pos: [ex.x - 4, gy + 4, ex.z + 22], look: [ex.x, gy + 3, ex.z - 30] }, dur: 5 },
        { from: { pos: [ex.x + 4, gy + 30, ex.z + 40], look: [ex.x - 8, gy, ex.z - 60] }, to: { pos: [ex.x + 2, gy + 42, ex.z + 60], look: [ex.x - 8, gy, ex.z - 80] }, dur: 9 },
      ], null);
      const outro = CHAPTERS[1].outro;
      this.sequence([
        { at: 2.5, fn: () => { this.audio.sfx('bigBreak'); this.ui.flash('rgba(255,140,60,0.35)'); this.cam.shake(0.4); } },
        { at: 4.5, fn: () => { p.scripted = null; p.vel.set(0, 0, 0); p.play('kneel', { fade: 0.4 }); this.audio.setMusic('ending'); } },
        ...this._captions(outro, 5.2, 3.6),
      ], () => { this.exiting = false; this.completeLevel(); }, { end: 5.4 + outro.length * 3.6 });
      return;
    }
    const outro = (CHAPTERS[def.id] && CHAPTERS[def.id].outro) || [];
    p.vel.set(0, 0, 0);
    p.setState('move');
    p.play('victory', { fade: 0.2 });
    this.audio.setMusic('victory');
    const f = p.forward;
    this.cam.cinematic([{ from: { pos: [p.pos.x + f.x * 4 + 2, p.pos.y + 2, p.pos.z + f.z * 4], look: [p.pos.x, p.pos.y + 1.4, p.pos.z] }, to: { pos: [p.pos.x + f.x * 6 - 2, p.pos.y + 3, p.pos.z + f.z * 6], look: [p.pos.x, p.pos.y + 1.4, p.pos.z] }, dur: 1.6 + outro.length * 3.2 }], null);
    this.sequence(this._captions(outro, 1.2, 3.2), () => { this.exiting = false; this.completeLevel(); }, { end: 1.6 + outro.length * 3.2 });
  }

  completeLevel() {
    const g = this, s = this.scoring, def = this.levelDef, save = this.save;
    this.exiting = false;
    this.state = 'results';
    this.controls.exitLock();
    this.ui.setHud(false);
    const completeBonus = s.add(POINTS.levelComplete, { noCombo: true });
    const flawless = !this.levelDefeats;
    const flawlessBonus = flawless ? s.add(POINTS.flawless, { noCombo: true }) : 0;
    const rating = s.rating(def.par || 420, this.level.enemyTotal, this.level.collectTotal);
    const coins = s.coins + Math.floor(s.level / 25) + ({ S: 300, A: 150, B: 60 }[rating] || 0);
    const steel = s.steel + (this.level.bossCfg ? 3 : 1) + ({ S: 2, A: 1 }[rating] || 0);
    save.data.coins += coins;
    save.data.steel += steel;
    save.completeLevel(def.id, { score: s.level, rating, time: s.time });
    const camp = save.campaign;
    const campaign = !!(this.runOpts && this.runOpts.campaign && camp);
    if (campaign) {
      camp.score += s.level;
      camp.time += s.time;
      camp.kills += s.kills;
      camp.level = def.id + 1;
      if (def.id >= LEVEL_COUNT) camp.finished = true;
      save.save();
    }
    this.audio.sfx('fanfare');
    const last = def.id >= LEVEL_COUNT;
    const r = {
      title: `${def.chapter} Complete`, subtitle: def.name, rating, kills: s.kills, enemyTotal: this.level.enemyTotal, destroyed: s.destroyed,
      collectibles: s.collectibles, collectTotal: this.level.collectTotal, time: s.time, bestCombo: s.bestCombo, parries: s.parries,
      completeBonus, flawless, flawlessBonus, levelScore: s.level, campaign, campaignScore: campaign ? camp.score : 0, coins, steel,
      continueLabel: last ? 'Finish' : this.runOpts.practice ? 'Back to Level Select' : `Continue to Chapter ${def.id + 1}`,
    };
    this.ui.results(r, () => {
      if (last && campaign) return g.ui.victory(g._runSummary(true));
      if (last || this.runOpts.practice) return g.toMenu().then(() => { if (this.runOpts.practice) g.ui.levelSelect(); });
      g.startLevel(def.id + 1, { campaign: true });
    });
  }

  playEnding() {
    // The storm clears over the courtyard while the epilogue plays.
    const p = this.player;
    this.weather.cfg.lightning = false;
    this.endingT = 0;
    this.endingFrom = { fog: this.scene.fog.density, hemi: this.lights.hemi.intensity, sun: this.lights.sun.intensity };
    this.audio.setMusic('ending');
    this.audio.setAmbience(['wind']);
    const c = p.pos;
    this.cam.cinematic([
      { from: { pos: [c.x + 6, c.y + 2, c.z + 6], look: [c.x, c.y + 1.4, c.z] }, to: { pos: [c.x - 6, c.y + 3, c.z + 6], look: [c.x, c.y + 1.4, c.z] }, dur: 8 },
      { from: { pos: [c.x - 6, c.y + 3, c.z + 6], look: [c.x, c.y + 1.4, c.z] }, to: { pos: [c.x - 3, c.y + 14, c.z - 18], look: [c.x, c.y + 6, c.z + 40] }, dur: 12 },
    ], null);
    p.play('idleRelaxed', { fade: 0.6 });
    this.sequence([
      { at: 0.1, fn: () => { this.clearing = true; } },
      ...this._captions(ENDING, 1, 3.4),
    ], () => {
      this.clearing = false;
      this.completeLevel();
    }, { end: 1.4 + ENDING.length * 3.4, skippable: true });
  }

  // ---------------------------------------------------------------- interaction and objectives
  nearestInteractable() {
    const p = this.player;
    if (!p || !p.alive || this.cinematic) return null;
    let best = null, bd = Infinity;
    for (const it of this.level.interactables) {
      if (it.enabled && !it.enabled()) continue;
      const d = Math.hypot(it.x - p.pos.x, it.z - p.pos.z);
      if (d < (it.r || 2) && d < bd) { bd = d; best = it; }
    }
    return best;
  }
  interact() {
    const it = this.nearestInteractable();
    if (!it) return;
    it.use(this, it);
    this.audio.sfx('ui');
  }
  objectiveText() {
    const L = this.level, def = this.levelDef;
    const pending = this.enemies.encounters.some((e) => e.required && !e.cleared && e.started);
    if (pending) return 'Defeat the enemies';
    if (L.boss && L.boss.alive) return `Defeat ${L.boss.info.name}`;
    if (L.bossCfg && !L.bossDefeated && !this.enemies.encounters.some((e) => e.required && !e.cleared)) return def.bossObjective || 'Face the enemy commander';
    if (def.objective && !L.exitReady) return typeof def.objective === 'function' ? def.objective(L) : def.objective;
    if (L.exitReady) return def.exitText || 'Continue onward';
    return 'Press onward';
  }

  assignLights(spots) {
    const pts = this.lights.points;
    const ref = this.player ? this.player.pos : this.camera.position;
    const sorted = spots.map((s) => ({ s, d: Math.hypot(s.x - ref.x, s.z - ref.z) })).filter((x) => x.d < 40).sort((a, b) => a.d - b.d);
    pts.forEach((l, i) => {
      const e = sorted[i];
      if (!e) { l.intensity = 0; l.userData.spot = null; return; }
      l.position.set(e.s.x, e.s.y + 0.6, e.s.z);
      l.color.set(e.s.color);
      l.userData.spot = e.s;
      l.userData.base = e.s.power * 6;
    });
  }

  // ---------------------------------------------------------------- main loop
  frame() {
    const now = performance.now();
    const rawDt = Math.min(0.25, (now - this.last) / 1000);
    const dt = Math.min(0.05, rawDt);
    this.last = now;
    if (SplashScreen.turned) return; // "Turn your device" covers the game, cutscenes included
    holdBackground(this.state === 'playing' && !this.cinematic); // unpacking a file would show as a hiccup
    const c = this.controls;
    c.poll(dt);
    if (c.pressed('mute')) this.toggleMute();
    if (c.pressed('fps')) { this.save.settings.showFps = !this.save.settings.showFps; this.save.save(); }
    if (c.pressed('pause')) {
      if (this.state === 'playing' && !this.cinematic) this.pause();
      else if (this.state === 'paused' && this.ui.current === 'pause') this.resume();
      else if (this.state === 'paused' || this.state === 'menu') this.ui.back();
    }

    const active = this.state === 'playing' || this.state === 'gameover' || this.state === 'results';
    const ts = this.state === 'paused' ? 0 : this.combat.timeScale(dt);
    const gdt = dt * ts;
    if (this.state !== 'paused') Shared.time.value += gdt;
    if (this.cine && this.state !== 'paused') this._tickSequence(rawDt);

    if (active && this.player) {
      this.player.update(gdt, c);
      this.enemies.update(gdt);
      this.combat.update(gdt);
      this.destructibles.update(gdt);
      this.powerups.update(gdt);
      if (this.state === 'playing' && !this.cinematic) this.scoring.update(gdt);
      this.level.update(gdt);
      Shared.player.value.copy(this.player.pos);
    } else if (this.state === 'menu') {
      this.enemies.update(dt);
      this.level.update(dt);
      if ((this._menuLightT = (this._menuLightT || 0) - dt) <= 0) { this._menuLightT = 1; this.assignLights(this.level.lightSpots); }
    }
    if (this.state !== 'paused') {
      this.particles.update(gdt);
      this.weather.update(gdt, this.camera.position);
      this.cam.update(dt, c);
    }

    // Sun follows the action so shadows stay crisp.
    const focus = this.player ? this.player.pos : this.cam.orbitCfg ? this.cam.orbitCfg.center : this.camera.position;
    const sun = this.lights.sun;
    sun.position.copy(focus).addScaledVector(this.lights.sunDir, 70);
    sun.target.position.copy(focus);
    // Lightning and flicker.
    const flash = this.weather.flash;
    if (this.level.sky) this.level.sky.material.uniforms.uFlash.value = flash * 0.8;
    this.lights.hemi.intensity = (this.level.baseHemi || 1) * (1 + flash * 2.5);
    this.post.flash = flash * 0.12;
    const t = Shared.time.value;
    for (const l of this.lights.points) {
      if (!l.userData.spot) continue;
      const fl = l.userData.spot.fire ? 0.75 + 0.25 * Math.sin(t * 13 + l.position.x) * Math.sin(t * 7.3 + l.position.z) : 1;
      l.intensity = l.userData.base * fl;
    }
    if (this.clearing) this._clearStorm(dt);

    this.ui.update(dt);
    this.renderer.info.reset();
    this.post.sunDir.copy(this.lights.sunDir);
    this.mirror.render(this.camera, this.level.waters);
    this.post.render(dt);
    c.endFrame();
  }

  _clearStorm(dt) {
    this.endingT += dt;
    const k = clamp(this.endingT / 10, 0, 1);
    const f = this.endingFrom;
    this.scene.fog.density = lerp(f.fog, f.fog * 0.35, k);
    this.scene.fog.color.lerp(new THREE.Color(0xe8c8a8), dt * 0.15);
    this.lights.hemi.intensity = lerp(f.hemi, 1.2, k);
    this.level.baseHemi = this.lights.hemi.intensity;
    this.lights.sun.intensity = lerp(f.sun, 2.4, k);
    this.lights.sun.color.lerp(new THREE.Color(0xffd8a8), dt * 0.2);
    const u = this.level.sky.material.uniforms;
    u.uTop.value.lerp(new THREE.Color(0x5a7aa8), dt * 0.12);
    u.uHorizon.value.lerp(new THREE.Color(0xf0b890), dt * 0.12);
    u.uCloudColor.value.lerp(new THREE.Color(0xffd8c0), dt * 0.12);
    u.uSunColor.value.lerp(new THREE.Color(0xffe0b0), dt * 0.12);
    u.uSunDir.value.lerp(new THREE.Vector3(0, 0.12, 1).normalize(), dt * 0.1);
    for (const fld of this.weather.fields) fld.material.uniforms.uOpacity.value *= 1 - dt * 0.4;
  }
}
