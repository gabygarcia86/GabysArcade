// The game itself: which state it is in, what happens in every frame, and what belongs to a run.
//   menu: the robot in the field behind the main menu. shop: the workshop. play, paused, over: a run
import * as THREE from 'three';
import { MOVE, SCORE, UFO, WEATHER, WORLD } from '../config.js';
import { clamp, damp, wrapAngle } from './utils.js';
import { holdBackground, later, loaded, need } from './assets.js';
import { customizeNeeds, gagNeeds, menuNeeds, playNeeds, zenNeeds } from './needs.js';
import { G } from '../effects/shading.js';
import { DETAIL } from '../config.js';
import { Renderer } from './Renderer.js';
import { Robot } from '../player/Robot.js';
import { RobotAnimator } from '../player/RobotAnimator.js';
import { Gags } from '../player/Gags.js';
import { RobotController } from '../player/RobotController.js';
import { Wardrobe } from '../player/RobotCustomization.js';
import { WindSystem } from '../world/WindSystem.js';
import { WeatherSystem } from '../world/WeatherSystem.js';
import { DAY, MOODS } from '../world/Environment.js';
import { ScoringSystem } from '../gameplay/ScoringSystem.js';
import { InteractionSystem } from '../gameplay/InteractionSystem.js';
import { TimedMode } from '../gameplay/TimedMode.js';
import { ZenMode } from '../gameplay/ZenMode.js';
import { UfoVisit } from '../gameplay/UfoVisit.js';

const NOBODY = [];
const STILL = { x: 0, z: 0, run: false, jump: false, roll: false, rollPressed: false, touch: false };
const newId = () => crypto.randomUUID?.() || 'xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx'.replace(/x/g, () => Math.floor(Math.random() * 16).toString(16));

export class Game {
  constructor({ save, audio, input, ui }) {
    Object.assign(this, { save, audio, input, ui });
    this.state = 'boot';
    this.view = new Renderer(document.getElementById('view'));
    this.robot = new Robot(this.view.scene);
    this.animator = new RobotAnimator(this.robot);
    this.body = new RobotController();
    this.wardrobe = new Wardrobe(save);
    this.wind = new WindSystem();
    this.weather = new WeatherSystem();
    this.scoring = new ScoringSystem();
    this.touching = new InteractionSystem(this.view, this.animator);
    this.gags = new Gags(this);
    this.visit = new UfoVisit(); // the saucers of Zen Mode
    this.visit.onArrive = () => this.audio.play('ufoArrive');
    this.visit.onLock = () => this.audio.play('ufoFound');
    this.visit.onLeave = (after) => this.audio.play('ufoLeave', 1, after);
    this.at = new THREE.Vector3(); // the robot in the scene
    this.pose = { x: 0, y: 0, z: 0, yaw: 0, vx: 0, vz: 0, vy: 0, speed: 0, turning: 0, grounded: true, touching: false, rolling: false, roll: 0, look: null, ground: (x, z) => this.body.ground(x + this.view.origin.x, z + this.view.origin.z) };
    this.wish = { ...STILL };
    this.last = 0;
    this.drawnAt = 0;
    this.gfxJob = 0;
    this._events();
    this.weather.onThunder = (near) => this.audio.play('thunder', near);
    this.weather.onChange = (kind, name) => { if (this.state === 'play') this.ui.weather(name); };
    addEventListener('pagehide', () => this.bank());
  }
  _events() {
    const E = this.body.events, A = this.animator;
    E.jump = () => { A.leap(); this.audio.play('jump'); this.touching.burst(this.at.x, this.at.y, this.at.z, 0.45, this.body.here.grass); this.ui.did('jump'); };
    E.land = (v) => { A.land(v); this.audio.play('land', clamp(v / 9, 0.2, 1)); this.touching.burst(this.at.x, this.at.y, this.at.z, clamp(v / 8, 0.3, 1), this.body.here.grass); this.view.rig.shake = clamp(v / 14, 0, 0.7); };
    E.roll = () => { this.audio.play('roll'); this.touching.burst(this.at.x, this.at.y, this.at.z, 0.8, this.body.here.grass); if (this.state === 'play') { this.scoring.stats.rolls++; if (this.body.here.grass >= SCORE.minHeight) this.scoring.stats.interactions++; this.ui.did('roll'); } };
    E.bump = () => { this.audio.play('land', 0.6); this.view.rig.shake = 0.5; A.mood('dizzy', 1.2); };
    A.onStep = (side, strength, x, z) => {
      const o = this.view.origin, h = this.body.world.at(x + o.x, z + o.z), grass = h.grass >= SCORE.minHeight;
      if (this.state === 'play') { this.audio.play(grass ? 'step' : 'stone', strength); if (grass) this.scoring.stats.interactions++; }
      this.touching.step(x, h.height, z, strength, h.grass, G.uWet.value);
    };
  }

  // ---------------------------------------------------------------- Loading
  // Downloads what the main menu shows and gets the first picture ready.
  async load(onProgress) {
    const gfx = this.save.gfx, look = this.save.data.robot.look;
    await need(menuNeeds(gfx, look), (v) => onProgress(v * 0.8));
    if (this.state === 'boot') {
      this.view.configure(gfx, this.save.preset);
      this.robot.build(look, DETAIL[gfx.detail].robot);
      this._menuWorld();
      this.view.offsetMenu(); // the robot stands beside the logo
      this.view.off.x = this.view.off.tx;
      this.view._offset();
      this.state = 'menu';
      this.last = performance.now();
      requestAnimationFrame((t) => this.frame(t));
    }
    await this._settle((v) => onProgress(0.8 + v * 0.2));
    later(gagNeeds);
    later(playNeeds(gfx, look));
    later(customizeNeeds(gfx, look));
  }
  _menuWorld() {
    this._world(WORLD.menuSeed, Math.PI * 0.75);
    this.view.rig.set('menu');
    this.weather.reset({ day: DAY.indexOf('midday') + 0.3, dayMinutes: 14 });
    this.robot.build(this.save.data.robot.look, this.robot.detail);
  }
  _world(seed, yaw) {
    this.view.setSeed(seed);
    const world = this.view.chunks.world, s = world.start(), b = this.body;
    b.world = world;
    b.chunks = this.view.chunks;
    b.scatter = this.view.scatter;
    b.place(s.x, s.z, yaw);
    const m = this.view.rebase(s.x, s.z, true);
    if (m) this.wind.shift(m.dx, m.dz);
    this.gags.stop();
    this.visit.reset();
    this.animator.reset();
    this.touching.reset();
    this._put();
  }
  // Waits until the field around the robot is there and has been drawn a few times, so that nothing pops in.
  async _settle(onProgress = () => {}) {
    const t0 = performance.now();
    for (;;) {
      const v = this.view.chunks.ready(this.body.x, this.body.z, 118);
      onProgress(v);
      if ((v >= 1 && (this.frames || 0) - (this.settled || 0) > 6) || performance.now() - t0 > 20000) break;
      if (v < 1) this.settled = this.frames;
      await new Promise((r) => setTimeout(r, 40));
    }
    onProgress(1);
  }

  // ---------------------------------------------------------------- Graphics
  async applyGraphics() {
    const job = ++this.gfxJob, gfx = this.save.gfx, look = this.state === 'shop' ? this.trying : this.save.data.robot.look;
    this.view.scale = 1;
    this.view.avg = null;
    this.view.sinceStep = 0;
    this.view.configure(gfx, this.save.preset);
    this.weather.enabled = gfx.weather > 0;
    this.weather.flashes = this.save.settings.flashes;
    try { await need(menuNeeds(gfx, look)); } catch (e) { return; } // the robot keeps the model it has
    if (job !== this.gfxJob) return;
    this.robot.build(this.state === 'shop' ? this.trying : this.save.data.robot.look, DETAIL[gfx.detail].robot);
  }

  // ---------------------------------------------------------------- A run
  // mode: 'zen', or a number of minutes. onProgress: 0 to 1. Throws when a download fails.
  async start(mode, onProgress) {
    const job = (this.starting = {}), gfx = this.save.gfx;
    await need((mode === 'zen' ? zenNeeds : playNeeds)(gfx, this.save.data.robot.look), (v) => { if (job === this.starting) onProgress(v * 0.6); });
    if (job !== this.starting) return false;
    this.view.particles.configure(gfx.particles);
    this.mode = mode === 'zen' ? new ZenMode() : new TimedMode(mode);
    this.choice = mode;
    this.runId = newId();
    this.scoring.reset();
    this.banked = 0;
    this.state = 'ready';
    // a sunrise, a sunset and the moon are in front of the player when the game begins
    const day = WeatherSystem.pickDay(), low = MOODS[day].el < 0.35 && day !== 'golden';
    this._world((Math.random() * 0xffffffff) >>> 0, low ? MOODS[day].az + Math.PI + (Math.random() < 0.5 ? -1 : 1) * (0.16 + Math.random() * 0.2) : Math.random() * 6.28);
    this.weather.enabled = gfx.weather > 0;
    this.weather.reset({ day, dayMinutes: mode === 'zen' ? undefined : WEATHER.timedDayMinutes });
    this.view.env.clouds.redraw();
    this.wind.want = Math.random() * 6.28;
    const rig = this.view.rig;
    rig.mode = 'play';
    rig.blend = 1;
    rig.fresh = true;
    rig.behind(this.body.yaw, low ? 0.1 : 0.2);
    this.view.offset(0, 0);
    this.view.off.x = this.view.off.y = 0;
    this.view._offset();
    await this._settle((v) => { if (job === this.starting) onProgress(0.6 + v * 0.4); });
    if (job !== this.starting) return false;
    this.starting = null;
    this.lead = 1.1; // a breath before the clock starts
    this.state = 'play';
    this.view.sinceStep = 0;
    this.input.clear();
    this.input.enabled = true;
    holdBackground(true);
    this.audio.soften(false);
    this.audio.setMusic(mode === 'zen' ? 'zen' : 'timed');
    this.last = performance.now();
    return true;
  }
  cancelStart() { this.starting = null; if (this.state === 'ready') this.toMenu(); }
  pause() {
    if (this.state !== 'play') return false;
    this.state = 'paused';
    this.input.enabled = false;
    this.input.clear();
    this.input.free();
    this.audio.soften(true);
    this.bank();
    this.save.write();
    this.ui.paused();
    return true;
  }
  resume() {
    if (this.state !== 'paused' || !this.ui.mayResume()) return false;
    this.state = 'play';
    this.input.clear();
    this.input.enabled = true;
    this.audio.soften(false);
    this.last = performance.now();
    this.input.lock();
    return true;
  }
  // Points belong to the player as soon as they are earned.
  bank() {
    if (!this.mode || !['play', 'paused', 'over'].includes(this.state)) return;
    const n = this.scoring.points - this.banked;
    if (n > 0) { this.banked += this.save.earn(n); this.save.write(); }
  }
  // The clock has run out, or the player ends a Zen session
  finish() {
    this.bank();
    const s = this.scoring;
    this.state = 'over';
    this.input.enabled = false;
    this.input.clear();
    this.input.free();
    holdBackground(false);
    this.result = { mode: this.mode.id, minutes: this.mode.minutes, score: s.points, stats: s.stats, seconds: this.mode.played, runId: this.runId, ...this.save.finish(this.mode.minutes, s.points, s.stats) };
    if (this.mode.id === 'zen') { this.save.data.totals.zenSeconds += Math.floor(this.mode.played); this.save.write(); }
    this.audio.play('finish');
    if (this.result.record) this.audio.play('record');
    this.audio.setMusic('menu');
    this.view.rig.set('over');
    this.animator.play('proud');
    this.ui.over(this.result);
  }
  // Leaves a run without a result. The points stay the player's.
  toMenu() {
    this.bank();
    if (this.mode && (this.state === 'paused' || this.state === 'play')) { for (const k of ['distance', 'rolls', 'touches', 'golden']) this.save.data.totals[k] += Math.floor(this.scoring.stats[k] || 0); if (this.mode.id === 'zen') this.save.data.totals.zenSeconds += Math.floor(this.mode.played); this.save.write(); }
    this.starting = null;
    this.mode = null;
    this.state = 'menu';
    this.input.enabled = false;
    this.input.clear();
    this.input.free();
    holdBackground(false);
    this.audio.soften(false);
    this.audio.setMusic('menu');
    this.view.rig.fresh = true;
    this.view.rig.mode = 'menu';
    this.view.rig.blend = 1;
    this._menuWorld();
  }

  // ---------------------------------------------------------------- The workshop
  get trying() { return this._trying || this.save.data.robot.look; }
  async openShop() { this.gags.stop(); this.state = 'shop'; this._trying = { ...this.save.data.robot.look }; this.view.rig.show = { yaw: 0.45, pitch: 0.10, dist: 3, part: 'all' }; this.view.rig.set('shop'); await need(customizeNeeds(this.save.gfx, this._trying)); }
  closeShop() { this._trying = null; this.robot.build(this.save.data.robot.look, this.robot.detail); this.state = 'menu'; this.view.rig.set('menu'); }
  tryOn(slot, id) { this._trying = { ...this.trying, [slot]: id }; return this.robot.build(this._trying, this.robot.detail); }
  show(part) { const s = this.view.rig.show; if (s.part === part) return; s.part = part; s.want = part === 'back' ? Math.PI + 0.5 : 0.45; }
  turn(dx, dy) { if (this.state !== 'shop') return; const s = this.view.rig.show; s.want = undefined; s.yaw = wrapAngle(s.yaw - dx * 0.008); s.pitch = clamp(s.pitch + dy * 0.004, -0.1, 0.9); }
  // A tap on the robot in the main menu plays one of its gags
  poke(x, y) { if (this.onRobot(x, y)) { this.audio.play('click'); this.gags.poke(); } }
  onRobot(x, y) {
    if (this.state !== 'menu') return false;
    const p = this._screen(0.9), h = Math.abs(this._screen(1.7).y - this._screen(0).y);
    return Math.abs(x - p.x) < h * 0.35 && Math.abs(y - p.y) < h * 0.6;
  }
  // Where a height on the robot is on the screen, in CSS pixels
  _screen(up, out = {}) { const v = _v.copy(this.at); v.y += up; v.project(this.view.camera); out.x = (v.x * 0.5 + 0.5) * innerWidth; out.y = (0.5 - v.y * 0.5) * innerHeight; out.front = v.z < 1; return out; }
  // The part of the screen the robot covers
  box() {
    const a = this._screen(this.body.rolling ? 0.95 : 1.8, _a), b = this._screen(-0.05, _b), h = Math.abs(b.y - a.y), x = (a.x + b.x) / 2;
    return Object.assign(_box, { left: x - h * 0.30, right: x + h * 0.30, top: Math.min(a.y, b.y), bottom: Math.max(a.y, b.y) });
  }

  // ---------------------------------------------------------------- Every frame
  frame(now) {
    requestAnimationFrame((t) => this.frame(t));
    if (this.ui.blocked || document.hidden) { this.last = now; return; }
    const paused = this.state === 'paused', limit = paused ? 30 : this.save.gfx.fps;
    if (limit && now - this.drawnAt < 1000 / limit - 2.5) return;
    const ms = now - this.drawnAt;
    this.drawnAt = now;
    const dt = clamp((now - this.last) / 1000, 0, 0.05);
    this.last = now;
    this.input.pads();
    try { this.update(paused ? 0 : dt); } catch (error) { if (!this.broken) { this.broken = true; console.error(error); } }
    this.frames = (this.frames || 0) + 1;
    if (this.state === 'play') this._quality(this.view.measure(ms, limit));
    this.ui.frame(paused ? 0 : dt, ms);
  }
  _quality(say) {
    const s = this.save.settings;
    if (say !== 'lower' || s.quality !== 'auto') return;
    const next = Renderer.below(this.save.preset);
    if (!next) return;
    s.auto = next;
    this.save.write();
    this.applyGraphics();
  }
  _put() { const o = this.view.origin, b = this.body; this.at.set(b.x - o.x, b.y, b.z - o.z); }

  update(dt) {
    const v = this.view, b = this.body, rig = v.rig, play = this.state === 'play', w = this.wish;
    // ---- wishes
    Object.assign(w, STILL);
    const i = this.input.read(dt);
    if (play) {
      rig.look(i.lookX, i.lookY);
      const s = Math.sin(rig.yaw), c = Math.cos(rig.yaw);
      w.x = s * i.y - c * i.x;
      w.z = c * i.y + s * i.x;
      w.run = i.run; w.jump = i.jump; w.roll = i.roll; w.rollPressed = i.rollPressed; w.touch = i.touch;
    }
    if (i.zoom) rig.wheel(i.zoom);
    if (this.state === 'shop') { const s = rig.show; if (s.want !== undefined) { s.yaw += wrapAngle(s.want - s.yaw) * (1 - Math.exp(-4 * dt)); } s.yaw = wrapAngle(s.yaw - i.lookX); }
    rig.follow = this.save.settings.follow ? 1 : 0;

    // ---- the world
    if (dt > 0) b.update(dt, w);
    const moved = v.rebase(b.x, b.z);
    if (moved) { this.wind.shift(moved.dx, moved.dz); for (const f of this.animator.feet) { for (const k of ['x', 'px', 'fx']) if (f[k] !== undefined) f[k] += moved.dx; for (const k of ['z', 'pz', 'fz']) if (f[k] !== undefined) f[k] += moved.dz; } }
    this._put();
    v.chunks.update(b.x, b.z, this.state === 'ready' || this.frames < 40 ? 8 : 2);
    this.weather.update(dt);
    this.wind.update(dt, this.weather.now.wind);

    // ---- the robot
    const p = this.pose, at = this.at;
    if (dt > 0) this.gags.update(dt);
    const yaw = b.yaw + this.gags.turn, zen = this.mode?.id === 'zen', visit = this.visit;
    if (zen) {
      if (this.state === 'over' && visit.here) visit.leave({ yaw: rig.yaw });
      visit.update(dt, { x: b.x, z: b.z, yaw: rig.yaw, may: play && this.lead <= 0, count: UFO.count[this.save.gfx.detail], ground: (x, z) => b.world.height(x, z) });
    }
    Object.assign(p, { x: at.x, y: at.y, z: at.z, yaw, vx: b.vx, vz: b.vz, vy: b.vy, speed: b.speed, turning: b.turning, grounded: b.grounded, touching: b.touching, rolling: b.rolling, roll: b.roll });
    const over = zen && visit.found?.locked && b.speed < 0.3 && !b.touching && visit.found; // who stands still in the light looks up
    p.look = over ? { yaw: Math.atan2(over.x - b.x, over.z - b.z), pitch: -0.45 } : play && b.speed < 0.3 ? null : this.state === 'shop' ? { yaw: b.yaw + clamp(rig.show.yaw, -1, 1), pitch: 0 } : null;
    this.robot.group.position.copy(at);
    this.robot.group.rotation.set(0, yaw, 0);
    this.gags.place(this.robot.group, at, yaw);
    if (dt > 0) { if (this.state === 'shop') this.animator.nextAntic = Math.max(this.animator.nextAntic, 4); this.animator.update(dt, p); this.gags.after(); }
    this.robot.group.updateMatrixWorld(true);

    // ---- points
    if (dt > 0) {
      this.touching.findGolden(b.x, b.z);
      if (play) this._score(dt); else this.kind = '';
      this.touching.update(dt, b, at.x, at.z, this.kind, this.scoring.golden && play);
      v.field.update(dt, at.x, at.z);
    }

    rig.update(dt, { x: at.x, y: at.y, z: at.z, yaw: b.yaw, speed: b.speed, touching: b.touching, rolling: b.rolling }, p.ground);
    v.draw(dt, { focus: at, robot: b, weather: this.weather, wind: this.wind, ground: p.ground, speed: play ? b.speed : 0, dof: this.save.gfx.dof ? { menu: 0.5, shop: 0.7, over: 0.5 }[this.state] || 0 : 0, shop: this.state === 'shop', keepClear: this.state !== 'menu', ufos: zen ? visit.ships : NOBODY });
    const n = this.weather.now, brush = b.grounded && b.here.grass > SCORE.minHeight && this.state !== 'paused' ? clamp(b.speed / 5, 0, 1) + (b.touching ? 0.4 : 0) : 0;
    this.audio.ambience(dt, { wind: this.wind.now, raining: n.raining, snowing: n.snowing, night: this.weather.night, brush, speed: b.speed, rolling: b.rolling, ufo: visit.here ? visit.hear(b.x, b.z, rig.yaw) : null });
  }
  _score(dt) {
    const b = this.body, S = this.scoring;
    if (this.lead > 0) { this.lead -= dt; return; }
    const step = this.mode.update(dt), fx = b.x + Math.sin(b.yaw) * 0.42, fz = b.z + Math.cos(b.yaw) * 0.42, tuft = b.touching ? this.touching.goldenAt(fx, fz) || this.touching.goldenAt(b.x, b.z) : null;
    const handGrass = b.touching ? this.body.world.at(fx, fz).grass : 0, was = S.kind;
    S.stats.distance += b.moved;
    S.update(step, { grounded: b.grounded, rolling: b.rolling, touching: b.touching, handsDown: b.handsDown, moving: b.speed > 0.35, grass: b.here.grass, handGrass, golden: !!tuft });
    this.kind = S.kind;
    this.noGrass = b.touching && b.handsDown && S.kind !== 'touch';
    if (S.kind === 'touch' && was !== 'touch') { this.audio.play('touch'); this.ui.did('touch'); }
    if (S.golden) {
      if (this.tuft !== tuft.id) { this.tuft = tuft.id; this.audio.play('golden'); }
      if (this.touching.drain(tuft, step)) { S.stats.golden++; this.touching.goldenDone(tuft); this.audio.play('goldenDone'); this.ui.did('golden'); this.tuft = null; }
    }
    // floating numbers: once a second, or when the robot starts something else
    this.popIn = (this.popIn ?? SCORE.popEvery) - dt;
    if (this.popIn <= 0 || (was && was !== S.kind)) { this.popIn = SCORE.popEvery; const n = S.collect(); if (n > 0) { this.ui.pop(n, was || S.kind, S.golden); this.audio.play('point', S.kind === 'touch' ? 1 : 0.4); } }
    this.saveIn = (this.saveIn ?? 8) - dt;
    if (this.saveIn < 0) { this.saveIn = 8; this.bank(); }
    if (this.mode.id === 'timed') { const left = Math.ceil(this.mode.left); if (left !== this.tickAt && left <= 10 && left > 0) this.audio.play('tick', left <= 3 ? 1 : 0.5); this.tickAt = left; }
    if (this.mode.over) { const n = S.collect(); if (n > 0) this.ui.pop(n, S.kind, false); this.finish(); }
  }
}
const _v = new THREE.Vector3(), _a = {}, _b = {}, _box = {};
